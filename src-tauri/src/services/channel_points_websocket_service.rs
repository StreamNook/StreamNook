use anyhow::Result;
use chrono::Utc;
use futures_util::{SinkExt, StreamExt};
use log::{debug, error};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::{HashMap, HashSet};
use std::sync::atomic::{AtomicU64, AtomicUsize, Ordering};
use std::sync::{Arc, Mutex, OnceLock};
use std::time::Instant;
use crate::rt::AppHandle;
use tauri::{Emitter, Manager};
use tokio::sync::{Mutex as TokioMutex, RwLock};
use tokio::task::JoinHandle;
use tokio::time::{interval, Duration};
use tokio_tungstenite::{connect_async, tungstenite::Message};
use uuid::Uuid;

use crate::models::settings::AppState;
use crate::services::drops_auth_service::DropsAuthService;
use crate::services::irc_service::{IrcService, RedemptionRow};
use crate::services::twitch_limits::{
    PUBSUB_LISTEN_TOPICS_PER_FRAME, PUBSUB_MAX_TOPICS_PER_CONNECTION,
};

const PUBSUB_URL: &str = "wss://pubsub-edge.twitch.tv";

/// Twitch closes a socket that sends no PING for five minutes.
const PING_EVERY: Duration = Duration::from_secs(240);
/// Twitch answers every PING within seconds, so a socket silent for a whole
/// ping cycle and this much more is dead, whatever the operating system says.
const SILENT_AFTER: Duration = Duration::from_secs(240 + 30);
const RECONNECT_AFTER: Duration = Duration::from_secs(60);

/// Wakes PubSub loops immediately when the app returns to the foreground (e.g.
/// after Android Doze) so a dead mobile socket probes within seconds instead of
/// waiting up to `PING_EVERY` (240s) or `RECONNECT_AFTER` (60s) (SN-588).
static RESUME_NUDGE: OnceLock<tokio::sync::Notify> = OnceLock::new();
static RESUME_EPOCH: AtomicU64 = AtomicU64::new(0);

fn resume_nudge() -> &'static tokio::sync::Notify {
    RESUME_NUDGE.get_or_init(tokio::sync::Notify::new)
}

pub fn note_ui_on_screen() {
    RESUME_EPOCH.fetch_add(1, Ordering::AcqRel);
    resume_nudge().notify_waiters();
}

/// Runs `connect` again and again. A previously healthy socket or a foreground
/// wake probe that discovered a dead mobile socket reconnects quickly (2s)
/// instead of sleeping the full 60s `RECONNECT_AFTER`; consecutive rapid
/// failures step up to `RECONNECT_AFTER` so outages never tight-loop (SN-588).
async fn keep_connected<F, Fut>(index: usize, connect: F)
where
    F: Fn() -> Fut,
    Fut: std::future::Future<Output = Result<()>>,
{
    let nudge = resume_nudge();
    let mut consecutive_failures: u32 = 0;
    loop {
        let started = tokio::time::Instant::now();
        let epoch_before = RESUME_EPOCH.load(Ordering::Acquire);
        if let Err(e) = connect().await {
            error!("WebSocket connection {} failed: {}", index, e);
        }
        let wake_triggered = RESUME_EPOCH.load(Ordering::Acquire) != epoch_before;
        if wake_triggered || started.elapsed() >= Duration::from_secs(15) {
            consecutive_failures = 0;
        } else {
            consecutive_failures = consecutive_failures.saturating_add(1);
        }
        let delay = match consecutive_failures {
            0 => Duration::from_secs(2),
            1 => Duration::from_secs(10),
            2 => Duration::from_secs(30),
            _ => RECONNECT_AFTER,
        };
        tokio::select! {
            _ = tokio::time::sleep(delay) => {}
            _ = nudge.notified() => {
                consecutive_failures = 0;
            }
        }
        debug!("Attempting to reconnect WebSocket #{}...", index);
    }
}

/// The socket's next frame, or why there will be none: it closed, failed, or
/// has been silent since `heard` for `SILENT_AFTER`.
async fn next_frame<S, E>(read: &mut S, heard: tokio::time::Instant) -> std::result::Result<Message, String>
where
    S: futures_util::Stream<Item = std::result::Result<Message, E>> + Unpin,
    E: std::fmt::Display,
{
    match tokio::time::timeout_at(heard + SILENT_AFTER, read.next()).await {
        Ok(Some(Ok(Message::Close(_)))) | Ok(None) => Err("closed by server".to_string()),
        Ok(Some(Ok(message))) => Ok(message),
        Ok(Some(Err(e))) => Err(e.to_string()),
        Err(_) => Err("silent past its ping".to_string()),
    }
}

/// A bonus-chest claim reaches the page twice: Twitch pushes it as a
/// `points-earned` (reason `CLAIM`) on `community-points-user-v1`, and
/// `claim_channel_points` emits the same `channel-points-earned` itself after
/// its GQL mutation so the claim is still reported while this socket is down
/// or mid-reconnect. Either can land first, so both paths go through
/// `claim_emit_is_first` and whichever comes second within the window is
/// dropped. Keyed by channel id; the marker lives here because the socket
/// handler has no service handle to reach.
static RECENT_CLAIM_EMITS: OnceLock<Mutex<HashMap<String, Instant>>> = OnceLock::new();

/// Longer than the gap between the GQL response and the socket push (well
/// under a second in practice), far shorter than the time between two chests
/// on one channel.
const CLAIM_EMIT_DEDUPE_WINDOW: Duration = Duration::from_secs(15);

/// Records that a chest-claim `channel-points-earned` is about to be emitted
/// for `channel_id`. Returns false when the other path already emitted one for
/// that channel within the window, in which case the caller must not emit.
pub fn claim_emit_is_first(channel_id: &str) -> bool {
    let map = RECENT_CLAIM_EMITS.get_or_init(|| Mutex::new(HashMap::new()));
    let mut map = map.lock().unwrap_or_else(|e| e.into_inner());
    claim_emit_is_first_in(&mut map, channel_id, Instant::now())
}

/// The rule itself, over a map the caller owns. Expiry is measured against the
/// `now` handed in, so everyone sharing a map must share a clock: a call with a
/// later `now` prunes entries the other callers still expect to find.
fn claim_emit_is_first_in(
    map: &mut HashMap<String, Instant>,
    channel_id: &str,
    now: Instant,
) -> bool {
    map.retain(|_, at| now.duration_since(*at) < CLAIM_EMIT_DEDUPE_WINDOW);
    if map.contains_key(channel_id) {
        return false;
    }
    map.insert(channel_id.to_string(), now);
    true
}

/// What a socket is for. `Watched` is the one that follows the channel on
/// screen with every topic (points, predictions, polls, warnings, the
/// redemption feed). `ChatRooms` carries only the redemption feed, for every
/// open Twitch chat room (`services::chat_room_redemptions`), so other
/// viewers' redemptions reach a chat whose stream is not playing.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SocketScope {
    Watched,
    ChatRooms,
}

/// The rooms whose redemption feed the watched socket carries. The chat-rooms
/// socket leaves these to it, so a room both watched and open in chat gets
/// each redemption once.
static WATCHED_FEED_ROOMS: OnceLock<Mutex<HashSet<String>>> = OnceLock::new();

fn watched_feed_rooms() -> std::sync::MutexGuard<'static, HashSet<String>> {
    WATCHED_FEED_ROOMS
        .get_or_init(|| Mutex::new(HashSet::new()))
        .lock()
        .unwrap_or_else(|e| e.into_inner())
}

/// Whether the watched socket carries `channel_id`'s redemption feed.
fn watched_feed_covers(channel_id: &str) -> bool {
    watched_feed_rooms().contains(channel_id)
}

/// Mapping structure for channel information
#[derive(Debug, Clone)]
pub struct ChannelMapping {
    pub login: String,
    pub display_name: String,
}

#[derive(Debug, Clone)]
pub struct ChannelPointsWebSocketService {
    connections: Arc<RwLock<Vec<WebSocketConnection>>>,
    auth_token: Arc<RwLock<String>>,
    user_id: Arc<RwLock<String>>,
    app_handle: Option<AppHandle>,
    // Mapping of channel_id to channel info (login and display_name) for resolving channel names in events
    channel_mappings: Arc<RwLock<HashMap<String, ChannelMapping>>>,
    // Set of channel IDs the user is currently watching
    active_viewing_channels: Arc<RwLock<HashSet<String>>>,
    /// JoinHandles for the outer-spawned reader tasks (one per WS connection).
    /// Stored so `disconnect_all` can actually terminate them. Without this,
    /// `keep_connected` would keep the task alive past disconnect, causing
    /// stacked "ghost" connections to receive the same PubSub events 2-3 times.
    reader_task_handles: Arc<TokioMutex<Vec<JoinHandle<()>>>>,
    /// JoinHandle for the singleton ping-keeper task. Used to avoid spawning
    /// a duplicate keeper on each connect_to_channels call, and to terminate
    /// the keeper on disconnect_all.
    ping_keeper_handle: Arc<TokioMutex<Option<JoinHandle<()>>>>,
    scope: SocketScope,
}

#[derive(Debug)]
struct WebSocketConnection {
    id: String,
    topics: Vec<String>,
    is_connected: bool,
    last_ping: chrono::DateTime<Utc>,
    last_pong: chrono::DateTime<Utc>,
}

#[derive(Debug, Serialize, Deserialize)]
struct PubSubMessage {
    #[serde(rename = "type")]
    msg_type: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    data: Option<PubSubData>,
    #[serde(skip_serializing_if = "Option::is_none")]
    nonce: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    error: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
struct PubSubData {
    topic: String,
    message: String,
}

impl ChannelPointsWebSocketService {
    pub fn new() -> Self {
        Self::with_scope(SocketScope::Watched)
    }

    /// The redemption-feed-only socket for open chat rooms.
    pub fn new_chat_rooms() -> Self {
        Self::with_scope(SocketScope::ChatRooms)
    }

    fn with_scope(scope: SocketScope) -> Self {
        Self {
            connections: Arc::new(RwLock::new(Vec::new())),
            auth_token: Arc::new(RwLock::new(String::new())),
            user_id: Arc::new(RwLock::new(String::new())),
            app_handle: None,
            channel_mappings: Arc::new(RwLock::new(HashMap::new())),
            active_viewing_channels: Arc::new(RwLock::new(HashSet::new())),
            reader_task_handles: Arc::new(TokioMutex::new(Vec::new())),
            ping_keeper_handle: Arc::new(TokioMutex::new(None)),
            scope,
        }
    }

    /// Register channel ID to login/display_name mapping for resolving channel names in events
    pub async fn register_channel_mapping(
        &self,
        channel_id: &str,
        channel_login: &str,
        channel_display_name: &str,
    ) {
        let mut mapping = self.channel_mappings.write().await;
        mapping.insert(
            channel_id.to_string(),
            ChannelMapping {
                login: channel_login.to_lowercase(),
                display_name: channel_display_name.to_string(),
            },
        );
        debug!(
            "Registered channel mapping: {} -> {} ({})",
            channel_id, channel_login, channel_display_name
        );
    }

    /// Register a channel as currently being watched
    pub async fn register_active_channel(&self, channel_id: &str) {
        let mut active = self.active_viewing_channels.write().await;
        active.insert(channel_id.to_string());
        debug!(
            "Registered active watching channel for predictions: {}",
            channel_id
        );
    }

    /// Whether the viewer is actively watching this channel (the solo stream
    /// or a MultiNook tile).
    pub async fn is_active_channel(&self, channel_id: &str) -> bool {
        self.active_viewing_channels.read().await.contains(channel_id)
    }

    /// Forget every channel registered as being watched: the main window and
    /// its grid are gone, so none of them is being watched any more.
    pub async fn clear_active_channels(&self) {
        self.active_viewing_channels.write().await.clear();
        debug!("Cleared every active watching channel for predictions");
    }

    /// Unregister a channel that is no longer being watched
    pub async fn unregister_active_channel(&self, channel_id: &str) {
        let mut active = self.active_viewing_channels.write().await;
        active.remove(channel_id);
        debug!(
            "Unregistered active watching channel for predictions: {}",
            channel_id
        );
    }

    /// Get channel login from channel ID
    pub async fn get_channel_login(&self, channel_id: &str) -> Option<String> {
        let mapping = self.channel_mappings.read().await;
        mapping.get(channel_id).map(|m| m.login.clone())
    }

    /// Get channel display name from channel ID
    pub async fn get_channel_display_name(&self, channel_id: &str) -> Option<String> {
        let mapping = self.channel_mappings.read().await;
        mapping.get(channel_id).map(|m| m.display_name.clone())
    }

    /// Get full channel mapping from channel ID
    pub async fn get_channel_mapping(&self, channel_id: &str) -> Option<ChannelMapping> {
        let mapping = self.channel_mappings.read().await;
        mapping.get(channel_id).cloned()
    }

    /// Connect to multiple channels for real-time channel points monitoring
    pub async fn connect_to_channels(
        &mut self,
        channel_ids: Vec<String>,
        user_id: &str,
        auth_token: &str,
        app_handle: AppHandle,
    ) -> Result<()> {
        // Abort any prior session's reader tasks + ping keeper before starting
        // a new one. Without this, repeated connect_to_channels calls stack
        // sockets that all subscribe to the same channels — Twitch then sends
        // each PubSub event N times, one per stacked socket. The user logs
        // showed this firing 3× for the same "+10 points" event.
        self.disconnect_all().await;

        self.app_handle = Some(app_handle.clone());
        *self.auth_token.write().await = auth_token.to_string();
        *self.user_id.write().await = user_id.to_string();

        // Watched: 4 topics per channel + 3 user topics = 43 per connection,
        // under the connection cap. Chat rooms: one topic per room. Safe only
        // because LISTEN is batched; see twitch_limits.
        let (per_connection, max_connections) = match self.scope {
            SocketScope::Watched => (10, 10),
            // Twitch allows 10 connections per IP and the watched socket uses
            // one; 4 here still covers 200 open rooms.
            SocketScope::ChatRooms => (PUBSUB_MAX_TOPICS_PER_CONNECTION, 4),
        };

        // Split channels into chunks for each connection
        let chunks: Vec<_> = channel_ids
            .chunks(per_connection)
            .take(max_connections)
            .collect();

        debug!(
            "Creating {} {:?} WebSocket connection(s) for {} channels",
            chunks.len(),
            self.scope,
            channel_ids.len()
        );

        if self.scope == SocketScope::Watched {
            let covered: HashSet<String> = chunks.iter().flat_map(|c| c.iter().cloned()).collect();
            *watched_feed_rooms() = covered;
        }

        for (index, chunk) in chunks.iter().enumerate() {
            // Add longer delay before first connection and between connections
            if index == 0 {
                // Give token validation time before first connection
                tokio::time::sleep(Duration::from_millis(500)).await;
            } else {
                // Longer delay between subsequent connections
                tokio::time::sleep(Duration::from_secs(2)).await;
            }

            let connection_id = Uuid::new_v4().to_string();
            let topics = self.build_topics_for_channels(chunk, user_id);

            // Store connection info
            {
                let mut connections = self.connections.write().await;
                connections.push(WebSocketConnection {
                    id: connection_id.clone(),
                    topics: topics.clone(),
                    is_connected: false,
                    last_ping: Utc::now(),
                    last_pong: Utc::now(),
                });
            }

            // Spawn WebSocket connection handler
            let auth_token = auth_token.to_string();
            let app_handle_clone = app_handle.clone();
            let connections = self.connections.clone();
            let channel_mappings = self.channel_mappings.clone();
            let active_viewing_channels = self.active_viewing_channels.clone();
            let scope = self.scope;

            let handle = tokio::spawn(async move {
                keep_connected(index, || {
                    Self::handle_connection(
                        &connection_id,
                        &topics,
                        &auth_token,
                        &connections,
                        &app_handle_clone,
                        index,
                        &channel_mappings,
                        &active_viewing_channels,
                        scope,
                    )
                })
                .await
            });
            self.reader_task_handles.lock().await.push(handle);
        }

        // Start ping/pong keeper
        self.start_ping_keeper(app_handle).await;

        Ok(())
    }

    /// Build PubSub topics for a set of channels
    fn build_topics_for_channels(&self, channel_ids: &[String], user_id: &str) -> Vec<String> {
        if self.scope == SocketScope::ChatRooms {
            // The redemption feed alone. The user topics stay on the watched
            // socket: a second copy of them would report every points rise twice.
            return channel_ids
                .iter()
                .map(|id| format!("community-points-channel-v1.{}", id))
                .collect();
        }
        let mut topics = Vec::new();

        // Add community points topics for the user (global) - MOST IMPORTANT
        topics.push(format!("community-points-user-v1.{}", user_id));

        // For each channel, add only essential topics (2 per channel instead of 3)
        for channel_id in channel_ids {
            // Video playback events (stream up/down)
            topics.push(format!("video-playback-by-id.{}", channel_id));

            // Predictions (if we want to participate)
            topics.push(format!("predictions-channel-v1.{}", channel_id));

            // Polls (channel-scoped: POLL_CREATE / POLL_UPDATE / POLL_COMPLETE)
            topics.push(format!("polls.{}", channel_id));

            // Channel-wide community points feed: every viewer's reward
            // redemption (reward-redeemed). Broadcast to all listeners with no
            // broadcaster auth, so it surfaces redemptions on any channel you
            // watch, not just ones you own or moderate.
            topics.push(format!("community-points-channel-v1.{}", channel_id));
        }

        // User predictions results
        topics.push(format!("predictions-user-v1.{}", user_id));

        // A moderator's warning to the viewer, and its acknowledgement.
        topics.push(format!("chatrooms-user-v1.{}", user_id));

        // `user-drop-events.<user>` is not subscribed: on this socket Twitch
        // accepts the LISTEN but sent no drop-progress while drops were being
        // earned, so services::watch_drops reads the inventory each
        // minute instead. Its handler below and its own LISTEN frame stay, so
        // turning it back on is this one push.

        // Note: Removed raid topics to reduce count per channel
        // This allows 24 channels per connection: 24*2 + 2 global = 50 topics exactly

        topics
    }

    /// One WebSocket connection, from connecting until it closes, fails or
    /// goes silent.
    async fn handle_connection(
        connection_id: &str,
        topics: &[String],
        auth_token: &str,
        connections: &Arc<RwLock<Vec<WebSocketConnection>>>,
        app_handle: &AppHandle,
        index: usize,
        channel_mappings: &Arc<RwLock<HashMap<String, ChannelMapping>>>,
        active_viewing_channels: &Arc<RwLock<HashSet<String>>>,
        scope: SocketScope,
    ) -> Result<()> {
        debug!(
            "Connecting {:?} WebSocket #{} with {} topics",
            scope,
            index,
            topics.len()
        );

        let (ws_stream, _) = connect_async(PUBSUB_URL).await?;
        let (mut write, mut read) = ws_stream.split();

        // Mark as connected
        {
            let mut conns = connections.write().await;
            if let Some(conn) = conns.iter_mut().find(|c| c.id == connection_id) {
                conn.is_connected = true;
            }
        }

        // Batch: an oversized LISTEN frame is dropped silently, subscribing
        // to nothing. See twitch_limits. `user-drop-events` goes in a frame of
        // its own: a topic Twitch refuses fails its whole frame, and the points,
        // prediction and warning topics must not go down with it (drops then
        // fall back to the inventory read alone).
        let (drop_topics, rest): (Vec<String>, Vec<String>) = topics
            .iter()
            .cloned()
            .partition(|t| t.starts_with("user-drop-events."));
        let mut frames: Vec<Vec<String>> = rest
            .chunks(PUBSUB_LISTEN_TOPICS_PER_FRAME)
            .map(|c| c.to_vec())
            .collect();
        if !drop_topics.is_empty() {
            frames.push(drop_topics);
        }
        for (batch_index, batch) in frames.iter().enumerate() {
            let listen_message = json!({
                "type": "LISTEN",
                "nonce": Uuid::new_v4().to_string(),
                "data": {
                    "topics": batch,
                    "auth_token": auth_token
                }
            });

            write
                .send(Message::text(listen_message.to_string()))
                .await?;
            debug!(
                "WebSocket #{} sent LISTEN batch {} ({} topics)",
                index,
                batch_index,
                batch.len()
            );

            // Space the frames out so a burst does not trip rate limiting.
            tokio::time::sleep(Duration::from_millis(350)).await;
        }
        debug!(
            "WebSocket #{} sent LISTEN for {} topics in {} batch(es)",
            index,
            topics.len(),
            frames.len()
        );

        // Twitch answers every good LISTEN; a missing ack is the only signal
        // a frame was dropped, so count them and shout rather than fail quiet.
        let expected_acks = frames.len();
        let listen_acks = Arc::new(AtomicUsize::new(0));
        let ack_check = tokio::time::sleep(Duration::from_secs(15));
        tokio::pin!(ack_check);
        let mut acks_checked = false;

        let mut ping = interval(PING_EVERY);
        ping.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Delay);
        ping.tick().await; // Skip first immediate tick

        // Everything the connection needs runs in this one loop, so ending it,
        // or aborting the task it runs in, lets go of both halves of the socket.
        let mut heard = tokio::time::Instant::now();
        let nudge = resume_nudge();
        loop {
            tokio::select! {
                frame = next_frame(&mut read, heard) => {
                    heard = tokio::time::Instant::now();
                    let text = match frame {
                        Ok(Message::Text(text)) => text,
                        Ok(_) => continue,
                        Err(why) => {
                            debug!("WebSocket #{} ended: {}", index, why);
                            break;
                        }
                    };
                    if let Ok(pubsub_msg) = serde_json::from_str::<PubSubMessage>(&text) {
                        Self::handle_pubsub_message(
                            pubsub_msg,
                            app_handle,
                            connections,
                            connection_id,
                            index,
                            channel_mappings,
                            active_viewing_channels,
                            &listen_acks,
                            scope,
                        )
                        .await;
                    }
                }
                _ = nudge.notified() => {
                    // Foreground wake: send an immediate PING and clamp the liveness
                    // deadline to 15s so a silently dropped mobile socket reconnects
                    // rapidly instead of waiting out the 240s ping cycle (SN-588).
                    let ping_message = json!({ "type": "PING" });
                    if let Err(e) = write.send(Message::text(ping_message.to_string())).await {
                        error!("WebSocket #{} failed resume PING: {}", index, e);
                        break;
                    }
                    let cap = tokio::time::Instant::now()
                        .checked_sub(SILENT_AFTER.saturating_sub(Duration::from_secs(15)))
                        .unwrap_or(heard);
                    if cap < heard {
                        heard = cap;
                    }
                }
                _ = ping.tick() => {
                    let ping_message = json!({ "type": "PING" });
                    if let Err(e) = write.send(Message::text(ping_message.to_string())).await {
                        error!("WebSocket #{} failed to send PING: {}", index, e);
                        break;
                    }
                    {
                        let mut conns = connections.write().await;
                        if let Some(conn) = conns.iter_mut().find(|c| c.id == connection_id) {
                            conn.last_ping = Utc::now();
                        }
                    }
                    debug!("WebSocket #{} sent PING", index);
                }
                _ = &mut ack_check, if !acks_checked => {
                    acks_checked = true;
                    let got = listen_acks.load(Ordering::Relaxed);
                    if got < expected_acks {
                        error!(
                            "WebSocket #{} only {}/{} LISTEN batches acknowledged. \
                             Twitch silently drops an oversized LISTEN frame, so these \
                             topics are subscribed to NOTHING. Lower \
                             PUBSUB_LISTEN_TOPICS_PER_FRAME (currently {}).",
                            index, got, expected_acks, PUBSUB_LISTEN_TOPICS_PER_FRAME
                        );
                    }
                }
            }
        }

        // Mark as disconnected
        let mut conns = connections.write().await;
        if let Some(conn) = conns.iter_mut().find(|c| c.id == connection_id) {
            conn.is_connected = false;
        }
        Ok(())
    }

    /// Handle incoming PubSub messages
    async fn handle_pubsub_message(
        msg: PubSubMessage,
        app_handle: &AppHandle,
        connections: &Arc<RwLock<Vec<WebSocketConnection>>>,
        connection_id: &str,
        index: usize,
        channel_mappings: &Arc<RwLock<HashMap<String, ChannelMapping>>>,
        active_viewing_channels: &Arc<RwLock<HashSet<String>>>,
        listen_acks: &Arc<AtomicUsize>,
        scope: SocketScope,
    ) {
        match msg.msg_type.as_str() {
            "MESSAGE" => {
                if let Some(data) = msg.data {
                    if let Ok(message_data) = serde_json::from_str::<Value>(&data.message) {
                        // Parse the topic to get the type
                        let topic_parts: Vec<&str> = data.topic.split('.').collect();
                        let topic_type = topic_parts[0];
                        let channel_id = if topic_parts.len() > 1 {
                            Some(topic_parts[1].to_string())
                        } else {
                            None
                        };

                        // The chat-rooms socket carries only the redemption
                        // feed, and leaves a room the watched socket also
                        // carries to it, so nothing is handled twice.
                        if scope == SocketScope::ChatRooms
                            && (topic_type != "community-points-channel-v1"
                                || channel_id.as_deref().is_none_or(watched_feed_covers))
                        {
                            return;
                        }

                        // A poll, prediction or reward that changed state: an
                        // open Stream manager for that channel reads again.
                        if let Some(cid) = channel_id.as_deref() {
                            crate::services::stream_manager::pubsub_event(topic_type, cid, &message_data);
                        }

                        match topic_type {
                            "community-points-user-v1" => {
                                Self::handle_points_event(
                                    message_data,
                                    app_handle,
                                    channel_id,
                                    channel_mappings,
                                )
                                .await;
                            }
                            "video-playback-by-id" => {
                                // Dead event (frontend uses EventSub), but topic is still needed for internal Twitch drops tracking
                            }
                            "predictions-user-v1" => {
                                Self::handle_self_prediction_event(message_data, app_handle).await;
                            }
                            "chatrooms-user-v1" => {
                                // Every connection carries the user topics, so
                                // a warning can arrive more than once; applying
                                // it again changes nothing.
                                if let Some(viewer) = channel_id.as_deref() {
                                    crate::services::chat_restriction::on_pubsub(&message_data, viewer);
                                }
                                crate::services::chat_warning::on_pubsub(message_data).await;
                            }
                            "predictions-channel-v1" => {
                                Self::handle_prediction_event(
                                    message_data,
                                    app_handle,
                                    channel_id,
                                    channel_mappings,
                                    active_viewing_channels,
                                )
                                .await;
                            }
                            "polls" => {
                                Self::handle_poll_event(
                                    message_data,
                                    app_handle,
                                    channel_id,
                                    active_viewing_channels,
                                )
                                .await;
                            }
                            "community-points-channel-v1" => {
                                // A reward turned on or off, paused, restocked,
                                // made, deleted or redeemed: an open points menu
                                // follows from Rust's kept list.
                                if let Some(cid) = channel_id.as_deref() {
                                    if let Some(login) = channel_mappings.read().await.get(cid).map(|m| m.login.clone()) {
                                        crate::services::channel_rewards::apply_feed(&login, &message_data);
                                    }
                                }
                                Self::handle_channel_redemption_event(
                                    message_data,
                                    app_handle,
                                    channel_id,
                                    channel_mappings,
                                    active_viewing_channels,
                                    scope,
                                )
                                .await;
                            }
                            "user-drop-events" => {
                                // Every connection carries the user topics;
                                // a second copy sets the same minutes again.
                                crate::services::watch_drops::on_push(
                                    channel_id.as_deref().unwrap_or_default(),
                                    &message_data,
                                );
                            }
                            _ => {}
                        }
                    }
                }
            }
            "PONG" => {
                debug!("WebSocket #{} received PONG", index);

                // Update last pong time
                let mut conns = connections.write().await;
                if let Some(conn) = conns.iter_mut().find(|c| c.id == *connection_id) {
                    conn.last_pong = Utc::now();
                }
            }
            "RECONNECT" => {
                debug!("WebSocket #{} received RECONNECT request", index);
                // Connection will automatically reconnect when closed
            }
            "RESPONSE" => {
                listen_acks.fetch_add(1, Ordering::Relaxed);
                if let Some(error) = msg.error {
                    // Only treat non-empty errors as actual errors
                    if !error.is_empty() {
                        error!("WebSocket #{} error response: {}", index, error);
                    } else {
                        debug!("WebSocket #{} LISTEN acknowledged", index);
                    }
                } else {
                    debug!("WebSocket #{} LISTEN acknowledged", index);
                }
            }
            _ => {}
        }
    }

    /// Handle channel points events
    async fn handle_points_event(
        message_data: Value,
        app_handle: &AppHandle,
        _topic_channel_id: Option<String>,
        channel_mappings: &Arc<RwLock<HashMap<String, ChannelMapping>>>,
    ) {
        if let Some(event_type) = message_data["type"].as_str() {
            match event_type {
                "points-earned" => {
                    let points = message_data["data"]["point_gain"]["total_points"]
                        .as_i64()
                        .unwrap_or(0);
                    let reason = message_data["data"]["point_gain"]["reason_code"]
                        .as_str()
                        .unwrap_or("unknown");
                    let balance = message_data["data"]["balance"]["balance"]
                        .as_i64()
                        .unwrap_or(0);

                    // Extract channel_id from point_gain or balance objects (where it actually is)
                    let channel_id = message_data["data"]["point_gain"]["channel_id"]
                        .as_str()
                        .or_else(|| message_data["data"]["balance"]["channel_id"].as_str())
                        .or_else(|| message_data["data"]["channel_id"].as_str())
                        .map(|s| s.to_string());

                    // Try to extract channel login from various possible paths in the message
                    let mut channel_login = message_data["data"]["channel_login"]
                        .as_str()
                        .or_else(|| message_data["data"]["channel"]["login"].as_str())
                        .or_else(|| message_data["data"]["point_gain"]["channel_login"].as_str())
                        .map(|s| s.to_string());

                    // Try to extract channel display name from various possible paths in the message
                    let mut channel_display_name = message_data["data"]["channel"]["display_name"]
                        .as_str()
                        .or_else(|| message_data["data"]["point_gain"]["channel_name"].as_str())
                        .map(|s| s.to_string());

                    // If we don't have the channel info but we have channel_id, try to resolve from mapping
                    if let Some(ref cid) = channel_id {
                        let mapping = channel_mappings.read().await;
                        if let Some(channel_info) = mapping.get(cid) {
                            // Use mapping values if we don't have them from the message
                            if channel_login.is_none() {
                                channel_login = Some(channel_info.login.clone());
                            }
                            if channel_display_name.is_none() {
                                channel_display_name = Some(channel_info.display_name.clone());
                            }
                        } else {
                            // Drop the read lock before doing API call
                            drop(mapping);

                            // Channel not in mapping - try to look it up via API (for drops automation channels)
                            debug!("Channel {} not in mapping, attempting API lookup...", cid);
                            if let Ok(Some((login, display_name))) =
                                Self::lookup_channel_by_id(cid).await
                            {
                                debug!("Resolved channel {} -> {} ({})", cid, login, display_name);

                                // Cache it for future use
                                let mut mapping_write = channel_mappings.write().await;
                                mapping_write.insert(
                                    cid.clone(),
                                    ChannelMapping {
                                        login: login.clone(),
                                        display_name: display_name.clone(),
                                    },
                                );
                                drop(mapping_write);

                                if channel_login.is_none() {
                                    channel_login = Some(login);
                                }
                                if channel_display_name.is_none() {
                                    channel_display_name = Some(display_name);
                                }
                            }
                        }
                    }

                    // Unwrap values for cleaner logging
                    let channel_id_str = channel_id.as_deref().unwrap_or("unknown");
                    let channel_login_str = channel_login.as_deref().unwrap_or("unknown");
                    let channel_display_str = channel_display_name.as_deref().unwrap_or("unknown");

                    debug!(
                        "Points earned: +{} (reason: {}) - New balance: {} - Channel: {} (ID: {}, Login: {})",
                        points,
                        reason,
                        balance,
                        channel_display_str,
                        channel_id_str,
                        channel_login_str
                    );

                    // The wallet's "+N" for every gain, not only the chest. Rust
                    // keeps one record per channel; a rise already applied (the
                    // claim's own answer) is not counted again.
                    if let Some(cid) = channel_id.as_deref() {
                        crate::services::channel_state::points_gained(cid, points, reason, Some(balance)).await;
                    }

                    // The watched channel's chest claim also arrives through
                    // claim_channel_points, which emits this same event after its
                    // GQL mutation; whichever lands second is the duplicate.
                    if reason.eq_ignore_ascii_case("claim") {
                        if let Some(cid) = channel_id.as_deref() {
                            if !claim_emit_is_first(cid) {
                                debug!(
                                    "Skipping CLAIM push for {}: claim_channel_points already reported it",
                                    cid
                                );
                                return;
                            }
                        }
                    }

                    let _ = app_handle.emit(
                        "channel-points-earned",
                        json!({
                            "channel_id": channel_id,
                            "channel_login": channel_login,
                            "channel_display_name": channel_display_name,
                            "points": points,
                            "reason": reason,
                            "balance": balance
                        }),
                    );
                }
                "claim-available" => {
                    let claim_id = message_data["data"]["claim"]["id"].as_str().unwrap_or("");
                    let claim_channel_id = message_data["data"]["claim"]["channel_id"]
                        .as_str()
                        .map(|s| s.to_string());

                    debug!("Bonus claim available! ID: {}", claim_id);

                    let _ = app_handle.emit(
                        "channel-points-claim-available",
                        json!({
                            "channel_id": claim_channel_id,
                            "claim_id": claim_id
                        }),
                    );
                    if let Some(cid) = claim_channel_id {
                        crate::services::watched_chest::offer(app_handle, cid, claim_id.to_string());
                    }
                }
                "points-spent" => {
                    let points = message_data["data"]["point_cost"]["cost"]
                        .as_i64()
                        .unwrap_or(0);
                    let balance = message_data["data"]["balance"]["balance"]
                        .as_i64()
                        .unwrap_or(0);
                    let spent_channel_id = message_data["data"]["channel_id"]
                        .as_str()
                        .map(|s| s.to_string());

                    debug!("Points spent: -{} - New balance: {}", points, balance);
                    if let Some(cid) = spent_channel_id.as_deref() {
                        crate::services::channel_state::points_spent(cid, balance).await;
                    }

                    let _ = app_handle.emit(
                        "channel-points-spent",
                        json!({
                            "channel_id": spent_channel_id,
                            "points": points,
                            "balance": balance
                        }),
                    );
                }
                _ => {}
            }
        }
    }

    /// The viewer's OWN stake in a prediction, from `predictions-user-v1`.
    ///
    /// Twitch keeps one prediction record per user per event and mutates it in
    /// place, so `points` is always the running total rather than a delta, and
    /// `prediction-updated` carries the same id as the `prediction-made` before
    /// it. All three message types share one payload shape.
    ///
    /// This is the only source for a viewer's own stake: the GQL read path for
    /// predictions no longer exists, and the channel topic reports only pooled
    /// totals. Nothing replays it, so a stake placed before the app started is
    /// unknowable and the UI must say nothing rather than imply zero.
    async fn handle_self_prediction_event(message_data: Value, app_handle: &AppHandle) {
        let kind = message_data["type"].as_str().unwrap_or_default();
        let p = &message_data["data"]["prediction"];
        if !p.is_object() {
            return;
        }
        let str_of = |k: &str| p.get(k).and_then(|v| v.as_str()).unwrap_or("").to_string();

        let channel_id = str_of("channel_id");
        let event_id = str_of("event_id");
        let outcome_id = str_of("outcome_id");
        let points = p.get("points").and_then(|v| v.as_i64()).unwrap_or(0);
        // `result` is null while the prediction is open and an object once it
        // resolves; the type inside is what decides win/lose/refund.
        let result_type = p
            .pointer("/result/type")
            .and_then(|v| v.as_str())
            .map(|s| s.to_string());
        let points_won = p.pointer("/result/points_won").and_then(|v| v.as_i64());

        debug!(
            "[Prediction] self {} on {}: {} points on outcome {}{}",
            kind,
            channel_id,
            points,
            outcome_id,
            result_type
                .as_deref()
                .map(|r| format!(" -> {}", r))
                .unwrap_or_default()
        );

        crate::services::predictions::note_self(
            &channel_id,
            &event_id,
            &outcome_id,
            points,
            result_type.as_deref(),
            points_won,
        );

        // A settled prediction gets its own notification (won, lost, refunded).
        #[cfg(desktop)]
        if let Some(result) = result_type.clone() {
            tauri::async_runtime::spawn(crate::services::points_notify::prediction_result(
                app_handle.clone(),
                channel_id.clone(),
                event_id.clone(),
                outcome_id.clone(),
                result,
                points,
                points_won,
            ));
        }

        let _ = app_handle.emit(
            "prediction-self-updated",
            json!({
                "kind": kind,
                "channel_id": channel_id,
                "prediction_id": str_of("id"),
                "event_id": event_id,
                "outcome_id": outcome_id,
                "points": points,
                "result_type": result_type,
                "points_won": points_won,
            }),
        );
    }

    /// Handle prediction events
    async fn handle_prediction_event(
        message_data: Value,
        app_handle: &AppHandle,
        channel_id: Option<String>,
        channel_mappings: &Arc<RwLock<HashMap<String, ChannelMapping>>>,
        active_viewing_channels: &Arc<RwLock<HashSet<String>>>,
    ) {
        // Fast path: if we aren't currently watching this channel, don't process prediction events
        if let Some(ref cid) = channel_id {
            if !active_viewing_channels.read().await.contains(cid) {
                return;
            }
        }
        // Resolve channel name from mapping or API
        let channel_name = match channel_id {
            Some(ref cid) => Self::resolve_channel_login(cid, channel_mappings).await,
            None => None,
        };

        // Rust keeps the prediction and pushes the card every shell draws.
        if let Some(ref cid) = channel_id {
            crate::services::predictions::note_channel_event(cid, channel_name.as_deref(), &message_data);
        }

        // Format display string: "channel_name (ID)" or just "ID"
        let channel_display = match (&channel_name, &channel_id) {
            (Some(name), Some(id)) => format!("{} ({})", name, id),
            (None, Some(id)) => id.clone(),
            _ => "unknown".to_string(),
        };

        if let Some(event_type) = message_data["type"].as_str() {
            match event_type {
                "event-created" => {
                    // Extract full prediction details
                    if let Some(event) = message_data["data"]["event"].as_object() {
                        let title = event.get("title").and_then(|v| v.as_str()).unwrap_or("");
                        let prediction_id = event.get("id").and_then(|v| v.as_str()).unwrap_or("");
                        let prediction_window_seconds = event
                            .get("prediction_window_seconds")
                            .and_then(|v| v.as_i64())
                            .unwrap_or(0);
                        let created_at = event
                            .get("created_at")
                            .and_then(|v| v.as_str())
                            .unwrap_or("");
                        let status = event
                            .get("status")
                            .and_then(|v| v.as_str())
                            .unwrap_or("ACTIVE");

                        // Extract outcomes (the prediction options)
                        let mut outcomes: Vec<Value> = Vec::new();
                        if let Some(outcomes_array) =
                            event.get("outcomes").and_then(|v| v.as_array())
                        {
                            for outcome in outcomes_array {
                                if let Some(outcome_obj) = outcome.as_object() {
                                    let outcome_id = outcome_obj
                                        .get("id")
                                        .and_then(|v| v.as_str())
                                        .unwrap_or("");
                                    let outcome_title = outcome_obj
                                        .get("title")
                                        .and_then(|v| v.as_str())
                                        .unwrap_or("");
                                    let color = outcome_obj
                                        .get("color")
                                        .and_then(|v| v.as_str())
                                        .unwrap_or("BLUE");
                                    let total_points = outcome_obj
                                        .get("total_points")
                                        .and_then(|v| v.as_i64())
                                        .unwrap_or(0);
                                    let total_users = outcome_obj
                                        .get("total_users")
                                        .and_then(|v| v.as_i64())
                                        .unwrap_or(0);

                                    outcomes.push(json!({
                                        "id": outcome_id,
                                        "title": outcome_title,
                                        "color": color,
                                        "total_points": total_points,
                                        "total_users": total_users
                                    }));
                                }
                            }
                        }

                        debug!(
                            "Prediction created on {}: {} (ID: {}, {} outcomes)",
                            channel_display,
                            title,
                            prediction_id,
                            outcomes.len()
                        );

                        // Emit to frontend
                        let emit_result = app_handle.emit(
                            "prediction-created",
                            json!({
                                "channel_id": channel_id,
                                "prediction_id": prediction_id,
                                "title": title,
                                "outcomes": outcomes,
                                "prediction_window_seconds": prediction_window_seconds,
                                "created_at": created_at,
                                "status": status
                            }),
                        );
                        debug!(
                            "Emitted prediction-created event to frontend: {:?}",
                            emit_result.is_ok()
                        );
                        #[cfg(desktop)]
                        if let Some(cid) = channel_id.as_deref() {
                            crate::services::points_notify::note_prediction(cid, &message_data["data"]["event"]);
                            tauri::async_runtime::spawn(crate::services::points_notify::prediction_started(
                                app_handle.clone(),
                                cid.to_string(),
                                prediction_id.to_string(),
                            ));
                        }
                    }
                }
                "event-updated" => {
                    // Handle prediction updates (new bets, status changes)
                    if let Some(event) = message_data["data"]["event"].as_object() {
                        let prediction_id = event.get("id").and_then(|v| v.as_str()).unwrap_or("");
                        let status = event.get("status").and_then(|v| v.as_str()).unwrap_or("");
                        let title = event.get("title").and_then(|v| v.as_str()).unwrap_or("");
                        // Extract winning_outcome_id for RESOLVED predictions
                        let winning_outcome_id =
                            event.get("winning_outcome_id").and_then(|v| v.as_str());

                        // Extract updated outcomes
                        let mut outcomes: Vec<Value> = Vec::new();
                        if let Some(outcomes_array) =
                            event.get("outcomes").and_then(|v| v.as_array())
                        {
                            for outcome in outcomes_array {
                                if let Some(outcome_obj) = outcome.as_object() {
                                    let outcome_id = outcome_obj
                                        .get("id")
                                        .and_then(|v| v.as_str())
                                        .unwrap_or("");
                                    let outcome_title = outcome_obj
                                        .get("title")
                                        .and_then(|v| v.as_str())
                                        .unwrap_or("");
                                    let color = outcome_obj
                                        .get("color")
                                        .and_then(|v| v.as_str())
                                        .unwrap_or("BLUE");
                                    let total_points = outcome_obj
                                        .get("total_points")
                                        .and_then(|v| v.as_i64())
                                        .unwrap_or(0);
                                    let total_users = outcome_obj
                                        .get("total_users")
                                        .and_then(|v| v.as_i64())
                                        .unwrap_or(0);

                                    outcomes.push(json!({
                                        "id": outcome_id,
                                        "title": outcome_title,
                                        "color": color,
                                        "total_points": total_points,
                                        "total_users": total_users
                                    }));
                                }
                            }
                        }

                        debug!(
                            "Prediction updated on {}: {} - Status: {} - Winner: {:?}",
                            channel_display, title, status, winning_outcome_id
                        );
                        #[cfg(desktop)]
                        if let Some(cid) = channel_id.as_deref() {
                            crate::services::points_notify::note_prediction(cid, &message_data["data"]["event"]);
                        }

                        // Emit update to frontend
                        let _ = app_handle.emit(
                            "prediction-updated",
                            json!({
                                "channel_id": channel_id,
                                "prediction_id": prediction_id,
                                "title": title,
                                "status": status,
                                "outcomes": outcomes,
                                "winning_outcome_id": winning_outcome_id
                            }),
                        );
                    }
                }
                "event-locked" => {
                    // Prediction locked - no more bets allowed
                    if let Some(event) = message_data["data"]["event"].as_object() {
                        let prediction_id = event.get("id").and_then(|v| v.as_str()).unwrap_or("");
                        let title = event.get("title").and_then(|v| v.as_str()).unwrap_or("");

                        debug!("Prediction locked on {}: {}", channel_display, title);
                        #[cfg(desktop)]
                        crate::services::points_notify::prediction_closed(app_handle, prediction_id);

                        let _ = app_handle.emit(
                            "prediction-locked",
                            json!({
                                "channel_id": channel_id,
                                "prediction_id": prediction_id,
                                "title": title
                            }),
                        );
                    }
                }
                "event-ended" => {
                    // Prediction ended - has a winner
                    if let Some(event) = message_data["data"]["event"].as_object() {
                        let prediction_id = event.get("id").and_then(|v| v.as_str()).unwrap_or("");
                        let title = event.get("title").and_then(|v| v.as_str()).unwrap_or("");
                        let winning_outcome_id =
                            event.get("winning_outcome_id").and_then(|v| v.as_str());

                        #[cfg(desktop)]
                        {
                            if let Some(cid) = channel_id.as_deref() {
                                crate::services::points_notify::note_prediction(cid, &message_data["data"]["event"]);
                            }
                            crate::services::points_notify::prediction_closed(app_handle, prediction_id);
                        }
                        let winner_display = winning_outcome_id.unwrap_or("cancelled");
                        debug!(
                            "Prediction ended on {}: {} - Winner: {}",
                            channel_display, title, winner_display
                        );

                        let _ = app_handle.emit(
                            "prediction-ended",
                            json!({
                                "channel_id": channel_id,
                                "prediction_id": prediction_id,
                                "title": title,
                                "winning_outcome_id": winning_outcome_id
                            }),
                        );
                    }
                }
                _ => {}
            }
        }
    }

    /// Handle poll events (channel-scoped `polls.{id}` topic).
    ///
    /// Twitch delivers the whole poll object on every event, so a single
    /// normalizer covers create/update/complete. The web client has no GQL
    /// read for polls — it learns the poll purely from `POLL_CREATE` — so a
    /// viewer who joins mid-poll picks it up on the next `POLL_UPDATE` (which
    /// fires on each vote). The payload is snake_case; we flatten it into the
    /// camelCase-ish shape the frontend PollOverlay expects.
    async fn handle_poll_event(
        message_data: Value,
        app_handle: &AppHandle,
        channel_id: Option<String>,
        active_viewing_channels: &Arc<RwLock<HashSet<String>>>,
    ) {
        // Fast path: ignore polls for channels we aren't currently watching.
        if let Some(ref cid) = channel_id {
            if !active_viewing_channels.read().await.contains(cid) {
                return;
            }
        }

        let event_type = match message_data["type"].as_str() {
            Some(t) => t,
            None => return,
        };

        let poll = match message_data["data"]["poll"].as_object() {
            Some(p) => p,
            None => return,
        };

        let poll_id = poll.get("poll_id").and_then(|v| v.as_str()).unwrap_or("");
        let title = poll.get("title").and_then(|v| v.as_str()).unwrap_or("");
        let status = poll.get("status").and_then(|v| v.as_str()).unwrap_or("ACTIVE");
        let duration_seconds = poll
            .get("duration_seconds")
            .and_then(|v| v.as_i64())
            .unwrap_or(0);
        let remaining_ms = poll
            .get("remaining_duration_milliseconds")
            .and_then(|v| v.as_i64())
            .unwrap_or(0);
        let total_voters = poll.get("total_voters").and_then(|v| v.as_i64()).unwrap_or(0);
        let total_votes = poll
            .get("votes")
            .and_then(|v| v.get("total"))
            .and_then(|v| v.as_i64())
            .unwrap_or(0);
        let started_at = poll.get("started_at").and_then(|v| v.as_str()).unwrap_or("");

        // Poll-level vote settings (whether bits/channel-points voting is on).
        let channel_points_voting = poll["settings"]["channel_points_votes"]["is_enabled"]
            .as_bool()
            .unwrap_or(false);
        let channel_points_cost = poll["settings"]["channel_points_votes"]["cost"]
            .as_i64()
            .unwrap_or(0);

        // Normalize choices to { id, title, total_votes, total_voters }, keeping
        // Twitch's created order (stable across events).
        let mut choices: Vec<Value> = Vec::new();
        if let Some(arr) = poll.get("choices").and_then(|v| v.as_array()) {
            for choice in arr {
                let id = choice.get("choice_id").and_then(|v| v.as_str()).unwrap_or("");
                let choice_title = choice.get("title").and_then(|v| v.as_str()).unwrap_or("");
                let votes = choice
                    .get("votes")
                    .and_then(|v| v.get("total"))
                    .and_then(|v| v.as_i64())
                    .unwrap_or(0);
                let voters = choice.get("total_voters").and_then(|v| v.as_i64()).unwrap_or(0);
                choices.push(json!({
                    "id": id,
                    "title": choice_title,
                    "total_votes": votes,
                    "total_voters": voters
                }));
            }
        }

        let mut payload = json!({
            "channel_id": channel_id,
            "poll_id": poll_id,
            "title": title,
            "status": status,
            "duration_seconds": duration_seconds,
            "remaining_ms": remaining_ms,
            "total_voters": total_voters,
            "total_votes": total_votes,
            "started_at": started_at,
            "channel_points_voting": channel_points_voting,
            "channel_points_cost": channel_points_cost,
            "choices": choices
        });

        // Map Twitch's event type to a frontend event. All three ends close
        // the poll; `end_reason` tells the banner which: a finished or ended
        // poll shows its result, a cancelled (archived) one just goes away.
        let emit_event = match event_type {
            "POLL_CREATE" => "poll-created",
            "POLL_UPDATE" => "poll-updated",
            "POLL_COMPLETE" | "POLL_ARCHIVE" | "POLL_TERMINATE" => "poll-completed",
            _ => return,
        };
        if emit_event == "poll-completed" {
            payload["end_reason"] =
                json!(crate::services::slash_commands::poll_end_reason(Some(event_type), status));
        }
        // A poll StreamNook ended was announced the moment Twitch accepted the
        // end. A frame that was still on its way must not bring the banner back
        // or say the same end twice; a different end (an ended poll deleted
        // afterwards) still goes through.
        if let Some(done) = crate::services::slash_commands::ended_poll_reason(poll_id) {
            let same_end = emit_event == "poll-completed" && payload["end_reason"].as_str() == Some(done);
            if emit_event != "poll-completed" || same_end {
                return;
            }
        }
        // This viewer's own vote, so a banner that mounts mid-poll marks it.
        crate::services::slash_commands::stamp_my_vote(&mut payload);

        debug!(
            "Poll {} on channel {:?}: {} ({} voters, {} votes, status {})",
            emit_event, channel_id, title, total_voters, total_votes, status
        );

        if let Some(ref cid) = channel_id {
            crate::services::slash_commands::note_poll(cid, &payload, emit_event);
        }
        crate::services::poll_view::publish(&payload);
        let _ = app_handle.emit(emit_event, payload);
    }

    /// Handle the channel-wide community points feed (`community-points-channel-v1`).
    ///
    /// This is broadcast to every viewer with no broadcaster auth, so it's how we
    /// surface OTHER viewers' reward redemptions on a channel we're only watching.
    /// A no-input redemption becomes a chat row built and delivered like any
    /// received one (`IrcService::publish_redemption_row`). Input rewards are
    /// skipped: their text is not public, and their chat message already shows
    /// the redemption, as message-style rewards do.
    ///
    /// On the watched socket only channels being watched count. The
    /// chat-rooms socket follows open chat rooms alone, and
    /// `publish_redemption_row` delivers only to a joined room.
    async fn handle_channel_redemption_event(
        message_data: Value,
        app_handle: &AppHandle,
        channel_id: Option<String>,
        channel_mappings: &Arc<RwLock<HashMap<String, ChannelMapping>>>,
        active_viewing_channels: &Arc<RwLock<HashSet<String>>>,
        scope: SocketScope,
    ) {
        let Some(cid) = channel_id else { return };
        if scope == SocketScope::Watched && !active_viewing_channels.read().await.contains(&cid) {
            return;
        }

        if message_data["type"].as_str() != Some("reward-redeemed") {
            return;
        }

        let redemption = match message_data["data"]["redemption"].as_object() {
            Some(r) => r,
            None => return,
        };
        let user = redemption.get("user");
        let reward = redemption.get("reward");

        // Twitch's redemption id: the row id derives from it, so a redemption
        // delivered twice (a reconnect overlap) is still one row.
        let redemption_id = redemption.get("id").and_then(|v| v.as_str()).unwrap_or("");
        let user_id = user.and_then(|u| u["id"].as_str()).unwrap_or("");
        let user_login = user.and_then(|u| u["login"].as_str()).unwrap_or("");
        let user_name = user
            .and_then(|u| u["display_name"].as_str())
            .filter(|s| !s.is_empty())
            .unwrap_or(user_login);

        let reward_id = reward.and_then(|r| r["id"].as_str()).unwrap_or("");
        let reward_title = reward.and_then(|r| r["title"].as_str()).unwrap_or("");
        let reward_cost = reward.and_then(|r| r["cost"].as_i64()).unwrap_or(0);
        let is_input_required = reward
            .and_then(|r| r["is_user_input_required"].as_bool())
            .unwrap_or(false);
        let background_color = reward
            .and_then(|r| r["background_color"].as_str())
            .unwrap_or("");

        // Reward art, largest first. A reward without custom art sends
        // `image: null` beside its `default_image`.
        let image_url = reward
            .and_then(|r| {
                ["image", "default_image"]
                    .into_iter()
                    .find_map(|k| r.get(k).filter(|v| v.is_object()))
            })
            .and_then(|img| {
                img["url_4x"]
                    .as_str()
                    .or_else(|| img["url_2x"].as_str())
                    .or_else(|| img["url_1x"].as_str())
            })
            .unwrap_or("");

        if reward_title.is_empty() {
            return;
        }
        // A reward that asks for text: its chat message is the row, and it
        // carries only the reward's id. Remember the name so the row can say it.
        if is_input_required {
            if let Some(login) = Self::resolve_channel_login(&cid, channel_mappings).await {
                crate::services::channel_rewards::note_reward_name(&login, reward_id, reward_title, reward_cost);
            }
            return;
        }

        let shown = app_handle
            .state::<AppState>()
            .settings
            .lock()
            .ok()
            .and_then(|s| s.extra.get("show_channel_point_redemptions").and_then(|v| v.as_bool()))
            .unwrap_or(true);
        if !shown {
            return;
        }

        let Some(channel_login) = Self::resolve_channel_login(&cid, channel_mappings).await else {
            debug!("Community redemption on {}: channel login unknown, row skipped", cid);
            return;
        };

        // Your own redemption is also drawn by `reward_redeem` the moment the
        // redeem succeeds, under its transaction id; whichever lands second
        // is dropped.
        if !crate::services::reward_redeem::own_row_is_first(
            crate::services::reward_redeem::RowSource::Feed,
            &cid,
            user_id,
            reward_id,
        ) {
            return;
        }

        debug!(
            "Community redemption on {}: {} redeemed '{}' ({} pts)",
            channel_login, user_name, reward_title, reward_cost
        );

        // The event names the redeemer but carries no chat badges; wear the
        // ones they last showed in this channel's chat, and their name colour.
        let (badges, color) = crate::services::chat_history::ChatHistory::last_look(&cid, user_id)
            .map(|(badges, color)| (badges.join(","), color.unwrap_or_default()))
            .unwrap_or_default();

        // The channel's own points icon, as its chat header shows it.
        let points_icon_url = crate::services::channel_state::get(&channel_login)
            .await
            .and_then(|s| s.points)
            .filter(|p| p.enabled)
            .and_then(|p| p.icon_url);

        // Spawn off the PubSub receive loop so an uncached Helix color lookup
        // never stalls subsequent PubSub frames, PONGs, or redemptions (SN-533).
        let row = RedemptionRow {
            channel: channel_login,
            room_id: cid,
            redemption_id: redemption_id.to_string(),
            user_id: user_id.to_string(),
            user_login: user_login.to_string(),
            user_name: user_name.to_string(),
            reward_id: reward_id.to_string(),
            reward_title: reward_title.to_string(),
            reward_cost,
            image_url: image_url.to_string(),
            background_color: background_color.to_string(),
            points_icon_url,
            badges,
            color,
        };
        tokio::spawn(async move {
            IrcService::publish_redemption_row(row).await;
        });
    }

    /// Start ping keeper to maintain connections. Idempotent — if a keeper is
    /// already running, this is a no-op. `disconnect_all` aborts the keeper so
    /// the next `connect_to_channels` gets a fresh one.
    async fn start_ping_keeper(&self, _app_handle: AppHandle) {
        {
            let guard = self.ping_keeper_handle.lock().await;
            if let Some(h) = guard.as_ref() {
                if !h.is_finished() {
                    return;
                }
            }
        }

        let connections = self.connections.clone();
        let handle = tokio::spawn(async move {
            let mut interval = interval(Duration::from_secs(240)); // Ping every 4 minutes

            loop {
                interval.tick().await;

                let conns = connections.read().await;
                for (index, conn) in conns.iter().enumerate() {
                    if conn.is_connected {
                        let elapsed = Utc::now().signed_duration_since(conn.last_pong);
                        if elapsed.num_minutes() > 5 {
                            debug!(
                                "WebSocket #{} hasn't received PONG in {} minutes",
                                index,
                                elapsed.num_minutes()
                            );
                        }
                    }
                }
            }
        });

        *self.ping_keeper_handle.lock().await = Some(handle);
    }

    /// Disconnect all WebSocket connections. Aborts the spawned reader tasks
    /// AND the ping keeper. Without this, `keep_connected` would keep the task
    /// alive past disconnect, causing stacked "ghost" sockets to keep firing PubSub events on the
    /// next connect_to_channels call.
    pub async fn disconnect_all(&self) {
        // Abort all reader tasks.
        {
            let mut handles = self.reader_task_handles.lock().await;
            for h in handles.drain(..) {
                h.abort();
            }
        }

        // Abort the ping keeper.
        if let Some(h) = self.ping_keeper_handle.lock().await.take() {
            h.abort();
        }

        let mut connections = self.connections.write().await;
        connections.clear();
        drop(connections);

        if self.scope == SocketScope::Watched {
            watched_feed_rooms().clear();
        }

        // register_channel_mapping inserts on every watched-channel change and
        // nothing ever removed an entry, so this grew for the life of the
        // process while channel hopping. It exists only to decorate events for
        // channels we are currently connected to, and those were just dropped,
        // so it has nothing left to describe.
        self.channel_mappings.write().await.clear();

        debug!("All WebSocket connections closed (reader + ping tasks aborted)");
    }

    /// A channel's login from its id: the registered mapping, else the Twitch
    /// API, whose answer is cached in the mapping.
    async fn resolve_channel_login(
        channel_id: &str,
        channel_mappings: &Arc<RwLock<HashMap<String, ChannelMapping>>>,
    ) -> Option<String> {
        if let Some(info) = channel_mappings.read().await.get(channel_id) {
            return Some(info.login.clone());
        }
        let (login, display_name) = Self::lookup_channel_by_id(channel_id).await.ok().flatten()?;
        channel_mappings.write().await.insert(
            channel_id.to_string(),
            ChannelMapping { login: login.clone(), display_name },
        );
        Some(login)
    }

    /// Look up channel info by ID via Twitch API (fallback for unknown channels)
    async fn lookup_channel_by_id(channel_id: &str) -> Result<Option<(String, String)>> {
        // Use drops client ID for GQL query
        const CLIENT_ID: &str = env!("TWITCH_ANDROID_CLIENT_ID");

        let token = match DropsAuthService::get_token().await {
            Ok(t) => t,
            Err(e) => {
                error!("Failed to get token for channel lookup: {}", e);
                return Ok(None);
            }
        };

        let client = crate::services::http::client().clone();

        let query = r#"
        query GetUserById($userId: ID!) {
            user(id: $userId) {
                id
                login
                displayName
            }
        }
        "#;

        let response = client
            .post("https://gql.twitch.tv/gql")
            .header("Client-Id", CLIENT_ID)
            .header("Authorization", format!("Bearer {}", token))
            .json(&json!({
                "query": query,
                "variables": {
                    "userId": channel_id
                }
            }))
            .send()
            .await;

        match response {
            Ok(resp) => {
                if let Ok(result) = resp.json::<Value>().await {
                    if let Some(user) = result["data"]["user"].as_object() {
                        let login = user["login"].as_str().unwrap_or("").to_string();
                        let display_name =
                            user["displayName"].as_str().unwrap_or(&login).to_string();

                        if !login.is_empty() {
                            return Ok(Some((login, display_name)));
                        }
                    }
                }
                Ok(None)
            }
            Err(e) => {
                error!("API lookup failed for channel {}: {}", channel_id, e);
                Ok(None)
            }
        }
    }
}

#[cfg(test)]
mod reconnect_tests {
    use super::*;

    #[tokio::test(start_paused = true)]
    async fn each_socket_is_let_go_before_the_next_one_opens() {
        let open = Arc::new(AtomicUsize::new(0));
        let opened = Arc::new(AtomicUsize::new(0));
        struct Socket(Arc<AtomicUsize>);
        impl Drop for Socket {
            fn drop(&mut self) {
                self.0.fetch_sub(1, Ordering::SeqCst);
            }
        }
        let connect = || {
            let (open, opened) = (open.clone(), opened.clone());
            async move {
                assert_eq!(open.fetch_add(1, Ordering::SeqCst), 0, "the last socket is still held");
                let _socket = Socket(open);
                let nth = opened.fetch_add(1, Ordering::SeqCst);
                if nth == 1 {
                    anyhow::bail!("offline");
                }
                Ok(())
            }
        };
        // Zero-duration connects step 10s -> 30s -> 60s... = 12 opens within 601s
        // (at 0, 10, 40, 100, ..., 580s), letting each socket drop before reopening.
        let ten_minutes = Duration::from_secs(600) + Duration::from_secs(1);
        assert!(tokio::time::timeout(ten_minutes, keep_connected(0, connect)).await.is_err());
        assert_eq!(opened.load(Ordering::SeqCst), 12, "a failed reconnect is tried again");
        assert_eq!(open.load(Ordering::SeqCst), 0);
    }

    #[tokio::test(start_paused = true)]
    async fn healthy_session_resets_backoff_to_fast_reconnect() {
        let opened = Arc::new(AtomicUsize::new(0));
        let connect = || {
            let opened = opened.clone();
            async move {
                let nth = opened.fetch_add(1, Ordering::SeqCst);
                if nth == 0 {
                    // Stay connected past the 15s healthy threshold so the next wait is 2s.
                    tokio::time::sleep(Duration::from_secs(16)).await;
                }
                Ok(())
            }
        };
        // t=0..16s (call 0) + 2s fast reconnect -> call 1 at 18s -> +10s -> call 2 at 28s.
        let window = Duration::from_secs(20);
        assert!(tokio::time::timeout(window, keep_connected(0, connect)).await.is_err());
        assert_eq!(opened.load(Ordering::SeqCst), 2, "healthy disconnect reconnects after 2s, rapid drops step to 10s");
    }

    type Frame = std::result::Result<Message, String>;

    #[tokio::test(start_paused = true)]
    async fn a_silent_socket_is_given_up_only_after_a_whole_ping_cycle() {
        let start = tokio::time::Instant::now();
        let mut silent = futures_util::stream::pending::<Frame>();
        assert!(next_frame(&mut silent, start).await.is_err());
        assert!(start.elapsed() >= SILENT_AFTER && SILENT_AFTER > PING_EVERY);
    }

    #[tokio::test(start_paused = true)]
    async fn a_frame_waiting_after_a_long_stall_is_still_read() {
        let start = tokio::time::Instant::now();
        tokio::time::advance(SILENT_AFTER * 2).await;
        let mut read = futures_util::stream::iter(vec![Frame::Ok(Message::text("hi")), Frame::Ok(Message::Close(None))]);
        assert!(next_frame(&mut read, start).await.is_ok());
        assert!(next_frame(&mut read, start).await.is_err(), "a close ends it");
        assert!(next_frame(&mut read, start).await.is_err(), "so does the end of the stream");
    }
}

#[cfg(test)]
mod claim_dedupe_tests {
    use super::*;

    // Each test drives its own map, so the clocks below stay independent and
    // channel ids need only be distinct within one test.

    #[test]
    fn second_emit_within_window_is_dropped_then_window_reopens() {
        let mut map = HashMap::new();
        let t0 = Instant::now();
        assert!(claim_emit_is_first_in(&mut map, "chest", t0));
        assert!(!claim_emit_is_first_in(
            &mut map,
            "chest",
            t0 + Duration::from_secs(1)
        ));
        assert!(!claim_emit_is_first_in(
            &mut map,
            "chest",
            t0 + CLAIM_EMIT_DEDUPE_WINDOW - Duration::from_millis(1)
        ));
        assert!(claim_emit_is_first_in(
            &mut map,
            "chest",
            t0 + CLAIM_EMIT_DEDUPE_WINDOW
        ));
    }

    #[test]
    fn channels_do_not_share_a_marker() {
        let mut map = HashMap::new();
        let t0 = Instant::now();
        assert!(claim_emit_is_first_in(&mut map, "first", t0));
        assert!(claim_emit_is_first_in(
            &mut map,
            "second",
            t0 + Duration::from_secs(1)
        ));
        assert!(!claim_emit_is_first_in(
            &mut map,
            "first",
            t0 + Duration::from_secs(2)
        ));
    }
}
