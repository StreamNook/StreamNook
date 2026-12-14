//! Notices a main-window page that stops answering, captures macOS WebKit
//! stack samples, and recovers a wedged macOS WebContent process.
//!
//! `ui_hang_watchdog` watches the native UI thread. A different freeze looks
//! the same to a viewer: the window still moves and its buttons in the title
//! bar work, but nothing inside the page answers a click, because the page's
//! JavaScript is stuck or its web process hung. The page beats every two
//! seconds (`src/utils/pageHeartbeat.ts`) and says whether the viewer could see
//! it; when a page that was on screen and focused goes quiet, this logs it,
//! and logs again when it comes back.
//!
//! On macOS, where repeated `[PageHang]` freezes have no native `[UiHang]`
//! sample of their own, declaring a hang at 10 s immediately runs
//! `/usr/bin/sample` against the main window's `com.apple.WebKit.WebContent`
//! and `com.apple.WebKit.GPU` helper processes (writing `page-hang-*.txt` next
//! to `streamnook.log` and logging Thread 0's top frames inline so even a bare
//! `streamnook.log` names the stuck frame). If the page stays silent past 20 s
//! (and sampling has finished), it terminates the hung WebContent process via
//! `-[WKWebView _killWebContentProcess]`, which fires our existing
//! `webkit_failures::content_process_terminated` hook to reload the page
//! automatically (bounded to 2 recoveries per 5 minutes).

use std::sync::Mutex;
use std::time::{Duration, Instant};

/// Silence from an on-screen page this long is a hang.
const QUIET: Duration = Duration::from_secs(10);
/// Sustained silence this long triggers automatic macOS WebContent recovery
/// once the hang sample has finished.
#[cfg_attr(not(any(target_os = "macos", windows, test)), allow(dead_code))]
const RECOVER_AFTER: Duration = Duration::from_secs(20);
/// Hard cap on waiting for `/usr/bin/sample` before proceeding with recovery,
/// so a stuck sampler can never block auto-recovery forever.
#[cfg_attr(not(any(target_os = "macos", windows, test)), allow(dead_code))]
const SAMPLE_WAIT_CAP: Duration = Duration::from_secs(30);
const CHECK: Duration = Duration::from_secs(1);

/// Cap on automatic WebContent/WebView2 recoveries within `RECOVERY_WINDOW` so a
/// broken page cannot enter an infinite reload loop.
#[cfg_attr(not(any(target_os = "macos", windows, test)), allow(dead_code))]
const MAX_RECOVERIES_IN_WINDOW: usize = 2;
#[cfg_attr(not(any(target_os = "macos", windows, test)), allow(dead_code))]
const RECOVERY_WINDOW: Duration = Duration::from_secs(5 * 60);

#[cfg(target_os = "macos")]
const MAX_SAMPLES_PER_SESSION: u32 = 3;

#[cfg(target_os = "macos")]
static SAMPLING_IN_FLIGHT: std::sync::atomic::AtomicBool =
    std::sync::atomic::AtomicBool::new(false);

#[derive(Default)]
struct State {
    /// Last beat, and whether the page was on screen and focused then.
    last: Option<(Instant, bool)>,
    /// When the current hang was declared.
    hung_since: Option<Instant>,
    /// Whether recovery was already attempted (or skipped due to budget) for
    /// the current hang episode.
    recovery_attempted: bool,
}

static STATE: Mutex<State> = Mutex::new(State {
    last: None,
    hung_since: None,
    recovery_attempted: false,
});

/// Pure sliding-window budget for automatic hung-page recoveries.
#[cfg_attr(not(any(target_os = "macos", windows, test)), allow(dead_code))]
#[derive(Default)]
struct RecoveryBudget {
    recent: Vec<Instant>,
}

#[cfg_attr(not(any(target_os = "macos", windows, test)), allow(dead_code))]
impl RecoveryBudget {
    /// Claim one recovery slot if under `MAX_RECOVERIES_IN_WINDOW` inside
    /// `RECOVERY_WINDOW`. Returns `Some(count_in_window)` when allowed.
    fn try_claim(&mut self, now: Instant) -> Option<usize> {
        self.recent
            .retain(|t| now.saturating_duration_since(*t) <= RECOVERY_WINDOW);
        if self.recent.len() >= MAX_RECOVERIES_IN_WINDOW {
            return None;
        }
        self.recent.push(now);
        Some(self.recent.len())
    }
}

/// A beat from the main window's page.
pub fn beat(focused: bool) {
    let now = Instant::now();
    let mut s = STATE.lock().unwrap_or_else(|e| e.into_inner());
    if let Some(since) = s.hung_since.take() {
        let quiet = s.last.map_or(Duration::ZERO, |(at, _)| now.duration_since(at));
        log::warn!(
            "[PageHang] main window page answered again after ~{}s of silence (declared hung {}s ago)",
            quiet.as_secs(),
            now.duration_since(since).as_secs()
        );
    }
    s.recovery_attempted = false;
    if s.last.is_none() {
        log::info!("[PageHang] main window heartbeat started");
    }
    s.last = Some((now, focused));
}

/// Whether a visible window that never sent its first heartbeat (e.g. a
/// post-update white screen or wedged boot, SN-740) has waited past
/// `RECOVER_AFTER` and should trigger a budgeted WebView2 reload.
#[cfg_attr(not(any(windows, test)), allow(dead_code))]
fn boot_hung(
    boot_silent_since: Option<Instant>,
    last: Option<(Instant, bool)>,
    now: Instant,
) -> bool {
    last.is_none()
        && boot_silent_since
            .is_some_and(|since| now.saturating_duration_since(since) >= RECOVER_AFTER)
}

/// What one check decides, pure so it can be tested.
fn is_hung(last: Option<(Instant, bool)>, now: Instant) -> bool {
    matches!(last, Some((at, true)) if now.duration_since(at) >= QUIET)
}

/// Whether a sustained hang is ready for automatic recovery, pure so it can be
/// tested. Waits until `RECOVER_AFTER` of silence AND until any in-flight
/// `/usr/bin/sample` finishes (up to `SAMPLE_WAIT_CAP`).
#[cfg_attr(not(any(target_os = "macos", windows, test)), allow(dead_code))]
fn ready_to_recover(
    last: Option<(Instant, bool)>,
    hung_since: Option<Instant>,
    recovery_attempted: bool,
    sampling_in_flight: bool,
    now: Instant,
) -> bool {
    if recovery_attempted || hung_since.is_none() {
        return false;
    }
    let Some((last_at, true)) = last else {
        return false;
    };
    let silent = now.saturating_duration_since(last_at);
    if silent < RECOVER_AFTER {
        return false;
    }
    !sampling_in_flight || silent >= SAMPLE_WAIT_CAP
}

/// Extract a compact summary (Physical footprint + Thread 0 stack frames) from
/// `/usr/bin/sample` output so `streamnook.log` carries the hung stack even
/// when only the log file is attached.
///
/// When Thread 0 is deeper than `max_frames`, keeps the thread header plus the
/// deepest `max_frames` frames (omitting the fixed `start -> XPCServiceMain ->
/// CFRunLoop` boilerplate) so the actual stuck leaf frames always appear.
#[cfg_attr(not(any(target_os = "macos", test)), allow(dead_code))]
fn summarize_sample_main_thread(sample: &str, max_frames: usize) -> Option<String> {
    let mut header: Vec<&str> = Vec::new();
    for line in sample.lines() {
        let t = line.trim();
        if t.starts_with("Physical footprint:") || t.starts_with("Physical footprint (peak):") {
            header.push(t);
        }
        if t == "Call graph:" {
            break;
        }
    }
    let mut in_graph = false;
    let mut thread_line: Option<&str> = None;
    let mut frames: Vec<&str> = Vec::new();
    for line in sample.lines() {
        let trimmed = line.trim();
        if !in_graph {
            if trimmed == "Call graph:" {
                in_graph = true;
            }
            continue;
        }
        if trimmed.is_empty() {
            if thread_line.is_some() {
                break;
            }
            continue;
        }
        // Thread headers begin with `<count> Thread_...` without a leading `+`, `!`, or `:`.
        let is_thread_header = trimmed.contains("Thread_")
            && !trimmed.starts_with('+')
            && !trimmed.starts_with('!')
            && !trimmed.starts_with(':');
        if is_thread_header {
            if thread_line.is_some() {
                break;
            }
            thread_line = Some(trimmed);
            continue;
        }
        if thread_line.is_some() {
            frames.push(trimmed);
        }
    }
    let mut out = header;
    if let Some(tl) = thread_line {
        out.push(tl);
    }
    if frames.len() > max_frames && max_frames > 0 {
        out.push("...");
        out.extend_from_slice(&frames[frames.len() - max_frames..]);
    } else {
        out.extend(frames);
    }
    if out.is_empty() {
        None
    } else {
        Some(out.join(" | "))
    }
}

#[cfg(target_os = "macos")]
fn logs_dir() -> Option<std::path::PathBuf> {
    crate::services::file_log::log_file_path()
        .ok()
        .and_then(|p| p.parent().map(|d| d.to_path_buf()))
}

#[cfg(target_os = "macos")]
fn run_sample_to_file(label: &str, pid: u32, secs: &str, out: &std::path::Path) {
    let pid_str = pid.to_string();
    let result = std::process::Command::new("/usr/bin/sample")
        .args([pid_str.as_str(), secs, "-mayDie", "-file"])
        .arg(out)
        .stdin(std::process::Stdio::null())
        .output();
    match result {
        Ok(o) if o.status.success() && out.exists() => {
            log::error!(
                "[PageHang] macOS {label} (pid {pid}) sample written to {}; attach it to the bug report",
                out.display()
            );
            if let Ok(text) = std::fs::read_to_string(out) {
                if let Some(summary) = summarize_sample_main_thread(&text, 30) {
                    log::error!("[PageHang] {label} (pid {pid}) main thread: {summary}");
                }
            }
        }
        Ok(o) => log::warn!(
            "[PageHang] sample of {label} (pid {pid}) exited with {}: {}",
            o.status,
            String::from_utf8_lossy(&o.stderr).trim()
        ),
        Err(e) => log::warn!("[PageHang] could not run /usr/bin/sample on {label} (pid {pid}): {e}"),
    }
}

#[cfg(target_os = "macos")]
fn capture_macos_hang_samples(app: crate::rt::AppHandle) {
    use std::sync::atomic::{AtomicU32, Ordering};
    use tauri::Manager;

    static CAPTURED: AtomicU32 = AtomicU32::new(0);
    let n = CAPTURED.fetch_add(1, Ordering::Relaxed) + 1;
    if n > MAX_SAMPLES_PER_SESSION {
        return;
    }
    let Some(dir) = logs_dir() else {
        log::warn!("[PageHang] no logs dir; cannot write a WebKit sample");
        return;
    };
    let Some(win) = app.get_webview_window("main") else {
        return;
    };
    let pids = crate::platform::webkit_pids::pids_for_window(&win, Duration::from_millis(1500));
    log::error!("[PageHang] macOS WebKit helper PIDs for main window: {pids:?}");
    let Some(pids) = pids else {
        return;
    };
    if pids.web_content.is_none() && pids.gpu.is_none() {
        return;
    }

    SAMPLING_IN_FLIGHT.store(true, Ordering::Release);
    let stamp = chrono::Local::now().format("%Y%m%d-%H%M%S").to_string();
    let spawn = std::thread::Builder::new()
        .name("page-hang-sampler".into())
        .spawn(move || {
            if let Some(web_pid) = pids.web_content {
                let out = dir.join(format!("page-hang-{stamp}.txt"));
                run_sample_to_file("WebContent", web_pid, "3", &out);
            }
            if let Some(gpu_pid) = pids.gpu {
                let out = dir.join(format!("page-hang-gpu-{stamp}.txt"));
                run_sample_to_file("WebKit.GPU", gpu_pid, "2", &out);
            }
            SAMPLING_IN_FLIGHT.store(false, Ordering::Release);
        });
    if spawn.is_err() {
        SAMPLING_IN_FLIGHT.store(false, Ordering::Release);
    }
}

pub fn start(app: crate::rt::AppHandle) {
    use tauri::Manager;
    if !cfg!(desktop) {
        return;
    }
    let _ = std::thread::Builder::new()
        .name("page-watchdog".into())
        .spawn(move || {
            let mut tick = Instant::now();
            #[cfg(any(target_os = "macos", windows))]
            let mut recovery_budget = RecoveryBudget::default();
            #[cfg(windows)]
            let mut boot_silent_since: Option<Instant> = None;
            loop {
                std::thread::sleep(CHECK);
                let now = Instant::now();
                let slept = now.duration_since(tick);
                tick = now;
                // Closed to the tray: the window, and its page, are gone.
                let main_win = app.get_webview_window("main");
                let mut s = STATE.lock().unwrap_or_else(|e| e.into_inner());
                if main_win.is_none() {
                    s.last = None;
                    s.hung_since = None;
                    s.recovery_attempted = false;
                    #[cfg(windows)]
                    {
                        boot_silent_since = None;
                    }
                    continue;
                }
                // This thread itself was paused (the Mac slept, App Nap): the
                // page's silence over that time means nothing. Start over.
                if slept > CHECK * 3 {
                    if let Some((_, focused)) = s.last {
                        s.last = Some((now, focused));
                    }
                    continue;
                }
                let mut declared_now = false;
                if s.hung_since.is_none() && is_hung(s.last, now) {
                    s.hung_since = Some(now);
                    s.recovery_attempted = false;
                    declared_now = true;
                    log::error!(
                        "[PageHang] main window page has not answered for {}s while on screen and focused: its JavaScript is stuck or its web process hung (the native UI thread is watched separately by [UiHang])",
                        QUIET.as_secs()
                    );
                }

                #[cfg(any(target_os = "macos", windows))]
                let should_recover = {
                    #[cfg(target_os = "macos")]
                    let sampling = SAMPLING_IN_FLIGHT.load(std::sync::atomic::Ordering::Acquire);
                    #[cfg(not(target_os = "macos"))]
                    let sampling = false;
                    if ready_to_recover(s.last, s.hung_since, s.recovery_attempted, sampling, now) {
                        s.recovery_attempted = true;
                        let silent_secs = s
                            .last
                            .map_or(RECOVER_AFTER.as_secs(), |(at, _)| {
                                now.saturating_duration_since(at).as_secs()
                            });
                        Some(silent_secs)
                    } else {
                        None
                    }
                };
                #[cfg(windows)]
                let boot_should_recover = {
                    let visible = main_win
                        .as_ref()
                        .and_then(|w| w.is_visible().ok())
                        .unwrap_or(false);
                    if s.last.is_some() || !visible {
                        boot_silent_since = None;
                        None
                    } else {
                        let since = *boot_silent_since.get_or_insert(now);
                        if boot_hung(Some(since), s.last, now) {
                            boot_silent_since = Some(now);
                            Some(now.saturating_duration_since(since).as_secs())
                        } else {
                            None
                        }
                    }
                };
                drop(s);

                #[cfg(target_os = "macos")]
                if declared_now {
                    capture_macos_hang_samples(app.clone());
                }

                #[cfg(target_os = "macos")]
                if let Some(silent_secs) = should_recover {
                    if let Some(win) = main_win {
                        match recovery_budget.try_claim(now) {
                            Some(n) => {
                                match crate::platform::webkit_pids::kill_web_content(
                                    &win,
                                    Duration::from_secs(2),
                                ) {
                                    Ok(pid) => {
                                        log::error!(
                                            "[PageHang] main window page stayed silent for ~{silent_secs}s; terminated hung WebKit WebContent (pid {pid:?}) so the page reloads ({n}/{MAX_RECOVERIES_IN_WINDOW} in {} min)",
                                            RECOVERY_WINDOW.as_secs() / 60
                                        );
                                        // Wait for the reloaded page to establish a fresh
                                        // heartbeat before declaring another hang.
                                        let mut s = STATE.lock().unwrap_or_else(|e| e.into_inner());
                                        s.last = None;
                                        s.hung_since = None;
                                        s.recovery_attempted = false;
                                    }
                                    Err(e) => {
                                        log::warn!("[PageHang] could not terminate hung WebContent: {e}");
                                    }
                                }
                            }
                            None => {
                                log::error!(
                                    "[PageHang] automatic WebContent reload limit reached ({MAX_RECOVERIES_IN_WINDOW} in {} min); leaving the page as-is",
                                    RECOVERY_WINDOW.as_secs() / 60
                                );
                            }
                        }
                    }
                }

                #[cfg(windows)]
                if let Some(silent_secs) = should_recover.or(boot_should_recover) {
                    if let Some(win) = main_win {
                        let is_boot = should_recover.is_none();
                        match recovery_budget.try_claim(now) {
                            Some(n) => {
                                let dispatched = win.with_webview(move |platform_webview| unsafe {
                                    match platform_webview.controller().CoreWebView2() {
                                        Ok(core) => {
                                            if let Err(e) = core.Reload() {
                                                log::warn!("[PageHang] WebView2 CoreWebView2.Reload failed: {e}");
                                            }
                                        }
                                        Err(e) => log::warn!("[PageHang] WebView2 CoreWebView2 unavailable for reload: {e}"),
                                    }
                                });
                                match dispatched {
                                    Ok(()) => {
                                        let kind = if is_boot { "never booted (white screen)" } else { "stayed silent" };
                                        log::error!(
                                            "[PageHang] main window page {kind} for ~{silent_secs}s; dispatched WebView2 Reload ({n}/{MAX_RECOVERIES_IN_WINDOW} in {} min)",
                                            RECOVERY_WINDOW.as_secs() / 60
                                        );
                                        let mut s = STATE.lock().unwrap_or_else(|e| e.into_inner());
                                        s.last = None;
                                        s.hung_since = None;
                                        s.recovery_attempted = false;
                                    }
                                    Err(e) => {
                                        log::warn!("[PageHang] could not dispatch WebView2 reload: {e}");
                                    }
                                }
                            }
                            None => {
                                log::error!(
                                    "[PageHang] automatic WebView2 reload limit reached ({MAX_RECOVERIES_IN_WINDOW} in {} min); leaving the page as-is",
                                    RECOVERY_WINDOW.as_secs() / 60
                                );
                            }
                        }
                    }
                }
                let _ = declared_now;
            }
        });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_an_on_screen_page_can_hang() {
        let t = Instant::now();
        let later = t + QUIET + Duration::from_millis(1);
        assert!(is_hung(Some((t, true)), later));
        assert!(!is_hung(Some((t, false)), later), "a page behind other windows is throttled, not hung");
        assert!(!is_hung(Some((t, true)), t + Duration::from_secs(3)));
        assert!(!is_hung(None, later), "no page yet");
    }

    #[test]
    fn boot_hang_fires_when_visible_window_never_beats() {
        let t0 = Instant::now();
        assert!(!boot_hung(None, None, t0 + RECOVER_AFTER));
        assert!(!boot_hung(Some(t0), None, t0 + Duration::from_secs(19)));
        assert!(boot_hung(Some(t0), None, t0 + RECOVER_AFTER));
        assert!(!boot_hung(Some(t0), Some((t0, true)), t0 + RECOVER_AFTER));
    }

    #[test]
    fn recovery_waits_for_threshold_sample_and_budget() {
        let t0 = Instant::now();
        let declared = t0 + QUIET;
        // Before RECOVER_AFTER: never recover.
        assert!(!ready_to_recover(Some((t0, true)), Some(declared), false, false, t0 + Duration::from_secs(19)));
        // At RECOVER_AFTER while sampling is still running: hold off.
        assert!(!ready_to_recover(Some((t0, true)), Some(declared), false, true, t0 + RECOVER_AFTER));
        // Once sampling finishes: recover.
        assert!(ready_to_recover(Some((t0, true)), Some(declared), false, false, t0 + RECOVER_AFTER));
        // If sampling hangs past SAMPLE_WAIT_CAP: recover anyway.
        assert!(ready_to_recover(Some((t0, true)), Some(declared), false, true, t0 + SAMPLE_WAIT_CAP));
        // Already attempted this episode: do not repeat.
        assert!(!ready_to_recover(Some((t0, true)), Some(declared), true, false, t0 + SAMPLE_WAIT_CAP));

        let mut budget = RecoveryBudget::default();
        assert_eq!(budget.try_claim(t0), Some(1));
        assert_eq!(budget.try_claim(t0 + Duration::from_secs(30)), Some(2));
        assert_eq!(budget.try_claim(t0 + Duration::from_secs(60)), None);
        assert_eq!(
            budget.try_claim(t0 + RECOVERY_WINDOW + Duration::from_secs(1)),
            Some(2),
            "oldest slot expired, second still in window"
        );
    }

    #[test]
    fn summarize_sample_extracts_footprint_and_thread_zero() {
        let sample = "\
Analysis of sampling com.apple.WebKit.WebContent (pid 13274) every 1 millisecond
Physical footprint:         248.4M
Physical footprint (peak):  312.0M

Call graph:
    793 Thread_6828724   DispatchQueue_1: com.apple.main-thread  (serial)
    + 793 start  (in dyld) + 6652  [0x19555cd7c]
    +   793 WebKit::XPCServiceMain(int, char const**)  (in WebKit) + 48
    +     793 JSC::Interpreter::executeProgram  (in JavaScriptCore) + 120
    793 Thread_6828729
    + 793 start_wqthread  (in libsystem_pthread.dylib) + 0
";
        let summary = summarize_sample_main_thread(sample, 10).expect("summary");
        assert!(summary.contains("Physical footprint:         248.4M"));
        assert!(summary.contains("Thread_6828724"));
        assert!(summary.contains("JSC::Interpreter::executeProgram"));
        assert!(!summary.contains("Thread_6828729"), "must stop after Thread 0");

        // When deeper than max_frames, keeps the deepest leaf frames.
        let tail = summarize_sample_main_thread(sample, 2).expect("tail summary");
        assert!(tail.contains("..."));
        assert!(tail.contains("JSC::Interpreter::executeProgram"));
        assert!(!tail.contains("start  (in dyld)"));
    }
}
