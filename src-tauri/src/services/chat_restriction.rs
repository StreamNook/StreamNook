//! The signed-in chatter's timeout or ban in one Twitch room. IRC carries
//! live moderation and refusals. A self lookup on joining recovers a timeout
//! that began before the client was listening.

use serde::Serialize;
use serde_json::{json, Value};
use std::collections::HashMap;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{LazyLock, Mutex};
use std::time::{Duration, Instant};
use tauri::Emitter;

use crate::services::{
    account_store::AccountStore,
    chat_rules::ChatRules,
    i18n::t,
    providers::key::normalize_channel,
};

#[cfg(any(target_os = "android", test))]
mod ban_probe;

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
pub struct ChatRestriction {
    /// The deadline on the device's clock, for both the composer and send guard.
    pub expires_at_ms: Option<i64>,
    /// No expiry and false means a permanent ban. A timeout without an
    /// expiry stays a timeout until a fresh read or live event resolves it.
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub duration_unknown: bool,
    /// Moderator text visible to this viewer for this timeout, when supplied.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub reason: Option<String>,
    /// Display name, or login, of the issuer Twitch exposes to the affected viewer.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub timed_out_by: Option<String>,
    #[serde(skip)]
    since_ms: i64,
    /// Twitch's original deadline, used to order and recognize repeated reports.
    #[serde(skip)]
    server_expires_at_ms: Option<i64>,
}

impl ChatRestriction {
    fn permanent(&self) -> bool {
        self.expires_at_ms.is_none() && !self.duration_unknown
    }

    fn timeout_from_refusal(&self) -> bool {
        self.server_expires_at_ms.is_none() && (self.duration_unknown || self.expires_at_ms.is_some())
    }

    fn same_timeout(&self, start: i64, end: i64) -> bool {
        // IRC reports the delivery timestamp. The stored moderation record
        // may only have second precision. Compare both ends of the action.
        self.since_ms.abs_diff(start) < 1000
            && self.server_expires_at_ms.is_some_and(|old_end| old_end.abs_diff(end) < 1000)
    }
}

type Key = (String, String); // channel login, viewer id

#[derive(Clone, Copy, PartialEq, Eq)]
enum MainMembership {
    Joined,
    Rejoin(u64),
}

fn key(channel: &str, account_id: &str) -> Key {
    (
        normalize_channel("twitch", channel.trim_start().trim_start_matches('#')),
        account_id.to_string(),
    )
}

#[derive(Default)]
struct Store {
    active: HashMap<Key, ChatRestriction>,
    /// A live event invalidates an older, in-flight status read, including
    /// when the event lifts a restriction we hadn't seen yet.
    checks: HashMap<Key, u64>,
    checked: HashMap<Key, Instant>,
    ban_join_attempts: HashMap<Key, (Instant, u32)>,
    main_membership: HashMap<Key, MainMembership>,
    next: u64,
}

impl Store {
    fn reset_account(&mut self) {
        self.active.clear();
        self.checks.clear();
        self.checked.clear();
        self.ban_join_attempts.clear();
        self.main_membership.clear();
        // Keep next monotonic so a departing account's read cannot complete a new check.
    }

    fn begin(&mut self, key: &Key, force: bool) -> Option<u64> {
        let now = Instant::now();
        self.checked.retain(|_, until| *until > now);
        if self.checks.contains_key(key) || (!force && self.checked.contains_key(key)) {
            return None;
        }
        self.checked.insert(key.clone(), now + Duration::from_secs(5));
        self.next += 1;
        self.checks.insert(key.clone(), self.next);
        Some(self.next)
    }

    fn set(&mut self, key: &Key, value: Option<ChatRestriction>) -> bool {
        self.checks.remove(key);
        if !value.as_ref().is_some_and(ChatRestriction::permanent) {
            self.ban_join_attempts.remove(key);
        }
        match value {
            Some(new) if self.active.get(key) == Some(&new) => false,
            Some(new) => {
                self.main_membership.remove(key);
                self.active.insert(key.clone(), new);
                true
            }
            None => {
                let Some(previous) = self.active.remove(key) else { return false };
                if cfg!(any(target_os = "android", test)) && previous.permanent()
                    && self.main_membership.remove(key) != Some(MainMembership::Joined)
                {
                    self.next += 1;
                    self.main_membership.insert(key.clone(), MainMembership::Rejoin(self.next));
                }
                true
            }
        }
    }

    #[cfg(any(target_os = "android", test))]
    fn joined_main_room(&mut self, key: &Key) {
        if self.active.get(key).is_some_and(ChatRestriction::permanent) {
            self.main_membership.insert(key.clone(), MainMembership::Joined);
        } else {
            self.main_membership.remove(key);
        }
    }

    #[cfg(any(target_os = "android", test))]
    fn take_rejoin(&mut self, key: &Key, ticket: u64) -> bool {
        if self.main_membership.get(key) != Some(&MainMembership::Rejoin(ticket)) { return false; }
        self.main_membership.remove(key);
        true
    }

    #[cfg(any(target_os = "android", test))]
    fn ban_probe_cooldown(attempts: u32) -> Duration {
        const SCHEDULE_SECS: [u64; 5] = [25, 60, 120, 300, 600];
        let idx = (attempts.saturating_sub(1) as usize).min(SCHEDULE_SECS.len() - 1);
        Duration::from_secs(SCHEDULE_SECS[idx])
    }

    #[cfg(any(target_os = "android", test))]
    fn begin_ban_join(&mut self, key: &Key, check: u64, now: Instant) -> bool {
        if self.checks.get(key) != Some(&check)
            || !self.active.get(key).is_some_and(ChatRestriction::permanent)
        {
            return false;
        }
        let next_attempts = match self.ban_join_attempts.get(key) {
            Some(&(previous, count)) => {
                if now.duration_since(previous) < Self::ban_probe_cooldown(count) {
                    return false;
                }
                count.saturating_add(1)
            }
            None => 1,
        };
        self.ban_join_attempts.insert(key.clone(), (now, next_attempts));
        true
    }

    fn finish(&mut self, key: &Key, check: u64, result: Option<Option<ChatRestriction>>, after_refusal: bool) -> bool {
        if self.checks.get(key) != Some(&check) {
            return false;
        }
        self.checks.remove(key);
        let Some(mut value) = result else { return false };
        // The send already failed. A just-created timeout can take a moment
        // to appear in the status query. A later normal refresh can lift it.
        if after_refusal && value.is_none() {
            return false;
        }
        if let (Some(old), Some(new)) = (self.active.get(key), value.as_mut()) {
            let end = if old.timeout_from_refusal() { new.expires_at_ms } else { new.server_expires_at_ms };
            if end.is_some_and(|end| end <= old.since_ms) {
                return false;
            }
            // HTTP Date only has second precision. Reading the same timeout
            // again must not move the countdown that was already running.
            if new.server_expires_at_ms.is_some() && new.server_expires_at_ms == old.server_expires_at_ms {
                new.expires_at_ms = old.expires_at_ms;
            }
            if new.server_expires_at_ms.is_some_and(|end| old.same_timeout(new.since_ms, end)) {
                new.reason.clone_from(&old.reason);
                new.timed_out_by.clone_from(&old.timed_out_by);
            }
        }
        self.set(key, value)
    }

    fn get(&mut self, key: &Key, now: i64) -> Option<ChatRestriction> {
        let restriction = self.active.get(key)?;
        if restriction.expires_at_ms.is_some_and(|end| end <= now) {
            self.active.remove(key);
            return None;
        }
        Some(restriction.clone())
    }

    fn attach_timeout_details(&mut self, key: &Key, observed_start: i64, observed_end: i64, now: i64, reason: Option<&str>, issuer: Option<&str>) -> bool {
        let Some(lock) = self.active.get_mut(key) else { return false };
        if lock.since_ms != observed_start || lock.server_expires_at_ms != Some(observed_end)
            || !lock.expires_at_ms.is_some_and(|end| end > now)
        {
            return false;
        }
        let new_reason = reason.filter(|_| lock.reason.is_none());
        let new_issuer = issuer.filter(|_| lock.timed_out_by.is_none());
        if let Some(reason) = new_reason { lock.reason = Some(reason.to_owned()); }
        if let Some(issuer) = new_issuer { lock.timed_out_by = Some(issuer.to_owned()); }
        new_reason.is_some() || new_issuer.is_some()
    }
}

static STORE: LazyLock<Mutex<Store>> = LazyLock::new(|| Mutex::new(Store::default()));
static HAS_ACTIVE: AtomicBool = AtomicBool::new(false);

fn with_store<T>(f: impl FnOnce(&mut Store) -> T) -> T {
    let mut state = STORE.lock().unwrap_or_else(|e| e.into_inner());
    let value = f(&mut state);
    HAS_ACTIVE.store(!state.active.is_empty() || !state.checks.is_empty(), Ordering::Relaxed);
    value
}

fn notify(key: &Key) {
    if let Some(app) = crate::services::providers::app_handle() {
        let _ = app.emit(
            "chat-restriction-changed",
            json!({ "channel": key.0, "account_id": key.1 }),
        );
        #[cfg(any(target_os = "android", test))]
        if let Some(MainMembership::Rejoin(ticket)) = with_store(|s| s.main_membership.get(key).copied()) {
            let key = key.clone();
            let generation = crate::services::twitch_service::TwitchService::account_generation();
            tauri::async_runtime::spawn(async move {
                crate::services::irc_service::IrcService::rejoin_after_ban(&key.0, || {
                    let wanted = generation == crate::services::twitch_service::TwitchService::account_generation()
                        && ChatRules::own_identity().is_some_and(|(_, id)| id == key.1)
                        && current_account_id().as_ref() == Some(&key.1);
                    with_store(|s| s.take_rejoin(&key, ticket)) && wanted
                }).await;
                with_store(|s| s.take_rejoin(&key, ticket));
            });
        }
    }
}

fn update(key: &Key, value: Option<ChatRestriction>) {
    if with_store(|s| s.set(key, value)) {
        notify(key);
    }
}

pub fn current_account_id() -> Option<String> {
    AccountStore::primary()
        .map(|a| a.user_id)
        .or_else(|| ChatRules::own_identity().map(|(_, id)| id))
}

pub fn reset_account() {
    with_store(Store::reset_account);
}

/// Leaving the room (or closing the socket) retires a membership check, even
/// if the reader already delivered the reply to its waiting task.
#[cfg(target_os = "android")]
pub(crate) fn cancel_ban_joins(channel: Option<&str>) {
    with_store(|s| {
        s.main_membership.retain(|key, _| channel.is_some_and(|room| room != key.0));
        for (key, restriction) in &s.active {
            if restriction.permanent() && channel.is_none_or(|room| room == key.0) {
                s.ban_join_attempts.remove(key);
                s.checks.remove(key);
                s.checked.remove(key);
            }
        }
    });
}

pub fn active(channel: &str, account_id: &str) -> Option<ChatRestriction> {
    with_store(|s| s.get(&key(channel, account_id), chrono::Utc::now().timestamp_millis()))
}

pub fn refusal(channel: &str, account_id: &str) -> Option<String> {
    active(channel, account_id).map(
        |restriction| match (restriction.duration_unknown, restriction.expires_at_ms) {
            (false, None) => t("rs-chat-restriction-banned"),
            _ => t("rs-chat-restriction-timed-out"),
        },
    )
}

#[tauri::command]
pub fn get_chat_restriction(
    channel: String,
    account_id: Option<String>,
    recheck: Option<bool>,
) -> Option<ChatRestriction> {
    let id = match account_id {
        // The IRC identity or row cache usually knows the sender. The registry
        // also covers primary and linked accounts before IRC has connected.
        Some(id) if ours(&id) || AccountStore::get(&id).is_some() => id,
        Some(_) => return None,
        None => current_account_id()?,
    };
    let room = key(&channel, &id);
    if recheck == Some(true) && !id.is_empty() && crate::services::member_link::is_valid_login(&room.0) {
        refresh(room, Refresh::Composer);
    }
    active(&channel, &id)
}

fn ours(id: &str) -> bool {
    !id.is_empty()
        && (crate::services::chat_row_view::is_own_account(id)
            || ChatRules::own_identity().is_some_and(|(_, own)| own == id))
}

pub fn on_clearchat(channel: &str, target_id: Option<&str>, seconds: Option<u64>, sent_ms: i64, read_at_ms: i64) {
    let Some(id) = target_id.filter(|id| ours(id)) else {
        return;
    };
    let duration_ms = seconds.map(|s| i64::try_from(s).unwrap_or(i64::MAX).saturating_mul(1000));
    let expires_at_ms = duration_ms.map(|d| read_at_ms.saturating_add(d));
    let server_expires_at_ms = duration_ms.map(|d| sent_ms.saturating_add(d));
    let room = key(channel, id);
    if room.0.is_empty() {
        return;
    }
    let changed = with_store(|s| {
        if s.active.get(&room).is_some_and(|r| {
            if r.timeout_from_refusal() {
                // A send refusal is timestamped on this device.
                return expires_at_ms.is_some_and(|end| end <= r.since_ms);
            }
            r.since_ms > sent_ms || (r.since_ms == sent_ms && r.server_expires_at_ms == server_expires_at_ms)
        }) {
            return false;
        }
        s.set(
            &room,
            Some(ChatRestriction {
                expires_at_ms,
                duration_unknown: false,
                since_ms: sent_ms,
                server_expires_at_ms,
                reason: None,
                timed_out_by: None,
            }),
        )
    });
    if changed {
        notify(&room);
        if server_expires_at_ms.is_some() {
            lookup_timeout_details(&room);
        }
    }
}

/// A real Twitch message in the originating room confirms the viewer can
/// post there (an unban elsewhere may have escaped our event subscriptions).
pub fn on_live_message(channel: &str, account_id: &str, timestamp: &str) {
    if !HAS_ACTIVE.load(Ordering::Relaxed) || !ours(account_id) {
        return;
    }
    let Ok(at) = timestamp.parse::<i64>() else { return };
    let key = key(channel, account_id);
    #[cfg(target_os = "android")]
    with_store(|s| {
        if s.active.get(&key).is_some_and(|r| at > r.since_ms) {
            s.joined_main_room(&key);
        }
    });
    lift(&key, at);
}

fn lift(key: &Key, at: i64) {
    let changed = with_store(|state| {
        if state.active.get(key).is_some_and(|r| at <= r.since_ms) {
            return false;
        }
        state.set(key, None)
    });
    if changed {
        notify(key);
    }
}

/// Twitch's NOTICE says "You are timed out for <number> more seconds."
/// A Helix refusal may supply only its code. In that case keep an existing
/// deadline, or keep the timeout pending while asking for the actual expiry.
fn remaining_seconds(message: &str) -> Option<u64> {
    let before = message.split_once(" second")?.0.trim_end();
    before
        .strip_suffix(" more")
        .unwrap_or(before)
        .split_whitespace()
        .last()?
        .parse()
        .ok()
}

pub fn on_refusal(channel: &str, account_id: &str, code: &str, message: &str) {
    if channel.is_empty() || account_id.is_empty() {
        return;
    }
    let key = key(channel, account_id);
    let now = chrono::Utc::now().timestamp_millis();
    match code {
        "msg_banned" | "user_banned" => update(
            &key,
            Some(ChatRestriction {
                expires_at_ms: None,
                duration_unknown: false,
                since_ms: now,
                server_expires_at_ms: None,
                reason: None,
                timed_out_by: None,
            }),
        ),
        "msg_timedout" | "user_timed_out" => {
            let seconds = remaining_seconds(message);
            let changed = with_store(|state| {
                let known = state.get(&key, now).filter(|r| r.expires_at_ms.is_some());
                let exact = seconds
                    .and_then(|s| i64::try_from(s).ok())
                    .map(|s| now.saturating_add(s.saturating_mul(1000)));
                if let Some(known) = known {
                    // A refusal can repeat the same countdown in whole seconds.
                    // Keep its original action identity and any reason we learned.
                    if exact.is_none() || known.expires_at_ms.is_some_and(|end| exact.is_some_and(|t| t.abs_diff(end) <= 1000)) {
                        return state.set(&key, Some(known));
                    }
                }
                state.set(
                    &key,
                    Some(ChatRestriction {
                        expires_at_ms: exact,
                        duration_unknown: exact.is_none(),
                        since_ms: now,
                        server_expires_at_ms: None,
                        reason: None,
                        timed_out_by: None,
                    }),
                )
            });
            if changed {
                notify(&key);
            }
            if changed || seconds.is_none() {
                refresh(key, Refresh::Refusal);
            }
        }
        _ => {}
    }
}

/// Only a clean answer can lift a known ban. A missing field, authorization
/// error or an unrecognized duration leaves the last live signal alone.
fn status(body: &Value, viewer: &str, server_offset_ms: i64) -> Option<Option<ChatRestriction>> {
    if body["errors"].as_array().is_some_and(|errors| !errors.is_empty())
        || body.pointer("/data/currentUser/id")?.as_str()? != viewer
    {
        return None;
    }
    let value = body.pointer("/data/chatRoomBanStatus")?;
    if value.is_null() {
        return Some(None);
    }
    let server_expires_at_ms = match value.get("isPermanent")?.as_bool()? {
        true => None,
        false => Some(
            chrono::DateTime::parse_from_rfc3339(value.get("expiresAt")?.as_str()?)
                .ok()?
                .timestamp_millis(),
        ),
    };
    let since_ms = chrono::DateTime::parse_from_rfc3339(value.get("createdAt")?.as_str()?)
        .ok()?
        .timestamp_millis();
    Some(Some(ChatRestriction {
        expires_at_ms: server_expires_at_ms.map(|end| end.saturating_sub(server_offset_ms)),
        duration_unknown: false,
        since_ms,
        server_expires_at_ms,
        reason: None,
        timed_out_by: None,
    }))
}

#[derive(Debug, PartialEq, Eq)]
enum DetailRead<'a> {
    Pending,
    Text(&'a str),
}

#[derive(Clone, Copy, PartialEq, Eq)]
enum TimeoutDetail { Reason, Moderator }

fn viewer_timeout_detail<'a>(answer: &'a Value, viewer: &str, room_id: &str, observed: &ChatRestriction, field: TimeoutDetail) -> Option<DetailRead<'a>> {
    if answer.pointer("/data/currentUser/id")?.as_str()? != viewer
        || answer.pointer("/data/user/id")?.as_str()? != room_id
    {
        return None;
    }
    let errors = match answer.get("errors") {
        Some(errors) => errors.as_array()?.as_slice(),
        None => &[],
    };
    let mut display_allowed = true;
    let mut login_allowed = true;
    for error in errors {
        // One moderator name field can fail while Twitch still supplies the other.
        let path = error.get("path")?.as_array()?;
        if field != TimeoutDetail::Moderator || path.len() != 5
            || path[0] != "user" || path[1] != "self" || path[2] != "banStatus" || path[3] != "moderator" {
            return None;
        }
        match path[4].as_str()? {
            "displayName" => display_allowed = false,
            "login" => login_allowed = false,
            _ => return None,
        }
    }
    let ban = answer.pointer("/data/user/self/banStatus")?;
    if ban.is_null() || ban.get("isPermanent")?.as_bool()? { return errors.is_empty().then_some(DetailRead::Pending); }
    let time = |field: &str| chrono::DateTime::parse_from_rfc3339(ban.get(field)?.as_str()?).ok().map(|t| t.timestamp_millis());
    if !observed.same_timeout(time("createdAt")?, time("expiresAt")?) { return errors.is_empty().then_some(DetailRead::Pending); }
    let text = |value: &'a Value| value.as_str().map(str::trim).filter(|s| !s.is_empty());
    match field {
        TimeoutDetail::Reason => text(&ban["reason"]),
        TimeoutDetail::Moderator => {
            let moderator = &ban["moderator"];
            text(&moderator["displayName"]).filter(|_| display_allowed)
                .or_else(|| text(&moderator["login"]).filter(|_| login_allowed))
        }
    }.map(DetailRead::Text)
}

// Request the two optional fields in independent operations in one round trip.
// Twitch can deny an entire operation when one field isn't visible to a viewer.
fn lookup_timeout_details(key: &Key) {
    if crate::services::providers::app_handle().is_none() || current_account_id().as_ref() != Some(&key.1) {
        return;
    }
    let Some(observed) = active(&key.0, &key.1).filter(|r| r.reason.is_none() || r.timed_out_by.is_none()) else { return };
    let Some(end) = observed.server_expires_at_ms else { return };
    let key = key.clone();
    tauri::async_runtime::spawn(async move {
        let Some(token) = crate::services::twitch_web_gql::app_web_session().await else { return };
        let Some(room_id) = crate::services::channel_ids::resolve(&key.0).await else { return };
        let body = json!([{
            "operationName": "OwnTimeoutReason",
            "query": "query OwnTimeoutReason($channel: ID!) { currentUser { id } user(id: $channel) { id self { banStatus { isPermanent createdAt expiresAt reason } } } }",
            "variables": { "channel": room_id }
        }, {
            "operationName": "OwnTimeoutModerator",
            "query": "query OwnTimeoutModerator($channel: ID!) { currentUser { id } user(id: $channel) { id self { banStatus { isPermanent createdAt expiresAt moderator { displayName login } } } } }",
            "variables": { "channel": room_id }
        }]);
        for attempt in 0..2 {
            if attempt == 1 { tokio::time::sleep(Duration::from_secs(1)).await; }
            let still_current = active(&key.0, &key.1).is_some_and(|r|
                r.since_ms == observed.since_ms && r.server_expires_at_ms == Some(end) && (r.reason.is_none() || r.timed_out_by.is_none()));
            if !still_current || current_account_id().as_ref() != Some(&key.1) { return; }
            let Ok(answer) = crate::services::twitch_web_gql::post(Some(&token), body.clone(), "timeout-details").await else { return };
            let Some([reason, moderator]) = answer.as_array().map(Vec::as_slice) else { return };
            let reason = viewer_timeout_detail(reason, &key.1, &room_id, &observed, TimeoutDetail::Reason);
            let issuer = viewer_timeout_detail(moderator, &key.1, &room_id, &observed, TimeoutDetail::Moderator);
            let pending = reason == Some(DetailRead::Pending) || issuer == Some(DetailRead::Pending);
            let text = |field| match field { Some(DetailRead::Text(value)) => Some(value), _ => None };
            if with_store(|s| s.attach_timeout_details(&key, observed.since_ms, end, chrono::Utc::now().timestamp_millis(), text(reason), text(issuer))) {
                notify(&key);
            }
            if !pending { return; }
        }
    });
}

async fn query(key: &Key) -> Option<Option<ChatRestriction>> {
    let primary = current_account_id()?;
    // The web session belongs to the active account. A moderator can also
    // read a linked chatter's explicit ban record in their moderated room.
    if primary != key.1 {
        use crate::services::chat_send_limiter::{known_role, Role};
        let (login, irc_id) = ChatRules::own_identity()?;
        if !ours(&key.1)
            || primary != irc_id
            || !matches!(known_role(&login, &key.0), Some(Role::Moderator | Role::Broadcaster))
        {
            return None;
        }
    }
    let token = crate::services::twitch_web_gql::app_web_session().await?;
    let room_id = crate::services::channel_ids::resolve(&key.0).await?;
    let body = json!({
        "operationName": "OwnChatRestriction",
        "query": "query OwnChatRestriction($channel: ID!, $viewer: ID!) { currentUser { id } chatRoomBanStatus(channelID: $channel, userID: $viewer) { isPermanent createdAt expiresAt } }",
        "variables": { "channel": room_id, "viewer": key.1 }
    });
    let (answer, date) = crate::services::twitch_web_gql::post_status_dated(Some(&token), body, "chat-restriction", None)
        .await
        .ok()?;
    let offset = crate::services::stream_manager::offset_from(date, chrono::Utc::now().timestamp_millis());
    let result = status(&answer, &primary, offset)?;
    // A null lookup for somebody else may reflect missing access.
    if primary != key.1 && result.is_none() {
        return None;
    }
    Some(result)
}

#[derive(Clone, Copy, PartialEq, Eq)]
enum Refresh { Composer, Refusal, Event }

#[cfg(any(target_os = "android", test))]
async fn check_android_ban(key: &Key, check: u64) -> bool {
    use crate::services::{irc_service::IrcService, twitch_service::TwitchService};
    // One short-lived connection at a time across every open window and room.
    static LAST_PROBE: tokio::sync::Mutex<Option<Instant>> = tokio::sync::Mutex::const_new(None);
    let Some((login, viewer)) = ChatRules::own_identity() else { return false };
    if viewer != key.1 || !crate::services::member_link::is_valid_login(&login)
        || !with_store(|s| s.begin_ban_join(key, check, Instant::now()))
    { return false; }
    let attempt = async {
        let mut last = LAST_PROBE.lock().await;
        if let Some(previous) = *last {
            tokio::time::sleep_until((previous + Duration::from_secs(2)).into()).await;
        }
        if !IrcService::is_joined(&key.0).await || current_account_id().as_ref() != Some(&viewer)
            || !with_store(|s| s.checks.get(key) == Some(&check))
        { return false; }
        let Ok((token, generation)) = TwitchService::get_token_with_generation().await else { return false };
        *last = Some(Instant::now());
        ban_probe::admitted(&key.0, &login, &viewer, &token).await
            && IrcService::is_joined(&key.0).await
            && generation == TwitchService::account_generation()
            && current_account_id().as_ref() == Some(&viewer)
    };
    tokio::time::timeout(Duration::from_secs(20), attempt).await.unwrap_or(false)
}

fn refresh(key: Key, source: Refresh) {
    let after_refusal = source == Refresh::Refusal;
    let Some(check) = with_store(|s| s.begin(&key, after_refusal)) else {
        return;
    };
    tauri::async_runtime::spawn(async move {
        let result = query(&key).await;
        #[cfg(any(target_os = "android", test))]
        let result = if result.is_none() && source == Refresh::Composer && check_android_ban(&key, check).await {
            Some(None)
        } else { result };
        if with_store(|s| s.finish(&key, check, result, after_refusal)) {
            notify(&key);
            lookup_timeout_details(&key);
        }
    });
}

pub fn on_join(channel: &str) {
    if let Some((_, id)) = ChatRules::own_identity() {
        let room = key(channel, &id);
        #[cfg(target_os = "android")]
        with_store(|s| s.joined_main_room(&room));
        refresh(room, Refresh::Event);
    }
}

/// The viewer's own moderation topic, already subscribed for chat warnings.
pub fn on_pubsub(message: &Value, account_id: &str) {
    let data = &message["data"];
    if message["type"] != "user_moderation_action"
        || data["target_id"].as_str().is_some_and(|id| id != account_id)
        || !ours(account_id)
    {
        return;
    }
    if let Some(room_id) = data["channel_id"].as_str() {
        for channel in crate::services::chat_send_limiter::channels_with_room_id(room_id) {
            let key = key(&channel, account_id);
            match data["action"].as_str() {
                Some("unban" | "untimeout") => update(&key, None),
                Some("ban" | "timeout") => {
                    // A newly issued action supersedes an in-flight membership check.
                    #[cfg(target_os = "android")]
                    with_store(|s| {
                        s.main_membership.remove(&key);
                        s.checks.remove(&key);
                        s.checked.remove(&key);
                    });
                    refresh(key, Refresh::Event);
                }
                _ => {}
            }
        }
    }
}

/// A moderator may also see an early lift of a linked account over EventSub.
pub fn on_moderate(event: &Value, published: Option<&str>) {
    let Some(action @ ("unban" | "untimeout" | "approve_unban_request")) = event["action"].as_str() else {
        return;
    };
    let target = if action == "approve_unban_request" {
        &event["unban_request"]
    } else {
        &event[action]
    };
    let Some(id) = target["user_id"].as_str().filter(|id| ours(id)) else {
        return;
    };
    if let Some(channel) = event["broadcaster_user_login"].as_str().filter(|s| !s.is_empty()) {
        let key = key(channel, id);
        if let Some(at) = published.and_then(|t| chrono::DateTime::parse_from_rfc3339(t).ok()) {
            lift(&key, at.timestamp_millis());
        } else {
            update(&key, None);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn timeout(start: i64, end: i64) -> ChatRestriction {
        ChatRestriction {
            expires_at_ms: Some(end),
            duration_unknown: false,
            since_ms: start,
            server_expires_at_ms: Some(end),
            reason: None,
            timed_out_by: None,
        }
    }

    #[test]
    fn a_ban_join_requires_the_same_permanent_ban_and_is_paced_across_refusals() {
        let room = key("room", "viewer");
        let mut s = Store::default();
        let now = Instant::now();
        let mut ban = timeout(1000, 5000);
        let check = s.begin(&room, true).unwrap();
        assert!(!s.begin_ban_join(&room, check, now));
        s.set(&room, Some(ban.clone()));
        let check = s.begin(&room, true).unwrap();
        assert!(!s.begin_ban_join(&room, check, now));
        ban.expires_at_ms = None;
        ban.server_expires_at_ms = None;
        ban.duration_unknown = true;
        s.set(&room, Some(ban.clone()));
        let check = s.begin(&room, true).unwrap();
        assert!(!s.begin_ban_join(&room, check, now));
        ban.duration_unknown = false;
        s.set(&room, Some(ban.clone()));
        let check = s.begin(&room, true).unwrap();
        assert!(s.begin_ban_join(&room, check, now));
        ban.since_ms += 1;
        s.set(&room, Some(ban.clone()));
        assert!(!s.finish(&room, check, Some(None), false));
        assert_eq!(s.get(&room, 1001), Some(ban));
        let next = s.begin(&room, true).unwrap();
        assert!(!s.begin_ban_join(&room, next, now + Duration::from_secs(1)));
        assert!(s.begin_ban_join(&room, next, now + Duration::from_secs(30)));
        // Second consecutive probe backs off to 60s, third to 120s, capped at 600s.
        assert!(!s.finish(&room, next, None, false));
        let third = s.begin(&room, true).unwrap();
        assert!(!s.begin_ban_join(&room, third, now + Duration::from_secs(30 + 30)));
        assert!(s.begin_ban_join(&room, third, now + Duration::from_secs(30 + 60)));
        assert_eq!(Store::ban_probe_cooldown(3), Duration::from_secs(120));
        assert_eq!(Store::ban_probe_cooldown(4), Duration::from_secs(300));
        assert_eq!(Store::ban_probe_cooldown(9), Duration::from_secs(600));
        s.reset_account();
        assert!(!s.finish(&room, third, Some(None), false));
    }

    #[test]
    fn ban_join_restores_main_membership_once_only_for_a_current_permanent_lift() {
        let mut s = Store::default();
        let room = key("room", "viewer");
        s.set(&room, Some(timeout(1, 9000)));
        s.set(&room, None);
        assert!(s.main_membership.is_empty());
        let ban = ChatRestriction { expires_at_ms: None, server_expires_at_ms: None, ..timeout(2, 9000) };
        s.set(&room, Some(ban.clone()));
        s.joined_main_room(&room);
        s.set(&room, None);
        assert!(s.main_membership.is_empty());
        s.set(&room, Some(ban.clone()));
        let lookup = s.begin(&room, true).unwrap();
        assert!(s.finish(&room, lookup, Some(None), false));
        let Some(MainMembership::Rejoin(first)) = s.main_membership.get(&room).copied() else { panic!() };
        s.set(&room, Some(ban));
        assert!(!s.take_rejoin(&room, first), "a new ban disarms the earlier lift");
        s.set(&room, None);
        let Some(MainMembership::Rejoin(second)) = s.main_membership.get(&room).copied() else { panic!() };
        assert!(!s.take_rejoin(&room, first));
        assert!(s.take_rejoin(&room, second));
        assert!(!s.take_rejoin(&room, second));
    }

    #[test]
    fn a_timeout_ends_on_its_deadline_and_only_in_its_room_and_account() {
        let mut state = Store::default();
        let room = key("  #Abc  ", "viewer");
        state.set(&room, Some(timeout(1000, 9000)));
        assert_eq!(state.get(&key("abc", "viewer"), 8999), Some(timeout(1000, 9000)));
        assert_eq!(state.get(&key("abc", "other"), 2000), None);
        assert_eq!(state.get(&key("other", "viewer"), 2000), None);
        state.set(&room, Some(timeout(8000, 10000)));
        assert!(state.get(&room, 9000).is_some());
        assert_eq!(state.get(&room, 10000), None);
        assert!(state.active.is_empty());
    }

    #[test]
    fn an_account_change_forgets_timeout_details_and_discards_outstanding_reads() {
        let mut state = Store::default();
        let room = key("room", "viewer");
        let mut old = timeout(1000, 9000);
        old.reason = Some("old reason".into());
        state.set(&room, Some(old.clone()));
        let departing = state.begin(&room, false).unwrap();

        state.reset_account();
        assert_eq!(state.get(&room, 2000), None);
        let current = state.begin(&room, false).unwrap();
        assert!(!state.finish(&room, departing, Some(Some(old)), false));
        assert!(state.finish(&room, current, Some(Some(timeout(2000, 5000))), false));
        assert_eq!(state.get(&room, 2000).unwrap().reason, None);
    }

    #[test]
    fn an_inflight_read_cannot_overrule_a_live_timeout_or_lift() {
        let mut state = Store::default();
        let room = key("abc", "viewer");
        let check = state.begin(&room, false).unwrap();
        assert!(state.begin(&room, true).is_none(), "concurrent checks share one lookup");
        let ban = Some(ChatRestriction {
            expires_at_ms: None,
            duration_unknown: false,
            since_ms: 100,
            server_expires_at_ms: None,
            reason: None,
            timed_out_by: None,
        });
        state.set(&room, ban.clone());
        assert!(!state.finish(&room, check, Some(None), false));
        assert_eq!(state.get(&room, i64::MAX), ban);
        assert!(state.begin(&room, false).is_none(), "mounts coalesce across windows");
        let check = state.begin(&room, true).unwrap();
        state.set(&room, None);
        assert!(!state.finish(&room, check, Some(ban), false));
        assert_eq!(state.get(&room, 101), None);
    }

    #[test]
    fn status_rechecks_use_server_order_and_keep_a_known_local_deadline() {
        let mut state = Store::default();
        let room = key("abc", "viewer");
        let live = ChatRestriction { expires_at_ms: Some(128_000), ..timeout(10_000, 130_000) };
        state.set(&room, Some(live.clone()));

        let check = state.begin(&room, true).unwrap();
        let stale = ChatRestriction { expires_at_ms: Some(12_000), ..timeout(1_000, 9_000) };
        assert!(!state.finish(&room, check, Some(Some(stale)), false));
        let check = state.begin(&room, true).unwrap();
        let same = ChatRestriction { expires_at_ms: Some(128_700), ..live.clone() };
        assert!(!state.finish(&room, check, Some(Some(same)), false));
        assert_eq!(state.get(&room, 127_999), Some(live));
        assert_eq!(state.get(&room, 128_000), None);
    }

    #[test]
    fn timeout_details_are_independently_visible_and_bound_to_the_room_viewer_and_timeout() {
        let observed = timeout(1100, 9100);
        let mut answer = json!({"data":{"currentUser":{"id":"me"},"user":{"id":"room","self":{"banStatus":{
            "isPermanent": false, "createdAt":"1970-01-01T00:00:01Z", "expiresAt":"1970-01-01T00:00:09Z", "reason":"  take a break  ",
            "moderator": {"displayName":" カイ ", "login":"kai"}
        }}}}});
        let (reason, issuer) = (TimeoutDetail::Reason, TimeoutDetail::Moderator);
        assert_eq!(viewer_timeout_detail(&answer, "me", "room", &observed, reason), Some(DetailRead::Text("take a break")));
        assert_eq!(viewer_timeout_detail(&answer, "me", "room", &observed, issuer), Some(DetailRead::Text("カイ")));
        for field in [reason, issuer] {
            assert!(viewer_timeout_detail(&answer, "another account", "room", &observed, field).is_none());
            assert!(viewer_timeout_detail(&answer, "me", "elsewhere", &observed, field).is_none());
            assert_eq!(viewer_timeout_detail(&answer, "me", "room", &timeout(6000, 11000), field), Some(DetailRead::Pending));
        }
        let mut hidden_issuer = answer.clone();
        hidden_issuer["data"]["user"]["self"]["banStatus"]["moderator"] = Value::Null;
        assert!(viewer_timeout_detail(&hidden_issuer, "me", "room", &observed, issuer).is_none());
        assert_eq!(viewer_timeout_detail(&hidden_issuer, "me", "room", &observed, reason), Some(DetailRead::Text("take a break")));
        let mut partial = answer.clone();
        partial["errors"] = json!([{"path":["user","self","banStatus","moderator","displayName"]}]);
        assert_eq!(viewer_timeout_detail(&partial, "me", "room", &observed, issuer), Some(DetailRead::Text("kai")));
        answer["data"]["user"]["self"]["banStatus"]["moderator"]["displayName"] = json!(" ");
        for reason in [Value::Null, json!(" ")] {
            answer["data"]["user"]["self"]["banStatus"]["reason"] = reason;
            assert!(viewer_timeout_detail(&answer, "me", "room", &observed, TimeoutDetail::Reason).is_none());
            assert_eq!(viewer_timeout_detail(&answer, "me", "room", &observed, issuer), Some(DetailRead::Text("kai")));
        }
        answer["data"]["user"]["self"]["banStatus"] = Value::Null;
        assert_eq!(viewer_timeout_detail(&answer, "me", "room", &observed, issuer), Some(DetailRead::Pending));
        answer["errors"] = json!([{"message":"denied"}]);
        for field in [reason, issuer] {
            assert!(viewer_timeout_detail(&answer, "me", "room", &observed, field).is_none());
        }
    }

    #[test]
    fn a_fresh_send_refusal_only_accepts_positive_confirmation() {
        let mut s = Store::default();
        let room = key("abc", "me");
        let refusal = ChatRestriction { server_expires_at_ms: None, ..timeout(10_000, 16_000) };
        s.set(&room, Some(refusal.clone()));
        let check = s.begin(&room, true).unwrap();
        assert!(!s.finish(&room, check, Some(None), true));
        assert_eq!(s.get(&room, 11_000), Some(refusal));
        // This device is 10 s ahead of Twitch. Compare a refusal with the local expiry.
        let canonical = ChatRestriction { expires_at_ms: Some(16_000), ..timeout(0, 6000) };
        let check = s.begin(&room, true).unwrap();
        assert!(s.finish(&room, check, Some(Some(canonical.clone())), true));
        assert_eq!(s.get(&room, 11_000), Some(canonical));
        let check = s.begin(&room, true).unwrap();
        assert!(s.finish(&room, check, Some(None), false));
    }

    #[test]
    fn timeout_details_merge_without_reviving_an_expired_or_replaced_timeout() {
        let room = key("abc", "me");
        let mut s = Store::default();
        s.set(&room, Some(timeout(1000, 9000)));
        assert!(s.attach_timeout_details(&room, 1000, 9000, 3000, None, Some("issuer")));
        assert!(s.attach_timeout_details(&room, 1000, 9000, 3000, Some("first"), None));
        assert!(!s.attach_timeout_details(&room, 1000, 9000, 3000, None, None));
        let seq = s.begin(&room, true).unwrap();
        s.finish(&room, seq, Some(Some(timeout(1000, 9000))), false);
        let details = s.get(&room, 4000).unwrap();
        assert_eq!(details.reason.as_deref(), Some("first"));
        assert_eq!(details.timed_out_by.as_deref(), Some("issuer"));
        s.set(&room, Some(timeout(5000, 15000)));
        assert!(!s.attach_timeout_details(&room, 1000, 9000, 5100, Some("first"), Some("issuer")));
        let replaced = s.get(&room, 5200).unwrap();
        assert!(replaced.reason.is_none() && replaced.timed_out_by.is_none());
        assert!(!s.attach_timeout_details(&room, 5000, 15000, 15000, None, Some("late")));
        s.set(&room, None);
        assert!(!s.attach_timeout_details(&room, 5000, 15000, 6000, Some("late"), None));
    }

    #[test]
    fn only_a_complete_self_status_answer_can_set_or_clear_the_lock() {
        let answer = |status: Value| json!({"data": {"currentUser": {"id": "a"}, "chatRoomBanStatus": status}});
        assert_eq!(status(&answer(Value::Null), "a", 0), Some(None));
        assert_eq!(status(&answer(Value::Null), "b", 0), None);
        assert_eq!(status(&json!({"data": {"currentUser": {"id": "a"}}}), "a", 0), None);
        let mut denied = answer(Value::Null);
        denied["errors"] = json!([{"message":"denied"}]);
        assert_eq!(status(&denied, "a", 0), None);
        let start = "1970-01-01T00:00:01Z";
        let end = "1970-01-01T00:00:09Z";
        let timed = answer(json!({"createdAt": start, "expiresAt": end, "isPermanent": false}));
        assert_eq!(status(&timed, "a", 0), Some(Some(timeout(1000, 9000))));
        for skew in [-2000, 2000] {
            let checked = status(&timed, "a", skew).unwrap().unwrap();
            assert_eq!(checked.since_ms, 1000);
            assert_eq!(checked.expires_at_ms, Some(9000 - skew));
        }
        let invalid = answer(json!({"createdAt": start, "expiresAt": "unknown", "isPermanent": false}));
        assert_eq!(status(&invalid, "a", 0), None);
        let ban = answer(json!({"createdAt": start, "expiresAt": null, "isPermanent": true}));
        assert_eq!(status(&ban, "a", 2000).unwrap().unwrap().expires_at_ms, None);
    }

    #[test]
    fn a_directed_irc_action_does_not_lock_bystanders_and_new_speech_confirms_a_lift() {
        let _identity = ChatRules::own_identity_test_lock();
        ChatRules::set_own_identity("timeoutviewer", "test-timeout-viewer");
        let viewer = "test-timeout-viewer";
        let channel = "test-timeout-room";
        let now = chrono::Utc::now().timestamp_millis();
        let sent = now + 2000;
        on_clearchat(channel, None, None, sent, now);
        on_clearchat(channel, Some("another-viewer"), Some(120), sent, now);
        assert!(active(channel, viewer).is_none());
        on_clearchat(channel, Some(viewer), Some(120), sent, now);
        let expected = ChatRestriction { expires_at_ms: Some(now + 120_000), ..timeout(sent, sent + 120_000) };
        assert_eq!(active(channel, viewer), Some(expected.clone()));
        assert_eq!(get_chat_restriction(channel.into(), Some(viewer.into()), None), Some(expected.clone()));
        let former = key(channel, "test-unlinked-sender");
        update(&former, Some(expected.clone()));
        assert_eq!(get_chat_restriction(channel.into(), Some(former.1.clone()), None), None);
        update(&former, None);
        on_clearchat(channel, Some(viewer), Some(120), sent, now + 500);
        on_clearchat(channel, Some(viewer), Some(60), sent - 1, now + 800);
        assert_eq!(active(channel, viewer), Some(expected));
        on_live_message(channel, viewer, &(sent - 1).to_string());
        on_live_message(channel, "another-viewer", &(sent + 1).to_string());
        assert!(active(channel, viewer).is_some());
        on_live_message(channel, viewer, &(sent + 1).to_string());
        assert!(active(channel, viewer).is_none());
        on_clearchat(channel, Some(viewer), None, sent, now);
        assert_eq!(refusal(channel, viewer).as_deref(), Some("You are banned from this chat"));
        on_moderate(
            &json!({"broadcaster_user_login":channel,"action":"unban","unban":{"user_id":viewer}}),
            None,
        );
        assert!(active(channel, viewer).is_none());
    }

    #[test]
    fn refusals_use_remaining_seconds_and_preserve_an_already_known_deadline() {
        assert_eq!(remaining_seconds("You are timed out for 12 more seconds."), Some(12));
        assert_eq!(remaining_seconds("You are timed out for 1 second."), Some(1));
        assert_eq!(remaining_seconds("You are timed out in room123."), None);
        let room = "test-refusal-room";
        let account = "test-refusal-alt";
        on_refusal(room, account, "msg_slowmode", "You can talk in 10 seconds.");
        assert!(active(room, account).is_none());
        on_refusal(room, account, "msg_timedout", "You are timed out for 45 more seconds.");
        let end = active(room, account).unwrap().expires_at_ms;
        on_refusal(room, account, "user_timed_out", "Timed out");
        let known = active(room, account).unwrap();
        assert_eq!(known.expires_at_ms, end);
        assert!(!known.duration_unknown);
        update(&key(room, account), None);
        on_refusal(room, account, "user_timed_out", "Timed out");
        let unknown = active(room, account).unwrap();
        assert!(unknown.duration_unknown && unknown.expires_at_ms.is_none());
        assert_eq!(refusal(room, account).as_deref(), Some("You are timed out in this chat"));
        update(&key(room, account), None);
    }
}
