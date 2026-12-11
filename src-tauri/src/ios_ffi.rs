//! The iPhone app's way into the core, through UniFFI.
//!
//! The Swift app is the shell on iOS. It starts the core once with an event
//! sink and its sandbox directories, then calls commands by name with JSON
//! arguments: the same names and argument objects the desktop frontend sends
//! through Tauri's `invoke`, dispatched by the `generate_handler!` list in
//! `run()`. Everything the core emits arrives at [`HostSink::event`].
//! `tauri` here is sn-tauri-headless (see the crate root).

use log::{debug, info, warn};
use std::sync::{Arc, OnceLock};

/// Implemented in Swift: where the core's events and shell requests go.
#[uniffi::export(foreign)]
pub trait HostSink: Send + Sync {
    /// An event the core emitted. `target` is the window label an `emit_to`
    /// named, or `None` for a broadcast.
    fn event(&self, name: String, payload_json: String, target: Option<String>);
    /// Something only the shell can do (`exit`, `restart`, ...).
    fn host_request(&self, kind: String, payload_json: String);
}

/// The app's sandbox directories as file system paths.
#[derive(uniffi::Record)]
pub struct HostDirs {
    pub data: String,
    pub cache: String,
    pub logs: String,
}

#[derive(Debug, uniffi::Error)]
pub enum CoreError {
    /// A command failed; `json` is its error value, as the desktop frontend
    /// would receive it from a rejected `invoke`.
    Command { json: String },
    /// The core could not start.
    Start { message: String },
}

impl std::fmt::Display for CoreError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            CoreError::Command { json } => write!(f, "command failed: {json}"),
            CoreError::Start { message } => write!(f, "core did not start: {message}"),
        }
    }
}

impl std::error::Error for CoreError {}

struct SinkBridge(Arc<dyn HostSink>);

impl sn_tauri_headless::HostSink for SinkBridge {
    fn event(&self, name: &str, payload_json: String, target: Option<String>) {
        self.0.event(name.to_string(), payload_json, target);
    }

    fn host_request(&self, kind: &str, payload_json: String) {
        self.0.host_request(kind.to_string(), payload_json);
    }
}

/// What the shell hands over at start for later use: the Keychain-held key
/// for the token vault and the codecs the phone decodes in hardware.
struct Launch {
    vault_key: Vec<u8>,
    codecs: Vec<String>,
}

static LAUNCH: OnceLock<Launch> = OnceLock::new();

/// The token vault key the shell keeps in the Keychain, when it passed a
/// 256-bit one.
pub(crate) fn vault_key() -> Option<[u8; 32]> {
    LAUNCH.get().and_then(|l| <[u8; 32]>::try_from(l.vault_key.as_slice()).ok())
}

/// The codecs the shell reported the phone decodes in hardware.
pub(crate) fn launch_codecs() -> Vec<String> {
    LAUNCH.get().map(|l| l.codecs.clone()).unwrap_or_default()
}

/// Starts the core: installs the sink and directories, then runs the same
/// `run()` the desktop and Android apps run, which returns once setup is done.
#[uniffi::export]
pub fn start(
    sink: Arc<dyn HostSink>,
    dirs: HostDirs,
    version: String,
    vault_key: Vec<u8>,
    codecs: Vec<String>,
) -> Result<(), CoreError> {
    let dirs = sn_tauri_headless::HostDirs {
        data: dirs.data.into(),
        cache: dirs.cache.into(),
        logs: dirs.logs.into(),
    };
    for dir in [&dirs.data, &dirs.cache, &dirs.logs] {
        if let Err(e) = std::fs::create_dir_all(dir) {
            return Err(CoreError::Start {
                message: format!("cannot create {}: {e}", dir.display()),
            });
        }
    }
    if !sn_tauri_headless::host_install(Arc::new(SinkBridge(sink)), dirs, version) {
        return Err(CoreError::Start {
            message: "the core is already running".to_string(),
        });
    }
    let _ = LAUNCH.set(Launch { vault_key, codecs });
    // The shell draws chat natively, so rows carry the worked-out view.
    crate::services::chat_row_view::set_enabled(true);
    std::panic::catch_unwind(crate::run).map_err(|panic| CoreError::Start {
        message: panic
            .downcast_ref::<&str>()
            .map(|s| s.to_string())
            .or_else(|| panic.downcast_ref::<String>().cloned())
            .unwrap_or_else(|| "run() panicked".to_string()),
    })
}

/// Runs a command by name. `args_json` is the arguments object (`{}` or empty
/// for none); the result is the command's return value as JSON.
#[uniffi::export]
pub async fn invoke(cmd: String, args_json: String) -> Result<String, CoreError> {
    let call = sn_tauri_headless::host_dispatch(&cmd, &args_json);
    match sn_tauri_headless::async_runtime::spawn(call).await {
        Ok(Ok(json)) => Ok(json),
        Ok(Err(json)) => Err(CoreError::Command { json }),
        Err(e) => Err(CoreError::Command {
            json: serde_json::Value::String(e.to_string()).to_string(),
        }),
    }
}

/// Hands over the cookies the shell's sign-in web view holds for `origin`: a
/// JSON list of `{name, value, domain, path, expires, secure, httpOnly}`,
/// the whole of that origin's cookies each time (see `platform::shell_cookies`).
#[uniffi::export]
pub fn set_web_cookies(origin: String, cookies_json: String) {
    match crate::platform::shell_cookies::replace(&origin, &cookies_json) {
        Ok(held) => debug!("[iOS] {origin}: {held} web cookie(s) held"),
        Err(e) => warn!("[iOS] {origin}: web cookies not taken: {e}"),
    }
}

/// One badge as the iPhone row layout knows it, for `badge_fold_plan`.
#[derive(uniffi::Record)]
pub struct BadgeFoldInput {
    pub provider: String,
    pub role: bool,
}

#[derive(uniffi::Record)]
pub struct BadgeFoldPlan {
    pub shown: Vec<u32>,
    pub hidden: Vec<u32>,
    /// The chip's rarity, 0 plain to 4 legendary, from every add-on worn.
    pub tier: u32,
}

/// The chat-row badge fold (`services::badge_fold`) for the iPhone layout:
/// `badges` in chat order, `limit` the "Badges before +N" setting as stored
/// (`chat_design.badge_fold_limit`; nil reads as the default).
#[uniffi::export]
pub fn badge_fold_plan(badges: Vec<BadgeFoldInput>, limit: Option<f64>) -> BadgeFoldPlan {
    let pairs: Vec<(&str, bool)> = badges.iter().map(|b| (b.provider.as_str(), b.role)).collect();
    let fold = crate::services::badge_fold::fold_plan(&pairs, limit);
    BadgeFoldPlan {
        shown: fold.shown.into_iter().map(|i| i as u32).collect(),
        hidden: fold.hidden.into_iter().map(|i| i as u32).collect(),
        tier: u32::from(fold.tier),
    }
}

/// The widget dock's layout (`services::watch_dock`), asked synchronously in the iPhone's
/// layout pass so a split drag or a window resize never waits on the bridge: a
/// `DockRequest` as JSON in, the `DockLayout` as JSON out.
#[uniffi::export]
pub fn watch_dock_plan(request_json: String) -> String {
    crate::services::watch_dock::layout_json(&request_json)
}

/// The dock's Moderation card slots (`services::mod_snapshot`), asked synchronously so a slot
/// never waits on the bridge to settle or advance: a `ModInput` as JSON in, the `ModCard` out.
#[uniffi::export]
pub fn mod_card_plan(input_json: String) -> String {
    crate::services::mod_snapshot::next_json(&input_json)
}

/// Reply-thread graph & live-merge plan (`services::reply_thread`), called synchronously over
/// compact message descriptors so the iPhone and Rust share one canonical rule set.
#[uniffi::export]
pub fn reply_thread_plan(request_json: String) -> String {
    crate::services::reply_thread::plan_json(&request_json)
}

/// Resolves the thread root ID for a message when another row in `messages_json` replies to it.
#[uniffi::export]
pub fn reply_thread_root(messages_json: String, message_id: String) -> Option<String> {
    crate::services::reply_thread::root_json(&messages_json, &message_id)
}

/// Hands iOS `Locale.preferredLanguages` to the core's i18n service before boot so
/// `Follow device language` resolves against iOS Language & Region settings.
#[uniffi::export]
pub fn i18n_set_device_locales(locales: Vec<String>) {
    crate::services::i18n::set_device_locales(locales);
}

/// Synchronously translates a Fluent message ID using the active locale (falling back to
/// `en-US`), or returns `None` when the key does not exist in the catalog.
#[uniffi::export]
pub fn i18n_try_translate(key: String) -> Option<String> {
    crate::services::i18n::try_t(&key)
}

/// Synchronously translates a Fluent message ID with a JSON object of named arguments
/// (`{"query": "..."}`), or returns `None` when the key does not exist in the catalog.
#[uniffi::export]
pub fn i18n_try_translate_args(key: String, args_json: String) -> Option<String> {
    crate::services::i18n::try_t_args_json(&key, &args_json)
}

/// The app's lifecycle as the shell sees it: `active`, `inactive`, `foreground`,
/// `background`, `terminating` or `memory_warning`.
#[uniffi::export]
pub fn lifecycle(state: String) {
    match state.as_str() {
        // The scene phase, ordered and synchronous on the phone's main thread (SN-284): these two
        // are the ONLY senders of `set_app_interactive` on the iPhone. `inactive` is also sent
        // for `.background`, before "background" below, so the pins' clocks stop first.
        "active" => crate::services::whisper_claims::set_app_interactive(true),
        "inactive" => crate::services::whisper_claims::set_app_interactive(false),
        "background" => {
            info!("[iOS] moved to the background; flushing stores");
            // Also flushes the debounced stores.
            crate::services::app_presence::set_foreground(false);
            // iOS keeps the process briefly after backgrounding, long enough
            // for these sends to start; nothing waits on them here.
            let _ = crate::services::member_stats::flush_on_exit();
            let _ = crate::services::watch_minutes::flush_on_exit();
        }
        "terminating" => {
            info!("[iOS] terminating");
            sn_tauri_headless::host_run_event(sn_tauri_headless::RunEvent::Exit);
        }
        "foreground" => {
            info!("[iOS] back in the foreground");
            crate::services::app_presence::set_foreground(true);
            sn_tauri_headless::async_runtime::spawn(foregrounded());
            // A change made just before the app went away may still be owed.
            sn_tauri_headless::async_runtime::spawn(crate::services::push_alerts::server::wake());
            // A grant (or revocation) may have landed while suspended, with the
            // realtime socket down: re-read the StreamNook registries.
            sn_tauri_headless::async_runtime::spawn(crate::services::cosmetics_registry::refresh());
        }
        "memory_warning" => {
            info!("[iOS] memory warning; dropping the in-memory caches");
            sn_tauri_headless::async_runtime::spawn(purge_memory_caches());
        }
        other => warn!("[iOS] unknown lifecycle state {other}"),
    }
}

/// What the core found on the way back to the foreground, emitted as
/// `app-foregrounded`: whether the relay's listener had to be re-bound (same
/// port, same player URL), and the chat bridge's port and whether it answers,
/// so the shell reconnects its chat socket there.
#[derive(Clone, serde::Serialize)]
struct Foregrounded {
    relay_rebound: bool,
    chat_port: Option<u16>,
    chat_alive: bool,
}

/// iOS may reclaim a suspended app's listening sockets. Re-bind the relay if
/// its listener died, and bring the chat bridge back if its task ended or its
/// listener stopped answering.
async fn foregrounded() {
    use tauri::Emitter;

    let relay_rebound = match crate::services::stream_server::StreamServer::rebind_if_dead().await {
        Ok(rebound) => rebound,
        Err(e) => {
            warn!("[iOS] relay re-bind failed: {e}");
            false
        }
    };
    let mut chat_port = crate::services::irc_service::IrcService::ensure_local_ws_bridge().await.ok();
    let mut chat_alive = match chat_port {
        Some(port) => loopback_answers(port).await,
        None => false,
    };
    if chat_port.is_some() && !chat_alive {
        warn!("[iOS] the chat bridge's listener does not answer after the resume; re-binding it");
        match crate::services::irc_service::IrcService::rebind_local_ws_bridge().await {
            Ok(port) => {
                chat_alive = loopback_answers(port).await;
                chat_port = Some(port);
            }
            Err(e) => warn!("[iOS] chat bridge re-bind failed: {e}"),
        }
    }
    info!("[iOS] foreground: relay re-bound {relay_rebound}, chat port {chat_port:?} answers {chat_alive}");
    if let Some(app) = crate::services::providers::app_handle() {
        let _ = app.emit("app-foregrounded", Foregrounded { relay_rebound, chat_port, chat_alive });
    }
}

async fn loopback_answers(port: u16) -> bool {
    tokio::time::timeout(
        std::time::Duration::from_millis(500),
        tokio::net::TcpStream::connect(("127.0.0.1", port)),
    )
    .await
    .map(|r| r.is_ok())
    .unwrap_or(false)
}

/// The in-memory caches that refill on their own: channel emote sets, badge
/// and profile caches, 7TV cosmetics and pictures, BTTV Pro badges and emoji
/// images. Live chat state (the joined channels' emotes, personal emotes) is
/// kept, so nothing on screen loses what it shows.
async fn purge_memory_caches() {
    use tauri::Manager;

    if let Some(app) = crate::services::providers::app_handle() {
        if let Some(emotes) = app.try_state::<crate::commands::emotes::EmoteServiceState>() {
            emotes.0.read().await.clear_cache().await;
        }
    }
    if let Err(e) = crate::commands::badge_service::clear_badge_cache_unified().await {
        debug!("[iOS] badge caches not cleared: {e}");
    }
    let _ = crate::commands::profile_cache::clear_profile_cache().await;
    crate::services::seventv_cosmetics_resolver::clear();
    crate::services::seventv_cosmetics_resolver::clear_pictures();
    crate::services::bttv_pro_service::clear_cache().await;
    crate::commands::app::clear_emoji_cache();
    crate::services::chat_translate::clear_cache();
    info!("[iOS] in-memory caches dropped");
}

/// Asks the shell to open a web link outside the app (`host_request` kind
/// `open_url`, payload `{url}`). Only http and https links are sent.
pub(crate) fn open_url(url: &str) -> Result<(), String> {
    let parsed = url::Url::parse(url).map_err(|e| format!("not a link: {e}"))?;
    if !matches!(parsed.scheme(), "http" | "https") {
        return Err(format!("{} links are not opened", parsed.scheme()));
    }
    sn_tauri_headless::host_request("open_url", &serde_json::json!({ "url": url }));
    Ok(())
}

/// Asks the shell to put text on the clipboard (`host_request` kind
/// `copy_text`, payload `{text}`).
pub(crate) fn copy_text(text: &str) {
    sn_tauri_headless::host_request("copy_text", &serde_json::json!({ "text": text }));
}

/// Asks the shell to offer a file in the share sheet, where Save to Files is
/// one of the choices (`host_request` kind `share`, payload
/// `{path, mime, name}`). The file stays where it is until the next share
/// replaces it.
pub(crate) fn share_file(path: &std::path::Path, mime: &str, name: &str) {
    sn_tauri_headless::host_request(
        "share",
        &serde_json::json!({ "path": path.to_string_lossy(), "mime": mime, "name": name }),
    );
}

/// The error a feature the iPhone app does not offer yet answers with.
pub(crate) fn not_wired(what: &str) -> String {
    warn!("[iOS] {what} is not wired to the iPhone app yet");
    format!("{what} is not available on iPhone yet")
}
