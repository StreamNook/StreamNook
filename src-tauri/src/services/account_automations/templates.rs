//! The starter templates: ready-made rules, as data. A template is added in
//! Test, owned by and sending as the main account; the rule is then edited
//! and saved like any other.

use serde::Serialize;
use sn_i18n::FluentValue;
use sn_mention_rule::judge::KNOWN_BOTS;

use super::compile::summarize;
use crate::models::automations::{
    AccountRef, Action, BadgeLeg, BadgeLink, ChannelScope, Conditions, EventKind, Limits, Line, LinkFallback, LinkPreset,
    Pick, Rule, Trigger,
};
use crate::services::i18n::{t, t_args};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Starter {
    AwayReply,
    Welcome,
    RaidThanks,
    SubThanks,
    BadgeNews,
    FriendLive,
}

impl Starter {
    const ALL: &'static [Starter] = &[
        Starter::AwayReply,
        Starter::Welcome,
        Starter::RaidThanks,
        Starter::SubThanks,
        Starter::BadgeNews,
        Starter::FriendLive,
    ];

    fn id(self) -> &'static str {
        match self {
            Starter::AwayReply => "away-reply",
            Starter::Welcome => "welcome",
            Starter::RaidThanks => "raid-thanks",
            Starter::SubThanks => "sub-thanks",
            Starter::BadgeNews => "badge-news",
            Starter::FriendLive => "friend-live",
        }
    }

    fn from_id(id: &str) -> Option<Starter> {
        Self::ALL.iter().copied().find(|s| s.id() == id)
    }

    fn name_key(self) -> &'static str {
        match self {
            Starter::AwayReply => "settings-desc-away-reply-974b",
            Starter::Welcome => "settings-desc-welcome-first-timers-9e36",
            Starter::RaidThanks => "settings-desc-raid-thanks-969a",
            Starter::SubThanks => "settings-desc-sub-and-gift-thanks-4c97",
            Starter::BadgeNews => "settings-desc-badge-news-174f",
            Starter::FriendLive => "settings-desc-friend-goes-live-77a1",
        }
    }

    fn desc_key(self) -> &'static str {
        match self {
            Starter::AwayReply => "settings-desc-answers-people-who-mention-you-e72d",
            Starter::Welcome => "settings-desc-says-hello-to-someones-first-f397",
            Starter::RaidThanks => "settings-desc-thanks-a-raider-and-welcomes-0de3",
            Starter::SubThanks => "settings-desc-thanks-new-subs-resubs-and-98a0",
            Starter::BadgeNews => "settings-desc-posts-each-new-twitch-badge-700f",
            Starter::FriendLive => "settings-desc-shows-you-a-card-when-676e",
        }
    }
}

/// One template as the page lists it.
#[derive(Serialize, Clone, Debug, PartialEq, Eq)]
pub struct TemplateView {
    pub id: &'static str,
    pub name: String,
    pub description: String,
    /// The rule's summary line.
    pub summary: String,
}

pub fn templates() -> Vec<TemplateView> {
    Starter::ALL
        .iter()
        .filter_map(|&starter| {
            let id = starter.id();
            let rule = template_rule(id, &AccountRef::default(), 0)?;
            Some(TemplateView {
                id,
                name: t(starter.name_key()),
                description: t(starter.desc_key()),
                summary: summarize(&rule),
            })
        })
        .collect()
}

/// The rule a template adds: in Test, switched on, owned by and sending as
/// `primary`, with `origin` naming the template. None for an unknown id. The
/// caller gives it its ids and checks it with `validate`.
pub fn template_rule(id: &str, primary: &AccountRef, now_ms: i64) -> Option<Rule> {
    let starter = Starter::from_id(id)?;
    let bots = || KNOWN_BOTS.iter().map(|b| b.to_string()).collect::<Vec<_>>();
    let line = |text: &str| Line { id: String::new(), text: text.to_string() };
    let reply = |text: &str| Action::Reply { id: String::new(), texts: vec![line(text)], pick: Pick::Random, thread: false };
    let send = |text: &str| Action::Send { id: String::new(), to: None, texts: vec![line(text)], pick: Pick::Random };
    let mut rule = Rule {
        name: t(starter.name_key()),
        enabled: true,
        live: false,
        owner: primary.clone(),
        send_as: primary.clone(),
        origin: Some(format!("template:{id}")),
        created_ms: now_ms,
        updated_ms: now_ms,
        ..Rule::default()
    };
    match id {
        "away-reply" => {
            rule.when = Trigger::Mention { replies_too: true };
            rule.only_if = Conditions {
                channels: ChannelScope::AnyOpen {},
                only_away: true,
                skip_users: bots(),
                ..Conditions::default()
            };
            rule.limits = Limits { user_cooldown_seconds: 600, ..Limits::default() };
            rule.actions = vec![reply("@{user} I'm away right now: {away}")];
        }
        "welcome" => {
            rule.when = Trigger::FirstMessage {};
            rule.only_if = Conditions { only_live: true, skip_users: bots(), ..Conditions::default() };
            rule.actions = vec![reply("Welcome in, {user}!")];
        }
        "raid-thanks" => {
            rule.when = Trigger::ChannelEvent {
                events: vec![EventKind::Raid],
                min_months: 0,
                min_gifts: 0,
                min_viewers: 0,
                min_bits: 0,
            };
            rule.actions = vec![send("Thank you for the raid, {user}! Welcome, all {viewers} of you.")];
        }
        "sub-thanks" => {
            rule.when = Trigger::ChannelEvent {
                events: vec![EventKind::Sub, EventKind::Resub, EventKind::Gift, EventKind::GiftBomb],
                min_months: 0,
                min_gifts: 0,
                min_viewers: 0,
                min_bits: 0,
            };
            rule.actions = vec![send("Thank you, {user}! You {event}.")];
        }
        "badge-news" => {
            rule.when = Trigger::BadgeDrop {
                on: BadgeLeg::Both,
                link: BadgeLink { preset: LinkPreset::StreamNook, custom: String::new(), if_not_ready: LinkFallback::StreamNook },
                batch_text: "{badge.count} new Twitch badges just dropped: {badges}!".to_string(),
            };
            rule.only_if.only_live = true;
            rule.limits.rule_cooldown_seconds = 0;
            rule.actions = vec![send("New Twitch badge just dropped: {badge}! {badge.how} {badge.link}")];
        }
        "friend-live" => {
            // Added switched off: it needs a channel, and the page opens the
            // editor on it (`validate` allows this one unfinished shape).
            rule.enabled = false;
            rule.when = Trigger::LiveChange { online: true };
            rule.only_if.channels = ChannelScope::These { list: Vec::new() };
            rule.limits = Limits { rule_cooldown_seconds: 0, user_cooldown_seconds: 0, ..Limits::default() };
            rule.actions = vec![Action::Notify {
                id: String::new(),
                title: t_args("rs-templates-friend-live-title", &[("channel", FluentValue::from("{channel}"))]),
                body: "{title}".to_string(),
                toast: true,
                system: false,
                sound: Some("boop".to_string()),
                volume: 1.0,
            }];
        }
        _ => return None,
    }
    Some(rule)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::automations::{validate, ValidateCtx};
    use crate::services::account_automations::compile::fixtures::me;

    #[test]
    fn every_template_saves_as_a_test_rule_of_the_main_account() {
        for view in templates() {
            let mut rule = template_rule(view.id, &me(), 42).unwrap();
            assert!(!rule.live && (rule.enabled || view.id == "friend-live"), "{}", view.id);
            assert_eq!(rule.owner, me());
            assert_eq!(rule.send_as, me());
            assert_eq!(rule.origin.as_deref(), Some(format!("template:{}", view.id).as_str()));
            assert_eq!((rule.created_ms, rule.updated_ms), (42, 42));
            let errors = validate(&mut rule, &ValidateCtx::default());
            assert!(errors.is_empty(), "{}: {errors:?}", view.id);
            assert!(!view.summary.is_empty());
        }
        assert_eq!(
            templates().iter().map(|t| t.id).collect::<Vec<_>>(),
            vec!["away-reply", "welcome", "raid-thanks", "sub-thanks", "badge-news", "friend-live"]
        );
        assert!(template_rule("nope", &me(), 0).is_none());
    }

    #[test]
    fn the_templates_do_what_their_names_say() {
        let away = template_rule("away-reply", &me(), 0).unwrap();
        assert_eq!(away.when, Trigger::Mention { replies_too: true });
        assert_eq!(away.only_if.channels, ChannelScope::AnyOpen {});
        assert!(away.only_if.only_away);
        assert_eq!(away.limits.user_cooldown_seconds, 600);
        assert!(away.only_if.skip_users.iter().any(|u| u == "nightbot"));
        assert_eq!(away.actions[0].lines()[0].text, "@{user} I'm away right now: {away}");

        let welcome = template_rule("welcome", &me(), 0).unwrap();
        assert_eq!(welcome.when, Trigger::FirstMessage {});
        assert_eq!(welcome.only_if.channels, ChannelScope::Own {});
        assert!(welcome.only_if.only_live);

        let subs = template_rule("sub-thanks", &me(), 0).unwrap();
        assert!(matches!(&subs.when, Trigger::ChannelEvent { events, .. } if events.len() == 4));

        let badge = template_rule("badge-news", &me(), 0).unwrap();
        assert!(matches!(&badge.when, Trigger::BadgeDrop { on: BadgeLeg::Both, link, .. } if link.preset == LinkPreset::StreamNook));
        assert_eq!(
            templates()[4].summary,
            "When a new Twitch badge is announced or can be earned in your channel while you're live: send a message"
        );
    }

    #[test]
    fn friend_goes_live_waits_for_a_channel_and_a_switch() {
        let rule = template_rule("friend-live", &me(), 0).unwrap();
        assert!(!rule.enabled && !rule.live);
        assert_eq!(rule.when, Trigger::LiveChange { online: true });
        assert!(matches!(&rule.only_if.channels, ChannelScope::These { list } if list.is_empty()));
        assert!(matches!(&rule.actions[0], Action::Notify { toast: true, system: false, sound: Some(_), .. }));
        let view = templates().into_iter().find(|t| t.id == "friend-live").unwrap();
        assert!(view.description.contains("go-live alerts still show as before"));
        assert!(view.summary.starts_with("When a channel you pick goes live"));
    }

    #[test]
    fn starter_keys_resolve_in_all_locales() {
        for &locale in sn_i18n::LocaleId::ALL {
            let tr = sn_i18n::Translator::new(locale);
            for &starter in Starter::ALL {
                assert!(tr.try_t(starter.name_key()).is_some(), "{locale:?} missing {}", starter.name_key());
                assert!(tr.try_t(starter.desc_key()).is_some(), "{locale:?} missing {}", starter.desc_key());
            }
        }
    }
}
