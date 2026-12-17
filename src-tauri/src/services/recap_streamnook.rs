//! StreamNook's own part of the Recap: what StreamNook counted for the viewer,
//! told after Twitch's cards and drawn on its own share picture (and on the one
//! with both).
//!
//! StreamNook keeps lifetime counters, not years (`user_stats`,
//! `user_channel_watch`, `user_emote_usage`; Verified 2026-12-04), so this part
//! says "all time" and rides only on the newest year's story: a past year's
//! story would otherwise show numbers that are not that year's.
//!
//! Hours here are the hours StreamNook counted itself, never the Twitch Recap
//! hours the profile card adds in: those are Twitch's part of the story.
//!
//! The facts are the member's own sheet reads (`member_profile::member_reads`),
//! kept per account for ten minutes; a read that does not answer in time
//! leaves the part out, and a viewer who is not a member has none.

use std::collections::HashMap;
use std::sync::Mutex;
use std::time::{Duration, Instant};

use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::services::i18n::{self, t, t_args};
use crate::services::member_profile::{self, MemberFacts, MemberRead};
use crate::services::twitch_recap_story::{RecapEmote, RecapStat};
use sn_i18n::{FluentValue, LocaleId};

/// How long one read of the facts is reused.
const KEEP: Duration = Duration::from_secs(10 * 60);
/// The longest the story waits for the facts.
const READ_DEADLINE: Duration = Duration::from_secs(4);
/// The longest the story waits to look up the favorite channel's avatar.
const AVATAR_DEADLINE: Duration = Duration::from_secs(2);
/// Emotes the card and the picture show.
const EMOTES: usize = 5;

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct StreamNookFavorite {
    pub name: String,
    pub login: String,
    /// "312 hours".
    pub hours_text: String,
    /// The channel's Twitch profile picture, resolved directly so it still
    /// shows when the channel is not in Twitch's annual top five.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub avatar_url: Option<String>,
}

/// StreamNook's part of the story, all words ready to show.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct StreamNookRecap {
    /// "1,204": hours StreamNook counted.
    pub hours_text: String,
    /// "hours watched on StreamNook" (one hour: "hour").
    pub hours_label: String,
    /// One of the profile card's lines about these hours.
    pub roast: Option<String>,
    /// "Member #123".
    pub member_text: Option<String>,
    /// Streams, messages, channel points collected for you, accolades; zeros
    /// are left out.
    pub stats: Vec<RecapStat>,
    pub favorite: Option<StreamNookFavorite>,
    /// Most used first, at most five, each with its art.
    pub emotes: Vec<RecapEmote>,
    /// "312 different emotes, 4,210 uses".
    pub emotes_text: Option<String>,
}

fn num(row: Option<&Value>, key: &str) -> f64 {
    row.and_then(|r| r.get(key))
        .and_then(|v| v.as_f64().or_else(|| v.as_str().and_then(|s| s.parse().ok())))
        .unwrap_or(0.0)
}

fn text(row: &Value, key: &str) -> Option<String> {
    row.get(key)
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(String::from)
}

/// The part from a member's facts. None when nothing StreamNook counted
/// answered, or every count is zero.
pub(crate) fn build(f: &MemberFacts, rand: &mut dyn FnMut() -> f64) -> Option<StreamNookRecap> {
    let row = f.stats.as_answer().and_then(|r| r.as_ref());
    let hours_f = num(row, "hours_watched").max(0.0);
    let hours = hours_f.floor() as u64;
    let stat = |key: &str| num(row, key).max(0.0) as u64;
    let mut stats = Vec::new();
    let mut push = |key: &str, n: u64, label: String| {
        if n > 0 {
            stats.push(RecapStat {
                key: key.into(),
                value_text: member_profile::tile_number(n),
                label,
            });
        }
    };
    let streams = stat("streams_watched");
    push(
        "streams",
        streams,
        t_args(
            "rs-recap-streamnook-stat-streams",
            &[("count", FluentValue::from(streams as i64))],
        ),
    );
    let messages = stat("messages_sent");
    push(
        "messages",
        messages,
        t_args(
            "rs-recap-streamnook-stat-messages",
            &[("count", FluentValue::from(messages as i64))],
        ),
    );
    push(
        "points",
        stat("channel_points_collected"),
        t("rs-recap-streamnook-stat-points"),
    );
    let accolades = f.saved.as_answer().map_or(0, |s| s.len() as u64);
    push(
        "accolades",
        accolades,
        t_args(
            "rs-recap-streamnook-stat-accolades",
            &[("count", FluentValue::from(accolades as i64))],
        ),
    );

    let favorite = f
        .favorite
        .as_answer()
        .and_then(|r| r.as_ref())
        .and_then(|r| {
            let login = text(r, "channel_login")?;
            let minutes = num(Some(r), "minutes").max(0.0) as u64;
            (minutes >= 60).then(|| {
                let fav_hours = minutes / 60;
                let shown = member_profile::grouped(fav_hours);
                StreamNookFavorite {
                    name: text(r, "channel_name").unwrap_or_else(|| login.clone()),
                    login,
                    hours_text: t_args(
                        "rs-recap-streamnook-hours",
                        &[
                            ("count", FluentValue::from(fav_hours as i64)),
                            ("shown", FluentValue::from(shown.as_str())),
                        ],
                    ),
                    avatar_url: None,
                }
            })
        });

    let emotes: Vec<RecapEmote> = f
        .emotes
        .as_answer()
        .map(|rows| {
            rows.iter()
                .filter_map(|r| {
                    let id = text(r, "emote_id")?;
                    let image_url = text(r, "image_url").filter(|u| u.starts_with("https://"))?;
                    let count = num(Some(r), "count").max(0.0) as u64;
                    (count > 0).then(|| {
                        let shown = member_profile::grouped(count);
                        RecapEmote {
                            id,
                            text: text(r, "emote_name").unwrap_or_default(),
                            image_url,
                            count_text: t_args(
                                "rs-recap-streamnook-uses",
                                &[
                                    ("count", FluentValue::from(count as i64)),
                                    ("shown", FluentValue::from(shown.as_str())),
                                ],
                            ),
                        }
                    })
                })
                .take(EMOTES)
                .collect()
        })
        .unwrap_or_default();
    let emotes_text = f
        .totals
        .as_answer()
        .filter(|(unique, uses)| *unique > 1 && *uses > 0)
        .map(|(unique, uses)| {
            let unique_shown = member_profile::grouped(*unique);
            let uses_shown = member_profile::grouped(*uses);
            t_args(
                "rs-recap-streamnook-emotes-summary",
                &[
                    ("unique", FluentValue::from(unique_shown.as_str())),
                    ("uses", FluentValue::from(uses_shown.as_str())),
                    ("uses_count", FluentValue::from(*uses as i64)),
                ],
            )
        });

    if hours == 0 && stats.is_empty() && favorite.is_none() && emotes.is_empty() {
        return None;
    }
    Some(StreamNookRecap {
        hours_text: member_profile::grouped(hours),
        hours_label: t_args(
            "rs-recap-streamnook-hours-watched",
            &[("count", FluentValue::from(hours as i64))],
        ),
        roast: (hours > 0).then(|| member_profile::ROASTS.pick(hours_f, rand, None).text),
        member_text: f.number.map(|n| {
            let num = member_profile::grouped(n.into());
            t_args(
                "rs-recap-streamnook-member-number",
                &[("number", FluentValue::from(num.as_str()))],
            )
        }),
        stats,
        favorite,
        emotes,
        emotes_text,
    })
}

/// Whether the part rides on this year's story: only the newest year's.
pub(crate) fn rides_on(year: i32, years: &[i32]) -> bool {
    years.first().is_none_or(|newest| *newest == year)
}

struct Kept {
    at: Instant,
    locale: LocaleId,
    recap: Option<StreamNookRecap>,
}

static KEPT: Mutex<Option<HashMap<String, Kept>>> = Mutex::new(None);

/// The part for a member, read at most every ten minutes. A read that does not
/// answer in time (or a viewer who is not a member) is None, not kept.
pub(crate) async fn for_member(member_id: &str, login: &str) -> Option<StreamNookRecap> {
    let locale = i18n::locale();
    {
        let kept = KEPT.lock().unwrap_or_else(|e| e.into_inner());
        if let Some(k) = kept.as_ref().and_then(|m| m.get(member_id)) {
            if k.at.elapsed() < KEEP && k.locale == locale {
                return k.recap.clone();
            }
        }
    }
    let read = tokio::time::timeout(READ_DEADLINE, member_profile::member_reads(member_id, login)).await;
    let facts = match read {
        Ok(MemberRead::Read(facts)) => facts,
        Ok(MemberRead::NotMember) => {
            remember(member_id, locale, None);
            return None;
        }
        _ => return None,
    };
    let built_locale = i18n::locale();
    let mut recap = build(&facts, &mut || rand::random::<f64>());
    if let Some(fav) = recap.as_mut().and_then(|r| r.favorite.as_mut()) {
        fav.avatar_url = favorite_avatar(&fav.login).await;
    }
    remember(member_id, built_locale, recap.clone());
    recap
}

/// Resolves a Twitch channel's profile image URL by login: Helix first, then
/// IVR's public user lookup if Helix is unavailable. Bounded by `AVATAR_DEADLINE`.
async fn favorite_avatar(login: &str) -> Option<String> {
    let login = login.trim();
    if login.is_empty() {
        return None;
    }
    let key = login.to_lowercase();
    let owned = login.to_string();
    tokio::time::timeout(AVATAR_DEADLINE, async move {
        if let Ok(users) = crate::services::twitch_service::TwitchService::users_by_logins(&[owned.clone()]).await {
            if let Some((_, _, Some(url))) = users.get(&key) {
                if url.starts_with("https://") {
                    return Some(url.clone());
                }
            }
        }
        if let Ok(user) = crate::services::ivr::user(&owned).await {
            if let Some(url) = user.get("logo").and_then(Value::as_str) {
                if url.starts_with("https://") {
                    return Some(url.to_string());
                }
            }
        }
        None
    })
    .await
    .ok()
    .flatten()
}

fn remember(member_id: &str, locale: LocaleId, recap: Option<StreamNookRecap>) {
    KEPT.lock()
        .unwrap_or_else(|e| e.into_inner())
        .get_or_insert_with(HashMap::new)
        .insert(member_id.to_string(), Kept { at: Instant::now(), locale, recap });
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::services::member_profile::Part;
    use serde_json::json;
    use std::collections::HashSet;

    fn facts(stats: Value) -> MemberFacts {
        MemberFacts {
            member_id: "42".into(),
            number: Some(1234),
            hidden: vec![],
            stats: Part::Answered(Some(stats)),
            favorite: Part::Answered(Some(json!({ "channel_login": "pokimane", "channel_name": "Pokimane", "minutes": 18_725 }))),
            saved: Part::Answered(HashSet::from(["chatterbox".to_string(), "og".to_string()])),
            ivr: Part::Failed,
            emotes: Part::Answered(vec![
                json!({ "emote_id": "1", "emote_name": "KEKW", "image_url": "https://cdn.7tv.app/emote/1/4x.webp", "count": 1520 }),
                json!({ "emote_id": "2", "emote_name": "NoArt", "image_url": "", "count": 900 }),
                json!({ "emote_id": "3", "emote_name": "Kappa", "image_url": "https://static-cdn.jtvnw.net/emoticons/v2/25/default/dark/3.0", "count": 1 }),
            ]),
            totals: Part::Answered((312, 4210)),
            equipment: Part::Failed,
            seventv: Part::Failed,
            counted_views: None,
        }
    }

    #[test]
    fn the_part_says_what_streamnook_counted_and_leaves_out_zeros() {
        let recap = build(
            &facts(json!({
                "hours_watched": 1204.7, "recap_hours": 900, "messages_sent": 0,
                "streams_watched": 418, "channel_points_collected": 52_340
            })),
            &mut || 0.0,
        )
        .expect("a part");
        assert!(recap.roast.as_deref().is_some_and(|r| !r.contains('{')));
        // Only the hours StreamNook counted, never Twitch's Recap hours.
        assert_eq!(recap.hours_text, "1,204");
        assert_eq!(recap.hours_label, "hours watched on StreamNook");
        assert_eq!(recap.member_text.as_deref(), Some("Member #1,234"));
        let keys: Vec<&str> = recap.stats.iter().map(|s| s.key.as_str()).collect();
        assert_eq!(keys, ["streams", "points", "accolades"]);
        assert_eq!(recap.stats[1].value_text, "52,340");
        let fav = recap.favorite.expect("a favorite");
        assert_eq!((fav.name.as_str(), fav.hours_text.as_str()), ("Pokimane", "312 hours"));
        // An emote with no art is skipped; one use says "use".
        let emotes: Vec<(&str, &str)> = recap.emotes.iter().map(|e| (e.text.as_str(), e.count_text.as_str())).collect();
        assert_eq!(emotes, [("KEKW", "1,520 uses"), ("Kappa", "1 use")]);
        assert_eq!(recap.emotes_text.as_deref(), Some("312 different emotes, 4,210 uses"));
    }

    #[test]
    fn nothing_counted_is_no_part() {
        let mut f = facts(json!({ "hours_watched": 0.4 }));
        f.favorite = Part::Answered(None);
        f.saved = Part::Answered(HashSet::new());
        f.emotes = Part::Answered(vec![]);
        assert_eq!(build(&f, &mut || 0.0), None);
        f.stats = Part::Failed;
        assert_eq!(build(&f, &mut || 0.0), None);
    }

    #[test]
    fn it_rides_only_on_the_newest_year() {
        assert!(rides_on(2025, &[2025, 2024]));
        assert!(!rides_on(2024, &[2025, 2024]));
        assert!(rides_on(2025, &[]));
    }
}
