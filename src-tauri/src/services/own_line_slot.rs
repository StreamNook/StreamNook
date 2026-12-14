//! The user's own chat lines written over this IRC connection, until Twitch
//! answers each one.
//!
//! Twitch acknowledges an accepted PRIVMSG with a USERSTATE carrying the
//! line's `id` (a JOIN's USERSTATE has none), and refuses one with a NOTICE and
//! no USERSTATE. Neither answer names the line, so each channel holds at most
//! one unanswered line: the next own line there waits (at most 2 s, outside
//! the writer lock) until the previous one is answered. A line left without an
//! answer reads "May not have posted", never sent.

use std::collections::HashMap;
use std::sync::{Arc, LazyLock, Mutex};

use tokio::sync::Notify;
use tokio::time::{Duration, Instant};

/// How long the next own line in a channel waits for the previous line's answer.
pub const GATE_WAIT: Duration = Duration::from_secs(2);
/// How long a line waits for its answer when no other line wants the channel.
pub const ANSWER_WAIT: Duration = Duration::from_secs(10);
/// How long after its accept a refusal still overrides an accepted line.
pub const ACCEPT_OVERRIDE: Duration = Duration::from_secs(2);

/// The invisible tail the duplicate bypass puts on a repeated line.
pub const DUPLICATE_BYPASS_SUFFIX: &str = " \u{E0000}";

/// What became of a line Twitch did not simply post.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum RefusalKind {
    Refused,
    /// AutoMod is checking it; a moderator decides.
    Held,
}

impl RefusalKind {
    pub fn as_str(self) -> &'static str {
        match self {
            RefusalKind::Refused => "refused",
            RefusalKind::Held => "held",
        }
    }
}

/// Twitch's NOTICE `msg-id`s that refuse a line, each with why in plain words.
const REFUSALS: &[(&str, RefusalKind, &str)] = &[
    (
        "msg_followersonly",
        RefusalKind::Refused,
        "this chat is followers-only",
    ),
    (
        "msg_followersonly_followed",
        RefusalKind::Refused,
        "this chat is followers-only",
    ),
    (
        "msg_followersonly_zero",
        RefusalKind::Refused,
        "this chat is followers-only",
    ),
    (
        "msg_subsonly",
        RefusalKind::Refused,
        "this chat is subscribers-only",
    ),
    (
        "msg_emoteonly",
        RefusalKind::Refused,
        "this chat is emote-only",
    ),
    ("msg_slowmode", RefusalKind::Refused, "slow mode is on"),
    (
        "msg_r9k",
        RefusalKind::Refused,
        "unique-chat mode is on and this was said already",
    ),
    (
        "msg_verified_email",
        RefusalKind::Refused,
        "this chat needs a verified email",
    ),
    (
        "msg_requires_verified_phone_number",
        RefusalKind::Refused,
        "this chat needs a verified phone number",
    ),
    (
        "msg_ratelimit",
        RefusalKind::Refused,
        "you are sending messages too quickly",
    ),
    (
        "msg_duplicate",
        RefusalKind::Refused,
        "it matches the message you just sent",
    ),
    (
        "msg_banned",
        RefusalKind::Refused,
        "you are banned from this chat",
    ),
    (
        "msg_timedout",
        RefusalKind::Refused,
        "you are timed out in this chat",
    ),
    (
        "msg_warned",
        RefusalKind::Refused,
        "you have a warning to acknowledge in this chat",
    ),
    (
        "msg_rejected",
        RefusalKind::Held,
        "held for moderator review",
    ),
    (
        "msg_rejected_mandatory",
        RefusalKind::Refused,
        "it has words this chat doesn't allow",
    ),
];

/// The kind and plain words of a refusal `msg-id`, or None for any other NOTICE.
pub fn refusal_of(code: &str) -> Option<(RefusalKind, &'static str)> {
    REFUSALS
        .iter()
        .find(|(c, _, _)| *c == code)
        .map(|(_, kind, words)| (*kind, *words))
}

/// The words the user typed, without the duplicate-bypass tail.
pub fn typed_text(wire: &str) -> &str {
    wire.strip_suffix(DUPLICATE_BYPASS_SUFFIX)
        .or_else(|| wire.strip_suffix('\u{E0000}'))
        .unwrap_or(wire)
}

/// A frame for the window holding the line's row, routed to its channel.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum OwnLineFrame {
    Refused {
        channel: String,
        local_id: String,
        kind: RefusalKind,
        code: String,
        reason: String,
        text: String,
        reply_parent_id: Option<String>,
        slow_mode_wait_ms: Option<u64>,
        /// The real id an accept already stamped on the row, when this
        /// refusal overrides that accept.
        overrides_message_id: Option<String>,
    },
    Accepted {
        channel: String,
        local_id: String,
        message_id: String,
        /// A moderator approved a held line; the row keeps its own id.
        approved: bool,
    },
    Unconfirmed {
        channel: String,
        local_id: String,
    },
}

impl OwnLineFrame {
    pub fn channel(&self) -> &str {
        match self {
            OwnLineFrame::Refused { channel, .. }
            | OwnLineFrame::Accepted { channel, .. }
            | OwnLineFrame::Unconfirmed { channel, .. } => channel,
        }
    }

    pub fn local_id(&self) -> &str {
        match self {
            OwnLineFrame::Refused { local_id, .. }
            | OwnLineFrame::Accepted { local_id, .. }
            | OwnLineFrame::Unconfirmed { local_id, .. } => local_id,
        }
    }

    pub fn to_json(&self) -> serde_json::Value {
        match self {
            OwnLineFrame::Refused {
                channel,
                local_id,
                kind,
                code,
                reason,
                text,
                reply_parent_id,
                slow_mode_wait_ms,
                overrides_message_id,
            } => {
                let mut frame = serde_json::json!({
                    "type": "OWN_LINE_REFUSED",
                    "channel": channel,
                    "local_id": local_id,
                    "kind": kind.as_str(),
                    "code": code,
                    "reason": reason,
                    "text": text,
                    "reply_parent_id": reply_parent_id,
                });
                if let Some(ms) = slow_mode_wait_ms {
                    frame["slow_mode_wait_ms"] = serde_json::json!(ms);
                }
                if let Some(id) = overrides_message_id {
                    frame["message_id"] = serde_json::json!(id);
                }
                frame
            }
            OwnLineFrame::Accepted {
                channel,
                local_id,
                message_id,
                approved,
            } => serde_json::json!({
                "type": "OWN_LINE_ACCEPTED",
                "channel": channel,
                "local_id": local_id,
                "message_id": message_id,
                "approved": approved,
            }),
            OwnLineFrame::Unconfirmed { channel, local_id } => serde_json::json!({
                "type": "OWN_LINE_UNCONFIRMED",
                "channel": channel,
                "local_id": local_id,
            }),
        }
    }
}

/// What the caller does once the slot settled a line.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Settled {
    /// Tell the windows.
    Frame(OwnLineFrame),
    /// The line may be in chat: it goes into the chat log, history and plugins.
    Record { channel: String, wire: String },
    /// AutoMod is holding the line: Twitch's later decision settles it.
    Held {
        channel: String,
        local_id: String,
        text: String,
        reply: bool,
        wire: String,
    },
}

#[derive(Debug, Clone)]
struct Entry {
    seq: u64,
    local_id: Option<String>,
    wire: String,
    reply_parent_id: Option<String>,
    written_at: Instant,
    /// A late answer made this line's own answer impossible to tell apart.
    ambiguous: bool,
}

#[derive(Debug, Default)]
struct ChannelSlot {
    live: Option<Entry>,
    /// When each line that retired still owing its own answer was written,
    /// oldest first, for 10 s. A late answer is taken to be the oldest one's.
    retired: Vec<Instant>,
    /// The last accepted line, its real id and when, while a refusal may
    /// still override it.
    accepted: Option<(Entry, String, Instant)>,
}

impl ChannelSlot {
    /// A late answer arrived while a newer line is live: it is the oldest
    /// retired line's, and makes the live line's own answer ambiguous.
    fn explain_late_answer(&mut self, channel: &str) -> Vec<Settled> {
        self.retired.remove(0);
        let live = self.live.as_mut().expect("live");
        if live.ambiguous {
            return Vec::new();
        }
        live.ambiguous = true;
        unconfirmed_frame(channel, live).into_iter().collect()
    }
}

/// Every channel's unanswered own line. Pure: the caller passes the time.
#[derive(Debug, Default)]
pub struct OwnLineSlots {
    channels: HashMap<String, ChannelSlot>,
    next_seq: u64,
}

fn key(channel: &str) -> String {
    channel.trim_start_matches('#').to_lowercase()
}

impl OwnLineSlots {
    pub fn new() -> Self {
        Self::default()
    }

    /// Whether a line that started waiting at `since` may go now.
    pub fn gate_open(&self, channel: &str, since: Instant, now: Instant) -> bool {
        let live = self
            .channels
            .get(&key(channel))
            .and_then(|c| c.live.as_ref());
        live.is_none() || now.saturating_duration_since(since) >= GATE_WAIT
    }

    /// Whether a line is waiting on its answer in `channel`.
    pub fn has_live(&self, channel: &str) -> bool {
        self.channels
            .get(&key(channel))
            .is_some_and(|c| c.live.is_some())
    }

    /// Record a line about to be written. A line still unanswered there
    /// retires as "May not have posted". Returns the new line's number.
    pub fn begin(
        &mut self,
        channel: &str,
        local_id: Option<&str>,
        wire: &str,
        reply_parent_id: Option<&str>,
        now: Instant,
    ) -> (u64, Vec<Settled>) {
        let channel = key(channel);
        self.next_seq += 1;
        let seq = self.next_seq;
        let slot = self.channels.entry(channel.clone()).or_default();
        slot.retired
            .retain(|at| now.saturating_duration_since(*at) < ANSWER_WAIT);
        slot.accepted = None;
        let mut out = Vec::new();
        if let Some(old) = slot.live.take() {
            slot.retired.push(old.written_at);
            out.extend(retire_unanswered(&channel, old));
        }
        slot.live = Some(Entry {
            seq,
            local_id: local_id.filter(|id| !id.is_empty()).map(str::to_string),
            wire: wire.to_string(),
            reply_parent_id: reply_parent_id.map(str::to_string),
            written_at: now,
            ambiguous: false,
        });
        (seq, out)
    }

    /// The write of line `seq` failed: it never left, so it is forgotten.
    pub fn write_failed(&mut self, channel: &str, seq: u64) {
        if let Some(slot) = self.channels.get_mut(&key(channel)) {
            if slot.live.as_ref().is_some_and(|e| e.seq == seq) {
                slot.live = None;
            }
        }
    }

    /// A USERSTATE for `channel`. Only one carrying `id` answers a line.
    pub fn on_userstate(
        &mut self,
        channel: &str,
        message_id: Option<&str>,
        now: Instant,
    ) -> Vec<Settled> {
        let Some(message_id) = message_id.filter(|id| !id.is_empty()) else {
            return Vec::new();
        };
        let channel = key(channel);
        let Some(slot) = self.channels.get_mut(&channel) else {
            return Vec::new();
        };
        slot.retired
            .retain(|at| now.saturating_duration_since(*at) < ANSWER_WAIT);
        if slot.live.is_none() {
            if !slot.retired.is_empty() {
                slot.retired.remove(0);
            }
            return Vec::new();
        }
        if !slot.retired.is_empty() {
            return slot.explain_late_answer(&channel);
        }
        let entry = slot.live.take().expect("live");
        let mut out = Vec::new();
        if let Some(local_id) = &entry.local_id {
            out.push(Settled::Frame(OwnLineFrame::Accepted {
                channel: channel.clone(),
                local_id: local_id.clone(),
                message_id: message_id.to_string(),
                approved: false,
            }));
        }
        out.push(record(&channel, &entry));
        slot.accepted = Some((entry, message_id.to_string(), now));
        out
    }

    /// A NOTICE for `channel`. Only a refusal `msg-id` answers a line.
    /// `slow_wait_ms` reads a slow-mode refusal's wait from its words.
    pub fn on_notice(
        &mut self,
        channel: &str,
        code: &str,
        slow_wait_ms: impl FnOnce() -> Option<u64>,
        now: Instant,
    ) -> Vec<Settled> {
        let Some((kind, reason)) = refusal_of(code) else {
            return Vec::new();
        };
        let channel = key(channel);
        let Some(slot) = self.channels.get_mut(&channel) else {
            return Vec::new();
        };
        slot.retired
            .retain(|at| now.saturating_duration_since(*at) < ANSWER_WAIT);
        let (refused, overrides_message_id) = if let Some(live) = slot.live.as_ref() {
            if !slot.retired.is_empty() {
                return slot.explain_late_answer(&channel);
            }
            if live.ambiguous {
                slot.live = None;
                return Vec::new();
            }
            (slot.live.take().expect("live"), None)
        } else {
            match slot.accepted.take() {
                Some((entry, message_id, at))
                    if now.saturating_duration_since(at) < ACCEPT_OVERRIDE =>
                {
                    (entry, Some(message_id))
                }
                _ => {
                    if !slot.retired.is_empty() {
                        slot.retired.remove(0);
                    }
                    return Vec::new();
                }
            }
        };
        let text = typed_text(&refused.wire).to_string();
        let mut out = Vec::new();
        if let Some(local_id) = &refused.local_id {
            if kind == RefusalKind::Held {
                out.push(Settled::Held {
                    channel: channel.clone(),
                    local_id: local_id.clone(),
                    text: text.clone(),
                    reply: refused.reply_parent_id.is_some(),
                    wire: refused.wire.clone(),
                });
            }
            out.push(Settled::Frame(OwnLineFrame::Refused {
                channel: channel.clone(),
                local_id: local_id.clone(),
                kind,
                code: code.to_string(),
                reason: reason.to_string(),
                text,
                reply_parent_id: refused.reply_parent_id.clone(),
                slow_mode_wait_ms: if code == "msg_slowmode" {
                    slow_wait_ms()
                } else {
                    None
                },
                overrides_message_id,
            }));
        }
        out
    }

    /// Line `seq`'s answer wait ran out with no other line wanting the channel.
    pub fn expire(&mut self, channel: &str, seq: u64, now: Instant) -> Vec<Settled> {
        let channel = key(channel);
        let Some(slot) = self.channels.get_mut(&channel) else {
            return Vec::new();
        };
        match &slot.live {
            Some(e)
                if e.seq == seq && now.saturating_duration_since(e.written_at) >= ANSWER_WAIT => {}
            _ => return Vec::new(),
        }
        let entry = slot.live.take().expect("live");
        slot.retired.push(entry.written_at);
        retire_unanswered(&channel, entry)
    }

    /// The connection that wrote the lines is gone: none can be answered now.
    pub fn teardown(&mut self) -> Vec<Settled> {
        let mut out = Vec::new();
        for (channel, slot) in std::mem::take(&mut self.channels) {
            if let Some(entry) = slot.live {
                out.extend(retire_unanswered(&channel, entry));
            }
        }
        out
    }
}

fn record(channel: &str, entry: &Entry) -> Settled {
    Settled::Record {
        channel: channel.to_string(),
        wire: entry.wire.clone(),
    }
}

fn unconfirmed_frame(channel: &str, entry: &Entry) -> Option<Settled> {
    entry.local_id.as_ref().map(|local_id| {
        Settled::Frame(OwnLineFrame::Unconfirmed {
            channel: channel.to_string(),
            local_id: local_id.clone(),
        })
    })
}

fn retire_unanswered(channel: &str, entry: Entry) -> Vec<Settled> {
    let mut out = Vec::new();
    if !entry.ambiguous {
        out.extend(unconfirmed_frame(channel, &entry));
    }
    out.push(record(channel, &entry));
    out
}

static SLOTS: LazyLock<Mutex<OwnLineSlots>> = LazyLock::new(|| Mutex::new(OwnLineSlots::new()));
static ANSWERED: Notify = Notify::const_new();
static TURNS: LazyLock<Mutex<HashMap<String, Arc<tokio::sync::Mutex<()>>>>> =
    LazyLock::new(|| Mutex::new(HashMap::new()));

/// The process's slots, for the IRC connection.
pub fn with_slots<R>(f: impl FnOnce(&mut OwnLineSlots) -> R) -> R {
    let mut slots = SLOTS.lock().unwrap_or_else(|p| p.into_inner());
    let out = f(&mut slots);
    drop(slots);
    ANSWERED.notify_waiters();
    out
}

/// Wait for this line's turn in `channel`: one line at a time, each waiting
/// at most until `deadline` for the previous line's answer. The guard is held
/// until the line is recorded and written.
pub async fn wait_turn(channel: &str, deadline: Instant) -> tokio::sync::OwnedMutexGuard<()> {
    let turn = {
        let mut turns = TURNS.lock().unwrap_or_else(|p| p.into_inner());
        turns.entry(key(channel)).or_default().clone()
    };
    let guard = turn.lock_owned().await;
    let since = deadline.checked_sub(GATE_WAIT).unwrap_or(deadline);
    loop {
        let answered = ANSWERED.notified();
        tokio::pin!(answered);
        answered.as_mut().enable();
        if SLOTS
            .lock()
            .unwrap_or_else(|p| p.into_inner())
            .gate_open(channel, since, Instant::now())
        {
            break;
        }
        tokio::select! {
            _ = answered => {}
            _ = tokio::time::sleep_until(deadline) => {}
        }
    }
    guard
}

/// Where an own line is written: the IRC connection's writer, or a test's fake.
pub(crate) trait LineSink {
    fn send_line(
        &mut self,
        line: &str,
    ) -> impl std::future::Future<Output = std::io::Result<()>> + Send;
}

/// One own line on its way out.
#[derive(Debug, Clone, Copy)]
pub(crate) struct OwnLine<'a> {
    pub channel: &'a str,
    pub message: &'a str,
    pub reply_parent_id: Option<&'a str>,
    pub local_id: Option<&'a str>,
}

impl OwnLine<'_> {
    /// Slash commands other than /me are not chat lines and never wait.
    pub fn is_command(&self) -> bool {
        self.message.starts_with('/') && !self.message.starts_with("/me ")
    }

    fn privmsg(&self) -> String {
        match self.reply_parent_id {
            Some(parent) => format!(
                "@reply-parent-msg-id={} PRIVMSG #{} :{}\r\n",
                parent, self.channel, self.message
            ),
            None => format!("PRIVMSG #{} :{}\r\n", self.channel, self.message),
        }
    }
}

/// Writes one own line. A chat line first waits its turn in its channel
/// (before the writer lock), then enters the slot and is written under the
/// lock; a slash command is written at once. What the slot settled on the
/// way (a previous line retired unanswered) goes to `deliver`, whether the
/// write succeeds or not. Returns the chat line's number for its answer timer.
pub(crate) async fn write_own_line<W, WF, D, DF>(
    line: OwnLine<'_>,
    writer: WF,
    deliver: D,
) -> anyhow::Result<Option<u64>>
where
    W: LineSink,
    WF: std::future::Future<Output = Option<Arc<tokio::sync::Mutex<W>>>>,
    D: FnOnce(Vec<Settled>) -> DF,
    DF: std::future::Future<Output = ()>,
{
    let turn = if line.is_command() {
        None
    } else {
        Some(wait_turn(line.channel, Instant::now() + GATE_WAIT).await)
    };
    let writer = writer
        .await
        .ok_or_else(|| anyhow::anyhow!("IRC connection not established"))?;
    let mut w = writer.lock().await;
    let begun = turn.is_some().then(|| {
        with_slots(|s| {
            s.begin(
                line.channel,
                line.local_id,
                line.message,
                line.reply_parent_id,
                Instant::now(),
            )
        })
    });
    let written = w.send_line(&line.privmsg()).await;
    drop(w);
    let (seq, settled) = match begun {
        Some((seq, settled)) => (Some(seq), settled),
        None => (None, Vec::new()),
    };
    if written.is_err() {
        if let Some(seq) = seq {
            with_slots(|s| s.write_failed(line.channel, seq));
        }
    }
    drop(turn);
    deliver(settled).await;
    written?;
    Ok(seq)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn t0() -> Instant {
        Instant::now()
    }

    fn ms(n: u64) -> Duration {
        Duration::from_millis(n)
    }

    fn frames(out: &[Settled]) -> Vec<OwnLineFrame> {
        out.iter()
            .filter_map(|s| match s {
                Settled::Frame(f) => Some(f.clone()),
                _ => None,
            })
            .collect()
    }

    fn refused<'a>(local_id: &'a str, code: &'a str) -> impl Fn(&OwnLineFrame) -> bool + 'a {
        move |f| matches!(f, OwnLineFrame::Refused { local_id: id, code: c, .. } if id == local_id && c == code)
    }

    #[test]
    fn a_refusal_notice_answers_the_live_line_with_its_row_id() {
        let now = t0();
        let mut s = OwnLineSlots::new();
        s.begin("#room", Some("local-1"), "hello", None, now);
        let out = frames(&s.on_notice("room", "msg_ratelimit", || None, now + ms(300)));
        assert_eq!(out.len(), 1);
        assert!(refused("local-1", "msg_ratelimit")(&out[0]));
        assert!(
            matches!(&out[0], OwnLineFrame::Refused { kind: RefusalKind::Refused, reason, .. } if reason == "you are sending messages too quickly")
        );
        assert!(!s.has_live("room"));
    }

    #[test]
    fn msg_rejected_is_held_and_never_recorded() {
        let now = t0();
        let mut s = OwnLineSlots::new();
        s.begin("room", Some("local-h"), "checked", Some("parent"), now);
        let out = s.on_notice("room", "msg_rejected", || None, now + ms(200));
        assert!(
            matches!(&frames(&out)[0], OwnLineFrame::Refused { kind: RefusalKind::Held, local_id, .. } if local_id == "local-h")
        );
        assert!(out.iter().any(
            |o| matches!(o, Settled::Held { local_id, reply: true, .. } if local_id == "local-h")
        ));
        assert!(
            !out.iter().any(|o| matches!(o, Settled::Record { .. })),
            "a held line is not in chat"
        );
        assert_eq!(
            refusal_of("msg_rejected_mandatory"),
            Some((RefusalKind::Refused, "it has words this chat doesn't allow"))
        );
    }

    #[test]
    fn a_refused_line_leaves_no_record() {
        let now = t0();
        let mut s = OwnLineSlots::new();
        s.begin("room", Some("local-r"), "nope", None, now);
        let out = s.on_notice("room", "msg_duplicate", || None, now + ms(100));
        assert!(!out.iter().any(|o| matches!(o, Settled::Record { .. })));
    }

    #[test]
    fn a_userstate_without_id_leaves_the_line_and_one_with_id_accepts_it() {
        let now = t0();
        let mut s = OwnLineSlots::new();
        s.begin("room", Some("local-2"), "hi", None, now);
        assert!(s.on_userstate("room", None, now + ms(50)).is_empty());
        assert!(s.on_userstate("room", Some(""), now + ms(60)).is_empty());
        assert!(s.has_live("room"));
        let out = s.on_userstate("room", Some("real-2"), now + ms(150));
        assert_eq!(
            frames(&out),
            vec![OwnLineFrame::Accepted {
                channel: "room".into(),
                local_id: "local-2".into(),
                message_id: "real-2".into(),
                approved: false
            }]
        );
        assert!(out
            .iter()
            .any(|o| matches!(o, Settled::Record { wire, .. } if wire == "hi")));
        assert!(!s.has_live("room"));
    }

    #[test]
    fn a_duplicated_notice_yields_nothing_the_second_time() {
        let now = t0();
        let mut s = OwnLineSlots::new();
        s.begin("room", Some("local-3"), "x", None, now);
        assert_eq!(
            frames(&s.on_notice("room", "msg_ratelimit", || None, now + ms(100))).len(),
            1
        );
        assert!(s
            .on_notice("room", "msg_ratelimit", || None, now + ms(120))
            .is_empty());
    }

    #[test]
    fn a_second_notice_after_an_accept_and_a_newer_refusal_reaches_no_older_line() {
        let now = t0();
        let mut s = OwnLineSlots::new();
        s.begin("room", Some("local-a"), "a", None, now);
        s.on_userstate("room", Some("real-a"), now + ms(120));
        s.begin("room", Some("local-b"), "b", None, now + ms(300));
        let out = frames(&s.on_notice("room", "msg_ratelimit", || None, now + ms(500)));
        assert!(refused("local-b", "msg_ratelimit")(&out[0]));
        assert!(
            s.on_notice("room", "msg_ratelimit", || None, now + ms(600))
                .is_empty(),
            "line a stays posted"
        );
    }

    #[test]
    fn answers_after_a_line_retired_alone_do_nothing() {
        let now = t0();
        let mut s = OwnLineSlots::new();
        let (seq, _) = s.begin("room", Some("local-4"), "x", None, now);
        assert!(s.expire("room", seq, now + ms(9_999)).is_empty(), "not yet");
        let out = s.expire("room", seq, now + ANSWER_WAIT);
        assert_eq!(
            frames(&out),
            vec![OwnLineFrame::Unconfirmed {
                channel: "room".into(),
                local_id: "local-4".into()
            }]
        );
        assert!(
            out.iter().any(|o| matches!(o, Settled::Record { .. })),
            "it may be in chat"
        );
        assert!(
            s.expire("room", seq, now + ANSWER_WAIT + ms(1)).is_empty(),
            "single-shot"
        );
        assert!(s
            .on_notice("room", "msg_ratelimit", || None, now + ANSWER_WAIT + ms(10))
            .is_empty());
        assert!(s
            .on_userstate("room", Some("late"), now + ANSWER_WAIT + ms(20))
            .is_empty());
    }

    #[test]
    fn an_expiry_for_a_line_already_answered_or_replaced_does_nothing() {
        let now = t0();
        let mut s = OwnLineSlots::new();
        let (first, _) = s.begin("room", Some("local-5"), "x", None, now);
        s.begin("room", Some("local-6"), "y", None, now + ms(2_000));
        assert!(
            s.expire("room", first, now + ms(2_000) + ANSWER_WAIT)
                .is_empty(),
            "the old timer never retires the newer line"
        );
        assert!(s.has_live("room"));
    }

    #[test]
    fn a_failed_write_forgets_the_line() {
        let now = t0();
        let mut s = OwnLineSlots::new();
        let (seq, _) = s.begin("room", Some("local-7"), "x", None, now);
        s.write_failed("room", seq);
        assert!(!s.has_live("room"));
        assert!(s
            .on_notice("room", "msg_ratelimit", || None, now + ms(100))
            .is_empty());
    }

    #[test]
    fn teardown_marks_every_live_line_unconfirmed_once() {
        let now = t0();
        let mut s = OwnLineSlots::new();
        s.begin("a", Some("local-a"), "x", None, now);
        s.begin("b", Some("local-b"), "y", None, now);
        let mut out = frames(&s.teardown());
        out.sort_by(|x, y| x.local_id().cmp(y.local_id()));
        assert_eq!(
            out,
            vec![
                OwnLineFrame::Unconfirmed {
                    channel: "a".into(),
                    local_id: "local-a".into()
                },
                OwnLineFrame::Unconfirmed {
                    channel: "b".into(),
                    local_id: "local-b".into()
                },
            ]
        );
        assert!(s.teardown().is_empty());
    }

    #[test]
    fn the_next_line_retires_an_unanswered_one_as_unconfirmed() {
        let now = t0();
        let mut s = OwnLineSlots::new();
        s.begin("room", Some("local-1"), "one", None, now);
        assert!(!s.gate_open("room", now + ms(100), now + ms(1_999 + 100)));
        assert!(s.gate_open("room", now + ms(100), now + ms(2_100)));
        let (_, out) = s.begin("room", Some("local-2"), "two", None, now + ms(2_100));
        assert_eq!(
            frames(&out),
            vec![OwnLineFrame::Unconfirmed {
                channel: "room".into(),
                local_id: "local-1".into()
            }]
        );
    }

    #[test]
    fn a_late_notice_while_a_newer_line_is_live_marks_it_unconfirmed_not_refused() {
        let now = t0();
        let mut s = OwnLineSlots::new();
        s.begin("room", Some("local-1"), "one", None, now);
        s.begin("room", Some("local-2"), "two", None, now + ms(2_000));
        let out = frames(&s.on_notice("room", "msg_ratelimit", || None, now + ms(2_300)));
        assert_eq!(
            out,
            vec![OwnLineFrame::Unconfirmed {
                channel: "room".into(),
                local_id: "local-2".into()
            }]
        );
        assert!(s.has_live("room"), "line 2 stays live");
        assert_eq!(
            frames(&s.on_userstate("room", Some("real-2"), now + ms(2_400))),
            vec![OwnLineFrame::Accepted {
                channel: "room".into(),
                local_id: "local-2".into(),
                message_id: "real-2".into(),
                approved: false
            }],
            "the late notice was line 1's, so this answer is line 2's own"
        );
        assert!(!s.has_live("room"));
    }

    #[test]
    fn the_ledger_is_drained_by_the_answers_it_explains() {
        let now = t0();
        let mut s = OwnLineSlots::new();
        s.begin("room", Some("local-1"), "one", None, now);
        let (_, retired) = s.begin("room", Some("local-2"), "two", None, now + ms(2_000));
        assert_eq!(frames(&retired).len(), 1, "line 1 retires unconfirmed");
        let late = frames(&s.on_userstate("room", Some("real-1"), now + ms(2_100)));
        assert_eq!(
            late,
            vec![OwnLineFrame::Unconfirmed {
                channel: "room".into(),
                local_id: "local-2".into()
            }]
        );
        assert!(
            !s.gate_open("room", now + ms(2_150), now + ms(2_150)),
            "an ambiguous live line still holds the gate until its own answer lands"
        );
        let own = s.on_userstate("room", Some("real-2"), now + ms(2_200));
        assert!(
            s.gate_open("room", now + ms(2_150), now + ms(2_200)),
            "the gate opens once line 2's own answer clears the slot"
        );
        assert!(
            matches!(&frames(&own)[..], [OwnLineFrame::Accepted { local_id, message_id, .. }]
            if local_id == "local-2" && message_id == "real-2")
        );
        assert!(own
            .iter()
            .any(|o| matches!(o, Settled::Record { wire, .. } if wire == "two")));
        let (_, before_three) = s.begin("room", Some("local-3"), "three", None, now + ms(2_300));
        assert!(frames(&before_three).is_empty(), "line 3 retires nothing");
        assert!(s.has_live("room"), "line 3 is live");
        let third = frames(&s.on_userstate("room", Some("real-3"), now + ms(2_400)));
        assert!(
            matches!(&third[..], [OwnLineFrame::Accepted { local_id, .. }] if local_id == "local-3")
        );
    }

    #[test]
    fn an_ambiguous_live_line_holds_the_gate_until_its_refusal_clears_it() {
        let now = t0();
        let mut s = OwnLineSlots::new();
        s.begin("room", Some("local-1"), "one", None, now);
        s.begin("room", Some("local-2"), "two", None, now + ms(2_000));
        let late = frames(&s.on_userstate("room", Some("real-1"), now + ms(2_100)));
        assert_eq!(
            late,
            vec![OwnLineFrame::Unconfirmed {
                channel: "room".into(),
                local_id: "local-2".into()
            }]
        );
        assert!(
            !s.gate_open("room", now + ms(2_050), now + ms(2_100)),
            "ambiguous line 2 still holds the gate before the 2 s cap"
        );
        let refused_two = s.on_notice("room", "msg_ratelimit", || None, now + ms(2_200));
        assert!(refused_two.is_empty(), "{refused_two:?}");
        assert!(!s.has_live("room"));
        assert!(s.gate_open("room", now + ms(2_050), now + ms(2_200)));
        s.begin("room", Some("local-3"), "three", None, now + ms(2_200));
        let third = frames(&s.on_userstate("room", Some("real-3"), now + ms(2_300)));
        assert_eq!(
            third,
            vec![OwnLineFrame::Accepted {
                channel: "room".into(),
                local_id: "local-3".into(),
                message_id: "real-3".into(),
                approved: false,
            }]
        );
    }

    #[test]
    fn retiring_an_ambiguous_line_at_the_cap_still_accounts_for_its_late_answer() {
        let now = t0();

        let mut s = OwnLineSlots::new();
        s.begin("room", Some("local-1"), "one", None, now);
        s.begin("room", Some("local-2"), "two", None, now + ms(2_000));
        assert_eq!(
            frames(&s.on_userstate("room", Some("real-1"), now + ms(2_100))),
            vec![OwnLineFrame::Unconfirmed {
                channel: "room".into(),
                local_id: "local-2".into()
            }]
        );
        assert!(s.gate_open("room", now + ms(2_100), now + ms(4_100)));
        let (_, retired_two) = s.begin("room", Some("local-3"), "three", None, now + ms(4_100));
        assert!(
            frames(&retired_two).is_empty(),
            "no duplicate unconfirmed frame for line 2"
        );
        let late_refusal = frames(&s.on_notice("room", "msg_ratelimit", || None, now + ms(4_200)));
        assert_eq!(
            late_refusal,
            vec![OwnLineFrame::Unconfirmed {
                channel: "room".into(),
                local_id: "local-3".into()
            }],
            "line 2's late refusal must not refuse line 3"
        );
        let own_three = frames(&s.on_userstate("room", Some("real-3"), now + ms(4_300)));
        assert_eq!(
            own_three,
            vec![OwnLineFrame::Accepted {
                channel: "room".into(),
                local_id: "local-3".into(),
                message_id: "real-3".into(),
                approved: false,
            }]
        );

        let mut s = OwnLineSlots::new();
        s.begin("room", Some("local-1"), "one", None, now);
        s.begin("room", Some("local-2"), "two", None, now + ms(2_000));
        assert_eq!(
            frames(&s.on_userstate("room", Some("real-1"), now + ms(2_100))),
            vec![OwnLineFrame::Unconfirmed {
                channel: "room".into(),
                local_id: "local-2".into()
            }]
        );
        let (_, retired_two) = s.begin("room", Some("local-3"), "three", None, now + ms(4_100));
        assert!(
            frames(&retired_two).is_empty(),
            "no duplicate unconfirmed frame for line 2"
        );
        let late_accept = frames(&s.on_userstate("room", Some("real-2"), now + ms(4_200)));
        assert_eq!(
            late_accept,
            vec![OwnLineFrame::Unconfirmed {
                channel: "room".into(),
                local_id: "local-3".into()
            }],
            "line 2's late userstate must not stamp line 3 with real-2"
        );
        let own_three = frames(&s.on_userstate("room", Some("real-3"), now + ms(4_300)));
        assert_eq!(
            own_three,
            vec![OwnLineFrame::Accepted {
                channel: "room".into(),
                local_id: "local-3".into(),
                message_id: "real-3".into(),
                approved: false,
            }]
        );
    }

    #[test]
    fn a_late_answer_while_nothing_is_live_drains_the_retired_ledger() {
        let now = t0();
        let mut s = OwnLineSlots::new();
        s.begin("room", Some("local-1"), "one", None, now);
        let (seq2, _) = s.begin("room", Some("local-2"), "two", None, now + ms(2_000));
        s.write_failed("room", seq2);
        assert!(!s.has_live("room"));
        assert!(s
            .on_userstate("room", Some("real-1"), now + ms(2_100))
            .is_empty());
        s.begin("room", Some("local-3"), "three", None, now + ms(2_200));
        let third = frames(&s.on_userstate("room", Some("real-3"), now + ms(2_300)));
        assert!(
            matches!(&third[..], [OwnLineFrame::Accepted { local_id, message_id, .. }]
                if local_id == "local-3" && message_id == "real-3"),
            "late userstate after write_failed drained retired: {third:?}"
        );

        let mut s = OwnLineSlots::new();
        s.begin("room", Some("local-1"), "one", None, now);
        let (seq2, _) = s.begin("room", Some("local-2"), "two", None, now + ms(2_000));
        s.write_failed("room", seq2);
        assert!(s
            .on_notice("room", "msg_ratelimit", || None, now + ms(2_100))
            .is_empty());
        s.begin("room", Some("local-3"), "three", None, now + ms(2_200));
        let third = frames(&s.on_userstate("room", Some("real-3"), now + ms(2_300)));
        assert!(
            matches!(&third[..], [OwnLineFrame::Accepted { local_id, message_id, .. }]
                if local_id == "local-3" && message_id == "real-3"),
            "late notice after write_failed drained retired: {third:?}"
        );
    }

    #[test]
    fn a_refusal_on_the_ambiguous_path_is_never_recorded() {
        let now = t0();
        let mut s = OwnLineSlots::new();
        s.begin("room", Some("local-1"), "one", None, now);
        s.begin("room", Some("local-2"), "two", None, now + ms(2_000));
        s.on_notice("room", "msg_ratelimit", || None, now + ms(2_100));
        let out = s.on_notice("room", "msg_ratelimit", || None, now + ms(2_200));
        assert!(out.is_empty(), "{out:?}");
        assert!(!s.has_live("room"));
    }

    #[test]
    fn a_userstate_while_a_retired_line_may_still_answer_marks_the_newer_row_unconfirmed() {
        let now = t0();
        let mut s = OwnLineSlots::new();
        s.begin("room", Some("local-1"), "one", None, now);
        s.begin("room", Some("local-2"), "two", None, now + ms(2_000));
        let out = frames(&s.on_userstate("room", Some("whose"), now + ms(2_200)));
        assert_eq!(
            out,
            vec![OwnLineFrame::Unconfirmed {
                channel: "room".into(),
                local_id: "local-2".into()
            }]
        );
        assert!(s.has_live("room"));
    }

    #[test]
    fn a_refusal_soon_after_an_accept_overrides_it_and_a_late_one_does_not() {
        let now = t0();
        let mut s = OwnLineSlots::new();
        s.begin("room", Some("local-1"), "one", None, now);
        s.on_userstate("room", Some("real-1"), now + ms(150));
        let out = frames(&s.on_notice("room", "msg_ratelimit", || None, now + ms(650)));
        assert!(
            refused("local-1", "msg_ratelimit")(&out[0]),
            "500 ms after the accept the refusal wins"
        );
        assert!(
            matches!(&out[0], OwnLineFrame::Refused { overrides_message_id: Some(id), .. } if id == "real-1"),
            "the refusal names the id the accept stamped"
        );
        assert_eq!(out[0].to_json()["message_id"], "real-1");

        let mut s = OwnLineSlots::new();
        s.begin("room", Some("local-1"), "one", None, now);
        s.on_userstate("room", Some("real-1"), now + ms(150));
        assert!(s
            .on_notice("room", "msg_ratelimit", || None, now + ms(150 + 2_100))
            .is_empty());
    }

    #[test]
    fn the_typed_text_and_slow_mode_wait_ride_the_frame() {
        let now = t0();
        let mut s = OwnLineSlots::new();
        s.begin(
            "room",
            Some("local-s"),
            &format!("again{DUPLICATE_BYPASS_SUFFIX}"),
            Some("p1"),
            now,
        );
        let out = frames(&s.on_notice("room", "msg_slowmode", || Some(7_000), now + ms(100)));
        assert!(matches!(
            &out[0],
            OwnLineFrame::Refused { text, slow_mode_wait_ms: Some(7_000), reply_parent_id: Some(p), .. } if text == "again" && p == "p1"
        ));
        let json = out[0].to_json();
        assert_eq!(json["type"], "OWN_LINE_REFUSED");
        assert_eq!(json["slow_mode_wait_ms"], 7_000);
        assert_eq!(json["text"], "again");

        s.begin("room", Some("local-t"), "x", None, now + ms(200));
        let out = frames(&s.on_notice("room", "msg_ratelimit", || Some(1), now + ms(300)));
        assert!(out[0].to_json().get("slow_mode_wait_ms").is_none());
    }

    #[test]
    fn other_notices_and_other_channels_change_nothing() {
        let now = t0();
        let mut s = OwnLineSlots::new();
        s.begin("room", Some("local-1"), "x", None, now);
        assert!(s
            .on_notice("room", "slow_on", || None, now + ms(100))
            .is_empty());
        assert!(s
            .on_notice("other", "msg_ratelimit", || None, now + ms(100))
            .is_empty());
        assert!(s
            .on_userstate("other", Some("id"), now + ms(100))
            .is_empty());
        assert!(s.has_live("room"));
    }

    #[test]
    fn a_line_with_no_row_id_still_takes_the_slot_but_sends_no_frame() {
        let now = t0();
        let mut s = OwnLineSlots::new();
        s.begin("room", None, "x", None, now);
        assert!(s.has_live("room"));
        assert!(frames(&s.on_notice("room", "msg_ratelimit", || None, now + ms(100))).is_empty());
        assert!(!s.has_live("room"));
    }

    #[tokio::test(start_paused = true)]
    async fn a_second_line_waits_for_the_answer_and_a_third_never_waits_more_than_2_s() {
        let channel = "gate-test-room";
        let start = Instant::now();
        with_slots(|s| s.begin(channel, Some("local-1"), "one", None, start));

        let early = tokio::spawn(async move {
            let _turn = wait_turn(channel, Instant::now() + GATE_WAIT).await;
            Instant::now()
        });
        tokio::time::sleep(ms(150)).await;
        with_slots(|s| s.on_userstate(channel, Some("real-1"), Instant::now()));
        let went = early.await.unwrap();
        assert_eq!(
            went.duration_since(start),
            ms(150),
            "the second line goes as the answer lands"
        );

        with_slots(|s| s.begin(channel, Some("local-2"), "two", None, Instant::now()));
        let arrived = Instant::now();
        let second = tokio::spawn(async move {
            let _turn = wait_turn(channel, Instant::now() + GATE_WAIT).await;
            with_slots(|s| s.begin(channel, Some("local-3"), "three", None, Instant::now()));
            Instant::now()
        });
        tokio::time::sleep(ms(10)).await;
        let third = tokio::spawn(async move {
            let _turn = wait_turn(channel, Instant::now() + GATE_WAIT).await;
            Instant::now()
        });
        let second_went = second.await.unwrap();
        assert_eq!(
            second_went.duration_since(arrived),
            GATE_WAIT,
            "nothing answered: it goes at 2 s"
        );
        let third_went = third.await.unwrap();
        assert!(
            third_went.duration_since(arrived + ms(10)) <= GATE_WAIT,
            "waits never chain"
        );
        with_slots(|s| s.channels.remove(channel));
    }

    #[test]
    fn the_tail_is_stripped_from_the_typed_text() {
        assert_eq!(
            typed_text(&format!("same{DUPLICATE_BYPASS_SUFFIX}")),
            "same"
        );
        assert_eq!(typed_text("plain"), "plain");
    }

    struct FakeWire {
        lines: Vec<String>,
        fail: bool,
    }

    impl LineSink for FakeWire {
        fn send_line(
            &mut self,
            line: &str,
        ) -> impl std::future::Future<Output = std::io::Result<()>> + Send {
            self.lines.push(line.to_string());
            let fail = self.fail;
            async move {
                if fail {
                    Err(std::io::Error::other("socket closed"))
                } else {
                    Ok(())
                }
            }
        }
    }

    type Delivered = Arc<Mutex<Vec<Settled>>>;

    fn wire(fail: bool) -> Arc<tokio::sync::Mutex<FakeWire>> {
        Arc::new(tokio::sync::Mutex::new(FakeWire {
            lines: Vec::new(),
            fail,
        }))
    }

    async fn write(
        writer: &Arc<tokio::sync::Mutex<FakeWire>>,
        delivered: &Delivered,
        channel: &'static str,
        message: &'static str,
    ) -> anyhow::Result<Option<u64>> {
        let writer = writer.clone();
        let delivered = delivered.clone();
        write_own_line(
            OwnLine {
                channel,
                message,
                reply_parent_id: None,
                local_id: Some("local-w"),
            },
            async move { Some(writer) },
            |settled| async move { delivered.lock().unwrap().extend(settled) },
        )
        .await
    }

    #[tokio::test(start_paused = true)]
    async fn a_slash_command_never_waits_and_never_enters_the_slot() {
        let channel = "write-command-room";
        with_slots(|s| s.begin(channel, Some("local-0"), "pending", None, Instant::now()));
        let (writer, delivered) = (wire(false), Delivered::default());
        let started = Instant::now();
        for cmd in ["/mods", "/clear", "/ban someone"] {
            let seq = write(&writer, &delivered, channel, cmd).await.unwrap();
            assert_eq!(seq, None, "{cmd} skips the slot");
        }
        assert_eq!(Instant::now(), started, "no wait for slash commands");
        assert_eq!(
            writer.lock().await.lines,
            vec![
                "PRIVMSG #write-command-room :/mods\r\n",
                "PRIVMSG #write-command-room :/clear\r\n",
                "PRIVMSG #write-command-room :/ban someone\r\n",
            ]
        );
        assert!(
            delivered.lock().unwrap().is_empty(),
            "the pending line is untouched"
        );

        let me_sending = {
            let (writer, delivered) = (writer.clone(), delivered.clone());
            tokio::spawn(async move { write(&writer, &delivered, channel, "/me hello").await })
        };
        tokio::time::sleep(ms(200)).await;
        assert_eq!(writer.lock().await.lines.len(), 3, "/me waits on the gate");
        with_slots(|s| s.on_userstate(channel, Some("real-0"), Instant::now()));
        let me_seq = me_sending.await.unwrap().unwrap();
        assert!(me_seq.is_some(), "/me enters the slot");
        assert_eq!(
            writer.lock().await.lines.last().map(String::as_str),
            Some("PRIVMSG #write-command-room :/me hello\r\n")
        );
        with_slots(|s| s.channels.remove(channel));
    }

    #[tokio::test(start_paused = true)]
    async fn a_chat_line_waits_for_its_turn_before_the_writer_lock() {
        let channel = "write-wait-room";
        with_slots(|s| s.begin(channel, Some("local-0"), "pending", None, Instant::now()));
        let (writer, delivered) = (wire(false), Delivered::default());
        let sending = {
            let (writer, delivered) = (writer.clone(), delivered.clone());
            tokio::spawn(async move { write(&writer, &delivered, channel, "hello").await })
        };
        tokio::time::sleep(ms(500)).await;
        {
            let held = writer
                .try_lock()
                .expect("the waiting line does not hold the writer");
            assert!(held.lines.is_empty(), "nothing written while it waits");
        }
        with_slots(|s| s.on_userstate(channel, Some("real-0"), Instant::now()));
        let seq = sending.await.unwrap().unwrap();
        assert!(seq.is_some());
        assert_eq!(
            writer.lock().await.lines,
            vec!["PRIVMSG #write-wait-room :hello\r\n"]
        );
        assert!(with_slots(|s| s.has_live(channel)));
        with_slots(|s| s.channels.remove(channel));
    }

    #[tokio::test(start_paused = true)]
    async fn a_failed_write_still_delivers_the_previous_lines_settlement() {
        let channel = "write-fail-room";
        with_slots(|s| s.begin(channel, Some("local-0"), "unanswered", None, Instant::now()));
        let (writer, delivered) = (wire(true), Delivered::default());
        let result = write(&writer, &delivered, channel, "lost").await;
        assert!(result.is_err());
        let settled = delivered.lock().unwrap();
        let got = frames(&settled);
        assert_eq!(
            got,
            vec![OwnLineFrame::Unconfirmed {
                channel: channel.into(),
                local_id: "local-0".into()
            }],
            "the line it retired still reads May not have posted"
        );
        assert!(
            settled
                .iter()
                .any(|s| matches!(s, Settled::Record { wire, .. } if wire == "unanswered")),
            "the retired line is also recorded"
        );
        assert!(
            !with_slots(|s| s.has_live(channel)),
            "the failed line is forgotten"
        );
        with_slots(|s| s.channels.remove(channel));
    }
}
