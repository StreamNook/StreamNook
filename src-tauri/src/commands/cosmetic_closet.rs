//! Tauri command wrappers for Cosmetic Look Presets ("Closet").

use crate::models::settings::CosmeticLook;
use crate::rt::AppHandle;
use crate::services::cosmetic_closet::{self, ClosetApplyResult};
use crate::AppState;
use tauri::State;

#[tauri::command]
pub async fn cosmetics_closet_get(state: State<'_, AppState>) -> Result<Vec<CosmeticLook>, String> {
    cosmetic_closet::get_looks(&state)
}

#[tauri::command]
pub async fn cosmetics_closet_save(
    app: AppHandle,
    state: State<'_, AppState>,
    look: CosmeticLook,
) -> Result<Vec<CosmeticLook>, String> {
    cosmetic_closet::save_look(&app, &state, look)
}

#[tauri::command]
pub async fn cosmetics_closet_delete(
    app: AppHandle,
    state: State<'_, AppState>,
    id: String,
) -> Result<Vec<CosmeticLook>, String> {
    cosmetic_closet::delete_look(&app, &state, &id)
}

#[tauri::command]
pub async fn cosmetics_closet_reorder(
    app: AppHandle,
    state: State<'_, AppState>,
    ordered_ids: Vec<String>,
) -> Result<Vec<CosmeticLook>, String> {
    cosmetic_closet::reorder_looks(&app, &state, &ordered_ids)
}

#[tauri::command]
pub async fn cosmetics_closet_apply(
    app: AppHandle,
    state: State<'_, AppState>,
    id: String,
    user_id: String,
    login: String,
) -> Result<ClosetApplyResult, String> {
    cosmetic_closet::apply_look(&app, &state, &id, user_id, login).await
}
