//! The main account's own lines AutoMod is holding, room by room, until a
//! moderator decides.
//!
//! Twitch tells the sender through EventSub `channel.chat.user_message_update`
//! (status `approved`, `denied` or `invalid`; nothing when a hold expires).
//! The update names the room, the sender and the words, so a pending line is
//! matched by those. An own echo with the same words also settles a line.

use std::collections::{BTreeMap, HashMap, VecDeque};
use std::sync::{LazyLock, Mutex};

use tokio::time::{Duration, Instant};

use crate::services::own_line_slot::{typed_text, OwnLineFrame, RefusalKind};

/// At most this many held lines per room; the oldest goes first.
pub const MAX_PER_ROOM: usize = 16;
/// A held line is forgotten after this long.
pub const KEEP_FOR: Duration = Duration::from_secs(10 * 60);
/// At most this many settled message ids per room.
pub const MAX_SETTLED: usize = 32;

/// A line AutoMod is holding, as the send knew it.
#[derive(Debug, Clone, Copy)]
pub struct HeldLine<'a> {
    pub room_id: &'a str,
    pub channel: &'a str,
    pub sender_id: &'a str,
    pub local_id: &'a str,
    pub text: &'a str,
    pub reply: bool,
    /// The line as written on this IRC connection, which gets no echo: an
    /// approval records it. None for a Helix send, whose echo records it.
    pub wire: Option<&'a str>,
}

#[derive(Debug, Clone)]
struct Pending {
    local_id: String,
    channel: String,
    sender_id: String,
    text: String,
    reply: bool,
    wire: Option<String>,
    at: Instant,
}

/// A moderator's decision, matched to its line: the frame for its row, and
/// the line to record when an approved line will get no echo.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct HoldDecision {
    pub frame: OwnLineFrame,
    /// `(channel, wire)` for the chat log, history and plugins.
    pub record: Option<(String, String)>,
}

impl HoldDecision {
    pub fn local_id(&self) -> &str {
        self.frame.local_id()
    }
}

#[derive(Debug, Default)]
struct Room {
    pending: VecDeque<Pending>,
    settled: VecDeque<(String, Instant)>,
}

/// Every room's held lines. Pure: the caller passes the time.
#[derive(Debug, Default)]
pub struct OwnLineHolds {
    rooms: HashMap<String, Room>,
}

/// The words compared on both sides: trimmed, without the duplicate-bypass
/// tail, without a `/me ` prefix, and, for a reply, without one leading
/// `@name `.
pub fn normalized(text: &str, reply: bool) -> String {
    let mut words = typed_text(text.trim()).trim();
    if let Some(rest) = words.strip_prefix("/me ") {
        words = rest.trim_start();
    }
    if reply {
        if let Some(rest) = words.strip_prefix('@') {
            if let Some((_, after)) = rest.split_once(' ') {
                words = after.trim_start();
            }
        }
    }
    words.to_string()
}

impl Room {
    fn purge(&mut self, now: Instant) {
        self.pending
            .retain(|p| now.saturating_duration_since(p.at) < KEEP_FOR);
        self.settled
            .retain(|(_, at)| now.saturating_duration_since(*at) < KEEP_FOR);
    }

    fn settled(&self, message_id: &str) -> bool {
        !message_id.is_empty() && self.settled.iter().any(|(id, _)| id == message_id)
    }

    fn settle(&mut self, message_id: &str, now: Instant) {
        if message_id.is_empty() {
            return;
        }
        self.settled.push_back((message_id.to_string(), now));
        while self.settled.len() > MAX_SETTLED {
            self.settled.pop_front();
        }
    }

    fn take_match(&mut self, sender_id: &str, text: &str) -> Option<Pending> {
        let at = self.pending.iter().position(|p| {
            p.sender_id == sender_id && normalized(&p.text, p.reply) == normalized(text, p.reply)
        })?;
        self.pending.remove(at)
    }
}

impl OwnLineHolds {
    pub fn new() -> Self {
        Self::default()
    }

    /// Remember a held line. True when it is the room's first pending one.
    pub fn add(&mut self, line: HeldLine<'_>, now: Instant) -> bool {
        if line.room_id.is_empty() || line.local_id.is_empty() {
            return false;
        }
        let room = self.rooms.entry(line.room_id.to_string()).or_default();
        room.purge(now);
        let first = room.pending.is_empty();
        room.pending.retain(|p| p.local_id != line.local_id);
        room.pending.push_back(Pending {
            local_id: line.local_id.to_string(),
            channel: line.channel.trim_start_matches('#').to_lowercase(),
            sender_id: line.sender_id.to_string(),
            text: typed_text(line.text).to_string(),
            reply: line.reply,
            wire: line.wire.map(str::to_string),
            at: now,
        });
        while room.pending.len() > MAX_PER_ROOM {
            room.pending.pop_front();
        }
        first
    }

    /// A `channel.chat.user_message_update` event: the decision for the line
    /// it settles, or None when it matches no pending line.
    pub fn on_update(
        &mut self,
        room_id: &str,
        user_id: &str,
        status: &str,
        message_id: &str,
        text: &str,
        now: Instant,
    ) -> Option<HoldDecision> {
        let room = self.rooms.get_mut(room_id)?;
        room.purge(now);
        if room.settled(message_id) {
            return None;
        }
        let (code, reason) = match status {
            "approved" => (None, None),
            "denied" => (
                Some("automod_denied"),
                Some(crate::services::i18n::t("rs-own-line-holds-denied")),
            ),
            "invalid" => (
                Some("automod_invalid"),
                Some(crate::services::i18n::t("rs-own-line-holds-invalid")),
            ),
            _ => return None,
        };
        let line = room.take_match(user_id, text)?;
        room.settle(message_id, now);
        Some(match (code, reason) {
            (Some(code), Some(reason)) => HoldDecision {
                frame: OwnLineFrame::Refused {
                    channel: line.channel,
                    local_id: line.local_id,
                    kind: RefusalKind::Refused,
                    code: code.to_string(),
                    reason,
                    text: line.text,
                    reply_parent_id: None,
                    slow_mode_wait_ms: None,
                    overrides_message_id: None,
                },
                record: None,
            },
            _ => HoldDecision {
                record: line.wire.map(|wire| (line.channel.clone(), wire)),
                frame: OwnLineFrame::Accepted {
                    channel: line.channel,
                    local_id: line.local_id,
                    message_id: message_id.to_string(),
                    approved: true,
                },
            },
        })
    }

    /// An own line arrived in chat: a held line with the same words is settled.
    pub fn on_echo(
        &mut self,
        room_id: &str,
        sender_id: &str,
        text: &str,
        message_id: &str,
        now: Instant,
    ) -> bool {
        let Some(room) = self.rooms.get_mut(room_id) else {
            return false;
        };
        room.purge(now);
        if room.settled(message_id) {
            return false;
        }
        if room.take_match(sender_id, text).is_none() {
            return false;
        }
        room.settle(message_id, now);
        true
    }

    /// The rooms with a line still pending, each with its channel login.
    pub fn rooms(&mut self, now: Instant) -> BTreeMap<String, String> {
        let mut out = BTreeMap::new();
        for (room_id, room) in self.rooms.iter_mut() {
            room.purge(now);
            if let Some(p) = room.pending.back() {
                out.insert(room_id.clone(), p.channel.clone());
            }
        }
        out
    }

    /// The chat closed: its held lines are forgotten.
    pub fn forget_channel(&mut self, channel: &str) {
        let channel = channel.trim_start_matches('#').to_lowercase();
        for room in self.rooms.values_mut() {
            room.pending.retain(|p| p.channel != channel);
        }
        self.rooms
            .retain(|_, r| !r.pending.is_empty() || !r.settled.is_empty());
    }

    pub fn clear(&mut self) {
        self.rooms.clear();
    }
}

static HOLDS: LazyLock<Mutex<OwnLineHolds>> = LazyLock::new(|| Mutex::new(OwnLineHolds::new()));

/// The process's held lines.
pub fn with_holds<R>(f: impl FnOnce(&mut OwnLineHolds) -> R) -> R {
    let mut holds = HOLDS.lock().unwrap_or_else(|p| p.into_inner());
    f(&mut holds)
}

/// AutoMod is holding one of the main account's lines: its room joins the
/// rooms whose decisions the whisper socket listens for.
pub fn hold(line: HeldLine<'_>) {
    if with_holds(|h| h.add(line, Instant::now())) {
        crate::services::whisper_service::hold_rooms_changed();
    }
}

/// The chat closed: its held lines are forgotten and its room leaves the set.
pub fn forget_channel(channel: &str) {
    with_holds(|h| h.forget_channel(channel));
    crate::services::whisper_service::hold_rooms_changed();
}

#[cfg(test)]
mod tests {
    use super::*;

    fn line<'a>(
        room_id: &'a str,
        channel: &'a str,
        local_id: &'a str,
        text: &'a str,
        reply: bool,
    ) -> HeldLine<'a> {
        HeldLine {
            room_id,
            channel,
            sender_id: "me",
            local_id,
            text,
            reply,
            wire: None,
        }
    }

    fn held(h: &mut OwnLineHolds, local_id: &str, text: &str, now: Instant) -> bool {
        h.add(line("r1", "room", local_id, text, false), now)
    }

    #[test]
    fn the_words_are_compared_without_tail_me_or_reply_mention() {
        assert_eq!(normalized("  hello \u{E0000}", false), "hello");
        assert_eq!(normalized("/me waves", false), "waves");
        assert_eq!(normalized("@someone thanks", true), "thanks");
        assert_eq!(
            normalized("@someone thanks", false),
            "@someone thanks",
            "only a reply drops the mention"
        );
    }

    #[test]
    fn each_status_settles_its_line_with_its_own_frame() {
        let now = Instant::now();
        let mut h = OwnLineHolds::new();
        assert!(held(&mut h, "l-a", "one", now));
        assert!(!held(&mut h, "l-b", "two", now));
        held(&mut h, "l-c", "three", now);
        let approved = h
            .on_update("r1", "me", "approved", "m-a", "one", now)
            .unwrap();
        assert_eq!(
            approved.frame,
            OwnLineFrame::Accepted {
                channel: "room".into(),
                local_id: "l-a".into(),
                message_id: "m-a".into(),
                approved: true
            }
        );
        let denied = h
            .on_update("r1", "me", "denied", "m-b", "two", now)
            .unwrap();
        assert!(
            matches!(denied.frame, OwnLineFrame::Refused { local_id, code, reason, kind: RefusalKind::Refused, .. }
            if local_id == "l-b" && code == "automod_denied" && reason == "a moderator didn't approve it")
        );
        let invalid = h
            .on_update("r1", "me", "invalid", "m-c", "three", now)
            .unwrap();
        assert!(
            matches!(invalid.frame, OwnLineFrame::Refused { local_id, reason, .. } if local_id == "l-c" && reason == "it can't be posted")
        );
        assert_eq!(
            (approved.record, denied.record, invalid.record),
            (None, None, None),
            "a Helix line's echo records it"
        );
        assert!(
            h.rooms(now).is_empty(),
            "a room with nothing pending leaves the set"
        );
    }

    #[test]
    fn an_approved_irc_line_is_recorded_and_a_denied_one_is_not() {
        let now = Instant::now();
        let mut h = OwnLineHolds::new();
        fn irc<'a>(local_id: &'a str, text: &'a str) -> HeldLine<'a> {
            HeldLine {
                wire: Some(text),
                ..line("r1", "room", local_id, text, false)
            }
        }
        h.add(irc("l-ok", "fine words"), now);
        h.add(irc("l-no", "bad words"), now);
        let approved = h
            .on_update("r1", "me", "approved", "m-1", "fine words", now)
            .unwrap();
        assert_eq!(
            approved.record,
            Some(("room".to_string(), "fine words".to_string()))
        );
        let denied = h
            .on_update("r1", "me", "denied", "m-2", "bad words", now)
            .unwrap();
        assert_eq!(denied.record, None);
    }

    #[test]
    fn unknown_words_another_sender_or_another_room_are_ignored() {
        let now = Instant::now();
        let mut h = OwnLineHolds::new();
        held(&mut h, "l-a", "one", now);
        held(&mut h, "l-b", "two", now);
        assert!(h
            .on_update("r1", "me", "denied", "m-x", "something else", now)
            .is_none());
        assert!(h
            .on_update("r1", "other", "denied", "m-y", "one", now)
            .is_none());
        assert!(h
            .on_update("r2", "me", "denied", "m-z", "one", now)
            .is_none());
        assert_eq!(h.rooms(now).len(), 1);
    }

    #[test]
    fn with_one_line_pending_an_update_with_other_words_still_claims_nothing() {
        let now = Instant::now();
        let mut h = OwnLineHolds::new();
        held(&mut h, "l-a", "one", now);
        assert!(h
            .on_update("r1", "me", "denied", "m-x", "from another device", now)
            .is_none());
    }

    #[test]
    fn two_identical_holds_each_get_their_own_outcome_oldest_first() {
        let now = Instant::now();
        let mut h = OwnLineHolds::new();
        held(&mut h, "l-1", "same", now);
        held(&mut h, "l-2", "same", now);
        let first = h
            .on_update("r1", "me", "approved", "m-1", "same", now)
            .unwrap();
        assert_eq!(first.local_id(), "l-1");
        assert!(
            !h.on_echo("r1", "me", "same", "m-1", now),
            "the approved line's echo settles nothing more"
        );
        let second = h
            .on_update("r1", "me", "denied", "m-2", "same", now)
            .unwrap();
        assert_eq!(second.local_id(), "l-2");
    }

    #[test]
    fn an_echo_first_then_its_approval_does_nothing() {
        let now = Instant::now();
        let mut h = OwnLineHolds::new();
        held(&mut h, "l-1", "same", now);
        held(&mut h, "l-2", "same", now);
        assert!(h.on_echo("r1", "me", "same", "m-1", now));
        assert!(
            h.on_update("r1", "me", "approved", "m-1", "same", now)
                .is_none(),
            "already settled by its echo"
        );
        let second = h
            .on_update("r1", "me", "denied", "m-2", "same", now)
            .unwrap();
        assert_eq!(second.local_id(), "l-2");
    }

    #[test]
    fn a_reply_matches_without_its_mention_and_a_me_line_without_its_prefix() {
        let now = Instant::now();
        let mut h = OwnLineHolds::new();
        h.add(line("r1", "room", "l-r", "@friend sure", true), now);
        h.add(line("r1", "room", "l-m", "/me dances", false), now);
        assert_eq!(
            h.on_update("r1", "me", "denied", "m-r", "sure", now)
                .unwrap()
                .local_id(),
            "l-r"
        );
        assert_eq!(
            h.on_update("r1", "me", "denied", "m-m", "dances", now)
                .unwrap()
                .local_id(),
            "l-m"
        );
    }

    #[test]
    fn the_list_is_bounded_and_expires_after_ten_minutes() {
        let now = Instant::now();
        let mut h = OwnLineHolds::new();
        for i in 0..(MAX_PER_ROOM + 4) {
            held(&mut h, &format!("l-{i}"), &format!("w{i}"), now);
        }
        assert!(
            h.on_update("r1", "me", "denied", "m", "w0", now).is_none(),
            "the oldest left"
        );
        assert!(h
            .on_update(
                "r1",
                "me",
                "denied",
                "m2",
                &format!("w{}", MAX_PER_ROOM + 3),
                now
            )
            .is_some());
        let later = now + KEEP_FOR;
        assert!(h
            .on_update("r1", "me", "denied", "m3", "w10", later)
            .is_none());
        assert!(h.rooms(later).is_empty());
    }

    #[test]
    fn closing_the_chat_forgets_its_lines() {
        let now = Instant::now();
        let mut h = OwnLineHolds::new();
        held(&mut h, "l-1", "x", now);
        h.add(line("r2", "other", "l-2", "y", false), now);
        h.forget_channel("#Room");
        assert_eq!(
            h.rooms(now).into_keys().collect::<Vec<_>>(),
            vec!["r2".to_string()]
        );
    }
}
