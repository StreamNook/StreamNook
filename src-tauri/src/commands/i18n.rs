//! Tauri commands for UI localization.

use sn_i18n::LocaleBundlePayload;

/// Return the currently resolved locale bundle, detected OS locale, and revision.
/// Zero-arg async command so early WebView hydration never blocks the main thread
/// or races with `app.manage(AppState)`.
#[tauri::command]
pub async fn get_locale_bundle() -> Result<LocaleBundlePayload, String> {
    Ok(crate::services::i18n::current_payload())
}
