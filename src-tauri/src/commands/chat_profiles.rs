use crate::commands::settings::commit_settings_patch;
use crate::models::settings::{default_chat_profiles, AppState, ChatProfile};
use crate::rt::AppHandle;
use crate::services::chat_profiles::{ChatProfileRuntimeState, ChatProfiles};
use serde_json::{Map, Value};
use tauri::State;

#[tauri::command]
pub async fn get_chat_profile_state() -> Result<ChatProfileRuntimeState, String> {
    Ok(ChatProfiles::state())
}

#[tauri::command]
pub async fn set_active_chat_profile(
    app: AppHandle,
    profile_id: Option<String>,
    state: State<'_, AppState>,
) -> Result<ChatProfileRuntimeState, String> {
    let normalized = profile_id
        .map(|id| id.trim().to_string())
        .filter(|id| !id.is_empty());

    let pick_for_patch = normalized.clone();
    commit_settings_patch(&app, &state, None, |settings| {
        if let Some(ref id) = pick_for_patch {
            if !settings.chat_profiles.profiles.iter().any(|p| p.id == *id) {
                return Err("Unknown chat profile".to_string());
            }
        }
        if settings.chat_profiles.active_id == pick_for_patch {
            return Ok(Map::new());
        }
        let mut next = settings.chat_profiles.clone();
        next.active_id = pick_for_patch;
        let value = serde_json::to_value(&next).map_err(|e| e.to_string())?;
        let mut patch = Map::new();
        patch.insert("chat_profiles".to_string(), value);
        Ok(patch)
    })?;

    let snapshot = state.settings.lock().map_err(|e| e.to_string())?.clone();
    Ok(ChatProfiles::apply_manual_selection(normalized, &snapshot))
}

#[tauri::command]
pub async fn reset_builtin_chat_profile(
    app: AppHandle,
    profile_id: String,
    state: State<'_, AppState>,
) -> Result<ChatProfile, String> {
    let target = profile_id.trim();
    let Some(builtin) = default_chat_profiles().into_iter().find(|p| p.id == target) else {
        return Err("Unknown built-in chat profile".to_string());
    };

    let restored = builtin.clone();
    commit_settings_patch(&app, &state, None, |settings| {
        let mut next = settings.chat_profiles.clone();
        if let Some(slot) = next.profiles.iter_mut().find(|p| p.id == restored.id) {
            *slot = restored.clone();
        } else {
            next.profiles.push(restored.clone());
        }
        let value: Value = serde_json::to_value(&next).map_err(|e| e.to_string())?;
        let mut patch = Map::new();
        patch.insert("chat_profiles".to_string(), value);
        Ok(patch)
    })?;

    Ok(builtin)
}
