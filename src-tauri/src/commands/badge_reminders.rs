use crate::rt::AppHandle;
use crate::services::account_store::AccountStore;
use crate::services::badge_reminders::{
    self, BadgeReminderStatus, BadgeReminderView, ScheduledBadgeReminder,
};
use crate::services::badge_standing::{self, CollectionState};
use crate::services::badge_widget_snapshot::{self, WidgetSnapshot};
use crate::services::inbound_link::{self, InboundLink};

#[tauri::command]
pub async fn get_widget_snapshot(
    app: AppHandle,
    include_emotes: Option<bool>,
) -> Result<WidgetSnapshot, String> {
    Ok(badge_widget_snapshot::build_widget_snapshot(&app, include_emotes.unwrap_or(false)).await)
}

#[tauri::command]
pub async fn take_badge_reminders() -> Vec<BadgeReminderView> {
    badge_reminders::take_pending().await
}

#[tauri::command]
pub async fn get_scheduled_badge_reminders(
    app: AppHandle,
) -> Result<Vec<ScheduledBadgeReminder>, String> {
    Ok(badge_reminders::scheduled_plan(&app).await)
}

#[tauri::command]
pub async fn get_badge_reminder_status(
    app: AppHandle,
    key: String,
) -> Result<BadgeReminderStatus, String> {
    Ok(badge_reminders::badge_status(&app, &key).await)
}

#[tauri::command]
pub async fn get_tracked_badge_reminders() -> Vec<String> {
    badge_reminders::get_tracked_keys().await
}

#[tauri::command]
pub async fn set_badge_reminder_tracked(
    app: AppHandle,
    key: String,
    tracked: bool,
    override_lead_hours: Option<u32>,
) -> Result<BadgeReminderStatus, String> {
    badge_reminders::set_tracked(&app, &key, tracked, override_lead_hours).await
}

#[tauri::command]
pub async fn get_widget_favorite_badges() -> Vec<String> {
    let Some(primary) = AccountStore::primary() else {
        return Vec::new();
    };
    let now_ms = chrono::Utc::now().timestamp_millis();
    let resolved = badge_standing::resolved_catalogue(None, now_ms).await;
    let owned_ref =
        (resolved.collection_state == CollectionState::Complete).then_some(&resolved.owned);
    badge_widget_snapshot::get_favorites(&primary.user_id, owned_ref)
}

#[tauri::command]
pub async fn set_widget_favorite_badge(key: String, pinned: bool) -> Result<Vec<String>, String> {
    let Some(primary) = AccountStore::primary() else {
        return Err("not_signed_in".to_string());
    };
    let now_ms = chrono::Utc::now().timestamp_millis();
    let resolved = badge_standing::resolved_catalogue(None, now_ms).await;
    badge_widget_snapshot::set_favorite(
        &primary.user_id,
        &key,
        pinned,
        &resolved.owned,
        resolved.collection_state == CollectionState::Complete,
    )
}

#[tauri::command]
pub fn parse_inbound_link(url: String) -> Option<InboundLink> {
    url::Url::parse(&url).ok().and_then(|u| inbound_link::route(&u))
}
