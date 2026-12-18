use crate::services::universal_cache_service::{cache_item, get_cached_item, CacheType};
use log::debug;
use once_cell::sync::Lazy;
use regex::Regex;
use scraper::{Html, Selector};
use serde::{Deserialize, Serialize};

/// Cache `source` marking a `metadata:{set}-v{ver}` entry as relay-supplied
/// enrichment. Thin relay stubs (missing an earn window, usage stats, or event
/// details) can be supplemented once from BadgeBase while keeping authoritative
/// relay fields (`enrichment.starts_utc`, `category`, `channels`, `related`).
pub const ENRICHMENT_SOURCE: &str = "socket-enrichment";

/// Minimum wait before retrying BadgeBase for an `ENRICHMENT_SOURCE` entry that
/// still looked thin after a previous check (e.g. page 404 or not filled out yet).
pub const BADGEBASE_RETRY_COOLDOWN_MS: i64 = 24 * 60 * 60 * 1000;

fn is_false(v: &bool) -> bool {
    !*v
}

/// Normalize a paragraph for duplicate detection: collapse whitespace, drop
/// trailing sentence punctuation, and lowercase so `"Prime subscriptions do not
/// count"` and `"Prime subscriptions do not count."` collapse into one line.
fn normalize_dedupe_key(s: &str) -> String {
    let collapsed = s.split_whitespace().collect::<Vec<_>>().join(" ");
    collapsed
        .trim_end_matches(['.', '!', '?'])
        .trim()
        .to_lowercase()
}

/// Drop duplicate paragraphs (ignoring case and trailing `.` / `!` / `?`) while
/// preserving original order and paragraph breaks.
pub(crate) fn dedupe_paragraphs(text: &str) -> String {
    let mut seen = std::collections::HashSet::new();
    let mut out = Vec::new();
    for para in text.split("\n\n") {
        let trimmed = para.trim();
        if trimmed.is_empty() {
            continue;
        }
        let key = normalize_dedupe_key(trimmed);
        if seen.insert(key) {
            out.push(trimmed);
        }
    }
    out.join("\n\n")
}

/// Discord-only markup that must never reach the desktop: custom emoji
/// `<:name:id>` / `<a:name:id>` and role/user/channel mentions `<@…>` / `<#…>`.
/// The relay composes some fields (e.g. `related`) with these for its Discord
/// post, and that same text rides into the drop payload.
static DISCORD_TOKEN_RE: Lazy<Regex> =
    Lazy::new(|| Regex::new(r"<a?:\w+:\d+>|<[@#][!&]?\d+>").unwrap());

/// Strip Discord markup and collapse whitespace so relay-supplied text renders
/// cleanly in the desktop badge panel.
fn clean_text(s: &str) -> String {
    let stripped = DISCORD_TOKEN_RE.replace_all(s, " ");
    stripped.split_whitespace().collect::<Vec<_>>().join(" ")
}

/// Fractional seconds in an ISO timestamp (`...:00.000Z`).
static ISO_FRACTION_RE: Lazy<Regex> =
    Lazy::new(|| Regex::new(r"\.\d+(Z|[+-]\d{2}:?\d{2})").unwrap());

/// Drop fractional seconds so the timestamp is second-precision (`...:00Z`). The
/// panel's inline date converter only matches to seconds, so a millisecond
/// timestamp otherwise loses its `Z` (parsed as local, not UTC) and leaves a
/// literal `.000Z` in the rendered text.
fn normalize_iso(s: &str) -> String {
    ISO_FRACTION_RE.replace(s, "$1").into_owned()
}

const MONTH_NAMES: &str =
    "january|february|march|april|may|june|july|august|september|october|november|december";

/// A prose date RANGE: "July 23 through July 25", "July 23 - August 2",
/// "July 23, 2026 to July 25". An optional ", YYYY" after each day is tolerated
/// and ignored — a range renders year-less so the app applies the current year.
static PROSE_RANGE_RE: Lazy<Regex> = Lazy::new(|| {
    Regex::new(&format!(
        r"(?i)\b({m})\s+(\d{{1,2}})(?:st|nd|rd|th)?(?:,?\s*\d{{4}})?\s*(?:through|thru|to|until|[-–—])\s*(?:({m})\s+)?(\d{{1,2}})(?:st|nd|rd|th)?\b",
        m = MONTH_NAMES
    ))
    .unwrap()
});

/// A single EXPLICIT date with a year (and optional time): "July 25, 2026",
/// "July 25 2026 at 17:00 UTC". Rendered as ISO so the app reads it as UTC.
static PROSE_SINGLE_RE: Lazy<Regex> = Lazy::new(|| {
    Regex::new(&format!(
        r"(?i)\b({m})\s+(\d{{1,2}})(?:st|nd|rd|th)?,?\s+(\d{{4}})(?:\s+(?:at\s+)?(\d{{1,2}}):(\d{{2}}))?",
        m = MONTH_NAMES
    ))
    .unwrap()
});

/// 1-based month from a full month name, any casing. Shared with the badge
/// window classifier so there is one month table for full names.
pub(crate) fn month_index(m: &str) -> Option<u32> {
    [
        "january",
        "february",
        "march",
        "april",
        "may",
        "june",
        "july",
        "august",
        "september",
        "october",
        "november",
        "december",
    ]
    .iter()
    .position(|&n| n == m.to_lowercase())
    .map(|i| i as u32 + 1)
}

fn month_abbr(m: &str) -> &'static str {
    const ABBR: [&str; 12] = [
        "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
    ];
    month_index(m).map(|i| ABBR[(i - 1) as usize]).unwrap_or("")
}

/// Today's date as "D Month YYYY" (e.g. "23 July 2026") — the same human shape
/// badgebase uses for Date of Addition, so it both displays cleanly and sorts.
fn today_date_string() -> String {
    use chrono::{Datelike, Local};
    let dt = Local::now();
    const MONTHS: [&str; 12] = [
        "January",
        "February",
        "March",
        "April",
        "May",
        "June",
        "July",
        "August",
        "September",
        "October",
        "November",
        "December",
    ];
    format!("{} {} {}", dt.day(), MONTHS[(dt.month() - 1) as usize], dt.year())
}

/// Recover an earn window from our own enricher prose so a badge with no
/// authoritative campaign window can still be placed in time. Tries a range
/// first (rendered "Mon D - Mon D"; the app fills the current year), then a
/// single explicit date with a year (rendered ISO; the app reads it as UTC).
/// Returns a value ready to follow "Event duration: ".
fn extract_prose_window(text: &str) -> Option<String> {
    if let Some(c) = PROSE_RANGE_RE.captures(text) {
        let m1 = month_abbr(c.get(1)?.as_str());
        if !m1.is_empty() {
            let d1 = c.get(2)?.as_str();
            let m2 = c
                .get(3)
                .map(|m| month_abbr(m.as_str()))
                .filter(|s| !s.is_empty())
                .unwrap_or(m1);
            let d2 = c.get(4)?.as_str();
            return Some(format!("{} {} - {} {}", m1, d1, m2, d2));
        }
    }
    if let Some(c) = PROSE_SINGLE_RE.captures(text) {
        if let Some(mo) = month_index(c.get(1)?.as_str()) {
            let day: u32 = c.get(2)?.as_str().parse().ok()?;
            let year: i32 = c.get(3)?.as_str().parse().ok()?;
            let hour: u32 = c.get(4).and_then(|h| h.as_str().parse().ok()).unwrap_or(0);
            let min: u32 = c.get(5).and_then(|m| m.as_str().parse().ok()).unwrap_or(0);
            return Some(format!(
                "{:04}-{:02}-{:02}T{:02}:{:02}:00Z",
                year, mo, day, hour, min
            ));
        }
    }
    None
}

/// The "Event duration" line for a relay drop's copy: the campaign window on the
/// enrichment, else the ISO range in the drop's `date_info` (the bot reads it off
/// badgebase's copy; otherwise it carries a date added, which is no window), else
/// a range recovered from our own prose. The `date_info` range is used only
/// beside a writeup: an entry holding just the dates would win over badgebase's
/// fuller copy for good.
fn duration_line(
    start: Option<&str>,
    end: Option<&str>,
    date_info: Option<&str>,
    body: Option<&str>,
) -> Option<String> {
    match (start, end) {
        (Some(s), Some(e)) => Some(format!(
            "Event duration: {} - {}",
            normalize_iso(s),
            normalize_iso(e)
        )),
        (Some(s), None) => Some(format!("Event duration: from {}", normalize_iso(s))),
        (None, Some(e)) => Some(format!("Event duration: until {}", normalize_iso(e))),
        (None, None) => {
            if let Some((s, e)) = body
                .and(date_info)
                .and_then(crate::services::badge_window::iso_range)
            {
                return Some(format!(
                    "Event duration: {} - {}",
                    normalize_iso(&s),
                    normalize_iso(&e)
                ));
            }
            // No authoritative window; recover one from our own prose (e.g. "July
            // 23 through July 25") so the app can still place the badge in time.
            body.and_then(extract_prose_window)
                .map(|window| format!("Event duration: {}", window))
        }
    }
}

/// A badge's More Info without the relay's written-up paragraph. Copies stored
/// before the paragraph was dropped open with it (`how_to_earn`, first in the
/// composed text); what shows is the action in its place, then the conditions
/// and the window, which are the information. Also drops duplicate paragraphs
/// that differ only by trailing punctuation.
pub(crate) fn without_blurb(more_info: &str, enrichment: Option<&serde_json::Value>) -> String {
    let text = |key: &str| {
        enrichment
            .and_then(|e| e.get(key))
            .and_then(|v| v.as_str())
            .map(clean_text)
            .filter(|s| !s.is_empty())
    };
    let stripped = match text("how_to_earn") {
        Some(blurb) => match more_info.strip_prefix(blurb.as_str()) {
            Some(rest) => {
                let rest = rest.trim_start_matches('\n');
                match text("action").filter(|a| !rest.contains(a.as_str())) {
                    Some(action) if rest.is_empty() => action,
                    Some(action) => format!("{action}\n\n{rest}"),
                    None => rest.to_string(),
                }
            }
            None => more_info.to_string(),
        },
        None => more_info.to_string(),
    };
    dedupe_paragraphs(&stripped)
}

/// The duration line `store_enrichment_metadata` writes for a drop, if any.
pub(crate) fn enrichment_duration_line(
    enrichment: &serde_json::Value,
    date_info: Option<&str>,
) -> Option<String> {
    let field = |k: &str| {
        enrichment
            .get(k)
            .and_then(|v| v.as_str())
            .map(clean_text)
            .filter(|s| !s.is_empty())
    };
    let body = field("how_to_earn").or_else(|| field("action"));
    duration_line(
        field("starts_utc").as_deref(),
        field("ends_utc").as_deref(),
        date_info,
        body.as_deref(),
    )
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct BadgeMetadata {
    pub date_added: Option<String>,
    pub usage_stats: Option<String>,
    pub more_info: Option<String>,
    /// Raw relay enrichment object (campaign facts, siblings, window), so the
    /// detail panel can render structured sections. Absent for badgebase badges.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub enrichment: Option<serde_json::Value>,
    #[serde(skip_serializing)]
    pub info_url: String,
}

/// Badge metadata for caching (without URL)
#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct BadgeMetadataCached {
    pub date_added: Option<String>,
    pub usage_stats: Option<String>,
    pub more_info: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub enrichment: Option<serde_json::Value>,
    /// Unix timestamp (ms) when BadgeBase was last consulted to supplement this
    /// relay-enriched entry, enforcing a 24h retry cooldown on 404/thin pages.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub badgebase_checked_at: Option<i64>,
    /// True once BadgeBase supplied fuller details/stats for this relay entry
    /// so gallery opens never re-scrape it.
    #[serde(default, skip_serializing_if = "is_false")]
    pub badgebase_supplemented: bool,
}

/// Descriptive body of `more_info` with generated metadata tail lines
/// (`Event duration:` / `Event time:` and sibling lists) stripped out, so we
/// can judge whether the explanation itself is a bare stub.
fn descriptive_body(more_info: Option<&str>, enrichment: Option<&serde_json::Value>) -> String {
    let Some(raw) = more_info else {
        return String::new();
    };
    let cleaned = without_blurb(raw, enrichment);
    let mut kept = Vec::new();
    for para in cleaned.split("\n\n") {
        let trimmed = para.trim();
        if trimmed.is_empty() {
            continue;
        }
        let lower = trimmed.to_lowercase();
        if lower.starts_with("event duration:")
            || lower.starts_with("event time:")
            || lower.starts_with("also part of this event:")
            || lower.starts_with("other badges related to this event:")
            || lower.starts_with("you can also check out the other badges from this event:")
        {
            continue;
        }
        kept.push(trimmed);
    }
    kept.join("\n\n")
}

/// True when `more_info`'s descriptive body looks like a terse stub that would
/// benefit from BadgeBase's fuller event/mechanics guide.
pub fn is_more_info_thin(more_info: Option<&str>, enrichment: Option<&serde_json::Value>) -> bool {
    let body = descriptive_body(more_info, enrichment);
    if body.is_empty() {
        return true;
    }
    if body.contains("\n\n") {
        return false;
    }
    if body.len() < 160 {
        return true;
    }
    let lower = body.to_lowercase();
    let mentions_unexplained_event = [
        "during ",
        " event",
        "bonus round",
        "campaign",
        "promotion",
        "celebration",
        "anniversary",
        "awards",
        "tournament",
        "festival",
        "championship",
    ]
    .iter()
    .any(|kw| lower.contains(kw));
    mentions_unexplained_event && body.len() < 260
}

/// True when a relay-enriched entry is missing an earn window, missing usage
/// stats, or only holds a bare one-line description stub.
pub fn enrichment_is_thin(info: &BadgeMetadataCached) -> bool {
    !enrichment_has_window(info)
        || is_usage_stats_missing(info.usage_stats.as_deref())
        || is_more_info_thin(info.more_info.as_deref(), info.enrichment.as_ref())
}

/// Whether a relay-enriched entry should consult BadgeBase now (respecting the
/// `badgebase_supplemented` completion flag and 24h retry cooldown).
pub fn enrichment_needs_supplement(info: &BadgeMetadataCached, now_ms: i64) -> bool {
    if info.badgebase_supplemented || !enrichment_is_thin(info) {
        return false;
    }
    if let Some(checked_at) = info.badgebase_checked_at {
        if now_ms.saturating_sub(checked_at) < BADGEBASE_RETRY_COOLDOWN_MS {
            return false;
        }
    }
    true
}

fn has_iso_window(text: &str) -> bool {
    static ISO_RE: Lazy<Regex> =
        Lazy::new(|| Regex::new(r"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}").unwrap());
    ISO_RE.is_match(text)
}

fn has_sibling_list(text: &str) -> bool {
    let lower = text.to_lowercase();
    lower.contains("also part of this event:")
        || lower.contains("other badges related to this event:")
        || lower.contains("other badges from this event:")
}

fn related_line_from_enrichment(enrichment: &serde_json::Value) -> Option<String> {
    let raw = enrichment.get("related").and_then(|v| v.as_str())?;
    let items: Vec<String> = raw
        .split('\n')
        .map(clean_text)
        .filter(|s| !s.is_empty())
        .collect();
    if items.is_empty() {
        None
    } else {
        Some(format!("Also part of this event: {}", items.join(", ")))
    }
}

/// Merge a relay-enriched cache entry with a BadgeBase scrape, keeping the best
/// of both worlds: authoritative relay `enrichment` fields (`starts_utc`,
/// `ends_utc`, `category`, `channels`, `evolves_from`, `related`) alongside
/// BadgeBase's richer multi-paragraph guide, `usage_stats`, and `date_added`.
pub(crate) fn merge_enrichment_with_badgebase(
    prev: BadgeMetadataCached,
    scraped: BadgeMetadataCached,
    now_ms: i64,
) -> BadgeMetadataCached {
    let prev_clean = prev
        .more_info
        .as_deref()
        .map(|m| without_blurb(m, prev.enrichment.as_ref()))
        .filter(|m| !m.trim().is_empty());
    let scraped_clean = scraped
        .more_info
        .as_deref()
        .map(dedupe_paragraphs)
        .filter(|m| !m.trim().is_empty());

    let prev_body = descriptive_body(prev_clean.as_deref(), prev.enrichment.as_ref());
    let scraped_body = descriptive_body(scraped_clean.as_deref(), None);

    let scraped_is_richer = match (&prev_clean, &scraped_clean) {
        (None, Some(_)) => true,
        (Some(_), None) => false,
        (None, None) => false,
        (Some(_), Some(_)) => {
            (!enrichment_has_window(&prev) && enrichment_has_window(&scraped))
                || (scraped_body.contains("\n\n") && !prev_body.contains("\n\n") && scraped_body.len() > prev_body.len())
                || scraped_body.len() > prev_body.len() + 20
        }
    };

    let more_info = if scraped_is_richer {
        let mut base = scraped_clean.clone().unwrap_or_default();
        if let Some(enrichment) = prev.enrichment.as_ref() {
            // Keep authoritative relay campaign window if BadgeBase lacks ISO timestamps.
            if !has_iso_window(&base) {
                if let Some(line) = enrichment_duration_line(enrichment, None) {
                    if !base.is_empty() {
                        base.push_str("\n\n");
                    }
                    base.push_str(&line);
                }
            }
            // Keep authoritative relay sibling list if BadgeBase didn't list event siblings.
            if !has_sibling_list(&base) {
                if let Some(rel) = related_line_from_enrichment(enrichment) {
                    if !base.is_empty() {
                        base.push_str("\n\n");
                    }
                    base.push_str(&rel);
                }
            }
        }
        Some(dedupe_paragraphs(&base)).filter(|s| !s.trim().is_empty())
    } else {
        prev_clean
    };

    let date_added = scraped.date_added.or(prev.date_added);
    let usage_stats = scraped.usage_stats.or(prev.usage_stats);
    let scraped_has_content = scraped_clean.is_some();
    let scraped_has_usage = !is_usage_stats_missing(usage_stats.as_deref());

    let mut merged = BadgeMetadataCached {
        date_added,
        usage_stats,
        more_info,
        enrichment: prev.enrichment,
        badgebase_checked_at: Some(now_ms),
        badgebase_supplemented: false,
    };
    // Mark complete once the merged entry is no longer thin, or once BadgeBase
    // returned both prose and usage stats (so a genuinely terse badge on
    // BadgeBase never triggers repeated fetches).
    merged.badgebase_supplemented =
        !enrichment_is_thin(&merged) || (scraped_has_content && scraped_has_usage);
    merged
}

/// Whether a cached badge metadata entry already resolves an earn window.
pub fn enrichment_has_window(info: &BadgeMetadataCached) -> bool {
    crate::services::badge_window::resolve_added(
        info.more_info.as_deref(),
        info.enrichment.as_ref(),
        info.date_added.as_deref(),
    )
    .is_some()
}

/// Whether a forced refresh should re-scrape an `ENRICHMENT_SOURCE` entry:
/// true when it has no resolved earn window or is still `ComingSoon`, so a
/// badge whose earn window just opened or moved updates out of greyed-out state (SN-855).
pub fn enrichment_needs_force_refresh(info: &BadgeMetadataCached, now_ms: i64) -> bool {
    match crate::services::badge_window::resolve_added(
        info.more_info.as_deref(),
        info.enrichment.as_ref(),
        info.date_added.as_deref(),
    ) {
        None => true,
        Some(resolved) => matches!(
            crate::services::badge_window::status_at(&resolved.runs, now_ms),
            crate::services::badge_window::WindowStatus::ComingSoon
        ),
    }
}

/// Fetch additional badge metadata information
#[tauri::command]
pub async fn fetch_badge_metadata(
    badge_set_id: String,
    badge_version: String,
    force: Option<bool>,
) -> Result<BadgeMetadata, String> {
    // Create cache key with metadata prefix to distinguish from badge data.
    let cache_key = format!("metadata:{}-v{}", badge_set_id, badge_version);

    // Construct the info URL for response
    let url = format!(
        "https://badgebase.co/badges/{}-v{}/",
        badge_set_id, badge_version
    );

    let should_force = force.unwrap_or(false);
    let mut fallback_enrichment: Option<BadgeMetadataCached> = None;

    // Relay enrichment carries authoritative campaign fields, while thin relay
    // stubs (missing earn window, usage stats, or event explanation) supplement
    // once from BadgeBase (with a 24h retry cooldown if BadgeBase lacks a page
    // yet). Once supplemented, normal reads return straight from cache.
    if let Ok(Some(cached)) = get_cached_item(CacheType::Badge, &cache_key).await {
        if cached.metadata.source == ENRICHMENT_SOURCE {
            if let Ok(cached_info) = serde_json::from_value::<BadgeMetadataCached>(cached.data) {
                let now_ms = chrono::Utc::now().timestamp_millis();
                let needs_supplement = enrichment_needs_supplement(&cached_info, now_ms);
                let needs_force = should_force && enrichment_needs_force_refresh(&cached_info, now_ms);
                if !needs_supplement && !needs_force {
                    let more_info = cached_info
                        .more_info
                        .map(|m| without_blurb(&m, cached_info.enrichment.as_ref()))
                        .filter(|m| !m.trim().is_empty());
                    return Ok(BadgeMetadata {
                        date_added: cached_info.date_added,
                        usage_stats: cached_info.usage_stats,
                        more_info,
                        enrichment: cached_info.enrichment,
                        info_url: url,
                    });
                }
                fallback_enrichment = Some(cached_info);
            }
        }
    }

    // Check universal cache first (unless force refresh is requested)
    if !should_force {
        debug!("[BadgeMetadata] Checking cache for: {}", cache_key);
        if let Ok(Some(cached)) = get_cached_item(CacheType::Badge, &cache_key).await {
            debug!("[BadgeMetadata] Found in cache: {}", cache_key);
            if let Ok(cached_info) = serde_json::from_value::<BadgeMetadataCached>(cached.data) {
                if is_more_info_stale(cached_info.more_info.as_deref()) {
                    debug!(
                        "[BadgeMetadata] Cached more_info looks stale, refetching: {}",
                        cache_key
                    );
                } else if is_usage_stats_missing(cached_info.usage_stats.as_deref()) {
                    debug!(
                        "[BadgeMetadata] Cached usage_stats missing, refetching: {}",
                        cache_key
                    );
                } else {
                    return Ok(BadgeMetadata {
                        date_added: cached_info.date_added,
                        usage_stats: cached_info.usage_stats,
                        more_info: cached_info.more_info,
                        enrichment: cached_info.enrichment,
                        info_url: url,
                    });
                }
            }
        }
    } else {
        debug!("[BadgeMetadata] Force refresh requested for: {}", cache_key);
    }

    let now_ms = chrono::Utc::now().timestamp_millis();
    let scraped = match scrape_badgebase(&url).await {
        Ok(info) => info,
        Err(err) => {
            if let Some(mut prev) = fallback_enrichment {
                // Record the failed attempt so we wait 24h before retrying BadgeBase.
                prev.badgebase_checked_at = Some(now_ms);
                if let Ok(json_value) = serde_json::to_value(&prev) {
                    let _ = cache_item(
                        CacheType::Badge,
                        cache_key,
                        json_value,
                        ENRICHMENT_SOURCE.to_string(),
                        0,
                    )
                    .await;
                }
                let more_info = prev
                    .more_info
                    .map(|m| without_blurb(&m, prev.enrichment.as_ref()))
                    .filter(|m| !m.trim().is_empty());
                return Ok(BadgeMetadata {
                    date_added: prev.date_added,
                    usage_stats: prev.usage_stats,
                    more_info,
                    enrichment: prev.enrichment,
                    info_url: url,
                });
            }
            return Err(err);
        }
    };

    let (cached_info, cache_source) = if let Some(prev) = fallback_enrichment {
        let merged = merge_enrichment_with_badgebase(prev, scraped, now_ms);
        (merged, ENRICHMENT_SOURCE.to_string())
    } else {
        (scraped, "badgebase".to_string())
    };
    let (date_added, usage_stats, more_info, enrichment) = (
        cached_info.date_added.clone(),
        cached_info.usage_stats.clone(),
        cached_info.more_info.clone(),
        cached_info.enrichment.clone(),
    );

    // Cache the result permanently (expiry_days = 0 means never expire)
    if let Ok(json_value) = serde_json::to_value(&cached_info) {
        let _ = cache_item(
            CacheType::Badge,
            cache_key,
            json_value,
            cache_source,
            0, // Never expire
        )
        .await;
        debug!("[BadgeMetadata] Cached badge info permanently");
    }

    // Return full info with URL
    let shown_more_info = more_info
        .map(|m| without_blurb(&m, enrichment.as_ref()))
        .filter(|m| !m.trim().is_empty());
    Ok(BadgeMetadata {
        date_added,
        usage_stats,
        more_info: shown_more_info,
        enrichment,
        info_url: url,
    })
}

/// What badgebase's page at `url` says about a badge, in the shape it is
/// cached in (no enrichment).
async fn scrape_badgebase(url: &str) -> Result<BadgeMetadataCached, String> {
    debug!("[BadgeMetadata] Fetching info from: {}", url);

    // Fetch the HTML page. Shared client; the browser user agent rides on the
    // request. Callers that cannot wait put their own deadline around it.
    let response = crate::services::http::client_unbounded()
        .get(url)
        .header(
            reqwest::header::USER_AGENT,
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        )
        .send()
        .await
        .map_err(|e| format!("Failed to fetch badge metadata page: {}", e))?;

    if !response.status().is_success() {
        return Err(format!(
            "Badge metadata source returned status: {}",
            response.status()
        ));
    }

    let html_content = response
        .text()
        .await
        .map_err(|e| format!("Failed to read response body: {}", e))?;

    let document = Html::parse_document(&html_content);
    Ok(BadgeMetadataCached {
        date_added: extract_date_added(&document),
        usage_stats: extract_usage_stats(&document),
        more_info: extract_more_info(&document),
        enrichment: None,
        badgebase_checked_at: None,
        badgebase_supplemented: false,
    })
}

/// The copy to keep once badgebase has named the badge a Pokémon evolves
/// from: a relay copy keeps its own words and gains `enrichment.evolves_from`
/// (its prose rewrote badgebase's sentence away), anything else is replaced
/// by the scraped copy. With the cache source to keep it under. Pure.
fn with_evolves_from(
    kept: Option<(BadgeMetadataCached, String)>,
    scraped: BadgeMetadataCached,
    base: &str,
) -> (BadgeMetadataCached, String) {
    match kept {
        Some((mut relay, source)) if source == ENRICHMENT_SOURCE => {
            let mut enrichment = relay
                .enrichment
                .take()
                .filter(serde_json::Value::is_object)
                .unwrap_or_else(|| serde_json::json!({}));
            enrichment["evolves_from"] = serde_json::Value::String(base.to_string());
            relay.enrichment = Some(enrichment);
            (relay, source)
        }
        _ => (scraped, "badgebase".to_string()),
    }
}

/// What a Pokémon badge evolves from, read off badgebase ("Charmeleon is an
/// evolved form of the Charmander global chat badge") and kept with the
/// badge's cached copy, so every surface knows it from then on. The relay
/// feed carries it only for the newest drops, so an install that missed the
/// evolutions' push never learned it otherwise. `None` when the page names no
/// base or cannot be read.
pub async fn learn_evolves_from(badge_set_id: &str, badge_version: &str) -> Option<String> {
    let url = format!("https://badgebase.co/badges/{}-v{}/", badge_set_id, badge_version);
    let scraped = match scrape_badgebase(&url).await {
        Ok(s) => s,
        Err(e) => {
            debug!("[BadgeMetadata] no base for {}-v{}: {}", badge_set_id, badge_version, e);
            return None;
        }
    };
    let base = crate::services::badge_earn::evolves_from(None, scraped.more_info.as_deref())?;
    let cache_key = format!("metadata:{}-v{}", badge_set_id, badge_version);
    let kept = match get_cached_item(CacheType::Badge, &cache_key).await {
        Ok(Some(c)) => serde_json::from_value::<BadgeMetadataCached>(c.data)
            .ok()
            .map(|m| (m, c.metadata.source)),
        _ => None,
    };
    let (copy, source) = with_evolves_from(kept, scraped, &base);
    if let Ok(json_value) = serde_json::to_value(&copy) {
        let _ = cache_item(CacheType::Badge, cache_key, json_value, source, 0).await;
    }
    Some(base)
}

/// Compose the badge More Info fields from a relay-pushed `enrichment` object
/// and cache them under the same `metadata:{set}-v{ver}` key the More Info panel
/// reads, marked `ENRICHMENT_SOURCE` so a badgebase re-scrape never overwrites
/// it. The window is emitted as ISO timestamps so the panel highlights it and
/// derives Available / Coming Soon / Expired. Best-effort; a no-content
/// enrichment is skipped so the panel falls back to badgebase. `date_info` is
/// the drop's own date line, read for a window the enrichment lacks.
pub async fn store_enrichment_metadata(
    badge_set_id: &str,
    badge_version: &str,
    enrichment: &serde_json::Value,
    date_info: Option<&str>,
) {
    let field = |k: &str| {
        enrichment
            .get(k)
            .and_then(|v| v.as_str())
            .map(clean_text)
            .filter(|s| !s.is_empty())
    };

    let mut parts: Vec<String> = Vec::new();
    // The action, never the relay's written-up paragraph: More Info is the
    // information (how to earn it, the conditions, when), not colour.
    let body = field("action");
    let body_lc = body.as_deref().unwrap_or("").to_lowercase();
    if let Some(b) = &body {
        parts.push(b.clone());
    }
    // Surface highlight/caveats only when they say something the main paragraph
    // doesn't already (the campaign-grounded how_to_earn usually folds the Prime
    // note and channel detail in, so these would just repeat it).
    for key in ["highlight", "caveats"] {
        if let Some(v) = field(key) {
            let v_lc = v.to_lowercase();
            // Redundant if the paragraph already contains it, or both are the
            // Prime-exclusion note phrased differently.
            let redundant =
                body_lc.contains(&v_lc) || (v_lc.contains("prime") && body_lc.contains("prime"));
            if !redundant {
                parts.push(v);
            }
        }
    }
    // distribution/footnote intentionally omitted: low-value on desktop and they
    // render as orphan fragments (a bare "Twitch Drops" line).
    if let Some(line) = enrichment_duration_line(enrichment, date_info) {
        parts.push(line);
    }
    // Siblings LAST so the panel can split them off for chips while the date pills
    // stay in the paragraph. Newline-separated, may carry Discord emoji markup.
    if let Some(related_raw) = enrichment.get("related").and_then(|v| v.as_str()) {
        let items: Vec<String> = related_raw
            .split('\n')
            .map(clean_text)
            .filter(|s| !s.is_empty())
            .collect();
        if !items.is_empty() {
            parts.push(format!("Also part of this event: {}", items.join(", ")));
        }
    }

    // Drop duplicate lines (ignoring case and trailing punctuation so
    // `"Prime subscriptions do not count"` and `"Prime subscriptions do not count."`
    // never appear twice in a row).
    let mut seen = std::collections::HashSet::new();
    parts.retain(|p| seen.insert(normalize_dedupe_key(p)));

    if parts.is_empty() {
        return;
    }

    let cache_key = format!("metadata:{}-v{}", badge_set_id, badge_version);

    // Carry forward what badgebase knew and the relay does not send.
    //
    // Date of Addition: keep a genuine human date, else stamp today's (never the
    // ISO earn-window) so a fresh drop sorts to the top of the date-newest
    // gallery. Non-ISO values survive later backfills, so the stamp is stable.
    //
    // Usage statistics: the relay has none, and nulling them would break the
    // most/least-used sort for every badge the feed touches.
    let existing = match get_cached_item(CacheType::Badge, &cache_key).await {
        Ok(Some(c)) => serde_json::from_value::<BadgeMetadataCached>(c.data).ok(),
        _ => None,
    };
    let date_added = Some(
        existing
            .as_ref()
            .and_then(|m| m.date_added.clone())
            .filter(|d| !d.contains('T'))
            .unwrap_or_else(today_date_string),
    );
    let usage_stats = existing.as_ref().and_then(|m| m.usage_stats.clone());
    let relay_more_info = Some(parts.join("\n\n"));

    let mut cached = BadgeMetadataCached {
        date_added,
        usage_stats,
        more_info: relay_more_info,
        enrichment: Some(enrichment.clone()),
        badgebase_checked_at: existing.as_ref().and_then(|m| m.badgebase_checked_at),
        badgebase_supplemented: false,
    };
    // If BadgeBase already supplemented this badge with richer multi-paragraph
    // copy, preserve that richer copy while keeping the updated relay fields
    // (authoritative window, category, channels, related).
    if let Some(prev) = existing.filter(|m| m.badgebase_supplemented) {
        let checked_at = prev
            .badgebase_checked_at
            .unwrap_or_else(|| chrono::Utc::now().timestamp_millis());
        let scraped_stand_in = BadgeMetadataCached {
            date_added: prev.date_added,
            usage_stats: prev.usage_stats,
            more_info: prev.more_info,
            enrichment: None,
            badgebase_checked_at: None,
            badgebase_supplemented: false,
        };
        cached = merge_enrichment_with_badgebase(cached, scraped_stand_in, checked_at);
    }

    if let Ok(json_value) = serde_json::to_value(&cached) {
        let _ = cache_item(
            CacheType::Badge,
            cache_key,
            json_value,
            ENRICHMENT_SOURCE.to_string(),
            0, // Never expire
        )
        .await;
        debug!("[BadgeMetadata] Stored relay enrichment for {}-v{}", badge_set_id, badge_version);
    }
}

/// Returns true when `more_info` appears to describe an event window but is
/// missing the ISO 8601 timestamps the UI needs to classify the badge as
/// Available / Coming Soon / Expired. Caused by older entries scraped before
/// the timezone-converter element extractor accepted `<time datetime="…">`.
pub fn is_more_info_stale(more_info: Option<&str>) -> bool {
    let text = match more_info {
        Some(t) if !t.is_empty() => t,
        _ => return false,
    };
    static ISO_MINUTE: Lazy<Option<Regex>> =
        Lazy::new(|| Regex::new(r"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}").ok());
    if ISO_MINUTE.as_ref().is_some_and(|re| re.is_match(text)) {
        return false;
    }
    let lower = text.to_lowercase();
    lower.contains("event duration") || lower.contains(" utc")
}

/// Returns true when a cached badge has no usage statistics recorded. Older
/// entries were scraped before the source page served the "Usage Statistics"
/// figure, leaving the field null; those need a re-scrape so the most/least-used
/// sort has a value to order by. A genuinely zero-usage badge still scrapes to a
/// non-null string ("None users seen with this badge"), so this never loops.
pub fn is_usage_stats_missing(usage_stats: Option<&str>) -> bool {
    match usage_stats {
        Some(s) => s.trim().is_empty(),
        None => true,
    }
}

/// Whether `fetch_badge_metadata` would still go and get this saved entry:
/// - For BadgeBase entries: its earn window cannot be read, or it lacks usage stats.
/// - For relay-enriched entries: it is still thin (missing window, usage stats,
///   or event explanation) and has not been supplemented or checked within 24h.
pub fn needs_another_fetch(source: &str, data: &serde_json::Value) -> bool {
    needs_another_fetch_at(source, data, chrono::Utc::now().timestamp_millis())
}

pub(crate) fn needs_another_fetch_at(source: &str, data: &serde_json::Value, now_ms: i64) -> bool {
    if source == ENRICHMENT_SOURCE {
        return serde_json::from_value::<BadgeMetadataCached>(data.clone())
            .map(|info| enrichment_needs_supplement(&info, now_ms))
            .unwrap_or(false);
    }
    let text = |field: &str| data.get(field).and_then(|v| v.as_str());
    is_more_info_stale(text("more_info")) || is_usage_stats_missing(text("usage_stats"))
}

fn extract_date_added(document: &Html) -> Option<String> {
    // Look for the "Date of addition" label and get the next span
    let selector = Selector::parse("li").ok()?;

    for element in document.select(&selector) {
        let text = element.text().collect::<String>();
        if text.contains("Date of addition") {
            // Extract the date from the text
            let parts: Vec<&str> = text.split("Date of addition").collect();
            if parts.len() > 1 {
                return Some(parts[1].trim().to_string());
            }
        }
    }

    None
}

fn extract_usage_stats(document: &Html) -> Option<String> {
    // Look for the "Usage Statistics" section
    let selector = Selector::parse("li").ok()?;

    for element in document.select(&selector) {
        let text = element.text().collect::<String>();
        if text.contains("Usage Statistics") {
            // Extract the usage stats text
            let parts: Vec<&str> = text.split("Usage Statistics").collect();
            if parts.len() > 1 {
                let stats = parts[1].trim();
                // Remove "View All Statistics" link text if present
                let stats = stats.replace("View All Statistics", "").trim().to_string();
                return Some(stats);
            }
        }
    }

    None
}

fn extract_more_info(document: &Html) -> Option<String> {
    // Look for the h2 or h6 with "More Info From Us" and get the following div.text content
    let heading_selector = Selector::parse("h2.h6.text-primary, h6.text-primary").ok()?;

    for heading in document.select(&heading_selector) {
        let heading_text = heading.text().collect::<String>();
        if heading_text.contains("More Info From Us") {
            // Get the next sibling div with class "text"
            if let Some(parent) = heading.parent() {
                let div_selector = Selector::parse("div.text").ok()?;
                if let Some(div) = parent.children().find_map(|child| {
                    child.value().as_element()?;
                    let element = scraper::ElementRef::wrap(child)?;
                    if div_selector.matches(&element) {
                        Some(element)
                    } else {
                        None
                    }
                }) {
                    return extract_blocks_with_timestamps(&div);
                }
            }

            // Alternative: try to find the next div.text element in the document
            let mut found_heading = false;
            let all_selector = Selector::parse("*").ok()?;
            for element in document.select(&all_selector) {
                if found_heading {
                    if element.value().name() == "div" {
                        if let Some(class) = element.value().attr("class") {
                            if class.contains("text") {
                                return extract_blocks_with_timestamps(&element);
                            }
                        }
                    }
                }

                if element.value().name() == "h2" || element.value().name() == "h6" {
                    let text = element.text().collect::<String>();
                    if text.contains("More Info From Us") {
                        found_heading = true;
                    }
                }
            }
        }
    }

    None
}

fn is_block_tag(name: &str) -> bool {
    matches!(
        name,
        "p" | "div" | "h1" | "h2" | "h3" | "h4" | "h5" | "h6" | "ul" | "ol" | "blockquote"
    )
}

fn is_badgebase_self_promo(element: &scraper::ElementRef, plain_text: &str) -> bool {
    let lower = plain_text.to_lowercase();
    if lower.contains("gift a sub to badgebase") {
        return true;
    }
    if let Ok(a_sel) = Selector::parse("a[href]") {
        for a in element.select(&a_sel) {
            if let Some(href) = a.value().attr("href") {
                if href.to_lowercase().contains("twitch.tv/badgebase") {
                    return true;
                }
            }
        }
    }
    false
}

/// Normalize inline whitespace within a single extracted block: collapse runs
/// of spaces/tabs inside each line while keeping intentional `<br>` line breaks.
fn normalize_inline_block(raw: &str) -> String {
    raw.split('\n')
        .map(|line| line.split_whitespace().collect::<Vec<_>>().join(" "))
        .filter(|line| !line.is_empty())
        .collect::<Vec<_>>()
        .join("\n")
}

/// Extract structured paragraphs, headings, and bullet lists from a BadgeBase
/// `div.text` container, preserving `\n\n` breaks between sections and ISO
/// timestamps from `timezone-converter` elements while skipping empty image
/// wrappers and BadgeBase self-promo plugs.
fn extract_blocks_with_timestamps(container: &scraper::ElementRef) -> Option<String> {
    let mut blocks: Vec<String> = Vec::new();
    collect_blocks(container, &mut blocks);
    let joined = dedupe_paragraphs(&blocks.join("\n\n"));
    let trimmed = joined.trim();
    if trimmed.is_empty() {
        None
    } else {
        Some(trimmed.to_string())
    }
}

fn collect_blocks(element: &scraper::ElementRef, blocks: &mut Vec<String>) {
    use scraper::node::Node;

    let mut inline_buf = String::new();
    let flush_inline = |buf: &mut String, out: &mut Vec<String>| {
        let cleaned = normalize_inline_block(buf);
        buf.clear();
        if !cleaned.is_empty() {
            out.push(cleaned);
        }
    };

    for child in element.children() {
        match child.value() {
            Node::Text(text) => {
                inline_buf.push_str(&decode_html_entities(text));
            }
            Node::Element(el) => {
                let Some(child_el) = scraper::ElementRef::wrap(child) else {
                    continue;
                };
                let tag = el.name();
                if matches!(tag, "ul" | "ol") {
                    flush_inline(&mut inline_buf, blocks);
                    let mut items = Vec::new();
                    for li_node in child_el.children() {
                        if let Some(li_el) = scraper::ElementRef::wrap(li_node) {
                            if li_el.value().name() == "li" {
                                let mut li_buf = String::new();
                                extract_text_with_timestamps(&li_el, &mut li_buf);
                                let line = normalize_inline_block(&li_buf).replace('\n', " ");
                                if !line.is_empty() && !is_badgebase_self_promo(&li_el, &line) {
                                    if line.starts_with("• ") || line.starts_with("- ") {
                                        items.push(line);
                                    } else {
                                        items.push(format!("• {line}"));
                                    }
                                }
                            }
                        }
                    }
                    if !items.is_empty() {
                        blocks.push(items.join("\n"));
                    }
                } else if tag == "div" {
                    let has_block_child = child_el.children().any(|grand| {
                        grand
                            .value()
                            .as_element()
                            .is_some_and(|e| is_block_tag(e.name()))
                    });
                    if has_block_child {
                        flush_inline(&mut inline_buf, blocks);
                        collect_blocks(&child_el, blocks);
                    } else {
                        flush_inline(&mut inline_buf, blocks);
                        let mut buf = String::new();
                        extract_text_with_timestamps(&child_el, &mut buf);
                        let cleaned = normalize_inline_block(&buf);
                        if !cleaned.is_empty() && !is_badgebase_self_promo(&child_el, &cleaned) {
                            blocks.push(cleaned);
                        }
                    }
                } else if is_block_tag(tag) {
                    flush_inline(&mut inline_buf, blocks);
                    let mut buf = String::new();
                    extract_text_with_timestamps(&child_el, &mut buf);
                    let cleaned = normalize_inline_block(&buf);
                    if !cleaned.is_empty() && !is_badgebase_self_promo(&child_el, &cleaned) {
                        blocks.push(cleaned);
                    }
                } else {
                    extract_inline_element(&child_el, &mut inline_buf);
                }
            }
            _ => {}
        }
    }
    flush_inline(&mut inline_buf, blocks);
}

fn extract_inline_element(child_element: &scraper::ElementRef, result: &mut String) {
    let tag = child_element.value().name();
    if tag == "br" {
        result.push('\n');
        return;
    }
    if matches!(tag, "img" | "script" | "style" | "svg") {
        return;
    }
    // Two known timezone-converter shapes:
    //   legacy: <span class="timezone-converter" data-original="2025-12-04T15:00:00Z">
    //   new:    <time class="timezone-converter" datetime="2026-05-21T16:00:00Z">21 May, 16:00 UTC</time>
    // Accept either tag and prefer either attribute so the ISO timestamp
    // ends up in `more_info` instead of the year-less rendered text.
    if let Some(class) = child_element.value().attr("class") {
        if class.contains("timezone-converter") {
            if let Some(iso) = child_element
                .value()
                .attr("data-original")
                .or_else(|| child_element.value().attr("datetime"))
            {
                result.push_str(&decode_html_entities(iso));
                return;
            }
        }
    }
    extract_text_with_timestamps(child_element, result);
}

fn extract_text_with_timestamps(element: &scraper::ElementRef, result: &mut String) {
    use scraper::node::Node;

    for child in element.children() {
        match child.value() {
            Node::Text(text) => {
                result.push_str(&decode_html_entities(text));
            }
            Node::Element(_) => {
                if let Some(child_element) = scraper::ElementRef::wrap(child) {
                    extract_inline_element(&child_element, result);
                }
            }
            _ => {}
        }
    }
}

/// Decode HTML entities like &#8211; → – and &amp; → &
fn decode_html_entities(text: &str) -> String {
    let mut result = text.to_string();

    // Decode numeric HTML entities (&#NNNN;)
    // Match decimal entities like &#8211;
    if let Ok(decimal_re) = Regex::new(r"&#(\d+);") {
        let temp = result.clone();
        let mut last_end = 0;
        let mut new_result = String::new();

        for caps in decimal_re.captures_iter(&temp) {
            if let (Some(full_match), Some(num_str)) = (caps.get(0), caps.get(1)) {
                // Add text before this match
                new_result.push_str(&temp[last_end..full_match.start()]);

                // Try to decode the entity
                if let Ok(code_point) = num_str.as_str().parse::<u32>() {
                    if let Some(c) = char::from_u32(code_point) {
                        new_result.push(c);
                    } else {
                        new_result.push_str(full_match.as_str());
                    }
                } else {
                    new_result.push_str(full_match.as_str());
                }

                last_end = full_match.end();
            }
        }
        new_result.push_str(&temp[last_end..]);
        result = new_result;
    }

    // Match hex entities like &#x2013;
    if let Ok(hex_re) = Regex::new(r"&#x([0-9a-fA-F]+);") {
        let temp = result.clone();
        let mut last_end = 0;
        let mut new_result = String::new();

        for caps in hex_re.captures_iter(&temp) {
            if let (Some(full_match), Some(hex_str)) = (caps.get(0), caps.get(1)) {
                // Add text before this match
                new_result.push_str(&temp[last_end..full_match.start()]);

                // Try to decode the entity
                if let Ok(code_point) = u32::from_str_radix(hex_str.as_str(), 16) {
                    if let Some(c) = char::from_u32(code_point) {
                        new_result.push(c);
                    } else {
                        new_result.push_str(full_match.as_str());
                    }
                } else {
                    new_result.push_str(full_match.as_str());
                }

                last_end = full_match.end();
            }
        }
        new_result.push_str(&temp[last_end..]);
        result = new_result;
    }

    // Decode common named HTML entities
    result = result
        .replace("&amp;", "&")
        .replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&quot;", "\"")
        .replace("&apos;", "'")
        .replace("&nbsp;", " ")
        .replace("&ndash;", "\u{2013}") // en-dash
        .replace("&mdash;", "\u{2014}") // em-dash
        .replace("&lsquo;", "\u{2018}") // left single quote
        .replace("&rsquo;", "\u{2019}") // right single quote
        .replace("&ldquo;", "\u{201C}") // left double quote
        .replace("&rdquo;", "\u{201D}") // right double quote
        .replace("&bull;", "\u{2022}") // bullet
        .replace("&hellip;", "\u{2026}") // ellipsis
        .replace("&copy;", "\u{00A9}") // copyright
        .replace("&reg;", "\u{00AE}") // registered
        .replace("&trade;", "\u{2122}"); // trademark

    result
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    const RANGE: &str = "2026-10-20T19:00:00Z - 2026-11-03T07:59:00Z";

    fn copy(more_info: &str, enrichment: Option<serde_json::Value>) -> BadgeMetadataCached {
        BadgeMetadataCached {
            date_added: None,
            usage_stats: None,
            more_info: Some(more_info.to_string()),
            enrichment,
            badgebase_checked_at: None,
            badgebase_supplemented: false,
        }
    }

    #[test]
    fn thin_relay_copies_supplement_once_and_respect_cooldown() {
        let now_ms = 1_800_000_000_000i64;
        let complete = json!({ "more_info": RANGE, "usage_stats": "12 users seen with this badge" });
        let no_usage = json!({ "more_info": RANGE, "usage_stats": null });
        let no_window = json!({ "more_info": "Event duration: Oct 20, 7 PM UTC", "usage_stats": "12 users" });

        assert!(!needs_another_fetch_at("badgebase", &complete, now_ms));
        assert!(needs_another_fetch_at("badgebase", &no_usage, now_ms));
        assert!(needs_another_fetch_at("badgebase", &no_window, now_ms));

        // Thin relay entries (missing usage, window, or event details) now supplement from BadgeBase.
        let thin_relay = json!({
            "more_info": "Reach Level 9 on a streamer's Gifting Counter during Bonus Round",
            "usage_stats": null,
            "enrichment": { "action": "Reach Level 9 on a streamer's Gifting Counter during Bonus Round", "starts_utc": null, "ends_utc": null }
        });
        assert!(needs_another_fetch_at(ENRICHMENT_SOURCE, &thin_relay, now_ms));

        // Within the 24h cooldown after a failed/empty check -> do NOT re-fetch.
        let recently_checked = json!({
            "more_info": "Reach Level 9 on a streamer's Gifting Counter during Bonus Round",
            "usage_stats": null,
            "badgebase_checked_at": now_ms - (BADGEBASE_RETRY_COOLDOWN_MS / 2),
        });
        assert!(!needs_another_fetch_at(ENRICHMENT_SOURCE, &recently_checked, now_ms));
        // After 24h cooldown expires -> eligible to retry once.
        assert!(needs_another_fetch_at(
            ENRICHMENT_SOURCE,
            &recently_checked,
            now_ms + BADGEBASE_RETRY_COOLDOWN_MS
        ));

        // Once supplemented from BadgeBase -> final, never re-fetched on normal reads.
        let supplemented = json!({
            "more_info": "Reach Level 9 during Bonus Round",
            "usage_stats": "12 users seen with this badge",
            "badgebase_checked_at": now_ms - BADGEBASE_RETRY_COOLDOWN_MS * 10,
            "badgebase_supplemented": true,
        });
        assert!(!needs_another_fetch_at(ENRICHMENT_SOURCE, &supplemented, now_ms));
    }

    #[test]
    fn dedupe_paragraphs_collapses_trailing_punctuation_duplicates() {
        let input = "Subscribe or gift a subscription in Two Point Museum\n\nPrime subscriptions do not count\n\nPrime subscriptions do not count.\n\nEvent duration: 2026-12-01T15:00:00Z - 2026-12-29T14:58:59Z";
        assert_eq!(
            dedupe_paragraphs(input),
            "Subscribe or gift a subscription in Two Point Museum\n\nPrime subscriptions do not count\n\nEvent duration: 2026-12-01T15:00:00Z - 2026-12-29T14:58:59Z"
        );
        // `without_blurb` also cleans already-cached duplicate lines on read.
        assert_eq!(
            without_blurb(input, None),
            "Subscribe or gift a subscription in Two Point Museum\n\nPrime subscriptions do not count\n\nEvent duration: 2026-12-01T15:00:00Z - 2026-12-29T14:58:59Z"
        );
    }

    #[test]
    fn merge_enrichment_with_badgebase_keeps_best_of_both_worlds() {
        let now_ms = 1_800_000_000_000i64;
        let prev = BadgeMetadataCached {
            date_added: Some("10 December 2026".into()),
            usage_stats: None,
            more_info: Some("Reach Level 9 on a streamer's Gifting Counter during Bonus Round".into()),
            enrichment: Some(json!({
                "action": "Reach Level 9 on a streamer's Gifting Counter during Bonus Round",
                "category": "Just Chatting",
                "channels": ["streamnook"],
                "starts_utc": null,
                "ends_utc": null,
                "related": "Epic Gifter 2026 · Level 1\nUltra Gifter 2026 · Level 6"
            })),
            badgebase_checked_at: None,
            badgebase_supplemented: false,
        };
        let scraped = BadgeMetadataCached {
            date_added: Some("9 December 2026".into()),
            usage_stats: Some("4,210 users seen with this badge".into()),
            more_info: Some(
                "Ultimate Gifter 2026 is a global Twitch chat badge awarded during Bonus Round 2026.\n\nParticipating Channels\n\nBonus Round is available on Affiliate and Partner channels with Shared Discount Promotions enabled.\n\nEvent duration: 2026-12-18T18:00:00Z – 2027-01-01T07:59:00Z".into()
            ),
            enrichment: None,
            badgebase_checked_at: None,
            badgebase_supplemented: false,
        };

        let merged = merge_enrichment_with_badgebase(prev, scraped, now_ms);
        assert!(merged.badgebase_supplemented);
        assert_eq!(merged.badgebase_checked_at, Some(now_ms));
        assert_eq!(merged.usage_stats.as_deref(), Some("4,210 users seen with this badge"));
        assert_eq!(merged.date_added.as_deref(), Some("9 December 2026"));
        // Authoritative relay enrichment fields stay intact.
        let enr = merged.enrichment.as_ref().expect("relay enrichment preserved");
        assert_eq!(enr["category"], "Just Chatting");
        assert_eq!(enr["channels"][0], "streamnook");
        // Richer BadgeBase guide won, AND authoritative relay siblings were appended.
        let mi = merged.more_info.as_deref().unwrap();
        assert!(mi.contains("Participating Channels"));
        assert!(mi.contains("2026-12-18T18:00:00Z"));
        assert!(mi.contains("Also part of this event: Epic Gifter 2026 · Level 1, Ultra Gifter 2026 · Level 6"));
        assert!(enrichment_has_window(&merged));
    }

    #[test]
    fn extract_more_info_preserves_headings_bullets_timestamps_and_skips_self_promo() {
        let html = r#"
        <div>
          <h2 class="h6 text-primary">More Info From Us</h2>
          <div class="text">
            <p><strong>Ultimate Gifter 2026</strong> is awarded during Bonus Round 2026.</p>
            <p><img src="https://badgebase.co/wp-content/uploads/banner.webp" alt="banner" /></p>
            <p><strong>Participating Channels</strong></p>
            <p>Available on channels with Shared Discount Promotions enabled.</p>
            <p>We are taking part in Bonus Round 2026! Gift a sub to <a href="https://www.twitch.tv/badgebase">BadgeBase</a> and help us unlock rewards.</p>
            <p>Event duration: <span class="timezone-wrapper"><time class="timezone-converter" datetime="2026-12-18T18:00:00Z">18 Dec, 18:00 UTC</time></span> &#8211; <span class="timezone-wrapper"><time class="timezone-converter" datetime="2027-01-01T07:59:00Z">1 Jan, 07:59 UTC</time></span></p>
            <p>You can also check out the other badges from this event:</p>
            <ul>
              <li><a href="https://badgebase.co/badges/epic-gifter-2026-v1/">Epic Gifter 2026</a> (Level 1)</li>
              <li><a href="https://badgebase.co/badges/ultra-gifter-2026-v1/">Ultra Gifter 2026</a> (Level 6)</li>
            </ul>
          </div>
        </div>
        "#;
        let doc = Html::parse_document(html);
        let extracted = extract_more_info(&doc).expect("extracted more_info");
        assert!(!extracted.contains("Gift a sub to BadgeBase"), "self-promo should be stripped");
        assert!(extracted.contains("Ultimate Gifter 2026 is awarded during Bonus Round 2026.\n\nParticipating Channels\n\nAvailable on channels"));
        assert!(extracted.contains("Event duration: 2026-12-18T18:00:00Z \u{2013} 2027-01-01T07:59:00Z"));
        assert!(extracted.contains("• Epic Gifter 2026 (Level 1)\n• Ultra Gifter 2026 (Level 6)"));
    }

    #[test]
    fn a_learned_base_joins_the_relay_copy_and_replaces_any_other() {
        use crate::services::badge_earn::evolves_from;
        let scraped = copy("Charmeleon is an evolved form of the Charmander global chat badge.", None);

        // The relay's words stay; only the base is added, where it is read first.
        let relay = copy("Charmeleon is what Charmander becomes.", Some(json!({ "campaign": "Evolving Pokémon" })));
        let (kept, source) =
            with_evolves_from(Some((relay, ENRICHMENT_SOURCE.to_string())), scraped.clone(), "Charmander");
        assert_eq!(source, ENRICHMENT_SOURCE);
        assert_eq!(kept.more_info.as_deref(), Some("Charmeleon is what Charmander becomes."));
        let enrichment = kept.enrichment.expect("relay enrichment kept");
        assert_eq!(enrichment["campaign"], "Evolving Pokémon");
        assert_eq!(evolves_from(Some(&enrichment), kept.more_info.as_deref()).as_deref(), Some("Charmander"));

        // An older scrape, or nothing cached, takes the fresh scrape.
        for kept in [Some((copy("Older words.", None), "badgebase".to_string())), None] {
            let (copy, source) = with_evolves_from(kept, scraped.clone(), "Charmander");
            assert_eq!(source, "badgebase");
            assert_eq!(evolves_from(copy.enrichment.as_ref(), copy.more_info.as_deref()).as_deref(), Some("Charmander"));
        }
    }

    #[test]
    fn the_campaign_window_wins_over_date_info() {
        let e = json!({
            "how_to_earn": "Subscribe in the category.",
            "starts_utc": "2026-10-01T08:00:00.000Z",
            "ends_utc": "2026-10-29T07:59:00.000Z",
        });
        assert_eq!(
            enrichment_duration_line(&e, Some(RANGE)).as_deref(),
            Some("Event duration: 2026-10-01T08:00:00Z - 2026-10-29T07:59:00Z")
        );
    }

    #[test]
    fn date_info_fills_a_window_the_enrichment_lacks() {
        let e = json!({ "how_to_earn": "Subscribe to any streamer.", "starts_utc": null, "ends_utc": null });
        assert_eq!(
            enrichment_duration_line(&e, Some(RANGE)).as_deref(),
            Some("Event duration: 2026-10-20T19:00:00Z - 2026-11-03T07:59:00Z")
        );
        // The bot's fallback is the date the badge was added: no window.
        assert_eq!(enrichment_duration_line(&e, Some("7 October 2026")), None);
        assert_eq!(enrichment_duration_line(&e, None), None);
    }

    #[test]
    fn a_stored_copy_shows_without_the_written_up_paragraph() {
        let e = json!({
            "how_to_earn": "A goldfish badge that arrives with a month of Apple TV is the one case where short memory actually works in your favor.",
            "action": "Subscribe or gift a non-Prime subscription to any streamer.",
        });
        let stored = "A goldfish badge that arrives with a month of Apple TV is the one case where short memory actually works in your favor.\n\nEvent duration: 2026-10-20T19:00:00Z - 2026-11-03T19:59:59Z";
        assert_eq!(
            without_blurb(stored, Some(&e)),
            "Subscribe or gift a non-Prime subscription to any streamer.\n\nEvent duration: 2026-10-20T19:00:00Z - 2026-11-03T19:59:59Z"
        );
        // A copy that never had the paragraph, or no enrichment at all, is untouched.
        let clean = "Subscribe or gift a non-Prime subscription to any streamer.";
        assert_eq!(without_blurb(clean, Some(&e)), clean);
        assert_eq!(without_blurb(clean, None), clean);
    }

    #[test]
    fn date_info_alone_never_makes_an_entry() {
        // Stored, the bare dates would outrank badgebase's copy for good.
        assert_eq!(enrichment_duration_line(&json!({}), Some(RANGE)), None);
    }

    #[test]
    fn enrichment_has_window_distinguishes_resolved_from_unresolved() {
        let without_window = BadgeMetadataCached {
            date_added: Some("7 October 2026".into()),
            usage_stats: None,
            more_info: Some("Watch any eligible stream.".into()),
            enrichment: Some(json!({ "action": "Watch any eligible stream." })),
            badgebase_checked_at: None,
            badgebase_supplemented: false,
        };
        assert!(!enrichment_has_window(&without_window));

        let with_window = BadgeMetadataCached {
            date_added: Some("7 October 2026".into()),
            usage_stats: None,
            more_info: None,
            enrichment: Some(json!({
                "starts_utc": "2026-10-01T08:00:00Z",
                "ends_utc": "2026-10-29T07:59:00Z",
            })),
            badgebase_checked_at: None,
            badgebase_supplemented: false,
        };
        assert!(enrichment_has_window(&with_window));
        // Before window start (ComingSoon) -> still re-scrapes on force refresh.
        let before_ms = chrono::DateTime::parse_from_rfc3339("2026-09-25T00:00:00Z")
            .unwrap()
            .timestamp_millis();
        let during_ms = chrono::DateTime::parse_from_rfc3339("2026-10-15T00:00:00Z")
            .unwrap()
            .timestamp_millis();
        assert!(enrichment_needs_force_refresh(&without_window, during_ms));
        assert!(enrichment_needs_force_refresh(&with_window, before_ms));
        assert!(!enrichment_needs_force_refresh(&with_window, during_ms));
    }
}
