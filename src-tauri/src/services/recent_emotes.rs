//! The emotes the viewer used most recently and most often, learned from the
//! messages they type and send (`send_chat_message` and `provider_send_message`),
//! so the picker can offer them on its Recent tab ("Most used" and "Recently used").
//! Paced and scripted sends do not count: they are not someone reaching for an emote.
//!
//! A word counts when the room's emote set (or the viewer's 7TV personal set)
//! has an emote of exactly that name. The recent list is newest first, one entry
//! per emote, at most `MAX`, paired with persisted send counts bounded to
//! `MAX_COUNTS`, kept in `recent_emotes.json` in the cache folder.

use std::collections::{HashMap, HashSet, VecDeque};
use std::sync::Mutex;

use serde::{Deserialize, Serialize};

use crate::services::emote_service::{Emote, EmoteProvider, EmoteSet};

/// How many emotes the recent list remembers.
pub const MAX: usize = 30;
/// How many distinct emote usage counters are persisted.
pub const MAX_COUNTS: usize = 500;

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct RecentEmote {
    pub id: String,
    pub name: String,
}

#[derive(Clone, Debug, Default, Serialize, Deserialize)]
struct StoredUsage {
    recent: VecDeque<RecentEmote>,
    #[serde(default)]
    counts: HashMap<String, u64>,
}

static RECENT: Mutex<Option<StoredUsage>> = Mutex::new(None);
static WRITE_LOCK: Mutex<()> = Mutex::new(());

fn file() -> Option<std::path::PathBuf> {
    crate::services::cache_service::get_cache_dir().ok().map(|d| d.join("recent_emotes.json"))
}

fn normalize_recent(recent: VecDeque<RecentEmote>) -> VecDeque<RecentEmote> {
    let mut out = VecDeque::new();
    for e in recent {
        let seen = out
            .iter()
            .any(|o: &RecentEmote| o.id == e.id || crate::services::twitch_smilies::same_face(&o.id, &e.id));
        if !seen {
            out.push_back(e);
            if out.len() == MAX {
                break;
            }
        }
    }
    out
}

fn decode_stored(bytes: &[u8]) -> StoredUsage {
    if let Ok(mut stored) = serde_json::from_slice::<StoredUsage>(bytes) {
        stored.recent = normalize_recent(stored.recent);
        let mut entries: Vec<(String, u64)> = stored.counts.into_iter().collect();
        entries.sort_by(|a, b| a.0.cmp(&b.0));
        let mut folded: HashMap<String, u64> = HashMap::new();
        for (k, v) in entries {
            let canonical = stored
                .recent
                .iter()
                .find(|r| r.id == k || crate::services::twitch_smilies::same_face(&r.id, &k))
                .map(|r| r.id.clone())
                .or_else(|| {
                    folded
                        .keys()
                        .find(|existing| crate::services::twitch_smilies::same_face(existing, &k))
                        .cloned()
                })
                .unwrap_or(k);
            let slot = folded.entry(canonical).or_insert(0);
            *slot = slot.saturating_add(v);
        }
        stored.counts = folded;
        prune_counts(&mut stored);
        return stored;
    }
    if let Ok(legacy) = serde_json::from_slice::<VecDeque<RecentEmote>>(bytes) {
        let recent = normalize_recent(legacy);
        let counts = recent.iter().map(|e| (e.id.clone(), 1)).collect();
        return StoredUsage { recent, counts };
    }
    StoredUsage::default()
}

fn with_state<R>(f: impl FnOnce(&mut StoredUsage) -> R) -> R {
    let mut guard = RECENT.lock().unwrap_or_else(|e| e.into_inner());
    let state = guard.get_or_insert_with(|| {
        file()
            .and_then(|p| std::fs::read(p).ok())
            .map(|bytes| decode_stored(&bytes))
            .unwrap_or_default()
    });
    f(state)
}

/// The emotes `text` uses, in the order they appear, each once.
pub fn emotes_in(text: &str, find: impl Fn(&str) -> Option<RecentEmote>) -> Vec<RecentEmote> {
    let mut out: Vec<RecentEmote> = Vec::new();
    for word in text.split_whitespace() {
        if let Some(e) = find(word) {
            out.retain(|o| o.id != e.id);
            out.push(e);
        }
    }
    out
}

/// Puts `used` at the front (the last one used first), dropping older copies
/// and anything past `MAX`.
pub fn remember(list: &mut VecDeque<RecentEmote>, used: Vec<RecentEmote>) {
    for e in used {
        list.retain(|o| o.id != e.id && !crate::services::twitch_smilies::same_face(&o.id, &e.id));
        list.push_front(e);
    }
    list.truncate(MAX);
}

fn prune_counts(state: &mut StoredUsage) {
    if state.counts.len() <= MAX_COUNTS {
        return;
    }
    let recent_ids: HashSet<&str> = state.recent.iter().map(|e| e.id.as_str()).collect();
    let excess = state.counts.len() - MAX_COUNTS;
    let mut candidates: Vec<(u64, String)> = state
        .counts
        .iter()
        .filter(|(id, _)| !recent_ids.contains(id.as_str()))
        .map(|(id, &count)| (count, id.clone()))
        .collect();
    candidates.sort_by(|a, b| a.0.cmp(&b.0).then_with(|| a.1.cmp(&b.1)));
    for (_, id) in candidates.into_iter().take(excess) {
        state.counts.remove(&id);
    }
}

fn remember_usage(state: &mut StoredUsage, used: Vec<RecentEmote>) {
    if used.is_empty() {
        return;
    }
    remember(&mut state.recent, used.clone());
    for e in used {
        let matching: Vec<String> = state
            .counts
            .keys()
            .filter(|k| k.as_str() == e.id || crate::services::twitch_smilies::same_face(k, &e.id))
            .cloned()
            .collect();
        let mut sum: u64 = 0;
        for k in matching {
            if let Some(v) = state.counts.remove(&k) {
                sum = sum.saturating_add(v);
            }
        }
        state.counts.insert(e.id, sum.saturating_add(1));
    }
    prune_counts(state);
}

fn picker_lists_of(state: &StoredUsage, min_count: u64) -> (Vec<String>, Vec<String>) {
    let recent: Vec<String> = state.recent.iter().map(|e| e.id.clone()).collect();
    let recency_index: HashMap<&str, usize> =
        state.recent.iter().enumerate().map(|(i, e)| (e.id.as_str(), i)).collect();
    let mut ranked: Vec<(&str, u64, usize)> = state
        .counts
        .iter()
        .filter(|(_, &count)| count >= min_count)
        .map(|(id, &count)| {
            let idx = recency_index.get(id.as_str()).copied().unwrap_or(usize::MAX);
            (id.as_str(), count, idx)
        })
        .collect();
    ranked.sort_by(|a, b| b.1.cmp(&a.1).then_with(|| a.2.cmp(&b.2)).then_with(|| a.0.cmp(b.0)));
    let most_used: Vec<String> = ranked.into_iter().map(|(id, _, _)| id.to_string()).collect();
    (recent, most_used)
}

fn lookup(set: &EmoteSet, word: &str) -> Option<RecentEmote> {
    set.twitch
        .iter()
        .chain(&set.kick)
        .chain(&set.seven_tv)
        .chain(&set.ffz)
        .chain(&set.bttv)
        .find(|e: &&Emote| e.name == word)
        .map(|e| RecentEmote { id: e.id.clone(), name: e.name.clone() })
}

/// The emotes `text` uses, resolved against `set` alone with native emotes first.
pub fn emotes_in_set(set: &EmoteSet, text: &str) -> Vec<RecentEmote> {
    emotes_in(text, |word| lookup(set, word))
}

fn write_atomic(path: &std::path::Path, bytes: &[u8]) -> std::io::Result<()> {
    let mut tmp_name = path.file_name().unwrap_or_default().to_os_string();
    tmp_name.push(".tmp");
    let tmp = path.with_file_name(tmp_name);
    std::fs::write(&tmp, bytes)?;
    if std::fs::rename(&tmp, path).is_err() {
        let res = std::fs::write(path, bytes);
        let _ = std::fs::remove_file(&tmp);
        res?;
    }
    Ok(())
}

fn emit_usage_updated() {
    use tauri::Emitter;
    if let Some(app) = crate::services::providers::app_handle() {
        let _ = app.emit("emote-usage-updated", ());
    }
}

fn persist_latest() {
    let _write_guard = WRITE_LOCK.lock().unwrap_or_else(|e| e.into_inner());
    let snapshot = with_state(|state| state.clone());
    if let (Some(path), Ok(bytes)) = (file(), serde_json::to_vec(&snapshot)) {
        if let Err(e) = write_atomic(&path, &bytes) {
            log::debug!("[recent_emotes] could not save: {e}");
        }
    }
}

fn persist_async() {
    tauri::async_runtime::spawn_blocking(persist_latest);
}

fn apply_used(used: Vec<RecentEmote>) -> bool {
    if used.is_empty() {
        return false;
    }
    with_state(|state| remember_usage(state, used));
    emit_usage_updated();
    persist_async();
    true
}

/// Learns the emotes a message the viewer sent in `channel` used.
pub async fn record(channel: &str, text: &str) -> bool {
    let personal = crate::services::account_store::AccountStore::primary().and_then(|me| {
        crate::services::irc_service::with_personal_emotes(&me.user_id, |map| map.clone())
    });
    let used = crate::services::irc_service::with_channel_emotes(channel, |set| {
        emotes_in(text, |word| {
            personal
                .as_ref()
                .and_then(|p| p.get(word))
                .map(|e| RecentEmote { id: e.id.clone(), name: e.name.clone() })
                .or_else(|| lookup(set, word))
        })
    })
    .await
    .unwrap_or_default();
    apply_used(used)
}

/// Learns the emotes a message used, resolved against `set` alone.
pub fn record_in_set(set: &EmoteSet, text: &str) -> bool {
    let used = emotes_in_set(set, text);
    apply_used(used)
}

/// The remembered emote ids, newest first.
pub fn ids() -> Vec<String> {
    with_state(|state| state.recent.iter().map(|e| e.id.clone()).collect())
}

/// The remembered recent ids (newest first) and most-used ids meeting `min_count`.
pub fn picker_lists(min_count: u64) -> (Vec<String>, Vec<String>) {
    with_state(|state| picker_lists_of(state, min_count))
}

/// Most distinct words of one message looked up for emote usage.
const MAX_UNIQUE_WORDS: usize = 40;
/// Longest word, in characters, looked up for emote usage.
const MAX_WORD_LEN: usize = 40;

/// One emote a sent message used, with how many times it appeared.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct EmoteUse {
    pub id: String,
    pub name: String,
    pub provider: String,
    pub url: String,
    pub count: i64,
}

/// Every provider name an emote use can carry: the list the batch endpoint accepts.
pub(crate) const ALL_PROVIDERS: [&str; 5] = ["7tv", "bttv", "ffz", "kick", "twitch"];

fn provider_name(provider: &EmoteProvider) -> &'static str {
    match provider {
        EmoteProvider::Twitch => "twitch",
        EmoteProvider::BTTV => "bttv",
        EmoteProvider::SevenTV => "7tv",
        EmoteProvider::FFZ => "ffz",
        EmoteProvider::Kick => "kick",
    }
}

fn use_of(e: &Emote) -> EmoteUse {
    EmoteUse {
        id: e.id.clone(),
        name: e.name.clone(),
        provider: provider_name(&e.provider).to_string(),
        url: e.url.clone(),
        count: 1,
    }
}

/// The emotes `text` uses, each once with its occurrence count, in order of
/// first appearance. Only the first `MAX_UNIQUE_WORDS` distinct words of at most
/// `MAX_WORD_LEN` characters are looked up.
pub fn count_uses(text: &str, find: impl Fn(&str) -> Option<EmoteUse>) -> Vec<EmoteUse> {
    let mut looked: Vec<(&str, Option<EmoteUse>)> = Vec::new();
    for word in text.split_whitespace() {
        if word.chars().count() > MAX_WORD_LEN || looked.iter().any(|(w, _)| *w == word) {
            continue;
        }
        if looked.len() >= MAX_UNIQUE_WORDS {
            break;
        }
        looked.push((word, find(word)));
    }
    let mut out: Vec<EmoteUse> = Vec::new();
    for word in text.split_whitespace() {
        let Some(Some(found)) = looked.iter().find(|(w, _)| *w == word).map(|(_, f)| f) else {
            continue;
        };
        match out.iter_mut().find(|o| o.id == found.id) {
            Some(o) => o.count += 1,
            None => out.push(found.clone()),
        }
    }
    out
}

/// The emotes a message sent in the joined chat `channel` used: the viewer's
/// 7TV personal set first, then the channel's set, as `record` resolves them.
pub async fn used_in(channel: &str, text: &str) -> Vec<EmoteUse> {
    let personal = crate::services::account_store::AccountStore::primary().and_then(|me| {
        crate::services::irc_service::with_personal_emotes(&me.user_id, |map| map.clone())
    });
    crate::services::irc_service::with_channel_emotes(channel, |set| {
        count_uses(text, |word| {
            personal
                .as_ref()
                .and_then(|p| p.get(word))
                .map(use_of)
                .or_else(|| find_for_tally(set, word))
        })
    })
    .await
    .unwrap_or_default()
}

/// The emotes a message used, resolved against `set` alone.
pub fn used_in_set(set: &EmoteSet, text: &str) -> Vec<EmoteUse> {
    count_uses(text, |word| find_for_tally(set, word))
}

/// Resolves a word for the usage tally when several providers share a name:
/// 7TV first, then FFZ, BTTV, Twitch and Kick.
fn find_for_tally(set: &EmoteSet, word: &str) -> Option<EmoteUse> {
    set.seven_tv
        .iter()
        .chain(&set.ffz)
        .chain(&set.bttv)
        .chain(&set.twitch)
        .chain(&set.kick)
        .find(|e: &&Emote| e.name == word)
        .map(use_of)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn e(id: &str, name: &str) -> RecentEmote {
        RecentEmote { id: id.into(), name: name.into() }
    }

    #[test]
    fn every_provider_variant_names_one_listed_provider() {
        let all = [EmoteProvider::Twitch, EmoteProvider::BTTV, EmoteProvider::SevenTV, EmoteProvider::FFZ, EmoteProvider::Kick];
        for provider in &all {
            match provider {
                EmoteProvider::Twitch | EmoteProvider::BTTV | EmoteProvider::SevenTV | EmoteProvider::FFZ | EmoteProvider::Kick => {}
            }
            assert!(ALL_PROVIDERS.contains(&provider_name(provider)), "{provider:?}");
        }
        let named: std::collections::BTreeSet<&str> = all.iter().map(provider_name).collect();
        assert_eq!(named.len(), ALL_PROVIDERS.len(), "each listed provider is named by one variant");
    }

    #[test]
    fn only_known_names_count_once_each() {
        let find = |w: &str| match w {
            "Kappa" => Some(e("1", "Kappa")),
            "LULW" => Some(e("2", "LULW")),
            _ => None,
        };
        let used = emotes_in("Kappa hi LULW Kappa kappa", find);
        assert_eq!(used, vec![e("2", "LULW"), e("1", "Kappa")], "the last use decides the order");
    }

    fn u(id: &str, name: &str) -> EmoteUse {
        EmoteUse { id: id.into(), name: name.into(), provider: "7tv".into(), url: "u".into(), count: 1 }
    }

    fn known(w: &str) -> Option<EmoteUse> {
        match w {
            "KEKW" => Some(u("1", "KEKW")),
            "LULW" => Some(u("2", "LULW")),
            _ => None,
        }
    }

    #[test]
    fn occurrences_are_counted_per_emote() {
        let used = count_uses("KEKW hi LULW KEKW KEKW kekw", known);
        assert_eq!(used.len(), 2);
        assert_eq!((used[0].id.as_str(), used[0].count), ("1", 3));
        assert_eq!((used[1].id.as_str(), used[1].count), ("2", 1));
    }

    #[test]
    fn only_forty_unique_words_are_looked_up() {
        let mut text: String = (0..40).map(|i| format!("w{i} ")).collect();
        text.push_str("KEKW");
        assert!(count_uses(&text, known).is_empty());
        let mut text: String = (0..39).map(|i| format!("w{i} ")).collect();
        text.push_str("KEKW KEKW");
        assert_eq!(count_uses(&text, known)[0].count, 2);
    }

    #[test]
    fn words_over_forty_characters_are_skipped() {
        let long = "x".repeat(41);
        let find = |w: &str| if w == long { Some(u("9", "long")) } else { known(w) };
        let used = count_uses(&format!("{long} KEKW"), find);
        assert_eq!(used.len(), 1);
        assert_eq!(used[0].id, "1");
    }

    fn emote(id: &str, provider: EmoteProvider) -> Emote {
        Emote {
            id: id.into(),
            name: "Same".into(),
            url: "u".into(),
            provider,
            is_zero_width: None,
            local_url: None,
            emote_type: None,
            owner_id: None,
            owner_name: None,
            original_name: None,
            owner_ref: None,
            width: None,
            height: None,
            modifier_flags: None,
            ffz_sub_only: None,
            animated: None,
            is_unlisted: false,
        }
    }

    #[test]
    fn a_shared_name_is_credited_7tv_then_ffz_then_bttv_then_twitch() {
        let mut set = EmoteSet {
            twitch: vec![emote("tw", EmoteProvider::Twitch)],
            bttv: vec![emote("bt", EmoteProvider::BTTV)],
            seven_tv: vec![emote("7", EmoteProvider::SevenTV)],
            ffz: vec![emote("ff", EmoteProvider::FFZ)],
            kick: Vec::new(),
            seven_tv_ok: true,
        };
        let credited = |set: &EmoteSet| used_in_set(set, "Same")[0].id.clone();
        assert_eq!(credited(&set), "7");
        set.seven_tv.clear();
        assert_eq!(credited(&set), "ff");
        set.ffz.clear();
        assert_eq!(credited(&set), "bt");
        set.bttv.clear();
        assert_eq!(credited(&set), "tw");
    }

    #[test]
    fn the_newest_goes_first_and_the_list_is_capped() {
        let mut list: VecDeque<RecentEmote> = (0..MAX).map(|i| e(&i.to_string(), "x")).collect();
        remember(&mut list, vec![e("5", "x"), e("new", "y")]);
        assert_eq!(list.len(), MAX);
        assert_eq!(list[0].id, "new");
        assert_eq!(list[1].id, "5");
        assert_eq!(list.iter().filter(|r| r.id == "5").count(), 1);
    }

    #[test]
    fn decode_migrates_legacy_array_deduping_faces_with_count_one() {
        let legacy = serde_json::json!([
            { "id": "483", "name": "<3" },
            { "id": "9", "name": "<3" },
            { "id": "25", "name": "Kappa" },
            { "id": "25", "name": "Kappa" },
            { "id": "445", "name": "<3" },
        ]);
        let bytes = serde_json::to_vec(&legacy).unwrap();
        let state = decode_stored(&bytes);
        let recent_ids: Vec<&str> = state.recent.iter().map(|r| r.id.as_str()).collect();
        assert_eq!(recent_ids, vec!["483", "25"]);
        assert_eq!(state.counts.get("483"), Some(&1));
        assert_eq!(state.counts.get("25"), Some(&1));
        assert_eq!(state.counts.len(), 2);
    }

    #[test]
    fn decode_folds_same_face_counts_preferring_recent_then_lowest_id() {
        let raw = serde_json::json!({
            "recent": [
                { "id": "483", "name": "<3" },
                { "id": "9", "name": "<3" }
            ],
            "counts": {
                "9": 3,
                "445": 2,
                "483": 4,
                "499": 5,
                "1": 2
            }
        });
        let state = decode_stored(&serde_json::to_vec(&raw).unwrap());
        let recent_ids: Vec<&str> = state.recent.iter().map(|r| r.id.as_str()).collect();
        assert_eq!(recent_ids, vec!["483"]);
        assert_eq!(state.counts.get("483"), Some(&9));
        assert_eq!(state.counts.get("1"), Some(&7));
        assert_eq!(state.counts.len(), 2);
    }

    #[test]
    fn remember_usage_counts_once_per_sent_message_and_surfaces_at_two() {
        let mut set = EmoteSet::new();
        set.twitch.push(Emote { name: "Kappa".into(), ..emote("25", EmoteProvider::Twitch) });
        let mut state = StoredUsage::default();

        let first = emotes_in_set(&set, "Kappa Kappa Kappa");
        remember_usage(&mut state, first);
        assert_eq!(state.counts.get("25"), Some(&1));
        let (recent, most_used) = picker_lists_of(&state, 2);
        assert_eq!(recent, vec!["25"]);
        assert!(most_used.is_empty());

        let second = emotes_in_set(&set, "Kappa");
        remember_usage(&mut state, second);
        assert_eq!(state.counts.get("25"), Some(&2));
        let (recent, most_used) = picker_lists_of(&state, 2);
        assert_eq!(recent, vec!["25"]);
        assert_eq!(most_used, vec!["25"]);
    }

    #[test]
    fn lookup_prefers_native_twitch_and_kick_over_third_party() {
        let mut set = EmoteSet {
            twitch: vec![emote("tw", EmoteProvider::Twitch)],
            kick: vec![emote("kk", EmoteProvider::Kick)],
            seven_tv: vec![emote("7", EmoteProvider::SevenTV)],
            ffz: vec![emote("ff", EmoteProvider::FFZ)],
            bttv: vec![emote("bt", EmoteProvider::BTTV)],
            seven_tv_ok: true,
        };
        let picked = |s: &EmoteSet| lookup(s, "Same").unwrap().id;
        assert_eq!(picked(&set), "tw");
        set.twitch.clear();
        assert_eq!(picked(&set), "kk");
        set.kick.clear();
        assert_eq!(picked(&set), "7");
        set.seven_tv.clear();
        assert_eq!(picked(&set), "ff");
        set.ffz.clear();
        assert_eq!(picked(&set), "bt");
    }

    #[test]
    fn remember_usage_folds_same_face_counts_across_smiley_sets() {
        let mut state = StoredUsage::default();
        remember_usage(&mut state, vec![e("9", "<3")]);
        remember_usage(&mut state, vec![e("445", "<3")]);
        remember_usage(&mut state, vec![e("483", "<3")]);
        assert_eq!(state.counts.len(), 1);
        assert_eq!(state.counts.get("483"), Some(&3));
        assert_eq!(state.recent.len(), 1);
        assert_eq!(state.recent[0].id, "483");
    }

    #[test]
    fn prune_counts_evicts_lowest_non_recent_deterministically() {
        let mut state = StoredUsage::default();
        for i in 0..MAX {
            let id = format!("r{i:03}");
            state.recent.push_back(e(&id, &id));
            state.counts.insert(id, 1);
        }
        for i in 0..MAX_COUNTS {
            let id = format!("k{i:04}");
            let count = if i < 10 { 1 } else if i < 20 { 2 } else { 5 };
            state.counts.insert(id, count);
        }
        remember_usage(&mut state, vec![e("r000", "r000")]);
        assert_eq!(state.counts.len(), MAX_COUNTS);
        for i in 0..MAX {
            assert!(state.counts.contains_key(&format!("r{i:03}")));
        }
        for i in 0..10 {
            assert!(!state.counts.contains_key(&format!("k{i:04}")));
        }
        for i in 10..20 {
            assert!(!state.counts.contains_key(&format!("k{i:04}")));
        }
        for i in 20..30 {
            assert!(!state.counts.contains_key(&format!("k{i:04}")));
        }
        assert!(state.counts.contains_key("k0030"));
    }

    #[test]
    fn picker_lists_orders_by_count_then_recency_then_id() {
        let mut state = StoredUsage::default();
        state.recent = VecDeque::from(vec![e("b", "B"), e("a", "A")]);
        state.counts.insert("once".into(), 1);
        state.counts.insert("top".into(), 5);
        state.counts.insert("a".into(), 3);
        state.counts.insert("b".into(), 3);
        state.counts.insert("z_old".into(), 3);
        state.counts.insert("c_old".into(), 3);

        let (recent, most_used) = picker_lists_of(&state, 2);
        assert_eq!(recent, vec!["b", "a"]);
        assert_eq!(most_used, vec!["top", "b", "a", "c_old", "z_old"]);
    }

    #[test]
    fn emotes_in_set_records_kick_native_and_7tv_and_atomic_write_round_trips() {
        let mut set = EmoteSet::new();
        set.kick.push(Emote { name: "kickWave".into(), ..emote("k1", EmoteProvider::Kick) });
        set.seven_tv.push(Emote { name: "catJAM".into(), ..emote("s1", EmoteProvider::SevenTV) });

        let mut state = StoredUsage::default();
        remember_usage(&mut state, emotes_in_set(&set, "kickWave hi catJAM kickWave"));
        remember_usage(&mut state, emotes_in_set(&set, "kickWave"));

        let unique = format!(
            "sn_recent_emotes_test_{}_{}.json",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        );
        let path = std::env::temp_dir().join(unique);
        let bytes = serde_json::to_vec(&state).unwrap();
        write_atomic(&path, &bytes).unwrap();
        let loaded = decode_stored(&std::fs::read(&path).unwrap());
        let _ = std::fs::remove_file(&path);

        let (recent, most_used) = picker_lists_of(&loaded, 2);
        assert_eq!(recent, vec!["k1", "s1"]);
        assert_eq!(most_used, vec!["k1"]);
    }
}
