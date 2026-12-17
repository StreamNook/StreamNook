//! The Recap's "in other words" page: the year's hours as days, work weeks,
//! movies, seasons and flights, under one of the profile card's hours lines
//! (`member_profile::ROASTS`, `src/utils/hoursRoasts.json`, the same divisors
//! and the same pick), and the emotes the story pokes fun with.
//!
//! The emotes are 7TV's classic static ones, by id (Verified 2026-12-04 by
//! exact-name search on 7tv.io, each the classic look and served as PNG and
//! WebP): the story shows the WebP, the share pictures draw the PNG.

use serde::{Deserialize, Serialize};

use crate::services::member_profile::{self, ROASTS};
use crate::services::twitch_recap_story::{RecapEmote, RecapStat};

/// The page: the hours, a line about them, and what they come to.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct HoursMath {
    /// "862 hours is".
    pub lead: String,
    /// One of the profile card's lines for these hours.
    pub roast: String,
    /// What the hours come to, at most four, each two or more.
    pub lines: Vec<RecapStat>,
}

#[derive(Deserialize)]
struct Divisors {
    days: f64,
    weeks: f64,
    movies: f64,
    seasons: f64,
    flights: f64,
}

#[derive(Deserialize)]
struct Pool {
    divisors: Divisors,
}

fn divisors() -> Divisors {
    serde_json::from_str::<Pool>(include_str!("../../../src/utils/hoursRoasts.json"))
        .map(|p| p.divisors)
        .unwrap_or(Divisors {
            days: 24.0,
            weeks: 40.0,
            movies: 2.0,
            seasons: 9.0,
            flights: 5.0,
        })
}

/// The page for a year's hours; None for a year with none.
pub(crate) fn build(hours: i64, rand: &mut dyn FnMut() -> f64) -> Option<HoursMath> {
    if hours <= 0 {
        return None;
    }
    let h = hours as f64;
    let d = divisors();
    let lines: Vec<RecapStat> = [
        ("days", d.days),
        ("movies", d.movies),
        ("seasons", d.seasons),
        ("flights", d.flights),
        ("weeks", d.weeks),
    ]
    .into_iter()
    .filter_map(|(key, per)| {
        let n = (h / per).round();
        (n >= 2.0).then(|| RecapStat {
            key: key.into(),
            value_text: member_profile::tile_number(n as u64),
            label: crate::services::i18n::t(match key {
                "days" => "rs-recap-hours-math-days",
                "movies" => "rs-recap-hours-math-movies",
                "seasons" => "rs-recap-hours-math-seasons",
                "flights" => "rs-recap-hours-math-flights",
                _ => "rs-recap-hours-math-weeks",
            }),
        })
    })
    .take(4)
    .collect();
    let shown = member_profile::grouped(hours as u64);
    Some(HoursMath {
        lead: crate::services::i18n::t_args(
            "rs-recap-hours-math-lead",
            &[
                ("count", sn_i18n::FluentValue::from(hours)),
                ("shown", sn_i18n::FluentValue::from(shown.as_str())),
            ],
        ),
        roast: ROASTS.pick(h, rand, None).text,
        lines,
    })
}

/// A fresh pick each time the story is asked for.
pub(crate) fn build_now(hours: i64) -> Option<HoursMath> {
    build(hours, &mut || rand::random::<f64>())
}

/// The story's emotes, by 7TV id: (name, id).
/// The last seven are the haul card's, one per collector rank (7TV global
/// emotes, each with a still PNG for the share pictures).
const DECOR: [(&str, &str); 12] = [
    ("PepeLaugh", "01F010F9GR0007E4VV006YKSKN"),
    ("PepePoint", "01F6QR0RD8000EB9BSAR8T41SS"),
    ("KEKW", "01F61B1440000991F7SWQNMVX7"),
    ("OMEGALUL", "01F00Z3A9G0007E4VV006YKSK9"),
    ("ICANT", "01FA0PBXM8000AD7Y8T9ZMTFZ5"),
    ("FeelsOkayMan", "01GGDZV0XG0001ENW3ENFENBF2"),
    ("Stare", "01GG6EVR5R000B459ANBH4M6FV"),
    ("peepoHappy", "01GCW60HF80003A7ECGBKF859Y"),
    ("FeelsDankMan", "01GCVYQFF00002V2TK95VWTGZJ"),
    ("EZ", "01GCVYNF0G000D8RDSXFWM2E0J"),
    ("FeelsStrongMan", "01FM1BBX9R0004X8QJ9S80KVB7"),
    ("BasedGod", "01GF45RANR000BJ4F8N4T65B56"),
];

/// The emotes the story pokes fun with (its WebP).
pub(crate) fn decor() -> Vec<RecapEmote> {
    DECOR
        .iter()
        .map(|(name, id)| RecapEmote {
            id: (*id).into(),
            text: (*name).into(),
            image_url: format!("https://cdn.7tv.app/emote/{id}/4x.webp"),
            count_text: String::new(),
        })
        .collect()
}

/// One of them as a PNG the share pictures can decode.
pub(crate) fn decor_png(name: &str) -> Option<String> {
    DECOR
        .iter()
        .find(|(n, _)| *n == name)
        .map(|(_, id)| format!("https://cdn.7tv.app/emote/{id}/4x.png"))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_hours_come_to_days_movies_seasons_and_flights() {
        let math = build(862, &mut || 0.0).expect("a page");
        assert_eq!(math.lead, "862 hours is");
        let lines: Vec<(&str, &str)> = math
            .lines
            .iter()
            .map(|l| (l.key.as_str(), l.value_text.as_str()))
            .collect();
        assert_eq!(
            lines,
            [("days", "36"), ("movies", "431"), ("seasons", "96"), ("flights", "172")]
        );
        assert!(!math.roast.is_empty());
        assert!(!math.roast.contains('{'), "the line's number is filled in: {}", math.roast);
    }

    #[test]
    fn few_hours_leave_out_what_rounds_below_two_and_none_is_no_page() {
        let math = build(5, &mut || 0.5).expect("a page");
        let keys: Vec<&str> = math.lines.iter().map(|l| l.key.as_str()).collect();
        assert_eq!(keys, ["movies"]);
        assert_eq!(build(1, &mut || 0.5).unwrap().lead, "1 hour is");
        assert_eq!(build(0, &mut || 0.5), None);
    }

    #[test]
    fn every_emote_has_a_png_for_the_pictures() {
        assert_eq!(decor().len(), DECOR.len());
        for (name, id) in DECOR {
            assert_eq!(decor_png(name), Some(format!("https://cdn.7tv.app/emote/{id}/4x.png")));
        }
        assert_eq!(decor_png("Kappa"), None);
    }
}
