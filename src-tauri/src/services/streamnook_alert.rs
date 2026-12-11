//! Cross-channel StreamNook-user alerts and shared StreamNook membership lookup.
//!
//! Resolves whether a live chat message's sender is a visible StreamNook member
//! (failing closed when cosmetics are unloaded or the member hid their badge)
//! and emits a single-target `streamnook-user-alert` event when another member
//! chats in an open, non-visible, non-muted background channel.

use crate::models::chat_layout::ChatMessage;
use crate::models::settings::Settings;
use crate::services::chat_profiles::ChatProfiles;
use crate::services::chat_row_view;
use crate::services::chat_rules::{ChatRules, Verdict};
use crate::services::cosmetics_registry;
use crate::services::member_alias;
use crate::services::mention_inbox;
use crate::services::profile_view;
use crate::services::providers::watch_urls;
use crate::services::streamer_mode::StreamerMode;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::HashMap;
use std::sync::atomic::{AtomicU8, Ordering};
use std::sync::{Mutex, OnceLock};
use std::time::{Duration, Instant};

pub const EVENT: &str = "streamnook-user-alert";

const PER_USER_ROOM_COOLDOWN: Duration = Duration::from_secs(60);
const GLOBAL_COOLDOWN: Duration = Duration::from_secs(8);
const MAX_COOLDOWN_ENTRIES: usize = 256;
const MAX_PENDING_ALIASES: usize = 200;
const ALIAS_DEBOUNCE: Duration = Duration::from_millis(750);

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum NotifyMode {
    Off = 0,
    Island = 1,
    Toast = 2,
    Sound = 3,
}

impl NotifyMode {
    fn from_u8(v: u8) -> Self {
        match v {
            1 => Self::Island,
            2 => Self::Toast,
            3 => Self::Sound,
            _ => Self::Off,
        }
    }

    fn as_str(self) -> &'static str {
        match self {
            Self::Off => "off",
            Self::Island => "island",
            Self::Toast => "toast",
            Self::Sound => "sound",
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct StreamnookUserAlert {
    pub id: String,
    pub room: String,
    pub open_key: String,
    pub watch_url: String,
    pub provider: String,
    pub channel: String,
    pub user_id: String,
    pub display_name: String,
    pub member_number: u32,
    pub tier: String,
    pub body: String,
    pub mode: String,
    pub silent: bool,
    pub arrival_at_ms: i64,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) enum MemberLookup {
    Hit(String, u32),
    MissCached,
    Uncached(String),
}

#[derive(Clone)]
struct PendingAlert {
    id: String,
    room: String,
    open_key: String,
    watch_url: String,
    provider: String,
    channel: String,
    display_name: String,
    body: String,
    arrival_at_ms: i64,
}

#[derive(Default)]
struct AliasBatchState {
    pending: HashMap<String, Option<PendingAlert>>,
    scheduled: bool,
}

#[derive(Default)]
struct CooldownState {
    global_last: Option<Instant>,
    per_key: HashMap<(String, String), Instant>,
}

impl CooldownState {
    fn try_claim(&mut self, room: &str, member_id: &str, now: Instant) -> bool {
        if self
            .global_last
            .is_some_and(|t| now.saturating_duration_since(t) < GLOBAL_COOLDOWN)
        {
            return false;
        }
        let key = (room.to_string(), member_id.to_string());
        if self
            .per_key
            .get(&key)
            .is_some_and(|t| now.saturating_duration_since(*t) < PER_USER_ROOM_COOLDOWN)
        {
            return false;
        }
        self.per_key
            .retain(|_, t| now.saturating_duration_since(*t) < PER_USER_ROOM_COOLDOWN);
        while self.per_key.len() >= MAX_COOLDOWN_ENTRIES {
            let Some(oldest) = self
                .per_key
                .iter()
                .min_by_key(|(_, t)| **t)
                .map(|(k, _)| k.clone())
            else {
                break;
            };
            self.per_key.remove(&oldest);
        }
        self.per_key.insert(key, now);
        self.global_last = Some(now);
        true
    }
}

static MODE: AtomicU8 = AtomicU8::new(0);
static COOLDOWN: OnceLock<Mutex<CooldownState>> = OnceLock::new();
static ALIAS_BATCH: OnceLock<Mutex<AliasBatchState>> = OnceLock::new();

fn cooldown_lock() -> &'static Mutex<CooldownState> {
    COOLDOWN.get_or_init(|| Mutex::new(CooldownState::default()))
}

fn alias_batch_lock() -> &'static Mutex<AliasBatchState> {
    ALIAS_BATCH.get_or_init(|| Mutex::new(AliasBatchState::default()))
}

pub fn parse_mode(settings: &Settings) -> NotifyMode {
    match settings
        .extra
        .get("chat_highlights")
        .and_then(|v| v.get("streamnook_user_notify"))
        .and_then(Value::as_str)
    {
        Some("island") => NotifyMode::Island,
        Some("toast") => NotifyMode::Toast,
        Some("sound") => NotifyMode::Sound,
        _ => NotifyMode::Off,
    }
}

pub fn refresh(settings: &Settings) {
    MODE.store(parse_mode(settings) as u8, Ordering::Relaxed);
}

pub fn current_mode() -> NotifyMode {
    NotifyMode::from_u8(MODE.load(Ordering::Relaxed))
}

pub(crate) fn resolve_visible_member(provider: &str, user_id: &str) -> MemberLookup {
    if user_id.is_empty() {
        return MemberLookup::MissCached;
    }
    if provider.is_empty() || provider.eq_ignore_ascii_case("twitch") {
        return match cosmetics_registry::visible_member_number(user_id) {
            Some(n) => MemberLookup::Hit(user_id.to_string(), n),
            None => MemberLookup::MissCached,
        };
    }
    let provider_lower = provider.to_ascii_lowercase();
    if !matches!(provider_lower.as_str(), "kick" | "youtube") {
        return MemberLookup::MissCached;
    }
    let key = format!("{provider_lower}:{user_id}");
    if !member_alias::is_resolvable(&key) {
        return MemberLookup::MissCached;
    }
    let peeked = member_alias::peek(&key);
    match peeked {
        Some(Some(uid)) => match cosmetics_registry::visible_member_number(&uid) {
            Some(n) => MemberLookup::Hit(uid, n),
            None => MemberLookup::MissCached,
        },
        Some(None) => MemberLookup::MissCached,
        None => MemberLookup::Uncached(key),
    }
}

fn schedule_alias_flush_if_needed(should_spawn: bool) {
    if !should_spawn {
        return;
    }
    let Ok(handle) = tokio::runtime::Handle::try_current() else {
        if let Ok(mut batch) = alias_batch_lock().lock() {
            batch.scheduled = false;
        }
        return;
    };
    handle.spawn(async move {
        tokio::time::sleep(ALIAS_DEBOUNCE).await;
        let drained: Vec<(String, Option<PendingAlert>)> = {
            let Ok(mut batch) = alias_batch_lock().lock() else {
                return;
            };
            batch.scheduled = false;
            batch.pending.drain().collect()
        };
        if drained.is_empty() {
            return;
        }
        let keys: Vec<String> = drained.iter().map(|(k, _)| k.clone()).collect();
        let outcome = member_alias::resolve(keys).await;
        for (key, maybe_pending) in drained {
            let Some(pending) = maybe_pending else {
                continue;
            };
            let Some(member_id) = outcome.resolved.get(&key) else {
                continue;
            };
            if let Some(alert) = finalize_pending_alert(&pending, member_id, Instant::now()) {
                emit_alert(&alert);
            }
        }
    });
}

pub(crate) fn enqueue_alias_key(key: String) {
    let should_spawn = {
        let Ok(mut batch) = alias_batch_lock().lock() else {
            return;
        };
        if !batch.pending.contains_key(&key) {
            if batch.pending.len() >= MAX_PENDING_ALIASES {
                return;
            }
            batch.pending.insert(key, None);
        }
        if batch.scheduled {
            false
        } else {
            batch.scheduled = true;
            true
        }
    };
    schedule_alias_flush_if_needed(should_spawn);
}

fn enqueue_alias_alert(key: String, pending: PendingAlert) {
    let should_spawn = {
        let Ok(mut batch) = alias_batch_lock().lock() else {
            return;
        };
        if !batch.pending.contains_key(&key) && batch.pending.len() >= MAX_PENDING_ALIASES {
            return;
        }
        batch.pending.insert(key, Some(pending));
        if batch.scheduled {
            false
        } else {
            batch.scheduled = true;
            true
        }
    };
    schedule_alias_flush_if_needed(should_spawn);
}

fn is_own_member(member_id: &str) -> bool {
    ChatRules::own_identity().is_some_and(|(_, id)| !id.is_empty() && id == member_id)
        || chat_row_view::is_own_account(member_id)
}

fn claim_cooldown(room: &str, member_id: &str, now: Instant) -> bool {
    let Ok(mut state) = cooldown_lock().lock() else {
        return false;
    };
    state.try_claim(room, member_id, now)
}

fn build_alert(
    pending: &PendingAlert,
    member_id: &str,
    member_number: u32,
    mode: NotifyMode,
) -> StreamnookUserAlert {
    let tier = profile_view::member_rank(member_number).tier;
    let silent = mode != NotifyMode::Sound || ChatProfiles::should_mute_highlight_sounds();
    StreamnookUserAlert {
        id: pending.id.clone(),
        room: pending.room.clone(),
        open_key: pending.open_key.clone(),
        watch_url: pending.watch_url.clone(),
        provider: pending.provider.clone(),
        channel: pending.channel.clone(),
        user_id: member_id.to_string(),
        display_name: pending.display_name.clone(),
        member_number,
        tier,
        body: pending.body.clone(),
        mode: mode.as_str().to_string(),
        silent,
        arrival_at_ms: pending.arrival_at_ms,
    }
}

fn finalize_pending_alert(
    pending: &PendingAlert,
    member_id: &str,
    now: Instant,
) -> Option<StreamnookUserAlert> {
    let mode = current_mode();
    if mode == NotifyMode::Off {
        return None;
    }
    if StreamerMode::is_active() {
        return None;
    }
    if mention_inbox::is_room_visible(&pending.room)
        || mention_inbox::is_room_key_muted(&pending.room)
    {
        return None;
    }
    if is_own_member(member_id) {
        return None;
    }
    let member_number = cosmetics_registry::visible_member_number(member_id)?;
    if !claim_cooldown(&pending.room, member_id, now) {
        return None;
    }
    Some(build_alert(pending, member_id, member_number, mode))
}

fn pending_from_message(msg: &ChatMessage, now_ms: i64) -> PendingAlert {
    let provider = if msg.provider.is_empty() {
        "twitch".to_string()
    } else {
        msg.provider.to_lowercase()
    };
    let room = mention_inbox::room_key(&provider, &msg.channel);
    let open_key = mention_inbox::open_key(&provider, &msg.channel);
    let channel = open_key
        .split_once(':')
        .map(|(_, ch)| ch.to_string())
        .unwrap_or_else(|| open_key.clone());
    let watch_url = watch_urls::watch_url(&provider, &channel);
    let display_name = if msg.display_name.is_empty() {
        msg.username.clone()
    } else {
        msg.display_name.clone()
    };
    let arrival_at_ms = msg.received_at_ms.filter(|&v| v > 0).unwrap_or(now_ms);
    PendingAlert {
        id: msg.id.clone(),
        room,
        open_key,
        watch_url,
        provider,
        channel,
        display_name,
        body: msg.content.trim().to_string(),
        arrival_at_ms,
    }
}

fn evaluate_live_alert(
    msg: &ChatMessage,
    verdict: &Verdict,
    now_ms: i64,
    now: Instant,
) -> Option<StreamnookUserAlert> {
    let mode = current_mode();
    if mode == NotifyMode::Off {
        return None;
    }
    if msg.id.is_empty()
        || msg.user_id.is_empty()
        || msg.user_id == "tw-system"
        || msg.metadata.msg_type.is_some()
        || msg.content.trim().is_empty()
    {
        return None;
    }
    if verdict.mentioned
        || verdict.reply_to_me
        || verdict.gift_to_me
        || verdict.matched_highlight
        || verdict.highlight_sound.is_some()
    {
        return None;
    }
    if !mention_inbox::is_live_arrival_fresh(msg, now_ms) {
        return None;
    }
    if StreamerMode::is_active() {
        return None;
    }
    let provider_ref = if msg.provider.is_empty() {
        "twitch"
    } else {
        msg.provider.as_str()
    };
    let room = mention_inbox::room_key(provider_ref, &msg.channel);
    if mention_inbox::is_room_visible(&room) || mention_inbox::is_room_muted(msg) {
        return None;
    }
    if msg.metadata.is_own {
        return None;
    }
    match resolve_visible_member(provider_ref, &msg.user_id) {
        MemberLookup::Hit(member_id, member_number) => {
            if is_own_member(&member_id) {
                return None;
            }
            if !claim_cooldown(&room, &member_id, now) {
                return None;
            }
            let pending = pending_from_message(msg, now_ms);
            Some(build_alert(&pending, &member_id, member_number, mode))
        }
        MemberLookup::MissCached => None,
        MemberLookup::Uncached(key) => {
            let pending = pending_from_message(msg, now_ms);
            enqueue_alias_alert(key, pending);
            None
        }
    }
}

pub fn on_live_message(msg: &ChatMessage, verdict: &Verdict) {
    if current_mode() == NotifyMode::Off {
        return;
    }
    let now_ms = chrono::Utc::now().timestamp_millis();
    if let Some(alert) = evaluate_live_alert(msg, verdict, now_ms, Instant::now()) {
        emit_alert(&alert);
    }
}

#[cfg(any(desktop, test))]
fn pick_desktop_route(main_on_screen: bool, multichat: &[(String, bool, bool)]) -> String {
    let mut focused: Vec<&str> = multichat
        .iter()
        .filter(|(_, _, is_focused)| *is_focused)
        .map(|(label, _, _)| label.as_str())
        .collect();
    focused.sort_unstable();
    if let Some(label) = focused.first() {
        return (*label).to_string();
    }
    if !main_on_screen {
        let mut visible: Vec<&str> = multichat
            .iter()
            .filter(|(_, is_visible, _)| *is_visible)
            .map(|(label, _, _)| label.as_str())
            .collect();
        visible.sort_unstable();
        if let Some(label) = visible.first() {
            return (*label).to_string();
        }
    }
    "main".to_string()
}

#[cfg(desktop)]
fn emit_alert(payload: &StreamnookUserAlert) {
    use tauri::{Emitter, Manager};
    let Some(app) = crate::services::providers::app_handle() else {
        return;
    };
    let windows = app.webview_windows();
    let main_on_screen = windows
        .get("main")
        .is_some_and(|w| w.is_visible().unwrap_or(false) && !w.is_minimized().unwrap_or(false));
    let multichat: Vec<(String, bool, bool)> = windows
        .iter()
        .filter(|(label, _)| label.starts_with("multichat-"))
        .map(|(label, w)| {
            let on_screen = w.is_visible().unwrap_or(false) && !w.is_minimized().unwrap_or(false);
            let focused = w.is_focused().unwrap_or(false);
            (label.clone(), on_screen, focused)
        })
        .collect();
    let target = pick_desktop_route(main_on_screen, &multichat);
    let _ = app.emit_to(target.as_str(), EVENT, payload);
}

#[cfg(mobile)]
fn emit_alert(payload: &StreamnookUserAlert) {
    use tauri::Emitter;
    let Some(app) = crate::services::providers::app_handle() else {
        return;
    };
    let _ = app.emit(EVENT, payload);
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::services::chat_rules::HighlightSound;
    use serde_json::json;
    use std::collections::HashMap;

    static TEST_MUTEX: Mutex<()> = Mutex::new(());

    fn clear_alias_batch() {
        let mut batch = alias_batch_lock().lock().unwrap_or_else(|e| e.into_inner());
        batch.pending.clear();
        batch.scheduled = false;
    }

    fn reset_state() {
        MODE.store(NotifyMode::Off as u8, Ordering::Relaxed);
        if let Ok(mut cd) = cooldown_lock().lock() {
            *cd = CooldownState::default();
        }
        clear_alias_batch();
        mention_inbox::set_visible_rooms(Vec::new());
        let defaults = Settings::default();
        StreamerMode::reset_for_test();
        ChatProfiles::refresh(&defaults);
        mention_inbox::refresh(&defaults);
    }

    fn settings_with_notify(val: Value) -> Settings {
        let mut s = Settings::default();
        s.extra.insert(
            "chat_highlights".to_string(),
            json!({ "streamnook_user_notify": val }),
        );
        s
    }

    fn make_msg(
        provider: &str,
        channel: &str,
        user_id: &str,
        content: &str,
        now_ms: i64,
    ) -> ChatMessage {
        ChatMessage {
            id: "msg-1".into(),
            user_id: user_id.into(),
            username: "bob".into(),
            display_name: "BobTheBuilder".into(),
            color: None,
            badges: vec![],
            timestamp: "0".into(),
            content: content.into(),
            provider: provider.into(),
            channel: channel.into(),
            emotes: vec![],
            tags: HashMap::new(),
            layout: Default::default(),
            segments: vec![],
            metadata: Default::default(),
            received_at_ms: Some(now_ms),
            badges_resolved: false,
        }
    }

    fn plain_verdict() -> Verdict {
        Verdict {
            drop: false,
            matched_highlight: false,
            mentioned: false,
            reply_to_me: false,
            name_hit: None,
            phrase_hit: false,
            gift_to_me: false,
            highlight_sound: None,
        }
    }

    #[test]
    fn parses_notify_mode_leniently() {
        assert_eq!(parse_mode(&Settings::default()), NotifyMode::Off);
        assert_eq!(
            parse_mode(&settings_with_notify(json!("off"))),
            NotifyMode::Off
        );
        assert_eq!(
            parse_mode(&settings_with_notify(json!("island"))),
            NotifyMode::Island
        );
        assert_eq!(
            parse_mode(&settings_with_notify(json!("toast"))),
            NotifyMode::Toast
        );
        assert_eq!(
            parse_mode(&settings_with_notify(json!("sound"))),
            NotifyMode::Sound
        );
        assert_eq!(
            parse_mode(&settings_with_notify(json!(null))),
            NotifyMode::Off
        );
        assert_eq!(
            parse_mode(&settings_with_notify(json!("bogus"))),
            NotifyMode::Off
        );
        assert_eq!(
            parse_mode(&settings_with_notify(json!(42))),
            NotifyMode::Off
        );
    }

    #[test]
    fn enforces_all_gates_and_emits_clean_payload() {
        let _lock = TEST_MUTEX.lock().unwrap_or_else(|e| e.into_inner());
        let _own = ChatRules::own_identity_test_lock();
        let _reg = cosmetics_registry::TEST_LOCK
            .lock()
            .unwrap_or_else(|e| e.into_inner());
        let _sm_guard = crate::services::streamer_mode::TEST_LOCK
            .lock()
            .unwrap_or_else(|e| e.into_inner());
        reset_state();
        ChatRules::set_own_identity("me", "999");
        cosmetics_registry::set_for_test(
            &[("1", 1), ("2", 7), ("999", 5)],
            vec![],
            &[],
            &[],
            vec![],
        );

        let now_ms = 1_760_000_000_000i64;
        let t0 = Instant::now();
        let msg = make_msg("twitch", "#symfuhny", "1", "yo check this out", now_ms);

        assert!(evaluate_live_alert(&msg, &plain_verdict(), now_ms, t0).is_none());

        refresh(&settings_with_notify(json!("toast")));

        let mut sys = msg.clone();
        sys.user_id = "tw-system".into();
        assert!(evaluate_live_alert(&sys, &plain_verdict(), now_ms, t0).is_none());

        let mut typed = msg.clone();
        typed.metadata.msg_type = Some("sub".into());
        assert!(evaluate_live_alert(&typed, &plain_verdict(), now_ms, t0).is_none());

        let mut blank = msg.clone();
        blank.content = "   ".into();
        assert!(evaluate_live_alert(&blank, &plain_verdict(), now_ms, t0).is_none());

        let mut v_mention = plain_verdict();
        v_mention.mentioned = true;
        assert!(evaluate_live_alert(&msg, &v_mention, now_ms, t0).is_none());

        let mut v_hl = plain_verdict();
        v_hl.matched_highlight = true;
        assert!(evaluate_live_alert(&msg, &v_hl, now_ms, t0).is_none());

        let mut v_sound = plain_verdict();
        v_sound.highlight_sound = Some(HighlightSound {
            rule_id: "r1".into(),
            sound_id: "boop".into(),
            cooldown_ms: 0,
            sound_volume: None,
        });
        assert!(evaluate_live_alert(&msg, &v_sound, now_ms, t0).is_none());

        let mut backfill = msg.clone();
        backfill.metadata.from_backfill = true;
        assert!(evaluate_live_alert(&backfill, &plain_verdict(), now_ms, t0).is_none());

        let mut own_msg = msg.clone();
        own_msg.user_id = "999".into();
        assert!(evaluate_live_alert(&own_msg, &plain_verdict(), now_ms, t0).is_none());

        let mut is_own_flag = msg.clone();
        is_own_flag.metadata.is_own = true;
        assert!(evaluate_live_alert(&is_own_flag, &plain_verdict(), now_ms, t0).is_none());

        mention_inbox::set_visible_rooms(vec!["symfuhny".into()]);
        assert!(evaluate_live_alert(&msg, &plain_verdict(), now_ms, t0).is_none());
        mention_inbox::set_visible_rooms(Vec::new());

        let mut muted_settings = Settings::default();
        muted_settings.mentions.muted_channels = vec!["symfuhny".into()];
        mention_inbox::refresh(&muted_settings);
        assert!(evaluate_live_alert(&msg, &plain_verdict(), now_ms, t0).is_none());
        mention_inbox::refresh(&Settings::default());

        cosmetics_registry::set_badge_off_for_test(&["1"]);
        assert!(evaluate_live_alert(&msg, &plain_verdict(), now_ms, t0).is_none());
        cosmetics_registry::set_badge_off_for_test(&[]);

        cosmetics_registry::set_cosmetics_loaded_for_test(false);
        assert!(evaluate_live_alert(&msg, &plain_verdict(), now_ms, t0).is_none());
        cosmetics_registry::set_cosmetics_loaded_for_test(true);

        let alert = evaluate_live_alert(&msg, &plain_verdict(), now_ms, t0).expect("should emit");
        assert_eq!(alert.room, "symfuhny");
        assert_eq!(alert.open_key, "symfuhny");
        assert_eq!(alert.provider, "twitch");
        assert_eq!(alert.channel, "symfuhny");
        assert_eq!(alert.user_id, "1");
        assert_eq!(alert.display_name, "BobTheBuilder");
        assert_eq!(alert.member_number, 1);
        assert_eq!(alert.tier, "ethereal");
        assert_eq!(alert.mode, "toast");
        assert!(alert.silent);

        let t1 = t0 + Duration::from_secs(3);
        let msg2 = make_msg("twitch", "#other", "2", "hey", now_ms);
        assert!(evaluate_live_alert(&msg2, &plain_verdict(), now_ms, t1).is_none());

        let t2 = t0 + Duration::from_secs(9);
        assert!(evaluate_live_alert(&msg, &plain_verdict(), now_ms, t2).is_none());
        let alert2 = evaluate_live_alert(&msg2, &plain_verdict(), now_ms, t2)
            .expect("different user/room after 8s");
        assert_eq!(alert2.member_number, 7);
        assert_eq!(alert2.tier, "mythic");

        ChatRules::set_own_identity("", "");
        reset_state();
    }

    #[test]
    fn sound_mode_respects_chat_profile_mute_and_preserves_youtube_case() {
        let _lock = TEST_MUTEX.lock().unwrap_or_else(|e| e.into_inner());
        let _own = ChatRules::own_identity_test_lock();
        let _reg = cosmetics_registry::TEST_LOCK
            .lock()
            .unwrap_or_else(|e| e.into_inner());
        let _sm_guard = crate::services::streamer_mode::TEST_LOCK
            .lock()
            .unwrap_or_else(|e| e.into_inner());
        reset_state();
        ChatRules::set_own_identity("", "");
        cosmetics_registry::set_for_test(&[("42", 42)], vec![], &[], &[], vec![]);
        member_alias::invalidate();
        member_alias::seed_for_test("youtube:UCabc123", Some("42"));

        refresh(&settings_with_notify(json!("sound")));
        let now_ms = 1_760_000_000_000i64;
        let t0 = Instant::now();
        let yt = make_msg(
            "youtube",
            "youtube:AbCdEf12345",
            "UCabc123",
            "hello from yt",
            now_ms,
        );
        let alert = evaluate_live_alert(&yt, &plain_verdict(), now_ms, t0).expect("yt alert");
        assert_eq!(alert.room, "youtube:abcdef12345");
        assert_eq!(alert.open_key, "youtube:AbCdEf12345");
        assert_eq!(alert.channel, "AbCdEf12345");
        assert!(alert.watch_url.contains("AbCdEf12345"));
        assert!(!alert.silent);

        let mut muted_profile = Settings::default();
        muted_profile.chat_profiles.active_id = Some("quiet".into());
        let mut prof = crate::models::settings::ChatProfile {
            id: "quiet".into(),
            name: "Quiet".into(),
            ..Default::default()
        };
        prof.overrides.mute_highlight_sounds = Some(true);
        muted_profile.chat_profiles.profiles = vec![prof];
        ChatProfiles::refresh(&muted_profile);
        let t1 = t0 + Duration::from_secs(61);
        let alert_muted = evaluate_live_alert(&yt, &plain_verdict(), now_ms, t1)
            .expect("muted profile still alerts silently");
        assert!(alert_muted.silent);

        let tt = make_msg("tiktok", "tiktok:someone", "12345", "hi", now_ms);
        assert_eq!(
            resolve_visible_member(&tt.provider, &tt.user_id),
            MemberLookup::MissCached
        );

        member_alias::invalidate();
        reset_state();
    }

    #[test]
    fn cooldown_evicts_oldest_when_at_256_cap() {
        let mut cd = CooldownState::default();
        let base = Instant::now();
        for i in 0..MAX_COOLDOWN_ENTRIES {
            let t = base + Duration::from_millis(i as u64);
            cd.per_key
                .insert((format!("room-{i}"), format!("u-{i}")), t);
        }
        assert_eq!(cd.per_key.len(), MAX_COOLDOWN_ENTRIES);
        let claim_at = base + Duration::from_secs(10);
        assert!(cd.try_claim("room-new", "u-new", claim_at));
        assert_eq!(cd.per_key.len(), MAX_COOLDOWN_ENTRIES);
        assert!(!cd
            .per_key
            .contains_key(&("room-0".to_string(), "u-0".to_string())));
        assert!(cd
            .per_key
            .contains_key(&("room-new".to_string(), "u-new".to_string())));
    }

    #[test]
    fn desktop_window_routing_picks_single_target() {
        assert_eq!(
            pick_desktop_route(
                true,
                &[
                    ("multichat-1".into(), true, true),
                    ("multichat-2".into(), true, false)
                ]
            ),
            "multichat-1"
        );
        assert_eq!(
            pick_desktop_route(
                false,
                &[
                    ("multichat-2".into(), true, false),
                    ("multichat-1".into(), true, false)
                ]
            ),
            "multichat-1"
        );
        assert_eq!(
            pick_desktop_route(true, &[("multichat-1".into(), true, false)]),
            "main"
        );
        assert_eq!(pick_desktop_route(false, &[]), "main");
    }

    struct StreamerModeResetGuard;

    impl Drop for StreamerModeResetGuard {
        fn drop(&mut self) {
            StreamerMode::reset_for_test();
        }
    }

    fn make_pending(id: &str, room: &str, channel: &str) -> PendingAlert {
        PendingAlert {
            id: id.into(),
            room: room.into(),
            open_key: room.into(),
            watch_url: format!("https://twitch.tv/{channel}"),
            provider: "twitch".into(),
            channel: channel.into(),
            display_name: "BobTheBuilder".into(),
            body: "hello there".into(),
            arrival_at_ms: 1_760_000_000_000,
        }
    }

    #[test]
    fn finalize_pending_alert_enforces_visibility_mute_badge_off_and_cooldown() {
        let _lock = TEST_MUTEX.lock().unwrap_or_else(|e| e.into_inner());
        let _own = ChatRules::own_identity_test_lock();
        let _reg = cosmetics_registry::TEST_LOCK
            .lock()
            .unwrap_or_else(|e| e.into_inner());
        let _sm_guard = crate::services::streamer_mode::TEST_LOCK
            .lock()
            .unwrap_or_else(|e| e.into_inner());
        let _sm_reset = StreamerModeResetGuard;
        reset_state();
        ChatRules::set_own_identity("me", "999");
        cosmetics_registry::set_for_test(
            &[("1", 1), ("2", 7), ("999", 5)],
            vec![],
            &[],
            &[],
            vec![],
        );

        let pending = make_pending("p-1", "symfuhny", "symfuhny");
        let t0 = Instant::now();

        assert!(finalize_pending_alert(&pending, "1", t0).is_none());

        refresh(&settings_with_notify(json!("toast")));

        assert!(finalize_pending_alert(&pending, "999", t0).is_none());

        mention_inbox::set_visible_rooms(vec!["symfuhny".into()]);
        assert!(finalize_pending_alert(&pending, "1", t0).is_none());
        mention_inbox::set_visible_rooms(Vec::new());

        let mut muted = Settings::default();
        muted.mentions.muted_channels = vec!["symfuhny".into()];
        mention_inbox::refresh(&muted);
        assert!(finalize_pending_alert(&pending, "1", t0).is_none());
        mention_inbox::refresh(&Settings::default());

        cosmetics_registry::set_badge_off_for_test(&["1"]);
        assert!(finalize_pending_alert(&pending, "1", t0).is_none());
        cosmetics_registry::set_badge_off_for_test(&[]);

        let emitted = finalize_pending_alert(&pending, "1", t0).expect("should emit");
        assert_eq!(emitted.id, "p-1");
        assert_eq!(emitted.user_id, "1");
        assert_eq!(emitted.member_number, 1);
        assert_eq!(emitted.tier, "ethereal");
        assert_eq!(emitted.mode, "toast");
        assert!(emitted.silent);

        assert!(finalize_pending_alert(&pending, "2", t0 + Duration::from_secs(3)).is_none());
        assert!(finalize_pending_alert(&pending, "1", t0 + Duration::from_secs(9)).is_none());

        let other = make_pending("p-2", "otherchan", "otherchan");
        let second = finalize_pending_alert(&other, "2", t0 + Duration::from_secs(9))
            .expect("different room/member after global cooldown");
        assert_eq!(second.member_number, 7);
        assert_eq!(second.tier, "mythic");

        let after_room_cd = finalize_pending_alert(&pending, "1", t0 + Duration::from_secs(61))
            .expect("same room/member after per-user cooldown");
        assert_eq!(after_room_cd.id, "p-1");

        ChatRules::set_own_identity("", "");
        reset_state();
    }

    #[test]
    fn alias_batch_upgrades_key_to_alert_and_caps_at_200() {
        let _lock = TEST_MUTEX.lock().unwrap_or_else(|e| e.into_inner());
        clear_alias_batch();

        enqueue_alias_key("kick:100".to_string());
        {
            let batch = alias_batch_lock().lock().unwrap_or_else(|e| e.into_inner());
            assert!(matches!(batch.pending.get("kick:100"), Some(None)));
        }

        let upgraded = make_pending("upgrade-1", "kick:xqc", "xqc");
        enqueue_alias_alert("kick:100".to_string(), upgraded.clone());
        {
            let batch = alias_batch_lock().lock().unwrap_or_else(|e| e.into_inner());
            let entry = batch.pending.get("kick:100").and_then(|v| v.as_ref());
            assert_eq!(entry.map(|p| p.id.as_str()), Some("upgrade-1"));
        }

        enqueue_alias_key("kick:100".to_string());
        {
            let batch = alias_batch_lock().lock().unwrap_or_else(|e| e.into_inner());
            let entry = batch.pending.get("kick:100").and_then(|v| v.as_ref());
            assert_eq!(entry.map(|p| p.id.as_str()), Some("upgrade-1"));
        }

        for i in 0..(MAX_PENDING_ALIASES - 1) {
            enqueue_alias_key(format!("kick:fill-{i}"));
        }
        {
            let batch = alias_batch_lock().lock().unwrap_or_else(|e| e.into_inner());
            assert_eq!(batch.pending.len(), MAX_PENDING_ALIASES);
        }

        enqueue_alias_key("kick:overflow-key".to_string());
        enqueue_alias_alert("kick:overflow-alert".to_string(), upgraded.clone());
        {
            let batch = alias_batch_lock().lock().unwrap_or_else(|e| e.into_inner());
            assert_eq!(batch.pending.len(), MAX_PENDING_ALIASES);
            assert!(!batch.pending.contains_key("kick:overflow-key"));
            assert!(!batch.pending.contains_key("kick:overflow-alert"));
        }

        let existing_upgrade = make_pending("existing-upgrade", "kick:fill-0", "fill-0");
        enqueue_alias_alert("kick:fill-0".to_string(), existing_upgrade);
        {
            let batch = alias_batch_lock().lock().unwrap_or_else(|e| e.into_inner());
            assert_eq!(batch.pending.len(), MAX_PENDING_ALIASES);
            let entry = batch.pending.get("kick:fill-0").and_then(|v| v.as_ref());
            assert_eq!(entry.map(|p| p.id.as_str()), Some("existing-upgrade"));
        }

        clear_alias_batch();
    }

    #[test]
    fn streamer_mode_suppresses_evaluate_live_alert_and_restores_cleanly() {
        let _lock = TEST_MUTEX.lock().unwrap_or_else(|e| e.into_inner());
        let _own = ChatRules::own_identity_test_lock();
        let _reg = cosmetics_registry::TEST_LOCK
            .lock()
            .unwrap_or_else(|e| e.into_inner());
        let _sm_guard = crate::services::streamer_mode::TEST_LOCK
            .lock()
            .unwrap_or_else(|e| e.into_inner());
        let _sm_reset = StreamerModeResetGuard;
        reset_state();
        ChatRules::set_own_identity("", "");
        cosmetics_registry::set_for_test(&[("1", 1)], vec![], &[], &[], vec![]);
        refresh(&settings_with_notify(json!("toast")));

        let now_ms = 1_760_000_000_000i64;
        let t0 = Instant::now();
        let msg = make_msg("twitch", "#symfuhny", "1", "yo check this out", now_ms);

        let mut sm_on = Settings::default();
        sm_on
            .extra
            .insert("streamer_mode".to_string(), json!({ "mode": "on" }));
        StreamerMode::refresh(&sm_on);
        StreamerMode::set_broadcast_detected_for_test(false);
        assert!(StreamerMode::is_active());
        assert!(evaluate_live_alert(&msg, &plain_verdict(), now_ms, t0).is_none());

        StreamerMode::reset_for_test();
        assert!(!StreamerMode::is_active());
        let alert = evaluate_live_alert(&msg, &plain_verdict(), now_ms, t0)
            .expect("alert emits once streamer mode is off");
        assert_eq!(alert.user_id, "1");

        reset_state();
    }
}
