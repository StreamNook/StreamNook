//! Kick chat adapter.
//!
//! Reads a channel's live chat over Kick's public Pusher WebSocket (the same
//! socket the website uses) and normalizes each message into the shared
//! `ChatMessage`, published onto the local-WS bus via `publish_chat_message`.
//! Anonymous: no Kick login is needed to read. Sending (official OAuth API) is
//! a later step; `send_capability` reports read-only for now.
//!
//! Flow: resolve the chatroom id from `kick.com/api/v2/channels/{slug}`, ask
//! Kick's realtime negotiation for the current Pusher app, connect, subscribe to
//! `chatrooms.{id}.v2`, and decode the (double-encoded)
//! `App\Events\ChatMessageEvent` payload.

use super::kick_emotes;
pub use super::kick_door::{moderate_classified, send_classified, KickModeration, KickOutcome};
use super::{
    app_handle, dec_bridge_users, inc_bridge_users, key, publish_chat_message, publish_frame,
    ChatProvider, SendCapability, SendOutcome,
};
use crate::models::chat_layout::{
    Badge, ChatMessage, LayoutResult, MessageMetadata, MessageSegment, ReplyInfo,
};
use crate::services::i18n;
use crate::services::seventv_eventapi;
use crate::utils::capped::{capped, put_keeping, Capped};
use anyhow::{anyhow, Result};
use async_trait::async_trait;
use futures::{SinkExt, StreamExt};
use serde_json::{json, Value};
use sn_i18n::FluentValue;
use std::collections::{HashMap, HashSet};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::OnceLock;
use std::time::{Duration, Instant};
use tokio::sync::{oneshot, Mutex};
use tokio::task::JoinHandle;
use tokio::time::timeout;
use tokio_tungstenite::{connect_async, tungstenite::Message};

// Kick hands out its realtime app through a negotiation endpoint (the website
// offers Pusher and Centrifugo; a Pusher-only offer still gets a Pusher app).
// The key rotates, and a retired key is refused outright with close 4001 "App
// key ... not in this cluster", so the key is asked for, not baked in. The
// fallback is only for when the endpoint itself cannot be reached.
const REALTIME_NEGOTIATE_URL: &str = "https://web.kick.com/api/v1/realtime/connection";
const PUSHER_FALLBACK_KEY: &str = "34bf7a0ff419a2a775b9";
const PUSHER_FALLBACK_CLUSTER: &str = "us2";
const PUSHER_APP_TTL: Duration = Duration::from_secs(30 * 60);
// Pusher's idle activity timeout is ~120s; ping before then.
const READ_TIMEOUT_SECS: u64 = 100;
/// Pusher's pong deadline (the protocol's own 30 s, as pusher-js keeps it): a
/// ping with nothing back in this long means the socket is dead. A socket that
/// died while the phone slept, or across a Wi-Fi to cellular switch, still
/// takes the ping's write, so without this a room sat connected and silent
/// until TCP gave up, many minutes later (SN-287).
const PONG_TIMEOUT_SECS: u64 = 30;

/// How long the read loop waits for the next frame: the idle mark, or the pong
/// deadline once a ping is out.
fn read_wait(ping_out: bool) -> Duration {
    read_wait_with_idle(ping_out, READ_TIMEOUT_SECS)
}

fn read_wait_with_idle(ping_out: bool, idle_secs: u64) -> Duration {
    Duration::from_secs(if ping_out { PONG_TIMEOUT_SECS } else { idle_secs })
}

const CONNECT_TIMEOUT: Duration = Duration::from_secs(15);
const WRITE_TIMEOUT: Duration = Duration::from_secs(10);
const SUBSCRIBE_CONFIRM_TIMEOUT: Duration = Duration::from_secs(15);

/// Parse a Pusher `data` field that may be either an object or a double-encoded JSON string.
fn parse_pusher_data(frame: &Value) -> Option<Value> {
    match frame.get("data")? {
        Value::String(s) => serde_json::from_str::<Value>(s).ok(),
        other @ Value::Object(_) => Some(other.clone()),
        _ => None,
    }
}

/// Extract a Pusher numeric error code from a `pusher:error` frame's `data`.
fn pusher_error_code(frame: &Value) -> Option<u16> {
    let data = parse_pusher_data(frame)?;
    let code = data.get("code")?;
    code.as_u64()
        .or_else(|| code.as_str().and_then(|s| s.parse::<u64>().ok()))
        .and_then(|n| u16::try_from(n).ok())
}

/// Whether a `pusher:error` frame requires tearing down and reconnecting the
/// Kick chatroom socket. Per Pusher WS v7, 4000-4299 are connection-fatal or
/// reconnect codes; >= 4300 or `None` after chatroom subscribe are non-fatal
/// unless explicitly scoped to the chatroom channel itself (SN-741).
fn is_fatal_pusher_error(
    code: Option<u16>,
    sub_confirmed: bool,
    frame_channel: Option<&str>,
    chatroom_channel: &str,
) -> bool {
    if code.is_some_and(|c| (4000..4300).contains(&c)) {
        return true;
    }
    if !sub_confirmed {
        return true;
    }
    frame_channel.is_some_and(|ch| ch == chatroom_channel)
}

/// Whether a Pusher frame confirms subscription to `chatroom_channel`.
/// Raw Pusher WS v7 sends `pusher_internal:subscription_succeeded` over the
/// wire (SDKs translate that to `pusher:subscription_succeeded`).
fn is_chatroom_sub_confirmed(frame: &Value, chatroom_channel: &str) -> bool {
    let event = frame.get("event").and_then(|e| e.as_str()).unwrap_or("");
    let channel = frame.get("channel").and_then(|c| c.as_str());
    channel == Some(chatroom_channel)
        && (matches!(
            event,
            "pusher_internal:subscription_succeeded" | "pusher:subscription_succeeded"
        ) || event.starts_with("App\\Events\\"))
}

/// Wakes every Kick socket to ping at once (see `probe_sockets`).
static PROBE: tokio::sync::Notify = tokio::sync::Notify::const_new();

/// The app came back to the front: every Kick room asks Pusher now whether its
/// socket survived the time away, so a dead one is replaced within the pong
/// deadline instead of after its idle mark (which a sleeping phone's clock
/// does not advance).
pub fn probe_sockets() {
    PROBE.notify_waiters();
}
const RECONNECT_DELAY_SECS: u64 = 3;
const RECONNECT_MAX_SECS: u64 = 60;
/// A session that lived this long resets the backoff.
const HEALTHY_SESSION: Duration = Duration::from_secs(60);

/// The wait before the next reconnect after `failures` short sessions in a row:
/// 3 s doubling to a minute, so a dead network cannot spin a reconnect every 3 s.
fn reconnect_delay(failures: u32) -> Duration {
    Duration::from_secs((RECONNECT_DELAY_SECS << failures.min(5)).min(RECONNECT_MAX_SECS))
}

static FALLBACK_SEQ: AtomicU64 = AtomicU64::new(0);

/// Prefix of an id made up here for a row Kick sent without one. Such an id
/// changes on every load, so it can never dedupe anything.
pub const KICK_LOCAL_ID: &str = "kick-local-";

/// What the connected account is IN a given channel. One request answers all of
/// it, so it is fetched and cached together rather than per-question.
#[derive(Clone, Default, serde::Serialize)]
pub struct KickViewerState {
    pub can_moderate: bool,
    /// When we started following, if we do. Drives whether a followers-only
    /// requirement actually gates us.
    pub following_since: Option<String>,
    pub subscribed_for: i64,
}

/// Cached viewer state per channel, with the time each was taken. Negatives are
/// cached too, so a probe that fails (signed out, bot-defense block) backs off
/// for the full window instead of retrying on every render.
static KICK_CAN_MOD: OnceLock<std::sync::Mutex<Capped<(KickViewerState, Instant)>>> = OnceLock::new();
const MOD_TTL: Duration = Duration::from_secs(300);

fn mod_cache() -> &'static std::sync::Mutex<Capped<(KickViewerState, Instant)>> {
    KICK_CAN_MOD.get_or_init(|| std::sync::Mutex::new(capped()))
}

struct Connection {
    consumers: HashSet<String>,
    // None while the chatroom id is still resolving; Some once the stream task is
    // spawned. Reserving the slot (task None) before the slow resolve stops a
    // concurrent connect for the same slug from spinning a second resolver.
    task: Option<JoinHandle<()>>,
}

pub struct KickProvider {
    // Active stream tasks keyed by lowercase slug.
    conns: Mutex<HashMap<String, Connection>>,
    // Default client for the official api.kick.com OAuth chat send. The
    // Cloudflare-gated kick.com READS can't use reqwest at all (its TLS
    // fingerprint is 403'd), so those go through the hidden webview resolver.
    http: reqwest::Client,
}

impl KickProvider {
    pub fn new() -> Self {
        Self {
            conns: Mutex::new(HashMap::new()),
            // A clone of the shared default-config client: same behaviour as a
            // fresh `Client::new()`, one pool fewer.
            http: crate::services::http::client_unbounded().clone(),
        }
    }
}

#[async_trait]
impl ChatProvider for KickProvider {
    fn id(&self) -> &'static str {
        "kick"
    }

    fn open_channel_count(&self) -> Option<usize> {
        self.conns.try_lock().ok().map(|c| c.len())
    }

    async fn channels_held_by(&self, window: &str) -> Vec<String> {
        let conns = self.conns.lock().await;
        super::held_by_label(conns.iter().map(|(slug, conn)| (slug, &conn.consumers)), window)
    }

    async fn held_by_other_than(&self, channel: &str, label: &str) -> bool {
        let conns = self.conns.lock().await;
        super::held_by_another(conns.get(&channel.to_lowercase()).map(|conn| &conn.consumers), label)
    }

    async fn connect(&self, channel: &str, window: &str) -> Result<()> {
        let slug = channel.to_lowercase();
        {
            let mut conns = self.conns.lock().await;
            if let Some(conn) = conns.get_mut(&slug) {
                let dead = conn.task.as_ref().is_some_and(|t| t.is_finished());
                if !dead {
                    // Already connected or connecting: record the consumer and probe
                    // open sockets so a silent/wedged Pusher connection recycles (SN-741).
                    conn.consumers.insert(window.to_string());
                    if conn.task.is_some() {
                        probe_sockets();
                    }
                    return Ok(());
                }
                // A previous stream task exited unexpectedly: release its stale
                // resources and keep existing consumers while respawning below.
                let mut consumers = conns.remove(&slug).map(|c| c.consumers).unwrap_or_default();
                dec_bridge_users();
                kick_emotes::release(&slug);
                consumers.insert(window.to_string());
                conns.insert(slug.clone(), Connection { consumers, task: None });
                kick_emotes::open(&slug);
            } else {
                // Reserve the slot (task None) before the slow resolve so a concurrent
                // connect for this slug doesn't spin a second resolver webview.
                let mut consumers = HashSet::new();
                consumers.insert(window.to_string());
                conns.insert(slug.clone(), Connection { consumers, task: None });
                kick_emotes::open(&slug);
            }
        }

        // Count this pending connection as a bridge user IMMEDIATELY - before the
        // slow (hidden-webview) resolve. Otherwise there's a multi-second window
        // where the shared local-WS bridge is up but BRIDGE_USERS is still 0, so a
        // concurrent Twitch start_chat sees "no providers" and does a FULL stop()
        // that tears the bridge down and moves its port, refusing every open
        // socket (the Twitch<->Kick "clash"). Counting now makes that start_chat
        // do a soft IRC-only restart that preserves the bridge instead.
        inc_bridge_users();

        // Resolve the chatroom id (+ meta, sub badges, native emotes) outside the
        // lock. One plain request with browser headers handles this in the normal
        // case; the hidden webview is the fallback for when the edge challenges
        // us, and it stays deliberately light (fetch at document-start, close the
        // moment the data is in).
        let resolved = resolve_channel(&slug).await;
        let chatroom_id = match resolved {
            Ok(id) => id,
            Err(e) => {
                // Resolution failed: release the bridge-user count we took above
                // and free the reserved slot so a retry can run.
                dec_bridge_users();
                let mut conns = self.conns.lock().await;
                conns.remove(&slug);
                kick_emotes::release(&slug);
                seventv_eventapi::unsubscribe_channel_on(&slug, "kick").await;
                return Err(e);
            }
        };

        let task = {
            let slug_for_task = slug.clone();
            tokio::spawn(async move { run_connection(slug_for_task, chatroom_id).await })
        };
        // Attach the task to the reserved slot. If a racing connect already filled
        // it, or every consumer left while resolving, abort this task so there's
        // exactly one stream per slug.
        let mut conns = self.conns.lock().await;
        match conns.get_mut(&slug) {
            Some(conn) if conn.task.is_none() => conn.task = Some(task),
            _ => {
                task.abort();
                dec_bridge_users();
            }
        }
        Ok(())
    }

    async fn disconnect(&self, channel: &str, window: &str) -> Result<()> {
        let slug = channel.to_lowercase();
        let mut conns = self.conns.lock().await;
        let drop_it = if let Some(conn) = conns.get_mut(&slug) {
            conn.consumers.remove(window);
            conn.consumers.is_empty()
        } else {
            false
        };
        if drop_it {
            if let Some(conn) = conns.remove(&slug) {
                // The bridge-user count is taken at connect() reservation (before
                // the resolve). A LIVE connection (task Some) is released here; a
                // still-resolving one (task None) is released by connect()'s own
                // attach/failure path when it finds the slot gone, so we must not
                // double-release it here.
                if let Some(task) = conn.task {
                    task.abort();
                    dec_bridge_users();
                }
            }
            crate::services::chat_history::ChatHistory::clear_channel(&key::make_key("kick", &slug));
            // Nobody is watching this channel any more, so its cached room state
            // must go too: a rejoin re-seeds it, and keeping it would replay stale
            // modes to the next client that attaches.
            crate::services::irc_service::remove_provider_room_state(&key::make_key("kick", &slug))
                .await;
            // And its live 7TV feed: nothing reads this channel's set now. Marked
            // left first, so a resolve finishing now subscribes to nothing.
            kick_emotes::release(&slug);
            crate::services::seventv_eventapi::unsubscribe_channel_on(&slug, "kick").await;
        }
        Ok(())
    }

    async fn release_window(&self, window: &str) {
        let mut dropped: Vec<String> = Vec::new();
        let mut conns = self.conns.lock().await;
        conns.retain(|slug, conn| {
            if !conn.consumers.remove(window) || !conn.consumers.is_empty() {
                return true;
            }
            // Same discipline as disconnect(): a LIVE connection (task Some) is
            // released here; a still-resolving one (task None) is released by
            // connect()'s own attach/failure path when it finds the slot gone, so
            // we must not double-release it. Either way the slot goes.
            if let Some(task) = conn.task.take() {
                task.abort();
                dec_bridge_users();
                log::debug!("[Kick] released '{}' with window '{}'", slug, window);
            }
            crate::services::chat_history::ChatHistory::clear_channel(&key::make_key("kick", slug));
            kick_emotes::release(slug);
            dropped.push(slug.clone());
            false
        });
        // Outside the retain closure, which is synchronous.
        drop(conns);
        for slug in dropped {
            crate::services::irc_service::remove_provider_room_state(&key::make_key("kick", &slug))
                .await;
            crate::services::seventv_eventapi::unsubscribe_channel_on(&slug, "kick").await;
        }
    }

    async fn send(&self, channel: &str, text: &str, reply_to: Option<&str>) -> Result<SendOutcome> {
        let slug = channel.to_lowercase();
        let drop = |reason: &str| SendOutcome {
            message_id: None,
            is_sent: false,
            drop_reason: Some(reason.to_string()),
        };

        let Some(token) = crate::services::kick_auth_service::access_token().await else {
            return Ok(drop(&i18n::t("rs-kick-connect-to-send")));
        };
        // The official chat API addresses the channel by its numeric broadcaster
        // user id, which we captured into the channel metadata during resolve.
        let Some(broadcaster_user_id) = channel_meta(&slug).and_then(|m| m.user_id) else {
            return Ok(drop(&i18n::t("rs-kick-channel-not-resolved")));
        };

        // Kick renders a native emote only from its `[emote:id:name]` token, so
        // bare names picked from the emote picker are tokenized on the way out.
        let content = super::kick_emotes::inline_native_emotes(&slug, text);

        let mut body = json!({
            "broadcaster_user_id": broadcaster_user_id,
            "content": content,
            "type": "user",
        });
        // Kick replies carry the parent message's UUID; the API renders the reply chip.
        if let Some(parent) = reply_to.filter(|s| !s.is_empty()) {
            body["reply_to_message_id"] = json!(parent);
        }

        let resp = self
            .http
            .post("https://api.kick.com/public/v1/chat")
            .bearer_auth(&token)
            .json(&body)
            .send()
            .await?;
        if !resp.status().is_success() {
            let status = resp.status();
            let body = resp.text().await.unwrap_or_default();
            log::warn!("[Kick] send failed (HTTP {}): {}", status, body);
            return Ok(drop(&i18n::t_args(
                "rs-kick-send-failed",
                &[("status", FluentValue::from(status.to_string()))],
            )));
        }
        // A typed send counts toward Kick's pace for automated posts and is
        // never refused by it; the result below is exactly what it was.
        if let Some(account) = crate::services::kick_auth_service::account_id() {
            crate::services::provider_pace::provider_record_typed(
                &format!("kick:{account}"),
                &key::make_key("kick", &slug),
                text,
            );
        }
        let v: Value = resp.json().await.unwrap_or(Value::Null);
        let message_id = v
            .pointer("/data/message_id")
            .and_then(|x| x.as_str())
            .map(String::from);
        Ok(SendOutcome {
            message_id,
            is_sent: true,
            drop_reason: None,
        })
    }

    async fn send_capability(&self, _channel: &str) -> SendCapability {
        if crate::services::kick_auth_service::is_connected() {
            SendCapability::Sendable
        } else {
            SendCapability::NeedsLogin
        }
    }
}

#[cfg(test)]
mod held_claims_tests {
    use super::*;

    fn connection(labels: &[&str]) -> Connection {
        Connection { consumers: labels.iter().map(|s| s.to_string()).collect(), task: None }
    }

    #[tokio::test]
    async fn the_adapter_reports_what_a_label_holds_and_whether_another_holds_it() {
        let provider = KickProvider::new();
        {
            let mut conns = provider.conns.lock().await;
            conns.insert("alpha".into(), connection(&["automations"]));
            conns.insert("beta".into(), connection(&["automations", "main"]));
            conns.insert("gamma".into(), connection(&["main"]));
        }
        assert_eq!(provider.channels_held_by("automations").await, vec!["alpha".to_string(), "beta".to_string()]);
        assert!(!provider.held_by_other_than("Alpha", "automations").await, "the name folds to lowercase");
        assert!(provider.held_by_other_than("beta", "automations").await);
        assert!(provider.held_by_other_than("gamma", "automations").await);
        assert!(!provider.held_by_other_than("nothing", "automations").await);
    }
}

// --- Outgoing moderation (official API: POST/DELETE /public/v1/moderation/bans) --
// Needs the `moderation:ban` scope (granted on a fresh Kick connect). The broadcaster
// and target are addressed by numeric Kick user id; the frontend passes the channel's
// broadcaster id (the resolved meta user_id) + the chatter's user id.

/// Channel avatars (and banners) by slug, for follow rows and offline cards.
///
/// Uses `/api/v2/channels/{slug}`, NOT `/api/v1/users/{slug}`. Both carry a
/// picture, but v1 hands back a PRESIGNED S3 url with `X-Amz-Expires=1200` — it
/// stops working after twenty minutes, so anything cached from it turns into a
/// wall of broken images. The v2 channel document returns a plain, permanent
/// `files.kick.com` url.
///
/// Slugs with no avatar are simply absent, so the caller keeps its placeholder.
pub async fn channel_avatars(slugs: &[String]) -> HashMap<String, String> {
    use futures::stream::{self, StreamExt};
    // Modest concurrency: this runs for a whole follow list, and Kick's edge is
    // the same one the resolver depends on.
    const CONCURRENCY: usize = 4;
    // Owned per task: borrowing `slugs` across the awaits inside `buffer_unordered`
    // is not a general-enough lifetime for the spawned futures.
    let owned: Vec<String> = slugs.to_vec();
    let pairs = stream::iter(owned.into_iter().map(|slug| async move {
        let slug_lc = slug.to_lowercase();
        // Kick's channel endpoint is SLUG-only. An all-numeric value is a
        // broadcaster id, which 404s every time — skip it rather than issue a
        // request that cannot succeed (and log a warning for each one).
        if slug_lc.is_empty() || slug_lc.chars().all(|c| c.is_ascii_digit()) {
            return None;
        }
        if let Some(hit) = avatar_cache().lock().ok().and_then(|c| c.get(&slug_lc).cloned()) {
            return Some((slug, hit));
        }
        let url = format!("https://kick.com/api/v2/channels/{}", slug_lc);
        let resp = browser_get(&url, &slug_lc).await?;
        let v: Value = resp.json().await.ok()?;
        let pic = v
            .pointer("/user/profile_pic")
            .and_then(|x| x.as_str())
            .filter(|s| !s.is_empty())?
            .to_string();
        if let Ok(mut c) = avatar_cache().lock() {
            if c.len() >= KICK_AVATARS_MAX && !c.contains_key(&slug_lc) {
                if let Some(evict) = c.keys().next().cloned() {
                    c.remove(&evict);
                }
            }
            c.insert(slug_lc, pic.clone());
        }
        Some((slug, pic))
    }))
    .buffer_unordered(CONCURRENCY)
    .collect::<Vec<_>>()
    .await;
    pairs.into_iter().flatten().collect()
}

/// Resolved channel avatars by slug, bounded so multi-hour browsing stays flat.
const KICK_AVATARS_MAX: usize = 2000;
static KICK_AVATARS: OnceLock<std::sync::Mutex<HashMap<String, String>>> = OnceLock::new();

fn avatar_cache() -> &'static std::sync::Mutex<HashMap<String, String>> {
    KICK_AVATARS.get_or_init(|| std::sync::Mutex::new(HashMap::new()))
}

/// Whether the connected Kick account can moderate `slug`.
///
/// Asks the same in-room endpoint the profile card uses, which reports the
/// viewer's role in that channel. This replaces inferring mod status from our
/// own badges in the message buffer: that heuristic cannot know anything until
/// you have SPOKEN in the channel, so a moderator who is just watching had no
/// mod controls at all.
///
/// Answers are cached for 5 minutes INCLUDING negatives, which doubles as the
/// backoff against Kick's bot defense — a failing probe cannot be re-issued in a
/// loop. The caller keeps the badge heuristic as a fallback, so a promotion
/// mid-session still takes effect before this expires.
pub async fn can_moderate(slug: &str) -> bool {
    viewer_state(slug).await.can_moderate
}

/// The connected account's standing in `slug`: mod rights, follow age, sub tenure.
pub async fn viewer_state(slug: &str) -> KickViewerState {
    let slug_lc = slug.to_lowercase();
    if let Some((state, at)) = mod_cache()
        .lock()
        .ok()
        .and_then(|mut m| m.get(&slug_lc).cloned())
    {
        if at.elapsed() < MOD_TTL {
            return state;
        }
    }
    let Some(me) = crate::services::kick_auth_service::account_name().await else {
        return KickViewerState::default(); // not signed in: no identity to ask about
    };
    let url = format!(
        "https://kick.com/api/v2/channels/{}/users/{}",
        slug_lc,
        me.to_lowercase()
    );
    let state = match browser_get(&url, &slug_lc).await {
        Some(resp) => match resp.json::<Value>().await {
            Ok(v) => KickViewerState {
                can_moderate: v.get("is_moderator").and_then(|x| x.as_bool()).unwrap_or(false)
                    || v.get("is_channel_owner").and_then(|x| x.as_bool()).unwrap_or(false)
                    || v.get("is_staff").and_then(|x| x.as_bool()).unwrap_or(false),
                following_since: v
                    .get("following_since")
                    .and_then(|x| x.as_str())
                    .map(str::to_string),
                subscribed_for: v.get("subscribed_for").and_then(|x| x.as_i64()).unwrap_or(0),
            },
            Err(_) => KickViewerState::default(),
        },
        None => KickViewerState::default(),
    };
    log::info!(
        "[Kick] viewer_state '{}' as '{}': mod={} following_since={:?} subscribed_for={}",
        slug_lc,
        me,
        state.can_moderate,
        state.following_since,
        state.subscribed_for
    );
    if let Ok(mut m) = mod_cache().lock() {
        m.put(slug_lc, (state.clone(), Instant::now()));
    }
    state
}

/// Ban (duration None) or time out (duration Some(minutes), 1..=10080) a Kick user.
pub async fn ban_user(
    broadcaster_user_id: u64,
    target_user_id: u64,
    duration_minutes: Option<u32>,
    reason: Option<String>,
) -> Result<()> {
    let token = crate::services::kick_auth_service::access_token()
        .await
        .ok_or_else(|| anyhow!("{}", i18n::t("rs-kick-connect-to-moderate")))?;
    let mut body = json!({
        "broadcaster_user_id": broadcaster_user_id,
        "user_id": target_user_id,
    });
    if let Some(d) = duration_minutes {
        body["duration"] = json!(d.clamp(1, 10080));
    }
    if let Some(r) = reason.filter(|r| !r.is_empty()) {
        body["reason"] = json!(r.chars().take(100).collect::<String>());
    }
    let resp = crate::services::http::client_unbounded()
        .post("https://api.kick.com/public/v1/moderation/bans")
        .bearer_auth(&token)
        .json(&body)
        .send()
        .await?;
    if !resp.status().is_success() {
        let status = resp.status();
        let text = resp.text().await.unwrap_or_default();
        return Err(anyhow!(
            "{}",
            i18n::t_args(
                "rs-kick-ban-failed",
                &[
                    ("status", FluentValue::from(status.to_string())),
                    ("body", FluentValue::from(text)),
                ],
            )
        ));
    }
    Ok(())
}

/// Lift a ban / timeout on a Kick user.
pub async fn unban_user(broadcaster_user_id: u64, target_user_id: u64) -> Result<()> {
    let token = crate::services::kick_auth_service::access_token()
        .await
        .ok_or_else(|| anyhow!("{}", i18n::t("rs-kick-connect-to-moderate")))?;
    let resp = crate::services::http::client_unbounded()
        .delete("https://api.kick.com/public/v1/moderation/bans")
        .bearer_auth(&token)
        .json(&json!({
            "broadcaster_user_id": broadcaster_user_id,
            "user_id": target_user_id,
        }))
        .send()
        .await?;
    if !resp.status().is_success() {
        let status = resp.status();
        let text = resp.text().await.unwrap_or_default();
        return Err(anyhow!(
            "{}",
            i18n::t_args(
                "rs-kick-unban-failed",
                &[
                    ("status", FluentValue::from(status.to_string())),
                    ("body", FluentValue::from(text)),
                ],
            )
        ));
    }
    Ok(())
}

/// Delete a single chat message (DELETE /public/v1/chat/{message_id}, scope
/// `moderation:chat_message:manage`). `message_id` is the Kick message UUID.
pub async fn delete_message(message_id: &str) -> Result<()> {
    let token = crate::services::kick_auth_service::access_token()
        .await
        .ok_or_else(|| anyhow!("{}", i18n::t("rs-kick-connect-to-moderate")))?;
    let url = format!("https://api.kick.com/public/v1/chat/{}", message_id);
    let resp = crate::services::http::client_unbounded()
        .delete(&url)
        .bearer_auth(&token)
        .send()
        .await?;
    if !resp.status().is_success() {
        let status = resp.status();
        let text = resp.text().await.unwrap_or_default();
        return Err(anyhow!(
            "{}",
            i18n::t_args(
                "rs-kick-delete-failed",
                &[
                    ("status", FluentValue::from(status.to_string())),
                    ("body", FluentValue::from(text)),
                ],
            )
        ));
    }
    Ok(())
}

// --- Cloudflare-gated chatroom-id resolution via a hidden webview -----------
// kick.com/api/v2/channels/{slug} sits behind Cloudflare and 403s plain HTTP
// clients. A hidden WebView2 (real Chromium) clears the challenge, then fetches
// the same endpoint from the page context (cf_clearance cookie + browser TLS)
// and reports the chatroom id back via the report_kick_chatroom command. The
// per-platform profile persists the clearance so repeat lookups are fast.

/// Channel chrome the resolver webview reports back FIRST (as soon as the channel
/// API fetch lands), so chat connect + the name/viewers/uptime resolve without
/// waiting on the slower native-emote fetch (which is reported separately).
struct ResolvedChannel {
    chatroom_id: u64,
    sub_badges: Vec<(u32, String)>, // (months, badge image src)
    meta: Option<KickChannelMeta>,
    /// Raw chatroom settings object, when the resolve path saw one. Seeds the
    /// initial ROOMSTATE so modes are known on join rather than only after the
    /// next change event. The webview path leaves this None; the live event
    /// corrects state either way.
    chatroom_settings: Option<Value>,
}

/// Subscriber-badge entry deserialized from the report command.
#[derive(serde::Deserialize)]
pub struct KickSubBadge {
    pub months: u32,
    pub src: String,
}

/// Live channel metadata for the chat chrome (viewers, uptime, title, avatar),
/// captured from the channel API during resolve. Kick-driven equivalents of what
/// the Twitch path reads from Helix. `start_time` is normalized to ISO-UTC so the
/// frontend's uptime ticker (`new Date(...)`) reads it correctly.
#[derive(Clone, Default, serde::Serialize, serde::Deserialize)]
pub struct KickChannelMeta {
    pub user_id: Option<u64>,
    /// The channel record id (`data.id`), distinct from `user_id`. This is the id
    /// Kick's Pusher uses for the `channel.{id}` socket that carries follows, host
    /// and stream-live/offline events (the chatroom socket does not).
    pub channel_id: Option<u64>,
    /// The channel owner's properly-cased username (the slug is lowercased), so
    /// tabs/headers can show "LarryWheels" instead of "larrywheels".
    pub username: Option<String>,
    pub viewer_count: Option<u64>,
    pub start_time: Option<String>,
    pub title: Option<String>,
    pub profile_pic: Option<String>,
    pub is_live: bool,
    /// The channel's IVS master-playlist URL. Captured during the same resolve
    /// because kick.com/api is Cloudflare-gated and this is the ONLY way to get
    /// it; the master itself is then plain-fetchable (no Cloudflare). Skipped in
    /// the serialized meta the chat chrome consumes — it's a playback detail,
    /// carries a signed token, and has no business in the frontend's chat meta.
    #[serde(default, skip_serializing)]
    pub playback_url: Option<String>,
}

// Per-channel live metadata captured during resolve, keyed by lowercase slug.
static KICK_META: OnceLock<std::sync::Mutex<Capped<KickChannelMeta>>> = OnceLock::new();

fn kick_meta_cache() -> &'static std::sync::Mutex<Capped<KickChannelMeta>> {
    KICK_META.get_or_init(|| std::sync::Mutex::new(capped()))
}

/// The cached live metadata for a slug, if resolved. Returned by the
/// `get_kick_channel_meta` command for the chat chrome.
pub fn channel_meta(slug: &str) -> Option<KickChannelMeta> {
    kick_meta_cache()
        .lock()
        .ok()
        .and_then(|mut m| m.get(&slug.to_lowercase()).cloned())
}

// When each slug's meta was committed, kept beside `KICK_META` and written only
// by `commit_resolved`, so a signed playback URL's age is known.
static KICK_META_AT: OnceLock<std::sync::Mutex<Capped<Instant>>> = OnceLock::new();

/// How long a committed playback URL is trusted when its signature carries no
/// readable `exp` claim.
const PLAYBACK_FRESH_FALLBACK: Duration = Duration::from_secs(60);
/// Seconds before a signed playback URL's `exp` at which it is already treated
/// as stale, so the player never opens a URL that expires while it loads.
pub(crate) const PLAYBACK_EXP_MARGIN_SECS: u64 = 15;

fn meta_stamps() -> &'static std::sync::Mutex<Capped<Instant>> {
    KICK_META_AT.get_or_init(|| std::sync::Mutex::new(capped()))
}

fn meta_stamp(slug_lc: &str) -> Option<Instant> {
    meta_stamps().lock().ok().and_then(|mut m| m.get(slug_lc).copied())
}

pub(crate) fn unix_now() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

/// The `exp` claim of a JWT, or None when the token is not a readable JWT.
fn jwt_exp(token: &str) -> Option<u64> {
    use base64::Engine as _;
    let mut parts = token.split('.');
    let (_header, payload, _signature) = (parts.next()?, parts.next()?, parts.next()?);
    if parts.next().is_some() {
        return None;
    }
    let bytes = base64::engine::general_purpose::URL_SAFE_NO_PAD
        .decode(payload.trim_end_matches('='))
        .ok()?;
    serde_json::from_slice::<Value>(&bytes).ok()?.get("exp")?.as_u64()
}

/// The expiry of a signed playback URL: the `exp` of the first query value
/// that is a readable JWT.
pub(crate) fn signed_url_expiry(signed: &str) -> Option<u64> {
    let parsed = url::Url::parse(signed).ok()?;
    let exp = parsed.query_pairs().find_map(|(_, value)| jwt_exp(&value));
    exp
}

/// Whether a playback URL committed at `stamped_at` may still be opened: before
/// its `exp` (less a margin) when the signature carries one, otherwise within
/// `PLAYBACK_FRESH_FALLBACK` of the commit. An unstamped entry is never fresh.
fn playback_is_fresh(stamped_at: Option<Instant>, exp: Option<u64>, now: Instant, now_unix: u64) -> bool {
    let Some(at) = stamped_at else {
        return false;
    };
    match exp {
        Some(exp) => now_unix.saturating_add(PLAYBACK_EXP_MARGIN_SECS) < exp,
        None => now.saturating_duration_since(at) < PLAYBACK_FRESH_FALLBACK,
    }
}

/// Whether a cached meta entry answers an `ensure_resolved` call as it is.
fn cached_meta_usable(meta: &KickChannelMeta, require_playback: bool, playback_fresh: bool) -> bool {
    !require_playback || (meta.playback_url.is_some() && playback_fresh)
}

/// Resolve a channel (http first, the hidden webview as fallback) if we don't
/// already hold a usable record, and return the cached meta either way.
///
/// This exists so the WATCH path can obtain `playback_url` without opening chat:
/// the chat adapter populates the same cache as a side effect of connecting, so
/// a channel you're already chatting in resolves for free. Without
/// `require_playback` any cached record is returned as it is. With it, a cached
/// record is reused only while its signed playback URL is fresh (see
/// `playback_is_fresh`); a record with no playback URL, or a stale one, is
/// re-resolved, since the player cannot open either.
pub async fn ensure_resolved(slug: &str, require_playback: bool) -> Result<KickChannelMeta> {
    let slug_lc = slug.to_lowercase();
    if let Some(meta) = channel_meta(&slug_lc) {
        let fresh = require_playback
            && playback_is_fresh(
                meta_stamp(&slug_lc),
                meta.playback_url.as_deref().and_then(signed_url_expiry),
                Instant::now(),
                unix_now(),
            );
        if cached_meta_usable(&meta, require_playback, fresh) {
            return Ok(meta);
        }
    }
    resolve_channel(&slug_lc).await?;
    channel_meta(&slug_lc)
        .ok_or_else(|| anyhow!("Kick channel '{}' resolved but reported no metadata", slug))
}

/// Resolve a channel, cheapest path first. Returns its chatroom id.
///
/// A plain HTTP request carrying Chrome.s client hints is the PRIMARY path, and
/// the browser exists only as the fallback for when that gets challenged. Doing
/// it the other way round — which is what this used to do — makes every channel
/// open pay for a webview and wait on a bot challenge that can never clear.
pub(crate) async fn resolve_channel(slug: &str) -> Result<u64> {
    let slug_lc = slug.to_lowercase();
    // Deliberately loud: if this line is absent from the log, the running binary
    // predates the http path and the app needs a real rebuild, not more theories.
    log::info!("[Kick] resolving '{}' (http first)", slug_lc);
    if let Some(resolved) = resolve_via_http(&slug_lc).await {
        let chatroom_id = resolved.chatroom_id;
        commit_resolved(&slug_lc, resolved);
        log::debug!("[Kick] resolved '{}' over http (no webview needed)", slug_lc);
        // Native emotes are a separate, slower endpoint; fetch them in the
        // background so they never delay chat connect or playback.
        let slug_owned = slug_lc.clone();
        tokio::spawn(async move {
            if let Some(emotes) = kick_emotes::fetch_native_via_http(&slug_owned).await {
                kick_emotes::store_native(&slug_owned, emotes);
            }
        });
        return Ok(chatroom_id);
    }
    log::debug!("[Kick] http resolve failed for '{}'; falling back to webview", slug_lc);
    resolve_via_webview(&slug_lc).await
}

/// Store a resolved channel's badges + meta and warm its 7TV emote set. Shared
/// by both resolve paths so they can never drift.
fn commit_resolved(slug_lc: &str, resolved: ResolvedChannel) {
    // Seed the room modes we already learned during resolve, so a channel that is
    // (say) subscriber-only says so immediately instead of only after the next
    // ChatroomUpdatedEvent, which may never come. Only for an open chat: leaving
    // one is what clears its modes.
    if let Some(settings) = resolved.chatroom_settings.as_ref().filter(|_| kick_emotes::is_open(slug_lc)) {
        let key = key::make_key("kick", slug_lc);
        let rs = build_roomstate(settings, &key);
        tokio::spawn(async move {
            crate::services::irc_service::cache_provider_room_state(&key, rs.clone()).await;
            super::publish_frame(rs).await;
        });
    }
    if !resolved.sub_badges.is_empty() {
        if let Ok(mut m) = sub_badges_cache().lock() {
            put_keeping(&mut m, slug_lc.to_string(), resolved.sub_badges, kick_emotes::is_open);
        }
    }
    if let Some(meta) = resolved.meta {
        let uid = meta.user_id;
        if let Ok(mut m) = kick_meta_cache().lock() {
            put_keeping(&mut m, slug_lc.to_string(), meta, kick_emotes::is_open);
        }
        if let Ok(mut m) = meta_stamps().lock() {
            put_keeping(&mut m, slug_lc.to_string(), Instant::now(), kick_emotes::is_open);
        }
        if let Some(uid) = uid {
            let slug_owned = slug_lc.to_string();
            let chat = seventv_eventapi::want_channel_if(slug_lc, "kick", || kick_emotes::is_open(slug_lc));
            tokio::spawn(async move {
                kick_emotes::refresh(&slug_owned, uid).await;
                // Live 7TV events for this channel (emote-set edits + present
                // users' cosmetics), the same feed Twitch channels get. Skips
                // itself when the channel isn't on 7TV, leaving the TTL refetch
                // above as the only source, exactly as before, and when its chat
                // is not open or was left while the emotes were fetched.
                if let Some(chat) = chat {
                    seventv_eventapi::subscribe_wanted(&slug_owned, &uid.to_string(), "kick", chat).await;
                }
            });
        }
    }
}

/// Drop a channel's cached meta and its commit stamp so the next
/// `ensure_resolved` resolves it again. Used when a signed playback URL stops
/// working.
pub fn invalidate_meta(slug: &str) {
    let slug_lc = slug.to_lowercase();
    if let Ok(mut m) = kick_meta_cache().lock() {
        m.pop(&slug_lc);
    }
    if let Ok(mut m) = meta_stamps().lock() {
        m.pop(&slug_lc);
    }
}

static PENDING: OnceLock<Mutex<HashMap<String, oneshot::Sender<ResolvedChannel>>>> = OnceLock::new();
// Native emotes are reported AFTER the channel chrome (separate, slower fetch), so
// they ride their own pending channel keyed by the same resolver label.
static PENDING_EMOTES: OnceLock<Mutex<HashMap<String, oneshot::Sender<Vec<kick_emotes::KickNativeEmoteEntry>>>>> =
    OnceLock::new();
static RESOLVE_SEQ: AtomicU64 = AtomicU64::new(0);
// Per-channel custom subscriber badges (months -> image src) captured from the
// channel API during resolution, keyed by slug. std Mutex for sync reads from
// the (sync) message parser.
static SUB_BADGES: OnceLock<std::sync::Mutex<Capped<Vec<(u32, String)>>>> = OnceLock::new();

fn pending() -> &'static Mutex<HashMap<String, oneshot::Sender<ResolvedChannel>>> {
    PENDING.get_or_init(|| Mutex::new(HashMap::new()))
}

fn pending_emotes(
) -> &'static Mutex<HashMap<String, oneshot::Sender<Vec<kick_emotes::KickNativeEmoteEntry>>>> {
    PENDING_EMOTES.get_or_init(|| Mutex::new(HashMap::new()))
}

fn sub_badges_cache() -> &'static std::sync::Mutex<Capped<Vec<(u32, String)>>> {
    SUB_BADGES.get_or_init(|| std::sync::Mutex::new(capped()))
}

/// Called by `report_kick_chatroom` when the resolver webview (keyed by its unique
/// label) reports the channel chrome: chatroom id + subscriber badges + live meta.
/// Fired the instant the channel API fetch lands, before native emotes.
pub async fn resolve_pending(
    label: &str,
    chatroom_id: u64,
    sub_badges: Vec<(u32, String)>,
    meta: Option<KickChannelMeta>,
) {
    if let Some(tx) = pending().lock().await.remove(label) {
        let _ = tx.send(ResolvedChannel {
            chatroom_id,
            sub_badges,
            meta,
            // The webview resolver does not report chatroom settings; the live
            // ChatroomUpdatedEvent fills them in on the next change.
            chatroom_settings: None,
        });
    }
}

/// Called by `report_kick_emotes` when the (slower) native-emote fetch completes
/// in the resolver webview. Delivers them to the still-open resolver task, which
/// stores them and closes the webview.
pub async fn resolve_emotes_pending(label: &str, native_emotes: Vec<kick_emotes::KickNativeEmoteEntry>) {
    if let Some(tx) = pending_emotes().lock().await.remove(label) {
        let _ = tx.send(native_emotes);
    }
}

// Kick channel resolution runs a hidden webview to execute a page-context fetch;
// that technique is desktop-only. Mobile returns an error (Kick is a secondary
// provider — the phone app is Twitch-first for v1).
#[cfg(not(desktop))]
async fn resolve_via_webview(_slug: &str) -> Result<u64> {
    Err(anyhow::anyhow!(
        "Kick channel resolution is not available on mobile"
    ))
}

/// Tears the hidden resolver webview down when it leaves scope, however it
/// leaves: normal return, panic, or the task being aborted (dropping the future
/// drops this too).
///
/// The emote wait runs in a DETACHED task, so a panic in `store_native` or a
/// runtime shutdown mid-wait used to strand a hidden 1280x800 WebView2 for the
/// life of the process. `destroy()` rather than `close()` for the same reason
/// `kick_account.rs:145` and `youtube_auth_service.rs:408` use it: `close()` is
/// a request the page can defer, and this one is pointed at kick.com.
#[cfg(desktop)]
struct ResolverWindow(Option<crate::rt::WebviewWindow>);

#[cfg(desktop)]
impl Drop for ResolverWindow {
    fn drop(&mut self) {
        if let Some(win) = self.0.take() {
            let _ = win.destroy();
        }
    }
}

#[cfg(desktop)]
async fn resolve_via_webview(slug: &str) -> Result<u64> {
    use crate::rt::WebviewWindowBuilder;
    use tauri::WebviewUrl;

    let app = app_handle().ok_or_else(|| anyhow!("app handle not available for Kick resolver"))?;
    let slug_lc = slug.to_lowercase();
    // Tauri window labels only allow `[A-Za-z0-9-/:_]`, so sanitize the slug into
    // the label (a space or other stray char would otherwise crash the resolver).
    // The trailing seq still guarantees uniqueness, so collapsing odd chars is safe.
    let safe_slug: String = slug_lc
        .chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() || matches!(c, '-' | '_') {
                c
            } else {
                '_'
            }
        })
        .collect();
    // Unique per attempt so a retry/concurrent resolve never collides on the
    // webview label (the bug behind "a webview with label ... already exists").
    let label = format!(
        "kick-resolve-{}-{}",
        safe_slug,
        RESOLVE_SEQ.fetch_add(1, Ordering::Relaxed)
    );

    let (tx, rx) = oneshot::channel::<ResolvedChannel>();
    let (tx_emotes, rx_emotes) = oneshot::channel::<Vec<kick_emotes::KickNativeEmoteEntry>>();
    pending().lock().await.insert(label.clone(), tx);
    pending_emotes().lock().await.insert(label.clone(), tx_emotes);

    let profile = kick_resolve_profile_dir(&app);
    take_profile_reset(&profile);
    let script = kick_resolve_script(&slug_lc, &label);
    let parsed = "https://kick.com/"
        .parse()
        .map_err(|e| anyhow!("bad url: {}", e))?;

    let win = match WebviewWindowBuilder::new(&app, label.clone(), WebviewUrl::External(parsed))
        .data_directory(profile)
        // The folder is ignored on macOS; this keeps the resolver apart from the
        // Kick sign-in there too (see `platform::webview_store`).
        .data_store_identifier(crate::platform::webview_store::own_store("kick-resolver"))
        .initialization_script(&script)
        .visible(false)
        .skip_taskbar(true)
        .focused(false)
        // A REAL viewport, even though the window is never shown. This used to be
        // 1x1 to stop the homepage lazy-loading images, but bot-defense scripts
        // fingerprint window/screen geometry and a one-pixel viewport is about the
        // loudest possible "I am automation" signal — which is how the resolver
        // ends up sitting through a challenge that never clears. Ordinary laptop
        // dimensions cost a few images and look like a browser.
        .inner_size(1280.0, 800.0)
        .build()
    {
        Ok(w) => w,
        Err(e) => {
            pending().lock().await.remove(&label);
            pending_emotes().lock().await.remove(&label);
            return Err(anyhow!("Kick resolver webview failed: {}", e));
        }
    };

    // Wait only for the channel chrome (chatroom id + meta + sub badges) — NOT the
    // native emotes — so chat connect and the name/viewers/uptime resolve as fast
    // as the channel API fetch.
    let result = timeout(Duration::from_secs(45), rx).await;
    pending().lock().await.remove(&label);

    match result {
        Ok(Ok(resolved)) => {
            // The same commit as the http path: badges, meta, room modes, the
            // 7TV set AND its live subscription. A hand copy here had drifted
            // and never subscribed, so a channel resolved this way got no live
            // emote updates.
            let chatroom_id = resolved.chatroom_id;
            commit_resolved(&slug_lc, resolved);
            // Keep the (hidden) resolver webview alive just long enough to collect
            // the native emotes it's still fetching, then store them and close it.
            // Detached so the chrome above is already live for the caller.
            let slug_owned = slug_lc.clone();
            let label_owned = label.clone();
            tokio::spawn(async move {
                // Owns the window for the rest of this task: it is destroyed on
                // the way out whatever happens below.
                let _win = ResolverWindow(Some(win));
                if let Ok(Ok(emotes)) = timeout(Duration::from_secs(15), rx_emotes).await {
                    kick_emotes::store_native(&slug_owned, emotes);
                }
                pending_emotes().lock().await.remove(&label_owned);
            });
            Ok(chatroom_id)
        }
        other => {
            // Chrome never arrived: drop the emote channel + destroy the webview now.
            pending_emotes().lock().await.remove(&label);
            drop(ResolverWindow(Some(win)));
            match other {
                Ok(Err(_)) => Err(anyhow!("Kick resolver channel closed for '{}'", slug)),
                _ => {
                    // Most often a wedged bot-challenge state in the browser
                    // profile. Ask the next attempt to start from a clean one, so
                    // a retry usually just works instead of failing forever.
                    request_profile_reset();
                    Err(anyhow!(
                        "Kick channel lookup for '{}' timed out (Cloudflare challenge?)",
                        slug
                    ))
                }
            }
        }
    }
}

/// The persistent WebView2 profile for kick.com. Shared by the playback
/// resolver and the account sync, so signing in once also clears Cloudflare for
/// the resolver and survives restarts.
pub fn resolve_profile_dir(app: &crate::rt::AppHandle) -> std::path::PathBuf {
    kick_resolve_profile_dir(app)
}

/// A SEPARATE profile for account sign-in.
///
/// It deliberately does not share the resolver's profile. Signing in runs the
/// gauntlet of Kick's bot defense, and a failed run can leave the profile with
/// challenge state that then breaks the resolver — which would take playback
/// down with it. Playback needs no login, so the two stay isolated and a bad
/// sign-in can only ever cost you sign-in.
pub fn account_profile_dir(app: &crate::rt::AppHandle) -> std::path::PathBuf {
    use tauri::Manager;
    let base = app
        .path()
        .app_local_data_dir()
        .unwrap_or_else(|_| std::env::temp_dir());
    let dir = crate::platform::webview_store::profile_dir(base, "platform_web_profiles/kick-account");
    let _ = std::fs::create_dir_all(&dir);
    dir
}

/// Set when a resolve times out, so the next attempt starts from a clean browser
/// profile. A wedged challenge state is the documented cause of exactly this
/// symptom, and wiping the profile is the documented cure — doing it
/// automatically means the user never has to know that.
static RESET_PROFILE: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(false);

fn request_profile_reset() {
    RESET_PROFILE.store(true, Ordering::Relaxed);
}

/// Wipe the resolver's browser profile if a previous attempt asked for it.
/// Best-effort: a locked file just means we retry with what's there.
fn take_profile_reset(dir: &std::path::Path) {
    if RESET_PROFILE.swap(false, Ordering::Relaxed) {
        log::warn!("[Kick] resolver timed out previously; clearing browser profile before retry");
        let _ = std::fs::remove_dir_all(dir);
        let _ = std::fs::create_dir_all(dir);
    }
}

fn kick_resolve_profile_dir(app: &crate::rt::AppHandle) -> std::path::PathBuf {
    use tauri::Manager;
    let base = app
        .path()
        .app_local_data_dir()
        .unwrap_or_else(|_| std::env::temp_dir());
    let dir = crate::platform::webview_store::profile_dir(base, "platform_web_profiles/kick");
    let _ = std::fs::create_dir_all(&dir);
    dir
}

fn kick_resolve_script(slug: &str, label: &str) -> String {
    let js_slug = serde_json::to_string(slug).unwrap_or_else(|_| "\"\"".to_string());
    let js_label = serde_json::to_string(label).unwrap_or_else(|_| "\"\"".to_string());
    format!(
        r#"(function() {{
  var slug = {js_slug};
  var label = {js_label};
  var reportedChannel = false;
  var reportedEmotes = false;
  function extract(data) {{
    return ((data && data.subscriber_badges) || []).map(function(b) {{
      return {{ months: b.months, src: (b.badge_image && b.badge_image.src) || '' }};
    }}).filter(function(b) {{ return b.src; }});
  }}
  // Live chrome metadata (viewers/uptime/title/avatar + the owner user id used by
  // 7TV-for-Kick). start_time is normalized to ISO-UTC so the frontend uptime
  // ticker reads it as UTC rather than local time.
  function extractMeta(data) {{
    var ls = data && data.livestream;
    var raw = ls && ls.start_time;
    var st = raw ? (String(raw).indexOf('T') >= 0 ? String(raw) : String(raw).replace(' ', 'T') + 'Z') : null;
    return {{
      user_id: (data && data.user_id) || null,
      channel_id: (data && data.id) || null,
      username: (data && data.user && data.user.username) || null,
      viewer_count: ls ? (ls.viewer_count || 0) : null,
      start_time: st,
      title: (ls && ls.session_title) || null,
      profile_pic: (data && data.user && data.user.profile_pic) || null,
      is_live: !!ls,
      // The IVS master URL for the player. Free here (same response), and
      // unreachable any other way: this endpoint is Cloudflare-gated.
      playback_url: (data && data.playback_url) || null
    }};
  }}
  // Kick's OWN emotes (channel sub set + Global + Emojis) from a SEPARATE,
  // also-Cloudflare-gated endpoint. Returns an array of sets, each with a name
  // and an emotes list; flatten to {{ id, name, set }} carrying the set label.
  function extractEmotes(payload) {{
    var sets = Array.isArray(payload) ? payload : (payload && payload.data) || [];
    var out = [];
    sets.forEach(function(set) {{
      if (!set) return;
      var setLabel = String(set.name || set.id || 'Emotes');
      (set.emotes || []).forEach(function(e) {{
        if (e && e.id != null && e.name) out.push({{ id: String(e.id), name: String(e.name), set: setLabel }});
      }});
    }});
    return out;
  }}
  // Best-effort native-emote fetch. Resolves to [] (never rejects) so it can
  // never block reporting the chatroom id that chat connect depends on. Run only
  // AFTER the channel fetch proves Cloudflare is cleared, so its first try hits.
  function fetchEmotes(tries) {{
    return fetch('https://kick.com/emotes/' + slug + '?_cb=' + Date.now(), {{ headers: {{ 'Accept': 'application/json' }}, cache: 'no-store' }})
      .then(function(r) {{ if (!r.ok) throw r.status; return r.json(); }})
      .then(extractEmotes)
      .catch(function() {{
        if (tries < 3) return new Promise(function(res) {{ setTimeout(res, 700); }}).then(function() {{ return fetchEmotes(tries + 1); }});
        return [];
      }});
  }}
  // Report the channel chrome (chatroom id + sub badges + live meta) the INSTANT
  // the channel fetch lands, so chat connect + name/viewers/uptime resolve first.
  function reportChannel(id, sb, meta) {{
    if (reportedChannel || !id) return;
    reportedChannel = true;
    window.__TAURI_INTERNALS__.invoke('report_kick_chatroom', {{ label: label, chatroomId: id, subBadges: sb, meta: meta }});
  }}
  // Report native emotes separately, once their (slower) fetch finishes.
  function reportEmotes(emotes) {{
    if (reportedEmotes) return;
    reportedEmotes = true;
    window.__TAURI_INTERNALS__.invoke('report_kick_emotes', {{ label: label, nativeEmotes: emotes || [] }});
  }}
  // One fetch from the (Cloudflare-cleared) page context carries the chatroom id
  // + the channel's subscriber_badges + live meta. Report the chrome on the first
  // response that has the id, with whatever badges it lists -- an EMPTY array is a
  // legitimate answer (most channels set no custom subscriber badges), so we must
  // not retry waiting for it or chat connect would stall. Retries cover only a
  // failed/incomplete fetch (a Cloudflare interstitial that hasn't cleared yet).
  // Native emotes are fetched + reported separately so they never delay the chrome.
  // Leave a breadcrumb in the app log. A bare "timed out" can't distinguish a
  // challenge that never cleared from a 403 from a script that never ran, and
  // guessing between those has already cost us a round trip.
  function diag(note) {{
    try {{ window.__TAURI_INTERNALS__.invoke('report_kick_resolve_diag', {{ label: label, note: String(note) }}); }} catch (e) {{}}
  }}

  function tryFetch(tries) {{
    if (tries > 6) {{ diag('gave up after 7 attempts'); return; }}
    fetch('https://kick.com/api/v2/channels/' + slug + '?_cb=' + Date.now(), {{ headers: {{ 'Accept': 'application/json' }}, cache: 'no-store' }})
      .then(function(r) {{ if (!r.ok) throw r.status; return r.json(); }})
      .then(function(data) {{
        var id = data && data.chatroom && data.chatroom.id;
        if (!id) {{
          diag('attempt ' + tries + ': 200 but no chatroom id (challenge page?)');
          setTimeout(function() {{ tryFetch(tries + 1); }}, 800);
          return;
        }}
        reportChannel(id, extract(data), extractMeta(data));
        fetchEmotes(0).then(reportEmotes);
      }})
      .catch(function(err) {{
        diag('attempt ' + tries + ' failed: ' + err);
        setTimeout(function() {{ tryFetch(tries + 1); }}, 1000);
      }});
  }}
  // Fire at document-start (this script is an initialization script, so it runs
  // before the page's own scripts). fetch() needs only the origin + cookies, NOT a
  // loaded DOM, so we don't wait for `load` -- that lets the resolver grab what it
  // needs and be closed before the heavy homepage bundle finishes loading.
  tryFetch(0);
}})();"#
    )
}

/// The negotiated Pusher app (key, cluster), shared by every chat socket.
static PUSHER_APP: OnceLock<std::sync::Mutex<Option<(String, String, Instant)>>> = OnceLock::new();

fn pusher_app_cache() -> &'static std::sync::Mutex<Option<(String, String, Instant)>> {
    PUSHER_APP.get_or_init(|| std::sync::Mutex::new(None))
}

/// Ask Kick which Pusher app to use. Cached for `PUSHER_APP_TTL`; a socket that
/// Pusher refuses for an app-level reason clears it so the next attempt asks again.
async fn pusher_app() -> (String, String) {
    if let Some((k, c, at)) = pusher_app_cache().lock().unwrap().clone() {
        if at.elapsed() < PUSHER_APP_TTL {
            return (k, c);
        }
    }
    let body = json!({
        "client": { "id": uuid::Uuid::new_v4().to_string(), "type": "web" },
        "capabilities": { "accepted_providers": [{ "provider": "pusher" }] }
    });
    let negotiated = async {
        let v: Value = HTTP_RESOLVE
            .post(REALTIME_NEGOTIATE_URL)
            .json(&body)
            .send()
            .await
            .ok()?
            .json()
            .await
            .ok()?;
        v.pointer("/data/connections")?.as_array()?.iter().find_map(|c| {
            if c.get("provider")?.as_str()? != "pusher" {
                return None;
            }
            let creds = c.get("credentials")?;
            Some((
                creds.get("app_key")?.as_str()?.to_string(),
                creds.get("cluster")?.as_str()?.to_string(),
            ))
        })
    }
    .await;
    match negotiated {
        Some((k, c)) => {
            *pusher_app_cache().lock().unwrap() = Some((k.clone(), c.clone(), Instant::now()));
            (k, c)
        }
        None => {
            log::warn!("[Kick] realtime negotiation offered no Pusher app, using the fallback");
            (PUSHER_FALLBACK_KEY.to_string(), PUSHER_FALLBACK_CLUSTER.to_string())
        }
    }
}

fn pusher_url(key: &str, cluster: &str) -> String {
    format!(
        "wss://ws-{}.pusher.com/app/{}?protocol=7&client=js&version=8.4.0-rc2&flash=false",
        cluster, key
    )
}

/// Connect + stream forever, reconnecting on drop, until the task is aborted.
async fn run_connection(slug: String, chatroom_id: u64) {
    let channel_key = key::make_key("kick", &slug);
    let mut failures = 0u32;
    loop {
        // The channel-scoped socket (follows / host / stream-live) keys off the
        // channel record id, captured into the meta during resolve. Re-read it each
        // attempt so a late-populating resolve is still picked up.
        let channel_id = channel_meta(&slug).and_then(|m| m.channel_id);
        let started = Instant::now();
        if let Err(e) = connect_and_stream(chatroom_id, channel_id, &channel_key).await {
            log::warn!("[Kick] '{}' stream error: {}", slug, e);
        }
        failures = if started.elapsed() >= HEALTHY_SESSION { 0 } else { failures.saturating_add(1) };
        tokio::time::sleep(reconnect_delay(failures)).await;
    }
}

async fn send_ws_with_timeout<S>(write: &mut S, msg: Message) -> Result<()>
where
    S: SinkExt<Message, Error = tokio_tungstenite::tungstenite::Error> + Unpin,
{
    timeout(WRITE_TIMEOUT, write.send(msg))
        .await
        .map_err(|_| anyhow!("pusher write timed out"))?
        .map_err(|e| anyhow!("pusher write failed: {e}"))
}

async fn connect_and_stream(chatroom_id: u64, channel_id: Option<u64>, channel_key: &str) -> Result<()> {
    let (app_key, cluster) = pusher_app().await;
    let (ws, _) = timeout(CONNECT_TIMEOUT, connect_async(pusher_url(&app_key, &cluster)))
        .await
        .map_err(|_| anyhow!("pusher connect timed out"))??;
    let (mut write, mut read) = ws.split();

    let chatroom_channel = format!("chatrooms.{}.v2", chatroom_id);
    let subscribe = json!({
        "event": "pusher:subscribe",
        "data": { "channel": chatroom_channel }
    });
    send_ws_with_timeout(&mut write, Message::text(subscribe.to_string())).await?;

    // Also join the channel-scoped socket, which carries the broadcaster events the
    // chatroom socket doesn't: new followers, hosts/raids, and stream live/offline.
    // Both subscriptions ride this one connection; events from either arrive in the
    // same read loop and dispatch by event name. Kick has used both a dotted and a
    // legacy underscore form for this channel, so subscribe to both to be safe.
    if let Some(cid) = channel_id {
        for ch in [format!("channel.{}", cid), format!("channel_{}", cid)] {
            let sub = json!({ "event": "pusher:subscribe", "data": { "channel": ch } });
            let _ = send_ws_with_timeout(&mut write, Message::text(sub.to_string())).await;
        }
    }

    // A ping is out with nothing back yet (see PONG_TIMEOUT_SECS).
    let mut ping_out = false;
    let mut idle_secs = READ_TIMEOUT_SECS;
    let mut sub_confirmed = false;
    let sub_deadline = Instant::now() + SUBSCRIBE_CONFIRM_TIMEOUT;
    loop {
        let wait_dur = if !sub_confirmed {
            let rem = sub_deadline.saturating_duration_since(Instant::now());
            if rem.is_zero() {
                return Err(anyhow!(
                    "chatroom subscription {} was not confirmed within {}s",
                    chatroom_channel,
                    SUBSCRIBE_CONFIRM_TIMEOUT.as_secs()
                ));
            }
            read_wait_with_idle(ping_out, idle_secs).min(rem)
        } else {
            read_wait_with_idle(ping_out, idle_secs)
        };
        let next = tokio::select! {
            next = timeout(wait_dur, read.next()) => next.map_err(|_| ()),
            _ = PROBE.notified(), if !ping_out => Err(()),
        };
        // Anything that arrives proves the socket alive, the pong included.
        if next.is_ok() {
            ping_out = false;
        }
        match next {
            // Idle, or the app came back: a Pusher ping. Still unanswered at
            // the pong deadline, the socket is dead and the caller reconnects.
            Err(()) => {
                if !sub_confirmed && Instant::now() >= sub_deadline {
                    return Err(anyhow!(
                        "chatroom subscription {} timed out without confirmation",
                        chatroom_channel
                    ));
                }
                if ping_out {
                    log::warn!("[Kick] {} sent nothing back in {}s after a ping; reconnecting", channel_key, PONG_TIMEOUT_SECS);
                    return Ok(());
                }
                let ping = json!({ "event": "pusher:ping", "data": {} });
                if send_ws_with_timeout(&mut write, Message::text(ping.to_string())).await.is_err() {
                    return Ok(());
                }
                ping_out = true;
            }
            Ok(None) => return Ok(()),
            Ok(Some(Ok(Message::Text(txt)))) => {
                let Ok(frame) = serde_json::from_str::<Value>(&txt) else {
                    continue;
                };
                if !sub_confirmed && is_chatroom_sub_confirmed(&frame, &chatroom_channel) {
                    sub_confirmed = true;
                }
                match frame.get("event").and_then(|e| e.as_str()).unwrap_or("") {
                    "pusher:connection_established" => {
                        if let Some(data) = parse_pusher_data(&frame) {
                            if let Some(secs) = data.get("activity_timeout").and_then(|v| v.as_u64()) {
                                // Ping slightly ahead of Pusher's advertised idle timeout.
                                idle_secs = secs.saturating_sub(15).clamp(30, READ_TIMEOUT_SECS);
                            }
                        }
                    }
                    "pusher_internal:subscription_succeeded" | "pusher:subscription_succeeded" => {
                        // Already marked `sub_confirmed` above when channel matches.
                    }
                    "pusher:ping" => {
                        let pong = json!({ "event": "pusher:pong", "data": {} });
                        if send_ws_with_timeout(&mut write, Message::text(pong.to_string())).await.is_err() {
                            return Ok(());
                        }
                    }
                    "pusher:error" => {
                        let code = pusher_error_code(&frame);
                        let frame_ch = frame.get("channel").and_then(|c| c.as_str());
                        log::warn!(
                            "[Kick] pusher error on {} (code={:?}, ch={:?}): {}",
                            channel_key,
                            code,
                            frame_ch,
                            frame.get("data").unwrap_or(&Value::Null)
                        );
                        if code.is_some_and(|c| (4000..4100).contains(&c)) {
                            *pusher_app_cache().lock().unwrap() = None;
                        }
                        if is_fatal_pusher_error(code, sub_confirmed, frame_ch, &chatroom_channel) {
                            return Err(anyhow!("pusher error {:?} on {}", code, channel_key));
                        }
                    }
                    "pusher:subscription_error" => {
                        let ch = frame.get("channel").and_then(|c| c.as_str()).unwrap_or("?");
                        log::warn!(
                            "[Kick] subscription refused on {}: {}",
                            ch,
                            frame.get("data").unwrap_or(&Value::Null)
                        );
                        if ch == chatroom_channel || ch == "?" {
                            return Err(anyhow!("chatroom subscription refused on {}", ch));
                        }
                    }
                    "App\\Events\\ChatMessageEvent" => {
                        if let Some(msg) = parse_chat_message(&frame, channel_key) {
                            publish_chat_message(&msg).await;
                        }
                    }
                    // Subscriptions and gifted subs arrive as their own chatroom
                    // events (not chat messages). Normalize each into a synthetic
                    // ChatMessage carrying the SAME Twitch tags (`msg-id` +
                    // `system-msg`) so the existing subscription-card decoration
                    // renders with no frontend changes.
                    "App\\Events\\SubscriptionEvent" => {
                        if let Some(msg) = parse_subscription(&frame, channel_key) {
                            publish_chat_message(&msg).await;
                        }
                    }
                    "App\\Events\\GiftedSubscriptionsEvent" => {
                        if let Some(msg) = parse_gifted_subs(&frame, channel_key) {
                            publish_chat_message(&msg).await;
                        }
                    }
                    // Moderation events Kick broadcasts to EVERY viewer (so they
                    // populate the chat-deletion overlay + mod pane even when we
                    // aren't a mod). Each is normalized into the SAME control frame
                    // the Twitch IRC path emits (CLEARMSG / CLEARCHAT), which the
                    // frontend already routes by `channel` -> the `kick:slug` slice.
                    // Unlike Twitch IRC, Kick names the acting moderator, so we
                    // thread it through.
                    "App\\Events\\MessageDeletedEvent" => {
                        if let Some(frame) = build_clearmsg(&frame, channel_key) {
                            publish_frame(frame).await;
                        }
                    }
                    "App\\Events\\UserBannedEvent" => {
                        if let Some(frame) = build_clearchat(&frame, channel_key) {
                            publish_frame(frame).await;
                        }
                    }
                    // Pinned messages: Kick broadcasts the full pinned message +
                    // who pinned it. Normalize into a PINNED/UNPINNED control frame
                    // the frontend turns into the same pinned banner Twitch uses.
                    "App\\Events\\PinnedMessageCreatedEvent" => {
                        if let Some(frame) = build_pinned(&frame, channel_key) {
                            publish_frame(frame).await;
                        }
                    }
                    "App\\Events\\PinnedMessageDeletedEvent" => {
                        let unpin = json!({ "type": "UNPINNED", "provider": "kick", "channel": channel_key });
                        publish_frame(unpin.to_string()).await;
                    }
                    // Chat mode changes (slow / subscribers / followers / emotes).
                    // Normalized into the SAME ROOMSTATE frame Twitch's IRC path
                    // emits, so the composer gating and mode indicators the
                    // frontend already has start working with no frontend change.
                    "App\\Events\\ChatroomUpdatedEvent" => {
                        if let Some(data) = frame
                            .get("data")
                            .and_then(|d| d.as_str())
                            .and_then(|s| serde_json::from_str::<Value>(s).ok())
                        {
                            let rs = build_roomstate(&data, channel_key);
                            crate::services::irc_service::cache_provider_room_state(
                                channel_key,
                                rs.clone(),
                            )
                            .await;
                            publish_frame(rs).await;
                        }
                    }
                    name => {
                        // Surface any other Kick event ONCE per occurrence so a live
                        // run reveals the real payload shapes (follows, host/raid,
                        // stream live/offline) instead of guessing. Logs the Pusher
                        // channel too so we can tell the chatroom socket from the
                        // channel socket. Grep `[Kick][discover]`. Pusher's own
                        // lifecycle frames don't carry the `App\Events\` prefix, so
                        // they stay quiet.
                        if name.starts_with("App\\Events\\") {
                            log::info!(
                                "[Kick][discover] event {} on {}: {}",
                                name,
                                frame.get("channel").and_then(|c| c.as_str()).unwrap_or("?"),
                                frame.get("data").and_then(|d| d.as_str()).unwrap_or("")
                            );
                        }
                    }
                }
            }
            Ok(Some(Ok(Message::Ping(p)))) => {
                if send_ws_with_timeout(&mut write, Message::Pong(p)).await.is_err() {
                    return Ok(());
                }
            }
            Ok(Some(Ok(Message::Close(frame)))) => {
                // Pusher's 4000-4099 closes are app-level refusals (retired key,
                // wrong cluster, app disabled): reconnecting with the same app
                // can never work, so forget it and negotiate again.
                if let Some(f) = frame {
                    let code = u16::from(f.code);
                    if (4000..4100).contains(&code) {
                        *pusher_app_cache().lock().unwrap() = None;
                        return Err(anyhow!("pusher refused app {}: {} {}", app_key, code, f.reason));
                    }
                }
                return Ok(());
            }
            Ok(Some(Err(e))) => return Err(e.into()),
            Ok(Some(Ok(_))) => {}
        }
    }
}

/// Decode one `ChatMessageEvent` Pusher frame into a unified ChatMessage. The
/// frame's `data` field is a JSON-encoded string (double-encoded).
/// Ceiling on seeded scrollback. Enough to arrive with context, short enough
/// that a busy channel does not open with a wall of stale chat.
const HISTORY_MAX: usize = 40;

/// Recent chat for a channel, newest-last, for seeding the pane on join.
///
/// Kick keeps a short scrollback that the site itself renders when you open a
/// channel; without it our pane opened empty and an OFFLINE channel stayed empty
/// forever, since the socket only ever carries new traffic.
///
/// Two hops because the history route is addressed by the NUMERIC channel id and
/// the slug form returns a 500, which is what made this look unavailable.
///
/// Each entry is re-wrapped as a Pusher-shaped frame so `parse_chat_message`
/// handles it: the REST payload carries the same `content` / `sender.identity` /
/// `created_at` fields, just not double-encoded. Reusing the parser means emote
/// tokens, badges, colours and reply parents all render exactly as live messages
/// do, rather than through a second half-equivalent code path.
pub async fn chat_history(slug: &str) -> Vec<ChatMessage> {
    let slug_lc = slug.to_lowercase();
    let channel_id = match browser_get(
        &format!("https://kick.com/api/v2/channels/{}", slug_lc),
        &slug_lc,
    )
    .await
    {
        Some(resp) => match resp.json::<Value>().await {
            Ok(v) => match v.get("id").and_then(|i| i.as_u64()) {
                Some(id) => id,
                None => {
                    log::warn!("[Kick] history for '{}': channel record had no id", slug_lc);
                    return Vec::new();
                }
            },
            Err(e) => {
                log::warn!("[Kick] history for '{}': channel record did not parse: {}", slug_lc, e);
                return Vec::new();
            }
        },
        None => return Vec::new(),
    };

    let url = format!("https://kick.com/api/v2/channels/{}/messages", channel_id);
    let Some(resp) = browser_get(&url, &slug_lc).await else {
        return Vec::new();
    };
    let body: Value = match resp.json().await {
        Ok(v) => v,
        Err(e) => {
            log::warn!("[Kick] history for '{}' did not parse: {}", slug_lc, e);
            return Vec::new();
        }
    };

    let channel_key = key::make_key("kick", &slug_lc);
    let Some(rows) = body.pointer("/data/messages").and_then(|m| m.as_array()) else {
        log::warn!("[Kick] history for '{}' carried no messages array", slug_lc);
        return Vec::new();
    };

    // Kick returns newest FIRST; the pane appends downward, so flip it.
    let mut out: Vec<ChatMessage> = rows
        .iter()
        .rev()
        .filter_map(|row| {
            let framed = json!({ "data": serde_json::to_string(row).ok()? });
            parse_chat_message(&framed, &channel_key)
        })
        .collect();
    out.truncate(HISTORY_MAX);
    log::info!(
        "[Kick] history for '{}': {} message(s) of {} returned",
        slug_lc,
        out.len(),
        rows.len()
    );
    out
}

fn parse_chat_message(frame: &Value, channel_key: &str) -> Option<ChatMessage> {
    let data_str = frame.get("data")?.as_str()?;
    let data: Value = serde_json::from_str(data_str).ok()?;

    let slug = key::parse_key(channel_key).channel;
    let content = data.get("content").and_then(|c| c.as_str()).unwrap_or("");
    let (segments, plain) = parse_segments(content, &slug);

    let sender = data.get("sender");
    let username = sender
        .and_then(|s| s.get("slug"))
        .and_then(|x| x.as_str())
        .unwrap_or("")
        .to_string();
    let display_name = sender
        .and_then(|s| s.get("username"))
        .and_then(|x| x.as_str())
        .map(String::from)
        .unwrap_or_else(|| username.clone());
    let user_id = sender
        .and_then(|s| s.get("id"))
        .and_then(|x| x.as_u64())
        .map(|n| n.to_string())
        .unwrap_or_default();
    let color = sender
        .and_then(|s| s.get("identity"))
        .and_then(|i| i.get("color"))
        .and_then(|x| x.as_str())
        .map(String::from);

    let id = data
        .get("id")
        .and_then(|x| x.as_str())
        .map(String::from)
        .unwrap_or_else(|| format!("{KICK_LOCAL_ID}{}", FALLBACK_SEQ.fetch_add(1, Ordering::Relaxed)));
    let timestamp = data
        .get("created_at")
        .and_then(|x| x.as_str())
        .map(String::from)
        .unwrap_or_default();

    let badges = parse_badges(sender.and_then(|s| s.get("identity")), &slug);

    // Replies carry a sibling `metadata` with the original sender + message. The
    // original sender exposes only id + cased username (no slug/color/badges).
    // Live frames carry `metadata` as an object; the history API sends the same
    // object as a JSON string, which read as an object gave every reply an
    // empty parent (a lone reply arrow on the phone).
    let reply_meta = data.get("metadata").and_then(|m| match m {
        Value::String(s) => serde_json::from_str::<Value>(s).ok(),
        other => Some(other.clone()),
    });
    let reply_info = if data.get("type").and_then(|t| t.as_str()) == Some("reply") {
        reply_meta.as_ref().map(|m| {
            let parent_name = m
                .pointer("/original_sender/username")
                .and_then(|u| u.as_str())
                .unwrap_or("")
                .to_string();
            let parent_id = m.pointer("/original_sender/id").map_or_else(String::new, |i| {
                i.as_u64()
                    .map(|n| n.to_string())
                    .or_else(|| i.as_str().map(String::from))
                    .unwrap_or_default()
            });
            ReplyInfo {
                parent_msg_id: m
                    .pointer("/original_message/id")
                    .and_then(|i| i.as_str())
                    .unwrap_or("")
                    .to_string(),
                parent_display_name: parent_name.clone(),
                // The plain text keeps Kick's inline `[emote:id:name]` tokens
                // reduced to their names (left raw it read "[emote:37225:KEKW]");
                // the segments render them, and this channel's 7TV words, as the
                // parent's own row would.
                parent_msg_body: strip_emote_tokens(
                    m.pointer("/original_message/content")
                        .and_then(|c| c.as_str())
                        .unwrap_or(""),
                ),
                parent_segments: m
                    .pointer("/original_message/content")
                    .and_then(|c| c.as_str())
                    .filter(|c| !c.is_empty())
                    .map(|c| parse_segments(c, &slug).0),
                parent_user_id: parent_id,
                parent_user_login: parent_name.to_lowercase(),
                parent_shown_name: String::new(),
                parent_color: String::new(),
            }
        })
    } else {
        None
    }
    // A reply that names no parent at all has nothing to show above the row.
    .filter(|r: &ReplyInfo| !r.parent_display_name.is_empty() || !r.parent_msg_body.is_empty());
    let has_reply = reply_info.is_some();

    // The renderer reads the display name from the `display-name` tag (a Twitch
    // convention); stamp the cased username so Kick names aren't shown lowercase.
    let mut tags = HashMap::new();
    tags.insert("display-name".to_string(), display_name.clone());
    // Mirror the message id into the `id` tag (a Twitch convention the frontend's
    // delete / pin / mod paths read) so deleting a Kick message can address it.
    tags.insert("id".to_string(), id.clone());

    // NOTE: no `first-msg` tag for Kick. Twitch's first-message flag is
    // server-authoritative (the user's genuine first message in the channel,
    // ever); Kick's public Pusher payload exposes NO equivalent — not at the top
    // level, in `metadata` (just `message_ref`), or in `sender.identity`
    // (verified against captured samples). "First time WE saw them this session"
    // is not the same thing — it would falsely flag every regular who chats right
    // after we connect, and re-flag everyone on reconnect — so we don't fake it.

    Some(ChatMessage {
        id,
        user_id,
        username,
        display_name,
        color,
        badges,
        timestamp,
        content: plain,
        provider: "kick".to_string(),
        channel: channel_key.to_string(),
        received_at_ms: None,
        badges_resolved: false,
        emotes: Vec::new(),
        tags,
        layout: LayoutResult {
            height: 0.0,
            width: 0.0,
            has_reply,
            is_first_message: false,
        },
        segments,
        metadata: MessageMetadata {
            reply_info,
            ..Default::default()
        },
    })
}

/// The tag a Kick event row carries so every device keys the same event the
/// same way (Kick gives these events no id of their own).
pub(crate) const EVENT_PAYLOAD_TAG: &str = "sn-event-payload";

/// The normalized payload of a Kick event: its kind, then its own fields
/// (months, or the recipients) lowercase and in a fixed order. No ids and no
/// counters, so two devices reading one frame make the same text and a real
/// second gift by the same gifter (other recipients) makes another.
pub(crate) fn event_payload(kind: &str, fields: &[String]) -> String {
    let mut parts: Vec<String> = fields.iter().map(|f| f.trim().to_lowercase()).collect();
    parts.sort();
    format!("{kind}|{}", parts.join(","))
}

/// Build a synthetic ChatMessage for a Kick room event (sub, gift sub) that
/// reuses Twitch's subscription-card decoration. The card is driven entirely by
/// the `msg-id` + `system-msg` tags (mirrored into `metadata`), so no frontend
/// change is needed — Kick just has to speak the same tag vocabulary.
fn build_event_message(
    channel_key: &str,
    display_name: &str,
    msg_id: &str,
    system_msg: &str,
    // The actor's Kick id when the payload carries one. Empty for events with no
    // single actor (and for shapes that omit it), which is why it is not required.
    // Without it the activity feed cannot key 7TV cosmetics for this row.
    user_id: &str,
) -> ChatMessage {
    let id = format!("kick-evt-{}", FALLBACK_SEQ.fetch_add(1, Ordering::Relaxed));
    let mut tags = HashMap::new();
    tags.insert("display-name".to_string(), display_name.to_string());
    tags.insert("msg-id".to_string(), msg_id.to_string());
    tags.insert("system-msg".to_string(), system_msg.to_string());
    if !user_id.is_empty() {
        tags.insert("user-id".to_string(), user_id.to_string());
    }
    ChatMessage {
        id,
        user_id: user_id.to_string(),
        username: display_name.to_lowercase(),
        display_name: display_name.to_string(),
        color: None,
        badges: Vec::new(),
        timestamp: String::new(),
        content: String::new(),
        provider: "kick".to_string(),
        channel: channel_key.to_string(),
        received_at_ms: None,
        badges_resolved: false,
        emotes: Vec::new(),
        tags,
        layout: LayoutResult {
            height: 0.0,
            width: 0.0,
            has_reply: false,
            is_first_message: false,
        },
        segments: Vec::new(),
        metadata: MessageMetadata {
            msg_type: Some(msg_id.to_string()),
            system_message: Some(system_msg.to_string()),
            ..Default::default()
        },
    }
}

/// Pull a display name out of a JSON value that may be either a bare string
/// (Pusher's flat shape, e.g. `username: "Foo"`) or an object carrying a
/// `username`/`slug` field (the object shape Kick uses in the official webhook
/// and some Pusher payloads, e.g. `gifter: { username: "Foo" }`). Lets the
/// parsers below accept whichever shape the live socket actually sends.
fn name_from(v: Option<&Value>) -> Option<String> {
    let v = v?;
    if let Some(s) = v.as_str() {
        return Some(s.to_string());
    }
    v.get("username")
        .or_else(|| v.get("slug"))
        .and_then(|x| x.as_str())
        .map(String::from)
}

/// The actor's Kick id out of the same value `name_from` reads, when the payload
/// carries one. Kick sends ids as numbers in some shapes and strings in others,
/// and several event payloads only carry a username, so this is best-effort:
/// an id enables 7TV cosmetics on the activity row, and its absence just leaves
/// the row plain (which is today's behavior).
fn id_from(v: Option<&Value>) -> Option<String> {
    let v = v?;
    let id = v.get("id").or_else(|| v.get("user_id"))?;
    id.as_u64()
        .map(|n| n.to_string())
        .or_else(|| id.as_str().map(String::from))
}

/// Decode `App\Events\SubscriptionEvent` (a subscribe or resub). Like the chat
/// event, `data` is a double-encoded JSON string. Documented shape (KickLib /
/// kick.py): `{ chatroom_id, username, months }`; tolerant of a nested
/// subscriber/user object too. NEEDS LIVE CONFIRMATION — the unhandled-event
/// logger above captures the real payload if these field names are off.
fn parse_subscription(frame: &Value, channel_key: &str) -> Option<ChatMessage> {
    let data: Value = serde_json::from_str(frame.get("data")?.as_str()?).ok()?;
    // TEMP: confirm the real field names (months/duration/tier) + whether the event
    // carries the subscriber's identity/badges, so the activity row can be enriched.
    log::info!("[Kick][sub] SubscriptionEvent raw: {}", data);
    let username = name_from(data.get("username"))
        .or_else(|| name_from(data.get("subscriber")))
        .or_else(|| name_from(data.get("user")))?;
    let user_id = id_from(data.get("subscriber"))
        .or_else(|| id_from(data.get("user")))
        .or_else(|| id_from(Some(&data)))
        .unwrap_or_default();
    let months = data
        .get("months")
        .or_else(|| data.get("duration"))
        .and_then(|x| x.as_u64())
        .unwrap_or(1);
    let (msg_id, system_msg) = if months > 1 {
        (
            "resub",
            i18n::t_args(
                "rs-kick-resub",
                &[
                    ("user", FluentValue::from(username.as_str())),
                    (
                        "months",
                        FluentValue::from(i64::try_from(months).unwrap_or(i64::MAX)),
                    ),
                ],
            ),
        )
    } else {
        (
            "sub",
            i18n::t_args(
                "rs-kick-sub",
                &[("user", FluentValue::from(username.as_str()))],
            ),
        )
    };
    let mut msg = build_event_message(channel_key, &username, msg_id, &system_msg, &user_id);
    // Carry the cumulative months in the Twitch tag vocabulary so the activity feed's
    // generic producer surfaces the resub duration (like Twitch), not just "resubbed".
    msg.tags
        .insert("msg-param-cumulative-months".to_string(), months.to_string());
    msg.tags.insert(
        EVENT_PAYLOAD_TAG.to_string(),
        event_payload(msg_id, &[months.to_string()]),
    );
    Some(msg)
}

/// Decode `App\Events\GiftedSubscriptionsEvent`. Documented Pusher shape:
/// `{ chatroom_id, gifted_usernames: [..], gifter_username }`; also tolerant of
/// the object shape (`gifter: {..}`, `giftees: [{..}]`). One recipient renders
/// as a single gift (`subgift`); many as a community gift (`submysterygift`).
/// NEEDS LIVE CONFIRMATION of the field names.
fn parse_gifted_subs(frame: &Value, channel_key: &str) -> Option<ChatMessage> {
    let data: Value = serde_json::from_str(frame.get("data")?.as_str()?).ok()?;
    let gifter = name_from(data.get("gifter_username"))
        .or_else(|| name_from(data.get("gifter")))
        .unwrap_or_else(|| i18n::t("rs-kick-anonymous"));
    let recipients: Vec<String> = data
        .get("gifted_usernames")
        .or_else(|| data.get("giftees"))
        .or_else(|| data.get("gifted"))
        .and_then(|x| x.as_array())
        .map(|a| a.iter().filter_map(|v| name_from(Some(v))).collect())
        .unwrap_or_default();
    if recipients.is_empty() {
        return None;
    }
    let (msg_id, system_msg) = if recipients.len() == 1 {
        (
            "subgift",
            i18n::t_args(
                "rs-kick-sub-gift-single",
                &[
                    ("gifter", FluentValue::from(gifter.as_str())),
                    ("user", FluentValue::from(recipients[0].as_str())),
                ],
            ),
        )
    } else {
        (
            "submysterygift",
            i18n::t_args(
                "rs-kick-sub-gift-multi",
                &[
                    ("gifter", FluentValue::from(gifter.as_str())),
                    (
                        "count",
                        FluentValue::from(i64::try_from(recipients.len()).unwrap_or(i64::MAX)),
                    ),
                ],
            ),
        )
    };
    // The gifter is the actor on this row, so their id (when the payload carries
    // one) is what the activity feed keys cosmetics on.
    let gifter_id = id_from(data.get("gifter")).unwrap_or_default();
    let mut msg = build_event_message(channel_key, &gifter, msg_id, &system_msg, &gifter_id);
    msg.tags
        .insert(EVENT_PAYLOAD_TAG.to_string(), event_payload(msg_id, &recipients));
    if msg_id == "submysterygift" {
        // Twitch's own tag, so the engine reads a Kick gift bomb as Twitch's.
        msg.tags
            .insert("msg-param-mass-gift-count".to_string(), recipients.len().to_string());
    }
    Some(msg)
}

/// Decode `App\Events\MessageDeletedEvent` into a `CLEARMSG` control frame (a
/// single message removed). Kick's payload carries the deleted message id and
/// usually the acting moderator. SHAPE-TOLERANT — the new arms log the raw
/// payload so the exact fields can be confirmed from a live run.
fn build_clearmsg(frame: &Value, channel_key: &str) -> Option<String> {
    let data: Value = serde_json::from_str(frame.get("data")?.as_str()?).ok()?;
    // Both delete shapes confirmed live: AUTO-mod deletes carry `aiModerated:true` +
    // `violatedRules`; manual deletes carry `aiModerated:false` and NO moderator
    // field (Kick's public delete event never names the human mod).
    let ai_moderated = data
        .get("aiModerated")
        .and_then(|x| x.as_bool())
        .unwrap_or(false);
    // The DELETED MESSAGE id lives under `message.id`. The top-level `id` is the
    // event's own id (different), so don't fall back to it.
    let target_msg_id = data
        .pointer("/message/id")
        .and_then(|x| x.as_str())
        .or_else(|| data.get("message_id").and_then(|x| x.as_str()))?;
    let mut out = json!({
        "type": "CLEARMSG",
        "provider": "kick",
        "channel": channel_key,
        "target_msg_id": target_msg_id,
    });
    // Confirmed live: Kick's AUTO-moderation deletes carry `aiModerated:true` +
    // `violatedRules:[...]` and no human mod -> surface as AutoMod with the rules as
    // the reason. A human-mod delete (shape not yet seen) falls back to "A
    // moderator" frontend-side; the author + text are recovered from chat history.
    if ai_moderated {
        out["moderator"] = json!("AutoMod");
    } else if let Some(m) =
        name_from(data.get("deleted_by")).or_else(|| name_from(data.get("moderator")))
    {
        out["moderator"] = json!(m);
    }
    if let Some(rules) = data.get("violatedRules").and_then(|r| r.as_array()) {
        let joined = rules
            .iter()
            .filter_map(|r| r.as_str())
            .collect::<Vec<_>>()
            .join(", ");
        if !joined.is_empty() {
            out["reason"] = json!(joined);
        }
    }
    Some(out.to_string())
}

/// Decode `App\Events\UserBannedEvent` into a `CLEARCHAT` control frame (ban or
/// timeout). A present `expires_at` means a timed ban (the frontend reads
/// `ban_duration` in seconds to distinguish timeout from a permanent ban); its
/// absence means a permanent ban. Carries the banned user + the acting moderator.
fn build_clearchat(frame: &Value, channel_key: &str) -> Option<String> {
    let data: Value = serde_json::from_str(frame.get("data")?.as_str()?).ok()?;
    // Both shapes CONFIRMED live: a permanent ban is `permanent:true` with no
    // expiry; a timeout is `permanent:false` with `duration:<minutes>` (e.g. 5) +
    // `expires_at:<ISO>`. Both carry `user{id,username}` + `banned_by{username}`
    // (Kick names the acting moderator, unlike Twitch's anonymous IRC).
    let permanent = data
        .get("permanent")
        .and_then(|x| x.as_bool())
        .unwrap_or(false);
    let user = data.get("user");
    let target_user_id = user
        .and_then(|u| u.get("id"))
        .and_then(|x| {
            x.as_u64()
                .map(|n| n.to_string())
                .or_else(|| x.as_str().map(String::from))
        })?;
    let target_user = user
        .and_then(|u| u.get("username").or_else(|| u.get("slug")))
        .and_then(|x| x.as_str())
        .map(String::from)
        .unwrap_or_default();
    let mut out = json!({
        "type": "CLEARCHAT",
        "provider": "kick",
        "channel": channel_key,
        "target_user_id": target_user_id,
        "target_user": target_user,
    });
    // Permanent ban => no `ban_duration` (the frontend reads its absence as a ban).
    // Timeout => `duration` is MINUTES (confirmed: duration:5 == a 5-min timeout),
    // so convert to seconds; fall back to computing from `expires_at` if absent.
    if !permanent {
        let secs = data
            .get("duration")
            .and_then(|x| x.as_i64())
            .or_else(|| {
                data.get("duration")
                    .and_then(|x| x.as_str())
                    .and_then(|s| s.parse().ok())
            })
            .map(|mins| mins * 60)
            .or_else(|| {
                data.get("expires_at")
                    .and_then(|x| x.as_str())
                    .and_then(kick_secs_until)
            });
        if let Some(s) = secs {
            out["ban_duration"] = json!(s);
        }
    }
    if let Some(m) = name_from(data.get("banned_by")).or_else(|| name_from(data.get("moderator"))) {
        out["moderator"] = json!(m);
    }
    Some(out.to_string())
}

/// Seconds from now until an RFC3339/ISO timestamp (Kick timeout `expires_at`),
/// clamped to at least 1. None if it can't be parsed or is already past.
fn kick_secs_until(iso: &str) -> Option<i64> {
    let when = chrono::DateTime::parse_from_rfc3339(iso).ok()?;
    let secs = when.timestamp() - chrono::Utc::now().timestamp();
    (secs > 0).then(|| secs.max(1))
}

/// Decode `App\Events\PinnedMessageCreatedEvent` into a `PINNED` control frame
/// shaped like the frontend's `PinnedMessage` (so it drives the SAME pinned banner
/// Twitch uses). Kick gives the whole message + who pinned it; we don't get an
/// avatar or Twitch-format badges, so those are left empty.
fn build_pinned(frame: &Value, channel_key: &str) -> Option<String> {
    let data: Value = serde_json::from_str(frame.get("data")?.as_str()?).ok()?;
    let msg = data.get("message")?;
    let message_id = msg.get("id").and_then(|x| x.as_str())?;
    let id_str = |v: Option<&Value>| {
        v.and_then(|x| {
            x.as_u64()
                .map(|n| n.to_string())
                .or_else(|| x.as_str().map(String::from))
        })
        .unwrap_or_default()
    };
    let sender = msg.get("sender");
    let pinned_by = data.get("pinnedBy");
    let pin = json!({
        "id": message_id,
        "message_id": message_id,
        "type": "kick",
        "message_text": strip_emote_tokens(msg.get("content").and_then(|x| x.as_str()).unwrap_or("")),
        "sender_id": id_str(sender.and_then(|s| s.get("id"))),
        "sender_name": sender.and_then(|s| s.get("username")).and_then(|x| x.as_str()).unwrap_or(""),
        "sender_color": sender.and_then(|s| s.pointer("/identity/color")).and_then(|x| x.as_str()).unwrap_or(""),
        "sender_avatar": "",
        "sender_badges": [],
        "pinned_by": pinned_by.and_then(|p| p.get("username")).and_then(|x| x.as_str()).unwrap_or(""),
        "pinned_by_id": id_str(pinned_by.and_then(|p| p.get("id"))),
        "pinned_by_avatar": "",
        "started_at": msg.get("created_at").and_then(|x| x.as_str()).unwrap_or(""),
    });
    let out = json!({ "type": "PINNED", "provider": "kick", "channel": channel_key, "pin": pin });
    Some(out.to_string())
}

/// Build a ROOMSTATE control frame from Kick chatroom settings.
///
/// Emits exactly the shape `irc_service` produces for Twitch, because the store
/// merges ROOMSTATE partially (absent keys keep their previous value) and gates
/// the composer on it. `r9k` is omitted: Kick has no unique-chat mode, and
/// sending `false` would clear a value that was never ours to set.
///
/// Tolerant of BOTH shapes Kick uses for these settings, since the same fields
/// arrive nested from the Pusher event and flat from the REST channel payload:
///   nested: `{"slow_mode": {"enabled": true, "message_interval": 6}}`
///   flat:   `{"slow_mode": true, "message_interval": 6}`
fn build_roomstate(s: &Value, channel_key: &str) -> String {
    let on = |k: &str| -> bool {
        match s.get(k) {
            Some(Value::Bool(b)) => *b,
            Some(v) => v.get("enabled").and_then(|x| x.as_bool()).unwrap_or(false),
            None => false,
        }
    };
    // The detail number lives inside the mode object when nested, and as a
    // sibling key when flat.
    let num = |nested_in: &str, nested_key: &str, flat: &str| -> u64 {
        s.get(nested_in)
            .and_then(|v| v.get(nested_key))
            .and_then(|x| x.as_u64())
            .or_else(|| s.get(flat).and_then(|x| x.as_u64()))
            .unwrap_or(0)
    };
    let slow = if on("slow_mode") { num("slow_mode", "message_interval", "message_interval") } else { 0 };
    // -1 is "off" and 0 is "any follower", matching Twitch's followers-only tag.
    let followers_only = if on("followers_mode") {
        num("followers_mode", "min_duration", "following_min_duration") as i64
    } else {
        -1
    };
    // The modes in words for the message box. Kick says nothing about the
    // viewer's standing on this event, so the words claim nothing about it.
    let modes = crate::services::room_modes::describe(
        &crate::services::room_modes::ModesIn {
            slow_seconds: slow,
            followers_only_minutes: followers_only,
            subs_only: on("subscribers_mode"),
            emote_only: on("emotes_mode"),
            unique: false,
        },
        crate::services::room_modes::Standing::Unknown,
    );
    json!({
        "type": "ROOMSTATE",
        "provider": "kick",
        "channel": channel_key,
        "slow": slow,
        "subs_only": on("subscribers_mode"),
        "followers_only": followers_only,
        "emote_only": on("emotes_mode"),
        "modes": modes,
    })
    .to_string()
}

/// Replace Kick's inline `[emote:<id>:<name>]` tokens with just the emote name,
/// for plain-text surfaces like the pinned-message banner.
fn strip_emote_tokens(content: &str) -> String {
    let mut out = String::with_capacity(content.len());
    let mut rest = content;
    while let Some(start) = rest.find("[emote:") {
        out.push_str(&rest[..start]);
        let after = &rest[start..];
        let Some(end) = after.find(']') else {
            rest = after;
            break;
        };
        if let Some(colon) = after[7..end].find(':') {
            out.push_str(&after[7 + colon + 1..end]);
        }
        rest = &after[end + 1..];
    }
    out.push_str(rest);
    out
}

/// Map Kick's `identity.badges` into the unified Badge list. Kick global badges
/// (broadcaster/moderator/vip/og/founder/...) carry no image URL, so the
/// frontend maps the `name` (type) to a bundled icon; `version` carries the
/// subscriber month count. Custom per-channel subscriber art is a later pass.
fn parse_badges(identity: Option<&Value>, slug: &str) -> Vec<Badge> {
    let Some(identity) = identity else {
        return Vec::new();
    };
    // The channel's real custom subscriber badge art, if captured during resolve.
    // The cache is keyed by lowercased slug, so look up the same way.
    let subs = sub_badges_cache()
        .lock()
        .ok()
        .and_then(|mut m| m.get(&slug.to_lowercase()).cloned());

    // (sort_order, Badge). Kick renders the MERGED set of `badges` (role badges)
    // and `badges_v2` (level / gamification art) ordered by each entry's
    // `sort_order`, so collect both with their order and sort at the end.
    let mut ordered: Vec<(i64, Badge)> = Vec::new();

    // Role badges (broadcaster/moderator/vip/og/founder/subscriber/...). They
    // carry no image: the frontend maps the type to a bundled icon, except
    // `subscriber`, which resolves to the channel's real custom art by month tier.
    if let Some(arr) = identity.get("badges").and_then(|b| b.as_array()) {
        for b in arr {
            let Some(kind) = b.get("type").and_then(|t| t.as_str()) else {
                continue;
            };
            let text = b.get("text").and_then(|t| t.as_str()).unwrap_or(kind);
            let count = b.get("count").and_then(|c| c.as_u64());
            let sort = b.get("sort_order").and_then(|s| s.as_i64()).unwrap_or(1000);
            let image = if kind == "subscriber" {
                subs.as_ref()
                    .and_then(|s| match_sub_badge(s, count.unwrap_or(0) as u32))
            } else {
                None
            };
            ordered.push((
                sort,
                Badge {
                    name: kind.to_string(),
                    version: count
                        .map(|c| c.to_string())
                        .unwrap_or_else(|| "1".to_string()),
                    image_url_1x: image,
                    image_url_2x: None,
                    image_url_4x: None,
                    title: Some(text.to_string()),
                    description: None,
                },
            ));
        }
    }

    // `badges_v2`: Kick's newer badge set (the account-level / gamification badge,
    // and any badge whose art Kick bakes in) with a ready-to-render `image_url`.
    // The old `badges` array does NOT carry these, so without this the level badge
    // Kick shows next to every chatter would be missing.
    if let Some(arr) = identity.get("badges_v2").and_then(|b| b.as_array()) {
        for b in arr {
            let Some(name) = b.get("name").and_then(|t| t.as_str()) else {
                continue;
            };
            let Some(img) = b
                .get("image_url")
                .and_then(|t| t.as_str())
                .filter(|s| !s.is_empty())
            else {
                continue;
            };
            let sort = b.get("sort_order").and_then(|s| s.as_i64()).unwrap_or(1000);
            // Friendly tooltip: "Level 16" when the metadata carries a level.
            let level = b.pointer("/metadata/level").and_then(|l| l.as_u64());
            let title = match (name, level) {
                ("level", Some(n)) => i18n::t_args(
                    "rs-kick-badge-level",
                    &[(
                        "level",
                        FluentValue::from(i64::try_from(n).unwrap_or(i64::MAX)),
                    )],
                ),
                _ => name.to_string(),
            };
            ordered.push((
                sort,
                Badge {
                    name: name.to_string(),
                    version: level.map(|n| n.to_string()).unwrap_or_else(|| "1".to_string()),
                    image_url_1x: Some(img.to_string()),
                    image_url_2x: None,
                    image_url_4x: None,
                    title: Some(title),
                    description: None,
                },
            ));
        }
    }

    ordered.sort_by_key(|(s, _)| *s);
    ordered.into_iter().map(|(_, b)| b).collect()
}

/// Pick the subscriber badge for `months`: exact tier, else the highest tier the
/// chatter has passed.
fn match_sub_badge(subs: &[(u32, String)], months: u32) -> Option<String> {
    subs.iter()
        .find(|(m, _)| *m == months)
        .map(|(_, s)| s.clone())
        .or_else(|| {
            subs.iter()
                .filter(|(m, _)| *m <= months)
                .max_by_key(|(m, _)| *m)
                .map(|(_, s)| s.clone())
        })
}

/// A channel's custom subscriber art for `months`: the tier held, else its
/// lowest tier (what a new subscriber would wear). `None` when it has none.
pub(crate) fn sub_badge_or_lowest(subs: &[(u32, String)], months: u32) -> Option<String> {
    match_sub_badge(subs, months).or_else(|| subs.iter().min_by_key(|(m, _)| *m).map(|(_, s)| s.clone()))
}

/// The Kick channel `slug`'s custom subscriber art from the resolve cache, as
/// `sub_badge_or_lowest` picks it.
pub fn sub_badge_art(slug: &str, months: u32) -> Option<String> {
    let subs = sub_badges_cache().lock().ok().and_then(|mut m| m.get(&slug.to_lowercase()).cloned())?;
    sub_badge_or_lowest(&subs, months)
}

/// Split Kick content into text + emote segments. Kick inlines its native emotes
/// as `[emote:<id>:<name>]` (image at files.kick.com); between those tokens we
/// match words against the channel's 7TV set so 7TV emotes render too. Returns
/// the segments plus a plain-text rendering (emote tokens replaced by their names).
fn parse_segments(content: &str, slug: &str) -> (Vec<MessageSegment>, String) {
    let mut segments: Vec<MessageSegment> = Vec::new();
    let mut plain = String::new();
    let mut rest = content;

    while let Some(start) = rest.find("[emote:") {
        if start > 0 {
            push_text_run(&mut segments, &mut plain, &rest[..start], slug);
        }
        let after = &rest[start..];
        if let Some(end_rel) = after.find(']') {
            let inner = &after[7..end_rel]; // between "[emote:" and "]"
            if let Some(colon) = inner.find(':') {
                let id = &inner[..colon];
                let name = &inner[colon + 1..];
                segments.push(MessageSegment::Emote {
                    content: name.to_string(),
                    emote_id: Some(id.to_string()),
                    emote_url: format!("https://files.kick.com/emotes/{}/fullsize", id),
                    is_zero_width: None,
                    modifier_flags: None,
                    is_personal: None,
                    local_path: None,
                    is_unlisted: false,
                });
                plain.push_str(name);
            } else {
                push_text_run(&mut segments, &mut plain, &after[..=end_rel], slug);
            }
            rest = &after[end_rel + 1..];
        } else {
            // No closing bracket: treat the remainder as text.
            break;
        }
    }
    if !rest.is_empty() {
        push_text_run(&mut segments, &mut plain, rest, slug);
    }
    (segments, plain)
}

/// Emit a run of plain text, baking any whitespace-delimited word that matches the
/// channel's 7TV set into an emote segment (original whitespace preserved).
fn push_text_run(segments: &mut Vec<MessageSegment>, plain: &mut String, text: &str, slug: &str) {
    let mut buf = String::new(); // pending non-emote text (words + whitespace)
    let chars: Vec<char> = text.chars().collect();
    let mut i = 0;
    while i < chars.len() {
        if chars[i].is_whitespace() {
            buf.push(chars[i]);
            i += 1;
            continue;
        }
        let start = i;
        while i < chars.len() && !chars[i].is_whitespace() {
            i += 1;
        }
        let word: String = chars[start..i].iter().collect();
        match kick_emotes::lookup(slug, &word) {
            Some(e) => {
                if !buf.is_empty() {
                    plain.push_str(&buf);
                    segments.push(MessageSegment::Text {
                        content: std::mem::take(&mut buf),
                    });
                }
                plain.push_str(&word);
                segments.push(MessageSegment::Emote {
                    content: word,
                    emote_id: Some(e.id),
                    emote_url: e.url,
                    is_zero_width: Some(e.zero_width),
                    modifier_flags: None,
                    is_personal: None,
                    local_path: None,
                    is_unlisted: e.is_unlisted,
                });
            }
            None => buf.push_str(&word),
        }
    }
    if !buf.is_empty() {
        plain.push_str(&buf);
        segments.push(MessageSegment::Text { content: buf });
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn kick_gives_a_ping_thirty_seconds_to_be_answered() {
        assert_eq!(read_wait(false), Duration::from_secs(100), "an idle socket pings before Pusher's 120 s");
        assert_eq!(read_wait(true), Duration::from_secs(30), "a ping out waits Pusher's pong deadline");
    }

    #[test]
    fn kick_reconnects_back_off_to_a_minute() {
        assert_eq!(reconnect_delay(0), Duration::from_secs(3));
        assert_eq!(reconnect_delay(1), Duration::from_secs(6));
        assert_eq!(reconnect_delay(4), Duration::from_secs(48));
        assert_eq!(reconnect_delay(5), Duration::from_secs(60));
        assert_eq!(reconnect_delay(40), Duration::from_secs(60));
    }

    #[test]
    fn parses_text_and_emotes() {
        let (segs, plain) = parse_segments("hi [emote:39261:KEKW] there", "test");
        assert_eq!(plain, "hi KEKW there");
        assert_eq!(segs.len(), 3);
        match &segs[1] {
            MessageSegment::Emote { emote_url, content, .. } => {
                assert!(emote_url.contains("39261"));
                assert_eq!(content, "KEKW");
            }
            _ => panic!("expected emote segment"),
        }
    }

    #[test]
    fn plain_text_is_one_segment() {
        let (segs, plain) = parse_segments("just talking", "test");
        assert_eq!(plain, "just talking");
        assert_eq!(segs.len(), 1);
    }
}

#[cfg(test)]
mod playback_freshness_tests {
    use super::*;
    use base64::Engine as _;

    fn jwt(payload: &str) -> String {
        let body = base64::engine::general_purpose::URL_SAFE_NO_PAD.encode(payload);
        format!("eyJhbGciOiJFUzM4NCJ9.{}.c2ln", body)
    }

    fn master(token: &str) -> String {
        format!(
            "https://abc.us-west-2.playback.live-video.net/api/video/v1/us-west-2.1.channel.x.m3u8?token={}&player_version=1.0",
            token
        )
    }

    fn meta_with(playback_url: Option<&str>) -> KickChannelMeta {
        KickChannelMeta {
            is_live: true,
            playback_url: playback_url.map(str::to_string),
            ..Default::default()
        }
    }

    #[test]
    fn a_signed_url_is_fresh_until_shortly_before_its_exp() {
        let stamped_at = Instant::now();
        let stamped = Some(stamped_at);
        let now = stamped_at + Duration::from_secs(600);
        assert!(playback_is_fresh(stamped, Some(10_000), now, 9_000));
        assert!(!playback_is_fresh(stamped, Some(10_000), now, 10_000 - PLAYBACK_EXP_MARGIN_SECS));
        assert!(!playback_is_fresh(stamped, Some(10_000), now, 12_000));
    }

    #[test]
    fn without_an_exp_a_url_is_fresh_for_the_fallback_window() {
        let stamped = Some(Instant::now());
        let soon_after = stamped.unwrap() + Duration::from_secs(5);
        let past_window = stamped.unwrap() + PLAYBACK_FRESH_FALLBACK + Duration::from_secs(1);
        assert!(playback_is_fresh(stamped, None, soon_after, 0));
        assert!(!playback_is_fresh(stamped, None, past_window, 0));
    }

    #[test]
    fn an_unstamped_entry_is_never_fresh() {
        assert!(!playback_is_fresh(None, Some(u64::MAX), Instant::now(), 0));
        assert!(!playback_is_fresh(None, None, Instant::now(), 0));
    }

    #[test]
    fn reads_exp_from_the_signed_master_url() {
        let url = master(&jwt(r#"{"aws:channel-arn":"arn","exp":1765300000}"#));
        assert_eq!(signed_url_expiry(&url), Some(1_765_300_000));
    }

    #[test]
    fn a_malformed_or_missing_jwt_has_no_exp() {
        assert_eq!(jwt_exp("not-a-jwt"), None);
        assert_eq!(jwt_exp("a.b"), None);
        assert_eq!(jwt_exp("a.!!!.c"), None);
        assert_eq!(jwt_exp(&format!("{}.extra", jwt(r#"{"exp":5}"#))), None);
        assert_eq!(jwt_exp(&jwt("not json")), None);
        assert_eq!(jwt_exp(&jwt(r#"{"sub":"x"}"#)), None);
        assert_eq!(jwt_exp(&jwt(r#"{"exp":"soon"}"#)), None);
        assert_eq!(signed_url_expiry(&master("plain")), None);
        assert_eq!(signed_url_expiry("not a url"), None);
    }

    #[test]
    fn a_stale_cached_playback_url_is_resolved_again() {
        let meta = meta_with(Some("https://example.test/master.m3u8"));
        assert!(cached_meta_usable(&meta, true, true));
        assert!(!cached_meta_usable(&meta, true, false));
        assert!(!cached_meta_usable(&meta_with(None), true, true));
    }

    #[test]
    fn without_require_playback_any_cached_entry_is_used() {
        assert!(cached_meta_usable(&meta_with(None), false, false));
        assert!(cached_meta_usable(&meta_with(Some("https://example.test/m.m3u8")), false, false));
    }

    #[test]
    fn committing_meta_stamps_it_and_invalidating_clears_the_stamp() {
        let slug = "freshness-stamp-test";
        assert_eq!(meta_stamp(slug), None);
        commit_resolved(
            slug,
            ResolvedChannel {
                chatroom_id: 1,
                sub_badges: Vec::new(),
                meta: Some(meta_with(Some("https://example.test/master.m3u8"))),
                chatroom_settings: None,
            },
        );
        assert!(meta_stamp(slug).is_some());
        assert!(channel_meta(slug).is_some());

        invalidate_meta("Freshness-Stamp-Test");
        assert_eq!(meta_stamp(slug), None);
        assert!(channel_meta(slug).is_none());
    }

    #[test]
    fn channels_resolved_without_a_chat_are_forgotten_and_an_open_chats_is_kept() {
        let mut metas = crate::utils::capped::capped_at::<KickChannelMeta>(8);
        kick_emotes::open("meta-cap-open");
        put_keeping(&mut metas, "meta-cap-open".into(), meta_with(None), kick_emotes::is_open);
        for i in 0..40 {
            put_keeping(&mut metas, format!("meta-cap-{i}"), meta_with(None), kick_emotes::is_open);
        }
        kick_emotes::release("meta-cap-open");
        assert_eq!(metas.len(), 8);
        assert!(metas.contains("meta-cap-open"), "sending needs it as long as the chat is open");
        assert!(metas.contains("meta-cap-39") && !metas.contains("meta-cap-0"));
        assert_eq!(kick_meta_cache().lock().unwrap().cap().get(), crate::utils::capped::CAP);
    }

    #[test]
    fn a_resolve_without_meta_leaves_no_stamp() {
        let slug = "freshness-no-meta-test";
        commit_resolved(
            slug,
            ResolvedChannel {
                chatroom_id: 1,
                sub_badges: Vec::new(),
                meta: None,
                chatroom_settings: None,
            },
        );
        assert_eq!(meta_stamp(slug), None);
    }
}

// --- Fast path: plain HTTP with browser headers ------------------------------
//
// Primary because it is a single request with no browser, no challenge to clear,
// and no profile state to go stale.
//
// The earlier belief that `kick.com/api` is "Cloudflare-403 to plain clients"
// was measured WITHOUT these headers. Kick's edge keys on the Chrome client
// hints (`sec-ch-ua*`) and fetch metadata that a real browser sends; supply the
// full set and the same endpoint answers 200, `playback_url` included (verified
// 2026-08-20). The hidden webview stays as the fallback for the day that stops
// being true.

/// Chrome's client hints and fetch metadata, which are what the edge actually
/// checks. Derived from the UA's major version so the two can never disagree.
fn browser_headers(slug: &str) -> reqwest::header::HeaderMap {
    use reqwest::header::{HeaderMap, HeaderValue, ACCEPT, ACCEPT_LANGUAGE, REFERER, USER_AGENT};
    const UA: &str = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36";
    const CH_UA: &str = "\"Chromium\";v=\"150\", \"Not(A:Brand\";v=\"24\", \"Google Chrome\";v=\"150\"";

    let mut h = HeaderMap::new();
    h.insert(USER_AGENT, HeaderValue::from_static(UA));
    h.insert(ACCEPT, HeaderValue::from_static("application/json"));
    h.insert(ACCEPT_LANGUAGE, HeaderValue::from_static("en-US,en;q=0.9"));
    h.insert("sec-ch-ua", HeaderValue::from_static(CH_UA));
    h.insert("sec-ch-ua-mobile", HeaderValue::from_static("?0"));
    h.insert("sec-ch-ua-platform", HeaderValue::from_static("\"Windows\""));
    h.insert("sec-fetch-dest", HeaderValue::from_static("empty"));
    h.insert("sec-fetch-mode", HeaderValue::from_static("cors"));
    h.insert("sec-fetch-site", HeaderValue::from_static("same-origin"));
    if let Ok(v) = HeaderValue::from_str(&format!("https://kick.com/{}", slug)) {
        h.insert(REFERER, v);
    }
    h
}

static HTTP_RESOLVE: once_cell::sync::Lazy<reqwest::Client> = once_cell::sync::Lazy::new(|| {
    reqwest::Client::builder()
        .timeout(Duration::from_secs(12))
        // rustls, NOT the platform TLS stack, and this is load-bearing. Kick's
        // edge fingerprints the TLS handshake: with Windows' Schannel the exact
        // same request 403s, and over rustls it returns 200. Measured on all
        // three combinations — schannel/h1: 403, rustls/h1: 403,
        // rustls/h2: 200 — so the HTTP version matters too and must be left to
        // negotiate up to h2, the way a browser does. Do not "simplify" either
        // half of this back to the default client.
        .use_rustls_tls()
        .build()
        .unwrap_or_else(|_| reqwest::Client::new())
});

#[derive(serde::Deserialize)]
struct HttpChannel {
    #[serde(default)]
    id: Option<u64>,
    #[serde(default)]
    user_id: Option<u64>,
    #[serde(default)]
    playback_url: Option<String>,
    #[serde(default)]
    user: Option<HttpUser>,
    #[serde(default)]
    chatroom: Option<HttpChatroom>,
    #[serde(default)]
    livestream: Option<HttpLivestream>,
    #[serde(default)]
    subscriber_badges: Vec<HttpSubBadge>,
}

#[derive(serde::Deserialize)]
struct HttpUser {
    #[serde(default)]
    username: Option<String>,
    #[serde(default)]
    profile_pic: Option<String>,
}

#[derive(serde::Deserialize)]
struct HttpChatroom {
    #[serde(default)]
    id: Option<u64>,
    // MEASURE (chat-parity): the chatroom object also carries the room's mode
    // settings (slow/subscribers/followers/emotes), but the exact field names and
    // whether they are flat booleans or nested objects has never been captured
    // from a live payload. Collected here so one resolve reveals the real shape;
    // once `build_roomstate` is written against it, this and its log can go.
    #[serde(flatten)]
    settings: serde_json::Map<String, Value>,
}

#[derive(serde::Deserialize)]
struct HttpLivestream {
    #[serde(default)]
    viewer_count: Option<u64>,
    #[serde(default)]
    start_time: Option<String>,
    #[serde(default)]
    session_title: Option<String>,
}

#[derive(serde::Deserialize)]
struct HttpSubBadge {
    #[serde(default)]
    months: Option<u32>,
    #[serde(default)]
    badge_image: Option<HttpBadgeImage>,
}

#[derive(serde::Deserialize)]
struct HttpBadgeImage {
    #[serde(default)]
    src: Option<String>,
}

/// One plain request for the channel record. Returns None on any failure so the
/// caller falls through to the webview resolver.
async fn resolve_via_http(slug: &str) -> Option<ResolvedChannel> {
    let url = format!("https://kick.com/api/v2/channels/{}", slug);
    let resp = browser_get(&url, slug).await?;
    // Log every failure mode explicitly. Swallowing these with `?` is what made
    // "it fell back to the webview" impossible to explain from the outside.
    let data: HttpChannel = match resp.json().await {
        Ok(d) => d,
        Err(e) => {
            log::warn!("[Kick] http resolve for '{}': response did not parse: {}", slug, e);
            return None;
        }
    };
    let Some(chatroom_id) = data.chatroom.as_ref().and_then(|c| c.id) else {
        log::warn!("[Kick] http resolve for '{}': 200 but no chatroom.id", slug);
        return None;
    };
    // The chatroom object carries the room's mode settings alongside its id.
    // `build_roomstate` reads both the flat shape seen here and the nested shape
    // the Pusher event uses, so whichever Kick sends is handled. Logged once per
    // resolve while the exact field names are still being confirmed live.
    let chatroom_settings = data.chatroom.as_ref().map(|c| c.settings.clone()).filter(|s| !s.is_empty());
    if let Some(s) = &chatroom_settings {
        // Shape confirmed live 2026-08-25 (flat booleans with the numbers as
        // sibling keys), so this is debug now rather than a line on every open.
        log::debug!(
            "[Kick] chatroom settings for '{}': {}",
            slug,
            Value::Object(s.clone())
        );
    }

    // Kick sends start_time as "YYYY-MM-DD HH:MM:SS" (UTC, no zone). Normalize to
    // ISO-UTC so the uptime ticker doesn't read it as local time — the same
    // normalization the injected script does.
    let start_time = data.livestream.as_ref().and_then(|l| l.start_time.clone()).map(|raw| {
        if raw.contains('T') {
            raw
        } else {
            format!("{}Z", raw.replace(' ', "T"))
        }
    });

    let meta = KickChannelMeta {
        user_id: data.user_id,
        channel_id: data.id,
        username: data.user.as_ref().and_then(|u| u.username.clone()),
        viewer_count: data.livestream.as_ref().and_then(|l| l.viewer_count),
        start_time,
        title: data.livestream.as_ref().and_then(|l| l.session_title.clone()),
        profile_pic: data.user.as_ref().and_then(|u| u.profile_pic.clone()),
        is_live: data.livestream.is_some(),
        playback_url: data.playback_url,
    };

    let sub_badges = data
        .subscriber_badges
        .into_iter()
        .filter_map(|b| {
            let src = b.badge_image.and_then(|i| i.src)?;
            Some((b.months.unwrap_or(0), src))
        })
        .collect();

    Some(ResolvedChannel {
        chatroom_id,
        sub_badges,
        meta: Some(meta),
        chatroom_settings: chatroom_settings.map(Value::Object),
    })
}

/// GET a kick.com URL with the browser headers its edge checks for, returning
/// the response only when it succeeded. Shared by the channel resolve and the
/// native-emote fetch so both present identically.
/// `browser_get` plus caller-supplied headers — used by the account sync to
/// attach the session cookie and bearer it read from the webview. A failure
/// keeps its reason, because the follow import treats "signed out" (401),
/// "slow down" (429) and "gone" (404) differently.
pub(crate) async fn browser_get_with(
    url: &str,
    slug: &str,
    extra: &[(&str, String)],
) -> Result<reqwest::Response, GetFailure> {
    let mut headers = browser_headers(slug);
    for (name, value) in extra {
        if let (Ok(n), Ok(v)) = (
            reqwest::header::HeaderName::from_bytes(name.as_bytes()),
            reqwest::header::HeaderValue::from_str(value),
        ) {
            headers.insert(n, v);
        }
    }
    let resp = match HTTP_RESOLVE.get(url).headers(headers).send().await {
        Ok(r) => r,
        Err(e) => {
            log::warn!("[Kick] request to {} failed: {}", url, e);
            return Err(GetFailure::Network);
        }
    };
    if !resp.status().is_success() {
        log::warn!("[Kick] {} returned {}", url, resp.status());
        return Err(GetFailure::Status(resp.status().as_u16()));
    }
    Ok(resp)
}

/// Why `browser_get_with` came back without a usable response.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum GetFailure {
    /// No answer at all: DNS, TLS, a dropped connection or a timeout.
    Network,
    /// Kick answered with this non-success status.
    Status(u16),
}

pub(crate) async fn browser_get(url: &str, slug: &str) -> Option<reqwest::Response> {
    let resp = match HTTP_RESOLVE.get(url).headers(browser_headers(slug)).send().await {
        Ok(r) => r,
        Err(e) => {
            log::warn!("[Kick] request to {} failed: {}", url, e);
            return None;
        }
    };
    if !resp.status().is_success() {
        log::warn!("[Kick] {} returned {}", url, resp.status());
        return None;
    }
    Some(resp)
}

/// What Kick's channel API says about one exact slug.
enum SlugAnswer {
    /// The channel exists, under this slug as Kick spells it.
    Found(String),
    /// Kick answered 404: no channel has this slug.
    Missing,
    /// No answer worth trusting (network, the edge's bot check, a bad body).
    Unreachable,
}

async fn ask_kick_for_slug(slug: &str) -> SlugAnswer {
    let url = format!("https://kick.com/api/v2/channels/{}", slug);
    let resp = match HTTP_RESOLVE.get(&url).headers(browser_headers(slug)).send().await {
        Ok(r) => r,
        Err(e) => {
            log::warn!("[Kick] slug lookup for {} failed: {}", slug, e);
            return SlugAnswer::Unreachable;
        }
    };
    if resp.status() == reqwest::StatusCode::NOT_FOUND {
        return SlugAnswer::Missing;
    }
    if !resp.status().is_success() {
        log::warn!("[Kick] slug lookup for {} returned {}", slug, resp.status());
        return SlugAnswer::Unreachable;
    }
    match resp.json::<Value>().await {
        Ok(v) => match v.get("slug").and_then(|s| s.as_str()).filter(|s| !s.is_empty()) {
            Some(found) => SlugAnswer::Found(found.to_lowercase()),
            None => SlugAnswer::Unreachable,
        },
        Err(_) => SlugAnswer::Unreachable,
    }
}

/// Every spelling a Kick name could mean, as typed first.
///
/// Kick's API answers only the exact slug, and whether a username's
/// underscores became hyphens in its slug depends on the account (one
/// `Some_Name` is `some-name` on Kick, another keeps `other_name`). Usernames
/// hold underscores, never hyphens, so a slug is all one or the other: the
/// other spelling swaps every `_` for `-`, or every `-` for `_`.
fn kick_slug_spellings(name: &str) -> Vec<String> {
    let mut out = vec![name.to_string()];
    for other in [name.replace('_', "-"), name.replace('-', "_")] {
        if !out.contains(&other) {
            out.push(other);
        }
    }
    out
}

/// The slug Kick knows a typed channel name by.
///
/// `Ok` carries Kick's own spelling when it knows the channel. When Kick can't
/// be asked, the name comes back unchanged, so an add still goes through the
/// way it did before this lookup existed. `Err` means Kick answered and has no
/// channel under any spelling of the name; it is worded for the add box.
pub async fn resolve_slug(name: &str) -> Result<String, String> {
    let name = name.trim().trim_start_matches('@').to_ascii_lowercase();
    if name.is_empty() || !name.chars().all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-') {
        return Err(i18n::t("rs-kick-invalid-channel-name"));
    }
    let mut unreachable = false;
    for spelling in kick_slug_spellings(&name) {
        match ask_kick_for_slug(&spelling).await {
            SlugAnswer::Found(slug) => return Ok(slug),
            SlugAnswer::Missing => {}
            SlugAnswer::Unreachable => unreachable = true,
        }
    }
    if unreachable {
        Ok(name)
    } else {
        Err(i18n::t_args(
            "rs-kick-channel-not-found",
            &[("name", FluentValue::from(name.as_str()))],
        ))
    }
}

#[cfg(test)]
mod slug_spelling_tests {
    use super::*;

    #[test]
    fn a_name_is_tried_as_typed_then_with_the_other_separator() {
        assert_eq!(kick_slug_spellings("some_name"), vec!["some_name", "some-name"]);
        assert_eq!(kick_slug_spellings("some-name"), vec!["some-name", "some_name"]);
        assert_eq!(kick_slug_spellings("xqc"), vec!["xqc"]);
    }

    /// Hit Kick's API with two real accounts found on its live list, one whose
    /// slug turned the underscore into a hyphen and one that kept it. Opt-in
    /// because it needs the network (and those accounts could be renamed):
    ///
    /// ```text
    /// cargo test --no-default-features resolves_both_kick_spellings -- --ignored
    /// ```
    #[tokio::test]
    #[ignore = "needs the network"]
    async fn resolves_both_kick_spellings() {
        assert_eq!(resolve_slug("Sali_Vali97").await.unwrap(), "sali-vali97");
        assert_eq!(resolve_slug("azizos-chafchaa").await.unwrap(), "azizos_chafchaa");
        assert!(resolve_slug("no_such_channel_zz9").await.is_err());
        assert!(resolve_slug("two words").await.is_err());
    }
}

#[cfg(test)]
mod roomstate_tests {
    use super::*;

    fn parse(frame: &str) -> Value {
        serde_json::from_str(frame).unwrap()
    }

    #[test]
    fn a_history_reply_reads_its_parent_from_string_metadata() {
        // The history API's shape: `metadata` is a JSON string.
        let row = json!({
            "id": "m2", "chatroom_id": 1, "content": "agreed", "type": "reply",
            "created_at": "2026-10-16T20:00:00Z",
            "sender": { "id": 7, "username": "Replier", "slug": "replier", "identity": { "color": "#fff", "badges": [] } },
            "metadata": "{\"original_sender\":{\"id\":9,\"username\":\"Parent\"},\"original_message\":{\"id\":\"m1\",\"content\":\"hello there\"}}"
        });
        let framed = json!({ "data": serde_json::to_string(&row).unwrap() });
        let msg = parse_chat_message(&framed, "kick:somebody").expect("a row");
        let reply = msg.metadata.reply_info.expect("a reply");
        assert_eq!(reply.parent_display_name, "Parent");
        assert_eq!(reply.parent_msg_body, "hello there");
        assert_eq!(reply.parent_msg_id, "m1");
    }

    #[test]
    fn a_reply_with_no_parent_is_a_plain_row() {
        let row = json!({
            "id": "m3", "chatroom_id": 1, "content": "hm", "type": "reply",
            "created_at": "2026-10-16T20:00:00Z",
            "sender": { "id": 7, "username": "Replier", "slug": "replier", "identity": { "color": "#fff", "badges": [] } },
            "metadata": "{}"
        });
        let framed = json!({ "data": serde_json::to_string(&row).unwrap() });
        let msg = parse_chat_message(&framed, "kick:somebody").expect("a row");
        assert!(msg.metadata.reply_info.is_none());
    }

    #[test]
    fn reads_the_nested_pusher_shape() {
        let data = serde_json::json!({
            "id": 281473,
            "slow_mode": { "enabled": true, "message_interval": 6 },
            "subscribers_mode": { "enabled": true },
            "followers_mode": { "enabled": true, "min_duration": 10 },
            "emotes_mode": { "enabled": false }
        });
        let out = parse(&build_roomstate(&data, "kick:xqc"));

        assert_eq!(out["type"], "ROOMSTATE");
        assert_eq!(out["channel"], "kick:xqc");
        assert_eq!(out["slow"], 6);
        assert_eq!(out["subs_only"], true);
        assert_eq!(out["followers_only"], 10);
        assert_eq!(out["emote_only"], false);
        // Kick has no unique-chat mode; sending r9k would clear a value the
        // store merges from elsewhere.
        assert!(out.get("r9k").is_none());
        // The same modes in words for the message box, claiming nothing about
        // the viewer's standing.
        let kinds: Vec<&str> = out["modes"]["modes"]
            .as_array()
            .unwrap()
            .iter()
            .map(|m| m["kind"].as_str().unwrap())
            .collect();
        assert_eq!(kinds, vec!["subs_only", "followers_only", "slow"]);
        assert_eq!(out["modes"]["modes"][1]["label"], "Followers-only chat (10 minutes)");
        assert_eq!(out["modes"]["chip"], "Sub-only");
        assert_eq!(out["modes"]["prompt"], "Subscriber-only");
        assert_eq!(out["modes"]["prompt_short"], "Sub-only");
        assert_eq!(out["modes"]["standing"], Value::Null);
    }

    #[test]
    fn reads_the_flat_rest_shape() {
        let data = serde_json::json!({
            "id": 281473,
            "slow_mode": true,
            "message_interval": 6,
            "subscribers_mode": false,
            "followers_mode": true,
            "following_min_duration": 10,
            "emotes_mode": true
        });
        let out = parse(&build_roomstate(&data, "kick:xqc"));

        assert_eq!(out["slow"], 6);
        assert_eq!(out["subs_only"], false);
        assert_eq!(out["followers_only"], 10);
        assert_eq!(out["emote_only"], true);
    }

    #[test]
    fn off_modes_use_the_twitch_sentinels() {
        let data = serde_json::json!({
            "slow_mode": { "enabled": false, "message_interval": 6 },
            "subscribers_mode": { "enabled": false },
            "followers_mode": { "enabled": false, "min_duration": 10 },
            "emotes_mode": { "enabled": false }
        });
        let out = parse(&build_roomstate(&data, "kick:xqc"));

        // Slow off is 0 seconds and followers-only off is -1 minutes, matching
        // the tags the frontend already interprets for Twitch. A stale interval
        // must not leak through while the mode is off.
        assert_eq!(out["slow"], 0);
        assert_eq!(out["followers_only"], -1);
    }

    #[test]
    fn followers_only_with_no_minimum_is_zero_not_off() {
        // "Any follower may chat" is 0; only -1 means the mode is off.
        let data = serde_json::json!({ "followers_mode": { "enabled": true } });
        let out = parse(&build_roomstate(&data, "kick:xqc"));
        assert_eq!(out["followers_only"], 0);
    }

    #[test]
    fn an_empty_payload_reports_every_mode_off() {
        let out = parse(&build_roomstate(&serde_json::json!({}), "kick:xqc"));
        assert_eq!(out["slow"], 0);
        assert_eq!(out["subs_only"], false);
        assert_eq!(out["followers_only"], -1);
        assert_eq!(out["emote_only"], false);
    }

    #[test]
    fn pusher_error_code_reads_object_and_encoded_string_payloads() {
        let obj = serde_json::json!({ "event": "pusher:error", "data": { "code": 4001, "message": "App key not found" } });
        let txt = serde_json::json!({ "event": "pusher:error", "data": "{\"code\":4200,\"message\":\"reconnect\"}" });
        assert_eq!(pusher_error_code(&obj), Some(4001));
        assert_eq!(pusher_error_code(&txt), Some(4200));
    }

    #[test]
    fn pusher_internal_subscription_succeeded_and_error_classification() {
        let wire = serde_json::json!({
            "event": "pusher_internal:subscription_succeeded",
            "channel": "chatrooms.12345.v2",
            "data": "{}"
        });
        assert!(is_chatroom_sub_confirmed(&wire, "chatrooms.12345.v2"));
        assert!(!is_chatroom_sub_confirmed(&wire, "chatrooms.99999.v2"));
        let aux = serde_json::json!({
            "event": "pusher_internal:subscription_succeeded",
            "channel": "channel.12345",
            "data": "{}"
        });
        assert!(!is_chatroom_sub_confirmed(&aux, "chatrooms.12345.v2"));
        assert!(is_fatal_pusher_error(Some(4001), true, None, "chatrooms.12345.v2"));
        assert!(is_fatal_pusher_error(Some(4200), true, None, "chatrooms.12345.v2"));
        assert!(!is_fatal_pusher_error(Some(4301), true, Some("channel.12345"), "chatrooms.12345.v2"));
        assert!(!is_fatal_pusher_error(None, true, None, "chatrooms.12345.v2"));
        assert!(is_fatal_pusher_error(None, false, None, "chatrooms.12345.v2"));
    }
}
