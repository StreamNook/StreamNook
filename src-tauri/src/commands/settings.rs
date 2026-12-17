use crate::models::settings::{AppState, FavoriteChannel, Settings};
use crate::services::cache_service;
use crate::services::favorite_channels::{self, ChannelPick, Lookup};
use crate::services::i18n::{t, t_args};
use crate::services::twitch_service::TwitchService;
use sn_i18n::FluentValue;
use std::time::Duration;
use crate::services::live_notification_service::LiveNotification;
use log::debug;
use regex::Regex;
use std::fs;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex, OnceLock};
use crate::rt::AppHandle;
use tauri::{Emitter, State};

// The debounced flusher snapshots the CURRENT in-memory settings from here at
// flush time (the same Arc the managed AppState holds), never a caller-supplied
// snapshot buffered earlier: two direct writers exist (import_settings, and
// window-state-style immediate paths), and a stale buffered flush would clobber
// them. Registered once from main() before the AppState is managed.
static SETTINGS_SOURCE: OnceLock<Arc<Mutex<Settings>>> = OnceLock::new();
static SETTINGS_DIRTY: AtomicBool = AtomicBool::new(false);
static SETTINGS_FLUSH_TASK_STARTED: AtomicBool = AtomicBool::new(false);

pub fn register_settings_source(source: Arc<Mutex<Settings>>) {
    let _ = SETTINGS_SOURCE.set(source);
}

fn ensure_settings_flush_task() {
    if SETTINGS_FLUSH_TASK_STARTED
        .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
        .is_ok()
    {
        if tokio::runtime::Handle::try_current().is_err() {
            SETTINGS_FLUSH_TASK_STARTED.store(false, Ordering::SeqCst);
            return;
        }
        tokio::spawn(async {
            loop {
                tokio::time::sleep(std::time::Duration::from_secs(2)).await;
                if !SETTINGS_DIRTY.load(Ordering::Acquire) {
                    continue;
                }
                let flushed = tokio::task::spawn_blocking(flush_settings_now).await;
                match flushed {
                    Ok(Ok(())) => {}
                    // flush_settings_now restored the dirty flag itself.
                    Ok(Err(e)) => debug!("[Settings] debounced flush failed (will retry): {}", e),
                    Err(_) => SETTINGS_DIRTY.store(true, Ordering::Release),
                }
            }
        });
    }
}

/// Get the settings file path in the same directory as cache
fn get_settings_path() -> Result<std::path::PathBuf, String> {
    let app_dir = cache_service::get_app_data_dir().map_err(|e| {
        t_args(
            "rs-settings-app-data-dir-failed",
            &[("error", FluentValue::from(e.to_string()))],
        )
    })?;
    Ok(app_dir.join("settings.json"))
}

#[tauri::command]
pub async fn load_settings(state: State<'_, AppState>) -> Result<Settings, String> {
    let settings = state.settings.lock().unwrap();
    Ok(settings.clone())
}

/// Immediate serialize + write of the given settings to settings.json. Escape
/// hatch for paths that must hit disk NOW (import_settings) and the fallback
/// when the debounced flusher isn't available yet. Pretty formatting is kept
/// deliberately: settings.json is a user-visible file.
pub fn write_settings_to_disk_sync(settings: &Settings) -> Result<(), String> {
    let settings_path = get_settings_path()?;
    let json = serde_json::to_string_pretty(settings).map_err(|e| {
        t_args(
            "rs-settings-serialize-failed",
            &[("error", FluentValue::from(e.to_string()))],
        )
    })?;
    fs::write(&settings_path, json).map_err(|e| {
        t_args(
            "rs-settings-write-failed",
            &[("error", FluentValue::from(e.to_string()))],
        )
    })?;
    // Today's copy, which a settings.json that later fails to load is rebuilt from.
    crate::services::settings_backups::snapshot_if_due(settings);
    Ok(())
}

/// Persist settings to settings.json, debounced. Callers have already updated
/// the managed AppState settings before calling (every current call site does),
/// so this only marks dirty; the 2s flusher snapshots the live state at flush
/// time. The snapshot argument is written directly only when the debounced
/// path isn't up yet (no registered source or no async runtime).
pub fn write_settings_to_disk(settings: &Settings) -> Result<(), String> {
    if SETTINGS_SOURCE.get().is_none() || tokio::runtime::Handle::try_current().is_err() {
        return write_settings_to_disk_sync(settings);
    }
    SETTINGS_DIRTY.store(true, Ordering::Release);
    ensure_settings_flush_task();
    Ok(())
}

/// Synchronous flush-if-dirty of the live in-memory settings. Called on every
/// exit path so a pending debounced write can never be lost.
pub fn flush_settings_now() -> Result<(), String> {
    if !SETTINGS_DIRTY.swap(false, Ordering::AcqRel) {
        return Ok(());
    }
    let source = match SETTINGS_SOURCE.get() {
        Some(s) => s,
        None => return Ok(()),
    };
    let snapshot = match source.lock() {
        Ok(guard) => guard.clone(),
        Err(e) => {
            SETTINGS_DIRTY.store(true, Ordering::Release);
            return Err(e.to_string());
        }
    };
    match write_settings_to_disk_sync(&snapshot) {
        Ok(()) => Ok(()),
        Err(e) => {
            SETTINGS_DIRTY.store(true, Ordering::Release);
            Err(e)
        }
    }
}

/// Every window listens for this and re-reads the keys it names. Emitted by
/// Rust after each write, so a save reaches every window whichever one made it.
pub const SETTINGS_UPDATED_EVENT: &str = "streamnook-settings-updated";

#[derive(Clone, serde::Serialize)]
struct SettingsUpdated {
    /// The writing window's id, so it can skip re-reading what it just wrote.
    source: Option<String>,
    keys: Vec<String>,
}

/// The settings a window changed, applied onto the canonical copy.
///
/// Only the top-level keys named in `patch` are replaced; everything else is
/// what Rust already holds. Windows used to send their whole settings object,
/// so a window holding an older copy (a MultiChat popout, the MultiNook store)
/// silently reverted keys another window had just saved. A `null` value clears
/// the key back to its default.
#[tauri::command]
pub async fn patch_settings(
    app: AppHandle,
    patch: serde_json::Map<String, serde_json::Value>,
    source: Option<String>,
    state: State<'_, AppState>,
) -> Result<(), String> {
    if patch.is_empty() {
        return Ok(());
    }
    commit_settings_patch(&app, &state, source, |_| Ok(patch))
}

/// Apply a top-level patch built from the canonical settings (under its lock,
/// so the build reads what Rust holds right now), then run every save's side
/// effects, write it and tell every window which keys changed.
pub(crate) fn commit_settings_patch(
    app: &AppHandle,
    state: &AppState,
    source: Option<String>,
    build: impl FnOnce(&Settings) -> Result<serde_json::Map<String, serde_json::Value>, String>,
) -> Result<(), String> {
    let (settings, keys, favorites_changed, role_art_changed, source) = {
        let mut state_settings = state.settings.lock().map_err(|e| e.to_string())?;
        let patch = build(&state_settings)?;
        if patch.is_empty() {
            return Ok(());
        }
        let keys: Vec<String> = patch.keys().cloned().collect();
        if keys.iter().any(|k| favorite_channels::is_rust_only_path(k)) {
            log::warn!("[Settings] a save named the favorite lists; they change only through set_favorite_channel");
        }
        let sent_themes = patch.get("custom_themes").filter(|v| !v.is_null()).cloned();
        let mut next = apply_settings_patch(&state_settings, patch)?;
        // SN-284: Pin mentions turned on by this save is stamped in this write.
        let now_ms = chrono::Utc::now().timestamp_millis();
        next.stamp_pin_mentions(state_settings.chat_design.pin_mentions, now_ms);
        next.stamp_emote_drops(state_settings.emote_drops_on(), now_ms);
        next.stamp_badge_ending_soon(state_settings.badge_ending_soon_tiers(), now_ms);
        // Custom themes come back with their muted text lifted to the contrast
        // floor; when that changed what the window sent, it has to re-read too.
        let source = match sent_themes {
            Some(sent) if next.extra.get("custom_themes") != Some(&sent) => None,
            _ => source,
        };
        let favorites_changed = favorite_channels::favorites_changed(&state_settings, &next);
        let role_art_changed = state_settings.chat_design.ffz_custom_role_badges
            != next.chat_design.ffz_custom_role_badges;
        *state_settings = next.clone();
        (next, keys, favorites_changed, role_art_changed, source)
    };
    after_settings_change(&settings, favorites_changed);
    write_settings_to_disk(&settings)?;
    flush_now_if_phone_idle();
    let stream_queue_touched = keys.iter().any(|k| k == "stream_queue");
    let cosmetics_touched = keys.iter().any(|k| k == "cosmetics");
    let evolving_touched = keys.iter().any(|k| k == "evolution_auto_swap");
    let _ = app.emit(SETTINGS_UPDATED_EVENT, SettingsUpdated { source, keys });
    if stream_queue_touched {
        let _ = app.emit(crate::services::stream_queue::STREAM_QUEUE_CHANGED, &settings.stream_queue);
    }
    if evolving_touched {
        state.plugin_host.push_drops_settings();
    }
    if cosmetics_touched {
        let _ = app.emit(crate::services::cosmetic_closet::COSMETICS_CLOSET_CHANGED, &settings.cosmetics.looks);
    }
    if role_art_changed {
        // Every window's channel badge sets were built with the old choice.
        crate::services::ffz_room_badges::announce(None);
    }
    Ok(())
}

/// The one writer of the favorite lists (`set_favorite_channel` and the
/// identity fill). `build` reads the settings Rust holds, under the lock, and
/// answers the new lists, or `None` when nothing changes. Answers whether it
/// wrote. Every other save keeps the lists (`Settings::adopt_backend_owned`).
pub(crate) fn commit_favorite_patch(
    app: &AppHandle,
    state: &AppState,
    build: impl FnOnce(&Settings) -> Option<(Vec<String>, Vec<FavoriteChannel>)>,
) -> Result<bool, String> {
    let settings = {
        let mut state_settings = state.settings.lock().map_err(|e| e.to_string())?;
        let Some((ids, channels)) = build(&state_settings) else {
            return Ok(false);
        };
        state_settings.favorite_streamers = ids;
        state_settings.favorite_channels = channels;
        state_settings.clone()
    };
    after_settings_change(&settings, true);
    write_settings_to_disk(&settings)?;
    flush_now_if_phone_idle();
    let keys = favorite_channels::RUST_ONLY_KEYS.iter().map(|k| k.to_string()).collect();
    let _ = app.emit(SETTINGS_UPDATED_EVENT, SettingsUpdated { source: None, keys });
    Ok(true)
}

/// Remember the phones' vertical view pick (SN-40). Answers whether it
/// changed anything.
pub(crate) fn set_vertical_view(settings: &mut Settings, on: bool) -> bool {
    if settings.video_player.vertical_view == on {
        return false;
    }
    settings.video_player.vertical_view = on;
    true
}

/// The one writer of `video_player.vertical_view`: `change_stream_view`, once
/// the pick played. `still_current` runs under the settings lock, so a start
/// that a newer one superseded never writes. Every other save keeps the field
/// (`Settings::adopt_backend_owned`). Answers whether it wrote.
pub(crate) fn commit_vertical_view(
    app: &AppHandle,
    state: &AppState,
    on: bool,
    still_current: impl FnOnce() -> bool,
) -> Result<bool, String> {
    let settings = {
        let mut state_settings = state.settings.lock().map_err(|e| e.to_string())?;
        if !still_current() || !set_vertical_view(&mut state_settings, on) {
            return Ok(false);
        }
        state_settings.clone()
    };
    after_settings_change(&settings, false);
    write_settings_to_disk(&settings)?;
    flush_now_if_phone_idle();
    let keys = vec!["video_player".to_string()];
    let _ = app.emit(SETTINGS_UPDATED_EVENT, SettingsUpdated { source: None, keys });
    Ok(true)
}

/// The one writer of `Settings.automations` (`commands::account_automations::edit`).
/// `change` runs on a copy of the group under the settings lock; the copy is
/// written back only when it answers true. Every other save keeps the group
/// (`Settings::adopt_backend_owned`). Answers what `change` answered.
pub(crate) fn commit_automations(
    app: &AppHandle,
    state: &AppState,
    change: impl FnOnce(&mut crate::models::automations::Automations) -> Result<bool, String>,
) -> Result<bool, String> {
    let settings = {
        let mut state_settings = state.settings.lock().map_err(|e| e.to_string())?;
        let mut group = state_settings.automations.clone();
        if !change(&mut group)? {
            return Ok(false);
        }
        state_settings.automations = group;
        state_settings.clone()
    };
    after_settings_change(&settings, false);
    write_settings_to_disk(&settings)?;
    flush_now_if_phone_idle();
    let keys = vec!["automations".to_string()];
    let _ = app.emit(SETTINGS_UPDATED_EVENT, SettingsUpdated { source: None, keys });
    Ok(true)
}

/// The one writer of the badge order and the badge services
/// (`chat_design.badge_order`, `chat_design.hidden_badge_providers`, SN-296):
/// `edit_settings_list` on those two paths and `reset_settings` naming them (or
/// `chat_design`). `change` runs on a copy of the group under the settings
/// lock; the copy is written back only when it answers true. Every other save
/// keeps both fields (`Settings::adopt_backend_owned`). A write that changes the
/// resolved order bumps `badge_order::rev` under the lock and is announced as
/// `badge-order-changed` after it, naming `writer` (the asking window's label;
/// None for Rust's own writes). Answers what `change` answered.
pub(crate) fn commit_badge_lists(
    app: &AppHandle,
    state: &AppState,
    writer: Option<&str>,
    change: impl FnOnce(&mut crate::models::settings::ChatDesignSettings) -> Result<bool, String>,
) -> Result<bool, String> {
    let (settings, order_rev, previous) = {
        let mut state_settings = state.settings.lock().map_err(|e| e.to_string())?;
        let mut group = state_settings.chat_design.clone();
        if !change(&mut group)? {
            return Ok(false);
        }
        let order_rev =
            crate::services::badge_order::note_write(&state_settings.chat_design.badge_order, &group.badge_order);
        let previous = (
            state_settings.chat_design.badge_order.clone(),
            state_settings.chat_design.hidden_badge_providers.clone(),
        );
        state_settings.chat_design = group;
        (state_settings.clone(), order_rev, previous)
    };
    after_settings_change(&settings, false);
    if let Err(e) = write_settings_to_disk(&settings) {
        // The file still holds the old lists: put them back (unless a newer write
        // already replaced ours), so Rust, every chat row and the page that is
        // told "could not save" all agree with it.
        let restored = {
            let mut state_settings = state.settings.lock().map_err(|e| e.to_string())?;
            let ours = state_settings.chat_design.badge_order == settings.chat_design.badge_order
                && state_settings.chat_design.hidden_badge_providers == settings.chat_design.hidden_badge_providers;
            if ours {
                state_settings.chat_design.badge_order = previous.0;
                state_settings.chat_design.hidden_badge_providers = previous.1;
                Some(state_settings.clone())
            } else {
                None
            }
        };
        if let Some(restored) = restored {
            after_settings_change(&restored, false);
        }
        return Err(e);
    }
    flush_now_if_phone_idle();
    let keys = vec!["chat_design".to_string()];
    let _ = app.emit(SETTINGS_UPDATED_EVENT, SettingsUpdated { source: None, keys });
    if let Some(rev) = order_rev {
        let order = crate::services::badge_order::resolve(&settings.chat_design.badge_order);
        let _ = app.emit("badge-order-changed", crate::services::badge_order::changed_payload(order, rev, writer));
    }
    Ok(true)
}

/// A write that spans more than one settings group (the reminders' convert and restore touch
/// `automations` and `reminders` together; the Reminders writer touches `reminders`). `change`
/// runs on a copy of the whole settings under the lock; the copy replaces the canonical one only
/// when it answers `Ok(true)`, so a refusal leaves everything as it was. Then every save's side
/// effects run (a reminder refresh reads the new `converted_reminders`, then the engine
/// recompiles), the file is written, and every window hears the settings-updated event naming
/// `keys`. Answers what `change` answered.
pub(crate) fn commit_settings(
    app: &AppHandle,
    state: &AppState,
    keys: &[&str],
    change: impl FnOnce(&mut Settings) -> Result<bool, String>,
) -> Result<bool, String> {
    let settings = {
        let mut state_settings = state.settings.lock().map_err(|e| e.to_string())?;
        let mut copy = state_settings.clone();
        if !change(&mut copy)? {
            return Ok(false);
        }
        // SN-284: the same stamp as every other writer.
        let now_ms = chrono::Utc::now().timestamp_millis();
        copy.stamp_pin_mentions(state_settings.chat_design.pin_mentions, now_ms);
        copy.stamp_emote_drops(state_settings.emote_drops_on(), now_ms);
        copy.stamp_badge_ending_soon(state_settings.badge_ending_soon_tiers(), now_ms);
        let written = copy.clone();
        *state_settings = copy;
        written
    };
    after_settings_change(&settings, false);
    write_settings_to_disk(&settings)?;
    flush_now_if_phone_idle();
    let keys: Vec<String> = keys.iter().map(|k| k.to_string()).collect();
    let _ = app.emit(SETTINGS_UPDATED_EVENT, SettingsUpdated { source: None, keys });
    Ok(true)
}

/// A backup or import that names `video_player` without `vertical_view` (one
/// written before it existed) keeps the pick this install has (Z4): the field
/// is portable, but its absence is not a choice.
fn keep_absent_vertical_view(incoming: &serde_json::Map<String, serde_json::Value>, current: &Settings, imported: &mut Settings) {
    let named = incoming
        .get("video_player")
        .and_then(|group| group.get("vertical_view"))
        .is_some();
    if !named {
        imported.video_player.vertical_view = current.video_player.vertical_view;
    }
}

fn keep_absent_cosmetic_looks(
    incoming: &serde_json::Map<String, serde_json::Value>,
    current: &Settings,
    imported: &mut Settings,
) {
    let named = incoming
        .get("cosmetics")
        .and_then(|group| group.get("looks"))
        .is_some();
    if !named {
        imported.cosmetics.looks = current.cosmetics.looks.clone();
    }
}

/// A phone in the background can be ended at any moment, after its last
/// flush, so a write made then goes to disk now.
fn flush_now_if_phone_idle() {
    if crate::services::window_visibility::phone_idle() {
        if let Err(e) = flush_settings_now() {
            debug!("[Settings] background flush failed: {}", e);
        }
    }
}

/// What a shell needs before it draws its first screen, in one answer.
#[derive(Clone, Debug, serde::Serialize)]
pub struct BootState {
    /// The first-run setup has not been finished on this install.
    pub needs_setup: bool,
    /// A Twitch sign-in is stored.
    pub signed_in: bool,
    /// Why StreamNook signed the viewer out of Twitch, when it did so itself.
    pub sign_in_reason: Option<crate::services::twitch_signin::SignInReason>,
    /// That reason worded for the viewer, or `None` when none is owed.
    pub sign_in_text: Option<SignInText>,
}

#[derive(Clone, Debug, serde::Serialize)]
pub struct SignInText {
    /// A full sentence, for a signed-out screen.
    pub sentence: String,
    /// A short line, for a row that already says "Twitch".
    pub short: String,
}

fn boot_state(settings: &Settings, signed_in: bool) -> BootState {
    let reason = crate::services::twitch_signin::current();
    BootState {
        needs_setup: !settings.setup_complete,
        signed_in,
        sign_in_reason: reason,
        sign_in_text: reason.map(|r| SignInText { sentence: r.sentence_text(), short: r.short_text() }),
    }
}

/// The boot answer: whether the first-run setup is owed, whether Twitch is
/// signed in and, when StreamNook signed the viewer out itself, why.
#[tauri::command]
pub async fn get_boot_state(state: State<'_, AppState>) -> Result<BootState, String> {
    let signed_in = crate::services::twitch_service::TwitchService::has_stored_credentials().await;
    let settings = state.settings.lock().map_err(|e| e.to_string())?;
    Ok(boot_state(&settings, signed_in))
}

/// What finishing the first-run setup changed.
#[derive(Clone, Debug, serde::Serialize)]
pub struct SetupCompleted {
    /// Setup was finished for the first time on this install (not a re-run),
    /// so notices meant for existing users should be marked seen rather than
    /// shown.
    pub baseline_announcements: bool,
}

/// Finish the first-run setup: records `setup_complete` and writes it to disk
/// at once, so closing the app right after cannot bring the wizard back.
#[tauri::command]
pub async fn complete_setup(app: AppHandle, state: State<'_, AppState>) -> Result<SetupCompleted, String> {
    let (settings, first_time) = {
        let mut current = state.settings.lock().map_err(|e| e.to_string())?;
        let first_time = !current.setup_complete;
        current.setup_complete = true;
        (current.clone(), first_time)
    };
    write_settings_to_disk(&settings)?;
    flush_settings_now()?;
    let _ = app.emit(
        SETTINGS_UPDATED_EVENT,
        SettingsUpdated { source: None, keys: vec!["setup_complete".to_string()] },
    );
    Ok(SetupCompleted { baseline_announcements: first_time })
}

/// What a fresh install starts with: the values the settings page's reset
/// arrows compare against and restore. `Settings::default()` carries the
/// first-run look and, on a phone build, the phone's own values; the groups
/// the frontend owns carry the defaults `frontend_owned_defaults` declares.
#[tauri::command]
pub fn get_default_settings() -> Settings {
    serde_json::from_value(crate::commands::settings_fields::default_settings_value())
        .unwrap_or_default()
}

/// Hide (or unhide) one chatter's messages, everywhere (`channel_key` None) or
/// in one channel (`channel_key` the filter's composite key, `twitch:xqc`).
///
/// A read-modify-write on the canonical settings rather than a patch from the
/// page: the page would send the whole `chat_filters` group, and a window
/// holding an older copy of it (a profile card popout, before it had loaded
/// settings at all) replaced every other hidden user with the one it added.
/// Every other field of the group is kept as it is.
#[tauri::command]
pub async fn set_chat_user_hidden(
    app: AppHandle,
    name: String,
    channel_key: Option<String>,
    hidden: bool,
    state: State<'_, AppState>,
) -> Result<(), String> {
    let settings = {
        let mut state_settings = state.settings.lock().map_err(|e| e.to_string())?;
        let mut filters = state_settings
            .extra
            .get("chat_filters")
            .cloned()
            .unwrap_or_else(|| serde_json::json!({}));
        if !with_chat_user_hidden(&mut filters, &name, channel_key.as_deref(), hidden) {
            return Ok(());
        }
        state_settings.extra.insert("chat_filters".to_string(), filters);
        state_settings.clone()
    };
    after_settings_change(&settings, false);
    write_settings_to_disk(&settings)?;
    let _ = app.emit(
        SETTINGS_UPDATED_EVENT,
        SettingsUpdated { source: None, keys: vec!["chat_filters".to_string()] },
    );
    Ok(())
}

/// Star (`favorite`) or unstar one Twitch category, edited in place so a
/// window holding an older copy of the list cannot drop another's star. The
/// Categories tab's favorites row updates at once.
#[tauri::command]
pub async fn set_favorite_category(
    app: AppHandle,
    category: crate::models::settings::FavoriteCategory,
    favorite: bool,
    state: State<'_, AppState>,
) -> Result<(), String> {
    let settings = {
        let mut state_settings = state.settings.lock().map_err(|e| e.to_string())?;
        if !crate::services::favorite_categories::apply(&mut state_settings.favorite_categories, category, favorite) {
            return Ok(());
        }
        state_settings.clone()
    };
    after_settings_change(&settings, false);
    write_settings_to_disk(&settings)?;
    let _ = app.emit(
        SETTINGS_UPDATED_EVENT,
        SettingsUpdated { source: None, keys: vec!["favorite_categories".to_string()] },
    );
    crate::services::home_snapshot::note_favorite_categories_changed();
    Ok(())
}

/// Leave `off` out of All: those platforms are no longer searched, fetched or
/// suggested there (`services::suggest_platforms`). Edited in place, so a
/// window holding an older copy never sends it back. Answers the list as
/// stored: never every platform.
#[tauri::command]
pub async fn set_suggest_platforms(
    app: AppHandle,
    off: Vec<String>,
    state: State<'_, AppState>,
) -> Result<Vec<String>, String> {
    let (stored, settings) = {
        let mut state_settings = state.settings.lock().map_err(|e| e.to_string())?;
        let (stored, changed) = crate::services::suggest_platforms::write(&mut state_settings, &off);
        if !changed {
            return Ok(stored);
        }
        (stored, state_settings.clone())
    };
    after_settings_change(&settings, false);
    write_settings_to_disk(&settings)?;
    let _ = app.emit(
        SETTINGS_UPDATED_EVENT,
        SettingsUpdated { source: None, keys: vec![crate::services::suggest_platforms::KEY.to_string()] },
    );
    crate::services::home_snapshot::note_suggest_platforms_changed();
    Ok(stored)
}

/// What a favorite press stored: whether the channel is a favorite now, and the
/// id it is stored under, which can differ from what the shell keyed the press
/// by (a YouTube row by video id, a Twitch room by login).
#[derive(Clone, Debug, PartialEq, Eq, serde::Serialize)]
pub struct FavoriteAnswer {
    pub favorite: bool,
    pub id: String,
    /// The Following revision that holds this write: a shell's pending label
    /// settles once it has applied this revision or a later one.
    pub rev: u64,
}

/// How long one channel lookup may take before the press gives up.
const FAVORITE_LOOKUP_BUDGET: Duration = Duration::from_secs(5);

/// Fill in what a pick lacks before it names a channel: a Twitch room's id
/// (from the room's own ROOMSTATE first, then Helix), a YouTube row's channel.
/// `None` when the lookup failed or ran out of time.
async fn complete_pick(mut pick: ChannelPick) -> Option<ChannelPick> {
    match favorite_channels::lookup_needed(&pick) {
        Lookup::None => Some(pick),
        Lookup::TwitchByLogin => {
            let login = crate::services::providers::key::strip_own_prefix("twitch", &pick.user_login).to_lowercase();
            if let Some(id) = crate::services::chat_send_limiter::room_id_of(&login) {
                pick.user_id = id;
                return Some(pick);
            }
            let user = tokio::time::timeout(FAVORITE_LOOKUP_BUDGET, TwitchService::get_user_by_login(&login))
                .await
                .ok()?
                .ok()?;
            pick.user_id = user.id;
            pick.user_login = user.login;
            pick.user_name = pick.user_name.or(Some(user.display_name).filter(|n| !n.is_empty()));
            pick.avatar = pick.avatar.or(user.profile_image_url.filter(|a| !a.is_empty()));
            Some(pick)
        }
        Lookup::YouTubeChannel => {
            let meta = tokio::time::timeout(
                FAVORITE_LOOKUP_BUDGET,
                crate::commands::provider_browse::provider_channel_meta("youtube".to_string(), pick.user_login.clone()),
            )
            .await
            .ok()?
            .ok()?;
            if !meta.user_id.starts_with("UC") {
                return None;
            }
            pick.user_id = meta.user_id;
            pick.user_name = pick.user_name.or(Some(meta.user_name).filter(|n| !n.is_empty()));
            pick.avatar = pick.avatar.or(meta.profile_image_url.filter(|a| !a.is_empty()));
            Some(pick)
        }
    }
}

/// Make one channel a favorite (`favorite`) or not, edited in place under the
/// settings lock, and answer what is stored. The shells send the state they
/// want, never a toggle, through one chain each. `null` when the channel
/// cannot be named. A channel just added is checked for being live at once.
#[tauri::command]
pub async fn set_favorite_channel(
    app: AppHandle,
    provider: String,
    user_id: Option<String>,
    user_login: String,
    user_name: Option<String>,
    avatar: Option<String>,
    favorite: bool,
    state: State<'_, AppState>,
) -> Result<Option<FavoriteAnswer>, String> {
    let pick = ChannelPick::new(&provider, user_id, &user_login, user_name, avatar);
    let Some(pick) = complete_pick(pick).await else {
        return Ok(None);
    };
    let Some(identity) = favorite_channels::identity(&pick, &favorite_channels::now_stamp()) else {
        return Ok(None);
    };
    let id = identity.id.clone();
    let wrote = commit_favorite_patch(&app, &state, |current| {
        favorite_channels::favorite_patch(current, identity, favorite)
    })?;
    if wrote && favorite {
        let app = app.clone();
        let live_state: AppState = (*state).clone();
        let key = id.clone();
        tauri::async_runtime::spawn(async move {
            crate::services::favorite_live_service::refresh_favorites(app, live_state, Some(key)).await;
        });
    }
    let stored = state
        .settings
        .lock()
        .map_err(|e| e.to_string())?
        .favorite_streamers
        .iter()
        .any(|f| *f == id);
    // Built after the commit, so this revision's lists hold the write.
    let rev = crate::services::home_snapshot::following_rev_now().await;
    Ok(Some(FavoriteAnswer { favorite: stored, id, rev }))
}

/// Close (`closed`) or bring back the Pokémon evolution strip for one
/// campaign, everywhere it shows. Edited in place like `set_channel_hidden`;
/// the board leaves a closed campaign out (`services::evolution`).
#[tauri::command]
pub async fn set_evolution_closed(
    app: AppHandle,
    campaign_id: String,
    closed: bool,
    state: State<'_, AppState>,
) -> Result<(), String> {
    let settings = {
        let mut state_settings = state.settings.lock().map_err(|e| e.to_string())?;
        if !crate::services::evolution::set_closed(&mut state_settings.evolution_closed, &campaign_id, closed) {
            return Ok(());
        }
        state_settings.clone()
    };
    after_settings_change(&settings, false);
    write_settings_to_disk(&settings)?;
    let _ = app.emit(
        SETTINGS_UPDATED_EVENT,
        SettingsUpdated { source: None, keys: vec!["evolution_closed".to_string()] },
    );
    // Every evolution strip reads the board again, so each one hides or returns.
    let _ = app.emit("badge-standing-changed", ());
    Ok(())
}

/// The evolution line the viewer picked on `track`, kept for the daily swap
/// (`services::evolution::next_up`). Tracks Twitch no longer lists are dropped.
pub fn set_evolution_home(app: &AppHandle, track: &str, lane: &str) {
    use tauri::Manager;
    let state = app.state::<AppState>();
    let settings = {
        let Ok(mut s) = state.settings.lock() else { return };
        if s.evolution_home.get(track).map(String::as_str) == Some(lane) {
            return;
        }
        let listed = crate::services::reward_drops::track_groups();
        s.evolution_home.retain(|held, _| listed.iter().any(|g| &g.track == held));
        s.evolution_home.insert(track.to_string(), lane.to_string());
        s.clone()
    };
    if let Err(e) = write_settings_to_disk(&settings) {
        log::warn!("[Evolution] could not keep the picked line: {e}");
    }
    state.plugin_host.push_drops_settings();
}

/// Hide (`hidden`) or show again one channel in every browse list, edited in
/// place so a window with an older copy of the list cannot drop another's.
///
/// `channel` is a stored entry (the Settings list, unhide); a row from a list
/// sends the field pick instead, and Rust builds the entry the way favorites
/// are built.
#[tauri::command]
pub async fn set_channel_hidden(
    app: AppHandle,
    channel: Option<FavoriteChannel>,
    provider: Option<String>,
    user_id: Option<String>,
    user_login: Option<String>,
    user_name: Option<String>,
    avatar: Option<String>,
    hidden: bool,
    state: State<'_, AppState>,
) -> Result<(), String> {
    let channel = match channel {
        Some(channel) => channel,
        None => {
            let pick = ChannelPick::new(
                provider.as_deref().unwrap_or_default(),
                user_id,
                user_login.as_deref().unwrap_or_default(),
                user_name,
                avatar,
            );
            favorite_channels::identity(&pick, &favorite_channels::now_stamp())
                .ok_or_else(|| t("rs-settings-unknown-channel"))?
        }
    };
    let settings = {
        let mut state_settings = state.settings.lock().map_err(|e| e.to_string())?;
        let realms = state_settings.hidden_channel_defaults;
        if !crate::services::hidden_channels::apply(&mut state_settings.hidden_channels, channel, hidden, realms) {
            return Ok(());
        }
        state_settings.clone()
    };
    after_settings_change(&settings, false);
    write_settings_to_disk(&settings)?;
    let _ = app.emit(
        SETTINGS_UPDATED_EVENT,
        SettingsUpdated { source: None, keys: vec!["hidden_channels".to_string()] },
    );
    crate::services::home_snapshot::note_hidden_channels_changed();
    Ok(())
}

/// Change where one hidden channel is hidden besides browsing.
#[tauri::command]
pub async fn set_hidden_channel_realms(
    app: AppHandle,
    id: String,
    realms: crate::models::settings::HiddenRealms,
    state: State<'_, AppState>,
) -> Result<(), String> {
    let settings = {
        let mut state_settings = state.settings.lock().map_err(|e| e.to_string())?;
        if !crate::services::hidden_channels::set_realms(&mut state_settings.hidden_channels, &id, realms) {
            return Ok(());
        }
        state_settings.clone()
    };
    after_settings_change(&settings, false);
    write_settings_to_disk(&settings)?;
    let _ = app.emit(
        SETTINGS_UPDATED_EVENT,
        SettingsUpdated { source: None, keys: vec!["hidden_channels".to_string()] },
    );
    crate::services::home_snapshot::note_hidden_channels_changed();
    Ok(())
}

/// Block (`blocked`) or unblock a hidden Twitch channel on Twitch itself, and
/// remember it beside the hide so the list in Settings can say so and undo it.
#[tauri::command]
pub async fn set_hidden_channel_blocked(
    app: AppHandle,
    id: String,
    blocked: bool,
    state: State<'_, AppState>,
) -> Result<(), String> {
    let target = {
        let s = state.settings.lock().map_err(|e| e.to_string())?;
        crate::services::hidden_channels::twitch_target(&s.hidden_channels, &id)
    }
    .ok_or_else(|| t("rs-settings-block-hidden-twitch-only"))?;
    if blocked {
        crate::services::twitch_service::TwitchService::block_user(&target).await
    } else {
        crate::services::twitch_service::TwitchService::unblock_user(&target).await
    }
    .map_err(|e| e.to_string())?;
    let settings = {
        let mut state_settings = state.settings.lock().map_err(|e| e.to_string())?;
        if !crate::services::hidden_channels::mark_blocked(&mut state_settings.hidden_channels, &id, blocked) {
            return Ok(());
        }
        state_settings.clone()
    };
    write_settings_to_disk(&settings)?;
    let _ = app.emit(
        SETTINGS_UPDATED_EVENT,
        SettingsUpdated { source: None, keys: vec!["hidden_channels".to_string()] },
    );
    Ok(())
}

/// Apply one hide or unhide to a `chat_filters` JSON group in place. Names
/// compare the way the rule engine matches them (case-insensitive, leading @
/// dropped) and per-channel keys through `channel_filter_key`, so an entry saved
/// under a bare legacy login is found and cleared too. Returns false when there
/// was nothing to change.
fn with_chat_user_hidden(
    filters: &mut serde_json::Value,
    name: &str,
    channel_key: Option<&str>,
    hidden: bool,
) -> bool {
    use crate::services::chat_rules::{channel_filter_key, normalize_name};
    let name = normalize_name(name);
    if name.is_empty() {
        return false;
    }
    if !filters.is_object() {
        *filters = serde_json::json!({});
    }
    let obj = filters.as_object_mut().expect("an object");
    let strip = |list: &mut Vec<serde_json::Value>| -> bool {
        let before = list.len();
        list.retain(|v| v.as_str().map(normalize_name).as_deref() != Some(name.as_str()));
        list.len() != before
    };
    let mut changed = false;
    match channel_key {
        None => {
            let list = obj.entry("hidden_users").or_insert_with(|| serde_json::json!([]));
            if !list.is_array() {
                *list = serde_json::json!([]);
            }
            let list = list.as_array_mut().expect("an array");
            changed |= strip(list);
            if hidden {
                list.push(serde_json::Value::String(name.clone()));
                changed = true;
            }
        }
        Some(key) => {
            let target = channel_filter_key("twitch", key);
            let per = obj.entry("per_channel").or_insert_with(|| serde_json::json!({}));
            if !per.is_object() {
                *per = serde_json::json!({});
            }
            let per = per.as_object_mut().expect("an object");
            // Clear the name from every key that means this channel.
            let same: Vec<String> =
                per.keys().filter(|k| channel_filter_key("twitch", k) == target).cloned().collect();
            for k in &same {
                if let Some(list) = per.get_mut(k).and_then(|v| v.as_array_mut()) {
                    changed |= strip(list);
                }
            }
            if hidden {
                let list = per.entry(target.clone()).or_insert_with(|| serde_json::json!([]));
                if !list.is_array() {
                    *list = serde_json::json!([]);
                }
                list.as_array_mut().expect("an array").push(serde_json::Value::String(name.clone()));
                changed = true;
            }
            per.retain(|_, v| v.as_array().map_or(true, |a| !a.is_empty()));
        }
    }
    changed
}

/// Set or clear one chatter's nickname or color override, or (`field` None)
/// drop their whole entry.
///
/// A read-modify-write on the canonical settings, for the same reason as
/// `set_chat_user_hidden`: a patch from the page sends the whole
/// `chat_customization` group from that window's copy, so a profile card popout
/// that had not finished loading settings replaced every saved override with
/// its one, and two quick edits (a nickname, then a color reset) each started
/// from the same copy, so the second dropped the first.
#[tauri::command]
pub async fn set_chat_user_override(
    app: AppHandle,
    user_id: String,
    username: Option<String>,
    field: Option<String>,
    value: Option<String>,
    state: State<'_, AppState>,
) -> Result<(), String> {
    let field = match field.as_deref() {
        None => None,
        Some(f @ ("nickname" | "color")) => Some(f),
        Some(other) => return Err(format!("Unknown chat override field: {other}")),
    };
    let settings = {
        let mut state_settings = state.settings.lock().map_err(|e| e.to_string())?;
        let mut group = state_settings
            .extra
            .get("chat_customization")
            .cloned()
            .unwrap_or_else(|| serde_json::json!({}));
        if !with_chat_user_override(&mut group, &user_id, username.as_deref(), field, value.as_deref()) {
            return Ok(());
        }
        state_settings.extra.insert("chat_customization".to_string(), group);
        state_settings.clone()
    };
    after_settings_change(&settings, false);
    write_settings_to_disk(&settings)?;
    let _ = app.emit(
        SETTINGS_UPDATED_EVENT,
        SettingsUpdated { source: None, keys: vec!["chat_customization".to_string()] },
    );
    Ok(())
}

/// Apply one override change to a `chat_customization` JSON group in place.
/// A blank value clears the field, and an entry left with neither a nickname
/// nor a color is removed. Returns false when there was nothing to change.
fn with_chat_user_override(
    group: &mut serde_json::Value,
    user_id: &str,
    username: Option<&str>,
    field: Option<&str>,
    value: Option<&str>,
) -> bool {
    if user_id.is_empty() {
        return false;
    }
    if !group.is_object() {
        *group = serde_json::json!({});
    }
    let overrides = group
        .as_object_mut()
        .expect("an object")
        .entry("user_overrides")
        .or_insert_with(|| serde_json::json!({}));
    if !overrides.is_object() {
        *overrides = serde_json::json!({});
    }
    let overrides = overrides.as_object_mut().expect("an object");

    let Some(field) = field else {
        return overrides.remove(user_id).is_some();
    };
    let value = value.map(str::trim).filter(|v| !v.is_empty());

    let before = overrides.get(user_id).cloned();
    let mut entry = match before.clone() {
        Some(serde_json::Value::Object(map)) => map,
        _ => serde_json::Map::new(),
    };
    entry.insert("user_id".to_string(), serde_json::Value::String(user_id.to_string()));
    if let Some(name) = username.filter(|n| !n.is_empty()) {
        entry.insert("username".to_string(), serde_json::Value::String(name.to_string()));
    }
    match value {
        Some(v) => {
            entry.insert(field.to_string(), serde_json::Value::String(v.to_string()));
        }
        None => {
            entry.remove(field);
        }
    }
    let has = |key: &str| entry.get(key).and_then(|v| v.as_str()).is_some_and(|s| !s.trim().is_empty());
    if !has("nickname") && !has("color") {
        return overrides.remove(user_id).is_some();
    }
    let next = serde_json::Value::Object(entry);
    if before.as_ref() == Some(&next) {
        return false;
    }
    overrides.insert(user_id.to_string(), next);
    true
}

fn apply_settings_patch(
    current: &Settings,
    patch: serde_json::Map<String, serde_json::Value>,
) -> Result<Settings, String> {
    let mut value = serde_json::to_value(current).map_err(|e| e.to_string())?;
    let fields = value
        .as_object_mut()
        .ok_or_else(|| "settings did not serialize to an object".to_string())?;
    for (key, v) in patch {
        if v.is_null() {
            fields.remove(&key);
        } else {
            fields.insert(key, v);
        }
    }
    let mut next: Settings = serde_json::from_value(value).map_err(|e| {
        t_args(
            "rs-settings-invalid-change",
            &[("error", FluentValue::from(e.to_string()))],
        )
    })?;
    // A window's copy of a backend-owned field is stale at best: `provider_follows`
    // is written by the follow commands, `drops` by the drops service, and
    // `channel_links` by the link service. A patch never overrides them.
    next.adopt_backend_owned(current);
    next.lift_custom_theme_muted();
    next.map_legacy_event_keys();
    Ok(next)
}

/// Saves finish in any order; their hooks run one at a time, each on the
/// settings as they are now. A hook fed its own save's copy could otherwise
/// run after a newer save's hook and leave every service on the older value
/// (a hidden channel back, a mute that never reaches the push server).
static AFTER_SAVE: std::sync::Mutex<()> = std::sync::Mutex::new(());

/// The settings Rust holds now (the managed state's own Arc), when registered.
/// No lock is held after it returns.
fn live_settings() -> Option<Settings> {
    let source = SETTINGS_SOURCE.get()?;
    let settings = source.lock().ok()?;
    Some(settings.clone())
}

/// What every settings change has to refresh, whichever path wrote it. Every
/// caller has let go of the settings lock first.
fn after_settings_change(saved: &Settings, favorites_changed: bool) {
    let _in_order = AFTER_SAVE.lock().unwrap_or_else(|p| p.into_inner());
    let live = live_settings();
    let settings = live.as_ref().unwrap_or(saved);
    // Detailed logging, from whichever window saved it. Applied only when the
    // saved value changes, so a save of anything else never resets the level.
    crate::services::diagnostic_logger::apply_setting(settings.error_reporting_enabled);
    crate::services::i18n::refresh(settings);
    // The low-latency engine's switch, so no shell has to call it after a save.
    crate::services::ll_origin::set_disabled(!settings.video_player.experimental_low_latency);
    crate::services::ll_origin::set_target_gap(settings.video_player.ll_target_latency);
    // Recompile chat rules if their groups changed (hash-gated, cheap).
    crate::services::chat_rules::ChatRules::refresh(settings);
    crate::services::streamer_mode::StreamerMode::refresh(settings);
    crate::services::chat_profiles::ChatProfiles::refresh(settings);
    crate::services::mention_ping::refresh(settings);
    crate::services::mention_inbox::refresh(settings);
    crate::services::streamnook_alert::refresh(settings);
    // Mentions while you're away: the server follows the switch and the rule.
    crate::services::mention_watch::client::refresh(settings);
    crate::services::whisper_inbox::refresh_settings(settings);
    // Spawns or aborts the gift-sub poll, so the toggle takes effect without a
    // restart and "off" costs no task at all.
    crate::services::onsite_notifications::refresh(settings);
    crate::services::emote_alerts::settings_changed(settings);
    crate::services::badge_reminders::settings_changed(settings);
    // Spawns or aborts the gifted-membership poll with the master switch.
    crate::services::membership_gifts::refresh(settings);
    crate::services::reminder_service::refresh(settings);
    // Rules, run state, away and the preferences recompile (a no-op before
    // the engine starts).
    crate::services::account_automations::request_refresh();
    #[cfg(target_os = "ios")]
    crate::services::twitch_resolver::refresh_device_codecs(settings);
    // The phone's go-live push registration follows the switches and the mute list.
    #[cfg(mobile)]
    crate::services::push_alerts::server::refresh(settings);
    #[cfg(mobile)]
    crate::services::ad_bypass::refresh_settings(&settings.video_player);
    crate::services::hidden_channels::refresh(settings);
    // Discord presence follows the switch and the style (it re-reads the
    // settings Rust holds, so two saves never apply out of order).
    #[cfg(desktop)]
    crate::services::discord_presence::refresh();
    // Performance mode follows its choice and Freeze emotes (every window
    // hears the result as `performance-state`).
    #[cfg(desktop)]
    crate::services::performance_mode::refresh(settings);
    // Home's unified Discover list leaves out live favourites, so a heart
    // toggled anywhere changes it. Unhearting in particular is announced by
    // nothing else: the favourites sweep only notices on its next pass.
    if favorites_changed {
        crate::services::home_snapshot::note_discover_inputs_changed();
    }
}

/// Top-level keys tied to *this machine's* session, never written into a backup
/// and never pulled out of one on import: which Twitch accounts are signed in,
/// the active account, the onboarding flag, and the last-seen version. Everything
/// else (theme, chat design, keybindings, highlights, custom commands, custom
/// themes, ...) is a portable preference and is included.
pub(crate) const NON_PORTABLE_KEYS: &[&str] = &[
    "accounts",
    "current_account",
    "setup_complete",
    "last_seen_version",
    // SN-284: when Pin mentions was last turned on, on this install.
    "pin_mentions_enabled_at_ms",
    "emote_drops_enabled_at_ms",
    "badge_ending_soon_24h_enabled_at_ms",
    "badge_ending_soon_2h_enabled_at_ms",
];

/// Absolute path of the folder that holds settings.json (alongside caches/logs).
/// Surfaced in the Backup tab so power users can find their settings on disk.
#[tauri::command]
pub async fn get_settings_dir() -> Result<String, String> {
    let dir = cache_service::get_app_data_dir().map_err(|e| {
        t_args(
            "rs-settings-app-data-dir-failed",
            &[("error", FluentValue::from(e.to_string()))],
        )
    })?;
    Ok(dir.to_string_lossy().to_string())
}

/// Open the settings folder in the OS file browser. Routed through the opener
/// plugin from Rust (so it needs no extra JS-side capability).
#[cfg(not(target_os = "ios"))]
#[tauri::command]
pub async fn open_settings_folder(app: AppHandle) -> Result<(), String> {
    use tauri_plugin_opener::OpenerExt;
    let dir = cache_service::get_app_data_dir().map_err(|e| {
        t_args(
            "rs-settings-app-data-dir-failed",
            &[("error", FluentValue::from(e.to_string()))],
        )
    })?;
    app.opener()
        .open_path(dir.to_string_lossy().to_string(), None::<String>)
        .map_err(|e| format!("Failed to open settings folder: {}", e))
}

#[cfg(target_os = "ios")]
#[tauri::command]
pub async fn open_settings_folder(_app: AppHandle) -> Result<(), String> {
    Err(crate::ios_ffi::not_wired(&t("rs-settings-ios-open-folder")))
}

/// Write the user's portable preferences to `path` (chosen via a save dialog on
/// the frontend). Session/login keys are stripped so a backup carries pure
/// app/UI customization and no account info.
#[tauri::command]
pub async fn export_settings(path: String, state: State<'_, AppState>) -> Result<(), String> {
    let json = portable_settings_json(&state)?;
    fs::write(&path, json).map_err(|e| {
        t_args(
            "rs-settings-write-backup-failed",
            &[("error", FluentValue::from(e.to_string()))],
        )
    })?;
    Ok(())
}

/// The backup file's text: every setting but this machine's session and login keys.
fn portable_settings_json(state: &AppState) -> Result<String, String> {
    let settings = { state.settings.lock().unwrap().clone() };
    // One function for both the backup file and the daily copies.
    let value = crate::services::settings_backups::portable(&settings)
        .ok_or_else(|| t("rs-settings-serialize-failed-plain"))?;
    serde_json::to_string_pretty(&value).map_err(|e| {
        t_args(
            "rs-settings-serialize-failed",
            &[("error", FluentValue::from(e.to_string()))],
        )
    })
}

/// Settings > Backup > Settings file > Export on Android: the same file `export_settings` writes,
/// put in the app cache, then saved to Downloads (`to = "downloads"`) or offered to the share
/// sheet (`to = "share"`). Answers "saved" or "shared"; on Android 9 and older Downloads needs a
/// storage permission the app does not hold, so a save falls back to the share sheet.
#[cfg(target_os = "android")]
#[tauri::command]
pub async fn share_settings_file(app: AppHandle, to: String, state: State<'_, AppState>) -> Result<String, String> {
    use tauri::Manager;

    const MIME: &str = "application/json";
    let json = portable_settings_json(&state)?;
    let dest = app
        .path()
        .app_cache_dir()
        .map_err(|e| e.to_string())?
        .join("shared-settings")
        .join("streamnook-settings.json");
    if let Some(dir) = dest.parent() {
        fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    }
    fs::write(&dest, json).map_err(|e| {
        t_args(
            "rs-settings-write-backup-failed",
            &[("error", FluentValue::from(e.to_string()))],
        )
    })?;
    let name = format!("streamnook-settings-{}.json", chrono::Local::now().format("%Y-%m-%d"));
    let result = match to.as_str() {
        "downloads" => match crate::twitch_login_plugin::save_to_downloads(&app, &dest, &name, MIME)? {
            true => "saved",
            false => {
                crate::twitch_login_plugin::share_file(&app, &dest, &name, MIME)?;
                "shared"
            }
        },
        "share" => {
            crate::twitch_login_plugin::share_file(&app, &dest, &name, MIME)?;
            "shared"
        }
        other => return Err(format!("unknown settings file destination: {}", other)),
    };
    Ok(result.to_string())
}

/// Settings > Backup > Settings file > Import on Android, from the text of the file the picker
/// opened: a phone's file picker hands the page the file's contents, never a path.
#[cfg(target_os = "android")]
#[tauri::command]
pub async fn import_settings_text(app: AppHandle, json: String, state: State<'_, AppState>) -> Result<(), String> {
    let incoming: serde_json::Value =
        serde_json::from_str(&json).map_err(|_| t("rs-settings-invalid-backup"))?;
    // The import and the drops hand-off form one write: nothing saves drops
    // settings in between (this machine's start_at_login and told_keep_running
    // are kept by the import, the rest reaches the plugin and the tray).
    let _write = crate::commands::drops::DROPS_SETTINGS_WRITE.lock().await;
    let imported = apply_imported_settings(&app, &state, &incoming)?;
    crate::commands::drops::apply_drops_settings(&app, &state, imported.drops, None).await
}

/// Apply a previously exported backup at `path`. Portable preferences from the
/// file overwrite the current ones; this machine's session/login keys are kept
/// as-is (a backup carries none anyway). The merged result is validated by
/// round-tripping through the typed Settings struct *before* anything is written,
/// so an unrelated or malformed file fails cleanly without disturbing live
/// settings. On success the in-memory state and settings.json are both updated;
/// the frontend reloads to re-apply everything.
#[tauri::command]
pub async fn import_settings(app: AppHandle, path: String, state: State<'_, AppState>) -> Result<(), String> {
    let contents = fs::read_to_string(&path).map_err(|e| {
        t_args(
            "rs-settings-read-file-failed",
            &[("error", FluentValue::from(e.to_string()))],
        )
    })?;
    let incoming: serde_json::Value =
        serde_json::from_str(&contents).map_err(|_| t("rs-settings-invalid-backup"))?;
    let _write = crate::commands::drops::DROPS_SETTINGS_WRITE.lock().await;
    let imported = apply_imported_settings(&app, &state, &incoming)?;
    crate::commands::drops::apply_drops_settings(&app, &state, imported.drops, None).await
}

/// Put every portable key of a backup over the live settings (session and
/// login keys stay), then save, refresh and tell every window.
pub(crate) fn apply_imported_settings(
    app: &AppHandle,
    state: &AppState,
    incoming: &serde_json::Value,
) -> Result<Settings, String> {
    let incoming_obj = incoming
        .as_object()
        .ok_or_else(|| t("rs-settings-invalid-backup"))?;

    // Start from the live settings so session/login keys survive, then overlay
    // every portable key the backup provides.
    let current = { state.settings.lock().map_err(|e| e.to_string())?.clone() };
    let mut merged = serde_json::to_value(&current).map_err(|e| {
        t_args(
            "rs-settings-read-current-failed",
            &[("error", FluentValue::from(e.to_string()))],
        )
    })?;
    let mut keys = Vec::new();
    {
        let merged_obj = merged
            .as_object_mut()
            .ok_or_else(|| t("rs-settings-read-current-failed-plain"))?;
        for (key, val) in incoming_obj {
            if NON_PORTABLE_KEYS.contains(&key.as_str()) {
                continue;
            }
            merged_obj.insert(key.clone(), val.clone());
            keys.push(key.clone());
        }
    }

    let mut imported: Settings = serde_json::from_value(merged).map_err(|e| {
        t_args(
            "rs-settings-backup-incompatible",
            &[("error", FluentValue::from(e.to_string()))],
        )
    })?;
    imported.lift_custom_theme_muted();
    imported.map_legacy_event_keys();
    keep_absent_vertical_view(incoming_obj, &current, &mut imported);
    keep_absent_cosmetic_looks(incoming_obj, &current, &mut imported);
    favorite_channels::repair(&mut imported);
    keep_this_machines_drops_fields(&current, &mut imported);

    let favorites_changed = favorite_channels::favorites_changed(&current, &imported);
    let order_rev = {
        let mut state_settings = state.settings.lock().map_err(|e| e.to_string())?;
        // A restored file never brings rules back live, turns automations on
        // or brings back an old away (reminders are untouched). Inside the
        // settings lock, so no save sees the unpaused copy.
        crate::commands::account_automations::pause_restored(&mut imported.automations);
        // SN-284: a backup that brings Pin mentions on is stamped now, against
        // the settings live in this lock (never against the earlier copy).
        let now_ms = chrono::Utc::now().timestamp_millis();
        imported.stamp_pin_mentions(state_settings.chat_design.pin_mentions, now_ms);
        imported.stamp_emote_drops(state_settings.emote_drops_on(), now_ms);
        imported.stamp_badge_ending_soon(state_settings.badge_ending_soon_tiers(), now_ms);
        // SN-296: a backup that brings another badge order bumps the revision
        // here, against the settings live in this lock (never the earlier copy,
        // which a write between the two locks would leave stale).
        let order_rev = crate::services::badge_order::note_write(&state_settings.chat_design.badge_order, &imported.chat_design.badge_order);
        *state_settings = imported.clone();
        order_rev
    };
    // The backup's recent polls and predictions go in front of the ones kept
    // here (settings are not held while the recents file is written).
    crate::services::stream_manager::import_poll_recents(incoming_obj);
    // The same refresh set as every other write path, so imported reminders,
    // chat rules and the notification polls apply without waiting for a save.
    after_settings_change(&imported, favorites_changed);
    // An import can bring any follow, favorite or hidden list: the Following and
    // Discover lists are rebuilt whatever the favorites did.
    crate::services::home_snapshot::note_discover_inputs_changed();
    // Immediate direct write, deliberately not debounced: the frontend reloads
    // right after this returns and must find the imported file on disk.
    write_settings_to_disk_sync(&imported)?;
    let stream_queue_touched = keys.iter().any(|k| k == "stream_queue");
    let cosmetics_touched = keys.iter().any(|k| k == "cosmetics");
    let evolving_touched = keys.iter().any(|k| k == "evolution_auto_swap");
    let _ = app.emit(SETTINGS_UPDATED_EVENT, SettingsUpdated { source: None, keys });
    if stream_queue_touched {
        let _ = app.emit(crate::services::stream_queue::STREAM_QUEUE_CHANGED, &imported.stream_queue);
    }
    if evolving_touched {
        state.plugin_host.push_drops_settings();
    }
    if cosmetics_touched {
        let _ = app.emit(crate::services::cosmetic_closet::COSMETICS_CLOSET_CHANGED, &imported.cosmetics.looks);
    }
    if let Some(rev) = order_rev {
        let order = crate::services::badge_order::resolve(&imported.chat_design.badge_order);
        let _ = app.emit("badge-order-changed", crate::services::badge_order::changed_payload(order, rev, None));
    }
    Ok(imported)
}

/// Two drops fields belong to this machine and survive an import or a backup
/// restore: whether it starts at login (another computer's choice means
/// nothing here) and whether the "still running in the tray" notice was shown
/// to this viewer here. Everything else in the drops group comes from the file.
fn keep_this_machines_drops_fields(current: &Settings, imported: &mut Settings) {
    imported.drops.start_at_login = current.drops.start_at_login;
    imported.drops.told_keep_running = current.drops.told_keep_running;
}

#[tauri::command]
pub async fn send_test_notification(
    app_handle: AppHandle,
    _state: State<'_, AppState>,
    kind: Option<String>,
) -> Result<(), String> {
    // Dev builds can preview a specific notification type instead of the
    // go-live mock. Gift subs are the reason this exists: they arrive days
    // apart, so there is otherwise no way to look at the row on demand.
    // Release builds ignore `kind` entirely and always send the go-live mock.
    #[cfg(debug_assertions)]
    if kind.as_deref() == Some("twitch_reward") {
        return crate::services::onsite_notifications::emit_reward_preview(&app_handle)
            .await
            .map_err(|e| e.to_string());
    }
    #[cfg(debug_assertions)]
    if kind.as_deref() == Some("gift_sub") {
        return crate::services::onsite_notifications::emit_preview(&app_handle)
            .await
            .map_err(|e| e.to_string());
    }
    let _ = &kind;
    // Mock data for the test notification
    let mock_streamer_name = "xQc";
    let mock_streamer_login = "xqc";
    let mock_game_name = "Grand Theft Auto V";
    let mock_avatar_url = "https://static-cdn.jtvnw.net/jtv_user_pictures/xqc-profile_image-9298dca608632101-300x300.jpeg";
    let mock_game_image_url = "https://static-cdn.jtvnw.net/ttv-boxart/32982_IGDB-285x380.jpg";

    // Pick a random localized message
    let random_index = {
        // rand 0.10: thread_rng -> rng, gen_range -> random_range on RngExt.
        use rand::RngExt;
        let mut rng = rand::rng();
        rng.random_range(0..83usize)
    };
    let random_message = t(match random_index {
        0 => "rs-settings-test-notif-01",
        1 => "rs-settings-test-notif-02",
        2 => "rs-settings-test-notif-03",
        3 => "rs-settings-test-notif-04",
        4 => "rs-settings-test-notif-05",
        5 => "rs-settings-test-notif-06",
        6 => "rs-settings-test-notif-07",
        7 => "rs-settings-test-notif-08",
        8 => "rs-settings-test-notif-09",
        9 => "rs-settings-test-notif-10",
        10 => "rs-settings-test-notif-11",
        11 => "rs-settings-test-notif-12",
        12 => "rs-settings-test-notif-13",
        13 => "rs-settings-test-notif-14",
        14 => "rs-settings-test-notif-15",
        15 => "rs-settings-test-notif-16",
        16 => "rs-settings-test-notif-17",
        17 => "rs-settings-test-notif-18",
        18 => "rs-settings-test-notif-19",
        19 => "rs-settings-test-notif-20",
        20 => "rs-settings-test-notif-21",
        21 => "rs-settings-test-notif-22",
        22 => "rs-settings-test-notif-23",
        23 => "rs-settings-test-notif-24",
        24 => "rs-settings-test-notif-25",
        25 => "rs-settings-test-notif-26",
        26 => "rs-settings-test-notif-27",
        27 => "rs-settings-test-notif-28",
        28 => "rs-settings-test-notif-29",
        29 => "rs-settings-test-notif-30",
        30 => "rs-settings-test-notif-31",
        31 => "rs-settings-test-notif-32",
        32 => "rs-settings-test-notif-33",
        33 => "rs-settings-test-notif-34",
        34 => "rs-settings-test-notif-35",
        35 => "rs-settings-test-notif-36",
        36 => "rs-settings-test-notif-37",
        37 => "rs-settings-test-notif-38",
        38 => "rs-settings-test-notif-39",
        39 => "rs-settings-test-notif-40",
        40 => "rs-settings-test-notif-41",
        41 => "rs-settings-test-notif-42",
        42 => "rs-settings-test-notif-43",
        43 => "rs-settings-test-notif-44",
        44 => "rs-settings-test-notif-45",
        45 => "rs-settings-test-notif-46",
        46 => "rs-settings-test-notif-47",
        47 => "rs-settings-test-notif-48",
        48 => "rs-settings-test-notif-49",
        49 => "rs-settings-test-notif-50",
        50 => "rs-settings-test-notif-51",
        51 => "rs-settings-test-notif-52",
        52 => "rs-settings-test-notif-53",
        53 => "rs-settings-test-notif-54",
        54 => "rs-settings-test-notif-55",
        55 => "rs-settings-test-notif-56",
        56 => "rs-settings-test-notif-57",
        57 => "rs-settings-test-notif-58",
        58 => "rs-settings-test-notif-59",
        59 => "rs-settings-test-notif-60",
        60 => "rs-settings-test-notif-61",
        61 => "rs-settings-test-notif-62",
        62 => "rs-settings-test-notif-63",
        63 => "rs-settings-test-notif-64",
        64 => "rs-settings-test-notif-65",
        65 => "rs-settings-test-notif-66",
        66 => "rs-settings-test-notif-67",
        67 => "rs-settings-test-notif-68",
        68 => "rs-settings-test-notif-69",
        69 => "rs-settings-test-notif-70",
        70 => "rs-settings-test-notif-71",
        71 => "rs-settings-test-notif-72",
        72 => "rs-settings-test-notif-73",
        73 => "rs-settings-test-notif-74",
        74 => "rs-settings-test-notif-75",
        75 => "rs-settings-test-notif-76",
        76 => "rs-settings-test-notif-77",
        77 => "rs-settings-test-notif-78",
        78 => "rs-settings-test-notif-79",
        79 => "rs-settings-test-notif-80",
        80 => "rs-settings-test-notif-81",
        81 => "rs-settings-test-notif-82",
        _ => "rs-settings-test-notif-83",
    });

    let notification = LiveNotification {
        streamer_name: mock_streamer_name.to_string(),
        streamer_login: mock_streamer_login.to_string(),
        streamer_avatar: Some(mock_avatar_url.to_string()),
        game_name: Some(mock_game_name.to_string()),
        game_image: Some(mock_game_image_url.to_string()),
        stream_title: Some(random_message),
        stream_url: format!("https://twitch.tv/{}", mock_streamer_login),
        is_test: true,
        source: None,
        seventv_id: None,
        // A test is never muted and offers no "Turn off alerts".
        channel: None,
        mute_keys: Vec::new(),
    };

    // Emit the notification event to the frontend (for in-app notification)
    crate::services::live_announce::announce(&app_handle, notification);

    debug!("[Test Notification] Sent in-app notification");

    Ok(())
}

#[tauri::command]
pub async fn get_latest_app_version() -> Result<String, String> {
    // Follow the full redirect chain so the version survives a repo
    // rename/transfer (old URLs 301 to the new home before the tag hop)
    let client = crate::services::http::client().clone();

    let response = client
        .get("https://github.com/StreamNook/StreamNook/releases/latest")
        .send()
        .await
        .map_err(|e| format!("Failed to fetch latest release: {}", e))?;

    let final_url = response.url().to_string();

    // Extract version from the final URL
    // Example: https://github.com/StreamNook/StreamNook/releases/tag/v1.0.1
    let version_regex = Regex::new(r"/tag/v?([0-9]+\.[0-9]+\.[0-9]+)")
        .map_err(|e| format!("Failed to create regex: {}", e))?;

    let version = version_regex
        .captures(&final_url)
        .and_then(|caps| caps.get(1))
        .map(|m| m.as_str().to_string())
        .ok_or("Failed to extract version from final release URL")?;

    Ok(version)
}

#[tauri::command]
pub fn get_current_app_version() -> Result<String, String> {
    Ok(crate::services::client_identity::build_version().to_string())
}

#[derive(serde::Serialize)]
pub struct ReleaseNotes {
    pub version: String,
    pub name: String,
    pub body: String,
    pub published_at: String,
}

/// Every recent release's notes, parsed and ready to draw. `version` is only
/// used when GitHub cannot be reached and nothing is cached.
#[tauri::command]
pub async fn get_changelog(
    version: Option<String>,
) -> Result<crate::services::changelog::Changelog, String> {
    crate::services::changelog::load(version).await
}

/// The Android build's release notes, parsed. None while nothing is published.
#[tauri::command]
pub async fn get_android_changelog(
) -> Result<Option<crate::services::changelog::AndroidRelease>, String> {
    crate::services::changelog::load_android().await
}

/// One version's section of CHANGELOG.md. The changelog's last resort when
/// GitHub's release list cannot be reached and nothing is cached; called from
/// `services::changelog`, not from the webview.
pub async fn get_release_notes(version: Option<String>) -> Result<ReleaseNotes, String> {
    let client = crate::services::http::client().clone();

    // Fetch the raw CHANGELOG.md from the GitHub repo
    let url = "https://raw.githubusercontent.com/StreamNook/StreamNook/main/CHANGELOG.md";

    let response = client
        .get(url)
        .header("User-Agent", "StreamNook")
        .send()
        .await
        .map_err(|e| format!("Failed to fetch changelog: {}", e))?;

    if !response.status().is_success() {
        return Err(format!(
            "Failed to fetch changelog: HTTP {}",
            response.status()
        ));
    }

    let changelog_content = response
        .text()
        .await
        .map_err(|e| format!("Failed to read changelog: {}", e))?;

    // Determine which version to look for
    let target_version = match version {
        Some(v) => v,
        None => {
            // If no version specified, use the current app version
            env!("CARGO_PKG_VERSION").to_string()
        }
    };

    // Parse the changelog to find the specific version section
    // Version headers look like: ## [2.9.0] - 2025-11-26
    let version_header_regex =
        Regex::new(r"##\s*\[?v?(\d+\.\d+\.\d+)\]?\s*-?\s*(\d{4}-\d{2}-\d{2})?")
            .map_err(|e| format!("Failed to create regex: {}", e))?;

    let lines: Vec<&str> = changelog_content.lines().collect();
    let mut found_version = false;
    let mut body_lines: Vec<&str> = Vec::new();
    let mut published_at = String::new();

    for line in &lines {
        if let Some(caps) = version_header_regex.captures(line) {
            let line_version = caps.get(1).map(|m| m.as_str()).unwrap_or("");

            if found_version {
                // We hit the next version header, stop collecting
                break;
            }

            if line_version == target_version {
                found_version = true;
                // Extract the date if present
                if let Some(date_match) = caps.get(2) {
                    published_at = date_match.as_str().to_string();
                }
                continue;
            }
        } else if found_version {
            body_lines.push(*line);
        }
    }

    if !found_version {
        return Err(format!("Version {} not found in changelog", target_version));
    }

    // Trim leading/trailing empty lines from body
    while body_lines.first().is_some_and(|l| l.trim().is_empty()) {
        body_lines.remove(0);
    }
    while body_lines.last().is_some_and(|l| l.trim().is_empty()) {
        body_lines.pop();
    }

    let body = body_lines.join("\n");

    Ok(ReleaseNotes {
        version: target_version.clone(),
        name: format!("Version {}", target_version),
        body,
        published_at,
    })
}

#[cfg(test)]
mod save_hook_order_tests {
    #[test]
    fn save_hooks_run_one_at_a_time_on_the_live_settings() {
        let src = include_str!("settings.rs").replace("\r\n", "\n");
        let start = src.find("fn after_settings_change(").expect("the hook door");
        let body = &src[start..start + src[start..].find("\n}\n").expect("function end")];
        let lock = body.find("AFTER_SAVE.lock()").expect("hooks take the order lock");
        let live = body.find("live_settings()").expect("hooks read the live settings");
        let first_hook = body.find("diagnostic_logger::apply_setting(").expect("the first hook");
        assert!(lock < live && live < first_hook, "the lock, then the live read, then every hook");
        // The caller's copy is only the stand-in for no live settings.
        assert!(body.contains("let settings = live.as_ref().unwrap_or(saved);"));
        assert_eq!(body.matches("(saved)").count(), 1, "the caller's copy is used only as the stand-in");
        for other_use in ["saved;", "saved.", "&saved", "(saved,", " saved)"] {
            assert!(!body.contains(other_use), "no hook reads the caller's copy ({other_use})");
        }
        // No save side effect runs outside the ordered door.
        let outside = src.replace(body, "");
        let outside = &outside[..outside.find("mod save_hook_order_tests").expect("these tests")];
        assert!(!outside.contains("ChatRules::refresh("), "chat rules are refreshed inside the ordered door");
    }
}

#[cfg(test)]
mod patch_tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn hiding_one_chatter_keeps_every_other_filter() {
        let mut filters = serde_json::json!({
            "hidden_users": ["alice"],
            "per_channel": { "streamdatabase": ["potatbotat"] },
            "ignored_phrases": [{ "id": "p1", "pattern": "spam" }],
            "hide_commands": true
        });
        assert!(with_chat_user_hidden(&mut filters, "@FossaBot", Some("twitch:StreamDatabase"), true));
        assert_eq!(filters["hidden_users"], serde_json::json!(["alice"]));
        assert_eq!(filters["per_channel"]["streamdatabase"], serde_json::json!(["potatbotat"]));
        assert_eq!(filters["per_channel"]["twitch:streamdatabase"], serde_json::json!(["fossabot"]));
        assert_eq!(filters["ignored_phrases"][0]["pattern"], "spam");
        assert_eq!(filters["hide_commands"], true);

        // Unhiding clears the name under the legacy bare key too, and drops
        // the emptied list.
        assert!(with_chat_user_hidden(&mut filters, "PotatBotat", Some("twitch:streamdatabase"), false));
        assert!(filters["per_channel"].get("streamdatabase").is_none());

        // Everywhere, twice, stays one entry; unhiding what is not hidden is a no-op.
        assert!(with_chat_user_hidden(&mut filters, "bob", None, true));
        assert!(with_chat_user_hidden(&mut filters, "BOB", None, true));
        assert_eq!(filters["hidden_users"], serde_json::json!(["alice", "bob"]));
        assert!(!with_chat_user_hidden(&mut filters, "carol", None, false));
    }

    #[test]
    fn one_override_edit_keeps_every_other_override() {
        let mut group = json!({
            "user_overrides": {
                "1": { "user_id": "1", "username": "alice", "nickname": "Al" },
                "kick:2": { "user_id": "kick:2", "username": "bob", "color": "#ff0000" }
            }
        });
        assert!(with_chat_user_override(&mut group, "3", Some("carol"), Some("nickname"), Some("  Caz ")));
        assert_eq!(group["user_overrides"]["3"]["nickname"], "Caz");
        assert_eq!(group["user_overrides"]["1"]["nickname"], "Al");
        assert_eq!(group["user_overrides"]["kick:2"]["color"], "#ff0000");

        // A color on top of a nickname keeps the nickname; the same value again is a no-op.
        assert!(with_chat_user_override(&mut group, "3", Some("carol"), Some("color"), Some("#00ff00")));
        assert!(!with_chat_user_override(&mut group, "3", Some("carol"), Some("color"), Some("#00ff00")));
        assert_eq!(group["user_overrides"]["3"]["nickname"], "Caz");

        // Clearing one field keeps the other; clearing the last one drops the entry.
        assert!(with_chat_user_override(&mut group, "3", None, Some("nickname"), Some("")));
        assert!(group["user_overrides"]["3"].get("nickname").is_none());
        assert!(with_chat_user_override(&mut group, "3", None, Some("color"), None));
        assert!(group["user_overrides"].get("3").is_none());

        // Dropping a whole entry, and dropping one that is not there.
        assert!(with_chat_user_override(&mut group, "kick:2", None, None, None));
        assert!(!with_chat_user_override(&mut group, "kick:2", None, None, None));
        assert_eq!(group["user_overrides"]["1"]["nickname"], "Al");
    }

    #[test]
    fn a_localized_chatters_override_is_keyed_by_id_not_name() {
        let mut group = json!({});
        assert!(with_chat_user_override(&mut group, "700700", Some("もちパンダ"), Some("nickname"), Some("Cake")));
        let overrides = group["user_overrides"].as_object().unwrap();
        assert_eq!(overrides.keys().collect::<Vec<_>>(), ["700700"]);
        assert_eq!(group["user_overrides"]["700700"]["nickname"], "Cake");
        // Saving again with the login as the remembered name edits the same entry.
        assert!(with_chat_user_override(&mut group, "700700", Some("mochi_panda"), Some("color"), Some("#ff69b4")));
        assert_eq!(group["user_overrides"].as_object().unwrap().len(), 1);
        assert_eq!(group["user_overrides"]["700700"]["nickname"], "Cake");
    }

    #[test]
    fn an_override_starts_a_missing_group() {
        let mut group = serde_json::Value::Null;
        assert!(with_chat_user_override(&mut group, "9", Some("dave"), Some("nickname"), Some("D")));
        assert_eq!(group["user_overrides"]["9"]["username"], "dave");
    }

    fn patch(v: serde_json::Value) -> serde_json::Map<String, serde_json::Value> {
        v.as_object().unwrap().clone()
    }

    #[test]
    fn a_patch_changes_only_the_keys_it_names() {
        let mut current = Settings::default();
        current.extra.insert("multi_nook_presets".into(), json!([{ "id": "a" }]));
        let next = apply_settings_patch(&current, patch(json!({ "multi_nook_chat_hidden": true }))).unwrap();
        assert_eq!(next.extra.get("multi_nook_presets"), Some(&json!([{ "id": "a" }])));
        assert!(next.multi_nook_chat_hidden);
    }

    #[test]
    fn null_clears_a_key() {
        let mut current = Settings::default();
        current.extra.insert("multi_nook_active_preset_id".into(), json!("p1"));
        let next =
            apply_settings_patch(&current, patch(json!({ "multi_nook_active_preset_id": null }))).unwrap();
        assert!(!next.extra.contains_key("multi_nook_active_preset_id"));
    }

    #[test]
    fn a_patch_cannot_override_backend_owned_fields() {
        let mut current = Settings::default();
        current.provider_follows =
            serde_json::from_value(json!([{ "provider": "kick", "channel": "xqc" }])).unwrap();
        let next = apply_settings_patch(&current, patch(json!({ "provider_follows": [] }))).unwrap();
        assert_eq!(next.provider_follows.len(), 1);
        assert_eq!(next.provider_follows[0].channel, "xqc");
    }

    #[test]
    fn a_saved_custom_theme_keeps_muted_text_at_the_floor() {
        let current = Settings::default();
        let dim = json!([{ "id": "custom-dim", "name": "Dim", "palette": {
            "background": { "value": "#0c0c0d", "opacity": 100 },
            "textMuted": { "value": "#97b1b9", "opacity": 40 },
        }}]);
        let next = apply_settings_patch(&current, patch(json!({ "custom_themes": dim }))).unwrap();
        assert_eq!(next.extra["custom_themes"][0]["palette"]["textMuted"]["opacity"], 68);
    }

    #[test]
    fn a_generic_patch_keeps_the_favorite_lists_and_applies_the_rest() {
        let mut current = Settings::default();
        current.favorite_streamers = vec!["1".into()];
        let next = apply_settings_patch(
            &current,
            patch(json!({ "favorite_streamers": [], "favorite_channels": [{ "id": "9", "provider": "twitch", "channel": "nine" }], "theme": "dracula" })),
        )
        .unwrap();
        assert_eq!(next.favorite_streamers, vec!["1"]);
        assert!(next.favorite_channels.is_empty());
        assert_eq!(next.theme, "dracula");
    }

    /// The source text of this file, with Windows line ends folded.
    fn this_file() -> String {
        include_str!("settings.rs").replace("\r\n", "\n")
    }

    #[test]
    fn every_commit_path_flushes_a_background_phone_and_the_import_repairs() {
        let src = this_file();
        // commit_settings_patch, commit_favorite_patch, commit_vertical_view, commit_automations, commit_settings (P5 reminders), commit_badge_lists (SN-296).
        assert_eq!(src.matches("    flush_now_if_phone_idle();\n").count(), 6);
        let import = &src[src.find("pub(crate) fn apply_imported_settings(").unwrap()..];
        let import = &import[..import.find("\n}\n").unwrap()];
        assert!(import.contains("favorite_channels::repair(&mut imported);"));
        assert!(import.contains("favorite_channels::favorites_changed(&current, &imported)"));
        assert!(import.contains("crate::services::home_snapshot::note_discover_inputs_changed();"));
        // The poll builder's recents ride every backup both ways.
        assert!(import.contains("crate::services::stream_manager::import_poll_recents(incoming_obj);"));
        let export = &src[src.find("fn portable_settings_json(").unwrap()..];
        let export = &export[..export.find("\n}\n").unwrap()];
        assert!(export.contains("crate::services::settings_backups::portable(&settings)"));
        let backups = include_str!("../services/settings_backups.rs").replace("\r\n", "\n");
        let portable = &backups[backups.find("pub fn portable(").unwrap()..];
        let portable = &portable[..portable.find("\n}\n").unwrap()];
        assert!(portable.find("seed_poll_recents(&settings.extra)").unwrap() < portable.find("with_poll_recents(").unwrap());
    }

    /// SN-284: the Pin mentions stamp is set by all four writers, inside the
    /// settings lock, against the settings held before (never from a boot load).
    #[test]
    fn every_settings_writer_stamps_pin_mentions_inside_its_lock() {
        let src = this_file();
        let body = |start: &str| {
            let from = &src[src.find(start).unwrap_or_else(|| panic!("{start} exists"))..];
            from[..from.find("\n}\n").unwrap()].to_string()
        };
        let patch = body("pub(crate) fn commit_settings_patch(");
        assert!(patch.find("state.settings.lock()").unwrap() < patch.find("next.stamp_pin_mentions(").unwrap());
        assert!(patch.find("next.stamp_pin_mentions(").unwrap() < patch.find("*state_settings = next.clone()").unwrap());
        assert!(patch.contains("state_settings.chat_design.pin_mentions,"), "compared with the prior in-memory settings");
        let commit = body("pub(crate) fn commit_settings(");
        assert!(commit.find("copy.stamp_pin_mentions(").unwrap() < commit.find("*state_settings = copy").unwrap());
        let import = body("pub(crate) fn apply_imported_settings(");
        let second_lock = import.rfind("state.settings.lock()").unwrap();
        let stamp = import.find("imported.stamp_pin_mentions(").unwrap();
        assert!(second_lock < stamp && stamp < import.find("*state_settings = imported.clone()").unwrap());
        assert!(import[stamp..stamp + 120].contains("state_settings.chat_design.pin_mentions"), "against the live settings, not the earlier copy");
        let recover = include_str!("../services/settings_backups.rs").replace("\r\n", "\n");
        let recover = &recover[recover.find("pub fn recover(").unwrap()..];
        assert!(recover[..recover.find("\n}\n").unwrap()].contains("settings.stamp_pin_mentions(false,"));
        // The load fill runs once the file is read, saves, and never runs from apply_loaded_settings.
        let lib = include_str!("../lib.rs").replace("\r\n", "\n");
        let load = &lib[lib.find("fn load_settings_from_file(").unwrap()..];
        assert!(load[..load.find("\n}\n").unwrap()].contains("settings.fill_pin_mentions_stamp("));
        let boot = &lib[lib.find("fn apply_loaded_settings(").unwrap()..];
        assert!(!boot[..boot.find("\n}\n").unwrap()].contains("stamp"));
        assert!(NON_PORTABLE_KEYS.contains(&"pin_mentions_enabled_at_ms"));
    }

    #[test]
    fn every_settings_writer_stamps_emote_drops_where_it_stamps_pin_mentions() {
        let src = this_file();
        for (writer, var) in [
            ("pub(crate) fn commit_settings_patch(", "next"),
            ("pub(crate) fn commit_settings(", "copy"),
            ("pub(crate) fn apply_imported_settings(", "imported"),
        ] {
            let from = &src[src.find(writer).unwrap_or_else(|| panic!("{writer} exists"))..];
            let body = &from[..from.find("\n}\n").unwrap()];
            let pin = body.find(&format!("{var}.stamp_pin_mentions(")).unwrap_or_else(|| panic!("{writer} stamps pins"));
            let emote = body.find(&format!("{var}.stamp_emote_drops(state_settings.emote_drops_on(),")).unwrap_or_else(|| panic!("{writer} stamps emote drops"));
            assert!(pin < emote && emote - pin < 200, "{writer}: right after the pin stamp, inside the same lock");
        }
        let recover = include_str!("../services/settings_backups.rs").replace("\r\n", "\n");
        let recover = &recover[recover.find("pub fn recover(").unwrap()..];
        assert!(recover[..recover.find("\n}\n").unwrap()].contains("settings.stamp_emote_drops(false,"));
        let lib = include_str!("../lib.rs").replace("\r\n", "\n");
        let load = &lib[lib.find("fn load_settings_from_file(").unwrap()..];
        assert!(load[..load.find("\n}\n").unwrap()].contains("settings.fill_emote_drops_stamp("));
        assert!(NON_PORTABLE_KEYS.contains(&"emote_drops_enabled_at_ms"));
    }

    #[test]
    fn every_settings_writer_stamps_badge_ending_soon_where_it_stamps_emote_drops() {
        let src = this_file();
        for (writer, var) in [
            ("pub(crate) fn commit_settings_patch(", "next"),
            ("pub(crate) fn commit_settings(", "copy"),
            ("pub(crate) fn apply_imported_settings(", "imported"),
        ] {
            let from = &src[src.find(writer).unwrap_or_else(|| panic!("{writer} exists"))..];
            let body = &from[..from.find("\n}\n").unwrap()];
            let emote = body.find(&format!("{var}.stamp_emote_drops(state_settings.emote_drops_on(),")).unwrap_or_else(|| panic!("{writer} stamps emote drops"));
            let badge = body.find(&format!("{var}.stamp_badge_ending_soon(state_settings.badge_ending_soon_tiers(),")).unwrap_or_else(|| panic!("{writer} stamps badge ending soon"));
            assert!(emote < badge && badge - emote < 200, "{writer}: right after emote drops stamp, inside same lock");
        }
        let recover = include_str!("../services/settings_backups.rs").replace("\r\n", "\n");
        let recover = &recover[recover.find("pub fn recover(").unwrap()..];
        assert!(recover[..recover.find("\n}\n").unwrap()].contains("settings.stamp_badge_ending_soon((false, false),"));
        let lib = include_str!("../lib.rs").replace("\r\n", "\n");
        let load = &lib[lib.find("fn load_settings_from_file(").unwrap()..];
        assert!(load[..load.find("\n}\n").unwrap()].contains("settings.fill_badge_ending_soon_stamps("));
        assert!(NON_PORTABLE_KEYS.contains(&"badge_ending_soon_24h_enabled_at_ms"));
        assert!(NON_PORTABLE_KEYS.contains(&"badge_ending_soon_2h_enabled_at_ms"));
    }

    #[test]
    fn the_stamp_survives_the_patch_a_window_saves_and_never_reaches_a_backup() {
        // A window's save names chat_design (pins on) but never the stamp: the
        // writer's helper stamps it, and the stale window copy cannot undo it.
        let mut current = Settings::default();
        current.pin_mentions_enabled_at_ms = Some(77);
        let mut patch = serde_json::Map::new();
        patch.insert("pin_mentions_enabled_at_ms".into(), serde_json::json!(1));
        let next = apply_settings_patch(&current, patch).unwrap();
        assert_eq!(next.pin_mentions_enabled_at_ms, Some(77), "a patch never writes the stamp");
        // Nor the evolution line the viewer picked.
        current.evolution_home.insert("t".into(), "slowpoke".into());
        let mut patch = serde_json::Map::new();
        patch.insert("evolution_home".into(), serde_json::json!({}));
        patch.insert("evolution_auto_swap".into(), serde_json::json!(false));
        let next = apply_settings_patch(&current, patch).unwrap();
        assert_eq!(next.evolution_home, current.evolution_home);
        assert!(!next.evolution_auto_swap);
        // Off to on in a patch: stamped by the writer.
        let mut patch = serde_json::Map::new();
        patch.insert("chat_design".into(), {
            let mut d = serde_json::to_value(&current.chat_design).unwrap();
            d["pin_mentions"] = serde_json::json!(true);
            d
        });
        let mut next = apply_settings_patch(&current, patch).unwrap();
        assert!(next.stamp_pin_mentions(current.chat_design.pin_mentions, 500));
        assert_eq!(next.pin_mentions_enabled_at_ms, Some(500));
        let backup = crate::services::settings_backups::portable(&next).unwrap();
        assert!(backup.get("pin_mentions_enabled_at_ms").is_none(), "a backup never holds it");
    }

    #[test]
    fn set_vertical_view_flips_and_reports_a_change() {
        let mut s = Settings::default();
        assert!(!s.video_player.vertical_view, "landscape until picked");
        assert!(set_vertical_view(&mut s, true));
        assert!(s.video_player.vertical_view);
        assert!(!set_vertical_view(&mut s, true), "unchanged: nothing to write");
        assert!(set_vertical_view(&mut s, false));
        assert!(!s.video_player.vertical_view);
    }

    #[test]
    fn a_stale_video_player_patch_keeps_the_vertical_pick() {
        let mut current = Settings::default();
        set_vertical_view(&mut current, true);
        // A window's copy of the group from before the pick.
        let stale = serde_json::to_value(&Settings::default().video_player).unwrap();
        let next = apply_settings_patch(&current, patch(json!({ "video_player": stale }))).unwrap();
        assert!(next.video_player.vertical_view);
        // A group without the key at all (an older shell).
        let mut group = serde_json::to_value(&Settings::default().video_player).unwrap();
        group.as_object_mut().unwrap().remove("vertical_view");
        group["autoplay"] = json!(false);
        let next = apply_settings_patch(&current, patch(json!({ "video_player": group }))).unwrap();
        assert!(next.video_player.vertical_view);
        assert!(!next.video_player.autoplay, "the rest of the group still applies");
    }

    #[test]
    fn a_patch_with_a_stale_badge_order_keeps_the_canonical_one() {
        let mut current = Settings::default();
        current.chat_design.badge_order = vec!["streamnook".into(), "platform".into()];
        current.chat_design.hidden_badge_providers = vec!["ffz".into()];
        // A popout's copy of the group from before both changes, with another field moved.
        let mut stale = serde_json::to_value(&Settings::default().chat_design).unwrap();
        stale["badge_scale"] = json!(1.5);
        let next = apply_settings_patch(&current, patch(json!({ "chat_design": stale }))).unwrap();
        assert_eq!(next.chat_design.badge_order, current.chat_design.badge_order);
        assert_eq!(next.chat_design.hidden_badge_providers, current.chat_design.hidden_badge_providers);
        assert_eq!(next.chat_design.badge_scale, 1.5, "the rest of the group still applies");
        // A group without the keys at all (an older shell).
        let mut older = serde_json::to_value(&Settings::default().chat_design).unwrap();
        older.as_object_mut().unwrap().remove("badge_order");
        older.as_object_mut().unwrap().remove("hidden_badge_providers");
        let next = apply_settings_patch(&current, patch(json!({ "chat_design": older }))).unwrap();
        assert_eq!(next.chat_design.badge_order, current.chat_design.badge_order);
        assert_eq!(next.chat_design.hidden_badge_providers, vec!["ffz".to_string()]);
    }

    #[test]
    fn an_import_without_the_field_keeps_the_pick() {
        let mut current = Settings::default();
        current.video_player.vertical_view = true;
        let mut imported = Settings::default();
        let without = json!({ "video_player": { "autoplay": false } });
        keep_absent_vertical_view(without.as_object().unwrap(), &current, &mut imported);
        assert!(imported.video_player.vertical_view);
        // A backup that names it wins.
        let mut imported = Settings::default();
        let with = json!({ "video_player": { "vertical_view": false } });
        keep_absent_vertical_view(with.as_object().unwrap(), &current, &mut imported);
        assert!(!imported.video_player.vertical_view);
        // Import and backup restore both run it (both go through apply_imported_settings).
        let src = this_file();
        let import = &src[src.find("pub(crate) fn apply_imported_settings(").unwrap()..];
        let import = &import[..import.find("\n}\n").unwrap()];
        assert!(import.contains("keep_absent_vertical_view(incoming_obj, &current, &mut imported);"));
        assert!(import.contains("keep_absent_cosmetic_looks(incoming_obj, &current, &mut imported);"));
    }

    #[test]
    fn an_import_without_cosmetic_looks_keeps_existing_looks() {
        let mut current = Settings::default();
        current.cosmetics.looks = vec![crate::models::settings::CosmeticLook {
            id: "keep-me".into(),
            name: "Keep Me".into(),
            twitch_badge: Default::default(),
            seventv_badge: Default::default(),
            seventv_paint: Default::default(),
            chat_color: Default::default(),
            streamnook_badge: Default::default(),
            created_at_ms: 1,
            updated_at_ms: 2,
        }];
        let mut imported = Settings::default();
        let without = json!({ "cosmetics": { "profile_picture_source": "seventv" } });
        keep_absent_cosmetic_looks(without.as_object().unwrap(), &current, &mut imported);
        assert_eq!(imported.cosmetics.looks.len(), 1);
        assert_eq!(imported.cosmetics.looks[0].id, "keep-me");

        let mut imported = Settings::default();
        let with = json!({ "cosmetics": { "looks": [] } });
        keep_absent_cosmetic_looks(with.as_object().unwrap(), &current, &mut imported);
        assert!(imported.cosmetics.looks.is_empty());
    }

    #[test]
    fn the_vertical_pick_has_one_writer_that_takes_the_lock_writes_flushes_and_says_so() {
        let src = this_file();
        let body = &src[src.find("pub(crate) fn commit_vertical_view(").unwrap()..];
        let body = &body[..body.find("\n}\n").unwrap()];
        let at = |needle: &str| body.find(needle).unwrap_or_else(|| panic!("{needle} missing:\n{body}"));
        assert!(at("state.settings.lock()") < at("still_current()"));
        assert!(at("still_current()") < at("set_vertical_view(&mut state_settings, on)"));
        assert!(at("set_vertical_view(&mut state_settings, on)") < at("write_settings_to_disk(&settings)?"));
        assert!(at("write_settings_to_disk(&settings)?") < at("flush_now_if_phone_idle();"));
        // (No emit call spelled here: tests/event_registry.rs reads every emit
        // in src/ as an event name, string literals included.)
        assert!(at("vec![\"video_player\".to_string()]") < at("SETTINGS_UPDATED_EVENT, SettingsUpdated { source: None, keys }"));
    }

    #[test]
    fn the_badge_lists_have_one_writer_that_bumps_inside_the_lock_and_announces_after() {
        let src = this_file();
        let body = &src[src.find("pub(crate) fn commit_badge_lists(").unwrap()..];
        let body = &body[..body.find("\n}\n").unwrap()];
        let at = |needle: &str| body.find(needle).unwrap_or_else(|| panic!("{needle} missing:\n{body}"));
        assert!(at("state.settings.lock()") < at("change(&mut group)?"));
        assert!(at("change(&mut group)?") < at("badge_order::note_write("));
        assert!(at("badge_order::note_write(") < at("state_settings.chat_design = group;"));
        assert!(at("state_settings.chat_design = group;") < at("write_settings_to_disk(&settings)"));
        // A failed write puts the old lists back before answering, so nothing
        // runs on an order the file does not hold.
        assert!(at("write_settings_to_disk(&settings)") < at("state_settings.chat_design.badge_order = previous.0;"));
        assert!(at("state_settings.chat_design.badge_order = previous.0;") < at("return Err(e);"));
        assert!(at("return Err(e);") < at("flush_now_if_phone_idle();"));
        // (No emit call spelled here: tests/event_registry.rs reads every emit
        // in src/ as an event name, string literals included.)
        assert!(at("vec![\"chat_design\".to_string()]") < at("\"badge-order-changed\""));
        assert!(at("\"badge-order-changed\"") < at("changed_payload(order, rev, writer)"));
    }

    #[test]
    fn an_import_bumps_the_badge_order_inside_its_lock_and_announces_it() {
        let src = this_file();
        let import = &src[src.find("pub(crate) fn apply_imported_settings(").unwrap()..];
        let import = &import[..import.find("\n}\n").unwrap()];
        let second_lock = import.rfind("state.settings.lock()").unwrap();
        let bump = import
            .find("badge_order::note_write(&state_settings.chat_design.badge_order, &imported.chat_design.badge_order)")
            .expect("compared against the settings live in the lock, never the earlier copy");
        let assign = import.find("*state_settings = imported.clone()").unwrap();
        assert!(second_lock < bump && bump < assign, "the bump is inside the second lock, before the assignment");
        let named = import.find("\"badge-order-changed\"").expect("the import announces a changed order");
        assert!(assign < named, "announced after the lock");
        assert!(import[named..].contains("changed_payload(order, rev, None)"), "a Rust write names no writer");
    }

    #[test]
    fn the_door_checks_a_new_favorite_and_answers_the_stored_state() {
        let src = this_file();
        let door = &src[src.find("pub async fn set_favorite_channel(").unwrap()..];
        let door = &door[..door.find("\n}\n").unwrap()];
        assert!(door.contains("if wrote && favorite {"));
        assert!(door.contains("favorite_live_service::refresh_favorites(app, live_state, Some(key))"));
        assert!(door.contains("commit_favorite_patch(&app, &state,"));
        assert!(door.contains("Ok(Some(FavoriteAnswer { favorite: stored, id, rev }))"));
        let commit = door.find("commit_favorite_patch(&app, &state,").unwrap();
        let rev = door
            .find("let rev = crate::services::home_snapshot::following_rev_now().await;")
            .expect("the door answers the revision from following_rev_now");
        assert!(commit < rev, "the revision is read after the write");
    }

    #[test]
    fn an_import_keeps_this_machines_start_at_login() {
        // This computer starts at login and has shown the tray notice.
        let mut current = Settings::default();
        current.drops.start_at_login = true;
        current.drops.told_keep_running = true;
        // A backup from another computer: login start off, notice not shown,
        // Missing badges on.
        let mut imported = Settings::default();
        imported.drops.start_at_login = false;
        imported.drops.told_keep_running = false;
        imported.drops.collect_missing_badges = true;
        keep_this_machines_drops_fields(&current, &mut imported);
        assert!(imported.drops.start_at_login, "this computer's login start stays");
        assert!(imported.drops.told_keep_running, "the notice shown here stays shown");
        assert!(imported.drops.collect_missing_badges, "every other drops choice comes from the backup");
        // The other way: an import never turns login start on.
        let current = Settings::default();
        let mut imported = Settings::default();
        imported.drops.start_at_login = true;
        keep_this_machines_drops_fields(&current, &mut imported);
        assert!(!imported.drops.start_at_login);
        // Import and backup restore both run it (both go through apply_imported_settings).
        let src = this_file();
        let import = &src[src.find("pub(crate) fn apply_imported_settings(").unwrap()..];
        let import = &import[..import.find("\n}\n").unwrap()];
        assert!(import.contains("keep_this_machines_drops_fields(&current, &mut imported);"));
        assert!(import.ends_with("    Ok(imported)"));
    }

    #[test]
    fn a_malformed_value_is_refused_not_half_applied() {
        let current = Settings::default();
        assert!(apply_settings_patch(&current, patch(json!({ "favorite_streamers": "nope" }))).is_err());
    }

    #[test]
    fn boot_state_owes_setup_until_it_is_finished() {
        let mut settings = Settings::default();
        settings.setup_complete = false;
        assert!(boot_state(&settings, false).needs_setup);
        settings.setup_complete = true;
        let state = boot_state(&settings, true);
        assert!(!state.needs_setup);
        assert!(state.signed_in);
        let json = serde_json::to_value(&state).unwrap();
        for key in ["needs_setup", "signed_in", "sign_in_reason", "sign_in_text"] {
            assert!(json.get(key).is_some(), "{key} reaches the shell");
        }
    }
}
