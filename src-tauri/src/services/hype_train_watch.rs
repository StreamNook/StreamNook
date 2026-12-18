//! Hype trains for every channel something is showing, one poll per channel.
//!
//! The main window's stream, each MultiChat pane and the blended MultiChat view
//! all show a hype-train banner, and each used to run its own copy of the same
//! adaptive poll, so one channel open in two places was polled twice. Surfaces
//! now say which channel they are showing; Rust polls each channel once for all
//! of them and announces `hype-train://update { login, train, level_changed }`.
//!
//! A watch belongs to a window. Watches whose window has closed are dropped on
//! the next poll, so a popout that closes without unmounting cannot keep a
//! channel polled for the rest of the session.
//!
//! The poll is Twitch's GQL (no auth, any channel, unaffected by the EventSub
//! hype-train withdrawal): 15 s idle, 3 s while a train runs, 1 s when the next
//! level is close so the level-up lands when it happens. It also looks again the moment a train's
//! timer runs out, so the bar leaves with the train.
//!
//! `Rail` decides what one answer means: a train starts, moves, climbs a level or ends exactly
//! once, and an answer from a Twitch server that is behind never takes it back.

use serde_json::json;
use std::collections::HashMap;
use std::sync::Mutex;
use std::time::Duration;
use crate::rt::AppHandle;
use tauri::Emitter;

pub const UPDATE_EVENT: &str = "hype-train://update";

/// A watch owned by Rust itself rather than a window (the watch session).
pub const INTERNAL_OWNER: &str = "@internal";

const IDLE_POLL: Duration = Duration::from_secs(15);
const ACTIVE_POLL: Duration = Duration::from_secs(3);
const IMMINENT_POLL: Duration = Duration::from_secs(1);
/// A parked player or a backgrounded phone: nobody is watching the train.
const QUIET_POLL: Duration = Duration::from_secs(60);
const IMMINENT_RATIO: f64 = 0.85;
/// How long after a train's timer ran out the poll looks again.
const END_CHECK: Duration = Duration::from_millis(400);
/// A train with this much time left does not end on one answer without it: the next one must agree.
const EARLY_END_MS: i64 = 4_000;
/// Twitch did not answer for this long past a train's end: it is over.
const SILENT_END_MS: i64 = 5_000;

struct Watch {
    login: String,
    name: String,
    /// Window label -> how many surfaces in it show this channel.
    owners: HashMap<String, usize>,
    task: Option<tauri::async_runtime::JoinHandle<()>>,
}

static WATCHES: Mutex<Option<HashMap<String, Watch>>> = Mutex::new(None);

fn with_watches<R>(f: impl FnOnce(&mut HashMap<String, Watch>) -> R) -> R {
    let mut guard = WATCHES.lock().unwrap_or_else(|e| e.into_inner());
    f(guard.get_or_insert_with(HashMap::new))
}

fn key_of(login: &str) -> String {
    login.trim().to_lowercase()
}

/// Start showing `login`'s hype train in `owner` (a window label, or
/// INTERNAL_OWNER). The broadcaster id is looked up when not known.
pub fn watch(app: &AppHandle, owner: &str, login: &str, channel_id: Option<String>, name: &str) {
    let key = key_of(login);
    if key.is_empty() {
        return;
    }
    let start = with_watches(|w| {
        let entry = w.entry(key.clone()).or_insert_with(|| Watch {
            login: key.clone(),
            name: if name.is_empty() { key.clone() } else { name.to_string() },
            owners: HashMap::new(),
            task: None,
        });
        *entry.owners.entry(owner.to_string()).or_insert(0) += 1;
        entry.task.is_none()
    });
    if start {
        let task = tauri::async_runtime::spawn(poll(app.clone(), key.clone(), channel_id));
        let orphaned = with_watches(|w| match w.get_mut(&key) {
            Some(entry) if entry.task.is_none() => {
                entry.task = Some(task);
                None
            }
            _ => Some(task),
        });
        if let Some(task) = orphaned {
            task.abort();
        }
    }
}

/// Stop showing `login`'s hype train in `owner`.
pub fn unwatch(owner: &str, login: &str) {
    let key = key_of(login);
    let stopped = with_watches(|w| {
        let entry = w.get_mut(&key)?;
        if let Some(count) = entry.owners.get_mut(owner) {
            *count -= 1;
            if *count == 0 {
                entry.owners.remove(owner);
            }
        }
        if entry.owners.is_empty() {
            w.remove(&key).and_then(|e| e.task)
        } else {
            None
        }
    });
    if let Some(task) = stopped {
        task.abort();
    }
}

/// Drop the owners whose window is gone. True while anyone still watches.
fn still_watched(app: &AppHandle, key: &str) -> bool {
    with_watches(|w| {
        let Some(entry) = w.get_mut(key) else { return false };
        entry
            .owners
            .retain(|owner, _| owner == INTERNAL_OWNER || crate::services::window_visibility::window_open(app, owner));
        if entry.owners.is_empty() {
            w.remove(key);
            return false;
        }
        true
    })
}

async fn resolve_id(login: &str) -> Option<String> {
    crate::services::twitch_service::TwitchService::get_user_by_login(login)
        .await
        .ok()
        .map(|u| u.id)
}

/// What an answer did to the channel's train.
#[derive(Debug, PartialEq, Eq)]
enum Change {
    /// Nothing to say: no train, or an answer older than what is shown.
    Nothing,
    Running { level_changed: bool },
    Ended,
}

#[derive(Debug, Clone, PartialEq, Eq)]
struct Car {
    id: String,
    level: i32,
    total: i32,
    /// Unix ms the timer runs out; 0 when Twitch gave none.
    expires_ms: i64,
}

/// One channel's train from its first answer to its last.
#[derive(Default)]
struct Rail {
    current: Option<Car>,
    /// The train that ended last, as it was shown: a late answer about it is not a new train.
    ended: Option<Car>,
    missed: bool,
}

impl Rail {
    fn answered(&mut self, seen: Option<Car>, now_ms: i64) -> Change {
        let Some(seen) = seen else {
            let Some(current) = &self.current else { return Change::Nothing };
            if current.expires_ms > now_ms + EARLY_END_MS && !self.missed {
                self.missed = true;
                return Change::Nothing;
            }
            return self.end();
        };
        self.missed = false;
        if self.ended.as_ref().is_some_and(|e| e.id == seen.id && seen.expires_ms <= e.expires_ms) {
            return Change::Nothing;
        }
        let level_changed = match &self.current {
            Some(shown) if shown.id == seen.id => {
                if seen.level < shown.level || seen.total < shown.total {
                    return Change::Nothing;
                }
                seen.level > shown.level
            }
            _ => true,
        };
        self.current = Some(seen);
        Change::Running { level_changed }
    }

    /// Twitch did not answer. A train past its end does not wait for it.
    fn unanswered(&mut self, now_ms: i64) -> Change {
        match &self.current {
            Some(c) if c.expires_ms > 0 && now_ms > c.expires_ms + SILENT_END_MS => self.end(),
            _ => Change::Nothing,
        }
    }

    fn end(&mut self) -> Change {
        self.missed = false;
        self.ended = self.current.take();
        Change::Ended
    }

    /// The wait until the current train's timer has just run out, when that is still ahead.
    fn until_end(&self, now_ms: i64) -> Option<Duration> {
        let left = self.current.as_ref()?.expires_ms - now_ms;
        (left > 0).then(|| Duration::from_millis(left as u64) + END_CHECK)
    }
}

fn car_of(status: &crate::commands::hype_train::HypeTrainStatus) -> Option<Car> {
    let expires_ms = status
        .expires_at
        .as_deref()
        .and_then(|at| chrono::DateTime::parse_from_rfc3339(at).ok())
        .map_or(0, |at| at.timestamp_millis());
    (status.is_active && status.level >= 1).then(|| Car {
        id: status.id.clone().unwrap_or_default(),
        level: status.level,
        total: status.total,
        expires_ms,
    })
}

async fn poll(app: AppHandle, key: String, channel_id: Option<String>) {
    let mut channel_id = channel_id.filter(|id| !id.is_empty());
    let mut rail = Rail::default();
    loop {
        if !still_watched(&app, &key) {
            return;
        }
        if crate::services::window_visibility::phone_idle() {
            tokio::select! {
                _ = tokio::time::sleep(QUIET_POLL) => {}
                _ = crate::services::window_visibility::until_shown() => {}
            }
            continue;
        }
        let mut next = IDLE_POLL;
        if channel_id.is_none() {
            channel_id = resolve_id(&key).await;
        }
        if let Some(id) = channel_id.clone() {
            let answer = crate::commands::hype_train::get_hype_train_status(id.clone(), key.clone()).await;
            let now = chrono::Utc::now().timestamp_millis();
            let change = match &answer {
                Ok(status) => rail.answered(car_of(status), now),
                Err(_) => rail.unanswered(now),
            };
            if rail.current.is_some() {
                next = if rail.missed { IMMINENT_POLL } else { ACTIVE_POLL };
            }
            match (change, answer) {
                (Change::Running { level_changed }, Ok(status)) => {
                    let name = with_watches(|w| w.get(&key).map(|e| e.name.clone())).unwrap_or_else(|| key.clone());
                    if f64::from(status.progress) / f64::from(status.goal.max(1)) > IMMINENT_RATIO {
                        next = IMMINENT_POLL;
                    }
                    let _ = app.emit(
                        UPDATE_EVENT,
                        json!({
                            "login": key,
                            "level_changed": level_changed,
                            "train": {
                                "id": status.id.clone().unwrap_or_default(),
                                "broadcaster_user_id": id,
                                "broadcaster_user_login": key,
                                "broadcaster_user_name": name,
                                "level": status.level,
                                "total": status.total,
                                "progress": status.progress,
                                "goal": status.goal,
                                "top_contributions": [],
                                "started_at": status.started_at.clone().unwrap_or_default(),
                                "expires_at": status.expires_at.clone().unwrap_or_default(),
                                "is_golden_kappa": status.is_golden_kappa,
                                // The kind of train and how every bar draws it
                                // (services/hype_train_kind.rs).
                                "look": status.look,
                                "promo": status.promo,
                                // The subs mark's art (the iPhone has no badge cache of its own).
                                "gift_art": crate::services::chat_row_view::gift_sub_art(),
                            },
                        }),
                    );
                }
                (Change::Ended, _) => {
                    next = ACTIVE_POLL;
                    let _ = app.emit(UPDATE_EVENT, json!({ "login": key, "level_changed": false, "train": null }));
                }
                _ => {}
            }
        }
        let presence = (crate::services::app_presence::main_parked(), crate::services::app_presence::low_power());
        let wait = pace(next, presence.0, presence.1);
        let end = rail.until_end(chrono::Utc::now().timestamp_millis()).unwrap_or(wait);
        tokio::time::sleep(wait.min(end)).await;
    }
}

/// The next poll's wait: a parked player hears about trains once a minute, Low
/// Power Mode never polls faster than an active train's 3 s.
fn pace(next: Duration, parked: bool, low_power: bool) -> Duration {
    if parked {
        next.max(QUIET_POLL)
    } else if low_power {
        next.max(ACTIVE_POLL)
    } else {
        next
    }
}

/// Everyone watching (diagnostics): login -> owner count.
pub fn watched() -> Vec<(String, usize)> {
    with_watches(|w| w.values().map(|e| (e.login.clone(), e.owners.values().sum())).collect())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn pace_slows_for_a_parked_player_and_low_power() {
        assert_eq!(pace(IMMINENT_POLL, false, true), ACTIVE_POLL);
        assert_eq!(pace(ACTIVE_POLL, true, false), QUIET_POLL);
        assert_eq!(pace(IDLE_POLL, false, false), IDLE_POLL);
    }

    const NOW: i64 = 1_000_000;

    fn car(level: i32, total: i32, left_ms: i64) -> Option<Car> {
        Some(Car { id: "t1".into(), level, total, expires_ms: NOW + left_ms })
    }

    #[test]
    fn a_train_ends_once_and_a_late_answer_never_brings_it_back() {
        let mut rail = Rail::default();
        assert_eq!(rail.answered(car(5, 9600, 2_000), NOW), Change::Running { level_changed: true });
        assert_eq!(rail.answered(None, NOW + 2_400), Change::Ended);
        assert_eq!(rail.answered(car(5, 9600, 2_000), NOW + 10_000), Change::Nothing, "the flicker 11 s after the end");
        assert_eq!(rail.answered(None, NOW + 13_000), Change::Nothing);
        let next = Some(Car { id: "t2".into(), level: 1, total: 500, expires_ms: NOW + 900_000 });
        assert_eq!(rail.answered(next, NOW + 600_000), Change::Running { level_changed: true });
    }

    #[test]
    fn a_train_saved_in_its_last_second_goes_on_with_its_new_end() {
        let mut rail = Rail::default();
        rail.answered(car(5, 9600, 1_000), NOW);
        assert_eq!(rail.answered(None, NOW + 1_400), Change::Ended);
        assert_eq!(rail.answered(car(6, 11_000, 300_000), NOW + 4_000), Change::Running { level_changed: true });
    }

    #[test]
    fn a_level_counts_once_however_the_answers_bounce() {
        let mut rail = Rail::default();
        rail.answered(car(13, 76_120, 200_000), NOW);
        assert_eq!(rail.answered(car(16, 126_260, 300_000), NOW), Change::Running { level_changed: true });
        assert_eq!(rail.answered(car(13, 76_120, 200_000), NOW), Change::Nothing, "a server that is behind");
        assert_eq!(rail.answered(car(16, 126_260, 299_000), NOW), Change::Running { level_changed: false });
    }

    #[test]
    fn one_missing_answer_mid_train_does_not_end_it_and_silence_past_its_end_does() {
        let mut rail = Rail::default();
        rail.answered(car(3, 5_000, 100_000), NOW);
        assert_eq!(rail.answered(None, NOW), Change::Nothing);
        assert_eq!(rail.answered(car(3, 5_000, 100_000), NOW), Change::Running { level_changed: false });
        assert_eq!(rail.answered(None, NOW), Change::Nothing);
        assert_eq!(rail.answered(None, NOW), Change::Ended, "two in a row");

        rail.answered(car(4, 6_000, 200_000), NOW);
        assert_eq!(rail.unanswered(NOW + 203_000), Change::Nothing);
        assert_eq!(rail.unanswered(NOW + 206_000), Change::Ended);
        assert_eq!(rail.unanswered(NOW + 209_000), Change::Nothing);
    }

    #[test]
    fn the_poll_looks_again_as_the_timer_runs_out() {
        let mut rail = Rail::default();
        assert_eq!(rail.until_end(NOW), None);
        rail.answered(car(3, 5_000, 1_500), NOW);
        assert_eq!(rail.until_end(NOW), Some(Duration::from_millis(1_900)));
        assert_eq!(rail.until_end(NOW + 2_000), None);
    }

    fn owners(login: &str) -> Option<usize> {
        with_watches(|w| w.get(login).map(|e| e.owners.values().sum()))
    }

    #[test]
    fn watches_are_counted_per_owner_and_released_to_zero() {
        // Registered without a running app: exercise the bookkeeping directly.
        with_watches(|w| {
            let entry = w.entry("chan".into()).or_insert_with(|| Watch {
                login: "chan".into(),
                name: "Chan".into(),
                owners: HashMap::new(),
                task: None,
            });
            *entry.owners.entry("main".into()).or_insert(0) += 2;
            *entry.owners.entry("multichat-1".into()).or_insert(0) += 1;
        });
        assert_eq!(owners("chan"), Some(3));
        unwatch("main", "Chan");
        assert_eq!(owners("chan"), Some(2));
        unwatch("multichat-1", "chan");
        unwatch("main", "chan");
        assert_eq!(owners("chan"), None);
        // Releasing what was never watched is harmless.
        unwatch("main", "chan");
        assert!(watched().iter().all(|(l, _)| l != "chan"));
    }
}
