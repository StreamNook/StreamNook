use crate::models::drops::DropCampaign;
use crate::services::account_store::AccountStore;
use crate::services::badge_standing::{self, CollectionState, ResolvedBadge, ResolvedCatalogue};
use crate::services::badge_widget_snapshot::{art_id_for_url, badge_deep_link};
use crate::services::badge_window::{self, WindowSource, WindowStatus};
use once_cell::sync::Lazy;
use serde::{Deserialize, Serialize};
use sn_i18n::{FluentValue, Translator};
use std::collections::HashMap;
use std::sync::atomic::{AtomicBool, Ordering};

pub const BADGE_REMINDERS_PENDING_EVENT: &str = "badge-reminders-pending";
const REMINDERS_FILE: &str = "badge_ending_reminders.json";
const TRACKS_FILE: &str = "badge_reminder_tracks.json";
const CAMPAIGNS_COPY_FILE: &str = "badge_campaigns_copy.json";
const GRACE_MS: i64 = 5 * 60_000;
const HOUR_MS: i64 = 3_600_000;
const FORGET_AFTER_END_MS: i64 = 24 * HOUR_MS;
const MAX_TRACKED_BADGES: usize = 100;
const MAX_IOS_SCHEDULED: usize = 24;

static BADGE_REMINDERS_LOCK: Lazy<tokio::sync::Mutex<()>> =
    Lazy::new(|| tokio::sync::Mutex::new(()));
static RUNNING: AtomicBool = AtomicBool::new(false);
static AGAIN: AtomicBool = AtomicBool::new(false);

#[cfg(desktop)]
static WAKE_HANDLE: Lazy<std::sync::Mutex<Option<tauri::async_runtime::JoinHandle<()>>>> =
    Lazy::new(|| std::sync::Mutex::new(None));

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum ReminderTiming {
    #[serde(rename = "24h_and_2h")]
    Both,
    #[serde(rename = "24h")]
    Hours24,
    #[serde(rename = "2h")]
    Hours2,
}

impl ReminderTiming {
    pub fn from_setting(s: &str) -> Self {
        match s {
            "24h" => Self::Hours24,
            "2h" => Self::Hours2,
            _ => Self::Both,
        }
    }

    pub fn lead_hours(self) -> &'static [u32] {
        match self {
            Self::Both => &[24, 2],
            Self::Hours24 => &[24],
            Self::Hours2 => &[2],
        }
    }

    pub fn includes_24h(self) -> bool {
        matches!(self, Self::Both | Self::Hours24)
    }

    pub fn includes_2h(self) -> bool {
        matches!(self, Self::Both | Self::Hours2)
    }
}

#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct Store {
    pub user_id: String,
    pub pending: Vec<PendingReminder>,
    pub delivered: HashMap<String, i64>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct PendingReminder {
    pub id: String,
    pub badge_key: String,
    pub set_id: String,
    pub version: String,
    pub title: String,
    pub image_url: String,
    pub end_ms: i64,
    pub lead_hours: u32,
    pub from_track: bool,
    pub created_ms: i64,
}

#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct Tracks {
    pub user_id: String,
    pub entries: HashMap<String, TrackEntry>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct TrackEntry {
    pub tracked_at_ms: i64,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub override_lead_hours: Option<u32>,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
pub struct BadgeReminderStatus {
    pub tracked: bool,
    pub covered_by_global: bool,
    pub eligible: bool,
    pub next_fire_ms: Option<i64>,
    pub next_lead_hours: Option<u32>,
    pub offer_2h_fallback: bool,
    pub reason: Option<String>,
}

#[derive(Clone, Debug, Serialize, PartialEq, Eq)]
pub struct BadgeReminderView {
    pub id: String,
    pub badge_key: String,
    pub title: String,
    pub body: String,
    pub image_url: String,
    pub action_label: String,
    pub lead_hours: u32,
    pub end_ms: i64,
    pub deep_link: String,
}

#[derive(Clone, Debug, Serialize, PartialEq, Eq)]
pub struct ScheduledBadgeReminder {
    pub id: String,
    pub key: String,
    pub title: String,
    pub body: String,
    pub fire_at_ms: i64,
    pub end_ms: i64,
    pub lead_hours: u32,
    pub art_id: String,
    pub art_url: String,
    pub deep_link: String,
}

#[derive(Clone, Debug, Default, Serialize, Deserialize)]
pub struct BadgeCampaignsCopy {
    pub fetched_ms: i64,
    #[serde(default)]
    pub drops_user_id: Option<String>,
    pub campaigns: Vec<DropCampaign>,
}

#[derive(Clone, Copy, Debug)]
pub struct EvalConfig {
    pub master_enabled: bool,
    pub global_on: bool,
    pub timing: ReminderTiming,
    pub enabled_24h_ms: Option<i64>,
    pub enabled_2h_ms: Option<i64>,
}

fn data_file(name: &str) -> Option<std::path::PathBuf> {
    crate::services::twitch_service::get_app_data_dir()
        .ok()
        .map(|d| d.join(name))
}

fn load_store() -> Store {
    data_file(REMINDERS_FILE)
        .and_then(|p| std::fs::read(p).ok())
        .and_then(|b| serde_json::from_slice(&b).ok())
        .unwrap_or_default()
}

fn save_store(store: &Store) {
    let Some(path) = data_file(REMINDERS_FILE) else {
        return;
    };
    if let Ok(bytes) = serde_json::to_vec(store) {
        let _ = crate::services::token_vault::write_file_atomic(&path, &bytes);
    }
}

fn load_tracks() -> Tracks {
    data_file(TRACKS_FILE)
        .and_then(|p| std::fs::read(p).ok())
        .and_then(|b| serde_json::from_slice(&b).ok())
        .unwrap_or_default()
}

fn save_tracks(tracks: &Tracks) {
    let Some(path) = data_file(TRACKS_FILE) else {
        return;
    };
    if let Ok(bytes) = serde_json::to_vec(tracks) {
        let _ = crate::services::token_vault::write_file_atomic(&path, &bytes);
    }
}

pub(crate) fn write_campaigns_copy(campaigns: &[DropCampaign], drops_user_id: Option<String>) {
    let Some(path) = data_file(CAMPAIGNS_COPY_FILE) else {
        return;
    };
    let copy = BadgeCampaignsCopy {
        fetched_ms: chrono::Utc::now().timestamp_millis(),
        drops_user_id,
        campaigns: campaigns.to_vec(),
    };
    if let Ok(bytes) = serde_json::to_vec(&copy) {
        let _ = crate::services::token_vault::write_file_atomic(&path, &bytes);
    }
}

pub(crate) fn read_campaigns_copy_record() -> Option<BadgeCampaignsCopy> {
    let path = data_file(CAMPAIGNS_COPY_FILE)?;
    let raw = std::fs::read(path).ok()?;
    serde_json::from_slice::<BadgeCampaignsCopy>(&raw).ok()
}

pub(crate) fn read_campaigns_copy() -> Vec<DropCampaign> {
    read_campaigns_copy_record()
        .map(|c| c.campaigns)
        .unwrap_or_default()
}

pub fn has_tracked(user_id: &str) -> bool {
    if user_id.is_empty() {
        return false;
    }
    let tracks = load_tracks();
    tracks.user_id == user_id && !tracks.entries.is_empty()
}

pub fn reminder_id(badge_key: &str, end_ms: i64, lead_hours: u32) -> String {
    format!("{badge_key}:{end_ms}:{lead_hours}h")
}

fn sanitized_ios_id(badge_key: &str, end_ms: i64, lead_hours: u32) -> String {
    let safe: String = badge_key
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() { c } else { '-' })
        .collect();
    format!("sn-badge-rem-{safe}-{end_ms}-{lead_hours}h")
}

fn authoritative_end_ms(badge: &ResolvedBadge, now_ms: i64) -> Option<i64> {
    let w = badge.window.as_ref()?;
    let authoritative = match w.source {
        WindowSource::Campaign | WindowSource::CopyIso => true,
        WindowSource::Prose => !w.year_inferred,
        WindowSource::Ongoing => false,
    };
    if !authoritative {
        return None;
    }
    let status = badge_window::status_at(&w.runs, now_ms);
    match status {
        WindowStatus::Available => badge_window::run_containing(&w.runs, now_ms).and_then(|r| r.end_ms),
        WindowStatus::ComingSoon => {
            badge_window::earliest_upcoming_run(&w.runs, now_ms).and_then(|r| r.end_ms)
        }
        WindowStatus::Expired => None,
    }
}

fn tier_floor(cfg: EvalConfig, lead_h: u32) -> Option<i64> {
    match lead_h {
        24 => cfg.enabled_24h_ms,
        2 => cfg.enabled_2h_ms,
        _ => None,
    }
}

fn badge_still_true(
    item: &PendingReminder,
    resolved: &ResolvedCatalogue,
    tracks: &Tracks,
    cfg: EvalConfig,
    now_ms: i64,
) -> bool {
    if !cfg.master_enabled || item.end_ms <= now_ms {
        return false;
    }
    let Some(badge) = resolved.badges.iter().find(|b| b.key == item.badge_key) else {
        return false;
    };
    if resolved.collection_state == CollectionState::Complete && badge.owned {
        return false;
    }
    let tracked = tracks.user_id == resolved.user_id.as_deref().unwrap_or("")
        && tracks.entries.contains_key(&item.badge_key);
    let global_active = cfg.global_on
        && resolved.collection_state == CollectionState::Complete
        && badge.viewer_eligible
        && cfg.timing.lead_hours().contains(&item.lead_hours);
    tracked || global_active
}

pub fn evaluate(
    store: &mut Store,
    tracks: &mut Tracks,
    resolved: &ResolvedCatalogue,
    cfg: EvalConfig,
) {
    let now_ms = resolved.now_ms;
    let Some(user_id) = resolved.user_id.as_deref() else {
        *store = Store::default();
        return;
    };
    if store.user_id != user_id {
        *store = Store {
            user_id: user_id.to_string(),
            pending: Vec::new(),
            delivered: HashMap::new(),
        };
    }
    if tracks.user_id != user_id {
        tracks.user_id = user_id.to_string();
        tracks.entries.clear();
    }

    store.delivered.retain(|_, forget_at| *forget_at > now_ms);

    let by_key: HashMap<&str, &ResolvedBadge> = resolved
        .badges
        .iter()
        .map(|b| (b.key.as_str(), b))
        .collect();
    let complete = resolved.collection_state == CollectionState::Complete;

    tracks.entries.retain(|key, _| {
        let Some(badge) = by_key.get(key.as_str()) else {
            return true;
        };
        if complete && badge.owned {
            return false;
        }
        if let Some(ref w) = badge.window {
            let max_end = w.runs.iter().filter_map(|r| r.end_ms).max();
            if let Some(end_ms) = max_end {
                if end_ms + FORGET_AFTER_END_MS < now_ms {
                    return false;
                }
            }
        }
        true
    });

    store
        .pending
        .retain(|p| badge_still_true(p, resolved, tracks, cfg, now_ms));

    if !cfg.master_enabled {
        return;
    }

    let is_known = |store: &Store, id: &str| {
        store.delivered.contains_key(id) || store.pending.iter().any(|p| p.id == id)
    };

    for badge in &resolved.badges {
        if complete && badge.owned {
            continue;
        }
        let Some(end_ms) = authoritative_end_ms(badge, now_ms) else {
            continue;
        };
        if end_ms <= now_ms {
            continue;
        }

        let track_entry = tracks.entries.get(&badge.key);
        let global_eligible = cfg.global_on && complete && badge.viewer_eligible;

        let mut due_tiers: Vec<(u32, bool)> = Vec::new();
        if global_eligible {
            for &lead_h in cfg.timing.lead_hours() {
                let fire_at = end_ms - (lead_h as i64) * HOUR_MS;
                let id = reminder_id(&badge.key, end_ms, lead_h);
                if now_ms >= fire_at
                    && now_ms < end_ms
                    && tier_floor(cfg, lead_h).is_some_and(|t| fire_at >= t - GRACE_MS)
                    && !is_known(store, &id)
                {
                    due_tiers.push((lead_h, false));
                }
            }
        }

        if let Some(entry) = track_entry {
            let leads: Vec<u32> = match entry.override_lead_hours {
                Some(h) => vec![h],
                None => cfg.timing.lead_hours().to_vec(),
            };
            for lead_h in leads {
                let fire_at = end_ms - (lead_h as i64) * HOUR_MS;
                let id = reminder_id(&badge.key, end_ms, lead_h);
                if now_ms >= fire_at
                    && now_ms < end_ms
                    && fire_at >= entry.tracked_at_ms
                    && !is_known(store, &id)
                    && !due_tiers.iter().any(|(h, _)| *h == lead_h)
                {
                    due_tiers.push((lead_h, true));
                }
            }
        }

        if due_tiers.is_empty() {
            continue;
        }

        due_tiers.sort_by_key(|(h, _)| *h);
        let (chosen_h, from_track) = due_tiers[0];
        for &(looser_h, _) in &due_tiers[1..] {
            let looser_id = reminder_id(&badge.key, end_ms, looser_h);
            store
                .delivered
                .insert(looser_id, end_ms + FORGET_AFTER_END_MS);
        }

        store.pending.push(PendingReminder {
            id: reminder_id(&badge.key, end_ms, chosen_h),
            badge_key: badge.key.clone(),
            set_id: badge.badge.set_id.clone(),
            version: badge.badge.version.clone(),
            title: badge.badge.title.clone(),
            image_url: badge.badge.image_url.clone(),
            end_ms,
            lead_hours: chosen_h,
            from_track,
            created_ms: now_ms,
        });
    }
}

pub fn word_reminder(item: &PendingReminder, tr: &Translator) -> BadgeReminderView {
    let title = tr.t_args(
        "rs-badge-reminder-title",
        &[("title", FluentValue::from(item.title.as_str()))],
    );
    let body = if item.lead_hours <= 2 {
        tr.t("rs-badge-reminder-body-2h")
    } else {
        tr.t("rs-badge-reminder-body-24h")
    };
    BadgeReminderView {
        id: item.id.clone(),
        badge_key: item.badge_key.clone(),
        title,
        body,
        image_url: item.image_url.clone(),
        action_label: tr.t("rs-badge-reminder-action"),
        lead_hours: item.lead_hours,
        end_ms: item.end_ms,
        deep_link: badge_deep_link(&item.set_id, &item.version),
    }
}

fn mark_delivered(store: &mut Store, ids: &[String]) {
    if ids.is_empty() {
        return;
    }
    let set: std::collections::HashSet<&str> = ids.iter().map(String::as_str).collect();
    store.pending.retain(|item| {
        if set.contains(item.id.as_str()) {
            store
                .delivered
                .insert(item.id.clone(), item.end_ms + FORGET_AFTER_END_MS);
            false
        } else {
            true
        }
    });
}

pub fn compute_status(
    resolved: &ResolvedCatalogue,
    tracks: &Tracks,
    key: &str,
    cfg: EvalConfig,
) -> BadgeReminderStatus {
    let now_ms = resolved.now_ms;
    let Some(user_id) = resolved.user_id.as_deref() else {
        return BadgeReminderStatus {
            tracked: false,
            covered_by_global: false,
            eligible: false,
            next_fire_ms: None,
            next_lead_hours: None,
            offer_2h_fallback: false,
            reason: Some("not_signed_in".to_string()),
        };
    };
    let Some(badge) = resolved.badges.iter().find(|b| b.key == key) else {
        return BadgeReminderStatus {
            tracked: false,
            covered_by_global: false,
            eligible: false,
            next_fire_ms: None,
            next_lead_hours: None,
            offer_2h_fallback: false,
            reason: Some("no_deadline".to_string()),
        };
    };
    if resolved.collection_state == CollectionState::Complete && badge.owned {
        return BadgeReminderStatus {
            tracked: false,
            covered_by_global: false,
            eligible: false,
            next_fire_ms: None,
            next_lead_hours: None,
            offer_2h_fallback: false,
            reason: Some("owned".to_string()),
        };
    }
    if !badge.viewer_eligible {
        return BadgeReminderStatus {
            tracked: false,
            covered_by_global: false,
            eligible: false,
            next_fire_ms: None,
            next_lead_hours: None,
            offer_2h_fallback: false,
            reason: Some("non_viewer".to_string()),
        };
    }
    let Some(end_ms) = authoritative_end_ms(badge, now_ms) else {
        let expired = badge
            .window
            .as_ref()
            .is_some_and(|w| badge_window::status_at(&w.runs, now_ms) == WindowStatus::Expired);
        return BadgeReminderStatus {
            tracked: false,
            covered_by_global: false,
            eligible: false,
            next_fire_ms: None,
            next_lead_hours: None,
            offer_2h_fallback: false,
            reason: Some(if expired { "expired" } else { "no_deadline" }.to_string()),
        };
    };

    let track_entry = (tracks.user_id == user_id)
        .then(|| tracks.entries.get(key))
        .flatten();
    let tracked = track_entry.is_some();

    let next_future = |leads: &[u32]| -> Option<(i64, u32)> {
        leads
            .iter()
            .filter_map(|&h| {
                let fire = end_ms - (h as i64) * HOUR_MS;
                (fire > now_ms && fire < end_ms).then_some((fire, h))
            })
            .min_by_key(|(f, _)| *f)
    };

    if let Some(entry) = track_entry {
        let leads: Vec<u32> = match entry.override_lead_hours {
            Some(h) => vec![h],
            None => cfg.timing.lead_hours().to_vec(),
        };
        let next = next_future(&leads);
        return BadgeReminderStatus {
            tracked: true,
            covered_by_global: false,
            eligible: true,
            next_fire_ms: next.map(|(f, _)| f),
            next_lead_hours: next.map(|(_, h)| h),
            offer_2h_fallback: false,
            reason: None,
        };
    }

    let global_next = if cfg.master_enabled
        && cfg.global_on
        && resolved.collection_state == CollectionState::Complete
    {
        next_future(cfg.timing.lead_hours())
    } else {
        None
    };

    if let Some((fire, lead)) = global_next {
        return BadgeReminderStatus {
            tracked: false,
            covered_by_global: true,
            eligible: true,
            next_fire_ms: Some(fire),
            next_lead_hours: Some(lead),
            offer_2h_fallback: false,
            reason: None,
        };
    }

    if let Some((fire, lead)) = next_future(cfg.timing.lead_hours()) {
        return BadgeReminderStatus {
            tracked: false,
            covered_by_global: false,
            eligible: true,
            next_fire_ms: Some(fire),
            next_lead_hours: Some(lead),
            offer_2h_fallback: false,
            reason: None,
        };
    }

    if cfg.timing == ReminderTiming::Hours24 {
        let fire_2h = end_ms - 2 * HOUR_MS;
        if fire_2h > now_ms && fire_2h < end_ms {
            return BadgeReminderStatus {
                tracked: false,
                covered_by_global: false,
                eligible: true,
                next_fire_ms: Some(fire_2h),
                next_lead_hours: Some(2),
                offer_2h_fallback: true,
                reason: None,
            };
        }
    }

    BadgeReminderStatus {
        tracked: false,
        covered_by_global: false,
        eligible: false,
        next_fire_ms: None,
        next_lead_hours: None,
        offer_2h_fallback: false,
        reason: Some("too_late".to_string()),
    }
}

fn eval_config_from_settings(settings: &crate::models::settings::Settings) -> EvalConfig {
    EvalConfig {
        master_enabled: settings.live_notifications.enabled,
        global_on: settings.live_notifications.show_badge_ending_soon_notifications,
        timing: ReminderTiming::from_setting(
            &settings.live_notifications.badge_ending_soon_timing,
        ),
        enabled_24h_ms: settings.badge_ending_soon_24h_enabled_at_ms,
        enabled_2h_ms: settings.badge_ending_soon_2h_enabled_at_ms,
    }
}

fn current_eval_config(app: &crate::rt::AppHandle) -> Option<EvalConfig> {
    use tauri::Manager;
    let state = app.try_state::<crate::models::settings::AppState>()?;
    let guard = state.settings.lock().ok()?;
    Some(eval_config_from_settings(&guard))
}

pub fn build_scheduled_plan(
    resolved: &ResolvedCatalogue,
    tracks: &Tracks,
    cfg: EvalConfig,
    tr: &Translator,
) -> Vec<ScheduledBadgeReminder> {
    let now_ms = resolved.now_ms;
    let Some(user_id) = resolved.user_id.as_deref() else {
        return Vec::new();
    };
    if !cfg.master_enabled {
        return Vec::new();
    }
    let complete = resolved.collection_state == CollectionState::Complete;
    let mut out = Vec::new();

    for badge in &resolved.badges {
        if complete && badge.owned {
            continue;
        }
        let Some(end_ms) = authoritative_end_ms(badge, now_ms) else {
            continue;
        };
        if end_ms <= now_ms {
            continue;
        }
        let track_entry = (tracks.user_id == user_id)
            .then(|| tracks.entries.get(&badge.key))
            .flatten();
        let global_eligible = cfg.global_on && complete && badge.viewer_eligible;

        let mut leads: Vec<u32> = Vec::new();
        if global_eligible {
            leads.extend_from_slice(cfg.timing.lead_hours());
        }
        if let Some(entry) = track_entry {
            match entry.override_lead_hours {
                Some(h) => {
                    if !leads.contains(&h) {
                        leads.push(h);
                    }
                }
                None => {
                    for &h in cfg.timing.lead_hours() {
                        if !leads.contains(&h) {
                            leads.push(h);
                        }
                    }
                }
            }
        }
        for lead_h in leads {
            let fire_at_ms = end_ms - (lead_h as i64) * HOUR_MS;
            if fire_at_ms <= now_ms || fire_at_ms >= end_ms {
                continue;
            }
            let title = tr.t_args(
                "rs-badge-reminder-title",
                &[("title", FluentValue::from(badge.badge.title.as_str()))],
            );
            let body = if lead_h <= 2 {
                tr.t("rs-badge-reminder-body-2h")
            } else {
                tr.t("rs-badge-reminder-body-24h")
            };
            let art_url = badge.badge.image_url.clone();
            out.push(ScheduledBadgeReminder {
                id: sanitized_ios_id(&badge.key, end_ms, lead_h),
                key: badge.key.clone(),
                title,
                body,
                fire_at_ms,
                end_ms,
                lead_hours: lead_h,
                art_id: art_id_for_url(&art_url),
                art_url,
                deep_link: badge_deep_link(&badge.badge.set_id, &badge.badge.version),
            });
        }
    }

    out.sort_by(|a, b| {
        a.fire_at_ms
            .cmp(&b.fire_at_ms)
            .then_with(|| a.key.cmp(&b.key))
    });
    out.truncate(MAX_IOS_SCHEDULED);
    out
}

pub async fn scheduled_plan(app: &crate::rt::AppHandle) -> Vec<ScheduledBadgeReminder> {
    let Some(cfg) = current_eval_config(app) else {
        return Vec::new();
    };
    let now_ms = chrono::Utc::now().timestamp_millis();
    let resolved = badge_standing::resolved_catalogue(Some(app), now_ms).await;
    let _lock = BADGE_REMINDERS_LOCK.lock().await;
    let tracks = load_tracks();
    let tr = crate::services::i18n::translator();
    build_scheduled_plan(&resolved, &tracks, cfg, &tr)
}

pub async fn badge_status(app: &crate::rt::AppHandle, key: &str) -> BadgeReminderStatus {
    let Some(cfg) = current_eval_config(app) else {
        return BadgeReminderStatus {
            tracked: false,
            covered_by_global: false,
            eligible: false,
            next_fire_ms: None,
            next_lead_hours: None,
            offer_2h_fallback: false,
            reason: Some("no_deadline".to_string()),
        };
    };
    let now_ms = chrono::Utc::now().timestamp_millis();
    let resolved = badge_standing::resolved_catalogue(Some(app), now_ms).await;
    let _lock = BADGE_REMINDERS_LOCK.lock().await;
    let tracks = load_tracks();
    compute_status(&resolved, &tracks, key, cfg)
}

pub async fn get_tracked_keys() -> Vec<String> {
    let Some(primary) = AccountStore::primary() else {
        return Vec::new();
    };
    let _lock = BADGE_REMINDERS_LOCK.lock().await;
    let tracks = load_tracks();
    if tracks.user_id != primary.user_id {
        return Vec::new();
    }
    let mut keys: Vec<String> = tracks.entries.keys().cloned().collect();
    keys.sort();
    keys
}

pub async fn set_tracked(
    app: &crate::rt::AppHandle,
    key: &str,
    tracked: bool,
    override_lead_hours: Option<u32>,
) -> Result<BadgeReminderStatus, String> {
    let cfg = current_eval_config(app).ok_or_else(|| "settings_unavailable".to_string())?;
    let now_ms = chrono::Utc::now().timestamp_millis();
    let resolved = badge_standing::resolved_catalogue(Some(app), now_ms).await;
    let Some(user_id) = resolved.user_id.as_deref() else {
        return Ok(BadgeReminderStatus {
            tracked: false,
            covered_by_global: false,
            eligible: false,
            next_fire_ms: None,
            next_lead_hours: None,
            offer_2h_fallback: false,
            reason: Some("not_signed_in".to_string()),
        });
    };

    let status = {
        let _lock = BADGE_REMINDERS_LOCK.lock().await;
        let mut tracks = load_tracks();
        if tracks.user_id != user_id {
            tracks.user_id = user_id.to_string();
            tracks.entries.clear();
        }
        if tracked {
            if !tracks.entries.contains_key(key) && tracks.entries.len() >= MAX_TRACKED_BADGES {
                return Err("track_limit_reached".to_string());
            }
            tracks.entries.insert(
                key.to_string(),
                TrackEntry {
                    tracked_at_ms: now_ms,
                    override_lead_hours: override_lead_hours.filter(|&h| h == 2 || h == 24),
                },
            );
        } else {
            tracks.entries.remove(key);
        }
        save_tracks(&tracks);
        compute_status(&resolved, &tracks, key, cfg)
    };

    #[cfg(desktop)]
    spawn_run(app);
    Ok(status)
}

pub async fn take_pending() -> Vec<BadgeReminderView> {
    let Some(app) = crate::services::providers::app_handle() else {
        return Vec::new();
    };
    let Some(cfg) = current_eval_config(&app) else {
        return Vec::new();
    };
    let now_ms = chrono::Utc::now().timestamp_millis();
    let resolved = badge_standing::resolved_catalogue(Some(&app), now_ms).await;
    let _lock = BADGE_REMINDERS_LOCK.lock().await;
    let mut store = load_store();
    let tracks = load_tracks();
    store
        .pending
        .retain(|p| badge_still_true(p, &resolved, &tracks, cfg, now_ms));
    let tr = crate::services::i18n::translator();
    let views: Vec<BadgeReminderView> = store
        .pending
        .iter()
        .map(|p| word_reminder(p, &tr))
        .collect();
    let ids: Vec<String> = store.pending.iter().map(|p| p.id.clone()).collect();
    mark_delivered(&mut store, &ids);
    save_store(&store);
    views
}

pub fn init(app: &crate::rt::AppHandle) {
    #[cfg(desktop)]
    spawn_run(app);
    #[cfg(not(desktop))]
    let _ = app;
}

pub fn settings_changed(settings: &crate::models::settings::Settings) {
    #[cfg(desktop)]
    {
        if !settings.live_notifications.enabled {
            abort_wake();
            return;
        }
        if let Some(app) = crate::services::providers::app_handle() {
            spawn_run(&app);
        }
    }
    #[cfg(not(desktop))]
    let _ = settings;
}

pub fn account_changed() {
    #[cfg(desktop)]
    abort_wake();
}

pub fn main_shown() {
    #[cfg(desktop)]
    if let Some(app) = crate::services::providers::app_handle() {
        spawn_run(&app);
    }
}

pub fn locale_changed() {
    #[cfg(desktop)]
    if let Some(app) = crate::services::providers::app_handle() {
        spawn_run(&app);
    }
}

#[cfg(desktop)]
fn abort_wake() {
    if let Ok(mut slot) = WAKE_HANDLE.lock() {
        if let Some(h) = slot.take() {
            h.abort();
        }
    }
}

#[cfg(desktop)]
fn schedule_next_wake(app: &crate::rt::AppHandle, resolved: &ResolvedCatalogue, tracks: &Tracks, cfg: EvalConfig) {
    abort_wake();
    if !cfg.master_enabled {
        return;
    }
    let has_tracks = resolved
        .user_id
        .as_deref()
        .is_some_and(|u| tracks.user_id == u && !tracks.entries.is_empty());
    if !cfg.global_on && !has_tracks {
        return;
    }
    let tr = crate::services::i18n::translator();
    let plan = build_scheduled_plan(resolved, tracks, cfg, &tr);
    let Some(next) = plan.first() else {
        return;
    };
    let delay_ms = (next.fire_at_ms - resolved.now_ms).max(1_000) as u64;
    let app = app.clone();
    let handle = tauri::async_runtime::spawn(async move {
        tokio::time::sleep(std::time::Duration::from_millis(delay_ms)).await;
        spawn_run(&app);
    });
    if let Ok(mut slot) = WAKE_HANDLE.lock() {
        *slot = Some(handle);
    }
}

#[cfg(desktop)]
pub fn spawn_run(app: &crate::rt::AppHandle) {
    if RUNNING.swap(true, Ordering::AcqRel) {
        AGAIN.store(true, Ordering::Release);
        return;
    }
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        loop {
            AGAIN.store(false, Ordering::Release);
            run_once(&app).await;
            if !AGAIN.swap(false, Ordering::AcqRel) {
                RUNNING.store(false, Ordering::Release);
                if !AGAIN.load(Ordering::Acquire) {
                    break;
                }
                if RUNNING.swap(true, Ordering::AcqRel) {
                    break;
                }
            }
        }
    });
}

#[cfg(desktop)]
async fn run_once(app: &crate::rt::AppHandle) {
    let Some(cfg) = current_eval_config(app) else {
        return;
    };
    let now_ms = chrono::Utc::now().timestamp_millis();
    let resolved = badge_standing::resolved_catalogue(Some(app), now_ms).await;
    let _lock = BADGE_REMINDERS_LOCK.lock().await;
    let mut store = load_store();
    let mut tracks = load_tracks();
    evaluate(&mut store, &mut tracks, &resolved, cfg);
    flush_desktop(app, &mut store).await;
    save_store(&store);
    save_tracks(&tracks);
    schedule_next_wake(app, &resolved, &tracks, cfg);
}

#[cfg(desktop)]
async fn flush_desktop(app: &crate::rt::AppHandle, store: &mut Store) {
    use crate::commands::notification_mirror::{self, NoticeAction, Route};
    use tauri::{Emitter, Manager};
    if store.pending.is_empty() {
        return;
    }
    if app
        .get_webview_window("main")
        .is_some_and(|w| notification_mirror::on_screen(&w))
    {
        let _ = app.emit_to("main", BADGE_REMINDERS_PENDING_EVENT, ());
        return;
    }
    let route = notification_mirror::current_route(app);
    let allowed = match route {
        Route::System => {
            crate::services::system_notify::permission(false).await
                == crate::services::system_notify::Permission::Granted
        }
        Route::MultiChat(_) => true,
        Route::Nowhere => false,
    };
    if !allowed {
        return;
    }
    let tr = crate::services::i18n::translator();
    let mut taken = Vec::new();
    for item in store.pending.clone() {
        let view = word_reminder(&item, &tr);
        let notice = notification_mirror::MirroredNotice {
            id: view.id.clone(),
            kind: "badge_ending_soon".to_string(),
            title: view.title,
            body: view.body,
            quote: None,
            image_url: Some(view.image_url).filter(|u| !u.is_empty()),
            round_image: false,
            action_label: Some(view.action_label),
            action: Some(NoticeAction::Badges {
                tab: Some("twitch-badges".to_string()),
                badge_key: Some(item.badge_key.clone()),
            }),
            reply: None,
        };
        if notification_mirror::deliver_with(app.clone(), notice, None)
            .await
            .is_some()
        {
            taken.push(item.id);
        }
    }
    mark_delivered(store, &taken);
}

#[cfg(any(target_os = "android", test))]
pub async fn flush_android(
    user_id: &str,
    login: &str,
    global_on: bool,
    timing: ReminderTiming,
    enabled_24h_ms: Option<i64>,
    enabled_2h_ms: Option<i64>,
    app_language: Option<String>,
) -> Vec<BadgeReminderView> {
    crate::services::i18n::refresh_language(app_language);
    if user_id.is_empty() {
        return Vec::new();
    }
    let cfg = EvalConfig {
        master_enabled: true,
        global_on,
        timing,
        enabled_24h_ms,
        enabled_2h_ms,
    };
    let now_ms = chrono::Utc::now().timestamp_millis();
    let mut catalogue = badge_standing::load_catalogue_cached().await;
    if catalogue.is_empty() {
        if let Ok(resp) = crate::commands::badges::fetch_global_badges().await {
            let raw: Vec<badge_standing::CatalogueBadge> = resp
                .data
                .into_iter()
                .flat_map(|set| {
                    let set_id = set.set_id;
                    set.versions.into_iter().map(move |v| {
                        let image_url = [v.image_url_4x, v.image_url_2x, v.image_url_1x]
                            .into_iter()
                            .find(|u| !u.is_empty())
                            .unwrap_or_default();
                        badge_standing::CatalogueBadge {
                            set_id: set_id.clone(),
                            version: v.id,
                            title: v.title,
                            image_url,
                        }
                    })
                })
                .collect();
            catalogue = badge_standing::without_gone(raw, &badge_standing::gone_keys().await);
        }
    }
    let campaigns = read_campaigns_copy();
    let cat_arc = std::sync::Arc::new(catalogue);
    let uid_s = user_id.to_string();
    let login_s = login.to_string();
    let resolved_initial = {
        let cat_c = std::sync::Arc::clone(&cat_arc);
        let campaigns_c = campaigns.clone();
        let uid_c = uid_s.clone();
        let login_c = login_s.clone();
        tokio::task::spawn_blocking(move || {
            let collection = badge_standing::cached_collection_for_user(&uid_c);
            let metadata = badge_standing::load_metadata(&cat_c);
            let fills = badge_standing::campaign_fills_pub(&cat_c, &campaigns_c);
            badge_standing::resolve_catalogue_with(
                Some(uid_c),
                Some(login_c),
                true,
                collection.as_ref(),
                &cat_c,
                &metadata,
                &fills,
                &HashMap::new(),
                now_ms,
            )
        })
        .await
        .ok()
    };
    let Some(mut resolved) = resolved_initial else {
        return Vec::new();
    };

    let has_candidates = {
        let _lock = BADGE_REMINDERS_LOCK.lock().await;
        let mut preview_store = load_store();
        let mut preview_tracks = load_tracks();
        evaluate(&mut preview_store, &mut preview_tracks, &resolved, cfg);
        !preview_store.pending.is_empty()
    };

    if !has_candidates {
        return Vec::new();
    }

    if let Ok(ids) =
        crate::services::badge_service::fetch_earned_badge_collection_anon(user_id, login).await
    {
        let uid_p = uid_s.clone();
        let login_p = login_s.clone();
        let ids_p = ids.clone();
        let _ = tokio::task::spawn_blocking(move || {
            badge_standing::persist_anon_collection(&uid_p, &login_p, ids_p, now_ms);
        })
        .await;
        if let Ok(refreshed) = tokio::task::spawn_blocking(move || {
            let collection = badge_standing::cached_collection_for_user(&uid_s);
            let metadata = badge_standing::load_metadata(&cat_arc);
            let fills = badge_standing::campaign_fills_pub(&cat_arc, &campaigns);
            badge_standing::resolve_catalogue_with(
                Some(uid_s),
                Some(login_s),
                true,
                collection.as_ref(),
                &cat_arc,
                &metadata,
                &fills,
                &HashMap::new(),
                now_ms,
            )
        })
        .await
        {
            resolved = refreshed;
        }
    }

    let _lock = BADGE_REMINDERS_LOCK.lock().await;
    let mut store = load_store();
    let mut tracks = load_tracks();
    evaluate(&mut store, &mut tracks, &resolved, cfg);
    let tr = crate::services::i18n::translator();
    let views: Vec<BadgeReminderView> = store
        .pending
        .iter()
        .map(|p| word_reminder(p, &tr))
        .collect();
    let ids: Vec<String> = store.pending.iter().map(|p| p.id.clone()).collect();
    mark_delivered(&mut store, &ids);
    save_store(&store);
    save_tracks(&tracks);
    views
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::services::badge_earn::EarnPath;
    use crate::services::badge_standing::CatalogueBadge;
    use crate::services::badge_window::{ResolvedWindow, WindowRun};
    use std::collections::HashSet;

    fn make_badge(key: &str, owned: bool, end_ms: i64, source: WindowSource, year_inferred: bool) -> ResolvedBadge {
        let (set_id, version) = key.split_once('/').unwrap_or((key, "1"));
        ResolvedBadge {
            key: key.to_string(),
            badge: CatalogueBadge {
                set_id: set_id.to_string(),
                version: version.to_string(),
                title: format!("Title {set_id}"),
                image_url: format!("https://static-cdn.jtvnw.net/badges/v1/{set_id}/3"),
            },
            window: Some(ResolvedWindow {
                runs: vec![WindowRun {
                    start_ms: Some(end_ms - 72 * HOUR_MS),
                    end_ms: Some(end_ms),
                }],
                source,
                year_inferred,
            }),
            earn: EarnPath {
                steps: vec![],
                random_of: None,
                inferred: false,
                detail: None,
                channels: None,
            },
            category: None,
            evolves_from: None,
            viewer_eligible: true,
            owned,
            added: None,
        }
    }

    fn make_resolved(user_id: &str, badges: Vec<ResolvedBadge>, now_ms: i64) -> ResolvedCatalogue {
        let owned: HashSet<String> = badges
            .iter()
            .filter(|b| b.owned)
            .map(|b| b.key.clone())
            .collect();
        ResolvedCatalogue {
            user_id: Some(user_id.to_string()),
            login: Some("brandon".to_string()),
            signed_in: true,
            collection_state: CollectionState::Complete,
            stale: false,
            catalogue_ready: true,
            owned,
            badges,
            next_change_ms: None,
            now_ms,
        }
    }

    #[test]
    fn overdue_24h_and_2h_coalesce_to_2h_only() {
        let now = 1_800_000_000_000i64;
        let end = now + HOUR_MS; // 1h left -> both 24h and 2h fire_at are in the past
        let enabled = end - 30 * HOUR_MS;
        let resolved = make_resolved(
            "u1",
            vec![make_badge("alpha/1", false, end, WindowSource::Campaign, false)],
            now,
        );
        let mut store = Store::default();
        let mut tracks = Tracks::default();
        let cfg = EvalConfig {
            master_enabled: true,
            global_on: true,
            timing: ReminderTiming::Both,
            enabled_24h_ms: Some(enabled),
            enabled_2h_ms: Some(enabled),
        };
        evaluate(&mut store, &mut tracks, &resolved, cfg);
        assert_eq!(store.pending.len(), 1);
        assert_eq!(store.pending[0].lead_hours, 2);
        assert!(store.delivered.contains_key(&reminder_id("alpha/1", end, 24)));
    }

    #[test]
    fn year_inferred_prose_never_triggers_global_reminder() {
        let now = 1_800_000_000_000i64;
        let end = now + 20 * HOUR_MS;
        let enabled = end - 30 * HOUR_MS;
        let resolved = make_resolved(
            "u1",
            vec![make_badge("prose/1", false, end, WindowSource::Prose, true)],
            now,
        );
        let mut store = Store::default();
        let mut tracks = Tracks::default();
        let cfg = EvalConfig {
            master_enabled: true,
            global_on: true,
            timing: ReminderTiming::Both,
            enabled_24h_ms: Some(enabled),
            enabled_2h_ms: Some(enabled),
        };
        evaluate(&mut store, &mut tracks, &resolved, cfg);
        assert!(store.pending.is_empty());
    }

    #[test]
    fn tracked_badge_fires_when_global_off_and_offers_2h_fallback_for_24h_only() {
        let now = 1_800_000_000_000i64;
        let end = now + 10 * HOUR_MS; // < 24h left, > 2h left
        let resolved = make_resolved(
            "u1",
            vec![make_badge("beta/1", false, end, WindowSource::Campaign, false)],
            now,
        );
        let cfg = EvalConfig {
            master_enabled: true,
            global_on: false,
            timing: ReminderTiming::Hours24,
            enabled_24h_ms: None,
            enabled_2h_ms: None,
        };
        let tracks = Tracks::default();
        let status = compute_status(&resolved, &tracks, "beta/1", cfg);
        assert!(status.eligible);
        assert!(status.offer_2h_fallback);
        assert_eq!(status.next_lead_hours, Some(2));

        let mut tracks_with = Tracks {
            user_id: "u1".to_string(),
            entries: HashMap::from([(
                "beta/1".to_string(),
                TrackEntry {
                    tracked_at_ms: now,
                    override_lead_hours: Some(2),
                },
            )]),
        };
        let mut store = Store::default();
        let later = make_resolved(
            "u1",
            vec![make_badge("beta/1", false, end, WindowSource::Campaign, false)],
            end - HOUR_MS,
        );
        evaluate(&mut store, &mut tracks_with, &later, cfg);
        assert_eq!(store.pending.len(), 1);
        assert_eq!(store.pending[0].lead_hours, 2);
        assert!(store.pending[0].from_track);
    }

    #[test]
    fn ios_scheduled_plan_caps_at_24_sorted_ascending() {
        let now = 1_800_000_000_000i64;
        let badges: Vec<ResolvedBadge> = (0..30)
            .map(|i| {
                make_badge(
                    &format!("b{i}/1"),
                    false,
                    now + ((i as i64 + 30) * HOUR_MS),
                    WindowSource::Campaign,
                    false,
                )
            })
            .collect();
        let resolved = make_resolved("u1", badges, now);
        let tracks = Tracks::default();
        let cfg = EvalConfig {
            master_enabled: true,
            global_on: true,
            timing: ReminderTiming::Both,
            enabled_24h_ms: Some(now),
            enabled_2h_ms: Some(now),
        };
        let tr = crate::services::i18n::translator();
        let plan = build_scheduled_plan(&resolved, &tracks, cfg, &tr);
        assert_eq!(plan.len(), MAX_IOS_SCHEDULED);
        assert!(plan.windows(2).all(|w| w[0].fire_at_ms <= w[1].fire_at_ms));
    }
}
