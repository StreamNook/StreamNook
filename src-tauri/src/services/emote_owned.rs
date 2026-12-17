//! The Twitch emotes the signed-in account owns, account-wide, for the emote
//! catalog (`emote_standing`). Fed by every complete Helix read of the user's
//! emote list (`emote_service` calls `note_twitch_list`), and refreshed on its
//! own when the catalog asks and the copy is old.
//!
//! Helix leaves follower emotes out unless the read names a broadcaster, so
//! those are filed per broadcaster from the per-channel reads chat already
//! makes, in their own file.
//!
//! Rows are only ever replaced by a read whose every page answered, for the
//! account that is still the main one when the answer lands; a refused or
//! failed read keeps the old rows and marks them stale.

use crate::services::account_store::AccountStore;
use crate::services::emote_service::{Emote, HelixOutcome};
use once_cell::sync::Lazy;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;

const OWNED_FILE: &str = "emote_owned.json";
const FOLLOWERS_FILE: &str = "emote_followers.json";
pub const OWNED_TTL_MS: i64 = 10 * 60 * 1000;
const FAILED_RETRY_MS: i64 = 60 * 1000;
const FOLLOWER_CAP: usize = 200;

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct OwnedRow {
    pub id: String,
    pub name: String,
    #[serde(default)]
    pub emote_type: String,
    #[serde(default)]
    pub owner_id: String,
    #[serde(default)]
    pub animated: bool,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum OwnedState {
    Fresh,
    Stale,
    Failed,
    Missing,
}

#[derive(Clone, Debug, Default, Serialize, Deserialize)]
struct OwnedFile {
    user_id: String,
    fetched_ms: i64,
    rows: Vec<OwnedRow>,
}

#[derive(Clone, Debug, Default, Serialize, Deserialize)]
struct FollowersFile {
    user_id: String,
    by_broadcaster: HashMap<String, Vec<OwnedRow>>,
}

#[derive(Clone, Debug)]
pub struct OwnedSnapshot {
    pub rows: Vec<OwnedRow>,
    pub followers: Vec<OwnedRow>,
    pub fetched_ms: i64,
    pub state: OwnedState,
}

static OWNED: Lazy<Mutex<Option<OwnedFile>>> = Lazy::new(|| Mutex::new(None));
static FOLLOWERS: Lazy<Mutex<Option<FollowersFile>>> = Lazy::new(|| Mutex::new(None));
static LAST_FAILED: Lazy<Mutex<Option<(String, i64)>>> = Lazy::new(|| Mutex::new(None));
static IN_FLIGHT: Lazy<Mutex<Option<String>>> = Lazy::new(|| Mutex::new(None));
static FORCE_STALE: AtomicBool = AtomicBool::new(false);

fn now_ms() -> i64 {
    chrono::Utc::now().timestamp_millis()
}

fn data_path(name: &str) -> Option<std::path::PathBuf> {
    crate::services::twitch_service::get_app_data_dir().ok().map(|dir| dir.join(name))
}

fn write_json<T: Serialize>(name: &str, value: &T) {
    let Some(path) = data_path(name) else {
        return;
    };
    match serde_json::to_vec(value) {
        Ok(bytes) => {
            if let Err(e) = crate::services::token_vault::write_file_atomic(&path, &bytes) {
                log::warn!("[EmoteOwned] could not save {name}: {e}");
            }
        }
        Err(e) => log::warn!("[EmoteOwned] could not encode {name}: {e}"),
    }
}

fn read_json<T: for<'de> Deserialize<'de>>(name: &str) -> Option<T> {
    let bytes = std::fs::read(data_path(name)?).ok()?;
    serde_json::from_slice(&bytes).ok()
}

fn primary_user_id() -> Option<String> {
    AccountStore::primary().map(|a| a.user_id).filter(|id| !id.is_empty())
}

fn row_of(e: &Emote) -> OwnedRow {
    OwnedRow {
        id: e.id.clone(),
        name: e.name.clone(),
        emote_type: e.emote_type.clone().unwrap_or_default(),
        owner_id: e.owner_id.clone().unwrap_or_default(),
        animated: e.animated.unwrap_or(false),
    }
}

fn owned_for(user_id: &str) -> Option<OwnedFile> {
    let mut slot = OWNED.lock().unwrap_or_else(|e| e.into_inner());
    if slot.as_ref().map(|f| f.user_id != user_id).unwrap_or(true) {
        *slot = read_json::<OwnedFile>(OWNED_FILE).filter(|f| f.user_id == user_id);
    }
    slot.clone()
}

fn followers_for(user_id: &str) -> FollowersFile {
    let mut slot = FOLLOWERS.lock().unwrap_or_else(|e| e.into_inner());
    if slot.as_ref().map(|f| f.user_id != user_id).unwrap_or(true) {
        *slot = Some(
            read_json::<FollowersFile>(FOLLOWERS_FILE)
                .filter(|f| f.user_id == user_id)
                .unwrap_or_else(|| FollowersFile { user_id: user_id.to_string(), ..Default::default() }),
        );
    }
    slot.clone().unwrap_or_default()
}

fn save_owned(user_id: &str, rows: Vec<OwnedRow>) -> bool {
    let file = OwnedFile {
        user_id: user_id.to_string(),
        fetched_ms: now_ms(),
        rows,
    };
    let changed = {
        let mut slot = OWNED.lock().unwrap_or_else(|e| e.into_inner());
        let changed = slot
            .as_ref()
            .map(|f| f.user_id != file.user_id || f.rows != file.rows)
            .unwrap_or(true);
        *slot = Some(file.clone());
        changed
    };
    *LAST_FAILED.lock().unwrap_or_else(|e| e.into_inner()) = None;
    FORCE_STALE.store(false, Ordering::Release);
    write_json(OWNED_FILE, &file);
    log::info!("[EmoteOwned] saved {} owned emotes for {}", file.rows.len(), user_id);
    changed
}

fn non_follower_rows(emotes: &[Emote]) -> Vec<OwnedRow> {
    emotes
        .iter()
        .filter(|e| e.emote_type.as_deref() != Some("follower"))
        .map(row_of)
        .collect()
}

/// Every complete read of a user's Helix emote list lands here
/// (`emote_service::fetch_user_twitch_emotes_inner`). An account-wide read
/// replaces the owned rows; a per-broadcaster read files that broadcaster's
/// follower emotes and also refreshes the account-wide rows (Helix always
/// returns the full account-wide list alongside the broadcaster's followers).
/// Only for the main account, and only when every page answered.
pub fn note_twitch_list(user_id: &str, broadcaster_id: Option<&str>, emotes: &[Emote], complete: bool) {
    if !complete {
        log::debug!("[EmoteOwned] ignoring incomplete Helix list for {user_id}");
        return;
    }
    let primary = primary_user_id();
    if primary.as_deref() != Some(user_id) {
        log::debug!("[EmoteOwned] ignoring Helix list for {user_id} (primary is {:?})", primary);
        return;
    }
    match broadcaster_id {
        None => {
            if save_owned(user_id, emotes.iter().map(row_of).collect()) {
                crate::services::emote_standing::changed();
            }
        }
        Some(broadcaster) => {
            let owned_changed = save_owned(user_id, non_follower_rows(emotes));
            let rows: Vec<OwnedRow> = emotes
                .iter()
                .filter(|e| e.emote_type.as_deref() == Some("follower") && e.owner_id.as_deref() == Some(broadcaster))
                .map(row_of)
                .collect();
            let mut file = followers_for(user_id);
            let before = file.by_broadcaster.get(broadcaster).cloned().unwrap_or_default();
            let followers_changed = before != rows;
            if followers_changed {
                if rows.is_empty() {
                    file.by_broadcaster.remove(broadcaster);
                } else {
                    file.by_broadcaster.insert(broadcaster.to_string(), rows);
                }
                while file.by_broadcaster.len() > FOLLOWER_CAP {
                    let Some(key) = file.by_broadcaster.keys().next().cloned() else { break };
                    file.by_broadcaster.remove(&key);
                }
                *FOLLOWERS.lock().unwrap_or_else(|e| e.into_inner()) = Some(file.clone());
                write_json(FOLLOWERS_FILE, &file);
            }
            if owned_changed || followers_changed {
                crate::services::emote_standing::changed();
            }
        }
    }
}

/// A claim may have granted an emote: the next catalog read refreshes.
pub fn mark_stale() {
    FORCE_STALE.store(true, Ordering::Release);
}

/// Whether an owned-emote Helix read is currently running for `user_id`.
pub fn is_in_flight(user_id: &str) -> bool {
    IN_FLIGHT.lock().unwrap_or_else(|e| e.into_inner()).as_deref() == Some(user_id)
}

/// What the main account owns, as stored. Never waits on the network.
pub fn snapshot(user_id: &str) -> OwnedSnapshot {
    let owned = owned_for(user_id);
    let followers: Vec<OwnedRow> = followers_for(user_id).by_broadcaster.into_values().flatten().collect();
    let failed = LAST_FAILED
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .as_ref()
        .is_some_and(|(u, _)| u == user_id);
    let now = now_ms();
    match owned {
        Some(file) => {
            let old = now - file.fetched_ms >= OWNED_TTL_MS || FORCE_STALE.load(Ordering::Acquire);
            OwnedSnapshot {
                state: if failed || old { OwnedState::Stale } else { OwnedState::Fresh },
                fetched_ms: file.fetched_ms,
                rows: file.rows,
                followers,
            }
        }
        None => OwnedSnapshot {
            state: if failed { OwnedState::Failed } else { OwnedState::Missing },
            fetched_ms: 0,
            rows: Vec::new(),
            followers,
        },
    }
}

fn is_due_at(user_id: &str, now: i64) -> bool {
    if FORCE_STALE.load(Ordering::Acquire) {
        return true;
    }
    if let Some((failed_user, failed_at)) = LAST_FAILED.lock().unwrap_or_else(|e| e.into_inner()).as_ref() {
        if failed_user == user_id && now - *failed_at < FAILED_RETRY_MS {
            return false;
        }
    }
    snapshot(user_id).state != OwnedState::Fresh
}

pub fn is_due(user_id: &str) -> bool {
    is_due_at(user_id, now_ms())
}

struct FlightGuard;
impl Drop for FlightGuard {
    fn drop(&mut self) {
        *IN_FLIGHT.lock().unwrap_or_else(|e| e.into_inner()) = None;
    }
}

fn record_failed(user_id: &str) {
    *LAST_FAILED.lock().unwrap_or_else(|e| e.into_inner()) = Some((user_id.to_string(), now_ms()));
    crate::services::emote_standing::changed();
}

/// Manual refresh: clears any recent failure cooldown and starts a read now.
pub fn spawn_refresh_now() {
    *LAST_FAILED.lock().unwrap_or_else(|e| e.into_inner()) = None;
    spawn_refresh();
}

/// One account-wide Helix read for the main account, unless one is already
/// running for it. The answer lands through `note_twitch_list`; a refused or
/// failed read marks the copy stale and says so.
pub fn spawn_refresh() {
    let Some(user_id) = primary_user_id() else {
        return;
    };
    {
        let mut slot = IN_FLIGHT.lock().unwrap_or_else(|e| e.into_inner());
        if slot.as_deref() == Some(user_id.as_str()) {
            return;
        }
        *slot = Some(user_id.clone());
    }
    tauri::async_runtime::spawn(async move {
        let _guard = FlightGuard;
        let token = match crate::services::twitch_service::TwitchService::get_token().await {
            Ok(t) if !t.is_empty() => t,
            Ok(_) => {
                log::warn!("[EmoteOwned] empty Twitch token for {user_id}");
                record_failed(&user_id);
                return;
            }
            Err(e) => {
                log::warn!("[EmoteOwned] could not read Twitch token for {user_id}: {e}");
                record_failed(&user_id);
                return;
            }
        };
        let service = app_emote_service().await;
        let (mut outcome, mut res) = service.fetch_user_twitch_emotes_typed(Some(&token), None).await;
        if outcome == HelixOutcome::Refused {
            log::warn!("[EmoteOwned] Helix refused token for {user_id}, attempting token refresh");
            if let Ok(fresh) = crate::services::twitch_service::TwitchService::get_token_after_reject(&token).await {
                if !fresh.is_empty() {
                    let retry = service.fetch_user_twitch_emotes_typed(Some(&fresh), None).await;
                    outcome = retry.0;
                    res = retry.1;
                }
            }
        }
        if outcome != HelixOutcome::Answered {
            log::warn!("[EmoteOwned] Helix emote read failed for {user_id}: outcome={outcome:?} err={:?}", res.err());
            record_failed(&user_id);
        } else {
            // Ensure surfaces clear the in-flight refreshing state even when the
            // owned list matched what was already stored.
            crate::services::emote_standing::changed();
        }
    });
}

async fn app_emote_service() -> crate::services::emote_service::EmoteService {
    use tauri::Manager;
    let app = crate::services::emote_standing::app_handle()
        .or_else(crate::services::providers::app_handle);
    if let Some(app) = app {
        if let Some(state) = app.try_state::<crate::commands::emotes::EmoteServiceState>() {
            return state.0.read().await.clone();
        }
    }
    crate::services::emote_service::EmoteService::new()
}

/// The main account changed: forget the other account's rows in memory.
pub fn account_changed() {
    *OWNED.lock().unwrap_or_else(|e| e.into_inner()) = None;
    *FOLLOWERS.lock().unwrap_or_else(|e| e.into_inner()) = None;
    *LAST_FAILED.lock().unwrap_or_else(|e| e.into_inner()) = None;
}

#[cfg(test)]
mod tests {
    use super::*;

    fn emote(id: &str, kind: &str, owner: &str) -> Emote {
        serde_json::from_value(serde_json::json!({
            "id": id, "name": id, "url": "", "provider": "twitch",
            "emote_type": kind, "owner_id": owner,
        }))
        .unwrap()
    }

    #[test]
    fn rows_keep_type_owner_and_animation() {
        let mut e = emote("1", "follower", "42");
        e.animated = Some(true);
        let row = row_of(&e);
        assert_eq!((row.emote_type.as_str(), row.owner_id.as_str(), row.animated), ("follower", "42", true));
    }

    #[test]
    fn broadcaster_list_keeps_account_wide_rows_without_followers() {
        let list = vec![
            emote("1", "follower", "42"),
            emote("2", "rewards", ""),
            emote("3", "subscriptions", "99"),
            emote("4", "twofactor", ""),
        ];
        let rows = non_follower_rows(&list);
        let ids: Vec<&str> = rows.iter().map(|r| r.id.as_str()).collect();
        assert_eq!(ids, ["2", "3", "4"]);
    }

    #[test]
    fn failed_refresh_cools_down_until_retry_window_or_forced_stale() {
        *OWNED.lock().unwrap_or_else(|e| e.into_inner()) = None;
        FORCE_STALE.store(false, Ordering::Release);
        *LAST_FAILED.lock().unwrap_or_else(|e| e.into_inner()) = Some(("u-cooldown".into(), 10_000));
        assert!(!is_due_at("u-cooldown", 10_000 + FAILED_RETRY_MS - 1));
        assert!(is_due_at("u-cooldown", 10_000 + FAILED_RETRY_MS));
        mark_stale();
        assert!(is_due_at("u-cooldown", 10_000 + 1));
        FORCE_STALE.store(false, Ordering::Release);
        *LAST_FAILED.lock().unwrap_or_else(|e| e.into_inner()) = None;
    }
}
