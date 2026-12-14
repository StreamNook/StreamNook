use crate::commands::settings::commit_settings_patch;
use crate::models::settings::AppState;
use crate::rt::AppHandle;
use crate::services::chat_translate::{self, Languages, Line, Offered, Sources, Translation};
use serde_json::Map;
use tauri::State;

fn target_for(picked: Option<String>, state: &AppState) -> Result<String, String> {
    let settings = state.settings.lock().map_err(|e| e.to_string())?;
    Ok(chat_translate::resolve_target_language(picked.as_deref(), &settings))
}

#[tauri::command]
pub async fn translate_chat_message(
    line: Line,
    target_language: Option<String>,
    state: State<'_, AppState>,
) -> Result<Translation, String> {
    let target = target_for(target_language, &state)?;
    chat_translate::translate_click(line, target).await
}

#[tauri::command]
pub async fn translate_chat_messages(
    lines: Vec<Line>,
    target_language: Option<String>,
    state: State<'_, AppState>,
) -> Result<Vec<Translation>, String> {
    let target = target_for(target_language, &state)?;
    let sources = Sources::of(&state.settings.lock().map_err(|e| e.to_string())?.chat_translation);
    chat_translate::translate_auto(lines, target, sources).await
}

#[derive(serde::Serialize)]
pub struct LanguagesView {
    /// The language messages are translated into when the person has not picked one.
    target: String,
    /// Every language that can be downloaded ahead of time.
    offered: Vec<Offered>,
    #[serde(flatten)]
    languages: Languages,
}

#[tauri::command]
pub async fn get_translation_languages(state: State<'_, AppState>) -> Result<LanguagesView, String> {
    let target = target_for(None, &state)?;
    Ok(LanguagesView { target, offered: chat_translate::offered(), languages: chat_translate::languages().await? })
}

#[tauri::command]
pub async fn get_translation_language(code: String, state: State<'_, AppState>) -> Result<(), String> {
    let target = target_for(None, &state)?;
    chat_translate::get_language(&code, &target).await
}

#[tauri::command]
pub async fn stop_translation_language(code: String) -> Result<(), String> {
    chat_translate::stop_language(&code).await
}

#[tauri::command]
pub async fn remove_translation_language(code: String) -> Result<(), String> {
    chat_translate::remove_language(&code).await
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
