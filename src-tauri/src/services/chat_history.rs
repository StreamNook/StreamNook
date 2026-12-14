//! Bounded per-channel chat history ring for search (Ctrl+F) and the
//! mentions feed backfill. Rust-owned so every window reads one copy and the
//! corpus never crosses IPC: `search` returns at most `limit` compact hits.
//!
//! Entries are compact (no wire frame, no segments): roughly 300 bytes each.
//! The cap is `chat_query.history_cap` (default 1000 per joined channel,
//! clamped 200..5000), pushed here by `ChatRules::refresh`. A channel's ring
//! is created on its first message and dropped when the channel is parted.
//!
//! Search syntax follows Chatterino's search popup: free words are a
//! case-insensitive substring match on the text; `from:name`, `in:channel`,
//! `badge:name`, `subtier:N`, `has:link`, `regex:pattern`, and
//! `is:{sub,subscription,highlighted,system,first-msg,cheer-msg,redemption,
//! reply,shared,deleted,mention}` narrow it; a `!` prefix negates any of
//! them; commas separate alternatives; quotes allow spaces.

use crate::models::chat_layout::ChatMessage;
use crate::services::chat_rules::{
    MessageFacts, F_CHEER, F_DELETED, F_FIRST, F_HIGHLIGHTED, F_HIGHLIGHT_RULE, F_LINK,
    F_MENTION, F_REDEEMED, F_REPLY, F_SHARED, F_SUB, F_SYSTEM, MAX_HISTORY_CAP,
    MIN_HISTORY_CAP,
};
use regex::Regex;
use serde::Serialize;
use std::collections::{HashMap, HashSet, VecDeque};
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::{Mutex, OnceLock};

pub struct HistEntry {
    pub id: String,
    pub ts_ms: i64,
    pub login: String,
    pub display: String,
    pub user_id: String,
    pub content: String,
    pub color: Option<String>,
    /// `name/version` lowercased.
    pub badge_keys: Vec<String>,
    pub sub_length: i64,
    pub flags: u32,
    pub msg_type: Option<String>,
}

#[derive(Serialize, Clone, Debug)]
pub struct SearchHit {
    pub id: String,
    pub channel: String,
    pub ts_ms: i64,
    pub login: String,
    pub display_name: String,
    pub user_id: String,
    pub content: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub color: Option<String>,
    pub flags: u32,
}

/// One recent chatter recovered from the channel's history ring, carrying the
/// badges from their newest non-shared message so role buckets stay accurate.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct RecentChatter {
    pub login: String,
    pub user_id: String,
    pub display: String,
    pub badge_keys: Vec<String>,
}

/// One held message as a moderation sweep reads it.
#[derive(Clone, Debug, PartialEq)]
pub struct SweepEntry {
    pub id: String,
    pub user_id: String,
    pub login: String,
    pub display: String,
    pub content: String,
    pub ts_ms: i64,
}

#[derive(Serialize, Clone, Debug)]
pub struct HistoryStats {
    pub channels: usize,
    pub entries: usize,
    pub cap: usize,
}

static RINGS: OnceLock<Mutex<HashMap<String, VecDeque<HistEntry>>>> = OnceLock::new();
/// Hard cap on distinct channels held in memory so channel hopping (including
/// non-Twitch platforms that don't call `clear_channel`) stays bounded.
const MAX_RING_CHANNELS: usize = 32;
static CAP: AtomicUsize = AtomicUsize::new(1000);
/// How many of a ring's newest entries the duplicate check reads: more than a
/// rejoin backfill (recent-messages sends up to 800) can overlap.
const DEDUPE_WINDOW: usize = 1000;

fn rings() -> &'static Mutex<HashMap<String, VecDeque<HistEntry>>> {
    RINGS.get_or_init(|| Mutex::new(HashMap::new()))
}

/// A channel's Twitch id (`room-id`) to its ring key, learned from the
/// messages pushed, so events that know a channel only by id find its ring.
static ROOM_KEYS: OnceLock<Mutex<HashMap<String, String>>> = OnceLock::new();

fn room_keys() -> &'static Mutex<HashMap<String, String>> {
    ROOM_KEYS.get_or_init(|| Mutex::new(HashMap::new()))
}

/// The newest look (badges, colour) a user showed in one ring. Shared-chat
/// rows are skipped: they wear the badges of the channel they came from.
fn newest_look<'a>(
    ring: impl DoubleEndedIterator<Item = &'a HistEntry>,
    user_id: &str,
) -> Option<(Vec<String>, Option<String>)> {
    ring.rev()
        .find(|e| e.user_id == user_id && e.flags & F_SHARED == 0)
        .map(|e| (e.badge_keys.clone(), e.color.clone()))
}

pub struct ChatHistory;

impl ChatHistory {
    pub fn set_cap(cap: usize) {
        let cap = cap.clamp(MIN_HISTORY_CAP, MAX_HISTORY_CAP);
        let old = CAP.swap(cap, Ordering::AcqRel);
        if cap < old {
            if let Ok(mut map) = rings().lock() {
                for ring in map.values_mut() {
                    while ring.len() > cap {
                        ring.pop_front();
                    }
                }
            }
        }
    }

    pub fn cap() -> usize {
        CAP.load(Ordering::Acquire)
    }

    /// O(1) push with eviction. Called on the IRC lane after evaluation; the
    /// lock is uncontended except during a search.
    pub fn push(msg: &ChatMessage, facts: &MessageFacts<'_>, highlighted: bool, mentioned: bool) {
        if msg.id.is_empty() || facts.channel_key.is_empty() {
            return;
        }
        let mut flags = facts.flags;
        if highlighted {
            flags |= F_HIGHLIGHT_RULE;
        }
        if mentioned {
            flags |= F_MENTION;
        }
        let entry = HistEntry {
            id: msg.id.clone(),
            ts_ms: facts.ts_ms,
            login: facts.login.clone(),
            display: msg.display_name.clone(),
            user_id: msg.user_id.clone(),
            content: msg.content.clone(),
            color: msg.color.clone(),
            badge_keys: facts.badge_keys.clone(),
            sub_length: facts.sub_length,
            flags,
            msg_type: msg.metadata.msg_type.clone(),
        };
        let cap = Self::cap();
        let Ok(mut map) = rings().lock() else { return };
        if !map.contains_key(&facts.channel_key) && map.len() >= MAX_RING_CHANNELS {
            // Evict the least-recently-active channel ring (smallest newest ts_ms).
            if let Some(evict_key) = map
                .iter()
                .min_by_key(|(_, dq)| dq.back().map(|e| e.ts_ms).unwrap_or(0))
                .map(|(k, _)| k.clone())
            {
                map.remove(&evict_key);
                if let Ok(mut rooms) = room_keys().lock() {
                    rooms.retain(|_, v| v != &evict_key);
                }
            }
        }
        let ring = match map.entry(facts.channel_key.clone()) {
            std::collections::hash_map::Entry::Occupied(o) => o.into_mut(),
            std::collections::hash_map::Entry::Vacant(v) => {
                // A channel's id is learned once, when its ring is made; the
                // messages after that add nothing here.
                if let Some(room) = msg.tags.get("room-id").filter(|r| !r.is_empty()) {
                    if let Ok(mut rooms) = room_keys().lock() {
                        rooms.insert(room.clone(), facts.channel_key.clone());
                    }
                }
                v.insert(VecDeque::with_capacity(64))
            }
        };
        // One entry per message id: a backfill that overlaps what already
        // arrived live (a rejoin, a reconnect) must not list it twice. An
        // overlap is always among the newest rows, so only those are scanned:
        // this runs per live message under the lock search also takes, and a
        // ring holds up to 5000.
        if ring.iter().rev().take(DEDUPE_WINDOW).any(|e| e.id == entry.id) {
            return;
        }
        if ring.len() >= cap {
            ring.pop_front();
        }
        ring.push_back(entry);
    }

    /// The badges (`name/version`, in chat order) and name colour a user last
    /// showed in a channel, found by the channel's Twitch id. For events that
    /// name a user but carry no chat badges, such as a channel points
    /// redemption, so their row wears what the user's chat rows wear.
    pub fn last_look(room_id: &str, user_id: &str) -> Option<(Vec<String>, Option<String>)> {
        if room_id.is_empty() || user_id.is_empty() {
            return None;
        }
        let key = room_keys().lock().ok()?.get(room_id)?.clone();
        let map = rings().lock().ok()?;
        newest_look(map.get(&key)?.iter(), user_id)
    }

    /// Most recent non-empty Twitch chat color seen for `user_id` across ALL
    /// open channel rings (Twitch chat color is account-wide), so a channel
    /// point redemption row wears the user's real color even if they haven't
    /// spoken in this specific room yet (SN-533).
    pub fn last_color(user_id: &str) -> Option<String> {
        if user_id.is_empty() {
            return None;
        }
        let map = rings().lock().ok()?;
        let mut best: Option<(i64, String)> = None;
        for ring in map.values() {
            for e in ring.iter().rev() {
                if e.user_id == user_id {
                    if let Some(ref c) = e.color {
                        if !c.is_empty() {
                            if best.as_ref().is_none_or(|(ts, _)| e.ts_ms > *ts) {
                                best = Some((e.ts_ms, c.clone()));
                            }
                            break;
                        }
                    }
                }
            }
        }
        best.map(|(_, c)| c)
    }

    /// Mark a message deleted (CLEARMSG) so `is:deleted` can find it.
    pub fn mark_deleted(channel: &str, msg_id: &str) {
        let key = channel.trim_start_matches('#').to_lowercase();
        let Ok(mut map) = rings().lock() else { return };
        if let Some(ring) = map.get_mut(&key) {
            if let Some(e) = ring.iter_mut().rev().find(|e| e.id == msg_id) {
                e.flags |= F_DELETED;
            }
        }
    }

    /// Mark every message from a user deleted (CLEARCHAT with a target).
    pub fn mark_user_cleared(channel: &str, user_id: &str) {
        let key = channel.trim_start_matches('#').to_lowercase();
        let Ok(mut map) = rings().lock() else { return };
        if let Some(ring) = map.get_mut(&key) {
            for e in ring.iter_mut().filter(|e| e.user_id == user_id) {
                e.flags |= F_DELETED;
            }
        }
    }

    /// A sender's recent messages in every ring, as (channel key, message id,
    /// text): at most the newest `per_channel` entries of each ring are looked
    /// at, and only messages sent at or after `since_ms`. For repainting rows
    /// when something about the sender (their 7TV personal set) arrives after
    /// their messages did.
    pub fn recent_by_user(user_id: &str, since_ms: i64, per_channel: usize) -> Vec<(String, String, String)> {
        let Ok(map) = rings().lock() else { return Vec::new() };
        let mut out = Vec::new();
        for (channel, ring) in map.iter() {
            for e in ring.iter().rev().take(per_channel) {
                if e.user_id == user_id && e.ts_ms >= since_ms {
                    out.push((channel.clone(), e.id.clone(), e.content.clone()));
                }
            }
        }
        out
    }

    /// Everyone who chatted in a channel at or after `since_ms`, newest first,
    /// carrying the `badge_keys` from their latest non-shared, non-system
    /// message so the viewer list keeps broadcaster/mod/VIP roles for
    /// historical chatters (SN-898).
    pub fn recent_chatters_with_badges(channel: &str, since_ms: i64) -> Vec<RecentChatter> {
        let key = channel.trim_start_matches('#').to_lowercase();
        let Ok(map) = rings().lock() else { return Vec::new() };
        let Some(ring) = map.get(&key) else { return Vec::new() };
        let mut seen = std::collections::HashSet::new();
        let mut out = Vec::new();
        for e in ring.iter().rev() {
            if e.ts_ms < since_ms || e.login.is_empty() || e.flags & (F_SHARED | F_SYSTEM) != 0 {
                continue;
            }
            let login_lower = e.login.to_lowercase();
            if seen.insert(login_lower.clone()) {
                out.push(RecentChatter {
                    login: login_lower,
                    user_id: e.user_id.clone(),
                    display: e.display.clone(),
                    badge_keys: e.badge_keys.clone(),
                });
            }
        }
        out
    }

    /// Everyone who chatted in a channel at or after `since_ms`, newest first,
    /// one `(login, user_id, display_name)` per person. Shared-chat rows are
    /// skipped (their senders are in the other channel) and so are system rows.
    pub fn recent_chatters(channel: &str, since_ms: i64) -> Vec<(String, String, String)> {
        Self::recent_chatters_with_badges(channel, since_ms)
            .into_iter()
            .map(|c| (c.login, c.user_id, c.display))
            .collect()
    }

    /// Every message `channel` holds that was sent at or after `since_ms`,
    /// oldest first, for a moderation sweep (`/nuke`'s look-back window).
    pub fn since(channel: &str, since_ms: i64) -> Vec<SweepEntry> {
        let key = channel.trim_start_matches('#').to_lowercase();
        let Ok(map) = rings().lock() else { return Vec::new() };
        let Some(ring) = map.get(&key) else { return Vec::new() };
        ring.iter()
            .filter(|e| e.ts_ms >= since_ms)
            .map(|e| SweepEntry {
                id: e.id.clone(),
                user_id: e.user_id.clone(),
                login: e.login.clone(),
                display: e.display.clone(),
                content: e.content.clone(),
                ts_ms: e.ts_ms,
            })
            .collect()
    }

    /// The text of the newest `limit` messages `channel` holds, oldest first.
    pub fn recent_texts(channel: &str, limit: usize) -> Vec<String> {
        let key = channel.trim_start_matches('#').to_lowercase();
        let Ok(map) = rings().lock() else { return Vec::new() };
        let Some(ring) = map.get(&key) else { return Vec::new() };
        ring.iter().skip(ring.len().saturating_sub(limit)).map(|e| e.content.clone()).collect()
    }

    /// Drop a channel's ring. Called when its last consumer parts.
    pub fn clear_channel(channel: &str) {
        let key = channel.trim_start_matches('#').to_lowercase();
        if let Ok(mut map) = rings().lock() {
            map.remove(&key);
        }
        if let Ok(mut rooms) = room_keys().lock() {
            rooms.retain(|_, v| v != &key);
        }
    }

    pub fn clear_all() {
        if let Ok(mut map) = rings().lock() {
            map.clear();
        }
        if let Ok(mut rooms) = room_keys().lock() {
            rooms.clear();
        }
    }

    pub fn stats() -> HistoryStats {
        let (channels, entries) = rings()
            .lock()
            .map(|m| (m.len(), m.values().map(|r| r.len()).sum()))
            .unwrap_or((0, 0));
        HistoryStats {
            channels,
            entries,
            cap: Self::cap(),
        }
    }

    pub fn search(channel: Option<&str>, query: &str, limit: usize) -> Result<Vec<SearchHit>, String> {
        Self::search_scoped(channel, None, query, limit)
    }

    pub fn search_scoped(
        channel: Option<&str>,
        channels: Option<&[String]>,
        query: &str,
        limit: usize,
    ) -> Result<Vec<SearchHit>, String> {
        let q = SearchQuery::parse(query)?;
        let limit = limit.clamp(1, 500);
        let key = channel.map(|c| c.trim().trim_start_matches('#').to_lowercase());
        let allow: Option<HashSet<String>> = if key.is_some() {
            None
        } else {
            channels.map(|list| {
                list.iter()
                    .map(|c| c.trim().trim_start_matches('#').to_lowercase())
                    .filter(|c| !c.is_empty())
                    .collect()
            })
        };
        if let Some(ref set) = allow {
            if set.is_empty() {
                return Ok(Vec::new());
            }
        }
        let map = rings().lock().map_err(|e| e.to_string())?;
        let mut hits: Vec<SearchHit> = Vec::new();
        let mut scan = |ch: &str, ring: &VecDeque<HistEntry>| {
            for e in ring.iter().rev() {
                if q.matches(ch, e) {
                    hits.push(SearchHit {
                        id: e.id.clone(),
                        channel: ch.to_string(),
                        ts_ms: e.ts_ms,
                        login: e.login.clone(),
                        display_name: e.display.clone(),
                        user_id: e.user_id.clone(),
                        content: e.content.clone(),
                        color: e.color.clone(),
                        flags: e.flags,
                    });
                }
            }
        };
        match (key, allow) {
            (Some(k), _) => {
                if let Some(ring) = map.get(&k) {
                    scan(&k, ring);
                }
            }
            (None, Some(set)) => {
                for (ch, ring) in map.iter() {
                    if set.contains(ch) {
                        scan(ch, ring);
                    }
                }
            }
            (None, None) => {
                for (ch, ring) in map.iter() {
                    scan(ch, ring);
                }
            }
        }
        hits.sort_by(|a, b| b.ts_ms.cmp(&a.ts_ms));
        hits.truncate(limit);
        Ok(hits)
    }
}

// ---------------------------------------------------------------------------
// Query language
// ---------------------------------------------------------------------------

#[derive(Debug)]
enum Pred {
    Text(String),
    From(Vec<String>),
    In(Vec<String>),
    Badge(Vec<String>),
    SubTier(Vec<i64>),
    Has(Vec<String>),
    Is(Vec<String>),
    Regex(Regex),
}

#[derive(Debug)]
struct Term {
    negate: bool,
    pred: Pred,
}

pub struct SearchQuery {
    terms: Vec<Term>,
}

fn split_terms(input: &str) -> Vec<String> {
    let mut out = Vec::new();
    let mut cur = String::new();
    let mut in_quote = false;
    for c in input.chars() {
        match c {
            '"' => in_quote = !in_quote,
            ' ' | '\t' | '\n' if !in_quote => {
                if !cur.is_empty() {
                    out.push(std::mem::take(&mut cur));
                }
            }
            _ => cur.push(c),
        }
    }
    if !cur.is_empty() {
        out.push(cur);
    }
    out
}

fn list(v: &str) -> Vec<String> {
    v.split(',')
        .map(|s| s.trim().trim_start_matches('@').trim_start_matches('#').to_lowercase())
        .filter(|s| !s.is_empty())
        .collect()
}

impl SearchQuery {
    pub fn parse(input: &str) -> Result<SearchQuery, String> {
        let mut terms = Vec::new();
        for raw in split_terms(input.trim()) {
            let (negate, body) = match raw.strip_prefix('!') {
                Some(rest) => (true, rest.to_string()),
                None => (false, raw),
            };
            if body.is_empty() {
                continue;
            }
            let pred = match body.split_once(':') {
                Some(("from", v)) => Pred::From(list(v)),
                Some(("in", v)) => Pred::In(list(v)),
                Some(("badge", v)) => Pred::Badge(list(v)),
                Some(("subtier", v)) => Pred::SubTier(
                    list(v).iter().filter_map(|s| s.parse::<i64>().ok()).collect(),
                ),
                Some(("has", v)) => Pred::Has(list(v)),
                Some(("is", v)) => Pred::Is(list(v)),
                Some(("regex", v)) => {
                    let re = Regex::new(&format!("(?i){}", v)).map_err(|e| e.to_string())?;
                    Pred::Regex(re)
                }
                _ => Pred::Text(body.to_lowercase()),
            };
            terms.push(Term { negate, pred });
        }
        Ok(SearchQuery { terms })
    }

    fn matches(&self, channel: &str, e: &HistEntry) -> bool {
        self.terms.iter().all(|t| {
            let hit = match &t.pred {
                Pred::Text(s) => e.content.to_lowercase().contains(s.as_str()),
                Pred::From(names) => names.iter().any(|n| *n == e.login || *n == e.display.to_lowercase()),
                Pred::In(chs) => chs.iter().any(|c| c == channel || channel.ends_with(&format!(":{}", c))),
                Pred::Badge(names) => names.iter().any(|n| {
                    e.badge_keys
                        .iter()
                        .any(|k| k == n || k.starts_with(&format!("{}/", n)))
                }),
                Pred::SubTier(tiers) => {
                    // subscriber/<version>: 0 = tier 1, 2000 = tier 2, 3000 = tier 3;
                    // versions above 1000 encode tier in the thousands digit.
                    let tier = e
                        .badge_keys
                        .iter()
                        .find_map(|k| k.strip_prefix("subscriber/"))
                        .and_then(|v| v.parse::<i64>().ok())
                        .map(|v| if v >= 1000 { v / 1000 } else { 1 });
                    tier.map(|t| tiers.contains(&t)).unwrap_or(false)
                }
                Pred::Has(what) => what.iter().any(|w| match w.as_str() {
                    "link" => e.flags & F_LINK != 0,
                    _ => false,
                }),
                Pred::Is(kinds) => kinds.iter().any(|k| match k.as_str() {
                    "sub" | "subscription" => e.flags & F_SUB != 0,
                    "highlighted" => e.flags & (F_HIGHLIGHTED | F_HIGHLIGHT_RULE) != 0,
                    "system" => e.flags & F_SYSTEM != 0,
                    "first-msg" => e.flags & F_FIRST != 0,
                    "cheer-msg" => e.flags & F_CHEER != 0,
                    "redemption" => e.flags & F_REDEEMED != 0,
                    "reply" => e.flags & F_REPLY != 0,
                    "shared" => e.flags & F_SHARED != 0,
                    "deleted" => e.flags & F_DELETED != 0,
                    "mention" => e.flags & F_MENTION != 0,
                    _ => false,
                }),
                Pred::Regex(re) => re.is_match(&e.content),
            };
            hit != t.negate
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn entry(login: &str, content: &str, flags: u32) -> HistEntry {
        HistEntry {
            id: format!("{}-{}", login, content.len()),
            ts_ms: 0,
            login: login.into(),
            display: login.to_uppercase(),
            user_id: "1".into(),
            content: content.into(),
            color: None,
            badge_keys: vec!["subscriber/2012".into(), "moderator/1".into()],
            sub_length: 12,
            flags,
            msg_type: None,
        }
    }

    #[test]
    fn recent_chatters_are_distinct_recent_and_local() {
        let mut old = entry("carol", "earlier", 0);
        old.ts_ms = 10;
        let mut a = entry("alice", "hi", 0);
        a.ts_ms = 100;
        let mut b = entry("bob", "yo", 0);
        b.ts_ms = 110;
        let mut a2 = entry("alice", "again", 0);
        a2.ts_ms = 120;
        let mut shared = entry("dave", "from elsewhere", F_SHARED);
        shared.ts_ms = 130;
        let mut system = entry("eve", "subscribed", F_SYSTEM);
        system.ts_ms = 140;
        rings().lock().unwrap().insert(
            "recentchatterstest".into(),
            VecDeque::from(vec![old, a, b, a2, shared, system]),
        );
        let logins: Vec<String> = ChatHistory::recent_chatters("#RecentChattersTest", 50)
            .into_iter()
            .map(|(login, _, _)| login)
            .collect();
        assert_eq!(logins, vec!["alice", "bob"]);
        assert!(ChatHistory::recent_chatters("nosuchchannel", 0).is_empty());
    }

    #[test]
    fn a_users_newest_own_row_gives_their_look() {
        let mut older = entry("bob", "hi", 0);
        older.badge_keys = vec!["subscriber/12".into()];
        older.color = Some("#111111".into());
        let mut newer = entry("bob", "hello", 0);
        newer.badge_keys = vec!["subscriber/12".into(), "sub-gifter/25".into()];
        newer.color = Some("#222222".into());
        let mut shared = entry("bob", "from elsewhere", F_SHARED);
        shared.badge_keys = vec!["vip/1".into()];
        let ring = vec![older, newer, shared];
        let (badges, color) = newest_look(ring.iter(), "1").expect("a look");
        assert_eq!(badges, vec!["subscriber/12".to_string(), "sub-gifter/25".to_string()]);
        assert_eq!(color.as_deref(), Some("#222222"));
        assert!(newest_look(ring.iter(), "2").is_none());
    }

    #[test]
    fn query_predicates() {
        let e = entry("bob", "check https://x.y out", F_LINK | F_REPLY);
        let ok = |q: &str| SearchQuery::parse(q).unwrap().matches("forsen", &e);
        assert!(ok("check"));
        assert!(ok("CHECK out"));
        assert!(!ok("missing"));
        assert!(ok("from:bob"));
        assert!(ok("from:alice,BOB"));
        assert!(ok("!from:alice"));
        assert!(!ok("!from:bob"));
        assert!(ok("in:forsen"));
        assert!(ok("badge:moderator"));
        assert!(ok("badge:subscriber"));
        assert!(!ok("badge:vip"));
        assert!(ok("subtier:2"));
        assert!(!ok("subtier:1,3"));
        assert!(ok("has:link"));
        assert!(!ok("!has:link"));
        assert!(ok("is:reply"));
        assert!(!ok("is:sub"));
        assert!(ok("regex:^che.k"));
        assert!(ok("\"check https\""));
        assert!(SearchQuery::parse("regex:(").is_err());
    }

    #[test]
    fn ring_caps_and_searches_newest_first() {
        // Only this test's own ring: the rings are shared with the other
        // tests, which run at the same time.
        ChatHistory::clear_channel("ringtest");
        ChatHistory::set_cap(200);
        let mut m = crate::models::chat_layout::ChatMessage {
            id: String::new(),
            user_id: "1".into(),
            username: "bob".into(),
            display_name: "Bob".into(),
            color: None,
            badges: vec![],
            timestamp: "0".into(),
            content: String::new(),
            provider: "twitch".into(),
            channel: "#ringtest".into(),
            received_at_ms: None,
            badges_resolved: false,
            emotes: vec![],
            tags: HashMap::new(),
            layout: Default::default(),
            segments: vec![],
            metadata: Default::default(),
        };
        for i in 0..250 {
            m.id = format!("id{}", i);
            m.content = format!("message number {}", i);
            m.tags.insert("tmi-sent-ts".into(), i.to_string());
            let facts = MessageFacts::from_message(&m);
            ChatHistory::push(&m, &facts, false, false);
        }
        // The same message again (a backfill overlapping live rows) is not a
        // second entry.
        m.id = "id249".into();
        m.content = "message number 249 again".into();
        let facts = MessageFacts::from_message(&m);
        ChatHistory::push(&m, &facts, false, false);
        assert!(ChatHistory::search(Some("ringtest"), "again", 5).unwrap().is_empty());
        assert_eq!(rings().lock().unwrap()["ringtest"].len(), 200);
        assert!(ChatHistory::stats().entries >= 200);
        let hits = ChatHistory::search(Some("ringtest"), "number 24", 10).unwrap();
        assert_eq!(hits.len(), 10);
        assert_eq!(hits[0].id, "id249");
        // Evicted rows are gone.
        assert!(ChatHistory::search(Some("ringtest"), "regex:\"number 3$\"", 5).unwrap().is_empty());
        assert_eq!(ChatHistory::search(Some("ringtest"), "regex:\"number 53$\"", 5).unwrap().len(), 1);
        ChatHistory::mark_deleted("#ringtest", "id249");
        let del = ChatHistory::search(Some("ringtest"), "is:deleted", 5).unwrap();
        assert_eq!(del.len(), 1);
        ChatHistory::clear_channel("ringtest");
        assert!(!rings().lock().unwrap().contains_key("ringtest"));
    }

    #[test]
    fn search_scoped_enforces_allowlist_and_prefixed_clear() {
        let ch_a = "scopedtest_a";
        let ch_b = "scopedtest_b";
        let ch_kick = "kick:scopedtest_a";
        ChatHistory::clear_channel(ch_a);
        ChatHistory::clear_channel(ch_b);
        ChatHistory::clear_channel(ch_kick);

        let mut e1 = entry("alice", "needle alpha", 0);
        e1.id = "s1".into();
        e1.ts_ms = 100;
        let mut e2 = entry("bob", "needle beta", 0);
        e2.id = "s2".into();
        e2.ts_ms = 200;
        let mut e3 = entry("carol", "needle kick", 0);
        e3.id = "s3".into();
        e3.ts_ms = 300;
        {
            let mut map = rings().lock().unwrap();
            map.insert(ch_a.into(), VecDeque::from(vec![e1]));
            map.insert(ch_b.into(), VecDeque::from(vec![e2]));
            map.insert(ch_kick.into(), VecDeque::from(vec![e3]));
        }

        let empty_hits = ChatHistory::search_scoped(None, Some(&[]), "needle", 50).unwrap();
        assert!(empty_hits.is_empty());

        let allow = vec![ch_a.to_string(), ch_kick.to_string()];
        let scoped = ChatHistory::search_scoped(None, Some(&allow), "needle", 50).unwrap();
        let ids: Vec<&str> = scoped.iter().map(|h| h.id.as_str()).collect();
        assert_eq!(ids, vec!["s3", "s1"]);

        let composed = ChatHistory::search_scoped(None, Some(&allow), "in:kick:scopedtest_a needle", 50).unwrap();
        assert_eq!(composed.len(), 1);
        assert_eq!(composed[0].id, "s3");

        let blocked_in = ChatHistory::search_scoped(None, Some(&allow), "in:scopedtest_b needle", 50).unwrap();
        assert!(blocked_in.is_empty());

        ChatHistory::clear_channel(ch_kick);
        assert!(!rings().lock().unwrap().contains_key(ch_kick));
        assert!(rings().lock().unwrap().contains_key(ch_a));

        ChatHistory::clear_channel(ch_a);
        ChatHistory::clear_channel(ch_b);
    }

    #[test]
    fn recent_chatters_with_badges_keeps_latest_non_shared_roles() {
        let ch = "sn898_roles_test";
        ChatHistory::clear_channel(ch);
        let mut mod_old = entry("ModAlice", "older", 0);
        mod_old.id = "m1".into();
        mod_old.ts_ms = 100;
        mod_old.badge_keys = vec!["subscriber/12".into()];

        let mut mod_new = entry("ModAlice", "newer", 0);
        mod_new.id = "m2".into();
        mod_new.ts_ms = 200;
        mod_new.badge_keys = vec!["moderator/1".into(), "subscriber/12".into()];

        let mut shared_mod = entry("SharedMod", "from other room", F_SHARED);
        shared_mod.id = "m3".into();
        shared_mod.ts_ms = 250;
        shared_mod.badge_keys = vec!["moderator/1".into()];

        {
            let mut map = rings().lock().unwrap();
            map.insert(ch.into(), VecDeque::from(vec![mod_old, mod_new, shared_mod]));
        }
        let chatters = ChatHistory::recent_chatters_with_badges(ch, 50);
        assert_eq!(chatters.len(), 1);
        assert_eq!(chatters[0].login, "modalice");
        assert!(chatters[0].badge_keys.iter().any(|b| b == "moderator/1"));
        ChatHistory::clear_channel(ch);
    }
}
