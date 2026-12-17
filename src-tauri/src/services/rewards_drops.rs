//! The phone's Drops segment (Rewards tab on iPhone and Android): campaigns in
//! progress, running campaigns not started yet, and drops earned lately, each
//! list grouped by game, with every line the rows and the campaign sheet print
//! worked out here. The phones only draw it.
//!
//! The last inventory and campaign list are kept, so a new search re-filters
//! them without asking Twitch again; mount and pull-to-refresh re-read.

use crate::models::drops::{
    AllowedChannel, CampaignStatus, CompletedDrop, DropCampaign, InventoryItem, InventoryResponse,
    TimeBasedDrop,
};
use crate::services::drop_words;
use crate::services::game_suggest::sized_box_art;
use crate::services::i18n::{t, t_args};
use crate::services::watch_drops::{link_prompt, needs_linked_account, watched_link_to_claim};
use serde::Serialize;
use sn_i18n::FluentValue;
use std::sync::Mutex;

/// Drops earned lately: the first this many, in Twitch's order.
const EARNED_SHOWN: usize = 10;

#[derive(Debug, Clone, Serialize)]
pub struct RewardsDrops {
    /// A Drops sign-in is stored. False: the phone shows the connect card and
    /// nothing else.
    pub connected: bool,
    /// The trimmed search the lists were filtered by.
    pub query: String,
    pub in_progress: Vec<DropsGroup>,
    pub available: Vec<DropsGroup>,
    pub earned: Vec<EarnedDrop>,
    /// "No drops in progress match that search." or the plain empty line,
    /// for when `in_progress` is empty.
    pub in_progress_empty: String,
    /// `Nothing matches “rust”.` when a search left all three lists empty
    /// (the sections are not drawn then); empty otherwise.
    pub no_match: String,
    pub inventory_stale: bool,
}

/// One game's campaigns under a section.
#[derive(Debug, Clone, Serialize)]
pub struct DropsGroup {
    /// `progress:<game>` or `available:<game>`: what the open/closed choice is
    /// remembered by, so one game opens apart under each section.
    pub key: String,
    pub game: String,
    /// Box art at 144x192, or empty.
    pub art: String,
    /// "1 campaign", "3 campaigns".
    pub count_label: String,
    pub campaigns: Vec<CampaignCard>,
}

/// A campaign row and everything its sheet shows.
#[derive(Debug, Clone, Serialize)]
pub struct CampaignCard {
    pub id: String,
    pub name: String,
    pub game_id: String,
    pub game_name: String,
    /// The row picture for a campaign not started: the first tier's reward
    /// art, else the game's box art, else empty.
    pub art: String,
    /// In progress: "2 of 5 claimed". Empty for a campaign not started.
    pub claimed_label: String,
    /// In progress: 0 to 100.
    pub percent: f32,
    /// Not started: "3 rewards · 2d left".
    pub detail: String,
    /// The game account is not linked, `link_url` is set, and a reward not yet
    /// claimed here is one Twitch grants only to a linked account: the sheet
    /// says so with the link before any minutes are in. Its minutes still
    /// count, so it keeps its place in the list.
    pub needs_link: bool,
    /// `watch_drops::link_prompt` for the game when `needs_link`; None otherwise.
    pub link_prompt: Option<String>,
    /// The publisher's account-link page, when Twitch gave one.
    pub link_url: Option<String>,
    /// Sheet meta, right side: "2/5 claimed" or "3 rewards".
    pub meta_label: String,
    /// Channels the campaign credits on; empty for one that counts on any
    /// channel in its game.
    pub channels: Vec<AllowedChannel>,
    /// "Earn on 3 channels"; empty with no list.
    pub channels_label: String,
    /// The category to find a stream in, when the campaign's game is a real one.
    pub find_stream: Option<CategoryRef>,
    /// Every category a reward campaign counts in, by Twitch id (GTAVI, the
    /// Pokémon balls), for `resolve_watch_places`; empty for a standard one,
    /// whose game is `find_stream`.
    pub category_ids: Vec<String>,
    /// Every time-based drop, fewest minutes first.
    pub drops: Vec<DropRow>,
    /// Every reward the campaign gives, one tile each, named: a draw's whole
    /// pool (the six GTAVI Chains) instead of its one row. Empty when the rows
    /// already name every reward (no draw in the campaign).
    pub rewards: Vec<RewardTile>,
    /// "4/13 earned" over `rewards`; empty with no tiles.
    pub rewards_label: String,
}

/// One reward in the campaign sheet's reward grid.
#[derive(Debug, Clone, Serialize)]
pub struct RewardTile {
    /// The reward's id (a pool member's, or the drop's for a lone reward).
    pub id: String,
    /// The drop it comes from.
    pub drop_id: String,
    pub name: String,
    pub image: String,
    /// "Badge", "Emote" or "Item".
    pub kind: String,
    /// The account holds it.
    pub held: bool,
    /// Out of reach for now (the drop needs an earlier reward first): dimmed
    /// and after the rest.
    pub locked: bool,
    /// "One of 6 from GTA DVD Drops" for a draw's reward; empty for a reward
    /// that is its drop.
    pub from: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct CategoryRef {
    pub id: String,
    pub name: String,
    pub box_art_url: String,
}

/// One reward in the campaign sheet.
#[derive(Debug, Clone, Serialize)]
pub struct DropRow {
    pub id: String,
    pub name: String,
    pub image: String,
    pub claimed: bool,
    /// Claimed, or Twitch says it is ready, or the minutes are all in; never
    /// for one that `needs_link`.
    pub done: bool,
    /// Twitch grants it only once the game account is linked (a reward that
    /// is not a badge or emote in a campaign that `needs_link`). Its minutes
    /// still count; once they are in it reads "Watched · link to claim".
    pub needs_link: bool,
    /// "Claimed", "Ready", "Watched · link to claim", "12m left", or empty
    /// for a drop with no minutes.
    pub status: String,
    /// Twitch's progress line, else the requirement; None once claimed.
    pub detail: Option<String>,
    /// Bar fill 0 to 100; None for a drop watch time does not earn.
    pub bar: Option<f32>,
    /// Not earnable yet (it needs an earlier reward first): drawn out of
    /// reach, dimmed and after the rest, with `detail` saying what it needs.
    pub locked: bool,
    /// What it takes: "1 hr a day · 6 days", "Subscribe or gift a sub",
    /// "Watch 2 hr"; None for an event reward.
    pub requirement: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct EarnedDrop {
    pub id: String,
    pub name: String,
    pub image: String,
    pub game: Option<String>,
}

/// The last inventory and campaigns read, for re-filtering on a new search.
struct Source {
    token_epoch: u64,
    inventory: Option<InventoryResponse>,
    inventory_stale: bool,
    campaigns: Vec<DropCampaign>,
}

static LAST: Mutex<Option<Source>> = Mutex::new(None);

/// Running campaigns in the last read for the current Drops sign-in, ignoring
/// any search; None before the first read.
pub fn cached_campaign_count() -> Option<u32> {
    let epoch = crate::services::drops_auth_service::DropsAuthService::token_epoch();
    let now = chrono::Utc::now();
    LAST.lock()
        .ok()?
        .as_ref()
        .filter(|s| s.token_epoch == epoch)
        .map(|s| s.campaigns.iter().filter(|c| c.start_at <= now && c.end_at > now).count() as u32)
}

pub(crate) fn clear_cache() {
    if let Ok(mut last) = LAST.lock() {
        *last = None;
    }
}

/// What a drops connection that is not there answers.
fn disconnected(query: &str) -> RewardsDrops {
    RewardsDrops {
        connected: false,
        query: query.to_string(),
        in_progress: Vec::new(),
        available: Vec::new(),
        earned: Vec::new(),
        in_progress_empty: String::new(),
        no_match: String::new(),
        inventory_stale: false,
    }
}

/// The Drops segment. `refresh` reads Twitch again (mount, pull to refresh);
/// otherwise the last read is filtered by `query`, reading only when there
/// is none yet. A failed read is an empty list, never an error.
pub async fn get(
    drops_service: &tokio::sync::Mutex<crate::services::drops_service::DropsService>,
    query: &str,
    refresh: bool,
) -> RewardsDrops {
    let query = query.trim();
    if !crate::services::drops_auth_service::DropsAuthService::is_authenticated().await {
        clear_cache();
        return disconnected(query);
    }
    let epoch = crate::services::drops_auth_service::DropsAuthService::token_epoch();
    let cached = !refresh
        && LAST
            .lock()
            .map(|l| l.as_ref().is_some_and(|s| s.token_epoch == epoch))
            .unwrap_or(false);
    if !cached {
        let service = drops_service.lock().await;
        let (inventory, campaigns) = tokio::join!(
            service.fetch_inventory_with_fallback(),
            service.get_all_active_campaigns_cached_with_ts()
        );
        let (campaigns, campaigns_fetched_at) = match campaigns {
            Ok((list, fetched_at)) => (list, Some(fetched_at)),
            Err(e) => {
                log::warn!("[Rewards] campaign list read failed: {e}");
                let fallback = LAST
                    .lock()
                    .ok()
                    .and_then(|l| {
                        l.as_ref()
                            .filter(|s| s.token_epoch == epoch)
                            .map(|s| s.campaigns.clone())
                    })
                    .unwrap_or_default();
                (fallback, None)
            }
        };
        let (mut inventory, inventory_stale) = match inventory {
            Ok((inv, stale)) => (Some(inv), stale),
            Err(e) => {
                log::warn!("[Rewards] inventory read failed: {e}");
                let prev = LAST
                    .lock()
                    .ok()
                    .and_then(|l| l.as_ref().filter(|s| s.token_epoch == epoch).and_then(|s| s.inventory.clone()));
                let had_prev = prev.is_some();
                (prev, had_prev)
            }
        };
        if let Some(inv) = inventory.as_mut() {
            crate::services::drops_service::fill_account_links(&mut inv.items);
            crate::services::drops_overview::reconcile_inventory_against_active(
                inv,
                &campaigns,
                campaigns_fetched_at,
            );
        }
        let source = Source {
            token_epoch: epoch,
            inventory,
            inventory_stale,
            campaigns,
        };
        if let Ok(mut last) = LAST.lock() {
            if crate::services::drops_auth_service::DropsAuthService::token_epoch() == epoch {
                *last = Some(source);
            }
        }
    }
    let now_dt = chrono::Utc::now();
    let now = now_dt.timestamp_millis();
    let current_epoch = crate::services::drops_auth_service::DropsAuthService::token_epoch();
    let live_watch = crate::services::watch_drops::current().view;
    let (mut view, locked) = {
        let last = LAST.lock().ok();
        let locked = crate::services::watch_drops::locked();
        match last
            .as_ref()
            .and_then(|l| l.as_ref())
            .filter(|s| s.token_epoch == current_epoch)
        {
            Some(source) => {
                let mut inventory = source.inventory.clone();
                let mut campaigns = crate::services::drops_service::filter_still_active(
                    source.campaigns.clone(),
                    now_dt,
                );
                if let Some(inv) = inventory.as_mut() {
                    crate::services::drops_service::refresh_inventory_statuses(inv, now_dt);
                }
                overlay_live_watch(&mut inventory, &mut campaigns, &live_watch);
                // Chained drops whose earlier drops are unclaimed, read from
                // the inventory copy first (fresher claims), then the list.
                let started: Vec<DropCampaign> = inventory
                    .iter()
                    .flat_map(|inv| inv.items.iter().map(|it| it.campaign.clone()))
                    .collect();
                let claimed: std::collections::HashSet<String> = started
                    .iter()
                    .flat_map(|c| &c.time_based_drops)
                    .filter(|d| d.progress.as_ref().is_some_and(|p| p.is_claimed))
                    .map(|d| d.id.clone())
                    .collect();
                let locked = crate::services::evolution::with_chains(locked, &started, &claimed);
                let locked = crate::services::evolution::with_chains(locked, &campaigns, &claimed);
                let mut view = build(inventory.as_ref(), &campaigns, query, now);
                view.inventory_stale = source.inventory_stale;
                (view, locked)
            }
            None => (build(None, &[], query, now), locked),
        }
    };
    apply_locked(&mut view, &locked);
    view
}

fn recompute_inventory_item_summary(item: &mut InventoryItem) {
    let drops = &item.campaign.time_based_drops;
    if drops.is_empty() {
        return;
    }
    let total = drops.len() as i32;
    let mut claimed = 0i32;
    let mut in_progress = 0i32;
    let mut sum = 0.0f32;
    for d in drops {
        let p = d.progress.as_ref();
        if p.is_some_and(|p| p.is_claimed) {
            claimed += 1;
            sum += 1.0;
        } else if let Some(p) = p {
            if p.current_minutes_watched > 0 {
                in_progress += 1;
            }
            if d.required_minutes_watched > 0 {
                sum += (p.current_minutes_watched.max(0) as f32 / d.required_minutes_watched as f32)
                    .min(1.0);
            }
        }
    }
    item.total_drops = total;
    item.claimed_drops = claimed;
    item.drops_in_progress = in_progress;
    item.progress_percentage = ((sum / total as f32) * 100.0).clamp(0.0, 100.0);
}

/// Fold live watched minutes / claim state from `watch_drops` into the cached
/// inventory and active campaigns so mobile Rewards drop timers and progress
/// bars update in real time instead of waiting on the 5-minute campaign cache
/// (SN-597).
fn overlay_live_watch(
    inventory: &mut Option<InventoryResponse>,
    campaigns: &mut [DropCampaign],
    live: &crate::services::watch_drops::WatchDrops,
) {
    if live.campaigns.is_empty() {
        return;
    }
    let live_by_drop: std::collections::HashMap<&str, (i32, bool, Option<&str>)> = live
        .campaigns
        .iter()
        .flat_map(|c| c.drops.iter())
        .map(|d| (d.id.as_str(), (d.current_minutes, d.claimed, d.instance_id.as_deref())))
        .collect();
    if live_by_drop.is_empty() {
        return;
    }
    let patch_campaign = |campaign: &mut DropCampaign| -> bool {
        let mut touched = false;
        for drop in &mut campaign.time_based_drops {
            let Some(&(mins, claimed, instance_id)) = live_by_drop.get(drop.id.as_str()) else {
                continue;
            };
            if mins <= 0 && !claimed {
                continue;
            }
            touched = true;
            let p = drop.progress.get_or_insert_with(|| crate::models::drops::DropProgress {
                campaign_id: campaign.id.clone(),
                drop_id: drop.id.clone(),
                current_minutes_watched: 0,
                required_minutes_watched: drop.required_minutes_watched,
                is_claimed: false,
                last_updated: chrono::Utc::now(),
                drop_instance_id: instance_id.map(str::to_string),
                twitch_progress: None,
            });
            if mins > p.current_minutes_watched {
                p.current_minutes_watched = mins;
            }
            if claimed {
                p.is_claimed = true;
            }
            if p.drop_instance_id.is_none() {
                p.drop_instance_id = instance_id.map(str::to_string);
            }
            if let Some(tp) = p.twitch_progress.as_mut() {
                if p.is_claimed {
                    tp.ready_to_claim = false;
                } else if drop.required_minutes_watched > 0
                    && p.current_minutes_watched >= drop.required_minutes_watched
                {
                    tp.ready_to_claim = true;
                }
            }
        }
        touched
    };
    let mut existing_ids: std::collections::HashSet<String> = std::collections::HashSet::new();
    if let Some(inv) = inventory.as_mut() {
        for item in &mut inv.items {
            existing_ids.insert(item.campaign.id.clone());
            if patch_campaign(&mut item.campaign) {
                recompute_inventory_item_summary(item);
            }
        }
    }
    let mut promoted: Vec<InventoryItem> = Vec::new();
    for campaign in campaigns.iter_mut() {
        if patch_campaign(campaign) && !existing_ids.contains(&campaign.id) {
            let mut item = InventoryItem {
                campaign: campaign.clone(),
                status: CampaignStatus::Active,
                progress_percentage: 0.0,
                total_drops: campaign.time_based_drops.len() as i32,
                claimed_drops: 0,
                drops_in_progress: 0,
            };
            recompute_inventory_item_summary(&mut item);
            promoted.push(item);
        }
    }
    if !promoted.is_empty() {
        let inv = inventory.get_or_insert_with(|| InventoryResponse {
            items: Vec::new(),
            total_campaigns: 0,
            active_campaigns: 0,
            upcoming_campaigns: 0,
            expired_campaigns: 0,
            completed_drops: Vec::new(),
        });
        let added = promoted.len() as i32;
        inv.items.extend(promoted);
        inv.total_campaigns += added;
        inv.active_campaigns += added;
    }
}

/// Rewards watching cannot earn yet (an evolution stage whose earlier form is
/// not held) read like a reward out of reach: no status, what they need as the
/// detail, no bar, and after every reward still earnable. Pure.
fn apply_locked(view: &mut RewardsDrops, locked: &std::collections::HashMap<String, String>) {
    if locked.is_empty() {
        return;
    }
    let cards = view
        .in_progress
        .iter_mut()
        .chain(view.available.iter_mut())
        .flat_map(|g| g.campaigns.iter_mut());
    for card in cards {
        for row in card.drops.iter_mut() {
            if row.claimed || row.done {
                continue;
            }
            if let Some(needs) = locked.get(&row.id) {
                row.locked = true;
                row.status = String::new();
                row.detail = Some(needs.clone());
                row.bar = None;
            }
        }
        card.drops.sort_by_key(|r| r.locked);
        // A reward tile from a drop out of reach is out of reach too, unless held.
        for tile in card.rewards.iter_mut().filter(|t| !t.held) {
            tile.locked = locked.contains_key(&tile.drop_id);
        }
        card.rewards.sort_by_key(|t| t.locked);
    }
}

/// "<m>m left" under an hour (at least 1), "<h>h left" under 48 hours,
/// otherwise "<d>d left"; None once over.
pub fn ends_in(end_ms: i64, now_ms: i64) -> Option<String> {
    let left = end_ms - now_ms;
    if left <= 0 {
        return None;
    }
    let hours = left / 3_600_000;
    Some(if hours < 1 {
        let mins = ((left as f64 / 60_000.0).round() as i64).max(1);
        t_args("rs-rewards-drops-ends-minutes", &[("count", FluentValue::from(mins))])
    } else if hours < 48 {
        t_args("rs-rewards-drops-ends-hours", &[("count", FluentValue::from(hours))])
    } else {
        t_args("rs-rewards-drops-ends-days", &[("count", FluentValue::from(hours / 24))])
    })
}

fn matches(query: &str, game: &str, name: &str) -> bool {
    if query.is_empty() {
        return true;
    }
    let q = query.to_lowercase();
    game.to_lowercase().contains(&q) || name.to_lowercase().contains(&q)
}

fn game_key_and_label(campaign: &DropCampaign) -> (String, String) {
    if campaign.game_name.is_empty() {
        ("Other".to_string(), t("rs-rewards-drops-other"))
    } else {
        (campaign.game_name.clone(), campaign.game_name.clone())
    }
}

/// Group rows by game: busiest game first, then by name, so the list never
/// reshuffles between reads. Inside a game, campaigns keep the order they came
/// in.
fn group(section: &str, rows: Vec<(String, String, String, CampaignCard)>) -> Vec<DropsGroup> {
    let mut groups: Vec<DropsGroup> = Vec::new();
    for (game_key, game, art, card) in rows {
        let key = format!("{section}:{game_key}");
        match groups.iter_mut().find(|g| g.key == key) {
            Some(g) => g.campaigns.push(card),
            None => groups.push(DropsGroup {
                key,
                game,
                art: if art.is_empty() { String::new() } else { sized_box_art(&art) },
                count_label: String::new(),
                campaigns: vec![card],
            }),
        }
    }
    groups.sort_by(|a, b| b.campaigns.len().cmp(&a.campaigns.len()).then_with(|| a.game.cmp(&b.game)));
    for g in &mut groups {
        g.count_label = t_args(
            "rs-rewards-drops-campaign-count",
            &[("count", FluentValue::from(g.campaigns.len() as i64))],
        );
    }
    groups
}

/// `unlinked`: the game account is not linked and the campaign has a page to
/// link it.
fn drop_row(drop: &TimeBasedDrop, unlinked: bool, now_ms: i64) -> DropRow {
    let need = drop.required_minutes_watched;
    let progress = drop.progress.as_ref();
    let have = progress.map(|p| p.current_minutes_watched).unwrap_or(0).min(need).max(0);
    let claimed = progress.is_some_and(|p| p.is_claimed);
    let twitch = progress.and_then(|p| p.twitch_progress.as_ref());
    let earned = twitch.is_some_and(|t| t.ready_to_claim) || (twitch.is_none() && need > 0 && have >= need);
    let needs_link = !claimed && unlinked && needs_linked_account(drop);
    let done = claimed || (earned && !needs_link);
    // What it turned into once Twitch says; an unopened draw's first reward is
    // its container.
    let benefit = twitch
        .and_then(|t| t.earned.as_ref())
        .or(drop.next_reward.as_ref())
        .or(drop.benefit_edges.first());
    let status = if claimed {
        t("rs-rewards-drops-status-claimed")
    } else if earned && needs_link {
        watched_link_to_claim()
    } else if done {
        t("rs-rewards-drops-status-ready")
    } else if need > 0 {
        drop_words::watch_status(drop, need - have)
    } else {
        String::new()
    };
    let detail = if claimed {
        None
    } else {
        drop_words::progress_line(drop, now_ms).or_else(|| drop_words::requirement_text(drop))
    };
    let bar = (need > 0).then(|| if claimed { 100.0 } else { (have as f32 / need as f32 * 100.0).min(100.0) });
    DropRow {
        id: drop.id.clone(),
        name: benefit.map(|b| b.name.clone()).filter(|n| !n.is_empty()).unwrap_or_else(|| drop.name.clone()),
        image: benefit.map(|b| b.image_url.clone()).unwrap_or_default(),
        claimed,
        done,
        needs_link,
        status,
        detail,
        bar,
        locked: false,
        requirement: drop_words::requirement_line(drop),
    }
}

fn card(campaign: &DropCampaign, item: Option<&InventoryItem>, now_ms: i64) -> CampaignCard {
    let mut drops: Vec<&TimeBasedDrop> = campaign
        .time_based_drops
        .iter()
        .filter(|d| crate::services::drops_service::is_earnable_drop(d))
        .collect();
    let earnable_total = drops.len();
    let rewards = earnable_total;
    let reward_art = drops
        .first()
        .copied()
        .or_else(|| campaign.time_based_drops.first())
        .and_then(|d| d.benefit_edges.first())
        .map(|b| b.image_url.clone())
        .filter(|u| !u.is_empty());
    drops.sort_by_key(|d| d.required_minutes_watched);
    let art = reward_art.unwrap_or_else(|| {
        if campaign.image_url.is_empty() {
            String::new()
        } else {
            sized_box_art(&campaign.image_url)
        }
    });
    let rewards_label = t_args(
        "rs-rewards-drops-reward-count",
        &[("count", FluentValue::from(rewards as i64))],
    );
    let detail = match ends_in(campaign.end_at.timestamp_millis(), now_ms) {
        Some(left) => format!("{rewards_label} · {left}"),
        None => rewards_label.clone(),
    };
    let channels_label = if campaign.allowed_channels.is_empty() {
        String::new()
    } else {
        t_args(
            "rs-rewards-drops-earn-on-channels",
            &[("count", FluentValue::from(campaign.allowed_channels.len() as i64))],
        )
    };
    let find_stream = (!campaign.game_id.is_empty() && !campaign.game_name.is_empty() && campaign.has_category)
        .then(|| CategoryRef {
            id: campaign.game_id.clone(),
            name: campaign.game_name.clone(),
            box_art_url: campaign.image_url.clone(),
        });
    let link_url = campaign.account_link.clone().filter(|u| !u.is_empty());
    let unlinked = !campaign.is_account_connected && link_url.is_some();
    let rows: Vec<DropRow> = drops.iter().map(|d| drop_row(d, unlinked, now_ms)).collect();
    let needs_link = rows.iter().any(|r| r.needs_link);
    let claimed_text = item.map(|i| {
        if !campaign.time_based_drops.is_empty() {
            let numer = (i.claimed_drops.max(0) as usize).min(earnable_total);
            t_args(
                "rs-rewards-drops-claimed-of",
                &[
                    ("claimed", FluentValue::from(numer as i64)),
                    ("total", FluentValue::from(earnable_total as i64)),
                ],
            )
        } else {
            t_args(
                "rs-rewards-drops-claimed-of",
                &[
                    ("claimed", FluentValue::from(i.claimed_drops as i64)),
                    ("total", FluentValue::from(i.total_drops as i64)),
                ],
            )
        }
    });
    let percent = match item {
        Some(i) if earnable_total > 0 && earnable_total < campaign.time_based_drops.len() => {
            let sum: f32 = drops
                .iter()
                .map(|d| {
                    let p = d.progress.as_ref();
                    if p.is_some_and(|p| p.is_claimed) {
                        1.0
                    } else if d.required_minutes_watched > 0 {
                        let have = p.map(|p| p.current_minutes_watched).unwrap_or(0).max(0);
                        (have as f32 / d.required_minutes_watched as f32).min(1.0)
                    } else {
                        0.0
                    }
                })
                .sum();
            ((sum / earnable_total as f32) * 100.0).clamp(0.0, 100.0)
        }
        Some(i) => i.progress_percentage.clamp(0.0, 100.0),
        None => 0.0,
    };
    CampaignCard {
        id: campaign.id.clone(),
        name: campaign.name.clone(),
        game_id: campaign.game_id.clone(),
        game_name: campaign.game_name.clone(),
        art,
        claimed_label: claimed_text.clone().unwrap_or_default(),
        percent,
        detail,
        needs_link,
        link_prompt: needs_link.then(|| link_prompt(&campaign.game_name)),
        link_url,
        meta_label: claimed_text.unwrap_or(rewards_label),
        channels: campaign.allowed_channels.clone(),
        channels_label,
        find_stream,
        category_ids: if campaign.has_category { Vec::new() } else { campaign.category_ids.clone() },
        rewards: reward_tiles(&drops),
        rewards_label: String::new(),
        drops: rows,
    }
    .with_rewards_label()
}

impl CampaignCard {
    /// "4/13 earned" over the reward tiles; empty with none.
    fn with_rewards_label(mut self) -> Self {
        self.rewards_label = if self.rewards.is_empty() {
            String::new()
        } else {
            t_args(
                "rs-rewards-drops-earned-ratio",
                &[
                    ("earned", FluentValue::from(self.rewards.iter().filter(|r| r.held).count() as i64)),
                    ("total", FluentValue::from(self.rewards.len() as i64)),
                ],
            )
        };
        self
    }
}

/// A lone reward's kind label, from Twitch's type, then its art and name.
fn benefit_kind(b: &crate::models::drops::DropBenefit) -> String {
    let name = b.name.to_lowercase();
    let image = b.image_url.to_lowercase();
    if image.contains("/emoticons/") || name.contains("emote") {
        t("rs-rewards-drops-kind-emote")
    } else if b.distribution_type.as_deref() == Some("BADGE") || image.contains("/badges/") || name.contains("badge") {
        t("rs-rewards-drops-kind-badge")
    } else {
        t("rs-rewards-drops-kind-item")
    }
}

/// Every reward a campaign gives, one tile each, from its drops in sheet
/// order: a draw's whole pool (each member named, held ones marked), a lone
/// reward as itself. A tier that only gets a container (a Special Great Ball)
/// is not a reward. Empty when no drop is a draw: the rows name them all.
/// Watch-time rewards first, then subscription ones. Pure.
fn reward_tiles(drops: &[&TimeBasedDrop]) -> Vec<RewardTile> {
    let rewards: Vec<&&TimeBasedDrop> = drops
        .iter()
        .filter(|d| !d.obtains_container && crate::services::drops_service::is_earnable_drop(d))
        .collect();
    if !rewards.iter().any(|d| d.pool_rewards.len() > 1) {
        return Vec::new();
    }
    let mut tiles: Vec<(i32, RewardTile)> = Vec::new();
    for d in rewards {
        let order = if d.required_minutes_watched > 0 { d.required_minutes_watched } else { i32::MAX };
        let claimed = d.progress.as_ref().is_some_and(|p| p.is_claimed);
        if d.pool_rewards.len() > 1 {
            for m in &d.pool_rewards {
                if tiles.iter().any(|(_, t)| t.id == m.id) {
                    continue;
                }
                let kind = t(match m.kind.as_str() {
                    "badge" => "rs-rewards-drops-kind-badge",
                    "emote" => "rs-rewards-drops-kind-emote",
                    _ => "rs-rewards-drops-kind-item",
                });
                tiles.push((order, RewardTile {
                    id: m.id.clone(),
                    drop_id: d.id.clone(),
                    name: m.name.clone(),
                    image: m.image_url.clone(),
                    kind,
                    held: m.held,
                    locked: false,
                    from: t_args(
                        "rs-rewards-drops-one-of-from",
                        &[
                            ("count", FluentValue::from(d.pool_rewards.len() as i64)),
                            ("name", FluentValue::from(d.name.as_str())),
                        ],
                    ),
                }));
            }
            continue;
        }
        let twitch = d.progress.as_ref().and_then(|p| p.twitch_progress.as_ref());
        let Some(b) = twitch.and_then(|t| t.earned.as_ref()).or(d.next_reward.as_ref()).or(d.benefit_edges.first()) else {
            continue;
        };
        if tiles.iter().any(|(_, t)| t.id == d.id) {
            continue;
        }
        tiles.push((order, RewardTile {
            id: d.id.clone(),
            drop_id: d.id.clone(),
            name: if b.name.is_empty() { d.name.clone() } else { b.name.clone() },
            image: b.image_url.clone(),
            kind: benefit_kind(b),
            held: claimed,
            locked: false,
            from: String::new(),
        }));
    }
    tiles.sort_by_key(|(order, _)| *order);
    tiles.into_iter().map(|(_, t)| t).collect()
}

/// The segment from an inventory and the running campaigns.
pub fn build(
    inventory: Option<&InventoryResponse>,
    campaigns: &[DropCampaign],
    query: &str,
    now_ms: i64,
) -> RewardsDrops {
    let items: &[InventoryItem] = inventory.map(|i| i.items.as_slice()).unwrap_or_default();
    // In progress: still active (not expired) and either active or started.
    let in_progress: Vec<&InventoryItem> = items
        .iter()
        .filter(|i| {
            i.status != CampaignStatus::Expired
                && i.campaign.end_at.timestamp_millis() >= now_ms
                && (i.status == CampaignStatus::Active || i.drops_in_progress > 0)
        })
        .collect();
    let started: std::collections::HashSet<&str> = in_progress.iter().map(|i| i.campaign.id.as_str()).collect();
    // Running and not started, soonest to end first.
    let mut available: Vec<&DropCampaign> = campaigns
        .iter()
        .filter(|c| {
            c.end_at.timestamp_millis() >= now_ms
                && !started.contains(c.id.as_str())
                && c.time_based_drops
                    .iter()
                    .any(crate::services::drops_service::is_earnable_drop)
        })
        .collect();
    available.sort_by_key(|c| c.end_at);

    let progress_rows = in_progress
        .iter()
        .filter(|i| matches(query, &i.campaign.game_name, &i.campaign.name))
        .map(|i| {
            let (game_key, game) = game_key_and_label(&i.campaign);
            (game_key, game, i.campaign.image_url.clone(), card(&i.campaign, Some(i), now_ms))
        })
        .collect();
    let available_rows = available
        .iter()
        .filter(|c| matches(query, &c.game_name, &c.name))
        .map(|c| {
            let (game_key, game) = game_key_and_label(c);
            (game_key, game, c.image_url.clone(), card(c, None, now_ms))
        })
        .collect();
    let completed: &[CompletedDrop] = inventory.map(|i| i.completed_drops.as_slice()).unwrap_or_default();
    // A search narrows what was earned too, so nothing unrelated reads as a match.
    let earned: Vec<EarnedDrop> = completed
        .iter()
        .filter(|d| matches(query, d.game_name.as_deref().unwrap_or(""), &d.name))
        .take(EARNED_SHOWN)
        .map(|d| EarnedDrop {
            id: d.id.clone(),
            name: d.name.clone(),
            image: d.image_url.clone(),
            game: d.game_name.clone().filter(|g| !g.is_empty()),
        })
        .collect();
    let in_progress = group("progress", progress_rows);
    let available = group("available", available_rows);
    let nothing = in_progress.is_empty() && available.is_empty() && earned.is_empty();
    RewardsDrops {
        connected: true,
        query: query.to_string(),
        no_match: if !query.is_empty() && nothing {
            t_args("rs-rewards-drops-no-match", &[("query", FluentValue::from(query))])
        } else {
            String::new()
        },
        in_progress,
        available,
        earned,
        in_progress_empty: if query.is_empty() {
            t("rs-rewards-drops-in-progress-empty")
        } else {
            t("rs-rewards-drops-in-progress-no-match")
        },
        inventory_stale: false,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::drops::{DropBenefit, DropProgress};
    use chrono::{TimeZone, Utc};

    fn drop(id: &str, req: i32, cur: Option<i32>, claimed: bool) -> TimeBasedDrop {
        TimeBasedDrop {
            id: id.into(),
            name: format!("drop {id}"),
            required_minutes_watched: req,
            benefit_edges: vec![DropBenefit {
                id: format!("b-{id}"),
                name: format!("reward {id}"),
                image_url: format!("img-{id}"),
                distribution_type: None,
            }],
            progress: cur.map(|c| DropProgress {
                campaign_id: "c".into(),
                drop_id: id.into(),
                current_minutes_watched: c,
                required_minutes_watched: req,
                is_claimed: claimed,
                last_updated: Utc::now(),
                drop_instance_id: None,
                twitch_progress: None,
            }),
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

    fn campaign(id: &str, game: &str, end_day: u32, drops: Vec<TimeBasedDrop>) -> DropCampaign {
        DropCampaign {
            id: id.into(),
            name: format!("Campaign {id}"),
            game_id: if game.is_empty() { String::new() } else { format!("g-{game}") },
            game_name: game.into(),
            description: String::new(),
            image_url: format!("https://x/ttv-boxart/{game}-{{width}}x{{height}}.jpg"),
            start_at: Utc.with_ymd_and_hms(2026, 10, 1, 0, 0, 0).unwrap(),
            end_at: Utc.with_ymd_and_hms(2026, 10, end_day, 0, 0, 0).unwrap(),
            time_based_drops: drops,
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
        }
    }

    fn item(c: DropCampaign, status: CampaignStatus, in_progress: i32) -> InventoryItem {
        InventoryItem {
            total_drops: c.time_based_drops.len() as i32,
            campaign: c,
            status,
            progress_percentage: 40.0,
            claimed_drops: 1,
            drops_in_progress: in_progress,
        }
    }

    fn inv(items: Vec<InventoryItem>, completed: usize) -> InventoryResponse {
        InventoryResponse {
            items,
            total_campaigns: 0,
            active_campaigns: 0,
            upcoming_campaigns: 0,
            expired_campaigns: 0,
            completed_drops: (0..completed)
                .map(|i| CompletedDrop {
                    id: format!("e{i}"),
                    name: format!("earned {i}"),
                    image_url: String::new(),
                    game_name: Some(String::new()),
                    is_connected: true,
                    required_account_link: None,
                    last_awarded_at: Utc::now(),
                    total_count: 1,
                })
                .collect(),
        }
    }

    fn now() -> i64 {
        Utc.with_ymd_and_hms(2026, 10, 16, 0, 0, 0).unwrap().timestamp_millis()
    }

    #[test]
    fn sections_split_dedupe_and_order() {
        let started = campaign("1", "Rust", 20, vec![drop("a", 60, Some(30), false)]);
        let inventory = inv(
            vec![
                item(started.clone(), CampaignStatus::Active, 1),
                item(campaign("9", "Old", 20, vec![]), CampaignStatus::Expired, 0),
            ],
            12,
        );
        let campaigns = vec![
            started,
            campaign("2", "Valorant", 25, vec![drop("v2", 60, None, false)]),
            campaign("3", "Valorant", 18, vec![drop("v3", 60, None, false)]),
            campaign("4", "", 19, vec![drop("o4", 60, None, false)]),
            campaign("5", "Apex", 30, vec![drop("a5", 60, None, false)]),
        ];
        let view = build(Some(&inventory), &campaigns, "", now());
        assert_eq!(view.in_progress.len(), 1);
        assert_eq!(view.in_progress[0].key, "progress:Rust");
        assert_eq!(view.in_progress[0].campaigns[0].claimed_label, "1 of 1 claimed");
        // Started campaign 1 is not listed again; Valorant has two so it leads,
        // then Apex and Other alphabetically.
        let games: Vec<&str> = view.available.iter().map(|g| g.game.as_str()).collect();
        assert_eq!(games, ["Valorant", "Apex", "Other"]);
        // Inside a game, soonest-ending first.
        let ids: Vec<&str> = view.available[0].campaigns.iter().map(|c| c.id.as_str()).collect();
        assert_eq!(ids, ["3", "2"]);
        assert_eq!(view.available[0].count_label, "2 campaigns");
        assert_eq!(view.available[0].art, "https://x/ttv-boxart/Valorant-144x192.jpg");
        assert_eq!(view.earned.len(), 10);
        assert_eq!(view.earned[0].game, None);
    }

    #[test]
    fn a_stage_that_needs_an_earlier_form_reads_out_of_reach_and_last() {
        let started = campaign("1", "Pokemon", 20, vec![drop("gengar", 60, Some(30), false), drop("x", 60, Some(30), false)]);
        let inventory = inv(vec![item(started.clone(), CampaignStatus::Active, 1)], 0);
        let mut view = build(Some(&inventory), &[started], "", now());
        let locked = std::collections::HashMap::from([("gengar".to_string(), "Needs the Haunter badge first".to_string())]);
        apply_locked(&mut view, &locked);
        let rows = &view.in_progress[0].campaigns[0].drops;
        let ids: Vec<&str> = rows.iter().map(|r| r.id.as_str()).collect();
        assert_eq!(ids, ["x", "gengar"]);
        let gengar = &rows[1];
        assert!(gengar.locked);
        assert_eq!(gengar.status, "");
        assert_eq!(gengar.detail.as_deref(), Some("Needs the Haunter badge first"));
        assert_eq!(gengar.bar, None);
        assert!(!rows[0].locked && !rows[0].status.is_empty());
    }

    #[test]
    fn a_draw_lists_every_reward_by_name_on_the_phones() {
        // The phones get the named reward list too. A
        // GTAVI-shaped campaign: a daily draw of Chains, a sub tier that draws
        // its own badge, and the Ultimate Reward held behind the others.
        use crate::models::drops::PoolReward;
        let member = |n: &str, kind: &str, held: bool| PoolReward {
            id: format!("id-{n}"),
            name: n.to_string(),
            image_url: format!("art-{n}"),
            kind: kind.to_string(),
            held,
        };
        let mut dvd = drop("dvd", 360, Some(60), false);
        dvd.random_of = Some(2);
        dvd.pool_rewards = vec![member("Purple Chain", "badge", true), member("Bronze Chain", "badge", false)];
        let mut sub = drop("sub1", 0, Some(0), true);
        sub.required_subs = 1;
        sub.random_of = Some(2);
        sub.pool_rewards = vec![member("Scored Big", "badge", true), member("Bleed Miami", "badge", false)];
        // The second sub tier draws from the same pool: each reward once.
        let mut sub2 = sub.clone();
        sub2.id = "sub2".into();
        let iguana = drop("iguana", 60, Some(60), false);
        let mut started = campaign("g", "GTAVI", 20, vec![iguana, dvd, sub, sub2]);
        // A reward campaign: no game of its own, counted in categories by id.
        started.has_category = false;
        started.category_ids = vec!["1546958513".to_string()];
        let inventory = inv(vec![item(started.clone(), CampaignStatus::Active, 1)], 0);
        let mut view = build(Some(&inventory), &[started], "", now());
        let card = &view.in_progress[0].campaigns[0];
        // Tapping a reward shows where to watch and what each tier takes.
        assert_eq!(card.category_ids, ["1546958513"]);
        let requirement = |id: &str| card.drops.iter().find(|d| d.id == id).and_then(|d| d.requirement.clone());
        assert_eq!(requirement("dvd").as_deref(), Some("Watch 6 hr"));
        assert_eq!(requirement("sub1").as_deref(), Some("Subscribe or gift a sub"));
        assert_eq!(requirement("iguana").as_deref(), Some("Watch 1 hr"));
        let names: Vec<&str> = card.rewards.iter().map(|r| r.name.as_str()).collect();
        assert_eq!(names, ["reward iguana", "Purple Chain", "Bronze Chain", "Scored Big", "Bleed Miami"]);
        assert_eq!(card.rewards_label, "2/5 earned");
        assert_eq!(card.rewards[1].kind, "Badge");
        assert_eq!(card.rewards[1].from, "One of 2 from drop dvd");
        assert_eq!(card.rewards[0].from, "");
        assert!(card.rewards[1].held && !card.rewards[2].held);
        // The Ultimate Reward out of reach: its tile dims and goes last.
        let locked = std::collections::HashMap::from([("iguana".to_string(), "Needs the other rewards first".to_string())]);
        apply_locked(&mut view, &locked);
        let card = &view.in_progress[0].campaigns[0];
        let last = card.rewards.last().unwrap();
        assert_eq!((last.name.as_str(), last.locked), ("reward iguana", true));
        assert!(card.rewards.iter().filter(|r| r.name != "reward iguana").all(|r| !r.locked));

        // No draw: the rows already name every reward, so no grid.
        let plain = campaign("p", "Rust", 20, vec![drop("a", 60, None, false), drop("b", 120, None, false)]);
        let view = build(None, &[plain], "", now());
        assert!(view.available[0].campaigns[0].rewards.is_empty());
        assert_eq!(view.available[0].campaigns[0].rewards_label, "");
    }

    #[test]
    fn search_matches_game_or_campaign_name() {
        let campaigns = vec![
            campaign("1", "Rust", 20, vec![drop("r1", 60, None, false)]),
            campaign("2", "Apex", 20, vec![drop("a1", 60, None, false)]),
        ];
        let view = build(None, &campaigns, "rUs", now());
        assert_eq!(view.available.len(), 1);
        let view = build(None, &campaigns, "campaign 2", now());
        assert_eq!(view.available[0].game, "Apex");
        assert_eq!(view.in_progress_empty, "No drops in progress match that search.");
        assert_eq!(view.no_match, "");
        assert_eq!(build(None, &campaigns, "zzz", now()).no_match, "Nothing matches “zzz”.");
    }

    #[test]
    fn time_left_words() {
        let n = now();
        assert_eq!(ends_in(n + 20_000, n).unwrap(), "1m left");
        assert_eq!(ends_in(n + 30 * 60_000, n).unwrap(), "30m left");
        assert_eq!(ends_in(n + 47 * 3_600_000, n).unwrap(), "47h left");
        assert_eq!(ends_in(n + 72 * 3_600_000, n).unwrap(), "3d left");
        assert_eq!(ends_in(n - 1, n), None);
    }

    #[test]
    fn card_rows_and_sheet_lines() {
        let mut c = campaign(
            "1",
            "Rust",
            20,
            vec![drop("late", 120, Some(130), false), drop("first", 60, Some(20), false), drop("got", 30, Some(30), true), drop("event", 0, None, false)],
        );
        c.allowed_channels = vec![AllowedChannel { id: "1".into(), name: "Shroud".into() }];
        c.is_account_connected = false;
        c.account_link = Some("https://link".into());
        let card = card(&c, None, now());
        assert_eq!(card.detail, "3 rewards · 4d left");
        assert_eq!(card.meta_label, "3 rewards");
        assert_eq!(card.channels_label, "Earn on 1 channel");
        assert!(card.needs_link);
        assert_eq!(card.link_prompt.as_deref(), Some("Link your Rust account to get these rewards"));
        assert_eq!(card.art, "img-late");
        let ids: Vec<&str> = card.drops.iter().map(|d| d.id.as_str()).collect();
        assert_eq!(ids, ["got", "first", "late"]);
        assert_eq!((card.drops[0].status.as_str(), card.drops[0].bar, card.drops[0].detail.clone()), ("Claimed", Some(100.0), None));
        assert_eq!(card.drops[1].status, "40m to watch");
        assert_eq!(card.drops[2].status, "Watched · link to claim");
        assert!(!card.drops[2].done);
        assert_eq!(card.drops[2].bar, Some(100.0));
        assert_eq!(card.drops[1].name, "reward first");
    }

    #[test]
    fn zero_minute_zero_sub_event_campaigns_are_excluded_from_available_and_mixed_counts() {
        let event_only = campaign("ev-only", "The Game Awards", 20, vec![drop("ev0", 0, Some(0), false)]);
        let earnable = campaign("watch-1", "The Game Awards", 21, vec![drop("w1", 20, None, false)]);
        let view = build(None, &[event_only, earnable], "", now());
        assert_eq!(view.available.len(), 1);
        assert_eq!(view.available[0].campaigns.len(), 1);
        assert_eq!(view.available[0].campaigns[0].id, "watch-1");
        assert_eq!(view.available[0].count_label, "1 campaign");

        let mixed = campaign(
            "mixed",
            "The Game Awards",
            22,
            vec![
                drop("m1", 20, Some(20), true),
                drop("m2", 40, Some(40), true),
                drop("m3", 60, Some(30), false),
                drop("m4", 90, Some(0), false),
                drop("m5", 120, None, false),
                drop("ev-non-earnable", 0, Some(0), false),
            ],
        );
        let mut mixed_item = item(mixed.clone(), CampaignStatus::Active, 1);
        mixed_item.claimed_drops = 2;
        let card = card(&mixed, Some(&mixed_item), now());
        assert_eq!(card.drops.len(), 5);
        assert_eq!(card.claimed_label, "2 of 5 claimed");
        assert_eq!(card.meta_label, "2 of 5 claimed");
        assert_eq!(card.detail, "5 rewards · 6d left");
    }

    /// One unclaimed 60 minute tier whose reward is `kind`, on a campaign
    /// whose game account link is `connected`, with a page to link it.
    fn link_case(kind: Option<&str>, have: i32, connected: bool) -> CampaignCard {
        let mut d = drop("t", 60, Some(have), false);
        d.benefit_edges[0].distribution_type = kind.map(str::to_string);
        let mut c = campaign("1", "Rust", 20, vec![d]);
        c.is_account_connected = connected;
        c.account_link = Some("https://link".into());
        card(&c, None, now())
    }

    #[test]
    fn a_tier_needs_a_link_only_for_a_game_item_on_an_unlinked_account() {
        for kind in [None, Some("DIRECT_ENTITLEMENT")] {
            let c = link_case(kind, 20, false);
            assert!(c.needs_link && c.drops[0].needs_link, "{kind:?}: said up front");
            assert_eq!(c.drops[0].status, "40m to watch", "{kind:?}: minutes still count");
            let c = link_case(kind, 60, false);
            let tier = &c.drops[0];
            assert_eq!(tier.status, "Watched · link to claim", "{kind:?}");
            assert!(!tier.done && !tier.claimed, "{kind:?}: never ready-looking");
            assert_eq!(tier.bar, Some(100.0), "{kind:?}");
        }
        for kind in ["BADGE", "EMOTE"] {
            let c = link_case(Some(kind), 60, false);
            assert!(!c.needs_link && !c.drops[0].needs_link, "{kind}: exempt");
            assert_eq!(c.link_prompt, None, "{kind}");
            assert_eq!(c.drops[0].status, "Ready", "{kind}");
            assert!(c.drops[0].done, "{kind}");
        }
        for kind in [None, Some("BADGE"), Some("EMOTE")] {
            let c = link_case(kind, 60, true);
            assert!(!c.needs_link && !c.drops[0].needs_link, "{kind:?}: linked");
            assert_eq!(c.drops[0].status, "Ready", "{kind:?}");
        }
    }

    #[test]
    fn an_unlinked_campaign_with_no_page_or_only_claimed_items_needs_no_link() {
        let mut c = campaign("1", "Rust", 20, vec![drop("t", 60, Some(60), false)]);
        c.is_account_connected = false;
        let card_no_page = card(&c, None, now());
        assert!(!card_no_page.needs_link && card_no_page.link_url.is_none());
        assert_eq!(card_no_page.drops[0].status, "Ready");
        let mut c = campaign("1", "Rust", 20, vec![drop("t", 60, Some(60), true)]);
        c.is_account_connected = false;
        c.account_link = Some("https://link".into());
        let claimed = card(&c, None, now());
        assert!(!claimed.needs_link);
        assert_eq!(claimed.drops[0].status, "Claimed");
    }

    #[test]
    fn a_campaign_needing_a_link_keeps_its_end_date_place() {
        let mut linked = campaign("L", "Rust", 18, vec![drop("a", 60, None, false)]);
        linked.is_account_connected = false;
        linked.account_link = Some("https://link".into());
        let open = campaign("E", "Rust", 25, vec![drop("b", 60, None, false)]);
        let view = build(None, &[open, linked], "", now());
        let ids: Vec<&str> = view.available[0].campaigns.iter().map(|c| c.id.as_str()).collect();
        assert_eq!(ids, ["L", "E"], "soonest to end first; its minutes count while unlinked");
        assert!(view.available[0].campaigns[0].needs_link);
        assert!(!view.available[0].campaigns[1].needs_link);
    }

    /// A campaign whose one tier per entry of `kinds` gives a reward of that kind, stamped as the
    /// Drops page gets it.
    fn page_campaign(id: &str, connected: bool, link: Option<&str>, kinds: &[Option<&str>]) -> DropCampaign {
        let drops = kinds
            .iter()
            .enumerate()
            .map(|(n, kind)| {
                let mut d = drop(&format!("{id}-t{n}"), 60, None, false);
                d.benefit_edges[0].distribution_type = kind.map(str::to_string);
                d
            })
            .collect();
        let mut c = campaign(id, "Rust", 20, drops);
        c.is_account_connected = connected;
        c.account_link = link.map(str::to_string);
        c
    }

    fn stamped(mut c: DropCampaign) -> DropCampaign {
        crate::services::drops_service::stamp_link_needs(&mut c);
        c
    }

    #[test]
    fn the_drops_page_copy_is_stamped_for_a_game_item_on_an_unlinked_campaign_with_a_page() {
        for kind in [None, Some("DIRECT_ENTITLEMENT")] {
            let c = stamped(page_campaign("c", false, Some("https://link"), &[kind]));
            assert!(c.needs_link && c.time_based_drops[0].needs_link, "{kind:?}");
            assert_eq!(c.link_prompt.as_deref(), Some("Link your Rust account to get these rewards"));
        }
        let c = stamped(page_campaign("c", false, Some("https://link"), &[Some("BADGE"), None]));
        assert!(c.needs_link, "one game item is enough");
        assert!(!c.time_based_drops[0].needs_link && c.time_based_drops[1].needs_link);
    }

    #[test]
    fn the_drops_page_copy_of_a_badge_emote_linked_or_no_page_campaign_needs_nothing() {
        let cases = [
            page_campaign("c", false, Some("https://link"), &[Some("BADGE")]),
            page_campaign("c", false, Some("https://link"), &[Some("EMOTE")]),
            page_campaign("c", true, Some("https://link"), &[None]),
            page_campaign("c", false, None, &[None]),
            page_campaign("c", false, Some(""), &[None]),
        ];
        for c in cases {
            let c = stamped(c);
            assert!(!c.needs_link && !c.time_based_drops[0].needs_link, "{:?}", c.account_link);
            assert_eq!(c.link_prompt, None);
        }
    }

    #[test]
    fn an_inventory_copy_is_stamped_once_its_link_is_filled() {
        crate::services::drops_service::remember_account_link("rewards-link-stamp", "https://link");
        let mut items = vec![item(page_campaign("rewards-link-stamp", false, None, &[None]), CampaignStatus::Active, 1)];
        crate::services::drops_service::fill_account_links(&mut items);
        let c = &items[0].campaign;
        assert_eq!(c.account_link.as_deref(), Some("https://link"));
        assert!(c.needs_link && c.time_based_drops[0].needs_link);
        assert!(c.link_prompt.is_some());
    }

    #[test]
    fn a_campaign_with_no_category_offers_no_stream_search() {
        let mut c = campaign("1", "Rust", 20, vec![]);
        c.has_category = false;
        assert!(card(&c, None, now()).find_stream.is_none());
    }

    #[test]
    fn overlay_live_watch_updates_card_percent_and_promotes_started_campaign() {
        let mut inv_campaign = campaign("c-inv", "Rust", 20, vec![drop("d1", 60, Some(10), false)]);
        inv_campaign.time_based_drops.push(drop("d2", 60, Some(0), false));
        let mut inv_item = item(inv_campaign, CampaignStatus::Active, 0);
        inv_item.progress_percentage = 8.0;

        let avail_campaign = campaign("c-avail", "Valorant", 20, vec![drop("d3", 30, None, false)]);
        let mut inventory = Some(InventoryResponse {
            items: vec![inv_item],
            total_campaigns: 1,
            active_campaigns: 1,
            upcoming_campaigns: 0,
            expired_campaigns: 0,
            completed_drops: vec![],
        });
        let mut campaigns = vec![avail_campaign];

        let here_drop = |id: &str, name: &str, mins: i32, req: i32, claimed: bool, inst: Option<&str>| {
            crate::services::watch_drops::HereDrop {
                id: id.into(),
                instance_id: inst.map(str::to_string),
                name: name.into(),
                image: String::new(),
                claimed,
                ready: false,
                pending: false,
                connect: false,
                needs_link: false,
                watched: false,
                locked: false,
                lead: false,
                status: String::new(),
                detail: None,
                bar: None,
                current_minutes: mins,
                required_minutes: req,
                claim_label: String::new(),
            }
        };
        let here_campaign = |id: &str, name: &str, game: &str, drops| crate::services::watch_drops::HereCampaign {
            id: id.into(),
            name: name.into(),
            game_name: game.into(),
            art: String::new(),
            box_art: String::new(),
            ends: String::new(),
            claimed_label: String::new(),
            started: true,
            link_url: None,
            needs_link: false,
            link_prompt: None,
            cumulative_minutes: 0,
            drops,
        };

        let live = crate::services::watch_drops::WatchDrops {
            campaigns: vec![
                here_campaign(
                    "c-inv",
                    "Rust",
                    "Rust",
                    vec![
                        here_drop("d1", "Skin 1", 60, 60, true, Some("inst-1")),
                        here_drop("d2", "Skin 2", 30, 60, false, None),
                    ],
                ),
                here_campaign(
                    "c-avail",
                    "Valorant",
                    "Valorant",
                    vec![here_drop("d3", "Spray", 15, 30, false, None)],
                ),
            ],
            ..Default::default()
        };

        overlay_live_watch(&mut inventory, &mut campaigns, &live);
        let view = build(inventory.as_ref(), &campaigns, "", now());

        let rust_group = view.in_progress.iter().find(|g| g.game == "Rust").expect("Rust group");
        assert_eq!(rust_group.campaigns[0].claimed_label, "1 of 2 claimed");
        assert!((rust_group.campaigns[0].percent - 75.0).abs() < 0.1);

        let val_group = view.in_progress.iter().find(|g| g.game == "Valorant").expect("Valorant promoted");
        assert!((val_group.campaigns[0].percent - 50.0).abs() < 0.1);
        assert!(view.available.iter().all(|g| g.game != "Valorant"));
    }

    #[test]
    fn expired_and_ended_early_campaigns_are_excluded_from_mobile_rewards() {
        let live_campaign = campaign("live-1", "Rust", 20, vec![drop("d-live", 60, Some(15), false)]);
        let ended_early = campaign("vb-early", "Vaultbreakers", 25, vec![drop("d-vb", 60, Some(30), false)]);
        let past_end = campaign("past-1", "OldGame", 10, vec![drop("d-old", 60, Some(20), false)]);

        let mut inventory = inv(
            vec![
                item(live_campaign.clone(), CampaignStatus::Active, 1),
                item(ended_early.clone(), CampaignStatus::Active, 1),
                item(past_end.clone(), CampaignStatus::Active, 1),
            ],
            0,
        );
        let fetched_at = Utc.with_ymd_and_hms(2026, 10, 16, 0, 0, 0).unwrap();
        crate::services::drops_overview::reconcile_inventory_against_active(
            &mut inventory,
            std::slice::from_ref(&live_campaign),
            Some(fetched_at),
        );

        let view = build(Some(&inventory), &[live_campaign, past_end], "", now());
        assert_eq!(view.in_progress.len(), 1);
        assert_eq!(view.in_progress[0].game, "Rust");
        assert!(view.available.is_empty(), "expired campaign must not appear in available");
    }
}
