use crate::commands::settings::commit_settings_patch;
use crate::models::settings::AppState;
use crate::rt::AppHandle;
use crate::services::chat_translate::{
    self, TranslateRequest, TranslateResponse, TranslationProviderStatus,
};
use serde_json::Map;
use tauri::State;

#[tauri::command]
pub async fn translate_chat_message(
    request: TranslateRequest,
    state: State<'_, AppState>,
) -> Result<TranslateResponse, String> {
    let settings = { state.settings.lock().map_err(|e| e.to_string())?.clone() };
    chat_translate::translate_chat_message(request, &settings).await
}

#[tauri::command]
pub async fn set_translation_api_key(provider: String, api_key: String) -> Result<bool, String> {
    chat_translate::set_api_key(provider, api_key).await
}

#[tauri::command]
pub async fn get_translation_provider_status(
    state: State<'_, AppState>,
) -> Result<TranslationProviderStatus, String> {
    let settings = { state.settings.lock().map_err(|e| e.to_string())?.clone() };
    Ok(chat_translate::get_provider_status(&settings).await)
}

#[tauri::command]
pub async fn toggle_channel_auto_translate(
    app: AppHandle,
    channel: String,
    enabled: bool,
    state: State<'_, AppState>,
) -> Result<Vec<String>, String> {
    let normalized = channel.trim().to_ascii_lowercase();
    if normalized.is_empty() {
        return Err("Channel key is required.".to_string());
    }

    let key_for_patch = normalized.clone();
    commit_settings_patch(&app, &state, None, |settings| {
        let mut next = settings.chat_translation.clone();
        let mut channels = Vec::new();
        for ch in &next.auto_translate_channels {
            let clean = ch.trim().to_ascii_lowercase();
            if !clean.is_empty() && !channels.contains(&clean) {
                channels.push(clean);
            }
        }
        if enabled {
            if !channels.contains(&key_for_patch) {
                channels.push(key_for_patch.clone());
            }
        } else {
            channels.retain(|ch| ch != &key_for_patch);
        }
        if channels == next.auto_translate_channels {
            return Ok(Map::new());
        }
        next.auto_translate_channels = channels;
        let value = serde_json::to_value(&next).map_err(|e| e.to_string())?;
        let mut patch = Map::new();
        patch.insert("chat_translation".to_string(), value);
        Ok(patch)
    })?;

    let updated = state
        .settings
        .lock()
        .map_err(|e| e.to_string())?
        .chat_translation
        .auto_translate_channels
        .clone();
    Ok(updated)
}
