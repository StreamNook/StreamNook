//! Does a rule fire for a row: the one matcher behind live chat, badge drops
//! and Try it.
//!
//! Pure over the compiled rules, the row's facts and a context (this
//! device's away and the local time). With `trace` on, every condition is
//! checked and explained (Try it); with it off, the first failure ends the
//! rule (the live path). Whether the stream is live, whether a chat is open in
//! a window and which stream you are watching are checked by the executor
//! when the rule acts, never here.

use chrono::{Datelike, NaiveDateTime, Timelike};
use serde::Serialize;
use sn_i18n::FluentValue;

use super::badges;
use super::compile::{Compiled, CompiledRule};
use super::facts::{Facts, OwnKind, RowKind};
use crate::models::automations::{parse_hhmm, Away, ChannelScope, EventKind, Hours, Trigger, Weekday};
use crate::services::chat_rules::mentions_login;
use crate::services::i18n::{t, t_args};

/// The local time a rule's hours are judged at.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct LocalTime {
    /// Minutes past local midnight.
    pub minute: u32,
    pub weekday: Weekday,
}

impl LocalTime {
    pub fn from_naive(t: NaiveDateTime) -> LocalTime {
        LocalTime { minute: t.hour() * 60 + t.minute(), weekday: weekday_of(t.weekday()) }
    }
}

fn weekday_of(day: chrono::Weekday) -> Weekday {
    match day {
        chrono::Weekday::Mon => Weekday::Mon,
        chrono::Weekday::Tue => Weekday::Tue,
        chrono::Weekday::Wed => Weekday::Wed,
        chrono::Weekday::Thu => Weekday::Thu,
        chrono::Weekday::Fri => Weekday::Fri,
        chrono::Weekday::Sat => Weekday::Sat,
        chrono::Weekday::Sun => Weekday::Sun,
    }
}

fn day_before(day: Weekday) -> Weekday {
    match day {
        Weekday::Mon => Weekday::Sun,
        Weekday::Tue => Weekday::Mon,
        Weekday::Wed => Weekday::Tue,
        Weekday::Thu => Weekday::Wed,
        Weekday::Fri => Weekday::Thu,
        Weekday::Sat => Weekday::Fri,
        Weekday::Sun => Weekday::Sat,
    }
}

/// What the matcher reads besides the row.
pub struct Ctx<'a> {
    /// This device's away, if set.
    pub away: Option<&'a Away>,
    pub local: LocalTime,
    /// Explain every condition (Try it) instead of stopping at the first miss.
    pub trace: bool,
}

/// One condition, explained.
#[derive(Serialize, Clone, Debug, PartialEq, Eq)]
pub struct Trace {
    pub step: String,
    pub ok: bool,
    pub detail: String,
}

/// One rule's answer for one row.
#[derive(Serialize, Clone, Debug, PartialEq, Eq)]
pub struct Verdict {
    /// Index into `Compiled::rules`.
    pub rule: usize,
    pub rule_id: String,
    pub fired: bool,
    /// The first condition that missed.
    pub reason: Option<String>,
    /// Every condition, when traced.
    pub trace: Vec<Trace>,
}

struct Run<'v> {
    v: &'v mut Verdict,
    trace: bool,
}

impl Run<'_> {
    /// Record one condition. False when the rule is done: it missed and
    /// nothing is being traced.
    fn check(&mut self, step: String, ok: bool, pass: impl FnOnce() -> String, fail: impl FnOnce() -> String) -> bool {
        if ok {
            if self.trace {
                self.v.trace.push(Trace { step, ok: true, detail: pass() });
            }
            return true;
        }
        let why = fail();
        if self.trace {
            self.v.trace.push(Trace { step, ok: false, detail: why.clone() });
        }
        if self.v.reason.is_none() {
            self.v.reason = Some(why);
        }
        self.v.fired = false;
        self.trace
    }
}

/// The verdicts of the running rules the row can reach, in rule order.
pub fn evaluate(compiled: &Compiled, facts: &Facts, ctx: &Ctx) -> Vec<Verdict> {
    compiled.candidates(facts).into_iter().map(|i| evaluate_rule(compiled, i, facts, ctx)).collect()
}

/// Try it: every rule, running or not, wherever it listens.
pub fn try_all(compiled: &Compiled, facts: &Facts, ctx: &Ctx) -> Vec<Verdict> {
    (0..compiled.rules.len()).map(|i| evaluate_rule(compiled, i, facts, ctx)).collect()
}

pub fn evaluate_rule(compiled: &Compiled, index: usize, facts: &Facts, ctx: &Ctx) -> Verdict {
    let cr = &compiled.rules[index];
    let mut verdict = Verdict { rule: index, rule_id: cr.rule.id.clone(), fired: true, reason: None, trace: Vec::new() };
    let mut run = Run { v: &mut verdict, trace: ctx.trace };
    check_rule(cr, facts, ctx, &mut run);
    verdict
}

fn check_rule(cr: &CompiledRule, facts: &Facts, ctx: &Ctx, run: &mut Run) {
    let rule = &cr.rule;
    let when = trigger_fit(cr, facts);
    let when_ok = when.is_ok();
    if !run.check(
        t("rs-matcher-step-when"),
        when_ok,
        || when.as_ref().ok().cloned().unwrap_or_default(),
        || when.as_ref().err().cloned().unwrap_or_default(),
    ) {
        return;
    }
    if matches!(facts.kind, RowKind::Message | RowKind::Notice) {
        let partner_ok = !facts.shared_partner || rule.only_if.shared_chat;
        if !run.check(
            t("rs-matcher-step-shared-chat"),
            partner_ok,
            || t(if facts.shared_partner { "rs-matcher-from-partner-chat" } else { "rs-matcher-from-this-chat" }),
            || t("rs-matcher-partner-excluded"),
        ) {
            return;
        }
        let channels = channel_fit(cr, facts);
        let channels_ok = channels.is_ok();
        if !run.check(
            t("rs-matcher-step-channels"),
            channels_ok,
            || channels.as_ref().ok().cloned().unwrap_or_default(),
            || channels.as_ref().err().cloned().unwrap_or_default(),
        ) {
            return;
        }
        let roles = &rule.only_if.roles;
        // A rule made from a "mods" reminder keeps the reminder's reading: a lead
        // moderator (badged lead_moderator only) does not pass.
        let role_ok = super::facts::role_passes(&rule.only_if, facts);
        if !run.check(
            t("rs-matcher-step-from"),
            role_ok,
            || t(if roles.is_empty() { "rs-matcher-anyone" } else { "rs-matcher-role-matches" }),
            || t("rs-matcher-role-mismatch"),
        ) {
            return;
        }
        let login = facts.user_login.as_str();
        let skipped = rule.only_if.skip_users.iter().any(|u| u == login);
        if !run.check(
            t("rs-matcher-step-skip"),
            !skipped,
            || t("rs-matcher-not-on-skip-list"),
            || t_args("rs-matcher-on-skip-list", &[("login", FluentValue::from(login))]),
        ) {
            return;
        }
        let only = &rule.only_if.only_users;
        let listed = only.is_empty() || only.iter().any(|u| u == login);
        if !run.check(
            t("rs-matcher-step-only"),
            listed,
            || t(if only.is_empty() { "rs-matcher-anyone" } else { "rs-matcher-on-rule-list" }),
            || t_args("rs-matcher-not-on-rule-list", &[("login", FluentValue::from(login))]),
        ) {
            return;
        }
    }
    if let (Some(program), Some(message)) = (&cr.filter, &facts.message) {
        let mentioned = cr.owner_login.is_empty() == false && mentions_login(&facts.text, &cr.owner_login);
        if !run.check(
            t("rs-matcher-step-expression"),
            program.matches(message, mentioned),
            || t("rs-matcher-expression-holds"),
            || t("rs-matcher-expression-fails"),
        ) {
            return;
        }
    } else if cr.filter.is_some() && run.trace {
        run.v.trace.push(Trace {
            step: t("rs-matcher-step-expression"),
            ok: true,
            detail: t("rs-matcher-expression-real-row"),
        });
    }
    if rule.only_if.only_away
        && !run.check(
            t("rs-matcher-step-away"),
            ctx.away.is_some(),
            || t("rs-matcher-away-on-device"),
            || t("rs-matcher-not-away-on-device"),
        )
    {
        return;
    }
    if let Some(hours) = &rule.only_if.hours {
        if !run.check(
            t("rs-matcher-step-hours"),
            in_hours(hours, ctx.local),
            || {
                t_args(
                    "rs-matcher-inside-hours",
                    &[
                        ("from", FluentValue::from(hours.from.as_str())),
                        ("to", FluentValue::from(hours.to.as_str())),
                    ],
                )
            },
            || {
                t_args(
                    "rs-matcher-outside-hours",
                    &[
                        ("from", FluentValue::from(hours.from.as_str())),
                        ("to", FluentValue::from(hours.to.as_str())),
                    ],
                )
            },
        ) {
            return;
        }
    }
    if rule.only_if.only_live && run.trace {
        run.v.trace.push(Trace {
            step: t("rs-matcher-step-live"),
            ok: true,
            detail: t("rs-matcher-checked-when-acts"),
        });
    }
}

fn trigger_fit(cr: &CompiledRule, facts: &Facts) -> Result<String, String> {
    let rule = &cr.rule;
    let chat_row = facts.kind == RowKind::Message;
    match &rule.when {
        Trigger::Message { .. } => {
            if !chat_row {
                return Err(t("rs-matcher-not-a-message"));
            }
            if cr.test.matches(facts) {
                Ok(t("rs-matcher-message-matches"))
            } else {
                Err(t("rs-matcher-message-mismatch"))
            }
        }
        Trigger::Mention { replies_too } => {
            if !chat_row {
                return Err(t("rs-matcher-not-a-message"));
            }
            let (login, id) = mention_identity(cr, facts);
            if login.is_empty() {
                return Err(t("rs-matcher-doesnt-mention-you"));
            }
            if mentions_login(&facts.text, &login) {
                return Ok(t("rs-matcher-mentions-you"));
            }
            if *replies_too && !facts.reply_parent_user_id.is_empty() && facts.reply_parent_user_id == id {
                return Ok(t("rs-matcher-replies-to-you"));
            }
            Err(t_args("rs-matcher-doesnt-mention-login", &[("login", FluentValue::from(login.as_str()))]))
        }
        Trigger::FirstMessage {} => {
            if !chat_row {
                return Err(t("rs-matcher-not-a-message"));
            }
            if facts.shared_partner {
                return Err(t("rs-matcher-partner-events"));
            }
            if facts.first_message {
                Ok(t("rs-matcher-first-message"))
            } else {
                Err(t("rs-matcher-not-first-message"))
            }
        }
        Trigger::ChannelEvent { events, min_months, min_gifts, min_viewers, min_bits } => {
            if facts.kind == RowKind::Badge {
                return Err(t("rs-matcher-not-an-event"));
            }
            if facts.shared_partner {
                return Err(t("rs-matcher-partner-events"));
            }
            let Some(event) = &facts.event else {
                return Err(t("rs-matcher-not-an-event"));
            };
            if !events.contains(&event.kind) {
                return Err(t("rs-matcher-not-rule-event"));
            }
            let min_miss = match event.kind {
                EventKind::Sub | EventKind::Resub if event.months < *min_months => Some(t_args(
                    "rs-matcher-fewer-months",
                    &[("count", FluentValue::from(i64::from(*min_months)))],
                )),
                EventKind::Gift | EventKind::GiftBomb if event.gifts < *min_gifts => Some(t_args(
                    "rs-matcher-fewer-gifted-subs",
                    &[("count", FluentValue::from(i64::from(*min_gifts)))],
                )),
                EventKind::Raid if event.viewers < *min_viewers => Some(t_args(
                    "rs-matcher-fewer-viewers",
                    &[("count", FluentValue::from(i64::from(*min_viewers)))],
                )),
                EventKind::Cheer if event.bits < *min_bits => Some(t_args(
                    "rs-matcher-fewer-bits",
                    &[("count", FluentValue::from(i64::from(*min_bits)))],
                )),
                // No amount to reach: a kind in the rule's list fires.
                _ => None,
            };
            if let Some(reason) = min_miss {
                Err(reason)
            } else {
                Ok(t("rs-matcher-one-of-rule-events"))
            }
        }
        Trigger::BadgeDrop { on, .. } => match &facts.badge {
            Some(seen) if badges::wants(*on, seen) => Ok(t("rs-matcher-badge-news-matches")),
            Some(_) => Err(t("rs-matcher-badge-news-mismatch")),
            None => Err(t("rs-matcher-not-badge-drop")),
        },
        Trigger::Whisper { text } => {
            if facts.kind != RowKind::Whisper {
                return Err(t("rs-matcher-not-whisper"));
            }
            match text.as_ref().filter(|t| !t.pattern.trim().is_empty()) {
                None => Ok(t("rs-matcher-a-whisper")),
                Some(_) if cr.test.matches(facts) => Ok(t("rs-matcher-whisper-matches")),
                Some(_) => Err(t("rs-matcher-whisper-mismatch")),
            }
        }
        Trigger::Timer { .. } | Trigger::Clock { .. } | Trigger::Uptime { .. } | Trigger::Delay { .. } => {
            if facts.kind == RowKind::Timed {
                Ok(t("rs-matcher-its-time"))
            } else {
                Err(t("rs-matcher-not-timed-fire"))
            }
        }
        Trigger::Follow {} => own_fit(cr, facts, |k| matches!(k, OwnKind::Follow), || t("rs-matcher-someone-followed")),
        Trigger::RewardRedeemed { reward_id } => {
            let ok = own_fit(cr, facts, |k| matches!(k, OwnKind::Reward), || t("rs-matcher-reward-redeemed"))?;
            let wanted = reward_id.as_deref().map(str::trim).filter(|r| !r.is_empty());
            match (wanted, &facts.own) {
                (Some(want), Some(own)) if own.reward_id != want => Err(t("rs-matcher-not-watched-reward")),
                _ => Ok(ok),
            }
        }
        Trigger::PollStarted {} => own_fit(cr, facts, |k| matches!(k, OwnKind::Poll), || t("rs-matcher-started-poll")),
        Trigger::PredictionStarted {} => own_fit(
            cr,
            facts,
            |k| matches!(k, OwnKind::Prediction),
            || t("rs-matcher-started-prediction"),
        ),
        Trigger::LiveChange { online } => match facts.own.as_ref().map(|o| o.kind) {
            Some(OwnKind::Live { online: seen }) if seen == *online => {
                Ok(t(if *online { "rs-matcher-channel-went-live" } else { "rs-matcher-channel-went-offline" }))
            }
            Some(OwnKind::Live { .. }) => Err(t("rs-matcher-other-live-change")),
            _ => Err(t("rs-matcher-not-live-change")),
        },
    }
}

/// An own-channel event of the kind `want` in this rule's owner's channel.
fn own_fit(
    cr: &CompiledRule,
    facts: &Facts,
    want: impl Fn(&OwnKind) -> bool,
    ok: impl FnOnce() -> String,
) -> Result<String, String> {
    let Some(own) = &facts.own else {
        return Err(t("rs-matcher-not-your-channel-event"));
    };
    if !want(&own.kind) {
        return Err(t("rs-matcher-not-this-event-kind"));
    }
    if own.owner_id != cr.rule.owner.id {
        return Err(t("rs-matcher-not-this-account-channel"));
    }
    Ok(ok())
}

/// The platform of a row: the part of its chat key before the colon.
fn row_platform(facts: &Facts) -> &str {
    facts.channel_key.split_once(':').map_or("twitch", |(provider, _)| provider)
}

/// Who a Mention means on this row's platform: the Twitch owner on Twitch,
/// the identity you hold there elsewhere (its chat id and its login).
fn mention_identity(cr: &CompiledRule, facts: &Facts) -> (String, String) {
    let provider = row_platform(facts);
    if provider == "twitch" {
        return (cr.owner_login.clone(), cr.rule.owner.id.clone());
    }
    cr.identities
        .iter()
        .find(|i| i.provider == provider)
        .map(|i| (i.login.trim().trim_start_matches('@').to_lowercase(), i.id.clone()))
        .unwrap_or_default()
}

fn channel_fit(cr: &CompiledRule, facts: &Facts) -> Result<String, String> {
    let platform = row_platform(facts);
    if !cr.rule.only_if.platforms.iter().any(|p| p.as_str() == platform) {
        return Err(t("rs-matcher-not-rule-platform"));
    }
    match &cr.rule.only_if.channels {
        ChannelScope::Own {} => {
            if cr.own_keys.contains(&facts.channel_key) || (!cr.own_key.is_empty() && facts.channel_key == cr.own_key) {
                Ok(t("rs-matcher-your-channel"))
            } else {
                Err(t("rs-matcher-not-your-channel"))
            }
        }
        ChannelScope::These { .. } => {
            if cr.these_keys.iter().any(|k| *k == facts.channel_key) {
                Ok(t("rs-matcher-one-of-rule-channels"))
            } else {
                Err(t("rs-matcher-not-rule-channel"))
            }
        }
        ChannelScope::AnyOpen {} => Ok(t("rs-matcher-any-open-chat")),
        ChannelScope::Watching {} => Ok(t("rs-matcher-watching-stream")),
    }
}

/// Whether the local time is inside a rule's hours. `to` before `from`
/// crosses midnight, and the hours after midnight belong to the day they
/// started on (Friday 22:00 to 02:00 covers Saturday 01:30). Equal times mean
/// all day; no days means every day. Hours that cannot be read never hold a
/// rule back (saving refuses them).
pub fn in_hours(hours: &Hours, local: LocalTime) -> bool {
    let (Some(from), Some(to)) = (parse_hhmm(&hours.from), parse_hhmm(&hours.to)) else {
        return true;
    };
    let m = local.minute;
    let day = if from == to {
        Some(local.weekday)
    } else if from < to {
        (m >= from && m < to).then_some(local.weekday)
    } else if m >= from {
        Some(local.weekday)
    } else if m < to {
        Some(day_before(local.weekday))
    } else {
        None
    };
    match day {
        Some(day) => hours.days.is_empty() || hours.days.contains(&day),
        None => false,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::automations::{BadgeLeg, BadgeLink, ChannelScope, MatchMode, Rule, RunState, SenderRole, TextMatch};
    use crate::services::account_automations::badges::{BadgeInfo, BadgePhase, BadgeSeen, Presence};
    use crate::services::account_automations::compile::fixtures::{chat, compiled_with, notify, reply, rule, send, ME};
    use crate::services::account_automations::facts::{from_badge, from_chat, rows};

    fn noon() -> LocalTime {
        LocalTime { minute: 12 * 60, weekday: Weekday::Wed }
    }

    fn ctx() -> Ctx<'static> {
        Ctx { away: None, local: noon(), trace: false }
    }

    fn row(text: &str) -> Facts {
        from_chat(&rows::privmsg("m1", "me", ME, "fan", "300", text)).unwrap()
    }

    fn notice(msg_id: &str, params: &[(&str, &str)]) -> Facts {
        from_chat(&rows::usernotice("n1", "me", ME, "fan", "300", msg_id, params)).unwrap()
    }

    fn fires_in(r: Rule, facts: &Facts, ctx: &Ctx) -> bool {
        let c = compiled_with(&[r], RunState::On);
        evaluate_rule(&c, 0, facts, ctx).fired
    }

    fn fires(r: Rule, facts: &Facts) -> bool {
        fires_in(r, facts, &ctx())
    }

    fn mention(replies_too: bool) -> Rule {
        rule("r", Trigger::Mention { replies_too }, vec![reply("hi")])
    }

    fn events(kinds: Vec<EventKind>) -> Rule {
        rule(
            "r",
            Trigger::ChannelEvent { events: kinds, min_months: 0, min_gifts: 0, min_viewers: 0, min_bits: 0 },
            vec![reply("thanks")],
        )
    }

    #[test]
    fn message_rules_read_chat_messages_only() {
        let r = rule(
            "r",
            Trigger::Message { text: TextMatch { mode: MatchMode::AnyWord, pattern: "hello".into(), case_sensitive: false } },
            vec![reply("hi")],
        );
        assert!(fires(r.clone(), &row("well Hello there")));
        assert!(!fires(r.clone(), &row("goodbye")));
        assert!(!fires(r, &notice("resub", &[])));
    }

    #[test]
    fn mentions_follow_the_owners_current_login_and_replies_their_id() {
        // The stored login is stale; the compile reads the current one by id.
        let mut r = mention(true);
        r.owner.login = "oldname".into();
        assert!(fires(r.clone(), &row("hey @Me!")));
        assert!(!fires(r.clone(), &row("hey @oldname")));
        assert!(!fires(r.clone(), &row("hey @meme")));
        let mut reply_row = row("sure thing");
        reply_row.reply_parent_user_id = ME.into();
        assert!(fires(r.clone(), &reply_row));
        assert!(!fires(mention(false), &reply_row));
        let mut to_other = row("sure");
        to_other.reply_parent_user_id = "555".into();
        assert!(!fires(r, &to_other));
    }

    #[test]
    fn first_messages_fire_but_never_from_a_partner() {
        let r = rule("r", Trigger::FirstMessage {}, vec![reply("Welcome")]);
        let mut first = row("hi all");
        first.first_message = true;
        assert!(fires(r.clone(), &first));
        assert!(!fires(r.clone(), &row("hi again")));
        let mut partner = first.clone();
        partner.shared_partner = true;
        let mut sharing = r;
        sharing.only_if.shared_chat = true;
        assert!(!fires(sharing, &partner));
    }

    #[test]
    fn channel_events_match_their_kinds_and_thresholds() {
        let mut subs = events(vec![EventKind::Sub, EventKind::Resub]);
        if let Trigger::ChannelEvent { min_months, .. } = &mut subs.when {
            *min_months = 6;
        }
        assert!(fires(subs.clone(), &notice("resub", &[("msg-param-cumulative-months", "12")])));
        assert!(!fires(subs.clone(), &notice("resub", &[("msg-param-cumulative-months", "3")])));
        assert!(!fires(subs, &notice("raid", &[("msg-param-viewerCount", "500")])));

        let mut raids = events(vec![EventKind::Raid]);
        if let Trigger::ChannelEvent { min_viewers, .. } = &mut raids.when {
            *min_viewers = 10;
        }
        assert!(fires(raids.clone(), &notice("raid", &[("msg-param-viewerCount", "10")])));
        assert!(!fires(raids, &notice("raid", &[("msg-param-viewerCount", "9")])));

        // A gift bomb is thanked once, never per gifted sub.
        let gifts = events(vec![EventKind::Gift, EventKind::GiftBomb]);
        assert!(fires(gifts.clone(), &notice("submysterygift", &[("msg-param-mass-gift-count", "5")])));
        assert!(!fires(gifts.clone(), &notice("subgift", &[("msg-param-community-gift-id", "77")])));
        assert!(fires(gifts.clone(), &notice("subgift", &[])));
        assert!(fires(events(vec![EventKind::Announcement]), &notice("announcement", &[])));

        // A cheer is a chat message with bits.
        let mut cheers = events(vec![EventKind::Cheer]);
        if let Trigger::ChannelEvent { min_bits, .. } = &mut cheers.when {
            *min_bits = 100;
        }
        let cheer = |bits: u32| {
            let mut m = rows::privmsg("c1", "me", ME, "fan", "300", "Cheer");
            m.metadata.bits_amount = Some(bits);
            from_chat(&m).unwrap()
        };
        assert!(fires(cheers.clone(), &cheer(500)));
        assert!(!fires(cheers, &cheer(50)));

        // A partner's notice never starts an event rule, even with Shared Chat on.
        let mut shared = gifts.clone();
        shared.only_if.shared_chat = true;
        shared.only_if.channels = ChannelScope::AnyOpen {};
        let partner = from_chat(&rows::shared(
            rows::usernotice("n2", "partner", "600", "fan", "300", "submysterygift", &[("msg-param-mass-gift-count", "5")]),
            "n-origin",
            "500",
        ))
        .unwrap();
        assert!(!fires(shared, &partner));
        // An event rule never fires on a plain message.
        assert!(!fires(gifts, &row("hello")));
    }

    #[test]
    fn channels_own_these_and_any_open() {
        let own = mention(false);
        let elsewhere = from_chat(&rows::privmsg("m2", "friend", "700", "fan", "300", "@me hi")).unwrap();
        assert!(fires(own.clone(), &row("@me hi")));
        assert!(!fires(own.clone(), &elsewhere));
        let mut these = own.clone();
        these.only_if.channels = ChannelScope::These { list: vec![chat("friend", "700")] };
        assert!(fires(these.clone(), &elsewhere));
        assert!(!fires(these, &row("@me hi")));
        let mut open = own;
        open.only_if.channels = ChannelScope::AnyOpen {};
        assert!(fires(open.clone(), &elsewhere) && fires(open, &row("@me hi")));
    }

    #[test]
    fn roles_and_people_lists() {
        let plain = row("@me hi");
        let mut m = rows::privmsg("m3", "me", ME, "amod", "301", "@me hi");
        m.badges = vec![rows::badge("moderator"), rows::badge("subscriber")];
        let modrow = from_chat(&m).unwrap();

        let mut mods = mention(false);
        mods.only_if.roles = vec![SenderRole::Moderator, SenderRole::Broadcaster];
        assert!(fires(mods.clone(), &modrow) && !fires(mods, &plain));
        let mut viewers = mention(false);
        viewers.only_if.roles = vec![SenderRole::Viewer];
        assert!(fires(viewers.clone(), &plain) && !fires(viewers, &modrow));
        assert!(fires(mention(false), &plain) && fires(mention(false), &modrow));

        let mut skip = mention(false);
        skip.only_if.skip_users = vec!["@Fan".into()];
        assert!(!fires(skip.clone(), &plain) && fires(skip, &modrow));
        let mut only = mention(false);
        only.only_if.only_users = vec!["amod".into()];
        assert!(fires(only.clone(), &modrow) && !fires(only, &plain));
    }

    #[test]
    fn away_rules_answer_only_while_this_device_is_away() {
        let mut r = mention(false);
        r.only_if.only_away = true;
        assert!(!fires(r.clone(), &row("@me hi")));
        let away = Away { message: "brb".into(), since_ms: 0 };
        assert!(fires_in(r, &row("@me hi"), &Ctx { away: Some(&away), local: noon(), trace: false }));
    }

    #[test]
    fn hours_cross_midnight_and_count_the_day_they_started() {
        let at = |h: u32, m: u32, weekday: Weekday| LocalTime { minute: h * 60 + m, weekday };
        let night = Hours { from: "22:00".into(), to: "02:00".into(), days: vec![Weekday::Fri] };
        assert!(in_hours(&night, at(23, 0, Weekday::Fri)));
        assert!(in_hours(&night, at(1, 30, Weekday::Sat)));
        assert!(!in_hours(&night, at(2, 0, Weekday::Sat)));
        assert!(!in_hours(&night, at(1, 30, Weekday::Fri)));
        assert!(!in_hours(&night, at(23, 0, Weekday::Sat)));
        assert!(!in_hours(&night, at(12, 0, Weekday::Fri)));
        let day = Hours { from: "09:00".into(), to: "17:00".into(), days: Vec::new() };
        assert!(in_hours(&day, at(9, 0, Weekday::Sun)));
        assert!(!in_hours(&day, at(17, 0, Weekday::Sun)));
        assert!(!in_hours(&day, at(8, 59, Weekday::Mon)));
        let all_day = Hours { from: "00:00".into(), to: "00:00".into(), days: vec![Weekday::Mon] };
        assert!(in_hours(&all_day, at(5, 0, Weekday::Mon)) && !in_hours(&all_day, at(5, 0, Weekday::Tue)));

        let mut r = mention(false);
        r.only_if.hours = Some(day);
        assert!(fires_in(r.clone(), &row("@me"), &Ctx { away: None, local: at(10, 0, Weekday::Mon), trace: false }));
        assert!(!fires_in(r, &row("@me"), &Ctx { away: None, local: at(20, 0, Weekday::Mon), trace: false }));

        let friday_night = chrono::NaiveDate::from_ymd_opt(2026, 11, 13).unwrap().and_hms_opt(23, 30, 0).unwrap();
        assert_eq!(LocalTime::from_naive(friday_night), at(23, 30, Weekday::Fri));
    }

    #[test]
    fn partner_chat_rows_reach_only_rules_that_take_shared_chat() {
        let mut r = mention(false);
        r.only_if.channels = ChannelScope::AnyOpen {};
        let partner =
            from_chat(&rows::shared(rows::privmsg("copy", "partner", "600", "fan", "300", "@me hi"), "origin", "500")).unwrap();
        assert!(!fires(r.clone(), &partner));
        r.only_if.shared_chat = true;
        assert!(fires(r, &partner));
    }

    #[test]
    fn badge_rules_fire_on_the_legs_they_want() {
        let seen = |announced: bool, earnable: bool| BadgeSeen {
            badge: BadgeInfo::default(),
            feed_id: "x-v1".into(),
            phase: if earnable { BadgePhase::Earnable } else { BadgePhase::Announced },
            announced,
            earnable,
            ts_ms: 0,
            arrived_ms: 0,
            push: true,
            in_gallery: Presence::No,
        };
        let badge_rule = |on: BadgeLeg| {
            rule("b", Trigger::BadgeDrop { on, link: BadgeLink::default(), batch_text: String::new() }, vec![send("{badge}")])
        };
        let announced = from_badge(&seen(true, false));
        let opened = from_badge(&seen(false, true));
        let at_once = from_badge(&seen(true, true));
        for (on, a, o) in [(BadgeLeg::Announced, true, false), (BadgeLeg::Earnable, false, true), (BadgeLeg::Both, true, true)] {
            assert_eq!(fires(badge_rule(on), &announced), a, "{on:?}");
            assert_eq!(fires(badge_rule(on), &opened), o, "{on:?}");
            assert!(fires(badge_rule(on), &at_once), "{on:?}");
        }
        // A badge rule never fires on a chat row, and a chat rule never on a badge.
        assert!(!fires(badge_rule(BadgeLeg::Both), &row("hi")));
        assert!(!fires(mention(true), &announced));
    }

    #[test]
    fn traces_explain_every_condition_for_try_it() {
        let mut r = mention(false);
        r.only_if.roles = vec![SenderRole::Moderator];
        r.only_if.only_away = true;
        r.only_if.only_live = true;
        let c = compiled_with(&[r], RunState::On);
        let quiet = evaluate_rule(&c, 0, &row("no mention here"), &ctx());
        assert!(!quiet.fired);
        assert!(quiet.trace.is_empty());
        assert_eq!(quiet.reason.as_deref(), Some("Doesn't mention @me"));
        let traced = evaluate_rule(&c, 0, &row("no mention here"), &Ctx { away: None, local: noon(), trace: true });
        let steps: Vec<(&str, bool)> = traced.trace.iter().map(|t| (t.step.as_str(), t.ok)).collect();
        assert_eq!(
            steps,
            vec![
                ("When", false),
                ("Shared Chat", true),
                ("Channels", true),
                ("From", false),
                ("Skip", true),
                ("Only", true),
                ("Away", false),
                ("Live", true),
            ]
        );
        assert_eq!(traced.reason.as_deref(), Some("Doesn't mention @me"));
        assert!(!traced.fired);
        // A rule that fires explains why each condition passed.
        let c = compiled_with(&[mention(false)], RunState::On);
        let ok = evaluate_rule(&c, 0, &row("@me hi"), &Ctx { away: None, local: noon(), trace: true });
        assert!(ok.fired && ok.reason.is_none());
        assert_eq!(ok.trace[0], Trace { step: "When".into(), ok: true, detail: "Mentions you".into() });
    }

    #[test]
    fn evaluate_reaches_only_the_rules_of_the_rows_chat() {
        let own = rule("own", Trigger::Mention { replies_too: false }, vec![reply("hi")]);
        let mut friend = rule("friend", Trigger::Mention { replies_too: false }, vec![reply("hi")]);
        friend.only_if.channels = ChannelScope::These { list: vec![chat("friend", "700")] };
        let c = compiled_with(&[own, friend], RunState::On);
        let verdicts = evaluate(&c, &row("@me hi"), &ctx());
        assert_eq!(verdicts.iter().map(|v| (v.rule_id.as_str(), v.fired)).collect::<Vec<_>>(), vec![("own", true)]);
        // Try it reads every rule.
        assert_eq!(try_all(&c, &row("@me hi"), &ctx()).len(), 2);
        // With every rule Off nothing is reached, and Try it still explains them.
        let off = compiled_with(&[mention(false)], RunState::Off);
        assert!(evaluate(&off, &row("@me hi"), &ctx()).is_empty());
        assert!(try_all(&off, &row("@me hi"), &ctx())[0].fired);
    }

    fn plain_ctx() -> Ctx<'static> {
        Ctx {
            away: None,
            local: LocalTime::from_naive(chrono::NaiveDate::from_ymd_opt(2026, 11, 13).unwrap().and_hms_opt(12, 0, 0).unwrap()),
            trace: false,
        }
    }

    fn fired(c: &Compiled, facts: &Facts) -> Vec<String> {
        evaluate(c, facts, &plain_ctx()).into_iter().filter(|v| v.fired).map(|v| v.rule_id).collect()
    }

    #[test]
    fn own_events_fire_the_rules_of_their_kind_owner_and_reward() {
        use crate::services::account_automations::facts::from_own;
        use crate::services::account_automations::own_topics::TopicKind;
        let c = compiled_with(
            &[
                rule("f", Trigger::Follow {}, vec![notify("x")]),
                rule("p", Trigger::PollStarted {}, vec![notify("x")]),
                rule("r1", Trigger::RewardRedeemed { reward_id: Some("rw-1".into()) }, vec![notify("x")]),
                rule("r2", Trigger::RewardRedeemed { reward_id: Some("rw-2".into()) }, vec![notify("x")]),
                rule("any", Trigger::RewardRedeemed { reward_id: None }, vec![notify("x")]),
            ],
            RunState::On,
        );
        let redeem = serde_json::json!({ "id": "red-1", "user_id": "8", "user_login": "viewer", "reward": { "id": "rw-1", "title": "Hydrate" } });
        let facts = from_own(TopicKind::Redemption, &redeem, ME, "me", 0).unwrap();
        assert_eq!(fired(&c, &facts), vec!["r1", "any"], "only the reward it names, and the any rule");
        let follow = from_own(TopicKind::Follow, &serde_json::json!({ "user_id": "7", "followed_at": "2026-11-13T05:00:00Z" }), ME, "me", 0).unwrap();
        assert_eq!(fired(&c, &follow), vec!["f"]);
        let other = from_own(TopicKind::Follow, &serde_json::json!({ "user_id": "7", "followed_at": "2026-11-13T05:00:00Z" }), "999", "someoneelse", 0).unwrap();
        assert!(fired(&c, &other).is_empty(), "another account's channel fires none of these rules");
        let poll = from_own(TopicKind::PollBegin, &serde_json::json!({ "id": "p1", "title": "Pizza?" }), ME, "me", 0).unwrap();
        assert_eq!(fired(&c, &poll), vec!["p"]);
    }

    #[test]
    fn a_live_change_fires_for_its_channel_and_direction() {
        use crate::services::account_automations::facts::from_live;
        let mut up = rule("up", Trigger::LiveChange { online: true }, vec![notify("x")]);
        up.only_if.channels = ChannelScope::These { list: vec![chat("friend", "555")] };
        let mut down = rule("down", Trigger::LiveChange { online: false }, vec![notify("x")]);
        down.only_if.channels = ChannelScope::These { list: vec![chat("friend", "555")] };
        let c = compiled_with(&[up, down], RunState::On);
        assert_eq!(fired(&c, &from_live("friend", "555", true, 9, 0)), vec!["up"]);
        assert_eq!(fired(&c, &from_live("friend", "555", false, 9, 0)), vec!["down"]);
        assert!(fired(&c, &from_live("stranger", "9", true, 9, 0)).is_empty());
    }

    #[test]
    fn a_chat_rule_never_fires_on_an_own_event() {
        use crate::services::account_automations::facts::from_own;
        use crate::services::account_automations::own_topics::TopicKind;
        let c = compiled_with(
            &[
                rule("m", Trigger::Mention { replies_too: true }, vec![notify("x")]),
                rule("first", Trigger::FirstMessage {}, vec![notify("x")]),
                rule("ev", Trigger::ChannelEvent { events: vec![EventKind::Sub], min_months: 0, min_gifts: 0, min_viewers: 0, min_bits: 0 }, vec![notify("x")]),
            ],
            RunState::On,
        );
        let follow = from_own(TopicKind::Follow, &serde_json::json!({ "user_id": "7", "followed_at": "2026-11-13T05:00:00Z" }), ME, "me", 0).unwrap();
        let verdicts = try_all(&c, &follow, &plain_ctx());
        assert!(verdicts.iter().all(|v| !v.fired), "{:?}", verdicts.iter().map(|v| &v.reason).collect::<Vec<_>>());
    }

    // ---- P2 (S11.1-P2 E20) -----------------------------------------------------------------

    fn whisper_row(text: &str) -> Facts {
        crate::services::account_automations::facts::from_whisper(ME, "w1", "1000", "Pal", "Pal", text, 0)
    }

    fn whisper_rule(text: Option<&str>) -> Rule {
        let text = text.map(|pattern| TextMatch { mode: MatchMode::Contains, pattern: pattern.into(), case_sensitive: false });
        rule("w", Trigger::Whisper { text }, vec![reply("got it")])
    }

    #[test]
    fn a_whisper_rule_matches_only_a_whisper_row_with_its_text() {
        assert!(fires(whisper_rule(None), &whisper_row("anything at all")));
        assert!(!fires(whisper_rule(None), &row("hello")), "a chat message is not a whisper");
        let worded = whisper_rule(Some("hello"));
        assert!(fires(worded.clone(), &whisper_row("Oh HELLO there")));
        assert!(!fires(worded.clone(), &whisper_row("goodbye")));
        assert!(!fires(worded, &row("hello")), "the words never pull a chat message in");
        // A blank pattern is no text test.
        assert!(fires(whisper_rule(Some("   ")), &whisper_row("anything")));
    }

    #[test]
    fn a_timed_rule_ignores_chat_rows() {
        let timer = rule("t", Trigger::Timer { every_seconds: 900, min_messages: 0 }, vec![send("hi")]);
        let timed = crate::services::account_automations::facts::from_timed(
            crate::services::account_automations::claims::timer_key("me"),
            "me",
            ME,
            0,
        );
        assert!(fires(timer.clone(), &timed), "its own fire");
        assert!(!fires(timer.clone(), &row("hello")), "a chat row");
        assert!(!fires(timer, &whisper_row("hello")), "a whisper");
        // And a chat rule never fires on a timed fire.
        assert!(!fires(mention(false), &timed));
    }

    fn with_message(msg: crate::models::chat_layout::ChatMessage) -> Facts {
        // `on_chat` attaches the row's message while the compile says a rule has an expression.
        let mut facts = from_chat(&msg).unwrap();
        facts.message = Some(std::sync::Arc::new(msg));
        facts
    }

    #[test]
    fn an_expression_gates_a_chat_rule() {
        let mut gated = mention(false);
        gated.only_if.expression = Some("author.subbed".into());
        let mut sub = rows::privmsg("m3", "me", ME, "asub", "301", "@me hi");
        sub.badges = vec![rows::badge("subscriber")];
        let sub = with_message(sub);
        let plain = with_message(rows::privmsg("m4", "me", ME, "fan", "300", "@me hi"));
        assert!(fires(gated.clone(), &sub), "a subscriber passes author.subbed");
        assert!(!fires(gated.clone(), &plain), "a non-subscriber fails it");
        // The reason names the expression, after the trigger fit.
        let c = compiled_with(&[gated], RunState::On);
        let verdict = evaluate_rule(&c, 0, &plain, &ctx());
        assert_eq!(verdict.reason.as_deref(), Some("The expression doesn't hold"));
    }

    #[test]
    fn a_whisper_row_skips_the_channel_checks() {
        let mut r = whisper_rule(None);
        r.only_if.channels = ChannelScope::These { list: vec![chat("friend", "700")] };
        r.only_if.roles = vec![SenderRole::Moderator];
        r.only_if.skip_users = vec!["pal".into()];
        r.only_if.only_users = vec!["somebody-else".into()];
        r.only_if.shared_chat = false;
        let c = compiled_with(&[r], RunState::On);
        let verdict = evaluate_rule(&c, 0, &whisper_row("hi"), &Ctx { away: None, local: noon(), trace: true });
        assert!(verdict.fired, "{:?}", verdict.reason);
        let steps: Vec<&str> = verdict.trace.iter().map(|t| t.step.as_str()).collect();
        assert_eq!(steps, vec!["When"], "no Shared Chat, Channels, From, Skip or Only step for a whisper");
    }
}
