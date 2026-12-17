//! The viewer's badge order (SN-296, `chat_design.badge_order`): which badge
//! tier sits where beside a name, left to right. A tier is `platform` (the
//! row's own Twitch, Kick, YouTube or TikTok badges as one block, in Twitch's
//! own order inside it), `7tv`, one chat client each, or `streamnook`.
//!
//! The stored list is resolved by one algorithm on both sides: this module and
//! `src/utils/badgeOrder.ts` read the same default order and run the same cases
//! (`src/utils/badgeTierOrder.json`). Rust owns the stored list: it changes
//! only through `commands::settings::commit_badge_lists`, by the relative ops
//! below, and every change bumps `rev` and is announced as
//! `badge-order-changed`. Every draw site ranks through a `BadgeRank` passed in;
//! the process-wide copy (`current`) is read only at the edges.

use crate::models::settings::Settings;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, LazyLock, RwLock};

/// The platform's own badges as one tier.
pub const PLATFORM_TIER: &str = "platform";
/// The Homies custom badge, a tier apart from the Homies role badges.
pub const HOMIES_CUSTOM_TIER: &str = "homies-custom";
/// The error for an op that names a tier the order does not hold.
pub const NOT_IN_ORDER: &str = "That badge service is not in the order.";

#[derive(Deserialize)]
struct TierFile {
    default_order: Vec<String>,
}

static DEFAULT_ORDER: LazyLock<Vec<String>> = LazyLock::new(|| {
    let file: TierFile = serde_json::from_str(include_str!("../../../src/utils/badgeTierOrder.json"))
        .expect("badgeTierOrder.json");
    file.default_order
});

/// The default order, left to right: the order every surface drew before the
/// setting existed.
pub fn default_order() -> &'static [String] {
    &DEFAULT_ORDER
}

/// A chat-client tier: every tier but `platform`, `7tv` and `streamnook`.
pub fn is_chat_client(tier: &str) -> bool {
    tier != PLATFORM_TIER && tier != "7tv" && tier != "streamnook" && default_order().iter().any(|d| d == tier)
}

/// A stored order as the full list of tier ids against the default order.
pub fn resolve(stored: &[String]) -> Vec<String> {
    resolve_with(stored, default_order())
}

/// `resolve` against any default order (the shared cases model a provider a
/// later version adds). Entries are trimmed and lowercased; unknown ids and
/// repeats are dropped; nothing known left is the default. Every id the list
/// lacks goes right after the nearest id before it in `defaults` that is
/// already placed (ids placed by this loop included), else to the front.
pub fn resolve_with(stored: &[String], defaults: &[String]) -> Vec<String> {
    let mut out: Vec<String> = Vec::with_capacity(defaults.len());
    for raw in stored {
        let id = raw.trim().to_lowercase();
        if defaults.iter().any(|d| *d == id) && !out.contains(&id) {
            out.push(id);
        }
    }
    if out.is_empty() {
        return defaults.to_vec();
    }
    for (i, missing) in defaults.iter().enumerate() {
        if out.contains(missing) {
            continue;
        }
        let at = defaults[..i]
            .iter()
            .rev()
            .find_map(|d| out.iter().position(|o| o == d))
            .map_or(0, |p| p + 1);
        out.insert(at, missing.clone());
    }
    out
}

/// The tier of a badge from its provider key and its key: the wear category
/// (`set_id`) of a chat-client badge, or a profile badge's id. Only Homies
/// reads the key: its custom badge is a tier of its own.
pub fn tier_id(provider: &str, key: &str) -> String {
    let p = provider.to_lowercase();
    if crate::services::badge_fold::is_platform_provider(&p) {
        return PLATFORM_TIER.to_string();
    }
    if p == "homies" && (key == HOMIES_CUSTOM_TIER || key == "homies:homies-custom") {
        return HOMIES_CUSTOM_TIER.to_string();
    }
    p
}

/// A resolved order as ranks: 2 x the tier's place; a provider in no list
/// ranks right after the rightmost chat client (an odd number, so it never
/// ties a known tier).
#[derive(Debug, Clone, PartialEq)]
pub struct BadgeRank {
    order: Vec<String>,
    ranks: HashMap<String, u8>,
    unknown: u8,
    is_default: bool,
}

impl BadgeRank {
    /// The ranks of an order that is already resolved.
    pub fn from_order(order: Vec<String>) -> Self {
        let ranks: HashMap<String, u8> = order.iter().enumerate().map(|(i, id)| (id.clone(), (2 * i) as u8)).collect();
        let last_client = order.iter().rposition(|id| is_chat_client(id));
        let unknown = match last_client {
            Some(i) => (2 * i + 1) as u8,
            None => (2 * order.len()).saturating_sub(1) as u8,
        };
        let is_default = order.as_slice() == default_order();
        Self { order, ranks, unknown, is_default }
    }

    /// The ranks of a stored order.
    pub fn from_stored(stored: &[String]) -> Self {
        Self::from_order(resolve(stored))
    }

    /// A tier's rank; a tier in no list takes the unknown rank.
    pub fn rank(&self, tier: &str) -> u8 {
        self.ranks.get(tier).copied().unwrap_or(self.unknown)
    }

    pub fn unknown(&self) -> u8 {
        self.unknown
    }

    /// The order is the default one: draw sites may skip their sort.
    pub fn is_default(&self) -> bool {
        self.is_default
    }

    pub fn order(&self) -> &[String] {
        &self.order
    }

    /// `ROW_BADGE_ORDER`: the order and its ranks, for a native shell that
    /// re-sorts the rows it already holds by each badge's `source`.
    pub fn frame(&self) -> String {
        let ranks: serde_json::Map<String, serde_json::Value> =
            self.order.iter().map(|id| (id.clone(), serde_json::Value::from(self.rank(id)))).collect();
        serde_json::json!({
            "type": "ROW_BADGE_ORDER",
            "order": self.order,
            "ranks": ranks,
            "unknown": self.unknown,
        })
        .to_string()
    }
}

impl Default for BadgeRank {
    fn default() -> Self {
        Self::from_order(default_order().to_vec())
    }
}

static DEFAULT_RANK: LazyLock<Arc<BadgeRank>> = LazyLock::new(|| Arc::new(BadgeRank::default()));

/// The viewer's order as last read from settings (`set_from`).
static CURRENT: RwLock<Option<Arc<BadgeRank>>> = RwLock::new(None);

/// The viewer's current ranks; the default before settings are read.
pub fn current() -> Arc<BadgeRank> {
    CURRENT.read().ok().and_then(|g| g.clone()).unwrap_or_else(|| DEFAULT_RANK.clone())
}

/// Takes the order from settings (every settings change, through
/// `chat_row_view::refresh`). Answers whether the resolved order changed.
pub fn set_from(settings: &Settings) -> bool {
    let next = resolve(&settings.chat_design.badge_order);
    let Ok(mut guard) = CURRENT.write() else {
        return false;
    };
    let changed = match guard.as_ref() {
        Some(rank) => rank.order() != next.as_slice(),
        None => next.as_slice() != default_order(),
    };
    if changed || guard.is_none() {
        *guard = Some(Arc::new(BadgeRank::from_order(next)));
    }
    changed
}

/// Orders every answer and `badge-order-changed` event: higher is newer.
static BADGE_ORDER_REV: AtomicU64 = AtomicU64::new(0);

/// The current revision.
pub fn rev() -> u64 {
    BADGE_ORDER_REV.load(Ordering::SeqCst)
}

/// Called under the settings lock with the stored order before and after a
/// write: bumps and answers the new revision when the resolved order changed,
/// None otherwise.
pub fn note_write(before: &[String], after: &[String]) -> Option<u64> {
    (resolve(before) != resolve(after)).then(|| BADGE_ORDER_REV.fetch_add(1, Ordering::SeqCst) + 1)
}

/// The `badge-order-changed` payload.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct BadgeOrderChanged {
    pub order: Vec<String>,
    pub rev: u64,
    /// The window label of the page that asked (`edit_settings_list`'s
    /// `origin`); absent for Rust's own writes (a reset, `/setting`, an import).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub writer: Option<String>,
}

pub fn changed_payload(order: Vec<String>, rev: u64, writer: Option<&str>) -> BadgeOrderChanged {
    BadgeOrderChanged { order, rev, writer: writer.map(str::to_string) }
}

/// A relative edit of the order. `from` is the order the page saw when it
/// made the edit; a different current order refuses it as stale.
#[derive(Debug, Clone, PartialEq, Eq, Deserialize)]
#[serde(tag = "op", rename_all = "lowercase")]
pub enum OrderOp {
    Move { id: String, to: usize, from: Vec<String> },
    Swap { a: String, b: String, from: Vec<String> },
    Reset,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum OrderOutcome {
    Applied,
    Unchanged,
    Stale,
}

/// Applies `op` to the stored list. Answers the outcome and the list to store:
/// on `Applied` the new resolved order, or `[]` when it equals the default
/// (unknown ids are not carried); on `Unchanged` and `Stale` the stored list as
/// it was (nothing is written).
pub fn apply_order_op(stored: &[String], op: &OrderOp) -> Result<(OrderOutcome, Vec<String>), String> {
    let current = resolve(stored);
    let next = match op {
        OrderOp::Move { id, to, from } => {
            if resolve(from) != current {
                return Ok((OrderOutcome::Stale, stored.to_vec()));
            }
            let Some(at) = current.iter().position(|t| t == id) else {
                return Err(crate::services::i18n::t("rs-badge-order-not-in-order"));
            };
            let to = (*to).min(current.len() - 1);
            if at == to {
                return Ok((OrderOutcome::Unchanged, stored.to_vec()));
            }
            let mut next = current;
            let moved = next.remove(at);
            next.insert(to, moved);
            next
        }
        OrderOp::Swap { a, b, from } => {
            if resolve(from) != current {
                return Ok((OrderOutcome::Stale, stored.to_vec()));
            }
            if a == b {
                return Ok((OrderOutcome::Unchanged, stored.to_vec()));
            }
            let (Some(i), Some(j)) = (current.iter().position(|t| t == a), current.iter().position(|t| t == b)) else {
                return Err(crate::services::i18n::t("rs-badge-order-not-in-order"));
            };
            let mut next = current;
            next.swap(i, j);
            next
        }
        OrderOp::Reset => {
            if stored.is_empty() {
                return Ok((OrderOutcome::Unchanged, Vec::new()));
            }
            return Ok((OrderOutcome::Applied, Vec::new()));
        }
    };
    let store = if next.as_slice() == default_order() { Vec::new() } else { next };
    Ok((OrderOutcome::Applied, store))
}

/// What `edit_settings_list` answers for `chat_design.badge_order`.
pub fn order_answer(outcome: OrderOutcome, stored: &[String], rev: u64) -> serde_json::Value {
    serde_json::json!({ "outcome": outcome, "order": resolve(stored), "rev": rev })
}

/// Serializes the tests that set `CURRENT` or read `rev`.
#[cfg(test)]
pub(crate) static TEST_LOCK: std::sync::Mutex<()> = std::sync::Mutex::new(());

/// Sets the current order for a test (`None` forgets it); hold `TEST_LOCK`.
#[cfg(test)]
pub(crate) fn set_current_for_test(stored: Option<&[String]>) {
    if let Ok(mut guard) = CURRENT.write() {
        *guard = stored.map(|s| Arc::new(BadgeRank::from_stored(s)));
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[derive(Deserialize)]
    struct ResolveCase {
        name: String,
        #[serde(default)]
        default: Option<Vec<String>>,
        stored: Vec<serde_json::Value>,
        resolved: Vec<String>,
    }

    #[derive(Deserialize)]
    struct RankCase {
        name: String,
        stored: Vec<String>,
        tiers: Vec<String>,
        sorted: Vec<String>,
    }

    #[derive(Deserialize)]
    struct TierCase {
        provider: String,
        key: String,
        tier: String,
    }

    #[derive(Deserialize)]
    struct OpCase {
        name: String,
        stored: Vec<String>,
        op: OrderOp,
        outcome: String,
        #[serde(default)]
        stored_after: Vec<String>,
        #[serde(default)]
        error: Option<String>,
    }

    #[derive(Deserialize)]
    struct Cases {
        resolve_cases: Vec<ResolveCase>,
        rank_cases: Vec<RankCase>,
        tier_cases: Vec<TierCase>,
        op_cases: Vec<OpCase>,
    }

    fn cases() -> Cases {
        serde_json::from_str(include_str!("../../../src/utils/badgeTierOrder.json")).unwrap()
    }

    fn strings(list: &[&str]) -> Vec<String> {
        list.iter().map(|s| s.to_string()).collect()
    }

    #[test]
    fn shared_cases() {
        let file = cases();
        assert!(file.resolve_cases.len() >= 10);
        for c in file.resolve_cases {
            // Non-strings are dropped at load (`lenient_string_list`), as here.
            let stored: Vec<String> = c.stored.iter().filter_map(|v| v.as_str().map(str::to_string)).collect();
            let got = match &c.default {
                Some(d) => resolve_with(&stored, d),
                None => resolve(&stored),
            };
            assert_eq!(got, c.resolved, "resolve case {}", c.name);
        }
        assert!(file.rank_cases.len() >= 6);
        for c in file.rank_cases {
            let rank = BadgeRank::from_stored(&c.stored);
            let mut tiers = c.tiers.clone();
            tiers.sort_by_key(|t| rank.rank(t));
            assert_eq!(tiers, c.sorted, "rank case {}", c.name);
        }
        assert!(file.tier_cases.len() >= 14);
        for c in file.tier_cases {
            assert_eq!(tier_id(&c.provider, &c.key), c.tier, "tier of {} {}", c.provider, c.key);
        }
    }

    #[test]
    fn op_cases() {
        let file = cases();
        assert!(file.op_cases.len() >= 14);
        for c in file.op_cases {
            let got = apply_order_op(&c.stored, &c.op);
            match c.outcome.as_str() {
                "error" => assert_eq!(got, Err(c.error.clone().unwrap()), "op case {}", c.name),
                outcome => {
                    let (o, after) = got.unwrap_or_else(|e| panic!("op case {}: {e}", c.name));
                    let want = match outcome {
                        "applied" => OrderOutcome::Applied,
                        "unchanged" => OrderOutcome::Unchanged,
                        "stale" => OrderOutcome::Stale,
                        other => panic!("op case {}: unknown outcome {other}", c.name),
                    };
                    assert_eq!(o, want, "op case {}", c.name);
                    assert_eq!(after, c.stored_after, "op case {}", c.name);
                }
            }
        }
    }

    #[test]
    fn default_order_is_todays_draw() {
        let d = default_order();
        assert_eq!(d.len(), 17);
        assert_eq!((d[0].as_str(), d[1].as_str(), d[16].as_str()), ("platform", "7tv", "streamnook"));
        let clients: Vec<&str> = d.iter().map(String::as_str).filter(|t| is_chat_client(t)).collect();
        assert_eq!(clients.len(), 14);
        let without_custom: Vec<&str> = clients.iter().copied().filter(|t| *t != HOMIES_CUSTOM_TIER).collect();
        assert_eq!(without_custom, crate::services::badge_service::THIRD_PARTY_ORDER.to_vec());
        let group_keys: Vec<&str> = crate::services::profile_view::PROVIDER_GROUPS.iter().map(|(k, _)| *k).collect();
        assert_eq!(without_custom, group_keys);
        let custom = d.iter().position(|t| t == HOMIES_CUSTOM_TIER).unwrap();
        assert_eq!(d[custom + 1], "homies", "the custom badge sits right before the Homies role badge");
    }

    #[test]
    fn ranks_are_even_and_the_unknown_rank_follows_the_rightmost_client() {
        let rank = BadgeRank::default();
        assert!(rank.is_default());
        assert_eq!(rank.rank("platform"), 0);
        assert_eq!(rank.rank("streamnook"), 32);
        assert_eq!(rank.unknown(), 31);
        assert_eq!(rank.rank("some-new-client"), 31);
        let moved = BadgeRank::from_stored(&strings(&["platform", "7tv", "streamnook", "ffz"]));
        assert!(!moved.is_default());
        assert_eq!(moved.rank("streamnook"), 4);
        assert_eq!(moved.unknown(), 33, "after chatlee, now last");
    }

    #[test]
    fn badge_order_frame_lists_every_rank() {
        let rank = BadgeRank::from_stored(&strings(&["streamnook", "platform"]));
        let frame: serde_json::Value = serde_json::from_str(&rank.frame()).unwrap();
        assert_eq!(frame["type"], "ROW_BADGE_ORDER");
        let order: Vec<&str> = frame["order"].as_array().unwrap().iter().map(|v| v.as_str().unwrap()).collect();
        assert_eq!(order.len(), 17);
        assert_eq!(&order[..3], ["streamnook", "platform", "7tv"]);
        let ranks = frame["ranks"].as_object().unwrap();
        assert_eq!(ranks.len(), 17);
        for (i, id) in order.iter().enumerate() {
            assert_eq!(ranks[*id], (2 * i) as u64, "{id}");
        }
        assert_eq!(frame["unknown"], 33, "after chatlee, last");
    }

    #[test]
    fn the_current_order_follows_settings_and_answers_a_change() {
        let _g = TEST_LOCK.lock().unwrap_or_else(|e| e.into_inner());
        set_current_for_test(None);
        let mut settings = Settings::default();
        assert!(!set_from(&settings), "the default at first read is no change");
        assert!(current().is_default());
        settings.chat_design.badge_order = strings(&["7tv"]);
        assert!(!set_from(&settings), "a list that resolves to the default is no change");
        settings.chat_design.badge_order = strings(&["streamnook", "platform"]);
        assert!(set_from(&settings));
        assert_eq!(current().order()[0], "streamnook");
        assert!(!set_from(&settings), "the same order again is no change");
        set_current_for_test(None);
    }

    #[test]
    fn the_rev_moves_only_when_the_order_changes() {
        let _g = TEST_LOCK.lock().unwrap_or_else(|e| e.into_inner());
        let start = rev();
        assert_eq!(note_write(&[], &strings(&["7tv"])), None, "['7tv'] resolves to the default");
        assert_eq!(note_write(&[], &[]), None);
        assert_eq!(rev(), start);
        let moved = strings(&["streamnook", "platform"]);
        assert_eq!(note_write(&[], &moved), Some(start + 1));
        assert_eq!(rev(), start + 1);
        assert_eq!(note_write(&moved, &moved), None, "an unchanged write keeps the rev");
        assert_eq!(rev(), start + 1);
    }

    #[test]
    fn badge_order_event_names_the_writer() {
        let named = serde_json::to_value(changed_payload(strings(&["platform"]), 5, Some("main"))).unwrap();
        assert_eq!(named["writer"], "main");
        assert_eq!(named["rev"], 5);
        assert_eq!(named["order"][0], "platform");
        let none = serde_json::to_value(changed_payload(strings(&["platform"]), 6, None)).unwrap();
        assert!(none.get("writer").is_none(), "a Rust write names no writer: {none}");
    }

    #[test]
    fn the_order_answer_carries_the_resolved_order_and_rev() {
        let answer = order_answer(OrderOutcome::Stale, &[], 9);
        assert_eq!(answer["outcome"], "stale");
        assert_eq!(answer["rev"], 9);
        assert_eq!(answer["order"].as_array().unwrap().len(), 17);
    }
}
