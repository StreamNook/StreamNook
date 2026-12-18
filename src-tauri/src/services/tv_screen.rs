//! TV screen mode: while the phone mirrors to a TV, the stream plays full-frame
//! on the TV and the phone keeps chat. The same path serves a dual-screen
//! handheld (AYN Thor): the stream fills the other screen and the app, with
//! chat, stays on the one it is on.
//!
//! Mirroring alone shows the TV a picture of the whole phone, so a 16:9 stream
//! inside a ~20:9 phone screen fills about 65% of a 16:9 TV. Android lets an
//! app draw its own content on a mirrored display that carries
//! `FLAG_PRESENTATION` (an Android `Presentation`), at the TV's own size. Kotlin
//! (`TvScreen.kt`) watches for such a display and owns the Presentation and its
//! native player; this module decides WHAT it plays and WHEN, so the decision
//! survives the page and follows every stream start, restart and stop.
//!
//! The TV player plays the phone's own stream relay (the localhost playlist the
//! page would have played), so ad filtering, quality and every platform's relay
//! behave exactly as on the phone, and there is still one decoder: the page's
//! player is replaced by a card while the TV has the stream.
//!
//! Events:
//! - `tv-screen://state` the whole [`TvState`], on every change.
#![cfg(target_os = "android")]

use crate::rt::AppHandle;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::Mutex;
use tauri::{Emitter, Manager};

pub const STATE_EVENT: &str = "tv-screen://state";

/// How many streams the other screen holds at once. Each is its own decoder,
/// and the screen is small: past four a tile is a postage stamp.
pub const MAX_TILES: usize = 4;

/// The quality a tile is started at: a tile is a fraction of a 6-inch screen,
/// so 720p is more than it can show and keeps four decoders affordable.
const TILE_QUALITY: &str = "720p";

/// The id the phone's own stream carries when it is the only thing on the TV.
const SOLO_ID: &str = "solo";

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct TvDisplay {
    pub name: String,
    pub width: u32,
    pub height: u32,
    /// The device's own second screen (a dual-screen handheld such as the AYN
    /// Thor), not a mirrored TV. Shown even while Cast and mirroring are off.
    #[serde(default)]
    pub companion: bool,
}

/// One stream on the other screen, apart from the phone's own player.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TvTile {
    pub id: String,
    pub provider: String,
    pub login: String,
    pub title: String,
    /// "loading" | "playing" | "paused" | "buffering" | "idle"
    pub player: String,
    pub error: Option<String>,
    /// 0 to 1. Every tile has its own; several may be heard at once.
    pub volume: f32,
    pub muted: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TvState {
    /// The mirrored display a stream can be drawn on, while there is one.
    pub display: Option<TvDisplay>,
    /// Whether the app's own stream goes to that display. On a mirrored TV it
    /// starts on (off is plain mirroring); on a handheld's own second screen it
    /// starts off, so a stream stays on top until the viewer sends it down.
    /// Not persisted.
    pub enabled: bool,
    /// The TV is playing the stream now (the page shows the remote card).
    pub active: bool,
    /// The TV player: "loading" | "playing" | "paused" | "buffering" | "idle".
    pub player: String,
    pub error: Option<String>,
    /// Streams the viewer put on the other screen. While there are any they
    /// replace the phone's own stream there (which stays on the phone).
    pub tiles: Vec<TvTile>,
    /// The tile last tapped, whose player state the card reports.
    pub focused: Option<String>,
    /// The other screen shows the chat instead of any stream.
    pub chat: bool,
    /// Sound of the phone's own stream while it is the one on the other screen.
    pub solo_volume: f32,
    pub solo_muted: bool,
}

struct Inner {
    state: TvState,
    /// The phone relay's playlist for the stream on screen, if it is HLS.
    local_url: Option<String>,
    /// What the TV was last told to play, as (id, playlist) in screen order,
    /// and which of them had the sound.
    shown: Vec<(String, String)>,
    shown_focus: Option<String>,
    shown_chat: bool,
    /// Each tile's relay playlist, once its relay is up.
    tile_urls: HashMap<String, String>,
    /// Each tile's channel page, so it can be started again.
    tile_pages: HashMap<String, String>,
    /// The streams the chat replaced, put back when the chat closes.
    before_chat: Vec<(TvTile, String)>,
    next_tile: u64,
}

static INNER: Mutex<Option<Inner>> = Mutex::new(None);

fn with_inner<R>(f: impl FnOnce(&mut Inner) -> R) -> R {
    let mut guard = INNER.lock().unwrap_or_else(|e| e.into_inner());
    let inner = guard.get_or_insert_with(|| Inner {
        state: TvState {
            display: None,
            enabled: true,
            active: false,
            player: "idle".into(),
            error: None,
            tiles: Vec::new(),
            focused: None,
            chat: false,
            solo_volume: 1.0,
            solo_muted: false,
        },
        local_url: None,
        shown: Vec::new(),
        shown_focus: None,
        shown_chat: false,
        tile_urls: HashMap::new(),
        tile_pages: HashMap::new(),
        before_chat: Vec::new(),
        next_tile: 0,
    });
    f(inner)
}

pub fn state() -> TvState {
    with_inner(|i| i.state.clone())
}

fn emit(app: &AppHandle) {
    let _ = app.emit(STATE_EVENT, state());
}

/// A playlist the TV player can take: the relay's HLS, or an adapter's local
/// HLS. A clip (a direct MP4) and a cast placeholder are not.
fn playable(url: &str) -> bool {
    (url.starts_with("http://localhost") || url.starts_with("http://127.0.0.1")) && url.contains(".m3u8")
}

/// `start_stream` produced a stream (Some) or `stop_stream` ended it (None).
///
/// A stop is applied late: restarts and quality changes stop the stream and
/// start it again a moment later, and applying the stop at once flashed the
/// TV back to plain mirroring in between.
pub fn on_local_stream(url: Option<&str>) {
    let next = url.filter(|u| playable(u)).map(str::to_string);
    let stopped = next.is_none();
    with_inner(|i| i.local_url = next);
    let Some(app) = crate::services::cast_session::app() else { return };
    if !stopped {
        apply(&app);
        return;
    }
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(std::time::Duration::from_millis(1500)).await;
        let over = with_inner(|i| {
            let over = i.local_url.is_none();
            // The next stream starts on top again.
            if over && i.state.display.as_ref().is_some_and(|d| d.companion) {
                i.state.enabled = false;
            }
            over
        });
        if over {
            apply(&app);
        }
    });
}

/// From `TvScreen.kt`: a presentation display appeared, changed or went away.
pub(crate) fn on_display(app: &AppHandle, display: Option<TvDisplay>) {
    log::info!("[TvScreen] display {:?}", display);
    let gone = display.is_none();
    with_inner(|i| {
        if gone {
            // The next mirroring session starts in TV screen mode again.
            i.state.enabled = true;
        } else if i.state.display.is_none() && display.as_ref().is_some_and(|d| d.companion) {
            i.state.enabled = false;
        }
        i.state.display = display;
    });
    apply(app);
    if gone {
        // A screen that is only asleep reports as gone too, so its tiles get a
        // while to come back before their relays are given up.
        let app = app.clone();
        tauri::async_runtime::spawn(async move {
            tokio::time::sleep(std::time::Duration::from_secs(90)).await;
            if with_inner(|i| i.state.display.is_none() && !i.state.tiles.is_empty()) {
                clear_tiles(&app).await;
            }
        });
    }
}

/// From `TvScreen.kt`: the TV player's state.
pub(crate) fn on_player(app: &AppHandle, player: String, error: Option<String>) {
    with_inner(|i| {
        i.state.player = player;
        i.state.error = error;
    });
    emit(app);
}

/// From `TvScreen.kt`: one tile's player changed state.
pub(crate) fn on_tile_player(app: &AppHandle, id: String, player: String, error: Option<String>) {
    let known = with_inner(|i| {
        let Some(t) = i.state.tiles.iter_mut().find(|t| t.id == id) else { return false };
        t.player = player;
        t.error = error;
        true
    });
    if known {
        emit(app);
    }
}

/// From `TvScreen.kt`: the viewer tapped a tile on the other screen.
pub(crate) fn on_tile_tapped(app: &AppHandle, id: String) {
    focus_tile(app, &id);
}

/// From `TvScreen.kt` or the page: one stream's volume or mute changed.
pub(crate) fn set_audio(app: &AppHandle, id: &str, volume: f32, muted: bool) -> bool {
    let volume = if volume.is_finite() { volume.clamp(0.0, 1.0) } else { 1.0 };
    let changed = with_inner(|i| {
        if id == SOLO_ID {
            let changed = i.state.solo_volume != volume || i.state.solo_muted != muted;
            i.state.solo_volume = volume;
            i.state.solo_muted = muted;
            return changed;
        }
        let Some(t) = i.state.tiles.iter_mut().find(|t| t.id == id) else { return false };
        let changed = t.volume != volume || t.muted != muted;
        t.volume = volume;
        t.muted = muted;
        changed
    });
    if changed {
        emit(app);
    }
    changed
}

/// The page moved a slider: tell the player too.
pub async fn page_set_audio(app: &AppHandle, id: String, volume: f32, muted: bool) {
    if set_audio(app, &id, volume, muted) {
        if let Err(e) = crate::cast_plugin::tv_audio(app, id, volume.clamp(0.0, 1.0), muted).await {
            log::warn!("[TvScreen] {e}");
        }
    }
}

/// Show the chat on the other screen in place of every stream there, or stop
/// and put back the streams it replaced.
pub async fn set_chat(app: &AppHandle, on: bool) {
    let restore = with_inner(|i| {
        let was = i.state.chat;
        i.state.chat = on;
        if on {
            if !i.state.display.as_ref().is_some_and(|d| d.companion) {
                i.state.enabled = true;
            }
            if !was {
                i.before_chat = i
                    .state
                    .tiles
                    .iter()
                    .filter_map(|t| i.tile_pages.get(&t.id).map(|p| (t.clone(), p.clone())))
                    .collect();
            }
            Vec::new()
        } else {
            std::mem::take(&mut i.before_chat)
        }
    });
    if on {
        clear_tiles(app).await;
    }
    apply(app);
    for (t, page) in restore {
        let audio = Some((t.volume, t.muted));
        if let Err(e) = add_tile(app, t.provider, t.login, t.title, Some(page), audio).await {
            log::warn!("[TvScreen] putting a stream back: {e}");
        }
    }
}

/// What the page needs to put a stream from the other screen back on this one.
#[derive(Clone, Serialize)]
struct MoveUp {
    provider: String,
    login: String,
    title: String,
    volume: f32,
    muted: bool,
}

/// From `TvScreen.kt`: the viewer sent a tile back up.
pub(crate) fn on_tile_up(app: &AppHandle, id: String) {
    if id == SOLO_ID {
        set_enabled(app, false);
        return;
    }
    let tile = with_inner(|i| i.state.tiles.iter().find(|t| t.id == id).cloned());
    let Some(t) = tile else { return };
    let _ = app.emit(
        "tv-screen://move-up",
        MoveUp { provider: t.provider, login: t.login, title: t.title, volume: t.volume, muted: t.muted },
    );
    let app = app.clone();
    tauri::async_runtime::spawn(async move { remove_tile(&app, id).await });
}

/// From `TvScreen.kt`: the viewer closed a tile. Closing the phone's own
/// stream sends it back to this screen.
pub(crate) fn on_tile_closed(app: &AppHandle, id: String) {
    if id == SOLO_ID {
        set_enabled(app, false);
        return;
    }
    let app = app.clone();
    tauri::async_runtime::spawn(async move { remove_tile(&app, id).await });
}

pub fn set_enabled(app: &AppHandle, enabled: bool) {
    with_inner(|i| {
        i.state.enabled = enabled;
        if !enabled {
            i.state.chat = false;
            i.before_chat.clear();
        }
    });
    apply(app);
}

/// Bring the TV in line with the state: show the streams, change them, or hand
/// the TV back to plain mirroring. A Cast session takes precedence: the
/// stream is on the Cast device, not on the phone's relay.
pub(crate) fn apply(app: &AppHandle) {
    let casting = crate::services::cast_session::state().phase == crate::services::cast_session::Phase::Casting;
    let (want, focus, chat, changed) = with_inner(|i| {
        // A handheld's own second screen takes the chat and the streams put
        // there whatever `enabled` says; that only governs the app's own stream.
        let companion = i.state.display.as_ref().is_some_and(|d| d.companion);
        let usable = matches!(
            (&i.state.display, casting),
            (Some(d), false) if crate::services::cast_session::OFFERED || d.companion
        );
        let ok = usable && (companion || i.state.enabled);
        let chat = ok && i.state.chat;
        let ok = ok && !chat;
        // Tiles first: while the viewer has put streams on this screen, those
        // are what it shows, and the phone's own stream stays on the phone.
        let tiles: Vec<(String, String)> = if ok {
            i.state
                .tiles
                .iter()
                .filter_map(|t| i.tile_urls.get(&t.id).map(|u| (t.id.clone(), u.clone())))
                .collect()
        } else {
            Vec::new()
        };
        let want = if !tiles.is_empty() {
            tiles
        } else if ok && i.state.enabled && i.state.tiles.is_empty() {
            i.local_url.clone().map(|u| vec![(SOLO_ID.to_string(), u)]).unwrap_or_default()
        } else {
            Vec::new()
        };
        let focus = i
            .state
            .focused
            .clone()
            .filter(|f| want.iter().any(|(id, _)| id == f))
            .or_else(|| want.first().map(|(id, _)| id.clone()));
        let changed = want != i.shown || focus != i.shown_focus || chat != i.shown_chat;
        i.shown_chat = chat;
        let list_changed = want != i.shown;
        i.shown = want.clone();
        i.shown_focus = focus.clone();
        i.state.active = want.len() == 1 && want[0].0 == SOLO_ID;
        if want.is_empty() {
            i.state.player = "idle".into();
            i.state.error = None;
        } else if list_changed {
            i.state.player = "loading".into();
            i.state.error = None;
        }
        let want: Vec<(String, String, f32, bool)> = want
            .into_iter()
            .map(|(id, url)| {
                let (volume, muted) = i
                    .state
                    .tiles
                    .iter()
                    .find(|t| t.id == id)
                    .map(|t| (t.volume, t.muted))
                    .unwrap_or((i.state.solo_volume, i.state.solo_muted));
                (id, url, volume, muted)
            })
            .collect();
        (want, focus, chat, changed)
    });
    emit(app);
    if !changed {
        return;
    }
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        let result = if chat {
            crate::cast_plugin::tv_chat(&app).await
        } else if want.is_empty() {
            crate::cast_plugin::tv_hide(&app).await
        } else {
            crate::cast_plugin::tv_tiles(&app, want, focus).await
        };
        if let Err(e) = result {
            log::warn!("[TvScreen] {e}");
            with_inner(|i| i.state.error = Some(crate::services::i18n::t("rs-tv-screen-show-failed")));
            emit(&app);
        }
    });
}

// ---- the other screen's own streams ------------------------------------------------

/// The page URL a tile's resolver is started from.
pub(crate) fn tile_url(provider: &str, login: &str, watch_url: Option<&str>) -> Result<String, String> {
    if let Some(u) = watch_url.filter(|u| !u.is_empty()) {
        return Ok(u.to_string());
    }
    match provider {
        "twitch" | "" => Ok(format!("https://www.twitch.tv/{login}")),
        "kick" => Ok(format!("https://kick.com/{login}")),
        other => Err(format!("{other} streams can't go on the other screen yet.")),
    }
}

/// Put a stream on the other screen, beside whatever is already there. A
/// channel already there is left as it is. The first one added takes the
/// whole screen from the phone's own stream.
pub async fn add_tile(
    app: &AppHandle,
    provider: String,
    login: String,
    title: String,
    watch_url: Option<String>,
    audio: Option<(f32, bool)>,
) -> Result<(), String> {
    let provider = if provider.is_empty() { "twitch".to_string() } else { provider };
    let url = tile_url(&provider, &login, watch_url.as_deref())?;
    let existing = with_inner(|i| {
        i.state
            .tiles
            .iter()
            .find(|t| t.provider == provider && t.login.eq_ignore_ascii_case(&login))
            .map(|t| t.id.clone())
    });
    if let Some(id) = existing {
        focus_tile(app, &id);
        return Ok(());
    }
    // Reserve the place before the relay is up, so two quick adds cannot pass
    // the limit together and the page shows the tile loading at once.
    let id = with_inner(|i| {
        if i.state.display.is_none() {
            return Err("There's no second screen to put it on.".to_string());
        }
        if i.state.tiles.len() >= MAX_TILES {
            return Err(format!("The other screen holds up to {MAX_TILES} streams."));
        }
        i.next_tile += 1;
        let id = format!("tvtile-{}", i.next_tile);
        i.state.tiles.push(TvTile {
            id: id.clone(),
            provider: provider.clone(),
            login: login.clone(),
            title,
            player: "loading".into(),
            error: None,
            volume: audio.map_or(1.0, |a| a.0.clamp(0.0, 1.0)),
            muted: audio.is_some_and(|a| a.1),
        });
        if i.state.focused.is_none() {
            i.state.focused = Some(id.clone());
        }
        i.tile_pages.insert(id.clone(), url.clone());
        // A stream added over the chat takes its place for good.
        if i.state.chat {
            i.before_chat.clear();
        }
        Ok(id)
    })?;
    emit(app);
    // A viewer who had switched TV screen mode off has just asked for it.
    with_inner(|i| {
        if !i.state.display.as_ref().is_some_and(|d| d.companion) {
            i.state.enabled = true;
        }
        i.state.chat = false;
    });

    let started = crate::commands::multi_nook::start_multi_nook(
        id.clone(),
        url,
        TILE_QUALITY.to_string(),
        Some(provider),
        None,
        app.state::<crate::models::settings::AppState>(),
    )
    .await;
    match started {
        Ok(playlist) => {
            // Removed while its relay was starting: nothing is showing it.
            let still_there = with_inner(|i| {
                let there = i.state.tiles.iter().any(|t| t.id == id);
                if there {
                    i.tile_urls.insert(id.clone(), playlist);
                }
                there
            });
            if still_there {
                apply(app);
            } else {
                let _ = crate::commands::multi_nook::stop_multi_nook(app.clone(), id).await;
            }
            Ok(())
        }
        Err(e) => {
            drop_tile(app, &id);
            Err(e)
        }
    }
}

/// Forget a tile (its place, its playlist, and the sound if it had it).
fn drop_tile(app: &AppHandle, id: &str) {
    with_inner(|i| {
        i.state.tiles.retain(|t| t.id != id);
        i.tile_urls.remove(id);
        i.tile_pages.remove(id);
        if i.state.focused.as_deref() == Some(id) {
            i.state.focused = i.state.tiles.first().map(|t| t.id.clone());
        }
    });
    apply(app);
}

pub async fn remove_tile(app: &AppHandle, id: String) {
    drop_tile(app, &id);
    if let Err(e) = crate::commands::multi_nook::stop_multi_nook(app.clone(), id).await {
        log::warn!("[TvScreen] stopping a tile: {e}");
    }
}

/// Take every stream off the other screen; the phone's own stream, if it was
/// there before, goes back.
pub async fn clear_tiles(app: &AppHandle) {
    let ids = with_inner(|i| {
        let ids: Vec<String> = i.state.tiles.iter().map(|t| t.id.clone()).collect();
        i.state.tiles.clear();
        i.tile_urls.clear();
        i.tile_pages.clear();
        i.state.focused = None;
        ids
    });
    apply(app);
    for id in ids {
        if let Err(e) = crate::commands::multi_nook::stop_multi_nook(app.clone(), id).await {
            log::warn!("[TvScreen] stopping a tile: {e}");
        }
    }
}

/// Note the tile the viewer is on.
pub fn focus_tile(app: &AppHandle, id: &str) {
    let known = with_inner(|i| {
        let known = i.state.tiles.iter().any(|t| t.id == id);
        if known {
            i.state.focused = Some(id.to_string());
        }
        known
    });
    if known {
        apply(app);
    }
}
