//! The chat slash command dispatcher: one place that reads a typed `/command`
//! line, runs it, and answers what the composer should do next. Desktop,
//! Android and the iPhone all call it through `run_slash_command`.
//!
//! # The answer ([`Outcome`])
//!
//! - `handled`: false means this is not a command StreamNook runs; the caller
//!   sends the text as typed (Twitch still runs `/me`).
//! - `send`: text the caller sends as an ordinary chat message in the room
//!   through its normal send path (custom command expansions, `/say`, `/shrug`,
//!   `/lurk`, `/squishy`, `/reply`, `/pin <message>`). `reply_to` names the
//!   parent message id for `/reply`; `pin_after_send` asks the send path to pin
//!   the message once Twitch has given it an id (`/pin <message>`).
//! - `clear_draft`: the composer empties its field.
//! - `toasts`: `{ text, kind }` with kind `success`, `error` or `info`.
//! - `notices`: lines printed in this room's chat that only the viewer sees.
//! - `ui`: one page action Rust cannot do itself. The caller applies `ui`
//!   before printing `notices` (so `/clearmessages` prints its line into the
//!   emptied chat); kinds that only start something need not be awaited.
//!
//! # `ui` kinds (tag `kind`, other fields beside it)
//!
//! - `open_user_card { user_id, login, display_name }`: `/user`, `/usercard`.
//! - `clear_local_chat`: `/clearmessages` empties this room's visible rows.
//! - `open_poll_composer { channel, composer }`: desktop and Android `/poll`,
//!   `/prediction`, once Rust says the account may run one here (`composer`
//!   is "poll" or "prediction").
//! - `create_clip`: `/clip [title]` clips the room it was typed in.
//! - `identify_song`: `/song` listens to the player's audio.
//! - `open_songs`: `/songs` opens Your songs, every song you identified.
//! - `reload_stream`: `/reload` restarts the playing stream and its chat.
//! - `reload_chat`: `/reconnect` empties and reconnects this room's chat.
//! - `refresh_emotes`: `/refresh` already refetched in Rust; the page drops its
//!   own copy of the room's emote set.
//! - `open_chat_window { window, channel, channel_id }`: desktop `/overlay`
//!   (`window` "overlay") and `/popup` (`window` "multichat").
//! - `open_channel_points { channel }`: desktop `/redeem`.
//! - `open_search`: desktop `/search`.
//! - `local_view { view, on }`: desktop `/localmod`, `/localsub`, `/localascii`
//!   and their `off` forms (`view` "mod", "sub" or "ascii").
//! - `dock_join { login, channel_id, display_name, avatar_url }` and
//!   `dock_part { login }`: desktop `/join`, `/part` (the chat dock).
//! - `speak { text }`: `/tts`.
//! - `window_effect { effect }`: `/barrelroll` and `/party`.
//! - `screenshot`: desktop `/screenshot` (needs the video element's rectangle).
//!
//! # Scripts and later work
//!
//! `/chain`, `/foreach`, `/runin` and `/timer` run their lines here. A line
//! inside a script sends through the chat send limiter as the signed-in account
//! (`chat_send_paced`), and its notices go straight into the room's chat as a
//! local NOTICE frame ([`post_room_notice`]), the same frame every window and
//! the iPhone already read. Work that ends after the call returns (a `/timer`,
//! a `/nuke` window closing, `/massunban` progress, a reminder, the end of a
//! `/spam` run on a phone) reports the same way.
//!
//! Every Twitch, GQL, file and settings call goes through [`Backend`], whose
//! real implementation (`commands::slash_backend`) calls the existing commands
//! by name with the arguments the page used to send, so the tests below watch
//! exactly what a command would do.

use std::collections::HashMap;
use std::future::Future;
use std::pin::Pin;
use std::sync::{Arc, Mutex, OnceLock};

use serde::Serialize;
use serde_json::{json, Value};
use sn_i18n::FluentValue;

use crate::services::chat_history::SweepEntry;
use crate::services::chat_send_limiter::Role;
use crate::services::command_catalog::{localized_category_label, Builtin, UserCommand, BUILTINS};
use crate::services::i18n::{t, t_args};
use crate::services::moderation::{self, ModAction};
use crate::services::nuke;
use crate::services::reminder_service::{self, RemindParse};

pub type BoxFut<'a, T> = Pin<Box<dyn Future<Output = T> + Send + 'a>>;

/// The msg-id of a NOTICE frame StreamNook writes into a room itself.
pub const LOCAL_NOTICE_ID: &str = "streamnook_notice";

// ─────────────────────────────── the answer ───────────────────────────────

#[derive(Serialize, Debug, Clone, Copy, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum ToastKind {
    Success,
    Error,
    Info,
}

#[derive(Serialize, Debug, Clone, PartialEq, Eq)]
pub struct Toast {
    pub text: String,
    pub kind: ToastKind,
}

/// A page action Rust cannot take. See the module header.
#[derive(Serialize, Debug, Clone, PartialEq, Eq)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum Ui {
    OpenUserCard {
        user_id: String,
        login: String,
        display_name: String,
        #[serde(skip_serializing_if = "Option::is_none")]
        color: Option<String>,
    },
    ClearLocalChat,
    OpenPollComposer { channel: String, composer: String },
    /// Clip the room the line was typed in (`channel` is its login, `kick:slug` for Kick),
    /// titled with the words after `/clip` (empty: the stream's title).
    CreateClip { channel: String, channel_id: String, title: String },
    IdentifySong,
    OpenSongs,
    ReloadStream,
    ReloadChat,
    RefreshEmotes,
    OpenChatWindow { window: String, channel: String, channel_id: Option<String> },
    OpenChannelPoints { channel: String },
    OpenSearch,
    LocalView { view: String, on: bool },
    DockJoin { login: String, channel_id: String, display_name: String, avatar_url: Option<String> },
    DockPart { login: String },
    Speak { text: String },
    WindowEffect { effect: String },
    Screenshot,
}

/// What the composer does after a typed line. See the module header.
#[derive(Serialize, Debug, Clone, Default, PartialEq, Eq)]
pub struct Outcome {
    pub handled: bool,
    pub send: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub reply_to: Option<String>,
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub pin_after_send: bool,
    pub clear_draft: bool,
    pub toasts: Vec<Toast>,
    pub notices: Vec<String>,
    pub ui: Option<Ui>,
}

impl Outcome {
    fn handled() -> Self {
        Outcome { handled: true, clear_draft: true, ..Default::default() }
    }
    fn not_handled() -> Self {
        Outcome::default()
    }
    fn toast(&mut self, text: impl Into<String>, kind: ToastKind) {
        self.toasts.push(Toast { text: text.into(), kind });
    }
    fn ok(&mut self, text: impl Into<String>) {
        self.toast(text, ToastKind::Success);
    }
    fn err(&mut self, text: impl Into<String>) {
        self.toast(text, ToastKind::Error);
    }
    fn info(&mut self, text: impl Into<String>) {
        self.toast(text, ToastKind::Info);
    }
    fn say(&mut self, line: impl Into<String>) {
        self.notices.push(line.into());
    }
    fn say_all(&mut self, lines: Vec<String>) {
        self.notices.extend(lines);
    }
}

/// Which app is asking.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Platform {
    Desktop,
    Android,
    Ios,
}

impl Platform {
    pub fn parse(s: &str) -> Platform {
        match s {
            "android" => Platform::Android,
            "ios" => Platform::Ios,
            _ => Platform::Desktop,
        }
    }
    pub fn phone(self) -> bool {
        self != Platform::Desktop
    }
}

/// The signed-in account.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Me {
    pub id: String,
    pub login: String,
    pub display_name: String,
}

/// Everything the dispatcher asks of the app. The real one is
/// `commands::slash_backend::TauriBackend`; tests use a fake.
pub trait Backend: Send + Sync + 'static {
    /// Run an app command by the name and camelCase arguments the page used.
    fn invoke<'a>(&'a self, cmd: &'a str, args: Value) -> BoxFut<'a, Result<Value, String>>;
    fn me(&self) -> Option<Me>;
    /// The account's standing in a room (from its own chat badges there).
    fn role(&self, channel: &str) -> Role;
    /// The settings as JSON (the same object the page held).
    fn settings(&self) -> Value;
    /// (login, display name, user id) of whoever whispered last.
    fn last_whisper(&self) -> Option<(String, String, String)>;
    /// The room's held messages sent at or after `since_ms`, oldest first.
    fn history(&self, channel: &str, since_ms: i64) -> Vec<SweepEntry>;
    /// The newest held message id `login` sent in the room.
    fn latest_message_id(&self, channel: &str, login: &str) -> Option<String>;
    /// Whether a chat window holds the room right now.
    fn is_open<'a>(&'a self, channel: &'a str) -> BoxFut<'a, bool>;
    /// Print a line in the room's chat that only the viewer sees.
    fn post_notice<'a>(&'a self, channel: &'a str, text: String) -> BoxFut<'a, ()>;
    fn now_ms(&self) -> i64;
    fn new_id(&self) -> String;
}

/// The room a line runs in.
#[derive(Clone)]
pub struct Ctx {
    pub b: Arc<dyn Backend>,
    /// Bare lowercase Twitch login, or a provider room key (`kick:slug`).
    pub channel: String,
    /// The room's Twitch user id ("" when not known).
    pub broadcaster_id: String,
    pub platform: Platform,
    pub account_id: Option<String>,
}

// ─────────────────────────── the command table ───────────────────────────

fn dev_build() -> bool {
    cfg!(debug_assertions)
}

/// The built-in a name runs (aliases included), as this build lists them.
pub fn find_builtin(name: &str) -> Option<&'static Builtin> {
    let n = resolve_alias(name);
    BUILTINS.iter().find(|b| b.name == n && (dev_build() || !b.dev_only()))
}

/// The command a typed name runs: itself, or what its alias points at.
pub fn resolve_alias(name: &str) -> String {
    let n = name.to_lowercase();
    BUILTINS
        .iter()
        .find(|b| b.aliases.iter().any(|a| a.eq_ignore_ascii_case(&n)))
        .map(|b| b.name.to_string())
        .unwrap_or(n)
}

/// The built-ins custom commands have always yielded to. Every other built-in
/// name and alias came later, after people had saved custom commands, so a
/// saved custom command of the same name keeps running in its place.
const BUILT_IN_FIRST: &[&str] = &[
    "mods", "vips", "color", "block", "unblock", "disconnect", "w", "gift", "vote", "ban", "timeout", "unban",
    "monitor", "unmonitor", "restrict", "unrestrict", "clear", "slow", "slowoff", "followers", "followersoff",
    "subscribers", "subscribersoff", "uniquechat", "uniquechatoff", "emoteonly", "emoteonlyoff", "announce",
    "shoutout", "poll", "deletepoll", "commercial", "goal", "prediction", "raid", "unraid", "marker",
    "clearmessages", "openurl", "popout", "popup", "r", "clip", "chatters", "ignore", "settitle", "setgame",
    "overlay", "uptime", "song", "remind", "usercard", "user", "banid", "nuke", "undo", "endpoll", "cancelpoll",
    "lockprediction", "cancelprediction", "completeprediction", "pin", "unpin", "blockterm", "unblockterm",
    "refresh", "reload", "me", "help",
];

/// Whether a saved custom command named `typed` runs instead of the built-in.
pub fn custom_command_wins(typed: &str) -> bool {
    !BUILT_IN_FIRST.contains(&typed.to_lowercase().as_str())
}

fn user_commands(settings: &Value) -> Vec<UserCommand> {
    crate::services::command_catalog::user_commands(settings.get("chat_commands"))
}

/// An enabled custom command by trigger. `require_slash` picks slash commands
/// (true) or plain-text triggers (false).
pub fn find_user_command(trigger: &str, commands: &[UserCommand], require_slash: bool) -> Option<UserCommand> {
    let t = trigger.to_lowercase();
    commands
        .iter()
        .find(|c| c.enabled && c.trigger.to_lowercase() == t && (c.require_slash != Some(false)) == require_slash)
        .cloned()
}

/// A plain-text trigger at the start of `message` (or, when the command allows
/// it, at the end), with the other words as its arguments.
pub fn match_plain_text_command(message: &str, commands: &[UserCommand]) -> Option<(UserCommand, Vec<String>)> {
    let trimmed = message.trim();
    if trimmed.is_empty() {
        return None;
    }
    let lowered = trimmed.to_lowercase();
    let words: Vec<&str> = trimmed.split_whitespace().collect();
    let first = words.first().map(|w| w.to_lowercase()).unwrap_or_default();
    let last = words.last().map(|w| w.to_lowercase()).unwrap_or_default();
    for c in commands {
        if !c.enabled || c.require_slash != Some(false) {
            continue;
        }
        let t = c.trigger.to_lowercase();
        if t.is_empty() {
            continue;
        }
        if first == t {
            return Some((c.clone(), words[1..].iter().map(|s| s.to_string()).collect()));
        }
        if c.also_match_suffix == Some(true) && last == t && lowered != t {
            return Some((c.clone(), words[..words.len() - 1].iter().map(|s| s.to_string()).collect()));
        }
    }
    None
}

/// The lines `/help [command]` prints. A phone lists only what works there.
pub fn help_lines(arg: Option<&str>, phone: bool) -> Vec<String> {
    let name = arg.unwrap_or("").trim().trim_start_matches('/').to_lowercase();
    if name.is_empty() {
        let mut by_category: Vec<(&str, Vec<String>)> = Vec::new();
        for c in BUILTINS.iter().filter(|b| dev_build() || !b.dev_only()) {
            if phone && c.desktop_only() {
                continue;
            }
            match by_category.iter_mut().find(|(cat, _)| *cat == c.category) {
                Some((_, list)) => list.push(format!("/{}", c.name)),
                None => by_category.push((c.category, vec![format!("/{}", c.name)])),
            }
        }
        let mut lines = vec![t(if phone {
            "rs-slash-dispatch-help-header-phone"
        } else {
            "rs-slash-dispatch-help-header-desktop"
        })];
        lines.extend(by_category.into_iter().map(|(cat, names)| format!("{}: {}", localized_category_label(cat), names.join(" "))));
        return lines;
    }
    let Some(def) = find_builtin(&name) else {
        return vec![t_args("rs-slash-dispatch-help-unknown", &[("name", FluentValue::from(name.as_str()))])];
    };
    if phone && def.desktop_only() {
        return vec![t_args("rs-slash-dispatch-help-desktop-only", &[("name", FluentValue::from(def.name))])];
    }
    let mut lines = vec![format!("{}: {}", def.usage, def.localized_description())];
    let details = def.localized_details();
    if !details.is_empty() {
        lines.push(details);
    }
    if !def.aliases.is_empty() {
        lines.push(t_args(
            "rs-slash-dispatch-help-aliases",
            &[("aliases", FluentValue::from(def.aliases.iter().map(|a| format!("/{a}")).collect::<Vec<_>>().join(", ")))],
        ));
    }
    if !def.examples.is_empty() {
        lines.push(t_args(
            "rs-slash-dispatch-help-examples",
            &[("examples", FluentValue::from(def.examples.join("  ")))],
        ));
    }
    lines
}

// ─────────────────────────────── parsing ───────────────────────────────

/// A login from what was typed: `@Name`, `#name` or `name`, lowercased.
pub fn clean_login(raw: &str) -> String {
    raw.trim().trim_start_matches(['@', '#']).to_lowercase()
}

/// The typed name with its first `@` removed, case kept (what the older
/// moderation commands always did).
fn strip_first_at(raw: &str) -> String {
    raw.replacen('@', "", 1)
}

/// The leading integer of `raw`, the way JavaScript's `parseInt` reads it.
pub fn js_parse_int(raw: &str) -> Option<i64> {
    let s = raw.trim_start();
    let (neg, digits) = match s.strip_prefix('-') {
        Some(rest) => (true, rest),
        None => (false, s.strip_prefix('+').unwrap_or(s)),
    };
    let end = digits.find(|c: char| !c.is_ascii_digit()).unwrap_or(digits.len());
    if end == 0 {
        return None;
    }
    let n: i64 = digits[..end].parse().unwrap_or(i64::MAX);
    Some(if neg { -n } else { n })
}

/// "30s", "5m", "1h30m", "2d", "1w", or a bare number of seconds, as
/// milliseconds. Units go in that order, each at most once.
/// Why a script line refuses before it runs: its usage, or a reason.
#[derive(Debug, Clone, PartialEq)]
pub enum ScriptRefusal {
    Usage(&'static str),
    Err(String),
}

/// The lines a script command runs, split exactly as the dispatcher splits them (`/chain`,
/// `/foreach`, `/timer`, `/runin`), or why it refuses; `None` for any other command. The
/// dispatcher's own arms use it, so the dock's pad can never read a chain differently from how it
/// runs (a hold chip is never a tap chip by a parsing drift).
pub fn script_steps(command: &str, rest: &str) -> Option<Result<Vec<String>, ScriptRefusal>> {
    let rest = rest.trim();
    let (first, after) = rest.split_once(char::is_whitespace).map(|(a, b)| (a, b.trim())).unwrap_or((rest, ""));
    Some(match command {
        "chain" => {
            let steps: Vec<String> = rest.split('|').map(str::trim).filter(|s| !s.is_empty()).map(str::to_string).collect();
            if steps.len() < 2 {
                Err(ScriptRefusal::Usage("/chain <command> | <command>"))
            } else if steps.len() > MAX_CHAIN {
                Err(ScriptRefusal::Err(t_args(
                    "rs-slash-dispatch-chain-max-steps",
                    &[("count", FluentValue::from(MAX_CHAIN as i64))],
                )))
            } else {
                Ok(steps)
            }
        }
        "foreach" => {
            let items: Vec<&str> = first.split(',').map(str::trim).filter(|s| !s.is_empty()).collect();
            if items.is_empty() || after.is_empty() {
                Err(ScriptRefusal::Usage("/foreach <a,b,c> <command with $>"))
            } else if !after.contains('$') {
                Err(ScriptRefusal::Err(t("rs-slash-dispatch-foreach-missing-placeholder")))
            } else if items.len() > MAX_FOREACH {
                Err(ScriptRefusal::Err(t_args(
                    "rs-slash-dispatch-foreach-max-items",
                    &[("count", FluentValue::from(MAX_FOREACH as i64))],
                )))
            } else {
                Ok(items.iter().map(|i| after.replace('$', i)).collect())
            }
        }
        "timer" => {
            if first.eq_ignore_ascii_case("stop") {
                Ok(Vec::new())
            } else if parse_delay(first).is_none() || after.is_empty() {
                Err(ScriptRefusal::Usage("/timer <delay> <command or message>"))
            } else {
                Ok(vec![after.to_string()])
            }
        }
        "runin" => {
            if first.is_empty() || after.is_empty() {
                Err(ScriptRefusal::Usage("/runin <channel> <command or message>"))
            } else {
                Ok(vec![after.to_string()])
            }
        }
        _ => return None,
    })
}

pub fn parse_delay(raw: &str) -> Option<u64> {
    let s = raw.trim().to_lowercase();
    if s.is_empty() {
        return None;
    }
    if s.chars().all(|c| c.is_ascii_digit()) {
        return Some(s.parse::<u64>().unwrap_or(u64::MAX / 1000).saturating_mul(1000));
    }
    let mut rest = s.as_str();
    let mut total: u64 = 0;
    let mut any = false;
    for (unit, ms) in [('w', 604_800_000u64), ('d', 86_400_000), ('h', 3_600_000), ('m', 60_000), ('s', 1000)] {
        let end = rest.find(|c: char| !c.is_ascii_digit()).unwrap_or(rest.len());
        if end > 0 && rest[end..].starts_with(unit) {
            let n: u64 = rest[..end].parse().unwrap_or(u64::MAX);
            total = total.saturating_add(n.saturating_mul(ms));
            rest = &rest[end + 1..];
            any = true;
        }
    }
    (any && rest.is_empty()).then_some(total)
}

/// `/followers [duration]` in minutes: "10m", "2h", "1d", "1w", "1mo", or a
/// bare number of minutes. None where a unit came with no number.
pub fn followers_minutes(raw: &str) -> Option<i64> {
    let n = js_parse_int(raw);
    if raw.ends_with("mo") {
        n.map(|n| n * 60 * 24 * 30)
    } else if raw.ends_with('m') {
        n
    } else if raw.ends_with('h') {
        n.map(|n| n * 60)
    } else if raw.ends_with('d') {
        n.map(|n| n * 60 * 24)
    } else if raw.ends_with('w') {
        n.map(|n| n * 60 * 24 * 7)
    } else {
        Some(n.unwrap_or(0))
    }
}

/// `/slow [seconds]`: 30 with no argument or an unreadable one.
pub fn slow_seconds(first_arg: Option<&str>) -> i64 {
    match first_arg {
        None => 30,
        Some(arg) => js_parse_int(arg).unwrap_or(30),
    }
}

/// `/followers [duration]` in minutes: no argument is 0 (anyone who follows);
/// None where a unit came with no number (`/followers m`), which the manual
/// command sends as a null duration and an automation refuses.
pub fn followers_setting(first_arg: &str) -> Option<i64> {
    followers_minutes(if first_arg.is_empty() { "0" } else { first_arg })
}

/// `/marker [description]`: None for none, as the manual command sends it.
pub fn marker_description(text: &str) -> Option<String> {
    (!text.is_empty()).then(|| text.to_string())
}

/// `/settitle` and `/setgame`: the text after the command, trimmed. Empty is
/// the usage line.
pub fn title_or_query(text: &str) -> String {
    text.trim().to_string()
}

/// A `/setting set` value: JSON when it reads as JSON, text otherwise.
pub fn parse_setting_value(raw: &str) -> Value {
    let t = raw.trim();
    serde_json::from_str(t).unwrap_or_else(|_| Value::String(t.to_string()))
}

/// Whether a `/setting set chat_design <object>` value names either badge list.
fn names_a_badge_list(value: &Value) -> bool {
    value.as_object().is_some_and(|o| o.contains_key("badge_order") || o.contains_key("hidden_badge_providers"))
}

#[derive(Clone, Copy, PartialEq, Eq)]
enum ValueKind {
    Empty,
    List,
    Number,
    String,
    Boolean,
    Object,
}

fn kind_of(v: Option<&Value>) -> ValueKind {
    match v {
        None | Some(Value::Null) => ValueKind::Empty,
        Some(Value::Array(_)) => ValueKind::List,
        Some(Value::Number(_)) => ValueKind::Number,
        Some(Value::String(_)) => ValueKind::String,
        Some(Value::Bool(_)) => ValueKind::Boolean,
        Some(Value::Object(_)) => ValueKind::Object,
    }
}

fn kind_label(kind: ValueKind) -> String {
    t(match kind {
        ValueKind::Empty => "rs-slash-dispatch-type-empty",
        ValueKind::List => "rs-slash-dispatch-type-list",
        ValueKind::Number => "rs-slash-dispatch-type-number",
        ValueKind::String => "rs-slash-dispatch-type-string",
        ValueKind::Boolean => "rs-slash-dispatch-type-boolean",
        ValueKind::Object => "rs-slash-dispatch-type-object",
    })
}

fn get_path<'a>(root: &'a Value, keys: &[&str]) -> Option<&'a Value> {
    let mut cur = root;
    for k in keys {
        cur = cur.as_object()?.get(*k)?;
    }
    Some(cur)
}

fn with_path(root: &Value, keys: &[&str], value: Value) -> Value {
    let mut out = root.clone();
    let mut cur = &mut out;
    for k in &keys[..keys.len() - 1] {
        if !cur.is_object() {
            *cur = json!({});
        }
        let obj = cur.as_object_mut().expect("an object");
        let next = obj.entry(k.to_string()).or_insert_with(|| json!({}));
        if !next.is_object() {
            *next = json!({});
        }
        cur = next;
    }
    if !cur.is_object() {
        *cur = json!({});
    }
    cur.as_object_mut().expect("an object").insert(keys[keys.len() - 1].to_string(), value);
    out
}

/// JSON the way the page printed it: whole numbers without a fraction.
pub fn js_stringify(v: &Value) -> String {
    fn norm(v: &Value) -> Value {
        match v {
            Value::Number(n) => match n.as_f64() {
                Some(f) if n.is_f64() && f.fract() == 0.0 && f.abs() < 9.0e15 => json!(f as i64),
                _ => v.clone(),
            },
            Value::Array(a) => Value::Array(a.iter().map(norm).collect()),
            Value::Object(o) => Value::Object(o.iter().map(|(k, v)| (k.clone(), norm(v))).collect()),
            _ => v.clone(),
        }
    }
    norm(v).to_string()
}

/// How many chatters either Helix chatters answer names.
pub fn count_chatters(res: &Value) -> Option<i64> {
    if let Some(total) = res.get("total").and_then(Value::as_i64) {
        return Some(total);
    }
    if let Some(data) = res.get("data").and_then(Value::as_array) {
        return Some(data.len() as i64);
    }
    if let Some(groups) = res.as_array() {
        let mut n = 0;
        for g in groups {
            if let Some(obj) = g.as_object() {
                n += obj.values().filter_map(Value::as_array).map(|a| a.len() as i64).sum::<i64>();
            }
        }
        return Some(n);
    }
    None
}

/// What `/pin` should do.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum PinTarget {
    Message { message_id: String, duration_seconds: Option<u64> },
    Send { text: String },
}

fn pin_duration(token: Option<&str>) -> Option<u64> {
    let token = token?;
    let (digits, unit) = match token.chars().last()? {
        c @ ('s' | 'm' | 'h') => (&token[..token.len() - 1], Some(c)),
        _ => (token, None),
    };
    if digits.is_empty() || !digits.chars().all(|c| c.is_ascii_digit()) {
        return None;
    }
    let n: u64 = digits.parse().ok()?;
    if n == 0 {
        return None;
    }
    Some(n * match unit {
        Some('m') => 60,
        Some('h') => 3600,
        _ => 1,
    })
}

fn looks_like_message_id(token: &str) -> bool {
    let parts: Vec<&str> = token.split('-').collect();
    parts.len() == 5
        && [8, 4, 4, 4, 12].iter().zip(&parts).all(|(n, p)| p.len() == *n && p.chars().all(|c| c.is_ascii_hexdigit()))
}

/// `/pin <id> [duration]`, `/pin @user [duration]` (their latest message), or
/// `/pin <text>` (send it and pin it). A name means "their latest message"
/// only when nothing but a duration follows it.
pub fn resolve_pin_args(args: &[&str], latest_from: impl Fn(&str) -> Option<String>) -> Result<PinTarget, String> {
    let tokens: Vec<&str> = args.iter().copied().filter(|t| !t.is_empty()).collect();
    let Some((&first, rest)) = tokens.split_first() else {
        return Err(t("rs-slash-dispatch-pin-usage"));
    };
    if looks_like_message_id(first) {
        return Ok(PinTarget::Message { message_id: first.to_string(), duration_seconds: pin_duration(rest.first().copied()) });
    }
    let name_only = rest.is_empty() || (rest.len() == 1 && pin_duration(Some(rest[0])).is_some());
    if name_only {
        let name = first.strip_prefix('@').unwrap_or(first);
        let found = if name.is_empty() { None } else { latest_from(name) };
        if let Some(id) = found {
            return Ok(PinTarget::Message { message_id: id, duration_seconds: pin_duration(rest.first().copied()) });
        }
        if first.starts_with('@') {
            return Err(t_args(
                "rs-slash-dispatch-no-recent-message",
                &[("user", FluentValue::from(if name.is_empty() { first } else { name }))],
            ));
        }
    }
    Ok(PinTarget::Send { text: tokens.join(" ") })
}

// ─────────────────────────── custom command templates ───────────────────────────

/// What a custom command's placeholders read.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct TemplateContext {
    pub user_name: String,
    pub user_id: String,
    pub channel_name: String,
    pub channel_id: String,
    pub stream_title: String,
    pub stream_game: String,
    pub stream_uptime: String,
    pub args: Vec<String>,
}

/// An expanded template and the 1-based argument positions it needed but did
/// not get.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Expansion {
    pub text: String,
    pub missing_args: Vec<u64>,
}

fn dotted(key: &str, ctx: &TemplateContext) -> Option<String> {
    Some(match key.to_lowercase().as_str() {
        "user" | "user.name" => ctx.user_name.clone(),
        "user.id" => ctx.user_id.clone(),
        "channel" | "channel.name" => ctx.channel_name.clone(),
        "channel.id" => ctx.channel_id.clone(),
        "stream.title" => ctx.stream_title.clone(),
        "stream.game" => ctx.stream_game.clone(),
        "stream.uptime" => ctx.stream_uptime.clone(),
        _ => return None,
    })
}

/// Expand a custom command template in one pass, so an inserted value is never
/// read as a placeholder:
///
/// - `{N}` the Nth argument, `{N+}` the Nth onwards, `{*}` all of them
/// - `{{` and `}}` literal braces
/// - `{user}` / `{user.name}`, `{user.id}`, `{channel}` / `{channel.name}`,
///   `{channel.id}`, `{stream.title}`, `{stream.game}`, `{stream.uptime}`
///
/// An unknown `{name}` stays as typed. Runs of spaces left by empty values
/// collapse to one and the ends are trimmed.
pub fn expand_user_command(template: &str, ctx: &TemplateContext) -> Expansion {
    expand_with(template, &ctx.args, |name| dotted(name, ctx))
}

/// The custom-command grammar over any set of names: `{N}`, `{N+}` and
/// `{*}` read `args`, `{{` and `}}` are literal braces, and `{name}` reads
/// `lookup(name)` (the name as typed); a name `lookup` does not know stays
/// as typed. One pass, so an inserted value is never read as a placeholder.
/// Runs of spaces left by empty values collapse to one and the ends are
/// trimmed. Automations expand their variables through this.
pub fn expand_with(template: &str, args: &[String], lookup: impl Fn(&str) -> Option<String>) -> Expansion {
    let mut out = String::with_capacity(template.len());
    let mut missing: Vec<u64> = Vec::new();
    let b = template.as_bytes();
    let mut i = 0;
    while i < template.len() {
        let rest = &template[i..];
        if rest.starts_with("{{") {
            out.push('{');
            i += 2;
            continue;
        }
        if rest.starts_with("}}") {
            out.push('}');
            i += 2;
            continue;
        }
        if b[i] == b'{' {
            let inner_end = rest[1..].find('}').map(|e| e + 1);
            if let Some(close) = inner_end {
                let inner = &rest[1..close];
                let digits_end = inner.find(|c: char| !c.is_ascii_digit()).unwrap_or(inner.len());
                // {N+}
                if digits_end > 0 && &inner[digits_end..] == "+" {
                    let start: u64 = inner[..digits_end].parse().unwrap_or(u64::MAX);
                    if start < 1 || start > args.len() as u64 {
                        missing.push(start);
                    } else {
                        out.push_str(&args[(start - 1) as usize..].join(" "));
                    }
                    i += close + 1;
                    continue;
                }
                // {N}
                if digits_end > 0 && digits_end == inner.len() {
                    let n: u64 = inner.parse().unwrap_or(u64::MAX);
                    match n.checked_sub(1).and_then(|k| args.get(k as usize)).filter(|v| !v.is_empty()) {
                        Some(v) => out.push_str(v),
                        None => missing.push(n),
                    }
                    i += close + 1;
                    continue;
                }
                if inner == "*" {
                    out.push_str(&args.join(" "));
                    i += close + 1;
                    continue;
                }
                let is_name = inner.chars().next().is_some_and(|c| c.is_ascii_alphabetic())
                    && inner.chars().all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '.');
                if is_name {
                    match lookup(inner) {
                        Some(v) => out.push_str(&v),
                        None => out.push_str(&rest[..=close]),
                    }
                    i += close + 1;
                    continue;
                }
            }
        }
        let ch = rest.chars().next().expect("not empty");
        out.push(ch);
        i += ch.len_utf8();
    }
    // Runs of spaces or tabs left by empty values become one space.
    let mut collapsed = String::with_capacity(out.len());
    let mut run = String::new();
    for c in out.chars() {
        if c == ' ' || c == '\t' {
            run.push(c);
        } else {
            if run.chars().count() >= 2 {
                collapsed.push(' ');
            } else {
                collapsed.push_str(&run);
            }
            run.clear();
            collapsed.push(c);
        }
    }
    if run.chars().count() >= 2 {
        collapsed.push(' ');
    } else {
        collapsed.push_str(&run);
    }
    missing.sort_by_key(|n| n.to_string());
    missing.dedup();
    Expansion { text: collapsed.trim().to_string(), missing_args: missing }
}

/// A stream's age as "2h 14m" or "14m"; "" with no start time.
pub fn format_uptime(started_at: Option<&str>, now_ms: i64) -> String {
    let Some(start) = started_at.and_then(|s| chrono::DateTime::parse_from_rfc3339(s).ok()) else {
        return String::new();
    };
    let elapsed = now_ms - start.timestamp_millis();
    if elapsed <= 0 {
        return "0m".to_string();
    }
    let minutes = elapsed / 60_000;
    let (h, m) = (minutes / 60, minutes % 60);
    if h > 0 {
        format!("{h}h {m}m")
    } else {
        format!("{m}m")
    }
}

/// The room's live stream (Helix `streams` row), or None when offline.
async fn room_stream(b: &dyn Backend, channel: &str) -> Option<Value> {
    if channel.is_empty() || channel.contains(':') {
        return None;
    }
    b.invoke("get_stream", json!({ "login": channel })).await.ok().filter(|v| !v.is_null())
}

/// The room's live stream for /uptime: `None` when Twitch answered that it is
/// not live, the failure when the check itself failed.
async fn uptime_stream(b: &dyn Backend, channel: &str) -> Result<Option<Value>, String> {
    if channel.is_empty() || channel.contains(':') {
        return Ok(None);
    }
    let stream = b.invoke("get_stream", json!({ "login": channel })).await?;
    Ok(Some(stream).filter(|s| s["started_at"].as_str().is_some_and(|t| !t.is_empty())))
}

/// The placeholders for a template run in `channel` (the room it was typed
/// in, never the stream playing elsewhere). The room is looked up only when
/// the template names it.
pub async fn template_context(b: &dyn Backend, channel: &str, channel_id: &str, args: Vec<String>, template: &str) -> TemplateContext {
    let me = b.me();
    let mut ctx = TemplateContext {
        user_name: me.as_ref().map(|m| if m.display_name.is_empty() { m.login.clone() } else { m.display_name.clone() }).unwrap_or_default(),
        user_id: me.map(|m| m.id).unwrap_or_default(),
        channel_name: channel.to_string(),
        channel_id: channel_id.to_string(),
        args,
        ..Default::default()
    };
    let lower = template.to_lowercase();
    if !lower.contains("{channel") && !lower.contains("{stream") {
        return ctx;
    }
    match room_stream(b, channel).await {
        Some(s) => {
            let name = s["user_name"].as_str().or_else(|| s["user_login"].as_str()).filter(|n| !n.is_empty());
            if let Some(name) = name {
                ctx.channel_name = name.to_string();
            }
            if ctx.channel_id.is_empty() {
                ctx.channel_id = s["user_id"].as_str().unwrap_or_default().to_string();
            }
            ctx.stream_title = s["title"].as_str().unwrap_or_default().to_string();
            ctx.stream_game = s["game_name"].as_str().unwrap_or_default().to_string();
            ctx.stream_uptime = format_uptime(s["started_at"].as_str(), b.now_ms());
        }
        None => {
            if let Some(user) = lookup(b, channel).await {
                ctx.channel_name = user.display_name.clone();
                if ctx.channel_id.is_empty() {
                    ctx.channel_id = user.id;
                }
            }
        }
    }
    ctx
}

/// A reminder's template expanded for the room it posts to.
pub async fn expand_for_room(template: &str, channel: &str, channel_id: &str) -> String {
    match crate::commands::slash_backend::global() {
        Some(b) => {
            let ctx = template_context(&*b, channel, channel_id, Vec::new(), template).await;
            expand_user_command(template, &ctx).text
        }
        None => expand_user_command(template, &TemplateContext { channel_name: channel.to_string(), ..Default::default() }).text,
    }
}

/// A local line in `channel`'s chat: a NOTICE frame with [`LOCAL_NOTICE_ID`],
/// which desktop, Android and the iPhone show as a system row in that room.
pub async fn post_room_notice(channel: &str, text: &str) {
    let key = if channel.contains(':') { channel.to_string() } else { channel.trim_start_matches('#').to_lowercase() };
    if key.is_empty() || text.is_empty() {
        return;
    }
    crate::services::irc_service::post_channel_frame(&key, notice_frame(&key, text)).await;
}

/// The frame [`post_room_notice`] sends.
pub fn notice_frame(channel: &str, text: &str) -> String {
    json!({ "type": "NOTICE", "channel": channel, "msg_id": LOCAL_NOTICE_ID, "message": text }).to_string()
}

// ─────────────────────────────── lookups ───────────────────────────────

#[derive(Clone, Debug, PartialEq, Eq)]
struct User {
    id: String,
    login: String,
    display_name: String,
    avatar: Option<String>,
}

/// Someone's account, `None` when Twitch has no such account, or why the lookup
/// failed (signed out, offline, a Helix refusal): never taken for "not found".
async fn find_user(b: &dyn Backend, login: &str) -> Result<Option<User>, String> {
    let v = match b.invoke("get_user_by_login", json!({ "login": login })).await {
        Ok(v) => v,
        Err(e) if e.contains("not found") => return Ok(None),
        Err(e) => return Err(e),
    };
    let Some(id) = v["id"].as_str().map(str::to_string) else { return Ok(None) };
    Ok(Some(User {
        id,
        login: v["login"].as_str().unwrap_or(login).to_string(),
        display_name: v["display_name"].as_str().unwrap_or(login).to_string(),
        avatar: v["profile_image_url"].as_str().map(str::to_string),
    }))
}

/// The account, or the line that says why there is none: `missing` when Twitch
/// has no such account, the failure when the lookup itself failed.
async fn user_or_why(b: &dyn Backend, who: &str, missing: String) -> Result<User, String> {
    match find_user(b, who).await {
        Ok(Some(user)) => Ok(user),
        Ok(None) => Err(missing),
        Err(e) => Err(t_args(
            "rs-slash-dispatch-lookup-failed",
            &[("user", FluentValue::from(who)), ("error", FluentValue::from(e.as_str()))],
        )),
    }
}

/// Someone's account when the lookup worked and found one.
async fn lookup(b: &dyn Backend, login: &str) -> Option<User> {
    find_user(b, login).await.ok().flatten()
}

fn is_broadcaster_of(ctx: &Ctx) -> bool {
    ctx.b.me().is_some_and(|m| !m.login.is_empty() && m.login.to_lowercase() == ctx.channel.to_lowercase())
}

fn is_moderator_of(ctx: &Ctx) -> bool {
    matches!(ctx.b.role(&ctx.channel), Role::Moderator | Role::Broadcaster)
}

// ─────────────────────────── confirmations and timers ───────────────────────────

const CONFIRM_WINDOW_MS: i64 = 20_000;
const MAX_SCRIPT_DEPTH: u32 = 3;
const MAX_FOREACH: usize = 20;
const MAX_CHAIN: usize = 10;
const MAX_TIMERS: usize = 20;
const MAX_TIMER_MS: u64 = 24 * 3600 * 1000;

static CONFIRMS: OnceLock<Mutex<HashMap<String, i64>>> = OnceLock::new();
static TIMERS: OnceLock<Mutex<HashMap<String, HashMap<u64, tauri::async_runtime::JoinHandle<()>>>>> = OnceLock::new();
static NEXT_TIMER: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(1);

fn confirms() -> std::sync::MutexGuard<'static, HashMap<String, i64>> {
    CONFIRMS.get_or_init(|| Mutex::new(HashMap::new())).lock().unwrap_or_else(|e| e.into_inner())
}

fn timers() -> std::sync::MutexGuard<'static, HashMap<String, HashMap<u64, tauri::async_runtime::JoinHandle<()>>>> {
    TIMERS.get_or_init(|| Mutex::new(HashMap::new())).lock().unwrap_or_else(|e| e.into_inner())
}

/// Ask for the same command twice within 20 seconds before something hard to
/// undo. True means "not confirmed yet" (the prompt was printed). Only a line
/// typed in the chat box counts: from a script the command is refused, so a
/// script can never confirm itself.
fn needs_confirmation(ctx: &Ctx, o: &mut Outcome, key: &str, prompt: &str, depth: u32, name: &str) -> bool {
    if depth > 0 {
        o.say(if name.is_empty() {
            t("rs-slash-dispatch-confirm-no-script-generic")
        } else {
            t_args("rs-slash-dispatch-confirm-no-script", &[("name", FluentValue::from(name))])
        });
        return true;
    }
    let now = ctx.b.now_ms();
    let full = format!("{}|{key}", ctx.channel);
    let mut map = confirms();
    if let Some(at) = map.get(&full).copied() {
        if now - at < CONFIRM_WINDOW_MS {
            map.remove(&full);
            return false;
        }
    }
    map.insert(full, now);
    o.say(t_args("rs-slash-dispatch-confirm-prompt", &[("prompt", FluentValue::from(prompt))]));
    true
}

// ─────────────────────────────── sending ───────────────────────────────

/// What a script line leaves for the line that ran it.
#[derive(Default)]
struct ScriptOut {
    toasts: Vec<Toast>,
    ui: Option<Ui>,
}

/// Where a line about a send to `channel` is seen: in that chat when a window
/// holds it, else as a toast.
async fn send_notice(ctx: &Ctx, channel: &str, text: String, out: &mut ScriptOut) {
    if ctx.b.is_open(channel).await {
        ctx.b.post_notice(channel, text).await;
    } else {
        out.toasts.push(Toast { text, kind: ToastKind::Error });
    }
}

/// Send a scripted line to `ctx`'s room: it waits for a slot from the chat
/// send limiter, then goes out as the signed-in account (needs no open chat).
async fn send_paced(ctx: &Ctx, text: &str, reply_to: Option<&str>, pin: bool, out: &mut ScriptOut) -> bool {
    let key = if ctx.channel.contains(':') { ctx.channel.clone() } else { ctx.channel.to_lowercase() };
    if ctx.b.me().is_none() {
        out.toasts.push(Toast { text: t("rs-slash-dispatch-sign-in-to-send"), kind: ToastKind::Error });
        return false;
    }
    let mut args = json!({
        "channel": key,
        "channelId": if ctx.broadcaster_id.is_empty() { Value::Null } else { json!(ctx.broadcaster_id) },
        "text": text,
    });
    if let Some(r) = reply_to {
        args["replyTo"] = json!(r);
    }
    if pin {
        args["pinAfterSend"] = json!(true);
    }
    match ctx.b.invoke("chat_send_paced", args).await {
        Ok(v) => {
            let sent = v["is_sent"].as_bool().unwrap_or(false);
            if !sent {
                let reason = v["drop_reason"].as_str().map(str::to_string).unwrap_or_else(|| t("rs-slash-dispatch-twitch-dropped"));
                send_notice(
                    ctx,
                    &key,
                    t_args(
                        "rs-slash-dispatch-not-sent",
                        &[("channel", FluentValue::from(key.as_str())), ("reason", FluentValue::from(reason.as_str()))],
                    ),
                    out,
                )
                .await;
            }
            sent
        }
        Err(refusal) => {
            let notice = if key.is_empty() {
                t_args("rs-slash-dispatch-not-sent-chat", &[("reason", FluentValue::from(refusal.as_str()))])
            } else {
                t_args(
                    "rs-slash-dispatch-not-sent",
                    &[("channel", FluentValue::from(key.as_str())), ("reason", FluentValue::from(refusal.as_str()))],
                )
            };
            send_notice(ctx, &key, notice, out).await;
            false
        }
    }
}

/// One line of a script (`/chain`, `/foreach`, `/timer`, `/runin`) in `ctx`'s
/// room. Text and commands that go to chat as text (`/me`, or one nothing
/// here knows) are sent paced; a command's notices go into the room at once.
fn run_script_line(ctx: Ctx, line: String, depth: u32) -> BoxFut<'static, ScriptOut> {
    Box::pin(async move {
        let mut out = ScriptOut::default();
        if !line.starts_with('/') {
            send_paced(&ctx, &line, None, false, &mut out).await;
            return out;
        }
        let o = dispatch(ctx.clone(), line.clone(), depth).await;
        if !o.handled {
            if let Some((provider, _)) = ctx.channel.split_once(':') {
                // Another platform would post the command as literal text.
                let cmd = line[1..].split_whitespace().next().unwrap_or("").to_lowercase();
                ctx.b
                    .post_notice(
                        &ctx.channel,
                        t_args(
                            "rs-slash-dispatch-unavailable-on-platform",
                            &[("cmd", FluentValue::from(cmd.as_str())), ("platform", FluentValue::from(provider_label(provider)))],
                        ),
                    )
                    .await;
                return out;
            }
            send_paced(&ctx, &line, None, false, &mut out).await;
            return out;
        }
        for n in o.notices {
            ctx.b.post_notice(&ctx.channel, n).await;
        }
        out.toasts.extend(o.toasts);
        out.ui = o.ui;
        if let Some(text) = o.send {
            send_paced(&ctx, &text, o.reply_to.as_deref(), o.pin_after_send, &mut out).await;
        }
        out
    })
}

/// A platform's name as chat shows it.
fn provider_label(provider: &str) -> String {
    match provider {
        "kick" => "Kick".to_string(),
        "youtube" => "YouTube".to_string(),
        "tiktok" => "TikTok".to_string(),
        "twitch" => "Twitch".to_string(),
        other => {
            let mut c = other.chars();
            c.next().map(|f| f.to_uppercase().chain(c).collect()).unwrap_or_default()
        }
    }
}

fn merge(o: &mut Outcome, s: ScriptOut) {
    o.toasts.extend(s.toasts);
    if s.ui.is_some() {
        o.ui = s.ui;
    }
}

// ─────────────────────────────── dispatch ───────────────────────────────

/// Run one typed line in `ctx`'s room. `depth` counts how deep inside
/// `/chain`, `/foreach`, `/timer` or `/runin` it runs (0 when typed).
pub fn dispatch(ctx: Ctx, text: String, depth: u32) -> BoxFut<'static, Outcome> {
    dispatch_with(ctx, text, depth, true)
}

/// `dispatch`, with `allow_custom` false for a custom command's expansion: it
/// runs the built-in it names, so `/timeout {1} 600` really times out and an
/// expansion can never call back into a custom command.
fn dispatch_with(ctx: Ctx, text: String, depth: u32, allow_custom: bool) -> BoxFut<'static, Outcome> {
    Box::pin(async move {
        if !text.starts_with('/') {
            return plain_text(&ctx, &text, depth).await;
        }
        let body = text[1..].trim();
        let words: Vec<&str> = body.split_whitespace().collect();
        let typed_word = words.first().copied().unwrap_or("");
        let typed = typed_word.to_lowercase();
        let command = resolve_alias(&typed);
        let args: Vec<&str> = words.iter().skip(1).copied().collect();
        let raw_rest = &body[typed_word.len()..];
        let rest = raw_rest.trim();
        let mut o = Outcome::handled();
        let settings = ctx.b.settings();

        // Saved custom commands, where they win the name.
        if allow_custom && custom_command_wins(&typed) {
            if let Some(uc) = find_user_command(&typed, &user_commands(&settings), true) {
                // A saved custom /afk or /back still does what the built-in
                // does: the away change first, then the custom expansion.
                if typed == "afk" || typed == "back" {
                    let message = (typed == "afk").then(|| args.join(" "));
                    let _ = ctx.b.invoke("automations_set_away", json!({ "message": message })).await;
                }
                let a: Vec<String> = args.iter().map(|s| s.to_string()).collect();
                let tctx = template_context(&*ctx.b, &ctx.channel, &ctx.broadcaster_id, a, &uc.expansion).await;
                let ex = expand_user_command(&uc.expansion, &tctx);
                if !ex.missing_args.is_empty() {
                    let missing_list = ex.missing_args.iter().map(|i| format!("{{{i}}}")).collect::<Vec<_>>().join(", ");
                    o.err(t_args(
                        "rs-slash-dispatch-custom-missing-args",
                        &[
                            ("cmd", FluentValue::from(typed.as_str())),
                            ("count", FluentValue::from(ex.missing_args.len() as i64)),
                            ("args", FluentValue::from(missing_list.as_str())),
                        ],
                    ));
                    return o;
                }
                if ex.text.is_empty() {
                    o.err(t_args("rs-slash-dispatch-custom-empty", &[("cmd", FluentValue::from(typed.as_str()))]));
                    return o;
                }
                // Twitch runs no slash command sent as chat text (only /me), so
                // an expansion that names a command runs it here, at the same
                // depth: a confirm prompt still confirms when typed again.
                if ex.text.starts_with('/') {
                    let inner = dispatch_with(ctx.clone(), ex.text.clone(), depth, false).await;
                    if inner.handled {
                        return inner;
                    }
                }
                o.send = Some(ex.text);
                return o;
            }
        }

        let def = find_builtin(&command);
        if ctx.platform.phone() && def.is_some_and(|d| d.desktop_only()) {
            o.info(t_args("rs-slash-dispatch-desktop-only", &[("cmd", FluentValue::from(typed.as_str()))]));
            return o;
        }

        // Kick, YouTube and other rooms run only what needs no Twitch API.
        if ctx.channel.contains(':') && !PLATFORM_NEUTRAL.contains(&command.as_str()) {
            return Outcome::not_handled();
        }

        let call = Call { ctx: &ctx, typed: &typed, command: &command, args: &args, rest, raw_rest, depth };
        match core(&call, &mut o).await {
            Ok(Flow::Done) => o,
            Ok(Flow::PassThrough) => Outcome::not_handled(),
            Ok(Flow::Usage) => match def {
                Some(d) => {
                    let msg = t_args("rs-slash-dispatch-usage", &[("usage", FluentValue::from(d.usage))]);
                    if !ctx.channel.is_empty() {
                        o.say(msg.clone());
                    }
                    o.info(msg);
                    o
                }
                None => Outcome::not_handled(),
            },
            Ok(Flow::NotMine) => match extended(&call, &mut o).await {
                Ok(true) => o,
                Ok(false) => Outcome::not_handled(),
                Err(e) => {
                    log::warn!("[Commands] /{typed} failed: {e}");
                    o.err(if e.is_empty() {
                        t_args("rs-slash-dispatch-command-failed-bare", &[("cmd", FluentValue::from(typed.as_str()))])
                    } else {
                        e
                    });
                    o
                }
            },
            Err(e) => {
                log::warn!("[Command Handler] Failed to execute /{command}: {e}");
                o.err(t_args("rs-slash-dispatch-command-failed", &[("error", FluentValue::from(e.as_str()))]));
                o
            }
        }
    })
}

/// A plain-text trigger (a custom command saved without the slash).
async fn plain_text(ctx: &Ctx, text: &str, depth: u32) -> Outcome {
    let settings = ctx.b.settings();
    let Some((cmd, args)) = match_plain_text_command(text, &user_commands(&settings)) else {
        return Outcome::not_handled();
    };
    let mut o = Outcome::handled();
    let tctx = template_context(&*ctx.b, &ctx.channel, &ctx.broadcaster_id, args, &cmd.expansion).await;
    let ex = expand_user_command(&cmd.expansion, &tctx);
    if !ex.missing_args.is_empty() {
        let missing_list = ex.missing_args.iter().map(|i| format!("{{{i}}}")).collect::<Vec<_>>().join(", ");
        o.err(t_args(
            "rs-slash-dispatch-trigger-missing-args",
            &[
                ("trigger", FluentValue::from(cmd.trigger.as_str())),
                ("count", FluentValue::from(ex.missing_args.len() as i64)),
                ("args", FluentValue::from(missing_list.as_str())),
            ],
        ));
        return o;
    }
    if ex.text.is_empty() {
        o.err(t_args("rs-slash-dispatch-trigger-empty", &[("trigger", FluentValue::from(cmd.trigger.as_str()))]));
        return o;
    }
    // The expansion runs as if it had been typed: it may start a command.
    if ex.text.starts_with('/') {
        let inner = dispatch(ctx.clone(), ex.text.clone(), depth).await;
        if inner.handled {
            return inner;
        }
    }
    o.send = Some(ex.text);
    o
}

enum Flow {
    Done,
    /// A listed command missing what it needs: print its usage.
    Usage,
    /// Goes to chat as typed (`/me`).
    PassThrough,
    NotMine,
}

struct Call<'a> {
    ctx: &'a Ctx,
    typed: &'a str,
    command: &'a str,
    args: &'a [&'a str],
    /// Everything after the command word, trimmed.
    rest: &'a str,
    /// Everything after the command word, spacing kept.
    raw_rest: &'a str,
    depth: u32,
}

impl Call<'_> {
    fn arg(&self, i: usize) -> &str {
        self.args.get(i).copied().unwrap_or("")
    }
    fn from(&self, i: usize) -> String {
        self.args.get(i..).map(|a| a.join(" ")).unwrap_or_default()
    }
    fn b(&self) -> &dyn Backend {
        &*self.ctx.b
    }
    fn id(&self) -> &str {
        &self.ctx.broadcaster_id
    }
    fn login(&self) -> &str {
        &self.ctx.channel
    }
}

fn opt(s: &str) -> Value {
    if s.is_empty() {
        Value::Null
    } else {
        json!(s)
    }
}

/// Look someone up and run `cmd` on them, toasting `done`: `User <name> not
/// found` when there is no such account.
async fn on_user(
    c: &Call<'_>,
    o: &mut Outcome,
    username: &str,
    cmd: &str,
    args: impl FnOnce(&User) -> Value,
    done: String,
) -> Result<(), String> {
    match user_or_why(
        c.b(),
        username,
        t_args("rs-slash-dispatch-user-not-found", &[("user", FluentValue::from(username))]),
    )
    .await
    {
        Ok(user) => {
            c.b().invoke(cmd, args(&user)).await?;
            o.ok(done);
        }
        Err(why) => o.err(why),
    }
    Ok(())
}

/// The most chats one `--channel` moderation line acts in.
const MAX_MOD_ROOMS: usize = 10;

/// Pull `--channel <chat>` (repeatable, `a,b` lists, `--channel=a`) out of a
/// moderation line, the form moderators already type in other clients. Gives
/// the chats named, deduped, and the words left over; `None` when a
/// `--channel` has no chat after it. A chat is a login, or `id:<user id>`.
fn take_channels<'a>(args: &[&'a str]) -> Option<(Vec<String>, Vec<&'a str>)> {
    let mut rooms: Vec<String> = Vec::new();
    let mut words = Vec::new();
    let mut i = 0;
    while i < args.len() {
        let a = args[i];
        let value = if let Some(v) = a.strip_prefix("--channel=") {
            v
        } else if a.eq_ignore_ascii_case("--channel") {
            i += 1;
            *args.get(i)?
        } else {
            words.push(a);
            i += 1;
            continue;
        };
        if value.split(',').all(|name| clean_login(name).is_empty()) {
            return None;
        }
        for name in value.split(',') {
            let room = clean_login(name);
            if !room.is_empty() && !rooms.contains(&room) {
                rooms.push(room);
            }
        }
        i += 1;
    }
    Some((rooms, words))
}

/// Run one moderation call on `username` in each of `rooms`, instead of the
/// chat it was typed in. One toast names every chat it worked in and each chat
/// it failed in gets its own, so a ban that missed somewhere is never hidden.
async fn mod_in_rooms(
    c: &Call<'_>,
    o: &mut Outcome,
    rooms: &[String],
    username: &str,
    cmd: &str,
    args: impl Fn(&str, &User) -> Value,
    done: String,
) -> Result<(), String> {
    if rooms.len() > MAX_MOD_ROOMS {
        o.err(t_args(
            "rs-slash-dispatch-channel-flag-max",
            &[("count", FluentValue::from(MAX_MOD_ROOMS as i64))],
        ));
        return Ok(());
    }
    let target = match user_or_why(
        c.b(),
        username,
        t_args("rs-slash-dispatch-user-not-found", &[("user", FluentValue::from(username))]),
    )
    .await
    {
        Ok(user) => user,
        Err(why) => {
            o.err(why);
            return Ok(());
        }
    };
    let mut worked = Vec::new();
    for room in rooms {
        let (label, room_id) = match room.strip_prefix("id:") {
            Some(room_id) => (room.clone(), room_id.to_string()),
            None => match user_or_why(
                c.b(),
                room,
                t_args("rs-slash-dispatch-channel-not-found", &[("channel", FluentValue::from(room.as_str()))]),
            )
            .await
            {
                Ok(owner) => (owner.login, owner.id),
                Err(why) => {
                    o.err(why);
                    continue;
                }
            },
        };
        match c.b().invoke(cmd, args(&room_id, &target)).await {
            Ok(_) => worked.push(format!("#{label}")),
            Err(e) => o.err(format!("#{label}: {e}")),
        }
    }
    if !worked.is_empty() {
        o.ok(t_args(
            "rs-slash-dispatch-mod-in-rooms",
            &[("done", FluentValue::from(done.as_str())), ("rooms", FluentValue::from(worked.join(", ")))],
        ));
    }
    Ok(())
}

/// A Twitch moderation action's toast, in the words `services::moderation`
/// gives every surface.
fn mod_words(action: &ModAction, name: &str) -> String {
    moderation::outcome_for(moderation::Platform::Twitch, action, name).message
}

/// The commands of the original table.
async fn core(c: &Call<'_>, o: &mut Outcome) -> Result<Flow, String> {
    let b = c.b();
    let id = c.id().to_string();
    let login = c.login().to_string();
    let modes = |settings: Value| json!({ "broadcasterId": id, "settings": settings });
    match c.command {
        "spam" | "pyramid" => {
            let raw = c.raw_rest.to_string();
            match b
                .invoke(
                    "run_chat_burst",
                    json!({ "kind": c.command, "args": raw, "channelLogin": login, "channelId": id, "announceEnd": c.ctx.platform.phone() }),
                )
                .await
            {
                Ok(reply) => o.say(reply["message"].as_str().unwrap_or("").to_string()),
                Err(e) => o.err(e),
            }
        }
        "song" => {
            // The desktop shows its listening strip in the chat's shelf, and
            // the iPhone has no /song yet: only Android says it in chat.
            if c.ctx.platform == Platform::Android {
                o.say(t("rs-slash-dispatch-song-listening"));
            }
            o.ui = Some(Ui::IdentifySong);
        }
        "songs" => {
            o.ui = Some(Ui::OpenSongs);
        }
        "ban" => {
            let Some((rooms, words)) = take_channels(c.args) else {
                return Ok(Flow::Usage);
            };
            if words.is_empty() {
                return Ok(Flow::Usage);
            }
            let username = clean_login(words[0]);
            let reason = words[1..].join(" ");
            let done = mod_words(&ModAction::Ban, &username);
            let body = |room: &str, u: &User| json!({ "broadcasterId": room, "targetUserId": u.id, "duration": null, "reason": opt(&reason) });
            if rooms.is_empty() {
                on_user(c, o, &username, "ban_user", |u| body(id.as_str(), u), done).await?;
            } else {
                mod_in_rooms(c, o, &rooms, &username, "ban_user", body, done).await?;
            }
        }
        "timeout" => {
            let Some((rooms, words)) = take_channels(c.args) else {
                return Ok(Flow::Usage);
            };
            if words.is_empty() {
                return Ok(Flow::Usage);
            }
            let username = clean_login(words[0]);
            let (secs, reason) = moderation::typed_timeout(&words[1..].join(" "));
            let reason = reason.unwrap_or_default();
            // What Twitch will really apply (it stops at 14 days), said the way
            // every other moderation surface says it ("Timed out bob for 10m").
            let secs = moderation::applied_timeout(moderation::Platform::Twitch, secs);
            let done = mod_words(&ModAction::Timeout { seconds: secs }, &username);
            let body = |room: &str, u: &User| json!({ "broadcasterId": room, "targetUserId": u.id, "duration": secs, "reason": opt(&reason) });
            if rooms.is_empty() {
                on_user(c, o, &username, "ban_user", |u| body(id.as_str(), u), done).await?;
            } else {
                mod_in_rooms(c, o, &rooms, &username, "ban_user", body, done).await?;
            }
        }
        "unban" | "untimeout" => {
            let Some((rooms, words)) = take_channels(c.args) else {
                return Ok(Flow::Usage);
            };
            if words.is_empty() {
                return Ok(Flow::Usage);
            }
            let username = clean_login(words[0]);
            let done = mod_words(
                &ModAction::Unban {
                    timeout: c.command == "untimeout",
                },
                &username,
            );
            let body =
                |room: &str, u: &User| json!({ "broadcasterId": room, "targetUserId": u.id });
            if rooms.is_empty() {
                on_user(
                    c,
                    o,
                    &username,
                    "unban_user",
                    |u| body(id.as_str(), u),
                    done,
                )
                .await?;
            } else {
                mod_in_rooms(c, o, &rooms, &username, "unban_user", body, done).await?;
            }
        }
        "clear" => {
            b.invoke("clear_chat", json!({ "broadcasterId": id })).await?;
            o.ok(t("rs-slash-dispatch-chat-cleared"));
        }
        "slow" => {
            let secs = slow_seconds(if c.args.is_empty() { None } else { Some(c.arg(0)) });
            b.invoke("update_chat_settings", modes(json!({ "slow_mode": true, "slow_mode_wait_time": secs }))).await?;
            o.ok(t_args("rs-slash-dispatch-slow-enabled", &[("seconds", FluentValue::from(secs))]));
            manager_changed(c).await;
        }
        "slowoff" => {
            b.invoke("update_chat_settings", modes(json!({ "slow_mode": false }))).await?;
            o.ok(t("rs-slash-dispatch-slow-disabled"));
            manager_changed(c).await;
        }
        "followers" => {
            let minutes = followers_setting(c.arg(0)).map(Value::from).unwrap_or(Value::Null);
            b.invoke("update_chat_settings", modes(json!({ "follower_mode": true, "follower_mode_duration": minutes }))).await?;
            o.ok(t("rs-slash-dispatch-followers-enabled"));
            manager_changed(c).await;
        }
        "followersoff" => {
            b.invoke("update_chat_settings", modes(json!({ "follower_mode": false }))).await?;
            o.ok(t("rs-slash-dispatch-followers-disabled"));
            manager_changed(c).await;
        }
        "subscribers" | "subscribersoff" | "uniquechat" | "uniquechatoff" | "emoteonly" | "emoteonlyoff" => {
            let (field, on, done) = match c.command {
                "subscribers" => ("subscriber_mode", true, t("rs-slash-dispatch-subscribers-enabled")),
                "subscribersoff" => ("subscriber_mode", false, t("rs-slash-dispatch-subscribers-disabled")),
                "uniquechat" => ("unique_chat_mode", true, t("rs-slash-dispatch-uniquechat-enabled")),
                "uniquechatoff" => ("unique_chat_mode", false, t("rs-slash-dispatch-uniquechat-disabled")),
                "emoteonly" => ("emote_mode", true, t("rs-slash-dispatch-emoteonly-enabled")),
                _ => ("emote_mode", false, t("rs-slash-dispatch-emoteonly-disabled")),
            };
            let mut s = serde_json::Map::new();
            s.insert(field.to_string(), json!(on));
            b.invoke("update_chat_settings", modes(Value::Object(s))).await?;
            o.ok(done);
            manager_changed(c).await;
        }
        "announce" | "announceblue" | "announcegreen" | "announceorange" | "announcepurple" => {
            if c.args.is_empty() {
                return Ok(Flow::Usage);
            }
            let color = match c.command {
                "announce" => "primary",
                "announceblue" => "blue",
                "announcegreen" => "green",
                "announceorange" => "orange",
                _ => "purple",
            };
            b.invoke("send_chat_announcement", json!({ "broadcasterId": id, "message": c.from(0), "color": color })).await?;
            manager_changed(c).await;
        }
        "raid" => {
            if c.args.is_empty() {
                return Ok(Flow::Usage);
            }
            if !need_channel(c, o) {
                return Ok(Flow::Done);
            }
            let username = strip_first_at(c.arg(0));
            match user_or_why(
                b,
                &username,
                t_args("rs-slash-dispatch-user-not-found", &[("user", FluentValue::from(username.as_str()))]),
            )
            .await
            {
                Ok(u) => {
                    let action = json!({ "kind": "raid", "target_id": u.id, "target_login": u.login, "target_name": u.display_name });
                    manager_act(c, o, action).await?;
                }
                Err(why) => o.err(why),
            }
        }
        "shoutout" | "mod" | "unmod" | "vip" | "unvip" | "block" | "unblock" => {
            if c.args.is_empty() {
                return Ok(Flow::Usage);
            }
            let username = strip_first_at(c.arg(0));
            let (cmd, done, with_broadcaster) = match c.command {
                "shoutout" => ("send_shoutout", t_args("rs-slash-dispatch-shoutout-done", &[("user", FluentValue::from(username.as_str()))]), true),
                "mod" => ("add_channel_moderator", t_args("rs-slash-dispatch-mod-added", &[("user", FluentValue::from(username.as_str()))]), true),
                "unmod" => ("remove_channel_moderator", t_args("rs-slash-dispatch-mod-removed", &[("user", FluentValue::from(username.as_str()))]), true),
                "vip" => ("add_channel_vip", t_args("rs-slash-dispatch-vip-added", &[("user", FluentValue::from(username.as_str()))]), true),
                "unvip" => ("remove_channel_vip", t_args("rs-slash-dispatch-vip-removed", &[("user", FluentValue::from(username.as_str()))]), true),
                "block" => ("block_user", t_args("rs-slash-dispatch-blocked-user", &[("user", FluentValue::from(username.as_str()))]), false),
                _ => ("unblock_user", t_args("rs-slash-dispatch-unblocked-user", &[("user", FluentValue::from(username.as_str()))]), false),
            };
            on_user(c, o, &username, cmd, |u| {
                if with_broadcaster {
                    json!({ "broadcasterId": id, "targetUserId": u.id })
                } else {
                    json!({ "targetUserId": u.id })
                }
            }, done)
            .await?;
        }
        "commercial" => {
            let length = (if c.args.is_empty() { Some(30) } else { js_parse_int(c.arg(0)) }).unwrap_or(30);
            b.invoke("start_commercial", json!({ "broadcasterId": id, "length": length })).await?;
            o.ok(t_args("rs-slash-dispatch-commercial-started", &[("seconds", FluentValue::from(length))]));
            manager_changed(c).await;
        }
        "unraid" => {
            if !need_channel(c, o) {
                return Ok(Flow::Done);
            }
            manager_act(c, o, json!({ "kind": "cancel_raid" })).await?;
        }
        "marker" => {
            b.invoke("create_stream_marker", json!({ "userId": id, "description": marker_description(&c.from(0)) })).await?;
            o.ok(t("rs-slash-dispatch-marker-created"));
        }
        "color" => {
            if c.args.is_empty() {
                o.info(t_args("rs-slash-dispatch-usage", &[("usage", FluentValue::from("/color <color name or hex>"))]));
                return Ok(Flow::Done);
            }
            let Some(me) = b.me().filter(|m| !m.id.is_empty()) else {
                o.err(t("rs-slash-dispatch-color-login-required"));
                return Ok(Flow::Done);
            };
            let color = c.arg(0);
            match b.invoke("update_user_chat_color", json!({ "targetUserId": me.id, "color": color })).await {
                Ok(_) => o.ok(t_args("rs-slash-dispatch-color-changed", &[("color", FluentValue::from(color))])),
                Err(e) => o.err(t_args("rs-slash-dispatch-color-failed", &[("error", FluentValue::from(e.as_str()))])),
            }
        }
        "w" => {
            if c.args.len() >= 2 {
                let username = strip_first_at(c.arg(0));
                let message = c.from(1);
                let done = t_args("rs-slash-dispatch-whisper-sent", &[("user", FluentValue::from(username.as_str()))]);
                on_user(
                    c,
                    o,
                    &username,
                    "send_whisper",
                    |u| json!({ "toUserId": u.id, "toLogin": u.login, "toName": u.display_name, "message": message }),
                    done,
                )
                .await?;
            } else if c.args.len() == 1 {
                o.info(t_args("rs-slash-dispatch-usage", &[("usage", FluentValue::from("/w <username> <message>"))]));
            } else {
                return Ok(Flow::Usage);
            }
        }
        "disconnect" => match b.invoke("stop_chat", json!({})).await {
            Ok(v) => {
                let disconnected = v.as_bool().unwrap_or(false);
                let text = match (disconnected, automations_kept(b).await) {
                    (true, Some(kept)) => t_args("rs-slash-dispatch-disconnected-kept", &[("count", FluentValue::from(kept as i64))]),
                    (true, None) => t("rs-slash-dispatch-disconnected"),
                    (false, Some(kept)) => t_args("rs-slash-dispatch-stayed-connected-kept", &[("count", FluentValue::from(kept as i64))]),
                    (false, None) => t("rs-slash-dispatch-stayed-connected"),
                };
                o.info(text);
            }
            Err(e) => {
                log::warn!("[Command Handler] Disconnect failed: {e}");
                o.err(t_args("rs-slash-dispatch-disconnect-failed", &[("error", FluentValue::from(e.as_str()))]));
            }
        },
        "mods" | "vips" => {
            // Read signed in (the web session, then the rewards sign-in, then
            // anonymous), every page of the list. A list Twitch would not give
            // is said as such, with who of the group is in chat now, never as
            // "none".
            if login.is_empty() {
                o.err(t_args("rs-slash-dispatch-open-channel-for-cmd", &[("cmd", FluentValue::from(c.command))]));
                return Ok(Flow::Done);
            }
            let lines = b.invoke("slash_role_list", json!({ "channel": login, "role": c.command })).await?;
            o.say_all(as_lines(lines));
        }
        "monitor" | "unmonitor" | "restrict" | "unrestrict" => {
            if c.args.is_empty() {
                o.info(t_args("rs-slash-dispatch-usage", &[("usage", FluentValue::from(format!("/{} <username>", c.command)))]));
                return Ok(Flow::Done);
            }
            let username = strip_first_at(c.arg(0));
            let (status, done) = match c.command {
                "monitor" => ("ACTIVE_MONITORING", t_args("rs-slash-dispatch-monitor-on", &[("user", FluentValue::from(username.as_str()))])),
                "unmonitor" => ("NO_TREATMENT", t_args("rs-slash-dispatch-monitor-off", &[("user", FluentValue::from(username.as_str()))])),
                "restrict" => ("RESTRICTED", t_args("rs-slash-dispatch-restrict-on", &[("user", FluentValue::from(username.as_str()))])),
                _ => ("NO_TREATMENT", t_args("rs-slash-dispatch-restrict-off", &[("user", FluentValue::from(username.as_str()))])),
            };
            on_user(c, o, &username, "update_suspicious_user_status", |u| {
                json!({ "broadcasterId": id, "targetUserId": u.id, "status": status, "channel": c.ctx.channel })
            }, done)
            .await?;
        }
        "warn" => {
            if c.args.len() < 2 {
                o.info(t_args("rs-slash-dispatch-usage", &[("usage", FluentValue::from("/warn <username> <reason>"))]));
                return Ok(Flow::Done);
            }
            let username = strip_first_at(c.arg(0));
            let reason = c.from(1);
            let done = t_args("rs-slash-dispatch-warn-sent", &[("user", FluentValue::from(username.as_str()))]);
            on_user(c, o, &username, "warn_chat_user", |u| {
                json!({ "broadcasterId": id, "targetUserId": u.id, "reason": reason })
            }, done)
            .await?;
        }
        "shield" | "shieldoff" => {
            let on = c.command == "shield";
            b.invoke("update_shield_mode", json!({ "broadcasterId": id, "isActive": on })).await?;
            o.ok(t(if on { "rs-slash-dispatch-shield-on" } else { "rs-slash-dispatch-shield-off" }));
            manager_changed(c).await;
        }
        "me" => return Ok(Flow::PassThrough),
        "clearmessages" => {
            o.ui = Some(Ui::ClearLocalChat);
            o.say(t("rs-slash-dispatch-cleared-local"));
        }
        "openurl" => {
            if c.args.is_empty() {
                o.info(t_args("rs-slash-dispatch-usage", &[("usage", FluentValue::from("/openurl <url>"))]));
                return Ok(Flow::Done);
            }
            let target = c.arg(0);
            let candidate = if target.contains("://") { target.to_string() } else { format!("https://{target}") };
            match url::Url::parse(&candidate) {
                Ok(parsed) if !matches!(parsed.scheme(), "http" | "https") => {
                    o.err(t_args("rs-slash-dispatch-openurl-refused-scheme", &[("scheme", FluentValue::from(parsed.scheme()))]));
                }
                Ok(parsed) => {
                    if let Err(e) = b.invoke("open_url", json!({ "url": parsed.as_str() })).await {
                        o.err(t_args(
                            "rs-slash-dispatch-openurl-failed",
                            &[("target", FluentValue::from(target)), ("error", FluentValue::from(e.as_str()))],
                        ));
                    }
                }
                Err(_) => o.err(t_args("rs-slash-dispatch-openurl-invalid", &[("target", FluentValue::from(target))])),
            }
        }
        "popout" => {
            let channel = strip_first_at(if c.arg(0).is_empty() { login.as_str() } else { c.arg(0) }).to_lowercase();
            if channel.is_empty() {
                o.info(t_args("rs-slash-dispatch-usage", &[("usage", FluentValue::from("/popout [channel]"))]));
                return Ok(Flow::Done);
            }
            b.invoke("open_url", json!({ "url": format!("https://www.twitch.tv/popout/{channel}/chat?popout=") })).await?;
        }
        "r" => {
            let text = c.from(0).trim().to_string();
            let Some((last_login, last_name, last_id)) = b.last_whisper() else {
                o.info(t("rs-slash-dispatch-reply-no-whisper"));
                return Ok(Flow::Done);
            };
            if text.is_empty() {
                o.info(t_args("rs-slash-dispatch-usage-reply", &[("name", FluentValue::from(last_name.as_str()))]));
                return Ok(Flow::Done);
            }
            let to = if last_id.is_empty() { lookup(b, &last_login).await.map(|u| u.id) } else { Some(last_id) };
            let Some(to) = to else {
                o.err(t_args("rs-slash-dispatch-user-could-not-find", &[("name", FluentValue::from(last_name.as_str()))]));
                return Ok(Flow::Done);
            };
            b.invoke("send_whisper", json!({ "toUserId": to, "toLogin": last_login, "toName": last_name, "message": text })).await?;
            o.ok(t_args("rs-slash-dispatch-whisper-sent", &[("user", FluentValue::from(last_name.as_str()))]));
        }
        "clip" => {
            o.ui = Some(Ui::CreateClip {
                channel: login.to_string(),
                channel_id: id.to_string(),
                title: c.from(0).trim().to_string(),
            })
        }
        "chatters" => {
            if id.is_empty() || login.is_empty() {
                o.say(t("rs-slash-dispatch-no-channel-open"));
                return Ok(Flow::Done);
            }
            match b.invoke("get_channel_chatters", json!({ "broadcasterId": id, "channelLogin": login })).await {
                Ok(res) => o.say(match count_chatters(&res) {
                    None => t("rs-slash-dispatch-chatters-unavailable"),
                    Some(n) => t_args(
                        "rs-slash-dispatch-chatters-count",
                        &[
                            ("count", FluentValue::from(n)),
                            ("shown", FluentValue::from(crate::services::slash_commands::group(n))),
                        ],
                    ),
                }),
                Err(e) => {
                    log::warn!("[Command Handler] /chatters failed: {e}");
                    o.err(t_args("rs-slash-dispatch-chatters-failed", &[("error", FluentValue::from(e.as_str()))]));
                }
            }
        }
        "ignore" => {
            let target = strip_first_at(c.arg(0)).to_lowercase();
            if target.is_empty() {
                o.info(t_args("rs-slash-dispatch-usage", &[("usage", FluentValue::from("/ignore <user>"))]));
                return Ok(Flow::Done);
            }
            b.invoke("set_chat_user_hidden", json!({ "name": target, "channelKey": null, "hidden": true })).await?;
            o.say(t_args("rs-slash-dispatch-ignore-added", &[("user", FluentValue::from(target.as_str()))]));
        }
        "settitle" | "setgame" => {
            let value = title_or_query(&c.from(0));
            let title = c.command == "settitle";
            if value.is_empty() || id.is_empty() {
                o.info(t_args(
                    "rs-slash-dispatch-usage",
                    &[("usage", FluentValue::from(if title { "/settitle <title>" } else { "/setgame <category>" }))],
                ));
                return Ok(Flow::Done);
            }
            if title {
                let action = json!({ "kind": "save_info", "draft": { "title": value }, "fields": ["title"] });
                manager_act(c, o, action).await?;
                return Ok(Flow::Done);
            }
            let found = b.invoke("search_categories", json!({ "query": value, "limit": 10 })).await?;
            match pick_category(&found, &value) {
                Ok(category) => {
                    let action = json!({ "kind": "save_info", "draft": { "title": "", "category": category }, "fields": ["category"] });
                    manager_act(c, o, action).await?;
                }
                Err(why) => o.err(why),
            }
        }
        "overlay" | "popup" => {
            let channel = strip_first_at(if c.arg(0).is_empty() { login.as_str() } else { c.arg(0) }).to_lowercase();
            if channel.is_empty() {
                o.info(t_args("rs-slash-dispatch-usage", &[("usage", FluentValue::from(format!("/{} [channel]", c.command)))]));
                return Ok(Flow::Done);
            }
            let channel_id = if channel == login && !id.is_empty() {
                Some(id.clone())
            } else {
                lookup(b, &channel).await.map(|u| u.id)
            };
            let window = if c.command == "overlay" { "overlay" } else { "multichat" };
            o.ui = Some(Ui::OpenChatWindow { window: window.to_string(), channel, channel_id });
        }
        // A failed check is said as such: "offline" only when Twitch answered that it is.
        "uptime" => match uptime_stream(b, &login).await {
            Err(e) => o.err(t_args("rs-slash-dispatch-uptime-failed", &[("error", FluentValue::from(e.as_str()))])),
            Ok(None) => o.say(t("rs-slash-dispatch-uptime-offline")),
            Ok(Some(s)) => {
                let uptime = format_uptime(s["started_at"].as_str(), b.now_ms());
                let name = s["user_name"]
                    .as_str()
                    .filter(|n| !n.is_empty())
                    .or_else(|| s["user_login"].as_str().filter(|n| !n.is_empty()));
                o.say(match name {
                    Some(name) => t_args(
                        "rs-slash-dispatch-uptime-live",
                        &[("name", FluentValue::from(name)), ("uptime", FluentValue::from(uptime.as_str()))],
                    ),
                    None => t_args(
                        "rs-slash-dispatch-uptime-live-this-channel",
                        &[("uptime", FluentValue::from(uptime.as_str()))],
                    ),
                });
            }
        },
        "user" | "usercard" => {
            if c.args.is_empty() {
                o.info(t_args("rs-slash-dispatch-usage", &[("usage", FluentValue::from(format!("/{} <user>", c.command)))]));
                return Ok(Flow::Done);
            }
            let username = strip_first_at(c.arg(0));
            match user_or_why(
                b,
                &username,
                t_args("rs-slash-dispatch-user-not-found", &[("user", FluentValue::from(username.as_str()))]),
            )
            .await
            {
                Ok(u) => {
                    let color = crate::services::chat_row_view::seen_color(&u.login).or_else(|| None);
                    let color = match color {
                        Some(c) if !c.trim().is_empty() => Some(c),
                        _ => b
                            .invoke("get_user_chat_colors", json!({ "userIds": [&u.id] }))
                            .await
                            .ok()
                            .and_then(|v| v.get(&u.id).and_then(|c| c.as_str()).map(String::from))
                            .filter(|c| !c.trim().is_empty()),
                    };
                    o.ui = Some(Ui::OpenUserCard {
                        user_id: u.id,
                        login: u.login,
                        display_name: u.display_name,
                        color,
                    });
                }
                Err(why) => o.err(why),
            }
        }
        "refresh" => {
            if login.is_empty() || id.is_empty() {
                o.err(t_args("rs-slash-dispatch-no-active-channel", &[("cmd", FluentValue::from("refresh"))]));
                return Ok(Flow::Done);
            }
            match b.invoke("refresh_emotes", json!({ "channel": login, "channelId": id })).await {
                Ok(total) => {
                    o.ui = Some(Ui::RefreshEmotes);
                    o.say(t_args("rs-slash-dispatch-emotes-refreshed", &[("count", FluentValue::from(total.as_i64().unwrap_or(0)))]));
                }
                Err(e) => o.err(t_args("rs-slash-dispatch-refresh-failed", &[("error", FluentValue::from(e.as_str()))])),
            }
        }
        "reload" => o.ui = Some(Ui::ReloadStream),
        "remind" => remind(c, o).await?,
        "nuke" => nuke_command(c, o).await,
        "undo" => {
            if login.is_empty() {
                o.err(t_args("rs-slash-dispatch-no-active-channel", &[("cmd", FluentValue::from("undo"))]));
                return Ok(Flow::Done);
            }
            if !is_moderator_of(c.ctx) {
                o.err(t_args("rs-slash-dispatch-mod-only", &[("cmd", FluentValue::from("undo"))]));
                return Ok(Flow::Done);
            }
            let Some(plan) = nuke::take_last(&login) else {
                o.say(t("rs-slash-dispatch-undo-none"));
                return Ok(Flow::Done);
            };
            if plan.action == nuke::NukeAction::Delete {
                let n: usize = plan.affected.iter().map(|a| a.message_ids.len()).sum();
                o.say(t_args("rs-slash-dispatch-undo-cannot-restore", &[("count", FluentValue::from(n as i64))]));
                return Ok(Flow::Done);
            }
            let mut unbanned = 0usize;
            for a in &plan.affected {
                match b.invoke("unban_user", json!({ "broadcasterId": plan.broadcaster_id, "targetUserId": a.user_id })).await {
                    Ok(_) => unbanned += 1,
                    Err(e) => log::warn!("[undo] failed to unban {}: {e}", a.username),
                }
            }
            o.say(t_args(
                "rs-slash-dispatch-undo-reversed",
                &[
                    ("pattern", FluentValue::from(plan.source.as_str())),
                    ("unbanned", FluentValue::from(unbanned as i64)),
                    ("total", FluentValue::from(plan.affected.len() as i64)),
                ],
            ));
        }
        "banid" => {
            if c.args.is_empty() {
                o.info(t_args("rs-slash-dispatch-usage", &[("usage", FluentValue::from("/banid <userID> [reason]"))]));
                return Ok(Flow::Done);
            }
            let target = c.arg(0);
            if !target.chars().all(|ch| ch.is_ascii_digit()) {
                o.err(t("rs-slash-dispatch-banid-numeric"));
                return Ok(Flow::Done);
            }
            let reason = c.from(1);
            match b
                .invoke("ban_user", json!({ "broadcasterId": id, "targetUserId": target, "duration": null, "reason": opt(&reason) }))
                .await
            {
                Ok(_) => o.ok(t_args("rs-slash-dispatch-banid-done", &[("id", FluentValue::from(target))])),
                Err(e) => o.err(t_args("rs-slash-dispatch-ban-failed", &[("error", FluentValue::from(e.as_str()))])),
            }
        }
        "poll" | "prediction" => {
            if !need_channel(c, o) {
                return Ok(Flow::Done);
            }
            // Rust says whether this account may run one here before the
            // builder opens, so it never opens onto a refusal.
            let can = b
                .invoke("stream_manager_can", json!({ "channelId": id, "channelLogin": login, "section": c.command }))
                .await;
            match can {
                Ok(_) => o.ui = Some(Ui::OpenPollComposer { channel: login.clone(), composer: c.command.to_string() }),
                Err(why) => o.err(why),
            }
        }
        "endpoll" | "cancelpoll" => {
            if !need_channel(c, o) {
                return Ok(Flow::Done);
            }
            manager_act(c, o, json!({ "kind": "end_poll", "show_results": c.command == "endpoll" })).await?;
        }
        "lockprediction" | "cancelprediction" | "completeprediction" => {
            if !need_channel(c, o) {
                return Ok(Flow::Done);
            }
            let action = match c.command {
                "lockprediction" => json!({ "kind": "lock_prediction" }),
                "cancelprediction" => json!({ "kind": "cancel_prediction" }),
                _ => json!({ "kind": "resolve_prediction_pick", "pick": c.from(0).trim() }),
            };
            manager_act(c, o, action).await?;
        }
        "blockterm" | "unblockterm" => {
            if id.is_empty() || login.is_empty() {
                o.err(t_args("rs-slash-dispatch-no-active-channel", &[("cmd", FluentValue::from(c.command))]));
                return Ok(Flow::Done);
            }
            if !is_moderator_of(c.ctx) {
                o.err(t_args("rs-slash-dispatch-mod-only", &[("cmd", FluentValue::from(c.command))]));
                return Ok(Flow::Done);
            }
            let phrase = c.from(0).trim().to_string();
            if phrase.is_empty() {
                o.err(t_args("rs-slash-dispatch-term-needs-phrase", &[("cmd", FluentValue::from(c.command))]));
                return Ok(Flow::Done);
            }
            let block = c.command == "blockterm";
            let cmd = if block { "add_blocked_term" } else { "remove_blocked_term" };
            match b.invoke(cmd, json!({ "broadcasterId": id, "text": phrase })).await {
                Ok(_) => o.ok(t_args(
                    if block { "rs-slash-dispatch-term-blocked" } else { "rs-slash-dispatch-term-unblocked" },
                    &[("phrase", FluentValue::from(phrase.as_str()))],
                )),
                Err(e) => o.err(e),
            }
        }
        "pin" => {
            if id.is_empty() || login.is_empty() {
                o.err(t_args("rs-slash-dispatch-no-active-channel", &[("cmd", FluentValue::from("pin"))]));
                return Ok(Flow::Done);
            }
            if !is_moderator_of(c.ctx) {
                o.err(t_args("rs-slash-dispatch-mod-only", &[("cmd", FluentValue::from("pin"))]));
                return Ok(Flow::Done);
            }
            match resolve_pin_args(c.args, |who| b.latest_message_id(&login, who)) {
                Err(e) => o.err(e),
                Ok(PinTarget::Send { text }) => {
                    if b.me().is_none() {
                        o.err(t("rs-slash-dispatch-pin-sign-in"));
                        return Ok(Flow::Done);
                    }
                    // Sent through the composer's own send path, which pins it
                    // once Twitch has given it an id.
                    o.send = Some(text);
                    o.pin_after_send = true;
                }
                Ok(PinTarget::Message { message_id, duration_seconds }) => {
                    match b
                        .invoke(
                            "pin_chat_message",
                            json!({ "broadcasterId": id, "messageId": message_id, "durationSeconds": duration_seconds }),
                        )
                        .await
                    {
                        Ok(_) => o.ok(match duration_seconds {
                            Some(s) => t_args("rs-slash-dispatch-pinned-for", &[("seconds", FluentValue::from(s as i64))]),
                            None => t("rs-slash-dispatch-pinned"),
                        }),
                        Err(e) => o.err(e),
                    }
                }
            }
        }
        "unpin" => {
            if id.is_empty() || login.is_empty() {
                o.err(t_args("rs-slash-dispatch-no-active-channel", &[("cmd", FluentValue::from("unpin"))]));
                return Ok(Flow::Done);
            }
            if !is_moderator_of(c.ctx) {
                o.err(t_args("rs-slash-dispatch-mod-only", &[("cmd", FluentValue::from("unpin"))]));
                return Ok(Flow::Done);
            }
            match b.invoke("unpin_chat_message", json!({ "broadcasterId": id })).await {
                Ok(_) => o.ok(t("rs-slash-dispatch-unpinned")),
                Err(e) => o.err(e),
            }
        }
        _ => return Ok(Flow::NotMine),
    }
    Ok(Flow::Done)
}

async fn remind(c: &Call<'_>, o: &mut Outcome) -> Result<(), String> {
    let b = c.b();
    let settings = b.settings();
    let reminders: Vec<Value> = settings["reminders"]["reminders"].as_array().cloned().unwrap_or_default();
    let write = |list: Vec<Value>| b.invoke("patch_settings", json!({ "patch": { "reminders": { "reminders": list } } }));
    match reminder_service::parse_remind_command(c.args, c.login(), c.id(), &b.new_id()) {
        RemindParse::Error(e) => o.info(e),
        RemindParse::Help => o.say_all(reminder_service::remind_help_lines()),
        RemindParse::List => o.say_all(reminder_service::format_reminder_list(&reminders)),
        RemindParse::Clear => {
            if reminders.is_empty() {
                o.say(t("rs-slash-dispatch-remind-none-to-clear"));
            } else {
                write(Vec::new()).await?;
                let n = reminders.len();
                o.say(t_args("rs-slash-dispatch-remind-cleared", &[("count", FluentValue::from(n as i64))]));
            }
        }
        RemindParse::Manage { op, index } => {
            let i = index - 1;
            if i >= reminders.len() {
                o.say(t_args("rs-slash-dispatch-remind-not-found", &[("index", FluentValue::from(index as i64))]));
                return Ok(());
            }
            if op == "remove" {
                let list = reminders.iter().enumerate().filter(|(k, _)| *k != i).map(|(_, r)| r.clone()).collect();
                write(list).await?;
                o.say(t_args("rs-slash-dispatch-remind-removed", &[("index", FluentValue::from(index as i64))]));
                return Ok(());
            }
            let enabled = if op == "toggle" { !reminders[i]["enabled"].as_bool().unwrap_or(false) } else { op == "enable" };
            let mut list = reminders.clone();
            list[i]["enabled"] = json!(enabled);
            write(list).await?;
            o.say(t_args(
                if enabled { "rs-slash-dispatch-remind-enabled" } else { "rs-slash-dispatch-remind-disabled" },
                &[("index", FluentValue::from(index as i64))],
            ));
        }
        RemindParse::SendNow { message, repeat } => {
            let posted = !c.login().is_empty()
                && b
                    .invoke("post_reminder", json!({ "channel": c.login(), "channelId": opt(c.id()), "message": message, "repeat": repeat }))
                    .await
                    .is_ok();
            if !posted {
                o.err(t("rs-slash-dispatch-remind-now-no-channel"));
            }
        }
        RemindParse::Create { reminder, summary } => {
            let n = reminders.len();
            let mut list = reminders;
            list.push(reminder);
            write(list).await?;
            let summary = if summary.is_empty() { t("rs-slash-dispatch-remind-set-fallback") } else { summary };
            o.say(t_args(
                "rs-slash-dispatch-remind-created",
                &[("summary", FluentValue::from(summary.as_str())), ("index", FluentValue::from((n + 1) as i64))],
            ));
        }
    }
    Ok(())
}

async fn nuke_command(c: &Call<'_>, o: &mut Outcome) {
    let b = c.b();
    let login = c.login().to_string();
    if login.is_empty() {
        o.err(t_args("rs-slash-dispatch-no-active-channel", &[("cmd", FluentValue::from("nuke"))]));
        return;
    }
    if !is_moderator_of(c.ctx) {
        o.err(t_args("rs-slash-dispatch-mod-only", &[("cmd", FluentValue::from("nuke"))]));
        return;
    }
    let raw = c.from(0);
    if raw.trim().eq_ignore_ascii_case("stop") {
        let stopped = nuke::stop(&login);
        if stopped > 0 {
            o.ok(t_args("rs-slash-dispatch-nuke-stopped", &[("count", FluentValue::from(stopped as i64))]));
        } else {
            o.info(t("rs-slash-dispatch-nuke-nothing-running"));
        }
        return;
    }
    let parsed = match nuke::parse_nuke_args(&raw) {
        Ok(p) => p,
        Err(e) => {
            o.err(e);
            return;
        }
    };
    if !b.is_open(&login).await {
        o.say(t("rs-slash-dispatch-nuke-no-chat"));
        o.ok(t_args(
            "rs-slash-dispatch-nuke-summary",
            &[("messages", FluentValue::from(0_i64)), ("users", FluentValue::from(0_i64))],
        ));
        return;
    }
    let now = b.now_ms();
    let entries = b.history(&login, now - parsed.past_seconds as i64 * 1000);
    let (matched, affected) = nuke::sweep(&entries, &parsed, now - parsed.past_seconds as i64 * 1000);
    let reason = nuke::reason_from(&b.settings());
    let action = parsed.action;
    let calls = affected.iter().map(|a| {
        let reason = reason.clone();
        let id = c.id().to_string();
        async move {
            let results: Vec<Result<Value, String>> = match action {
                nuke::NukeAction::Delete => {
                    let mut out = Vec::new();
                    for m in &a.message_ids {
                        out.push(b.invoke("delete_chat_message", json!({ "broadcasterId": id, "messageId": m })).await);
                    }
                    out
                }
                nuke::NukeAction::Ban => vec![
                    b.invoke("ban_user", json!({ "broadcasterId": id, "targetUserId": a.user_id, "duration": null, "reason": reason }))
                        .await,
                ],
                nuke::NukeAction::Timeout(s) => vec![
                    b.invoke("ban_user", json!({ "broadcasterId": id, "targetUserId": a.user_id, "duration": s, "reason": reason }))
                        .await,
                ],
            };
            let failure = results.into_iter().find_map(Result::err);
            if let Some(e) = &failure {
                log::warn!("[nuke] action failed for {}: {e}", a.username);
            }
            failure
        }
    });
    // Each user's first failure, so the toast never reads as a clean sweep when it was not.
    let failures: Vec<String> = futures::future::join_all(calls).await.into_iter().flatten().collect();
    let users = affected.len();
    let record = nuke::remember(&login, c.id(), &parsed, affected, now);
    if parsed.future_seconds > 0 {
        let backend = c.ctx.b.clone();
        let channel = login.clone();
        let secs = parsed.future_seconds;
        let task = tauri::async_runtime::spawn(async move {
            tokio::time::sleep(std::time::Duration::from_secs(secs)).await;
            if let Some((source, extra)) = nuke::close(&channel, record) {
                backend.post_notice(&channel, nuke::closed_line(&source, extra)).await;
            }
        });
        nuke::set_closer(record, task);
    }
    o.say(nuke::ran_line(&parsed, matched, users));
    match failures.first() {
        None => o.ok(t_args(
            "rs-slash-dispatch-nuke-summary",
            &[("messages", FluentValue::from(matched as i64)), ("users", FluentValue::from(users as i64))],
        )),
        Some(first) => o.err(t_args(
            "rs-slash-dispatch-nuke-failed",
            &[
                ("failed", FluentValue::from(failures.len() as i64)),
                ("users", FluentValue::from(users as i64)),
                ("error", FluentValue::from(first.as_str())),
            ],
        )),
    }
}

/// The extended commands that work in any platform's chat.
pub const PLATFORM_NEUTRAL: &[&str] = &[
    "help", "copy", "echo", "say", "tts", "shrug", "lurk", "squishy", "barrelroll", "party", "exporttext", "openfile",
    "proc", "screenshot", "setting", "timer", "chain", "foreach", "debug-env", "debug-chat", "debug-eventsub",
    "debug-logs", "debug-logging", "openstreamhighlights", "song", "songs", "favorite", "unfavorite",
    "automations", "afk", "back", "localmod", "localmodoff", "localsub", "localsuboff", "localascii",
    "localasciioff", "localr9k", "localr9koff",
];

const SQUISHY: &str =
    "notsquishY WHEN YOU NEED HIM notsquishY IN A JIFFY notsquishY USE THIS EMOTE notsquishY TO SUMMON SQUISHY notsquishY";

/// How many chats the automations keep joined, when any (None otherwise or
/// when the status cannot be read).
async fn automations_kept(b: &dyn Backend) -> Option<usize> {
    let status = b.invoke("automations_status", json!({})).await.ok()?;
    let kept = status["chats_kept"].as_array()?.len();
    (kept > 0).then_some(kept)
}

/// The words for `/automations` with no argument.
fn automations_status_line(status: &Value) -> String {
    let run = t(match status["run"].as_str() {
        Some("on") => "rs-slash-dispatch-automations-on",
        Some("test") => "rs-slash-dispatch-automations-test",
        _ => "rs-slash-dispatch-automations-off",
    });
    let away = status["away"]["message"]
        .as_str()
        .map(|message| t_args("rs-slash-dispatch-away-with-message", &[("message", FluentValue::from(message))]));
    let kept = status["chats_kept"]
        .as_array()
        .filter(|k| !k.is_empty())
        .map(|k| t_args("rs-slash-dispatch-automations-kept", &[("count", FluentValue::from(k.len() as i64))]));
    match (away, kept) {
        (None, None) => run,
        (Some(b), None) | (None, Some(b)) => t_args(
            "rs-slash-dispatch-status-pair",
            &[("a", FluentValue::from(run.as_str())), ("b", FluentValue::from(b.as_str()))],
        ),
        (Some(b), Some(c)) => t_args(
            "rs-slash-dispatch-status-triple",
            &[
                ("a", FluentValue::from(run.as_str())),
                ("b", FluentValue::from(b.as_str())),
                ("c", FluentValue::from(c.as_str())),
            ],
        ),
    }
}

/// `/automations [off|test|on]`.
async fn automations_command(c: &Call<'_>, o: &mut Outcome) -> Result<(), String> {
    let b = c.b();
    match c.arg(0).to_lowercase().as_str() {
        "" => {
            let status = b.invoke("automations_status", json!({})).await?;
            o.say(automations_status_line(&status));
        }
        word @ ("off" | "test" | "on") => {
            b.invoke("automations_set_run", json!({ "state": word })).await?;
            o.ok(t(match word {
                "off" => "rs-slash-dispatch-automations-off",
                "test" => "rs-slash-dispatch-automations-test",
                _ => "rs-slash-dispatch-automations-on",
            }));
        }
        _ => ext_usage(o, "automations", "/automations [off|test|on]"),
    }
    Ok(())
}

/// The table's usage line for an extended command.
fn ext_usage(o: &mut Outcome, command: &str, fallback: &str) {
    let usage = find_builtin(command).map(|d| d.usage).unwrap_or(fallback);
    o.info(t_args("rs-slash-dispatch-usage", &[("usage", FluentValue::from(usage))]));
}

/// A script command's lines (`script_steps`), or its refusal said in the outcome.
fn script_or_refuse(o: &mut Outcome, command: &str, rest: &str) -> Option<Vec<String>> {
    match script_steps(command, rest)? {
        Ok(lines) => Some(lines),
        Err(ScriptRefusal::Usage(usage)) => {
            ext_usage(o, command, usage);
            None
        }
        Err(ScriptRefusal::Err(why)) => {
            o.err(why);
            None
        }
    }
}

/// One Stream manager action through the door the Manage channel window uses,
/// so a typed command and a press get the same rules and words.
async fn manager_act(c: &Call<'_>, o: &mut Outcome, action: Value) -> Result<(), String> {
    let answer = match c
        .b()
        .invoke("stream_manager_act", json!({ "channelId": c.id(), "channelLogin": c.login(), "action": action }))
        .await
    {
        Ok(a) => a,
        // Rust's own words, as the window shows them.
        Err(why) => {
            o.err(why);
            return Ok(());
        }
    };
    let message = answer["message"].as_str().unwrap_or_default().to_string();
    if answer["ok"].as_bool().unwrap_or(false) {
        o.ok(message);
    } else {
        o.err(message);
    }
    Ok(())
}

/// A typed command changed something an open Stream manager shows: it reads
/// again. Never fails the command.
async fn manager_changed(c: &Call<'_>) {
    if !c.id().is_empty() {
        let _ = c.b().invoke("stream_manager_publish", json!({ "channelId": c.id() })).await;
    }
}

/// The category `/setgame` names among the search results: the one whose
/// name is the same in any case, else why not, with the closest few.
pub fn pick_category(found: &Value, name: &str) -> Result<Value, String> {
    let rows = found.as_array().map(Vec::as_slice).unwrap_or_default();
    let wanted = name.trim();
    if let Some(row) = rows.iter().find(|r| r["name"].as_str().is_some_and(|n| n.trim().eq_ignore_ascii_case(wanted))) {
        return Ok(json!({
            "id": row["id"].as_str().unwrap_or_default(),
            "name": row["name"].as_str().unwrap_or_default(),
            "box_art_url": row["box_art_url"].as_str().unwrap_or_default(),
        }));
    }
    let near: Vec<&str> = rows.iter().filter_map(|r| r["name"].as_str()).take(3).collect();
    if near.is_empty() {
        Err(t_args("rs-slash-dispatch-category-not-found", &[("name", FluentValue::from(wanted))]))
    } else {
        Err(t_args(
            "rs-slash-dispatch-category-not-found-suggest",
            &[("name", FluentValue::from(wanted)), ("suggestions", FluentValue::from(near.join(", ")))],
        ))
    }
}

fn need_channel(c: &Call<'_>, o: &mut Outcome) -> bool {
    if !c.id().is_empty() && !c.login().is_empty() {
        return true;
    }
    o.err(t_args("rs-slash-dispatch-open-channel-for-cmd", &[("cmd", FluentValue::from(c.typed))]));
    false
}

fn need_staff(c: &Call<'_>, o: &mut Outcome) -> bool {
    if is_broadcaster_of(c.ctx) || is_moderator_of(c.ctx) {
        return true;
    }
    o.err(t_args("rs-slash-dispatch-staff-only", &[("cmd", FluentValue::from(c.typed))]));
    false
}

fn need_broadcaster(c: &Call<'_>, o: &mut Outcome) -> bool {
    if is_broadcaster_of(c.ctx) {
        return true;
    }
    o.err(t_args("rs-slash-dispatch-broadcaster-only", &[("cmd", FluentValue::from(c.typed))]));
    false
}

fn as_lines(v: Value) -> Vec<String> {
    match v {
        Value::Array(a) => a.into_iter().map(|l| l.as_str().map(str::to_string).unwrap_or_else(|| l.to_string())).collect(),
        Value::String(s) => vec![s],
        Value::Null => vec![],
        other => vec![other.to_string()],
    }
}

/// The CSS color names a browser accepts.
const CSS_COLORS: &[&str] = &[
    "aliceblue", "antiquewhite", "aqua", "aquamarine", "azure", "beige", "bisque", "black", "blanchedalmond", "blue",
    "blueviolet", "brown", "burlywood", "cadetblue", "chartreuse", "chocolate", "coral", "cornflowerblue", "cornsilk",
    "crimson", "cyan", "darkblue", "darkcyan", "darkgoldenrod", "darkgray", "darkgreen", "darkgrey", "darkkhaki",
    "darkmagenta", "darkolivegreen", "darkorange", "darkorchid", "darkred", "darksalmon", "darkseagreen",
    "darkslateblue", "darkslategray", "darkslategrey", "darkturquoise", "darkviolet", "deeppink", "deepskyblue",
    "dimgray", "dimgrey", "dodgerblue", "firebrick", "floralwhite", "forestgreen", "fuchsia", "gainsboro",
    "ghostwhite", "gold", "goldenrod", "gray", "green", "greenyellow", "grey", "honeydew", "hotpink", "indianred",
    "indigo", "ivory", "khaki", "lavender", "lavenderblush", "lawngreen", "lemonchiffon", "lightblue", "lightcoral",
    "lightcyan", "lightgoldenrodyellow", "lightgray", "lightgreen", "lightgrey", "lightpink", "lightsalmon",
    "lightseagreen", "lightskyblue", "lightslategray", "lightslategrey", "lightsteelblue", "lightyellow", "lime",
    "limegreen", "linen", "magenta", "maroon", "mediumaquamarine", "mediumblue", "mediumorchid", "mediumpurple",
    "mediumseagreen", "mediumslateblue", "mediumspringgreen", "mediumturquoise", "mediumvioletred", "midnightblue",
    "mintcream", "mistyrose", "moccasin", "navajowhite", "navy", "oldlace", "olive", "olivedrab", "orange",
    "orangered", "orchid", "palegoldenrod", "palegreen", "paleturquoise", "palevioletred", "papayawhip", "peachpuff",
    "peru", "pink", "plum", "powderblue", "purple", "rebeccapurple", "red", "rosybrown", "royalblue", "saddlebrown",
    "salmon", "sandybrown", "seagreen", "seashell", "sienna", "silver", "skyblue", "slateblue", "slategray",
    "slategrey", "snow", "springgreen", "steelblue", "tan", "teal", "thistle", "tomato", "transparent", "turquoise",
    "violet", "wheat", "white", "whitesmoke", "yellow", "yellowgreen",
];

/// Whether `/setcolor` can use `value` as a name color.
pub fn is_color(value: &str) -> bool {
    let v = value.trim().to_ascii_lowercase();
    let hex = v.strip_prefix('#').unwrap_or(&v);
    if hex.len() == 6 && hex.chars().all(|c| c.is_ascii_hexdigit()) {
        return true;
    }
    if let Some(h) = v.strip_prefix('#') {
        if matches!(h.len(), 3 | 4 | 8) && h.chars().all(|c| c.is_ascii_hexdigit()) {
            return true;
        }
    }
    if ["rgb(", "rgba(", "hsl(", "hsla(", "hwb(", "lab(", "lch(", "oklab(", "oklch("].iter().any(|p| v.starts_with(p)) && v.ends_with(')') {
        return true;
    }
    CSS_COLORS.contains(&v.as_str())
}

fn is_off_word(v: &str) -> bool {
    matches!(v.to_ascii_lowercase().as_str(), "off" | "none" | "reset" | "clear")
}

/// The commands added after the original table. Ok(false) means "not mine".
async fn extended(c: &Call<'_>, o: &mut Outcome) -> Result<bool, String> {
    let b = c.b();
    let id = c.id().to_string();
    let login = c.login().to_string();
    let lines = |cmd: &'static str, args: Value| async move { b.invoke(cmd, args).await.map(as_lines) };
    match c.command {
        "help" => o.say_all(help_lines(c.args.first().copied(), c.ctx.platform.phone())),
        "vote" => {
            if !need_channel(c, o) {
                return Ok(true);
            }
            if c.rest.is_empty() {
                ext_usage(o, "vote", "/vote <number or option>");
                return Ok(true);
            }
            match b.invoke("slash_vote", json!({ "channelId": id, "choice": c.rest })).await {
                Ok(v) => o.say_all(as_lines(v)),
                Err(e) => o.err(e),
            }
        }
        "gift" => {
            if !need_channel(c, o) {
                return Ok(true);
            }
            if is_broadcaster_of(c.ctx) {
                o.info(t("rs-slash-dispatch-gift-own-channel"));
                return Ok(true);
            }
            let qty = js_parse_int(c.arg(0)).filter(|q| *q > 0);
            b.invoke(
                "open_subscribe_window",
                json!({
                    "channelLogin": login,
                    "title": t_args("rs-slash-dispatch-gift-title", &[("channel", FluentValue::from(login.as_str()))]),
                    "provider": "twitch"
                }),
            )
            .await?;
            o.say(match qty {
                Some(q) => t_args(
                    "rs-slash-dispatch-gift-opened-qty",
                    &[("channel", FluentValue::from(login.as_str())), ("count", FluentValue::from(q))],
                ),
                None => t_args("rs-slash-dispatch-gift-opened", &[("channel", FluentValue::from(login.as_str()))]),
            });
        }
        "rules" | "follows" | "viewers" | "founders" => {
            let channel = Some(clean_login(c.arg(0))).filter(|s| !s.is_empty()).unwrap_or_else(|| login.clone());
            if channel.is_empty() {
                o.err(t_args("rs-slash-dispatch-open-channel-for-cmd", &[("cmd", FluentValue::from(c.command))]));
                return Ok(true);
            }
            let cmd = match c.command {
                "rules" => "slash_chat_rules",
                "follows" => "slash_follower_count",
                "viewers" => "slash_viewer_count",
                _ => "slash_founders",
            };
            o.say_all(lines(cmd, json!({ "channel": channel })).await?);
        }
        "followage" => {
            let a = clean_login(c.arg(0));
            let second = clean_login(c.arg(1));
            let channel = if second.is_empty() { login.clone() } else { second };
            if channel.is_empty() {
                o.err(t_args("rs-slash-dispatch-open-channel-for-cmd", &[("cmd", FluentValue::from("followage"))]));
                return Ok(true);
            }
            o.say_all(lines("slash_followage", json!({ "channel": channel, "user": opt(&a) })).await?);
        }
        "accountage" => {
            let typed_user = clean_login(c.arg(0));
            let user = if typed_user.is_empty() { b.me().map(|m| m.login.to_lowercase()).unwrap_or_default() } else { typed_user };
            if user.is_empty() {
                o.info(t_args("rs-slash-dispatch-usage", &[("usage", FluentValue::from("/accountage <user>"))]));
                return Ok(true);
            }
            o.say_all(lines("slash_account_age", json!({ "user": user })).await?);
        }
        "namehistory" => {
            let user = clean_login(c.arg(0));
            if user.is_empty() {
                ext_usage(o, "namehistory", "/namehistory <user>");
                return Ok(true);
            }
            o.say_all(lines("slash_name_history", json!({ "user": user })).await?);
        }
        "logs" => {
            let who = clean_login(c.arg(0));
            if who.is_empty() {
                ext_usage(o, "logs", "/logs <user>");
                return Ok(true);
            }
            if login.is_empty() {
                o.err(t_args("rs-slash-dispatch-open-channel-for-cmd", &[("cmd", FluentValue::from("logs"))]));
                return Ok(true);
            }
            o.say_all(lines("slash_recent_messages", json!({ "channel": login, "login": who, "limit": 10 })).await?);
        }
        "reply" => {
            let who = clean_login(c.arg(0));
            let text = c.from(1).trim().to_string();
            if who.is_empty() || text.is_empty() {
                ext_usage(o, "reply", "/reply <@user> <message>");
                return Ok(true);
            }
            if !need_channel(c, o) {
                return Ok(true);
            }
            let hit = b.invoke("slash_last_message", json!({ "channel": login, "login": who })).await?;
            let Some(parent) = hit["id"].as_str().filter(|s| !s.is_empty()).map(str::to_string) else {
                o.err(t_args("rs-slash-dispatch-reply-no-recent", &[("user", FluentValue::from(who.as_str()))]));
                return Ok(true);
            };
            if b.me().is_none() {
                o.err(t("rs-slash-dispatch-sign-in-to-reply"));
                return Ok(true);
            }
            o.send = Some(text);
            o.reply_to = Some(parent);
        }
        "redeem" => {
            if need_channel(c, o) {
                o.ui = Some(Ui::OpenChannelPoints { channel: login.clone() });
            }
        }
        "copy" => {
            if c.rest.is_empty() {
                ext_usage(o, "copy", "/copy <text>");
                return Ok(true);
            }
            b.invoke("copy_text", json!({ "text": c.rest })).await?;
            o.ok(t("common-copied"));
        }
        "unignore" => {
            let target = clean_login(c.arg(0));
            if target.is_empty() {
                ext_usage(o, "unignore", "/unignore <user>");
                return Ok(true);
            }
            b.invoke("set_chat_user_hidden", json!({ "name": target, "channelKey": null, "hidden": false })).await?;
            o.say(t_args("rs-slash-dispatch-unignore-done", &[("user", FluentValue::from(target.as_str()))]));
        }
        "join" => {
            let who = clean_login(c.arg(0));
            if who.is_empty() {
                ext_usage(o, "join", "/join <channel>");
                return Ok(true);
            }
            let user = match user_or_why(
                b,
                &who,
                t_args("rs-slash-dispatch-no-twitch-channel", &[("channel", FluentValue::from(who.as_str()))]),
            )
            .await
            {
                Ok(user) => user,
                Err(why) => {
                    o.err(why);
                    return Ok(true);
                }
            };
            let shown = if user.display_name.is_empty() { user.login.clone() } else { user.display_name.clone() };
            o.ui = Some(Ui::DockJoin { login: user.login, channel_id: user.id, display_name: shown.clone(), avatar_url: user.avatar });
            o.ok(t_args("rs-slash-dispatch-joined-dock", &[("channel", FluentValue::from(shown.as_str()))]));
        }
        "part" => {
            let who = clean_login(c.arg(0));
            o.ui = Some(Ui::DockPart { login: if who.is_empty() { login.clone() } else { who } });
        }
        "reconnect" => {
            if login.is_empty() {
                o.err(t_args("rs-slash-dispatch-open-channel-for-cmd", &[("cmd", FluentValue::from("reconnect"))]));
                return Ok(true);
            }
            // The refresh empties this chat, so the notice comes after it.
            o.info(t("rs-slash-dispatch-reconnecting"));
            o.ui = Some(Ui::ReloadChat);
            o.say(t("rs-slash-dispatch-reconnected"));
        }
        "echo" => {
            if c.rest.is_empty() {
                ext_usage(o, "echo", "/echo <text>");
                return Ok(true);
            }
            o.say(c.rest);
        }
        "say" => {
            if c.rest.is_empty() {
                ext_usage(o, "say", "/say <text>");
                return Ok(true);
            }
            o.send = Some(c.rest.to_string());
        }
        "search" => o.ui = Some(Ui::OpenSearch),
        "setcolor" => {
            let who = clean_login(c.arg(0));
            let value = c.arg(1).trim().to_string();
            if who.is_empty() || value.is_empty() {
                ext_usage(o, "setcolor", "/setcolor <user> <color|off>");
                return Ok(true);
            }
            let user = match user_or_why(
                b,
                &who,
                t_args("rs-slash-dispatch-no-twitch-user", &[("user", FluentValue::from(who.as_str()))]),
            )
            .await
            {
                Ok(user) => user,
                Err(why) => {
                    o.err(why);
                    return Ok(true);
                }
            };
            let off = is_off_word(&value);
            if !off && !is_color(&value) {
                o.err(t_args("rs-slash-dispatch-invalid-color", &[("value", FluentValue::from(value.as_str()))]));
                return Ok(true);
            }
            let color = if off {
                None
            } else if value.len() == 6 && value.chars().all(|ch| ch.is_ascii_hexdigit()) {
                Some(format!("#{value}"))
            } else {
                Some(value.clone())
            };
            b.invoke(
                "set_chat_user_override",
                json!({ "userId": user.id, "username": user.login, "field": "color", "value": color }),
            )
            .await?;
            o.say(match color {
                None => t_args("rs-slash-dispatch-setcolor-reset", &[("user", FluentValue::from(user.display_name.as_str()))]),
                Some(col) => t_args(
                    "rs-slash-dispatch-setcolor-set",
                    &[("user", FluentValue::from(user.display_name.as_str())), ("color", FluentValue::from(col.as_str()))],
                ),
            });
        }
        "setname" => {
            let who = clean_login(c.arg(0));
            let nickname = c.from(1).trim().to_string();
            if who.is_empty() || nickname.is_empty() {
                ext_usage(o, "setname", "/setname <user> <nickname|off>");
                return Ok(true);
            }
            let user = match user_or_why(
                b,
                &who,
                t_args("rs-slash-dispatch-no-twitch-user", &[("user", FluentValue::from(who.as_str()))]),
            )
            .await
            {
                Ok(user) => user,
                Err(why) => {
                    o.err(why);
                    return Ok(true);
                }
            };
            let off = is_off_word(&nickname);
            b.invoke(
                "set_chat_user_override",
                json!({ "userId": user.id, "username": user.login, "field": "nickname", "value": if off { Value::Null } else { json!(nickname) } }),
            )
            .await?;
            o.say(if off {
                t_args("rs-slash-dispatch-setname-reset", &[("user", FluentValue::from(user.display_name.as_str()))])
            } else {
                t_args(
                    "rs-slash-dispatch-setname-set",
                    &[("user", FluentValue::from(user.display_name.as_str())), ("nickname", FluentValue::from(nickname.as_str()))],
                )
            });
        }
        "addstreamhighlight" => {
            if login.is_empty() {
                o.err(t_args("rs-slash-dispatch-open-channel-for-cmd", &[("cmd", FluentValue::from("addstreamhighlight"))]));
                return Ok(true);
            }
            o.say_all(lines("slash_add_stream_highlight", json!({ "channel": login, "comment": opt(c.rest) })).await?);
        }
        "openstreamhighlights" => {
            b.invoke("slash_open_stream_highlights", json!({})).await?;
        }
        "favorite" | "unfavorite" => favorite(c, o, c.command == "favorite").await?,
        "tts" => {
            if c.rest.is_empty() {
                ext_usage(o, "tts", "/tts <text>");
                return Ok(true);
            }
            o.ui = Some(Ui::Speak { text: c.rest.to_string() });
        }
        "screenshot" => o.ui = Some(Ui::Screenshot),
        "7tv" => {
            let verb = c.arg(0).to_lowercase();
            seventv(c, o, &verb, 1, "/7tv").await?;
        }
        "add" => seventv(c, o, "add", 0, "/add").await?,
        "remove" => seventv(c, o, "remove", 0, "/remove").await?,
        "alias" => seventv(c, o, "alias", 0, "/alias").await?,
        "emoteinfo" => {
            if login.is_empty() {
                o.err(t("rs-slash-dispatch-open-channel-first"));
                return Ok(true);
            }
            let counts = match b.invoke("emote_counts", json!({ "channel": login, "channelId": opt(&id) })).await {
                Ok(counts) => counts,
                Err(e) => {
                    o.err(t_args("rs-slash-dispatch-emoteinfo-failed", &[("error", FluentValue::from(e.as_str()))]));
                    return Ok(true);
                }
            };
            if !counts.is_object() {
                o.say(t("rs-slash-dispatch-emoteinfo-not-loaded"));
                return Ok(true);
            }
            let providers: &[(&str, &str, &str)] = &[
                ("twitchemotes", "twitch", "Twitch"),
                ("bttv", "bttv", "BTTV"),
                ("bttvemotes", "bttv", "BTTV"),
                ("seventv", "7tv", "7TV"),
                ("ffz", "ffz", "FFZ"),
                ("ffzglobal", "ffz", "FFZ"),
            ];
            let pick = |name: &str| providers.iter().find(|(n, _, _)| *n == name).map(|(_, k, l)| (*k, *l));
            let only = pick(c.typed).or_else(|| pick(&clean_login(c.arg(0))));
            let rows: Vec<(&str, &str)> = match only {
                Some(one) => vec![one],
                None => vec![("twitch", "Twitch"), ("bttv", "BTTV"), ("7tv", "7TV"), ("ffz", "FFZ")],
            };
            let parts: Vec<String> = rows
                .iter()
                .map(|(k, l)| format!("{l} {}", crate::services::slash_commands::group(counts[*k].as_i64().unwrap_or(0))))
                .collect();
            o.say(t_args(
                "rs-slash-dispatch-emoteinfo-loaded",
                &[("channel", FluentValue::from(login.as_str())), ("counts", FluentValue::from(parts.join(", ")))],
            ));
        }
        "streamlink" => {
            if login.is_empty() {
                o.err(t_args("rs-slash-dispatch-open-channel-for-cmd", &[("cmd", FluentValue::from("streamlink"))]));
                return Ok(true);
            }
            o.say_all(lines("slash_open_streamlink", json!({ "channel": login, "quality": opt(c.arg(0)) })).await?);
        }
        "raw" => {
            if c.rest.is_empty() {
                ext_usage(o, "raw", "/raw <IRC line>");
                return Ok(true);
            }
            b.invoke("slash_send_raw_irc", json!({ "line": c.rest })).await?;
            o.say(t_args("rs-slash-dispatch-raw-sent", &[("line", FluentValue::from(c.rest))]));
        }
        "fakemsg" => {
            if c.rest.is_empty() {
                ext_usage(o, "fakemsg", "/fakemsg <IRC PRIVMSG line>");
                return Ok(true);
            }
            b.invoke("slash_inject_fake_message", json!({ "line": c.rest })).await?;
        }
        "debug-env" => {
            let text = |cmd: &'static str| async move {
                b.invoke(cmd, json!({})).await.ok().and_then(|v| v.as_str().map(str::to_string)).unwrap_or_else(|| "?".to_string())
            };
            let (version, system, settings_dir, log_dir) =
                (text("get_app_version").await, text("get_system_info").await, text("get_settings_dir").await, text("get_chat_log_dir").await);
            o.say(t_args(
                if dev_build() { "rs-slash-dispatch-debug-env-dev" } else { "rs-slash-dispatch-debug-env-release" },
                &[("version", FluentValue::from(version.as_str())), ("system", FluentValue::from(system.as_str()))],
            ));
            o.say(t_args("rs-slash-dispatch-debug-env-settings", &[("path", FluentValue::from(settings_dir.as_str()))]));
            o.say(t_args("rs-slash-dispatch-debug-env-chat-logs", &[("path", FluentValue::from(log_dir.as_str()))]));
        }
        "debug-chat" => {
            let log = as_lines(b.invoke("get_chat_lifecycle_log", json!({})).await?);
            let tail: Vec<String> = log.iter().skip(log.len().saturating_sub(8)).cloned().collect();
            if tail.is_empty() {
                o.say(t("rs-slash-dispatch-debug-chat-empty"));
            } else {
                o.say(t("rs-slash-dispatch-debug-chat-header"));
                o.say_all(tail);
            }
        }
        "debug-eventsub" => {
            let connected = b.invoke("is_eventsub_connected", json!({})).await.ok().and_then(|v| v.as_bool()).unwrap_or(false);
            let session = b.invoke("get_eventsub_session_id", json!({})).await.ok().and_then(|v| v.as_str().map(str::to_string));
            o.say(if connected {
                match session {
                    Some(id) => t_args("rs-slash-dispatch-debug-eventsub-connected", &[("session", FluentValue::from(id.as_str()))]),
                    None => t("rs-slash-dispatch-debug-eventsub-connected-unknown"),
                }
            } else {
                t("rs-slash-dispatch-debug-eventsub-disconnected")
            });
        }
        "debug-logs" => {
            b.invoke("open_logs_folder", json!({})).await?;
        }
        "debug-logging" => {
            let v = c.arg(0).to_lowercase();
            if v != "on" && v != "off" {
                ext_usage(o, "debug-logging", "/debug-logging <on|off>");
                return Ok(true);
            }
            b.invoke("patch_settings", json!({ "patch": { "error_reporting_enabled": v == "on" } })).await?;
            o.say(t(if v == "on" { "rs-slash-dispatch-debug-logging-on" } else { "rs-slash-dispatch-debug-logging-off" }));
        }
        "debug-limits" => {
            if login.is_empty() {
                o.err(t("rs-slash-dispatch-open-channel-first"));
                return Ok(true);
            }
            let bud = b.invoke("chat_send_budget", json!({ "channel": login })).await?;
            let slow = bud["slow_seconds"].as_u64().unwrap_or(0);
            let role_raw = bud["role"].as_str().unwrap_or("viewer");
            let role = match role_raw {
                "broadcaster" => t("rs-slash-dispatch-role-broadcaster"),
                "moderator" => t("rs-slash-dispatch-role-moderator"),
                "vip" => t("rs-slash-dispatch-role-vip"),
                "viewer" => t("rs-slash-dispatch-role-viewer"),
                other => other.to_string(),
            };
            let per_window = bud["per_window"].to_string();
            let window_seconds = bud["window_seconds"].to_string();
            let used = bud["used_in_window"].to_string();
            let spacing_ms = bud["spacing_ms"].to_string();
            o.say(if slow > 0 {
                t_args(
                    "rs-slash-dispatch-debug-limits-slow",
                    &[
                        ("role", FluentValue::from(role.as_str())),
                        ("per_window", FluentValue::from(per_window.as_str())),
                        ("window_seconds", FluentValue::from(window_seconds.as_str())),
                        ("used", FluentValue::from(used.as_str())),
                        ("spacing_ms", FluentValue::from(spacing_ms.as_str())),
                        ("slow_seconds", FluentValue::from(slow as i64)),
                    ],
                )
            } else {
                t_args(
                    "rs-slash-dispatch-debug-limits",
                    &[
                        ("role", FluentValue::from(role.as_str())),
                        ("per_window", FluentValue::from(per_window.as_str())),
                        ("window_seconds", FluentValue::from(window_seconds.as_str())),
                        ("used", FluentValue::from(used.as_str())),
                        ("spacing_ms", FluentValue::from(spacing_ms.as_str())),
                    ],
                )
            });
        }
        "setting" => setting(c, o).await?,
        "proc" => {
            if c.rest.is_empty() {
                ext_usage(o, "proc", "/proc <program> [arguments]");
                return Ok(true);
            }
            o.say_all(lines("slash_run_program", json!({ "commandLine": c.rest })).await?);
        }
        "exporttext" => {
            let file = c.arg(0);
            let text = c.from(1);
            if file.is_empty() || text.trim().is_empty() {
                ext_usage(o, "exporttext", "/exporttext <file> <text>");
                return Ok(true);
            }
            let path = b.invoke("slash_export_text", json!({ "file": file, "text": text })).await?;
            o.say(t_args("rs-slash-dispatch-exporttext-added", &[("path", FluentValue::from(path.as_str().unwrap_or("")))]));
        }
        "openfile" => {
            b.invoke("slash_open_export", json!({ "file": opt(c.arg(0)) })).await?;
        }
        "timer" => timer(c, o),
        "automations" => automations_command(c, o).await?,
        "afk" => {
            let away = b.invoke("automations_set_away", json!({ "message": c.rest })).await?;
            o.ok(match away["message"].as_str().filter(|m| !m.is_empty()) {
                Some(m) => t_args("rs-slash-dispatch-away-with-message", &[("message", FluentValue::from(m))]),
                None => t("rs-slash-dispatch-away"),
            });
        }
        "back" => {
            b.invoke("automations_set_away", json!({ "message": Value::Null })).await?;
            o.ok(t("rs-slash-dispatch-back"));
        }
        "runin" => {
            let who = clean_login(c.arg(0));
            let line = c.from(1).trim().to_string();
            if who.is_empty() || line.is_empty() {
                ext_usage(o, "runin", "/runin <channel> <command or message>");
                return Ok(true);
            }
            if c.depth >= MAX_SCRIPT_DEPTH {
                o.err(t("rs-slash-dispatch-script-max-depth"));
                return Ok(true);
            }
            let user = match user_or_why(
                b,
                &who,
                t_args("rs-slash-dispatch-no-twitch-channel", &[("channel", FluentValue::from(who.as_str()))]),
            )
            .await
            {
                Ok(user) => user,
                Err(why) => {
                    o.err(why);
                    return Ok(true);
                }
            };
            let there = Ctx {
                b: c.ctx.b.clone(),
                channel: user.login.to_lowercase(),
                broadcaster_id: user.id,
                platform: c.ctx.platform,
                account_id: c.ctx.account_id.clone(),
            };
            let s = run_script_line(there, line, c.depth + 1).await;
            merge(o, s);
        }
        "foreach" => {
            let Some(lines) = script_or_refuse(o, "foreach", c.rest) else { return Ok(true) };
            if c.depth >= MAX_SCRIPT_DEPTH {
                o.err(t("rs-slash-dispatch-script-max-depth"));
                return Ok(true);
            }
            for line in lines {
                let s = run_script_line(c.ctx.clone(), line, c.depth + 1).await;
                merge(o, s);
            }
        }
        "chain" => {
            let Some(steps) = script_or_refuse(o, "chain", c.rest) else { return Ok(true) };
            if c.depth >= MAX_SCRIPT_DEPTH {
                o.err(t("rs-slash-dispatch-script-max-depth"));
                return Ok(true);
            }
            for step in steps {
                let s = run_script_line(c.ctx.clone(), step, c.depth + 1).await;
                merge(o, s);
            }
        }
        "shrug" => {
            let shrug = "¯\\_(ツ)_/¯";
            o.send = Some(if c.rest.is_empty() { shrug.to_string() } else { format!("{} {shrug}", c.rest) });
        }
        "lurk" => {
            // A random line. /me is Twitch's; Kick and YouTube would post it as
            // the letters "/me".
            o.send = Some(crate::services::slash_commands::lurk(Some(c.rest), !login.contains(':')));
        }
        "squishy" => o.send = Some(SQUISHY.to_string()),
        "barrelroll" | "party" => o.ui = Some(Ui::WindowEffect { effect: c.command.to_string() }),
        "localmod" | "localmodoff" | "localsub" | "localsuboff" | "localascii" | "localasciioff" | "localr9k" | "localr9koff" => {
            if login.is_empty() {
                o.err(t("rs-slash-dispatch-open-channel-first"));
                return Ok(true);
            }
            let (view, on, notice) = match c.command {
                "localmod" => ("mod", true, t("rs-slash-dispatch-local-mod-on")),
                "localmodoff" => ("mod", false, t("rs-slash-dispatch-local-mod-off")),
                "localsub" => ("sub", true, t("rs-slash-dispatch-local-sub-on")),
                "localsuboff" => ("sub", false, t("rs-slash-dispatch-local-sub-off")),
                "localascii" => ("ascii", true, t("rs-slash-dispatch-local-ascii-on")),
                "localasciioff" => ("ascii", false, t("rs-slash-dispatch-local-ascii-off")),
                "localr9k" => ("r9k", true, t("rs-slash-dispatch-local-r9k-on")),
                _ => ("r9k", false, t("rs-slash-dispatch-local-r9k-off")),
            };
            o.ui = Some(Ui::LocalView { view: view.to_string(), on });
            o.say(notice);
        }
        "purge" => {
            let who = clean_login(c.arg(0));
            if who.is_empty() {
                ext_usage(o, "purge", "/purge <user> [reason]");
                return Ok(true);
            }
            if !need_channel(c, o) || !need_staff(c, o) {
                return Ok(true);
            }
            let user = match user_or_why(
                b,
                &who,
                t_args("rs-slash-dispatch-no-twitch-user", &[("user", FluentValue::from(who.as_str()))]),
            )
            .await
            {
                Ok(user) => user,
                Err(why) => {
                    o.err(why);
                    return Ok(true);
                }
            };
            let reason = c.from(1).trim().to_string();
            b.invoke("ban_user", json!({ "broadcasterId": id, "targetUserId": user.id, "duration": 1, "reason": opt(&reason) }))
                .await?;
            o.ok(t_args("rs-slash-dispatch-purged", &[("user", FluentValue::from(user.display_name.as_str()))]));
        }
        "delete" => {
            if c.arg(0).is_empty() {
                ext_usage(o, "delete", "/delete <message id | @user>");
                return Ok(true);
            }
            if !need_channel(c, o) || !need_staff(c, o) {
                return Ok(true);
            }
            let done = b.invoke("slash_delete_message", json!({ "broadcasterId": id, "channel": login, "target": c.arg(0) })).await?;
            o.ok(done.as_str().unwrap_or("").to_string());
        }
        "automod" => {
            let (verb, message_id) = match c.typed {
                "automod_approve" => ("allow".to_string(), c.args.first().copied()),
                "automod_deny" => ("deny".to_string(), c.args.first().copied()),
                _ => (c.arg(0).to_lowercase(), c.args.get(1).copied()),
            };
            let allow = matches!(verb.as_str(), "allow" | "approve" | "yes");
            let deny = matches!(verb.as_str(), "deny" | "reject" | "no");
            if !allow && !deny {
                ext_usage(o, "automod", "/automod <allow|deny> [message id]");
                return Ok(true);
            }
            if !need_channel(c, o) || !need_staff(c, o) {
                return Ok(true);
            }
            o.say_all(
                lines("slash_automod", json!({ "channel": login, "messageId": message_id.map(Value::from).unwrap_or(Value::Null), "allow": allow }))
                    .await?,
            );
        }
        "lowtrust" => {
            if !need_channel(c, o) || !need_staff(c, o) {
                return Ok(true);
            }
            o.say_all(lines("slash_low_trust", json!({ "channel": login })).await?);
        }
        "modlogs" => {
            if !need_channel(c, o) || !need_staff(c, o) {
                return Ok(true);
            }
            let on = !b.settings()["show_mod_logs"].as_bool().unwrap_or(false);
            b.invoke("patch_settings", json!({ "patch": { "show_mod_logs": on } })).await?;
            o.ok(t(if on { "rs-slash-dispatch-modlogs-shown" } else { "rs-slash-dispatch-modlogs-hidden" }));
        }
        "requests" => {
            if !need_channel(c, o) || !need_staff(c, o) {
                return Ok(true);
            }
            b.invoke("open_url", json!({ "url": format!("https://www.twitch.tv/popout/{login}/reward-queue") })).await?;
        }
        "goal" => {
            if !need_channel(c, o) || !need_broadcaster(c, o) {
                return Ok(true);
            }
            b.invoke("open_url", json!({ "url": format!("https://dashboard.twitch.tv/u/{login}/community/goals") })).await?;
            o.say(t("rs-slash-dispatch-goal-opened"));
        }
        "sharedchat" => {
            if !need_channel(c, o) {
                return Ok(true);
            }
            o.say_all(lines("slash_shared_chat", json!({ "broadcasterId": id, "channel": login })).await?);
            if is_broadcaster_of(c.ctx) {
                b.invoke("open_url", json!({ "url": format!("https://dashboard.twitch.tv/u/{login}/stream-manager") })).await?;
                o.say(t("rs-slash-dispatch-sharedchat-opened"));
            }
        }
        "raidbrowser" => o.say_all(lines("slash_raid_candidates", json!({})).await?),
        "raidsend" => {
            if !need_channel(c, o) || !need_broadcaster(c, o) {
                return Ok(true);
            }
            manager_act(c, o, json!({ "kind": "raid_now" })).await?;
        }
        "massunban" => {
            if !need_channel(c, o) || !need_broadcaster(c, o) {
                return Ok(true);
            }
            if c.arg(0).eq_ignore_ascii_case("stop") {
                let stopped = b.invoke("slash_mass_unban_stop", json!({ "broadcasterId": id })).await?;
                o.say(t(if stopped.as_bool().unwrap_or(false) {
                    "rs-slash-dispatch-massunban-stopping"
                } else {
                    "rs-slash-dispatch-massunban-not-running"
                }));
                return Ok(true);
            }
            let prompt = t("rs-slash-dispatch-massunban-confirm");
            if needs_confirmation(c.ctx, o, &format!("massunban:{id}"), &prompt, c.depth, c.typed) {
                return Ok(true);
            }
            b.invoke("slash_mass_unban_start", json!({ "broadcasterId": id, "channel": login })).await?;
            o.say(t("rs-slash-dispatch-massunban-started"));
        }
        "leadmod" | "unleadmod" => {
            let who = clean_login(c.arg(0));
            if who.is_empty() {
                ext_usage(o, c.command, "/leadmod <user>");
                return Ok(true);
            }
            if !need_channel(c, o) || !need_broadcaster(c, o) {
                return Ok(true);
            }
            o.say_all(
                lines("slash_lead_mod", json!({ "broadcasterId": id, "target": who, "assign": c.command == "leadmod" })).await?,
            );
        }
        "editor" | "uneditor" => {
            let who = clean_login(c.arg(0));
            if who.is_empty() {
                ext_usage(o, c.command, "/editor <user>");
                return Ok(true);
            }
            if !need_channel(c, o) || !need_broadcaster(c, o) {
                return Ok(true);
            }
            let add = c.command == "editor";
            if add {
                let prompt = t_args("rs-slash-dispatch-editor-confirm", &[("user", FluentValue::from(who.as_str()))]);
                if needs_confirmation(c.ctx, o, &format!("editor:{who}"), &prompt, c.depth, c.typed) {
                    return Ok(true);
                }
            }
            o.say_all(lines("slash_editor", json!({ "broadcasterId": id, "target": who, "add": add })).await?);
        }
        _ => return Ok(false),
    }
    Ok(true)
}

fn timer(c: &Call<'_>, o: &mut Outcome) {
    let key = if c.login().is_empty() { "_".to_string() } else { c.login().to_string() };
    if c.arg(0).eq_ignore_ascii_case("stop") {
        let stopped = timers().remove(&key).unwrap_or_default();
        let n = stopped.len();
        for (_, task) in stopped {
            task.abort();
        }
        o.say(if n > 0 {
            t_args("rs-slash-dispatch-timer-canceled", &[("count", FluentValue::from(n as i64))])
        } else {
            t("rs-slash-dispatch-timer-none")
        });
        return;
    }
    let ms = parse_delay(c.arg(0));
    let line = c.from(1).trim().to_string();
    let Some(ms) = ms.filter(|_| !line.is_empty()) else {
        ext_usage(o, "timer", "/timer <delay> <command or message>");
        return;
    };
    if ms > MAX_TIMER_MS {
        o.err(t("rs-slash-dispatch-timer-max-delay"));
        return;
    }
    if c.depth >= MAX_SCRIPT_DEPTH {
        o.err(t("rs-slash-dispatch-timer-max-depth"));
        return;
    }
    if timers().get(&key).map(HashMap::len).unwrap_or(0) >= MAX_TIMERS {
        o.err(t_args("rs-slash-dispatch-timer-max-count", &[("count", FluentValue::from(MAX_TIMERS as i64))]));
        return;
    }
    let timer_id = NEXT_TIMER.fetch_add(1, std::sync::atomic::Ordering::Relaxed);
    let ctx = c.ctx.clone();
    let depth = c.depth + 1;
    let run_line = line.clone();
    let room = key.clone();
    let task = tauri::async_runtime::spawn(async move {
        tokio::time::sleep(std::time::Duration::from_millis(ms)).await;
        if let Some(set) = timers().get_mut(&room) {
            set.remove(&timer_id);
        }
        // Nobody is waiting on a timer's answer: toasts become lines in the room.
        let s = run_script_line(ctx.clone(), run_line, depth).await;
        for t in s.toasts {
            ctx.b.post_notice(&ctx.channel, t.text).await;
        }
    });
    timers().entry(key).or_default().insert(timer_id, task);
    o.say(t_args(
        "rs-slash-dispatch-timer-scheduled",
        &[("delay", FluentValue::from(c.arg(0))), ("line", FluentValue::from(line.as_str()))],
    ));
}

async fn setting(c: &Call<'_>, o: &mut Outcome) -> Result<(), String> {
    let b = c.b();
    let verb = c.arg(0).to_lowercase();
    let path = c.arg(1);
    let keys: Vec<&str> = path.split('.').filter(|k| !k.is_empty()).collect();
    if verb.is_empty() || keys.is_empty() || !["get", "set", "reset"].contains(&verb.as_str()) {
        ext_usage(o, "setting", "/setting <get|set|reset> <name> [value]");
        return Ok(());
    }
    if verb != "get" && crate::services::favorite_channels::RUST_ONLY_KEYS.contains(&keys[0]) {
        o.err(t("rs-slash-dispatch-setting-use-favorite"));
        return Ok(());
    }
    let settings = b.settings();
    let current = get_path(&settings, &keys).cloned();
    let defaults = b.invoke("get_default_settings", json!({})).await.unwrap_or(Value::Null);
    let fallback = get_path(&defaults, &keys).cloned();
    let name = keys.join(".");
    if current.is_none() && fallback.is_none() {
        o.err(t_args("rs-slash-dispatch-setting-not-found", &[("name", FluentValue::from(name.as_str()))]));
        return Ok(());
    }
    if verb == "get" {
        let shown = js_stringify(current.as_ref().unwrap_or(&Value::Null));
        let shown = if shown.chars().count() > 300 { format!("{}...", shown.chars().take(300).collect::<String>()) } else { shown };
        o.say(format!("{name} = {shown}"));
        return Ok(());
    }
    // SN-296: the badge order and the badge services have one writer in Rust
    // (`commit_badge_lists`); a `chat_design` patch naming them is undone by
    // the adopt while chat would say it worked. `set` refuses; `reset` goes
    // through `reset_settings`, which routes them to that writer (`chat_design`
    // itself resets every other field as before, and both lists with it).
    let badge_list = crate::commands::settings_lists::BADGE_LIST_PATHS.contains(&name.as_str());
    if verb == "set" && (badge_list || (name == "chat_design" && names_a_badge_list(&parse_setting_value(&c.from(2))))) {
        o.err(t("rs-slash-dispatch-setting-badge-list"));
        return Ok(());
    }
    if verb == "reset" && (badge_list || name == "chat_design") {
        b.invoke("reset_settings", json!({ "paths": [name.clone()] })).await?;
        o.say(t_args("rs-slash-dispatch-setting-reset-default", &[("name", FluentValue::from(name.as_str()))]));
        return Ok(());
    }
    let next = if verb == "reset" {
        match fallback {
            Some(f) => f,
            None => {
                o.err(t_args("rs-slash-dispatch-setting-no-default", &[("name", FluentValue::from(name.as_str()))]));
                return Ok(());
            }
        }
    } else {
        let value = c.from(2);
        if c.args.len() < 3 {
            ext_usage(o, "setting", "/setting set <name> <value>");
            return Ok(());
        }
        let next = parse_setting_value(&value);
        let want = kind_of(current.as_ref().or(fallback.as_ref()));
        let got = kind_of(Some(&next));
        if want != ValueKind::Empty && got != want {
            let want_label = kind_label(want);
            let got_label = kind_label(got);
            o.err(t_args(
                "rs-slash-dispatch-setting-wrong-type",
                &[
                    ("name", FluentValue::from(name.as_str())),
                    ("want", FluentValue::from(want_label.as_str())),
                    ("got", FluentValue::from(got_label.as_str())),
                ],
            ));
            return Ok(());
        }
        next
    };
    let top = keys[0];
    let updated = with_path(&settings, &keys, next.clone());
    let mut patch = serde_json::Map::new();
    patch.insert(top.to_string(), updated[top].clone());
    b.invoke("patch_settings", json!({ "patch": Value::Object(patch) })).await?;
    o.say(format!("{name} = {}", js_stringify(&next)));
    Ok(())
}

async fn favorite(c: &Call<'_>, o: &mut Outcome, add: bool) -> Result<(), String> {
    let b = c.b();
    let typed = clean_login(c.arg(0));
    // A Kick (or other platform) room favorites itself when no channel is named.
    if typed.is_empty() {
        if let Some((provider, channel)) = c.login().split_once(':') {
            // A YouTube room is keyed by its channel's UC id, which the id rule
            // reads as the user id.
            let user_id = (provider == "youtube" && channel.starts_with("UC")).then_some(channel);
            let Some(id) =
                crate::services::providers::key::favorite_id(provider, user_id.unwrap_or(""), channel)
            else {
                o.err(t("rs-slash-dispatch-favorite-unknown-channel"));
                return Ok(());
            };
            return set_favorite(b, o, provider, user_id, channel, channel, None, &id, add).await;
        }
    }
    let who = Some(typed).filter(|s| !s.is_empty()).unwrap_or_else(|| c.login().to_string());
    if who.is_empty() {
        o.err(t_args("rs-slash-dispatch-favorite-need-channel", &[("cmd", FluentValue::from(c.typed))]));
        return Ok(());
    }
    let user = match user_or_why(
        b,
        &who,
        t_args("rs-slash-dispatch-no-twitch-channel", &[("channel", FluentValue::from(who.as_str()))]),
    )
    .await
    {
        Ok(user) => user,
        Err(why) => {
            o.err(why);
            return Ok(());
        }
    };
    let id = user.id.clone();
    set_favorite(b, o, "twitch", Some(&user.id), &user.login, &user.display_name, user.avatar.as_deref(), &id, add).await
}

/// One favorite change through the door, worded for chat. `name` is what the
/// lines call the channel; `id` is what the settings list it under.
async fn set_favorite(
    b: &dyn Backend,
    o: &mut Outcome,
    provider: &str,
    user_id: Option<&str>,
    login: &str,
    name: &str,
    avatar: Option<&str>,
    id: &str,
    add: bool,
) -> Result<(), String> {
    let listed = b.settings()["favorite_streamers"]
        .as_array()
        .is_some_and(|ids| ids.iter().any(|f| f.as_str() == Some(id)));
    if listed == add {
        o.info(t_args(
            if add { "rs-slash-dispatch-favorite-already" } else { "rs-slash-dispatch-favorite-not" },
            &[("name", FluentValue::from(name))],
        ));
        return Ok(());
    }
    let user_name = if name == login { Value::Null } else { json!(name) };
    let answer = b
        .invoke(
            "set_favorite_channel",
            json!({
                "provider": provider,
                "userId": user_id,
                "userLogin": login,
                "userName": user_name,
                "avatar": avatar,
                "favorite": add,
            }),
        )
        .await?;
    if answer.is_null() {
        o.err(t("rs-slash-dispatch-favorite-unknown-channel"));
        return Ok(());
    }
    if answer["favorite"].as_bool() != Some(add) {
        o.err(t_args("rs-slash-dispatch-favorite-failed", &[("name", FluentValue::from(name))]));
        return Ok(());
    }
    o.ok(t_args(
        if add { "rs-slash-dispatch-favorite-added" } else { "rs-slash-dispatch-favorite-removed" },
        &[("name", FluentValue::from(name))],
    ));
    Ok(())
}

// ─────────────────────────────── /7tv ───────────────────────────────

const SEVENTV_SIGN_IN_SENTINEL: &str = "SEVENTV_SIGN_IN";
#[cfg(test)]
const SEVENTV_EXPIRED: &str = "Your 7TV session has expired. Reconnect your 7TV account.";
const SEVENTV_IDENTITY: &str =
    "id mainConnection { platform platformId platformUsername platformDisplayName platformAvatarUrl } style { activeEmoteSetId }";

pub fn seventv_editable_channels_query() -> String {
    format!(
        "query EditableChannels {{ users {{ me {{ {SEVENTV_IDENTITY} editorFor {{ state permissions {{ emoteSet {{ admin manage }} user {{ manageEditors }} }} user {{ {SEVENTV_IDENTITY} }} }} }} }} }}"
    )
}

fn classify_seventv_error(msg: String) -> String {
    if msg.contains("SESSION_EXPIRED") || msg.contains("LOGIN_REQUIRED") {
        t("rs-slash-dispatch-seventv-expired")
    } else if msg.contains("Not authenticated") || msg.contains("No 7TV token") {
        SEVENTV_SIGN_IN_SENTINEL.to_string()
    } else {
        msg
    }
}

async fn seventv_gql(
    b: &dyn Backend,
    account_id: Option<&str>,
    query: String,
    variables: Value,
    op: &str,
) -> Result<Value, String> {
    let res = b
        .invoke(
            "seventv_graphql_authed",
            json!({
                "query": query,
                "variables": variables,
                "operationName": op,
                "accountId": account_id,
            }),
        )
        .await
        .map_err(classify_seventv_error)?;
    if let Some(first) = res["errors"].as_array().and_then(|e| e.first()) {
        if first["extensions"]["code"].as_str() == Some("LOGIN_REQUIRED") {
            return Err(t("rs-slash-dispatch-seventv-expired"));
        }
        return Err(first["message"]
            .as_str()
            .filter(|m| !m.is_empty())
            .map(str::to_string)
            .unwrap_or_else(|| t("rs-slash-dispatch-seventv-request-failed")));
    }
    Ok(res["data"].clone())
}

/// A channel the signed-in 7TV account can act on.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SevenTvChannel {
    pub username: String,
    pub display_name: String,
    pub twitch_id: Option<String>,
    pub manage_emotes: bool,
    pub active_set: Option<String>,
}

fn seventv_channel(u: &Value, manage_emotes: bool) -> SevenTvChannel {
    let conn = &u["mainConnection"];
    let id = u["id"].as_str().unwrap_or_default();
    let username = conn["platformUsername"].as_str().filter(|s| !s.is_empty()).unwrap_or(id).to_string();
    let display_name = conn["platformDisplayName"]
        .as_str()
        .filter(|s| !s.is_empty())
        .or_else(|| conn["platformUsername"].as_str().filter(|s| !s.is_empty()))
        .unwrap_or(id)
        .to_string();
    SevenTvChannel {
        username,
        display_name,
        twitch_id: (conn["platform"].as_str() == Some("TWITCH")).then(|| conn["platformId"].as_str().unwrap_or_default().to_string()),
        manage_emotes,
        active_set: u["style"]["activeEmoteSetId"].as_str().filter(|s| !s.is_empty()).map(str::to_string),
    }
}

/// The signed-in 7TV user's own channel, then every accepted channel they edit.
pub fn seventv_editable(data: &Value) -> Vec<SevenTvChannel> {
    let me = &data["users"]["me"];
    if me.is_null() {
        return Vec::new();
    }
    let mut out = vec![seventv_channel(me, true)];
    for ed in me["editorFor"].as_array().into_iter().flatten() {
        if ed["user"].is_null() || ed["state"].as_str() != Some("ACCEPTED") {
            continue;
        }
        let p = &ed["permissions"];
        let manage = p["emoteSet"]["manage"].as_bool().unwrap_or(false)
            || p["emoteSet"]["admin"].as_bool().unwrap_or(false)
            || p["superAdmin"].as_bool().unwrap_or(false);
        out.push(seventv_channel(&ed["user"], manage));
    }
    out
}

#[derive(Debug, Clone, PartialEq, Eq)]
struct SevenTvSearchRow {
    id: String,
    name: String,
    animated: bool,
    zero_width: bool,
}

fn seventv_search_rows(data: &Value) -> Vec<SevenTvSearchRow> {
    data["emotes"]["search"]["items"]
        .as_array()
        .into_iter()
        .flatten()
        .map(|e| {
            let flags = &e["flags"];
            SevenTvSearchRow {
                id: e["id"].as_str().unwrap_or_default().to_string(),
                name: e["defaultName"].as_str().unwrap_or_default().to_string(),
                animated: flags["animated"].as_bool().unwrap_or(false),
                zero_width: flags["defaultZeroWidth"].as_bool().unwrap_or(false),
            }
        })
        .collect()
}

fn format_seventv_search_row(row: &SevenTvSearchRow) -> String {
    let mut tags = Vec::new();
    if row.animated {
        tags.push(t("rs-slash-dispatch-seventv-tag-animated"));
    }
    if row.zero_width {
        tags.push(t("rs-slash-dispatch-seventv-tag-zero-width"));
    }
    if tags.is_empty() {
        format!("{} ({})", row.name, row.id)
    } else {
        format!("{} {} ({})", row.name, tags.join(" "), row.id)
    }
}

async fn seventv_search(
    b: &dyn Backend,
    account_id: Option<&str>,
    query: &str,
    per_page: u32,
) -> Result<Vec<SevenTvSearchRow>, String> {
    let gql = "query SearchEmotes($query: String, $sort: Sort!, $filters: Filters, $page: Int, $perPage: Int) { emotes { search(query: $query, sort: $sort, filters: $filters, page: $page, perPage: $perPage) { items { id defaultName flags { animated defaultZeroWidth nsfw } owner { mainConnection { platformDisplayName platformUsername } } } totalCount pageCount } } }";
    let sort_by = if query.is_empty() { "TRENDING_WEEKLY" } else { "TOP_ALL_TIME" };
    let vars = json!({ "query": opt(query), "sort": { "sortBy": sort_by, "order": "DESCENDING" }, "filters": null, "page": 1, "perPage": per_page });
    Ok(seventv_search_rows(&seventv_gql(b, account_id, gql.to_string(), vars, "SearchEmotes").await?))
}

/// An emote id out of a raw id or a 7tv.app emote link.
pub fn seventv_emote_id(input: &str) -> Option<String> {
    let t = input.trim();
    if let Some(pos) = t.find("emotes/") {
        let id: String = t[pos + 7..].chars().take_while(|c| c.is_ascii_alphanumeric()).collect();
        if !id.is_empty() {
            return Some(id);
        }
    }
    (t.len() >= 20 && t.chars().all(|c| c.is_ascii_alphanumeric())).then(|| t.to_string())
}

fn emote_ref(emote_id: &str, alias: Option<&str>) -> Value {
    match alias {
        Some(a) => json!({ "emoteId": emote_id, "alias": a }),
        None => json!({ "emoteId": emote_id }),
    }
}

async fn refresh_channel_emotes(b: &dyn Backend, login: &str, channel_id: Option<&str>, o: &mut Outcome) {
    let non_empty_id = channel_id.map(str::trim).filter(|s| !s.is_empty());
    let _ = b.invoke("refresh_emotes", json!({ "channel": login, "channelId": non_empty_id })).await;
    o.ui = Some(Ui::RefreshEmotes);
}

async fn seventv(c: &Call<'_>, o: &mut Outcome, verb: &str, arg_offset: usize, cmd_prefix: &str) -> Result<(), String> {
    seventv_run(c, o, verb, arg_offset, cmd_prefix).await.map_err(|e| {
        if e == SEVENTV_SIGN_IN_SENTINEL {
            t(if c.ctx.platform.phone() {
                "rs-slash-dispatch-seventv-sign-in-phone"
            } else {
                "rs-slash-dispatch-seventv-sign-in-desktop"
            })
        } else {
            e
        }
    })
}

async fn seventv_run(c: &Call<'_>, o: &mut Outcome, verb: &str, arg_offset: usize, cmd_prefix: &str) -> Result<(), String> {
    let b = c.b();
    let account_id = c.ctx.account_id.as_deref();
    if verb == "search" {
        let q = c.from(arg_offset).trim().to_string();
        if q.is_empty() {
            o.info(t_args("rs-slash-dispatch-usage", &[("usage", FluentValue::from("/7tv search <name>"))]));
            return Ok(());
        }
        let rows = seventv_search(b, account_id, &q, 8).await?;
        if rows.is_empty() {
            o.say(t_args("rs-slash-dispatch-seventv-search-empty", &[("query", FluentValue::from(q.as_str()))]));
        } else {
            let list: Vec<String> = rows.iter().map(format_seventv_search_row).collect();
            o.say(t_args(
                "rs-slash-dispatch-seventv-search-results",
                &[("query", FluentValue::from(q.as_str())), ("results", FluentValue::from(list.join(", ")))],
            ));
        }
        return Ok(());
    }
    if !matches!(verb, "add" | "remove" | "rename" | "alias") {
        ext_usage(o, "7tv", "/7tv <search|add|remove|rename|alias> ...");
        return Ok(());
    }
    let usage_prefix = if arg_offset == 1 { format!("{cmd_prefix} {verb}") } else { cmd_prefix.to_string() };
    if verb == "add" {
        if c.arg(arg_offset).is_empty() {
            o.info(t_args(
                "rs-slash-dispatch-usage",
                &[("usage", FluentValue::from(format!("{usage_prefix} <link|id|name> [alias]")))],
            ));
            return Ok(());
        }
    } else if verb == "remove" {
        if c.arg(arg_offset).is_empty() {
            o.info(t_args(
                "rs-slash-dispatch-usage",
                &[("usage", FluentValue::from(format!("{usage_prefix} <name>")))],
            ));
            return Ok(());
        }
    } else if c.arg(arg_offset).is_empty() || c.arg(arg_offset + 1).is_empty() {
        o.info(t_args(
            "rs-slash-dispatch-usage",
            &[("usage", FluentValue::from(format!("{usage_prefix} <old> <new>")))],
        ));
        return Ok(());
    }
    let login = c.login().to_string();
    if login.is_empty() {
        o.err(t("rs-slash-dispatch-open-channel-first"));
        return Ok(());
    }
    let editable = seventv_editable_channels_query();
    let cache_generation = crate::services::seventv_auth_service::editor_cache_generation();
    let channels = seventv_editable(&seventv_gql(b, account_id, editable, Value::Null, "EditableChannels").await?);
    let cache_entries: Vec<crate::services::seventv_auth_service::SevenTvEditableEntry> = channels
        .iter()
        .filter(|ch| ch.manage_emotes)
        .map(|ch| crate::services::seventv_auth_service::SevenTvEditableEntry {
            twitch_id: ch.twitch_id.clone().filter(|s| !s.is_empty()),
            username: ch.username.to_lowercase(),
        })
        .collect();
    crate::services::seventv_auth_service::set_editor_cache(account_id, cache_entries, cache_generation);
    let target = channels
        .into_iter()
        .find(|ch| ch.username.to_lowercase() == login || (!c.id().is_empty() && ch.twitch_id.as_deref() == Some(c.id())));
    let Some(target) = target.filter(|t| t.manage_emotes) else {
        o.err(t_args(
            if c.ctx.platform.phone() {
                "rs-slash-dispatch-seventv-cant-edit-phone"
            } else {
                "rs-slash-dispatch-seventv-cant-edit-desktop"
            },
            &[("login", FluentValue::from(login.as_str()))],
        ));
        return Ok(());
    };
    let Some(set_id) = target.active_set.clone() else {
        o.err(t_args("rs-slash-dispatch-seventv-no-active-set", &[("login", FluentValue::from(login.as_str()))]));
        return Ok(());
    };
    let refresh_id = if !c.id().is_empty() { Some(c.id()) } else { target.twitch_id.as_deref() };
    if verb == "add" {
        let input = c.arg(arg_offset);
        let alias = c.args.get(arg_offset + 1).copied();
        let mut emote: Option<(String, String)> = None;
        if let Some(eid) = seventv_emote_id(input) {
            let gql = "query ResolveEmote($id: Id!) { emotes { emote(id: $id) { id defaultName flags { animated defaultZeroWidth nsfw } owner { mainConnection { platformDisplayName platformUsername } } } } }";
            let data = seventv_gql(b, account_id, gql.to_string(), json!({ "id": eid }), "ResolveEmote").await?;
            let e = &data["emotes"]["emote"];
            if let Some(found) = e["id"].as_str() {
                emote = Some((found.to_string(), e["defaultName"].as_str().unwrap_or_default().to_string()));
            }
        }
        if emote.is_none() {
            let rows = seventv_search(b, account_id, input, 20).await?;
            emote = rows
                .iter()
                .find(|row| row.name == input)
                .or_else(|| rows.iter().find(|row| row.name.to_lowercase() == input.to_lowercase()))
                .map(|row| (row.id.clone(), row.name.clone()));
        }
        let Some((emote_id, default_name)) = emote else {
            o.err(t_args("rs-slash-dispatch-seventv-not-found", &[("name", FluentValue::from(input))]));
            return Ok(());
        };
        let gql = "mutation AddEmote($setId: Id!, $emote: EmoteSetEmoteId!, $zeroWidth: Boolean, $override: Boolean) { emoteSets { emoteSet(id: $setId) { addEmote(id: $emote, zeroWidth: $zeroWidth, overrideConflicts: $override) { id } } } }";
        seventv_gql(
            b,
            account_id,
            gql.to_string(),
            json!({ "setId": set_id, "emote": emote_ref(&emote_id, alias), "zeroWidth": null, "override": null }),
            "AddEmote",
        )
        .await?;
        refresh_channel_emotes(b, &login, refresh_id, o).await;
        o.say(t_args(
            "rs-slash-dispatch-seventv-added",
            &[
                ("emote", FluentValue::from(alias.unwrap_or(&default_name))),
                ("channel", FluentValue::from(target.display_name.as_str())),
            ],
        ));
        return Ok(());
    }
    let name = c.arg(arg_offset);
    let gql = "query SetEmotes($id: Id!, $page: Int!, $perPage: Int!, $query: String) { emoteSets { emoteSet(id: $id) { id name capacity emotes(query: $query, page: $page, perPage: $perPage) { items { alias addedAt addedById flags { zeroWidth } emote { id defaultName flags { animated } } } totalCount pageCount } } } }";
    let data = seventv_gql(b, account_id, gql.to_string(), json!({ "id": set_id, "page": 1, "perPage": 50, "query": name }), "SetEmotes").await?;
    let items: Vec<(String, String)> = data["emoteSets"]["emoteSet"]["emotes"]["items"]
        .as_array()
        .into_iter()
        .flatten()
        .map(|it| (it["emote"]["id"].as_str().unwrap_or_default().to_string(), it["alias"].as_str().unwrap_or_default().to_string()))
        .collect();
    let in_set = items
        .iter()
        .find(|(_, alias)| alias == name)
        .or_else(|| items.iter().find(|(_, alias)| alias.to_lowercase() == name.to_lowercase()))
        .cloned();
    let Some((emote_id, alias)) = in_set else {
        o.err(t_args(
            "rs-slash-dispatch-seventv-not-in-set",
            &[("name", FluentValue::from(name)), ("channel", FluentValue::from(target.display_name.as_str()))],
        ));
        return Ok(());
    };
    if verb == "remove" {
        let gql = "mutation RemoveEmote($setId: Id!, $emote: EmoteSetEmoteId!) { emoteSets { emoteSet(id: $setId) { removeEmote(id: $emote) { id } } } }";
        seventv_gql(
            b,
            account_id,
            gql.to_string(),
            json!({ "setId": set_id, "emote": emote_ref(&emote_id, Some(&alias)) }),
            "RemoveEmote",
        )
        .await?;
        refresh_channel_emotes(b, &login, refresh_id, o).await;
        o.say(t_args(
            "rs-slash-dispatch-seventv-removed",
            &[("emote", FluentValue::from(alias.as_str())), ("channel", FluentValue::from(target.display_name.as_str()))],
        ));
        return Ok(());
    }
    let next = c.arg(arg_offset + 1);
    let gql = "mutation RenameEmote($setId: Id!, $emote: EmoteSetEmoteId!, $alias: String!) { emoteSets { emoteSet(id: $setId) { updateEmoteAlias(id: $emote, alias: $alias) { alias } } } }";
    seventv_gql(
        b,
        account_id,
        gql.to_string(),
        json!({ "setId": set_id, "emote": emote_ref(&emote_id, Some(&alias)), "alias": next }),
        "RenameEmote",
    )
    .await?;
    refresh_channel_emotes(b, &login, refresh_id, o).await;
    o.say(t_args(
        "rs-slash-dispatch-seventv-renamed",
        &[("old", FluentValue::from(alias.as_str())), ("new", FluentValue::from(next))],
    ));
    Ok(())
}

#[cfg(test)]
mod tests;
