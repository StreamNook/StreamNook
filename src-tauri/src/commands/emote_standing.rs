//! The emote catalog's commands: the standing every surface draws, the main
//! window's pull of waiting Emote drops alerts, and the Rewards menu counts.

use crate::services::emote_alerts::EmoteAlertView;
use crate::services::emote_standing::{EmoteStanding, Refresh};
use serde::Serialize;

/// The emote catalog for the main account (services/emote_standing.rs).
/// Answers from what is stored at once; `refresh` says what may be read in
/// the background (`if_stale` when a surface opens, `now` when the person
/// asks), announced with `emote-standing-changed`.
#[tauri::command]
pub async fn get_emote_standing(refresh: Option<Refresh>) -> Result<EmoteStanding, String> {
    Ok(crate::services::emote_standing::get(refresh.unwrap_or_default()).await)
}

/// Emote drops alerts waiting for the main window, worded now; taking them
/// marks them delivered (services/emote_alerts.rs). Desktop.
#[tauri::command]
pub async fn take_emote_alerts() -> Vec<EmoteAlertView> {
    crate::services::emote_alerts::take().await
}

#[derive(Debug, Clone, Default, Serialize, PartialEq, Eq)]
pub struct RewardsCounts {
    pub drops: Option<u32>,
    pub badges: Option<u32>,
    pub emotes: Option<u32>,
}

/// What each Rewards section holds now, from stored answers only (never a
/// read): running Drops campaigns, badges earnable now, emotes earnable now.
/// A count is None when that section has no answer for this account yet.
#[tauri::command]
pub fn get_rewards_counts() -> RewardsCounts {
    let user_id = crate::services::account_store::AccountStore::primary()
        .map(|a| a.user_id)
        .filter(|u| !u.is_empty());
    let Some(user_id) = user_id else {
        return RewardsCounts::default();
    };
    RewardsCounts {
        drops: crate::services::rewards_drops::cached_campaign_count(),
        badges: crate::services::badge_standing::cached_missing_count(&user_id),
        emotes: crate::services::emote_standing::cached_earnable_count(&user_id),
    }
}
