//! Capability enforcement and the credential broker. Every plugin-to-host
//! call lands here; anything not granted is denied. Credential handovers
//! require first-use consent and are written to the plugin's audit log.

use log::debug;
use serde_json::{json, Value};
use std::sync::Arc;
use std::time::{Duration, Instant};
use tauri::{Emitter, Manager};
use tokio::sync::oneshot;
use tokio::time::timeout;

use super::process::RpcErr;
use super::registry::{self, InstalledPlugin};
use super::{ConsentDecision, HostInner};
use crate::models::settings::AppState;
use crate::services::drops_auth_service::DropsAuthService;
use crate::services::twitch_service::TwitchService;

/// Seconds the first credential request may block on the consent prompt.
const CONSENT_TIMEOUT_SECS: u64 = 120;

pub async fn handle_host_method(
    host: &Arc<HostInner>,
    record: &InstalledPlugin,
    method: &str,
    params: Value,
) -> Result<Value, RpcErr> {
    match method {
        "get_followed_live" => {
            require_method(record, "get_followed_live")?;
            let channels = fetch_followed_live(host)
                .await
                .map_err(|e| RpcErr::internal(&e))?;
            Ok(json!({ "channels": channels }))
        }
        "set_upstream" => {
            require_method(record, "set_upstream")?;
            if host.hand_back.is_stopping(&record.id) {
                return Err(RpcErr::unknown_stream("a plugin that is stopping"));
            }
            let plugin_stream_id = params
                .get("stream_id")
                .and_then(|v| v.as_str())
                .ok_or_else(|| RpcErr::invalid_params("stream_id is required"))?;
            let stream_id = host
                .hand_back
                .app_side(&record.id, plugin_stream_id)
                .ok_or_else(|| RpcErr::unknown_stream(plugin_stream_id))?;
            let stream_id = stream_id.as_str();
            let playlist_url = params
                .get("playlist_url")
                .and_then(|v| v.as_str())
                .ok_or_else(|| RpcErr::invalid_params("playlist_url is required"))?;
            if !playlist_url.starts_with("http://") && !playlist_url.starts_with("https://") {
                return Err(RpcErr::invalid_params("playlist_url must be an http(s) URL"));
            }
            // Route to the matching relay session: the solo player's session
            // (stream id "solo") or a MultiNook tile by its id. The swap keeps
            // the local port and tells the player to reload onto it.
            // A plugin hands over one playlist, not a ladder: "Auto" stays on
            // it until the next start, rather than stepping back onto the
            // upstream the plugin just moved away from.
            crate::services::link_adapt::end(stream_id);
            if stream_id == crate::services::stream_server::SOLO_STREAM_ID {
                if !crate::services::stream_server::solo_session_active() {
                    return Err(RpcErr::unknown_stream(stream_id));
                }
                crate::services::stream_server::swap_upstream(playlist_url.to_string())
                    .await
                    .map_err(|e| RpcErr::internal(&e.to_string()))?;
            } else {
                // MultiNook tiles are desktop-only; on mobile any non-solo id is
                // unknown.
                #[cfg(desktop)]
                {
                    use crate::services::multi_nook_server::MultiNookServer;
                    if MultiNookServer::get_port(stream_id).await.is_some() {
                        let next_codecs = params
                            .get("codecs")
                            .and_then(|v| v.as_str())
                            .map(str::trim)
                            .filter(|s| !s.is_empty())
                            .map(String::from);
                        let was_ll = MultiNookServer::is_low_latency(stream_id).await;
                        let prev_target = MultiNookServer::promotion_target(stream_id).await;
                        let prev_codecs = prev_target
                            .as_ref()
                            .and_then(|t| t.promotion.codecs.clone());
                        MultiNookServer::swap_upstream(stream_id, playlist_url.to_string())
                            .await
                            .map_err(|e| RpcErr::internal(&e.to_string()))?;
                        let now_ll = MultiNookServer::is_low_latency(stream_id).await;
                        let codec_changed = tile_upstream_codec_changed(
                            prev_codecs.as_deref(),
                            next_codecs.as_deref(),
                        );
                        if let (Some(mut target), Some(codecs)) = (prev_target, next_codecs) {
                            target.promotion.codecs = Some(codecs);
                            MultiNookServer::set_promotion(stream_id, target.promotion).await;
                        }
                        if now_ll != was_ll || codec_changed {
                            super::hand_back::ask_tile_restart(host, stream_id);
                        }
                    } else {
                        return Err(RpcErr::unknown_stream(stream_id));
                    }
                }
                #[cfg(not(desktop))]
                return Err(RpcErr::unknown_stream(stream_id));
            }
            debug!(
                "[PluginHost] {} swapped the upstream for stream '{}'",
                record.id, stream_id
            );
            Ok(json!({}))
        }
        "get_credential" => {
            let kind = params
                .get("kind")
                .and_then(|v| v.as_str())
                .ok_or_else(|| RpcErr::invalid_params("kind is required"))?;
            get_credential(host, record, kind).await
        }
        "notify" => {
            require_method(record, "notify")?;
            let level = params.get("level").and_then(|v| v.as_str()).unwrap_or("info");
            if !matches!(level, "info" | "warning" | "error") {
                return Err(RpcErr::invalid_params("level must be info, warning, or error"));
            }
            let message = params
                .get("message")
                .and_then(|v| v.as_str())
                .ok_or_else(|| RpcErr::invalid_params("message is required"))?;
            check_notify_rate(host, &record.id).await?;
            let _ = host.app.emit(
                "plugin://notify",
                json!({
                    "plugin_id": record.id,
                    "plugin_name": record.name,
                    "level": level,
                    "message": message,
                }),
            );
            // The toast above is main's. With main off screen the notice goes to
            // the OS or MultiChat instead (the gate is inside), and the plugin's
            // request is not held while that happens.
            #[cfg(desktop)]
            {
                let app = host.app.clone();
                let name = record.name.clone();
                let text = message.to_string();
                tauri::async_runtime::spawn(async move {
                    crate::services::background_mode::deliver_plugin_notice(app, name, text).await;
                });
            }
            Ok(json!({}))
        }
        "register_panel" => {
            require_ui_panel(record)?;
            let schema = params
                .get("schema")
                .cloned()
                .ok_or_else(|| RpcErr::invalid_params("schema is required"))?;
            validate_panel_schema(&schema)?;
            let path = registry::panel_schema_path(&record.id)
                .map_err(|e| RpcErr::internal(&e.to_string()))?;
            registry::write_json_file(&path, &schema)
                .map_err(|e| RpcErr::internal(&e.to_string()))?;
            let _ = host.app.emit(
                "plugin://panels-changed",
                json!({ "plugin_id": record.id }),
            );
            Ok(json!({}))
        }
        "get_panel_values" => {
            require_ui_panel(record)?;
            let path = registry::panel_values_path(&record.id)
                .map_err(|e| RpcErr::internal(&e.to_string()))?;
            let values = registry::read_json_file(&path).unwrap_or_else(|| json!({}));
            Ok(json!({ "values": values }))
        }
        other => Err(RpcErr::method_not_found(other)),
    }
}

fn require_method(record: &InstalledPlugin, method: &str) -> Result<(), RpcErr> {
    if record.granted.host_methods.iter().any(|m| m == method) {
        Ok(())
    } else {
        Err(RpcErr::capability_denied(&format!(
            "host method '{method}' is not granted"
        )))
    }
}

fn require_ui_panel(record: &InstalledPlugin) -> Result<(), RpcErr> {
    if record.granted.ui.iter().any(|u| u == "panel") {
        Ok(())
    } else {
        Err(RpcErr::capability_denied("ui capability 'panel' is not granted"))
    }
}

/// Burst of 3, then at most one notify per 10 seconds.
async fn check_notify_rate(host: &Arc<HostInner>, plugin_id: &str) -> Result<(), RpcErr> {
    let mut stamps = host.notify_stamps.lock().await;
    let entry = stamps.entry(plugin_id.to_string()).or_default();
    let window = Duration::from_secs(10);
    entry.retain(|t: &Instant| t.elapsed() < window);
    if entry.len() >= 3 {
        let oldest = entry.iter().min().cloned();
        let retry = oldest
            .map(|t| window.saturating_sub(t.elapsed()).as_millis() as u64)
            .unwrap_or(10_000);
        return Err(RpcErr::rate_limited(retry.max(1)));
    }
    entry.push(Instant::now());
    Ok(())
}

/// The credential broker: manifest grant, then the token itself, then consent
/// state, then handover, then audit. The only path a token ever crosses the
/// plugin boundary on. The token is resolved before consent so a plugin that
/// asks while the viewer is signed out gets `credential_unavailable` without a
/// prompt, and can safely ask again later.
async fn get_credential(
    host: &Arc<HostInner>,
    record: &InstalledPlugin,
    kind: &str,
) -> Result<Value, RpcErr> {
    if !record.granted.credentials.iter().any(|c| c == kind) {
        return Err(RpcErr::capability_denied(&format!(
            "credential kind '{kind}' is not granted"
        )));
    }

    let token = match kind {
        "twitch.android" => DropsAuthService::get_token()
            .await
            .map_err(|e| RpcErr::credential_unavailable(&e.to_string()))?,
        other => {
            return Err(RpcErr::credential_unavailable(&format!(
                "unknown credential kind '{other}'"
            )))
        }
    };

    // Consent state: ask (default), always, revoked.
    let consent_state = {
        let registry = host.registry.lock().await;
        registry
            .plugins
            .iter()
            .find(|p| p.id == record.id)
            .and_then(|p| p.credential_consent.get(kind).cloned())
            .unwrap_or_else(|| "ask".to_string())
    };

    match consent_state.as_str() {
        "revoked" => return Err(RpcErr::consent_denied()),
        "always" => {}
        _ => {
            // Prompt the user and block on the answer (or time out as deny).
            let request_id = uuid::Uuid::new_v4().to_string();
            let (tx, rx) = oneshot::channel::<ConsentDecision>();
            host.consent_pending
                .lock()
                .await
                .insert(request_id.clone(), tx);
            let _ = host.app.emit(
                "plugin://consent-request",
                json!({
                    "request_id": request_id,
                    "plugin_id": record.id,
                    "plugin_name": record.name,
                    "kind": kind,
                }),
            );
            let decision = timeout(Duration::from_secs(CONSENT_TIMEOUT_SECS), rx).await;
            // Always clear the pending slot (it resolves to a no-op if the
            // responder already removed it).
            host.consent_pending.lock().await.remove(&request_id);
            match decision {
                Ok(Ok(ConsentDecision::Allow)) => {}
                Ok(Ok(ConsentDecision::Always)) => {
                    let _ = host
                        .set_credential_consent(&record.id, kind, "always")
                        .await;
                }
                Ok(Ok(ConsentDecision::Deny)) => {
                    let host = host.clone();
                    let plugin_id = record.id.clone();
                    let what = super::credential_label(kind);
                    tokio::spawn(async move {
                        let power = super::registry::Power::Off(super::registry::OffReason::Permission { what });
                        let _ = host.switch_power(&plugin_id, power).await;
                    });
                    return Err(RpcErr::consent_denied());
                }
                _ => return Err(RpcErr::consent_denied()),
            }
        }
    }

    match kind {
        "twitch.android" => {
            registry::audit_append(
                &record.id,
                "credential handover kind=twitch.android",
            );
            debug!(
                "[PluginHost] credential twitch.android handed to {}",
                record.id
            );
            Ok(json!({
                "kind": "twitch.android",
                "token": token,
                "client_id": env!("TWITCH_ANDROID_CLIENT_ID"),
                "user_id": Value::Null,
                "device_id": Value::Null,
                "expires_at": Value::Null,
            }))
        }
        other => Err(RpcErr::credential_unavailable(&format!(
            "unknown credential kind '{other}'"
        ))),
    }
}

/// Fetches the live followed channels and maps them to the protocol's
/// channel object shape.
pub async fn fetch_followed_live(host: &Arc<HostInner>) -> Result<Vec<Value>, String> {
    let state = host.app.state::<AppState>();
    let mut streams = TwitchService::get_followed_streams(&state)
        .await
        .map_err(|e| e.to_string())?;
    // Which of these live channels the user has favorited (hearted), plus any
    // configured priority streamers the user might not follow (SN-521).
    let (favorites, priority_logins): (std::collections::HashSet<String>, Vec<String>) = state
        .settings
        .lock()
        .map(|s| {
            let favs = s.favorite_streamers.iter().cloned().collect();
            let prios = s
                .drops
                .priority_channels
                .iter()
                .map(|c| c.channel_login.trim().to_lowercase())
                .filter(|l| !l.is_empty())
                .collect();
            (favs, prios)
        })
        .unwrap_or_default();
    let seen_logins: std::collections::HashSet<String> = streams
        .iter()
        .map(|s| s.user_login.to_lowercase())
        .collect();
    let missing_priority: Vec<String> = priority_logins
        .into_iter()
        .filter(|l| !seen_logins.contains(l))
        .collect();
    if !missing_priority.is_empty() {
        if let Ok(extra) = TwitchService::get_live_public(&[], &missing_priority).await {
            for s in extra {
                if !streams.iter().any(|cur| cur.user_id == s.user_id) {
                    streams.push(s);
                }
            }
        }
    }
    Ok(streams
        .iter()
        .map(|s| {
            json!({
                "channel_id": s.user_id,
                "login": s.user_login,
                "display_name": s.user_name,
                "game_id": if s.game_id.is_empty() { Value::Null } else { json!(s.game_id) },
                "game_name": if s.game_name.is_empty() { Value::Null } else { json!(s.game_name) },
                "started_at": if s.started_at.is_empty() { Value::Null } else { json!(s.started_at) },
                "viewer_count": s.viewer_count,
                "favorite": favorites.contains(&s.user_id),
            })
        })
        .collect())
}

/// Structural validation of a host-rendered panel schema.
fn validate_panel_schema(schema: &Value) -> Result<(), RpcErr> {
    let title = schema
        .get("title")
        .and_then(|t| t.as_str())
        .ok_or_else(|| RpcErr::invalid_params("panel schema needs a title"))?;
    if title.is_empty() || title.chars().count() > 60 {
        return Err(RpcErr::invalid_params("panel title must be 1 to 60 characters"));
    }
    let sections = schema
        .get("sections")
        .and_then(|s| s.as_array())
        .ok_or_else(|| RpcErr::invalid_params("panel schema needs a sections array"))?;
    if sections.len() > 8 {
        return Err(RpcErr::invalid_params("panel schema allows at most 8 sections"));
    }
    for section in sections {
        let fields = section
            .get("fields")
            .and_then(|f| f.as_array())
            .ok_or_else(|| RpcErr::invalid_params("every section needs a fields array"))?;
        if fields.len() > 24 {
            return Err(RpcErr::invalid_params("a section allows at most 24 fields"));
        }
        for field in fields {
            let key = field
                .get("key")
                .and_then(|k| k.as_str())
                .ok_or_else(|| RpcErr::invalid_params("every field needs a key"))?;
            let key_ok = !key.is_empty()
                && key.len() <= 40
                && key
                    .chars()
                    .all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '_');
            if !key_ok {
                return Err(RpcErr::invalid_params(
                    "field keys are lowercase a-z, 0-9, and underscore, max 40 chars",
                ));
            }
            let field_type = field
                .get("type")
                .and_then(|t| t.as_str())
                .ok_or_else(|| RpcErr::invalid_params("every field needs a type"))?;
            match field_type {
                "toggle" | "number" | "text" | "string_list" | "channel_list" | "slider" => {}
                "select" => {
                    let has_options = field
                        .get("options")
                        .and_then(|o| o.as_array())
                        .map(|a| !a.is_empty())
                        .unwrap_or(false);
                    if !has_options {
                        return Err(RpcErr::invalid_params("select fields need options"));
                    }
                }
                other => {
                    return Err(RpcErr::invalid_params(&format!(
                        "unknown field type '{other}'"
                    )))
                }
            }
            if field.get("label").and_then(|l| l.as_str()).is_none() {
                return Err(RpcErr::invalid_params("every field needs a label"));
            }
        }
    }
    Ok(())
}

/// The status slot a drops-automation plugin fills.
#[cfg(desktop)]
const DROPS_STATUS_SLOT: &str = "drops.status";

const PLAYBACK_STATUS_SLOT: &str = "playback.status";

/// True when a playback provider's status transitions from paused to active.
pub(crate) fn playback_unpaused(prev: Option<&Value>, next: &Value) -> bool {
    prev.and_then(|v| v.get("paused")).and_then(Value::as_bool) == Some(true)
        && next.get("paused").and_then(Value::as_bool) == Some(false)
}

/// True when a MultiNook tile's `set_upstream` pivot crosses codec families
/// (e.g. a 1440p HEVC/AV1 track dropping back to 1080p H.264).
#[cfg(desktop)]
pub(crate) fn tile_upstream_codec_changed(prev: Option<&str>, next: Option<&str>) -> bool {
    match (prev, next) {
        (Some(p), Some(n)) => !crate::commands::multi_nook::same_codec_family(Some(p), Some(n)),
        (Some(p), None) => !crate::commands::multi_nook::same_codec_family(Some(p), Some("avc1.64002A")),
        (None, Some(n)) => !crate::commands::multi_nook::same_codec_family(Some("avc1.64002A"), Some(n)),
        (None, None) => false,
    }
}

/// Sends the plugin's last playback status again, after one of its streams
/// changed place in the app and before it has anything new to say.
pub fn resend_playback_status(host: &Arc<HostInner>, plugin_id: &str) {
    let value = {
        let Ok(mut all) = host.slot_values.lock() else {
            return;
        };
        let Some(held) = all.get_mut(plugin_id).and_then(|s| s.get_mut(PLAYBACK_STATUS_SLOT)) else {
            return;
        };
        *held = host.hand_back.status_for_app(plugin_id, held.take());
        held.clone()
    };
    let _ = host.app.emit(
        "plugin://status",
        json!({ "plugin_id": plugin_id, "slot": PLAYBACK_STATUS_SLOT, "value": value }),
    );
}

/// `set_status` notification: the plugin pushes a value into a named status
/// slot it declared. The host forwards it to the frontend as a `plugin://status`
/// event for whatever UI region owns that slot. Slots the plugin did not
/// declare are ignored.
pub fn handle_set_status(host: &Arc<HostInner>, record: &InstalledPlugin, params: &Value) {
    let Some(slot) = params.get("slot").and_then(|s| s.as_str()) else {
        return;
    };
    if !record.granted.status.iter().any(|s| s == slot) {
        return;
    }
    let mut value = params.get("value").cloned().unwrap_or(Value::Null);
    if slot == PLAYBACK_STATUS_SLOT {
        value = host.hand_back.status_for_app(&record.id, value);
    }
    let (shown_changed, unpaused) = {
        let Ok(mut all) = host.slot_values.lock() else {
            return;
        };
        let slots = all.entry(record.id.clone()).or_default();
        let unpaused = slot == PLAYBACK_STATUS_SLOT
            && playback_unpaused(slots.get(PLAYBACK_STATUS_SLOT), &value);
        let before = super::status::summary_and_prompt(record, Some(&*slots));
        slots.insert(slot.to_string(), value.clone());
        (before != super::status::summary_and_prompt(record, Some(&*slots)), unpaused)
    };
    let _ = host.app.emit(
        "plugin://status",
        json!({ "plugin_id": record.id, "slot": slot, "value": value }),
    );
    if shown_changed {
        let _ = host.app.emit(
            "plugin://summary-changed",
            json!({ "plugin_id": record.id }),
        );
    }
    // When a playback provider transitions from paused -> active ("Block ads again"),
    // adopt every live Twitch stream on screen through the normal host resolve path
    // so quality, auth_master, SwapMeta, hand_back.note_served, and tile restarts stay intact.
    if unpaused {
        let host = host.clone();
        let plugin_id = record.id.clone();
        tauri::async_runtime::spawn(async move {
            let generation = {
                let running = host.running.read().await;
                running
                    .get(&plugin_id)
                    .filter(|h| h.provides.contains(crate::commands::streaming::PLAYBACK_RESOLVE_HOOK))
                    .map(|h| h.generation)
            };
            if let Some(generation) = generation {
                super::hand_back::re_adopt_streams(&host, &plugin_id, generation).await;
            }
        });
    }
    // The tray and the keep-alive rule read the provider's drops status.
    #[cfg(desktop)]
    if slot == DROPS_STATUS_SLOT {
        crate::services::background_mode::note_drops_status(&record.id, &value);
    }
}

/// `log` notification from a plugin: append to its log file, never answered.
pub fn handle_log_notification(record: &InstalledPlugin, params: &Value) {
    let level = params.get("level").and_then(|v| v.as_str()).unwrap_or("info");
    let message = params.get("message").and_then(|v| v.as_str()).unwrap_or("");
    append_plugin_log(&record.id, level, message);
}

/// Past this size `plugin.log` is moved to `plugin.log.1` (one old file kept),
/// so a plugin that logs every decision cannot fill the disk over months.
const PLUGIN_LOG_MAX_BYTES: u64 = 5 * 1024 * 1024;

/// Appends one line to the plugin's own log file (plugin.log in its state dir)
/// and copies it into the app's log.
///
/// The copy is what makes a plugin's decisions reach a bug report: people send
/// streamnook.log, and a plugin's own file sits in its state folder where no
/// one thinks to look. A report of a stream stuck on an ad (2026-11-24) came
/// with the app's half of the story and none of the Ad-Free plugin's.
pub fn append_plugin_log(plugin_id: &str, level: &str, message: &str) {
    let message = scrub_plugin_line(message);
    let (keep, left_out) = plugin_app_log_budget(plugin_id, Instant::now());
    if let Some(n) = left_out {
        log::warn!("[Plugin:{plugin_id}] {n} line(s) left out of this log in the last minute; plugin.log has them all");
    }
    if keep {
        log::log!(plugin_log_level(level), "[Plugin:{}] {}", plugin_id, message);
    }
    if let Ok(dir) = registry::plugin_state_dir(plugin_id) {
        let line = format!(
            "{} [{}] {}\n",
            chrono::Utc::now().to_rfc3339(),
            level,
            message
        );
        registry::append_rotating(&dir.join("plugin.log"), &line, PLUGIN_LOG_MAX_BYTES);
    }
}

/// The app log level for a plugin's level word. A plugin's stderr is a warning:
/// it is where a panic lands.
fn plugin_log_level(level: &str) -> log::Level {
    match level {
        "error" => log::Level::Error,
        "warning" | "warn" | "stderr" => log::Level::Warn,
        "debug" => log::Level::Debug,
        "trace" => log::Level::Trace,
        _ => log::Level::Info,
    }
}

/// The longest plugin line kept, in characters; the rest is cut.
const PLUGIN_LINE_MAX: usize = 2000;

/// Plugin lines copied into the app log per plugin per minute. `plugin.log`
/// keeps every line; past this, a plugin stuck in a loop cannot roll the app
/// log over and push the app's own lines out of a report.
const PLUGIN_APP_LOG_PER_MINUTE: u32 = 120;

/// The secrets a plugin's line can carry: a password in a URL (one holding `/`
/// or `@` too), a proxy written without a scheme, a token in a query, and an
/// authorization header or scheme.
static PLUGIN_SECRETS: once_cell::sync::Lazy<[(regex::Regex, &'static str); 5]> = once_cell::sync::Lazy::new(|| {
    let re = |p: &str| regex::Regex::new(p).expect("a plugin secret pattern");
    [
        (re(r#"://[^\s"'<>]*@"#), "://***@"),
        (re(r#"(^|[\s"'(=,\[])[^\s:/@"'=]+:[^\s@"'/][^\s@"']*@"#), "${1}***@"),
        (
            re(r#"(?i)([?&;](?:token|sig|signature|access_token|oauth_token|auth|password|passwd|key|client_secret)=)[^&\s"']*"#),
            "${1}***",
        ),
        (re(r#"(?i)\b(Bearer|OAuth)\s+[A-Za-z0-9._~+/=:-]+"#), "${1} ***"),
        (re(r#"(?i)(authorization["']?\s*[:=]\s*["']?)[^\s"',]+"#), "${1}***"),
    ]
});

/// One plugin line made safe for both logs: on one line (a line break cannot
/// forge app log lines, such as a start banner the boot analysis anchors on),
/// at most `PLUGIN_LINE_MAX` characters, and with its secrets blanked. A
/// plugin's own messages are meant to be scrubbed already, but its stderr is
/// not, and a proxy URL can carry the viewer's password.
fn scrub_plugin_line(message: &str) -> String {
    let mut line: String = message
        .chars()
        .take(PLUGIN_LINE_MAX)
        .map(|c| if c == '\r' || c == '\n' { ' ' } else { c })
        .collect();
    if message.chars().nth(PLUGIN_LINE_MAX).is_some() {
        line.push_str("...");
    }
    for (pattern, with) in PLUGIN_SECRETS.iter() {
        if let std::borrow::Cow::Owned(changed) = pattern.replace_all(&line, *with) {
            line = changed;
        }
    }
    line
}

/// Whether this plugin line also goes to the app log, under its per-minute
/// budget; once a minute is over, how many lines the last one left out.
fn plugin_app_log_budget(plugin_id: &str, now: Instant) -> (bool, Option<u32>) {
    static SPENT: std::sync::Mutex<Option<std::collections::HashMap<String, (Instant, u32, u32)>>> =
        std::sync::Mutex::new(None);
    let mut guard = SPENT.lock().unwrap_or_else(|e| e.into_inner());
    let entry = guard
        .get_or_insert_with(Default::default)
        .entry(plugin_id.to_string())
        .or_insert((now, 0, 0));
    let mut left_out = None;
    if now.saturating_duration_since(entry.0) >= Duration::from_secs(60) {
        left_out = (entry.2 > 0).then_some(entry.2);
        *entry = (now, 0, 0);
    }
    entry.1 += 1;
    let keep = entry.1 <= PLUGIN_APP_LOG_PER_MINUTE;
    if !keep {
        entry.2 += 1;
    }
    (keep, left_out)
}

#[cfg(test)]
mod plugin_log_tests {
    use super::*;

    #[test]
    fn passwords_in_urls_are_blanked() {
        assert_eq!(
            scrub_plugin_line("proxy http://bob:hunter2@1.2.3.4:8080/x failed"),
            "proxy http://***@1.2.3.4:8080/x failed"
        );
        assert_eq!(
            scrub_plugin_line("a https://u:p@h/x and https://h2/y"),
            "a https://***@h/x and https://h2/y"
        );
        // A password holding the characters that end a host.
        assert_eq!(scrub_plugin_line("via http://bob:pa/ss?#@1.2.3.4:8080/x"), "via http://***@1.2.3.4:8080/x");
        // A proxy written without a scheme.
        assert_eq!(scrub_plugin_line("proxy bob:hunter2@1.2.3.4:8080 down"), "proxy ***@1.2.3.4:8080 down");
        assert_eq!(scrub_plugin_line("proxy=bob:hunter2@1.2.3.4:8080"), "proxy=***@1.2.3.4:8080");
        // Lines without a password are untouched.
        assert_eq!(scrub_plugin_line("relay on https://h/x?a=b"), "relay on https://h/x?a=b");
        assert_eq!(scrub_plugin_line("mail me@example"), "mail me@example");
        assert_eq!(scrub_plugin_line("at 12:30 it ran"), "at 12:30 it ran");
    }

    #[test]
    fn tokens_in_queries_and_headers_are_blanked() {
        assert_eq!(
            scrub_plugin_line("GET https://usher/x.m3u8?sig=abc123&token=%7B%22a%22%7D&p=1"),
            "GET https://usher/x.m3u8?sig=***&token=***&p=1"
        );
        assert_eq!(scrub_plugin_line("u?access_token=zz&x=1"), "u?access_token=***&x=1");
        assert_eq!(scrub_plugin_line("header Bearer abc.def-123 sent"), "header Bearer *** sent");
        assert_eq!(scrub_plugin_line("OAuth 9f8e7d"), "OAuth ***");
        assert!(!scrub_plugin_line(r#"{"Authorization": "Bearer xyz"}"#).contains("xyz"));
        assert!(!scrub_plugin_line("Authorization: abc123").contains("abc123"));
    }

    #[test]
    fn a_line_break_cannot_forge_app_log_lines_and_a_long_line_is_cut() {
        let forged = scrub_plugin_line("ok\n==== StreamNook 9.9.9 started ====\r\nmore");
        assert!(!forged.contains('\n') && !forged.contains('\r'));
        let long = scrub_plugin_line(&"x".repeat(PLUGIN_LINE_MAX + 50));
        assert_eq!(long.chars().count(), PLUGIN_LINE_MAX + 3);
        assert!(long.ends_with("..."));
    }

    #[test]
    fn a_looping_plugin_reaches_the_app_log_at_a_set_rate() {
        let t = Instant::now();
        let id = "test.budget";
        let kept = (0..PLUGIN_APP_LOG_PER_MINUTE + 30).filter(|_| plugin_app_log_budget(id, t).0).count();
        assert_eq!(kept as u32, PLUGIN_APP_LOG_PER_MINUTE);
        assert!(plugin_app_log_budget("test.other", t).0, "each plugin has its own");
        let (keep, left_out) = plugin_app_log_budget(id, t + Duration::from_secs(61));
        assert!(keep);
        assert_eq!(left_out, Some(30), "the next minute says how many were left out");
    }

    #[test]
    fn plugin_levels_map_to_app_levels() {
        assert_eq!(plugin_log_level("error"), log::Level::Error);
        assert_eq!(plugin_log_level("warning"), log::Level::Warn);
        assert_eq!(plugin_log_level("stderr"), log::Level::Warn);
        assert_eq!(plugin_log_level("info"), log::Level::Info);
        assert_eq!(plugin_log_level("debug"), log::Level::Debug);
        assert_eq!(plugin_log_level("something"), log::Level::Info);
    }

    #[test]
    fn playback_unpaused_detects_only_paused_to_active_transition() {
        let paused = json!({ "paused": true });
        let active = json!({ "paused": false });
        assert!(playback_unpaused(Some(&paused), &active));
        assert!(!playback_unpaused(Some(&active), &active));
        assert!(!playback_unpaused(None, &active));
        assert!(!playback_unpaused(Some(&paused), &paused));
    }

    #[cfg(desktop)]
    #[test]
    fn tile_upstream_codec_changed_flags_hevc_or_av1_to_h264_pivots() {
        assert!(tile_upstream_codec_changed(Some("hvc1.1.6.L120.90,mp4a.40.2"), Some("avc1.64002A,mp4a.40.2")));
        assert!(tile_upstream_codec_changed(Some("av01.0.08M.08,mp4a.40.2"), None));
        assert!(tile_upstream_codec_changed(None, Some("hvc1.1.6.L120.90,mp4a.40.2")));
        assert!(!tile_upstream_codec_changed(None, Some("avc1.64002A,mp4a.40.2")));
        assert!(!tile_upstream_codec_changed(Some("avc1.64002A,mp4a.40.2"), Some("avc1.4D401F,mp4a.40.2")));
        assert!(!tile_upstream_codec_changed(Some("avc1.64002A,mp4a.40.2"), None));
    }
}
