//! Background event emitters: the watch tick and the followed-live feed.
//! Both are lazy: nothing polls and nothing is emitted unless at least one
//! running plugin subscribed to the event. Stream lifecycle events
//! (on_stream_start, on_stream_stop, on_channel_change) are pushed by the
//! frontend through the plugins_report_stream_event command instead.

use log::debug;
use serde_json::json;
use std::sync::atomic::Ordering;
use std::sync::Arc;
use std::time::Duration;

use super::HostInner;

#[cfg(desktop)]
const VIEWER_WATCHING_ACTION: &str = "drops.viewer-watching";

#[cfg(desktop)]
static VIEWER_SEQ: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(0);
#[cfg(desktop)]
static VIEWER_SEND: tokio::sync::Mutex<()> = tokio::sync::Mutex::const_new(());
/// Set when a stop-watching (`login: null`) push failed or timed out, so the
/// next background tick retries it instead of stranding `held_by` in Autopilot.
#[cfg(desktop)]
static VIEWER_RETRY_STOP: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(false);
#[cfg(desktop)]
const VIEWER_WATCHING_TIMEOUT: Duration = Duration::from_secs(5);

/// Tells the plugin that handles `drops.viewer-watching` what the viewer is
/// watching: the on-screen stream while it plays and whether the drops model
/// says it earns, or nothing when it does not play. The watch tick (`tick`)
/// repeats it only while something plays; a flip always sends. A host with no
/// such plugin sends nothing anywhere.
#[cfg(desktop)]
pub async fn push_viewer_watching(app: &crate::rt::AppHandle, tick: bool) {
    use tauri::Manager;
    let Some(state) = app.try_state::<crate::models::settings::AppState>() else {
        return;
    };
    if !state.plugin_host.handles_action(VIEWER_WATCHING_ACTION).await {
        return;
    }
    let _one_at_a_time = VIEWER_SEND.lock().await;
    let watching =if state.watch_heartbeat.is_playing() && !crate::services::app_presence::phone_quiet(app) {
        state.watch_heartbeat.earning().await
    } else {
        None
    };
    let retry_stop = VIEWER_RETRY_STOP.load(Ordering::Acquire);
    if !should_tell_with_retry(tick, watching.is_some(), retry_stop) {
        return;
    }
    let earns = watching
        .as_ref()
        .and_then(|e| crate::services::watch_drops::answered_for(&e.channel_id));
    let display_name = watching
        .as_ref()
        .and_then(|e| crate::services::drop_slot::known_display_name(&e.channel_id));
    if let (Some(e), None) = (watching.as_ref(), display_name.as_ref()) {
        crate::services::drop_slot::learn_display_name(app, &e.channel_id);
    }
    let seq = VIEWER_SEQ.fetch_add(1, Ordering::SeqCst) + 1;
    let is_stop = watching.is_none();
    let args = crate::services::drop_slot::viewer_watching_args(
        watching.as_ref().map(|e| e.login.as_str()),
        display_name.as_deref(),
        earns,
        seq,
    );
    match tokio::time::timeout(
        VIEWER_WATCHING_TIMEOUT,
        state.plugin_host.invoke_action(VIEWER_WATCHING_ACTION, args),
    )
    .await
    {
        Ok(Ok(_)) => {
            VIEWER_RETRY_STOP.store(false, Ordering::Release);
        }
        Ok(Err(e)) => {
            if is_stop {
                VIEWER_RETRY_STOP.store(true, Ordering::Release);
            }
            debug!("[PluginHost] {VIEWER_WATCHING_ACTION}: {e}");
        }
        Err(_) => {
            if is_stop {
                VIEWER_RETRY_STOP.store(true, Ordering::Release);
            }
            debug!("[PluginHost] {VIEWER_WATCHING_ACTION}: timed out after {}s", VIEWER_WATCHING_TIMEOUT.as_secs());
        }
    }
}

/// Pure: a flip is always told (a pause ends the hold with a message of its
/// own); the watch tick repeats only while something plays, or while a prior
/// stop-watching push failed/timed out and needs retry.
#[cfg(desktop)]
fn should_tell(tick: bool, playing: bool) -> bool {
    !tick || playing
}

#[cfg(desktop)]
fn should_tell_with_retry(tick: bool, playing: bool, retry_stop: bool) -> bool {
    should_tell(tick, playing) || (tick && retry_stop)
}

pub fn start_background_emitters(host: Arc<HostInner>) {
    #[cfg(desktop)]
    {
        let host = host.clone();
        tokio::spawn(async move {
            let mut tick = tokio::time::interval(Duration::from_secs(60));
            tick.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Delay);
            loop {
                tick.tick().await;
                if host.shutting_down.load(Ordering::SeqCst) {
                    break;
                }
                push_viewer_watching(&host.app, true).await;
            }
        });
    }

    // Watch tick: nominally every 60 seconds while anything subscribes.
    {
        let host = host.clone();
        tokio::spawn(async move {
            let mut tick = tokio::time::interval(Duration::from_secs(60));
            tick.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Delay);
            loop {
                tick.tick().await;
                if host.shutting_down.load(Ordering::SeqCst) {
                    break;
                }
                if !host.any_hook("on_watch_tick").await {
                    continue;
                }
                let active = host.active_channel.read().await.clone();
                // `credential_epoch` changes whenever the drops token is
                // replaced or removed; a plugin holding a copy asks again.
                let params = json!({
                    "active_channel_id": active.map(|c| c.channel_id),
                    "ts": chrono::Utc::now().to_rfc3339(),
                    "credential_epoch": crate::services::drops_auth_service::DropsAuthService::token_epoch(),
                });
                host.emit_event("on_watch_tick", params).await;
            }
        });
    }

    // Followed-live: refreshed every 2 minutes while anything subscribes.
    {
        let host = host.clone();
        tokio::spawn(async move {
            let mut tick = tokio::time::interval(Duration::from_secs(120));
            tick.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Delay);
            loop {
                tick.tick().await;
                if host.shutting_down.load(Ordering::SeqCst) {
                    break;
                }
                if !host.any_hook("on_followed_live").await {
                    continue;
                }
                match super::broker::fetch_followed_live(&host).await {
                    Ok(channels) => {
                        host.emit_event("on_followed_live", json!({ "channels": channels }))
                            .await;
                    }
                    Err(e) => {
                        debug!("[PluginHost] followed-live refresh failed: {e}");
                    }
                }
            }
        });
    }
}

#[cfg(all(test, desktop))]
mod tests {
    use super::*;

    #[test]
    fn a_pause_is_told_once_and_the_tick_stays_quiet_while_nothing_plays() {
        assert!(should_tell(false, false));
        assert!(should_tell(false, true));
        assert!(should_tell(true, true));
        assert!(!should_tell(true, false));
    }

    #[test]
    fn a_failed_stop_push_is_retried_on_the_next_watch_tick() {
        assert!(!should_tell_with_retry(true, false, false));
        assert!(should_tell_with_retry(true, false, true));
        assert!(should_tell_with_retry(false, false, false));
    }

    #[test]
    fn the_watch_tick_and_the_flips_use_the_action_never_the_settings_push() {
        let src = include_str!("events.rs").replace("\r\n", "\n");
        assert!(src.contains("const VIEWER_WATCHING_ACTION: &str = \"drops.viewer-watching\";"));
        assert!(src.contains("invoke_action(VIEWER_WATCHING_ACTION, args)"));
        assert!(src.contains("push_viewer_watching(&host.app, true)"));
        assert!(!include_str!("../models/drops.rs").contains("viewer_watching"));
    }
}
