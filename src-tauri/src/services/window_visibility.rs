//! Tells each window whether it is minimized, because the page cannot tell.
//!
//! `CalculateNativeWinOcclusion` is disabled in the WebView2 browser args (it
//! wedged the UI thread in a blocking COM call whenever the window was covered
//! or the shell queried it), so Chromium never learns the window is minimized:
//! `document.visibilityState` stays `visible`, rAF keeps running at the
//! display rate, CSS animations continue and a minimized playing stream costs a
//! full renderer plus the GPU process (2026-09-01 audit, P1-3). Every
//! visibility gate on the page was therefore inert exactly when it mattered.
//!
//! Rust does know: `WebviewWindow::is_minimized` is the Win32 truth. This polls
//! it once a second for every window (a dispatch to the UI thread, microseconds)
//! and emits `window-visibility { hidden }` to that window on change. The page
//! folds it into the same `isWindowHidden()` its gates already read, pauses
//! CSS animations and takes the video element out of the render tree while
//! hidden (audio keeps playing; only compositing stops).
//!
//! The same pass records whether any window is on screen at all, so Rust
//! pollers that only feed the UI can sleep while everything is minimized or
//! in the tray (`all_hidden`), and the ones that skipped a turn catch up the
//! moment something is back on screen.

use std::collections::HashMap;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use std::time::Duration;

use log::debug;
use once_cell::sync::Lazy;
use serde::Serialize;
use crate::rt::AppHandle;
use tauri::{Emitter, Manager};

pub const EVENT: &str = "window-visibility";
const PERIOD: Duration = Duration::from_secs(1);
#[cfg_attr(not(desktop), allow(dead_code))]
const AWAY_SECS: u64 = 120;
#[cfg_attr(not(windows), allow(dead_code))]
const IDLE_SECS: u64 = 600;
const REPLAY_PASSES: u8 = 5;

/// True until the first pass proves otherwise, so a poller that starts
/// before it never skips its first run.
static ANY_ON_SCREEN: AtomicBool = AtomicBool::new(true);

/// Every window is minimized or hidden to the tray: nobody can see the UI.
pub fn all_hidden() -> bool {
    !ANY_ON_SCREEN.load(Ordering::Relaxed)
}

/// Record whether anything is on screen. Coming back (the reveal after a
/// boot's first paint, a restore from the tray or a minimize) catches up the
/// reads that sleep while nobody can see them, since their next tick can be a
/// minute away.
fn set_on_screen(on_screen: bool) {
    let was = ANY_ON_SCREEN.swap(on_screen, Ordering::Relaxed);
    SHOWN.send_if_modified(|shown| std::mem::replace(shown, on_screen) != on_screen);
    // Whispers sync after a long time away and recheck waiting sends on return.
    if let Some(away) = away_change(was, on_screen) {
        crate::services::whisper_sync::note_away(away);
    }
    if on_screen && !was {
        debug!("[WindowVisibility] back on screen");
        crate::services::home_snapshot::note_ui_on_screen();
        crate::services::channel_state::note_ui_on_screen();
        crate::services::watch_drops::note_ui_on_screen();
        crate::services::channel_points_websocket_service::note_ui_on_screen();
        crate::services::legendary_season::note_ui_on_screen();
    }
}

/// What a change of "anything on screen" tells the whisper sync: `Some(true)`
/// when the UI just left the screen, `Some(false)` when it came back, nothing
/// when it did not change (the poll asks every second).
fn away_change(was: bool, on_screen: bool) -> Option<bool> {
    (was != on_screen).then_some(!on_screen)
}

/// Some surface is on screen that can show what the UI pollers fetch: a
/// webview window on desktop; on the phones, the app in front (the iPhone app
/// draws natively and has no webview window at all).
pub fn ui_exists(app: &AppHandle) -> bool {
    #[cfg(target_os = "ios")]
    {
        let _ = app;
        !all_hidden()
    }
    #[cfg(target_os = "android")]
    {
        !all_hidden() && !app.webview_windows().is_empty()
    }
    #[cfg(desktop)]
    {
        !app.webview_windows().is_empty()
    }
}

/// The window labelled `label` is still open, for state a command keeps per
/// calling window. The iPhone shell has no webview windows: every command it
/// calls gets a placeholder window labelled `main`, which stands for the shell
/// and lasts as long as the core does.
pub fn window_open(app: &AppHandle, label: &str) -> bool {
    #[cfg(target_os = "ios")]
    {
        let _ = app;
        label == "main"
    }
    #[cfg(not(target_os = "ios"))]
    {
        app.get_webview_window(label).is_some()
    }
}

static SHOWN: once_cell::sync::Lazy<tokio::sync::watch::Sender<bool>> =
    once_cell::sync::Lazy::new(|| tokio::sync::watch::channel(true).0);

/// A phone app moved to the front (`true`) or the background (`false`;
/// picture-in-picture is the front). Neither phone has a window the poller
/// below can read, so each shell says so itself (app_presence::set_foreground).
#[cfg(mobile)]
pub fn set_app_foreground(shown: bool) {
    set_on_screen(shown);
}

/// Follows whether StreamNook is on screen: on desktop any window neither
/// minimized nor hidden (the emote menu alone does not count), on the phones
/// the app in front. Starts true.
pub fn subscribe_shown() -> tokio::sync::watch::Receiver<bool> {
    SHOWN.subscribe()
}

/// The phone app is in the background: pollers that only feed the UI rest.
/// Always false on desktop, whose gates keep reading `all_hidden` (and whose
/// followed poll also feeds live notifications).
pub fn phone_idle() -> bool {
    idle_when(cfg!(mobile), all_hidden())
}

fn idle_when(mobile: bool, hidden: bool) -> bool {
    mobile && hidden
}

/// Returns once the phone app is in front (at once when it is; always at once on desktop).
pub async fn until_shown() {
    if !phone_idle() {
        return;
    }
    let mut rx = SHOWN.subscribe();
    let _ = rx.wait_for(|shown| *shown).await;
}

#[derive(Serialize, Clone, Copy, PartialEq, Eq, Debug)]
struct Visibility {
    hidden: bool,
    away: bool,
}

static REPLAY: Lazy<Mutex<HashMap<String, u8>>> = Lazy::new(|| Mutex::new(HashMap::new()));

/// Re-send `window-visibility` on the next `REPLAY_PASSES` passes for `label`
/// so a listener registering after an IPC round trip in a lazy chunk receives it.
#[cfg_attr(not(desktop), allow(dead_code))]
pub fn forget(label: &str) {
    let mut map = REPLAY.lock().unwrap_or_else(|p| p.into_inner());
    map.insert(label.to_string(), REPLAY_PASSES);
}

#[cfg_attr(not(desktop), allow(dead_code))]
fn nook_away(away_for: Option<Duration>, idle: Option<Duration>) -> bool {
    away_for.is_some_and(|d| d >= Duration::from_secs(AWAY_SECS))
        || idle.is_some_and(|d| d >= Duration::from_secs(IDLE_SECS))
}

#[cfg_attr(not(desktop), allow(dead_code))]
fn should_recheck(prev_away: bool, front_away: bool, idle_away: bool) -> bool {
    !prev_away && front_away && !idle_away
}

#[cfg_attr(not(windows), allow(dead_code))]
fn idle_ms(tick: u32, last_input: u32) -> u32 {
    tick.wrapping_sub(last_input)
}

#[cfg(windows)]
fn idle_duration() -> Option<Duration> {
    use windows::Win32::System::SystemInformation::GetTickCount;
    use windows::Win32::UI::Input::KeyboardAndMouse::{GetLastInputInfo, LASTINPUTINFO};
    let mut info = LASTINPUTINFO {
        cbSize: std::mem::size_of::<LASTINPUTINFO>() as u32,
        dwTime: 0,
    };
    // SAFETY: `cbSize` is initialized to `LASTINPUTINFO`'s size; `info` is stack-local.
    let ok = unsafe { GetLastInputInfo(&mut info) }.as_bool();
    if !ok {
        return None;
    }
    // SAFETY: no arguments; returns 32-bit ms tick count matching `dwTime`.
    let tick = unsafe { GetTickCount() };
    Some(Duration::from_millis(idle_ms(tick, info.dwTime) as u64))
}

fn take_replay(replays: &mut HashMap<String, u8>, label: &str) -> bool {
    let Some(left) = replays.get_mut(label) else {
        return false;
    };
    if *left == 0 {
        replays.remove(label);
        return false;
    }
    *left -= 1;
    if *left == 0 {
        replays.remove(label);
    }
    true
}

fn decide_emit(
    last: &mut HashMap<String, Visibility>,
    replays: &mut HashMap<String, u8>,
    label: &str,
    state: Visibility,
) -> bool {
    let changed = last.get(label) != Some(&state);
    let replay = take_replay(replays, label);
    if changed || replay {
        last.insert(label.to_string(), state);
        true
    } else {
        false
    }
}

/// A window that only serves another one (the popped-out emote menu).
fn serves_another_window(label: &str) -> bool {
    #[cfg(desktop)]
    {
        label == crate::commands::popout_window::EMOTE_PALETTE_LABEL
    }
    #[cfg(not(desktop))]
    {
        let _ = label;
        false
    }
}

/// Start the poller. Called once from the setup hook.
pub fn start(app: AppHandle) {
    tauri::async_runtime::spawn(async move {
        let mut last: HashMap<String, Visibility> = HashMap::new();
        let mut prev_away = false;
        loop {
            tokio::time::sleep(PERIOD).await;
            let windows = app.webview_windows();
            last.retain(|label, _| windows.contains_key(label));
            {
                let mut replays = REPLAY.lock().unwrap_or_else(|p| p.into_inner());
                replays.retain(|label, _| windows.contains_key(label));
            }
            #[cfg(desktop)]
            let away = {
                let now = std::time::Instant::now();
                let front_for = crate::services::performance_mode::away_for(now);
                #[cfg(windows)]
                let idle = idle_duration();
                #[cfg(not(windows))]
                let idle: Option<Duration> = None;
                let front_away = nook_away(front_for, None);
                let idle_away = nook_away(None, idle);
                if should_recheck(prev_away, front_away, idle_away) {
                    crate::services::performance_mode::recheck_front();
                    let front_for =
                        crate::services::performance_mode::away_for(std::time::Instant::now());
                    nook_away(front_for, idle)
                } else {
                    nook_away(front_for, idle)
                }
            };
            #[cfg(not(desktop))]
            let away = false;
            if away != prev_away {
                debug!("[WindowVisibility] away={away}");
                prev_away = away;
            }
            let mut on_screen = false;
            #[cfg(desktop)]
            let mut open = false;
            for (label, window) in windows {
                let hidden = window.is_minimized().unwrap_or(false);
                // The emote menu only serves a chat window; on its own it is
                // nobody watching anything, so it never keeps the UI pollers up.
                let visible = window.is_visible().unwrap_or(true);
                on_screen |= !hidden && !serves_another_window(&label) && visible;
                #[cfg(desktop)]
                {
                    // Minimized is still open: only closed to the tray is not.
                    open |= !serves_another_window(&label) && (visible || hidden);
                }
                crate::services::whisper_claims::note_minimized(&label, hidden || !visible);
                let state = Visibility { hidden, away };
                let emit = {
                    let mut replays = REPLAY.lock().unwrap_or_else(|p| p.into_inner());
                    decide_emit(&mut last, &mut replays, &label, state)
                };
                if emit {
                    debug!("[WindowVisibility] {label}: hidden={hidden} away={away}");
                    if let Err(e) = app.emit_to(&label, EVENT, state) {
                        debug!("[WindowVisibility] emit to {label} failed: {e}");
                    }
                }
            }
            set_on_screen(on_screen);
            #[cfg(desktop)]
            crate::services::discord_presence::note_tray(!open);
            // Performance mode's backstop: who is in front, asked once a
            // second while "In the background" is picked.
            #[cfg(desktop)]
            crate::services::performance_mode::poll();
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn leaving_and_returning_reach_the_whisper_sync_once_each() {
        assert_eq!(away_change(true, false), Some(true), "everything minimized or in the tray");
        assert_eq!(away_change(false, true), Some(false), "back on screen");
        assert_eq!(away_change(true, true), None, "the poll repeating itself says nothing");
        assert_eq!(away_change(false, false), None);
    }

    #[test]
    fn only_a_phone_in_the_background_is_idle() {
        assert!(idle_when(true, true));
        assert!(!idle_when(true, false));
        assert!(!idle_when(false, true));
    }

    #[test]
    fn nook_away_thresholds() {
        assert!(!nook_away(None, None));
        assert!(!nook_away(Some(Duration::from_secs(119)), Some(Duration::from_secs(599))));
        assert!(nook_away(Some(Duration::from_secs(120)), None));
        assert!(nook_away(None, Some(Duration::from_secs(600))));
    }

    #[test]
    fn away_flip_emits_even_when_hidden_unchanged() {
        let mut last = HashMap::new();
        let mut replays = HashMap::new();
        let s0 = Visibility { hidden: false, away: false };
        let s1 = Visibility { hidden: false, away: true };
        assert!(decide_emit(&mut last, &mut replays, "main", s0));
        assert!(!decide_emit(&mut last, &mut replays, "main", s0));
        assert!(decide_emit(&mut last, &mut replays, "main", s1));
        assert!(!decide_emit(&mut last, &mut replays, "main", s1));
    }

    #[test]
    fn should_recheck_only_on_first_front_away_without_idle() {
        assert!(should_recheck(false, true, false));
        assert!(!should_recheck(true, true, false));
        assert!(!should_recheck(false, true, true));
        assert!(!should_recheck(false, false, false));
    }

    #[test]
    fn forget_replays_for_five_passes_then_stops() {
        let mut last = HashMap::new();
        let mut replays = HashMap::new();
        let s0 = Visibility { hidden: false, away: false };
        assert!(decide_emit(&mut last, &mut replays, "main", s0));
        assert!(!decide_emit(&mut last, &mut replays, "main", s0));
        replays.insert("main".into(), REPLAY_PASSES);
        for pass in 1..=5 {
            assert!(decide_emit(&mut last, &mut replays, "main", s0), "pass {pass} should replay");
        }
        assert!(!decide_emit(&mut last, &mut replays, "main", s0), "6th pass should stop");
    }

    #[test]
    fn idle_ms_handles_u32_wrap() {
        assert_eq!(idle_ms(500, 200), 300);
        assert_eq!(idle_ms(10, u32::MAX - 9), 20);
    }

    #[test]
    fn nook_away_and_fences_pin() {
        let src = include_str!("window_visibility.rs").replace("\r\n", "\n");
        let code = src.split("#[cfg(test)]").next().unwrap();
        assert!(code.contains("nook_away("));
        assert!(code.contains("decide_emit("));
        assert!(code.contains("should_recheck("));
        assert!(code.contains("recheck_front()"));
        let desktop_start = code.find("#[cfg(desktop)]\n            let away = {").expect("desktop fence on away block");
        let desktop_end = code[desktop_start..].find("#[cfg(not(desktop))]").unwrap() + desktop_start;
        let desktop_block = &code[desktop_start..desktop_end];
        assert!(desktop_block.contains("performance_mode::away_for"));
        assert!(desktop_block.contains("performance_mode::recheck_front"));
        let win_fn = code.find("#[cfg(windows)]\nfn idle_duration()").expect("windows fence on idle_duration");
        assert!(code[win_fn..win_fn + 600].contains("GetLastInputInfo"));

        let lib_src = include_str!("../lib.rs").replace("\r\n", "\n");
        let page_load = &lib_src[lib_src.find(".on_page_load(").unwrap()..lib_src.find(".setup(move |app|").unwrap()];
        assert!(page_load.contains("PageLoadEvent::Finished"));
        assert!(page_load.contains("services::window_visibility::forget(webview.label())"));
    }
}
