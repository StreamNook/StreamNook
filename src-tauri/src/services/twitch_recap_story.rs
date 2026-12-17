//! The Twitch Recap story: one year of the viewer's Recap, read when they open
//! it and drawn by every shell as a tap-through story (the desktop overlay, the
//! Android cover sheet, the iPhone cover).
//!
//! ## What is asked
//!
//! One query per year, `StreamNookRecap<Y>`, kept as a literal per year and
//! never assembled, because each year's viewer type has its own fields: 2023
//! has no clips, 2026 has no top-percentile flag but adds thank-you videos and
//! Twitch's own share images. The watchdog manifest checks each literal as it
//! is (Verified 2026-12-04 by anonymous probes: each validates and answers
//! `unauthenticated`). The queries are lean: no playback tokens or video
//! qualities, because clips open in the app's own clip player by URL.
//!
//! ## Whose
//!
//! Always the primary account's. The twitch.tv web session is read and its
//! `currentUser` must be that account, or the answer is `AccountMismatch`.
//!
//! ## Cache
//!
//! `twitch_recap_story.json`, keyed by account id then year, fresh for a day.
//! It has its own lock; a write re-reads, changes and writes under it, never
//! across an await. Accounts that left the registry are dropped on write. A
//! file that does not parse is set aside as `.bad` so it cannot block every
//! later write. The emote state, the year list and the years card are never
//! kept: they come from `twitch_recap.json` each time a story is answered, so
//! a grant or a newly read year shows on the next answer.
//!
//! ## One fetch per key
//!
//! Opens of one (account, year) that overlap share one fetch, which runs in its
//! own task so a story closed mid-load still fills the cache. A guard takes the
//! fetch off the map however its task ends, a panic included, before anyone is
//! answered; a waiter whose fetch died answers `Failed`.
//!
//! ## The Recap emote
//!
//! Twitch gives a Recap emote to a viewer who shares (2026 only). After a share
//! goes through, `spawn_grant` tells Twitch (`grantAnnualRecapShareEmote`), with
//! the Client-Integrity token started at the press. Only Twitch's final answers
//! are kept: granted, or not offered (`NOT_SUPPORTED`, `RECAP_NOT_FOUND`);
//! anything else is tried again on the next share.

use std::collections::{BTreeMap, HashMap, HashSet};
use std::future::Future;
use std::hash::Hash;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex, MutexGuard};

use log::{debug, warn};
use once_cell::sync::Lazy;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use sn_i18n::FluentValue;
use tauri::Emitter;
use tokio::sync::watch;

use crate::rt::AppHandle;
use crate::services::account_store::{AccountStore, StoredAccount};
use crate::services::i18n::{self, t, t_args};
use crate::services::member_profile::tile_number;
use crate::services::twitch_integrity::Integrity;
use crate::services::twitch_recap::{self as recap, ViewerPayload};

/// Whether the viewer has the year's Recap emote. Kept by `twitch_recap`
/// (with the dismissals) and filled into every answer, never cached here.
pub use crate::services::twitch_recap::EmoteState;

/// Twitch's own share link for the Recap (the 2026 page shares this one).
pub const SHARE_LINK: &str = "https://www.twitch.tv/annual-recap";

/// Told to every window when Twitch grants the Recap emote: `{ "year": i32 }`.
const GRANTED_EVENT: &str = "recap-emote-granted";

const STORY_FILE: &str = "twitch_recap_story.json";

/// A cached story is answered without asking Twitch for this long.
const STORY_TTL_MS: i64 = 24 * 60 * 60 * 1000;

/// The most entries a list card shows.
const MAX_ITEMS: usize = 5;

pub(crate) const QUERY_2023: &str = "query StreamNookRecap2023($id: ID!) { user(id: $id) { id login displayName profileImageURL(width: 300) } annualRecap(channelID: $id, options: {year: YEAR_2023}) { error viewerRecap { __typename ... on ViewerRecap2023 { totalHoursWatched distinctDaysWatched totalChatsSent totalSubsGifted totalHypeTrainsContributed topViewedChannels { channel { id displayName owner { id login profileImageURL(width: 150) } } totalHoursWatched } topCategoriesWatched { category { id displayName avatarURL(width: 600, height: 800) } isTopPercentile } topEmotes { emote { id text } timesUsed } } } } }";

pub(crate) const QUERY_2024: &str = "query StreamNookRecap2024($id: ID!) { user(id: $id) { id login displayName profileImageURL(width: 300) } annualRecap(channelID: $id, options: {year: YEAR_2024}) { error viewerRecap { __typename ... on ViewerRecap2024 { totalHoursWatched distinctDaysWatched totalChatsSent totalSubsGifted totalHypeTrainsContributed totalClipsCreated topClipCreated { id slug title viewCount assets { thumbnailURL(height: 854) } } topViewedChannels { channel { id displayName owner { id login profileImageURL(width: 150) } } totalHoursWatched } topCategoriesWatched { category { id displayName avatarURL(width: 600, height: 800) } isTopPercentile } topEmotes { emote { id text } timesUsed } } } } }";

pub(crate) const QUERY_2025: &str = "query StreamNookRecap2025($id: ID!) { user(id: $id) { id login displayName profileImageURL(width: 300) } annualRecap(channelID: $id, options: {year: YEAR_2025}) { error viewerRecap { __typename ... on ViewerRecap2025 { totalHoursWatched distinctDaysWatched totalChatsSent totalSubsGifted totalHypeTrainsContributed totalClipsCreated topClipCreated { id slug title viewCount assets { thumbnailURL(height: 854) } } topViewedChannels { channel { id displayName owner { id login profileImageURL(width: 150) } } totalHoursWatched } topCategoriesWatched { category { id displayName avatarURL(width: 600, height: 800) } isTopPercentile } topEmotes { emote { id text } timesUsed } } } } }";

pub(crate) const QUERY_2026: &str = "query StreamNookRecap2026($id: ID!) { user(id: $id) { id login displayName profileImageURL(width: 300) } annualRecap(channelID: $id, options: {year: YEAR_2026}) { error viewerRecap { __typename ... on ViewerRecap2026 { totalHoursWatched distinctDaysWatched totalChatsSent totalSubsGifted totalHypeTrainsContributed totalClipsCreated topClipCreated { id slug title viewCount assets { thumbnailURL(height: 854) } } topViewedChannels { channel { id displayName owner { id login profileImageURL(width: 150) } } } topCategoriesWatched { category { id displayName avatarURL(width: 600, height: 800) } } topEmotes { emote { id text } timesUsed } thankYous { id streamer { id displayName } videoURL } shareables { id cardID locale url } } } } }";

/// Tells Twitch the viewer shared their Recap (input
/// `{year: YEAR_2026, recapType: VIEWER_RECAP}`, read from the 2026 page).
pub(crate) const GRANT_MUTATION: &str = "mutation StreamNookRecapGrant($input: GrantAnnualRecapShareEmoteInput!) { grantAnnualRecapShareEmote(input: $input) { isGranted error } }";

/// The year's query, or None for a year the story cannot show.
pub(crate) fn story_query(year: i32) -> Option<&'static str> {
    match year {
        2023 => Some(QUERY_2023),
        2024 => Some(QUERY_2024),
        2025 => Some(QUERY_2025),
        2026 => Some(QUERY_2026),
        _ => None,
    }
}

/// The year as the grant's enum, for the years whose sharing earns an emote
/// (`twitch_recap::GRANT_YEARS`).
fn grant_year(year: i32) -> Option<&'static str> {
    if !recap::GRANT_YEARS.contains(&year) {
        return None;
    }
    match year {
        2026 => Some("YEAR_2026"),
        _ => None,
    }
}

// ── The answer (shared contract: every shell draws these) ──────────────────

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(tag = "state", rename_all = "snake_case")]
pub enum RecapStoryAnswer {
    Ready { story: RecapStory },
    NotReady,
    SignedOut,
    AccountMismatch,
    Failed,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct RecapStory {
    pub year: i32,
    /// Newest first, only years the story can show.
    pub years: Vec<i32>,
    /// Display name.
    pub name: String,
    pub login: String,
    pub avatar_url: Option<String>,
    /// Empty cards are left out; the shells draw the share card last.
    pub cards: Vec<RecapCard>,
    pub share: RecapShare,
    /// StreamNook's own part, after Twitch's cards: only on the newest year's
    /// story, attached as the answer leaves (`recap_story`), never kept.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub streamnook: Option<crate::services::recap_streamnook::StreamNookRecap>,
    /// The "in other words" page for the year's hours, attached the same way.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub hours_math: Option<crate::services::recap_hours_math::HoursMath>,
    /// The meme page (chat's top emotes, the ones you sent lit), with
    /// StreamNook's part only, attached the same way.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub memes: Option<crate::services::recap_memes::RecapMemes>,
    /// The badges and paints new in the year that are yours, attached the
    /// same way, on every year's story.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub collection: Option<crate::services::recap_collection::RecapCollection>,
    /// The emotes the story pokes fun with, attached the same way.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub decor: Vec<RecapEmote>,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct RecapShare {
    /// Twitch's own `shareables`, the summary first.
    pub twitch_images: Vec<ShareableImage>,
    /// `SHARE_LINK`.
    pub link: String,
    /// Filled at answer time, never cached.
    pub emote: EmoteState,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct ShareableImage {
    pub card_id: String,
    pub locale: String,
    pub url: String,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum RecapCard {
    Intro {
        title: String,
        hours_text: String,
        days_text: Option<String>,
    },
    Channels {
        title: String,
        channels: Vec<RecapChannel>,
    },
    Categories {
        title: String,
        categories: Vec<RecapCategory>,
    },
    Chat {
        title: String,
        messages_text: String,
        emotes: Vec<RecapEmote>,
    },
    Community {
        title: String,
        stats: Vec<RecapStat>,
        top_clip: Option<RecapClip>,
    },
    ThankYou {
        title: String,
        streamer_name: String,
        mp4_url: String,
        webm_url: Option<String>,
    },
    Years {
        title: String,
        bars: Vec<RecapYearBar>,
    },
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct RecapChannel {
    pub login: String,
    pub name: String,
    pub avatar_url: Option<String>,
    pub line: Option<String>,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct RecapCategory {
    pub name: String,
    pub art_url: Option<String>,
    pub top_line: Option<String>,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct RecapEmote {
    pub id: String,
    pub text: String,
    pub image_url: String,
    pub count_text: String,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct RecapStat {
    pub key: String,
    pub value_text: String,
    pub label: String,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct RecapClip {
    pub url: String,
    pub title: String,
    pub thumb_url: Option<String>,
    pub views_text: String,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct RecapYearBar {
    pub year: i32,
    pub hours_text: String,
    pub fraction: f64,
}

/// One year's story as kept on disk, with the numbers the share picture draws.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub(crate) struct CachedStory {
    pub fetched_ms: i64,
    pub hours: i64,
    #[serde(default)]
    pub days: i64,
    #[serde(default)]
    pub messages: i64,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub locale: Option<String>,
    pub story: RecapStory,
}

/// Account id, then year.
type StoryCache = BTreeMap<String, BTreeMap<i32, CachedStory>>;

// ── Reading Twitch's answer ────────────────────────────────────────────────

fn text(v: &Value, pointer: &str) -> Option<String> {
    v.pointer(pointer)
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string)
}

fn count(v: &Value, key: &str) -> i64 {
    v.get(key)
        .and_then(|n| n.as_i64().or_else(|| n.as_f64().map(|f| f.round() as i64)))
        .unwrap_or(0)
        .max(0)
}

fn https(url: Option<String>) -> Option<String> {
    url.filter(|u| u.starts_with("https://"))
}

/// A list field: absent or null is empty; anything else that is not a list
/// breaks only the card that reads it.
fn list<'a>(v: &'a Value, key: &str) -> Result<&'a [Value], String> {
    match v.get(key) {
        None | Some(Value::Null) => Ok(&[]),
        Some(Value::Array(items)) => Ok(items.as_slice()),
        Some(other) => Err(format!("{key} is not a list: {}", short(other))),
    }
}

fn short(v: &Value) -> String {
    v.to_string().chars().take(80).collect()
}

/// Ids and slugs that go into a URL we build: letters, digits, `_` and `-`.
fn url_safe(s: &str) -> bool {
    !s.is_empty()
        && s.chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-')
}

fn intro_card(year: i32, viewer: &Value) -> Result<Option<RecapCard>, String> {
    let hours = count(viewer, "totalHoursWatched");
    if hours <= 0 {
        return Err("no hours watched".into());
    }
    let days = count(viewer, "distinctDaysWatched");
    let year_text = year.to_string();
    Ok(Some(RecapCard::Intro {
        title: t_args(
            "rs-twitch-recap-story-intro-title",
            &[("year", FluentValue::from(year_text.as_str()))],
        ),
        hours_text: recap::hours_words(hours),
        days_text: (days > 0).then(|| {
            let shown = tile_number(days as u64);
            t_args(
                "rs-twitch-recap-story-across-days",
                &[
                    ("count", FluentValue::from(days)),
                    ("shown", FluentValue::from(shown.as_str())),
                ],
            )
        }),
    }))
}

fn channels_card(viewer: &Value) -> Result<Option<RecapCard>, String> {
    let mut channels = Vec::new();
    for entry in list(viewer, "topViewedChannels")? {
        let Some(login) = text(entry, "/channel/owner/login") else {
            continue;
        };
        let name = text(entry, "/channel/displayName").unwrap_or_else(|| login.clone());
        // Only 2023 to 2025 ask the hours per channel.
        let hours = count(entry, "totalHoursWatched");
        channels.push(RecapChannel {
            avatar_url: https(text(entry, "/channel/owner/profileImageURL")),
            line: (hours > 0).then(|| recap::hours_watched_words(hours)),
            login,
            name,
        });
        if channels.len() == MAX_ITEMS {
            break;
        }
    }
    Ok((!channels.is_empty()).then(|| RecapCard::Channels {
        title: t("rs-twitch-recap-story-top-channels"),
        channels,
    }))
}

fn categories_card(viewer: &Value) -> Result<Option<RecapCard>, String> {
    let mut categories = Vec::new();
    for entry in list(viewer, "topCategoriesWatched")? {
        let Some(name) =
            text(entry, "/category/displayName").or_else(|| text(entry, "/category/name"))
        else {
            continue;
        };
        categories.push(RecapCategory {
            name,
            art_url: https(text(entry, "/category/avatarURL")),
            // 2023 to 2025 only; Twitch's 2023 page says "Top 10%!".
            top_line: (entry.get("isTopPercentile").and_then(Value::as_bool) == Some(true))
                .then(|| t("rs-twitch-recap-story-top-10-percent")),
        });
        if categories.len() == MAX_ITEMS {
            break;
        }
    }
    let title = t(if categories.len() == 1 {
        "rs-twitch-recap-story-top-category-one"
    } else {
        "rs-twitch-recap-story-top-categories"
    });
    Ok((!categories.is_empty()).then(|| RecapCard::Categories { title, categories }))
}

fn chat_card(viewer: &Value) -> Result<Option<RecapCard>, String> {
    let messages = count(viewer, "totalChatsSent");
    let mut emotes = Vec::new();
    for entry in list(viewer, "topEmotes")? {
        let (Some(id), Some(code)) = (text(entry, "/emote/id"), text(entry, "/emote/text")) else {
            continue;
        };
        if !url_safe(&id) {
            continue;
        }
        let used = count(entry, "timesUsed");
        let used_shown = tile_number(used as u64);
        emotes.push(RecapEmote {
            image_url: format!("https://static-cdn.jtvnw.net/emoticons/v2/{id}/default/dark/3.0"),
            count_text: t_args(
                "rs-twitch-recap-story-emote-used",
                &[
                    ("count", FluentValue::from(used)),
                    ("shown", FluentValue::from(used_shown.as_str())),
                ],
            ),
            id,
            text: code,
        });
        if emotes.len() == MAX_ITEMS {
            break;
        }
    }
    if messages == 0 && emotes.is_empty() {
        return Ok(None);
    }
    let messages_shown = tile_number(messages as u64);
    Ok(Some(RecapCard::Chat {
        title: t("rs-twitch-recap-story-chat-title"),
        messages_text: t_args(
            "rs-twitch-recap-story-messages",
            &[
                ("count", FluentValue::from(messages)),
                ("shown", FluentValue::from(messages_shown.as_str())),
            ],
        ),
        emotes,
    }))
}

fn community_card(viewer: &Value) -> Result<Option<RecapCard>, String> {
    let mut stats = Vec::new();
    for (key, field) in [
        ("hype_trains", "totalHypeTrainsContributed"),
        ("subs_gifted", "totalSubsGifted"),
        ("clips_made", "totalClipsCreated"),
    ] {
        let n = count(viewer, field);
        if n > 0 {
            let label = t_args(
                match key {
                    "hype_trains" => "rs-twitch-recap-story-stat-hype-trains",
                    "subs_gifted" => "rs-twitch-recap-story-stat-subs-gifted",
                    _ => "rs-twitch-recap-story-stat-clips-made",
                },
                &[("count", FluentValue::from(n))],
            );
            stats.push(RecapStat {
                key: key.into(),
                value_text: tile_number(n as u64),
                label,
            });
        }
    }
    let top_clip = match viewer.get("topClipCreated") {
        None | Some(Value::Null) => None,
        Some(clip @ Value::Object(_)) => top_clip(clip),
        Some(other) => return Err(format!("topClipCreated is not a clip: {}", short(other))),
    };
    if stats.is_empty() && top_clip.is_none() {
        return Ok(None);
    }
    Ok(Some(RecapCard::Community {
        title: t("rs-twitch-recap-story-community-title"),
        stats,
        top_clip,
    }))
}

fn top_clip(clip: &Value) -> Option<RecapClip> {
    let slug = text(clip, "/slug").filter(|s| url_safe(s))?;
    let views = count(clip, "viewCount");
    let views_shown = tile_number(views as u64);
    Some(RecapClip {
        url: format!("https://clips.twitch.tv/{slug}"),
        title: text(clip, "/title").unwrap_or_else(|| t("rs-twitch-recap-story-top-clip")),
        thumb_url: https(text(clip, "/assets/0/thumbnailURL")),
        views_text: t_args(
            "rs-twitch-recap-story-views",
            &[
                ("count", FluentValue::from(views)),
                ("shown", FluentValue::from(views_shown.as_str())),
            ],
        ),
    })
}

/// The first thank-you video, as twitch.tv shows only the first.
fn thank_you_card(viewer: &Value) -> Result<Option<RecapCard>, String> {
    for entry in list(viewer, "thankYous")? {
        let (Some(streamer_name), Some(video)) = (
            text(entry, "/streamer/displayName"),
            https(text(entry, "/videoURL")),
        ) else {
            continue;
        };
        let (mp4_url, webm_url) = video_pair(&video);
        return Ok(Some(RecapCard::ThankYou {
            title: t("rs-twitch-recap-story-superfan"),
            streamer_name,
            mp4_url,
            webm_url,
        }));
    }
    Ok(None)
}

/// Twitch's `.webm` thank-you video has an `.mp4` twin (its page swaps the
/// extension); Safari and AVPlayer need the mp4. (mp4, webm).
pub(crate) fn video_pair(url: &str) -> (String, Option<String>) {
    let (path, query) = match url.find('?') {
        Some(at) => (&url[..at], &url[at..]),
        None => (url, ""),
    };
    match path.strip_suffix(".webm") {
        Some(stem) => (format!("{stem}.mp4{query}"), Some(url.to_string())),
        None => (url.to_string(), None),
    }
}

/// Twitch's own share images, the summary card first, English before other
/// locales (the order the 2026 page looks them up in).
fn share_images(viewer: &Value) -> Vec<ShareableImage> {
    let Ok(items) = list(viewer, "shareables") else {
        return Vec::new();
    };
    let mut images: Vec<ShareableImage> = items
        .iter()
        .filter_map(|e| {
            Some(ShareableImage {
                card_id: text(e, "/cardID")?,
                locale: text(e, "/locale").unwrap_or_default(),
                url: https(text(e, "/url"))?,
            })
        })
        .collect();
    images.sort_by_key(|i| (i.card_id != "summary", i.locale != "en-US"));
    images
}

fn keep(card: &str, parsed: Result<Option<RecapCard>, String>, cards: &mut Vec<RecapCard>) {
    match parsed {
        Ok(Some(c)) => cards.push(c),
        Ok(None) => {}
        Err(e) => warn!("[RecapStory] the {card} card was left out: {e}"),
    }
}

/// The story from a ready answer. Each card is read on its own, so a section
/// Twitch reshapes drops only its card; only missing hours means not ready.
pub(crate) fn build_story(
    year: i32,
    resp: &Value,
    viewer: &Value,
    account: &StoredAccount,
    now_ms: i64,
) -> Option<CachedStory> {
    let intro = intro_card(year, viewer).ok().flatten()?;
    let mut cards = vec![intro];
    keep("channels", channels_card(viewer), &mut cards);
    keep("categories", categories_card(viewer), &mut cards);
    keep("chat", chat_card(viewer), &mut cards);
    keep("community", community_card(viewer), &mut cards);
    keep("thank-you", thank_you_card(viewer), &mut cards);
    let user = &resp["data"]["user"];
    let login = text(user, "/login").unwrap_or_else(|| account.login.clone());
    Some(CachedStory {
        fetched_ms: now_ms,
        hours: count(viewer, "totalHoursWatched"),
        days: count(viewer, "distinctDaysWatched"),
        messages: count(viewer, "totalChatsSent"),
        locale: Some(i18n::locale().code().to_string()),
        story: RecapStory {
            year,
            years: Vec::new(),
            name: text(user, "/displayName").unwrap_or_else(|| account.display_name.clone()),
            avatar_url: https(text(user, "/profileImageURL"))
                .or_else(|| account.avatar_url.clone()),
            login,
            cards,
            share: RecapShare {
                twitch_images: share_images(viewer),
                link: SHARE_LINK.into(),
                emote: EmoteState::None,
            },
            streamnook: None,
            hours_math: None,
            memes: None,
            collection: None,
            decor: Vec::new(),
        },
    })
}

// ── Filling an answer ──────────────────────────────────────────────────────

/// The "your years compared" card, from every year with hours (this one's
/// from the story). Only with two years or more.
pub(crate) fn years_card(year: i32, hours: i64, year_hours: &[(i32, i64)]) -> Option<RecapCard> {
    let mut by_year: BTreeMap<i32, i64> = year_hours
        .iter()
        .copied()
        .filter(|&(y, h)| h > 0 && story_query(y).is_some())
        .collect();
    if hours > 0 {
        by_year.insert(year, hours);
    }
    if by_year.len() < 2 {
        return None;
    }
    let most = by_year.values().copied().max().unwrap_or(1).max(1) as f64;
    Some(RecapCard::Years {
        title: t("rs-twitch-recap-story-years-title"),
        bars: by_year
            .into_iter()
            .map(|(year, h)| RecapYearBar {
                year,
                hours_text: recap::hours_words(h),
                fraction: h as f64 / most,
            })
            .collect(),
    })
}

/// A cached story with what is never cached filled in: the years list, the
/// emote state and the years card.
pub(crate) fn fill(
    cached: CachedStory,
    years: Vec<i32>,
    emote: EmoteState,
    year_hours: &[(i32, i64)],
) -> RecapStory {
    let mut story = cached.story;
    let mut years: Vec<i32> = years
        .into_iter()
        .filter(|y| story_query(*y).is_some())
        .collect();
    if !years.contains(&story.year) {
        years.push(story.year);
    }
    years.sort_unstable_by(|a, b| b.cmp(a));
    years.dedup();
    story.years = years;
    story.share.emote = emote;
    story
        .cards
        .retain(|c| !matches!(c, RecapCard::Years { .. }));
    if let Some(card) = years_card(story.year, cached.hours, year_hours) {
        story.cards.push(card);
    }
    story
}

fn finish(cached: CachedStory, account: &str) -> RecapStory {
    let year = cached.story.year;
    fill(
        cached,
        recap::cached_years(account),
        recap::emote_state(account, year),
        &recap::cached_year_hours(account),
    )
}

fn is_fresh(fetched_ms: i64, now_ms: i64) -> bool {
    (0..STORY_TTL_MS).contains(&(now_ms - fetched_ms))
}

fn now_ms() -> i64 {
    chrono::Utc::now().timestamp_millis()
}

// ── The story cache ────────────────────────────────────────────────────────

static STORY_LOCK: Mutex<()> = Mutex::new(());

fn cache_path() -> Option<PathBuf> {
    crate::services::twitch_service::get_app_data_dir()
        .ok()
        .map(|dir| dir.join(STORY_FILE))
}

fn lock_cache() -> MutexGuard<'static, ()> {
    STORY_LOCK.lock().unwrap_or_else(|e| e.into_inner())
}

/// The recap cache's read rule [R3-m4]: no file is an empty cache, a file that
/// does not parse is set aside as `.bad` and reads as empty, and any other read
/// error is an error, so nothing is written over a file that could not be read.
fn read_cache_at(path: &Path) -> Result<StoryCache, String> {
    recap::load_json(path)
}

/// Re-read, change and write under the cache's lock (never held across an
/// await). The write goes to a temp file of its own, renamed over the cache.
pub(crate) fn update_cache_at(
    path: &Path,
    change: impl FnOnce(&mut StoryCache),
) -> Result<(), String> {
    let _guard = lock_cache();
    let mut cache = read_cache_at(path)?;
    change(&mut cache);
    let bytes = serde_json::to_vec(&cache).map_err(|e| e.to_string())?;
    crate::services::token_vault::write_file_atomic(path, &bytes).map_err(|e| format!("{e:#}"))
}

fn read_story_at(path: &Path, account: &str, year: i32) -> Option<CachedStory> {
    let _guard = lock_cache();
    read_cache_at(path).ok()?.remove(account)?.remove(&year)
}

/// Keep a fetched story. What is filled at answer time is cleared first, and
/// accounts no longer in `keep` (the registry) are dropped.
fn store_at(
    path: &Path,
    account: &str,
    mut cached: CachedStory,
    keep: &HashSet<String>,
) -> Result<(), String> {
    cached.story.share.emote = EmoteState::None;
    cached.story.years.clear();
    cached
        .story
        .cards
        .retain(|c| !matches!(c, RecapCard::Years { .. }));
    let year = cached.story.year;
    update_cache_at(path, |cache| {
        if !keep.is_empty() {
            cache.retain(|id, _| keep.contains(id));
        }
        cache
            .entry(account.to_string())
            .or_default()
            .insert(year, cached);
    })
}

/// The kept story for (account, year), however old: share reads its picture
/// URLs from here, never from the shell.
pub(crate) fn cached_story(account: &str, year: i32) -> Option<CachedStory> {
    read_story_at(&cache_path()?, account, year)
}

// ── One fetch per key ──────────────────────────────────────────────────────

/// Calls that overlap on one key share one run of the work, which runs in its
/// own task. Also used for the share picture's render.
pub(crate) struct SingleFlight<K, V> {
    inner: Arc<Mutex<Flights<K, V>>>,
}

struct Flights<K, V> {
    next: u64,
    running: HashMap<K, (u64, watch::Receiver<Option<V>>)>,
}

/// Takes a run off the map however its task ends (a panic included), but only
/// the run it was made for (the token), never a newer one for the same key.
struct Landing<K: Eq + Hash, V> {
    inner: Arc<Mutex<Flights<K, V>>>,
    key: K,
    token: u64,
}

impl<K: Eq + Hash, V> Drop for Landing<K, V> {
    fn drop(&mut self) {
        let mut flights = self.inner.lock().unwrap_or_else(|e| e.into_inner());
        if flights
            .running
            .get(&self.key)
            .is_some_and(|(token, _)| *token == self.token)
        {
            flights.running.remove(&self.key);
        }
    }
}

impl<K, V> SingleFlight<K, V>
where
    K: Eq + Hash + Clone + Send + 'static,
    V: Clone + Send + Sync + 'static,
{
    pub(crate) fn new() -> Self {
        Self {
            inner: Arc::new(Mutex::new(Flights {
                next: 0,
                running: HashMap::new(),
            })),
        }
    }

    /// The value of the run for `key`: the one already going, or one `make`
    /// starts (`make` only builds the future, under the map's lock). `lost` is
    /// the answer when the run died without one.
    pub(crate) async fn run<Fut>(&self, key: K, make: impl FnOnce() -> Fut, lost: V) -> V
    where
        Fut: Future<Output = V> + Send + 'static,
    {
        let mut rx = {
            let mut flights = self.inner.lock().unwrap_or_else(|e| e.into_inner());
            let joined = flights.running.get(&key).map(|(_, rx)| rx.clone());
            match joined {
                Some(rx) => rx,
                None => {
                    flights.next += 1;
                    let token = flights.next;
                    let (tx, rx) = watch::channel(None);
                    flights.running.insert(key.clone(), (token, rx.clone()));
                    let landing = Landing {
                        inner: self.inner.clone(),
                        key,
                        token,
                    };
                    let fut = make();
                    tauri::async_runtime::spawn(async move {
                        let value = fut.await;
                        // Off the map before anyone is answered, so a caller
                        // that asks again after its answer starts a new run.
                        drop(landing);
                        let _ = tx.send(Some(value));
                    });
                    rx
                }
            }
        };
        let answer = rx
            .wait_for(Option::is_some)
            .await
            .ok()
            .and_then(|seen| (*seen).clone());
        answer.unwrap_or(lost)
    }

    #[cfg(test)]
    fn running(&self) -> usize {
        self.inner
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .running
            .len()
    }
}

// ── Fetching a story ───────────────────────────────────────────────────────

/// Where a story's answer comes from. Production reads the app's twitch.tv
/// session; tests answer from a fake.
#[async_trait::async_trait]
pub(crate) trait StorySource: Send + Sync {
    async fn web_token(&self) -> recap::WebSession;
    async fn current_user(&self, token: &str) -> Result<String, String>;
    async fn query(&self, token: &str, body: Value) -> Result<Value, String>;
}

struct AppSource {
    app: AppHandle,
}

#[async_trait::async_trait]
impl StorySource for AppSource {
    async fn web_token(&self) -> recap::WebSession {
        recap::read_web_session(&self.app).await
    }
    async fn current_user(&self, token: &str) -> Result<String, String> {
        recap::current_user_id(token).await
    }
    async fn query(&self, token: &str, body: Value) -> Result<Value, String> {
        crate::services::auth_proxy::gql_query(token, body)
            .await
            .map_err(|e| format!("{e:#}"))
    }
}

/// A fetch's result: a story to keep, or an answer that is not one.
#[derive(Clone, Debug, PartialEq)]
pub(crate) enum Fetched {
    Story(Box<CachedStory>),
    Answer(RecapStoryAnswer),
}

/// Read one year's story for `account` from Twitch.
pub(crate) async fn fetch_story(
    source: &dyn StorySource,
    account: &StoredAccount,
    year: i32,
    now_ms: i64,
) -> Fetched {
    let Some(query) = story_query(year) else {
        return Fetched::Answer(RecapStoryAnswer::NotReady);
    };
    let token = match source.web_token().await {
        recap::WebSession::Token(t) => t,
        recap::WebSession::Missing => return Fetched::Answer(RecapStoryAnswer::SignedOut),
        // A slow session is not a sign-out: "try again", never a needless sign-in.
        recap::WebSession::Slow => return Fetched::Answer(RecapStoryAnswer::Failed),
    };
    let viewer_id = match source.current_user(&token).await {
        Ok(id) => id,
        Err(e) => {
            warn!("[RecapStory] could not read whose twitch.tv session this is: {e}");
            return Fetched::Answer(RecapStoryAnswer::Failed);
        }
    };
    if viewer_id != account.user_id {
        debug!("[RecapStory] the twitch.tv session is another account's");
        return Fetched::Answer(RecapStoryAnswer::AccountMismatch);
    }
    let body = json!({
        "operationName": format!("StreamNookRecap{year}"),
        "query": query,
        "variables": { "id": viewer_id },
    });
    let resp = match source.query(&token, body).await {
        Ok(resp) => resp,
        Err(e) => {
            warn!("[RecapStory] {year} request failed: {e}");
            return Fetched::Answer(RecapStoryAnswer::Failed);
        }
    };
    match recap::viewer_payload(&resp, year) {
        ViewerPayload::Ready(viewer) => match build_story(year, &resp, viewer, account, now_ms) {
            Some(cached) => Fetched::Story(Box::new(cached)),
            None => Fetched::Answer(RecapStoryAnswer::NotReady),
        },
        ViewerPayload::NotReady => Fetched::Answer(RecapStoryAnswer::NotReady),
        _ => Fetched::Answer(RecapStoryAnswer::Failed),
    }
}

static FLIGHTS: Lazy<SingleFlight<(String, i32), Fetched>> = Lazy::new(SingleFlight::new);

/// `recap_story`: the primary account's story for `year`, from the cache
/// while fresh (unless `refresh`), else from Twitch.
pub(crate) async fn answer(app: &AppHandle, year: i32, refresh: bool) -> RecapStoryAnswer {
    if story_query(year).is_none() {
        return RecapStoryAnswer::NotReady;
    }
    let Some(account) = AccountStore::primary() else {
        return RecapStoryAnswer::SignedOut;
    };
    let Some(path) = cache_path() else {
        return RecapStoryAnswer::Failed;
    };
    if !refresh {
        let current_locale = i18n::locale().code();
        if let Some(cached) = read_story_at(&path, &account.user_id, year) {
            if is_fresh(cached.fetched_ms, now_ms())
                && cached.locale.as_deref() == Some(current_locale)
            {
                return RecapStoryAnswer::Ready {
                    story: finish(cached, &account.user_id),
                };
            }
        }
    }
    let source = AppSource { app: app.clone() };
    let owner = account.clone();
    let fetched = FLIGHTS
        .run(
            (account.user_id.clone(), year),
            move || async move {
                let fetched = fetch_story(&source, &owner, year, now_ms()).await;
                if let Fetched::Story(cached) = &fetched {
                    // The registry is read before the cache's lock is taken.
                    let keep: HashSet<String> = AccountStore::list()
                        .into_iter()
                        .map(|a| a.user_id)
                        .collect();
                    if let Err(e) = store_at(&path, &owner.user_id, (**cached).clone(), &keep) {
                        warn!("[RecapStory] could not keep the {year} story: {e}");
                    }
                }
                fetched
            },
            Fetched::Answer(RecapStoryAnswer::Failed),
        )
        .await;
    match fetched {
        Fetched::Story(cached) => RecapStoryAnswer::Ready {
            story: finish(*cached, &account.user_id),
        },
        Fetched::Answer(answer) => answer,
    }
}

// ── The Recap emote ────────────────────────────────────────────────────────

/// What Twitch said to a grant.
#[derive(Clone, Debug, PartialEq)]
pub(crate) enum GrantOutcome {
    Granted,
    /// Final: the viewer cannot get the emote (`NOT_SUPPORTED`, `RECAP_NOT_FOUND`).
    NotOffered,
    /// Anything else: tried again on the next share.
    RetryLater(String),
}

/// How a grant goes out. Production is `WebGrant`; tests answer from a fake.
#[async_trait::async_trait]
pub(crate) trait GrantDeps: Send + Sync {
    async fn post(&self, body: Value, integrity: Option<&Integrity>) -> Result<Value, String>;
    async fn mint(&self) -> Result<Integrity, String>;
    fn invalidate(&self);
    /// The phone app is in the background: no mint may start.
    fn idle(&self) -> bool;
}

struct WebGrant {
    token: String,
}

#[async_trait::async_trait]
impl GrantDeps for WebGrant {
    async fn post(&self, body: Value, integrity: Option<&Integrity>) -> Result<Value, String> {
        crate::services::twitch_web_gql::post_status(
            Some(&self.token),
            body,
            "RecapGrant",
            integrity,
        )
        .await
        .map_err(|(status, e)| match status {
            Some(s) => format!("{e} ({s})"),
            None => e,
        })
    }
    async fn mint(&self) -> Result<Integrity, String> {
        crate::services::twitch_integrity::get().await
    }
    fn invalidate(&self) {
        crate::services::twitch_integrity::invalidate();
    }
    fn idle(&self) -> bool {
        crate::services::window_visibility::phone_idle()
    }
}

fn grant_body(year_enum: &str) -> Value {
    json!({
        "operationName": "StreamNookRecapGrant",
        "query": GRANT_MUTATION,
        "variables": { "input": { "year": year_enum, "recapType": "VIEWER_RECAP" } },
    })
}

/// Twitch refused the call for want of a fresh Client-Integrity token.
fn integrity_refused(v: &Value) -> bool {
    v.get("errors")
        .and_then(Value::as_array)
        .is_some_and(|errors| {
            errors.iter().any(|e| {
                e.pointer("/extensions/code")
                    .and_then(Value::as_str)
                    .is_some_and(|c| c.eq_ignore_ascii_case("IntegrityCheckFailed"))
                    || e.get("message")
                        .and_then(Value::as_str)
                        .is_some_and(|m| m.to_ascii_lowercase().contains("integrity"))
            })
        })
}

fn read_grant(v: &Value) -> GrantOutcome {
    let node = v
        .pointer("/data/grantAnnualRecapShareEmote")
        .filter(|n| n.is_object());
    if node
        .and_then(|n| n.get("isGranted"))
        .and_then(Value::as_bool)
        == Some(true)
    {
        return GrantOutcome::Granted;
    }
    match node.and_then(|n| n.get("error")).and_then(Value::as_str) {
        Some("NOT_SUPPORTED") | Some("RECAP_NOT_FOUND") => GrantOutcome::NotOffered,
        Some(other) => GrantOutcome::RetryLater(format!("Twitch answered {other}")),
        None => GrantOutcome::RetryLater(format!(
            "no grant in the answer: {}",
            short(v.get("errors").unwrap_or(&Value::Null))
        )),
    }
}

/// One grant: sent with the token minted at the press; if Twitch refuses that
/// token, once more with a fresh one, but never minting while the phone app
/// is in the background (the whisper and cheer pattern).
pub(crate) async fn run_grant(
    deps: &dyn GrantDeps,
    year_enum: &str,
    press_integrity: Option<Integrity>,
) -> GrantOutcome {
    let body = grant_body(year_enum);
    let first = match deps.post(body.clone(), press_integrity.as_ref()).await {
        Ok(v) => v,
        Err(e) => return GrantOutcome::RetryLater(e),
    };
    if !integrity_refused(&first) {
        return read_grant(&first);
    }
    if deps.idle() {
        return GrantOutcome::RetryLater(
            "Twitch's security check waits for the app to be open".into(),
        );
    }
    deps.invalidate();
    let fresh = match deps.mint().await {
        Ok(i) => i,
        Err(e) => return GrantOutcome::RetryLater(e),
    };
    match deps.post(body, Some(&fresh)).await {
        Ok(v) => read_grant(&v),
        Err(e) => GrantOutcome::RetryLater(e),
    }
}

/// What a share press starts for the grant that follows it.
pub(crate) struct GrantPress {
    year: i32,
    year_enum: &'static str,
    primary: String,
    who: tauri::async_runtime::JoinHandle<Option<(String, String)>>,
    integrity: tauri::async_runtime::JoinHandle<Result<Integrity, String>>,
}

impl GrantPress {
    /// At the press, only when a grant can follow (a year that earns the emote,
    /// still available to this account): stamp the viewer's ask, then start the
    /// integrity token and the session read beside the download or render, so
    /// both are done before a phone's share sheet sends the app to the
    /// background.
    pub(crate) fn start(app: &AppHandle, year: i32, primary: &str) -> Option<GrantPress> {
        let year_enum = grant_year(year)?;
        if !matches!(recap::emote_state(primary, year), EmoteState::Available) {
            return None;
        }
        crate::services::twitch_integrity::user_asked();
        let integrity = tauri::async_runtime::spawn(crate::services::twitch_integrity::get());
        let app = app.clone();
        let who = tauri::async_runtime::spawn(async move {
            let token = recap::web_session_token(&app).await?;
            match recap::current_user_id(&token).await {
                Ok(id) => Some((token, id)),
                Err(e) => {
                    debug!("[RecapStory] whose session, for the emote: {e}");
                    None
                }
            }
        });
        Some(GrantPress {
            year,
            year_enum,
            primary: primary.to_string(),
            who,
            integrity,
        })
    }
}

/// After a share went through: tell Twitch, in the background (never waiting
/// on a share sheet). Kept only on a final answer; the windows hear a grant.
pub(crate) fn spawn_grant(app: AppHandle, press: GrantPress) {
    tauri::async_runtime::spawn(async move {
        let GrantPress {
            year,
            year_enum,
            primary,
            who,
            integrity,
        } = press;
        let Ok(Some((token, viewer))) = who.await else {
            debug!("[RecapStory] no twitch.tv session for the Recap emote");
            return;
        };
        if viewer != primary {
            debug!("[RecapStory] the twitch.tv session is another account's; no emote grant");
            return;
        }
        let integrity = match integrity.await {
            Ok(Ok(i)) => Some(i),
            Ok(Err(e)) => {
                debug!("[RecapStory] no integrity token for the emote grant: {e}");
                None
            }
            Err(_) => None,
        };
        match run_grant(&WebGrant { token }, year_enum, integrity).await {
            GrantOutcome::Granted => {
                recap::record_grant(&viewer, year, true);
                if let Err(e) = app.emit(GRANTED_EVENT, json!({ "year": year })) {
                    warn!("[RecapStory] could not tell the windows about the emote: {e}");
                }
            }
            GrantOutcome::NotOffered => recap::record_grant(&viewer, year, false),
            GrantOutcome::RetryLater(e) => debug!("[RecapStory] Recap emote not granted yet: {e}"),
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::VecDeque;
    use std::sync::atomic::{AtomicUsize, Ordering};
    use std::time::{Duration, Instant};

    fn account() -> StoredAccount {
        StoredAccount {
            user_id: "123".into(),
            login: "viewer".into(),
            display_name: "Viewer".into(),
            avatar_url: Some("https://static-cdn.jtvnw.net/fallback.png".into()),
            is_primary: true,
            added_at: 0,
        }
    }

    fn viewer_2026() -> Value {
        json!({
            "__typename": "ViewerRecap2026",
            "totalHoursWatched": 1551,
            "distinctDaysWatched": 240,
            "totalChatsSent": 4521,
            "totalSubsGifted": 12,
            "totalHypeTrainsContributed": 3,
            "totalClipsCreated": 1,
            "topClipCreated": {
                "id": "c1", "slug": "AwkwardHelplessSalamander", "title": "the play", "viewCount": 1234,
                "assets": [{ "thumbnailURL": "https://clips-media-assets2.twitch.tv/t.jpg" }]
            },
            "topViewedChannels": [
                { "channel": { "id": "1", "displayName": "xQc", "owner": { "id": "1", "login": "xqc", "profileImageURL": "https://static-cdn.jtvnw.net/x.png" } } },
                { "channel": { "id": "2", "displayName": "NoOwner", "owner": null } }
            ],
            "topCategoriesWatched": [
                { "category": { "id": "509658", "displayName": "Just Chatting", "avatarURL": "https://static-cdn.jtvnw.net/ttv-boxart/509658-600x800.jpg" } }
            ],
            "topEmotes": [
                { "emote": { "id": "25", "text": "Kappa" }, "timesUsed": 1 },
                { "emote": { "id": "bad/../id", "text": "Bad" }, "timesUsed": 9 }
            ],
            "thankYous": [
                { "id": "t1", "streamer": { "id": "1", "displayName": "xQc" }, "videoURL": "https://thank-yous.twitch.tv/v/abc.webm" }
            ],
            "shareables": [
                { "id": "s2", "cardID": "hours-watched", "locale": "en-US", "url": "https://recap.twitch.tv/hours.jpg" },
                { "id": "s1", "cardID": "summary", "locale": "de-DE", "url": "https://recap.twitch.tv/sum-de.jpg" },
                { "id": "s0", "cardID": "summary", "locale": "en-US", "url": "https://recap.twitch.tv/sum-en.jpg" },
                { "id": "s3", "cardID": "summary", "locale": "en-US", "url": "http://recap.twitch.tv/plain.jpg" }
            ]
        })
    }

    fn viewer_2023() -> Value {
        json!({
            "__typename": "ViewerRecap2023",
            "totalHoursWatched": 812,
            "distinctDaysWatched": 1,
            "totalChatsSent": 0,
            "totalSubsGifted": 0,
            "totalHypeTrainsContributed": 1,
            "topViewedChannels": [
                { "channel": { "id": "1", "displayName": "xQc", "owner": { "id": "1", "login": "xqc", "profileImageURL": null } }, "totalHoursWatched": 120 }
            ],
            "topCategoriesWatched": [
                { "category": { "id": "1", "displayName": "Just Chatting", "avatarURL": "https://static-cdn.jtvnw.net/a.jpg" }, "isTopPercentile": true },
                { "category": { "id": "2", "displayName": "Chess", "avatarURL": null }, "isTopPercentile": false }
            ],
            "topEmotes": []
        })
    }

    fn resp_with(viewer: Value) -> Value {
        json!({ "data": {
            "user": { "id": "123", "login": "viewer", "displayName": "Viewer", "profileImageURL": "https://static-cdn.jtvnw.net/u.png" },
            "annualRecap": { "error": null, "viewerRecap": viewer }
        } })
    }

    fn kinds(story: &RecapStory) -> Vec<String> {
        story
            .cards
            .iter()
            .map(|c| {
                serde_json::to_value(c).unwrap()["kind"]
                    .as_str()
                    .unwrap()
                    .to_string()
            })
            .collect()
    }

    /// A scratch folder removed when the test ends.
    struct Scratch(PathBuf);

    impl Drop for Scratch {
        fn drop(&mut self) {
            let _ = std::fs::remove_dir_all(&self.0);
        }
    }

    fn temp_cache(name: &str) -> (Scratch, PathBuf) {
        let dir =
            std::env::temp_dir().join(format!("sn-recap-story-{}-{name}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        let path = dir.join(STORY_FILE);
        (Scratch(dir), path)
    }

    fn sample(year: i32, fetched_ms: i64) -> CachedStory {
        let viewer = viewer_2026();
        let mut cached = build_story(
            2026,
            &resp_with(viewer.clone()),
            &viewer,
            &account(),
            fetched_ms,
        )
        .unwrap();
        cached.story.year = year;
        cached
    }

    #[test]
    fn each_years_query_asks_exactly_that_years_fields() {
        for year in [2023, 2024, 2025, 2026] {
            let q = story_query(year).unwrap();
            assert!(
                q.starts_with(&format!("query StreamNookRecap{year}($id: ID!) {{")),
                "{year}"
            );
            assert!(
                q.contains(&format!("options: {{year: YEAR_{year}}}")),
                "{year}"
            );
            assert!(
                q.contains(&format!(
                    "viewerRecap {{ __typename ... on ViewerRecap{year} {{"
                )),
                "{year}"
            );
            for lean in [
                "playbackAccessToken",
                "videoQualities",
                "supportedCodecs",
                "clipsCreated {",
            ] {
                assert!(!q.contains(lean), "{year} asks {lean}");
            }
        }
        assert!(!QUERY_2023.contains("Clip"), "2023 has no clip fields");
        for q in [QUERY_2024, QUERY_2025, QUERY_2026] {
            assert!(q.contains("totalClipsCreated topClipCreated {"));
        }
        for q in [QUERY_2023, QUERY_2024, QUERY_2025] {
            assert!(q.contains("isTopPercentile") && q.contains("} totalHoursWatched }"));
            assert!(!q.contains("thankYous") && !q.contains("shareables"));
        }
        assert!(
            !QUERY_2026.contains("isTopPercentile"),
            "the 2026 page does not ask it"
        );
        assert!(QUERY_2026.contains("thankYous { id streamer { id displayName } videoURL }"));
        assert!(QUERY_2026.contains("shareables { id cardID locale url }"));
        assert!(story_query(2022).is_none() && story_query(2027).is_none());
    }

    #[test]
    fn every_story_year_has_a_query_and_no_other() {
        let with_query: Vec<i32> = (2000..2100).filter(|y| story_query(*y).is_some()).collect();
        assert_eq!(with_query, recap::STORY_YEARS.to_vec());
    }

    fn manifest() -> Option<Value> {
        let path = std::env::var_os("STREAMNOOK_GQL_MANIFEST")
            .map(PathBuf::from)
            .unwrap_or_else(|| {
                Path::new(env!("CARGO_MANIFEST_DIR"))
                    .join("../../StreamNookBot/data/twitch-gql-manifest.json")
            });
        let text = std::fs::read_to_string(path).ok()?;
        Some(serde_json::from_str(&text).expect("twitch-gql-manifest.json is JSON"))
    }

    /// The watchdog checks the exact text the app sends, or a drift between
    /// the two would hide a break. Skipped where the private manifest is absent.
    #[test]
    fn the_watchdog_checks_every_story_query_and_the_grant_as_written() {
        let Some(m) = manifest() else { return };
        let ops = m["operations"].as_array().expect("operations");
        let entry = |prefix: &str| {
            ops.iter()
                .find(|o| o["match"].as_str() == Some(prefix))
                .unwrap_or_else(|| panic!("no manifest entry matches {prefix:?}"))
                .clone()
        };
        for &year in recap::STORY_YEARS {
            let op = entry(&format!("query StreamNookRecap{year}("));
            assert_eq!(op["file"], "src-tauri/src/services/twitch_recap_story.rs");
            assert_eq!(
                op["checks"][0]["query"].as_str(),
                story_query(year),
                "{year}"
            );
        }
        let grant = entry("mutation StreamNookRecapGrant(");
        assert_eq!(grant["type"], "mutation");
        assert_eq!(
            grant["file"],
            "src-tauri/src/services/twitch_recap_story.rs"
        );
        assert_eq!(grant["checks"][0]["query"].as_str(), Some(GRANT_MUTATION));
    }

    #[test]
    fn a_2026_answer_builds_every_card_in_order() {
        let viewer = viewer_2026();
        let cached = build_story(2026, &resp_with(viewer.clone()), &viewer, &account(), 7).unwrap();
        let story = &cached.story;
        assert_eq!(
            kinds(story),
            [
                "intro",
                "channels",
                "categories",
                "chat",
                "community",
                "thank_you"
            ]
        );
        assert_eq!(
            (
                cached.fetched_ms,
                cached.hours,
                cached.days,
                cached.messages
            ),
            (7, 1551, 240, 4521)
        );
        assert_eq!(
            (story.name.as_str(), story.login.as_str()),
            ("Viewer", "viewer")
        );
        assert_eq!(
            story.avatar_url.as_deref(),
            Some("https://static-cdn.jtvnw.net/u.png")
        );
        match &story.cards[0] {
            RecapCard::Intro {
                title,
                hours_text,
                days_text,
            } => {
                assert_eq!(title, "Your 2026 on Twitch");
                assert_eq!(hours_text, "1,551 hours");
                assert_eq!(days_text.as_deref(), Some("across 240 days"));
            }
            other => panic!("{other:?}"),
        }
        match &story.cards[1] {
            RecapCard::Channels { channels, .. } => {
                assert_eq!(channels.len(), 1, "a channel without a login is skipped");
                assert_eq!(channels[0].line, None, "2026 asks no hours per channel");
            }
            other => panic!("{other:?}"),
        }
        match &story.cards[2] {
            RecapCard::Categories { title, categories } => {
                assert_eq!(title, "Your #1 category");
                assert_eq!(categories[0].top_line, None);
            }
            other => panic!("{other:?}"),
        }
        match &story.cards[3] {
            RecapCard::Chat {
                messages_text,
                emotes,
                ..
            } => {
                assert_eq!(messages_text, "4,521 messages");
                assert_eq!(emotes.len(), 1, "an id that is not URL-safe is dropped");
                assert_eq!(emotes[0].count_text, "used once");
                assert_eq!(
                    emotes[0].image_url,
                    "https://static-cdn.jtvnw.net/emoticons/v2/25/default/dark/3.0"
                );
            }
            other => panic!("{other:?}"),
        }
        match &story.cards[4] {
            RecapCard::Community {
                stats, top_clip, ..
            } => {
                let words: Vec<(&str, &str, &str)> = stats
                    .iter()
                    .map(|s| (s.key.as_str(), s.value_text.as_str(), s.label.as_str()))
                    .collect();
                assert_eq!(
                    words,
                    [
                        ("hype_trains", "3", "hype trains joined"),
                        ("subs_gifted", "12", "subs gifted"),
                        ("clips_made", "1", "clip made")
                    ]
                );
                let clip = top_clip.as_ref().unwrap();
                assert_eq!(
                    clip.url,
                    "https://clips.twitch.tv/AwkwardHelplessSalamander"
                );
                assert_eq!(clip.views_text, "1,234 views");
            }
            other => panic!("{other:?}"),
        }
        match &story.cards[5] {
            RecapCard::ThankYou {
                title,
                streamer_name,
                mp4_url,
                webm_url,
            } => {
                assert_eq!(title, "Superfan status unlocked");
                assert_eq!(streamer_name, "xQc");
                assert_eq!(mp4_url, "https://thank-yous.twitch.tv/v/abc.mp4");
                assert_eq!(
                    webm_url.as_deref(),
                    Some("https://thank-yous.twitch.tv/v/abc.webm")
                );
            }
            other => panic!("{other:?}"),
        }
        let urls: Vec<&str> = story
            .share
            .twitch_images
            .iter()
            .map(|i| i.url.as_str())
            .collect();
        assert_eq!(
            urls,
            [
                "https://recap.twitch.tv/sum-en.jpg",
                "https://recap.twitch.tv/sum-de.jpg",
                "https://recap.twitch.tv/hours.jpg"
            ],
            "summary first, English first, http dropped"
        );
        assert_eq!(story.share.link, SHARE_LINK);
    }

    #[test]
    fn a_2023_answer_has_top_lines_hours_per_channel_and_no_clips() {
        let viewer = viewer_2023();
        let story = build_story(2023, &resp_with(viewer.clone()), &viewer, &account(), 0)
            .unwrap()
            .story;
        assert_eq!(
            kinds(&story),
            ["intro", "channels", "categories", "community"],
            "no chat, no thank-you"
        );
        match &story.cards[0] {
            RecapCard::Intro {
                hours_text,
                days_text,
                ..
            } => {
                assert_eq!(hours_text, "812 hours");
                assert_eq!(days_text.as_deref(), Some("across 1 day"));
            }
            other => panic!("{other:?}"),
        }
        match &story.cards[1] {
            RecapCard::Channels { channels, .. } => {
                assert_eq!(channels[0].line.as_deref(), Some("120 hours watched"));
                assert_eq!(channels[0].avatar_url, None);
            }
            other => panic!("{other:?}"),
        }
        match &story.cards[2] {
            RecapCard::Categories { title, categories } => {
                assert_eq!(title, "Your top categories");
                assert_eq!(categories[0].top_line.as_deref(), Some("Top 10%"));
                assert_eq!(categories[1].top_line, None);
            }
            other => panic!("{other:?}"),
        }
        match &story.cards[3] {
            RecapCard::Community {
                stats, top_clip, ..
            } => {
                assert_eq!(stats.len(), 1);
                assert_eq!(stats[0].label, "hype train joined");
                assert_eq!(*top_clip, None);
            }
            other => panic!("{other:?}"),
        }
        assert!(story.share.twitch_images.is_empty());
    }

    #[test]
    fn one_broken_section_drops_only_its_card() {
        let mut viewer = viewer_2026();
        viewer["topCategoriesWatched"] = json!(42);
        viewer["topClipCreated"] = json!("not a clip");
        let story = build_story(2026, &resp_with(viewer.clone()), &viewer, &account(), 0)
            .unwrap()
            .story;
        assert_eq!(kinds(&story), ["intro", "channels", "chat", "thank_you"]);
    }

    #[test]
    fn only_missing_hours_means_not_ready() {
        let mut viewer = viewer_2026();
        viewer["totalHoursWatched"] = json!(0);
        assert!(build_story(2026, &resp_with(viewer.clone()), &viewer, &account(), 0).is_none());
    }

    #[test]
    fn a_missing_user_falls_back_to_the_account() {
        let viewer = viewer_2026();
        let resp =
            json!({ "data": { "user": null, "annualRecap": { "viewerRecap": viewer.clone() } } });
        let story = build_story(2026, &resp, &viewer, &account(), 0)
            .unwrap()
            .story;
        assert_eq!(
            (story.name.as_str(), story.login.as_str()),
            ("Viewer", "viewer")
        );
        assert_eq!(
            story.avatar_url.as_deref(),
            Some("https://static-cdn.jtvnw.net/fallback.png")
        );
    }

    #[test]
    fn a_thank_you_without_webm_keeps_its_one_url() {
        assert_eq!(
            video_pair("https://t.tv/a.webm?sig=1"),
            (
                "https://t.tv/a.mp4?sig=1".to_string(),
                Some("https://t.tv/a.webm?sig=1".to_string())
            )
        );
        assert_eq!(
            video_pair("https://t.tv/a.mp4"),
            ("https://t.tv/a.mp4".to_string(), None)
        );
    }

    #[test]
    fn the_years_card_needs_two_years_and_scales_to_the_most() {
        assert_eq!(years_card(2026, 100, &[]), None);
        assert_eq!(
            years_card(2026, 100, &[(2026, 90)]),
            None,
            "this year's own hours win, still one year"
        );
        match years_card(2026, 100, &[(2024, 50), (2022, 400), (2025, 0)]) {
            Some(RecapCard::Years { title, bars }) => {
                assert_eq!(title, "Your years on Twitch");
                let seen: Vec<(i32, &str, f64)> = bars
                    .iter()
                    .map(|b| (b.year, b.hours_text.as_str(), b.fraction))
                    .collect();
                assert_eq!(
                    seen,
                    [(2024, "50 hours", 0.5), (2026, "100 hours", 1.0)],
                    "2022 has no story, 2025 no hours"
                );
            }
            other => panic!("{other:?}"),
        }
    }

    /// [R3-m3] A grant after the story was cached shows on the next answer:
    /// the emote is filled at answer time and never kept on disk.
    #[test]
    fn a_grant_after_caching_shows_on_the_next_answer() {
        let (_scratch, path) = temp_cache("grant");
        let keep: HashSet<String> = ["123".to_string()].into();
        let mut cached = sample(2026, 1);
        cached.story.share.emote = EmoteState::Granted;
        store_at(&path, "123", cached, &keep).unwrap();
        let raw = std::fs::read_to_string(&path).unwrap();
        assert!(
            !raw.contains("\"granted\""),
            "the emote state is never kept"
        );
        let stored = read_story_at(&path, "123", 2026).unwrap();
        assert_eq!(stored.story.share.emote, EmoteState::None);
        let before = fill(stored.clone(), vec![2026], EmoteState::Available, &[]);
        assert_eq!(before.share.emote, EmoteState::Available);
        let after = fill(stored, vec![2026], EmoteState::Granted, &[]);
        assert_eq!(after.share.emote, EmoteState::Granted);
    }

    #[test]
    fn the_year_list_is_newest_first_and_only_story_years() {
        let story = fill(
            sample(2025, 0),
            vec![2023, 2026, 2022, 2024],
            EmoteState::None,
            &[],
        );
        assert_eq!(story.years, [2026, 2025, 2024, 2023]);
        assert!(
            !story
                .cards
                .iter()
                .any(|c| matches!(c, RecapCard::Years { .. })),
            "one year with hours: no years card"
        );
        let story = fill(
            sample(2026, 0),
            vec![2026, 2025],
            EmoteState::None,
            &[(2025, 862)],
        );
        assert!(
            matches!(story.cards.last(), Some(RecapCard::Years { .. })),
            "the years card comes last"
        );
    }

    #[test]
    fn a_story_is_fresh_for_a_day() {
        assert!(is_fresh(1_000, 1_000));
        assert!(is_fresh(1_000, 1_000 + STORY_TTL_MS - 1));
        assert!(!is_fresh(1_000, 1_000 + STORY_TTL_MS));
        assert!(
            !is_fresh(1_000 + 60_000, 1_000),
            "a story from the future is not trusted"
        );
    }

    #[test]
    fn a_corrupt_cache_is_set_aside_and_the_next_write_succeeds() {
        let (_scratch, path) = temp_cache("corrupt");
        std::fs::write(&path, b"{ not json").unwrap();
        let keep: HashSet<String> = ["123".to_string()].into();
        store_at(&path, "123", sample(2026, 5), &keep).unwrap();
        assert_eq!(
            std::fs::read(path.with_extension("json.bad")).unwrap(),
            b"{ not json"
        );
        assert_eq!(read_story_at(&path, "123", 2026).unwrap().fetched_ms, 5);
    }

    #[test]
    fn a_read_error_other_than_missing_aborts_the_write() {
        let (_scratch, path) = temp_cache("unreadable");
        // A folder where the file should be: reading it fails, and not as NotFound.
        std::fs::create_dir_all(&path).unwrap();
        let result = update_cache_at(&path, |cache| {
            cache.insert("123".into(), BTreeMap::new());
        });
        assert!(
            result.is_err(),
            "nothing is written over a cache that could not be read"
        );
        assert!(path.is_dir());
    }

    #[test]
    fn accounts_that_left_the_registry_are_dropped_on_write() {
        let (_scratch, path) = temp_cache("prune");
        let both: HashSet<String> = ["123".to_string(), "456".to_string()].into();
        store_at(&path, "456", sample(2025, 1), &both).unwrap();
        store_at(&path, "123", sample(2026, 2), &both).unwrap();
        let only: HashSet<String> = ["123".to_string()].into();
        store_at(&path, "123", sample(2024, 3), &only).unwrap();
        assert!(read_story_at(&path, "456", 2025).is_none());
        assert_eq!(read_story_at(&path, "123", 2026).unwrap().fetched_ms, 2);
        assert_eq!(read_story_at(&path, "123", 2024).unwrap().fetched_ms, 3);
    }

    #[tokio::test]
    async fn overlapping_opens_share_one_fetch_and_leave_no_entry() {
        let flights: Arc<SingleFlight<(String, i32), u32>> = Arc::new(SingleFlight::new());
        let calls = Arc::new(AtomicUsize::new(0));
        let ask = |flights: Arc<SingleFlight<(String, i32), u32>>, calls: Arc<AtomicUsize>| async move {
            flights
                .run(
                    ("123".to_string(), 2026),
                    move || async move {
                        calls.fetch_add(1, Ordering::SeqCst);
                        tokio::time::sleep(Duration::from_millis(40)).await;
                        7
                    },
                    0,
                )
                .await
        };
        let (a, b) = tokio::join!(
            ask(flights.clone(), calls.clone()),
            ask(flights.clone(), calls.clone())
        );
        assert_eq!((a, b), (7, 7));
        assert_eq!(calls.load(Ordering::SeqCst), 1, "one fetch for one key");
        assert_eq!(flights.running(), 0, "the map entry is removed");
        assert_eq!(ask(flights.clone(), calls.clone()).await, 7);
        assert_eq!(
            calls.load(Ordering::SeqCst),
            2,
            "a later open starts a new fetch"
        );
    }

    #[tokio::test]
    async fn a_fetch_that_panics_answers_failed_and_leaves_no_entry() {
        let flights: SingleFlight<(String, i32), Fetched> = SingleFlight::new();
        let answer = flights
            .run(
                ("123".to_string(), 2026),
                || async {
                    tokio::time::sleep(Duration::from_millis(5)).await;
                    panic!("boom")
                },
                Fetched::Answer(RecapStoryAnswer::Failed),
            )
            .await;
        assert_eq!(answer, Fetched::Answer(RecapStoryAnswer::Failed));
        let started = Instant::now();
        while flights.running() != 0 && started.elapsed() < Duration::from_secs(2) {
            tokio::time::sleep(Duration::from_millis(5)).await;
        }
        assert_eq!(
            flights.running(),
            0,
            "the guard took the dead fetch off the map"
        );
    }

    struct FakeSource {
        token: recap::WebSession,
        user: Result<String, String>,
        resp: Value,
        queries: AtomicUsize,
    }

    #[async_trait::async_trait]
    impl StorySource for FakeSource {
        async fn web_token(&self) -> recap::WebSession {
            self.token.clone()
        }
        async fn current_user(&self, _token: &str) -> Result<String, String> {
            self.user.clone()
        }
        async fn query(&self, _token: &str, body: Value) -> Result<Value, String> {
            self.queries.fetch_add(1, Ordering::SeqCst);
            assert_eq!(body["variables"]["id"], "123");
            assert_eq!(body["operationName"], "StreamNookRecap2026");
            assert_eq!(body["query"].as_str(), Some(QUERY_2026));
            Ok(self.resp.clone())
        }
    }

    fn source(user: &str) -> FakeSource {
        FakeSource {
            token: recap::WebSession::Token("t".into()),
            user: Ok(user.into()),
            resp: resp_with(viewer_2026()),
            queries: AtomicUsize::new(0),
        }
    }

    #[tokio::test]
    async fn another_accounts_session_is_refused_before_any_query() {
        let src = source("999");
        assert_eq!(
            fetch_story(&src, &account(), 2026, 0).await,
            Fetched::Answer(RecapStoryAnswer::AccountMismatch)
        );
        assert_eq!(src.queries.load(Ordering::SeqCst), 0);
    }

    #[tokio::test]
    async fn no_web_session_is_signed_out() {
        let mut src = source("123");
        src.token = recap::WebSession::Missing;
        assert_eq!(
            fetch_story(&src, &account(), 2026, 0).await,
            Fetched::Answer(RecapStoryAnswer::SignedOut)
        );
    }

    #[tokio::test]
    async fn a_slow_web_session_fails_instead_of_signing_out() {
        let mut src = source("123");
        src.token = recap::WebSession::Slow;
        assert_eq!(
            fetch_story(&src, &account(), 2026, 0).await,
            Fetched::Answer(RecapStoryAnswer::Failed),
            "a session that only answered late is not a sign-out"
        );
        assert_eq!(src.queries.load(Ordering::SeqCst), 0);
    }

    #[tokio::test]
    async fn a_matching_session_builds_the_story() {
        let src = source("123");
        match fetch_story(&src, &account(), 2026, 9).await {
            Fetched::Story(cached) => {
                assert_eq!(cached.fetched_ms, 9);
                assert_eq!(cached.story.year, 2026);
            }
            other => panic!("{other:?}"),
        }
        assert_eq!(src.queries.load(Ordering::SeqCst), 1);
    }

    #[tokio::test]
    async fn a_year_twitch_has_not_filled_is_not_ready() {
        let mut src = source("123");
        src.resp = json!({ "data": { "user": null, "annualRecap": { "error": null, "viewerRecap": null } } });
        assert_eq!(
            fetch_story(&src, &account(), 2026, 0).await,
            Fetched::Answer(RecapStoryAnswer::NotReady)
        );
    }

    #[derive(Default)]
    struct FakeGrant {
        answers: Mutex<VecDeque<Result<Value, String>>>,
        sent_with: Mutex<Vec<Option<String>>>,
        mints: AtomicUsize,
        invalidations: AtomicUsize,
        idle: bool,
    }

    #[async_trait::async_trait]
    impl GrantDeps for FakeGrant {
        async fn post(&self, body: Value, integrity: Option<&Integrity>) -> Result<Value, String> {
            assert_eq!(
                body["variables"]["input"],
                json!({ "year": "YEAR_2026", "recapType": "VIEWER_RECAP" })
            );
            self.sent_with
                .lock()
                .unwrap()
                .push(integrity.map(|i| i.token.clone()));
            self.answers
                .lock()
                .unwrap()
                .pop_front()
                .expect("an answer for every post")
        }
        async fn mint(&self) -> Result<Integrity, String> {
            self.mints.fetch_add(1, Ordering::SeqCst);
            Ok(Integrity {
                token: "fresh".into(),
                device_id: "d".into(),
                user_agent: "u".into(),
            })
        }
        fn invalidate(&self) {
            self.invalidations.fetch_add(1, Ordering::SeqCst);
        }
        fn idle(&self) -> bool {
            self.idle
        }
    }

    fn fake(answers: Vec<Result<Value, String>>) -> FakeGrant {
        FakeGrant {
            answers: Mutex::new(answers.into()),
            ..Default::default()
        }
    }

    fn press() -> Option<Integrity> {
        Some(Integrity {
            token: "press".into(),
            device_id: "d".into(),
            user_agent: "u".into(),
        })
    }

    fn granted(is: bool, error: Option<&str>) -> Result<Value, String> {
        Ok(json!({ "data": { "grantAnnualRecapShareEmote": { "isGranted": is, "error": error } } }))
    }

    fn integrity_failed() -> Result<Value, String> {
        Ok(
            json!({ "errors": [{ "message": "failed integrity check", "extensions": { "code": "IntegrityCheckFailed" } }], "data": null }),
        )
    }

    #[tokio::test]
    async fn a_grant_uses_the_token_from_the_press_and_is_kept_when_granted() {
        let deps = fake(vec![granted(true, None)]);
        assert_eq!(
            run_grant(&deps, "YEAR_2026", press()).await,
            GrantOutcome::Granted
        );
        assert_eq!(*deps.sent_with.lock().unwrap(), [Some("press".to_string())]);
        assert_eq!(deps.mints.load(Ordering::SeqCst), 0);
    }

    #[tokio::test]
    async fn not_supported_and_recap_not_found_are_final() {
        for code in ["NOT_SUPPORTED", "RECAP_NOT_FOUND"] {
            let deps = fake(vec![granted(false, Some(code))]);
            assert_eq!(
                run_grant(&deps, "YEAR_2026", press()).await,
                GrantOutcome::NotOffered,
                "{code}"
            );
        }
    }

    #[tokio::test]
    async fn other_answers_and_network_errors_retry_on_the_next_share() {
        let deps = fake(vec![granted(false, Some("UNKNOWN"))]);
        assert!(matches!(
            run_grant(&deps, "YEAR_2026", press()).await,
            GrantOutcome::RetryLater(_)
        ));
        let deps = fake(vec![Err("GQL request failed: timed out".into())]);
        assert!(matches!(
            run_grant(&deps, "YEAR_2026", press()).await,
            GrantOutcome::RetryLater(_)
        ));
        assert_eq!(deps.mints.load(Ordering::SeqCst), 0);
    }

    #[tokio::test]
    async fn a_refused_token_is_minted_again_once() {
        let deps = fake(vec![integrity_failed(), granted(true, None)]);
        assert_eq!(
            run_grant(&deps, "YEAR_2026", press()).await,
            GrantOutcome::Granted
        );
        assert_eq!(
            *deps.sent_with.lock().unwrap(),
            [Some("press".to_string()), Some("fresh".to_string())]
        );
        assert_eq!(deps.invalidations.load(Ordering::SeqCst), 1);
        assert_eq!(deps.mints.load(Ordering::SeqCst), 1);

        let deps = fake(vec![integrity_failed(), integrity_failed()]);
        assert!(matches!(
            run_grant(&deps, "YEAR_2026", press()).await,
            GrantOutcome::RetryLater(_)
        ));
        assert_eq!(
            deps.sent_with.lock().unwrap().len(),
            2,
            "one retry, never a third send"
        );
    }

    /// [T3-4] The grant's retry never mints while the phone app is in the
    /// background (after the share sheet took it there).
    #[tokio::test]
    async fn the_retry_never_mints_while_the_phone_is_idle() {
        let mut deps = fake(vec![integrity_failed()]);
        deps.idle = true;
        assert!(matches!(
            run_grant(&deps, "YEAR_2026", press()).await,
            GrantOutcome::RetryLater(_)
        ));
        assert_eq!(deps.mints.load(Ordering::SeqCst), 0);
        assert_eq!(deps.invalidations.load(Ordering::SeqCst), 0);
        assert_eq!(deps.sent_with.lock().unwrap().len(), 1);
    }

    #[test]
    fn only_2026_earns_the_emote() {
        assert_eq!(grant_year(2026), Some("YEAR_2026"));
        assert_eq!(grant_year(2025), None);
    }

    fn body_of<'a>(src: &'a str, head: &str) -> &'a str {
        let at = src.find(head).unwrap_or_else(|| panic!("{head} not found"));
        let end = src[at..].find("\n    }\n").expect("the fn ends");
        &src[at..at + end]
    }

    /// [R2-M4, T3-4] The press stamps the viewer's ask before the token is
    /// asked for, and both start at the press (not after the share).
    #[test]
    fn the_press_stamps_the_ask_then_starts_the_token() {
        let src = include_str!("twitch_recap_story.rs").replace("\r\n", "\n");
        let start = body_of(&src, "pub(crate) fn start(");
        let asked = start
            .find("twitch_integrity::user_asked();")
            .expect("user_asked at the press");
        let minted = start
            .find("spawn(crate::services::twitch_integrity::get())")
            .expect("the token starts at the press");
        assert!(asked < minted);
    }
}
