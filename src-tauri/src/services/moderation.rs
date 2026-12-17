//! One door for chat moderation on every platform.
//!
//! The page used to pick the platform API itself in seven places (the hover
//! dock, the drag buckets, the user card, slash commands, /nuke, keyboard
//! moderation and the phone's mod sheet), each with its own copy of Kick's
//! round-to-minutes rule and its own toast wording. Now a surface names the
//! chatter and the action, and this module decides which API answers, what
//! the platform will really apply, and how to say what happened.
//!
//! It also owns the timeout steps a surface offers (the hover dock's list and
//! the row slider), because what a step means depends on the platform: Kick
//! only takes whole minutes up to a week, YouTube has a single fixed timeout,
//! Twitch stops at 14 days.

use anyhow::{anyhow, Result};
use serde::{Deserialize, Serialize};

use crate::services::twitch_service::TwitchService;

/// Twitch's longest timeout; anything longer has to be a ban.
pub const TWITCH_MAX_TIMEOUT_SECS: u32 = 1_209_600;
/// Kick takes timeouts in whole minutes, 1 to 10080 (one week).
pub const KICK_MAX_TIMEOUT_MINUTES: u32 = 10_080;
/// YouTube offers one timeout length, whatever was asked for.
pub const YOUTUBE_TIMEOUT_SECS: u32 = 300;

/// The hover dock's timeouts when the viewer has not set their own.
pub const DEFAULT_DOCK_TIMEOUTS: [u32; 4] = [1, 600, 3_600, 86_400];
/// The slider's timeouts by default (between its Delete and Ban steps).
pub const DEFAULT_SLIDER_TIMEOUTS: [u32; 7] = [60, 300, 600, 1_800, 3_600, 86_400, 604_800];
/// The line buttons' timeouts by default (between their Delete and Ban). Kept
/// short: the buttons sit on every line, so each one costs line width.
pub const DEFAULT_LINE_TIMEOUTS: [u32; 1] = [600];
/// More timeouts than this stop fitting the dock and the slider.
const MAX_TIMEOUTS: usize = 8;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Platform {
    Twitch,
    Kick,
    YouTube,
}

impl Platform {
    /// The page's provider id. Anything unknown is Twitch, the app's home
    /// platform, which is also what every caller assumed before.
    pub fn from_provider(provider: Option<&str>) -> Self {
        match provider.map(str::to_ascii_lowercase).as_deref() {
            Some("kick") => Platform::Kick,
            Some("youtube") => Platform::YouTube,
            _ => Platform::Twitch,
        }
    }
}

#[derive(Debug, Clone, Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum ModAction {
    Timeout {
        seconds: u32,
    },
    Ban,
    /// Lifts a ban or a timeout (one API on every platform). `timeout` only
    /// changes the words: "Removed the timeout on X" rather than "Unbanned X".
    Unban {
        #[serde(default)]
        timeout: bool,
    },
    Delete {
        #[serde(rename = "messageId")]
        message_id: String,
    },
    /// A Twitch warning the chatter must acknowledge before they can chat
    /// again. The request's `reason` is what they see, so one is required.
    Warn,
}

/// Who to act on, where, and how. Ids are the platform's own: a Twitch user
/// id, a numeric Kick id, a YouTube channel id.
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ModRequest {
    #[serde(default)]
    pub provider: Option<String>,
    /// The channel owner's id (Twitch and Kick).
    #[serde(default)]
    pub broadcaster_id: Option<String>,
    /// The channel slug (YouTube). A `youtube:` prefix is accepted.
    #[serde(default)]
    pub channel: Option<String>,
    /// The chatter. Not needed to delete a message.
    #[serde(default)]
    pub target_user_id: Option<String>,
    /// The chatter's display name, for the words only.
    #[serde(default)]
    pub target_name: Option<String>,
    pub action: ModAction,
    #[serde(default)]
    pub reason: Option<String>,
    /// With no reason given, use the first saved ban reason.
    #[serde(default)]
    pub use_saved_reason: bool,
    /// The words after the name in a typed `/timeout` ("10m spam", "spam").
    /// With a Timeout action they set its length and reason (`typed_timeout`).
    #[serde(default)]
    pub typed: Option<String>,
    /// One press of a button or key (a card's Ban, the hover dock, a line
    /// button, the B key). With "Ban confirmation" on, such a Ban arms on the
    /// first press and runs on a second within `BAN_CONFIRM_MS`. Gestures (the
    /// slider, the phone's swipe and hold menu), the reason picker and typed
    /// commands leave it off.
    #[serde(default)]
    pub one_press: bool,
}

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ModOutcome {
    /// The timeout the platform really applied, in seconds.
    pub applied_seconds: Option<u32>,
    /// What happened, ready for a toast. Empty for a press too soon after the
    /// first, which has nothing new to say.
    pub message: String,
    /// A ban or timeout, which an Unban reverses.
    pub undoable: bool,
    /// Set when nothing happened yet: the ban runs on a second press within
    /// this many milliseconds.
    pub confirm_ms: Option<u32>,
}

#[derive(Debug, Clone, Copy, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum StepAction {
    Delete,
    Timeout,
    Ban,
}

/// One step of the dock's timeout list or the slider, mildest first.
#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ModStep {
    pub action: StepAction,
    /// The timeout as the platform applies it; `None` for Delete and Ban.
    pub seconds: Option<u32>,
    pub label: String,
}

impl ModStep {
    fn timeout(seconds: u32) -> Self {
        ModStep { action: StepAction::Timeout, seconds: Some(seconds), label: duration_label(seconds) }
    }
    fn delete() -> Self {
        ModStep { action: StepAction::Delete, seconds: None, label: tr(ModText::StepDelete) }
    }
    fn ban() -> Self {
        ModStep { action: StepAction::Ban, seconds: None, label: tr(ModText::StepBan) }
    }
}

/// Which steps the slider offers. The order is fixed (Delete, the timeouts
/// shortest first, Ban) so further right always means harsher.
#[derive(Debug, Clone, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct SliderConfig {
    pub delete: bool,
    pub timeouts: Vec<u32>,
    pub ban: bool,
}

/// The timeout `platform` will really apply when asked for `seconds`.
pub fn applied_timeout(platform: Platform, seconds: u32) -> u32 {
    match platform {
        Platform::Twitch => seconds.clamp(1, TWITCH_MAX_TIMEOUT_SECS),
        Platform::Kick => kick_minutes(seconds) * 60,
        Platform::YouTube => YOUTUBE_TIMEOUT_SECS,
    }
}

/// Kick minutes for a timeout of `seconds`: rounded UP (a 70 s timeout must not
/// quietly become 60 s), at least one minute (zero would lift it), at most a week.
pub fn kick_minutes(seconds: u32) -> u32 {
    seconds.div_ceil(60).clamp(1, KICK_MAX_TIMEOUT_MINUTES)
}

/// A timeout length typed into Settings: "45m", "1h30m", "1h 30m", "90s",
/// "2d", "1w", the words ("45 minutes", "2 hours"), or a bare number, read
/// as minutes. None when it does not read as a length or falls outside what
/// Twitch allows (1 s to 14 d).
pub fn parse_timeout_text(text: &str) -> Option<u32> {
    let t = text.trim().to_ascii_lowercase();
    if t.is_empty() {
        return None;
    }
    if t.chars().all(|c| c.is_ascii_digit()) {
        let minutes: u64 = t.parse().ok()?;
        return u32::try_from(minutes.checked_mul(60)?)
            .ok()
            .filter(|s| (1..=TWITCH_MAX_TIMEOUT_SECS).contains(s));
    }
    let mut total: u64 = 0;
    let mut chars = t.chars().filter(|c| !c.is_whitespace() && *c != ',').peekable();
    let mut any = false;
    while chars.peek().is_some() {
        let mut digits = String::new();
        while let Some(c) = chars.peek().filter(|c| c.is_ascii_digit()) {
            digits.push(*c);
            chars.next();
        }
        let mut unit = String::new();
        while let Some(c) = chars.peek().filter(|c| c.is_ascii_alphabetic()) {
            unit.push(*c);
            chars.next();
        }
        if digits.is_empty() || unit.is_empty() {
            return None;
        }
        let size: u64 = match unit.as_str() {
            "s" | "sec" | "secs" | "second" | "seconds" => 1,
            "m" | "min" | "mins" | "minute" | "minutes" => 60,
            "h" | "hr" | "hrs" | "hour" | "hours" => 3_600,
            "d" | "day" | "days" => 86_400,
            "w" | "wk" | "wks" | "week" | "weeks" => 604_800,
            _ => return None,
        };
        total = total.checked_add(digits.parse::<u64>().ok()?.checked_mul(size)?)?;
        any = true;
    }
    if !any {
        return None;
    }
    u32::try_from(total).ok().filter(|s| (1..=TWITCH_MAX_TIMEOUT_SECS).contains(s))
}

/// A typed length as a timeout step (its seconds and Rust's label), or why it
/// is not one, in the words Settings shows.
pub fn typed_timeout_step(text: &str) -> Result<ModStep, String> {
    parse_timeout_text(text)
        .map(ModStep::timeout)
        .ok_or_else(|| tr(ModText::LengthInvalid))
}

/// A short label in the largest unit that fits: one part when it divides
/// evenly ("10m", "1d", "2w"), otherwise the two largest parts ("1m 30s",
/// "1h 30m").
pub fn duration_label(seconds: u32) -> String {
    const UNITS: [(u32, &str); 5] = [(604_800, "w"), (86_400, "d"), (3_600, "h"), (60, "m"), (1, "s")];
    if let Some((size, unit)) = UNITS.iter().find(|(size, _)| seconds >= *size) {
        if seconds % size == 0 {
            return format!("{}{}", seconds / size, unit);
        }
    }
    let mut parts = Vec::new();
    let mut rest = seconds;
    for (size, unit) in UNITS {
        if rest >= size {
            parts.push(format!("{}{}", rest / size, unit));
            rest %= size;
        }
        if parts.len() == 2 {
            break;
        }
    }
    if parts.is_empty() {
        "0s".to_string()
    } else {
        parts.join(" ")
    }
}

/// The timeouts `platform` applies for `list`, shortest first, with the ones
/// it would merge (Kick's sub-minute lengths, YouTube's single length) folded
/// together. Out-of-range entries are dropped.
fn applied_timeouts(platform: Platform, list: &[u32]) -> Vec<u32> {
    let mut applied: Vec<u32> = list
        .iter()
        .copied()
        .filter(|s| (1..=TWITCH_MAX_TIMEOUT_SECS).contains(s))
        .take(MAX_TIMEOUTS)
        .map(|s| applied_timeout(platform, s))
        .collect();
    applied.sort_unstable();
    applied.dedup();
    applied
}

/// The hover dock's timeouts on `platform`, then Ban. An empty or unusable
/// list falls back to the defaults.
pub fn timeout_steps(platform: Platform, presets: &[u32]) -> Vec<ModStep> {
    let mut timeouts = applied_timeouts(platform, presets);
    if timeouts.is_empty() {
        timeouts = applied_timeouts(platform, &DEFAULT_DOCK_TIMEOUTS);
    }
    let mut steps: Vec<ModStep> = timeouts.into_iter().map(ModStep::timeout).collect();
    steps.push(ModStep::ban());
    steps
}

/// The slider's steps on `platform`: Delete, the timeouts it applies, Ban,
/// each only when turned on. Empty when everything is off.
pub fn slider_steps(platform: Platform, config: &SliderConfig) -> Vec<ModStep> {
    let mut steps = Vec::new();
    if config.delete {
        steps.push(ModStep::delete());
    }
    steps.extend(applied_timeouts(platform, &config.timeouts).into_iter().map(ModStep::timeout));
    if config.ban {
        steps.push(ModStep::ban());
    }
    steps
}

/// The slider as the viewer set it up (typed `chat_design` fields).
fn saved_slider_config() -> SliderConfig {
    crate::services::providers::setting(|s| SliderConfig {
        delete: s.chat_design.mod_slider_delete,
        timeouts: s.chat_design.mod_slider_timeouts.clone(),
        ban: s.chat_design.mod_slider_ban,
    })
    .unwrap_or_else(|| SliderConfig {
        delete: true,
        timeouts: DEFAULT_SLIDER_TIMEOUTS.to_vec(),
        ban: true,
    })
}

/// The slider's steps for `provider`, from `config` when given (the page's
/// copy, which can be a moment ahead of the saved one mid-edit), else saved.
pub fn slider_steps_for(provider: Option<&str>, config: Option<SliderConfig>) -> Vec<ModStep> {
    let config = config.unwrap_or_else(saved_slider_config);
    slider_steps(Platform::from_provider(provider), &config)
}

/// The viewer's timeout list (`moderation.timeout_presets`, seconds). The
/// moderation group is untyped on this side, so it is read off the catch-all.
fn saved_presets() -> Vec<u32> {
    crate::services::providers::setting(|s| {
        s.extra
            .get("moderation")
            .and_then(|m| m.get("timeout_presets"))
            .and_then(|v| v.as_array())
            .map(|list| {
                list.iter()
                    .filter_map(|n| n.as_f64())
                    .filter(|n| n.is_finite() && *n >= 1.0)
                    .map(|n| n.min(u32::MAX as f64) as u32)
                    .collect()
            })
            .unwrap_or_default()
    })
    .unwrap_or_default()
}

fn saved_reason() -> Option<String> {
    crate::services::providers::setting(|s| {
        s.extra
            .get("moderation")
            .and_then(|m| m.get("saved_ban_reasons"))
            .and_then(|v| v.as_array())
            .and_then(|list| list.first())
            .and_then(|r| r.as_str())
            .map(|r| r.trim().to_string())
            .filter(|r| !r.is_empty())
    })
    .flatten()
}

/// How long a first press on Ban waits for the second.
pub const BAN_CONFIRM_MS: u32 = 3_000;
/// A second press sooner than this is the same press: 500 ms is Windows'
/// default double-click time, so a habitual double-click never confirms.
pub const BAN_CONFIRM_MIN_MS: u32 = 500;

/// "Ban confirmation" in Moderation settings; off unless turned on.
fn confirm_bans_on() -> bool {
    crate::services::providers::setting(|s| {
        s.extra
            .get("moderation")
            .and_then(|m| m.get("confirm_bans"))
            .and_then(|v| v.as_bool())
            .unwrap_or(false)
    })
    .unwrap_or(false)
}

/// First presses waiting for their second, by platform, channel and chatter.
/// Rust holds them so the card, the dock, the line buttons, the B key and a
/// popout all count toward the same ban.
static ARMED_BANS: std::sync::OnceLock<std::sync::Mutex<std::collections::HashMap<String, i64>>> =
    std::sync::OnceLock::new();

/// What one press on a one-press Ban means.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum BanPress {
    /// The first press: nothing happens yet.
    Armed,
    /// Within `BAN_CONFIRM_MIN_MS` of the first: still the same press.
    TooSoon { left_ms: u32 },
    /// The second press inside the window: ban.
    Confirmed,
}

/// Read one press against the presses waiting in `armed`. Pure over the map,
/// for tests.
pub fn press_ban(armed: &mut std::collections::HashMap<String, i64>, key: &str, now_ms: i64) -> BanPress {
    let window = i64::from(BAN_CONFIRM_MS);
    armed.retain(|_, at| now_ms - *at <= window);
    match armed.get(key).copied() {
        Some(at) if now_ms - at < i64::from(BAN_CONFIRM_MIN_MS) => {
            BanPress::TooSoon { left_ms: (window - (now_ms - at)).max(0) as u32 }
        }
        Some(_) => {
            armed.remove(key);
            BanPress::Confirmed
        }
        None => {
            armed.insert(key.to_string(), now_ms);
            BanPress::Armed
        }
    }
}

/// The answer to a press that has not banned yet. `say` is false for a press
/// too soon after the first, which leaves the first prompt to speak.
pub fn confirm_outcome(platform: Platform, name: &str, left_ms: u32, say: bool) -> ModOutcome {
    let text = if platform == Platform::YouTube { ModText::ConfirmHide } else { ModText::ConfirmBan };
    ModOutcome {
        applied_seconds: None,
        message: if say {
            tr_args(text, &[("name", shown(name).into()), ("seconds", (BAN_CONFIRM_MS / 1000).into())])
        } else {
            String::new()
        },
        undoable: false,
        confirm_ms: Some(left_ms),
    }
}

/// The steps for `provider`, from `presets` when given, else the saved list.
pub fn steps_for(provider: Option<&str>, presets: Option<Vec<u32>>) -> Vec<ModStep> {
    let list = presets.unwrap_or_else(saved_presets);
    timeout_steps(Platform::from_provider(provider), &list)
}

fn name_of(req: &ModRequest) -> String {
    req.target_name
        .as_deref()
        .map(str::trim)
        .filter(|n| !n.is_empty())
        .map(str::to_string)
        .unwrap_or_default()
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum ModText {
    StepDelete,
    StepBan,
    LengthInvalid,
    ConfirmBan,
    ConfirmHide,
    Someone,
    DoneTimeout,
    DoneBan,
    DoneHide,
    DoneUntimeout,
    DoneUnhide,
    DoneUnban,
    DoneDelete,
    DoneDeleteFrom,
    DoneWarn,
    WarnNeedsReason,
    WarnTwitchOnly,
}

impl ModText {
    #[cfg(test)]
    const ALL: &'static [Self] = &[
        Self::StepDelete,
        Self::StepBan,
        Self::LengthInvalid,
        Self::ConfirmBan,
        Self::ConfirmHide,
        Self::Someone,
        Self::DoneTimeout,
        Self::DoneBan,
        Self::DoneHide,
        Self::DoneUntimeout,
        Self::DoneUnhide,
        Self::DoneUnban,
        Self::DoneDelete,
        Self::DoneDeleteFrom,
        Self::DoneWarn,
        Self::WarnNeedsReason,
        Self::WarnTwitchOnly,
    ];

    const fn label_key(self) -> &'static str {
        match self {
            Self::StepDelete => "mod-step-delete",
            Self::StepBan => "mod-step-ban",
            Self::LengthInvalid => "mod-length-invalid",
            Self::ConfirmBan => "mod-confirm-ban",
            Self::ConfirmHide => "mod-confirm-hide",
            Self::Someone => "mod-someone",
            Self::DoneTimeout => "mod-done-timeout",
            Self::DoneBan => "mod-done-ban",
            Self::DoneHide => "mod-done-hide",
            Self::DoneUntimeout => "mod-done-untimeout",
            Self::DoneUnhide => "mod-done-unhide",
            Self::DoneUnban => "mod-done-unban",
            Self::DoneDelete => "mod-done-delete",
            Self::DoneDeleteFrom => "mod-done-delete-from",
            Self::DoneWarn => "mod-done-warn",
            Self::WarnNeedsReason => "mod-warn-needs-reason",
            Self::WarnTwitchOnly => "mod-warn-twitch-only",
        }
    }
}

fn tr(text: ModText) -> String {
    crate::services::i18n::t(text.label_key())
}

fn tr_args(text: ModText, args: &[(&str, sn_i18n::FluentValue<'_>)]) -> String {
    crate::services::i18n::t_args(text.label_key(), args)
}

/// The chatter's name, or the words for one when the request named nobody.
fn shown(name: &str) -> String {
    if name.is_empty() { tr(ModText::Someone) } else { name.to_string() }
}

fn about(text: ModText, name: &str) -> String {
    tr_args(text, &[("name", shown(name).into())])
}

/// What a successful action did, in words.
pub fn outcome_for(platform: Platform, action: &ModAction, name: &str) -> ModOutcome {
    match action {
        ModAction::Timeout { seconds } => {
            let applied = applied_timeout(platform, *seconds);
            ModOutcome {
                applied_seconds: Some(applied),
                message: tr_args(ModText::DoneTimeout, &[("name", shown(name).into()), ("length", duration_label(applied).into())]),
                undoable: true,
                confirm_ms: None,
            }
        }
        // YouTube calls its ban "hide user from channel".
        ModAction::Ban => ModOutcome {
            applied_seconds: None,
            message: if platform == Platform::YouTube {
                about(ModText::DoneHide, name)
            } else {
                about(ModText::DoneBan, name)
            },
            undoable: true,
            confirm_ms: None,
        },
        ModAction::Unban { timeout } => ModOutcome {
            applied_seconds: None,
            message: if *timeout {
                about(ModText::DoneUntimeout, name)
            } else if platform == Platform::YouTube {
                about(ModText::DoneUnhide, name)
            } else {
                about(ModText::DoneUnban, name)
            },
            undoable: false,
            confirm_ms: None,
        },
        ModAction::Delete { .. } => ModOutcome {
            applied_seconds: None,
            message: if name.is_empty() { tr(ModText::DoneDelete) } else { about(ModText::DoneDeleteFrom, name) },
            undoable: false,
            confirm_ms: None,
        },
        ModAction::Warn => ModOutcome {
            applied_seconds: None,
            message: about(ModText::DoneWarn, name),
            undoable: false,
            confirm_ms: None,
        },
    }
}

#[derive(Debug, Clone, Copy)]
enum NeedField {
    Channel,
    Chatter,
}

fn need<'a>(value: &'a Option<String>, what: NeedField) -> Result<&'a str> {
    value
        .as_deref()
        .map(str::trim)
        .filter(|v| !v.is_empty())
        .ok_or_else(|| {
            let msg = match what {
                NeedField::Channel => crate::services::i18n::t("rs-moderation-missing-channel"),
                NeedField::Chatter => crate::services::i18n::t("rs-moderation-missing-chatter"),
            };
            anyhow!(msg)
        })
}

fn kick_id(value: &Option<String>, what: NeedField) -> Result<u64> {
    need(value, what)?
        .parse::<u64>()
        .map_err(|_| {
            let msg = match what {
                NeedField::Channel => crate::services::i18n::t("rs-moderation-kick-channel-not-number"),
                NeedField::Chatter => crate::services::i18n::t("rs-moderation-kick-chatter-not-number"),
            };
            anyhow!(msg)
        })
}

fn youtube_slug(req: &ModRequest) -> Result<String> {
    let raw = need(&req.channel, NeedField::Channel)?;
    Ok(raw.strip_prefix("youtube:").unwrap_or(raw).to_string())
}

/// The words after the name in a typed `/timeout` as the seconds and the
/// reason, read the same on every app: a leading length (plain seconds, or
/// 30s, 10m, 1h30m, 2d, 1w) sets the time; without one it is Twitch's ten
/// minutes and every word is the reason.
pub fn typed_timeout(words: &str) -> (u32, Option<String>) {
    let words = words.trim();
    let (first, rest) = words.split_once(char::is_whitespace).unwrap_or((words, ""));
    let (seconds, reason) = match crate::services::slash_dispatch::parse_delay(first) {
        Some(ms) => ((ms / 1000).max(1), rest.trim()),
        None => (600, words),
    };
    (u32::try_from(seconds).unwrap_or(u32::MAX), Some(reason.to_string()).filter(|r| !r.is_empty()))
}

/// Folds a typed `/timeout` tail into the request's length and reason. A
/// reason the page gave on its own still wins.
fn settle_typed(req: &mut ModRequest) {
    if let (ModAction::Timeout { seconds }, Some(words)) = (&mut req.action, req.typed.take()) {
        let (typed_seconds, typed_reason) = typed_timeout(&words);
        *seconds = typed_seconds;
        req.reason = req.reason.take().or(typed_reason);
    }
}

/// Run one moderation action on the right platform. Errors carry the
/// platform's own reason ("Twitch refused the ban: ...").
pub async fn moderate(mut req: ModRequest) -> Result<ModOutcome> {
    settle_typed(&mut req);
    let platform = Platform::from_provider(req.provider.as_deref());
    if matches!(req.action, ModAction::Ban) && req.one_press && confirm_bans_on() {
        let key = format!(
            "{platform:?}|{}|{}",
            req.broadcaster_id.as_deref().or(req.channel.as_deref()).unwrap_or(""),
            req.target_user_id.as_deref().unwrap_or("")
        );
        let now = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_millis() as i64)
            .unwrap_or(0);
        // Scoped, so the lock is gone before any await below.
        let press = {
            let mut armed = ARMED_BANS.get_or_init(Default::default).lock().unwrap_or_else(|e| e.into_inner());
            press_ban(&mut armed, &key, now)
        };
        match press {
            BanPress::Armed => return Ok(confirm_outcome(platform, &name_of(&req), BAN_CONFIRM_MS, true)),
            BanPress::TooSoon { left_ms } => return Ok(confirm_outcome(platform, &name_of(&req), left_ms, false)),
            BanPress::Confirmed => {}
        }
    }
    let reason = req
        .reason
        .as_deref()
        .map(str::trim)
        .filter(|r| !r.is_empty())
        .map(str::to_string)
        .or_else(|| if req.use_saved_reason { saved_reason() } else { None });

    match (&req.action, platform) {
        (ModAction::Timeout { seconds }, Platform::Twitch) => {
            TwitchService::ban_user(
                need(&req.broadcaster_id, NeedField::Channel)?,
                need(&req.target_user_id, NeedField::Chatter)?,
                Some(applied_timeout(platform, *seconds)),
                reason.as_deref(),
            )
            .await?
        }
        (ModAction::Ban, Platform::Twitch) => {
            TwitchService::ban_user(
                need(&req.broadcaster_id, NeedField::Channel)?,
                need(&req.target_user_id, NeedField::Chatter)?,
                None,
                reason.as_deref(),
            )
            .await?
        }
        (ModAction::Unban { .. }, Platform::Twitch) => {
            TwitchService::unban_user(
                need(&req.broadcaster_id, NeedField::Channel)?,
                need(&req.target_user_id, NeedField::Chatter)?,
            )
            .await?
        }
        (ModAction::Delete { message_id }, Platform::Twitch) => {
            TwitchService::delete_chat_message(need(&req.broadcaster_id, NeedField::Channel)?, message_id).await?
        }
        (ModAction::Timeout { seconds }, Platform::Kick) => {
            crate::services::providers::kick::ban_user(
                kick_id(&req.broadcaster_id, NeedField::Channel)?,
                kick_id(&req.target_user_id, NeedField::Chatter)?,
                Some(kick_minutes(*seconds)),
                reason,
            )
            .await?
        }
        (ModAction::Ban, Platform::Kick) => {
            crate::services::providers::kick::ban_user(
                kick_id(&req.broadcaster_id, NeedField::Channel)?,
                kick_id(&req.target_user_id, NeedField::Chatter)?,
                None,
                reason,
            )
            .await?
        }
        (ModAction::Unban { .. }, Platform::Kick) => {
            crate::services::providers::kick::unban_user(
                kick_id(&req.broadcaster_id, NeedField::Channel)?,
                kick_id(&req.target_user_id, NeedField::Chatter)?,
            )
            .await?
        }
        (ModAction::Delete { message_id }, Platform::Kick) => {
            crate::services::providers::kick::delete_message(message_id).await?
        }
        (ModAction::Timeout { .. }, Platform::YouTube) => {
            crate::services::providers::youtube::ban_user(
                &youtube_slug(&req)?,
                need(&req.target_user_id, NeedField::Chatter)?,
                Some(YOUTUBE_TIMEOUT_SECS),
            )
            .await?
        }
        (ModAction::Ban, Platform::YouTube) => {
            crate::services::providers::youtube::ban_user(
                &youtube_slug(&req)?,
                need(&req.target_user_id, NeedField::Chatter)?,
                None,
            )
            .await?
        }
        (ModAction::Unban { .. }, Platform::YouTube) => {
            crate::services::providers::youtube::unban_user(
                &youtube_slug(&req)?,
                need(&req.target_user_id, NeedField::Chatter)?,
            )
            .await?
        }
        (ModAction::Delete { message_id }, Platform::YouTube) => {
            crate::services::providers::youtube::delete_message(&youtube_slug(&req)?, message_id).await?
        }
        (ModAction::Warn, Platform::Twitch) => {
            let reason = reason.as_deref().ok_or_else(|| anyhow!(tr(ModText::WarnNeedsReason)))?;
            TwitchService::warn_chat_user(
                need(&req.broadcaster_id, NeedField::Channel)?,
                need(&req.target_user_id, NeedField::Chatter)?,
                reason,
            )
            .await?
        }
        (ModAction::Warn, _) => return Err(anyhow!(tr(ModText::WarnTwitchOnly))),
    }

    Ok(outcome_for(platform, &req.action, &name_of(&req)))
}

/// `moderate`'s token-bound twin for the automation engine: Twitch Timeout and
/// Delete only, with the verified token and moderator id the caller holds, on
/// the engine's client and an injected base. It reads no stored token and no
/// setting (no saved reason, no ban confirmation), and a timeout is bounded
/// (`1..=TWITCH_MAX_TIMEOUT_SECS`; a permanent ban is not reachable here).
pub(crate) async fn moderate_token_bound(
    client: &reqwest::Client,
    base: &str,
    token: &str,
    moderator_id: &str,
    req: &ModRequest,
) -> Result<()> {
    match &req.action {
        ModAction::Timeout { seconds } if (1..=TWITCH_MAX_TIMEOUT_SECS).contains(seconds) => {
            TwitchService::timeout_user_engine(
                client,
                base,
                token,
                moderator_id,
                need(&req.broadcaster_id, NeedField::Channel)?,
                need(&req.target_user_id, NeedField::Chatter)?,
                *seconds,
                req.reason.as_deref(),
            )
            .await
        }
        ModAction::Delete { message_id } if !message_id.trim().is_empty() => {
            TwitchService::delete_chat_message_engine(
                client,
                base,
                token,
                moderator_id,
                need(&req.broadcaster_id, NeedField::Channel)?,
                message_id,
            )
            .await
        }
        _ => Err(anyhow!(crate::services::i18n::t("rs-moderation-automation-step-unavailable"))),
    }
}

/// What the viewer may do to one chat message, by Twitch's own rules. Helix
/// "Delete Chat Messages" refuses the broadcaster's messages and another
/// moderator's ("You may not delete the broadcaster's messages", "... another
/// moderator's messages"), so a moderator may delete their own; "Ban User"
/// refuses users who "may not be banned" or "put in a timeout": the
/// broadcaster, yourself, and a moderator unless the broadcaster does it.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum MessageReach {
    /// Delete, the timeouts and ban.
    All,
    /// The viewer's own message in a room they moderate (not their own room).
    DeleteOnly,
    /// A moderator's message, seen by the broadcaster: the timeouts and ban.
    NoDelete,
    /// Nothing: the broadcaster's message (the viewer's own included when it is
    /// their room), a moderator's seen by another moderator, Twitch staff, or a
    /// room the viewer does not moderate.
    Nothing,
}

impl MessageReach {
    pub fn can_delete(self) -> bool {
        matches!(self, Self::All | Self::DeleteOnly)
    }
    pub fn can_timeout(self) -> bool {
        matches!(self, Self::All | Self::NoDelete)
    }
}

/// The reach for a message by `target_id` wearing `target_badges` ("moderator"
/// or "moderator/1"), seen by `viewer_id` with `viewer` standing. Pure, for tests.
pub fn message_reach(viewer: crate::services::chat_send_limiter::Role, viewer_id: &str, target_id: &str, target_badges: &[String]) -> MessageReach {
    use crate::services::chat_send_limiter::Role;
    let broadcaster = viewer == Role::Broadcaster;
    if !(broadcaster || viewer == Role::Moderator) || target_id.is_empty() {
        return MessageReach::Nothing;
    }
    let has = |name: &str| target_badges.iter().any(|b| b == name || b.starts_with(&format!("{name}/")));
    let own = !viewer_id.is_empty() && target_id == viewer_id;
    if has("broadcaster") || (own && broadcaster) || has("staff") || has("admin") || has("global_mod") {
        return MessageReach::Nothing;
    }
    if own {
        return MessageReach::DeleteOnly;
    }
    if has("moderator") || has("lead_moderator") {
        return if broadcaster { MessageReach::NoDelete } else { MessageReach::Nothing };
    }
    MessageReach::All
}

/// The slider's steps a message allows.
pub fn steps_within(steps: Vec<ModStep>, reach: MessageReach) -> Vec<ModStep> {
    steps
        .into_iter()
        .filter(|s| match s.action {
            StepAction::Delete => reach.can_delete(),
            StepAction::Timeout | StepAction::Ban => reach.can_timeout(),
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_mod_text_key_resolves_in_every_locale() {
        for &locale in sn_i18n::LocaleId::ALL {
            let tr = sn_i18n::Translator::new(locale);
            for &item in ModText::ALL {
                assert!(
                    tr.try_t(item.label_key()).is_some(),
                    "{} missing in {}",
                    item.label_key(),
                    locale.code()
                );
            }
        }
    }

    #[test]
    fn a_warning_is_worded_and_cannot_be_undone() {
        let action: ModAction = serde_json::from_value(serde_json::json!({ "kind": "warn" })).unwrap();
        let out = outcome_for(Platform::Twitch, &action, "gus");
        assert_eq!(out.message, "Warned gus");
        assert!(!out.undoable);
    }

    #[test]
    fn a_ban_arms_ignores_a_double_click_and_confirms_on_a_real_second_press() {
        let mut armed = std::collections::HashMap::new();
        assert_eq!(press_ban(&mut armed, "k", 1_000), BanPress::Armed);
        assert_eq!(press_ban(&mut armed, "k", 1_200), BanPress::TooSoon { left_ms: 2_800 }, "a double-click is one press");
        assert_eq!(press_ban(&mut armed, "k", 1_900), BanPress::Confirmed);
        assert_eq!(press_ban(&mut armed, "k", 2_000), BanPress::Armed, "a confirmed press is used up");
        assert_eq!(press_ban(&mut armed, "other", 2_100), BanPress::Armed, "each chatter arms on its own");
        assert_eq!(press_ban(&mut armed, "k", 2_000 + 3_001), BanPress::Armed, "too late arms again");
    }

    #[test]
    fn a_first_press_says_what_the_second_will_do() {
        let first = confirm_outcome(Platform::Twitch, "gus", BAN_CONFIRM_MS, true);
        assert_eq!(first.message, "Press again within 3 seconds to ban gus");
        assert_eq!(first.confirm_ms, Some(BAN_CONFIRM_MS));
        assert!(!first.undoable);
        assert_eq!(
            confirm_outcome(Platform::YouTube, "bo", BAN_CONFIRM_MS, true).message,
            "Press again within 3 seconds to hide bo from chat"
        );
        assert_eq!(confirm_outcome(Platform::Twitch, "gus", 2_800, false).message, "", "too soon says nothing new");
        assert_eq!(outcome_for(Platform::Twitch, &ModAction::Ban, "gus").confirm_ms, None);
    }

    #[test]
    fn one_press_is_off_unless_a_surface_says_so() {
        let req: ModRequest = serde_json::from_value(serde_json::json!({ "action": { "kind": "ban" } })).unwrap();
        assert!(!req.one_press);
        let req: ModRequest =
            serde_json::from_value(serde_json::json!({ "action": { "kind": "ban" }, "onePress": true })).unwrap();
        assert!(req.one_press);
    }

    #[tokio::test]
    async fn a_warning_without_a_reason_or_off_twitch_is_refused_before_any_call() {
        let req = |provider: &str, reason: Option<&str>| ModRequest {
            provider: Some(provider.into()),
            broadcaster_id: Some("1".into()),
            channel: None,
            target_user_id: Some("2".into()),
            target_name: None,
            action: ModAction::Warn,
            reason: reason.map(str::to_string),
            use_saved_reason: false,
            typed: None,
            one_press: false,
        };
        assert!(moderate(req("twitch", Some("  "))).await.unwrap_err().to_string().contains("needs a reason"));
        assert!(moderate(req("kick", Some("spam"))).await.unwrap_err().to_string().contains("Twitch feature"));
    }

    #[test]
    fn typed_timeout_lengths() {
        assert_eq!(parse_timeout_text("45m"), Some(2_700));
        assert_eq!(parse_timeout_text(" 1h30m "), Some(5_400));
        assert_eq!(parse_timeout_text("1h 30m"), Some(5_400));
        assert_eq!(parse_timeout_text("90s"), Some(90));
        assert_eq!(parse_timeout_text("2d"), Some(172_800));
        assert_eq!(parse_timeout_text("1W"), Some(604_800));
        assert_eq!(parse_timeout_text("2 hours"), Some(7_200));
        assert_eq!(parse_timeout_text("45 minutes"), Some(2_700));
        assert_eq!(parse_timeout_text("15"), Some(900), "a bare number is minutes");
        assert_eq!(parse_timeout_text("14d"), Some(TWITCH_MAX_TIMEOUT_SECS));
        assert_eq!(parse_timeout_text("15d"), None, "past what Twitch allows");
        assert_eq!(parse_timeout_text("0m"), None);
        assert_eq!(parse_timeout_text(""), None);
        assert_eq!(parse_timeout_text("soon"), None);
        assert_eq!(parse_timeout_text("5x"), None);
        assert_eq!(parse_timeout_text("m5"), None);
        assert_eq!(parse_timeout_text("99999999999999999999d"), None);
    }

    fn labels(steps: &[ModStep]) -> Vec<&str> {
        steps.iter().map(|s| s.label.as_str()).collect()
    }

    fn default_slider() -> SliderConfig {
        SliderConfig { delete: true, timeouts: DEFAULT_SLIDER_TIMEOUTS.to_vec(), ban: true }
    }

    #[test]
    fn dock_steps_follow_the_list_and_end_in_a_ban() {
        let steps = timeout_steps(Platform::Twitch, &[]);
        assert_eq!(labels(&steps), ["1s", "10m", "1h", "1d", "Ban"]);
        assert_eq!(steps.last().unwrap().action, StepAction::Ban);
        // Sorted, deduped, unusable entries dropped.
        let custom = timeout_steps(Platform::Twitch, &[3_600, 0, 30, 3_600, 2_000_000]);
        assert_eq!(labels(&custom), ["30s", "1h", "Ban"]);
    }

    #[test]
    fn slider_runs_mildest_to_harshest() {
        let steps = slider_steps(Platform::Twitch, &default_slider());
        assert_eq!(labels(&steps), ["Delete", "1m", "5m", "10m", "30m", "1h", "1d", "1w", "Ban"]);
        assert_eq!(steps[0].action, StepAction::Delete);
        assert_eq!(steps[0].seconds, None);
        // Whatever order the list was saved in, timeouts sit shortest first
        // between Delete and Ban.
        let shuffled = SliderConfig { delete: false, timeouts: vec![86_400, 60], ban: true };
        assert_eq!(labels(&slider_steps(Platform::Twitch, &shuffled)), ["1m", "1d", "Ban"]);
        let none = SliderConfig { delete: false, timeouts: vec![], ban: false };
        assert!(slider_steps(Platform::Twitch, &none).is_empty());
    }

    #[test]
    fn kick_merges_sub_minute_steps_and_caps_at_a_week() {
        let steps = timeout_steps(Platform::Kick, &[1, 30, 60, 90, 1_209_600]);
        assert_eq!(labels(&steps), ["1m", "2m", "1w", "Ban"]);
        assert_eq!(kick_minutes(1), 1);
        assert_eq!(kick_minutes(61), 2);
        assert_eq!(kick_minutes(10_000_000), KICK_MAX_TIMEOUT_MINUTES);
        assert_eq!(applied_timeout(Platform::Kick, 70), 120);
    }

    #[test]
    fn line_buttons_default_to_delete_ten_minutes_ban() {
        // The line buttons ask for their steps through the slider's list builder.
        let line = SliderConfig { delete: true, timeouts: DEFAULT_LINE_TIMEOUTS.to_vec(), ban: true };
        assert_eq!(labels(&slider_steps(Platform::Twitch, &line)), ["Delete", "10m", "Ban"]);
        assert_eq!(labels(&slider_steps(Platform::Kick, &line)), ["Delete", "10m", "Ban"]);
        assert_eq!(labels(&slider_steps(Platform::YouTube, &line)), ["Delete", "5m", "Ban"]);
    }

    #[test]
    fn youtube_has_one_timeout() {
        let steps = slider_steps(Platform::YouTube, &default_slider());
        assert_eq!(labels(&steps), ["Delete", "5m", "Ban"]);
    }

    #[test]
    fn steps_serialize_for_the_page() {
        let v = serde_json::to_value(ModStep::timeout(600)).unwrap();
        assert_eq!(v, serde_json::json!({ "action": "timeout", "seconds": 600, "label": "10m" }));
        let cfg: SliderConfig =
            serde_json::from_value(serde_json::json!({ "delete": true, "timeouts": [60], "ban": false })).unwrap();
        assert_eq!(cfg, SliderConfig { delete: true, timeouts: vec![60], ban: false });
    }

    #[test]
    fn labels_read_like_people_write_them() {
        assert_eq!(duration_label(1), "1s");
        assert_eq!(duration_label(90), "1m 30s");
        assert_eq!(duration_label(5_400), "1h 30m");
        assert_eq!(duration_label(86_400), "1d");
        assert_eq!(duration_label(1_209_600), "2w");
    }

    #[test]
    fn outcome_words_report_what_the_platform_applied() {
        let o = outcome_for(Platform::Kick, &ModAction::Timeout { seconds: 30 }, "Ann");
        assert_eq!(o.applied_seconds, Some(60));
        assert_eq!(o.message, "Timed out Ann for 1m");
        assert!(o.undoable);
        let yt = outcome_for(Platform::YouTube, &ModAction::Timeout { seconds: 86_400 }, "Bo");
        assert_eq!(yt.message, "Timed out Bo for 5m");
        let lift = outcome_for(Platform::Twitch, &ModAction::Unban { timeout: true }, "Cy");
        assert_eq!(lift.message, "Removed the timeout on Cy");
        assert!(!lift.undoable);
    }

    #[test]
    fn requests_read_the_page_shape() {
        let req: ModRequest = serde_json::from_value(serde_json::json!({
            "provider": "kick",
            "broadcasterId": "12",
            "targetUserId": "34",
            "targetName": "Dee",
            "action": { "kind": "timeout", "seconds": 600 },
            "useSavedReason": true
        }))
        .unwrap();
        assert_eq!(Platform::from_provider(req.provider.as_deref()), Platform::Kick);
        assert!(matches!(req.action, ModAction::Timeout { seconds: 600 }));
        assert!(req.use_saved_reason);
        let del: ModRequest = serde_json::from_value(serde_json::json!({
            "action": { "kind": "delete", "messageId": "m1" }
        }))
        .unwrap();
        assert!(matches!(del.action, ModAction::Delete { ref message_id } if message_id == "m1"));
        let unban: ModRequest =
            serde_json::from_value(serde_json::json!({ "action": { "kind": "unban" } })).unwrap();
        assert!(matches!(unban.action, ModAction::Unban { timeout: false }));
    }

    #[test]
    fn a_typed_timeout_reads_the_same_on_every_app() {
        assert_eq!(typed_timeout("5m spam links"), (300, Some("spam links".to_string())));
        assert_eq!(typed_timeout("1h30m"), (5400, None));
        assert_eq!(typed_timeout("45 caps"), (45, Some("caps".to_string())));
        assert_eq!(typed_timeout("spam links"), (600, Some("spam links".to_string())));
        assert_eq!(typed_timeout("10x"), (600, Some("10x".to_string())));
        assert_eq!(typed_timeout(""), (600, None));
    }

    #[test]
    fn a_typed_tail_sets_the_requests_length_and_reason() {
        let mut req: ModRequest = serde_json::from_value(serde_json::json!({
            "provider": "kick",
            "action": { "kind": "timeout", "seconds": 600 },
            "typed": "2h being rude"
        }))
        .unwrap();
        settle_typed(&mut req);
        assert!(matches!(req.action, ModAction::Timeout { seconds: 7200 }));
        assert_eq!(req.reason.as_deref(), Some("being rude"));
        assert!(req.typed.is_none());
    }
}

#[cfg(test)]
mod reach_tests {
    use super::*;
    use crate::services::chat_send_limiter::Role;

    fn b(list: &[&str]) -> Vec<String> {
        list.iter().map(|s| s.to_string()).collect()
    }

    #[test]
    fn a_moderator_may_delete_their_own_message_and_nothing_more() {
        assert_eq!(message_reach(Role::Moderator, "7", "7", &b(&["moderator/1"])), MessageReach::DeleteOnly);
        let steps = steps_within(slider_steps(Platform::Twitch, &SliderConfig { delete: true, timeouts: vec![60], ban: true }), MessageReach::DeleteOnly);
        assert_eq!(steps.iter().map(|s| s.action).collect::<Vec<_>>(), vec![StepAction::Delete]);
    }

    #[test]
    fn nobody_acts_on_the_broadcasters_messages_not_even_the_broadcaster() {
        assert_eq!(message_reach(Role::Broadcaster, "1", "1", &b(&["broadcaster/1"])), MessageReach::Nothing);
        assert_eq!(message_reach(Role::Broadcaster, "1", "1", &[]), MessageReach::Nothing, "own room, own message, badge not seen yet");
        assert_eq!(message_reach(Role::Moderator, "7", "1", &b(&["broadcaster/1"])), MessageReach::Nothing);
    }

    #[test]
    fn moderators_and_each_other() {
        assert_eq!(message_reach(Role::Moderator, "7", "8", &b(&["moderator/1"])), MessageReach::Nothing);
        assert_eq!(message_reach(Role::Broadcaster, "1", "8", &b(&["moderator/1"])), MessageReach::NoDelete);
        assert_eq!(message_reach(Role::Moderator, "7", "9", &b(&["subscriber/12"])), MessageReach::All);
        assert_eq!(message_reach(Role::Viewer, "7", "9", &[]), MessageReach::Nothing);
        assert_eq!(message_reach(Role::Moderator, "7", "9", &b(&["staff/1"])), MessageReach::Nothing);
    }
}
