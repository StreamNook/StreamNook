//! The Drops page's model: every active campaign joined with live progress and
//! the account's inventory, grouped by game, with what is claimable, in
//! progress, or already owned worked out once.
//!
//! This used to be built inside the React component, with the ownership rule
//! written twice (load and claim) and a nested progress lookup per drop. The
//! component now asks for the model and renders it; the one display ordering
//! that depends on live UI state (sort mode, favourites pin, the game being
//! collected right now) stays with the view.

use crate::commands::badges::{get_cached_global_badges, prefetch_global_badges};
use crate::models::drops::{
    CampaignStatus, CompletedDrop, DropCampaign, DropProgress, DropsStatistics, InventoryItem,
    InventoryResponse,
};
use serde::Serialize;
use std::collections::{HashMap, HashSet};
use std::path::PathBuf;
use std::sync::Mutex;
use std::time::{Duration, Instant};

/// Earned badge titles need a GQL round trip; they change when a badge is
/// earned, which the Drops page is not where you watch for.
const KNOWN_TITLES_TTL: Duration = Duration::from_secs(10 * 60);

static BADGE_TITLES: Mutex<Option<(Instant, BadgeTitles)>> = Mutex::new(None);

/// The last overview built, with the Drops token epoch it was built under. The
/// Drops page draws it the moment it opens and reads Twitch again behind it,
/// instead of a spinner for the whole read. A new or removed Drops token (a
/// sign-out, another account) changes the epoch, so another account's drops
/// are never shown.
static LAST: Mutex<Option<(u64, u64, sn_i18n::LocaleId, DropsOverview)>> = Mutex::new(None);

/// Numbers each build as it starts, so a slow build can't replace the model a
/// later one (a claim's rebuild) already kept.
static BUILDS: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(0);

/// The number for a build starting now; pass it to `remember`.
pub fn next_build() -> u64 {
    BUILDS.fetch_add(1, std::sync::atomic::Ordering::SeqCst) + 1
}

/// Keep `overview` as the one the Drops page opens on. `epoch` is the token
/// epoch read when its build STARTED, so a build that straddles a sign-out is
/// filed under the old token and never shown for the new one. A build that
/// started before the kept one (same token) is older news and is dropped.
pub fn remember(epoch: u64, build: u64, overview: &DropsOverview) {
    let locale = crate::services::i18n::locale();
    if let Ok(mut slot) = LAST.lock() {
        if slot.as_ref().is_some_and(|(e, b, l, _)| *e == epoch && *l == locale && *b > build) {
            return;
        }
        *slot = Some((epoch, build, locale, overview.clone()));
    }
}

/// The last overview built for the current Drops token, at any age. No lock on
/// the drops service and no network, so it answers at once. Any campaign whose
/// end time passed while cached is pruned before returning (SN-725).
pub fn last() -> Option<DropsOverview> {
    let epoch = crate::services::drops_auth_service::DropsAuthService::token_epoch();
    let locale = crate::services::i18n::locale();
    LAST.lock()
        .ok()?
        .as_ref()
        .filter(|(at, _, loc, _)| *at == epoch && *loc == locale)
        .map(|(_, _, _, overview)| {
            let mut snapshot = overview.clone();
            prune_expired_overview(&mut snapshot, chrono::Utc::now());
            snapshot
        })
}

fn prune_expired_overview(overview: &mut DropsOverview, now: chrono::DateTime<chrono::Utc>) {
    for game in &mut overview.games {
        let before = game.active_campaigns.len();
        game.active_campaigns.retain(|c| c.end_at >= now);
        if game.active_campaigns.len() != before {
            game.total_active_drops = game
                .active_campaigns
                .iter()
                .flat_map(|c| &c.time_based_drops)
                .filter(|d| crate::services::drops_service::is_earnable_drop(d))
                .count();
            game.drops_in_progress = game
                .active_campaigns
                .iter()
                .flat_map(|c| &c.time_based_drops)
                .filter(|d| {
                    !overview.locked_drops.contains_key(&d.id)
                        && d.progress
                            .as_ref()
                            .is_some_and(|p| !p.is_claimed && p.current_minutes_watched > 0)
                })
                .count();
            game.release_ms = game
                .active_campaigns
                .iter()
                .map(|c| c.start_at.timestamp_millis())
                .max()
                .unwrap_or(0);
        }
        for item in &mut game.inventory_items {
            if item.status != CampaignStatus::Expired && item.campaign.end_at < now {
                item.status = CampaignStatus::Expired;
            }
        }
    }
    overview.games.retain(|g| !g.active_campaigns.is_empty());
    for item in &mut overview.inventory_items {
        if item.status != CampaignStatus::Expired && item.campaign.end_at < now {
            item.status = CampaignStatus::Expired;
        }
    }
}

/// When a publisher ends a campaign early, Twitch drops it from the active
/// dashboard list while `Inventory.dropCampaignsInProgress` can still return it
/// with its original future `endAt` and no `EXPIRED` status. Whenever the live
/// standard campaign list succeeded (non-empty) and we know when it was fetched
/// (`Some(fetched_at)`), demote any standard inventory item marked Active whose
/// campaign id is absent from `campaigns` AND whose `start_at <= fetched_at`
/// (so a brand-new campaign that launched after a cached fetch is never falsely
/// marked expired, SN-725).
pub(crate) fn reconcile_inventory_against_active(
    inv: &mut InventoryResponse,
    campaigns: &[DropCampaign],
    campaigns_fetched_at: Option<chrono::DateTime<chrono::Utc>>,
) {
    let Some(fetched_at) = campaigns_fetched_at else {
        return;
    };
    let has_standard_campaigns = campaigns.iter().any(|c| !c.separate_progress);
    if !has_standard_campaigns {
        return;
    }
    let active_ids: HashSet<&str> = campaigns.iter().map(|c| c.id.as_str()).collect();
    let mut active = 0;
    let mut upcoming = 0;
    let mut expired = 0;
    for item in &mut inv.items {
        if !item.campaign.separate_progress
            && item.status == CampaignStatus::Active
            && item.campaign.start_at <= fetched_at
            && !active_ids.contains(item.campaign.id.as_str())
        {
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

/// Badge titles, lowercased: the ones this account has earned, and those plus
/// Twitch's global catalog.
#[derive(Debug, Clone, Default)]
pub struct BadgeTitles {
    pub earned: HashSet<String>,
    pub known: HashSet<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct DropGame {
    pub id: String,
    pub name: String,
    pub box_art_url: String,
    pub active_campaigns: Vec<DropCampaign>,
    pub total_active_drops: usize,
    pub drops_in_progress: usize,
    pub inventory_items: Vec<InventoryItem>,
    pub total_claimed: i32,
    /// Whether this game is being collected right now: decided by the view,
    /// which holds the live automation status.
    pub active: bool,
    pub has_claimable: bool,
    pub all_drops_claimed: bool,
    /// The newest campaign start among the active campaigns (epoch ms), the
    /// "newest / oldest" sort key.
    pub release_ms: i64,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum PartialCause {
    Inventory,
    Campaigns,
}

pub fn partial_cause(campaigns_ok: bool, inventory_ok: bool) -> Option<PartialCause> {
    match (campaigns_ok, inventory_ok) {
        (true, true) => None,
        (true, false) => Some(PartialCause::Inventory),
        (false, _) => Some(PartialCause::Campaigns),
    }
}

/// The answer for a read that came back incomplete: the last whole model
/// when there is one, else the model built from what arrived, marked with
/// what Twitch left out so the page can say so and read again.
pub fn for_incomplete_read(
    last: Option<DropsOverview>,
    campaigns_ok: bool,
    inventory_ok: bool,
    build: impl FnOnce() -> DropsOverview,
) -> DropsOverview {
    if let Some(last) = last {
        return last;
    }
    let mut built = build();
    built.partial = partial_cause(campaigns_ok, inventory_ok);
    built
}

#[derive(Debug, Clone, Serialize)]
pub struct DropsOverview {
    pub games: Vec<DropGame>,
    pub inventory_items: Vec<InventoryItem>,
    pub completed_drops: Vec<CompletedDrop>,
    pub statistics: Option<DropsStatistics>,
    pub progress: Vec<DropProgress>,
    /// Badge titles this account has earned, lowercased.
    pub earned_badge_titles: Vec<String>,
    /// Earned plus globally catalogued badge titles, lowercased: how the reward
    /// list tells a badge from an in-game item when both look alike.
    pub known_badge_titles: Vec<String>,
    /// Rewards this account cannot earn yet (an evolution stage whose earlier
    /// form is not held), by drop id, with what they need first ("Needs the
    /// Gastly badge first"). They count as neither in progress nor ready.
    pub locked_drops: HashMap<String, String>,
    /// The favourite games when this was built, so a page drawn from the kept
    /// model sorts favourites first before its settings read lands (the grid
    /// would otherwise reshuffle a moment after opening).
    pub favorite_games: Vec<String>,
    pub inventory_stale: bool,
    /// Set only on a read that came back incomplete with no earlier whole
    /// model to show: what Twitch left out. The page never keeps such a model.
    pub partial: Option<PartialCause>,
}

fn normalize(name: &str) -> String {
    name.trim().to_lowercase()
}

/// What the account already owns, from unambiguous sources only: the permanent
/// earned-drops list and any inventory drop explicitly flagged claimed. NOT
/// "claimed by index" or "100% watched", which over-matched in-progress drops.
struct Owned {
    drop_ids: HashSet<String>,
    benefit_ids: HashSet<String>,
    benefit_names: HashSet<String>,
}

impl Owned {
    fn from(inventory: Option<&InventoryResponse>) -> Self {
        let mut owned = Owned {
            drop_ids: HashSet::new(),
            benefit_ids: HashSet::new(),
            benefit_names: HashSet::new(),
        };
        let Some(inv) = inventory else { return owned };
        for d in &inv.completed_drops {
            owned.benefit_ids.insert(d.id.clone());
            let n = normalize(&d.name);
            if !n.is_empty() {
                owned.benefit_names.insert(n);
            }
        }
        for item in &inv.items {
            for drop in &item.campaign.time_based_drops {
                if drop.progress.as_ref().is_some_and(|p| p.is_claimed) {
                    owned.drop_ids.insert(drop.id.clone());
                    for b in &drop.benefit_edges {
                        owned.benefit_ids.insert(b.id.clone());
                        let n = normalize(&b.name);
                        if !n.is_empty() {
                            owned.benefit_names.insert(n);
                        }
                    }
                }
            }
        }
        owned
    }
}

/// Join campaigns, live progress and inventory into per-game rows.
///
/// `progress` is the live map (real-time); a drop missing from it falls back to
/// the matching inventory campaign's progress, then to what the campaign itself
/// carried.
pub fn build(
    campaigns: &[DropCampaign],
    progress: &[DropProgress],
    inventory: Option<&InventoryResponse>,
    known_badge_titles: &HashSet<String>,
) -> Vec<DropGame> {
    build_with_locked(campaigns, progress, inventory, known_badge_titles, &HashMap::new())
}

/// `build`, with the drops watching cannot move yet (`evolution::locked_stages`,
/// by drop id) left out of the in-progress and ready counts: Twitch reports a
/// locked evolution stage as in progress, but no watching earns it.
fn build_with_locked(
    campaigns: &[DropCampaign],
    progress: &[DropProgress],
    inventory: Option<&InventoryResponse>,
    known_badge_titles: &HashSet<String>,
    locked: &HashMap<String, String>,
) -> Vec<DropGame> {
    let live: HashMap<&str, &DropProgress> =
        progress.iter().map(|p| (p.drop_id.as_str(), p)).collect();
    let mut order: Vec<String> = Vec::new();
    let mut games: HashMap<String, DropGame> = HashMap::new();
    let mut game_for = |id: &str, name: &str, art: &str| -> String {
        if !games.contains_key(id) {
            order.push(id.to_string());
            games.insert(
                id.to_string(),
                DropGame {
                    id: id.to_string(),
                    name: name.to_string(),
                    box_art_url: art.to_string(),
                    active_campaigns: Vec::new(),
                    total_active_drops: 0,
                    drops_in_progress: 0,
                    inventory_items: Vec::new(),
                    total_claimed: 0,
                    active: false,
                    has_claimable: false,
                    all_drops_claimed: false,
                    release_ms: 0,
                },
            );
        }
        id.to_string()
    };
    let mut entries: Vec<(String, DropCampaign)> = Vec::new();
    let mut inventory_rows: Vec<(String, InventoryItem)> = Vec::new();

    for campaign in campaigns {
        let inventory_campaign = inventory.and_then(|inv| {
            inv.items
                .iter()
                .find(|it| it.campaign.id == campaign.id || it.campaign.name == campaign.name)
        });
        let mut merged = campaign.clone();
        for drop in &mut merged.time_based_drops {
            let from_inventory = || {
                inventory_campaign
                    .and_then(|it| it.campaign.time_based_drops.iter().find(|d| d.id == drop.id))
                    .and_then(|d| d.progress.clone())
            };
            let chosen = live.get(drop.id.as_str()).map(|p| (*p).clone()).or_else(from_inventory);
            if chosen.is_some() {
                drop.progress = chosen;
            }
        }
        let key = game_for(&campaign.game_id, &campaign.game_name, &campaign.image_url);
        entries.push((key, merged));
    }
    if let Some(inv) = inventory {
        for item in &inv.items {
            let (id_source, display_name) = if item.campaign.game_name.is_empty() {
                ("Unknown Game", crate::services::i18n::t("rs-drops-overview-unknown-game"))
            } else {
                (item.campaign.game_name.as_str(), item.campaign.game_name.clone())
            };
            let id = if item.campaign.game_id.is_empty() {
                format!("generated-{}", id_source.to_lowercase().split_whitespace().collect::<Vec<_>>().join("-"))
            } else {
                item.campaign.game_id.clone()
            };
            let key = game_for(&id, &display_name, &item.campaign.image_url);
            inventory_rows.push((key, item.clone()));
        }
    }

    let owned = Owned::from(inventory);
    let owned_by_name = |name: &str| {
        let n = normalize(name);
        !n.is_empty() && owned.benefit_names.contains(&n) && known_badge_titles.contains(&n)
    };

    for (key, campaign) in entries {
        let game = games.get_mut(&key).expect("created above");
        game.total_active_drops += campaign
            .time_based_drops
            .iter()
            .filter(|d| crate::services::drops_service::is_earnable_drop(d))
            .count();
        game.release_ms = game.release_ms.max(campaign.start_at.timestamp_millis());
        for drop in campaign.time_based_drops.iter().filter(|d| !locked.contains_key(&d.id)) {
            if let Some(p) = &drop.progress {
                if !p.is_claimed && p.current_minutes_watched > 0 {
                    game.drops_in_progress += 1;
                }
            }
        }
        game.active_campaigns.push(campaign);
    }
    for (key, item) in inventory_rows {
        let game = games.get_mut(&key).expect("created above");
        game.total_claimed += item.claimed_drops;
        game.inventory_items.push(item);
    }

    for game in games.values_mut() {
        let mut total = 0;
        let mut owned_count = 0;
        for drop in game
            .active_campaigns
            .iter()
            .flat_map(|c| &c.time_based_drops)
            .filter(|d| crate::services::drops_service::is_earnable_drop(d))
        {
            total += 1;
            let p = drop.progress.as_ref();
            let watching = p.is_some_and(|p| p.current_minutes_watched > 0 || p.is_claimed);
            // A drop flagged claimed is a proven claim of THIS instance (reissues
            // mint new drop ids), so it counts even with stale watch minutes.
            // Benefit id/name matching only counts when the drop is not itself
            // being collected; a held BADGE (by name) cannot be re-earned, but a
            // consumable reissued under a new campaign can.
            let is_owned = p.is_some_and(|p| p.is_claimed)
                || owned.drop_ids.contains(&drop.id)
                || (!watching
                    && drop
                        .benefit_edges
                        .iter()
                        .any(|b| owned.benefit_ids.contains(&b.id) || owned_by_name(&b.name)));
            if is_owned {
                owned_count += 1;
            } else if !locked.contains_key(&drop.id) && !drop.needs_link && p.is_some_and(|p| {
                p.required_minutes_watched > 0 && p.current_minutes_watched >= p.required_minutes_watched
            }) {
                game.has_claimable = true;
            }
        }
        game.all_drops_claimed = total > 0 && owned_count == total;
    }

    // Only games with a running campaign are actionable here; games known only
    // from earned inventory live in the Inventory tab.
    order
        .into_iter()
        .filter_map(|id| games.remove(&id))
        .filter(|g| !g.active_campaigns.is_empty())
        .collect()
}

/// Earned badge titles for the signed-in account, and those plus Twitch's
/// global badge catalog. Cached; an empty answer on failure is not cached.
pub async fn badge_titles() -> BadgeTitles {
    if let Ok(slot) = BADGE_TITLES.lock() {
        if let Some((at, titles)) = slot.as_ref() {
            if at.elapsed() < KNOWN_TITLES_TTL {
                return titles.clone();
            }
        }
    }
    let mut earned = HashSet::new();
    if let Ok(me) = crate::services::twitch_service::TwitchService::get_user_info().await {
        if let Ok(badges) = crate::commands::badge_service::get_user_badges_with_earned_unified(
            me.id.clone(),
            me.login.clone(),
            me.id,
            me.login,
        )
        .await
        {
            for b in badges.earned_badges.iter().chain(&badges.third_party_badges) {
                let t = normalize(&b.badge_info.title);
                if !t.is_empty() {
                    earned.insert(t);
                }
            }
        }
    }
    let mut global = get_cached_global_badges().await.ok().flatten();
    if global.is_none() {
        let _ = prefetch_global_badges().await;
        global = get_cached_global_badges().await.ok().flatten();
    }
    let mut known = earned.clone();
    for set in global.iter().flat_map(|g| &g.data) {
        for v in &set.versions {
            let t = normalize(&v.title);
            if !t.is_empty() {
                known.insert(t);
            }
        }
    }
    let titles = BadgeTitles { earned, known };
    if !titles.known.is_empty() {
        if let Ok(mut slot) = BADGE_TITLES.lock() {
            *slot = Some((Instant::now(), titles.clone()));
        }
    }
    titles
}

// ---- New campaigns in favourite games --------------------------------------

/// One favourite game that gained campaigns since the last look.
#[derive(Debug, Clone, Serialize, PartialEq)]
pub struct NewFavoriteDrops {
    pub game_name: String,
    pub game_image: String,
    pub new_count: usize,
    pub campaign_names: Vec<String>,
}

type SeenCampaigns = HashMap<String, Vec<String>>;

/// Compare favourite games' campaigns with what was seen last time. Returns the
/// games with new campaigns and the record to keep. `seen` of None means there
/// is no record yet, so this look only seeds it: without that, the first run
/// would announce every running campaign as new.
pub fn diff_favorite_campaigns(
    games: &[DropGame],
    favorites: &[String],
    seen: Option<&SeenCampaigns>,
) -> (Vec<NewFavoriteDrops>, SeenCampaigns) {
    let favorites: HashSet<String> = favorites.iter().map(|f| f.to_lowercase()).collect();
    let mut next = SeenCampaigns::new();
    let mut found = Vec::new();
    for game in games {
        let key = game.name.to_lowercase();
        if !favorites.contains(&key) {
            continue;
        }
        let ids: Vec<String> = game.active_campaigns.iter().map(|c| c.id.clone()).collect();
        if let Some(seen) = seen {
            let before = seen.get(&key).map(Vec::as_slice).unwrap_or_default();
            let new: Vec<&DropCampaign> =
                game.active_campaigns.iter().filter(|c| !before.contains(&c.id)).collect();
            if !new.is_empty() {
                found.push(NewFavoriteDrops {
                    game_name: game.name.clone(),
                    game_image: game.box_art_url.clone(),
                    new_count: new.len(),
                    campaign_names: new.iter().map(|c| c.name.clone()).collect(),
                });
            }
        }
        next.insert(key, ids);
    }
    (found, next)
}

fn seen_path(app: &crate::rt::AppHandle) -> Option<PathBuf> {
    use tauri::Manager;
    app.path()
        .app_data_dir()
        .ok()
        .map(|d| d.join("favorite_drop_campaigns.json"))
}

/// The campaigns the Emote drops alert announces itself, by game, so the
/// favorite-games alert never announces the same campaign twice.
fn announced_as_emote_drops(app: &crate::rt::AppHandle, games: &[DropGame]) -> SeenCampaigns {
    use tauri::Manager;
    let mut out = SeenCampaigns::new();
    let floor = app.try_state::<crate::models::settings::AppState>().and_then(|state| {
        let s = state.settings.lock().unwrap_or_else(|e| e.into_inner());
        s.emote_drops_on().then_some(s.emote_drops_enabled_at_ms).flatten()
    });
    let Some(floor) = floor else { return out };
    let now = chrono::Utc::now().timestamp_millis();
    for game in games {
        let covered = crate::services::emote_standing::emote_campaigns(&game.active_campaigns, now);
        let ids: Vec<String> = covered
            .into_iter()
            .filter(|c| crate::services::emote_alerts::announces_as_new(c.start_ms, floor, now))
            .map(|c| c.id)
            .collect();
        if !ids.is_empty() {
            out.insert(game.name.to_lowercase(), ids);
        }
    }
    out
}

/// Announce new campaigns in favourite games (`new-favorite-drops`, one event
/// per game), and remember what was seen.
pub fn announce_new_favorite_campaigns(
    app: &crate::rt::AppHandle,
    games: &[DropGame],
    favorites: &[String],
    enabled: bool,
) {
    use tauri::Emitter;
    let Some(path) = seen_path(app) else { return };
    let seen: Option<SeenCampaigns> = std::fs::read_to_string(&path)
        .ok()
        .and_then(|s| serde_json::from_str(&s).ok());
    let seen = seen.map(|mut s| {
        for (game, ids) in announced_as_emote_drops(app, games) {
            s.entry(game).or_default().extend(ids);
        }
        s
    });
    let (found, next) = diff_favorite_campaigns(games, favorites, seen.as_ref());
    if enabled {
        for game in &found {
            let _ = app.emit("new-favorite-drops", game);
        }
    }
    if let Ok(json) = serde_json::to_string(&next) {
        let _ = std::fs::write(path, json);
    }
}

/// Letters and digits only, lowercased, so a badge's set id ("wsci-2026"), its
/// title ("WSCI 2026") and its campaign's name compare equal.
pub(crate) fn badge_key(name: &str) -> String {
    name.chars()
        .filter(|c| c.is_alphanumeric())
        .flat_map(char::to_lowercase)
        .collect()
}

/// A badge reward's name without the "Chat Badge" / "Badge" Twitch appends
/// ("WSCI Chat Badge" names the WSCI badge).
pub(crate) fn badge_reward_key(name: &str) -> String {
    let lower = name.trim().to_lowercase();
    let stem = lower
        .strip_suffix("chat badge")
        .or_else(|| lower.strip_suffix("badge"))
        .unwrap_or(&lower);
    badge_key(stem)
}

/// A badge reward's name as comparable words, without a leading channel handle
/// or the "Chat Badge" / "Badge" Twitch appends: "/dnd d20 Badge" names the d20
/// badge earned on dnd.
fn badge_reward_words(name: &str) -> Vec<String> {
    let mut words: Vec<String> = name.split_whitespace().map(str::to_lowercase).collect();
    if words.len() > 1 && words[0].starts_with('/') {
        words.remove(0);
    }
    if words.len() > 1 && words.last().map(String::as_str) == Some("badge") {
        words.pop();
        if words.len() > 1 && words.last().map(String::as_str) == Some("chat") {
            words.pop();
        }
    }
    words.iter().map(|w| badge_key(w)).filter(|w| !w.is_empty()).collect()
}

/// The tier of a campaign that awards a badge: the one whose reward is named
/// for the title, else the first that awards any badge.
pub fn badge_tier_for<'a>(
    campaign: &'a DropCampaign,
    title: Option<&str>,
) -> Option<&'a crate::models::drops::TimeBasedDrop> {
    let awards = |d: &&'a crate::models::drops::TimeBasedDrop| {
        d.benefit_edges.iter().any(|b| b.distribution_type.as_deref() == Some("BADGE"))
    };
    let want = title.map(badge_key).filter(|k| !k.is_empty());
    let named = want.and_then(|key| {
        campaign.time_based_drops.iter().filter(awards).find(|d| {
            d.benefit_edges.iter().any(|b| {
                badge_reward_key(&b.name) == key || badge_reward_words(&b.name).concat() == key
            })
        })
    });
    named.or_else(|| campaign.time_based_drops.iter().find(awards))
}

/// The active campaign that awards a badge. Only a campaign that hands out a
/// chat badge qualifies, and it is matched by its own name or its badge
/// reward's name against the badge's title, then against its set id. The
/// title goes first because tiers of one set (EWC) are separate campaigns that
/// share the set id.
///
/// Last, a reward named for its event as well as its badge ("D&D Ampersand
/// Badge" awards Ampersand): the title's words end the reward's name. Taken
/// only when a single campaign ends that way, so a one-word title such as
/// "Gold" never picks one event out of several.
pub fn campaign_for_badge<'a>(
    campaigns: &'a [DropCampaign],
    set_id: &str,
    title: Option<&str>,
) -> Option<&'a DropCampaign> {
    let awards_badge = |c: &DropCampaign| {
        c.time_based_drops
            .iter()
            .flat_map(|d| &d.benefit_edges)
            .any(|b| b.distribution_type.as_deref() == Some("BADGE"))
    };
    let rewards = |c: &'a DropCampaign| {
        c.time_based_drops
            .iter()
            .flat_map(|d| &d.benefit_edges)
            .filter(|b| b.distribution_type.as_deref() == Some("BADGE"))
    };
    let names = |c: &'a DropCampaign| {
        let mut keys = vec![badge_key(&c.name)];
        for b in rewards(c) {
            keys.push(badge_reward_key(&b.name));
            keys.push(badge_reward_words(&b.name).concat());
        }
        keys
    };
    let exact = [title.map(badge_key), Some(badge_key(set_id))]
        .into_iter()
        .flatten()
        .filter(|k| !k.is_empty())
        .find_map(|key| {
            campaigns
                .iter()
                .filter(|c| awards_badge(c))
                .find(|c| names(c).contains(&key))
        });
    if exact.is_some() {
        return exact;
    }

    let title_words: Vec<String> = title
        .unwrap_or_default()
        .split_whitespace()
        .map(badge_key)
        .filter(|w| !w.is_empty())
        .collect();
    if title_words.is_empty() {
        return None;
    }
    let mut ends_with_title = campaigns.iter().filter(|c| {
        rewards(c).any(|b| {
            let words = badge_reward_words(&b.name);
            words.len() > title_words.len() && words.ends_with(&title_words)
        })
    });
    let only = ends_with_title.next()?;
    ends_with_title.next().is_none().then_some(only)
}

/// The campaign, and its tier, whose untyped reward is the badge itself, by
/// exact name. Twitch's reward-campaign list (the Poké Balls, the Apple TV
/// badges) carries no distribution type, so `campaign_for_badge` never sees
/// it; a pool's rewards there are named as the badge is ("Pichu"). Exact names
/// only: an in-game item is typed, and a near name is no evidence.
pub fn untyped_reward_for<'a>(
    campaigns: &'a [DropCampaign],
    title: &str,
) -> Option<(&'a DropCampaign, &'a crate::models::drops::TimeBasedDrop)> {
    let key = badge_key(title);
    if key.is_empty() {
        return None;
    }
    campaigns.iter().find_map(|c| {
        c.time_based_drops
            .iter()
            .find(|d| {
                d.benefit_edges
                    .iter()
                    .any(|b| b.distribution_type.is_none() && badge_reward_key(&b.name) == key)
            })
            .map(|d| (c, d))
    })
}

pub fn overview(
    campaigns: &[DropCampaign],
    progress: Vec<DropProgress>,
    inventory: Option<InventoryResponse>,
    statistics: Option<DropsStatistics>,
    titles: BadgeTitles,
    locked: &HashMap<String, String>,
) -> DropsOverview {
    overview_with_campaigns_fetched_at(campaigns, None, progress, inventory, statistics, titles, locked)
}

pub fn overview_with_campaigns_fetched_at(
    campaigns: &[DropCampaign],
    campaigns_fetched_at: Option<chrono::DateTime<chrono::Utc>>,
    progress: Vec<DropProgress>,
    inventory: Option<InventoryResponse>,
    statistics: Option<DropsStatistics>,
    titles: BadgeTitles,
    locked: &HashMap<String, String>,
) -> DropsOverview {
    // The campaign list read beside this inventory has run by now, so every
    // link it saw (expired campaigns too) is known.
    let mut inventory = inventory;
    if let Some(inv) = inventory.as_mut() {
        crate::services::drops_service::fill_account_links(&mut inv.items);
        reconcile_inventory_against_active(inv, campaigns, campaigns_fetched_at);
    }
    // Chained drops whose earlier drops are not claimed yet are out of reach too.
    let claimed: HashSet<String> = progress.iter().filter(|p| p.is_claimed).map(|p| p.drop_id.clone()).collect();
    let locked = &crate::services::evolution::with_chains(locked.clone(), campaigns, &claimed);
    let games = build_with_locked(campaigns, &progress, inventory.as_ref(), &titles.known, locked);
    // Only rewards the page lists, each with the words it shows.
    let locked_drops = games
        .iter()
        .flat_map(|g| &g.active_campaigns)
        .flat_map(|c| &c.time_based_drops)
        .filter_map(|d| locked.get(&d.id).map(|words| (d.id.clone(), words.clone())))
        .collect();
    let (inventory_items, completed_drops) = inventory
        .map(|inv| (inv.items, inv.completed_drops))
        .unwrap_or_default();
    let sorted = |set: HashSet<String>| {
        let mut v: Vec<String> = set.into_iter().collect();
        v.sort();
        v
    };
    DropsOverview {
        games,
        inventory_items,
        completed_drops,
        statistics,
        progress,
        earned_badge_titles: sorted(titles.earned),
        known_badge_titles: sorted(titles.known),
        locked_drops,
        favorite_games: Vec::new(),
        inventory_stale: false,
        partial: None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::drops::{CampaignStatus, DropBenefit, TimeBasedDrop};
    use chrono::{TimeZone, Utc};

    fn progress(drop_id: &str, cur: i32, req: i32, claimed: bool) -> DropProgress {
        DropProgress {
            campaign_id: "c".into(),
            drop_id: drop_id.into(),
            current_minutes_watched: cur,
            required_minutes_watched: req,
            is_claimed: claimed,
            last_updated: Utc::now(),
            drop_instance_id: None,
            twitch_progress: None,
        }
    }

    fn drop(id: &str, req: i32, benefit: &str) -> TimeBasedDrop {
        TimeBasedDrop {
            id: id.into(),
            name: id.into(),
            required_minutes_watched: req,
            benefit_edges: vec![DropBenefit {
                id: format!("b-{benefit}"),
                name: benefit.into(),
                image_url: String::new(),
                distribution_type: None,
            }],
            progress: None,
            is_collectible: req > 0,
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
    }

    fn campaign(id: &str, game: &str, start_day: u32, drops: Vec<TimeBasedDrop>) -> DropCampaign {
        DropCampaign {
            id: id.into(),
            name: format!("campaign {id}"),
            game_id: format!("g-{game}"),
            game_name: game.into(),
            description: String::new(),
            image_url: format!("art-{game}"),
            start_at: Utc.with_ymd_and_hms(2026, 9, start_day, 0, 0, 0).unwrap(),
            end_at: Utc.with_ymd_and_hms(2026, 10, 1, 0, 0, 0).unwrap(),
            time_based_drops: drops,
            is_account_connected: true,
            allowed_channels: vec![],
            is_acl_based: false,
            details_url: None,
            account_link: None,
            separate_progress: false,
            has_category: true,
            category_ids: Vec::new(),
            needs_link: false,
            link_prompt: None,
        }
    }

    fn inventory(items: Vec<InventoryItem>, completed: Vec<(&str, &str)>) -> InventoryResponse {
        InventoryResponse {
            items,
            total_campaigns: 0,
            active_campaigns: 0,
            upcoming_campaigns: 0,
            expired_campaigns: 0,
            completed_drops: completed
                .into_iter()
                .map(|(id, name)| CompletedDrop {
                    id: id.into(),
                    name: name.into(),
                    image_url: String::new(),
                    game_name: None,
                    is_connected: true,
                    required_account_link: None,
                    last_awarded_at: Utc::now(),
                    total_count: 1,
                })
                .collect(),
        }
    }

    fn item(c: DropCampaign, claimed: i32) -> InventoryItem {
        InventoryItem {
            campaign: c,
            status: CampaignStatus::Active,
            progress_percentage: 0.0,
            total_drops: 0,
            claimed_drops: claimed,
            drops_in_progress: 0,
        }
    }

    #[test]
    fn an_unlinked_inventory_campaign_gets_the_link_the_list_saw_even_when_expired() {
        crate::services::drops_service::remember_account_link("acct-expired", "https://publisher.example/link");
        crate::services::drops_service::remember_account_link("acct-linked", "https://publisher.example/other");
        let mut needs = campaign("acct-expired", "cod", 1, vec![]);
        needs.is_account_connected = false;
        let mut linked = campaign("acct-linked", "cod", 1, vec![]);
        linked.is_account_connected = true;
        // A badge campaign also reports not connected, but Twitch names no link for it.
        let mut badge = campaign("acct-badge", "event", 1, vec![]);
        badge.is_account_connected = false;
        let mut expired = item(needs, 0);
        expired.status = CampaignStatus::Expired;
        let inv = inventory(vec![expired, item(linked, 0), item(badge, 0)], vec![]);

        let view = overview(&[], vec![], Some(inv), None, BadgeTitles::default(), &HashMap::new());
        let link = |id: &str| view.inventory_items.iter().find(|i| i.campaign.id == id).unwrap().campaign.account_link.clone();
        assert_eq!(link("acct-expired").as_deref(), Some("https://publisher.example/link"));
        assert_eq!(link("acct-linked"), None, "a connected campaign needs no Connect");
        assert_eq!(link("acct-badge"), None);
    }

    fn blank() -> DropsOverview {
        overview(&[], vec![], None, None, BadgeTitles::default(), &HashMap::new())
    }

    #[test]
    fn partial_names_what_twitch_left_out_and_both_failing_reads_as_campaigns() {
        assert_eq!(partial_cause(true, true), None);
        assert_eq!(partial_cause(true, false), Some(PartialCause::Inventory));
        assert_eq!(partial_cause(false, true), Some(PartialCause::Campaigns));
        assert_eq!(partial_cause(false, false), Some(PartialCause::Campaigns));
    }

    #[test]
    fn partial_is_set_only_when_no_earlier_whole_model_exists() {
        let fresh = for_incomplete_read(None, true, false, blank);
        assert_eq!(fresh.partial, Some(PartialCause::Inventory));

        let mut kept = blank();
        kept.earned_badge_titles = vec!["kept".to_string()];
        let answered = for_incomplete_read(Some(kept), false, false, || {
            panic!("a kept model is returned without building another")
        });
        assert_eq!(answered.partial, None);
        assert_eq!(answered.earned_badge_titles, vec!["kept".to_string()]);
    }

    #[test]
    fn the_kept_model_is_the_latest_build_for_this_drops_sign_in_only() {
        let named = |title: &str| {
            let mut o = overview(&[], vec![], None, None, BadgeTitles::default(), &HashMap::new());
            o.earned_badge_titles = vec![title.to_string()];
            o
        };
        let shown = || last().map(|o| o.earned_badge_titles[0].clone());
        let epoch = crate::services::drops_auth_service::DropsAuthService::token_epoch();
        let (slow, claim) = (next_build(), next_build());

        remember(epoch, claim, &named("after claim"));
        remember(epoch, slow, &named("slow refresh"));
        assert_eq!(shown().as_deref(), Some("after claim"), "a build that started earlier never replaces a later one");

        remember(epoch, next_build(), &named("next open"));
        assert_eq!(shown().as_deref(), Some("next open"));

        remember(epoch + 1, next_build(), &named("other account"));
        assert_eq!(shown(), None, "a model built under another Drops token is never shown");
    }

    #[test]
    fn groups_campaigns_by_game_and_merges_live_progress() {
        let campaigns = vec![
            campaign("1", "Rust", 1, vec![drop("d1", 60, "hat"), drop("d2", 120, "cape")]),
            campaign("2", "Rust", 5, vec![drop("d3", 60, "boots")]),
            campaign("3", "Other", 2, vec![drop("d4", 30, "skin")]),
        ];
        let live = vec![progress("d1", 60, 60, false), progress("d2", 10, 120, false)];
        let games = build(&campaigns, &live, None, &HashSet::new());
        assert_eq!(games.len(), 2);
        let rust = &games[0];
        assert_eq!((rust.name.as_str(), rust.total_active_drops), ("Rust", 3));
        assert_eq!(rust.drops_in_progress, 2);
        assert!(rust.has_claimable);
        assert!(!rust.all_drops_claimed);
        assert_eq!(rust.release_ms, Utc.with_ymd_and_hms(2026, 9, 5, 0, 0, 0).unwrap().timestamp_millis());
        assert_eq!(rust.active_campaigns[0].time_based_drops[1].progress.as_ref().unwrap().current_minutes_watched, 10);
    }

    #[test]
    fn a_zero_minute_drop_is_never_claimable_by_watching() {
        let campaigns = vec![campaign("1", "Rust", 1, vec![drop("d1", 0, "event")])];
        let games = build(&campaigns, &[progress("d1", 0, 0, false)], None, &HashSet::new());
        assert!(!games[0].has_claimable);
    }

    #[test]
    fn a_chained_drop_is_out_of_reach_until_the_one_before_is_claimed() {
        // Twitch's preconditionDrops: the second reward counts only once the
        // first is claimed, so its minutes in the campaign clock mean nothing.
        let mut second = drop("b", 60, "Gold Chain");
        second.precondition_drops = vec!["a".to_string()];
        let campaigns = vec![campaign("1", "Game", 1, vec![drop("a", 60, "Silver Chain"), second])];
        let live = vec![progress("a", 60, 60, false), progress("b", 60, 60, false)];
        let o = overview(&campaigns, live, None, None, BadgeTitles::default(), &HashMap::new());
        assert_eq!(
            o.locked_drops,
            HashMap::from([("b".to_string(), "Needs Silver Chain first".to_string())])
        );
        // The first one claimed: the second is earnable like any drop.
        let live = vec![progress("a", 60, 60, true), progress("b", 0, 60, false)];
        let o = overview(&campaigns, live, None, None, BadgeTitles::default(), &HashMap::new());
        assert!(o.locked_drops.is_empty());
        // A precondition the campaign does not list is left to Twitch.
        let mut orphan = drop("c", 60, "Bronze Chain");
        orphan.precondition_drops = vec!["elsewhere".to_string()];
        let lone = vec![campaign("2", "Game", 1, vec![orphan])];
        let o = overview(&lone, vec![], None, None, BadgeTitles::default(), &HashMap::new());
        assert!(o.locked_drops.is_empty());
    }

    #[test]
    fn two_unclaimed_preconditions_read_as_the_earlier_rewards() {
        assert_eq!(
            crate::services::evolution::needs_first_words(&["A".to_string(), "B".to_string()]),
            "Needs the earlier rewards first"
        );
    }

    #[test]
    fn the_overview_carries_locked_stages_and_counts_them_nowhere() {
        // Twitch reports Gengar in progress and fully watched, but Gastly is not held.
        let campaigns = vec![campaign("1", "Pokemon", 1, vec![drop("ball", 60, "Poke Ball"), drop("gengar", 60, "Gengar")])];
        let live = vec![progress("ball", 10, 60, false), progress("gengar", 60, 60, false)];
        let locked = HashMap::from([
            ("gengar".to_string(), "Needs the Gastly badge first".to_string()),
            ("elsewhere".to_string(), "Needs the Ralts badge first".to_string()),
        ]);
        let o = overview(&campaigns, live, None, None, BadgeTitles::default(), &locked);
        assert_eq!(
            o.locked_drops,
            HashMap::from([("gengar".to_string(), "Needs the Gastly badge first".to_string())])
        );
        assert_eq!(o.games[0].drops_in_progress, 1);
        assert!(!o.games[0].has_claimable);
        let free = overview(&campaigns, vec![progress("gengar", 60, 60, false)], None, None, BadgeTitles::default(), &HashMap::new());
        assert!(free.locked_drops.is_empty());
        assert!(free.games[0].has_claimable);
    }

    #[test]
    fn inventory_progress_fills_a_drop_the_live_map_lacks() {
        let mut inv_campaign = campaign("1", "Rust", 1, vec![drop("d1", 60, "hat")]);
        inv_campaign.time_based_drops[0].progress = Some(progress("d1", 30, 60, false));
        let inv = inventory(vec![item(inv_campaign, 0)], vec![]);
        let games = build(&[campaign("1", "Rust", 1, vec![drop("d1", 60, "hat")])], &[], Some(&inv), &HashSet::new());
        assert_eq!(games[0].drops_in_progress, 1);
    }

    #[test]
    fn ownership_counts_claims_benefit_ids_and_badge_names() {
        let campaigns = vec![campaign(
            "1",
            "Rust",
            1,
            vec![drop("d1", 60, "hat"), drop("d2", 60, "Cool Badge"), drop("d3", 60, "potion")],
        )];
        let inv = inventory(vec![], vec![("b-hat", "hat"), ("other-id", "cool badge"), ("x", "potion")]);
        let known = HashSet::from(["cool badge".to_string()]);
        let games = build(&campaigns, &[], Some(&inv), &known);
        // hat by benefit id, the badge by name (it is a known badge), and the
        // potion by id only; a consumable is not owned just by sharing a name.
        assert!(!games[0].all_drops_claimed);
        let with_potion = inventory(vec![], vec![("b-hat", "hat"), ("other-id", "cool badge"), ("b-potion", "potion")]);
        assert!(build(&campaigns, &[], Some(&with_potion), &known)[0].all_drops_claimed);
    }

    #[test]
    fn a_drop_being_collected_is_not_owned_by_benefit() {
        let campaigns = vec![campaign("1", "Rust", 1, vec![drop("d1", 60, "hat")])];
        let inv = inventory(vec![], vec![("b-hat", "hat")]);
        let games = build(&campaigns, &[progress("d1", 20, 60, false)], Some(&inv), &HashSet::new());
        assert!(!games[0].all_drops_claimed);
        let claimed = build(&campaigns, &[progress("d1", 20, 60, true)], Some(&inv), &HashSet::new());
        assert!(claimed[0].all_drops_claimed);
    }

    #[test]
    fn inventory_only_games_are_left_to_the_inventory_tab() {
        let inv = inventory(vec![item(campaign("9", "Old", 1, vec![]), 3)], vec![]);
        let games = build(&[campaign("1", "Rust", 1, vec![drop("d1", 60, "hat")])], &[], Some(&inv), &HashSet::new());
        assert_eq!(games.len(), 1);
        let same_game_inv = inventory(vec![item(campaign("8", "Rust", 1, vec![]), 2)], vec![]);
        let games = build(&[campaign("1", "Rust", 1, vec![drop("d1", 60, "hat")])], &[], Some(&same_game_inv), &HashSet::new());
        assert_eq!(games[0].total_claimed, 2);
    }

    #[test]
    fn favorite_diff_seeds_silently_then_reports_only_new_campaigns() {
        let games = build(
            &[campaign("1", "Rust", 1, vec![]), campaign("2", "Other", 1, vec![])],
            &[],
            None,
            &HashSet::new(),
        );
        // The empty-drop campaigns keep the games listed.
        assert_eq!(games.len(), 2);
        let favorites = vec!["rust".to_string()];
        let (first, seen) = diff_favorite_campaigns(&games, &favorites, None);
        assert!(first.is_empty());
        assert_eq!(seen.get("rust").unwrap(), &vec!["1".to_string()]);

        let more = build(
            &[campaign("1", "Rust", 1, vec![]), campaign("3", "Rust", 2, vec![])],
            &[],
            None,
            &HashSet::new(),
        );
        let (found, _) = diff_favorite_campaigns(&more, &favorites, Some(&seen));
        assert_eq!(found.len(), 1);
        assert_eq!(found[0].new_count, 1);
        assert_eq!(found[0].campaign_names, vec!["campaign 3".to_string()]);
    }

    fn badge_campaign(id: &str, name: &str, reward: &str, kind: Option<&str>) -> DropCampaign {
        let mut d = drop(&format!("d-{id}"), 0, reward);
        d.required_subs = 1;
        d.benefit_edges[0].distribution_type = kind.map(str::to_string);
        DropCampaign { name: name.into(), ..campaign(id, "League of Legends", 19, vec![d]) }
    }

    #[test]
    fn a_badge_finds_its_campaign_by_set_id_title_or_reward_name() {
        let campaigns = vec![
            badge_campaign("item", "WSCI 2026", "Love, Sera", Some("DIRECT_ENTITLEMENT")),
            badge_campaign("wsci", "WSCI 2026", "WSCI Chat Badge", Some("BADGE")),
            badge_campaign("other", "Split 3", "Mouse Badge", Some("BADGE")),
        ];
        // The in-game item campaign shares the name but awards no badge.
        let by_set = campaign_for_badge(&campaigns, "wsci-2026", None).unwrap();
        assert_eq!(by_set.id, "wsci");
        let by_title = campaign_for_badge(&campaigns, "unrelated", Some("WSCI 2026")).unwrap();
        assert_eq!(by_title.id, "wsci");
        let by_reward = campaign_for_badge(&campaigns, "mouse", Some("Mouse")).unwrap();
        assert_eq!(by_reward.id, "other");
        assert!(campaign_for_badge(&campaigns, "glhf-pledge", Some("GLHF Pledge")).is_none());
    }

    #[test]
    fn the_title_wins_over_a_set_id_tiers_share() {
        let campaigns = vec![
            badge_campaign("t1", "EWC Tier 1", "EWC 2026", Some("BADGE")),
            badge_campaign("t3", "EWC Tier 3", "EWC Tier 3 Badge", Some("BADGE")),
        ];
        let tier = campaign_for_badge(&campaigns, "ewc-2026", Some("EWC Tier 3")).unwrap();
        assert_eq!(tier.id, "t3");
    }

    #[test]
    fn a_reward_named_with_its_channel_or_event_still_finds_the_badge() {
        let campaigns = vec![
            badge_campaign("d20", "/dnd d20 Badge", "/dnd d20 Badge", Some("BADGE")),
            badge_campaign("amp", "D&D Ampersand Badge", "D&D Ampersand Badge", Some("BADGE")),
        ];
        assert_eq!(campaign_for_badge(&campaigns, "d20", Some("d20")).unwrap().id, "d20");
        assert_eq!(
            campaign_for_badge(&campaigns, "ampersand", Some("Ampersand")).unwrap().id,
            "amp"
        );
    }

    #[test]
    fn a_title_ending_two_rewards_matches_neither() {
        let campaigns = vec![
            badge_campaign("a", "Spring Cup", "Spring Cup Gold Badge", Some("BADGE")),
            badge_campaign("b", "Fall Cup", "Fall Cup Gold Badge", Some("BADGE")),
        ];
        assert!(campaign_for_badge(&campaigns, "gold", Some("Gold")).is_none());
    }

    #[test]
    fn a_reward_list_badge_is_found_by_its_exact_name() {
        let campaigns = vec![
            badge_campaign("item", "Ghost Week", "Gastly", Some("DIRECT_ENTITLEMENT")),
            badge_campaign("ball", "Pokémon Night Out", "Gastly", None),
        ];
        // The untyped reward is invisible to the typed matcher.
        assert!(campaign_for_badge(&campaigns, "gastly", Some("Gastly")).is_none());
        let (campaign, tier) = untyped_reward_for(&campaigns, "Gastly").unwrap();
        assert_eq!(campaign.id, "ball");
        assert_eq!(tier.required_subs, 1);
        // A near name is not the badge.
        assert!(untyped_reward_for(&campaigns, "Gast").is_none());
        assert!(untyped_reward_for(&campaigns, "").is_none());
    }

    #[test]
    fn has_claimable_skips_link_blocked_drops_but_keeps_earned_badges() {
        let mut game_item = drop("d-item", 60, "Hoodie");
        game_item.needs_link = true;
        let mut badge = drop("d-badge", 60, "Event Badge");
        badge.benefit_edges[0].distribution_type = Some("BADGE".to_string());
        badge.needs_link = false;

        let blocked_only = vec![campaign("1", "Rust", 1, vec![game_item.clone()])];
        let games = build(&blocked_only, &[progress("d-item", 60, 60, false)], None, &HashSet::new());
        assert!(!games[0].has_claimable);

        let mixed = vec![campaign("2", "Rust", 1, vec![game_item, badge])];
        let games = build(
            &mixed,
            &[progress("d-item", 60, 60, false), progress("d-badge", 60, 60, false)],
            None,
            &HashSet::new(),
        );
        assert!(games[0].has_claimable);
    }

    #[test]
    fn non_earnable_event_drop_does_not_inflate_active_count_or_block_all_claimed() {
        let watch_drops: Vec<TimeBasedDrop> = (1..=5)
            .map(|i| drop(&format!("w{i}"), 30, &format!("reward-{i}")))
            .collect();
        let mut event_drop = drop("ev1", 0, "special");
        event_drop.progress = Some(progress("ev1", 0, 0, false));
        let campaigns = vec![
            campaign("c-watch", "The Game Awards", 1, watch_drops),
            campaign("c-event", "The Game Awards", 2, vec![event_drop]),
        ];
        let live: Vec<DropProgress> = (1..=5)
            .map(|i| progress(&format!("w{i}"), 30, 30, true))
            .collect();
        let games = build(&campaigns, &live, None, &HashSet::new());
        assert_eq!(games.len(), 1);
        assert_eq!(games[0].active_campaigns.len(), 2);
        assert_eq!(games[0].total_active_drops, 5);
        assert!(games[0].all_drops_claimed);
    }

    #[test]
    fn early_ended_inventory_campaign_absent_from_live_list_is_demoted_to_expired() {
        let fetched_at = Utc.with_ymd_and_hms(2026, 9, 10, 12, 0, 0).unwrap();
        let live_campaign = campaign("live-1", "Active Game", 1, vec![drop("d1", 60, "Reward")]);
        let mut ended_early = campaign("vault-ended", "Vaultbreakers", 1, vec![drop("d2", 60, "Badge")]);
        ended_early.end_at = Utc.with_ymd_and_hms(2027, 1, 1, 0, 0, 0).unwrap();
        let mut newly_launched = campaign("brand-new", "Fresh Launch", 11, vec![drop("d3", 60, "Hat")]);
        newly_launched.start_at = Utc.with_ymd_and_hms(2026, 9, 10, 12, 1, 0).unwrap();
        newly_launched.end_at = Utc.with_ymd_and_hms(2027, 1, 1, 0, 0, 0).unwrap();

        let inv = inventory(
            vec![
                item(live_campaign.clone(), 0),
                item(ended_early, 0),
                item(newly_launched, 0),
            ],
            vec![],
        );
        let view = overview_with_campaigns_fetched_at(
            &[live_campaign],
            Some(fetched_at),
            vec![],
            Some(inv),
            None,
            BadgeTitles::default(),
            &HashMap::new(),
        );
        let live_row = view.inventory_items.iter().find(|i| i.campaign.id == "live-1").unwrap();
        let vault_row = view.inventory_items.iter().find(|i| i.campaign.id == "vault-ended").unwrap();
        let fresh_row = view.inventory_items.iter().find(|i| i.campaign.id == "brand-new").unwrap();
        assert_eq!(live_row.status, CampaignStatus::Active);
        assert_eq!(vault_row.status, CampaignStatus::Expired);
        assert_eq!(fresh_row.status, CampaignStatus::Active, "a campaign launched after the cached list was fetched must stay Active");
    }

    #[test]
    fn cached_overview_prunes_campaigns_whose_end_date_passed() {
        let now = Utc.with_ymd_and_hms(2026, 10, 2, 0, 0, 0).unwrap();
        let expired_camp = campaign("old", "Vaultbreakers", 1, vec![drop("d1", 60, "Badge")]);
        let mut future_camp = campaign("live", "Other Game", 1, vec![drop("d2", 60, "Skin")]);
        future_camp.end_at = Utc.with_ymd_and_hms(2026, 10, 10, 0, 0, 0).unwrap();
        let mut multi_expired = campaign("multi-old", "Other Game", 2, vec![drop("d3", 60, "Old")]);
        multi_expired.end_at = Utc.with_ymd_and_hms(2026, 10, 1, 0, 0, 0).unwrap();

        let inv = inventory(
            vec![item(expired_camp.clone(), 0), item(future_camp.clone(), 0)],
            vec![],
        );
        let mut view = overview(
            &[expired_camp, future_camp, multi_expired],
            vec![],
            Some(inv),
            None,
            BadgeTitles::default(),
            &HashMap::new(),
        );
        prune_expired_overview(&mut view, now);
        assert_eq!(view.games.len(), 1);
        assert_eq!(view.games[0].name, "Other Game");
        assert_eq!(view.games[0].total_active_drops, 1);
        let old_inv = view.inventory_items.iter().find(|i| i.campaign.id == "old").unwrap();
        assert_eq!(old_inv.status, CampaignStatus::Expired);
    }
}
