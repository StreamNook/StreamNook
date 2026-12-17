//! The viewer's own Twitch push feed for Legendary Emotes: one Hermes socket
//! for the primary account carrying `user-emote-chest-events` (what an Emote
//! Chest open gave), `user-drop-events` (an Emote Chest granted) and
//! `user-emote-entitlements-v1` (emotes the account just gained).
//!
//! A second subscriber on purpose: the shared pubsub socket
//! (`channel_points_websocket_service`) runs on the drops token and is rebuilt
//! for every watched channel, while these topics need the twitch.tv web
//! session that also sends the open mutation.
//!
//! The socket is up only while it is wanted: an Emote Chest open in flight, or
//! the viewer can see the Emote Collection entry, has a Twitch chat joined and
//! has StreamNook on screen. It stays 30 s after that stops being true. A
//! refused sign-in or subscription, or a 4110 close, keeps it down until the
//! web session or the account changes. No frame for 30 s reconnects; inside an
//! open the retries come at 250 ms, 500 ms, 1 s and then every 2 s, otherwise
//! after 2 to 60 s with jitter.

use std::collections::HashSet;
use std::hash::{Hash, Hasher};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::OnceLock;
use std::time::Duration;

use futures_util::{SinkExt, StreamExt};
use serde_json::Value;
use tokio::sync::{broadcast, watch};
use tokio::time::{sleep_until, timeout, Instant};
use tokio_tungstenite::{connect_async, tungstenite::Message};

use crate::services::auth_proxy::TWITCH_WEB_CLIENT_ID;
use crate::services::legendary_chests::LegendaryStatus;
use crate::services::legendary_emotes::Tier;

const HERMES_URL: &str = "wss://hermes.twitch.tv/v1?clientId=";
const HANDSHAKE: Duration = Duration::from_secs(10);
const LIVENESS: Duration = Duration::from_secs(30);
const LINGER: Duration = Duration::from_secs(30);
const HEALTHY_FOR: Duration = Duration::from_secs(120);
const OPEN_RETRY: [Duration; 3] = [
    Duration::from_millis(250),
    Duration::from_millis(500),
    Duration::from_secs(1),
];
const OPEN_RETRY_AFTER: Duration = Duration::from_secs(2);
const BACKOFF_MIN_MS: u64 = 2_000;
const BACKOFF_MAX_MS: u64 = 60_000;
const PUSH_BUFFER: usize = 64;
const CLOSE_FINAL: u16 = 4110;

/// The three topics, each subscribed under its own id.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
pub(crate) enum Topic {
    ChestEvents,
    DropEvents,
    Entitlements,
}

impl Topic {
    pub(crate) const ALL: [Topic; 3] = [Topic::ChestEvents, Topic::DropEvents, Topic::Entitlements];

    fn prefix(self) -> &'static str {
        match self {
            Topic::ChestEvents => "user-emote-chest-events",
            Topic::DropEvents => "user-drop-events",
            Topic::Entitlements => "user-emote-entitlements-v1",
        }
    }

    fn sub_id(self) -> &'static str {
        match self {
            Topic::ChestEvents => "sn-chest",
            Topic::DropEvents => "sn-drop",
            Topic::Entitlements => "sn-entitle",
        }
    }

    fn from_sub_id(id: &str) -> Option<Topic> {
        Topic::ALL.into_iter().find(|t| t.sub_id() == id)
    }

    pub(crate) fn topic(self, user_id: &str) -> String {
        format!("{}.{}", self.prefix(), user_id)
    }
}

/// What a push said, for the open machine and the season reads.
#[derive(Clone, Debug, PartialEq)]
pub enum ChestPush {
    /// Emote Chests were granted (`chest-granted`); only a reason to read.
    Granted { chest_type: String, count: u32 },
    /// An open's results (`OPEN`), matched by `open.id` against the txnID.
    Opened(OpenPush),
    /// Legendary emotes the account was just given (`GRANT`).
    Entitled(Vec<EntitledEmote>),
}

#[derive(Clone, Debug, Default, PartialEq)]
pub struct OpenPush {
    pub id: String,
    pub results: Vec<PushPull>,
    pub duplicates_opened: u32,
    pub dupes_per_bonus: u32,
    pub bonus_chests_opened: u32,
    /// Duplicates so far toward the next bonus Emote Chest.
    pub crafting_progress: u32,
    /// The share token; Twitch sends one only for a shareable open.
    pub token_id: Option<String>,
}

#[derive(Clone, Debug, PartialEq)]
pub struct PushPull {
    pub emote_id: String,
    pub token: String,
    pub tier: Tier,
}

#[derive(Clone, Debug, PartialEq)]
pub struct EntitledEmote {
    pub id: String,
    pub token: String,
    pub asset_type: String,
    pub set_id: String,
}

impl EntitledEmote {
    pub fn animated(&self) -> bool {
        self.asset_type.eq_ignore_ascii_case("ANIMATED")
    }
}

fn pushes() -> &'static broadcast::Sender<ChestPush> {
    static TX: OnceLock<broadcast::Sender<ChestPush>> = OnceLock::new();
    TX.get_or_init(|| broadcast::channel(PUSH_BUFFER).0)
}

fn chats() -> &'static watch::Sender<usize> {
    static TX: OnceLock<watch::Sender<usize>> = OnceLock::new();
    TX.get_or_init(|| watch::channel(0).0)
}

fn account_moves() -> &'static watch::Sender<u64> {
    static TX: OnceLock<watch::Sender<u64>> = OnceLock::new();
    TX.get_or_init(|| watch::channel(0).0)
}

fn ready() -> &'static watch::Sender<bool> {
    static TX: OnceLock<watch::Sender<bool>> = OnceLock::new();
    TX.get_or_init(|| watch::channel(false).0)
}

static STARTED: AtomicBool = AtomicBool::new(false);

/// Starts the socket's run loop and the open machine's listeners, once.
pub fn start(app: &crate::rt::AppHandle) {
    if STARTED.swap(true, Ordering::SeqCst) {
        return;
    }
    crate::services::legendary_chests::start(app);
    tauri::async_runtime::spawn(run());
}

/// True once the chest topic is acknowledged on a live socket, waiting at most
/// `wait`.
pub async fn ensure_ready(wait: Duration) -> bool {
    let mut rx = ready().subscribe();
    timeout(wait, rx.wait_for(|up| *up))
        .await
        .is_ok_and(|r| r.is_ok())
}

pub fn subscribe_pushes() -> broadcast::Receiver<ChestPush> {
    pushes().subscribe()
}

/// How many Twitch chats a window holds now (the IRC claim points call it).
pub fn note_twitch_chats(count: usize) {
    chats().send_if_modified(|current| std::mem::replace(current, count) != count);
}

/// The signed-in account changed: the socket closes and reconnects as the new one.
pub fn on_account_moved() {
    ready().send_replace(false);
    account_moves().send_modify(|moves| *moves = moves.wrapping_add(1));
}

fn number(v: &Value, key: &str) -> u32 {
    v.get(key)
        .and_then(|n| {
            n.as_u64()
                .or_else(|| n.as_str().and_then(|s| s.trim().parse().ok()))
        })
        .map(|n| n.min(u64::from(u32::MAX)) as u32)
        .unwrap_or(0)
}

fn text(v: &Value, key: &str) -> Option<String> {
    v.get(key)
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string)
}

/// A notification's inner `pubsub` string as a push for `user_id`, if it is
/// one this feed knows. Unknown fields are ignored; absent counts are 0.
pub(crate) fn parse_push(message: &str, user_id: &str) -> Option<ChestPush> {
    let v: Value = serde_json::from_str(message).ok()?;
    match v.get("type").and_then(Value::as_str) {
        Some("chest-granted") => {
            let body = v.get("data").filter(|d| d.is_object()).unwrap_or(&v);
            Some(ChestPush::Granted {
                chest_type: text(body, "chest_type").unwrap_or_default(),
                count: number(body, "chests_granted"),
            })
        }
        Some("OPEN") => parse_open(v.get("open")?).map(ChestPush::Opened),
        _ if v.get("action").and_then(Value::as_str) == Some("GRANT") => parse_grant(&v, user_id),
        _ => None,
    }
}

fn parse_open(open: &Value) -> Option<OpenPush> {
    let id = text(open, "id")?;
    let results = open
        .get("results")
        .and_then(Value::as_array)
        .map(|rows| rows.iter().filter_map(parse_pull).collect())
        .unwrap_or_default();
    Some(OpenPush {
        id,
        results,
        duplicates_opened: number(open, "duplicates_opened"),
        dupes_per_bonus: number(open, "dupes_per_bonus"),
        bonus_chests_opened: number(open, "bonus_chests_opened"),
        crafting_progress: number(open, "crafting_progress"),
        token_id: text(open, "token_id"),
    })
}

fn parse_pull(row: &Value) -> Option<PushPull> {
    let emote_id = text(row, "emote_id")?;
    let token = text(row, "token").unwrap_or_default();
    let tier = row
        .get("tier")
        .and_then(Value::as_str)
        .and_then(Tier::from_tag)
        .or_else(|| Tier::from_suffix(&token).map(|(_, tier)| tier))
        .or_else(|| crate::services::legendary_emotes::lookup(&emote_id).map(|m| m.tier))?;
    Some(PushPull {
        emote_id,
        token,
        tier,
    })
}

fn parse_grant(v: &Value, user_id: &str) -> Option<ChestPush> {
    if text(v, "userId").is_some_and(|owner| owner != user_id) {
        return None;
    }
    let rows: Vec<EntitledEmote> = v
        .get("emoteSets")
        .and_then(Value::as_array)?
        .iter()
        .flat_map(|set| {
            let set_id = text(set, "id").unwrap_or_default();
            let set_asset = text(set, "assetType").unwrap_or_default();
            set.get("emotes")
                .and_then(Value::as_array)
                .into_iter()
                .flatten()
                .filter_map(move |e| {
                    let id = text(e, "id")?;
                    let legendary = match e.get("type").and_then(Value::as_str) {
                        Some(kind) => kind == "COLLECTIONS",
                        None => crate::services::legendary_emotes::lookup(&id).is_some(),
                    };
                    legendary.then(|| EntitledEmote {
                        token: text(e, "token").unwrap_or_default(),
                        asset_type: text(e, "assetType").unwrap_or_else(|| set_asset.clone()),
                        set_id: text(e, "setID").unwrap_or_else(|| set_id.clone()),
                        id,
                    })
                })
        })
        .collect();
    (!rows.is_empty()).then_some(ChestPush::Entitled(rows))
}

/// One Hermes frame, by what the session does with it.
#[derive(Debug, PartialEq)]
pub(crate) enum Frame {
    Welcome,
    Keepalive,
    Authenticated,
    AuthRefused(String),
    Subscribed(Option<Topic>),
    SubscribeRefused(String),
    Notification(String),
    Reconnect,
    Other,
}

fn refusal_code(response: &Value) -> String {
    response["errorCode"]
        .as_str()
        .or_else(|| response["error"].as_str())
        .unwrap_or("unknown")
        .to_string()
}

pub(crate) fn read_frame(text: &str) -> Frame {
    let Ok(v) = serde_json::from_str::<Value>(text) else {
        return Frame::Other;
    };
    match v["type"].as_str().unwrap_or_default() {
        "welcome" => Frame::Welcome,
        "keepalive" => Frame::Keepalive,
        "authenticateResponse" => {
            let response = &v["authenticateResponse"];
            if response["result"].as_str() == Some("ok") {
                Frame::Authenticated
            } else {
                Frame::AuthRefused(refusal_code(response))
            }
        }
        "subscribeResponse" => {
            let response = &v["subscribeResponse"];
            if response["result"].as_str() == Some("ok") {
                Frame::Subscribed(
                    response["subscription"]["id"]
                        .as_str()
                        .and_then(Topic::from_sub_id),
                )
            } else {
                Frame::SubscribeRefused(refusal_code(response))
            }
        }
        "notification" => v["notification"]["pubsub"]
            .as_str()
            .map(|inner| Frame::Notification(inner.to_string()))
            .unwrap_or(Frame::Other),
        "reconnect" => Frame::Reconnect,
        _ => Frame::Other,
    }
}

/// What the socket's wanted state reads.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub(crate) struct Inputs {
    pub chats: usize,
    pub shown: bool,
    pub can_show_entry: bool,
    pub opening: bool,
}

impl Inputs {
    fn wanted(&self) -> bool {
        self.opening || (self.can_show_entry && self.shown && self.chats > 0)
    }
}

/// The wanted state with its 30 s linger after the inputs stop wanting it.
#[derive(Debug, Default)]
pub(crate) struct Linger {
    was_wanted: bool,
    since: Option<Instant>,
}

impl Linger {
    /// Whether the socket is wanted at `now`, and when to look again while
    /// only the linger holds it up.
    pub(crate) fn wanted(&mut self, inputs: &Inputs, now: Instant) -> (bool, Option<Instant>) {
        if inputs.wanted() {
            self.was_wanted = true;
            self.since = None;
            return (true, None);
        }
        if self.was_wanted && self.since.is_none() {
            self.since = Some(now);
        }
        match self.since.map(|since| since + LINGER) {
            Some(until) if now < until => (true, Some(until)),
            _ => {
                self.was_wanted = false;
                self.since = None;
                (false, None)
            }
        }
    }
}

/// How long to wait before reconnecting after `failures` failed sessions in a row.
pub(crate) fn retry_delay(opening: bool, failures: u32, jitter: u64) -> Duration {
    if opening {
        return OPEN_RETRY
            .get(failures as usize)
            .copied()
            .unwrap_or(OPEN_RETRY_AFTER);
    }
    let base = BACKOFF_MIN_MS
        .saturating_mul(1 << failures.min(5))
        .min(BACKOFF_MAX_MS);
    let half = base / 2;
    Duration::from_millis((half + jitter % (half + 1)).max(BACKOFF_MIN_MS))
}

/// Who a session signs in as; a refusal holds until any part of it changes.
#[derive(Clone, Debug, PartialEq, Eq)]
pub(crate) struct Identity {
    pub user_id: String,
    pub generation: u64,
    pub session: u64,
}

impl Identity {
    pub(crate) fn of(user_id: &str, generation: u64, token: &str) -> Self {
        let mut hasher = std::collections::hash_map::DefaultHasher::new();
        token.hash(&mut hasher);
        Identity {
            user_id: user_id.to_string(),
            generation,
            session: hasher.finish(),
        }
    }
}

struct Watches {
    chats: watch::Receiver<usize>,
    shown: watch::Receiver<bool>,
    status: watch::Receiver<LegendaryStatus>,
    opening: watch::Receiver<bool>,
    account: watch::Receiver<u64>,
}

async fn wake<T>(rx: &mut watch::Receiver<T>) {
    if rx.changed().await.is_err() {
        std::future::pending::<()>().await;
    }
}

async fn until(at: Option<Instant>) {
    match at {
        Some(at) => sleep_until(at).await,
        None => std::future::pending::<()>().await,
    }
}

impl Watches {
    fn new() -> Self {
        Watches {
            chats: chats().subscribe(),
            shown: crate::services::window_visibility::subscribe_shown(),
            status: crate::services::legendary_season::subscribe_status(),
            opening: crate::services::legendary_chests::subscribe_opening(),
            account: account_moves().subscribe(),
        }
    }

    fn inputs(&mut self) -> Inputs {
        let _ = self.account.borrow_and_update();
        Inputs {
            chats: *self.chats.borrow_and_update(),
            shown: *self.shown.borrow_and_update(),
            can_show_entry: self.status.borrow_and_update().can_show_entry,
            opening: *self.opening.borrow_and_update(),
        }
    }

    async fn changed(&mut self) {
        tokio::select! {
            _ = wake(&mut self.chats) => {}
            _ = wake(&mut self.shown) => {}
            _ = wake(&mut self.status) => {}
            _ = wake(&mut self.opening) => {}
            _ = wake(&mut self.account) => {}
        }
    }

    async fn changed_or(&mut self, at: Option<Instant>) {
        tokio::select! {
            _ = self.changed() => {}
            _ = until(at) => {}
        }
    }
}

enum End {
    Unwanted,
    AccountMoved,
    Refused(String),
    Dropped(String),
}

async fn run() {
    let mut watches = Watches::new();
    let mut linger = Linger::default();
    let mut refused: Option<Identity> = None;
    let mut failures: u32 = 0;
    loop {
        let inputs = watches.inputs();
        let (wanted, recheck) = linger.wanted(&inputs, Instant::now());
        if !wanted {
            failures = 0;
            watches.changed().await;
            continue;
        }
        let Some(account) = crate::services::legendary_season::current_account() else {
            watches.changed_or(recheck).await;
            continue;
        };
        let Some(token) = crate::services::twitch_web_gql::app_web_session().await else {
            watches.changed_or(recheck).await;
            continue;
        };
        let identity = Identity::of(&account.user_id, account.generation, &token);
        if refused.as_ref() == Some(&identity) {
            watches.changed_or(recheck).await;
            continue;
        }
        refused = None;
        let started = Instant::now();
        let end = session(&identity.user_id, &token, &mut watches, &mut linger).await;
        ready().send_replace(false);
        match end {
            End::Unwanted | End::AccountMoved => failures = 0,
            End::Refused(why) => {
                log::warn!("[Hermes] {why}; staying down until the Twitch sign-in changes");
                refused = Some(identity);
                failures = 0;
            }
            End::Dropped(why) => {
                if started.elapsed() >= HEALTHY_FOR {
                    failures = 0;
                }
                log::debug!("[Hermes] socket ended: {why}");
                if back_off(&mut watches, failures).await {
                    failures = 0;
                } else {
                    failures = failures.saturating_add(1);
                }
            }
        }
    }
}

/// Waits out the retry delay. True when an open started meanwhile, which
/// retries at once on the open's short steps.
async fn back_off(watches: &mut Watches, failures: u32) -> bool {
    let opening = watches.inputs().opening;
    let at = Instant::now() + retry_delay(opening, failures, rand::random::<u64>());
    loop {
        tokio::select! {
            _ = sleep_until(at) => return false,
            _ = watches.changed() => {
                if !opening && watches.inputs().opening {
                    return true;
                }
            }
        }
    }
}

fn frame(kind: &str, id: &str, body: Value) -> Message {
    let mut frame = serde_json::json!({ "type": kind, "id": id });
    frame[kind] = body;
    Message::text(frame.to_string())
}

fn log_first(push: &ChestPush) {
    static SEEN: [AtomicBool; 3] = [
        AtomicBool::new(false),
        AtomicBool::new(false),
        AtomicBool::new(false),
    ];
    let (slot, line) = match push {
        ChestPush::Granted { chest_type, count } => (
            0,
            format!("chest-granted chest_type={chest_type} chests_granted={count}"),
        ),
        ChestPush::Opened(open) => {
            let pulls: Vec<String> = open
                .results
                .iter()
                .map(|p| format!("{}:{:?}", p.emote_id, p.tier))
                .collect();
            (
                1,
                format!(
                    "OPEN id={} results=[{}] duplicates_opened={} dupes_per_bonus={} bonus_chests_opened={} crafting_progress={} token_id={}",
                    open.id,
                    pulls.join(", "),
                    open.duplicates_opened,
                    open.dupes_per_bonus,
                    open.bonus_chests_opened,
                    open.crafting_progress,
                    if open.token_id.is_some() { "present" } else { "absent" },
                ),
            )
        }
        ChestPush::Entitled(rows) => {
            let rows: Vec<String> = rows
                .iter()
                .map(|r| format!("{} {} set {}", r.id, r.asset_type, r.set_id))
                .collect();
            (2, format!("GRANT emotes=[{}]", rows.join(", ")))
        }
    };
    if !SEEN[slot].swap(true, Ordering::Relaxed) {
        log::info!("[Hermes] first {line}");
    }
}

async fn session(user_id: &str, token: &str, watches: &mut Watches, linger: &mut Linger) -> End {
    let url = format!("{HERMES_URL}{TWITCH_WEB_CLIENT_ID}");
    let ws = match timeout(HANDSHAKE, connect_async(url.as_str())).await {
        Ok(Ok((ws, _))) => ws,
        Ok(Err(e)) => return End::Dropped(e.to_string()),
        Err(_) => return End::Dropped("connect timed out".into()),
    };
    let (mut write, mut read) = ws.split();
    let moves = *watches.account.borrow();
    let mut pending: HashSet<Topic> = HashSet::new();
    let mut deadline = Instant::now() + HANDSHAKE;
    let mut recheck = linger.wanted(&watches.inputs(), Instant::now()).1;
    loop {
        tokio::select! {
            incoming = read.next() => {
                deadline = Instant::now() + LIVENESS;
                let text = match incoming {
                    Some(Ok(Message::Text(text))) => text,
                    Some(Ok(Message::Close(close))) => {
                        if close.as_ref().is_some_and(|c| u16::from(c.code) == CLOSE_FINAL) {
                            return End::Refused(format!("Hermes closed the socket with {CLOSE_FINAL}"));
                        }
                        return End::Dropped("closed by server".into());
                    }
                    Some(Ok(_)) => continue,
                    Some(Err(e)) => return End::Dropped(e.to_string()),
                    None => return End::Dropped("closed by server".into()),
                };
                let outgoing = match read_frame(&text) {
                    Frame::Welcome => vec![frame("authenticate", "sn-auth", serde_json::json!({ "token": token }))],
                    Frame::Authenticated => {
                        pending = Topic::ALL.into_iter().collect();
                        Topic::ALL
                            .into_iter()
                            .map(|t| {
                                frame(
                                    "subscribe",
                                    t.sub_id(),
                                    serde_json::json!({ "id": t.sub_id(), "type": "pubsub", "pubsub": { "topic": t.topic(user_id) } }),
                                )
                            })
                            .collect()
                    }
                    Frame::AuthRefused(code) => return End::Refused(format!("Hermes refused the sign-in ({code})")),
                    Frame::SubscribeRefused(code) => return End::Refused(format!("Hermes refused a subscription ({code})")),
                    Frame::Subscribed(Some(topic)) => {
                        pending.remove(&topic);
                        if topic == Topic::ChestEvents {
                            ready().send_replace(true);
                            crate::services::legendary_season::note_push_resubscribed();
                        }
                        Vec::new()
                    }
                    Frame::Notification(inner) => {
                        if let Some(push) = parse_push(&inner, user_id) {
                            log_first(&push);
                            let _ = pushes().send(push);
                        }
                        Vec::new()
                    }
                    Frame::Reconnect => return End::Dropped("Hermes asked to reconnect".into()),
                    Frame::Subscribed(None) | Frame::Keepalive | Frame::Other => Vec::new(),
                };
                for message in outgoing {
                    if let Err(e) = write.send(message).await {
                        return End::Dropped(e.to_string());
                    }
                }
            }
            _ = sleep_until(deadline) => {
                let quiet = if pending.is_empty() { "no frame for 30 s" } else { "no answer to the subscriptions" };
                return End::Dropped(quiet.into());
            }
            _ = watches.changed() => {
                if *watches.account.borrow() != moves {
                    let _ = write.close().await;
                    return End::AccountMoved;
                }
                let (wanted, at) = linger.wanted(&watches.inputs(), Instant::now());
                recheck = at;
                if !wanted {
                    let _ = write.close().await;
                    return End::Unwanted;
                }
            }
            _ = until(recheck) => {
                let (wanted, at) = linger.wanted(&watches.inputs(), Instant::now());
                recheck = at;
                if !wanted {
                    let _ = write.close().await;
                    return End::Unwanted;
                }
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const USER: &str = "123456";
    const WHOA_RARE: &str = "emotesv2_7d9b976f733e41fab643a746f48b5b90";
    const OPEN_CAPTURE: &str = r#"{"type":"OPEN","open":{"results":[{"emote_id":"emotesv2_7d9b976f733e41fab643a746f48b5b90","token":"WhoaFaceRare","tier":"CHEST_TIER_3"}],"crafting_progress":6,"dupes_per_bonus":10,"id":"917919ce-..."}}"#;
    const GRANT_CAPTURE: &str = r#"{"userId":"123456","action":"GRANT","emoteSets":[{"id":"139075904","emotes":[{"id":"emotesv2_7d9b976f733e41fab643a746f48b5b90","token":"WhoaFaceRare","assetType":"STATIC","setID":"139075904","type":"COLLECTIONS"}],"assetType":"STATIC"}]}"#;

    #[test]
    fn a_grant_reads_with_its_fields_under_data_or_at_the_top() {
        let under_data =
            r#"{"type":"chest-granted","data":{"chest_type":"PAID","chests_granted":1}}"#;
        assert_eq!(
            parse_push(under_data, USER),
            Some(ChestPush::Granted {
                chest_type: "PAID".into(),
                count: 1
            })
        );
        let top_level = r#"{"type":"chest-granted","chest_type":"FREE","chests_granted":"2"}"#;
        assert_eq!(
            parse_push(top_level, USER),
            Some(ChestPush::Granted {
                chest_type: "FREE".into(),
                count: 2
            })
        );
    }

    #[test]
    fn the_real_open_capture_reads_with_absent_counts_at_zero() {
        let Some(ChestPush::Opened(open)) = parse_push(OPEN_CAPTURE, USER) else {
            panic!("an OPEN push");
        };
        assert_eq!(open.id, "917919ce-...");
        assert_eq!(
            open.results,
            vec![PushPull {
                emote_id: WHOA_RARE.into(),
                token: "WhoaFaceRare".into(),
                tier: Tier::Rare
            }]
        );
        assert_eq!((open.crafting_progress, open.dupes_per_bonus), (6, 10));
        assert_eq!((open.duplicates_opened, open.bonus_chests_opened), (0, 0));
        assert_eq!(open.token_id, None);
    }

    #[test]
    fn an_open_with_every_field_keeps_them_and_ignores_unknown_ones() {
        let full = r#"{"type":"OPEN","open":{"id":"t1","results":[{"emote_id":"e1","token":"KappaDivine","tier":"CHEST_TIER_5","extra":1},{"emote_id":"e2","token":"LULEpic"}],"duplicates_opened":2,"dupes_per_bonus":10,"bonus_chests_opened":1,"crafting_progress":3,"token_id":"share-1","new_field":true}}"#;
        let Some(ChestPush::Opened(open)) = parse_push(full, USER) else {
            panic!("an OPEN push");
        };
        assert_eq!(open.results[0].tier, Tier::Divine);
        assert_eq!(
            open.results[1].tier,
            Tier::Epic,
            "no tier field: the token's ending"
        );
        assert_eq!(
            (
                open.duplicates_opened,
                open.bonus_chests_opened,
                open.crafting_progress
            ),
            (2, 1, 3)
        );
        assert_eq!(open.token_id.as_deref(), Some("share-1"));
    }

    #[test]
    fn the_entitlement_grant_gives_its_legendary_rows_only_for_this_account() {
        assert_eq!(
            parse_push(GRANT_CAPTURE, USER),
            Some(ChestPush::Entitled(vec![EntitledEmote {
                id: WHOA_RARE.into(),
                token: "WhoaFaceRare".into(),
                asset_type: "STATIC".into(),
                set_id: "139075904".into(),
            }]))
        );
        assert_eq!(
            parse_push(GRANT_CAPTURE, "999"),
            None,
            "another account's grant"
        );
        let sub_emote = GRANT_CAPTURE.replace("COLLECTIONS", "SUBSCRIPTIONS");
        assert_eq!(parse_push(&sub_emote, USER), None, "not a legendary emote");
        let animated = r#"{"action":"GRANT","emoteSets":[{"id":"7","assetType":"ANIMATED","emotes":[{"id":"emotesv2_x","token":"KappaDivine","type":"COLLECTIONS"}]}]}"#;
        let Some(ChestPush::Entitled(rows)) = parse_push(animated, USER) else {
            panic!("a grant");
        };
        assert!(
            rows[0].animated(),
            "the set's asset type when the emote has none"
        );
        assert_eq!(rows[0].set_id, "7");
    }

    #[test]
    fn frames_read_by_what_the_session_does_with_them() {
        assert_eq!(
            read_frame(r#"{"welcome":{"keepaliveSec":15},"id":"x","type":"welcome"}"#),
            Frame::Welcome
        );
        assert_eq!(
            read_frame(r#"{"id":"x","type":"keepalive"}"#),
            Frame::Keepalive
        );
        assert_eq!(
            read_frame(
                r#"{"authenticateResponse":{"result":"ok"},"parentId":"sn-auth","type":"authenticateResponse"}"#
            ),
            Frame::Authenticated
        );
        assert_eq!(
            read_frame(
                r#"{"authenticateResponse":{"result":"error","error":"bad token","errorCode":"AUTH002"},"type":"authenticateResponse"}"#
            ),
            Frame::AuthRefused("AUTH002".into())
        );
        assert_eq!(
            read_frame(
                r#"{"subscribeResponse":{"subscription":{"id":"sn-chest"},"result":"ok"},"type":"subscribeResponse"}"#
            ),
            Frame::Subscribed(Some(Topic::ChestEvents))
        );
        assert_eq!(
            read_frame(
                r#"{"subscribeResponse":{"subscription":{"id":"sn-drop"},"result":"error","error":"unauthorized","errorCode":"SUB007"},"type":"subscribeResponse"}"#
            ),
            Frame::SubscribeRefused("SUB007".into())
        );
        let note = serde_json::json!({
            "type": "notification",
            "notification": { "subscription": { "id": "sn-chest" }, "type": "pubsub", "pubsub": OPEN_CAPTURE },
        })
        .to_string();
        let Frame::Notification(inner) = read_frame(&note) else {
            panic!("a notification");
        };
        assert!(
            matches!(parse_push(&inner, USER), Some(ChestPush::Opened(_))),
            "the pubsub string parses a second time"
        );
        assert_eq!(
            read_frame(r#"{"type":"reconnect","reconnect":{"url":"wss://x"}}"#),
            Frame::Reconnect
        );
        assert_eq!(read_frame("not json"), Frame::Other);
    }

    #[test]
    fn topics_name_the_account() {
        let topics: Vec<String> = Topic::ALL.iter().map(|t| t.topic(USER)).collect();
        assert_eq!(
            topics,
            [
                "user-emote-chest-events.123456",
                "user-drop-events.123456",
                "user-emote-entitlements-v1.123456"
            ]
        );
    }

    fn chat_open() -> Inputs {
        Inputs {
            chats: 1,
            shown: true,
            can_show_entry: true,
            opening: false,
        }
    }

    #[tokio::test(start_paused = true)]
    async fn leaving_the_last_chat_closes_the_socket_after_the_linger() {
        let mut linger = Linger::default();
        assert_eq!(linger.wanted(&chat_open(), Instant::now()), (true, None));
        let left = Inputs {
            chats: 0,
            ..chat_open()
        };
        let (wanted, at) = linger.wanted(&left, Instant::now());
        assert!(wanted);
        assert_eq!(at, Some(Instant::now() + LINGER));
        tokio::time::advance(Duration::from_secs(29)).await;
        assert!(linger.wanted(&left, Instant::now()).0, "still lingering");
        tokio::time::advance(Duration::from_secs(1)).await;
        assert_eq!(linger.wanted(&left, Instant::now()), (false, None));
        assert!(
            linger.wanted(&chat_open(), Instant::now()).0,
            "a chat joined again opens it"
        );
    }

    #[tokio::test(start_paused = true)]
    async fn the_tray_a_hidden_main_and_a_backgrounded_phone_close_it_after_the_linger() {
        let mut linger = Linger::default();
        assert!(linger.wanted(&chat_open(), Instant::now()).0);
        let away = Inputs {
            shown: false,
            ..chat_open()
        };
        assert!(linger.wanted(&away, Instant::now()).0);
        tokio::time::advance(LINGER).await;
        assert!(
            !linger.wanted(&away, Instant::now()).0,
            "a chat still joined does not keep it up"
        );
    }

    #[tokio::test(start_paused = true)]
    async fn an_open_in_flight_keeps_it_up_whatever_else_says() {
        let mut linger = Linger::default();
        let opening = Inputs {
            chats: 0,
            shown: false,
            can_show_entry: false,
            opening: true,
        };
        assert_eq!(linger.wanted(&opening, Instant::now()), (true, None));
        tokio::time::advance(Duration::from_secs(600)).await;
        assert_eq!(linger.wanted(&opening, Instant::now()), (true, None));
        assert!(
            !Linger::default()
                .wanted(&Inputs::default(), Instant::now())
                .0,
            "nothing wanted it"
        );
        let entry_hidden = Inputs {
            can_show_entry: false,
            ..chat_open()
        };
        assert!(
            !Linger::default().wanted(&entry_hidden, Instant::now()).0,
            "no entry, no socket"
        );
    }

    #[test]
    fn retries_inside_an_open_step_up_to_every_two_seconds() {
        let steps: Vec<u128> = (0..6)
            .map(|f| retry_delay(true, f, 0).as_millis())
            .collect();
        assert_eq!(steps, [250, 500, 1000, 2000, 2000, 2000]);
    }

    #[test]
    fn other_retries_back_off_from_two_to_sixty_seconds_with_jitter() {
        for failures in 0..12 {
            for jitter in [0, 7_777, u64::MAX] {
                let ms = retry_delay(false, failures, jitter).as_millis();
                assert!((2_000..=60_000).contains(&ms), "{failures} {jitter}: {ms}");
            }
        }
        assert_eq!(retry_delay(false, 0, 0).as_millis(), 2_000);
        assert!(retry_delay(false, 10, u64::MAX).as_millis() >= 30_000);
    }

    #[test]
    fn a_refusal_holds_only_for_the_same_sign_in() {
        let refused = Identity::of(USER, 3, "session-a");
        assert_eq!(
            Identity::of(USER, 3, "session-a"),
            refused,
            "same token: stays down"
        );
        assert_ne!(
            Identity::of(USER, 3, "session-b"),
            refused,
            "a new web session tries again"
        );
        assert_ne!(
            Identity::of(USER, 4, "session-a"),
            refused,
            "an account change tries again"
        );
    }
}
