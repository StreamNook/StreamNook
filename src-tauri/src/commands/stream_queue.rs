//! Tauri command endpoints for managing and advancing the persistent Stream Queue.

use tauri::State;

use crate::models::settings::{AppState, QueuedStream, StreamQueueSettings};
use crate::rt::AppHandle;
use crate::services::stream_queue::{self, PopQueueOutcome, QueuedStreamStatus};
use crate::services::unified_discover::DiscoverRow;

#[tauri::command]
pub fn stream_queue_get(state: State<'_, AppState>) -> Result<StreamQueueSettings, String> {
    stream_queue::get_queue(&state)
}

#[tauri::command]
pub fn stream_queue_add(
    app: AppHandle,
    state: State<'_, AppState>,
    item: QueuedStream,
    prepend: Option<bool>,
) -> Result<StreamQueueSettings, String> {
    stream_queue::add_item(&app, &state, item, prepend.unwrap_or(false))
}

#[tauri::command]
pub fn stream_queue_remove(
    app: AppHandle,
    state: State<'_, AppState>,
    provider: String,
    login: String,
    user_id: Option<String>,
) -> Result<StreamQueueSettings, String> {
    stream_queue::remove_item(&app, &state, &provider, &login, user_id.as_deref())
}

#[tauri::command]
pub fn stream_queue_reorder(
    app: AppHandle,
    state: State<'_, AppState>,
    ordered_keys: Vec<String>,
) -> Result<StreamQueueSettings, String> {
    stream_queue::reorder_items(&app, &state, &ordered_keys)
}

#[tauri::command]
pub fn stream_queue_clear(
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<StreamQueueSettings, String> {
    stream_queue::clear_items(&app, &state)
}

#[tauri::command]
pub fn stream_queue_set_options(
    app: AppHandle,
    state: State<'_, AppState>,
    advance_on_offline: Option<bool>,
    advance_on_category_change: Option<bool>,
    skip_offline: Option<bool>,
) -> Result<StreamQueueSettings, String> {
    stream_queue::set_options(
        &app,
        &state,
        advance_on_offline,
        advance_on_category_change,
        skip_offline,
    )
}

#[tauri::command]
pub async fn stream_queue_status(
    state: State<'_, AppState>,
) -> Result<Vec<QueuedStreamStatus>, String> {
    stream_queue::queue_status(&state).await
}

#[tauri::command]
pub async fn stream_queue_pop_next(
    app: AppHandle,
    state: State<'_, AppState>,
    exclude_keys: Option<Vec<String>>,
    force_key: Option<String>,
) -> Result<Option<DiscoverRow>, String> {
    let excluded = exclude_keys.unwrap_or_default();
    match stream_queue::pop_next_target(&app, &state, &excluded, force_key.as_deref(), |_| true)
        .await
    {
        PopQueueOutcome::Loaded { stream, .. } => Ok(Some(stream)),
        PopQueueOutcome::AllOffline { .. }
        | PopQueueOutcome::Empty
        | PopQueueOutcome::Cancelled => Ok(None),
    }
}
