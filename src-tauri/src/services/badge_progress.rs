//! Progress toward the StreamNook badges earned by watching (SN-756), the way
//! Twitch shows progress toward a reward: "3 h 12 m of 5 h", "20 days left".
//!
//! streamnook.app answers `GET /api/v1/cosmetics/progress` for the signed-in
//! account (the database counts the same minutes it awards with). This shapes
//! that answer once for every surface: badges already earned are left out, a
//! badge that can no longer be reached in its window sinks to the end with no
//! bar and a quiet line saying why, and the words are made here so desktop and
//! phone say the same thing. Kept for a minute per account.

use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::Mutex;
use std::time::{Duration, Instant};

const URL: &str = "https://streamnook.app/api/v1/cosmetics/progress";
const KEEP: Duration = Duration::from_secs(60);

/// One row of the server's answer.
#[derive(Deserialize, Clone, Debug)]
struct Row {
    badge: String,
    name: String,
    #[serde(default)]
    description: Option<String>,
    #[serde(default)]
    art: Option<String>,
    minutes: u32,
    goal: u32,
    ends_at: DateTime<Utc>,
    #[serde(default)]
    earned: bool,
}

/// A badge still to earn, as every surface draws it.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct BadgeProgress {
    pub badge: String,
    pub name: String,
    pub description: Option<String>,
    /// The badge's art URL (the catalog's), for surfaces that list badges not owned.
    pub art: Option<String>,
    /// Watched so far in the window, capped at the goal.
    pub minutes: u32,
    pub goal: u32,
    /// 0..=1, for the bar.
    pub fraction: f64,
    /// False when more watching is needed than the window has time left; the
    /// row then draws dimmed, with no bar, after every reachable one.
    pub reachable: bool,
    /// "3 h 12 m of 5 h".
    pub label: String,
    /// "20 days left", "5 hours left", "Ends within the hour"; for an
    /// unreachable badge, why it cannot be had this time.
    pub detail: String,
    pub ends_at: DateTime<Utc>,
}

fn hours(minutes: u32) -> String {
    let (h, m) = (minutes / 60, minutes % 60);
    match (h, m) {
        (0, m) => format!("{m} m"),
        (h, 0) => format!("{h} h"),
        (h, m) => format!("{h} h {m} m"),
    }
}

fn time_left(ends_at: DateTime<Utc>, now: DateTime<Utc>) -> String {
    let left = (ends_at - now).num_minutes().max(0);
    let days = left / (24 * 60);
    let hrs = left / 60;
    if days >= 2 {
        format!("{days} days left")
    } else if hrs >= 2 {
        format!("{hrs} hours left")
    } else if hrs == 1 {
        "1 hour left".to_string()
    } else {
        "Ends within the hour".to_string()
    }
}

/// The server's rows as the surfaces draw them: unearned only, reachable ones
/// first (closest to done leading), then the ones out of reach.
pub fn shape(raw: &serde_json::Value, now: DateTime<Utc>) -> Vec<BadgeProgress> {
    let rows: Vec<Row> = raw
        .get("progress")
        .and_then(|p| p.as_array())
        .map(|a| a.iter().filter_map(|r| serde_json::from_value(r.clone()).ok()).collect())
        .unwrap_or_default();
    let mut out: Vec<BadgeProgress> = rows
        .into_iter()
        .filter(|r| !r.earned && r.goal > 0 && r.ends_at > now)
        .map(|r| {
            let minutes = r.minutes.min(r.goal);
            let needed = i64::from(r.goal - minutes);
            let reachable = needed <= (r.ends_at - now).num_minutes();
            BadgeProgress {
                fraction: f64::from(minutes) / f64::from(r.goal),
                label: format!("{} of {}", hours(minutes), hours(r.goal)),
                detail: if reachable {
                    time_left(r.ends_at, now)
                } else {
                    format!("Not enough time left to reach {}", hours(r.goal))
                },
                badge: r.badge,
                name: r.name,
                description: r.description,
                art: r.art.filter(|a| a.starts_with("https://")),
                minutes,
                goal: r.goal,
                reachable,
                ends_at: r.ends_at,
            }
        })
        .collect();
    out.sort_by(|a, b| {
        b.reachable
            .cmp(&a.reachable)
            .then(b.fraction.partial_cmp(&a.fraction).unwrap_or(std::cmp::Ordering::Equal))
            .then(a.ends_at.cmp(&b.ends_at))
    });
    out
}

static KEPT: Mutex<Option<HashMap<String, (Instant, Vec<BadgeProgress>)>>> = Mutex::new(None);

/// The signed-in account's badges still to earn by watching. Empty when signed
/// out or when the server cannot be reached (there is nothing to show then, and
/// the badges still list as they do today).
pub async fn for_signed_in(fresh: bool) -> Vec<BadgeProgress> {
    let Some(member) = crate::services::account_roster::twitch_user_id() else {
        return Vec::new();
    };
    if !fresh {
        let kept = KEPT.lock().ok().and_then(|k| {
            k.as_ref()?.get(&member).filter(|(at, _)| at.elapsed() < KEEP).map(|(_, v)| v.clone())
        });
        if let Some(v) = kept {
            return v;
        }
    }
    let Ok(token) = crate::services::twitch_service::TwitchService::get_token().await else {
        return Vec::new();
    };
    let request = crate::services::http::client().get(URL).bearer_auth(token);
    let body = match crate::services::sn_transport::send(request).await {
        Ok(resp) if resp.status().is_success() => resp.json::<serde_json::Value>().await.ok(),
        Ok(resp) => {
            log::debug!("[BadgeProgress] server answered {}", resp.status());
            None
        }
        Err(e) => {
            log::debug!("[BadgeProgress] could not reach the server: {}", crate::services::sn_transport::reason(&e));
            None
        }
    };
    let Some(body) = body else {
        return Vec::new();
    };
    let shaped = shape(&body, Utc::now());
    if let Ok(mut k) = KEPT.lock() {
        k.get_or_insert_with(HashMap::new).insert(member, (Instant::now(), shaped.clone()));
    }
    shaped
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn at(s: &str) -> DateTime<Utc> {
        s.parse().unwrap()
    }

    fn row(badge: &str, minutes: u32, goal: u32, ends: &str, earned: bool) -> serde_json::Value {
        json!({ "badge": badge, "name": badge, "description": null, "art": null, "animated": true,
                "event": "e", "minutes": minutes, "goal": goal,
                "starts_at": "2026-12-01T08:00:00Z", "ends_at": ends, "earned": earned })
    }

    #[test]
    fn earned_badges_are_left_out_and_words_read_like_a_reward() {
        let now = at("2026-12-04T20:00:00Z");
        let out = shape(
            &json!({ "progress": [
                row("sugar", 192, 300, "2027-01-01T08:00:00Z", false),
                row("done", 400, 300, "2027-01-01T08:00:00Z", true),
            ]}),
            now,
        );
        assert_eq!(out.len(), 1);
        assert_eq!(out[0].label, "3 h 12 m of 5 h");
        assert_eq!(out[0].detail, "27 days left");
        assert!(out[0].reachable);
        assert!((out[0].fraction - 0.64).abs() < 1e-9);
    }

    #[test]
    fn a_badge_out_of_reach_sinks_last_with_why() {
        let now = at("2026-12-24T20:00:00Z");
        let out = shape(
            &json!({ "progress": [
                row("night", 3000, 6000, "2026-12-25T08:00:00Z", false),
                row("sugar", 30, 300, "2027-01-01T08:00:00Z", false),
            ]}),
            now,
        );
        assert_eq!(out.iter().map(|p| p.badge.as_str()).collect::<Vec<_>>(), ["sugar", "night"]);
        assert!(!out[1].reachable);
        assert_eq!(out[1].detail, "Not enough time left to reach 100 h");
    }

    #[test]
    fn minutes_cap_at_the_goal_and_short_windows_count_hours() {
        let now = at("2026-12-24T20:00:00Z");
        let out = shape(&json!({ "progress": [row("x", 5, 60, "2026-12-25T08:00:00Z", false)] }), now);
        assert_eq!(out[0].label, "5 m of 1 h");
        assert_eq!(out[0].detail, "12 hours left");
        assert_eq!(shape(&json!({}), now), Vec::new());
    }
}
