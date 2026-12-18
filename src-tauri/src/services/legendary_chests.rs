//! Opening the viewer's Emote Chests, and the payloads Rust sends the pages
//! about Legendary Emotes.
//!
//! One open at a time per account, one transaction for every waiting Emote
//! Chest, the way twitch.tv does it: Twitch's persisted
//! `EmoteLevelingOpenChests` mutation, sent with a Client-Integrity token,
//! answers a transaction id, and the pulls arrive on Hermes as an `OPEN` push
//! whose `open.id` is that id. Season reads at 2, 5, 10 and 20 s watch the
//! Emote Chests leave the inventory; when one shows that before the push, the
//! owned-pool difference stands in as provisional results until the push
//! upgrades them. Results are held until the viewer has seen them (Done) or
//! for ten minutes from when a window was next on screen, so a menu closed
//! mid-wait never loses the reveal, and no new open starts while they wait.
//!
//! Every Legendary Emote the account gains this run (an open here, or
//! Twitch's entitlement push for one opened anywhere) is dressed into the
//! Twitch emote lists the app holds (`twitch_smilies::wear_own`), so it can be
//! typed at once.

use std::collections::{HashMap, HashSet};
use std::sync::{Arc, Mutex, MutexGuard, OnceLock};
use std::time::Duration;

use serde::{Deserialize, Serialize};
use serde_json::Value;
use sn_i18n::{FluentValue, Translator};
use tokio::sync::{broadcast, watch, Notify};
use tokio::time::{sleep_until, Instant};

use crate::services::emote_service::{Emote, EmoteService};
use crate::services::hermes_user::{self, ChestPush, OpenPush};
use crate::services::legendary_emotes::{LegendaryMark, Tier};
use crate::services::legendary_season::{self, AccountKey, PoolEmote, SeasonAnswer, SeasonRead};
use crate::services::twitch_integrity::Integrity;
use crate::services::twitch_web_gql::{self, SendOutcome};

/// Emitted to every window when an open starts or ends, or held results
/// change: `OpenChanged`.
pub const OPEN_CHANGED_EVENT: &str = "legendary-open-changed";

const OPEN_OPERATION: &str = "EmoteLevelingOpenChests";
const OPEN_HASH: &str = "4c1de2ed8df577dd8d2b78f1ec5f7e785ce4bea27bc819729d0d4d40e550b0cd";
const SHARE_OPERATION: &str = "StreamNookShareEmoteChestPulls";
const SHARE_MUTATION: &str = "mutation StreamNookShareEmoteChestPulls($input: ShareChestOpenResultsInput!) { shareChestOpenResults(input: $input) { error { code message } } }";
const TAG: &str = "Legendary";
const READY_WAIT: Duration = Duration::from_secs(3);
const WINDOW: Duration = Duration::from_secs(30);
const READ_AT: [Duration; 4] = [
    Duration::from_secs(2),
    Duration::from_secs(5),
    Duration::from_secs(10),
    Duration::from_secs(20),
];
const QUIET_AFTER: Duration = Duration::from_secs(30);
const HOLD_FOR: Duration = Duration::from_secs(10 * 60);
const RESULTS_NOTICE_GRACE: Duration = Duration::from_millis(1500);
const SHARE_GONE: [&str; 3] = ["INVALID_REQUEST", "NOT_ALLOWED", "SHARE_NOT_FOUND"];

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct ChestCounts {
    pub free: u32,
    pub paid: u32,
    pub ftue: u32,
}

impl ChestCounts {
    pub fn total(&self) -> u32 {
        self.free
            .saturating_add(self.paid)
            .saturating_add(self.ftue)
    }

    /// Only intro Emote Chests: Twitch does not let their pulls be shared.
    pub fn introductory(&self) -> bool {
        self.ftue > 0 && self.free == 0 && self.paid == 0
    }
}

#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct LegendaryStatus {
    pub eligible: bool,
    pub owns: bool,
    pub chests: ChestCounts,
    pub unacked: bool,
    pub results_waiting: bool,
    pub opening: bool,
    pub can_show_entry: bool,
    /// The entry glyph's tooltip and aria-label, in the app language.
    pub entry_label: String,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct CollectionEmote {
    pub id: String,
    pub token: String,
    pub tier: Tier,
    pub family: String,
    pub owned: bool,
    pub animated: bool,
    /// The still first frame of an animated emote, for a locked cell; None
    /// for a still emote.
    pub silhouette_url: Option<String>,
}

/// One family, always in Uncommon, Rare, Epic, Divine order.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct CollectionFamily {
    pub family: String,
    pub emotes: Vec<CollectionEmote>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct LegendaryCollection {
    pub status: LegendaryStatus,
    /// None when the season is null for this account and channel (owned-only view).
    pub season: Option<SeasonView>,
    /// Owned Legendary Emotes from earlier collections.
    pub earlier: Vec<CollectionEmote>,
    pub results: Option<ChestResults>,
    /// Why nothing can be shown, in the app language.
    pub empty_line: Option<String>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct SeasonView {
    pub name: String,
    pub owned: u32,
    pub total: u32,
    pub families: Vec<CollectionFamily>,
    pub chests_line: Option<String>,
    pub can_open: bool,
    pub bonus_line: Option<String>,
    /// Some exactly when `bonus_line` is.
    pub bonus: Option<BonusProgress>,
    pub ends_line: Option<String>,
    /// RFC 3339, for the page's own date and time in the tooltip.
    pub ends_at: Option<String>,
    pub how_to_earn: Vec<String>,
}

/// Duplicates toward the next bonus Emote Chest, for the page's meter.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct BonusProgress {
    pub duplicates: u32,
    pub duplicates_per_bonus: u32,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct ResultPull {
    pub id: String,
    pub token: String,
    pub tier: Tier,
    pub family: String,
    pub count: u32,
    pub new: bool,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct ChestResults {
    /// New emotes, rarest first, the same emote pulled twice as one with `count` 2.
    pub pulls: Vec<ResultPull>,
    /// Emotes the viewer already had, rarest first.
    pub duplicates: Vec<ResultPull>,
    pub summary: String,
    pub bonus_line: Option<String>,
    /// From the inventory difference, until Twitch's own list arrives.
    pub provisional: bool,
    pub late_line: Option<String>,
    /// The Share button's words; None hides Share.
    pub share_label: Option<String>,
    pub introductory: bool,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct OpenStarted {
    pub opening: bool,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct OpenChanged {
    pub opening: bool,
    pub results_waiting: bool,
    pub error: Option<String>,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub(crate) struct Acct {
    pub user_id: String,
    pub generation: u64,
}

impl Acct {
    pub(crate) fn of(key: &AccountKey) -> Self {
        Acct {
            user_id: key.user_id.clone(),
            generation: key.generation,
        }
    }

    fn key(&self) -> AccountKey {
        AccountKey {
            user_id: self.user_id.clone(),
            generation: self.generation,
        }
    }
}

/// A Legendary Emote the account gained this run.
#[derive(Clone, Debug, PartialEq, Eq)]
pub(crate) struct Pulled {
    pub id: String,
    pub token: String,
    pub tier: Tier,
    pub animated: bool,
}

/// The season as it stood when the open began.
#[derive(Clone, Debug, Default)]
pub(crate) struct Baseline {
    owned: HashSet<String>,
    pool: HashMap<String, Pulled>,
}

impl Baseline {
    pub(crate) fn of(answer: &SeasonAnswer) -> Self {
        Baseline {
            owned: answer
                .pool
                .iter()
                .filter(|p| p.owned)
                .map(|p| p.id.clone())
                .collect(),
            pool: answer
                .pool
                .iter()
                .map(|p| (p.id.clone(), pulled_of(p)))
                .collect(),
        }
    }

    fn new_since(&self, now: &SeasonAnswer) -> Vec<Pulled> {
        now.pool
            .iter()
            .filter(|p| p.owned && !self.owned.contains(&p.id))
            .map(pulled_of)
            .collect()
    }

    fn animated(&self, id: &str) -> bool {
        self.pool.get(id).is_some_and(|p| p.animated)
    }
}

fn pulled_of(p: &PoolEmote) -> Pulled {
    Pulled {
        id: p.id.clone(),
        token: p.token.clone(),
        tier: p.tier,
        animated: p.animated,
    }
}

/// What results are worked out from: the season before, what was opened, and
/// the channel's name for the Share button.
#[derive(Clone, Debug, Default)]
pub(crate) struct Basis {
    baseline: Baseline,
    opened: ChestCounts,
    channel_name: Option<String>,
}

#[derive(Clone, Debug)]
struct Held {
    results: ChestResults,
    txn: Option<String>,
    channel_id: String,
    share_token: Option<String>,
    basis: Basis,
    expires: Option<Instant>,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) enum Refusal {
    Opening,
    ResultsWaiting,
    NothingToShare,
    Sharing,
}

impl Refusal {
    fn error_key(self) -> &'static str {
        match self {
            Refusal::Opening => "legendary-open-error-already-opening",
            Refusal::ResultsWaiting => "legendary-open-error-results-waiting",
            Refusal::NothingToShare => "legendary-share-error-gone",
            Refusal::Sharing => "legendary-share-error-retry",
        }
    }
}

/// The open state of the one signed-in account.
#[derive(Debug, Default)]
pub(crate) struct Machine {
    account: Option<Acct>,
    attempt: u64,
    opening: bool,
    held: Option<Held>,
    held_attempt: u64,
    notice_scheduled: u64,
    results_seen: u64,
    results_announced: u64,
    owned: Vec<Pulled>,
    finished_at: Option<Instant>,
    sharing: bool,
}

impl Machine {
    fn sync(&mut self, account: &Acct) {
        if self.account.as_ref() != Some(account) {
            self.reset();
            self.account = Some(account.clone());
        }
    }

    /// Forgets everything; an open in flight drops whatever it learns later.
    pub(crate) fn reset(&mut self) {
        let attempt = self.attempt.wrapping_add(1);
        *self = Machine {
            attempt,
            ..Machine::default()
        };
    }

    /// Takes the account's open slot, before anything is awaited.
    pub(crate) fn claim(&mut self, account: &Acct) -> Result<u64, Refusal> {
        self.sync(account);
        if self.opening {
            return Err(Refusal::Opening);
        }
        if self.held.is_some() {
            return Err(Refusal::ResultsWaiting);
        }
        self.attempt = self.attempt.wrapping_add(1);
        self.opening = true;
        Ok(self.attempt)
    }

    fn current(&self, account: &Acct, attempt: u64) -> bool {
        self.opening && self.attempt == attempt && self.account.as_ref() == Some(account)
    }

    fn finish(&mut self, account: &Acct, attempt: u64, now: Instant) -> bool {
        if !self.current(account, attempt) {
            return false;
        }
        self.opening = false;
        self.finished_at = Some(now);
        true
    }

    fn hold(&mut self, account: &Acct, attempt: u64, held: Held) -> (bool, bool) {
        if !self.current(account, attempt) {
            return (false, false);
        }
        let expires = self.held.as_ref().and_then(|h| h.expires).or(held.expires);
        self.held = Some(Held { expires, ..held });
        self.held_attempt = attempt;
        let first_notice = self.notice_scheduled != attempt && self.results_seen != attempt;
        if first_notice {
            self.notice_scheduled = attempt;
        }
        (true, first_notice)
    }

    fn mark_reveal_shown(&mut self) {
        if self.held.is_some() && self.held_attempt != 0 {
            self.results_seen = self.held_attempt;
        }
    }

    fn take_results_announce(&mut self, account: &Acct, attempt: u64, now: Instant) -> bool {
        if self.account.as_ref() != Some(account)
            || self.held_attempt != attempt
            || self.results_seen == attempt
            || self.results_announced == attempt
        {
            return false;
        }
        if !self.held.as_ref().is_some_and(|h| h.expires.is_none_or(|at| now < at)) {
            return false;
        }
        self.results_announced = attempt;
        true
    }

    fn record_owned(&mut self, account: &Acct, rows: &[Pulled]) -> bool {
        if self.account.as_ref() != Some(account) {
            return false;
        }
        let mut changed = false;
        for row in rows {
            match self.owned.iter_mut().find(|o| o.id == row.id) {
                Some(known) if row.animated && !known.animated => {
                    known.animated = true;
                    changed = true;
                }
                Some(_) => {}
                None => {
                    self.owned.push(row.clone());
                    changed = true;
                }
            }
        }
        changed
    }

    /// Twitch's own list for results that were only the inventory difference.
    /// When the open's outcome was unknown (`txn` is None), the first unmatched
    /// OPEN push for the same account while the results are still held upgrades them.
    fn upgrade(&mut self, account: &Acct, open: &OpenPush, tr: &Translator) -> Option<Vec<Pulled>> {
        if self.account.as_ref() != Some(account) || self.opening {
            return None;
        }
        let now = Instant::now();
        let held = self.held.as_mut()?;
        if held.expires.is_some_and(|at| now >= at) || !held.results.provisional {
            return None;
        }
        if held.txn.as_deref().is_some_and(|txn| txn != open.id.as_str()) {
            return None;
        }
        let (results, pulled) = results_from_push(open, &held.basis, &[], tr);
        held.txn = Some(open.id.clone());
        held.results = results;
        held.share_token = open.token_id.clone();
        Some(pulled)
    }

    fn start_expiry(&mut self, now: Instant) -> bool {
        match self.held.as_mut() {
            Some(held) if held.expires.is_none() => {
                held.expires = Some(now + HOLD_FOR);
                true
            }
            _ => false,
        }
    }

    fn expire(&mut self, now: Instant) -> bool {
        let gone = self
            .held
            .as_ref()
            .and_then(|h| h.expires)
            .is_some_and(|at| now >= at);
        if gone {
            self.held = None;
        }
        gone
    }

    fn take_share(&mut self, account: &Acct) -> Result<(String, String), Refusal> {
        if self.account.as_ref() != Some(account) {
            return Err(Refusal::NothingToShare);
        }
        if self.sharing {
            return Err(Refusal::Sharing);
        }
        let held = self.held.as_ref().ok_or(Refusal::NothingToShare)?;
        let token = held
            .share_token
            .clone()
            .filter(|_| !held.results.introductory)
            .ok_or(Refusal::NothingToShare)?;
        let channel_id = held.channel_id.clone();
        self.sharing = true;
        Ok((channel_id, token))
    }

    fn end_share(&mut self, account: &Acct, token: &str, spent: bool) {
        if self.account.as_ref() != Some(account) {
            return;
        }
        self.sharing = false;
        if !spent {
            return;
        }
        if let Some(held) = self
            .held
            .as_mut()
            .filter(|h| h.share_token.as_deref() == Some(token))
        {
            held.share_token = None;
            held.results.share_label = None;
        }
    }

    fn recently_opened(&self, account: &Acct, now: Instant) -> bool {
        self.account.as_ref() == Some(account)
            && (self.opening || self.finished_at.is_some_and(|at| now < at + QUIET_AFTER))
    }

    fn held_for(&self, account: &Acct, now: Instant) -> Option<&Held> {
        if self.account.as_ref() != Some(account) {
            return None;
        }
        self.held
            .as_ref()
            .filter(|h| h.expires.is_none_or(|at| now < at))
    }
}

fn machine_cell() -> &'static Mutex<Machine> {
    static MACHINE: OnceLock<Mutex<Machine>> = OnceLock::new();
    MACHINE.get_or_init(Mutex::default)
}

fn lock(machine: &Mutex<Machine>) -> MutexGuard<'_, Machine> {
    machine.lock().unwrap_or_else(|e| e.into_inner())
}

fn machine() -> MutexGuard<'static, Machine> {
    lock(machine_cell())
}

fn opening_tx() -> &'static watch::Sender<bool> {
    static TX: OnceLock<watch::Sender<bool>> = OnceLock::new();
    TX.get_or_init(|| watch::channel(false).0)
}

fn held_changed() -> &'static Notify {
    static HELD: OnceLock<Notify> = OnceLock::new();
    HELD.get_or_init(Notify::new)
}

static APP: OnceLock<crate::rt::AppHandle> = OnceLock::new();

fn app() -> Option<crate::rt::AppHandle> {
    APP.get()
        .cloned()
        .or_else(crate::services::providers::app_handle)
}

/// Follows whether an open is in flight (the Hermes socket stays up for it).
pub(crate) fn subscribe_opening() -> watch::Receiver<bool> {
    opening_tx().subscribe()
}

/// Starts the push listener and the held-results clock. Called by `hermes_user::start`.
pub fn start(app: &crate::rt::AppHandle) {
    let _ = APP.set(app.clone());
    tauri::async_runtime::spawn(listen());
    tauri::async_runtime::spawn(keep());
}

fn emit_changed(error: Option<String>) {
    use tauri::Emitter;
    let payload = {
        let m = machine();
        OpenChanged {
            opening: m.opening,
            results_waiting: m.held.is_some(),
            error,
        }
    };
    if let Some(app) = app() {
        let _ = app.emit(OPEN_CHANGED_EVENT, &payload);
    }
    legendary_season::emit_status();
}

fn is_channel_id(id: &str) -> bool {
    !id.is_empty() && id.bytes().all(|b| b.is_ascii_digit())
}

/// Opens every waiting Emote Chest of the signed-in account in one
/// transaction, in `channel_id`'s room when its season answers, else in the
/// last channel whose season did. Returns once the open has started; its
/// end and any error arrive in `legendary-open-changed`, its results in the
/// held results.
pub async fn open(channel_id: Option<String>) -> Result<OpenStarted, String> {
    crate::services::twitch_integrity::user_asked();
    let tr = crate::services::i18n::translator();
    let Some(key) = legendary_season::current_account() else {
        return Err(tr.t("legendary-open-error-signed-out"));
    };
    let room = channel_id.as_deref().filter(|id| is_channel_id(id));
    let Some(channel) = legendary_season::open_channel(&key, room) else {
        return Err(tr.t("legendary-open-error-no-channel"));
    };
    let account = Acct::of(&key);
    let pushes = hermes_user::subscribe_pushes();
    let attempt = machine().claim(&account).map_err(|r| tr.t(r.error_key()))?;
    opening_tx().send_replace(true);
    emit_changed(None);
    tauri::async_runtime::spawn(async move {
        run_open(&LiveIo, machine_cell(), account, attempt, channel, pushes).await;
        opening_tx().send_replace(machine().opening);
    });
    Ok(OpenStarted { opening: true })
}

/// Posts the held pulls to the chat of the channel they were opened in.
pub async fn share() -> Result<(), String> {
    crate::services::twitch_integrity::user_asked();
    let tr = crate::services::i18n::translator();
    let Some(key) = legendary_season::current_account() else {
        return Err(tr.t("legendary-share-error-signed-out"));
    };
    let account = Acct::of(&key);
    let (channel_id, token) = machine().take_share(&account).map_err(|r| tr.t(r.error_key()))?;
    let verdict = share_with(&LiveIo, &channel_id, &token).await;
    let spent = matches!(verdict, ShareVerdict::Shared | ShareVerdict::Gone);
    machine().end_share(&account, &token, spent);
    if spent {
        emit_changed(None);
    }
    match verdict {
        ShareVerdict::Shared => Ok(()),
        other => Err(tr.t(other.error_key())),
    }
}

/// The viewer has seen the held results (Done).
pub fn ack_results() {
    let had = {
        let mut m = machine();
        let had = m.held.take().is_some();
        if had {
            m.held_attempt = 0;
        }
        had
    };
    if had {
        held_changed().notify_one();
        emit_changed(None);
    }
}

/// A visible Emote Collection is already showing the held reveal, so suppress
/// the delayed desktop notice without clearing held results.
pub fn note_reveal_shown() {
    machine().mark_reveal_shown();
}

pub fn held_results(account: &AccountKey) -> Option<ChestResults> {
    machine()
        .held_for(&Acct::of(account), Instant::now())
        .map(|h| h.results.clone())
}

pub fn is_opening(account: &AccountKey) -> bool {
    let m = machine();
    m.opening && m.account.as_ref() == Some(&Acct::of(account))
}

/// Opening, or opened less than 30 s ago: bonus Emote Chests open themselves,
/// so no "new Emote Chests" notice then.
pub fn recently_opened(account: &AccountKey) -> bool {
    machine().recently_opened(&Acct::of(account), Instant::now())
}

/// The Legendary Emotes the account gained this run.
pub fn owned_pulled(account: &AccountKey) -> Vec<PoolEmote> {
    let m = machine();
    if m.account.as_ref() != Some(&Acct::of(account)) {
        return Vec::new();
    }
    m.owned
        .iter()
        .map(|p| PoolEmote {
            id: p.id.clone(),
            token: p.token.clone(),
            tier: p.tier,
            owned: true,
            animated: p.animated,
        })
        .collect()
}

/// The signed-in account changed or signed out: an open in flight is
/// dropped, held results and pulled emotes are forgotten, and every window
/// receives the new status (never on the caller's lock).
pub fn on_account_changed() {
    let had = {
        let mut m = machine();
        let had = m.opening || m.held.is_some();
        m.reset();
        had
    };
    opening_tx().send_replace(false);
    if app().is_some() {
        tauri::async_runtime::spawn(async move {
            if had {
                emit_changed(None);
            } else {
                legendary_season::emit_status();
            }
        });
    }
}

fn emote_row(p: &Pulled) -> Emote {
    let mut row = crate::services::twitch_smilies::face_row(&p.id, &p.token);
    row.emote_type = Some("none".to_string());
    row.owner_id = Some(String::new());
    row.animated = Some(p.animated);
    row
}

#[cfg(test)]
thread_local! {
    static TEST_ROWS: std::cell::RefCell<Option<Vec<Emote>>> = const { std::cell::RefCell::new(None) };
}

/// Ends a test's pulled rows.
#[cfg(test)]
pub(crate) struct TestRows;

#[cfg(test)]
impl Drop for TestRows {
    fn drop(&mut self) {
        TEST_ROWS.with(|r| *r.borrow_mut() = None);
    }
}

/// On this test thread only, `owned_rows` answers `rows`.
#[cfg(test)]
pub(crate) fn test_rows(rows: Vec<Emote>) -> TestRows {
    TEST_ROWS.with(|r| *r.borrow_mut() = Some(rows));
    TestRows
}

#[cfg(test)]
fn rows_under_test() -> Option<Vec<Emote>> {
    TEST_ROWS.with(|r| r.borrow().clone())
}

#[cfg(not(test))]
fn rows_under_test() -> Option<Vec<Emote>> {
    None
}

/// The signed-in account's pulled Legendary Emotes as emote-list rows.
/// Called inside the lock of every place a Twitch emote list is installed.
pub fn owned_rows() -> Vec<Emote> {
    if let Some(rows) = rows_under_test() {
        return rows;
    }
    if !crate::services::twitch_smilies::state_visible() {
        return Vec::new();
    }
    let Some(key) = legendary_season::current_account() else {
        return Vec::new();
    };
    let m = machine();
    if m.account.as_ref() != Some(&Acct::of(&key)) {
        return Vec::new();
    }
    m.owned.iter().map(emote_row).collect()
}

async fn emote_service() -> Option<EmoteService> {
    use tauri::Manager;
    let app = app()?;
    let state = app.try_state::<crate::commands::emotes::EmoteServiceState>()?;
    let service = state.0.read().await.clone();
    Some(service)
}

/// Puts the pulled emotes into every held Twitch table and cached set, then
/// tells the windows.
async fn dress_everywhere() {
    crate::services::irc_service::replace_own_smilies().await;
    if let Some(service) = emote_service().await {
        service.normalize_cached_smilies().await;
    }
    legendary_season::emit_status();
}

fn land(account: &Acct, pulled: &[Pulled]) {
    let marks: Vec<(String, LegendaryMark)> = pulled
        .iter()
        .filter_map(|p| {
            let (family, _) = Tier::from_suffix(&p.token)?;
            Some((
                p.id.clone(),
                LegendaryMark {
                    tier: p.tier,
                    family: family.to_string(),
                },
            ))
        })
        .collect();
    crate::services::legendary_emotes::learn_many(marks);
    legendary_season::invalidate_account(&account.key());
    tauri::async_runtime::spawn(dress_everywhere());
}

async fn listen() {
    let mut pushes = hermes_user::subscribe_pushes();
    loop {
        match pushes.recv().await {
            Ok(push) => on_push(push),
            Err(broadcast::error::RecvError::Lagged(_)) => continue,
            Err(broadcast::error::RecvError::Closed) => return,
        }
    }
}

fn on_push(push: ChestPush) {
    let Some(key) = legendary_season::current_account() else {
        return;
    };
    let account = Acct::of(&key);
    match push {
        ChestPush::Entitled(rows) => {
            let pulled: Vec<Pulled> = rows
                .iter()
                .filter_map(|r| {
                    let tier = Tier::from_suffix(&r.token)
                        .map(|(_, tier)| tier)
                        .or_else(|| {
                            crate::services::legendary_emotes::lookup(&r.id).map(|m| m.tier)
                        })?;
                    Some(Pulled {
                        id: r.id.clone(),
                        token: r.token.clone(),
                        tier,
                        animated: r.animated(),
                    })
                })
                .collect();
            let changed = {
                let mut m = machine();
                m.sync(&account);
                m.record_owned(&account, &pulled)
            };
            if changed {
                land(&account, &pulled);
            }
        }
        ChestPush::Opened(open) => {
            let tr = crate::services::i18n::translator();
            let upgraded = {
                let mut m = machine();
                let upgraded = m.upgrade(&account, &open, &tr);
                if let Some(pulled) = &upgraded {
                    m.record_owned(&account, pulled);
                }
                upgraded
            };
            if let Some(pulled) = upgraded {
                land(&account, &pulled);
                emit_changed(None);
            }
        }
        ChestPush::Granted { .. } => {}
    }
}

async fn wake<T>(rx: &mut watch::Receiver<T>) {
    if rx.changed().await.is_err() {
        std::future::pending::<()>().await;
    }
}

async fn until(at: Option<Instant>) {
    match at {
        Some(at) => sleep_until(at).await,
        None => std::future::pending::<()>().await,
    }
}

/// Held results last ten minutes from when a window was next on screen.
async fn keep() {
    let mut shown = crate::services::window_visibility::subscribe_shown();
    loop {
        let (expired, wake_at) = {
            let now = Instant::now();
            let mut m = machine();
            if *shown.borrow_and_update() {
                m.start_expiry(now);
            }
            let expired = m.expire(now);
            (expired, m.held.as_ref().and_then(|h| h.expires))
        };
        if expired {
            emit_changed(None);
        }
        tokio::select! {
            _ = wake(&mut shown) => {}
            _ = until(wake_at) => {}
            _ = held_changed().notified() => {}
        }
    }
}

/// The network and the app around an open, so the machine can run on a fake.
#[async_trait::async_trait]
pub(crate) trait OpenIo: Send + Sync {
    async fn read(&self, account: &Acct, channel_id: &str) -> (SeasonRead, bool);
    async fn ready(&self) -> bool;
    async fn session(&self) -> Option<String>;
    async fn integrity(&self, fresh: bool) -> Option<Integrity>;
    async fn send(&self, session: &str, body: Value, integrity: Option<&Integrity>) -> SendOutcome;
    async fn channel_name(&self, channel_id: &str) -> Option<String>;
    fn tr(&self) -> Arc<Translator>;
    fn shown(&self) -> bool;
    fn changed(&self, error: Option<String>);
    fn landed(&self, account: &Acct, pulled: &[Pulled]);
    fn schedule_results_notice(&self, account: &Acct, attempt: u64, channel_id: &str);
}

struct LiveIo;

#[async_trait::async_trait]
impl OpenIo for LiveIo {
    async fn read(&self, account: &Acct, channel_id: &str) -> (SeasonRead, bool) {
        legendary_season::forced_read(&account.key(), channel_id).await
    }

    async fn ready(&self) -> bool {
        hermes_user::ensure_ready(READY_WAIT).await
    }

    async fn session(&self) -> Option<String> {
        twitch_web_gql::app_web_session().await
    }

    async fn integrity(&self, fresh: bool) -> Option<Integrity> {
        if fresh {
            crate::services::twitch_integrity::invalidate();
        }
        match crate::services::twitch_integrity::get().await {
            Ok(integrity) => Some(integrity),
            Err(e) => {
                log::warn!("[{TAG}] no integrity token: {e}");
                None
            }
        }
    }

    async fn send(&self, session: &str, body: Value, integrity: Option<&Integrity>) -> SendOutcome {
        twitch_web_gql::send(session, body, TAG, integrity).await
    }

    async fn channel_name(&self, channel_id: &str) -> Option<String> {
        crate::services::twitch_service::TwitchService::get_user_by_id(channel_id)
            .await
            .ok()
            .map(|user| user.display_name)
            .filter(|name| !name.is_empty())
    }

    fn tr(&self) -> Arc<Translator> {
        crate::services::i18n::translator()
    }

    fn shown(&self) -> bool {
        !crate::services::window_visibility::all_hidden()
    }

    fn changed(&self, error: Option<String>) {
        held_changed().notify_one();
        emit_changed(error);
    }

    fn landed(&self, account: &Acct, pulled: &[Pulled]) {
        land(account, pulled);
    }

    fn schedule_results_notice(&self, account: &Acct, attempt: u64, channel_id: &str) {
        let account = account.clone();
        let channel_id = channel_id.to_string();
        tauri::async_runtime::spawn(async move {
            tokio::time::sleep(RESULTS_NOTICE_GRACE).await;
            let fire = machine().take_results_announce(&account, attempt, Instant::now());
            if fire {
                legendary_season::announce_results(&channel_id);
            }
        });
    }
}

/// What Twitch's answer to an open means.
#[derive(Clone, Debug, PartialEq, Eq)]
pub(crate) enum OpenVerdict {
    Txn(String),
    Unknown,
    NotSent,
    Integrity,
    SignedOut,
    Busy,
    CannotOpenNow,
    Unavailable,
    Other,
}

impl OpenVerdict {
    pub(crate) fn error_key(&self) -> &'static str {
        match self {
            OpenVerdict::NotSent => "legendary-open-error-offline",
            OpenVerdict::Integrity => "legendary-open-error-integrity",
            OpenVerdict::SignedOut => "legendary-open-error-signed-out",
            OpenVerdict::Busy => "legendary-open-error-busy",
            OpenVerdict::CannotOpenNow => "legendary-open-error-cannot-open-now",
            OpenVerdict::Unavailable => "legendary-open-error-unavailable",
            OpenVerdict::Txn(_) | OpenVerdict::Unknown | OpenVerdict::Other => {
                "legendary-open-error-other"
            }
        }
    }
}

/// What Twitch's answer to a share means.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) enum ShareVerdict {
    Shared,
    Gone,
    Retry,
    Integrity,
    SignedOut,
    Busy,
}

impl ShareVerdict {
    pub(crate) fn error_key(self) -> &'static str {
        match self {
            ShareVerdict::Gone | ShareVerdict::Shared => "legendary-share-error-gone",
            ShareVerdict::Retry => "legendary-share-error-retry",
            ShareVerdict::Integrity => "legendary-open-error-integrity",
            ShareVerdict::SignedOut => "legendary-share-error-signed-out",
            ShareVerdict::Busy => "legendary-open-error-busy",
        }
    }
}

fn error_texts(json: &Value) -> Vec<String> {
    json.get("errors")
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
        .flat_map(|e| [e.get("message"), e.pointer("/extensions/code")])
        .flatten()
        .filter_map(Value::as_str)
        .map(str::to_ascii_lowercase)
        .collect()
}

fn says(json: &Value, words: &[&str]) -> bool {
    error_texts(json)
        .iter()
        .any(|text| words.iter().any(|w| text.contains(w)))
}

fn refused_for_integrity(outcome: &SendOutcome) -> bool {
    matches!(outcome, SendOutcome::Json(json) if says(json, &["integrity"]))
}

fn signed_out(json: &Value) -> bool {
    error_texts(json)
        .iter()
        .any(|t| t.contains("authorization") && t.contains("invalid"))
}

pub(crate) fn open_verdict(outcome: &SendOutcome) -> OpenVerdict {
    let json = match outcome {
        SendOutcome::NotSent => return OpenVerdict::NotSent,
        SendOutcome::NoAnswer => return OpenVerdict::Unknown,
        SendOutcome::Http(401, _) => return OpenVerdict::SignedOut,
        SendOutcome::Http(429, _) => return OpenVerdict::Busy,
        SendOutcome::Http(status, _) if *status >= 500 => return OpenVerdict::Unknown,
        SendOutcome::Http(..) => return OpenVerdict::Other,
        SendOutcome::Json(json) => json,
    };
    if says(json, &["integrity"]) {
        return OpenVerdict::Integrity;
    }
    if signed_out(json) {
        return OpenVerdict::SignedOut;
    }
    let node = json.pointer("/data/openChests").filter(|n| !n.is_null());
    if let Some(txn) = node
        .and_then(|n| n.get("txnID"))
        .and_then(Value::as_str)
        .filter(|t| !t.is_empty())
    {
        return OpenVerdict::Txn(txn.to_string());
    }
    match node
        .and_then(|n| n.pointer("/error/code"))
        .and_then(Value::as_str)
    {
        Some("CANNOT_OPEN_NOW") => OpenVerdict::CannotOpenNow,
        Some("FEATURE_UNAVAILABLE") => OpenVerdict::Unavailable,
        Some(_) => OpenVerdict::Other,
        None if node.is_none()
            && says(json, &["timeout", "service error", "service unavailable"]) =>
        {
            OpenVerdict::Unknown
        }
        None => OpenVerdict::Other,
    }
}

pub(crate) fn share_verdict(outcome: &SendOutcome) -> ShareVerdict {
    let json = match outcome {
        SendOutcome::Http(401, _) => return ShareVerdict::SignedOut,
        SendOutcome::Http(429, _) => return ShareVerdict::Busy,
        SendOutcome::NotSent | SendOutcome::NoAnswer | SendOutcome::Http(..) => {
            return ShareVerdict::Retry
        }
        SendOutcome::Json(json) => json,
    };
    if says(json, &["integrity"]) {
        return ShareVerdict::Integrity;
    }
    if signed_out(json) {
        return ShareVerdict::SignedOut;
    }
    let Some(node) = json
        .pointer("/data/shareChestOpenResults")
        .filter(|n| !n.is_null())
    else {
        return ShareVerdict::Retry;
    };
    match node.pointer("/error/code").and_then(Value::as_str) {
        None => ShareVerdict::Shared,
        Some(code) if SHARE_GONE.contains(&code) => ShareVerdict::Gone,
        Some(_) => ShareVerdict::Retry,
    }
}

/// Sends with a Client-Integrity token; a refusal for the token gets one
/// fresh token and one more try.
async fn send_guarded<Io: OpenIo>(io: &Io, session: &str, body: Value) -> SendOutcome {
    let integrity = io.integrity(false).await;
    let first = io.send(session, body.clone(), integrity.as_ref()).await;
    if !refused_for_integrity(&first) {
        return first;
    }
    match io.integrity(true).await {
        Some(fresh) => io.send(session, body, Some(&fresh)).await,
        None => first,
    }
}

fn open_body(channel_id: &str, opened: &ChestCounts) -> Value {
    twitch_web_gql::persisted(
        OPEN_OPERATION,
        OPEN_HASH,
        serde_json::json!({
            "input": {
                "channelID": channel_id,
                "freeCount": opened.free,
                "paidCount": opened.paid,
                "shouldOpenFtue": opened.ftue > 0,
            }
        }),
    )
}

async fn share_with<Io: OpenIo>(io: &Io, channel_id: &str, token: &str) -> ShareVerdict {
    let Some(session) = io.session().await else {
        return ShareVerdict::SignedOut;
    };
    let body = serde_json::json!({
        "operationName": SHARE_OPERATION,
        "query": SHARE_MUTATION,
        "variables": { "input": { "channelID": channel_id, "shareToken": token } },
    });
    share_verdict(&send_guarded(io, &session, body).await)
}

fn count(n: u32) -> FluentValue<'static> {
    FluentValue::from(i64::from(n))
}

fn family_of(id: &str, token: &str) -> String {
    Tier::from_suffix(token)
        .map(|(family, _)| family.to_string())
        .or_else(|| crate::services::legendary_emotes::lookup(id).map(|m| m.family))
        .unwrap_or_else(|| token.to_string())
}

/// Pulls grouped by emote, rarest first: new ones, then the ones owned before.
fn group(pulled: &[Pulled], owned_before: &HashSet<String>) -> (Vec<ResultPull>, Vec<ResultPull>) {
    let mut rows: Vec<ResultPull> = Vec::new();
    for p in pulled {
        match rows.iter_mut().find(|r| r.id == p.id) {
            Some(row) => row.count += 1,
            None => rows.push(ResultPull {
                id: p.id.clone(),
                token: p.token.clone(),
                tier: p.tier,
                family: family_of(&p.id, &p.token),
                count: 1,
                new: !owned_before.contains(&p.id),
            }),
        }
    }
    rows.sort_by(|a, b| {
        b.tier
            .cmp(&a.tier)
            .then_with(|| a.family.cmp(&b.family))
            .then_with(|| a.token.cmp(&b.token))
    });
    rows.into_iter().partition(|r| r.new)
}

fn progress_line(tr: &Translator, duplicates: u32, goal: u32) -> String {
    tr.t_args(
        "legendary-result-bonus-progress",
        &[("count", count(duplicates)), ("goal", count(goal))],
    )
}

fn share_label(tr: &Translator, channel_name: Option<&str>) -> String {
    match channel_name {
        Some(name) => tr.t_args(
            "legendary-share-in-channel",
            &[("channel", FluentValue::from(name))],
        ),
        None => tr.t("legendary-share-in-chat"),
    }
}

/// Results from Twitch's own list, plus pulls a bonus Emote Chest gave that
/// only a later read showed (`extra`).
pub(crate) fn results_from_push(
    open: &OpenPush,
    basis: &Basis,
    extra: &[Pulled],
    tr: &Translator,
) -> (ChestResults, Vec<Pulled>) {
    let mut pulled: Vec<Pulled> = open
        .results
        .iter()
        .map(|p| Pulled {
            id: p.emote_id.clone(),
            token: basis
                .baseline
                .pool
                .get(&p.emote_id)
                .map(|e| e.token.clone())
                .filter(|_| p.token.is_empty())
                .unwrap_or_else(|| p.token.clone()),
            tier: p.tier,
            animated: basis.baseline.animated(&p.emote_id),
        })
        .collect();
    pulled.extend(extra.iter().cloned());
    let (pulls, duplicates) = group(&pulled, &basis.baseline.owned);
    let bonus_line = if open.bonus_chests_opened > 0 {
        Some(tr.t_args(
            "legendary-result-bonus-opened",
            &[("count", count(open.bonus_chests_opened))],
        ))
    } else if open.dupes_per_bonus > 0 {
        Some(progress_line(
            tr,
            open.crafting_progress,
            open.dupes_per_bonus,
        ))
    } else {
        None
    };
    let introductory = basis.opened.introductory();
    let share_label = open
        .token_id
        .as_ref()
        .filter(|_| !introductory)
        .map(|_| share_label(tr, basis.channel_name.as_deref()));
    let results = ChestResults {
        pulls,
        duplicates,
        summary: tr.t_args(
            "legendary-result-summary",
            &[("count", count(basis.opened.total()))],
        ),
        bonus_line,
        provisional: false,
        late_line: None,
        share_label,
        introductory,
    };
    (results, pulled)
}

/// Results from the inventory difference: the new emotes are known, the
/// duplicates only as "at least" a number.
pub(crate) fn results_from_diff(
    basis: &Basis,
    now: &SeasonAnswer,
    late: bool,
    tr: &Translator,
) -> (ChestResults, Vec<Pulled>) {
    let pulled = basis.baseline.new_since(now);
    let (pulls, duplicates) = group(&pulled, &basis.baseline.owned);
    let opened = basis.opened.total();
    let at_least = opened.saturating_sub(pulled.len() as u32);
    let summary = tr.t_args("legendary-result-summary", &[("count", count(opened))]);
    let summary = if at_least > 0 {
        tr.t_args(
            "legendary-result-summary-with-duplicates",
            &[
                ("summary", FluentValue::from(summary.as_str())),
                ("count", count(at_least)),
            ],
        )
    } else {
        summary
    };
    let results = ChestResults {
        pulls,
        duplicates,
        summary,
        bonus_line: now
            .bonus
            .filter(|(_, goal)| *goal > 0)
            .map(|(d, goal)| progress_line(tr, d, goal)),
        provisional: true,
        late_line: late.then(|| tr.t("legendary-result-late")),
        share_label: None,
        introductory: basis.opened.introductory(),
    };
    (results, pulled)
}

fn takes(txn: Option<&str>, open: &OpenPush) -> bool {
    txn.is_none_or(|txn| txn == open.id)
}

fn bonus_extras(open: &OpenPush, baseline: &Baseline, now: &SeasonAnswer) -> Vec<Pulled> {
    baseline
        .new_since(now)
        .into_iter()
        .filter(|p| !open.results.iter().any(|r| r.emote_id == p.id))
        .collect()
}

/// One open, from the forced season read to its results.
struct Run<'a, Io: OpenIo> {
    io: &'a Io,
    machine: &'a Mutex<Machine>,
    account: Acct,
    attempt: u64,
    channel_id: String,
    tr: Arc<Translator>,
}

impl<Io: OpenIo> Run<'_, Io> {
    fn still(&self) -> bool {
        lock(self.machine).current(&self.account, self.attempt)
    }

    fn end_words(&self, error: Option<String>) {
        let ended = lock(self.machine).finish(&self.account, self.attempt, Instant::now());
        if ended {
            self.io.changed(error);
        }
    }

    async fn read(&self) -> (SeasonRead, bool) {
        self.io.read(&self.account, &self.channel_id).await
    }

    fn hold(
        &self,
        (results, pulled): (ChestResults, Vec<Pulled>),
        txn: Option<String>,
        share_token: Option<String>,
        basis: &Basis,
    ) -> bool {
        let held = Held {
            results,
            txn,
            channel_id: self.channel_id.clone(),
            share_token,
            basis: basis.clone(),
            expires: self.io.shown().then(|| Instant::now() + HOLD_FOR),
        };
        let schedule_notice = {
            let mut m = lock(self.machine);
            let (kept, first_notice) = m.hold(&self.account, self.attempt, held);
            if !kept {
                return false;
            }
            m.record_owned(&self.account, &pulled);
            first_notice
        };
        self.io.landed(&self.account, &pulled);
        self.io.changed(None);
        if schedule_notice {
            self.io
                .schedule_results_notice(&self.account, self.attempt, &self.channel_id);
        }
        true
    }

    async fn go(&self, mut pushes: broadcast::Receiver<ChestPush>) {
        let before = match self.read().await.0 {
            SeasonRead::Answer(answer) => answer,
            SeasonRead::Null => return self.end_words(Some(self.tr.t("legendary-open-error-unavailable"))),
            SeasonRead::Refused(why) => return self.end_words(Some(why)),
            SeasonRead::Failed(_) => return self.end_words(Some(self.tr.t("legendary-open-error-other"))),
        };
        let opened = before.chests;
        if opened.total() == 0 {
            return self.end_words(Some(self.tr.t("legendary-open-error-none")));
        }
        if !self.still() {
            return;
        }
        let mut basis = Basis {
            baseline: Baseline::of(&before),
            opened,
            channel_name: None,
        };
        let _ = self.io.ready().await;
        let Some(session) = self.io.session().await else {
            return self.end_words(Some(self.tr.t("legendary-open-error-signed-out")));
        };
        loop {
            match pushes.try_recv() {
                Ok(_) | Err(broadcast::error::TryRecvError::Lagged(_)) => continue,
                Err(_) => break,
            }
        }
        let verdict = open_verdict(
            &send_guarded(self.io, &session, open_body(&self.channel_id, &opened)).await,
        );
        if !self.still() {
            return;
        }
        let txn = match verdict {
            OpenVerdict::Txn(txn) => Some(txn),
            OpenVerdict::Unknown => None,
            OpenVerdict::CannotOpenNow => {
                let _ = self.read().await;
                return self.end_words(Some(self.tr.t(OpenVerdict::CannotOpenNow.error_key())));
            }
            other => return self.end_words(Some(self.tr.t(other.error_key()))),
        };

        let sent_at = Instant::now();
        let deadline = sent_at + WINDOW;
        let mut reads = READ_AT.iter().map(|after| sent_at + *after);
        let mut next_read = reads.next();
        let mut matched: Option<OpenPush> = None;
        let mut dropped = false;
        let mut provisional = false;
        let mut read_after_push = false;
        let mut listening = true;
        loop {
            if let Some(open) = &matched {
                if dropped && (open.bonus_chests_opened == 0 || read_after_push) {
                    break;
                }
            }
            tokio::select! {
                push = pushes.recv(), if listening => match push {
                    Ok(ChestPush::Opened(open)) if matched.is_none() && takes(txn.as_deref(), &open) => {
                        if open.token_id.is_some() && basis.channel_name.is_none() {
                            basis.channel_name = self.io.channel_name(&self.channel_id).await;
                        }
                        let results = results_from_push(&open, &basis, &[], &self.tr);
                        let txn = txn.clone().or_else(|| Some(open.id.clone()));
                        if !self.hold(results, txn, open.token_id.clone(), &basis) {
                            return;
                        }
                        matched = Some(open);
                    }
                    Ok(_) | Err(broadcast::error::RecvError::Lagged(_)) => {}
                    Err(broadcast::error::RecvError::Closed) => listening = false,
                },
                _ = until(next_read) => {
                    next_read = reads.next();
                    let (SeasonRead::Answer(now), accepted) = self.read().await else {
                        continue;
                    };
                    if !self.still() {
                        return;
                    }
                    if !accepted {
                        continue;
                    }
                    dropped |= now.chests.total() < opened.total();
                    match &matched {
                        Some(open) => {
                            read_after_push = true;
                            let extra = if open.bonus_chests_opened > 0 {
                                bonus_extras(open, &basis.baseline, &now)
                            } else {
                                Vec::new()
                            };
                            if !extra.is_empty() {
                                let results = results_from_push(open, &basis, &extra, &self.tr);
                                if !self.hold(results, Some(open.id.clone()), open.token_id.clone(), &basis) {
                                    return;
                                }
                            }
                        }
                        None if dropped && !provisional => {
                            provisional = true;
                            let results = results_from_diff(&basis, &now, false, &self.tr);
                            if !self.hold(results, txn.clone(), None, &basis) {
                                return;
                            }
                        }
                        None => {}
                    }
                }
                _ = sleep_until(deadline) => break,
            }
        }
        if !self.still() {
            return;
        }
        if matched.is_none() && !provisional {
            match self.read().await {
                (SeasonRead::Answer(now), true) if now.chests.total() < opened.total() => {
                    let results = results_from_diff(&basis, &now, true, &self.tr);
                    if !self.hold(results, txn, None, &basis) {
                        return;
                    }
                }
                (SeasonRead::Answer(_), true) => {
                    return self.end_words(Some(self.tr.t("legendary-open-error-nothing-opened")))
                }
                _ => return self.end_words(Some(self.tr.t("legendary-result-late"))),
            }
        }
        self.end_words(None);
    }
}

/// Runs one claimed open to its end on `io`, keeping its state in `machine`.
pub(crate) async fn run_open<Io: OpenIo>(
    io: &Io,
    machine: &Mutex<Machine>,
    account: Acct,
    attempt: u64,
    channel_id: String,
    pushes: broadcast::Receiver<ChestPush>,
) {
    let run = Run {
        io,
        machine,
        account,
        attempt,
        channel_id,
        tr: io.tr(),
    };
    run.go(pushes).await;
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::services::hermes_user::PushPull;
    use std::collections::VecDeque;
    use std::sync::atomic::{AtomicUsize, Ordering};

    const LUL_UNCOMMON: &str = "emotesv2_88330fc1631548629a01c60ee0446963";
    const WHOA_RARE: &str = "emotesv2_7d9b976f733e41fab643a746f48b5b90";
    const KAPPA_EPIC: &str = "emotesv2_b2f558ef3e3148d9b6c5ef0a12e71b7c";
    const POG_DIVINE: &str = "emotesv2_3aa2f02d0443434e9b0d1f37158ffb07";
    const CHANNEL: &str = "26490481";
    const OPEN_CAPTURE: &str = r#"{"type":"OPEN","open":{"results":[{"emote_id":"emotesv2_7d9b976f733e41fab643a746f48b5b90","token":"WhoaFaceRare","tier":"CHEST_TIER_3"}],"crafting_progress":6,"dupes_per_bonus":10,"id":"917919ce-..."}}"#;

    fn en() -> Translator {
        Translator::new(sn_i18n::LocaleId::EnUs)
    }

    fn acct() -> Acct {
        Acct {
            user_id: "123456".into(),
            generation: 1,
        }
    }

    fn paid(n: u32) -> ChestCounts {
        ChestCounts {
            paid: n,
            ..ChestCounts::default()
        }
    }

    fn answer(chests: ChestCounts, owned: &[&str], bonus: Option<(u32, u32)>) -> SeasonAnswer {
        let pool = [
            (LUL_UNCOMMON, "LULUncommon", Tier::Uncommon),
            (WHOA_RARE, "WhoaFaceRare", Tier::Rare),
            (KAPPA_EPIC, "KappaEpic", Tier::Epic),
            (POG_DIVINE, "PogChampDivine", Tier::Divine),
        ];
        SeasonAnswer {
            channel_id: CHANNEL.into(),
            campaign_name: "Legendary Emotes".into(),
            ends_at: None,
            pool: pool
                .into_iter()
                .map(|(id, token, tier)| PoolEmote {
                    id: id.into(),
                    token: token.into(),
                    tier,
                    owned: owned.contains(&id),
                    animated: false,
                })
                .collect(),
            chests,
            bonus,
        }
    }

    fn pull(id: &str, token: &str, tier: Tier) -> PushPull {
        PushPull {
            emote_id: id.into(),
            token: token.into(),
            tier,
        }
    }

    fn opened(id: &str, results: Vec<PushPull>) -> ChestPush {
        ChestPush::Opened(OpenPush {
            id: id.into(),
            results,
            dupes_per_bonus: 10,
            crafting_progress: 4,
            ..OpenPush::default()
        })
    }

    fn txn(id: &str) -> SendOutcome {
        SendOutcome::Json(
            serde_json::json!({ "data": { "openChests": { "txnID": id, "error": null } } }),
        )
    }

    #[derive(Clone)]
    enum Read {
        Answer(ChestCounts, Vec<&'static str>),
        Discarded(ChestCounts, Vec<&'static str>),
        Refused(&'static str),
        Failed,
    }

    struct Fake {
        reads: Mutex<VecDeque<Read>>,
        read_count: AtomicUsize,
        sends: Mutex<VecDeque<SendOutcome>>,
        sent: AtomicUsize,
        integrity_asks: Mutex<Vec<bool>>,
        pushes: broadcast::Sender<ChestPush>,
        during_send: Mutex<Vec<ChestPush>>,
        after_send: Mutex<Vec<(Duration, ChestPush)>>,
        errors: Mutex<Vec<Option<String>>>,
        landed: Mutex<Vec<Vec<String>>>,
        notices: Mutex<Vec<(u64, String)>>,
    }

    impl Fake {
        fn new(reads: Vec<Read>, sends: Vec<SendOutcome>) -> Self {
            Fake {
                reads: Mutex::new(reads.into()),
                read_count: AtomicUsize::new(0),
                sends: Mutex::new(sends.into()),
                sent: AtomicUsize::new(0),
                integrity_asks: Mutex::new(Vec::new()),
                pushes: broadcast::channel(16).0,
                during_send: Mutex::new(Vec::new()),
                after_send: Mutex::new(Vec::new()),
                errors: Mutex::new(Vec::new()),
                landed: Mutex::new(Vec::new()),
                notices: Mutex::new(Vec::new()),
            }
        }

        fn during(self, push: ChestPush) -> Self {
            self.during_send.lock().unwrap().push(push);
            self
        }

        fn after(self, after: Duration, push: ChestPush) -> Self {
            self.after_send.lock().unwrap().push((after, push));
            self
        }

        fn last_error(&self) -> Option<String> {
            self.errors.lock().unwrap().last().cloned().flatten()
        }
    }

    #[async_trait::async_trait]
    impl OpenIo for Fake {
        async fn read(&self, _account: &Acct, _channel_id: &str) -> (SeasonRead, bool) {
            self.read_count.fetch_add(1, Ordering::SeqCst);
            let next = {
                let mut reads = self.reads.lock().unwrap();
                if reads.len() > 1 {
                    reads.pop_front()
                } else {
                    reads.front().cloned()
                }
            };
            match next {
                Some(Read::Answer(chests, owned)) => {
                    (SeasonRead::Answer(answer(chests, &owned, Some((4, 10)))), true)
                }
                Some(Read::Discarded(chests, owned)) => (
                    SeasonRead::Answer(answer(chests, &owned, Some((4, 10)))),
                    false,
                ),
                Some(Read::Refused(why)) => (SeasonRead::Refused(why.into()), false),
                Some(Read::Failed) | None => (SeasonRead::Failed("read failed".into()), true),
            }
        }

        async fn ready(&self) -> bool {
            true
        }

        async fn session(&self) -> Option<String> {
            Some("session".into())
        }

        async fn integrity(&self, fresh: bool) -> Option<Integrity> {
            self.integrity_asks.lock().unwrap().push(fresh);
            Some(Integrity {
                token: "integrity".into(),
                device_id: "device".into(),
                user_agent: "agent".into(),
            })
        }

        async fn send(
            &self,
            _session: &str,
            _body: Value,
            _integrity: Option<&Integrity>,
        ) -> SendOutcome {
            self.sent.fetch_add(1, Ordering::SeqCst);
            for push in self.during_send.lock().unwrap().drain(..) {
                let _ = self.pushes.send(push);
            }
            for (after, push) in self.after_send.lock().unwrap().drain(..) {
                let tx = self.pushes.clone();
                tokio::spawn(async move {
                    tokio::time::sleep(after).await;
                    let _ = tx.send(push);
                });
            }
            self.sends
                .lock()
                .unwrap()
                .pop_front()
                .unwrap_or_else(|| txn("t1"))
        }

        async fn channel_name(&self, _channel_id: &str) -> Option<String> {
            Some("Streamer".into())
        }

        fn tr(&self) -> Arc<Translator> {
            Arc::new(en())
        }

        fn shown(&self) -> bool {
            true
        }

        fn changed(&self, error: Option<String>) {
            self.errors.lock().unwrap().push(error);
        }

        fn landed(&self, _account: &Acct, pulled: &[Pulled]) {
            self.landed
                .lock()
                .unwrap()
                .push(pulled.iter().map(|p| p.id.clone()).collect());
        }

        fn schedule_results_notice(&self, _account: &Acct, attempt: u64, channel_id: &str) {
            self.notices
                .lock()
                .unwrap()
                .push((attempt, channel_id.to_string()));
        }
    }

    async fn run(fake: &Fake, machine: &Mutex<Machine>) {
        let attempt = lock(machine).claim(&acct()).expect("the slot");
        run_open(
            fake,
            machine,
            acct(),
            attempt,
            CHANNEL.into(),
            fake.pushes.subscribe(),
        )
        .await;
    }

    fn held(machine: &Mutex<Machine>) -> Option<ChestResults> {
        lock(machine)
            .held_for(&acct(), Instant::now())
            .map(|h| h.results.clone())
    }

    fn ids(rows: &[ResultPull]) -> Vec<&str> {
        rows.iter().map(|r| r.id.as_str()).collect()
    }

    fn before_and_after(before: ChestCounts, after_owned: Vec<&'static str>) -> Vec<Read> {
        vec![
            Read::Answer(before, vec![LUL_UNCOMMON]),
            Read::Answer(ChestCounts::default(), after_owned),
        ]
    }

    #[tokio::test(start_paused = true)]
    async fn a_push_that_beats_the_txn_answer_is_still_matched() {
        let fake = Fake::new(
            before_and_after(paid(1), vec![LUL_UNCOMMON, WHOA_RARE]),
            vec![txn("t1")],
        )
        .during(opened(
            "t1",
            vec![pull(WHOA_RARE, "WhoaFaceRare", Tier::Rare)],
        ));
        let machine = Mutex::new(Machine::default());
        run(&fake, &machine).await;
        let results = held(&machine).expect("results");
        assert_eq!(ids(&results.pulls), [WHOA_RARE]);
        assert!(!results.provisional);
        assert_eq!(results.summary, "You opened 1 Emote Chest");
        assert_eq!(
            results.bonus_line.as_deref(),
            Some("4 of 10 duplicates toward a bonus Emote Chest")
        );
        assert!(!lock(&machine).opening);
        assert_eq!(
            fake.read_count.load(Ordering::SeqCst),
            2,
            "the 2 s read showed the drop"
        );
        assert_eq!(fake.last_error(), None);
    }

    #[tokio::test(start_paused = true)]
    async fn a_push_after_the_answer_matches_only_by_its_txn() {
        let fake = Fake::new(
            before_and_after(paid(1), vec![LUL_UNCOMMON, WHOA_RARE]),
            vec![txn("t1")],
        )
        .after(
            Duration::from_millis(300),
            opened(
                "other-device",
                vec![pull(KAPPA_EPIC, "KappaEpic", Tier::Epic)],
            ),
        )
        .after(
            Duration::from_millis(800),
            opened("t1", vec![pull(WHOA_RARE, "WhoaFaceRare", Tier::Rare)]),
        );
        let machine = Mutex::new(Machine::default());
        run(&fake, &machine).await;
        let results = held(&machine).expect("results");
        assert_eq!(
            ids(&results.pulls),
            [WHOA_RARE],
            "another open's push is not ours"
        );
    }

    #[tokio::test(start_paused = true)]
    async fn the_inventory_difference_shows_first_and_the_push_upgrades_it() {
        let fake = Fake::new(
            before_and_after(paid(2), vec![LUL_UNCOMMON, WHOA_RARE]),
            vec![txn("t1")],
        )
        .after(
            Duration::from_secs(3),
            opened(
                "t1",
                vec![
                    pull(LUL_UNCOMMON, "LULUncommon", Tier::Uncommon),
                    pull(WHOA_RARE, "WhoaFaceRare", Tier::Rare),
                ],
            ),
        );
        let machine = Mutex::new(Machine::default());
        run(&fake, &machine).await;
        let landed = fake.landed.lock().unwrap().clone();
        assert_eq!(landed[0], [WHOA_RARE], "provisional at the 2 s read");
        assert_eq!(landed.len(), 2, "then Twitch's own list");
        let results = held(&machine).expect("results");
        assert!(!results.provisional);
        assert_eq!(ids(&results.pulls), [WHOA_RARE]);
        assert_eq!(ids(&results.duplicates), [LUL_UNCOMMON]);
    }

    #[test]
    fn a_provisional_summary_counts_the_duplicates_at_least() {
        let basis = Basis {
            baseline: Baseline::of(&answer(paid(3), &[LUL_UNCOMMON], None)),
            opened: paid(3),
            channel_name: None,
        };
        let (results, pulled) = results_from_diff(
            &basis,
            &answer(
                ChestCounts::default(),
                &[LUL_UNCOMMON, KAPPA_EPIC],
                Some((6, 10)),
            ),
            false,
            &en(),
        );
        assert_eq!(pulled.len(), 1);
        assert!(results.provisional);
        assert_eq!(
            results.summary,
            "You opened 3 Emote Chests, at least 2 duplicates"
        );
        assert_eq!(
            results.bonus_line.as_deref(),
            Some("6 of 10 duplicates toward a bonus Emote Chest")
        );
        assert_eq!(results.share_label, None);
    }

    #[tokio::test(start_paused = true)]
    async fn reads_go_on_after_a_matched_push_until_the_inventory_shows_the_drop() {
        let reads = vec![
            Read::Answer(paid(1), vec![LUL_UNCOMMON]),
            Read::Answer(paid(1), vec![LUL_UNCOMMON]),
            Read::Answer(ChestCounts::default(), vec![LUL_UNCOMMON, WHOA_RARE]),
        ];
        let fake = Fake::new(reads, vec![txn("t1")]).during(opened(
            "t1",
            vec![pull(WHOA_RARE, "WhoaFaceRare", Tier::Rare)],
        ));
        let machine = Mutex::new(Machine::default());
        let start = Instant::now();
        run(&fake, &machine).await;
        assert_eq!(
            fake.read_count.load(Ordering::SeqCst),
            3,
            "before, 2 s (no drop yet), 5 s"
        );
        assert_eq!(start.elapsed(), Duration::from_secs(5));
        assert!(!lock(&machine).opening);
    }

    #[tokio::test(start_paused = true)]
    async fn a_bonus_emote_chest_adds_what_only_the_read_after_the_push_shows() {
        let bonus = ChestPush::Opened(OpenPush {
            id: "t1".into(),
            results: vec![pull(WHOA_RARE, "WhoaFaceRare", Tier::Rare)],
            bonus_chests_opened: 1,
            dupes_per_bonus: 10,
            ..OpenPush::default()
        });
        let fake = Fake::new(
            before_and_after(paid(1), vec![LUL_UNCOMMON, WHOA_RARE, KAPPA_EPIC]),
            vec![txn("t1")],
        )
        .during(bonus);
        let machine = Mutex::new(Machine::default());
        run(&fake, &machine).await;
        let results = held(&machine).expect("results");
        assert_eq!(ids(&results.pulls), [KAPPA_EPIC, WHOA_RARE], "rarest first");
        assert_eq!(
            results.bonus_line.as_deref(),
            Some("1 bonus Emote Chest opened")
        );
    }

    #[tokio::test(start_paused = true)]
    async fn thirty_seconds_with_no_push_and_no_drop_says_nothing_was_opened() {
        let fake = Fake::new(
            vec![Read::Answer(paid(1), vec![LUL_UNCOMMON])],
            vec![SendOutcome::NoAnswer],
        );
        let machine = Mutex::new(Machine::default());
        let start = Instant::now();
        run(&fake, &machine).await;
        assert!(
            start.elapsed() >= WINDOW,
            "an unknown outcome keeps waiting"
        );
        assert_eq!(
            fake.last_error().as_deref(),
            Some("Nothing was opened. Try again.")
        );
        assert!(held(&machine).is_none());
    }

    #[tokio::test(start_paused = true)]
    async fn with_an_unknown_outcome_the_first_open_in_the_window_is_ours() {
        let fake = Fake::new(
            before_and_after(paid(1), vec![LUL_UNCOMMON, WHOA_RARE]),
            vec![SendOutcome::NoAnswer],
        )
        .after(
            Duration::from_secs(1),
            opened("t9", vec![pull(WHOA_RARE, "WhoaFaceRare", Tier::Rare)]),
        );
        let machine = Mutex::new(Machine::default());
        run(&fake, &machine).await;
        assert_eq!(ids(&held(&machine).expect("results").pulls), [WHOA_RARE]);
        assert_eq!(
            lock(&machine)
                .held
                .as_ref()
                .and_then(|h| h.txn.clone())
                .as_deref(),
            Some("t9")
        );
    }

    #[tokio::test(start_paused = true)]
    async fn a_drop_seen_only_at_thirty_seconds_is_a_late_reveal() {
        let mut reads = vec![Read::Answer(paid(1), vec![LUL_UNCOMMON]); 5];
        reads.push(Read::Answer(
            ChestCounts::default(),
            vec![LUL_UNCOMMON, POG_DIVINE],
        ));
        let fake = Fake::new(reads, vec![txn("t1")]);
        let machine = Mutex::new(Machine::default());
        run(&fake, &machine).await;
        let results = held(&machine).expect("results");
        assert_eq!(ids(&results.pulls), [POG_DIVINE]);
        assert_eq!(
            results.late_line.as_deref(),
            Some("Your emotes are on the way. They'll show up in your collection shortly.")
        );
        assert_eq!(fake.last_error(), None);
    }

    #[tokio::test(start_paused = true)]
    async fn a_late_push_upgrades_held_results_by_their_txn() {
        let mut reads = vec![Read::Answer(paid(1), vec![LUL_UNCOMMON]); 5];
        reads.push(Read::Answer(
            ChestCounts::default(),
            vec![LUL_UNCOMMON, POG_DIVINE],
        ));
        let fake = Fake::new(reads, vec![txn("t1")]);
        let machine = Mutex::new(Machine::default());
        run(&fake, &machine).await;
        let late = OpenPush {
            id: "t1".into(),
            results: vec![pull(POG_DIVINE, "PogChampDivine", Tier::Divine)],
            token_id: Some("share-1".into()),
            ..OpenPush::default()
        };
        assert!(lock(&machine)
            .upgrade(
                &acct(),
                &OpenPush {
                    id: "t2".into(),
                    ..late.clone()
                },
                &en()
            )
            .is_none());
        assert!(lock(&machine).upgrade(&acct(), &late, &en()).is_some());
        let results = held(&machine).expect("results");
        assert!(!results.provisional);
        assert_eq!(results.late_line, None);
        assert_eq!(results.share_label.as_deref(), Some("Share in chat"));
    }

    #[tokio::test(start_paused = true)]
    async fn an_offline_press_says_so_at_once() {
        let fake = Fake::new(
            vec![Read::Answer(paid(1), vec![LUL_UNCOMMON])],
            vec![SendOutcome::NotSent],
        );
        let machine = Mutex::new(Machine::default());
        let start = Instant::now();
        run(&fake, &machine).await;
        assert_eq!(start.elapsed(), Duration::ZERO);
        assert_eq!(
            fake.last_error().as_deref(),
            Some("You're offline. Nothing was opened.")
        );
    }

    #[tokio::test(start_paused = true)]
    async fn no_emote_chests_and_a_failed_read_open_nothing() {
        let fake = Fake::new(vec![Read::Answer(ChestCounts::default(), vec![])], vec![]);
        let machine = Mutex::new(Machine::default());
        run(&fake, &machine).await;
        assert_eq!(
            fake.last_error().as_deref(),
            Some("No Emote Chests to open")
        );
        assert_eq!(fake.sent.load(Ordering::SeqCst), 0);
        let fake = Fake::new(vec![Read::Failed], vec![]);
        run(&fake, &machine).await;
        assert_eq!(
            fake.last_error().as_deref(),
            Some("Couldn't open your Emote Chests. Try again.")
        );
    }

    #[tokio::test(start_paused = true)]
    async fn an_integrity_refusal_gets_one_fresh_token_and_one_more_try() {
        let refused = SendOutcome::Json(
            serde_json::json!({ "errors": [{ "message": "failed integrity check" }], "data": { "openChests": null } }),
        );
        let fake = Fake::new(
            before_and_after(paid(1), vec![LUL_UNCOMMON, WHOA_RARE]),
            vec![refused.clone(), txn("t1")],
        )
        .during(opened(
            "t1",
            vec![pull(WHOA_RARE, "WhoaFaceRare", Tier::Rare)],
        ));
        let machine = Mutex::new(Machine::default());
        run(&fake, &machine).await;
        assert_eq!(*fake.integrity_asks.lock().unwrap(), [false, true]);
        assert_eq!(fake.sent.load(Ordering::SeqCst), 2);
        assert!(held(&machine).is_some());

        let fake = Fake::new(
            vec![Read::Answer(paid(1), vec![LUL_UNCOMMON])],
            vec![refused.clone(), refused],
        );
        let machine = Mutex::new(Machine::default());
        run(&fake, &machine).await;
        assert_eq!(fake.sent.load(Ordering::SeqCst), 2, "only one retry");
        assert_eq!(
            fake.last_error().as_deref(),
            Some("Twitch's security check stopped it. Try again in a moment.")
        );
    }

    #[tokio::test(start_paused = true)]
    async fn an_account_switch_drops_the_open_and_what_it_learns() {
        let fake = Fake::new(
            before_and_after(paid(1), vec![LUL_UNCOMMON, WHOA_RARE]),
            vec![txn("t1")],
        )
        .after(
            Duration::from_secs(1),
            opened("t1", vec![pull(WHOA_RARE, "WhoaFaceRare", Tier::Rare)]),
        );
        let machine = Arc::new(Mutex::new(Machine::default()));
        let switch = machine.clone();
        tokio::spawn(async move {
            tokio::time::sleep(Duration::from_millis(500)).await;
            lock(&switch).reset();
        });
        run(&fake, &machine).await;
        assert!(held(&machine).is_none());
        assert!(fake.landed.lock().unwrap().is_empty());
        assert!(
            fake.errors.lock().unwrap().is_empty(),
            "nothing is said for a dropped open"
        );
    }

    #[test]
    fn a_second_open_waits_for_the_first_and_for_its_results() {
        let mut m = Machine::default();
        let first = m.claim(&acct()).expect("free");
        assert_eq!(m.claim(&acct()), Err(Refusal::Opening));
        let held = Held {
            results: ChestResults {
                pulls: Vec::new(),
                duplicates: Vec::new(),
                summary: String::new(),
                bonus_line: None,
                provisional: false,
                late_line: None,
                share_label: None,
                introductory: false,
            },
            txn: Some("t1".into()),
            channel_id: CHANNEL.into(),
            share_token: None,
            basis: Basis::default(),
            expires: None,
        };
        assert!(m.hold(&acct(), first, held).0);
        assert!(m.finish(&acct(), first, Instant::now()));
        assert_eq!(m.claim(&acct()), Err(Refusal::ResultsWaiting));
        m.held = None;
        assert!(m.claim(&acct()).is_ok());
        let other = Acct {
            user_id: "777".into(),
            generation: 2,
        };
        assert!(m.claim(&other).is_ok(), "another account starts clean");
    }

    #[tokio::test(start_paused = true)]
    async fn held_results_last_ten_minutes_from_when_a_window_is_next_shown() {
        let mut m = Machine::default();
        let attempt = m.claim(&acct()).unwrap();
        let (results, _) = results_from_diff(
            &Basis {
                baseline: Baseline::default(),
                opened: paid(1),
                channel_name: None,
            },
            &answer(ChestCounts::default(), &[], None),
            false,
            &en(),
        );
        let held = Held {
            results,
            txn: None,
            channel_id: CHANNEL.into(),
            share_token: None,
            basis: Basis::default(),
            expires: None,
        };
        assert!(m.hold(&acct(), attempt, held).0);
        tokio::time::advance(Duration::from_secs(3600)).await;
        assert!(!m.expire(Instant::now()), "no window shown yet: still held");
        assert!(m.start_expiry(Instant::now()));
        tokio::time::advance(HOLD_FOR - Duration::from_secs(1)).await;
        assert!(!m.expire(Instant::now()));
        tokio::time::advance(Duration::from_secs(1)).await;
        assert!(m.expire(Instant::now()));
        assert!(m.held.is_none());
    }

    #[tokio::test(start_paused = true)]
    async fn no_notice_while_opening_or_for_thirty_seconds_after() {
        let mut m = Machine::default();
        let attempt = m.claim(&acct()).unwrap();
        assert!(m.recently_opened(&acct(), Instant::now()));
        assert!(m.finish(&acct(), attempt, Instant::now()));
        tokio::time::advance(Duration::from_secs(29)).await;
        assert!(m.recently_opened(&acct(), Instant::now()));
        tokio::time::advance(Duration::from_secs(1)).await;
        assert!(!m.recently_opened(&acct(), Instant::now()));
    }

    #[test]
    fn every_open_answer_lands_in_its_bucket() {
        let json = |v: Value| SendOutcome::Json(v);
        let code = |c: &str| {
            json(
                serde_json::json!({ "data": { "openChests": { "txnID": null, "error": { "code": c, "message": "" } } } }),
            )
        };
        let cases = [
            (
                SendOutcome::NotSent,
                OpenVerdict::NotSent,
                "You're offline. Nothing was opened.",
            ),
            (
                SendOutcome::Http(401, String::new()),
                OpenVerdict::SignedOut,
                "Sign in to Twitch again to open Emote Chests.",
            ),
            (
                SendOutcome::Http(429, String::new()),
                OpenVerdict::Busy,
                "Twitch is busy. Try again in a moment.",
            ),
            (
                code("CANNOT_OPEN_NOW"),
                OpenVerdict::CannotOpenNow,
                "These Emote Chests can't be opened right now.",
            ),
            (
                code("FEATURE_UNAVAILABLE"),
                OpenVerdict::Unavailable,
                "Emote Chests aren't available here.",
            ),
            (
                code("SOMETHING_NEW"),
                OpenVerdict::Other,
                "Couldn't open your Emote Chests. Try again.",
            ),
            (
                json(serde_json::json!({ "errors": [{ "message": "failed integrity check" }] })),
                OpenVerdict::Integrity,
                "Twitch's security check stopped it. Try again in a moment.",
            ),
            (
                json(
                    serde_json::json!({ "errors": [{ "message": "The \"Authorization\" token is invalid." }] }),
                ),
                OpenVerdict::SignedOut,
                "Sign in to Twitch again to open Emote Chests.",
            ),
            (
                json(
                    serde_json::json!({ "data": { "openChests": { "txnID": null, "error": null } } }),
                ),
                OpenVerdict::Other,
                "Couldn't open your Emote Chests. Try again.",
            ),
        ];
        let tr = en();
        for (outcome, verdict, words) in cases {
            assert_eq!(open_verdict(&outcome), verdict, "{outcome:?}");
            assert_eq!(tr.t(verdict.error_key()), words);
        }
        assert_eq!(open_verdict(&txn("t1")), OpenVerdict::Txn("t1".into()));
        assert_eq!(
            open_verdict(&SendOutcome::NoAnswer),
            OpenVerdict::Unknown,
            "sent, no answer: keep waiting"
        );
        assert_eq!(
            open_verdict(&SendOutcome::Http(503, String::new())),
            OpenVerdict::Unknown
        );
        assert_eq!(
            open_verdict(&json(
                serde_json::json!({ "errors": [{ "message": "service timeout" }] })
            )),
            OpenVerdict::Unknown
        );
    }

    #[test]
    fn every_share_answer_lands_in_its_bucket() {
        let json = |v: Value| SendOutcome::Json(v);
        let code = |c: &str| {
            json(
                serde_json::json!({ "data": { "shareChestOpenResults": { "error": { "code": c } } } }),
            )
        };
        let tr = en();
        assert_eq!(
            share_verdict(&json(
                serde_json::json!({ "data": { "shareChestOpenResults": { "error": null } } })
            )),
            ShareVerdict::Shared
        );
        for gone in SHARE_GONE {
            assert_eq!(share_verdict(&code(gone)), ShareVerdict::Gone);
        }
        assert_eq!(
            tr.t(ShareVerdict::Gone.error_key()),
            "These emotes can no longer be shared."
        );
        for retry in [
            code("UNKNOWN"),
            SendOutcome::NotSent,
            SendOutcome::NoAnswer,
            SendOutcome::Http(500, String::new()),
        ] {
            assert_eq!(share_verdict(&retry), ShareVerdict::Retry, "{retry:?}");
        }
        assert_eq!(
            tr.t(ShareVerdict::Retry.error_key()),
            "Couldn't share to chat. Try again."
        );
        assert_eq!(
            share_verdict(&SendOutcome::Http(401, String::new())),
            ShareVerdict::SignedOut
        );
        assert_eq!(
            share_verdict(&SendOutcome::Http(429, String::new())),
            ShareVerdict::Busy
        );
        assert_eq!(
            share_verdict(&json(
                serde_json::json!({ "errors": [{ "message": "failed integrity check" }] })
            )),
            ShareVerdict::Integrity
        );
    }

    #[test]
    fn a_shared_or_gone_token_hides_share_and_an_intro_open_never_offers_it() {
        let mut m = Machine::default();
        let attempt = m.claim(&acct()).unwrap();
        let basis = Basis {
            baseline: Baseline::default(),
            opened: paid(1),
            channel_name: Some("Streamer".into()),
        };
        let open = OpenPush {
            id: "t1".into(),
            token_id: Some("share-1".into()),
            ..OpenPush::default()
        };
        let (results, _) = results_from_push(&open, &basis, &[], &en());
        assert_eq!(
            results.share_label.as_deref(),
            Some("Share in Streamer's chat")
        );
        let held = Held {
            results,
            txn: Some("t1".into()),
            channel_id: CHANNEL.into(),
            share_token: Some("share-1".into()),
            basis: basis.clone(),
            expires: None,
        };
        assert!(m.hold(&acct(), attempt, held).0);
        assert_eq!(
            m.take_share(&acct()),
            Ok((CHANNEL.to_string(), "share-1".to_string()))
        );
        assert_eq!(m.take_share(&acct()), Err(Refusal::Sharing));
        m.end_share(&acct(), "share-1", true);
        assert_eq!(m.held.as_ref().unwrap().results.share_label, None);
        assert_eq!(m.take_share(&acct()), Err(Refusal::NothingToShare));

        let intro = Basis {
            opened: ChestCounts {
                ftue: 1,
                ..ChestCounts::default()
            },
            ..basis
        };
        let (results, _) = results_from_push(&open, &intro, &[], &en());
        assert!(results.introductory);
        assert_eq!(results.share_label, None);
    }

    #[test]
    fn the_open_goes_as_twitchs_persisted_operation() {
        let body = open_body(
            CHANNEL,
            &ChestCounts {
                free: 1,
                paid: 2,
                ftue: 1,
            },
        );
        assert_eq!(
            body,
            serde_json::json!({
                "operationName": "EmoteLevelingOpenChests",
                "variables": { "input": { "channelID": CHANNEL, "freeCount": 1, "paidCount": 2, "shouldOpenFtue": true } },
                "extensions": { "persistedQuery": { "version": 1, "sha256Hash": OPEN_HASH } },
            })
        );
    }

    #[test]
    fn results_match_the_shared_wire() {
        let wire: Value =
            serde_json::from_str(include_str!("../../../src/services/legendaryWire.json")).unwrap();
        let Some(ChestPush::Opened(open)) =
            crate::services::hermes_user::parse_push(OPEN_CAPTURE, "123456")
        else {
            panic!("the capture parses");
        };
        let basis = Basis {
            baseline: Baseline::of(&answer(paid(1), &[LUL_UNCOMMON], None)),
            opened: paid(1),
            channel_name: None,
        };
        let (results, pulled) = results_from_push(&open, &basis, &[], &en());
        assert_eq!(serde_json::to_value(&results).unwrap(), wire["results"]);
        assert_eq!(pulled[0].id, WHOA_RARE);
        let changed = OpenChanged {
            opening: false,
            results_waiting: true,
            error: None,
        };
        assert_eq!(serde_json::to_value(&changed).unwrap(), wire["openChanged"]);
    }

    #[test]
    fn an_entitlement_grant_adds_an_owned_row_once_and_learns_it_is_animated() {
        let mut m = Machine::default();
        m.sync(&acct());
        let still = Pulled {
            id: WHOA_RARE.into(),
            token: "WhoaFaceRare".into(),
            tier: Tier::Rare,
            animated: false,
        };
        assert!(m.record_owned(&acct(), &[still.clone()]));
        assert!(!m.record_owned(&acct(), &[still.clone()]));
        assert!(m.record_owned(
            &acct(),
            &[Pulled {
                animated: true,
                ..still
            }]
        ));
        assert_eq!(m.owned.len(), 1);
        let row = emote_row(&m.owned[0]);
        assert_eq!(
            (row.name.as_str(), row.animated, row.emote_type.as_deref()),
            ("WhoaFaceRare", Some(true), Some("none"))
        );
        assert!(
            !m.record_owned(
                &Acct {
                    user_id: "777".into(),
                    generation: 1
                },
                &[]
            ),
            "another account's rows never land"
        );
    }

    #[test]
    fn every_key_this_module_reads_is_in_all_six_catalogs() {
        const KEYS: &[&str] = &[
            "legendary-open-error-signed-out",
            "legendary-open-error-no-channel",
            "legendary-open-error-already-opening",
            "legendary-open-error-results-waiting",
            "legendary-open-error-none",
            "legendary-open-error-unavailable",
            "legendary-open-error-other",
            "legendary-open-error-offline",
            "legendary-open-error-integrity",
            "legendary-open-error-busy",
            "legendary-open-error-cannot-open-now",
            "legendary-open-error-nothing-opened",
            "legendary-result-summary",
            "legendary-result-summary-with-duplicates",
            "legendary-result-bonus-opened",
            "legendary-result-bonus-progress",
            "legendary-result-late",
            "legendary-share-in-channel",
            "legendary-share-in-chat",
            "legendary-share-error-gone",
            "legendary-share-error-retry",
            "legendary-share-error-signed-out",
        ];
        let args = [
            ("count", count(2)),
            ("goal", count(10)),
            ("summary", FluentValue::from("x")),
            ("channel", FluentValue::from("y")),
        ];
        for locale in sn_i18n::LocaleId::ALL {
            let tr = Translator::new(*locale);
            let source = locale.ftl_source().replace("\r\n", "\n");
            for key in KEYS {
                let line = format!("{key} =");
                assert!(
                    source.lines().any(|l| l.starts_with(&line)),
                    "{key} is missing from {}.ftl",
                    locale.code()
                );
                let text = tr
                    .try_t_args(key, &args)
                    .unwrap_or_else(|| panic!("{key} does not format in {}", locale.code()));
                assert!(!text.contains('{'), "{key} in {}: {text}", locale.code());
            }
        }
        let de = Translator::new(sn_i18n::LocaleId::De);
        assert_eq!(
            de.t_args("legendary-result-summary", &[("count", count(3))]),
            "Du hast 3 Emote-Truhen geöffnet"
        );
        let ja = Translator::new(sn_i18n::LocaleId::Ja);
        assert_eq!(
            ja.t_args("legendary-result-summary", &[("count", count(3))]),
            "エモートチェストを3個開けました"
        );
        assert_eq!(
            en().t_args("legendary-result-summary", &[("count", count(1))]),
            "You opened 1 Emote Chest"
        );
    }

    #[tokio::test(start_paused = true)]
    async fn a_refused_season_read_ends_the_open_with_rusts_own_words() {
        let wrong = en().t("legendary-wrong-account");
        let fake = Fake::new(
            vec![Read::Refused(Box::leak(wrong.clone().into_boxed_str()))],
            vec![txn("t1")],
        );
        let machine = Mutex::new(Machine::default());
        run(&fake, &machine).await;
        assert_eq!(fake.sent.load(Ordering::SeqCst), 0);
        assert_eq!(fake.last_error().as_deref(), Some(wrong.as_str()));
    }

    #[tokio::test(start_paused = true)]
    async fn a_discarded_read_does_not_count_as_proof_the_chests_dropped() {
        let fake = Fake::new(
            vec![
                Read::Answer(paid(1), vec![LUL_UNCOMMON]),
                Read::Discarded(ChestCounts::default(), vec![LUL_UNCOMMON, WHOA_RARE]),
                Read::Answer(ChestCounts::default(), vec![LUL_UNCOMMON, WHOA_RARE]),
            ],
            vec![txn("t1")],
        )
        .during(opened("t1", vec![pull(WHOA_RARE, "WhoaFaceRare", Tier::Rare)]));
        let machine = Mutex::new(Machine::default());
        run(&fake, &machine).await;
        assert_eq!(
            fake.read_count.load(Ordering::SeqCst),
            3,
            "the discarded 2 s read did not stop the loop before the accepted 5 s read"
        );
    }

    #[tokio::test(start_paused = true)]
    async fn results_notice_schedules_once_per_open_and_respects_reveal_ack() {
        let fake = Fake::new(
            vec![
                Read::Answer(paid(1), vec![LUL_UNCOMMON]),
                Read::Answer(ChestCounts::default(), vec![LUL_UNCOMMON, WHOA_RARE]),
            ],
            vec![txn("t1")],
        )
        .after(
            Duration::from_secs(3),
            opened("t1", vec![pull(WHOA_RARE, "WhoaFaceRare", Tier::Rare)]),
        );
        let machine = Mutex::new(Machine::default());
        run(&fake, &machine).await;
        let notices = fake.notices.lock().unwrap().clone();
        assert_eq!(notices.len(), 1, "provisional + push upgrade schedule once");
        let attempt = notices[0].0;
        assert!(
            lock(&machine).take_results_announce(&acct(), attempt, Instant::now()),
            "fires when unacked after grace"
        );
        assert!(
            !lock(&machine).take_results_announce(&acct(), attempt, Instant::now()),
            "never fires twice for one open"
        );

        let machine2 = Mutex::new(Machine::default());
        let fake2 = Fake::new(
            vec![
                Read::Answer(paid(1), vec![LUL_UNCOMMON]),
                Read::Answer(ChestCounts::default(), vec![LUL_UNCOMMON, WHOA_RARE]),
            ],
            vec![txn("t2")],
        )
        .during(opened("t2", vec![pull(WHOA_RARE, "WhoaFaceRare", Tier::Rare)]));
        run(&fake2, &machine2).await;
        let attempt2 = fake2.notices.lock().unwrap()[0].0;
        lock(&machine2).mark_reveal_shown();
        assert!(
            !lock(&machine2).take_results_announce(&acct(), attempt2, Instant::now()),
            "reveal shown suppresses the delayed notice without clearing held results"
        );
        assert!(held(&machine2).is_some());
    }

    #[tokio::test(start_paused = true)]
    async fn an_unknown_outcome_provisional_result_upgrades_from_first_unmatched_open_for_same_account() {
        let fake = Fake::new(
            vec![
                Read::Answer(paid(1), vec![LUL_UNCOMMON]),
                Read::Answer(ChestCounts::default(), vec![LUL_UNCOMMON, POG_DIVINE]),
            ],
            vec![SendOutcome::Http(502, String::new())],
        );
        let machine = Mutex::new(Machine::default());
        run(&fake, &machine).await;
        assert!(held(&machine).expect("provisional").provisional);
        let push = OpenPush {
            id: "late-unknown".into(),
            results: vec![pull(POG_DIVINE, "PogChampDivine", Tier::Divine)],
            token_id: Some("share-u".into()),
            ..OpenPush::default()
        };
        let other = Acct {
            user_id: "999".into(),
            generation: 1,
        };
        assert!(lock(&machine).upgrade(&other, &push, &en()).is_none());
        assert!(lock(&machine).upgrade(&acct(), &push, &en()).is_some());
        let upgraded = held(&machine).expect("upgraded");
        assert!(!upgraded.provisional);
        assert_eq!(upgraded.share_label.as_deref(), Some("Share in chat"));
        assert!(
            lock(&machine).upgrade(&acct(), &push, &en()).is_none(),
            "a second push does not re-upgrade"
        );
    }
}
