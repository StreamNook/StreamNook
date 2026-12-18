//! Twitch Legendary Emotes, the viewer's side: which channels offer the current
//! Emote Collection, the account's Emote Chests and bonus progress, and the
//! status every surface reads (the emote menu's entry, the phones' strip, the
//! desktop notice).
//!
//! - Season reads ask `legendaryEmoteSeason` per (account, channel) with the
//!   app's twitch.tv web session; an answer naming another account is refused.
//!   Each channel keeps one cell (answer, clean null or failed), at most 32.
//! - The account's inventory is its newest accepted answer, from any channel.
//! - The status record (`legendary_status.json` in the app data folder, one
//!   entry per Twitch user) keeps `counts`, `acked`, `notified`,
//!   `last_channel`, `eligible` and `owns`. Only accepted reads, in start
//!   order, write `counts`; a rise over `notified` raises one notice.
//! - Reads start from the emote menu or the collection opening, a chat
//!   joined, a sub or watch-streak offer, your own sub, a granted Emote Chest
//!   (bell row or push), coming back on screen and app start.

use std::collections::{HashMap, HashSet};
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Mutex, OnceLock};
use std::time::Duration;

use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use sn_i18n::{FluentValue, Translator};
use tokio::sync::watch;
use tokio::time::Instant;

#[cfg(desktop)]
use crate::commands::notification_mirror::{MirroredNotice, NoticeAction};
use crate::services::cache_file_server::CacheFileServer;
use crate::services::emote_service::{Emote, EmoteProvider};
use crate::services::hermes_user::ChestPush;
use crate::services::legendary_chests::{
    BonusProgress, ChestCounts, ChestResults, CollectionEmote, CollectionFamily, LegendaryCollection, LegendaryStatus,
    SeasonView,
};
use crate::services::legendary_emotes::{lookup, LegendaryMark, Tier, LEGENDARY_EMOTES_UPDATED_EVENT};
use crate::services::universal_cache_service::{cache_made_file, cached_file_paths, CacheType};

/// To the main window: new Emote Chests are waiting (`{ line, action }`).
pub const LEGENDARY_CHESTS_WAITING_EVENT: &str = "legendary-chests-waiting";

const RECORD_FILE: &str = "legendary_status.json";
const MAX_CELLS: usize = 32;
const FRESH: Duration = Duration::from_secs(60);
const NULL_KEPT: Duration = Duration::from_secs(300);
const FAILED_BACKOFF: Duration = Duration::from_secs(30);
const FOLD: Duration = Duration::from_secs(5);
const DEBOUNCE: Duration = Duration::from_secs(5);
const DEBOUNCE_CAP: Duration = Duration::from_secs(15);
const SAVE_DELAY: Duration = Duration::from_millis(500);
const MAX_LOGINS: usize = 512;
const SEPARATOR: &str = " \u{b7} ";
const MAX_SHAPES: usize = 20;
const SHAPE_MAX_GIF_BYTES: usize = 4 * 1024 * 1024;
const SHAPE_EXPIRY_DAYS: u32 = 30;
const SHAPE_RETRY_AFTER: Duration = Duration::from_secs(10 * 60);
const OPAQUE_ALPHA: u8 = 128;

#[cfg(test)]
const HOW_TO_EARN: [&str; 4] =
    ["legendary-earn-subs", "legendary-earn-gifts", "legendary-earn-streak", "legendary-earn-open"];

const SEASON_QUERY: &str = r#"query StreamNookLegendarySeason($channelID: ID!) {
  currentUser { id }
  legendaryEmoteSeason(channelID: $channelID) {
    id
    campaign { id name status startsAt endsAt }
    emotePool { tier isOwned emote { id token assetType } }
    userProgress {
      chestInventory { chestType unopenedCount }
      bonusChestProgress { duplicates duplicatesPerBonusChest }
    }
  }
}"#;

#[derive(Clone, Debug, PartialEq, Eq, Hash)]
pub struct AccountKey {
    pub user_id: String,
    pub generation: u64,
}

/// The primary Twitch account and its generation, or None when signed out.
pub fn current_account() -> Option<AccountKey> {
    let me = crate::services::account_store::AccountStore::primary()?;
    if me.user_id.is_empty() {
        return None;
    }
    Some(AccountKey {
        user_id: me.user_id,
        generation: crate::services::twitch_service::TwitchService::account_generation(),
    })
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct PoolEmote {
    pub id: String,
    pub token: String,
    pub tier: Tier,
    pub owned: bool,
    pub animated: bool,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct SeasonAnswer {
    pub channel_id: String,
    pub campaign_name: String,
    pub ends_at: Option<String>,
    pub pool: Vec<PoolEmote>,
    pub chests: ChestCounts,
    pub bonus: Option<(u32, u32)>,
}

#[derive(Clone, Debug)]
pub enum SeasonRead {
    Answer(SeasonAnswer),
    Null,
    Failed(String),
    Refused(String),
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
pub(crate) struct Counts {
    #[serde(default)]
    pub free: u32,
    #[serde(default)]
    pub paid: u32,
    #[serde(default)]
    pub ftue: u32,
}

impl Counts {
    pub(crate) fn of(chests: &ChestCounts) -> Counts {
        Counts { free: chests.free, paid: chests.paid, ftue: chests.ftue }
    }

    pub(crate) fn wire(self) -> ChestCounts {
        ChestCounts { free: self.free, paid: self.paid, ftue: self.ftue }
    }

    pub(crate) fn total(self) -> u32 {
        self.free.saturating_add(self.paid).saturating_add(self.ftue)
    }

    fn min(self, other: Counts) -> Counts {
        Counts { free: self.free.min(other.free), paid: self.paid.min(other.paid), ftue: self.ftue.min(other.ftue) }
    }

    fn above(self, other: Counts) -> Counts {
        Counts {
            free: self.free.saturating_sub(other.free),
            paid: self.paid.saturating_sub(other.paid),
            ftue: self.ftue.saturating_sub(other.ftue),
        }
    }

    fn any_above(self, other: Counts) -> bool {
        self.free > other.free || self.paid > other.paid || self.ftue > other.ftue
    }
}

#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
pub(crate) struct ChannelRef {
    pub id: String,
    #[serde(default)]
    pub login: String,
}

#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
pub(crate) struct UserRecord {
    #[serde(default)]
    pub counts: Counts,
    #[serde(default)]
    pub acked: Counts,
    #[serde(default)]
    pub notified: Counts,
    #[serde(default)]
    pub last_channel: Option<ChannelRef>,
    #[serde(default)]
    pub eligible: bool,
    #[serde(default)]
    pub owns: bool,
    #[serde(default)]
    pub season: Option<StoredSeason>,
}

/// The account's newest accepted season answer, kept across runs so a cold
/// start (no chat open yet) still shows the collection. One per account.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub(crate) struct StoredSeason {
    pub answer: SeasonAnswer,
    /// When it was read, in Unix milliseconds.
    pub read_at_ms: i64,
}

/// The records a saved file holds; a file that does not parse holds none.
pub(crate) fn decode_records(bytes: &[u8]) -> HashMap<String, UserRecord> {
    serde_json::from_slice(bytes).unwrap_or_default()
}

pub(crate) fn encode_records(records: &HashMap<String, UserRecord>) -> Vec<u8> {
    serde_json::to_vec(records).unwrap_or_default()
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub(crate) struct ListEmote {
    pub id: String,
    pub token: String,
    pub animated: bool,
}

#[derive(Clone, Debug)]
enum CellState {
    Answer(SeasonAnswer),
    Null,
    Failed,
}

#[derive(Clone, Debug)]
struct Cell {
    state: CellState,
    at: Instant,
    seq: u64,
    used: u64,
    failed: bool,
}

fn cell_key(cell: &Cell) -> String {
    match &cell.state {
        CellState::Answer(answer) => answer_key(answer),
        CellState::Null => "null".to_string(),
        CellState::Failed => "failed".to_string(),
    }
}

fn answer_key(answer: &SeasonAnswer) -> String {
    serde_json::to_string(answer).unwrap_or_default()
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
struct Waiting {
    first: Instant,
    last: Instant,
}

impl Waiting {
    fn due(self) -> Instant {
        (self.last + DEBOUNCE).min(self.first + DEBOUNCE_CAP)
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) enum Trigger {
    Picker,
    Collection,
    RoomJoined,
    Offer,
    OwnSub,
    AppStart,
    OnScreen,
    OpenElsewhere,
    Resubscribed,
    Grant,
    Glance,
}

impl Trigger {
    fn account_wide(self) -> bool {
        matches!(
            self,
            Trigger::AppStart
                | Trigger::OnScreen
                | Trigger::OpenElsewhere
                | Trigger::Resubscribed
                | Trigger::Grant
                | Trigger::Glance
        )
    }

    fn gated(self) -> bool {
        !matches!(self, Trigger::Offer | Trigger::OwnSub | Trigger::Grant)
    }

    fn debounced(self) -> bool {
        matches!(self, Trigger::RoomJoined | Trigger::Offer | Trigger::OwnSub)
    }
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub(crate) enum Plan {
    Skip,
    Folded,
    ReadNow { channel: String, seen: bool },
    Wait { channel: String },
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) enum Mode {
    Plain,
    Seen,
}

#[derive(Clone, Debug)]
pub(crate) enum Parsed {
    Read(SeasonRead),
    Refused(String),
}

#[derive(Clone, Debug)]
pub(crate) struct Ticket {
    account: AccountKey,
    channel: String,
    seq: u64,
    epoch: u64,
    mode: Mode,
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub(crate) struct AcceptCtx {
    pub quiet: bool,
    pub notify_on: bool,
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub(crate) struct Outcome {
    pub kept: bool,
    pub record_changed: bool,
    pub view_changed: bool,
    pub announce: Option<Counts>,
}

#[derive(Clone, Debug, Default)]
pub(crate) struct Extra {
    pub results_waiting: bool,
    pub opening: bool,
    pub pulled: Vec<PoolEmote>,
}

#[derive(Default)]
pub(crate) struct Core {
    account: Option<AccountKey>,
    records: HashMap<String, UserRecord>,
    cells: HashMap<String, Cell>,
    latest: Option<SeasonAnswer>,
    latest_seq: u64,
    seq: u64,
    epoch: u64,
    used: u64,
    fold_until: HashMap<String, Instant>,
    waiting: HashMap<String, Waiting>,
    in_flight: HashMap<String, usize>,
    logins: HashMap<String, String>,
    lists: HashMap<String, Vec<ListEmote>>,
    offers: HashSet<(String, String)>,
    last_refusal: Option<String>,
}

pub(crate) fn is_channel_id(raw: &str) -> bool {
    !raw.is_empty() && raw.len() <= 20 && raw.bytes().all(|b| b.is_ascii_digit())
}

impl Core {
    fn sync_account(&mut self, account: Option<&AccountKey>) {
        if self.account.as_ref() == account {
            return;
        }
        self.account = account.cloned();
        self.cells.clear();
        self.latest = None;
        self.latest_seq = 0;
        self.fold_until.clear();
        self.waiting.clear();
        self.in_flight.clear();
        self.last_refusal = None;
        self.epoch += 1;
        self.restore_latest();
    }

    /// Puts the account's stored season in `latest` when nothing newer was read
    /// this run; another account's never shows (the record is the account's).
    fn restore_latest(&mut self) {
        if self.latest.is_none() {
            self.latest = self
                .record()
                .season
                .map(|stored| stored.answer)
                .filter(|answer| !ended(answer.ends_at.as_deref(), Utc::now()));
        }
    }

    fn install_records(&mut self, mut loaded: HashMap<String, UserRecord>) {
        for (user_id, early) in self.records.drain() {
            loaded.entry(user_id).or_default().owns |= early.owns;
        }
        self.records = loaded;
        self.restore_latest();
    }

    fn record(&self) -> UserRecord {
        self.account.as_ref().and_then(|a| self.records.get(&a.user_id)).cloned().unwrap_or_default()
    }

    fn record_mut(&mut self) -> Option<&mut UserRecord> {
        let user_id = self.account.as_ref()?.user_id.clone();
        Some(self.records.entry(user_id).or_default())
    }

    fn stale(&self, channel: &str, now: Instant) -> bool {
        let Some(cell) = self.cells.get(channel) else {
            return true;
        };
        let age = now.saturating_duration_since(cell.at);
        if cell.failed {
            return age >= FAILED_BACKOFF;
        }
        match cell.state {
            CellState::Answer(_) => age >= FRESH,
            CellState::Null => age >= NULL_KEPT,
            CellState::Failed => age >= FAILED_BACKOFF,
        }
    }

    fn mark_reading(&mut self, channel: &str) {
        *self.in_flight.entry(channel.to_string()).or_insert(0) += 1;
    }

    fn done_reading(&mut self, channel: &str) {
        if let Some(n) = self.in_flight.get_mut(channel) {
            *n = n.saturating_sub(1);
            if *n == 0 {
                self.in_flight.remove(channel);
            }
        }
    }

    fn reading(&self, channel: &str) -> bool {
        self.in_flight.contains_key(channel) || self.waiting.contains_key(channel)
    }

    fn plan(&mut self, trigger: Trigger, channel: Option<&str>, now: Instant) -> Plan {
        if self.account.is_none() {
            return Plan::Skip;
        }
        let channel = if trigger.account_wide() {
            match self.record().last_channel {
                Some(last) if is_channel_id(&last.id) => last.id,
                _ => return Plan::Skip,
            }
        } else {
            match channel {
                Some(id) if is_channel_id(id) => id.to_string(),
                _ => return Plan::Skip,
            }
        };
        if trigger.gated() && !self.stale(&channel, now) {
            return Plan::Skip;
        }
        let folded = self.fold_until.get(&channel).is_some_and(|until| now < *until);
        if trigger.debounced() {
            if folded {
                return Plan::Folded;
            }
            if let Some(waiting) = self.waiting.get_mut(&channel) {
                waiting.last = now;
                return Plan::Folded;
            }
            self.waiting.insert(channel.clone(), Waiting { first: now, last: now });
            return Plan::Wait { channel };
        }
        if folded && trigger != Trigger::Grant {
            return Plan::Folded;
        }
        self.fold_until.insert(channel.clone(), now + FOLD);
        self.waiting.remove(&channel);
        self.mark_reading(&channel);
        Plan::ReadNow { channel, seen: trigger == Trigger::Collection }
    }

    fn force(&mut self, channel: &str, now: Instant) {
        self.waiting.clear();
        self.fold_until.insert(channel.to_string(), now + FOLD);
        self.mark_reading(channel);
    }

    fn begin_read(&mut self, account: &AccountKey, channel: &str, mode: Mode) -> Ticket {
        self.seq += 1;
        Ticket { account: account.clone(), channel: channel.to_string(), seq: self.seq, epoch: self.epoch, mode }
    }

    fn finish_read(&mut self, ticket: &Ticket, parsed: &Parsed, now: Instant, ctx: AcceptCtx) -> Outcome {
        let mut out = Outcome::default();
        let was_reading = self.reading(&ticket.channel);
        self.done_reading(&ticket.channel);
        let finished_loading = was_reading && !self.reading(&ticket.channel);
        if self.account.as_ref() != Some(&ticket.account) || self.epoch != ticket.epoch {
            out.view_changed = finished_loading;
            return out;
        }
        let read = match parsed {
            Parsed::Read(read) => read,
            Parsed::Refused(why) => {
                self.last_refusal = Some(why.clone());
                out.view_changed = true;
                return out;
            }
        };
        if matches!(read, SeasonRead::Answer(_) | SeasonRead::Null) {
            if self.last_refusal.take().is_some() {
                out.view_changed = true;
            }
        }
        out.kept = true;
        self.used += 1;
        let used = self.used;
        let newer_cell = self.cells.get(&ticket.channel).is_some_and(|c| c.seq > ticket.seq);
        if !newer_cell {
            let before = self.cells.get(&ticket.channel).map(cell_key);
            let cell = match read {
                SeasonRead::Answer(answer) => {
                    Cell { state: CellState::Answer(answer.clone()), at: now, seq: ticket.seq, used, failed: false }
                }
                SeasonRead::Null => Cell { state: CellState::Null, at: now, seq: ticket.seq, used, failed: false },
                SeasonRead::Failed(_) | SeasonRead::Refused(_) => {
                    let state = self.cells.get(&ticket.channel).map_or(CellState::Failed, |old| old.state.clone());
                    Cell { state, at: now, seq: ticket.seq, used, failed: true }
                }
            };
            self.cells.insert(ticket.channel.clone(), cell);
            self.evict();
            out.view_changed |= before != self.cells.get(&ticket.channel).map(cell_key);
        }
        out.view_changed |= finished_loading;
        match read {
            SeasonRead::Answer(answer) if ticket.seq > self.latest_seq => {
                self.latest_seq = ticket.seq;
                let latest_changed = self.latest.as_ref().map(answer_key) != Some(answer_key(answer));
                self.latest = Some(answer.clone());
                out.view_changed |= latest_changed;
                let login = self.logins.get(&ticket.channel).cloned().unwrap_or_default();
                let Some(rec) = self.record_mut() else {
                    return out;
                };
                let before = rec.clone();
                let counts = Counts::of(&answer.chests);
                rec.counts = counts;
                rec.acked = rec.acked.min(counts);
                rec.notified = rec.notified.min(counts);
                if ticket.mode == Mode::Seen {
                    rec.acked = counts;
                    rec.notified = counts;
                }
                let kept_login = rec
                    .last_channel
                    .as_ref()
                    .filter(|last| last.id == ticket.channel)
                    .map(|last| last.login.clone())
                    .unwrap_or_default();
                let login = if login.is_empty() { kept_login } else { login };
                rec.last_channel = Some(ChannelRef { id: ticket.channel.clone(), login });
                rec.eligible = true;
                if answer.pool.iter().any(|p| p.owned) {
                    rec.owns = true;
                }
                rec.season = Some(StoredSeason { answer: answer.clone(), read_at_ms: Utc::now().timestamp_millis() });
                if counts.any_above(rec.notified) && !ctx.quiet {
                    let rise = counts.above(rec.notified);
                    rec.notified = counts;
                    if ctx.notify_on {
                        out.announce = Some(rise);
                    }
                }
                out.record_changed = *rec != before;
            }
            SeasonRead::Null if ticket.seq > self.latest_seq => {
                let channel = ticket.channel.clone();
                let mut cleared = false;
                if let Some(rec) = self.record_mut() {
                    if rec.eligible && rec.last_channel.as_ref().is_some_and(|last| last.id == channel) {
                        rec.eligible = false;
                        rec.season = None;
                        out.record_changed = true;
                        cleared = true;
                    }
                }
                if cleared && self.latest.as_ref().is_some_and(|latest| latest.channel_id == channel) {
                    self.latest = None;
                    out.view_changed = true;
                }
            }
            _ => {}
        }
        out
    }

    fn evict(&mut self) {
        while self.cells.len() > MAX_CELLS {
            let Some(oldest) = self.cells.iter().min_by_key(|(_, c)| c.used).map(|(k, _)| k.clone()) else {
                break;
            };
            self.cells.remove(&oldest);
        }
    }

    fn touch(&mut self, channel: &str) {
        self.used += 1;
        let used = self.used;
        if let Some(cell) = self.cells.get_mut(channel) {
            cell.used = used;
        }
    }

    fn ack_chests(&mut self) -> bool {
        let Some(rec) = self.record_mut() else {
            return false;
        };
        let before = rec.clone();
        rec.acked = rec.counts;
        rec.notified = rec.counts;
        *rec != before
    }

    /// The first step of a collection read. Opening it acks the chests and plans
    /// a `Collection` read (Seen); a read-only look acks nothing and plans a
    /// `Picker` read (Plain) in its channel, or with none a `Glance` read
    /// through the last channel, so the same freshness rules and fold apply.
    fn collection_plan(&mut self, channel: Option<&str>, opening: bool, now: Instant) -> (Plan, bool) {
        let acked = opening && self.ack_chests();
        let trigger = match (opening, channel) {
            (true, _) => Trigger::Collection,
            (false, Some(_)) => Trigger::Picker,
            (false, None) => Trigger::Glance,
        };
        (self.plan(trigger, channel, now), acked)
    }

    fn open_channel(&self, room: Option<&str>) -> Option<String> {
        if let Some(room) = room {
            if matches!(self.cells.get(room).map(|c| &c.state), Some(CellState::Answer(_))) {
                return Some(room.to_string());
            }
        }
        self.record().last_channel.map(|last| last.id).filter(|id| is_channel_id(id))
    }

    fn first_offer(&mut self, channel: &str, offer: &str) -> bool {
        self.offers.insert((channel.to_string(), offer.to_string()))
    }

    fn note_login(&mut self, channel: &str, login: &str) {
        if self.logins.len() >= MAX_LOGINS && !self.logins.contains_key(channel) {
            self.logins.clear();
        }
        self.logins.insert(channel.to_string(), login.to_lowercase());
    }

    fn note_list(&mut self, user_id: &str, found: Vec<ListEmote>, complete: bool) -> bool {
        let list_owns = {
            let list = self.lists.entry(user_id.to_string()).or_default();
            if complete {
                *list = found;
            } else {
                for emote in found {
                    if !list.iter().any(|known| known.id == emote.id) {
                        list.push(emote);
                    }
                }
            }
            list.iter().any(|e| lookup(&e.id).is_some())
        };
        let season_owns = self.account.as_ref().is_some_and(|a| a.user_id == user_id)
            && self.latest.as_ref().is_some_and(|s| s.pool.iter().any(|p| p.owned));
        let rec = self.records.entry(user_id.to_string()).or_default();
        let owns = if complete { list_owns || season_owns } else { rec.owns || list_owns };
        let changed = rec.owns != owns;
        rec.owns = owns;
        changed
    }

    fn list(&self) -> Vec<ListEmote> {
        self.account.as_ref().and_then(|a| self.lists.get(&a.user_id)).cloned().unwrap_or_default()
    }

    fn owns_now(&self, rec: &UserRecord, extra: &Extra) -> bool {
        rec.owns
            || !extra.pulled.is_empty()
            || self.latest.as_ref().is_some_and(|s| s.pool.iter().any(|p| p.owned))
            || self.list().iter().any(|e| lookup(&e.id).is_some())
    }

    fn persist_owns(&mut self, owns: bool) -> bool {
        match self.record_mut() {
            Some(rec) if owns && !rec.owns => {
                rec.owns = true;
                true
            }
            _ => false,
        }
    }

    fn status(&self, extra: &Extra, tr: &Translator) -> LegendaryStatus {
        if self.account.is_none() {
            return signed_out_status(tr);
        }
        let rec = self.record();
        let owns = self.owns_now(&rec, extra);
        let chests = rec.counts.total();
        let owned_of = self.season_for(None, Utc::now()).map(|season| owned_total(season, &extra.pulled));
        LegendaryStatus {
            eligible: rec.eligible,
            owns,
            chests: rec.counts.wire(),
            unacked: rec.counts.any_above(rec.acked),
            results_waiting: extra.results_waiting,
            opening: extra.opening,
            can_show_entry: rec.eligible || owns || chests > 0 || extra.results_waiting,
            entry_label: entry_label(tr, owned_of, chests, extra.results_waiting),
        }
    }

    fn season_for(&self, channel: Option<&str>, now: DateTime<Utc>) -> Option<&SeasonAnswer> {
        match channel.and_then(|c| self.cells.get(c)).map(|c| &c.state) {
            Some(CellState::Null) => None,
            _ => self.latest.as_ref().filter(|s| !ended(s.ends_at.as_deref(), now)),
        }
    }

    fn collection_view(
        &mut self,
        channel: Option<&str>,
        status: LegendaryStatus,
        extra: &Extra,
        results: Option<ChestResults>,
        now: DateTime<Utc>,
        tr: &Translator,
    ) -> LegendaryCollection {
        if let Some(channel) = channel {
            self.touch(channel);
        }
        let rec = self.record();
        let can_open = channel.is_some()
            && self.open_channel(channel).is_some()
            && rec.counts.total() > 0
            && !extra.opening
            && results.is_none();
        let season = self.season_for(channel, now).cloned();
        let shapes = shape_urls();
        let season_view =
            season.as_ref().map(|s| season_view(s, rec.counts, &extra.pulled, &shapes, can_open, now, tr));
        let earlier = earlier_emotes(&self.list(), season.as_ref());
        let loading = channel.is_some_and(|c| self.reading(c));
        let empty_line = (season_view.is_none() && earlier.is_empty()).then(|| {
            if loading {
                tr.t("legendary-empty-loading")
            } else if let Some(refusal) = &self.last_refusal {
                refusal.clone()
            } else {
                tr.t("legendary-empty-none")
            }
        });
        LegendaryCollection { status, season: season_view, earlier, results, empty_line }
    }
}

fn count_arg(n: u32) -> FluentValue<'static> {
    FluentValue::from(i64::from(n))
}

fn signed_out_status(tr: &Translator) -> LegendaryStatus {
    LegendaryStatus {
        eligible: false,
        owns: false,
        chests: Counts::default().wire(),
        unacked: false,
        results_waiting: false,
        opening: false,
        can_show_entry: false,
        entry_label: tr.t("legendary-collection-title"),
    }
}

fn owned_total(season: &SeasonAnswer, pulled: &[PoolEmote]) -> (u32, u32) {
    let owned = season.pool.iter().filter(|p| p.owned || pulled.iter().any(|q| q.id == p.id)).count();
    (u32::try_from(owned).unwrap_or(u32::MAX), u32::try_from(season.pool.len()).unwrap_or(u32::MAX))
}

/// The entry's tooltip and aria-label: "Emote Collection, 8 of 20 · 2 Emote Chests".
pub(crate) fn entry_label(tr: &Translator, owned_of: Option<(u32, u32)>, chests: u32, results_waiting: bool) -> String {
    let mut parts = vec![match owned_of {
        Some((owned, total)) if total > 0 => {
            tr.t_args("legendary-entry-owned", &[("owned", count_arg(owned)), ("total", count_arg(total))])
        }
        _ => tr.t("legendary-collection-title"),
    }];
    if chests > 0 {
        parts.push(tr.t_args("legendary-entry-chests", &[("count", count_arg(chests))]));
    }
    if results_waiting {
        parts.push(tr.t("legendary-entry-results"));
    }
    parts.join(SEPARATOR)
}

fn family_of(id: &str, token: &str) -> String {
    lookup(id)
        .map(|mark| mark.family)
        .or_else(|| Tier::from_suffix(token).map(|(base, _)| base.to_string()))
        .unwrap_or_else(|| token.to_string())
}

/// Whether a season that ends at `ends_at` has ended by `now`; a season with no
/// end or an unreadable one has not.
fn ended(ends_at: Option<&str>, now: DateTime<Utc>) -> bool {
    ends_at.and_then(|e| DateTime::parse_from_rfc3339(e).ok()).is_some_and(|e| e.with_timezone(&Utc) <= now)
}

/// "Ends in 12 days" / "Ends in 5 hours"; None once it has ended or with no end.
pub(crate) fn ends_line(ends_at: Option<&str>, now: DateTime<Utc>, tr: &Translator) -> Option<String> {
    let ends = DateTime::parse_from_rfc3339(ends_at?).ok()?.with_timezone(&Utc);
    let left = ends.signed_duration_since(now);
    if left.num_seconds() <= 0 {
        return None;
    }
    let hours = left.num_hours();
    if hours >= 24 {
        return Some(tr.t_args("legendary-ends-days", &[("count", FluentValue::from(hours / 24))]));
    }
    Some(tr.t_args("legendary-ends-hours", &[("count", FluentValue::from(hours.max(1)))]))
}

/// The current collection: its families in pool order, each Uncommon to Divine.
/// Every animated emote, owned or locked, carries its silhouette's URL from
/// `shapes` (emote id to page URL) once it is made; still emotes never do.
pub(crate) fn season_view(
    season: &SeasonAnswer,
    counts: Counts,
    pulled: &[PoolEmote],
    shapes: &HashMap<String, String>,
    can_open: bool,
    now: DateTime<Utc>,
    tr: &Translator,
) -> SeasonView {
    let mut families: Vec<CollectionFamily> = Vec::new();
    for p in &season.pool {
        let family = family_of(&p.id, &p.token);
        let owned = p.owned || pulled.iter().any(|q| q.id == p.id);
        let emote = CollectionEmote {
            id: p.id.clone(),
            token: p.token.clone(),
            tier: p.tier,
            family: family.clone(),
            owned,
            animated: p.animated,
            silhouette_url: if p.animated { shapes.get(&p.id).cloned() } else { None },
        };
        match families.iter_mut().find(|f| f.family == family) {
            Some(known) => known.emotes.push(emote),
            None => families.push(CollectionFamily { family, emotes: vec![emote] }),
        }
    }
    for family in &mut families {
        family.emotes.sort_by_key(|e| e.tier);
    }
    let (owned, total) = owned_total(season, pulled);
    let chests = counts.total();
    let bonus = season
        .bonus
        .filter(|(_, per)| *per > 0)
        .map(|(duplicates, duplicates_per_bonus)| BonusProgress { duplicates, duplicates_per_bonus });
    SeasonView {
        name: season.campaign_name.clone(),
        owned,
        total,
        families,
        chests_line: (chests > 0).then(|| tr.t_args("legendary-chests-line", &[("count", count_arg(chests))])),
        can_open,
        bonus_line: bonus.map(|b| {
            tr.t_args(
                "legendary-bonus-line",
                &[("count", count_arg(b.duplicates)), ("goal", count_arg(b.duplicates_per_bonus))],
            )
        }),
        bonus,
        ends_line: ends_line(season.ends_at.as_deref(), now, tr),
        ends_at: season.ends_at.clone(),
        how_to_earn: vec![
            tr.t("legendary-earn-subs"),
            tr.t("legendary-earn-gifts"),
            tr.t("legendary-earn-streak"),
            tr.t("legendary-earn-open"),
        ],
    }
}

/// Legendary emotes in the account's Twitch list that this season's pool does
/// not hold, rarest first.
pub(crate) fn earlier_emotes(list: &[ListEmote], season: Option<&SeasonAnswer>) -> Vec<CollectionEmote> {
    let mut out: Vec<CollectionEmote> = Vec::new();
    for e in list {
        let in_pool = season.is_some_and(|s| s.pool.iter().any(|p| p.id == e.id));
        if in_pool || out.iter().any(|known| known.id == e.id) {
            continue;
        }
        let Some(mark) = lookup(&e.id) else {
            continue;
        };
        out.push(CollectionEmote {
            id: e.id.clone(),
            token: e.token.clone(),
            tier: mark.tier,
            family: mark.family,
            owned: true,
            animated: e.animated,
            silhouette_url: None,
        });
    }
    out.sort_by(|a, b| b.tier.cmp(&a.tier).then_with(|| a.family.cmp(&b.family)).then_with(|| a.token.cmp(&b.token)));
    out
}

/// The Twitch emotes in a list that are or may be legendary: a registry id, or
/// a name ending in a tier word (the registry may confirm it later).
pub(crate) fn legendary_in_list(emotes: &[Emote]) -> Vec<ListEmote> {
    emotes
        .iter()
        .filter(|e| e.provider == EmoteProvider::Twitch)
        .filter(|e| lookup(&e.id).is_some() || Tier::from_suffix(&e.name).is_some())
        .map(|e| ListEmote { id: e.id.clone(), token: e.name.clone(), animated: e.animated.unwrap_or(false) })
        .collect()
}

fn pool_emote(item: &Value) -> Option<PoolEmote> {
    let tier = Tier::from_tag(item.get("tier")?.as_str()?)?;
    let emote = item.get("emote")?;
    let id = emote.get("id")?.as_str()?.to_string();
    let token = emote.get("token")?.as_str()?.to_string();
    if id.is_empty() || token.is_empty() {
        return None;
    }
    Some(PoolEmote {
        id,
        token,
        tier,
        owned: item.get("isOwned").and_then(Value::as_bool).unwrap_or(false),
        animated: emote.get("assetType").and_then(Value::as_str) == Some("ANIMATED"),
    })
}

fn small(value: Option<&Value>) -> Option<u32> {
    value.and_then(Value::as_u64).map(|n| u32::try_from(n).unwrap_or(u32::MAX))
}

/// What a season answer says. Errors are a failed read, never a null; an
/// answer without the viewer, or for another account, is refused.
pub(crate) fn parse_season(json: &Value, user_id: &str, channel_id: &str, tr: &Translator) -> Parsed {
    if json.get("errors").and_then(Value::as_array).is_some_and(|e| !e.is_empty()) {
        return Parsed::Read(SeasonRead::Failed("Twitch answered the season read with errors".to_string()));
    }
    let Some(data) = json.get("data").filter(|d| d.is_object()) else {
        return Parsed::Read(SeasonRead::Failed("the season answer had no data".to_string()));
    };
    let Some(me) = data.pointer("/currentUser/id").and_then(Value::as_str) else {
        return Parsed::Refused(tr.t("legendary-empty-signed-out"));
    };
    if me != user_id {
        return Parsed::Refused(tr.t("legendary-wrong-account"));
    }
    let season = &data["legendaryEmoteSeason"];
    if season.is_null() {
        return Parsed::Read(SeasonRead::Null);
    }
    let pool = season
        .get("emotePool")
        .and_then(Value::as_array)
        .map(|items| items.iter().filter_map(pool_emote).collect())
        .unwrap_or_default();
    let mut chests = Counts::default();
    for row in season.pointer("/userProgress/chestInventory").and_then(Value::as_array).into_iter().flatten() {
        let n = small(row.get("unopenedCount")).unwrap_or(0);
        match row.get("chestType").and_then(Value::as_str) {
            Some("FREE") => chests.free = n,
            Some("PAID") => chests.paid = n,
            Some("FTUE") => chests.ftue = n,
            _ => {}
        }
    }
    let bonus = season
        .pointer("/userProgress/bonusChestProgress")
        .and_then(|b| Some((small(b.get("duplicates"))?, small(b.get("duplicatesPerBonusChest"))?)));
    Parsed::Read(SeasonRead::Answer(SeasonAnswer {
        channel_id: channel_id.to_string(),
        campaign_name: season.pointer("/campaign/name").and_then(Value::as_str).unwrap_or_default().to_string(),
        ends_at: season
            .pointer("/campaign/endsAt")
            .and_then(Value::as_str)
            .filter(|s| !s.is_empty())
            .map(str::to_string),
        pool,
        chests: chests.wire(),
        bonus,
    }))
}

fn season_body(channel_id: &str) -> Value {
    serde_json::json!({
        "operationName": "StreamNookLegendarySeason",
        "query": SEASON_QUERY,
        "variables": { "channelID": channel_id },
    })
}

/// The room id and the sender's login of a sub USERNOTICE the sender pays for
/// (`sub`, `resub`, `subgift`, `submysterygift`): Twitch grants that sender
/// Emote Chests.
pub fn sub_sender(raw: &str) -> Option<(String, String)> {
    let tags = raw.strip_prefix('@')?.split(' ').next()?;
    let tag =
        |name: &str| tags.split(';').find_map(|t| t.strip_prefix(name)?.strip_prefix('=')).filter(|v| !v.is_empty());
    if !matches!(tag("msg-id")?, "sub" | "resub" | "subgift" | "submysterygift") {
        return None;
    }
    Some((tag("room-id")?.to_string(), tag("login")?.to_lowercase()))
}

static INIT: AtomicBool = AtomicBool::new(false);
static SAVE_PENDING: AtomicBool = AtomicBool::new(false);

fn ready() -> bool {
    INIT.load(Ordering::Acquire)
}

fn signed_in_account() -> Option<AccountKey> {
    if ready() {
        current_account()
    } else {
        None
    }
}

fn core() -> &'static Mutex<Core> {
    static CORE: OnceLock<Mutex<Core>> = OnceLock::new();
    CORE.get_or_init(|| Mutex::new(Core::default()))
}

fn with_core<R>(f: impl FnOnce(&mut Core) -> R) -> R {
    let mut guard = core().lock().unwrap_or_else(|e| e.into_inner());
    f(&mut guard)
}

/// A locked animated emote's silhouette art, by emote id, for this run.
#[derive(Clone, Debug, PartialEq, Eq)]
enum Shape {
    Making,
    Ready(String),
    Failed(Instant),
}

fn with_shapes<R>(f: impl FnOnce(&mut HashMap<String, Shape>) -> R) -> R {
    static SHAPES: OnceLock<Mutex<HashMap<String, Shape>>> = OnceLock::new();
    let mut guard = SHAPES.get_or_init(Default::default).lock().unwrap_or_else(|e| e.into_inner());
    f(&mut guard)
}

/// The page URLs of the silhouettes made so far, by emote id.
fn shape_urls() -> HashMap<String, String> {
    let server = crate::services::cache_file_server::info();
    with_shapes(|shapes| {
        shapes
            .iter()
            .filter_map(|(id, shape)| match shape {
                Shape::Ready(path) => Some((id.clone(), page_url(path, server.as_ref(), std::env::consts::OS))),
                Shape::Making | Shape::Failed(_) => None,
            })
            .collect()
    })
}

fn shapes_to_make(pool: &[PoolEmote], shapes: &mut HashMap<String, Shape>, now: Instant) -> Vec<String> {
    let ids: Vec<String> = pool
        .iter()
        .filter(|p| {
            p.animated
                && match shapes.get(&p.id) {
                    None => true,
                    Some(Shape::Failed(at)) => now.saturating_duration_since(*at) >= SHAPE_RETRY_AFTER,
                    Some(Shape::Making | Shape::Ready(_)) => false,
                }
        })
        .take(MAX_SHAPES)
        .map(|p| p.id.clone())
        .collect();
    for id in &ids {
        shapes.insert(id.clone(), Shape::Making);
    }
    ids
}

/// The URL the page loads a cached file from, by the rule of
/// `utils/cacheFileUrl.ts`: the loopback cache server when it runs, else
/// Tauri's asset URL (`http://asset.localhost/` on Windows and Android).
pub(crate) fn page_url(path: &str, server: Option<&CacheFileServer>, os: &str) -> String {
    let mut parts = path.rsplit(|c| c == '/' || c == '\\');
    let file = parts.next().unwrap_or_default();
    let folder = parts.next().unwrap_or_default();
    if let Some(server) = server.filter(|_| folder == "emotes" && !file.is_empty()) {
        return format!("http://127.0.0.1:{}/cache/{}/emotes/{}", server.port, server.token, urlencoding::encode(file));
    }
    if matches!(os, "windows" | "android") {
        format!("http://asset.localhost/{}", urlencoding::encode(path))
    } else {
        format!("asset://localhost/{}", urlencoding::encode(path))
    }
}

/// Starts the silhouettes of the animated emotes of `pool`, owned or locked,
/// that have none yet this run, one after another, and re-sends the status
/// once any is ready so an open collection asks again.
fn start_shapes(pool: &[PoolEmote]) {
    if cfg!(test) {
        return;
    }
    let now = Instant::now();
    let wanted = with_shapes(|shapes| shapes_to_make(pool, shapes, now));
    if wanted.is_empty() {
        return;
    }
    tauri::async_runtime::spawn(async move {
        let mut any_ready = false;
        for id in wanted {
            any_ready |= make_shape(id).await;
        }
        if any_ready {
            publish(true);
        }
    });
}

async fn make_shape(id: String) -> bool {
    let shape = match shape_path(&id).await {
        Ok(path) => Shape::Ready(path),
        Err(e) => {
            log::warn!("[legendary_season] no silhouette for emote {id}: {e}");
            Shape::Failed(Instant::now())
        }
    };
    let ready = matches!(shape, Shape::Ready(_));
    with_shapes(|shapes| shapes.insert(id, shape));
    ready
}

/// The disk copy of one emote's silhouette: the art cache's copy from an
/// earlier run, else its animated GIF fetched, its most opaque frame kept and
/// written as PNG.
async fn shape_path(id: &str) -> Result<String, String> {
    let key = format!("legendary-shape:{id}");
    let url = format!("https://static-cdn.jtvnw.net/emoticons/v2/{id}/animated/dark/3.0");
    let lookup_key = key.clone();
    let cached = tauri::async_runtime::spawn_blocking(move || {
        cached_file_paths(CacheType::Emote, std::slice::from_ref(&lookup_key)).remove(&lookup_key)
    })
    .await
    .map_err(|e| e.to_string())?;
    if let Some(path) = cached {
        return Ok(path);
    }
    let response = crate::services::http::client().get(&url).send().await.map_err(|e| e.to_string())?;
    if !response.status().is_success() {
        return Err(format!("the CDN answered {}", response.status()));
    }
    if let Some(len) = response.content_length().filter(|&len| len > SHAPE_MAX_GIF_BYTES as u64) {
        return Err(format!("{len} bytes is too large"));
    }
    let gif = response.bytes().await.map_err(|e| e.to_string())?;
    if gif.len() > SHAPE_MAX_GIF_BYTES {
        return Err(format!("{} bytes is too large", gif.len()));
    }
    let png = tauri::async_runtime::spawn_blocking(move || shape_png(&gif)).await.map_err(|e| e.to_string())??;
    cache_made_file(CacheType::Emote, key, url, "png", png, SHAPE_EXPIRY_DAYS).await.map_err(|e| e.to_string())
}

/// The frame of an animated GIF with the most pixels above half opacity, and
/// its index; the first such frame wins a tie. A frame that fails to decode
/// ends the search with the best one so far.
pub(crate) fn most_opaque_frame(gif: &[u8]) -> Result<(usize, image::RgbaImage), String> {
    use image::AnimationDecoder;
    let decoder = image::codecs::gif::GifDecoder::new(std::io::Cursor::new(gif)).map_err(|e| e.to_string())?;
    let mut best: Option<(usize, usize, image::RgbaImage)> = None;
    for (index, frame) in decoder.into_frames().enumerate() {
        let buffer = match frame {
            Ok(frame) => frame.into_buffer(),
            Err(_) if best.is_some() => break,
            Err(e) => return Err(e.to_string()),
        };
        let opaque = buffer.pixels().filter(|p| p.0[3] > OPAQUE_ALPHA).count();
        if best.as_ref().is_none_or(|(_, most, _)| opaque > *most) {
            best = Some((index, opaque, buffer));
        }
    }
    match best {
        Some((index, opaque, buffer)) if opaque > 0 => Ok((index, buffer)),
        Some(_) => Err("every frame is blank".to_string()),
        None => Err("no frames".to_string()),
    }
}

/// The most opaque frame of an animated GIF as PNG bytes.
pub(crate) fn shape_png(gif: &[u8]) -> Result<Vec<u8>, String> {
    let (_, frame) = most_opaque_frame(gif)?;
    let mut png = Vec::new();
    image::DynamicImage::ImageRgba8(frame)
        .write_to(&mut std::io::Cursor::new(&mut png), image::ImageFormat::Png)
        .map_err(|e| e.to_string())?;
    Ok(png)
}

fn status_tx() -> &'static watch::Sender<LegendaryStatus> {
    static TX: OnceLock<watch::Sender<LegendaryStatus>> = OnceLock::new();
    TX.get_or_init(|| watch::channel(signed_out_status(&crate::services::i18n::translator())).0)
}

fn record_path() -> Option<PathBuf> {
    if cfg!(test) {
        return None;
    }
    crate::services::cache_service::get_app_data_dir().ok().map(|dir| dir.join(RECORD_FILE))
}

fn schedule_save() {
    if !ready() || record_path().is_none() || SAVE_PENDING.swap(true, Ordering::AcqRel) {
        return;
    }
    tauri::async_runtime::spawn(async {
        tokio::time::sleep(SAVE_DELAY).await;
        SAVE_PENDING.store(false, Ordering::Release);
        let _ = tauri::async_runtime::spawn_blocking(save_now).await;
    });
}

fn save_now() {
    static WRITE_LOCK: Mutex<()> = Mutex::new(());
    let _writer = WRITE_LOCK.lock().unwrap_or_else(|e| e.into_inner());
    let Some(path) = record_path() else {
        return;
    };
    let bytes = with_core(|c| encode_records(&c.records));
    if let Err(e) = crate::services::token_vault::write_file_atomic(&path, &bytes) {
        log::debug!("[legendary_season] could not save the status record: {e}");
    }
}

fn extra_for(account: Option<&AccountKey>) -> Extra {
    match account {
        Some(account) => Extra {
            results_waiting: crate::services::legendary_chests::held_results(account).is_some(),
            opening: crate::services::legendary_chests::is_opening(account),
            pulled: crate::services::legendary_chests::owned_pulled(account),
        },
        None => Extra::default(),
    }
}

/// Starts the status record and the reads: loads the record, follows chest
/// pushes, and reads the last channel once. Called once from setup.
pub fn init() {
    if ready() {
        return;
    }
    let loaded = record_path().and_then(|path| std::fs::read(path).ok()).map(|bytes| decode_records(&bytes));
    with_core(|c| c.install_records(loaded.unwrap_or_default()));
    INIT.store(true, Ordering::Release);
    tauri::async_runtime::spawn(follow_pushes(crate::services::hermes_user::subscribe_pushes()));
    trigger(Trigger::AppStart, None);
    publish(true);
}

async fn follow_pushes(mut pushes: tokio::sync::broadcast::Receiver<ChestPush>) {
    use tokio::sync::broadcast::error::RecvError;
    loop {
        match pushes.recv().await {
            Ok(ChestPush::Granted { .. }) => note_grant(),
            Ok(ChestPush::Opened(_)) => {
                let idle = current_account().is_some_and(|a| !crate::services::legendary_chests::is_opening(&a));
                if idle {
                    note_open_push_while_idle();
                }
            }
            Ok(_) => {}
            Err(RecvError::Lagged(_)) => {}
            Err(RecvError::Closed) => break,
        }
    }
}

fn trigger(kind: Trigger, channel: Option<&str>) {
    let Some(account) = signed_in_account() else {
        return;
    };
    let now = Instant::now();
    let plan = with_core(|c| {
        c.sync_account(Some(&account));
        c.plan(kind, channel, now)
    });
    run_plan(account, plan);
}

fn run_plan(account: AccountKey, plan: Plan) {
    match plan {
        Plan::ReadNow { channel, seen } => {
            let mode = if seen { Mode::Seen } else { Mode::Plain };
            tauri::async_runtime::spawn(async move {
                read(account, channel, mode).await;
            });
        }
        Plan::Wait { channel } => {
            tauri::async_runtime::spawn(async move {
                if wait_due(core(), &channel).await {
                    read(account, channel, Mode::Plain).await;
                }
            });
        }
        Plan::Skip | Plan::Folded => {}
    }
}

/// Waits until a debounced read for `channel` is due: 5 s after its last
/// trigger, never later than 15 s after its first. False when it was cancelled
/// or taken by a read that started meanwhile.
async fn wait_due(core: &Mutex<Core>, channel: &str) -> bool {
    loop {
        let due = {
            let c = core.lock().unwrap_or_else(|e| e.into_inner());
            match c.waiting.get(channel) {
                Some(waiting) => waiting.due(),
                None => return false,
            }
        };
        tokio::time::sleep_until(due).await;
        let verdict = {
            let mut c = core.lock().unwrap_or_else(|e| e.into_inner());
            let now = Instant::now();
            match c.waiting.get(channel).copied() {
                None => Some(false),
                Some(waiting) if now >= waiting.due() => {
                    c.waiting.remove(channel);
                    c.fold_until.insert(channel.to_string(), now + FOLD);
                    c.mark_reading(channel);
                    Some(true)
                }
                Some(_) => None,
            }
        };
        if let Some(fire) = verdict {
            return fire;
        }
    }
}

async fn read(account: AccountKey, channel: String, mode: Mode) -> (SeasonRead, bool) {
    let ticket = with_core(|c| c.begin_read(&account, &channel, mode));
    let parsed = match crate::services::twitch_web_gql::app_web_session().await {
        None => Parsed::Refused(crate::services::i18n::translator().t("legendary-empty-signed-out")),
        Some(token) => {
            match crate::services::twitch_web_gql::post(Some(&token), season_body(&channel), "LegendarySeason").await {
                Ok(json) => parse_season(&json, &account.user_id, &channel, &crate::services::i18n::translator()),
                Err(e) => Parsed::Read(SeasonRead::Failed(e)),
            }
        }
    };
    let ctx =
        AcceptCtx { quiet: crate::services::legendary_chests::recently_opened(&account), notify_on: notices_on() };
    let outcome = with_core(|c| c.finish_read(&ticket, &parsed, Instant::now(), ctx));
    if let (true, Parsed::Read(SeasonRead::Answer(answer))) = (outcome.kept, &parsed) {
        learn_pool(answer);
    }
    if outcome.record_changed {
        schedule_save();
    }
    if let Some(rise) = outcome.announce {
        announce(rise);
    }
    if outcome.record_changed || outcome.view_changed {
        publish(outcome.view_changed);
    }
    let read = match parsed {
        Parsed::Read(read) => read,
        Parsed::Refused(why) => SeasonRead::Refused(why),
    };
    (read, outcome.kept)
}

fn learn_pool(answer: &SeasonAnswer) {
    let marks: Vec<(String, LegendaryMark)> = answer
        .pool
        .iter()
        .filter_map(|p| {
            let (family, _) = Tier::from_suffix(&p.token)?;
            Some((p.id.clone(), LegendaryMark { tier: p.tier, family: family.to_string() }))
        })
        .collect();
    if !marks.is_empty() {
        crate::services::legendary_emotes::learn_many(marks);
    }
}

#[cfg(desktop)]
fn notices_on() -> bool {
    use tauri::Manager;
    let Some(app) = crate::services::providers::app_handle() else {
        return false;
    };
    let Some(state) = app.try_state::<crate::models::settings::AppState>() else {
        return false;
    };
    let settings = state.settings.lock().unwrap_or_else(|e| e.into_inner());
    let on = settings.live_notifications.enabled && settings.live_notifications.show_legendary_chest_notifications;
    on
}

#[cfg(not(desktop))]
fn notices_on() -> bool {
    false
}

/// "You got 2 Emote Chests"; "Premium" only when every chest in the rise is.
#[cfg(any(desktop, test))]
pub(crate) fn notice_line(rise: Counts, tr: &Translator) -> String {
    tr.t_args(
        if rise.paid == rise.total() { "legendary-notice-premium" } else { "legendary-notice-chests" },
        &[("count", count_arg(rise.total()))],
    )
}

#[cfg(desktop)]
#[derive(Clone, Debug, Serialize)]
pub(crate) struct ChestsWaiting {
    pub line: String,
    pub action: NoticeAction,
}

#[cfg(desktop)]
pub(crate) fn mirrored_notice(user_id: &str, at_ms: i64, waiting: &ChestsWaiting, tr: &Translator) -> MirroredNotice {
    MirroredNotice {
        id: format!("legendary-chests-{user_id}-{at_ms}"),
        kind: "legendary_chests".to_string(),
        title: tr.t("legendary-notice-title"),
        body: waiting.line.clone(),
        quote: None,
        image_url: None,
        round_image: false,
        action_label: Some(tr.t("legendary-open")),
        action: Some(waiting.action.clone()),
        reply: None,
    }
}

/// One notice for a rise: the main window's Island entry, and the system
/// notification or MultiChat card for when the main window is not in use.
#[cfg(desktop)]
fn emit_waiting(user_id: &str, waiting: ChestsWaiting, tr: &Translator) {
    use tauri::Emitter;
    let Some(app) = crate::services::providers::app_handle() else {
        return;
    };
    if let Err(e) = app.emit_to("main", LEGENDARY_CHESTS_WAITING_EVENT, waiting.clone()) {
        log::debug!("[legendary_season] chests-waiting emit failed: {e}");
    }
    let notice = mirrored_notice(user_id, Utc::now().timestamp_millis(), &waiting, tr);
    tauri::async_runtime::spawn(async move {
        crate::commands::notification_mirror::deliver(app, notice).await;
    });
}

#[cfg(desktop)]
fn announce(rise: Counts) {
    let tr = crate::services::i18n::translator();
    let (user_id, channel) = with_core(|c| {
        let user_id = c.account.as_ref().map(|a| a.user_id.clone()).unwrap_or_default();
        let channel = c.record().last_channel.map(|last| last.login).filter(|login| !login.is_empty());
        (user_id, channel)
    });
    let waiting = ChestsWaiting { line: notice_line(rise, &tr), action: NoticeAction::Legendary { channel } };
    emit_waiting(&user_id, waiting, &tr);
}

#[cfg(not(desktop))]
fn announce(_rise: Counts) {}

/// One notice for held results when no window is showing the reveal after the
/// grace window: same Island and mirror delivery as `announce`, under the same
/// setting.
#[cfg(desktop)]
pub(crate) fn announce_results(channel_id: &str) {
    if !notices_on() {
        return;
    }
    let tr = crate::services::i18n::translator();
    let (user_id, channel) = with_core(|c| {
        let user_id = c.account.as_ref().map(|a| a.user_id.clone()).unwrap_or_default();
        let channel = c
            .logins
            .get(channel_id)
            .cloned()
            .filter(|login| !login.is_empty())
            .or_else(|| c.record().last_channel.map(|last| last.login).filter(|login| !login.is_empty()));
        (user_id, channel)
    });
    let waiting = ChestsWaiting { line: tr.t("legendary-entry-results"), action: NoticeAction::Legendary { channel } };
    emit_waiting(&user_id, waiting, &tr);
}

#[cfg(not(desktop))]
pub(crate) fn announce_results(_channel_id: &str) {}

fn publish(force: bool) {
    if !ready() {
        return;
    }
    let next = status();
    let changed = status_tx().send_if_modified(|current| {
        let differs = serde_json::to_value(&*current).ok() != serde_json::to_value(&next).ok();
        if differs {
            *current = next.clone();
        }
        differs
    });
    if changed || force {
        use tauri::Emitter;
        if let Some(app) = crate::services::providers::app_handle() {
            let _ = app.emit(LEGENDARY_EMOTES_UPDATED_EVENT, next);
        }
    }
}

/// Forced read for the open path: skips the debounce, cancels any waiting read
/// for the account, and sets acked = notified = counts when it is accepted.
/// The boolean is true only when `Core::finish_read` kept the read.
pub async fn forced_read(account: &AccountKey, channel_id: &str) -> (SeasonRead, bool) {
    if !is_channel_id(channel_id) {
        return (SeasonRead::Failed("no channel to read".to_string()), false);
    }
    if current_account().as_ref() != Some(account) {
        return (SeasonRead::Failed("the account changed".to_string()), false);
    }
    let now = Instant::now();
    with_core(|c| {
        c.sync_account(Some(account));
        c.force(channel_id, now);
    });
    read(account.clone(), channel_id.to_string(), Mode::Seen).await
}

/// The channel an open should use: `room` if its stored season answers, else
/// the record's last channel.
pub fn open_channel(account: &AccountKey, room: Option<&str>) -> Option<String> {
    with_core(|c| if c.account.as_ref() == Some(account) { c.open_channel(room) } else { None })
}

/// Forgets every stored season of the account and drops reads still running
/// (after an open: the pool's owned flags changed).
pub fn invalidate_account(account: &AccountKey) {
    with_core(|c| {
        if c.account.as_ref() == Some(account) {
            c.cells.clear();
            c.epoch += 1;
        }
    });
}

pub fn note_grant() {
    trigger(Trigger::Grant, None);
}

pub fn note_open_push_while_idle() {
    trigger(Trigger::OpenElsewhere, None);
}

pub fn note_ui_on_screen() {
    trigger(Trigger::OnScreen, None);
}

/// The chest-events push topic was subscribed again after a reconnect.
pub fn note_push_resubscribed() {
    trigger(Trigger::Resubscribed, None);
}

pub fn note_room_joined(channel_id: &str) {
    trigger(Trigger::RoomJoined, Some(channel_id));
}

pub fn note_picker_opened(channel_id: &str) {
    trigger(Trigger::Picker, Some(channel_id));
}

/// A sub or watch-streak offer answered; only its first answer this run reads.
pub fn note_offer_answered(channel_id: &str, offer_id: &str) {
    if with_core(|c| c.first_offer(channel_id, offer_id)) {
        trigger(Trigger::Offer, Some(channel_id));
    }
}

pub fn note_own_sub_sent(channel_id: &str) {
    trigger(Trigger::OwnSub, Some(channel_id));
}

/// A channel's login, for the notice's click (it opens that channel's chat).
pub fn note_channel_login(channel_id: &str, login: &str) {
    if is_channel_id(channel_id) && !login.is_empty() {
        with_core(|c| c.note_login(channel_id, login));
    }
}

/// The account's Twitch emote list after a fetch (`complete` when every page
/// answered): it decides `owns` and the earlier-collections row.
pub fn note_twitch_list(user_id: &str, emotes: &[Emote], complete: bool) {
    let found = legendary_in_list(emotes);
    let changed = with_core(|c| c.note_list(user_id, found, complete));
    if changed {
        schedule_save();
        publish(false);
    }
}

/// The viewer saw their Emote Chests (the strip's X or Open, or the collection).
pub fn ack_chests() {
    let Some(account) = signed_in_account() else {
        return;
    };
    let changed = with_core(|c| {
        c.sync_account(Some(&account));
        c.ack_chests()
    });
    if changed {
        schedule_save();
        publish(false);
    }
}

pub fn status() -> LegendaryStatus {
    let tr = crate::services::i18n::translator();
    let account = signed_in_account();
    let extra = extra_for(account.as_ref());
    let (status, learned) = with_core(|c| {
        c.sync_account(account.as_ref());
        let status = c.status(&extra, &tr);
        let learned = c.persist_owns(status.owns);
        (status, learned)
    });
    if learned {
        schedule_save();
    }
    status
}

pub fn subscribe_status() -> watch::Receiver<LegendaryStatus> {
    status_tx().subscribe()
}

/// Re-sends `legendary-emotes-updated` (the language changed, results changed).
pub fn emit_status() {
    publish(true);
}

/// The collection for the chat in `channel_id` (None in the mod room and
/// whisper boxes). Never waits: it shows what is stored and starts a read when
/// that is older than a minute. Opening it acks the Emote Chests it shows.
pub fn collection(channel_id: Option<&str>) -> LegendaryCollection {
    collection_for(channel_id, true)
}

/// The same collection, read-only, for other Rust surfaces (the emote
/// catalog): it never acks Emote Chests and never counts as the person opening
/// the collection. Never waits either; a stale channel starts the read the
/// emote menu would (`Trigger::Picker`). With no channel it shows the
/// account's stored season (also on a cold start) and, when that is stale,
/// reads through the last channel (`Trigger::Glance`).
pub fn collection_view(channel_id: Option<&str>) -> LegendaryCollection {
    collection_for(channel_id, false)
}

fn collection_for(channel_id: Option<&str>, opening: bool) -> LegendaryCollection {
    let tr = crate::services::i18n::translator();
    let Some(account) = signed_in_account() else {
        return LegendaryCollection {
            status: signed_out_status(&tr),
            season: None,
            earlier: Vec::new(),
            results: None,
            empty_line: Some(tr.t("legendary-empty-signed-out")),
        };
    };
    let channel = channel_id.filter(|c| is_channel_id(c));
    let now = Instant::now();
    let (plan, acked) = with_core(|c| {
        c.sync_account(Some(&account));
        c.collection_plan(channel, opening, now)
    });
    run_plan(account.clone(), plan);
    let extra = extra_for(Some(&account));
    let results = crate::services::legendary_chests::held_results(&account);
    let (view, learned, pool) = with_core(|c| {
        let status = c.status(&extra, &tr);
        let learned = c.persist_owns(status.owns);
        let pool = c.season_for(channel, Utc::now()).map(|s| s.pool.clone()).unwrap_or_default();
        (c.collection_view(channel, status, &extra, results, Utc::now(), &tr), learned, pool)
    });
    start_shapes(&pool);
    if acked || learned {
        schedule_save();
    }
    if acked {
        publish(false);
    }
    view
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    use sn_i18n::LocaleId;

    const POG_UNCOMMON: &str = "emotesv2_95f5135618d04406a6314adf79735c64";
    const POG_RARE: &str = "emotesv2_437a8a9988544919a751401c7cc4cc49";
    const KAPPA_DIVINE: &str = "emotesv2_b4a08d6c12a74388a213d454eacd3626";
    const CLAP_EPIC: &str = "emotesv2_137908a37c524811ae46288e7224b905";
    const COOL_UNCOMMON: &str = "emotesv2_0b77380c437e49618c56d01f4f9a8e77";

    fn tr() -> Translator {
        Translator::new(LocaleId::EnUs)
    }

    fn acct(id: &str) -> AccountKey {
        AccountKey { user_id: id.into(), generation: 1 }
    }

    fn core_for(account: &AccountKey) -> Core {
        let mut core = Core::default();
        core.sync_account(Some(account));
        core
    }

    fn pool_emote_of(id: &str, token: &str, tier: Tier, owned: bool) -> PoolEmote {
        PoolEmote { id: id.into(), token: token.into(), tier, owned, animated: false }
    }

    fn answer(channel: &str, free: u32, paid: u32, ftue: u32) -> SeasonAnswer {
        SeasonAnswer {
            channel_id: channel.into(),
            campaign_name: "Legendary Emotes".into(),
            ends_at: Some("2099-01-10T00:00:00Z".into()),
            pool: vec![
                pool_emote_of(POG_UNCOMMON, "PogChampUncommon", Tier::Uncommon, true),
                pool_emote_of(POG_RARE, "PogChampRare", Tier::Rare, false),
            ],
            chests: Counts { free, paid, ftue }.wire(),
            bonus: Some((4, 10)),
        }
    }

    fn ok(a: SeasonAnswer) -> Parsed {
        Parsed::Read(SeasonRead::Answer(a))
    }

    fn null() -> Parsed {
        Parsed::Read(SeasonRead::Null)
    }

    fn failed() -> Parsed {
        Parsed::Read(SeasonRead::Failed("network".into()))
    }

    const ON: AcceptCtx = AcceptCtx { quiet: false, notify_on: true };

    fn run(
        core: &mut Core,
        account: &AccountKey,
        channel: &str,
        mode: Mode,
        parsed: Parsed,
        ctx: AcceptCtx,
    ) -> Outcome {
        let ticket = core.begin_read(account, channel, mode);
        core.finish_read(&ticket, &parsed, Instant::now(), ctx)
    }

    fn paid(n: u32) -> Counts {
        Counts { free: 0, paid: n, ftue: 0 }
    }

    #[test]
    fn a_clean_null_from_another_channel_keeps_eligible_and_last_channels_null_clears_it() {
        let me = acct("1");
        let mut core = core_for(&me);
        run(&mut core, &me, "100", Mode::Plain, ok(answer("100", 0, 2, 0)), ON);
        assert!(core.record().eligible);
        let other = run(&mut core, &me, "200", Mode::Plain, null(), ON);
        assert!(!other.record_changed);
        assert!(core.record().eligible, "another channel being off changes nothing");
        assert_eq!(core.record().counts, paid(2), "a null writes no counts");
        assert_eq!(core.record().last_channel.map(|c| c.id).as_deref(), Some("100"));
        let last = run(&mut core, &me, "100", Mode::Plain, null(), ON);
        assert!(last.record_changed);
        assert!(!core.record().eligible, "the last channel's null clears it");
        assert_eq!(core.record().counts, paid(2));
        run(&mut core, &me, "300", Mode::Plain, failed(), ON);
        assert_eq!(core.record().counts, paid(2), "a failed read writes nothing");
    }

    #[test]
    fn an_answer_for_another_account_is_refused_and_never_cached() {
        let body = json!({ "data": { "currentUser": { "id": "999" }, "legendaryEmoteSeason": null } });
        let parsed = parse_season(&body, "1", "100", &tr());
        assert!(matches!(&parsed, Parsed::Refused(words) if words.contains("different account")));
        let me = acct("1");
        let mut core = core_for(&me);
        let out = run(&mut core, &me, "100", Mode::Plain, parsed, ON);
        assert!(!out.kept);
        assert!(core.cells.is_empty(), "never cached");
        assert_eq!(core.record(), UserRecord::default());
        let signed_out = json!({ "data": { "currentUser": null, "legendaryEmoteSeason": null } });
        assert!(matches!(parse_season(&signed_out, "1", "100", &tr()), Parsed::Refused(_)));
    }

    #[test]
    fn a_switch_clears_everything_but_the_record() {
        let me = acct("1");
        let mut core = core_for(&me);
        let ticket = core.begin_read(&me, "100", Mode::Plain);
        run(&mut core, &me, "100", Mode::Plain, ok(answer("100", 0, 1, 0)), ON);
        core.sync_account(Some(&acct("2")));
        assert!(core.cells.is_empty() && core.latest.is_none());
        assert_eq!(core.record(), UserRecord::default(), "the other account starts empty");
        assert_eq!(core.records.get("1").map(|r| r.counts), Some(paid(1)), "the first account's record stays");
        let late = core.finish_read(&ticket, &ok(answer("100", 0, 5, 0)), Instant::now(), ON);
        assert!(!late.kept, "a read for the old account is dropped");
        let same_user_new_generation = AccountKey { user_id: "2".into(), generation: 2 };
        core.sync_account(Some(&same_user_new_generation));
        assert!(core.cells.is_empty());
    }

    #[test]
    fn waiting_chests_notify_once_on_the_first_read_after_the_update() {
        let me = acct("1");
        let mut core = core_for(&me);
        let first = run(&mut core, &me, "100", Mode::Plain, ok(answer("100", 0, 2, 0)), ON);
        assert_eq!(first.announce, Some(paid(2)));
        let again = run(&mut core, &me, "100", Mode::Plain, ok(answer("100", 0, 2, 0)), ON);
        assert_eq!(again.announce, None);
        assert!(core.status(&Extra::default(), &tr()).unacked, "still waiting until the viewer sees them");
    }

    #[test]
    fn an_open_then_a_new_chest_notifies_exactly_once() {
        let me = acct("1");
        let mut core = core_for(&me);
        run(&mut core, &me, "100", Mode::Plain, ok(answer("100", 1, 1, 0)), ON);
        let opened = run(&mut core, &me, "100", Mode::Seen, ok(answer("100", 0, 0, 0)), ON);
        assert_eq!(opened.announce, None);
        let granted = run(&mut core, &me, "100", Mode::Plain, ok(answer("100", 0, 1, 0)), ON);
        assert_eq!(granted.announce, Some(paid(1)));
        let reread = run(&mut core, &me, "200", Mode::Plain, ok(answer("200", 0, 1, 0)), ON);
        assert_eq!(reread.announce, None);
    }

    #[test]
    fn a_read_that_started_before_a_push_changes_nothing_when_it_answers_late() {
        let me = acct("1");
        let mut core = core_for(&me);
        let before_push = core.begin_read(&me, "100", Mode::Plain);
        let after_push = core.begin_read(&me, "100", Mode::Plain);
        let fresh = core.finish_read(&after_push, &ok(answer("100", 0, 1, 0)), Instant::now(), ON);
        assert_eq!(fresh.announce, Some(paid(1)));
        let rec = core.record();
        let late = core.finish_read(&before_push, &ok(answer("100", 0, 0, 0)), Instant::now(), ON);
        assert!(!late.record_changed && late.announce.is_none());
        assert_eq!(core.record(), rec);
        assert_eq!(core.latest.as_ref().map(|a| Counts::of(&a.chests)), Some(paid(1)));
    }

    #[test]
    fn an_open_acks_so_the_strip_never_offers_opened_chests() {
        let me = acct("1");
        let mut core = core_for(&me);
        run(&mut core, &me, "100", Mode::Plain, ok(answer("100", 0, 2, 0)), ON);
        assert!(core.status(&Extra::default(), &tr()).unacked);
        run(&mut core, &me, "100", Mode::Seen, ok(answer("100", 0, 1, 0)), ON);
        let rec = core.record();
        assert_eq!((rec.counts, rec.acked, rec.notified), (paid(1), paid(1), paid(1)));
        assert!(!core.status(&Extra::default(), &tr()).unacked);
        run(&mut core, &me, "100", Mode::Plain, ok(answer("100", 0, 0, 0)), ON);
        assert_eq!(core.record().acked, Counts::default(), "acked is clamped down to what is left");
        assert!(!core.status(&Extra::default(), &tr()).unacked);
    }

    #[test]
    fn a_read_only_view_leaves_unseen_chests_unseen_while_opening_acks_them() {
        let me = acct("1");
        let mut core = core_for(&me);
        run(&mut core, &me, "100", Mode::Plain, ok(answer("100", 0, 2, 0)), ON);
        let later = Instant::now() + Duration::from_secs(120);
        let (plan, acked) = core.collection_plan(Some("100"), false, later);
        assert_eq!((plan, acked), (Plan::ReadNow { channel: "100".into(), seen: false }, false));
        assert!(core.status(&Extra::default(), &tr()).unacked, "a look is not an opening");
        assert_eq!(core.record().acked, Counts::default());
        let fresh = core.collection_plan(Some("100"), false, later + Duration::from_secs(1));
        assert_eq!(fresh, (Plan::Folded, false), "the same fold as the emote menu");
        let (plan, acked) = core.collection_plan(Some("100"), true, later + Duration::from_secs(120));
        assert_eq!((plan, acked), (Plan::ReadNow { channel: "100".into(), seen: true }, true));
        assert!(!core.status(&Extra::default(), &tr()).unacked);
        assert_eq!(core.record().acked, paid(2));
    }

    fn stored(channel: &str) -> StoredSeason {
        StoredSeason { answer: answer(channel, 0, 2, 0), read_at_ms: 1_765_000_000_000 }
    }

    fn disk_with_a_season() -> HashMap<String, UserRecord> {
        let mut records = HashMap::new();
        records.insert(
            "1".to_string(),
            UserRecord {
                counts: paid(2),
                last_channel: Some(ChannelRef { id: "42".into(), login: "somechannel".into() }),
                eligible: true,
                season: Some(stored("42")),
                ..UserRecord::default()
            },
        );
        records.insert("2".to_string(), UserRecord { counts: paid(1), ..UserRecord::default() });
        decode_records(&encode_records(&records))
    }

    fn look(core: &mut Core) -> LegendaryCollection {
        let status = core.status(&Extra::default(), &tr());
        core.collection_view(None, status, &Extra::default(), None, Utc::now(), &tr())
    }

    #[test]
    fn a_cold_start_shows_the_stored_season_read_only_and_never_another_accounts() {
        let me = acct("1");
        let mut core = Core::default();
        core.install_records(disk_with_a_season());
        core.sync_account(Some(&me));
        let (_, acked) = core.collection_plan(None, false, Instant::now());
        assert!(!acked);
        let view = look(&mut core);
        assert_eq!(view.season.as_ref().map(|s| s.name.as_str()), Some("Legendary Emotes"));
        assert!(view.season.as_ref().is_some_and(|s| !s.can_open), "no Open without a channel");
        assert!(view.status.unacked, "a look acks nothing");
        assert_eq!(core.record().acked, Counts::default());
        core.sync_account(Some(&acct("2")));
        assert!(look(&mut core).season.is_none(), "another account's season is never shown");
        core.sync_account(None);
        assert!(look(&mut core).season.is_none(), "signed out shows none");
        core.sync_account(Some(&me));
        assert!(look(&mut core).season.is_some(), "back on the account it returns");
        let mut early = Core::default();
        early.sync_account(Some(&me));
        early.install_records(disk_with_a_season());
        assert!(look(&mut early).season.is_some(), "records loaded after the account is known");
        let mut other_first = Core::default();
        other_first.sync_account(Some(&acct("2")));
        other_first.install_records(disk_with_a_season());
        assert!(look(&mut other_first).season.is_none());
    }

    #[test]
    fn an_accepted_answer_is_stored_for_the_next_run() {
        let me = acct("1");
        let mut core = core_for(&me);
        run(&mut core, &me, "100", Mode::Plain, ok(answer("100", 0, 2, 0)), ON);
        let kept = core.record().season.expect("stored");
        assert_eq!((kept.answer, kept.read_at_ms > 0), (answer("100", 0, 2, 0), true));
        run(&mut core, &me, "200", Mode::Plain, null(), ON);
        run(&mut core, &me, "300", Mode::Plain, failed(), ON);
        assert_eq!(
            core.record().season.map(|s| s.answer.channel_id).as_deref(),
            Some("100"),
            "one season, the newest answer"
        );
    }

    #[test]
    fn a_stale_stored_season_reads_once_through_the_last_channel() {
        let me = acct("1");
        let mut core = Core::default();
        core.install_records(disk_with_a_season());
        core.sync_account(Some(&me));
        let t0 = Instant::now();
        assert_eq!(core.collection_plan(None, false, t0), (Plan::ReadNow { channel: "42".into(), seen: false }, false));
        assert_eq!(core.collection_plan(None, false, t0 + Duration::from_secs(1)), (Plan::Folded, false), "one read");
        run(&mut core, &me, "42", Mode::Plain, ok(answer("42", 0, 2, 0)), ON);
        assert_eq!(
            core.collection_plan(None, false, Instant::now() + Duration::from_secs(10)),
            (Plan::Skip, false),
            "a fresh answer is not read again"
        );
        let mut nowhere = Core::default();
        let mut records = disk_with_a_season();
        records.get_mut("1").unwrap().last_channel = None;
        nowhere.install_records(records);
        nowhere.sync_account(Some(&me));
        assert_eq!(nowhere.collection_plan(None, false, t0), (Plan::Skip, false), "no last channel, no read");
        assert!(look(&mut nowhere).season.is_some(), "the stored season still shows");
    }

    #[test]
    fn an_ended_season_never_comes_back_and_the_last_channels_null_clears_the_stored_one() {
        let me = acct("1");
        let mut records = disk_with_a_season();
        let ended_answer = SeasonAnswer { ends_at: Some("2020-01-10T00:00:00Z".into()), ..answer("42", 0, 2, 0) };
        records.get_mut("1").unwrap().season = Some(StoredSeason { answer: ended_answer, read_at_ms: 1 });
        let mut core = Core::default();
        core.install_records(records);
        core.sync_account(Some(&me));
        assert!(core.latest.is_none(), "an ended season is not restored");
        assert!(look(&mut core).season.is_none());
        let mut live = core_for(&me);
        run(&mut live, &me, "42", Mode::Plain, ok(answer("42", 0, 2, 0)), ON);
        assert!(look(&mut live).season.is_some());
        assert!(ended(Some("2099-01-10T00:00:00Z"), at_utc("2099-01-10T00:00:00Z")));
        assert!(!ended(Some("2099-01-10T00:00:00Z"), at_utc("2099-01-09T23:59:59Z")));
        assert!(!ended(None, Utc::now()) && !ended(Some("soon"), Utc::now()));
        let late = live.season_for(None, at_utc("2099-01-10T00:00:01Z"));
        assert!(late.is_none(), "a season held in memory stops showing once it ends");
        let other = run(&mut live, &me, "200", Mode::Plain, null(), ON);
        assert!(!other.record_changed && live.record().season.is_some(), "another channel's null keeps it");
        let last = run(&mut live, &me, "42", Mode::Plain, null(), ON);
        assert!(last.record_changed && last.view_changed);
        assert_eq!(live.record().season, None, "the last channel's null clears the stored season");
        assert!(live.latest.is_none() && look(&mut live).season.is_none());
        live.sync_account(Some(&acct("2")));
        live.sync_account(Some(&me));
        assert!(look(&mut live).season.is_none(), "and it does not come back on the next start");
    }

    fn at_utc(raw: &str) -> DateTime<Utc> {
        DateTime::parse_from_rfc3339(raw).unwrap().with_timezone(&Utc)
    }

    const SHAPE_URL: &str =
        "http://127.0.0.1:4321/cache/abc/emotes/legendary-shape_emotesv2_b4a08d6c12a74388a213d454eacd3626-0123abcd.png";

    #[test]
    fn the_status_and_collection_match_the_shared_wire() {
        let wire: serde_json::Value =
            serde_json::from_str(include_str!("../../../src/services/legendaryWire.json")).unwrap();
        let me = acct("1");
        let mut core = core_for(&me);
        let season = SeasonAnswer {
            pool: vec![
                pool_emote_of(POG_UNCOMMON, "PogChampUncommon", Tier::Uncommon, true),
                PoolEmote { animated: true, ..pool_emote_of(KAPPA_DIVINE, "KappaDivine", Tier::Divine, false) },
            ],
            bonus: Some((6, 10)),
            ..answer("100", 0, 2, 0)
        };
        run(&mut core, &me, "100", Mode::Plain, ok(season.clone()), ON);
        let status = core.status(&Extra::default(), &tr());
        assert_eq!(serde_json::to_value(&status).unwrap(), wire["legendaryStatus"]);
        let shapes = HashMap::from([(KAPPA_DIVINE.to_string(), SHAPE_URL.to_string())]);
        let now = at_utc("2099-01-01T00:00:00Z");
        let collection = LegendaryCollection {
            status,
            season: Some(season_view(&season, core.record().counts, &[], &shapes, true, now, &tr())),
            earlier: Vec::new(),
            results: None,
            empty_line: None,
        };
        assert_eq!(serde_json::to_value(&collection).unwrap(), wire["legendaryCollection"]);
    }

    #[test]
    fn with_notices_off_nothing_is_delivered_and_no_backlog_waits() {
        let me = acct("1");
        let mut core = core_for(&me);
        let off = AcceptCtx { quiet: false, notify_on: false };
        let out = run(&mut core, &me, "100", Mode::Plain, ok(answer("100", 3, 0, 0)), off);
        assert_eq!(out.announce, None);
        assert_eq!(core.record().notified, Counts { free: 3, paid: 0, ftue: 0 });
        let on_again = run(&mut core, &me, "100", Mode::Plain, ok(answer("100", 3, 0, 0)), ON);
        assert_eq!(on_again.announce, None, "switching notices on announces no backlog");
    }

    #[test]
    fn right_after_an_open_the_notice_waits_until_the_quiet_window_ends() {
        let me = acct("1");
        let mut core = core_for(&me);
        let quiet = AcceptCtx { quiet: true, notify_on: true };
        let held = run(&mut core, &me, "100", Mode::Plain, ok(answer("100", 1, 0, 0)), quiet);
        assert_eq!(held.announce, None);
        assert_eq!(core.record().notified, Counts::default());
        let later = run(&mut core, &me, "100", Mode::Plain, ok(answer("100", 1, 0, 0)), ON);
        assert_eq!(later.announce, Some(Counts { free: 1, paid: 0, ftue: 0 }));
    }

    #[test]
    fn the_record_lives_in_the_app_data_folder_and_a_bad_file_is_no_record() {
        let mut records = HashMap::new();
        records.insert(
            "1".to_string(),
            UserRecord {
                counts: paid(2),
                acked: paid(1),
                notified: paid(2),
                last_channel: Some(ChannelRef { id: "100".into(), login: "somechannel".into() }),
                eligible: true,
                owns: true,
                season: Some(stored("100")),
            },
        );
        assert_eq!(decode_records(&encode_records(&records)), records);
        assert!(decode_records(b"not json").is_empty());
        assert!(decode_records(b"{\"1\": 5}").is_empty());
        let old: HashMap<String, UserRecord> = decode_records(br#"{"1":{"counts":{"paid":1}}}"#);
        assert_eq!(old.get("1").map(|r| (r.counts, r.eligible)), Some((paid(1), false)));
        let src = include_str!("legendary_season.rs");
        let body = &src[src.find("fn record_path()").unwrap()..src.find("fn schedule_save()").unwrap()];
        assert!(body.contains("get_app_data_dir()"), "Clear cache never removes the record");
        assert!(!body.contains(concat!("get_cache", "_dir")));
    }

    #[test]
    fn the_notice_says_premium_only_when_every_chest_is_premium() {
        assert_eq!(notice_line(paid(1), &tr()), "You got a Premium Emote Chest");
        assert_eq!(notice_line(paid(3), &tr()), "You got 3 Premium Emote Chests");
        assert_eq!(notice_line(Counts { free: 1, paid: 0, ftue: 0 }, &tr()), "You got an Emote Chest");
        assert_eq!(notice_line(Counts { free: 1, paid: 1, ftue: 0 }, &tr()), "You got 2 Emote Chests");
        let de = Translator::new(LocaleId::De);
        assert_eq!(notice_line(Counts { free: 2, paid: 0, ftue: 0 }, &de), "Du hast 2 Emote-Truhen bekommen");
    }

    #[cfg(desktop)]
    #[test]
    fn the_island_event_and_the_system_notice_carry_the_same_line_and_click() {
        let waiting = ChestsWaiting {
            line: notice_line(paid(1), &tr()),
            action: NoticeAction::Legendary { channel: Some("somechannel".into()) },
        };
        assert_eq!(
            serde_json::to_value(&waiting).unwrap(),
            json!({ "line": "You got a Premium Emote Chest", "action": { "type": "legendary", "channel": "somechannel" } })
        );
        let notice = mirrored_notice("1", 42, &waiting, &tr());
        assert_eq!(notice.id, "legendary-chests-1-42");
        assert_eq!(notice.kind, "legendary_chests");
        assert_eq!(notice.title, "Emote Chests");
        assert_eq!(notice.body, waiting.line);
        assert_eq!(notice.action, Some(waiting.action.clone()));
        let src = include_str!("legendary_season.rs");
        let body = &src[src.find("fn emit_waiting(").unwrap()..src.find("fn announce_results(_channel_id").unwrap()];
        assert!(body.contains("emit_to(\"main\", LEGENDARY_CHESTS_WAITING_EVENT"));
        assert!(body.contains("notification_mirror::deliver(app, notice)"));
        assert!(body.contains("fn announce(rise: Counts)"));
        assert!(body.contains("pub(crate) fn announce_results(channel_id: &str)"));
    }

    #[test]
    fn the_menu_opening_reads_at_once_and_folds_what_follows() {
        let me = acct("1");
        let mut core = core_for(&me);
        let t0 = Instant::now();
        assert_eq!(core.plan(Trigger::Picker, Some("100"), t0), Plan::ReadNow { channel: "100".into(), seen: false });
        assert_eq!(core.plan(Trigger::RoomJoined, Some("100"), t0 + Duration::from_secs(2)), Plan::Folded);
        assert_eq!(core.plan(Trigger::Picker, Some("100"), t0 + Duration::from_secs(3)), Plan::Folded);
        let ticket = core.begin_read(&me, "100", Mode::Plain);
        core.finish_read(&ticket, &ok(answer("100", 0, 0, 0)), t0 + Duration::from_secs(4), ON);
        assert_eq!(core.plan(Trigger::Picker, Some("100"), t0 + Duration::from_secs(30)), Plan::Skip);
        assert_eq!(
            core.plan(Trigger::Collection, Some("100"), t0 + Duration::from_secs(65)),
            Plan::ReadNow { channel: "100".into(), seen: true }
        );
        assert_eq!(core.plan(Trigger::Picker, Some("global"), t0), Plan::Skip, "never global or a whisper box");
        assert_eq!(core.plan(Trigger::Picker, None, t0), Plan::Skip);
    }

    #[tokio::test(start_paused = true)]
    async fn a_burst_waits_five_seconds_after_the_last_trigger_and_never_past_fifteen() {
        let me = acct("1");
        let core = Mutex::new(core_for(&me));
        let start = Instant::now();
        let plan = core.lock().unwrap().plan(Trigger::RoomJoined, Some("100"), start);
        assert_eq!(plan, Plan::Wait { channel: "100".into() });
        let poke = async {
            for _ in 0..3 {
                tokio::time::sleep(Duration::from_secs(4)).await;
                let now = Instant::now();
                assert_eq!(core.lock().unwrap().plan(Trigger::Offer, Some("100"), now), Plan::Folded);
            }
        };
        let (fired, ()) = tokio::join!(wait_due(&core, "100"), poke);
        assert!(fired);
        assert_eq!(Instant::now() - start, Duration::from_secs(15), "capped at 15 s");
        assert!(core.lock().unwrap().reading("100"));

        let second = Instant::now();
        assert_eq!(
            core.lock().unwrap().plan(Trigger::OwnSub, Some("200"), second),
            Plan::Wait { channel: "200".into() }
        );
        let once = async {
            tokio::time::sleep(Duration::from_secs(3)).await;
            let now = Instant::now();
            core.lock().unwrap().plan(Trigger::OwnSub, Some("200"), now);
        };
        let (fired, ()) = tokio::join!(wait_due(&core, "200"), once);
        assert!(fired);
        assert_eq!(Instant::now() - second, Duration::from_secs(8), "five seconds after the last trigger");
    }

    #[tokio::test(start_paused = true)]
    async fn a_forced_read_cancels_a_waiting_read() {
        let me = acct("1");
        let core = Mutex::new(core_for(&me));
        let now = Instant::now();
        assert_eq!(core.lock().unwrap().plan(Trigger::Offer, Some("100"), now), Plan::Wait { channel: "100".into() });
        core.lock().unwrap().force("100", now);
        assert!(!wait_due(&core, "100").await, "the waiting read is gone");
        assert_eq!(Instant::now(), now, "and nothing slept");
    }

    #[test]
    fn an_offline_forced_read_writes_nothing() {
        let me = acct("1");
        let mut core = core_for(&me);
        run(&mut core, &me, "100", Mode::Plain, ok(answer("100", 0, 2, 0)), ON);
        let rec = core.record();
        let out = run(&mut core, &me, "100", Mode::Seen, failed(), ON);
        assert!(!out.record_changed && out.announce.is_none());
        assert_eq!(core.record(), rec, "unchanged counts: the open path can say nothing was opened");
        let t = Instant::now();
        assert!(!core.stale("100", t), "a failure backs off 30 s");
        assert!(core.stale("100", t + Duration::from_secs(31)));
        assert!(
            matches!(core.cells.get("100").map(|c| &c.state), Some(CellState::Answer(_))),
            "the last answer stays shown"
        );
    }

    #[test]
    fn account_wide_reads_use_the_last_channel_once_a_minute() {
        let me = acct("1");
        let mut core = core_for(&me);
        let t0 = Instant::now();
        assert_eq!(core.plan(Trigger::OnScreen, None, t0), Plan::Skip, "no last channel yet");
        let ticket = core.begin_read(&me, "42", Mode::Plain);
        core.finish_read(&ticket, &ok(answer("42", 0, 0, 0)), t0, ON);
        let at = |s: u64| t0 + Duration::from_secs(s);
        assert_eq!(core.plan(Trigger::OnScreen, None, at(10)), Plan::Skip);
        assert_eq!(core.plan(Trigger::Resubscribed, None, at(20)), Plan::Skip);
        assert_eq!(core.plan(Trigger::OpenElsewhere, None, at(30)), Plan::Skip);
        assert_eq!(core.plan(Trigger::Grant, None, at(31)), Plan::ReadNow { channel: "42".into(), seen: false });
        assert_eq!(core.plan(Trigger::Grant, None, at(32)), Plan::ReadNow { channel: "42".into(), seen: false });
        assert_eq!(core.plan(Trigger::OnScreen, None, at(61)), Plan::ReadNow { channel: "42".into(), seen: false });
        assert_eq!(core.plan(Trigger::Resubscribed, None, at(62)), Plan::Folded);
        let ticket = core.begin_read(&me, "42", Mode::Plain);
        core.finish_read(&ticket, &ok(answer("42", 0, 0, 0)), at(63), ON);
        assert_eq!(core.plan(Trigger::OpenElsewhere, None, at(70)), Plan::Skip);
        assert_eq!(
            core.plan(Trigger::OpenElsewhere, None, at(124)),
            Plan::ReadNow { channel: "42".into(), seen: false }
        );
    }

    #[test]
    fn the_status_words_follow_the_app_language() {
        let me = acct("1");
        let mut core = core_for(&me);
        run(&mut core, &me, "100", Mode::Plain, ok(answer("100", 0, 2, 0)), ON);
        let en = core.status(&Extra::default(), &tr());
        assert_eq!(en.entry_label, "Emote Collection, 1 of 2 \u{b7} 2 Emote Chests");
        let de = core.status(&Extra::default(), &Translator::new(LocaleId::De));
        assert_eq!(de.entry_label, "Emote-Sammlung, 1 von 2 \u{b7} 2 Emote-Truhen");
        let i18n = include_str!("i18n.rs").replace("\r\n", "\n");
        assert_eq!(i18n.matches("let _ = app.emit(APP_LOCALE_CHANGED_EVENT, payload);").count(), 2);
        assert_eq!(
            i18n.matches("crate::services::legendary_season::emit_status();").count(),
            2,
            "every locale change re-sends the status in the new words"
        );
    }

    #[test]
    fn the_status_shows_the_entry_for_eligible_owners_chests_or_results() {
        let me = acct("1");
        let mut core = core_for(&me);
        assert!(!core.status(&Extra::default(), &tr()).can_show_entry, "outside the rollout and owning nothing");
        let pulled =
            Extra { pulled: vec![pool_emote_of(POG_RARE, "PogChampRare", Tier::Rare, true)], ..Extra::default() };
        assert!(core.status(&pulled, &tr()).owns);
        let waiting = Extra { results_waiting: true, ..Extra::default() };
        let status = core.status(&waiting, &tr());
        assert!(status.can_show_entry && status.results_waiting);
        assert_eq!(status.entry_label, "Emote Collection \u{b7} Your opened Emote Chests are waiting");
        let signed_out = Core::default().status(&Extra::default(), &tr());
        assert!(!signed_out.can_show_entry && !signed_out.eligible);
        assert_eq!(signed_out.entry_label, "Emote Collection");
    }

    #[test]
    fn owns_follows_the_twitch_list() {
        let me = acct("1");
        let mut core = core_for(&me);
        let found = vec![ListEmote { id: CLAP_EPIC.into(), token: "ClapHandsEpic".into(), animated: true }];
        assert!(core.note_list("1", found, true));
        assert!(core.record().owns);
        assert!(!core.note_list("1", Vec::new(), false), "a partial list never clears it");
        assert!(core.record().owns);
        assert!(core.note_list("1", Vec::new(), true));
        assert!(!core.record().owns);
        let fetched: Vec<Emote> = serde_json::from_value(json!([
            { "id": CLAP_EPIC, "name": "ClapHandsEpic", "url": "", "provider": "twitch", "animated": true },
            { "id": "emotesv2_5e9e0000000000000000000000000001", "name": "FooRare", "url": "", "provider": "twitch" },
            { "id": "25", "name": "Kappa", "url": "", "provider": "twitch" },
            { "id": "60ae", "name": "CoolEpic", "url": "", "provider": "7tv" }
        ]))
        .unwrap();
        let ids: Vec<String> = legendary_in_list(&fetched).into_iter().map(|e| e.id).collect();
        assert_eq!(ids, [CLAP_EPIC, "emotesv2_5e9e0000000000000000000000000001"]);
    }

    #[test]
    fn a_season_answer_reads_pool_chests_bonus_and_end() {
        let body = json!({ "data": {
            "currentUser": { "id": "1" },
            "legendaryEmoteSeason": {
                "id": "s1",
                "campaign": { "id": "c1", "name": "Legendary Emotes", "status": "ACTIVE", "startsAt": "2026-12-01T00:00:00Z", "endsAt": "2027-01-10T00:00:00Z" },
                "emotePool": [
                    { "tier": "RARE", "isOwned": true, "emote": { "id": POG_RARE, "token": "PogChampRare", "assetType": "STATIC" } },
                    { "tier": "DIVINE", "isOwned": false, "emote": { "id": KAPPA_DIVINE, "token": "KappaDivine", "assetType": "ANIMATED" } },
                    { "tier": "MYTHIC", "isOwned": false, "emote": { "id": "x", "token": "XMythic" } }
                ],
                "userProgress": {
                    "chestInventory": [
                        { "chestType": "FTUE", "unopenedCount": 1 },
                        { "chestType": "PAID", "unopenedCount": 2 },
                        { "chestType": "FREE", "unopenedCount": 0 }
                    ],
                    "bonusChestProgress": { "duplicates": 6, "duplicatesPerBonusChest": 10 }
                }
            }
        }});
        let Parsed::Read(SeasonRead::Answer(a)) = parse_season(&body, "1", "100", &tr()) else {
            panic!("an answer");
        };
        assert_eq!(a.channel_id, "100");
        assert_eq!(a.campaign_name, "Legendary Emotes");
        assert_eq!(a.ends_at.as_deref(), Some("2027-01-10T00:00:00Z"));
        assert_eq!(
            a.pool,
            vec![
                PoolEmote {
                    id: POG_RARE.into(),
                    token: "PogChampRare".into(),
                    tier: Tier::Rare,
                    owned: true,
                    animated: false
                },
                PoolEmote {
                    id: KAPPA_DIVINE.into(),
                    token: "KappaDivine".into(),
                    tier: Tier::Divine,
                    owned: false,
                    animated: true
                },
            ]
        );
        assert_eq!(Counts::of(&a.chests), Counts { free: 0, paid: 2, ftue: 1 });
        assert_eq!(a.bonus, Some((6, 10)));
        let errors = json!({ "errors": [{ "message": "service error", "path": ["legendaryEmoteSeason"] }], "data": { "currentUser": { "id": "1" }, "legendaryEmoteSeason": null } });
        assert!(
            matches!(parse_season(&errors, "1", "100", &tr()), Parsed::Read(SeasonRead::Failed(_))),
            "an error is failed, never null"
        );
        let off = json!({ "data": { "currentUser": { "id": "1" }, "legendaryEmoteSeason": null } });
        assert!(matches!(parse_season(&off, "1", "100", &tr()), Parsed::Read(SeasonRead::Null)));
        let no_bonus = json!({ "data": { "currentUser": { "id": "1" }, "legendaryEmoteSeason": { "emotePool": [], "userProgress": { "chestInventory": [] } } } });
        let Parsed::Read(SeasonRead::Answer(bare)) = parse_season(&no_bonus, "1", "100", &tr()) else {
            panic!("an answer");
        };
        assert_eq!(bare.bonus, None);
    }

    #[test]
    fn the_collection_groups_families_in_tier_order_and_lists_earlier_ones() {
        let season = SeasonAnswer {
            pool: vec![
                pool_emote_of(POG_RARE, "PogChampRare", Tier::Rare, false),
                pool_emote_of(KAPPA_DIVINE, "KappaDivine", Tier::Divine, false),
                pool_emote_of(POG_UNCOMMON, "PogChampUncommon", Tier::Uncommon, true),
            ],
            ends_at: Some("2027-01-10T00:00:00Z".into()),
            ..answer("100", 0, 0, 0)
        };
        let pulled = vec![pool_emote_of(POG_RARE, "PogChampRare", Tier::Rare, true)];
        let now = DateTime::parse_from_rfc3339("2026-12-29T00:00:00Z").unwrap().with_timezone(&Utc);
        let view = season_view(&season, paid(2), &pulled, &HashMap::new(), true, now, &tr());
        let families: Vec<(&str, Vec<(Tier, bool)>)> = view
            .families
            .iter()
            .map(|f| (f.family.as_str(), f.emotes.iter().map(|e| (e.tier, e.owned)).collect()))
            .collect();
        assert_eq!(
            families,
            vec![
                ("PogChamp", vec![(Tier::Uncommon, true), (Tier::Rare, true)]),
                ("Kappa", vec![(Tier::Divine, false)]),
            ]
        );
        assert_eq!((view.owned, view.total), (2, 3));
        assert_eq!(view.chests_line.as_deref(), Some("2 Emote Chests ready"));
        assert_eq!(view.bonus_line.as_deref(), Some("4 of 10 duplicates toward a bonus Emote Chest"));
        assert_eq!(view.bonus, Some(BonusProgress { duplicates: 4, duplicates_per_bonus: 10 }));
        assert_eq!(view.ends_line.as_deref(), Some("Ends in 12 days"));
        assert_eq!(view.how_to_earn.len(), 4);
        assert!(view.how_to_earn.iter().all(|line| !line.starts_with("legendary-")));
        let none = season_view(
            &SeasonAnswer { bonus: None, ..season.clone() },
            Counts::default(),
            &[],
            &HashMap::new(),
            false,
            now,
            &tr(),
        );
        assert_eq!((none.chests_line, none.bonus_line, none.bonus), (None, None, None));
        let zero_goal = season_view(
            &SeasonAnswer { bonus: Some((3, 0)), ..season.clone() },
            Counts::default(),
            &[],
            &HashMap::new(),
            false,
            now,
            &tr(),
        );
        assert_eq!((zero_goal.bonus_line, zero_goal.bonus), (None, None), "a goal of 0 is no meter");
        let list = vec![
            ListEmote { id: COOL_UNCOMMON.into(), token: "CoolCatUncommon".into(), animated: false },
            ListEmote { id: POG_UNCOMMON.into(), token: "PogChampUncommon".into(), animated: false },
            ListEmote { id: CLAP_EPIC.into(), token: "ClapHandsEpic".into(), animated: true },
            ListEmote {
                id: "emotesv2_5e9e0000000000000000000000000001".into(),
                token: "FooRare".into(),
                animated: false,
            },
        ];
        let earlier: Vec<(String, Tier)> =
            earlier_emotes(&list, Some(&season)).into_iter().map(|e| (e.token, e.tier)).collect();
        assert_eq!(
            earlier,
            vec![("ClapHandsEpic".to_string(), Tier::Epic), ("CoolCatUncommon".to_string(), Tier::Uncommon)]
        );
        assert_eq!(earlier_emotes(&list, None).len(), 3, "with no season every owned one is listed");
        assert!(earlier_emotes(&list, None).iter().all(|e| e.silhouette_url.is_none()));
    }

    #[test]
    fn every_animated_pool_emote_carries_its_silhouette_and_still_ones_never_do() {
        let animated = |id: &str, token: &str, tier: Tier, owned: bool| PoolEmote {
            animated: true,
            ..pool_emote_of(id, token, tier, owned)
        };
        let season = SeasonAnswer {
            pool: vec![
                animated(KAPPA_DIVINE, "KappaDivine", Tier::Divine, false),
                animated(CLAP_EPIC, "ClapHandsEpic", Tier::Epic, true),
                pool_emote_of(POG_RARE, "PogChampRare", Tier::Rare, false),
                animated(POG_UNCOMMON, "PogChampUncommon", Tier::Uncommon, false),
            ],
            ..answer("100", 0, 0, 0)
        };
        let shapes: HashMap<String, String> = [KAPPA_DIVINE, CLAP_EPIC, POG_RARE, POG_UNCOMMON]
            .iter()
            .map(|id| (id.to_string(), format!("http://127.0.0.1:1/cache/t/emotes/{id}.png")))
            .collect();
        let pulled = vec![animated(POG_UNCOMMON, "PogChampUncommon", Tier::Uncommon, true)];
        let view = season_view(&season, Counts::default(), &pulled, &shapes, false, Utc::now(), &tr());
        let urls: HashMap<String, Option<String>> = view
            .families
            .iter()
            .flat_map(|f| f.emotes.iter())
            .map(|e| (e.id.clone(), e.silhouette_url.clone()))
            .collect();
        let url_of = |id: &str| Some(format!("http://127.0.0.1:1/cache/t/emotes/{id}.png"));
        assert_eq!(urls[KAPPA_DIVINE], url_of(KAPPA_DIVINE), "locked");
        assert_eq!(urls[CLAP_EPIC], url_of(CLAP_EPIC), "owned");
        assert_eq!(urls[POG_UNCOMMON], url_of(POG_UNCOMMON), "pulled this session, for the fill-in");
        assert_eq!(urls[POG_RARE], None, "a still emote uses its normal image");
        let not_made = season_view(&season, Counts::default(), &[], &HashMap::new(), false, Utc::now(), &tr());
        assert!(not_made.families.iter().flat_map(|f| f.emotes.iter()).all(|e| e.silhouette_url.is_none()));
    }

    fn gif_of(frames: Vec<image::RgbaImage>) -> Vec<u8> {
        let mut gif = Vec::new();
        {
            let mut encoder = image::codecs::gif::GifEncoder::new(&mut gif);
            encoder.encode_frames(frames.into_iter().map(image::Frame::new)).unwrap();
        }
        gif
    }

    fn square(size: u32, opaque_side: u32) -> image::RgbaImage {
        image::RgbaImage::from_fn(size, size, |x, y| {
            if x < opaque_side && y < opaque_side {
                image::Rgba([200, 40, 40, 255])
            } else {
                image::Rgba([0, 0, 0, 0])
            }
        })
    }

    #[test]
    fn the_silhouette_frame_is_the_most_opaque_one_and_the_first_wins_a_tie() {
        let gif = gif_of(vec![square(8, 0), square(8, 4)]);
        let (index, frame) = most_opaque_frame(&gif).unwrap();
        assert_eq!(index, 1, "a blank first frame gives way to frame 2");
        assert_eq!(frame.pixels().filter(|p| p.0[3] > OPAQUE_ALPHA).count(), 16);
        let tie = gif_of(vec![square(8, 4), square(8, 4)]);
        assert_eq!(most_opaque_frame(&tie).unwrap().0, 0);
        assert!(most_opaque_frame(&gif_of(vec![square(8, 0)])).is_err(), "a blank GIF has no silhouette");
        assert!(most_opaque_frame(b"not a gif").is_err());
        let png = shape_png(&gif).unwrap();
        assert!(png.starts_with(b"\x89PNG"));
    }

    #[test]
    fn a_silhouette_url_follows_the_page_rule_for_cache_files() {
        let server = CacheFileServer { port: 4321, token: "abc".into() };
        let path = "C:\\Users\\x\\cache\\universal\\emotes\\legendary-shape_emotesv2_1-0123abcd.png";
        assert_eq!(
            page_url(path, Some(&server), "windows"),
            "http://127.0.0.1:4321/cache/abc/emotes/legendary-shape_emotesv2_1-0123abcd.png"
        );
        assert_eq!(
            page_url("C:\\c\\emotes\\a b.png", None, "windows"),
            "http://asset.localhost/C%3A%5Cc%5Cemotes%5Ca%20b.png"
        );
        assert_eq!(page_url("/home/x/emotes/a.png", None, "linux"), "asset://localhost/%2Fhome%2Fx%2Femotes%2Fa.png");
        assert_eq!(
            page_url("/data/x/other/a.png", Some(&server), "android"),
            "http://asset.localhost/%2Fdata%2Fx%2Fother%2Fa.png",
            "only the emotes folder is served by the loopback server here"
        );
    }

    #[test]
    fn a_null_channel_shows_the_owned_only_collection_and_open_uses_a_channel_that_answers() {
        let me = acct("1");
        let mut core = core_for(&me);
        run(&mut core, &me, "100", Mode::Plain, ok(answer("100", 0, 1, 0)), ON);
        run(&mut core, &me, "200", Mode::Plain, null(), ON);
        assert_eq!(core.open_channel(Some("100")).as_deref(), Some("100"));
        assert_eq!(core.open_channel(Some("200")).as_deref(), Some("100"), "else the last channel");
        assert_eq!(core.open_channel(None).as_deref(), Some("100"));
        let null_view = core.collection_view(
            Some("200"),
            core.status(&Extra::default(), &tr()),
            &Extra::default(),
            None,
            Utc::now(),
            &tr(),
        );
        assert!(null_view.season.is_none());
        assert_eq!(null_view.empty_line.as_deref(), Some("You don't have any Legendary Emotes yet."));
        let view = core.collection_view(
            Some("100"),
            core.status(&Extra::default(), &tr()),
            &Extra::default(),
            None,
            Utc::now(),
            &tr(),
        );
        assert!(view.season.as_ref().is_some_and(|s| s.can_open));
        let busy = Extra { opening: true, ..Extra::default() };
        let opening = core.collection_view(Some("100"), core.status(&busy, &tr()), &busy, None, Utc::now(), &tr());
        assert!(opening.season.as_ref().is_some_and(|s| !s.can_open));
        let whisper = core.collection_view(
            None,
            core.status(&Extra::default(), &tr()),
            &Extra::default(),
            None,
            Utc::now(),
            &tr(),
        );
        assert!(whisper.season.as_ref().is_some_and(|s| !s.can_open), "no Open without a channel");
    }

    #[test]
    fn ends_lines_count_days_then_hours() {
        let at = |s: &str| DateTime::parse_from_rfc3339(s).unwrap().with_timezone(&Utc);
        let ends = Some("2027-01-10T00:00:00Z");
        assert_eq!(ends_line(ends, at("2027-01-08T23:00:00Z"), &tr()).as_deref(), Some("Ends in 1 day"));
        assert_eq!(ends_line(ends, at("2027-01-09T19:00:00Z"), &tr()).as_deref(), Some("Ends in 5 hours"));
        assert_eq!(ends_line(ends, at("2027-01-09T23:30:00Z"), &tr()).as_deref(), Some("Ends in 1 hour"));
        assert_eq!(ends_line(ends, at("2027-01-10T00:00:01Z"), &tr()), None);
        assert_eq!(ends_line(None, at("2027-01-01T00:00:00Z"), &tr()), None);
        let ja = Translator::new(LocaleId::Ja);
        assert_eq!(ends_line(ends, at("2026-12-29T00:00:00Z"), &ja).as_deref(), Some("残り12日で終了"));
    }

    #[test]
    fn own_subs_are_read_from_the_sender_login() {
        let line = |id: &str| {
            format!("@login=SomeViewer;msg-id={id};room-id=100;msg-param-recipient-user-name=other :tmi.twitch.tv USERNOTICE #chan")
        };
        for kind in ["sub", "resub", "subgift", "submysterygift"] {
            assert_eq!(sub_sender(&line(kind)), Some(("100".to_string(), "someviewer".to_string())), "{kind}");
        }
        for kind in ["raid", "giftpaidupgrade", "emotelevelingchestshare"] {
            assert_eq!(sub_sender(&line(kind)), None, "{kind}");
        }
        assert_eq!(sub_sender("PING :tmi.twitch.tv"), None);
    }

    #[test]
    fn each_offer_reads_once_per_run() {
        let mut core = Core::default();
        assert!(core.first_offer("100", "milestone-1"));
        assert!(!core.first_offer("100", "milestone-1"));
        assert!(core.first_offer("100", "milestone-2"));
        assert!(core.first_offer("200", "milestone-1"));
    }

    #[test]
    fn the_season_query_is_the_one_the_manifest_names() {
        assert!(SEASON_QUERY.starts_with("query StreamNookLegendarySeason($channelID: ID!) {"));
        for field in
            ["currentUser { id }", "endsAt", "isOwned", "assetType", "unopenedCount", "duplicatesPerBonusChest"]
        {
            assert!(SEASON_QUERY.contains(field), "{field}");
        }
        let body = season_body("100");
        assert_eq!(body["operationName"], "StreamNookLegendarySeason");
        assert_eq!(body["variables"]["channelID"], "100");
        assert!(is_channel_id("71092938") && !is_channel_id("global") && !is_channel_id(""));
    }

    #[test]
    fn every_key_the_rust_code_reads_is_in_all_six_catalogs() {
        const KEYS: &[&str] = &[
            "legendary-collection-title",
            "legendary-entry-owned",
            "legendary-entry-chests",
            "legendary-entry-results",
            "legendary-chests-line",
            "legendary-bonus-line",
            "legendary-ends-days",
            "legendary-ends-hours",
            "legendary-empty-signed-out",
            "legendary-empty-loading",
            "legendary-empty-none",
            "legendary-wrong-account",
            "legendary-notice-title",
            "legendary-notice-chests",
            "legendary-notice-premium",
            "legendary-open",
            "legendary-done",
            "legendary-back",
            "legendary-new",
            "legendary-duplicate",
            "legendary-not-collected",
            "legendary-share",
            "legendary-strip-dismiss",
            "legendary-intro-chest",
            "legendary-earlier-title",
            "legendary-how-to-earn-title",
            "alert-type-legendary_chests-title",
            "alert-type-legendary_chests-detail",
            "settings-row-emote-chests",
            "settings-desc-the-strip-above-the-chat-7350",
            "settings-desc-within-a-few-minutes-of-0949",
        ];
        let mut keys: Vec<&str> = KEYS.to_vec();
        keys.extend(HOW_TO_EARN);
        for locale in LocaleId::ALL {
            let tr = Translator::new(*locale);
            let source = locale.ftl_source().replace("\r\n", "\n");
            for key in &keys {
                let line = format!("{key} =");
                assert!(source.lines().any(|l| l.starts_with(&line)), "{key} is missing from {}.ftl", locale.code());
                let args = [
                    ("count", count_arg(2)),
                    ("owned", count_arg(1)),
                    ("total", count_arg(2)),
                    ("goal", count_arg(10)),
                ];
                assert!(tr.try_t_args(key, &args).is_some(), "{key} does not resolve in {}", locale.code());
            }
        }
    }

    #[test]
    fn a_refused_read_publishes_its_words_and_an_accepted_read_or_account_switch_clears_them() {
        let a = acct("1");
        let b = acct("2");
        let mut core = core_for(&a);
        let now = Instant::now();
        let tr = tr();
        assert!(matches!(core.plan(Trigger::Collection, Some("100"), now), Plan::ReadNow { .. }));
        let ticket = core.begin_read(&a, "100", Mode::Seen);
        let wrong = tr.t("legendary-wrong-account");
        let out = core.finish_read(&ticket, &Parsed::Refused(wrong.clone()), now, AcceptCtx::default());
        assert!(!out.kept);
        assert!(out.view_changed, "refusal must publish so the collection stops showing Gathering");
        let status = core.status(&Extra::default(), &tr);
        let view = core.collection_view(Some("100"), status, &Extra::default(), None, Utc::now(), &tr);
        assert_eq!(view.empty_line.as_deref(), Some(wrong.as_str()));

        let ticket2 = core.begin_read(&a, "100", Mode::Seen);
        let out2 = core.finish_read(&ticket2, &Parsed::Read(SeasonRead::Null), now, AcceptCtx::default());
        assert!(out2.kept);
        assert!(out2.view_changed);
        let status2 = core.status(&Extra::default(), &tr);
        let view2 = core.collection_view(Some("100"), status2, &Extra::default(), None, Utc::now(), &tr);
        assert_eq!(view2.empty_line.as_deref(), Some(tr.t("legendary-empty-none").as_str()));

        let ticket3 = core.begin_read(&a, "100", Mode::Seen);
        core.finish_read(&ticket3, &Parsed::Refused(wrong), now, AcceptCtx::default());
        core.sync_account(Some(&b));
        let status3 = core.status(&Extra::default(), &tr);
        let view3 = core.collection_view(Some("100"), status3, &Extra::default(), None, Utc::now(), &tr);
        assert_eq!(view3.empty_line.as_deref(), Some(tr.t("legendary-empty-none").as_str()));
    }

    #[test]
    fn an_epoch_discarded_read_still_clears_loading_and_publishes() {
        let a = acct("1");
        let mut core = core_for(&a);
        let now = Instant::now();
        core.force("100", now);
        let ticket = core.begin_read(&a, "100", Mode::Seen);
        core.epoch += 1;
        let out = core.finish_read(
            &ticket,
            &Parsed::Read(SeasonRead::Answer(answer("100", 0, 0, 0))),
            now,
            AcceptCtx::default(),
        );
        assert!(!out.kept);
        assert!(out.view_changed, "clearing the last in-flight read must publish");
        assert!(!core.reading("100"));
    }

    #[tokio::test(start_paused = true)]
    async fn a_failed_silhouette_retries_after_ten_minutes() {
        let pool = vec![PoolEmote {
            id: KAPPA_DIVINE.into(),
            token: "KappaDivine".into(),
            tier: Tier::Divine,
            owned: false,
            animated: true,
        }];
        let mut shapes: HashMap<String, Shape> = HashMap::new();
        let start = Instant::now();
        shapes.insert(KAPPA_DIVINE.into(), Shape::Failed(start));
        assert!(shapes_to_make(&pool, &mut shapes, start + Duration::from_secs(9 * 60)).is_empty());
        let retry = shapes_to_make(&pool, &mut shapes, start + SHAPE_RETRY_AFTER);
        assert_eq!(retry, vec![KAPPA_DIVINE.to_string()]);
        assert_eq!(shapes.get(KAPPA_DIVINE), Some(&Shape::Making));
    }
}
