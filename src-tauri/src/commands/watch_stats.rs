//! Tauri commands for the member's "How you watch" section.

use crate::services::watch_stats::{self, WatchAnswer};

#[tauri::command]
pub async fn watch_stats_own(expected_id: String) -> Result<WatchAnswer, String> {
    watch_stats::get_own(&expected_id).await
}

#[tauri::command]
pub async fn watch_stats_public(user_id: String) -> Result<WatchAnswer, String> {
    watch_stats::get_public(&user_id).await
}
