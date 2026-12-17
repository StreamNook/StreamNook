//! The emote catalog: which Twitch emotes the main account can still get (the
//! limited-time global ones first), how, how far along it is, when each
//! closes, and what it already owns. One Rust answer for the desktop Emotes
//! tab, the phone Rewards > Emotes and the iPhone.
//!
//! Inputs, never fetched by a plain read:
//! - the Drops campaign cache (benefit `distribution_type: "EMOTE"`, and
//!   reward-pool members of kind `emote`);
//! - the Drops inventory for progress and claims, matched by benefit id;
//! - the owned emotes (`emote_owned`);
//! - the Legendary season (`legendary_season::collection_view`).
//!
//! Every word is built here in the app language on each call, so a language
//! change is one `emote-standing-changed` away.

use crate::models::drops::{DropCampaign, InventoryResponse, TimeBasedDrop};
use crate::services::account_store::AccountStore;
use crate::services::badge_earn::{EarnPath, EarnStep};
use crate::services::badge_wall::{self, EarnChip, MissingNow, MissingRow};
use crate::services::emote_owned::{self, OwnedRow, OwnedSnapshot, OwnedState};
use crate::services::legendary_chests::SeasonView;
use once_cell::sync::Lazy;
use serde::{Deserialize, Serialize};
use sn_i18n::{FluentValue, Translator};
use std::collections::{BTreeMap, HashMap, HashSet};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Mutex, OnceLock};

pub const EMOTE_STANDING_CHANGED_EVENT: &str = "emote-standing-changed";
const CAMPAIGN_COPY_FILE: &str = "emote_campaigns.json";
const COPY_RESTAMP_MS: i64 = 60 * 60 * 1000;
const DAY_MS: i64 = 24 * 3_600_000;

static APP: OnceLock<crate::rt::AppHandle> = OnceLock::new();

pub fn init(app: &crate::rt::AppHandle) {
    let _ = APP.set(app.clone());
}

pub(crate) fn app_handle() -> Option<crate::rt::AppHandle> {
    APP.get().cloned()
}

/// How much a request may read from Twitch.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Refresh {
    /// Answer from what is stored; read nothing (counts, background renders).
    #[default]
    None,
    /// Opening a surface: read what is old.
    IfStale,
    /// A person asked (refresh button, pull to refresh): read everything now.
    Now,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct EmoteDrop {
    pub drop_id: String,
    pub benefit_id: String,
    pub name: String,
    pub image_url: String,
    pub required_minutes: u32,
    pub required_subs: u32,
    pub required_days: u32,
    pub random_of: Option<u32>,
    pub needs_link: bool,
}

/// A campaign that gives at least one emote, slimmed for the catalog and the
/// Android worker's copy.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct EmoteCampaign {
    pub id: String,
    pub name: String,
    pub game: String,
    pub has_category: bool,
    pub image_url: String,
    pub start_ms: i64,
    pub end_ms: i64,
    pub drops: Vec<EmoteDrop>,
    pub channels: Option<Vec<String>>,
    pub needs_link: bool,
    pub link_prompt: Option<String>,
    pub account_link: Option<String>,
}

#[derive(Clone, Debug, Default, Serialize, Deserialize)]
pub struct CampaignCopy {
    pub fetched_ms: i64,
    #[serde(default)]
    pub drops_user_id: Option<String>,
    pub campaigns: Vec<EmoteCampaign>,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, PartialOrd, Ord, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum EmoteKind {
    Drops,
    Legendary,
    HypeTrain,
    Events,
    TwoFactor,
    Prime,
    Turbo,
    Channel,
}

const KIND_ORDER: [EmoteKind; 7] = [
    EmoteKind::Drops,
    EmoteKind::Legendary,
    EmoteKind::HypeTrain,
    EmoteKind::Events,
    EmoteKind::TwoFactor,
    EmoteKind::Prime,
    EmoteKind::Turbo,
];

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum TileState {
    Yours,
    Earnable,
    Locked,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
pub struct CatalogEmote {
    pub id: String,
    pub name: String,
    /// Only when it is not the emote's own CDN image for `id` (an unclaimed
    /// drop reward, a locked silhouette); the page builds that one from `id`.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub image: Option<String>,
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub animated: bool,
    pub state: TileState,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub tier: Option<String>,
}

#[derive(Clone, Debug, Serialize)]
pub struct EmoteGroup {
    pub kind: EmoteKind,
    pub title: String,
    pub how_to: String,
    pub owned: u32,
    pub owned_line: String,
    pub tiles: Vec<CatalogEmote>,
}

#[derive(Clone, Debug, Serialize)]
pub struct ChannelGroup {
    pub owner_id: String,
    pub name: String,
    pub count: u32,
    pub tiles: Vec<CatalogEmote>,
}

#[derive(Clone, Debug, Serialize)]
pub struct ChannelFold {
    pub title: String,
    pub how_to: String,
    pub count: u32,
    pub channels: Vec<ChannelGroup>,
}

#[derive(Clone, Debug, Serialize)]
pub struct EarnedEmote {
    pub key: String,
    pub title: String,
    pub image: String,
    pub game: String,
    pub earned_ms: i64,
}

#[derive(Clone, Debug, Serialize)]
pub struct EmoteStanding {
    /// `signed_out`, `loading`, `failed`, `none` or `list`, for the strip.
    pub state: String,
    pub signed_in: bool,
    pub drops_signed_in: bool,
    pub refreshing: bool,
    pub owned_state: OwnedState,
    pub campaigns_ready: bool,
    pub strip: MissingNow,
    pub strip_title: String,
    pub stale_note: Option<String>,
    pub empty_line: Option<String>,
    pub earned_title: String,
    pub earned: Vec<EarnedEmote>,
    pub groups: Vec<EmoteGroup>,
    pub channel_fold: ChannelFold,
    pub owned_total: u32,
    pub owned_line: String,
    pub earnable_count: u32,
    pub next_change_ms: Option<i64>,
}

/// Everything a standing is built from, already loaded. Pure inputs, so the
/// rules are tested without Twitch.
pub struct Inputs {
    pub signed_in: bool,
    pub drops_signed_in: bool,
    /// The Drops sign-in belongs to the main account (progress is shown only then).
    pub drops_is_main: bool,
    pub campaigns: Option<Vec<EmoteCampaign>>,
    pub inventory: Option<InventoryResponse>,
    pub owned: OwnedSnapshot,
    pub season: Option<SeasonView>,
    pub channel_names: HashMap<String, String>,
    pub refreshing: bool,
    pub now: i64,
}

pub fn image_for(id: &str) -> String {
    format!("https://static-cdn.jtvnw.net/emoticons/v2/{id}/default/dark/2.0")
}

fn count(n: u32) -> FluentValue<'static> {
    FluentValue::from(i64::from(n))
}

fn kind_of(row: &OwnedRow) -> Option<EmoteKind> {
    match row.emote_type.as_str() {
        "rewards" => Some(EmoteKind::Drops),
        "hypetrain" => Some(EmoteKind::HypeTrain),
        "limitedtime" => Some(EmoteKind::Events),
        "twofactor" => Some(EmoteKind::TwoFactor),
        "prime" => Some(EmoteKind::Prime),
        "turbo" => Some(EmoteKind::Turbo),
        "subscriptions" | "follower" | "channelpoints" | "bitstier" => Some(EmoteKind::Channel),
        "none" => crate::services::legendary_emotes::lookup(&row.id).map(|_| EmoteKind::Legendary),
        _ => None,
    }
}

fn is_emote_benefit(kind: Option<&str>) -> bool {
    kind.is_some_and(|k| k.eq_ignore_ascii_case("EMOTE"))
}

fn emote_drops_of(drop: &TimeBasedDrop) -> Vec<EmoteDrop> {
    let mut out: Vec<EmoteDrop> = drop
        .benefit_edges
        .iter()
        .filter(|b| is_emote_benefit(b.distribution_type.as_deref()))
        .map(|b| EmoteDrop {
            drop_id: drop.id.clone(),
            benefit_id: b.id.clone(),
            name: b.name.clone(),
            image_url: b.image_url.clone(),
            required_minutes: drop.required_minutes_watched.max(0) as u32,
            required_subs: drop.required_subs,
            required_days: drop.required_days,
            random_of: drop.random_of,
            needs_link: drop.needs_link,
        })
        .collect();
    if out.is_empty() {
        let pool: Vec<_> = drop.pool_rewards.iter().filter(|p| p.kind.eq_ignore_ascii_case("emote")).collect();
        if let Some(first) = pool.iter().find(|p| !p.held).or(pool.first()) {
            out.push(EmoteDrop {
                drop_id: drop.id.clone(),
                benefit_id: first.id.clone(),
                name: if pool.len() > 1 { drop.name.clone() } else { first.name.clone() },
                image_url: first.image_url.clone(),
                required_minutes: drop.required_minutes_watched.max(0) as u32,
                required_subs: drop.required_subs,
                required_days: drop.required_days,
                random_of: drop.random_of.or((pool.len() > 1).then_some(pool.len() as u32)),
                needs_link: drop.needs_link,
            });
        }
    }
    out
}

/// The campaigns that give an emote, soonest end first.
pub fn emote_campaigns(campaigns: &[DropCampaign], now_ms: i64) -> Vec<EmoteCampaign> {
    let mut out: Vec<EmoteCampaign> = campaigns
        .iter()
        .filter(|c| c.end_at.timestamp_millis() > now_ms)
        .filter_map(|c| {
            let drops: Vec<EmoteDrop> = c.time_based_drops.iter().flat_map(emote_drops_of).collect();
            if drops.is_empty() {
                return None;
            }
            Some(EmoteCampaign {
                id: c.id.clone(),
                name: c.name.clone(),
                game: c.game_name.clone(),
                has_category: c.has_category,
                image_url: c.image_url.clone(),
                start_ms: c.start_at.timestamp_millis(),
                end_ms: c.end_at.timestamp_millis(),
                drops,
                channels: (c.is_acl_based && !c.allowed_channels.is_empty())
                    .then(|| c.allowed_channels.iter().map(|a| a.name.to_lowercase()).collect()),
                needs_link: c.needs_link,
                link_prompt: c.link_prompt.clone(),
                account_link: c.account_link.clone(),
            })
        })
        .collect();
    out.sort_by(|a, b| a.end_ms.cmp(&b.end_ms).then_with(|| a.name.cmp(&b.name)));
    out
}

/// Benefit ids the inventory says were claimed, with when.
pub fn claimed_benefits(inventory: Option<&InventoryResponse>) -> HashMap<String, i64> {
    let mut out = HashMap::new();
    if let Some(inv) = inventory {
        for done in &inv.completed_drops {
            out.insert(done.id.clone(), done.last_awarded_at.timestamp_millis());
        }
    }
    out
}

/// `(minutes watched, claimed)` per drop id, from the inventory's in-progress campaigns.
pub fn drop_progress(inventory: Option<&InventoryResponse>) -> HashMap<String, (u32, bool)> {
    let mut out = HashMap::new();
    if let Some(inv) = inventory {
        for item in &inv.items {
            for d in &item.campaign.time_based_drops {
                if let Some(p) = &d.progress {
                    out.insert(d.id.clone(), (p.current_minutes_watched.max(0) as u32, p.is_claimed));
                }
            }
        }
    }
    out
}

fn earn_path(drop: &EmoteDrop, campaign: &EmoteCampaign) -> EarnPath {
    let mut steps = Vec::new();
    if drop.required_subs > 0 {
        steps.push(EarnStep::Subscribe { count: (drop.required_subs > 1).then_some(drop.required_subs) });
    }
    if drop.required_minutes > 0 {
        let days = drop.required_days.max(1);
        steps.push(EarnStep::Watch { minutes: Some(drop.required_minutes / days), days: (days > 1).then_some(days) });
    }
    EarnPath {
        steps,
        random_of: drop.random_of,
        inferred: false,
        detail: None,
        channels: campaign.channels.clone(),
    }
}

fn chips_for(path: &EarnPath, tr: &Translator) -> Vec<EarnChip> {
    path.steps
        .iter()
        .map(|s| EarnChip {
            kind: badge_wall::step_kind(s).into(),
            ticket: matches!(s, EarnStep::Purchase { ticket: true }),
            text: badge_wall::chip_text_with(s, tr),
            hint: badge_wall::chip_hint_with(s, tr),
            icon_url: None,
        })
        .collect()
}

struct StripRow {
    end_ms: i64,
    name: String,
    row: MissingRow,
    remaining_minutes: u32,
}

fn drop_rows(input: &Inputs, tr: &Translator) -> (Vec<StripRow>, Vec<EarnedEmote>) {
    let campaigns = input.campaigns.as_deref().unwrap_or_default();
    let claimed = claimed_benefits(input.inventory.as_ref());
    let progress = drop_progress(input.inventory.as_ref());
    let mut rows = Vec::new();
    let mut earned = Vec::new();
    for c in campaigns {
        if c.end_ms <= input.now {
            continue;
        }
        for d in &c.drops {
            let progress_here = progress.get(&d.drop_id).copied();
            if let Some(at) = claimed.get(&d.benefit_id) {
                earned.push(EarnedEmote {
                    key: format!("{}:{}", c.id, d.benefit_id),
                    title: d.name.clone(),
                    image: d.image_url.clone(),
                    game: c.game.clone(),
                    earned_ms: *at,
                });
                continue;
            }
            if input.drops_is_main && progress_here.is_some_and(|(_, done)| done) {
                continue;
            }
            let path = earn_path(d, c);
            let watched = if input.drops_is_main { progress_here.map(|(m, _)| m).unwrap_or(0) } else { 0 };
            let shown_progress = (input.drops_is_main && d.required_minutes > 0 && watched > 0).then(|| {
                badge_wall::RowProgress {
                    done: watched.min(d.required_minutes),
                    total: d.required_minutes,
                    line: tr.t_args(
                        "emote-catalog-progress",
                        &[("done", count(watched.min(d.required_minutes))), ("total", count(d.required_minutes))],
                    ),
                }
            });
            let key = format!("drop:{}:{}", c.id, d.benefit_id);
            let mut row = badge_wall::missing_row_for_with(
                badge_wall::RowSpec {
                    key: &key,
                    title: &d.name,
                    image: &d.image_url,
                    chips: chips_for(&path, tr),
                    random_of: path.random_of,
                    channels: path.channels.as_deref(),
                    ends_ms: Some(c.end_ms),
                },
                input.now,
                tr,
            );
            row.random_hint = path
                .random_of
                .filter(|n| *n > 1)
                .map(|n| tr.t_args("reward-earn-random-tip-emotes", &[("count", count(n))]));
            row.progress = shown_progress;
            row.needs_link = c.needs_link || d.needs_link;
            row.link_prompt = row.needs_link.then(|| c.link_prompt.clone()).flatten();
            row.action = Some(badge_wall::MissingRowAction {
                label: tr.t("emote-catalog-open-campaign"),
                target: format!("campaign:{}", c.id),
            });
            row.category = c.has_category.then(|| badge_wall::MissingRowAction {
                label: c.game.clone(),
                target: format!("category:{}", c.game),
            });
            rows.push(StripRow {
                end_ms: c.end_ms,
                name: d.name.clone(),
                remaining_minutes: d.required_minutes.saturating_sub(watched),
                row,
            });
        }
    }
    earned.sort_by(|a, b| b.earned_ms.cmp(&a.earned_ms));
    (rows, earned)
}

fn season_end_ms(season: &SeasonView) -> Option<i64> {
    let at = season.ends_at.as_deref()?;
    chrono::DateTime::parse_from_rfc3339(at).ok().map(|d| d.timestamp_millis())
}

fn legendary_row(season: &SeasonView, now: i64, tr: &Translator) -> Option<StripRow> {
    if season.total == 0 || season.owned >= season.total {
        return None;
    }
    let end_ms = season_end_ms(season);
    let locked = season.families.iter().flat_map(|f| f.emotes.iter()).find(|e| !e.owned);
    let image = locked.map(|e| image_for(&e.id)).unwrap_or_default();
    let title = if season.name.is_empty() { tr.t("emote-catalog-group-legendary") } else { season.name.clone() };
    let mut row = badge_wall::missing_row_for_with(
        badge_wall::RowSpec {
            key: "legendary",
            title: &title,
            image: &image,
            chips: Vec::new(),
            random_of: None,
            channels: None,
            ends_ms: end_ms,
        },
        now,
        tr,
    );
    row.progress = Some(badge_wall::RowProgress {
        done: season.owned,
        total: season.total,
        line: tr.t_args(
            "emote-catalog-legendary-progress",
            &[("owned", count(season.owned)), ("total", count(season.total))],
        ),
    });
    row.hint = (!season.how_to_earn.is_empty()).then(|| season.how_to_earn.join("\n"));
    row.action = Some(badge_wall::MissingRowAction {
        label: tr.t("emote-catalog-open-legendary"),
        target: "legendary".to_string(),
    });
    Some(StripRow { end_ms: end_ms.unwrap_or(i64::MAX), name: title, row, remaining_minutes: 0 })
}

fn owned_tile(row: &OwnedRow) -> CatalogEmote {
    CatalogEmote {
        id: row.id.clone(),
        name: row.name.clone(),
        image: None,
        animated: row.animated,
        state: TileState::Yours,
        tier: None,
    }
}

fn group_words(kind: EmoteKind, owned: u32, tr: &Translator) -> (String, String, String) {
    (
        tr.t(match kind {
            EmoteKind::Drops => "emote-catalog-group-drops",
            EmoteKind::Legendary => "emote-catalog-group-legendary",
            EmoteKind::HypeTrain => "emote-catalog-group-hype-train",
            EmoteKind::Events => "emote-catalog-group-events",
            EmoteKind::TwoFactor => "emote-catalog-group-two-factor",
            EmoteKind::Prime => "emote-catalog-group-prime",
            EmoteKind::Turbo => "emote-catalog-group-turbo",
            EmoteKind::Channel => "emote-catalog-group-channel",
        }),
        tr.t(match kind {
            EmoteKind::Drops => "emote-catalog-how-drops",
            EmoteKind::Legendary => "emote-catalog-how-legendary",
            EmoteKind::HypeTrain => "emote-catalog-how-hype-train",
            EmoteKind::Events => "emote-catalog-how-events",
            EmoteKind::TwoFactor => "emote-catalog-how-two-factor",
            EmoteKind::Prime => "emote-catalog-how-prime",
            EmoteKind::Turbo => "emote-catalog-how-turbo",
            EmoteKind::Channel => "emote-catalog-how-channel",
        }),
        tr.t_args("emote-catalog-owned-count", &[("count", count(owned))]),
    )
}

fn groups(input: &Inputs, strip: &[StripRow], tr: &Translator) -> Vec<EmoteGroup> {
    let mut by_kind: BTreeMap<EmoteKind, Vec<CatalogEmote>> = BTreeMap::new();
    let mut seen: HashSet<String> = HashSet::new();
    for row in &input.owned.rows {
        let Some(kind) = kind_of(row) else { continue };
        if kind == EmoteKind::Channel || !seen.insert(row.id.clone()) {
            continue;
        }
        by_kind.entry(kind).or_default().push(owned_tile(row));
    }
    let mut out = Vec::new();
    for kind in KIND_ORDER {
        let mut tiles = by_kind.remove(&kind).unwrap_or_default();
        let mut owned = tiles.len() as u32;
        let mut how_to_override = None;
        match kind {
            EmoteKind::Drops => {
                for s in strip.iter().filter(|s| s.row.key.starts_with("drop:")) {
                    tiles.push(CatalogEmote {
                        id: s.row.key.clone(),
                        name: s.name.clone(),
                        image: Some(s.row.image.clone()),
                        animated: false,
                        state: TileState::Earnable,
                        tier: None,
                    });
                }
            }
            EmoteKind::Legendary => {
                if let Some(season) = &input.season {
                    tiles = season
                        .families
                        .iter()
                        .flat_map(|f| f.emotes.iter())
                        .map(|e| CatalogEmote {
                            id: e.id.clone(),
                            name: e.token.clone(),
                            image: e.silhouette_url.clone().filter(|_| !e.owned),
                            animated: e.animated,
                            state: if e.owned { TileState::Yours } else { TileState::Locked },
                            tier: Some(format!("{:?}", e.tier).to_lowercase()),
                        })
                        .collect();
                    owned = season.owned;
                    if !season.how_to_earn.is_empty() {
                        how_to_override = Some(season.how_to_earn.join(" "));
                    }
                }
            }
            _ => {}
        }
        if tiles.is_empty() && kind != EmoteKind::TwoFactor {
            continue;
        }
        let (title, how_to, owned_line) = group_words(kind, owned, tr);
        out.push(EmoteGroup {
            kind,
            title,
            how_to: how_to_override.unwrap_or(how_to),
            owned,
            owned_line,
            tiles,
        });
    }
    out
}

fn channel_fold(input: &Inputs, tr: &Translator) -> ChannelFold {
    let mut by_owner: BTreeMap<String, Vec<CatalogEmote>> = BTreeMap::new();
    let mut seen: HashSet<String> = HashSet::new();
    for row in input.owned.rows.iter().chain(input.owned.followers.iter()) {
        if kind_of(row) != Some(EmoteKind::Channel) || !seen.insert(row.id.clone()) {
            continue;
        }
        by_owner.entry(row.owner_id.clone()).or_default().push(owned_tile(row));
    }
    let mut channels: Vec<ChannelGroup> = by_owner
        .into_iter()
        .map(|(owner_id, tiles)| ChannelGroup {
            name: input
                .channel_names
                .get(&owner_id)
                .cloned()
                .unwrap_or_else(|| tr.t("emote-catalog-channel-unknown")),
            count: tiles.len() as u32,
            owner_id,
            tiles,
        })
        .collect();
    channels.sort_by(|a, b| b.count.cmp(&a.count).then_with(|| a.name.to_lowercase().cmp(&b.name.to_lowercase())));
    let total: u32 = channels.iter().map(|c| c.count).sum();
    ChannelFold {
        title: tr.t("emote-catalog-group-channel"),
        how_to: tr.t("emote-catalog-how-channel"),
        count: total,
        channels,
    }
}

fn catch_up(rows: &[StripRow], tr: &Translator) -> Option<badge_wall::CatchUpView> {
    let mut seen = HashSet::new();
    let mut minutes = 0u32;
    for r in rows {
        if r.remaining_minutes > 0 && seen.insert(r.row.key.split(':').nth(1).unwrap_or("").to_string()) {
            minutes += r.remaining_minutes;
        }
    }
    (minutes > 0).then(|| badge_wall::CatchUpView {
        label: tr.t("emote-catalog-catch-up"),
        stats: vec![badge_wall::Stat {
            value: badge_wall::watch_time_with(minutes, tr),
            label: tr.t("emote-catalog-catch-up-watching"),
        }],
        notes: vec![tr.t("emote-catalog-catch-up-note")],
    })
}

pub fn build(input: &Inputs, tr: &Translator) -> EmoteStanding {
    let (mut strip, earned) = drop_rows(input, tr);
    if let Some(row) = input.season.as_ref().and_then(|s| legendary_row(s, input.now, tr)) {
        strip.push(row);
    }
    strip.sort_by(|a, b| a.end_ms.cmp(&b.end_ms).then_with(|| a.name.cmp(&b.name)));

    let state = if !input.signed_in {
        "signed_out"
    } else if input.drops_signed_in && input.campaigns.is_none() {
        "loading"
    } else if strip.is_empty() {
        "none"
    } else {
        "list"
    };
    let list = state == "list";
    let next_change_ms = strip
        .iter()
        .filter(|r| r.end_ms != i64::MAX)
        .map(|r| if r.end_ms - DAY_MS > input.now { r.end_ms - DAY_MS } else { r.end_ms })
        .min();
    let strip_view = MissingNow {
        state: state.to_string(),
        refreshing: input.refreshing,
        closes: if list {
            badge_wall::closes_in_with(Some(strip[0].end_ms).filter(|e| *e != i64::MAX), input.now, tr)
        } else {
            String::new()
        },
        catch_up: if list { catch_up(&strip, tr) } else { None },
        rows: strip.iter().map(|r| r.row.clone()).collect(),
        stale_note: None,
    };
    let groups = groups(input, &strip, tr);
    let fold = channel_fold(input, tr);
    let owned_total = groups.iter().filter(|g| g.kind != EmoteKind::Legendary).map(|g| g.tiles.iter().filter(|t| t.state == TileState::Yours).count() as u32).sum::<u32>()
        + groups.iter().filter(|g| g.kind == EmoteKind::Legendary).map(|g| g.owned).sum::<u32>();
    let empty_line = match state {
        "signed_out" => Some(tr.t("emote-catalog-signed-out")),
        "none" if !input.drops_signed_in => Some(tr.t("emote-catalog-connect-drops")),
        "none" => Some(tr.t("emote-catalog-none")),
        _ => None,
    };
    EmoteStanding {
        state: state.to_string(),
        signed_in: input.signed_in,
        drops_signed_in: input.drops_signed_in,
        refreshing: input.refreshing,
        owned_state: input.owned.state,
        campaigns_ready: input.campaigns.is_some() || !input.drops_signed_in,
        strip_title: tr.t("emote-catalog-strip-title"),
        stale_note: (matches!(input.owned.state, OwnedState::Stale | OwnedState::Failed) && !input.refreshing)
            .then(|| tr.t("emote-catalog-stale-note")),
        empty_line,
        earned_title: tr.t("emote-catalog-earned-title"),
        earnable_count: strip.len() as u32,
        owned_line: tr.t_args("emote-catalog-owned-total", &[("count", count(owned_total))]),
        strip: strip_view,
        earned,
        groups,
        channel_fold: fold,
        owned_total,
        next_change_ms,
    }
}

struct LastAnswer {
    user_id: String,
    season: Option<SeasonView>,
    earnable: Option<u32>,
}

fn next_cached_earnable(
    prev: Option<u32>,
    standing: &EmoteStanding,
    refresh: Refresh,
    has_season: bool,
) -> Option<u32> {
    if standing.campaigns_ready && (refresh != Refresh::None || has_season || standing.earnable_count > 0) {
        Some(standing.earnable_count)
    } else {
        prev
    }
}

static LAST: Lazy<Mutex<Option<LastAnswer>>> = Lazy::new(|| Mutex::new(None));
static LAST_CAMPAIGNS: Lazy<Mutex<Option<Vec<DropCampaign>>>> = Lazy::new(|| Mutex::new(None));
static SUBSET: Lazy<Mutex<Option<Vec<EmoteCampaign>>>> = Lazy::new(|| Mutex::new(None));
static NAMES: Lazy<Mutex<HashMap<String, String>>> = Lazy::new(|| Mutex::new(HashMap::new()));
static NAMES_IN_FLIGHT: AtomicBool = AtomicBool::new(false);
static CAMPAIGN_READ_IN_FLIGHT: AtomicBool = AtomicBool::new(false);
static WAKE: Lazy<Mutex<Option<(i64, tauri::async_runtime::JoinHandle<()>)>>> = Lazy::new(|| Mutex::new(None));

/// Tells every surface to ask again. The one place this event is named.
pub fn changed() {
    if let Some(app) = APP.get() {
        use tauri::Emitter;
        let _ = app.emit(EMOTE_STANDING_CHANGED_EVENT, ());
    }
}

async fn campaign_snapshot() -> Option<Vec<DropCampaign>> {
    use tauri::Manager;
    let app = APP.get()?;
    let state = app.try_state::<crate::models::settings::AppState>()?;
    let read = match state.drops_service.try_lock() {
        Ok(service) => {
            let read = service.cached_campaigns_snapshot().await;
            if let Some(list) = &read {
                *LAST_CAMPAIGNS.lock().unwrap_or_else(|e| e.into_inner()) = Some(list.clone());
            }
            read
        }
        Err(_) => LAST_CAMPAIGNS.lock().unwrap_or_else(|e| e.into_inner()).clone(),
    };
    read
}

/// The inventory cached for the current Drops sign-in, never fetched here.
pub async fn cached_inventory() -> Option<InventoryResponse> {
    use crate::services::drops_auth_service::DropsAuthService;
    let epoch = DropsAuthService::token_epoch();
    let token = DropsAuthService::get_token().await.ok()?;
    let key = crate::services::drops_service::inventory_account_key(&token);
    crate::services::drops_service::cached_inventory_snapshot_for(epoch, &key).map(|(inv, _)| inv)
}

fn spawn_campaign_read(with_inventory: bool) {
    if CAMPAIGN_READ_IN_FLIGHT.swap(true, Ordering::AcqRel) {
        return;
    }
    tauri::async_runtime::spawn(async move {
        struct Done;
        impl Drop for Done {
            fn drop(&mut self) {
                CAMPAIGN_READ_IN_FLIGHT.store(false, Ordering::Release);
            }
        }
        let _done = Done;
        use tauri::Manager;
        let Some(app) = APP.get() else { return };
        let Some(state) = app.try_state::<crate::models::settings::AppState>() else { return };
        let handles = state.drops_service.lock().await.read_handles();
        if let Ok(list) = crate::services::drops_service::DropsService::fetch_active_campaigns(
            &handles.client,
            &handles.device_id,
            &handles.session_id,
        )
        .await
        {
            crate::services::drops_service::store_campaigns(&handles.cached_campaigns, &list).await;
        }
        if with_inventory {
            let _ = crate::services::drops_service::DropsService::fetch_inventory_with(
                &handles.client,
                &handles.device_id,
                &handles.session_id,
                120,
            )
            .await;
        }
        changed();
    });
}

fn spawn_names(owner_ids: Vec<String>) {
    if owner_ids.is_empty() || NAMES_IN_FLIGHT.swap(true, Ordering::AcqRel) {
        return;
    }
    tauri::async_runtime::spawn(async move {
        let mut learned = false;
        for chunk in owner_ids.chunks(100) {
            if let Ok(found) = crate::services::twitch_service::TwitchService::users_by_ids(chunk).await {
                let mut names = NAMES.lock().unwrap_or_else(|e| e.into_inner());
                for (id, (_, display, _)) in found {
                    names.insert(id, display);
                    learned = true;
                }
            }
        }
        NAMES_IN_FLIGHT.store(false, Ordering::Release);
        if learned {
            changed();
        }
    });
}

fn schedule_wake(at: Option<i64>, now: i64) {
    let mut slot = WAKE.lock().unwrap_or_else(|e| e.into_inner());
    if slot.as_ref().map(|(t, _)| Some(*t)) == Some(at) {
        return;
    }
    if let Some((_, handle)) = slot.take() {
        handle.abort();
    }
    let Some(at) = at else { return };
    let wait = (at - now).max(1_000) as u64 + 1_000;
    let handle = tauri::async_runtime::spawn(async move {
        tokio::time::sleep(std::time::Duration::from_millis(wait)).await;
        WAKE.lock().unwrap_or_else(|e| e.into_inner()).take();
        changed();
    });
    *slot = Some((at, handle));
}

/// The catalog for the main account. Never waits on the network; `refresh`
/// says what may be read in the background, and a read that lands raises
/// `emote-standing-changed`.
pub async fn get(refresh: Refresh) -> EmoteStanding {
    let now = chrono::Utc::now().timestamp_millis();
    let tr = crate::services::i18n::translator();
    let primary = AccountStore::primary();
    let user_id = primary.as_ref().map(|a| a.user_id.clone()).filter(|id| !id.is_empty());
    let drops_signed_in = crate::services::drops_auth_service::DropsAuthService::is_authenticated().await;
    let raw_campaigns = campaign_snapshot().await;
    let campaigns = raw_campaigns.as_deref().map(|list| emote_campaigns(list, now));
    let inventory = cached_inventory().await;
    let drops_is_main = match (&user_id, crate::services::drops_service::drops_user_id()) {
        (Some(main), Some(drops)) => *main == drops,
        _ => false,
    };

    let owned = user_id.as_deref().map(emote_owned::snapshot).unwrap_or(OwnedSnapshot {
        rows: Vec::new(),
        followers: Vec::new(),
        fetched_ms: 0,
        state: OwnedState::Missing,
    });

    let mut season = {
        let last = LAST.lock().unwrap_or_else(|e| e.into_inner());
        last.as_ref().filter(|l| Some(&l.user_id) == user_id.as_ref()).and_then(|l| l.season.clone())
    };
    if user_id.is_some() && refresh != Refresh::None {
        season = crate::services::legendary_season::collection_view(None).season;
    }

    if user_id.is_some() {
        let owned_due = user_id.as_deref().map(emote_owned::is_due).unwrap_or(false);
        match refresh {
            Refresh::None => {}
            Refresh::IfStale => {
                if owned_due {
                    emote_owned::spawn_refresh();
                }
                if drops_signed_in && raw_campaigns.is_none() {
                    spawn_campaign_read(false);
                }
            }
            Refresh::Now => {
                emote_owned::spawn_refresh_now();
                if drops_signed_in {
                    spawn_campaign_read(true);
                }
            }
        }
    }

    let names = NAMES.lock().unwrap_or_else(|e| e.into_inner()).clone();
    let unknown: Vec<String> = owned
        .rows
        .iter()
        .chain(owned.followers.iter())
        .filter(|r| kind_of(r) == Some(EmoteKind::Channel) && !r.owner_id.is_empty() && !names.contains_key(&r.owner_id))
        .map(|r| r.owner_id.clone())
        .collect::<HashSet<_>>()
        .into_iter()
        .collect();
    if refresh != Refresh::None {
        spawn_names(unknown);
    }

    let input = Inputs {
        signed_in: user_id.is_some(),
        drops_signed_in,
        drops_is_main,
        campaigns,
        inventory,
        owned,
        season: season.clone(),
        channel_names: names,
        refreshing: CAMPAIGN_READ_IN_FLIGHT.load(Ordering::Acquire)
            || user_id.as_deref().is_some_and(emote_owned::is_in_flight),
        now,
    };
    let standing = build(&input, &tr);
    schedule_wake(standing.next_change_ms, now);
    if let Some(uid) = user_id {
        let mut slot = LAST.lock().unwrap_or_else(|e| e.into_inner());
        let prev_earnable = slot.as_ref().filter(|l| l.user_id == uid).and_then(|l| l.earnable);
        let earnable = next_cached_earnable(prev_earnable, &standing, refresh, season.is_some());
        *slot = Some(LastAnswer { user_id: uid, season, earnable });
    }
    standing
}

/// The emote campaigns from the last campaign list stored this run.
pub fn current_subset() -> Vec<EmoteCampaign> {
    SUBSET.lock().unwrap_or_else(|e| e.into_inner()).clone().unwrap_or_default()
}

/// Whether a campaign list has been stored this run.
pub fn campaigns_known() -> bool {
    SUBSET.lock().unwrap_or_else(|e| e.into_inner()).is_some()
}

/// The earnable count from the last answer, for the Rewards menu; None when
/// there is none for this account.
pub fn cached_earnable_count(user_id: &str) -> Option<u32> {
    LAST.lock()
        .unwrap_or_else(|e| e.into_inner())
        .as_ref()
        .filter(|l| l.user_id == user_id)
        .and_then(|l| l.earnable)
}

/// A drop or reward was claimed: the owned list may have grown. Marks it
/// stale and tells surfaces now and again in 45 s (Twitch can list the emote
/// a little after the claim). Never reads anything itself.
pub fn rewards_may_have_changed() {
    emote_owned::mark_stale();
    changed();
    tauri::async_runtime::spawn(async {
        tokio::time::sleep(std::time::Duration::from_secs(45)).await;
        emote_owned::mark_stale();
        changed();
    });
}

/// The main account changed.
pub fn account_changed() {
    emote_owned::account_changed();
    *LAST.lock().unwrap_or_else(|e| e.into_inner()) = None;
    changed();
}

fn copy_path() -> Option<std::path::PathBuf> {
    crate::services::twitch_service::get_app_data_dir().ok().map(|dir| dir.join(CAMPAIGN_COPY_FILE))
}

pub fn read_campaign_copy() -> Option<CampaignCopy> {
    let bytes = std::fs::read(copy_path()?).ok()?;
    serde_json::from_slice(&bytes).ok()
}

pub fn write_campaign_copy(copy: &CampaignCopy) {
    let Some(path) = copy_path() else { return };
    if let Ok(bytes) = serde_json::to_vec(copy) {
        if let Err(e) = crate::services::token_vault::write_file_atomic(&path, &bytes) {
            log::warn!("[EmoteStanding] could not save the campaign copy: {e}");
        }
    }
}

/// Where a campaign list was just stored. `from_store` is the standard
/// campaign cache (which may restamp the copy); the second list never does.
/// Emits and evaluates alerts only when the emote campaigns differ.
pub fn campaigns_changed(list: &[DropCampaign], from_store: bool) {
    let now = chrono::Utc::now().timestamp_millis();
    let subset = emote_campaigns(list, now);
    let differs = {
        let mut slot = SUBSET.lock().unwrap_or_else(|e| e.into_inner());
        let differs = slot.as_ref() != Some(&subset);
        if differs {
            *slot = Some(subset.clone());
        }
        differs
    };
    let drops_user_id = crate::services::drops_service::drops_user_id();
    let restamp = from_store
        && !differs
        && read_campaign_copy().map(|c| now - c.fetched_ms > COPY_RESTAMP_MS).unwrap_or(true);
    if differs || restamp {
        let copy = CampaignCopy { fetched_ms: now, drops_user_id, campaigns: subset };
        tauri::async_runtime::spawn_blocking(move || write_campaign_copy(&copy));
    }
    if differs {
        changed();
        #[cfg(not(target_os = "ios"))]
        crate::services::emote_alerts::spawn_run();
    }
}

#[cfg(test)]
#[path = "emote_standing_tests.rs"]
mod tests;
