//! Rust-owned per-channel chat state: the live broadcast (viewer count, start,
//! title, category), channel points (balance,
//! custom name and icon, an available bonus claim) and pinned messages, for
//! every Twitch channel some window has a chat open on, plus the wallet's bits
//! face (bits on here, the viewer's balance, the gem) and the last rise in
//! either currency, which the wallet button shows as a "+N".
//!
//! Before this, every mounted ChatWidget ran three JavaScript timers per
//! channel (viewers 60 s, points 60 s, pinned 30 s), so two windows on one
//! channel polled it twice, and the viewer count was fetched from the WebView
//! straight to Helix with credentials the page asked Rust for. Now windows
//! register a watch (`watch_channel_state`, counted per window), Rust polls each
//! section on its own cadence and emits `channel-state` only when the
//! content changed; the viewer poll is one Helix call for every watched
//! channel at once. Nothing polls for a channel nobody is looking at.
//!
//! The same tick reads Shared Viewership (`collab`, see `services::collaboration`):
//! who a live channel is streaming with and the combined count, batched for
//! every watched live channel. It sleeps while no window is on screen.
//!
//! The viewer's relationship to the channel (follow, subscription, the badge
//! their next month wears) is read once when a chat opens, again every ten
//! minutes, and set at once by the viewer's own follow, unfollow or sub, so a
//! chat menu opens with it already known and never fills in on screen.

use std::collections::HashMap;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, OnceLock};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use log::debug;
use serde::Serialize;
use crate::rt::AppHandle;
use tauri::{Emitter, Manager};
use tokio::sync::RwLock;

use crate::models::settings::AppState;
use crate::models::stream::TwitchStream;
use crate::services::account_automations::{self, LiveEdge};
use crate::services::channel_relationship::{self, Relationship};
use crate::services::charity::CharityCampaign;
use crate::services::collaboration::{self, Collaboration};
use crate::services::shared_chat::{self, SharedChat};
use crate::services::twitch_service::TwitchService;

pub const EVENT: &str = "channel-state";

const VIEWERS_PERIOD: Duration = Duration::from_secs(30);
const POINTS_PERIOD: Duration = Duration::from_secs(60);
const PINNED_PERIOD: Duration = Duration::from_secs(30);
/// Follows and subs change through this app (set at once) or rarely elsewhere.
const RELATIONSHIP_PERIOD: Duration = Duration::from_secs(10 * 60);
/// A fundraiser's total moves as viewers donate; the Donate panel closing
/// reads it again at once.
const CHARITY_PERIOD: Duration = Duration::from_secs(2 * 60);
/// How long a live answer from the watch session holds while Helix, which
/// lists a new stream a minute or more late, still leaves the channel out.
const LIVE_HINT_GRACE: Duration = Duration::from_secs(5 * 60);
/// An offline edge needs the answer before it to be this recent: two viewer
/// polls and some slack. After a longer silence (the app slept) the first
/// answer that finds a channel offline is no edge, since when it ended is unknown.
const LIVE_EDGE_GAP: Duration = Duration::from_secs(2 * 60 + 15);

/// A rise in one of the viewer's balances here, for the wallet's "+N".
#[derive(Serialize, Clone, PartialEq, Debug)]
pub struct WalletGain {
    /// Grows with every gain, so two equal amounts in a row still show twice.
    pub seq: u64,
    pub amount: i64,
    /// Why, in the viewer's words ("for watching"); None when Twitch did not
    /// say (a rise only the poll saw).
    pub reason: Option<String>,
    /// A bonus chest, for viewers who only want the "+N" for chests.
    pub chest: bool,
}

static GAIN_SEQ: AtomicU64 = AtomicU64::new(0);

/// A new gain; `code` is Twitch's reason code when it gave one.
fn gain(amount: i64, code: Option<&str>) -> WalletGain {
    WalletGain {
        seq: GAIN_SEQ.fetch_add(1, Ordering::Relaxed) + 1,
        amount,
        reason: code.and_then(gain_reason),
        chest: code.is_some_and(|c| c.eq_ignore_ascii_case("claim")),
    }
}

/// Twitch's `point_gain.reason_code`, worded for the hover card. Codes not
/// worded here stay unnamed rather than guessed.
pub fn gain_reason(code: &str) -> Option<String> {
    let code = code.to_ascii_uppercase();
    Some(crate::services::i18n::t(match code.as_str() {
        "WATCH" => "rs-channel-state-gain-watch",
        "CLAIM" => "rs-channel-state-gain-claim",
        "WATCH_STREAK" => "rs-channel-state-gain-watch-streak",
        "RAID" => "rs-channel-state-gain-raid",
        c if c.contains("PREDICTION") => "rs-channel-state-gain-prediction",
        _ => return None,
    }))
}

/// The rise a poll saw that nothing reported: only against a known earlier
/// balance, never on a first read, never for a fall.
fn poll_rise(before: Option<i64>, now: Option<i64>) -> Option<i64> {
    match (before, now) {
        (Some(b), Some(n)) if n > b => Some(n - b),
        _ => None,
    }
}

#[derive(Serialize, Clone, Default, PartialEq, Debug)]
pub struct ChannelPoints {
    /// False when the channel has points off or the account cannot earn here.
    pub enabled: bool,
    pub balance: Option<i64>,
    pub name: Option<String>,
    pub icon_url: Option<String>,
    /// A bonus chest the viewer can claim right now.
    pub available_claim_id: Option<String>,
    /// The last rise in the balance, from any source.
    pub last_gain: Option<WalletGain>,
}

/// What the wallet button needs about bits on a channel. The Bits tab itself
/// reads `get_bits_state` when it opens.
#[derive(Serialize, Clone, Default, PartialEq, Debug)]
pub struct ChannelBitsFace {
    /// The channel has bits on.
    pub enabled: bool,
    /// The smallest single cheer here.
    pub pick_min: u32,
    /// The viewer's balance; None when the twitch.tv session could not be read.
    pub balance: Option<i64>,
    /// Twitch's still Cheer gem for that balance; None until the channel's
    /// cheermotes are known.
    pub gem_url: Option<String>,
    /// The last rise in the balance (a Get Bits purchase).
    pub last_gain: Option<WalletGain>,
}

#[derive(Serialize, Clone, Default)]
pub struct ChannelState {
    pub login: String,
    pub channel_id: String,
    pub viewer_count: Option<u64>,
    /// When the current broadcast began (Helix RFC 3339), from the same poll
    /// as the viewer count. `None` while offline.
    pub started_at: Option<String>,
    /// The live broadcast's title and category, from the same poll. `None`
    /// while offline.
    pub title: Option<String>,
    pub game_name: Option<String>,
    /// The live broadcast's tags, from the same poll: `None` while not known
    /// (offline, a hint that did not know them, a signed-out poll whose tags
    /// read failed), `Some([])` when known to be none.
    pub tags: Option<Vec<String>>,
    pub viewers_at: Option<u64>,
    pub points: Option<ChannelPoints>,
    pub points_at: Option<u64>,
    pub bits: Option<ChannelBitsFace>,
    pub bits_at: Option<u64>,
    pub pinned: Vec<serde_json::Value>,
    pub pinned_at: Option<u64>,
    pub collab: Option<Collaboration>,
    /// Outside a Stream Together group, the Twitch Shared Chat session the
    /// channel's chat is in (the channel first, then its live partners), so
    /// the chat header can say whose chatters these are. Read with `collab`.
    pub shared_chat: Option<SharedChat>,
    pub collab_at: Option<u64>,
    /// The signed-in viewer's follow and subscription here; `None` until the
    /// first answer.
    pub relationship: Option<Relationship>,
    pub relationship_at: Option<u64>,
    /// The channel's Twitch Charity fundraiser; `None` when it runs none (or
    /// before the first answer, which `charity_at` tells apart).
    pub charity: Option<CharityCampaign>,
    pub charity_at: Option<u64>,
    /// Numbers each pinned fetch as it starts. Fetches overlap (the poll, a
    /// refresh after a pin, the follow-up checks), and only the newest one to
    /// start may write, so a slow answer from before a pin can never put the
    /// replaced pin back on screen.
    #[serde(skip)]
    pinned_seq: u64,
    /// Polls in a row a live channel was missing from Helix's answer. One miss
    /// is often a glitch, so a live channel only reads offline after two.
    #[serde(skip)]
    offline_misses: u8,
    /// Whether the viewer poll has answered for this channel yet. The first
    /// answer is always emitted: an offline channel's state equals the empty
    /// start, and without it the view could never tell offline from unknown.
    #[serde(skip)]
    answered: bool,
    /// Until when (unix secs) a live answer from the watch session holds while
    /// Helix has not listed the stream yet. 0 when none.
    #[serde(skip)]
    live_hint_until: u64,
    /// A viewer poll (not only the watch session's hint) has seen this
    /// broadcast live. Only then can its end be an offline edge for rules.
    #[serde(skip)]
    live_confirmed: bool,
}

#[derive(Serialize, Clone)]
#[serde(tag = "section", rename_all = "snake_case")]
pub enum ChannelUpdate {
    Viewers {
        login: String,
        viewer_count: Option<u64>,
        started_at: Option<String>,
        title: Option<String>,
        game_name: Option<String>,
        tags: Option<Vec<String>>,
        at: u64,
    },
    Points {
        login: String,
        points: Option<ChannelPoints>,
        at: u64,
    },
    Bits {
        login: String,
        bits: Option<ChannelBitsFace>,
        at: u64,
    },
    Pinned {
        login: String,
        pinned: Vec<serde_json::Value>,
        at: u64,
    },
    Collab {
        login: String,
        collab: Option<Collaboration>,
        shared_chat: Option<SharedChat>,
        at: u64,
    },
    Relationship {
        login: String,
        relationship: Option<Relationship>,
        at: u64,
    },
    Charity {
        login: String,
        charity: Option<CharityCampaign>,
        at: u64,
    },
}

/// The holder of every watch Rust keeps for itself (the watch session, the
/// chat tabs, the chat dock, automations). No window has an empty label, so a
/// closing window never takes these away.
const INTERNAL: &str = "";

/// One holder's watches on a channel.
#[derive(Default)]
struct Held {
    refs: usize,
    /// How many of `refs` want points and pinned messages too. A live-only
    /// watch (a docked chat's row in the chat list) rides the batched viewer
    /// poll alone, so twenty docked chats add no per-channel requests.
    full_refs: usize,
}

struct Watched {
    channel_id: String,
    /// By window label, or `INTERNAL`.
    holders: HashMap<String, Held>,
}

impl Watched {
    fn wants_all(&self) -> bool {
        self.holders.values().any(|h| h.full_refs > 0)
    }
}

/// Every watched channel, by login.
type Watches = HashMap<String, Watched>;

/// Counts one watch. Whether it is the channel's first, and the first that
/// wants every section.
fn add_watch(watches: &mut Watches, holder: &str, login: &str, channel_id: &str, live_only: bool) -> (bool, bool) {
    let first = !watches.contains_key(login);
    let w = watches
        .entry(login.to_string())
        .or_insert_with(|| Watched { channel_id: channel_id.to_string(), holders: HashMap::new() });
    let first_full = !live_only && !w.wants_all();
    let held = w.holders.entry(holder.to_string()).or_default();
    held.refs += 1;
    held.full_refs += usize::from(!live_only);
    (first, first_full)
}

/// Ends one of `holder`'s watches; true when nobody watches the channel now.
fn drop_watch(watches: &mut Watches, holder: &str, login: &str, live_only: bool) -> bool {
    let Some(w) = watches.get_mut(login) else { return false };
    let Some(held) = w.holders.get_mut(holder) else { return false };
    held.refs -= 1;
    if !live_only {
        held.full_refs = held.full_refs.saturating_sub(1);
    }
    if held.refs == 0 {
        w.holders.remove(holder);
    }
    let gone = w.holders.is_empty();
    if gone {
        watches.remove(login);
    }
    gone
}

/// Ends every watch `holder` still has; the channels nobody watches now.
fn drop_holder(watches: &mut Watches, holder: &str) -> Vec<String> {
    let mut gone = Vec::new();
    watches.retain(|login, w| {
        w.holders.remove(holder);
        if w.holders.is_empty() {
            gone.push(login.clone());
        }
        !w.holders.is_empty()
    });
    gone
}

struct Inner {
    app: AppHandle,
    watched: RwLock<Watches>,
    state: RwLock<HashMap<String, ChannelState>>,
    /// Live answers from the watch session, by login, with the time they hold
    /// until. Kept apart from `state`: a channel opened again right after its
    /// go-live is watched from nothing, and must start out live.
    hints: RwLock<HashMap<String, (Live, u64)>>,
}

static SERVICE: OnceLock<Arc<Inner>> = OnceLock::new();

fn now_secs() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

fn emit(app: &AppHandle, update: ChannelUpdate) {
    if let Err(e) = app.emit(EVENT, &update) {
        debug!("[ChannelState] emit failed: {e}");
    }
}

/// Start the pollers. Called once from the setup hook.
pub fn start(app: AppHandle) {
    let inner = Arc::new(Inner {
        app,
        watched: RwLock::new(HashMap::new()),
        state: RwLock::new(HashMap::new()),
        hints: RwLock::new(HashMap::new()),
    });
    if SERVICE.set(inner.clone()).is_err() {
        return;
    }
    let viewers = inner.clone();
    tauri::async_runtime::spawn(async move {
        loop {
            tokio::time::sleep(VIEWERS_PERIOD).await;
            if crate::services::window_visibility::phone_idle() {
                continue;
            }
            refresh_viewers(&viewers).await;
        }
    });
    let points = inner.clone();
    tauri::async_runtime::spawn(async move {
        loop {
            tokio::time::sleep(POINTS_PERIOD).await;
            // Keeps going behind a stream playing in the background: this is the
            // chest-claim fallback (watched_chest::offer).
            if crate::services::app_presence::phone_quiet(&points.app) {
                continue;
            }
            for login in fully_watched_logins(&points).await {
                refresh_points(&points, &login).await;
            }
        }
    });
    let pinned = inner.clone();
    tauri::async_runtime::spawn(async move {
        loop {
            tokio::time::sleep(PINNED_PERIOD).await;
            if crate::services::window_visibility::phone_idle() {
                continue;
            }
            for login in fully_watched_logins(&pinned).await {
                refresh_pinned(&pinned, &login).await;
            }
        }
    });
    let relationships = inner.clone();
    tauri::async_runtime::spawn(async move {
        loop {
            tokio::time::sleep(RELATIONSHIP_PERIOD).await;
            if crate::services::window_visibility::phone_idle() {
                continue;
            }
            for login in fully_watched_logins(&relationships).await {
                refresh_relationship(&relationships, &login, true).await;
            }
        }
    });
    let charity = inner;
    tauri::async_runtime::spawn(async move {
        loop {
            tokio::time::sleep(CHARITY_PERIOD).await;
            if crate::services::window_visibility::phone_idle() {
                continue;
            }
            for login in fully_watched_logins(&charity).await {
                refresh_charity(&charity, &login, false).await;
            }
        }
    });
}

async fn fully_watched_logins(inner: &Inner) -> Vec<String> {
    inner.watched.read().await.iter().filter(|(_, w)| w.wants_all()).map(|(k, _)| k.clone()).collect()
}

/// Rust itself needs `login`'s state. Ends with `unwatch`, never with a window.
pub async fn watch(login: &str, channel_id: &str, live_only: bool) -> ChannelState {
    watch_from(INTERNAL, login, channel_id, live_only).await
}

/// The window `holder` started showing chat for `login`. The first watcher
/// triggers an immediate refresh of every section it wants; the current state
/// is returned so the caller can paint without waiting for the events.
/// `live_only` asks for the live section (viewers, start, title, category) and
/// nothing else.
pub async fn watch_from(holder: &str, login: &str, channel_id: &str, live_only: bool) -> ChannelState {
    let login = login.to_lowercase();
    let Some(inner) = SERVICE.get() else {
        return ChannelState { login, channel_id: channel_id.to_string(), ..Default::default() };
    };
    let (first, first_full) = register(inner, holder, &login, channel_id, live_only).await;
    if first_full {
        // On its own task: three lookups that the other sections need not wait for.
        let inner = inner.clone();
        let l = login.clone();
        tauri::async_runtime::spawn(async move { refresh_relationship(&inner, &l, true).await });
    }
    if first || first_full {
        let inner = inner.clone();
        let l = login.clone();
        tauri::async_runtime::spawn(async move {
            if first {
                refresh_viewers(&inner).await;
            }
            if first_full {
                refresh_points(&inner, &l).await;
                refresh_pinned(&inner, &l).await;
                refresh_bits(&inner, &l).await;
                refresh_charity(&inner, &l, false).await;
            }
        });
    }
    inner.state.read().await.get(&login).cloned().unwrap_or_default()
}

/// Live-only internal watches on several channels at once (a chat tab strip's): one
/// viewer refresh for all of them, where a `watch` apiece started one each,
/// and every refresh also asks for each live channel's collaboration.
pub async fn watch_live_many(channels: &[(String, String)]) {
    let Some(inner) = SERVICE.get() else { return };
    let mut any_first = false;
    for (login, id) in channels {
        any_first |= register(inner, INTERNAL, &login.to_lowercase(), id, true).await.0;
    }
    if any_first {
        let inner = inner.clone();
        tauri::async_runtime::spawn(async move { refresh_viewers(&inner).await });
    }
}

/// Counts one watcher of `login` (lowercased) and, for its first, seeds the
/// state: live at once when the watch session just saw it go live. Returns
/// whether this was the first watcher, and the first that wants every section.
async fn register(inner: &Inner, holder: &str, login: &str, channel_id: &str, live_only: bool) -> (bool, bool) {
    let (first, first_full) = add_watch(&mut *inner.watched.write().await, holder, login, channel_id, live_only);
    if first {
        // A channel the watch session saw go live a moment ago starts out live:
        // Helix may not list it yet, and the first poll would read it offline.
        let at = now_secs();
        let hint = inner.hints.read().await.get(login).filter(|(_, until)| *until > at).cloned();
        let mut fresh = ChannelState { login: login.to_string(), channel_id: channel_id.to_string(), ..Default::default() };
        if let Some((live, until)) = &hint {
            apply_live_hint(&mut fresh, live, *until, at);
        }
        inner.state.write().await.insert(login.to_string(), fresh);
        if hint.is_some() {
            crate::services::channel_rewards::note_live_changed(login);
        }
    }
    (first, first_full)
}

/// Ends one of Rust's own watches. `live_only` matches the watch it ends.
pub async fn unwatch(login: &str, live_only: bool) {
    unwatch_from(INTERNAL, login, live_only).await;
}

/// The window `holder` stopped showing chat for `login`. The last watcher
/// drops the state. `live_only` matches the watch it ends.
pub async fn unwatch_from(holder: &str, login: &str, live_only: bool) {
    let login = login.to_lowercase();
    let Some(inner) = SERVICE.get() else { return };
    let gone = drop_watch(&mut *inner.watched.write().await, holder, &login, live_only);
    if gone {
        forget_unwatched(inner, &[login]).await;
    }
}

/// The window `label` is gone, or is loading a new page: the watches its old
/// page never ended stop. The counts change before this returns (unless a
/// reader holds them right now), so a new page's own watches come after it.
pub fn release_window(label: &str) {
    let Some(inner) = SERVICE.get() else { return };
    if label == INTERNAL {
        return;
    }
    let gone = inner.watched.try_write().ok().map(|mut watched| drop_holder(&mut watched, label));
    if gone.as_ref().is_some_and(Vec::is_empty) {
        return;
    }
    let label = label.to_string();
    tauri::async_runtime::spawn(async move {
        let gone = match gone {
            Some(gone) => gone,
            None => drop_holder(&mut *inner.watched.write().await, &label),
        };
        forget_unwatched(inner, &gone).await;
    });
}

/// Drops the state of each channel in `logins` that nobody watches. Checked
/// again under the lock: a watch since then owns a fresh state.
async fn forget_unwatched(inner: &Inner, logins: &[String]) {
    let watched = inner.watched.read().await;
    let mut state = inner.state.write().await;
    for login in logins {
        if !watched.contains_key(login) {
            state.remove(login);
            crate::services::channel_rewards::forget_stream_start(login);
        }
    }
}

/// Current state for a channel, or `None` if nobody watches it.
pub async fn get(login: &str) -> Option<ChannelState> {
    let inner = SERVICE.get()?;
    inner.state.read().await.get(&login.to_lowercase()).cloned()
}

/// Whether a watched channel is live: `None` until the viewer poll has
/// answered for it, or when nobody watches it.
pub async fn is_live(login: &str) -> Option<bool> {
    let inner = SERVICE.get()?;
    let state = inner.state.read().await;
    let s = state.get(&login.to_lowercase())?;
    s.answered.then_some(s.viewer_count.is_some())
}

/// The watch session saw `row`'s channel live: its `stream.online`, confirmed
/// listed, or a live start that resolved playback. Helix lists a new stream a
/// minute or more late, so the viewer poll alone kept a channel that had just
/// gone live reading offline, and rewards that need a stream stayed shut. A
/// watched channel the poll still shows offline turns live now; one watched
/// later starts out live while the answer holds.
pub async fn note_live(row: &TwitchStream) {
    if row.started_at.is_empty() {
        return;
    }
    let Some(inner) = SERVICE.get() else { return };
    let login = row.user_login.to_lowercase();
    let at = now_secs();
    let until = at + LIVE_HINT_GRACE.as_secs();
    let live = live_of(row);
    {
        let mut hints = inner.hints.write().await;
        hints.retain(|_, (_, u)| *u > at);
        hints.insert(login.clone(), (live.clone(), until));
    }
    let (applied, was_answered, channel_id) = match inner.state.write().await.get_mut(&login) {
        Some(s) => {
            let was_answered = s.answered;
            (apply_live_hint(s, &live, until, at), was_answered, s.channel_id.clone())
        }
        None => (false, false, String::new()),
    };
    if !applied {
        return;
    }
    crate::services::channel_rewards::note_live_changed(&login);
    crate::services::channel_rewards::note_stream_seen(&login, &row.started_at);
    // An online edge for automations: only when the channel already had an
    // answer (the hint applies only to a channel that read offline; a first
    // answer is no edge). The poll that follows sees it live and adds none.
    if was_answered {
        account_automations::on_live_edge(LiveEdge {
            login: login.clone(),
            channel_id,
            online: true,
            started_at: row.started_at.clone(),
        });
    }
    publish_viewers(&inner.app, login, live, at);
}

/// Manual refresh of one section (`viewers`, `points`, `pinned`, `bits`,
/// `relationship`, `charity`) for a watched channel: after a pin, a claim, a
/// spend.
pub async fn refresh(login: &str, section: &str) -> Result<(), String> {
    let inner = SERVICE.get().ok_or("channel state not started")?;
    let login = login.to_lowercase();
    if !inner.watched.read().await.contains_key(&login) {
        return Ok(());
    }
    match section {
        "viewers" => refresh_viewers(inner).await,
        "points" => refresh_points(inner, &login).await,
        "pinned" => refresh_pinned(inner, &login).await,
        "bits" => refresh_bits(inner, &login).await,
        "relationship" => refresh_relationship(inner, &login, true).await,
        "charity" => refresh_charity(inner, &login, true).await,
        other => return Err(format!("unknown channel section: {other}")),
    }
    Ok(())
}

/// One channel's live broadcast as the viewer poll read it; all `None` while
/// offline.
#[derive(Clone, Default, PartialEq)]
struct Live {
    viewer_count: Option<u64>,
    started_at: Option<String>,
    title: Option<String>,
    game_name: Option<String>,
    /// `None` while not known, `Some([])` when known to be none.
    tags: Option<Vec<String>>,
}

/// A live row as the state stores it; empty fields read as unknown.
fn live_of(row: &TwitchStream) -> Live {
    let some = |v: &String| Some(v.clone()).filter(|v| !v.is_empty());
    Live {
        viewer_count: Some(row.viewer_count as u64),
        started_at: some(&row.started_at),
        title: some(&row.title),
        game_name: some(&row.game_name),
        tags: row.tags.clone(),
    }
}

/// Rows from Helix always know their tags (no tags is "none"); rows from the
/// public GQL never ask for them, so theirs stay unknown until the public
/// tags read answers.
fn known_rows(rows: &mut [TwitchStream], from_helix: bool) {
    if !from_helix {
        return;
    }
    for row in rows.iter_mut() {
        if row.tags.is_none() {
            row.tags = Some(Vec::new());
        }
    }
}

/// A poll that does not know a live channel's tags keeps the ones already
/// known for the same broadcast, so a public poll in a signed-in session never
/// blanks them; a new broadcast starts unknown.
fn carry_tags(prev: &ChannelState, now: &mut Live) {
    if now.viewer_count.is_some() && now.tags.is_none() && prev.started_at == now.started_at {
        now.tags = prev.tags.clone();
    }
}

/// The live section a channel's state holds now.
fn live_before(s: &ChannelState) -> Live {
    Live {
        viewer_count: s.viewer_count,
        started_at: s.started_at.clone(),
        title: s.title.clone(),
        game_name: s.game_name.clone(),
        tags: s.tags.clone(),
    }
}

/// Writes a poll's live section into a channel's state.
fn store_live(s: &mut ChannelState, now: Live, at: u64) {
    s.viewer_count = now.viewer_count;
    s.started_at = now.started_at;
    s.title = now.title;
    s.game_name = now.game_name;
    s.tags = now.tags;
    s.viewers_at = Some(at);
}

/// Writes a live answer from the watch session into a channel's state, held
/// until `until`. False, and nothing written, when it already reads live.
fn apply_live_hint(s: &mut ChannelState, live: &Live, until: u64, at: u64) -> bool {
    if s.viewer_count.is_some() {
        return false;
    }
    s.answered = true;
    s.offline_misses = 0;
    s.live_hint_until = until;
    s.viewer_count = live.viewer_count;
    s.started_at = live.started_at.clone();
    s.title = live.title.clone();
    s.game_name = live.game_name.clone();
    s.tags = live.tags.clone();
    s.viewers_at = Some(at);
    true
}

/// Whether a poll that missed the channel keeps it live because the watch
/// session saw it go live and Helix has not listed it yet.
fn held_by_hint(live_now: bool, shown_live: bool, hint_until: u64, at: u64) -> bool {
    !live_now && shown_live && hint_until > at
}

/// Tell the views, the phones' chat list and the tab strips' live dots a
/// channel's live section moved.
fn publish_viewers(app: &AppHandle, login: String, l: Live, at: u64) {
    #[cfg(mobile)]
    crate::commands::chat_tabs::note_live(&login, l.viewer_count.is_some(), l.viewer_count);
    crate::services::chat_dock_live::note_twitch(app, &login, l.viewer_count, l.game_name.clone(), l.title.clone());
    emit(
        app,
        ChannelUpdate::Viewers {
            login,
            viewer_count: l.viewer_count,
            started_at: l.started_at,
            title: l.title,
            game_name: l.game_name,
            tags: l.tags,
            at,
        },
    );
}

/// A live edge for automations from one answer: `Some(true)` the channel
/// went live, `Some(false)` it went offline. The first answer for a channel
/// is none. An offline edge needs a poll to have confirmed the broadcast live
/// (a watch-session hint alone does not) and the answer before this one to
/// be at most two polls old (`before_at`, unix secs), so a long gap makes no edge.
fn live_edge(
    was_answered: bool,
    was_live: bool,
    was_confirmed: bool,
    before_at: Option<u64>,
    now_live: bool,
    at: u64,
) -> Option<bool> {
    if !was_answered || was_live == now_live {
        return None;
    }
    if now_live {
        return Some(true);
    }
    let recent = before_at.is_some_and(|b| at.saturating_sub(b) <= LIVE_EDGE_GAP.as_secs());
    (was_confirmed && recent).then_some(false)
}

/// Whether to keep showing a channel as live although this poll missed it,
/// and the miss count to carry. A live channel reads offline only after two
/// polls in a row leave it out.
fn hold_live(was_live: bool, live_now: bool, misses: u8) -> (bool, u8) {
    if !live_now && was_live && misses == 0 {
        (true, 1)
    } else {
        (false, 0)
    }
}

async fn refresh_viewers(inner: &Inner) {
    let by_login: HashMap<String, String> = inner
        .watched
        .read()
        .await
        .iter()
        .map(|(login, w)| (login.clone(), w.channel_id.clone()))
        .collect();
    if by_login.is_empty() {
        return;
    }
    let ids: Vec<String> = by_login.values().filter(|id| !id.is_empty()).cloned().collect();
    if ids.is_empty() {
        return;
    }
    let streams = match TwitchService::get_streams_by_user_ids(&ids).await {
        Ok(mut streams) => {
            known_rows(&mut streams, true);
            streams
        }
        // Signed out (Helix needs an account): the public GQL answers the same.
        // Its rows carry no tags, so one public tags read (at most 3 s, its
        // failure leaves them unknown) asks for them.
        Err(e) => match TwitchService::get_live_public(&ids, &[]).await {
            Ok(mut streams) => {
                known_rows(&mut streams, false);
                crate::services::stream_tags::fill_public_tags(&mut streams).await;
                streams
            }
            Err(public) => {
                debug!("[ChannelState] viewers: {e}; public: {public}");
                return;
            }
        },
    };
    let rows: HashMap<String, TwitchStream> = streams.into_iter().map(|s| (s.user_id.clone(), s)).collect();
    let live: HashMap<String, Live> = rows.iter().map(|(id, s)| (id.clone(), live_of(s))).collect();
    // The stream pulse samples every answer, before the holds and the change
    // filter below (a steady count is a sample too). A channel Helix left out
    // is unknown here, not offline: the two-miss hold decides that.
    for (login, id) in &by_login {
        let answer = match live.get(id) {
            Some(l) => crate::services::stream_pulse::Viewers::Live(l.viewer_count, l.started_at.clone()),
            None => crate::services::stream_pulse::Viewers::Unknown,
        };
        crate::services::stream_pulse::note_viewers("twitch", login, answer);
    }
    let at = now_secs();
    let mut changed: Vec<(String, Live)> = Vec::new();
    let mut went_live: Vec<TwitchStream> = Vec::new();
    // Live channels whose title or category moved, and channels confirmed
    // offline: the watch session's stand-ins while its socket has no slot.
    let mut retitled: Vec<TwitchStream> = Vec::new();
    let mut went_offline: Vec<(String, String)> = Vec::new();
    // Channels whose live/offline answer changed, or arrived for the first time.
    let mut live_flipped: Vec<String> = Vec::new();
    // Live channels and the start of the stream they are in.
    let mut streams_seen: Vec<(String, String)> = Vec::new();
    // Live edges for automations, sent once the state lock is released.
    let mut edges: Vec<LiveEdge> = Vec::new();
    {
        let mut state = inner.state.write().await;
        for (login, id) in &by_login {
            let mut now = live.get(id).cloned().unwrap_or_default();
            if let Some(s) = state.get_mut(login) {
                carry_tags(s, &mut now);
                if now.viewer_count.is_some() {
                    s.live_hint_until = 0;
                } else if held_by_hint(false, s.viewer_count.is_some(), s.live_hint_until, at) {
                    // Live by the watch session's word; Helix has not listed it yet.
                    s.viewers_at = Some(at);
                    continue;
                }
                let (hold, misses) = hold_live(s.viewer_count.is_some(), now.viewer_count.is_some(), s.offline_misses);
                s.offline_misses = misses;
                if hold {
                    s.viewers_at = Some(at);
                    continue;
                }
                let before = live_before(s);
                // The answer before this one (a hold or a hint also wrote it).
                let before_at = s.viewers_at;
                if before != now || !s.answered {
                    changed.push((login.clone(), now.clone()));
                }
                if !s.answered || before.viewer_count.is_some() != now.viewer_count.is_some() {
                    live_flipped.push(login.clone());
                }
                if let Some(start) = &now.started_at {
                    streams_seen.push((login.clone(), start.clone()));
                }
                if before.started_at.is_none() && now.started_at.is_some() {
                    if let Some(row) = rows.get(id) {
                        went_live.push(row.clone());
                    }
                }
                if s.answered && before.viewer_count.is_some() && now.viewer_count.is_none() {
                    went_offline.push((id.clone(), login.clone()));
                }
                if s.answered
                    && now.viewer_count.is_some()
                    && (before.title != now.title || before.game_name != now.game_name)
                {
                    if let Some(row) = rows.get(id) {
                        retitled.push(row.clone());
                    }
                }
                if let Some(online) = live_edge(
                    s.answered,
                    before.viewer_count.is_some(),
                    s.live_confirmed,
                    before_at,
                    now.viewer_count.is_some(),
                    at,
                ) {
                    // Online: this broadcast's start; offline: the one that ended.
                    let started = if online { now.started_at.clone() } else { before.started_at.clone() };
                    if let Some(started_at) = started {
                        edges.push(LiveEdge { login: login.clone(), channel_id: id.clone(), online, started_at });
                    }
                }
                s.answered = true;
                s.live_confirmed = now.viewer_count.is_some();
                store_live(s, now, at);
            }
        }
    }
    // Rewards with a per-stream limit open and close with the stream; a viewer
    // count moving is no reason to judge them again.
    for login in live_flipped {
        crate::services::channel_rewards::note_live_changed(&login);
    }
    // A new stream starts every per-stream reward count again.
    for (login, start) in streams_seen {
        crate::services::channel_rewards::note_stream_seen(&login, &start);
    }
    for edge in edges {
        account_automations::on_live_edge(edge);
    }
    for (login, l) in changed {
        publish_viewers(&inner.app, login, l, at);
    }
    // An offline room waiting on one of these channels starts its stream.
    for row in went_live {
        crate::services::watch_session::on_channel_live(&inner.app, row);
    }
    for row in &retitled {
        crate::services::watch_session::on_polled_update(&inner.app, row);
    }
    for (id, login) in &went_offline {
        crate::services::watch_session::on_polled_offline(&inner.app, id, login);
        // Confirmed offline (after the two-miss hold): the pulse's count ends here.
        crate::services::stream_pulse::note_viewers("twitch", login, crate::services::stream_pulse::Viewers::Offline);
    }
    let live_logins = live_logins(&*inner.state.read().await, &by_login);
    refresh_collab(inner, &by_login, &live_logins).await;
}

/// The watched channels that read live, one held through a single missed
/// poll included: it still shows as live, so it keeps its group too.
fn live_logins(state: &HashMap<String, ChannelState>, watched: &HashMap<String, String>) -> Vec<String> {
    watched
        .keys()
        .filter(|login| state.get(*login).is_some_and(|s| s.viewer_count.is_some()))
        .cloned()
        .collect()
}

/// Something is back on screen after nothing was. Shared Viewership was not
/// read meanwhile, so the groups of the watched channels the viewer poll has
/// answered for are read now instead of on its next tick, up to a minute
/// away. A channel still waiting for its first answer gets its group with it.
pub fn note_ui_on_screen() {
    let Some(inner) = SERVICE.get() else { return };
    let inner = inner.clone();
    tauri::async_runtime::spawn(async move {
        let watched: HashMap<String, String> = inner
            .watched
            .read()
            .await
            .iter()
            .map(|(login, w)| (login.clone(), w.channel_id.clone()))
            .collect();
        let (by_login, live) = {
            let state = inner.state.read().await;
            let by_login: HashMap<String, String> = watched
                .into_iter()
                .filter(|(login, _)| state.get(login).is_some_and(|s| s.answered))
                .collect();
            let live = live_logins(&state, &by_login);
            (by_login, live)
        };
        if !by_login.is_empty() {
            refresh_collab(&inner, &by_login, &live).await;
        }
    });
}

/// Shared Viewership for every watched live channel, in batched requests.
/// Skipped while no window is on screen, since only the UI reads it;
/// `note_ui_on_screen` catches up when one returns. A channel that went
/// offline drops its group; a failed batch keeps what its channels last had.
async fn refresh_collab(inner: &Inner, watched: &HashMap<String, String>, live_logins: &[String]) {
    if crate::services::window_visibility::all_hidden() {
        return;
    }
    let mut fresh: HashMap<String, Option<Collaboration>> = watched
        .keys()
        .filter(|login| !live_logins.contains(login))
        .map(|login| (login.clone(), None))
        .collect();
    let ids: Vec<String> = live_logins.iter().filter_map(|l| watched.get(l).cloned()).collect();
    let mut found = collaboration::fetch(&ids).await;
    for login in live_logins {
        if let Some(collab) = watched.get(login).and_then(|id| found.remove(id)) {
            fresh.insert(login.clone(), collab);
        }
    }
    // Outside a group (a group already shares its chat), the Shared Chat
    // session: cached per channel and signed-in only, so a failed or missing
    // answer keeps what the channel last had.
    let solo: Vec<String> = live_logins
        .iter()
        .filter(|l| matches!(fresh.get(*l), Some(None)) || !fresh.contains_key(*l))
        .filter_map(|l| watched.get(l).cloned())
        .collect();
    let mut sessions = if solo.is_empty() { HashMap::new() } else { shared_chat::fetch(&solo).await };
    let at = now_secs();
    let mut changed: Vec<(String, Option<Collaboration>, Option<SharedChat>)> = Vec::new();
    {
        let mut state = inner.state.write().await;
        for (login, collab) in fresh {
            if let Some(s) = state.get_mut(&login) {
                let shared = if collab.is_some() || !live_logins.contains(&login) {
                    None
                } else {
                    match watched.get(&login).and_then(|id| sessions.remove(id)) {
                        Some(answer) => answer,
                        None => s.shared_chat.clone(),
                    }
                };
                if s.collab != collab || s.shared_chat != shared {
                    changed.push((login.clone(), collab.clone(), shared.clone()));
                }
                s.collab = collab;
                s.shared_chat = shared;
                s.collab_at = Some(at);
            }
        }
    }
    for (login, collab, shared_chat) in changed {
        emit(&inner.app, ChannelUpdate::Collab { login, collab, shared_chat, at });
    }
}

/// Parse the community-points GQL answer the way the widget used to: the
/// channel node lives under `community.channel` or `user.channel`; a null
/// `self.communityPoints` means points are off (or the account cannot earn).
fn parse_points(v: &serde_json::Value) -> Option<ChannelPoints> {
    let data = v.get("data")?;
    let channel = data
        .pointer("/community/channel")
        .or_else(|| data.pointer("/user/channel"))?;
    let community = channel.pointer("/self/communityPoints");
    let Some(community) = community.filter(|c| !c.is_null()) else {
        return Some(ChannelPoints { enabled: false, ..Default::default() });
    };
    let balance = community
        .get("balance")
        .and_then(|b| b.as_i64())
        .or_else(|| v.get("balance").and_then(|b| b.as_i64()));
    let settings = channel.get("communityPointsSettings");
    Some(ChannelPoints {
        enabled: true,
        balance,
        name: settings
            .and_then(|s| s.get("name"))
            .and_then(|n| n.as_str())
            .filter(|n| !n.is_empty())
            .map(String::from),
        icon_url: settings
            .and_then(|s| s.pointer("/image/url"))
            .and_then(|u| u.as_str())
            .map(String::from),
        available_claim_id: community
            .pointer("/availableClaim/id")
            .and_then(|i| i.as_str())
            .map(String::from),
        last_gain: None,
    })
}

async fn refresh_points(inner: &Inner, login: &str) {
    let channel_id = match inner.watched.read().await.get(login) {
        Some(w) => w.channel_id.clone(),
        None => return,
    };
    let raw = match crate::commands::drops::get_channel_points_for_channel(login.to_string()).await {
        Ok(v) => v,
        Err(e) => {
            debug!("[ChannelState] points for {login}: {e}");
            return;
        }
    };
    let Some(mut points) = parse_points(&raw) else {
        debug!("[ChannelState] points for {login}: unrecognised payload shape");
        return;
    };
    // Keep the drops ledger current from here, the way the widget did after
    // every successful poll.
    if let (Some(balance), Some(state)) = (points.balance, inner.app.try_state::<AppState>()) {
        let drops = state.drops_service.lock().await;
        let _ = drops
            .update_channel_points_balance(&channel_id, login, balance.clamp(0, i32::MAX as i64) as i32)
            .await;
    }
    // The minute fallback for a chest the socket did not push.
    if let Some(claim_id) = points.available_claim_id.clone() {
        crate::services::watched_chest::offer(&inner.app, channel_id.clone(), claim_id);
    }
    let at = now_secs();
    let changed = {
        let mut state = inner.state.write().await;
        let Some(s) = state.get_mut(login) else { return };
        // A rise nothing reported (the socket is down, or Twitch sent no
        // earned message for it) is still a gain; one the socket or a claim
        // already applied reads equal here and is not counted twice.
        let before = s.points.as_ref().filter(|p| p.enabled);
        points.last_gain = before.and_then(|p| p.last_gain.clone());
        if let Some(rise) = poll_rise(before.and_then(|p| p.balance), points.balance) {
            points.last_gain = Some(gain(rise, None));
        }
        let changed = s.points.as_ref() != Some(&points);
        s.points = Some(points.clone());
        s.points_at = Some(at);
        changed
    };
    if changed {
        emit(
            &inner.app,
            ChannelUpdate::Points { login: login.to_string(), points: Some(points), at },
        );
    }
}

/// Read the viewer's relationship to a fully watched channel. `merge` keeps
/// what a failed lookup could not answer (see `channel_relationship::merge`);
/// after an account change the new read replaces everything.
async fn refresh_relationship(inner: &Inner, login: &str, merge: bool) {
    let channel_id = match inner.watched.read().await.get(login) {
        Some(w) if w.wants_all() && !w.channel_id.is_empty() => w.channel_id.clone(),
        _ => return,
    };
    let (read, subs_answered) = channel_relationship::read_twitch(&channel_id, login).await;
    let held = if merge {
        inner.state.read().await.get(login).and_then(|s| s.relationship.clone())
    } else {
        None
    };
    store_relationship(inner, login, channel_relationship::merge(held.as_ref(), read, subs_answered)).await;
}

/// Keep `relationship` for `login` and emit it if it changed (the first answer
/// always differs from the empty start).
async fn store_relationship(inner: &Inner, login: &str, relationship: Relationship) {
    let at = now_secs();
    let changed = {
        let mut state = inner.state.write().await;
        let Some(s) = state.get_mut(login) else { return };
        let changed = s.relationship.as_ref() != Some(&relationship);
        s.relationship = Some(relationship.clone());
        s.relationship_at = Some(at);
        changed
    };
    if changed {
        emit(
            &inner.app,
            ChannelUpdate::Relationship { login: login.to_string(), relationship: Some(relationship), at },
        );
    }
}

/// Change the held relationship for a channel id some window has fully open.
async fn adjust_relationship(channel_id: &str, change: impl FnOnce(&mut Relationship)) {
    let Some(inner) = SERVICE.get() else { return };
    let Some(login) = login_for_id(inner, channel_id).await else { return };
    let mut relationship = inner.state.read().await.get(&login).and_then(|s| s.relationship.clone()).unwrap_or_default();
    change(&mut relationship);
    store_relationship(inner, &login, relationship).await;
}

/// The viewer followed or unfollowed `channel_id` from this app. Twitch's
/// answer to the write is the truth, so every chat menu shows it at once.
pub async fn own_follow_changed(channel_id: &str, following: bool) {
    adjust_relationship(channel_id, |r| r.following = Some(following)).await;
}

/// The viewer subscribed in `channel_id` (their own sub, a resub or upgrade,
/// or a gift to them). The months and badge follow on the next read.
pub async fn own_sub_seen(channel_id: &str) {
    adjust_relationship(channel_id, |r| {
        r.subscribed = true;
        r.has_sub_history = false;
    })
    .await;
}

/// The signed-in account changed or signed out: every open chat's
/// relationship belongs to the old one, so read each again from scratch.
pub fn account_changed() {
    let Some(inner) = SERVICE.get() else { return };
    let inner = inner.clone();
    tauri::async_runtime::spawn(async move {
        for login in fully_watched_logins(&inner).await {
            refresh_relationship(&inner, &login, false).await;
        }
    });
}

/// The watched login for a channel id, when some window has it fully open.
async fn login_for_id(inner: &Inner, channel_id: &str) -> Option<String> {
    inner
        .watched
        .read()
        .await
        .iter()
        .find(|(_, w)| w.channel_id == channel_id && w.wants_all())
        .map(|(login, _)| login.clone())
}

/// Points rose on `channel_id`: Twitch's earned message or a chest claim's
/// answer. Sets the balance and, when it is higher than the one already
/// known, records the gain, so the same rise reported twice (socket and
/// claim, then the poll) shows once.
pub async fn points_gained(channel_id: &str, amount: i64, reason_code: &str, balance: Option<i64>) {
    let Some(inner) = SERVICE.get() else { return };
    let Some(login) = login_for_id(inner, channel_id).await else { return };
    if amount <= 0 {
        return;
    }
    let balance = balance.filter(|b| *b > 0);
    let at = now_secs();
    let update = {
        let mut state = inner.state.write().await;
        let Some(s) = state.get_mut(&login) else { return };
        let Some(points) = s.points.as_mut().filter(|p| p.enabled) else { return };
        if let (Some(known), Some(b)) = (points.balance, balance) {
            if b <= known {
                return;
            }
        }
        if balance.is_some() {
            points.balance = balance;
        }
        points.last_gain = Some(gain(amount, Some(reason_code)));
        s.points_at = Some(at);
        s.points.clone()
    };
    emit(&inner.app, ChannelUpdate::Points { login, points: update, at });
}

/// Points were spent on `channel_id` (a redemption, a prediction bet): take
/// the new balance so the next poll does not misread the difference.
pub async fn points_spent(channel_id: &str, balance: i64) {
    let Some(inner) = SERVICE.get() else { return };
    let Some(login) = login_for_id(inner, channel_id).await else { return };
    let at = now_secs();
    let update = {
        let mut state = inner.state.write().await;
        let Some(s) = state.get_mut(&login) else { return };
        let Some(points) = s.points.as_mut().filter(|p| p.enabled) else { return };
        if balance < 0 || points.balance == Some(balance) {
            return;
        }
        points.balance = Some(balance);
        s.points_at = Some(at);
        s.points.clone()
    };
    emit(&inner.app, ChannelUpdate::Points { login, points: update, at });
}

/// The wallet's bits face for one channel: bits on here (public, cached), the
/// viewer's balance (read once per account), the gem for it.
async fn refresh_bits(inner: &Inner, login: &str) {
    let channel_id = match inner.watched.read().await.get(login) {
        Some(w) => w.channel_id.clone(),
        None => return,
    };
    let ch = match crate::services::bits::channel_bits(login).await {
        Ok(ch) => ch,
        Err(e) => {
            debug!("[ChannelState] bits for {login}: {e}");
            return;
        }
    };
    let mut face = ChannelBitsFace { enabled: ch.enabled, pick_min: ch.smallest_single(), ..Default::default() };
    if ch.enabled {
        if crate::services::irc_service::channel_cheermote_set(login).is_none() && !channel_id.is_empty() {
            crate::services::irc_service::IrcService::fetch_and_store_cheermotes(login.to_string(), channel_id).await;
        }
        if let Some(state) = inner.app.try_state::<AppState>() {
            face.balance = crate::services::bits::known_balance(&state.twitch_auth).await;
        }
        face.gem_url = crate::services::bits::still_gem(login, face.balance);
    }
    store_bits(inner, login, face).await;
}

/// Keep `face` for `login` (carrying its last gain) and emit it if it changed.
async fn store_bits(inner: &Inner, login: &str, mut face: ChannelBitsFace) {
    let at = now_secs();
    let changed = {
        let mut state = inner.state.write().await;
        let Some(s) = state.get_mut(login) else { return };
        if face.last_gain.is_none() {
            face.last_gain = s.bits.as_ref().and_then(|b| b.last_gain.clone());
        }
        let changed = s.bits.as_ref() != Some(&face);
        s.bits = Some(face.clone());
        s.bits_at = Some(at);
        changed
    };
    if changed {
        emit(&inner.app, ChannelUpdate::Bits { login: login.to_string(), bits: Some(face), at });
    }
}

/// The viewer's bits balance changed (a cheer's answer, a Get Bits purchase):
/// every watched channel with bits on shows the new number, and a rise
/// becomes that channel's "+N".
pub async fn bits_balance_changed(balance: i64, rise: Option<i64>) {
    let Some(inner) = SERVICE.get() else { return };
    let faces: Vec<(String, ChannelBitsFace)> = inner
        .state
        .read()
        .await
        .iter()
        .filter_map(|(login, s)| s.bits.clone().filter(|b| b.enabled).map(|b| (login.clone(), b)))
        .collect();
    for (login, mut face) in faces {
        face.balance = Some(balance);
        face.gem_url = crate::services::bits::still_gem(&login, face.balance);
        if let Some(r) = rise.filter(|r| *r > 0) {
            face.last_gain = Some(gain(r, None));
        }
        store_bits(inner, &login, face).await;
    }
}

/// The account changed: read every open channel's bits face again for the
/// new viewer.
pub async fn refresh_all_bits() {
    let Some(inner) = SERVICE.get() else { return };
    for login in fully_watched_logins(inner).await {
        refresh_bits(inner, &login).await;
    }
}

/// The channel's Twitch Charity fundraiser. `fresh` skips the short cache (the
/// Donate panel just closed). A failed read keeps what was held.
async fn refresh_charity(inner: &Inner, login: &str, fresh: bool) {
    if !inner.watched.read().await.contains_key(login) {
        return;
    }
    let charity = match crate::services::charity::channel_campaign(login, fresh).await {
        Ok(c) => c,
        Err(e) => {
            debug!("[ChannelState] charity for {login}: {e}");
            return;
        }
    };
    let at = now_secs();
    let changed = {
        let mut state = inner.state.write().await;
        let Some(s) = state.get_mut(login) else { return };
        let changed = s.charity_at.is_none() || s.charity != charity;
        s.charity = charity.clone();
        s.charity_at = Some(at);
        changed
    };
    if changed {
        emit(&inner.app, ChannelUpdate::Charity { login: login.to_string(), charity, at });
    }
}

/// The Donate panel for `login` closed: read its total again now, so a
/// donation just made shows without waiting for the next poll.
pub fn charity_panel_closed(login: &str) {
    let login = login.to_lowercase();
    tauri::async_runtime::spawn(async move {
        let Some(inner) = SERVICE.get() else { return };
        refresh_charity(inner, &login, true).await;
    });
}

async fn refresh_pinned(inner: &Inner, login: &str) {
    let channel_id = match inner.watched.read().await.get(login) {
        Some(w) => w.channel_id.clone(),
        None => return,
    };
    let seq = {
        let mut state = inner.state.write().await;
        let Some(s) = state.get_mut(login) else { return };
        s.pinned_seq += 1;
        s.pinned_seq
    };
    let pinned = match TwitchService::get_pinned_chat_messages(&channel_id).await {
        Ok(p) => p,
        Err(e) => {
            debug!("[ChannelState] pinned for {login}: {e}");
            return;
        }
    };
    let at = now_secs();
    let changed = {
        let mut state = inner.state.write().await;
        let Some(s) = state.get_mut(login) else { return };
        if s.pinned_seq != seq {
            // A newer fetch started while this one was in flight; its answer wins.
            return;
        }
        let changed = s.pinned != pinned;
        s.pinned = pinned.clone();
        s.pinned_at = Some(at);
        changed
    };
    if changed {
        emit(&inner.app, ChannelUpdate::Pinned { login: login.to_string(), pinned, at });
    }
}

/// What a pin action should leave on screen.
#[derive(Clone, Debug, PartialEq)]
pub enum PinChange {
    /// This chat message is now the pin.
    Pinned(String),
    /// This chat message (or, with `None`, whatever was pinned) is gone.
    Unpinned(Option<String>),
}

/// Waits between follow-up reads after a pin action, in milliseconds. Twitch
/// answers the Helix pin before its pinned-chat read reflects it, and a pin
/// that replaces another can take several seconds to show there. The checks
/// stop as soon as the read agrees with the action.
const PIN_SETTLE_STEPS_MS: [u64; 7] = [0, 700, 1300, 2000, 3000, 4000, 6000];

fn message_id_of(pin: &serde_json::Value) -> &str {
    pin.get("message_id").and_then(|v| v.as_str()).unwrap_or("")
}

/// Whether a pinned-chat read already shows `change`. A new pin must be the
/// one on top, since the banner shows the first entry.
fn pin_settled(pinned: &[serde_json::Value], change: &PinChange) -> bool {
    match change {
        PinChange::Pinned(id) => pinned.first().is_some_and(|p| message_id_of(p) == id),
        PinChange::Unpinned(Some(id)) => !pinned.iter().any(|p| message_id_of(p) == id),
        PinChange::Unpinned(None) => pinned.is_empty(),
    }
}

/// After a pin or unpin by this app, re-read the channel's pins until they
/// show the change (or the steps run out), so every window watching it updates
/// within a moment of Twitch reflecting the action instead of at the next poll.
pub fn settle_pin(channel_id: &str, change: PinChange) {
    let Some(inner) = SERVICE.get().cloned() else { return };
    let channel_id = channel_id.to_string();
    tauri::async_runtime::spawn(async move {
        for step in PIN_SETTLE_STEPS_MS {
            tokio::time::sleep(Duration::from_millis(step)).await;
            let logins: Vec<String> = inner
                .watched
                .read()
                .await
                .iter()
                .filter(|(_, w)| w.wants_all() && w.channel_id == channel_id)
                .map(|(login, _)| login.clone())
                .collect();
            if logins.is_empty() {
                return;
            }
            let mut settled = true;
            for login in &logins {
                refresh_pinned(&inner, login).await;
                let state = inner.state.read().await;
                if !state.get(login).is_some_and(|s| pin_settled(&s.pinned, &change)) {
                    settled = false;
                }
            }
            if settled {
                return;
            }
        }
        debug!("[ChannelState] pins for {channel_id} still do not show {change:?}");
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_poll_rise_needs_a_known_earlier_balance() {
        assert_eq!(poll_rise(Some(100), Some(110)), Some(10));
        assert_eq!(poll_rise(None, Some(110)), None);
        assert_eq!(poll_rise(Some(110), Some(100)), None);
        assert_eq!(poll_rise(Some(110), Some(110)), None);
        assert_eq!(poll_rise(Some(110), None), None);
    }

    #[test]
    fn known_reasons_are_worded_and_unknown_ones_stay_unnamed() {
        assert_eq!(gain_reason("WATCH").as_deref(), Some("for watching"));
        assert_eq!(gain_reason("claim").as_deref(), Some("from the bonus chest"));
        assert_eq!(gain_reason("WATCH_STREAK").as_deref(), Some("for your watch streak"));
        assert_eq!(gain_reason("PREDICTION_WIN").as_deref(), Some("from a prediction"));
        assert_eq!(gain_reason("unknown"), None);
    }

    #[test]
    fn every_gain_gets_a_new_number() {
        let a = gain(10, None);
        let b = gain(10, None);
        assert!(b.seq > a.seq);
        assert!(gain(50, Some("CLAIM")).chest);
        assert!(!gain(10, Some("WATCH")).chest);
    }
    use serde_json::json;

    #[test]
    fn a_closed_windows_watches_end_and_everyone_elses_stay() {
        let mut w = Watches::new();
        assert_eq!(add_watch(&mut w, "popout", "xqc", "1", false), (true, true));
        assert_eq!(add_watch(&mut w, "popout", "xqc", "1", false), (false, false));
        assert_eq!(add_watch(&mut w, INTERNAL, "xqc", "1", true), (false, false));
        add_watch(&mut w, "popout", "alone", "2", false);
        add_watch(&mut w, "main", "other", "3", false);

        let mut gone = drop_holder(&mut w, "popout");
        gone.sort();
        assert_eq!(gone, ["alone"], "it had two watches on xqc and one here, and no page to end them");
        assert!(!w["xqc"].wants_all(), "only the batched viewer poll goes on for the watch Rust keeps");
        assert!(w["other"].wants_all());

        // The same window's next page counts from nothing.
        assert_eq!(add_watch(&mut w, "popout", "xqc", "1", false), (false, true));
        assert!(!drop_watch(&mut w, "popout", "xqc", false));
        assert!(drop_watch(&mut w, INTERNAL, "xqc", true));
    }

    #[test]
    fn a_window_ends_only_its_own_watches() {
        let mut w = Watches::new();
        add_watch(&mut w, "main", "xqc", "1", false);
        assert!(!drop_watch(&mut w, "popout", "xqc", false), "a late end from a swept window takes nothing");
        assert!(w["xqc"].wants_all());
        assert!(drop_watch(&mut w, "main", "xqc", false));
        assert!(w.is_empty());
        assert!(!drop_watch(&mut w, "main", "xqc", false));
    }

    #[test]
    fn a_live_channel_reads_offline_only_after_two_misses() {
        assert_eq!(hold_live(true, false, 0), (true, 1), "one miss is held");
        assert_eq!(hold_live(true, false, 1), (false, 0), "the second miss goes offline");
        assert_eq!(hold_live(true, true, 1), (false, 0), "back in the answer resets");
        assert_eq!(hold_live(false, false, 0), (false, 0), "an offline channel stays offline");
        assert_eq!(hold_live(false, true, 0), (false, 0), "going live shows at once");
    }

    fn live_row() -> Live {
        Live {
            viewer_count: Some(3),
            started_at: Some("2026-10-20T18:00:03Z".into()),
            title: Some("back".into()),
            game_name: Some("Just Chatting".into()),
            tags: None,
        }
    }

    #[test]
    fn a_live_hint_writes_only_over_an_offline_reading() {
        let mut offline = ChannelState { answered: true, offline_misses: 1, ..Default::default() };
        assert!(apply_live_hint(&mut offline, &live_row(), 400, 100));
        assert!(offline.answered);
        assert_eq!(offline.viewer_count, Some(3));
        assert_eq!(offline.started_at.as_deref(), Some("2026-10-20T18:00:03Z"));
        assert_eq!(offline.live_hint_until, 400);
        assert_eq!(offline.offline_misses, 0);

        // Never answered yet (a channel watched again from nothing) counts too.
        let mut fresh = ChannelState::default();
        assert!(apply_live_hint(&mut fresh, &live_row(), 400, 100));
        assert!(fresh.answered);

        // The poll already shows it live: its own reading stays.
        let mut live = ChannelState { answered: true, viewer_count: Some(900), ..Default::default() };
        assert!(!apply_live_hint(&mut live, &live_row(), 400, 100));
        assert_eq!(live.viewer_count, Some(900));
        assert_eq!(live.live_hint_until, 0);
    }

    #[test]
    fn a_session_live_hint_holds_until_helix_lists_it() {
        assert!(held_by_hint(false, true, 400, 100), "Helix has not listed it yet");
        assert!(!held_by_hint(false, true, 400, 400), "the hint ran out");
        assert!(!held_by_hint(true, true, 400, 100), "Helix lists it: the poll answers");
        assert!(!held_by_hint(false, false, 400, 100), "nothing shown live, nothing held");
        assert!(!held_by_hint(false, true, 0, 100), "no hint");
    }

    #[test]
    fn a_channel_held_through_one_miss_keeps_its_group() {
        let watched: HashMap<String, String> = [("held", "1"), ("live", "2"), ("offline", "3"), ("unwatched", "4")]
            .into_iter()
            .map(|(login, id)| (login.to_string(), id.to_string()))
            .collect();
        let state: HashMap<String, ChannelState> = [
            // Left out of this poll's answer, still shown as live.
            ("held", ChannelState { viewer_count: Some(40), offline_misses: 1, answered: true, ..Default::default() }),
            ("live", ChannelState { viewer_count: Some(10), answered: true, ..Default::default() }),
            ("offline", ChannelState { answered: true, ..Default::default() }),
        ]
        .into_iter()
        .map(|(login, s)| (login.to_string(), s))
        .collect();
        let mut live = live_logins(&state, &watched);
        live.sort();
        assert_eq!(live, ["held", "live"]);
    }

    #[test]
    fn a_replacing_pin_settles_only_once_it_is_on_top() {
        let old = json!({"message_id": "old"});
        let new = json!({"message_id": "new"});
        let pinned = PinChange::Pinned("new".into());
        assert!(!pin_settled(&[old.clone()], &pinned), "the replaced pin is still shown");
        assert!(!pin_settled(&[old.clone(), new.clone()], &pinned), "the new pin is not on top");
        assert!(pin_settled(&[new.clone(), old.clone()], &pinned));
        assert!(!pin_settled(&[], &pinned));

        let unpin_new = PinChange::Unpinned(Some("new".into()));
        assert!(!pin_settled(&[new.clone()], &unpin_new));
        assert!(pin_settled(&[old.clone()], &unpin_new));
        assert!(pin_settled(&[], &unpin_new));

        let unpin_any = PinChange::Unpinned(None);
        assert!(!pin_settled(&[old], &unpin_any));
        assert!(pin_settled(&[], &unpin_any));
    }

    #[test]
    fn parses_community_shape() {
        let v = json!({"data": {"community": {"channel": {
            "self": {"communityPoints": {"balance": 1234, "availableClaim": {"id": "c1"}}},
            "communityPointsSettings": {"name": "Nooks", "image": {"url": "https://x/y.png"}}
        }}}});
        let p = parse_points(&v).unwrap();
        assert!(p.enabled);
        assert_eq!(p.balance, Some(1234));
        assert_eq!(p.name.as_deref(), Some("Nooks"));
        assert_eq!(p.icon_url.as_deref(), Some("https://x/y.png"));
        assert_eq!(p.available_claim_id.as_deref(), Some("c1"));
    }

    #[test]
    fn parses_user_shape_and_disabled() {
        let v = json!({"data": {"user": {"channel": {"self": {"communityPoints": null}}}}});
        let p = parse_points(&v).unwrap();
        assert!(!p.enabled);
        assert_eq!(p.balance, None);
        assert!(parse_points(&json!({"data": {}})).is_none());
    }

    #[test]
    fn a_live_edge_needs_a_first_answer_and_a_confirmed_poll_to_end() {
        // (was answered, was live, was confirmed, the answer before, live now, now)
        assert_eq!(live_edge(false, false, false, None, true, 100), None, "the first answer is no edge");
        assert_eq!(live_edge(false, true, true, None, false, 100), None);
        assert_eq!(live_edge(true, false, false, Some(70), true, 100), Some(true), "offline to live");
        assert_eq!(live_edge(true, true, true, Some(70), true, 100), None, "still live");
        assert_eq!(live_edge(true, false, false, Some(70), false, 100), None, "still offline");
        assert_eq!(live_edge(true, true, true, Some(70), false, 100), Some(false), "live to offline");
        assert_eq!(
            live_edge(true, true, false, Some(70), false, 100),
            None,
            "an unconfirmed hint gives no offline edge"
        );
        assert_eq!(
            live_edge(true, true, false, Some(70), true, 100),
            None,
            "a hint, then the poll that confirms it: the one edge was the hint's"
        );
    }

    #[test]
    fn an_offline_edge_needs_the_answer_before_it_within_two_polls() {
        assert_eq!(live_edge(true, true, true, Some(1_000), false, 1_135), Some(false), "135 s is two polls and slack");
        assert_eq!(live_edge(true, true, true, Some(1_000), false, 1_136), None, "after a longer silence it is no edge");
        assert_eq!(live_edge(true, true, true, None, false, 1_100), None, "no answer before, no edge");
        assert_eq!(live_edge(true, false, false, Some(0), true, 100_000), Some(true), "an online edge has no gap rule here (the engine's 10 minute rule judges it)");
    }

    #[test]
    fn both_writers_send_their_edges_and_the_hint_never_confirms() {
        // Source pin: the poll and the hint each call the hook; the hint's write does not set `live_confirmed`.
        let src = include_str!("channel_state.rs");
        assert!(src.matches("account_automations::on_live_edge(").count() >= 2);
        let hint = &src[src.find("fn apply_live_hint(").unwrap()..];
        let hint = &hint[..hint.find("\n}").unwrap()];
        assert!(!hint.contains("live_confirmed"), "only a poll confirms a broadcast");
        let poll = &src[src.find("async fn refresh_viewers(").unwrap()..];
        assert!(poll.contains("s.live_confirmed = now.viewer_count.is_some();"));
        // The two-miss hold runs first, so an offline edge arrives only after the second miss.
        assert!(poll.find("hold_live(").unwrap() < poll.find("live_edge(").unwrap());
    }

    fn polled_row(tags: Option<&[&str]>) -> TwitchStream {
        let mut row: TwitchStream = serde_json::from_value(json!({
            "id": "s", "user_id": "1", "user_name": "A", "user_login": "a", "title": "t",
            "viewer_count": 1, "game_name": "Art", "thumbnail_url": "", "started_at": "2026-11-23T10:00:00Z"
        }))
        .expect("a minimal stream row");
        row.tags = tags.map(|t| t.iter().map(|s| s.to_string()).collect());
        row
    }

    /// The source of one function: from its head to the first line that closes
    /// it at `indent`. CRLF is normalized (the Windows checkout is CRLF).
    fn body(src: &str, head: &str, indent: &str) -> String {
        let src = src.replace("\r\n", "\n");
        let start = src.find(head).unwrap_or_else(|| panic!("{head} not found"));
        let close = format!("\n{indent}}}\n");
        let end = src[start..].find(&close).unwrap_or_else(|| panic!("{head} never closes")) + start;
        src[start..end].to_string()
    }

    #[test]
    fn known_rows_by_source() {
        // Fails without known_rows: unknown and none stay one value, and public rows would read "known none".
        let mut helix = vec![polled_row(None), polled_row(Some(&["A"]))];
        known_rows(&mut helix, true);
        assert_eq!(helix[0].tags, Some(Vec::new()));
        assert_eq!(helix[1].tags, Some(vec!["A".to_string()]));
        let mut public = vec![polled_row(None)];
        known_rows(&mut public, false);
        assert_eq!(public[0].tags, None);
    }

    #[test]
    fn live_of_passes_tags_through() {
        // Fails without the `tags` copy in live_of: the poll would never see a tag edit.
        assert!(live_of(&polled_row(Some(&["A"]))).tags == Some(vec!["A".to_string()]));
        assert!(live_of(&polled_row(None)).tags.is_none());
    }

    #[test]
    fn a_live_hint_writes_tags_only_when_it_knows_them() {
        // Fails without the hint's write: a tagless hint wrote [] and blanked tagged streams for up to 5 minutes.
        let mut s = ChannelState { answered: true, tags: Some(vec!["Old".into()]), ..Default::default() };
        assert!(apply_live_hint(&mut s, &live_row(), 400, 100));
        assert_eq!(s.tags, None, "a hint that does not know the tags writes unknown, never []");
        let mut s = ChannelState { answered: true, ..Default::default() };
        let known = Live { tags: Some(vec!["X".into()]), ..live_row() };
        assert!(apply_live_hint(&mut s, &known, 400, 100));
        assert_eq!(s.tags, Some(vec!["X".to_string()]));
    }

    #[test]
    fn carry_tags_keeps_known_tags_through_a_public_poll() {
        // Fails without carry_tags: a public fallback poll blanks the chips for a minute.
        let prev = ChannelState {
            viewer_count: Some(3),
            started_at: Some("S1".into()),
            tags: Some(vec!["A".into()]),
            ..Default::default()
        };
        let mut same = Live { viewer_count: Some(4), started_at: Some("S1".into()), ..Default::default() };
        carry_tags(&prev, &mut same);
        assert!(same.tags == Some(vec!["A".to_string()]), "same broadcast carries");
        let mut new_broadcast = Live { viewer_count: Some(4), started_at: Some("S2".into()), ..Default::default() };
        carry_tags(&prev, &mut new_broadcast);
        assert!(new_broadcast.tags.is_none(), "a new broadcast starts unknown");
        let mut offline = Live::default();
        carry_tags(&prev, &mut offline);
        assert!(offline.tags.is_none(), "offline carries nothing");
        let mut known = Live { viewer_count: Some(4), started_at: Some("S1".into()), tags: Some(Vec::new()), ..Default::default() };
        carry_tags(&prev, &mut known);
        assert!(known.tags == Some(Vec::new()), "a poll that knows the tags wins");
    }

    #[test]
    fn live_before_and_store_live_round_trip() {
        // Fails without the helpers: a `before` built without tags differs every poll, or stale tags stay stored.
        let mut s = ChannelState::default();
        let live = Live { tags: Some(vec!["A".into()]), ..live_row() };
        store_live(&mut s, live.clone(), 77);
        assert!(live_before(&s) == live);
        assert_eq!(s.viewers_at, Some(77));
        assert_eq!(s.tags, Some(vec!["A".to_string()]));
        let retagged = Live { tags: Some(vec!["B".into()]), ..live.clone() };
        assert!(live_before(&s) != retagged, "a tag-only change is a change");
    }

    #[test]
    fn viewers_update_serializes_tags() {
        // Fails without the field: the `viewers` section has no tags.
        let update = ChannelUpdate::Viewers {
            login: "a".into(),
            viewer_count: Some(1),
            started_at: None,
            title: None,
            game_name: None,
            tags: Some(vec!["A".into()]),
            at: 5,
        };
        let v = serde_json::to_value(&update).unwrap();
        assert_eq!(v["section"], "viewers");
        assert_eq!(v["tags"], json!(["A"]));
        let unknown = ChannelUpdate::Viewers {
            login: "a".into(),
            viewer_count: Some(1),
            started_at: None,
            title: None,
            game_name: None,
            tags: None,
            at: 5,
        };
        let v = serde_json::to_value(&unknown).unwrap();
        assert!(v.get("tags").is_some_and(|t| t.is_null()), "unknown is sent as null");
        let state = ChannelState { tags: Some(Vec::new()), ..Default::default() };
        assert_eq!(serde_json::to_value(&state).unwrap()["tags"], json!([]));
    }

    #[test]
    fn the_poll_uses_the_tag_helpers_on_the_right_arms() {
        // Fails without the calls: a helper written but not called proves nothing; `true` on the public
        // arm would mark unknown tags as none.
        let poll = body(include_str!("channel_state.rs"), "async fn refresh_viewers(", "");
        let public_arm = poll.find("Err(e) => match TwitchService::get_live_public(").expect("the public arm");
        assert_eq!(poll.matches("known_rows(&mut streams, true)").count(), 1);
        assert!(poll.find("known_rows(&mut streams, true)").unwrap() < public_arm);
        assert_eq!(poll.matches("known_rows(&mut streams, false)").count(), 1);
        assert!(poll.find("known_rows(&mut streams, false)").unwrap() > public_arm);
        let shape = concat!(
            "Ok(mut streams) => {\n",
            "                known_rows(&mut streams, false);\n",
            "                crate::services::stream_tags::fill_public_tags(&mut streams).await;\n",
            "                streams\n",
            "            }\n",
            "            Err(public) => {\n",
            "                debug!(\"[ChannelState] viewers: {e}; public: {public}\");\n",
            "                return;\n",
        );
        assert!(poll.contains(shape), "the public arm reads tags after liveness and its failure path is unchanged");
        for helper in ["carry_tags(s, &mut now);", "let before = live_before(s);", "store_live(s, now, at);", "s.live_confirmed = now.viewer_count.is_some();"] {
            assert!(poll.contains(helper), "refresh_viewers lacks {helper}");
        }
        assert!(poll.find("s.live_confirmed = now.viewer_count.is_some();").unwrap() < poll.find("store_live(s, now, at);").unwrap());
        let publish = body(include_str!("channel_state.rs"), "fn publish_viewers(", "");
        assert!(publish.contains("tags: l.tags,"), "the event carries the live section's tags");
    }
}
