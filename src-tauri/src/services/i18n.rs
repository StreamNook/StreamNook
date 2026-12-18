//! Application localization service backed by `sn-i18n`.
//!
//! Owns the active Fluent translator, negotiates against `settings.app_language`
//! and the OS preferred locale list (`sys-locale`), broadcasts `app-locale-changed`
//! to every window, and nudges the desktop system tray on locale changes.

use std::collections::BTreeMap;
use std::sync::{Arc, Mutex, OnceLock, RwLock};

use serde::{Deserialize, Serialize};
use sn_i18n::{
    available_locales, negotiate, FluentValue, LocaleBundlePayload, LocaleId, Translator,
};
use tauri::Emitter;

use crate::models::settings::Settings;
use crate::rt::AppHandle;

/// Broadcast to every window whenever `(requested, detected, resolved)` changes.
pub const APP_LOCALE_CHANGED_EVENT: &str = "app-locale-changed";

static APP: OnceLock<AppHandle> = OnceLock::new();
static REFRESH_LOCK: Mutex<()> = Mutex::new(());
static STATE: OnceLock<RwLock<I18nState>> = OnceLock::new();
static DEVICE_LOCALES_OVERRIDE: OnceLock<Mutex<Option<Vec<String>>>> = OnceLock::new();
static LOCALE_HOOKS: Mutex<Vec<fn(&AppHandle)>> = Mutex::new(Vec::new());

/// One argument of a stored [`Msg`]. Numbers stay numbers so Fluent plural
/// selectors (`{ $count -> [one] … }`) pick the right form.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(untagged)]
pub enum MsgArg {
    Int(i64),
    Float(f64),
    Text(String),
}

impl MsgArg {
    fn to_fluent(&self) -> FluentValue<'_> {
        match self {
            MsgArg::Int(n) => FluentValue::from(*n),
            MsgArg::Float(n) => FluentValue::from(*n),
            MsgArg::Text(s) => FluentValue::from(s.as_str()),
        }
    }
}

impl From<&str> for MsgArg {
    fn from(value: &str) -> Self {
        MsgArg::Text(value.to_string())
    }
}

impl From<String> for MsgArg {
    fn from(value: String) -> Self {
        MsgArg::Text(value)
    }
}

impl From<&String> for MsgArg {
    fn from(value: &String) -> Self {
        MsgArg::Text(value.clone())
    }
}

impl From<i32> for MsgArg {
    fn from(value: i32) -> Self {
        MsgArg::Int(i64::from(value))
    }
}

impl From<i64> for MsgArg {
    fn from(value: i64) -> Self {
        MsgArg::Int(value)
    }
}

impl From<u32> for MsgArg {
    fn from(value: u32) -> Self {
        MsgArg::Int(i64::from(value))
    }
}

impl From<u64> for MsgArg {
    fn from(value: u64) -> Self {
        i64::try_from(value).map_or(MsgArg::Float(value as f64), MsgArg::Int)
    }
}

impl From<usize> for MsgArg {
    fn from(value: usize) -> Self {
        i64::try_from(value).map_or(MsgArg::Float(value as f64), MsgArg::Int)
    }
}

impl From<f64> for MsgArg {
    fn from(value: f64) -> Self {
        MsgArg::Float(value)
    }
}

/// Text a person reads later, stored as a catalog key plus arguments and
/// translated when read. A plain string stored before keys existed still
/// deserializes, as [`Msg::Literal`].
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(untagged)]
pub enum Msg {
    Key {
        key: String,
        #[serde(default, skip_serializing_if = "BTreeMap::is_empty")]
        args: BTreeMap<String, MsgArg>,
    },
    Literal(String),
}

impl Msg {
    pub fn key(key: impl Into<String>) -> Self {
        Msg::Key { key: key.into(), args: BTreeMap::new() }
    }

    pub fn with_args<K: Into<String>>(
        key: impl Into<String>,
        args: impl IntoIterator<Item = (K, MsgArg)>,
    ) -> Self {
        Msg::Key {
            key: key.into(),
            args: args.into_iter().map(|(name, value)| (name.into(), value)).collect(),
        }
    }

    pub fn literal(text: impl Into<String>) -> Self {
        Msg::Literal(text.into())
    }

    /// The text in the active locale.
    pub fn text(&self) -> String {
        self.text_with(&translator())
    }

    /// The text in `tr`'s locale.
    pub fn text_with(&self, tr: &Translator) -> String {
        match self {
            Msg::Literal(text) => text.clone(),
            Msg::Key { key, args } if args.is_empty() => tr.t(key),
            Msg::Key { key, args } => {
                let fluent: Vec<(&str, FluentValue<'_>)> = args
                    .iter()
                    .map(|(name, value)| (name.as_str(), value.to_fluent()))
                    .collect();
                tr.t_args(key, &fluent)
            }
        }
    }
}

/// Register a hook that runs once per change of the resolved locale, after the
/// `app-locale-changed` broadcast and the tray refresh. Use it to rebuild text
/// Rust keeps (window titles, presence, caches). A hook must not call
/// [`refresh`] or [`set_device_locales`].
pub fn on_locale_changed(hook: fn(&AppHandle)) {
    let mut hooks = LOCALE_HOOKS.lock().unwrap_or_else(|e| e.into_inner());
    hooks.push(hook);
}

fn run_locale_hooks(app: &AppHandle) {
    let hooks: Vec<fn(&AppHandle)> = LOCALE_HOOKS.lock().unwrap_or_else(|e| e.into_inner()).clone();
    for hook in hooks {
        hook(app);
    }
}

/// Port of `slugifyKey` in `src/components/settings/_primitives.tsx`.
pub fn slugify_key(raw: &str) -> String {
    let mut out = String::with_capacity(raw.len());
    let mut gap = false;
    for c in raw.to_lowercase().chars() {
        if c == '\'' || c == '\u{2019}' {
            continue;
        }
        if c.is_ascii_lowercase() || c.is_ascii_digit() {
            if gap && !out.is_empty() {
                out.push('-');
            }
            out.push(c);
            gap = false;
        } else {
            gap = true;
        }
    }
    out
}

fn is_js_whitespace(c: char) -> bool {
    matches!(
        c,
        '\t' | '\n'
            | '\u{000B}'
            | '\u{000C}'
            | '\r'
            | ' '
            | '\u{00A0}'
            | '\u{1680}'
            | '\u{2000}'..='\u{200A}'
            | '\u{2028}'
            | '\u{2029}'
            | '\u{202F}'
            | '\u{205F}'
            | '\u{3000}'
            | '\u{FEFF}'
    )
}

/// Port of `descKey` in `src/components/settings/_primitives.tsx`: the
/// content-addressed key of a Settings description or help text.
pub fn desc_key(raw: &str) -> String {
    let normalized = raw
        .split(is_js_whitespace)
        .filter(|part| !part.is_empty())
        .collect::<Vec<_>>()
        .join(" ");
    let slug = slugify_key(&normalized);
    let words: Vec<&str> = slug.split('-').filter(|w| !w.is_empty()).take(5).collect();
    let prefix = if words.is_empty() { "text".to_string() } else { words.join("-") };
    let mut hash: u32 = 0x811c_9dc5;
    for byte in normalized.as_bytes() {
        hash ^= u32::from(*byte);
        hash = hash.wrapping_mul(0x0100_0193);
    }
    format!("settings-desc-{prefix}-{:04x}", hash & 0xffff)
}

#[derive(Clone)]
struct I18nState {
    revision: u64,
    requested: Option<String>,
    detected: LocaleId,
    resolved: LocaleId,
    translator: Arc<Translator>,
}

impl I18nState {
    fn new_default() -> Self {
        Self {
            revision: 0,
            requested: None,
            detected: LocaleId::EnUs,
            resolved: LocaleId::EnUs,
            translator: Arc::new(Translator::new(LocaleId::EnUs)),
        }
    }

    fn payload(&self) -> LocaleBundlePayload {
        LocaleBundlePayload {
            revision: self.revision,
            locale: self.resolved.code().to_string(),
            requested: self.requested.clone(),
            detected: self.detected.code().to_string(),
            ftl: self.resolved.ftl_source().to_string(),
            available: available_locales(),
        }
    }

    /// Apply a settings snapshot and OS preference list. Returns `Some((payload, resolved_changed))`
    /// only when `(requested, detected, resolved)` changed.
    fn apply_settings(
        &mut self,
        requested: Option<String>,
        device_locales: &[String],
    ) -> Option<(LocaleBundlePayload, bool)> {
        let next_detected = negotiate(None, device_locales);
        let next_resolved = negotiate(requested.as_deref(), device_locales);
        if requested == self.requested
            && next_detected == self.detected
            && next_resolved == self.resolved
        {
            return None;
        }
        let resolved_changed = next_resolved != self.resolved;
        self.revision = self.revision.saturating_add(1);
        self.requested = requested;
        self.detected = next_detected;
        if resolved_changed {
            self.resolved = next_resolved;
            self.translator = Arc::new(Translator::new(next_resolved));
        }
        Some((self.payload(), resolved_changed))
    }
}

fn state_lock() -> &'static RwLock<I18nState> {
    STATE.get_or_init(|| RwLock::new(I18nState::new_default()))
}

/// Register the Tauri app handle early in `setup()` (before mobile settings reload).
pub fn init(app: AppHandle) {
    let _ = APP.set(app);
}

/// Active translator snapshot (`Arc` clone, never holds a lock across callers).
pub fn translator() -> Arc<Translator> {
    let guard = state_lock().read().unwrap_or_else(|e| e.into_inner());
    Arc::clone(&guard.translator)
}

/// Currently resolved UI locale.
pub fn locale() -> LocaleId {
    let guard = state_lock().read().unwrap_or_else(|e| e.into_inner());
    guard.resolved
}

/// Format a message with no arguments in the active locale.
pub fn t(id: &str) -> String {
    translator().t(id)
}

/// Format a message with no arguments, returning `None` when the key is missing
/// from both the active catalog and `en-US` fallback.
pub fn try_t(id: &str) -> Option<String> {
    translator().try_t(id)
}

/// Format a message with named arguments in the active locale.
pub fn t_args(id: &str, args: &[(&str, FluentValue<'_>)]) -> String {
    translator().t_args(id, args)
}

/// Format a message with named arguments, returning `None` when the key is missing.
pub fn try_t_args(id: &str, args: &[(&str, FluentValue<'_>)]) -> Option<String> {
    translator().try_t_args(id, args)
}

/// Format a message with named arguments serialized as a JSON object (`{"count": 3, "name": "x"}`),
/// returning `None` when the key is missing. Used by the iOS UniFFI bridge.
pub fn try_t_args_json(id: &str, args_json: &str) -> Option<String> {
    let tr = translator();
    try_t_args_json_with(&tr, id, args_json)
}

fn try_t_args_json_with(tr: &Translator, id: &str, args_json: &str) -> Option<String> {
    let trimmed = args_json.trim();
    if trimmed.is_empty() || trimmed == "{}" {
        return tr.try_t(id);
    }
    let Ok(serde_json::Value::Object(map)) = serde_json::from_str::<serde_json::Value>(trimmed)
    else {
        return tr.try_t(id);
    };
    let mut owned: Vec<(String, FluentValue<'static>)> = Vec::with_capacity(map.len());
    for (k, v) in map {
        let fv = match v {
            serde_json::Value::String(s) => FluentValue::from(s),
            serde_json::Value::Number(n) => {
                if let Some(i) = n.as_i64() {
                    FluentValue::from(i)
                } else if let Some(u) = n.as_u64() {
                    FluentValue::from(u as f64)
                } else if let Some(f) = n.as_f64() {
                    FluentValue::from(f)
                } else {
                    FluentValue::from(n.to_string())
                }
            }
            serde_json::Value::Bool(b) => FluentValue::from(if b { "true" } else { "false" }),
            serde_json::Value::Null => continue,
            other => FluentValue::from(other.to_string()),
        };
        owned.push((k, fv));
    }
    let borrowed: Vec<(&str, FluentValue<'_>)> = owned
        .iter()
        .map(|(k, v)| (k.as_str(), v.clone()))
        .collect();
    tr.try_t_args(id, &borrowed)
}

/// Override the OS preferred locale list from a native shell (e.g. iOS `Locale.preferredLanguages`)
/// before boot or on foreground resume so `Follow device language` reflects system preferences.
pub fn set_device_locales(locales: Vec<String>) {
    let cleaned: Vec<String> = locales
        .into_iter()
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .collect();
    let _serial = REFRESH_LOCK.lock().unwrap_or_else(|e| e.into_inner());
    {
        let lock = DEVICE_LOCALES_OVERRIDE.get_or_init(|| Mutex::new(None));
        let mut guard = lock.lock().unwrap_or_else(|e| e.into_inner());
        *guard = if cleaned.is_empty() { None } else { Some(cleaned) };
    }
    let device_locales = effective_device_locales();
    let changed = {
        let mut guard = state_lock().write().unwrap_or_else(|e| e.into_inner());
        let requested = guard.requested.clone();
        guard.apply_settings(requested, &device_locales)
    };
    if let Some((payload, resolved_changed)) = changed {
        if let Some(app) = APP.get() {
            let _ = app.emit(APP_LOCALE_CHANGED_EVENT, payload);
            if resolved_changed {
                run_locale_hooks(app);
            }
            crate::services::legendary_season::emit_status();
        }
    }
}

pub(crate) fn effective_device_locales() -> Vec<String> {
    if let Some(lock) = DEVICE_LOCALES_OVERRIDE.get() {
        let guard = lock.lock().unwrap_or_else(|e| e.into_inner());
        if let Some(ref list) = *guard {
            if !list.is_empty() {
                return list.clone();
            }
        }
    }
    sys_locale::get_locales().collect()
}

/// Current wire payload for `get_locale_bundle`.
pub fn current_payload() -> LocaleBundlePayload {
    let guard = state_lock().read().unwrap_or_else(|e| e.into_inner());
    guard.payload()
}

/// The same as `refresh`, from the stored language alone, for a process that
/// reads settings as raw JSON (the Android background worker).
pub fn refresh_language(app_language: Option<String>) {
    let _serial = REFRESH_LOCK.lock().unwrap_or_else(|e| e.into_inner());
    let device_locales = effective_device_locales();
    let mut guard = state_lock().write().unwrap_or_else(|e| e.into_inner());
    let _ = guard.apply_settings(app_language, &device_locales);
}

/// Re-evaluate active locale from canonical settings and OS locales.
/// Emits `app-locale-changed` and refreshes the desktop tray only on actual changes.
pub fn refresh(settings: &Settings) {
    let _serial = REFRESH_LOCK.lock().unwrap_or_else(|e| e.into_inner());
    let device_locales = effective_device_locales();
    let changed = {
        let mut guard = state_lock().write().unwrap_or_else(|e| e.into_inner());
        guard.apply_settings(settings.app_language.clone(), &device_locales)
    };
    let Some((payload, resolved_changed)) = changed else {
        return;
    };
    if let Some(app) = APP.get() {
        let _ = app.emit(APP_LOCALE_CHANGED_EVENT, payload);
        crate::services::legendary_season::emit_status();
        crate::services::emote_standing::changed();
        crate::services::badge_reminders::locale_changed();
        #[cfg(desktop)]
        if resolved_changed {
            crate::services::background_mode::refresh_tray(app);
        }
        if resolved_changed {
            run_locale_hooks(app);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validate_all_catalogs_pass() {
        if let Err(errs) = sn_i18n::validate_all_catalogs() {
            panic!("sn-i18n catalog validation failed:\n{}", errs.join("\n"));
        }
    }

    #[test]
    fn apply_settings_diffs_requested_detected_and_resolved() {
        let mut st = I18nState::new_default();
        let en = vec!["en-US".to_string()];

        // Initial default already matches (None, EnUs, EnUs) -> no-op.
        assert!(st.apply_settings(None, &en).is_none());

        // Switching Auto (English) -> explicit English bumps revision and updates requested,
        // without changing resolved locale.
        let (p1, resolved_changed) = st
            .apply_settings(Some("en-US".to_string()), &en)
            .expect("explicit en-US over Auto must emit");
        assert_eq!(p1.revision, 1);
        assert_eq!(p1.requested.as_deref(), Some("en-US"));
        assert_eq!(p1.detected, "en-US");
        assert_eq!(p1.locale, "en-US");
        assert!(!resolved_changed);

        // Unrelated settings save with identical inputs -> no-op.
        assert!(st.apply_settings(Some("en-US".to_string()), &en).is_none());

        // Switching to French bumps revision and marks resolved_changed.
        let (p2, resolved_changed) = st
            .apply_settings(Some("fr".to_string()), &en)
            .expect("switch to fr must emit");
        assert_eq!(p2.revision, 2);
        assert_eq!(p2.locale, "fr");
        assert_eq!(p2.detected, "en-US");
        assert!(resolved_changed);
    }

    #[test]
    fn mobile_init_precedes_reload_and_command_is_async() {
        let lib_src = include_str!("../lib.rs").replace("\r\n", "\n");
        let init_pos = lib_src
            .find("services::i18n::init(")
            .expect("services::i18n::init must be called in lib.rs");
        let mobile_reload_pos = lib_src
            .find("#[cfg(mobile)]\n            if let Ok(mut loaded) = load_settings_from_file()")
            .expect("mobile settings reload block must exist in lib.rs");
        assert!(
            init_pos < mobile_reload_pos,
            "services::i18n::init must run before mobile settings reload so app-locale-changed is never dropped"
        );

        let cmd_src = include_str!("../commands/i18n.rs").replace("\r\n", "\n");
        assert!(
            cmd_src.contains("pub async fn get_locale_bundle()"),
            "get_locale_bundle must be a zero-arg async fn"
        );
    }

    #[test]
    fn try_t_and_json_args_return_none_for_missing_keys_and_interpolate() {
        let fr = Translator::new(LocaleId::Fr);
        assert_eq!(fr.try_t("nonexistent-key-xyz"), None);
        assert!(fr.try_t("settings-page-theme").is_some());
        let formatted = try_t_args_json_with(
            &fr,
            "settings-search-empty",
            r#"{"query":"test"}"#,
        )
        .expect("settings-search-empty must resolve in fr");
        assert!(formatted.contains("test"), "got: {formatted}");
        assert_eq!(
            try_t_args_json_with(&fr, "nonexistent-key-xyz", r#"{"query":"test"}"#),
            None
        );
    }

    #[test]
    fn msg_round_trips_and_old_plain_strings_still_read() {
        let keyed = Msg::with_args(
            "chat-thread-count",
            [("count", MsgArg::from(3)), ("name", MsgArg::from("x"))],
        );
        let json = serde_json::to_string(&keyed).unwrap();
        assert_eq!(json, r#"{"key":"chat-thread-count","args":{"count":3,"name":"x"}}"#);
        assert_eq!(serde_json::from_str::<Msg>(&json).unwrap(), keyed);

        let bare = Msg::key("tray-bg-paused");
        let json = serde_json::to_string(&bare).unwrap();
        assert_eq!(json, r#"{"key":"tray-bg-paused"}"#);
        assert_eq!(serde_json::from_str::<Msg>(&json).unwrap(), bare);

        let old: Msg = serde_json::from_str(r#""Gifted 5 subs""#).unwrap();
        assert_eq!(old, Msg::Literal("Gifted 5 subs".to_string()));
        assert_eq!(serde_json::to_string(&old).unwrap(), r#""Gifted 5 subs""#);
        assert_eq!(old.text(), "Gifted 5 subs");

        let float: Msg = serde_json::from_str(r#"{"key":"k","args":{"n":2.5}}"#).unwrap();
        assert_eq!(float, Msg::with_args("k", [("n", MsgArg::Float(2.5))]));
    }

    #[test]
    fn msg_text_translates_and_numbers_select_plurals() {
        let en = Translator::new(LocaleId::EnUs);
        assert_eq!(Msg::with_args("chat-thread-count", [("count", MsgArg::from(1))]).text_with(&en), "1 message");
        assert_eq!(Msg::with_args("chat-thread-count", [("count", MsgArg::from(3))]).text_with(&en), "3 messages");
        assert_eq!(Msg::key("tray-bg-paused").text_with(&en), en.t("tray-bg-paused"));
        let de = Translator::new(LocaleId::De);
        assert_eq!(Msg::key("tray-bg-paused").text_with(&de), de.t("tray-bg-paused"));
        assert_ne!(de.t("tray-bg-paused"), en.t("tray-bg-paused"));
    }

    #[test]
    fn slug_and_desc_key_match_the_settings_primitives() {
        let cases = [
            ("Show timestamps", "show-timestamps", "settings-desc-show-timestamps-24e5"),
            (
                "Don't show 7TV paints when the chat is busy",
                "dont-show-7tv-paints-when-the-chat-is-busy",
                "settings-desc-dont-show-7tv-paints-when-7298",
            ),
            ("Start volume: 80%", "start-volume-80", "settings-desc-start-volume-80-2c30"),
            ("Größe der Schrift", "gr-e-der-schrift", "settings-desc-gr-e-der-schrift-cefc"),
            ("日本語のテキスト", "", "settings-desc-text-e00d"),
            ("  Spaced   out  ", "spaced-out", "settings-desc-spaced-out-3d03"),
            ("Couldn\u{2019}t load the list", "couldnt-load-the-list", "settings-desc-couldnt-load-the-list-3cfe"),
            ("Café crème, über alles", "caf-cr-me-ber-alles", "settings-desc-caf-cr-me-ber-alles-a372"),
        ];
        for (raw, slug, key) in cases {
            assert_eq!(slugify_key(raw), slug, "slug of {raw:?}");
            assert_eq!(desc_key(raw), key, "descKey of {raw:?}");
        }
    }
}
