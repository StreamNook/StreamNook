//! The Legendary Emotes commands: the status every surface reads, the Emote
//! Collection, opening and sharing Emote Chests, and marking what the viewer
//! has seen. Rust owns the state (`services::legendary_season`,
//! `services::legendary_chests`); these only hand it over.

use serde::Deserialize;

use crate::services::legendary_chests::{self, LegendaryCollection, LegendaryStatus, OpenStarted};
use crate::services::legendary_season;

/// What `legendary_ack` marks seen: the opened results (Done), the reveal
/// currently shown on screen (suppresses the held-results notice without
/// clearing held results), or the Emote Chests waiting (the strip's X or Open).
#[derive(Clone, Copy, Debug, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum AckKind {
    Results,
    Reveal,
    Chests,
}

#[tauri::command]
pub async fn legendary_status() -> LegendaryStatus {
    legendary_season::status()
}

#[tauri::command]
pub async fn legendary_collection(channel_id: Option<String>) -> LegendaryCollection {
    legendary_season::collection(channel_id.as_deref())
}

#[tauri::command]
pub async fn open_legendary_chests(channel_id: Option<String>) -> Result<OpenStarted, String> {
    crate::services::twitch_integrity::user_asked();
    legendary_chests::open(channel_id).await
}

#[tauri::command]
pub async fn share_legendary_pulls() -> Result<(), String> {
    crate::services::twitch_integrity::user_asked();
    legendary_chests::share().await
}

#[tauri::command]
pub async fn legendary_ack(kind: AckKind) {
    match kind {
        AckKind::Results => legendary_chests::ack_results(),
        AckKind::Reveal => legendary_chests::note_reveal_shown(),
        AckKind::Chests => legendary_season::ack_chests(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const COMMANDS: [&str; 5] =
        ["legendary_status", "legendary_collection", "open_legendary_chests", "share_legendary_pulls", "legendary_ack"];

    #[test]
    fn every_command_is_registered_and_allowed() {
        let lib = include_str!("../lib.rs");
        let allowed = include_str!("../../permissions/app-commands.toml");
        let mobile_only = include_str!("../../permissions/mobile-commands.toml");
        for name in COMMANDS {
            assert!(lib.contains(&format!("commands::legendary::{name},")), "{name} is not in generate_handler!");
            assert!(allowed.contains(&format!("\"{name}\"")), "{name} is not in app-commands.toml");
            assert!(!mobile_only.contains(&format!("\"{name}\"")), "{name} is in both permission files");
        }
    }

    #[test]
    fn ack_takes_the_three_kinds_the_pages_send() {
        assert_eq!(serde_json::from_str::<AckKind>("\"results\"").unwrap(), AckKind::Results);
        assert_eq!(serde_json::from_str::<AckKind>("\"reveal\"").unwrap(), AckKind::Reveal);
        assert_eq!(serde_json::from_str::<AckKind>("\"chests\"").unwrap(), AckKind::Chests);
        assert!(serde_json::from_str::<AckKind>("\"everything\"").is_err());
    }
}
