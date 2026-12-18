//! The watched stream's pulse for the phones' widget dock (DOCK.md slice 2, P1 to P7): viewers
//! sampled once a minute into a two-hour line, the chat's messages a minute, and the room's top
//! emotes of the last minute (read from [`emote_moment`], which already tallies every platform
//! by distinct chatters).
//!
//! Only watched rooms cost anything. A surface (the iPhone's dock, an Android dock) declares the
//! rooms it shows with [`stream_pulse_watch`], replacing its whole set each time (the newest
//! `seq` wins, so a late answer never undoes a newer one). With nothing watched, the chat hot path
//! returns after one atomic load. A room nobody watches any more keeps its line for
//! [`KEEP_AFTER_MS`], so a quick re-open does not start the line again.
//!
//! Every way in names a room by the chat room key ([`emote_moment::room_key`]: a Twitch login
//! bare, any other platform composite, lowercased), so viewers from the polls and rows from the
//! chat meet on one key.
//!
//! Viewers come from every poll answer, changed or not: Twitch from `channel_state`'s batched
//! poll, the other platforms from `chat_dock_live`'s checks (the pulse declares its rooms there as
//! a core strip, so the poller covers a channel only the player shows). A missing answer carries
//! the last count for [`STALE_MS`]; a known offline answer ends it; a new broadcast (a new
//! `started_at`, or offline to live) starts the line again.
//!
//! A ticker runs only while a room is watched; every [`TICK`] it rebuilds each watched room's
//! view and sends `stream-pulse://changed` for the ones that changed. `seq` grows with each send,
//! so a shell applies a read only when it is newer than the event it holds.

use std::collections::{HashMap, HashSet, VecDeque};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Mutex, MutexGuard, OnceLock};
use std::time::Duration;

use serde::{Deserialize, Serialize};
use sn_i18n::FluentValue;

use crate::models::chat_layout::ChatMessage;
use crate::rt::AppHandle;
use crate::services::chat_rules::F_SYSTEM;
use crate::services::count_text::compact;
use crate::services::emote_moment;
use crate::services::i18n::{t, t_args};
use crate::services::providers::key::{is_provider_id, strip_own_prefix};

/// Tauri event carrying a [`PulseView`] whenever a watched room's pulse changes.
pub const EVENT: &str = "stream-pulse://changed";

/// One minute.
const MINUTE_MS: i64 = 60_000;
/// Minutes the viewer line keeps (two hours).
pub const SLOTS: usize = 120;
/// How long a room's line is kept after its last watcher leaves.
pub const KEEP_AFTER_MS: i64 = 10 * MINUTE_MS;
/// How long a count is carried forward with no new answer.
pub const STALE_MS: i64 = 10 * MINUTE_MS;
/// How often watched rooms are looked at.
const TICK: Duration = Duration::from_secs(5);
/// Emotes on the board.
pub const BOARD: usize = 5;
/// Rooms one surface may watch.
const MAX_ROOMS: usize = 8;

static ANY: AtomicBool = AtomicBool::new(false);
static TICKING: AtomicBool = AtomicBool::new(false);
static SEQ: AtomicU64 = AtomicU64::new(0);

/// A viewer answer from a poll.
#[derive(Clone, Debug, PartialEq)]
pub enum Viewers {
    /// Live, with the count when the platform gave one, and the broadcast's start when known.
    Live(Option<u64>, Option<String>),
    /// Known offline.
    Offline,
    /// The poll said nothing about it (Helix leaves a channel out for a beat).
    Unknown,
}

/// A room a surface shows, as the chat joined it.
#[derive(Deserialize, Serialize, Clone, Debug, PartialEq)]
pub struct PulseRoom {
    pub provider: String,
    pub channel: String,
}

/// One emote on the board.
#[derive(Serialize, Clone, Debug, PartialEq)]
pub struct PulseEmote {
    pub name: String,
    pub url: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub id: Option<String>,
    pub chatters: u32,
    /// "12" or "1.2K".
    pub count_words: String,
}

/// A room's pulse as the dock draws it. Every word is ready to show.
#[derive(Serialize, Clone, Debug, PartialEq)]
pub struct PulseView {
    pub provider: String,
    pub channel: String,
    pub seq: u64,
    pub live: bool,
    pub viewers: Option<u64>,
    /// "12.4K watching".
    pub viewers_words: Option<String>,
    pub chat_per_min: u32,
    /// "Chat 96 a minute", "Chat is quiet".
    pub chat_words: String,
    /// One slot a minute, oldest first, at most [`SLOTS`]; empty slots are unknown.
    pub line: Vec<Option<u64>>,
    /// "Last 40 min", or what the line is waiting for.
    pub span_words: String,
    /// `up`, `down` or `flat`.
    pub trend: String,
    /// "Peak 14.1K" over this broadcast.
    pub peak_words: Option<String>,
    pub emotes: Vec<PulseEmote>,
    /// A quiet board's line, once it has shown emotes.
    pub board_words: Option<String>,
    /// Live pulse has nothing to show yet (it folds out until it does).
    pub pulse_idle: bool,
    /// The board has shown no emote this watch and chat is still (it folds out until either).
    pub board_idle: bool,
    /// What VoiceOver reads for the pulse and for the board.
    pub pulse_spoken: String,
    pub board_spoken: String,
}

#[derive(Default)]
struct Room {
    provider: String,
    channel: String,
    line: VecDeque<Option<u64>>,
    /// The minute (since the clock's start) the line's last slot is for.
    slot_minute: i64,
    last_count: Option<u64>,
    last_answer_ms: i64,
    live: bool,
    started_at: Option<String>,
    peak: u64,
    /// Messages per second over the last minute: (second, count).
    chat: VecDeque<(i64, u32)>,
    had_emotes: bool,
    /// When the last watcher left; `None` while watched.
    left_at: Option<i64>,
    shown: Option<PulseView>,
}

#[derive(Default)]
struct Pulse {
    rooms: HashMap<String, Room>,
    /// Each surface's rooms and the newest declaration's number.
    surfaces: HashMap<String, (u64, Vec<PulseRoom>)>,
}

fn pulse() -> MutexGuard<'static, Pulse> {
    static PULSE: OnceLock<Mutex<Pulse>> = OnceLock::new();
    PULSE.get_or_init(|| Mutex::new(Pulse::default())).lock().unwrap_or_else(|e| e.into_inner())
}

/// The room key both the chat and the polls use.
pub fn key_of(provider: &str, channel: &str) -> String {
    emote_moment::room_key(provider, channel)
}

/// Record one chat row. Called for every recorded row; returns at once unless a room is watched.
pub fn on_row(channel_key: &str, msg: &ChatMessage, flags: u32) {
    if !ANY.load(Ordering::Acquire) {
        return;
    }
    if channel_key.is_empty() || flags & F_SYSTEM != 0 || emote_moment::is_history(msg) {
        return;
    }
    count_row(&mut pulse(), channel_key, emote_moment::now_ms());
}

fn count_row(p: &mut Pulse, key: &str, now: i64) {
    let Some(room) = p.rooms.get_mut(key) else { return };
    let second = now / 1_000;
    match room.chat.back_mut() {
        Some((s, n)) if *s == second => *n += 1,
        _ => room.chat.push_back((second, 1)),
    }
    trim_chat(room, now);
}

fn trim_chat(room: &mut Room, now: i64) {
    let since = (now - MINUTE_MS) / 1_000;
    while room.chat.front().is_some_and(|(s, _)| *s <= since) {
        room.chat.pop_front();
    }
}

/// A poll's viewer answer for a channel. Returns at once unless a room is watched.
pub fn note_viewers(provider: &str, login: &str, answer: Viewers) {
    if !ANY.load(Ordering::Acquire) {
        return;
    }
    let key = key_of(provider, login);
    note_at(&mut pulse(), &key, answer, emote_moment::now_ms());
}

fn note_at(p: &mut Pulse, key: &str, answer: Viewers, now: i64) {
    let Some(room) = p.rooms.get_mut(key) else { return };
    match answer {
        Viewers::Unknown => {}
        Viewers::Offline => {
            room.live = false;
            room.last_count = None;
        }
        Viewers::Live(count, started_at) => {
            // A new broadcast starts the line again.
            let new_start = started_at.is_some() && room.started_at.is_some() && started_at != room.started_at;
            if new_start || !room.live {
                if room.live || room.line.iter().any(Option::is_some) {
                    room.line.clear();
                    room.peak = 0;
                }
            }
            room.live = true;
            if started_at.is_some() {
                room.started_at = started_at;
            }
            if let Some(count) = count {
                room.last_count = Some(count);
                room.last_answer_ms = now;
                room.peak = room.peak.max(count);
                roll(room, now);
                if let Some(slot) = room.line.back_mut() {
                    *slot = Some(count);
                }
            }
        }
    }
}

/// Bring the line up to the current minute, each new slot carrying the last count while it is
/// fresh and the room is live.
fn roll(room: &mut Room, now: i64) {
    let minute = now / MINUTE_MS;
    if room.line.is_empty() {
        room.slot_minute = minute;
        room.line.push_back(None);
    }
    // A long gap starts no more than a full line of slots.
    if minute - room.slot_minute > SLOTS as i64 {
        room.slot_minute = minute - SLOTS as i64;
    }
    while room.slot_minute < minute {
        room.slot_minute += 1;
        let carry = (room.live && now - room.last_answer_ms < STALE_MS).then_some(room.last_count).flatten();
        room.line.push_back(carry);
        while room.line.len() > SLOTS {
            room.line.pop_front();
        }
    }
}

fn mean(slots: &[Option<u64>]) -> Option<f64> {
    let known: Vec<u64> = slots.iter().copied().flatten().collect();
    (!known.is_empty()).then(|| known.iter().sum::<u64>() as f64 / known.len() as f64)
}

/// `up`, `down` or `flat`: the last five minutes against the five before, 3% either way.
pub fn trend_of(line: &[Option<u64>]) -> &'static str {
    if line.len() < 6 {
        return "flat";
    }
    let end = line.len();
    let recent = &line[end.saturating_sub(5)..end];
    let before = &line[end.saturating_sub(10)..end.saturating_sub(5)];
    match (mean(recent), mean(before)) {
        (Some(r), Some(b)) if b > 0.0 && r >= b * 1.03 => "up",
        (Some(r), Some(b)) if b > 0.0 && r <= b * 0.97 => "down",
        _ => "flat",
    }
}

/// "Last 40 min", "Last 1 hr 20 min", or what a line with under two points is waiting for.
pub fn span_words(line: &[Option<u64>]) -> String {
    let Some(first) = line.iter().position(Option::is_some) else {
        return t("rs-stream-pulse-span-waiting-viewers");
    };
    let minutes = line.len() - first;
    if line.iter().filter(|s| s.is_some()).count() < 2 || minutes < 2 {
        return t("rs-stream-pulse-span-starts-soon");
    }
    match (minutes / 60, minutes % 60) {
        (0, m) => t_args("rs-stream-pulse-span-min", &[("minutes", FluentValue::from(m as i64))]),
        (h, 0) => t_args("rs-stream-pulse-span-hr", &[("hours", FluentValue::from(h as i64))]),
        (h, m) => t_args(
            "rs-stream-pulse-span-hr-min",
            &[("hours", FluentValue::from(h as i64)), ("minutes", FluentValue::from(m as i64))],
        ),
    }
}

/// "Chat 96 a minute", or a quiet chat's line.
pub fn chat_words(per_min: u32) -> String {
    match per_min {
        0 => t("rs-stream-pulse-chat-quiet"),
        n => {
            let rate = compact(u64::from(n));
            t_args("rs-stream-pulse-chat-rate", &[("rate", FluentValue::from(rate.as_str()))])
        }
    }
}

fn view_of(room: &mut Room, now: i64) -> PulseView {
    roll(room, now);
    trim_chat(room, now);
    let line: Vec<Option<u64>> = room.line.iter().copied().collect();
    let viewers = room.live.then_some(room.last_count).flatten().filter(|_| now - room.last_answer_ms < STALE_MS);
    let chat_per_min: u32 = room.chat.iter().map(|(_, n)| *n).sum();
    let key = key_of(&room.provider, &room.channel);
    let emotes: Vec<PulseEmote> = emote_moment::top(&key, BOARD)
        .into_iter()
        .map(|(e, chatters)| PulseEmote {
            name: e.name,
            url: e.url,
            id: e.id,
            chatters: chatters as u32,
            count_words: compact(chatters as u64),
        })
        .collect();
    room.had_emotes |= !emotes.is_empty();
    let trend = trend_of(&line);
    let viewers_words = viewers.map(|v| {
        let count = compact(v);
        t_args("rs-stream-pulse-watching", &[("count", FluentValue::from(count.as_str()))])
    });
    let peak_words = (room.peak > 0).then(|| {
        let count = compact(room.peak);
        t_args("rs-stream-pulse-peak", &[("count", FluentValue::from(count.as_str()))])
    });
    let chat = chat_words(chat_per_min);
    let pulse_spoken = match (&viewers_words, &peak_words) {
        (Some(v), Some(p)) => t_args(
            "rs-stream-pulse-spoken-with-peak",
            &[
                ("trend", FluentValue::from(trend)),
                ("viewers", FluentValue::from(v.as_str())),
                ("peak", FluentValue::from(p.as_str())),
                ("chat", FluentValue::from(chat.as_str())),
            ],
        ),
        (Some(v), None) => t_args(
            "rs-stream-pulse-spoken-no-peak",
            &[
                ("trend", FluentValue::from(trend)),
                ("viewers", FluentValue::from(v.as_str())),
                ("chat", FluentValue::from(chat.as_str())),
            ],
        ),
        (None, _) => t_args("rs-stream-pulse-spoken-chat-only", &[("chat", FluentValue::from(chat.as_str()))]),
    };
    let board_words = (room.had_emotes && emotes.is_empty()).then(|| t("rs-stream-pulse-board-quiet"));
    let board_spoken = if emotes.is_empty() {
        board_words.clone().unwrap_or_else(|| t("rs-stream-pulse-board-empty"))
    } else {
        let parts: Vec<String> = emotes
            .iter()
            .map(|e| {
                t_args(
                    "rs-stream-pulse-board-emote-item",
                    &[
                        ("name", FluentValue::from(e.name.as_str())),
                        ("shown", FluentValue::from(e.count_words.as_str())),
                        ("count", FluentValue::from(i64::from(e.chatters))),
                    ],
                )
            })
            .collect();
        let items = parts.join("; ");
        t_args("rs-stream-pulse-board-spoken", &[("items", FluentValue::from(items.as_str()))])
    };
    PulseView {
        provider: room.provider.clone(),
        channel: room.channel.clone(),
        seq: room.shown.as_ref().map_or(0, |v| v.seq),
        live: room.live,
        viewers,
        viewers_words,
        chat_per_min,
        chat_words: chat,
        span_words: span_words(&line),
        trend: trend.to_string(),
        peak_words,
        line,
        emotes,
        board_words,
        pulse_idle: viewers.is_none() && chat_per_min == 0 && room.line.iter().all(Option::is_none),
        // The board carries chat's pace too, so a moving chat shows it before the first emote.
        board_idle: !room.had_emotes && chat_per_min == 0,
        pulse_spoken,
        board_spoken,
    }
}

/// The view of a room when it changed since it was last sent (with a new `seq`).
fn refresh(room: &mut Room, now: i64) -> Option<PulseView> {
    let mut view = view_of(room, now);
    let same = room.shown.as_ref().is_some_and(|shown| {
        let mut a = shown.clone();
        a.seq = 0;
        let mut b = view.clone();
        b.seq = 0;
        a == b
    });
    if same {
        return None;
    }
    view.seq = SEQ.fetch_add(1, Ordering::AcqRel) + 1;
    room.shown = Some(view.clone());
    Some(view)
}

/// The rooms every surface watches, by key.
fn watched(p: &Pulse) -> HashMap<String, PulseRoom> {
    let mut out = HashMap::new();
    for room in p.surfaces.values().flat_map(|(_, rooms)| rooms) {
        out.entry(key_of(&room.provider, &room.channel)).or_insert_with(|| room.clone());
    }
    out
}

/// Replace one surface's rooms; returns the watched set after it, or `None` when the declaration
/// was older than the one held.
fn set_surface(p: &mut Pulse, surface: &str, seq: u64, rooms: Vec<PulseRoom>, now: i64) -> Option<Vec<PulseRoom>> {
    if p.surfaces.get(surface).is_some_and(|(newest, _)| *newest > seq) {
        return None;
    }
    let rooms: Vec<PulseRoom> = rooms
        .into_iter()
        .filter(|r| is_provider_id(&r.provider) && !r.channel.trim().is_empty())
        .take(MAX_ROOMS)
        .collect();
    // An empty set is kept with its seq (never removed), so an older declaration landing after it
    // is still refused; an empty set watches nothing.
    p.surfaces.insert(surface.to_string(), (seq, rooms));
    let watched = watched(p);
    for (key, room) in &watched {
        let r = p.rooms.entry(key.clone()).or_insert_with(|| Room {
            provider: room.provider.clone(),
            channel: room.channel.clone(),
            ..Room::default()
        });
        r.left_at = None;
    }
    for (key, room) in p.rooms.iter_mut() {
        if !watched.contains_key(key) && room.left_at.is_none() {
            room.left_at = Some(now);
        }
    }
    p.rooms.retain(|_, r| r.left_at.is_none_or(|at| now - at < KEEP_AFTER_MS));
    ANY.store(!watched.is_empty(), Ordering::Release);
    Some(watched.into_values().collect())
}

/// One tick: every watched room's changed view; `false` once nothing is watched.
fn tick(p: &mut Pulse, now: i64, out: &mut Vec<PulseView>) -> bool {
    p.rooms.retain(|_, r| r.left_at.is_none_or(|at| now - at < KEEP_AFTER_MS));
    for room in p.rooms.values_mut().filter(|r| r.left_at.is_none()) {
        if let Some(view) = refresh(room, now) {
            out.push(view);
        }
    }
    p.rooms.values().any(|r| r.left_at.is_none())
}

fn start_ticker(app: &AppHandle) {
    if TICKING.swap(true, Ordering::AcqRel) {
        return;
    }
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        loop {
            tokio::time::sleep(TICK).await;
            if crate::services::window_visibility::phone_idle() {
                continue;
            }
            let mut views = Vec::new();
            let more = {
                let mut p = pulse();
                let more = tick(&mut p, emote_moment::now_ms(), &mut views);
                if !more {
                    TICKING.store(false, Ordering::Release);
                }
                more
            };
            for view in views {
                emit(&app, &view);
            }
            if !more {
                break;
            }
        }
    });
}

fn emit(app: &AppHandle, view: &PulseView) {
    use tauri::Emitter;
    if let Err(e) = app.emit(EVENT, view) {
        log::debug!("[StreamPulse] emit failed: {e}");
    }
}

/// A surface shows these rooms' pulse (its whole set; an empty list ends it). `seq` orders a
/// surface's declarations: an older one arriving late is ignored.
#[tauri::command]
pub async fn stream_pulse_watch(app: AppHandle, surface: String, seq: u64, rooms: Vec<PulseRoom>) -> Result<(), String> {
    if set_surface(&mut pulse(), &surface, seq, rooms, emote_moment::now_ms()).is_none() {
        return Ok(());
    }
    // The poller covers every watched room, also one only the player shows. The set is read again
    // here, so two declarations racing each other both hand the poller the latest one.
    let watched: Vec<PulseRoom> = watched(&pulse()).into_values().collect();
    let channels = watched
        .iter()
        .map(|r| crate::services::chat_dock_live::TabChannel {
            provider: r.provider.clone(),
            login: strip_own_prefix(&r.provider, &r.channel).to_string(),
            channel_id: None,
        })
        .collect();
    crate::services::chat_dock_live::set_core_strip(&app, "stream_pulse", channels).await;
    if !watched.is_empty() {
        start_ticker(&app);
    }
    Ok(())
}

/// A watched room's pulse now, or none when nobody watches it.
#[tauri::command]
pub fn stream_pulse_view(app: AppHandle, provider: String, channel: String) -> Option<PulseView> {
    let key = key_of(&provider, &channel);
    let now = emote_moment::now_ms();
    let (shown, changed) = {
        let mut p = pulse();
        let room = p.rooms.get_mut(&key)?;
        // A changed view takes a new seq here and is sent to every surface too.
        let changed = refresh(room, now);
        (room.shown.clone(), changed)
    };
    if let Some(view) = changed {
        emit(&app, &view);
    }
    shown
}

/// The keys watched right now (tests and the logs).
pub fn watched_keys() -> HashSet<String> {
    watched(&pulse()).into_keys().collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn room(provider: &str, channel: &str) -> PulseRoom {
        PulseRoom { provider: provider.into(), channel: channel.into() }
    }

    fn fresh() -> Pulse {
        Pulse::default()
    }

    #[test]
    fn keys_meet_across_the_chat_and_the_polls() {
        // The chat files Twitch bare and other platforms composite, lowercased (`room_key`).
        assert_eq!(key_of("twitch", "#Shroud"), "shroud");
        assert_eq!(key_of("twitch", "shroud"), "shroud");
        // A Kick room joined as `kick:Slug` and a poll answering for `Slug` land on one key.
        assert_eq!(key_of("kick", "kick:Xqc"), key_of("kick", "Xqc"));
        assert_eq!(key_of("kick", "Xqc"), "kick:xqc");
        // YouTube handles keep their @ and meet case-blind.
        assert_eq!(key_of("youtube", "@SomeOne"), key_of("youtube", "youtube:@someone"));
    }

    fn row(provider: &str, channel: &str) -> ChatMessage {
        ChatMessage {
            id: "m1".into(),
            user_id: "u1".into(),
            username: "someone".into(),
            display_name: "Someone".into(),
            color: None,
            badges: vec![],
            timestamp: "2026-11-25T10:00:00Z".into(),
            content: "hello".into(),
            provider: provider.into(),
            channel: channel.into(),
            received_at_ms: None,
            badges_resolved: false,
            emotes: vec![],
            tags: HashMap::new(),
            layout: Default::default(),
            segments: vec![],
            metadata: Default::default(),
        }
    }

    /// The key a real row files under (what the chat hook sees) is the key a surface watches and a
    /// poll answers under, on every platform's row shape.
    #[test]
    fn real_rows_land_on_the_key_the_surface_watches() {
        use crate::services::chat_rules::MessageFacts;
        use crate::services::providers::key::make_key;
        // Twitch rows carry `#login`; Kick and YouTube rows carry their composite room key.
        let cases = [
            (row("twitch", "#Shroud"), key_of("twitch", "shroud")),
            (row("kick", &make_key("kick", "xQc")), key_of("kick", "kick:xqc")),
            (row("kick", &make_key("kick", "xqc")), key_of("kick", "xqc")),
            (row("youtube", &make_key("youtube", "@SomeOne")), key_of("youtube", "@SomeOne")),
        ];
        for (msg, watched) in cases {
            let facts = MessageFacts::from_message(&msg);
            assert_eq!(facts.channel_key, watched, "{} row {}", msg.provider, msg.channel);
        }
    }

    #[test]
    fn a_surface_replaces_its_set_and_an_old_declaration_never_undoes_a_new_one() {
        let mut p = fresh();
        let now = 1_000_000;
        set_surface(&mut p, "iphone/dock", 2, vec![room("twitch", "a")], now).expect("taken");
        assert!(set_surface(&mut p, "iphone/dock", 1, vec![room("twitch", "b")], now).is_none(), "older is ignored");
        assert!(p.rooms.contains_key("a") && !p.rooms.contains_key("b"));
        // The same surface moves to b: a is kept for a while, not watched.
        set_surface(&mut p, "iphone/dock", 3, vec![room("twitch", "b")], now).expect("taken");
        assert!(p.rooms["a"].left_at.is_some() && p.rooms["b"].left_at.is_none());
        // Past the keep window a is dropped.
        set_surface(&mut p, "other", 1, vec![], now + KEEP_AFTER_MS + 1).expect("taken");
        assert!(!p.rooms.contains_key("a"));
        // An empty set ends the surface, and an older set landing after it is still refused.
        let left = set_surface(&mut p, "iphone/dock", 4, vec![], now + KEEP_AFTER_MS + 2).expect("taken");
        assert!(left.is_empty());
        assert!(set_surface(&mut p, "iphone/dock", 3, vec![room("twitch", "late")], now + KEEP_AFTER_MS + 3).is_none());
        assert!(watched(&p).is_empty(), "a late older set never watches again");
    }

    #[test]
    fn rows_count_only_for_watched_rooms_and_age_out_of_the_minute() {
        let mut p = fresh();
        let now = 5_000_000;
        set_surface(&mut p, "s", 1, vec![room("twitch", "a")], now);
        for i in 0..10 {
            count_row(&mut p, "a", now + i * 100);
        }
        count_row(&mut p, "unwatched", now);
        assert!(!p.rooms.contains_key("unwatched"));
        let view = view_of(p.rooms.get_mut("a").expect("a"), now + 1_000);
        assert_eq!(view.chat_per_min, 10);
        assert_eq!(view.chat_words, "Chat 10 a minute");
        let later = view_of(p.rooms.get_mut("a").expect("a"), now + MINUTE_MS + 2_000);
        assert_eq!(later.chat_per_min, 0);
        assert_eq!(later.chat_words, "Chat is quiet");
    }

    #[test]
    fn the_line_samples_each_minute_carries_steady_counts_and_resets_on_a_new_broadcast() {
        let mut p = fresh();
        let t0 = 60 * MINUTE_MS;
        set_surface(&mut p, "s", 1, vec![room("twitch", "a")], t0);
        let start = Some("2026-11-25T10:00:00Z".to_string());
        note_at(&mut p, "a", Viewers::Live(Some(1_000), start.clone()), t0);
        // Two quiet minutes: the count carries forward (a steady count is still a sample).
        let view = view_of(p.rooms.get_mut("a").expect("a"), t0 + 2 * MINUTE_MS);
        assert_eq!(view.line, vec![Some(1_000), Some(1_000), Some(1_000)]);
        assert_eq!(view.viewers_words.as_deref(), Some("1K watching"));
        assert_eq!(view.span_words, "Last 3 min");
        // Unknown keeps the line; past STALE it stops carrying.
        note_at(&mut p, "a", Viewers::Unknown, t0 + 3 * MINUTE_MS);
        let stale = view_of(p.rooms.get_mut("a").expect("a"), t0 + STALE_MS + MINUTE_MS);
        assert_eq!(stale.viewers, None);
        assert_eq!(*stale.line.last().expect("a slot"), None);
        // A new broadcast starts the line again, peak too.
        let next = Some("2026-11-25T12:00:00Z".to_string());
        note_at(&mut p, "a", Viewers::Live(Some(40), next), t0 + STALE_MS + 2 * MINUTE_MS);
        let fresh_line = view_of(p.rooms.get_mut("a").expect("a"), t0 + STALE_MS + 2 * MINUTE_MS);
        assert_eq!(fresh_line.line, vec![Some(40)]);
        assert_eq!(fresh_line.peak_words.as_deref(), Some("Peak 40"));
        assert_eq!(fresh_line.span_words, "The line starts in a minute");
    }

    #[test]
    fn offline_ends_the_count_and_coming_back_live_starts_a_new_line() {
        let mut p = fresh();
        let t0 = 10 * MINUTE_MS;
        set_surface(&mut p, "s", 1, vec![room("kick", "kick:xqc")], t0);
        note_at(&mut p, "kick:xqc", Viewers::Live(Some(500), None), t0);
        note_at(&mut p, "kick:xqc", Viewers::Offline, t0 + MINUTE_MS);
        let off = view_of(p.rooms.get_mut("kick:xqc").expect("room"), t0 + 2 * MINUTE_MS);
        assert!(!off.live && off.viewers.is_none());
        note_at(&mut p, "kick:xqc", Viewers::Live(Some(80), None), t0 + 3 * MINUTE_MS);
        let back = view_of(p.rooms.get_mut("kick:xqc").expect("room"), t0 + 3 * MINUTE_MS);
        assert_eq!(back.line, vec![Some(80)]);
    }

    #[test]
    fn trend_compares_the_last_five_minutes_with_the_five_before() {
        let flat: Vec<Option<u64>> = vec![Some(100); 10];
        assert_eq!(trend_of(&flat), "flat");
        let mut up = vec![Some(100); 5];
        up.extend(vec![Some(104); 5]);
        assert_eq!(trend_of(&up), "up");
        let mut down = vec![Some(100); 5];
        down.extend(vec![Some(96); 5]);
        assert_eq!(trend_of(&down), "down");
        let mut small = vec![Some(100); 5];
        small.extend(vec![Some(102); 5]);
        assert_eq!(trend_of(&small), "flat", "within 3%");
        assert_eq!(trend_of(&[Some(1), Some(2)]), "flat", "too short");
    }

    #[test]
    fn span_words_read_minutes_and_hours() {
        assert_eq!(span_words(&[]), "The line starts once viewers come in");
        assert_eq!(span_words(&[None, Some(1)]), "The line starts in a minute");
        assert_eq!(span_words(&vec![Some(1); 40]), "Last 40 min");
        assert_eq!(span_words(&vec![Some(1); 60]), "Last 1 hr");
        assert_eq!(span_words(&vec![Some(1); 80]), "Last 1 hr 20 min");
    }

    #[test]
    fn a_view_is_sent_only_when_it_changed() {
        let mut p = fresh();
        let now = 3 * MINUTE_MS;
        set_surface(&mut p, "s", 1, vec![room("twitch", "pulse-seq")], now);
        let r = p.rooms.get_mut("pulse-seq").expect("room");
        let first = refresh(r, now).expect("the first view is sent");
        assert!(first.seq > 0);
        assert!(first.pulse_idle && first.board_idle, "nothing yet: both fold out");
        assert!(refresh(r, now + 100).is_none(), "nothing changed");
        count_row(&mut p, "pulse-seq", now + 200);
        let r = p.rooms.get_mut("pulse-seq").expect("room");
        let second = refresh(r, now + 300).expect("a message changed it");
        assert!(second.seq > first.seq);
        assert!(!second.pulse_idle);
        assert!(!second.board_idle, "chat's pace shows on the board before its first emote");
    }

    #[test]
    fn the_hot_path_returns_at_once_with_nothing_watched() {
        // With no surface the flag is down; `on_row` never takes the lock (pinned by reading it).
        let src = include_str!("stream_pulse.rs").replace("\r\n", "\n");
        let body = &src[src.find("pub fn on_row(").expect("on_row")..];
        let first = body.lines().nth(1).expect("a first line").trim();
        assert_eq!(first, "if !ANY.load(Ordering::Acquire) {");
    }
}
