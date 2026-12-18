//! The phones' badge wall (Rewards tab, Badges segment): Twitch's global
//! badge catalogue with the account's own badges marked, each tile's earn
//! status, its sheet copy, the sort, and the "Missing, earnable now" strip,
//! all worked out here from the badge standing (services/badge_standing.rs)
//! and the badge metadata cache. The phones only draw it.
//!
//! Once per app session the metadata Twitch's catalogue lacks (dates, usage,
//! copy) is fetched in the background, five badges at a time; `badge-wall-sync`
//! carries how many are left and `badge-standing-changed` follows the last.

use crate::commands::badges::HelixBadgesResponse;
use crate::services::badge_earn::{EarnPath, EarnStep};
use crate::services::badge_index;
use crate::services::badge_standing::{AddedDate, BadgeArt, BadgeStanding, CatchUp, CollectionState, MissingBadge};
use crate::services::badge_window::{self, WindowRun, WindowStatus};
use crate::services::universal_cache_service::{self, CacheType, UniversalCacheEntry};
use once_cell::sync::Lazy;
use regex::Regex;
use serde::Serialize;
use sn_i18n::{FluentValue, Translator};
use std::collections::{HashMap, HashSet};
use std::sync::atomic::{AtomicBool, AtomicI64, AtomicU32, Ordering};

pub const SYNC_EVENT: &str = "badge-wall-sync";

/// How the missing strip starts: the first rows, the rest behind "Show all".
pub const MISSING_COLLAPSED: usize = 4;

static BACKFILL_STARTED: AtomicBool = AtomicBool::new(false);
static FORCE_REFRESH_RUNNING: AtomicBool = AtomicBool::new(false);
static SYNC_LEFT: AtomicU32 = AtomicU32::new(0);

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Sort {
    Newest,
    Available,
    Soon,
    Usage,
    Oldest,
}

impl Sort {
    pub fn parse(name: &str) -> Self {
        match name {
            "available" => Sort::Available,
            "soon" => Sort::Soon,
            "usage" => Sort::Usage,
            "oldest" => Sort::Oldest,
            _ => Sort::Newest,
        }
    }
}

#[derive(Debug, Clone, Serialize)]
pub struct BadgeWall {
    /// No tiles yet and the catalogue is still on its way.
    pub loading: bool,
    /// In the asked sort.
    pub tiles: Vec<BadgeTile>,
    /// "12 of 340 collected": the account's own badges, not a user count.
    pub count_label: String,
    /// Badges whose metadata is still being fetched; 0 when idle.
    pub sync_left: u32,
    pub missing: MissingNow,
    /// The next instant a window opens or closes: ask again then.
    pub next_change_ms: Option<i64>,
}

/// A run of text, or an instant the phone writes in its own time zone.
#[derive(Debug, Clone, Serialize, PartialEq)]
pub struct TextPart {
    pub text: Option<String>,
    pub ms: Option<i64>,
}

#[derive(Debug, Clone, Serialize)]
pub struct BadgeTile {
    /// `set-version` of the version the tile shows.
    pub key: String,
    /// Every `set/version` merged into this tile; owning any owns the tile.
    pub keys: Vec<String>,
    pub title: String,
    /// 4x art, else 2x, as served.
    pub image: String,
    pub owned: bool,
    /// `available`, `coming-soon`, `expired`, or None with no known window.
    pub status: Option<String>,
    /// The tile's word: "OWNED", "AVAILABLE", "SOON", "ENDED" or empty.
    pub word: String,
    /// The sheet's status line: "OWNED", "AVAILABLE NOW", "COMING SOON",
    /// "NO LONGER EARNABLE" or empty.
    pub sheet_word: String,
    /// The earn copy, the window line and the eligibility caveat, split.
    pub prose: Vec<TextPart>,
    pub window: Vec<TextPart>,
    pub caveat: Option<String>,
    /// "1,234 users have this badge".
    pub usage_label: Option<String>,
    pub info_url: Option<String>,
    /// When Penrose first saw the badge, in ms; 0 when no source dates it.
    pub added_ms: i64,
    /// "13 November 2026" or "March 2017", in UTC; the sheet writes "Added "
    /// before it. None when undated.
    pub added_label: Option<String>,
    pub usage: u64,
    /// The sharp art of the version the tile shows (drawn only next to the
    /// image it names); left out when there is none.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub art: Option<BadgeArt>,
}

#[derive(Debug, Clone, Serialize)]
pub struct MissingNow {
    /// `hidden` (no account), `loading`, `failed`, `none`, or `list`.
    pub state: String,
    /// A collection refresh is in flight ("Checking Twitch").
    pub refreshing: bool,
    /// "in 6d", "in 5h", "soon": when the first row closes; empty without.
    pub closes: String,
    pub catch_up: Option<CatchUpView>,
    pub rows: Vec<MissingRow>,
    /// "Last checked earlier": the list is from an older read.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub stale_note: Option<String>,
}

/// How far along a row is ("57 of 120 min", "9 of 20 collected").
#[derive(Debug, Clone, Serialize, PartialEq)]
pub struct RowProgress {
    pub done: u32,
    pub total: u32,
    pub line: String,
}

/// Where a row's link goes: `campaign:<id>`, `legendary`, `connect_drops` or
/// `category:<name>`.
#[derive(Debug, Clone, Serialize, PartialEq)]
pub struct MissingRowAction {
    pub label: String,
    pub target: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct CatchUpView {
    /// "To catch up" or "To catch up, at least".
    pub label: String,
    pub stats: Vec<Stat>,
    /// The long-press note, one line each.
    pub notes: Vec<String>,
}

#[derive(Debug, Clone, Serialize, PartialEq)]
pub struct Stat {
    pub value: String,
    pub label: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct MissingRow {
    /// `set/version`, to find the tile holding it.
    pub key: String,
    pub title: String,
    pub image: String,
    pub chips: Vec<EarnChip>,
    /// Three steps or more: the pill shows icons only.
    pub icons_only: bool,
    /// "1 of 3 at random".
    pub random_note: Option<String>,
    /// "Only on a, b" or "Only on 5 channels": the campaign counts only there.
    pub channels_note: Option<String>,
    /// "3d left", "5h left", "ends soon", "ending", or empty.
    pub time_left: String,
    /// It closes within a day: the time left is drawn as a warning.
    pub urgent: bool,
    /// The badge's sharp art (drawn only next to the image it names); left
    /// out when there is none.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub art: Option<BadgeArt>,
    /// The card's tooltip: how it is earned, in a sentence.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub hint: Option<String>,
    /// The random-draw note's tooltip.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub random_hint: Option<String>,
    /// Every channel it counts on, when the note names only how many.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub channels_hint: Option<String>,
    /// The campaign's category, as a link.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub category: Option<MissingRowAction>,
    /// The reward needs a linked game account first.
    #[serde(default)]
    pub needs_link: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub link_prompt: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub progress: Option<RowProgress>,
    /// What tapping the card opens.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub action: Option<MissingRowAction>,
}

#[derive(Debug, Clone, Serialize, PartialEq)]
pub struct EarnChip {
    /// `watch`, `subscribe`, `purchase`, `cheer`, `create`, `attend`, `other`.
    pub kind: String,
    /// A paid step that is a ticket (drawn as a ticket, else coins).
    pub ticket: bool,
    pub text: String,
    pub hint: String,
    /// Twitch's own art for the kind, when the catalogue has it.
    pub icon_url: Option<String>,
}

// ---- Words ------------------------------------------------------------------

fn num(n: i64) -> FluentValue<'static> {
    FluentValue::from(n)
}

fn minutes_text_with(minutes: u32, tr: &Translator) -> String {
    if minutes < 60 || minutes % 60 != 0 {
        tr.t_args("reward-earn-minutes", &[("count", num(i64::from(minutes)))])
    } else {
        tr.t_args("reward-earn-hours", &[("count", num(i64::from(minutes / 60)))])
    }
}

pub fn step_kind(step: &EarnStep) -> &'static str {
    match step {
        EarnStep::Watch { .. } => "watch",
        EarnStep::Subscribe { .. } => "subscribe",
        EarnStep::Purchase { .. } => "purchase",
        EarnStep::Cheer => "cheer",
        EarnStep::Create => "create",
        EarnStep::Attend => "attend",
        EarnStep::Other => "other",
    }
}

/// "30 min", "20 min × 3d", "2 subs", "Ticket", in `tr`'s language.
pub fn chip_text_with(step: &EarnStep, tr: &Translator) -> String {
    match step {
        EarnStep::Watch { minutes, days } => {
            let base = minutes
                .map(|m| minutes_text_with(m, tr))
                .unwrap_or_else(|| tr.t("reward-earn-watch"));
            match days {
                Some(d) => tr.t_args(
                    "reward-earn-watch-days",
                    &[("base", FluentValue::from(base.as_str())), ("days", num(i64::from(*d)))],
                ),
                None => base,
            }
        }
        EarnStep::Subscribe { count: Some(n) } => tr.t_args("reward-earn-subs", &[("count", num(i64::from(*n)))]),
        EarnStep::Subscribe { count: None } => tr.t("reward-earn-sub"),
        EarnStep::Purchase { ticket: true } => tr.t("reward-earn-ticket"),
        EarnStep::Purchase { ticket: false } => tr.t("reward-earn-paid"),
        EarnStep::Cheer => "Bits".into(),
        EarnStep::Create => tr.t("reward-earn-creator"),
        EarnStep::Attend => tr.t("reward-earn-in-person"),
        EarnStep::Other => tr.t("reward-earn-special"),
    }
}

/// "30 min", "20 min × 3d", "2 subs", "Ticket".
pub fn chip_text(step: &EarnStep) -> String {
    chip_text_with(step, &crate::services::i18n::translator())
}

/// The long form, for the chip's accessibility hint, in `tr`'s language.
pub fn chip_hint_with(step: &EarnStep, tr: &Translator) -> String {
    match step {
        EarnStep::Watch { minutes: Some(m), days } => {
            let time = minutes_text_with(*m, tr);
            match days {
                Some(d) => tr.t_args(
                    "reward-earn-hint-watch-days",
                    &[("time", FluentValue::from(time.as_str())), ("days", num(i64::from(*d)))],
                ),
                None => tr.t_args("reward-earn-hint-watch", &[("time", FluentValue::from(time.as_str()))]),
            }
        }
        EarnStep::Watch { minutes: None, .. } => tr.t("reward-earn-hint-watch-campaign"),
        EarnStep::Subscribe { count: Some(n) } => {
            tr.t_args("reward-earn-hint-subscribe", &[("count", num(i64::from(*n)))])
        }
        EarnStep::Subscribe { count: None } => tr.t("reward-earn-hint-subscribe-one"),
        EarnStep::Purchase { ticket: true } => tr.t("reward-earn-hint-ticket"),
        EarnStep::Purchase { ticket: false } => tr.t("reward-earn-hint-purchase"),
        EarnStep::Cheer => tr.t("reward-earn-hint-cheer"),
        EarnStep::Create => tr.t("reward-earn-hint-create"),
        EarnStep::Attend => tr.t("reward-earn-hint-attend"),
        EarnStep::Other => tr.t("reward-earn-hint-other"),
    }
}

/// The long form, for the chip's accessibility hint.
pub fn chip_hint(step: &EarnStep) -> String {
    chip_hint_with(step, &crate::services::i18n::translator())
}

/// "3d left", "5h left", "ends soon", "ending"; empty with no end.
pub fn time_left_with(ends_ms: Option<i64>, now: i64, tr: &Translator) -> String {
    let Some(end) = ends_ms else { return String::new() };
    let left = end - now;
    if left <= 0 {
        return tr.t("reward-strip-ending");
    }
    let hours = left / 3_600_000;
    if hours >= 48 {
        tr.t_args("reward-strip-days-left", &[("count", num(hours / 24))])
    } else if hours >= 1 {
        tr.t_args("reward-strip-hours-left", &[("count", num(hours))])
    } else {
        tr.t("reward-strip-ends-soon")
    }
}

/// "3d left", "5h left", "ends soon", "ending"; empty with no end.
pub fn time_left(ends_ms: Option<i64>, now: i64) -> String {
    time_left_with(ends_ms, now, &crate::services::i18n::translator())
}

/// "in 6d", "in 5h", "soon".
pub fn closes_in_with(ends_ms: Option<i64>, now: i64, tr: &Translator) -> String {
    let Some(end) = ends_ms else { return String::new() };
    let hours = (end - now).div_euclid(3_600_000);
    if hours >= 48 {
        tr.t_args("reward-strip-closes-in-days", &[("count", num(hours / 24))])
    } else if hours >= 1 {
        tr.t_args("reward-strip-closes-in-hours", &[("count", num(hours))])
    } else {
        tr.t("reward-strip-closes-soon")
    }
}

/// "in 6d", "in 5h", "soon".
pub fn closes_in(ends_ms: Option<i64>, now: i64) -> String {
    closes_in_with(ends_ms, now, &crate::services::i18n::translator())
}

/// "45m", "6h 20m", "2d 3h".
pub fn watch_time_with(minutes: u32, tr: &Translator) -> String {
    let m = minutes;
    if m < 60 {
        return tr.t_args("reward-strip-watch-minutes", &[("minutes", num(i64::from(m)))]);
    }
    let h = m / 60;
    if h < 48 {
        return if m % 60 > 0 {
            tr.t_args(
                "reward-strip-watch-hours-minutes",
                &[("hours", num(i64::from(h))), ("minutes", num(i64::from(m % 60)))],
            )
        } else {
            tr.t_args("reward-strip-watch-hours", &[("hours", num(i64::from(h)))])
        };
    }
    if h % 24 > 0 {
        tr.t_args(
            "reward-strip-watch-days-hours",
            &[("days", num(i64::from(h / 24))), ("hours", num(i64::from(h % 24)))],
        )
    } else {
        tr.t_args("reward-strip-watch-days", &[("days", num(i64::from(h / 24)))])
    }
}

/// "45m", "6h 20m", "2d 3h".
pub fn watch_time(minutes: u32) -> String {
    watch_time_with(minutes, &crate::services::i18n::translator())
}

/// "$17.97".
pub fn usd(cents: u32) -> String {
    format!("${}.{:02}", grouped(u64::from(cents / 100)), cents % 100)
}

/// "1,234".
pub fn grouped(n: u64) -> String {
    let digits = n.to_string();
    let mut out = String::new();
    for (i, c) in digits.chars().enumerate() {
        if i > 0 && (digits.len() - i) % 3 == 0 {
            out.push(',');
        }
        out.push(c);
    }
    out
}

pub fn catch_up_view_with(totals: &CatchUp, tr: &Translator) -> Option<CatchUpView> {
    let mut stats = Vec::new();
    if totals.subs > 0 {
        let label = tr.t_args("reward-catch-up-subs", &[("count", num(i64::from(totals.subs)))]);
        stats.push(Stat { value: usd(totals.sub_cost_cents), label });
    }
    if totals.watch_minutes > 0 {
        stats.push(Stat { value: watch_time_with(totals.watch_minutes, tr), label: tr.t("reward-catch-up-watching") });
    }
    if totals.tickets > 0 {
        let label = tr.t_args("reward-catch-up-passes", &[("count", num(i64::from(totals.tickets)))]);
        stats.push(Stat { value: totals.tickets.to_string(), label });
    }
    if stats.is_empty() {
        return None;
    }
    let mut notes = vec![tr.t("reward-catch-up-note-shared-badges")];
    if totals.random > 0 {
        notes.push(tr.t_args("reward-catch-up-note-random-badges", &[("count", num(i64::from(totals.random)))]));
    }
    if totals.unpriced > 0 {
        notes.push(tr.t_args("reward-catch-up-note-unpriced-badges", &[("count", num(i64::from(totals.unpriced)))]));
    }
    if totals.estimated {
        notes.push(tr.t("reward-catch-up-note-estimated-badges"));
    }
    let floor = totals.random > 0 || totals.unpriced > 0;
    Some(CatchUpView {
        label: tr.t(if floor { "reward-catch-up-label-at-least" } else { "reward-catch-up-label" }),
        stats,
        notes,
    })
}

pub fn catch_up_view(totals: &CatchUp) -> Option<CatchUpView> {
    catch_up_view_with(totals, &crate::services::i18n::translator())
}

/// Where a campaign with an allow-list counts: up to three channels by name,
/// else how many.
fn channels_note_with(channels: &[String], tr: &Translator) -> Option<String> {
    match channels.len() {
        0 => None,
        1..=3 => {
            let joined = channels.join(", ");
            Some(tr.t_args("reward-earn-only-on", &[("channels", FluentValue::from(joined.as_str()))]))
        }
        n => Some(tr.t_args("reward-earn-only-on-count", &[("count", num(n as i64))])),
    }
}

/// What a strip row is made from.
pub struct RowSpec<'a> {
    pub key: &'a str,
    pub title: &'a str,
    pub image: &'a str,
    pub chips: Vec<EarnChip>,
    pub random_of: Option<u32>,
    pub channels: Option<&'a [String]>,
    pub ends_ms: Option<i64>,
}

/// A strip row with its time and notes worded in `tr`'s language, and every optional extra empty.
pub fn missing_row_for_with(spec: RowSpec<'_>, now: i64, tr: &Translator) -> MissingRow {
    let RowSpec { key, title, image, chips, random_of, channels, ends_ms } = spec;
    MissingRow {
        key: key.to_string(),
        title: title.to_string(),
        image: image.to_string(),
        icons_only: chips.len() >= 3,
        chips,
        random_note: random_of
            .filter(|n| *n > 1)
            .map(|n| tr.t_args("reward-earn-random", &[("count", num(i64::from(n)))])),
        channels_note: channels.and_then(|c| channels_note_with(c, tr)),
        time_left: time_left_with(ends_ms, now, tr),
        urgent: ends_ms.is_some_and(|end| end - now < 24 * 3_600_000),
        art: None,
        hint: None,
        random_hint: None,
        channels_hint: channels.filter(|c| c.len() > 3).map(|c| c.join(", ")),
        category: None,
        needs_link: false,
        link_prompt: None,
        progress: None,
        action: None,
    }
}

/// A strip row with its time and notes worded, and every optional extra empty.
pub fn missing_row_for(spec: RowSpec<'_>, now: i64) -> MissingRow {
    missing_row_for_with(spec, now, &crate::services::i18n::translator())
}

fn missing_row(badge: &MissingBadge, icons: &HashMap<String, String>, art: Option<&BadgeArt>, now: i64) -> MissingRow {
    let EarnPath { steps, random_of, channels, .. } = &badge.earn;
    let chips = steps
        .iter()
        .map(|s| EarnChip {
            kind: step_kind(s).into(),
            ticket: matches!(s, EarnStep::Purchase { ticket: true }),
            text: chip_text(s),
            hint: chip_hint(s),
            icon_url: icons.get(step_kind(s)).cloned(),
        })
        .collect();
    let mut row = missing_row_for(
        RowSpec {
            key: &badge.key,
            title: &badge.title,
            image: &badge.image_url,
            chips,
            random_of: *random_of,
            channels: channels.as_deref(),
            ends_ms: badge.ends_ms,
        },
        now,
    );
    row.art = art.cloned();
    row.channels_hint = None;
    row
}

/// The strip above the wall, from the standing.
pub fn missing_now(standing: &BadgeStanding, now: i64) -> MissingNow {
    let failed = standing.collection == CollectionState::Partial
        && standing.collection_reason.as_deref() == Some("fetch_failed");
    let loading = !standing.catalogue_ready || (standing.collection == CollectionState::Partial && !failed);
    let state = if standing.collection == CollectionState::Unavailable {
        "hidden"
    } else if loading {
        "loading"
    } else if failed {
        "failed"
    } else if standing.missing_now.is_empty() {
        "none"
    } else {
        "list"
    };
    let list = state == "list";
    MissingNow {
        state: state.into(),
        refreshing: standing.refreshing,
        closes: if list { closes_in(standing.missing_now[0].ends_ms, now) } else { String::new() },
        catch_up: if list { standing.catch_up.as_ref().and_then(catch_up_view) } else { None },
        rows: if list {
            standing
                .missing_now
                .iter()
                .map(|b| missing_row(b, &standing.earn_icons, standing.art.get(&b.key), now))
                .collect()
        } else {
            Vec::new()
        },
        stale_note: None,
    }
}

// ---- The badge blurb ----------------------------------------------------------

static WINDOW_LINE: Lazy<Regex> =
    Lazy::new(|| Regex::new(r"(?im)^[ \t]*(?:event duration|event time|available)[ \t]*:?[ \t]*(.+)$").unwrap());
static CAVEAT: Lazy<Regex> = Lazy::new(|| {
    Regex::new(r"(?i)\(([^)]*(?:don't count|do not count|not eligible|excluded|doesn't count)[^)]*)\)").unwrap()
});
static ISO_STAMP: Lazy<Regex> =
    Lazy::new(|| Regex::new(r"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?Z?").unwrap());
static SPACES: Lazy<Regex> = Lazy::new(|| Regex::new(r"[ \t]{2,}").unwrap());
static SPACE_PUNCT: Lazy<Regex> = Lazy::new(|| Regex::new(r"[ \t]+([.,])").unwrap());
static BLANK_LINES: Lazy<Regex> = Lazy::new(|| Regex::new(r"\n{3,}").unwrap());

/// Text with every ISO stamp cut out as an instant (read as UTC without a zone).
pub fn parts(text: &str) -> Vec<TextPart> {
    let mut out = Vec::new();
    let mut at = 0;
    for m in ISO_STAMP.find_iter(text) {
        let stamp = m.as_str();
        let bare = stamp.trim_end_matches(['Z', 'z']);
        let iso = if bare.len() == 16 { format!("{bare}:00Z") } else { format!("{bare}Z") };
        let Ok(when) = chrono::DateTime::parse_from_rfc3339(&iso) else { continue };
        if m.start() > at {
            out.push(TextPart { text: Some(text[at..m.start()].to_string()), ms: None });
        }
        out.push(TextPart { text: None, ms: Some(when.timestamp_millis()) });
        at = m.end();
    }
    if at < text.len() {
        out.push(TextPart { text: Some(text[at..].to_string()), ms: None });
    }
    out
}

/// The blurb as prose, the event-window line and an eligibility caveat.
pub fn split_blurb(raw: &str) -> (Vec<TextPart>, Vec<TextPart>, Option<String>) {
    let text = badge_window::decode_html_entities(raw);
    let mut rest = text.clone();
    let window = WINDOW_LINE.captures(&text).map(|c| {
        rest = rest.replacen(c.get(0).unwrap().as_str(), "", 1);
        c[1].trim().to_string()
    });
    let caveat = CAVEAT.captures(&rest.clone()).map(|c| {
        rest = rest.replacen(c.get(0).unwrap().as_str(), "", 1);
        c[1].trim().to_string()
    });
    let prose = SPACES.replace_all(&rest, " ");
    let prose = SPACE_PUNCT.replace_all(&prose, "$1");
    let prose = BLANK_LINES.replace_all(&prose, "\n\n");
    let prose = prose.trim();
    (parts(prose), window.map(|w| parts(&w)).unwrap_or_default(), caveat)
}

// ---- The wall -------------------------------------------------------------------

/// A badge version from the catalogue, with what the metadata cache holds for it.
struct Version<'a> {
    set_id: &'a str,
    version: &'a str,
    title: &'a str,
    description: &'a str,
    image: &'a str,
    meta: Option<&'a UniversalCacheEntry>,
}

fn metadata_key(set_id: &str, version: &str) -> String {
    format!("metadata:{set_id}-v{version}")
}

fn digits(text: &str) -> u64 {
    let d: String = text.chars().filter(char::is_ascii_digit).collect();
    d.parse().unwrap_or(0)
}

fn version_rank(id: &str) -> u64 {
    id.parse().unwrap_or(0)
}

/// A tile's place in the shared Newest First order (`standing.added`), and the
/// lowercased `<set>-v<version>` key that settles a tile the standing has no
/// place for yet.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Rank {
    pub order: Option<u32>,
    pub key: String,
}

/// Tiles, merged by title: the same title in another set keeps the first; a
/// higher version id of the title in the SAME set replaces it (a relaunch).
fn tiles(
    catalogue: &HelixBadgesResponse,
    metadata: &HashMap<String, UniversalCacheEntry>,
    windows: &HashMap<String, Vec<WindowRun>>,
    added: &HashMap<String, AddedDate>,
    art: &HashMap<String, BadgeArt>,
    owned: &HashSet<&str>,
    now: i64,
) -> Vec<(BadgeTile, Rank)> {
    let mut order: Vec<String> = Vec::new();
    let mut by_title: HashMap<String, (BadgeTile, Rank, String, String)> = HashMap::new();
    for set in &catalogue.data {
        for v in &set.versions {
            let image = if !v.image_url_4x.is_empty() { &v.image_url_4x } else { &v.image_url_2x };
            if v.title.is_empty() || image.is_empty() || set.set_id.is_empty() || v.id.is_empty() {
                continue;
            }
            let version = Version {
                set_id: &set.set_id,
                version: &v.id,
                title: &v.title,
                description: &v.description,
                image,
                meta: metadata.get(&metadata_key(&set.set_id, &v.id)),
            };
            let own_key = format!("{}/{}", set.set_id, v.id);
            let (tile, rank) = tile(&version, windows.get(&own_key), added.get(&own_key), art.get(&own_key), now);
            match by_title.get_mut(&v.title) {
                None => {
                    order.push(v.title.clone());
                    by_title.insert(v.title.clone(), (tile, rank, set.set_id.clone(), v.id.clone()));
                }
                Some(prev) if prev.2 == set.set_id && version_rank(&v.id) > version_rank(&prev.3) => {
                    let mut keys = std::mem::take(&mut prev.0.keys);
                    keys.push(own_key);
                    *prev = (BadgeTile { keys, ..tile }, rank, set.set_id.clone(), v.id.clone());
                }
                Some(prev) => prev.0.keys.push(own_key),
            }
        }
    }
    order
        .into_iter()
        .filter_map(|t| by_title.remove(&t))
        .map(|(mut tile, rank, _, _)| {
            tile.owned = tile.keys.iter().any(|k| owned.contains(k.as_str()));
            let (word, sheet_word) = words(tile.owned, tile.status.as_deref());
            tile.word = word.into();
            tile.sheet_word = sheet_word.into();
            (tile, rank)
        })
        .collect()
}

fn words(owned: bool, status: Option<&str>) -> (&'static str, &'static str) {
    if owned {
        return ("OWNED", "OWNED");
    }
    match status {
        Some("available") => ("AVAILABLE", "AVAILABLE NOW"),
        Some("coming-soon") => ("SOON", "COMING SOON"),
        // Only a window known to be over says so; no window says nothing.
        Some("expired") => ("ENDED", "NO LONGER EARNABLE"),
        _ => ("", ""),
    }
}

fn tile(
    v: &Version,
    runs: Option<&Vec<WindowRun>>,
    added: Option<&AddedDate>,
    art: Option<&BadgeArt>,
    now: i64,
) -> (BadgeTile, Rank) {
    let data = v.meta.map(|m| &m.data);
    let field = |key: &str| data.and_then(|d| d.get(key)).and_then(|x| x.as_str()).filter(|s| !s.is_empty());
    let usage = field("usage_stats").map(digits).unwrap_or(0);
    let status = runs.filter(|r| !r.is_empty()).map(|r| {
        match badge_window::status_at(r, now) {
            WindowStatus::Available => "available",
            WindowStatus::ComingSoon => "coming-soon",
            WindowStatus::Expired => "expired",
        }
        .to_string()
    });
    // Without the relay's written-up paragraph an older stored copy still opens with.
    let blurb = field("more_info")
        .map(|m| crate::commands::badge_metadata::without_blurb(m, data.and_then(|d| d.get("enrichment"))))
        .unwrap_or_else(|| v.description.to_string());
    let (prose, window, caveat) = split_blurb(&blurb);
    let tile = BadgeTile {
        key: format!("{}-{}", v.set_id, v.version),
        keys: vec![format!("{}/{}", v.set_id, v.version)],
        title: v.title.to_string(),
        image: v.image.to_string(),
        owned: false,
        status,
        word: String::new(),
        sheet_word: String::new(),
        prose,
        window,
        caveat,
        usage_label: (usage > 0).then(|| format!("{} users have this badge", grouped(usage))),
        info_url: field("info_url").map(str::to_string),
        // The date is the standing's (the index, else the feed); no cached
        // metadata date or campaign window stands in for it.
        added_ms: added.and_then(|a| a.ms).unwrap_or(0),
        added_label: added.and_then(|a| a.label.clone()),
        usage,
        art: art.cloned(),
    };
    let rank = Rank {
        order: added.map(|a| a.order),
        key: badge_index::index_key(v.set_id, v.version),
    };
    (tile, rank)
}

/// Newest first, by the place Rust gave each badge in the shared Newest First
/// order (`badge_index`), so the wall, the gallery and the site agree. A tile
/// the standing has no place for yet leads, as an undated badge does, and the
/// lowercased key settles those.
pub fn order(mut tiles: Vec<(BadgeTile, Rank)>, sort: Sort) -> Vec<BadgeTile> {
    tiles.sort_by(|(_, a), (_, b)| a.order.cmp(&b.order).then_with(|| a.key.cmp(&b.key)));
    let newest: Vec<BadgeTile> = tiles.into_iter().map(|(t, _)| t).collect();
    let lead = |status: &str, list: Vec<BadgeTile>| {
        let (mut first, rest): (Vec<_>, Vec<_>) = list.into_iter().partition(|t| t.status.as_deref() == Some(status));
        first.extend(rest);
        first
    };
    match sort {
        Sort::Newest => newest,
        Sort::Oldest => newest.into_iter().rev().collect(),
        Sort::Available => lead("available", newest),
        Sort::Soon => lead("coming-soon", newest),
        // A stable sort keeps the Newest order within equal counts.
        Sort::Usage => {
            let mut list = newest;
            list.sort_by(|a, b| b.usage.cmp(&a.usage));
            list
        }
    }
}

/// True when the standing placed its own catalogue but some tile built from the
/// wall's list has no place (the two reads saw different lists). An empty map
/// means the dates task failed, and asking again would not change that.
fn has_unplaced(added: &HashMap<String, AddedDate>, built: &[(BadgeTile, Rank)]) -> bool {
    !added.is_empty() && built.iter().any(|(_, rank)| rank.order.is_none())
}

/// The wall in `sort`, from the standing and the caches. Kicks the session's
/// metadata backfill once.
pub async fn get(app: &crate::rt::AppHandle, sort: Sort, force: bool) -> BadgeWall {
    // A forced read (pull to refresh) takes Twitch's current list; otherwise
    // the cached one, which may be days old. First, so the standing (and its
    // missing strip, built from the cached list) sees it too.
    let fresh = if force { crate::commands::badges::refresh_global_badges().await.ok() } else { None };
    let standing = crate::services::badge_standing::get_standing(app, force).await;
    let catalogue = match fresh {
        Some(r) if !r.data.is_empty() => Some(r),
        _ => match crate::commands::badges::get_cached_global_badges().await {
            Ok(Some(r)) if !r.data.is_empty() => Some(r),
            _ => crate::commands::badges::fetch_global_badges().await.ok(),
        },
    };
    let now = chrono::Utc::now().timestamp_millis();
    let missing = missing_now(&standing, now);
    let Some(mut catalogue) = catalogue else {
        return BadgeWall {
            loading: true,
            tiles: Vec::new(),
            count_label: String::new(),
            sync_left: SYNC_LEFT.load(Ordering::Acquire),
            missing,
            next_change_ms: standing.next_change_ms,
        };
    };
    // The badges the index marks gone (a misspelled twin Twitch still lists)
    // are on no wall.
    if !standing.hidden.is_empty() {
        let hidden: HashSet<&str> = standing.hidden.iter().map(String::as_str).collect();
        for set in &mut catalogue.data {
            let set_id = set.set_id.clone();
            set.versions
                .retain(|v| !hidden.contains(crate::services::badge_index::index_key(&set_id, &v.id).as_str()));
        }
        catalogue.data.retain(|s| !s.versions.is_empty());
    }
    let keys: Vec<String> = catalogue
        .data
        .iter()
        .flat_map(|s| s.versions.iter().map(|v| metadata_key(&s.set_id, &v.id)))
        .collect();
    // On the blocking pool: the read waits for the cache's start-up migrations.
    let metadata = tauri::async_runtime::spawn_blocking(move || {
        universal_cache_service::get_cached_items_batch(CacheType::Badge, &keys)
    })
    .await
    .ok()
    .and_then(Result::ok)
    .unwrap_or_default();
    let owned: HashSet<&str> = standing.owned.iter().map(String::as_str).collect();
    let mut built = tiles(&catalogue, &metadata, &standing.windows, &standing.added, &standing.art, &owned, now);
    // A badge in this list that the standing's own catalogue read lacked (a forced
    // refresh landed between the two reads) has no place yet. Ask once more
    // rather than lead the wall with it until the next re-read.
    if has_unplaced(&standing.added, &built) {
        let again = crate::services::badge_standing::get_standing(app, false).await;
        built = tiles(&catalogue, &metadata, &again.windows, &again.added, &again.art, &owned, now);
    }
    let owned_count = built.iter().filter(|(t, _)| t.owned).count();
    let total = built.len();
    let forced_candidates = if force {
        force_refresh_candidates(&built, &metadata)
    } else {
        Vec::new()
    };
    start_backfill(app);
    if force && !forced_candidates.is_empty() {
        start_forced_refresh(app, forced_candidates);
    }
    wake_at_next_change(app, standing.next_change_ms, now);
    BadgeWall {
        loading: false,
        tiles: order(built, sort),
        count_label: if total > 0 { format!("{} of {} collected", grouped(owned_count as u64), grouped(total as u64)) } else { String::new() },
        sync_left: SYNC_LEFT.load(Ordering::Acquire),
        missing,
        next_change_ms: standing.next_change_ms,
    }
}

/// When the next earn window opens or closes, tell the wall to read again, so
/// tiles and the missing strip move on their own. One timer per boundary,
/// clamped to a second and six hours (a later wall read sets the next one).
fn wake_at_next_change(app: &crate::rt::AppHandle, next: Option<i64>, now: i64) {
    static SCHEDULED: AtomicI64 = AtomicI64::new(0);
    let Some(at) = next else { return };
    if SCHEDULED.swap(at, Ordering::AcqRel) == at {
        return;
    }
    let delay = (at - now + 500).clamp(1_000, 6 * 3_600_000) as u64;
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(std::time::Duration::from_millis(delay)).await;
        if SCHEDULED.load(Ordering::Acquire) == at {
            SCHEDULED.store(0, Ordering::Release);
            use tauri::Emitter;
            let _ = app.emit("badge-standing-changed", ());
        }
    });
}

/// Once per session: fetch the metadata the cache lacks, five at a time,
/// announcing what is left, then tell the wall to read again.
fn start_backfill(app: &crate::rt::AppHandle) {
    if BACKFILL_STARTED.swap(true, Ordering::AcqRel) {
        return;
    }
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        use tauri::Emitter;
        let missing = crate::commands::badges::get_badges_missing_metadata().await.unwrap_or_default();
        if missing.is_empty() {
            return;
        }
        log::info!("[BadgeWall] fetching metadata for {} badges", missing.len());
        let total = missing.len() as u32;
        SYNC_LEFT.store(total, Ordering::Release);
        let _ = app.emit(SYNC_EVENT, serde_json::json!({ "left": total }));
        for (i, batch) in missing.chunks(5).enumerate() {
            let fetches = batch.iter().map(|(set, version)| {
                crate::commands::badge_metadata::fetch_badge_metadata(set.clone(), version.clone(), None)
            });
            futures::future::join_all(fetches).await;
            let left = total.saturating_sub(((i + 1) * 5) as u32);
            SYNC_LEFT.store(left, Ordering::Release);
            let _ = app.emit(SYNC_EVENT, serde_json::json!({ "left": left }));
        }
        SYNC_LEFT.store(0, Ordering::Release);
        let _ = app.emit("badge-standing-changed", ());
    });
}

/// Badges whose cached metadata should be re-fetched on an explicit manual
/// refresh (SN-855): missing or stale cache entries, plus the newest unowned
/// badges that still have no resolved earn window (or are coming soon), so
/// newly opened badges leave the greyed-out state without re-scraping hundreds
/// of historical permanent badges.
fn force_refresh_candidates(
    built: &[(BadgeTile, Rank)],
    metadata: &HashMap<String, UniversalCacheEntry>,
) -> Vec<(String, String)> {
    const RECENT_UNRESOLVED_LIMIT: usize = 24;
    const TOTAL_LIMIT: usize = 30;

    let mut ordered: Vec<&(BadgeTile, Rank)> = built.iter().collect();
    ordered.sort_by(|(ta, ra), (tb, rb)| {
        ra.order
            .cmp(&rb.order)
            .then_with(|| tb.added_ms.cmp(&ta.added_ms))
            .then_with(|| ta.title.cmp(&tb.title))
    });

    let mut out: Vec<(String, String)> = Vec::new();
    let mut seen: HashSet<(String, String)> = HashSet::new();
    fn push_tile(
        tile: &BadgeTile,
        out: &mut Vec<(String, String)>,
        seen: &mut HashSet<(String, String)>,
        limit: usize,
    ) {
        for raw_key in &tile.keys {
            if out.len() >= limit {
                return;
            }
            if let Some((set_id, version)) = raw_key.split_once('/') {
                let pair = (set_id.to_string(), version.to_string());
                if seen.insert(pair.clone()) {
                    out.push(pair);
                }
            }
        }
    }

    for (tile, _) in &ordered {
        if out.len() >= TOTAL_LIMIT {
            break;
        }
        let needs_cache_refresh = tile.keys.iter().any(|raw_key| {
            let Some((set_id, version)) = raw_key.split_once('/') else { return false };
            match metadata.get(&metadata_key(set_id, version)) {
                None => true,
                Some(entry) => crate::commands::badge_metadata::needs_another_fetch(
                    &entry.metadata.source,
                    &entry.data,
                ),
            }
        });
        if needs_cache_refresh {
            push_tile(tile, &mut out, &mut seen, TOTAL_LIMIT);
        }
    }

    let mut inspected_recent = 0usize;
    for (tile, _) in &ordered {
        if out.len() >= TOTAL_LIMIT || inspected_recent >= RECENT_UNRESOLVED_LIMIT {
            break;
        }
        if tile.owned {
            continue;
        }
        inspected_recent += 1;
        if tile.status.is_none() || tile.status.as_deref() == Some("coming-soon") {
            push_tile(tile, &mut out, &mut seen, TOTAL_LIMIT);
        }
    }
    out
}

/// Re-scrape `candidates` with `force = Some(true)` and announce when done so
/// manual pull-to-refresh is never blocked by the one-shot `BACKFILL_STARTED`
/// latch (SN-855).
fn start_forced_refresh(app: &crate::rt::AppHandle, candidates: Vec<(String, String)>) {
    if FORCE_REFRESH_RUNNING.swap(true, Ordering::AcqRel) {
        return;
    }
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        struct ResetGuard;
        impl Drop for ResetGuard {
            fn drop(&mut self) {
                FORCE_REFRESH_RUNNING.store(false, Ordering::Release);
            }
        }
        let _guard = ResetGuard;
        use tauri::Emitter;
        let total = candidates.len() as u32;
        SYNC_LEFT.store(total, Ordering::Release);
        let _ = app.emit(SYNC_EVENT, serde_json::json!({ "left": total }));
        for (i, batch) in candidates.chunks(5).enumerate() {
            let fetches = batch.iter().map(|(set, version)| {
                crate::commands::badge_metadata::fetch_badge_metadata(
                    set.clone(),
                    version.clone(),
                    Some(true),
                )
            });
            futures::future::join_all(fetches).await;
            let left = total.saturating_sub(((i + 1) * 5) as u32);
            SYNC_LEFT.store(left, Ordering::Release);
            let _ = app.emit(SYNC_EVENT, serde_json::json!({ "left": left }));
        }
        SYNC_LEFT.store(0, Ordering::Release);
        let _ = app.emit("badge-standing-changed", ());
    });
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::commands::badges::{HelixBadgeSet, HelixBadgeVersion};

    fn version(id: &str, title: &str) -> HelixBadgeVersion {
        HelixBadgeVersion {
            id: id.into(),
            image_url_1x: String::new(),
            image_url_2x: format!("2x-{title}-{id}"),
            image_url_4x: format!("4x-{title}-{id}"),
            title: title.into(),
            description: format!("About {title}"),
            click_action: None,
            click_url: None,
        }
    }

    fn catalogue() -> HelixBadgesResponse {
        HelixBadgesResponse {
            data: vec![
                HelixBadgeSet { set_id: "glhf".into(), versions: vec![version("1", "GLHF"), version("2", "GLHF")] },
                HelixBadgeSet { set_id: "other".into(), versions: vec![version("1", "GLHF"), version("1", "Mouse")] },
                HelixBadgeSet { set_id: "bare".into(), versions: vec![version("1", "")] },
            ],
        }
    }

    #[test]
    fn tiles_merge_by_title_and_a_relaunch_replaces() {
        let owned: HashSet<&str> = HashSet::from(["other/1"]);
        let built = tiles(&catalogue(), &HashMap::new(), &HashMap::new(), &HashMap::new(), &HashMap::new(), &owned, 0);
        let titles: Vec<&str> = built.iter().map(|(t, _)| t.title.as_str()).collect();
        assert_eq!(titles, ["GLHF", "Mouse"]);
        let glhf = &built[0].0;
        // Version 2 of the same set replaced version 1; the other set's copy merged in.
        assert_eq!(glhf.key, "glhf-2");
        assert_eq!(glhf.keys, ["glhf/1", "glhf/2", "other/1"]);
        assert!(glhf.owned);
        assert_eq!(glhf.word, "OWNED");
        assert_eq!(glhf.image, "4x-GLHF-2");
    }

    fn tile_at(key: &str, order: Option<u32>, usage: u64, status: Option<&str>) -> (BadgeTile, Rank) {
        (
            BadgeTile {
                key: key.into(),
                keys: vec![],
                title: key.into(),
                image: String::new(),
                owned: false,
                status: status.map(str::to_string),
                word: String::new(),
                sheet_word: String::new(),
                prose: vec![],
                window: vec![],
                caveat: None,
                usage_label: None,
                info_url: None,
                added_ms: 0,
                added_label: None,
                usage,
                art: None,
            },
            Rank { order, key: key.to_lowercase() },
        )
    }

    fn keys(list: Vec<BadgeTile>) -> Vec<String> {
        list.into_iter().map(|t| t.key).collect()
    }

    #[test]
    fn the_five_orders() {
        let set = || {
            vec![
                tile_at("a", Some(3), 5, None),
                tile_at("b", Some(1), 1, Some("coming-soon")),
                tile_at("c", None, 9, Some("available")),
                tile_at("d", Some(2), 5, Some("available")),
            ]
        };
        // "c" has no date yet: a badge Twitch just added, so it is the newest.
        assert_eq!(keys(order(set(), Sort::Newest)), ["c", "b", "d", "a"]);
        assert_eq!(keys(order(set(), Sort::Oldest)), ["a", "d", "b", "c"]);
        assert_eq!(keys(order(set(), Sort::Available)), ["c", "d", "b", "a"]);
        assert_eq!(keys(order(set(), Sort::Soon)), ["b", "c", "d", "a"]);
        assert_eq!(keys(order(set(), Sort::Usage)), ["c", "d", "a", "b"]);
    }

    const ORDER_FIXTURE: &str = include_str!("../../tests/fixtures/badgeOrder.fixture.json");

    fn added_of(entries: &[(&str, u32, Option<&str>)]) -> HashMap<String, AddedDate> {
        entries
            .iter()
            .map(|(key, order, label)| {
                (
                    key.to_string(),
                    AddedDate {
                        ms: label.map(|_| 1_774_828_800_000),
                        precision: label.map(|_| "day".to_string()),
                        label: label.map(String::from),
                        order: *order,
                    },
                )
            })
            .collect()
    }

    fn metadata_entry(id: &str, data: serde_json::Value) -> UniversalCacheEntry {
        UniversalCacheEntry {
            id: id.into(),
            cache_type: CacheType::Badge,
            data,
            metadata: universal_cache_service::CacheMetadata {
                timestamp: 0,
                expiry_days: 1,
                source: "badgebase".into(),
                version: 1,
            },
            position: Some(5),
        }
    }

    #[test]
    fn a_merged_tile_takes_its_date_and_place_from_the_version_it_shows() {
        // 30 March 2026 at midnight UTC, as the standing would hand it over.
        let dates = added_of(&[("glhf/1", 0, None), ("glhf/2", 5, Some("30 March 2026")), ("other/1", 1, None)]);
        let built = tiles(&catalogue(), &HashMap::new(), &HashMap::new(), &dates, &HashMap::new(), &HashSet::new(), 0);
        let (glhf, rank) = &built[0];
        // Version 2 replaced version 1 and the other set's copy merged in; the
        // tile is dated and placed by the version it shows.
        assert_eq!(glhf.key, "glhf-2");
        assert_eq!(glhf.added_ms, 1_774_828_800_000);
        assert_eq!(glhf.added_label.as_deref(), Some("30 March 2026"));
        assert_eq!(rank, &Rank { order: Some(5), key: "glhf-v2".into() });
    }

    #[test]
    fn an_undated_tile_shows_no_date_whatever_the_metadata_says() {
        // The scraped date and the campaign window used to date a tile ("30 March
        // 2026" read as 0 there, the window as a stand-in); neither is read now.
        let mut metadata = HashMap::new();
        metadata.insert(
            "metadata:glhf-v2".to_string(),
            metadata_entry(
                "metadata:glhf-v2",
                serde_json::json!({
                    "date_added": "30 March 2026",
                    "enrichment": { "starts_utc": "2026-03-01T00:00:00Z" }
                }),
            ),
        );
        let built = tiles(&catalogue(), &metadata, &HashMap::new(), &HashMap::new(), &HashMap::new(), &HashSet::new(), 0);
        let (glhf, rank) = &built[0];
        assert_eq!(glhf.added_ms, 0);
        assert_eq!(glhf.added_label, None);
        assert_eq!(rank.order, None);
    }

    #[test]
    fn the_wall_sorts_newest_by_the_shared_places() {
        #[derive(serde::Deserialize)]
        struct Entry {
            key: String,
        }
        #[derive(serde::Deserialize)]
        struct Case {
            name: String,
            entries: Vec<Entry>,
            expected: Vec<String>,
        }
        #[derive(serde::Deserialize)]
        struct Fixture {
            order: Vec<Case>,
        }
        let fixture: Fixture = serde_json::from_str(ORDER_FIXTURE).unwrap();
        for case in fixture.order {
            // Each key's place is its index in the expected list; fed in reverse,
            // the wall must lay the tiles out by it.
            let tiles: Vec<(BadgeTile, Rank)> = case
                .entries
                .iter()
                .rev()
                .map(|e| {
                    let place = case.expected.iter().position(|k| *k == e.key).unwrap() as u32;
                    tile_at(&e.key, Some(place), 0, None)
                })
                .collect();
            assert_eq!(keys(order(tiles, Sort::Newest)), case.expected, "{}", case.name);
        }
    }

    #[test]
    fn tiles_with_no_place_lead_and_settle_by_key() {
        let list = vec![
            tile_at("b", Some(0), 0, None),
            tile_at("z", None, 0, None),
            tile_at("m", None, 0, None),
        ];
        assert_eq!(keys(order(list, Sort::Newest)), ["m", "z", "b"]);
    }

    #[test]
    fn a_tile_with_no_place_asks_for_the_standing_once_more() {
        let placed = vec![tile_at("a", Some(0), 0, None)];
        let unplaced = vec![tile_at("a", Some(0), 0, None), tile_at("b", None, 0, None)];
        let dates = added_of(&[("a/1", 0, None)]);
        assert!(!has_unplaced(&dates, &placed));
        assert!(has_unplaced(&dates, &unplaced));
        // A standing whose dates task failed has no map at all: asking again is no help.
        assert!(!has_unplaced(&HashMap::new(), &unplaced));
    }

    #[test]
    fn the_wall_retries_the_standing_once_when_a_tile_has_no_place() {
        let src = include_str!("badge_wall.rs").replace("\r\n", "\n");
        let start = src.find("pub async fn get(").unwrap();
        let body = &src[start..start + src[start..].find("\n}\n").unwrap()];
        let check = body.find("if has_unplaced(&standing.added, &built) {").unwrap();
        assert!(body[check..].contains("get_standing(app, false).await"));
        // The first read and the single retry, nothing more.
        assert_eq!(body.matches("get_standing(app,").count(), 2);
    }

    #[test]
    fn the_blurb_splits_into_prose_window_and_caveat() {
        let (prose, window, caveat) = split_blurb(
            "Watch 30 minutes of any stream.  (Prime subs don&#39;t count)\nEvent duration: 2026-10-01T17:00Z to Oct 9",
        );
        assert_eq!(prose, vec![TextPart { text: Some("Watch 30 minutes of any stream.".into()), ms: None }]);
        assert_eq!(caveat.as_deref(), Some("Prime subs don't count"));
        assert_eq!(window[0].ms, Some(chrono::DateTime::parse_from_rfc3339("2026-10-01T17:00:00Z").unwrap().timestamp_millis()));
        assert_eq!(window[1].text.as_deref(), Some(" to Oct 9"));
    }

    #[test]
    fn words_for_time_and_money() {
        assert_eq!(time_left(Some(3 * 86_400_000), 0), "3d left");
        assert_eq!(time_left(Some(5 * 3_600_000), 0), "5h left");
        assert_eq!(time_left(Some(60_000), 0), "ends soon");
        assert_eq!(time_left(Some(0), 1), "ending");
        assert_eq!(time_left(None, 0), "");
        assert_eq!(closes_in(Some(30 * 60_000), 0), "soon");
        assert_eq!(watch_time(45), "45m");
        assert_eq!(watch_time(380), "6h 20m");
        assert_eq!(watch_time(51 * 60), "2d 3h");
        assert_eq!(usd(1797), "$17.97");
        assert_eq!(grouped(1_234_567), "1,234,567");
        assert_eq!(chip_text(&EarnStep::Watch { minutes: Some(20), days: Some(3) }), "20 min × 3d");
        assert_eq!(chip_hint(&EarnStep::Subscribe { count: Some(2) }), "Subscribe or gift 2 subscriptions");
    }

    #[test]
    fn words_translate_to_other_locales() {
        let de = Translator::new(sn_i18n::LocaleId::De);
        assert_eq!(time_left_with(Some(13 * 86_400_000), 0, &de), "noch 13 T.");
        assert_eq!(closes_in_with(Some(13 * 86_400_000), 0, &de), "in 13 T.");
        assert_eq!(watch_time_with(63, &de), "1 Std. 3 Min.");
        assert_eq!(chip_text_with(&EarnStep::Watch { minutes: Some(120), days: None }, &de), "2 Std.");
        assert_eq!(chip_hint_with(&EarnStep::Watch { minutes: Some(120), days: None }, &de), "2 Std. schauen");
        let ja = Translator::new(sn_i18n::LocaleId::Ja);
        assert_ne!(time_left_with(Some(3 * 86_400_000), 0, &ja), "3d left");
        assert_ne!(closes_in_with(Some(3 * 86_400_000), 0, &ja), "in 3d");
        assert_ne!(chip_text_with(&EarnStep::Watch { minutes: Some(120), days: None }, &ja), "2 hr");
    }

    #[test]
    fn catch_up_reads_as_a_floor_with_draws() {
        let view = catch_up_view(&CatchUp {
            subs: 3,
            sub_cost_cents: 1797,
            watch_minutes: 120,
            tickets: 0,
            random: 1,
            unpriced: 0,
            estimated: false,
        })
        .unwrap();
        assert_eq!(view.label, "To catch up, at least");
        assert_eq!(view.stats[0], Stat { value: "$17.97".into(), label: "in 3 subs".into() });
        assert_eq!(view.stats[1], Stat { value: "2h".into(), label: "of watching".into() });
        assert_eq!(view.notes.len(), 2);
    }

    const SHARP_A: &str = "34d2d3cad154dbffb1ce314ce9cbbaf767dccbfdce7c9acc739edb19eac42401.9801d687fca7d8744e77290e289a35535eeea91bac87bf28e3039d580ea7d605";

    fn art_for(i: &str) -> BadgeArt {
        BadgeArt { i: i.into(), a: SHARP_A.into() }
    }

    #[test]
    fn tiles_and_missing_rows_carry_the_art_of_the_version_they_show() {
        let art = HashMap::from([
            ("glhf/2".to_string(), art_for("4x-GLHF-2")),
            // glhf/1 is merged into the GLHF tile but not the version it shows, so its
            // art must never reach that tile. (other/1 is also the Mouse tile's own key
            // in this catalogue, so it cannot stand in for a merged-in version.)
            ("glhf/1".to_string(), art_for("4x-GLHF-1")),
        ]);
        let built = tiles(&catalogue(), &HashMap::new(), &HashMap::new(), &HashMap::new(), &art, &HashSet::new(), 0);
        let glhf = &built[0].0;
        let mouse = &built[1].0;
        // The merged tile shows glhf/2, so it carries glhf/2's art and never a
        // merged-in version's.
        assert_eq!(glhf.art, Some(art_for("4x-GLHF-2")));
        assert_eq!(mouse.art, None);
        let wire = serde_json::to_value(glhf).unwrap();
        assert_eq!(wire["art"]["i"], "4x-GLHF-2");
        assert_eq!(wire["art"]["a"], SHARP_A);
        // Left out, not null, when there is none.
        assert!(serde_json::to_value(mouse).unwrap().get("art").is_none());

        let badge = MissingBadge {
            key: "glhf/2".into(),
            set_id: "glhf".into(),
            version: "2".into(),
            title: "GLHF".into(),
            image_url: "4x-GLHF-2".into(),
            ends_ms: None,
            earn: crate::services::badge_earn::earn_path(None, None),
            category: None,
        };
        let row = missing_row(&badge, &HashMap::new(), art.get(&badge.key), 0);
        assert_eq!(row.art, Some(art_for("4x-GLHF-2")));
        let bare = missing_row(&badge, &HashMap::new(), None, 0);
        assert!(serde_json::to_value(&bare).unwrap().get("art").is_none());

        // Every path hands the standing's art on: the strip and both wall reads.
        let src = include_str!("badge_wall.rs").replace("\r\n", "\n");
        let body_of = |head: &str| {
            let start = src.find(head).unwrap();
            src[start..start + src[start..].find("\n}\n").unwrap()].to_string()
        };
        assert!(body_of("pub fn missing_now(").contains("missing_row(b, &standing.earn_icons, standing.art.get(&b.key), now)"));
        let body = body_of("pub async fn get(");
        assert!(body.contains("&standing.added, &standing.art, &owned, now)"));
        assert!(body.contains("&again.added, &again.art, &owned, now)"));
    }

    #[test]
    fn force_refresh_candidates_picks_missing_and_recent_unresolved_badges() {
        let owned: HashSet<&str> = HashSet::from(["other/1"]);
        let built = tiles(&catalogue(), &HashMap::new(), &HashMap::new(), &HashMap::new(), &HashMap::new(), &owned, 0);
        // With empty metadata cache, every uncached tile version is a candidate.
        let all_missing = force_refresh_candidates(&built, &HashMap::new());
        assert!(all_missing.contains(&("glhf".into(), "2".into())));
        assert!(all_missing.contains(&("other".into(), "1".into())));

        // Even when cached as socket-enrichment with no resolved window, unowned
        // recent tiles with status == None are still included on forced refresh (SN-855).
        let unowned_built = tiles(&catalogue(), &HashMap::new(), &HashMap::new(), &HashMap::new(), &HashMap::new(), &HashSet::new(), 0);
        let mut meta = HashMap::new();
        for (set_id, ver) in [("glhf", "1"), ("glhf", "2"), ("other", "1")] {
            let k = metadata_key(set_id, ver);
            meta.insert(
                k.clone(),
                universal_cache_service::UniversalCacheEntry {
                    id: k,
                    cache_type: CacheType::Badge,
                    data: serde_json::json!({
                        "more_info": "Watch any channel",
                        "usage_stats": "100 users",
                        "badgebase_supplemented": true
                    }),
                    metadata: universal_cache_service::CacheMetadata {
                        timestamp: 0,
                        expiry_days: 0,
                        source: crate::commands::badge_metadata::ENRICHMENT_SOURCE.into(),
                        version: 1,
                    },
                    position: None,
                },
            );
        }
        let cached_unresolved = force_refresh_candidates(&unowned_built, &meta);
        assert!(cached_unresolved.contains(&("glhf".into(), "2".into())));
        // Owned tiles with already-supplemented enrichment are skipped on forced refresh.
        let owned_cached = force_refresh_candidates(&built, &meta);
        assert!(!owned_cached.contains(&("glhf".into(), "2".into())));

        // Owned tiles with thin, unsupplemented enrichment ARE picked once so BadgeBase can enrich them.
        let mut thin_meta = meta.clone();
        thin_meta.get_mut(&metadata_key("glhf", "2")).unwrap().data = serde_json::json!({
            "more_info": "Reach Level 9 during Bonus Round",
            "usage_stats": null
        });
        let thin_candidates = force_refresh_candidates(&built, &thin_meta);
        assert!(thin_candidates.contains(&("glhf".into(), "2".into())));
    }
}
