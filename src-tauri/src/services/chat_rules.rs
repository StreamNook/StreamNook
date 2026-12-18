//! Rust-owned chat rule engine: highlights, mentions, ignores, and saved
//! message filters, evaluated ONCE per message on the IRC lane and stamped
//! onto the wire frame's metadata. The React row reads the stamp; it no longer
//! runs a regex loop per row per window.
//!
//! Rules come from the frontend-managed settings groups that ride the
//! flattened `extra` map on `Settings` (`chat_highlights`, `chat_filters`,
//! `chat_query`). They are deserialized here into local structs with serde
//! defaults, so an unknown field is ignored rather than dropped on save: the
//! "settings both sides" trap only bites fields nested inside TYPED structs on
//! `Settings`, and none of these groups are typed there.
//!
//! Hot-path contract: `evaluate` takes an `Arc<CompiledRules>` snapshot (one
//! RwLock read, no allocation on the miss path) and runs a `RegexSet` pass
//! over the message text. Recompilation happens only on a settings save whose
//! rule groups actually changed (JSON hash compare).
//!
//! The saved-filter expression language is Chatterino's, so a user can paste a
//! filter straight from Chatterino settings. Variables that StreamNook has no
//! data for (`author.external_badges`, `channel.watching`, `channel.live`,
//! `flags.automod`, `flags.restricted`, `flags.monitored`, `flags.whisper`,
//! `flags.similar`, `reward.title`, `reward.cost`) evaluate to their empty
//! value and `validate_filter` lists them so the editor can say so.

use crate::models::chat_layout::{
    BuiltInStamp, ChatMessage, HighlightStamp, ScrollbarMark, StreamnookTierStamp,
};
use crate::models::settings::Settings;
use crate::services::mention_match::{find_mention, MatchOptions, MentionTarget, NameHit};
use sn_mention_rule::judge::{is_known_bot, is_reply_to, Identity, KNOWN_BOTS};
use regex::{Regex, RegexSet};
use serde::Deserialize;
use std::collections::{HashMap, HashSet};
use std::hash::{Hash, Hasher};

use crate::services::account_automations::compile::AutoHighlight;
use crate::services::i18n::{t, t_args};
use sn_i18n::FluentValue;
use std::sync::{Arc, OnceLock, RwLock};

// ---------------------------------------------------------------------------
// Settings shapes (mirror src/types/index.ts; every field defaulted)
// ---------------------------------------------------------------------------

#[derive(Deserialize, Default, Clone)]
struct HighlightPhrase {
    #[serde(default)]
    id: String,
    #[serde(default)]
    pattern: String,
    #[serde(default = "default_true")]
    enabled: bool,
    #[serde(default)]
    case_sensitive: bool,
    #[serde(default)]
    whole_word: bool,
    #[serde(default)]
    is_regex: bool,
    #[serde(default)]
    color: String,
    #[serde(default)]
    sound_id: Option<String>,
    #[serde(default, deserialize_with = "deserialize_sound_volume")]
    sound_volume: Option<u32>,
    #[serde(default)]
    cooldown_seconds: Option<f64>,
    #[serde(default)]
    hold: bool,
}

#[derive(Deserialize, Default, Clone)]
struct HighlightUser {
    #[serde(default)]
    id: String,
    #[serde(default = "default_true")]
    enabled: bool,
    #[serde(default)]
    username: String,
    #[serde(default)]
    color: String,
    #[serde(default)]
    sound_id: Option<String>,
    #[serde(default, deserialize_with = "deserialize_sound_volume")]
    sound_volume: Option<u32>,
    #[serde(default)]
    cooldown_seconds: Option<f64>,
    #[serde(default)]
    hold: bool,
}

#[derive(Deserialize, Default, Clone)]
struct HighlightBadge {
    #[serde(default)]
    id: String,
    #[serde(default = "default_true")]
    enabled: bool,
    #[serde(default)]
    badge_key: String,
    #[serde(default)]
    color: String,
    #[serde(default)]
    sound_id: Option<String>,
    #[serde(default, deserialize_with = "deserialize_sound_volume")]
    sound_volume: Option<u32>,
    #[serde(default)]
    cooldown_seconds: Option<f64>,
    #[serde(default)]
    hold: bool,
}

#[derive(Deserialize, Default, Clone)]
struct BuiltInRule {
    #[serde(default)]
    enabled: Option<bool>,
    #[serde(default)]
    color: Option<String>,
}

#[derive(Deserialize, Default, Clone)]
struct BuiltInSettings {
    #[serde(default)]
    first_time_chatter: Option<BuiltInRule>,
    #[serde(default)]
    returning_chatter: Option<BuiltInRule>,
    #[serde(default)]
    self_message: Option<BuiltInRule>,
    #[serde(default)]
    raider: Option<BuiltInRule>,
}

#[derive(Deserialize, Default, Clone)]
struct ChatHighlightSettings {
    #[serde(default)]
    phrases: Vec<HighlightPhrase>,
    #[serde(default)]
    built_in: Option<BuiltInSettings>,
    #[serde(default)]
    users: Vec<HighlightUser>,
    #[serde(default)]
    badges: Vec<HighlightBadge>,
    #[serde(default, deserialize_with = "deserialize_bool_lenient")]
    streamnook_tier_highlights: bool,
}

#[derive(Deserialize, Default, Clone)]
struct IgnoredPhrase {
    #[serde(default)]
    id: String,
    #[serde(default)]
    pattern: String,
    #[serde(default = "default_true")]
    enabled: bool,
    #[serde(default)]
    case_sensitive: bool,
    #[serde(default)]
    whole_word: bool,
    #[serde(default)]
    is_regex: bool,
}

#[derive(Deserialize, Default, Clone)]
struct ChatFilterSettings {
    #[serde(default)]
    hide_bots: bool,
    #[serde(default)]
    hidden_users: Vec<String>,
    #[serde(default)]
    per_channel: HashMap<String, Vec<String>>,
    /// New in the rule engine: phrases that hide a message everywhere.
    #[serde(default)]
    ignored_phrases: Vec<IgnoredPhrase>,
    /// Hide bot commands: messages that START with one of the patterns below.
    #[serde(default)]
    hide_commands: bool,
    #[serde(default)]
    command_filters: Vec<CommandFilter>,
}

/// A command pattern: a prefix ("!" hides every !command) or an exact first
/// word ("!drops" hides only that). Compiled into the same ignore set as the
/// phrases, so a hidden command costs nothing extra per message.
#[derive(Deserialize, Default, Clone)]
struct CommandFilter {
    #[serde(default)]
    value: String,
    #[serde(default)]
    mode: String,
}

#[derive(Deserialize, Default, Clone)]
struct SavedFilter {
    #[serde(default)]
    id: String,
    #[serde(default)]
    name: String,
    #[serde(default)]
    expr: String,
    #[serde(default = "default_true")]
    enabled: bool,
}

#[derive(Deserialize, Default, Clone)]
struct ChatQuerySettings {
    #[serde(default)]
    filters: Vec<SavedFilter>,
    #[serde(default)]
    history_cap: Option<usize>,
}

fn default_true() -> bool {
    true
}

fn deserialize_bool_lenient<'de, D>(d: D) -> Result<bool, D::Error>
where
    D: serde::Deserializer<'de>,
{
    let val = Option::<serde_json::Value>::deserialize(d)?;
    Ok(val.and_then(|v| v.as_bool()).unwrap_or(false))
}

fn deserialize_sound_volume<'de, D>(d: D) -> Result<Option<u32>, D::Error>
where
    D: serde::Deserializer<'de>,
{
    let val = Option::<serde_json::Value>::deserialize(d)?;
    Ok(val
        .and_then(|v| v.as_f64().filter(|n| n.is_finite()))
        .map(|n| n.round().clamp(0.0, 200.0) as u32))
}

const DEFAULT_COOLDOWN_SECONDS: f64 = 3.0;
/// The built-in tones; `BUILT_IN_SOUNDS` in src/utils/notificationSound.ts
/// lists the same ids (checked by its test).
const VALID_SOUND_IDS: [&str; 12] = [
    "boop", "tick", "soft", "whisper", "gentle", "morse", "pager", "flip", "arcade", "gadget",
    "ringtone", "granvals",
];

fn normalize_sound(raw: &Option<String>) -> Option<String> {
    let s = raw.as_deref()?;
    if VALID_SOUND_IDS.contains(&s) || (s.starts_with("file:") && s.len() > 5 && s.len() < 64) {
        Some(s.to_string())
    } else {
        None
    }
}

fn cooldown_ms(secs: Option<f64>) -> u64 {
    let s = secs.unwrap_or(DEFAULT_COOLDOWN_SECONDS);
    if s.is_finite() && s > 0.0 {
        (s * 1000.0) as u64
    } else {
        0
    }
}


// ---------------------------------------------------------------------------
// Compiled rules
// ---------------------------------------------------------------------------

#[derive(Clone)]
struct RuleMeta {
    id: String,
    color: String,
    sound_id: Option<String>,
    sound_volume: Option<u32>,
    cooldown_ms: u64,
    hold: bool,
}

struct BadgeRule {
    meta: RuleMeta,
    /// Lowercased `name/version`, or `name/` when the rule is a wildcard.
    key: String,
    wildcard: bool,
}

struct BuiltIn {
    enabled: bool,
    color: String,
}

pub struct CompiledFilter {
    pub id: String,
    pub name: String,
    expr: Expr,
}

pub struct CompiledRules {
    /// Every enabled phrase pattern in list order, evaluated as one set.
    phrase_set: Option<RegexSet>,
    /// Parallel to the set's pattern indices.
    phrase_meta: Vec<RuleMeta>,
    users: HashMap<String, RuleMeta>,
    badges: Vec<BadgeRule>,
    first_time: BuiltIn,
    returning: BuiltIn,
    self_message: BuiltIn,
    raider: BuiltIn,
    streamnook_tier_highlights: bool,
    hide_bots: bool,
    hidden_global: HashSet<String>,
    hidden_per_channel: HashMap<String, HashSet<String>>,
    /// Hidden channels' accounts (`hidden_channels::chat_accounts`):
    /// `twitch:<user id>`, or `provider:<login>` elsewhere.
    hidden_accounts: HashSet<String>,
    /// Their logins, for clearing rows already on screen.
    hidden_account_logins: HashSet<String>,
    ignore_set: Option<RegexSet>,
    command_set: Option<RegexSet>,
    pub filters: Vec<CompiledFilter>,
    /// Patterns that failed to compile, for the settings UI.
    pub errors: Vec<RuleError>,
    pub history_cap: usize,
    /// The chat design's mention and reply colours, for their scrollbar
    /// ticks. Empty leaves the tick to the page's theme colour.
    mention_color: String,
    reply_color: String,
    /// Which of your names count as a mention (`settings.mentions`).
    pub mention_opts: crate::services::mention_match::MatchOptions,
}

impl Default for CompiledRules {
    fn default() -> Self {
        let default_cmd_patterns = compile_command_patterns(&[]);
        CompiledRules {
            phrase_set: None,
            phrase_meta: Vec::new(),
            users: HashMap::new(),
            badges: Vec::new(),
            first_time: BuiltIn {
                enabled: true,
                color: "#a855f7".into(),
            },
            returning: BuiltIn::default(),
            self_message: BuiltIn::default(),
            raider: BuiltIn::default(),
            streamnook_tier_highlights: false,
            hide_bots: false,
            hidden_global: HashSet::new(),
            hidden_per_channel: HashMap::new(),
            hidden_accounts: HashSet::new(),
            hidden_account_logins: HashSet::new(),
            ignore_set: None,
            command_set: RegexSet::new(&default_cmd_patterns).ok(),
            filters: Vec::new(),
            errors: Vec::new(),
            history_cap: 0,
            mention_color: String::new(),
            reply_color: String::new(),
            mention_opts: MatchOptions::default(),
        }
    }
}

impl Default for BuiltIn {
    fn default() -> Self {
        BuiltIn {
            enabled: false,
            color: String::new(),
        }
    }
}

#[derive(Clone, Debug, serde::Serialize)]
pub struct RuleError {
    pub scope: String,
    pub id: String,
    pub error: String,
}

pub const DEFAULT_HISTORY_CAP: usize = 1000;
pub const MIN_HISTORY_CAP: usize = 200;
pub const MAX_HISTORY_CAP: usize = 5000;

fn escape_regex(s: &str) -> String {
    regex::escape(s)
}

fn compile_command_patterns(command_filters: &[CommandFilter]) -> Vec<String> {
    let filters: Vec<&CommandFilter> = command_filters
        .iter()
        .filter(|f| !f.value.trim().is_empty())
        .collect();
    let default_prefix = CommandFilter {
        value: "!".to_string(),
        mode: "prefix".to_string(),
    };
    let effective: Vec<&CommandFilter> = if filters.is_empty() {
        vec![&default_prefix]
    } else {
        filters
    };
    let mut out = Vec::with_capacity(effective.len());
    for f in effective {
        let escaped = escape_regex(f.value.trim());
        let pat = if f.mode == "exact" {
            format!(r"(?i:^\s*{}(?:\s|$))", escaped)
        } else {
            format!(r"(?i:^\s*{})", escaped)
        };
        if Regex::new(&pat).is_ok() {
            out.push(pat);
        }
    }
    out
}

/// Build the Rust pattern for a phrase-style rule (highlight or ignore),
/// mirroring `buildRegex` in the retired JS matcher: escaped unless regex,
/// `\b` wrapped when whole-word, `(?i)` unless case-sensitive.
fn phrase_pattern(pattern: &str, is_regex: bool, whole_word: bool, case_sensitive: bool) -> String {
    let body = if is_regex {
        pattern.to_string()
    } else {
        let escaped = escape_regex(pattern);
        if whole_word {
            format!(r"\b{}\b", escaped)
        } else {
            escaped
        }
    };
    if case_sensitive {
        body
    } else {
        format!("(?i:{})", body)
    }
}

fn built_in(rule: &Option<BuiltInRule>, default_enabled: bool, default_color: &str) -> BuiltIn {
    let enabled = rule
        .as_ref()
        .and_then(|r| r.enabled)
        .unwrap_or(default_enabled);
    let color = rule
        .as_ref()
        .and_then(|r| r.color.clone())
        .filter(|c| !c.trim().is_empty())
        .unwrap_or_else(|| default_color.to_string());
    BuiltIn { enabled, color }
}

pub(crate) fn normalize_name(name: &str) -> String {
    name.trim().to_lowercase().trim_start_matches('@').to_string()
}

/// Composite `provider:channel` key, lowercased, matching `makeKey` on the
/// frontend for the case-insensitive providers. A bare login is Twitch.
pub fn channel_filter_key(provider: &str, channel: &str) -> String {
    let ch = channel.trim().trim_start_matches('#');
    if let Some(idx) = ch.find(':') {
        let (p, c) = ch.split_at(idx);
        return format!("{}:{}", p.to_lowercase(), c[1..].to_lowercase());
    }
    let p = if provider.is_empty() { "twitch" } else { provider };
    format!("{}:{}", p.to_lowercase(), ch.to_lowercase())
}

impl CompiledRules {
    /// What a fresh install compiles to, without installing it.
    #[cfg(test)]
    pub(crate) fn defaults_for_test() -> CompiledRules {
        Self::compile(&Default::default(), &Default::default(), &Default::default())
    }

    fn compile(
        hl: &ChatHighlightSettings,
        cf: &ChatFilterSettings,
        cq: &ChatQuerySettings,
    ) -> CompiledRules {
        let mut errors = Vec::new();

        // Phrases: one RegexSet over the enabled, non-empty, compilable rules.
        let mut patterns = Vec::new();
        let mut phrase_meta = Vec::new();
        for p in &hl.phrases {
            if !p.enabled || p.pattern.trim().is_empty() {
                continue;
            }
            let pat = phrase_pattern(&p.pattern, p.is_regex, p.whole_word, p.case_sensitive);
            match Regex::new(&pat) {
                Ok(_) => {
                    patterns.push(pat);
                    phrase_meta.push(RuleMeta {
                        id: p.id.clone(),
                        color: p.color.clone(),
                        sound_id: normalize_sound(&p.sound_id),
                        sound_volume: p.sound_volume.map(|v| v.min(200)),
                        cooldown_ms: cooldown_ms(p.cooldown_seconds),
                        hold: p.hold,
                    });
                }
                Err(e) => errors.push(RuleError {
                    scope: "highlight_phrase".into(),
                    id: p.id.clone(),
                    error: e.to_string(),
                }),
            }
        }
        let phrase_set = if patterns.is_empty() {
            None
        } else {
            match RegexSet::new(&patterns) {
                Ok(set) => Some(set),
                Err(e) => {
                    errors.push(RuleError {
                        scope: "highlight_phrase".into(),
                        id: String::new(),
                        error: e.to_string(),
                    });
                    None
                }
            }
        };

        let mut users = HashMap::new();
        for u in &hl.users {
            if !u.enabled {
                continue;
            }
            let key = u.username.trim().to_lowercase();
            if key.is_empty() {
                continue;
            }
            // First rule in list order wins, like the JS matcher.
            users.entry(key).or_insert(RuleMeta {
                id: u.id.clone(),
                color: u.color.clone(),
                sound_id: normalize_sound(&u.sound_id),
                sound_volume: u.sound_volume.map(|v| v.min(200)),
                cooldown_ms: cooldown_ms(u.cooldown_seconds),
                hold: u.hold,
            });
        }

        let mut badges = Vec::new();
        for b in &hl.badges {
            if !b.enabled {
                continue;
            }
            let key = b.badge_key.trim().to_lowercase();
            if key.is_empty() {
                continue;
            }
            let wildcard = key.ends_with("/*");
            let key = if wildcard {
                key[..key.len() - 1].to_string()
            } else {
                key
            };
            badges.push(BadgeRule {
                meta: RuleMeta {
                    id: b.id.clone(),
                    color: b.color.clone(),
                    sound_id: normalize_sound(&b.sound_id),
                    sound_volume: b.sound_volume.map(|v| v.min(200)),
                    cooldown_ms: cooldown_ms(b.cooldown_seconds),
                    hold: b.hold,
                },
                key,
                wildcard,
            });
        }

        let bi = hl.built_in.clone().unwrap_or_default();

        let mut hidden_global = HashSet::new();
        for n in &cf.hidden_users {
            let n = normalize_name(n);
            if !n.is_empty() {
                hidden_global.insert(n);
            }
        }
        let mut hidden_per_channel: HashMap<String, HashSet<String>> = HashMap::new();
        for (raw_key, names) in &cf.per_channel {
            let key = channel_filter_key("twitch", raw_key);
            let set = hidden_per_channel.entry(key).or_default();
            for n in names {
                let n = normalize_name(n);
                if !n.is_empty() {
                    set.insert(n);
                }
            }
        }
        hidden_per_channel.retain(|_, s| !s.is_empty());

        let mut ignore_patterns = Vec::new();
        for p in &cf.ignored_phrases {
            if !p.enabled || p.pattern.trim().is_empty() {
                continue;
            }
            let pat = phrase_pattern(&p.pattern, p.is_regex, p.whole_word, p.case_sensitive);
            match Regex::new(&pat) {
                Ok(_) => ignore_patterns.push(pat),
                Err(e) => errors.push(RuleError {
                    scope: "ignored_phrase".into(),
                    id: p.id.clone(),
                    error: e.to_string(),
                }),
            }
        }
        let command_patterns = compile_command_patterns(&cf.command_filters);
        let command_set = if command_patterns.is_empty() {
            None
        } else {
            RegexSet::new(&command_patterns).ok()
        };
        if cf.hide_commands {
            ignore_patterns.extend(command_patterns);
        }
        let ignore_set = if ignore_patterns.is_empty() {
            None
        } else {
            RegexSet::new(&ignore_patterns).ok()
        };

        let mut filters = Vec::new();
        for f in &cq.filters {
            if !f.enabled || f.expr.trim().is_empty() {
                continue;
            }
            match parse_filter(&f.expr) {
                Ok(expr) => filters.push(CompiledFilter {
                    id: f.id.clone(),
                    name: f.name.clone(),
                    expr,
                }),
                Err(e) => errors.push(RuleError {
                    scope: "filter".into(),
                    id: f.id.clone(),
                    error: e,
                }),
            }
        }

        let history_cap = cq
            .history_cap
            .unwrap_or(DEFAULT_HISTORY_CAP)
            .clamp(MIN_HISTORY_CAP, MAX_HISTORY_CAP);

        CompiledRules {
            phrase_set,
            phrase_meta,
            users,
            badges,
            first_time: built_in(&bi.first_time_chatter, true, "#a855f7"),
            returning: built_in(&bi.returning_chatter, false, "#22d3ee"),
            self_message: built_in(&bi.self_message, false, "#facc15"),
            raider: built_in(&bi.raider, false, "#ef4444"),
            streamnook_tier_highlights: hl.streamnook_tier_highlights,
            hide_bots: cf.hide_bots,
            hidden_global,
            hidden_per_channel,
            hidden_accounts: HashSet::new(),
            hidden_account_logins: HashSet::new(),
            ignore_set,
            command_set,
            filters,
            errors,
            history_cap,
            mention_color: String::new(),
            reply_color: String::new(),
            mention_opts: MatchOptions::default(),
        }
    }

    fn is_empty_highlights(&self) -> bool {
        self.phrase_set.is_none() && self.users.is_empty() && self.badges.is_empty()
    }
}

// ---------------------------------------------------------------------------
// Message facts: everything the rules and the history ring read, built once
// ---------------------------------------------------------------------------

pub const F_ACTION: u32 = 1 << 0;
pub const F_FIRST: u32 = 1 << 1;
pub const F_CHEER: u32 = 1 << 2;
pub const F_HIGHLIGHTED: u32 = 1 << 3;
pub const F_REDEEMED: u32 = 1 << 4;
pub const F_REPLY: u32 = 1 << 5;
pub const F_SHARED: u32 = 1 << 6;
pub const F_SUB: u32 = 1 << 7;
pub const F_SYSTEM: u32 = 1 << 8;
pub const F_STREAK: u32 = 1 << 9;
pub const F_RETURNING: u32 = 1 << 10;
pub const F_RAID: u32 = 1 << 11;
pub const F_LINK: u32 = 1 << 12;
pub const F_MENTION: u32 = 1 << 13;
pub const F_HIGHLIGHT_RULE: u32 = 1 << 14;
pub const F_DELETED: u32 = 1 << 15;
pub const F_MONITORED: u32 = 1 << 16;
pub const F_RESTRICTED: u32 = 1 << 17;

const SUB_TYPES: &[&str] = &[
    "sub",
    "resub",
    "subgift",
    "submysterygift",
    "anonsubgift",
    "anonsubmysterygift",
    "giftpaidupgrade",
    "primepaidupgrade",
    "standardpayforward",
    "communitypayforward",
    "anongiftpaidupgrade",
    "onetapstreakexpired",
];

/// Built-in filter ids for the local views (`/localmod`, `/localsub`,
/// `/localascii`): a pane in one of those views shows only rows carrying the
/// id. Stamped on every message whatever the saved filters are.
pub const LOCAL_MOD_FILTER: &str = "local:mod";
pub const LOCAL_SUB_FILTER: &str = "local:sub";
pub const LOCAL_ASCII_FILTER: &str = "local:ascii";
pub const LOCAL_BOT_FILTER: &str = "local:bot";
pub const LOCAL_CMD_FILTER: &str = "local:cmd";

fn is_bot_chatter(facts: &MessageFacts<'_>) -> bool {
    is_known_bot(&facts.login, &facts.display_lower)
        || facts
            .badge_names
            .iter()
            .any(|b| b == "bot" || b == "bot-badge" || b == "chat-bot")
}

pub fn local_view_ids(facts: &MessageFacts<'_>) -> Vec<String> {
    let has = |name: &str| facts.badge_names.iter().any(|b| b == name);
    let staff = has("broadcaster") || has("moderator") || has("lead_moderator");
    let mut ids = Vec::new();
    if staff {
        ids.push(LOCAL_MOD_FILTER.to_string());
    }
    if staff || facts.subbed || has("subscriber") || has("founder") {
        ids.push(LOCAL_SUB_FILTER.to_string());
    }
    if facts.content.is_ascii() {
        ids.push(LOCAL_ASCII_FILTER.to_string());
    }
    ids
}

/// A compiled saved-filter expression (see `ChatRules::compile_expression`).
#[derive(Debug)]
pub(crate) struct FilterProgram(Expr);

impl FilterProgram {
    /// Whether the expression holds for this chat row.
    pub(crate) fn matches(&self, msg: &ChatMessage, mentioned: bool) -> bool {
        let facts = MessageFacts::from_message(msg);
        let ctx = EvalCtx { facts: &facts, mentioned, highlighted: false };
        eval(&self.0, &ctx).truthy()
    }
}

pub struct MessageFacts<'a> {
    pub login: String,
    pub display_lower: String,
    pub user_id: &'a str,
    /// The message came from Twitch. Twitch rows are judged against the IRC
    /// account; every other platform's rows against that platform's own
    /// signed-in account, since ids from two platforms can collide numerically.
    pub twitch: bool,
    /// `twitch`, `kick`, `youtube`, ... (lowercase; an empty provider is Twitch).
    pub provider: String,
    pub color: &'a str,
    /// `name/version` lowercased.
    pub badge_keys: Vec<String>,
    pub badge_names: Vec<String>,
    pub sub_length: i64,
    pub subbed: bool,
    pub bits: i64,
    pub channel_key: String,
    pub filter_channel_key: String,
    pub content: &'a str,
    pub flags: u32,
    pub reward_id: String,
    pub reply_parent_user_id: &'a str,
    /// Lowercase login of the replied-to sender, for a reply frame without an id.
    pub reply_parent_login: &'a str,
    pub msg_type: &'a str,
    /// A /announce row (here or relayed through shared chat): the colour name
    /// Twitch sent with it (`PRIMARY`, `BLUE`, ...), `PRIMARY` when absent.
    pub announcement: Option<&'a str>,
    pub ts_ms: i64,
    /// "monitored" | "restricted" when the sender is flagged in this channel.
    pub suspicious: Option<String>,
    /// A Twitch gift's recipient (`msg-param-recipient-id`), else empty.
    pub gift_recipient_id: &'a str,
    /// A Twitch gift's recipient login, lowercased, else empty.
    pub gift_recipient_login: String,
    /// A Kick event's normalized payload (`kind|a,b,c`), else empty.
    pub event_payload: &'a str,
}

impl<'a> MessageFacts<'a> {
    pub fn from_message(msg: &'a ChatMessage) -> MessageFacts<'a> {
        let tag = |k: &str| msg.tags.get(k).map(|s| s.as_str()).unwrap_or("");
        let login = if msg.username.is_empty() {
            tag("login").to_lowercase()
        } else {
            msg.username.to_lowercase()
        };
        let display_lower = msg.display_name.to_lowercase();
        let badge_keys: Vec<String> = msg
            .badges
            .iter()
            .map(|b| format!("{}/{}", b.name.to_lowercase(), b.version.to_lowercase()))
            .collect();
        let badge_names: Vec<String> = msg.badges.iter().map(|b| b.name.to_lowercase()).collect();
        let subbed = badge_names
            .iter()
            .any(|n| n == "subscriber" || n == "founder");
        let sub_length = tag("badge-info")
            .split(',')
            .filter_map(|e| {
                let (name, ver) = e.split_once('/')?;
                if name == "subscriber" || name == "founder" {
                    ver.parse::<i64>().ok()
                } else {
                    None
                }
            })
            .next()
            .unwrap_or(0);
        let bits = msg
            .metadata
            .bits_amount
            .map(|b| b as i64)
            .or_else(|| tag("bits").parse::<i64>().ok())
            .unwrap_or(0);
        let msg_type = msg.metadata.msg_type.as_deref().unwrap_or("");
        let msg_id_tag = tag("msg-id");
        let reward_id = tag("custom-reward-id").to_string();
        let channel_key = msg.channel.trim_start_matches('#').to_lowercase();
        let filter_channel_key = channel_filter_key(&msg.provider, &channel_key);

        let mut flags = 0u32;
        if msg.metadata.is_action {
            flags |= F_ACTION;
        }
        if msg.metadata.is_first_message
            || tag("first-msg") == "1"
            || msg_type == "user-intro"
            || msg_id_tag == "user-intro"
            || ((msg_type == "ritual" || msg_id_tag == "ritual")
                && tag("msg-param-ritual-name") == "new_chatter")
        {
            flags |= F_FIRST;
        }
        if tag("returning-chatter") == "1" {
            flags |= F_RETURNING;
        }
        if bits > 0 {
            flags |= F_CHEER;
        }
        if msg_id_tag == "highlighted-message" {
            flags |= F_HIGHLIGHTED | F_REDEEMED;
        }
        if !reward_id.is_empty() {
            flags |= F_REDEEMED;
        }
        if msg.metadata.reply_info.is_some() {
            flags |= F_REPLY;
        }
        if msg.metadata.is_from_shared_chat {
            flags |= F_SHARED;
        }
        if SUB_TYPES.contains(&msg_type) || SUB_TYPES.contains(&msg_id_tag) {
            flags |= F_SUB;
        }
        if msg_type == "raid" || msg_id_tag == "raid" {
            flags |= F_RAID;
        }
        if msg_type == "viewermilestone" || msg_id_tag == "viewermilestone" {
            flags |= F_STREAK;
        }
        if (!msg_type.is_empty() || msg.metadata.system_message.is_some())
            && msg.content.trim().is_empty()
        {
            flags |= F_SYSTEM;
        }
        if msg.user_id == "tw-system" {
            flags |= F_SYSTEM;
        }
        if has_link(&msg.content) {
            flags |= F_LINK;
        }
        let suspicious =
            crate::services::suspicious_users::SuspiciousUsers::status(&channel_key, &msg.user_id);
        match suspicious.as_deref() {
            Some("restricted") => flags |= F_RESTRICTED,
            Some("monitored") => flags |= F_MONITORED,
            _ => {}
        }
        let ts_ms = tag("tmi-sent-ts")
            .parse::<i64>()
            .ok()
            .or_else(|| msg.timestamp.parse::<i64>().ok())
            .unwrap_or(0);

        let announcement = if msg_type == "announcement"
            || msg_id_tag == "announcement"
            || tag("source-msg-id") == "announcement"
        {
            Some(msg.tags.get("msg-param-color").map(|s| s.as_str()).unwrap_or("PRIMARY"))
        } else {
            None
        };

        MessageFacts {
            login,
            display_lower,
            user_id: &msg.user_id,
            twitch: msg.provider.is_empty() || msg.provider.eq_ignore_ascii_case("twitch"),
            provider: if msg.provider.is_empty() { "twitch".to_string() } else { msg.provider.to_lowercase() },
            color: msg.color.as_deref().unwrap_or(""),
            badge_keys,
            badge_names,
            sub_length,
            subbed,
            bits,
            channel_key,
            filter_channel_key,
            content: &msg.content,
            flags,
            reward_id,
            reply_parent_user_id: msg
                .metadata
                .reply_info
                .as_ref()
                .map(|r| r.parent_user_id.as_str())
                .unwrap_or(""),
            reply_parent_login: msg
                .metadata
                .reply_info
                .as_ref()
                .map(|r| r.parent_user_login.as_str())
                .unwrap_or(""),
            msg_type,
            announcement,
            ts_ms,
            suspicious,
            gift_recipient_id: msg.tags.get("msg-param-recipient-id").map(|s| s.as_str()).unwrap_or(""),
            gift_recipient_login: tag("msg-param-recipient-user-name").to_lowercase(),
            event_payload: msg
                .tags
                .get(crate::services::providers::kick::EVENT_PAYLOAD_TAG)
                .map(|s| s.as_str())
                .unwrap_or(""),
        }
    }
}

/// A gift notice that gives the viewer a sub: a Twitch gift (Twitch sends one
/// `subgift` per recipient, a gift bomb's included) naming one of your Twitch
/// accounts by id or your login, or a Kick gift listing your Kick name.
/// YouTube posts a gifted membership as the recipient's own row, which names
/// no gifter to announce, so it is not counted here.
fn gift_to_me(facts: &MessageFacts<'_>, own: Option<&(String, String)>, platform: Option<&Identity>) -> bool {
    if facts.twitch {
        if !matches!(facts.msg_type, "subgift" | "anonsubgift") {
            return false;
        }
        let id = facts.gift_recipient_id;
        let by_id = !id.is_empty()
            && (own.is_some_and(|(_, me)| me == id) || crate::services::chat_row_view::is_own_account(id));
        let by_login = !facts.gift_recipient_login.is_empty()
            && own.is_some_and(|(login, _)| *login == facts.gift_recipient_login);
        return by_id || by_login;
    }
    if facts.provider != "kick" || !matches!(facts.msg_type, "subgift" | "submysterygift") {
        return false;
    }
    let Some(me) = platform.filter(|p| !p.target.login.is_empty()) else { return false };
    let Some((_, names)) = facts.event_payload.split_once('|') else { return false };
    names
        .split(',')
        .any(|n| n == me.target.login || me.target.display.as_deref() == Some(n))
}

fn has_link(content: &str) -> bool {
    let lower = content.to_ascii_lowercase();
    lower.contains("http://") || lower.contains("https://") || lower.contains("www.")
}

/// `@login` followed by end-of-text or a non-word character, case-insensitive.
/// Same boundary rule the React row used.
pub fn mentions_login(content: &str, login: &str) -> bool {
    if login.is_empty() {
        return false;
    }
    let lower = content.to_lowercase();
    let needle = format!("@{}", login.to_lowercase());
    let mut from = 0;
    while let Some(pos) = lower[from..].find(&needle) {
        let after = from + pos + needle.len();
        match lower[after..].chars().next() {
            None => return true,
            Some(c) if !(c.is_ascii_alphanumeric() || c == '_') => return true,
            _ => from = after,
        }
    }
    false
}

// ---------------------------------------------------------------------------
// Engine entry points
// ---------------------------------------------------------------------------

static RULES: OnceLock<RwLock<Arc<CompiledRules>>> = OnceLock::new();
static RULES_HASH: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(0);
static OWN: OnceLock<RwLock<Option<(String, String)>>> = OnceLock::new();
static OWN_TARGET: OnceLock<RwLock<MentionTarget>> = OnceLock::new();
/// The signed-in account on each other platform (`kick`, `youtube`,
/// `tiktok`), compared only against that platform's rows.
static PLATFORM_OWN: OnceLock<RwLock<HashMap<String, Identity>>> = OnceLock::new();

/// P3: the Highlight actions of the running automation rules. Its own cell,
/// read by `evaluate` directly: `refresh` swaps only `CompiledRules`, so a
/// settings save can never wipe it, in either write order (interface
/// question 4). Empty while automations are Off or the app is in the background.
static AUTOMATION_HIGHLIGHTS: OnceLock<RwLock<Arc<Vec<AutoHighlight>>>> = OnceLock::new();

fn automation_cell() -> &'static RwLock<Arc<Vec<AutoHighlight>>> {
    AUTOMATION_HIGHLIGHTS.get_or_init(|| RwLock::new(Arc::new(Vec::new())))
}

/// The chat design's "Show personal emotes" (on by default), for surfaces whose
/// emotes Rust draws itself, like whispers.
static SHOW_PERSONAL_EMOTES: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(true);

pub fn show_personal_emotes() -> bool {
    SHOW_PERSONAL_EMOTES.load(std::sync::atomic::Ordering::Relaxed)
}

/// SN-289: the Twitch user ids the signed-in account has blocked on Twitch.
/// Their Twitch rows are dropped like a hidden user's, as Twitch's own chat
/// does. Its own cell, like the automation highlights, so a settings save
/// never wipes it; filled at sign-in and kept current by block and unblock.
static TWITCH_BLOCKED: OnceLock<RwLock<HashSet<String>>> = OnceLock::new();

fn twitch_blocked_cell() -> &'static RwLock<HashSet<String>> {
    TWITCH_BLOCKED.get_or_init(|| RwLock::new(HashSet::new()))
}

/// Replace the blocked list (sign-in, or an account switch clearing it).
pub fn set_twitch_blocked(ids: impl IntoIterator<Item = String>) {
    if let Ok(mut g) = twitch_blocked_cell().write() {
        *g = ids.into_iter().filter(|id| !id.is_empty()).collect();
    }
}

/// One block or unblock made in the app, so it applies to the next row at once.
pub fn note_twitch_block(user_id: &str, blocked: bool) {
    if user_id.is_empty() {
        return;
    }
    if let Ok(mut g) = twitch_blocked_cell().write() {
        if blocked {
            g.insert(user_id.to_string());
        } else {
            g.remove(user_id);
        }
    }
}

fn is_twitch_blocked(user_id: &str) -> bool {
    !user_id.is_empty()
        && twitch_blocked_cell()
            .read()
            .map(|g| !g.is_empty() && g.contains(user_id))
            .unwrap_or(false)
}

/// Replace the automation highlights (reconcile calls this every pass).
pub fn set_automation_highlights(list: Vec<AutoHighlight>) {
    if let Ok(mut g) = automation_cell().write() {
        *g = Arc::new(list);
    }
}

/// How many automation highlights are published (the tests read it).
pub fn automation_highlight_count() -> usize {
    automation_cell().read().map(|g| g.len()).unwrap_or(0)
}

fn rules_cell() -> &'static RwLock<Arc<CompiledRules>> {
    RULES.get_or_init(|| RwLock::new(Arc::new(CompiledRules::default())))
}

fn own_cell() -> &'static RwLock<Option<(String, String)>> {
    OWN.get_or_init(|| RwLock::new(None))
}

fn own_target_cell() -> &'static RwLock<MentionTarget> {
    OWN_TARGET.get_or_init(|| RwLock::new(MentionTarget::default()))
}

fn platform_own_cell() -> &'static RwLock<HashMap<String, Identity>> {
    PLATFORM_OWN.get_or_init(|| RwLock::new(HashMap::new()))
}

pub struct ChatRules;

/// A sound attached to a matched highlight rule (phrase, user, or badge),
/// carried on `Verdict` even when a mention or reply suppressed the visual
/// highlight so Rust's single-winner `mention_ping` can play it (and fall back
/// to it when `mention_sound` is off) without double-firing or self-pinging.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct HighlightSound {
    pub rule_id: String,
    pub sound_id: String,
    pub cooldown_ms: u64,
    pub sound_volume: Option<u32>,
}

pub struct Verdict {
    /// The message must not reach any window.
    pub drop: bool,
    pub matched_highlight: bool,
    pub mentioned: bool,
    /// A reply to one of the signed-in account's own messages.
    pub reply_to_me: bool,
    /// Which of your names it used, when `mentioned`.
    pub name_hit: Option<NameHit>,
    /// The highlight that matched was one of your phrases (not a user or
    /// badge rule), so it can count as a mention.
    pub phrase_hit: bool,
    /// A gift notice that gives the viewer a sub (`gift_to_me`). It counts
    /// as a mention too, so the row wears the mention highlight.
    pub gift_to_me: bool,
    /// Sound from the first matching highlight rule on another user's message,
    /// kept even when `mentioned || reply_to_me` suppressed visual highlight.
    pub highlight_sound: Option<HighlightSound>,
}

/// Full result of one evaluation, applied to the message after the borrowed
/// facts are released.
struct Evaluation {
    drop: bool,
    mentioned: bool,
    gift_to_me: bool,
    name_hit: Option<NameHit>,
    reply_to_me: bool,
    is_own: bool,
    highlight: Option<HighlightStamp>,
    highlight_sound: Option<HighlightSound>,
    built_in: Option<BuiltInStamp>,
    streamnook_tier: Option<StreamnookTierStamp>,
    filter_ids: Vec<String>,
    suspicious: Option<String>,
    scrollbar_mark: Option<ScrollbarMark>,
}

impl Evaluation {
    fn dropped() -> Self {
        Evaluation {
            drop: true,
            mentioned: false,
            gift_to_me: false,
            name_hit: None,
            reply_to_me: false,
            is_own: false,
            highlight: None,
            highlight_sound: None,
            built_in: None,
            streamnook_tier: None,
            filter_ids: Vec::new(),
            suspicious: None,
            scrollbar_mark: None,
        }
    }

    fn verdict(&self) -> Verdict {
        Verdict {
            drop: self.drop,
            matched_highlight: self.highlight.is_some(),
            mentioned: self.mentioned,
            reply_to_me: self.reply_to_me,
            name_hit: self.name_hit,
            phrase_hit: self.highlight.as_ref().is_some_and(|h| h.kind == "phrase"),
            gift_to_me: self.gift_to_me,
            highlight_sound: self.highlight_sound.clone(),
        }
    }
}

/// `HIDE_USERS` bridge frames for the users `next` hides that `prev` did not:
/// one frame for everywhere (`channel_key` null) and one per channel, keyed by
/// the filter's composite channel key (`twitch:xqc`). Switching "hide known
/// bots" on names every known bot everywhere.
fn newly_hidden_frames(prev: &CompiledRules, next: &CompiledRules) -> Vec<String> {
    let mut frames = Vec::new();
    let mut everywhere: Vec<String> = next.hidden_global.difference(&prev.hidden_global).cloned().collect();
    everywhere.extend(next.hidden_account_logins.difference(&prev.hidden_account_logins).cloned());
    if next.hide_bots && !prev.hide_bots {
        everywhere.extend(KNOWN_BOTS.iter().map(|b| b.to_string()));
    }
    if !everywhere.is_empty() {
        everywhere.sort();
        everywhere.dedup();
        frames.push(
            serde_json::json!({ "type": "HIDE_USERS", "channel_key": null, "logins": everywhere }).to_string(),
        );
    }
    let mut keys: Vec<&String> = next.hidden_per_channel.keys().collect();
    keys.sort();
    for key in keys {
        let names = &next.hidden_per_channel[key];
        let mut added: Vec<String> = match prev.hidden_per_channel.get(key) {
            Some(old) => names.difference(old).cloned().collect(),
            None => names.iter().cloned().collect(),
        };
        if added.is_empty() {
            continue;
        }
        added.sort();
        frames.push(
            serde_json::json!({ "type": "HIDE_USERS", "channel_key": key, "logins": added }).to_string(),
        );
    }
    frames
}

impl ChatRules {
    /// Current compiled snapshot. One RwLock read + Arc clone.
    pub fn snapshot() -> Arc<CompiledRules> {
        rules_cell()
            .read()
            .map(|g| g.clone())
            .unwrap_or_else(|_| Arc::new(CompiledRules::default()))
    }

    /// (login, user id) of the IRC account, for mention and self detection.
    pub fn set_own_identity(login: &str, user_id: &str) {
        if let Ok(mut g) = own_cell().write() {
            if login.is_empty() && user_id.is_empty() {
                *g = None;
            } else {
                *g = Some((login.to_lowercase(), user_id.to_string()));
            }
        }
        // A new account starts with only its login; its display name follows.
        if let Ok(mut g) = own_target_cell().write() {
            *g = MentionTarget::new(login, "");
        }
    }

    /// The signed-in account's display name, so a localized or styled name
    /// counts as a mention too. Call after `set_own_identity`.
    pub fn set_own_display_name(display_name: &str) {
        if let Ok(mut g) = own_target_cell().write() {
            let login = g.login.clone();
            *g = MentionTarget::new(&login, display_name);
        }
    }

    /// Held by every test that sets the process-wide own identity, so two of
    /// them never interleave: the IRC parity fixtures sign in as another
    /// account than the rule tests, and both run in one `cargo test`.
    #[cfg(test)]
    pub(crate) fn own_identity_test_lock() -> std::sync::MutexGuard<'static, ()> {
        static LOCK: std::sync::Mutex<()> = std::sync::Mutex::new(());
        LOCK.lock().unwrap_or_else(|p| p.into_inner())
    }

    pub(crate) fn own_identity() -> Option<(String, String)> {
        own_cell().read().ok().and_then(|g| g.clone())
    }

    fn own_target() -> MentionTarget {
        own_target_cell().read().map(|g| g.clone()).unwrap_or_default()
    }

    /// Who you are on another platform's chat: its chat user id and the names
    /// that count as a mention there. An empty id and login clears it.
    pub fn set_platform_identity(provider: &str, user_id: &str, login: &str, display_name: &str) {
        let provider = provider.to_lowercase();
        let mut next = Identity::new(user_id.trim(), login, display_name);
        let mut changed = false;
        if let Ok(mut g) = platform_own_cell().write() {
            // A refetch that lost the name keeps the names already known for
            // the same account, so its mentions keep counting.
            if next.target.login.is_empty() && !next.user_id.is_empty() {
                if let Some(prev) = g.get(&provider).filter(|p| p.user_id == next.user_id) {
                    next.target = prev.target.clone();
                }
            }
            if next.user_id.is_empty() && next.target.login.is_empty() {
                changed = g.remove(&provider).is_some();
            } else if g.get(&provider) != Some(&next) {
                g.insert(provider, next);
                changed = true;
            }
        }
        if changed {
            crate::services::account_automations::request_refresh();
        }
    }

    pub fn clear_platform_identity(provider: &str) {
        if let Ok(mut g) = platform_own_cell().write() {
            g.remove(&provider.to_lowercase());
        }
    }

    pub(crate) fn platform_identity(provider: &str) -> Option<Identity> {
        platform_own_cell().read().ok().and_then(|g| g.get(provider).cloned())
    }

    /// The mention-inbox keys of every signed-in platform account, in the
    /// order kick, youtube, tiktok: `kick-<id>` when its chat id is known and
    /// `kick-name-<login>` when its name is (both when both are). The first is
    /// whose inbox to keep while no Twitch account is known.
    pub(crate) fn platform_owners() -> Vec<String> {
        let Ok(g) = platform_own_cell().read() else { return Vec::new() };
        let mut out = Vec::new();
        for p in ["kick", "youtube", "tiktok"] {
            let Some(i) = g.get(p) else { continue };
            if !i.user_id.is_empty() {
                out.push(format!("{p}-{}", i.user_id));
            }
            let login = &i.target.login;
            // Only a name that survives as a file name unchanged.
            if !login.is_empty()
                && login.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'_' || b == b'-')
            {
                out.push(format!("{p}-name-{login}"));
            }
        }
        out
    }

    /// Recompile from the live settings when the rule groups changed. Cheap
    /// to call on every settings save: it hashes the three JSON groups first.
    pub fn refresh(settings: &Settings) {
        // Whispers draw 7TV personal emotes in Rust (SN-291); chat rows gate
        // them in the shell, so whispers read the same setting here.
        SHOW_PERSONAL_EMOTES.store(settings.chat_design.show_personal_emotes, std::sync::atomic::Ordering::Relaxed);
        // Timestamp clock lives next to the rules: same settings event.
        crate::services::irc_service::TIMESTAMP_24H.store(
            settings.chat_design.timestamp_format == "24h",
            std::sync::atomic::Ordering::Relaxed,
        );
        // So is the composer's emote match mode.
        crate::services::emote_match::refresh_settings(settings);
        // And what the native row view reads.
        crate::services::chat_row_view::refresh(settings);
        let hl_v = settings.extra.get("chat_highlights");
        let cf_v = settings.extra.get("chat_filters");
        let cq_v = settings.extra.get("chat_query");
        let mut hasher = std::collections::hash_map::DefaultHasher::new();
        for v in [hl_v, cf_v, cq_v] {
            match v {
                Some(v) => v.to_string().hash(&mut hasher),
                None => 0u8.hash(&mut hasher),
            }
        }
        // Hidden channels whose chat is hidden ride the same rules.
        let hidden_accounts = crate::services::hidden_channels::chat_accounts(settings);
        hidden_accounts.hash(&mut hasher);
        // The mention and reply colours ride the scrollbar ticks.
        settings.chat_design.mention_color.hash(&mut hasher);
        settings.chat_design.reply_color.hash(&mut hasher);
        // So do the names that count as a mention.
        let mention_opts = MatchOptions {
            bare_login: settings.mentions.match_bare_login,
            display_name: settings.mentions.match_display_name,
        };
        (mention_opts.bare_login, mention_opts.display_name).hash(&mut hasher);
        let h = hasher.finish().max(1);
        if RULES_HASH.load(std::sync::atomic::Ordering::Acquire) == h {
            return;
        }
        let hl: ChatHighlightSettings = hl_v
            .cloned()
            .and_then(|v| serde_json::from_value(v).ok())
            .unwrap_or_default();
        let cf: ChatFilterSettings = cf_v
            .cloned()
            .and_then(|v| serde_json::from_value(v).ok())
            .unwrap_or_default();
        let cq: ChatQuerySettings = cq_v
            .cloned()
            .and_then(|v| serde_json::from_value(v).ok())
            .unwrap_or_default();
        let mut compiled = CompiledRules::compile(&hl, &cf, &cq);
        for (account, login) in hidden_accounts {
            compiled.hidden_accounts.insert(account);
            compiled.hidden_account_logins.insert(login);
        }
        compiled.mention_color = settings.chat_design.mention_color.clone();
        compiled.reply_color = settings.chat_design.reply_color.clone();
        compiled.mention_opts = mention_opts;
        for e in &compiled.errors {
            log::warn!(
                "[ChatRules] {} rule {} skipped: {}",
                e.scope,
                e.id,
                e.error
            );
        }
        log::info!(
            "[ChatRules] compiled: {} phrases, {} users, {} badges, {} ignore phrases, {} filters, {} hidden users, cap {}",
            compiled.phrase_meta.len(),
            compiled.users.len(),
            compiled.badges.len(),
            compiled.ignore_set.as_ref().map(|s| s.len()).unwrap_or(0),
            compiled.filters.len(),
            compiled.hidden_global.len(),
            compiled.history_cap
        );
        crate::services::chat_history::ChatHistory::set_cap(compiled.history_cap);
        // The ingest gate only stops a newly hidden user's NEXT messages. Their
        // rows already in a chat window are named to every window here, so they
        // go the moment the hide is saved. Not on the first compile at boot:
        // nothing is on screen yet.
        let frames = if RULES_HASH.load(std::sync::atomic::Ordering::Acquire) == 0 {
            Vec::new()
        } else {
            newly_hidden_frames(&Self::snapshot(), &compiled)
        };
        if let Ok(mut g) = rules_cell().write() {
            *g = Arc::new(compiled);
        }
        RULES_HASH.store(h, std::sync::atomic::Ordering::Release);
        if !frames.is_empty() {
            tauri::async_runtime::spawn(async move {
                if let Some(tx) = crate::services::irc_service::IrcService::broadcaster().await {
                    for frame in frames {
                        let _ = tx.send(crate::services::chat_bridge_route::BridgeFrame::all(frame));
                    }
                }
            });
        }
    }

    /// Evaluate every rule against one message and stamp the metadata. Returns
    /// the verdict; the caller decides whether a dropped message still feeds
    /// logs and history (it does: the record is not the display).
    pub fn evaluate(msg: &mut ChatMessage, rules: &CompiledRules) -> Verdict {
        Self::evaluate_into_history(msg, rules, true)
    }

    /// `evaluate` for a row that is not the record of a message: the composer's
    /// own copy of something you sent, which the echo replaces by id. It gets
    /// the same stamps, but only the echo goes into history (otherwise `/logs`
    /// and search list every message you send twice).
    pub fn evaluate_unrecorded(msg: &mut ChatMessage, rules: &CompiledRules) -> Verdict {
        Self::evaluate_into_history(msg, rules, false)
    }

    fn evaluate_into_history(msg: &mut ChatMessage, rules: &CompiledRules, record: bool) -> Verdict {
        // Every row a window receives passes here, so the author's shown name
        // is settled here too (before the facts read the display name).
        crate::services::chatter_name::stamp(msg);
        let ev = {
            let facts = MessageFacts::from_message(msg);
            let ev = Self::evaluate_facts(&facts, rules);
            if record && !ev.drop {
                crate::services::chat_history::ChatHistory::push(
                    msg,
                    &facts,
                    ev.highlight.is_some(),
                    ev.mentioned,
                );
                // A running `/nuke` window sees every recorded message here.
                crate::services::nuke::observe(&facts.channel_key, msg, facts.ts_ms);
                // The composer's emote button wears the room's most used emote.
                crate::services::emote_moment::observe(&facts.channel_key, msg, facts.flags);
                // The dock's live pulse counts the room's messages a minute.
                crate::services::stream_pulse::on_row(&facts.channel_key, msg, facts.flags);
            }
            ev
        };
        let verdict = ev.verdict();
        if !ev.drop {
            Self::apply(msg, ev);
        }
        verdict
    }

    fn apply(msg: &mut ChatMessage, ev: Evaluation) {
        msg.metadata.is_mentioned = ev.mentioned;
        msg.metadata.is_reply_to_me = ev.reply_to_me;
        msg.metadata.is_own = ev.is_own;
        msg.metadata.highlight = ev.highlight;
        msg.metadata.built_in = ev.built_in;
        msg.metadata.streamnook_tier = ev.streamnook_tier;
        msg.metadata.filter_ids = ev.filter_ids;
        msg.metadata.suspicious = ev.suspicious;
        msg.metadata.scrollbar_mark = ev.scrollbar_mark;
        msg.metadata.has_words = crate::models::chat_layout::segments_have_words(&msg.segments);
        crate::services::chat_row_view::stamp_kind(msg);
        msg.metadata.rules_evaluated = true;
    }

    fn evaluate_facts(facts: &MessageFacts<'_>, rules: &CompiledRules) -> Evaluation {
        let own = Self::own_identity();
        // Off Twitch, "me" is that platform's signed-in account; ids from two
        // platforms are never compared.
        let platform = if facts.twitch { None } else { Self::platform_identity(&facts.provider) };
        let is_own = if facts.twitch {
            own.as_ref()
                .map(|(_, id)| !id.is_empty() && id == facts.user_id)
                .unwrap_or(false)
        } else {
            platform.as_ref().is_some_and(|me| {
                if !me.user_id.is_empty() {
                    me.user_id == facts.user_id
                } else {
                    // No chat id known yet: the name has to do. A Kick row's
                    // login is the slug, its display name the username.
                    !me.target.login.is_empty()
                        && (facts.login.trim_start_matches('@') == me.target.login
                            || facts.display_lower.trim_start_matches('@') == me.target.login)
                }
            })
        };

        // 1. Ignores. Own messages are exempt so hiding yourself can never
        //    eat your sends (same rule the JS gate had).
        if !is_own {
            if rules.hide_bots && is_bot_chatter(facts) {
                return Evaluation::dropped();
            }
            if facts.twitch && is_twitch_blocked(facts.user_id) {
                return Evaluation::dropped();
            }
            if !rules.hidden_global.is_empty()
                && (rules.hidden_global.contains(&facts.login)
                    || rules.hidden_global.contains(&facts.display_lower))
            {
                return Evaluation::dropped();
            }
            if let Some(set) = rules.hidden_per_channel.get(&facts.filter_channel_key) {
                if set.contains(&facts.login) || set.contains(&facts.display_lower) {
                    return Evaluation::dropped();
                }
            }
            if !rules.hidden_accounts.is_empty() {
                let account = if facts.twitch {
                    format!("twitch:{}", facts.user_id)
                } else {
                    let provider = facts.filter_channel_key.split(':').next().unwrap_or("");
                    format!("{}:{}", provider, facts.login)
                };
                if rules.hidden_accounts.contains(&account) {
                    return Evaluation::dropped();
                }
            }
            if let Some(set) = &rules.ignore_set {
                if set.is_match(facts.content) {
                    return Evaluation::dropped();
                }
            }
        }

        // 2. Mention and reply-to-me. Which names count is the user's choice
        //    (`settings.mentions`); `@login` always does. On a platform you are
        //    signed in to, that account's names count; elsewhere (or while its
        //    name is not known yet) your Twitch ones.
        let platform_names = platform.as_ref().filter(|me| !me.target.login.is_empty());
        let name_hit = if is_own {
            None
        } else if let Some(me) = platform_names {
            find_mention(facts.content, &me.target, &rules.mention_opts)
        } else if own.is_some() {
            find_mention(facts.content, &Self::own_target(), &rules.mention_opts)
        } else {
            None
        };
        // A sub gifted to you is about you as much as an @: it wears the
        // mention highlight and files in the inbox (`mention_inbox::kind_for`).
        let gift_to_me = !is_own && gift_to_me(facts, own.as_ref(), platform.as_ref());
        let mentioned = name_hit.is_some() || gift_to_me;
        let reply_to_me = !is_own
            && if facts.twitch {
                own.as_ref()
                    .is_some_and(|(_, id)| is_reply_to(id, Some(facts.reply_parent_user_id)))
            } else {
                platform.as_ref().is_some_and(|me| {
                    is_reply_to(&me.user_id, Some(facts.reply_parent_user_id))
                        || ((facts.reply_parent_user_id.is_empty() || me.user_id.is_empty())
                            && !me.target.login.is_empty()
                            && facts.reply_parent_login == me.target.login)
                })
            };

        // 3. Highlight rules: phrase, then user, then badge; first wins. A
        //    mention or reply suppresses the visual highlight stamp so two
        //    tints never collide, but we still capture any sound attached to a
        //    matched rule on another user's message so `mention_ping` can fall
        //    back to it when `mention_sound` is off (never on your own sends).
        let mut matched_rule: Option<(&'static str, &RuleMeta)> = None;
        if !rules.is_empty_highlights() {
            if let Some(set) = &rules.phrase_set {
                if let Some(idx) = set.matches(facts.content).iter().next() {
                    matched_rule = Some(("phrase", &rules.phrase_meta[idx]));
                }
            }
            if matched_rule.is_none() && !rules.users.is_empty() {
                let m = rules
                    .users
                    .get(&facts.display_lower)
                    .or_else(|| rules.users.get(&facts.login));
                if let Some(m) = m {
                    matched_rule = Some(("user", m));
                }
            }
            if matched_rule.is_none() && !rules.badges.is_empty() {
                'outer: for b in &rules.badges {
                    for k in &facts.badge_keys {
                        let hit = if b.wildcard {
                            k.starts_with(&b.key)
                        } else {
                            k == &b.key
                        };
                        if hit {
                            matched_rule = Some(("badge", &b.meta));
                            break 'outer;
                        }
                    }
                }
            }
        }
        let mut highlight: Option<HighlightStamp> = if !mentioned && !reply_to_me {
            matched_rule.map(|(kind, m)| stamp(kind, m))
        } else {
            None
        };
        let highlight_sound: Option<HighlightSound> = if !is_own {
            matched_rule.and_then(|(_, m)| {
                m.sound_id.as_ref().map(|sound_id| HighlightSound {
                    rule_id: m.id.clone(),
                    sound_id: sound_id.clone(),
                    cooldown_ms: m.cooldown_ms,
                    sound_volume: m.sound_volume,
                })
            })
        } else {
            None
        };

        // 3b. Automation highlights (P3): after the badge highlights, only for
        //     a row nothing else highlighted, never your own message and never
        //     a mention or a reply to you (those suppress highlights above).
        if highlight.is_none() && !mentioned && !reply_to_me && !is_own {
            highlight = automation_highlight(facts);
        }

        // 4. Built-in event tint: raid > returning > first-time > self.
        let built_in = if facts.flags & F_RAID != 0 && rules.raider.enabled {
            Some(BuiltInStamp {
                kind: "raider".into(),
                color: rules.raider.color.clone(),
                label: t("rs-chat-rules-stamp-raid"),
            })
        } else if facts.flags & F_RETURNING != 0 && rules.returning.enabled {
            Some(BuiltInStamp {
                kind: "returning".into(),
                color: rules.returning.color.clone(),
                label: t("rs-chat-rules-stamp-returning"),
            })
        } else if facts.flags & F_FIRST != 0 && rules.first_time.enabled {
            Some(BuiltInStamp {
                kind: "first_time".into(),
                color: rules.first_time.color.clone(),
                label: t("rs-chat-rules-stamp-first-time"),
            })
        } else if is_own && rules.self_message.enabled {
            Some(BuiltInStamp {
                kind: "self".into(),
                color: rules.self_message.color.clone(),
                label: t("rs-chat-rules-stamp-self"),
            })
        } else {
            None
        };

        let streamnook_tier = if rules.streamnook_tier_highlights
            && (facts.flags
                & (F_SYSTEM
                    | F_SUB
                    | F_RAID
                    | F_STREAK
                    | F_CHEER
                    | F_REDEEMED
                    | F_HIGHLIGHTED
                    | F_SHARED))
                == 0
            && facts.msg_type.is_empty()
            && facts.announcement.is_none()
            && facts.suspicious.is_none()
            && !mentioned
            && !reply_to_me
            && highlight.is_none()
            && built_in.is_none()
        {
            match crate::services::streamnook_alert::resolve_visible_member(&facts.provider, facts.user_id) {
                crate::services::streamnook_alert::MemberLookup::Hit(member_id, number) => {
                    if matches!(number, 1..=10) && !crate::services::chat_row_view::own_badge_hidden(&member_id) {
                        let tier = crate::services::profile_view::member_rank(number).tier;
                        let color = if number == 1 { "#A78BFA" } else { "#FBBF24" };
                        Some(StreamnookTierStamp {
                            tier,
                            color: color.to_string(),
                        })
                    } else {
                        None
                    }
                }
                crate::services::streamnook_alert::MemberLookup::Uncached(key) => {
                    crate::services::streamnook_alert::enqueue_alias_key(key);
                    None
                }
                crate::services::streamnook_alert::MemberLookup::MissCached => None,
            }
        } else {
            None
        };

        // 5. Saved filters: every enabled one, ids of the matches.
        let mut filter_ids = Vec::new();
        if !rules.filters.is_empty() {
            let ctx = EvalCtx { facts, mentioned, highlighted: highlight.is_some() };
            for f in &rules.filters {
                if eval(&f.expr, &ctx).truthy() {
                    filter_ids.push(f.id.clone());
                }
            }
        }

        filter_ids.extend(local_view_ids(facts));
        if !is_own && (facts.flags & F_SYSTEM == 0) {
            if is_bot_chatter(facts) {
                filter_ids.push(LOCAL_BOT_FILTER.to_string());
            }
            if rules
                .command_set
                .as_ref()
                .is_some_and(|set| set.is_match(facts.content))
            {
                filter_ids.push(LOCAL_CMD_FILTER.to_string());
            }
        }

        let scrollbar_mark = scrollbar_mark(facts, rules, mentioned, reply_to_me, &highlight);

        Evaluation {
            drop: false,
            mentioned,
            gift_to_me,
            name_hit,
            reply_to_me,
            is_own,
            highlight,
            highlight_sound,
            built_in,
            streamnook_tier,
            filter_ids,
            suspicious: facts.suspicious.clone(),
            scrollbar_mark,
        }
    }

    /// Chatterino-syntax filter check for the settings editor. Ok(warnings)
    /// lists variables StreamNook cannot populate.
    pub fn validate_filter(expr: &str) -> Result<Vec<String>, String> {
        let ast = parse_filter(expr)?;
        let mut unsupported = Vec::new();
        collect_unsupported(&ast, &mut unsupported);
        unsupported.sort();
        unsupported.dedup();
        Ok(unsupported)
    }

    /// The saved-filter language compiled once for an automation rule's
    /// expression. A parse error or an unsupported variable is a save error
    /// (the caller refuses warnings too).
    pub(crate) fn compile_expression(expr: &str) -> Result<FilterProgram, String> {
        let warnings = Self::validate_filter(expr)?;
        if !warnings.is_empty() {
            return Err(t_args(
                "rs-chat-rules-unsupported-vars",
                &[("vars", FluentValue::from(warnings.join(", ")))],
            ));
        }
        Ok(FilterProgram(parse_filter(expr)?))
    }

    /// Rust-side regex validation for highlight and ignore phrases, so the
    /// settings UI reports the dialect that actually runs.
    pub fn validate_phrase(
        pattern: &str,
        is_regex: bool,
        whole_word: bool,
        case_sensitive: bool,
    ) -> Result<(), String> {
        if pattern.trim().is_empty() {
            return Ok(());
        }
        Regex::new(&phrase_pattern(pattern, is_regex, whole_word, case_sensitive))
            .map(|_| ())
            .map_err(|e| e.to_string())
    }
}

/// The scrollbar tick for a row that survived the ignores, one per row,
/// strongest first: what is addressed to you, then what you asked to see, then
/// channel events. Which kinds are drawn is the viewer's choice at draw time,
/// so a row is stamped whether or not its kind is currently shown.
fn scrollbar_mark(
    facts: &MessageFacts<'_>,
    rules: &CompiledRules,
    mentioned: bool,
    reply_to_me: bool,
    highlight: &Option<HighlightStamp>,
) -> Option<ScrollbarMark> {
    let mark = |kind: &str, color: Option<String>| {
        Some(ScrollbarMark {
            kind: kind.to_string(),
            color: color.filter(|c| !c.trim().is_empty()),
        })
    };
    if mentioned {
        return mark("mention", Some(rules.mention_color.clone()));
    }
    if reply_to_me {
        return mark("reply", Some(rules.reply_color.clone()));
    }
    if let Some(h) = highlight {
        return mark("highlight", Some(h.color.clone()));
    }
    if let Some(name) = facts.announcement {
        return mark("announcement", announcement_color(name).map(str::to_string));
    }
    if facts.flags & F_SUB != 0 {
        return mark("sub", None);
    }
    if facts.flags & F_REDEEMED != 0 {
        return mark("redeem", None);
    }
    // Built-in events wear their tint colour only while that tint is on, the
    // same as the row; otherwise the kind's theme colour keeps them apart
    // (the raid default is the same red as a mention).
    let tint = |b: &BuiltIn| b.enabled.then(|| b.color.clone());
    if facts.flags & F_RAID != 0 {
        return mark("raid", tint(&rules.raider));
    }
    if facts.flags & F_FIRST != 0 {
        return mark("first_time", tint(&rules.first_time));
    }
    None
}

/// The tint an announcement row is drawn with, for Twitch's colour names.
/// `PRIMARY` (the channel's own colour) has no fixed value and takes the
/// theme accent.
fn announcement_color(name: &str) -> Option<&'static str> {
    match name.to_ascii_uppercase().as_str() {
        "BLUE" => Some("#3b82f6"),
        "GREEN" => Some("#22c55e"),
        "ORANGE" => Some("#f97316"),
        "PURPLE" => Some("#a855f7"),
        _ => None,
    }
}

/// The first running automation highlight this message satisfies, stamped
/// kind `automation`: `phrase_hit` stays false (the Inbox never files it and
/// it never pings), no sound, not held. The conditions are the ones one
/// message can answer: channel, roles, skip and only users, shared chat and
/// the text.
fn automation_highlight(facts: &MessageFacts<'_>) -> Option<HighlightStamp> {
    if !facts.twitch {
        return None;
    }
    let list = automation_cell().read().ok()?.clone();
    if list.is_empty() {
        return None;
    }
    let nfc = crate::services::account_automations::facts::nfc(facts.content).into_owned();
    let folded = nfc.to_lowercase();
    let roles = highlight_roles(&facts.badge_names);
    for h in list.iter() {
        if !h.channels.is_empty() && !h.channels.iter().any(|c| *c == facts.filter_channel_key) {
            continue;
        }
        if facts.flags & F_SHARED != 0 && !h.shared_chat {
            continue;
        }
        if !h.roles.is_empty() && !roles.iter().any(|r| h.roles.contains(r)) {
            continue;
        }
        if h.skip_users.iter().any(|u| *u == facts.login) {
            continue;
        }
        if !h.only_users.is_empty() && !h.only_users.iter().any(|u| *u == facts.login) {
            continue;
        }
        if !h.test.matches_text(facts.content, &nfc, &folded) {
            continue;
        }
        return Some(HighlightStamp {
            rule_id: h.rule_id.clone(),
            kind: "automation".to_string(),
            color: h.color.clone(),
            sound_id: None,
            cooldown_ms: 0,
            hold: false,
        });
    }
    None
}

/// The roles a message's badges give: broadcaster, moderator (and lead
/// moderator), VIP, subscriber (and founder); Viewer when none.
fn highlight_roles(badge_names: &[String]) -> Vec<crate::models::automations::SenderRole> {
    use crate::models::automations::SenderRole;
    let mut roles = Vec::new();
    for name in badge_names {
        let role = match name.as_str() {
            "broadcaster" => SenderRole::Broadcaster,
            "moderator" | "lead_moderator" => SenderRole::Moderator,
            "vip" => SenderRole::Vip,
            "subscriber" | "founder" => SenderRole::Subscriber,
            _ => continue,
        };
        if !roles.contains(&role) {
            roles.push(role);
        }
    }
    if roles.is_empty() {
        roles.push(SenderRole::Viewer);
    }
    roles
}

fn stamp(kind: &str, m: &RuleMeta) -> HighlightStamp {
    HighlightStamp {
        rule_id: m.id.clone(),
        kind: kind.to_string(),
        color: m.color.clone(),
        sound_id: m.sound_id.clone(),
        cooldown_ms: m.cooldown_ms,
        hold: m.hold,
    }
}

// ---------------------------------------------------------------------------
// Filter expression language (Chatterino syntax)
// ---------------------------------------------------------------------------

#[derive(Clone, Debug, PartialEq)]
pub enum Value {
    Null,
    Bool(bool),
    Int(i64),
    Str(String),
    List(Vec<Value>),
}

impl Value {
    fn truthy(&self) -> bool {
        match self {
            Value::Null => false,
            Value::Bool(b) => *b,
            Value::Int(i) => *i != 0,
            Value::Str(s) => !s.is_empty(),
            Value::List(l) => !l.is_empty(),
        }
    }
    fn as_str(&self) -> Option<&str> {
        match self {
            Value::Str(s) => Some(s.as_str()),
            _ => None,
        }
    }
    fn as_int(&self) -> Option<i64> {
        match self {
            Value::Int(i) => Some(*i),
            Value::Bool(b) => Some(*b as i64),
            _ => None,
        }
    }
    fn display(&self) -> String {
        match self {
            Value::Null => String::new(),
            Value::Bool(b) => b.to_string(),
            Value::Int(i) => i.to_string(),
            Value::Str(s) => s.clone(),
            Value::List(l) => l.iter().map(|v| v.display()).collect::<Vec<_>>().join(","),
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum BinOp {
    And,
    Or,
    Eq,
    Ne,
    Lt,
    Le,
    Gt,
    Ge,
    Contains,
    StartsWith,
    EndsWith,
    In,
    Match,
    Add,
    Sub,
    Mul,
    Div,
    Mod,
}

#[derive(Debug)]
pub enum Expr {
    Lit(Value),
    Var(String),
    List(Vec<Expr>),
    Not(Box<Expr>),
    Neg(Box<Expr>),
    Bin(BinOp, Box<Expr>, Box<Expr>),
    /// `lhs match "literal"`, regex compiled at parse time.
    MatchRe(Box<Expr>, Regex),
}

#[derive(Clone, Debug, PartialEq)]
enum Tok {
    Ident(String),
    Str(String),
    Num(i64),
    LParen,
    RParen,
    LBrace,
    RBrace,
    Comma,
    Op(String),
}

fn tokenize(src: &str) -> Result<Vec<Tok>, String> {
    let chars: Vec<char> = src.chars().collect();
    let mut i = 0;
    let mut out = Vec::new();
    while i < chars.len() {
        let c = chars[i];
        if c.is_whitespace() {
            i += 1;
            continue;
        }
        if c == '"' {
            let mut s = String::new();
            i += 1;
            let mut closed = false;
            while i < chars.len() {
                let d = chars[i];
                if d == '\\' && i + 1 < chars.len() {
                    let e = chars[i + 1];
                    s.push(match e {
                        'n' => '\n',
                        't' => '\t',
                        other => other,
                    });
                    i += 2;
                    continue;
                }
                if d == '"' {
                    closed = true;
                    i += 1;
                    break;
                }
                s.push(d);
                i += 1;
            }
            if !closed {
                return Err(t("rs-chat-rules-filter-unterminated-string"));
            }
            out.push(Tok::Str(s));
            continue;
        }
        if c.is_ascii_digit() {
            let start = i;
            while i < chars.len() && chars[i].is_ascii_digit() {
                i += 1;
            }
            let text: String = chars[start..i].iter().collect();
            out.push(Tok::Num(text.parse::<i64>().map_err(|e| e.to_string())?));
            continue;
        }
        if c.is_alphabetic() || c == '_' {
            let start = i;
            while i < chars.len() && (chars[i].is_alphanumeric() || chars[i] == '_' || chars[i] == '.') {
                i += 1;
            }
            let text: String = chars[start..i].iter().collect();
            out.push(Tok::Ident(text));
            continue;
        }
        let two: String = chars[i..(i + 2).min(chars.len())].iter().collect();
        if ["&&", "||", "==", "!=", "<=", ">="].contains(&two.as_str()) {
            out.push(Tok::Op(two));
            i += 2;
            continue;
        }
        match c {
            '(' => out.push(Tok::LParen),
            ')' => out.push(Tok::RParen),
            '{' => out.push(Tok::LBrace),
            '}' => out.push(Tok::RBrace),
            ',' => out.push(Tok::Comma),
            '!' | '<' | '>' | '+' | '-' | '*' | '/' | '%' => out.push(Tok::Op(c.to_string())),
            other => {
                return Err(t_args(
                    "rs-chat-rules-filter-unexpected-char",
                    &[("char", FluentValue::from(other.to_string()))],
                ));
            }
        }
        i += 1;
    }
    Ok(out)
}

const KNOWN_VARS: &[&str] = &[
    "author.badges",
    "author.external_badges",
    "author.color",
    "author.name",
    "author.user_id",
    "author.no_color",
    "author.subbed",
    "author.sub_length",
    "bits.amount",
    "channel.name",
    "channel.watching",
    "channel.live",
    "flags.action",
    "flags.automod",
    "flags.cheer_message",
    "flags.first_message",
    "flags.highlighted",
    "flags.points_redeemed",
    "flags.reply",
    "flags.restricted",
    "flags.monitored",
    "flags.reward_message",
    "flags.shared",
    "flags.sub_message",
    "flags.system_message",
    "flags.whisper",
    "flags.similar",
    "flags.watch_streak",
    "flags.mention",
    "flags.highlight_rule",
    "message.content",
    "message.length",
    "reward.title",
    "reward.cost",
    "reward.id",
];

/// Variables Chatterino populates that StreamNook has no data for (yet).
const UNSUPPORTED_VARS: &[&str] = &[
    "author.external_badges",
    "channel.watching",
    "channel.live",
    "flags.automod",
    "flags.whisper",
    "flags.similar",
    "reward.title",
    "reward.cost",
];

struct Parser {
    toks: Vec<Tok>,
    pos: usize,
}

impl Parser {
    fn peek(&self) -> Option<&Tok> {
        self.toks.get(self.pos)
    }
    fn next(&mut self) -> Option<Tok> {
        let t = self.toks.get(self.pos).cloned();
        self.pos += 1;
        t
    }
    fn eat_op(&mut self, op: &str) -> bool {
        if matches!(self.peek(), Some(Tok::Op(o)) if o == op) {
            self.pos += 1;
            true
        } else {
            false
        }
    }
    fn parse_or(&mut self) -> Result<Expr, String> {
        let mut lhs = self.parse_and()?;
        while self.eat_op("||") {
            let rhs = self.parse_and()?;
            lhs = Expr::Bin(BinOp::Or, Box::new(lhs), Box::new(rhs));
        }
        Ok(lhs)
    }
    fn parse_and(&mut self) -> Result<Expr, String> {
        let mut lhs = self.parse_cmp()?;
        while self.eat_op("&&") {
            let rhs = self.parse_cmp()?;
            lhs = Expr::Bin(BinOp::And, Box::new(lhs), Box::new(rhs));
        }
        Ok(lhs)
    }
    fn parse_cmp(&mut self) -> Result<Expr, String> {
        let lhs = self.parse_add()?;
        let op = match self.peek() {
            Some(Tok::Op(o)) => match o.as_str() {
                "==" => Some(BinOp::Eq),
                "!=" => Some(BinOp::Ne),
                "<" => Some(BinOp::Lt),
                "<=" => Some(BinOp::Le),
                ">" => Some(BinOp::Gt),
                ">=" => Some(BinOp::Ge),
                _ => None,
            },
            Some(Tok::Ident(w)) => match w.as_str() {
                "contains" => Some(BinOp::Contains),
                "startswith" => Some(BinOp::StartsWith),
                "endswith" => Some(BinOp::EndsWith),
                "in" => Some(BinOp::In),
                "match" => Some(BinOp::Match),
                _ => None,
            },
            _ => None,
        };
        let Some(op) = op else { return Ok(lhs) };
        self.pos += 1;
        let rhs = self.parse_add()?;
        if op == BinOp::Match {
            return match rhs {
                Expr::Lit(Value::Str(pat)) => {
                    let re = Regex::new(&pat).map_err(|e| {
                        t_args("rs-chat-rules-filter-bad-regex", &[("error", FluentValue::from(e.to_string()))])
                    })?;
                    Ok(Expr::MatchRe(Box::new(lhs), re))
                }
                Expr::List(items) => {
                    // Chatterino's `{regex, group}` form: honour the regex, ignore the group.
                    match items.into_iter().next() {
                        Some(Expr::Lit(Value::Str(pat))) => {
                            let re = Regex::new(&pat).map_err(|e| {
                                t_args("rs-chat-rules-filter-bad-regex", &[("error", FluentValue::from(e.to_string()))])
                            })?;
                            Ok(Expr::MatchRe(Box::new(lhs), re))
                        }
                        _ => Err(t("rs-chat-rules-filter-match-needs-regex")),
                    }
                }
                _ => Err(t("rs-chat-rules-filter-match-needs-regex")),
            };
        }
        Ok(Expr::Bin(op, Box::new(lhs), Box::new(rhs)))
    }
    fn parse_add(&mut self) -> Result<Expr, String> {
        let mut lhs = self.parse_mul()?;
        loop {
            if self.eat_op("+") {
                let rhs = self.parse_mul()?;
                lhs = Expr::Bin(BinOp::Add, Box::new(lhs), Box::new(rhs));
            } else if self.eat_op("-") {
                let rhs = self.parse_mul()?;
                lhs = Expr::Bin(BinOp::Sub, Box::new(lhs), Box::new(rhs));
            } else {
                return Ok(lhs);
            }
        }
    }
    fn parse_mul(&mut self) -> Result<Expr, String> {
        let mut lhs = self.parse_unary()?;
        loop {
            if self.eat_op("*") {
                let rhs = self.parse_unary()?;
                lhs = Expr::Bin(BinOp::Mul, Box::new(lhs), Box::new(rhs));
            } else if self.eat_op("/") {
                let rhs = self.parse_unary()?;
                lhs = Expr::Bin(BinOp::Div, Box::new(lhs), Box::new(rhs));
            } else if self.eat_op("%") {
                let rhs = self.parse_unary()?;
                lhs = Expr::Bin(BinOp::Mod, Box::new(lhs), Box::new(rhs));
            } else {
                return Ok(lhs);
            }
        }
    }
    fn parse_unary(&mut self) -> Result<Expr, String> {
        if self.eat_op("!") {
            return Ok(Expr::Not(Box::new(self.parse_unary()?)));
        }
        if self.eat_op("-") {
            return Ok(Expr::Neg(Box::new(self.parse_unary()?)));
        }
        self.parse_primary()
    }
    fn parse_primary(&mut self) -> Result<Expr, String> {
        match self.next() {
            Some(Tok::Num(n)) => Ok(Expr::Lit(Value::Int(n))),
            Some(Tok::Str(s)) => Ok(Expr::Lit(Value::Str(s))),
            Some(Tok::Ident(w)) => match w.as_str() {
                "true" => Ok(Expr::Lit(Value::Bool(true))),
                "false" => Ok(Expr::Lit(Value::Bool(false))),
                "contains" | "startswith" | "endswith" | "in" | "match" => {
                    Err(t_args("rs-chat-rules-filter-needs-lhs", &[("op", FluentValue::from(w.as_str()))]))
                }
                _ => {
                    if KNOWN_VARS.contains(&w.as_str()) {
                        Ok(Expr::Var(w))
                    } else {
                        Err(t_args("rs-chat-rules-filter-unknown-var", &[("name", FluentValue::from(w.as_str()))]))
                    }
                }
            },
            Some(Tok::LParen) => {
                let e = self.parse_or()?;
                match self.next() {
                    Some(Tok::RParen) => Ok(e),
                    _ => Err(t("rs-chat-rules-filter-expected-rparen")),
                }
            }
            Some(Tok::LBrace) => {
                let mut items = Vec::new();
                if matches!(self.peek(), Some(Tok::RBrace)) {
                    self.pos += 1;
                    return Ok(Expr::List(items));
                }
                loop {
                    items.push(self.parse_or()?);
                    match self.next() {
                        Some(Tok::Comma) => continue,
                        Some(Tok::RBrace) => break,
                        _ => return Err(t("rs-chat-rules-filter-expected-list-sep")),
                    }
                }
                Ok(Expr::List(items))
            }
            Some(tok) => Err(t_args(
                "rs-chat-rules-filter-unexpected-token",
                &[("token", FluentValue::from(format!("{:?}", tok)))],
            )),
            None => Err(t("rs-chat-rules-filter-unexpected-eof")),
        }
    }
}

pub fn parse_filter(src: &str) -> Result<Expr, String> {
    let toks = tokenize(src)?;
    if toks.is_empty() {
        return Err(t("rs-chat-rules-filter-empty"));
    }
    let mut p = Parser { toks, pos: 0 };
    let e = p.parse_or()?;
    if p.pos != p.toks.len() {
        return Err(t_args(
            "rs-chat-rules-filter-unexpected-trailing",
            &[("token", FluentValue::from(format!("{:?}", p.toks[p.pos])))],
        ));
    }
    Ok(e)
}

fn collect_unsupported(e: &Expr, out: &mut Vec<String>) {
    match e {
        Expr::Var(v) => {
            if UNSUPPORTED_VARS.contains(&v.as_str()) {
                out.push(v.clone());
            }
        }
        Expr::List(items) => items.iter().for_each(|i| collect_unsupported(i, out)),
        Expr::Not(i) | Expr::Neg(i) => collect_unsupported(i, out),
        Expr::Bin(_, a, b) => {
            collect_unsupported(a, out);
            collect_unsupported(b, out);
        }
        Expr::MatchRe(a, _) => collect_unsupported(a, out),
        Expr::Lit(_) => {}
    }
}

struct EvalCtx<'a, 'b> {
    facts: &'b MessageFacts<'a>,
    mentioned: bool,
    highlighted: bool,
}

fn var(name: &str, ctx: &EvalCtx<'_, '_>) -> Value {
    let f = ctx.facts;
    let flag = |bit: u32| Value::Bool(f.flags & bit != 0);
    match name {
        "author.badges" => Value::List(f.badge_names.iter().cloned().map(Value::Str).collect()),
        "author.external_badges" => Value::List(Vec::new()),
        "author.color" => Value::Str(f.color.to_string()),
        "author.name" => Value::Str(f.login.clone()),
        "author.user_id" => Value::Str(f.user_id.to_string()),
        "author.no_color" => Value::Bool(f.color.is_empty()),
        "author.subbed" => Value::Bool(f.subbed),
        "author.sub_length" => Value::Int(f.sub_length),
        "bits.amount" => Value::Int(f.bits),
        "channel.name" => Value::Str(f.channel_key.clone()),
        "channel.watching" | "channel.live" => Value::Bool(false),
        "flags.action" => flag(F_ACTION),
        "flags.automod" | "flags.whisper" | "flags.similar" => Value::Bool(false),
        "flags.restricted" => flag(F_RESTRICTED),
        "flags.monitored" => flag(F_MONITORED),
        "flags.cheer_message" => flag(F_CHEER),
        "flags.first_message" => flag(F_FIRST),
        "flags.highlighted" => flag(F_HIGHLIGHTED),
        "flags.points_redeemed" => flag(F_REDEEMED),
        "flags.reply" => flag(F_REPLY),
        "flags.reward_message" => Value::Bool(!f.reward_id.is_empty()),
        "flags.shared" => flag(F_SHARED),
        "flags.sub_message" => flag(F_SUB),
        "flags.system_message" => flag(F_SYSTEM),
        "flags.watch_streak" => flag(F_STREAK),
        "flags.mention" => Value::Bool(ctx.mentioned),
        "flags.highlight_rule" => Value::Bool(ctx.highlighted),
        "message.content" => Value::Str(f.content.to_string()),
        "message.length" => Value::Int(f.content.chars().count() as i64),
        "reward.title" => Value::Str(String::new()),
        "reward.cost" => Value::Int(0),
        "reward.id" => Value::Str(f.reward_id.clone()),
        _ => Value::Null,
    }
}

fn str_eq(a: &Value, b: &Value) -> bool {
    match (a, b) {
        (Value::Str(x), Value::Str(y)) => x.eq_ignore_ascii_case(y),
        (Value::Int(x), Value::Int(y)) => x == y,
        (Value::Bool(x), Value::Bool(y)) => x == y,
        (Value::Bool(x), Value::Int(y)) | (Value::Int(y), Value::Bool(x)) => (*x as i64) == *y,
        (Value::List(x), Value::List(y)) => x.len() == y.len() && x.iter().zip(y).all(|(a, b)| str_eq(a, b)),
        (Value::Null, Value::Null) => true,
        _ => false,
    }
}

fn list_contains(list: &[Value], needle: &Value) -> bool {
    list.iter().any(|v| str_eq(v, needle))
}

fn eval(e: &Expr, ctx: &EvalCtx<'_, '_>) -> Value {
    match e {
        Expr::Lit(v) => v.clone(),
        Expr::Var(name) => var(name, ctx),
        Expr::List(items) => Value::List(items.iter().map(|i| eval(i, ctx)).collect()),
        Expr::Not(i) => Value::Bool(!eval(i, ctx).truthy()),
        Expr::Neg(i) => match eval(i, ctx) {
            Value::Int(n) => Value::Int(-n),
            _ => Value::Null,
        },
        Expr::MatchRe(lhs, re) => match eval(lhs, ctx) {
            Value::Str(s) => Value::Bool(re.is_match(&s)),
            Value::List(items) => Value::Bool(items.iter().any(|v| v.as_str().map(|s| re.is_match(s)).unwrap_or(false))),
            other => Value::Bool(re.is_match(&other.display())),
        },
        Expr::Bin(op, a, b) => {
            match op {
                BinOp::And => {
                    let l = eval(a, ctx);
                    if !l.truthy() {
                        return Value::Bool(false);
                    }
                    return Value::Bool(eval(b, ctx).truthy());
                }
                BinOp::Or => {
                    let l = eval(a, ctx);
                    if l.truthy() {
                        return Value::Bool(true);
                    }
                    return Value::Bool(eval(b, ctx).truthy());
                }
                _ => {}
            }
            let l = eval(a, ctx);
            let r = eval(b, ctx);
            match op {
                BinOp::Eq => Value::Bool(str_eq(&l, &r)),
                BinOp::Ne => Value::Bool(!str_eq(&l, &r)),
                BinOp::Lt | BinOp::Le | BinOp::Gt | BinOp::Ge => match (l.as_int(), r.as_int()) {
                    (Some(x), Some(y)) => Value::Bool(match op {
                        BinOp::Lt => x < y,
                        BinOp::Le => x <= y,
                        BinOp::Gt => x > y,
                        _ => x >= y,
                    }),
                    _ => Value::Bool(false),
                },
                BinOp::Contains => match (&l, &r) {
                    (Value::List(list), needle) => Value::Bool(list_contains(list, needle)),
                    (Value::Str(hay), Value::Str(needle)) => {
                        Value::Bool(hay.to_lowercase().contains(&needle.to_lowercase()))
                    }
                    (Value::Str(hay), other) => Value::Bool(hay.to_lowercase().contains(&other.display().to_lowercase())),
                    _ => Value::Bool(false),
                },
                BinOp::StartsWith => match (&l, &r) {
                    (Value::Str(hay), needle) => {
                        Value::Bool(hay.to_lowercase().starts_with(&needle.display().to_lowercase()))
                    }
                    (Value::List(list), needle) => Value::Bool(list.first().map(|v| str_eq(v, needle)).unwrap_or(false)),
                    _ => Value::Bool(false),
                },
                BinOp::EndsWith => match (&l, &r) {
                    (Value::Str(hay), needle) => {
                        Value::Bool(hay.to_lowercase().ends_with(&needle.display().to_lowercase()))
                    }
                    (Value::List(list), needle) => Value::Bool(list.last().map(|v| str_eq(v, needle)).unwrap_or(false)),
                    _ => Value::Bool(false),
                },
                BinOp::In => match &r {
                    Value::List(list) => Value::Bool(list_contains(list, &l)),
                    Value::Str(hay) => Value::Bool(hay.to_lowercase().contains(&l.display().to_lowercase())),
                    _ => Value::Bool(false),
                },
                BinOp::Add => match (&l, &r) {
                    (Value::Int(x), Value::Int(y)) => Value::Int(x.wrapping_add(*y)),
                    (Value::Str(_), _) | (_, Value::Str(_)) => Value::Str(format!("{}{}", l.display(), r.display())),
                    _ => Value::Null,
                },
                BinOp::Sub | BinOp::Mul | BinOp::Div | BinOp::Mod => match (l.as_int(), r.as_int()) {
                    (Some(x), Some(y)) => match op {
                        BinOp::Sub => Value::Int(x.wrapping_sub(y)),
                        BinOp::Mul => Value::Int(x.wrapping_mul(y)),
                        BinOp::Div => {
                            if y == 0 {
                                Value::Null
                            } else {
                                Value::Int(x / y)
                            }
                        }
                        _ => {
                            if y == 0 {
                                Value::Null
                            } else {
                                Value::Int(x % y)
                            }
                        }
                    },
                    _ => Value::Null,
                },
                BinOp::And | BinOp::Or | BinOp::Match => Value::Null,
            }
        }
    }
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

/// Clears every platform identity when it is made and when it is dropped
/// (even on a panic), so a test's identity never leaks into another test.
/// Hold it together with `ChatRules::own_identity_test_lock()`.
#[cfg(test)]
pub(crate) struct PlatformReset;

#[cfg(test)]
impl PlatformReset {
    pub(crate) fn new() -> Self {
        Self::clear();
        PlatformReset
    }

    fn clear() {
        for p in ["kick", "youtube", "tiktok"] {
            ChatRules::clear_platform_identity(p);
        }
    }
}

#[cfg(test)]
impl Drop for PlatformReset {
    fn drop(&mut self) {
        Self::clear();
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::chat_layout::{Badge, ChatMessage};

    #[test]
    fn compile_expression_accepts_the_language_and_refuses_the_rest() {
        assert!(ChatRules::compile_expression("author.subbed").is_ok());
        assert!(ChatRules::compile_expression("author.subbed &&").is_err());
        assert!(ChatRules::compile_expression("channel.watching").is_err());
    }

    fn msg(login: &str, content: &str) -> ChatMessage {
        let mut m = ChatMessage {
            id: "m1".into(),
            user_id: "42".into(),
            username: login.into(),
            display_name: login.to_uppercase(),
            color: Some("#ff0000".into()),
            badges: vec![Badge {
                name: "subscriber".into(),
                version: "12".into(),
                image_url_1x: None,
                image_url_2x: None,
                image_url_4x: None,
                title: None,
                description: None,
            }],
            timestamp: "0".into(),
            content: content.into(),
            provider: "twitch".into(),
            channel: "#Forsen".into(),
            received_at_ms: None,
            badges_resolved: false,
            emotes: vec![],
            tags: HashMap::new(),
            layout: Default::default(),
            segments: vec![],
            metadata: Default::default(),
        };
        m.tags.insert("badge-info".into(), "subscriber/13".into());
        m
    }

    fn rules_from(hl: &str, cf: &str, cq: &str) -> CompiledRules {
        let hl: ChatHighlightSettings = serde_json::from_str(hl).unwrap();
        let cf: ChatFilterSettings = serde_json::from_str(cf).unwrap();
        let cq: ChatQuerySettings = serde_json::from_str(cq).unwrap();
        CompiledRules::compile(&hl, &cf, &cq)
    }

    /// Evaluate and stamp without touching the global history ring.
    fn eval_with(rules: &CompiledRules, m: &mut ChatMessage) -> Verdict {
        let ev = {
            let facts = MessageFacts::from_message(m);
            ChatRules::evaluate_facts(&facts, rules)
        };
        let v = ev.verdict();
        if !ev.drop {
            ChatRules::apply(m, ev);
        }
        v
    }

    #[test]
    fn phrase_highlight_first_in_list_order_wins() {
        let rules = rules_from(
            r##"{"phrases":[
                {"id":"a","pattern":"hello","enabled":true,"color":"#1"},
                {"id":"b","pattern":"world","enabled":true,"color":"#2"}
            ]}"##,
            "{}",
            "{}",
        );
        let mut m = msg("bob", "well HELLO world");
        let v = eval_with(&rules, &mut m);
        assert!(!v.drop);
        let hl = m.metadata.highlight.as_ref().unwrap();
        assert_eq!(hl.rule_id, "a");
        assert_eq!(hl.kind, "phrase");
        assert_eq!(hl.cooldown_ms, 3000);
        assert!(!hl.hold);
    }

    #[test]
    fn keep_tinted_rides_the_stamp_for_every_rule_kind() {
        let rules = rules_from(
            r##"{
                "phrases":[{"id":"p","pattern":"hello","enabled":true,"color":"#1","hold":true}],
                "users":[{"id":"u","username":"alice","enabled":true,"color":"#2","hold":true}],
                "badges":[{"id":"b","badge_key":"subscriber/*","enabled":true,"color":"#3","hold":true}]
            }"##,
            "{}",
            "{}",
        );
        let mut m = msg("bob", "hello there");
        eval_with(&rules, &mut m);
        assert!(m.metadata.highlight.as_ref().unwrap().hold);
        let mut m = msg("alice", "hi");
        eval_with(&rules, &mut m);
        assert!(m.metadata.highlight.as_ref().unwrap().hold);
        let mut m = msg("carol", "hi");
        eval_with(&rules, &mut m);
        let hl = m.metadata.highlight.as_ref().unwrap();
        assert_eq!(hl.rule_id, "b");
        assert!(hl.hold);
    }

    #[test]
    fn whole_word_and_case_sensitive_phrases() {
        let rules = rules_from(
            r##"{"phrases":[
                {"id":"w","pattern":"cat","enabled":true,"whole_word":true,"color":"#1"},
                {"id":"c","pattern":"Dog","enabled":true,"case_sensitive":true,"color":"#2"}
            ]}"##,
            "{}",
            "{}",
        );
        let mut m = msg("bob", "concatenate");
        eval_with(&rules, &mut m);
        assert!(m.metadata.highlight.is_none());
        let mut m = msg("bob", "a cat sat");
        eval_with(&rules, &mut m);
        assert_eq!(m.metadata.highlight.as_ref().unwrap().rule_id, "w");
        let mut m = msg("bob", "hot dog");
        eval_with(&rules, &mut m);
        assert!(m.metadata.highlight.is_none());
        let mut m = msg("bob", "Dog park");
        eval_with(&rules, &mut m);
        assert_eq!(m.metadata.highlight.as_ref().unwrap().rule_id, "c");
    }

    #[test]
    fn invalid_regex_is_reported_not_fatal() {
        let rules = rules_from(
            r##"{"phrases":[{"id":"bad","pattern":"(","enabled":true,"is_regex":true,"color":"#1"}]}"##,
            "{}",
            "{}",
        );
        assert_eq!(rules.errors.len(), 1);
        assert_eq!(rules.errors[0].id, "bad");
        assert!(rules.phrase_set.is_none());
    }

    #[test]
    fn user_and_badge_rules_with_wildcard() {
        let rules = rules_from(
            r##"{"users":[{"id":"u","enabled":true,"username":"Bob","color":"#u"}],
                "badges":[{"id":"b","enabled":true,"badge_key":"subscriber/*","color":"#b"}]}"##,
            "{}",
            "{}",
        );
        let mut m = msg("bob", "hi");
        eval_with(&rules, &mut m);
        assert_eq!(m.metadata.highlight.as_ref().unwrap().rule_id, "u");
        let mut m = msg("alice", "hi");
        eval_with(&rules, &mut m);
        assert_eq!(m.metadata.highlight.as_ref().unwrap().rule_id, "b");
    }

    #[test]
    fn mention_suppresses_rule_highlight_and_sets_flag() {
        let _own = ChatRules::own_identity_test_lock();
        ChatRules::set_own_identity("Brandon", "999");
        let rules = rules_from(
            r##"{"phrases":[{"id":"a","pattern":"hey","enabled":true,"color":"#1"}]}"##,
            "{}",
            "{}",
        );
        let mut m = msg("bob", "hey @brandon!");
        let v = eval_with(&rules, &mut m);
        assert!(v.mentioned);
        assert!(m.metadata.is_mentioned);
        assert!(m.metadata.highlight.is_none());
        // Not a mention when the login continues as a longer word.
        let mut m = msg("bob", "hey @brandonx");
        eval_with(&rules, &mut m);
        assert!(!m.metadata.is_mentioned);
        assert!(m.metadata.highlight.is_some());
    }

    /// A Twitch gift notice as IRC parses it: no words, the recipient in tags.
    fn gift_notice(msg_id: &str, recipient_id: &str, recipient_login: &str) -> ChatMessage {
        let mut m = with_tags(
            msg("gifter", ""),
            &[
                ("msg-id", msg_id),
                ("msg-param-recipient-id", recipient_id),
                ("msg-param-recipient-user-name", recipient_login),
                ("msg-param-origin-id", "bomb-1"),
            ],
        );
        m.metadata.msg_type = Some(msg_id.into());
        m.metadata.system_message = Some(format!("Gifter gifted a Tier 1 sub to {recipient_login}!"));
        m
    }

    #[test]
    fn a_sub_gifted_to_you_counts_as_a_mention_and_one_to_someone_else_does_not() {
        let _own = ChatRules::own_identity_test_lock();
        let _reset = PlatformReset::new();
        ChatRules::set_own_identity("Rainy", "999");
        let rules = rules_from("{}", "{}", "{}");

        let mut mine = gift_notice("subgift", "999", "rainy");
        let v = eval_with(&rules, &mut mine);
        assert!(v.gift_to_me && v.mentioned);
        assert!(mine.metadata.is_mentioned, "the row wears the mention highlight");
        assert_eq!(mine.metadata.scrollbar_mark.as_ref().map(|m| m.kind.as_str()), Some("mention"));

        let mut theirs = gift_notice("subgift", "555", "lucky");
        let v = eval_with(&rules, &mut theirs);
        assert!(!v.gift_to_me && !v.mentioned);
        assert!(!theirs.metadata.is_mentioned);

        // A gift bomb: the announcement names nobody; the child naming you is
        // yours, an anonymous one too, and the login alone is enough.
        let mut bomb = with_tags(msg("gifter", ""), &[("msg-id", "submysterygift"), ("msg-param-mass-gift-count", "5")]);
        bomb.metadata.msg_type = Some("submysterygift".into());
        assert!(!eval_with(&rules, &mut bomb).gift_to_me);
        assert!(eval_with(&rules, &mut gift_notice("anonsubgift", "999", "rainy")).gift_to_me);
        assert!(eval_with(&rules, &mut gift_notice("subgift", "", "Rainy")).gift_to_me);
        // A resub that merely names you is no gift.
        assert!(!eval_with(&rules, &mut gift_notice("resub", "999", "rainy")).gift_to_me);
    }

    #[test]
    fn a_kick_gift_listing_your_name_is_yours() {
        let _own = ChatRules::own_identity_test_lock();
        let _reset = PlatformReset::new();
        ChatRules::set_own_identity("brandon", "999");
        ChatRules::set_platform_identity("kick", "77", "rainy", "Rainy");
        let rules = rules_from("{}", "{}", "{}");
        let kick = |kind: &str, payload: &str| {
            let mut m = with_tags(msg("kickgifter", ""), &[(crate::services::providers::kick::EVENT_PAYLOAD_TAG, payload)]);
            m.provider = "kick".into();
            m.user_id = "5".into();
            m.metadata.msg_type = Some(kind.into());
            m
        };
        assert!(eval_with(&rules, &mut kick("submysterygift", "submysterygift|alpha,rainy,zed")).gift_to_me);
        assert!(eval_with(&rules, &mut kick("subgift", "subgift|rainy")).gift_to_me);
        assert!(!eval_with(&rules, &mut kick("subgift", "subgift|rainyday")).gift_to_me);
    }

    #[test]
    fn another_platforms_ids_never_match_the_twitch_identity() {
        let _own = ChatRules::own_identity_test_lock();
        let _reset = PlatformReset::new();
        ChatRules::set_own_identity("brandon", "999");
        let rules = rules_from("{}", "{}", "{}");
        let reply_to = |provider: &str, sender_id: &str| {
            let mut m = msg("bob", "agreed");
            m.provider = provider.into();
            m.user_id = sender_id.into();
            m.metadata.reply_info = Some(crate::models::chat_layout::ReplyInfo {
                parent_user_id: "999".into(),
                ..Default::default()
            });
            m
        };
        let mut twitch = reply_to("twitch", "1");
        eval_with(&rules, &mut twitch);
        assert!(twitch.metadata.is_reply_to_me);
        // A Kick user replying to a Kick user whose numeric id happens to be
        // our Twitch id is not a reply to us.
        let mut kick = reply_to("kick", "1");
        eval_with(&rules, &mut kick);
        assert!(!kick.metadata.is_reply_to_me);
        // Nor is a Kick sender with that id us: they can still mention us.
        let mut kick = msg("bob", "hi @brandon");
        kick.provider = "kick".into();
        kick.user_id = "999".into();
        eval_with(&rules, &mut kick);
        assert!(kick.metadata.is_mentioned);
    }

    #[test]
    fn recorded_rows_feed_the_emote_of_the_moment() {
        let rules = rules_from(
            "{}",
            r##"{"ignored_phrases":[{"id":"p","pattern":"hidden","enabled":true}]}"##,
            "{}",
        );
        let row = |user: &str, content: &str| {
            let mut m = msg(user, content);
            m.id = format!("moment-{user}");
            m.user_id = format!("u-{user}");
            m.channel = "#MomentRoom".into();
            m.segments = vec![crate::models::chat_layout::MessageSegment::Emote {
                content: "Moment".into(),
                emote_id: Some("1".into()),
                emote_url: "https://cdn/Moment.webp".into(),
                is_zero_width: None,
                modifier_flags: None,
                is_personal: None,
                local_path: None,
                is_unlisted: false,
            }];
            m
        };
        let moment = || crate::services::emote_moment::get("twitch", "momentroom").emote.map(|e| e.name);
        // Your own copy before its echo, and rows the rules drop, count nothing.
        for u in ["a", "b", "c"] {
            ChatRules::evaluate_unrecorded(&mut row(u, "Moment"), &rules);
        }
        for u in ["d", "e", "f"] {
            assert!(ChatRules::evaluate(&mut row(u, "hidden Moment"), &rules).drop);
        }
        assert_eq!(moment(), None);
        // History replayed into the chat counts nothing either.
        for u in ["g", "h", "i"] {
            let mut m = row(u, "Moment");
            m.metadata.from_backfill = true;
            ChatRules::evaluate(&mut m, &rules);
        }
        assert_eq!(moment(), None);
        for u in ["j", "k", "l"] {
            ChatRules::evaluate(&mut row(u, "Moment"), &rules);
        }
        assert_eq!(moment().as_deref(), Some("Moment"));
    }

    #[test]
    fn ignores_drop_bots_users_channels_and_phrases() {
        let _own = ChatRules::own_identity_test_lock();
        let _reset = PlatformReset::new();
        ChatRules::set_own_identity("brandon", "999");
        let rules = rules_from(
            "{}",
            r##"{"hide_bots":true,"hidden_users":["@Alice"],
                "per_channel":{"forsen":["carl"],"kick:xqc":["dave"]},
                "ignored_phrases":[{"id":"p","pattern":"buy followers","enabled":true}]}"##,
            "{}",
        );
        assert!(eval_with(&rules, &mut msg("nightbot", "x")).drop);
        assert!(eval_with(&rules, &mut msg("alice", "x")).drop);
        assert!(eval_with(&rules, &mut msg("carl", "x")).drop);
        assert!(!eval_with(&rules, &mut msg("dave", "x")).drop);
        let mut kick = msg("dave", "x");
        kick.provider = "kick".into();
        kick.channel = "xqc".into();
        assert!(eval_with(&rules, &mut kick).drop);
        assert!(eval_with(&rules, &mut msg("eve", "BUY FOLLOWERS now")).drop);
        assert!(!eval_with(&rules, &mut msg("eve", "hello")).drop);
        // Own messages are never dropped.
        let mut own = msg("alice", "buy followers");
        own.user_id = "999".into();
        assert!(!eval_with(&rules, &mut own).drop);
    }

    #[test]
    fn hide_commands_drops_prefix_and_exact_matches_only() {
        let _own = ChatRules::own_identity_test_lock();
        ChatRules::set_own_identity("brandon", "999");
        // No patterns: the default is anything starting with !.
        let rules = rules_from("{}", r##"{"hide_commands":true}"##, "{}");
        assert!(eval_with(&rules, &mut msg("eve", "!drops")).drop);
        assert!(eval_with(&rules, &mut msg("eve", "  !uptime please")).drop);
        assert!(!eval_with(&rules, &mut msg("eve", "hello !drops")).drop);
        // A prefix hides the family; an exact pattern hides one word only.
        let rules = rules_from(
            "{}",
            r##"{"hide_commands":true,"command_filters":[{"value":"?","mode":"prefix"},{"value":"!drops","mode":"exact"}]}"##,
            "{}",
        );
        assert!(eval_with(&rules, &mut msg("eve", "?help")).drop);
        assert!(eval_with(&rules, &mut msg("eve", "!DROPS now")).drop);
        assert!(!eval_with(&rules, &mut msg("eve", "!dropsx")).drop);
        assert!(!eval_with(&rules, &mut msg("eve", "!uptime")).drop);
        // Off: nothing is a command.
        let rules = rules_from("{}", r##"{"hide_commands":false}"##, "{}");
        assert!(!eval_with(&rules, &mut msg("eve", "!drops")).drop);
        // Own messages are never hidden.
        let rules = rules_from("{}", r##"{"hide_commands":true}"##, "{}");
        let mut own = msg("brandon", "!drops");
        own.user_id = "999".into();
        assert!(!eval_with(&rules, &mut own).drop);
    }

    #[test]
    fn built_in_precedence_and_defaults() {
        let _own = ChatRules::own_identity_test_lock();
        ChatRules::set_own_identity("brandon", "999");
        let rules = rules_from(r##"{"built_in":{"raider":{"enabled":true}}}"##, "{}", "{}");
        let mut m = msg("bob", "hi");
        m.tags.insert("first-msg".into(), "1".into());
        eval_with(&rules, &mut m);
        assert_eq!(m.metadata.built_in.as_ref().unwrap().kind, "first_time");
        assert_eq!(m.metadata.built_in.as_ref().unwrap().color, "#a855f7");
        m.tags.insert("msg-id".into(), "raid".into());
        eval_with(&rules, &mut m);
        assert_eq!(m.metadata.built_in.as_ref().unwrap().kind, "raider");
        let mut own = msg("brandon", "hi");
        own.user_id = "999".into();
        eval_with(&rules, &mut own);
        assert!(own.metadata.built_in.is_none(), "self is off by default");
    }

    #[test]
    fn filter_grammar_matches_chatterino_examples() {
        let rules = rules_from(
            "{}",
            "{}",
            r##"{"filters":[
                {"id":"subs","expr":"author.subbed && author.sub_length >= 12","enabled":true},
                {"id":"mods","expr":"author.badges contains \"moderator\"","enabled":true},
                {"id":"long","expr":"message.length > 5 && !flags.reply","enabled":true},
                {"id":"names","expr":"author.name in {\"bob\", \"alice\"}","enabled":true},
                {"id":"re","expr":"message.content match \"(?i)^hel+o\"","enabled":true},
                {"id":"bits","expr":"bits.amount / 100 >= 1 || flags.cheer_message","enabled":true},
                {"id":"chan","expr":"channel.name == \"forsen\" && author.color startswith \"#ff\"","enabled":true}
            ]}"##,
        );
        assert!(rules.errors.is_empty(), "{:?}", rules.errors);
        let mut m = msg("bob", "helllo there");
        eval_with(&rules, &mut m);
        let ids = m.metadata.filter_ids.clone();
        assert!(ids.contains(&"subs".to_string()));
        assert!(!ids.contains(&"mods".to_string()));
        assert!(ids.contains(&"long".to_string()));
        assert!(ids.contains(&"names".to_string()));
        assert!(ids.contains(&"re".to_string()));
        assert!(!ids.contains(&"bits".to_string()));
        assert!(ids.contains(&"chan".to_string()));
    }

    #[test]
    fn a_hidden_channel_is_dropped_by_account_not_by_name() {
        let _own = ChatRules::own_identity_test_lock();
        let _reset = PlatformReset::new();
        let mut rules = rules_from("{}", "{}", "{}");
        rules.hidden_accounts.insert("twitch:42".into());
        rules.hidden_accounts.insert("kick:carl".into());
        // Twitch: the user id, so a rename does not escape it.
        let mut renamed = msg("newname", "hi");
        assert!(eval_with(&rules, &mut renamed).drop);
        let mut other = msg("bob", "hi");
        other.user_id = "43".into();
        assert!(!eval_with(&rules, &mut other).drop);
        // Kick: provider and login, so a Twitch "carl" still talks.
        let mut kick = msg("carl", "hi");
        kick.provider = "kick".into();
        kick.channel = "kick:xqc".into();
        kick.user_id = "9".into();
        assert!(eval_with(&rules, &mut kick).drop);
        let mut twitch_carl = msg("carl", "hi");
        twitch_carl.user_id = "44".into();
        assert!(!eval_with(&rules, &mut twitch_carl).drop);
    }

    /// SN-289: a Twitch-blocked id drops that sender's Twitch rows only; a block
    /// or unblock made in the app applies to the next row.
    #[test]
    fn a_twitch_blocked_sender_is_dropped_on_twitch_only() {
        let _own = ChatRules::own_identity_test_lock();
        let _reset = PlatformReset::new();
        let rules = rules_from("{}", "{}", "{}");
        let blocked = "sn289-77";
        note_twitch_block(blocked, true);
        let mut row = msg("pest", "hi");
        row.user_id = blocked.into();
        assert!(eval_with(&rules, &mut row).drop);
        // The same number on Kick is someone else.
        let mut kick = msg("pest", "hi");
        kick.provider = "kick".into();
        kick.channel = "kick:xqc".into();
        kick.user_id = blocked.into();
        assert!(!eval_with(&rules, &mut kick).drop);
        note_twitch_block(blocked, false);
        let mut after = msg("pest", "hi");
        after.user_id = blocked.into();
        assert!(!eval_with(&rules, &mut after).drop);
    }

    #[test]
    fn filter_validation_reports_errors_and_unsupported_vars() {
        assert!(ChatRules::validate_filter("author.name ==").is_err());
        assert!(ChatRules::validate_filter("author.nmae == \"x\"").is_err());
        assert!(ChatRules::validate_filter("(flags.reply").is_err());
        let warn = ChatRules::validate_filter("flags.automod || channel.live").unwrap();
        assert_eq!(warn, vec!["channel.live".to_string(), "flags.automod".to_string()]);
        assert!(ChatRules::validate_filter("message.content match \"(\"").is_err());
    }

    #[test]
    fn a_save_names_only_the_users_it_newly_hides() {
        let compile = |json: &str| {
            let cf: ChatFilterSettings = serde_json::from_str(json).expect("filters parse");
            CompiledRules::compile(&Default::default(), &cf, &Default::default())
        };
        let before = compile(r#"{"hidden_users":["alice"],"per_channel":{"twitch:forsen":["carl"]}}"#);
        let after = compile(
            r#"{"hidden_users":["alice","bob"],"per_channel":{"twitch:forsen":["carl","potatbotat"],"kick:xqc":["dave"]}}"#,
        );
        let frames: Vec<serde_json::Value> = newly_hidden_frames(&before, &after)
            .iter()
            .map(|f| serde_json::from_str(f).expect("frame is json"))
            .collect();
        assert_eq!(frames.len(), 3);
        assert_eq!(frames[0]["channel_key"], serde_json::Value::Null);
        assert_eq!(frames[0]["logins"], serde_json::json!(["bob"]));
        assert_eq!(frames[1]["channel_key"], "kick:xqc");
        assert_eq!(frames[1]["logins"], serde_json::json!(["dave"]));
        assert_eq!(frames[2]["channel_key"], "twitch:forsen");
        assert_eq!(frames[2]["logins"], serde_json::json!(["potatbotat"]));
        // Unhiding, or saving the same lists again, names nobody.
        assert!(newly_hidden_frames(&after, &before).is_empty());
        assert!(newly_hidden_frames(&after, &after).is_empty());
    }

    #[test]
    fn channel_filter_key_normalizes_bare_and_composite() {
        assert_eq!(channel_filter_key("twitch", "#Forsen"), "twitch:forsen");
        assert_eq!(channel_filter_key("", "Forsen"), "twitch:forsen");
        assert_eq!(channel_filter_key("kick", "XQC"), "kick:xqc");
        assert_eq!(channel_filter_key("twitch", "kick:XQC"), "kick:xqc");
    }

    #[test]
    fn mention_boundary_rules() {
        assert!(mentions_login("gg @Brandon", "brandon"));
        assert!(mentions_login("@brandon, hi", "brandon"));
        assert!(!mentions_login("@brandonfan hi", "brandon"));
        assert!(mentions_login("@brandonfan and @brandon", "brandon"));
        assert!(!mentions_login("brandon", "brandon"));
    }

    fn mark_of(m: &ChatMessage) -> Option<(String, Option<String>)> {
        m.metadata
            .scrollbar_mark
            .as_ref()
            .map(|k| (k.kind.clone(), k.color.clone()))
    }

    fn with_tags(mut m: ChatMessage, tags: &[(&str, &str)]) -> ChatMessage {
        for (k, v) in tags {
            m.tags.insert((*k).into(), (*v).into());
        }
        m
    }

    #[test]
    fn scrollbar_marks_classify_mentions_highlights_and_events() {
        let _own = ChatRules::own_identity_test_lock();
        ChatRules::set_own_identity("brandon", "999");
        let mut rules = rules_from(
            r##"{"phrases":[{"id":"p","pattern":"clutch","enabled":true,"color":"#00ff88"}],
                 "built_in":{"first_time_chatter":{"color":"#123456"}}}"##,
            "{}",
            "{}",
        );
        rules.mention_color = "#ff4444".into();
        rules.reply_color = "#ff6b6b".into();

        // A ping wears the mention colour, and beats the phrase it also matches.
        let mut m = msg("bob", "clutch @brandon");
        eval_with(&rules, &mut m);
        assert_eq!(mark_of(&m), Some(("mention".into(), Some("#ff4444".into()))));

        // A reply to one of yours.
        let mut m = with_tags(msg("bob", "agreed"), &[]);
        m.metadata.reply_info = Some(crate::models::chat_layout::ReplyInfo {
            parent_user_id: "999".into(),
            ..Default::default()
        });
        eval_with(&rules, &mut m);
        assert_eq!(mark_of(&m), Some(("reply".into(), Some("#ff6b6b".into()))));

        // A highlight phrase carries its rule's colour.
        let mut m = msg("bob", "what a clutch");
        eval_with(&rules, &mut m);
        assert_eq!(mark_of(&m), Some(("highlight".into(), Some("#00ff88".into()))));

        // A plain line has no tick.
        let mut m = msg("bob", "hello");
        eval_with(&rules, &mut m);
        assert_eq!(mark_of(&m), None);
    }

    #[test]
    fn scrollbar_marks_classify_subs_announcements_and_redeems() {
        let rules = rules_from("{}", "{}", "{}");

        let mut m = with_tags(msg("bob", "6 months!"), &[("msg-id", "resub")]);
        m.metadata.msg_type = Some("resub".into());
        eval_with(&rules, &mut m);
        assert_eq!(mark_of(&m), Some(("sub".into(), None)));

        let mut m = with_tags(msg("bob", ""), &[("msg-id", "subgift")]);
        m.metadata.msg_type = Some("subgift".into());
        eval_with(&rules, &mut m);
        assert_eq!(mark_of(&m), Some(("sub".into(), None)));

        // Announcement colours: a named one is fixed, PRIMARY is the theme's.
        let mut m = with_tags(
            msg("mod", "drops are live"),
            &[("msg-id", "announcement"), ("msg-param-color", "GREEN")],
        );
        m.metadata.msg_type = Some("announcement".into());
        eval_with(&rules, &mut m);
        assert_eq!(mark_of(&m), Some(("announcement".into(), Some("#22c55e".into()))));

        let mut m = with_tags(msg("mod", "hi all"), &[("msg-id", "announcement")]);
        m.metadata.msg_type = Some("announcement".into());
        eval_with(&rules, &mut m);
        assert_eq!(mark_of(&m), Some(("announcement".into(), None)));

        // Relayed through shared chat.
        let mut m = with_tags(
            msg("mod", "hello partner chat"),
            &[("source-msg-id", "announcement"), ("msg-param-color", "purple")],
        );
        eval_with(&rules, &mut m);
        assert_eq!(mark_of(&m), Some(("announcement".into(), Some("#a855f7".into()))));

        let mut m = with_tags(msg("bob", "play this"), &[("custom-reward-id", "r1")]);
        eval_with(&rules, &mut m);
        assert_eq!(mark_of(&m), Some(("redeem".into(), None)));

        let mut m = with_tags(msg("bob", "LOOK"), &[("msg-id", "highlighted-message")]);
        eval_with(&rules, &mut m);
        assert_eq!(mark_of(&m), Some(("redeem".into(), None)));

        // Raid tint is off by default: the tick takes the theme colour.
        let mut m = with_tags(msg("raider", ""), &[("msg-id", "raid")]);
        m.metadata.msg_type = Some("raid".into());
        eval_with(&rules, &mut m);
        assert_eq!(mark_of(&m), Some(("raid".into(), None)));

        // First-message tint is on by default: the tick wears its colour.
        let mut m = with_tags(msg("newbie", "hi"), &[("first-msg", "1")]);
        eval_with(&rules, &mut m);
        assert_eq!(mark_of(&m), Some(("first_time".into(), Some("#a855f7".into()))));

        // With the tints flipped, so are the tick colours.
        let flipped = rules_from(
            r##"{"built_in":{"raider":{"enabled":true,"color":"#ff8800"},"first_time_chatter":{"enabled":false}}}"##,
            "{}",
            "{}",
        );
        let mut m = with_tags(msg("raider", ""), &[("msg-id", "raid")]);
        m.metadata.msg_type = Some("raid".into());
        eval_with(&flipped, &mut m);
        assert_eq!(mark_of(&m), Some(("raid".into(), Some("#ff8800".into()))));
        let mut m = with_tags(msg("newbie", "hi"), &[("first-msg", "1")]);
        eval_with(&flipped, &mut m);
        assert_eq!(mark_of(&m), Some(("first_time".into(), None)));
    }

    #[test]
    fn scrollbar_mark_skips_dropped_rows_and_empty_colours() {
        let rules = rules_from("{}", r#"{"hidden_users":["spammer"]}"#, "{}");
        let mut m = with_tags(msg("spammer", "x"), &[("msg-id", "resub")]);
        m.metadata.msg_type = Some("resub".into());
        let v = eval_with(&rules, &mut m);
        assert!(v.drop);
        assert!(m.metadata.scrollbar_mark.is_none());

        // No mention colour configured: the tick falls back to the theme.
        let _own = ChatRules::own_identity_test_lock();
        ChatRules::set_own_identity("brandon", "999");
        let mut m = msg("bob", "@brandon hi");
        eval_with(&rules, &mut m);
        assert_eq!(mark_of(&m), Some(("mention".into(), None)));

        // The stamp rides the wire only when present.
        let plain = serde_json::to_value(&msg("bob", "x").metadata).unwrap();
        assert!(plain.get("scrollbar_mark").is_none());
    }

    #[test]
    fn local_view_ids_follow_badges_and_text() {
        let sub = msg("bob", "hello");
        let ids = local_view_ids(&MessageFacts::from_message(&sub));
        assert_eq!(ids, vec![LOCAL_SUB_FILTER.to_string(), LOCAL_ASCII_FILTER.to_string()]);

        let mut plain = msg("eve", "héllo");
        plain.badges.clear();
        plain.tags.clear();
        assert!(local_view_ids(&MessageFacts::from_message(&plain)).is_empty());

        let mut moderator = msg("mod", "hi");
        moderator.badges[0].name = "moderator".into();
        moderator.tags.clear();
        let ids = local_view_ids(&MessageFacts::from_message(&moderator));
        assert!(ids.contains(&LOCAL_MOD_FILTER.to_string()));
        assert!(ids.contains(&LOCAL_SUB_FILTER.to_string()));
    }

    fn kick_reply(sender_id: &str, parent_id: &str, parent_login: &str) -> ChatMessage {
        let mut m = msg("bob", "agreed");
        m.provider = "kick".into();
        m.user_id = sender_id.into();
        m.metadata.reply_info = Some(crate::models::chat_layout::ReplyInfo {
            parent_user_id: parent_id.into(),
            parent_user_login: parent_login.into(),
            ..Default::default()
        });
        m
    }

    fn on(provider: &str, login: &str, user_id: &str, text: &str) -> ChatMessage {
        let mut m = msg(login, text);
        m.provider = provider.into();
        m.user_id = user_id.into();
        m
    }

    #[test]
    fn a_kick_reply_to_your_kick_account_is_a_reply() {
        let _own = ChatRules::own_identity_test_lock();
        let _reset = PlatformReset::new();
        ChatRules::set_own_identity("brandon", "999");
        ChatRules::set_platform_identity("kick", "5550001", "SnKickTester", "SnKickTester");
        let rules = rules_from("{}", "{}", "{}");
        let mut m = kick_reply("7", "5550001", "snkicktester");
        let v = eval_with(&rules, &mut m);
        assert!(v.reply_to_me && m.metadata.is_reply_to_me);
        // The Twitch id on a Kick row is still not us.
        let mut m = kick_reply("7", "999", "someone");
        eval_with(&rules, &mut m);
        assert!(!m.metadata.is_reply_to_me);
        // A frame without the parent id falls back to the parent login.
        let mut m = kick_reply("7", "", "snkicktester");
        eval_with(&rules, &mut m);
        assert!(m.metadata.is_reply_to_me);
    }

    #[test]
    fn a_kick_reply_counts_without_a_twitch_sign_in() {
        let _own = ChatRules::own_identity_test_lock();
        let _reset = PlatformReset::new();
        if let Ok(mut g) = own_cell().write() {
            *g = None;
        }
        ChatRules::set_platform_identity("kick", "5550001", "snkicktester", "SnKickTester");
        let rules = rules_from("{}", "{}", "{}");
        let mut m = kick_reply("7", "5550001", "snkicktester");
        eval_with(&rules, &mut m);
        assert!(m.metadata.is_reply_to_me);
        let mut m = on("kick", "bob", "7", "hey @SnKickTester");
        eval_with(&rules, &mut m);
        assert!(m.metadata.is_mentioned);
    }

    #[test]
    fn a_kick_identity_without_an_id_still_knows_replies_and_own_rows() {
        let _own = ChatRules::own_identity_test_lock();
        let _reset = PlatformReset::new();
        ChatRules::set_own_identity("brandon", "999");
        ChatRules::set_platform_identity("kick", "", "snkicktester", "");
        let rules = rules_from("{}", "{}", "{}");
        // Our id is unknown, the frame's parent id is not: the login decides.
        let mut m = kick_reply("7", "5550001", "snkicktester");
        eval_with(&rules, &mut m);
        assert!(m.metadata.is_reply_to_me);
        // Our own row, found by name, is never a mention of ourselves.
        let mut m = on("kick", "snkicktester", "5550001", "@snkicktester test");
        eval_with(&rules, &mut m);
        assert!(!m.metadata.is_mentioned);
    }

    #[test]
    fn a_kick_identity_without_a_name_falls_back_to_the_twitch_names() {
        let _own = ChatRules::own_identity_test_lock();
        let _reset = PlatformReset::new();
        ChatRules::set_own_identity("brandon", "999");
        ChatRules::set_platform_identity("kick", "5550001", "", "");
        let rules = rules_from("{}", "{}", "{}");
        let mut m = on("kick", "bob", "7", "@brandon hi");
        eval_with(&rules, &mut m);
        assert!(m.metadata.is_mentioned);
    }

    #[test]
    fn a_lost_name_keeps_the_known_one_for_the_same_account() {
        let _own = ChatRules::own_identity_test_lock();
        let _reset = PlatformReset::new();
        ChatRules::set_platform_identity("kick", "5550001", "snkicktester", "SnKickTester");
        ChatRules::set_platform_identity("kick", "5550001", "", "");
        assert_eq!(
            ChatRules::platform_owners(),
            vec!["kick-5550001".to_string(), "kick-name-snkicktester".to_string()]
        );
    }

    #[test]
    fn your_platform_name_replaces_the_twitch_name_there() {
        let _own = ChatRules::own_identity_test_lock();
        let _reset = PlatformReset::new();
        ChatRules::set_own_identity("brandon", "999");
        ChatRules::set_platform_identity("kick", "5550001", "snkicktester", "snkicktester");
        let rules = rules_from("{}", "{}", "{}");
        let mut m = on("kick", "bob", "7", "@snkicktester hi");
        eval_with(&rules, &mut m);
        assert!(m.metadata.is_mentioned);
        let mut m = on("kick", "bob", "7", "@brandon hi");
        eval_with(&rules, &mut m);
        assert!(!m.metadata.is_mentioned);
        // YouTube has no identity: the Twitch name still counts there.
        let mut m = on("youtube", "bob", "UCbob", "@brandon hi");
        eval_with(&rules, &mut m);
        assert!(m.metadata.is_mentioned);
    }

    #[test]
    fn a_youtube_handle_mention_and_own_rows() {
        let _own = ChatRules::own_identity_test_lock();
        let _reset = PlatformReset::new();
        ChatRules::set_own_identity("brandon", "999");
        ChatRules::set_platform_identity("youtube", "UCsntester", "@sntester", "");
        let rules = rules_from("{}", "{}", "{}");
        let mut m = on("youtube", "@alice", "UCalice", "@sntester gg");
        eval_with(&rules, &mut m);
        assert!(m.metadata.is_mentioned);
        // Your own YouTube row is yours: never a mention of yourself.
        let mut m = on("youtube", "@sntester", "UCsntester", "@sntester test");
        eval_with(&rules, &mut m);
        assert!(!m.metadata.is_mentioned);
    }

    #[test]
    fn a_tiktok_own_row_is_never_a_mention() {
        let _own = ChatRules::own_identity_test_lock();
        let _reset = PlatformReset::new();
        ChatRules::set_platform_identity("tiktok", "70010001", "sntiktoker", "");
        let rules = rules_from("{}", "{}", "{}");
        let mut m = on("tiktok", "sntiktoker", "70010001", "@sntiktoker hi");
        eval_with(&rules, &mut m);
        assert!(!m.metadata.is_mentioned);
        let mut m = on("tiktok", "carl", "8", "@sntiktoker hi");
        eval_with(&rules, &mut m);
        assert!(m.metadata.is_mentioned);
    }

    #[test]
    fn platform_owners_list_kick_then_youtube_with_name_aliases() {
        let _own = ChatRules::own_identity_test_lock();
        let _reset = PlatformReset::new();
        assert!(ChatRules::platform_owners().is_empty());
        ChatRules::set_platform_identity("youtube", "UCsntester", "sntester", "");
        assert_eq!(
            ChatRules::platform_owners(),
            vec!["youtube-UCsntester".to_string(), "youtube-name-sntester".to_string()]
        );
        ChatRules::set_platform_identity("kick", "5550001", "snkicktester", "");
        assert_eq!(ChatRules::platform_owners()[0], "kick-5550001");
        // A name that would not survive as a file name gets no alias.
        ChatRules::set_platform_identity("kick", "5550001", "브랜든", "");
        assert_eq!(ChatRules::platform_owners()[0], "kick-5550001");
        assert!(!ChatRules::platform_owners().iter().any(|k| k.starts_with("kick-name-")));
        ChatRules::set_platform_identity("kick", "", "", "");
        assert_eq!(ChatRules::platform_owners()[0], "youtube-UCsntester");
    }

    #[test]
    fn own_rows_are_stamped_on_every_platform() {
        let _own = ChatRules::own_identity_test_lock();
        let _reset = PlatformReset::new();
        ChatRules::set_own_identity("brandon", "999");
        ChatRules::set_platform_identity("kick", "5550001", "snkicktester", "");
        let rules = rules_from("{}", "{}", "{}");
        let mut twitch = msg("brandon", "hi");
        twitch.user_id = "999".into();
        eval_with(&rules, &mut twitch);
        assert!(twitch.metadata.is_own);
        let mut kick = msg("snkicktester", "hi");
        kick.provider = "kick".into();
        kick.user_id = "5550001".into();
        eval_with(&rules, &mut kick);
        assert!(kick.metadata.is_own);
        // Our Twitch id on a Kick row is someone else.
        let mut other = msg("bob", "hi");
        other.provider = "kick".into();
        other.user_id = "999".into();
        eval_with(&rules, &mut other);
        assert!(!other.metadata.is_own);
        // Omitted from the wire when false.
        let json = serde_json::to_value(&other.metadata).unwrap();
        assert!(json.get("is_own").is_none());
    }

    #[test]
    fn a_youtube_account_without_a_handle_names_nobody() {
        let _own = ChatRules::own_identity_test_lock();
        let _reset = PlatformReset::new();
        ChatRules::set_own_identity("brandon", "999");
        ChatRules::set_platform_identity("youtube", "UCsntester", "", "");
        let rules = rules_from("{}", "{}", "{}");
        let mut m = on("youtube", "@bob", "UCbob", "i love gaming");
        eval_with(&rules, &mut m);
        assert!(!m.metadata.is_mentioned);
        // Twitch names still count there, and our own row is still ours.
        let mut m = on("youtube", "@bob", "UCbob", "@brandon hi");
        eval_with(&rules, &mut m);
        assert!(m.metadata.is_mentioned);
        let mut m = on("youtube", "@me", "UCsntester", "@brandon test");
        eval_with(&rules, &mut m);
        assert!(!m.metadata.is_mentioned && m.metadata.is_own);
    }

    static AUTO_LOCK: std::sync::Mutex<()> = std::sync::Mutex::new(());

    fn auto(rule_id: &str, color: &str, channels: &[&str], pattern: &str) -> AutoHighlight {
        use crate::models::automations::{MatchMode, TextMatch};
        AutoHighlight {
            rule_id: rule_id.into(),
            color: color.into(),
            channels: channels.iter().map(|c| c.to_string()).collect(),
            roles: vec![],
            skip_users: vec![],
            only_users: vec![],
            shared_chat: false,
            test: crate::services::account_automations::compile::TextTest::build(&TextMatch {
                mode: MatchMode::Contains,
                pattern: pattern.into(),
                case_sensitive: false,
            })
            .unwrap(),
        }
    }

    fn swap_rules(hl: &str) {
        // What `refresh` does with a changed hash: it replaces `CompiledRules` and nothing else.
        *rules_cell().write().unwrap() = Arc::new(rules_from(hl, "{}", "{}"));
    }

    #[test]
    fn an_automation_highlight_survives_a_refresh_in_both_write_orders() {
        let _lock = AUTO_LOCK.lock().unwrap_or_else(|p| p.into_inner());
        set_automation_highlights(vec![]);
        // Highlights written first, then the rules swap.
        set_automation_highlights(vec![auto("h", "#ff8800", &[], "gg")]);
        swap_rules(r##"{"phrases":[{"id":"x","pattern":"zzz","enabled":true,"color":"#000000"}]}"##);
        let mut m = msg("bob", "gg wp");
        eval_with(&ChatRules::snapshot(), &mut m);
        assert_eq!(m.metadata.highlight.as_ref().map(|h| h.kind.as_str()), Some("automation"));
        // The rules swap first, then the highlights are written.
        set_automation_highlights(vec![]);
        swap_rules("{}");
        set_automation_highlights(vec![auto("h", "#ff8800", &[], "gg")]);
        let mut m = msg("bob", "gg wp");
        eval_with(&ChatRules::snapshot(), &mut m);
        assert_eq!(m.metadata.highlight.as_ref().map(|h| h.rule_id.as_str()), Some("h"));
        set_automation_highlights(vec![]);
        swap_rules("{}");
    }

    #[test]
    fn the_stamp_is_automation_with_no_ping_no_sound_and_no_hold() {
        let _lock = AUTO_LOCK.lock().unwrap_or_else(|p| p.into_inner());
        set_automation_highlights(vec![auto("h", "#ff8800", &[], "gg")]);
        let rules = rules_from("{}", "{}", "{}");
        let mut m = msg("bob", "GG well played");
        let verdict = eval_with(&rules, &mut m);
        let stamp = m.metadata.highlight.clone().unwrap();
        assert_eq!((stamp.kind.as_str(), stamp.color.as_str(), stamp.hold, stamp.cooldown_ms), ("automation", "#ff8800", false, 0));
        assert!(stamp.sound_id.is_none());
        assert!(!verdict.phrase_hit, "the Inbox files phrase hits; an automation highlight is not one");
        assert!(!verdict.mentioned);
        set_automation_highlights(vec![]);
    }

    #[test]
    fn nothing_is_stamped_when_the_list_is_empty_which_is_what_off_publishes() {
        let _lock = AUTO_LOCK.lock().unwrap_or_else(|p| p.into_inner());
        set_automation_highlights(vec![]);
        let mut m = msg("bob", "gg");
        eval_with(&rules_from("{}", "{}", "{}"), &mut m);
        assert!(m.metadata.highlight.is_none());
    }

    #[test]
    fn it_comes_after_the_other_highlights_and_never_over_a_mention() {
        let _lock = AUTO_LOCK.lock().unwrap_or_else(|p| p.into_inner());
        let _own = ChatRules::own_identity_test_lock();
        set_automation_highlights(vec![auto("h", "#ff8800", &[], "gg")]);
        let rules = rules_from(r##"{"phrases":[{"id":"p","pattern":"gg","enabled":true,"color":"#00ff88"}]}"##, "{}", "{}");
        let mut m = msg("bob", "gg");
        eval_with(&rules, &mut m);
        assert_eq!(m.metadata.highlight.as_ref().map(|h| h.kind.as_str()), Some("phrase"), "the user's own highlights come first");
        ChatRules::set_own_identity("brandon", "999");
        let plain = rules_from("{}", "{}", "{}");
        let mut ping = msg("bob", "gg @brandon");
        eval_with(&plain, &mut ping);
        assert!(ping.metadata.highlight.is_none(), "a mention suppresses it like every highlight");
        let mut mine = msg("brandon", "gg");
        mine.user_id = "999".into();
        eval_with(&plain, &mut mine);
        assert!(mine.metadata.highlight.is_none(), "never your own message");
        set_automation_highlights(vec![]);
    }

    #[test]
    fn the_conditions_one_message_can_answer_are_judged() {
        use crate::models::automations::SenderRole;
        let _lock = AUTO_LOCK.lock().unwrap_or_else(|p| p.into_inner());
        let rules = rules_from("{}", "{}", "{}");
        let stamped = |list: Vec<AutoHighlight>, m: &mut ChatMessage| {
            set_automation_highlights(list);
            eval_with(&rules, m);
            m.metadata.highlight.is_some()
        };
        // The message is in #Forsen, from a subscriber named bob.
        assert!(stamped(vec![auto("h", "#fff", &["twitch:forsen"], "gg")], &mut msg("bob", "gg")), "its channel");
        assert!(!stamped(vec![auto("h", "#fff", &["twitch:other"], "gg")], &mut msg("bob", "gg")), "another channel");
        let mut mods = auto("h", "#fff", &[], "gg");
        mods.roles = vec![SenderRole::Moderator];
        assert!(!stamped(vec![mods], &mut msg("bob", "gg")), "a role the sender does not have");
        let mut subs = auto("h", "#fff", &[], "gg");
        subs.roles = vec![SenderRole::Subscriber];
        assert!(stamped(vec![subs], &mut msg("bob", "gg")));
        let mut skip = auto("h", "#fff", &[], "gg");
        skip.skip_users = vec!["bob".into()];
        assert!(!stamped(vec![skip], &mut msg("bob", "gg")));
        let mut only = auto("h", "#fff", &[], "gg");
        only.only_users = vec!["alice".into()];
        assert!(!stamped(vec![only], &mut msg("bob", "gg")));
        assert!(!stamped(vec![auto("h", "#fff", &[], "gg")], &mut msg("bob", "hello")), "the text");
        // A Shared Chat copy only when the rule asks for them.
        let mut partner = msg("bob", "gg");
        partner.metadata.is_from_shared_chat = true;
        assert!(!stamped(vec![auto("h", "#fff", &[], "gg")], &mut partner));
        let mut partner = msg("bob", "gg");
        partner.metadata.is_from_shared_chat = true;
        let mut shared = auto("h", "#fff", &[], "gg");
        shared.shared_chat = true;
        assert!(stamped(vec![shared], &mut partner));
        set_automation_highlights(vec![]);
    }

    #[test]
    fn mention_preserves_highlight_sound_and_own_message_never_pings() {
        let _id_lock = ChatRules::own_identity_test_lock();
        ChatRules::set_own_identity("zoox_", "999");
        let rules = rules_from(
            r##"{"phrases":[{"id":"p1","pattern":"zoox_","enabled":true,"color":"#ff0000","sound_id":"boop"}]}"##,
            "{}",
            "{}",
        );
        // Another chatter mentioning @ZoOx_ suppresses visual highlight but keeps highlight_sound for fallback.
        let mut from_other = msg("br_winters", "@ZoOx_ did pings fix for you");
        from_other.user_id = "123".into();
        let v_other = eval_with(&rules, &mut from_other);
        assert!(v_other.mentioned);
        assert!(!v_other.matched_highlight);
        assert_eq!(v_other.highlight_sound.as_ref().map(|h| h.sound_id.as_str()), Some("boop"));

        // Own message typing @zoOx_ never triggers highlight_sound.
        let mut from_self = msg("zoox_", "@zoOx_");
        from_self.user_id = "999".into();
        let v_self = eval_with(&rules, &mut from_self);
        assert!(!v_self.mentioned);
        assert!(v_self.highlight_sound.is_none());
        ChatRules::set_own_identity("", "");
    }

    #[test]
    fn highlight_sound_carries_volume_for_phrase_user_and_badge_rules() {
        let rules = rules_from(
            r##"{
                "phrases":[{"id":"p1","pattern":"alpha","enabled":true,"color":"#111","sound_id":"boop","sound_volume":65}],
                "users":[{"id":"u1","username":"alice","enabled":true,"color":"#222","sound_id":"tick","sound_volume":150}],
                "badges":[{"id":"b1","badge_key":"subscriber/*","enabled":true,"color":"#333","sound_id":"gentle","sound_volume":0}]
            }"##,
            "{}",
            "{}",
        );

        let mut phrase_msg = msg("carol", "alpha here");
        phrase_msg.badges.clear();
        let vp = eval_with(&rules, &mut phrase_msg);
        assert_eq!(vp.highlight_sound.as_ref().and_then(|h| h.sound_volume), Some(65));

        let mut user_msg = msg("alice", "plain text");
        user_msg.badges.clear();
        let vu = eval_with(&rules, &mut user_msg);
        assert_eq!(vu.highlight_sound.as_ref().and_then(|h| h.sound_volume), Some(150));

        let mut badge_msg = msg("carol", "plain text");
        let vb = eval_with(&rules, &mut badge_msg);
        assert_eq!(vb.highlight_sound.as_ref().and_then(|h| h.sound_volume), Some(0));
    }

    #[test]
    fn lenient_sound_volume_deserialization_keeps_all_rules_intact() {
        let rules = rules_from(
            r##"{
                "phrases":[
                    {"id":"p_float","pattern":"f75","enabled":true,"color":"#111","sound_id":"boop","sound_volume":75.5},
                    {"id":"p_whole","pattern":"f100","enabled":true,"color":"#111","sound_id":"boop","sound_volume":100.0},
                    {"id":"p_neg","pattern":"fneg","enabled":true,"color":"#111","sound_id":"boop","sound_volume":-10},
                    {"id":"p_over","pattern":"fover","enabled":true,"color":"#111","sound_id":"boop","sound_volume":250},
                    {"id":"p_str","pattern":"fstr","enabled":true,"color":"#111","sound_id":"boop","sound_volume":"100"},
                    {"id":"p_null","pattern":"fnull","enabled":true,"color":"#111","sound_id":"boop","sound_volume":null}
                ],
                "users":[
                    {"id":"u_bad","username":"badvol","enabled":true,"color":"#222","sound_id":"tick","sound_volume":true},
                    {"id":"u_good","username":"goodvol","enabled":true,"color":"#222","sound_id":"tick","sound_volume":120}
                ],
                "badges":[
                    {"id":"b_bad","badge_key":"moderator/1","enabled":true,"color":"#333","sound_id":"gentle","sound_volume":{}},
                    {"id":"b_good","badge_key":"subscriber/*","enabled":true,"color":"#333","sound_id":"gentle","sound_volume":85.4}
                ]
            }"##,
            "{}",
            "{}",
        );

        let check_phrase = |text: &str, expected: Option<u32>| {
            let mut m = msg("carol", text);
            m.badges.clear();
            let v = eval_with(&rules, &mut m);
            let hs = v.highlight_sound.expect("phrase sound should still compile");
            assert_eq!(hs.sound_volume, expected, "phrase text={text}");
        };
        check_phrase("f75", Some(76));
        check_phrase("f100", Some(100));
        check_phrase("fneg", Some(0));
        check_phrase("fover", Some(200));
        check_phrase("fstr", None);
        check_phrase("fnull", None);

        let mut u_bad = msg("badvol", "hi");
        u_bad.badges.clear();
        assert_eq!(eval_with(&rules, &mut u_bad).highlight_sound.unwrap().sound_volume, None);

        let mut u_good = msg("goodvol", "hi");
        u_good.badges.clear();
        assert_eq!(eval_with(&rules, &mut u_good).highlight_sound.unwrap().sound_volume, Some(120));

        let mut b_good = msg("carol", "hi");
        assert_eq!(eval_with(&rules, &mut b_good).highlight_sound.unwrap().sound_volume, Some(85));
    }

    #[test]
    fn stamps_local_bot_and_cmd_non_destructively_and_exempts_own_and_system() {
        let _id_lock = ChatRules::own_identity_test_lock();
        ChatRules::set_own_identity("nightbot", "own-1");

        let rules = rules_from("{}", r#"{"hide_bots":false,"hide_commands":false}"#, "{}");

        let mut known_bot = msg("nightbot", "hello chat");
        known_bot.user_id = "other-1".into();
        let v_bot = eval_with(&rules, &mut known_bot);
        assert!(!v_bot.drop);
        assert!(known_bot.metadata.filter_ids.contains(&LOCAL_BOT_FILTER.to_string()));
        assert!(!known_bot.metadata.filter_ids.contains(&LOCAL_CMD_FILTER.to_string()));

        let mut badged_bot = msg("customhelper", "hello chat");
        badged_bot.user_id = "other-2".into();
        badged_bot.badges = vec![crate::models::chat_layout::Badge {
            name: "bot-badge".into(),
            version: "1".into(),
            image_url_1x: None,
            image_url_2x: None,
            image_url_4x: None,
            title: None,
            description: None,
        }];
        eval_with(&rules, &mut badged_bot);
        assert!(badged_bot.metadata.filter_ids.contains(&LOCAL_BOT_FILTER.to_string()));

        let mut cmd_msg = msg("alice", "!drops");
        cmd_msg.user_id = "other-3".into();
        eval_with(&rules, &mut cmd_msg);
        assert!(cmd_msg.metadata.filter_ids.contains(&LOCAL_CMD_FILTER.to_string()));
        assert!(!cmd_msg.metadata.filter_ids.contains(&LOCAL_BOT_FILTER.to_string()));

        let default_rules = CompiledRules::default();
        let mut default_cmd = msg("alice", "!uptime");
        default_cmd.user_id = "other-4".into();
        eval_with(&default_rules, &mut default_cmd);
        assert!(default_cmd.metadata.filter_ids.contains(&LOCAL_CMD_FILTER.to_string()));

        let custom_rules = rules_from(
            "{}",
            r#"{"hide_commands":false,"command_filters":[{"value":"?help","mode":"exact"}]}"#,
            "{}",
        );
        let mut custom_hit = msg("alice", "?help now");
        custom_hit.user_id = "other-5".into();
        eval_with(&custom_rules, &mut custom_hit);
        assert!(custom_hit.metadata.filter_ids.contains(&LOCAL_CMD_FILTER.to_string()));
        let mut custom_miss = msg("alice", "!drops");
        custom_miss.user_id = "other-6".into();
        eval_with(&custom_rules, &mut custom_miss);
        assert!(!custom_miss.metadata.filter_ids.contains(&LOCAL_CMD_FILTER.to_string()));

        let mut own_msg = msg("nightbot", "!drops");
        own_msg.user_id = "own-1".into();
        eval_with(&rules, &mut own_msg);
        assert!(!own_msg.metadata.filter_ids.contains(&LOCAL_BOT_FILTER.to_string()));
        assert!(!own_msg.metadata.filter_ids.contains(&LOCAL_CMD_FILTER.to_string()));

        let mut sys_msg = msg("nightbot", "");
        sys_msg.user_id = "other-7".into();
        sys_msg.metadata.msg_type = Some("resub".into());
        sys_msg.metadata.system_message = Some("nightbot subscribed".into());
        eval_with(&rules, &mut sys_msg);
        assert!(!sys_msg.metadata.filter_ids.contains(&LOCAL_BOT_FILTER.to_string()));
        assert!(!sys_msg.metadata.filter_ids.contains(&LOCAL_CMD_FILTER.to_string()));

        let mut tw_sys_msg = msg("nightbot", "!notice");
        tw_sys_msg.user_id = "tw-system".into();
        eval_with(&rules, &mut tw_sys_msg);
        assert!(!tw_sys_msg.metadata.filter_ids.contains(&LOCAL_BOT_FILTER.to_string()));
        assert!(!tw_sys_msg.metadata.filter_ids.contains(&LOCAL_CMD_FILTER.to_string()));

        let global_bot_rules = rules_from("{}", r#"{"hide_bots":true}"#, "{}");
        let mut badged_drop = msg("customhelper", "hi");
        badged_drop.user_id = "other-8".into();
        badged_drop.badges = vec![crate::models::chat_layout::Badge {
            name: "chat-bot".into(),
            version: "1".into(),
            image_url_1x: None,
            image_url_2x: None,
            image_url_4x: None,
            title: None,
            description: None,
        }];
        assert!(eval_with(&global_bot_rules, &mut badged_drop).drop);

        ChatRules::set_own_identity("", "");
    }

    #[test]
    fn streamnook_tier_highlights_stamps_ethereal_and_mythic_only_with_strict_guards() {
        let _own = ChatRules::own_identity_test_lock();
        let _reg = crate::services::cosmetics_registry::TEST_LOCK
            .lock()
            .unwrap_or_else(|e| e.into_inner());
        ChatRules::set_own_identity("viewer", "500");
        crate::services::cosmetics_registry::set_for_test(
            &[("101", 1), ("102", 10), ("103", 11), ("500", 2)],
            vec![],
            &[],
            &[],
            vec![],
        );

        let rules_off = rules_from("{}", "{}", "{}");
        let mut m_off = msg("eth", "hello");
        m_off.user_id = "101".into();
        let v_off = eval_with(&rules_off, &mut m_off);
        assert!(m_off.metadata.streamnook_tier.is_none());
        assert!(!v_off.matched_highlight);

        let rules_on = rules_from(r#"{"streamnook_tier_highlights":true}"#, "{}", "{}");

        let mut m1 = msg("eth", "hello");
        m1.user_id = "101".into();
        let v1 = eval_with(&rules_on, &mut m1);
        assert_eq!(
            m1.metadata.streamnook_tier,
            Some(StreamnookTierStamp { tier: "ethereal".into(), color: "#A78BFA".into() })
        );
        assert!(!v1.matched_highlight);
        assert!(v1.highlight_sound.is_none());

        let mut m10 = msg("myth", "hello");
        m10.user_id = "102".into();
        let v10 = eval_with(&rules_on, &mut m10);
        assert_eq!(
            m10.metadata.streamnook_tier,
            Some(StreamnookTierStamp { tier: "mythic".into(), color: "#FBBF24".into() })
        );
        assert!(!v10.matched_highlight);

        let mut m11 = msg("asc", "hello");
        m11.user_id = "103".into();
        eval_with(&rules_on, &mut m11);
        assert!(m11.metadata.streamnook_tier.is_none());

        crate::services::cosmetics_registry::set_badge_off_for_test(&["101"]);
        let mut m_hidden = msg("eth", "hello");
        m_hidden.user_id = "101".into();
        eval_with(&rules_on, &mut m_hidden);
        assert!(m_hidden.metadata.streamnook_tier.is_none());
        crate::services::cosmetics_registry::set_badge_off_for_test(&[]);

        crate::services::cosmetics_registry::set_cosmetics_loaded_for_test(false);
        let mut m_unloaded = msg("eth", "hello");
        m_unloaded.user_id = "101".into();
        eval_with(&rules_on, &mut m_unloaded);
        assert!(m_unloaded.metadata.streamnook_tier.is_none());
        crate::services::cosmetics_registry::set_cosmetics_loaded_for_test(true);

        let mut m_cheer = msg("eth", "cheer100");
        m_cheer.user_id = "101".into();
        m_cheer.metadata.bits_amount = Some(100);
        eval_with(&rules_on, &mut m_cheer);
        assert!(m_cheer.metadata.streamnook_tier.is_none());

        let mut m_shared = msg("eth", "hi");
        m_shared.user_id = "101".into();
        m_shared.metadata.is_from_shared_chat = true;
        eval_with(&rules_on, &mut m_shared);
        assert!(m_shared.metadata.streamnook_tier.is_none());

        let mut m_first = msg("eth", "first!");
        m_first.user_id = "101".into();
        m_first.metadata.is_first_message = true;
        eval_with(&rules_on, &mut m_first);
        assert!(m_first.metadata.built_in.is_some());
        assert!(m_first.metadata.streamnook_tier.is_none());

        let mut m_mention = msg("eth", "@viewer hi");
        m_mention.user_id = "101".into();
        eval_with(&rules_on, &mut m_mention);
        assert!(m_mention.metadata.is_mentioned);
        assert!(m_mention.metadata.streamnook_tier.is_none());

        let mut m_announce = msg("eth", "announcement");
        m_announce.user_id = "101".into();
        m_announce.tags.insert("msg-id".into(), "announcement".into());
        eval_with(&rules_on, &mut m_announce);
        assert!(m_announce.metadata.streamnook_tier.is_none());

        let mut m_sub = msg("eth", "subbed");
        m_sub.user_id = "101".into();
        m_sub.metadata.msg_type = Some("sub".into());
        eval_with(&rules_on, &mut m_sub);
        assert!(m_sub.metadata.streamnook_tier.is_none());

        let null_hl_rules = rules_from(
            r##"{"streamnook_tier_highlights":null,"phrases":[{"id":"p1","pattern":"hello","enabled":true,"color":"#ff0000"}]}"##,
            "{}",
            "{}",
        );
        let mut m_null = msg("eth", "hello");
        m_null.user_id = "101".into();
        eval_with(&null_hl_rules, &mut m_null);
        assert!(m_null.metadata.highlight.is_some());
        assert!(m_null.metadata.streamnook_tier.is_none());

        let bad_type_rules = rules_from(
            r##"{"streamnook_tier_highlights":"yes","phrases":[{"id":"p2","pattern":"hello","enabled":true,"color":"#ff0000"}]}"##,
            "{}",
            "{}",
        );
        let mut m_bad = msg("eth", "hello");
        m_bad.user_id = "101".into();
        eval_with(&bad_type_rules, &mut m_bad);
        assert!(m_bad.metadata.highlight.is_some());
        assert!(m_bad.metadata.streamnook_tier.is_none());

        let mut own_badge_off = Settings::default();
        own_badge_off.chat_design.show_own_streamnook_badge = false;
        crate::services::chat_row_view::refresh(&own_badge_off);
        crate::services::chat_row_view::set_own_accounts(vec!["500".into()]);
        let mut m_own_hidden = msg("viewer", "my own msg");
        m_own_hidden.user_id = "500".into();
        eval_with(&rules_on, &mut m_own_hidden);
        assert!(m_own_hidden.metadata.streamnook_tier.is_none());

        let mut own_badge_on = Settings::default();
        own_badge_on.chat_design.show_own_streamnook_badge = true;
        crate::services::chat_row_view::refresh(&own_badge_on);
        let mut m_own_shown = msg("viewer", "my own msg");
        m_own_shown.user_id = "500".into();
        eval_with(&rules_on, &mut m_own_shown);
        assert_eq!(
            m_own_shown.metadata.streamnook_tier,
            Some(StreamnookTierStamp { tier: "mythic".into(), color: "#FBBF24".into() })
        );
        crate::services::chat_row_view::set_own_accounts(Vec::new());

        ChatRules::set_own_identity("", "");
    }
}
