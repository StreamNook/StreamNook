use crate::services::universal_cache_service::{cache_item, get_cached_item, CacheType};
use log::debug;
use once_cell::sync::Lazy;
use regex::Regex;
use scraper::{Html, Selector};
use serde::{Deserialize, Serialize};

/// Cache `source` marking a `metadata:{set}-v{ver}` entry as relay-supplied
/// enrichment (campaign-grounded, richer than the badgebase scrape). Entries
/// with this source are served as-is and never re-scraped over.
pub const ENRICHMENT_SOURCE: &str = "socket-enrichment";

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
/// and the window, which are the information.
pub(crate) fn without_blurb(more_info: &str, enrichment: Option<&serde_json::Value>) -> String {
    let text = |key: &str| {
        enrichment
            .and_then(|e| e.get(key))
            .and_then(|v| v.as_str())
            .map(clean_text)
            .filter(|s| !s.is_empty())
    };
    let Some(blurb) = text("how_to_earn") else {
        return more_info.to_string();
    };
    let Some(rest) = more_info.strip_prefix(blurb.as_str()) else {
        return more_info.to_string();
    };
    let rest = rest.trim_start_matches('\n');
    match text("action").filter(|a| !rest.contains(a.as_str())) {
        Some(action) if rest.is_empty() => action,
        Some(action) => format!("{action}\n\n{rest}"),
        None => rest.to_string(),
    }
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

    // Relay enrichment is richer than the scrape, so it wins when it already
    // carries an earn window (or on non-forced reads). On an explicit manual
    // refresh (`force == Some(true)`), an enrichment entry with NO resolved
    // window falls through to re-scrape BadgeBase so newly available badges
    // update out of greyed-out state (SN-855).
    if let Ok(Some(cached)) = get_cached_item(CacheType::Badge, &cache_key).await {
        if cached.metadata.source == ENRICHMENT_SOURCE {
            if let Ok(cached_info) = serde_json::from_value::<BadgeMetadataCached>(cached.data) {
                let now_ms = chrono::Utc::now().timestamp_millis();
                if !should_force || !enrichment_needs_force_refresh(&cached_info, now_ms) {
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

    let scraped = match scrape_badgebase(&url).await {
        Ok(info) => info,
        Err(err) => {
            if let Some(prev) = fallback_enrichment {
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
        // Keep richer relay copy unless the BadgeBase scrape brought a real
        // earn window or the relay entry had no more_info at all (SN-855).
        let keep_scraped_more = enrichment_has_window(&scraped) || prev.more_info.is_none();
        let merged = BadgeMetadataCached {
            date_added: scraped.date_added.or(prev.date_added),
            usage_stats: scraped.usage_stats.or(prev.usage_stats),
            more_info: if keep_scraped_more {
                scraped.more_info.or(prev.more_info)
            } else {
                prev.more_info
            },
            enrichment: prev.enrichment,
        };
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

    // Drop duplicate lines (the relay often repeats the Prime note as both
    // `highlight` and `footnote`).
    let mut seen = std::collections::HashSet::new();
    parts.retain(|p| seen.insert(p.clone()));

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
    let usage_stats = existing.and_then(|m| m.usage_stats);

    let cached = BadgeMetadataCached {
        date_added,
        usage_stats,
        more_info: Some(parts.join("\n\n")),
        enrichment: Some(enrichment.clone()),
    };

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

/// Whether `fetch_badge_metadata` would still go and get this saved entry: its earn window
/// cannot be read, or it has no usage figure. The relay's copy is served as it is, so asking
/// again only returns the same answer.
pub fn needs_another_fetch(source: &str, data: &serde_json::Value) -> bool {
    let text = |field: &str| data.get(field).and_then(|v| v.as_str());
    source != ENRICHMENT_SOURCE
        && (is_more_info_stale(text("more_info")) || is_usage_stats_missing(text("usage_stats")))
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
                    // Extract text but preserve data-original timestamps from timezone-converter spans
                    let mut result = String::new();
                    extract_text_with_timestamps(&div, &mut result);
                    return Some(result.trim().to_string());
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
                                let mut result = String::new();
                                extract_text_with_timestamps(&element, &mut result);
                                return Some(result.trim().to_string());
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

fn extract_text_with_timestamps(element: &scraper::ElementRef, result: &mut String) {
    use scraper::node::Node;

    for child in element.children() {
        match child.value() {
            Node::Text(text) => {
                // Decode HTML entities in text
                result.push_str(&decode_html_entities(text));
            }
            Node::Element(_) => {
                if let Some(child_element) = scraper::ElementRef::wrap(child) {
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
                                continue;
                            }
                        }
                    }
                    // Recursively process child elements
                    extract_text_with_timestamps(&child_element, result);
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
        }
    }

    #[test]
    fn the_relay_copy_is_final_and_a_scrape_is_until_it_lacks_something() {
        let complete = json!({ "more_info": RANGE, "usage_stats": "12 users seen with this badge" });
        let no_usage = json!({ "more_info": RANGE, "usage_stats": null });
        let no_window = json!({ "more_info": "Event duration: Oct 20, 7 PM UTC", "usage_stats": "12 users" });

        assert!(!needs_another_fetch("badgebase", &complete));
        assert!(needs_another_fetch("badgebase", &no_usage));
        assert!(needs_another_fetch("badgebase", &no_window));
        assert!(!needs_another_fetch(ENRICHMENT_SOURCE, &no_usage));
        assert!(!needs_another_fetch(ENRICHMENT_SOURCE, &no_window));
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
