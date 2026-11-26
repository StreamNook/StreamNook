//! The phones' dock working cards (DOCK.md slice 3): the Commands card's pad and its edits, and
//! the Moderation card's slots. Registered for the mobile shell only (`#[cfg(mobile)]` in
//! lib.rs, `permissions/mobile-commands.toml`).

use crate::models::settings::AppState;
use crate::rt::AppHandle;
use crate::services::command_catalog::user_commands;
use crate::services::dock_pad::{self, PadEdit, PadView};
use crate::services::mod_snapshot::{self, ModCard, ModInput};
use tauri::State;

/// The Commands card's line when no chip draws here (the registry's `empty`).
fn empty_line() -> &'static str {
    crate::services::watch_dock::KINDS.iter().find(|k| k.kind == "commands").map(|k| k.empty).unwrap_or("")
}

/// The pinned commands for the account's role in this room (`stream_manager_role`'s answer, the
/// same one the dock lays out by) as chips, each saying how it runs, and the whole saved list.
#[tauri::command]
pub fn dock_command_pad(state: State<'_, AppState>, role: Option<String>) -> Result<PadView, String> {
    let settings = state.settings.lock().map_err(|e| e.to_string())?;
    let user = user_commands(settings.extra.get("chat_commands"));
    Ok(dock_pad::pad(settings.watch_dock.commands.as_deref(), &user, role.as_deref(), true, empty_line()))
}

/// Pins, unpins or moves one command. Rust reads, changes and writes `watch_dock.commands` under
/// the settings lock (the phones never write that path), then answers the new pad.
#[tauri::command]
pub fn dock_command_pad_edit(app: AppHandle, state: State<'_, AppState>, edit: PadEdit, role: Option<String>) -> Result<PadView, String> {
    crate::commands::settings::commit_settings(&app, &state, &["watch_dock"], |s| {
        let user = user_commands(s.extra.get("chat_commands"));
        let next = dock_pad::edit(s.watch_dock.commands.as_deref(), &user, true, &edit);
        if s.watch_dock.commands.as_ref() == Some(&next) {
            return Ok(false);
        }
        s.watch_dock.commands = Some(next);
        Ok(true)
    })?;
    dock_command_pad(state, role)
}

/// The Moderation card's slots after this pass (`services/mod_snapshot.rs`).
#[tauri::command]
pub fn mod_card_next(input: ModInput) -> ModCard {
    mod_snapshot::next(&input)
}
