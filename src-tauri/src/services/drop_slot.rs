//! One watch earns drops at a time. While Autopilot collects on a channel, the
//! stream on screen leaves Twitch's single drop slot to Autopilot by default
//! (except when the viewer opens Autopilot's own channel). When the viewer opts
//! into `pause_for_watched_drops`, a stream on screen that earns drops of its
//! own takes the slot instead and Autopilot pauses.
//! The decision is `reports_drops`, over plain data; `reports_drops_now` reads
//! the inputs. Desktop only: phones always report and Autopilot does not exist
//! there.

use serde_json::{json, Value};
use std::sync::Mutex;

use crate::models::settings::AppState;
use crate::rt::AppHandle;
use crate::services::{background_mode, watch_drops};
use tauri::Manager;

pub struct SlotInputs {
    pub autopilot_collecting: bool,
    pub autopilot_login: Option<String>,
    pub pause_for_watched_drops: bool,
    pub on_screen_channel_id: String,
    pub on_screen_login: String,
    pub view_channel_id: String,
    pub view_answered: bool,
    pub earning_here: bool,
}

pub fn reports_drops(i: &SlotInputs) -> bool {
    if !i.autopilot_collecting {
        return true;
    }
    if i
        .autopilot_login
        .as_deref()
        .is_some_and(|login| login.eq_ignore_ascii_case(&i.on_screen_login))
    {
        return true;
    }
    if !i.pause_for_watched_drops {
        return false;
    }
    if !i.view_answered || i.view_channel_id != i.on_screen_channel_id {
        // Hold briefly while watch_drops evaluates the newly opened stream
        // (~200-500ms) instead of leaking a burst of drop_playback HEADs and
        // minute-watched reports on every non-earning stream switch. Once
        // watch_drops answers Some(true), model_rebuilt() immediately wakes
        // drop_playback and pauses Autopilot.
        return false;
    }
    i.earning_here
}

pub struct SlotVerdict {
    pub reports: bool,
    pub game: String,
}

pub async fn reports_drops_now(app: &AppHandle, channel_id: &str, login: &str) -> SlotVerdict {
    let slot = background_mode::autopilot_slot(app).await;
    let answer = watch_drops::answered_for(channel_id);
    let pause_for_watched_drops = app
        .try_state::<AppState>()
        .and_then(|s| s.settings.lock().ok().map(|cfg| cfg.drops.pause_for_watched_drops))
        .unwrap_or(false);
    let inputs = SlotInputs {
        autopilot_collecting: slot.holding_slot,
        autopilot_login: slot.channel_login,
        pause_for_watched_drops,
        on_screen_channel_id: channel_id.to_string(),
        on_screen_login: login.to_string(),
        view_channel_id: watch_drops::view_channel_id(),
        view_answered: answer.is_some(),
        earning_here: answer == Some(true),
    };
    SlotVerdict {
        reports: reports_drops(&inputs),
        game: slot.game_name.unwrap_or_default(),
    }
}

/// The raw facts Autopilot is told about what the viewer is watching. `login`
/// is null when nothing plays; `earns_drops` is null until the model has
/// answered for the stream, and is never the gate's own output.
/// `display_name` is the channel's name as Twitch shows it, once known.
pub fn viewer_watching_args(
    playing_login: Option<&str>,
    display_name: Option<&str>,
    earns_drops: Option<bool>,
    seq: u64,
) -> Value {
    match playing_login {
        Some(login) => json!({
            "login": login,
            "display_name": display_name,
            "earns_drops": earns_drops,
            "seq": seq,
        }),
        None => json!({ "login": null, "display_name": null, "earns_drops": null, "seq": seq }),
    }
}

#[derive(Default)]
struct ChannelNames {
    known: std::collections::HashMap<String, String>,
    asked: std::collections::HashSet<String>,
}

static CHANNEL_NAMES: Mutex<Option<ChannelNames>> = Mutex::new(None);

fn with_names<R>(f: impl FnOnce(&mut ChannelNames) -> R) -> R {
    let mut guard = CHANNEL_NAMES.lock().unwrap_or_else(|e| e.into_inner());
    f(guard.get_or_insert_with(ChannelNames::default))
}

pub fn known_display_name(channel_id: &str) -> Option<String> {
    with_names(|n| n.known.get(channel_id).cloned())
}

/// Pure: a name is asked for once per channel, and never once it is known.
fn first_ask(names: &mut ChannelNames, channel_id: &str) -> bool {
    !names.known.contains_key(channel_id) && names.asked.insert(channel_id.to_string())
}

/// Looks the channel's display name up once (Helix users by id) and, when it
/// arrives, tells Autopilot again so its card names the channel.
pub fn learn_display_name(app: &AppHandle, channel_id: &str) {
    if !with_names(|n| first_ask(n, channel_id)) {
        return;
    }
    let app = app.clone();
    let channel_id = channel_id.to_string();
    tauri::async_runtime::spawn(async move {
        let Ok(user) = crate::services::twitch_service::TwitchService::get_user_by_id(&channel_id).await else {
            with_names(|n| n.asked.remove(&channel_id));
            return;
        };
        if user.display_name.trim().is_empty() {
            return;
        }
        with_names(|n| n.known.insert(channel_id, user.display_name));
        crate::plugin_host::events::push_viewer_watching(&app, false).await;
    });
}

/// Pure: the model's answer for the on-screen stream moved.
pub fn answer_flipped(prev: Option<&(String, Option<bool>)>, next: &(String, Option<bool>)) -> bool {
    prev != Some(next)
}

static LAST_ANSWER: Mutex<Option<(String, Option<bool>)>> = Mutex::new(None);

/// The drops model was rebuilt after its verdict was set. When its answer for
/// the on-screen stream moved, the heartbeat judges the report again at once
/// and Autopilot is told.
pub fn model_rebuilt() {
    let now = watch_drops::place_answer();
    let flipped = {
        let mut last = LAST_ANSWER.lock().unwrap_or_else(|e| e.into_inner());
        let flipped = answer_flipped(last.as_ref(), &now);
        *last = Some(now);
        flipped
    };
    if !flipped {
        return;
    }
    let Some(app) = watch_drops::app() else { return };
    if let Some(state) = app.try_state::<AppState>() {
        state.watch_heartbeat.wake_follow();
    }
    tauri::async_runtime::spawn(async move {
        crate::plugin_host::events::push_viewer_watching(&app, false).await;
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    fn base() -> SlotInputs {
        SlotInputs {
            autopilot_collecting: true,
            autopilot_login: Some("evilgood_ttv".into()),
            pause_for_watched_drops: false,
            on_screen_channel_id: "42".into(),
            on_screen_login: "kaicenat".into(),
            view_channel_id: "42".into(),
            view_answered: true,
            earning_here: false,
        }
    }

    #[test]
    fn without_autopilot_collecting_the_stream_reports() {
        let mut i = base();
        i.autopilot_collecting = false;
        assert!(reports_drops(&i));
    }

    #[test]
    fn on_autopilots_own_channel_the_stream_reports() {
        let mut i = base();
        i.on_screen_login = "EvilGood_TTV".into();
        assert!(reports_drops(&i));
    }

    #[test]
    fn by_default_even_an_earning_stream_holds_so_autopilot_keeps_going() {
        let mut i = base();
        i.earning_here = true;
        assert!(!reports_drops(&i));
    }

    #[test]
    fn when_pause_for_watched_drops_is_on_an_earning_stream_reports() {
        let mut i = base();
        i.pause_for_watched_drops = true;
        i.earning_here = true;
        assert!(reports_drops(&i));
    }

    #[test]
    fn when_pause_for_watched_drops_is_on_a_non_earning_stream_still_holds() {
        let mut i = base();
        i.pause_for_watched_drops = true;
        i.earning_here = false;
        assert!(!reports_drops(&i));
    }

    #[test]
    fn until_the_model_has_answered_the_stream_holds_for_autopilot() {
        let mut i = base();
        i.pause_for_watched_drops = true;
        i.view_answered = false;
        assert!(!reports_drops(&i));
    }

    #[test]
    fn answered_and_not_earning_holds_the_report() {
        assert!(!reports_drops(&base()));
    }

    #[test]
    fn a_view_for_another_channel_holds_until_current_channel_answers() {
        let mut i = base();
        i.pause_for_watched_drops = true;
        i.view_channel_id = "7".into();
        assert!(!reports_drops(&i));
    }

    #[test]
    fn switching_autopilot_channels_keeps_holding_the_slot() {
        let mut i = base();
        i.autopilot_login = None; // mid-switch: holding_slot is still true
        assert!(!reports_drops(&i));
    }

    #[test]
    fn the_viewer_facts_carry_the_stream_and_end_when_nothing_plays() {
        assert_eq!(
            viewer_watching_args(Some("kaicenat"), Some("KaiCenat"), Some(false), 4),
            json!({ "login": "kaicenat", "display_name": "KaiCenat", "earns_drops": false, "seq": 4 })
        );
        assert_eq!(
            viewer_watching_args(Some("kaicenat"), None, None, 5),
            json!({ "login": "kaicenat", "display_name": null, "earns_drops": null, "seq": 5 })
        );
        assert_eq!(
            viewer_watching_args(None, Some("KaiCenat"), Some(true), 6),
            json!({ "login": null, "display_name": null, "earns_drops": null, "seq": 6 })
        );
    }

    #[test]
    fn a_channel_name_is_asked_for_once_and_never_once_known() {
        let mut names = ChannelNames::default();
        assert!(first_ask(&mut names, "42"));
        assert!(!first_ask(&mut names, "42"));
        assert!(first_ask(&mut names, "7"));
        let mut learned = ChannelNames::default();
        learned.known.insert("42".into(), "KaiCenat".into());
        assert!(!first_ask(&mut learned, "42"));
    }

    #[test]
    fn the_viewer_message_asks_for_the_name_and_sends_it() {
        let src = include_str!("../plugin_host/events.rs").replace("\r\n", "\n");
        let body = &src[src.find("pub async fn push_viewer_watching(").unwrap()..src.find("fn should_tell(").unwrap()];
        assert!(body.contains("handles_action(VIEWER_WATCHING_ACTION)"));
        assert!(body.contains("drop_slot::learn_display_name(app, &e.channel_id)"));
        assert!(body.contains("drop_slot::known_display_name("));
    }

    #[test]
    fn a_moved_answer_for_the_stream_wakes_and_an_unmoved_one_does_not() {
        let held = ("42".to_string(), Some(false));
        assert!(answer_flipped(None, &held));
        assert!(!answer_flipped(Some(&held), &held));
        assert!(answer_flipped(Some(&held), &("42".to_string(), Some(true))));
        assert!(answer_flipped(Some(&held), &("42".to_string(), None)));
        assert!(answer_flipped(Some(&held), &("43".to_string(), Some(false))));
    }

    #[test]
    fn the_model_rebuild_wakes_the_followers_and_tells_the_plugin() {
        let src = include_str!("drop_slot.rs").replace("\r\n", "\n");
        let body = &src[src.find("pub fn model_rebuilt()").unwrap()..src.find("#[cfg(test)]").unwrap()];
        assert!(body.contains("wake_follow()"));
        assert!(body.contains("push_viewer_watching(&app, false)"));
    }
}
