//! The Recap's collection page: the badges and paints that are new in the
//! story's year and are yours now.
//!
//! Neither Twitch nor 7TV says when a viewer got a badge or a paint, but both
//! say when one came out: Twitch's badges carry the date the badge index first
//! saw them (`badge_wall`'s `added_ms`), and every 7TV id is a ULID whose first
//! ten characters are its creation time. So "new in 2025" is what came out in
//! 2025 and is in the collection now: never earned before its release, though
//! one released late in the year may have been earned early the next. The page
//! words it as "new in <year>", never "earned in".
//!
//! StreamNook's accolades carry their own `earned_at`, so theirs is a true
//! count of the year.
//!
//! Everything is read for the signed-in account (the one the story is for),
//! each source on its own deadline; a source that does not answer is left out.

use std::collections::HashMap;
use std::sync::Mutex;
use std::time::{Duration, Instant};

use chrono::{Datelike, TimeZone, Utc};
use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::services::badge_wall::BadgeTile;
use crate::services::member_profile;
use crate::services::twitch_recap_story::RecapStat;

/// How long one account's page for one year is reused.
const KEEP: Duration = Duration::from_secs(10 * 60);
/// The longest each source may take.
const DEADLINE: Duration = Duration::from_secs(4);
/// Pictures each part shows.
const TWITCH_SHOWN: usize = 12;
const PAINTS_SHOWN: usize = 6;
const SEVENTV_BADGES_SHOWN: usize = 8;

/// A badge to show: its name and its art.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct RecapBadge {
    pub id: String,
    pub name: String,
    pub image_url: String,
}

/// Twitch badges new in the year that are yours.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct TwitchBadgesPart {
    /// "12".
    pub count_text: String,
    /// The count itself, sent for the standing.
    #[serde(skip)]
    pub count: usize,
    /// "new Twitch badges" (one: "badge"), after the count; the page's title
    /// names the year.
    pub label: String,
    /// "48 of 612 collected": the collection against every badge.
    pub total_text: String,
    /// Newest first.
    pub badges: Vec<RecapBadge>,
    /// The rarest of them, and how few people have it.
    pub rarest: Option<RarestBadge>,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct RarestBadge {
    pub badge: RecapBadge,
    /// "Only 1,234 people have it".
    pub line: String,
}

/// 7TV paints and badges new in the year that are yours.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct SevenTvPart {
    /// "5".
    pub count_text: String,
    /// "new on 7TV", after the count.
    pub label: String,
    /// "3 paints, 2 badges".
    pub split_text: String,
    /// "14 paints and 6 badges in all".
    pub total_text: String,
    /// 7TV's own paint definitions (as chat draws them), newest first: the
    /// page writes each paint's name in its paint.
    pub paints: Vec<Value>,
    pub badges: Vec<RecapBadge>,
}

/// The collection page.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct RecapCollection {
    /// "17": Twitch badges and 7TV cosmetics new in the year, together.
    pub haul_text: String,
    /// "new in your collection" (one: "new piece in your collection").
    pub haul_label: String,
    /// The collector rank for the haul: "Hoarder".
    pub rank: String,
    /// "You need a bigger shelf."
    pub rank_line: String,
    /// The 7TV emote beside the card's title, by its story decor name ("EZ").
    #[serde(default)]
    pub rank_emote: String,
    pub twitch: Option<TwitchBadgesPart>,
    pub seventv: Option<SevenTvPart>,
    /// "4" "StreamNook accolades earned in 2025".
    pub accolades: Option<RecapStat>,
    /// Your place among the members who opened this year's Recap.
    pub standing: Option<HaulStanding>,
    /// "14" "months supporting StreamNook".
    pub supporter: Option<RecapStat>,
}

/// Your place for the year's haul, worded.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct HaulStanding {
    /// "#4" or "Top 3%".
    pub place_text: String,
    /// "Top ten collector on StreamNook".
    pub line: String,
    /// "Among StreamNook members who opened their 2025 Recap".
    pub note: String,
}

/// The server's answer to `/api/v1/recap/haul`.
#[derive(Deserialize, Debug, Default, PartialEq)]
pub(crate) struct HaulAnswer {
    #[serde(default)]
    pub place: Option<u32>,
    #[serde(default)]
    pub top_percent: Option<u32>,
    #[serde(default)]
    pub supporter_months: Option<u32>,
}

/// The standing in words. The server answers a place (top hundred) or a top
/// percent, never both and never how many members there are.
pub(crate) fn standing_words(answer: &HaulAnswer, year: i32) -> Option<HaulStanding> {
    let year_text = year.to_string();
    let note = crate::services::i18n::t_args(
        "rs-recap-collection-standing-note",
        &[("year", sn_i18n::FluentValue::from(year_text.as_str()))],
    );
    let (place_text, line) = match (answer.place, answer.top_percent) {
        (Some(1), _) => ("#1".to_string(), crate::services::i18n::t("rs-recap-collection-standing-first")),
        (Some(p @ 2..=3), _) => (format!("#{p}"), crate::services::i18n::t("rs-recap-collection-standing-podium")),
        (Some(p @ 4..=10), _) => (format!("#{p}"), crate::services::i18n::t("rs-recap-collection-standing-top-ten")),
        (Some(p), _) if p > 0 => (format!("#{p}"), crate::services::i18n::t("rs-recap-collection-standing-top-hundred")),
        (None, Some(pct)) if (1..=50).contains(&pct) => (
            crate::services::i18n::t_args(
                "rs-recap-collection-standing-top-pct",
                &[("pct", sn_i18n::FluentValue::from(i64::from(pct)))],
            ),
            crate::services::i18n::t(if pct <= 10 {
                "rs-recap-collection-standing-elite"
            } else {
                "rs-recap-collection-standing-most"
            }),
        ),
        _ => return None,
    };
    Some(HaulStanding { place_text, line, note })
}

fn supporter_stat(months: Option<u32>) -> Option<RecapStat> {
    months.filter(|m| *m > 0).map(|m| RecapStat {
        key: "supporter".into(),
        value_text: member_profile::grouped(m.into()),
        label: crate::services::i18n::t_args(
            "rs-recap-collection-supporter-months",
            &[("count", sn_i18n::FluentValue::from(i64::from(m)))],
        ),
    })
}

/// Post the Twitch count and read the standing; None when the server did not
/// answer (the page then shows no place).
async fn read_standing(user_id: &str, year: i32, twitch_badges: usize) -> Option<HaulAnswer> {
    let body = serde_json::json!({ "year": year, "twitch_badges": twitch_badges.min(500) });
    let resp = crate::commands::streamnook_api::post_json("/api/v1/recap/haul", &body, Some(user_id)).await;
    match resp {
        Ok(r) if r.ok => serde_json::from_str(&r.body).ok(),
        Ok(r) => {
            log::debug!("[RecapCollection] standing refused: {} {}", r.status, r.body.chars().take(200).collect::<String>());
            None
        }
        Err(e) => {
            log::debug!("[RecapCollection] standing unavailable: {e}");
            None
        }
    }
}

/// When a ULID was made, in ms. None for anything that is not one.
pub(crate) fn ulid_ms(id: &str) -> Option<i64> {
    const ALPHABET: &str = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
    if id.len() != 26 {
        return None;
    }
    let mut ms: i64 = 0;
    for c in id.get(..10)?.chars() {
        ms = ms * 32 + ALPHABET.find(c.to_ascii_uppercase())? as i64;
    }
    Some(ms)
}

fn year_of(ms: i64) -> Option<i32> {
    Utc.timestamp_millis_opt(ms).single().map(|t| t.year())
}

/// The Twitch part from the badge wall's tiles: owned tiles dated in the year.
pub(crate) fn twitch_part(tiles: &[BadgeTile], year: i32) -> Option<TwitchBadgesPart> {
    let owned: Vec<&BadgeTile> = tiles.iter().filter(|t| t.owned).collect();
    let mut new: Vec<&BadgeTile> = owned
        .iter()
        .copied()
        .filter(|t| t.added_ms > 0 && year_of(t.added_ms) == Some(year))
        .collect();
    if new.is_empty() {
        return None;
    }
    new.sort_by(|a, b| b.added_ms.cmp(&a.added_ms));
    let badge = |t: &BadgeTile| RecapBadge { id: t.key.clone(), name: t.title.clone(), image_url: t.image.clone() };
    let rarest = new
        .iter()
        .filter(|t| t.usage > 0)
        .min_by_key(|t| t.usage)
        .map(|t| RarestBadge {
            badge: badge(t),
            line: match t.usage {
                1 => crate::services::i18n::t("rs-recap-collection-rarest-one"),
                n => {
                    let shown = member_profile::grouped(n);
                    crate::services::i18n::t_args(
                        "rs-recap-collection-rarest-many",
                        &[
                            ("count", sn_i18n::FluentValue::from(i64::try_from(n).unwrap_or(i64::MAX))),
                            ("shown", sn_i18n::FluentValue::from(shown.as_str())),
                        ],
                    )
                }
            },
        });
    let owned_text = member_profile::grouped(owned.len() as u64);
    let tiles_text = member_profile::grouped(tiles.len() as u64);
    Some(TwitchBadgesPart {
        count_text: member_profile::grouped(new.len() as u64),
        count: new.len(),
        label: crate::services::i18n::t_args(
            "rs-recap-collection-new-twitch",
            &[("count", sn_i18n::FluentValue::from(new.len() as i64))],
        ),
        total_text: crate::services::i18n::t_args(
            "rs-recap-collection-collected",
            &[
                ("owned", sn_i18n::FluentValue::from(owned_text.as_str())),
                ("total", sn_i18n::FluentValue::from(tiles_text.as_str())),
            ],
        ),
        badges: new.iter().take(TWITCH_SHOWN).map(|t| badge(t)).collect(),
        rarest,
    })
}

/// A 7TV badge's art: its largest webp, else its largest picture.
fn seventv_badge_art(def: &Value) -> Option<String> {
    let images = def.get("images")?.as_array()?;
    let scale = |i: &Value| i.get("scale").and_then(Value::as_u64).unwrap_or(0);
    let webp = |i: &&Value| i.get("mime").and_then(Value::as_str) == Some("image/webp");
    images
        .iter()
        .filter(webp)
        .max_by_key(|i| scale(i))
        .or_else(|| images.iter().max_by_key(|i| scale(i)))
        .and_then(|i| i.get("url").and_then(Value::as_str))
        .filter(|u| u.starts_with("https://"))
        .map(String::from)
}

/// The 7TV part from the account's inventory: paints and badges whose ids were
/// made in the year.
pub(crate) fn seventv_part(paints: &[Value], badges: &[Value], year: i32) -> Option<SevenTvPart> {
    let made_in = |def: &Value| {
        def.get("id")
            .and_then(Value::as_str)
            .and_then(ulid_ms)
            .filter(|ms| year_of(*ms) == Some(year))
    };
    let newest = |list: &[Value]| {
        let mut new: Vec<(i64, Value)> = list.iter().filter_map(|d| made_in(d).map(|ms| (ms, d.clone()))).collect();
        new.sort_by(|a, b| b.0.cmp(&a.0));
        new.into_iter().map(|(_, d)| d).collect::<Vec<_>>()
    };
    let new_paints = newest(paints);
    let new_badges = newest(badges);
    let count = new_paints.len() + new_badges.len();
    if count == 0 {
        return None;
    }
    let shown_badges: Vec<RecapBadge> = new_badges
        .iter()
        .filter_map(|d| {
            Some(RecapBadge {
                id: d.get("id")?.as_str()?.to_string(),
                name: d.get("name").and_then(Value::as_str).unwrap_or_default().to_string(),
                image_url: seventv_badge_art(d)?,
            })
        })
        .take(SEVENTV_BADGES_SHOWN)
        .collect();
    let paints_count = |n: usize| {
        let shown = member_profile::grouped(n as u64);
        crate::services::i18n::t_args(
            "rs-recap-collection-paints",
            &[
                ("count", sn_i18n::FluentValue::from(n as i64)),
                ("shown", sn_i18n::FluentValue::from(shown.as_str())),
            ],
        )
    };
    let badges_count = |n: usize| {
        let shown = member_profile::grouped(n as u64);
        crate::services::i18n::t_args(
            "rs-recap-collection-badges",
            &[
                ("count", sn_i18n::FluentValue::from(n as i64)),
                ("shown", sn_i18n::FluentValue::from(shown.as_str())),
            ],
        )
    };
    let new_paints_text = paints_count(new_paints.len());
    let new_badges_text = badges_count(new_badges.len());
    let all_paints_text = paints_count(paints.len());
    let all_badges_text = badges_count(badges.len());
    Some(SevenTvPart {
        count_text: member_profile::grouped(count as u64),
        label: crate::services::i18n::t("rs-recap-collection-new-seventv"),
        split_text: crate::services::i18n::t_args(
            "rs-recap-collection-seventv-split",
            &[
                ("paints", sn_i18n::FluentValue::from(new_paints_text.as_str())),
                ("badges", sn_i18n::FluentValue::from(new_badges_text.as_str())),
            ],
        ),
        total_text: crate::services::i18n::t_args(
            "rs-recap-collection-seventv-total",
            &[
                ("paints", sn_i18n::FluentValue::from(all_paints_text.as_str())),
                ("badges", sn_i18n::FluentValue::from(all_badges_text.as_str())),
            ],
        ),
        paints: new_paints.into_iter().take(PAINTS_SHOWN).collect(),
        badges: shown_badges,
    })
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum CollectorRank {
    Minimalist,
    Monk,
    CleanSlate,
    WindowShopper,
    CasualBrowser,
    Dabbler,
    Collector,
    Curator,
    BadgeHunter,
    Hoarder,
    Magpie,
    Stockpiler,
    Completionist,
    Archivist,
    TrophyCase,
    VaultKeeper,
    MuseumCurator,
    Dragon,
    LivingLegend,
    FinalBoss,
    HallOfFamer,
}

impl CollectorRank {
    #[cfg(test)]
    const ALL: &'static [CollectorRank] = &[
        Self::Minimalist,
        Self::Monk,
        Self::CleanSlate,
        Self::WindowShopper,
        Self::CasualBrowser,
        Self::Dabbler,
        Self::Collector,
        Self::Curator,
        Self::BadgeHunter,
        Self::Hoarder,
        Self::Magpie,
        Self::Stockpiler,
        Self::Completionist,
        Self::Archivist,
        Self::TrophyCase,
        Self::VaultKeeper,
        Self::MuseumCurator,
        Self::Dragon,
        Self::LivingLegend,
        Self::FinalBoss,
        Self::HallOfFamer,
    ];

    fn name_key(self) -> &'static str {
        match self {
            Self::Minimalist => "rs-recap-collection-rank-minimalist-name",
            Self::Monk => "rs-recap-collection-rank-monk-name",
            Self::CleanSlate => "rs-recap-collection-rank-clean-slate-name",
            Self::WindowShopper => "rs-recap-collection-rank-window-shopper-name",
            Self::CasualBrowser => "rs-recap-collection-rank-casual-browser-name",
            Self::Dabbler => "rs-recap-collection-rank-dabbler-name",
            Self::Collector => "rs-recap-collection-rank-collector-name",
            Self::Curator => "rs-recap-collection-rank-curator-name",
            Self::BadgeHunter => "rs-recap-collection-rank-badge-hunter-name",
            Self::Hoarder => "rs-recap-collection-rank-hoarder-name",
            Self::Magpie => "rs-recap-collection-rank-magpie-name",
            Self::Stockpiler => "rs-recap-collection-rank-stockpiler-name",
            Self::Completionist => "rs-recap-collection-rank-completionist-name",
            Self::Archivist => "rs-recap-collection-rank-archivist-name",
            Self::TrophyCase => "rs-recap-collection-rank-trophy-case-name",
            Self::VaultKeeper => "rs-recap-collection-rank-vault-keeper-name",
            Self::MuseumCurator => "rs-recap-collection-rank-museum-curator-name",
            Self::Dragon => "rs-recap-collection-rank-dragon-name",
            Self::LivingLegend => "rs-recap-collection-rank-living-legend-name",
            Self::FinalBoss => "rs-recap-collection-rank-final-boss-name",
            Self::HallOfFamer => "rs-recap-collection-rank-hall-of-famer-name",
        }
    }

    fn line_key(self) -> &'static str {
        match self {
            Self::Minimalist => "rs-recap-collection-rank-minimalist-line",
            Self::Monk => "rs-recap-collection-rank-monk-line",
            Self::CleanSlate => "rs-recap-collection-rank-clean-slate-line",
            Self::WindowShopper => "rs-recap-collection-rank-window-shopper-line",
            Self::CasualBrowser => "rs-recap-collection-rank-casual-browser-line",
            Self::Dabbler => "rs-recap-collection-rank-dabbler-line",
            Self::Collector => "rs-recap-collection-rank-collector-line",
            Self::Curator => "rs-recap-collection-rank-curator-line",
            Self::BadgeHunter => "rs-recap-collection-rank-badge-hunter-line",
            Self::Hoarder => "rs-recap-collection-rank-hoarder-line",
            Self::Magpie => "rs-recap-collection-rank-magpie-line",
            Self::Stockpiler => "rs-recap-collection-rank-stockpiler-line",
            Self::Completionist => "rs-recap-collection-rank-completionist-line",
            Self::Archivist => "rs-recap-collection-rank-archivist-line",
            Self::TrophyCase => "rs-recap-collection-rank-trophy-case-line",
            Self::VaultKeeper => "rs-recap-collection-rank-vault-keeper-line",
            Self::MuseumCurator => "rs-recap-collection-rank-museum-curator-line",
            Self::Dragon => "rs-recap-collection-rank-dragon-line",
            Self::LivingLegend => "rs-recap-collection-rank-living-legend-line",
            Self::FinalBoss => "rs-recap-collection-rank-final-boss-line",
            Self::HallOfFamer => "rs-recap-collection-rank-hall-of-famer-line",
        }
    }
}

/// One collector rank: its name, its line, and the 7TV emote (by its
/// `recap_hours_math::DECOR` name) the haul card wears beside the title.
type Rank = (String, String, &'static str);

/// The ranks by haul size. Each tier has a few names, so two members with the
/// same haul (or one member's different years) are not all "Completionist".
const RANKS: [(usize, [CollectorRank; 3], &str); 7] = [
    (0, [CollectorRank::Minimalist, CollectorRank::Monk, CollectorRank::CleanSlate], "FeelsOkayMan"),
    (1, [CollectorRank::WindowShopper, CollectorRank::CasualBrowser, CollectorRank::Dabbler], "Stare"),
    (3, [CollectorRank::Collector, CollectorRank::Curator, CollectorRank::BadgeHunter], "peepoHappy"),
    (6, [CollectorRank::Hoarder, CollectorRank::Magpie, CollectorRank::Stockpiler], "FeelsDankMan"),
    (12, [CollectorRank::Completionist, CollectorRank::Archivist, CollectorRank::TrophyCase], "EZ"),
    (25, [CollectorRank::VaultKeeper, CollectorRank::MuseumCurator, CollectorRank::Dragon], "FeelsStrongMan"),
    (50, [CollectorRank::LivingLegend, CollectorRank::FinalBoss, CollectorRank::HallOfFamer], "BasedGod"),
];

/// The collector rank for a year's haul. `seed` picks the name within the
/// tier: the same member and year always get the same one.
fn rank(haul: usize, seed: u64) -> Rank {
    let (_, names, emote) = RANKS.iter().rev().find(|(from, _, _)| haul >= *from).unwrap_or(&RANKS[0]);
    let choice = names[(seed % names.len() as u64) as usize];
    (crate::services::i18n::t(choice.name_key()), crate::services::i18n::t(choice.line_key()), emote)
}

/// A stable seed for a member's year (FNV-1a), so a rank never changes between
/// opens, devices or app versions.
fn rank_seed(user_id: &str, year: i32) -> u64 {
    format!("{user_id}:{year}")
        .bytes()
        .fold(0xcbf2_9ce4_8422_2325_u64, |h, b| (h ^ u64::from(b)).wrapping_mul(0x0100_0000_01b3))
}

/// The page from its parts: None when no part has anything.
pub(crate) fn page(
    twitch: Option<TwitchBadgesPart>,
    seventv: Option<SevenTvPart>,
    accolades: Option<RecapStat>,
    seed: u64,
) -> Option<RecapCollection> {
    let count = |text: Option<&String>| text.map_or(0, |t| t.replace(',', "").parse::<usize>().unwrap_or(0));
    let haul = count(twitch.as_ref().map(|t| &t.count_text)) + count(seventv.as_ref().map(|s| &s.count_text));
    if haul == 0 && accolades.is_none() {
        return None;
    }
    let (name, line, emote) = rank(haul, seed);
    Some(RecapCollection {
        haul_text: member_profile::grouped(haul as u64),
        haul_label: crate::services::i18n::t_args(
            "rs-recap-collection-haul-label",
            &[("count", sn_i18n::FluentValue::from(haul as i64))],
        ),
        rank: name,
        rank_line: line,
        rank_emote: emote.into(),
        twitch,
        seventv,
        accolades,
        standing: None,
        supporter: None,
    })
}

fn accolades_stat(count: usize, year: i32) -> Option<RecapStat> {
    (count > 0).then(|| {
        let year_text = year.to_string();
        RecapStat {
            key: "accolades".into(),
            value_text: member_profile::grouped(count as u64),
            label: crate::services::i18n::t_args(
                "rs-recap-collection-accolades-earned",
                &[
                    ("count", sn_i18n::FluentValue::from(count as i64)),
                    ("year", sn_i18n::FluentValue::from(year_text.as_str())),
                ],
            ),
        }
    })
}

async fn read_accolades(member_id: &str, year: i32) -> Result<usize, String> {
    let id: String = member_id.chars().filter(char::is_ascii_digit).collect();
    if id.is_empty() {
        return Ok(0);
    }
    let rows = crate::services::streamnook_backend::select(
        "user_accolades",
        &format!(
            "select=accolade_id&twitch_user_id=eq.{id}&earned_at=gte.{year}-01-01T00:00:00Z&earned_at=lt.{}-01-01T00:00:00Z",
            year + 1
        ),
    )
    .await?;
    Ok(rows.len())
}

struct Kept {
    at: Instant,
    page: Option<RecapCollection>,
}

static KEPT: Mutex<Option<HashMap<(String, i32), Kept>>> = Mutex::new(None);

/// The collection page for the signed-in account and a year, or None when
/// nothing new in that year answered.
pub(crate) async fn for_account(app: &crate::rt::AppHandle, user_id: &str, year: i32) -> Option<RecapCollection> {
    let key = (user_id.to_string(), year);
    {
        let kept = KEPT.lock().unwrap_or_else(|e| e.into_inner());
        if let Some(k) = kept.as_ref().and_then(|m| m.get(&key)) {
            if k.at.elapsed() < KEEP {
                return k.page.clone();
            }
        }
    }
    let (wall, inventory, accolades) = tokio::join!(
        tokio::time::timeout(
            DEADLINE,
            crate::services::badge_wall::get(app, crate::services::badge_wall::Sort::Newest, false)
        ),
        tokio::time::timeout(DEADLINE, crate::services::seventv_cosmetics_resolver::owned(user_id)),
        tokio::time::timeout(DEADLINE, read_accolades(user_id, year)),
    );
    let twitch = wall.ok().filter(|w| !w.loading).and_then(|w| twitch_part(&w.tiles, year));
    let seventv = inventory
        .ok()
        .flatten()
        .and_then(|inv| seventv_part(&inv.cosmetics.paints, &inv.cosmetics.badges, year));
    let accolades = match accolades {
        Ok(Ok(n)) => accolades_stat(n, year),
        Ok(Err(e)) => {
            log::debug!("[RecapCollection] accolades unavailable: {e}");
            None
        }
        Err(_) => None,
    };
    let twitch_new = twitch.as_ref().map_or(0, |t| t.count);
    let standing = tokio::time::timeout(DEADLINE, read_standing(user_id, year, twitch_new)).await.ok().flatten();
    let mut page = page(twitch, seventv, accolades, rank_seed(user_id, year));
    if let (Some(p), Some(answer)) = (page.as_mut(), standing.as_ref()) {
        p.standing = standing_words(answer, year);
        p.supporter = supporter_stat(answer.supporter_months);
    }
    KEPT.lock()
        .unwrap_or_else(|e| e.into_inner())
        .get_or_insert_with(HashMap::new)
        .insert(key, Kept { at: Instant::now(), page: page.clone() });
    page
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn a_7tv_id_tells_when_it_was_made() {
        // GIGACHAD's id: made in May 2021.
        let ms = ulid_ms("01F6MZGCNG000255K4X1K7NTHR").expect("a ULID");
        assert_eq!(year_of(ms), Some(2021));
        assert_eq!(ulid_ms("not-an-id"), None);
        assert_eq!(ulid_ms("60b1c6f6d4b8d2e2b8f3a1c4"), None);
    }

    /// A ULID made at `ms`, its random part zeros.
    fn ulid_at(ms: i64) -> String {
        const ALPHABET: &[u8] = b"0123456789ABCDEFGHJKMNPQRSTVWXYZ";
        let mut out = vec![b'0'; 26];
        let mut v = ms;
        for i in (0..10).rev() {
            out[i] = ALPHABET[(v % 32) as usize];
            v /= 32;
        }
        String::from_utf8(out).unwrap()
    }

    fn ms(y: i32, m: u32) -> i64 {
        Utc.with_ymd_and_hms(y, m, 15, 12, 0, 0).unwrap().timestamp_millis()
    }

    #[test]
    fn the_7tv_part_counts_what_was_made_in_the_year_newest_first() {
        let paints = vec![
            json!({ "id": ulid_at(ms(2025, 3)), "name": "Spring" }),
            json!({ "id": ulid_at(ms(2025, 11)), "name": "Frost" }),
            json!({ "id": ulid_at(ms(2024, 6)), "name": "Old" }),
        ];
        let badges = vec![json!({
            "id": ulid_at(ms(2025, 7)), "name": "Subscriber 2025",
            "images": [
                { "url": "https://cdn.7tv.app/badge/x/1x.webp", "mime": "image/webp", "scale": 1 },
                { "url": "https://cdn.7tv.app/badge/x/3x.webp", "mime": "image/webp", "scale": 3 },
                { "url": "https://cdn.7tv.app/badge/x/3x.png", "mime": "image/png", "scale": 3 },
            ],
        })];
        let part = seventv_part(&paints, &badges, 2025).expect("a part");
        assert_eq!(part.count_text, "3");
        assert_eq!(part.split_text, "2 paints, 1 badge");
        assert_eq!(part.total_text, "3 paints and 1 badge in all");
        let names: Vec<&str> = part.paints.iter().filter_map(|p| p["name"].as_str()).collect();
        assert_eq!(names, ["Frost", "Spring"]);
        assert_eq!(part.badges[0].image_url, "https://cdn.7tv.app/badge/x/3x.webp");
        assert_eq!(seventv_part(&paints, &badges, 2023), None);
    }

    fn tile(key: &str, owned: bool, added_ms: i64, usage: u64) -> BadgeTile {
        BadgeTile {
            key: key.into(),
            keys: vec![key.into()],
            title: key.to_uppercase(),
            image: format!("https://static-cdn.jtvnw.net/badges/v1/{key}/3"),
            owned,
            status: None,
            word: String::new(),
            sheet_word: String::new(),
            prose: vec![],
            window: vec![],
            caveat: None,
            usage_label: (usage > 0).then(|| format!("{usage} users have this badge")),
            info_url: None,
            added_ms,
            added_label: None,
            usage,
            art: None,
        }
    }

    #[test]
    fn the_twitch_part_is_owned_badges_dated_in_the_year_with_the_rarest() {
        let tiles = vec![
            tile("a", true, ms(2025, 2), 90_000),
            tile("b", true, ms(2025, 9), 1_234),
            tile("c", false, ms(2025, 10), 10),
            tile("d", true, ms(2023, 1), 5),
            tile("e", true, 0, 0),
        ];
        let part = twitch_part(&tiles, 2025).expect("a part");
        assert_eq!(part.count_text, "2");
        assert_eq!(part.label, "new Twitch badges");
        assert_eq!(part.total_text, "4 of 5 collected");
        let keys: Vec<&str> = part.badges.iter().map(|b| b.id.as_str()).collect();
        assert_eq!(keys, ["b", "a"]);
        let rarest = part.rarest.expect("a rarest");
        assert_eq!((rarest.badge.id.as_str(), rarest.line.as_str()), ("b", "Only 1,234 people have it"));
        assert_eq!(twitch_part(&tiles, 2022), None);
    }

    #[test]
    fn the_haul_adds_both_parts_and_earns_a_rank() {
        let tiles = vec![tile("a", true, ms(2025, 2), 0), tile("b", true, ms(2025, 9), 0)];
        let paints: Vec<Value> = (1..=5).map(|m| json!({ "id": ulid_at(ms(2025, m)), "name": "P" })).collect();
        let page = page(twitch_part(&tiles, 2025), seventv_part(&paints, &[], 2025), None, 0).expect("a page");
        assert_eq!((page.haul_text.as_str(), page.rank.as_str(), page.rank_emote.as_str()), ("7", "Hoarder", "FeelsDankMan"));
        // Accolades alone still make a page; nothing at all makes none.
        let only = page_of_accolades();
        assert_eq!((only.haul_text.as_str(), only.rank.as_str()), ("0", "Minimalist"));
        assert_eq!(super::page(None, None, None, 0), None);
        assert_eq!(rank(1, 0).0, "Window shopper");
        assert_eq!(rank(12, 0).0, "Completionist");
        assert_eq!(rank(16, 1).0, "Archivist");
        assert_eq!(rank(60, 2).0, "Hall of famer");
    }

    #[test]
    fn a_rank_is_steady_for_a_member_and_year_and_varies_across_them() {
        assert_eq!(rank_seed("123", 2024), rank_seed("123", 2024));
        let names: std::collections::HashSet<String> =
            (2019..2027).map(|y| rank(16, rank_seed("123", y)).0).collect();
        assert!(names.len() > 1, "one member's years get different names: {names:?}");
        let decor = crate::services::recap_hours_math::decor();
        for (_, _, emote) in RANKS {
            assert!(decor.iter().any(|e| e.text == emote), "{emote} is in the story's decor");
        }
    }

    #[test]
    fn collector_rank_keys_resolve_in_every_locale() {
        for locale in sn_i18n::LocaleId::ALL {
            let tr = sn_i18n::Translator::new(*locale);
            for r in CollectorRank::ALL {
                assert!(tr.try_t(r.name_key()).is_some(), "{} missing in {}", r.name_key(), locale.code());
                assert!(tr.try_t(r.line_key()).is_some(), "{} missing in {}", r.line_key(), locale.code());
            }
        }
    }

    fn page_of_accolades() -> RecapCollection {
        super::page(None, None, accolades_stat(2, 2025), 0).expect("a page")
    }

    #[test]
    fn the_standing_says_a_place_or_a_top_percent() {
        let words = |place: Option<u32>, top_percent: Option<u32>| {
            standing_words(&HaulAnswer { place, top_percent, supporter_months: None }, 2025).map(|s| (s.place_text, s.line))
        };
        assert_eq!(words(Some(1), None), Some(("#1".into(), "Nobody on StreamNook hauled more".into())));
        assert_eq!(words(Some(3), None).map(|w| w.0), Some("#3".into()));
        assert_eq!(words(Some(42), None).map(|w| w.1), Some("Top hundred collector on StreamNook".into()));
        assert_eq!(words(None, Some(3)), Some(("Top 3%".into(), "Elite collector on StreamNook".into())));
        assert_eq!(words(None, Some(80)), None);
        assert_eq!(words(None, None), None);
        let answer: HaulAnswer = serde_json::from_str(r#"{"ok":true,"place":7,"top_percent":null,"supporter_months":14}"#).unwrap();
        assert_eq!(answer.place, Some(7));
        assert_eq!(supporter_stat(answer.supporter_months).map(|s| s.value_text), Some("14".into()));
        assert_eq!(supporter_stat(Some(1)).map(|s| s.label), Some("month supporting StreamNook".into()));
        assert_eq!(supporter_stat(Some(0)), None);
    }

    #[test]
    fn accolades_say_their_year() {
        assert_eq!(accolades_stat(0, 2025), None);
        assert_eq!(accolades_stat(1, 2025).map(|s| s.label), Some("StreamNook accolade earned in 2025".into()));
    }
}
