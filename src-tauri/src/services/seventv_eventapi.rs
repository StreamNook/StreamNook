// 7TV EventAPI WebSocket client.
//
// One shared connection for the whole app (not per window), mirroring the
// channel_points_websocket_service pattern. It subscribes to a channel's 7TV
// resources when the channel is JOINed (refcount 0 to 1 in irc_service) and
// unsubscribes when the last consumer leaves (1 to 0). Updates are pushed to
// every WebView window via app_handle.emit, the same idiom eventsub_service
// uses, since these events are infrequent.
//
// emote_set.update is applied as a DELTA. The dispatch carries the whole emote
// (id, alias, flags, host files), so the change goes straight into the parse
// dictionary, the picker cache and the disk dictionary, and windows receive the
// composed rows to patch in place. Nothing re-downloads the channel document: on
// a large channel that document is 14 MB and takes 5 to 8 s, and re-fetching it
// on every change inside this read loop both stalled the socket and, whenever
// the fetch timed out, dropped the change with no retry (2026-09-07).
//
// Cosmetics (entitlement.*) ride the same connection; see handle_entitlement.
//
// Reconnects RESUME the previous session first (the server replays missed
// dispatches), fall back to a fresh subscribe plus a per-channel resync, back
// off exponentially with jitter, and honour the close codes the protocol
// documents (4007 maintenance waits at least five minutes).

use futures_util::{SinkExt, StreamExt};
use log::{debug, error, info, warn};
use serde_json::{json, Value};
use std::collections::HashMap;
use std::sync::Arc;
use std::sync::OnceLock;
use crate::rt::AppHandle;
use tauri::Emitter;
use tokio::sync::{mpsc, RwLock};
use tokio::time::{sleep, timeout, Duration, Instant};
use tokio_tungstenite::{connect_async, tungstenite::Message};

use crate::services::emote_service::{self, Emote, EmoteService, SeventvIds, SeventvSetDelta};
use crate::services::irc_service::IrcService;

const EVENTAPI_URL: &str = "wss://events.7tv.io/v3";
const SEVENTV_GQL_URL: &str = "https://7tv.io/v4/gql";

// Opcodes, per the protocol README (github.com/SevenTV/EventAPI, archived).
const OP_DISPATCH: u64 = 0;
const OP_HELLO: u64 = 1;
const OP_RECONNECT: u64 = 4;
const OP_ACK: u64 = 5;
const OP_ERROR: u64 = 6;
const OP_END_OF_STREAM: u64 = 7;
const OP_RESUME: u64 = 34;
const OP_SUBSCRIBE: u64 = 35;
const OP_UNSUBSCRIBE: u64 = 36;

const HELLO_TIMEOUT: Duration = Duration::from_secs(30);
const RESUME_ACK_TIMEOUT: Duration = Duration::from_secs(5);
// Heartbeats are server-to-client only and were measured at 46.9 to 48.6 s
// (2026-09-07); the README calls the connection dead after three missed cycles.
// The live value comes from HELLO each session; this is only the fallback.
const DEFAULT_READ_TIMEOUT: Duration = Duration::from_secs(150);
const HEARTBEAT_MISSES: u64 = 3;
const BACKOFF_MIN: Duration = Duration::from_secs(1);
const BACKOFF_MAX: Duration = Duration::from_secs(60);
// Close code 4007 (maintenance): "reconnect with a significantly greater
// delay, i.e. at least 5 minutes". 4005: rate limited.
const MAINTENANCE_DELAY: Duration = Duration::from_secs(300);
const RATE_LIMITED_DELAY: Duration = Duration::from_secs(60);

/// When the socket last heard a frame (unix ms; 0 while not connected), and
/// the heartbeat interval its HELLO named, for the check after a phone comes
/// back to the foreground.
static LAST_HEARD_MS: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(0);
static HEARTBEAT_MS: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(48_000);

fn now_ms() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

fn heard_now() {
    LAST_HEARD_MS.store(now_ms(), std::sync::atomic::Ordering::Relaxed);
}

/// Ends the current session at once (it then reconnects and resumes).
fn reconnect_now() -> &'static tokio::sync::Notify {
    static NOTIFY: OnceLock<tokio::sync::Notify> = OnceLock::new();
    NOTIFY.get_or_init(tokio::sync::Notify::new)
}

/// The app is back in front after a long absence (a phone's chat rebuild).
/// A frozen process misses heartbeats and 7TV drops the socket, but the read
/// timeout only notices a few minutes later; meanwhile every live emote
/// change is lost. A socket that heard nothing for over a heartbeat cycle is
/// reconnected now (it resumes, or resyncs every channel's set).
pub fn check_after_resume() {
    let last = LAST_HEARD_MS.load(std::sync::atomic::Ordering::Relaxed);
    if last == 0 {
        return; // not connected; the connect loop is already on it
    }
    let quiet = now_ms().saturating_sub(last);
    if quiet > HEARTBEAT_MS.load(std::sync::atomic::Ordering::Relaxed) + 10_000 {
        info!("[7TV EventAPI] quiet for {}s after resume, reconnecting", quiet / 1000);
        reconnect_now().notify_waiters();
    }
}

type WsSink = futures_util::stream::SplitSink<
    tokio_tungstenite::WebSocketStream<tokio_tungstenite::MaybeTlsStream<tokio::net::TcpStream>>,
    Message,
>;

/// Desired subscription state for one channel. The map of these is the single
/// source of truth: the connection task re-subscribes every entry on each fresh
/// connect, so a dropped socket self-heals.
#[derive(Clone)]
struct ChannelSub {
    channel_name: String, // lowercase channel key (login / slug / identifier)
    channel_id: String,   // the platform's own user id
    // Which platform `channel_id` belongs to, lowercased ("twitch" / "kick" /
    // "youtube"). Translated for the EventAPI condition by `seventv_platform`.
    platform: String,
    emote_set_id: Option<String>,
    // The channel owner's 7TV user id (NOT the platform id): the subject of the
    // passive presence POST. The platform id in this slot got a silent 400 for
    // months; see `resolve_ids`.
    seventv_user_id: Option<String>,
}

enum Cmd {
    Subscribe(ChannelSub),
    Unsubscribe(ChannelSub),
    /// The channel switched its active set: follow the new set's edits and,
    /// when nothing else still uses it, stop following the old one's.
    SwapSet {
        unsubscribe: Option<String>,
        subscribe: Option<String>,
    },
}

struct Service {
    http: reqwest::Client,
    subs: Arc<RwLock<HashMap<String, ChannelSub>>>, // keyed by lowercase channel name
    cmd_tx: mpsc::UnboundedSender<Cmd>,
}

static SERVICE: OnceLock<Service> = OnceLock::new();

/// Initialize the singleton and spawn its connection task. Idempotent.
pub fn init(app_handle: AppHandle, emote_service: Arc<RwLock<EmoteService>>) {
    if SERVICE.get().is_some() {
        return;
    }

    let (cmd_tx, cmd_rx) = mpsc::unbounded_channel::<Cmd>();
    let subs: Arc<RwLock<HashMap<String, ChannelSub>>> = Arc::new(RwLock::new(HashMap::new()));
    let http = crate::services::http::client().clone();

    let service = Service {
        http: http.clone(),
        subs: subs.clone(),
        cmd_tx,
    };

    // The connection task connects on the first subscribe (no socket while no
    // chat is open); it re-subscribes from `subs` on every fresh connect.
    // Use tauri::async_runtime::spawn (not tokio::spawn): init() runs from the
    // Tauri setup hook, which is OUTSIDE the Tokio runtime context, so a bare
    // tokio::spawn panics with "there is no reactor running".
    tauri::async_runtime::spawn(connection_loop(
        app_handle,
        emote_service,
        http,
        subs,
        cmd_rx,
    ));

    let _ = SERVICE.set(service);
}

/// The subscription table's key: the bare login for Twitch (every existing
/// Twitch call site passes one), `platform:name` for the rest. Keyed by name
/// alone, Twitch `xqc` and Kick `xqc` were one entry: whichever subscribed
/// second was skipped as already subscribed and never got live set updates,
/// and a Twitch PART unsubscribed the Kick channel.
fn sub_key(channel_name: &str, platform: &str) -> String {
    let name = channel_name.to_lowercase();
    match platform.to_lowercase().as_str() {
        "twitch" | "" => name,
        p => format!("{p}:{name}"),
    }
}

/// One opening of a channel's chat. Handed out while the chat is open and good
/// only until it is left, so a subscription that was still waiting on a lookup
/// registers nothing for a chat that is gone.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Wanted(u64);

/// The channels whose chat is open, by sub key, with their current `Wanted`.
/// Checked under the subscription table's write lock; leaving takes the entry
/// out first and the subscription after, so one of the two always sees the other.
fn wanted_channels() -> &'static std::sync::Mutex<HashMap<String, Wanted>> {
    static WANTED: OnceLock<std::sync::Mutex<HashMap<String, Wanted>>> = OnceLock::new();
    WANTED.get_or_init(Default::default)
}

fn want(key: &str) -> Wanted {
    static NEXT: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(1);
    let mut wanted = wanted_channels().lock().unwrap_or_else(|e| e.into_inner());
    *wanted
        .entry(key.to_string())
        .or_insert_with(|| Wanted(NEXT.fetch_add(1, std::sync::atomic::Ordering::Relaxed)))
}

fn still_wanted(key: &str, ticket: Wanted) -> bool {
    wanted_channels().lock().unwrap_or_else(|e| e.into_inner()).get(key) == Some(&ticket)
}

fn forget_want(key: &str) {
    wanted_channels().lock().unwrap_or_else(|e| e.into_inner()).remove(key);
}

/// The channel's ticket if `open` says its chat is open, for a caller with
/// work to do before it subscribes. `open` is asked after the ticket is taken,
/// so a chat left in between (its state first, then `unsubscribe_channel_on`)
/// never keeps one.
pub fn want_channel_if(channel_name: &str, platform: &str, open: impl FnOnce() -> bool) -> Option<Wanted> {
    let key = sub_key(channel_name, platform);
    let ticket = want(&key);
    if open() {
        return Some(ticket);
    }
    forget_want(&key);
    None
}

/// Puts a subscription in the table unless its chat was left meanwhile or
/// another window's got there first.
fn register(map: &mut HashMap<String, ChannelSub>, key: &str, sub: &ChannelSub, ticket: Wanted) -> bool {
    if !still_wanted(key, ticket) || map.contains_key(key) {
        return false;
    }
    map.insert(key.to_string(), sub.clone());
    true
}

/// Subscribe to a Twitch channel's 7TV events. Thin wrapper over
/// `subscribe_channel_on` so every existing Twitch call site is unchanged.
pub async fn subscribe_channel(channel_name: &str, channel_id: &str) {
    subscribe_channel_on(channel_name, channel_id, "twitch").await;
}

/// Subscribe to a channel's 7TV events on a given platform.
///
/// 7TV supports Kick and YouTube identities natively, so provider channels get
/// the same live emote-set updates and cosmetics entitlements Twitch does. If a
/// platform is not on 7TV, `resolve_ids` finds nothing and we skip quietly,
/// which leaves the join-time fetch as the only source, exactly as before.
///
/// Resolving the ids costs one small GQL lookup at most (or nothing, when the
/// emote fetch already parsed them), never the channel document. Callers on the
/// join path still spawn this rather than await it.
pub async fn subscribe_channel_on(channel_name: &str, channel_id: &str, platform: &str) {
    if SERVICE.get().is_none() {
        return;
    }
    let ticket = want(&sub_key(channel_name, platform));
    subscribe_wanted(channel_name, channel_id, platform, ticket).await;
}

/// `subscribe_channel_on` for the chat opening `ticket` stands for; does
/// nothing once that chat was left.
pub async fn subscribe_wanted(channel_name: &str, channel_id: &str, platform: &str, ticket: Wanted) {
    let Some(svc) = SERVICE.get() else {
        return;
    };

    let key = sub_key(channel_name, platform);
    if !still_wanted(&key, ticket) || svc.subs.read().await.contains_key(&key) {
        return; // left, or already subscribed (e.g. IRC reconnect re-running the hook)
    }

    let Some(ids) = resolve_ids(&svc.http, channel_id, platform).await else {
        if still_wanted(&key, ticket) {
            schedule_subscribe_retry(channel_name, channel_id, platform, ticket);
        }
        return;
    };
    if let Ok(mut retries) = subscribe_retries().lock() {
        retries.remove(&key);
    }
    if ids.emote_set_id.is_none() && ids.user_id.is_none() {
        debug!(
            "[7TV EventAPI] {} not on 7TV, skipping subscription",
            channel_name
        );
        return;
    }

    let sub = ChannelSub {
        // The bare name: each platform's own emote store is keyed by it.
        channel_name: channel_name.to_lowercase(),
        channel_id: channel_id.to_string(),
        platform: platform.to_lowercase(),
        emote_set_id: ids.emote_set_id,
        seventv_user_id: ids.user_id,
    };
    {
        // Two windows joining the same channel at once both pass the read check
        // above; only the first past this write may register.
        let mut map = svc.subs.write().await;
        if !register(&mut map, &key, &sub, ticket) {
            return;
        }
    }
    let _ = svc.cmd_tx.send(Cmd::Subscribe(sub.clone()));
    info!(
        "[7TV EventAPI] subscribed {} (set {})",
        key,
        sub.emote_set_id.as_deref().unwrap_or("none")
    );
}

/// Unsubscribe a Twitch channel (last consumer left).
pub async fn unsubscribe_channel(channel_name: &str) {
    unsubscribe_channel_on(channel_name, "twitch").await;
}

/// Unsubscribe a channel on a given platform (its chat closed).
pub async fn unsubscribe_channel_on(channel_name: &str, platform: &str) {
    let key = sub_key(channel_name, platform);
    forget_want(&key);
    let Some(svc) = SERVICE.get() else {
        return;
    };
    if let Ok(mut retries) = subscribe_retries().lock() {
        retries.remove(&key);
    }
    if let Some(sub) = svc.subs.write().await.remove(&key) {
        let _ = svc.cmd_tx.send(Cmd::Unsubscribe(sub));
        debug!("[7TV EventAPI] unsubscribed channel {}", key);
    }
}

/// A Kick or YouTube chat's key (see `sub_key`).
fn is_provider_key(key: &str) -> bool {
    key.contains(':')
}

/// Drop every Twitch subscription (the Twitch connection is being torn down).
/// The socket stays up but idle. Kick and YouTube chats keep theirs: they stay
/// open through a Twitch restart, and leaving one takes its own down.
pub async fn clear_all() {
    wanted_channels().lock().unwrap_or_else(|e| e.into_inner()).retain(|key, _| is_provider_key(key));
    let Some(svc) = SERVICE.get() else {
        return;
    };
    let drained: Vec<ChannelSub> = {
        let mut map = svc.subs.write().await;
        let twitch: Vec<String> = map.keys().filter(|key| !is_provider_key(key)).cloned().collect();
        twitch.iter().filter_map(|key| map.remove(key)).collect()
    };
    for sub in drained {
        let _ = svc.cmd_tx.send(Cmd::Unsubscribe(sub));
    }
    // Personal emotes are keyed by user and bounded by their LRU. A chat
    // rebuild (a phone back from the background) must not drop them: the
    // entitlements are not re-delivered for chatters already seen, so their
    // emotes would read as words until each sender's set came round again.
}

/// Resolve the channel's active emote set id and 7TV user id.
///
/// First from the ids the emote fetch parsed out of the channel document (no
/// request at all), else one small v4 GQL lookup (~1 KB). This used to download
/// the whole channel document, 14 MB on a large channel, inline on the join
/// path, and then read the PLATFORM id off its root as the 7TV user id, which
/// made every presence POST a silent 400.
///
/// None when the lookup failed (an error answer, a dropped request, GraphQL
/// errors with no data), which says nothing about the channel; `Some` of empty
/// ids is 7TV's answer that the channel is not there.
async fn resolve_ids(http: &reqwest::Client, channel_id: &str, platform: &str) -> Option<SeventvIds> {
    if let Some(ids) = emote_service::seventv_ids_cached(channel_id).await {
        return Some(ids);
    }

    let body = json!({
        "query": "query($platform: Platform!, $id: String!) { users { userByConnection(platform: $platform, platformId: $id) { id style { activeEmoteSet { id } } } } }",
        "variables": { "platform": seventv_platform(platform), "id": channel_id }
    });
    let resp = match http
        .post(SEVENTV_GQL_URL)
        .json(&body)
        .timeout(Duration::from_secs(10))
        .send()
        .await
    {
        Ok(resp) if resp.status().is_success() => resp,
        Ok(resp) => {
            warn!(
                "[7TV EventAPI] id lookup for {} answered {}",
                channel_id,
                resp.status()
            );
            return None;
        }
        Err(e) => {
            warn!("[7TV EventAPI] id lookup failed for {}: {}", channel_id, e);
            return None;
        }
    };
    let v: Value = match resp.json().await {
        Ok(v) => v,
        Err(e) => {
            warn!("[7TV EventAPI] id lookup for {} did not parse: {}", channel_id, e);
            return None;
        }
    };
    if let Some(errs) = v.get("errors") {
        warn!("[7TV EventAPI] id lookup GraphQL errors for {}: {}", channel_id, errs);
        if v.pointer("/data/users").map_or(true, Value::is_null) {
            return None;
        }
    }
    let user = v.pointer("/data/users/userByConnection");
    let ids = SeventvIds {
        user_id: user
            .and_then(|u| u.get("id"))
            .and_then(|x| x.as_str())
            .map(String::from),
        emote_set_id: user
            .and_then(|u| u.pointer("/style/activeEmoteSet/id"))
            .and_then(|x| x.as_str())
            .map(String::from),
    };
    if ids.user_id.is_some() || ids.emote_set_id.is_some() {
        emote_service::seventv_ids_store(channel_id, ids.clone()).await;
    }
    Some(ids)
}

/// Subscriptions waiting to try their id lookup again, by sub key, with the
/// attempts made. Leaving the channel cancels the wait.
fn subscribe_retries() -> &'static std::sync::Mutex<HashMap<String, u8>> {
    static RETRIES: OnceLock<std::sync::Mutex<HashMap<String, u8>>> = OnceLock::new();
    RETRIES.get_or_init(Default::default)
}

/// Try a subscription whose id lookup failed again, 30 s and then 120 s
/// later. A failed lookup used to read as "not on 7TV", so the channel got no
/// live emote updates for the rest of the session.
fn schedule_subscribe_retry(channel_name: &str, channel_id: &str, platform: &str, ticket: Wanted) {
    let key = sub_key(channel_name, platform);
    let attempt = {
        let Ok(mut retries) = subscribe_retries().lock() else { return };
        let n = retries.entry(key.clone()).or_insert(0);
        *n += 1;
        *n
    };
    let wait = match attempt {
        1 => 30,
        2 => 120,
        _ => {
            if let Ok(mut retries) = subscribe_retries().lock() {
                retries.remove(&key);
            }
            warn!("[7TV EventAPI] {} id lookup still failing; live updates wait for the next join", key);
            return;
        }
    };
    let (name, id, platform) = (channel_name.to_string(), channel_id.to_string(), platform.to_string());
    tokio::spawn(async move {
        sleep(Duration::from_secs(wait)).await;
        let pending = subscribe_retries().lock().map(|r| r.contains_key(&key)).unwrap_or(false);
        if pending {
            subscribe_wanted(&name, &id, &platform, ticket).await;
        }
    });
}

/// Our provider id translated to 7TV's platform name.
///
/// These are NOT the same vocabulary: 7TV calls YouTube **GOOGLE**, and sending
/// "YOUTUBE" is rejected outright rather than ignored. Verified against the live
/// v4 schema, whose Platform enum is TWITCH, DISCORD, GOOGLE, KICK.
fn seventv_platform(provider: &str) -> &'static str {
    match provider {
        "kick" => "KICK",
        "youtube" => "GOOGLE",
        _ => "TWITCH",
    }
}

// Cosmetics entitlement event types subscribed per channel. Subscribing to these
// makes 7TV deliver the currently-present users' entitlements to our session
// unprompted (verified 2026-09-07); the subscription then carries deltas (new
// arrivals, paint/badge changes, removals). The presence POST is a hint on top.
const ENTITLEMENT_TYPES: [&str; 3] = [
    "entitlement.create",
    "entitlement.update",
    "entitlement.delete",
];

// Subscription frames sent over the socket for a channel: the channel's emote
// set (live emote add/remove/rename) plus the channel cosmetics entitlements.
fn subscribe_frames(sub: &ChannelSub) -> Vec<String> {
    frames_for(sub, OP_SUBSCRIBE)
}

fn unsubscribe_frames(sub: &ChannelSub) -> Vec<String> {
    frames_for(sub, OP_UNSUBSCRIBE)
}

fn set_frame(set_id: &str, op: u64) -> String {
    json!({
        "op": op,
        "d": { "type": "emote_set.update", "condition": { "object_id": set_id } }
    })
    .to_string()
}

fn frames_for(sub: &ChannelSub, op: u64) -> Vec<String> {
    let mut frames = Vec::new();
    if let Some(set_id) = &sub.emote_set_id {
        frames.push(set_frame(set_id, op));
    }
    // The owner's account: switching the active set to a different one is a
    // `user.update` on the owner, not an edit of either set.
    if let Some(user_id) = &sub.seventv_user_id {
        frames.push(
            json!({
                "op": op,
                "d": { "type": "user.update", "condition": { "object_id": user_id } }
            })
            .to_string(),
        );
    }
    for t in ENTITLEMENT_TYPES {
        frames.push(
            json!({
                "op": op,
                "d": {
                    "type": t,
                    "condition": { "ctx": "channel", "platform": seventv_platform(&sub.platform), "id": sub.channel_id }
                }
            })
            .to_string(),
        );
    }
    frames
}

// POST a passive presence so 7TV counts this session as watching the channel.
// Mirrors the official extension's passive bootstrap. No auth required. The
// subject is the channel owner's 7TV user id (the platform id gets a 400).
// Fire-and-forget and never under a lock: 7TV has answered these in 1 to 7 s,
// and the reconnect path used to hold `subs` for the whole series.
fn spawn_presence(http: reqwest::Client, sub: ChannelSub, session_id: Option<String>) {
    let (Some(subject), Some(session)) = (sub.seventv_user_id.clone(), session_id) else {
        return;
    };
    tokio::spawn(async move {
        let url = format!("https://7tv.io/v3/users/{}/presences", subject);
        let body = json!({
            "kind": 1,
            "passive": true,
            "session_id": session,
            "data": { "platform": seventv_platform(&sub.platform), "id": sub.channel_id }
        });
        match http.post(&url).json(&body).send().await {
            Ok(resp) if resp.status().is_success() => {}
            Ok(resp) => warn!(
                "[7TV EventAPI] presence for {} answered {}",
                sub.channel_name,
                resp.status()
            ),
            Err(e) => warn!(
                "[7TV EventAPI] presence post failed for {}: {}",
                sub.channel_name, e
            ),
        }
    });
}

/// Re-pull one channel's set after a reconnect that could not RESUME: anything
/// dispatched during the gap was never applied. Spawned; each platform's own
/// store does its own fetch and install.
fn spawn_resync(sub: &ChannelSub, emote_service: Arc<RwLock<EmoteService>>) {
    let sub = sub.clone();
    tokio::spawn(async move { resync(&sub, emote_service).await });
}

async fn resync(sub: &ChannelSub, emote_service: Arc<RwLock<EmoteService>>) {
    match sub.platform.as_str() {
        "kick" => {
            if let Ok(uid) = sub.channel_id.parse::<u64>() {
                super::providers::kick_emotes::refresh_after_edit(&sub.channel_name, uid).await;
            }
        }
        "youtube" => {
            super::providers::youtube_emotes::refresh_after_edit(&sub.channel_name, &sub.channel_id).await;
        }
        _ => {
            IrcService::resync_channel_emotes(&sub.channel_name, &sub.channel_id, emote_service).await;
        }
    }
}

/// How one session ended, for the reconnect policy.
#[derive(Default)]
struct SessionReport {
    /// HELLO arrived, so the backoff resets.
    connected: bool,
    /// The session to RESUME next time, when the server gave us one.
    session_id: Option<String>,
    /// A minimum delay the server asked for (maintenance, rate limit).
    delay_floor: Option<Duration>,
}

/// What the read loop should do after a frame.
enum Flow {
    Continue,
    Reconnect { floor: Option<Duration> },
}

fn op_of(v: &Value) -> u64 {
    v.get("op").and_then(|o| o.as_u64()).unwrap_or(u64::MAX)
}

/// Whether a RESUME ACK really brought the old session back. 7TV ACKs a
/// RESUME it could not honor too, with `success: false` and
/// `subscriptions_restored: 0` in `d.data`, and the new session then carries no
/// subscription at all: taking every ACK as a resume left the socket open but
/// deaf to emote edits, set switches and cosmetics until the channel was
/// rejoined, and the next unsubscribe for it ended the stream (4010).
fn resume_restored(ack: &Value) -> bool {
    ack.pointer("/d/data/success").and_then(Value::as_bool) == Some(true)
}

/// The documented per-close-code delay, if the code carries one.
fn close_delay_floor(code: u16) -> Option<Duration> {
    match code {
        4007 => Some(MAINTENANCE_DELAY),
        4005 => Some(RATE_LIMITED_DELAY),
        _ => None,
    }
}

fn close_floor(frame: Option<tokio_tungstenite::tungstenite::protocol::CloseFrame>) -> Option<Duration> {
    let frame = frame?;
    let code = u16::from(frame.code);
    debug!("[7TV EventAPI] socket closed by server ({}: {})", code, frame.reason);
    close_delay_floor(code)
}

async fn connection_loop(
    app_handle: AppHandle,
    emote_service: Arc<RwLock<EmoteService>>,
    http: reqwest::Client,
    subs: Arc<RwLock<HashMap<String, ChannelSub>>>,
    mut cmd_rx: mpsc::UnboundedReceiver<Cmd>,
) {
    let mut backoff = BACKOFF_MIN;
    let mut resume_session: Option<String> = None;
    loop {
        // No channel: connect on the first subscribe, not at boot. The waking
        // command is already in `subs` and a fresh connect subscribes from it;
        // a resume would skip it, so an idle wait starts fresh.
        if subs.read().await.is_empty() {
            if cmd_rx.recv().await.is_none() {
                return;
            }
            if subs.read().await.is_empty() {
                continue;
            }
            resume_session = None;
            backoff = BACKOFF_MIN;
        }
        let report = match connect_and_run(
            &app_handle,
            &emote_service,
            &http,
            &subs,
            &mut cmd_rx,
            resume_session.clone(),
        )
        .await
        {
            Ok(report) => report,
            Err(e) => {
                error!("[7TV EventAPI] connection ended: {}", e);
                SessionReport::default()
            }
        };
        if report.connected {
            backoff = BACKOFF_MIN;
        }
        // Keep the last real session for RESUME across a failed connect attempt;
        // a fresh session replaces it.
        if report.session_id.is_some() {
            resume_session = report.session_id;
        }
        let base = report.delay_floor.map_or(backoff, |floor| floor.max(backoff));
        // Jitter up to a quarter of the delay, so a fleet of clients does not
        // return to 7TV in lockstep after an outage.
        let jitter_ms = rand::random::<u64>() % (base.as_millis() as u64 / 4 + 1);
        let delay = base + Duration::from_millis(jitter_ms);
        debug!("[7TV EventAPI] reconnecting in {:.1}s", delay.as_secs_f64());
        sleep(delay).await;
        backoff = (backoff * 2).min(BACKOFF_MAX);
    }
}

/// Send the frames for one queued command; presence rides a subscribe.
async fn apply_cmd(
    write: &mut WsSink,
    http: &reqwest::Client,
    cmd: Cmd,
    session_id: Option<&str>,
) -> anyhow::Result<()> {
    match cmd {
        Cmd::Subscribe(sub) => {
            for frame in subscribe_frames(&sub) {
                write.send(Message::text(frame)).await?;
            }
            spawn_presence(http.clone(), sub, session_id.map(String::from));
        }
        Cmd::Unsubscribe(sub) => {
            for frame in unsubscribe_frames(&sub) {
                write.send(Message::text(frame)).await?;
            }
        }
        Cmd::SwapSet { unsubscribe, subscribe } => {
            if let Some(old) = unsubscribe {
                write.send(Message::text(set_frame(&old, OP_UNSUBSCRIBE))).await?;
            }
            if let Some(new) = subscribe {
                write.send(Message::text(set_frame(&new, OP_SUBSCRIBE))).await?;
            }
        }
    }
    Ok(())
}

async fn connect_and_run(
    app_handle: &AppHandle,
    emote_service: &Arc<RwLock<EmoteService>>,
    http: &reqwest::Client,
    subs: &Arc<RwLock<HashMap<String, ChannelSub>>>,
    cmd_rx: &mut mpsc::UnboundedReceiver<Cmd>,
    resume_session: Option<String>,
) -> anyhow::Result<SessionReport> {
    let mut report = SessionReport::default();
    let (ws, _) = connect_async(EVENTAPI_URL).await?;
    let (mut write, mut read) = ws.split();

    // Read until HELLO (op 1): it carries the session id (presence and RESUME
    // need it) and the heartbeat interval the read timeout is derived from.
    let mut session_id: Option<String> = None;
    let mut read_timeout = DEFAULT_READ_TIMEOUT;
    loop {
        match timeout(HELLO_TIMEOUT, read.next()).await {
            Ok(Some(Ok(Message::Text(txt)))) => {
                let Ok(v) = serde_json::from_str::<Value>(&txt) else {
                    continue;
                };
                if op_of(&v) == OP_HELLO {
                    session_id = v
                        .pointer("/d/session_id")
                        .and_then(|s| s.as_str())
                        .map(String::from);
                    if let Some(ms) = v
                        .pointer("/d/heartbeat_interval")
                        .and_then(|h| h.as_u64())
                        .filter(|ms| *ms > 0)
                    {
                        read_timeout = Duration::from_millis(ms.saturating_mul(HEARTBEAT_MISSES));
                        HEARTBEAT_MS.store(ms, std::sync::atomic::Ordering::Relaxed);
                    }
                    heard_now();
                    break;
                }
            }
            Ok(Some(Ok(Message::Close(frame)))) => {
                report.delay_floor = close_floor(frame);
                return Ok(report);
            }
            Ok(None) => return Ok(report),
            Ok(Some(Err(e))) => return Err(e.into()),
            Err(_) => {
                warn!(
                    "[7TV EventAPI] no HELLO in {}s, reconnecting",
                    HELLO_TIMEOUT.as_secs()
                );
                return Ok(report);
            }
            _ => {}
        }
    }
    report.connected = true;
    report.session_id = session_id.clone();
    info!(
        "[7TV EventAPI] connected (session {}, read timeout {}s)",
        session_id.as_deref().unwrap_or("?"),
        read_timeout.as_secs()
    );

    // RESUME the previous session when we have one: the server restores its
    // subscriptions and replays every dispatch we missed, in order. Anything
    // other than an ACK saying it succeeded, within the window, means a fresh
    // start: subscribe everything again and resync every channel's set.
    let mut resumed = false;
    if let Some(prev) = resume_session.as_deref() {
        write
            .send(Message::text(
                json!({ "op": OP_RESUME, "d": { "session_id": prev } }).to_string(),
            ))
            .await?;
        let deadline = Instant::now() + RESUME_ACK_TIMEOUT;
        loop {
            let remaining = deadline.saturating_duration_since(Instant::now());
            if remaining.is_zero() {
                warn!("[7TV EventAPI] RESUME unanswered in {}s", RESUME_ACK_TIMEOUT.as_secs());
                break;
            }
            match timeout(remaining, read.next()).await {
                Ok(Some(Ok(Message::Text(txt)))) => {
                    let Ok(v) = serde_json::from_str::<Value>(&txt) else {
                        continue;
                    };
                    match op_of(&v) {
                        OP_ACK
                            if v.pointer("/d/command").and_then(|c| c.as_str())
                                == Some("RESUME") =>
                        {
                            resumed = resume_restored(&v);
                            if !resumed {
                                warn!(
                                    "[7TV EventAPI] RESUME acknowledged but not restored: {}",
                                    v.pointer("/d/data")
                                        .map(|d| d.to_string())
                                        .unwrap_or_default()
                                );
                            }
                            break;
                        }
                        OP_ERROR => {
                            warn!(
                                "[7TV EventAPI] RESUME refused: {}",
                                v.get("d").map(|d| d.to_string()).unwrap_or_default()
                            );
                            break;
                        }
                        _ => {
                            // A replayed dispatch, or a heartbeat: handle it.
                            if let Flow::Reconnect { floor } =
                                handle_text(&txt, app_handle, emote_service, subs).await
                            {
                                report.delay_floor = floor;
                                return Ok(report);
                            }
                        }
                    }
                }
                Ok(Some(Ok(Message::Close(frame)))) => {
                    report.delay_floor = close_floor(frame);
                    return Ok(report);
                }
                Ok(None) => return Ok(report),
                Ok(Some(Err(e))) => return Err(e.into()),
                Err(_) => {
                    warn!("[7TV EventAPI] RESUME unanswered in {}s", RESUME_ACK_TIMEOUT.as_secs());
                    break;
                }
                _ => {}
            }
        }
    }

    if resumed {
        info!(
            "[7TV EventAPI] resumed session {}; missed dispatches replay",
            resume_session.as_deref().unwrap_or("?")
        );
        // The joins and leaves that happened while the socket was down are
        // exactly the queued commands: apply them on top of the restored state.
        while let Ok(cmd) = cmd_rx.try_recv() {
            apply_cmd(&mut write, http, cmd, session_id.as_deref()).await?;
        }
        let snapshot: Vec<ChannelSub> = subs.read().await.values().cloned().collect();
        for sub in &snapshot {
            spawn_presence(http.clone(), sub.clone(), session_id.clone());
        }
    } else {
        // Fresh session. The desired state is the map; the queued commands are
        // already reflected in it, so drop them and subscribe from a snapshot.
        // The snapshot is taken OUTSIDE the lock's lifetime: no network call
        // ever runs while `subs` is held.
        while cmd_rx.try_recv().is_ok() {}
        let snapshot: Vec<ChannelSub> = subs.read().await.values().cloned().collect();
        for sub in &snapshot {
            for frame in subscribe_frames(sub) {
                write.send(Message::text(frame)).await?;
            }
            spawn_presence(http.clone(), sub.clone(), session_id.clone());
        }
        if resume_session.is_some() && !snapshot.is_empty() {
            warn!(
                "[7TV EventAPI] could not resume; resyncing {} channel set(s)",
                snapshot.len()
            );
            for sub in &snapshot {
                spawn_resync(sub, Arc::clone(emote_service));
            }
        }
    }

    loop {
        tokio::select! {
            read_res = timeout(read_timeout, read.next()) => {
                if let Ok(Some(Ok(_))) = &read_res {
                    heard_now();
                }
                match read_res {
                    Err(_) => {
                        warn!(
                            "[7TV EventAPI] no frames in {}s ({} heartbeat cycles), reconnecting",
                            read_timeout.as_secs(),
                            HEARTBEAT_MISSES
                        );
                        return Ok(report);
                    }
                    Ok(None) => return Ok(report),
                    Ok(Some(Ok(Message::Text(txt)))) => {
                        if let Flow::Reconnect { floor } =
                            handle_text(&txt, app_handle, emote_service, subs).await
                        {
                            report.delay_floor = floor;
                            return Ok(report);
                        }
                    }
                    Ok(Some(Ok(Message::Close(frame)))) => {
                        report.delay_floor = close_floor(frame);
                        return Ok(report);
                    }
                    Ok(Some(Err(e))) => return Err(e.into()),
                    Ok(Some(Ok(_))) => {} // ping/pong/binary: ignore
                }
            }
            cmd = cmd_rx.recv() => {
                match cmd {
                    Some(cmd) => apply_cmd(&mut write, http, cmd, session_id.as_deref()).await?,
                    None => return Ok(report), // sender dropped (never, SERVICE holds it)
                }
            }
            _ = reconnect_now().notified() => {
                return Ok(report);
            }
        }
    }
}

/// Handle one text frame. Never awaits the network: a dispatch is applied from
/// its own body, so the read loop keeps draining while 7TV is slow.
async fn handle_text(
    txt: &str,
    app_handle: &AppHandle,
    emote_service: &Arc<RwLock<EmoteService>>,
    subs: &Arc<RwLock<HashMap<String, ChannelSub>>>,
) -> Flow {
    let Ok(msg) = serde_json::from_str::<Value>(txt) else {
        return Flow::Continue;
    };

    match op_of(&msg) {
        OP_DISPATCH => {
            let Some(d) = msg.get("d") else {
                return Flow::Continue;
            };
            let dispatch_type = d.get("type").and_then(|v| v.as_str()).unwrap_or("");
            if dispatch_type == "emote_set.update" {
                if let Some(body) = d.get("body") {
                    handle_emote_set_update(body, app_handle, emote_service, subs).await;
                }
            } else if dispatch_type == "user.update" {
                if let Some(body) = d.get("body") {
                    handle_user_update(body, app_handle, emote_service, subs).await;
                }
            } else if dispatch_type.starts_with("entitlement.") {
                handle_entitlement(d, dispatch_type, app_handle);
            }
            Flow::Continue
        }
        OP_RECONNECT => {
            info!("[7TV EventAPI] server asked us to reconnect");
            Flow::Reconnect { floor: None }
        }
        OP_END_OF_STREAM => {
            let code = msg
                .pointer("/d/code")
                .and_then(|c| c.as_u64())
                .unwrap_or(0) as u16;
            let message = msg
                .pointer("/d/message")
                .and_then(|m| m.as_str())
                .unwrap_or("");
            warn!(
                "[7TV EventAPI] end of stream ({}: {}), reconnecting",
                code, message
            );
            Flow::Reconnect {
                floor: close_delay_floor(code),
            }
        }
        OP_ERROR => {
            // A rejected subscribe or resume; the frame says which.
            warn!(
                "[7TV EventAPI] server error: {}",
                msg.get("d").map(|d| d.to_string()).unwrap_or_default()
            );
            Flow::Continue
        }
        _ => Flow::Continue, // HELLO / HEARTBEAT / ACK: no action needed
    }
}

/// An `ActiveEmote` object's emote id: the full emote under `data` when present,
/// else the row's own `id` (the two agree in every payload seen so far).
fn active_emote_id(ae: &Value) -> Option<String> {
    ae.pointer("/data/id")
        .or_else(|| ae.get("id"))
        .and_then(|v| v.as_str())
        .map(String::from)
}

async fn handle_emote_set_update(
    body: &Value,
    app_handle: &AppHandle,
    emote_service: &Arc<RwLock<EmoteService>>,
    subs: &Arc<RwLock<HashMap<String, ChannelSub>>>,
) {
    let set_id = body.get("id").and_then(|v| v.as_str()).unwrap_or("");
    if set_id.is_empty() {
        return;
    }

    // Map the emote set back to every channel we subscribed it for: one 7TV
    // set is commonly shared by a streamer's Twitch and Kick (or YouTube), and
    // applying it to whichever entry a map lookup met first left the other
    // channel's chat on the old set. The channel entitlement subscription also
    // delivers other people's PERSONAL sets on this same event type; those
    // match no channel and are ignored here.
    let targets: Vec<(String, String, String)> = {
        let map = subs.read().await;
        map.values()
            .filter(|s| s.emote_set_id.as_deref() == Some(set_id))
            .map(|s| (s.channel_name.clone(), s.channel_id.clone(), s.platform.clone()))
            .collect()
    };
    if targets.is_empty() {
        return;
    }

    let actor_name = body
        .pointer("/actor/display_name")
        .and_then(|v| v.as_str())
        .or_else(|| body.pointer("/actor/username").and_then(|v| v.as_str()))
        .map(str::to_string)
        .unwrap_or_else(|| crate::services::i18n::t("rs-seventv-eventapi-someone"));

    // The ChangeMap carries whole ActiveEmote rows, the same shape the channel
    // set fetch parses, so the rows below are exactly what a full fetch would
    // have produced for them. `name` is the channel alias shown in chat.
    let pushed_values: Vec<Value> = body
        .get("pushed")
        .and_then(|v| v.as_array())
        .map(|arr| arr.iter().filter_map(|c| c.get("value").cloned()).collect())
        .unwrap_or_default();
    let added_rows: Vec<Emote> = emote_service::parse_seventv_active_emotes(&pushed_values);

    let removed_rows: Vec<(String, String)> = body
        .get("pulled")
        .and_then(|v| v.as_array())
        .map(|arr| {
            arr.iter()
                .filter_map(|c| {
                    let ae = c.get("old_value").or_else(|| c.get("value"))?;
                    let name = ae.get("name").and_then(|v| v.as_str())?;
                    Some((active_emote_id(ae)?, name.to_string()))
                })
                .collect()
        })
        .unwrap_or_default();

    let updated_rows: Vec<(String, String, Emote)> = body
        .get("updated")
        .and_then(|v| v.as_array())
        .map(|arr| {
            arr.iter()
                .filter_map(|c| {
                    let old_name = c
                        .pointer("/old_value/name")
                        .and_then(|v| v.as_str())?
                        .to_string();
                    let new_value = c.get("value").cloned()?;
                    let row = emote_service::parse_seventv_active_emotes(&[new_value])
                        .into_iter()
                        .next()?;
                    Some((row.id.clone(), old_name, row))
                })
                .collect()
        })
        .unwrap_or_default();

    if added_rows.is_empty() && removed_rows.is_empty() && updated_rows.is_empty() {
        return;
    }

    // Names for the in-chat notices, taken before the rows move into the delta.
    let added_names: Vec<String> = added_rows.iter().map(|e| e.name.clone()).collect();
    let removed_names: Vec<String> = removed_rows.iter().map(|(_, n)| n.clone()).collect();
    let renamed_json: Vec<Value> = updated_rows
        .iter()
        .filter(|(_, old, row)| old != &row.name)
        .map(|(_, old, row)| json!({ "old": old, "new": row.name }))
        .collect();

    for (channel_name, channel_id, platform) in targets {
        // Apply the delta to every copy this process holds. Kick and YouTube keep
        // their own name-keyed stores; until those grow a delta entry point they
        // refetch, spawned so the read loop never waits on it.
        let composed: Option<Value> = match platform.as_str() {
            "kick" | "youtube" => {
                let (name, id, p) = (channel_name.clone(), channel_id.clone(), platform.clone());
                tokio::spawn(async move {
                    if p == "kick" {
                        if let Ok(uid) = id.parse::<u64>() {
                            super::providers::kick_emotes::refresh_after_edit(&name, uid).await;
                        }
                    } else {
                        super::providers::youtube_emotes::refresh_after_edit(&name, &id).await;
                    }
                });
                None
            }
            _ => {
                let globals = emote_service::seventv_globals_snapshot().await;
                let delta = SeventvSetDelta {
                    added: added_rows.clone(),
                    removed: removed_rows.clone(),
                    updated: updated_rows.clone(),
                };
                // The parse dictionary (chat) and the picker cache get the same
                // patch; the disk copy follows on a debounce inside the first call.
                let composed =
                    IrcService::apply_seventv_delta(&channel_name, &channel_id, &delta, &globals).await;
                let svc = emote_service.read().await;
                let _ = svc
                    .apply_seventv_delta_cached(&channel_id, &delta, &globals)
                    .await;
                match composed {
                    Some(c) => serde_json::to_value(&c).ok(),
                    None => {
                        // Channel set not in memory (no chat open on it here): there
                        // is nothing to patch, and a window that fetches next must
                        // not get the pre-change cached set.
                        svc.invalidate_channel(&channel_id).await;
                        None
                    }
                }
            }
        };

        let composed_present = composed.is_some();
        let _ = app_handle.emit(
            "7tv://emote-set-update",
            json!({
                "channel": channel_name,
                "channel_id": channel_id,
                // Which platform's chat key / emote store this refers to; without it
                // the frontend would treat every update as Twitch.
                "platform": platform,
                "actor_name": actor_name,
                "added": added_names,
                "removed": removed_names,
                "renamed": renamed_json,
                // The composed dictionary delta: rows to drop (by id AND name) then
                // rows to add, including any global a removal stopped shadowing, so
                // a window patches its cached set in place with no fetch. Null when
                // this process holds no copy of the set; the window refetches then.
                "composed": composed,
            }),
        );

        info!(
            "[7TV EventAPI] {} emote set: +{} -{} ~{} (by {}){}",
            channel_name,
            added_names.len(),
            removed_names.len(),
            renamed_json.len(),
            actor_name,
            if composed_present { "" } else { ", refetch" }
        );
    }
}

/// The set a `user.update` switched a connection to. The change map nests it as
/// `updated[] { key: "connections", value: [ { key: "emote_set", value: set } ] }`
/// (the 7TV extension reads it the same way). `id` is None when the dispatch
/// says the set changed without carrying the new one.
#[derive(Debug, PartialEq)]
struct SetSwitch {
    id: Option<String>,
    name: Option<String>,
}

fn set_switch(body: &Value) -> Option<SetSwitch> {
    let fields = body
        .get("updated")?
        .as_array()?
        .iter()
        .filter(|u| u.get("key").and_then(Value::as_str) == Some("connections"))
        .filter_map(|u| u.get("value").and_then(Value::as_array))
        .flatten();
    let mut found = None;
    for f in fields {
        match f.get("key").and_then(Value::as_str) {
            Some("emote_set") => {
                let set = f.get("value").filter(|v| !v.is_null());
                return Some(SetSwitch {
                    id: set.and_then(|s| s.get("id")).and_then(Value::as_str).map(String::from),
                    name: set.and_then(|s| s.get("name")).and_then(Value::as_str).map(String::from),
                });
            }
            Some("emote_set_id") => {
                found = Some(SetSwitch {
                    id: f.get("value").and_then(Value::as_str).map(String::from),
                    name: None,
                });
            }
            _ => {}
        }
    }
    found
}

/// A subscribed channel's owner changed their 7TV account. The only change
/// that matters here is a switch of the active emote set, which replaces the
/// whole set at once; edits inside a set arrive as `emote_set.update`.
async fn handle_user_update(
    body: &Value,
    app_handle: &AppHandle,
    emote_service: &Arc<RwLock<EmoteService>>,
    subs: &Arc<RwLock<HashMap<String, ChannelSub>>>,
) {
    let Some(user_id) = body.get("id").and_then(Value::as_str) else {
        return;
    };
    let Some(switch) = set_switch(body) else {
        return;
    };
    let owned: Vec<ChannelSub> = subs
        .read()
        .await
        .values()
        .filter(|s| s.seventv_user_id.as_deref() == Some(user_id))
        .cloned()
        .collect();
    if owned.is_empty() {
        return;
    }
    let actor_name = body
        .pointer("/actor/display_name")
        .and_then(Value::as_str)
        .or_else(|| body.pointer("/actor/username").and_then(Value::as_str))
        .map(str::to_string)
        .unwrap_or_else(|| crate::services::i18n::t("rs-seventv-eventapi-someone"));
    // The refetch takes seconds on a large set; never in the read loop.
    let (app_handle, emote_service, subs, user_id) =
        (app_handle.clone(), Arc::clone(emote_service), Arc::clone(subs), user_id.to_string());
    tokio::spawn(async move {
        let (set_id, set_name) = match switch.id {
            Some(id) => (Some(id), switch.name),
            None => active_set_of(&user_id).await,
        };
        for sub in owned {
            follow_set_switch(sub, set_id.clone(), set_name.clone(), &actor_name, &app_handle, &emote_service, &subs)
                .await;
        }
    });
}

/// The owner's active set as 7TV reports it now, for a switch dispatch that
/// did not name the new set.
async fn active_set_of(seventv_user_id: &str) -> (Option<String>, Option<String>) {
    let body = json!({
        "query": "query($id: Id!) { users { user(id: $id) { style { activeEmoteSet { id name } } } } }",
        "variables": { "id": seventv_user_id }
    });
    let http = crate::services::http::client();
    let Ok(resp) = http.post(SEVENTV_GQL_URL).json(&body).send().await else {
        return (None, None);
    };
    let Ok(v) = resp.json::<Value>().await else {
        return (None, None);
    };
    let set = v.pointer("/data/users/user/style/activeEmoteSet");
    let field = |k: &str| set.and_then(|s| s.get(k)).and_then(Value::as_str).map(String::from);
    (field("id"), field("name"))
}

/// Move one channel onto the set its owner switched to: follow the new set's
/// edits, re-pull the channel's emotes (chat parse dictionary and picker
/// cache), then tell every window, which refetches its own copy and posts the
/// notice.
async fn follow_set_switch(
    sub: ChannelSub,
    set_id: Option<String>,
    set_name: Option<String>,
    actor_name: &str,
    app_handle: &AppHandle,
    emote_service: &Arc<RwLock<EmoteService>>,
    subs: &Arc<RwLock<HashMap<String, ChannelSub>>>,
) {
    if set_id.is_some() && set_id == sub.emote_set_id {
        return; // a different connection's switch, or a replay of one we applied
    }
    let key = sub_key(&sub.channel_name, &sub.platform);
    let cmd = {
        let mut map = subs.write().await;
        let Some(entry) = map.get_mut(&key) else {
            return; // the chat closed meanwhile
        };
        let old = std::mem::replace(&mut entry.emote_set_id, set_id.clone());
        let in_use = |id: &Option<String>, map: &HashMap<String, ChannelSub>, skip: &str| {
            id.is_some() && map.iter().any(|(k, s)| k != skip && s.emote_set_id == *id)
        };
        Cmd::SwapSet {
            unsubscribe: old.clone().filter(|_| !in_use(&old, &map, &key)),
            subscribe: set_id.clone().filter(|_| !in_use(&set_id, &map, &key)),
        }
    };
    if let Some(svc) = SERVICE.get() {
        let _ = svc.cmd_tx.send(cmd);
    }
    emote_service::seventv_ids_store(
        &sub.channel_id,
        SeventvIds { emote_set_id: set_id.clone(), user_id: sub.seventv_user_id.clone() },
    )
    .await;
    resync(&sub, Arc::clone(emote_service)).await;
    let _ = app_handle.emit(
        "7tv://emote-set-update",
        json!({
            "channel": sub.channel_name,
            "channel_id": sub.channel_id,
            "platform": sub.platform,
            "actor_name": actor_name,
            "added": [],
            "removed": [],
            "renamed": [],
            // No delta: the whole set changed, so every window refetches.
            "composed": null,
            "switched_to": set_name.as_deref().unwrap_or(""),
        }),
    );
    info!(
        "[7TV EventAPI] {} switched emote set to {} ({}, by {})",
        key,
        set_name.as_deref().unwrap_or("?"),
        set_id.as_deref().unwrap_or("none"),
        actor_name
    );
}

// A user's entitlement changed in a subscribed channel. Two kinds matter:
//
// EMOTE_SET: the user was granted (or lost) a 7TV personal emote set, usable in
// any channel. We resolve the set body and cache the personal-use emotes keyed
// by their Twitch id so message parsing can overlay them. This is what makes a
// user's personal emotes render even in streams that never added them.
//
// BADGE / PAINT: cosmetics. We extract the Twitch id and let the frontend
// re-resolve the authoritative render shape via the existing v4 GQL path (cheap,
// cached, coalesced). The WS is the trigger; GQL is the resolver.
fn handle_entitlement(d: &Value, dispatch_type: &str, app_handle: &AppHandle) {
    let Some(body) = d.get("body") else {
        return;
    };

    let kind = body
        .pointer("/object/kind")
        .and_then(|v| v.as_str())
        .unwrap_or("");
    let twitch_id = body
        .pointer("/object/user/connections")
        .and_then(|c| c.as_array())
        .and_then(|arr| {
            arr.iter()
                .find(|c| c.get("platform").and_then(|p| p.as_str()) == Some("TWITCH"))
        })
        .and_then(|c| c.get("id"))
        .and_then(|i| i.as_str());
    let action = dispatch_type
        .strip_prefix("entitlement.")
        .unwrap_or("update");

    if kind == "EMOTE_SET" {
        let set_id = body
            .pointer("/object/ref_id")
            .and_then(|v| v.as_str())
            .map(String::from);
        let twitch_id = twitch_id.map(String::from);
        match action {
            "create" | "update" => {
                if let (Some(tid), Some(set_id)) = (twitch_id, set_id) {
                    enqueue_entitlement_fetch(tid, set_id);
                }
            }
            "delete" => {
                if let Some(tid) = twitch_id {
                    tokio::spawn(async move {
                        IrcService::clear_personal_emotes(&tid, set_id.as_deref()).await;
                    });
                }
            }
            _ => {}
        }
        return;
    }

    let Some(twitch_id) = twitch_id else {
        return; // delete events without a user object, or non-twitch users
    };

    // Judged before the refresh below clears this chatter from the cache.
    let ref_id = body.pointer("/object/ref_id").and_then(|v| v.as_str());
    let changed = crate::services::seventv_cosmetics_resolver::cosmetics_id("twitch", twitch_id)
        .is_some_and(|id| {
            crate::services::seventv_cosmetics_resolver::entitlement_is_change(&id, kind, action, ref_id)
        });

    let _ = app_handle.emit(
        "7tv://cosmetic-update",
        json!({ "twitch_id": twitch_id, "action": action }),
    );
    // The native shell hears no page events; its rows repaint from a frame.
    let tid = twitch_id.to_string();
    tokio::spawn(async move {
        crate::services::chat_row_view::repaint_changed_author(&tid).await;
    });
    if changed {
        schedule_settle_recheck(twitch_id.to_string(), app_handle.clone());
    }
}

// 7TV's reads lag its own writes by a few seconds, so the lookup a live badge
// or paint change sets off can bring the OLD one back, and that answer is then
// cached (5 minutes here, the whole session on the page). A real change is
// asked about again once the lag has passed. A newer change for the same
// chatter restarts the schedule.
const SETTLE_RECHECKS: [Duration; 2] = [Duration::from_secs(4), Duration::from_secs(15)];
static SETTLE_GENERATION: OnceLock<std::sync::Mutex<HashMap<String, u64>>> = OnceLock::new();

fn settle_generation() -> &'static std::sync::Mutex<HashMap<String, u64>> {
    SETTLE_GENERATION.get_or_init(|| std::sync::Mutex::new(HashMap::new()))
}

fn schedule_settle_recheck(twitch_id: String, app_handle: AppHandle) {
    let generation = {
        let Ok(mut map) = settle_generation().lock() else { return };
        let next = map.get(&twitch_id).copied().unwrap_or(0).wrapping_add(1);
        map.insert(twitch_id.clone(), next);
        next
    };
    tokio::spawn(async move {
        let mut waited = Duration::ZERO;
        for at in SETTLE_RECHECKS {
            sleep(at.saturating_sub(waited)).await;
            waited = at;
            let current = settle_generation().lock().ok().and_then(|m| m.get(&twitch_id).copied());
            if current != Some(generation) {
                return; // a newer change for this chatter took over
            }
            if let Some(id) = crate::services::seventv_cosmetics_resolver::cosmetics_id("twitch", &twitch_id) {
                crate::services::seventv_cosmetics_resolver::invalidate(&id);
            }
            let _ = app_handle.emit(
                "7tv://cosmetic-update",
                json!({ "twitch_id": twitch_id, "action": "settle" }),
            );
            crate::services::chat_row_view::repaint_changed_author(&twitch_id).await;
        }
        if let Ok(mut map) = settle_generation().lock() {
            if map.get(&twitch_id).copied() == Some(generation) {
                map.remove(&twitch_id);
            }
        }
    });
}

// Entitlement fetch lane. A reconnect / presence rebootstrap re-delivers the
// same EMOTE_SET entitlement for every personal-emote user in the channel at
// once; spawning a task per dispatch meant hundreds of concurrent tasks all
// contending the personal-emote store and racing HTTP fetches. A bounded POOL
// drains a bounded queue; the inflight set dedupes before anything is queued,
// and a dropped entry self-heals on the next reconnect's re-delivery.
//
// The pool used to be a single worker, which fixed the stampede by going all the
// way to serial. That is invisible while 7TV answers in ~100ms and awful when it
// does not: measured 2026-08-29 at 2.4-4.2s per call, one entitlement landed
// every ~3s in delivery order, which reads as cosmetics popping in one user at a
// time long after their message. Concurrency here is per-user and independent,
// NOT a batch: each fetch resolves and applies on its own, so widening the pool
// costs no user any extra wait.
const ENTITLEMENT_CONCURRENCY: usize = 6;
static ENTITLEMENT_TX: OnceLock<tokio::sync::mpsc::Sender<(String, String)>> = OnceLock::new();
static ENTITLEMENT_INFLIGHT: OnceLock<std::sync::Mutex<std::collections::HashSet<(String, String)>>> =
    OnceLock::new();

fn entitlement_inflight() -> &'static std::sync::Mutex<std::collections::HashSet<(String, String)>>
{
    ENTITLEMENT_INFLIGHT.get_or_init(|| std::sync::Mutex::new(std::collections::HashSet::new()))
}

/// Rate gate for the slow-fetch line above: true at most once every 5s.
fn slow_entitlement_log_due() -> bool {
    static LAST: OnceLock<std::sync::Mutex<Option<std::time::Instant>>> = OnceLock::new();
    let Ok(mut last) = LAST.get_or_init(|| std::sync::Mutex::new(None)).lock() else {
        return false;
    };
    let due = last
        .map(|t| t.elapsed() >= std::time::Duration::from_secs(5))
        .unwrap_or(true);
    if due {
        *last = Some(std::time::Instant::now());
    }
    due
}

/// Tries made for each personal set that failed to load, so a set 7TV keeps
/// refusing is asked for twice more, not forever.
fn personal_retries() -> &'static std::sync::Mutex<HashMap<(String, String), u8>> {
    static TRIES: std::sync::OnceLock<std::sync::Mutex<HashMap<(String, String), u8>>> = std::sync::OnceLock::new();
    TRIES.get_or_init(Default::default)
}

/// Ask for a personal set that failed to load again, 10 s and then 60 s later.
fn schedule_personal_retry(twitch_id: String, set_id: String) {
    let attempt = {
        let Ok(mut tries) = personal_retries().lock() else { return };
        if tries.len() > 2000 {
            tries.clear();
        }
        let n = tries.entry((twitch_id.clone(), set_id.clone())).or_insert(0);
        *n += 1;
        *n
    };
    let wait = match attempt {
        1 => 10,
        2 => 60,
        _ => {
            log::warn!("[7TV] personal set {} still failing; left for its next delivery", set_id);
            return;
        }
    };
    tokio::spawn(async move {
        tokio::time::sleep(std::time::Duration::from_secs(wait)).await;
        enqueue_entitlement_fetch(twitch_id, set_id);
    });
}

fn personal_retry_done(twitch_id: &str, set_id: &str) {
    if let Ok(mut tries) = personal_retries().lock() {
        tries.remove(&(twitch_id.to_string(), set_id.to_string()));
    }
}

/// A chatter 7TV lists as an active subscriber holding this personal set, found
/// outside the EventAPI (the cosmetics resolver). Same lane, dedup and repaint
/// as an EMOTE_SET entitlement.
pub(crate) fn personal_set_seen(twitch_id: &str, set_id: &str) {
    enqueue_entitlement_fetch(twitch_id.to_string(), set_id.to_string());
}

fn enqueue_entitlement_fetch(twitch_id: String, set_id: String) {
    let key = (twitch_id.clone(), set_id.clone());
    {
        let Ok(mut inflight) = entitlement_inflight().lock() else {
            return;
        };
        if !inflight.insert(key.clone()) {
            return;
        }
    }
    let tx = ENTITLEMENT_TX.get_or_init(|| {
        let (tx, mut rx) = tokio::sync::mpsc::channel::<(String, String)>(512);
        tokio::spawn(async move {
            // The semaphore is what keeps this a POOL rather than the stampede
            // the queue replaced: the receiver runs ahead freely, but only
            // ENTITLEMENT_CONCURRENCY fetches are ever in flight. Acquiring
            // before the spawn is deliberate, so a slow provider applies
            // backpressure to the queue instead of piling up detached tasks.
            let permits = std::sync::Arc::new(tokio::sync::Semaphore::new(ENTITLEMENT_CONCURRENCY));
            while let Some((tid, set_id)) = rx.recv().await {
                let Ok(permit) = permits.clone().acquire_owned().await else {
                    break; // semaphore closed; the lane is shutting down
                };
                tokio::spawn(async move {
                    let _permit = permit;
                    if !IrcService::has_personal_set(&tid, &set_id).await {
                        // This lane spends seconds in HTTP and said nothing about
                        // it, which is why a pool of one hid here for a whole
                        // release. Reported only when slow, and at most once every
                        // 5s, so a busy channel cannot turn it into a firehose.
                        let started = std::time::Instant::now();
                        let Some(emotes) = emote_service::fetch_personal_emote_set(&set_id).await else {
                            // Not recorded, so nothing claims the set is loaded;
                            // asked for again shortly instead of waiting for a
                            // delivery that may never repeat.
                            if let Ok(mut inflight) = entitlement_inflight().lock() {
                                inflight.remove(&(tid.clone(), set_id.clone()));
                            }
                            schedule_personal_retry(tid, set_id);
                            return;
                        };
                        personal_retry_done(&tid, &set_id);
                        let took = started.elapsed();
                        if took >= std::time::Duration::from_secs(1) && slow_entitlement_log_due() {
                            log::info!(
                                "[7TV] personal set {} took {}ms (lane holds {} in flight)",
                                set_id,
                                took.as_millis(),
                                ENTITLEMENT_CONCURRENCY
                            );
                        }
                        IrcService::set_personal_emotes(tid.clone(), set_id.clone(), emotes).await;
                    }
                    if let Ok(mut inflight) = entitlement_inflight().lock() {
                        inflight.remove(&(tid, set_id));
                    }
                });
            }
        });
        tx
    });
    if tx.try_send(key.clone()).is_err() {
        if let Ok(mut inflight) = entitlement_inflight().lock() {
            inflight.remove(&key);
        }
        log::warn!("[7TV] entitlement lane full; dropped fetch (re-delivered on next reconnect)");
    }
}

/// Channels the 7TV EventAPI socket is subscribed to (try-read). Diagnostics
/// for the resource line.
pub fn sub_count() -> Option<usize> {
    SERVICE.get()?.subs.try_read().ok().map(|s| s.len())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn a_sub(name: &str, platform: &str) -> ChannelSub {
        ChannelSub {
            channel_name: name.to_string(),
            channel_id: "1".to_string(),
            platform: platform.to_string(),
            emote_set_id: None,
            seventv_user_id: Some("u".to_string()),
        }
    }

    #[tokio::test]
    async fn a_chat_left_during_the_id_lookup_registers_nothing() {
        let key = sub_key("left-mid-lookup", "kick");
        let mut map = HashMap::new();
        let ticket = want(&key);

        unsubscribe_channel_on("left-mid-lookup", "kick").await;
        assert!(!register(&mut map, &key, &a_sub("left-mid-lookup", "kick"), ticket));
        assert!(map.is_empty());

        let rejoined = want(&key);
        assert_ne!(rejoined, ticket);
        assert!(!register(&mut map, &key, &a_sub("left-mid-lookup", "kick"), ticket), "the old opening stays gone");
        assert!(register(&mut map, &key, &a_sub("left-mid-lookup", "kick"), rejoined));
        assert!(!register(&mut map, &key, &a_sub("left-mid-lookup", "kick"), rejoined), "one subscription per channel");
        forget_want(&key);
    }

    #[test]
    fn two_windows_opening_one_chat_share_its_ticket() {
        let key = sub_key("shared-ticket", "twitch");
        assert_eq!(want(&key), want(&key));
        forget_want(&key);
    }

    #[test]
    fn a_chat_that_is_not_open_gets_no_ticket() {
        assert_eq!(want_channel_if("not-open", "kick", || false), None);
        assert!(!wanted_channels().lock().unwrap().contains_key("kick:not-open"));
        let ticket = want_channel_if("is-open", "kick", || true).expect("open");
        assert!(still_wanted("kick:is-open", ticket));
        forget_want("kick:is-open");
    }

    #[test]
    fn a_set_switch_is_read_from_the_nested_connection_change() {
        let body = json!({
            "id": "01FE9DRF000009TR6M9N941CYW",
            "actor": { "display_name": "xQc" },
            "updated": [{
                "key": "connections",
                "index": 0,
                "nested": true,
                "value": [
                    { "key": "emote_set", "old_value": { "id": "old", "name": "Main" },
                      "value": { "id": "01J9MMS2R800036CR40E1041ED", "name": "Halloween Emotes 2026" } },
                    { "key": "emote_set_id", "old_value": "old", "value": "01J9MMS2R800036CR40E1041ED" }
                ]
            }]
        });
        assert_eq!(
            set_switch(&body),
            Some(SetSwitch {
                id: Some("01J9MMS2R800036CR40E1041ED".into()),
                name: Some("Halloween Emotes 2026".into()),
            })
        );
    }

    #[test]
    fn a_bare_set_id_change_still_counts_and_other_edits_do_not() {
        let id_only = json!({ "updated": [{ "key": "connections", "value": [
            { "key": "emote_set_id", "value": "new" }
        ] }] });
        assert_eq!(set_switch(&id_only), Some(SetSwitch { id: Some("new".into()), name: None }));
        let renamed = json!({ "updated": [{ "key": "display_name", "value": "x" }] });
        assert_eq!(set_switch(&renamed), None);
        let other_field = json!({ "updated": [{ "key": "connections", "value": [
            { "key": "display_name", "value": "x" }
        ] }] });
        assert_eq!(set_switch(&other_field), None);
    }

    #[test]
    fn the_owner_account_is_followed_for_set_switches() {
        let sub = ChannelSub {
            channel_name: "xqc".into(),
            channel_id: "71092938".into(),
            platform: "twitch".into(),
            emote_set_id: Some("set".into()),
            seventv_user_id: Some("owner".into()),
        };
        let frames = subscribe_frames(&sub);
        assert!(frames.iter().any(|f| f.contains("\"user.update\"") && f.contains("\"owner\"")));
        assert!(frames.iter().any(|f| f.contains("\"emote_set.update\"") && f.contains("\"set\"")));
    }

    #[test]
    fn a_resume_counts_only_when_the_ack_says_it_succeeded() {
        let refused = json!({ "op": 5, "d": { "command": "RESUME", "data": {
            "success": false, "dispatches_replayed": 0, "subscriptions_restored": 0
        } } });
        assert!(!resume_restored(&refused));
        let bare = json!({ "op": 5, "d": { "command": "RESUME" } });
        assert!(!resume_restored(&bare));
        let restored = json!({ "op": 5, "d": { "command": "RESUME", "data": {
            "success": true, "dispatches_replayed": 2, "subscriptions_restored": 5
        } } });
        assert!(resume_restored(&restored));
    }
}
