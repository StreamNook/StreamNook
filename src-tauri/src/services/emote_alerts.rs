//! Emote drops alerts: a new emote to earn, and one you started that closes
//! within a day. Desktop and Android.
//!
//! An alert is a pending item until a route that reaches a person takes it:
//! the main window's own pull (`take_emote_alerts`, on mount and on the
//! `emote-alerts-pending` ping), a system notification the OS allows, a
//! MultiChat card, or on Android the background worker's post. A window that
//! is not listening yet, or a toast the OS will not show, leaves it pending.
//!
//! "New" means the campaign started after alerts were last turned on
//! (`emote_drops_enabled_at_ms`) and within the last week, so a launch, a
//! re-enable or an account switch never announces what was already running.

use crate::models::drops::InventoryResponse;
use crate::services::emote_standing::{self, EmoteCampaign};
use once_cell::sync::Lazy;
use serde::{Deserialize, Serialize};
use sn_i18n::{FluentValue, Translator};
use std::collections::HashMap;
use std::sync::atomic::{AtomicBool, Ordering};

pub const EMOTE_ALERTS_PENDING_EVENT: &str = "emote-alerts-pending";
const ALERTS_FILE: &str = "emote_drop_alerts.json";
const DAY_MS: i64 = 24 * 3_600_000;
const NEW_WINDOW_MS: i64 = 7 * DAY_MS;
pub const CATALOG_TAB: &str = "twitch-emotes";

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum AlertKind {
    New,
    Closing,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Alert {
    pub key: String,
    pub kind: AlertKind,
    pub campaign_id: String,
    pub drop_id: String,
    pub benefit_id: String,
    pub emote: String,
    pub game: String,
    pub image_url: String,
    pub end_ms: i64,
    pub created_ms: i64,
    #[serde(default)]
    pub done: u32,
    #[serde(default)]
    pub total: u32,
}

#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct Store {
    pub user_id: String,
    pub floor_ms: i64,
    pub pending: Vec<Alert>,
    /// Alert key -> when it may be forgotten (campaign end + 1 day).
    pub delivered: HashMap<String, i64>,
}

/// An alert worded for the page: the Island entry and its toast.
#[derive(Clone, Debug, Serialize)]
pub struct EmoteAlertView {
    pub id: String,
    pub kind: AlertKind,
    pub title: String,
    pub body: String,
    pub image_url: String,
    pub action_label: String,
    pub tab: String,
}

static ALERTS: Lazy<tokio::sync::Mutex<()>> = Lazy::new(|| tokio::sync::Mutex::new(()));
static RUNNING: AtomicBool = AtomicBool::new(false);
static AGAIN: AtomicBool = AtomicBool::new(false);

/// Whether a campaign is news: it started after alerts were turned on and
/// within the last week. The favorite-drops alert asks the same question, so a
/// campaign is announced by exactly one of them.
pub fn announces_as_new(start_ms: i64, floor_ms: i64, now_ms: i64) -> bool {
    start_ms <= now_ms && start_ms >= floor_ms.max(now_ms - NEW_WINDOW_MS)
}

fn new_key(campaign_id: &str) -> String {
    format!("{campaign_id}:new")
}

fn closing_key(campaign_id: &str) -> String {
    format!("{campaign_id}:closing")
}

fn alert_for(kind: AlertKind, c: &EmoteCampaign, drop: &emote_standing::EmoteDrop, done: u32, now: i64) -> Alert {
    Alert {
        key: match kind {
            AlertKind::New => new_key(&c.id),
            AlertKind::Closing => closing_key(&c.id),
        },
        kind,
        campaign_id: c.id.clone(),
        drop_id: drop.drop_id.clone(),
        benefit_id: drop.benefit_id.clone(),
        emote: drop.name.clone(),
        game: c.game.clone(),
        image_url: drop.image_url.clone(),
        end_ms: c.end_ms,
        created_ms: now,
        done,
        total: drop.required_minutes,
    }
}

/// Whether an alert still says something true: its campaign is still running,
/// its emote not claimed, and a "new" one is still within its week.
fn still_true(a: &Alert, campaigns: &[EmoteCampaign], claimed: &HashMap<String, i64>, now: i64) -> bool {
    a.end_ms > now
        && !claimed.contains_key(&a.benefit_id)
        && campaigns.iter().any(|c| c.id == a.campaign_id)
        && (a.kind != AlertKind::New || now - a.created_ms <= NEW_WINDOW_MS)
}

/// Adds the alerts these campaigns call for. Pure. `inventory` is a fresh
/// read for the Drops account, or None, in which case no closing alert is
/// raised (it would be a guess about progress).
pub fn evaluate(
    store: &mut Store,
    user_id: &str,
    floor_ms: i64,
    campaigns: &[EmoteCampaign],
    inventory: Option<&InventoryResponse>,
    now: i64,
) {
    if store.user_id != user_id || store.floor_ms != floor_ms {
        let delivered = if store.user_id == user_id { std::mem::take(&mut store.delivered) } else { HashMap::new() };
        *store = Store { user_id: user_id.to_string(), floor_ms, pending: Vec::new(), delivered };
    }
    store.delivered.retain(|_, forget_at| *forget_at > now);
    let claimed = emote_standing::claimed_benefits(inventory);
    store.pending.retain(|a| still_true(a, campaigns, &claimed, now));
    let known = |store: &Store, key: &str| store.delivered.contains_key(key) || store.pending.iter().any(|a| a.key == key);

    for c in campaigns {
        if c.end_ms <= now {
            continue;
        }
        let Some(first) = c.drops.iter().find(|d| !claimed.contains_key(&d.benefit_id)) else {
            continue;
        };
        if announces_as_new(c.start_ms, floor_ms, now) && !known(store, &new_key(&c.id)) {
            store.pending.push(alert_for(AlertKind::New, c, first, 0, now));
        }
    }

    let Some(inv) = inventory else { return };
    let progress = emote_standing::drop_progress(Some(inv));
    for c in campaigns {
        if c.end_ms <= now || c.end_ms - now > DAY_MS || known(store, &closing_key(&c.id)) {
            continue;
        }
        let started = c.drops.iter().find(|d| {
            !claimed.contains_key(&d.benefit_id)
                && progress.get(&d.drop_id).is_some_and(|(minutes, is_claimed)| *minutes > 0 && !is_claimed)
        });
        if let Some(d) = started {
            let done = progress.get(&d.drop_id).map(|(m, _)| *m).unwrap_or(0);
            store.pending.push(alert_for(AlertKind::Closing, c, d, done, now));
        }
    }
}

/// Moves `taken` alerts from pending to delivered.
pub fn mark_delivered(store: &mut Store, taken: &[String]) {
    let mut moved = Vec::new();
    store.pending.retain(|a| {
        if taken.contains(&a.key) {
            moved.push((a.key.clone(), a.end_ms + DAY_MS));
            false
        } else {
            true
        }
    });
    store.delivered.extend(moved);
}

fn ends_text(end_ms: i64, now: i64, tr: &Translator) -> String {
    let local = chrono::DateTime::from_timestamp_millis(end_ms).map(|d| d.with_timezone(&chrono::Local));
    let time = local.map(|d| d.format("%H:%M").to_string()).unwrap_or_default();
    let hours = (end_ms - now).max(0) / 3_600_000;
    if hours < 24 {
        tr.t_args("emote-catalog-alert-ends-today", &[("time", FluentValue::from(time))])
    } else {
        tr.t_args("emote-catalog-alert-ends-days", &[("days", FluentValue::from(hours / 24))])
    }
}

pub fn word(a: &Alert, now: i64, tr: &Translator) -> EmoteAlertView {
    let ends = ends_text(a.end_ms, now, tr);
    let (title, body) = match a.kind {
        AlertKind::New => (
            tr.t("emote-catalog-alert-new-title"),
            tr.t_args(
                "emote-catalog-alert-new-body",
                &[
                    ("emote", FluentValue::from(a.emote.clone())),
                    ("game", FluentValue::from(a.game.clone())),
                    ("ends", FluentValue::from(ends)),
                ],
            ),
        ),
        AlertKind::Closing => (
            tr.t("emote-catalog-alert-closing-title"),
            tr.t_args(
                "emote-catalog-alert-closing-body",
                &[
                    ("emote", FluentValue::from(a.emote.clone())),
                    ("game", FluentValue::from(a.game.clone())),
                    ("ends", FluentValue::from(ends)),
                    ("done", FluentValue::from(i64::from(a.done))),
                    ("total", FluentValue::from(i64::from(a.total))),
                ],
            ),
        ),
    };
    EmoteAlertView {
        id: format!("emote-drop:{}", a.key),
        kind: a.kind,
        title,
        body,
        image_url: a.image_url.clone(),
        action_label: tr.t("emote-catalog-alert-open"),
        tab: CATALOG_TAB.to_string(),
    }
}

fn store_path() -> Option<std::path::PathBuf> {
    crate::services::twitch_service::get_app_data_dir().ok().map(|dir| dir.join(ALERTS_FILE))
}

pub fn load_store() -> Store {
    store_path()
        .and_then(|p| std::fs::read(p).ok())
        .and_then(|bytes| serde_json::from_slice(&bytes).ok())
        .unwrap_or_default()
}

pub fn save_store(store: &Store) {
    let Some(path) = store_path() else { return };
    if let Ok(bytes) = serde_json::to_vec(store) {
        if let Err(e) = crate::services::token_vault::write_file_atomic(&path, &bytes) {
            log::warn!("[EmoteAlerts] could not save the alert store: {e}");
        }
    }
}

/// What the run needs from settings and accounts, or None when alerts are off.
struct Gate {
    user_id: String,
    floor_ms: i64,
}

fn desktop_gate() -> Option<Gate> {
    use tauri::Manager;
    let app = crate::services::providers::app_handle()?;
    let state = app.try_state::<crate::models::settings::AppState>()?;
    let settings = state.settings.lock().unwrap_or_else(|e| e.into_inner());
    if !settings.emote_drops_on() {
        return None;
    }
    let floor_ms = settings.emote_drops_enabled_at_ms?;
    drop(settings);
    let user_id = crate::services::account_store::AccountStore::primary().map(|a| a.user_id).filter(|u| !u.is_empty())?;
    Some(Gate { user_id, floor_ms })
}

/// One alert pass, single flight: a pass asked for while one runs runs once more after it.
pub fn spawn_run() {
    AGAIN.store(true, Ordering::Release);
    if RUNNING.swap(true, Ordering::AcqRel) {
        return;
    }
    tauri::async_runtime::spawn(async {
        while AGAIN.swap(false, Ordering::AcqRel) {
            run_once().await;
        }
        RUNNING.store(false, Ordering::Release);
        if AGAIN.load(Ordering::Acquire) {
            spawn_run();
        }
    });
}

async fn run_once() {
    let Some(gate) = desktop_gate() else { return };
    let now = chrono::Utc::now().timestamp_millis();
    let campaigns = emote_standing::current_subset();
    let drops_is_main = crate::services::drops_service::drops_user_id().as_deref() == Some(gate.user_id.as_str());
    let inventory = if drops_is_main { fresh_inventory(&campaigns, now).await } else { None };
    let _lock = ALERTS.lock().await;
    let mut store = load_store();
    evaluate(&mut store, &gate.user_id, gate.floor_ms, &campaigns, inventory.as_ref(), now);
    #[cfg(desktop)]
    flush_desktop(&mut store, now).await;
    save_store(&store);
}

/// The cached inventory, or one read when a started campaign closes within a
/// day and the cache has nothing; read before any lock is taken.
async fn fresh_inventory(campaigns: &[EmoteCampaign], now: i64) -> Option<InventoryResponse> {
    if let Some(inv) = emote_standing::cached_inventory().await {
        return Some(inv);
    }
    let closing_soon = campaigns.iter().any(|c| c.end_ms > now && c.end_ms - now <= DAY_MS);
    if !closing_soon {
        return None;
    }
    use tauri::Manager;
    let app = crate::services::providers::app_handle()?;
    let state = app.try_state::<crate::models::settings::AppState>()?;
    let handles = state.drops_service.lock().await.read_handles();
    crate::services::drops_service::DropsService::fetch_inventory_with(
        &handles.client,
        &handles.device_id,
        &handles.session_id,
        120,
    )
    .await
    .ok()
    .map(|(inv, _)| inv)
}

#[cfg(desktop)]
async fn flush_desktop(store: &mut Store, now: i64) {
    use crate::commands::notification_mirror::{self, NoticeAction, Route};
    use tauri::{Emitter, Manager};
    if store.pending.is_empty() {
        return;
    }
    let Some(app) = crate::services::providers::app_handle() else { return };
    if app.get_webview_window("main").is_some_and(|w| notification_mirror::on_screen(&w)) {
        let _ = app.emit_to("main", EMOTE_ALERTS_PENDING_EVENT, ());
        return;
    }
    let route = notification_mirror::current_route(&app);
    let allowed = match route {
        Route::System => crate::services::system_notify::permission(false).await
            == crate::services::system_notify::Permission::Granted,
        Route::MultiChat(_) => true,
        Route::Nowhere => false,
    };
    if !allowed {
        return;
    }
    let tr = crate::services::i18n::translator();
    let mut taken = Vec::new();
    for a in store.pending.clone() {
        let view = word(&a, now, &tr);
        let notice = notification_mirror::MirroredNotice {
            id: view.id.clone(),
            kind: "emote_drops".to_string(),
            title: view.title,
            body: view.body,
            quote: None,
            image_url: Some(view.image_url).filter(|u| !u.is_empty()),
            round_image: false,
            action_label: Some(view.action_label),
            action: Some(NoticeAction::Badges { tab: Some(CATALOG_TAB.to_string()), badge_key: None }),
            reply: None,
        };
        if notification_mirror::deliver_with(app.clone(), notice, None).await.is_some() {
            taken.push(a.key);
        }
    }
    mark_delivered(store, &taken);
}

#[cfg(desktop)]
static TICKER: Lazy<std::sync::Mutex<Option<tauri::async_runtime::JoinHandle<()>>>> =
    Lazy::new(|| std::sync::Mutex::new(None));

/// Starts or stops the hourly alert pass with the settings: running only
/// while Emote drops alerts are on. Called at boot and after every settings
/// save; a save that leaves the answer unchanged changes nothing.
pub fn settings_changed(settings: &crate::models::settings::Settings) {
    #[cfg(desktop)]
    {
        let want = settings.emote_drops_on();
        let mut slot = TICKER.lock().unwrap_or_else(|e| e.into_inner());
        if want == slot.is_some() {
            return;
        }
        if let Some(handle) = slot.take() {
            handle.abort();
        }
        if want {
            *slot = Some(tauri::async_runtime::spawn(tick()));
        }
    }
    #[cfg(not(desktop))]
    let _ = settings;
}

/// Each hour: when someone can be reached and the campaign list is over an
/// hour old, read it (a plain read that leaves drop progress alone); then run
/// an alert pass, which also catches a started campaign crossing into its
/// last day.
#[cfg(desktop)]
async fn tick() {
    use tauri::Manager;
    loop {
        tokio::time::sleep(std::time::Duration::from_secs(3_600)).await;
        let Some(app) = crate::services::providers::app_handle() else { continue };
        let reachable = app
            .get_webview_window("main")
            .is_some_and(|w| crate::commands::notification_mirror::on_screen(&w))
            || (crate::commands::notification_mirror::current_route(&app)
                == crate::commands::notification_mirror::Route::System
                && crate::services::system_notify::permission(false).await
                    == crate::services::system_notify::Permission::Granted);
        if reachable && crate::services::drops_auth_service::DropsAuthService::is_authenticated().await {
            if let Some(state) = app.try_state::<crate::models::settings::AppState>() {
                let handles = state.drops_service.lock().await.read_handles();
                let old = handles
                    .cached_campaigns
                    .read()
                    .await
                    .as_ref()
                    .map(|(_, at)| (chrono::Utc::now() - *at).num_seconds() >= 3_600)
                    .unwrap_or(true);
                if old {
                    if let Ok(list) = crate::services::drops_service::DropsService::fetch_active_campaigns(
                        &handles.client,
                        &handles.device_id,
                        &handles.session_id,
                    )
                    .await
                    {
                        crate::services::drops_service::store_campaigns(&handles.cached_campaigns, &list).await;
                    }
                }
            }
        }
        spawn_run();
    }
}

/// The main window came back on screen: alerts that waited are offered again.
pub fn main_shown() {
    #[cfg(desktop)]
    spawn_run();
}

/// The main window's pull: the pending alerts worded now, which this marks
/// delivered. Empty while alerts are off, and while the campaign list has not
/// been read yet (nothing to check them against; the first fill pings again).
pub async fn take() -> Vec<EmoteAlertView> {
    let Some(gate) = desktop_gate() else { return Vec::new() };
    if !emote_standing::campaigns_known() {
        return Vec::new();
    }
    let now = chrono::Utc::now().timestamp_millis();
    let campaigns = emote_standing::current_subset();
    let inventory = emote_standing::cached_inventory().await;
    let _lock = ALERTS.lock().await;
    let mut store = load_store();
    if store.user_id != gate.user_id || store.floor_ms != gate.floor_ms {
        return Vec::new();
    }
    let claimed = emote_standing::claimed_benefits(inventory.as_ref());
    store.pending.retain(|a| still_true(a, &campaigns, &claimed, now));
    let tr = crate::services::i18n::translator();
    let views: Vec<EmoteAlertView> = store.pending.iter().map(|a| word(a, now, &tr)).collect();
    let keys: Vec<String> = store.pending.iter().map(|a| a.key.clone()).collect();
    mark_delivered(&mut store, &keys);
    save_store(&store);
    views
}

/// The Android worker's pass: evaluates against the campaign copy and the
/// inventory on disk and returns every pending alert worded in the app
/// language; the worker posts them all, so they are delivered.
#[cfg(any(target_os = "android", test))]
pub async fn flush_android(user_id: &str, settings: &serde_json::Value, inventory: Option<InventoryResponse>, now: i64) -> Vec<EmoteAlertView> {
    let notifications = &settings["live_notifications"];
    let on = notifications["enabled"].as_bool().unwrap_or(false)
        && notifications["show_emote_drop_notifications"].as_bool().unwrap_or(true);
    let Some(floor_ms) = settings["emote_drops_enabled_at_ms"].as_i64().filter(|_| on) else {
        return Vec::new();
    };
    let Some(copy) = emote_standing::read_campaign_copy() else { return Vec::new() };
    let inventory = inventory.filter(|_| copy.drops_user_id.as_deref() == Some(user_id));
    crate::services::i18n::refresh_language(settings["app_language"].as_str().map(str::to_string));
    let _lock = ALERTS.lock().await;
    let mut store = load_store();
    evaluate(&mut store, user_id, floor_ms, &copy.campaigns, inventory.as_ref(), now);
    let tr = crate::services::i18n::translator();
    let views: Vec<EmoteAlertView> = store.pending.iter().map(|a| word(a, now, &tr)).collect();
    let keys: Vec<String> = store.pending.iter().map(|a| a.key.clone()).collect();
    mark_delivered(&mut store, &keys);
    save_store(&store);
    views
}

#[cfg(test)]
#[path = "emote_alerts_tests.rs"]
mod tests;
