//! Drops that Twitch lists outside its standard campaign list: the ones built
//! on containers and daily watch progress (the Pokémon chat badges, for one),
//! and a growing number of ordinary game drops. Twitch serves them from
//! `rewardCampaignsAvailableToUser` and `dropsCampaign(id:)`; this module reads
//! them and translates them into the ordinary drop model, so every drops
//! surface shows them like any other drop.
//!
//! Facts the translation rests on, read from the live API:
//! - A reward group is one reward tier. `WATCH` groups need minutes, repeated
//!   on `repeatableTimes` separate rolling 24-hour windows; `SUB` groups need
//!   subscriptions.
//! - A group's rewards can be containers holding a pool; the pool is what the
//!   viewer ends up with, drawn at random when it holds more than one.
//! - `self.status` is `IN_PROGRESS`, `CLAIMABLE` (earned, waiting to be
//!   claimed) or `CLAIMED`. `earnedReward` is set on a claimable container
//!   too, so only the status says whether it is claimed.
//! - A claim is the ordinary `claimDropRewards` call with the drop instance
//!   `userID#campaignID#rewardGroupID` (what twitch.tv's own chat panel sends).
//! - The viewer's fullest progress is under
//!   `currentUser.inventory.viewerRewardDropCampaignsInProgress`.

use crate::models::drops::{DropBenefit, DropCampaign, DropProgress, PoolReward, TimeBasedDrop, TwitchProgress};
use crate::services::drops_service::DropsService;
use anyhow::{anyhow, Result};
use chrono::{DateTime, Duration, Utc};
use log::debug;
use once_cell::sync::Lazy;
use serde_json::{json, Value};
use std::collections::{HashMap, HashSet};
use std::sync::Mutex;
use std::time::Instant;

const GQL_URL: &str = "https://gql.twitch.tv/gql";
/// A fetch this recent is reused rather than repeated. Matches the watch
/// loop's refresh, which is what keeps progress live while a stream plays.
const CACHE_SECS: u64 = 110;
/// The inventory reuses a fetch this recent instead of asking again.
pub const REUSE_FOR_INVENTORY_SECS: u64 = 300;
/// Minutes that rose within this long mean the drop is being earned now.
const ACCRUING_MINUTES: i64 = 5;
/// Prefix of the display id a campaign with no game is grouped under. It can
/// never collide with a Twitch category id, which is numeric.
pub const NO_CATEGORY_PREFIX: &str = "twitch-rewards-";

const LIST_QUERY: &str = "query { rewardCampaignsAvailableToUser { id name brand summary startsAt endsAt aboutURL game { id displayName boxArtURL } } }";

const SELF_FIELDS: &str = "self { status currentMinutesWatched currentSubs grantCount currentWindow { startedAt expiresAt } hasPreconditionsMet earnedReward { id name thumbnailURL } }";

static CACHE: Lazy<Mutex<Option<(u64, Instant, Vec<DropCampaign>)>>> = Lazy::new(|| Mutex::new(None));
static TRACKER: Lazy<Mutex<HashMap<String, Rise>>> = Lazy::new(|| Mutex::new(HashMap::new()));
static TRACK_GROUPS: Lazy<Mutex<(u64, Vec<TrackGroup>)>> = Lazy::new(|| Mutex::new((0, Vec::new())));

pub fn clear_cache() {
    if let Ok(mut c) = CACHE.lock() {
        *c = None;
    }
    if let Ok(mut t) = TRACKER.lock() {
        t.clear();
    }
    if let Ok(mut g) = TRACK_GROUPS.lock() {
        *g = (0, Vec::new());
    }
}

/// The last minutes seen for a reward tier and when they last went up.
#[derive(Clone, Debug, Default)]
pub struct Rise {
    last: i32,
    rose_at: Option<DateTime<Utc>>,
}

/// How a campaign is grouped on the drops page: under its game, or, for one
/// that runs across categories, under its owner, brand or its own name.
#[derive(Clone, Debug, PartialEq)]
pub struct DisplayGroup {
    pub game_id: String,
    pub game_name: String,
    pub image_url: String,
    pub has_category: bool,
}

fn slug(label: &str) -> String {
    let mut out = String::new();
    for ch in label.to_lowercase().chars() {
        if ch.is_alphanumeric() {
            out.push(ch);
        } else if !out.ends_with('-') {
            out.push('-');
        }
    }
    out.trim_matches('-').to_string()
}

fn text<'a>(v: &'a Value, key: &str) -> Option<&'a str> {
    v[key].as_str().map(str::trim).filter(|s| !s.is_empty())
}

/// Grouping for a standard-list campaign JSON (`game`, `owner`, `name`).
/// `None` only when there is nothing at all to label it with.
pub fn display_group(campaign: &Value) -> Option<DisplayGroup> {
    let game = &campaign["game"];
    if let (Some(id), Some(name)) = (
        text(game, "id"),
        text(game, "displayName").or_else(|| text(game, "name")),
    ) {
        return Some(DisplayGroup {
            game_id: id.to_string(),
            game_name: crate::services::badge_window::decode_html_entities(name),
            image_url: text(game, "boxArtURL").unwrap_or_default().to_string(),
            has_category: true,
        });
    }
    let label = text(&campaign["owner"], "name").or_else(|| text(campaign, "name"))?;
    let decoded = crate::services::badge_window::decode_html_entities(label);
    Some(no_category_group(&decoded))
}

fn no_category_group(label: &str) -> DisplayGroup {
    DisplayGroup {
        game_id: format!("{NO_CATEGORY_PREFIX}{}", slug(label)),
        game_name: label.to_string(),
        image_url: String::new(),
        has_category: false,
    }
}

/// The first reward image of a campaign's drops, for a campaign with no box art.
pub fn first_reward_image(drops: &[TimeBasedDrop]) -> String {
    drops
        .iter()
        .flat_map(|d| &d.benefit_edges)
        .map(|b| b.image_url.as_str())
        .find(|u| !u.is_empty() && !is_placeholder_art(u))
        .unwrap_or_default()
        .to_string()
}

/// Twitch's stand-in art for a reward with none of its own (a sword on grey):
/// `twitch-quests-assets/REWARD/default.png`. GTAVI's GTA DVD Chest wears it.
pub fn is_placeholder_art(url: &str) -> bool {
    url.contains("twitch-quests-assets/REWARD/default")
}

/// A reward still wearing Twitch's stand-in art shows what it gives next (the
/// chest shows its next chain), else the first real reward of its draw, else
/// the campaign's art. Every surface reads the drop's own image, so this is the
/// one place it is decided.
fn unplaceholder(drops: &mut [TimeBasedDrop], campaign_art: &str) {
    for d in drops.iter_mut() {
        let next = d.next_reward.as_ref().map(|r| r.image_url.clone()).filter(|u| !u.is_empty() && !is_placeholder_art(u));
        let pool = d.pool_rewards.iter().map(|r| r.image_url.clone()).find(|u| !u.is_empty() && !is_placeholder_art(u));
        let stand_in = next.or(pool).unwrap_or_else(|| campaign_art.to_string());
        for b in d.benefit_edges.iter_mut().filter(|b| is_placeholder_art(&b.image_url)) {
            b.image_url = stand_in.clone();
        }
    }
}

/// The one category every tier of a campaign counts in, as that campaign's
/// group, when Twitch lists the campaign itself with no game. None when the
/// tiers name no category, or several (a campaign for many games keeps its
/// own art and name).
fn tier_category(detail: &Value) -> Option<DisplayGroup> {
    let mut found: Option<&Value> = None;
    for g in detail["rewardGroups"].as_array().into_iter().flatten() {
        for cat in g["progressCriteria"]["categories"].as_array().into_iter().flatten() {
            let id = text(cat, "id")?;
            match found {
                Some(f) if text(f, "id") != Some(id) => return None,
                Some(_) => {}
                None => found = Some(cat),
            }
        }
    }
    let cat = found?;
    Some(DisplayGroup {
        game_id: text(cat, "id")?.to_string(),
        game_name: text(cat, "displayName")?.to_string(),
        image_url: text(cat, "boxArtURL").unwrap_or_default().to_string(),
        has_category: true,
    })
}

fn parse_time(v: &Value) -> Option<DateTime<Utc>> {
    v.as_str()
        .and_then(|s| DateTime::parse_from_rfc3339(s).ok())
        .map(|d| d.with_timezone(&Utc))
}

fn uint(v: &Value) -> u32 {
    v.as_u64().unwrap_or(0) as u32
}

/// Who is asking and what they already hold, for claims and ownership.
#[derive(Default)]
pub struct Viewer<'a> {
    /// The account's Twitch user id: a claim names `user#campaign#rewardGroup`.
    pub user_id: Option<&'a str>,
    /// Reward ids the account has claimed (`earnedDropRewards`), so a pool
    /// whose every reward is already held reads as done: Twitch never repeats one.
    pub claimed_items: HashSet<String>,
    /// Every item id in the account's earned rewards, whatever its status:
    /// an unopened container (a Night Out ball) is listed there too.
    pub earned_items: HashSet<String>,
}

/// One reward tier as a drop, with Twitch's own progress.
fn group_drop(
    campaign_id: &str,
    group: &Value,
    inventory_self: Option<&Value>,
    viewer: &Viewer,
    tracker: &mut HashMap<String, Rise>,
    now: DateTime<Utc>,
) -> TimeBasedDrop {
    let id = group["id"].as_str().unwrap_or_default().to_string();
    let criteria = &group["progressCriteria"];
    let per_day = uint(&criteria["requirements"]["minutesWatched"]);
    let subs = uint(&criteria["requirements"]["subs"]);
    let repeats = uint(&criteria["repeatableConfig"]["repeatableTimes"]).max(1);
    let is_sub = criteria["requirementType"].as_str() == Some("SUB") || (per_day == 0 && subs > 0);
    let (required_minutes, required_subs, required_days) = if is_sub {
        (0, subs.max(1), 0)
    } else {
        (per_day * repeats, 0, if repeats > 1 { repeats } else { 0 })
    };

    // The rewards the viewer ends up with: a container's pool, else the reward.
    let mut benefit_edges = Vec::new();
    let mut random_of = None;
    let mut pool_ids: Vec<String> = Vec::new();
    let mut unheld: Vec<&Value> = Vec::new();
    let mut pool_rewards: Vec<PoolReward> = Vec::new();
    // A daily chest whose pool has one reward per day (GTAVI's six chains)
    // is a ladder: each watched day gives the next one, in Twitch's order.
    let mut ladder: Vec<&Value> = Vec::new();
    // A container this tier opens that the account holds unopened.
    let mut holds_container = false;
    let mut container_ids: Vec<&str> = Vec::new();
    for reward in group["rewards"].as_array().into_iter().flatten() {
        let pool: Vec<&Value> = reward["pool"]["rewards"].as_array().into_iter().flatten().collect();
        // Read 2026-11-22: an opened ball leaves the list (only its badge
        // stays), so any listing, whatever its status, is one still held.
        if !pool.is_empty() {
            if let Some(id) = reward["id"].as_str() {
                container_ids.push(id);
                holds_container |= viewer.earned_items.contains(id);
            }
        }
        if !is_sub && repeats > 1 && pool.len() == repeats as usize {
            ladder = pool.clone();
        }
        if pool.len() > 1 {
            random_of = Some(pool.len() as u32);
            unheld.extend(pool.iter().copied().filter(|p| {
                p["id"].as_str().is_some_and(|id| !viewer.claimed_items.contains(id))
            }));
            for p in &pool {
                let Some(pid) = p["id"].as_str() else { continue };
                if pool_rewards.iter().any(|r| r.id == pid) {
                    continue;
                }
                pool_rewards.push(PoolReward {
                    id: pid.to_string(),
                    name: crate::services::badge_window::decode_html_entities(
                        p["name"].as_str().unwrap_or_default(),
                    ),
                    image_url: p["thumbnailURL"].as_str().unwrap_or_default().to_string(),
                    kind: reward_kind(p["distributionType"].as_str()).to_string(),
                    held: viewer.claimed_items.contains(pid),
                });
            }
        }
        pool_ids.extend(pool.iter().filter_map(|p| p["id"].as_str().map(str::to_string)));
        let benefit = |item: &Value, distribution_type: Option<&str>| DropBenefit {
            id: item["id"].as_str().unwrap_or_default().to_string(),
            name: crate::services::badge_window::decode_html_entities(
                item["name"].as_str().unwrap_or_default(),
            ),
            image_url: item["thumbnailURL"].as_str().unwrap_or_default().to_string(),
            distribution_type: distribution_type.map(str::to_string),
        };
        // A random draw shows its container (the Great Ball) first, until it
        // is opened, then the pool it draws from. `POOL` is Twitch's own name
        // for such a container. A pool of one is simply that reward.
        if pool.len() > 1 {
            benefit_edges.push(benefit(reward, Some("POOL")));
        }
        if pool.is_empty() {
            benefit_edges.push(benefit(reward, None));
        } else {
            benefit_edges.extend(pool.iter().map(|item| benefit(item, None)));
        }
    }

    let own = inventory_self
        .filter(|s| s.is_object())
        .or_else(|| Some(&group["self"]).filter(|s| s.is_object()));
    // The tier itself can name the ball as earned (the Night Out unlock does,
    // read 2026-11-22): held while the tier is not yet claimed, opened after.
    holds_container |= own.is_some_and(|s| {
        !matches!(s["status"].as_str(), Some("CLAIMED" | "FULFILLED"))
            && s["earnedReward"]["id"].as_str().is_some_and(|id| container_ids.contains(&id))
    });
    // Twitch holds this tier until the campaign's other rewards are earned
    // (the GTAVI Golden Iguana, a Great Ball's watch tier before a ball is
    // held). It can still say CLAIMABLE once the minutes are in, and a claim
    // then gives nothing, so it is never ready and never claimed. Twitch does
    // not always say so: the Iguana reads `hasPreconditionsMet: true` and
    // IN_PROGRESS at 953 of its 60 minutes (read 2026-11-19). A one-day watch
    // tier whose minutes are past its need while Twitch still holds it is
    // waiting on something else, so it is held back too.
    let held_back = own.is_some_and(|s| {
        s["hasPreconditionsMet"].as_bool() == Some(false)
            || (!is_sub
                && repeats == 1
                && required_minutes > 0
                && s["status"].as_str() == Some("IN_PROGRESS")
                && uint(&s["currentMinutesWatched"]) > required_minutes)
    });
    // A campaign's details give every multi-day tier the campaign's one shared
    // counter, started or not: 206 on five Pokémon never begun (read
    // 2026-12-13). Minutes count toward a day only once its window opened.
    let shared_counter = !inventory_self.is_some_and(Value::is_object) && required_days > 1;
    let progress = own.and_then(|s| {
        let status = s["status"].as_str().unwrap_or_default();
        let days_done = uint(&s["grantCount"]);
        let minutes = if shared_counter && days_done == 0 && !s["currentWindow"].is_object() {
            0
        } else {
            uint(&s["currentMinutesWatched"])
        };
        let subs_done = uint(&s["currentSubs"]);
        // A subscription tier is how a container is obtained (a Special Great
        // Ball). Twitch marks it CLAIMABLE once the subs are in, but the ball
        // is opened through its watch tier: here it simply means "you have it".
        let claimed = matches!(status, "CLAIMED" | "FULFILLED") || (is_sub && status == "CLAIMABLE");
        let ready = status == "CLAIMABLE" && !is_sub && !held_back;
        if minutes == 0 && subs_done == 0 && days_done == 0 && !claimed && !ready {
            return None; // not started: the requirement says it all
        }
        let expires = parse_time(&s["currentWindow"]["expiresAt"]);
        let lapsed = expires.is_some_and(|e| e <= now);
        let minutes_today = if required_days > 1 {
            if lapsed { 0 } else { minutes.min(per_day) }
        } else {
            minutes
        };
        // `grantCount` counts today as soon as today's minutes are in (Twitch
        // shows "20/20m (Day 2)" at grantCount 2), so today's minutes add only
        // while the day is still short.
        let mut current = if required_days > 1 {
            days_done * per_day + if minutes_today < per_day { minutes_today } else { 0 }
        } else if required_minutes > 0 {
            minutes
        } else {
            0
        };
        if claimed || ready {
            current = required_minutes;
        }
        let current = current.min(required_minutes) as i32;

        let rise = tracker.entry(id.clone()).or_insert(Rise { last: current, rose_at: None });
        if current > rise.last {
            rise.rose_at = Some(now);
        }
        rise.last = current;
        let accruing = !claimed
            && !ready
            && rise.rose_at.is_some_and(|t| now - t <= Duration::minutes(ACCRUING_MINUTES));

        Some(DropProgress {
            campaign_id: campaign_id.to_string(),
            drop_id: id.clone(),
            current_minutes_watched: current,
            required_minutes_watched: required_minutes as i32,
            is_claimed: claimed,
            last_updated: now,
            // Claimed like any drop, through claimDropRewards: Twitch's own
            // chat panel names the instance `user#campaign#rewardGroup`.
            drop_instance_id: viewer
                .user_id
                .filter(|_| ready)
                .map(|user| format!("{user}#{campaign_id}#{id}")),
            twitch_progress: Some(TwitchProgress {
                days_done,
                minutes_today,
                window_expires_at: expires.filter(|_| !lapsed),
                accruing,
                subs_done,
                ready_to_claim: ready,
                earned: text(&s["earnedReward"], "name").map(|name| {
                    let id = s["earnedReward"]["id"].as_str().unwrap_or_default().to_string();
                    // A container earned but not yet opened is still a draw.
                    let distribution_type = benefit_edges
                        .iter()
                        .find(|b| b.id == id)
                        .and_then(|b| b.distribution_type.clone());
                    DropBenefit {
                        id,
                        name: crate::services::badge_window::decode_html_entities(name),
                        image_url: s["earnedReward"]["thumbnailURL"].as_str().unwrap_or_default().to_string(),
                        distribution_type,
                    }
                }),
            }),
        })
    });

    // Every reward this tier could give is already held (Pichu, once claimed,
    // is the whole Poké Ball pool): nothing is left to earn here.
    let pool_held = !pool_ids.is_empty() && pool_ids.iter().all(|p| viewer.claimed_items.contains(p));
    let progress = match progress {
        Some(p) if p.is_claimed || p.twitch_progress.as_ref().is_some_and(|t| t.ready_to_claim) => Some(p),
        _ if pool_held => Some(DropProgress {
            campaign_id: campaign_id.to_string(),
            drop_id: id.clone(),
            current_minutes_watched: required_minutes as i32,
            required_minutes_watched: required_minutes as i32,
            is_claimed: true,
            last_updated: now,
            drop_instance_id: None,
            twitch_progress: Some(TwitchProgress {
                days_done: required_days,
                minutes_today: 0,
                window_expires_at: None,
                accruing: false,
                subs_done: required_subs,
                ready_to_claim: false,
                earned: (pool_ids.len() == 1).then(|| benefit_edges[0].clone()),
            }),
        }),
        other => other,
    };
    // One already held is simply claimed, whatever Twitch says it needs.
    let needs_earlier = held_back && !progress.as_ref().is_some_and(|p| p.is_claimed);
    // What this tier gives next. A ladder gives the reward after the days
    // already granted (`grantCount`), so the chest reads "Silver Chain" on
    // day 3, not the chest. Otherwise, Twitch never repeats a reward from a
    // pool, so one left unheld is what this draw will give (Squirtle once
    // Bulbasaur and Charmander are out).
    let granted = own.map(|s| uint(&s["grantCount"]) as usize).unwrap_or(0);
    let next = if ladder.is_empty() {
        (unheld.len() == 1).then(|| unheld[0])
    } else {
        ladder.get(granted).copied()
    };
    let next_reward = next.map(|r| DropBenefit {
        id: r["id"].as_str().unwrap_or_default().to_string(),
        name: crate::services::badge_window::decode_html_entities(
            r["name"].as_str().unwrap_or_default(),
        ),
        image_url: r["thumbnailURL"].as_str().unwrap_or_default().to_string(),
        distribution_type: None,
    });
    // A claimed draw holds what came out of it, whether or not the account's
    // earned list (first 100) reached it yet.
    if let Some(p) = progress.as_ref().filter(|p| p.is_claimed) {
        if let Some(e) = p.twitch_progress.as_ref().and_then(|t| t.earned.as_ref()) {
            if let Some(r) = pool_rewards.iter_mut().find(|r| r.id == e.id) {
                r.held = true;
            }
        }
    }

    TimeBasedDrop {
        id,
        name: crate::services::badge_window::decode_html_entities(
            group["name"].as_str().unwrap_or_default(),
        ),
        required_minutes_watched: required_minutes as i32,
        benefit_edges,
        progress,
        is_collectible: required_minutes > 0,
        required_subs,
        required_days,
        random_of,
        next_reward,
        needs_earlier,
        pool_rewards,
        // Decided once every campaign is read (`mark_containers`).
        obtains_container: false,
        precondition_drops: Vec::new(),
        holds_container,
        needs_link: false,
    }
}

/// A pool reward's kind, from Twitch's distribution type.
fn reward_kind(distribution_type: Option<&str>) -> &'static str {
    match distribution_type {
        Some("BADGE") => "badge",
        Some("EMOTE") => "emote",
        _ => "item",
    }
}

/// Marks the subscription tiers that only get a container: another tier
/// draws from the same pool (the Special Great Ball, opened by its watch
/// tier), or Twitch says the tier earned the container itself. A tier that
/// draws its own reward (GTAVI's sub emotes and badges) stays a reward. Pure.
fn mark_containers(campaigns: &mut [DropCampaign]) {
    let drawn_elsewhere: HashSet<String> = campaigns
        .iter()
        .flat_map(|c| &c.time_based_drops)
        .filter(|d| d.required_subs == 0)
        .flat_map(|d| d.pool_rewards.iter().map(|r| r.id.clone()))
        .collect();
    for d in campaigns.iter_mut().flat_map(|c| c.time_based_drops.iter_mut()) {
        if d.required_subs == 0 || d.random_of.unwrap_or(0) <= 1 {
            continue;
        }
        let earned_container = d
            .progress
            .as_ref()
            .and_then(|p| p.twitch_progress.as_ref())
            .and_then(|t| t.earned.as_ref())
            .is_some_and(|e| e.distribution_type.as_deref() == Some("POOL"));
        d.obtains_container = earned_container || d.pool_rewards.iter().any(|r| drawn_elsewhere.contains(&r.id));
    }

    // Mirror the container supply check on watch tiers that open a sub-earned
    // container (e.g. Great Ball 1 of 3): once every earned sub container has
    // already been opened or is ready to open (`sub_earned <= watch_used`),
    // extra watch repeats without an open window or held ball cannot advance
    // by watching, so mark them non-collectible instead of offering Collect.
    let tier_grants = |d: &TimeBasedDrop| -> u32 {
        d.progress.as_ref().map_or(0, |p| {
            let g = p.twitch_progress.as_ref().map_or(0, |t| t.days_done);
            if g > 0 {
                g
            } else if p.is_claimed
                || p.twitch_progress.as_ref().is_some_and(|t| t.ready_to_claim)
            {
                1
            } else {
                0
            }
        })
    };
    let mut watch_group_count: HashMap<String, usize> = HashMap::new();
    for d in campaigns.iter().flat_map(|c| &c.time_based_drops) {
        if !d.obtains_container && d.required_subs == 0 && d.required_minutes_watched > 0 {
            for b in &d.benefit_edges {
                if b.distribution_type.as_deref() == Some("POOL") {
                    *watch_group_count.entry(b.id.clone()).or_insert(0) += 1;
                }
            }
        }
    }
    let mut sub_earned: HashMap<String, u32> = HashMap::new();
    let mut watch_used: HashMap<String, u32> = HashMap::new();
    for d in campaigns.iter().flat_map(|c| &c.time_based_drops) {
        let grants = tier_grants(d);
        if d.obtains_container {
            for b in &d.benefit_edges {
                if b.distribution_type.as_deref() == Some("POOL") {
                    *sub_earned.entry(b.id.clone()).or_insert(0) += grants;
                }
            }
        } else if d.required_subs == 0 && d.required_minutes_watched > 0 {
            let claimed_or_ready = d.progress.as_ref().is_some_and(|p| {
                p.is_claimed || p.twitch_progress.as_ref().is_some_and(|t| t.ready_to_claim)
            });
            let days_done = d
                .progress
                .as_ref()
                .and_then(|p| p.twitch_progress.as_ref())
                .map_or(0, |t| t.days_done);
            for b in &d.benefit_edges {
                if b.distribution_type.as_deref() == Some("POOL") {
                    let multi_group = watch_group_count.get(&b.id).copied().unwrap_or(0) > 1;
                    let used = if multi_group && d.required_days > 1 {
                        if claimed_or_ready || days_done >= d.required_days { 1 } else { 0 }
                    } else {
                        grants
                    };
                    *watch_used.entry(b.id.clone()).or_insert(0) += used;
                }
            }
        }
    }
    for c in campaigns.iter_mut() {
        // Within a campaign, Twitch opens only one container of a POOL at a
        // time (e.g. Great Ball 3 Day 1 of 3 resting blocks Great Ball 1 & 2
        // until Great Ball 3 finishes). Mark untouched siblings non-collectible
        // so Drops Center and watch_drops match Autopilot.
        let mut in_progress_pools: HashSet<String> = HashSet::new();
        for d in &c.time_based_drops {
            if d.required_subs > 0 || d.required_minutes_watched <= 0 {
                continue;
            }
            let claimed = d.progress.as_ref().is_some_and(|p| p.is_claimed);
            let ready = d
                .progress
                .as_ref()
                .and_then(|p| p.twitch_progress.as_ref())
                .is_some_and(|t| t.ready_to_claim);
            let active_progress = !claimed
                && !ready
                && d.progress.as_ref().is_some_and(|p| {
                    p.current_minutes_watched > 0
                        || p.twitch_progress.as_ref().is_some_and(|t| {
                            t.days_done > 0 || t.minutes_today > 0 || t.window_expires_at.is_some()
                        })
                });
            if active_progress {
                for b in &d.benefit_edges {
                    if b.distribution_type.as_deref() == Some("POOL") {
                        in_progress_pools.insert(b.id.clone());
                    }
                }
            }
        }
        for d in &mut c.time_based_drops {
            if d.required_subs > 0 || d.required_minutes_watched <= 0 {
                continue;
            }
            let claimed = d.progress.as_ref().is_some_and(|p| p.is_claimed);
            let ready = d
                .progress
                .as_ref()
                .and_then(|p| p.twitch_progress.as_ref())
                .is_some_and(|t| t.ready_to_claim);
            let window_open = d
                .progress
                .as_ref()
                .and_then(|p| p.twitch_progress.as_ref())
                .is_some_and(|t| t.window_expires_at.is_some());
            let untouched = d.progress.is_none();
            let sibling_in_progress = untouched
                && d.benefit_edges
                    .iter()
                    .any(|b| b.distribution_type.as_deref() == Some("POOL") && in_progress_pools.contains(&b.id));
            let needs_more_subs = d
                .benefit_edges
                .iter()
                .filter(|b| b.distribution_type.as_deref() == Some("POOL"))
                .any(|b| {
                    sub_earned.get(&b.id).is_some_and(|&earned| {
                        let used = watch_used.get(&b.id).copied().unwrap_or(0);
                        earned <= used
                    })
                });
            if sibling_in_progress || (needs_more_subs && !d.holds_container && !window_open && !claimed && !ready) {
                d.is_collectible = false;
            }
        }
    }
}

/// The tiers Twitch holds until their campaign's other rewards are earned
/// (`TimeBasedDrop::needs_earlier`), by drop id. Pure.
pub fn held_back(campaigns: &[DropCampaign]) -> Vec<String> {
    campaigns
        .iter()
        .flat_map(|c| &c.time_based_drops)
        .filter(|d| d.needs_earlier)
        .map(|d| d.id.clone())
        .collect()
}

/// Translates the campaign list and its details into ordinary drops. Pure:
/// `list` is `rewardCampaignsAvailableToUser`, `details` the response data
/// holding `c0..cN` (`dropsCampaign`) and `currentUser` (its id, the in-progress
/// list and `earnedDropRewards`).
pub fn build(
    list: &[Value],
    details: &Value,
    tracker: &mut HashMap<String, Rise>,
    now: DateTime<Utc>,
) -> Vec<DropCampaign> {
    let user = &details["currentUser"];
    let earned = || user["inventory"]["earnedDropRewards"]["edges"].as_array().into_iter().flatten();
    let viewer = Viewer {
        user_id: text(user, "id"),
        claimed_items: earned()
            .filter(|e| matches!(e["node"]["status"].as_str(), Some("CLAIMED" | "FULFILLED")))
            .filter_map(|e| e["node"]["item"]["id"].as_str().map(str::to_string))
            .collect(),
        earned_items: earned().filter_map(|e| e["node"]["item"]["id"].as_str().map(str::to_string)).collect(),
    };
    let mut inventory: HashMap<&str, &Value> = HashMap::new();
    for campaign in details["currentUser"]["inventory"]["viewerRewardDropCampaignsInProgress"]
        .as_array()
        .into_iter()
        .flatten()
    {
        for group in campaign["rewardGroups"].as_array().into_iter().flatten() {
            if let Some(id) = group["id"].as_str() {
                inventory.insert(id, &group["self"]);
            }
        }
    }

    let mut out = Vec::new();
    let mut firsts: Vec<String> = Vec::new();
    for (i, item) in list.iter().enumerate() {
        let detail = &details[format!("c{i}")];
        let Some(id) = text(item, "id") else { continue };
        if detail.is_null() {
            continue;
        }
        let (Some(start_at), Some(end_at)) = (parse_time(&item["startsAt"]), parse_time(&item["endsAt"]))
        else {
            continue;
        };
        if start_at > now || end_at < now {
            continue;
        }
        let name = text(item, "name").unwrap_or(id);
        // A campaign Twitch lists without a game (GTAVI's) whose tiers all count
        // in one category is that category's: its name and box art, not the
        // campaign's own art (Twitch's heist logo, or its default sword).
        let group = display_group(item)
            .filter(|g| g.has_category)
            .or_else(|| tier_category(detail))
            .unwrap_or_else(|| no_category_group(text(item, "brand").unwrap_or(name)));

        let mut drops: Vec<TimeBasedDrop> = detail["rewardGroups"]
            .as_array()
            .into_iter()
            .flatten()
            .map(|g| {
                let own = g["id"].as_str().and_then(|gid| inventory.get(gid).copied());
                group_drop(id, g, own, &viewer, tracker, now)
            })
            .collect();
        if drops.is_empty() {
            continue;
        }
        // Tiers in the order you earn them, and repeats of one reward (the
        // three Special Balls) numbered so each reads as its own tier.
        drops.sort_by_key(|d| (d.required_subs, d.required_minutes_watched));
        let first_tier = drops[0].name.clone();
        number_repeats(&mut drops);

        let image_url = if group.has_category && !group.image_url.is_empty() {
            group.image_url.clone()
        } else {
            text(detail, "imageURL")
                .filter(|u| !is_placeholder_art(u))
                .map(str::to_string)
                .unwrap_or_else(|| first_reward_image(&drops))
        };
        unplaceholder(&mut drops, &image_url);
        firsts.push(first_tier);
        // Where it counts: every category any tier names, in Twitch's order.
        let mut category_ids: Vec<String> = Vec::new();
        for g in detail["rewardGroups"].as_array().into_iter().flatten() {
            for cat in g["progressCriteria"]["categories"].as_array().into_iter().flatten() {
                if let Some(cid) = cat["id"].as_str() {
                    if !category_ids.iter().any(|c| c == cid) {
                        category_ids.push(cid.to_string());
                    }
                }
            }
        }
        out.push(DropCampaign {
            id: id.to_string(),
            name: crate::services::badge_window::decode_html_entities(name),
            game_id: group.game_id,
            game_name: group.game_name,
            description: crate::services::badge_window::decode_html_entities(
                text(item, "summary").filter(|s| *s != name).unwrap_or_default(),
            ),
            image_url,
            start_at,
            end_at,
            time_based_drops: drops,
            is_account_connected: true,
            allowed_channels: Vec::new(),
            is_acl_based: false,
            details_url: text(item, "aboutURL").map(str::to_string),
            account_link: None,
            separate_progress: true,
            has_category: group.has_category,
            category_ids,
            needs_link: false,
            link_prompt: None,
        });
    }
    disambiguate_names(&mut out, &firsts);
    mark_containers(&mut out);
    out
}

/// A reward group that sits on a progression track: the Pokémon evolutions,
/// where only the equipped lane (one per evolution line, shared by its
/// stages) earns progress. The balls are on a track of their own with no lane.
#[derive(Debug, Clone, PartialEq)]
pub struct TrackGroup {
    pub campaign_id: String,
    pub campaign_name: String,
    pub start_at: DateTime<Utc>,
    pub end_at: DateTime<Utc>,
    pub group_id: String,
    pub track: String,
    pub lane: Option<String>,
    /// Whether this account can work on it, by Twitch's own inventory. `None`
    /// when the answer carried no inventory.
    pub open: Option<bool>,
}

/// Whether a tier's own progress proves it was worked on. Its status and
/// minutes do not: a campaign's details say IN_PROGRESS for every tier.
fn begun(own: &Value) -> bool {
    uint(&own["grantCount"]) > 0
        || own["currentWindow"].is_object()
        || matches!(own["status"].as_str(), Some("CLAIMABLE" | "CLAIMED" | "FULFILLED"))
}

/// Every running campaign's track groups, in Twitch's order. Pure, from the
/// same answers `build` reads.
pub fn track_groups_from(list: &[Value], details: &Value, now: DateTime<Utc>) -> Vec<TrackGroup> {
    let mut out = Vec::new();
    let in_progress: Option<HashSet<&str>> =
        details["currentUser"]["inventory"]["viewerRewardDropCampaignsInProgress"].as_array().map(|campaigns| {
            campaigns
                .iter()
                .flat_map(|c| c["rewardGroups"].as_array().into_iter().flatten())
                .filter(|g| g["self"].is_object())
                .filter_map(|g| text(g, "id"))
                .collect()
        });
    for (i, item) in list.iter().enumerate() {
        let detail = &details[format!("c{i}")];
        let Some(id) = text(item, "id") else { continue };
        let (Some(start_at), Some(end_at)) = (parse_time(&item["startsAt"]), parse_time(&item["endsAt"]))
        else {
            continue;
        };
        if detail.is_null() || start_at > now || end_at < now {
            continue;
        }
        for g in detail["rewardGroups"].as_array().into_iter().flatten() {
            let (Some(group_id), Some(track)) = (text(g, "id"), text(g, "track")) else { continue };
            out.push(TrackGroup {
                campaign_id: id.to_string(),
                campaign_name: text(item, "name").unwrap_or(id).to_string(),
                start_at,
                end_at,
                group_id: group_id.to_string(),
                track: track.to_string(),
                lane: text(g, "lane").map(str::to_string),
                open: in_progress.as_ref().map(|ids| ids.contains(group_id) || begun(&g["self"])),
            });
        }
    }
    out
}

/// The track groups from the last fetch.
pub fn track_groups() -> Vec<TrackGroup> {
    let epoch = crate::services::drops_auth_service::DropsAuthService::token_epoch();
    TRACK_GROUPS
        .lock()
        .ok()
        .filter(|g| g.0 == epoch)
        .map(|g| g.1.clone())
        .unwrap_or_default()
}

/// "Great Ball", "Great Ball", "Great Ball" become "Great Ball 1", "2", "3".
fn number_repeats(drops: &mut [TimeBasedDrop]) {
    let mut totals: HashMap<String, usize> = HashMap::new();
    for d in drops.iter() {
        *totals.entry(d.name.clone()).or_default() += 1;
    }
    let mut seen: HashMap<String, usize> = HashMap::new();
    for d in drops.iter_mut() {
        if totals.get(&d.name).copied().unwrap_or(0) > 1 {
            let n = seen.entry(d.name.clone()).or_default();
            *n += 1;
            d.name = format!("{} {}", d.name, n);
        }
    }
}

/// Campaigns in one group that share a name (Twitch names all three Pokémon
/// campaigns "First Partners Collection") take their first reward as the
/// name, and a subscription-only one says so, so each card reads differently.
fn disambiguate_names(campaigns: &mut [DropCampaign], firsts: &[String]) {
    let key = |c: &DropCampaign| (c.game_id.clone(), c.name.clone());
    let mut counts: HashMap<(String, String), usize> = HashMap::new();
    for c in campaigns.iter() {
        *counts.entry(key(c)).or_default() += 1;
    }
    for (c, first) in campaigns.iter_mut().zip(firsts) {
        if counts.get(&key(c)).copied().unwrap_or(0) < 2 {
            continue;
        }
        let sub_only = c.time_based_drops.iter().all(|d| d.required_subs > 0);
        if c.description.is_empty() {
            c.description = c.name.clone();
        }
        c.name = if sub_only { format!("{first} · Subscribe") } else { first.clone() };
    }
}

/// The campaign list split into details requests of at most
/// `GQL_MAX_ALIASES` campaigns (one alias each), as index ranges.
pub(crate) fn detail_chunks(count: usize) -> Vec<std::ops::Range<usize>> {
    let max = crate::services::twitch_limits::GQL_MAX_ALIASES;
    (0..count).step_by(max).map(|start| start..(start + max).min(count)).collect()
}

/// One details request: `c0..cN` read `count` campaigns, plus `currentUser`
/// (unaliased, so free under the cap; `merge_details` keeps the first).
pub(crate) fn details_query(count: usize) -> String {
    let group = format!(
        "rewardGroups {{ id name track lane progressCriteria {{ requirementType requirements {{ minutesWatched subs }} repeatableConfig {{ repeatableTimes }} categories {{ id displayName boxArtURL }} }} {SELF_FIELDS} rewards {{ id name thumbnailURL pool {{ rewards {{ id name thumbnailURL distributionType }} }} }} }}"
    );
    let vars: Vec<String> = (0..count).map(|i| format!("$id{i}: ID!")).collect();
    let fields: Vec<String> = (0..count)
        .map(|i| format!("c{i}: dropsCampaign(id: $id{i}) {{ id imageURL {group} }}"))
        .collect();
    format!(
        "query({}) {{ {} currentUser {{ id inventory {{ viewerRewardDropCampaignsInProgress {{ id rewardGroups {{ id {SELF_FIELDS} }} }} earnedDropRewards(first: 100) {{ edges {{ node {{ status item {{ id }} }} }} }} }} }} }}",
        vars.join(", "),
        fields.join(" ")
    )
}

/// Every details answer's `data` as one object, as `build` reads it: chunk
/// k's `cN` becomes `c<start of k + N>`, and `currentUser` comes from the
/// first chunk.
fn merge_details(chunks: &[(std::ops::Range<usize>, Value)]) -> Value {
    let mut merged = serde_json::Map::new();
    for (range, data) in chunks {
        for (i, at) in range.clone().enumerate() {
            merged.insert(format!("c{at}"), data[format!("c{i}")].clone());
        }
        if !data["currentUser"].is_null() && !merged.contains_key("currentUser") {
            merged.insert("currentUser".into(), data["currentUser"].clone());
        }
    }
    Value::Object(merged)
}

async fn post(client: &reqwest::Client, token: &str, device_id: &str, session_id: &str, body: Value) -> Result<Value> {
    Ok(client
        .post(GQL_URL)
        .headers(DropsService::gql_headers(token, device_id, session_id))
        .json(&body)
        .timeout(std::time::Duration::from_secs(15))
        .send()
        .await?
        .json()
        .await?)
}

/// The drops in Twitch's second list, as ordinary drops. The list, then every
/// campaign's tiers and the viewer's progress, in as few details requests as
/// the alias cap allows (asked at once).
pub async fn fetch(client: &reqwest::Client, token: &str, device_id: &str, session_id: &str) -> Result<Vec<DropCampaign>> {
    let epoch = crate::services::drops_auth_service::DropsAuthService::token_epoch();
    if let Some((cached_epoch, at, campaigns)) = CACHE.lock().ok().and_then(|c| c.clone()) {
        if cached_epoch == epoch && at.elapsed().as_secs() < CACHE_SECS {
            return Ok(crate::services::drops_service::filter_still_active(campaigns, Utc::now()));
        }
    }
    let list = post(client, token, device_id, session_id, json!({ "query": LIST_QUERY })).await?;
    let Some(items) = list["data"]["rewardCampaignsAvailableToUser"].as_array().cloned() else {
        return Err(anyhow!("no list in the answer: {}", list["errors"]));
    };
    let (campaigns, parsed_groups) = if items.is_empty() {
        (Vec::new(), Vec::new())
    } else {
        let requests = detail_chunks(items.len()).into_iter().map(|range| {
            let mut variables = serde_json::Map::new();
            for (i, item) in items[range.clone()].iter().enumerate() {
                variables.insert(format!("id{i}"), item["id"].clone());
            }
            let body = json!({ "query": details_query(range.len()), "variables": variables });
            async move {
                let details = post(client, token, device_id, session_id, body).await?;
                if details["data"].is_null() {
                    return Err(anyhow!("no details in the answer: {}", details["errors"]));
                }
                Ok::<_, anyhow::Error>((range, details["data"].clone()))
            }
        });
        let chunks = futures::future::try_join_all(requests).await?;
        let details = merge_details(&chunks);
        let now = Utc::now();
        let groups = track_groups_from(&items, &details, now);
        if crate::services::drops_auth_service::DropsAuthService::token_epoch() != epoch {
            let mut temp_tracker = HashMap::new();
            let built = build(&items, &details, &mut temp_tracker, now);
            return Ok(built);
        }
        let mut tracker = TRACKER.lock().map_err(|_| anyhow!("tracker poisoned"))?;
        (build(&items, &details, &mut tracker, now), groups)
    };
    if crate::services::drops_auth_service::DropsAuthService::token_epoch() != epoch {
        return Ok(campaigns);
    }
    if let Ok(mut groups) = TRACK_GROUPS.lock() {
        *groups = (epoch, parsed_groups);
    }
    debug!("[RewardDrops] {} campaigns from Twitch's second list", campaigns.len());
    if let Ok(mut c) = CACHE.lock() {
        *c = Some((epoch, Instant::now(), campaigns.clone()));
    }
    Ok(campaigns)
}

/// Inventory rows for the campaigns the viewer has started, the same shape the
/// standard inventory builds, so the Inventory tab and the phone list them.
pub fn inventory_items(campaigns: &[DropCampaign]) -> Vec<crate::models::drops::InventoryItem> {
    inventory_items_at(campaigns, Utc::now())
}

pub fn inventory_items_at(
    campaigns: &[DropCampaign],
    now: DateTime<Utc>,
) -> Vec<crate::models::drops::InventoryItem> {
    campaigns
        .iter()
        .filter(|c| c.time_based_drops.iter().any(|d| d.progress.is_some()))
        .map(|c| {
            let total = c.time_based_drops.len() as i32;
            let claimed = c
                .time_based_drops
                .iter()
                .filter(|d| d.progress.as_ref().is_some_and(|p| p.is_claimed))
                .count() as i32;
            let in_progress = c
                .time_based_drops
                .iter()
                .filter(|d| !d.needs_earlier && d.progress.as_ref().is_some_and(|p| !p.is_claimed))
                .count() as i32;
            // A tier counts in full when claimed or held for claiming, else by
            // its share of minutes; a subscription tier has no minutes to share,
            // and one Twitch holds behind the other rewards has none that count.
            let done: f32 = c
                .time_based_drops
                .iter()
                .map(|d| match &d.progress {
                    _ if d.needs_earlier => 0.0,
                    Some(p) if p.is_claimed => 1.0,
                    Some(p) if p.twitch_progress.as_ref().is_some_and(|t| t.ready_to_claim) => 1.0,
                    Some(p) if p.required_minutes_watched > 0 => {
                        (p.current_minutes_watched as f32 / p.required_minutes_watched as f32).min(1.0)
                    }
                    _ => 0.0,
                })
                .sum();
            let status = crate::services::drops_service::campaign_status(None, c.start_at, c.end_at, now);
            crate::models::drops::InventoryItem {
                campaign: c.clone(),
                status,
                progress_percentage: if total > 0 { done / total as f32 * 100.0 } else { 0.0 },
                total_drops: total,
                claimed_drops: claimed,
                drops_in_progress: in_progress,
            }
        })
        .collect()
}

/// The last fetched campaigns when fetched within `secs`.
pub fn cached_within(secs: u64) -> Option<Vec<DropCampaign>> {
    let epoch = crate::services::drops_auth_service::DropsAuthService::token_epoch();
    CACHE
        .lock()
        .ok()
        .and_then(|c| c.clone())
        .filter(|(e, at, _)| *e == epoch && at.elapsed().as_secs() < secs)
        .map(|(_, _, v)| crate::services::drops_service::filter_still_active(v, Utc::now()))
}

/// The last fetched campaigns, at any age; empty before the first fetch.
pub fn cached() -> Vec<DropCampaign> {
    let epoch = crate::services::drops_auth_service::DropsAuthService::token_epoch();
    CACHE
        .lock()
        .ok()
        .and_then(|c| c.as_ref().filter(|(e, _, _)| *e == epoch).map(|(_, _, v)| v.clone()))
        .unwrap_or_default()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn now() -> DateTime<Utc> {
        DateTime::parse_from_rfc3339("2026-09-25T12:00:00Z").unwrap().with_timezone(&Utc)
    }

    /// The Pokémon list items and details as Twitch answered them on 2026-09-25,
    /// trimmed to the fields read.
    fn list() -> Vec<Value> {
        vec![
            json!({ "id": "poke", "name": "First Partners Collection", "brand": "Pokemon",
                    "summary": "First Partners Collection", "startsAt": "2026-08-24T17:00:00Z",
                    "endsAt": "2026-10-01T07:00:00Z", "aboutURL": "https://help.twitch.tv/s/article/pokemon-chat-badges",
                    "game": null }),
            json!({ "id": "great-sub", "name": "First Partners Collection", "brand": "Pokemon",
                    "summary": "First Partners Collection", "startsAt": "2026-08-24T17:00:00Z",
                    "endsAt": "2026-10-01T07:00:00Z", "aboutURL": "https://help.twitch.tv/s/article/pokemon-chat-badges",
                    "game": null }),
            json!({ "id": "control", "name": "CONTROL Resonant launch", "brand": "",
                    "summary": "Celebrate the launch", "startsAt": "2026-09-22T14:00:00Z",
                    "endsAt": "2026-10-13T13:59:59.999Z", "aboutURL": "https://www.twitch.tv/drops/campaigns",
                    "game": { "id": "1338428218", "displayName": "CONTROL Resonant", "boxArtURL": "https://box/control.jpg" } }),
        ]
    }

    fn pool(names: &[&str]) -> Value {
        json!({ "rewards": names.iter().map(|n| json!({ "id": format!("id-{n}"), "name": n, "thumbnailURL": format!("https://art/{n}.png") })).collect::<Vec<_>>() })
    }

    fn details(poke_self: Value, inventory: Value) -> Value {
        json!({
            "c0": { "id": "poke", "imageURL": "https://art/campaign.png", "rewardGroups": [
                { "id": "g-poke", "name": "Poké Ball",
                  "progressCriteria": { "requirementType": "WATCH", "requirements": { "minutesWatched": 20, "subs": null },
                                        "repeatableConfig": { "repeatableTimes": 3 } },
                  "self": poke_self,
                  "rewards": [ { "id": "ball", "name": "Poké Ball", "thumbnailURL": "https://art/ball.png", "pool": pool(&["Pichu"]) } ] }
            ] },
            "c1": { "id": "great-sub", "imageURL": "https://art/campaign.png", "rewardGroups": [
                { "id": "g-sub2", "name": "Great Ball",
                  "progressCriteria": { "requirementType": "SUB", "requirements": { "minutesWatched": null, "subs": 2 }, "repeatableConfig": null },
                  "self": null,
                  "rewards": [ { "id": "great", "name": "Great Ball", "thumbnailURL": "https://art/great.png",
                                 "pool": pool(&["Charmander", "Bulbasaur", "Squirtle"]) } ] }
            ] },
            "c2": { "id": "control", "imageURL": "https://art/control-campaign.png", "rewardGroups": [
                { "id": "g-helmet", "name": "Sierra Helmet",
                  "progressCriteria": { "requirementType": "WATCH", "requirements": { "minutesWatched": 240, "subs": null }, "repeatableConfig": null },
                  "self": null,
                  "rewards": [ { "id": "helmet", "name": "Sierra Helmet", "thumbnailURL": "https://art/helmet.png", "pool": null } ] }
            ] },
            "currentUser": { "id": "u1", "inventory": { "viewerRewardDropCampaignsInProgress": inventory } }
        })
    }

    fn built(poke_self: Value, inventory: Value) -> Vec<DropCampaign> {
        build(&list(), &details(poke_self, inventory), &mut HashMap::new(), now())
    }

    fn inv(group: &str, own: Value) -> Value {
        json!([ { "id": "x", "rewardGroups": [ { "id": group, "self": own } ] } ])
    }

    #[test]
    fn a_watch_group_becomes_a_multi_day_drop() {
        let c = built(Value::Null, json!([]));
        let poke = &c[0];
        assert_eq!(poke.game_name, "Pokemon");
        assert_eq!(poke.game_id, "twitch-rewards-pokemon");
        assert!(!poke.has_category && poke.separate_progress);
        assert_eq!(poke.image_url, "https://art/campaign.png");
        let d = &poke.time_based_drops[0];
        assert_eq!((d.required_minutes_watched, d.required_days, d.required_subs), (60, 3, 0));
        assert_eq!(d.benefit_edges[0].name, "Pichu");
        assert_eq!(d.benefit_edges[0].image_url, "https://art/Pichu.png");
        assert_eq!(d.random_of, None);
    }

    #[test]
    fn evolution_groups_keep_their_track_and_lane_and_balls_have_no_lane() {
        // As Twitch answered on 2026-10-21: one track for every evolution, one
        // lane per line shared by its stages, the balls on a track with no lane.
        let list = vec![json!({ "id": "evo", "name": "Pokemon Evolutions", "brand": "Pokemon",
                                "startsAt": "2026-10-16T17:00:00Z", "endsAt": "2027-01-30T22:59:59.999Z", "game": null })];
        let details = json!({
            "c0": { "id": "evo", "rewardGroups": [
                { "id": "g-haunter", "name": "Haunter", "track": "pokemon#t", "lane": "lane-gastly" },
                { "id": "g-gengar", "name": "Gengar", "track": "pokemon#t", "lane": "lane-gastly" },
                { "id": "g-pikachu", "name": "Pikachu", "track": "pokemon#t", "lane": "lane-pichu" },
                { "id": "g-ball", "name": "Gastly", "track": "balls#b", "lane": null },
                { "id": "g-plain", "name": "Sierra Helmet" }
            ] },
            "currentUser": { "id": "u1" }
        });
        let at = DateTime::parse_from_rfc3339("2026-10-21T12:00:00Z").unwrap().with_timezone(&Utc);
        let groups = track_groups_from(&list, &details, at);
        let seen: Vec<(&str, &str, Option<&str>)> =
            groups.iter().map(|g| (g.group_id.as_str(), g.track.as_str(), g.lane.as_deref())).collect();
        assert_eq!(
            seen,
            vec![
                ("g-haunter", "pokemon#t", Some("lane-gastly")),
                ("g-gengar", "pokemon#t", Some("lane-gastly")),
                ("g-pikachu", "pokemon#t", Some("lane-pichu")),
                ("g-ball", "balls#b", None),
            ]
        );
        assert_eq!(groups[0].campaign_name, "Pokemon Evolutions");
        // A campaign that has ended has no track groups.
        let later = DateTime::parse_from_rfc3339("2027-02-01T00:00:00Z").unwrap().with_timezone(&Utc);
        assert!(track_groups_from(&list, &details, later).is_empty());
    }

    #[test]
    fn only_the_pokemon_twitchs_inventory_names_is_open_and_the_shared_counter_is_not_its_day() {
        // Brandon's account as Twitch answered on 2026-12-13: Piplup held, the
        // other three first forms not, and nothing of this event begun.
        let shared = json!({ "status": "IN_PROGRESS", "currentMinutesWatched": 206, "currentSubs": 0, "grantCount": 0,
                             "currentWindow": null, "hasPreconditionsMet": true });
        let untouched = json!({ "status": "IN_PROGRESS", "currentMinutesWatched": 0, "currentSubs": 0, "grantCount": 0,
                                "currentWindow": null, "hasPreconditionsMet": true });
        let claimed = json!({ "status": "CLAIMED", "currentMinutesWatched": 20, "grantCount": 3,
                              "currentWindow": { "expiresAt": "2026-11-05T00:37:28Z" } });
        let tier = |id: &str, lane: &str, own: &Value| {
            json!({ "id": id, "name": id, "track": "pokemon#t", "lane": lane, "self": own,
                    "progressCriteria": { "requirementType": "WATCH", "requirements": { "minutesWatched": 20, "subs": null },
                                          "repeatableConfig": { "repeatableTimes": 3 } },
                    "rewards": [ { "id": format!("r-{id}"), "name": id, "pool": null } ] })
        };
        let list = vec![json!({ "id": "holiday", "name": "Pokémon Holiday Collection", "brand": "Pokemon",
                                "startsAt": "2026-12-10T18:00:00Z", "endsAt": "2027-03-02T07:59:59Z", "game": null })];
        let mut answer = json!({
            "c0": { "id": "holiday", "rewardGroups": [
                tier("Empoleon", "lane-piplup", &shared),
                tier("Golduck", "lane-psyduck", &shared),
                tier("Prinplup", "lane-piplup", &untouched),
                tier("Blastoise", "lane-squirtle", &claimed)
            ] },
            "currentUser": { "id": "u1", "inventory": { "viewerRewardDropCampaignsInProgress": [
                { "id": "holiday", "rewardGroups": [ { "id": "Prinplup", "self": untouched } ] }
            ] } }
        });
        let at = DateTime::parse_from_rfc3339("2026-12-13T22:40:00Z").unwrap().with_timezone(&Utc);
        let open = |answer: &Value| -> Vec<Option<bool>> {
            track_groups_from(&list, answer, at).iter().map(|g| g.open).collect()
        };
        assert_eq!(open(&answer), vec![Some(false), Some(false), Some(true), Some(true)]);
        let drops = &build(&list, &answer, &mut HashMap::new(), at)[0].time_based_drops;
        let started: Vec<&str> =
            drops.iter().filter(|d| d.progress.is_some()).map(|d| d.name.as_str()).collect();
        assert_eq!(started, vec!["Blastoise"]);
        answer["currentUser"]["inventory"] = Value::Null;
        assert_eq!(open(&answer), vec![None; 4], "no inventory in the answer proves nothing");
    }

    #[test]
    fn a_sub_group_becomes_a_subscribe_drop_drawn_at_random() {
        let c = built(Value::Null, json!([]));
        let d = &c[1].time_based_drops[0];
        assert_eq!((d.required_minutes_watched, d.required_subs), (0, 2));
        assert!(!d.is_collectible);
        assert_eq!(d.random_of, Some(3));
        // The container first (what an unopened draw looks like), then the pool.
        let names: Vec<&str> = d.benefit_edges.iter().map(|b| b.name.as_str()).collect();
        assert_eq!(names, vec!["Great Ball", "Charmander", "Bulbasaur", "Squirtle"]);
        assert_eq!(d.benefit_edges[0].distribution_type.as_deref(), Some("POOL"));
        assert_eq!(d.benefit_edges[0].image_url, "https://art/great.png");
    }

    #[test]
    fn a_draw_names_every_reward_and_marks_the_held_ones() {
        // GTAVI-shaped: the DVD tier draws a Chain, a sub tier draws an emote itself.
        let list = vec![json!({ "id": "gtavi", "name": "GTAVI Launch Celebration", "brand": "Rockstar Games",
                                "startsAt": "2026-09-20T11:00:00Z", "endsAt": "2026-10-01T07:59:59Z", "game": null })];
        let member = |n: &str, kind: &str| json!({ "id": format!("id-{n}"), "name": n, "thumbnailURL": format!("https://art/{n}.png"), "distributionType": kind });
        let details = json!({
            "c0": { "id": "gtavi", "rewardGroups": [
                { "id": "g-dvd", "name": "GTA DVD Drops",
                  "progressCriteria": { "requirementType": "WATCH", "requirements": { "minutesWatched": 60, "subs": null },
                                        "repeatableConfig": { "repeatableTimes": 2 } },
                  "self": null,
                  "rewards": [ { "id": "dvd", "name": "GTA DVD", "thumbnailURL": "https://art/dvd.png",
                                 "pool": { "rewards": [ member("Purple Chain", "BADGE"), member("Bronze Chain", "BADGE") ] } } ] },
                { "id": "g-sub1e", "name": "GTA Sub 1 Emote",
                  "progressCriteria": { "requirementType": "SUB", "requirements": { "minutesWatched": null, "subs": 1 }, "repeatableConfig": null },
                  "self": { "status": "CLAIMED", "currentSubs": 1, "grantCount": 1,
                            "earnedReward": { "id": "id-BustedPlz", "name": "BustedPlz", "thumbnailURL": "https://art/BustedPlz.png" } },
                  "rewards": [ { "id": "emotes", "name": "Emote chest", "thumbnailURL": "https://art/chest.png",
                                 "pool": { "rewards": [ member("BustedPlz", "EMOTE"), member("DinoBusted", "EMOTE"), member("SabaBusted", "EMOTE") ] } } ] }
            ] },
            "currentUser": { "id": "u1", "inventory": { "viewerRewardDropCampaignsInProgress": [],
                "earnedDropRewards": { "edges": [ { "node": { "status": "CLAIMED", "item": { "id": "id-Purple Chain" } } } ] } } }
        });
        let c = build(&list, &details, &mut HashMap::new(), now());
        let tier = |id: &str| c[0].time_based_drops.iter().find(|d| d.id == id).unwrap();
        fn shown(d: &TimeBasedDrop) -> Vec<(&str, &str, bool)> {
            d.pool_rewards.iter().map(|r| (r.name.as_str(), r.kind.as_str(), r.held)).collect()
        }
        assert_eq!(shown(tier("g-dvd")), [("Purple Chain", "badge", true), ("Bronze Chain", "badge", false)]);
        assert_eq!(tier("g-dvd").pool_rewards[0].image_url, "https://art/Purple Chain.png");
        // A sub tier that draws its own reward is a reward, not a container,
        // and holds what came out even before the earned list shows it.
        let sub = tier("g-sub1e");
        assert!(!sub.obtains_container);
        assert_eq!(
            shown(sub),
            [("BustedPlz", "emote", true), ("DinoBusted", "emote", false), ("SabaBusted", "emote", false)]
        );
        // A tier with one reward lists none: its reward is the drop itself.
        assert!(built(Value::Null, json!([]))[0].time_based_drops[0].pool_rewards.is_empty());
    }

    #[test]
    fn a_sub_tier_whose_pool_another_tier_draws_only_gets_the_container() {
        // Nothing else draws from the Special Great Ball's pool here.
        let c = built(Value::Null, json!([]));
        assert!(!c[1].time_based_drops[0].obtains_container);
        // Its watch tier draws from the same pool: the sub tier only gets the ball.
        let mut d = details(Value::Null, json!([]));
        let mut watch = d["c1"]["rewardGroups"][0].clone();
        watch["id"] = json!("g-great-watch");
        watch["progressCriteria"] = json!({ "requirementType": "WATCH", "requirements": { "minutesWatched": 20, "subs": null },
                                            "repeatableConfig": { "repeatableTimes": 3 } });
        d["c1"]["rewardGroups"].as_array_mut().unwrap().push(watch);
        let c = build(&list(), &d, &mut HashMap::new(), now());
        let tier = |id: &str| c[1].time_based_drops.iter().find(|t| t.id == id).unwrap().clone();
        assert!(tier("g-sub2").obtains_container);
        assert!(!tier("g-great-watch").obtains_container);
        // Twitch saying the tier earned the container settles it too.
        let ball = json!({ "status": "CLAIMABLE", "currentSubs": 2, "grantCount": 0,
                           "earnedReward": { "id": "great", "name": "Great Ball", "thumbnailURL": "https://art/great.png" } });
        let c = built(Value::Null, inv("g-sub2", ball));
        assert!(c[1].time_based_drops[0].obtains_container);
    }

    #[test]
    fn repeatable_great_ball_with_one_sub_and_one_opened_is_not_collectible() {
        let make = |sub_grants: u32, watch_grants: u32, held_ball: bool| {
            let mut d = details(Value::Null, json!([]));
            let mut watch = d["c1"]["rewardGroups"][0].clone();
            watch["id"] = json!("g-great-watch");
            watch["progressCriteria"] = json!({
                "requirementType": "WATCH",
                "requirements": { "minutesWatched": 20, "subs": null },
                "repeatableConfig": { "repeatableTimes": 3 }
            });
            watch["self"] = json!({
                "status": "IN_PROGRESS",
                "currentMinutesWatched": 0,
                "grantCount": watch_grants,
                "currentWindow": null
            });
            d["c1"]["rewardGroups"][0]["self"] = json!({
                "status": if sub_grants > 0 { "CLAIMED" } else { "IN_PROGRESS" },
                "currentSubs": sub_grants,
                "grantCount": sub_grants
            });
            d["c1"]["rewardGroups"].as_array_mut().unwrap().push(watch);
            if held_ball {
                d["currentUser"]["inventory"]["earnedDropRewards"]["edges"] = json!([
                    { "node": { "status": "CLAIMED", "item": { "id": "great" } } }
                ]);
            }
            let c = build(&list(), &d, &mut HashMap::new(), now());
            c[1].time_based_drops
                .iter()
                .find(|t| t.id == "g-great-watch")
                .unwrap()
                .clone()
        };

        assert!(
            !make(1, 1, false).is_collectible,
            "1 sub earned + 1 Great Ball opened -> remaining repeats are not watch-collectible"
        );
        assert!(
            make(2, 1, false).is_collectible,
            "earning a 2nd sub unlocks Great Ball #2 as watch-collectible"
        );
        assert!(
            make(0, 0, true).is_collectible,
            "holding an unopened ball in earnedDropRewards keeps the watch tier collectible"
        );
    }

    #[test]
    fn in_progress_great_ball_defers_untouched_sibling_tiers() {
        let mut d = details(Value::Null, json!([]));
        let base_watch = |id: &str, name: &str, own: Value| {
            let mut w = d["c1"]["rewardGroups"][0].clone();
            w["id"] = json!(id);
            w["name"] = json!(name);
            w["progressCriteria"] = json!({
                "requirementType": "WATCH",
                "requirements": { "minutesWatched": 20, "subs": null },
                "repeatableConfig": { "repeatableTimes": 3 }
            });
            w["self"] = own;
            w
        };
        let gw1 = base_watch("gw1", "Great Ball 1", Value::Null);
        let gw2 = base_watch("gw2", "Great Ball 2", Value::Null);
        let gw3 = base_watch(
            "gw3",
            "Great Ball 3",
            json!({
                "status": "IN_PROGRESS",
                "currentMinutesWatched": 20,
                "grantCount": 1,
                "currentWindow": { "expiresAt": "2026-09-26T08:00:00Z" }
            }),
        );
        d["c1"]["rewardGroups"][0]["self"] = json!({
            "status": "CLAIMABLE",
            "currentSubs": 3,
            "grantCount": 3
        });
        let arr = d["c1"]["rewardGroups"].as_array_mut().unwrap();
        arr.push(gw1);
        arr.push(gw2);
        arr.push(gw3);
        let c = build(&list(), &d, &mut HashMap::new(), now());
        let drop = |id: &str| {
            c[1].time_based_drops
                .iter()
                .find(|t| t.id == id)
                .unwrap()
                .clone()
        };
        assert!(!drop("gw1").is_collectible, "untouched sibling Great Ball 1 must defer while Great Ball 3 is in progress");
        assert!(!drop("gw2").is_collectible, "untouched sibling Great Ball 2 must defer while Great Ball 3 is in progress");
        assert!(drop("gw3").is_collectible, "active Great Ball 3 stays collectible");
    }

    #[test]
    fn a_campaign_with_a_game_joins_that_game() {
        let c = built(Value::Null, json!([]));
        let control = &c[2];
        assert_eq!((control.game_id.as_str(), control.game_name.as_str()), ("1338428218", "CONTROL Resonant"));
        assert!(control.has_category && control.separate_progress);
        assert_eq!(control.image_url, "https://box/control.jpg");
        assert_eq!(control.time_based_drops[0].required_minutes_watched, 240);
    }

    #[test]
    fn progress_is_twitchs_own_and_the_inventory_wins() {
        let own = json!({ "status": "IN_PROGRESS", "currentMinutesWatched": 12, "currentSubs": 0, "grantCount": 1,
                          "currentWindow": { "startedAt": "2026-09-25T08:00:00Z", "expiresAt": "2026-09-26T08:00:00Z" } });
        let stale = json!({ "status": "IN_PROGRESS", "currentMinutesWatched": null, "grantCount": 0 });
        let c = built(stale, inv("g-poke", own));
        let p = c[0].time_based_drops[0].progress.clone().unwrap();
        assert_eq!((p.current_minutes_watched, p.required_minutes_watched, p.is_claimed), (32, 60, false));
        let t = p.twitch_progress.unwrap();
        assert_eq!((t.days_done, t.minutes_today), (1, 12));
        assert!(t.window_expires_at.is_some());
    }

    #[test]
    fn a_met_day_is_already_in_the_day_count() {
        // Twitch at the time of this state: "20/20m (Day 2)", the bar two thirds.
        let own = json!({ "status": "IN_PROGRESS", "currentMinutesWatched": 20, "grantCount": 2,
                          "currentWindow": { "expiresAt": "2026-09-26T09:00:00Z" } });
        let c = built(Value::Null, inv("g-poke", own));
        let p = c[0].time_based_drops[0].progress.clone().unwrap();
        assert_eq!((p.current_minutes_watched, p.required_minutes_watched), (40, 60));
        let t = p.twitch_progress.unwrap();
        assert_eq!((t.days_done, t.minutes_today), (2, 20));
    }

    #[test]
    fn a_lapsed_day_window_starts_today_at_zero() {
        let own = json!({ "status": "IN_PROGRESS", "currentMinutesWatched": 15, "grantCount": 1,
                          "currentWindow": { "expiresAt": "2026-09-25T04:39:54Z" } });
        let c = built(Value::Null, inv("g-poke", own));
        let p = c[0].time_based_drops[0].progress.clone().unwrap();
        assert_eq!(p.current_minutes_watched, 20);
        let t = p.twitch_progress.unwrap();
        assert_eq!(t.minutes_today, 0);
        assert!(t.window_expires_at.is_none());
    }

    #[test]
    fn not_started_means_requirement_only() {
        let untouched = json!({ "status": "IN_PROGRESS", "currentMinutesWatched": null, "currentSubs": null, "grantCount": 0 });
        let c = built(untouched, json!([]));
        assert!(c[0].time_based_drops[0].progress.is_none());
    }

    #[test]
    fn a_subscription_tier_means_you_have_the_ball_and_an_unlock_is_ready_to_open() {
        // Twitch marks a Special Great Ball's subscription tier CLAIMABLE once
        // the subs are in; the ball is opened through its watch tier, so this
        // reads as held, with nothing to claim.
        let earned = json!({ "status": "CLAIMABLE", "currentMinutesWatched": 0, "currentSubs": 4, "grantCount": 0,
                             "earnedReward": { "name": "Great Ball" } });
        let c = build(&list(), &{
            let mut d = details(Value::Null, json!([]));
            d["c1"]["rewardGroups"][0]["self"] = earned;
            d
        }, &mut HashMap::new(), now());
        let p = c[1].time_based_drops[0].progress.clone().unwrap();
        assert!(p.is_claimed);
        assert!(p.drop_instance_id.is_none());
        let t = p.twitch_progress.unwrap();
        assert!(!t.ready_to_claim);
        assert_eq!(t.subs_done, 4);

        // A watch tier Twitch marks CLAIMABLE is a ball ready to open.
        let unlocked = json!({ "status": "CLAIMABLE", "currentMinutesWatched": 20, "grantCount": 3 });
        let c = built(Value::Null, inv("g-poke", unlocked));
        let p = c[0].time_based_drops[0].progress.clone().unwrap();
        assert!(!p.is_claimed);
        assert!(p.twitch_progress.unwrap().ready_to_claim);

        let claimed = json!({ "status": "CLAIMED", "currentMinutesWatched": 20, "grantCount": 3 });
        let c = built(Value::Null, inv("g-poke", claimed));
        let p = c[0].time_based_drops[0].progress.clone().unwrap();
        assert!(p.is_claimed);
        assert_eq!(p.current_minutes_watched, 60);
    }

    #[test]
    fn accruing_only_while_minutes_rise() {
        let mut tracker = HashMap::new();
        let at = |m: u32| inv("g-poke", json!({ "status": "IN_PROGRESS", "currentMinutesWatched": m, "grantCount": 0,
                                               "currentWindow": { "expiresAt": "2026-09-26T08:00:00Z" } }));
        let accruing = |c: &[DropCampaign]| {
            c[0].time_based_drops[0].progress.as_ref().unwrap().twitch_progress.as_ref().unwrap().accruing
        };
        let t0 = now();
        assert!(!accruing(&build(&list(), &details(Value::Null, at(5)), &mut tracker, t0)));
        assert!(accruing(&build(&list(), &details(Value::Null, at(7)), &mut tracker, t0 + Duration::minutes(2))));
        // A second fetch seconds later with the same minutes keeps it lit.
        assert!(accruing(&build(&list(), &details(Value::Null, at(7)), &mut tracker, t0 + Duration::minutes(2) + Duration::seconds(20))));
        assert!(!accruing(&build(&list(), &details(Value::Null, at(7)), &mut tracker, t0 + Duration::minutes(9))));
    }

    #[test]
    fn an_ended_or_upcoming_campaign_is_skipped() {
        let late = DateTime::parse_from_rfc3339("2026-10-05T00:00:00Z").unwrap().with_timezone(&Utc);
        let c = build(&list(), &details(Value::Null, json!([])), &mut HashMap::new(), late);
        assert_eq!(c.iter().map(|c| c.id.as_str()).collect::<Vec<_>>(), vec!["control"]);
    }

    #[test]
    fn a_standard_campaign_without_a_game_is_grouped_not_dropped() {
        let g = display_group(&json!({ "name": "Sitewide Thing", "owner": { "name": "Twitch" }, "game": null })).unwrap();
        assert_eq!((g.game_id.as_str(), g.game_name.as_str(), g.has_category), ("twitch-rewards-twitch", "Twitch", false));
        let g = display_group(&json!({ "name": "Sitewide Thing", "game": null })).unwrap();
        assert_eq!(g.game_id, "twitch-rewards-sitewide-thing");
        assert!(display_group(&json!({ "game": null })).is_none());
        let real = display_group(&json!({ "game": { "id": "1", "displayName": "Rust", "boxArtURL": "b" } })).unwrap();
        assert!(real.has_category);
    }

    #[test]
    fn a_claimable_reward_is_claimed_like_any_drop() {
        let unlocked = json!({ "status": "CLAIMABLE", "currentMinutesWatched": 20, "grantCount": 3 });
        let c = built(Value::Null, inv("g-poke", unlocked));
        let p = c[0].time_based_drops[0].progress.clone().unwrap();
        // What twitch.tv's own chat panel sends to claimDropRewards to open it.
        assert_eq!(p.drop_instance_id.as_deref(), Some("u1#poke#g-poke"));

        // Nothing to claim, no instance.
        let own = json!({ "status": "IN_PROGRESS", "currentMinutesWatched": 12, "grantCount": 1 });
        let c = built(Value::Null, inv("g-poke", own));
        assert!(c[0].time_based_drops[0].progress.clone().unwrap().drop_instance_id.is_none());
    }

    /// A GTAVI-shaped campaign: a daily watch tier, and the Golden Iguana,
    /// a WATCH 60 tier Twitch gives only once every other reward is earned.
    fn iguana(own: Value) -> Vec<DropCampaign> {
        let list = vec![json!({ "id": "gtavi", "name": "GTAVI Launch Celebration", "brand": "Rockstar Games",
                                "startsAt": "2026-09-20T11:00:00Z", "endsAt": "2026-10-01T07:59:59Z",
                                "game": { "id": "gta6", "displayName": "Grand Theft Auto VI", "boxArtURL": "https://box/gta6.jpg" } })];
        let watch = |id: &str, name: &str, own: Value| {
            json!({ "id": id, "name": name,
                    "progressCriteria": { "requirementType": "WATCH", "requirements": { "minutesWatched": 60, "subs": null },
                                          "repeatableConfig": null },
                    "self": own,
                    "rewards": [ { "id": format!("r-{id}"), "name": name, "thumbnailURL": format!("https://art/{id}.png"), "pool": null } ] })
        };
        let details = json!({
            "c0": { "id": "gtavi", "imageURL": "https://art/gtavi.png", "rewardGroups": [
                watch("g-dvd", "GTA DVD Drops", json!({ "status": "IN_PROGRESS", "currentMinutesWatched": 40, "grantCount": 0, "hasPreconditionsMet": true })),
                watch("g-iguana", "Golden Iguana", own),
            ] },
            "currentUser": { "id": "u1", "inventory": { "viewerRewardDropCampaignsInProgress": [] } }
        });
        build(&list, &details, &mut HashMap::new(), now())
    }

    fn the_iguana(c: &[DropCampaign]) -> TimeBasedDrop {
        c[0].time_based_drops.iter().find(|d| d.id == "g-iguana").cloned().unwrap()
    }

    #[test]
    fn a_tier_twitch_holds_past_its_minutes_is_held_back_whatever_its_flag_says() {
        // Twitch's real answer for a held Golden Iguana: still
        // IN_PROGRESS at 953 of its 60 minutes, with hasPreconditionsMet true.
        let held = json!({ "status": "IN_PROGRESS", "currentMinutesWatched": 953, "grantCount": 0, "hasPreconditionsMet": true });
        let c = iguana(held);
        let d = the_iguana(&c);
        assert!(d.needs_earlier);
        let p = d.progress.clone().unwrap();
        assert!(!p.is_claimed && p.drop_instance_id.is_none());
        assert_eq!(held_back(&c), ["g-iguana"]);
        // Minutes still coming in are ordinary progress, held back by nothing.
        let earning = json!({ "status": "IN_PROGRESS", "currentMinutesWatched": 40, "grantCount": 0, "hasPreconditionsMet": true });
        assert!(!the_iguana(&iguana(earning)).needs_earlier);
    }

    #[test]
    fn a_daily_chest_with_one_reward_a_day_names_the_next_one() {
        // GTAVI's GTA DVD Drops as Twitch answered it on 2026-11-19: 60 min on
        // each of 6 days, a chest whose pool is the six chains, day 2 in.
        let chains = ["Purple Chain", "Bronze Chain", "Silver Chain", "Gold Chain", "Diamond Chain", "Miami Chain"];
        let list = vec![json!({ "id": "gtavi", "name": "GTAVI Launch Celebration", "brand": "Rockstar Games",
                                "startsAt": "2026-09-20T11:00:00Z", "endsAt": "2026-10-01T07:59:59Z", "game": null })];
        let chest = |granted: u32| {
            json!({
                "c0": { "id": "gtavi", "imageURL": "https://art/gtavi.png", "rewardGroups": [
                    { "id": "g-dvd", "name": "GTA DVD Drops",
                      "progressCriteria": { "requirementType": "WATCH", "requirements": { "minutesWatched": 60, "subs": null },
                                            "repeatableConfig": { "repeatableTimes": 6 } },
                      "self": { "status": "IN_PROGRESS", "currentMinutesWatched": 60, "grantCount": granted, "hasPreconditionsMet": true },
                      "rewards": [ { "id": "chest", "name": "GTA DVD Chest",
                                     "thumbnailURL": "https://static-cdn.jtvnw.net/twitch-quests-assets/REWARD/default.png",
                                     "pool": pool(&chains) } ] }
                ] },
                "currentUser": { "id": "u1", "inventory": { "viewerRewardDropCampaignsInProgress": [] } }
            })
        };
        let next = |granted: u32| {
            build(&list, &chest(granted), &mut HashMap::new(), now())[0].time_based_drops[0].next_reward.clone()
        };
        let day3 = next(2).expect("the third chain is next");
        assert_eq!((day3.name.as_str(), day3.image_url.as_str()), ("Silver Chain", "https://art/Silver Chain.png"));
        assert_eq!(next(0).unwrap().name, "Purple Chain");
        assert!(next(6).is_none(), "every chain given");
        // A pool of one over three days (the Poké Ball) is no ladder.
        let ball = built(json!({ "status": "IN_PROGRESS", "currentMinutesWatched": 20, "grantCount": 1 }), json!([]));
        assert!(ball[0].time_based_drops[0].next_reward.is_none());
    }

    #[test]
    fn a_gameless_campaign_counting_in_one_category_is_that_categorys_and_never_wears_the_sword() {
        // GTAVI as Twitch lists it (2026-11-21): no game on the campaign, its own
        // art Twitch's heist logo, the chest on Twitch's default sword, every
        // tier counting in Grand Theft Auto VI.
        let chains = ["Purple Chain", "Bronze Chain"];
        let list = vec![json!({ "id": "gtavi", "name": "GTAVI Launch Celebration", "brand": "Rockstar Games",
                                "startsAt": "2026-09-20T11:00:00Z", "endsAt": "2026-10-01T07:59:59Z", "game": null })];
        let gta = json!([{ "id": "1867279146", "displayName": "Grand Theft Auto VI", "boxArtURL": "https://box/gta6-285x380.jpg" }]);
        let details = |categories: Value| {
            json!({
                "c0": { "id": "gtavi", "imageURL": "https://static-cdn.jtvnw.net/twilight-static-assets/heist-train-glitch.png", "rewardGroups": [
                    { "id": "g-dvd", "name": "GTA DVD Drops",
                      "progressCriteria": { "requirementType": "WATCH", "requirements": { "minutesWatched": 60, "subs": null },
                                            "repeatableConfig": { "repeatableTimes": 2 }, "categories": categories },
                      "self": { "status": "IN_PROGRESS", "currentMinutesWatched": 60, "grantCount": 1, "hasPreconditionsMet": true },
                      "rewards": [ { "id": "chest", "name": "GTA DVD Chest",
                                     "thumbnailURL": "https://static-cdn.jtvnw.net/twitch-quests-assets/REWARD/default.png",
                                     "pool": pool(&chains) } ] }
                ] },
                "currentUser": { "id": "u1", "inventory": { "viewerRewardDropCampaignsInProgress": [] } }
            })
        };
        let c = build(&list, &details(gta.clone()), &mut HashMap::new(), now());
        assert_eq!((c[0].game_id.as_str(), c[0].game_name.as_str()), ("1867279146", "Grand Theft Auto VI"));
        assert_eq!(c[0].image_url, "https://box/gta6-285x380.jpg");
        // The chest shows the chain it gives next, never the sword.
        let chest = &c[0].time_based_drops[0].benefit_edges[0];
        assert_eq!(chest.name, "GTA DVD Chest");
        assert_eq!(chest.image_url, "https://art/Bronze Chain.png");
        // Tiers in two categories, or none: the campaign keeps its own name and art.
        let two = json!([gta[0].clone(), { "id": "2", "displayName": "Other", "boxArtURL": "b" }]);
        let mixed = build(&list, &details(two), &mut HashMap::new(), now());
        assert_eq!(mixed[0].game_name, "Rockstar Games");
        assert!(mixed[0].image_url.ends_with("heist-train-glitch.png"));
        assert!(is_placeholder_art("https://static-cdn.jtvnw.net/twitch-quests-assets/REWARD/default.png"));
        assert!(!is_placeholder_art("https://art/Bronze Chain.png"));
    }

    #[test]
    fn a_tier_held_behind_the_other_rewards_is_never_ready_or_claimed() {
        // A Golden Iguana with an hour in is not ready to claim: Twitch gives it
        // only after every other reward.
        let held = json!({ "status": "CLAIMABLE", "currentMinutesWatched": 60, "grantCount": 0, "hasPreconditionsMet": false });
        let c = iguana(held);
        let d = the_iguana(&c);
        assert!(d.needs_earlier);
        let p = d.progress.clone().unwrap();
        assert!(!p.is_claimed);
        // No instance: the auto-claim never sends it, no surface offers Claim.
        assert!(p.drop_instance_id.is_none());
        assert!(!p.twitch_progress.unwrap().ready_to_claim);
        assert_eq!(held_back(&c), ["g-iguana"]);
        // Counted in no progress: only the daily tier is in progress.
        let item = &inventory_items(&c)[0];
        assert_eq!(item.drops_in_progress, 1);
        assert!((item.progress_percentage - 40.0 / 60.0 / 2.0 * 100.0).abs() < 0.01);
        // Every surface reads it out of reach, with what it needs first.
        let locked = crate::services::evolution::with_held_back(HashMap::new(), &c);
        assert_eq!(locked.get("g-iguana").map(String::as_str), Some("Needs the other rewards first"));
        // An evolution stage keeps its own words.
        let stage = HashMap::from([("g-iguana".to_string(), "Needs the Gastly badge first".to_string())]);
        assert_eq!(
            crate::services::evolution::with_held_back(stage, &c)["g-iguana"],
            "Needs the Gastly badge first"
        );
    }

    #[test]
    fn a_held_tier_opens_once_twitch_says_the_others_are_in() {
        let open = json!({ "status": "CLAIMABLE", "currentMinutesWatched": 60, "grantCount": 0, "hasPreconditionsMet": true });
        let d = the_iguana(&iguana(open));
        assert!(!d.needs_earlier);
        let p = d.progress.unwrap();
        assert_eq!(p.drop_instance_id.as_deref(), Some("u1#gtavi#g-iguana"));
        assert!(p.twitch_progress.unwrap().ready_to_claim);
        // Already held: claimed, whatever Twitch says it needs.
        let got = json!({ "status": "CLAIMED", "currentMinutesWatched": 60, "grantCount": 1, "hasPreconditionsMet": false });
        let d = the_iguana(&iguana(got));
        assert!(!d.needs_earlier && d.progress.unwrap().is_claimed);
        // An answer without the flag holds nothing back.
        let older = json!({ "status": "CLAIMABLE", "currentMinutesWatched": 60, "grantCount": 0 });
        assert!(!the_iguana(&iguana(older)).needs_earlier);
        // Not started and held back: still out of reach.
        let fresh = json!({ "status": "IN_PROGRESS", "currentMinutesWatched": 0, "grantCount": 0, "hasPreconditionsMet": false });
        let d = the_iguana(&iguana(fresh));
        assert!(d.needs_earlier && d.progress.is_none());
    }

    #[test]
    fn the_details_query_asks_whether_a_tier_is_held_back() {
        assert!(details_query(1).contains("hasPreconditionsMet"));
    }

    #[test]
    fn the_last_unheld_badge_is_what_the_draw_gives() {
        let mut d = details(Value::Null, json!([]));
        d["currentUser"]["inventory"]["earnedDropRewards"] = json!({ "edges": [
            { "node": { "status": "CLAIMED", "item": { "id": "id-Charmander" } } },
            { "node": { "status": "CLAIMED", "item": { "id": "id-Bulbasaur" } } } ] });
        let c = build(&list(), &d, &mut HashMap::new(), now());
        let next = c[1].time_based_drops[0].next_reward.clone().expect("only Squirtle left");
        assert_eq!((next.name.as_str(), next.image_url.as_str()), ("Squirtle", "https://art/Squirtle.png"));

        // Two still open: a real draw, nothing named.
        let c = built(Value::Null, json!([]));
        assert!(c[1].time_based_drops[0].next_reward.is_none());
    }

    #[test]
    fn a_campaign_lists_every_category_it_counts_in() {
        let mut d = details(Value::Null, json!([]));
        d["c0"]["rewardGroups"][0]["progressCriteria"]["categories"] =
            json!([ { "id": "670867987" }, { "id": "509658" } ]);
        let c = build(&list(), &d, &mut HashMap::new(), now());
        assert_eq!(c[0].category_ids, vec!["670867987", "509658"]);
    }

    #[test]
    fn a_ball_listed_in_the_earned_rewards_is_one_still_held() {
        // An opened ball leaves the earned list (read 2026-11-22: only the
        // badges it gave stay), so a listing of the ball itself is one held.
        let mut d = details(json!({ "status": "IN_PROGRESS", "grantCount": 0 }), json!([]));
        let holds = |d: &Value| build(&list(), d, &mut HashMap::new(), now())[0].time_based_drops[0].holds_container;
        assert!(!holds(&d));
        d["currentUser"]["inventory"]["earnedDropRewards"] =
            json!({ "edges": [ { "node": { "status": "CLAIMABLE", "item": { "id": "ball" } } } ] });
        assert!(holds(&d));
        // The badge a ball gave is not the ball.
        d["currentUser"]["inventory"]["earnedDropRewards"] =
            json!({ "edges": [ { "node": { "status": "CLAIMED", "item": { "id": "id-Pichu" } } } ] });
        assert!(!holds(&d));
        // The unlock tier naming the ball as earned: held until it is opened.
        let tier = |status: &str| {
            details(json!({ "status": status, "grantCount": 0, "earnedReward": { "id": "ball", "name": "Poké Ball" } }), json!([]))
        };
        assert!(holds(&tier("IN_PROGRESS")));
        assert!(!holds(&tier("CLAIMED")));
    }

    #[test]
    fn a_pool_already_held_reads_as_done() {
        let mut d = details(json!({ "status": "IN_PROGRESS", "grantCount": 0 }), json!([]));
        d["currentUser"]["inventory"]["earnedDropRewards"] =
            json!({ "edges": [ { "node": { "status": "CLAIMED", "item": { "id": "id-Pichu" } } } ] });
        let c = build(&list(), &d, &mut HashMap::new(), now());
        let p = c[0].time_based_drops[0].progress.clone().unwrap();
        assert!(p.is_claimed);
        assert_eq!(p.twitch_progress.unwrap().earned.unwrap().name, "Pichu");

        // Two of three held: the draw is still open.
        d["currentUser"]["inventory"]["earnedDropRewards"] = json!({ "edges": [
            { "node": { "status": "CLAIMED", "item": { "id": "id-Charmander" } } },
            { "node": { "status": "CLAIMED", "item": { "id": "id-Bulbasaur" } } } ] });
        let c = build(&list(), &d, &mut HashMap::new(), now());
        assert!(c[1].time_based_drops[0].progress.is_none());
    }

    #[test]
    fn same_named_campaigns_and_repeated_tiers_read_differently() {
        let mut d = details(Value::Null, json!([]));
        let tier = d["c1"]["rewardGroups"][0].clone();
        let mut sub1 = tier.clone();
        sub1["id"] = json!("g-sub1");
        sub1["progressCriteria"]["requirements"]["subs"] = json!(1);
        d["c1"]["rewardGroups"] = json!([tier, sub1]);
        let c = build(&list(), &d, &mut HashMap::new(), now());
        assert_eq!(c[0].name, "Poké Ball");
        assert_eq!(c[0].description, "First Partners Collection");
        assert_eq!(c[1].name, "Great Ball · Subscribe");
        let tiers: Vec<(&str, u32)> =
            c[1].time_based_drops.iter().map(|t| (t.name.as_str(), t.required_subs)).collect();
        assert_eq!(tiers, vec![("Great Ball 1", 1), ("Great Ball 2", 2)]);
        assert_eq!(c[2].name, "CONTROL Resonant launch");
    }

    #[test]
    fn an_opened_draw_names_the_badge_that_came_out() {
        let claimed = json!({ "status": "CLAIMED", "currentMinutesWatched": 20, "grantCount": 3,
                              "earnedReward": { "id": "b", "name": "Bulbasaur", "thumbnailURL": "https://art/b.png" } });
        let c = built(Value::Null, inv("g-poke", claimed));
        let earned = c[0].time_based_drops[0].progress.clone().unwrap().twitch_progress.unwrap().earned.unwrap();
        assert_eq!((earned.name.as_str(), earned.image_url.as_str()), ("Bulbasaur", "https://art/b.png"));
    }

    #[test]
    fn only_started_campaigns_reach_the_inventory() {
        let own = json!({ "status": "IN_PROGRESS", "currentMinutesWatched": 12, "grantCount": 1,
                          "currentWindow": { "expiresAt": "2026-09-26T08:00:00Z" } });
        let c = built(Value::Null, inv("g-poke", own));
        let items = inventory_items(&c);
        assert_eq!(items.len(), 1);
        assert_eq!(items[0].campaign.id, "poke");
        assert_eq!((items[0].total_drops, items[0].claimed_drops, items[0].drops_in_progress), (1, 0, 1));
        assert!((items[0].progress_percentage - 32.0 / 60.0 * 100.0).abs() < 0.01);
    }

    #[test]
    fn the_details_query_uses_variables() {
        let q = details_query(2);
        assert!(q.starts_with("query($id0: ID!, $id1: ID!)"));
        assert!(q.contains("c1: dropsCampaign(id: $id1)"));
    }

    #[test]
    fn chunked_details_merge_back_in_list_order() {
        assert_eq!(detail_chunks(0), Vec::<std::ops::Range<usize>>::new());
        assert_eq!(detail_chunks(16), vec![0..15, 15..16]);
        let merged = merge_details(&[
            (0..2, json!({ "c0": { "id": "a" }, "c1": { "id": "b" }, "currentUser": { "id": "u1" } })),
            (2..3, json!({ "c0": { "id": "c" } })),
        ]);
        assert_eq!(merged["c0"]["id"], "a");
        assert_eq!(merged["c2"]["id"], "c");
        assert_eq!(merged["currentUser"]["id"], "u1");
    }

    #[test]
    fn decodes_html_entities_in_drop_and_benefit_names() {
        let group = json!({
            "id": "g1",
            "name": "&#43;1 Renown Dec 26 &amp; Bonus",
            "progressCriteria": { "requirementType": "WATCH_TIME", "requirements": { "minutesWatched": 30 } },
            "rewards": [{
                "id": "r1",
                "name": "&#43;1 Renown Dec 26",
                "thumbnailURL": "https://example.com/r1.png"
            }]
        });
        let drop = group_drop("c1", &group, None, &Viewer::default(), &mut HashMap::new(), Utc::now());
        assert_eq!(drop.name, "+1 Renown Dec 26 & Bonus");
        assert_eq!(drop.benefit_edges[0].name, "+1 Renown Dec 26");
    }
}

#[cfg(test)]
mod live_probe {
    use crate::services::drops_auth_service::DropsAuthService;
    use crate::services::drops_service::DropsService;
    use serde_json::{json, Value};

    async fn gql(client: &reqwest::Client, token: &str, body: Value) -> Value {
        let headers = DropsService::gql_headers(token, "probe0device0id", "probe0session0id");
        client
            .post("https://gql.twitch.tv/gql")
            .headers(headers)
            .json(&body)
            .send()
            .await
            .expect("request")
            .json()
            .await
            .expect("json")
    }

    /// The real fetch and translation against the signed-in account: what the
    /// drops pages will show.
    #[tokio::test]
    #[ignore = "live read-only fetch with the local Drops sign-in; run with --ignored --nocapture"]
    async fn live_translate() {
        let token = DropsAuthService::get_token().await.expect("drops sign-in");
        let client = crate::services::http::client_unbounded();
        let campaigns = super::fetch(&client, &token, "probe0device0id", "probe0session0id")
            .await
            .expect("fetch");
        for c in &campaigns {
            println!(
                "CAMPAIGN {} | {} [{}] category={} image={}",
                c.name, c.game_name, c.game_id, c.has_category, !c.image_url.is_empty()
            );
            for d in &c.time_based_drops {
                let rewards: Vec<&str> = d.benefit_edges.iter().map(|b| b.name.as_str()).collect();
                let p = d.progress.as_ref().map(|p| {
                    let t = p.twitch_progress.as_ref().unwrap();
                    format!(
                        "{}/{} claimed={} ready={} days={} today={} subs={} window={:?}",
                        p.current_minutes_watched, p.required_minutes_watched, p.is_claimed,
                        t.ready_to_claim, t.days_done, t.minutes_today, t.subs_done, t.window_expires_at
                    )
                });
                println!(
                    "  TIER {} | {} min, {} days, {} subs, random_of={:?} | {:?} | {}",
                    d.name, d.required_minutes_watched, d.required_days, d.required_subs,
                    d.random_of, rewards, p.unwrap_or_else(|| "not started".into())
                );
            }
        }
        for item in super::inventory_items(&campaigns) {
            println!("INVENTORY {} {:.0}%", item.campaign.name, item.progress_percentage);
        }
    }

    /// Which categories and channels count toward each reward tier, and what
    /// Twitch says earns on one channel: what automation needs to pick a stream.
    #[tokio::test]
    #[ignore = "live read-only eligibility read with the local Drops sign-in; run with --ignored --nocapture"]
    async fn live_eligibility() {
        let token = DropsAuthService::get_token().await.expect("drops sign-in");
        let client = crate::services::http::client_unbounded();
        let list = gql(&client, &token, json!({ "query": "query { rewardCampaignsAvailableToUser { id name } }" })).await;
        for item in list["data"]["rewardCampaignsAvailableToUser"].as_array().into_iter().flatten() {
            let r = gql(&client, &token, json!({
                "query": "query($id: ID!) { dropsCampaign(id: $id) { id name game { id name } rewardGroups { id name progressCriteria { requirementType isAutoProgressable channels { id } categories { id displayName } } } } }",
                "variables": { "id": item["id"] }
            })).await;
            println!("CAMPAIGN {} errors={}", item["name"], r["errors"]);
            for g in r["data"]["dropsCampaign"]["rewardGroups"].as_array().into_iter().flatten() {
                let cats: Vec<String> = g["progressCriteria"]["categories"].as_array().into_iter().flatten()
                    .map(|c| format!("{}:{}", c["id"].as_str().unwrap_or(""), c["displayName"].as_str().unwrap_or(""))).collect();
                let chans = g["progressCriteria"]["channels"].as_array().map(|a| a.len());
                println!("  GROUP {} | {} | auto={} | channels={:?} | categories({})={:?}",
                    g["name"], g["progressCriteria"]["requirementType"], g["progressCriteria"]["isAutoProgressable"], chans, cats.len(), cats.iter().take(12).collect::<Vec<_>>());
            }
        }
        // Twitch's own answer for one channel (the "pokemon" channel).
        let user = gql(&client, &token, json!({ "query": "query { user(login: \"pokemon\") { id stream { id game { id displayName } } } }" })).await;
        let id = user["data"]["user"]["id"].clone();
        println!("POKEMON CHANNEL {} live={}", id, user["data"]["user"]["stream"]);
        let per_channel = gql(&client, &token, json!({
            "query": "query($c: ID!) { channelDropCampaigns(channelID: $c) { id name } channelDropCampaignsProgress(channelID: $c) { id name } }",
            "variables": { "c": id }
        })).await;
        println!("PER_CHANNEL {}", per_channel);
    }

    /// Wall time of each request the drops page now waits on.
    #[tokio::test]
    #[ignore = "live read-only timing with the local Drops sign-in; run with --ignored --nocapture"]
    async fn live_timing() {
        let token = DropsAuthService::get_token().await.expect("drops sign-in");
        let client = crate::services::http::client_unbounded();
        for round in 0..2 {
            let t = std::time::Instant::now();
            let list = gql(&client, &token, json!({ "query": super::LIST_QUERY })).await;
            let list_ms = t.elapsed().as_millis();
            let items = list["data"]["rewardCampaignsAvailableToUser"].as_array().cloned().unwrap_or_default();
            let first = super::detail_chunks(items.len()).into_iter().next().unwrap_or(0..0);
            let mut vars = serde_json::Map::new();
            for (i, item) in items[first.clone()].iter().enumerate() {
                vars.insert(format!("id{i}"), item["id"].clone());
            }
            let t = std::time::Instant::now();
            let _ = gql(&client, &token, json!({ "query": super::details_query(first.len()), "variables": vars })).await;
            let details_ms = t.elapsed().as_millis();
            let t = std::time::Instant::now();
            let _ = gql(&client, &token, json!({ "query": "query { currentUser { inventory { earnedDropRewards(first: 100) { edges { node { status item { id } } } } } } }" })).await;
            let earned_ms = t.elapsed().as_millis();
            let t = std::time::Instant::now();
            let _ = crate::services::drops_service::DropsService::fetch_active_campaigns(&client, "probe0device0id", "probe0session0id").await;
            let all_ms = t.elapsed().as_millis();
            println!("TIMING round {round}: list {list_ms} ms, details {details_ms} ms (earned alone {earned_ms} ms), whole campaign fetch {all_ms} ms");
        }
    }

    /// What Twitch's own Inventory query says about the same campaigns: its
    /// in-progress list is what twitch.tv's inventory page renders and claims
    /// from (by dropInstanceID).
    #[tokio::test]
    #[ignore = "live read-only inventory read with the local Drops sign-in; run with --ignored --nocapture"]
    async fn live_inventory_view() {
        let token = DropsAuthService::get_token().await.expect("drops sign-in");
        let client = crate::services::http::client_unbounded();
        let inv = gql(
            &client,
            &token,
            json!({
                "operationName": "Inventory",
                "variables": { "fetchRewardCampaigns": false },
                "extensions": { "persistedQuery": { "version": 1, "sha256Hash": crate::services::drops_service::INVENTORY_QUERY_HASH } }
            }),
        )
        .await;
        let list = inv["data"]["currentUser"]["inventory"]["dropCampaignsInProgress"].as_array().cloned().unwrap_or_default();
        println!("INVENTORY {} campaigns in progress", list.len());
        for c in &list {
            println!("CAMPAIGN {} | {} | game={}", c["id"], c["name"], c["game"]);
            for d in c["timeBasedDrops"].as_array().into_iter().flatten() {
                let benefits: Vec<String> = d["benefitEdges"].as_array().into_iter().flatten()
                    .map(|e| format!("{}:{}", e["benefit"]["id"], e["benefit"]["name"])).collect();
                println!("  DROP {} | {} | req={} subs={} | self={} | {:?}",
                    d["id"], d["name"], d["requiredMinutesWatched"], d["requiredSubs"], d["self"], benefits);
            }
        }
    }

    /// The viewer's earned rewards from the second list: what twitch.tv reads
    /// to offer a claim (status + id).
    #[tokio::test]
    #[ignore = "live read-only earned-rewards read with the local Drops sign-in; run with --ignored --nocapture"]
    async fn live_earned_rewards() {
        let token = DropsAuthService::get_token().await.expect("drops sign-in");
        let client = crate::services::http::client_unbounded();
        let r = gql(
            &client,
            &token,
            json!({ "query": "query { currentUser { inventory { earnedDropRewards(first: 50) { edges { node { id status earnedAt isConnected item { id name distributionType } campaign { id brandName } } } } } } }" }),
        )
        .await;
        println!("ERRORS {}", r["errors"]);
        for e in r["data"]["currentUser"]["inventory"]["earnedDropRewards"]["edges"].as_array().into_iter().flatten() {
            println!("EARNED {}", e["node"]);
        }
    }

    /// Read-only field discovery against the signed-in account. Twitch strips
    /// introspection, but reports every invalid field by name; the canary
    /// `zzNotARealFieldZz` proves the parent type was reached.
    #[tokio::test]
    #[ignore = "live read-only probe with the local Drops sign-in; run with --ignored --nocapture"]
    async fn live_probe_reward_fields() {
        let token = DropsAuthService::get_token().await.expect("drops sign-in");
        let client = crate::services::http::client_unbounded();

        let list = gql(
            &client,
            &token,
            json!({ "query": "query { rewardCampaignsAvailableToUser { id name brand summary status startsAt endsAt aboutURL externalURL isSitewide game { id } unlockRequirements { minuteWatchedGoal subsGoal } rewards { id name } } }" }),
        )
        .await;
        println!("LIST {}", serde_json::to_string_pretty(&list).unwrap());

        let image_probe = gql(
            &client,
            &token,
            json!({ "query": "query { rewardCampaignsAvailableToUser { id image { zzNotARealFieldZz image1xURL image2xURL image3xURL url imageURL } rewards { id zzNotARealFieldZz thumbnailImage imageURL thumbnailURL bannerImage } } }" }),
        )
        .await;
        println!("IMAGE_PROBE {}", serde_json::to_string_pretty(&image_probe).unwrap());

        let Some(first) = list["data"]["rewardCampaignsAvailableToUser"][0]["id"].as_str() else {
            println!("no reward campaigns listed");
            return;
        };
        let detail = gql(
            &client,
            &token,
            json!({
                "query": "query($id: ID!) { dropsCampaign(id: $id) { id name brandName status startAt endAt rewardGroups { id name progressCriteria { requirementType requirements { minutesWatched subs } repeatableConfig { repeatableTimes resetIntervalSeconds shouldCompleteAllRepeatsToEarn } } self { status currentMinutesWatched currentSubs grantCount nextEligibleAt currentWindow { startedAt expiresAt } hasPreconditionsMet earnedReward { id name thumbnailURL } } rewards { id name pool { id rewards { id name } } } } } currentUser { inventory { viewerRewardDropCampaignsInProgress { id name rewardGroups { id self { status currentMinutesWatched currentSubs grantCount currentWindow { startedAt expiresAt } earnedReward { id name thumbnailURL } } } } } } }",
                "variables": { "id": first }
            }),
        )
        .await;
        println!("DETAIL {}", serde_json::to_string_pretty(&detail).unwrap());

        // Twitch now reports only the first invalid field, so each candidate
        // goes in its own request.
        let candidates = [
            ("campaign image1xURL", "query { rewardCampaignsAvailableToUser { id image { image1xURL } } }"),
            ("campaign image2xURL", "query { rewardCampaignsAvailableToUser { id image { image2xURL } } }"),
            ("campaign image url", "query { rewardCampaignsAvailableToUser { id image { url } } }"),
            ("campaign reward thumbnailURL", "query { rewardCampaignsAvailableToUser { id rewards { id thumbnailURL } } }"),
            ("campaign reward thumbnailImage", "query { rewardCampaignsAvailableToUser { id rewards { id thumbnailImage { image1xURL } } } }"),
        ];
        for (label, q) in candidates {
            let r = gql(&client, &token, json!({ "query": q })).await;
            let verdict = r["errors"][0]["message"].as_str().unwrap_or("OK");
            println!("FIELD {label}: {verdict}");
            if verdict == "OK" {
                println!("  sample {}", r["data"]["rewardCampaignsAvailableToUser"][0]);
            }
        }
        let group_candidates = [
            ("group reward thumbnailURL", "query($id: ID!) { dropsCampaign(id: $id) { rewardGroups { rewards { id thumbnailURL } } } }"),
            ("pool reward thumbnailURL", "query($id: ID!) { dropsCampaign(id: $id) { rewardGroups { rewards { pool { rewards { id name thumbnailURL } } } } } }"),
            ("campaign imageURL", "query($id: ID!) { dropsCampaign(id: $id) { id imageURL } }"),
        ];
        for (label, q) in group_candidates {
            let r = gql(&client, &token, json!({ "query": q, "variables": { "id": first } })).await;
            let verdict = r["errors"][0]["message"].as_str().unwrap_or("OK");
            println!("FIELD {label}: {verdict}");
            if verdict == "OK" {
                println!("  sample {}", r["data"]["dropsCampaign"]);
            }
        }
        let reward_probe = gql(
            &client,
            &token,
            json!({
                "query": "query($id: ID!) { dropsCampaign(id: $id) { zzNotARealFieldZz imageURL thumbnailURL image { url } rewardGroups { id rewards { zzNotARealFieldZz thumbnailURL imageURL image { url } pool { rewards { zzNotARealFieldZz thumbnailURL imageURL image { url } } } } } } }",
                "variables": { "id": first }
            }),
        )
        .await;
        println!("REWARD_PROBE {}", serde_json::to_string_pretty(&reward_probe).unwrap());
    }
}
