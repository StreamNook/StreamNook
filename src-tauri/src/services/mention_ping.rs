//! The mention ping: whether a live chat message that mentions you plays your
//! mention sound.
//!
//! Rust already decides what a mention is (`chat_rules`), and it sees every
//! joined channel, docked and hidden ones included, so the decision lives here
//! too: the setting, streamer mode, a per-channel cooldown and the age of the
//! message. A message that passes becomes one small `chat-mention-ping` event
//! to every window that could play it; the first page to claim it
//! (`mention_ping_claim`) plays the sound it names, so it plays once. Off, this
//! is one read of an empty slot per mention.

use std::collections::{HashMap, VecDeque};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Mutex, RwLock};
use std::time::{Duration, Instant};

use once_cell::sync::Lazy;
use serde::Serialize;
use tauri::{Emitter, Manager};

use crate::models::chat_layout::ChatMessage;
use crate::models::settings::Settings;

/// The event that plays the mention sound, sent to every window that could play it.
pub const EVENT: &str = "chat-mention-ping";

/// One channel pings at most this often: a chat that keeps @-ing you should
/// not turn into a metronome.
const CHANNEL_COOLDOWN: Duration = Duration::from_secs(3);
/// And the whole app at most this often, so several channels at once still
/// read as one ping.
const GLOBAL_COOLDOWN: Duration = Duration::from_millis(800);
/// A message older than this when it arrives is replay, not news.
/// Wide enough to tolerate typical PC-vs-Twitch NTP clock skew when falling
/// back to remote `tmi-sent-ts` (local `received_at_ms` is preferred below).
const MAX_AGE_MS: i64 = 15_000;

#[derive(Clone, Debug, PartialEq)]
struct Tone {
    sound: String,
    volume: u32,
    /// A custom sound's file, so the window that plays it needs no settings
    /// of its own to find it.
    path: Option<String>,
}

/// What a mention and a reply to you each play; `None` is silent.
#[derive(Clone, Debug, PartialEq)]
struct PingConfig {
    mention: Option<Tone>,
    reply: Option<Tone>,
}

impl PingConfig {
    /// The tone `msg` plays: a reply to you plays the reply sound, else a
    /// mention plays the mention sound. A reply that also names you falls
    /// back to the mention sound when replies are silent.
    fn tone(&self, mentioned: bool, reply_to_me: bool) -> Option<&Tone> {
        let reply = if reply_to_me { self.reply.as_ref() } else { None };
        reply.or(if mentioned { self.mention.as_ref() } else { None })
    }
}

fn tone(sound: Option<&str>, volume: Option<u32>) -> Option<Tone> {
    let sound = sound.map(str::trim).unwrap_or("");
    if sound.is_empty() || sound == "none" {
        return None;
    }
    Some(Tone {
        sound: sound.to_string(),
        volume: volume.unwrap_or(100).min(200),
        path: None,
    })
}

/// The file behind a custom sound (`file:<id>`), from the settings' custom
/// sound list. None for a built-in tone or a sound no longer in the list.
fn custom_path(settings: &Settings, sound: &str) -> Option<String> {
    if !sound.starts_with("file:") {
        return None;
    }
    settings
        .extra
        .get("chat_highlights")?
        .get("custom_sounds")?
        .as_array()?
        .iter()
        .find(|s| s.get("id").and_then(serde_json::Value::as_str) == Some(sound))?
        .get("path")?
        .as_str()
        .filter(|p| !p.is_empty())
        .map(str::to_string)
}

#[derive(Clone, Debug, Serialize)]
struct PingPayload<'a> {
    /// What a page claims with `mention_ping_claim`.
    id: u64,
    channel: &'a str,
    sound: &'a str,
    /// Percent of the sound's own level.
    volume: u32,
    /// The file of a custom sound, when it is one.
    #[serde(skip_serializing_if = "Option::is_none")]
    path: Option<&'a str>,
}

static CONFIG: Lazy<RwLock<Option<PingConfig>>> = Lazy::new(|| RwLock::new(None));
static CUSTOM_SOUNDS: Lazy<RwLock<HashMap<String, String>>> =
    Lazy::new(|| RwLock::new(HashMap::new()));
static LAST: Lazy<Mutex<(Option<Instant>, HashMap<String, Instant>)>> =
    Lazy::new(|| Mutex::new((None, HashMap::new())));
static HIGHLIGHT_LAST: Lazy<Mutex<HashMap<String, Instant>>> =
    Lazy::new(|| Mutex::new(HashMap::new()));
static SEEN_IDS: Lazy<Mutex<VecDeque<String>>> =
    Lazy::new(|| Mutex::new(VecDeque::new()));
const SEEN_IDS_CAP: usize = 128;

fn custom_sounds_from(settings: &Settings) -> HashMap<String, String> {
    let mut map = HashMap::new();
    let Some(list) = settings
        .extra
        .get("chat_highlights")
        .and_then(|v| v.get("custom_sounds"))
        .and_then(serde_json::Value::as_array)
    else {
        return map;
    };
    for s in list {
        if let (Some(id), Some(path)) = (
            s.get("id").and_then(serde_json::Value::as_str),
            s.get("path").and_then(serde_json::Value::as_str),
        ) {
            if !id.is_empty() && !path.is_empty() {
                map.insert(id.to_string(), path.to_string());
            }
        }
    }
    map
}

fn config_from(settings: &Settings) -> Option<PingConfig> {
    let design = &settings.chat_design;
    let mention = tone(design.mention_sound.as_deref(), design.mention_sound_volume);
    let reply = match design.reply_sound.as_deref().map(str::trim) {
        Some(own) if !own.is_empty() => tone(Some(own), design.reply_sound_volume),
        // Follows the mention sound, unless the older switch turned it off.
        _ if design.mention_sound_replies.unwrap_or(true) => mention.clone(),
        _ => None,
    };
    if mention.is_none() && reply.is_none() {
        return None;
    }
    let with_path = |t: Option<Tone>| {
        t.map(|mut t| {
            t.path = custom_path(settings, &t.sound);
            t
        })
    };
    Some(PingConfig { mention: with_path(mention), reply: with_path(reply) })
}

/// Re-read the mention sound settings and custom sound table. Called on load and on every save.
pub fn refresh(settings: &Settings) {
    let next = config_from(settings);
    let sounds = custom_sounds_from(settings);
    if let Ok(mut m) = CUSTOM_SOUNDS.write() {
        *m = sounds;
    }
    if let Ok(mut g) = CONFIG.write() {
        if *g != next {
            *g = next;
            if g.is_none() {
                if let Ok(mut last) = LAST.lock() {
                    *last = (None, HashMap::new());
                }
            }
        }
    }
}

/// The message's freshness timestamp: prefers local `received_at_ms` (same
/// clock domain as `Utc::now()`, immune to PC-vs-Twitch NTP skew, SN-789),
/// falling back to Twitch's `tmi-sent-ts` when `received_at_ms` is absent.
fn arrival_at_ms(msg: &ChatMessage) -> Option<i64> {
    msg.received_at_ms
        .map(|v| v as i64)
        .or_else(|| msg.tags.get("tmi-sent-ts").and_then(|v| v.parse::<i64>().ok()))
}

const MULTICHAT_PREFIX: &str = "multichat-";
const OVERLAY_PREFIX: &str = "overlay-";

/// A page claims a ping within this, or it is not news any more.
const CLAIM_WINDOW: Duration = Duration::from_secs(3);
/// At most this many pings wait for a claim; the cooldowns keep it near one.
const UNCLAIMED_KEPT: usize = 8;

static NEXT_ID: AtomicU64 = AtomicU64::new(1);
/// Pings sent and not claimed yet, oldest first: `(id, sent)`.
static UNCLAIMED: Lazy<Mutex<VecDeque<(u64, Instant)>>> = Lazy::new(|| Mutex::new(VecDeque::new()));

/// Every open window that could play the ping: main, each MultiChat window and
/// each chat overlay. Closing main while a popout is open destroys it to free
/// its memory, so any of them may be the one alive; all of them get the ping
/// and the first to claim it plays it. Main in the tray is on its way to being
/// destroyed, so it is left out while a popout can play instead. With none
/// open it goes to main, the iPhone core's only target. No window getters:
/// they wait on the UI thread, and this runs on the chat read loop.
fn players(labels: impl IntoIterator<Item = String>, main_in_tray: bool) -> Vec<String> {
    let mut out: Vec<String> = labels
        .into_iter()
        .filter(|l| l == "main" || l.starts_with(MULTICHAT_PREFIX) || l.starts_with(OVERLAY_PREFIX))
        .collect();
    if main_in_tray && out.iter().any(|l| l != "main") {
        out.retain(|l| l != "main");
    }
    if out.is_empty() {
        out.push("main".to_string());
    }
    out
}

/// Note a ping as sent and return its id.
fn issue(now: Instant, unclaimed: &mut VecDeque<(u64, Instant)>) -> u64 {
    let id = NEXT_ID.fetch_add(1, Ordering::Relaxed);
    unclaimed.retain(|(_, sent)| now.duration_since(*sent) < CLAIM_WINDOW);
    while unclaimed.len() >= UNCLAIMED_KEPT {
        unclaimed.pop_front();
    }
    unclaimed.push_back((id, now));
    id
}

/// True for the first claim of a ping still within `CLAIM_WINDOW`, false for
/// every other.
fn take(id: u64, now: Instant, unclaimed: &mut VecDeque<(u64, Instant)>) -> bool {
    let Some(at) = unclaimed.iter().position(|(i, _)| *i == id) else {
        return false;
    };
    unclaimed
        .remove(at)
        .is_some_and(|(_, sent)| now.duration_since(sent) < CLAIM_WINDOW)
}

/// A page heard ping `id`. True: this page plays it. False: another page
/// already does, or it is stale.
#[tauri::command]
pub fn mention_ping_claim(id: u64) -> bool {
    take(id, Instant::now(), &mut UNCLAIMED.lock().unwrap_or_else(|e| e.into_inner()))
}

/// The tone `msg`, just received live, plays, if any. Pure apart from the
/// clock and the cooldown table it is handed, so it can be tested.
fn should_ping<'c>(
    config: &'c PingConfig,
    mentioned: bool,
    reply_to_me: bool,
    channel: &str,
    sent_at: Option<i64>,
    now_ms: i64,
    now: Instant,
    last: &mut (Option<Instant>, HashMap<String, Instant>),
) -> Option<&'c Tone> {
    let tone = config.tone(mentioned, reply_to_me)?;
    if sent_at.is_some_and(|t| now_ms - t > MAX_AGE_MS) {
        return None;
    }
    if last.0.is_some_and(|t| now.duration_since(t) < GLOBAL_COOLDOWN) {
        return None;
    }
    if last
        .1
        .get(channel)
        .is_some_and(|t| now.duration_since(*t) < CHANNEL_COOLDOWN)
    {
        return None;
    }
    last.0 = Some(now);
    // The table only ever holds channels that pinged within the cooldown.
    last.1.retain(|_, t| now.duration_since(*t) < CHANNEL_COOLDOWN);
    last.1.insert(channel.to_string(), now);
    Some(tone)
}

/// Per-rule cooldown gate for highlight sounds (phrase/user/badge).
fn should_ping_highlight(
    rule_id: &str,
    cooldown_ms: u64,
    sent_at: Option<i64>,
    now_ms: i64,
    now: Instant,
    last: &mut HashMap<String, Instant>,
) -> bool {
    if sent_at.is_some_and(|t| now_ms - t > MAX_AGE_MS) {
        return false;
    }
    let cd = Duration::from_millis(cooldown_ms);
    if !cd.is_zero() && last.get(rule_id).is_some_and(|t| now.duration_since(*t) < cd) {
        return false;
    }
    last.insert(rule_id.to_string(), now);
    // Keep the table bounded on long sessions.
    if last.len() > 256 {
        last.retain(|_, t| now.duration_since(*t) < Duration::from_secs(300));
    }
    true
}

/// Returns true the first time a non-empty message id is seen, false on
/// replays or duplicate deliveries across connections.
fn mark_seen_id(id: &str) -> bool {
    if id.is_empty() {
        return true;
    }
    let mut guard = SEEN_IDS.lock().unwrap_or_else(|e| e.into_inner());
    if guard.iter().any(|seen| seen == id) {
        return false;
    }
    if guard.len() >= SEEN_IDS_CAP {
        guard.pop_front();
    }
    guard.push_back(id.to_string());
    true
}

fn emit_tone(channel: &str, tone: &Tone) {
    if let Some(app) = crate::services::providers::app_handle() {
        let id = issue(Instant::now(), &mut UNCLAIMED.lock().unwrap_or_else(|e| e.into_inner()));
        let payload = PingPayload {
            id,
            channel,
            sound: &tone.sound,
            volume: tone.volume,
            path: tone.path.as_deref(),
        };
        let in_tray = crate::services::app_exit::main_in_tray();
        for target in players(app.webview_windows().into_keys(), in_tray) {
            let _ = app.emit_to(target.as_str(), EVENT, &payload);
        }
    }
}

/// Resolve the tone a live verdict should play:
/// 1. Mention/reply sound when configured (unless the room is muted in inbox).
/// 2. Highlight rule sound (phrase/user/badge) otherwise, including as a
///    fallback on mentions/replies when no dedicated mention/reply sound is set.
fn resolve_verdict_tone(
    config: Option<&PingConfig>,
    custom_sounds: &HashMap<String, String>,
    mentioned: bool,
    reply_to_me: bool,
    room_muted: bool,
    highlight_sound: Option<&crate::services::chat_rules::HighlightSound>,
    channel: &str,
    sent_at: Option<i64>,
    now_ms: i64,
    now: Instant,
    mention_last: &mut (Option<Instant>, HashMap<String, Instant>),
    hl_last: &mut HashMap<String, Instant>,
) -> Option<Tone> {
    let is_mention_or_reply = mentioned || reply_to_me;
    if is_mention_or_reply && !room_muted {
        if let Some(cfg) = config {
            if cfg.tone(mentioned, reply_to_me).is_some() {
                return should_ping(cfg, mentioned, reply_to_me, channel, sent_at, now_ms, now, mention_last)
                    .cloned();
            }
        }
    }
    let hs = highlight_sound?;
    if is_mention_or_reply && room_muted {
        return None;
    }
    let mut t = tone(Some(&hs.sound_id), hs.sound_volume)?;
    if t.volume == 0 {
        return None;
    }
    if t.sound.starts_with("file:") {
        t.path = custom_sounds.get(&t.sound).cloned();
    }
    should_ping_highlight(&hs.rule_id, hs.cooldown_ms, sent_at, now_ms, now, hl_last).then_some(t)
}

/// Single entry point for all live chat sounds (mentions, replies, gifts, and
/// highlight rules). Fires at most once per message across every open window
/// via `mention_ping_claim`.
pub fn on_live_verdict(
    msg: &ChatMessage,
    verdict: &crate::services::chat_rules::Verdict,
    room_muted: bool,
) {
    if msg.metadata.from_backfill {
        return;
    }
    let mentioned = verdict.mentioned || verdict.gift_to_me;
    let reply_to_me = verdict.reply_to_me;
    if !mentioned && !reply_to_me && verdict.highlight_sound.is_none() {
        return;
    }
    if crate::services::streamer_mode::StreamerMode::is_active()
        || crate::services::chat_profiles::ChatProfiles::should_mute_highlight_sounds()
    {
        return;
    }
    if !mark_seen_id(&msg.id) {
        return;
    }
    let config = CONFIG.read().ok().and_then(|g| g.clone());
    let custom = CUSTOM_SOUNDS.read().ok().map(|g| g.clone()).unwrap_or_default();
    let channel = msg.channel.trim_start_matches('#').to_lowercase();
    let now_ms = chrono::Utc::now().timestamp_millis();
    let now = Instant::now();
    let sent_at = arrival_at_ms(msg);
    let tone = {
        let mut m_last = LAST.lock().unwrap_or_else(|e| e.into_inner());
        let mut h_last = HIGHLIGHT_LAST.lock().unwrap_or_else(|e| e.into_inner());
        resolve_verdict_tone(
            config.as_ref(),
            &custom,
            mentioned,
            reply_to_me,
            room_muted,
            verdict.highlight_sound.as_ref(),
            &channel,
            sent_at,
            now_ms,
            now,
            &mut m_last,
            &mut h_last,
        )
    };
    if let Some(tone) = tone {
        emit_tone(&channel, &tone);
    }
}

/// Called for each live message after the rule engine has judged it.
pub fn on_live_message(msg: &ChatMessage, mentioned: bool, reply_to_me: bool) {
    if (!mentioned && !reply_to_me) || msg.metadata.from_backfill {
        return;
    }
    let Some(config) = CONFIG.read().ok().and_then(|g| g.clone()) else {
        return;
    };
    if crate::services::streamer_mode::StreamerMode::is_active()
        || crate::services::chat_profiles::ChatProfiles::should_mute_highlight_sounds()
    {
        return;
    }
    let channel = msg.channel.trim_start_matches('#').to_lowercase();
    let tone = match LAST.lock() {
        Ok(mut last) => should_ping(
            &config,
            mentioned,
            reply_to_me,
            &channel,
            arrival_at_ms(msg),
            chrono::Utc::now().timestamp_millis(),
            Instant::now(),
            &mut last,
        )
        .cloned(),
        Err(_) => None,
    };
    if let Some(tone) = tone {
        emit_tone(&channel, &tone);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn boop() -> Option<Tone> {
        Some(Tone { sound: "boop".into(), volume: 100, path: None })
    }

    fn cfg(replies: bool) -> PingConfig {
        PingConfig {
            mention: boop(),
            reply: if replies { boop() } else { None },
        }
    }

    #[allow(clippy::too_many_arguments)]
    fn fires(
        c: &PingConfig,
        mentioned: bool,
        reply_to_me: bool,
        channel: &str,
        sent_at: Option<i64>,
        now_ms: i64,
        now: Instant,
        last: &mut (Option<Instant>, HashMap<String, Instant>),
    ) -> bool {
        should_ping(c, mentioned, reply_to_me, channel, sent_at, now_ms, now, last).is_some()
    }

    #[test]
    fn mention_pings_once_per_channel_cooldown() {
        let c = cfg(true);
        let mut last = (None, HashMap::new());
        let t0 = Instant::now();
        assert!(fires(&c, true, false, "a", None, 0, t0, &mut last));
        // Same channel inside its cooldown: quiet.
        let t1 = t0 + Duration::from_secs(1);
        assert!(!fires(&c, true, false, "a", None, 0, t1, &mut last));
        // Another channel past the global gap: pings.
        assert!(fires(&c, true, false, "b", None, 0, t1, &mut last));
        // The first channel again after its cooldown.
        let t2 = t0 + CHANNEL_COOLDOWN + Duration::from_millis(1);
        assert!(fires(&c, true, false, "a", None, 0, t2, &mut last));
    }

    #[test]
    fn global_gap_merges_simultaneous_channels() {
        let c = cfg(true);
        let mut last = (None, HashMap::new());
        let t0 = Instant::now();
        assert!(fires(&c, true, false, "a", None, 0, t0, &mut last));
        assert!(!fires(&c, true, false, "b", None, 0, t0 + Duration::from_millis(100), &mut last));
    }

    #[test]
    fn replies_follow_their_setting_and_old_messages_stay_quiet() {
        let mut last = (None, HashMap::new());
        let t0 = Instant::now();
        assert!(!fires(&cfg(false), false, true, "a", None, 0, t0, &mut last));
        assert!(fires(&cfg(true), false, true, "a", None, 0, t0, &mut last));
        let mut last = (None, HashMap::new());
        assert!(!fires(&cfg(true), true, false, "a", Some(0), MAX_AGE_MS + 1, t0, &mut last));
        assert!(fires(&cfg(true), true, false, "a", Some(0), MAX_AGE_MS, t0, &mut last));
    }

    #[test]
    fn no_sound_means_no_config() {
        let mut s = Settings::default();
        assert!(config_from(&s).is_none());
        s.chat_design.mention_sound = Some("  ".into());
        assert!(config_from(&s).is_none());
        s.chat_design.mention_sound = Some("file:abc".into());
        s.chat_design.mention_sound_volume = Some(500);
        let c = config_from(&s).unwrap();
        assert_eq!(c.mention.as_ref().unwrap().volume, 200);
        assert_eq!(c.reply, c.mention, "replies follow the mention sound by default");
    }

    #[test]
    fn a_reply_sound_of_its_own_plays_for_replies_only() {
        let mut s = Settings::default();
        s.chat_design.reply_sound = Some("chime".into());
        s.chat_design.reply_sound_volume = Some(40);
        let c = config_from(&s).expect("a reply sound alone still pings");
        assert!(c.tone(true, false).is_none(), "no mention sound set");
        let t = c.tone(false, true).unwrap();
        assert_eq!((t.sound.as_str(), t.volume), ("chime", 40));

        s.chat_design.mention_sound = Some("boop".into());
        let c = config_from(&s).unwrap();
        assert_eq!(c.tone(true, false).unwrap().sound, "boop");
        assert_eq!(c.tone(true, true).unwrap().sound, "chime", "a reply plays the reply sound");
    }

    #[test]
    fn silent_replies_old_switch_and_none_both_hold() {
        let mut s = Settings::default();
        s.chat_design.mention_sound = Some("boop".into());
        s.chat_design.mention_sound_replies = Some(false);
        let c = config_from(&s).unwrap();
        assert!(c.reply.is_none(), "the older switch still silences replies");
        assert_eq!(
            c.tone(true, true).unwrap().sound,
            "boop",
            "a reply that names you still pings as a mention"
        );

        s.chat_design.mention_sound_replies = None;
        s.chat_design.reply_sound = Some("none".into());
        assert!(config_from(&s).unwrap().reply.is_none());
    }

    #[test]
    fn every_window_that_can_play_gets_it_and_none_means_main() {
        let open = ["main", "multichat-default", "overlay-a", "profile-x", "emote-palette", "multichat-w2"];
        let mut got = players(open.iter().map(|s| s.to_string()), false);
        got.sort();
        assert_eq!(got, ["main", "multichat-default", "multichat-w2", "overlay-a"]);
        assert_eq!(players(["profile-x".to_string()], false), ["main"], "nothing that can play: main, as on the iPhone");
        assert_eq!(players(Vec::<String>::new(), false), ["main"]);
        let mut away = players(open.iter().map(|s| s.to_string()), true);
        away.sort();
        assert_eq!(away, ["multichat-default", "multichat-w2", "overlay-a"], "main in the tray steps aside");
        assert_eq!(players(["main".to_string()], true), ["main"], "unless nothing else can play");
    }

    #[test]
    fn a_ping_is_claimed_once_and_only_while_fresh() {
        let mut q = VecDeque::new();
        let t0 = Instant::now();
        let a = issue(t0, &mut q);
        assert!(take(a, t0, &mut q), "the first page to claim plays it");
        assert!(!take(a, t0, &mut q), "every other page stays quiet");
        let b = issue(t0, &mut q);
        assert!(!take(b, t0 + CLAIM_WINDOW, &mut q), "a claim after the window is stale");
        assert!(!take(u64::MAX, t0, &mut q), "an id never sent");
    }

    #[test]
    fn unclaimed_pings_stay_bounded() {
        let mut q = VecDeque::new();
        let t0 = Instant::now();
        for _ in 0..UNCLAIMED_KEPT * 3 {
            issue(t0, &mut q);
        }
        assert_eq!(q.len(), UNCLAIMED_KEPT);
    }

    #[test]
    fn a_custom_sound_carries_its_file() {
        let mut s = Settings::default();
        s.extra.insert(
            "chat_highlights".into(),
            serde_json::json!({ "custom_sounds": [{ "id": "file:abc", "name": "Bell", "path": "C:/sounds/bell.wav" }] }),
        );
        s.chat_design.mention_sound = Some("file:abc".into());
        let c = config_from(&s).unwrap();
        assert_eq!(c.mention.as_ref().unwrap().path.as_deref(), Some("C:/sounds/bell.wav"));
        assert_eq!(c.reply.as_ref().unwrap().path.as_deref(), Some("C:/sounds/bell.wav"), "replies follow it");
        s.chat_design.mention_sound = Some("file:gone".into());
        assert_eq!(config_from(&s).unwrap().mention.unwrap().path, None, "a sound no longer in the list");
        s.chat_design.mention_sound = Some("boop".into());
        assert_eq!(config_from(&s).unwrap().mention.unwrap().path, None, "a built-in tone has no file");
    }

    #[test]
    fn arrival_at_ms_prefers_local_received_clock_over_skewed_tmi_ts() {
        let mut msg = ChatMessage {
            id: "m1".into(),
            user_id: "1".into(),
            username: "viewer".into(),
            display_name: "Viewer".into(),
            color: None,
            badges: vec![],
            timestamp: "0".into(),
            content: "@me hi".into(),
            provider: "twitch".into(),
            channel: "#chan".into(),
            emotes: vec![],
            tags: HashMap::from([("tmi-sent-ts".into(), "1000000".into())]),
            layout: Default::default(),
            segments: vec![],
            metadata: Default::default(),
            received_at_ms: Some(1_045_000),
            badges_resolved: false,
        };
        assert_eq!(arrival_at_ms(&msg), Some(1_045_000));
        msg.received_at_ms = None;
        assert_eq!(arrival_at_ms(&msg), Some(1_000_000));
    }

    #[test]
    fn mention_falls_back_to_highlight_sound_when_mention_sound_is_off() {
        let hs = crate::services::chat_rules::HighlightSound {
            rule_id: "p1".into(),
            sound_id: "file:bell".into(),
            cooldown_ms: 3000,
            sound_volume: None,
        };
        let custom = HashMap::from([("file:bell".into(), "C:/sounds/bell.wav".into())]);
        let mut m_last = (None, HashMap::new());
        let mut h_last = HashMap::new();
        let t0 = Instant::now();
        // Mention sound off -> falls back to the matching highlight phrase's sound.
        let picked = resolve_verdict_tone(
            None,
            &custom,
            true,
            false,
            false,
            Some(&hs),
            "streamdatabase",
            Some(1000),
            1500,
            t0,
            &mut m_last,
            &mut h_last,
        )
        .expect("highlight sound should fire when mention_sound is off");
        assert_eq!(picked.sound, "file:bell");
        assert_eq!(picked.path.as_deref(), Some("C:/sounds/bell.wav"));

        // Mention sound configured -> plays mention sound only (never highlight fallback).
        let c = cfg(true);
        let mut m_last = (None, HashMap::new());
        let mut h_last = HashMap::new();
        let picked = resolve_verdict_tone(
            Some(&c),
            &custom,
            true,
            false,
            false,
            Some(&hs),
            "streamdatabase",
            Some(1000),
            1500,
            t0,
            &mut m_last,
            &mut h_last,
        )
        .expect("mention sound wins when configured");
        assert_eq!(picked.sound, "boop");
        assert!(h_last.is_empty(), "highlight rule should not fire when mention sound handled it");

        // Muted room suppresses mention fallback too.
        let mut m_last = (None, HashMap::new());
        let mut h_last = HashMap::new();
        assert!(resolve_verdict_tone(
            None,
            &custom,
            true,
            false,
            true,
            Some(&hs),
            "streamdatabase",
            Some(1000),
            1500,
            t0,
            &mut m_last,
            &mut h_last,
        )
        .is_none());
    }

    #[test]
    fn highlight_sound_volume_forwards_clamps_mutes_and_keeps_custom_path() {
        let custom = HashMap::from([("file:bell".into(), "C:/sounds/bell.wav".into())]);
        let t0 = Instant::now();

        let pick = |sound_id: &str, sound_volume: Option<u32>, h_last: &mut HashMap<String, Instant>| {
            let hs = crate::services::chat_rules::HighlightSound {
                rule_id: "r1".into(),
                sound_id: sound_id.into(),
                cooldown_ms: 3000,
                sound_volume,
            };
            let mut m_last = (None, HashMap::new());
            resolve_verdict_tone(
                None,
                &custom,
                false,
                false,
                false,
                Some(&hs),
                "chan",
                Some(1000),
                1500,
                t0,
                &mut m_last,
                h_last,
            )
        };

        assert_eq!(pick("boop", None, &mut HashMap::new()).unwrap().volume, 100);
        assert_eq!(pick("boop", Some(65), &mut HashMap::new()).unwrap().volume, 65);
        assert_eq!(pick("boop", Some(150), &mut HashMap::new()).unwrap().volume, 150);
        assert_eq!(pick("boop", Some(250), &mut HashMap::new()).unwrap().volume, 200);

        let mut h_last = HashMap::new();
        assert!(pick("boop", Some(0), &mut h_last).is_none());
        assert!(h_last.is_empty());

        let mut h_last_custom = HashMap::new();
        let custom_tone = pick("file:bell", Some(140), &mut h_last_custom).unwrap();
        assert_eq!(custom_tone.sound, "file:bell");
        assert_eq!(custom_tone.path.as_deref(), Some("C:/sounds/bell.wav"));
        assert_eq!(custom_tone.volume, 140);
    }
}
