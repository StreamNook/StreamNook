// Suppress clippy warnings for this release - these are style issues, not bugs!
#![allow(dead_code)]
#![allow(unused_imports)]
#![allow(unused_variables)]
#![allow(deprecated)]
#![allow(clippy::collapsible_if)]
#![allow(clippy::too_many_arguments)]
#![allow(clippy::needless_return)]
#![allow(clippy::ptr_arg)]
#![allow(clippy::type_complexity)]
#![allow(clippy::redundant_closure)]
#![allow(clippy::manual_map)]
#![allow(clippy::let_and_return)]
#![allow(clippy::single_match)]
#![allow(clippy::derivable_impls)]
#![allow(clippy::needless_borrow)]
#![allow(clippy::manual_div_ceil)]
#![allow(clippy::unwrap_or_default)]
#![allow(unused_mut)]
#![allow(unused_assignments)]
#![allow(clippy::needless_borrows_for_generic_args)]
#![allow(clippy::manual_flatten)]
#![allow(clippy::collapsible_match)]

// iOS has no Tauri runtime: the Swift app drives the core through ios_ffi,
// and sn-tauri-headless stands in for the `tauri` crate (see Cargo.toml).
#[cfg(target_os = "ios")]
extern crate sn_tauri_headless as tauri;

#[cfg(target_os = "ios")]
uniffi::setup_scaffolding!();

use commands::chat_profiles::{
    get_chat_profile_state, reset_builtin_chat_profile, set_active_chat_profile,
};
use commands::chat_translate::{
    get_translation_language, get_translation_languages, remove_translation_language, stop_translation_language,
    toggle_channel_auto_translate, translate_chat_message, translate_chat_messages,
};
use commands::chat_query::{
    get_chat_history_stats, get_chat_rule_errors, search_chat, preview_chat_rows, validate_chat_filter,
    validate_chat_phrase,
};
use commands::moderation_tools::{
    get_automod_queue, get_mod_slider_steps, get_mod_timeout_steps, get_streamer_mode_state, get_user_note,
    get_user_pronouns, moderate_chatter, parse_mod_timeout, resolve_automod_message, set_user_note,
    update_channel_info,
};
use commands::image_upload::{
    accept_image_upload_host, delete_image_upload, image_upload_hosts, image_upload_panel, open_image_uploads_folder,
    reupload_image, test_image_upload, upload_chat_image,
};
use commands::stream_manager::{
    check_stream_info, get_reward_queue, get_stream_manager, search_raid_targets, stream_manager_act,
    stream_manager_watch,
};
use commands::{
    accounts::*, activity_history::*, announcements::*, app::*, badge_metadata::*, badge_service::*,
    badges::*, bits::*, cache::*, channel_links::*, channel_panels::*, channel_state::*, chat::*, chat_identity::*, components::*,
    cosmetics_cache::*, diagnostic_logging::*, drops::*, emoji::*, emote_prefetch::*,
    emotes::*, eventsub::*, ffz::*, gifs::*, helix::*, home_snapshot::*, shared_chat::*, fonts::*, hype_train::*, i18n::*, identity::*, justlog::*, layout::*,
    link_preview::*, live_alerts::*, logs::*, media_glow::*, mod_log_storage::*, modroom::*, overlay_file::*, plugins::*,
    profile_cache::*, provider_browse::*,
    resub::*, session::*, settings::*, settings_fields::*, settings_lists::*, settings_extras::*, seventv::*, seventv_cosmetics::*,
    seventv_cosmetics_fetch::*, smiley_style::*, sn_cosmetics::*, song_id::*, spellcheck::*, stream_queue::*, streamnook_api::*, streaming::*, subscriptions::*,
    text_segments::*, twitch::*,
    universal_cache::*,
    user_profile::*, vod_progress::*, watch_session::*, watch_streak::*, whispers::*, mention_inbox::*, island_history::*, mention_pins::*, window_state::*,
};
// Desktop-only feature modules, excluded from the phone app (watch/earn/chat
// only): MultiNook tiling, Discord RPC, and profile-card screen capture.
#[cfg(desktop)]
use commands::{discord::*, emote_palette::*, multi_nook::*, popout_window::*, screen_capture::*};
#[cfg(target_os = "android")]
use commands::multi_nook::*;
use log::{debug, error, info, warn};
use models::settings::{AppState, CloseToTrayMode, Settings};
use services::background_service::BackgroundService;
use services::cache_service;
use services::drops_service::DropsService;
use services::inbound_link::{self as inbound, PendingLink};
use services::live_notification_service::LiveNotificationService;
use services::whisper_service::WhisperService;
use std::sync::{Arc, Mutex};
use crate::rt::Builder;
use tauri::{Emitter, Manager, WindowEvent};
// Tray + menu are desktop-only (no tray paradigm on Android).
#[cfg(desktop)]
use tauri::{
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
};
#[cfg(not(target_os = "ios"))]
use tauri_plugin_clipboard_manager::ClipboardExt;
use tokio::sync::Mutex as TokioMutex;

/// Read a `streamnook://` (or streamnook.app) share link into the stream key the
/// frontend's `startStream` takes: a bare login for Twitch, `provider:channel`
/// otherwise. Building and parsing both live in `services::share_link`, which
/// also refuses a platform this build cannot watch.
fn parse_watch_link(url: &tauri::Url) -> Option<String> {
    services::share_link::openable(url).map(|link| link.stream_key())
}

/// The stream key a `streamnook://` or streamnook.app link names, read as the
/// deep-link handler reads it (`parse_watch_link`); None when it names nothing
/// this build can watch. The iPhone hands the links it is opened with here.
#[tauri::command]
fn watch_link_key(url: String) -> Option<String> {
    tauri::Url::parse(&url).ok().as_ref().and_then(parse_watch_link)
}

/// Where a `streamnook://settings/...` or `streamnook://open/...` link in the
/// update notes goes; None for any other link (`services::app_links`).
#[tauri::command]
fn app_link_target(url: String) -> Option<services::app_links::AppLink> {
    services::app_links::parse(&url)
}

/// The link a share button copies for a stream. `channel` is the row's
/// `user_login`; `stream_id` its platform stream id, which names the live video
/// for a YouTube stream started from a channel.
#[tauri::command]
fn share_link(provider: Option<String>, channel: String, stream_id: Option<String>) -> Result<String, String> {
    use services::share_link as share;
    let provider = provider.unwrap_or_else(|| "twitch".to_string());
    let channel = share::share_channel(&provider, &channel, stream_id.as_deref());
    share::share_url(&provider, &channel, &share::day_tag())
        .ok_or_else(|| format!("Nothing to share for {provider} channel {channel:?}"))
}

/// Take the link the app was opened with, or the newest one that arrived while
/// no page was listening (returns and clears it). One slot holds every kind of
/// link on every platform, so a link opened while the window was closed still
/// reaches the window created for it.
#[tauri::command]
fn take_pending_link(app: crate::rt::AppHandle) -> Option<inbound::TakenLink> {
    let slot = app.try_state::<PendingLink>()?;
    slot.take()
}

/// The stamp of the link waiting in the slot, without taking it. A page that
/// mounts after a link arrived has no event it could have heard, so it asks here
/// what it missed (see `link_superseded`).
#[cfg(desktop)]
#[tauri::command]
fn peek_pending_link_stamp(app: crate::rt::AppHandle) -> Option<u64> {
    let slot = app.try_state::<PendingLink>()?;
    slot.peek_stamp()
}

/// The person acted while a link was waiting (the app is still starting): drop
/// the waiting link when the page had already heard of it (`stamp <= seen`), so
/// it does not open over what they just chose. A link stored after the action,
/// one the page has not heard of, stays.
#[cfg(desktop)]
#[tauri::command]
fn link_superseded(app: crate::rt::AppHandle, seen: u64) {
    if let Some(slot) = app.try_state::<PendingLink>() {
        slot.drop_if_older(seen.saturating_add(1));
    }
}

/// What a Twitch category link names, asked once per id by the page that shows
/// it. An id that is not a Twitch category id answers `unreachable` with no
/// request.
#[tauri::command]
async fn resolve_category_link(id: String) -> services::category_link::CategoryAnswer {
    services::category_link::resolve(&id).await
}

/// The link a Share button copies for a category. Refuses an id the share page
/// would answer with a 404.
#[tauri::command]
fn category_share_link(id: String, name: String) -> Result<String, String> {
    services::category_link::share_link_for(&id, &name, &services::share_link::day_tag())
}

/// What a `streamnook://` or streamnook.app link opens, read as the one door
/// reads it: a channel, a badge or a category; None for any other link. The
/// iPhone hands the links it is opened with here, since it has no deep-link
/// plugin and so no slot and no event.
#[tauri::command]
fn inbound_link(url: String) -> Option<inbound::InboundLink> {
    tauri::Url::parse(&url).ok().as_ref().and_then(inbound::route)
}

/// First-paint signal from the webview. The main window is created hidden
/// (config `visible: false`) so cold start never shows a blank shell; the
/// frontend invokes this after its first painted frame. Saved geometry is
/// restored here rather than by the window-state plugin's ready-time hook
/// (skip_initial_state below): the plugin's MAXIMIZED restore runs
/// SW_MAXIMIZE, which force-shows a hidden window before anything painted.
/// Restoring while hidden, then showing, keeps the gate intact and a
/// maximized session comes back maximized in a single ShowWindow.
#[cfg(desktop)]
#[tauri::command]
fn reveal_main_window(app: crate::rt::AppHandle) {
    use tauri_plugin_window_state::{StateFlags, WindowExt};
    if let Some(window) = app.get_webview_window("main") {
        if !window.is_visible().unwrap_or(false) {
            let _ = window.restore_state(
                StateFlags::SIZE | StateFlags::POSITION | StateFlags::MAXIMIZED,
            );
            info!("[Main] reveal: first paint signaled, geometry restored");
        } else {
            // Failsafe or tray already showed it; the signal still proves the
            // frontend->reveal path works (it was silently ACL-blocked once).
            info!("[Main] reveal: first paint signaled (window already shown)");
        }
        let _ = window.show();
        let _ = window.set_focus();
        services::app_exit::note_main_shown();
    }
}

/// Mobile twin of the reveal command. The shared frontend invokes it on first
/// paint whatever the platform; on Android the activity owns visibility (tao's
/// `set_visible` is a no-op there), so there is nothing to reveal, but the
/// command must exist and be allowed or the invoke is denied at the ACL.
#[cfg(mobile)]
#[tauri::command]
fn reveal_main_window(_app: crate::rt::AppHandle) {}

/// Dead-window net for the hidden-until-ready gate: if the frontend never
/// reaches its reveal invoke (boot crash, failed chunk load, wedged webview),
/// show the window anyway so the app can never run headless. The window paints
/// its configured background color, so a forced early show is dark, not white.
#[cfg(desktop)]
fn arm_reveal_failsafe(handle: crate::rt::AppHandle) {
    std::thread::spawn(move || {
        std::thread::sleep(std::time::Duration::from_secs(5));
        if let Some(window) = handle.get_webview_window("main") {
            if !window.is_visible().unwrap_or(false) {
                warn!("[Main] reveal failsafe fired: frontend never signaled first paint");
                let _ = window.show();
                services::app_exit::note_main_shown();
            }
        }
    });
}

/// The window chrome the config files give the main window, re-applied when
/// Rust recreates it (tray click, or Go Live after the window was destroyed).
///
/// `tauri.macos.conf.json` decorates the window and floats real traffic
/// lights over the page; `tauri.conf.json` (Windows/Linux) is borderless
/// because the React title bar draws its own controls. A recreated window
/// built with the Windows values on macOS came back with NO traffic lights,
/// and since the React title bar renders no minimize/close cluster on macOS,
/// no way to close or minimize it at all. `tests/macos_window_parity.rs`
/// pins these literals to the config; `src/utils/ensureMainWindow.ts` is the
/// JS twin.
#[cfg(desktop)]
fn main_window_chrome(
    builder: crate::rt::WebviewWindowBuilder<'_, crate::rt::AppHandle>,
) -> crate::rt::WebviewWindowBuilder<'_, crate::rt::AppHandle> {
    // cfg on `let` rebindings, the same idiom the tray builder uses below
    // (`icon_as_template`): three of the four macOS calls only exist on
    // macOS, so a plain chain would not compile on Windows.
    #[cfg(target_os = "macos")]
    let builder = crate::platform::writing_tools::without_writing_tools(builder)
        .decorations(true)
        .title_bar_style(tauri::TitleBarStyle::Overlay)
        .hidden_title(true)
        .traffic_light_position(tauri::LogicalPosition::new(20.0, 22.0));
    #[cfg(not(target_os = "macos"))]
    let builder = builder.decorations(false);
    // Linux: always opaque. The CEF runtime's windowed browser cannot paint a
    // transparent window (see linux_window_frame), so there is no rounded
    // frame to build; the config's background colour stands.
    builder
}

/// Bring the main StreamNook window forward — used by the tray icon left-click
/// and the "Show StreamNook" menu item. Restores from minimized if needed and
/// re-shows if the window was hidden to the tray on close.
#[cfg(desktop)]
pub(crate) fn show_main_window(app: &crate::rt::AppHandle) {
    // A show is a new main lifetime: a teardown or fallback destroy that was
    // armed for the window before it stands down.
    services::background_mode::note_main_window_shown();
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
        services::app_exit::note_main_shown();
        #[cfg(target_os = "linux")]
        commands::twitch::linux_overlays::show_with_main(app);
        services::background_mode::refresh_tray(app);
        return;
    }
    // Main was fully closed (the streamer went live, which destroys it to free its
    // ~350MB of webview + player memory). Recreate it from the same options the
    // config defines so the app shell, overlays, and player come back identically.
    // The WebView2 browser args are applied process-wide via env var, so no
    // per-window arg work is needed here.
    //
    // URL: in a DEBUG build (`tauri dev`) runtime-created windows are NOT
    // auto-pointed at the Vite dev server the way config-defined windows are, so an
    // App URL loads the (unbuilt) bundled dist and renders blank white. Use the dev
    // URL explicitly in debug; the shipped release loads the bundled index.html.
    let app_url = if cfg!(debug_assertions) {
        app.config()
            .build
            .dev_url
            .clone()
            .map(tauri::WebviewUrl::External)
            .unwrap_or_else(|| tauri::WebviewUrl::App("index.html".into()))
    } else {
        tauri::WebviewUrl::App("index.html".into())
    };
    let builder = crate::rt::WebviewWindowBuilder::new(app, "main", app_url)
        .title("StreamNook")
        .inner_size(1600.0, 1000.0)
        .min_inner_size(320.0, 180.0)
        .center()
        .resizable(true)
        // Matches the config window's backgroundColor so the shell paints dark
        // while the webview boots. Recreation is user-initiated (tray click), so
        // the window shows immediately instead of gating on the reveal signal;
        // saved geometry is restored below since skip_initial_state("main")
        // covers every creation of this label, not just the first.
        .background_color(tauri::window::Color(0x0c, 0x0c, 0x0d, 0xff));
    // Linux: downloads from the page land in the Downloads folder, as they do
    // from the config-built window.
    #[cfg(target_os = "linux")]
    let builder = builder.on_download(linux_cef::on_download);
    match main_window_chrome(builder).build() {
        Ok(win) => {
            debug!("[Main] Recreated main window on demand");
            services::app_exit::note_main_shown();
            {
                use tauri_plugin_window_state::{StateFlags, WindowExt};
                let _ = win.restore_state(
                    StateFlags::SIZE | StateFlags::POSITION | StateFlags::MAXIMIZED,
                );
            }
            // Re-point the UI-hang watchdog at the new HWND. The old watchdog
            // thread self-exits once its HWND is destroyed (see ui_hang_watchdog).
            #[cfg(windows)]
            if let Ok(hwnd) = win.hwnd() {
                services::ui_hang_watchdog::start_for_hwnd(hwnd.0 as isize);
            }
            #[cfg(windows)]
            services::webview2_failures::watch(&win);
            // Re-attach the aspect lock to the NEW window. Not `#[cfg(windows)]`
            // any more: Linux writes size hints on the X window, and a
            // recreated window is a new X window with no hints on it, so
            // skipping this here would silently leave the lock off for the rest
            // of the session on that platform.
            // On the window's own thread: `SetWindowSubclass` cannot subclass a
            // window from another thread, and the async commands (Donate,
            // Subscribe, `ensure_main_window`) reach here from a tokio worker.
            let aspect_win = win.clone();
            let _ = app.run_on_main_thread(move || services::window_aspect::install(&aspect_win));
            services::background_mode::refresh_tray(app);
        }
        Err(e) => error!("[Main] Failed to recreate main window: {e}"),
    }
}

/// Pull an oversized saved restore rect back inside the monitor's work area.
///
/// Only the size is corrected, and `showCmd` is untouched, so a window that restored
/// maximized stays maximized with no flash and only its restore geometry changes.
/// Keeping left/top also sidesteps the workspace-vs-screen coordinate ambiguity of
/// `rcNormalPosition`.
#[cfg(windows)]
fn sanitize_restore_rect(window: &crate::rt::WebviewWindow) {
    use windows::Win32::Foundation::HWND;
    use windows::Win32::UI::WindowsAndMessaging::{
        GetWindowPlacement, SetWindowPlacement, WINDOWPLACEMENT,
    };

    let Ok(Some(monitor)) = window.current_monitor() else {
        return;
    };
    let work = monitor.work_area();
    let Ok(raw) = window.hwnd() else {
        return;
    };
    let hwnd = HWND(raw.0 as *mut std::ffi::c_void);

    let mut placement = WINDOWPLACEMENT {
        length: std::mem::size_of::<WINDOWPLACEMENT>() as u32,
        ..Default::default()
    };
    if unsafe { GetWindowPlacement(hwnd, &mut placement) }.is_err() {
        return;
    }

    let r = placement.rcNormalPosition;
    let (w, h) = (r.right - r.left, r.bottom - r.top);
    let (max_w, max_h) = (work.size.width as i32, work.size.height as i32);
    if w <= max_w && h <= max_h {
        return;
    }

    placement.rcNormalPosition.right = r.left + w.min(max_w);
    placement.rcNormalPosition.bottom = r.top + h.min(max_h);
    let _ = unsafe { SetWindowPlacement(hwnd, &placement) };
    debug!("[Main] Clamped oversized restore rect to the monitor work area");
}

/// Get-or-create the main window. Invoked from a MultiChat popout when an action
/// needs the main app (badge/paint overlay, public profile viewer, whisper,
/// watch-in-main, clip/VOD playback, or the "open main app" button) after Go Live
/// destroyed it. Shows the existing window if it's only hidden.
///
/// Async: it may build the main window, and a sync command runs on the main
/// thread, where building a window deadlocks on Windows.
#[cfg(desktop)]
#[tauri::command]
async fn ensure_main_window(app: crate::rt::AppHandle) {
    show_main_window(&app);
}

/// Destroy the main window (Go Live closes it to free its memory). Done Rust-side
/// so it bypasses BOTH the JS `core:window:allow-destroy` permission and the
/// close-to-tray CloseRequested interception (a forceful destroy fires no
/// CloseRequested). The caller stops the stream + drops first; Rust releases the
/// window's IRC claims on the resulting Destroyed event.
#[cfg(desktop)]
#[tauri::command]
fn close_main_window(app: crate::rt::AppHandle) {
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.destroy();
    }
}

#[cfg(target_os = "android")]
mod android_notify;
#[cfg(target_os = "android")]
mod cast_plugin;
mod commands;
#[cfg(target_os = "ios")]
mod ios_ffi;
#[cfg(any(mobile, test))]
mod memory_purge;
/// Process entry for the CEF-based Linux build; `main.rs` calls `enter`
/// before anything else.
#[cfg(target_os = "linux")]
pub mod linux_cef;
mod linux_desktop_entry;
mod linux_graphics;
mod linux_window_frame;
#[cfg(target_os = "linux")]
mod linux_x11;
mod models;
mod platform;
mod plugin_host;
pub mod rt;
mod services;
// The source-text checks in tests/, run in this crate's own test binary (see the file).
#[cfg(test)]
mod source_pins;
#[cfg(target_os = "android")]
mod speech_plugin;
#[cfg(target_os = "android")]
mod twitch_login_plugin;
mod utils;

/// What the saved settings feed at launch: the chat rule engine (highlights,
/// ignores, saved filters, the composer's emote matching and chatter names),
/// streamer mode, the mention and whisper inboxes, mentions while you're away
/// and hidden channels. Runs on the file read at the top of `run()`, and again
/// on a phone once its data folder resolves, since that first read falls back
/// to the defaults there.
fn apply_loaded_settings(settings: &Settings) {
    services::i18n::refresh(settings);
    services::chat_rules::ChatRules::refresh(settings);
    services::streamer_mode::StreamerMode::refresh(settings);
    services::chat_profiles::ChatProfiles::refresh(settings);
    services::mention_ping::refresh(settings);
    services::mention_inbox::refresh(settings);
    services::streamnook_alert::refresh(settings);
    // Mentions while you're away: told once at launch when on, then pulled.
    services::mention_watch::client::seed(settings);
    services::whisper_inbox::refresh_settings(settings);
    services::hidden_channels::refresh(settings);
    #[cfg(mobile)]
    services::ad_bypass::seed_settings(&settings.video_player);
}

/// Load settings from the custom location in the same directory as cache
fn load_settings_from_file() -> Result<Settings, Box<dyn std::error::Error>> {
    let app_dir = cache_service::get_app_data_dir()?;
    let settings_path = app_dir.join("settings.json");

    if !settings_path.exists() {
        return Ok(Settings::default());
    }

    let json = std::fs::read_to_string(&settings_path)?;
    let mut settings: Settings = match serde_json::from_str(&json) {
        Ok(settings) => settings,
        // A file that no longer loads is rebuilt from the newest daily copy
        // rather than replaced by a fresh install's settings.
        Err(e) => match services::settings_backups::recover(&settings_path, &e.to_string()) {
            Some(settings) => settings,
            None => return Err(e.into()),
        },
    };
    repair_protocol_relative_avatars(&mut settings);
    settings.retire_legacy_live_edge_gap();
    settings.enable_low_latency_engine_once();
    settings.scope_blend_header_marks_once();
    settings.move_room_modes_to_prompt_once();
    settings.move_badge_fold_to_show_all_once();
    settings.adopt_first_run_look_once();
    settings.retire_mod_tiles();
    settings.lift_custom_theme_muted();
    settings.map_legacy_event_keys();
    settings.retire_oled_v2();
    settings.adopt_multi_nook_start_volume_once();
    settings.adopt_vote_cards_once();
    services::favorite_channels::repair(&mut settings);
    // SN-284: a file with Pin mentions on and no stamp (written before the
    // stamp existed) is stamped with now, once, and saved. A file that holds a
    // stamp is left alone, so a launch never changes which pins may show.
    let now_ms = chrono::Utc::now().timestamp_millis();
    let pins_filled = settings.fill_pin_mentions_stamp(now_ms);
    let emote_drops_filled = settings.fill_emote_drops_stamp(now_ms);
    let badge_rem_filled = settings.fill_badge_ending_soon_stamps(now_ms);
    if pins_filled || emote_drops_filled || badge_rem_filled {
        if let Err(e) = commands::settings::write_settings_to_disk_sync(&settings) {
            log::warn!("[Settings] could not save the alert stamps: {e}");
        }
    }
    Ok(settings)
}

/// Rewrite follow avatars that were stored protocol-relative (`//host/path`).
///
/// Fixing the parse only helps rows imported AFTER the fix. Every existing install
/// already has a settings file full of unloadable URLs (measured: 253 of 258 on one
/// real account), and nothing would repair them short of the user signing out and
/// re-importing, because the backfill only fills avatars that are `None` and these
/// are not None, they are wrong.
///
/// Done on LOAD rather than as a one-shot migration: it is a string check over a few
/// hundred rows with no network and no write of its own, so it costs nothing to
/// re-run, and it needs no migration flag to get right. The next ordinary settings
/// save persists the repaired values.
fn repair_protocol_relative_avatars(settings: &mut Settings) {
    let mut fixed = 0usize;
    for follow in &mut settings.provider_follows {
        let Some(url) = follow.avatar.as_deref() else {
            continue;
        };
        let fixed_url = services::providers::youtube::absolutize_url(url);
        if fixed_url != url {
            follow.avatar = Some(fixed_url);
            fixed += 1;
        }
    }
    if fixed > 0 {
        log::info!("[Follows] repaired {} protocol-relative avatar url(s)", fixed);
    }
}

/// Clean up leftover files from previous update attempts
fn cleanup_update_artifacts() {
    // macOS: the bundle swap moves the staged .app out of the staging folder
    // but nothing removes the 33 MB tarball it came from (the Windows batch
    // deletes its own temp folder; the macOS helper only swaps and relaunches).
    // By the time this runs the swap is over, so the folder is dead weight.
    if cfg!(target_os = "macos") {
        let staging = std::env::temp_dir().join("StreamNook-update");
        if staging.is_dir() {
            debug!("[Main] Removing the update staging folder {:?}", staging);
            let _ = std::fs::remove_dir_all(&staging);
        }
    }
    // Windows: the installer the move from the portable copy ran
    // (services::installer_update::apply), and the ones tauri-plugin-updater
    // ran for installed updates. The plugin writes each into its own
    // `StreamNook-<version>-updater-*` folder and exits before it can delete
    // it. They have finished by the time the app they started is running; if
    // one has not quite exited, the next launch gets it.
    if cfg!(windows) {
        let temp = std::env::temp_dir();
        let installer = temp.join("StreamNook-update").join("StreamNook-Setup.exe");
        if installer.is_file() {
            debug!("[Main] Removing the finished installer {:?}", installer);
            let _ = std::fs::remove_file(&installer);
        }
        if let Ok(entries) = std::fs::read_dir(&temp) {
            for entry in entries.flatten() {
                let name = entry.file_name().to_string_lossy().into_owned();
                if name.starts_with("StreamNook-") && name.contains("-updater-") && entry.path().is_dir() {
                    debug!("[Main] Removing the finished update installer folder {:?}", entry.path());
                    let _ = std::fs::remove_dir_all(entry.path());
                }
            }
        }
    }
    if let Ok(current_exe) = std::env::current_exe() {
        if let Some(exe_dir) = current_exe.parent() {
            // Remove leftover StreamNook_new.exe if it exists
            let temp_exe = exe_dir.join("StreamNook_new.exe");
            if temp_exe.exists() {
                debug!("[Main] Cleaning up leftover update file: {:?}", temp_exe);
                let _ = std::fs::remove_file(&temp_exe);
            }

            // Remove leftover update batch script if it exists
            let batch_file = exe_dir.join("update_streamnook.bat");
            if batch_file.exists() {
                debug!("[Main] Cleaning up leftover batch file: {:?}", batch_file);
                let _ = std::fs::remove_file(&batch_file);
            }
        }
    }
}

/// One-time cleanup for users upgrading from a Streamlink-bundled build. Older
/// releases shipped a ~200 MB `streamlink/` folder next to the exe; native
/// resolution no longer needs it, so remove it in the background to reclaim the
/// space. Best-effort and silent: any failure is logged and simply retried on
/// the next launch. Runs off the main thread so a large delete never delays
/// startup.
fn cleanup_legacy_streamlink_bundle() {
    let Some(exe_dir) = std::env::current_exe()
        .ok()
        .and_then(|p| p.parent().map(|d| d.to_path_buf()))
    else {
        return;
    };
    let streamlink_dir = exe_dir.join("streamlink");
    if !streamlink_dir.exists() {
        return;
    }
    std::thread::spawn(move || match std::fs::remove_dir_all(&streamlink_dir) {
        Ok(_) => debug!(
            "[Cleanup] Removed legacy bundled streamlink folder: {:?}",
            streamlink_dir
        ),
        Err(e) => debug!(
            "[Cleanup] Could not remove legacy streamlink folder {:?}: {}",
            streamlink_dir, e
        ),
    });
}

/// `async` on purpose: a non-async command runs on the UI thread, and a
/// pasteboard read blocks until the app that owns the clipboard delivers its
/// promised data. A hung source app then hung our window (macOS). The
/// clipboard plugin's own `read_text` command is async for the same reason.
#[cfg(not(target_os = "ios"))]
#[tauri::command]
async fn read_clipboard_text_native(app: crate::rt::AppHandle) -> Result<String, String> {
    app.clipboard().read_text().map_err(|e| e.to_string())
}

#[cfg(target_os = "ios")]
#[tauri::command]
async fn read_clipboard_text_native(_app: crate::rt::AppHandle) -> Result<String, String> {
    Err(ios_ffi::not_wired(&services::i18n::t("rs-lib-ios-read-clipboard")))
}

/// Development builds only: `StreamNook --print-credential <file name>` prints
/// one stored credential (for example `.twitch_drops_token`) as JSON and exits.
/// The hand-run probes in `scripts/` read the drops token this way, since the
/// files are sealed by `services::token_vault`. Release builds do not contain it.
#[cfg(all(debug_assertions, desktop))]
pub fn print_credential_if_asked() {
    let mut args = std::env::args().skip(1);
    if args.next().as_deref() != Some("--print-credential") {
        return;
    }
    let code = match args.next() {
        Some(name) if !name.is_empty() && !name.contains(['/', '\\']) => {
            let loaded = services::twitch_service::get_app_data_dir().and_then(|dir| {
                services::token_vault::load_json::<serde_json::Value>(&dir.join(&name))
            });
            match loaded {
                Ok(Some(value)) => {
                    println!("{value}");
                    0
                }
                Ok(None) => {
                    eprintln!("no stored credential named {name}");
                    1
                }
                Err(e) => {
                    eprintln!("{e:#}");
                    1
                }
            }
        }
        _ => {
            eprintln!("usage: StreamNook --print-credential <file name, e.g. .twitch_drops_token>");
            2
        }
    };
    services::app_exit::process_exit(
        code,
        &format!(
            "credential CLI (--print-credential) finished in its own process (pid {}), not the app",
            std::process::id()
        ),
    );
}

/// Ends the process before the app starts (`main.rs`), recording why in the
/// app log first.
pub fn exit_before_start(code: i32, reason: &str) -> ! {
    services::app_exit::process_exit(
        code,
        &format!("{reason} (pid {}, before the app started)", std::process::id()),
    )
}

/// Builds the WebView2 browser-argument string from the app's own disabled
/// features plus any switches inherited from the environment. Chromium honours
/// only the last `--disable-features` switch it sees, so both feature lists are
/// folded into one; every other inherited switch is appended unchanged.
/// Switches are split on whitespace, so a switch value containing spaces is
/// not supported.
fn merge_webview_args(own_disabled_features: &str, inherited: Option<&str>) -> String {
    let mut disabled: Vec<&str> = own_disabled_features
        .split(',')
        .filter(|f| !f.is_empty())
        .collect();
    let mut rest: Vec<&str> = Vec::new();
    for switch in inherited.unwrap_or("").split_whitespace() {
        match switch.strip_prefix("--disable-features=") {
            Some(list) => {
                for feature in list.split(',').filter(|f| !f.is_empty()) {
                    if !disabled.contains(&feature) {
                        disabled.push(feature);
                    }
                }
            }
            None => rest.push(switch),
        }
    }
    let mut args = format!("--disable-features={}", disabled.join(","));
    for switch in rest {
        args.push(' ');
        args.push_str(switch);
    }
    args
}

#[cfg(test)]
mod webview_args_tests {
    use super::merge_webview_args;

    #[test]
    fn keeps_own_features_without_inherited_args() {
        assert_eq!(merge_webview_args("A,B", None), "--disable-features=A,B");
    }

    #[test]
    fn folds_inherited_disable_features_into_one_switch() {
        assert_eq!(
            merge_webview_args(
                "A,B",
                Some("--force-color-profile=srgb --disable-features=B,C  --disable-direct-composition-video-overlays")
            ),
            "--disable-features=A,B,C --force-color-profile=srgb --disable-direct-composition-video-overlays"
        );
    }

    #[test]
    fn media_keys_off_joins_the_one_disable_features_switch() {
        let launch = merge_webview_args("A,B", Some("--force-color-profile=srgb"));
        assert_eq!(
            merge_webview_args("HardwareMediaKeyHandling", Some(&launch)),
            "--disable-features=HardwareMediaKeyHandling,A,B --force-color-profile=srgb"
        );
    }
}

/// This device's run state and whether it is away, as saved.
#[cfg(desktop)]
pub(crate) fn automations_state(app: &crate::rt::AppHandle) -> (models::automations::RunState, bool) {
    app.try_state::<AppState>()
        .and_then(|s| s.settings.lock().ok().map(|g| (g.automations.run, g.automations.away.is_some())))
        .unwrap_or_default()
}

/// The tray's two automation rows, worded for what a click does now, in a given translator.
#[cfg(desktop)]
pub(crate) fn automations_tray_labels_in(
    (run, away): (models::automations::RunState, bool),
    tr: &sn_i18n::Translator,
) -> (String, String) {
    (
        if run == models::automations::RunState::Off {
            tr.t("tray-automations-resume")
        } else {
            tr.t("tray-automations-pause")
        },
        if away {
            tr.t("tray-automations-back")
        } else {
            tr.t("tray-automations-away")
        },
    )
}

/// The tray's two automation rows, worded for what a click does now (English default).
#[cfg(all(desktop, test))]
fn automations_tray_labels(state: (models::automations::RunState, bool)) -> (String, String) {
    automations_tray_labels_in(state, &sn_i18n::Translator::new(sn_i18n::LocaleId::EnUs))
}

/// What "Pause" or "Resume" sets: Off when running, else what it last ran as
/// (never Off).
#[cfg(desktop)]
fn automations_next_run(run: models::automations::RunState, last_active: models::automations::RunState) -> models::automations::RunState {
    use models::automations::RunState;
    match run {
        RunState::Off if last_active == RunState::Off => RunState::Test,
        RunState::Off => last_active,
        _ => RunState::Off,
    }
}

/// A tray click on an automation row.
#[cfg(desktop)]
fn automations_tray_click(app: &crate::rt::AppHandle, id: &str) {
    let Some((run, last_active, away)) = app
        .try_state::<AppState>()
        .and_then(|s| s.settings.lock().ok().map(|g| (g.automations.run, g.automations.last_active, g.automations.away.is_some())))
    else {
        return;
    };
    let answer = if id == "automations_run" {
        commands::account_automations::automations_set_run(app.clone(), automations_next_run(run, last_active))
    } else {
        // Set uses the last message (else "Back soon"); clearing is "I'm back".
        commands::account_automations::automations_set_away(app.clone(), if away { None } else { Some(String::new()) }).map(|_| ())
    };
    if let Err(e) = answer {
        warn!("[Tray] automations click failed: {e}");
    }
}

#[cfg(all(test, desktop))]
mod automations_tray_tests {
    use super::*;
    use models::automations::RunState::{Off, On, Test};

    #[test]
    fn the_rows_say_what_a_click_does() {
        assert_eq!(
            automations_tray_labels((Off, false)),
            ("Resume automations".to_string(), "Set away".to_string())
        );
        assert_eq!(
            automations_tray_labels((On, true)),
            ("Pause automations".to_string(), "I'm back".to_string())
        );
        assert_eq!(automations_tray_labels((Test, false)).0, "Pause automations");

        let fr = sn_i18n::Translator::new(sn_i18n::LocaleId::Fr);
        assert_eq!(
            automations_tray_labels_in((Off, false), &fr),
            (
                "Reprendre les automatisations".to_string(),
                "Passer en absent".to_string()
            )
        );
    }

    #[test]
    fn pause_and_resume_return_to_what_ran_before() {
        assert_eq!(automations_next_run(On, Test), Off);
        assert_eq!(automations_next_run(Test, On), Off);
        assert_eq!(automations_next_run(Off, On), On);
        assert_eq!(automations_next_run(Off, Off), Test, "last_active is never Off, but a damaged file must not stay off");
    }
}

/// Flush every debounced store before the process dies; each is a no-op when
/// nothing is dirty. The run loop's `Exit` arm calls it, and on iOS so does
/// the move to the background, after which the app may be ended unseen.
pub(crate) fn flush_debounced_stores() {
    let _ = commands::settings::flush_settings_now();
    let _ = services::universal_cache_service::flush_manifest_now();
    let _ = services::mod_log_storage_service::ModLogStorageService::flush_now();
    let _ = services::whisper_store::flush_now();
    let _ = services::mention_inbox::flush_now();
    let _ = services::vod_progress_service::flush_now();
    #[cfg(desktop)]
    let _ = commands::popout_window::flush_now();
    let _ = services::activity_history_service::flush_now();
    let _ = services::song_id::history::flush_now();
    let _ = services::chat_logger_service::ChatLoggerService::flush_all();
    services::account_automations::flush();
}

/// Shared app entry point. Desktop's `main.rs` calls this directly; on mobile
/// Tauri's generated Android/iOS project loads this library and invokes `run()`
/// via the `mobile_entry_point` macro.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    // Linux: Chromium's switches, the sandbox decision and the CEF helper
    // hand-off all happened in `linux_cef::enter` before this function was
    // called (CEF re-executes this binary for its helpers, which must never
    // reach the code below). Only the log lines it produced are left to write.
    //
    // Windows: an old portable copy hands over to the installed app here, and a
    // build older than one that already ran asks first. Before anything else,
    // so a hand-over never registers protocols, takes the single-instance lock
    // or starts WebView2.
    #[cfg(windows)]
    services::installer_update::startup();
    services::app_exit::note_started();

    // Apply WebView2 browser arguments uniformly to every webview in the process.
    // Setting them via this env var (inherited by the msedgewebview2.exe child)
    // instead of on a single window in tauri.conf.json avoids HRESULT 0x8007139F
    // ("group or resource is not in the correct state"): WebView2 rejects any window
    // that requests different browser args than an existing window sharing the same
    // user-data folder. Pinning the args on only the main window broke every
    // Rust-created window on the default profile (7TV login/refresh, automation,
    // chat-identity). One uniform set keeps the main-window tweaks (audio in-process,
    // SmartScreen off) while letting those popups open again.
    //
    // CalculateNativeWinOcclusion is disabled: with it on, the UI thread wedges in a
    // blocking COM call whenever the window is occluded (covered, not minimized) or the
    // shell queries it (taskbar jump list / thumbnail), showing "(Not Responding)" for
    // tens of seconds until the call returns. This is a separate fault from the
    // alt-tab/minimize freeze, which was the composited child-HWND webview and is fixed
    // by not enabling `tauri/unstable`. Disabling the occlusion calc only stops Chromium
    // throttling hidden windows, a negligible cost for one media window.
    //
    // Switches already in WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS when the app
    // starts are kept and merged in rather than overwritten, so a single launch
    // can try a Chromium switch (video overlay, colour profile, decoder) on an
    // affected machine without a rebuild. This is the variable WebView2 itself
    // reads, so it grants nothing a plain WebView2 host would not.
    let inherited_webview_args = std::env::var("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS")
        .ok()
        .filter(|a| !a.trim().is_empty());
    let mut webview_args = merge_webview_args(
        "msWebOOUI,msPdfOOUI,msSmartScreenProtection,AudioServiceOutOfProcess,CalculateNativeWinOcclusion",
        inherited_webview_args.as_deref(),
    );
    // Match Linux CEF (linux_graphics.rs): let streams and custom notification
    // sounds (`HTMLAudioElement.play()` / `AudioContext`) play without waiting
    // for a click in each window (SN-789 #7).
    if !webview_args.contains("--autoplay-policy=") {
        webview_args.push_str(" --autoplay-policy=no-user-gesture-required");
    }
    // Headless debugging: SN_CDP_PORT=<port> opens the webview's remote debug
    // port on localhost so tooling can inspect the live page (heap snapshots,
    // DOM counters, the cdp.mjs recipes). Per-launch opt-in through the
    // environment only, never a persisted setting: the port is a local attack
    // surface (any process on this machine can drive the page), the same
    // trust boundary as the DEV-only devtools loader. Until 2026-09-06 this was
    // compiled out of release builds, which left every release-build memory
    // report uninspectable short of a byte-patched exe. The value must parse
    // as a port so nothing else can ride into the browser arguments.
    let cdp_port: Option<u16> = std::env::var("SN_CDP_PORT")
        .ok()
        .and_then(|p| p.trim().parse::<u16>().ok())
        .filter(|p| *p != 0);
    if let Some(port) = cdp_port {
        webview_args.push_str(&format!(" --remote-debugging-port={port}"));
    }
    std::env::set_var("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS", webview_args);

    // Initialize the logging system FIRST so all debug!/error! macros work
    services::diagnostic_logger::init_logging();

    #[cfg(target_os = "linux")]
    for line in linux_cef::take_reports() {
        info!("{line}");
    }
    if let Some(extra) = inherited_webview_args.as_deref() {
        info!("[WebView2] Extra browser arguments from the environment: {extra}");
    }
    // Before the config window builds the first webview: a browser process the
    // previous run left on the data folder would adopt it and then die with it.
    #[cfg(windows)]
    services::webview2_failures::before_first_webview();

    // Every panic goes to streamnook.log and errors.log, with a backtrace.
    // Without this, a panic on a
    // background thread prints to stderr, which nobody sees in a release
    // build, and the thread simply disappears: if it was the log writer or
    // the UI-hang watchdog, the session loses logging or hang detection with
    // nothing on disk to say so. The default hook still runs afterwards
    // (stderr + RUST_BACKTRACE handling in a dev shell).
    {
        let default_hook = std::panic::take_hook();
        std::panic::set_hook(Box::new(move |info| {
            let thread = std::thread::current();
            let name = thread.name().unwrap_or("unnamed");
            let location = info
                .location()
                .map(|l| format!("{}:{}", l.file(), l.line()))
                .unwrap_or_else(|| "unknown location".to_string());
            let message = info
                .payload()
                .downcast_ref::<&str>()
                .map(|s| s.to_string())
                .or_else(|| info.payload().downcast_ref::<String>().cloned())
                .unwrap_or_else(|| "non-string panic payload".to_string());
            // Straight to disk, not through the queued logger: a panic that
            // ends the process does so before the queue's next drain.
            let backtrace = std::backtrace::Backtrace::force_capture().to_string();
            let backtrace: String = backtrace.lines().take(120).collect::<Vec<_>>().join("\n");
            services::file_log::record_panic(
                &format!("thread '{name}' panicked at {location}: {message}"),
                &backtrace,
            );
            default_hook(info);
        }));
    }
    if let Some(port) = cdp_port {
        warn!(
            "[Main] SN_CDP_PORT set: {} remote debugging is listening on 127.0.0.1:{port} for this launch",
            if cfg!(target_os = "linux") { "Chromium" } else { "WebView2" }
        );
    }

    // Clean up any leftover files from previous update attempts
    cleanup_update_artifacts();

    // Reclaim the ~200 MB legacy streamlink bundle for users upgrading from a
    // Streamlink-bundled build (native resolution no longer needs it).
    cleanup_legacy_streamlink_bundle();

    // Forced-logout switch. Bumping FORCE_REAUTH_TOKEN in account_store signs every
    // user out on their next launch so they re-login into the current auth-storage
    // layout. It runs HERE, before the Tauri builder creates any window, so the
    // per-account profiles and the default WebView2 store are unlocked and the wipe
    // actually lands (a prior frontend attempt failed because the live session held
    // those files locked).
    //
    // DESKTOP ONLY. On mobile the app-data base is not resolved until setup(), so
    // this early call cannot write its marker ("could not resolve marker path:
    // Read-only file system"). The marker is written only after a successful wipe,
    // by design, so the run repeats on EVERY launch — wiping tokens and WebView
    // storage each time. That signs the user out on every start, clears the
    // localStorage keys the one-time frontend migrations rely on, and re-opens the
    // setup wizard forever, which makes the Android build unusable.
    //
    // Skipping it on mobile is also correct on its own terms: this is a migration
    // off a pre-2026-06-18 auth layout, and no Android install has ever had one.
    #[cfg(desktop)]
    if tauri::async_runtime::block_on(
        services::account_store::AccountStore::run_force_reauth_if_needed(),
    ) {
        debug!("[Main] Forced one-time re-auth: all sessions cleared");
    }

    // Migrate stored credentials and resolve the token vault key off the UI
    // thread before anything reads one, so a credential-store prompt never lands
    // on a command.
    #[cfg(desktop)]
    services::token_vault::warm_up();

    // Load settings from our custom location in the same directory as cache
    let loaded_settings = load_settings_from_file();
    // Sound files that settings from before imports existed point at stay
    // playable: they are chosen once, from the settings as the file read them.
    // A failed read says nothing about them (nothing is chosen and the next
    // launch tries again). A phone's read here is not its real one; it chooses
    // inside setup, once its data folder resolves.
    #[cfg(desktop)]
    if let Ok(read) = &loaded_settings {
        commands::sounds::freeze_legacy_sounds(read);
    }
    let settings = loaded_settings.unwrap_or_else(|_| Settings::default());
    // Media keys off: Chromium's media key handling is what puts the webview in
    // Windows' media controls, where it takes play/pause from the viewer's music
    // player. It is a browser switch, so it joins the arguments here, after the
    // settings read and before the first webview starts.
    #[cfg(windows)]
    if !settings.video_player.media_keys {
        let current = std::env::var("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS").ok();
        std::env::set_var(
            "WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS",
            merge_webview_args("HardwareMediaKeyHandling", current.as_deref()),
        );
        info!("[WebView2] Media keys off: the player stays out of the system media controls");
    }
    // Compile the chat rule engine (highlights, ignores, saved filters) from
    // the loaded settings before any chat connects.
    apply_loaded_settings(&settings);

    // Apply persisted diagnostic logging setting immediately after loading settings
    services::diagnostic_logger::apply_setting(settings.error_reporting_enabled);
    // The low-latency engine follows the saved switch from the first stream on.
    services::ll_origin::set_disabled(!settings.video_player.experimental_low_latency);
    services::ll_origin::set_target_gap(settings.video_player.ll_target_latency);

    // Initialize drops service with persisted settings (including priority_games for favorites)
    let drops_service = Arc::new(TokioMutex::new(DropsService::new_with_settings(
        settings.drops.clone(),
    )));

    let settings_arc = Arc::new(Mutex::new(settings));

    // The debounced settings flusher snapshots from this shared state at flush
    // time (same Arc the managed AppState holds below).
    commands::settings::register_settings_source(settings_arc.clone());

    // Initialize live notification service
    let live_notification_service = Arc::new(LiveNotificationService::new());

    // Initialize whisper service
    let whisper_service = Arc::new(TokioMutex::new(WhisperService::new()));

    // Initialize emote service
    let emote_service = Arc::new(tokio::sync::RwLock::new(
        services::emote_service::EmoteService::new(),
    ));
    let emote_service_state = commands::emotes::EmoteServiceState(emote_service.clone());

    // Initialize AFK emote prefetch service (bulk disk-cache of followed-channel emotes)
    let emote_prefetch_state = commands::emote_prefetch::EmotePrefetchServiceState(Arc::new(
        services::emote_prefetch_service::EmotePrefetchService::new(emote_service.clone()),
    ));

    // Initialize EventSub service
    let eventsub_service = Arc::new(tokio::sync::RwLock::new(
        services::eventsub_service::EventSubService::new(),
    ));
    let eventsub_service_state = commands::eventsub::EventSubServiceState(eventsub_service.clone());

    // Closed here, before any window can ask the cache for a list or write a
    // file, on every platform. The setup closure owns it and moves it into the
    // migrations' task, which opens it when they end however they end; if setup
    // never runs, dropping the app drops the closure and opens it.
    let startup_gate = services::universal_cache_service::StartupGateGuard::close();
    let builder = Builder::new();
    // Single-instance is desktop-only and must be registered first: it forwards a
    // streamnook:// deep link opened while the app is already running to the
    // existing instance (via the deep-link feature) instead of spawning a
    // duplicate window. No multi-process/duplicate-window concept on mobile.
    #[cfg(all(desktop, not(target_os = "linux")))]
    let builder = builder.plugin(tauri_plugin_single_instance::init(|app, argv, _cwd| {
        // The login entry fired while StreamNook already runs: nothing to show.
        if services::background_mode::argv_is_background(&argv) {
            return;
        }
        show_main_window(app);
    }));
    // Linux: the plugin speaks D-Bus and panics at setup when the session bus
    // cannot be reached; without one there is nothing to forward a second
    // launch over anyway (linux_cef logged why).
    #[cfg(target_os = "linux")]
    let builder = if linux_cef::session_bus_available() {
        builder.plugin(tauri_plugin_single_instance::init(|app, argv, _cwd| {
            if services::background_mode::argv_is_background(&argv) {
                return;
            }
            show_main_window(app);
        }))
    } else {
        builder
    };
    // iOS registers no plugins: the Swift app is the shell there.
    #[cfg(not(target_os = "ios"))]
    let builder = builder
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_opener::init());
    // Window-state (size/position/maximized persistence) is desktop-only; there
    // are no OS windows to persist on mobile.
    #[cfg(desktop)]
    let builder = builder.plugin(
        tauri_plugin_window_state::Builder::default()
            .with_state_flags(
                tauri_plugin_window_state::StateFlags::SIZE
                    | tauri_plugin_window_state::StateFlags::POSITION
                    | tauri_plugin_window_state::StateFlags::MAXIMIZED,
            )
            // The Twitch login/drops/subscribe popups size themselves to the app
            // window every time, so saved geometry must not restore (and shrink)
            // them. Excluding them also stops a stale small size from leaving
            // their content webview mismatched and blank.
            // Windows named for one use would add an entry per opening forever
            // (the state file had grown to 176 windows), so they are excluded
            // too. Popouts (overlay-*, multichat-*, plugin-*) are placed and
            // remembered by commands/popout_window.rs in physical pixels instead.
            .with_filter(|label| {
                !(label == "twitch-login"
                    || label == "drops-login"
                    || commands::popout_window::is_one_use_label(label)
                    || commands::popout_window::is_placed_label(label))
            })
            // The main window is created hidden and revealed on first paint;
            // the plugin's ready-time MAXIMIZED restore would force-show it
            // early (SW_MAXIMIZE activates), so reveal_main_window owns the
            // restore instead.
            .skip_initial_state("main")
            .build(),
    );
    // Android in-app Twitch login WebView overlay (native Kotlin plugin).
    #[cfg(target_os = "android")]
    let builder = builder.plugin(twitch_login_plugin::init());
    // Android Google Cast: device session in Kotlin, cast decisions in
    // services::cast_session.
    #[cfg(target_os = "android")]
    let builder = builder.plugin(cast_plugin::init());
    // Android text to speech for automations' Speak action and /tts
    // (`SpeechPlugin.kt`: no audio focus, queued until the engine is ready).
    #[cfg(target_os = "android")]
    let builder = builder.plugin(speech_plugin::init());
    // Android mention notifications, posted from Rust while the page sleeps.
    #[cfg(target_os = "android")]
    let builder = builder.plugin(android_notify::mention_plugin());
    // Linux: tells every page, before its first paint, who draws the window
    // frame (linux_window_frame).
    #[cfg(target_os = "linux")]
    let builder = builder.plugin(linux_window_frame::plugin());
    // Windows: installer updates (services::installer_update). Its key and
    // endpoint live in tauri.windows.conf.json, the only config that has them.
    #[cfg(windows)]
    let builder = builder.plugin(tauri_plugin_updater::Builder::new().build());
    // A page whose WebKit content process died: recorded, then reloaded (the
    // WebView2 renderer failure handling, on macOS).
    #[cfg(target_os = "macos")]
    let builder = builder.on_web_content_process_terminate(services::webkit_failures::content_process_terminated);
    #[cfg(not(target_os = "ios"))]
    let builder = builder
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_deep_link::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_os::init())
        // Native OS notifications. Cross-platform: on Android this is the system
        // notification shade, which is where live alerts belong on a phone rather
        // than the in-app Dynamic Island the desktop uses.
        .plugin(tauri_plugin_notification::init());
    builder
        .manage(live_notification_service.clone())
        .manage(whisper_service.clone())
        .manage(emote_service_state)
        .manage(emote_prefetch_state)
        .manage(eventsub_service_state)
        // A reload of the main page destroys the players that were using the
        // relay sessions, and nothing in the new page knows their ids, so the
        // sessions are released as it starts loading. The first load finds none.
        .on_page_load(|webview, payload| {
            // A new page shows no Stream manager until it says so, on every
            // platform: the old page's surfaces would keep Rust reading.
            if payload.event() == tauri::webview::PageLoadEvent::Started {
                services::stream_manager::clear_label(webview.label());
                // The old page's pinned-mention stacks are gone with it (SN-284).
                services::mention_pins::window_page_started(webview.label());
                services::channel_state::release_window(webview.label());
            }
            // A reload drops the old page's open dialogs: its wrapper never got
            // to say they closed, so Performance mode would read the window as
            // in front until it closed.
            #[cfg(desktop)]
            if payload.event() == tauri::webview::PageLoadEvent::Started {
                services::performance_mode::note_window_destroyed(webview.label());
                // A new page shows no whisper conversation until it says so.
                services::whisper_claims::clear_label(webview.label());
            }
            #[cfg(desktop)]
            if payload.event() == tauri::webview::PageLoadEvent::Finished {
                services::window_visibility::forget(webview.label());
            }
            if webview.label() == "main" && payload.event() == tauri::webview::PageLoadEvent::Started {
                // What the old page declared to Discord presence goes with it.
                #[cfg(desktop)]
                services::discord_presence::page_ended();
                tauri::async_runtime::spawn(async {
                    services::tiktok_relay::stop_all_except("");
                    services::youtube_dash::stop_all_except("").await;
                    let _ = services::multi_nook_server::MultiNookServer::stop_all().await;
                });
            }
        })
        .setup(move |app| {
            // Only the primary instance reaches setup (a deep-link secondary
            // exits inside the single-instance plugin), so this is the proof
            // that unlocks the file log and its "==== started ====" banner.
            services::file_log::arm();
            // What the macOS update helper did last time, now that the log
            // can take it.
            commands::components::report_last_update_swap();
            commands::components::log_install_context();
            // The page and every other webview of the app may load the app's
            // own picture and sound folders and nothing else. The config names
            // the same folders for the first requests; this adds them as they
            // resolve here, plus the frozen legacy sounds. A phone does the same
            // below, once its data folder is known.
            #[cfg(desktop)]
            services::asset_scope::allow_app_assets(app.handle());
            // Every connected 7TV session re-minted before its 30 days run out,
            // at launch and every few hours while the app stays open.
            #[cfg(desktop)]
            commands::seventv_cosmetics::spawn_seventv_keepalive(app.handle().clone());
            // Linux builds the main window here instead of from the config
            // (tauri.linux.conf.json sets `create: false`), after every plugin
            // has registered its init script, and always opaque: the CEF
            // runtime cannot paint a transparent window (linux_window_frame).
            // Every property comes from the same config entry, and it happens
            // before anything below looks the window up.
            // Linux: the tray host's owner is read once before main is built, so no
            // close can see the unread value; a thread then follows it.
            #[cfg(target_os = "linux")]
            services::background_mode::start_tray_host_watch();
            // A `--background` launch builds no window here: the launch decision
            // (after the registry load) shows one, or keeps the app in the tray.
            #[cfg(target_os = "linux")]
            if !services::background_mode::background_launch() {
                let frame = linux_window_frame::frame();
                info!("[LinuxFrame] frame={} transparent=false", frame.as_str());
                let config = app
                    .config()
                    .app
                    .windows
                    .iter()
                    .find(|w| w.label == "main")
                    .cloned();
                match config {
                    Some(mut config) => {
                        config.transparent = false;
                        if let Err(e) = crate::rt::WebviewWindowBuilder::from_config(app.handle(), &config)
                            .map(|builder| builder.on_download(linux_cef::on_download))
                            .and_then(|builder| builder.build())
                        {
                            error!("[Main] Failed to create the main window: {e}");
                        }
                    }
                    None => error!("[Main] No `main` window in the config"),
                }
            }
            // macOS builds the main window here too (tauri.macos.conf.json sets
            // `create: false`): WebKit takes the Writing Tools switch only from
            // the configuration a webview is created with, and setup runs on the
            // main thread, where that configuration can be made
            // (platform::writing_tools). Every property comes from the config.
            #[cfg(target_os = "macos")]
            {
                let config = app.config().app.windows.iter().find(|w| w.label == "main").cloned();
                match config {
                    Some(config) => {
                        if let Err(e) = crate::rt::WebviewWindowBuilder::from_config(app.handle(), &config)
                            .map(crate::platform::writing_tools::without_writing_tools)
                            .and_then(|builder| builder.build())
                        {
                            error!("[Main] Failed to create the main window: {e}");
                        }
                    }
                    None => error!("[Main] No `main` window in the config"),
                }
            }
            let app_handle = app.handle().clone();
            services::i18n::init(app_handle.clone());
            // Mobile: resolve the app-private data dir once, up front, so every
            // file-based token/cookie/cache/settings store writes to a writable
            // sandbox path. Desktop resolvers keep their existing platform paths
            // (this cell stays unset there). See services::app_paths.
            #[cfg(mobile)]
            if let Ok(dir) = app.path().app_data_dir() {
                services::app_paths::set_base(dir);
                // Before anything else writes there: what this launch found
                // tells an update from a restore (services::install_marker).
                if let Ok(data) = services::cache_service::get_app_data_dir() {
                    services::install_marker::observe(&data);
                }
            }
            // iOS backs up Application Support, so every cache goes under the
            // shell's Library/Caches instead; caches an older build left in
            // the data dir are removed once.
            #[cfg(target_os = "ios")]
            if let Ok(dir) = app.path().app_cache_dir() {
                services::app_paths::set_cache_base(dir);
                log::info!(
                    "[Startup] data dir {:?}, cache dir {:?}",
                    services::cache_service::get_app_data_dir().ok(),
                    services::cache_service::get_cache_dir().ok()
                );
                if let Ok(data) = services::cache_service::get_app_data_dir() {
                    tauri::async_runtime::spawn_blocking(move || {
                        let old_cache = data.join("cache");
                        if old_cache.is_dir() {
                            match std::fs::remove_dir_all(&old_cache) {
                                Ok(()) => log::info!("[Startup] removed the old cache from the data dir"),
                                Err(e) => log::warn!("[Startup] old cache in the data dir not removed: {e}"),
                            }
                        }
                        let _ = std::fs::remove_file(data.join("seventv_cosmetic_catalog.json"));
                    });
                }
            }
            // The data folder resolves above, so the asset scope can name the
            // app's own folders as this code resolves them.
            #[cfg(target_os = "android")]
            services::asset_scope::allow_app_assets(app.handle());
            #[cfg(mobile)]
            services::token_vault::warm_up();
            // Before anything can start a stream: a Cast session the SDK
            // resumes at launch must be known to start_stream from the first call.
            #[cfg(target_os = "android")]
            services::cast_session::init(app.handle().clone());
            // Mobile: the settings load at the top of run() executed BEFORE the
            // base above was resolvable, so it always fell back to
            // Settings::default() (setup_complete=false among everything else),
            // and the next save wrote those defaults back over the real file,
            // reverting setup_complete on every launch. Re-read the real
            // settings.json now that the path resolves and push the values into
            // the stores that were constructed from the defaults.
            #[cfg(mobile)]
            if let Ok(mut loaded) = load_settings_from_file() {
                // Settings restored from another install (a backup, a phone
                // transfer) run the setup again rather than skip it.
                if let Ok(data) = services::cache_service::get_app_data_dir() {
                    if services::install_marker::reconcile(&data, &mut loaded) {
                        // A restored file never brings rules back live, turns
                        // automations on or brings back an old away.
                        commands::account_automations::pause_restored(&mut loaded.automations);
                        if let Err(e) = commands::settings::write_settings_to_disk_sync(&loaded) {
                            log::warn!("[Setup] could not save the install's setup state: {e}");
                        }
                        // A restored install's push state is the old phone's
                        // (its device, a device left to delete): start over.
                        if !loaded.setup_complete {
                            services::push_alerts::server::forget_restored_state();
                        }
                    }
                }
                // The settings as the real file read them (the read at the top of
                // run() fell back to defaults): the one time the legacy sound files
                // are chosen. Then the page may play them.
                commands::sounds::freeze_legacy_sounds(&loaded);
                #[cfg(target_os = "android")]
                services::asset_scope::allow_legacy_sounds(app.handle());
                services::diagnostic_logger::apply_setting(loaded.error_reporting_enabled);
                services::ll_origin::set_disabled(!loaded.video_player.experimental_low_latency);
                services::ll_origin::set_target_gap(loaded.video_player.ll_target_latency);
                // What the go-live push registration compares each save against.
                services::push_alerts::server::seed(&loaded);
                // Everything else launch fed from the defaults above.
                apply_loaded_settings(&loaded);
                let drops_settings = loaded.drops.clone();
                if let Ok(mut s) = settings_arc.lock() {
                    *s = loaded;
                }
                // The real file is read now: rules recompile from it (a no-op
                // until the engine starts; init then reads these settings).
                services::account_automations::request_refresh();
                let drops_service_reload = drops_service.clone();
                tauri::async_runtime::spawn(async move {
                    drops_service_reload
                        .lock()
                        .await
                        .update_settings(drops_settings)
                        .await;
                });
            }
            // The phone's hardware decoders decide which codec tiers it may play.
            #[cfg(target_os = "ios")]
            if let Ok(s) = settings_arc.lock() {
                services::twitch_resolver::refresh_device_codecs(&s);
            }
            // The cache migrations, then the temp files a crashed run left in the
            // cache folders, on the blocking pool. The migrations run in order,
            // each once per install, and edit the manifest in memory before the
            // sweep reads which files it names. The sweep runs once per process
            // and only while no other instance holds the cache's writers lock; a
            // cache write that starts first waits for it. The cache lists the
            // windows ask for, and the file writes they start, wait on the start-up
            // gate, which the guard moved in below holds closed until the
            // migrations end, however they end.
            tauri::async_runtime::spawn_blocking(move || {
                // Migrate emote cache if app version changed (handles format changes like webp → avif)
                // This clears stale emote files that may have the old format
                let current_version = env!("CARGO_PKG_VERSION");
                match services::universal_cache_service::migrate_emote_cache_on_version_change(current_version)
                {
                    Ok(migrated) => {
                        if migrated {
                            debug!("[Main] Emote cache migrated for new version");
                        }
                    }
                    Err(e) => {
                        error!("[Main] Failed to migrate emote cache: {}", e);
                    }
                }

                // One-time, FFZ-only purge so previously cached static FFZ frames re-download
                // as their animated variants. Targeted by source URL, so other providers'
                // emote caches are left intact.
                match services::universal_cache_service::migrate_ffz_animated_cache() {
                    Ok(purged) => {
                        if purged {
                            debug!("[Main] FFZ emote cache purged for animated re-fetch");
                        }
                    }
                    Err(e) => {
                        error!("[Main] Failed to purge FFZ emote cache: {}", e);
                    }
                }

                // One-time purge of cached 7TV paint images that hold a still frame, so
                // animated paints re-download as animations.
                match services::universal_cache_service::migrate_paint_animated_cache() {
                    Ok(purged) => {
                        if purged {
                            debug!("[Main] 7TV paint cache purged for animated re-fetch");
                        }
                    }
                    Err(e) => {
                        error!("[Main] Failed to purge 7TV paint cache: {}", e);
                    }
                }

                // One-time purge of OLD non-7TV emote files (bare-id keys + URL-derived
                // `.0`/`.bin` extensions) so they re-cache under provider-namespaced keys with
                // content-typed extensions. 7TV files (already correct) are kept.
                match services::universal_cache_service::migrate_emote_namespace_cache() {
                    Ok(purged) => {
                        if purged {
                            debug!("[Main] Non-7TV emote cache purged for namespaced re-fetch");
                        }
                    }
                    Err(e) => {
                        error!("[Main] Failed to purge non-7TV emote cache: {}", e);
                    }
                }

                // The lists are final now; the sweep below changes no entry.
                drop(startup_gate);

                if let Ok(cache_root) = services::universal_cache_service::get_universal_cache_dir() {
                    services::universal_cache_service::sweep_temp_files_once(&cache_root);
                }
            });
            // Runtime stall detector: measures backend freezes (tokio-blocked vs
            // whole-process) and records them to the capture file. Started here,
            // inside the tokio runtime Tauri set up.
            services::runtime_watchdog::start();
            // A main-window page that stops answering ([PageHang]).
            services::page_watchdog::start(app.handle().clone());
            // Process-tree memory logging: one [Resource] line a minute in the
            // file log (rust, WebView2 browser/GPU/renderers/utilities, plugin
            // children), so a "StreamNook is at 800 MB" report can be read off
            // the log without attaching anything to the user's machine.
            services::resource_log::start(app_handle.clone());
            // UI-thread "Not Responding" detector: probes the main window's message
            // pump (the same signal Windows uses for "(Not Responding)") and records
            // hangs the runtime_watchdog can't see, like a wedged WebView2/COM call
            // while the login overlay is up. Needs the HWND, so it starts here.
            #[cfg(windows)]
            {
                if let Some(main) = app.get_webview_window("main") {
                    if let Ok(hwnd) = main.hwnd() {
                        services::ui_hang_watchdog::start_for_hwnd(hwnd.0 as isize);
                    }
                    // A crashed renderer or browser process leaves the window
                    // dead with nothing on disk; record it, reload a renderer,
                    // relaunch after a browser process.
                    services::webview2_failures::watch(&main);
                }
            }
            // Aspect-ratio lock. Attached at window creation, inert until the
            // frontend pushes a constraint, and the reason a locked resize
            // tracks the pointer instead of being corrected (and undone) after
            // the drag commits. Windows subclasses WM_SIZING; Linux declares
            // X11 size hints and lets the window manager rubber-band. macOS
            // has neither yet and keeps the frontend's debounced correction,
            // which `constrains_live()` reports so only one path ever runs.
            #[cfg(desktop)]
            {
                if let Some(main) = app.get_webview_window("main") {
                    services::window_aspect::install(&main);
                }
            }
            // Off Windows there is no message pump to probe, so the watchdog
            // uses a main-thread round-trip instead and needs the AppHandle
            // rather than an HWND. Without this the app had no hang detection
            // at all on macOS or Linux.
            #[cfg(all(not(windows), desktop))]
            {
                services::ui_hang_watchdog::start(app.handle().clone());
            }
            // A build before the logical-units fix could resize the window past the
            // screen, and the window-state plugin persists that rect because it only
            // skips saving while maximized. Correcting rcNormalPosition rather than the
            // live size also covers the case where the user quit while maximized, where
            // the oversized rect stays invisible until the next unmaximize or drag.
            // Config windows are built before this setup hook runs and the plugin
            // restores in its on_window_ready callback, so the state is already applied.
            #[cfg(windows)]
            {
                if let Some(main) = app.get_webview_window("main") {
                    sanitize_restore_rect(&main);
                }
            }
            // Hidden-until-ready gate: the frontend reveals on first paint;
            // this net guarantees a window even if the frontend never boots.
            #[cfg(desktop)]
            arm_reveal_failsafe(app_handle.clone());
            // Hand the stream server an app handle so the ad auto-pivot can emit
            // its `ad-pivot` reload event to the player.
            services::stream_server::set_app_handle(app_handle.clone());
            services::providers::set_app_handle(app_handle.clone());
            // Cached art over loopback, off the UI thread (Windows and Android).
            services::cache_file_server::start();

            // Start the shared 7TV EventAPI WebSocket client (live emote set
            // updates, and later cosmetics). It idle-connects and subscribes
            // per channel as the IRC service JOINs/PARTs them.
            services::seventv_eventapi::init(app_handle.clone(), emote_service.clone());

            // Dedicated EventSub socket for the moderator view (channel.moderate).
            // Tied to chat, not the watched stream: it subscribes per channel the
            // IRC service JOINs and the user moderates, so the mod log enriches
            // with the acting moderator in single / offline / MultiNook / popout.
            services::eventsub_moderation::init(app_handle.clone());
            services::chat_profiles::ChatProfiles::init(app_handle.clone());
            // Streamer mode detector (sleeps unless the setting is "auto").
            services::streamer_mode::StreamerMode::init(app_handle.clone());

            // Gift subs you receive. Polls Twitch's own notification feed for
            // the one category the app has no other source for. Settings are
            // re-read here rather than reusing the pre-setup load because
            // mobile only resolves app-data paths inside setup.
            services::onsite_notifications::init(app_handle.clone());
            services::legendary_season::init();
            services::emote_standing::init(&app_handle);
            services::badge_reminders::init(&app_handle);
            // StreamNook memberships somebody gave you, off streamnook.app.
            services::membership_gifts::init(app_handle.clone());
            // Paid or gifted, for the profile; fetched on demand.
            services::membership_status::init(app_handle.clone());
            // Channel-points earns, announced once per burst.
            services::channel_points_summary::init(&app_handle);
            // The periodic update check (the phone has its own update path).
            #[cfg(desktop)]
            services::update_watch::start(app_handle.clone());
            if let Ok(startup_settings) = load_settings_from_file() {
                services::onsite_notifications::refresh(&startup_settings);
                services::emote_alerts::settings_changed(&startup_settings);
                services::badge_reminders::settings_changed(&startup_settings);
                services::membership_gifts::refresh(&startup_settings);
                // When reminders fire (timed triggers and chat keywords).
                services::reminder_service::init(app_handle.clone(), &startup_settings);
            }

            // Register deep link scheme on Windows
            #[cfg(windows)]
            {
                // Windows registers a URL scheme at RUNTIME by writing registry
                // keys, which is what register_all() does. macOS registers
                // DECLARATIVELY - the bundler copies
                // `plugins.deep-link.desktop.schemes` into the .app's
                // Info.plist (CFBundleURLSchemes). Linux ships as an AppImage,
                // whose bundled .desktop file nothing installs, so
                // linux_desktop_entry installs it (scheme handler included)
                // below; the plugin's own Linux register() would write a
                // separate `-handler` entry that carries no icon.
                //
                // Verified on the built bundle: Info.plist carries
                // CFBundleURLSchemes = [streamnook]. Because that path depends
                // entirely on config rather than on code, it is pinned by
                // `tests/macos_window_parity.rs`.
                use tauri_plugin_deep_link::DeepLinkExt;
                let _ = app.deep_link().register_all();
            }

            // Install the AppImage's desktop entry and icons, which gives the
            // window its icon on Wayland, a launcher entry, and the
            // streamnook:// handler. Off the setup thread: it reads files and
            // runs xdg-mime.
            #[cfg(target_os = "linux")]
            std::thread::spawn(|| info!("{}", linux_desktop_entry::install()));

            // Every streamnook:// link goes through one slot, whatever it opens (a
            // channel, a badge or a category). It is stored before anything is
            // shown or emitted, so a window that is created for the link, or a
            // page that is not listening yet, takes it on mount; the
            // `streamnook:link` event carries the stamp the store returned and
            // only tells a mounted page that a link is waiting.
            //
            // Two arrival paths, both covered here:
            //  - Warm (app running): the single-instance plugin re-feeds the URL, the
            //    deep-link plugin emits, on_open_url fires: store, show the main
            //    window (desktop), emit.
            //  - Cold (app launched by the link): the plugin already emitted before this
            //    listener (and the webview) existed, so we drain get_current() into
            //    the slot; the window is still being created, so only the emit.
            //
            // Android delivers both through on_open_url, from the activity rather
            // than from argv: the cold link fires when the plugin loads into the
            // new webview, before any page script is listening, and a link that
            // recreates the activity lands in a fresh page the same way. The one
            // take decides who opens it.
            //
            // iOS has no deep-link plugin; the Swift app receives the links and
            // asks `inbound_link` what each one means.
            app.manage(PendingLink::default());
            #[cfg(not(target_os = "ios"))]
            {
                use tauri_plugin_deep_link::DeepLinkExt;

                let watch_handle = app_handle.clone();
                app.deep_link().on_open_url(move |event| {
                    for url in event.urls() {
                        // A Windows notification's click: never a channel.
                        #[cfg(desktop)]
                        if commands::notification_mirror::is_notice_url(&url) {
                            commands::notification_mirror::on_notice_url(&watch_handle, &url);
                            continue;
                        }
                        // Android adds the moment it delivered the link as a
                        // `#sn-at=` fragment; it is read off before routing.
                        let at = inbound::arrival_ms(&url).unwrap_or_else(inbound::boot_ms);
                        let url = inbound::without_stamp(&url);
                        if let Some(link) = inbound::route(&url) {
                            let Some(slot) = watch_handle.try_state::<PendingLink>() else {
                                warn!("[DeepLink] no link slot; a link was dropped");
                                continue;
                            };
                            let stamp = slot.store(link, at);
                            #[cfg(desktop)]
                            show_main_window(&watch_handle);
                            let _ = watch_handle.emit("streamnook:link", stamp);
                            continue;
                        }
                    }
                });

                if let Ok(Some(urls)) = app.deep_link().get_current() {
                    for url in urls {
                        // Started by a notification's click: its action waits
                        // in the pending slot for the page to take on mount.
                        #[cfg(desktop)]
                        if commands::notification_mirror::is_notice_url(&url) {
                            commands::notification_mirror::on_notice_url(&app_handle, &url);
                            continue;
                        }
                        // Android adds the moment it delivered the link as a
                        // `#sn-at=` fragment; it is read off before routing.
                        let at = inbound::arrival_ms(&url).unwrap_or_else(inbound::boot_ms);
                        let url = inbound::without_stamp(&url);
                        if let Some(link) = inbound::route(&url) {
                            let Some(slot) = app.try_state::<PendingLink>() else {
                                warn!("[DeepLink] no link slot; a link was dropped");
                                continue;
                            };
                            let stamp = slot.store(link, at);
                            let _ = app_handle.emit("streamnook:link", stamp);
                            continue;
                        }
                    }
                }
            }

            // Create and manage the background service correctly within the setup hook
            let background_service = Arc::new(TokioMutex::new(BackgroundService::new(
                app_handle.clone(),
                drops_service.clone(),
            )));

            let twitch_auth =
                services::twitch_auth_service::TwitchAuthService::new(app_handle.clone());

            // Out-of-process plugin host (docs/plugins/). Ships with zero
            // plugins; it only ever runs what the user installs and enables.
            let plugin_host = Arc::new(plugin_host::PluginHost::new(app_handle.clone()));

            // Core parity heartbeat: reports the on-screen channel while it
            // plays, nothing else. Ticks no-op until a stream is watched.
            let watch_heartbeat = Arc::new(
                services::watch_heartbeat_service::WatchHeartbeatService::new(),
            );
            watch_heartbeat.set_app_handle(app_handle.clone());
            watch_heartbeat.start();

            // Whether background points automation was left enabled. Used right
            // after the background service starts to bring the user-global points
            // socket up at launch, so the plugin's background earns notify even
            // before any stream is opened (restores pre-extraction behavior).
            let initial_automation = settings_arc
                .lock()
                .map(|s| s.drops.auto_claim_channel_points)
                .unwrap_or(false);

            // Hand the provider adapters a settings handle. Done here rather than
            // from the Twitch chat path, which a YouTube-only session never runs.
            services::providers::init_settings(settings_arc.clone());

            let app_state = AppState {
                settings: settings_arc,
                drops_service,
                background_service: background_service.clone(),
                emote_service: emote_service.clone(),
                twitch_auth,
                plugin_host: plugin_host.clone(),
                watch_heartbeat,
            };

            // Clone the app_state before managing it (only the desktop live
            // notification spawn below consumes it)
            #[cfg(desktop)]
            let app_state_for_live_notif = app_state.clone();
            let app_state_for_provider_live = app_state.clone();
            let app_state_for_favorite_live = app_state.clone();

            // Manage AppState directly, not wrapped in Arc
            app.manage(app_state);

            // The plugin registry, loaded once and synchronously (seeded and
            // migrated; its save path tells background mode), so the background
            // launch below knows whether a plugin can run Missing badges before
            // any window is shown. `startup` takes this value as it is. The phones
            // have no background mode: `startup(None)` loads its own.
            #[cfg(desktop)]
            let loaded_registry = match plugin_host::load_prepared() {
                Ok(registry) => Some(registry),
                Err(e) => {
                    error!("[PluginHost] registry load failed: {e}");
                    None
                }
            };
            #[cfg(not(desktop))]
            let loaded_registry: Option<plugin_host::registry::Registry> = None;
            #[cfg(desktop)]
            {
                services::background_mode::init(&app_handle);
                // Again, now that the handle is stored: runs the login-entry
                // worker and the first re-evaluation (a load error leaves the
                // provider unknown, which never removes an entry or exits).
                if let Some(registry) = &loaded_registry {
                    services::background_mode::note_registry(registry);
                }
                services::background_mode::decide_launch(&app_handle);
            }

            // Drops progress for the channel being earned on: one model for
            // every surface, and the app's one inventory reader.
            services::watch_drops::start(app_handle.clone());
            // The Drops page's model, built once a little after start-up so
            // the page's first open draws at once instead of on a spinner.
            // Desktop only: the phones' Drops segment has its own model.
            #[cfg(desktop)]
            commands::drops::warm_drops_overview(app_handle.clone());

            // Discord Rich Presence reads the switch and the style from AppState.
            #[cfg(desktop)]
            services::discord_presence::init(&app_handle);

            // Who's-live polling for followed channels on non-Twitch platforms.
            // Separate from the Twitch live-notification service: it reads the
            // app-local follow list and each platform's own adapter, but emits
            // the SAME `streamer-went-live` event so the notification UI is
            // shared. Started here (not earlier in setup) because it needs the
            // AppState, which only exists at this point.
            // A Kick follow made on kick.com arrives without signing in again.
            commands::provider_browse::start_kick_follow_resync(
                app_handle.clone(),
                app_state_for_provider_live.clone(),
            );
            services::provider_live_service::start(app_handle.clone(), app_state_for_provider_live);

            // Who's-live polling for FAVOURITED channels, which may not be
            // followed on any platform and so are invisible to both the Twitch
            // follow poller and the provider one above. Emits its own
            // `favorites-live-update` for the lists, and `streamer-went-live`
            // tagged `source: "favorite"` so the notification UI can gate it
            // on its own setting.
            services::favorite_live_service::start(
                app_handle.clone(),
                app_state_for_favorite_live,
            );

            // "This client is alive, and this is what it is": version, OS, arch,
            // and what the last update check did. Rust-owned because the page's
            // one login-time write meant a client left running reported its last
            // cold boot forever, and because this must survive the main window
            // being destroyed on close-to-tray. Both shells run it: the phone has
            // the same staleness problem and no devtools to notice it with.
            services::version_report::start(app_handle.clone());

            // StreamNook's member, cosmetics and Atmosphere registries, and every
            // member's theme: read once here for every window and both phone
            // shells, kept fresh by the realtime feed. Own accounts first, so
            // their saved theme paints before anything is read.
            services::member_theme::register_own(
                &services::account_store::AccountStore::list().into_iter().map(|a| a.user_id).collect::<Vec<_>>(),
            );
            services::cosmetics_registry::start();
            services::member_theme::start();
            // The update manifest's reserved words, read once in the background so
            // the page link has the live list (the committed one stands until it
            // answers). Nothing waits on it.
            services::client_config::warm();
            // Your own accolades: a clock that notices a new local date (and claims the
            // day's login accolades again) and pokes the grant every half hour.
            services::own_accolades::start();

            // Twitch Recap hours for the signed-in member, published so the profile
            // can count the watching they did before joining. Daily, and a no-op
            // until a week has passed or an answer is still unpublished.
            services::twitch_recap::start(app_handle.clone());

            // VOD positions reconciled with the viewer's Twitch history. Spawns
            // nothing until a VOD position is reported or a Home mounts.
            services::vod_sync::init(app_handle.clone());

            // Keep the Kick OAuth pair perpetually fresh (single-flight refresh
            // on a clock), and the YouTube cookie harvest young. Both are what
            // makes those logins behave like the Twitch one: renewed as a matter
            // of course instead of dying quietly between uses.
            // Both daemons harvest through hidden desktop webviews; the phone
            // has one webview and signs in through its native overlay instead.
            #[cfg(desktop)]
            {
                services::kick_auth_service::start_refresh_daemon();
                services::youtube_auth_service::start_reharvest_daemon();
            }

            // Start the plugin host: loads the registry and starts plugins
            // the user previously enabled. No-op with none installed.
            tauri::async_runtime::spawn(async move {
                plugin_host.startup(loaded_registry).await;
            });

            // Start background service, then bring the user-global points socket
            // up if automation was left enabled.
            tauri::async_runtime::spawn(async move {
                background_service.lock().await.start().await;
                background_service
                    .lock()
                    .await
                    .set_automation_active(initial_automation)
                    .await;
            });

            // Start live notification service. Desktop only: on Android the
            // WorkManager worker (android_notify.rs) is the single delivery
            // lane, and this unthrottled 60s poll is exactly the background
            // churn it replaces; the iPhone gets push alerts instead.
            #[cfg(desktop)]
            {
                let live_notif_service = live_notification_service.clone();
                let live_app_handle = app_handle.clone();
                tauri::async_runtime::spawn(async move {
                    if let Err(e) = live_notif_service.start(live_app_handle, app_state_for_live_notif).await {
                        error!("Failed to start live notification service: {}", e);
                    }
                });
            }

            // Rust-owned Home snapshot: one followed-streams poll a minute that
            // feeds the live-notification diff AND the Home/Sidebar grids, plus
            // the offline roster, recommended page and hype trains on their own
            // cadences. A mounting Home paints from get_home_snapshot with no
            // network on its critical path. See services::home_snapshot.
            services::home_snapshot::start(app_handle.clone(), live_notification_service.clone());

            // Per-channel chat state (viewers, points, pinned) for every channel a
            // window has chat open on, and per-user history pushes for open user
            // cards. Replaces three JS timers per mounted chat and a 2.5 s poll
            // per open card. See services::channel_state.
            services::channel_state::start(app_handle.clone());
            // Live line for every chat tab strip (dock, phones, MultiChat,
            // MultiNook); Twitch rides channel_state.
            // See services::chat_dock_live.
            services::chat_dock_live::start(app_handle.clone());
            // Minimized-window signal: the page cannot see it (native occlusion
            // detection is off), Rust can. See services::window_visibility.
            // Desktop only: on Android the activity pause already drives
            // document.visibilityState, which isWindowHidden() reads first.
            #[cfg(desktop)]
            services::window_visibility::start(app_handle.clone());
            // Performance mode: what every window draws, and whether StreamNook
            // is the app in front. Here on the main thread, which the Windows
            // foreground hook needs.
            #[cfg(desktop)]
            services::performance_mode::start(app_handle.clone());
            services::user_message_history_service::UserMessageHistoryService::set_app_handle(app_handle.clone());
            // The badge date index: fetched after start and every six hours, so
            // the gallery, the wall and the detail line order and date badges
            // from the one copy.
            services::badge_index::start(app_handle.clone());
            // Badge-drop feed socket, owned here so drops still arrive while the
            // main window is destroyed (live mode, tray). See services::badge_feed.
            services::badge_feed::start(app_handle.clone());
            // Account automations: the watch channel and the engine exist
            // before reconcile starts, and the feed's first network call is
            // two seconds away, so nothing it reports is missed.
            services::account_automations::init(&app_handle);
            services::hermes_user::start(&app_handle);

            // Badge-drop detection now lives server-side on the Penrose bot and
            // is delivered to the app over the badge WebSocket feed
            // (services::badge_feed, started above). The old cache-polling
            // detector is retired so drops surface within minutes instead of up
            // to a day late, and so a pushed drop and a locally-detected one can
            // never double-notify.

            // Verify token health on startup
            tauri::async_runtime::spawn(async move {
                use services::twitch_service::TwitchService;

                debug!("[Main] Starting token health verification...");

                // Wait a moment to let the app fully initialize
                tokio::time::sleep(tokio::time::Duration::from_secs(2)).await;

                match TwitchService::verify_token_health().await {
                    Ok(status) => {
                        if status.is_valid {
                            debug!(
                                "[Main] Token health check passed: {}h {}m remaining",
                                status.hours_remaining, status.minutes_remaining
                            );
                            if status.needs_refresh {
                                debug!("[Main] Token expires soon, but will auto-refresh on next API call");
                            }

                            // Record the current login as the primary account in the
                            // multi-account registry. Cheap once recorded; self-heals if
                            // the user later signs in as a different account. Best-effort.
                            if let Some(uid) = status.user_id.as_deref() {
                                services::account_store::AccountStore::reconcile_primary(
                                    uid,
                                    status.login.as_deref(),
                                )
                                .await;
                            }
                        } else {
                            debug!(
                                "[Main] Token health check failed: {:?}",
                                status.error.unwrap_or_else(|| "Unknown error".to_string())
                            );
                        }
                    }
                    Err(e) => {
                        debug!("[Main] Token health verification error: {}", e);
                    }
                }
            });

            // No background global-badge prefetch. Global badges are fetched
            // lazily on the first chat badge resolution (get_user_badges), and
            // badge-drop detection is handled centrally by the bot and delivered
            // over the badge feed, so no client hits Helix for badges at startup.

            // Initialize unified badge service
            tauri::async_runtime::spawn(async move {
                use commands::badge_service::initialize_badge_service;

                debug!("[Main] Initializing unified badge service...");

                // Wait a moment for token to be available
                tokio::time::sleep(tokio::time::Duration::from_secs(1)).await;

                initialize_badge_service().await;
            });

            // System tray (desktop-only — no tray paradigm on Android). Keeps the
            // app running when the user closes the main window while StreamNook
            // MultiChat popouts are still open. Left click brings the main window
            // forward; right click opens a menu with Show / Open MultiChat / Quit.
            #[cfg(desktop)]
            {
            let tr = services::i18n::translator();
            let show_item = MenuItem::with_id(
                app,
                "show",
                services::background_mode::menu_text(&tr.t("tray-show")),
                true,
                None::<&str>,
            )?;
            let open_multichat_item = MenuItem::with_id(
                app,
                "open_multichat",
                services::background_mode::menu_text(&tr.t("tray-open-multichat")),
                true,
                None::<&str>,
            )?;
            // A click-through chat overlay cannot be clicked to turn itself
            // back; the tray is reachable even with a game in front.
            let overlay_clickable_item = MenuItem::with_id(
                app,
                "overlay_clickable",
                services::background_mode::menu_text(&tr.t("tray-overlay-clickable")),
                true,
                None::<&str>,
            )?;
            // Automations: pause or resume the rules, set or clear this
            // device's away. The labels follow the state (see below).
            let (run_label, away_label) = automations_tray_labels_in(
                app.state::<AppState>().settings.lock().map(|s| (s.automations.run, s.automations.away.is_some())).unwrap_or_default(),
                &tr,
            );
            let automations_run_item = MenuItem::with_id(
                app,
                "automations_run",
                services::background_mode::menu_text(&run_label),
                true,
                None::<&str>,
            )?;
            let automations_away_item = MenuItem::with_id(
                app,
                "automations_away",
                services::background_mode::menu_text(&away_label),
                true,
                None::<&str>,
            )?;
            let sep = PredefinedMenuItem::separator(app)?;
            let quit_item = MenuItem::with_id(
                app,
                "quit",
                services::background_mode::menu_text(&tr.t("tray-quit")),
                true,
                None::<&str>,
            )?;
            let tray_menu = Menu::with_items(
                app,
                &[
                    &show_item,
                    &open_multichat_item,
                    &overlay_clickable_item,
                    &automations_run_item,
                    &automations_away_item,
                    &sep,
                    &quit_item,
                ],
            )?;

            let tray_builder = TrayIconBuilder::with_id(services::background_mode::TRAY_ID)
                .menu(&tray_menu)
                .show_menu_on_left_click(false)
                .tooltip("StreamNook");
            // A panic in setup ends the process before a window shows; a tray
            // without the icon is the lesser failure.
            let tray_builder = match app.default_window_icon() {
                Some(icon) => tray_builder.icon(icon.clone()),
                None => {
                    error!("[Main] no default window icon for the tray");
                    tray_builder
                }
            };

            // macOS menu-bar icons are TEMPLATE images: the system uses only the
            // alpha channel and paints the result itself, so the icon tracks the
            // menu bar's light/dark appearance and matches every native item
            // beside it.
            //
            // Without this the full-colour app icon is drawn literally, rounded
            // app-tile background and all, which is why it looked like an app
            // icon sitting in the menu bar rather than a menu-bar icon.
            //
            // Expect a MONOCHROME silhouette afterwards. That is correct and
            // native (Dropbox, Slack and friends all look like this); it is not
            // the colour being lost by accident. If the silhouette reads as a
            // solid blob, the source art is too filled-in for template use and
            // needs a dedicated alpha-only asset rather than a code change.
            #[cfg(target_os = "macos")]
            let tray_builder = tray_builder.icon_as_template(true);

            let tray_icon = tray_builder
                .on_menu_event(|app_handle, event| match event.id.as_ref() {
                    "show" => show_main_window(app_handle),
                    "overlay_clickable" => {
                        commands::popout_window::make_chat_overlays_clickable(app_handle);
                    }
                    id @ ("automations_run" | "automations_away") => automations_tray_click(app_handle, id),
                    "open_multichat" => {
                        // Recreate/show main first (going live may have CLOSED it),
                        // then defer to its JS helper, which owns popout spawning
                        // (URL params, label generation, persistence id). On a cold
                        // recreate the emit can land before the JS listener is up; the
                        // user still gets main back and can open MultiChat from there.
                        show_main_window(app_handle);
                        if let Some(main_win) = app_handle.get_webview_window("main") {
                            let _ = main_win.emit("tray-open-multichat", ());
                        }
                    }
                    "bg_open" => show_main_window(app_handle),
                    "quit" | "bg_quit" => {
                        services::app_exit::exit(app_handle, 0, "tray menu Quit");
                    }
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        show_main_window(tray.app_handle());
                    }
                })
                .build(app)?;
            services::background_mode::install_tray(
                app.handle(),
                tray_icon,
                tray_menu,
                services::background_mode::NormalTrayItems {
                    show: show_item,
                    open_multichat: open_multichat_item,
                    overlay_clickable: overlay_clickable_item,
                    automations_run: automations_run_item,
                    automations_away: automations_away_item,
                    quit: quit_item,
                },
            )?;
            // The rows' words follow the run state, away, and active locale;
            // all updates serialize onto the main thread through refresh_tray.
            {
                let label_app = app_handle.clone();
                tauri::Listener::listen(&app_handle, "automations://status", move |_| {
                    services::background_mode::refresh_tray(&label_app);
                });
            }
            }

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            // App commands
            get_app_version,
            get_client_identity,
            get_app_name,
            get_app_description,
            get_app_authors,
            fetch_exchange_rates,
            get_window_size,
            watch_link_key,
            app_link_target,
            share_link,
            take_pending_link,
            #[cfg(desktop)]
            peek_pending_link_stamp,
            #[cfg(desktop)]
            link_superseded,
            resolve_category_link,
            category_share_link,
            inbound_link,
            #[cfg(target_os = "android")]
            twitch_login_plugin::open_mobile_login,
            #[cfg(target_os = "android")]
            twitch_login_plugin::close_mobile_login,
            #[cfg(target_os = "android")]
            twitch_login_plugin::get_mobile_login_cookies,
            #[cfg(target_os = "android")]
            twitch_login_plugin::clear_mobile_login_cookies,
            #[cfg(mobile)]
            export_logs,
            #[cfg(target_os = "android")]
            share_settings_file,
            #[cfg(target_os = "android")]
            import_settings_text,
            #[cfg(target_os = "ios")]
            services::ios_sheet::open_drops_sheet,
            #[cfg(target_os = "ios")]
            services::ios_sheet::sheet_redirected,
            #[cfg(target_os = "ios")]
            services::ios_sheet::sheet_closed,
            #[cfg(mobile)]
            services::push_alerts::server::push_register,
            #[cfg(mobile)]
            services::push_alerts::server::push_flush,
            #[cfg(target_os = "ios")]
            services::push_alerts::server::push_set_apns_device,
            #[cfg(target_os = "ios")]
            services::live_poll::poll::live_poll_check,
            #[cfg(target_os = "ios")]
            services::live_poll::poll::live_poll_seen,
            #[cfg(target_os = "android")]
            cast_plugin::cast_get_state,
            #[cfg(target_os = "android")]
            cast_plugin::cast_open_picker,
            #[cfg(target_os = "android")]
            cast_plugin::cast_control,
            #[cfg(target_os = "android")]
            cast_plugin::cast_open_mirroring,
            #[cfg(target_os = "android")]
            cast_plugin::tv_get_state,
            #[cfg(target_os = "android")]
            cast_plugin::tv_set_enabled,
            #[cfg(target_os = "android")]
            cast_plugin::tv_second_screen,
            #[cfg(target_os = "android")]
            cast_plugin::tv_control,
            #[cfg(target_os = "android")]
            services::phone_tiles::phone_tile_start,
            #[cfg(target_os = "android")]
            services::phone_tiles::phone_tile_stop,
            #[cfg(target_os = "android")]
            cast_plugin::tv_add_tile,
            #[cfg(target_os = "android")]
            cast_plugin::tv_remove_tile,
            #[cfg(target_os = "android")]
            cast_plugin::tv_focus_tile,
            #[cfg(target_os = "android")]
            cast_plugin::tv_clear_tiles,
            #[cfg(target_os = "android")]
            cast_plugin::tv_set_audio,
            #[cfg(target_os = "android")]
            cast_plugin::tv_set_chat,
            #[cfg(target_os = "android")]
            speech_plugin::speak_android,
            #[cfg(mobile)]
            set_app_foreground,
            #[cfg(mobile)]
            set_app_interactive,
            #[cfg(mobile)]
            twitch_integrity_minted,
            #[cfg(mobile)]
            set_low_power,
            #[cfg(mobile)]
            get_app_presence,
            reveal_main_window,
            #[cfg(desktop)]
            ensure_main_window,
            #[cfg(desktop)]
            get_performance_state,
            #[cfg(desktop)]
            set_dialog_open,
            #[cfg(desktop)]
            open_chat_overlay,
            #[cfg(desktop)]
            open_multichat_window,
            #[cfg(desktop)]
            open_nook_popout_window,
            #[cfg(desktop)]
            get_nook_popout_seed,
            #[cfg(desktop)]
            sync_nook_popout_seed,
            #[cfg(desktop)]
            close_nook_popout_window,
            #[cfg(desktop)]
            close_all_nook_popout_windows,
            #[cfg(desktop)]
            nook_popout_action,
            #[cfg(desktop)]
            commands::notification_mirror::mirror_notification,
            #[cfg(desktop)]
            commands::notification_mirror::open_mirrored_notification,
            #[cfg(desktop)]
            commands::notification_mirror::test_system_notification,
            #[cfg(desktop)]
            commands::notification_mirror::system_notification_permission,
            #[cfg(desktop)]
            commands::notification_mirror::open_system_notification_settings,
            #[cfg(desktop)]
            services::points_notify::test_points_notification,
            #[cfg(desktop)]
            commands::notification_mirror::take_notice_action,
            #[cfg(desktop)]
            commands::notification_mirror::notice_opened,
            #[cfg(desktop)]
            grow_popout_width,
            #[cfg(desktop)]
            fit_popout_on_screen,
            #[cfg(desktop)]
            set_chat_overlay_click_through,
            #[cfg(desktop)]
            open_emote_palette,
            #[cfg(desktop)]
            get_emote_palette_target,
            #[cfg(desktop)]
            emote_palette_insert,
            #[cfg(desktop)]
            update_emote_palette_channel,
            #[cfg(desktop)]
            release_emote_palette,
            commands::sounds::import_custom_sound,
            commands::sounds::remove_custom_sound,
            #[cfg(desktop)]
            commands::chat_dock::get_chat_dock,
            #[cfg(desktop)]
            commands::chat_dock::dock_chat,
            #[cfg(desktop)]
            commands::chat_dock::undock_chat,
            #[cfg(desktop)]
            commands::chat_dock::show_docked_chat,
            #[cfg(desktop)]
            commands::chat_dock::reorder_chat_dock,
            #[cfg(desktop)]
            commands::chat_dock::set_docked_chat_light,
            #[cfg(desktop)]
            services::chat_dock_live::get_chat_dock_live,
            #[cfg(desktop)]
            services::chat_dock_live::set_tab_live_channels,
            #[cfg(desktop)]
            open_plugin_window,
            #[cfg(desktop)]
            close_main_window,
            #[cfg(desktop)]
            services::background_mode::get_background_state,
            calculate_aspect_ratio_size,
            calculate_aspect_ratio_size_preserve_video,
            set_window_aspect_constraint,
            start_titlebar_drag,
            // The chat overlay's glass slider on Linux, where the window is
            // opaque and fades as a whole.
            #[cfg(target_os = "linux")]
            linux_x11::set_window_opacity,
            get_system_info,
            get_emoji_image,
            read_clipboard_text_native,
            // Twitch commands
            twitch_login,
            begin_twitch_web_login,
            finish_twitch_web_login,
            create_clip,
            create_vod_clip,
            clip_create,
            channel_media,
            stream_clips,
            vod_replay_begin,
            vod_replay_tick,
            vod_replay_stop,
            my_clips_list,
            my_clips_forget,
            clip_open,
            clip_draft,
            clip_finish,
            clip_close,
            clip_session_get,
            get_clip_render_status,
            delete_clip,
            twitch_start_device_login,
            twitch_complete_device_login,
            twitch_logout,
            clear_webview_data,
            // Login/subscribe/overlay popup commands are desktop-only (they create
            // webview windows); mobile logs in via the device-code flow.
            #[cfg(desktop)]
            open_twitch_login_window,
            // Two bodies: a desktop panel, and the phone's login overlay or sheet.
            open_subscribe_window,
            // Twitch's Donate page for a channel's charity fundraiser; two
            // bodies, like Subscribe.
            open_charity_window,
            channel_charity_campaign,
            #[cfg(any(desktop, target_os = "android"))]
            open_bits_window,
            #[cfg(desktop)]
            open_youtube_channel_switcher,
            #[cfg(desktop)]
            report_login_popup_url,
            #[cfg(desktop)]
            close_login_overlay,
            #[cfg(desktop)]
            mount_twitch_overlay,
            #[cfg(desktop)]
            set_twitch_overlay_bounds,
            #[cfg(desktop)]
            set_twitch_overlay_visible,
            // A Donate or Subscribe open no page heard (main recreated or loading).
            #[cfg(desktop)]
            take_pending_overlay_open,
            has_stored_credentials,
            list_twitch_accounts,
            get_twitch_account_count,
            get_credential_storage,
            add_twitch_account,
            remove_twitch_account,
            set_active_twitch_account,
            sign_out_active_twitch_account,
            modroom_status,
            modroom_connect,
            modroom_disconnect,
            modroom_list_moderated,
            modroom_get_room_token,
            get_followed_streams,
            get_channel_info,
            get_user_info,
            get_recommended_streams,
            get_recommended_streams_paginated,
            open_browser_url,
            #[cfg(desktop)]
            focus_window,
            get_top_games,
            get_top_games_paginated,
            get_streams_by_game,
            search_channels,
            search_categories,
            get_categories_by_name,
            get_category_info,
            get_user_by_id,
            get_user_by_login,
            get_shared_chat_source,
            get_custom_font,
            get_channel_moderators,
            get_channel_vips,
            follow_channel,
            unfollow_channel,
            channel_relationship,
            channel_sub_badge,
            check_following_status,
            get_all_followed_channels,
            get_offline_last_broadcasts,
            get_streams_by_user_ids,
            verify_token_health,
            force_refresh_token,
            get_twitch_token,
            check_stream_online,
            resolve_stream_for_login,
            check_streams_online,
            get_streams_by_game_name,
            get_streams_by_game_id,
            get_streams_by_game_with_tags,
            category_tag_suggestions,
            get_streams_by_tags,
            search_stream_tags,
            get_clips_by_game,
            get_clips_by_broadcaster,
            get_clip_reactions,
            get_games_by_ids,
            get_videos_by_game,
            get_user_videos,
            search_whisper_user,
            // Streaming commands
            start_stream,
            resolve_clip_media,
            stop_stream,
            get_ad_detection,
            get_stream_low_latency,
            get_stream_prefetch_present,
            get_relay_live_distance,
            relay_rebuild_live_edge,
            set_experimental_low_latency,
            set_codec_preference,
            report_solo_codec_failure,
            // Allowed only by mobile-commands.toml (a phone caps its rendition
            // height to what the panel can show); registering it on desktop
            // would just be a command the ACL denies.
            #[cfg(mobile)]
            set_max_video_height,
            report_playback_health,
            get_live_edge_cushion,
            start_ll_diag,
            append_ll_diag,
            stop_ll_diag,
            get_stream_qualities,
            change_stream_quality,
            change_stream_view,
            rewind_live_stream,
            get_live_rewind_info,
            // VOD watch position
            report_vod_position,
            get_vod_progress,
            clear_vod_progress,
            // Song recognition and Your songs
            identify_song,
            get_song_history,
            get_song,
            remove_song,
            restore_song,
            clear_song_history,
            song_app_links,
            open_song_link,
            // MultiNook: desktop, and Android for dual-screen handhelds
            #[cfg(any(desktop, target_os = "android"))]
            start_multi_nook,
            #[cfg(any(desktop, target_os = "android"))]
            retier_multi_nook_tile,
            #[cfg(any(desktop, target_os = "android"))]
            set_multi_nook_meta_channels,
            #[cfg(any(desktop, target_os = "android"))]
            set_multi_nook_slot_audio,
            #[cfg(any(desktop, target_os = "android"))]
            set_multi_nook_slot_audio_boost,
            #[cfg(any(desktop, target_os = "android"))]
            set_multi_nook_sync_delay,
            #[cfg(any(desktop, target_os = "android"))]
            stop_multi_nook,
            #[cfg(any(desktop, target_os = "android"))]
            stop_all_multi_nooks,
            #[cfg(any(desktop, target_os = "android"))]
            get_active_multi_nooks,
            #[cfg(any(desktop, target_os = "android"))]
            promote_multi_nook_tile,
            #[cfg(any(desktop, target_os = "android"))]
            get_multi_nook_tile_qualities,
            #[cfg(any(desktop, target_os = "android"))]
            report_multi_nook_tile_codec_failure,
            #[cfg(any(desktop, target_os = "android"))]
            set_multi_nook_raid_channels,
            #[cfg(any(desktop, target_os = "android"))]
            set_multi_nook_focus,
            register_active_channel,
            unregister_active_channel,
            // Chat commands
            start_chat,
            stop_chat,
            restart_chat_bridge,
            validate_platform_sessions,
            platform_account_info,
            get_account_roster,
            resolve_member_ids,
            invalidate_member_aliases,
            get_youtube_channel_emojis,
            commands::streaming::youtube_sabr_probe,
            get_chat_lifecycle_log,
            debug_break_chat_socket,
            debug_unjoin_channel,
            nudge_chat_channels,
            send_chat_message,
            commands::chat::command_catalog,
            commands::chat_burst::run_chat_burst,
            commands::chat_burst::stop_chat_burst,
            commands::chat_burst::get_chat_burst,
            join_chat_channel,
            leave_chat_channel,
            search_chat,
            validate_chat_filter,
            validate_chat_phrase,
            get_chat_rule_errors,
            get_chat_history_stats,
            preview_chat_rows,
            get_automod_queue,
            resolve_automod_message,
            moderate_chatter,
            get_mod_timeout_steps,
            get_mod_slider_steps,
            parse_mod_timeout,
            get_streamer_mode_state,
            get_chat_profile_state,
            set_active_chat_profile,
            reset_builtin_chat_profile,
            translate_chat_message,
            translate_chat_messages,
            get_translation_languages,
            get_translation_language,
            remove_translation_language,
            stop_translation_language,
            toggle_channel_auto_translate,
            update_channel_info,
            get_user_pronouns,
            get_user_note,
            set_user_note,
            upload_chat_image,
            image_upload_panel,
            accept_image_upload_host,
            image_upload_hosts,
            test_image_upload,
            reupload_image,
            delete_image_upload,
            open_image_uploads_folder,
            start_multi_chat,
            provider_chat_connect,
            chat_bridge_port,
            provider_chat_disconnect,
            provider_send_message,
            provider_send_capability,
            provider_source_caps,
            provider_directory,
            provider_search,
            search_platforms,
            provider_categories,
            provider_channel_meta,
            provider_live_check,
            get_provider_followed_live,
            get_favorite_live,
            refresh_favorites,
            kick_account_sync,
            youtube_account_sync,
            request_channel_avatars,
            kick_user_profile,
            youtube_user_profile,
            provider_membership,
            log_frontend_diag,
            page_heartbeat,
            note_playback_reload,
            kick_account_is_synced,
            report_kick_follows,
            report_kick_resolve_diag,
            get_provider_follows,
            provider_follow,
            provider_unfollow,
            report_kick_chatroom,
            report_kick_emotes,
            get_kick_channel_meta,
            get_youtube_channel_meta,
            resolve_youtube_legacy_channel,
            resolve_kick_slug,
            get_tiktok_channel_meta,
            tiktok_connect,
            tiktok_disconnect,
            tiktok_is_connected,
            youtube_connect,
            youtube_disconnect,
            youtube_is_connected,
            youtube_account_name,
            youtube_refresh_identity,
            youtube_delete_message,
            youtube_ban_user,
            youtube_unban_user,
            youtube_can_moderate,
            kick_connect,
            kick_disconnect,
            kick_is_connected,
            kick_account_name,
            kick_ban_user,
            kick_unban_user,
            kick_delete_message,
            kick_can_moderate,
            kick_chat_history,
            kick_viewer_state,
            get_kick_channel_emotes,
            get_youtube_channel_emotes,
            load_mod_logs,
            record_mod_log,
            clear_mod_logs,
            parse_historical_messages,
            load_channel_history,
            get_chat_log_dir,
            update_chat_settings,
            clear_chat,
            delete_chat_message,
            pin_chat_message,
            unpin_chat_message,
            ban_user,
            unban_user,
            add_channel_moderator,
            remove_channel_moderator,
            add_channel_vip,
            remove_channel_vip,
            update_suspicious_user_status,
            update_user_chat_color,
            get_twitch_bio,
            update_twitch_bio,
            update_twitch_display_name,
            upload_seventv_profile_picture,
            upload_twitch_profile_image,
            get_smiley_style,
            set_smiley_style,
            get_own_smilies,
            get_user_chat_colors,
            block_user,
            unblock_user,
            get_channel_moderators,
            get_channel_vips,
            get_chatters_by_role,
            get_channel_chatters,
            send_chat_announcement,
            send_shoutout,
            start_commercial,
            start_raid,
            cancel_raid,
            add_blocked_term,
            remove_blocked_term,
            list_blocked_terms,
            remove_blocked_term_by_id,
            create_poll,
            get_active_poll,
            end_poll,
            create_prediction,
            get_open_prediction,
            finish_prediction,
            create_stream_marker,
            warn_chat_user,
            update_shield_mode,
            // Stream manager
            get_stream_manager,
            check_stream_info,
            stream_manager_act,
            stream_manager_watch,
            get_reward_queue,
            search_raid_targets,
            stream_queue_get,
            stream_queue_add,
            stream_queue_remove,
            stream_queue_reorder,
            stream_queue_clear,
            stream_queue_set_options,
            stream_queue_status,
            stream_queue_pop_next,
            // Discord Rich Presence (desktop only)
            #[cfg(desktop)]
            discord_presence_preview,
            #[cfg(desktop)]
            discord_presence_page,
            #[cfg(desktop)]
            discord_presence_set_grid,
            #[cfg(desktop)]
            discord_presence_set_media,
            // Settings commands
            load_settings,
            patch_settings,
            get_default_settings,
            get_boot_state,
            complete_setup,
            set_chat_user_hidden,
            set_favorite_category,
            set_suggest_platforms,
            set_favorite_channel,
            set_channel_hidden,
            set_evolution_closed,
            set_hidden_channel_blocked,
            set_hidden_channel_realms,
            set_chat_user_override,
            get_settings_view,
            set_settings_fields,
            reset_settings,
            edit_settings_list,
            get_community_invite,
            get_followed_channels_for_alerts,
            live_alert_state,
            set_live_alert,
            copy_twitch_live_mutes,
            undo_live_mutes,
            add_custom_sound,
            delete_custom_sound,
            get_theme_catalog,
            get_active_theme,
            lift_custom_theme,
            search_settings,
            get_changed_settings,
            get_alert_types,
            get_notice_types,
            services::client_capabilities::get_client_capabilities,
            list_settings_backups,
            restore_settings_backup,
            get_settings_dir,
            open_settings_folder,
            export_settings,
            import_settings,
            get_current_app_version,
            get_latest_app_version,
            get_changelog,
            get_android_changelog,
            send_test_notification,
            // Badge commands
            fetch_global_badges,
            get_cached_global_badges,
            prefetch_global_badges,
            force_refresh_global_badges,
            get_badge_cache_age,
            get_badges_missing_metadata,
            debug_list_twitch_badges,
            debug_compare_badge_sources,
            fetch_channel_badges,
            get_ffz_room_role_art,
            // Rust makes every Helix read the page needs; the page never holds
            // the token (get_twitch_credentials retired 2026-09-07).
            helix_get,
            streamnook_api_request,
            // Overlay builder: save and open shareable overlay files.
            export_overlay_file,
            import_overlay_file,
            get_user_badges,
            // Unified Badge Service commands
            get_selected_twitch_badge,
            get_user_badges_unified,
            get_user_badges_with_earned_unified,
            get_third_party_badges_for_user_unified,
            parse_badge_string,
            prefetch_global_badges_unified,
            prefetch_channel_badges_unified,
            prefetch_third_party_badges,
            clear_badge_cache_unified,
            clear_channel_badge_cache_unified,
            get_global_badge_collection,
            get_all_third_party_badges,
            get_badge_detail,
            get_bttv_pro_badge,
            get_discovered_bttv_pro_badges,
            ingest_badge_drops,
            get_badge_standing,
            commands::emote_standing::get_emote_standing,
            commands::emote_standing::take_emote_alerts,
            commands::emote_standing::get_rewards_counts,
            commands::badge_reminders::get_widget_snapshot,
            commands::badge_reminders::take_badge_reminders,
            commands::badge_reminders::get_scheduled_badge_reminders,
            commands::badge_reminders::get_badge_reminder_status,
            commands::badge_reminders::get_tracked_badge_reminders,
            commands::badge_reminders::set_badge_reminder_tracked,
            commands::badge_reminders::get_widget_favorite_badges,
            commands::badge_reminders::set_widget_favorite_badge,
            commands::badge_reminders::parse_inbound_link,
            get_badge_wall,
            get_badge_window,
            get_evolution_board,
            equip_evolution_lane,
            get_badge_drop_campaign,
            get_badge_earn_guide,
            resolve_watch_places,
            // Badge Metadata commands
            fetch_badge_metadata,
            // Link preview commands
            fetch_link_preview,
            link_preview_expected,
            // Cache commands
            save_emote_by_id,
            load_emote_by_id,
            save_emotes_to_cache,
            load_emotes_from_cache,
            save_badges_to_cache,
            load_badges_from_cache,
            clear_cache,
            get_cache_statistics,
            save_favorite_emotes_cache,
            load_favorite_emotes_cache,
            add_favorite_emote_cache,
            remove_favorite_emote_cache,
            // Universal Cache commands
            get_universal_cached_item,
            save_universal_cached_item,
            sync_universal_cache_data,
            clear_all_universal_cache,
            get_universal_cache_statistics,
            open_universal_cache_folder,
            assign_badge_positions,
            export_manifest,
            asset_cache_enqueue,
            cache_file_server,
            asset_cache_set_burst,
            forget_streamnook_art_copy,
            get_cached_file,
            get_cached_files,
            get_all_universal_cached_items,
            get_universal_cached_items_batch,
            auto_sync_universal_cache_if_stale,

            // Cosmetics Cache commands
            cache_user_cosmetics,
            get_cached_user_cosmetics,
            cache_third_party_badges,
            get_cached_third_party_badges,
            prefetch_user_cosmetics,
            // Profile Cache commands
            get_user_profile,
            refresh_user_profile,
            clear_profile_cache,
            preload_badge_databases,
            // User Profile commands (unified aggregation)
            get_user_profile_complete,
            clear_user_profile_cache,
            clear_user_profile_cache_for_user,
            // Drops commands
            get_drops_settings,
            update_drops_settings,
            patch_drops_settings,
            get_active_drop_campaigns,
            suggest_drop_games,
            describe_games,
            refresh_drops_connection_status,
            get_drops_inventory,
            get_drop_progress,
            get_campaign_eligible_channels,
            get_streams_in_categories,
            claim_drop,
            check_channel_points,
            claim_channel_points,
            get_drops_statistics,
            get_claimed_drops,
            get_channel_points_history,
            get_channel_points_balance,
            get_all_channel_points_balances,
            record_channel_points_balance,
            refresh_followed_channel_points,
            start_drops_monitoring,
            stop_drops_monitoring,
            update_monitoring_channel,
            report_player_state,
            // Automation commands
            // Drops Authentication commands
            connect_twitch_approval,
            start_drops_device_flow,
            poll_drops_token,
            drops_logout,
            is_drops_authenticated,
            validate_drops_token,
            open_drop_details,
            // Prediction commands
            place_prediction,
            get_channel_points_for_channel,
            // Poll commands
            vote_on_poll,
            // Watch token allocation commands
            // Channel Points Rewards commands
            get_channel_rewards,
            get_cached_channel_rewards,
            get_channel_prediction,
            prediction_bet,
            predict,
            watch_channel_poll_view,
            chat_top_stack,
            watch_dock_layout,
            watch_dock_edit,
            services::stream_pulse::stream_pulse_watch,
            services::stream_pulse::stream_pulse_view,
            lift_theme_palette,
            redeem_channel_reward,
            redeem_reward,
            send_highlighted_message,
            send_sub_mode_message,
            unlock_random_emote,
            get_modifiable_emotes,
            unlock_modified_emote,
            unlock_chosen_emote,
            // Component commands
            check_components_installed,
            get_local_component_versions,
            get_remote_component_versions,
            check_for_bundle_update,
            get_update_status,
            extract_bundled_components,
            download_and_install_bundle,
            restart_to_apply_update,
            // Session resume
            save_resume_snapshot,
            take_resume_snapshot,
            restart_app,
            // Announcements
            fetch_announcements,
            fetch_user_chat_logs,
            fetch_user_deep_logs,
            // Layout commands (message history only - height calculation removed)
            get_user_message_history,
            get_user_message_history_limited,
            clear_user_message_history,
            get_user_history_count,
            // Emoji commands
            convert_emoji_shortcodes,
            convert_emoji_shortcodes_batch,
            // Spellcheck commands
            spell_warm,
            spell_check,
            spell_suggest,
            // MultiChat Activity feed history
            activity_load,
            activity_append,
            activity_import,
            activity_purge,
            activity_clear,
            // Whisper inbox
            whisper_set_active,
            whisper_mark_read,
            whisper_send,
            whisper_list,
            whisper_page,
            whisper_mark_all_read,
            whisper_retry,
            whisper_discard,
            whisper_archive,
            whisper_load_older,
            whisper_sync_now,
            whisper_island_clear,
            inbox_opened,
            whisper_status,
            // Mentions inbox
            get_mention_inbox,
            get_inbox_view,
            // The notification centre's own history
            get_island_history,
            edit_island_history,
            mark_mentions_read,
            remove_mention,
            clear_mention_inbox,
            open_mention,
            get_mention_pins,
            // v1's X, deprecated; v2 shells use dismiss_mention_pins.
            dismiss_mention_pin,
            dismiss_mention_pins,
            set_pin_surfaces,
            note_viewer_input,
            set_visible_mention_rooms,
            mention_watch_pull,
            mention_push_arrived,
            services::mention_ping::mention_ping_claim,
            // Account automations
            commands::account_automations::automations_status,
            commands::account_automations::automations_save_rule,
            commands::account_automations::automations_delete_rule,
            commands::account_automations::automations_move_rule,
            commands::account_automations::automations_set_rule_flags,
            commands::account_automations::automations_set_run,
            commands::account_automations::automations_set_away,
            commands::account_automations::automations_test,
            commands::account_automations::automations_badge_samples,
            commands::account_automations::automations_templates,
            commands::account_automations::automations_add_template,
            commands::account_automations::automations_variables,
            commands::account_automations::automations_activity,
            commands::account_automations::automations_clear_activity,
            commands::account_automations::automations_watch_activity,
            commands::account_automations::automations_set_device_name,
            commands::account_automations::automations_check_link,
            commands::account_automations::automations_notify_claim,
            commands::account_automations::automations_pip,
            commands::account_automations::automations_set_reminders,
            commands::account_automations::automations_convert_reminder,
            commands::account_automations::automations_restore_reminder,
            commands::account_automations::automations_own_rewards,
            commands::account_automations_p2::automations_open_log_folder,
            commands::account_automations_p2::automations_whisper_people,
            #[cfg(mobile)]
            commands::account_automations_p2::automations_share_log,
            // IVR account facts
            get_ivr_user_summary,
            get_ivr_subage_summary,
            get_sub_standing,
            // StreamNook cosmetics, Atmospheres and the profile surfaces
            sn_registry_snapshot,
            sn_refresh_registries,
            sn_atmospheres,
            sn_badge_progress,
            get_profile_prefs,
            get_accolades,
            is_stripe_subscriber,
            get_member_theme,
            register_own_member_themes,
            equip_streamnook_badge,
            set_profile_theme,
            set_chat_atmosphere,
            user_profile_sheet,
            user_profile_sheet_cached,
            own_identity_header,
            own_identity_header_cached,
            streamnook_profile_link,
            count_profile_view,
            sn_member_ids,
            own_accolades,
            own_accolades_cached,
            grant_own_accolade,
            cosmetics_picker_state,
            external_cosmetics_state,
            commands::cosmetic_closet::cosmetics_closet_get,
            commands::cosmetic_closet::cosmetics_closet_save,
            commands::cosmetic_closet::cosmetics_closet_delete,
            commands::cosmetic_closet::cosmetics_closet_reorder,
            commands::cosmetic_closet::cosmetics_closet_apply,
            // Server-controlled client switches
            get_client_config,
            // Drops page model
            get_drops_overview,
            get_cached_drops_overview,
            // The phones' Rewards tab, Drops segment
            get_rewards_drops,
            // The phones' in-player drop bar
            get_watch_drop,
            // Drops progress in chat: the shared model and its stall episode
            get_watch_drops,
            set_drops_lip_hidden,
            ack_drop_stall,
            // 7TV cosmetics, resolved once for every window
            seventv_user_cosmetics,
            seventv_user_inventory,
            seventv_profile_pictures,
            seventv_invalidate_cosmetics,
            seventv_clear_cosmetics,
            // Main-window watch session
            watch_start,
            watch_stop,
            sleep_timer_start,
            sleep_timer_extend,
            sleep_timer_cancel,
            sleep_timer_state,
            watch_open_room,
            watch_session_start,
            watch_session_stop,
            watch_session_resolve_offline,
            open_offline_room,
            hype_train_watch,
            hype_train_unwatch,
            build_own_chat_message,
            apply_personal_emotes,
            // Emote commands
            fetch_channel_emotes,
            get_emote_by_name,
            match_emote_tokens,
            mention_suggestions,
            get_emote_moment,
            emote_credit,
            personal_emote_overrides,
            parse_text_segments,
            emote_picker,
            clear_emote_cache,
            get_gif_picker_status,
            search_gifs,
            send_gif_message,
            find_gif_link,
            // Bits: the insert menu's Bits section and a confirmed cheer
            get_bits_state,
            bits_gem,
            check_cheer,
            send_cheer,
            ffz_local_user_status,
            // Emote prefetch (AFK bulk cache) commands
            emote_prefetch_plan,
            emote_prefetch_start,
            emote_prefetch_stop,
            emote_prefetch_status,
            // 7TV commands
            seventv_graphql,
            seventv_graphql_authed,
            seventv_is_editor_for_channel,
            // 7TV Cosmetics commands (paints/badges apply + auth — kept on mobile)
            get_seventv_auth_status,
            get_seventv_login_url,
            store_seventv_token,
            validate_seventv_token,
            logout_seventv,
            set_seventv_paint,
            set_seventv_badge,
            // Login popup is desktop-only (creates a 7TV login webview window)
            #[cfg(desktop)]
            open_seventv_login_window,
            receive_seventv_token,
            // 7TV per-account (linked secondaries)
            get_seventv_auth_status_for,
            validate_seventv_token_for,
            logout_seventv_for,
            set_seventv_paint_for,
            set_seventv_badge_for,
            #[cfg(desktop)]
            open_seventv_login_window_for_account,
            #[cfg(desktop)]
            refresh_seventv_token_for_account,
            // 7TV Global Cosmetics commands
            get_all_seventv_badges,
            get_all_seventv_paints,
            get_seventv_paint_usage,
            // Log commands
            log_message,
            log_messages_batch,
            track_activity,
            get_recent_logs,
            get_logs_by_level,
            get_recent_activity,
            clear_logs,
            // Spawns xdg-open / explorer; there is no file manager to hand a
            // path to on Android, and the button is behind !IS_MOBILE anyway.
            #[cfg(desktop)]
            open_logs_folder,
            // EventSub commands
            is_eventsub_connected,
            get_eventsub_session_id,
            // Chat Identity commands (desktop-only — webview-scrape badge-loadout editor)
            #[cfg(desktop)]
            fetch_chat_identity_badges,
            #[cfg(desktop)]
            update_chat_identity,
            fetch_channel_identity_badges,
            update_channel_chat_identity,
            #[cfg(desktop)]
            receive_badge_data,
            #[cfg(desktop)]
            receive_update_result,
            // Same feature on the phones, GQL only — there is no second webview
            // to fall back to, so the scrape half simply does not exist there.
            #[cfg(mobile)]
            fetch_chat_identity_badges_gql,
            #[cfg(mobile)]
            update_chat_identity_gql,
            // StreamNook Identity (badge loadout) commands
            get_streamnook_identity,
            get_streamnook_identities,
            get_streamnook_identity_resolved,
            set_streamnook_identity,
            // A member's profile card, computed by streamnook.app (first paint).
            get_profile_snapshot,
            // "How you watch" (own and public member analytics).
            commands::watch_stats::watch_stats_own,
            commands::watch_stats::watch_stats_public,
            // Authenticated writes to StreamNook's own API. One command, path-allowlisted.
            streamnook_api_post,
            // The member's own membership status line (paid or gifted).
            get_membership_status,
            // Hype Train commands
            get_bulk_hype_train_status,
            // Home snapshot (Rust-owned Home/Sidebar data)
            get_home_snapshot,
            set_home_mounted,
            refresh_home_section,
            refresh_following,
            set_home_extra_channels,
            // The phones' resume refresh (desktop windows reload on mount).
            #[cfg(mobile)]
            note_app_resumed,
            // The phone chat pane's tabs and its Add a chat sheet.
            // The dock's working cards: the account's role in the watched channel.
            #[cfg(mobile)]
            commands::stream_manager::stream_manager_role,
            #[cfg(mobile)]
            commands::dock_cards::dock_command_pad,
            #[cfg(mobile)]
            commands::dock_cards::dock_command_pad_edit,
            #[cfg(mobile)]
            commands::chat_tabs::chat_tabs_get,
            #[cfg(mobile)]
            commands::chat_tabs::chat_tabs_sync_stream,
            #[cfg(mobile)]
            commands::chat_tabs::chat_tabs_set_chat_from,
            #[cfg(mobile)]
            commands::chat_tabs::get_chat_from_choices,
            #[cfg(mobile)]
            commands::chat_tabs::chat_from_suggest,
            #[cfg(mobile)]
            commands::chat_tabs::chat_tabs_add,
            #[cfg(mobile)]
            commands::chat_tabs::chat_tabs_remove,
            #[cfg(mobile)]
            commands::chat_tabs::chat_tabs_set_active,
            #[cfg(mobile)]
            commands::chat_tabs::chat_tabs_set_second,
            #[cfg(mobile)]
            commands::chat_tabs::chat_tabs_swap,
            #[cfg(mobile)]
            commands::chat_tabs::chat_tabs_connect,
            #[cfg(mobile)]
            commands::chat_tabs::chat_tabs_park,
            #[cfg(mobile)]
            commands::chat_tabs::chat_tabs_keep,
            #[cfg(mobile)]
            commands::chat_tabs::chat_tabs_visible,
            #[cfg(mobile)]
            commands::chat_tabs::chat_room_from_link,
            #[cfg(mobile)]
            commands::chat_tabs::search_chat_rooms,
            #[cfg(mobile)]
            commands::chat_tabs::chat_picker,
            #[cfg(mobile)]
            commands::chat_tabs::rebuild_chat,
            set_home_sidebar,
            load_more_home_recommended,
            // Per-channel chat state + user history watches (Rust-owned polls)
            watch_channel_state,
            unwatch_channel_state,
            get_channel_state,
            wallet_split_layout,
            submit_media_frame,
            sample_media_glow,
            get_window_flags,
            set_window_fullscreen,
            refresh_channel_state,
            watch_user_history,
            unwatch_user_history,

            // Cross-platform channel links (one streamer, several platforms)
            get_channel_links,
            update_channel_link,
            set_chat_from,
            probe_channel_links,

            // Resub notification commands
            get_resub_notification,
            use_resub_token,
            // Twitch Recap: the story, the shelf, the Home card's close, sharing
            commands::recap::recap_story,
            commands::recap::recap_shelf,
            commands::recap::set_recap_home_card_dismissed,
            commands::recap::recap_share,
            commands::recap::recap_share_preview,
            get_my_subscriptions,
            get_my_past_subscriptions,
            // Channel Panels commands
            get_channel_about_data,
            get_similar_channels,
            // Pinned Chat commands
            get_pinned_chat_messages,
            // Diagnostic Logging commands
            set_diagnostics_enabled,
            is_diagnostics_enabled,
            // Watch Streak commands
            get_watch_streak,
            get_watch_streaks_batch,
            share_watch_streak,
            commands::legendary::legendary_status,
            commands::legendary::legendary_collection,
            commands::legendary::open_legendary_chests,
            commands::legendary::share_legendary_pulls,
            commands::legendary::legendary_ack,
            // Chat slash commands
            commands::slash_commands::slash_followage,
            commands::slash_commands::slash_follower_count,
            commands::slash_commands::slash_account_age,
            commands::slash_commands::slash_viewer_count,
            commands::slash_commands::slash_founders,
            commands::slash_commands::slash_name_history,
            commands::slash_commands::slash_chat_rules,
            commands::slash_commands::slash_role_list,
            commands::slash_commands::slash_shared_chat,
            commands::slash_commands::slash_raid_candidates,
            commands::slash_commands::slash_raid_now,
            commands::slash_commands::slash_lead_mod,
            commands::slash_commands::slash_editor,
            commands::slash_commands::slash_vote,
            commands::slash_commands::watch_channel_poll,
            commands::slash_commands::slash_last_message,
            commands::slash_commands::slash_delete_message,
            commands::slash_commands::slash_lurk_line,
            commands::slash_commands::slash_recent_messages,
            commands::slash_commands::slash_mass_unban_start,
            commands::slash_commands::slash_mass_unban_stop,
            commands::slash_commands::slash_low_trust,
            commands::slash_commands::slash_automod,
            commands::slash_commands::slash_add_stream_highlight,
            commands::slash_commands::slash_open_stream_highlights,
            commands::slash_commands::slash_export_text,
            commands::slash_commands::slash_open_export,
            commands::slash_commands::slash_open_streamlink,
            commands::slash_commands::slash_send_raw_irc,
            commands::slash_commands::slash_inject_fake_message,
            commands::slash_commands::slash_run_program,
            commands::slash_commands::slash_copy_text,
            commands::slash_commands::run_slash_command,
            commands::slash_commands::nuke_preview,
            commands::slash_commands::nuke_active,
            commands::slash_commands::nuke_stop,
            services::chat_send_limiter::chat_send_acquire,
            services::chat_send_limiter::chat_send_budget,
            services::chat_send_limiter::chat_send_paced,
            services::chat_warning::acknowledge_chat_warning,
            services::chat_restriction::get_chat_restriction,
            services::mod_history::get_chatter_mod_history,
            services::chatter_card::get_chatter_card_tools,
            services::chatter_card::set_card_timeout_length,
            services::touch_mod_slider::get_touch_mod_slider,
            services::touch_mod_slider::edit_mod_slider_timeouts,
            services::room_mod_log::get_room_mod_log,
            services::unban_requests::get_unban_requests,
            services::unban_requests::resolve_unban_request,
            #[cfg(desktop)]
            save_stream_screenshot,
            // Screen capture (Profile share) — desktop-only
            #[cfg(desktop)]
            capture_screen_region,
            #[cfg(desktop)]
            capture_animated_webp,
            // Plugin host commands
            plugins_list,
            plugins_sources,
            plugins_add_source,
            plugins_remove_source,
            plugins_browse_source,
            plugins_begin_install,
            plugins_commit_install,
            plugins_cancel_install,
            plugins_install_local,
            plugins_uninstall,
            plugins_set_enabled,
            plugins_get_panel,
            plugins_set_panel_values,
            plugins_respond_consent,
            plugins_revoke_credential,
            plugins_reset_credential_consent,
            plugins_audit_log,
            plugins_fetch_readme,
            plugins_fetch_changelog,
            plugins_invoke_action,
            plugins_provides,
            plugins_get_slot_value,
            plugins_report_stream_event,
            plugins_ui_bundle,
            plugins_catalog,
            plugins_refresh_catalog,
            plugins_report_ui_load,
            // Localization
            get_locale_bundle,
        ])
        // Window-event handler. Two behaviors:
        //
        // 1. Main window close: hide to the tray instead of exiting, per the
        //    user's Close button preference. The default only hides while
        //    MultiChat popouts are open (quitting would take them with it);
        //    Always hides every time, Never always exits. When we hide, the
        //    process keeps running and popouts stay alive. The JS side then
        //    destroys the hidden main to free its memory, which under Always
        //    with no popouts leaves ZERO windows; the ExitRequested arm in
        //    `.run()` below keeps the process alive for that case.
        //
        // 2. Popout destroyed: when a popout closes, if it was the last
        //    popout AND the main window is in the tray (the user closed it
        //    there after it had been on screen, expecting the popouts to keep
        //    the app alive), exit the process. A main still hidden behind the
        //    first-paint gate is not in the tray. Otherwise the app keeps
        //    running until the user picks "Quit" from the tray.
        .on_window_event(|window, event| {
            // Window-event handling (close-to-tray, MultiChat popout lifecycle) is
            // desktop-only. Mobile has a single window and no tray, so it's a no-op.
            #[cfg(desktop)]
            {
            let label = window.label().to_string();
            let app_handle = window.app_handle().clone();

            // Popouts: keep the rect each one reopens at current.
            if commands::popout_window::is_placed_label(&label) {
                commands::popout_window::note_geometry(window, event);
            }

            // Performance mode's "In the background": focus moves are checked
            // against the OS (Windows watches the foreground window itself).
            #[cfg(not(windows))]
            if let WindowEvent::Focused(focused) = event {
                services::performance_mode::note_focus(*focused);
            }

            // A whisper conversation counts as read only while its own window
            // has focus, on every desktop OS.
            if let WindowEvent::Focused(focused) = event {
                services::whisper_claims::note_focus(&label, *focused);
            }

            if let WindowEvent::Destroyed = event {
                services::app_exit::note_window_destroyed(&label);
                services::performance_mode::note_window_destroyed(&label);
                services::whisper_claims::forget_window(&label);
                services::mention_pins::forget_window(&label);
                services::stream_manager::clear_label(&label);
                // It stops hearing Activity and Notify claims.
                services::account_automations::forget_window(&label);
                // A destroyed webview never runs its React cleanup, so any
                // chat consumer claims it still holds would pin those channels
                // JOINed (and their IRC traffic flowing) forever. Sweep them;
                // channels with no remaining consumers PART.
                let gone = label.clone();
                tauri::async_runtime::spawn(async move {
                    // The engine keeps the rooms no other window holds first,
                    // so a room never PARTs and joins again.
                    services::account_automations::adopt_window_chats(&gone).await;
                    services::irc_service::IrcService::release_window_claims(&gone, None).await;
                    // Same sweep for the non-Twitch adapters. Their consumers are
                    // window labels too, so without this a closed popout leaves
                    // every Kick/YouTube/TikTok pane's socket and task running and
                    // its BRIDGE_USERS count incremented for the whole session.
                    services::providers::release_window_claims(&gone).await;
                });
                // Its Home and Sidebar claims too. Left in place, they kept the
                // recommended poll and the Discover lists running after Go Live,
                // or a close to the tray, destroyed the main window.
                services::home_snapshot::release_window(&label);
                services::channel_state::release_window(&label);
                // And its chat tab strips' live watches.
                services::chat_dock_live::release_window(&app_handle, &label);
                // The emote menu closes with the chat window it types into.
                commands::emote_palette::on_window_gone(&app_handle, &label);
                if label.starts_with("nook-popout-") {
                    commands::popout_window::on_nook_popout_destroyed(&app_handle, &label);
                }
                // Tell popouts the main window is gone so their Go Live control
                // flips to "Live Chat" (standalone). Mirrors `main-ready`, which
                // the main window emits when it boots.
                if label == "main" {
                    use tauri::Emitter;
                    // What the main page declared to Discord presence goes with it.
                    #[cfg(desktop)]
                    services::discord_presence::page_ended();
                    // Its player is gone without a `stop_stream`: file where
                    // the viewer left the live stream it was showing. On the
                    // runtime, so the progress store's flush task can start.
                    tauri::async_runtime::spawn(async {
                        services::live_bookmark::end(services::live_bookmark::EndKind::Async);
                    });
                    let _ = app_handle.emit("main-closed", ());
                    #[cfg(target_os = "linux")]
                    commands::twitch::linux_overlays::close_with_main(&app_handle);
                    commands::popout_window::close_all_nook_popouts(&app_handle);
                    // Always: the teardown stops the stream and the grid and, for a
                    // keep-alive close, ends the watch session.
                    services::background_mode::note_main_destroyed(&app_handle);
                    // Then one decision when no user window remains. It is never made
                    // twice: a stay the popout arm already recorded (main was hidden
                    // in the tray, and this is the JS hide path or the 5 s fallback
                    // destroying it) stands.
                    let others = {
                        let windows = app_handle.webview_windows();
                        services::app_exit::other_user_windows(windows.keys().map(String::as_str), "main")
                    };
                    if others == 0 && !services::background_mode::staying_for_keep_alive() {
                        if !services::background_mode::on_user_windows_gone(&app_handle, "main") {
                            services::app_exit::exit(&app_handle, 0, "last window closed");
                        }
                    }
                }
                // The tray's menu and line follow the windows that are left.
                services::background_mode::refresh_tray(&app_handle);
            }

            if label == "main" {
                // Back from the tray or a minimize, where nothing was fetched:
                // the Discover lists refetch what went stale.
                if let WindowEvent::Focused(true) = event {
                    // Focus means on screen, whichever path showed it.
                    services::app_exit::note_main_shown();
                    services::home_snapshot::note_main_window_focused();
                    // Whatever brought it back (tray, a popout, the page), the
                    // overlays hidden with it come back too.
                    #[cfg(target_os = "linux")]
                    commands::twitch::linux_overlays::show_with_main(&app_handle);
                }
                if let WindowEvent::CloseRequested { api, .. } = event {
                    let popouts_open = app_handle
                        .webview_windows()
                        .iter()
                        .any(|(l, _)| l.starts_with("multichat-") || l.starts_with("overlay-"));
                    // Settings can be poisoned or momentarily locked; falling
                    // back to the default keeps close working either way.
                    let mode = app_handle
                        .try_state::<AppState>()
                        .and_then(|s| s.settings.lock().ok().map(|g| g.close_to_tray))
                        .unwrap_or_default();
                    // Missing badges: while keep-alive holds, a close always hides to
                    // the tray (the JS hide path stops the stream and destroys main).
                    let keep_alive = services::background_mode::keep_alive(&app_handle);
                    let hide_to_tray = services::background_mode::close_hides(mode, popouts_open, keep_alive);
                    if hide_to_tray {
                        debug!(
                            "[Main] Close requested (mode {:?}, popouts_open {}) — hiding main to tray",
                            mode, popouts_open
                        );
                        api.prevent_close();
                        if let Some(main_win) = app_handle.get_webview_window("main") {
                            // The page releases main's chats when it hears the
                            // event below, so the engine adopts them first
                            // (bounded at 3 s). Reopening main from the tray
                            // meanwhile starts a new lifetime: this close then
                            // stands down and touches nothing.
                            let lifetime = services::background_mode::main_lifetime();
                            let app_handle = app_handle.clone();
                            tauri::async_runtime::spawn(async move {
                                services::account_automations::adopt_main_chats().await;
                                if services::background_mode::main_lifetime() != lifetime {
                                    return;
                                }
                                if keep_alive {
                                    services::background_mode::note_keep_alive_close(&app_handle);
                                }
                                // Tell the JS side it's about to go background so
                                // it can stop the active stream (Streamlink + video
                                // + drops monitoring) before we hide. Chat stays
                                // alive because the popouts still need it — the JS
                                // handler is intentionally NOT a full stopStream
                                // (which would tear down the IRC connection too).
                                let _ = main_win.emit("main-hiding-to-tray", ());
                                // A hidden owner does not hide its owned windows.
                                commands::emote_palette::on_window_gone(&app_handle, "main");
                                commands::popout_window::close_all_nook_popouts(&app_handle);
                                #[cfg(target_os = "linux")]
                                commands::twitch::linux_overlays::hide_with_main(&app_handle);
                                let _ = main_win.hide();
                                services::app_exit::note_main_hidden_to_tray();
                                services::background_mode::refresh_tray(&app_handle);
                            });
                        }
                    }
                }

            } else if services::app_exit::is_user_window(&label) && label != "main" {
                if let WindowEvent::Destroyed = event {
                    // Tell the main window this popout is gone so it can
                    // drop the popout's channel set from its tracking and
                    // re-show its own ChatWidget if it was hiding because of
                    // those channels.
                    // Only a MultiChat or overlay popout has a channel set main
                    // tracks: a profile card or plugin window closing must not
                    // re-render those consumers.
                    if label.starts_with("multichat-") || label.starts_with("overlay-") {
                        if let Some(main_win) = app_handle.get_webview_window("main") {
                            let _ = main_win.emit("multichat-popout-closed", &label);
                        }
                    }

                    // Every other user window counts; main is judged below by
                    // `exit_when_last_popout_closes` (a hidden main counts as gone).
                    let still_open = {
                        let windows = app_handle.webview_windows();
                        services::app_exit::other_user_windows(windows.keys().map(String::as_str), &label)
                    };
                    if still_open == 0 {
                        // Exit when the last popout closes and main is unavailable —
                        // either hidden to tray OR fully destroyed (going live closes
                        // main to free its memory). A destroyed main returns None
                        // here, so treat None as "gone"; otherwise the process would
                        // linger with no windows.
                        //
                        // Neither is a reason to exit when the user asked to
                        // always live in the tray. Under `Always` they expect to
                        // quit from the tray menu, so closing their last popout
                        // must not take the app with it. That covers a destroyed
                        // main too: closing main under `Always` hides it and then
                        // the JS listener destroys it to free memory, so "main is
                        // None" is the ordinary Always tray state, not a stranded
                        // process. The tray recreates it on demand.
                        //
                        // "Hidden" must mean the user's close put it in the
                        // tray. Main is also hidden from launch until the
                        // frontend's first paint (the reveal gate), and that
                        // is no reason to quit: services::app_exit decides.
                        let close_mode = app_handle
                            .try_state::<AppState>()
                            .and_then(|s| s.settings.lock().ok().map(|g| g.close_to_tray))
                            .unwrap_or_default();
                        let always_tray = close_mode == CloseToTrayMode::Always;
                        use services::app_exit::MainWindow;
                        let main = match app_handle.get_webview_window("main") {
                            Some(main_win) if main_win.is_visible().unwrap_or(true) => {
                                MainWindow::Visible
                            }
                            Some(_) => MainWindow::Hidden,
                            None => MainWindow::Gone,
                        };
                        let revealed = services::app_exit::main_revealed();
                        let in_tray = services::app_exit::main_in_tray();
                        if services::app_exit::exit_when_last_popout_closes(
                            main,
                            revealed,
                            in_tray,
                            always_tray,
                        ) {
                            // One shared decision: keep-alive keeps the app with main
                            // hidden in the tray and whatever helper is still open.
                            if !services::background_mode::on_user_windows_gone(&app_handle, &label) {
                                services::app_exit::exit(
                                    &app_handle,
                                    0,
                                    &format!(
                                        "last popout '{label}' closed while main was put away (main {main:?}, revealed={revealed}, in_tray={in_tray}, close_to_tray={close_mode:?})"
                                    ),
                                );
                            }
                        } else if main != MainWindow::Visible {
                            info!(
                                "[Main] last popout '{label}' closed; staying open (main {main:?}, revealed={revealed}, in_tray={in_tray}, close_to_tray={close_mode:?})"
                            );
                        }
                    }
                }
            }
            }
        })
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|app_handle, event| {
            // Last window gone. The runtime fires this with `code: None` when
            // the final window is destroyed (as opposed to `app.exit()`, which
            // carries `Some(code)`) and exits unless we object. Under the
            // "Always minimize" close mode that is the NORMAL tray state: the
            // CloseRequested interception hides main, then the JS
            // `main-hiding-to-tray` listener destroys it to free its ~350 MB,
            // and with no popouts open nothing else is left. Keep the process
            // (and with it the tray icon) alive; the tray recreates main on
            // demand via `show_main_window`. Tray Quit and the updater still
            // exit because they pass an exit code.
            if let tauri::RunEvent::ExitRequested { code, api, .. } = &event {
                let close_mode = app_handle
                    .try_state::<AppState>()
                    .and_then(|s| s.settings.lock().ok().map(|g| g.close_to_tray))
                    .unwrap_or_default();
                #[cfg(desktop)]
                let (prevented, reevaluate_now) = {
                    use services::background_mode::{
                        exit_requested_decision, keep_alive, stays_alive, staying_for_keep_alive, ExitVerdict,
                    };
                    let verdict = exit_requested_decision(
                        *code,
                        staying_for_keep_alive(),
                        services::app_exit::take_close_decision,
                        || stays_alive(close_mode, None, keep_alive(app_handle)),
                    );
                    (verdict != ExitVerdict::Proceed, verdict == ExitVerdict::StayAndReevaluate)
                };
                #[cfg(not(desktop))]
                let (prevented, reevaluate_now) = (false, false);
                if prevented {
                    debug!("[Main] Last window closed with the app kept running — staying in the tray");
                    api.prevent_exit();
                } else {
                    services::app_exit::begin_shutdown();
                }
                #[cfg(desktop)]
                if prevented {
                    if reevaluate_now {
                        services::background_mode::reevaluate(app_handle);
                    } else {
                        // Decided from a recorded decision or computed here: store
                        // the stay (flag, tray, one re-check).
                        services::background_mode::record_stay(app_handle, close_mode != CloseToTrayMode::Always);
                    }
                }
                #[cfg(not(desktop))]
                let _ = reevaluate_now;
                services::app_exit::on_exit_requested(*code, prevented, &format!("{close_mode:?}"));
            }
            // macOS: a Dock click with no window on screen brings main back.
            #[cfg(target_os = "macos")]
            if let tauri::RunEvent::Reopen { has_visible_windows, .. } = &event {
                if !*has_visible_windows {
                    show_main_window(app_handle);
                }
            }
            if let tauri::RunEvent::Exit = event {
                // First: from here a late teardown or exit task does nothing.
                services::app_exit::begin_shutdown();
                services::app_exit::on_run_exit();
                let shutdown_started = std::time::Instant::now();
                // Quitting mid-stream is a close too: file where the viewer
                // left before the progress store is written.
                services::live_bookmark::end(services::live_bookmark::EndKind::Sync);
                flush_debounced_stores();
                // Send an unsent VOD position to the viewer's other devices.
                // Started here so it runs alongside the plugin shutdown below;
                // waited on after it, bounded.
                let vod_sync_done = services::vod_sync::start_exit_sync();
                // Unsent stat counts and watch minutes go out the same way:
                // started now so they run alongside the plugin shutdown.
                let stats_done = services::member_stats::flush_on_exit();
                let minutes_done = services::watch_minutes::flush_on_exit();
                // Ask running plugin processes to shut down before the app
                // process dies, waiting briefly so well-behaved plugins exit
                // gracefully (stragglers are killed with the supervisor).
                // try_state: an exit before setup managed AppState (a setup
                // failure) must not panic here on its way out.
                if let Some(state) = app_handle.try_state::<AppState>() {
                    let host = state.plugin_host.clone();
                    // Bounded on purpose: this runs on the UI thread after the last
                    // window is gone, so an open-ended wait is a beachballing Dock
                    // icon and, on macOS, a Force Quit. A std channel rather than a
                    // tokio timeout because block_on from this thread does not drive
                    // tokio's timer.
                    let (done_tx, done_rx) = std::sync::mpsc::channel::<()>();
                    tauri::async_runtime::spawn(async move {
                        host.shutdown_all().await;
                        for _ in 0..20 {
                            if !host.has_running().await {
                                break;
                            }
                            tokio::time::sleep(std::time::Duration::from_millis(100)).await;
                        }
                        let _ = done_tx.send(());
                    });
                    if done_rx
                        .recv_timeout(std::time::Duration::from_secs(3))
                        .is_err()
                    {
                        warn!("[Main] plugin shutdown did not finish within 3 s; exiting anyway");
                    }
                }
                // Usually finished already, having run during the plugin
                // wait. One deadline covers all three, so together they add
                // never more than 2 s past it.
                let deadline = std::time::Instant::now() + std::time::Duration::from_secs(2);
                if let Some(done) = vod_sync_done {
                    if done.recv_timeout(deadline.saturating_duration_since(std::time::Instant::now())).is_err() {
                        warn!("[Main] VOD position sync did not finish within 2 s; exiting anyway");
                    }
                }
                if let Some(done) = stats_done {
                    if done.recv_timeout(deadline.saturating_duration_since(std::time::Instant::now())).is_err() {
                        warn!("[Main] stat counts did not finish sending within 2 s; exiting anyway");
                    }
                }
                if let Some(done) = minutes_done {
                    if done.recv_timeout(deadline.saturating_duration_since(std::time::Instant::now())).is_err() {
                        warn!("[Main] watch minutes did not finish sending within 2 s; exiting anyway");
                    }
                }
                services::app_exit::on_shutdown_complete(shutdown_started.elapsed().as_millis());
            }
        });
}
