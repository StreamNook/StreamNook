//! The stream open in the main window, as a session Rust owns.
//!
//! What used to run inside the frontend's `startStream` and
//! `handleStreamOffline`, on webview timers that throttle when the window is
//! hidden: the EventSub subscription for the watched channel, the hype-train
//! poll, Discord presence, raid redirects, the offline confirmation and the
//! choice of what to switch to, and the live check standing in for
//! `stream.offline` on other platforms. The watched channel's hype train is
//! shown through services/hype_train_watch.rs, like every other surface's. The frontend keeps the player and the
//! chat panes; it tells Rust what it is watching and acts on what Rust decides.
//!
//! Events (all scoped to the current session):
//! - `watch-session://redirect`      a raid to follow, with the target row
//! - `watch-session://offline`       the watched stream looks offline; the view
//!                                   asks `watch_session_resolve_offline`
//! - `watch-session://went-live`     an offline room's channel went live and
//!                                   is playable: `{ stream }`
//!
//! An offline room (`WatchTarget::offline`) is a session too: the view shows a
//! channel's chat while it is not streaming, and the session waits for it to
//! go live, through EventSub `stream.online` when signed in and the batched
//! `channel_state` viewer poll always (which also covers signed-out viewers).
//!
//! The watch EventSub socket (services/eventsub_service.rs) is aimed only from
//! here: at MultiNook's focused Twitch tile while the grid is open
//! (`set_grid_focus`), else at the watched Twitch channel.
//! - `watch-session://stream-update` fresh title / category / viewers
//! - `watch-session://resolving`     an offline confirmation started / ended
//! - `watch-session://reconnecting`  a dropped streamer is being waited out:
//!                                   `{ login, waiting }`
//! - `watch-session://reload`        the same stream came back under a fresh
//!                                   manifest; reload it in place: `{ login }`

use crate::commands::eventsub::EventSubServiceState;
use crate::models::settings::{AppState, AutoSwitchMode};
use crate::models::stream::TwitchStream;
use crate::services::eventsub_service::{ChannelUpdateEvent, RaidEvent, StreamOnlineEvent};
use crate::services::hype_train_watch;
use crate::services::i18n::t_args;
use crate::services::twitch_service::TwitchService;
use crate::services::unified_discover::DiscoverRow;
use serde::{Deserialize, Serialize};
use serde_json::json;
use sn_i18n::FluentValue;
use std::collections::HashSet;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Mutex;
use std::time::Duration;
use crate::rt::AppHandle;
use tauri::{Emitter, Manager};

pub const REDIRECT_EVENT: &str = "watch-session://redirect";
pub const OFFLINE_EVENT: &str = "watch-session://offline";
pub const QUEUE_ADVANCE_EVENT: &str = "watch-session://queue-advance";
pub const WENT_LIVE_EVENT: &str = "watch-session://went-live";
pub const STREAM_UPDATE_EVENT: &str = "watch-session://stream-update";
pub const RESOLVING_EVENT: &str = "watch-session://resolving";
pub const RECONNECTING_EVENT: &str = "watch-session://reconnecting";
pub const RELOAD_EVENT: &str = "watch-session://reload";
/// An offline room's "N waiting": `{ login, count }`, about once a minute.
pub const WAITING_EVENT: &str = "watch-session://waiting";
const WAITING_POLL: Duration = Duration::from_secs(60);

/// Helix keeps listing a dead stream for a while after `stream.offline`, so a
/// fast double-check reads "still online" for a genuinely ended stream. Poll
/// for up to ~35 s: offline twice in a row confirms; still live when the window
/// closes means an encoder blip the streamer recovered from.
const VERIFY_ATTEMPTS: usize = 8;
const VERIFY_INTERVAL: Duration = Duration::from_secs(5);
const VERIFY_CONSECUTIVE_OFFLINE: usize = 2;
/// A raid redirect wins over an auto-switch triggered just after it.
const RAID_COOLDOWN_MS: i64 = 15_000;
/// The same raid announced twice (PubSub and `channel.raid` both carrying it
/// for a moment as the watch socket gets its slot back) is followed once.
const RAID_REPEAT_MS: i64 = 120_000;
const SWITCH_CANDIDATES: u32 = 10;

/// Stands in for `stream.offline` on platforms without EventSub.
const PROVIDER_POLL: Duration = Duration::from_secs(60);
/// Two misses in a row, so one flaky answer cannot eject the viewer.
const PROVIDER_OFFLINE_STRIKES: u32 = 2;
/// How long a YouTube broadcast that is held open (the streamer dropped) is
/// waited out before the viewer is told it did not come back, and how often it
/// is re-read meanwhile. youtube.com waits as long as the broadcast stays open;
/// this only bounds a broadcast YouTube never closes.
const RECONNECT_WAIT: Duration = Duration::from_secs(10 * 60);
const RECONNECT_POLL: Duration = Duration::from_secs(10);

/// What the view is watching, as it knows it at start.
#[derive(Debug, Clone, Deserialize)]
pub struct WatchTarget {
    /// "twitch", "kick", "youtube", "tiktok".
    pub provider: String,
    pub login: String,
    #[serde(default)]
    pub user_id: String,
    #[serde(default)]
    pub user_name: String,
    #[serde(default)]
    pub title: String,
    #[serde(default)]
    pub game_id: Option<String>,
    #[serde(default)]
    pub game_name: String,
    /// RFC 3339 start of the broadcast, empty when unknown.
    #[serde(default)]
    pub started_at: String,
    /// Whether a Twitch account is signed in (EventSub needs one).
    #[serde(default)]
    pub authenticated: bool,
    /// An offline room: the channel is not streaming and the view shows its
    /// chat. The session waits for it to go live instead of for it to end.
    #[serde(default)]
    pub offline: bool,
    /// The channel's avatar, when the row that started the session had one.
    #[serde(default)]
    pub avatar_url: String,
    /// The platform's own picture of the category (Kick ships one per row).
    #[serde(default)]
    pub category_art: String,
}

struct Session {
    seq: u64,
    target: WatchTarget,
    tasks: Vec<tauri::async_runtime::JoinHandle<()>>,
    last_raid_ms: i64,
    /// The last raid followed: its target id and when.
    last_raid_to: Option<(String, i64)>,
    resolving: bool,
    /// An offline room already announced its channel going live.
    live_sent: bool,
    category_advancing: bool,
    /// `Some(true)` = offline `channel_state::watch(..., true)` registered;
    /// `Some(false)` = full live `channel_state::watch(..., false)` registered.
    watching_channel_state: Option<bool>,
    watching_hype_train: bool,
}

/// How long an offline room waits for a channel that announced `stream.online`
/// to be listed live (and so playable): Twitch can announce before the stream
/// is watchable, and starting it then fails into chat-only.
const LIVE_CONFIRM_ATTEMPTS: usize = 8;
const LIVE_CONFIRM_INTERVAL: Duration = Duration::from_secs(4);

static SESSION: Mutex<Option<Session>> = Mutex::new(None);
static SEQ: AtomicU64 = AtomicU64::new(0);

fn now_ms() -> i64 {
    chrono::Utc::now().timestamp_millis()
}

fn with_session<R>(f: impl FnOnce(&mut Option<Session>) -> R) -> R {
    let mut guard = SESSION.lock().unwrap_or_else(|e| e.into_inner());
    f(&mut guard)
}

/// The watched Twitch channel and its broadcast start, if a Twitch stream plays.
pub fn current_twitch_watch() -> Option<(String, String)> {
    with_session(|s| {
        s.as_ref()
            .filter(|s| s.target.provider == "twitch" && !s.target.offline)
            .map(|s| (s.target.login.to_lowercase(), s.target.started_at.clone()))
    })
}

/// What the main window is watching, if anything. An offline room plays
/// nothing, so it is not a target.
pub fn current_target() -> Option<WatchTarget> {
    with_session(|s| s.as_ref().filter(|s| !s.target.offline).map(|s| s.target.clone()))
}

/// The earning channel is the solo stream on screen with no MultiNook grid
/// over it: the only case the drops stall auto-switch acts on (it switches
/// the solo stream).
pub fn solo_earning(channel_id: &str) -> bool {
    if with_grid(|g| g.is_some()) {
        return false;
    }
    with_session(|s| {
        s.as_ref().is_some_and(|s| {
            s.target.provider == "twitch"
                && !s.target.offline
                && !s.target.user_id.is_empty()
                && s.target.user_id == channel_id
        })
    })
}

/// MultiNook's grid is open.
pub fn grid_open() -> bool {
    with_grid(|g| g.is_some())
}

/// The Twitch broadcaster id of the session (live or an offline room), if any.
pub fn twitch_channel_id() -> Option<String> {
    with_session(|s| {
        s.as_ref()
            .filter(|s| s.target.provider == "twitch" && !s.target.user_id.is_empty())
            .map(|s| s.target.user_id.clone())
    })
}

/// The channel whose offline room is open, if one is.
pub fn offline_room_login() -> Option<String> {
    with_session(|s| s.as_ref().filter(|s| s.target.offline).map(|s| s.target.login.to_lowercase()))
}

/// The session's target, when `seq` is still the current session.
fn current(seq: u64) -> Option<WatchTarget> {
    with_session(|s| s.as_ref().filter(|s| s.seq == seq).map(|s| s.target.clone()))
}

fn is_current_broadcaster(broadcaster_id: &str, login: &str) -> Option<u64> {
    with_session(|s| {
        s.as_ref()
            .filter(|s| {
                s.target.provider == "twitch"
                    && ((!broadcaster_id.is_empty() && s.target.user_id == broadcaster_id)
                        || s.target.login.eq_ignore_ascii_case(login))
            })
            .map(|s| s.seq)
    })
}

#[cfg_attr(not(all(desktop, not(test))), allow(dead_code))]
fn watch_url(target: &WatchTarget) -> String {
    if target.provider == "twitch" {
        format!("https://twitch.tv/{}", target.login)
    } else {
        crate::services::providers::watch_urls::watch_url(&target.provider, &target.login)
    }
}

/// What Discord presence shows for this target.
#[cfg(all(desktop, not(test)))]
fn presence_scene(target: &WatchTarget) -> crate::services::discord_presence::Scene {
    use crate::services::discord_presence::{Scene, SceneKind};
    Scene {
        kind: if target.offline { SceneKind::Offline } else { SceneKind::Live },
        provider: target.provider.clone(),
        login: target.login.clone(),
        user_id: target.user_id.clone(),
        name: target.user_name.clone(),
        title: target.title.clone(),
        category: target.game_name.clone(),
        category_art: target.category_art.clone(),
        avatar_url: target.avatar_url.clone(),
        started_at: chrono::DateTime::parse_from_rfc3339(&target.started_at).ok().map(|d| d.timestamp()),
        url: watch_url(target),
    }
}

/// Discord presence follows the session: called inside the session's own
/// lock, so the two always agree. The phones have no Discord client, and unit
/// tests leave the shared presence state to its own tests.
fn presence(target: Option<&WatchTarget>) {
    #[cfg(all(desktop, not(test)))]
    crate::services::discord_presence::set_solo(target.map(presence_scene));
    #[cfg(not(all(desktop, not(test))))]
    let _ = target;
}

// ---- Lifecycle ----------------------------------------------------------------

/// Begin (or replace) the session for what the main window now plays.
pub async fn start(app: AppHandle, target: WatchTarget) {
    // Whatever opened this session (an offline room, a provider stream) wins
    // over a Twitch start still resolving.
    crate::services::watch_start::supersede();
    begin(app, target, None).await;
}

/// `start` for the watch start holding `ticket`, only while it is still the
/// latest. The ticket is claimed (checked and superseded in one step) under
/// the session's own lock, so neither a newer start nor a stop that came
/// during this start's awaits is ever overtaken by it. False, touching
/// nothing, when it lost.
pub async fn start_current(app: AppHandle, target: WatchTarget, ticket: u64) -> bool {
    begin(app, target, Some(ticket)).await
}

async fn begin(app: AppHandle, target: WatchTarget, ticket: Option<u64>) -> bool {
    let seq = SEQ.fetch_add(1, Ordering::AcqRel) + 1;
    let taken = with_session(|s| {
        if ticket.is_some_and(|t| !crate::services::watch_start::claim(t)) {
            return None;
        }
        // A raid's cooldown outlives the raided session: the channel just left
        // still reports offline, and that must not auto-switch away from the
        // raid target.
        let last_raid_ms = s.as_ref().map(|p| p.last_raid_ms).unwrap_or(0);
        let last_raid_to = s.as_ref().and_then(|p| p.last_raid_to.clone());
        presence(Some(&target));
        Some(s.replace(Session {
            seq,
            target: target.clone(),
            tasks: Vec::new(),
            last_raid_ms,
            last_raid_to,
            resolving: false,
            live_sent: false,
            category_advancing: false,
            watching_channel_state: None,
            watching_hype_train: false,
        }))
    });
    let Some(previous) = taken else { return false };
    if let Some(prev) = previous {
        release(prev);
    }
    if !target.offline {
        if let Some(state) = app.try_state::<AppState>() {
            let uid = (!target.user_id.is_empty()).then_some(target.user_id.as_str());
            crate::services::stream_queue::consume_if_queued(
                &app,
                &state,
                &target.provider,
                &target.login,
                uid,
            );
        }
    }
    // Drops progress follows the channel being earned on, in its game.
    if target.provider == "twitch" && !target.offline && !target.user_id.is_empty() {
        // The row may be minutes old: it seeds the game only while nothing
        // fresher is known, never beating stream info already asked for.
        crate::services::watch_drops::seed_game(
            &target.user_id,
            target.game_id.as_deref().unwrap_or(""),
            &target.game_name,
        );
    }
    crate::services::watch_drops::poke();
    // StreamNook watch time counts a live channel on screen; an offline room
    // shows chat only, so it clears the main source instead.
    crate::services::watch_minutes::set_source(
        crate::services::watch_minutes::MAIN,
        (!target.offline).then(|| crate::services::watch_minutes::WatchedChannel {
            platform: target.provider.clone(),
            channel_id: target.user_id.clone(),
            login: target.login.clone(),
            name: if target.user_name.is_empty() { target.login.clone() } else { target.user_name.clone() },
        }),
    );
    // While a Cast session is up, the TV follows what the view switched to.
    // An offline room plays nothing, so the TV keeps what it has.
    #[cfg(target_os = "android")]
    if !target.offline {
        crate::services::cast_session::on_watch_target(&app, &target);
    }

    // A stream on screen counts once toward the member's streams watched, and
    // a Twitch one is checked against StreamNook's watch rewards.
    if !target.offline {
        crate::services::member_stats::stream_started(&format!("{}:{}", target.provider, target.login.to_lowercase()));
        if target.provider == "twitch" {
            crate::services::member_rewards::watching_changed();
        }
    }

    // This channel's EventSub, unless MultiNook's focused tile holds the
    // socket. A Twitch subscription must not keep firing over a Kick stream.
    aim_watch_socket(&app).await;
    refresh_raid_fallback(&app);

    let mut tasks = Vec::new();
    let mut watched_channel_state: Option<bool> = None;
    let mut watched_hype_train = false;

    // If a newer start() or stop() superseded this session during
    // aim_watch_socket().await, skip registering channel_state / hype_train
    // watches so we never leak INTERNAL refcounts (SN-588).
    let still_current = with_session(|s| s.as_ref().is_some_and(|s| s.seq == seq));
    if !still_current {
        return false;
    }

    if target.provider == "twitch" {
        if target.offline {
            // The batched viewer poll notices the go-live too, signed in or
            // not; a channel that is also docked costs no extra request.
            if !target.user_id.is_empty() {
                let known = crate::services::channel_state::watch(&target.login, &target.user_id, true).await;
                watched_channel_state = Some(true);
                // Another surface already watches it and knows it is live: no
                // edge will come, so look now.
                if known.started_at.is_some() {
                    let (app, target) = (app.clone(), target.clone());
                    tauri::async_runtime::spawn(async move {
                        if let Some(row) = live_row(&target).await {
                            announce_live(&app, seq, row);
                        }
                    });
                }
            }
            tasks.push(tauri::async_runtime::spawn(poll_waiting(app.clone(), seq)));
        } else {
            // Keep the live watched channel under full channel_state polling so
            // the 60s points/chest fallback stays active even when chat input is
            // unmounted (Android PiP, mini player, fullscreen landscape, audio) (SN-588).
            if !target.user_id.is_empty() {
                let _ = crate::services::channel_state::watch(&target.login, &target.user_id, false).await;
                watched_channel_state = Some(false);
            }
            hype_train_watch::watch(
                &app,
                hype_train_watch::INTERNAL_OWNER,
                &target.login,
                Some(target.user_id.clone()),
                &target.user_name,
            );
            watched_hype_train = true;
        }
    } else if !target.offline {
        // Offline rooms are Twitch-only.
        tasks.push(tauri::async_runtime::spawn(poll_provider_live(app.clone(), seq)));
        if target.provider == "youtube" {
            tasks.push(tauri::async_runtime::spawn(watch_youtube_broadcast(app.clone(), seq)));
        }
    }

    let orphaned = with_session(|s| match s.as_mut().filter(|s| s.seq == seq) {
        Some(session) => {
            session.tasks = tasks;
            session.watching_channel_state = watched_channel_state;
            session.watching_hype_train = watched_hype_train;
            None
        }
        None => Some(tasks),
    });
    // A newer start won while this one was connecting: abort its tasks and
    // undo any channel_state / hype_train watches registered above so refcounts
    // never leak.
    if let Some(orphan_tasks) = orphaned {
        for task in orphan_tasks {
            task.abort();
        }
        if watched_hype_train {
            hype_train_watch::unwatch(hype_train_watch::INTERNAL_OWNER, &target.login);
        }
        if let Some(offline) = watched_channel_state {
            let login = target.login;
            tauri::async_runtime::spawn(async move {
                crate::services::channel_state::unwatch(&login, offline).await;
            });
        }
    }
    true
}

/// End the session. `preserve_backend` hands the channel to MultiNook: the
/// watch socket stays on it until the grid declares its focus
/// (`set_grid_focus`), and the grid declares its own presence.
pub async fn stop(app: AppHandle, preserve_backend: bool) {
    crate::services::watch_start::supersede();
    let previous = with_session(|s| {
        presence(None);
        s.take()
    });
    crate::services::watch_minutes::set_source(crate::services::watch_minutes::MAIN, None);
    crate::services::watch_drops::poke();
    let Some(prev) = previous else { return };
    release(prev);
    if preserve_backend {
        return;
    }
    // Down, unless MultiNook's focused tile holds the socket.
    aim_watch_socket(&app).await;
    refresh_raid_fallback(&app);
}

/// End the session without superseding a start in flight. The chat-only room
/// a failed switch opens calls this after its own ticket check; `still_current`
/// (that ticket) is read inside the session lock, so a session a newer start
/// put in place is never the one taken.
pub async fn end_session(app: AppHandle, still_current: impl Fn() -> bool) {
    let Some(prev) = take_if(still_current) else { return };
    crate::services::watch_minutes::set_source(crate::services::watch_minutes::MAIN, None);
    release(prev);
    aim_watch_socket(&app).await;
    refresh_raid_fallback(&app);
}

/// The session, taken only while `still_current` holds, read inside the lock.
fn take_if(still_current: impl Fn() -> bool) -> Option<Session> {
    let taken = with_session(|s| {
        if !still_current() {
            return None;
        }
        presence(None);
        s.take()
    });
    if taken.is_some() {
        crate::services::watch_drops::poke();
    }
    taken
}

/// Stop what a finished session was running.
fn release(session: Session) {
    for task in session.tasks {
        task.abort();
    }
    if session.target.provider != "twitch" {
        return;
    }
    if session.watching_hype_train {
        hype_train_watch::unwatch(hype_train_watch::INTERNAL_OWNER, &session.target.login);
    }
    if let Some(offline) = session.watching_channel_state {
        let login = session.target.login;
        tauri::async_runtime::spawn(async move {
            crate::services::channel_state::unwatch(&login, offline).await;
        });
    }
}

// ---- The watch socket and MultiNook's focus ----------------------------------------

/// The MultiNook tile whose chat the grid shows, as the grid declares it.
#[derive(Debug, Clone, Deserialize)]
pub struct GridFocus {
    /// "twitch", "kick", "youtube", "tiktok".
    pub provider: String,
    pub login: String,
    /// Empty while the tile's channel id is not known yet.
    #[serde(default)]
    pub user_id: String,
}

/// A MultiNook tile declared by the grid (in visual grid order), used to pick
/// the second channel-points presence slot alongside the focused tile.
#[derive(Debug, Clone, Deserialize, PartialEq, Eq)]
pub struct GridTile {
    pub slot_id: String,
    #[serde(default = "default_twitch_provider")]
    pub provider: String,
    pub login: String,
    #[serde(default)]
    pub user_id: String,
    #[serde(default)]
    pub minimized: bool,
}

fn default_twitch_provider() -> String {
    "twitch".to_string()
}

/// A Twitch channel the grid's focus settled on.
#[derive(Debug, Clone, PartialEq)]
struct FocusedChannel {
    id: String,
    login: String,
}

/// MultiNook while it is open. `twitch` is the last Twitch tile the focus
/// settled on: a Kick, YouTube or TikTok tile has no Twitch events, so
/// focusing one leaves the socket, drops and the predictions set where they
/// were. `previous_twitch` remembers the prior focused Twitch tile so slot 2
/// (channel points only) prefers it when 3+ tiles are open.
#[derive(Default)]
struct Grid {
    twitch: Option<FocusedChannel>,
    previous_twitch: Option<FocusedChannel>,
    tiles: Vec<GridTile>,
    secondary: Option<FocusedChannel>,
}

static GRID: Mutex<Option<Grid>> = Mutex::new(None);
/// Bumped by every Twitch focus and by the grid closing, so a focus still
/// settling gives way to a newer one.
static GRID_SEQ: AtomicU64 = AtomicU64::new(0);
/// Bumped by every secondary-slot reconciliation, so an older async id lookup
/// never overwrites a newer grid or play-state change.
static SECONDARY_SEQ: AtomicU64 = AtomicU64::new(0);
/// MultiNook `slot_id`s whose `<video>` is currently playing (from
/// `earning_gate`). Kept separate from `GRID` so tiles that start playing
/// before the grid focus settles are never missed.
#[cfg(any(desktop, test))]
static PLAYING_TILES: Mutex<Option<HashSet<String>>> = Mutex::new(None);
/// Clicking through tiles moves the focus several times a second; the socket
/// follows the tile it settles on.
const GRID_SETTLE: Duration = Duration::from_millis(250);

/// Every aim runs under this lock, so a session start and a grid focus never
/// replace each other's connection halfway through its subscribes.
static SOCKET_AIM: tokio::sync::Mutex<()> = tokio::sync::Mutex::const_new(());

fn with_grid<R>(f: impl FnOnce(&mut Option<Grid>) -> R) -> R {
    let mut guard = GRID.lock().unwrap_or_else(|e| e.into_inner());
    f(&mut guard)
}

#[cfg(any(desktop, test))]
fn with_playing_tiles<R>(f: impl FnOnce(&mut HashSet<String>) -> R) -> R {
    let mut guard = PLAYING_TILES.lock().unwrap_or_else(|e| e.into_inner());
    f(guard.get_or_insert_with(HashSet::new))
}

#[cfg(any(desktop, test))]
fn tile_matches_channel(tile: &GridTile, channel: &FocusedChannel) -> bool {
    if !tile.user_id.is_empty() && !channel.id.is_empty() {
        return tile.user_id == channel.id;
    }
    !tile.login.is_empty() && tile.login.eq_ignore_ascii_case(&channel.login)
}

/// Pure: pick MultiNook's second channel-points tile.
///
/// Eligible tiles are playing Twitch tiles whose channel differs from
/// `primary`. Selection order:
/// 1. `previous` focused tile if visible and playing
/// 2. first other visible playing tile in grid order
/// 3. `previous` focused tile if docked (`minimized`) and playing
/// 4. first docked playing tile in grid order
#[cfg(any(desktop, test))]
fn pick_secondary_tile(
    primary: Option<&FocusedChannel>,
    previous: Option<&FocusedChannel>,
    tiles: &[GridTile],
    playing: &HashSet<String>,
) -> Option<GridTile> {
    let primary = primary?;
    let mut visible: Vec<&GridTile> = Vec::new();
    let mut docked: Vec<&GridTile> = Vec::new();
    for tile in tiles {
        if !tile.provider.eq_ignore_ascii_case("twitch") || tile.login.trim().is_empty() {
            continue;
        }
        if !playing.contains(&tile.slot_id) {
            continue;
        }
        if tile_matches_channel(tile, primary) {
            continue;
        }
        if tile.minimized {
            docked.push(tile);
        } else {
            visible.push(tile);
        }
    }
    if let Some(prev) = previous {
        if let Some(hit) = visible.iter().find(|t| tile_matches_channel(t, prev)) {
            return Some((*hit).clone());
        }
    }
    if let Some(first) = visible.first() {
        return Some((*first).clone());
    }
    if let Some(prev) = previous {
        if let Some(hit) = docked.iter().find(|t| tile_matches_channel(t, prev)) {
            return Some((*hit).clone());
        }
    }
    docked.first().map(|t| (*t).clone())
}

/// A MultiNook tile's player started or stopped playing (`earning_gate`).
#[cfg(desktop)]
pub fn set_tile_playing(app: &AppHandle, slot_id: &str, playing: bool) {
    let changed = with_playing_tiles(|set| {
        if playing {
            set.insert(slot_id.to_string())
        } else {
            set.remove(slot_id)
        }
    });
    if changed {
        sync_grid_secondary(app);
    }
}

/// A MultiNook tile stopped (`stop_multi_nook`).
#[cfg(desktop)]
pub fn remove_playing_tile(app: &AppHandle, slot_id: &str) {
    let removed = with_playing_tiles(|set| set.remove(slot_id));
    if removed {
        sync_grid_secondary(app);
    }
}

/// Every MultiNook tile stopped (`stop_all_multi_nooks`, promotion, close).
#[cfg(desktop)]
pub fn clear_playing_tiles() {
    with_playing_tiles(|set| set.clear());
}

/// Reconcile MultiNook's second channel-points slot (`watch_heartbeat` +
/// `background_service` watched socket) with the current grid and play state.
#[cfg(desktop)]
pub fn sync_grid_secondary(app: &AppHandle) {
    let candidate = with_grid(|g| {
        let grid = g.as_ref()?;
        with_playing_tiles(|playing| {
            pick_secondary_tile(
                grid.twitch.as_ref(),
                grid.previous_twitch.as_ref(),
                &grid.tiles,
                playing,
            )
        })
    });
    let seq = SECONDARY_SEQ.fetch_add(1, Ordering::AcqRel) + 1;
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        let resolved = match candidate {
            Some(tile) => {
                let login = tile.login.trim().to_lowercase();
                let id = match tile.user_id.trim() {
                    "" => TwitchService::get_user_by_login(&login).await.ok().map(|u| u.id),
                    id => Some(id.to_string()),
                };
                id.filter(|id| !id.is_empty())
                    .map(|id| FocusedChannel { id, login })
            }
            None => None,
        };
        let _aim = crate::services::watch_start::earning_aim().await;
        if SECONDARY_SEQ.load(Ordering::Acquire) != seq {
            return;
        }
        if !crate::services::window_visibility::window_open(&app, "main") {
            return;
        }
        let next = with_grid(|g| {
            let Some(grid) = g.as_mut() else {
                return None;
            };
            let desired = resolved.filter(|chan| grid.twitch.as_ref() != Some(chan));
            if grid.secondary == desired {
                return None;
            }
            grid.secondary = desired.clone();
            Some(desired)
        });
        let Some(next) = next else { return };
        let state = app.state::<AppState>();
        match next {
            Some(chan) => {
                state
                    .watch_heartbeat
                    .set_secondary_target(chan.id.clone(), chan.login.clone())
                    .await;
                state
                    .background_service
                    .lock()
                    .await
                    .set_secondary_watched_channel(Some((chan.id, chan.login)))
                    .await;
            }
            None => {
                state.watch_heartbeat.clear_secondary_target().await;
                state
                    .background_service
                    .lock()
                    .await
                    .set_secondary_watched_channel(None)
                    .await;
            }
        }
    });
}

/// The grid is gone: the sequence moves on (a focus still settling gives way)
/// and the state clears. Returns the new sequence number.
fn clear_grid_in(grid: &mut Option<Grid>, seq: &AtomicU64) -> u64 {
    let next = seq.fetch_add(1, Ordering::AcqRel) + 1;
    *grid = None;
    next
}

fn clear_grid() -> u64 {
    SECONDARY_SEQ.fetch_add(1, Ordering::AcqRel);
    with_grid(|g| clear_grid_in(g, &GRID_SEQ))
}

/// The main window is gone, and with it the grid: its state clears and the
/// sockets that followed its focus re-aim at what is left. It never moves
/// earning (`earning_after_grid`) and never declares a focus (`set_grid_focus`):
/// the main teardown clears earning itself, under the earning lock.
#[cfg(desktop)]
pub async fn close_grid_now(app: &AppHandle) {
    clear_playing_tiles();
    clear_grid();
    crate::services::watch_drops::poke();
    aim_watch_socket(app).await;
    refresh_raid_fallback(app);
}

/// Whose broadcaster the watch socket follows.
#[derive(Debug, PartialEq)]
enum SocketTarget {
    /// MultiNook's focused Twitch tile.
    Grid(String),
    /// The watched Twitch channel (an offline room too: it waits on
    /// `stream.online`).
    Session(String),
}

/// The grid's focused Twitch tile wins while the grid is open: it is what is
/// on screen, over any solo stream kept behind the grid. EventSub needs a
/// signed-in user either way.
fn socket_target(grid_focus: Option<&str>, signed_in: bool, session: Option<&WatchTarget>) -> Option<SocketTarget> {
    if let Some(id) = grid_focus {
        return signed_in.then(|| SocketTarget::Grid(id.to_string()));
    }
    session
        .filter(|t| t.provider == "twitch" && t.authenticated && !t.user_id.is_empty())
        .map(|t| SocketTarget::Session(t.user_id.clone()))
}

/// Point the watch socket at what it should follow now. A socket that already
/// follows the right broadcaster is left alone, connected or waiting out a
/// reconnect: it keeps its subscriptions and heals itself. One that stopped
/// (a sign-out ends it) no longer counts as following anything.
async fn aim_watch_socket(app: &AppHandle) {
    let _serial = SOCKET_AIM.lock().await;
    let grid_focus = with_grid(|g| g.as_ref().and_then(|g| g.twitch.as_ref()).map(|c| c.id.clone()));
    let signed_in = grid_focus.is_some() && TwitchService::get_token().await.is_ok();
    let session = with_session(|s| s.as_ref().map(|s| s.target.clone()));
    let target = socket_target(grid_focus.as_deref(), signed_in, session.as_ref());
    let (wanted, from) = match target {
        Some(SocketTarget::Grid(id)) => (Some(id), "MultiNook's focused tile"),
        Some(SocketTarget::Session(id)) => (Some(id), "the watched channel"),
        None => (None, ""),
    };
    let eventsub = app.state::<EventSubServiceState>().0.clone();
    let service = eventsub.read().await;
    if service.following().await == wanted {
        return;
    }
    match wanted {
        Some(id) => {
            log::info!("[WatchSession] watch socket follows {from} ({id})");
            if let Err(e) = service.connect_and_listen(id, app.clone()).await {
                log::warn!("[WatchSession] EventSub could not connect: {e}");
            }
        }
        None => {
            log::info!("[WatchSession] watch socket closed: nothing to follow");
            service.disconnect().await;
        }
    }
}

/// Record a Twitch focus that settled. `Some(moved)` while the grid is open,
/// `None` once it has closed. When focus moves to a new channel, the prior one
/// becomes `previous_twitch` so MultiNook's second points slot prefers it.
fn settle_focus(grid: &mut Option<Grid>, channel: FocusedChannel) -> Option<bool> {
    let grid = grid.as_mut()?;
    let moved = grid.twitch.as_ref() != Some(&channel);
    if moved {
        if let Some(prev) = grid.twitch.take() {
            grid.previous_twitch = Some(prev);
        }
        grid.twitch = Some(channel);
    }
    Some(moved)
}

/// MultiNook's chat moved to `focus` (with the grid's current ordered Twitch
/// tiles), or the grid closed or emptied (`None`). The watch EventSub socket,
/// drops monitoring and the predictions set follow the grid's focused Twitch
/// tile, while a second playing Twitch tile receives channel-points presence;
/// closing hands everything back to the watched stream, or takes it down. Only
/// the main window's grid declares a focus: a popout is a chat-only window,
/// not a viewing context, and must not pull the socket off the stream on
/// screen.
pub fn set_grid_focus(app: AppHandle, focus: Option<GridFocus>, tiles: Option<Vec<GridTile>>) {
    let Some(focus) = focus else {
        let seq = clear_grid();
        crate::services::watch_drops::poke();
        // Settles too: a grid that remounts declares its tile again at once,
        // and the socket should not drop and come back for it.
        tauri::async_runtime::spawn(async move {
            tokio::time::sleep(GRID_SETTLE).await;
            if GRID_SEQ.load(Ordering::Acquire) == seq {
                aim_watch_socket(&app).await;
                refresh_raid_fallback(&app);
                // Drops and points leave the tile the grid last focused.
                crate::services::watch_start::earning_after_grid(&app).await;
            }
        });
        return;
    };
    with_grid(|g| {
        let grid = g.get_or_insert_with(Grid::default);
        if let Some(tiles) = tiles {
            grid.tiles = tiles;
        }
    });
    let login = focus.login.trim().to_lowercase();
    if focus.provider != "twitch" || login.is_empty() {
        #[cfg(desktop)]
        sync_grid_secondary(&app);
        return;
    }
    let seq = GRID_SEQ.fetch_add(1, Ordering::AcqRel) + 1;
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(GRID_SETTLE).await;
        if GRID_SEQ.load(Ordering::Acquire) != seq {
            return;
        }
        // The grid unregisters a tile from the predictions set by the id it
        // knows, so only an id it gave is registered there.
        let declared = !focus.user_id.trim().is_empty();
        let id = match focus.user_id.trim() {
            "" => TwitchService::get_user_by_login(&login).await.ok().map(|u| u.id),
            id => Some(id.to_string()),
        };
        let Some(id) = id.filter(|id| !id.is_empty()) else {
            log::debug!("[WatchSession] MultiNook focus {login} has no channel id");
            return;
        };
        // Earning moves under the lock a start and the grid closing re-aim
        // under, taken after the lookup above so no network call runs while it
        // is held. Held through the registration below.
        {
            let _aim = crate::services::watch_start::earning_aim().await;
            // Main closed while this focus settled: there is nothing to aim at.
            if !crate::services::window_visibility::window_open(&app, "main") {
                return;
            }
            let channel = FocusedChannel { id, login };
            let moved = with_grid(|g| {
                if GRID_SEQ.load(Ordering::Acquire) != seq {
                    return None;
                }
                settle_focus(g, channel.clone())
            });
            let Some(moved) = moved else { return };
            crate::services::watch_drops::poke();
            aim_watch_socket(&app).await;
            refresh_raid_fallback(&app);
            if moved {
                crate::commands::drops::monitor_watched_channel(
                    &app,
                    channel.id.clone(),
                    channel.login.clone(),
                )
                .await;
            }
            if moved && declared {
                let ws = {
                    let state = app.state::<AppState>();
                    let background = state.background_service.lock().await;
                    background.websocket_service.clone()
                };
                ws.lock().await.register_active_channel(&channel.id).await;
            }
        }
        #[cfg(desktop)]
        sync_grid_secondary(&app);
    });
}

// ---- The solo player's raids while the watch socket has no slot --------------------

/// The channel whose raids PubSub carries for the solo player
/// (`multi_nook_raids::set_solo`): the watched live Twitch channel, only while
/// the watch socket aimed at it cannot subscribe for the account's socket
/// limit. Otherwise the socket's `channel.raid` has its raids, so only one
/// raid path is ever active; and while MultiNook's focused tile holds the
/// socket, the solo channel's raids are not followed at all, as before.
fn raid_fallback_channel(session: Option<&WatchTarget>, grid_holds_socket: bool, watch_over_budget: bool) -> Option<String> {
    if !watch_over_budget || grid_holds_socket {
        return None;
    }
    session
        .filter(|t| t.provider == "twitch" && !t.offline && !t.user_id.is_empty())
        .map(|t| t.user_id.clone())
}

/// Point the PubSub raid fallback at what it should carry now. Called when the
/// session, the grid's focus or the watch socket's budget changes.
pub fn refresh_raid_fallback(app: &AppHandle) {
    let session = with_session(|s| s.as_ref().map(|s| s.target.clone()));
    let grid_holds_socket = with_grid(|g| g.as_ref().is_some_and(|g| g.twitch.is_some()));
    let over = crate::services::eventsub_budget::over_budget(crate::services::eventsub_service::SocketOwner::Watch);
    let channel = raid_fallback_channel(session.as_ref(), grid_holds_socket, over);
    // The PubSub raid connection is MultiNook's, which only the desktop has.
    #[cfg(desktop)]
    crate::services::multi_nook_raids::set_solo(app, channel);
    #[cfg(not(desktop))]
    let _ = (app, channel);
}

/// Whether a raid to `target_id` at `now_ms` repeats the one followed last.
fn repeats_last_raid(last: Option<&(String, i64)>, target_id: &str, now_ms: i64) -> bool {
    last.is_some_and(|(to, at)| !target_id.is_empty() && to == target_id && now_ms - at < RAID_REPEAT_MS)
}

// ---- EventSub, as it concerns the watched channel ----------------------------------

pub fn on_raid(app: &AppHandle, raid: &RaidEvent) {
    let Some(seq) = is_current_broadcaster(&raid.from_broadcaster_user_id, &raid.from_broadcaster_user_login)
    else {
        return;
    };
    let now = now_ms();
    let repeat = with_session(|s| {
        s.as_ref()
            .is_some_and(|s| repeats_last_raid(s.last_raid_to.as_ref(), &raid.to_broadcaster_user_id, now))
    });
    if repeat {
        log::debug!("[WatchSession] raid to {} already followed", raid.to_broadcaster_user_login);
        return;
    }
    let follow = app
        .state::<AppState>()
        .settings
        .lock()
        .map(|s| s.auto_switch.auto_redirect_on_raid)
        .unwrap_or(true);
    if !follow {
        return;
    }
    with_session(|s| {
        if let Some(session) = s.as_mut().filter(|s| s.seq == seq) {
            session.last_raid_ms = now;
            session.last_raid_to = Some((raid.to_broadcaster_user_id.clone(), now));
        }
    });
    // The TV follows the raid itself rather than waiting for the view: a locked
    // phone's page can be slow to act on the redirect below.
    #[cfg(target_os = "android")]
    crate::services::cast_session::on_raid(
        app,
        &raid.to_broadcaster_user_login,
        &raid.to_broadcaster_user_name,
    );
    // A floor, not an answer: the raid knows ids and the raiding party's size,
    // so everything else is left blank for the view's start to backfill from the
    // target's live row. A blank reads as "not known yet"; a wrong value would be
    // rendered as fact (a fabricated start time counts uptime from zero).
    let _ = app.emit(
        REDIRECT_EVENT,
        json!({
            "reason": "raid",
            "target": {
                "id": "",
                "user_id": raid.to_broadcaster_user_id,
                "user_login": raid.to_broadcaster_user_login,
                "user_name": if raid.to_broadcaster_user_name.is_empty() {
                    &raid.to_broadcaster_user_login
                } else {
                    &raid.to_broadcaster_user_name
                },
                "title": "",
                "viewer_count": raid.viewers.max(0),
                "game_name": "",
                "thumbnail_url": "",
                "profile_image_url": "",
                "started_at": "",
            },
        }),
    );
}

pub fn on_offline(app: &AppHandle, broadcaster_id: &str, login: &str) {
    if is_current_broadcaster(broadcaster_id, login).is_some() {
        let _ = app.emit(OFFLINE_EVENT, json!({ "provider": "twitch", "login": login }));
    }
}

/// The batched viewer poll confirmed the watched channel offline (two polls in
/// a row). Stands in for `stream.offline` only while the watch socket cannot
/// subscribe for the account's socket limit; with a slot, the event is the
/// signal and this changes nothing.
pub fn on_polled_offline(app: &AppHandle, broadcaster_id: &str, login: &str) {
    if crate::services::eventsub_budget::over_budget(crate::services::eventsub_service::SocketOwner::Watch) {
        on_offline(app, broadcaster_id, login);
    }
}

/// The batched viewer poll read a new title or category for a live channel.
/// Stands in for `channel.update` on the watched channel the same way.
pub fn on_polled_update(app: &AppHandle, row: &TwitchStream) {
    if !crate::services::eventsub_budget::over_budget(crate::services::eventsub_service::SocketOwner::Watch) {
        return;
    }
    let update = ChannelUpdateEvent {
        broadcaster_user_id: row.user_id.clone(),
        broadcaster_user_login: row.user_login.clone(),
        broadcaster_user_name: row.user_name.clone(),
        title: row.title.clone(),
        language: String::new(),
        category_id: row.game_id.clone(),
        category_name: row.game_name.clone(),
        content_classification_labels: Vec::new(),
    };
    on_channel_update(app, &update);
}

/// `stream.online` for the watched channel. Only an offline room acts on it,
/// and only once the stream is listed live: Twitch can announce a stream
/// before it is watchable.
pub fn on_online(app: &AppHandle, online: &StreamOnlineEvent) {
    let Some(seq) = is_current_broadcaster(&online.broadcaster_user_id, &online.broadcaster_user_login) else {
        return;
    };
    let Some(target) = current(seq).filter(|t| t.offline) else { return };
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        for attempt in 0..LIVE_CONFIRM_ATTEMPTS {
            if attempt > 0 {
                tokio::time::sleep(LIVE_CONFIRM_INTERVAL).await;
            }
            if current(seq).is_none() {
                return;
            }
            if let Some(row) = live_row(&target).await {
                announce_live(&app, seq, row);
                return;
            }
        }
        log::debug!("[WatchSession] {} announced online but was never listed live", target.login);
    });
}

/// The batched viewer poll saw a channel go live (or found it live on its
/// first look). An offline room on that channel starts it.
pub fn on_channel_live(app: &AppHandle, row: TwitchStream) {
    let Some(seq) = is_current_broadcaster(&row.user_id, &row.user_login) else { return };
    if current(seq).is_some_and(|t| t.offline) {
        announce_live(app, seq, row);
    }
}

/// The room's channel as a live row, or `None` while it is offline (or the
/// check failed: a failed check is not evidence either way).
async fn live_row(target: &WatchTarget) -> Option<TwitchStream> {
    let rows = if target.user_id.is_empty() {
        TwitchService::get_live_public(&[], &[target.login.clone()]).await
    } else {
        TwitchService::get_live_public(&[target.user_id.clone()], &[]).await
    };
    match rows {
        Ok(rows) => rows.into_iter().next(),
        Err(e) => {
            log::debug!("[WatchSession] live check for {} failed: {e}", target.login);
            None
        }
    }
}

/// Tell the view an offline room's channel is live, once per session.
fn announce_live(app: &AppHandle, seq: u64, row: TwitchStream) {
    let first = with_session(|s| match s.as_mut().filter(|s| s.seq == seq && s.target.offline) {
        Some(session) if !session.live_sent => {
            session.live_sent = true;
            true
        }
        _ => false,
    });
    if !first {
        return;
    }
    // Rewards that need a live stream open now, not when Helix lists it.
    let seen = row.clone();
    tauri::async_runtime::spawn(async move { crate::services::channel_state::note_live(&seen).await });
    let _ = app.emit(WENT_LIVE_EVENT, json!({ "stream": row }));
}

pub fn on_channel_update(app: &AppHandle, update: &ChannelUpdateEvent) {
    crate::services::watch_drops::saw_game(
        &update.broadcaster_user_id,
        &update.category_id,
        &update.category_name,
        std::time::Instant::now(),
    );
    let Some(seq) = is_current_broadcaster(&update.broadcaster_user_id, &update.broadcaster_user_login)
    else {
        return;
    };
    let next_game_id = Some(update.category_id.clone()).filter(|id| !id.is_empty());
    let updated = with_session(|s| {
        let session = s.as_mut().filter(|s| s.seq == seq)?;
        let prev_game_id = session.target.game_id.clone();
        let prev_game_name = session.target.game_name.clone();
        session.target.title = update.title.clone();
        session.target.game_name = update.category_name.clone();
        session.target.game_id = next_game_id.clone();
        presence(Some(&session.target));
        Some((session.target.clone(), prev_game_id, prev_game_name))
    });
    let _ = app.emit(
        STREAM_UPDATE_EVENT,
        json!({
            "title": update.title,
            "game_name": update.category_name,
            "game_id": update.category_id,
        }),
    );
    if let Some((target, prev_game_id, prev_game_name)) = updated {
        if target.provider == "twitch" {
            crate::services::member_rewards::watching_changed();
        }
        maybe_schedule_category_advance(
            app,
            seq,
            prev_game_id.as_deref(),
            &prev_game_name,
            next_game_id.as_deref(),
            &update.category_name,
        );
    }
}

pub(crate) fn is_real_category_change(
    prev_id: Option<&str>,
    prev_name: &str,
    next_id: Option<&str>,
    next_name: &str,
) -> bool {
    let prev_name = prev_name.trim();
    let next_name = next_name.trim();
    if prev_name.is_empty() || next_name.is_empty() {
        return false;
    }
    let prev_id = prev_id.map(str::trim).filter(|s| !s.is_empty());
    let next_id = next_id.map(str::trim).filter(|s| !s.is_empty());
    match (prev_id, next_id) {
        (Some(a), Some(b)) => a != b,
        _ => !prev_name.eq_ignore_ascii_case(next_name),
    }
}

fn target_exclude_keys(target: &WatchTarget) -> Vec<String> {
    let mut keys = vec![crate::services::providers::key::stream_key(
        &target.provider,
        &target.login,
    )];
    if target.provider == "youtube" && !target.user_id.is_empty() {
        keys.push(crate::services::providers::key::stream_key(
            "youtube",
            &target.user_id,
        ));
    }
    keys
}

fn session_category_still_changed(seq: u64, old_game: &str, now: i64) -> bool {
    if grid_open() {
        return false;
    }
    with_session(|s| {
        let Some(session) = s.as_ref().filter(|s| s.seq == seq) else {
            return false;
        };
        if session.target.offline {
            return false;
        }
        if session.last_raid_ms > 0 && now - session.last_raid_ms < RAID_COOLDOWN_MS {
            return false;
        }
        let cur = session.target.game_name.trim();
        !cur.is_empty() && !cur.eq_ignore_ascii_case(old_game.trim())
    })
}

fn clear_category_advancing(seq: u64) {
    with_session(|s| {
        if let Some(session) = s.as_mut().filter(|s| s.seq == seq) {
            session.category_advancing = false;
        }
    });
}

fn maybe_schedule_category_advance(
    app: &AppHandle,
    seq: u64,
    prev_id: Option<&str>,
    prev_name: &str,
    next_id: Option<&str>,
    next_name: &str,
) {
    if !is_real_category_change(prev_id, prev_name, next_id, next_name) {
        return;
    }
    if grid_open() {
        return;
    }
    let Some(state) = app.try_state::<AppState>() else {
        return;
    };
    let armed = state
        .settings
        .lock()
        .map(|s| s.stream_queue.advance_on_category_change && !s.stream_queue.items.is_empty())
        .unwrap_or(false);
    if !armed {
        return;
    }
    let now = now_ms();
    let started = with_session(|s| {
        let session = s.as_mut().filter(|s| s.seq == seq)?;
        if session.target.offline || session.category_advancing {
            return None;
        }
        if session.last_raid_ms > 0 && now - session.last_raid_ms < RAID_COOLDOWN_MS {
            return None;
        }
        session.category_advancing = true;
        Some((
            session.target.login.clone(),
            display_name(&session.target).to_string(),
            target_exclude_keys(&session.target),
        ))
    });
    let Some((from_login, from_display, exclude_keys)) = started else {
        return;
    };
    let old_game = prev_name.trim().to_string();
    let fallback_new_game = next_name.trim().to_string();
    let app_clone = app.clone();
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(Duration::from_secs(2)).await;
        if !session_category_still_changed(seq, &old_game, now_ms()) {
            clear_category_advancing(seq);
            return;
        }
        let Some(state) = app_clone.try_state::<AppState>() else {
            clear_category_advancing(seq);
            return;
        };
        let still_enabled = state
            .settings
            .lock()
            .map(|s| s.stream_queue.advance_on_category_change)
            .unwrap_or(false);
        if !still_enabled {
            clear_category_advancing(seq);
            return;
        }
        match crate::services::stream_queue::pop_next_target(
            &app_clone,
            &state,
            &exclude_keys,
            None,
            |s| {
                !grid_open()
                    && s.stream_queue.advance_on_category_change
                    && session_category_still_changed(seq, &old_game, now_ms())
            },
        )
        .await
        {
            crate::services::stream_queue::PopQueueOutcome::Loaded {
                stream,
                skipped_offline,
            } => {
                let new_game = current(seq)
                    .map(|t| t.game_name)
                    .filter(|g| !g.trim().is_empty())
                    .unwrap_or(fallback_new_game);
                let target_name = stream.user_name().to_string();
                let message = if skipped_offline > 0 {
                    t_args(
                        "rs-watch-session-category-advance-skipped",
                        &[
                            ("from", FluentValue::from(from_display.as_str())),
                            ("game", FluentValue::from(new_game.as_str())),
                            ("target", FluentValue::from(target_name.as_str())),
                            ("count", FluentValue::from(skipped_offline as i64)),
                        ],
                    )
                } else {
                    t_args(
                        "rs-watch-session-category-advance",
                        &[
                            ("from", FluentValue::from(from_display.as_str())),
                            ("game", FluentValue::from(new_game.as_str())),
                            ("target", FluentValue::from(target_name.as_str())),
                        ],
                    )
                };
                let _ = app_clone.emit(
                    QUEUE_ADVANCE_EVENT,
                    json!({
                        "reason": "category_change",
                        "from_login": from_login,
                        "old_game": old_game,
                        "new_game": new_game,
                        "stream": stream,
                        "notice": Notice { message, error: false },
                    }),
                );
            }
            crate::services::stream_queue::PopQueueOutcome::AllOffline { .. }
            | crate::services::stream_queue::PopQueueOutcome::Empty
            | crate::services::stream_queue::PopQueueOutcome::Cancelled => {
                clear_category_advancing(seq);
            }
        }
    });
}

// ---- Polls -----------------------------------------------------------------------

/// How many are waiting in an offline room's chat, refreshed while the room is
/// open (the room's own lookup gave the first count). Skipped while no window
/// is on screen; ends with the session.
async fn poll_waiting(app: AppHandle, seq: u64) {
    loop {
        tokio::time::sleep(WAITING_POLL).await;
        let Some(target) = current(seq).filter(|t| t.offline) else { return };
        if crate::services::window_visibility::all_hidden() {
            continue;
        }
        if let Ok(count) = TwitchService::get_chatter_count(&target.login).await {
            if current(seq).is_none() {
                return;
            }
            let _ = app.emit(WAITING_EVENT, json!({ "login": target.login, "count": count }));
        }
    }
}

async fn poll_provider_live(app: AppHandle, seq: u64) {
    let mut strikes = 0;
    loop {
        tokio::time::sleep(PROVIDER_POLL).await;
        let Some(target) = current(seq) else { return };
        let rows = crate::commands::provider_browse::provider_live_check(
            target.provider.clone(),
            vec![target.login.clone()],
        )
        .await;
        if current(seq).is_none() {
            return;
        }
        match rows {
            Ok(rows) => match rows.first() {
                Some(row) if row.is_live => {
                    strikes = 0;
                    let has_game = !row.game_name.trim().is_empty();
                    let next_game_id = Some(row.game_id.clone()).filter(|id| !id.is_empty());
                    let prev_game = with_session(|s| {
                        let session = s.as_mut().filter(|s| s.seq == seq)?;
                        let prev = (session.target.game_id.clone(), session.target.game_name.clone());
                        let art = row.category_thumbnail.clone().unwrap_or_default();
                        let game_changed = has_game && session.target.game_name != row.game_name;
                        if session.target.title != row.title
                            || game_changed
                            || session.target.category_art != art
                        {
                            session.target.title = row.title.clone();
                            if has_game {
                                session.target.game_name = row.game_name.clone();
                                session.target.game_id = next_game_id.clone();
                            }
                            session.target.category_art = art;
                            presence(Some(&session.target));
                        }
                        Some(prev)
                    });
                    let _ = app.emit(
                        STREAM_UPDATE_EVENT,
                        json!({
                            "viewer_count": row.viewer_count,
                            "title": row.title,
                            "game_name": row.game_name,
                            "game_id": row.game_id,
                        }),
                    );
                    if has_game {
                        if let Some((prev_game_id, prev_game_name)) = prev_game {
                            maybe_schedule_category_advance(
                                &app,
                                seq,
                                prev_game_id.as_deref(),
                                &prev_game_name,
                                next_game_id.as_deref(),
                                &row.game_name,
                            );
                        }
                    }
                }
                _ => {
                    strikes += 1;
                    if strikes >= PROVIDER_OFFLINE_STRIKES {
                        // A trigger, not a verdict: the view asks
                        // `resolve_offline`, which waits out a dropped streamer.
                        // A stream that really ended stops the session, and this
                        // task with it.
                        strikes = 0;
                        let _ = app.emit(
                            OFFLINE_EVENT,
                            json!({ "provider": target.provider, "login": target.login }),
                        );
                    }
                }
            },
            // A failed check is not evidence the stream ended.
            Err(e) => log::debug!("[WatchSession] {} live check failed: {e}", target.provider),
        }
    }
}

// ---- Went offline: confirm, then decide ---------------------------------------------

/// What the view should do about a stream that looked offline.
#[derive(Debug, Clone, Serialize, PartialEq)]
#[serde(tag = "action", rename_all = "snake_case")]
pub enum OfflineDecision {
    /// Nothing to do (no session, a raid just redirected, auto-switch off, a
    /// confirmation already running, or a newer session started meanwhile).
    /// `ended` is set when the stream was confirmed over and no other answer
    /// follows from it (auto-switch off, no category to switch within), so the
    /// view drops what it held for that stream.
    Nothing {
        why: String,
        #[serde(default)]
        ended: bool,
    },
    /// Helix kept reporting the stream live: a blip.
    StillLive,
    /// The stream is live and serving: reload it in place (the player was
    /// stuck on a manifest the streamer reconnected out of).
    Resume,
    /// Stop the video, keep the chat (the user prefers offline chat).
    OfflineChat,
    /// Tell the user why nothing can be done; keep what is on screen.
    Notify { notice: Notice },
    /// Stop everything; `notice`, when set, is shown to the user.
    Stop { notice: Option<Notice> },
    /// Stop everything and open this stream.
    SwitchTo { stream: DiscoverRow, notice: Option<Notice> },
}

#[derive(Debug, Clone, Serialize, PartialEq)]
pub struct Notice {
    pub message: String,
    pub error: bool,
}

fn notice(show: bool, message: String, error: bool) -> Option<Notice> {
    show.then_some(Notice { message, error })
}

/// The auto-switch target from the candidate list: when `priority_channels`
/// names live channels (case-insensitive login match), the first live one in
/// priority order wins (SN-760); otherwise the busiest stream that is not the
/// one that just ended.
fn pick_target(
    mut streams: Vec<TwitchStream>,
    ended_login: &str,
    sort_by_viewers: bool,
    priority_channels: &[String],
) -> Option<TwitchStream> {
    streams.retain(|s| !s.user_login.eq_ignore_ascii_case(ended_login));
    for wanted in priority_channels {
        let wanted = wanted.trim();
        if wanted.is_empty() {
            continue;
        }
        if let Some(pos) = streams.iter().position(|s| s.user_login.eq_ignore_ascii_case(wanted)) {
            return Some(streams.swap_remove(pos));
        }
    }
    if sort_by_viewers {
        streams.sort_by(|a, b| b.viewer_count.cmp(&a.viewer_count));
    }
    streams.into_iter().next()
}

/// What made the view ask whether the stream ended.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum OfflineTrigger {
    /// Something said the stream ended (EventSub, a live poll, a chat
    /// watchdog, a failed restart).
    #[default]
    Signal,
    /// The player stalled. A stream still live after it is reloaded in place:
    /// leaving the player on the manifest it stalled on would freeze it.
    Player,
}

/// Confirm the watched stream is really offline, then decide what the view
/// does next. Safe to call from every trigger (EventSub, player errors, a
/// stale chat, a live poll): concurrent calls resolve once.
pub async fn resolve_offline(app: AppHandle, trigger: OfflineTrigger) -> OfflineDecision {
    let state = app.state::<AppState>();
    let loaded = state
        .settings
        .lock()
        .map(|s| {
            let queue_armed = s.stream_queue.advance_on_offline && !s.stream_queue.items.is_empty();
            (s.auto_switch.clone(), queue_armed)
        })
        .ok();
    let Some((auto, queue_offline_armed)) = loaded else {
        return OfflineDecision::Nothing { why: "settings unavailable".into(), ended: false };
    };
    let started = with_session(|s| {
        let session = s.as_mut()?;
        if session.target.offline {
            return Some(Err("an offline room has no stream to end"));
        }
        if session.resolving {
            return Some(Err("already resolving"));
        }
        let twitch = session.target.provider == "twitch";
        if twitch && session.last_raid_ms > 0 && now_ms() - session.last_raid_ms < RAID_COOLDOWN_MS {
            return Some(Err("a raid redirect just happened"));
        }
        if twitch && !auto.enabled && !(!grid_open() && queue_offline_armed) && trigger != OfflineTrigger::Player {
            return Some(Err("auto-switch is off"));
        }
        session.resolving = true;
        Some(Ok((session.seq, session.target.clone())))
    });
    let (seq, target) = match started {
        None => return OfflineDecision::Nothing { why: "no session".into(), ended: false },
        Some(Err(why)) => return OfflineDecision::Nothing { why: why.into(), ended: false },
        Some(Ok(started)) => started,
    };
    let _ = app.emit(RESOLVING_EVENT, true);
    let decision = if target.provider == "twitch" {
        decide_offline(&app, &state, &target, &auto, seq, trigger).await
    } else {
        decide_provider_offline(&app, &state, &target, seq).await
    };
    with_session(|s| {
        if let Some(session) = s.as_mut().filter(|s| s.seq == seq) {
            session.resolving = false;
        }
    });
    let _ = app.emit(RESOLVING_EVENT, false);
    if current(seq).is_none() {
        return OfflineDecision::Nothing { why: "a newer stream started".into(), ended: false };
    }
    decision
}

async fn decide_offline(
    app: &AppHandle,
    state: &AppState,
    target: &WatchTarget,
    auto: &crate::models::settings::AutoSwitchSettings,
    seq: u64,
    trigger: OfflineTrigger,
) -> OfflineDecision {
    let login = target.login.as_str();
    let mut consecutive_offline = 0;
    for attempt in 0..VERIFY_ATTEMPTS {
        if attempt > 0 {
            tokio::time::sleep(VERIFY_INTERVAL).await;
        }
        if current(seq).is_none() {
            return OfflineDecision::Nothing { why: "a newer stream started".into(), ended: false };
        }
        match TwitchService::check_stream_online(login).await {
            Ok(Some(_)) => consecutive_offline = 0,
            // An unanswerable check is not "offline".
            Err(_) => {}
            Ok(None) => {
                consecutive_offline += 1;
                if consecutive_offline >= VERIFY_CONSECUTIVE_OFFLINE {
                    break;
                }
            }
        }
    }
    if consecutive_offline < VERIFY_CONSECUTIVE_OFFLINE {
        return match trigger {
            OfflineTrigger::Player => OfflineDecision::Resume,
            OfflineTrigger::Signal => OfflineDecision::StillLive,
        };
    }
    // Watched to its end: the live bookmark files nothing for it. Only this
    // confirmed answer counts; a bare `stream.offline` also fires on a
    // reconnect the stream comes back from.
    crate::services::live_bookmark::note_ended(login);
    let queue_armed = !grid_open()
        && state
            .settings
            .lock()
            .map(|s| s.stream_queue.advance_on_offline && !s.stream_queue.items.is_empty())
            .unwrap_or(false);
    if queue_armed {
        let exclude_keys = target_exclude_keys(target);
        match crate::services::stream_queue::pop_next_target(
            app,
            state,
            &exclude_keys,
            None,
            |s| !grid_open() && current(seq).is_some() && s.stream_queue.advance_on_offline,
        )
        .await
        {
            crate::services::stream_queue::PopQueueOutcome::Loaded {
                stream,
                skipped_offline,
            } => {
                let target_name = stream.user_name().to_string();
                let message = if skipped_offline > 0 {
                    t_args(
                        "rs-watch-session-offline-advance-skipped",
                        &[
                            ("channel", FluentValue::from(display_name(target))),
                            ("target", FluentValue::from(target_name.as_str())),
                            ("count", FluentValue::from(skipped_offline as i64)),
                        ],
                    )
                } else {
                    t_args(
                        "rs-watch-session-offline-advance",
                        &[
                            ("channel", FluentValue::from(display_name(target))),
                            ("target", FluentValue::from(target_name.as_str())),
                        ],
                    )
                };
                return OfflineDecision::SwitchTo {
                    stream,
                    notice: Some(Notice { message, error: false }),
                };
            }
            crate::services::stream_queue::PopQueueOutcome::Cancelled => {
                return OfflineDecision::Nothing {
                    why: "cancelled before queue pop".into(),
                    ended: false,
                };
            }
            crate::services::stream_queue::PopQueueOutcome::AllOffline { .. } => {
                if !auto.enabled {
                    return OfflineDecision::Notify {
                        notice: Notice {
                            message: t_args(
                                "rs-watch-session-offline-queue-offline",
                                &[("channel", FluentValue::from(display_name(target)))],
                            ),
                            error: false,
                        },
                    };
                }
            }
            crate::services::stream_queue::PopQueueOutcome::Empty => {}
        }
    }
    if !auto.enabled {
        return OfflineDecision::Nothing { why: "auto-switch is off".into(), ended: true };
    }
    if auto.stay_in_offline_chat {
        return OfflineDecision::OfflineChat;
    }

    let show = auto.show_notification;
    let current_game = with_session(|s| {
        s.as_ref()
            .filter(|s| s.seq == seq)
            .map(|s| (s.target.game_id.clone(), s.target.game_name.clone()))
    })
    .unwrap_or((target.game_id.clone(), target.game_name.clone()));

    let candidates = match auto.mode {
        AutoSwitchMode::SameCategory => {
            let (game_id, game_name) = current_game;
            let game_id = game_id.filter(|id| !id.is_empty());
            if game_id.is_none() && game_name.is_empty() {
                // Nothing is stopped on this path, exactly as before.
                let message = t_args(
                    "rs-watch-session-offline-no-similar",
                    &[("channel", FluentValue::from(login))],
                );
                return match notice(show, message, false) {
                    Some(notice) => OfflineDecision::Notify { notice },
                    None => OfflineDecision::Nothing { why: format!("{login} has no category"), ended: true },
                };
            }
            let found = match &game_id {
                Some(id) => {
                    TwitchService::get_streams_by_game_id(state, id, Some(login), None, SWITCH_CANDIDATES).await
                }
                None => {
                    TwitchService::get_streams_by_game_name(state, &game_name, Some(login), None, SWITCH_CANDIDATES)
                        .await
                }
            };
            match pick_target(found.map(|(s, _)| s).unwrap_or_default(), login, false, &[]) {
                Some(stream) => stream,
                None => {
                    return OfflineDecision::Stop {
                        notice: notice(
                            show,
                            t_args(
                                "rs-watch-session-offline-no-category",
                                &[
                                    ("channel", FluentValue::from(login)),
                                    ("game", FluentValue::from(game_name.as_str())),
                                ],
                            ),
                            false,
                        ),
                    }
                }
            }
        }
        AutoSwitchMode::FollowedStreams => match TwitchService::get_followed_streams(state).await {
            Ok(followed) => match pick_target(followed, login, true, &auto.priority_channels) {
                Some(stream) => stream,
                None => {
                    return OfflineDecision::Stop {
                        notice: notice(
                            show,
                            t_args(
                                "rs-watch-session-offline-no-followed",
                                &[("channel", FluentValue::from(login))],
                            ),
                            false,
                        ),
                    }
                }
            },
            Err(e) => {
                log::error!("[AutoSwitch] Error fetching followed streams: {e}");
                return OfflineDecision::Stop {
                    notice: notice(
                        show,
                        t_args(
                            "rs-watch-session-offline-followed-error",
                            &[("channel", FluentValue::from(login))],
                        ),
                        true,
                    ),
                };
            }
        },
    };
    let message = t_args(
        "rs-watch-session-offline-switching",
        &[
            ("channel", FluentValue::from(login)),
            ("target", FluentValue::from(candidates.user_name.as_str())),
        ],
    );
    OfflineDecision::SwitchTo { notice: notice(show, message, false), stream: DiscoverRow::Twitch(candidates) }
}

// ---- Other platforms: a dropped streamer is waited out ---------------------------

fn display_name(target: &WatchTarget) -> &str {
    if target.user_name.is_empty() { &target.login } else { &target.user_name }
}

/// A provider stream that ended: the view leaves it and says why.
fn provider_ended(target: &WatchTarget, message: String) -> OfflineDecision {
    log::info!("[WatchSession] {} {}: {}", target.provider, target.login, message);
    OfflineDecision::Stop { notice: Some(Notice { message, error: false }) }
}

/// The video a YouTube watch plays: recorded by the resolve, or the login
/// itself when the stream was opened by its video id.
fn youtube_video_of(login: &str) -> Option<String> {
    use crate::services::providers::youtube_media;
    youtube_media::served_broadcast(login).map(|(video, _)| video).or_else(|| {
        let is_video_id = login.len() == 11
            && login.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_');
        is_video_id.then(|| login.to_string())
    })
}

/// Confirm a Kick / YouTube / TikTok stream really ended. A brief drop on the
/// streamer's side must keep the viewer on the stream, the way the platform's
/// own player does, and only an ending leaves it.
async fn finish_provider_offline(
    app: &AppHandle,
    state: &AppState,
    target: &WatchTarget,
    seq: u64,
    fallback_msg: String,
) -> OfflineDecision {
    let queue_armed = !grid_open()
        && state
            .settings
            .lock()
            .map(|s| s.stream_queue.advance_on_offline && !s.stream_queue.items.is_empty())
            .unwrap_or(false);
    if queue_armed {
        let exclude_keys = target_exclude_keys(target);
        match crate::services::stream_queue::pop_next_target(
            app,
            state,
            &exclude_keys,
            None,
            |s| !grid_open() && current(seq).is_some() && s.stream_queue.advance_on_offline,
        )
        .await
        {
            crate::services::stream_queue::PopQueueOutcome::Loaded {
                stream,
                skipped_offline,
            } => {
                let target_name = stream.user_name().to_string();
                let message = if skipped_offline > 0 {
                    t_args(
                        "rs-watch-session-offline-advance-skipped",
                        &[
                            ("channel", FluentValue::from(display_name(target))),
                            ("target", FluentValue::from(target_name.as_str())),
                            ("count", FluentValue::from(skipped_offline as i64)),
                        ],
                    )
                } else {
                    t_args(
                        "rs-watch-session-offline-advance",
                        &[
                            ("channel", FluentValue::from(display_name(target))),
                            ("target", FluentValue::from(target_name.as_str())),
                        ],
                    )
                };
                return OfflineDecision::SwitchTo {
                    stream,
                    notice: Some(Notice { message, error: false }),
                };
            }
            crate::services::stream_queue::PopQueueOutcome::Cancelled => {
                return OfflineDecision::Nothing {
                    why: "cancelled before queue pop".into(),
                    ended: false,
                };
            }
            crate::services::stream_queue::PopQueueOutcome::AllOffline { .. } => {
                return provider_ended(
                    target,
                    t_args(
                        "rs-watch-session-offline-queue-offline",
                        &[("channel", FluentValue::from(display_name(target)))],
                    ),
                );
            }
            crate::services::stream_queue::PopQueueOutcome::Empty => {}
        }
    }
    provider_ended(target, fallback_msg)
}

async fn decide_provider_offline(
    app: &AppHandle,
    state: &AppState,
    target: &WatchTarget,
    seq: u64,
) -> OfflineDecision {
    if target.provider == "youtube" {
        if let Some(video_id) = youtube_video_of(&target.login) {
            let decision = wait_out_youtube(app, target, &video_id, seq).await;
            return match decision {
                OfflineDecision::Stop { notice } => {
                    let msg = notice.map(|n| n.message).unwrap_or_else(|| {
                        t_args(
                            "rs-watch-session-went-offline",
                            &[("channel", FluentValue::from(display_name(target)))],
                        )
                    });
                    finish_provider_offline(app, state, target, seq, msg).await
                }
                other => other,
            };
        }
    }
    let mut consecutive_offline = 0;
    for attempt in 0..VERIFY_ATTEMPTS {
        if attempt > 0 {
            tokio::time::sleep(VERIFY_INTERVAL).await;
        }
        if current(seq).is_none() {
            return OfflineDecision::Nothing { why: "a newer stream started".into(), ended: false };
        }
        let rows = crate::commands::provider_browse::provider_live_check(
            target.provider.clone(),
            vec![target.login.clone()],
        )
        .await;
        match rows {
            Ok(rows) if rows.first().is_some_and(|r| r.is_live) => return OfflineDecision::Resume,
            Ok(_) => {
                consecutive_offline += 1;
                if consecutive_offline >= VERIFY_CONSECUTIVE_OFFLINE {
                    return finish_provider_offline(
                        app,
                        state,
                        target,
                        seq,
                        t_args(
                            "rs-watch-session-went-offline",
                            &[("channel", FluentValue::from(display_name(target)))],
                        ),
                    )
                    .await;
                }
            }
            Err(e) => log::debug!("[WatchSession] {} live check failed: {e}", target.provider),
        }
    }
    OfflineDecision::Resume
}

/// Wait out a YouTube broadcast the player lost. YouTube holds the broadcast
/// open while the streamer reconnects and serves it again on the SAME video id
/// under a new `broadcastId`; resume once its manifest grows again, leave only
/// once the broadcast is over.
async fn wait_out_youtube(app: &AppHandle, target: &WatchTarget, video_id: &str, seq: u64) -> OfflineDecision {
    use crate::services::providers::youtube_media::{self, Broadcast};
    let deadline = std::time::Instant::now() + RECONNECT_WAIT;
    let mut waiting = false;
    let decision = loop {
        if current(seq).is_none() {
            break OfflineDecision::Nothing { why: "a newer stream started".into(), ended: false };
        }
        match youtube_media::broadcast_state(video_id).await {
            Some(Broadcast::Ended) => {
                break provider_ended(
                    target,
                    t_args(
                        "rs-watch-session-went-offline",
                        &[("channel", FluentValue::from(display_name(target)))],
                    ),
                );
            }
            Some(Broadcast::Live { manifest, .. }) if youtube_media::manifest_growing(&manifest).await => {
                youtube_media::forget_master(video_id);
                log::info!("[WatchSession] youtube {} is serving again; resuming", target.login);
                break OfflineDecision::Resume;
            }
            // Held open, not growing yet, or no client answered: wait.
            _ => {}
        }
        if std::time::Instant::now() >= deadline {
            break provider_ended(
                target,
                t_args(
                    "rs-watch-session-did-not-return",
                    &[("channel", FluentValue::from(display_name(target)))],
                ),
            );
        }
        if !waiting {
            waiting = true;
            log::info!("[WatchSession] youtube {} dropped; waiting for it to reconnect", target.login);
            let _ = app.emit(RECONNECTING_EVENT, json!({ "login": target.login, "waiting": true }));
        }
        tokio::time::sleep(RECONNECT_POLL).await;
    };
    if waiting {
        let _ = app.emit(RECONNECTING_EVENT, json!({ "login": target.login, "waiting": false }));
    }
    decision
}

fn is_resolving(seq: u64) -> bool {
    with_session(|s| s.as_ref().is_some_and(|s| s.seq == seq && s.resolving))
}

/// What youtube.com does while a broadcast plays: re-read it every
/// `pollDelayMs` and reload when its `broadcastId` moves on, which is how a
/// streamer's reconnect shows up (same video id, new manifest). Without this
/// the player sits on the old manifest until it stalls.
async fn watch_youtube_broadcast(app: AppHandle, seq: u64) {
    use crate::services::providers::youtube_media::{self, Broadcast};
    let mut pause = Duration::from_secs(30);
    // The broadcast seen first, for a stream whose resolve recorded none.
    let mut seen: Option<(String, String)> = None;
    loop {
        tokio::time::sleep(pause).await;
        let Some(target) = current(seq) else { return };
        // The offline check owns the stream while it runs.
        if is_resolving(seq) {
            continue;
        }
        let Some((video_id, served)) = youtube_media::served_broadcast(&target.login) else { continue };
        let Some(Broadcast::Live { broadcast_id, poll, .. }) = youtube_media::broadcast_state(&video_id).await else {
            continue;
        };
        pause = poll;
        if broadcast_id.is_empty() || current(seq).is_none() || is_resolving(seq) {
            continue;
        }
        let playing = if !served.is_empty() {
            served
        } else {
            match &seen {
                Some((video, id)) if *video == video_id => id.clone(),
                _ => {
                    seen = Some((video_id, broadcast_id));
                    continue;
                }
            }
        };
        if playing == broadcast_id {
            continue;
        }
        log::info!(
            "[WatchSession] youtube {} reconnected (broadcast {} -> {}); reloading",
            target.login,
            playing,
            broadcast_id
        );
        youtube_media::forget_master(&video_id);
        seen = Some((video_id, broadcast_id));
        let _ = app.emit(RELOAD_EVENT, json!({ "provider": target.provider, "login": target.login }));
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn stream(login: &str, viewers: u32) -> TwitchStream {
        serde_json::from_value(json!({
            "id": "", "user_id": "", "user_name": login, "user_login": login, "title": "",
            "viewer_count": viewers, "game_name": "", "thumbnail_url": "", "started_at": "",
        }))
        .expect("minimal stream row")
    }

    fn watched(offline: bool) -> WatchTarget {
        WatchTarget {
            provider: "twitch".into(),
            login: "chan".into(),
            user_id: "123".into(),
            user_name: "Chan".into(),
            title: String::new(),
            game_id: None,
            game_name: String::new(),
            started_at: String::new(),
            authenticated: true,
            offline,
            avatar_url: String::new(),
            category_art: String::new(),
        }
    }

    #[test]
    fn pubsub_carries_the_solo_raids_only_while_the_watch_socket_has_no_slot() {
        let live = watched(false);
        // With room, channel.raid has them: one raid path.
        assert_eq!(raid_fallback_channel(Some(&live), false, false), None);
        // Over budget: PubSub carries the watched channel.
        assert_eq!(raid_fallback_channel(Some(&live), false, true), Some("123".to_string()));
        // MultiNook's focused tile holds the socket: no solo raid follow, as before.
        assert_eq!(raid_fallback_channel(Some(&live), true, true), None);
        // An offline room has no raid to follow; nothing watched, nothing carried.
        assert_eq!(raid_fallback_channel(Some(&watched(true)), false, true), None);
        assert_eq!(raid_fallback_channel(None, false, true), None);
        let kick = WatchTarget { provider: "kick".into(), ..watched(false) };
        assert_eq!(raid_fallback_channel(Some(&kick), false, true), None);
    }

    #[test]
    fn a_raid_announced_twice_is_followed_once() {
        let last = Some(("999".to_string(), 1_000_000));
        assert!(repeats_last_raid(last.as_ref(), "999", 1_000_000 + 5_000), "PubSub and EventSub both carried it");
        assert!(!repeats_last_raid(last.as_ref(), "999", 1_000_000 + RAID_REPEAT_MS), "a later raid to the same channel");
        assert!(!repeats_last_raid(last.as_ref(), "777", 1_000_001), "another target");
        assert!(!repeats_last_raid(None, "999", 1));
        assert!(!repeats_last_raid(last.as_ref(), "", 1_000_001));
    }

    #[test]
    fn the_ended_stream_is_never_the_target() {
        let picked = pick_target(vec![stream("Ended", 900), stream("next", 10)], "ended", false, &[]);
        assert_eq!(picked.map(|s| s.user_login), Some("next".to_string()));
        assert!(pick_target(vec![stream("ended", 5)], "ended", false, &[]).is_none());
    }

    #[test]
    fn followed_candidates_go_to_the_busiest() {
        let picked = pick_target(vec![stream("a", 10), stream("b", 300), stream("c", 40)], "x", true, &[]);
        assert_eq!(picked.map(|s| s.user_login), Some("b".to_string()));
    }

    #[test]
    fn followed_priority_channels_beat_viewer_count_and_fall_back_when_offline() {
        let priority = vec!["offline_fav".into(), "A".into(), "c".into()];
        let picked = pick_target(
            vec![stream("a", 10), stream("b", 5000), stream("c", 40)],
            "x",
            true,
            &priority,
        );
        assert_eq!(picked.map(|s| s.user_login), Some("a".to_string()));

        // Ended stream is never re-picked even if listed first in priority.
        let picked_after_ended = pick_target(
            vec![stream("a", 10), stream("b", 5000), stream("c", 40)],
            "a",
            true,
            &priority,
        );
        assert_eq!(picked_after_ended.map(|s| s.user_login), Some("c".to_string()));

        // When none of the prioritized channels are live, falls back to highest viewers.
        let fallback = pick_target(
            vec![stream("b", 5000), stream("d", 100)],
            "x",
            true,
            &["offline_fav".into()],
        );
        assert_eq!(fallback.map(|s| s.user_login), Some("b".to_string()));
    }

    #[test]
    fn category_candidates_keep_the_api_order() {
        // Helix already returns a category's streams busiest first.
        let picked = pick_target(vec![stream("first", 10), stream("second", 300)], "x", false, &[]);
        assert_eq!(picked.map(|s| s.user_login), Some("first".to_string()));
    }

    #[test]
    fn only_the_watched_twitch_channel_counts() {
        with_session(|s| {
            *s = Some(Session {
                seq: 42,
                target: WatchTarget {
                    provider: "twitch".into(),
                    login: "chan".into(),
                    user_id: "123".into(),
                    user_name: "Chan".into(),
                    title: String::new(),
                    game_id: None,
                    game_name: String::new(),
                    started_at: String::new(),
                    authenticated: true,
                    offline: false,
                    avatar_url: String::new(),
                    category_art: String::new(),
                },
                tasks: Vec::new(),
                last_raid_ms: 0,
                last_raid_to: None,
                resolving: false,
                live_sent: false,
                category_advancing: false,
                watching_channel_state: None,
                watching_hype_train: false,
            })
        });
        assert_eq!(is_current_broadcaster("123", ""), Some(42));
        assert_eq!(is_current_broadcaster("", "CHAN"), Some(42));
        assert_eq!(is_current_broadcaster("999", "other"), None);
        assert!(offline_room_login().is_none());
        assert!(current_target().is_some());
        with_session(|s| s.as_mut().unwrap().target.offline = true);
        // An offline room still hears its channel, but plays nothing.
        assert_eq!(is_current_broadcaster("123", ""), Some(42));
        assert_eq!(offline_room_login().as_deref(), Some("chan"));
        assert!(current_target().is_none());
        assert!(current_twitch_watch().is_none());
        // A chat-only room ends the session only while its ticket is current.
        assert!(take_if(|| false).is_none());
        assert_eq!(offline_room_login().as_deref(), Some("chan"), "a newer start's session stays");
        assert!(take_if(|| true).is_some());
        assert!(offline_room_login().is_none());
        with_session(|s| *s = None);
        assert_eq!(is_current_broadcaster("123", "chan"), None);
    }

    fn target(provider: &str, user_id: &str, authenticated: bool) -> WatchTarget {
        serde_json::from_value(json!({
            "provider": provider, "login": "chan", "user_id": user_id, "authenticated": authenticated,
        }))
        .unwrap()
    }

    #[test]
    fn clear_grid_bumps_the_sequence_and_clears_the_grid() {
        let mut grid = Some(Grid {
            twitch: Some(FocusedChannel { id: "1".into(), login: "chan".into() }),
            ..Grid::default()
        });
        let seq = AtomicU64::new(7);
        assert_eq!(clear_grid_in(&mut grid, &seq), 8, "the new sequence is returned");
        assert!(grid.is_none(), "the grid state is gone");
        assert_eq!(seq.load(Ordering::Acquire), 8, "a focus still settling gives way");
        // Clearing an already closed grid still moves the sequence on.
        assert_eq!(clear_grid_in(&mut grid, &seq), 9);
        assert!(grid.is_none());
    }

    #[test]
    fn the_grid_focus_holds_the_socket_over_the_watched_channel() {
        let solo = target("twitch", "1", true);
        assert_eq!(socket_target(Some("2"), true, Some(&solo)), Some(SocketTarget::Grid("2".into())));
        // No focused Twitch tile (a closed grid, or only Kick focused): the
        // watched channel has it.
        assert_eq!(socket_target(None, false, Some(&solo)), Some(SocketTarget::Session("1".into())));
        // Nothing to subscribe with when signed out.
        assert_eq!(socket_target(Some("2"), false, Some(&solo)), None);
        assert_eq!(socket_target(None, false, Some(&target("twitch", "1", false))), None);
        assert_eq!(socket_target(None, false, Some(&target("twitch", "", true))), None);
        assert_eq!(socket_target(None, false, Some(&target("kick", "1", true))), None);
        assert_eq!(socket_target(None, false, None), None);
    }

    #[test]
    fn a_settled_focus_moves_only_on_a_new_channel_of_an_open_grid() {
        let chan = |id: &str| FocusedChannel { id: id.into(), login: format!("c{id}") };
        let mut grid = None;
        assert_eq!(settle_focus(&mut grid, chan("1")), None, "a closed grid takes no focus");
        grid = Some(Grid::default());
        assert_eq!(settle_focus(&mut grid, chan("1")), Some(true));
        assert_eq!(settle_focus(&mut grid, chan("1")), Some(false));
        assert_eq!(settle_focus(&mut grid, chan("2")), Some(true));
        let grid = grid.unwrap();
        assert_eq!(grid.twitch, Some(chan("2")));
        assert_eq!(grid.previous_twitch, Some(chan("1")));
    }

    #[test]
    fn secondary_tile_prefers_previous_focus_then_visible_grid_order_then_docked() {
        let tile = |slot: &str, id: &str, login: &str, minimized: bool| GridTile {
            slot_id: slot.into(),
            provider: "twitch".into(),
            login: login.into(),
            user_id: id.into(),
            minimized,
        };
        let chan = |id: &str, login: &str| FocusedChannel { id: id.into(), login: login.into() };
        let ludwig = chan("1", "ludwig");
        let sdb = chan("2", "streamdatabase");
        let shroud = chan("3", "shroud");

        let tiles = vec![
            tile("s1", "1", "ludwig", false),
            tile("s3", "3", "shroud", false),
            tile("s2", "2", "streamdatabase", false),
        ];
        let playing: HashSet<String> = ["s1", "s2", "s3"].into_iter().map(String::from).collect();

        // 1. Previously focused tile wins even when later in grid order.
        let picked = pick_secondary_tile(Some(&ludwig), Some(&sdb), &tiles, &playing);
        assert_eq!(picked.as_ref().map(|t| t.login.as_str()), Some("streamdatabase"));

        // 2. Without previous focus, falls back to first other visible playing tile in grid order.
        let picked = pick_secondary_tile(Some(&ludwig), None, &tiles, &playing);
        assert_eq!(picked.as_ref().map(|t| t.login.as_str()), Some("shroud"));

        // 3. Paused/offline previous tile is skipped for the next playing visible tile.
        let playing_no_sdb: HashSet<String> = ["s1", "s3"].into_iter().map(String::from).collect();
        let picked = pick_secondary_tile(Some(&ludwig), Some(&sdb), &tiles, &playing_no_sdb);
        assert_eq!(picked.as_ref().map(|t| t.login.as_str()), Some("shroud"));

        // 4. Visible playing tile beats a docked previous tile, but a docked playing tile
        // still gets slot 2 when no other visible tile is playing.
        let docked_tiles = vec![
            tile("s1", "1", "ludwig", false),
            tile("s2", "2", "streamdatabase", true),
            tile("s3", "3", "shroud", false),
        ];
        let picked = pick_secondary_tile(Some(&ludwig), Some(&sdb), &docked_tiles, &playing);
        assert_eq!(picked.as_ref().map(|t| t.login.as_str()), Some("shroud"));

        let only_docked_playing: HashSet<String> = ["s1", "s2"].into_iter().map(String::from).collect();
        let picked = pick_secondary_tile(Some(&ludwig), Some(&shroud), &docked_tiles, &only_docked_playing);
        assert_eq!(picked.as_ref().map(|t| t.login.as_str()), Some("streamdatabase"));

        // 5. Non-Twitch tiles and single-tile grids return None.
        let kick_only = vec![
            tile("s1", "1", "ludwig", false),
            GridTile {
                slot_id: "s4".into(),
                provider: "kick".into(),
                login: "xqc".into(),
                user_id: "4".into(),
                minimized: false,
            },
        ];
        let playing_kick: HashSet<String> = ["s1", "s4"].into_iter().map(String::from).collect();
        assert!(pick_secondary_tile(Some(&ludwig), None, &kick_only, &playing_kick).is_none());
        assert!(pick_secondary_tile(None, Some(&sdb), &tiles, &playing).is_none());
    }

    #[test]
    fn an_old_view_starts_a_live_session() {
        let target: WatchTarget = serde_json::from_value(json!({ "provider": "twitch", "login": "chan" })).unwrap();
        assert!(!target.offline, "a target without the flag is a live stream");
        assert!(target.avatar_url.is_empty() && target.category_art.is_empty(), "the new fields default empty");
    }

    #[test]
    fn decisions_serialize_as_the_view_reads_them() {
        let d = OfflineDecision::Stop { notice: Some(Notice { message: "m".into(), error: false }) };
        assert_eq!(
            serde_json::to_value(&d).unwrap(),
            json!({ "action": "stop", "notice": { "message": "m", "error": false } })
        );
        assert_eq!(serde_json::to_value(OfflineDecision::StillLive).unwrap(), json!({ "action": "still_live" }));
        assert_eq!(serde_json::to_value(OfflineDecision::Resume).unwrap(), json!({ "action": "resume" }));
        assert_eq!(
            serde_json::to_value(OfflineDecision::Nothing { why: "w".into(), ended: true }).unwrap(),
            json!({ "action": "nothing", "why": "w", "ended": true })
        );
    }

    #[test]
    fn a_trigger_reads_as_the_view_sends_it() {
        assert_eq!(serde_json::from_value::<OfflineTrigger>(json!("player")).unwrap(), OfflineTrigger::Player);
        assert_eq!(serde_json::from_value::<OfflineTrigger>(json!("signal")).unwrap(), OfflineTrigger::Signal);
        assert_eq!(OfflineTrigger::default(), OfflineTrigger::Signal);
    }

    #[test]
    fn category_change_detection_ignores_blanks_and_compares_ids_or_names() {
        assert!(!is_real_category_change(None, "", None, "VALORANT"));
        assert!(!is_real_category_change(Some("1"), "VALORANT", Some("2"), ""));
        assert!(!is_real_category_change(Some("1"), "VALORANT", Some("1"), "VALORANT"));
        assert!(!is_real_category_change(None, "Just Chatting", None, "just chatting"));
        assert!(is_real_category_change(Some("1"), "VALORANT", Some("2"), "VALORANT"));
        assert!(is_real_category_change(None, "VALORANT", None, "Just Chatting"));
    }

    #[test]
    fn category_advance_guards_block_grid_open_offline_room_and_revert() {
        with_grid(|g| *g = None);
        with_session(|s| {
            *s = Some(Session {
                seq: 77,
                target: WatchTarget {
                    game_name: "Just Chatting".into(),
                    ..watched(false)
                },
                tasks: Vec::new(),
                last_raid_ms: 0,
                last_raid_to: None,
                resolving: false,
                live_sent: false,
                category_advancing: false,
                watching_channel_state: None,
                watching_hype_train: false,
            })
        });
        assert!(session_category_still_changed(77, "VALORANT", 100_000));
        assert!(!session_category_still_changed(77, "just chatting", 100_000));

        with_grid(|g| *g = Some(Grid::default()));
        assert!(!session_category_still_changed(77, "VALORANT", 100_000));
        with_grid(|g| *g = None);

        with_session(|s| s.as_mut().unwrap().target.offline = true);
        assert!(!session_category_still_changed(77, "VALORANT", 100_000));

        with_session(|s| {
            let sess = s.as_mut().unwrap();
            sess.target.offline = false;
            sess.last_raid_ms = 95_000;
        });
        assert!(!session_category_still_changed(77, "VALORANT", 100_000));
        assert!(session_category_still_changed(77, "VALORANT", 95_000 + RAID_COOLDOWN_MS));

        with_session(|s| *s = None);
    }

    #[test]
    fn switch_to_serializes_untagged_for_twitch_and_providers() {
        let tw = OfflineDecision::SwitchTo {
            stream: DiscoverRow::Twitch(stream("shroud", 500)),
            notice: None,
        };
        let tw_val = serde_json::to_value(&tw).unwrap();
        assert_eq!(tw_val["action"], "switch_to");
        assert_eq!(tw_val["stream"]["user_login"], "shroud");

        let kick_row = crate::models::provider_stream::ProviderStream {
            provider: "kick".into(),
            key: "kick:xqc".into(),
            id: String::new(),
            user_id: "1".into(),
            user_login: "xqc".into(),
            user_name: "xQc".into(),
            title: "Live".into(),
            viewer_count: 1000,
            game_id: String::new(),
            game_name: "Just Chatting".into(),
            category_thumbnail: None,
            thumbnail_url: String::new(),
            started_at: String::new(),
            profile_image_url: None,
            is_live: true,
            watch_url: "https://kick.com/xqc".into(),
            tags: None,
        };
        let kick = OfflineDecision::SwitchTo {
            stream: DiscoverRow::Provider(kick_row),
            notice: None,
        };
        let kick_val = serde_json::to_value(&kick).unwrap();
        assert_eq!(kick_val["action"], "switch_to");
        assert_eq!(kick_val["stream"]["provider"], "kick");
        assert_eq!(kick_val["stream"]["user_login"], "xqc");
    }
}
