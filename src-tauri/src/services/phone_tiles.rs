//! Live tiles on the phone's own screen, beside the main player.
//!
//! The main player (the solo relay) keeps its chat, controls and gestures; up to
//! three more streams play in small muted tiles over its corner. Each tile is a
//! MultiNook relay tile (`commands::multi_nook::start_multi_nook`), the same
//! pipeline the desktop grid uses, so ad filtering and every platform's relay
//! behave as they do there. The page keeps the list of tiles and what to do when
//! one is tapped; this only starts and stops the relays.
#![cfg(target_os = "android")]

use crate::models::settings::AppState;
use crate::rt::AppHandle;
use serde::Serialize;
use std::sync::atomic::{AtomicU64, Ordering};
use tauri::State;

/// A tile is a few hundred pixels wide at most, so a low rung is all it can show,
/// and up to seven decoders (these three and the other screen's four) add up.
const TILE_QUALITY: &str = "360p";

static NEXT_TILE: AtomicU64 = AtomicU64::new(1);

#[derive(Serialize)]
pub struct PhoneTileStart {
    pub id: String,
    /// The relay's playlist for the tile.
    pub url: String,
}

/// Start a tile for a channel and return where to play it.
#[tauri::command]
pub async fn phone_tile_start(
    provider: String,
    login: String,
    watch_url: Option<String>,
    state: State<'_, AppState>,
) -> Result<PhoneTileStart, String> {
    let provider = if provider.is_empty() { "twitch".to_string() } else { provider };
    let page = crate::services::tv_screen::tile_url(&provider, &login, watch_url.as_deref())?;
    let id = format!("phonetile-{}", NEXT_TILE.fetch_add(1, Ordering::Relaxed));
    let url = crate::commands::multi_nook::start_multi_nook(
        id.clone(),
        page,
        TILE_QUALITY.to_string(),
        Some(provider),
        None,
        state,
    )
    .await?;
    Ok(PhoneTileStart { id, url })
}

#[tauri::command]
pub async fn phone_tile_stop(app: AppHandle, id: String) -> Result<(), String> {
    crate::commands::multi_nook::stop_multi_nook(app, id).await
}
