//! The phones' sleep timer: stop watching after a chosen time, for streams people fall asleep to.
//!
//! The core owns it so both phones behave the same, and so it keeps running with the screen locked
//! and the app in the background (background play keeps the process alive; a paused app has nothing
//! to stop). `FADE_SECS` before the end it announces the fade (`phase: "fading"`) and the player
//! lowers its own audio; at the end it announces `"fired"` and stops playback itself, the same stop
//! as the player's own (relay, watch session, drops and points), so the network stops even if the
//! page is slow to react. The page then releases its player and its Now Playing or media
//! notification, as after any stop. It never quits the app.
//!
//! One timer per run, not a setting. A stop the viewer makes cancels it; switching channels keeps it.
//! Every change is pushed as `sleep-timer://state`, and every label is worded here.

use crate::rt::AppHandle;
use crate::services::i18n::{t, t_args};
use once_cell::sync::Lazy;
use serde::Serialize;
use sn_i18n::FluentValue;
use std::sync::{Mutex, Once};
use std::time::Duration;
use tauri::{Emitter, Manager};

/// How long the audio fades before playback stops.
pub const FADE_SECS: u64 = 10;
/// The longest timer: a day.
const MAX_MINUTES: u32 = 24 * 60;
/// The menu's presets, in minutes.
const PRESETS: [u32; 4] = [15, 30, 60, 120];
/// What the dock's "+15" adds.
pub const EXTEND_MINUTES: u32 = 15;

#[derive(Debug, Clone, Copy, PartialEq)]
struct Timer {
    ends_at_ms: i64,
    generation: u64,
    fading: bool,
}

static TIMER: Lazy<Mutex<Option<Timer>>> = Lazy::new(|| Mutex::new(None));
static GENERATION: Lazy<Mutex<u64>> = Lazy::new(|| Mutex::new(0));
static LOCALE_HOOK: Once = Once::new();

#[derive(Debug, Clone, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Preset {
    pub minutes: u32,
    pub label: String,
}

#[derive(Debug, Clone, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SleepTimerState {
    /// "off", "running", "fading" or "fired".
    pub phase: &'static str,
    pub ends_at_ms: Option<i64>,
    pub remaining_secs: Option<u64>,
    /// The menu row while one runs: "Stops in 42 min".
    pub row_label: Option<String>,
    /// The dock's clock while one runs: "0:42", "1:05" (hours and minutes, rounded up).
    pub clock_label: Option<String>,
    /// What the dock's extend button adds, and its words ("+15").
    pub extend_minutes: u32,
    pub extend_label: String,
    /// How long the fade before the stop lasts.
    pub fade_secs: u64,
    pub presets: Vec<Preset>,
}

/// "0:42", "1:05": the remaining time as hours and minutes, rounded up to the minute.
pub fn clock_label(secs: u64) -> String {
    let minutes = secs.div_ceil(60).max(1);
    format!("{}:{:02}", minutes / 60, minutes % 60)
}

/// Where an extended timer ends: `minutes` past its end (or past now when it already passed),
/// never past a day from now, and never earlier than it ended before.
fn extended_end(ends_at_ms: Option<i64>, now: i64, minutes: u32) -> i64 {
    let add = i64::from(minutes) * 60_000;
    let cap = now + i64::from(MAX_MINUTES) * 60_000;
    let from = ends_at_ms.map_or(now, |e| e.max(now));
    (from + add).min(cap).max(ends_at_ms.unwrap_or(i64::MIN))
}

fn now_ms() -> i64 {
    chrono::Utc::now().timestamp_millis()
}

/// "15 min", "1 h", "1 h 5 min", "less than a minute".
pub fn duration_label(secs: u64) -> String {
    if secs < 60 {
        return t("rs-sleep-timer-less-than-minute");
    }
    let minutes = secs.div_ceil(60);
    match (minutes / 60, minutes % 60) {
        (0, m) => t_args("rs-sleep-timer-minutes", &[("m", FluentValue::from(m as i64))]),
        (h, 0) => t_args("rs-sleep-timer-hours", &[("h", FluentValue::from(h as i64))]),
        (h, m) => t_args(
            "rs-sleep-timer-hours-minutes",
            &[("h", FluentValue::from(h as i64)), ("m", FluentValue::from(m as i64))],
        ),
    }
}

fn presets() -> Vec<Preset> {
    PRESETS.iter().map(|&m| Preset { minutes: m, label: duration_label(u64::from(m) * 60) }).collect()
}

fn snapshot(timer: Option<Timer>, now: i64, phase_override: Option<&'static str>) -> SleepTimerState {
    let remaining = timer.map(|t| ((t.ends_at_ms - now).max(0) / 1000) as u64);
    SleepTimerState {
        phase: phase_override.unwrap_or(match timer {
            None => "off",
            Some(t) if t.fading => "fading",
            Some(_) => "running",
        }),
        ends_at_ms: timer.map(|t| t.ends_at_ms),
        remaining_secs: remaining,
        row_label: remaining.map(|r| {
            t_args(
                "rs-sleep-timer-stops-in",
                &[("duration", FluentValue::from(duration_label(r)))],
            )
        }),
        clock_label: remaining.map(clock_label),
        extend_minutes: EXTEND_MINUTES,
        extend_label: format!("+{EXTEND_MINUTES}"),
        fade_secs: FADE_SECS,
        presets: presets(),
    }
}

pub fn state() -> SleepTimerState {
    let timer = *TIMER.lock().unwrap_or_else(|e| e.into_inner());
    snapshot(timer, now_ms(), None)
}

fn push(app: &AppHandle, state: &SleepTimerState) {
    let _ = app.emit("sleep-timer://state", state);
}

/// Start (or restart) the timer for `minutes`, clamped to one minute through a day.
pub fn start(app: &AppHandle, minutes: u32) -> SleepTimerState {
    LOCALE_HOOK.call_once(|| {
        crate::services::i18n::on_locale_changed(|app| {
            push(app, &state());
        });
    });
    let minutes = minutes.clamp(1, MAX_MINUTES);
    let generation = {
        let mut g = GENERATION.lock().unwrap_or_else(|e| e.into_inner());
        *g += 1;
        *g
    };
    let ends_at_ms = now_ms() + i64::from(minutes) * 60_000;
    *TIMER.lock().unwrap_or_else(|e| e.into_inner()) = Some(Timer { ends_at_ms, generation, fading: false });
    log::info!("[SleepTimer] set for {}", duration_label(u64::from(minutes) * 60));
    let current = state();
    push(app, &current);
    let app = app.clone();
    tauri::async_runtime::spawn(async move { run(app, generation, ends_at_ms).await });
    current
}

/// Add `minutes` to the running timer (also while it fades: it runs again, and the shells raise
/// the volume back as on any fading-to-running change). Off, it starts one for `minutes`.
pub fn extend(app: &AppHandle, minutes: u32) -> SleepTimerState {
    let minutes = minutes.clamp(1, MAX_MINUTES);
    let current = *TIMER.lock().unwrap_or_else(|e| e.into_inner());
    let Some(timer) = current else { return start(app, minutes) };
    let generation = {
        let mut g = GENERATION.lock().unwrap_or_else(|e| e.into_inner());
        *g += 1;
        *g
    };
    let ends_at_ms = extended_end(Some(timer.ends_at_ms), now_ms(), minutes);
    *TIMER.lock().unwrap_or_else(|e| e.into_inner()) = Some(Timer { ends_at_ms, generation, fading: false });
    log::info!("[SleepTimer] extended by {}", duration_label(u64::from(minutes) * 60));
    let state_now = state();
    push(app, &state_now);
    let app = app.clone();
    tauri::async_runtime::spawn(async move { run(app, generation, ends_at_ms).await });
    state_now
}

/// Turn the timer off. A timer already off answers off and pushes nothing.
pub fn cancel(app: &AppHandle) -> SleepTimerState {
    let had = TIMER.lock().unwrap_or_else(|e| e.into_inner()).take().is_some();
    let current = state();
    if had {
        log::info!("[SleepTimer] off");
        push(app, &current);
    }
    current
}

async fn run(app: AppHandle, generation: u64, ends_at_ms: i64) {
    let fade_at = ends_at_ms - (FADE_SECS as i64) * 1000;
    let wait = (fade_at - now_ms()).max(0) as u64;
    tokio::time::sleep(Duration::from_millis(wait)).await;
    {
        let mut timer = TIMER.lock().unwrap_or_else(|e| e.into_inner());
        match timer.as_mut() {
            Some(t) if t.generation == generation => t.fading = true,
            _ => return,
        }
    }
    push(&app, &state());
    let wait = (ends_at_ms - now_ms()).max(0) as u64;
    tokio::time::sleep(Duration::from_millis(wait)).await;
    // Off before the stop, so the stop's own cancel finds nothing to cancel. The check and the take
    // are one hold of the lock: a "+15" landing between them would otherwise be thrown away.
    {
        let mut timer = TIMER.lock().unwrap_or_else(|e| e.into_inner());
        if !timer.is_some_and(|t| t.generation == generation) {
            return;
        }
        timer.take();
    }
    log::info!("[SleepTimer] fired: stopping playback");
    push(&app, &snapshot(None, now_ms(), Some("fired")));
    let owner = app.clone();
    let app_state = owner.state::<crate::models::settings::AppState>();
    crate::services::watch_start::stop(app.clone(), app_state, false).await;
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn durations_read_as_words() {
        assert_eq!(duration_label(30), "less than a minute");
        assert_eq!(duration_label(60), "1 min");
        assert_eq!(duration_label(61), "2 min");
        assert_eq!(duration_label(15 * 60), "15 min");
        assert_eq!(duration_label(60 * 60), "1 h");
        assert_eq!(duration_label(65 * 60), "1 h 5 min");
        assert_eq!(duration_label(120 * 60), "2 h");
    }

    #[test]
    fn the_dock_clock_reads_hours_and_minutes_rounded_up() {
        assert_eq!(clock_label(42 * 60), "0:42");
        assert_eq!(clock_label(42 * 60 - 30), "0:42");
        assert_eq!(clock_label(65 * 60), "1:05");
        assert_eq!(clock_label(5), "0:01");
        assert_eq!(clock_label(0), "0:01");
        let s = snapshot(Some(Timer { ends_at_ms: 42 * 60_000, generation: 1, fading: false }), 0, None);
        assert_eq!(s.clock_label.as_deref(), Some("0:42"));
        assert_eq!(s.extend_label, "+15");
        assert_eq!(snapshot(None, 0, None).clock_label, None);
    }

    #[test]
    fn extending_adds_to_the_end_never_shortens_and_caps_at_a_day() {
        let now = 1_000_000;
        // 42 minutes left, +15: 57 minutes left (no rounding to whole minutes).
        let end = now + 42 * 60_000 + 30_000;
        assert_eq!(extended_end(Some(end), now, 15), end + 15 * 60_000);
        // A 3 hour timer keeps its length plus 15 (no cap at the longest preset).
        let long = now + 180 * 60_000;
        assert_eq!(extended_end(Some(long), now, 15), long + 15 * 60_000);
        // Past its end (fading), it counts from now.
        assert_eq!(extended_end(Some(now - 5_000), now, 15), now + 15 * 60_000);
        // Never past a day from now, never earlier than it was.
        let day = now + i64::from(MAX_MINUTES) * 60_000;
        assert_eq!(extended_end(Some(day - 60_000), now, 15), day);
        assert_eq!(extended_end(Some(day + 60_000), now, 15), day + 60_000);
        assert_eq!(extended_end(None, now, 15), now + 15 * 60_000);
    }

    #[test]
    fn presets_are_worded() {
        let labels: Vec<String> = presets().into_iter().map(|p| p.label).collect();
        assert_eq!(labels, ["15 min", "30 min", "1 h", "2 h"]);
    }

    #[test]
    fn a_running_timer_says_when_it_stops() {
        let t = Timer { ends_at_ms: 10_000 + 42 * 60_000, generation: 1, fading: false };
        let s = snapshot(Some(t), 10_000, None);
        assert_eq!(s.phase, "running");
        assert_eq!(s.row_label.as_deref(), Some("Stops in 42 min"));
        let fading = snapshot(Some(Timer { fading: true, ..t }), 10_000, None);
        assert_eq!(fading.phase, "fading");
        assert_eq!(snapshot(None, 0, None).phase, "off");
        assert_eq!(snapshot(None, 0, Some("fired")).row_label, None);
    }
}
