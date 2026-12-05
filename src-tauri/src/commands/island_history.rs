//! The notification centre's own history. All of it lives in
//! `services::island_history`; these only hand it to the island.

use crate::services::island_history::{self, Edit, HistoryView};

/// The history, newest first.
#[tauri::command]
pub async fn get_island_history() -> HistoryView {
    island_history::view()
}

/// Something happened to the history (a new entry, one read or gone, all read,
/// cleared); answers with the list after it.
#[tauri::command]
pub async fn edit_island_history(edit: Edit) -> HistoryView {
    island_history::edit(edit)
}
