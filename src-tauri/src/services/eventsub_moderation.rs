// Dedicated EventSub WebSocket for the moderator view (channel.moderate v2).
//
// Separate from eventsub_service.rs, which is tied to the WATCHED STREAM (raid /
// offline / online / channel.update / hype_train for one broadcaster). This one
// is tied to CHAT: it subscribes channel.moderate for each channel the user has
// a chat open in, driven by the IRC channel refcount in irc_service (join 0->1
// -> subscribe_channel, leave 1->0 -> unsubscribe_channel), exactly like the 7TV
// EventAPI client. One shared connection for the whole app; it self-heals on
// disconnect by re-subscribing the tracked set, and follows Twitch's
// session_reconnect URL without re-subscribing anything. It emits the SAME
// `eventsub://channel-moderate` event the frontend already consumes, so the mod
// log enriches with the acting moderator's identity wherever chat is open
// (single, offline, MultiNook, popout), with no stream required.
//
// Two Twitch-specific behaviors shape the design:
//   * Twitch closes a subscription-less WebSocket ~10s after welcome, so the
//     socket is opened lazily on the first subscribe and dropped when the last
//     channel leaves.
//   * Subscribing channel.moderate for a channel you don't moderate returns 403;
//     we prune that channel from the tracked set so it isn't retried (otherwise a
//     non-mod with chats open would churn reconnects on a sub-less session).

use anyhow::Result;
use futures_util::{SinkExt, StreamExt};
use log::{debug, error, warn};
use serde_json::Value;
use std::collections::HashMap;
use std::sync::{Arc, OnceLock};
use crate::rt::AppHandle;
use tauri::Emitter;
use tokio::sync::{mpsc, RwLock};
use tokio::time::{sleep, timeout, Duration};
use tokio_tungstenite::tungstenite::Message;

use crate::services::eventsub_service::{EventSubService, LiveSession, PendingSession, SeenMessages, SocketOwner};
use crate::services::twitch_service::TwitchService;


#[derive(Clone)]
struct ChannelSub {
    channel_name: String, // lowercase twitch login (chat key)
    broadcaster_id: String,
}

enum Cmd {
    Subscribe(ChannelSub),
    Unsubscribe(String), // channel name
}

struct Service {
    // Desired state: channels with an open chat that we should subscribe (keyed
    // by lowercase channel name). The connection task re-subscribes every entry
    // on each (re)connect, so a dropped socket self-heals.
    subs: Arc<RwLock<HashMap<String, ChannelSub>>>,
    cmd_tx: mpsc::UnboundedSender<Cmd>,
}

static SERVICE: OnceLock<Service> = OnceLock::new();

/// Initialize the singleton. The socket is opened lazily on the first subscribe
/// (Twitch closes a subscription-less connection), so this just wires up the
/// command channel and spawns the background task. Idempotent.
pub fn init(app_handle: AppHandle) {
    if SERVICE.get().is_some() {
        return;
    }
    let (cmd_tx, cmd_rx) = mpsc::unbounded_channel::<Cmd>();
    let subs: Arc<RwLock<HashMap<String, ChannelSub>>> = Arc::new(RwLock::new(HashMap::new()));
    let service = Service {
        subs: subs.clone(),
        cmd_tx,
    };
    // init() runs from the Tauri setup hook, which is OUTSIDE the Tokio runtime,
    // so a bare tokio::spawn panics. Use tauri::async_runtime::spawn (same idiom
    // as seventv_eventapi).
    tauri::async_runtime::spawn(connection_loop(app_handle, subs, cmd_rx));
    let _ = SERVICE.set(service);
}

/// Subscribe channel.moderate for a channel whose chat just opened. Idempotent.
/// Safe to call for every joined channel: if you don't moderate it the Helix sub
/// 403s and the channel is pruned, so it costs one request and never retries.
pub async fn subscribe_channel(channel_name: &str, broadcaster_id: &str) {
    let Some(svc) = SERVICE.get() else {
        return;
    };
    if broadcaster_id.is_empty() {
        return;
    }
    let key = channel_name.to_lowercase();
    let sub = ChannelSub {
        channel_name: key.clone(),
        broadcaster_id: broadcaster_id.to_string(),
    };
    {
        let mut map = svc.subs.write().await;
        if map.contains_key(&key) {
            return; // already tracked (IRC reconnect re-running the hook)
        }
        map.insert(key, sub.clone());
    }
    let _ = svc.cmd_tx.send(Cmd::Subscribe(sub));
    debug!("[EventSub Mod] tracking channel {}", channel_name);
}

/// Stop tracking a channel (last chat consumer left).
pub async fn unsubscribe_channel(channel_name: &str) {
    let Some(svc) = SERVICE.get() else {
        return;
    };
    let key = channel_name.to_lowercase();
    if svc.subs.write().await.remove(&key).is_some() {
        let _ = svc.cmd_tx.send(Cmd::Unsubscribe(key));
    }
}

/// Drop all subscriptions (full chat teardown, e.g. logout / stop()).
pub async fn clear_all() {
    let Some(svc) = SERVICE.get() else {
        return;
    };
    let keys: Vec<String> = {
        let mut map = svc.subs.write().await;
        let ks = map.keys().cloned().collect();
        map.clear();
        ks
    };
    for k in keys {
        let _ = svc.cmd_tx.send(Cmd::Unsubscribe(k));
    }
}

enum SubOutcome {
    Created(String),
    Forbidden, // not a mod (403) or missing scope (401): don't retry this channel
    Transient, // network / 5xx / parse: leave tracked, retry on reconnect
    /// The account's socket limit (429 "websocket transports"): nothing more
    /// is posted, and the socket waits out the limit (`eventsub_budget`).
    OverBudget,
}

/// How one moderation connection ended.
#[derive(Debug, PartialEq, Eq)]
enum ModEnded {
    Closed,
    OverBudget,
}

/// Every topic subscribed per moderated channel. `channel.moderate` is the
/// gate: a 403 there means "not a mod" and prunes the channel. The others
/// need scopes older tokens may lack (`moderator:manage:automod`,
/// `moderator:read:suspicious_users`, `moderator:manage:unban_requests`); a
/// 401/403 on them skips the topic for this session without touching the
/// channel. Unban requests subscribe only `create`: `channel.moderate`
/// already reports approve / deny, which saves a subscription per channel.
const TOPICS: &[(&str, &str)] = &[
    ("channel.moderate", "2"),
    ("automod.message.hold", "2"),
    ("automod.message.update", "2"),
    ("channel.suspicious_user.message", "1"),
    ("channel.suspicious_user.update", "1"),
    ("channel.unban_request.create", "1"),
];

/// Subscribe every topic for one channel. Returns the created ids, or
/// `Forbidden` when the gate topic itself is refused.
async fn subscribe_all(
    broadcaster_id: &str,
    moderator_user_id: &str,
    session_id: &str,
) -> Result<Vec<String>, SubOutcome> {
    let mut ids = Vec::new();
    let mut optional_failed = false;
    for (i, (topic, version)) in TOPICS.iter().enumerate() {
        match create_subscription(topic, version, broadcaster_id, moderator_user_id, session_id).await {
            SubOutcome::Created(id) => ids.push(id),
            SubOutcome::OverBudget => return Err(SubOutcome::OverBudget),
            SubOutcome::Forbidden if i == 0 => return Err(SubOutcome::Forbidden),
            SubOutcome::Transient if i == 0 => return Err(SubOutcome::Transient),
            // A blip on an optional topic: noted, so the channel is retried whole.
            SubOutcome::Transient => optional_failed = true,
            _ => {} // optional topic unavailable (scope); keep going
        }
    }
    if optional_failed {
        // Undo the rest, so the retry posts every topic once and none twice.
        for id in &ids {
            delete_subscription(id).await;
        }
        return Err(SubOutcome::Transient);
    }
    Ok(ids)
}

/// The first wait before a channel whose subscribe failed on a blip is tried
/// again on the same socket, doubling up to `SUBSCRIBE_RETRY_MAX`.
const SUBSCRIBE_RETRY_MIN: Duration = Duration::from_secs(15);
const SUBSCRIBE_RETRY_MAX: Duration = Duration::from_secs(300);

/// POST one EventSub subscription bound to this websocket session.
async fn create_subscription(
    sub_type: &str,
    version: &str,
    broadcaster_id: &str,
    moderator_user_id: &str,
    session_id: &str,
) -> SubOutcome {
    if broadcaster_id.is_empty() || moderator_user_id.is_empty() {
        return SubOutcome::Transient;
    }
    let token = match TwitchService::get_token().await {
        Ok(t) => t,
        Err(_) => return SubOutcome::Transient,
    };
    let client_id = env!("TWITCH_APP_CLIENT_ID");
    let client = crate::services::http::client().clone();
    let body = serde_json::json!({
        "type": sub_type,
        "version": version,
        "condition": {
            "broadcaster_user_id": broadcaster_id,
            "moderator_user_id": moderator_user_id
        },
        "transport": { "method": "websocket", "session_id": session_id }
    });
    let resp = match client
        .post("https://api.twitch.tv/helix/eventsub/subscriptions")
        .header("Client-ID", client_id)
        .header("Authorization", format!("Bearer {}", token))
        .header("Content-Type", "application/json")
        .json(&body)
        .send()
        .await
    {
        Ok(r) => r,
        Err(_) => return SubOutcome::Transient,
    };
    let status = resp.status().as_u16();
    if resp.status().is_success() {
        let id = resp.json::<Value>().await.ok().and_then(|j| {
            j.pointer("/data/0/id")
                .and_then(|v| v.as_str())
                .map(String::from)
        });
        match id {
            Some(id) => {
                debug!(
                    "[EventSub Mod] subscribed {} for {}",
                    sub_type, broadcaster_id
                );
                SubOutcome::Created(id)
            }
            None => SubOutcome::Transient,
        }
    } else if status == 429 && {
        let body = resp.text().await.unwrap_or_default();
        crate::services::eventsub_budget::is_transport_limit(status, &body)
    } {
        debug!("[EventSub Mod] {} for {} refused by the socket limit", sub_type, broadcaster_id);
        SubOutcome::OverBudget
    } else if status == 403 || status == 401 {
        debug!(
            "[EventSub Mod] {} not authorized for {} (HTTP {}), skipping",
            sub_type, broadcaster_id, status
        );
        SubOutcome::Forbidden
    } else {
        debug!(
            "[EventSub Mod] {} subscribe for {} failed (HTTP {})",
            sub_type, broadcaster_id, status
        );
        SubOutcome::Transient
    }
}

async fn delete_subscription(sub_id: &str) {
    let Ok(token) = TwitchService::get_token().await else {
        return;
    };
    let client_id = env!("TWITCH_APP_CLIENT_ID");
    let client = crate::services::http::client().clone();
    let _ = client
        .delete(format!(
            "https://api.twitch.tv/helix/eventsub/subscriptions?id={}",
            sub_id
        ))
        .header("Client-ID", client_id)
        .header("Authorization", format!("Bearer {}", token))
        .send()
        .await;
}

async fn connection_loop(
    app_handle: AppHandle,
    subs: Arc<RwLock<HashMap<String, ChannelSub>>>,
    mut cmd_rx: mpsc::UnboundedReceiver<Cmd>,
) {
    let mut budget_retry = crate::services::eventsub_budget::OVER_BUDGET_MIN_SECS;
    // Backs off like the other two sockets, so a network that keeps failing
    // cannot spin a reconnect every 5 s.
    let mut retry_secs = crate::services::eventsub_service::RECONNECT_MIN_SECS;
    loop {
        // Don't hold an idle socket: Twitch closes a subscription-less session
        // ~10s after welcome. Wait for the first channel before connecting.
        if subs.read().await.is_empty() {
            match cmd_rx.recv().await {
                Some(Cmd::Subscribe(_)) => {} // queued channel is in `subs`; connect
                Some(Cmd::Unsubscribe(_)) => continue,
                None => return,
            }
            if subs.read().await.is_empty() {
                continue;
            }
        }

        let started = std::time::Instant::now();
        let ended = match connect_and_run(&app_handle, &subs, &mut cmd_rx).await {
            Ok(ended) => ended,
            Err(e) => {
                error!("[EventSub Mod] connection ended: {}", e);
                ModEnded::Closed
            }
        };

        if ended == ModEnded::OverBudget {
            let (wait, next) = crate::services::eventsub_budget::over_budget_wait(budget_retry);
            budget_retry = next;
            if crate::services::eventsub_budget::note_over_budget(SocketOwner::Moderation) {
                crate::services::eventsub_budget::log_episode("moderation", wait);
            }
            // Chats opening or closing meanwhile only change what the next
            // attempt subscribes; the last one closing ends the wait.
            let waited = crate::services::eventsub_budget::wait(wait);
            tokio::pin!(waited);
            loop {
                tokio::select! {
                    _ = &mut waited => break,
                    cmd = cmd_rx.recv() => {
                        if cmd.is_none() {
                            return;
                        }
                        if subs.read().await.is_empty() {
                            break;
                        }
                    }
                }
            }
            continue;
        }
        budget_retry = crate::services::eventsub_budget::OVER_BUDGET_MIN_SECS;

        // Only reconnect if channels still want coverage.
        if !subs.read().await.is_empty() {
            let healthy = started.elapsed() >= crate::services::eventsub_service::HEALTHY_CONNECTION;
            let (wait, next) = crate::services::eventsub_service::reconnect_backoff(retry_secs, healthy);
            retry_secs = next;
            sleep(Duration::from_secs(wait)).await;
            debug!("[EventSub Mod] reconnecting...");
        }
    }
}

async fn connect_and_run(
    app_handle: &AppHandle,
    subs: &Arc<RwLock<HashMap<String, ChannelSub>>>,
    cmd_rx: &mut mpsc::UnboundedReceiver<Cmd>,
) -> Result<ModEnded> {
    let (ws, session) = EventSubService::open_session(crate::services::eventsub_service::session_url()).await?;
    let (mut write, mut read) = ws.split();
    let mut session_id = session.id;
    let mut keepalive_secs = session.keepalive_timeout_seconds.unwrap_or(30);
    debug!("[EventSub Mod] connected (session {})", session_id);
    // Registered before the first subscribe, so the watch socket's connect
    // cleanup never deletes what this session creates.
    let mut live = LiveSession::open(SocketOwner::Moderation, &session_id);

    // The moderator_user_id condition = the authenticated user.
    let moderator_user_id = TwitchService::get_user_info()
        .await
        .map(|u| u.id)
        .unwrap_or_default();

    // Active subscription ids for THIS session, keyed by channel name.
    let mut active: HashMap<String, Vec<String>> = HashMap::new();
    // A channel wanted but not subscribed after a blip (a 429, a network error)
    // is tried again on this socket, rather than left without mod events,
    // AutoMod holds or low-trust rows until the socket happens to cycle.
    let mut retry_due: Option<tokio::time::Instant> = None;
    let mut retry_wait = SUBSCRIBE_RETRY_MIN;

    // (Re)subscribe the full desired set (covers reconnect + channels added while
    // the socket was down). Prune channels we don't moderate.
    {
        let snapshot: Vec<ChannelSub> = subs.read().await.values().cloned().collect();
        for sub in snapshot {
            match subscribe_all(&sub.broadcaster_id, &moderator_user_id, &session_id).await {
                Ok(ids) => {
                    active.insert(sub.channel_name.clone(), ids);
                }
                Err(SubOutcome::Forbidden) => {
                    subs.write().await.remove(&sub.channel_name);
                }
                // The socket limit: the rest would meet it too. Closed now
                // rather than left for Twitch to drop, subscription-less.
                Err(SubOutcome::OverBudget) if active.is_empty() => {
                    let _ = write.send(Message::Close(None)).await;
                    return Ok(ModEnded::OverBudget);
                }
                Err(_) => {
                    retry_due.get_or_insert_with(|| tokio::time::Instant::now() + retry_wait);
                }
            }
        }
    }
    if !active.is_empty() {
        live.mark_subscribed();
        if crate::services::eventsub_budget::note_room(SocketOwner::Moderation) {
            crate::services::eventsub_budget::log_room("moderation");
        }
    }

    // If nothing is (or can be) subscribed, drop the socket rather than let
    // Twitch close it on the idle timeout.
    if active.is_empty() && subs.read().await.is_empty() {
        return Ok(ModEnded::Closed);
    }

    // The new connection Twitch asked for, opening while this one keeps
    // delivering. Twitch's rule: close the old one only after the new
    // welcome arrives; the subscriptions carry over, so nothing is re-posted.
    let mut migrating: Option<PendingSession> = None;
    let mut seen = SeenMessages::new();

    loop {
        let read_timeout = Duration::from_secs(keepalive_secs + 10);
        tokio::select! {
            read_res = timeout(read_timeout, read.next()) => {
                match read_res {
                    Err(_) => {
                        warn!("[EventSub Mod] no frames in {}s, reconnecting", read_timeout.as_secs());
                        return Ok(ModEnded::Closed);
                    }
                    Ok(None) => return Ok(ModEnded::Closed),
                    Ok(Some(Ok(Message::Text(txt)))) => {
                        if let Some(url) = handle_text(&txt, app_handle, &mut seen) {
                            if migrating.is_none() {
                                debug!("[EventSub Mod] server asked to reconnect, moving to the new URL");
                                migrating = Some(Box::pin(EventSubService::open_session(url)));
                            }
                        }
                    }
                    Ok(Some(Ok(Message::Ping(d)))) => {
                        write.send(Message::Pong(d)).await?;
                    }
                    Ok(Some(Ok(Message::Close(_)))) => return Ok(ModEnded::Closed),
                    Ok(Some(Err(e))) => return Err(e.into()),
                    Ok(Some(Ok(_))) => {}
                }
            }
            moved = async { migrating.as_mut().expect("guarded by is_some").await }, if migrating.is_some() => {
                migrating = None;
                match moved {
                    Ok((ws, session)) => {
                        let _ = write.send(Message::Close(None)).await;
                        (write, read) = ws.split();
                        keepalive_secs = session.keepalive_timeout_seconds.unwrap_or(keepalive_secs);
                        if session.id != session_id {
                            // Register the new id before the old guard drops.
                            live = live.moved(SocketOwner::Moderation, &session.id);
                            session_id = session.id;
                        }
                        debug!("[EventSub Mod] moved to the reconnect URL, subscriptions carried over");
                    }
                    Err(e) => {
                        warn!("[EventSub Mod] reconnect URL failed, staying on the old connection until it closes: {}", e);
                    }
                }
            }
            _ = async { tokio::time::sleep_until(retry_due.expect("guarded by is_some")).await }, if retry_due.is_some() => {
                retry_due = None;
                let missing: Vec<ChannelSub> = subs
                    .read()
                    .await
                    .values()
                    .filter(|s| !active.contains_key(&s.channel_name))
                    .cloned()
                    .collect();
                let mut failed = false;
                for sub in missing {
                    match subscribe_all(&sub.broadcaster_id, &moderator_user_id, &session_id).await {
                        Ok(ids) => {
                            if active.is_empty() {
                                live.mark_subscribed();
                            }
                            active.insert(sub.channel_name.clone(), ids);
                        }
                        Err(SubOutcome::Forbidden) => { subs.write().await.remove(&sub.channel_name); }
                        // The socket limit: the rest would meet it too.
                        Err(SubOutcome::OverBudget) => { failed = true; break; }
                        Err(_) => failed = true,
                    }
                }
                if failed {
                    retry_wait = (retry_wait * 2).min(SUBSCRIBE_RETRY_MAX);
                    retry_due = Some(tokio::time::Instant::now() + retry_wait);
                    debug!("[EventSub Mod] a channel's subscribe failed again; next try in {}s", retry_wait.as_secs());
                } else {
                    retry_wait = SUBSCRIBE_RETRY_MIN;
                }
            }
            cmd = cmd_rx.recv() => {
                match cmd {
                    Some(Cmd::Subscribe(sub)) => {
                        if !active.contains_key(&sub.channel_name) {
                            match subscribe_all(&sub.broadcaster_id, &moderator_user_id, &session_id).await {
                                Ok(ids) => {
                                    if active.is_empty() {
                                        live.mark_subscribed();
                                    }
                                    active.insert(sub.channel_name.clone(), ids);
                                }
                                Err(SubOutcome::Forbidden) => { subs.write().await.remove(&sub.channel_name); }
                                Err(_) => {
                                    retry_due.get_or_insert_with(|| tokio::time::Instant::now() + retry_wait);
                                }
                            }
                        }
                    }
                    Some(Cmd::Unsubscribe(name)) => {
                        if let Some(ids) = active.remove(&name) {
                            for id in ids {
                                delete_subscription(&id).await;
                            }
                        }
                        if subs.read().await.is_empty() {
                            return Ok(ModEnded::Closed); // no channels left; drop the socket
                        }
                    }
                    None => return Ok(ModEnded::Closed),
                }
            }
        }
    }
}

/// Handle one server frame. Returns the reconnect URL when Twitch sends
/// `session_reconnect`.
fn handle_text(txt: &str, app_handle: &AppHandle, seen: &mut SeenMessages) -> Option<String> {
    let Ok(v) = serde_json::from_str::<Value>(txt) else {
        return None;
    };
    match v
        .pointer("/metadata/message_type")
        .and_then(|s| s.as_str())
        .unwrap_or("")
    {
        "notification" => {
            let message_id = v.pointer("/metadata/message_id").and_then(|s| s.as_str()).unwrap_or("");
            if !seen.first_time(message_id) {
                debug!("[EventSub Mod] dropped a repeated notification {}", message_id);
                return None;
            }
            let sub_type = v
                .pointer("/metadata/subscription_type")
                .and_then(|s| s.as_str())
                .unwrap_or("");
            let Some(event) = v.pointer("/payload/event") else {
                return None;
            };
            match sub_type {
                "channel.moderate" => {
                    // Same event name the stream EventSub service used; the main
                    // window and each popout feed their own mod-log store.
                    let _ = app_handle.emit("eventsub://channel-moderate", event);
                    // The phones' Moderation sheet reads the room's log from Rust.
                    let sent_at_ms = v
                        .pointer("/metadata/message_timestamp")
                        .and_then(|s| s.as_str())
                        .and_then(|s| chrono::DateTime::parse_from_rfc3339(s).ok())
                        .map(|t| t.timestamp_millis());
                    crate::services::room_mod_log::on_moderate_event(event, sent_at_ms);
                    #[cfg(any(desktop, target_os = "android"))]
                    crate::services::chat_restriction::on_moderate(event, v.pointer("/metadata/message_timestamp").and_then(Value::as_str));
                    // An approve, deny or unban settles a pending unban request.
                    crate::services::unban_requests::on_moderate(event);
                }
                "channel.unban_request.create" => {
                    crate::services::unban_requests::on_create(event);
                }
                "automod.message.hold" => {
                    if let Some(row) = crate::services::automod_queue::AutomodQueue::from_hold_event(event) {
                        // The phones draw it inline in chat, where it arrived.
                        let frame = crate::services::automod_queue::row_frame(&row, None).to_string();
                        let channel = row.channel.clone();
                        let announced = row.clone();
                        // Queued first: a shell that reads the queue on this event finds the row.
                        crate::services::automod_queue::AutomodQueue::hold(row);
                        let _ = app_handle.emit("eventsub://automod-hold", &announced);
                        tauri::async_runtime::spawn(async move {
                            crate::services::irc_service::ship_channel_frame(&channel, frame).await;
                        });
                    }
                }
                "automod.message.update" => {
                    if let Some(row) = crate::services::automod_queue::AutomodQueue::update_row(event) {
                        let moderator = event.pointer("/moderator_user_name").and_then(|x| x.as_str());
                        // Who decided, by id: a shell tells its own decision from another
                        // moderator's even when this echo lands before its own request answers.
                        let moderator_id = event.pointer("/moderator_user_id").and_then(|x| x.as_str());
                        let _ = app_handle.emit(
                            "eventsub://automod-update",
                            serde_json::json!({
                                "channel": row.channel,
                                "message_id": row.message_id,
                                "status": row.status,
                                "moderator": moderator,
                                "moderator_user_id": moderator_id,
                                "line": crate::services::automod_queue::resolved_line(&row),
                            }),
                        );
                        let frame = crate::services::automod_queue::row_frame(&row, moderator).to_string();
                        let channel = row.channel.clone();
                        tauri::async_runtime::spawn(async move {
                            crate::services::irc_service::ship_channel_frame(&channel, frame).await;
                        });
                    }
                }
                "channel.suspicious_user.message" => {
                    let status = crate::services::suspicious_users::SuspiciousUsers::note(event);
                    // Restricted users never reach IRC: their message enters chat
                    // through the ordinary publish path (rule engine stamps it).
                    if status.as_deref() == Some("restricted") {
                        if let Some(msg) = crate::services::suspicious_users::SuspiciousUsers::synthesize(event) {
                            tauri::async_runtime::spawn(async move {
                                crate::services::providers::publish_chat_message(&msg).await;
                            });
                        }
                    }
                }
                "channel.suspicious_user.update" => {
                    let status = crate::services::suspicious_users::SuspiciousUsers::note(event);
                    let _ = app_handle.emit(
                        "eventsub://suspicious-user-update",
                        serde_json::json!({
                            "channel": event.pointer("/broadcaster_user_login").and_then(|x| x.as_str()).map(|s| s.to_lowercase()),
                            "user_id": event.pointer("/user_id").and_then(|x| x.as_str()),
                            "user_login": event.pointer("/user_login").and_then(|x| x.as_str()),
                            "status": status,
                            "moderator": event.pointer("/moderator_user_name").and_then(|x| x.as_str()),
                        }),
                    );
                }
                _ => {}
            }
            None
        }
        "session_reconnect" => {
            debug!("[EventSub Mod] server requested reconnect");
            let payload = v.get("payload").cloned().unwrap_or_default();
            let url = EventSubService::reconnect_url(payload).ok().flatten();
            if url.is_none() {
                warn!("[EventSub Mod] session_reconnect without a usable URL: {}", txt);
            }
            url
        }
        "revocation" => {
            warn!("[EventSub Mod] subscription revoked: {}", txt);
            None
        }
        _ => None, // session_keepalive, etc.
    }
}
