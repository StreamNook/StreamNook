//! Rules as the engine runs them, compiled once whenever settings, accounts
//! or the main account change, then read on every row without a lock.
//!
//! Compile reads the stored raw rules, this device's preferences and your
//! accounts (handed in by the caller from synchronous reads: the registry's
//! accounts and the profile's id; nothing here reads a file or waits on the
//! network) and builds an immutable
//! [`Compiled`]: each rule typed with its text test and summary, the chat
//! index, the trigger families in use, your own account ids (your own
//! messages never trigger a rule), the chats to keep joined and the chats the
//! header dot marks. A rule this build cannot read, or whose accounts are not
//! signed in, is held with the reason its row shows. Whether an account's
//! token really is that account's is never decided here: the job verifies it
//! with Twitch before it claims.

use std::collections::{HashMap, HashSet};
use std::sync::OnceLock;

use regex::{Regex, RegexBuilder};
use serde_json::Value;
use sn_i18n::FluentValue;

use super::facts::{fold, nfc, Facts, RowKind};
use super::provider_facts::{is_twitch_account, PlatformId};
use crate::models::automations::{
    composite_key, Action, Automations, AutomationPrefs, BadgeLeg, ChannelRef, ChannelScope, EventKind, MatchMode,
    Platform, Rule, RunState, TextMatch, Trigger, MAX_ENGINE_CHATS, REGEX_SIZE_LIMIT,
};
use crate::services::chat_rules::channel_filter_key;
use crate::services::i18n::{t, t_args};

/// Trigger families with a running rule: chat rows (messages, mentions,
/// first messages, channel events). Later phases add whispers, timers and
/// live changes as further bits.
pub const FAMILY_CHAT: u32 = 1;
/// Badge drops.
pub const FAMILY_BADGE: u32 = 1 << 1;
/// A running Whisper rule exists.
pub const FAMILY_WHISPER: u32 = 1 << 2;
/// A running Timer, Clock, Uptime or Delay rule exists.
pub const FAMILY_TIMED: u32 = 1 << 3;
/// P3: own-channel events (follow, reward, poll, prediction).
pub const FAMILY_OWN: u32 = 1 << 4;
/// P3: live changes.
pub const FAMILY_LIVE: u32 = 1 << 5;
/// The `my_ids` key of Twitch ids.
pub const TWITCH: &str = "twitch";

/// The row of a rule a newer StreamNook wrote.
pub const NEWER_BUILD: &str = "Made in a newer StreamNook";

/// Localized words for a rule a newer StreamNook wrote.
pub fn newer_build_words() -> String {
    t("rs-compile-newer-build")
}

/// How a running rule acts.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Mode {
    /// It writes what it would do to Activity and sends nothing.
    Test,
    Live,
}

/// A rule's mode under the run state: none while Off, every rule Test while
/// Test, and each rule's own Test or Live while On.
pub fn mode_for(run: RunState, live: bool) -> Option<Mode> {
    match run {
        RunState::Off => None,
        RunState::Test => Some(Mode::Test),
        RunState::On => Some(if live { Mode::Live } else { Mode::Test }),
    }
}

/// A Message trigger's test, built once. Every mode but Regex compares the
/// message in NFC, lowercased unless case-sensitive, the way the pattern was
/// read. Words and phrases match whole words.
#[derive(Clone, Debug)]
pub enum TextTest {
    /// Not a Message rule, or an empty pattern.
    Never,
    AnyWord { words: Vec<String>, cs: bool },
    AllWords { words: Vec<String>, cs: bool },
    Phrase { phrase: String, cs: bool },
    Contains { needle: String, cs: bool },
    StartsWith { prefix: String, cs: bool },
    Exact { text: String, cs: bool },
    /// Built with the 64 KiB size limit; matched against the text as written.
    Regex(Regex),
}

impl TextTest {
    pub fn build(text: &TextMatch) -> Result<TextTest, String> {
        let cs = text.case_sensitive;
        if text.pattern.trim().is_empty() {
            return Ok(TextTest::Never);
        }
        let read = || if cs { nfc(text.pattern.trim()).into_owned() } else { fold(text.pattern.trim()) };
        let words = || read().split_whitespace().map(str::to_string).collect::<Vec<_>>();
        Ok(match text.mode {
            MatchMode::Regex => TextTest::Regex(
                RegexBuilder::new(&text.pattern)
                    .case_insensitive(!cs)
                    .size_limit(REGEX_SIZE_LIMIT)
                    .build()
                    .map_err(|e| match e {
                        regex::Error::CompiledTooBig(_) => t("rs-compile-regex-too-large"),
                        _ => t("rs-compile-regex-invalid"),
                    })?,
            ),
            MatchMode::AnyWord => TextTest::AnyWord { words: words(), cs },
            MatchMode::AllWords => TextTest::AllWords { words: words(), cs },
            MatchMode::Phrase => TextTest::Phrase { phrase: words().join(" "), cs },
            MatchMode::Contains => TextTest::Contains { needle: read(), cs },
            MatchMode::StartsWith => TextTest::StartsWith { prefix: read(), cs },
            MatchMode::Exact => TextTest::Exact { text: read(), cs },
        })
    }

    pub fn matches(&self, facts: &Facts) -> bool {
        self.matches_text(&facts.text, &facts.text_nfc, &facts.text_folded)
    }

    /// The same test over a text already read three ways (as written, in NFC,
    /// in NFC lowercased); `chat_rules` judges a Highlight with it.
    pub fn matches_text(&self, raw: &str, nfc: &str, folded: &str) -> bool {
        let hay = |cs: bool| if cs { nfc } else { folded };
        match self {
            TextTest::Never => false,
            TextTest::AnyWord { words, cs } => words.iter().any(|w| bounded(hay(*cs), w)),
            TextTest::AllWords { words, cs } => !words.is_empty() && words.iter().all(|w| bounded(hay(*cs), w)),
            TextTest::Phrase { phrase, cs } => bounded(hay(*cs), phrase),
            TextTest::Contains { needle, cs } => hay(*cs).contains(needle.as_str()),
            TextTest::StartsWith { prefix, cs } => hay(*cs).trim_start().starts_with(prefix.as_str()),
            TextTest::Exact { text, cs } => hay(*cs).trim() == text.as_str(),
            TextTest::Regex(re) => re.is_match(raw),
        }
    }
}

fn is_word(c: char) -> bool {
    c.is_alphanumeric() || c == '_'
}

/// `needle` appears in `hay` as whole words: no letter, digit or `_` touches
/// it on a side where the needle itself starts or ends with one.
pub fn bounded(hay: &str, needle: &str) -> bool {
    if needle.is_empty() {
        return false;
    }
    let first_word = needle.chars().next().is_some_and(is_word);
    let last_word = needle.chars().next_back().is_some_and(is_word);
    let step = needle.chars().next().map_or(1, char::len_utf8);
    let mut from = 0;
    while let Some(pos) = hay[from..].find(needle) {
        let start = from + pos;
        let end = start + needle.len();
        let before = !first_word || hay[..start].chars().next_back().map_or(true, |c| !is_word(c));
        let after = !last_word || hay[end..].chars().next().map_or(true, |c| !is_word(c));
        if before && after {
            return true;
        }
        from = start + step;
    }
    false
}

/// One stored rule, compiled.
#[derive(Clone, Debug)]
pub struct CompiledRule {
    /// The rule with its forced values applied (a badge rule's channel,
    /// only-live and cooldown; send as the owner when unset; tidy people lists).
    pub rule: Rule,
    /// Its place in the stored list.
    pub position: usize,
    /// How it runs now; None while it does not (switched off, held, or Off).
    pub mode: Option<Mode>,
    /// Why it cannot run, for its row; None when it runs or is only switched off.
    pub held: Option<String>,
    /// The owner's current login (by id), lowercase.
    pub owner_login: String,
    pub send_as_login: String,
    /// `{me}`: the sending account's display name.
    pub send_as_name: String,
    /// `twitch:<owner login>`: the chat "your channel" means (the first of
    /// `own_keys`; empty when no platform's own chat is known).
    pub own_key: String,
    /// "Your channel" on every platform the rule names: the owner's Twitch
    /// chat, the connected account's chat elsewhere.
    pub own_keys: Vec<String>,
    /// Who you are on each non-Twitch platform the rule names (a Mention
    /// there uses this identity, not the Twitch owner's).
    pub identities: Vec<PlatformId>,
    /// The chats a These rule listens in, as `twitch:<login>`.
    pub these_keys: Vec<String>,
    pub test: TextTest,
    pub summary: String,
    /// It has an action that posts.
    pub outward: bool,
    /// The compiled expression condition, if the rule has one.
    pub filter: Option<std::sync::Arc<crate::services::chat_rules::FilterProgram>>,
}

/// A stored rule this build cannot read; kept as it is and shown read-only.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Unreadable {
    pub position: usize,
    pub id: String,
    pub name: String,
    pub reason: String,
}

/// Every rule, compiled; immutable once built.
#[derive(Clone, Debug, Default)]
pub struct Compiled {
    pub run: RunState,
    /// This device's preferences, inside their ranges.
    pub prefs: AutomationPrefs,
    pub rules: Vec<CompiledRule>,
    pub unreadable: Vec<Unreadable>,
    /// Running chat rules by the chat they listen in.
    pub chat_index: HashMap<String, Vec<usize>>,
    /// Running chat rules for any open chat or the watched one.
    pub chat_any: Vec<usize>,
    pub badge_rules: Vec<usize>,
    /// Running Whisper rules.
    pub whisper_rules: Vec<usize>,
    /// Running Timer, Clock, Uptime and Delay rules.
    pub timed_rules: Vec<usize>,
    /// A running chat rule has an expression: `on_chat` keeps the row.
    pub expressions: bool,
    /// [`FAMILY_CHAT`] and [`FAMILY_BADGE`] bits with a running rule.
    pub families: u32,
    /// Your own ids per provider (`twitch`, `kick`, ...). The Twitch set is
    /// the registry's accounts, the profile's id and the Twitch rules' owner
    /// and send-as ids; another provider's rule ids go into that provider's
    /// set, so a Kick id never makes a Twitch chatter with the same numeric
    /// id "you". Messages from an id here never trigger a rule; the profile's
    /// and the rules' ids never make a rule run.
    pub my_ids: HashMap<String, HashSet<String>>,
    /// Signed-in accounts (the registry's) and their logins.
    pub logins: HashMap<String, String>,
    /// Logins of the chats running rules listen in (at most 50).
    pub needed_chats: Vec<String>,
    /// The other platforms' chat keys (`kick:alpha`) running rules listen in;
    /// with `needed_chats` at most 50 in all, Twitch's first.
    pub needed_provider_chats: Vec<String>,
    /// Logins of the chats of running only-live rules.
    pub only_live_chats: Vec<String>,
    /// `twitch:<login>` keys where a Live rule with an outward action listens.
    pub live_chats: Vec<String>,
    /// A Live outward rule listens in any open chat or the watched one.
    pub live_any: bool,
    /// The longest owner room id among running badge rules.
    pub badge_room_len: usize,
    /// P3: running own-channel rules (follow, reward, poll, prediction).
    pub own_rules: Vec<usize>,
    /// P3: running live-change rules by the `twitch:<login>` they watch.
    pub live_index: HashMap<String, Vec<usize>>,
    /// P3: logins of every channel a running live-change rule watches.
    pub live_watch: Vec<String>,
    /// P3: the Highlight actions of running Message rules.
    pub highlights: Vec<AutoHighlight>,
}

/// One Highlight action as the chat rules judge it for one message: a
/// Message rule's text and the conditions the read loop can check.
#[derive(Clone, Debug)]
pub struct AutoHighlight {
    pub rule_id: String,
    pub color: String,
    /// `twitch:<login>` keys it applies in; empty means any chat.
    pub channels: Vec<String>,
    pub roles: Vec<crate::models::automations::SenderRole>,
    pub skip_users: Vec<String>,
    pub only_users: Vec<String>,
    pub shared_chat: bool,
    pub test: TextTest,
}

impl Compiled {
    /// Nothing compiled yet: no rule runs.
    pub fn empty() -> Compiled {
        Compiled::default()
    }

    /// One of your Twitch ids (every Twitch check reads only this set).
    pub fn is_mine(&self, id: &str) -> bool {
        self.is_mine_on(TWITCH, id)
    }

    /// One of your ids on `provider`.
    pub fn is_mine_on(&self, provider: &str, id: &str) -> bool {
        self.my_ids.get(provider).is_some_and(|ids| ids.contains(id))
    }

    /// Your Twitch ids (the CLEARCHAT hold, alt badges, moderation targets).
    pub fn twitch_ids(&self) -> &HashSet<String> {
        static EMPTY: OnceLock<HashSet<String>> = OnceLock::new();
        self.my_ids.get(TWITCH).unwrap_or_else(|| EMPTY.get_or_init(HashSet::new))
    }

    pub fn login(&self, id: &str) -> Option<&str> {
        self.logins.get(id).map(String::as_str)
    }

    pub fn rule(&self, id: &str) -> Option<&CompiledRule> {
        self.rules.iter().find(|r| r.rule.id == id)
    }

    pub fn running(&self) -> impl Iterator<Item = &CompiledRule> + '_ {
        self.rules.iter().filter(|r| r.mode.is_some())
    }

    /// The running rules a row can reach, in rule order: the rules of its
    /// chat and the rules for any chat; the badge rules for a badge drop.
    pub fn candidates(&self, facts: &Facts) -> Vec<usize> {
        if facts.kind == RowKind::Badge {
            return self.badge_rules.clone();
        }
        if facts.kind == RowKind::Own {
            return match facts.own.as_ref().map(|o| o.kind) {
                Some(super::facts::OwnKind::Live { .. }) => self.live_index.get(&facts.channel_key).cloned().unwrap_or_default(),
                _ => self.own_rules.clone(),
            };
        }
        let mut out = self.chat_index.get(&facts.channel_key).cloned().unwrap_or_default();
        out.extend(self.chat_any.iter().copied());
        out.sort_unstable();
        out.dedup();
        out
    }
}

/// What a compile reads. Every account input is a synchronous read the
/// caller made just before: no network, no wait.
pub struct CompileInput<'a> {
    pub automations: &'a Automations,
    pub prefs: &'a AutomationPrefs,
    /// The registry's accounts as (id, login), from its list (the registry
    /// is saved atomically, so the list is never half-written).
    pub own_accounts: &'a [(String, String)],
    /// The id the profile read names, verified or not.
    pub profile_user_id: Option<&'a str>,
    /// The registry's primary account id, for the main-account hold.
    pub primary_id: Option<&'a str>,
}

fn clean_login(login: &str) -> String {
    login.trim().trim_start_matches('@').to_lowercase()
}

/// An account's provider as a `my_ids` key: lowercase, Twitch when unset.
fn provider_of(provider: &str) -> String {
    match provider.trim() {
        "" => TWITCH.to_string(),
        name => name.to_ascii_lowercase(),
    }
}

pub fn compile(input: &CompileInput) -> Compiled {
    compile_with(input, &[])
}

/// [`compile`] with who you are on each other platform (Kick, YouTube,
/// TikTok), as `Outward::platform_identity` answers: a local read the caller
/// made just before. A rule on a platform with no identity here is held.
pub fn compile_with(input: &CompileInput, platforms: &[PlatformId]) -> Compiled {
    let mut out = Compiled { run: input.automations.run, prefs: input.prefs.clamped(), ..Compiled::default() };
    for (id, login) in input.own_accounts {
        let id = id.trim();
        if !id.is_empty() {
            out.logins.insert(id.to_string(), clean_login(login));
        }
    }
    let mut twitch: HashSet<String> = out.logins.keys().cloned().collect();
    if let Some(profile) = input.profile_user_id.map(str::trim).filter(|p| !p.is_empty()) {
        twitch.insert(profile.to_string());
    }
    out.my_ids.insert(TWITCH.to_string(), twitch);
    let mut needed: Vec<String> = Vec::new();
    let mut only_live: Vec<String> = Vec::new();
    let mut needed_provider: Vec<String> = Vec::new();
    for (position, raw) in input.automations.rules.iter().enumerate() {
        let mut rule = match Rule::from_value(raw) {
            Ok(rule) => rule,
            Err(_) => {
                out.unreadable.push(Unreadable {
                    position,
                    id: text_field(raw, "id"),
                    name: text_field(raw, "name"),
                    reason: t("rs-compile-newer-build"),
                });
                continue;
            }
        };
        force(&mut rule);
        let owner_login = known_login(&out, &rule.owner.id, &rule.owner.login);
        let other_sender = !is_twitch_account(&rule.send_as);
        let send_as_login = if other_sender {
            rule.send_as.login.trim().trim_start_matches('@').to_lowercase()
        } else {
            known_login(&out, &rule.send_as.id, &rule.send_as.login)
        };
        let send_as_name = match rule.send_as.name.trim() {
            "" => send_as_login.clone(),
            name => name.to_string(),
        };
        // "Your channel" on each platform the rule names.
        let mut own_keys: Vec<String> = Vec::new();
        for platform in &rule.only_if.platforms {
            match platform {
                Platform::Twitch => {
                    if !owner_login.is_empty() {
                        own_keys.push(channel_filter_key("twitch", &owner_login));
                    }
                }
                other => {
                    if let Some(key) = platform_id(platforms, other.as_str()).and_then(PlatformId::own_chat_key) {
                        own_keys.push(key);
                    }
                }
            }
        }
        let own_key = own_keys.first().cloned().unwrap_or_default();
        let identities: Vec<PlatformId> = rule
            .only_if
            .platforms
            .iter()
            .filter(|p| **p != Platform::Twitch)
            .filter_map(|p| platform_id(platforms, p.as_str()).cloned())
            .collect();
        let these_keys: Vec<String> = match &rule.only_if.channels {
            ChannelScope::These { list } => list.iter().filter_map(chat_key_of).collect(),
            _ => Vec::new(),
        };
        // Signed in means the registry names the account; the profile's id
        // alone never runs a rule. A Kick sender is the connected Kick
        // account; the owner is always a Twitch account.
        let mut held = if !out.logins.contains_key(&rule.owner.id) || owner_login.is_empty() {
            Some(sign_in(&owner_login))
        } else if other_sender {
            sender_held(platforms, &rule)
        } else if !out.logins.contains_key(&rule.send_as.id) {
            Some(sign_in(&send_as_login))
        } else {
            None
        };
        if held.is_none() {
            held = platforms_held(&rule, platforms);
        }
        // The P2 actions and the Whisper trigger belong to the main account.
        if held.is_none() {
            held = main_account_hold(&rule, input.primary_id, &out);
        }
        let filter = match rule.only_if.expression.as_deref().filter(|e| !e.trim().is_empty()) {
            Some(expression) => match crate::services::chat_rules::ChatRules::compile_expression(expression) {
                Ok(program) => Some(std::sync::Arc::new(program)),
                Err(why) => {
                    if held.is_none() {
                        held = Some(why);
                    }
                    None
                }
            },
            None => None,
        };
        let test = match &rule.when {
            Trigger::Message { text } => match TextTest::build(text) {
                Ok(test) => test,
                Err(why) => {
                    if held.is_none() {
                        held = Some(why);
                    }
                    TextTest::Never
                }
            },
            Trigger::Whisper { text: Some(text) } if !text.pattern.trim().is_empty() => match TextTest::build(text) {
                Ok(test) => test,
                Err(why) => {
                    if held.is_none() {
                        held = Some(why);
                    }
                    TextTest::Never
                }
            },
            _ => TextTest::Never,
        };
        if held.is_none() && rule.is_live_rule() && these_keys.is_empty() {
            held = Some(t("rs-compile-pick-channel"));
        }
        let mode = if rule.enabled && held.is_none() { mode_for(out.run, rule.live) } else { None };
        let outward = rule.actions.iter().any(Action::is_outward);
        let index = out.rules.len();
        if let Some(mode) = mode {
            let listened: Vec<String> = match &rule.only_if.channels {
                ChannelScope::Own {} => own_keys.clone(),
                ChannelScope::These { .. } => these_keys.clone(),
                ChannelScope::AnyOpen {} | ChannelScope::Watching {} => Vec::new(),
            };
            // P3: an edge rule listens to no chat and keeps none joined.
            let listened: Vec<String> = if rule.is_edge_rule() { Vec::new() } else { listened };
            if rule.is_badge_rule() {
                out.badge_rules.push(index);
                out.families |= FAMILY_BADGE;
                out.badge_room_len = out.badge_room_len.max(rule.owner.id.trim().len());
            } else if rule.is_whisper_rule() {
                out.whisper_rules.push(index);
                out.families |= FAMILY_WHISPER;
            } else if rule.is_timed() {
                out.timed_rules.push(index);
                out.families |= FAMILY_TIMED;
            } else if rule.is_own_event_rule() {
                out.own_rules.push(index);
                out.families |= FAMILY_OWN;
                if rule.only_if.only_live {
                    push_unique(&mut only_live, &owner_login);
                }
                if mode == Mode::Live && outward {
                    push_unique(&mut out.live_chats, &own_key);
                }
            } else if rule.is_live_rule() {
                out.families |= FAMILY_LIVE;
                for key in &these_keys {
                    out.live_index.entry(key.clone()).or_default().push(index);
                    push_unique(&mut out.live_watch, login_of_key(key));
                }
            } else {
                out.families |= FAMILY_CHAT;
                out.expressions |= filter.is_some();
                if listened.is_empty() {
                    out.chat_any.push(index);
                } else {
                    for key in &listened {
                        out.chat_index.entry(key.clone()).or_default().push(index);
                    }
                }
            }
            for key in &listened {
                // A rule that posts only in chats a window holds (a converted reminder)
                // listens there but never makes reconcile join a chat for it.
                if rule.only_if.only_while_open {
                    continue;
                }
                if key.starts_with("twitch:") {
                    push_unique(&mut needed, login_of_key(key));
                    if rule.only_if.only_live {
                        push_unique(&mut only_live, login_of_key(key));
                    }
                } else {
                    push_unique(&mut needed_provider, key);
                }
            }
            if mode == Mode::Live && outward && !rule.is_edge_rule() {
                if listened.is_empty() {
                    out.live_any = true;
                } else {
                    for key in &listened {
                        push_unique(&mut out.live_chats, key);
                    }
                }
            }
        }
        if mode.is_some() && matches!(rule.when, Trigger::Message { .. }) {
            for action in &rule.actions {
                if let Action::Highlight { color, .. } = action {
                    out.highlights.push(AutoHighlight {
                        rule_id: rule.id.clone(),
                        color: color.clone(),
                        channels: match &rule.only_if.channels {
                            ChannelScope::Own {} => vec![own_key.clone()],
                            ChannelScope::These { .. } => these_keys.clone(),
                            _ => Vec::new(),
                        },
                        roles: rule.only_if.roles.clone(),
                        skip_users: rule.only_if.skip_users.clone(),
                        only_users: rule.only_if.only_users.clone(),
                        shared_chat: rule.only_if.shared_chat,
                        test: test.clone(),
                    });
                }
            }
        }
        let summary = summarize(&rule);
        out.rules.push(CompiledRule {
            rule,
            position,
            mode,
            held,
            owner_login,
            send_as_login,
            send_as_name,
            own_key,
            own_keys,
            identities,
            these_keys,
            test,
            summary,
            outward,
            filter,
        });
    }
    // Every account a rule names is yours: its messages never trigger a rule,
    // even right after a sign-in whose registry update failed. An id here
    // only keeps rules from answering it; it never makes a rule run.
    // Each id joins its own provider's set.
    let rule_ids: Vec<(String, String)> = out
        .rules
        .iter()
        .flat_map(|r| [&r.rule.owner, &r.rule.send_as])
        .map(|account| (provider_of(&account.provider), account.id.trim().to_string()))
        .filter(|(_, id)| !id.is_empty())
        .collect();
    for (provider, id) in rule_ids {
        out.my_ids.entry(provider).or_default().insert(id);
    }
    needed.truncate(MAX_ENGINE_CHATS);
    needed_provider.truncate(MAX_ENGINE_CHATS.saturating_sub(needed.len()));
    out.needed_chats = needed;
    out.needed_provider_chats = needed_provider;
    out.only_live_chats = only_live;
    out
}

/// "Waiting for @x to be your main account" for a Whisper trigger or a
/// Command, Whisper or moderation action whose acting account is not the
/// registry's primary (D268). `None` when no such feature is used.
fn main_account_hold(rule: &Rule, primary: Option<&str>, out: &Compiled) -> Option<String> {
    use crate::models::automations::Action;
    let needs_main = rule.is_whisper_rule()
        || rule.actions.iter().any(|a| {
            matches!(
                a,
                Action::Command { .. } | Action::Whisper { .. } | Action::Timeout { .. } | Action::Delete { .. } | Action::Pin { .. } | Action::Announce { .. } | Action::Shoutout { .. }
            )
        });
    if !needs_main {
        return None;
    }
    // The Whisper trigger reads the owner; the actions read the account that acts.
    let actor = if rule.is_whisper_rule() { &rule.owner } else { &rule.send_as };
    // A Kick actor is never the Twitch primary: its Timeout and Delete check the
    // connected Kick account at fire (C6, D277), so no "main account" hold applies.
    if actor.provider.eq_ignore_ascii_case("kick") {
        return None;
    }
    match primary {
        Some(p) if p == actor.id => None,
        _ => {
            let login = known_login(out, &actor.id, &actor.login);
            Some(t_args("rs-compile-waiting-main", &[("login", FluentValue::from(login.as_str()))]))
        }
    }
}

/// The values every rule runs with, whatever was stored: a badge rule posts
/// in your own channel, only while live, with no rule cooldown; a rule sends
/// as its owner unless it names another account; people lists are logins.
fn force(rule: &mut Rule) {
    if rule.only_if.platforms.is_empty() {
        rule.only_if.platforms.push(Platform::Twitch);
    }
    if rule.send_as.id.trim().is_empty() {
        rule.send_as = rule.owner.clone();
    }
    if rule.is_badge_rule() {
        rule.only_if.channels = ChannelScope::Own {};
        rule.only_if.only_live = true;
        rule.limits.rule_cooldown_seconds = 0;
    }
    // Twitch shouts out only a channel that is live, whatever was stored.
    if rule.actions.iter().any(|a| matches!(a, Action::Shoutout { .. })) && !rule.is_live_rule() {
        rule.only_if.only_live = true;
    }
    if rule.is_own_event_rule() {
        rule.only_if.channels = ChannelScope::Own {};
        rule.only_if.roles.clear();
        rule.only_if.shared_chat = false;
    }
    if rule.is_live_rule() {
        if !matches!(rule.only_if.channels, ChannelScope::These { .. }) {
            rule.only_if.channels = ChannelScope::These { list: Vec::new() };
        }
        rule.only_if.roles.clear();
        rule.only_if.skip_users.clear();
        rule.only_if.only_users.clear();
        rule.only_if.only_live = false;
        rule.only_if.shared_chat = false;
    }
    for list in [&mut rule.only_if.skip_users, &mut rule.only_if.only_users] {
        for user in list.iter_mut() {
            *user = user.trim().trim_start_matches('@').to_ascii_lowercase();
        }
        list.retain(|u| !u.is_empty());
    }
}

fn known_login(compiled: &Compiled, id: &str, stored: &str) -> String {
    compiled
        .logins
        .get(id)
        .filter(|login| !login.is_empty())
        .cloned()
        .unwrap_or_else(|| stored.trim().trim_start_matches('@').to_lowercase())
}

fn sign_in(login: &str) -> String {
    if login.is_empty() {
        t("rs-compile-sign-in-generic")
    } else {
        t_args("rs-compile-sign-in-as", &[("login", FluentValue::from(login))])
    }
}

fn platform_id<'a>(platforms: &'a [PlatformId], provider: &str) -> Option<&'a PlatformId> {
    platforms.iter().find(|p| p.provider == provider)
}

/// Why a rule that posts as a non-Twitch account cannot run: no such account
/// is connected, or another one is (D277: the id must be the rule's).
fn sender_held(platforms: &[PlatformId], rule: &Rule) -> Option<String> {
    let provider = rule.send_as.provider.trim().to_ascii_lowercase();
    let known = Platform::parse(&provider).map(|p| p.label());
    match platform_id(platforms, &provider) {
        None => Some(match known {
            Some(label) => t_args("rs-compile-connect-platform", &[("platform", FluentValue::from(label))]),
            None => t("rs-compile-connect-unknown-platform"),
        }),
        Some(me) if me.id == rule.send_as.id => None,
        Some(_) => Some(match known {
            Some(label) => t_args("rs-compile-platform-other-account", &[("platform", FluentValue::from(label))]),
            None => t("rs-compile-unknown-platform-other-account"),
        }),
    }
}

/// Why a rule that listens on another platform cannot run yet: without your
/// identity there its own messages cannot be told from anyone's.
fn platforms_held(rule: &Rule, platforms: &[PlatformId]) -> Option<String> {
    for platform in &rule.only_if.platforms {
        if *platform != Platform::Twitch && platform_id(platforms, platform.as_str()).is_none() {
            return Some(t_args(
                "rs-compile-waiting-platform-account",
                &[("platform", FluentValue::from(platform.label()))],
            ));
        }
    }
    if rule.only_if.only_live && rule.only_if.platforms.iter().any(|p| *p != Platform::Twitch) {
        return Some(t("rs-compile-only-twitch-live"));
    }
    None
}

fn text_field(raw: &Value, key: &str) -> String {
    raw.get(key).and_then(Value::as_str).unwrap_or("").to_string()
}

fn chat_key_of(chat: &ChannelRef) -> Option<String> {
    let raw = match chat.key.trim() {
        "" => chat.name.trim(),
        key => key,
    };
    let key = composite_key(raw);
    (!login_of_key(&key).is_empty()).then_some(key)
}

fn login_of_key(key: &str) -> &str {
    key.split_once(':').map_or(key, |(_, login)| login).trim()
}

fn push_unique(list: &mut Vec<String>, value: &str) {
    if !value.is_empty() && !list.iter().any(|v| v == value) {
        list.push(value.to_string());
    }
}

// ---------------------------------------------------------------------------
// Summaries
// ---------------------------------------------------------------------------

/// The one line a rule's row shows: when, where, while, then what it does.
pub fn summarize(rule: &Rule) -> String {
    let mut condition = if let Trigger::LiveChange { online } = &rule.when {
        live_words(*online, &rule.only_if.channels)
    } else {
        let when = when_words(&rule.when);
        if rule.is_badge_rule() {
            t_args("rs-compile-scope-own", &[("when", FluentValue::from(when.as_str()))])
        } else if rule.is_own_event_rule() {
            // The words already say whose channel.
            when
        } else {
            with_scope(&when, &rule.only_if.channels)
        }
    };
    if rule.only_if.only_live {
        condition = t_args("rs-compile-while-live", &[("when", FluentValue::from(condition.as_str()))]);
    }
    if rule.only_if.only_away {
        condition = t_args("rs-compile-while-away", &[("when", FluentValue::from(condition.as_str()))]);
    }
    let actions = action_words(&rule.actions);
    t_args(
        "rs-compile-summary",
        &[
            ("when", FluentValue::from(condition.as_str())),
            ("actions", FluentValue::from(actions.as_str())),
        ],
    )
}

fn duration_words(seconds: u32) -> String {
    if seconds % 3600 == 0 && seconds >= 3600 {
        t_args("rs-compile-duration-hours", &[("count", FluentValue::from(i64::from(seconds / 3600)))])
    } else if seconds % 60 == 0 && seconds >= 60 {
        t_args("rs-compile-duration-minutes", &[("count", FluentValue::from(i64::from(seconds / 60)))])
    } else {
        t_args("rs-compile-duration-seconds", &[("count", FluentValue::from(i64::from(seconds)))])
    }
}

fn event_name(kind: EventKind) -> String {
    t(match kind {
        EventKind::Sub => "rs-compile-event-sub",
        EventKind::Resub => "rs-compile-event-resub",
        EventKind::Gift => "rs-compile-event-gift",
        EventKind::GiftBomb => "rs-compile-event-gift-bomb",
        EventKind::Raid => "rs-compile-event-raid",
        EventKind::Cheer => "rs-compile-event-cheer",
        EventKind::Announcement => "rs-compile-event-announcement",
        EventKind::SuperChat => "rs-compile-event-super-chat",
        EventKind::SuperSticker => "rs-compile-event-super-sticker",
        EventKind::Membership => "rs-compile-event-membership",
        EventKind::MemberGift => "rs-compile-event-member-gift",
        EventKind::TikTokGift => "rs-compile-event-tiktok-gift",
        EventKind::TikTokFollow => "rs-compile-event-tiktok-follow",
        EventKind::TikTokShare => "rs-compile-event-tiktok-share",
    })
}

fn when_words(when: &Trigger) -> String {
    match when {
        Trigger::Message { text } => {
            let pattern: String = text.pattern.trim().chars().take(40).collect();
            t_args(
                match text.mode {
                    MatchMode::AnyWord => "rs-compile-when-msg-any-word",
                    MatchMode::AllWords => "rs-compile-when-msg-all-words",
                    MatchMode::Phrase => "rs-compile-when-msg-phrase",
                    MatchMode::Contains => "rs-compile-when-msg-contains",
                    MatchMode::StartsWith => "rs-compile-when-msg-starts-with",
                    MatchMode::Exact => "rs-compile-when-msg-exact",
                    MatchMode::Regex => "rs-compile-when-msg-regex",
                },
                &[("pattern", FluentValue::from(pattern.as_str()))],
            )
        }
        Trigger::Mention { replies_too: true } => t("rs-compile-when-mention-or-reply"),
        Trigger::Mention { replies_too: false } => t("rs-compile-when-mention"),
        Trigger::FirstMessage {} => t("rs-compile-when-first-message"),
        Trigger::ChannelEvent { events, .. } => {
            let names: Vec<String> = events.iter().map(|e| event_name(*e)).collect();
            if names.is_empty() {
                t("rs-compile-when-channel-event-any")
            } else {
                let joined = list_words(&names, true);
                t_args("rs-compile-when-channel-event", &[("events", FluentValue::from(joined.as_str()))])
            }
        }
        Trigger::Whisper { .. } => t("rs-compile-when-whisper"),
        Trigger::Timer { every_seconds, .. } => {
            let duration = duration_words(*every_seconds);
            t_args("rs-compile-when-timer", &[("duration", FluentValue::from(duration.as_str()))])
        }
        Trigger::Clock { at, .. } => t_args("rs-compile-when-clock", &[("time", FluentValue::from(at.trim()))]),
        Trigger::Uptime { seconds, .. } => {
            let duration = duration_words(*seconds);
            t_args("rs-compile-when-uptime", &[("duration", FluentValue::from(duration.as_str()))])
        }
        Trigger::Delay { seconds } => {
            let duration = duration_words(*seconds);
            t_args("rs-compile-when-delay", &[("duration", FluentValue::from(duration.as_str()))])
        }
        Trigger::Follow {} => t("rs-compile-when-follow"),
        Trigger::RewardRedeemed { reward_id: Some(_) } => t("rs-compile-when-reward-one"),
        Trigger::RewardRedeemed { reward_id: None } => t("rs-compile-when-reward-any"),
        Trigger::PollStarted {} => t("rs-compile-when-poll"),
        Trigger::PredictionStarted {} => t("rs-compile-when-prediction"),
        Trigger::LiveChange { online: true } => t("rs-compile-when-live-pick"),
        Trigger::LiveChange { online: false } => t("rs-compile-when-offline-pick"),
        Trigger::BadgeDrop { on, .. } => t(match on {
            BadgeLeg::Announced => "rs-compile-when-badge-announced",
            BadgeLeg::Earnable => "rs-compile-when-badge-earnable",
            BadgeLeg::Both => "rs-compile-when-badge-both",
        }),
    }
}

fn chat_name(chat: &ChannelRef) -> String {
    let name = chat.name.trim().trim_start_matches('#');
    if name.is_empty() {
        login_of_key(&chat.key).to_string()
    } else {
        name.to_string()
    }
}

fn with_scope(when: &str, scope: &ChannelScope) -> String {
    match scope {
        ChannelScope::Own {} => t_args("rs-compile-scope-own", &[("when", FluentValue::from(when))]),
        ChannelScope::These { list } => {
            let names: Vec<String> = list.iter().take(3).map(|c| format!("#{}", chat_name(c))).collect();
            let more = list.len().saturating_sub(3);
            if names.is_empty() {
                t_args("rs-compile-scope-pick", &[("when", FluentValue::from(when))])
            } else if more > 0 {
                let channels = list_items(&names);
                t_args(
                    "rs-compile-scope-channels-more",
                    &[
                        ("when", FluentValue::from(when)),
                        ("channels", FluentValue::from(channels.as_str())),
                        ("more", FluentValue::from(more as i64)),
                    ],
                )
            } else {
                let channels = list_words(&names, false);
                t_args(
                    "rs-compile-scope-channels",
                    &[
                        ("when", FluentValue::from(when)),
                        ("channels", FluentValue::from(channels.as_str())),
                    ],
                )
            }
        }
        ChannelScope::AnyOpen {} => t_args("rs-compile-scope-any-open", &[("when", FluentValue::from(when))]),
        ChannelScope::Watching {} => t_args("rs-compile-scope-watching", &[("when", FluentValue::from(when))]),
    }
}

/// "When #a goes live", "When #a or #b go offline".
fn live_words(online: bool, scope: &ChannelScope) -> String {
    let names: Vec<String> = match scope {
        ChannelScope::These { list } => list.iter().take(3).map(|c| format!("#{}", chat_name(c))).collect(),
        _ => Vec::new(),
    };
    match (online, names.len()) {
        (true, 0) => t("rs-compile-when-live-pick"),
        (false, 0) => t("rs-compile-when-offline-pick"),
        (true, 1) => t_args("rs-compile-when-live-one", &[("channel", FluentValue::from(names[0].as_str()))]),
        (false, 1) => t_args("rs-compile-when-offline-one", &[("channel", FluentValue::from(names[0].as_str()))]),
        (true, _) => {
            let channels = list_words(&names, true);
            t_args("rs-compile-when-live-many", &[("channels", FluentValue::from(channels.as_str()))])
        }
        (false, _) => {
            let channels = list_words(&names, true);
            t_args("rs-compile-when-offline-many", &[("channels", FluentValue::from(channels.as_str()))])
        }
    }
}

fn action_words(actions: &[Action]) -> String {
    let words: Vec<String> = actions
        .iter()
        .map(|a| match a {
            Action::Reply { .. } => t("rs-compile-action-reply"),
            Action::Send { to: None, .. } => t("rs-compile-action-send"),
            Action::Send { to: Some(chat), .. } => {
                let channel = chat_name(chat);
                t_args("rs-compile-action-send-in", &[("channel", FluentValue::from(channel.as_str()))])
            }
            Action::Notify { .. } => t("rs-compile-action-notify"),
            Action::Speak { .. } => t("rs-compile-action-speak"),
            Action::Highlight { .. } => t("rs-compile-action-highlight"),
            Action::Command { line, .. } => {
                t_args("rs-compile-action-command", &[("command", FluentValue::from(line.trim()))])
            }
            Action::Whisper { .. } => t("rs-compile-action-whisper"),
            Action::Timeout { seconds, .. } => {
                let duration = duration_words(*seconds);
                t_args("rs-compile-action-timeout", &[("duration", FluentValue::from(duration.as_str()))])
            }
            Action::Delete { .. } => t("rs-compile-action-delete"),
            Action::Pin { .. } => t("rs-compile-action-pin"),
            Action::Announce { .. } => t("rs-compile-action-announce"),
            Action::Shoutout { .. } => t("rs-compile-action-shoutout"),
            Action::JoinChat { .. } => t("rs-compile-action-join-chat"),
            Action::LeaveChat { .. } => t("rs-compile-action-leave-chat"),
            Action::Wait { seconds, .. } => {
                t_args("rs-compile-action-wait", &[("seconds", FluentValue::from(i64::from(*seconds)))])
            }
            Action::Log { .. } => t("rs-compile-action-log"),
        })
        .collect();
    if words.is_empty() {
        t("rs-compile-action-none")
    } else {
        list_words(&words, false)
    }
}

/// "a, b, c" with the active locale's item separator.
fn list_items(items: &[String]) -> String {
    let mut iter = items.iter();
    let Some(first) = iter.next() else {
        return String::new();
    };
    let mut acc = first.clone();
    for next in iter {
        acc = t_args(
            "rs-compile-list-item",
            &[
                ("head", FluentValue::from(acc.as_str())),
                ("next", FluentValue::from(next.as_str())),
            ],
        );
    }
    acc
}

/// "a", "a and b", "a, b and c" (or with "or").
fn list_words(items: &[String], or: bool) -> String {
    match items {
        [] => String::new(),
        [one] => one.clone(),
        [rest @ .., tail] => {
            let head = list_items(rest);
            t_args(
                if or { "rs-compile-list-or" } else { "rs-compile-list-and" },
                &[
                    ("head", FluentValue::from(head.as_str())),
                    ("tail", FluentValue::from(tail.as_str())),
                ],
            )
        }
    }
}

/// Rules and accounts for the engine's tests.
#[cfg(test)]
pub(crate) mod fixtures {
    use super::{compile, CompileInput, Compiled};
    use crate::models::automations::{
        AccountRef, Action, Automations, AutomationPrefs, ChannelRef, Line, Pick, Rule, RunState, Trigger,
    };

    /// The main account's id (and its room).
    pub(crate) const ME: &str = "100";
    /// A linked account's id.
    pub(crate) const ALT: &str = "200";

    pub(crate) fn me() -> AccountRef {
        AccountRef { provider: "twitch".into(), id: ME.into(), login: "me".into(), name: "Me".into() }
    }

    pub(crate) fn alt() -> AccountRef {
        AccountRef { provider: "twitch".into(), id: ALT.into(), login: "myalt".into(), name: "MyAlt".into() }
    }

    /// The registry's accounts: the main and one linked account.
    pub(crate) fn accounts() -> Vec<(String, String)> {
        vec![(ME.into(), "me".into()), (ALT.into(), "myalt".into())]
    }

    pub(crate) fn line(text: &str) -> Line {
        Line { id: String::new(), text: text.to_string() }
    }

    pub(crate) fn reply(text: &str) -> Action {
        Action::Reply { id: "a-reply".into(), texts: vec![line(text)], pick: Pick::Random, thread: false }
    }

    pub(crate) fn send(text: &str) -> Action {
        Action::Send { id: "a-send".into(), to: None, texts: vec![line(text)], pick: Pick::Random }
    }

    pub(crate) fn chat(login: &str, room: &str) -> ChannelRef {
        ChannelRef { id: format!("c-{login}"), key: format!("twitch:{login}"), room_id: room.into(), name: login.into() }
    }

    pub(crate) fn send_to(login: &str, room: &str, text: &str) -> Action {
        Action::Send { id: format!("a-send-{login}"), to: Some(chat(login, room)), texts: vec![line(text)], pick: Pick::Random }
    }

    pub(crate) fn notify(title: &str) -> Action {
        Action::Notify {
            id: "a-notify".into(),
            title: title.into(),
            body: String::new(),
            toast: true,
            system: false,
            sound: None,
            volume: 1.0,
        }
    }

    /// A Live, switched-on rule of the main account in its own channel.
    pub(crate) fn rule(id: &str, when: Trigger, actions: Vec<Action>) -> Rule {
        Rule {
            id: id.into(),
            name: format!("Rule {id}"),
            enabled: true,
            live: true,
            owner: me(),
            send_as: me(),
            when,
            actions,
            ..Rule::default()
        }
    }

    /// A compile with this registry and no profile id.
    pub(crate) fn compiled_for(
        rules: &[Rule],
        run: RunState,
        prefs: &AutomationPrefs,
        accounts: &[(String, String)],
    ) -> Compiled {
        let automations = Automations { run, rules: rules.iter().map(Rule::to_value).collect(), ..Automations::default() };
        compile(&CompileInput { automations: &automations, prefs, own_accounts: accounts, profile_user_id: None, primary_id: None })
    }

    /// A compile of these rules from these account reads.
    pub(crate) fn compiled_accounts(rules: &[Rule], own_accounts: &[(String, String)], profile_user_id: Option<&str>) -> Compiled {
        let automations =
            Automations { run: RunState::On, rules: rules.iter().map(Rule::to_value).collect(), ..Automations::default() };
        compile(&CompileInput { automations: &automations, prefs: &AutomationPrefs::default(), own_accounts, profile_user_id, primary_id: None })
    }

    pub(crate) fn compiled_with(rules: &[Rule], run: RunState) -> Compiled {
        compiled_for(rules, run, &AutomationPrefs::default(), &accounts())
    }
}

#[cfg(test)]
mod tests {
    use super::fixtures::*;
    use super::*;
    use crate::models::automations::AccountRef;
    use crate::services::account_automations::facts::{from_chat, rows};

    fn mention() -> Trigger {
        Trigger::Mention { replies_too: true }
    }

    fn modes(c: &Compiled) -> Vec<Option<Mode>> {
        c.rules.iter().map(|r| r.mode).collect()
    }

    fn says(test: &TextTest, text: &str) -> bool {
        test.matches(&from_chat(&rows::privmsg("m1", "me", ME, "fan", "300", text)).unwrap())
    }

    fn test_of(mode: MatchMode, pattern: &str, cs: bool) -> TextTest {
        TextTest::build(&TextMatch { mode, pattern: pattern.into(), case_sensitive: cs }).unwrap()
    }

    #[test]
    fn your_own_ids_are_the_registry_the_profile_and_every_rules_accounts() {
        let c = compiled_with(&[], RunState::On);
        assert!(c.is_mine(ME) && c.is_mine(ALT));
        assert_eq!(c.login(ALT), Some("myalt"));
        assert!(!c.is_mine("999"));
        // An account nothing names is not yours.
        let alt_only = vec![(ALT.to_string(), "myalt".to_string())];
        assert!(!compiled_accounts(&[], &alt_only, None).is_mine(ME));
        // The profile's id is yours, but runs no rule.
        let profiled = compiled_accounts(&[], &[], Some("400"));
        assert!(profiled.is_mine("400"));
        assert_eq!(profiled.login("400"), None);
        // Every rule's owner and send-as ids are yours, with nothing listed
        // (a sign-in whose registry update failed), and naming an account
        // never signs it in: the rule is still held.
        let mut as_alt = rule("r", mention(), vec![reply("hi")]);
        as_alt.send_as = alt();
        let named = compiled_accounts(&[as_alt], &[], None);
        assert!(named.is_mine(ME) && named.is_mine(ALT));
        assert_eq!(named.rules[0].held.as_deref(), Some("Sign in as @me to run this rule"));
        assert_eq!(named.twitch_ids(), &[ME.to_string(), ALT.to_string()].into_iter().collect::<HashSet<String>>());
        assert!(Compiled::empty().my_ids.is_empty() && Compiled::empty().twitch_ids().is_empty());
        assert_eq!(Compiled::empty().families, 0);
    }

    #[test]
    fn a_kick_id_never_makes_a_twitch_chatter_with_the_same_number_yours() {
        // A Kick rule sends as Kick account 300; Twitch user 300 is a stranger.
        let mut kick = rule("k", mention(), vec![reply("hi")]);
        kick.send_as = AccountRef { provider: "Kick".into(), id: "300".into(), login: "mykick".into(), name: "MyKick".into() };
        let c = compiled_with(&[kick], RunState::On);
        assert!(c.is_mine_on("kick", "300"));
        assert!(!c.is_mine("300"));
        assert!(!c.twitch_ids().contains("300"));
        let chatter = from_chat(&rows::privmsg("m1", "me", ME, "fan", "300", "@me hi")).unwrap();
        assert!(!c.is_mine(&chatter.user_id));
        // The Twitch owner of that rule is still yours on Twitch.
        assert!(c.is_mine(ME) && !c.is_mine_on("kick", ME));
    }

    #[test]
    fn a_linked_accounts_typed_message_never_fires_a_rule() {
        let c = compiled_with(&[rule("r", mention(), vec![reply("hi")])], RunState::On);
        let typed = from_chat(&rows::privmsg("m1", "me", ME, "myalt", ALT, "@me hi")).unwrap();
        assert!(c.is_mine(&typed.user_id));
        let stranger = from_chat(&rows::privmsg("m2", "me", ME, "fan", "300", "@me hi")).unwrap();
        assert!(!c.is_mine(&stranger.user_id));
    }

    #[test]
    fn off_runs_nothing_and_test_or_on_pick_each_rules_mode() {
        let live = rule("r-live", mention(), vec![reply("hi")]);
        let mut test = rule("r-test", mention(), vec![reply("hi")]);
        test.live = false;
        let mut off = rule("r-off", mention(), vec![reply("hi")]);
        off.enabled = false;
        let rules = [live, test, off];
        let c = compiled_with(&rules, RunState::Off);
        assert_eq!(c.families, 0);
        assert_eq!(modes(&c), vec![None, None, None]);
        assert!(c.needed_chats.is_empty());
        assert!(c.chat_index.is_empty());
        let c = compiled_with(&rules, RunState::Test);
        assert_eq!(modes(&c), vec![Some(Mode::Test), Some(Mode::Test), None]);
        assert_eq!(c.families, FAMILY_CHAT);
        assert!(c.live_chats.is_empty());
        let c = compiled_with(&rules, RunState::On);
        assert_eq!(modes(&c), vec![Some(Mode::Live), Some(Mode::Test), None]);
        assert_eq!(c.rules[2].held, None);
        assert_eq!(c.running().count(), 2);
        assert_eq!(c.live_chats, vec!["twitch:me"]);
        // A Notify-only Live rule marks no chat with the dot.
        let c = compiled_with(&[rule("r-note", mention(), vec![notify("x")])], RunState::On);
        assert!(c.live_chats.is_empty() && !c.live_any);
    }

    #[test]
    fn rules_are_indexed_by_the_chats_they_listen_in() {
        let own = rule("r-own", mention(), vec![reply("hi")]);
        let mut these = rule("r-these", mention(), vec![reply("hi")]);
        these.only_if.channels = ChannelScope::These {
            list: vec![
                ChannelRef { id: "c-1".into(), key: "twitch:Friend".into(), room_id: "700".into(), name: "Friend".into() },
                ChannelRef { id: "c-2".into(), key: String::new(), room_id: String::new(), name: "#Other".into() },
            ],
        };
        let mut open = rule("r-open", mention(), vec![reply("hi")]);
        open.only_if.channels = ChannelScope::AnyOpen {};
        let c = compiled_with(&[own, these, open], RunState::On);
        assert_eq!(c.chat_index.get("twitch:me"), Some(&vec![0]));
        assert_eq!(c.chat_index.get("twitch:friend"), Some(&vec![1]));
        assert_eq!(c.chat_index.get("twitch:other"), Some(&vec![1]));
        assert_eq!(c.chat_any, vec![2]);
        let at = |channel: &str, room: &str| from_chat(&rows::privmsg("m1", channel, room, "fan", "300", "hi")).unwrap();
        assert_eq!(c.candidates(&at("me", ME)), vec![0, 2]);
        assert_eq!(c.candidates(&at("friend", "700")), vec![1, 2]);
        assert_eq!(c.candidates(&at("stranger", "800")), vec![2]);
        assert_eq!(c.needed_chats, vec!["me", "friend", "other"]);
        assert!(c.live_any);
        assert_eq!(c.live_chats, vec!["twitch:me", "twitch:friend", "twitch:other"]);
    }

    #[test]
    fn a_rule_whose_account_is_gone_is_held_with_a_reason() {
        let mut gone = rule("r-gone", mention(), vec![reply("hi")]);
        gone.owner = AccountRef { provider: "twitch".into(), id: "900".into(), login: "OldMe".into(), name: "OldMe".into() };
        gone.send_as = gone.owner.clone();
        let mut alt_gone = rule("r-alt", mention(), vec![reply("hi")]);
        alt_gone.send_as = AccountRef { provider: "twitch".into(), id: "901".into(), login: "lostalt".into(), name: "LostAlt".into() };
        let mut as_alt = rule("r-as-alt", mention(), vec![reply("hi")]);
        as_alt.send_as = alt();
        let c = compiled_with(&[gone, alt_gone, as_alt], RunState::On);
        assert_eq!(c.rules[0].held.as_deref(), Some("Sign in as @oldme to run this rule"));
        assert_eq!(c.rules[1].held.as_deref(), Some("Sign in as @lostalt to run this rule"));
        assert_eq!(modes(&c), vec![None, None, Some(Mode::Live)]);
        assert_eq!(c.rules[2].send_as_name, "MyAlt");
        assert_eq!(c.rules[2].send_as_login, "myalt");
    }

    #[test]
    fn a_rule_from_a_newer_build_is_held_and_the_rest_still_run() {
        let automations = Automations {
            run: RunState::On,
            rules: vec![
                serde_json::json!({"id": "r-new", "name": "Future", "when": {"kind": "hype_train"}}),
                rule("r-ok", mention(), vec![reply("hi")]).to_value(),
            ],
            ..Automations::default()
        };
        let c = compile(&CompileInput {
            automations: &automations,
            prefs: &AutomationPrefs::default(),
            own_accounts: &accounts(),
            profile_user_id: None,
            primary_id: None,
        });
        assert_eq!(
            c.unreadable,
            vec![Unreadable { position: 0, id: "r-new".into(), name: "Future".into(), reason: NEWER_BUILD.into() }]
        );
        assert_eq!(c.rules.len(), 1);
        assert_eq!(c.rules[0].position, 1);
        assert_eq!(c.rules[0].mode, Some(Mode::Live));
        assert_eq!(c.chat_index.get("twitch:me"), Some(&vec![0]));
    }

    #[test]
    fn logins_are_refreshed_by_id() {
        let mut stale = rule("r", mention(), vec![reply("hi")]);
        stale.owner.login = "oldname".into();
        let accounts = vec![(ME.to_string(), "NewName".to_string())];
        let c = compiled_for(&[stale], RunState::On, &AutomationPrefs::default(), &accounts);
        assert_eq!(c.rules[0].owner_login, "newname");
        assert_eq!(c.rules[0].own_key, "twitch:newname");
        assert_eq!(c.needed_chats, vec!["newname"]);
        // Listed, but with no login anywhere: the rule asks for a sign-in.
        let nameless = vec![(ME.to_string(), String::new())];
        let mut unnamed = rule("r", mention(), vec![reply("hi")]);
        unnamed.owner.login = String::new();
        let c = compiled_for(&[unnamed], RunState::On, &AutomationPrefs::default(), &nameless);
        assert_eq!(c.rules[0].held.as_deref(), Some("Sign in with this rule's account to run it"));
        assert_eq!(c.rules[0].mode, None);
    }

    #[test]
    fn a_pattern_that_cannot_run_holds_its_rule() {
        let bad = rule(
            "r",
            Trigger::Message { text: TextMatch { mode: MatchMode::Regex, pattern: "(".into(), case_sensitive: false } },
            vec![reply("x")],
        );
        let c = compiled_with(&[bad], RunState::On);
        assert_eq!(c.rules[0].held.as_deref(), Some("This isn't a valid regular expression"));
        assert_eq!(c.rules[0].mode, None);
    }

    #[test]
    fn badge_rules_are_forced_to_your_channel_while_live_with_no_rule_cooldown() {
        let mut raw = rule(
            "r-badge",
            Trigger::BadgeDrop { on: BadgeLeg::Both, link: Default::default(), batch_text: String::new() },
            vec![send("{badge}")],
        );
        raw.only_if.only_live = false;
        raw.only_if.channels = ChannelScope::AnyOpen {};
        raw.limits.rule_cooldown_seconds = 90;
        let c = compiled_with(&[raw], RunState::On);
        let r = &c.rules[0].rule;
        assert!(r.only_if.only_live);
        assert_eq!(r.only_if.channels, ChannelScope::Own {});
        assert_eq!(r.limits.rule_cooldown_seconds, 0);
        assert_eq!(c.families, FAMILY_BADGE);
        assert_eq!(c.badge_rules, vec![0]);
        assert_eq!(c.badge_room_len, ME.len());
        assert_eq!(c.only_live_chats, vec!["me"]);
        assert_eq!(c.live_chats, vec!["twitch:me"]);
        assert!(c.chat_index.is_empty() && c.chat_any.is_empty());
        assert_eq!(c.rules[0].summary, "When a new Twitch badge is announced or can be earned in your channel while you're live: send a message");
    }

    #[test]
    fn people_lists_are_tidied_and_send_as_defaults_to_the_owner() {
        let mut r = rule("r", mention(), vec![reply("hi")]);
        r.send_as = AccountRef::default();
        r.only_if.skip_users = vec![" @NightBot ".into(), String::new()];
        r.only_if.only_users = vec!["@Friend".into()];
        let c = compiled_with(&[r], RunState::On);
        let r = &c.rules[0];
        assert_eq!(r.rule.send_as.id, ME);
        assert_eq!(r.rule.only_if.skip_users, vec!["nightbot"]);
        assert_eq!(r.rule.only_if.only_users, vec!["friend"]);
        assert_eq!(r.send_as_name, "Me");
    }

    #[test]
    fn needed_chats_are_capped_at_fifty() {
        let rules: Vec<Rule> = (0..30)
            .map(|i| {
                let mut r = rule(&format!("r{i}"), mention(), vec![reply("hi")]);
                r.only_if.channels = ChannelScope::These { list: vec![chat(&format!("a{i}"), ""), chat(&format!("b{i}"), "")] };
                r
            })
            .collect();
        let c = compiled_with(&rules, RunState::On);
        assert_eq!(c.needed_chats.len(), MAX_ENGINE_CHATS);
        assert_eq!(c.chat_index.len(), 60);
    }

    #[test]
    fn text_tests_match_by_mode() {
        let any = test_of(MatchMode::AnyWord, "Hello hi", false);
        assert!(says(&any, "well HI there"));
        assert!(!says(&any, "this is high"));
        assert!(says(&any, "hi!") && !says(&any, "chi"));
        let all = test_of(MatchMode::AllWords, "hello world", false);
        assert!(says(&all, "World, hello!") && !says(&all, "hello there"));
        let phrase = test_of(MatchMode::Phrase, "good   morning", false);
        assert!(says(&phrase, "Good morning all") && !says(&phrase, "goodmorning"));
        assert!(says(&test_of(MatchMode::Contains, "ell", false), "HELLO"));
        let starts = test_of(MatchMode::StartsWith, "!lurk", false);
        assert!(says(&starts, "  !LURK now") && !says(&starts, "no !lurk"));
        let exact = test_of(MatchMode::Exact, "gg", false);
        assert!(says(&exact, " GG ") && !says(&exact, "gg wp"));
        // Case-sensitive tests compare as typed.
        let cs = test_of(MatchMode::Contains, "Hi", true);
        assert!(says(&cs, "Hi there") && !says(&cs, "hi there"));
        // A Regex is never lowercased, and is case-insensitive unless asked.
        let re = test_of(MatchMode::Regex, r"^Hi\b", true);
        assert!(says(&re, "Hi all") && !says(&re, "hi all"));
        assert!(says(&test_of(MatchMode::Regex, r"^Hi\b", false), "hi all"));
        // One spelling composed or decomposed matches either way.
        assert!(says(&test_of(MatchMode::AnyWord, "caf\u{e9}", false), "CAFE\u{301} time"));
        // An empty pattern never matches.
        assert!(!says(&test_of(MatchMode::AllWords, "  ", false), "anything"));
        assert!(matches!(test_of(MatchMode::Regex, " ", false), TextTest::Never));
    }

    #[test]
    fn summaries_say_what_a_rule_does() {
        let mut away = rule("r", mention(), vec![reply("hi"), notify("x")]);
        away.only_if.channels = ChannelScope::AnyOpen {};
        away.only_if.only_away = true;
        assert_eq!(
            summarize(&away),
            "When someone mentions you or replies to you in any chat you have open while you're away: reply and notify you"
        );
        let events = rule(
            "e",
            Trigger::ChannelEvent {
                events: vec![EventKind::Sub, EventKind::Resub, EventKind::Raid],
                min_months: 0,
                min_gifts: 0,
                min_viewers: 0,
                min_bits: 0,
            },
            vec![send_to("friend", "700", "x")],
        );
        assert_eq!(summarize(&events), "On a new sub, a resub or a raid in your channel: send a message in #friend");
        let mut words = rule(
            "w",
            Trigger::Message { text: TextMatch { mode: MatchMode::AnyWord, pattern: "hello hi".into(), case_sensitive: false } },
            Vec::new(),
        );
        words.only_if.channels =
            ChannelScope::These { list: vec![chat("a", ""), chat("b", ""), chat("c", ""), chat("d", "")] };
        assert_eq!(summarize(&words), "When a message has any of the words \"hello hi\" in #a, #b, #c and 1 more: nothing yet");
        let mut first = rule("f", Trigger::FirstMessage {}, vec![reply("Welcome")]);
        first.only_if.only_live = true;
        assert_eq!(summarize(&first), "When someone chats for the first time in your channel while you're live: reply");
    }

    #[test]
    fn the_pure_modules_reach_nothing_outside_the_app() {
        let sources = [
            ("activity.rs", include_str!("activity.rs")),
            ("badges.rs", include_str!("badges.rs")),
            ("claims.rs", include_str!("claims.rs")),
            ("compile.rs", include_str!("compile.rs")),
            ("counts.rs", include_str!("counts.rs")),
            ("facts.rs", include_str!("facts.rs")),
            ("guards.rs", include_str!("guards.rs")),
            ("matcher.rs", include_str!("matcher.rs")),
            ("template.rs", include_str!("template.rs")),
            ("templates.rs", include_str!("templates.rs")),
            ("verify.rs", include_str!("verify.rs")),
        ];
        // Built from parts, so this test's own source does not name them.
        let banned = [
            ["Account", "Store"].concat(),
            ["account", "_store::"].concat(),
            ["get", "_token"].concat(),
            ["primary", "("].concat(),
            ["twitch_identity", "_of"].concat(),
            ["user_by", "_login"].concat(),
            ["post", "_json"].concat(),
            ["send_message", "_helix"].concat(),
            ["reqwest", "::"].concat(),
            ["tokio", "::"].concat(),
            ["std::", "fs"].concat(),
            ["tauri", "::"].concat(),
        ];
        // The token verifier alone runs its work under the job's deadline.
        let runtime = ["tokio", "::"].concat();
        for (name, text) in sources {
            for needle in &banned {
                if name == "verify.rs" && *needle == runtime {
                    continue;
                }
                assert!(!text.contains(needle.as_str()), "{name} names {needle}");
            }
        }
    }

    fn live_rule(id: &str, online: bool, friends: &[(&str, &str)]) -> Rule {
        let mut r = rule(id, Trigger::LiveChange { online }, vec![notify("x")]);
        r.only_if.channels = ChannelScope::These { list: friends.iter().map(|(l, room)| chat(l, room)).collect() };
        r
    }

    #[test]
    fn p3_rules_index_apart_from_chat_rules_and_join_no_chat() {
        let follow = rule("f", Trigger::Follow {}, vec![notify("x")]);
        let c = compiled_with(&[follow, live_rule("l", true, &[("friend", "555")])], RunState::On);
        assert_eq!(c.families, FAMILY_OWN | FAMILY_LIVE);
        assert_eq!(c.own_rules, vec![0]);
        assert_eq!(c.live_index.get("twitch:friend"), Some(&vec![1]));
        assert_eq!(c.live_watch, vec!["friend".to_string()]);
        assert!(c.needed_chats.is_empty() && c.chat_any.is_empty() && c.chat_index.is_empty(), "no P3 rule joins or listens in a chat");
        assert!(!c.live_any && c.live_chats.is_empty());
        let off = compiled_with(&[rule("f", Trigger::Follow {}, vec![notify("x")])], RunState::Off);
        assert_eq!(off.families, 0, "Off runs nothing");
        assert!(off.own_rules.is_empty());
    }

    #[test]
    fn an_own_event_rule_that_posts_marks_your_chat_and_an_only_live_one_watches_it() {
        let mut follow = rule("f", Trigger::Follow {}, vec![send("Thanks {user}")]);
        follow.only_if.only_live = true;
        let c = compiled_with(&[follow], RunState::On);
        assert_eq!(c.live_chats, vec!["twitch:me"]);
        assert!(!c.live_any, "a follow rule never says any chat");
        assert_eq!(c.only_live_chats, vec!["me"]);
    }

    #[test]
    fn a_live_change_with_no_channel_is_held() {
        let c = compiled_with(&[live_rule("l", true, &[])], RunState::On);
        assert_eq!(c.rules[0].held.as_deref(), Some("Pick a channel to watch"));
        assert_eq!(c.rules[0].mode, None);
        assert_eq!(c.families, 0);
    }

    #[test]
    fn own_events_and_live_changes_are_candidates_for_their_own_rules_only() {
        use crate::services::account_automations::facts::{from_live, from_own};
        use crate::services::account_automations::own_topics::TopicKind;
        let c = compiled_with(
            &[
                rule("m", mention(), vec![notify("x")]),
                rule("f", Trigger::Follow {}, vec![notify("x")]),
                live_rule("l", true, &[("friend", "555")]),
            ],
            RunState::On,
        );
        let follow = from_own(TopicKind::Follow, &serde_json::json!({ "user_id": "7", "followed_at": "2026-11-13T05:00:00Z" }), ME, "me", 0).unwrap();
        assert_eq!(c.candidates(&follow), vec![1]);
        assert_eq!(c.candidates(&from_live("friend", "555", true, 9, 0)), vec![2]);
        assert!(c.candidates(&from_live("stranger", "9", true, 9, 0)).is_empty());
    }

    #[test]
    fn a_message_rules_highlight_is_collected_with_its_conditions() {
        let hl = Action::Highlight { id: "a-hl".into(), color: "#ff8800".into() };
        let mut r = rule("h", Trigger::Message { text: TextMatch { mode: MatchMode::Contains, pattern: "gg".into(), case_sensitive: false } }, vec![hl.clone()]);
        r.only_if.skip_users = vec!["nightbot".into()];
        let c = compiled_with(&[r.clone()], RunState::On);
        assert_eq!(c.highlights.len(), 1);
        let h = &c.highlights[0];
        assert_eq!((h.rule_id.as_str(), h.color.as_str(), h.channels.as_slice()), ("h", "#ff8800", ["twitch:me".to_string()].as_slice()));
        assert!(h.test.matches_text("well played gg", "well played gg", "well played gg"));
        assert!(!h.test.matches_text("hello", "hello", "hello"));
        assert_eq!(h.skip_users, vec!["nightbot".to_string()]);
        assert!(compiled_with(&[r.clone()], RunState::Off).highlights.is_empty(), "Off clears them");
        r.enabled = false;
        assert!(compiled_with(&[r], RunState::On).highlights.is_empty());
        let on_mention = rule("m", mention(), vec![hl]);
        assert!(compiled_with(&[on_mention], RunState::On).highlights.is_empty(), "only a Message rule highlights");
    }

    #[test]
    fn p3_summaries_read_in_plain_words() {
        assert_eq!(summarize(&rule("f", Trigger::Follow {}, vec![notify("x")])), "When someone follows you: notify you");
        assert_eq!(
            summarize(&live_rule("l", false, &[("a", "1"), ("b", "2")])),
            "When #a or #b go offline: notify you"
        );
        assert_eq!(summarize(&live_rule("l", true, &[])), "When a channel you pick goes live: notify you");
        let speak = Action::Speak { id: "a".into(), text: "hi".into(), on_stream: false };
        assert_eq!(summarize(&rule("p", Trigger::PollStarted {}, vec![speak])), "When you start a poll: say it out loud");
    }

    // ---- P2 (S11.1-P2 E18e) ----------------------------------------------------------------

    fn compiled_main(rules: &[Rule], primary: Option<&str>) -> Compiled {
        compiled_main_with(rules, primary, &[])
    }

    fn compiled_main_with(rules: &[Rule], primary: Option<&str>, platforms: &[PlatformId]) -> Compiled {
        let automations = Automations { run: RunState::On, rules: rules.iter().map(Rule::to_value).collect(), ..Automations::default() };
        let input = CompileInput {
            automations: &automations,
            prefs: &AutomationPrefs::default(),
            own_accounts: &accounts(),
            profile_user_id: None,
            primary_id: primary,
        };
        compile_with(&input, platforms)
    }

    fn timeout_action() -> Action {
        Action::Timeout { id: "a-t".into(), seconds: 600, reason: String::new() }
    }

    fn whisper_reply_rule(id: &str) -> Rule {
        rule(id, Trigger::Whisper { text: None }, vec![reply("got it")])
    }

    #[test]
    fn whisper_and_timed_rules_stay_out_of_the_chat_index() {
        let timer = rule("t", Trigger::Timer { every_seconds: 900, min_messages: 0 }, vec![send("hello chat")]);
        let c = compiled_main(&[timer, whisper_reply_rule("w")], Some(ME));
        assert_eq!(c.timed_rules, vec![0]);
        assert_eq!(c.whisper_rules, vec![1]);
        assert!(c.chat_index.is_empty() && c.chat_any.is_empty(), "neither listens to a chat row");
        let facts = from_chat(&rows::privmsg("m1", "me", ME, "fan", "300", "hello")).unwrap();
        assert!(c.candidates(&facts).is_empty(), "a Timer rule is never a candidate of a chat row");
    }

    #[test]
    fn a_command_rule_whose_send_as_is_not_the_primary_is_held_with_the_text() {
        let mut command = rule("c", mention(), vec![Action::Command { id: "a-c".into(), line: "/slowoff".into() }]);
        command.send_as = alt();
        let held = compiled_main(&[command.clone()], Some(ME));
        assert_eq!(held.rules[0].held.as_deref(), Some("Waiting for @myalt to be your main account"));
        assert!(held.rules[0].mode.is_none());
        let fine = compiled_main(&[command], Some(ALT));
        assert_eq!(fine.rules[0].held, None, "the same rule with its account as the primary runs");
        // A Reply-only rule never needs the main account.
        let mut reply_only = rule("r", mention(), vec![reply("hi")]);
        reply_only.send_as = alt();
        assert_eq!(compiled_main(&[reply_only.clone()], Some(ME)).rules[0].held, None);
        assert_eq!(compiled_main(&[reply_only], None).rules[0].held, None);
        // With no primary known, the main-account features wait.
        let mut timeout = rule("t", mention(), vec![timeout_action()]);
        timeout.send_as = me();
        assert!(compiled_main(&[timeout], None).rules[0].held.as_deref().is_some_and(|w| w.ends_with("to be your main account")));
    }

    #[test]
    fn a_whisper_trigger_reads_the_owner() {
        let mut w = whisper_reply_rule("w");
        w.owner = alt();
        w.send_as = me();
        let held = compiled_main(&[w.clone()], Some(ME));
        assert_eq!(held.rules[0].held.as_deref(), Some("Waiting for @myalt to be your main account"), "the owner reads the whispers, not send_as");
        assert_eq!(compiled_main(&[w], Some(ALT)).rules[0].held, None);
    }

    #[test]
    fn a_bad_expression_holds_the_rule() {
        let mut r = rule("e", mention(), vec![reply("hi")]);
        r.only_if.expression = Some("author.subbed &&".into());
        let c = compiled_main(&[r], Some(ME));
        assert!(c.rules[0].held.is_some(), "an expression that does not compile holds its rule");
        assert!(c.rules[0].mode.is_none() && c.rules[0].filter.is_none());
        let mut good = rule("g", mention(), vec![reply("hi")]);
        good.only_if.expression = Some("author.subbed".into());
        let c = compiled_main(&[good], Some(ME));
        assert_eq!(c.rules[0].held, None);
        assert!(c.rules[0].filter.is_some());
    }

    #[test]
    fn expressions_flag_is_set_only_for_running_chat_rules() {
        let with = |mut r: Rule| {
            r.only_if.expression = Some("author.subbed".into());
            r
        };
        assert!(compiled_main(&[with(rule("a", mention(), vec![reply("hi")]))], Some(ME)).expressions);
        let mut off = with(rule("b", mention(), vec![reply("hi")]));
        off.enabled = false;
        assert!(!compiled_main(&[off], Some(ME)).expressions, "a switched-off rule keeps no row");
        let timer = with(rule("c", Trigger::Timer { every_seconds: 900, min_messages: 0 }, vec![send("hi")]));
        assert!(!compiled_main(&[timer], Some(ME)).expressions, "a Timer rule judges no chat row");
        assert!(!compiled_main(&[with(whisper_reply_rule("d"))], Some(ME)).expressions);
        assert!(!compiled_main(&[rule("e", mention(), vec![reply("hi")])], Some(ME)).expressions, "no expression, no flag");
    }

    #[test]
    fn summaries_name_the_p2_kinds() {
        let whisper = summarize(&whisper_reply_rule("w"));
        assert!(whisper.starts_with("When someone you've whispered with whispers you") && whisper.ends_with(": reply"), "{whisper}");
        let timer = summarize(&rule("t", Trigger::Timer { every_seconds: 900, min_messages: 0 }, vec![send("x")]));
        assert_eq!(timer, "Every 15 minutes in your channel: send a message");
        let clock = summarize(&rule("c", Trigger::Clock { at: " 19:30 ".into(), days: vec![] }, vec![send("x")]));
        assert_eq!(clock, "At 19:30 in your channel: send a message");
        let uptime = summarize(&rule("u", Trigger::Uptime { seconds: 3600, late_ok: false }, vec![send("x")]));
        assert_eq!(uptime, "When the stream reaches 1 hour in your channel: send a message");
        let delay = summarize(&rule("d", Trigger::Delay { seconds: 60 }, vec![send("x")]));
        assert_eq!(delay, "1 minute after the chat opens in your channel: send a message");
        let actions = vec![
            Action::Command { id: "a1".into(), line: " /slowoff ".into() },
            Action::Delete { id: "a2".into() },
            Action::Pin { id: "a3".into(), seconds: None },
            Action::Announce { id: "a4".into(), text: "hi".into(), color: "primary".into() },
            Action::Shoutout { id: "a5".into() },
            Action::Wait { id: "a6".into(), seconds: 5 },
            Action::Log { id: "a7".into(), to_file: false },
        ];
        assert_eq!(
            summarize(&rule("m", mention(), actions)),
            "When someone mentions you or replies to you in your channel: run /slowoff, delete the message, pin the message, announce, shout them out, wait 5 seconds and log it"
        );
        assert_eq!(
            summarize(&rule("o", mention(), vec![timeout_action()])),
            "When someone mentions you or replies to you in your channel: time them out for 10 minutes"
        );
    }

    #[test]
    fn main_account_hold_skips_a_kick_actor() {
        let kick = AccountRef { provider: "kick".into(), id: "5001".into(), login: "mykick".into(), name: "MyKick".into() };
        let mut r = rule("k", mention(), vec![timeout_action()]);
        r.send_as = kick.clone();
        r.only_if.platforms = vec![crate::models::automations::Platform::Kick];
        let connected = [PlatformId { provider: "kick".into(), id: "5001".into(), login: "mykick".into() }];
        for primary in [None, Some(ME), Some(ALT)] {
            let c = compiled_main_with(&[r.clone()], primary, &connected);
            assert_eq!(c.rules[0].held, None, "a Kick actor never asks the Twitch primary ({primary:?})");
            assert!(c.rules[0].mode.is_some());
        }
        // With no Kick account connected the only hold is the Kick account's own words.
        let none = compiled_main_with(&[r], Some(ME), &[]);
        assert_eq!(none.rules[0].held.as_deref(), Some("Connect Kick to run this rule"));
    }
}
