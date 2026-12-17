//! Plugin process supervision: spawn, handshake, request routing, health
//! pings, graceful shutdown, and crash restarts with backoff.
//! Lifecycle rules are frozen in docs/plugins/PROTOCOL.md section 2.

use anyhow::{anyhow, Result};
use log::{debug, error, warn};
use serde_json::{json, Value};
use std::collections::HashMap;
use std::path::Path;
use std::process::Stdio;
use std::sync::atomic::{AtomicBool, AtomicU32, AtomicU64, Ordering};
use std::sync::Arc;
use std::time::{Duration, Instant};
use tauri::Emitter;
use tokio::io::{AsyncWrite, BufReader};
use tokio::process::{ChildStdin};
use tokio::sync::{mpsc, oneshot, Mutex as TokioMutex, Notify};
use tokio::time::timeout;

use super::queue::command_queue;
use super::registry::{InstalledPlugin, OffReason, Power};
use super::transport::{read_frame, write_frame, ReaderStalled};
use super::{HostInner, RunningHandle};

struct SupervisionEntry {
    generation: u64,
    stop: Arc<AtomicBool>,
    wake: Arc<Notify>,
}

/// Which plugins have a live supervisor task, whether its process is up or it
/// is asleep in crash backoff. At most one per plugin.
#[derive(Default)]
pub struct Supervisors {
    entries: std::sync::Mutex<HashMap<String, SupervisionEntry>>,
    next_generation: AtomicU64,
}

impl Supervisors {
    fn book(&self) -> std::sync::MutexGuard<'_, HashMap<String, SupervisionEntry>> {
        self.entries.lock().unwrap_or_else(|e| e.into_inner())
    }

    /// Takes the plugin's supervision slot, or `None` when a supervisor
    /// already holds it (it will read the current record when it next loops).
    pub fn claim(self: &Arc<Self>, plugin_id: &str) -> Option<SupervisorGuard> {
        let mut book = self.book();
        if book.contains_key(plugin_id) {
            return None;
        }
        let generation = self.next_generation.fetch_add(1, Ordering::SeqCst) + 1;
        let stop = Arc::new(AtomicBool::new(false));
        let wake = Arc::new(Notify::new());
        book.insert(
            plugin_id.to_string(),
            SupervisionEntry { generation, stop: stop.clone(), wake: wake.clone() },
        );
        Some(SupervisorGuard {
            book: self.clone(),
            plugin_id: plugin_id.to_string(),
            generation,
            stop,
            wake,
        })
    }

    pub fn is_supervised(&self, plugin_id: &str) -> bool {
        self.book().contains_key(plugin_id)
    }

    /// Asks the plugin's supervisor to end at its next chance, waking it from
    /// a backoff sleep.
    pub fn request_stop(&self, plugin_id: &str) {
        if let Some(entry) = self.book().get(plugin_id) {
            entry.stop.store(true, Ordering::SeqCst);
            entry.wake.notify_one();
        }
    }
}

/// Holds one plugin's supervision slot; every way the supervisor task ends
/// frees it.
pub struct SupervisorGuard {
    book: Arc<Supervisors>,
    plugin_id: String,
    generation: u64,
    stop: Arc<AtomicBool>,
    wake: Arc<Notify>,
}

impl SupervisorGuard {
    pub fn generation(&self) -> u64 {
        self.generation
    }

    fn stop_requested(&self) -> bool {
        self.stop.load(Ordering::SeqCst)
    }

    async fn sleep_unless_stopped(&self, delay: Duration) {
        if self.stop_requested() {
            return;
        }
        tokio::select! {
            _ = tokio::time::sleep(delay) => {}
            _ = self.wake.notified() => {}
        }
    }
}

impl Drop for SupervisorGuard {
    fn drop(&mut self) {
        let mut book = self.book.book();
        if book.get(&self.plugin_id).is_some_and(|e| e.generation == self.generation) {
            book.remove(&self.plugin_id);
        }
    }
}

/// Removes the plugin's running handle only when this supervisor's own run
/// registered it, so a late exit never drops a newer registration.
pub(crate) fn remove_if_owned(
    running: &mut HashMap<String, RunningHandle>,
    plugin_id: &str,
    generation: u64,
) -> bool {
    if running.get(plugin_id).is_some_and(|h| h.generation == generation) {
        running.remove(plugin_id);
        return true;
    }
    false
}

/// Commands the host sends a running plugin's supervisor.
pub enum SupCmd {
    /// Forward an event notification (already filtered by hooks).
    Event { method: String, params: Value },
    /// Send a request to the plugin and return its response (used to invoke a
    /// hooked action the plugin handles). The reply carries the plugin's
    /// result, or an error string.
    Request {
        method: String,
        params: Value,
        reply: oneshot::Sender<std::result::Result<Value, String>>,
    },
    /// Graceful shutdown (disable, uninstall, or app exit).
    Shutdown,
}

/// JSON-RPC error shape for plugin-facing failures (PROTOCOL.md section 5).
pub struct RpcErr {
    pub code: i64,
    pub message: String,
    pub name: &'static str,
    pub retry_after_ms: Option<u64>,
}

impl RpcErr {
    pub fn to_value(&self) -> Value {
        json!({
            "code": self.code,
            "message": self.message,
            "data": { "name": self.name, "retry_after_ms": self.retry_after_ms }
        })
    }
    pub fn capability_denied(detail: &str) -> Self {
        Self { code: -32000, message: format!("capability denied: {detail}"), name: "capability_denied", retry_after_ms: None }
    }
    pub fn consent_denied() -> Self {
        Self { code: -32001, message: "the user declined or revoked consent".into(), name: "consent_denied", retry_after_ms: None }
    }
    pub fn unknown_stream(id: &str) -> Self {
        Self { code: -32002, message: format!("no active relay session for stream '{id}'"), name: "unknown_stream", retry_after_ms: None }
    }
    pub fn rate_limited(retry_after_ms: u64) -> Self {
        Self { code: -32003, message: "rate limited".into(), name: "rate_limited", retry_after_ms: Some(retry_after_ms) }
    }
    pub fn credential_unavailable(detail: &str) -> Self {
        Self { code: -32005, message: format!("credential unavailable: {detail}"), name: "credential_unavailable", retry_after_ms: None }
    }
    pub fn invalid_params(detail: &str) -> Self {
        Self { code: -32602, message: format!("invalid params: {detail}"), name: "invalid_params", retry_after_ms: None }
    }
    pub fn method_not_found(method: &str) -> Self {
        Self { code: -32601, message: format!("method not found: {method}"), name: "method_not_found", retry_after_ms: None }
    }
    pub fn internal(detail: &str) -> Self {
        Self { code: -32603, message: format!("internal error: {detail}"), name: "internal", retry_after_ms: None }
    }
}

enum RunOutcome {
    /// Deliberate stop (disable, uninstall, host shutdown).
    CleanShutdown,
    /// Process died, became unresponsive, or violated the protocol.
    Crashed(String),
}

/// A run this long ends the plugin's one automatic launch retry.
const LAUNCH_RETRY_SETTLES_AFTER: Duration = Duration::from_secs(10 * 60);

type Pending = Arc<TokioMutex<HashMap<u64, oneshot::Sender<Value>>>>;
type Writer = Arc<PluginStdin<ChildStdin>>;

/// A plugin that neither takes its input nor sends a frame for this long has
/// stopped working.
const WRITE_PATIENCE: Duration = Duration::from_secs(10);
/// One that still sends but has not read its full pipe for this long has too.
const WRITE_LIMIT: Duration = Duration::from_secs(30);

/// The plugin's stdin, one frame at a time. A plugin that stops reading ends
/// this run like a crash, reported on `stalled`.
struct PluginStdin<W> {
    pipe: TokioMutex<W>,
    /// Part of a frame is stuck in the pipe, so nothing can follow it.
    broken: AtomicBool,
    last_heard: std::sync::Mutex<tokio::time::Instant>,
    stalled: mpsc::Sender<String>,
}

impl<W: AsyncWrite + Unpin> PluginStdin<W> {
    fn new(pipe: W, stalled: mpsc::Sender<String>) -> Self {
        Self {
            pipe: TokioMutex::new(pipe),
            broken: AtomicBool::new(false),
            last_heard: std::sync::Mutex::new(tokio::time::Instant::now()),
            stalled,
        }
    }

    /// The plugin sent a frame.
    fn heard(&self) {
        *self.last_heard.lock().unwrap_or_else(|e| e.into_inner()) = tokio::time::Instant::now();
    }

    fn quiet_for(&self) -> Duration {
        self.last_heard.lock().unwrap_or_else(|e| e.into_inner()).elapsed()
    }

    async fn send(&self, frame: &Value) -> Result<()> {
        let mut pipe = self.pipe.lock().await;
        if self.broken.load(Ordering::SeqCst) {
            return Err(ReaderStalled.into());
        }
        let busy_but_alive = |waited: Duration| waited < WRITE_LIMIT && self.quiet_for() < WRITE_PATIENCE;
        let sent = write_frame(&mut *pipe, frame, WRITE_PATIENCE, busy_but_alive).await;
        if sent.as_ref().is_err_and(|e| e.is::<ReaderStalled>()) {
            self.broken.store(true, Ordering::SeqCst);
            let _ = self.stalled.try_send("stopped reading its input".to_string());
        }
        sent
    }
}

/// Outer supervision loop for one plugin: runs the process, restarts with
/// backoff (1s, 5s, 25s; more than 3 restarts in 10 minutes disables the
/// plugin), and exits when the plugin is disabled, a stop is requested or the
/// host shuts down. After a clean shutdown it reads the saved switch again, so
/// a plugin turned back on while it was stopping starts again instead of
/// staying "on" with nothing running.
pub async fn run_supervisor(host: Arc<HostInner>, plugin_id: String, guard: SupervisorGuard) {
    let generation = guard.generation();
    let mut restarts: Vec<Instant> = Vec::new();
    loop {
        if host.shutting_down.load(Ordering::SeqCst) || guard.stop_requested() {
            break;
        }
        let record = {
            let registry = host.registry.lock().await;
            registry.plugins.iter().find(|p| p.id == plugin_id).cloned()
        };
        let record = match record {
            Some(r) if r.may_run() => r,
            _ => break,
        };

        let outcome = run_once(&host, &record, generation).await;
        let removed = remove_if_owned(&mut *host.running.write().await, &plugin_id, generation);
        if removed {
            if let Ok(mut slots) = host.slot_values.lock() {
                slots.remove(&plugin_id);
            }
            // Whatever status this provider last sent no longer holds.
            #[cfg(desktop)]
            crate::services::background_mode::note_provider_stopped(&plugin_id);
            // Emit only after removing `running` and `slot_values`, and only
            // when this generation owned the slot, so frontend listeners never
            // hydrate stale cached status or clobber a newer generation.
            let _ = host.app.emit(
                "plugin://state-changed",
                json!({ "plugin_id": plugin_id, "running": false }),
            );
        }

        match outcome {
            RunOutcome::CleanShutdown => continue,
            RunOutcome::Crashed(reason) => {
                warn!("[PluginHost] {} crashed: {}", plugin_id, reason);
                if !host.shutting_down.load(Ordering::SeqCst) {
                    super::hand_back::hand_back_streams(&host, &plugin_id, true).await;
                }
                restarts.retain(|t| t.elapsed() < Duration::from_secs(600));
                restarts.push(Instant::now());
                if restarts.len() > 3 {
                    error!(
                        "[PluginHost] {} exceeded the restart budget; disabling",
                        plugin_id
                    );
                    let stopped = OffReason::Crashed {
                        at: chrono::Utc::now().timestamp_millis(),
                        crashes: restarts.len() as u32,
                        detail: reason.clone(),
                        retried: false,
                    };
                    let _ = host.write_power(&plugin_id, Power::Off(stopped.clone())).await;
                    let _ = host.app.emit(
                        "plugin://disabled-after-failures",
                        json!({
                            "plugin_id": plugin_id,
                            "name": record.name,
                            "reason": stopped,
                            "detail": reason,
                        }),
                    );
                    break;
                }
                let delay = [1u64, 5, 25][restarts.len().saturating_sub(1).min(2)];
                let restart_at = chrono::Utc::now().timestamp_millis() + (delay as i64) * 1000;
                if let Ok(mut retrying) = host.retrying.lock() {
                    retrying.insert(plugin_id.clone(), restart_at);
                }
                let _ = host.app.emit(
                    "plugin://state-changed",
                    json!({ "plugin_id": plugin_id, "running": false }),
                );
                guard.sleep_unless_stopped(Duration::from_secs(delay)).await;
                if let Ok(mut retrying) = host.retrying.lock() {
                    retrying.remove(&plugin_id);
                }
            }
        }
    }
    if let Ok(mut retrying) = host.retrying.lock() {
        retrying.remove(&plugin_id);
    }
    if remove_if_owned(&mut *host.running.write().await, &plugin_id, generation) {
        if let Ok(mut slots) = host.slot_values.lock() {
            slots.remove(&plugin_id);
        }
        #[cfg(desktop)]
        crate::services::background_mode::note_provider_stopped(&plugin_id);
        let _ = host.app.emit(
            "plugin://state-changed",
            json!({ "plugin_id": plugin_id, "running": false }),
        );
    }
    debug!("[PluginHost] supervisor for {} ended", plugin_id);
}

/// One full process lifetime: spawn, handshake, serve, shut down.
async fn run_once(host: &Arc<HostInner>, record: &InstalledPlugin, generation: u64) -> RunOutcome {
    let entry_path = Path::new(&record.dir).join(&record.entry);
    let mut command = tokio::process::Command::new(&entry_path);
    command
        .args(&record.args)
        .current_dir(&record.dir)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .kill_on_drop(true);
    #[cfg(windows)]
    {
        // CREATE_NO_WINDOW: plugins are background processes, never consoles.
        command.creation_flags(0x0800_0000);
    }

    let mut child = match command.spawn() {
        Ok(c) => c,
        Err(e) => return RunOutcome::Crashed(format!("spawn failed: {e}")),
    };
    let stdin = match child.stdin.take() {
        Some(s) => s,
        None => return RunOutcome::Crashed("child stdin unavailable".into()),
    };
    let stdout = match child.stdout.take() {
        Some(s) => s,
        None => return RunOutcome::Crashed("child stdout unavailable".into()),
    };
    if let Some(stderr) = child.stderr.take() {
        spawn_stderr_logger(record.id.clone(), stderr);
    }

    let (exit_tx, mut exit_rx) = mpsc::channel::<String>(1);
    let writer: Writer = Arc::new(PluginStdin::new(stdin, exit_tx.clone()));
    let pending: Pending = Arc::new(TokioMutex::new(HashMap::new()));
    let next_id = Arc::new(AtomicU64::new(1));

    // Reader task: routes every incoming frame for this process lifetime.
    {
        let host = host.clone();
        let record = record.clone();
        let writer = writer.clone();
        let pending = pending.clone();
        tokio::spawn(async move {
            let mut reader = BufReader::new(stdout);
            loop {
                match read_frame(&mut reader).await {
                    Ok(Some(frame)) => {
                        writer.heard();
                        route_frame(&host, &record, &writer, &pending, frame).await;
                    }
                    Ok(None) => {
                        let _ = exit_tx.send("stdout closed".into()).await;
                        break;
                    }
                    Err(e) => {
                        let _ = exit_tx.send(format!("protocol violation: {e}")).await;
                        break;
                    }
                }
            }
        });
    }

    // Handshake: initialize -> result -> initialized.
    let init_params = json!({
        "protocol_version": super::manifest::PROTOCOL_VERSION,
        "host_version": env!("CARGO_PKG_VERSION"),
        "plugin_id": record.id,
        "granted": {
            "events": record.granted.events,
            "host_methods": record.granted.host_methods,
            "credentials": record.granted.credentials,
            "ui": record.granted.ui,
        },
        "data_dir": super::registry::plugin_data_dir(&record.id)
            .map(|p| p.to_string_lossy().to_string())
            .unwrap_or_default(),
        "host_session": super::host_session_id(),
        "log_dir": super::registry::plugin_state_dir(&record.id)
            .map(|p| p.to_string_lossy().to_string())
            .unwrap_or_default(),
    });
    let init_result = match request(&writer, &pending, &next_id, "initialize", init_params, 10).await
    {
        Ok(v) => v,
        Err(e) => {
            let _ = child.kill().await;
            return RunOutcome::Crashed(format!("initialize failed: {e}"));
        }
    };
    let hooks: Vec<String> = init_result
        .get("hooks")
        .and_then(|h| h.as_array())
        .map(|a| {
            a.iter()
                .filter_map(|v| v.as_str().map(|s| s.to_string()))
                .filter(|h| record.granted.events.contains(h))
                .collect()
        })
        .unwrap_or_default();
    let plugin_version = init_result
        .get("plugin_version")
        .and_then(|v| v.as_str())
        .unwrap_or("unknown")
        .to_string();
    if notify_frame(&writer, "initialized", json!({})).await.is_err() {
        let _ = child.kill().await;
        return RunOutcome::Crashed("failed to send initialized".into());
    }

    // Register as running.
    let (cmd_tx, mut cmd_rx) = command_queue(&record.id);
    let own_tx = cmd_tx.clone();
    {
        let mut running = host.running.write().await;
        running.insert(
            record.id.clone(),
            super::RunningHandle {
                generation,
                hooks: hooks.iter().cloned().collect(),
                actions: record.granted.actions.iter().cloned().collect(),
                provides: record.granted.provides.iter().cloned().collect(),
                cmd_tx,
                plugin_version: plugin_version.clone(),
            },
        );
    }
    if let Ok(mut retrying) = host.retrying.lock() {
        retrying.remove(&record.id);
    }
    host.hand_back.clear_stopping(&record.id);
    let _ = host.app.emit(
        "plugin://state-changed",
        json!({ "plugin_id": record.id, "running": true }),
    );
    debug!(
        "[PluginHost] {} v{} initialized (hooks: {:?})",
        record.id, plugin_version, hooks
    );
    {
        let host = host.clone();
        let plugin_id = record.id.clone();
        tokio::spawn(async move {
            super::hand_back::re_adopt_streams(&host, &plugin_id, generation).await;
        });
    }
    {
        let host = host.clone();
        let plugin_id = record.id.clone();
        let own_tx = own_tx.clone();
        tokio::spawn(async move {
            tokio::time::sleep(LAUNCH_RETRY_SETTLES_AFTER).await;
            let current = host
                .running
                .read()
                .await
                .get(&plugin_id)
                .is_some_and(|h| h.cmd_tx.same_channel(&own_tx));
            if current {
                host.clear_launch_retry(&plugin_id).await;
            }
        });
    }
    // A drops-automation plugin gets the stored settings the moment it is up,
    // so standing automation resumes on launch. The request queues on this
    // plugin's channel and is served by the loop below.
    if record.granted.actions.iter().any(|a| a == super::DROPS_CONFIGURE_ACTION) {
        let host = host.clone();
        let plugin_id = record.id.clone();
        tokio::spawn(async move {
            // Tell the newly booted plugin what the viewer is already watching
            // BEFORE `push_drops_settings` (which may spend seconds freshening
            // Twitch's second drops list), so it holds immediately on an earning
            // stream instead of competing during startup.
            #[cfg(desktop)]
            super::events::push_viewer_watching(&host.app, false).await;
            host.push_drops_settings().await;
            #[cfg(desktop)]
            super::events::push_viewer_watching(&host.app, false).await;
            // While it runs, the evolution lines this account can't start are
            // re-checked every few minutes, so a plugin mining with nothing
            // playing in the app hears of them (watch_drops only checks while
            // a stream earns in the app). Ends with this run of the plugin.
            let mut every = tokio::time::interval(Duration::from_secs(super::LOCKS_LIST_MAX_AGE_SECS));
            every.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Delay);
            every.tick().await;
            loop {
                every.tick().await;
                let current = !host.shutting_down.load(Ordering::SeqCst)
                    && host.running.read().await.get(&plugin_id).is_some_and(|h| h.cmd_tx.same_channel(&own_tx));
                if !current {
                    break;
                }
                host.refresh_evolution_locks().await;
            }
        });
    }

    // Serve until shutdown, crash, or unresponsiveness.
    let ping_misses = Arc::new(AtomicU32::new(0));
    let mut ping_interval = tokio::time::interval(Duration::from_secs(30));
    ping_interval.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Delay);
    ping_interval.tick().await; // consume the immediate first tick

    let outcome = loop {
        tokio::select! {
            cmd = cmd_rx.recv() => match cmd {
                Some(SupCmd::Event { method, params }) => {
                    if let Err(e) = notify_frame(&writer, &method, params).await {
                        let _ = child.kill().await;
                        break RunOutcome::Crashed(format!("write failed while sending an event: {e}"));
                    }
                }
                Some(SupCmd::Request { method, params, reply }) => {
                    // Run the request off the select loop so it keeps serving.
                    let writer = writer.clone();
                    let pending = pending.clone();
                    let next_id = next_id.clone();
                    tokio::spawn(async move {
                        let result = request(&writer, &pending, &next_id, &method, params, 30)
                            .await
                            .map_err(|e| e.to_string());
                        let _ = reply.send(result);
                    });
                }
                Some(SupCmd::Shutdown) | None => {
                    let _ = request(&writer, &pending, &next_id, "shutdown", json!(null), 3).await;
                    let _ = notify_frame(&writer, "exit", json!(null)).await;
                    match timeout(Duration::from_secs(5), child.wait()).await {
                        Ok(_) => {}
                        Err(_) => { let _ = child.kill().await; }
                    }
                    break RunOutcome::CleanShutdown;
                }
            },
            reason = exit_rx.recv() => {
                let _ = child.kill().await;
                break RunOutcome::Crashed(reason.unwrap_or_else(|| "process exited".into()));
            }
            _ = ping_interval.tick() => {
                if ping_misses.load(Ordering::SeqCst) >= 3 {
                    let _ = child.kill().await;
                    break RunOutcome::Crashed("unresponsive (3 missed pings)".into());
                }
                let misses = ping_misses.clone();
                let writer = writer.clone();
                let pending = pending.clone();
                let next_id = next_id.clone();
                tokio::spawn(async move {
                    match request(&writer, &pending, &next_id, "ping", json!({}), 25).await {
                        Ok(_) => { misses.store(0, Ordering::SeqCst); }
                        Err(_) => { misses.fetch_add(1, Ordering::SeqCst); }
                    }
                });
            }
        }
    };

    outcome
}

/// Sends a host-to-plugin request and awaits its response.
async fn request(
    writer: &Writer,
    pending: &Pending,
    next_id: &Arc<AtomicU64>,
    method: &str,
    params: Value,
    timeout_secs: u64,
) -> Result<Value> {
    let id = next_id.fetch_add(1, Ordering::SeqCst);
    let (tx, rx) = oneshot::channel::<Value>();
    pending.lock().await.insert(id, tx);
    let frame = json!({ "jsonrpc": "2.0", "id": id, "method": method, "params": params });
    if let Err(e) = writer.send(&frame).await {
        pending.lock().await.remove(&id);
        return Err(anyhow!("write failed: {e}"));
    }
    match timeout(Duration::from_secs(timeout_secs), rx).await {
        Ok(Ok(response)) => {
            if let Some(err) = response.get("error") {
                Err(anyhow!("plugin returned an error: {err}"))
            } else {
                Ok(response.get("result").cloned().unwrap_or(Value::Null))
            }
        }
        Ok(Err(_)) => Err(anyhow!("response channel dropped")),
        Err(_) => {
            pending.lock().await.remove(&id);
            Err(anyhow!("timed out after {timeout_secs}s"))
        }
    }
}

/// Sends a host-to-plugin notification.
async fn notify_frame(writer: &Writer, method: &str, params: Value) -> Result<()> {
    let frame = json!({ "jsonrpc": "2.0", "method": method, "params": params });
    writer.send(&frame).await
}

/// Routes one incoming frame from the plugin.
async fn route_frame(
    host: &Arc<HostInner>,
    record: &InstalledPlugin,
    writer: &Writer,
    pending: &Pending,
    frame: Value,
) {
    let has_id = frame.get("id").is_some();
    let method = frame.get("method").and_then(|m| m.as_str()).map(|s| s.to_string());

    match (has_id, method) {
        // Response to one of our requests.
        (true, None) => {
            if let Some(id) = frame.get("id").and_then(|i| i.as_u64()) {
                if let Some(tx) = pending.lock().await.remove(&id) {
                    let _ = tx.send(frame);
                }
            }
        }
        // Host-method request from the plugin.
        (true, Some(method)) => {
            let id = frame.get("id").cloned().unwrap_or(Value::Null);
            let params = frame.get("params").cloned().unwrap_or(Value::Null);
            let host = host.clone();
            let record = record.clone();
            let writer = writer.clone();
            tokio::spawn(async move {
                let response = match super::broker::handle_host_method(
                    &host, &record, &method, params,
                )
                .await
                {
                    Ok(result) => json!({ "jsonrpc": "2.0", "id": id, "result": result }),
                    Err(err) => json!({ "jsonrpc": "2.0", "id": id, "error": err.to_value() }),
                };
                let _ = writer.send(&response).await;
            });
        }
        // Notification from the plugin. `log` and `set_status` are handled;
        // everything else is dropped (notifications cannot receive errors).
        (false, Some(method)) => {
            let params = frame.get("params").cloned().unwrap_or(Value::Null);
            if method == "log" {
                super::broker::handle_log_notification(record, &params);
            } else if method == "set_status" {
                super::broker::handle_set_status(host, record, &params);
            } else {
                debug!(
                    "[PluginHost] {} sent unsupported notification '{}'",
                    record.id, method
                );
            }
        }
        (false, None) => {
            debug!("[PluginHost] {} sent a frame with no method or id", record.id);
        }
    }
}

/// Forwards the plugin's stderr lines into its log file.
fn spawn_stderr_logger(plugin_id: String, stderr: tokio::process::ChildStderr) {
    tokio::spawn(async move {
        use tokio::io::AsyncBufReadExt;
        let mut lines = BufReader::new(stderr).lines();
        while let Ok(Some(line)) = lines.next_line().await {
            super::broker::append_plugin_log(&plugin_id, "stderr", &line);
        }
    });
}

#[cfg(test)]
mod stdin_tests {
    use super::*;
    use tokio::io::AsyncReadExt;

    fn big_frame() -> Value {
        json!({ "jsonrpc": "2.0", "method": "on_chat_message", "params": "x".repeat(200_000) })
    }

    #[tokio::test(start_paused = true)]
    async fn a_plugin_that_stops_reading_ends_its_run_after_ten_seconds() {
        let (pipe, _reader) = tokio::io::duplex(1024);
        let (tx, mut stalled) = mpsc::channel(1);
        let stdin = PluginStdin::new(pipe, tx);
        let began = tokio::time::Instant::now();
        assert!(stdin.send(&big_frame()).await.is_err());
        assert!(began.elapsed() >= WRITE_PATIENCE && began.elapsed() < WRITE_PATIENCE * 2);
        assert!(stalled.try_recv().is_ok(), "the supervisor hears of it");
        assert!(stdin.send(&json!({})).await.is_err(), "nothing follows half a frame");
    }

    #[tokio::test(start_paused = true)]
    async fn a_slow_plugin_that_keeps_reading_gets_the_whole_burst() {
        let (pipe, mut reader) = tokio::io::duplex(1024);
        let (tx, mut stalled) = mpsc::channel(1);
        let stdin = PluginStdin::new(pipe, tx);
        let slow = tokio::spawn(async move {
            let mut buf = vec![0u8; 1024];
            let mut total = 0;
            while let Ok(n) = reader.read(&mut buf).await {
                if n == 0 {
                    break;
                }
                total += n;
                tokio::time::sleep(Duration::from_millis(250)).await;
            }
            total
        });
        stdin.send(&big_frame()).await.expect("slow is not stuck");
        assert!(stalled.try_recv().is_err());
        drop(stdin);
        assert!(slow.await.unwrap() > 200_000);
    }

    #[tokio::test(start_paused = true)]
    async fn a_plugin_still_talking_gets_longer_but_not_forever() {
        let (pipe, _reader) = tokio::io::duplex(1024);
        let (tx, _stalled) = mpsc::channel(1);
        let stdin = Arc::new(PluginStdin::new(pipe, tx));
        let talking = stdin.clone();
        let talk = tokio::spawn(async move {
            loop {
                talking.heard();
                tokio::time::sleep(Duration::from_secs(3)).await;
            }
        });
        let began = tokio::time::Instant::now();
        assert!(stdin.send(&big_frame()).await.is_err());
        assert!(began.elapsed() >= WRITE_LIMIT && began.elapsed() < WRITE_LIMIT * 2);
        talk.abort();
    }
}

#[cfg(test)]
mod supervision_tests {
    use super::*;

    fn handle(generation: u64) -> RunningHandle {
        let (cmd_tx, _rx) = command_queue("test");
        RunningHandle {
            generation,
            hooks: Default::default(),
            actions: Default::default(),
            provides: Default::default(),
            cmd_tx,
            plugin_version: "1".into(),
        }
    }

    #[test]
    fn a_supervised_plugin_cannot_be_claimed_a_second_time() {
        let book = Arc::new(Supervisors::default());
        let first = book.claim("drops-farmer").expect("first claim");
        assert!(book.is_supervised("drops-farmer"));
        assert!(book.claim("drops-farmer").is_none());
        assert!(book.claim("other").is_some());
        drop(first);
        assert!(!book.is_supervised("drops-farmer"));
        assert!(book.claim("drops-farmer").is_some());
    }

    #[test]
    fn every_claim_gets_its_own_generation() {
        let book = Arc::new(Supervisors::default());
        let a = book.claim("a").expect("a");
        let b = book.claim("b").expect("b");
        assert_ne!(a.generation(), b.generation());
    }

    #[test]
    fn a_stop_request_reaches_only_that_plugins_supervisor() {
        let book = Arc::new(Supervisors::default());
        let a = book.claim("a").expect("a");
        let b = book.claim("b").expect("b");
        book.request_stop("a");
        assert!(a.stop_requested());
        assert!(!b.stop_requested());
    }

    #[test]
    fn a_late_exit_removes_only_its_own_handle() {
        let mut running = HashMap::new();
        running.insert("p".to_string(), handle(2));
        assert!(!remove_if_owned(&mut running, "p", 1));
        assert!(running.contains_key("p"));
        assert!(remove_if_owned(&mut running, "p", 2));
        assert!(running.is_empty());
        assert!(!remove_if_owned(&mut running, "p", 2));
    }

    #[test]
    fn install_and_enable_start_a_supervisor_only_through_the_claim() {
        let src = include_str!("mod.rs").replace("\r\n", "\n");
        let spawn = &src[src.find("fn spawn_supervisor").unwrap()..src.find("pub async fn list_installed").unwrap()];
        assert!(spawn.contains("supervisors.claim(&plugin_id)"));
        let enable = &src[src.find("pub async fn switch_power").unwrap()..src.find("pub fn spawn_supervisor").unwrap()];
        assert!(enable.contains("self.spawn_supervisor("));
        let user = &src[src.find("pub async fn set_enabled").unwrap()..src.find("pub async fn ui_bundle").unwrap()];
        assert!(user.contains("switch_power("));
        let commit = &src[src.find("pub async fn commit_install").unwrap()..src.find("async fn register_update").unwrap()];
        assert!(commit.contains("self.spawn_supervisor("));
        let stop = &src[src.find("async fn stop_and_wait").unwrap()..src.find("fn announce_ui_state").unwrap()];
        assert!(stop.contains("is_supervised(plugin_id)"));
        assert!(stop.contains("request_stop(plugin_id)"));
    }

    #[test]
    fn a_plugin_turned_back_on_while_it_stops_runs_again() {
        let process = include_str!("process.rs").replace("\r\n", "\n");
        assert!(process.contains("RunOutcome::CleanShutdown => continue,"));
        let top = &process[process.find("pub async fn run_supervisor").unwrap()..process.find("let outcome = run_once").unwrap()];
        assert!(top.contains("guard.stop_requested()"));
        assert!(top.contains("r.may_run()"));
        let host = include_str!("mod.rs").replace("\r\n", "\n");
        let spawn = &host[host.find("pub fn spawn_supervisor").unwrap()..host.find("/// The first automatic launch retry").unwrap()];
        assert!(spawn.contains("for _ in 0..SUPERVISOR_HANDOFF_POLLS"));
    }

    #[test]
    fn the_viewer_fact_is_sent_when_the_plugin_starts() {
        let src = include_str!("process.rs").replace("\r\n", "\n");
        let body = &src[src.find("host.push_drops_settings().await;").unwrap()..src.find("// Serve until shutdown").unwrap()];
        assert!(body.contains("push_viewer_watching(&host.app, false).await"));
    }

    #[test]
    fn stale_generation_exit_guards_slot_cleanup_and_running_false_on_removed() {
        let src = include_str!("process.rs").replace("\r\n", "\n");
        let after = &src[src.find("let removed = remove_if_owned").unwrap()..src.find("match outcome {").unwrap()];
        assert!(after.contains("if removed {"));
        assert!(after.contains("slots.remove(&plugin_id)"));
        assert!(after.contains("\"running\": false"));
        assert!(after.contains("note_provider_stopped(&plugin_id)"));
        let post_loop = &src[src.find("if remove_if_owned(&mut *host.running.write().await, &plugin_id, generation)").unwrap()..src.find("/// One full process lifetime").unwrap()];
        assert!(post_loop.contains("note_provider_stopped(&plugin_id)"));
    }

    #[test]
    fn running_false_emits_only_after_owned_handle_and_slot_values_are_cleared() {
        let src = include_str!("process.rs").replace("\r\n", "\n");
        let after_run = &src[src.find("let outcome = run_once").unwrap()..src.find("match outcome").unwrap()];
        let remove_at = after_run.find("remove_if_owned").unwrap();
        let slots_at = after_run.find("slots.remove(&plugin_id)").unwrap();
        let emit_at = after_run.find("\"running\": false").unwrap();
        assert!(remove_at < slots_at && slots_at < emit_at);
        let run_once_tail = &src[src.find("async fn run_once").unwrap()..src.find("async fn request(").unwrap()];
        assert!(!run_once_tail.contains("\"running\": false"), "run_once must not emit running:false before supervisor clears maps");
    }
}
