//! Application localization service backed by `sn-i18n`.
//!
//! Owns the active Fluent translator, negotiates against `settings.app_language`
//! and the OS preferred locale list (`sys-locale`), broadcasts `app-locale-changed`
//! to every window, and nudges the desktop system tray on locale changes.

use std::sync::{Arc, Mutex, OnceLock, RwLock};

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

/// Format a message with named arguments in the active locale.
pub fn t_args(id: &str, args: &[(&str, FluentValue<'_>)]) -> String {
    translator().t_args(id, args)
}

/// Current wire payload for `get_locale_bundle`.
pub fn current_payload() -> LocaleBundlePayload {
    let guard = state_lock().read().unwrap_or_else(|e| e.into_inner());
    guard.payload()
}

/// Re-evaluate active locale from canonical settings and OS locales.
/// Emits `app-locale-changed` and refreshes the desktop tray only on actual changes.
pub fn refresh(settings: &Settings) {
    let _serial = REFRESH_LOCK.lock().unwrap_or_else(|e| e.into_inner());
    let device_locales: Vec<String> = sys_locale::get_locales().collect();
    let changed = {
        let mut guard = state_lock().write().unwrap_or_else(|e| e.into_inner());
        guard.apply_settings(settings.app_language.clone(), &device_locales)
    };
    let Some((payload, resolved_changed)) = changed else {
        return;
    };
    if let Some(app) = APP.get() {
        let _ = app.emit(APP_LOCALE_CHANGED_EVENT, payload);
        #[cfg(desktop)]
        if resolved_changed {
            crate::services::background_mode::refresh_tray(app);
        }
        #[cfg(not(desktop))]
        let _ = resolved_changed;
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
}
