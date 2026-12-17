//! One-entry edits to the lists inside settings groups: trusted link sites,
//! the spellcheck dictionary, hidden command patterns, highlight and ignored
//! phrases, highlighted users and badges, custom commands, and the toggle
//! sets (hidden event kinds, hidden badge services, scrollbar mark kinds).
//!
//! Each edit is a read-modify-write on the list Rust holds, so a page never
//! sends a whole group built from its own copy. New entries, and the clean-up
//! a typed value needs (a site reduced to its host, a word lowercased, a
//! trigger stripped), are made here so every shell stores the same thing.

use crate::commands::settings::{commit_badge_lists, commit_settings_patch};
use crate::commands::settings_fields::{get_path, patch_for_changes};
use crate::models::settings::{AppState, Settings};
use crate::rt::AppHandle;
use crate::services::badge_order::{self, OrderOp, OrderOutcome};
use serde_json::{json, Map, Value};
use tauri::State;

/// One change to a list. Entries with an `id` are found by it; the rest by
/// position or value.
#[derive(Clone, Debug, serde::Deserialize)]
#[serde(tag = "op", rename_all = "snake_case")]
pub enum ListEdit {
    /// Append `item`, or a fresh entry when the list makes its own.
    Add {
        #[serde(default)]
        item: Option<Value>,
    },
    Remove {
        #[serde(default)]
        index: Option<usize>,
        #[serde(default)]
        id: Option<String>,
        #[serde(default)]
        value: Option<Value>,
    },
    /// Merge `patch` into one entry's fields.
    Update {
        #[serde(default)]
        index: Option<usize>,
        #[serde(default)]
        id: Option<String>,
        patch: Map<String, Value>,
    },
    /// Move one entry to position `to` (order is match priority). The badge
    /// order's page sends `to_index` and the order it saw (`from`); every
    /// other list refuses a `from`.
    Move {
        #[serde(default)]
        index: Option<usize>,
        #[serde(default)]
        id: Option<String>,
        #[serde(alias = "to_index")]
        to: usize,
        #[serde(default)]
        from: Option<Vec<String>>,
    },
    /// Add `value` to a set, or take it out when it is there.
    Toggle { value: Value },
    /// Two tiers of the badge order trade places, made from the order `from`.
    Swap { a: String, b: String, from: Vec<String> },
    /// The badge order or the badge services back to the default (empty).
    /// Only the two badge lists take it.
    Reset,
}

/// The kinds of list the pages edit.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Kind {
    /// Trusted link sites: a host, lowercased, without `www.`.
    Hosts,
    /// Spellcheck words: the first word typed, lowercased.
    Words,
    /// Hidden command patterns `{ value, mode }`, duplicates allowed.
    CommandFilters,
    /// Entries with an `id`, made here when added without one.
    Entries(Entries),
    /// A set toggled one value at a time, kept in `order` when one is given.
    Set(&'static [&'static str]),
    /// Twitch logins toggled one at a time, trimmed and lowercased.
    Logins,
    /// Live-alert mutes (`services::live_mute`): a bare Twitch login or
    /// `provider:channel`, compared without case.
    LiveChannels,
    /// The badge order (SN-296): tier ids, changed only by the relative ops of
    /// `services::badge_order::OrderOp` through `edit_badge_list`.
    Order,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Entries {
    HighlightPhrases,
    IgnoredPhrases,
    HighlightUsers,
    HighlightBadges,
    UserCommands,
    /// Renamed in place; added and removed with their files (`add_custom_sound`).
    CustomSounds,
    /// The viewer's own user-card mod buttons (`services::chatter_card`).
    CardActions,
}

/// The scrollbar mark kinds, in the order a saved list keeps, so a list
/// toggled back equals the default.
pub const MARK_KINDS: &[&str] =
    &["mention", "highlight", "pinned", "announcement", "sub", "redeem", "raid", "first_time"];

fn kind_of(path: &str) -> Option<Kind> {
    Some(match path {
        "chat_design.link_preview_trusted_domains" => Kind::Hosts,
        "chat_input.spellcheck_custom_words" => Kind::Words,
        "chat_filters.command_filters" => Kind::CommandFilters,
        "chat_highlights.phrases" => Kind::Entries(Entries::HighlightPhrases),
        "chat_filters.ignored_phrases" => Kind::Entries(Entries::IgnoredPhrases),
        "chat_highlights.users" => Kind::Entries(Entries::HighlightUsers),
        "chat_highlights.badges" => Kind::Entries(Entries::HighlightBadges),
        "chat_commands.user_commands" => Kind::Entries(Entries::UserCommands),
        "chat_design.badge_order" => Kind::Order,
        "chat_events.hidden_provider_events" | "chat_design.hidden_badge_providers" => Kind::Set(&[]),
        "chat_design.scrollbar_mark_kinds" => Kind::Set(MARK_KINDS),
        "live_notifications.muted_live_channels" => Kind::LiveChannels,
        "mentions.muted_channels" => Kind::Logins,
        "chat_highlights.custom_sounds" => Kind::Entries(Entries::CustomSounds),
        "moderation.card_actions" => Kind::Entries(Entries::CardActions),
        _ => return None,
    })
}

/// The badge order (SN-296): tier ids, edited by relative ops only.
pub(crate) const BADGE_ORDER_PATH: &str = "chat_design.badge_order";
/// The badge services the viewer turned off (SN-296).
pub(crate) const HIDDEN_BADGES_PATH: &str = "chat_design.hidden_badge_providers";
/// The two badge lists. Rust owns both (`Settings::adopt_backend_owned`):
/// they change only through `commands::settings::commit_badge_lists`.
pub(crate) const BADGE_LIST_PATHS: [&str; 2] = [BADGE_ORDER_PATH, HIDDEN_BADGES_PATH];

/// Whether an edit of `path` goes to the badge lists' own writer: an exact
/// match on the two paths, as `kind_of` matches (no trimming, case folding or
/// prefix).
pub(crate) fn badge_list_route(path: &str) -> bool {
    BADGE_LIST_PATHS.contains(&path)
}

/// A badge order edit as `badge_order::apply_order_op` takes it. A move names
/// its tier and the order it was made from.
fn order_op(edit: ListEdit) -> Result<OrderOp, String> {
    match edit {
        ListEdit::Move { id: Some(id), to, from: Some(from), .. } => Ok(OrderOp::Move { id, to, from }),
        ListEdit::Move { .. } => Err("Badge order edits name the order they were made from.".to_string()),
        ListEdit::Swap { a, b, from } => Ok(OrderOp::Swap { a, b, from }),
        ListEdit::Reset => Ok(OrderOp::Reset),
        _ => Err("The badge order only moves, swaps or resets.".to_string()),
    }
}

/// The badge services after `edit`: a set (`add` and `remove` are wanted
/// states, `toggle` flips one), and `reset` empties it. `Ok(None)` when
/// nothing changes.
fn hidden_badges_after(current: &[String], edit: ListEdit) -> Result<Option<Vec<String>>, String> {
    if let ListEdit::Reset = edit {
        return Ok((!current.is_empty()).then(Vec::new));
    }
    let list: Vec<Value> = current.iter().map(|p| json!(p)).collect();
    let next = apply(Kind::Set(&[]), &list, edit)?;
    Ok(next.map(|next| next.iter().filter_map(|v| v.as_str().map(str::to_string)).collect()))
}

/// A trusted site as stored: the URL's host, lowercased, `www.` dropped.
/// None when the text is not a URL or host.
pub fn trustable_host(raw: &str) -> Option<String> {
    let raw = raw.trim();
    if raw.is_empty() {
        return None;
    }
    let full = if raw.starts_with("http") { raw.to_string() } else { format!("https://{raw}") };
    let url = url::Url::parse(&full).ok()?;
    let host = url.host_str()?.to_lowercase();
    let host = host.strip_prefix("www.").unwrap_or(&host).to_string();
    (!host.is_empty()).then_some(host)
}

/// A dictionary word as stored: the first word typed, lowercased.
pub fn dictionary_word(raw: &str) -> Option<String> {
    raw.split_whitespace().next().map(str::to_lowercase)
}

/// A custom command trigger as stored: no leading slash, only letters,
/// digits and underscores, lowercased.
pub fn command_trigger(raw: &str) -> String {
    raw.strip_prefix('/')
        .unwrap_or(raw)
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '_')
        .collect::<String>()
        .to_lowercase()
}

fn new_id() -> String {
    uuid::Uuid::new_v4().to_string()
}

/// A fresh entry for a list that makes its own.
fn new_entry(kind: Entries) -> Value {
    match kind {
        Entries::HighlightPhrases => json!({
            "id": new_id(), "pattern": "", "enabled": true, "case_sensitive": false,
            "whole_word": true, "is_regex": false, "color": "#fbbf24", "sound_id": null,
            "cooldown_seconds": 3,
        }),
        Entries::IgnoredPhrases => json!({
            "id": new_id(), "pattern": "", "enabled": true, "case_sensitive": false,
            "whole_word": false, "is_regex": false,
        }),
        Entries::HighlightUsers => json!({ "id": new_id(), "enabled": true, "username": "", "color": "#22d3ee" }),
        Entries::HighlightBadges => json!({
            "id": new_id(), "enabled": true, "badge_key": "", "color": "#a855f7", "label": "",
        }),
        Entries::UserCommands => json!({
            "id": new_id(), "trigger": "", "expansion": "", "description": "", "enabled": true,
            "require_slash": true, "also_match_suffix": false,
        }),
        Entries::CustomSounds => json!({ "id": new_id(), "name": "", "path": "" }),
        Entries::CardActions => json!({ "id": new_id(), "label": "", "kind": "timeout", "seconds": 600, "reason": "" }),
    }
}

fn clean_highlight_sound_fields(entry: &mut Map<String, Value>) {
    if let Some(cooldown) = entry.get("cooldown_seconds") {
        let seconds = cooldown
            .as_f64()
            .filter(|s| s.is_finite())
            .map(|s| s.round().clamp(0.0, 60.0) as u64)
            .unwrap_or(3);
        entry.insert("cooldown_seconds".into(), json!(seconds));
    }
    if let Some(volume) = entry.get("sound_volume") {
        match volume.as_f64().filter(|n| n.is_finite()) {
            Some(n) => {
                entry.insert("sound_volume".into(), json!(n.round().clamp(0.0, 200.0) as u64));
            }
            None => {
                entry.remove("sound_volume");
            }
        }
    }
}

/// The clean-up a typed field needs before it is stored.
fn clean_entry(kind: Entries, entry: &mut Map<String, Value>) {
    let text = |entry: &Map<String, Value>, key: &str| entry.get(key).and_then(Value::as_str).map(str::to_string);
    match kind {
        Entries::HighlightUsers => {
            if let Some(name) = text(entry, "username") {
                entry.insert("username".into(), json!(name.trim().to_lowercase()));
            }
            clean_highlight_sound_fields(entry);
        }
        Entries::HighlightBadges => {
            if let Some(key) = text(entry, "badge_key") {
                entry.insert("badge_key".into(), json!(key.trim()));
            }
            clean_highlight_sound_fields(entry);
        }
        Entries::UserCommands => {
            if let Some(trigger) = text(entry, "trigger") {
                entry.insert("trigger".into(), json!(command_trigger(&trigger)));
            }
        }
        Entries::HighlightPhrases => {
            clean_highlight_sound_fields(entry);
        }
        Entries::CardActions => {
            if let Some(label) = text(entry, "label") {
                entry.insert("label".into(), json!(label.trim().chars().take(24).collect::<String>()));
            }
            let kind = text(entry, "kind").filter(|k| ["timeout", "ban", "unban", "warn"].contains(&k.as_str()));
            entry.insert("kind".into(), json!(kind.unwrap_or_else(|| "timeout".into())));
            if let Some(seconds) = entry.get("seconds").and_then(Value::as_f64) {
                entry.insert("seconds".into(), json!((seconds.round() as u64).clamp(1, 1_209_600)));
            }
            if let Some(reason) = text(entry, "reason") {
                entry.insert("reason".into(), json!(reason.trim().chars().take(500).collect::<String>()));
            }
        }
        Entries::IgnoredPhrases | Entries::CustomSounds => {}
    }
}

fn position(list: &[Value], index: Option<usize>, id: Option<&str>) -> Option<usize> {
    match id {
        Some(id) => list.iter().position(|e| e.get("id").and_then(Value::as_str) == Some(id)),
        None => index.filter(|i| *i < list.len()),
    }
}

/// The list after `edit`, or an error the page can show. `Ok(None)` means the
/// edit changed nothing (a duplicate, an empty word).
fn apply(kind: Kind, list: &[Value], edit: ListEdit) -> Result<Option<Vec<Value>>, String> {
    if kind == Kind::Order {
        return Err("The badge order changes by its own moves, swaps and resets.".to_string());
    }
    let mut list = list.to_vec();
    match edit {
        ListEdit::Add { item } => match kind {
            Kind::Hosts => {
                let raw = item.as_ref().and_then(Value::as_str).unwrap_or_default();
                let host = trustable_host(raw)
                    .ok_or_else(|| crate::services::i18n::t("rs-settings-lists-not-site-address"))?;
                if list.iter().any(|v| v.as_str() == Some(host.as_str())) {
                    return Ok(None);
                }
                list.push(json!(host));
            }
            Kind::Words => {
                let raw = item.as_ref().and_then(Value::as_str).unwrap_or_default();
                let Some(word) = dictionary_word(raw) else { return Ok(None) };
                if list.iter().any(|v| v.as_str().map(str::to_lowercase).as_deref() == Some(word.as_str())) {
                    return Ok(None);
                }
                list.push(json!(word));
            }
            Kind::CommandFilters => {
                let item = item.unwrap_or(Value::Null);
                let value: String = item.get("value").and_then(Value::as_str).unwrap_or_default().trim().chars().take(40).collect();
                if value.is_empty() {
                    return Ok(None);
                }
                let mode = if item.get("mode").and_then(Value::as_str) == Some("exact") { "exact" } else { "prefix" };
                list.push(json!({ "value": value, "mode": mode }));
            }
            Kind::Entries(entries) => {
                let mut entry = match item {
                    Some(Value::Object(seed)) => {
                        let mut fresh = new_entry(entries).as_object().cloned().unwrap_or_default();
                        fresh.extend(seed);
                        fresh
                    }
                    _ => new_entry(entries).as_object().cloned().unwrap_or_default(),
                };
                clean_entry(entries, &mut entry);
                list.push(Value::Object(entry));
            }
            Kind::Set(order) => {
                // A wanted state (the iPhone's switch lists and the badge
                // services send it): absent is added, present changes nothing.
                let Some(item) = item else { return Ok(None) };
                if list.contains(&item) {
                    return Ok(None);
                }
                list.push(item);
                if !order.is_empty() {
                    let rank = |v: &Value| v.as_str().and_then(|s| order.iter().position(|o| *o == s)).unwrap_or(order.len());
                    list.sort_by_key(rank);
                }
            }
            Kind::Logins | Kind::LiveChannels | Kind::Order => return Err("toggle a set's values instead".to_string()),
        },
        ListEdit::Remove { index, id, value } => {
            let at = match (&value, kind) {
                (Some(value), Kind::LiveChannels) => {
                    let wanted = value.as_str().unwrap_or_default().trim();
                    list.iter().position(|v| v.as_str().is_some_and(|s| s.trim().eq_ignore_ascii_case(wanted)))
                }
                (Some(value), _) => list.iter().position(|v| v == value),
                _ => position(&list, index, id.as_deref()),
            };
            let Some(at) = at else { return Ok(None) };
            list.remove(at);
        }
        ListEdit::Update { index, id, patch } => {
            let Kind::Entries(entries) = kind else { return Err("entries of this list are not edited in place".to_string()) };
            let Some(at) = position(&list, index, id.as_deref()) else { return Ok(None) };
            let Some(entry) = list[at].as_object_mut() else { return Ok(None) };
            for (key, value) in patch {
                if key == "id" {
                    continue;
                }
                if value.is_null() {
                    entry.remove(&key);
                } else {
                    entry.insert(key, value);
                }
            }
            clean_entry(entries, entry);
        }
        ListEdit::Move { from: Some(_), .. } => return Err("Only the badge order takes from.".to_string()),
        ListEdit::Move { index, id, to, from: None } => {
            let Some(at) = position(&list, index, id.as_deref()) else { return Ok(None) };
            let to = to.min(list.len().saturating_sub(1));
            if at == to {
                return Ok(None);
            }
            let entry = list.remove(at);
            list.insert(to, entry);
        }
        ListEdit::Swap { .. } => return Err("This list cannot swap entries.".to_string()),
        ListEdit::Reset => return Err("Only the badge lists reset here.".to_string()),
        ListEdit::Toggle { value } if kind == Kind::LiveChannels => {
            let Some(entry) = value.as_str().and_then(crate::services::live_mute::normalize_entry) else {
                return Ok(None);
            };
            let before = list.len();
            list.retain(|v| !v.as_str().is_some_and(|s| s.trim().eq_ignore_ascii_case(&entry)));
            if list.len() == before {
                list.push(json!(entry));
            }
        }
        ListEdit::Toggle { value } if kind == Kind::Logins => {
            let login = value.as_str().unwrap_or_default().trim().to_lowercase();
            if login.is_empty() {
                return Ok(None);
            }
            let before = list.len();
            list.retain(|v| v.as_str() != Some(login.as_str()));
            if list.len() == before {
                list.push(json!(login));
            }
        }
        ListEdit::Toggle { value } => {
            let Kind::Set(order) = kind else { return Err("this list is not a set".to_string()) };
            if let Some(at) = list.iter().position(|v| v == &value) {
                list.remove(at);
            } else {
                list.push(value);
            }
            if !order.is_empty() {
                let rank = |v: &Value| v.as_str().and_then(|s| order.iter().position(|o| *o == s)).unwrap_or(order.len());
                list.sort_by_key(rank);
            }
        }
    }
    Ok(Some(list))
}

/// The list at `path` with one edit applied, as the dotted-path change that
/// stores it.
fn list_change(current: &Settings, path: &str, edit: ListEdit) -> Result<Option<Vec<Value>>, String> {
    let kind = kind_of(path).ok_or_else(|| format!("{path} is not an editable list"))?;
    let root = serde_json::to_value(current).map_err(|e| e.to_string())?;
    let list = get_path(&root, path).and_then(Value::as_array).cloned().unwrap_or_else(|| {
        // An unsaved mark-kinds list reads as the default set.
        if path == "chat_design.scrollbar_mark_kinds" {
            crate::models::settings::Settings::default().chat_design.scrollbar_mark_kinds.iter().map(|k| json!(k)).collect()
        } else {
            Vec::new()
        }
    });
    apply(kind, &list, edit)
}

/// Apply one edit to a settings list (see `ListEdit`) and answer the list as
/// stored. A refused value (a site that is not an address) is an error with a
/// sentence the page can show.
#[tauri::command]
pub async fn edit_settings_list(
    app: AppHandle,
    path: String,
    edit: ListEdit,
    origin: Option<String>,
    state: State<'_, AppState>,
) -> Result<Value, String> {
    if crate::services::favorite_channels::is_rust_only_path(&path) {
        return Err("favorite lists change through set_favorite_channel".to_string());
    }
    // SN-296: the badge order and the badge services have their own writer,
    // which every other save adopts from; `origin` names the asking window in
    // its `badge-order-changed` event.
    if badge_list_route(&path) {
        return edit_badge_list(&app, &state, &path, edit, origin.as_deref());
    }
    // A mute edited by hand is never taken back by Copy from Twitch's Undo.
    let touched = if path == "live_notifications.muted_live_channels" {
        match &edit {
            ListEdit::Toggle { value } | ListEdit::Remove { value: Some(value), .. } => {
                value.as_str().and_then(crate::services::live_mute::normalize_entry)
            }
            _ => None,
        }
    } else {
        None
    };
    let mut stored = None;
    commit_settings_patch(&app, &state, None, |current| {
        // Under the settings lock, in step with a copy's record.
        if let Some(key) = &touched {
            crate::services::live_mute::forget_copied(std::slice::from_ref(key));
        }
        let Some(next) = list_change(current, &path, edit)? else {
            return Ok(Map::new());
        };
        stored = Some(Value::Array(next.clone()));
        let mut changes = Map::new();
        changes.insert(path.clone(), Value::Array(next));
        patch_for_changes(current, &changes)
    })?;
    match stored {
        Some(list) => Ok(list),
        None => {
            let settings = state.settings.lock().map_err(|e| e.to_string())?;
            let root = serde_json::to_value(&*settings).map_err(|e| e.to_string())?;
            Ok(get_path(&root, &path).cloned().unwrap_or_else(|| json!([])))
        }
    }
}

/// One edit of a badge list (SN-296), through its one writer
/// (`commit_badge_lists`, which bumps the order's revision and announces it,
/// naming `writer`). The order answers `{ outcome, order, rev }`; the badge
/// services answer the stored list. The answer is read under the settings
/// lock, where every revision bump happens, so its order and rev agree.
fn edit_badge_list(
    app: &AppHandle,
    state: &AppState,
    path: &str,
    edit: ListEdit,
    writer: Option<&str>,
) -> Result<Value, String> {
    if path == BADGE_ORDER_PATH {
        let op = order_op(edit)?;
        let mut outcome = OrderOutcome::Unchanged;
        commit_badge_lists(app, state, writer, |design| {
            let (answer, store) = badge_order::apply_order_op(&design.badge_order, &op)?;
            outcome = answer;
            if answer != OrderOutcome::Applied {
                return Ok(false);
            }
            design.badge_order = store;
            Ok(true)
        })?;
        let settings = state.settings.lock().map_err(|e| e.to_string())?;
        return Ok(badge_order::order_answer(outcome, &settings.chat_design.badge_order, badge_order::rev()));
    }
    commit_badge_lists(app, state, writer, |design| {
        let Some(next) = hidden_badges_after(&design.hidden_badge_providers, edit)? else {
            return Ok(false);
        };
        design.hidden_badge_providers = next;
        Ok(true)
    })?;
    let settings = state.settings.lock().map_err(|e| e.to_string())?;
    Ok(json!(settings.chat_design.hidden_badge_providers))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn run(path: &str, list: Value, edit: Value) -> Option<Vec<Value>> {
        let edit: ListEdit = serde_json::from_value(edit).unwrap();
        apply(kind_of(path).unwrap(), list.as_array().unwrap(), edit).unwrap()
    }

    fn try_run(path: &str, list: Value, edit: Value) -> Result<Option<Vec<Value>>, String> {
        let edit: ListEdit = serde_json::from_value(edit).unwrap();
        apply(kind_of(path).unwrap(), list.as_array().unwrap(), edit)
    }

    fn edit(v: Value) -> ListEdit {
        serde_json::from_value(v).unwrap()
    }

    #[test]
    fn hosts_are_reduced_and_deduplicated() {
        assert_eq!(trustable_host("https://www.Example.com/path"), Some("example.com".into()));
        assert_eq!(trustable_host("clips.twitch.tv"), Some("clips.twitch.tv".into()));
        assert_eq!(trustable_host("   "), None);
        assert_eq!(trustable_host("not a host"), None);
        let path = "chat_design.link_preview_trusted_domains";
        assert_eq!(run(path, json!([]), json!({"op": "add", "item": "WWW.foo.dev"})), Some(vec![json!("foo.dev")]));
        assert_eq!(run(path, json!(["foo.dev"]), json!({"op": "add", "item": "foo.dev"})), None);
        assert_eq!(run(path, json!(["a.com", "b.com"]), json!({"op": "remove", "value": "a.com"})), Some(vec![json!("b.com")]));
    }

    #[test]
    fn words_keep_the_first_word() {
        let path = "chat_input.spellcheck_custom_words";
        assert_eq!(run(path, json!([]), json!({"op": "add", "item": "  PogChamp lul"})), Some(vec![json!("pogchamp")]));
        assert_eq!(run(path, json!(["Pogchamp"]), json!({"op": "add", "item": "pogchamp"})), None);
        assert_eq!(run(path, json!([]), json!({"op": "add", "item": "   "})), None);
    }

    #[test]
    fn command_filters_trim_and_allow_repeats() {
        let path = "chat_filters.command_filters";
        let one = run(path, json!([]), json!({"op": "add", "item": {"value": " !drops ", "mode": "exact"}})).unwrap();
        assert_eq!(one, vec![json!({"value": "!drops", "mode": "exact"})]);
        let two = run(path, Value::Array(one), json!({"op": "add", "item": {"value": "!drops"}})).unwrap();
        assert_eq!(two.len(), 2);
        assert_eq!(two[1]["mode"], "prefix");
    }

    #[test]
    fn entries_are_made_cleaned_moved_and_removed() {
        let path = "chat_commands.user_commands";
        let list = run(path, json!([]), json!({"op": "add"})).unwrap();
        let id = list[0]["id"].as_str().unwrap().to_string();
        assert_eq!(list[0]["require_slash"], true);
        let list = run(path, Value::Array(list), json!({"op": "update", "id": id, "patch": {"trigger": "/Lurk Now!"}})).unwrap();
        assert_eq!(list[0]["trigger"], "lurknow");
        let list = run(path, Value::Array(list), json!({"op": "add"})).unwrap();
        let moved = run(path, Value::Array(list.clone()), json!({"op": "move", "id": id, "to": 1})).unwrap();
        assert_eq!(moved[1]["id"], json!(id));
        let left = run(path, Value::Array(moved), json!({"op": "remove", "id": id})).unwrap();
        assert_eq!(left.len(), 1);

        let users = run("chat_highlights.users", json!([]), json!({"op": "add", "item": {"username": " Bob "}})).unwrap();
        assert_eq!(users[0]["username"], "bob");
        assert_eq!(users[0]["color"], "#22d3ee");
        let phrases = run("chat_highlights.phrases", json!([]), json!({"op": "add"})).unwrap();
        assert_eq!(phrases[0]["whole_word"], true);
        assert_eq!(phrases[0]["cooldown_seconds"], 3);
    }

    #[test]
    fn mark_kinds_keep_their_order() {
        let path = "chat_design.scrollbar_mark_kinds";
        let off = run(path, json!(["mention", "highlight", "pinned"]), json!({"op": "toggle", "value": "highlight"})).unwrap();
        assert_eq!(off, vec![json!("mention"), json!("pinned")]);
        let back = run(path, Value::Array(off), json!({"op": "toggle", "value": "highlight"})).unwrap();
        assert_eq!(back, vec![json!("mention"), json!("highlight"), json!("pinned")]);
        let muted = run("live_notifications.muted_live_channels", json!(["xqc"]), json!({"op": "toggle", "value": " XQC "})).unwrap();
        assert!(muted.is_empty());
        let muted = run("live_notifications.muted_live_channels", json!([]), json!({"op": "toggle", "value": "Shroud"})).unwrap();
        assert_eq!(muted, vec![json!("shroud")]);
        let sets = run("chat_events.hidden_provider_events", json!([]), json!({"op": "toggle", "value": "kick:follows"})).unwrap();
        assert_eq!(sets, vec![json!("kick:follows")]);
    }

    #[test]
    fn live_mutes_keep_platform_keys_and_compare_without_case() {
        let path = "live_notifications.muted_live_channels";
        let uc = "youtube:UCabcDEF1234567890123456";
        assert_eq!(run(path, json!([]), json!({"op": "toggle", "value": uc})), Some(vec![json!(uc)]));
        let back = run(path, json!(["youtube:ucabcdef1234567890123456"]), json!({"op": "toggle", "value": uc})).unwrap();
        assert!(back.is_empty(), "a lowercased entry is the same channel");
        assert_eq!(run(path, json!([]), json!({"op": "toggle", "value": "twitch:Shroud"})), Some(vec![json!("shroud")]));
        let removed = run(path, json!(["Kick:XQC", "xqc"]), json!({"op": "remove", "value": "kick:xqc"})).unwrap();
        assert_eq!(removed, vec![json!("xqc")]);
        assert_eq!(run(path, json!([]), json!({"op": "toggle", "value": "  "})), None);
        // Mentions keep plain logins.
        assert_eq!(
            run("mentions.muted_channels", json!([]), json!({"op": "toggle", "value": "twitch:Shroud"})),
            Some(vec![json!("twitch:shroud")])
        );
    }

    #[test]
    fn unknown_lists_are_refused() {
        assert!(kind_of("accounts").is_none());
    }

    #[test]
    fn badge_list_route_names_only_the_badge_lists() {
        assert!(badge_list_route("chat_design.badge_order"));
        assert!(badge_list_route("chat_design.hidden_badge_providers"));
        assert_eq!(kind_of("chat_design.badge_order"), Some(Kind::Order));
        for near in [
            "Chat_Design.badge_order",
            " chat_design.badge_order",
            "chat_design.badge_order.x",
            "chat_design.badge_orders",
            "chat_design",
            "",
        ] {
            assert!(!badge_list_route(near), "{near:?} is a near miss, not a badge list");
        }
        for path in [
            "chat_design.link_preview_trusted_domains",
            "chat_input.spellcheck_custom_words",
            "chat_filters.command_filters",
            "chat_highlights.phrases",
            "chat_filters.ignored_phrases",
            "chat_highlights.users",
            "chat_highlights.badges",
            "chat_commands.user_commands",
            "chat_events.hidden_provider_events",
            "chat_design.scrollbar_mark_kinds",
            "live_notifications.muted_live_channels",
            "mentions.muted_channels",
            "chat_highlights.custom_sounds",
            "moderation.card_actions",
        ] {
            assert!(kind_of(path).is_some(), "{path} is an editable list");
            assert!(!badge_list_route(path), "{path} keeps the ordinary commit");
        }
    }

    #[test]
    fn reset_op_is_only_for_the_badge_lists() {
        for path in ["chat_design.link_preview_trusted_domains", "chat_events.hidden_provider_events", "chat_commands.user_commands"] {
            assert_eq!(
                try_run(path, json!([]), json!({ "op": "reset" })).unwrap_err(),
                "Only the badge lists reset here.",
                "{path}"
            );
        }
    }

    #[test]
    fn order_edits_need_from_and_id() {
        let need = "Badge order edits name the order they were made from.";
        assert_eq!(order_op(edit(json!({ "op": "move", "id": "7tv", "to_index": 0 }))).unwrap_err(), need);
        assert_eq!(order_op(edit(json!({ "op": "move", "to_index": 0, "from": [] }))).unwrap_err(), need);
        assert_eq!(order_op(edit(json!({ "op": "move", "index": 2, "to": 0, "from": [] }))).unwrap_err(), need);
        assert_eq!(
            order_op(edit(json!({ "op": "toggle", "value": "7tv" }))).unwrap_err(),
            "The badge order only moves, swaps or resets."
        );
        assert_eq!(
            order_op(edit(json!({ "op": "move", "id": "7tv", "to_index": 0, "from": ["platform"] }))).unwrap(),
            OrderOp::Move { id: "7tv".into(), to: 0, from: vec!["platform".into()] }
        );
        assert_eq!(
            order_op(edit(json!({ "op": "swap", "a": "ffz", "b": "bttv", "from": [] }))).unwrap(),
            OrderOp::Swap { a: "ffz".into(), b: "bttv".into(), from: vec![] }
        );
        assert_eq!(order_op(edit(json!({ "op": "reset" }))).unwrap(), OrderOp::Reset);
    }

    #[test]
    fn move_accepts_to_and_to_index() {
        let ListEdit::Move { index, id, to, from } = edit(json!({ "op": "move", "id": "7tv", "to_index": 3, "from": ["platform"] })) else {
            panic!("the page's move is a move");
        };
        assert_eq!((index, id.as_deref(), to, from), (None, Some("7tv"), 3, Some(vec!["platform".to_string()])));
        // The iPhone's moves on other lists send `to` and no `from`.
        let ListEdit::Move { index, id, to, from } = edit(json!({ "op": "move", "id": "a", "to": 2 })) else {
            panic!("the iPhone's move is a move");
        };
        assert_eq!((index, id.as_deref(), to, from), (None, Some("a"), 2, None));
        assert!(matches!(edit(json!({ "op": "swap", "a": "ffz", "b": "bttv", "from": [] })), ListEdit::Swap { .. }));
        assert!(matches!(edit(json!({ "op": "reset" })), ListEdit::Reset));
    }

    #[test]
    fn set_lists_accept_add_as_a_wanted_state() {
        let hidden = "chat_design.hidden_badge_providers";
        assert_eq!(run(hidden, json!([]), json!({ "op": "add", "item": "ffz" })), Some(vec![json!("ffz")]));
        assert_eq!(run(hidden, json!(["ffz"]), json!({ "op": "add", "item": "ffz" })), None, "already off: nothing to write");
        assert_eq!(run(hidden, json!(["ffz"]), json!({ "op": "remove", "value": "ffz" })), Some(vec![]));
        assert_eq!(run(hidden, json!([]), json!({ "op": "remove", "value": "ffz" })), None, "already on: nothing to write");
        assert_eq!(
            run("chat_design.scrollbar_mark_kinds", json!(["mention", "pinned"]), json!({ "op": "add", "item": "highlight" })),
            Some(vec![json!("mention"), json!("highlight"), json!("pinned")]),
            "the mark kinds keep their order"
        );
        assert_eq!(
            run("chat_events.hidden_provider_events", json!([]), json!({ "op": "add", "item": "kick:follow" })),
            Some(vec![json!("kick:follow")])
        );
        assert_eq!(
            try_run("mentions.muted_channels", json!([]), json!({ "op": "add", "item": "xqc" })).unwrap_err(),
            "toggle a set's values instead"
        );
    }

    #[test]
    fn only_the_badge_order_takes_from_or_swap() {
        assert_eq!(
            try_run("chat_commands.user_commands", json!([{ "id": "a" }, { "id": "b" }]), json!({ "op": "move", "id": "a", "to": 1, "from": [] }))
                .unwrap_err(),
            "Only the badge order takes from."
        );
        assert_eq!(
            try_run("chat_design.hidden_badge_providers", json!([]), json!({ "op": "swap", "a": "ffz", "b": "bttv", "from": [] }))
                .unwrap_err(),
            "This list cannot swap entries."
        );
        assert_eq!(
            try_run("chat_design.badge_order", json!([]), json!({ "op": "add", "item": "7tv" })).unwrap_err(),
            "The badge order changes by its own moves, swaps and resets."
        );
    }

    #[test]
    fn the_badge_services_reset_to_empty_and_take_wanted_states() {
        let s = |list: &[&str]| list.iter().map(|x| x.to_string()).collect::<Vec<String>>();
        assert_eq!(hidden_badges_after(&s(&["ffz", "7tv"]), edit(json!({ "op": "reset" }))), Ok(Some(vec![])));
        assert_eq!(hidden_badges_after(&[], edit(json!({ "op": "reset" }))), Ok(None), "already empty: nothing to write");
        assert_eq!(hidden_badges_after(&s(&["ffz"]), edit(json!({ "op": "add", "item": "bttv" }))), Ok(Some(s(&["ffz", "bttv"]))));
        assert_eq!(hidden_badges_after(&s(&["ffz"]), edit(json!({ "op": "add", "item": "ffz" }))), Ok(None));
        assert_eq!(hidden_badges_after(&s(&["ffz"]), edit(json!({ "op": "remove", "value": "ffz" }))), Ok(Some(vec![])));
        assert_eq!(hidden_badges_after(&s(&["ffz"]), edit(json!({ "op": "toggle", "value": "ffz" }))), Ok(Some(vec![])));
        assert_eq!(
            hidden_badges_after(&[], edit(json!({ "op": "swap", "a": "x", "b": "y", "from": [] }))).unwrap_err(),
            "This list cannot swap entries."
        );
    }

    /// The source of this file, with Windows line ends folded.
    fn this_file() -> String {
        include_str!("settings_lists.rs").replace("\r\n", "\n")
    }

    /// The body of the first function whose text starts with `sig` (the real
    /// one: every function sits above this test module).
    fn body(src: &str, sig: &str) -> String {
        let start = src.find(sig).unwrap_or_else(|| panic!("{sig} exists"));
        src[start..start + src[start..].find("\n}\n").unwrap()].to_string()
    }

    #[test]
    fn edit_settings_list_routes_the_badge_lists_to_their_writer() {
        let src = this_file();
        let door = body(&src, "pub async fn edit_settings_list(");
        let route = door.find("if badge_list_route(&path) {").expect("the route is asked");
        let branch = door
            .find("return edit_badge_list(&app, &state, &path, edit, origin.as_deref());")
            .expect("the badge branch hands the window label on");
        let ordinary = door.find("commit_settings_patch(").expect("the ordinary commit");
        assert!(route < branch && branch < ordinary, "the badge lists leave before the ordinary commit");
        let writer = body(&src, "fn edit_badge_list(");
        assert_eq!(writer.matches("commit_badge_lists(app, state, writer,").count(), 2, "both lists take the one writer");
        assert!(!writer.contains("commit_settings_patch("), "never the ordinary commit, which the adopt undoes");
        assert!(writer.contains("badge_order::apply_order_op(&design.badge_order, &op)?"));
        assert!(writer.contains("hidden_badges_after(&design.hidden_badge_providers, edit)?"));
        assert!(writer.contains("badge_order::order_answer(outcome, &settings.chat_design.badge_order, badge_order::rev())"));
    }

    #[test]
    fn highlight_lists_clamp_sound_volume_and_cooldown() {
        for path in [
            "chat_highlights.phrases",
            "chat_highlights.users",
            "chat_highlights.badges",
        ] {
            let list = run(path, json!([]), json!({ "op": "add" })).unwrap();
            let id = list[0]["id"].as_str().unwrap().to_string();

            let added_null = run(
                path,
                json!([]),
                json!({ "op": "add", "item": { "sound_volume": null } }),
            )
            .unwrap();
            assert_eq!(added_null[0].get("sound_volume"), None, "path={path} add null");

            for (raw, expected) in [
                (json!(0), Some(json!(0))),
                (json!(150), Some(json!(150))),
                (json!(250), Some(json!(200))),
                (json!(-10), Some(json!(0))),
                (json!(75.5), Some(json!(76))),
                (json!(100.0), Some(json!(100))),
                (json!("100"), None),
                (json!(true), None),
                (json!(null), None),
            ] {
                let updated = run(
                    path,
                    Value::Array(list.clone()),
                    json!({ "op": "update", "id": id, "patch": { "sound_volume": raw } }),
                )
                .unwrap();
                assert_eq!(
                    updated[0].get("sound_volume"),
                    expected.as_ref(),
                    "path={path} raw={raw}"
                );
            }

            for (raw, expected) in [
                (json!(-5), json!(0)),
                (json!(30.6), json!(31)),
                (json!(99), json!(60)),
                (json!("bad"), json!(3)),
            ] {
                let updated = run(
                    path,
                    Value::Array(list.clone()),
                    json!({ "op": "update", "id": id, "patch": { "cooldown_seconds": raw } }),
                )
                .unwrap();
                assert_eq!(updated[0]["cooldown_seconds"], expected, "path={path} raw={raw}");
            }
        }
    }
}
