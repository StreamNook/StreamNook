//! The app's own windows are built with Apple's Writing Tools off.
//!
//! macOS 27 floats a "Write with Siri" button beside the caret of a focused
//! text field. In the chat box it sits over the box's own buttons (the emote
//! button), so they cannot be clicked. WebKit hides it only when the webview's
//! configuration says `writingToolsBehavior = None` (WebViewImpl.mm,
//! `shouldSendSelectionUpdatesForWritingToolsAffordance`); no HTML attribute
//! reaches it, and a WKWebView copies its configuration when it is created.
//! So every app window gets that configuration at build time, and the
//! configuration can only be made on the main thread.
//!
//! Elsewhere there are no Writing Tools: both functions just build the window.

use crate::rt::{AppHandle, WebviewWindow, WebviewWindowBuilder};

/// `builder` with Writing Tools off on macOS 15 and later (the setter does not
/// exist before), unchanged elsewhere. Must run on the main thread on macOS:
/// off it, the window keeps the default configuration and a warning is logged.
pub(crate) fn without_writing_tools<'a>(
    builder: WebviewWindowBuilder<'a, AppHandle>,
) -> WebviewWindowBuilder<'a, AppHandle> {
    #[cfg(target_os = "macos")]
    {
        use objc2::{msg_send, sel};
        // NSWritingToolsBehaviorNone.
        const WRITING_TOOLS_NONE: isize = -1;
        let Some(mtm) = objc2::MainThreadMarker::new() else {
            log::warn!("[WritingTools] window built off the main thread; Writing Tools stay on");
            return builder;
        };
        let config = unsafe { objc2_web_kit::WKWebViewConfiguration::new(mtm) };
        let supported: bool = unsafe { msg_send![&*config, respondsToSelector: sel!(setWritingToolsBehavior:)] };
        if !supported {
            return builder;
        }
        let _: () = unsafe { msg_send![&*config, setWritingToolsBehavior: WRITING_TOOLS_NONE] };
        builder.with_webview_configuration(config)
    }
    #[cfg(not(target_os = "macos"))]
    builder
}

/// Builds a window with `build`, on the main thread on macOS so
/// `without_writing_tools` can make its configuration there. For the async
/// commands that open popouts, which run on a worker thread.
pub(crate) async fn build_on_main<F>(app: &AppHandle, build: F) -> Result<WebviewWindow, String>
where
    F: FnOnce(&AppHandle) -> tauri::Result<WebviewWindow> + Send + 'static,
{
    #[cfg(target_os = "macos")]
    {
        let (tx, rx) = tokio::sync::oneshot::channel();
        let handle = app.clone();
        app.run_on_main_thread(move || {
            let _ = tx.send(build(&handle));
        })
        .map_err(|e| e.to_string())?;
        rx.await
            .map_err(|_| "the window was never built".to_string())?
            .map_err(|e| e.to_string())
    }
    #[cfg(not(target_os = "macos"))]
    build(app).map_err(|e| e.to_string())
}
