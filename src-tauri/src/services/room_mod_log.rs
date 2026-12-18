//! A room's recent moderator actions, for the phones' Moderation sheet.
//!
//! Twitch tells a moderator every action in a channel they moderate through
//! EventSub `channel.moderate` (v2), which the moderation socket already
//! receives. Each one is kept here per channel, newest last, in words a
//! person reads ("kay_lee timed out gus for 10m: spoilers"), and pushed as
//! `room-mod-log` so an open sheet follows along. A ban or timeout carries
//! the chatter's id, so the sheet can offer Unban through `moderate_chatter`.
//! Chat in every window reads the same event to name the moderator and the
//! reason on a struck message.
//!
//! In memory only: the log is the room's live picture while the app runs.

use serde::Serialize;
use serde_json::Value;
use sn_i18n::FluentValue;
use std::collections::VecDeque;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Mutex, OnceLock};

use crate::services::i18n::{t, t_args};
use crate::utils::capped::{capped_at, Capped};

/// How many actions a channel keeps.
const PER_CHANNEL: usize = 500;

/// Tells apart entries with no message id that share a millisecond.
static ENTRY_SEQ: AtomicU64 = AtomicU64::new(0);

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct LogEntry {
    pub id: String,
    /// Lowercase channel login.
    pub channel: String,
    /// Twitch's action name: "ban", "timeout", "unban", "untimeout", "delete",
    /// "warn", "clear", "slow", "followers", "emoteonly", "subscribers", ...
    /// and the shared chat twins ("shared_chat_ban", "shared_chat_timeout", ...).
    pub action: String,
    pub moderator: String,
    /// The chatter acted on, when there is one.
    pub target: Option<String>,
    pub target_id: Option<String>,
    /// The whole line: "kay_lee timed out gus for 10m".
    pub line: String,
    /// The reason or the deleted message, quoted under the line.
    pub quote: Option<String>,
    /// The moderator's reason alone (ban, timeout, warn), never deleted text,
    /// so chat can name it beside a struck message.
    pub reason: Option<String>,
    /// The deleted message's id, for a delete.
    pub message_id: Option<String>,
    pub at_ms: i64,
    /// A ban or timeout that Unban would lift.
    pub liftable: bool,
    /// The acting moderator's Twitch id (`moderator_user_id`), so a shell tells its own action
    /// from another moderator's.
    pub moderator_id: Option<String>,
    /// When a timeout ends (unix ms), so a "Lift timeout" past it is settled, not offered.
    pub expires_at_ms: Option<i64>,
}

/// How many channels keep a log. The one let go is the channel with neither an
/// action nor a look at its log for the longest.
const CHANNELS: usize = 64;

type Rooms = Capped<VecDeque<LogEntry>>;

static LOG: OnceLock<Mutex<Rooms>> = OnceLock::new();

fn log() -> std::sync::MutexGuard<'static, Rooms> {
    LOG.get_or_init(|| Mutex::new(capped_at(CHANNELS))).lock().unwrap_or_else(|e| e.into_inner())
}

fn s<'a>(v: &'a Value, key: &str) -> Option<&'a str> {
    v.get(key).and_then(Value::as_str).map(str::trim).filter(|t| !t.is_empty())
}

fn name(v: &Value, prefix: &str) -> Option<String> {
    s(v, &format!("{prefix}_name")).or_else(|| s(v, &format!("{prefix}_login"))).map(str::to_string)
}

fn now_ms() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis() as i64)
        .unwrap_or(0)
}

/// Where a `channel.moderate` (v2) event keeps an action's details: most
/// actions under their own name (`ban`, `slow`, `shared_chat_timeout`), an
/// unban request's approve and deny under `unban_request`, and the four term
/// actions under `automod_terms` (Twitch's EventSub reference).
pub fn detail_key(action: &str) -> &str {
    match action {
        "approve_unban_request" | "deny_unban_request" => "unban_request",
        "add_blocked_term" | "add_permitted_term" | "remove_blocked_term" | "remove_permitted_term" => "automod_terms",
        other => other,
    }
}

/// One `channel.moderate` event in words. Pure, for tests.
pub fn entry_from(event: &Value, at_ms: i64) -> Option<LogEntry> {
    let action = s(event, "action")?.to_string();
    let channel = s(event, "broadcaster_user_login")?.to_lowercase();
    let moderator = name(event, "moderator_user").unwrap_or_else(|| t("rs-room-mod-log-a-moderator"));
    // The action's own object carries the chatter and the details.
    let detail = event.get(detail_key(&action)).filter(|d| d.is_object());
    // A shared chat action carries the same object as its plain twin and
    // happened in another channel of the session.
    let shared = action.strip_prefix("shared_chat_");
    let kind = shared.unwrap_or(action.as_str());
    let target = detail.and_then(|d| name(d, "user"));
    let target_id = detail.and_then(|d| s(d, "user_id")).map(str::to_string);
    let reason = detail.and_then(|d| s(d, "reason")).map(str::to_string);
    let reason_only = if matches!(kind, "ban" | "timeout" | "warn") { reason.clone() } else { None };
    let message_id = if kind == "delete" {
        detail.and_then(|d| s(d, "message_id")).map(str::to_string)
    } else {
        None
    };
    let who = target.clone().unwrap_or_else(|| t("rs-room-mod-log-someone"));
    let m = moderator.as_str();
    let w = who.as_str();
    let (line, quote, liftable) = match kind {
        "ban" => (
            t_args("rs-room-mod-log-banned", &[("moderator", FluentValue::from(m)), ("target", FluentValue::from(w))]),
            reason,
            true,
        ),
        "timeout" => {
            let length = detail
                .and_then(|d| s(d, "expires_at"))
                .and_then(|e| chrono::DateTime::parse_from_rfc3339(e).ok())
                .map(|e| ((e.timestamp_millis() - at_ms) / 1000).max(1) as u32)
                .map(|secs| {
                    // Round to the length a moderator picked, not the seconds left.
                    let picked = [1, 60, 300, 600, 1_800, 3_600, 86_400, 604_800, 1_209_600]
                        .into_iter()
                        .min_by_key(|p| (*p as i64 - secs as i64).abs())
                        .filter(|p| (*p as i64 - secs as i64).abs() <= (*p as i64 / 20).max(2))
                        .unwrap_or(secs);
                    crate::services::moderation::duration_label(picked)
                });
            let line = match length {
                Some(l) => t_args(
                    "rs-room-mod-log-timed-out-duration",
                    &[
                        ("moderator", FluentValue::from(m)),
                        ("target", FluentValue::from(w)),
                        ("duration", FluentValue::from(l.as_str())),
                    ],
                ),
                None => t_args(
                    "rs-room-mod-log-timed-out",
                    &[("moderator", FluentValue::from(m)), ("target", FluentValue::from(w))],
                ),
            };
            (line, reason, true)
        }
        "unban" => (
            t_args("rs-room-mod-log-unbanned", &[("moderator", FluentValue::from(m)), ("target", FluentValue::from(w))]),
            None,
            false,
        ),
        "untimeout" => (
            t_args("rs-room-mod-log-untimeout", &[("moderator", FluentValue::from(m)), ("target", FluentValue::from(w))]),
            None,
            false,
        ),
        "delete" => (
            t_args("rs-room-mod-log-deleted", &[("moderator", FluentValue::from(m)), ("target", FluentValue::from(w))]),
            detail.and_then(|d| s(d, "message_body")).map(str::to_string),
            false,
        ),
        "warn" => (
            t_args("rs-room-mod-log-warned", &[("moderator", FluentValue::from(m)), ("target", FluentValue::from(w))]),
            reason,
            false,
        ),
        "clear" => (t_args("rs-room-mod-log-cleared", &[("moderator", FluentValue::from(m))]), None, false),
        "slow" => {
            let secs = detail.and_then(|d| d.get("wait_time_seconds")).and_then(Value::as_u64);
            (
                match secs {
                    Some(s) => t_args(
                        "rs-room-mod-log-slow-on-secs",
                        &[("moderator", FluentValue::from(m)), ("seconds", FluentValue::from(s as i64))],
                    ),
                    None => t_args("rs-room-mod-log-slow-on", &[("moderator", FluentValue::from(m))]),
                },
                None,
                false,
            )
        }
        "slowoff" => (t_args("rs-room-mod-log-slow-off", &[("moderator", FluentValue::from(m))]), None, false),
        "followers" => (t_args("rs-room-mod-log-followers-on", &[("moderator", FluentValue::from(m))]), None, false),
        "followersoff" => (t_args("rs-room-mod-log-followers-off", &[("moderator", FluentValue::from(m))]), None, false),
        "subscribers" => (t_args("rs-room-mod-log-subscribers-on", &[("moderator", FluentValue::from(m))]), None, false),
        "subscribersoff" => (t_args("rs-room-mod-log-subscribers-off", &[("moderator", FluentValue::from(m))]), None, false),
        "emoteonly" => (t_args("rs-room-mod-log-emoteonly-on", &[("moderator", FluentValue::from(m))]), None, false),
        "emoteonlyoff" => (t_args("rs-room-mod-log-emoteonly-off", &[("moderator", FluentValue::from(m))]), None, false),
        "uniquechat" => (t_args("rs-room-mod-log-unique-on", &[("moderator", FluentValue::from(m))]), None, false),
        "uniquechatoff" => (t_args("rs-room-mod-log-unique-off", &[("moderator", FluentValue::from(m))]), None, false),
        "mod" => (
            t_args("rs-room-mod-log-mod", &[("moderator", FluentValue::from(m)), ("target", FluentValue::from(w))]),
            None,
            false,
        ),
        "unmod" => (
            t_args("rs-room-mod-log-unmod", &[("moderator", FluentValue::from(m)), ("target", FluentValue::from(w))]),
            None,
            false,
        ),
        "vip" => (
            t_args("rs-room-mod-log-vip", &[("moderator", FluentValue::from(m)), ("target", FluentValue::from(w))]),
            None,
            false,
        ),
        "unvip" => (
            t_args("rs-room-mod-log-unvip", &[("moderator", FluentValue::from(m)), ("target", FluentValue::from(w))]),
            None,
            false,
        ),
        "raid" => (t_args("rs-room-mod-log-raid", &[("moderator", FluentValue::from(m))]), None, false),
        "unraid" => (t_args("rs-room-mod-log-unraid", &[("moderator", FluentValue::from(m))]), None, false),
        "add_blocked_term" | "add_permitted_term" | "remove_blocked_term" | "remove_permitted_term" => {
            let terms = detail
                .and_then(|d| d.get("terms"))
                .and_then(Value::as_array)
                .map(|t| t.iter().filter_map(Value::as_str).collect::<Vec<_>>().join(", "))
                .filter(|t| !t.is_empty());
            let line = match action.as_str() {
                "add_blocked_term" => t_args("rs-room-mod-log-term-blocked", &[("moderator", FluentValue::from(m))]),
                "remove_blocked_term" => t_args("rs-room-mod-log-term-unblocked", &[("moderator", FluentValue::from(m))]),
                "add_permitted_term" => t_args("rs-room-mod-log-term-permitted", &[("moderator", FluentValue::from(m))]),
                _ => t_args("rs-room-mod-log-term-unpermitted", &[("moderator", FluentValue::from(m))]),
            };
            (line, terms, false)
        }
        "approve_unban_request" => (
            t_args("rs-room-mod-log-approve-unban", &[("moderator", FluentValue::from(m)), ("target", FluentValue::from(w))]),
            detail.and_then(|d| s(d, "moderator_message")).map(str::to_string),
            false,
        ),
        "deny_unban_request" => (
            t_args("rs-room-mod-log-deny-unban", &[("moderator", FluentValue::from(m)), ("target", FluentValue::from(w))]),
            detail.and_then(|d| s(d, "moderator_message")).map(str::to_string),
            false,
        ),
        other => (
            t_args(
                "rs-room-mod-log-other",
                &[("moderator", FluentValue::from(m)), ("action", FluentValue::from(other.replace('_', " ")))],
            ),
            None,
            false,
        ),
    };
    let is_shared = shared.is_some();
    // Unban here would not lift a ban made in another channel.
    let liftable = liftable && !is_shared;
    let line = match (is_shared, name(event, "source_broadcaster_user")) {
        (true, Some(source)) => t_args(
            "rs-room-mod-log-in-shared-chat",
            &[("line", FluentValue::from(line.as_str())), ("source", FluentValue::from(source.as_str()))],
        ),
        _ => line,
    };
    let expires_at_ms = if kind == "timeout" {
        detail
            .and_then(|d| s(d, "expires_at"))
            .and_then(|e| chrono::DateTime::parse_from_rfc3339(e).ok())
            .map(|e| e.timestamp_millis())
    } else {
        None
    };
    Some(LogEntry {
        // Unique per entry: a nuke deletes several of one chatter's lines in the
        // same millisecond, and a keyed list would keep only one of them.
        id: format!(
            "{channel}-{at_ms}-{action}-{}-{}",
            target_id.as_deref().unwrap_or(""),
            message_id.as_deref().map_or_else(|| ENTRY_SEQ.fetch_add(1, Ordering::Relaxed).to_string(), str::to_string),
        ),
        channel,
        moderator_id: s(event, "moderator_user_id").map(str::to_string),
        expires_at_ms,
        action,
        moderator,
        target,
        target_id,
        line,
        quote,
        reason: reason_only,
        message_id,
        at_ms,
        liftable,
    })
}

/// Keep one entry, newest last, and answer it.
pub fn record(entry: LogEntry) -> LogEntry {
    keep(&mut log(), &entry);
    entry
}

fn keep(rooms: &mut Rooms, entry: &LogEntry) {
    let ring = rooms.get_or_insert_mut(entry.channel.clone(), VecDeque::new);
    if ring.len() >= PER_CHANNEL {
        ring.pop_front();
    }
    ring.push_back(entry.clone());
}

/// A `channel.moderate` event arrived: keep it and tell the shells.
/// `sent_at_ms` is the notification's own `message_timestamp`: on Twitch's
/// clock like a timeout's `expires_at`, so the length reads true however late
/// the frame arrived or however far the local clock is off.
pub fn on_moderate_event(event: &Value, sent_at_ms: Option<i64>) {
    let Some(entry) = entry_from(event, sent_at_ms.unwrap_or_else(now_ms)) else { return };
    let entry = record(entry);
    if let Some(app) = crate::services::providers::app_handle() {
        use tauri::Emitter;
        let _ = app.emit("room-mod-log", &entry);
    }
}

/// A channel's recent actions, newest first.
pub fn recent(channel: &str) -> Vec<LogEntry> {
    let key = channel.trim_start_matches('#').to_lowercase();
    log().get(&key).map(|r| r.iter().rev().cloned().collect()).unwrap_or_default()
}

/// The room's recent moderator actions, newest first.
#[tauri::command]
pub fn get_room_mod_log(channel: String) -> Vec<LogEntry> {
    recent(&channel)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    const AT: i64 = 1_760_000_000_000;

    fn iso(ms: i64) -> String {
        chrono::DateTime::from_timestamp_millis(ms).unwrap().to_rfc3339()
    }

    #[test]
    fn a_timeout_reads_with_the_length_picked() {
        let ev = json!({
            "broadcaster_user_login": "ZackRawrr", "moderator_user_name": "Kay_Lee", "action": "timeout",
            "timeout": { "user_id": "42", "user_login": "gus", "user_name": "Gus", "reason": "spoilers",
                         "expires_at": iso(AT + 599_400) }
        });
        let e = entry_from(&ev, AT).unwrap();
        assert_eq!(e.channel, "zackrawrr");
        assert_eq!(e.line, "Kay_Lee timed out Gus for 10m");
        assert_eq!(e.quote.as_deref(), Some("spoilers"));
        assert_eq!(e.target_id.as_deref(), Some("42"));
        assert!(e.liftable);
    }

    #[test]
    fn deletes_modes_and_terms_in_words() {
        let del = json!({ "broadcaster_user_login": "c", "moderator_user_login": "kay", "action": "delete",
                          "delete": { "user_login": "gus", "message_body": "the boss dies" } });
        let e = entry_from(&del, AT).unwrap();
        assert_eq!(e.line, "kay deleted a message from gus");
        assert_eq!(e.quote.as_deref(), Some("the boss dies"));
        assert!(!e.liftable);

        let slow = json!({ "broadcaster_user_login": "c", "moderator_user_name": "Kay", "action": "slow",
                           "slow": { "wait_time_seconds": 30 } });
        assert_eq!(entry_from(&slow, AT).unwrap().line, "Kay turned on slow mode (30s)");

        // Twitch's channel.moderate v2 keeps the four term actions under `automod_terms`.
        let term = json!({ "broadcaster_user_login": "c", "moderator_user_name": "Kay", "action": "add_blocked_term",
                           "automod_terms": { "action": "add", "list": "blocked", "terms": ["bad", "worse"],
                                              "from_automod": false } });
        let t = entry_from(&term, AT).unwrap();
        assert_eq!(t.line, "Kay blocked a phrase");
        assert_eq!(t.quote.as_deref(), Some("bad, worse"));

        // An approve or deny keeps its chatter under `unban_request`.
        let approve = json!({ "broadcaster_user_login": "c", "moderator_user_name": "Kay",
                              "action": "approve_unban_request",
                              "unban_request": { "is_approved": true, "user_id": "77", "user_login": "gus",
                                                 "user_name": "Gus", "moderator_message": "welcome back" } });
        let a = entry_from(&approve, AT).unwrap();
        assert_eq!(a.line, "Kay approved Gus\u{2019}s unban request");
        assert_eq!(a.target_id.as_deref(), Some("77"));
        assert_eq!(a.quote.as_deref(), Some("welcome back"));
        let deny = json!({ "broadcaster_user_login": "c", "moderator_user_name": "Kay",
                           "action": "deny_unban_request",
                           "unban_request": { "is_approved": false, "user_id": "77", "user_login": "gus",
                                              "user_name": "Gus", "moderator_message": "" } });
        assert_eq!(entry_from(&deny, AT).unwrap().line, "Kay denied Gus\u{2019}s unban request");

        let odd = json!({ "broadcaster_user_login": "c", "action": "brand_new_thing" });
        assert_eq!(entry_from(&odd, AT).unwrap().line, "A moderator: brand new thing");
        assert!(entry_from(&json!({ "action": "ban" }), AT).is_none(), "no channel, nothing kept");
    }

    #[test]
    fn the_reason_stands_apart_from_deleted_text() {
        let ban = json!({ "broadcaster_user_login": "c", "moderator_user_name": "Kay", "action": "ban",
                          "ban": { "user_id": "42", "user_login": "gus", "reason": "spam" } });
        let b = entry_from(&ban, AT).unwrap();
        assert_eq!(b.reason.as_deref(), Some("spam"));
        assert_eq!(b.quote.as_deref(), Some("spam"));
        assert_eq!(b.message_id, None);

        let warn = json!({ "broadcaster_user_login": "c", "moderator_user_name": "Kay", "action": "warn",
                           "warn": { "user_id": "42", "user_login": "gus", "reason": "be nice" } });
        assert_eq!(entry_from(&warn, AT).unwrap().reason.as_deref(), Some("be nice"));

        let del = json!({ "broadcaster_user_login": "c", "moderator_user_name": "Kay", "action": "delete",
                          "delete": { "user_id": "42", "user_login": "gus", "message_id": "m-1",
                                      "message_body": "the boss dies" } });
        let d = entry_from(&del, AT).unwrap();
        assert_eq!(d.reason, None, "deleted text is never a reason");
        assert_eq!(d.quote.as_deref(), Some("the boss dies"));
        assert_eq!(d.message_id.as_deref(), Some("m-1"));
    }

    #[test]
    fn a_shared_chat_ban_reads_like_a_ban_in_the_other_chat() {
        let ev = json!({
            "broadcaster_user_login": "host", "moderator_user_name": "Kay", "action": "shared_chat_timeout",
            "source_broadcaster_user_login": "partner", "source_broadcaster_user_name": "Partner",
            "shared_chat_timeout": { "user_id": "42", "user_login": "gus", "reason": "spoilers",
                                     "expires_at": iso(AT + 600_000) }
        });
        let e = entry_from(&ev, AT).unwrap();
        assert_eq!(e.channel, "host");
        assert_eq!(e.action, "shared_chat_timeout");
        assert_eq!(e.line, "Kay timed out gus for 10m in Partner\u{2019}s chat");
        assert_eq!(e.target_id.as_deref(), Some("42"));
        assert_eq!(e.reason.as_deref(), Some("spoilers"));
        assert!(!e.liftable, "Unban here would not lift it");

        let ban = json!({ "broadcaster_user_login": "host", "moderator_user_name": "Kay", "action": "shared_chat_ban",
                          "shared_chat_ban": { "user_id": "7", "user_login": "cy" } });
        assert_eq!(entry_from(&ban, AT).unwrap().line, "Kay banned cy");
    }

    #[test]
    fn a_channel_with_no_news_for_the_longest_is_the_one_let_go() {
        let mut rooms: Rooms = capped_at(CHANNELS);
        let action = |channel: &str| {
            let ev = json!({ "broadcaster_user_login": channel, "moderator_user_name": "Kay", "action": "clear" });
            entry_from(&ev, AT).unwrap()
        };
        for i in 0..CHANNELS + 20 {
            keep(&mut rooms, &action(&format!("room{i}")));
            keep(&mut rooms, &action("busy"));
        }
        assert_eq!(rooms.len(), CHANNELS);
        assert_eq!(rooms.peek("busy").map(VecDeque::len), Some(CHANNELS + 20));
        assert!(!rooms.contains("room0"));
        assert!(rooms.contains(format!("room{}", CHANNELS + 19).as_str()));
    }

    #[test]
    fn the_log_keeps_the_newest_hundred_newest_first() {
        let channel = "ring-test";
        let total = (PER_CHANNEL + 5) as i64;
        for i in 0..total {
            let ev = json!({ "broadcaster_user_login": channel, "moderator_user_name": "Kay", "action": "ban",
                             "ban": { "user_login": format!("u{i}"), "user_id": format!("{i}") } });
            record(entry_from(&ev, AT + i).unwrap());
        }
        let got = recent(channel);
        assert_eq!(got.len(), PER_CHANNEL);
        assert_eq!(got[0].target.as_deref(), Some(format!("u{}", total - 1).as_str()));
        assert_eq!(got[PER_CHANNEL - 1].target.as_deref(), Some("u5"));
    }
}
