//! The dock's Commands card (DOCK.md slice 3: W4, R6, R18, T4, T5, V11): the viewer's pinned
//! commands (`watch_dock.commands`) as chips, each saying how it runs.
//!
//! A chip runs what the dispatcher would run for "/name" (a custom command that wins the name, or
//! the built-in), and says so: `type` when it needs an argument (the text goes in the message box,
//! where sending is already deliberate), `hold` when what it runs cannot be undone and reaches
//! everyone (followed through aliases, a custom command's expansion and the steps of `/chain`,
//! `/foreach`, `/timer` and `/runin`), else `now`. Entries the role cannot use here, a shadowed
//! entry, and entries this version does not know stay saved but draw no chip.

use serde::{Deserialize, Serialize};

use crate::services::command_catalog::{localized_lock_for, Builtin, UserCommand, BUILTINS};
use crate::services::i18n::t;
use crate::services::slash_dispatch::{custom_command_wins, expand_with, find_user_command, resolve_alias, script_steps};
// `script_steps` answers `ScriptRefusal` on a refused script: the pad treats it as running nothing.

/// How deep the resolver follows scripts (the dispatcher's own limit).
const MAX_DEPTH: u32 = 3;
/// The most custom commands a fresh pad takes.
const DEFAULT_CUSTOM: usize = 6;
/// A fresh pad with no custom commands: built-ins that run at once and act on nobody.
const DEFAULT_BUILTINS: [&str; 4] = ["uptime", "followage", "clip", "lurk"];

/// One chip on the card.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct PadChip {
    /// The saved entry (`builtin:uptime`, `custom:hype`).
    pub entry: String,
    /// What the chip shows ("/uptime").
    pub label: String,
    pub description: String,
    /// "now", "type" or "hold".
    pub run: String,
}

/// One saved entry, whether or not it draws a chip here.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct PadEntry {
    pub entry: String,
    pub label: String,
    /// The entry that runs instead when "/name" is typed ("Your /shield runs instead").
    pub shadowed_by: Option<String>,
    /// What the role needs here, when it does not have it.
    pub lock: Option<String>,
    /// This version knows the command.
    pub known: bool,
}

/// The card's answer.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
pub struct PadView {
    pub chips: Vec<PadChip>,
    /// The whole saved (or default) list, chip or not, in order: what the editor edits.
    pub saved: Vec<PadEntry>,
    /// The card's line when no chip draws here.
    pub empty_line: Option<String>,
}

/// One change to the pad (`dock_command_pad_edit`).
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(tag = "op", rename_all = "snake_case")]
pub enum PadEdit {
    /// Pins `entry` just before `before` (the end when absent or not pinned).
    Pin { entry: String, before: Option<String> },
    Unpin { entry: String },
    /// Moves `entry` just before `before` (the end when absent; itself changes nothing).
    Move { entry: String, before: Option<String> },
}

fn builtin(name: &str) -> Option<&'static Builtin> {
    let n = resolve_alias(name);
    BUILTINS.iter().find(|b| b.name == n)
}

/// Whether the role meets what a built-in needs here. Channel commands lock for a viewer (chat
/// cannot tell an editor; the role answer can).
fn lock(b: &Builtin, role: Option<&str>) -> Option<String> {
    let role = role.unwrap_or("viewer");
    let is_mod = matches!(role, "broadcaster" | "moderator" | "moderator_editor");
    let is_broadcaster = role == "broadcaster";
    if b.category == "Channel" && role == "viewer" {
        return Some(t("rs-dock-pad-lock-mod-or-editor"));
    }
    localized_lock_for(b.category, is_mod, is_broadcaster)
}

/// The command "/name" runs here: a custom command where it wins the name, else the built-in.
enum Runs<'a> {
    Custom(UserCommand),
    Builtin(&'static Builtin),
    Nothing(&'a str),
}

fn runs<'a>(name: &'a str, user: &[UserCommand]) -> Runs<'a> {
    if custom_command_wins(name) {
        if let Some(uc) = find_user_command(name, user, true) {
            return Runs::Custom(uc);
        }
    }
    match builtin(name) {
        Some(b) => Runs::Builtin(b),
        None => Runs::Nothing(name),
    }
}

/// Whether a line runs anything that cannot be undone. `allow_custom` is false at the top of a
/// custom command's expansion (the dispatcher runs built-ins only there) and true inside a
/// script's steps.
fn reaches_harsh(line: &str, user: &[UserCommand], depth: u32, allow_custom: bool) -> bool {
    let Some(body) = line.trim().strip_prefix('/') else { return false };
    let (word, rest) = body.split_once(char::is_whitespace).unwrap_or((body, ""));
    if allow_custom && custom_command_wins(word) {
        if let Some(uc) = find_user_command(word, user, true) {
            return depth < MAX_DEPTH && reaches_harsh(&uc.expansion, user, depth + 1, false);
        }
    }
    let command = resolve_alias(word);
    if builtin(&command).is_some_and(Builtin::harsh) {
        return true;
    }
    if depth >= MAX_DEPTH {
        return false;
    }
    match script_steps(&command, rest) {
        Some(Ok(steps)) => steps.iter().any(|s| reaches_harsh(s, user, depth + 1, true)),
        _ => false,
    }
}

/// How a built-in's chip runs.
fn builtin_run(b: &Builtin) -> &'static str {
    if b.usage.contains('<') {
        "type"
    } else if b.harsh() {
        "hold"
    } else {
        "now"
    }
}

/// How a custom command's chip runs: `type` when its expansion needs a numbered argument (`{1}`,
/// `{1+}`; `{*}` is optional), `hold` when what it runs reaches a harsh built-in.
fn custom_run(uc: &UserCommand, user: &[UserCommand]) -> &'static str {
    if !expand_with(&uc.expansion, &[], |_| Some(String::new())).missing_args.is_empty() {
        "type"
    } else if reaches_harsh(&uc.expansion, user, 1, false) {
        "hold"
    } else {
        "now"
    }
}

/// The pad a fresh install shows: the viewer's custom slash commands that win their name (up to
/// six), else four built-ins that run at once and act on nobody.
pub fn default_entries(user: &[UserCommand], phone: bool) -> Vec<String> {
    let custom: Vec<String> = user
        .iter()
        .filter(|c| c.enabled && c.require_slash != Some(false) && !c.trigger.trim().is_empty())
        .filter(|c| custom_command_wins(&c.trigger))
        .map(|c| format!("custom:{}", c.trigger.trim().to_lowercase()))
        .take(DEFAULT_CUSTOM)
        .collect();
    if !custom.is_empty() {
        return custom;
    }
    DEFAULT_BUILTINS
        .iter()
        .filter(|n| builtin(n).is_some_and(|b| !(phone && b.desktop_only())))
        .map(|n| format!("builtin:{n}"))
        .collect()
}

fn read_entry(entry: &str) -> Option<(&str, &str)> {
    let (kind, name) = entry.split_once(':')?;
    let name = name.trim();
    (!name.is_empty() && matches!(kind, "builtin" | "custom")).then_some((kind, name))
}

/// The pad for this room and role.
pub fn pad(saved: Option<&[String]>, user: &[UserCommand], role: Option<&str>, phone: bool, empty_line: &str) -> PadView {
    let list: Vec<String> = match saved {
        Some(s) => s.to_vec(),
        None => default_entries(user, phone),
    };
    let mut view = PadView::default();
    for entry in &list {
        let mut row = PadEntry { entry: entry.clone(), label: entry.clone(), shadowed_by: None, lock: None, known: false };
        let mut chip: Option<PadChip> = None;
        match read_entry(entry) {
            Some(("builtin", name)) => {
                if let Some(b) = builtin(name).filter(|b| !(phone && b.desktop_only())) {
                    row.known = true;
                    row.label = format!("/{}", b.name);
                    row.lock = lock(b, role);
                    if let Runs::Custom(uc) = runs(b.name, user) {
                        row.shadowed_by = Some(format!("custom:{}", uc.trigger.to_lowercase()));
                    }
                    if row.lock.is_none() && row.shadowed_by.is_none() {
                        chip = Some(PadChip { entry: entry.clone(), label: row.label.clone(), description: b.localized_description(), run: builtin_run(b).to_string() });
                    }
                }
            }
            Some(("custom", trigger)) => {
                if let Some(uc) = find_user_command(trigger, user, true) {
                    row.known = true;
                    row.label = format!("/{}", uc.trigger.to_lowercase());
                    match runs(trigger, user) {
                        Runs::Builtin(b) => row.shadowed_by = Some(format!("builtin:{}", b.name)),
                        Runs::Custom(_) | Runs::Nothing(_) => {}
                    }
                    if row.shadowed_by.is_none() {
                        let description = uc.description.clone().filter(|d| !d.trim().is_empty()).unwrap_or_else(|| uc.expansion.chars().take(57).collect());
                        chip = Some(PadChip { entry: entry.clone(), label: row.label.clone(), description, run: custom_run(&uc, user).to_string() });
                    }
                }
            }
            _ => {}
        }
        view.saved.push(row);
        view.chips.extend(chip);
    }
    if view.chips.is_empty() {
        view.empty_line = Some(empty_line.to_string());
    }
    view
}

/// The list after `edit`, from the saved (or default) list.
pub fn edit(saved: Option<&[String]>, user: &[UserCommand], phone: bool, edit: &PadEdit) -> Vec<String> {
    let mut list: Vec<String> = match saved {
        Some(s) => s.to_vec(),
        None => default_entries(user, phone),
    };
    let insert = |list: &mut Vec<String>, entry: String, before: Option<&str>| {
        let at = before.and_then(|b| list.iter().position(|e| e == b)).unwrap_or(list.len());
        list.insert(at, entry);
    };
    match edit {
        PadEdit::Pin { entry, before } => {
            if read_entry(entry).is_some() && !list.contains(entry) {
                insert(&mut list, entry.clone(), before.as_deref());
            }
        }
        PadEdit::Unpin { entry } => list.retain(|e| e != entry),
        PadEdit::Move { entry, before } => {
            if before.as_deref() != Some(entry.as_str()) {
                if let Some(i) = list.iter().position(|e| e == entry) {
                    let item = list.remove(i);
                    insert(&mut list, item, before.as_deref());
                }
            }
        }
    }
    list
}

/// `watch_dock.commands` as the settings file holds it, read leniently: strings only.
pub fn read_commands(v: Option<&serde_json::Value>) -> Option<Vec<String>> {
    let list = v?.as_array()?;
    Some(list.iter().filter_map(|e| e.as_str().map(str::to_string)).collect())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn uc(trigger: &str, expansion: &str) -> UserCommand {
        serde_json::from_value(serde_json::json!({ "trigger": trigger, "expansion": expansion, "enabled": true })).unwrap()
    }

    fn run_of(view: &PadView, entry: &str) -> Option<String> {
        view.chips.iter().find(|c| c.entry == entry).map(|c| c.run.clone())
    }

    #[test]
    fn the_hold_list_is_these_names() {
        // Pinned literally: a loop over the flag itself would prove nothing.
        let harsh: Vec<&str> = BUILTINS.iter().filter(|b| b.harsh()).map(|b| b.name).collect();
        let mut want = vec![
            "clear", "commercial", "raidsend", "endpoll", "cancelpoll", "lockprediction", "cancelprediction", "undo", "unpin",
            "shield", "nuke", "completeprediction", "raid", "massunban",
        ];
        let mut got = harsh.clone();
        want.sort_unstable();
        got.sort_unstable();
        assert_eq!(got, want);
    }

    #[test]
    fn a_chip_runs_by_what_it_runs() {
        let saved: Vec<String> = ["builtin:uptime", "builtin:clear", "builtin:timeout", "builtin:raid", "builtin:nuke", "builtin:editor", "builtin:massunban", "builtin:deletepoll"]
            .iter()
            .map(|s| s.to_string())
            .collect();
        let v = pad(Some(&saved), &[], Some("broadcaster"), true, "Pin the commands you use most.");
        assert_eq!(run_of(&v, "builtin:uptime").as_deref(), Some("now"));
        assert_eq!(run_of(&v, "builtin:clear").as_deref(), Some("hold"));
        assert_eq!(run_of(&v, "builtin:timeout").as_deref(), Some("type"), "an argument types, never holds");
        assert_eq!(run_of(&v, "builtin:raid").as_deref(), Some("type"));
        assert_eq!(run_of(&v, "builtin:nuke").as_deref(), Some("type"));
        assert_eq!(run_of(&v, "builtin:editor").as_deref(), Some("type"));
        // Its confirm is "run it again within 20 s": a double tap on a one-tap chip would be both.
        assert_eq!(run_of(&v, "builtin:massunban").as_deref(), Some("hold"), "a repeat confirm is no guard on a chip");
        assert_eq!(run_of(&v, "builtin:deletepoll").as_deref(), Some("hold"), "an alias holds like its command");
    }

    #[test]
    fn a_custom_command_holds_when_what_it_runs_cannot_be_undone() {
        let user = vec![
            uc("cleanup", "/clear"),
            uc("purge5", "/nuke spam ban 5m:1m"),
            uc("calm", "/chain /emoteonly | /clear"),
            uc("so", "/shoutout {1}"),
            uc("hi", "hello chat"),
            uc("later", "/timer 5m /cancelpoll"),
        ];
        let saved: Vec<String> = ["custom:cleanup", "custom:purge5", "custom:calm", "custom:so", "custom:hi", "custom:later"].iter().map(|s| s.to_string()).collect();
        let v = pad(Some(&saved), &user, Some("moderator"), true, "x");
        assert_eq!(run_of(&v, "custom:cleanup").as_deref(), Some("hold"));
        assert_eq!(run_of(&v, "custom:purge5").as_deref(), Some("hold"), "a nuke with no placeholder is one tap from deleting");
        assert_eq!(run_of(&v, "custom:calm").as_deref(), Some("hold"), "a chain step reaches /clear");
        assert_eq!(run_of(&v, "custom:so").as_deref(), Some("type"));
        assert_eq!(run_of(&v, "custom:hi").as_deref(), Some("now"));
        assert_eq!(run_of(&v, "custom:later").as_deref(), Some("hold"));
    }

    #[test]
    fn a_chip_names_what_dispatch_would_run() {
        // /clear is a built-in-first name: a custom /clear never runs, so its pin is shadowed.
        let user = vec![uc("clear", "/clearmessages"), uc("shield", "hello")];
        let saved: Vec<String> = ["custom:clear", "builtin:shield", "custom:shield"].iter().map(|s| s.to_string()).collect();
        let v = pad(Some(&saved), &user, Some("moderator"), true, "x");
        assert!(run_of(&v, "custom:clear").is_none());
        assert_eq!(v.saved[0].shadowed_by.as_deref(), Some("builtin:clear"));
        // /shield is not: a custom /shield wins, so the built-in pin is shadowed by it.
        assert!(run_of(&v, "builtin:shield").is_none());
        assert_eq!(v.saved[1].shadowed_by.as_deref(), Some("custom:shield"));
        assert_eq!(run_of(&v, "custom:shield").as_deref(), Some("now"));
        // A fresh pad skips a shadowed custom command.
        assert!(!default_entries(&user, true).contains(&"custom:clear".to_string()));
    }

    #[test]
    fn locked_and_unknown_entries_stay_saved_without_a_chip() {
        let saved: Vec<String> = ["builtin:clear", "builtin:endpoll", "builtin:uptime", "builtin:nope", "weird"].iter().map(|s| s.to_string()).collect();
        let v = pad(Some(&saved), &[], None, true, "Pin the commands you use most.");
        assert_eq!(v.chips.iter().map(|c| c.entry.as_str()).collect::<Vec<_>>(), vec!["builtin:uptime"]);
        assert_eq!(v.saved.len(), 5, "the whole list comes back for the editor");
        assert!(v.saved[0].lock.is_some() && v.saved[1].lock.is_some(), "a viewer cannot clear or end a poll");
        assert!(!v.saved[3].known && !v.saved[4].known);
        let none = pad(Some(&["builtin:clear".to_string()]), &[], None, true, "Pin the commands you use most.");
        assert_eq!(none.empty_line.as_deref(), Some("Pin the commands you use most."));
    }

    #[test]
    fn a_fresh_pad_is_your_commands_or_four_safe_built_ins() {
        assert_eq!(default_entries(&[], true), vec!["builtin:uptime", "builtin:followage", "builtin:clip", "builtin:lurk"]);
        let user: Vec<UserCommand> = (0..8).map(|i| uc(&format!("c{i}"), "hi")).collect();
        assert_eq!(default_entries(&user, true).len(), DEFAULT_CUSTOM);
        for e in default_entries(&[], true) {
            assert_eq!(run_of(&pad(Some(&[e.clone()]), &[], None, true, "x"), &e).as_deref(), Some("now"), "{e}");
        }
    }

    #[test]
    fn edits_pin_unpin_and_move_by_neighbor() {
        let base = vec!["builtin:uptime".to_string(), "builtin:clip".to_string()];
        let pinned = edit(Some(&base), &[], true, &PadEdit::Pin { entry: "builtin:lurk".into(), before: Some("builtin:clip".into()) });
        assert_eq!(pinned, vec!["builtin:uptime", "builtin:lurk", "builtin:clip"]);
        assert_eq!(edit(Some(&pinned), &[], true, &PadEdit::Pin { entry: "builtin:lurk".into(), before: None }), pinned, "pinned twice is once");
        assert_eq!(edit(Some(&pinned), &[], true, &PadEdit::Unpin { entry: "builtin:lurk".into() }), base);
        let moved = edit(Some(&pinned), &[], true, &PadEdit::Move { entry: "builtin:clip".into(), before: Some("builtin:uptime".into()) });
        assert_eq!(moved, vec!["builtin:clip", "builtin:uptime", "builtin:lurk"]);
        assert_eq!(edit(Some(&pinned), &[], true, &PadEdit::Move { entry: "builtin:clip".into(), before: Some("builtin:clip".into()) }), pinned);
        // The first edit of a never-saved pad starts from the default, never from nothing.
        let first = edit(None, &[], true, &PadEdit::Unpin { entry: "builtin:lurk".into() });
        assert_eq!(first, vec!["builtin:uptime", "builtin:followage", "builtin:clip"]);
        assert_eq!(read_commands(Some(&serde_json::json!(["builtin:uptime", 7, null]))), Some(vec!["builtin:uptime".to_string()]));
    }

    /// A custom command as the case file writes it.
    #[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
    struct UserCase {
        trigger: String,
        expansion: String,
    }

    #[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
    struct ViewCase {
        name: String,
        saved: Option<Vec<String>>,
        user: Vec<UserCase>,
        role: Option<String>,
        view: PadView,
    }

    #[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
    struct EditCase {
        name: String,
        saved: Vec<String>,
        edit: PadEdit,
        after: Vec<String>,
    }

    #[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
    struct PadCases {
        views: Vec<ViewCase>,
        edits: Vec<EditCase>,
    }

    const EMPTY: &str = "Pin the commands you use most.";

    fn view_of(saved: Option<&[String]>, user: &[UserCase], role: Option<&str>) -> PadView {
        let user: Vec<UserCommand> = user.iter().map(|u| uc(&u.trigger, &u.expansion)).collect();
        pad(saved, &user, role, true, EMPTY)
    }

    fn pad_cases() -> PadCases {
        let list = |names: &[&str]| names.iter().map(|n| n.to_string()).collect::<Vec<String>>();
        let mine = |pairs: &[(&str, &str)]| {
            pairs.iter().map(|(t, e)| UserCase { trigger: t.to_string(), expansion: e.to_string() }).collect::<Vec<UserCase>>()
        };
        let mut views = Vec::new();
        let mut view = |name: &str, saved: Option<Vec<String>>, user: Vec<UserCase>, role: Option<&str>| {
            let view = view_of(saved.as_deref(), &user, role);
            views.push(ViewCase { name: name.to_string(), saved, user, role: role.map(str::to_string), view });
        };
        view("a_fresh_pad_with_no_commands_of_yours", None, vec![], None);
        view("a_fresh_pad_takes_your_own_commands", None, mine(&[("hype", "LET'S GO"), ("so", "/shoutout {1}")]), Some("viewer"));
        view(
            "every_way_a_chip_runs",
            Some(list(&["builtin:uptime", "builtin:clear", "builtin:timeout", "custom:cleanup"])),
            mine(&[("cleanup", "/clear")]),
            Some("broadcaster"),
        );
        view("locked_unknown_and_broken_entries_stay_saved", Some(list(&["builtin:clear", "builtin:nope", "weird", "builtin:uptime"])), vec![], Some("viewer"));
        view("shadowed_both_ways", Some(list(&["custom:clear", "builtin:shield", "custom:shield"])), mine(&[("clear", "/clearmessages"), ("shield", "hello")]), Some("moderator"));
        view("no_chip_is_left", Some(list(&["builtin:clear"])), vec![], None);
        view("an_emptied_pad", Some(vec![]), vec![], Some("moderator"));
        let base = list(&["builtin:uptime", "builtin:clip", "custom:hype"]);
        let mut edits = Vec::new();
        let mut change = |name: &str, change: PadEdit| {
            let after = edit(Some(&base), &[], true, &change);
            edits.push(EditCase { name: name.to_string(), saved: base.clone(), edit: change, after });
        };
        change("pin_at_the_end", PadEdit::Pin { entry: "builtin:lurk".into(), before: None });
        change("pin_before_a_neighbor", PadEdit::Pin { entry: "builtin:lurk".into(), before: Some("builtin:clip".into()) });
        change("pin_before_an_unknown_goes_last", PadEdit::Pin { entry: "builtin:lurk".into(), before: Some("builtin:gone".into()) });
        change("pinned_twice_is_once", PadEdit::Pin { entry: "builtin:clip".into(), before: None });
        change("a_broken_entry_is_not_pinned", PadEdit::Pin { entry: "weird".into(), before: None });
        change("unpin", PadEdit::Unpin { entry: "builtin:clip".into() });
        change("unpin_what_is_not_pinned", PadEdit::Unpin { entry: "builtin:lurk".into() });
        change("move_to_the_front", PadEdit::Move { entry: "custom:hype".into(), before: Some("builtin:uptime".into()) });
        change("move_to_the_end", PadEdit::Move { entry: "builtin:uptime".into(), before: None });
        change("move_before_itself_changes_nothing", PadEdit::Move { entry: "builtin:clip".into(), before: Some("builtin:clip".into()) });
        PadCases { views, edits }
    }

    #[test]
    fn the_pad_case_file_matches_the_rule() {
        let path = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("tests").join("fixtures").join("dock-pad-cases.json");
        let fresh = pad_cases();
        if std::env::var("UPDATE_GOLDEN").is_ok_and(|v| v == "1") {
            std::fs::write(&path, serde_json::to_string_pretty(&fresh).unwrap() + "\n").unwrap();
        }
        let stored: PadCases =
            serde_json::from_str(&std::fs::read_to_string(&path).expect("run once with UPDATE_GOLDEN=1")).expect("case file parses");
        assert_eq!(stored, fresh, "the pad moved: regenerate with UPDATE_GOLDEN=1 and review (the iPhone decodes this file)");
        // The cases hold what their names say, whatever the file says.
        let all: Vec<&str> = fresh.views[2].view.chips.iter().map(|c| c.run.as_str()).collect();
        assert_eq!(all, vec!["now", "hold", "type", "hold"]);
        assert!(fresh.views.iter().any(|v| v.view.empty_line.is_some()) && fresh.views.iter().any(|v| v.view.saved.iter().any(|s| s.lock.is_some())));
    }
}
