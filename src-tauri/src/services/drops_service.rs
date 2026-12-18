use crate::models::drops::*;
use crate::services::drops_auth_service::DropsAuthService;
use anyhow::Result;
use chrono::{DateTime, Utc};
use log::{debug, error, info, warn};
use reqwest::header::{HeaderMap, HeaderValue, ACCEPT, AUTHORIZATION};
use reqwest::Client;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::collections::HashMap;
use std::sync::Arc;
use crate::rt::AppHandle;
use tauri::Emitter;
use tokio::sync::RwLock;
use tokio::time::Duration;
use uuid::Uuid;

pub(crate) fn is_earnable_drop(d: &TimeBasedDrop) -> bool {
    let has_progress = d.progress.as_ref().is_some_and(|p| {
        p.is_claimed || p.current_minutes_watched > 0 || p.twitch_progress.is_some()
    });
    !d.obtains_container && (d.required_minutes_watched > 0 || d.required_subs > 0 || has_progress)
}

const INVENTORY_CACHE_FILE: &str = "drops_inventory_cache.json";
const INVENTORY_CACHE_MAX_AGE_MS: i64 = 24 * 60 * 60 * 1000;

struct CachedInventoryRam {
    epoch: u64,
    account_key: String,
    fetched_at_ms: i64,
    inventory: InventoryResponse,
}

#[derive(Serialize, Deserialize, Clone)]
struct CachedInventoryDisk {
    account_key: String,
    fetched_at_ms: i64,
    inventory: InventoryResponse,
}

static INVENTORY_CACHE: std::sync::Mutex<Option<CachedInventoryRam>> = std::sync::Mutex::new(None);

pub(crate) fn inventory_account_key(token: &str) -> String {
    Sha256::digest(token.as_bytes())
        .iter()
        .map(|b| format!("{b:02x}"))
        .collect()
}

fn inventory_cache_path() -> Option<std::path::PathBuf> {
    crate::services::cache_service::get_cache_dir()
        .ok()
        .map(|dir| dir.join(INVENTORY_CACHE_FILE))
}

fn save_cached_inventory_to(
    path: &std::path::Path,
    account_key: &str,
    fetched_at_ms: i64,
    inventory: &InventoryResponse,
) {
    let payload = CachedInventoryDisk {
        account_key: account_key.to_string(),
        fetched_at_ms,
        inventory: inventory.clone(),
    };
    if let Ok(bytes) = serde_json::to_vec(&payload) {
        let _ = crate::services::token_vault::write_file_atomic(path, &bytes);
    }
}

fn load_cached_inventory_from(
    path: &std::path::Path,
    account_key: &str,
    now_ms: i64,
) -> Option<(InventoryResponse, DateTime<Utc>)> {
    let contents = std::fs::read_to_string(path).ok()?;
    let disk: CachedInventoryDisk = serde_json::from_str(&contents).ok()?;
    if disk.account_key != account_key {
        return None;
    }
    if now_ms.saturating_sub(disk.fetched_at_ms) > INVENTORY_CACHE_MAX_AGE_MS {
        return None;
    }
    let fetched_at = DateTime::<Utc>::from_timestamp_millis(disk.fetched_at_ms)?;
    Some((disk.inventory, fetched_at))
}

fn store_inventory_cache(
    epoch: u64,
    account_key: &str,
    fetched_at_ms: i64,
    inventory: &InventoryResponse,
) {
    {
        let mut guard = INVENTORY_CACHE.lock().unwrap_or_else(|e| e.into_inner());
        if DropsAuthService::token_epoch() != epoch {
            return;
        }
        *guard = Some(CachedInventoryRam {
            epoch,
            account_key: account_key.to_string(),
            fetched_at_ms,
            inventory: inventory.clone(),
        });
    }
    if DropsAuthService::token_epoch() == epoch {
        if let Some(path) = inventory_cache_path() {
            save_cached_inventory_to(&path, account_key, fetched_at_ms, inventory);
        }
    }
}

/// The Drops campaign cache every writer stores through `store_campaigns`.
pub(crate) type CampaignCache = Arc<RwLock<Option<(Vec<DropCampaign>, DateTime<Utc>)>>>;

static DROPS_USER: std::sync::Mutex<Option<(u64, String)>> = std::sync::Mutex::new(None);

/// The Twitch user id the Drops sign-in belongs to, as the last campaign read
/// for this sign-in reported it.
pub fn drops_user_id() -> Option<String> {
    let epoch = DropsAuthService::token_epoch();
    DROPS_USER
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .as_ref()
        .filter(|(at, _)| *at == epoch)
        .map(|(_, id)| id.clone())
}

fn note_drops_user(epoch: u64, user_id: &str) {
    if user_id.is_empty() || DropsAuthService::token_epoch() != epoch {
        return;
    }
    *DROPS_USER.lock().unwrap_or_else(|e| e.into_inner()) = Some((epoch, user_id.to_string()));
}

static CAMPAIGNS_SNAPSHOT: std::sync::Mutex<Option<Vec<DropCampaign>>> =
    std::sync::Mutex::new(None);

pub fn cached_campaigns_snapshot() -> Vec<DropCampaign> {
    CAMPAIGNS_SNAPSHOT
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .clone()
        .unwrap_or_default()
}

pub fn cached_inventory_for_user(user_id: &str) -> Option<InventoryResponse> {
    if drops_user_id().as_deref() != Some(user_id) {
        return None;
    }
    let epoch = DropsAuthService::token_epoch();
    let now_ms = Utc::now().timestamp_millis();
    let guard = INVENTORY_CACHE.lock().unwrap_or_else(|e| e.into_inner());
    let ram = guard.as_ref()?;
    if ram.epoch == epoch && now_ms.saturating_sub(ram.fetched_at_ms) <= INVENTORY_CACHE_MAX_AGE_MS {
        Some(ram.inventory.clone())
    } else {
        None
    }
}

/// The one place the campaign cache is written. Returns whether a campaign
/// opened since the last list (the drops lip wakes for it).
pub(crate) async fn store_campaigns(cache: &CampaignCache, campaigns: &[DropCampaign]) -> bool {
    let opened = {
        let mut slot = cache.write().await;
        let opened = slot
            .as_ref()
            .is_some_and(|(old, _)| campaigns.iter().any(|c| !old.iter().any(|o| o.id == c.id)));
        *slot = Some((campaigns.to_vec(), Utc::now()));
        opened
    };
    crate::services::emote_standing::campaigns_changed(campaigns, true);
    {
        let mut snap = CAMPAIGNS_SNAPSHOT.lock().unwrap_or_else(|e| e.into_inner());
        *snap = Some(campaigns.to_vec());
    }
    let badge_only: Vec<DropCampaign> = campaigns
        .iter()
        .filter(|c| {
            c.time_based_drops.iter().any(|d| {
                d.benefit_edges.iter().any(|b| {
                    b.distribution_type.is_none()
                        || b.distribution_type
                            .as_deref()
                            .is_some_and(|t| t.eq_ignore_ascii_case("BADGE"))
                })
            })
        })
        .cloned()
        .collect();
    let drops_uid = drops_user_id();
    let _ = tokio::task::spawn_blocking(move || {
        crate::services::badge_reminders::write_campaigns_copy(&badge_only, drops_uid);
    });
    opened
}

pub fn cached_inventory_snapshot_for(
    epoch: u64,
    account_key: &str,
) -> Option<(InventoryResponse, DateTime<Utc>)> {
    if DropsAuthService::token_epoch() != epoch {
        return None;
    }
    let now_ms = Utc::now().timestamp_millis();
    let now = Utc::now();
    {
        let mut guard = INVENTORY_CACHE.lock().unwrap_or_else(|e| e.into_inner());
        if let Some(ram) = guard.as_ref() {
            if ram.epoch == epoch && ram.account_key == account_key {
                if now_ms.saturating_sub(ram.fetched_at_ms) <= INVENTORY_CACHE_MAX_AGE_MS {
                    if let Some(dt) = DateTime::<Utc>::from_timestamp_millis(ram.fetched_at_ms) {
                        let mut inv = ram.inventory.clone();
                        refresh_inventory_statuses(&mut inv, now);
                        return Some((inv, dt));
                    }
                } else {
                    *guard = None;
                    return None;
                }
            }
        }
    }
    let path = inventory_cache_path()?;
    let (mut inv, fetched_at) = load_cached_inventory_from(&path, account_key, now_ms)?;
    refresh_inventory_statuses(&mut inv, now);
    {
        let mut guard = INVENTORY_CACHE.lock().unwrap_or_else(|e| e.into_inner());
        if DropsAuthService::token_epoch() != epoch {
            return None;
        }
        if guard.is_none() {
            *guard = Some(CachedInventoryRam {
                epoch,
                account_key: account_key.to_string(),
                fetched_at_ms: fetched_at.timestamp_millis(),
                inventory: inv.clone(),
            });
        }
    }
    Some((inv, fetched_at))
}

pub fn clear_inventory_cache() {
    {
        let mut guard = INVENTORY_CACHE.lock().unwrap_or_else(|e| e.into_inner());
        *guard = None;
    }
    {
        let mut snap = CAMPAIGNS_SNAPSHOT.lock().unwrap_or_else(|e| e.into_inner());
        *snap = None;
    }
    if let Some(path) = inventory_cache_path() {
        let _ = std::fs::remove_file(path);
    }
    crate::services::rewards_drops::clear_cache();
    crate::services::reward_drops::clear_cache();
    crate::services::evolution::clear_cache();
}

fn fallback_inventory_on_error(
    result: Result<InventoryResponse>,
    epoch: u64,
    account_key: &str,
) -> Result<(InventoryResponse, bool)> {
    match result {
        Ok(inv) => Ok((inv, false)),
        Err(err) => {
            if let Some((inv, _fetched_at)) = cached_inventory_snapshot_for(epoch, account_key) {
                warn!("[Drops] inventory fetch failed ({err}); serving cached snapshot");
                Ok((inv, true))
            } else {
                Err(err)
            }
        }
    }
}

/// Channels per `campaign_eligible_channels` request: one alias each.
pub(crate) const ELIGIBILITY_BATCH: usize = crate::services::twitch_limits::GQL_MAX_ALIASES;
/// Eligibility requests in flight at once.
const ELIGIBILITY_PARALLEL: usize = 4;

/// One eligibility request: each `cN` alias reads the campaigns channel N
/// offers. Ids are numeric (checked by the caller), so they go in as text.
pub(crate) fn eligibility_query(ids: &[String]) -> String {
    let fields: String = ids
        .iter()
        .enumerate()
        .map(|(i, id)| format!("c{i}: channel(id: \"{id}\") {{ id viewerDropCampaigns {{ id }} }} "))
        .collect();
    format!("query {{ {fields}}}")
}

// Use Twitch ANDROID APP client ID for GQL operations (required for drops API access)
// This is what the Twitch web client uses - it works with NO SCOPES
const CLIENT_ID: &str = env!("TWITCH_ANDROID_CLIENT_ID");
const CLIENT_URL: &str = "https://www.twitch.tv";

// Persisted-query hash for the Inventory GQL operation (same one the Twitch
// web client sends). Shared by the UI inventory fetch and the monitor's
// progress overlay.
pub(crate) const INVENTORY_QUERY_HASH: &str =
    "d86775d0ef16a63a33ad52e80eaff963b2d5b72fada7c991504a57496e1d8e4b";

// Your app's client ID (for reference - used for other Helix API calls)
const APP_CLIENT_ID: &str = env!("TWITCH_APP_CLIENT_ID");

#[derive(Debug, Deserialize)]
struct GraphQLResponse<T> {
    data: Option<T>,
    errors: Option<Vec<GraphQLError>>,
}

#[derive(Debug, Deserialize)]
struct GraphQLError {
    message: String,
}
/// What a claim mutation actually did.
///
/// The auto-claim path used to treat any HTTP 200 without an `errors` array as
/// a fresh claim. Twitch answers 200 for an already-granted reward and for a
/// `dropInstanceID` that does not resolve, so every cold start re-"claimed" the
/// same finished drop and announced it. Only `ELIGIBLE_FOR_ALL` means the
/// reward was granted by THIS call.
#[derive(Debug, Clone, Copy, PartialEq)]
pub(crate) enum ClaimOutcome {
    /// Granted just now. The only outcome worth notifying about.
    Claimed,
    /// Twitch had already granted it. Resolved, but not news.
    AlreadyClaimed,
}

pub(crate) fn campaign_status(
    twitch_status: Option<&str>,
    start_at: DateTime<Utc>,
    end_at: DateTime<Utc>,
    now: DateTime<Utc>,
) -> CampaignStatus {
    let ended_by_status = twitch_status
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .is_some_and(|s| {
            !s.eq_ignore_ascii_case("ACTIVE") && !s.eq_ignore_ascii_case("UPCOMING")
        });
    if ended_by_status || end_at < now {
        CampaignStatus::Expired
    } else if start_at > now {
        CampaignStatus::Upcoming
    } else {
        CampaignStatus::Active
    }
}

/// Parse a campaign's `endAt` timestamp without synthesizing a +365-day window
/// for campaigns that lack both an end timestamp and an explicit ACTIVE/UPCOMING
/// status from Twitch (SN-725).
fn parse_campaign_end_at(
    raw: Option<&str>,
    twitch_status: Option<&str>,
    now: DateTime<Utc>,
) -> DateTime<Utc> {
    if let Some(dt) = raw
        .and_then(|s| DateTime::parse_from_rfc3339(s).ok())
        .map(|dt| dt.with_timezone(&Utc))
    {
        return dt;
    }
    let explicitly_live = twitch_status
        .map(str::trim)
        .is_some_and(|s| s.eq_ignore_ascii_case("ACTIVE") || s.eq_ignore_ascii_case("UPCOMING"));
    if explicitly_live {
        now + chrono::Duration::days(1)
    } else {
        now - chrono::Duration::seconds(1)
    }
}

/// Re-evaluate cached inventory item statuses against `now` so a campaign whose
/// end time passed while cached never continues reading as Active (SN-725).
pub(crate) fn refresh_inventory_statuses(inv: &mut InventoryResponse, now: DateTime<Utc>) {
    if inv.items.is_empty() {
        return;
    }
    let mut active = 0;
    let mut upcoming = 0;
    let mut expired = 0;
    for item in &mut inv.items {
        if item.status != CampaignStatus::Expired && item.campaign.end_at < now {
            item.status = CampaignStatus::Expired;
        }
        match item.status {
            CampaignStatus::Active => active += 1,
            CampaignStatus::Upcoming => upcoming += 1,
            CampaignStatus::Expired => expired += 1,
        }
    }
    inv.active_campaigns = active;
    inv.upcoming_campaigns = upcoming;
    inv.expired_campaigns = expired;
    inv.total_campaigns = inv.items.len() as i32;
}

pub(crate) fn filter_still_active(campaigns: Vec<DropCampaign>, now: DateTime<Utc>) -> Vec<DropCampaign> {
    campaigns.into_iter().filter(|c| c.end_at >= now).collect()
}

/// Map `data.claimDropRewards.status` onto an outcome.
///
/// `None` means the claim did not take: either the payload carried no status
/// (a `dropInstanceID` that did not resolve, which the generated
/// `user#campaign#drop` fallback produces routinely) or the status is one we do
/// not recognise. Unrecognised is deliberately NOT optimistic, because
/// announcing a claim that never happened is the bug this exists to prevent.
fn claim_outcome_from_status(status: Option<&str>) -> Option<ClaimOutcome> {
    match status {
        Some("ELIGIBLE_FOR_ALL") => Some(ClaimOutcome::Claimed),
        Some("DROP_INSTANCE_ALREADY_CLAIMED") => Some(ClaimOutcome::AlreadyClaimed),
        _ => None,
    }
}

/// The drops a standard drop needs claimed first (`preconditionDrops`), by id.
fn precondition_ids(drop_json: &serde_json::Value) -> Vec<String> {
    drop_json["preconditionDrops"]
        .as_array()
        .into_iter()
        .flatten()
        .filter_map(|d| d["id"].as_str().map(str::to_string))
        .collect()
}

/// Whether a drop is earned and waiting to be claimed: Twitch says so outright
/// for multi-day and subscription rewards (no minutes to compare), otherwise
/// the watched minutes reached a non-zero requirement.
fn drop_earned(p: &DropProgress) -> bool {
    match &p.twitch_progress {
        Some(t) => t.ready_to_claim && p.drop_instance_id.is_some(),
        None => p.current_minutes_watched >= p.required_minutes_watched && p.required_minutes_watched > 0,
    }
}

/// Whether the cached campaign list marks `drop_id` as waiting on a game
/// account link (`needs_link`), so auto-claim skips it cleanly.
fn is_drop_blocked_by_link(
    campaigns: &Option<(Vec<DropCampaign>, DateTime<Utc>)>,
    drop_id: &str,
) -> bool {
    campaigns.as_ref().is_some_and(|(list, _)| {
        list.iter()
            .any(|c| c.time_based_drops.iter().any(|d| d.id == drop_id && d.needs_link))
    })
}

/// Whether Twitch really granted a drop it answered `ELIGIBLE_FOR_ALL` for,
/// judged from progress refreshed after the claim.
///
/// That answer alone is not a grant: for a drop whose game account is not
/// linked (nopixel V's GTA$ rewards, Rockstar unlinked) Twitch says eligible
/// and then keeps the drop unclaimed in the inventory, earned and holding its
/// instance id, however often it is claimed. Nothing on the campaign tells
/// the two apart ahead of time (badge campaigns report `isAccountConnected:
/// false` too), so the inventory is the judge. Anything else counts as
/// granted: marked claimed, or gone from the inventory (Twitch evicts a
/// campaign once its last drop is claimed, and the campaign list then shows
/// the tier at 0 minutes with no instance).
/// Every campaign's "connect account" link from the campaign list reads this
/// run, expired campaigns included. Twitch's Inventory answer carries
/// `isAccountConnected` but never the link, so the Inventory tab takes it from
/// here to offer Connect on a campaign whose reward waits on a linked account.
static ACCOUNT_LINKS: once_cell::sync::Lazy<std::sync::Mutex<HashMap<String, String>>> =
    once_cell::sync::Lazy::new(|| std::sync::Mutex::new(HashMap::new()));

pub(crate) fn remember_account_link(campaign_id: &str, link: &str) {
    if let Ok(mut links) = ACCOUNT_LINKS.lock() {
        links.insert(campaign_id.to_string(), link.to_string());
    }
}

/// Gives each unlinked inventory campaign its connect link, when a campaign
/// list read has seen one, then stamps what needs that link. A connected
/// campaign, or one Twitch names no link for (badge campaigns report not
/// connected too), keeps its link as it is.
pub(crate) fn fill_account_links(items: &mut [InventoryItem]) {
    if let Ok(links) = ACCOUNT_LINKS.lock() {
        for item in items.iter_mut() {
            let c = &mut item.campaign;
            if !c.is_account_connected && c.account_link.as_deref().is_none_or(str::is_empty) {
                c.account_link = links.get(&c.id).cloned();
            }
        }
    }
    for item in items.iter_mut() {
        stamp_link_needs(&mut item.campaign);
    }
}

/// Marks each reward Twitch grants only to a linked game account, and the
/// campaign holding one, while the account is not linked and Twitch names a
/// page to link it; the campaign gets the line shown beside Connect.
pub(crate) fn stamp_link_needs(c: &mut DropCampaign) {
    let unlinked = !c.is_account_connected && c.account_link.as_deref().is_some_and(|u| !u.is_empty());
    for d in c.time_based_drops.iter_mut() {
        d.needs_link = unlinked && crate::services::watch_drops::needs_linked_account(d);
    }
    c.needs_link = c.time_based_drops.iter().any(|d| d.needs_link);
    c.link_prompt = c.needs_link.then(|| crate::services::watch_drops::link_prompt(&c.game_name));
}

fn claim_confirmed(after: Option<&DropProgress>) -> bool {
    match after {
        Some(p) => p.is_claimed || p.drop_instance_id.is_none() || !drop_earned(p),
        None => true,
    }
}

/// How a claim's answer stands in the shared model: a fresh grant waits for
/// the inventory to confirm it; an old one is settled.
pub(crate) fn on_claim_outcome(outcome: ClaimOutcome) -> crate::services::watch_drops::ClaimState {
    match outcome {
        ClaimOutcome::Claimed => crate::services::watch_drops::ClaimState::Pending,
        ClaimOutcome::AlreadyClaimed => crate::services::watch_drops::ClaimState::Claimed,
    }
}

/// The verdict for each claim an inventory read can judge: one that started at
/// least 30 s after the claim (the inventory lags a claim by that much).
fn settle_unconfirmed(
    unconfirmed: &HashMap<String, (DateTime<Utc>, ClaimedDrop)>,
    read_started_at: DateTime<Utc>,
    progress_map: &HashMap<String, DropProgress>,
) -> Vec<(String, bool)> {
    let settle = chrono::Duration::seconds(crate::services::watch_drops::CLAIM_SETTLE_SECS);
    unconfirmed
        .iter()
        .filter(|(_, (claimed_at, _))| read_started_at >= *claimed_at + settle)
        .map(|(id, _)| (id.clone(), claim_confirmed(progress_map.get(id))))
        .collect()
}

/// The oldest inventory read the loop's refresh may reuse: newer than its last
/// refresh and than one check interval ago, and late enough to judge the
/// oldest claim waiting on confirmation once that is possible.
fn refresh_since(
    last_refresh: Option<DateTime<Utc>>,
    now: DateTime<Utc>,
    check_interval_secs: u64,
    oldest_unconfirmed: Option<DateTime<Utc>>,
) -> DateTime<Utc> {
    let mut since = now - chrono::Duration::seconds(check_interval_secs as i64);
    if let Some(last) = last_refresh {
        since = since.max(last);
    }
    if let Some(claimed_at) = oldest_unconfirmed {
        let judge = claimed_at + chrono::Duration::seconds(crate::services::watch_drops::CLAIM_SETTLE_SECS);
        if judge <= now {
            since = since.max(judge);
        }
    }
    since
}

/// Per-drop progress from an Inventory answer, keyed by drop id: the live
/// minutes, claim state and dropInstanceIDs the campaign list lags on. Only
/// drops Twitch gave a `self` for. The monitoring loop overlays this on its
/// campaign snapshot so its auto-claim check can see a drop reach 100%.
pub(crate) fn inventory_progress_from_json(body: &serde_json::Value) -> HashMap<String, DropProgress> {
    let mut map = HashMap::new();
    let Some(campaigns) = body["data"]["currentUser"]["inventory"]["dropCampaignsInProgress"].as_array() else {
        return map;
    };
    for campaign in campaigns {
        let campaign_id = campaign["id"].as_str().unwrap_or("").to_string();
        let Some(drops) = campaign["timeBasedDrops"].as_array() else {
            continue;
        };
        for drop in drops {
            let Some(drop_id) = drop["id"].as_str() else { continue };
            let self_data = &drop["self"];
            if self_data.is_null() {
                continue;
            }
            map.insert(
                drop_id.to_string(),
                DropProgress {
                    campaign_id: campaign_id.clone(),
                    drop_id: drop_id.to_string(),
                    current_minutes_watched: self_data["currentMinutesWatched"].as_i64().unwrap_or(0) as i32,
                    required_minutes_watched: drop["requiredMinutesWatched"].as_i64().unwrap_or(0) as i32,
                    is_claimed: self_data["isClaimed"].as_bool().unwrap_or(false),
                    last_updated: Utc::now(),
                    drop_instance_id: self_data["dropInstanceID"].as_str().map(String::from),
                    twitch_progress: None,
                },
            );
        }
    }
    map
}


#[derive(Debug, Deserialize)]
struct DropCampaignsData {
    #[serde(rename = "currentUser")]
    current_user: Option<CurrentUserDrops>,
}

#[derive(Debug, Deserialize)]
struct CurrentUserDrops {
    #[serde(rename = "dropCampaigns")]
    drop_campaigns: Vec<GraphQLDropCampaign>,
}

#[derive(Debug, Deserialize)]
struct GraphQLDropCampaign {
    id: String,
    name: String,
    game: GameInfo,
    description: String,
    #[serde(rename = "imageURL")]
    image_url: String,
    #[serde(rename = "startAt")]
    start_at: String,
    #[serde(rename = "endAt")]
    end_at: String,
    #[serde(default)]
    status: Option<String>,
    #[serde(rename = "timeBasedDrops")]
    time_based_drops: Vec<GraphQLTimeBasedDrop>,
}

#[derive(Debug, Deserialize)]
struct GameInfo {
    id: String,
    name: String,
}

#[derive(Debug, Deserialize)]
struct GraphQLTimeBasedDrop {
    id: String,
    name: String,
    #[serde(rename = "requiredMinutesWatched")]
    required_minutes_watched: i32,
    #[serde(rename = "benefitEdges")]
    benefit_edges: Vec<BenefitEdge>,
    #[serde(rename = "self")]
    self_progress: Option<DropSelfProgress>,
}

#[derive(Debug, Deserialize)]
struct BenefitEdge {
    benefit: Benefit,
}

#[derive(Debug, Deserialize)]
struct Benefit {
    id: String,
    name: String,
    #[serde(rename = "imageAssetURL")]
    image_asset_url: String,
}

#[derive(Debug, Deserialize)]
struct DropSelfProgress {
    #[serde(rename = "currentMinutesWatched")]
    current_minutes_watched: i32,
    #[serde(rename = "isClaimed")]
    is_claimed: bool,
}

// Response structure for ChannelPointsContext persisted query
#[derive(Debug, Deserialize)]
struct ChannelPointsContextData {
    channel: Option<ChannelPointsChannel>,
}

#[derive(Debug, Deserialize)]
struct ChannelPointsChannel {
    id: String,
    #[serde(rename = "self")]
    self_data: Option<ChannelPointsSelf>,
}

#[derive(Debug, Deserialize)]
struct ChannelPointsSelf {
    #[serde(rename = "communityPoints")]
    community_points: Option<CommunityPointsInfo>,
}

#[derive(Debug, Deserialize)]
struct CommunityPointsInfo {
    balance: i32,
    #[serde(rename = "availableClaim")]
    available_claim: Option<AvailableClaimInfo>,
    #[serde(rename = "activeMultipliers")]
    active_multipliers: Option<Vec<serde_json::Value>>,
}

#[derive(Debug, Deserialize)]
struct AvailableClaimInfo {
    id: String,
    #[serde(rename = "pointsEarnedBaseline")]
    points_earned_baseline: Option<i32>,
    #[serde(rename = "pointsEarnedTotal")]
    points_earned_total: Option<i32>,
}

pub struct DropsService {
    client: Client,
    settings: Arc<RwLock<DropsSettings>>,
    drop_progress: Arc<RwLock<HashMap<String, DropProgress>>>,
    claimed_drops: Arc<RwLock<Vec<ClaimedDrop>>>,
    channel_points_history: Arc<RwLock<Vec<ChannelPointsClaim>>>,
    /// Cumulative channel points the app has auto-claimed, persisted across sessions.
    lifetime_points_collected: Arc<RwLock<i64>>,
    channel_points_balances: Arc<RwLock<HashMap<String, ChannelPointsBalance>>>,
    monitoring_active: Arc<RwLock<bool>>,
    current_channel: Arc<RwLock<Option<(String, String)>>>, // (channel_id, channel_name)
    cached_active_campaigns_count: Arc<RwLock<i32>>, // Cache campaign count to avoid repeated API calls
    cached_campaigns: Arc<RwLock<Option<(Vec<DropCampaign>, DateTime<Utc>)>>>, // Cache campaigns with timestamp
    /// Drops already settled with Twitch (claimed now, or reported already
    /// claimed), mapped to when that was decided. Persisted, so a restart
    /// does not re-attempt every finished drop.
    attempted_claims: Arc<RwLock<HashMap<String, DateTime<Utc>>>>,
    /// Which drops were announced as ready and which Twitch would not grant,
    /// kept across watch sessions and launches (see `DropNotices`).
    drop_notices: Arc<RwLock<DropNotices>>,
    device_id: String,
    session_id: String,
}

/// File (in the app data dir) that persists lifetime drops-automation stats across sessions.
const LIFETIME_STATS_FILE: &str = "drops_lifetime_stats.json";

/// Drops already settled with Twitch, so a restart does not re-attempt every
/// finished drop. Values are the settle time, used only for pruning.
const ATTEMPTED_CLAIMS_FILE: &str = "drops_attempted_claims.json";

/// How long a settled drop id is remembered. Campaigns run days to weeks, so
/// anything older than this can never come back as claimable and would only
/// grow the file forever.
const ATTEMPTED_CLAIMS_RETAIN_DAYS: i64 = 60;

/// Drops already announced as ready, and drops Twitch accepted a claim for
/// but did not grant (a game account not linked). Every watch start runs a
/// fresh monitoring loop, so while these lived in the loop each new stream
/// announced every earned-but-ungrantable drop as "ready to claim" again and
/// reset its hourly retry. Kept per account, on disk, pruned like the
/// settled-claims file.
const DROP_NOTICES_FILE: &str = "drops_notices.json";

#[derive(Debug, Default, Clone, Serialize, Deserialize)]
struct DropNotices {
    /// Drop id -> when it was announced as ready.
    #[serde(default)]
    announced: HashMap<String, DateTime<Utc>>,
    /// Drop id -> when Twitch last accepted a claim without granting it.
    #[serde(default)]
    ungranted: HashMap<String, DateTime<Utc>>,
}

impl DropNotices {
    /// True exactly once per drop: the first time it is found earned. A later
    /// stream, tick or launch never announces it again.
    fn take_announcement(&mut self, drop_id: &str, now: DateTime<Utc>) -> bool {
        if self.announced.contains_key(drop_id) {
            return false;
        }
        self.announced.insert(drop_id.to_string(), now);
        true
    }

    /// An ungranted drop still waiting out its retry spacing at `now`.
    fn resting(&self, drop_id: &str, now: DateTime<Utc>, retry_secs: i64) -> bool {
        self.ungranted
            .get(drop_id)
            .is_some_and(|at| now.signed_duration_since(*at).num_seconds() < retry_secs)
    }

    fn pruned(self, now: DateTime<Utc>) -> Self {
        Self {
            announced: prune_attempted_claims(self.announced, now),
            ungranted: prune_attempted_claims(self.ungranted, now),
        }
    }
}

fn drop_notices_path() -> Option<std::path::PathBuf> {
    crate::services::cache_service::get_app_data_dir()
        .ok()
        .map(|dir| dir.join(DROP_NOTICES_FILE))
}

/// Absent or unreadable means no notices yet: at worst one drop is announced
/// once more.
fn load_drop_notices_from(path: &std::path::Path) -> DropNotices {
    std::fs::read_to_string(path)
        .ok()
        .and_then(|contents| serde_json::from_str::<DropNotices>(&contents).ok())
        .unwrap_or_default()
        .pruned(Utc::now())
}

fn load_drop_notices() -> DropNotices {
    drop_notices_path().map(|path| load_drop_notices_from(&path)).unwrap_or_default()
}

/// Best-effort persist, like the settled-claims file.
fn save_drop_notices_to(path: &std::path::Path, notices: &DropNotices) {
    if let Ok(json) = serde_json::to_string(notices) {
        let _ = std::fs::write(path, json);
    }
}

fn save_drop_notices(notices: &DropNotices) {
    if let Some(path) = drop_notices_path() {
        save_drop_notices_to(&path, notices);
    }
}

/// Announce a ready drop once for this account, persisting the answer.
async fn announce_once(notices: &RwLock<DropNotices>, drop_id: &str) -> bool {
    let mut notices = notices.write().await;
    let first = notices.take_announcement(drop_id, Utc::now());
    if first {
        save_drop_notices(&notices);
    }
    first
}

async fn mark_ungranted(notices: &RwLock<DropNotices>, drop_id: String, at: DateTime<Utc>) {
    {
        let mut notices = notices.write().await;
        notices.ungranted.insert(drop_id, at);
        save_drop_notices(&notices);
    }
    // The drawer shows Connect for it from now on.
    crate::services::watch_drops::poke();
}

/// The drops Twitch accepted a claim for but has not granted (a game account
/// not linked), for the shared model's Connect.
pub(crate) struct UngrantedHandle(Arc<RwLock<DropNotices>>);

impl UngrantedHandle {
    pub(crate) async fn ids(&self) -> std::collections::HashSet<String> {
        self.0.read().await.ungranted.keys().cloned().collect()
    }
}

async fn forget_ungranted(notices: &RwLock<DropNotices>, drop_id: &str) {
    let mut notices = notices.write().await;
    if notices.ungranted.remove(drop_id).is_some() {
        save_drop_notices(&notices);
    }
}

fn attempted_claims_path() -> Option<std::path::PathBuf> {
    crate::services::cache_service::get_app_data_dir()
        .ok()
        .map(|dir| dir.join(ATTEMPTED_CLAIMS_FILE))
}

/// Settled drop ids from previous sessions, pruned on the way in. Absent or
/// unreadable means an empty set, which costs one no-op claim attempt per
/// finished drop rather than a wrong answer.
fn load_attempted_claims() -> HashMap<String, DateTime<Utc>> {
    let Some(path) = attempted_claims_path() else {
        return HashMap::new();
    };
    let Ok(contents) = std::fs::read_to_string(&path) else {
        return HashMap::new();
    };
    let parsed: HashMap<String, DateTime<Utc>> =
        serde_json::from_str(&contents).unwrap_or_default();
    prune_attempted_claims(parsed, Utc::now())
}

/// Drop ids still worth remembering at `now`.
fn prune_attempted_claims(
    claims: HashMap<String, DateTime<Utc>>,
    now: DateTime<Utc>,
) -> HashMap<String, DateTime<Utc>> {
    let cutoff = now - chrono::Duration::days(ATTEMPTED_CLAIMS_RETAIN_DAYS);
    claims.into_iter().filter(|(_, at)| *at > cutoff).collect()
}

/// Best-effort persist; IO errors are ignored, exactly like the lifetime stats.
/// A lost write costs one redundant claim attempt next launch, which is a no-op
/// against Twitch and now announces nothing.
fn save_attempted_claims(claims: &HashMap<String, DateTime<Utc>>) {
    if let Some(path) = attempted_claims_path() {
        if let Ok(json) = serde_json::to_string(claims) {
            let _ = std::fs::write(path, json);
        }
    }
}

/// Forget every settled drop and every drop notice. Called on drops logout:
/// both are per ACCOUNT, and carrying them into a different one would suppress
/// claims and announcements that account has genuinely not had.
pub fn clear_attempted_claims() {
    if let Some(path) = attempted_claims_path() {
        let _ = std::fs::remove_file(path);
    }
    if let Some(path) = drop_notices_path() {
        let _ = std::fs::remove_file(path);
    }
}

fn lifetime_stats_path() -> Option<std::path::PathBuf> {
    crate::services::cache_service::get_app_data_dir()
        .ok()
        .map(|dir| dir.join(LIFETIME_STATS_FILE))
}

/// Read the persisted cumulative auto-claimed channel points. Returns 0 if absent or unreadable.
fn load_lifetime_points_collected() -> i64 {
    let path = match lifetime_stats_path() {
        Some(p) => p,
        None => return 0,
    };
    match std::fs::read_to_string(&path) {
        Ok(contents) => serde_json::from_str::<serde_json::Value>(&contents)
            .ok()
            // Prefer the current key; fall back to the legacy key so an existing
            // stats file keeps its cumulative total across the rename.
            .and_then(|v| v["points_collected"].as_i64().or_else(|| v["points_mined"].as_i64()))
            .unwrap_or(0),
        Err(_) => 0,
    }
}

/// Points claims kept this session; the lifetime total counts every one.
const POINTS_HISTORY_MAX: usize = 500;

fn push_points_claim(history: &mut Vec<ChannelPointsClaim>, claim: ChannelPointsClaim) {
    history.push(claim);
    let over = history.len().saturating_sub(POINTS_HISTORY_MAX);
    history.drain(..over);
}

/// Persist the cumulative auto-claimed channel points. Best-effort; IO errors are ignored.
fn save_lifetime_points_collected(points: i64) {
    if let Some(path) = lifetime_stats_path() {
        if let Ok(json) =
            serde_json::to_string_pretty(&serde_json::json!({ "points_collected": points }))
        {
            let _ = std::fs::write(&path, json);
        }
    }
}

impl DropsService {
    pub fn new() -> Self {
        Self::new_with_settings(DropsSettings::default())
    }

    /// Create a new DropsService with the given initial settings
    /// Use this to restore persisted settings on app startup
    pub fn new_with_settings(initial_settings: DropsSettings) -> Self {
        // Generate persistent device ID and session ID (like the Twitch web client does)
        let device_id = Uuid::new_v4().to_string().replace("-", "");
        let session_id = Uuid::new_v4().to_string().replace("-", "");

        Self {
            client: crate::services::http::client().clone(),
            settings: Arc::new(RwLock::new(initial_settings)),
            drop_progress: Arc::new(RwLock::new(HashMap::new())),
            claimed_drops: Arc::new(RwLock::new(Vec::new())),
            channel_points_history: Arc::new(RwLock::new(Vec::new())),
            lifetime_points_collected: Arc::new(RwLock::new(load_lifetime_points_collected())),
            channel_points_balances: Arc::new(RwLock::new(HashMap::new())),
            monitoring_active: Arc::new(RwLock::new(false)),
            current_channel: Arc::new(RwLock::new(None)),
            cached_active_campaigns_count: Arc::new(RwLock::new(0)),
            cached_campaigns: Arc::new(RwLock::new(None)),
            attempted_claims: Arc::new(RwLock::new(load_attempted_claims())),
            drop_notices: Arc::new(RwLock::new(load_drop_notices())),
            device_id,
            session_id,
        }
    }

    /// Create headers for GQL requests (mimicking the Twitch web client's auth_state.headers())
    fn create_gql_headers(&self, token: &str) -> HeaderMap {
        Self::gql_headers(token, &self.device_id, &self.session_id)
    }

    /// Builds the Android-client GQL headers from owned values, so the detached
    /// watched-channel monitor task can issue authenticated reads without `&self`.
    pub(crate) fn gql_headers(token: &str, device_id: &str, session_id: &str) -> HeaderMap {
        let mut headers = HeaderMap::new();
        headers.insert("Client-ID", HeaderValue::from_static(CLIENT_ID));
        headers.insert(ACCEPT, HeaderValue::from_static("*/*"));
        headers.insert("Accept-Language", HeaderValue::from_static("en-US"));
        headers.insert("Accept-Encoding", HeaderValue::from_static("gzip"));
        headers.insert(
            AUTHORIZATION,
            HeaderValue::from_str(&format!("OAuth {}", token)).unwrap(),
        );
        headers.insert("Origin", HeaderValue::from_static(CLIENT_URL));
        headers.insert("Referer", HeaderValue::from_static(CLIENT_URL));
        headers.insert("X-Device-Id", HeaderValue::from_str(device_id).unwrap());
        headers.insert(
            "Client-Session-Id",
            HeaderValue::from_str(session_id).unwrap(),
        );
        headers
    }

    pub async fn get_settings(&self) -> DropsSettings {
        self.settings.read().await.clone()
    }

    pub async fn update_settings(&self, new_settings: DropsSettings) {
        let mut settings = self.settings.write().await;
        *settings = new_settings;
    }

    /// Fetch inventory (in-progress campaigns) using the Inventory GQL operation
    /// This matches the Twitch web client's fetch_inventory() function
    pub async fn fetch_inventory(&self) -> Result<InventoryResponse> {
        Ok(Self::fetch_inventory_with(
            &self.client,
            &self.device_id,
            &self.session_id,
            crate::services::reward_drops::REUSE_FOR_INVENTORY_SECS,
        )
        .await?
        .0)
    }

    pub async fn fetch_inventory_with_fallback(&self) -> Result<(InventoryResponse, bool)> {
        let token = DropsAuthService::get_token().await?;
        let epoch = DropsAuthService::token_epoch();
        let account_key = inventory_account_key(&token);
        fallback_inventory_on_error(self.fetch_inventory().await, epoch, &account_key)
    }

    /// `fetch_inventory` from owned values, for `services::watch_drops` (the
    /// app's one inventory reader), with the per-drop progress overlay the
    /// monitoring loop's auto-claim reads, parsed from the same answer.
    pub(crate) async fn fetch_inventory_with(
        client: &Client,
        device_id: &str,
        session_id: &str,
        second_list_max_age_secs: u64,
    ) -> Result<(InventoryResponse, HashMap<String, DropProgress>)> {
        debug!("[fetch_inventory] Fetching inventory (in-progress campaigns)...");

        let token = match DropsAuthService::get_token().await {
            Ok(t) => {
                debug!("[fetch_inventory] Got token");
                t
            }
            Err(e) => {
                debug!("[fetch_inventory] Failed to get token: {}", e);
                return Err(e);
            }
        };
        let epoch = DropsAuthService::token_epoch();
        let account_key = inventory_account_key(&token);

        // Use the exact same GQL operation as the Twitch web client
        let response = client
            .post("https://gql.twitch.tv/gql")
            .headers(Self::gql_headers(&token, device_id, session_id))
            .json(&serde_json::json!({
                "operationName": "Inventory",
                "variables": {
                    "fetchRewardCampaigns": false
                },
                "extensions": {
                    "persistedQuery": {
                        "version": 1,
                        "sha256Hash": INVENTORY_QUERY_HASH
                    }
                }
            }))
            .send()
            .await?;

        debug!("[fetch_inventory] Response status: {}", response.status());

        let response_text = response.text().await?;
        let response_json: serde_json::Value = match serde_json::from_str(&response_text) {
            Ok(json) => json,
            Err(e) => {
                debug!("Failed to parse JSON: {}", e);
                return Err(anyhow::anyhow!("Failed to parse response as JSON: {}", e));
            }
        };

        // Check for errors
        if let Some(errors) = response_json.get("errors") {
            debug!("GraphQL errors found: {:?}", errors);
            return Err(anyhow::anyhow!("GraphQL errors: {:?}", errors));
        }

        if response_json["data"].is_null() || response_json["data"]["currentUser"].is_null() {
            return Err(anyhow::anyhow!("Unable to fetch inventory data"));
        }
        let progress_overlay = inventory_progress_from_json(&response_json);

        // Parse in-progress campaigns
        let inventory = &response_json["data"]["currentUser"]["inventory"];
        let campaigns_array = inventory["dropCampaignsInProgress"]
            .as_array()
            .map(|v| v.to_vec())
            .unwrap_or_else(Vec::new);

        // Parse gameEventDrops for claimed benefits tracking
        let empty_game_events = Vec::new();
        let game_event_drops = inventory["gameEventDrops"]
            .as_array()
            .unwrap_or(&empty_game_events);

        let mut claimed_benefits: std::collections::HashMap<String, DateTime<Utc>> =
            std::collections::HashMap::new();
        for event in game_event_drops {
            if let (Some(id), Some(last_awarded)) =
                (event["id"].as_str(), event["lastAwardedAt"].as_str())
            {
                if let Ok(dt) = DateTime::parse_from_rfc3339(last_awarded) {
                    claimed_benefits.insert(id.to_string(), dt.with_timezone(&Utc));
                }
            }
        }

        debug!("Found {} in-progress campaigns", campaigns_array.len());

        let mut items = Vec::new();
        let mut active_count = 0;
        let mut upcoming_count = 0;
        let mut expired_count = 0;
        let now = Utc::now();

        for campaign_json in &campaigns_array {
            // A campaign that runs across categories has no game; it is still a
            // drop, grouped for display under its owner or its own name.
            let Some(crate::services::reward_drops::DisplayGroup {
                game_id,
                game_name,
                mut image_url,
                has_category,
            }) = crate::services::reward_drops::display_group(campaign_json)
            else {
                continue;
            };

            // Parse dates
            let start_at = campaign_json["startAt"]
                .as_str()
                .and_then(|s| DateTime::parse_from_rfc3339(s).ok())
                .map(|dt| dt.with_timezone(&Utc))
                .unwrap_or_else(|| Utc::now());

            let twitch_status = campaign_json["status"].as_str();
            let end_at = parse_campaign_end_at(campaign_json["endAt"].as_str(), twitch_status, now);

            let status = campaign_status(twitch_status, start_at, end_at, now);
            match status {
                CampaignStatus::Upcoming => upcoming_count += 1,
                CampaignStatus::Expired => expired_count += 1,
                CampaignStatus::Active => active_count += 1,
            }

            // Parse allowed channels (ACL)
            // A non-empty `allow.channels` list is an enforced allowlist unless
            // `isEnabled` is explicitly false. `isEnabled` is often absent on
            // special-event campaigns (e.g. EWC), so default to true to match the
            // DropCampaignDetails parser instead of silently dropping the ACL.
            let mut allowed_channels = Vec::new();
            let mut is_acl_based = false;

            if let Some(allow) = campaign_json["allow"].as_object() {
                if let Some(channels) = allow.get("channels").and_then(|v| v.as_array()) {
                    if !channels.is_empty() {
                        let is_enabled = allow
                            .get("isEnabled")
                            .and_then(|v| v.as_bool())
                            .unwrap_or(true);

                        if is_enabled {
                            is_acl_based = true;
                            for channel in channels {
                                if let (Some(id), Some(name)) =
                                    (channel["id"].as_str(), channel["name"].as_str())
                                {
                                    allowed_channels.push(AllowedChannel {
                                        id: id.to_string(),
                                        name: name.to_string(),
                                    });
                                }
                            }

                            info!(
                                "[Drops/ACL] inventory campaign '{}' game '{}': is_acl_based={}, raw_channels={}, parsed_channels={}, allow.isEnabled={:?}",
                                campaign_json["name"].as_str().unwrap_or("unknown"),
                                campaign_json["game"]["name"].as_str().unwrap_or("?"),
                                is_acl_based,
                                channels.len(),
                                allowed_channels.len(),
                                allow.get("isEnabled"),
                            );

                            // An ACL campaign that parses to zero channels is
                            // unfarmable: the farmer has no candidates and reports
                            // "no channels live" even while streams are up. That
                            // means the entries didn't match `{id, name}` — dump the
                            // first raw one so the actual field shape is visible.
                            if allowed_channels.is_empty() {
                                warn!(
                                    "[Drops/ACL] campaign '{}' is ACL-restricted but parsed 0 of {} channels — unfarmable. First raw entry: {}",
                                    campaign_json["name"].as_str().unwrap_or("unknown"),
                                    channels.len(),
                                    channels.first().map(|c| c.to_string()).unwrap_or_else(|| "none".into()),
                                );
                            }
                        }
                    }
                }
            }

            // Parse time-based drops
            let mut time_based_drops: Vec<TimeBasedDrop> = Vec::new();
            let mut total_drops = 0;
            let mut claimed_drops = 0;
            let mut drops_in_progress = 0;
            let mut total_progress: f32 = 0.0;

            if let Some(drops) = campaign_json["timeBasedDrops"].as_array() {
                total_drops = drops.len() as i32;

                for drop_json in drops {
                    let drop_id = drop_json["id"].as_str().unwrap_or("").to_string();
                    let drop_name = crate::services::badge_window::decode_html_entities(
                        drop_json["name"].as_str().unwrap_or(""),
                    );
                    let required_minutes =
                        drop_json["requiredMinutesWatched"].as_i64().unwrap_or(0) as i32;

                    // Parse benefits
                    let mut benefit_edges = Vec::new();
                    if let Some(edges) = drop_json["benefitEdges"].as_array() {
                        for edge in edges {
                            if let Some(benefit) = edge.get("benefit") {
                                benefit_edges.push(DropBenefit {
                                    id: benefit["id"].as_str().unwrap_or("").to_string(),
                                    name: crate::services::badge_window::decode_html_entities(
                                        benefit["name"].as_str().unwrap_or(""),
                                    ),
                                    image_url: benefit["imageAssetURL"]
                                        .as_str()
                                        .unwrap_or("")
                                        .to_string(),
                                    distribution_type: benefit["distributionType"]
                                        .as_str()
                                        .map(|s| s.to_string()),
                                });
                            }
                        }
                    }

                    // Parse progress
                    let mut progress = None;
                    let mut is_claimed = false;
                    let mut current_minutes = 0;

                    if let Some(self_data) = drop_json.get("self") {
                        current_minutes =
                            self_data["currentMinutesWatched"].as_i64().unwrap_or(0) as i32;
                        is_claimed = self_data["isClaimed"].as_bool().unwrap_or(false);

                        // Parse the dropInstanceID - this is the key for claiming drops!
                        let drop_instance_id =
                            self_data["dropInstanceID"].as_str().map(|s| s.to_string());

                        if drop_instance_id.is_some() {
                            debug!(
                                "Found dropInstanceID for {}: {:?}",
                                drop_id, drop_instance_id
                            );
                        }

                        progress = Some(DropProgress {
                            campaign_id: campaign_json["id"].as_str().unwrap_or("").to_string(),
                            drop_id: drop_id.clone(),
                            current_minutes_watched: current_minutes,
                            required_minutes_watched: required_minutes,
                            is_claimed,
                            last_updated: Utc::now(),
                            drop_instance_id, // Store the dropInstanceID for claiming!
                            twitch_progress: None,
                        });
                    } else {
                        // Check claimed_benefits to determine if claimed
                        // If a benefit was EVER claimed (exists in claimed_benefits),
                        // mark the drop as claimed - this handles badge drops and re-run campaigns
                        for benefit in &benefit_edges {
                            if claimed_benefits.contains_key(&benefit.id) {
                                is_claimed = true;
                                break;
                            }
                        }
                    }

                    if is_claimed {
                        claimed_drops += 1;
                        total_progress += 1.0;
                    } else if current_minutes > 0 {
                        drops_in_progress += 1;
                        if required_minutes > 0 {
                            total_progress +=
                                (current_minutes as f32 / required_minutes as f32).min(1.0);
                        }
                    }

                    time_based_drops.push(TimeBasedDrop {
                        id: drop_id,
                        name: drop_name,
                        required_minutes_watched: required_minutes,
                        benefit_edges,
                        progress,
                        // Drops with 0 required minutes are event-based/badge drops that cannot be auto-collected
                        is_collectible: required_minutes > 0,
                        required_subs: drop_json["requiredSubs"].as_u64().unwrap_or(0) as u32,
                        required_days: 0,
                        random_of: None,
                        next_reward: None,
                        needs_earlier: false,
                        pool_rewards: Vec::new(),
                        obtains_container: false,
                        precondition_drops: precondition_ids(drop_json),
                        holds_container: false,
                        needs_link: false,
                    });
                }
            }

            let progress_percentage = if total_drops > 0 {
                (total_progress / total_drops as f32) * 100.0
            } else {
                0.0
            };

            let is_account_connected = campaign_json["self"]["isAccountConnected"]
                .as_bool()
                .unwrap_or(true);

            if image_url.is_empty() {
                image_url = crate::services::reward_drops::first_reward_image(&time_based_drops);
            }

            let campaign = DropCampaign {
                id: campaign_json["id"].as_str().unwrap_or("").to_string(),
                name: crate::services::badge_window::decode_html_entities(
                    campaign_json["name"].as_str().unwrap_or(""),
                ),
                game_id,
                game_name,
                description: crate::services::badge_window::decode_html_entities(
                    campaign_json["description"].as_str().unwrap_or(""),
                ),
                image_url,
                start_at,
                end_at,
                time_based_drops,
                is_account_connected,
                allowed_channels,
                is_acl_based,
                details_url: None,
                account_link: None,
                separate_progress: false,
                has_category,
                category_ids: Vec::new(),
                needs_link: false,
                link_prompt: None,
            };

            items.push(InventoryItem {
                campaign,
                status,
                progress_percentage,
                total_drops,
                claimed_drops,
                drops_in_progress,
            });
        }

        // The viewer's started drops from Twitch's second list, like the rest.
        // The campaign load just fetched it (and the watch loop keeps it fresh),
        // so reuse that rather than asking Twitch again.
        let second_list = match crate::services::reward_drops::cached_within(second_list_max_age_secs) {
            Some(c) => c,
            None => match crate::services::reward_drops::fetch(
                client,
                &token,
                device_id,
                session_id,
            )
            .await
            {
                Ok(c) => c,
                Err(e) => {
                    debug!("[fetch_inventory] Twitch's second drops list: {e}");
                    crate::services::reward_drops::cached()
                }
            },
        };
        let known: std::collections::HashSet<String> =
            items.iter().map(|i| i.campaign.id.clone()).collect();
        for item in crate::services::reward_drops::inventory_items_at(&second_list, now) {
            if !known.contains(&item.campaign.id) {
                match item.status {
                    CampaignStatus::Active => active_count += 1,
                    CampaignStatus::Upcoming => upcoming_count += 1,
                    CampaignStatus::Expired => expired_count += 1,
                }
                items.push(item);
            }
        }

        let total_campaigns = items.len() as i32;

        debug!(
            "Inventory summary: {} total, {} active, {} upcoming, {} expired",
            total_campaigns, active_count, upcoming_count, expired_count
        );

        // Parse completed drops from gameEventDrops array
        let mut completed_drops = Vec::new();
        for event in game_event_drops {
            if let (Some(id), Some(name), Some(image_url), Some(last_awarded)) = (
                event["id"].as_str(),
                event["name"].as_str(),
                event["imageURL"].as_str(),
                event["lastAwardedAt"].as_str(),
            ) {
                if let Ok(dt) = DateTime::parse_from_rfc3339(last_awarded) {
                    completed_drops.push(CompletedDrop {
                        id: id.to_string(),
                        name: crate::services::badge_window::decode_html_entities(name),
                        image_url: image_url.to_string(),
                        game_name: event["game"]["name"]
                            .as_str()
                            .map(crate::services::badge_window::decode_html_entities),
                        is_connected: event["isConnected"].as_bool().unwrap_or(false),
                        required_account_link: event["requiredAccountLink"]
                            .as_str()
                            .map(|s| s.to_string()),
                        last_awarded_at: dt.with_timezone(&Utc),
                        total_count: event["totalCount"].as_i64().unwrap_or(1) as i32,
                    });
                }
            }
        }

        // Sort completed drops by most recent first
        completed_drops.sort_by(|a, b| b.last_awarded_at.cmp(&a.last_awarded_at));

        debug!(
            "Found {} completed drops in user's permanent inventory",
            completed_drops.len()
        );

        let inventory_response = InventoryResponse {
            items,
            total_campaigns,
            active_campaigns: active_count,
            upcoming_campaigns: upcoming_count,
            expired_campaigns: expired_count,
            completed_drops,
        };
        store_inventory_cache(
            epoch,
            &account_key,
            Utc::now().timestamp_millis(),
            &inventory_response,
        );

        Ok((inventory_response, progress_overlay))
    }

    /// Get all active campaigns with smart caching (for UI display)
    /// Uses cached campaigns if available and not stale (5 minute TTL)
    /// Only fetches from API if cache is empty or expired
    pub async fn get_all_active_campaigns_cached(&self) -> Result<Vec<DropCampaign>> {
        self.get_all_active_campaigns_cached_with_ts().await.map(|(c, _)| c)
    }

    /// Same as `get_all_active_campaigns_cached`, also returning when the
    /// returned campaign snapshot was fetched from Twitch so callers can avoid
    /// demoting inventory campaigns that launched after that fetch (SN-725).
    pub async fn get_all_active_campaigns_cached_with_ts(&self) -> Result<(Vec<DropCampaign>, DateTime<Utc>)> {
        const CACHE_TTL_SECONDS: i64 = 300; // 5 minutes

        // Check if we have valid cached data
        {
            let cache = self.cached_campaigns.read().await;
            if let Some((campaigns, cached_at)) = cache.as_ref() {
                let age = Utc::now().signed_duration_since(*cached_at);
                if age.num_seconds() < CACHE_TTL_SECONDS {
                    debug!("Using cached campaigns ({} seconds old)", age.num_seconds());
                    return Ok((filter_still_active(campaigns.clone(), Utc::now()), *cached_at));
                } else {
                    debug!("Campaign cache expired ({} seconds old)", age.num_seconds());
                }
            }
        }

        // Cache miss or expired - fetch from API
        debug!("Fetching fresh campaigns from API");
        let fetched_at = Utc::now();
        let campaigns = self.fetch_all_active_campaigns_from_api().await?;

        // IMPORTANT:
        // Keep the internal drop_progress map in sync with what the UI receives.
        // The UI calls `get_drop_progress` separately from `get_active_drop_campaigns`,
        // so if we don't update the progress map here, the frontend will see 0 minutes
        // watched for every campaign until a automation websocket event happens.
        self.update_campaigns_and_progress(&campaigns).await;

        Ok((campaigns, fetched_at))
    }

    /// Internal method to fetch campaigns from API (no caching)
    /// This should only be called by get_all_active_campaigns_cached or during automation operations
    pub(crate) async fn fetch_all_active_campaigns_from_api(&self) -> Result<Vec<DropCampaign>> {
        Self::fetch_active_campaigns(&self.client, &self.device_id, &self.session_id).await
    }

    /// Twitch's second drops list on its own, reused when this fresh. Never the
    /// standard list: re-reading that resets the live progress map the title bar
    /// shows, which a badge surface has no business doing.
    pub(crate) async fn reward_campaigns(&self, max_age_secs: u64) -> Result<Vec<DropCampaign>> {
        if let Some(campaigns) = crate::services::reward_drops::cached_within(max_age_secs) {
            return Ok(campaigns);
        }
        let token = DropsAuthService::get_token().await?;
        crate::services::reward_drops::fetch(&self.client, &token, &self.device_id, &self.session_id).await
    }

    /// One GQL request with the Drops credential, answered as JSON.
    pub(crate) async fn post_gql(&self, body: serde_json::Value) -> Result<serde_json::Value> {
        let token = DropsAuthService::get_token().await?;
        Ok(self
            .client
            .post("https://gql.twitch.tv/gql")
            .headers(self.create_gql_headers(&token))
            .json(&body)
            .timeout(std::time::Duration::from_secs(15))
            .send()
            .await?
            .json()
            .await?)
    }

    /// The cached active campaigns at any age, without fetching and without
    /// touching the live progress map. After a claim the Drops page rebuilds
    /// from these: a re-fetch would reset the progress map and make the title
    /// bar's collection progress snap backwards.
    pub async fn cached_campaigns_snapshot(&self) -> Option<Vec<DropCampaign>> {
        self.cached_campaigns
            .read()
            .await
            .as_ref()
            .map(|(campaigns, _)| filter_still_active(campaigns.clone(), Utc::now()))
    }

    /// Overwrite the active-campaign cache without touching the live progress map. Used by the
    /// connection-status refresh, which must not disturb in-flight automation progress the way a
    /// full `update_campaigns_and_progress` would.
    pub async fn prime_campaign_cache(&self, campaigns: &[DropCampaign]) {
        store_campaigns(&self.cached_campaigns, campaigns).await;
    }

    /// What `services::watch_drops` reads with, captured once: the shared
    /// client and GQL ids, the campaign cache and the ungranted marks. It never
    /// locks this service, so a claim never waits behind its read.
    pub(crate) fn read_handles(&self) -> crate::services::watch_drops::Handles {
        crate::services::watch_drops::Handles {
            client: self.client.clone(),
            device_id: self.device_id.clone(),
            session_id: self.session_id.clone(),
            cached_campaigns: self.cached_campaigns.clone(),
            ungranted: UngrantedHandle(self.drop_notices.clone()),
        }
    }

    /// Fetches all active drop campaigns with per-account progress (each drop's
    /// `self.currentMinutesWatched` / `isClaimed`). Takes only owned values so
    /// the watched-channel monitor task can refresh progress without `&self`.
    /// Drop progress on Twitch is account-wide, so this reads back exactly what
    /// the watch heartbeat earned on the on-screen channel.
    pub(crate) async fn fetch_active_campaigns(
        client: &Client,
        device_id: &str,
        session_id: &str,
    ) -> Result<Vec<DropCampaign>> {
        debug!("[fetch_all_active_campaigns_from_api] Starting (no filters)...");

        let epoch = DropsAuthService::token_epoch();
        let token = match DropsAuthService::get_token().await {
            Ok(t) => {
                t
            }
            Err(e) => {
                debug!("[get_all_active_campaigns] Failed to get token: {}", e);
                return Err(e);
            }
        };

        // Twitch's second drops list, fetched alongside the standard one rather
        // than after it, so it adds no wait of its own. Joined at the end.
        let second_list = {
            let (client, token) = (client.clone(), token.clone());
            let (device_id, session_id) = (device_id.to_string(), session_id.to_string());
            tokio::spawn(async move {
                crate::services::reward_drops::fetch(&client, &token, &device_id, &session_id).await
            })
        };

        debug!("Fetching drops campaigns using Android app client ID...");

        // Use a full GraphQL query that includes timeBasedDrops with requiredMinutesWatched
        // The ViewerDropsDashboard persisted query doesn't include these fields
        let query = r#"
        query DropCampaigns {
            currentUser {
                id
                dropCampaigns {
                    id
                    name
                    owner { id name }
                    game {
                        id
                        displayName
                        boxArtURL
                    }
                    status
                    startAt
                    endAt
                    description
                    detailsURL
                    accountLinkURL
                    self {
                        isAccountConnected
                    }
                    allow {
                        isEnabled
                        channels {
                            id
                            name
                        }
                    }
                    timeBasedDrops {
                        id
                        name
                        requiredMinutesWatched
                        requiredSubs
                        preconditionDrops {
                            id
                        }
                        benefitEdges {
                            benefit {
                                id
                                name
                                imageAssetURL
                                distributionType
                            }
                        }
                        self {
                            currentMinutesWatched
                            isClaimed
                            dropInstanceID
                        }
                    }
                }
            }
        }
        "#;

        let response = client
            .post("https://gql.twitch.tv/gql")
            .headers(Self::gql_headers(&token, device_id, session_id))
            .json(&serde_json::json!({
                "query": query,
                "variables": {}
            }))
            .send()
            .await?;

        debug!("Response status: {}", response.status());

        // Get the raw response text first
        let response_text = response.text().await?;

        // Try to parse it as JSON
        let response_json: serde_json::Value = match serde_json::from_str(&response_text) {
            Ok(json) => json,
            Err(e) => {
                debug!("Failed to parse JSON: {}", e);
                return Err(anyhow::anyhow!("Failed to parse response as JSON: {}", e));
            }
        };

        // Check for authorization errors
        if let Some(error_msg) = response_json.get("error").and_then(|e| e.as_str()) {
            if error_msg == "Unauthorized" {
                return Err(anyhow::anyhow!(
                    "Drops API requires authentication with Twitch web client."
                ));
            }
        }

        if let Some(errors) = response_json.get("errors") {
            debug!("GraphQL errors found: {:?}", errors);
            return Err(anyhow::anyhow!("GraphQL errors: {:?}", errors));
        }

        // Check if data and currentUser exist
        if response_json["data"].is_null() {
            debug!("Response data is null");
            return Err(anyhow::anyhow!(
                "Unable to fetch drops data. This is likely due to client ID mismatch."
            ));
        }

        if response_json["data"]["currentUser"].is_null() {
            debug!("currentUser is null - token/client ID mismatch");
            return Err(anyhow::anyhow!(
                "Authentication mismatch: Token was issued for app client ID but drops API requires web client ID"
            ));
        }

        if let Some(user_id) = response_json["data"]["currentUser"]["id"].as_str() {
            note_drops_user(epoch, user_id);
        }

        let mut result = Vec::new();

        // Parse campaigns from DropCampaignDetails response
        // This query returns ALL campaigns with full details including timeBasedDrops
        let campaigns_array = response_json["data"]["currentUser"]["dropCampaigns"]
            .as_array()
            .unwrap_or(&Vec::new())
            .to_vec();

        debug!(
            "Raw campaigns response: {} campaigns found",
            campaigns_array.len()
        );

        if !campaigns_array.is_empty() {
            for campaign_json in &campaigns_array {
                // Skip any campaign Twitch no longer marks ACTIVE or UPCOMING.
                let status = campaign_json["status"].as_str().unwrap_or("").trim();
                if !status.is_empty()
                    && !status.eq_ignore_ascii_case("ACTIVE")
                    && !status.eq_ignore_ascii_case("UPCOMING")
                {
                    continue;
                }

                // A campaign that runs across categories has no game; it is
                // still a drop, grouped for display under its owner or name.
                let Some(crate::services::reward_drops::DisplayGroup {
                    game_id,
                    game_name,
                    mut image_url,
                    has_category,
                }) = crate::services::reward_drops::display_group(campaign_json)
                else {
                    continue;
                };

                // Parse allowed channels (ACL)
                // If allow.channels exists and is not empty, this is an ACL-restricted campaign
                // The isEnabled field may or may not be present - we check channels directly
                let mut allowed_channels = Vec::new();
                let mut is_acl_based = false;

                if let Some(allow) = campaign_json["allow"].as_object() {
                    // Check if channels array exists and is not empty
                    if let Some(channels) = allow.get("channels").and_then(|v| v.as_array()) {
                        if !channels.is_empty() {
                            // If isEnabled exists and is explicitly false, skip ACL
                            // Otherwise (isEnabled is true or not present), use the channels
                            let is_enabled = allow
                                .get("isEnabled")
                                .and_then(|v| v.as_bool())
                                .unwrap_or(true); // Default to true if not present

                            if is_enabled {
                                is_acl_based = true;
                                for channel in channels {
                                    if let (Some(id), Some(name)) =
                                        (channel["id"].as_str(), channel["name"].as_str())
                                    {
                                        allowed_channels.push(AllowedChannel {
                                            id: id.to_string(),
                                            name: name.to_string(),
                                        });
                                    }
                                }
                                debug!(
                                    "[Drops/ACL] details campaign '{}' game '{}': is_acl_based={}, raw_channels={}, parsed_channels={}, allow.isEnabled={:?}",
                                    campaign_json["name"].as_str().unwrap_or("unknown"),
                                    campaign_json["game"]["name"].as_str().unwrap_or("?"),
                                    is_acl_based,
                                    channels.len(),
                                    allowed_channels.len(),
                                    allow.get("isEnabled"),
                                );

                                // ACL campaign that parsed to zero channels is
                                // unfarmable (no candidates) even with live streams;
                                // dump the first raw entry to expose the field shape.
                                if allowed_channels.is_empty() {
                                    warn!(
                                        "[Drops/ACL] campaign '{}' is ACL-restricted but parsed 0 of {} channels — unfarmable. First raw entry: {}",
                                        campaign_json["name"].as_str().unwrap_or("unknown"),
                                        channels.len(),
                                        channels.first().map(|c| c.to_string()).unwrap_or_else(|| "none".into()),
                                    );
                                }
                            }
                        }
                    }
                }

                // Parse time-based drops - manually parse to handle camelCase field names
                let mut time_based_drops: Vec<TimeBasedDrop> = Vec::new();
                if let Some(drops) = campaign_json["timeBasedDrops"].as_array() {
                    for drop_json in drops {
                        let drop_id = drop_json["id"].as_str().unwrap_or("").to_string();
                        let drop_name = crate::services::badge_window::decode_html_entities(
                            drop_json["name"].as_str().unwrap_or(""),
                        );
                        let required_minutes =
                            drop_json["requiredMinutesWatched"].as_i64().unwrap_or(0) as i32;

                        // Parse benefit edges manually (nested structure)
                        let mut benefit_edges = Vec::new();
                        if let Some(edges) = drop_json["benefitEdges"].as_array() {
                            for edge in edges {
                                if let Some(benefit) = edge.get("benefit") {
                                    benefit_edges.push(DropBenefit {
                                        id: benefit["id"].as_str().unwrap_or("").to_string(),
                                        name: crate::services::badge_window::decode_html_entities(
                                            benefit["name"].as_str().unwrap_or(""),
                                        ),
                                        image_url: benefit["imageAssetURL"]
                                            .as_str()
                                            .unwrap_or("")
                                            .to_string(),
                                        distribution_type: benefit["distributionType"]
                                            .as_str()
                                            .map(|s| s.to_string()),
                                    });
                                }
                            }
                        }

                        // Parse progress from "self" field if present
                        let progress = if let Some(self_data) = drop_json.get("self") {
                            if !self_data.is_null() {
                                let drop_instance_id =
                                    self_data["dropInstanceID"].as_str().map(|s| s.to_string());
                                Some(DropProgress {
                                    campaign_id: campaign_json["id"]
                                        .as_str()
                                        .unwrap_or("")
                                        .to_string(),
                                    drop_id: drop_id.clone(),
                                    current_minutes_watched: self_data["currentMinutesWatched"]
                                        .as_i64()
                                        .unwrap_or(0)
                                        as i32,
                                    required_minutes_watched: required_minutes,
                                    is_claimed: self_data["isClaimed"].as_bool().unwrap_or(false),
                                    last_updated: Utc::now(),
                                    drop_instance_id,
                                    twitch_progress: None,
                                })
                            } else {
                                None
                            }
                        } else {
                            None
                        };

                        // Determine if drop is mineable (has watch time requirement)
                        // Drops with 0 required minutes are event-based/badge drops that cannot be auto-collected
                        let is_collectible = required_minutes > 0;

                        debug!("[fetch_all_active_campaigns] Drop '{}': required_minutes={}, is_collectible={}", 
                            drop_name, required_minutes, is_collectible);

                        time_based_drops.push(TimeBasedDrop {
                            id: drop_id,
                            name: drop_name,
                            required_minutes_watched: required_minutes,
                            benefit_edges,
                            progress,
                            is_collectible,
                            required_subs: drop_json["requiredSubs"].as_u64().unwrap_or(0) as u32,
                            required_days: 0,
                            random_of: None,
                            next_reward: None,
                            needs_earlier: false,
                            pool_rewards: Vec::new(),
                            obtains_container: false,
                            precondition_drops: precondition_ids(drop_json),
                            holds_container: false,
                            needs_link: false,
                        });
                    }
                }

                // Parse dates
                let now = Utc::now();
                let start_at = campaign_json["startAt"]
                    .as_str()
                    .and_then(|s| DateTime::parse_from_rfc3339(s).ok())
                    .map(|dt| dt.with_timezone(&Utc))
                    .unwrap_or(now);

                let end_at = parse_campaign_end_at(
                    campaign_json["endAt"].as_str(),
                    (!status.is_empty()).then_some(status),
                    now,
                );

                // Its connect link is kept even for an expired campaign: the
                // Inventory can still hold a reward from it waiting on a link.
                if let (Some(id), Some(link)) = (
                    campaign_json["id"].as_str(),
                    campaign_json["accountLinkURL"].as_str().filter(|s| !s.is_empty()),
                ) {
                    remember_account_link(id, link);
                }

                // Check if campaign is active (not upcoming or expired)
                if start_at > now || end_at < now {
                    continue;
                }

                // Look for detailsURL or any URL field that might be the "about this drop" link
                let details_url = campaign_json["detailsURL"]
                    .as_str()
                    .or_else(|| campaign_json["aboutDropsURL"].as_str())
                    .or_else(|| campaign_json["aboutURL"].as_str())
                    .or_else(|| campaign_json["url"].as_str())
                    .map(|s| s.to_string());

                // Publisher "connect account" URL: present when this campaign requires
                // linking your Twitch account to the game before drops will credit.
                let account_link = campaign_json["accountLinkURL"]
                    .as_str()
                    .filter(|s| !s.is_empty())
                    .map(|s| s.to_string());

                if image_url.is_empty() {
                    image_url =
                        crate::services::reward_drops::first_reward_image(&time_based_drops);
                }

                let mut listed = DropCampaign {
                    id: campaign_json["id"].as_str().unwrap_or("").to_string(),
                    name: crate::services::badge_window::decode_html_entities(
                        campaign_json["name"].as_str().unwrap_or(""),
                    ),
                    game_id,
                    game_name,
                    description: crate::services::badge_window::decode_html_entities(
                        campaign_json["description"].as_str().unwrap_or(""),
                    ),
                    image_url,
                    start_at,
                    end_at,
                    time_based_drops,
                    is_account_connected: campaign_json["self"]["isAccountConnected"]
                        .as_bool()
                        .unwrap_or(true),
                    allowed_channels,
                    is_acl_based,
                    details_url,
                    account_link,
                    separate_progress: false,
                    has_category,
                    category_ids: Vec::new(),
                    needs_link: false,
                    link_prompt: None,
                };
                stamp_link_needs(&mut listed);
                result.push(listed);
            }
        }

        // Twitch lists its container and daily-watch drops apart from the
        // standard list; they are drops all the same. A failure there must never
        // cost the standard list.
        match second_list.await {
            Ok(Ok(more)) => {
                let known: std::collections::HashSet<String> =
                    result.iter().map(|c| c.id.clone()).collect();
                result.extend(more.into_iter().filter(|c| !known.contains(&c.id)));
            }
            Ok(Err(e)) => debug!("[Drops] Twitch's second drops list: {e}"),
            Err(e) => debug!("[Drops] Twitch's second drops list task: {e}"),
        }

        debug!("Returning {} total campaigns (unfiltered)", result.len());
        Ok(result)
    }

    /// Of the given channels, the ones where Twitch itself is offering this
    /// campaign right now.
    ///
    /// `channel.viewerDropCampaigns` is Twitch's own answer to "can this drop be
    /// earned here, right now", so it settles a question the app cannot answer
    /// from campaign fields alone. Being on a campaign's allow-list is usually
    /// not enough - an allow-listed streamer live in some other category earns
    /// nothing (measured across Apex/ALGS, Albion and EVE rosters: every
    /// out-of-category channel is refused, every in-category one offered). But
    /// creator campaigns break that rule: `Ironmouse Subathon 2026` is filed
    /// under Special Events and Twitch offers it on her channel whatever she is
    /// playing. Guessing either way is wrong for the other case, so ask.
    ///
    /// Asked signed out, because the signed-in answer is per viewer: once the
    /// viewer has earned a campaign, Twitch reports it offered nowhere, and the
    /// question here is about the channel. Whether the viewer still needs the
    /// drop is the caller's to decide. Signed out keeps the category rule
    /// (participants live in another game are offered nothing).
    ///
    /// One aliased document covers a whole chunk of channels, so a roster costs
    /// a request per `ELIGIBILITY_BATCH` live channels rather than one per
    /// channel; up to `ELIGIBILITY_PARALLEL` chunks are asked at once.
    pub async fn campaign_eligible_channels(
        &self,
        campaign_id: &str,
        channel_ids: &[String],
    ) -> Result<Vec<String>> {
        // Channel ids are numeric and go into the query text, so anything else
        // is dropped rather than escaped.
        let ids: Vec<&String> = channel_ids
            .iter()
            .filter(|id| !id.is_empty() && id.chars().all(|c| c.is_ascii_digit()))
            .collect();
        if ids.is_empty() {
            return Ok(Vec::new());
        }

        use futures::stream::{self, StreamExt, TryStreamExt};

        let mut eligible = Vec::new();

        // Owned chunks: a borrowed one makes the future not `Send` for the
        // spawned tasks that await it.
        let chunks: Vec<Vec<String>> = ids
            .chunks(ELIGIBILITY_BATCH)
            .map(|c| c.iter().map(|id| (*id).clone()).collect())
            .collect();
        let bodies: Vec<serde_json::Value> = stream::iter(chunks.clone())
            .map(|chunk| async move {
                let response = self
                    .client
                    .post("https://gql.twitch.tv/gql")
                    .header(
                        "Client-ID",
                        crate::services::auth_proxy::TWITCH_WEB_CLIENT_ID,
                    )
                    .json(&serde_json::json!({ "query": eligibility_query(&chunk) }))
                    .send()
                    .await?;

                let body: serde_json::Value = response.json().await?;
                if let Some(errors) = body.get("errors") {
                    return Err(anyhow::anyhow!("GraphQL errors: {:?}", errors));
                }
                Ok::<_, anyhow::Error>(body)
            })
            .buffered(ELIGIBILITY_PARALLEL)
            .try_collect()
            .await?;

        for (chunk, body) in chunks.iter().zip(&bodies) {
            for (i, id) in chunk.iter().enumerate() {
                let campaigns = &body["data"][format!("c{i}")]["viewerDropCampaigns"];
                let offered = campaigns
                    .as_array()
                    .map(|list| list.iter().any(|c| c["id"].as_str() == Some(campaign_id)))
                    .unwrap_or(false);
                if offered {
                    eligible.push(id.clone());
                }
            }
        }

        debug!(
            "[Drops/Eligibility] campaign {}: {} of {} channels are offering it",
            campaign_id,
            eligible.len(),
            ids.len()
        );
        Ok(eligible)
    }

    /// Builds the drop-progress map from campaign data. Account-wide progress
    /// lives in each drop's `self` field. Shared by the UI sync path and the
    /// watched-channel monitor refresh so the two never drift.
    fn progress_from_campaigns(campaigns: &[DropCampaign]) -> HashMap<String, DropProgress> {
        let mut map = HashMap::new();
        for campaign in campaigns {
            for drop in &campaign.time_based_drops {
                if let Some(mut progress) = drop.progress.clone() {
                    progress.campaign_id = campaign.id.clone();
                    progress.drop_id = drop.id.clone();
                    map.insert(drop.id.clone(), progress);
                }
            }
        }
        map
    }

    /// Updates the service's internal state with fresh campaign data and calculates progress.
    pub async fn update_campaigns_and_progress(&self, campaigns: &[DropCampaign]) {
        {
            let mut progress_map = self.drop_progress.write().await;
            *progress_map = Self::progress_from_campaigns(campaigns);
        }

        // Update cached campaign count
        let mut cached_count = self.cached_active_campaigns_count.write().await;
        *cached_count = campaigns.len() as i32;

        // Update campaigns cache when automation fetches them
        store_campaigns(&self.cached_campaigns, campaigns).await;
    }

    /// Get active campaigns with settings filters applied (for automation)
    pub async fn get_active_campaigns(&self) -> Result<Vec<DropCampaign>> {
        // First get all campaigns from the API
        let all_campaigns = self.fetch_all_active_campaigns_from_api().await?;

        // Update internal progress map (this is a simplified version of the original logic)
        self.update_campaigns_and_progress(&all_campaigns).await;

        // Apply settings filters
        let settings = self.settings.read().await;
        let mut filtered_result = Vec::new();

        debug!("Applying filters to {} campaigns", all_campaigns.len());

        for campaign in all_campaigns {
            // Skip excluded games (case-insensitive)
            if settings
                .excluded_games
                .iter()
                .any(|g| g.eq_ignore_ascii_case(&campaign.game_name))
            {
                debug!("  Filtered out: {} (excluded)", campaign.game_name);
                continue;
            }

            // Apply priority mode filter (case-insensitive)
            if settings.priority_mode == PriorityMode::PriorityOnly
                && !settings.priority_games.is_empty()
                && !settings
                    .priority_games
                    .iter()
                    .any(|g| g.eq_ignore_ascii_case(&campaign.game_name))
            {
                debug!(
                    "  Filtered out: {} (not in priority list)",
                    campaign.game_name
                );
                continue;
            }

            debug!("  Included: {} ({})", campaign.name, campaign.game_name);
            filtered_result.push(campaign);
        }

        debug!("Returning {} filtered campaigns", filtered_result.len());
        Ok(filtered_result)
    }

    pub async fn claim_drop(
        &self,
        drop_id: &str,
        provided_drop_instance_id: Option<&str>,
    ) -> Result<ClaimOutcome> {
        let token = DropsAuthService::get_token().await?;

        // First check if a drop_instance_id was provided directly from the frontend
        // This is the most reliable method - the frontend extracts it from inventory data
        let drop_instance_id = if let Some(provided_id) = provided_drop_instance_id {
            debug!(
                "Using provided dropInstanceID from frontend: {}",
                provided_id
            );
            provided_id.to_string()
        } else {
            // Second, check if we have a stored drop_instance_id from the API response
            let (stored_instance_id, campaign_id) = {
                let progress_map = self.drop_progress.read().await;
                if let Some(progress) = progress_map.get(drop_id) {
                    (
                        progress.drop_instance_id.clone(),
                        progress.campaign_id.clone(),
                    )
                } else {
                    (None, String::new())
                }
            };

            if let Some(instance_id) = stored_instance_id {
                // Use the stored dropInstanceID from the API
                debug!("Using stored dropInstanceID from API: {}", instance_id);
                instance_id
            } else {
                // Fallback: Generate dropInstanceID in format: user_id#campaign_id#drop_id
                // This is how the Twitch web client constructs the claim ID when not available
                let user_id = self.get_user_id_from_token(&token).await?;

                if campaign_id.is_empty() {
                    // Last resort: just use drop_id
                    debug!("No campaign_id available, using drop_id as fallback");
                    drop_id.to_string()
                } else {
                    let generated_id = format!("{}#{}#{}", user_id, campaign_id, drop_id);
                    debug!("Generated dropInstanceID: {}", generated_id);
                    generated_id
                }
            }
        };

        debug!(
            "Claiming drop: {} with dropInstanceID: {}",
            drop_id, drop_instance_id
        );

        // Use persisted query format like the Twitch web client does
        let response = self
            .client
            .post("https://gql.twitch.tv/gql")
            .headers(self.create_gql_headers(&token))
            .json(&serde_json::json!({
                "operationName": "DropsPage_ClaimDropRewards",
                "variables": {
                    "input": {
                        "dropInstanceID": drop_instance_id
                    }
                },
                "extensions": {
                    "persistedQuery": {
                        "version": 1,
                        "sha256Hash": "a455deea71bdc9015b78eb49f4acfbce8baa7ccbedd28e549bb025bd0f751930"
                    }
                }
            }))
            .send()
            .await?;

        let status = response.status();
        let response_text = response.text().await?;

        debug!("Claim response status: {}", status);
        debug!("Claim response: {}", response_text);

        if !status.is_success() {
            return Err(anyhow::anyhow!("Failed to claim drop: {}", response_text));
        }

        // Parse response to check for errors
        let response_json: serde_json::Value = serde_json::from_str(&response_text)?;

        if let Some(errors) = response_json.get("errors") {
            debug!("GraphQL errors: {:?}", errors);
            return Err(anyhow::anyhow!("GraphQL errors: {:?}", errors));
        }

        // Only a status Twitch uses for a settled claim counts. A 200 with a
        // null payload (an instance that did not resolve) or an unknown status
        // used to fall through to "claimed", so the button reported a claim
        // that never happened.
        let result_status = response_json
            .pointer("/data/claimDropRewards/status")
            .and_then(|s| s.as_str());
        debug!("Claim result status: {:?}", result_status);
        let Some(outcome) = claim_outcome_from_status(result_status) else {
            return Err(anyhow::anyhow!(
                "Twitch did not claim this drop ({})",
                result_status.unwrap_or("no result")
            ));
        };

        // Update progress to mark as claimed
        let mut progress_map = self.drop_progress.write().await;
        if let Some(progress) = progress_map.get_mut(drop_id) {
            progress.is_claimed = true;
            progress.last_updated = Utc::now();
        }

        Ok(outcome)
    }

    /// Get user ID from token by validating it with Twitch
    async fn get_user_id_from_token(&self, token: &str) -> Result<String> {
        let response = self
            .client
            .get("https://id.twitch.tv/oauth2/validate")
            .header(AUTHORIZATION, format!("OAuth {}", token))
            .send()
            .await?;

        if !response.status().is_success() {
            return Err(anyhow::anyhow!("Failed to validate token"));
        }

        let validation: serde_json::Value = response.json().await?;
        let user_id = validation["user_id"]
            .as_str()
            .ok_or_else(|| anyhow::anyhow!("No user_id in token validation response"))?;

        Ok(user_id.to_string())
    }

    pub async fn check_channel_points(
        &self,
        channel_id: &str,
        channel_name: &str,
    ) -> Result<Option<ChannelPointsClaim>> {
        let token = DropsAuthService::get_token().await?;

        // Use persisted query like the Twitch web client
        let response = self
            .client
            .post("https://gql.twitch.tv/gql")
            .headers(self.create_gql_headers(&token))
            .json(&serde_json::json!({
                "operationName": "ChannelPointsContext",
                "variables": {
                    "channelLogin": channel_name.to_lowercase()
                },
                "extensions": {
                    "persistedQuery": {
                        "version": 1,
                        "sha256Hash": "9988086babc615a918a1e9a722ff41d98847acac822645209ac7379eecb27152"
                    }
                }
            }))
            .send()
            .await?;

        let response_json: serde_json::Value = response.json().await?;

        // Check for errors
        if let Some(errors) = response_json.get("errors") {
            return Err(anyhow::anyhow!("GraphQL errors: {:?}", errors));
        }

        // Parse the response - structure is: data.channel.self.communityPoints
        if let Some(data) = response_json.get("data") {
            if let Some(channel) = data.get("channel") {
                let channel_id_from_response = channel
                    .get("id")
                    .and_then(|v| v.as_str())
                    .unwrap_or(channel_id);

                if let Some(self_data) = channel.get("self") {
                    if let Some(community_points) = self_data.get("communityPoints") {
                        let balance_val = community_points
                            .get("balance")
                            .and_then(|v| v.as_i64())
                            .unwrap_or(0) as i32;

                        // Update balance
                        let balance = ChannelPointsBalance {
                            channel_id: channel_id_from_response.to_string(),
                            channel_name: channel_name.to_string(),
                            balance: balance_val,
                            last_updated: Utc::now(),
                            points_name: None, // Not fetched via persisted query
                            points_icon_url: None,
                        };

                        let mut balances = self.channel_points_balances.write().await;
                        balances.insert(channel_id_from_response.to_string(), balance);

                        // Check if there's a claim available
                        if let Some(available_claim) = community_points.get("availableClaim") {
                            if !available_claim.is_null() {
                                let claim_id = available_claim
                                    .get("id")
                                    .and_then(|v| v.as_str())
                                    .unwrap_or("")
                                    .to_string();
                                let points_earned = available_claim
                                    .get("pointsEarnedTotal")
                                    .or_else(|| available_claim.get("pointsEarnedBaseline"))
                                    .and_then(|v| v.as_i64())
                                    .unwrap_or(50)
                                    as i32;

                                return Ok(Some(ChannelPointsClaim {
                                    id: claim_id,
                                    channel_id: channel_id_from_response.to_string(),
                                    channel_name: channel_name.to_string(),
                                    points_earned,
                                    claimed_at: Utc::now(),
                                    claim_type: ChannelPointsClaimType::Watch,
                                }));
                            }
                        }
                    }
                }
            }
        }

        Ok(None)
    }

    pub async fn claim_channel_points(
        &self,
        channel_id: &str,
        _channel_name: &str,
        claim_id: &str,
    ) -> Result<BonusClaimResult> {
        let token = DropsAuthService::get_token().await?;

        // Field selection mirrors the official web client's ClaimCommunityPoints
        // (verified capture): `claim.pointsEarnedTotal` is the exact credited
        // amount (multipliers included), `currentPoints` is the new balance.
        let mutation = r#"
        mutation ClaimCommunityPoints($input: ClaimCommunityPointsInput!) {
            claimCommunityPoints(input: $input) {
                claim {
                    pointsEarnedTotal
                    pointsEarnedBaseline
                }
                currentPoints
                error {
                    code
                }
            }
        }
        "#;

        let response = self
            .client
            .post("https://gql.twitch.tv/gql")
            .headers(self.create_gql_headers(&token))
            .json(&serde_json::json!({
                "query": mutation,
                "variables": {
                    "input": {
                        "channelID": channel_id,
                        "claimID": claim_id
                    }
                }
            }))
            .send()
            .await?;

        let status = response.status();
        if !status.is_success() {
            let error_text = response.text().await?;
            return Err(anyhow::anyhow!(
                "Failed to claim channel points: {}",
                error_text
            ));
        }

        let result: serde_json::Value = response.json().await?;
        let payload = &result["data"]["claimCommunityPoints"];
        let new_balance = payload["currentPoints"].as_i64().unwrap_or(0) as i32;
        // Bonus chests are 50 at baseline; fall back to that if the response
        // omits the earned fields for any reason.
        let points_earned = payload["claim"]["pointsEarnedTotal"]
            .as_i64()
            .or_else(|| payload["claim"]["pointsEarnedBaseline"].as_i64())
            .unwrap_or(50) as i32;

        Ok(BonusClaimResult {
            new_balance,
            points_earned,
        })
    }

    pub async fn get_drop_progress(&self) -> Vec<DropProgress> {
        self.drop_progress.read().await.values().cloned().collect()
    }

    pub async fn get_claimed_drops(&self) -> Vec<ClaimedDrop> {
        self.claimed_drops.read().await.clone()
    }

    pub async fn get_channel_points_history(&self) -> Vec<ChannelPointsClaim> {
        self.channel_points_history.read().await.clone()
    }

    pub async fn get_statistics(&self) -> DropsStatistics {
        let claimed_drops = self.claimed_drops.read().await;
        let channel_points_history = self.channel_points_history.read().await;
        let drop_progress = self.drop_progress.read().await;

        // Lifetime cumulative of points the app has auto-claimed, persisted across sessions,
        // rather than only this session's history. Clamp into the i32 wire type.
        let total_channel_points_earned: i32 =
            (*self.lifetime_points_collected.read().await).clamp(0, i32::MAX as i64) as i32;

        let drops_in_progress = drop_progress
            .values()
            .filter(|p| !p.is_claimed && p.current_minutes_watched > 0)
            .count() as i32;

        // Use cached campaign count instead of fetching
        let active_campaigns = *self.cached_active_campaigns_count.read().await;

        DropsStatistics {
            total_drops_claimed: claimed_drops.len() as i32,
            total_channel_points_earned,
            active_campaigns,
            drops_in_progress,
            recent_claims: claimed_drops.iter().rev().take(10).cloned().collect(),
            channel_points_history: channel_points_history
                .iter()
                .rev()
                .take(20)
                .cloned()
                .collect(),
        }
    }

    pub async fn add_claimed_drop(&self, claimed_drop: ClaimedDrop) {
        let mut claimed_drops = self.claimed_drops.write().await;
        claimed_drops.push(claimed_drop);
    }

    pub async fn add_channel_points_claim(&self, claim: ChannelPointsClaim) {
        let claimed_points = claim.points_earned.max(0) as i64;
        {
            let mut history = self.channel_points_history.write().await;
            push_points_claim(&mut history, claim);
        }
        if claimed_points > 0 {
            let total = {
                let mut lifetime = self.lifetime_points_collected.write().await;
                *lifetime += claimed_points;
                *lifetime
            };
            save_lifetime_points_collected(total);
        }
    }

    pub async fn get_channel_points_balance(
        &self,
        channel_id: &str,
    ) -> Option<ChannelPointsBalance> {
        let balances = self.channel_points_balances.read().await;
        balances.get(channel_id).cloned()
    }

    pub async fn get_all_channel_points_balances(&self) -> Vec<ChannelPointsBalance> {
        let balances = self.channel_points_balances.read().await;
        balances.values().cloned().collect()
    }

    /// Upsert a channel's current balance. Fed by the realtime points-earned
    /// socket, which reports the new balance with every earn — the only thing
    /// that keeps this store current now that the automation loop is gone. Powers
    /// the channel-points leaderboard and the points accolades.
    pub async fn update_channel_points_balance(
        &self,
        channel_id: &str,
        channel_name: &str,
        balance: i32,
    ) {
        let mut balances = self.channel_points_balances.write().await;
        balances
            .entry(channel_id.to_string())
            .and_modify(|b| {
                b.balance = balance;
                b.last_updated = Utc::now();
                // Keep the friendliest name we've seen; the socket may report
                // an earn before any name has resolved.
                if !channel_name.is_empty() {
                    b.channel_name = channel_name.to_string();
                }
            })
            .or_insert_with(|| ChannelPointsBalance {
                channel_id: channel_id.to_string(),
                channel_name: channel_name.to_string(),
                balance,
                last_updated: Utc::now(),
                points_name: None,
                points_icon_url: None,
            });
    }

    pub async fn start_monitoring(
        &self,
        channel_id: String,
        channel_name: String,
        app_handle: AppHandle,
    ) {
        // Set current channel
        {
            let mut current = self.current_channel.write().await;
            *current = Some((channel_id.clone(), channel_name.clone()));
        }

        // Check if already monitoring
        {
            let mut monitoring = self.monitoring_active.write().await;
            if *monitoring {
                return; // Already monitoring
            }
            *monitoring = true;
        }

        // Clone Arc references for the background task
        let settings = self.settings.clone();
        let drop_progress = self.drop_progress.clone();
        let claimed_drops = self.claimed_drops.clone();
        let monitoring_active = self.monitoring_active.clone();
        let current_channel = self.current_channel.clone();
        let attempted_claims = self.attempted_claims.clone();
        let drop_notices = self.drop_notices.clone();
        let cached_campaigns = self.cached_campaigns.clone();
        let client = self.client.clone();
        let device_id = self.device_id.clone();
        let session_id = self.session_id.clone();

        // Spawn background monitoring task
        tokio::spawn(async move {
            debug!(
                "Started drops and channel points monitoring for {}",
                channel_name
            );

            // Watched-channel drop progress is account-wide: the heartbeat earns
            // it server-side, and this poll reads it back so the Drops center and
            // the finished-drop auto-claim below work with no background plugin.
            // Refreshed on its own cadence rather than every check tick.
            const PROGRESS_REFRESH_SECS: i64 = 120;
            let mut last_progress_refresh: Option<DateTime<Utc>> = None;
            // Claim-failure backoff: drop_id -> (attempts, last attempt). A
            // transient claim failure retries a few times instead of silently
            // giving up for the whole session.
            const CLAIM_MAX_ATTEMPTS: u32 = 3;
            const CLAIM_RETRY_SECS: i64 = 600;
            let mut failed_claims: HashMap<String, (u32, DateTime<Utc>)> = HashMap::new();
            // Claims Twitch answered ELIGIBLE_FOR_ALL for, waiting for a
            // refreshed inventory to show whether the drop was really granted
            // before anything is announced or settled (see `claim_confirmed`).
            let mut unconfirmed: HashMap<String, (DateTime<Utc>, ClaimedDrop)> = HashMap::new();
            // A drop here turned ready: the next refresh reads anew instead of
            // reusing a read from before it (services::watch_drops).
            let mut want_fresh = false;
            // Drops Twitch called eligible but did not grant (a game account
            // not linked) are retried hourly, so linking the account later lets
            // the next try through. The spacing and the once-only "ready"
            // announcement live in `drop_notices`, shared by every session.
            const UNGRANTED_RETRY_SECS: i64 = 3600;

            loop {
                // Check if monitoring should continue
                let should_continue = *monitoring_active.read().await;
                if !should_continue {
                    debug!("Stopping drops monitoring");
                    // Its unconfirmed claims go with it; the model settles them itself.
                    crate::services::watch_drops::loop_stopped();
                    break;
                }

                // Get current settings
                let current_settings = settings.read().await.clone();
                let check_interval = Duration::from_secs(current_settings.check_interval_seconds);

                // Get current channel info
                let channel_info = current_channel.read().await.clone();
                // A phone in the background with nothing playing earns nothing to
                // read back; behind a stream playing in the background it keeps
                // claiming finished drops.
                if channel_info.is_some() && !crate::services::app_presence::phone_quiet(&app_handle) {
                    // The watched channel's bonus chest is claimed by
                    // services::watched_chest (`auto_claim_points_watching`),
                    // whichever chat is on screen. The background multi-channel
                    // sweep lives in the opt-in automation plugin. This loop only
                    // keeps drop progress fresh and claims finished drops below.

                    // Refresh account-wide drop progress so the watched channel's
                    // earned minutes (credited by the heartbeat) reach the Drops
                    // center display and the auto-claim below. This is the core,
                    // always-on watched-channel path; the background plugin is a
                    // separate opt-in plugin.
                    let refresh_due = last_progress_refresh
                        .map(|t| {
                            Utc::now().signed_duration_since(t).num_seconds()
                                >= PROGRESS_REFRESH_SECS
                        })
                        .unwrap_or(true);
                    let mut inventory_read_at: Option<DateTime<Utc>> = None;
                    if refresh_due {
                        let campaign_snapshot =
                            match Self::fetch_active_campaigns(&client, &device_id, &session_id)
                                .await
                            {
                                Ok(campaigns) => {
                                    // The list just read is the newest there is: keep it
                                    // for the drops lip too, and wake it when a campaign
                                    // opened since, so a new badge for this channel shows
                                    // within this read instead of the lip's own 15 minutes.
                                    let opened = store_campaigns(&cached_campaigns, &campaigns).await;
                                    if opened {
                                        crate::services::watch_drops::poke();
                                    }
                                    Some(Self::progress_from_campaigns(&campaigns))
                                }
                                Err(e) => {
                                    debug!("Watched-channel drop progress refresh failed: {}", e);
                                    None
                                }
                            };
                        // The campaign list lags earned minutes and never carries
                        // dropInstanceIDs; the inventory is the live source. Overlay
                        // it so the auto-claim check below actually sees completion.
                        // The app reads the inventory in one place
                        // (services::watch_drops): a read recent enough is reused.
                        let since = if want_fresh {
                            Utc::now()
                        } else {
                            refresh_since(
                                last_progress_refresh,
                                Utc::now(),
                                current_settings.check_interval_seconds,
                                unconfirmed.values().map(|(at, _)| *at).min(),
                            )
                        };
                        want_fresh = false;
                        let inventory_overlay = match crate::services::watch_drops::inventory_newer_than(
                            since,
                            &client,
                            &device_id,
                            &session_id,
                        )
                        .await
                        {
                            Ok(snapshot) => Some((snapshot.read_started_at, snapshot.progress_overlay.clone())),
                            Err(e) => {
                                debug!("Inventory progress refresh failed: {}", e);
                                None
                            }
                        };
                        inventory_read_at = inventory_overlay.as_ref().map(|(at, _)| *at);
                        if campaign_snapshot.is_some() || inventory_overlay.is_some() {
                            let mut progress_map = drop_progress.write().await;
                            if let Some(snapshot) = campaign_snapshot {
                                *progress_map = snapshot;
                            }
                            if let Some((_, overlay)) = inventory_overlay {
                                progress_map.extend(overlay);
                            }
                            last_progress_refresh = Some(Utc::now());
                        }
                    }

                    // Settle claims awaiting confirmation, from an inventory read
                    // that started at least 30 s after each claim.
                    if let Some(read_at) = inventory_read_at.filter(|_| !unconfirmed.is_empty()) {
                        let now = Utc::now();
                        let verdicts: Vec<(String, bool)> = {
                            let progress_map = drop_progress.read().await;
                            settle_unconfirmed(&unconfirmed, read_at, &progress_map)
                        };
                        for (drop_id, granted) in verdicts {
                            let Some((claimed_at, claimed)) = unconfirmed.remove(&drop_id) else { continue };
                            if !granted {
                                info!(
                                    "[Auto] Twitch accepted the claim for {} ({}) but has not granted it; the game account is probably not linked. Retrying hourly.",
                                    claimed.drop_name, drop_id
                                );
                                mark_ungranted(&drop_notices, drop_id.clone(), now).await;
                                crate::services::watch_drops::forget_claim(&drop_id);
                                continue;
                            }
                            crate::services::watch_drops::claimed(
                                &drop_id,
                                crate::services::watch_drops::ClaimState::Claimed,
                                claimed_at,
                                true,
                            );
                            forget_ungranted(&drop_notices, &drop_id).await;
                            {
                                let mut settled = attempted_claims.write().await;
                                settled.insert(drop_id.clone(), now);
                                save_attempted_claims(&settled);
                            }
                            claimed_drops.write().await.push(claimed.clone());
                            // A claimed reward can be a badge; the
                            // missing-badges list should drop it now.
                            crate::services::badge_standing::collection_may_have_changed(&app_handle);
                            crate::services::emote_standing::rewards_may_have_changed();
                            // Twitch has granted it: the drops count the accolades read has moved.
                            crate::services::own_accolades::poke(crate::services::own_accolades::Poke::DropClaim);
                            if current_settings.notify_on_drop_claimed {
                                let _ = app_handle.emit("drop-claimed", &claimed);
                            }
                        }
                    }

                    // Check for claimable drops from the refreshed progress map.
                    // attempted_claims holds drops already SETTLED with Twitch and
                    // survives restarts; failures live in failed_claims with a
                    // retry budget and do not.
                    let claimable_drops: Vec<DropProgress> = {
                        let progress_map = drop_progress.read().await;
                        let attempted = attempted_claims.read().await;
                        let notices = drop_notices.read().await;
                        let campaigns = cached_campaigns.read().await;
                        let now = Utc::now();
                        progress_map
                            .values()
                            .filter(|p| {
                                let resting = unconfirmed.contains_key(&p.drop_id)
                                    || notices.resting(&p.drop_id, now, UNGRANTED_RETRY_SECS);
                                let blocked_by_link = is_drop_blocked_by_link(&campaigns, &p.drop_id);
                                !p.is_claimed
                                    && drop_earned(p)
                                    && !attempted.contains_key(&p.drop_id) // Skip already-settled
                                    && !resting
                                    && !blocked_by_link
                            })
                            .cloned()
                            .collect()
                    };

                    for progress in claimable_drops {
                        // Announce a ready drop once for the account: not on
                        // every check tick, and not again on the next stream.
                        if current_settings.notify_on_drop_available
                            && announce_once(&drop_notices, &progress.drop_id).await
                        {
                            let _ = app_handle.emit("drop-ready", &progress);
                        }

                        // Auto-claim if enabled
                        if current_settings.auto_claim_drops {
                            // Respect the failure backoff: retry a failed claim a few
                            // times, spaced out, instead of giving up for the session.
                            if let Some((attempts, last)) = failed_claims.get(&progress.drop_id) {
                                if *attempts >= CLAIM_MAX_ATTEMPTS
                                    || Utc::now().signed_duration_since(*last).num_seconds()
                                        < CLAIM_RETRY_SECS
                                {
                                    continue;
                                }
                            }

                            match Self::claim_drop_internal(
                                &client,
                                &progress.drop_id,
                                &drop_progress,
                            )
                            .await
                            {
                                Ok(outcome) => {
                                    debug!(
                                        "Auto-claim for {} returned {:?}",
                                        progress.drop_id, outcome
                                    );
                                    failed_claims.remove(&progress.drop_id);
                                    let claimed_at = Utc::now();
                                    crate::services::watch_drops::claimed(
                                        &progress.drop_id,
                                        on_claim_outcome(outcome),
                                        claimed_at,
                                        true,
                                    );

                                    // Already granted: settled, and not news. It
                                    // still reaches here whenever the settled set
                                    // does not cover it: a fresh install, a
                                    // cleared profile, or a drop claimed on
                                    // another device.
                                    if outcome == ClaimOutcome::AlreadyClaimed {
                                        forget_ungranted(&drop_notices, &progress.drop_id).await;
                                        let mut settled = attempted_claims.write().await;
                                        settled.insert(progress.drop_id.clone(), Utc::now());
                                        save_attempted_claims(&settled);
                                    }

                                    // Granted by THIS call as far as Twitch's
                                    // answer goes: held until a refreshed
                                    // inventory confirms it, then announced and
                                    // settled above.
                                    if outcome == ClaimOutcome::Claimed {
                                        let described = Self::describe_drop(
                                            &*cached_campaigns.read().await,
                                            &progress.drop_id,
                                        );
                                        if described.is_none() {
                                            debug!(
                                                "[Auto] Claimed {} but no cached campaign names it",
                                                progress.drop_id
                                            );
                                        }
                                        // An empty game name renders without the
                                        // parenthetical rather than inventing one.
                                        let (drop_name, game_name, benefit_name, benefit_image_url) =
                                            described.unwrap_or_else(|| (
                                                "Drop reward".to_string(),
                                                String::new(),
                                                String::new(),
                                                String::new(),
                                            ));

                                        let claimed = ClaimedDrop {
                                            id: uuid::Uuid::new_v4().to_string(),
                                            campaign_id: progress.campaign_id.clone(),
                                            drop_id: progress.drop_id.clone(),
                                            drop_name,
                                            game_name,
                                            benefit_name,
                                            benefit_image_url,
                                            claimed_at,
                                        };

                                        unconfirmed.insert(progress.drop_id.clone(), (claimed_at, claimed));
                                        // Read the inventory again on the next
                                        // pass rather than a full refresh later.
                                        last_progress_refresh = None;
                                    }
                                }
                                Err(e) => {
                                    let entry = failed_claims
                                        .entry(progress.drop_id.clone())
                                        .or_insert((0, Utc::now()));
                                    entry.0 += 1;
                                    entry.1 = Utc::now();
                                    error!(
                                        "Failed to auto-claim drop (attempt {}/{}): {}",
                                        entry.0, CLAIM_MAX_ATTEMPTS, e
                                    );
                                }
                            }
                        }
                    }
                }

                // Wait for the next check, or less when a drop on the watched
                // channel turns ready (services::watch_drops), so a finished
                // drop is claimed no later than before.
                tokio::select! {
                    _ = tokio::time::sleep(check_interval) => {}
                    _ = crate::services::watch_drops::ready_changed() => {
                        last_progress_refresh = None;
                        want_fresh = true;
                    }
                }
            }
        });
    }

    pub async fn stop_monitoring(&self) {
        let mut monitoring = self.monitoring_active.write().await;
        *monitoring = false;

        let mut current = self.current_channel.write().await;
        *current = None;
    }

    pub async fn update_current_channel(&self, channel_id: String, channel_name: String) {
        let mut current = self.current_channel.write().await;
        *current = Some((channel_id, channel_name));
    }

    /// Update drop progress from WebSocket events
    pub async fn update_drop_progress_from_websocket(
        &self,
        drop_id: String,
        current_minutes: i32,
        required_minutes: i32,
    ) {
        let mut progress_map = self.drop_progress.write().await;

        if let Some(progress) = progress_map.get_mut(&drop_id) {
            // Update existing progress
            progress.current_minutes_watched = current_minutes;
            progress.required_minutes_watched = required_minutes;
            progress.last_updated = Utc::now();

            debug!(
                "Updated drop progress from WebSocket: {}/{} minutes for drop {}",
                current_minutes, required_minutes, drop_id
            );
        } else {
            // Create new progress entry if it doesn't exist
            let progress = DropProgress {
                campaign_id: String::new(), // Will be filled in later
                drop_id: drop_id.clone(),
                current_minutes_watched: current_minutes,
                required_minutes_watched: required_minutes,
                is_claimed: false,
                last_updated: Utc::now(),
                drop_instance_id: None, // Will be populated when we fetch from API
                twitch_progress: None,
            };
            progress_map.insert(drop_id.clone(), progress);

            debug!(
                "Created new drop progress from WebSocket: {}/{} minutes for drop {}",
                current_minutes, required_minutes, drop_id
            );
        }
    }

    // Internal helper methods that don't require &self
    async fn get_active_campaigns_internal(
        client: &Client,
        drop_progress: &Arc<RwLock<HashMap<String, DropProgress>>>,
    ) -> Result<Vec<DropCampaign>> {
        let token = DropsAuthService::get_token().await?;

        // Create headers similar to the main methods
        let mut headers = HeaderMap::new();
        headers.insert("Client-ID", HeaderValue::from_static(CLIENT_ID));
        headers.insert(ACCEPT, HeaderValue::from_static("*/*"));
        headers.insert("Accept-Language", HeaderValue::from_static("en-US"));
        headers.insert("Accept-Encoding", HeaderValue::from_static("gzip"));
        headers.insert(
            AUTHORIZATION,
            HeaderValue::from_str(&format!("OAuth {}", token)).unwrap(),
        );
        headers.insert("Origin", HeaderValue::from_static(CLIENT_URL));
        headers.insert("Referer", HeaderValue::from_static(CLIENT_URL));

        let query = r#"
        query DropCampaigns {
            currentUser {
                dropCampaigns {
                    id
                    name
                    game {
                        id
                        name
                    }
                    description
                    imageURL
                    startAt
                    endAt
                    timeBasedDrops {
                        id
                        name
                        requiredMinutesWatched
                        requiredSubs
                        benefitEdges {
                            benefit {
                                id
                                name
                                imageAssetURL
                                distributionType
                            }
                        }
                        self {
                            currentMinutesWatched
                            isClaimed
                        }
                    }
                }
            }
        }
        "#;

        let response = client
            .post("https://gql.twitch.tv/gql")
            .headers(headers)
            .json(&serde_json::json!({
                "query": query,
                "variables": {}
            }))
            .send()
            .await?;

        let gql_response: GraphQLResponse<DropCampaignsData> = response.json().await?;

        if let Some(errors) = gql_response.errors {
            return Err(anyhow::anyhow!("GraphQL errors: {:?}", errors));
        }

        let campaigns = gql_response
            .data
            .and_then(|d| d.current_user)
            .map(|u| u.drop_campaigns)
            .unwrap_or_default();

        let mut result = Vec::new();
        let mut progress_map = drop_progress.write().await;

        for campaign in campaigns {
            let time_based_drops: Vec<TimeBasedDrop> = campaign
                .time_based_drops
                .iter()
                .map(|drop| {
                    // Update progress tracking
                    if let Some(self_progress) = &drop.self_progress {
                        let progress = DropProgress {
                            campaign_id: campaign.id.clone(),
                            drop_id: drop.id.clone(),
                            current_minutes_watched: self_progress.current_minutes_watched,
                            required_minutes_watched: drop.required_minutes_watched,
                            is_claimed: self_progress.is_claimed,
                            last_updated: Utc::now(),
                            drop_instance_id: None, // Internal query doesn't return dropInstanceID
                            twitch_progress: None,
                        };
                        progress_map.insert(drop.id.clone(), progress);
                    }

                    TimeBasedDrop {
                        id: drop.id.clone(),
                        name: crate::services::badge_window::decode_html_entities(&drop.name),
                        required_minutes_watched: drop.required_minutes_watched,
                        benefit_edges: drop
                            .benefit_edges
                            .iter()
                            .map(|edge| DropBenefit {
                                id: edge.benefit.id.clone(),
                                name: crate::services::badge_window::decode_html_entities(
                                    &edge.benefit.name,
                                ),
                                image_url: edge.benefit.image_asset_url.clone(),
                                distribution_type: None, // GQL struct doesn't have this field
                            })
                            .collect(),
                        progress: None,
                        is_collectible: drop.required_minutes_watched > 0,
                        required_subs: 0,
                        required_days: 0,
                        random_of: None,
                        next_reward: None,
                        needs_earlier: false,
                        pool_rewards: Vec::new(),
                        obtains_container: false,
                        precondition_drops: Vec::new(),
                        holds_container: false,
                        needs_link: false,
                    }
                })
                .collect();

            let now = Utc::now();
            let start_at = DateTime::parse_from_rfc3339(&campaign.start_at)
                .unwrap_or_else(|_| DateTime::parse_from_rfc3339("2000-01-01T00:00:00Z").unwrap())
                .with_timezone(&Utc);
            let end_at = parse_campaign_end_at(Some(&campaign.end_at), campaign.status.as_deref(), now);
            if campaign_status(campaign.status.as_deref(), start_at, end_at, now) != CampaignStatus::Active {
                continue;
            }

            result.push(DropCampaign {
                id: campaign.id,
                name: crate::services::badge_window::decode_html_entities(&campaign.name),
                game_id: campaign.game.id,
                game_name: campaign.game.name,
                description: crate::services::badge_window::decode_html_entities(
                    &campaign.description,
                ),
                image_url: campaign.image_url,
                start_at,
                end_at,
                time_based_drops,
                is_account_connected: true, // Internal campaigns are always connected
                allowed_channels: Vec::new(),
                is_acl_based: false,
                details_url: None, // Will be populated from the main fetch method
                account_link: None,
                separate_progress: false,
                has_category: true,
                category_ids: Vec::new(),
                needs_link: false,
                link_prompt: None,
            });
        }

        Ok(result)
    }

    /// Real names for a claimed drop, from the cached campaign list.
    ///
    /// Matched on the drop id across every campaign rather than on
    /// `campaign_id`, because progress entries created from the websocket carry
    /// an empty campaign id until an API refresh fills it in.
    fn describe_drop(
        campaigns: &Option<(Vec<DropCampaign>, DateTime<Utc>)>,
        drop_id: &str,
    ) -> Option<(String, String, String, String)> {
        let (list, _) = campaigns.as_ref()?;
        let campaign = list
            .iter()
            .find(|c| c.time_based_drops.iter().any(|d| d.id == drop_id))?;
        let drop = campaign.time_based_drops.iter().find(|d| d.id == drop_id)?;
        let benefit = drop.benefit_edges.first();
        Some((
            drop.name.clone(),
            campaign.game_name.clone(),
            benefit.map(|b| b.name.clone()).unwrap_or_default(),
            benefit.map(|b| b.image_url.clone()).unwrap_or_default(),
        ))
    }

    async fn claim_drop_internal(
        client: &Client,
        drop_id: &str,
        drop_progress: &Arc<RwLock<HashMap<String, DropProgress>>>,
    ) -> Result<ClaimOutcome> {
        let token = DropsAuthService::get_token().await?;

        // First, check if we have a stored drop_instance_id from the API response
        let (stored_instance_id, campaign_id) = {
            let progress_map = drop_progress.read().await;
            if let Some(progress) = progress_map.get(drop_id) {
                (
                    progress.drop_instance_id.clone(),
                    progress.campaign_id.clone(),
                )
            } else {
                (None, String::new())
            }
        };

        // Determine the dropInstanceID to use
        let drop_instance_id = if let Some(instance_id) = stored_instance_id {
            // Use the stored dropInstanceID from the API (this is the correct one!)
            debug!(
                "[Auto] Using stored dropInstanceID from API: {}",
                instance_id
            );
            instance_id
        } else {
            // Fallback: Generate dropInstanceID in format: user_id#campaign_id#drop_id
            // Get user_id from token validation
            let validation_response = client
                .get("https://id.twitch.tv/oauth2/validate")
                .header(AUTHORIZATION, format!("OAuth {}", token))
                .send()
                .await?;

            if !validation_response.status().is_success() {
                return Err(anyhow::anyhow!("Failed to validate token for auto-claim"));
            }

            let validation: serde_json::Value = validation_response.json().await?;
            let user_id = validation["user_id"]
                .as_str()
                .ok_or_else(|| anyhow::anyhow!("No user_id in token validation"))?;

            if campaign_id.is_empty() {
                drop_id.to_string()
            } else {
                let generated_id = format!("{}#{}#{}", user_id, campaign_id, drop_id);
                debug!("[Auto] Generated dropInstanceID: {}", generated_id);
                generated_id
            }
        };

        debug!(
            "[Auto] Claiming drop: {} with dropInstanceID: {}",
            drop_id, drop_instance_id
        );

        // Create headers
        let mut headers = HeaderMap::new();
        headers.insert("Client-ID", HeaderValue::from_static(CLIENT_ID));
        headers.insert(ACCEPT, HeaderValue::from_static("*/*"));
        headers.insert("Accept-Language", HeaderValue::from_static("en-US"));
        headers.insert("Accept-Encoding", HeaderValue::from_static("gzip"));
        headers.insert(
            AUTHORIZATION,
            HeaderValue::from_str(&format!("OAuth {}", token)).unwrap(),
        );
        headers.insert("Origin", HeaderValue::from_static(CLIENT_URL));
        headers.insert("Referer", HeaderValue::from_static(CLIENT_URL));

        // Use persisted query format
        let response = client
            .post("https://gql.twitch.tv/gql")
            .headers(headers)
            .json(&serde_json::json!({
                "operationName": "DropsPage_ClaimDropRewards",
                "variables": {
                    "input": {
                        "dropInstanceID": drop_instance_id
                    }
                },
                "extensions": {
                    "persistedQuery": {
                        "version": 1,
                        "sha256Hash": "a455deea71bdc9015b78eb49f4acfbce8baa7ccbedd28e549bb025bd0f751930"
                    }
                }
            }))
            .send()
            .await?;

        let status = response.status();
        let response_text = response.text().await?;

        debug!("[Auto] Claim response status: {}", status);
        debug!("[Auto] Claim response: {}", response_text);

        if !status.is_success() {
            return Err(anyhow::anyhow!("Failed to claim drop: {}", response_text));
        }

        // Parse response to check for errors
        let response_json: serde_json::Value = serde_json::from_str(&response_text)?;

        if let Some(errors) = response_json.get("errors") {
            debug!("[Auto] GraphQL errors: {:?}", errors);
            return Err(anyhow::anyhow!("GraphQL errors: {:?}", errors));
        }

        // A null payload means the dropInstanceID did not resolve, which the
        // generated `user#campaign#drop` fallback above produces routinely.
        // Treated as a failure so it rides the existing retry budget instead of
        // reporting a claim that never happened.
        let status = response_json
            .pointer("/data/claimDropRewards/status")
            .and_then(|s| s.as_str());
        let Some(outcome) = claim_outcome_from_status(status) else {
            // Logged at info so an unrecognised status surfaces rather than
            // being silently announced as a claim.
            info!(
                "[Auto] Claim for {} did not take (status: {})",
                drop_id,
                status.unwrap_or("no claimDropRewards in response")
            );
            return Err(anyhow::anyhow!(
                "claim did not take: {}",
                status.unwrap_or("null payload")
            ));
        };

        // Both outcomes mean the drop is settled, so stop reconsidering it.
        let mut progress_map = drop_progress.write().await;
        if let Some(progress) = progress_map.get_mut(drop_id) {
            progress.is_claimed = true;
            progress.last_updated = Utc::now();
        }

        Ok(outcome)
    }
}

#[cfg(test)]
mod claim_outcome_tests {
    use super::*;

    #[test]
    fn only_a_fresh_grant_counts_as_claimed() {
        assert_eq!(
            claim_outcome_from_status(Some("ELIGIBLE_FOR_ALL")),
            Some(ClaimOutcome::Claimed)
        );
    }

    #[test]
    fn an_already_claimed_drop_is_settled_but_not_news() {
        // Reached whenever the settled set does not cover a finished drop: a
        // fresh install, a cleared profile, or one claimed on another device.
        // Calling it a claim is what produced a phantom "Drop Claimed" on every
        // boot, back when the settled set was in-memory only.
        assert_eq!(
            claim_outcome_from_status(Some("DROP_INSTANCE_ALREADY_CLAIMED")),
            Some(ClaimOutcome::AlreadyClaimed)
        );
    }

    #[test]
    fn a_missing_payload_is_not_a_claim() {
        // Twitch answers HTTP 200 with a null claimDropRewards when the
        // dropInstanceID does not resolve, and there is no errors array. The
        // old code read that as success.
        assert_eq!(claim_outcome_from_status(None), None);
    }

    #[test]
    fn an_unknown_status_is_not_assumed_good() {
        assert_eq!(claim_outcome_from_status(Some("SOMETHING_NEW")), None);
    }

    fn progress(current: i32, required: i32, claimed: bool, instance: Option<&str>) -> DropProgress {
        DropProgress {
            campaign_id: "c".into(),
            drop_id: "d".into(),
            current_minutes_watched: current,
            required_minutes_watched: required,
            is_claimed: claimed,
            last_updated: Utc::now(),
            drop_instance_id: instance.map(String::from),
            twitch_progress: None,
        }
    }

    /// nopixel V's GTA$ drop with Rockstar unlinked: after an ELIGIBLE_FOR_ALL
    /// answer the inventory still holds it earned, unclaimed, with its instance.
    #[test]
    fn an_eligible_claim_the_inventory_still_holds_was_not_granted() {
        assert!(!claim_confirmed(Some(&progress(60, 60, false, Some("u#c#d")))));
    }

    #[test]
    fn a_claim_the_inventory_marks_claimed_was_granted() {
        assert!(claim_confirmed(Some(&progress(60, 60, true, Some("u#c#d")))));
    }

    /// Twitch evicts a campaign from the inventory once its last drop is
    /// claimed; the campaign list then reports the tier at 0 with no instance.
    #[test]
    fn a_drop_gone_from_the_inventory_was_granted() {
        assert!(claim_confirmed(Some(&progress(0, 60, false, None))));
        assert!(claim_confirmed(None));
    }

    #[test]
    fn a_zero_minute_drop_is_never_earned_by_watching() {
        assert!(!drop_earned(&progress(0, 0, false, Some("u#c#d"))));
        assert!(drop_earned(&progress(30, 30, false, Some("u#c#d"))));
    }
}

#[cfg(test)]
mod attempted_claims_tests {
    use super::*;

    fn at(days_ago: i64, now: DateTime<Utc>) -> DateTime<Utc> {
        now - chrono::Duration::days(days_ago)
    }

    #[test]
    fn a_recently_settled_drop_is_remembered() {
        let now = Utc::now();
        let mut claims = HashMap::new();
        claims.insert("drop-a".to_string(), at(1, now));
        let kept = prune_attempted_claims(claims, now);
        assert!(kept.contains_key("drop-a"));
    }

    #[test]
    fn an_ancient_drop_is_forgotten() {
        // Campaigns run days to weeks, so a drop id this old can never come
        // back as claimable. Keeping it would grow the file forever.
        let now = Utc::now();
        let mut claims = HashMap::new();
        claims.insert("drop-old".to_string(), at(ATTEMPTED_CLAIMS_RETAIN_DAYS + 1, now));
        assert!(prune_attempted_claims(claims, now).is_empty());
    }

    #[test]
    fn pruning_keeps_the_recent_and_drops_the_rest() {
        let now = Utc::now();
        let mut claims = HashMap::new();
        claims.insert("keep".to_string(), at(ATTEMPTED_CLAIMS_RETAIN_DAYS - 1, now));
        claims.insert("drop".to_string(), at(ATTEMPTED_CLAIMS_RETAIN_DAYS + 5, now));
        let kept = prune_attempted_claims(claims, now);
        assert_eq!(kept.len(), 1);
        assert!(kept.contains_key("keep"));
    }

    #[test]
    fn a_future_timestamp_survives_a_clock_change() {
        // A clock that jumped backwards must not wipe the set: forgetting a
        // settled drop costs a redundant claim attempt, but doing it wholesale
        // on every launch would defeat persisting at all.
        let now = Utc::now();
        let mut claims = HashMap::new();
        claims.insert("ahead".to_string(), now + chrono::Duration::days(3));
        assert_eq!(prune_attempted_claims(claims, now).len(), 1);
    }
}

#[cfg(test)]
mod drop_notices_tests {
    use super::*;

    fn temp_file() -> std::path::PathBuf {
        std::env::temp_dir().join(format!("sn-drop-notices-{}.json", Uuid::new_v4()))
    }

    #[test]
    fn starting_a_stream_twice_announces_a_ready_drop_once() {
        let file = temp_file();
        // First stream: the monitoring loop loads the notices and finds the drop earned.
        let mut first = load_drop_notices_from(&file);
        assert!(first.take_announcement("d15d", Utc::now()));
        assert!(!first.take_announcement("d15d", Utc::now()), "a later tick stays quiet");
        save_drop_notices_to(&file, &first);
        // Second stream: a fresh loop, the same drop still earned and unclaimed.
        let mut second = load_drop_notices_from(&file);
        assert!(!second.take_announcement("d15d", Utc::now()));
        // A different drop that became ready is still news.
        assert!(second.take_announcement("other", Utc::now()));
        let _ = std::fs::remove_file(&file);
    }

    #[test]
    fn an_ungranted_drop_keeps_its_retry_spacing_across_streams() {
        let file = temp_file();
        let now = Utc::now();
        let mut first = DropNotices::default();
        first.ungranted.insert("rsi".into(), now);
        save_drop_notices_to(&file, &first);
        let second = load_drop_notices_from(&file);
        assert!(second.resting("rsi", now + chrono::Duration::minutes(10), 3600));
        assert!(!second.resting("rsi", now + chrono::Duration::minutes(61), 3600));
        assert!(!second.resting("never-tried", now, 3600));
        let _ = std::fs::remove_file(&file);
    }

    #[test]
    fn a_missing_or_garbled_file_means_no_notices() {
        let file = temp_file();
        assert!(load_drop_notices_from(&file).announced.is_empty());
        std::fs::write(&file, "not json").unwrap();
        assert!(load_drop_notices_from(&file).announced.is_empty());
        let _ = std::fs::remove_file(&file);
    }

    #[test]
    fn old_notices_are_forgotten() {
        let now = Utc::now();
        let mut notices = DropNotices::default();
        notices.announced.insert("old".into(), now - chrono::Duration::days(ATTEMPTED_CLAIMS_RETAIN_DAYS + 1));
        notices.announced.insert("recent".into(), now - chrono::Duration::days(1));
        let kept = notices.pruned(now);
        assert!(!kept.announced.contains_key("old"));
        assert!(kept.announced.contains_key("recent"));
    }
}

#[cfg(test)]
mod shared_inventory_tests {
    use super::*;

    fn claimed_drop(id: &str, at: DateTime<Utc>) -> ClaimedDrop {
        ClaimedDrop {
            id: format!("c-{id}"),
            campaign_id: "camp".into(),
            drop_id: id.into(),
            drop_name: id.into(),
            game_name: String::new(),
            benefit_name: String::new(),
            benefit_image_url: String::new(),
            claimed_at: at,
        }
    }

    #[test]
    fn a_read_from_before_the_settle_window_judges_nothing() {
        let t = Utc::now();
        let mut unconfirmed = HashMap::new();
        unconfirmed.insert("d1".to_string(), (t, claimed_drop("d1", t)));
        let progress = HashMap::new();
        assert!(settle_unconfirmed(&unconfirmed, t + chrono::Duration::seconds(29), &progress).is_empty());
        assert!(settle_unconfirmed(&unconfirmed, t - chrono::Duration::seconds(50), &progress).is_empty());
        assert_eq!(
            settle_unconfirmed(&unconfirmed, t + chrono::Duration::seconds(30), &progress),
            vec![("d1".to_string(), true)],
            "gone from the inventory counts as granted"
        );
    }

    #[test]
    fn an_earned_drop_still_holding_its_instance_is_not_granted() {
        let t = Utc::now();
        let mut unconfirmed = HashMap::new();
        unconfirmed.insert("d1".to_string(), (t, claimed_drop("d1", t)));
        let mut progress = HashMap::new();
        progress.insert(
            "d1".to_string(),
            DropProgress {
                campaign_id: "camp".into(),
                drop_id: "d1".into(),
                current_minutes_watched: 60,
                required_minutes_watched: 60,
                is_claimed: false,
                last_updated: t,
                drop_instance_id: Some("i".into()),
                twitch_progress: None,
            },
        );
        assert_eq!(
            settle_unconfirmed(&unconfirmed, t + chrono::Duration::seconds(40), &progress),
            vec![("d1".to_string(), false)]
        );
    }

    #[test]
    fn the_refresh_reuses_only_a_late_enough_read() {
        let now = Utc::now();
        assert_eq!(refresh_since(None, now, 60, None), now - chrono::Duration::seconds(60));
        let last = now - chrono::Duration::seconds(10);
        assert_eq!(refresh_since(Some(last), now, 60, None), last);
        let claim = now - chrono::Duration::seconds(40);
        assert_eq!(refresh_since(Some(last), now, 60, Some(claim)), last, "the claim's window is behind the last refresh");
        let fresh_claim = now - chrono::Duration::seconds(31);
        assert_eq!(refresh_since(None, now, 60, Some(fresh_claim)), fresh_claim + chrono::Duration::seconds(30));
        let too_new = now - chrono::Duration::seconds(5);
        assert_eq!(refresh_since(None, now, 60, Some(too_new)), now - chrono::Duration::seconds(60), "never a time not reached yet");
    }

    #[test]
    fn a_campaign_twitch_ended_early_is_expired_whatever_its_end_date_says() {
        let now = Utc::now();
        let started = now - chrono::Duration::days(30);
        let far_end = now + chrono::Duration::days(90);
        assert_eq!(campaign_status(Some("EXPIRED"), started, far_end, now), CampaignStatus::Expired);
        assert_eq!(campaign_status(Some("ENDED"), started, far_end, now), CampaignStatus::Expired);
        assert_eq!(campaign_status(Some("DISABLED"), started, far_end, now), CampaignStatus::Expired);
        assert_eq!(campaign_status(Some("ACTIVE"), started, far_end, now), CampaignStatus::Active);
        assert_eq!(campaign_status(None, started, far_end, now), CampaignStatus::Active);
        assert_eq!(campaign_status(Some("ACTIVE"), started, now - chrono::Duration::days(1), now), CampaignStatus::Expired);
        assert_eq!(campaign_status(Some("UPCOMING"), now + chrono::Duration::days(1), far_end, now), CampaignStatus::Upcoming);
    }

    #[test]
    fn missing_end_date_never_synthesizes_a_year_when_status_is_absent_or_ended() {
        let now = Utc::now();
        let started = now - chrono::Duration::days(2);
        let missing_no_status = parse_campaign_end_at(None, None, now);
        assert_eq!(campaign_status(None, started, missing_no_status, now), CampaignStatus::Expired);
        let missing_ended = parse_campaign_end_at(Some(""), Some("EXPIRED"), now);
        assert_eq!(campaign_status(Some("EXPIRED"), started, missing_ended, now), CampaignStatus::Expired);
        let missing_active = parse_campaign_end_at(None, Some("ACTIVE"), now);
        assert_eq!(campaign_status(Some("ACTIVE"), started, missing_active, now), CampaignStatus::Active);
        assert!(missing_active <= now + chrono::Duration::days(2));
    }

    #[test]
    fn cached_campaigns_and_inventory_drop_expired_entries_on_read() {
        let now = Utc::now();
        let ended = DropCampaign {
            id: "ended".into(),
            name: "Vaultbreakers".into(),
            game_id: "1".into(),
            game_name: "Vaultbreakers".into(),
            description: String::new(),
            image_url: String::new(),
            start_at: now - chrono::Duration::days(10),
            end_at: now - chrono::Duration::minutes(5),
            time_based_drops: vec![],
            is_account_connected: true,
            allowed_channels: vec![],
            is_acl_based: false,
            details_url: None,
            account_link: None,
            separate_progress: false,
            has_category: true,
            category_ids: vec![],
            needs_link: false,
            link_prompt: None,
        };
        let mut live = ended.clone();
        live.id = "live".into();
        live.end_at = now + chrono::Duration::hours(2);

        let kept = filter_still_active(vec![ended.clone(), live.clone()], now);
        assert_eq!(kept.len(), 1);
        assert_eq!(kept[0].id, "live");

        let mut inv = InventoryResponse {
            items: vec![
                InventoryItem {
                    campaign: ended,
                    status: CampaignStatus::Active,
                    progress_percentage: 50.0,
                    total_drops: 1,
                    claimed_drops: 0,
                    drops_in_progress: 1,
                },
                InventoryItem {
                    campaign: live,
                    status: CampaignStatus::Active,
                    progress_percentage: 25.0,
                    total_drops: 1,
                    claimed_drops: 0,
                    drops_in_progress: 1,
                },
            ],
            total_campaigns: 2,
            active_campaigns: 2,
            upcoming_campaigns: 0,
            expired_campaigns: 0,
            completed_drops: vec![],
        };
        refresh_inventory_statuses(&mut inv, now);
        assert_eq!(inv.items[0].status, CampaignStatus::Expired);
        assert_eq!(inv.items[1].status, CampaignStatus::Active);
        assert_eq!((inv.active_campaigns, inv.expired_campaigns), (1, 1));
    }

    #[test]
    fn claim_outcomes_map_onto_the_shared_model() {
        assert_eq!(on_claim_outcome(ClaimOutcome::Claimed), crate::services::watch_drops::ClaimState::Pending);
        assert_eq!(on_claim_outcome(ClaimOutcome::AlreadyClaimed), crate::services::watch_drops::ClaimState::Claimed);
    }

    #[test]
    fn the_inventory_overlay_parses_as_the_loop_always_did() {
        let body = serde_json::json!({ "data": { "currentUser": { "inventory": { "dropCampaignsInProgress": [
            { "id": "camp", "timeBasedDrops": [
                { "id": "d1", "requiredMinutesWatched": 60,
                  "self": { "currentMinutesWatched": 42, "isClaimed": false, "dropInstanceID": "inst-1" } },
                { "id": "d2", "requiredMinutesWatched": 120, "self": null }
            ] }
        ] } } } });
        let map = inventory_progress_from_json(&body);
        assert_eq!(map.len(), 1, "a drop without self is left out");
        let p = &map["d1"];
        assert_eq!((p.campaign_id.as_str(), p.current_minutes_watched, p.required_minutes_watched), ("camp", 42, 60));
        assert_eq!(p.drop_instance_id.as_deref(), Some("inst-1"));
        assert!(!p.is_claimed && p.twitch_progress.is_none());
        assert!(inventory_progress_from_json(&serde_json::json!({ "data": null })).is_empty());
    }

    #[test]
    fn the_points_history_keeps_the_newest_claims() {
        let mut history = Vec::new();
        for n in 0..POINTS_HISTORY_MAX + 10 {
            push_points_claim(
                &mut history,
                ChannelPointsClaim {
                    id: n.to_string(),
                    channel_id: "1".into(),
                    channel_name: "chan".into(),
                    points_earned: 10,
                    claimed_at: Utc::now(),
                    claim_type: ChannelPointsClaimType::Watch,
                },
            );
        }
        assert_eq!(history.len(), POINTS_HISTORY_MAX);
        assert_eq!(history.first().map(|c| c.id.as_str()), Some("10"));
        assert_eq!(history.last().map(|c| c.id.as_str()), Some("509"));
    }

    #[test]
    fn the_loop_reads_the_inventory_only_through_the_shared_reader() {
        let source = include_str!("drops_service.rs");
        let start = source.find("pub async fn start_monitoring(").unwrap();
        let end = source[start..].find("pub async fn stop_monitoring(").unwrap();
        let body = &source[start..start + end];
        assert!(body.contains("watch_drops::inventory_newer_than("));
        assert!(!body.contains("\"operationName\": \"Inventory\""));
        assert!(body.contains("settle_unconfirmed("));
    }

    fn sample_inventory(total_campaigns: i32) -> InventoryResponse {
        InventoryResponse {
            items: Vec::new(),
            total_campaigns,
            active_campaigns: total_campaigns,
            upcoming_campaigns: 0,
            expired_campaigns: 0,
            completed_drops: Vec::new(),
        }
    }

    #[test]
    fn inventory_cache_fallback_returns_stale_snapshot_on_error_and_respects_account_and_ttl() {
        clear_inventory_cache();
        let epoch = DropsAuthService::token_epoch();
        let key_a = inventory_account_key("token-account-a");
        let key_b = inventory_account_key("token-account-b");
        let fetched_ms = Utc::now().timestamp_millis() - 5_000;
        store_inventory_cache(epoch, &key_a, fetched_ms, &sample_inventory(3));

        let (inv, stale) =
            fallback_inventory_on_error(Err(anyhow::anyhow!("service error")), epoch, &key_a)
                .expect("cached snapshot should satisfy fallback");
        assert!(stale);
        assert_eq!(inv.total_campaigns, 3);

        let (_, fetched_at) = cached_inventory_snapshot_for(epoch, &key_a).unwrap();
        assert_eq!(fetched_at.timestamp_millis(), fetched_ms);

        assert!(
            fallback_inventory_on_error(Err(anyhow::anyhow!("service error")), epoch, &key_b)
                .is_err()
        );
        assert!(
            fallback_inventory_on_error(Err(anyhow::anyhow!("service error")), epoch + 1, &key_a)
                .is_err()
        );

        let temp_path = std::env::temp_dir().join(format!(
            "streamnook-inv-cache-test-{}.json",
            Uuid::new_v4()
        ));
        let now_ms = Utc::now().timestamp_millis();
        save_cached_inventory_to(&temp_path, &key_a, now_ms - 60_000, &sample_inventory(7));
        let (from_disk, disk_at) = load_cached_inventory_from(&temp_path, &key_a, now_ms).unwrap();
        assert_eq!(from_disk.total_campaigns, 7);
        assert_eq!(disk_at.timestamp_millis(), now_ms - 60_000);
        assert!(load_cached_inventory_from(&temp_path, &key_b, now_ms).is_none());
        assert!(load_cached_inventory_from(
            &temp_path,
            &key_a,
            now_ms + INVENTORY_CACHE_MAX_AGE_MS
        )
        .is_none());
        let _ = std::fs::remove_file(&temp_path);

        store_inventory_cache(
            epoch,
            &key_a,
            now_ms - INVENTORY_CACHE_MAX_AGE_MS - 1,
            &sample_inventory(5),
        );
        assert!(cached_inventory_snapshot_for(epoch, &key_a).is_none());

        clear_inventory_cache();
        assert!(
            fallback_inventory_on_error(Err(anyhow::anyhow!("service error")), epoch, &key_a)
                .is_err()
        );
    }

    #[test]
    fn needs_link_drop_is_blocked_from_auto_claim() {
        let mut linked = sample_campaign_with_drop("d-linked", false);
        let mut unlinked = sample_campaign_with_drop("d-unlinked", true);
        let cached = Some((vec![linked.clone(), unlinked.clone()], Utc::now()));
        assert!(!is_drop_blocked_by_link(&cached, "d-linked"));
        assert!(is_drop_blocked_by_link(&cached, "d-unlinked"));
        assert!(!is_drop_blocked_by_link(&None, "d-unlinked"));
        linked.time_based_drops[0].needs_link = true;
        unlinked.time_based_drops[0].needs_link = false;
        let flipped = Some((vec![linked, unlinked], Utc::now()));
        assert!(is_drop_blocked_by_link(&flipped, "d-linked"));
        assert!(!is_drop_blocked_by_link(&flipped, "d-unlinked"));
    }

    fn sample_campaign_with_drop(drop_id: &str, needs_link: bool) -> DropCampaign {
        DropCampaign {
            id: format!("c-{drop_id}"),
            name: "Sample".into(),
            game_id: "g1".into(),
            game_name: "Game".into(),
            description: String::new(),
            image_url: String::new(),
            start_at: Utc::now(),
            end_at: Utc::now(),
            time_based_drops: vec![TimeBasedDrop {
                id: drop_id.into(),
                name: "Reward".into(),
                required_minutes_watched: 30,
                benefit_edges: Vec::new(),
                progress: None,
                is_collectible: true,
                required_subs: 0,
                required_days: 0,
                random_of: None,
                next_reward: None,
                needs_earlier: false,
                pool_rewards: Vec::new(),
                obtains_container: false,
                precondition_drops: Vec::new(),
                holds_container: false,
                needs_link,
            }],
            is_account_connected: !needs_link,
            allowed_channels: Vec::new(),
            is_acl_based: false,
            details_url: None,
            account_link: None,
            separate_progress: false,
            has_category: true,
            category_ids: Vec::new(),
            needs_link,
            link_prompt: None,
        }
    }
}
