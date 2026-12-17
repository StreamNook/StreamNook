//! Field-level settings edits for the settings pages.
//!
//! Every settings page used to build a whole group (`chat_design`,
//! `video_player`, ...) from its own copy and save it, so a stale copy wrote
//! back keys another surface had just changed. These commands change one
//! dotted path at a time, or one entry of a list, on the canonical settings
//! Rust holds, and answer which paths differ from a fresh install so a page
//! can draw its reset arrows without a copy of the defaults.

use crate::commands::settings::{commit_badge_lists, commit_settings_patch};
use crate::commands::settings_lists::{badge_list_route, BADGE_LIST_PATHS, BADGE_ORDER_PATH, HIDDEN_BADGES_PATH};
use crate::models::settings::{AppState, Settings};
use crate::rt::AppHandle;
use crate::services::i18n::t;
use serde_json::{Map, Value};
use tauri::State;

/// What a settings page draws from: every value (frontend-owned groups filled
/// with their defaults where absent) and the dotted paths that differ from a
/// fresh install.
#[derive(Clone, Debug, serde::Serialize)]
pub struct SettingsView {
    pub values: Value,
    /// Leaf paths whose value differs from the default. A list is one leaf.
    /// A page's row shows its reset arrow when one of its paths equals, or
    /// is a prefix of, one of these.
    pub changed: Vec<String>,
}

/// The defaults of the groups the frontend owns (they ride `extra`, so
/// `Settings::default()` has no value for them). These are the values the
/// pages fell back to when a key was absent; declaring them here lets every
/// shell reset them and compare against them without its own copy.
pub fn frontend_owned_defaults() -> Value {
    serde_json::json!({
        "show_polls": true,
        "show_predictions": true,
        "chat_overlay_order": "prediction-first",
        "show_channel_point_redemptions": true,
        "collapse_gift_subs": true,
        "expand_gift_sub_recipients": true,
        "clip_chat_replay": true,
        "auto_claim_points_watching": true,
        "oled_accent": "#a064ff",
        // Empty follows the device language (services/browse_languages.rs).
        "discovery_languages": [],
        "fullscreen_chat": {
            "phone_layout": "beside",
            // A stream's landscape opens with chat shown until the person hides it.
            "landscape_open": true,
            // A tall stream on an upright phone (SN-40) opens with the
            // lower-third chat shown until the person clears it.
            "vertical_open": true,
            "opacity": 55,
            "width": 340,
            "side": "auto",
        },
        "chat_events": {
            "superchat_currency": "",
            "event_style": "cards",
            "event_outline_color": "",
            "event_animation": "none",
            "event_animate_repeat": false,
            "cheer_display": "card",
            "redemption_color": "",
            "redemption_style": "gradient",
            "hidden_provider_events": [],
        },
        "chat_render": {
            "smooth_scroll_on_resume": true,
            "message_buffer_cap": 100,
            "batch_duration_ms": 0,
            // Hover pause: off until chosen, with FFZ's resume delay (a number, in ms).
            "pause_on": "scroll",
            "pause_resume_ms": 750,
            "pause_hold_while_hovered": false,
        },
        "moderation": {
            "timeout_presets": [1, 600, 3600, 86400],
            "card_actions": [],
            "confirm_bans": false,
            "show_mod_messages": false,
            "ignore_clear_chat": false,
        },
        "message_repeat": {
            "mode": "off",
            "match": "normalized",
            "threshold": 2,
            "window_seconds": 60,
            "color": "#8b8b8b",
            "exempt_privileged": true,
            "keep_all_when_moderator": true,
        },
        "chat_filters": {
            "hide_bots": false,
            "hide_commands": false,
        },
        "chat_highlights": {
            "streamnook_tier_highlights": false,
            "streamnook_user_notify": "off",
            "appearance": {
                "display_style": "standard",
                "opacity": 20,
            },
            // What `chat_rules` reads for a rule never saved.
            "built_in": {
                "first_time_chatter": {
                    "enabled": true, "color": "#a855f7", "style": "wash", "fill": false,
                    "animation": "none", "animate_repeat": false,
                },
                "returning_chatter": { "enabled": false, "color": "#22d3ee" },
                "self_message": { "enabled": false, "color": "#facc15" },
                "raider": { "enabled": false, "color": "#ef4444" },
            },
        },
        // Typed groups whose optional fields stay absent until chosen.
        "chat_design": {
            "polls_start_collapsed": !cfg!(mobile),
            "predictions_start_collapsed": !cfg!(mobile),
            "show_hype_train": true,
            "hype_confetti": true,
            "confetti_auto_clear": false,
            "confetti_clear_seconds": 5,
            "mention_fill_style": "wash",
            "pinned_start_collapsed": true,
            "mention_sound": "",
            "mention_sound_volume": 100,
            "mention_sound_replies": true,
            "mention_weight": "medium",
            "mention_italic": "inherit",
            "action_italic": true,
            "paint_action_text": false,
            "mention_style": "plain",
            "chat_dock_switcher": "menu",
        },
        "cosmetics": {
            "paint_shadows": "all",
        },
        // The composer keys `ChatInputSettings` does not name.
        "chat_input": {
            "bypass_duplicate": false,
            "spellcheck_enabled": true,
            "spellcheck_custom_words": [],
            "hide_placeholder": false,
            "hide_command_button": false,
            "hide_emote_button": false,
            "default_emote_tab": "auto",
            "hide_points_balance": false,
            "show_points_balance_inline": false,
            "hide_bits_balance": false,
            "emote_tab_complete_enabled": true,
            "emote_tab_complete_match_mode": "starts_with",
            "emote_colon_match_mode": "includes",
            "emote_tab_complete_include_chatters": true,
            "emote_suggest_colon_only": false,
        },
    })
}

/// The defaults a settings page compares against and resets to: Rust's
/// `Settings::default()` with the frontend-owned defaults filled in.
pub fn default_settings_value() -> Value {
    let mut base = serde_json::to_value(Settings::default()).unwrap_or_else(|_| Value::Object(Map::new()));
    fill_absent(&mut base, &frontend_owned_defaults());
    base
}

/// Copies every key of `defaults` that `target` lacks (or holds as null),
/// recursing into objects both sides hold.
pub fn fill_absent(target: &mut Value, defaults: &Value) {
    let (Some(target), Some(defaults)) = (target.as_object_mut(), defaults.as_object()) else {
        return;
    };
    for (key, default) in defaults {
        match target.get_mut(key) {
            Some(existing) if !existing.is_null() => {
                if existing.is_object() && default.is_object() {
                    fill_absent(existing, default);
                }
            }
            _ => {
                target.insert(key.clone(), default.clone());
            }
        }
    }
}

/// The value at a dotted path, if every step exists.
pub fn get_path<'a>(root: &'a Value, path: &str) -> Option<&'a Value> {
    path.split('.').try_fold(root, |node, step| node.as_object()?.get(step))
}

/// Sets the value at a dotted path, creating objects on the way; `null`
/// removes the last step. A step through a non-object replaces it with one.
pub fn set_path(root: &mut Value, path: &str, value: Value) {
    let steps: Vec<&str> = path.split('.').filter(|s| !s.is_empty()).collect();
    let Some((last, parents)) = steps.split_last() else { return };
    let mut node = root;
    for step in parents {
        if !node.is_object() {
            *node = Value::Object(Map::new());
        }
        node = node.as_object_mut().expect("an object").entry(step.to_string()).or_insert(Value::Null);
        if !node.is_object() {
            *node = Value::Object(Map::new());
        }
    }
    if !node.is_object() {
        *node = Value::Object(Map::new());
    }
    let obj = node.as_object_mut().expect("an object");
    if value.is_null() {
        obj.remove(*last);
    } else {
        obj.insert(last.to_string(), value);
    }
}

/// Settings equality the way a page reads it: an absent key equals null,
/// numbers compare by value (1 and 1.0 match), arrays element by element and
/// objects key by key in any order.
pub fn json_eq(a: &Value, b: &Value) -> bool {
    match (a, b) {
        (Value::Number(x), Value::Number(y)) => match (x.as_f64(), y.as_f64()) {
            (Some(x), Some(y)) => (x - y).abs() < 1e-9,
            _ => x == y,
        },
        (Value::Array(x), Value::Array(y)) => x.len() == y.len() && x.iter().zip(y).all(|(x, y)| json_eq(x, y)),
        (Value::Object(x), Value::Object(y)) => x
            .keys()
            .chain(y.keys())
            .all(|k| json_eq(x.get(k).unwrap_or(&Value::Null), y.get(k).unwrap_or(&Value::Null))),
        _ => a == b,
    }
}

/// Every leaf path where `current` differs from `default`. Objects held on
/// both sides are walked; anything else (a list, a value, an object on one
/// side only) is one leaf.
pub fn changed_paths(current: &Value, default: &Value) -> Vec<String> {
    fn walk(current: &Value, default: &Value, prefix: &str, out: &mut Vec<String>) {
        if let (Some(c), Some(d)) = (current.as_object(), default.as_object()) {
            let mut keys: Vec<&String> = c.keys().chain(d.keys()).collect();
            keys.sort();
            keys.dedup();
            for key in keys {
                let path = if prefix.is_empty() { key.clone() } else { format!("{prefix}.{key}") };
                walk(c.get(key).unwrap_or(&Value::Null), d.get(key).unwrap_or(&Value::Null), &path, out);
            }
        } else if !json_eq(current, default) && !prefix.is_empty() {
            out.push(prefix.to_string());
        }
    }
    let mut out = Vec::new();
    walk(current, default, "", &mut out);
    out
}

/// The settings with dotted-path `changes` applied, as the top-level patch
/// that carries them: one entry per top-level key a change touched, holding
/// that key's whole new value (or null when the change removed it).
pub fn patch_for_changes(current: &Settings, changes: &Map<String, Value>) -> Result<Map<String, Value>, String> {
    let mut root = serde_json::to_value(current).map_err(|e| e.to_string())?;
    let mut touched: Vec<String> = Vec::new();
    for (path, value) in changes {
        let top = path.split('.').next().unwrap_or_default().to_string();
        if top.is_empty() {
            return Err(t("rs-settings-fields-empty-path"));
        }
        set_path(&mut root, path, value.clone());
        if !touched.contains(&top) {
            touched.push(top);
        }
    }
    let mut patch = Map::new();
    for top in touched {
        patch.insert(top.clone(), root.get(&top).cloned().unwrap_or(Value::Null));
    }
    Ok(patch)
}

/// Read the values and the changed paths a settings page draws from.
#[tauri::command]
pub async fn get_settings_view(state: State<'_, AppState>) -> Result<SettingsView, String> {
    let current = {
        let settings = state.settings.lock().map_err(|e| e.to_string())?;
        serde_json::to_value(&*settings).map_err(|e| e.to_string())?
    };
    Ok(settings_view(current))
}

/// The view of a serialized settings object (values filled, changed paths).
pub fn get_settings_view_from(current: Value) -> SettingsView {
    settings_view(current)
}

fn settings_view(mut current: Value) -> SettingsView {
    // An absent frontend-owned key reads as its default, so it is filled
    // before comparing: only a value someone chose shows as changed.
    fill_absent(&mut current, &frontend_owned_defaults());
    let changed = changed_paths(&current, &default_settings_value());
    SettingsView { values: current, changed }
}

/// Set one or more settings by dotted path (`chat_design.font_size`), each a
/// read-modify-write on the canonical settings: every other key of the group
/// is kept as Rust holds it. A null value removes the key.
///
/// `order` numbers one stream of edits (one editor in one page): a write
/// numbered at or below one already applied on that stream is dropped, so a
/// flush on unload that overtakes the write still in flight never loses to it.
#[tauri::command]
pub async fn set_settings_fields(
    app: AppHandle,
    changes: Map<String, Value>,
    source: Option<String>,
    order: Option<WriteOrder>,
    state: State<'_, AppState>,
) -> Result<(), String> {
    if changes.is_empty() {
        return Ok(());
    }
    commit_settings_patch(&app, &state, source, |current| {
        // Under the settings lock, so the check and the write are one step.
        if let Some(order) = &order {
            let mut applied = APPLIED_ORDERS.lock().unwrap_or_else(|e| e.into_inner());
            if !newest_write(&mut applied, order) {
                return Ok(Map::new());
            }
        }
        patch_for_changes(current, &changes)
    })
}

/// One numbered write of a stream of field edits.
#[derive(Debug, Clone, serde::Deserialize)]
pub struct WriteOrder {
    pub stream: String,
    pub n: u64,
}

static APPLIED_ORDERS: once_cell::sync::Lazy<std::sync::Mutex<std::collections::HashMap<String, u64>>> =
    once_cell::sync::Lazy::new(|| std::sync::Mutex::new(std::collections::HashMap::new()));

/// Whether `order` is newer than every write applied on its stream; records it
/// when it is.
fn newest_write(applied: &mut std::collections::HashMap<String, u64>, order: &WriteOrder) -> bool {
    match applied.get(&order.stream) {
        Some(&last) if order.n <= last => false,
        _ => {
            // One stream per page that edits: the oldest (lowest numbered; the
            // app numbers from the clock) goes once there are many.
            if !applied.contains_key(&order.stream) && applied.len() >= ORDER_STREAMS_KEPT {
                if let Some(oldest) = applied.iter().min_by_key(|(_, n)| **n).map(|(k, _)| k.clone()) {
                    applied.remove(&oldest);
                }
            }
            applied.insert(order.stream.clone(), order.n);
            true
        }
    }
}

/// Streams of numbered writes remembered at once.
const ORDER_STREAMS_KEPT: usize = 64;

/// Splits reset paths (SN-296) into the ones an ordinary patch resets and the
/// badge lists, which only `commit_badge_lists` writes (every patch adopts
/// them). `chat_design` covers both lists: it stays in the first list for the
/// group's other fields and also puts both badge lists in the second.
pub(crate) fn badge_list_paths(paths: Vec<String>) -> (Vec<String>, Vec<String>) {
    let mut ordinary = Vec::new();
    let mut badge: Vec<String> = Vec::new();
    for path in paths {
        if badge_list_route(&path) {
            if !badge.contains(&path) {
                badge.push(path);
            }
            continue;
        }
        if path == "chat_design" {
            for list in BADGE_LIST_PATHS {
                if !badge.iter().any(|b| b == list) {
                    badge.push(list.to_string());
                }
            }
        }
        ordinary.push(path);
    }
    (ordinary, badge)
}

/// Put the given dotted paths back to a fresh install's values (removing the
/// key where a fresh install has none), as one write.
#[tauri::command]
pub async fn reset_settings(
    app: AppHandle,
    paths: Vec<String>,
    source: Option<String>,
    state: State<'_, AppState>,
) -> Result<(), String> {
    if paths.is_empty() {
        return Ok(());
    }
    let (ordinary, badge) = badge_list_paths(paths);
    if !ordinary.is_empty() {
        let defaults = default_settings_value();
        let changes: Map<String, Value> = ordinary
            .into_iter()
            .map(|path| {
                let value = get_path(&defaults, &path).cloned().unwrap_or(Value::Null);
                (path, value)
            })
            .collect();
        commit_settings_patch(&app, &state, source, |current| patch_for_changes(current, &changes))?;
    }
    if !badge.is_empty() {
        // Both badge lists default to empty; their writer bumps and announces
        // the order when it moved.
        commit_badge_lists(&app, &state, None, |design| {
            let mut changed = false;
            if badge.iter().any(|p| p == BADGE_ORDER_PATH) && !design.badge_order.is_empty() {
                design.badge_order.clear();
                changed = true;
            }
            if badge.iter().any(|p| p == HIDDEN_BADGES_PATH) && !design.hidden_badge_providers.is_empty() {
                design.hidden_badge_providers.clear();
                changed = true;
            }
            Ok(changed)
        })?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn the_vertical_chat_opens_shown_by_default() {
        let defaults = default_settings_value();
        assert_eq!(defaults["fullscreen_chat"]["vertical_open"], json!(true));
        assert_eq!(defaults["fullscreen_chat"]["landscape_open"], json!(true));
    }

    #[test]
    fn chat_render_defaults_name_the_pause_settings() {
        let defaults = frontend_owned_defaults();
        let render = &defaults["chat_render"];
        assert_eq!(render["pause_on"], json!("scroll"));
        assert_eq!(render["pause_resume_ms"], json!(750));
        assert_eq!(render["pause_hold_while_hovered"], json!(false));
        assert!(render["pause_resume_ms"].is_u64(), "a number, never a string");
        assert!(render.get("pause_key").is_none(), "there is no key mode");
        assert_eq!(render["smooth_scroll_on_resume"], json!(true), "the group's other fields stay");
        assert_eq!(render["message_buffer_cap"], json!(100));
        assert_eq!(render["batch_duration_ms"], json!(0));
    }

    #[test]
    fn badge_list_paths_splits_them() {
        let s = |list: &[&str]| list.iter().map(|p| p.to_string()).collect::<Vec<String>>();
        assert_eq!(badge_list_paths(s(&["chat_design.font_size"])), (s(&["chat_design.font_size"]), s(&[])));
        assert_eq!(
            badge_list_paths(s(&["chat_design.badge_order", "chat_design.font_size"])),
            (s(&["chat_design.font_size"]), s(&["chat_design.badge_order"]))
        );
        assert_eq!(
            badge_list_paths(s(&["chat_design.hidden_badge_providers"])),
            (s(&[]), s(&["chat_design.hidden_badge_providers"]))
        );
        // An ancestor resets every other field and both lists.
        assert_eq!(
            badge_list_paths(s(&["chat_design"])),
            (s(&["chat_design"]), s(&["chat_design.badge_order", "chat_design.hidden_badge_providers"]))
        );
        assert_eq!(
            badge_list_paths(s(&["chat_design", "chat_design.badge_order"])),
            (s(&["chat_design"]), s(&["chat_design.badge_order", "chat_design.hidden_badge_providers"])),
            "each list once"
        );
        assert_eq!(badge_list_paths(s(&["chat_design.badge_orders"])).1, s(&[]), "an exact match only");
    }

    #[test]
    fn reset_settings_routes_the_badge_lists_to_their_writer() {
        let src = include_str!("settings_fields.rs").replace("\r\n", "\n");
        let start = src.find("pub async fn reset_settings(").expect("the reset door");
        let body = &src[start..start + src[start..].find("\n}\n").unwrap()];
        let split = body.find("let (ordinary, badge) = badge_list_paths(paths);").expect("the paths are split first");
        let ordinary = body.find("commit_settings_patch(&app, &state, source,").expect("the ordinary reset");
        let badge = body.find("commit_badge_lists(&app, &state, None,").expect("the badge lists through their writer");
        assert!(split < ordinary && ordinary < badge);
    }

    #[test]
    fn an_older_write_never_lands_after_a_newer_one() {
        let mut applied = std::collections::HashMap::new();
        let w = |n| WriteOrder { stream: "discord_presence:page-a".into(), n };
        assert!(newest_write(&mut applied, &w(2)), "the flush lands first");
        assert!(!newest_write(&mut applied, &w(1)), "the write it overtook is dropped");
        assert!(newest_write(&mut applied, &w(3)));
        let other = WriteOrder { stream: "discord_presence:page-b".into(), n: 1 };
        assert!(newest_write(&mut applied, &other), "a new page counts on its own");
    }

    #[test]
    fn set_path_creates_and_removes() {
        let mut root = json!({ "a": { "b": 1 } });
        set_path(&mut root, "a.c.d", json!(true));
        assert_eq!(root, json!({ "a": { "b": 1, "c": { "d": true } } }));
        set_path(&mut root, "a.b", Value::Null);
        assert_eq!(root, json!({ "a": { "c": { "d": true } } }));
        assert_eq!(get_path(&root, "a.c.d"), Some(&json!(true)));
        assert_eq!(get_path(&root, "a.x.d"), None);
    }

    #[test]
    fn json_eq_reads_like_a_page() {
        assert!(json_eq(&json!(1), &json!(1.0)));
        assert!(json_eq(&json!({ "a": null }), &json!({})));
        assert!(json_eq(&json!({ "a": 1, "b": 2 }), &json!({ "b": 2, "a": 1 })));
        assert!(!json_eq(&json!([1, 2]), &json!([2, 1])));
    }

    #[test]
    fn changed_paths_lists_leaves() {
        let current = json!({ "chat_design": { "font_size": 18, "show_badges": true }, "list": [1], "extra": { "x": 1 } });
        let default = json!({ "chat_design": { "font_size": 14.0, "show_badges": true }, "list": [1] });
        assert_eq!(changed_paths(&current, &default), vec!["chat_design.font_size", "extra"]);
    }

    #[test]
    fn a_fresh_install_differs_nowhere() {
        let fresh = serde_json::to_value(Settings::default()).unwrap();
        let view = settings_view(fresh);
        assert!(view.changed.is_empty(), "a fresh install shows reset arrows on {:?}", view.changed);
        assert_eq!(get_path(&view.values, "message_repeat.threshold"), Some(&json!(2)));
        assert_eq!(get_path(&view.values, "chat_design.show_hype_train"), Some(&json!(true)));
        assert_eq!(get_path(&view.values, "chat_input.hide_bits_balance"), Some(&json!(false)));
        assert_eq!(get_path(&view.values, "chat_input.default_emote_tab"), Some(&json!("auto")));
    }

    #[test]
    fn a_field_change_keeps_the_rest_of_its_group() {
        let current = Settings::default();
        let before = current.chat_design.show_badges;
        let mut changes = Map::new();
        changes.insert("chat_design.font_size".into(), json!(20));
        changes.insert("fullscreen_chat.side".into(), json!("left"));
        let patch = patch_for_changes(&current, &changes).unwrap();
        assert_eq!(patch.len(), 2);
        assert_eq!(get_path(&patch["chat_design"], "font_size"), Some(&json!(20)));
        assert_eq!(get_path(&patch["chat_design"], "show_badges"), Some(&json!(before)));
        assert_eq!(patch["fullscreen_chat"], json!({ "side": "left" }));
    }

    #[test]
    fn presence_fields_patch_alone() {
        let current = Settings::default();
        let mut changes = Map::new();
        changes.insert("discord_presence.large_image".into(), json!("streamer"));
        let patch = patch_for_changes(&current, &changes).unwrap();
        assert_eq!(get_path(&patch["discord_presence"], "large_image"), Some(&json!("streamer")));
        assert_eq!(
            get_path(&patch["discord_presence"], "watching_top"),
            Some(&json!("Watching {streamer}")),
            "the style's other fields stay"
        );
    }

    #[test]
    fn write_streams_are_capped() {
        let mut applied = std::collections::HashMap::new();
        for i in 0..(ORDER_STREAMS_KEPT as u64 + 5) {
            let order = WriteOrder { stream: format!("discord_presence:page-{i}"), n: 1_000 + i };
            assert!(newest_write(&mut applied, &order));
        }
        assert_eq!(applied.len(), ORDER_STREAMS_KEPT);
        assert!(!applied.contains_key("discord_presence:page-0"), "the oldest goes first");
    }
}
