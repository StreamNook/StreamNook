//! The Moderation card's two slots (DOCK.md slice 3: X1, Y1, Z3, Z4 and their minors): which
//! held message and which mod action each slot shows, when a shown one is settled and in what
//! words, and when the shell should ask again. Pure, so the phones and their mirrors share one
//! rule through `tests/fixtures/mod-snapshot-cases.json`.
//!
//! The rule that ended four rounds of rows changing under a thumb: a slot keeps its item until
//! the viewer acts on it (the outcome shows 1.5 s, then the next item takes the slot in place),
//! or until it settles because someone else decided it, it expired or a newer action made it
//! stale (the settled line shows until the card has gone 1 s untouched, then the next item takes
//! the slot). An empty slot fills as soon as an item arrives. The shells arm a newly shown row's
//! buttons 0.6 s after it draws (their part, not this rule's).

use serde::{Deserialize, Serialize};
use sn_i18n::FluentValue;

use crate::services::i18n::{t, t_args};

/// How long your own outcome stays in the slot.
pub const OUTCOME_MS: i64 = 1_500;
/// How long a settled line stays once the card is untouched.
pub const SETTLE_MS: i64 = 1_000;
/// Twitch sends nothing when a held message expires: the shell reads the queue again this often
/// while a held message shows.
pub const HELD_REREAD_MS: i64 = 30_000;

/// One held message as the queue holds it (`automod_queue::HeldMessage`), oldest first.
#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
#[serde(default)]
pub struct Held {
    pub message_id: String,
    pub user_name: String,
    pub text: String,
    /// "held", "approved", "denied" or "expired".
    pub status: String,
    /// Who decided it, when an update said so.
    pub moderator_id: Option<String>,
    pub moderator: Option<String>,
}

/// One mod action as the room's log holds it (`room_mod_log::LogEntry`), newest first.
#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
#[serde(default)]
pub struct Action {
    pub id: String,
    pub action: String,
    pub target_id: Option<String>,
    pub target: Option<String>,
    pub moderator: String,
    pub moderator_id: Option<String>,
    pub line: String,
    pub at_ms: i64,
    pub liftable: bool,
    pub expires_at_ms: Option<i64>,
}

/// Your own act on an item, with its outcome words ("Allowed", "Unbanned gus").
#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
#[serde(default)]
pub struct Decided {
    pub id: String,
    pub outcome: String,
    pub at_ms: i64,
}

/// What one slot shows.
#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
#[serde(default)]
pub struct Slot {
    /// The item shown, or none.
    pub id: Option<String>,
    /// "live" (its buttons work), "outcome" (your own act, 1.5 s), "settled" (someone else, an
    /// expiry or a newer action) or "empty".
    pub phase: String,
    /// The outcome or settled words; none while live or empty.
    pub line: Option<String>,
    /// When this phase began.
    pub since_ms: i64,
}

impl Slot {
    fn empty(now: i64) -> Slot {
        Slot { id: None, phase: "empty".into(), line: None, since_ms: now }
    }

    fn live(id: &str, now: i64) -> Slot {
        Slot { id: Some(id.to_string()), phase: "live".into(), line: None, since_ms: now }
    }
}

/// What the card knows this pass.
#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
#[serde(default)]
pub struct ModInput {
    pub held: Vec<Held>,
    pub actions: Vec<Action>,
    /// The slots as last answered (both empty on a fresh card).
    pub held_slot: Slot,
    pub action_slot: Slot,
    /// Ids your own act is on its way for.
    pub acting: Vec<String>,
    /// Your own acts that answered.
    pub decided: Vec<Decided>,
    /// The signed-in account's Twitch id.
    pub me: String,
    pub now_ms: i64,
    /// A finger is on the card.
    pub touching: bool,
    /// When the last finger left the card.
    pub last_release_ms: i64,
    pub nuke_active: bool,
}

/// The rule's answer.
#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
#[serde(default)]
pub struct ModCard {
    pub held_slot: Slot,
    pub action_slot: Slot,
    /// Held messages waiting behind the one shown ("+N more").
    pub held_more: usize,
    /// The header's one word ("Nuke running"), or none.
    pub pill: Option<String>,
    /// When to ask again (a hold ending, a settled line due to go, a timeout ending, the held
    /// queue's re-read); none when nothing waits.
    pub wake_at_ms: Option<i64>,
}

fn decided<'a>(input: &'a ModInput, id: &str) -> Option<&'a Decided> {
    input.decided.iter().find(|d| d.id == id)
}

/// Words for a held message someone else decided or Twitch let go.
fn held_settled_line(h: &Held) -> String {
    let by = h.moderator.as_deref().filter(|m| !m.is_empty());
    match (h.status.as_str(), by) {
        ("approved", Some(m)) => t_args("rs-mod-snapshot-allowed-by", &[("name", FluentValue::from(m))]),
        ("approved", None) => t("rs-mod-snapshot-allowed"),
        ("denied", Some(m)) => t_args("rs-mod-snapshot-denied-by", &[("name", FluentValue::from(m))]),
        ("denied", None) => t("rs-mod-snapshot-denied"),
        _ => t("rs-mod-snapshot-expired"),
    }
}

/// The next held message for the slot: the queue's head still held, not yours, not shown.
fn next_held(input: &ModInput, shown: Option<&str>) -> Option<String> {
    input
        .held
        .iter()
        .filter(|h| h.status == "held")
        .filter(|h| Some(h.message_id.as_str()) != shown)
        .filter(|h| decided(input, &h.message_id).is_none() && !input.acting.contains(&h.message_id))
        .map(|h| h.message_id.clone())
        .next()
}

/// A newer action for the same chatter makes an older one stale: its words, or none when it is
/// still the newest. Only the exact action name counts (a shared chat twin never settles a local
/// entry).
fn superseded(input: &ModInput, a: &Action) -> Option<String> {
    let target = a.target_id.as_deref()?;
    let newer = input
        .actions
        .iter()
        .filter(|b| b.id != a.id && b.target_id.as_deref() == Some(target) && b.at_ms > a.at_ms)
        .filter(|b| matches!(b.action.as_str(), "ban" | "timeout" | "unban" | "untimeout" | "approve_unban_request"))
        .max_by_key(|b| b.at_ms)?;
    let who = a.target.clone().unwrap_or_else(|| t("rs-mod-snapshot-them"));
    Some(match newer.action.as_str() {
        "ban" => t_args("rs-mod-snapshot-now-banned-by", &[("name", FluentValue::from(newer.moderator.as_str()))]),
        "timeout" => t_args("rs-mod-snapshot-now-timed-out-by", &[("name", FluentValue::from(newer.moderator.as_str()))]),
        "approve_unban_request" => t_args(
            "rs-mod-snapshot-approved-unban-request",
            &[("name", FluentValue::from(newer.moderator.as_str())), ("target", FluentValue::from(who.as_str()))],
        ),
        "untimeout" => t_args("rs-mod-snapshot-timeout-lifted-by", &[("name", FluentValue::from(newer.moderator.as_str()))]),
        _ => t_args("rs-mod-snapshot-unbanned-by", &[("name", FluentValue::from(newer.moderator.as_str()))]),
    })
}

/// Whether an action can be lifted right now: liftable, not stale, not expired, not yours already.
fn liftable_now(input: &ModInput, a: &Action) -> bool {
    a.liftable
        && superseded(input, a).is_none()
        && a.expires_at_ms.is_none_or(|e| e > input.now_ms)
        && decided(input, &a.id).is_none()
        && !input.acting.contains(&a.id)
}

/// The next action for the slot: the newest one that can be lifted, not shown.
fn next_action(input: &ModInput, shown: Option<&str>) -> Option<String> {
    input
        .actions
        .iter()
        .filter(|a| Some(a.id.as_str()) != shown && liftable_now(input, a))
        .map(|a| a.id.clone())
        .next()
}

/// Whether a settled slot may move on: the card untouched for `SETTLE_MS` since both the settle
/// and the last release.
fn may_move_on(input: &ModInput, since: i64) -> bool {
    !input.touching && input.now_ms >= since.max(input.last_release_ms) + SETTLE_MS
}

fn held_slot(input: &ModInput, wake: &mut Vec<i64>) -> Slot {
    let now = input.now_ms;
    let slot = &input.held_slot;
    let Some(id) = slot.id.clone() else {
        return next_held(input, None).map(|n| Slot::live(&n, now)).unwrap_or_else(|| Slot::empty(now));
    };
    // Your own act: the outcome holds 1.5 s, then the next item takes the slot in place.
    if let Some(d) = decided(input, &id) {
        let ends = d.at_ms + OUTCOME_MS;
        if now < ends || input.touching {
            wake.push(ends);
            return Slot { id: Some(id), phase: "outcome".into(), line: Some(d.outcome.clone()), since_ms: d.at_ms };
        }
        return next_held(input, Some(&id)).map(|n| Slot::live(&n, now)).unwrap_or_else(|| Slot::empty(now));
    }
    let row = input.held.iter().find(|h| h.message_id == id);
    let still_held = row.is_some_and(|h| h.status == "held");
    if still_held {
        return Slot { phase: "live".into(), line: None, ..slot.clone() };
    }
    // Decided by your own id (from here before the answer, or elsewhere) counts as yours.
    let by = row.and_then(|h| h.moderator_id.as_deref());
    let mine = by.is_some_and(|m| !input.me.is_empty() && m == input.me);
    // Your act is on its way and the echo names nobody else: wait for your own answer. Another
    // moderator's echo settles the row as theirs even then (your later refusal changes nothing).
    if input.acting.contains(&id) && (mine || by.is_none()) && row.is_some() {
        return Slot { phase: "live".into(), ..slot.clone() };
    }
    let line = match row {
        Some(h) if mine => {
            if h.status == "approved" {
                t("rs-mod-snapshot-allowed")
            } else {
                t("rs-mod-snapshot-denied")
            }
        }
        Some(h) => held_settled_line(h),
        None => t("rs-mod-snapshot-expired"),
    };
    let since = if slot.phase == "settled" || slot.phase == "outcome" { slot.since_ms } else { now };
    let phase = if mine { "outcome" } else { "settled" };
    let hold_until = if mine { since + OUTCOME_MS } else { since.max(input.last_release_ms) + SETTLE_MS };
    let ready = if mine { now >= hold_until && !input.touching } else { may_move_on(input, since) };
    if !ready {
        wake.push(hold_until);
        return Slot { id: Some(id), phase: phase.into(), line: Some(line), since_ms: since };
    }
    next_held(input, Some(&id)).map(|n| Slot::live(&n, now)).unwrap_or_else(|| Slot::empty(now))
}

fn action_slot(input: &ModInput, wake: &mut Vec<i64>) -> Slot {
    let now = input.now_ms;
    let slot = &input.action_slot;
    let Some(id) = slot.id.clone() else {
        return next_action(input, None).map(|n| Slot::live(&n, now)).unwrap_or_else(|| Slot::empty(now));
    };
    if let Some(d) = decided(input, &id) {
        let ends = d.at_ms + OUTCOME_MS;
        if now < ends || input.touching {
            wake.push(ends);
            return Slot { id: Some(id), phase: "outcome".into(), line: Some(d.outcome.clone()), since_ms: d.at_ms };
        }
        return next_action(input, Some(&id)).map(|n| Slot::live(&n, now)).unwrap_or_else(|| Slot::empty(now));
    }
    if input.acting.contains(&id) {
        return Slot { phase: "live".into(), ..slot.clone() };
    }
    let Some(a) = input.actions.iter().find(|a| a.id == id) else {
        return next_action(input, Some(&id)).map(|n| Slot::live(&n, now)).unwrap_or_else(|| Slot::empty(now));
    };
    let stale = superseded(input, a).or_else(|| {
        a.expires_at_ms.filter(|e| *e <= now).map(|_| t("rs-mod-snapshot-timeout-ended"))
    });
    let Some(line) = stale else {
        if let Some(e) = a.expires_at_ms {
            wake.push(e);
        }
        return Slot { phase: "live".into(), line: None, ..slot.clone() };
    };
    let since = if slot.phase == "settled" { slot.since_ms } else { now };
    if !may_move_on(input, since) {
        wake.push(since.max(input.last_release_ms) + SETTLE_MS);
        return Slot { id: Some(id), phase: "settled".into(), line: Some(line), since_ms: since };
    }
    next_action(input, Some(&id)).map(|n| Slot::live(&n, now)).unwrap_or_else(|| Slot::empty(now))
}

/// The card after this pass.
pub fn next(input: &ModInput) -> ModCard {
    let mut wake = Vec::new();
    let held_slot = held_slot(input, &mut wake);
    let action_slot = action_slot(input, &mut wake);
    if held_slot.phase == "live" {
        wake.push(input.now_ms + HELD_REREAD_MS);
    }
    let shown = held_slot.id.as_deref();
    let held_more = input
        .held
        .iter()
        .filter(|h| h.status == "held" && Some(h.message_id.as_str()) != shown && decided(input, &h.message_id).is_none())
        .count();
    ModCard {
        held_slot,
        action_slot,
        held_more,
        pill: input.nuke_active.then(|| t("rs-mod-snapshot-nuke-running")),
        wake_at_ms: wake.into_iter().filter(|w| *w > input.now_ms).min(),
    }
}

/// The JSON door the iPhone calls (`ios_ffi::mod_card_plan`, synchronous): an input in, the card
/// out. An unreadable input answers the empty card.
pub fn next_json(input_json: &str) -> String {
    let input: ModInput = serde_json::from_str(input_json).unwrap_or_default();
    serde_json::to_string(&next(&input)).unwrap_or_else(|_| "{}".to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    const T: i64 = 1_000_000;

    fn held(id: &str, status: &str) -> Held {
        Held { message_id: id.into(), user_name: "gus".into(), text: "bad words".into(), status: status.into(), ..Default::default() }
    }

    fn by(mut h: Held, id: &str, name: &str) -> Held {
        h.moderator_id = Some(id.into());
        h.moderator = Some(name.into());
        h
    }

    fn act(id: &str, action: &str, target: &str, at: i64) -> Action {
        Action {
            id: id.into(),
            action: action.into(),
            target_id: Some(target.into()),
            target: Some(target.into()),
            moderator: "kay".into(),
            moderator_id: Some("2".into()),
            line: format!("kay {action} {target}"),
            at_ms: at,
            liftable: matches!(action, "ban" | "timeout"),
            expires_at_ms: None,
        }
    }

    fn input() -> ModInput {
        ModInput { me: "1".into(), now_ms: T, last_release_ms: T - 60_000, ..Default::default() }
    }

    fn showing(id: &str) -> Slot {
        Slot::live(id, T - 5_000)
    }

    fn authored() -> Vec<(&'static str, ModInput)> {
        let mut cases = Vec::new();
        // An empty card fills at once from the queue's head (oldest first).
        let mut i = input();
        i.held = vec![held("a", "held"), held("b", "held")];
        cases.push(("empty_card_fills_with_the_queue_head", i));
        // A new hold behind a live row never takes the slot: it only counts.
        let mut i = input();
        i.held = vec![held("a", "held"), held("b", "held"), held("c", "held")];
        i.held_slot = showing("a");
        cases.push(("new_hold_behind_a_live_row_only_counts", i));
        // Your own decide: the outcome holds 1.5 s (the echo may already have landed).
        let mut i = input();
        i.held = vec![by(held("a", "denied"), "1", "you"), held("b", "held")];
        i.held_slot = showing("a");
        i.decided = vec![Decided { id: "a".into(), outcome: "Denied".into(), at_ms: T - 500 }];
        cases.push(("own_decide_holds_its_outcome", i));
        let mut i = input();
        i.held = vec![by(held("a", "denied"), "1", "you"), held("b", "held")];
        i.held_slot = Slot { id: Some("a".into()), phase: "outcome".into(), line: Some("Denied".into()), since_ms: T - 1_600 };
        i.decided = vec![Decided { id: "a".into(), outcome: "Denied".into(), at_ms: T - 1_600 }];
        cases.push(("own_decide_then_the_next_takes_the_slot_in_place", i));
        // Your act in flight while the echo says someone else decided it: settled as theirs.
        let mut i = input();
        i.held = vec![by(held("a", "approved"), "2", "kay"), held("b", "held")];
        i.held_slot = showing("a");
        i.acting = vec!["a".into()];
        cases.push(("another_mod_while_yours_is_in_flight_settles_as_theirs", i));
        // Your own echo lands before your request answers: it waits for your answer.
        let mut i = input();
        i.held = vec![by(held("a", "denied"), "1", "you"), held("b", "held")];
        i.held_slot = showing("a");
        i.acting = vec!["a".into()];
        cases.push(("own_echo_before_the_answer_waits_for_it", i));
        // Another moderator decided the shown row: it settles with their name, and holds 1 s.
        let mut i = input();
        i.held = vec![by(held("a", "denied"), "2", "kay"), held("b", "held")];
        i.held_slot = showing("a");
        cases.push(("another_mod_decides_the_shown_row", i));
        let mut i = input();
        i.held = vec![by(held("a", "denied"), "2", "kay"), held("b", "held")];
        i.held_slot = Slot { id: Some("a".into()), phase: "settled".into(), line: Some("Denied by kay".into()), since_ms: T - 1_200 };
        cases.push(("a_settled_row_moves_on_after_a_quiet_second", i));
        let mut i = input();
        i.held = vec![by(held("a", "denied"), "2", "kay"), held("b", "held")];
        i.held_slot = Slot { id: Some("a".into()), phase: "settled".into(), line: Some("Denied by kay".into()), since_ms: T - 1_200 };
        i.touching = true;
        cases.push(("a_settled_row_waits_while_touched", i));
        // Gone from the queue with no word: expired.
        let mut i = input();
        i.held = vec![held("b", "held")];
        i.held_slot = showing("a");
        cases.push(("a_row_gone_from_the_queue_expired", i));
        // Actions: the newest liftable one; a newer ban makes an older timeout stale.
        let mut i = input();
        i.actions = vec![act("t2", "timeout", "gus", T - 1_000), act("b1", "ban", "max", T - 2_000)];
        cases.push(("the_newest_liftable_action_shows", i));
        let mut i = input();
        i.actions = vec![act("b2", "ban", "gus", T - 1_000), act("t1", "timeout", "gus", T - 9_000)];
        i.action_slot = showing("t1");
        cases.push(("a_newer_ban_settles_an_older_timeout", i));
        let mut i = input();
        let mut t = act("t1", "timeout", "gus", T - 700_000);
        t.expires_at_ms = Some(T - 100_000);
        i.actions = vec![t];
        i.action_slot = showing("t1");
        cases.push(("a_timeout_that_ended_settles", i));
        let mut i = input();
        let mut shared = act("s1", "shared_chat_unban", "gus", T - 1_000);
        shared.liftable = false;
        i.actions = vec![shared, act("b1", "ban", "gus", T - 5_000)];
        i.action_slot = showing("b1");
        cases.push(("a_shared_chat_twin_never_settles_a_local_entry", i));
        let mut i = input();
        i.nuke_active = true;
        cases.push(("a_running_nuke_is_the_pill", i));
        // Your own act was refused (nothing in flight, nothing decided): the row is live again,
        // its buttons back, and nothing takes its slot.
        let mut i = input();
        i.held = vec![held("a", "held"), held("b", "held")];
        i.held_slot = showing("a");
        i.actions = vec![act("b1", "ban", "max", T - 5_000), act("b2", "ban", "gus", T - 9_000)];
        i.action_slot = showing("b2");
        cases.push(("own_act_refused_keeps_its_row_live", i));
        // Refused because another moderator got there first: their settled line stands.
        let mut i = input();
        i.held = vec![by(held("a", "denied"), "2", "kay"), held("b", "held")];
        i.held_slot = Slot { id: Some("a".into()), phase: "settled".into(), line: Some("Denied by kay".into()), since_ms: T - 400 };
        cases.push(("own_act_refused_after_another_mod_settles_as_theirs", i));
        // A /nuke starting or ending changes the pill alone, never what the slots show.
        let mut i = input();
        i.held = vec![held("a", "held"), held("b", "held")];
        i.held_slot = showing("a");
        i.actions = vec![act("b1", "ban", "max", T - 5_000)];
        i.action_slot = showing("b1");
        i.nuke_active = true;
        cases.push(("a_nuke_starting_moves_no_slot", i));
        let mut i = input();
        i.held = vec![held("a", "held"), held("b", "held")];
        i.held_slot = showing("a");
        i.actions = vec![act("b1", "ban", "max", T - 5_000)];
        i.action_slot = showing("b1");
        cases.push(("a_nuke_ending_moves_no_slot", i));
        // A size change asks again with the same slots (one held and one action slot at every
        // size): each keeps its item, newer ones waiting behind.
        let mut i = input();
        i.held = vec![held("a", "held"), held("b", "held"), held("c", "held")];
        i.held_slot = showing("b");
        i.actions = vec![act("t2", "timeout", "kit", T - 1_000), act("b1", "ban", "max", T - 5_000)];
        i.action_slot = showing("b1");
        cases.push(("a_size_change_keeps_what_the_slots_show", i));
        cases
    }

    #[test]
    fn every_case_says_what_it_should() {
        let c: std::collections::HashMap<&str, ModCard> = authored().into_iter().map(|(n, i)| (n, next(&i))).collect();
        assert_eq!(c["empty_card_fills_with_the_queue_head"].held_slot.id.as_deref(), Some("a"));
        assert_eq!(c["empty_card_fills_with_the_queue_head"].held_more, 1);
        let behind = &c["new_hold_behind_a_live_row_only_counts"];
        assert_eq!((behind.held_slot.id.as_deref(), behind.held_slot.phase.as_str(), behind.held_more), (Some("a"), "live", 2));
        let own = &c["own_decide_holds_its_outcome"];
        assert_eq!((own.held_slot.phase.as_str(), own.held_slot.line.as_deref()), ("outcome", Some("Denied")));
        assert_eq!(own.wake_at_ms, Some(T + 1_000));
        let next_in = &c["own_decide_then_the_next_takes_the_slot_in_place"];
        assert_eq!((next_in.held_slot.id.as_deref(), next_in.held_slot.phase.as_str()), (Some("b"), "live"));
        let raced = &c["another_mod_while_yours_is_in_flight_settles_as_theirs"];
        assert_eq!((raced.held_slot.phase.as_str(), raced.held_slot.line.as_deref()), ("settled", Some("Allowed by kay")));
        assert_eq!(c["own_echo_before_the_answer_waits_for_it"].held_slot.phase, "live");
        let theirs = &c["another_mod_decides_the_shown_row"];
        assert_eq!((theirs.held_slot.phase.as_str(), theirs.held_slot.line.as_deref()), ("settled", Some("Denied by kay")));
        assert_eq!(theirs.wake_at_ms, Some(T + SETTLE_MS), "the settled line holds a full second, even untouched for long");
        assert_eq!(c["a_settled_row_moves_on_after_a_quiet_second"].held_slot.id.as_deref(), Some("b"));
        assert_eq!(c["a_settled_row_waits_while_touched"].held_slot.phase, "settled");
        let gone = &c["a_row_gone_from_the_queue_expired"];
        assert_eq!(gone.held_slot.line.as_deref(), Some("Expired"));
        assert_eq!(c["the_newest_liftable_action_shows"].action_slot.id.as_deref(), Some("t2"));
        let stale = &c["a_newer_ban_settles_an_older_timeout"];
        assert_eq!((stale.action_slot.phase.as_str(), stale.action_slot.line.as_deref()), ("settled", Some("Now banned by kay")));
        assert_eq!(c["a_timeout_that_ended_settles"].action_slot.line.as_deref(), Some("Timeout ended"));
        assert_eq!(c["a_shared_chat_twin_never_settles_a_local_entry"].action_slot.phase, "live");
        assert_eq!(c["a_running_nuke_is_the_pill"].pill.as_deref(), Some("Nuke running"));
        let refused = &c["own_act_refused_keeps_its_row_live"];
        assert_eq!((&refused.held_slot, &refused.action_slot), (&showing("a"), &showing("b2")), "a refusal changes nothing");
        let theirs_first = &c["own_act_refused_after_another_mod_settles_as_theirs"];
        assert_eq!((theirs_first.held_slot.phase.as_str(), theirs_first.held_slot.line.as_deref()), ("settled", Some("Denied by kay")));
        assert_eq!(theirs_first.held_slot.since_ms, T - 400, "your refusal does not restart their line");
        let started = &c["a_nuke_starting_moves_no_slot"];
        let ended = &c["a_nuke_ending_moves_no_slot"];
        assert_eq!((&started.held_slot, &started.action_slot), (&showing("a"), &showing("b1")));
        assert_eq!((&started.held_slot, &started.action_slot), (&ended.held_slot, &ended.action_slot));
        assert_eq!((started.pill.as_deref(), ended.pill.as_deref()), (Some("Nuke running"), None));
        let resized = &c["a_size_change_keeps_what_the_slots_show"];
        assert_eq!((&resized.held_slot, &resized.action_slot), (&showing("b"), &showing("b1")));
        assert_eq!(resized.held_more, 2);
    }

    #[test]
    fn a_lifted_timeout_says_so_not_unbanned() {
        let mut i = input();
        i.actions = vec![act("u", "untimeout", "gus", T - 1_000), act("t", "timeout", "gus", T - 9_000)];
        i.action_slot = showing("t");
        let card = next(&i);
        assert_eq!(card.action_slot.line.as_deref(), Some("Timeout lifted by kay"));
    }

    #[test]
    fn unreadable_input_answers_the_empty_card() {
        let empty: ModCard = serde_json::from_str(&next_json("not json")).unwrap();
        assert_eq!(empty.held_slot.phase, "empty");
        assert_eq!(empty.action_slot.phase, "empty");
    }

    #[derive(Serialize, Deserialize)]
    struct Case {
        name: String,
        input: ModInput,
        card: ModCard,
    }

    fn cases_path() -> std::path::PathBuf {
        std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("tests").join("fixtures").join("mod-snapshot-cases.json")
    }

    /// The case file the phones' mirrors run; rewritten only with `UPDATE_GOLDEN=1`.
    #[test]
    fn the_shared_case_file_matches_the_rule() {
        let fresh: Vec<Case> = authored().into_iter().map(|(n, input)| Case { name: n.to_string(), card: next(&input), input }).collect();
        if std::env::var("UPDATE_GOLDEN").is_ok_and(|v| v == "1") {
            std::fs::write(cases_path(), serde_json::to_string_pretty(&fresh).unwrap() + "\n").unwrap();
        }
        let stored: Vec<Case> =
            serde_json::from_str(&std::fs::read_to_string(cases_path()).expect("run once with UPDATE_GOLDEN=1")).expect("case file parses");
        // The stored cases first, so a run with no env proves the old ones unchanged before the
        // count says new ones are waiting.
        for s in &stored {
            assert_eq!(s.card, next(&s.input), "{}: the rule moved; regenerate with UPDATE_GOLDEN=1 and review", s.name);
        }
        assert_eq!(stored.len(), fresh.len(), "a case was added or removed: regenerate with UPDATE_GOLDEN=1");
    }
}
