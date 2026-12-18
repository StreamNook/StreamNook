//! Pokémon badge evolution: Twitch's progression tracks.
//!
//! Evolving a Pokémon chat badge earns progress only for the line the viewer has
//! EQUIPPED. Twitch models that as a track (one for every evolution) of lanes
//! (one per line, shared by its stages: Haunter and Gengar are one lane), set
//! with `setTrackSelection` and read with `trackSelections`; twitch.tv's Drops
//! panel below chat is where a viewer picks one. A stage's day progress is its
//! reward group's ordinary progress, which `reward_drops` already reads.
//!
//! Twitch reports every evolution group as in progress with its preconditions
//! met, even one whose earlier form the viewer does not hold, so whether a line
//! can start comes from the badges themselves: the stage before in the same
//! lane, or, for a line's first stage, the badge it evolves from
//! (`badge_earn::evolves_from`).
//!
//! Nor does Twitch list a lane's stages in order: the Bulbasaur lane comes as
//! Venusaur, then Ivysaur. The order is the chain of what each stage evolves
//! from (`evolution_order`), with Twitch's order kept only where that is unknown.

use crate::models::drops::{DropCampaign, TimeBasedDrop};
use crate::services::badge_standing::CatalogueBadge;
use crate::services::drops_overview::badge_key;
use crate::services::i18n;
use crate::services::reward_drops::TrackGroup;
use sn_i18n::FluentValue;
use anyhow::{anyhow, Result};
use log::{debug, info, warn};
use once_cell::sync::Lazy;
use serde::Serialize;
use serde_json::{json, Value};
use std::collections::{HashMap, HashSet};
use std::sync::Mutex;
use std::time::{Duration, Instant};

const SELECTIONS_QUERY: &str =
    "query ProgressionTrackSelections($tracks: [ID!]!) { trackSelections(tracks: $tracks) { id track lane } }";
const SET_SELECTION_MUTATION: &str =
    "mutation SetProgressionTrackSelection($input: SetTrackSelectionInput!) { setTrackSelection(input: $input) { error } }";

/// How long the equipped lanes are reused before Twitch is asked again.
/// An equip from StreamNook updates the copy at once.
const SELECTIONS_SECS: u64 = 60;
/// The second drops list is reused when this fresh.
const CAMPAIGNS_SECS: u64 = 300;

static SELECTIONS: Lazy<Mutex<Option<(u64, Instant, HashMap<String, String>)>>> = Lazy::new(|| Mutex::new(None));

pub fn clear_cache() {
    if let Ok(mut c) = SELECTIONS.lock() {
        *c = None;
    }
    if let Ok(mut c) = LOCKED_BADGES.lock() {
        *c = None;
    }
    if let Ok(mut c) = BASE_LOOKUPS.lock() {
        c.clear();
    }
}

pub(crate) fn cached_board(
    resolved: &crate::services::badge_standing::ResolvedCatalogue,
    closed: &[String],
    now_ms: i64,
) -> EvolutionBoard {
    let groups = crate::services::reward_drops::track_groups();
    if !groups.iter().any(|g| g.lane.is_some()) {
        return EvolutionBoard::default();
    }
    let campaigns = crate::services::reward_drops::cached();
    if campaigns.is_empty() {
        return EvolutionBoard::default();
    }
    let epoch = crate::services::drops_auth_service::DropsAuthService::token_epoch();
    let selected: HashMap<String, String> = SELECTIONS
        .lock()
        .ok()
        .and_then(|g| g.as_ref().filter(|(e, _, _)| *e == epoch).map(|(_, _, m)| m.clone()))
        .unwrap_or_default();

    let mut index = BadgeIndex::default();
    for item in &resolved.badges {
        let key = badge_key(&item.badge.title);
        let entry = index
            .by_title
            .entry(key.clone())
            .or_insert_with(|| (item.badge.title.clone(), item.badge.image_url.clone(), false));
        entry.2 |= item.owned;
        if let Some(base) = &item.evolves_from {
            index.base_of.insert(key, base.clone());
        }
    }
    for (title, base) in inferred_bases(&campaigns, &groups, |t| {
        index.base_of.get(&badge_key(t)).cloned()
    }) {
        index.base_of.insert(badge_key(&title), base);
    }

    without_closed(
        build_board(&campaigns, &groups, &selected, &index, now_ms),
        closed,
    )
}

#[derive(Serialize, Clone, Debug, PartialEq, Default)]
pub struct EvolutionBoard {
    /// Empty when there is nothing to evolve right now, or no Drops sign-in.
    pub tracks: Vec<EvolutionTrack>,
}

#[derive(Serialize, Clone, Debug, PartialEq)]
pub struct EvolutionTrack {
    pub track_id: String,
    pub campaign_id: String,
    pub campaign_name: String,
    /// Evolving ends here.
    pub ends_ms: i64,
    pub equipped_lane: Option<String>,
    /// In Twitch's order.
    pub lanes: Vec<EvolutionLane>,
}

#[derive(Serialize, Clone, Debug, PartialEq)]
pub struct EvolutionLane {
    pub lane_id: String,
    /// The badge the line starts from (Gastly), when known.
    pub base: Option<BadgeRef>,
    pub stages: Vec<EvolutionStage>,
    /// The stage being worked on: the first not yet earned. `None` = done.
    pub current: Option<usize>,
    pub equipped: bool,
    pub can_equip: bool,
    /// The badge that must be held first, when it is known not to be.
    pub blocked_by: Option<String>,
    /// What the current stage evolves from: the stage before it, or the base.
    pub from: Option<String>,
    /// The current stage's progress in words ("Day 1 of 3 · 5/20 min today").
    pub line: Option<String>,
    /// Today's minutes are in: watching moves it again when its next day opens.
    pub day_done: bool,
    /// Minutes of the day under way, 0 when none is open.
    #[serde(skip)]
    pub minutes_today: u32,
    /// Whether Twitch lets this account work on the current stage, when it said.
    #[serde(skip)]
    pub open: Option<bool>,
}

impl EvolutionLane {
    fn stage(&self) -> Option<&EvolutionStage> {
        self.current.and_then(|i| self.stages.get(i))
    }

    fn ready_to_claim(&self) -> bool {
        self.stage().is_some_and(|s| s.ready_to_claim)
    }
}

#[derive(Serialize, Clone, Debug, PartialEq)]
pub struct EvolutionStage {
    pub group_id: String,
    pub title: String,
    pub image_url: String,
    pub earned: bool,
    pub days_done: u32,
    pub total_days: u32,
    pub ready_to_claim: bool,
    /// What `claim_drop` sends when the stage is ready.
    pub instance_id: Option<String>,
    pub claim_label: String,
}

#[derive(Serialize, Clone, Debug, PartialEq)]
pub struct BadgeRef {
    pub title: String,
    pub image_url: String,
    pub owned: bool,
}

/// What the board needs to know about global badges, by comparable title.
#[derive(Default, Debug, Clone)]
pub(crate) struct BadgeIndex {
    /// `badge_key(title)` to (title, image, whether any version is held).
    pub by_title: HashMap<String, (String, String, bool)>,
    /// `badge_key(title)` of an evolved badge to the title it evolves from.
    pub base_of: HashMap<String, String>,
    /// `badge_key(title)` to the end of the badge's own window, from the
    /// campaign dates on its copy: the last moment it could be started
    /// (Gastly: Oct 24, the end of the sub that gave the Night Out ball).
    pub start_by: HashMap<String, i64>,
}

impl BadgeIndex {
    fn badge(&self, title: &str) -> Option<BadgeRef> {
        self.by_title.get(&badge_key(title)).map(|(t, image, owned)| BadgeRef {
            title: t.clone(),
            image_url: image.clone(),
            owned: *owned,
        })
    }
}

/// The board from inputs already in hand. Pure.
pub(crate) fn build_board(
    campaigns: &[DropCampaign],
    groups: &[TrackGroup],
    selections: &HashMap<String, String>,
    badges: &BadgeIndex,
    now_ms: i64,
) -> EvolutionBoard {
    let drops: HashMap<&str, &TimeBasedDrop> = campaigns
        .iter()
        .flat_map(|c| c.time_based_drops.iter())
        .map(|d| (d.id.as_str(), d))
        .collect();

    // Tracks and their lanes in Twitch's order. A group with no lane (the
    // balls) needs no choice and is not shown.
    let mut tracks: Vec<(&TrackGroup, Vec<(String, Vec<&TrackGroup>)>)> = Vec::new();
    for g in groups {
        let Some(lane) = g.lane.as_deref() else { continue };
        let at = match tracks.iter().position(|(t, _)| t.track == g.track) {
            Some(i) => i,
            None => {
                tracks.push((g, Vec::new()));
                tracks.len() - 1
            }
        };
        let lanes = &mut tracks[at].1;
        match lanes.iter_mut().find(|(id, _)| id.as_str() == lane) {
            Some((_, stages)) => stages.push(g),
            None => lanes.push((lane.to_string(), vec![g])),
        }
    }

    let out = tracks
        .into_iter()
        .filter_map(|(first, lanes)| {
            let equipped_lane = selections.get(&first.track).cloned();
            let lanes: Vec<EvolutionLane> = lanes
                .into_iter()
                .filter_map(|(lane_id, members)| {
                    let listed: Vec<(&TimeBasedDrop, Option<bool>)> = members
                        .iter()
                        .filter_map(|g| drops.get(g.group_id.as_str()).map(|d| (*d, g.open)))
                        .collect();
                    if listed.is_empty() {
                        return None;
                    }
                    let titles: Vec<String> = listed.iter().map(|(d, _)| stage_title(d)).collect();
                    let mut ordered: Vec<(&TimeBasedDrop, Option<bool>)> =
                        evolution_order(&titles, |t| badges.base_of.get(&badge_key(t)).cloned())
                            .into_iter()
                            .map(|i| listed[i])
                            .collect();
                    let current = ordered.iter().position(|(d, _)| !stage(d, badges).earned);
                    // The stage Twitch has open is the one being worked on,
                    // whatever the badge copy leaves unsaid about the order.
                    let opened = ordered.iter().position(|(d, open)| *open == Some(true) && !stage(d, badges).earned);
                    if let (Some(from), Some(to)) = (current, opened) {
                        ordered[from..=to].rotate_right(1);
                    }
                    let open = current.and_then(|i| ordered[i].1);
                    let stage_drops: Vec<&TimeBasedDrop> = ordered.iter().map(|(d, _)| *d).collect();
                    let stages: Vec<EvolutionStage> = stage_drops.iter().map(|d| stage(d, badges)).collect();
                    // A line's first stage evolves from a badge the copy names;
                    // every later one from the stage before it, which is earned
                    // by the time it is current. When badge metadata hasn't
                    // published the base yet, fall back to a unique token match
                    // between a non-UUID `lane_id` and a known catalogue /
                    // sibling-campaign reward badge (never guessing on UUIDs).
                    let lane_stage_keys: HashSet<String> =
                        stages.iter().map(|s| badge_key(&s.title)).collect();
                    let base = stages
                        .first()
                        .and_then(|s| {
                            badges
                                .base_of
                                .get(&badge_key(&s.title))
                                .cloned()
                                .or_else(|| {
                                    inferred_lane_base(&lane_id, &lane_stage_keys, campaigns)
                                })
                        })
                        .map(|title| badges.badge(&title).unwrap_or(BadgeRef {
                            title,
                            image_url: String::new(),
                            owned: false,
                        }));
                    let blocked_by = match (current, &base, open) {
                        (_, _, Some(true)) => None,
                        (Some(0), Some(b), _) if !b.owned => Some(b.title.clone()),
                        (Some(0), None, Some(false)) => Some(i18n::t("rs-evolution-first-form")),
                        _ => None,
                    };
                    let minutes_today = current.map_or(0, |i| open_day_minutes(stage_drops[i], now_ms));
                    let day_done = current.is_some_and(|i| {
                        minutes_today > 0 && minutes_today >= crate::services::drop_words::minutes_a_day(stage_drops[i])
                    });
                    let line = current.and_then(|i| crate::services::drop_words::progress_line(stage_drops[i], now_ms));
                    let from = match current {
                        Some(i) if i > 0 => Some(stages[i - 1].title.clone()),
                        Some(_) => base.as_ref().map(|b| b.title.clone()),
                        None => None,
                    };
                    Some(EvolutionLane {
                        equipped: equipped_lane.as_deref() == Some(lane_id.as_str()),
                        can_equip: current.is_some() && blocked_by.is_none(),
                        lane_id,
                        base,
                        stages,
                        current,
                        blocked_by,
                        from,
                        line,
                        day_done,
                        minutes_today,
                        open,
                    })
                })
                .collect();
            if lanes.is_empty() {
                return None;
            }
            // Twitch adds a new event's lines to the track of the one before,
            // so the newest campaign names the track: hiding October's leaves
            // December's to show.
            let on_track = || groups.iter().filter(|g| g.track == first.track && g.lane.is_some());
            let newest = on_track().max_by_key(|g| g.start_at).unwrap_or(first);
            let next_end = on_track()
                .filter(|g| lanes.iter().any(|l| l.current.is_some() && g.lane.as_ref() == Some(&l.lane_id)))
                .map(|g| g.end_at)
                .min()
                .unwrap_or(newest.end_at);
            Some(EvolutionTrack {
                track_id: first.track.clone(),
                campaign_id: newest.campaign_id.clone(),
                campaign_name: newest.campaign_name.clone(),
                ends_ms: next_end.timestamp_millis(),
                equipped_lane,
                lanes,
            })
        })
        .collect();
    EvolutionBoard { tracks: out }
}

/// Minutes of a multi-day drop's day while its window is open. Twitch also
/// counts minutes on a line that never opened a day; those are not a day's.
fn open_day_minutes(drop: &TimeBasedDrop, now_ms: i64) -> u32 {
    drop.progress
        .as_ref()
        .and_then(|p| p.twitch_progress.as_ref())
        .filter(|t| drop.required_days > 1 && t.window_expires_at.is_some_and(|at| at.timestamp_millis() > now_ms))
        .map_or(0, |t| t.minutes_today)
}

/// The line to equip in place of one watching no longer moves today: its day
/// is done, its stage waits to be claimed, or the line is finished. The
/// viewer's own pick (`home`) goes first, then a day already started, then
/// Twitch's order. None while the equipped line still earns, when nothing is
/// equipped (the first pick is the viewer's), or when no other line can earn:
/// `locked` holds the stages this account cannot start (`autopilot_locked`). Pure.
pub(crate) fn next_up<'a>(
    track: &'a EvolutionTrack,
    home: Option<&str>,
    locked: &'a HashMap<String, String>,
) -> Option<&'a EvolutionLane> {
    let equipped = track.lanes.iter().find(|l| l.equipped)?;
    if equipped.current.is_some() && !equipped.day_done && !equipped.ready_to_claim() {
        return None;
    }
    waiting_lines(track, locked)
        .min_by_key(|l| (Some(l.lane_id.as_str()) != home, std::cmp::Reverse(l.minutes_today)))
}

/// The lines beside the equipped one that watching could move right now.
fn waiting_lines<'a>(
    track: &'a EvolutionTrack,
    locked: &'a HashMap<String, String>,
) -> impl Iterator<Item = &'a EvolutionLane> {
    track.lanes.iter().filter(move |l| {
        !l.equipped
            && l.can_equip
            && !l.day_done
            && !l.ready_to_claim()
            && l.stage().is_some_and(|s| !locked.contains_key(&s.group_id))
    })
}

/// The evolution stages watching cannot move for this account, by reward
/// group id, each with the badge it needs first. A line whose first form is
/// not held is locked from its current stage on (Haunter needs Gastly), and
/// every stage after the current one waits on the stage before it (Gengar
/// needs Haunter). Twitch reports all of them in progress with their
/// preconditions met, so this is what keeps Autopilot and the drops lip from
/// chasing one forever. A line whose base is unknown is left to Twitch. Pure.
pub(crate) fn locked_from(campaigns: &[DropCampaign], groups: &[TrackGroup], badges: &BadgeIndex) -> HashMap<String, String> {
    let board = build_board(campaigns, groups, &HashMap::new(), badges, 0);
    let mut out = HashMap::new();
    for lane in board.tracks.iter().flat_map(|t| &t.lanes) {
        let Some(current) = lane.current else { continue };
        for (i, stage) in lane.stages.iter().enumerate().skip(current) {
            let needs = if i == current {
                match &lane.blocked_by {
                    Some(base) => base.clone(),
                    None => continue,
                }
            } else {
                lane.stages[i - 1].title.clone()
            };
            out.insert(stage.group_id.clone(), needs);
        }
    }
    out
}

/// How long the badge copy behind `locked_stages` is reused.
const LOCKED_BADGES_SECS: u64 = 120;

static LOCKED_BADGES: Lazy<Mutex<Option<(Instant, BadgeIndex)>>> = Lazy::new(|| Mutex::new(None));

/// `locked_from` for the signed-in Drops account, from the second drops list
/// as last read (no Twitch request of its own; a stage's unknown base is looked
/// up on badgebase, see `badge_index`). Empty when nothing is evolving.
pub async fn locked_stages(app: &crate::rt::AppHandle) -> HashMap<String, String> {
    let groups = crate::services::reward_drops::track_groups();
    if !groups.iter().any(|g| g.lane.is_some()) {
        return HashMap::new();
    }
    let campaigns = crate::services::reward_drops::cached();
    let badges = locks_index(app, &campaigns, &groups).await;
    locked_from(&campaigns, &groups, &badges)
}

/// The badge copy the locks read, reused for `LOCKED_BADGES_SECS`.
async fn locks_index(app: &crate::rt::AppHandle, campaigns: &[DropCampaign], groups: &[TrackGroup]) -> BadgeIndex {
    let fresh = LOCKED_BADGES
        .lock()
        .ok()
        .and_then(|c| c.as_ref().filter(|(at, _)| at.elapsed().as_secs() < LOCKED_BADGES_SECS).map(|(_, b)| b.clone()));
    if let Some(b) = fresh {
        return b;
    }
    let b = badge_index(app, campaigns, groups).await;
    if let Ok(mut c) = LOCKED_BADGES.lock() {
        *c = Some((Instant::now(), b.clone()));
    }
    b
}

/// Each badge title's start-by date, from every catalogue badge's window end
/// by title. Two badges can share a name (an earlier year's event), so a date
/// stands only when every badge of that name has one, the latest of them. Pure.
pub(crate) fn start_by_of(windows: impl Iterator<Item = (String, Option<i64>)>) -> HashMap<String, i64> {
    let mut out: HashMap<String, i64> = HashMap::new();
    let mut unknown: HashSet<String> = HashSet::new();
    for (key, end) in windows {
        match end {
            Some(end) => {
                let at = out.entry(key).or_insert(end);
                *at = (*at).max(end);
            }
            None => {
                unknown.insert(key);
            }
        }
    }
    out.retain(|key, _| !unknown.contains(key));
    out
}

/// The end of a badge's own window, from the campaign dates on its copy
/// (`ends_utc`, strict RFC 3339). None when the copy names no end.
fn window_end(enrichment: Option<&Value>) -> Option<i64> {
    let runs = crate::services::badge_window::campaign_runs(enrichment)?;
    runs.iter().map(|r| r.end_ms).collect::<Option<Vec<i64>>>()?.into_iter().max()
}

/// The second-list tiers this account can no longer start, by drop id, with
/// the moment starting closed. Twitch keeps a tier open past the time its
/// badge could be begun, for viewers who began in time: the Night Out unlock
/// runs to Nov 23, but only with a ball from the sub that ended Oct 24 and a
/// day of unlocking by then, and Twitch reports it in progress with its
/// preconditions met to everyone. So a tier is closed when this account has
/// none of it yet (no minutes, no day, nothing claimed), holds no unopened
/// ball for it, and every badge it gives is one the account lacks whose own
/// window ended more than a day before the Twitch campaign does. A badge whose
/// window is unknown is left to Twitch. Pure.
pub(crate) fn closed_to_new_starts(campaigns: &[DropCampaign], badges: &BadgeIndex, now_ms: i64) -> HashMap<String, i64> {
    let mut out = HashMap::new();
    for c in campaigns {
        out.extend(closed_in(c, badges, now_ms));
    }
    out
}

/// A badge's window that ends within this long of its Twitch campaign's own
/// end is the same window read a little differently (badgebase's dates have
/// been 12 hours early), or an extension the copy has not caught up with.
const SAME_WINDOW_MS: i64 = 24 * 60 * 60 * 1000;

fn closed_in(c: &DropCampaign, badges: &BadgeIndex, now_ms: i64) -> HashMap<String, i64> {
    let mut out = HashMap::new();
    let campaign_end = c.end_at.timestamp_millis();
    for d in &c.time_based_drops {
        // A held ball can still be opened, whatever Twitch's dates say.
        if d.required_subs > 0 || d.holds_container {
            continue;
        }
        let started = d.progress.as_ref().is_some_and(|p| {
            p.is_claimed
                || p.current_minutes_watched > 0
                || p.twitch_progress.as_ref().is_some_and(|t| t.days_done > 0 || t.ready_to_claim)
        });
        if started {
            continue;
        }
        // What the tier gives: the pool behind a container, else the reward.
        let rewards: Vec<String> = d
            .benefit_edges
            .iter()
            .filter(|b| b.distribution_type.as_deref() != Some("POOL"))
            .map(|b| badge_key(&b.name))
            .collect();
        if rewards.is_empty() {
            continue;
        }
        let mut closed_at: Option<i64> = None;
        for key in &rewards {
            let owned = badges.by_title.get(key).is_some_and(|(_, _, owned)| *owned);
            match badges.start_by.get(key) {
                Some(&end) if !owned && end < now_ms && end + SAME_WINDOW_MS < campaign_end => {
                    closed_at = Some(closed_at.map_or(end, |c| c.max(end)))
                }
                _ => {
                    closed_at = None;
                    break;
                }
            }
        }
        if let Some(at) = closed_at {
            out.insert(d.id.clone(), at);
        }
    }
    out
}

/// What a tier closed to new starts shows: "Could only be started until Oct 24".
pub fn closed_words(start_by_ms: i64) -> String {
    use chrono::Datelike;
    match chrono::DateTime::<chrono::Utc>::from_timestamp_millis(start_by_ms) {
        Some(at) => i18n::t_args(
            "rs-evolution-closed-until",
            &[
                ("month", FluentValue::from(at.month())),
                ("day", FluentValue::from(at.day())),
            ],
        ),
        None => i18n::t("rs-evolution-closed-anymore"),
    }
}

/// `closed_to_new_starts` for the signed-in Drops account, from the second
/// drops list as last read, in words, by drop id.
pub async fn closed_tiers(app: &crate::rt::AppHandle) -> HashMap<String, String> {
    let campaigns = crate::services::reward_drops::cached();
    if campaigns.is_empty() {
        return HashMap::new();
    }
    let groups = crate::services::reward_drops::track_groups();
    let badges = locks_index(app, &campaigns, &groups).await;
    closed_to_new_starts(&campaigns, &badges, chrono::Utc::now().timestamp_millis())
        .into_iter()
        .map(|(id, at)| (id, closed_words(at)))
        .collect()
}

/// What Autopilot is told it cannot earn (`evolution_locked`): the evolution
/// stages, with the badge each needs first, and the tiers closed to new
/// starts, with their words. An Autopilot that knows only stages skips the
/// stages and ignores the rest.
pub async fn autopilot_locked(app: &crate::rt::AppHandle) -> HashMap<String, String> {
    let groups = crate::services::reward_drops::track_groups();
    let mut locked = HashMap::new();
    if groups.iter().any(|g| g.lane.is_some()) {
        let campaigns = crate::services::reward_drops::cached();
        let badges = locks_index(app, &campaigns, &groups).await;
        locked = locked_from(&campaigns, &groups, &badges);
        for (id, why) in unconfirmed_from(&campaigns, &groups, &badges) {
            locked.entry(id).or_insert(why);
        }
    }
    with_closed(locked, closed_tiers(app).await)
}

/// What Autopilot is told a line with an unconfirmed base badge needs.
pub const UNCONFIRMED_WORDS: &str = "base badge";

/// The evolution stages of every line whose first form this install cannot
/// confirm is held (the badge copy names no base for its first stage), by
/// reward group id. Autopilot evolves a line, in Auto too, only when the
/// first form is known held and the line is equipped: a line it cannot
/// confirm is never equipped or worked, where the board and the Drops page
/// leave it to Twitch. A line past its first stage evolves from the stage
/// before, which is held. Pure.
pub(crate) fn unconfirmed_from(campaigns: &[DropCampaign], groups: &[TrackGroup], badges: &BadgeIndex) -> HashMap<String, String> {
    let board = build_board(campaigns, groups, &HashMap::new(), badges, 0);
    let mut out = HashMap::new();
    for lane in board.tracks.iter().flat_map(|t| &t.lanes) {
        if lane.current != Some(0) || lane.base.is_some() || lane.open == Some(true) {
            continue;
        }
        for stage in &lane.stages {
            out.insert(stage.group_id.clone(), UNCONFIRMED_WORDS.to_string());
        }
    }
    out
}

/// `locked` with the tiers closed to new starts added in words. Pure.
pub(crate) fn with_closed(mut locked: HashMap<String, String>, closed: HashMap<String, String>) -> HashMap<String, String> {
    for (id, words) in closed {
        locked.entry(id).or_insert(words);
    }
    locked
}

/// What a reward Twitch holds until its campaign's other rewards are earned
/// says it needs.
pub const OTHER_REWARDS_WORDS: &str = "Needs the other rewards first";

/// The out-of-reach map every surface reads holds the words each reward
/// shows; the evolution stages, by badge (`locked_stages`), turned into them.
pub(crate) fn stage_words(stages: HashMap<String, String>) -> HashMap<String, String> {
    stages.into_iter().map(|(id, needs)| (id, locked_words(&needs))).collect()
}

/// `locked` with every second-list tier Twitch holds behind its campaign's
/// other rewards (`reward_drops::held_back`, the Golden Iguana) added; an
/// evolution stage keeps its own words. Pure.
pub(crate) fn with_held_back(mut locked: HashMap<String, String>, campaigns: &[DropCampaign]) -> HashMap<String, String> {
    for id in crate::services::reward_drops::held_back(campaigns) {
        locked.entry(id).or_insert_with(|| i18n::t("rs-evolution-needs-other-rewards"));
    }
    locked
}

/// What a chained reward says it needs: the one earlier reward by name, or
/// the earlier rewards when more than one is unclaimed.
pub fn needs_first_words(unclaimed: &[String]) -> String {
    match unclaimed {
        [one] => i18n::t_args("rs-evolution-needs-one-first", &[("name", FluentValue::from(one.as_str()))]),
        _ => i18n::t("rs-evolution-needs-earlier-rewards"),
    }
}

/// The unclaimed drops of `c` that `d` needs claimed first
/// (`preconditionDrops`), by reward name. A precondition the campaign does not
/// list is left to Twitch. Pure.
pub(crate) fn unclaimed_preconditions(c: &DropCampaign, pre: &[String], claimed: impl Fn(&TimeBasedDrop) -> bool) -> Vec<String> {
    pre.iter()
        .filter_map(|p| c.time_based_drops.iter().find(|x| &x.id == p))
        .filter(|x| !claimed(x))
        .map(|x| {
            x.benefit_edges
                .first()
                .map(|b| b.name.clone())
                .filter(|n| !n.is_empty())
                .unwrap_or_else(|| x.name.clone())
        })
        .collect()
}

/// `locked` with every standard-campaign drop whose earlier drops
/// (`preconditionDrops`) are not all claimed added: Twitch counts it only
/// after they are, so until then it is out of reach. `also_claimed`: drop ids
/// known claimed from a fresher read than the campaigns' own progress. Pure.
pub(crate) fn with_chains(
    mut locked: HashMap<String, String>,
    campaigns: &[DropCampaign],
    also_claimed: &HashSet<String>,
) -> HashMap<String, String> {
    let claimed = |d: &TimeBasedDrop| also_claimed.contains(&d.id) || d.progress.as_ref().is_some_and(|p| p.is_claimed);
    for c in campaigns {
        for d in c.time_based_drops.iter().filter(|d| !d.precondition_drops.is_empty() && !claimed(d)) {
            let unclaimed = unclaimed_preconditions(c, &d.precondition_drops, claimed);
            if !unclaimed.is_empty() {
                locked.entry(d.id.clone()).or_insert_with(|| needs_first_words(&unclaimed));
            }
        }
    }
    locked
}

/// Every reward watching cannot earn yet, by drop id, with the words it
/// shows: the evolution stages (`locked_stages`), the tiers Twitch holds
/// behind their campaign's other rewards and the tiers closed to new starts
/// (`closed_tiers`). Chained standard drops are added by the caller from its
/// campaign list (`with_chains`). Autopilot hears the stages and the closed
/// tiers (`autopilot_locked`); it skips held-back tiers itself, from the same
/// Twitch flag.
pub async fn locked_rewards(app: &crate::rt::AppHandle) -> HashMap<String, String> {
    let stages = stage_words(locked_stages(app).await);
    let locked = with_held_back(stages, &crate::services::reward_drops::cached());
    with_closed(locked, closed_tiers(app).await)
}

/// The words a locked evolution stage shows: "Needs the Gastly badge first".
pub fn locked_words(needs: &str) -> String {
    if needs == UNCONFIRMED_WORDS || needs == i18n::t("rs-evolution-first-form") {
        return i18n::t("rs-evolution-needs-first-form");
    }
    i18n::t_args("rs-evolution-needs-badge-first", &[("name", FluentValue::from(needs))])
}

/// A line's stages in evolution order, as indices into `titles` (Twitch's
/// order): each comes after the stage it evolves from. A stage whose base is
/// unknown, or outside the lane, keeps its place in Twitch's order. Pure.
pub(crate) fn evolution_order(titles: &[String], base_of: impl Fn(&str) -> Option<String>) -> Vec<usize> {
    let keys: Vec<String> = titles.iter().map(|t| badge_key(t)).collect();
    let bases: Vec<Option<String>> = titles.iter().map(|t| base_of(t).map(|b| badge_key(&b))).collect();
    let mut placed = vec![false; titles.len()];
    let mut order = Vec::with_capacity(titles.len());
    while order.len() < titles.len() {
        // A stage waits while the stage it evolves from is still to be placed.
        let waits = |i: usize| {
            bases[i]
                .as_ref()
                .is_some_and(|b| (0..titles.len()).any(|j| j != i && !placed[j] && keys[j] == *b))
        };
        let Some(next) = (0..titles.len())
            .find(|&i| !placed[i] && !waits(i))
            .or_else(|| (0..titles.len()).find(|&i| !placed[i]))
        else {
            break;
        };
        placed[next] = true;
        order.push(next);
    }
    order
}

/// The one base in a line its badge copy leaves out, worked out from the rest:
/// Prinplup evolves from Piplup, which is no stage of the line, so Empoleon
/// evolves from Prinplup. As (title, base). Nothing where the line's start is
/// unknown or more than one base is missing. Pure.
pub(crate) fn inferred_bases(
    campaigns: &[DropCampaign],
    groups: &[TrackGroup],
    base_of: impl Fn(&str) -> Option<String>,
) -> Vec<(String, String)> {
    let titles: HashMap<&str, String> = campaigns
        .iter()
        .flat_map(|c| c.time_based_drops.iter())
        .map(|d| (d.id.as_str(), stage_title(d)))
        .collect();
    let mut lines: HashMap<(&str, &str), Vec<&String>> = HashMap::new();
    for g in groups {
        if let (Some(lane), Some(title)) = (g.lane.as_deref(), titles.get(g.group_id.as_str())) {
            lines.entry((g.track.as_str(), lane)).or_default().push(title);
        }
    }
    lines
        .into_values()
        .filter_map(|stages| {
            let keys: HashSet<String> = stages.iter().map(|t| badge_key(t)).collect();
            let bases: HashSet<String> = stages.iter().filter_map(|t| base_of(t)).map(|b| badge_key(&b)).collect();
            let mut missing = stages.iter().filter(|t| base_of(t).is_none());
            let (Some(title), None) = (missing.next(), missing.next()) else { return None };
            if bases.is_subset(&keys) || bases.contains(&badge_key(title)) {
                return None;
            }
            let mut last = stages.iter().filter(|t| *t != title && !bases.contains(&badge_key(t)));
            match (last.next(), last.next()) {
                (Some(base), None) => Some((title.to_string(), base.to_string())),
                _ => None,
            }
        })
        .collect()
}

/// Infers a lane's base badge from a non-UUID `lane_id` (e.g. `lane-psyduck`)
/// when badge metadata has not published `evolves_from` yet. Matches only when
/// a delimiter-bounded token in `lane_id` uniquely matches a badge reward from
/// a sibling campaign's reward pool (`pool_rewards`, e.g. the event's Poké Ball
/// or Great Ball drops, excluding the lane's own stages and opaque UUIDs). Pure.
fn inferred_lane_base(
    lane_id: &str,
    lane_stage_keys: &HashSet<String>,
    campaigns: &[DropCampaign],
) -> Option<String> {
    let tokens: Vec<String> = lane_id
        .split(|c: char| !c.is_ascii_alphanumeric())
        .map(badge_key)
        .filter(|t| {
            t.len() >= 3
                && !matches!(t.as_str(), "lane" | "track" | "pokemon" | "badge" | "evo" | "evolution")
                && !t.chars().all(|c| c.is_ascii_hexdigit())
        })
        .collect();
    if tokens.is_empty() {
        return None;
    }
    let mut candidates: HashMap<String, String> = HashMap::new();
    for c in campaigns {
        for d in &c.time_based_drops {
            for r in &d.pool_rewards {
                let key = badge_key(&r.name);
                if !key.is_empty() && !lane_stage_keys.contains(&key) {
                    candidates.entry(key).or_insert_with(|| r.name.clone());
                }
            }
        }
    }
    let mut matched: Option<String> = None;
    for token in tokens {
        if let Some(title) = candidates.get(&token) {
            match &matched {
                None => matched = Some(title.clone()),
                Some(prev) if badge_key(prev) == token => {}
                Some(_) => return None, // ambiguous match across multiple badges
            }
        }
    }
    matched
}

/// The badge a stage awards, by its reward's name.
fn stage_title(drop: &TimeBasedDrop) -> String {
    drop.benefit_edges
        .first()
        .map(|b| b.name.clone())
        .filter(|n| !n.is_empty())
        .unwrap_or_else(|| drop.name.clone())
}

fn stage(drop: &TimeBasedDrop, badges: &BadgeIndex) -> EvolutionStage {
    let reward = drop.benefit_edges.first();
    let title = stage_title(drop);
    let held = badges.badge(&title);
    let progress = drop.progress.as_ref();
    let twitch = progress.and_then(|p| p.twitch_progress.as_ref());
    let earned = held.as_ref().is_some_and(|b| b.owned) || progress.is_some_and(|p| p.is_claimed);
    let ready_to_claim = !earned && twitch.is_some_and(|t| t.ready_to_claim);
    EvolutionStage {
        group_id: drop.id.clone(),
        image_url: held
            .map(|b| b.image_url)
            .filter(|u| !u.is_empty())
            .or_else(|| reward.map(|b| b.image_url.clone()))
            .unwrap_or_default(),
        title,
        earned,
        days_done: twitch.map(|t| t.days_done).unwrap_or(0).min(drop.required_days.max(1)),
        total_days: drop.required_days.max(1),
        ready_to_claim,
        instance_id: progress.filter(|_| ready_to_claim).and_then(|p| p.drop_instance_id.clone()),
        claim_label: crate::services::drop_words::claim_label(drop).to_string(),
    }
}

/// The catalogue badges of every evolution stage whose base the badge copy
/// does not name yet, one per stage title. A stage the catalogue does not list
/// cannot be looked up and is left out. Pure.
pub(crate) fn stages_without_base<'a>(
    campaigns: &[DropCampaign],
    groups: &[TrackGroup],
    badges: &BadgeIndex,
    catalogue: &'a [CatalogueBadge],
) -> Vec<&'a CatalogueBadge> {
    let lane_groups: HashSet<&str> =
        groups.iter().filter(|g| g.lane.is_some()).map(|g| g.group_id.as_str()).collect();
    let mut wanted: HashSet<String> = campaigns
        .iter()
        .flat_map(|c| c.time_based_drops.iter())
        .filter(|d| lane_groups.contains(d.id.as_str()))
        .map(|d| badge_key(&stage_title(d)))
        .filter(|k| !badges.base_of.contains_key(k))
        .collect();
    catalogue.iter().filter(|b| wanted.remove(&badge_key(&b.title))).collect()
}

/// When each badge's base was last looked up, so a page that names none, or
/// does not answer, is asked again only after `BASE_LOOKUP_RETRY_SECS`.
static BASE_LOOKUPS: Lazy<Mutex<HashMap<String, Instant>>> = Lazy::new(|| Mutex::new(HashMap::new()));
const BASE_LOOKUP_RETRY_SECS: u64 = 60 * 60;
/// The board and Autopilot's settings push wait at most this long for them.
const BASE_LOOKUP_DEADLINE: Duration = Duration::from_secs(15);

/// Looks up what each of `stages` evolves from (`learn_evolves_from`), all at
/// once, the ones not tried lately. True when at least one was learned.
async fn learn_bases(stages: Vec<CatalogueBadge>) -> bool {
    let due: Vec<CatalogueBadge> = {
        let Ok(mut tried) = BASE_LOOKUPS.lock() else { return false };
        stages
            .into_iter()
            .filter(|b| {
                let fresh = tried.get(&b.key()).is_some_and(|at| at.elapsed().as_secs() < BASE_LOOKUP_RETRY_SECS);
                if !fresh {
                    tried.insert(b.key(), Instant::now());
                }
                !fresh
            })
            .collect()
    };
    if due.is_empty() {
        return false;
    }
    let lookups = due
        .iter()
        .map(|b| crate::commands::badge_metadata::learn_evolves_from(&b.set_id, &b.version));
    match tokio::time::timeout(BASE_LOOKUP_DEADLINE, futures::future::join_all(lookups)).await {
        Ok(found) => {
            let learned: Vec<String> = due
                .iter()
                .zip(found)
                .filter_map(|(b, base)| base.map(|base| format!("{} from {}", b.title, base)))
                .collect();
            if !learned.is_empty() {
                info!("[Evolution] learned what evolves from what: {}", learned.join(", "));
            }
            !learned.is_empty()
        }
        Err(_) => {
            warn!("[Evolution] looking up {} evolution bases took too long", due.len());
            // Whatever answered in time is already kept; read it back.
            true
        }
    }
}

/// The global badges the board reads, with what this account holds. A stage
/// whose base the badge copy does not name is looked up first, since an
/// unknown base leaves the line open to Autopilot and Missing badges.
async fn badge_index(app: &crate::rt::AppHandle, campaigns: &[DropCampaign], groups: &[TrackGroup]) -> BadgeIndex {
    let owned: HashSet<String> = crate::services::badge_standing::get_standing(app, false)
        .await
        .owned
        .into_iter()
        .collect();
    let catalogue = std::sync::Arc::new(crate::services::badge_standing::load_catalogue().await);
    let mut index = index_of(owned.clone(), catalogue.clone()).await;
    let missing: Vec<CatalogueBadge> =
        stages_without_base(campaigns, groups, &index, &catalogue).into_iter().cloned().collect();
    if !missing.is_empty() && learn_bases(missing).await {
        index = index_of(owned, catalogue).await;
    }
    for (title, base) in inferred_bases(campaigns, groups, |t| index.base_of.get(&badge_key(t)).cloned()) {
        index.base_of.insert(badge_key(&title), base);
    }
    index
}

async fn index_of(owned: HashSet<String>, catalogue: std::sync::Arc<Vec<CatalogueBadge>>) -> BadgeIndex {
    tokio::task::spawn_blocking(move || {
        let metadata = crate::services::badge_standing::load_metadata(&catalogue);
        let mut index = BadgeIndex::default();
        index.start_by = start_by_of(catalogue.iter().map(|b| {
            let end = metadata.get(&b.key()).and_then(|meta| window_end(meta.enrichment.as_ref()));
            (badge_key(&b.title), end)
        }));
        for b in catalogue.iter() {
            let key = badge_key(&b.title);
            let held = owned.contains(&b.key());
            let entry = index
                .by_title
                .entry(key.clone())
                .or_insert_with(|| (b.title.clone(), b.image_url.clone(), false));
            entry.2 |= held;
            if let Some(meta) = metadata.get(&b.key()) {
                if let Some(base) =
                    crate::services::badge_earn::evolves_from(meta.enrichment.as_ref(), meta.more_info.as_deref())
                {
                    index.base_of.insert(key, base);
                }
            }
        }
        index
    })
    .await
    .unwrap_or_default()
}

/// Each evolved badge's title to the title it evolves from. Autopilot orders a
/// line's stages by it, as the board does, since it has no badge copy of its own.
pub(crate) async fn evolution_bases() -> HashMap<String, String> {
    let catalogue = crate::services::badge_standing::load_catalogue().await;
    let mut bases: HashMap<String, String> = tokio::task::spawn_blocking(move || {
        let metadata = crate::services::badge_standing::load_metadata(&catalogue);
        catalogue
            .iter()
            .filter_map(|b| {
                let meta = metadata.get(&b.key())?;
                let base =
                    crate::services::badge_earn::evolves_from(meta.enrichment.as_ref(), meta.more_info.as_deref())?;
                Some((b.title.clone(), base))
            })
            .collect()
    })
    .await
    .unwrap_or_default();
    let inferred = inferred_bases(
        &crate::services::reward_drops::cached(),
        &crate::services::reward_drops::track_groups(),
        |t| bases.iter().find(|(title, _)| badge_key(title) == badge_key(t)).map(|(_, base)| base.clone()),
    );
    bases.extend(inferred);
    bases
}

fn cached_selections(tracks: &[String]) -> Option<HashMap<String, String>> {
    let epoch = crate::services::drops_auth_service::DropsAuthService::token_epoch();
    let guard = SELECTIONS.lock().ok()?;
    let (cached_epoch, at, map) = guard.as_ref()?;
    (*cached_epoch == epoch && at.elapsed().as_secs() < SELECTIONS_SECS).then(|| {
        map.iter().filter(|(t, _)| tracks.contains(t)).map(|(t, l)| (t.clone(), l.clone())).collect()
    })
}

/// The lane equipped on each track, by track id.
async fn selections(
    service: &crate::services::drops_service::DropsService,
    tracks: &[String],
    force: bool,
) -> Result<HashMap<String, String>> {
    let epoch = crate::services::drops_auth_service::DropsAuthService::token_epoch();
    if !force {
        if let Some(map) = cached_selections(tracks) {
            return Ok(map);
        }
    }
    let answer = service
        .post_gql(json!({ "query": SELECTIONS_QUERY, "variables": { "tracks": tracks } }))
        .await?;
    let list = answer
        .pointer("/data/trackSelections")
        .and_then(Value::as_array)
        .ok_or_else(|| anyhow!("no trackSelections in the answer: {}", answer["errors"]))?;
    let map: HashMap<String, String> = list
        .iter()
        .filter_map(|s| Some((s["track"].as_str()?.to_string(), s["lane"].as_str()?.to_string())))
        .collect();
    if crate::services::drops_auth_service::DropsAuthService::token_epoch() == epoch {
        if let Ok(mut c) = SELECTIONS.lock() {
            *c = Some((epoch, Instant::now(), map.clone()));
        }
    }
    Ok(map)
}

/// The board for the signed-in Drops account. Empty when nothing can be
/// evolved right now or there is no Drops sign-in, so a surface can hide.
/// When `include_closed` is true (Drops Center game detail), campaigns hidden
/// from the top-level Badges banner via `Settings::evolution_closed` stay visible.
pub async fn board(app: &crate::rt::AppHandle, force: bool, include_closed: bool) -> EvolutionBoard {
    board_within(app, if force { 0 } else { CAMPAIGNS_SECS }, force, include_closed).await
}

/// The board from a drops list at most `list_secs` old, with the equipped
/// lines asked again when `ask_equipped`.
async fn board_within(
    app: &crate::rt::AppHandle,
    list_secs: u64,
    ask_equipped: bool,
    include_closed: bool,
) -> EvolutionBoard {
    use tauri::Manager;
    let Some(state) = app.try_state::<crate::models::settings::AppState>() else {
        return EvolutionBoard::default();
    };
    let (campaigns, groups, selected) = {
        let service = state.drops_service.lock().await;
        let campaigns = match service.reward_campaigns(list_secs).await {
            Ok(c) => c,
            Err(e) => {
                debug!("[Evolution] no second drops list: {}", e);
                return EvolutionBoard::default();
            }
        };
        let groups = crate::services::reward_drops::track_groups();
        let mut tracks: Vec<String> = Vec::new();
        for g in groups.iter().filter(|g| g.lane.is_some()) {
            if !tracks.contains(&g.track) {
                tracks.push(g.track.clone());
            }
        }
        if tracks.is_empty() {
            return EvolutionBoard::default();
        }
        let selected = match selections(&service, &tracks, ask_equipped).await {
            Ok(s) => s,
            Err(e) => {
                warn!("[Evolution] could not read the equipped lanes: {}", e);
                HashMap::new()
            }
        };
        (campaigns, groups, selected)
    };
    let badges = badge_index(app, &campaigns, &groups).await;
    let built = build_board(&campaigns, &groups, &selected, &badges, chrono::Utc::now().timestamp_millis());
    if include_closed {
        built
    } else {
        let closed = state.settings.lock().map(|s| s.evolution_closed.clone()).unwrap_or_default();
        without_closed(built, &closed)
    }
}

/// The board less the campaigns the viewer closed (`Settings::evolution_closed`).
/// Keyed by campaign, so the next evolution event shows again. Pure.
pub(crate) fn without_closed(mut board: EvolutionBoard, closed: &[String]) -> EvolutionBoard {
    board.tracks.retain(|t| !closed.contains(&t.campaign_id));
    board
}

/// Close or bring back one campaign in the closed list. False when nothing changed.
pub(crate) fn set_closed(list: &mut Vec<String>, campaign_id: &str, closed: bool) -> bool {
    let has = list.iter().any(|c| c == campaign_id);
    match (closed, has) {
        (true, false) if !campaign_id.is_empty() => {
            list.push(campaign_id.to_string());
            true
        }
        (false, true) => {
            list.retain(|c| c != campaign_id);
            true
        }
        _ => false,
    }
}

/// How old the drops list may be while another line waits for its turn.
const SWAP_LIST_SECS: u64 = 120;
const SWAP_RETRY_SECS: u64 = 600;

static SWAPPING: Lazy<tokio::sync::Mutex<Option<Instant>>> = Lazy::new(|| tokio::sync::Mutex::new(None));

/// Moves each track on to the next line once the equipped one has its day
/// (`next_up`). Called each minute a stream earns here and while a drops
/// plugin runs; asks Twitch only while another line could take a turn.
pub async fn keep_swapping(app: &crate::rt::AppHandle) {
    use tauri::Manager;
    let Ok(mut refused_at) = SWAPPING.try_lock() else { return };
    if refused_at.is_some_and(|at| at.elapsed().as_secs() < SWAP_RETRY_SECS) {
        return;
    }
    let Some(state) = app.try_state::<crate::models::settings::AppState>() else { return };
    let picks = || state.settings.lock().ok().filter(|s| s.evolution_auto_swap).map(|s| s.evolution_home.clone());
    if picks().is_none() {
        return;
    }
    let known = board(app, false, true).await;
    if known.tracks.is_empty() {
        return;
    }
    let locked = autopilot_locked(app).await;
    if !known.tracks.iter().any(|t| waiting_lines(t, &locked).next().is_some()) {
        return;
    }
    // A line picked on twitch.tv counts as the viewer's until one is picked here.
    for track in &known.tracks {
        let picked_here = picks().is_some_and(|homes| homes.contains_key(&track.track_id));
        if let Some(lane) = track.lanes.iter().find(|l| !picked_here && l.equipped && l.current.is_some()) {
            crate::commands::settings::set_evolution_home(app, &track.track_id, &lane.lane_id);
        }
    }
    let seen = board_within(app, SWAP_LIST_SECS, false, true).await;
    let Some(homes) = picks() else { return };
    let home = |t: &EvolutionTrack| homes.get(&t.track_id).map(String::as_str);
    if !seen.tracks.iter().any(|t| next_up(t, home(t), &locked).is_some()) {
        return;
    }
    // The viewer, another device or Autopilot may have changed lines since.
    let now = board_within(app, SWAP_LIST_SECS, true, true).await;
    for track in &now.tracks {
        let Some(next) = next_up(track, home(track), &locked) else { continue };
        match equip(app, &track.track_id, &next.lane_id).await {
            Ok(()) => info!(
                "[Evolution] today's minutes are in, now evolving into {}",
                next.stage().map(|s| s.title.as_str()).unwrap_or_default()
            ),
            Err(_) => *refused_at = Some(Instant::now()),
        }
    }
}

/// Equip `lane` on `track`, as twitch.tv's Drops panel does. Errors are in words.
pub async fn equip(app: &crate::rt::AppHandle, track: &str, lane: &str) -> Result<(), String> {
    use tauri::{Emitter, Manager};
    let state = app
        .try_state::<crate::models::settings::AppState>()
        .ok_or_else(|| i18n::t("rs-evolution-drops-starting"))?;
    let answer = {
        let service = state.drops_service.lock().await;
        service
            .post_gql(json!({
                "query": SET_SELECTION_MUTATION,
                "variables": { "input": { "track": track, "lane": lane } }
            }))
            .await
            .map_err(|e| {
                warn!("[Evolution] equip failed: {}", e);
                i18n::t("rs-evolution-could-not-reach-twitch")
            })?
    };
    if answer["errors"].as_array().is_some_and(|e| !e.is_empty()) || answer["data"]["setTrackSelection"].is_null() {
        warn!("[Evolution] equip refused: {}", answer["errors"]);
        return Err(i18n::t("rs-evolution-twitch-refused"));
    }
    let code = &answer["data"]["setTrackSelection"]["error"];
    if !code.is_null() {
        warn!("[Evolution] equip refused with {}", code);
        return Err(i18n::t("rs-evolution-twitch-refused-pokemon"));
    }
    let epoch = crate::services::drops_auth_service::DropsAuthService::token_epoch();
    if let Ok(mut c) = SELECTIONS.lock() {
        let slot = c.get_or_insert_with(|| (epoch, Instant::now(), HashMap::new()));
        if slot.0 != epoch {
            *slot = (epoch, Instant::now(), HashMap::new());
        }
        slot.2.insert(track.to_string(), lane.to_string());
    }
    let _ = app.emit("badge-standing-changed", ());
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use chrono::{DateTime, Utc};

    const TRACK: &str = "pokemon#t";

    fn at(iso: &str) -> DateTime<Utc> {
        DateTime::parse_from_rfc3339(iso).unwrap().with_timezone(&Utc)
    }

    fn group(id: &str, lane: Option<&str>) -> TrackGroup {
        TrackGroup {
            campaign_id: "evo".into(),
            campaign_name: "Pokemon Evolutions".into(),
            start_at: at("2026-10-16T17:00:00Z"),
            end_at: at("2027-01-30T22:59:59.999Z"),
            group_id: id.into(),
            track: if lane.is_some() { TRACK.into() } else { "balls#b".into() },
            lane: lane.map(str::to_string),
            open: None,
        }
    }

    /// One stage as `reward_drops` builds it: 20 minutes on 3 days.
    fn stage_drop(id: &str, reward: &str, progress: Value) -> Value {
        json!({ "id": id, "name": reward, "required_minutes_watched": 60, "required_days": 3,
                "benefit_edges": [{ "id": format!("r-{reward}"), "name": reward, "image_url": format!("https://art/{reward}.png") }],
                "progress": progress })
    }

    fn progress(id: &str, days: u32, today: u32, ready: bool, claimed: bool) -> Value {
        json!({ "campaign_id": "evo", "drop_id": id, "current_minutes_watched": days * 20 + today,
                "required_minutes_watched": 60, "is_claimed": claimed, "last_updated": "2026-10-21T12:00:00Z",
                "drop_instance_id": if ready { Some(format!("u#evo#{id}")) } else { None },
                "twitch_progress": { "days_done": days, "minutes_today": today, "window_expires_at": null,
                                     "accruing": false, "subs_done": 0, "ready_to_claim": ready, "earned": null } })
    }

    fn campaign(drops: Vec<Value>) -> DropCampaign {
        serde_json::from_value(json!({
            "id": "evo", "name": "Pokemon Evolutions", "game_id": "twitch-rewards-pokemon", "game_name": "Pokemon",
            "description": "", "image_url": "", "start_at": "2026-10-16T17:00:00Z", "end_at": "2027-01-30T22:59:59.999Z",
            "time_based_drops": drops
        }))
        .unwrap()
    }

    fn index(owned: &[&str]) -> BadgeIndex {
        let mut i = BadgeIndex::default();
        for t in ["Gastly", "Haunter", "Gengar", "Pichu", "Pikachu"] {
            i.by_title.insert(badge_key(t), (t.into(), format!("https://cdn/{t}"), owned.contains(&t)));
        }
        i.base_of.insert(badge_key("Haunter"), "Gastly".into());
        i.base_of.insert(badge_key("Gengar"), "Haunter".into());
        i.base_of.insert(badge_key("Pikachu"), "Pichu".into());
        i
    }

    fn board_for(owned: &[&str], selected: Option<&str>, haunter: Value) -> EvolutionBoard {
        let campaigns = vec![campaign(vec![
            stage_drop("g-haunter", "Haunter", haunter),
            stage_drop("g-gengar", "Gengar", Value::Null),
            stage_drop("g-pikachu", "Pikachu", Value::Null),
            stage_drop("g-ball", "Pokémon Night Out Themed Poke Ball", Value::Null),
        ])];
        let groups = vec![
            group("g-haunter", Some("lane-gastly")),
            group("g-gengar", Some("lane-gastly")),
            group("g-pikachu", Some("lane-pichu")),
            group("g-ball", None),
        ];
        let mut selections = HashMap::new();
        if let Some(lane) = selected {
            selections.insert(TRACK.to_string(), lane.to_string());
        }
        build_board(&campaigns, &groups, &selections, &index(owned), at("2026-10-21T12:00:00Z").timestamp_millis())
    }

    #[test]
    fn lanes_are_lines_and_the_balls_are_left_out() {
        let b = board_for(&["Gastly"], None, Value::Null);
        assert_eq!(b.tracks.len(), 1);
        let t = &b.tracks[0];
        assert_eq!(t.equipped_lane, None);
        assert_eq!(t.ends_ms, at("2027-01-30T22:59:59.999Z").timestamp_millis());
        let lanes: Vec<(&str, Vec<&str>)> = t
            .lanes
            .iter()
            .map(|l| (l.lane_id.as_str(), l.stages.iter().map(|s| s.title.as_str()).collect()))
            .collect();
        assert_eq!(lanes, vec![("lane-gastly", vec!["Haunter", "Gengar"]), ("lane-pichu", vec!["Pikachu"])]);
        assert!(t.lanes.iter().all(|l| !l.equipped));
    }

    #[test]
    fn a_line_starts_only_from_a_held_base() {
        let b = board_for(&["Gastly"], None, Value::Null);
        let gastly = &b.tracks[0].lanes[0];
        assert_eq!(gastly.current, Some(0));
        assert_eq!(gastly.base.as_ref().map(|b| (b.title.as_str(), b.owned)), Some(("Gastly", true)));
        assert_eq!(gastly.from.as_deref(), Some("Gastly"));
        assert!(gastly.can_equip && gastly.blocked_by.is_none());
        let pichu = &b.tracks[0].lanes[1];
        assert_eq!(pichu.blocked_by.as_deref(), Some("Pichu"));
        assert!(!pichu.can_equip);
    }

    /// Three lines, each as (minutes, whether its day is open, ready to claim).
    fn three_lines(equipped: Option<&str>, lines: [(u32, bool, bool); 3]) -> EvolutionTrack {
        let names = ["Slowbro", "Golduck", "Prinplup"];
        let drops = names
            .iter()
            .zip(lines)
            .map(|(name, (minutes, open, ready))| {
                let mut p = progress(&format!("g-{name}"), 0, minutes, ready, false);
                if open {
                    p["twitch_progress"]["window_expires_at"] = json!("2026-10-22T10:00:00Z");
                }
                stage_drop(&format!("g-{name}"), name, p)
            })
            .collect();
        let groups: Vec<TrackGroup> =
            names.iter().map(|n| group(&format!("g-{n}"), Some(&format!("lane-{n}")))).collect();
        let selections = equipped.map(|l| (TRACK.to_string(), l.to_string())).into_iter().collect();
        let now = at("2026-10-21T12:00:00Z").timestamp_millis();
        build_board(&[campaign(drops)], &groups, &selections, &BadgeIndex::default(), now).tracks.remove(0)
    }

    fn turn(track: &EvolutionTrack, home: Option<&str>, locked: &[&str]) -> Option<String> {
        let locked = locked.iter().map(|id| (id.to_string(), "Psyduck".to_string())).collect();
        next_up(track, home, &locked).map(|l| l.lane_id.clone())
    }

    #[test]
    fn a_line_with_its_day_in_gives_the_next_one_its_turn() {
        let day = (20, true, false);
        let fresh = (0, false, false);
        // Twitch counts 63 on a line that never opened a day: it can still earn.
        let t = three_lines(Some("lane-Slowbro"), [day, (63, false, false), fresh]);
        assert_eq!(t.lanes.iter().map(|l| l.day_done).collect::<Vec<_>>(), [true, false, false]);
        assert_eq!(turn(&t, None, &[]).as_deref(), Some("lane-Golduck"));
        // The viewer's pick goes first, and a line this account can't start never does.
        assert_eq!(turn(&t, Some("lane-Prinplup"), &[]).as_deref(), Some("lane-Prinplup"));
        assert_eq!(turn(&t, None, &["g-Golduck"]).as_deref(), Some("lane-Prinplup"));
        assert_eq!(turn(&t, None, &["g-Golduck", "g-Prinplup"]), None);
        // A day already started is finished before a new one is begun.
        let t = three_lines(Some("lane-Slowbro"), [day, fresh, (7, true, false)]);
        assert_eq!(turn(&t, None, &[]).as_deref(), Some("lane-Prinplup"));
        // Earned and waiting to be claimed: watching moves nothing there either.
        let t = three_lines(Some("lane-Slowbro"), [(20, true, true), fresh, fresh]);
        assert_eq!(turn(&t, None, &[]).as_deref(), Some("lane-Golduck"));
    }

    /// Brandon's account on 2026-12-13: October's Wartortle line finished and
    /// still equipped, Piplup held, and the holiday event's lines on the same
    /// track with only Prinplup open. `open`: what Twitch's inventory said.
    fn holiday(index: &BadgeIndex, open: impl Fn(&str) -> Option<bool>) -> (Vec<DropCampaign>, Vec<TrackGroup>, EvolutionTrack) {
        let stages = [
            ("Wartortle", "lane-squirtle"),
            ("Empoleon", "lane-piplup"),
            ("Golduck", "lane-psyduck"),
            ("Prinplup", "lane-piplup"),
        ];
        let campaigns = vec![campaign(
            stages
                .iter()
                .map(|(t, _)| {
                    let own = if *t == "Wartortle" { progress(&format!("g-{t}"), 3, 0, false, true) } else { Value::Null };
                    stage_drop(&format!("g-{t}"), t, own)
                })
                .collect(),
        )];
        let groups: Vec<TrackGroup> = stages
            .iter()
            .map(|(t, lane)| {
                let mut g = group(&format!("g-{t}"), Some(lane));
                if *t != "Wartortle" {
                    g.campaign_id = "holiday".into();
                    g.start_at = at("2026-12-10T18:00:00Z");
                    g.end_at = at("2027-03-02T07:59:59Z");
                }
                g.open = if *t == "Wartortle" { Some(true) } else { open(t) };
                g
            })
            .collect();
        let equipped = HashMap::from([(TRACK.to_string(), "lane-squirtle".to_string())]);
        let now = at("2026-12-13T22:40:00Z").timestamp_millis();
        let track = build_board(&campaigns, &groups, &equipped, index, now).tracks.remove(0);
        (campaigns, groups, track)
    }

    fn piplup_held() -> BadgeIndex {
        let mut badges = BadgeIndex::default();
        for (t, owned) in [("Piplup", true), ("Prinplup", false), ("Empoleon", false), ("Golduck", false), ("Wartortle", true)] {
            badges.by_title.insert(badge_key(t), (t.into(), format!("https://cdn/{t}"), owned));
        }
        badges.base_of.insert(badge_key("Prinplup"), "Piplup".into());
        badges
    }

    fn stages_of<'a>(track: &'a EvolutionTrack, lane: &str) -> Vec<&'a str> {
        let lane = track.lanes.iter().find(|l| l.lane_id == lane).unwrap();
        lane.stages.iter().map(|s| s.title.as_str()).collect()
    }

    #[test]
    fn a_finished_line_gives_way_to_the_one_twitch_has_open() {
        let open = |t: &str| Some(t == "Prinplup");
        for badges in [piplup_held(), BadgeIndex::default()] {
            let (campaigns, groups, t) = holiday(&badges, open);
            assert_eq!(stages_of(&t, "lane-piplup"), ["Prinplup", "Empoleon"]);
            let mut locked = locked_from(&campaigns, &groups, &badges);
            locked.extend(unconfirmed_from(&campaigns, &groups, &badges));
            assert!(!locked.contains_key("g-Prinplup"));
            assert_eq!(locked.get("g-Empoleon").map(String::as_str), Some("Prinplup"));
            assert_eq!(next_up(&t, None, &locked).map(|l| l.lane_id.as_str()), Some("lane-piplup"));
            let golduck = t.lanes.iter().find(|l| l.lane_id == "lane-psyduck").unwrap();
            assert!(!golduck.can_equip);
            assert_eq!(golduck.blocked_by.as_deref(), Some(UNCONFIRMED_WORDS));
            assert_eq!(locked_words(&locked["g-Golduck"]), "Unlock base badge first");
        }
    }

    #[test]
    fn lane_id_slug_infers_known_sibling_base_badge_but_uuids_never_guess() {
        let mut badges = piplup_held();
        let (mut campaigns, mut groups, _) = holiday(&badges, |t| Some(t == "Prinplup"));
        // Add a sibling Great Ball campaign whose pool lists Psyduck (not held).
        let ball_campaign: DropCampaign = serde_json::from_value(json!({
            "id": "holiday-balls",
            "name": "Great Ball",
            "game_id": "twitch-rewards-pokemon",
            "game_name": "Pokemon",
            "description": "",
            "image_url": "",
            "start_at": "2026-12-10T18:00:00Z",
            "end_at": "2027-03-02T07:59:59Z",
            "time_based_drops": [{
                "id": "g-ball",
                "name": "Great Ball",
                "required_minutes_watched": 20,
                "required_days": 3,
                "benefit_edges": [
                    { "id": "great", "name": "Great Ball", "image_url": "", "distribution_type": "POOL" },
                    { "id": "b-psyduck", "name": "Psyduck", "image_url": "" }
                ],
                "pool_rewards": [
                    { "id": "b-psyduck", "name": "Psyduck", "image_url": "", "kind": "badge", "held": false }
                ]
            }],
            "is_account_connected": true,
            "allowed_channels": [],
            "is_acl_based": false
        }))
        .unwrap();
        campaigns.push(ball_campaign);

        let board = build_board(&campaigns, &groups, &HashMap::new(), &badges, 0);
        let golduck = board.tracks[0].lanes.iter().find(|l| l.lane_id == "lane-psyduck").unwrap();
        assert_eq!(golduck.blocked_by.as_deref(), Some("Psyduck"));
        let locked = locked_from(&campaigns, &groups, &badges);
        assert_eq!(locked_words(&locked["g-Golduck"]), "Needs the Psyduck badge first");

        // An opaque Twitch UUID lane never guesses a base badge and falls back cleanly.
        for g in &mut groups {
            if g.lane.as_deref() == Some("lane-psyduck") {
                g.lane = Some("5130dfac-1234-4abc-9def-0123456789ab".into());
            }
        }
        badges.by_title.insert(badge_key("Psyduck"), ("Psyduck".into(), String::new(), false));
        let board_uuid = build_board(&campaigns, &groups, &HashMap::new(), &badges, 0);
        let golduck_uuid = board_uuid.tracks[0]
            .lanes
            .iter()
            .find(|l| l.lane_id == "5130dfac-1234-4abc-9def-0123456789ab")
            .unwrap();
        assert_eq!(golduck_uuid.blocked_by.as_deref(), Some(UNCONFIRMED_WORDS));
    }

    #[test]
    fn a_later_stage_whose_copy_names_no_base_follows_the_one_before_it() {
        let mut badges = piplup_held();
        let (campaigns, groups, _) = holiday(&badges, |_| None);
        let infer = |b: &BadgeIndex| inferred_bases(&campaigns, &groups, |t| b.base_of.get(&badge_key(t)).cloned());
        assert_eq!(infer(&badges), vec![("Empoleon".to_string(), "Prinplup".to_string())]);
        badges.base_of.insert(badge_key("Empoleon"), "Prinplup".into());
        assert!(infer(&badges).is_empty());
        let (campaigns, groups, t) = holiday(&badges, |_| None);
        assert_eq!(stages_of(&t, "lane-piplup"), ["Prinplup", "Empoleon"]);
        let locked = locked_from(&campaigns, &groups, &badges);
        assert_eq!(locked.get("g-Empoleon").map(String::as_str), Some("Prinplup"));
        badges.base_of.remove(&badge_key("Prinplup"));
        assert!(infer(&badges).is_empty(), "a line whose start is unknown is never guessed");
    }

    #[test]
    fn a_new_event_on_the_same_track_shows_after_the_old_one_was_hidden() {
        let (_, _, t) = holiday(&piplup_held(), |t| Some(t == "Prinplup"));
        assert_eq!(t.campaign_id, "holiday");
        assert_eq!(t.ends_ms, at("2027-03-02T07:59:59Z").timestamp_millis());
        let board = || EvolutionBoard { tracks: vec![t.clone()] };
        assert_eq!(without_closed(board(), &["evo".to_string()]).tracks.len(), 1);
        assert!(without_closed(board(), &["holiday".to_string()]).tracks.is_empty());
    }

    #[test]
    fn a_line_still_earning_is_never_swapped_away() {
        let day = (20, true, false);
        let fresh = (0, false, false);
        let t = three_lines(Some("lane-Golduck"), [day, (19, true, false), fresh]);
        assert_eq!(turn(&t, Some("lane-Prinplup"), &[]), None);
        let t = three_lines(None, [day, fresh, fresh]);
        assert_eq!(turn(&t, None, &[]), None);
        let t = three_lines(Some("lane-Slowbro"), [day, day, day]);
        assert_eq!(turn(&t, None, &[]), None);
    }

    #[test]
    fn a_stage_with_no_known_base_is_looked_up_once() {
        let campaigns = vec![campaign(vec![
            stage_drop("g-haunter", "Haunter", Value::Null),
            stage_drop("g-charmeleon", "Charmeleon", Value::Null),
            stage_drop("g-mew", "Mew", Value::Null),
            stage_drop("g-ball", "Pokémon Night Out Themed Poke Ball", Value::Null),
        ])];
        let groups = vec![
            group("g-haunter", Some("lane-gastly")),
            group("g-charmeleon", Some("lane-charmander")),
            group("g-mew", Some("lane-mew")),
            group("g-ball", None),
        ];
        let badge = |set: &str, version: &str, title: &str| CatalogueBadge {
            set_id: set.into(),
            version: version.into(),
            title: title.into(),
            image_url: String::new(),
        };
        let catalogue = vec![
            badge("haunter", "1", "Haunter"),
            badge("charmeleon", "1", "Charmeleon"),
            badge("charmeleon", "2", "Charmeleon"),
            badge("night-out-ball", "1", "Pokémon Night Out Themed Poke Ball"),
        ];
        // Haunter's base is known, Mew is not in the catalogue, the ball has
        // no lane, and Charmeleon is asked for once, not per version.
        let asked: Vec<String> =
            stages_without_base(&campaigns, &groups, &index(&[]), &catalogue).iter().map(|b| b.key()).collect();
        assert_eq!(asked, vec!["charmeleon/1".to_string()]);
    }

    #[test]
    fn an_unknown_base_lets_twitch_decide() {
        let campaigns = vec![campaign(vec![stage_drop("g-x", "Mew", Value::Null)])];
        let groups = vec![group("g-x", Some("lane-x"))];
        let b = build_board(&campaigns, &groups, &HashMap::new(), &BadgeIndex::default(), 0);
        let lane = &b.tracks[0].lanes[0];
        assert!(lane.base.is_none() && lane.can_equip);
    }

    #[test]
    fn the_current_stage_moves_on_once_the_first_is_held() {
        let b = board_for(&["Gastly", "Haunter"], Some("lane-gastly"), Value::Null);
        let gastly = &b.tracks[0].lanes[0];
        assert!(gastly.equipped);
        assert_eq!(gastly.current, Some(1));
        assert_eq!(gastly.from.as_deref(), Some("Haunter"));
        assert!(gastly.blocked_by.is_none() && gastly.can_equip);
        let done = board_for(&["Gastly", "Haunter", "Gengar"], None, Value::Null);
        let lane = &done.tracks[0].lanes[0];
        assert_eq!(lane.current, None);
        assert!(!lane.can_equip);
    }

    #[test]
    fn progress_reads_in_days_and_a_finished_stage_offers_its_claim() {
        let b = board_for(&["Gastly"], Some("lane-gastly"), progress("g-haunter", 1, 5, false, false));
        let lane = &b.tracks[0].lanes[0];
        assert_eq!((lane.stages[0].days_done, lane.stages[0].total_days), (1, 3));
        assert_eq!(lane.line.as_deref().map(|l| l.starts_with("Day 2 of 3 · 5/20 min today")), Some(true));
        let ready = board_for(&["Gastly"], Some("lane-gastly"), progress("g-haunter", 3, 20, true, false));
        let s = &ready.tracks[0].lanes[0].stages[0];
        assert!(s.ready_to_claim);
        assert_eq!(s.instance_id.as_deref(), Some("u#evo#g-haunter"));
    }

    #[test]
    fn a_line_is_ordered_by_what_each_stage_evolves_from() {
        // Twitch lists the Bulbasaur lane as Venusaur, then Ivysaur.
        let campaigns = vec![campaign(vec![
            stage_drop("g-venusaur", "Venusaur", Value::Null),
            stage_drop("g-ivysaur", "Ivysaur", Value::Null),
        ])];
        let groups = vec![group("g-venusaur", Some("lane-bulbasaur")), group("g-ivysaur", Some("lane-bulbasaur"))];
        let mut badges = BadgeIndex::default();
        for (t, owned) in [("Bulbasaur", true), ("Ivysaur", false), ("Venusaur", false)] {
            badges.by_title.insert(badge_key(t), (t.into(), format!("https://cdn/{t}"), owned));
        }
        badges.base_of.insert(badge_key("Ivysaur"), "Bulbasaur".into());
        badges.base_of.insert(badge_key("Venusaur"), "Ivysaur".into());
        let b = build_board(&campaigns, &groups, &HashMap::new(), &badges, 0);
        let lane = &b.tracks[0].lanes[0];
        let titles: Vec<&str> = lane.stages.iter().map(|s| s.title.as_str()).collect();
        assert_eq!(titles, vec!["Ivysaur", "Venusaur"]);
        assert_eq!(lane.current, Some(0));
        assert_eq!(lane.base.as_ref().map(|b| (b.title.as_str(), b.owned)), Some(("Bulbasaur", true)));
        assert_eq!(lane.from.as_deref(), Some("Bulbasaur"));
        assert!(lane.can_equip && lane.blocked_by.is_none());
    }

    #[test]
    fn an_unknown_chain_keeps_twitchs_order() {
        let titles: Vec<String> = ["Gengar", "Haunter", "Mew"].iter().map(|s| s.to_string()).collect();
        let base = |t: &str| (t == "Gengar").then(|| "Haunter".to_string());
        assert_eq!(evolution_order(&titles, base), vec![1, 0, 2]);
        assert_eq!(evolution_order(&titles, |_| None), vec![0, 1, 2]);
        // Two stages naming each other cannot loop.
        let cycle = |t: &str| Some(if t == "Gengar" { "Haunter" } else { "Gengar" }.to_string());
        assert_eq!(evolution_order(&titles[..2], cycle).len(), 2);
    }

    fn locked_for(owned: &[&str]) -> HashMap<String, String> {
        let campaigns = vec![campaign(vec![
            stage_drop("g-haunter", "Haunter", Value::Null),
            stage_drop("g-gengar", "Gengar", Value::Null),
            stage_drop("g-pikachu", "Pikachu", Value::Null),
            stage_drop("g-ball", "Pokémon Night Out Themed Poke Ball", Value::Null),
        ])];
        let groups = vec![
            group("g-haunter", Some("lane-gastly")),
            group("g-gengar", Some("lane-gastly")),
            group("g-pikachu", Some("lane-pichu")),
            group("g-ball", None),
        ];
        locked_from(&campaigns, &groups, &index(owned))
    }

    #[test]
    fn a_line_without_its_first_form_is_locked_from_the_start() {
        // SN report (Jonas): no Gastly, because the Poke Ball was missed, yet
        // Autopilot chased Gengar forever.
        let locked = locked_for(&[]);
        assert_eq!(locked.get("g-haunter").map(String::as_str), Some("Gastly"));
        assert_eq!(locked.get("g-gengar").map(String::as_str), Some("Haunter"));
        assert_eq!(locked.get("g-pikachu").map(String::as_str), Some("Pichu"));
        // The balls are not a line and are never locked.
        assert!(!locked.contains_key("g-ball"));
        assert_eq!(locked_words("Gastly"), "Needs the Gastly badge first");
    }

    #[test]
    fn a_held_first_form_unlocks_only_the_next_stage() {
        let locked = locked_for(&["Gastly"]);
        assert!(!locked.contains_key("g-haunter"));
        assert_eq!(locked.get("g-gengar").map(String::as_str), Some("Haunter"));
        let next = locked_for(&["Gastly", "Haunter"]);
        assert!(!next.contains_key("g-gengar"));
        // A finished line has nothing locked.
        assert!(!locked_for(&["Gastly", "Haunter", "Gengar", "Pichu", "Pikachu"]).contains_key("g-gengar"));
    }

    #[test]
    fn a_tier_whose_badge_could_only_be_started_earlier_is_closed_to_new_starts() {
        // Reported on Discord: Autopilot sat on the Night Out Gastly unlock at 0%.
        // Twitch keeps it open to Nov 23, but only for viewers who got the
        // ball from the sub that ended Oct 24 and began unlocking by then.
        let oct24 = at("2026-10-24T23:59:59.999Z").timestamp_millis();
        let now = at("2026-11-22T12:00:00Z").timestamp_millis();
        let with_windows = |owned: &[&str]| {
            let mut b = index(owned);
            b.start_by.insert(badge_key("Gastly"), oct24);
            b.start_by.insert(badge_key("Haunter"), at("2027-01-30T22:59:59.999Z").timestamp_millis());
            b
        };
        let tiers = |gastly: Value| {
            vec![campaign(vec![
                stage_drop("g-gastly", "Gastly", gastly),
                stage_drop("g-haunter", "Haunter", Value::Null),
            ])]
        };
        let closed = closed_to_new_starts(&tiers(Value::Null), &with_windows(&[]), now);
        assert_eq!(closed, HashMap::from([("g-gastly".to_string(), oct24)]));
        assert_eq!(closed_words(oct24), "Could only be started until Oct 24");
        // A day of unlocking already in: Twitch lets it finish.
        let begun = tiers(progress("g-gastly", 1, 0, false, false));
        assert!(closed_to_new_starts(&begun, &with_windows(&[]), now).is_empty());
        // Before starting closed, anyone could begin.
        assert!(closed_to_new_starts(&tiers(Value::Null), &with_windows(&[]), oct24 - 1).is_empty());
        // Held already, or no window known: left to Twitch.
        assert!(closed_to_new_starts(&tiers(Value::Null), &with_windows(&["Gastly"]), now).is_empty());
        assert!(closed_to_new_starts(&tiers(Value::Null), &index(&[]), now).is_empty());
        // A ball held unopened can still be opened.
        let mut ball = tiers(Value::Null);
        ball[0].time_based_drops[0].holds_container = true;
        assert!(closed_to_new_starts(&ball, &with_windows(&[]), now).is_empty());
        // A window ending within a day of the campaign's own end is the same
        // window (or an extension the copy missed): Twitch decides.
        let mut same = with_windows(&[]);
        same.start_by.insert(badge_key("Gastly"), at("2027-01-30T00:00:00Z").timestamp_millis());
        assert!(closed_to_new_starts(&tiers(Value::Null), &same, at("2027-01-30T12:00:00Z").timestamp_millis()).is_empty());
    }

    #[test]
    fn autopilot_works_a_line_only_when_its_first_form_is_known_held() {
        // Pikachu's line has no known base on this install: Twitch would be
        // left to decide on the board, but Autopilot never tries it.
        let campaigns = vec![campaign(vec![
            stage_drop("g-haunter", "Haunter", Value::Null),
            stage_drop("g-gengar", "Gengar", Value::Null),
            stage_drop("g-pikachu", "Pikachu", Value::Null),
        ])];
        let groups = vec![
            group("g-haunter", Some("lane-gastly")),
            group("g-gengar", Some("lane-gastly")),
            group("g-pikachu", Some("lane-pichu")),
        ];
        let mut badges = index(&["Gastly"]);
        badges.base_of.remove(&badge_key("Pikachu"));
        let unconfirmed = unconfirmed_from(&campaigns, &groups, &badges);
        assert_eq!(unconfirmed.keys().map(String::as_str).collect::<Vec<_>>(), vec!["g-pikachu"]);
        // Gastly held and known: the Gastly line is confirmed.
        assert!(!unconfirmed.contains_key("g-haunter") && !unconfirmed.contains_key("g-gengar"));
        // Past the first stage, the stage before is held: confirmed.
        let further = unconfirmed_from(
            &campaigns,
            &groups,
            &{
                let mut b = index(&["Pikachu"]);
                b.base_of.remove(&badge_key("Pikachu"));
                b
            },
        );
        assert!(!further.contains_key("g-pikachu"), "a finished line has nothing to confirm");
    }

    #[test]
    fn a_start_by_date_stands_only_when_every_badge_of_that_name_has_one() {
        let (old, new) = (1_000, 2_000);
        let windows = |entries: &[(&str, Option<i64>)]| {
            start_by_of(entries.iter().map(|(k, e)| (k.to_string(), *e)))
        };
        assert_eq!(windows(&[("gastly", Some(old)), ("gastly", Some(new))]), HashMap::from([("gastly".to_string(), new)]));
        // An earlier year's badge of the same name with a window, this
        // year's with none known yet: no date.
        assert!(windows(&[("gastly", Some(old)), ("gastly", None)]).is_empty());
    }

    #[test]
    fn a_badge_window_ends_at_its_campaign_end() {
        let copy = json!({ "starts_utc": "2026-10-16T17:00:00Z", "ends_utc": "2026-10-24T23:59:59.999Z" });
        assert_eq!(window_end(Some(&copy)), Some(at("2026-10-24T23:59:59.999Z").timestamp_millis()));
        assert_eq!(window_end(Some(&json!({ "starts_utc": "2026-10-16T17:00:00Z" }))), None);
        assert_eq!(window_end(None), None);
    }

    #[test]
    fn nothing_to_evolve_is_an_empty_board() {
        let b = build_board(&[], &[group("g-ball", None)], &HashMap::new(), &BadgeIndex::default(), 0);
        assert!(b.tracks.is_empty());
    }

    fn track_of(campaign: &str) -> EvolutionTrack {
        EvolutionTrack {
            track_id: format!("t-{campaign}"),
            campaign_id: campaign.to_string(),
            campaign_name: "Pokémon Evolution".to_string(),
            ends_ms: 0,
            equipped_lane: None,
            lanes: vec![],
        }
    }

    #[test]
    fn a_closed_campaign_leaves_the_board_and_the_next_one_shows() {
        let board = EvolutionBoard { tracks: vec![track_of("c-old"), track_of("c-new")] };
        let shown = without_closed(board, &["c-old".to_string()]);
        assert_eq!(shown.tracks.len(), 1);
        assert_eq!(shown.tracks[0].campaign_id, "c-new");
    }

    #[test]
    fn closing_and_bringing_back_edits_the_list_once() {
        let mut list = Vec::new();
        assert!(set_closed(&mut list, "c1", true));
        assert!(!set_closed(&mut list, "c1", true), "closing twice changes nothing");
        assert_eq!(list, vec!["c1".to_string()]);
        assert!(!set_closed(&mut list, "", true), "no campaign id, nothing stored");
        assert!(set_closed(&mut list, "c1", false));
        assert!(list.is_empty());
        assert!(!set_closed(&mut list, "c1", false));
    }
}
