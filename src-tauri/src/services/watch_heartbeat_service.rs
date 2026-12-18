//! Core parity watch heartbeat.
//!
//! Reports what the official web player reports: one minute-watched event per
//! minute for the channel the user is watching while it plays, plus an optional
//! second points-only heartbeat for a second live, playing Twitch tile in
//! MultiNook (matching two browser tabs for Twitch's 2-channel points cap,
//! while keeping drops strictly on the focused tile so Twitch's 1-channel drops
//! cap never stalls).
//!
//! The minute goes out on both watch-reporting paths for the primary channel,
//! because spade ingestion is split: the `sendSpadeEvents` GraphQL mutation
//! credits drop progress but not channel points, while the legacy spade
//! track endpoint still credits channel points but not drops. Reporting on
//! one path only silently stops the other kind of crediting. Drop progress also
//! needs that stream's segments requested for the viewer, which `drop_playback`
//! does alongside it for the primary channel only.
//!
//! The secondary MultiNook target sends ONLY the legacy points heartbeat, never
//! touches drops or `drop_playback`, and automatically yields whenever the
//! Autopilot plugin is actively using a background slot (channel points or
//! drops mining), so the account never exceeds Twitch's 2-channel cap.
//!
//! The primary target follows the active-channel chokepoints (stream start and
//! stop, and MultiNook's focused tile through `watch_session::set_grid_focus`).
//! Playback state is optimistic on a new target (streams autoplay) and
//! corrected by the player's playing and pause events.

use anyhow::{anyhow, Result};
use base64::engine::general_purpose;
use base64::Engine;
use chrono::Utc;
use flate2::write::GzEncoder;
use flate2::Compression;
use log::{debug, info, warn};
use reqwest::Client;
use serde_json::json;
use std::io::Write;
use std::sync::atomic::{AtomicBool, AtomicU8, Ordering};
use std::sync::{Arc, OnceLock};
use std::time::{Duration, Instant};
use tokio::sync::RwLock;

use crate::rt::AppHandle;
use crate::services::drops_auth_service::DropsAuthService;

const CLIENT_ID: &str = env!("TWITCH_ANDROID_CLIENT_ID");

/// Legacy spade ingestion endpoint. Accepts the same minute-watched event as
/// the GraphQL mutation but feeds the pipeline that credits channel points.
const SPADE_URL: &str = "https://spade.twitch.tv/track";

/// How often the broadcast id and game info are re-resolved. Streams that
/// restart get a new broadcast id; the official player re-learns it too.
const BROADCAST_REFRESH: Duration = Duration::from_secs(900);

#[derive(Clone)]
struct WatchTarget {
    channel_id: String,
    login: String,
    broadcast_id: Option<String>,
    game_id: String,
    game_name: String,
    broadcast_checked_at: Option<Instant>,
}

pub struct WatchHeartbeatService {
    client: Client,
    app: OnceLock<AppHandle>,
    target: RwLock<Option<WatchTarget>>,
    /// Second live, playing Twitch tile in MultiNook: channel points only
    /// (never drops or `drop_playback`), yielding while Autopilot holds a slot.
    secondary_target: RwLock<Option<WatchTarget>>,
    playing: AtomicBool,
    /// (drops token, resolved user id). Keyed by the token so a drops re-login
    /// as a different account re-derives the id instead of serving a stale one.
    cached_user_id: RwLock<Option<(String, String)>>,
    loop_started: AtomicBool,
    /// The last result of each report, so a release log says it once per change.
    drops_outcome: AtomicU8,
    points_outcome: AtomicU8,
    secondary_outcome: AtomicU8,
    /// Whether the on-screen stream last reported drops (`OUTCOME_OK`) or held
    /// them for Autopilot (`OUTCOME_YIELDED`).
    #[cfg(desktop)]
    slot_outcome: AtomicU8,
    /// Woken whenever what the segment traffic follows may have changed
    /// (target or playing), so drop_playback waits instead of polling.
    follow_changed: tokio::sync::Notify,
    /// One stream-info read at a time: the minute tick and `resolve_now`
    /// share it, and the second adopts the first's answer.
    resolve_lock: tokio::sync::Mutex<()>,
}

/// The channel the heartbeat follows and the game its stream info named, as
/// `services::watch_drops` reads it.
#[derive(Debug, Clone, Default, PartialEq)]
pub struct Earning {
    pub channel_id: String,
    pub login: String,
    pub game_id: String,
    pub game_name: String,
}

/// A report's outcome, for the once-per-change log.
const OUTCOME_UNKNOWN: u8 = 0;
const OUTCOME_OK: u8 = 1;
const OUTCOME_REFUSED: u8 = 2;
const OUTCOME_FAILED: u8 = 3;
const OUTCOME_SKIPPED: u8 = 4;
const OUTCOME_NOT_LIVE: u8 = 5;
const OUTCOME_NO_LOOKUP: u8 = 6;
const OUTCOME_YIELDED: u8 = 7;

/// True when `outcome` differs from the last one stored in `slot`.
fn changed(slot: &AtomicU8, outcome: u8) -> bool {
    slot.swap(outcome, Ordering::Relaxed) != outcome
}

/// Pure: whether the legacy spade points ping must be held so Twitch does not
/// let a drops-enabled on-screen channel (even one whose drops are already
/// claimed) contend for the account's single drop-credit slot while Autopilot
/// collects on another channel. Non-drops streams always keep earning points.
#[cfg(any(desktop, test))]
fn should_hold_legacy_points(reports_drops: bool, drops_enabled_stream: bool) -> bool {
    !reports_drops && drops_enabled_stream
}

impl WatchHeartbeatService {
    pub fn new() -> Self {
        Self {
            client: crate::services::http::client().clone(),
            app: OnceLock::new(),
            target: RwLock::new(None),
            secondary_target: RwLock::new(None),
            playing: AtomicBool::new(false),
            cached_user_id: RwLock::new(None),
            loop_started: AtomicBool::new(false),
            drops_outcome: AtomicU8::new(OUTCOME_UNKNOWN),
            points_outcome: AtomicU8::new(OUTCOME_UNKNOWN),
            secondary_outcome: AtomicU8::new(OUTCOME_UNKNOWN),
            #[cfg(desktop)]
            slot_outcome: AtomicU8::new(OUTCOME_UNKNOWN),
            follow_changed: tokio::sync::Notify::new(),
            resolve_lock: tokio::sync::Mutex::new(()),
        }
    }

    /// Gives the heartbeat loop access to `AppState` (used on desktop to yield
    /// MultiNook's secondary points slot while Autopilot holds a background slot).
    pub fn set_app_handle(&self, app: AppHandle) {
        let _ = self.app.set(app);
    }

    /// The main player is playing (earning), as the earning gate last said.
    pub fn is_playing(&self) -> bool {
        self.playing.load(Ordering::SeqCst)
    }

    /// The channel followed now, with the game its stream info last named.
    pub async fn earning(&self) -> Option<Earning> {
        self.target.read().await.as_ref().map(|t| Earning {
            channel_id: t.channel_id.clone(),
            login: t.login.clone(),
            game_id: t.game_id.clone(),
            game_name: t.game_name.clone(),
        })
    }

    /// Resolve the target's stream info now, unless it is fresh; a read in
    /// flight is waited for and its answer kept (no second request).
    pub async fn resolve_now(&self) {
        let (token, is_drops_token) = match DropsAuthService::get_token().await {
            Ok(t) => (t, true),
            Err(_) => match crate::services::twitch_service::TwitchService::get_token().await {
                Ok(t) => (t, false),
                Err(_) => return,
            },
        };
        let Some(mut target) = self.target.read().await.clone() else { return };
        let stale = target.broadcast_checked_at.map(|at| at.elapsed() > BROADCAST_REFRESH).unwrap_or(true);
        if stale {
            let _ = self.refresh_stream_info(&mut target, &token, is_drops_token).await;
        }
    }

    /// A newer game for the followed channel (a `channel.update`): the minute
    /// payload names it from now on.
    pub async fn set_game(&self, channel_id: &str, game_id: String, game_name: String) {
        if let Some(t) = self.target.write().await.as_mut().filter(|t| t.channel_id == channel_id) {
            t.game_id = game_id;
            t.game_name = game_name;
        }
    }

    /// Spawns the 60-second tick loop (idempotent). Ticks no-op while there
    /// is no target or playback is paused, so an idle app sends nothing.
    pub fn start(self: &Arc<Self>) {
        if self.loop_started.swap(true, Ordering::SeqCst) {
            return;
        }
        // Drop minutes also need the stream's segments requested for this
        // viewer; that traffic follows the same target and playing flag.
        tauri::async_runtime::spawn(crate::services::drop_playback::run(
            self.client.clone(),
            self.clone(),
        ));
        let service = self.clone();
        tauri::async_runtime::spawn(async move {
            let mut tick = tokio::time::interval(Duration::from_secs(60));
            tick.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Delay);
            // Consume the immediate first tick: the first minute-watched
            // lands about a minute after watching starts, like the web player.
            tick.tick().await;
            loop {
                tick.tick().await;
                service.tick().await;
            }
        });
    }

    /// Points the heartbeat at the channel now on screen. Returns the
    /// previously targeted channel id (None on a fresh start, unchanged
    /// target returns its own id). Optimistically marks playback active;
    /// the player's pause event corrects that within the same tick window.
    pub async fn set_target(&self, channel_id: String, login: String) -> Option<String> {
        let mut target = self.target.write().await;
        let previous = target.as_ref().map(|t| t.channel_id.clone());
        if previous.as_deref() != Some(channel_id.as_str()) {
            *target = Some(WatchTarget {
                channel_id: channel_id.clone(),
                login,
                broadcast_id: None,
                game_id: String::new(),
                game_name: String::new(),
                broadcast_checked_at: None,
            });
        }
        drop(target);
        // Never heartbeat the same channel on both slots.
        {
            let mut sec = self.secondary_target.write().await;
            if sec.as_ref().is_some_and(|s| s.channel_id == channel_id) {
                *sec = None;
            }
        }
        self.playing.store(true, Ordering::SeqCst);
        self.follow_changed.notify_one();
        crate::services::watch_drops::poke();
        self.announce_viewer();
        previous
    }

    /// Points MultiNook's second channel-points slot at another live, playing
    /// Twitch tile (no drops, no `drop_playback`). No-op if it matches the
    /// primary channel or is already set to the same channel.
    pub async fn set_secondary_target(&self, channel_id: String, login: String) {
        if self
            .target
            .read()
            .await
            .as_ref()
            .is_some_and(|t| t.channel_id == channel_id)
        {
            *self.secondary_target.write().await = None;
            return;
        }
        let mut sec = self.secondary_target.write().await;
        if sec.as_ref().map(|t| t.channel_id.as_str()) != Some(channel_id.as_str()) {
            *sec = Some(WatchTarget {
                channel_id,
                login,
                broadcast_id: None,
                game_id: String::new(),
                game_name: String::new(),
                broadcast_checked_at: None,
            });
            self.secondary_outcome
                .store(OUTCOME_UNKNOWN, Ordering::Relaxed);
        }
    }

    /// Clears MultiNook's second channel-points slot.
    pub async fn clear_secondary_target(&self) {
        let mut sec = self.secondary_target.write().await;
        if sec.take().is_some() {
            self.secondary_outcome
                .store(OUTCOME_UNKNOWN, Ordering::Relaxed);
        }
    }

    /// Stops reporting entirely (stream closed). Returns the channel id that
    /// was being watched, if any.
    pub async fn clear_target(&self) -> Option<String> {
        self.playing.store(false, Ordering::SeqCst);
        let previous = self.target.write().await.take().map(|t| t.channel_id);
        *self.secondary_target.write().await = None;
        self.secondary_outcome
            .store(OUTCOME_UNKNOWN, Ordering::Relaxed);
        self.follow_changed.notify_one();
        crate::services::watch_drops::poke();
        self.announce_viewer();
        previous
    }

    /// Player playback state: true on playing, false on pause. Heartbeats
    /// only happen while true.
    pub fn set_playing(&self, playing: bool) {
        // Logged on each flip: watching earns nothing while this is false.
        if self.playing.swap(playing, Ordering::SeqCst) != playing {
            info!("[Heartbeat] main player playing={playing}");
            self.follow_changed.notify_one();
            crate::services::watch_drops::poke();
            self.announce_viewer();
        }
    }

    /// The channel on screen while it plays: its id and login.
    async fn playing_channel(&self) -> Option<(String, String)> {
        if !self.playing.load(Ordering::SeqCst) {
            return None;
        }
        self.target
            .read()
            .await
            .as_ref()
            .map(|t| (t.channel_id.clone(), t.login.clone()))
    }

    /// The channel on screen while it plays and its stream may report drop
    /// time, which segment traffic follows.
    async fn drop_reporting_login(&self) -> Option<String> {
        let (channel_id, login) = self.playing_channel().await?;
        self.reports_drops(&channel_id, &login).await.then_some(login)
    }

    /// Wakes whatever follows the on-screen channel to judge it again.
    pub fn wake_follow(&self) {
        self.follow_changed.notify_one();
    }

    /// Whether the on-screen stream reports drop time now: false while Autopilot
    /// collects elsewhere and this stream earns nothing itself. Phones always
    /// report. Logged once per change.
    async fn reports_drops(&self, channel_id: &str, login: &str) -> bool {
        #[cfg(desktop)]
        if let Some(app) = self.app.get() {
            let verdict = crate::services::drop_slot::reports_drops_now(app, channel_id, login).await;
            let outcome = if verdict.reports { OUTCOME_OK } else { OUTCOME_YIELDED };
            let before = self.slot_outcome.swap(outcome, Ordering::Relaxed);
            if before != outcome {
                if !verdict.reports {
                    if verdict.game.is_empty() {
                        info!("[Heartbeat] drops held for Autopilot");
                    } else {
                        info!(
                            "[Heartbeat] drops held for Autopilot while it collects {}",
                            verdict.game
                        );
                    }
                } else if before == OUTCOME_YIELDED {
                    info!("[Heartbeat] drops reporting again for {login}");
                }
            }
            return verdict.reports;
        }
        let _ = (channel_id, login);
        true
    }

    #[cfg(desktop)]
    fn announce_viewer(&self) {
        if let Some(app) = self.app.get().cloned() {
            tauri::async_runtime::spawn(async move {
                crate::plugin_host::events::push_viewer_watching(&app, false).await;
            });
        }
    }

    #[cfg(not(desktop))]
    fn announce_viewer(&self) {}

    async fn tick(&self) {
        self.tick_primary().await;
        self.tick_secondary().await;
    }

    async fn tick_primary(&self) {
        if !self.playing.load(Ordering::SeqCst) {
            return;
        }
        let snapshot = { self.target.read().await.clone() };
        let Some(mut target) = snapshot else {
            return;
        };
        let (token, is_drops_token) = match DropsAuthService::get_token().await {
            Ok(t) => (t, true),
            Err(_) => match crate::services::twitch_service::TwitchService::get_token().await {
                Ok(t) => (t, false),
                Err(_) => {
                    if changed(&self.drops_outcome, OUTCOME_SKIPPED) {
                        info!("[Heartbeat] not reporting {}: no Twitch or Drops sign-in", target.login);
                    }
                    return;
                }
            },
        };

        // Resolve or refresh the broadcast id and game info.
        let stale = target
            .broadcast_checked_at
            .map(|at| at.elapsed() > BROADCAST_REFRESH)
            .unwrap_or(true);
        if stale && !self.refresh_stream_info(&mut target, &token, is_drops_token).await {
            return;
        }
        let Some(broadcast_id) = target.broadcast_id.clone() else {
            return;
        };

        // Each result is logged at info once per change, so a release build
        // shows when reporting starts, stops being accepted, or fails.
        // Drops spade events require a Drops credential; channel points via
        // legacy spade still run with the viewer's regular Twitch login so
        // Ad-Free playback keeps earning points without a separate Drops auth (SN-520).
        let reports_drops = self.reports_drops(&target.channel_id, &target.login).await;
        if is_drops_token && reports_drops {
            match self
                .send_minute_watched(&target, &broadcast_id, &token)
                .await
            {
                Ok(true) => {
                    if changed(&self.drops_outcome, OUTCOME_OK) {
                        info!("[Heartbeat] drops minute-watched accepted for {} ({})", target.login, target.channel_id);
                    }
                }
                Ok(false) => {
                    if changed(&self.drops_outcome, OUTCOME_REFUSED) {
                        info!("[Heartbeat] drops minute-watched not accepted for {}", target.login);
                    }
                }
                Err(e) => {
                    if changed(&self.drops_outcome, OUTCOME_FAILED) {
                        warn!("[Heartbeat] send failed for {}: {e}", target.login);
                    }
                }
            }
        } else {
            self.drops_outcome.store(OUTCOME_YIELDED, Ordering::Relaxed);
        }

        // Twitch's legacy spade `minute-watched` endpoint (used for channel
        // points) still carries user_id + channel_id and contends for Twitch's
        // single drop-credit slot when sent for ANY drops-enabled stream (even
        // one whose campaign is already claimed). Hold it while Autopilot owns
        // the drop slot on another channel; non-drops streams keep earning points.
        #[cfg(desktop)]
        if should_hold_legacy_points(
            reports_drops,
            crate::services::watch_drops::has_drops_campaign_for(
                &target.channel_id,
                &target.login,
                &target.game_id,
                &target.game_name,
            ),
        ) {
            if changed(&self.points_outcome, OUTCOME_YIELDED) {
                let autopilot_target = if let Some(app) = self.app.get() {
                    let slot = crate::services::background_mode::autopilot_slot(app).await;
                    slot.game_name
                        .filter(|g| !g.is_empty())
                        .or(slot.channel_login)
                        .unwrap_or_else(|| "drops".to_string())
                } else {
                    "drops".to_string()
                };
                info!(
                    "[Heartbeat] points minute-watched held for drops-enabled {} while Autopilot collects {}",
                    target.login, autopilot_target
                );
            }
            return;
        }

        let legacy_res = match self
            .send_minute_watched_legacy(&target, &broadcast_id, &token)
            .await
        {
            Ok(v) => Ok(v),
            Err(first_err) if is_drops_token => {
                // If the Drops token expired/revoked and failed oauth2/validate,
                // fall back to the viewer's regular Twitch OAuth token so
                // channel points keep earning under Ad-Free (SN-520).
                if let Ok(web_token) = crate::services::twitch_service::TwitchService::get_token().await {
                    self.send_minute_watched_legacy(&target, &broadcast_id, &web_token)
                        .await
                } else {
                    Err(first_err)
                }
            }
            Err(e) => Err(e),
        };
        match legacy_res {
            Ok(true) => {
                if changed(&self.points_outcome, OUTCOME_OK) {
                    info!("[Heartbeat] points minute-watched accepted for {} ({})", target.login, target.channel_id);
                }
            }
            Ok(false) => {
                if changed(&self.points_outcome, OUTCOME_REFUSED) {
                    info!("[Heartbeat] points minute-watched rejected for {}", target.login);
                }
            }
            Err(e) => {
                if changed(&self.points_outcome, OUTCOME_FAILED) {
                    warn!("[Heartbeat] points send failed for {}: {e}", target.login);
                }
            }
        }
    }

    /// Points-only heartbeat for MultiNook's second playing Twitch tile. Never
    /// reports drops or drives `drop_playback`, and yields whenever Autopilot
    /// holds a background slot so the account stays within Twitch's 2-channel
    /// points cap.
    async fn tick_secondary(&self) {
        let Some(mut target) = self.secondary_target.read().await.clone() else {
            return;
        };
        if self
            .target
            .read()
            .await
            .as_ref()
            .is_some_and(|p| p.channel_id == target.channel_id)
        {
            return;
        }
        #[cfg(desktop)]
        if let Some(app) = self.app.get() {
            if crate::services::background_mode::autopilot_using_background_slot(app).await {
                if changed(&self.secondary_outcome, OUTCOME_YIELDED) {
                    info!(
                        "[Heartbeat] secondary points for {} yielded to Autopilot",
                        target.login
                    );
                }
                return;
            }
        }
        let (token, is_drops_token) = match DropsAuthService::get_token().await {
            Ok(t) => (t, true),
            Err(_) => match crate::services::twitch_service::TwitchService::get_token().await {
                Ok(t) => (t, false),
                Err(_) => {
                    if changed(&self.secondary_outcome, OUTCOME_SKIPPED) {
                        info!(
                            "[Heartbeat] not reporting secondary {}: no Twitch or Drops sign-in",
                            target.login
                        );
                    }
                    return;
                }
            },
        };
        let stale = target
            .broadcast_checked_at
            .map(|at| at.elapsed() > BROADCAST_REFRESH)
            .unwrap_or(true);
        if stale && !self.refresh_secondary_stream_info(&mut target, &token, is_drops_token).await {
            return;
        }
        let Some(broadcast_id) = target.broadcast_id.clone() else {
            return;
        };
        let legacy_res = match self
            .send_minute_watched_legacy(&target, &broadcast_id, &token)
            .await
        {
            Ok(v) => Ok(v),
            Err(first_err) if is_drops_token => {
                // If the Drops token expired/revoked and failed oauth2/validate,
                // fall back to the viewer's regular Twitch OAuth token so
                // channel points keep earning under Ad-Free (SN-520).
                if let Ok(web_token) = crate::services::twitch_service::TwitchService::get_token().await {
                    self.send_minute_watched_legacy(&target, &broadcast_id, &web_token)
                        .await
                } else {
                    Err(first_err)
                }
            }
            Err(e) => Err(e),
        };
        match legacy_res {
            Ok(true) => {
                if changed(&self.secondary_outcome, OUTCOME_OK) {
                    info!(
                        "[Heartbeat] secondary points minute-watched accepted for {} ({})",
                        target.login, target.channel_id
                    );
                }
            }
            Ok(false) => {
                if changed(&self.secondary_outcome, OUTCOME_REFUSED) {
                    info!(
                        "[Heartbeat] secondary points minute-watched rejected for {}",
                        target.login
                    );
                }
            }
            Err(e) => {
                if changed(&self.secondary_outcome, OUTCOME_FAILED) {
                    warn!(
                        "[Heartbeat] secondary points send failed for {}: {e}",
                        target.login
                    );
                }
            }
        }
    }

    async fn refresh_secondary_stream_info(&self, target: &mut WatchTarget, token: &str, is_drops_token: bool) -> bool {
        match self.fetch_stream_info(&target.channel_id, token, is_drops_token).await {
            Ok(Some((broadcast_id, game_id, game_name))) => {
                target.broadcast_id = Some(broadcast_id);
                target.game_id = game_id;
                target.game_name = game_name;
                target.broadcast_checked_at = Some(Instant::now());
            }
            Ok(None) => {
                if changed(&self.secondary_outcome, OUTCOME_NOT_LIVE) {
                    info!(
                        "[Heartbeat] secondary {} not live per GetStreamInfo; nothing to report",
                        target.login
                    );
                }
                target.broadcast_id = None;
                target.broadcast_checked_at = Some(Instant::now());
            }
            Err(e) => {
                if changed(&self.secondary_outcome, OUTCOME_NO_LOOKUP) {
                    warn!(
                        "[Heartbeat] secondary stream info for {} failed, retrying each tick: {e}",
                        target.login
                    );
                } else {
                    debug!(
                        "[Heartbeat] secondary stream info fetch failed, retrying next tick: {e}"
                    );
                }
            }
        }
        let mut current = self.secondary_target.write().await;
        match current.as_mut() {
            Some(t) if t.channel_id == target.channel_id => {
                *t = target.clone();
                true
            }
            _ => false,
        }
    }

    /// Resolve the broadcast id and game, and write them back unless the
    /// target moved on (false then). One at a time: a resolve that finished
    /// while this one waited is adopted. The game is the newest seen for the
    /// channel, judged from when this read was asked for.
    async fn refresh_stream_info(&self, target: &mut WatchTarget, token: &str, is_drops_token: bool) -> bool {
        let _one = self.resolve_lock.lock().await;
        match self.target.read().await.as_ref().filter(|t| t.channel_id == target.channel_id) {
            Some(current) if current.broadcast_checked_at.is_some_and(|at| at.elapsed() <= BROADCAST_REFRESH) => {
                *target = current.clone();
                return true;
            }
            Some(_) => {}
            None => return false,
        }
        let asked_at = Instant::now();
        match self.fetch_stream_info(&target.channel_id, token, is_drops_token).await {
            Ok(Some((broadcast_id, game_id, game_name))) => {
                crate::services::watch_drops::saw_game(&target.channel_id, &game_id, &game_name, asked_at);
                let (game_id, game_name) =
                    crate::services::watch_drops::newest_game(&target.channel_id, asked_at, game_id, game_name);
                target.broadcast_id = Some(broadcast_id);
                target.game_id = game_id;
                target.game_name = game_name;
                target.broadcast_checked_at = Some(Instant::now());
            }
            Ok(None) => {
                // Channel is not live (offline, VOD, or ended). Nothing
                // to report; re-check on the next stale window.
                if changed(&self.drops_outcome, OUTCOME_NOT_LIVE) {
                    info!("[Heartbeat] {} not live per GetStreamInfo; nothing to report", target.login);
                }
                target.broadcast_id = None;
                target.broadcast_checked_at = Some(Instant::now());
            }
            Err(e) => {
                // Deliberately does NOT stamp broadcast_checked_at. Doing
                // so treats "could not ask" as "asked, and the answer is
                // still good", which pins a stale broadcast id for another
                // full refresh window and lets a repeatedly-failing lookup
                // extend that window indefinitely. On a phone connection
                // this is a likely branch, not an exotic one. Leaving the
                // mark alone retries on the next tick instead.
                if changed(&self.drops_outcome, OUTCOME_NO_LOOKUP) {
                    warn!("[Heartbeat] stream info for {} failed, retrying each tick: {e}", target.login);
                } else {
                    debug!("[Heartbeat] stream info fetch failed, retrying next tick: {e}");
                }
            }
        }
        // Write back the refreshed snapshot unless the target moved on, with
        // any game seen since this read was asked for.
        let mut current = self.target.write().await;
        match current.as_mut() {
            Some(t) if t.channel_id == target.channel_id => {
                let (game_id, game_name) = crate::services::watch_drops::newest_game(
                    &target.channel_id,
                    asked_at,
                    target.game_id.clone(),
                    target.game_name.clone(),
                );
                target.game_id = game_id;
                target.game_name = game_name;
                *t = target.clone();
                true
            }
            _ => false,
        }
    }

    /// One GQL read: the live broadcast id plus game info for the payload.
    /// Returns None when the channel is not currently live.
    async fn fetch_stream_info(
        &self,
        channel_id: &str,
        token: &str,
        is_drops_token: bool,
    ) -> Result<Option<(String, String, String)>> {
        let query = r#"
        query GetStreamInfo($channelID: ID!) {
            user(id: $channelID) {
                stream {
                    id
                    game { id name }
                }
            }
        }
        "#;
        let mut req = self
            .client
            .post("https://gql.twitch.tv/gql")
            .header(
                "Client-Id",
                if is_drops_token {
                    CLIENT_ID
                } else {
                    env!("TWITCH_WEB_CLIENT_ID")
                },
            );
        if is_drops_token {
            req = req.header("Authorization", format!("OAuth {token}"));
        }
        let response = req
            .json(&json!({ "query": query, "variables": { "channelID": channel_id } }))
            .timeout(Duration::from_secs(10))
            .send()
            .await?;
        let response = if is_drops_token && response.status() == reqwest::StatusCode::UNAUTHORIZED {
            // An expired Drops token returns 401 with no stream data; retry
            // anonymously with the web client ID so we don't misread a live
            // stream as offline for 5 minutes (SN-520).
            self.client
                .post("https://gql.twitch.tv/gql")
                .header("Client-Id", env!("TWITCH_WEB_CLIENT_ID"))
                .json(&json!({ "query": query, "variables": { "channelID": channel_id } }))
                .timeout(Duration::from_secs(10))
                .send()
                .await?
        } else {
            response
        };
        let body: serde_json::Value = response.json().await?;
        let stream = &body["data"]["user"]["stream"];
        let Some(id) = stream["id"].as_str() else {
            return Ok(None);
        };
        Ok(Some((
            id.to_string(),
            stream["game"]["id"]
                .as_str()
                .unwrap_or_default()
                .to_string(),
            stream["game"]["name"]
                .as_str()
                .unwrap_or_default()
                .to_string(),
        )))
    }

    async fn user_id(&self, token: &str) -> Result<String> {
        if let Some((cached_token, id)) = self.cached_user_id.read().await.as_ref() {
            if cached_token == token {
                return Ok(id.clone());
            }
        }
        let response = self
            .client
            .get("https://id.twitch.tv/oauth2/validate")
            .header("Authorization", format!("OAuth {token}"))
            .timeout(Duration::from_secs(10))
            .send()
            .await?;
        let body: serde_json::Value = response.json().await?;
        let id = body["user_id"]
            .as_str()
            .ok_or_else(|| anyhow!("token validation returned no user id"))?
            .to_string();
        *self.cached_user_id.write().await = Some((token.to_string(), id.clone()));
        Ok(id)
    }

    /// Send a request, retrying once on a transport error. The heartbeat fires
    /// only once every 60s, so any keep-alive connection in the pool has usually
    /// been closed by the host in between; the first reuse then fails with
    /// "error sending request for url" and a retry on a fresh connection goes
    /// through. Only transport errors are retried (a real HTTP status comes back
    /// as Ok and is handled by the caller); the request is non-idempotent but a
    /// duplicate minute-watched is harmless (Twitch dedupes by client_time).
    async fn send_once_retrying<F>(make: F) -> reqwest::Result<reqwest::Response>
    where
        F: Fn() -> reqwest::RequestBuilder,
    {
        match make().send().await {
            Ok(resp) => Ok(resp),
            Err(_) => {
                tokio::time::sleep(Duration::from_millis(250)).await;
                make().send().await
            }
        }
    }

    /// The watch report for the on-screen channel: one minute-watched event sent
    /// on two transports — the raw spade ingest POST first (primary), then the
    /// `sendSpadeEvents` GraphQL mutation as a backup — so drop progress advances
    /// reliably. true when either is accepted (204).
    async fn send_minute_watched(
        &self,
        target: &WatchTarget,
        broadcast_id: &str,
        token: &str,
    ) -> Result<bool> {
        let user_id = self.user_id(token).await?;
        let inner_payload = json!([{
            "event": "minute-watched",
            "properties": {
                "broadcast_id": broadcast_id,
                "channel_id": target.channel_id,
                "channel": target.login,
                "client_time": Utc::now().format("%Y-%m-%dT%H:%M:%S%.3fZ").to_string(),
                "game": target.game_name,
                "game_id": target.game_id,
                "hidden": false,
                "is_live": true,
                "live": true,
                "logged_in": true,
                "minutes_logged": 1,
                "muted": false,
                "user_id": user_id
            }
        }]);
        let minified = serde_json::to_string(&inner_payload)?;

        // PRIMARY drops transport: the raw form POST straight to the spade ingest
        // endpoint (plain base64, no gzip, no Client-Integrity) — the path that
        // credits reliably. Mirrors the Autopilot plugin's watch report.
        let encoded = general_purpose::STANDARD.encode(minified.as_bytes());
        let spade_ok = match Self::send_once_retrying(|| {
            self.client
                .post(SPADE_URL)
                .form(&[("data", encoded.as_str())])
                .timeout(Duration::from_secs(15))
        })
        .await
        {
            Ok(resp) => resp.status().as_u16() == 204,
            Err(_) => false,
        };

        // BACKUP drops transport: the sendSpadeEvents GraphQL mutation (gzip+b64),
        // kept as a safety net in case the raw post ever stops crediting.
        let mut gz = GzEncoder::new(Vec::new(), Compression::default());
        gz.write_all(minified.as_bytes())?;
        let g64 = general_purpose::STANDARD.encode(gz.finish()?);
        let mutation = json!({
            "query": "\n mutation SendEvents($input: SendSpadeEventsInput!) {\n sendSpadeEvents(input: $input) {\n statusCode\n}\n}\n",
            "variables": {
                "input": { "data": g64, "repository": "twilight", "encoding": "GZIP_B64" }
            }
        });
        let gql_ok = match Self::send_once_retrying(|| {
            self.client
                .post("https://gql.twitch.tv/gql")
                .header("Client-ID", CLIENT_ID)
                .header("Authorization", format!("OAuth {token}"))
                .header("Origin", "https://www.twitch.tv")
                .header("Referer", "https://www.twitch.tv")
                .header("Accept-Language", "en-US")
                .json(&mutation)
                .timeout(Duration::from_secs(15))
        })
        .await
        {
            Ok(resp) if resp.status().is_success() => {
                let body: serde_json::Value = resp.json().await.unwrap_or(json!({}));
                body["data"]["sendSpadeEvents"]["statusCode"].as_i64() == Some(204)
            }
            _ => false,
        };

        Ok(spade_ok || gql_ok)
    }

    /// The same watched minute on the legacy spade track endpoint, which is
    /// the path that credits channel points. Field set matches the payload
    /// the channel-points service has verified against this endpoint;
    /// `location` and `player` are required there and absent from the GQL
    /// event. Plain base64, form-encoded, no gzip. HTTP 204 means accepted.
    async fn send_minute_watched_legacy(
        &self,
        target: &WatchTarget,
        broadcast_id: &str,
        token: &str,
    ) -> Result<bool> {
        let user_id = self.user_id(token).await?;
        let payload = json!([{
            "event": "minute-watched",
            "properties": {
                "broadcast_id": broadcast_id,
                "channel_id": target.channel_id,
                "channel": target.login,
                "hidden": false,
                "live": true,
                "location": "channel",
                "logged_in": true,
                "muted": false,
                "player": "site",
                "user_id": user_id
            }
        }]);
        let encoded = general_purpose::STANDARD.encode(serde_json::to_string(&payload)?.as_bytes());
        let response = Self::send_once_retrying(|| {
            self.client
                .post(SPADE_URL)
                .form(&[("data", encoded.as_str())])
                .timeout(Duration::from_secs(15))
        })
        .await?;
        Ok(response.status().as_u16() == 204)
    }
}

impl crate::services::drop_playback::Follow for WatchHeartbeatService {
    async fn following(&self) -> Option<String> {
        self.drop_reporting_login().await
    }

    async fn changed(&self) {
        self.follow_changed.notified().await
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn secondary_target_never_duplicates_primary_and_clears_with_it() {
        let svc = WatchHeartbeatService::new();
        svc.set_target("1".into(), "ludwig".into()).await;
        svc.set_secondary_target("2".into(), "streamdatabase".into())
            .await;
        assert_eq!(
            svc.secondary_target
                .read()
                .await
                .as_ref()
                .map(|t| t.channel_id.as_str()),
            Some("2")
        );

        // Moving primary onto the secondary channel clears secondary.
        svc.set_target("2".into(), "streamdatabase".into()).await;
        assert!(svc.secondary_target.read().await.is_none());

        // Setting secondary to primary is ignored.
        svc.set_secondary_target("2".into(), "streamdatabase".into())
            .await;
        assert!(svc.secondary_target.read().await.is_none());

        // Setting a distinct secondary works, and clear_target wipes both.
        svc.set_secondary_target("1".into(), "ludwig".into()).await;
        assert_eq!(
            svc.secondary_target
                .read()
                .await
                .as_ref()
                .map(|t| t.channel_id.as_str()),
            Some("1")
        );
        svc.clear_target().await;
        assert!(svc.target.read().await.is_none());
        assert!(svc.secondary_target.read().await.is_none());
    }

    fn fn_body(src: &str, signature: &str, until: &str) -> String {
        let from = src.find(signature).unwrap_or_else(|| panic!("`{signature}` not found"));
        let rest = &src[from..];
        let to = rest[signature.len()..]
            .find(until)
            .map(|i| i + signature.len())
            .unwrap_or_else(|| panic!("`{until}` not found after `{signature}`"));
        rest[..to].to_string()
    }

    #[test]
    fn the_drop_shaped_send_and_the_segment_follow_read_the_same_gate() {
        let src = include_str!("watch_heartbeat_service.rs").replace("\r\n", "\n");
        let send = fn_body(&src, "async fn tick_primary(", "async fn tick_secondary(");
        let send_at = send.find(".send_minute_watched(").expect("the drop-shaped send");
        let gate_at = send.find("self.reports_drops(").expect("tick_primary reads the gate");
        assert!(gate_at < send_at, "the gate decides before the drop-shaped send");

        let follow = fn_body(&src, "async fn following(", "async fn changed(");
        assert!(follow.contains("self.drop_reporting_login()"));
        let reading = fn_body(&src, "async fn drop_reporting_login(", "pub fn wake_follow(");
        assert!(reading.contains("self.reports_drops("));

        let gate = fn_body(&src, "async fn reports_drops(", "fn announce_viewer(");
        assert!(gate.contains("drop_slot::reports_drops_now("));
    }

    #[test]
    fn legacy_points_hold_only_for_drops_enabled_streams_while_autopilot_owns_the_slot() {
        // Autopilot owns the slot (`reports_drops == false`):
        assert!(
            should_hold_legacy_points(false, true),
            "drops-enabled stream must hold legacy spade so Twitch's single drop slot is not contested"
        );
        assert!(
            !should_hold_legacy_points(false, false),
            "non-drops stream still sends legacy spade so it keeps earning channel points"
        );
        // On-screen stream reports drops (Autopilot idle, same channel, or opted-in yield):
        assert!(!should_hold_legacy_points(true, true));
        assert!(!should_hold_legacy_points(true, false));

        let src = include_str!("watch_heartbeat_service.rs").replace("\r\n", "\n");
        let send = fn_body(&src, "async fn tick_primary(", "async fn tick_secondary(");
        let legacy_at = send.find(".send_minute_watched_legacy(").expect("the points send");
        let gate_end = send.find("self.drops_outcome.store(OUTCOME_YIELDED").expect("the held branch");
        let hold_check = send.find("should_hold_legacy_points(").expect("legacy points contention guard");
        assert!(
            gate_end < hold_check && hold_check < legacy_at,
            "non-drops streams still reach legacy points after the drop gate while drops-enabled streams return before it"
        );
    }

    #[tokio::test]
    async fn without_an_app_the_stream_reports_and_wake_follow_is_harmless() {
        let svc = WatchHeartbeatService::new();
        assert!(svc.reports_drops("1", "ludwig").await);
        svc.wake_follow();
        svc.set_target("1".into(), "ludwig".into()).await;
        assert_eq!(svc.drop_reporting_login().await.as_deref(), Some("ludwig"));
        svc.set_playing(false);
        assert_eq!(svc.drop_reporting_login().await, None);
    }
}
