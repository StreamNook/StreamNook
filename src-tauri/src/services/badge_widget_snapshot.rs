use crate::models::drops::{CompletedDrop, InventoryResponse};
use crate::services::badge_earn::EarnStep;
use crate::services::badge_standing::{self, CollectionState, ResolvedBadge, ResolvedCatalogue};
use crate::services::badge_window::{self, WindowSource, WindowStatus};
use crate::services::drops_overview::badge_key;
use crate::services::emote_standing::{self, EmoteCampaign};
use crate::services::evolution::{self, EvolutionBoard};
use crate::services::i18n;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use sn_i18n::FluentValue;
use std::collections::{HashMap, HashSet};

pub const WIDGET_SNAPSHOT_SCHEMA_VERSION: u32 = 1;
pub const MAX_WIDGET_LIVE: usize = 16;
pub const MAX_WIDGET_UPCOMING: usize = 8;
pub const MAX_WIDGET_PROGRESS: usize = 4;
pub const MAX_WIDGET_SHOWCASE_RECENT: usize = 20;
pub const MAX_WIDGET_SHOWCASE_PINNED: usize = 20;
pub const MAX_WIDGET_ART_ENTRIES: usize = 24;
pub const MAX_WIDGET_FAVORITES: usize = 20;

const FAVORITES_FILE: &str = "widget_favorites.json";

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
pub struct WidgetSnapshot {
    pub schema_version: u32,
    pub generated_ms: i64,
    pub signed_in: bool,
    pub collection_state: String,
    pub stale: bool,
    pub owned_total: u32,
    pub live: Vec<WidgetBadgeItem>,
    pub upcoming: Vec<WidgetBadgeItem>,
    pub progress: Vec<WidgetProgressItem>,
    pub showcase: Vec<WidgetShowcaseItem>,
    pub emotes_live: Vec<WidgetBadgeItem>,
    pub art_manifest: Vec<WidgetArtEntry>,
    pub next_change_ms: Option<i64>,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
pub struct WidgetArtEntry {
    pub art_id: String,
    pub url: String,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
pub struct WidgetBadgeItem {
    pub key: String,
    pub set_id: String,
    pub version: String,
    pub title: String,
    pub art_id: String,
    pub art_url: String,
    pub status: String,
    pub owned: bool,
    pub viewer_eligible: bool,
    pub authoritative_end: bool,
    pub start_ms: Option<i64>,
    pub end_ms: Option<i64>,
    pub earn_short: String,
    pub earn_kind: String,
    pub category: Option<String>,
    pub channels_note: Option<String>,
    pub progress: Option<WidgetInlineProgress>,
    pub deep_link: String,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
pub struct WidgetInlineProgress {
    pub done: u32,
    pub total: u32,
    pub unit_label: String,
    pub ready_to_claim: bool,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
pub struct WidgetProgressItem {
    pub id: String,
    pub kind: String,
    pub title: String,
    pub art_id: String,
    pub art_url: String,
    pub done: u32,
    pub total: u32,
    pub unit_label: String,
    pub subtitle: String,
    pub end_ms: Option<i64>,
    pub ready_to_claim: bool,
    pub deep_link: String,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
pub struct WidgetShowcaseItem {
    pub key: String,
    pub title: String,
    pub art_id: String,
    pub art_url: String,
    pub pinned: bool,
    pub added_ms: Option<i64>,
    pub deep_link: String,
}

#[derive(Clone, Debug, Default, Serialize, Deserialize)]
struct FavoritesStore {
    #[serde(default)]
    by_user: HashMap<String, Vec<String>>,
}

static FAVORITES_LOCK: once_cell::sync::Lazy<std::sync::Mutex<()>> =
    once_cell::sync::Lazy::new(|| std::sync::Mutex::new(()));

pub fn art_id_for_url(url: &str) -> String {
    if url.is_empty() {
        return String::new();
    }
    let digest = Sha256::digest(url.as_bytes());
    let mut out = String::with_capacity(16);
    for b in &digest[..8] {
        use std::fmt::Write;
        let _ = write!(&mut out, "{:02x}", b);
    }
    out
}

pub fn badge_deep_link(set_id: &str, version: &str) -> String {
    format!("streamnook:///badge/{}/{}", set_id, version)
}

fn favorites_path() -> Option<std::path::PathBuf> {
    crate::services::twitch_service::get_app_data_dir()
        .ok()
        .map(|d| d.join(FAVORITES_FILE))
}

fn read_favorites_store() -> FavoritesStore {
    let Some(path) = favorites_path() else {
        return FavoritesStore::default();
    };
    std::fs::read(path)
        .ok()
        .and_then(|raw| serde_json::from_slice(&raw).ok())
        .unwrap_or_default()
}

fn write_favorites_store(store: &FavoritesStore) -> Result<(), String> {
    let path = favorites_path().ok_or_else(|| "app_data_unavailable".to_string())?;
    let bytes = serde_json::to_vec(store).map_err(|e| e.to_string())?;
    crate::services::token_vault::write_file_atomic(&path, &bytes).map_err(|e| e.to_string())
}

pub fn get_favorites(user_id: &str, owned: Option<&HashSet<String>>) -> Vec<String> {
    if user_id.is_empty() {
        return Vec::new();
    }
    let _guard = FAVORITES_LOCK.lock().unwrap_or_else(|e| e.into_inner());
    let mut store = read_favorites_store();
    let list = store.by_user.get(user_id).cloned().unwrap_or_default();
    if let Some(owned_set) = owned {
        let filtered: Vec<String> = list
            .iter()
            .filter(|k| owned_set.contains(*k))
            .cloned()
            .collect();
        if filtered.len() != list.len() {
            store.by_user.insert(user_id.to_string(), filtered.clone());
            let _ = write_favorites_store(&store);
        }
        return filtered;
    }
    list
}

pub fn set_favorite(
    user_id: &str,
    key: &str,
    pinned: bool,
    owned: &HashSet<String>,
    complete: bool,
) -> Result<Vec<String>, String> {
    if user_id.is_empty() {
        return Err("not_signed_in".to_string());
    }
    if pinned && (!complete || !owned.contains(key)) {
        return Err("badge_not_owned".to_string());
    }
    let _guard = FAVORITES_LOCK.lock().unwrap_or_else(|e| e.into_inner());
    let mut store = read_favorites_store();
    let entry = store.by_user.entry(user_id.to_string()).or_default();
    if complete {
        entry.retain(|k| owned.contains(k));
    }
    if pinned {
        if !entry.iter().any(|k| k == key) {
            if entry.len() >= MAX_WIDGET_FAVORITES {
                return Err("pin_limit_reached".to_string());
            }
            entry.push(key.to_string());
        }
    } else {
        entry.retain(|k| k != key);
    }
    let result = entry.clone();
    write_favorites_store(&store)?;
    Ok(result)
}

fn collection_state_str(state: CollectionState) -> String {
    match state {
        CollectionState::Complete => "complete".to_string(),
        CollectionState::Partial => "partial".to_string(),
        CollectionState::Unavailable => "unavailable".to_string(),
    }
}

fn is_authoritative_window(w: &badge_window::ResolvedWindow) -> bool {
    match w.source {
        WindowSource::Campaign | WindowSource::CopyIso => true,
        WindowSource::Prose => !w.year_inferred,
        WindowSource::Ongoing => false,
    }
}

fn earn_summary(steps: &[EarnStep]) -> (String, String) {
    let unit_min = i18n::t("rs-widget-unit-min");
    let _ = unit_min;
    for step in steps {
        match step {
            EarnStep::Watch { minutes: Some(m), .. } if *m > 0 => {
                return (
                    i18n::t_args("rs-widget-earn-watch", &[("minutes", FluentValue::from(*m as i64))]),
                    "watch".to_string(),
                );
            }
            EarnStep::Watch { .. } => {
                return (i18n::t("rs-widget-earn-other"), "watch".to_string());
            }
            EarnStep::Subscribe { .. } => {
                return (i18n::t("rs-widget-earn-sub"), "subscribe".to_string());
            }
            EarnStep::Cheer => {
                return (i18n::t("rs-widget-earn-cheer"), "cheer".to_string());
            }
            EarnStep::Purchase { .. } | EarnStep::Attend => {
                return (i18n::t("rs-widget-earn-event"), "event".to_string());
            }
            _ => {}
        }
    }
    (i18n::t("rs-widget-earn-other"), "other".to_string())
}

fn channels_note_for(channels: Option<&Vec<String>>) -> Option<String> {
    let list = channels.filter(|c| !c.is_empty())?;
    if list.len() == 1 {
        Some(list[0].clone())
    } else {
        Some(i18n::t("rs-widget-channels-selected"))
    }
}

fn drop_inline_progress(
    badge: &ResolvedBadge,
    inventory: Option<&InventoryResponse>,
) -> Option<WidgetInlineProgress> {
    let inv = inventory?;
    let title_key = badge_key(&badge.badge.title);
    let set_key = badge_key(&badge.badge.set_id);
    if title_key.is_empty() {
        return None;
    }
    for item in &inv.items {
        for drop in &item.campaign.time_based_drops {
            let matches_benefit = drop.benefit_edges.iter().any(|b| {
                let bk = badge_key(&b.name);
                !bk.is_empty() && (bk == title_key || (!set_key.is_empty() && bk == set_key))
            });
            if !matches_benefit {
                continue;
            }
            let Some(ref p) = drop.progress else {
                continue;
            };
            if p.is_claimed {
                continue;
            }
            let total = p.required_minutes_watched.max(0) as u32;
            let done = p.current_minutes_watched.max(0) as u32;
            let ready = p
                .twitch_progress
                .as_ref()
                .is_some_and(|tp| tp.ready_to_claim)
                || (total > 0 && done >= total);
            if total == 0 && !ready {
                continue;
            }
            return Some(WidgetInlineProgress {
                done: done.min(total.max(done)),
                total: total.max(1),
                unit_label: i18n::t("rs-widget-unit-min"),
                ready_to_claim: ready,
            });
        }
    }
    None
}

fn build_progress_items(
    resolved: &ResolvedCatalogue,
    inventory: Option<&InventoryResponse>,
    evolution: Option<&EvolutionBoard>,
    emotes: &[EmoteCampaign],
    include_emotes: bool,
    now_ms: i64,
) -> Vec<WidgetProgressItem> {
    let mut items: Vec<(bool, f32, i64, WidgetProgressItem)> = Vec::new();
    let unit_min = i18n::t("rs-widget-unit-min");
    let unit_days = i18n::t("rs-widget-unit-days");
    let claim_ready_label = i18n::t("rs-widget-claim-ready");

    let mut badge_by_title: HashMap<String, &ResolvedBadge> = HashMap::new();
    for b in &resolved.badges {
        let k = badge_key(&b.badge.title);
        if !k.is_empty() {
            badge_by_title.entry(k).or_insert(b);
        }
    }

    if let Some(board) = evolution {
        for track in &board.tracks {
            if track.ends_ms <= now_ms {
                continue;
            }
            for lane in &track.lanes {
                if !lane.equipped {
                    continue;
                }
                let Some(idx) = lane.current else {
                    continue;
                };
                let Some(stage) = lane.stages.get(idx) else {
                    continue;
                };
                let total = stage.total_days.max(1);
                let done = stage.days_done.min(total);
                let ready = stage.ready_to_claim;
                let subtitle = if ready {
                    claim_ready_label.clone()
                } else {
                    i18n::t_args(
                        "rs-widget-evolution-day",
                        &[
                            ("done", FluentValue::from(done as i64)),
                            ("total", FluentValue::from(total as i64)),
                        ],
                    )
                };
                let deep_link = badge_by_title
                    .get(&badge_key(&stage.title))
                    .map(|b| badge_deep_link(&b.badge.set_id, &b.badge.version))
                    .unwrap_or_else(|| "streamnook:///rewards/badges".to_string());
                let art_url = stage.image_url.clone();
                let pct = if ready {
                    1.0
                } else {
                    done as f32 / total as f32
                };
                items.push((
                    ready,
                    pct,
                    track.ends_ms,
                    WidgetProgressItem {
                        id: format!("evo:{}", stage.group_id),
                        kind: "evolution".to_string(),
                        title: stage.title.clone(),
                        art_id: art_id_for_url(&art_url),
                        art_url,
                        done,
                        total,
                        unit_label: unit_days.clone(),
                        subtitle,
                        end_ms: Some(track.ends_ms),
                        ready_to_claim: ready,
                        deep_link,
                    },
                ));
            }
        }
    }

    if let Some(inv) = inventory {
        for inv_item in &inv.items {
            let end_ms = inv_item.campaign.end_at.timestamp_millis();
            if end_ms <= now_ms {
                continue;
            }
            for drop in &inv_item.campaign.time_based_drops {
                let Some(ref p) = drop.progress else {
                    continue;
                };
                if p.is_claimed {
                    continue;
                }
                let is_badge_drop = drop.benefit_edges.iter().any(|b| {
                    b.distribution_type
                        .as_deref()
                        .is_some_and(|t| t.eq_ignore_ascii_case("BADGE"))
                });
                let is_emote_drop = drop.benefit_edges.iter().any(|b| {
                    b.distribution_type
                        .as_deref()
                        .is_some_and(|t| t.eq_ignore_ascii_case("EMOTE"))
                });
                if !is_badge_drop && !(include_emotes && is_emote_drop) {
                    continue;
                }
                let total = p.required_minutes_watched.max(0) as u32;
                let done = p.current_minutes_watched.max(0) as u32;
                let ready = p
                    .twitch_progress
                    .as_ref()
                    .is_some_and(|tp| tp.ready_to_claim)
                    || (total > 0 && done >= total);
                if done == 0 && !ready {
                    continue;
                }
                let benefit = drop.benefit_edges.first();
                let title = benefit
                    .map(|b| b.name.clone())
                    .filter(|s| !s.is_empty())
                    .unwrap_or_else(|| drop.name.clone());
                let art_url = benefit
                    .map(|b| b.image_url.clone())
                    .filter(|s| !s.is_empty())
                    .unwrap_or_else(|| inv_item.campaign.image_url.clone());
                let deep_link = if is_badge_drop {
                    badge_by_title
                        .get(&badge_key(&title))
                        .map(|b| badge_deep_link(&b.badge.set_id, &b.badge.version))
                        .unwrap_or_else(|| "streamnook:///rewards/drops".to_string())
                } else {
                    "streamnook:///rewards/emotes".to_string()
                };
                let subtitle = if ready {
                    claim_ready_label.clone()
                } else {
                    i18n::t_args(
                        "rs-widget-progress-watch",
                        &[
                            ("done", FluentValue::from(done as i64)),
                            ("total", FluentValue::from(total.max(1) as i64)),
                        ],
                    )
                };
                let pct = if ready {
                    1.0
                } else {
                    done as f32 / total.max(1) as f32
                };
                items.push((
                    ready,
                    pct,
                    end_ms,
                    WidgetProgressItem {
                        id: format!("drop:{}", drop.id),
                        kind: if is_badge_drop {
                            "drop".to_string()
                        } else {
                            "emote_drop".to_string()
                        },
                        title,
                        art_id: art_id_for_url(&art_url),
                        art_url,
                        done: done.min(total.max(done)),
                        total: total.max(1),
                        unit_label: unit_min.clone(),
                        subtitle,
                        end_ms: Some(end_ms),
                        ready_to_claim: ready,
                        deep_link,
                    },
                ));
            }
        }
    }

    let _ = emotes;
    items.sort_by(|a, b| {
        b.0.cmp(&a.0)
            .then_with(|| a.2.cmp(&b.2))
            .then_with(|| b.1.partial_cmp(&a.1).unwrap_or(std::cmp::Ordering::Equal))
            .then_with(|| a.3.title.cmp(&b.3.title))
    });
    let mut seen = HashSet::new();
    items
        .into_iter()
        .filter(|(_, _, _, item)| seen.insert(item.id.clone()))
        .take(MAX_WIDGET_PROGRESS)
        .map(|(_, _, _, item)| item)
        .collect()
}

fn match_completed_drops(
    owned_badges: &[&ResolvedBadge],
    inventory: Option<&InventoryResponse>,
) -> HashMap<String, i64> {
    let Some(inv) = inventory else {
        return HashMap::new();
    };
    let mut benefit_to_awarded: HashMap<String, i64> = HashMap::new();
    for c in &inv.completed_drops {
        let ms = c.last_awarded_at.timestamp_millis();
        let entry = benefit_to_awarded.entry(c.id.clone()).or_insert(ms);
        if ms > *entry {
            *entry = ms;
        }
    }

    let mut drop_id_to_title_keys: HashMap<String, Vec<String>> = HashMap::new();
    for item in &inv.items {
        for drop in &item.campaign.time_based_drops {
            for b in &drop.benefit_edges {
                let k = badge_key(&b.name);
                if !k.is_empty() {
                    drop_id_to_title_keys
                        .entry(b.id.clone())
                        .or_default()
                        .push(k);
                }
            }
        }
    }

    let mut matched: HashMap<String, i64> = HashMap::new();
    let mut by_title: HashMap<String, Vec<&ResolvedBadge>> = HashMap::new();
    for b in owned_badges {
        let tk = badge_key(&b.badge.title);
        if !tk.is_empty() {
            by_title.entry(tk).or_default().push(*b);
        }
    }
    for group in by_title.values_mut() {
        group.sort_by_key(|b| {
            let tk = badge_key(&b.badge.title);
            let named = !tk.is_empty() && badge_key(&b.badge.set_id).contains(&tk);
            (
                !named,
                b.added.as_ref().map(|a| a.order).unwrap_or(u32::MAX),
            )
        });
    }

    let mut record = |badge: &ResolvedBadge, ms: i64| {
        let e = matched.entry(badge.key.clone()).or_insert(ms);
        if ms > *e {
            *e = ms;
        }
    };

    for cd in &inv.completed_drops {
        let ms = cd.last_awarded_at.timestamp_millis();
        if let Some(title_keys) = drop_id_to_title_keys.get(&cd.id) {
            for tk in title_keys {
                if let Some(group) = by_title.get(tk) {
                    if let Some(best) = group.first() {
                        record(best, ms);
                    }
                }
            }
        }
        let cdk = crate::services::drops_overview::badge_reward_key(&cd.name);
        if cdk.is_empty() {
            continue;
        }
        if let Some(group) = by_title.get(&cdk) {
            if let Some(best) = group.first() {
                record(best, ms);
            }
            continue;
        }
        let suffix_hits: Vec<&ResolvedBadge> = owned_badges
            .iter()
            .copied()
            .filter(|b| {
                let tk = badge_key(&b.badge.title);
                !tk.is_empty() && (cdk.ends_with(&tk) || tk.ends_with(&cdk))
            })
            .collect();
        if suffix_hits.len() == 1 {
            record(suffix_hits[0], ms);
        }
    }

    let _ = benefit_to_awarded;
    matched
}

fn build_showcase(
    resolved: &ResolvedCatalogue,
    inventory: Option<&InventoryResponse>,
    pinned_keys: &[String],
) -> Vec<WidgetShowcaseItem> {
    if resolved.collection_state != CollectionState::Complete {
        return Vec::new();
    }
    let owned_badges: Vec<&ResolvedBadge> = resolved.badges.iter().filter(|b| b.owned).collect();
    if owned_badges.is_empty() {
        return Vec::new();
    }
    let awarded = match_completed_drops(&owned_badges, inventory);
    let pinned_set: HashSet<&str> = pinned_keys.iter().map(String::as_str).collect();
    let by_key: HashMap<&str, &ResolvedBadge> = owned_badges
        .iter()
        .copied()
        .map(|b| (b.key.as_str(), b))
        .collect();

    let mut out = Vec::new();
    let mut included = HashSet::new();

    for key in pinned_keys.iter().take(MAX_WIDGET_SHOWCASE_PINNED) {
        if let Some(b) = by_key.get(key.as_str()) {
            let art_url = b.badge.image_url.clone();
            out.push(WidgetShowcaseItem {
                key: b.key.clone(),
                title: b.badge.title.clone(),
                art_id: art_id_for_url(&art_url),
                art_url,
                pinned: true,
                added_ms: awarded
                    .get(&b.key)
                    .copied()
                    .or_else(|| b.added.as_ref().and_then(|a| a.ms)),
                deep_link: badge_deep_link(&b.badge.set_id, &b.badge.version),
            });
            included.insert(b.key.clone());
        }
    }

    let mut recent: Vec<(&ResolvedBadge, Option<i64>, u32)> = owned_badges
        .iter()
        .copied()
        .filter(|b| !included.contains(&b.key))
        .map(|b| {
            let award_ms = awarded.get(&b.key).copied();
            let order = b.added.as_ref().map(|a| a.order).unwrap_or(u32::MAX);
            (b, award_ms, order)
        })
        .collect();
    recent.sort_by(|a, b| match (a.1, b.1) {
        (Some(x), Some(y)) => y.cmp(&x).then_with(|| a.2.cmp(&b.2)),
        (Some(_), None) => std::cmp::Ordering::Less,
        (None, Some(_)) => std::cmp::Ordering::Greater,
        (None, None) => a.2.cmp(&b.2).then_with(|| a.0.badge.title.cmp(&b.0.badge.title)),
    });

    for (b, award_ms, _) in recent.into_iter().take(MAX_WIDGET_SHOWCASE_RECENT) {
        let art_url = b.badge.image_url.clone();
        out.push(WidgetShowcaseItem {
            key: b.key.clone(),
            title: b.badge.title.clone(),
            art_id: art_id_for_url(&art_url),
            art_url,
            pinned: pinned_set.contains(b.key.as_str()),
            added_ms: award_ms.or_else(|| b.added.as_ref().and_then(|a| a.ms)),
            deep_link: badge_deep_link(&b.badge.set_id, &b.badge.version),
        });
    }

    out
}

fn build_emotes_live(
    emotes: &[EmoteCampaign],
    inventory: Option<&InventoryResponse>,
    now_ms: i64,
) -> Vec<WidgetBadgeItem> {
    let claimed = emote_standing::claimed_benefits(inventory);
    let mut out = Vec::new();
    for c in emotes {
        if c.end_ms <= now_ms {
            continue;
        }
        let Some(drop) = c.drops.iter().find(|d| !claimed.contains_key(&d.benefit_id)) else {
            continue;
        };
        let art_url = drop.image_url.clone();
        let earn_short = if drop.required_minutes > 0 {
            i18n::t_args(
                "rs-widget-earn-watch",
                &[("minutes", FluentValue::from(drop.required_minutes as i64))],
            )
        } else if drop.required_subs > 0 {
            i18n::t("rs-widget-earn-sub")
        } else {
            i18n::t("rs-widget-earn-other")
        };
        let earn_kind = if drop.required_minutes > 0 {
            "watch"
        } else if drop.required_subs > 0 {
            "subscribe"
        } else {
            "other"
        };
        out.push(WidgetBadgeItem {
            key: format!("emote:{}:{}", c.id, drop.drop_id),
            set_id: c.id.clone(),
            version: drop.drop_id.clone(),
            title: drop.name.clone(),
            art_id: art_id_for_url(&art_url),
            art_url,
            status: "available".to_string(),
            owned: false,
            viewer_eligible: true,
            authoritative_end: true,
            start_ms: Some(c.start_ms),
            end_ms: Some(c.end_ms),
            earn_short,
            earn_kind: earn_kind.to_string(),
            category: c.has_category.then(|| c.game.clone()),
            channels_note: channels_note_for(c.channels.as_ref()),
            progress: None,
            deep_link: "streamnook:///rewards/emotes".to_string(),
        });
    }
    out.sort_by(|a, b| a.end_ms.cmp(&b.end_ms).then_with(|| a.title.cmp(&b.title)));
    out.truncate(8);
    out
}

pub(crate) fn build_snapshot_from(
    resolved: &ResolvedCatalogue,
    inventory: Option<&InventoryResponse>,
    evolution: Option<&EvolutionBoard>,
    pinned_keys: &[String],
    emotes: &[EmoteCampaign],
    include_emotes: bool,
) -> WidgetSnapshot {
    let now_ms = resolved.now_ms;
    let mut live: Vec<WidgetBadgeItem> = Vec::new();
    let mut upcoming: Vec<WidgetBadgeItem> = Vec::new();

    for item in &resolved.badges {
        let Some(ref window) = item.window else {
            continue;
        };
        let status = badge_window::status_at(&window.runs, now_ms);
        match status {
            WindowStatus::Available => {
                let run = badge_window::run_containing(&window.runs, now_ms);
                let (earn_short, earn_kind) = earn_summary(&item.earn.steps);
                let art_url = item.badge.image_url.clone();
                let progress = drop_inline_progress(item, inventory);
                live.push(WidgetBadgeItem {
                    key: item.key.clone(),
                    set_id: item.badge.set_id.clone(),
                    version: item.badge.version.clone(),
                    title: item.badge.title.clone(),
                    art_id: art_id_for_url(&art_url),
                    art_url,
                    status: "available".to_string(),
                    owned: item.owned,
                    viewer_eligible: item.viewer_eligible,
                    authoritative_end: is_authoritative_window(window),
                    start_ms: run.and_then(|r| r.start_ms),
                    end_ms: run.and_then(|r| r.end_ms),
                    earn_short,
                    earn_kind,
                    category: item.category.clone(),
                    channels_note: channels_note_for(item.earn.channels.as_ref()),
                    progress,
                    deep_link: badge_deep_link(&item.badge.set_id, &item.badge.version),
                });
            }
            WindowStatus::ComingSoon => {
                let run = badge_window::earliest_upcoming_run(&window.runs, now_ms);
                let (earn_short, earn_kind) = earn_summary(&item.earn.steps);
                let art_url = item.badge.image_url.clone();
                upcoming.push(WidgetBadgeItem {
                    key: item.key.clone(),
                    set_id: item.badge.set_id.clone(),
                    version: item.badge.version.clone(),
                    title: item.badge.title.clone(),
                    art_id: art_id_for_url(&art_url),
                    art_url,
                    status: "coming-soon".to_string(),
                    owned: item.owned,
                    viewer_eligible: item.viewer_eligible,
                    authoritative_end: is_authoritative_window(window),
                    start_ms: run.and_then(|r| r.start_ms),
                    end_ms: run.and_then(|r| r.end_ms),
                    earn_short,
                    earn_kind,
                    category: item.category.clone(),
                    channels_note: channels_note_for(item.earn.channels.as_ref()),
                    progress: None,
                    deep_link: badge_deep_link(&item.badge.set_id, &item.badge.version),
                });
            }
            WindowStatus::Expired => {}
        }
    }

    live.sort_by(|a, b| {
        a.owned
            .cmp(&b.owned)
            .then_with(|| match (a.end_ms, b.end_ms) {
                (Some(x), Some(y)) => x.cmp(&y),
                (Some(_), None) => std::cmp::Ordering::Less,
                (None, Some(_)) => std::cmp::Ordering::Greater,
                (None, None) => std::cmp::Ordering::Equal,
            })
            .then_with(|| a.title.cmp(&b.title))
    });
    live.truncate(MAX_WIDGET_LIVE);

    upcoming.sort_by(|a, b| {
        match (a.start_ms, b.start_ms) {
            (Some(x), Some(y)) => x.cmp(&y),
            (Some(_), None) => std::cmp::Ordering::Less,
            (None, Some(_)) => std::cmp::Ordering::Greater,
            (None, None) => std::cmp::Ordering::Equal,
        }
        .then_with(|| a.title.cmp(&b.title))
    });
    upcoming.truncate(MAX_WIDGET_UPCOMING);

    let progress = build_progress_items(
        resolved,
        inventory,
        evolution,
        emotes,
        include_emotes,
        now_ms,
    );
    let showcase = build_showcase(resolved, inventory, pinned_keys);
    let emotes_live = if include_emotes {
        build_emotes_live(emotes, inventory, now_ms)
    } else {
        Vec::new()
    };

    let mut art_manifest: Vec<WidgetArtEntry> = Vec::new();
    let mut seen_art: HashSet<String> = HashSet::new();
    let mut push_art = |art_id: &str, url: &str| {
        if art_manifest.len() >= MAX_WIDGET_ART_ENTRIES || art_id.is_empty() || url.is_empty() {
            return;
        }
        if seen_art.insert(art_id.to_string()) {
            art_manifest.push(WidgetArtEntry {
                art_id: art_id.to_string(),
                url: url.to_string(),
            });
        }
    };

    for p in &progress {
        push_art(&p.art_id, &p.art_url);
    }
    for b in live.iter().filter(|b| !b.owned) {
        push_art(&b.art_id, &b.art_url);
    }
    for b in &upcoming {
        push_art(&b.art_id, &b.art_url);
    }
    for s in showcase.iter().filter(|s| s.pinned) {
        push_art(&s.art_id, &s.art_url);
    }
    for s in showcase.iter().filter(|s| !s.pinned) {
        push_art(&s.art_id, &s.art_url);
    }
    for b in live.iter().filter(|b| b.owned) {
        push_art(&b.art_id, &b.art_url);
    }
    for e in &emotes_live {
        push_art(&e.art_id, &e.art_url);
    }

    let mut next_change_ms = resolved.next_change_ms;
    for e in &emotes_live {
        if let Some(end) = e.end_ms.filter(|t| *t > now_ms) {
            next_change_ms = Some(next_change_ms.map_or(end + 1, |c| c.min(end + 1)));
        }
    }

    WidgetSnapshot {
        schema_version: WIDGET_SNAPSHOT_SCHEMA_VERSION,
        generated_ms: now_ms,
        signed_in: resolved.signed_in,
        collection_state: collection_state_str(resolved.collection_state),
        stale: resolved.stale,
        owned_total: resolved.owned.len() as u32,
        live,
        upcoming,
        progress,
        showcase,
        emotes_live,
        art_manifest,
        next_change_ms,
    }
}

pub async fn build_widget_snapshot(
    app: &crate::rt::AppHandle,
    include_emotes: bool,
) -> WidgetSnapshot {
    use tauri::Manager;
    let now_ms = chrono::Utc::now().timestamp_millis();
    let resolved = badge_standing::resolved_catalogue(Some(app), now_ms).await;
    let drops_is_main = resolved
        .user_id
        .as_deref()
        .is_some_and(|uid| crate::services::drops_service::drops_user_id().as_deref() == Some(uid));
    let inventory = if drops_is_main {
        resolved
            .user_id
            .as_deref()
            .and_then(crate::services::drops_service::cached_inventory_for_user)
    } else {
        None
    };
    let evolution_closed = app
        .try_state::<crate::models::settings::AppState>()
        .and_then(|s| s.settings.lock().ok().map(|g| g.evolution_closed.clone()))
        .unwrap_or_default();
    let evo = if drops_is_main {
        Some(evolution::cached_board(&resolved, &evolution_closed, now_ms))
    } else {
        None
    };
    let pinned_keys = resolved
        .user_id
        .as_deref()
        .map(|uid| {
            let owned_ref = (resolved.collection_state == CollectionState::Complete)
                .then_some(&resolved.owned);
            get_favorites(uid, owned_ref)
        })
        .unwrap_or_default();
    let emotes = if include_emotes {
        let live_subset = emote_standing::current_subset();
        if live_subset.is_empty() {
            emote_standing::read_campaign_copy()
                .map(|c| c.campaigns)
                .unwrap_or_default()
        } else {
            live_subset
        }
    } else {
        Vec::new()
    };

    build_snapshot_from(
        &resolved,
        inventory.as_ref(),
        evo.as_ref(),
        &pinned_keys,
        &emotes,
        include_emotes,
    )
}

#[cfg(any(target_os = "android", test))]
pub async fn build_widget_snapshot_headless(include_emotes: bool) -> WidgetSnapshot {
    #[cfg(mobile)]
    let settings = crate::services::live_poll::poll::read_settings();
    #[cfg(not(mobile))]
    let settings = crate::services::twitch_service::get_app_data_dir()
        .ok()
        .and_then(|d| std::fs::read_to_string(d.join("settings.json")).ok())
        .and_then(|s| serde_json::from_str::<serde_json::Value>(&s).ok())
        .unwrap_or(serde_json::Value::Null);
    let app_language = settings
        .get("app_language")
        .and_then(|v| v.as_str())
        .map(String::from);
    crate::services::i18n::refresh_language(app_language);

    let now_ms = chrono::Utc::now().timestamp_millis();
    let resolved = badge_standing::resolved_catalogue(None, now_ms).await;

    let badge_copy = crate::services::badge_reminders::read_campaigns_copy_record();
    let emote_copy = emote_standing::read_campaign_copy();
    let effective_drops_uid = crate::services::drops_service::drops_user_id()
        .or_else(|| badge_copy.and_then(|c| c.drops_user_id))
        .or_else(|| emote_copy.as_ref().and_then(|c| c.drops_user_id.clone()));

    let drops_is_main = resolved
        .user_id
        .as_deref()
        .is_some_and(|uid| effective_drops_uid.as_deref() == Some(uid));

    let inventory = if drops_is_main {
        match resolved
            .user_id
            .as_deref()
            .and_then(crate::services::drops_service::cached_inventory_for_user)
        {
            Some(inv) => Some(inv),
            None => emote_standing::cached_inventory().await,
        }
    } else {
        None
    };

    let evolution_closed: Vec<String> = settings
        .get("evolution_closed")
        .and_then(|v| v.as_array())
        .map(|arr| {
            arr.iter()
                .filter_map(|x| x.as_str().map(String::from))
                .collect()
        })
        .unwrap_or_default();

    let evo = if drops_is_main {
        Some(evolution::cached_board(&resolved, &evolution_closed, now_ms))
    } else {
        None
    };

    let pinned_keys = resolved
        .user_id
        .as_deref()
        .map(|uid| {
            let owned_ref = (resolved.collection_state == CollectionState::Complete)
                .then_some(&resolved.owned);
            get_favorites(uid, owned_ref)
        })
        .unwrap_or_default();

    let emotes = if include_emotes {
        let live_subset = emote_standing::current_subset();
        if live_subset.is_empty() {
            emote_copy.map(|c| c.campaigns).unwrap_or_default()
        } else {
            live_subset
        }
    } else {
        Vec::new()
    };

    build_snapshot_from(
        &resolved,
        inventory.as_ref(),
        evo.as_ref(),
        &pinned_keys,
        &emotes,
        include_emotes,
    )
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::services::badge_earn::EarnPath;
    use crate::services::badge_standing::{AddedDate, CatalogueBadge};
    use crate::services::badge_window::{ResolvedWindow, WindowRun};

    fn sample_badge(i: usize, owned: bool, end_ms: i64) -> ResolvedBadge {
        let set_id = format!("set_{i}");
        let version = "1".to_string();
        ResolvedBadge {
            key: format!("{set_id}/{version}"),
            badge: CatalogueBadge {
                set_id,
                version,
                title: format!("Badge Title {i}"),
                image_url: format!("https://static-cdn.jtvnw.net/badges/v1/id-{i}/3"),
            },
            window: Some(ResolvedWindow {
                runs: vec![WindowRun {
                    start_ms: Some(end_ms - 48 * 3_600_000),
                    end_ms: Some(end_ms),
                }],
                source: WindowSource::Campaign,
                year_inferred: false,
            }),
            earn: EarnPath {
                steps: vec![EarnStep::Watch {
                    minutes: Some(30),
                    days: None,
                }],
                random_of: None,
                inferred: false,
                detail: None,
                channels: None,
            },
            category: Some("Just Chatting".to_string()),
            evolves_from: None,
            viewer_eligible: true,
            owned,
            added: Some(AddedDate {
                ms: Some(end_ms - 72 * 3_600_000),
                precision: Some("day".to_string()),
                label: Some("10 December 2026".to_string()),
                order: i as u32,
            }),
        }
    }

    #[test]
    fn snapshot_stays_under_25kb_and_24_art_entries_for_400_badges() {
        let now = 1_800_000_000_000i64;
        let mut badges = Vec::new();
        let mut owned = HashSet::new();
        for i in 0..400 {
            let is_owned = i >= 100;
            let b = sample_badge(i, is_owned, now + ((i as i64 + 1) * 3_600_000));
            if is_owned {
                owned.insert(b.key.clone());
            }
            badges.push(b);
        }
        let resolved = ResolvedCatalogue {
            user_id: Some("u1".to_string()),
            login: Some("brandon".to_string()),
            signed_in: true,
            collection_state: CollectionState::Complete,
            stale: false,
            catalogue_ready: true,
            owned,
            badges,
            next_change_ms: Some(now + 3_600_000),
            now_ms: now,
        };
        let pinned: Vec<String> = (100..120).map(|i| format!("set_{i}/1")).collect();
        let snap = build_snapshot_from(&resolved, None, None, &pinned, &[], false);
        let bytes = serde_json::to_vec(&snap).unwrap();
        assert!(
            bytes.len() <= 25_600,
            "snapshot {} bytes exceeded 25.6 KB budget",
            bytes.len()
        );
        assert!(snap.art_manifest.len() <= MAX_WIDGET_ART_ENTRIES);
        assert_eq!(snap.live.len(), MAX_WIDGET_LIVE);
        assert_eq!(snap.showcase.len(), 40);
    }

    #[test]
    fn source_pin_no_network_or_drops_lock() {
        let src = include_str!("badge_widget_snapshot.rs");
        let code = src.split("#[cfg(test)]").next().unwrap_or(src);
        assert!(!code.contains("load_catalogue("));
        assert!(!code.contains("fetch_global_badges"));
        assert!(!code.contains(".drops_service.lock().await"));
    }
}
