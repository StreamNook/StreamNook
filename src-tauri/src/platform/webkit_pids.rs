//! macOS WebKit out-of-process helper PIDs and hung-process recovery.
//!
//! On macOS, a `WKWebView` runs its page, GPU compositor/decoder, and network
//! stack in separate `launchd`-spawned XPC services (`PPID = 1`, not children
//! of the app process). Walking the process tree from our own PID therefore
//! never sees them, and scanning all `com.apple.WebKit.*` processes on the
//! system would sweep in Safari and every other app's webviews.
//!
//! WebKit exposes each view's own helper PIDs through private selectors on
//! `WKWebView` (`_webProcessIdentifier`, `_gpuProcessIdentifier`,
//! `_networkProcessIdentifier`) and lets the host terminate a wedged content
//! process with `_killWebContentProcess`, which immediately fires
//! `webViewWebContentProcessDidTerminate:` so `webkit_failures` reloads the
//! page. Verified live on macOS 27.2.1 (arm64).
//!
//! Every private selector is guarded with `respondsToSelector:` so a future
//! macOS release that renames or drops one degrades cleanly to `None` / `false`
//! instead of raising an Objective-C exception.

use std::time::Duration;

/// Helper process PIDs owned by one `WKWebView` on macOS.
#[derive(Debug, Default, Clone, Copy, PartialEq, Eq)]
pub struct WebKitPids {
    pub web_content: Option<u32>,
    pub gpu: Option<u32>,
    pub networking: Option<u32>,
}

/// Read the `WKWebView` helper PIDs for `win`, waiting at most `timeout` for
/// the main thread to answer. Returns `None` off macOS or if the main thread
/// does not answer in time (e.g. a concurrent native UI hang).
#[cfg(target_os = "macos")]
pub fn pids_for_window(win: &crate::rt::WebviewWindow, timeout: Duration) -> Option<WebKitPids> {
    use objc2::{msg_send, sel};
    use objc2_web_kit::WKWebView;
    use std::sync::mpsc;

    let (tx, rx) = mpsc::channel();
    win.with_webview(move |platform_webview| {
        // SAFETY: Tauri runs this closure on the main thread with a live
        // WKWebView, as in `platform::cookies` and `platform::webview_url`.
        let pids = unsafe {
            let wk: &WKWebView = &*(platform_webview.inner() as *const WKWebView);
            let has_web: bool = msg_send![wk, respondsToSelector: sel!(_webProcessIdentifier)];
            let web_content = if has_web {
                let pid: i32 = msg_send![wk, _webProcessIdentifier];
                (pid > 0).then_some(pid as u32)
            } else {
                None
            };
            let has_gpu: bool = msg_send![wk, respondsToSelector: sel!(_gpuProcessIdentifier)];
            let gpu = if has_gpu {
                let pid: i32 = msg_send![wk, _gpuProcessIdentifier];
                (pid > 0).then_some(pid as u32)
            } else {
                None
            };
            let has_net: bool = msg_send![wk, respondsToSelector: sel!(_networkProcessIdentifier)];
            let networking = if has_net {
                let pid: i32 = msg_send![wk, _networkProcessIdentifier];
                (pid > 0).then_some(pid as u32)
            } else {
                None
            };
            WebKitPids { web_content, gpu, networking }
        };
        let _ = tx.send(pids);
    })
    .ok()?;
    rx.recv_timeout(timeout).ok()
}

#[cfg(not(target_os = "macos"))]
pub fn pids_for_window(_win: &crate::rt::WebviewWindow, _timeout: Duration) -> Option<WebKitPids> {
    None
}

/// Terminate `win`'s hung `com.apple.WebKit.WebContent` process on macOS so
/// WebKit triggers `webViewWebContentProcessDidTerminate:` and our reload hook
/// recovers the page.
///
/// Prefers `-[WKWebView _killWebContentProcess]`, falling back to `SIGKILL` on
/// `_webProcessIdentifier` only if that selector is absent. Returns `Ok(Some(pid))`
/// when termination was triggered (with the PID if known), `Ok(None)` off macOS
/// or when no WebContent process was attached, and `Err` if dispatch failed or
/// timed out.
#[cfg(target_os = "macos")]
pub fn kill_web_content(
    win: &crate::rt::WebviewWindow,
    timeout: Duration,
) -> Result<Option<u32>, String> {
    use objc2::{msg_send, sel};
    use objc2_web_kit::WKWebView;
    use std::sync::mpsc;

    let (tx, rx) = mpsc::channel::<Result<Option<u32>, String>>();
    win.with_webview(move |platform_webview| {
        // SAFETY: Tauri runs this closure on the main thread with a live WKWebView.
        let outcome = unsafe {
            let wk: &WKWebView = &*(platform_webview.inner() as *const WKWebView);
            let has_web: bool = msg_send![wk, respondsToSelector: sel!(_webProcessIdentifier)];
            let pid = if has_web {
                let raw: i32 = msg_send![wk, _webProcessIdentifier];
                (raw > 0).then_some(raw as u32)
            } else {
                None
            };
            let can_kill_spi: bool =
                msg_send![wk, respondsToSelector: sel!(_killWebContentProcess)];
            if can_kill_spi {
                let _: () = msg_send![wk, _killWebContentProcess];
                Ok(pid)
            } else if let Some(p) = pid {
                // `libc` is not a macOS dependency in Cargo.toml; declare POSIX
                // `kill` directly from libSystem (`SIGKILL == 9` on Darwin).
                extern "C" {
                    fn kill(pid: i32, sig: i32) -> i32;
                }
                const SIGKILL: i32 = 9;
                let rc = kill(p as i32, SIGKILL);
                if rc == 0 {
                    Ok(Some(p))
                } else {
                    Err(format!(
                        "SIGKILL on WebContent pid {p} failed: {}",
                        std::io::Error::last_os_error()
                    ))
                }
            } else {
                Ok(None)
            }
        };
        let _ = tx.send(outcome);
    })
    .map_err(|e| format!("could not dispatch WebContent kill to main thread: {e}"))?;
    rx.recv_timeout(timeout)
        .map_err(|_| "main thread did not answer WebContent kill in time".to_string())?
}

#[cfg(not(target_os = "macos"))]
pub fn kill_web_content(
    _win: &crate::rt::WebviewWindow,
    _timeout: Duration,
) -> Result<Option<u32>, String> {
    Ok(None)
}
