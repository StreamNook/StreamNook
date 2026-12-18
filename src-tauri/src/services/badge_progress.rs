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

/// One row of the server's watch-time answer.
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

/// One row of the server's subscriber-tenure answer (SN-819).
#[derive(Deserialize, Clone, Debug)]
struct TenureRow {
    badge: String,
    name: String,
    #[serde(default)]
    description: Option<String>,
    #[serde(default)]
    art: Option<String>,
    months: u32,
    goal: u32,
    #[serde(default)]
    earned: bool,
}

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq, Default)]
#[serde(rename_all = "lowercase")]
pub enum ProgressKind {
    #[default]
    Watch,
    Tenure,
}

/// A badge still to earn, as every surface draws it.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct BadgeProgress {
    #[serde(default)]
    pub kind: ProgressKind,
    pub badge: String,
    pub name: String,
    pub description: Option<String>,
    /// The badge's art URL (the catalog's), for surfaces that list badges not owned.
    pub art: Option<String>,
    /// Watched minutes (or subscribed months for `Tenure`), capped at the goal.
    pub minutes: u32,
    pub goal: u32,
    /// 0..=1, for the bar.
    pub fraction: f64,
    /// False when more watching is needed than the window has time left; the
    /// row then draws dimmed, with no bar, after every reachable one.
    pub reachable: bool,
    /// "3 h 12 m of 5 h" or "4 of 6 months".
    pub label: String,
    /// "20 days left", "2 more months to unlock", or why an unreachable badge cannot be had.
    pub detail: String,
    pub ends_at: Option<DateTime<Utc>>,
}

fn hours(minutes: u32) -> String {
    let (h, m) = (minutes / 60, minutes % 60);
    match (h, m) {
        (0, m) => crate::services::i18n::t_args(
            "rs-badge-progress-duration-minutes",
            &[("minutes", sn_i18n::FluentValue::from(i64::from(m)))],
        ),
        (h, 0) => crate::services::i18n::t_args(
            "rs-badge-progress-duration-hours",
            &[("hours", sn_i18n::FluentValue::from(i64::from(h)))],
        ),
        (h, m) => crate::services::i18n::t_args(
            "rs-badge-progress-duration-hours-minutes",
            &[
                ("hours", sn_i18n::FluentValue::from(i64::from(h))),
                ("minutes", sn_i18n::FluentValue::from(i64::from(m))),
            ],
        ),
    }
}

fn time_left(ends_at: DateTime<Utc>, now: DateTime<Utc>) -> String {
    let left = (ends_at - now).num_minutes().max(0);
    let days = left / (24 * 60);
    let hrs = left / 60;
    if days >= 2 {
        crate::services::i18n::t_args(
            "rs-badge-progress-days-left",
            &[("count", sn_i18n::FluentValue::from(days))],
        )
    } else if hrs >= 1 {
        crate::services::i18n::t_args(
            "rs-badge-progress-hours-left",
            &[("count", sn_i18n::FluentValue::from(hrs))],
        )
    } else {
        crate::services::i18n::t("rs-badge-progress-ends-within-hour")
    }
}

fn months_detail(months: u32, goal: u32) -> String {
    let remaining = goal.saturating_sub(months);
    match remaining {
        0 => crate::services::i18n::t("rs-badge-progress-unlock-ready"),
        n => crate::services::i18n::t_args(
            "rs-badge-progress-more-months",
            &[("count", sn_i18n::FluentValue::from(i64::from(n)))],
        ),
    }
}

/// The server's rows as the surfaces draw them: unearned only, reachable watch
/// badges first (closest to done leading), then unreachable watch badges, then
/// unearned subscriber-tenure milestones ordered by goal (SN-819).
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
            let have = hours(minutes);
            let target = hours(r.goal);
            BadgeProgress {
                kind: ProgressKind::Watch,
                fraction: f64::from(minutes) / f64::from(r.goal),
                label: crate::services::i18n::t_args(
                    "rs-badge-progress-of",
                    &[
                        ("have", sn_i18n::FluentValue::from(have.as_str())),
                        ("goal", sn_i18n::FluentValue::from(target.as_str())),
                    ],
                ),
                detail: if reachable {
                    time_left(r.ends_at, now)
                } else {
                    crate::services::i18n::t_args(
                        "rs-badge-progress-not-enough-time",
                        &[("goal", sn_i18n::FluentValue::from(target.as_str()))],
                    )
                },
                badge: r.badge,
                name: r.name,
                description: r.description,
                art: r.art.filter(|a| a.starts_with("https://")),
                minutes,
                goal: r.goal,
                reachable,
                ends_at: Some(r.ends_at),
            }
        })
        .collect();
    out.sort_by(|a, b| {
        b.reachable
            .cmp(&a.reachable)
            .then(b.fraction.partial_cmp(&a.fraction).unwrap_or(std::cmp::Ordering::Equal))
            .then(a.ends_at.cmp(&b.ends_at))
    });

    let tenure_rows: Vec<TenureRow> = raw
        .get("tenure")
        .and_then(|p| p.as_array())
        .map(|a| a.iter().filter_map(|r| serde_json::from_value(r.clone()).ok()).collect())
        .unwrap_or_default();
    let mut tenure: Vec<BadgeProgress> = tenure_rows
        .into_iter()
        .filter(|r| !r.earned && r.goal > 0)
        .map(|r| {
            let months = r.months.min(r.goal);
            BadgeProgress {
                kind: ProgressKind::Tenure,
                fraction: f64::from(months) / f64::from(r.goal),
                label: crate::services::i18n::t_args(
                    "rs-badge-progress-months-of",
                    &[
                        ("months", sn_i18n::FluentValue::from(i64::from(months))),
                        ("goal", sn_i18n::FluentValue::from(i64::from(r.goal))),
                    ],
                ),
                detail: months_detail(months, r.goal),
                badge: r.badge,
                name: r.name,
                description: r.description,
                art: r.art.filter(|a| a.starts_with("https://")),
                minutes: months,
                goal: r.goal,
                reachable: true,
                ends_at: None,
            }
        })
        .collect();
    tenure.sort_by_key(|t| t.goal);
    out.extend(tenure);
    out
}

static KEPT: Mutex<Option<HashMap<String, (sn_i18n::LocaleId, Instant, Vec<BadgeProgress>)>>> = Mutex::new(None);

/// The signed-in account's badges still to earn by watching. Empty when signed
/// out or when the server cannot be reached (there is nothing to show then, and
/// the badges still list as they do today).
pub async fn for_signed_in(fresh: bool) -> Vec<BadgeProgress> {
    let Some(member) = crate::services::account_roster::twitch_user_id() else {
        return Vec::new();
    };
    let active_locale = crate::services::i18n::locale();
    if !fresh {
        let kept = KEPT.lock().ok().and_then(|k| {
            k.as_ref()?
                .get(&member)
                .filter(|(loc, at, _)| *loc == active_locale && at.elapsed() < KEEP)
                .map(|(_, _, v)| v.clone())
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
        k.get_or_insert_with(HashMap::new).insert(member, (active_locale, Instant::now(), shaped.clone()));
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

    #[test]
    fn tenure_milestones_shape_months_and_skip_earned() {
        let now = at("2026-12-06T00:00:00Z");
        let out = shape(
            &json!({
                "progress": [],
                "tenure": [
                    { "badge": "streamnook-mobius", "name": "Möbius", "months": 5, "goal": 3, "earned": true },
                    { "badge": "streamnook-mirage", "name": "Mirage", "months": 5, "goal": 6, "earned": false },
                    { "badge": "streamnook-penrose", "name": "Penrose", "months": 5, "goal": 12, "earned": false },
                ]
            }),
            now,
        );
        assert_eq!(out.len(), 2);
        assert_eq!(out[0].kind, ProgressKind::Tenure);
        assert_eq!(out[0].badge, "streamnook-mirage");
        assert_eq!(out[0].label, "5 of 6 months");
        assert_eq!(out[0].detail, "1 more month to unlock");
        assert!((out[0].fraction - (5.0 / 6.0)).abs() < 1e-9);
        assert_eq!(out[1].badge, "streamnook-penrose");
        assert_eq!(out[1].detail, "7 more months to unlock");
    }
}
