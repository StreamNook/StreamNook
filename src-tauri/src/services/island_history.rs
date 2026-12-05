//! The notification centre's own history: go-lives, drops, channel points,
//! badges, gift subs, Twitch rewards, membership gifts and update notices, the
//! entries the desktop island raises itself. Mentions and whispers are not
//! here: they are rows of the inbox (`mention_inbox`, `whisper_inbox`).
//!
//! Rust owns the list, its order, how much of it is kept and the file it lives
//! in; the island sends what happened (a new entry, one read, one gone) and
//! draws the list this hands back. It used to be 20 entries in the page's
//! local storage, which a busy evening of go-lives pushed out within an hour.
//!
//! Entries are kept as the page wrote them (JSON objects with an `id`, a
//! `type`, a `timestamp` in ms, `read` and the kind's `data`), so a new kind of
//! notification needs no change here.

use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{LazyLock, Mutex};

use serde::{Deserialize, Serialize};
use serde_json::Value;

use super::cache_service;

const FILE: &str = "island_history.json";

/// How many entries are kept, newest first.
pub const CAP: usize = 200;
/// How long an entry is kept: a month.
pub const MAX_AGE_MS: i64 = 30 * 24 * 60 * 60 * 1000;

/// The list as the island draws it. `rev` grows with every change, so the
/// page can tell an answer to an older edit from the newest.
#[derive(Serialize, Clone, Debug, Default, PartialEq)]
pub struct HistoryView {
    pub rev: u64,
    pub entries: Vec<Value>,
}

/// What happened to the history.
#[derive(Deserialize, Debug)]
#[serde(tag = "op", rename_all = "snake_case")]
pub enum Edit {
    /// A new entry, at the top (one with the same id is replaced).
    Push { entry: Value },
    /// Fields of one entry changed: top-level fields are replaced, and `data`
    /// is merged one level deep (a merged go-live's platforms, a stream that
    /// ended).
    Patch { id: String, patch: Value },
    Remove { id: String },
    Clear,
    ReadAll,
    /// The page's old local-storage list, once: entries not already here are
    /// added in time order.
    Import { entries: Vec<Value> },
}

struct Store {
    rev: u64,
    entries: Vec<Value>,
}

static STORE: LazyLock<Mutex<Option<Store>>> = LazyLock::new(|| Mutex::new(None));

fn now_ms() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis() as i64)
        .unwrap_or(0)
}

fn path() -> Option<PathBuf> {
    cache_service::get_app_data_dir().ok().map(|d| d.join(FILE))
}

fn id_of(entry: &Value) -> Option<&str> {
    entry.get("id").and_then(Value::as_str).filter(|id| !id.is_empty())
}

fn time_of(entry: &Value) -> i64 {
    entry.get("timestamp").and_then(Value::as_f64).map(|t| t as i64).unwrap_or(0)
}

/// A test notification lives only until its timer removes it; it never reaches
/// the file.
fn is_test(entry: &Value) -> bool {
    entry.get("data").and_then(|d| d.get("is_test")).and_then(Value::as_bool) == Some(true)
}

/// The "Welcome back, <name>!" greeting the old list kept. It no longer
/// reaches the history (the toast skips the island), and the import leaves
/// the old copies behind.
fn is_greeting(entry: &Value) -> bool {
    entry.get("type").and_then(Value::as_str) == Some("system")
        && entry
            .get("data")
            .and_then(|d| d.get("message"))
            .and_then(Value::as_str)
            .is_some_and(|m| m.starts_with("Welcome back, "))
}

/// Whether an entry stays: an object with an id, not older than a month, and
/// not an old whisper entry (a whisper conversation is an inbox row now).
fn keep(entry: &Value, now: i64) -> bool {
    entry.is_object()
        && id_of(entry).is_some()
        && entry.get("type").and_then(Value::as_str) != Some("whisper")
        && now - time_of(entry) < MAX_AGE_MS
}

/// Drop what is not kept, then hold the newest `CAP`.
fn trim(entries: &mut Vec<Value>, now: i64) {
    entries.retain(|e| keep(e, now));
    entries.truncate(CAP);
}

/// Merge `patch` into `entry`: top-level fields replaced, `data` merged one
/// level. The id never changes.
fn merge(entry: &mut Value, patch: &Value) {
    let (Some(target), Some(fields)) = (entry.as_object_mut(), patch.as_object()) else {
        return;
    };
    for (key, value) in fields {
        if key == "id" {
            continue;
        }
        match (key.as_str(), target.get_mut(key), value) {
            ("data", Some(Value::Object(old)), Value::Object(new)) => {
                for (k, v) in new {
                    old.insert(k.clone(), v.clone());
                }
            }
            _ => {
                target.insert(key.clone(), value.clone());
            }
        }
    }
}

/// Apply one edit to a list. Answers whether anything changed.
fn apply(entries: &mut Vec<Value>, edit: Edit, now: i64) -> bool {
    let changed = match edit {
        Edit::Push { entry } => {
            let Some(id) = id_of(&entry).map(str::to_owned) else {
                return false;
            };
            entries.retain(|e| id_of(e) != Some(id.as_str()));
            entries.insert(0, entry);
            true
        }
        Edit::Patch { id, patch } => match entries.iter_mut().find(|e| id_of(e) == Some(id.as_str())) {
            Some(entry) => {
                let before = entry.clone();
                merge(entry, &patch);
                *entry != before
            }
            None => false,
        },
        Edit::Remove { id } => {
            let before = entries.len();
            entries.retain(|e| id_of(e) != Some(id.as_str()));
            entries.len() != before
        }
        Edit::Clear => {
            let had = !entries.is_empty();
            entries.clear();
            had
        }
        Edit::ReadAll => {
            let mut any = false;
            for entry in entries.iter_mut() {
                if let Some(obj) = entry.as_object_mut() {
                    if obj.get("read") != Some(&Value::Bool(true)) {
                        obj.insert("read".into(), Value::Bool(true));
                        any = true;
                    }
                }
            }
            any
        }
        Edit::Import { entries: old } => {
            let before = entries.len();
            for entry in old {
                if is_greeting(&entry) {
                    continue;
                }
                let Some(id) = id_of(&entry) else { continue };
                if !entries.iter().any(|e| id_of(e) == Some(id)) {
                    entries.push(entry);
                }
            }
            // Stable, so entries at the same moment keep their order.
            entries.sort_by_key(|e| std::cmp::Reverse(time_of(e)));
            entries.len() != before
        }
    };
    let len = entries.len();
    trim(entries, now);
    changed || entries.len() != len
}

fn read_file(path: &Path) -> Vec<Value> {
    let Ok(raw) = fs::read_to_string(path) else {
        return Vec::new();
    };
    match serde_json::from_str::<Vec<Value>>(&raw) {
        Ok(list) => list,
        Err(e) => {
            log::warn!("[island_history] the history file did not parse, starting empty: {e}");
            Vec::new()
        }
    }
}

/// Write through a temporary file, so a crash leaves the old file whole.
fn write_file(path: &Path, entries: &[Value]) {
    let kept: Vec<&Value> = entries.iter().filter(|e| !is_test(e)).collect();
    let body = match serde_json::to_string(&kept) {
        Ok(b) => b,
        Err(e) => {
            log::warn!("[island_history] could not encode the history: {e}");
            return;
        }
    };
    if let Some(parent) = path.parent() {
        let _ = fs::create_dir_all(parent);
    }
    let tmp = path.with_extension("json.tmp");
    if let Err(e) = fs::write(&tmp, body).and_then(|_| fs::rename(&tmp, path)) {
        let _ = fs::remove_file(&tmp);
        log::warn!("[island_history] could not save the history: {e}");
    }
}

fn with_store<R>(f: impl FnOnce(&mut Store) -> R) -> R {
    let mut guard = STORE.lock().unwrap_or_else(|p| p.into_inner());
    let store = guard.get_or_insert_with(|| {
        let mut entries = path().map(|p| read_file(&p)).unwrap_or_default();
        trim(&mut entries, now_ms());
        Store { rev: 1, entries }
    });
    f(store)
}

/// The history, newest first.
pub fn view() -> HistoryView {
    with_store(|s| HistoryView { rev: s.rev, entries: s.entries.clone() })
}

/// Apply what happened, save when it changed anything, and hand back the list.
pub fn edit(edit: Edit) -> HistoryView {
    with_store(|s| {
        if apply(&mut s.entries, edit, now_ms()) {
            s.rev += 1;
            if let Some(p) = path() {
                write_file(&p, &s.entries);
            }
        }
        HistoryView { rev: s.rev, entries: s.entries.clone() }
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    const NOW: i64 = 1_800_000_000_000;

    fn entry(id: &str, at: i64) -> Value {
        json!({ "id": id, "type": "live", "timestamp": at, "read": false, "data": { "is_live": true } })
    }

    fn ids(entries: &[Value]) -> Vec<&str> {
        entries.iter().filter_map(id_of).collect()
    }

    #[test]
    fn push_puts_the_newest_on_top_and_replaces_its_id() {
        let mut list = vec![entry("a", NOW - 2), entry("b", NOW - 1)];
        assert!(apply(&mut list, Edit::Push { entry: entry("c", NOW) }, NOW));
        assert_eq!(ids(&list), ["c", "a", "b"]);
        assert!(apply(&mut list, Edit::Push { entry: entry("a", NOW) }, NOW));
        assert_eq!(ids(&list), ["a", "c", "b"]);
    }

    #[test]
    fn push_without_an_id_changes_nothing() {
        let mut list = vec![entry("a", NOW)];
        assert!(!apply(&mut list, Edit::Push { entry: json!({ "type": "live", "timestamp": NOW }) }, NOW));
        assert_eq!(ids(&list), ["a"]);
    }

    #[test]
    fn holds_two_hundred_and_a_month() {
        let mut list: Vec<Value> = (0..CAP as i64).map(|i| entry(&format!("e{i}"), NOW - 1000 - i)).collect();
        apply(&mut list, Edit::Push { entry: entry("new", NOW) }, NOW);
        assert_eq!(list.len(), CAP);
        assert_eq!(id_of(&list[0]), Some("new"));
        assert_eq!(id_of(list.last().unwrap()), Some("e198"));

        let mut aged = vec![entry("fresh", NOW - 1000), entry("old", NOW - MAX_AGE_MS - 1)];
        trim(&mut aged, NOW);
        assert_eq!(ids(&aged), ["fresh"]);
    }

    #[test]
    fn old_whisper_entries_are_not_kept() {
        let mut list = vec![json!({ "id": "w", "type": "whisper", "timestamp": NOW, "read": false, "data": {} }), entry("a", NOW)];
        trim(&mut list, NOW);
        assert_eq!(ids(&list), ["a"]);
    }

    #[test]
    fn patch_replaces_fields_and_merges_data_one_level() {
        let mut list = vec![entry("a", NOW)];
        let patch = json!({ "read": true, "id": "z", "data": { "is_live": false, "providers": ["twitch", "kick"] } });
        assert!(apply(&mut list, Edit::Patch { id: "a".into(), patch }, NOW));
        assert_eq!(list[0], json!({
            "id": "a", "type": "live", "timestamp": NOW, "read": true,
            "data": { "is_live": false, "providers": ["twitch", "kick"] }
        }));
        // The same patch again changes nothing; an unknown id neither.
        assert!(!apply(&mut list, Edit::Patch { id: "a".into(), patch: json!({ "read": true }) }, NOW));
        assert!(!apply(&mut list, Edit::Patch { id: "x".into(), patch: json!({ "read": true }) }, NOW));
    }

    #[test]
    fn remove_clear_and_read_all() {
        let mut list = vec![entry("a", NOW), entry("b", NOW - 1)];
        assert!(apply(&mut list, Edit::ReadAll, NOW));
        assert!(list.iter().all(|e| e["read"] == json!(true)));
        assert!(!apply(&mut list, Edit::ReadAll, NOW));
        assert!(apply(&mut list, Edit::Remove { id: "a".into() }, NOW));
        assert_eq!(ids(&list), ["b"]);
        assert!(!apply(&mut list, Edit::Remove { id: "a".into() }, NOW));
        assert!(apply(&mut list, Edit::Clear, NOW));
        assert!(list.is_empty());
        assert!(!apply(&mut list, Edit::Clear, NOW));
    }

    #[test]
    fn import_adds_only_new_ids_in_time_order() {
        let mut list = vec![entry("b", NOW - 10)];
        let old = vec![entry("a", NOW - 20), entry("b", NOW - 99), entry("c", NOW - 5), json!({ "nope": 1 })];
        assert!(apply(&mut list, Edit::Import { entries: old }, NOW));
        assert_eq!(ids(&list), ["c", "b", "a"]);
        assert_eq!(time_of(&list[1]), NOW - 10);
    }

    #[test]
    fn import_leaves_the_old_welcome_back_greetings() {
        let mut list = Vec::new();
        let hi = json!({ "id": "s1", "type": "system", "timestamp": NOW, "read": false,
            "data": { "title": "", "message": "Welcome back, br_winters!" } });
        let copied = json!({ "id": "s2", "type": "system", "timestamp": NOW, "read": false,
            "data": { "title": "", "message": "Copied" } });
        apply(&mut list, Edit::Import { entries: vec![hi, copied] }, NOW);
        assert_eq!(ids(&list), ["s2"]);
    }

    #[test]
    fn test_notifications_never_reach_the_file() {
        let dir = std::env::temp_dir().join(format!("sn-island-history-{}", std::process::id()));
        let file = dir.join(FILE);
        let mut test = entry("t", NOW);
        test["data"]["is_test"] = json!(true);
        write_file(&file, &[test, entry("a", NOW)]);
        let back = read_file(&file);
        assert_eq!(ids(&back), ["a"]);
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn edits_arrive_in_the_page_shape() {
        let push: Edit = serde_json::from_value(json!({ "op": "push", "entry": entry("a", NOW) })).unwrap();
        assert!(matches!(push, Edit::Push { .. }));
        let patch: Edit = serde_json::from_value(json!({ "op": "patch", "id": "a", "patch": { "read": true } })).unwrap();
        assert!(matches!(patch, Edit::Patch { .. }));
        let all: Edit = serde_json::from_value(json!({ "op": "read_all" })).unwrap();
        assert!(matches!(all, Edit::ReadAll));
        let import: Edit = serde_json::from_value(json!({ "op": "import", "entries": [] })).unwrap();
        assert!(matches!(import, Edit::Import { .. }));
    }
}
