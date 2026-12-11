use crate::models::settings::Settings;
use crate::rt::AppHandle;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Mutex, OnceLock};
use tauri::Emitter;

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct ChatProfileRuntimeState {
    pub effective_id: Option<String>,
    pub source: String,
    pub broadcast_active: bool,
}

struct InnerState {
    configured_active_id: Option<String>,
    auto_streaming_profile_id: Option<String>,
    valid_ids: Vec<String>,
    mute_by_id: HashMap<String, bool>,
    effective_id: Option<String>,
    source: &'static str,
    previous_id_before_auto: Option<String>,
    manual_override_while_live: bool,
    broadcast_active: bool,
}

impl Default for InnerState {
    fn default() -> Self {
        Self {
            configured_active_id: None,
            auto_streaming_profile_id: None,
            valid_ids: Vec::new(),
            mute_by_id: HashMap::new(),
            effective_id: None,
            source: "manual",
            previous_id_before_auto: None,
            manual_override_while_live: false,
            broadcast_active: false,
        }
    }
}

static STATE: OnceLock<Mutex<InnerState>> = OnceLock::new();
static APP: OnceLock<AppHandle> = OnceLock::new();
static WANTS_BROADCAST_WATCH: AtomicBool = AtomicBool::new(false);
static MUTE_HIGHLIGHT_SOUNDS: AtomicBool = AtomicBool::new(false);

fn state_lock() -> &'static Mutex<InnerState> {
    STATE.get_or_init(|| Mutex::new(InnerState::default()))
}

fn snapshot(s: &InnerState) -> ChatProfileRuntimeState {
    ChatProfileRuntimeState {
        effective_id: s.effective_id.clone(),
        source: s.source.to_string(),
        broadcast_active: s.broadcast_active,
    }
}

fn recompute_mute(s: &InnerState) {
    let muted = s
        .effective_id
        .as_deref()
        .and_then(|id| s.mute_by_id.get(id).copied())
        .unwrap_or(false);
    MUTE_HIGHLIGHT_SOUNDS.store(muted, Ordering::Release);
}

fn emit_if_changed(before: &ChatProfileRuntimeState, after: ChatProfileRuntimeState) {
    if before != &after {
        if let Some(app) = APP.get() {
            let _ = app.emit("chat-profile-changed", after);
        }
    }
}

pub struct ChatProfiles;

impl ChatProfiles {
    pub fn init(app: AppHandle) {
        let _ = APP.set(app);
    }

    pub fn wants_broadcast_watch() -> bool {
        WANTS_BROADCAST_WATCH.load(Ordering::Acquire)
    }

    pub fn should_mute_highlight_sounds() -> bool {
        MUTE_HIGHLIGHT_SOUNDS.load(Ordering::Acquire)
    }

    pub fn state() -> ChatProfileRuntimeState {
        let guard = state_lock().lock().unwrap_or_else(|e| e.into_inner());
        snapshot(&guard)
    }

    pub fn refresh(settings: &Settings) {
        let (before, after, watch_flipped) = {
            let mut s = state_lock().lock().unwrap_or_else(|e| e.into_inner());
            let before = snapshot(&s);

            s.valid_ids = settings
                .chat_profiles
                .profiles
                .iter()
                .map(|p| p.id.clone())
                .collect();
            s.mute_by_id = settings
                .chat_profiles
                .profiles
                .iter()
                .map(|p| {
                    (
                        p.id.clone(),
                        p.overrides.mute_highlight_sounds == Some(true),
                    )
                })
                .collect();

            let configured_active = settings
                .chat_profiles
                .active_id
                .clone()
                .filter(|id| s.valid_ids.contains(id));
            let auto_id = settings
                .chat_profiles
                .auto_streaming_profile_id
                .clone()
                .filter(|id| s.valid_ids.contains(id));

            let configured_changed = configured_active != s.configured_active_id;
            s.configured_active_id = configured_active.clone();
            s.auto_streaming_profile_id = auto_id.clone();

            let wants_watch = auto_id.is_some();
            let watch_flipped =
                WANTS_BROADCAST_WATCH.swap(wants_watch, Ordering::AcqRel) != wants_watch;

            let live = crate::services::streamer_mode::StreamerMode::is_broadcast_active();
            s.broadcast_active = live;

            if let Some(ref prev) = s.previous_id_before_auto {
                if !s.valid_ids.contains(prev) {
                    s.previous_id_before_auto = None;
                }
            }

            if s.source == "auto" {
                if auto_id.is_none() {
                    s.effective_id = s
                        .previous_id_before_auto
                        .take()
                        .filter(|id| s.valid_ids.contains(id));
                    s.source = "manual";
                } else if configured_changed {
                    s.effective_id = configured_active;
                    s.source = "manual";
                    s.previous_id_before_auto = None;
                    s.manual_override_while_live = live;
                } else if s.effective_id != auto_id {
                    s.effective_id = auto_id;
                }
            } else if live && auto_id.is_some() && !s.manual_override_while_live {
                s.previous_id_before_auto = configured_active;
                s.effective_id = auto_id;
                s.source = "auto";
            } else {
                s.effective_id = configured_active;
            }

            recompute_mute(&s);
            let after = snapshot(&s);
            (before, after, watch_flipped)
        };

        if watch_flipped {
            crate::services::streamer_mode::StreamerMode::wake_detector();
        }
        emit_if_changed(&before, after);
    }

    pub fn on_broadcast_active_change(active: bool) {
        let (before, after) = {
            let mut s = state_lock().lock().unwrap_or_else(|e| e.into_inner());
            let before = snapshot(&s);
            s.broadcast_active = active;

            if active {
                if s.source == "auto" {
                    let after = snapshot(&s);
                    drop(s);
                    emit_if_changed(&before, after);
                    return;
                }
                if !s.manual_override_while_live {
                    if let Some(pid) = s
                        .auto_streaming_profile_id
                        .clone()
                        .filter(|id| s.valid_ids.contains(id))
                    {
                        s.previous_id_before_auto = s.effective_id.clone();
                        s.effective_id = Some(pid);
                        s.source = "auto";
                        s.manual_override_while_live = false;
                    }
                }
            } else if s.source == "auto" {
                s.effective_id = s
                    .previous_id_before_auto
                    .take()
                    .filter(|id| s.valid_ids.contains(id));
                s.source = "manual";
            } else if s.manual_override_while_live {
                s.manual_override_while_live = false;
            }

            recompute_mute(&s);
            let after = snapshot(&s);
            (before, after)
        };

        emit_if_changed(&before, after);
    }

    pub fn apply_manual_selection(
        profile_id: Option<String>,
        settings: &Settings,
    ) -> ChatProfileRuntimeState {
        let (before, after) = {
            let mut s = state_lock().lock().unwrap_or_else(|e| e.into_inner());
            let before = snapshot(&s);

            s.valid_ids = settings
                .chat_profiles
                .profiles
                .iter()
                .map(|p| p.id.clone())
                .collect();
            s.mute_by_id = settings
                .chat_profiles
                .profiles
                .iter()
                .map(|p| {
                    (
                        p.id.clone(),
                        p.overrides.mute_highlight_sounds == Some(true),
                    )
                })
                .collect();

            let valid_pick = profile_id.filter(|id| s.valid_ids.contains(id));
            let live = crate::services::streamer_mode::StreamerMode::is_broadcast_active();
            s.broadcast_active = live;
            s.configured_active_id = valid_pick.clone();
            s.effective_id = valid_pick;
            s.source = "manual";
            s.previous_id_before_auto = None;
            s.manual_override_while_live = live;

            recompute_mute(&s);
            let after = snapshot(&s);
            (before, after)
        };

        emit_if_changed(&before, after.clone());
        after
    }

    #[cfg(test)]
    pub(crate) fn reset_for_test() {
        let mut s = state_lock().lock().unwrap_or_else(|e| e.into_inner());
        *s = InnerState::default();
        WANTS_BROADCAST_WATCH.store(false, Ordering::Release);
        MUTE_HIGHLIGHT_SOUNDS.store(false, Ordering::Release);
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::commands::settings_fields::get_settings_view_from;
    use crate::models::settings::{
        default_chat_profiles, ChatProfile, ChatProfileOverrides, ChatProfilesSettings, Settings,
    };
    use crate::services::streamer_mode::StreamerMode;
    use serde_json::json;

    fn reset_all() {
        StreamerMode::reset_for_test();
        ChatProfiles::reset_for_test();
    }

    struct ResetGuard;

    impl Drop for ResetGuard {
        fn drop(&mut self) {
            reset_all();
        }
    }

    #[test]
    fn default_seeding_and_legacy_json_zero_diffs() {
        let defaults = ChatProfilesSettings::default();
        assert_eq!(defaults.active_id, None);
        assert_eq!(defaults.auto_streaming_profile_id, None);
        let ids: Vec<&str> = defaults.profiles.iter().map(|p| p.id.as_str()).collect();
        assert_eq!(ids, vec!["watching", "streaming", "modding", "fast"]);

        let mut legacy = serde_json::to_value(Settings::default()).unwrap();
        legacy.as_object_mut().unwrap().remove("chat_profiles");
        let parsed: Settings = serde_json::from_value(legacy).unwrap();
        assert_eq!(parsed.chat_profiles, ChatProfilesSettings::default());

        let view = get_settings_view_from(serde_json::to_value(&parsed).unwrap());
        let profile_diffs: Vec<&String> = view
            .changed
            .iter()
            .filter(|p| p.starts_with("chat_profiles"))
            .collect();
        assert!(
            profile_diffs.is_empty(),
            "legacy JSON must produce zero chat_profiles.* diffs, got {profile_diffs:?}"
        );
        assert!(
            !crate::commands::settings::NON_PORTABLE_KEYS.contains(&"chat_profiles"),
            "chat_profiles must stay portable in backups"
        );
    }

    #[test]
    fn lenient_deserialization_handles_nulls_floats_and_malformed_entries() {
        let mut base = serde_json::to_value(Settings::default()).unwrap();

        base["chat_profiles"] = json!(null);
        let s: Settings = serde_json::from_value(base.clone()).unwrap();
        assert_eq!(s.chat_profiles, ChatProfilesSettings::default());

        base["chat_profiles"] = json!({
            "active_id": null,
            "auto_streaming_profile_id": "   ",
            "profiles": [
                "not-an-object",
                123,
                { "id": "", "name": "Missing Id" },
                { "id": "missing-name", "name": "  " },
                {
                    "id": "custom1",
                    "name": "Custom",
                    "icon": "star",
                    "overrides": {
                        "font_size": 16.4,
                        "message_spacing": 99.7,
                        "highlight_display_style": "solid",
                        "hidden_provider_events": ["sub", 42, "raid"],
                        "show_badges": "bad-bool"
                    }
                },
                {
                    "id": "clamped",
                    "name": "Clamped",
                    "overrides": {
                        "font_size": 4.2,
                        "message_spacing": -3.5,
                        "highlight_display_style": "unknown-style",
                        "hidden_provider_events": null
                    }
                }
            ]
        });
        let s: Settings = serde_json::from_value(base).unwrap();
        assert_eq!(s.chat_profiles.active_id, None);
        assert_eq!(s.chat_profiles.auto_streaming_profile_id, None);
        assert_eq!(s.chat_profiles.profiles.len(), 2);

        let custom = &s.chat_profiles.profiles[0];
        assert_eq!(custom.overrides.font_size, Some(16));
        assert_eq!(custom.overrides.message_spacing, Some(24));
        assert_eq!(
            custom.overrides.highlight_display_style.as_deref(),
            Some("solid")
        );
        assert_eq!(
            custom.overrides.hidden_provider_events,
            Some(vec!["sub".to_string(), "raid".to_string()])
        );
        assert_eq!(custom.overrides.show_badges, None);

        let clamped = &s.chat_profiles.profiles[1];
        assert_eq!(clamped.overrides.font_size, Some(10));
        assert_eq!(clamped.overrides.message_spacing, Some(0));
        assert_eq!(clamped.overrides.highlight_display_style, None);
        assert_eq!(clamped.overrides.hidden_provider_events, None);
    }

    #[test]
    fn decoupled_obs_auto_switch_works_when_streamer_mode_is_off() {
        let _sm_guard = crate::services::streamer_mode::TEST_LOCK
            .lock()
            .unwrap_or_else(|e| e.into_inner());
        let _reset = ResetGuard;
        reset_all();

        let mut settings = Settings::default();
        settings
            .extra
            .insert("streamer_mode".to_string(), json!({ "mode": "off" }));
        settings.chat_profiles.active_id = Some("watching".to_string());
        settings.chat_profiles.auto_streaming_profile_id = Some("streaming".to_string());

        StreamerMode::refresh(&settings);
        ChatProfiles::refresh(&settings);
        assert!(ChatProfiles::wants_broadcast_watch());
        assert!(!StreamerMode::is_active());
        assert_eq!(
            ChatProfiles::state().effective_id.as_deref(),
            Some("watching")
        );
        assert!(!ChatProfiles::should_mute_highlight_sounds());

        StreamerMode::set_broadcast_detected_for_test(true);
        assert!(
            !StreamerMode::is_active(),
            "StreamerMode privacy must remain off"
        );
        assert!(StreamerMode::is_broadcast_active());
        let st = ChatProfiles::state();
        assert_eq!(st.effective_id.as_deref(), Some("streaming"));
        assert_eq!(st.source, "auto");
        assert!(st.broadcast_active);
        assert!(ChatProfiles::should_mute_highlight_sounds());

        StreamerMode::set_broadcast_detected_for_test(false);
        let st = ChatProfiles::state();
        assert_eq!(st.effective_id.as_deref(), Some("watching"));
        assert_eq!(st.source, "manual");
        assert!(!st.broadcast_active);
        assert!(!ChatProfiles::should_mute_highlight_sounds());
    }

    #[test]
    fn manual_override_while_live_including_default_none_to_none_is_preserved() {
        let _sm_guard = crate::services::streamer_mode::TEST_LOCK
            .lock()
            .unwrap_or_else(|e| e.into_inner());
        let _reset = ResetGuard;
        reset_all();

        let mut settings = Settings::default();
        settings.chat_profiles.active_id = None;
        settings.chat_profiles.auto_streaming_profile_id = Some("streaming".to_string());

        StreamerMode::refresh(&settings);
        ChatProfiles::refresh(&settings);
        StreamerMode::set_broadcast_detected_for_test(true);
        assert_eq!(
            ChatProfiles::state().effective_id.as_deref(),
            Some("streaming")
        );
        assert_eq!(ChatProfiles::state().source, "auto");

        let next = ChatProfiles::apply_manual_selection(None, &settings);
        assert_eq!(next.effective_id, None);
        assert_eq!(next.source, "manual");
        assert!(next.broadcast_active);
        assert!(!ChatProfiles::should_mute_highlight_sounds());

        ChatProfiles::refresh(&settings);
        assert_eq!(
            ChatProfiles::state().effective_id,
            None,
            "refresh while live must not undo manual Default override"
        );

        StreamerMode::set_broadcast_detected_for_test(false);
        assert_eq!(ChatProfiles::state().effective_id, None);
        assert_eq!(ChatProfiles::state().source, "manual");

        StreamerMode::set_broadcast_detected_for_test(true);
        assert_eq!(
            ChatProfiles::state().effective_id.as_deref(),
            Some("streaming"),
            "next broadcast session resumes auto-switch"
        );
        assert_eq!(ChatProfiles::state().source, "auto");
    }

    #[test]
    fn cold_boot_mode_on_double_transition_preserves_previous_profile() {
        let _sm_guard = crate::services::streamer_mode::TEST_LOCK
            .lock()
            .unwrap_or_else(|e| e.into_inner());
        let _reset = ResetGuard;
        reset_all();

        let mut settings = Settings::default();
        settings
            .extra
            .insert("streamer_mode".to_string(), json!({ "mode": "on" }));
        settings.chat_profiles.active_id = Some("watching".to_string());
        settings.chat_profiles.auto_streaming_profile_id = Some("streaming".to_string());

        StreamerMode::refresh(&settings);
        ChatProfiles::refresh(&settings);
        assert_eq!(
            ChatProfiles::state().effective_id.as_deref(),
            Some("streaming")
        );
        assert_eq!(ChatProfiles::state().source, "auto");

        ChatProfiles::on_broadcast_active_change(true);
        assert_eq!(
            ChatProfiles::state().effective_id.as_deref(),
            Some("streaming")
        );
        assert_eq!(ChatProfiles::state().source, "auto");

        ChatProfiles::on_broadcast_active_change(false);
        assert_eq!(
            ChatProfiles::state().effective_id.as_deref(),
            Some("watching"),
            "double false->true transition must not overwrite previous_id_before_auto"
        );
        assert_eq!(ChatProfiles::state().source, "manual");
    }

    #[test]
    fn clearing_auto_profile_while_live_restores_previous_profile() {
        let _sm_guard = crate::services::streamer_mode::TEST_LOCK
            .lock()
            .unwrap_or_else(|e| e.into_inner());
        let _reset = ResetGuard;
        reset_all();

        let mut settings = Settings::default();
        settings.chat_profiles.active_id = Some("modding".to_string());
        settings.chat_profiles.auto_streaming_profile_id = Some("streaming".to_string());
        StreamerMode::refresh(&settings);
        ChatProfiles::refresh(&settings);
        StreamerMode::set_broadcast_detected_for_test(true);
        assert_eq!(
            ChatProfiles::state().effective_id.as_deref(),
            Some("streaming")
        );

        settings.chat_profiles.auto_streaming_profile_id = None;
        ChatProfiles::refresh(&settings);
        assert!(!ChatProfiles::wants_broadcast_watch());
        assert_eq!(
            ChatProfiles::state().effective_id.as_deref(),
            Some("modding")
        );
        assert_eq!(ChatProfiles::state().source, "manual");
    }

    #[test]
    fn cold_boot_apply_loaded_settings_and_after_settings_change_wire_chat_profiles() {
        let lib_rs = include_str!("../lib.rs");
        let apply_start = lib_rs
            .find("fn apply_loaded_settings(")
            .expect("apply_loaded_settings present");
        let apply_end = lib_rs[apply_start..]
            .find("\n}")
            .expect("apply_loaded_settings closes");
        let apply_body = &lib_rs[apply_start..apply_start + apply_end];
        let sm_pos = apply_body
            .find("StreamerMode::refresh(settings)")
            .expect("StreamerMode::refresh in apply_loaded_settings");
        let cp_pos = apply_body
            .find("ChatProfiles::refresh(settings)")
            .expect("ChatProfiles::refresh in apply_loaded_settings");
        let mp_pos = apply_body
            .find("mention_ping::refresh(settings)")
            .expect("mention_ping::refresh in apply_loaded_settings");
        assert!(sm_pos < cp_pos && cp_pos < mp_pos);

        let cp_init = lib_rs
            .find("ChatProfiles::init(app_handle.clone())")
            .expect("ChatProfiles::init in lib.rs");
        let sm_init = lib_rs
            .find("StreamerMode::init(app_handle.clone())")
            .expect("StreamerMode::init in lib.rs");
        assert!(
            cp_init < sm_init,
            "ChatProfiles::init must precede StreamerMode::init"
        );

        let settings_cmd = include_str!("../commands/settings.rs");
        let after_start = settings_cmd
            .find("fn after_settings_change(")
            .expect("after_settings_change present");
        let after_end = settings_cmd[after_start..]
            .find("\n}")
            .expect("after_settings_change closes");
        let after_body = &settings_cmd[after_start..after_start + after_end];
        let after_sm = after_body
            .find("StreamerMode::refresh(settings)")
            .expect("StreamerMode::refresh in after_settings_change");
        let after_cp = after_body
            .find("ChatProfiles::refresh(settings)")
            .expect("ChatProfiles::refresh in after_settings_change");
        let after_mp = after_body
            .find("mention_ping::refresh(settings)")
            .expect("mention_ping::refresh in after_settings_change");
        assert!(after_sm < after_cp && after_cp < after_mp);

        let mention_ping = include_str!("mention_ping.rs");
        let mute_checks = mention_ping
            .matches("ChatProfiles::should_mute_highlight_sounds()")
            .count();
        assert!(
            mute_checks >= 2,
            "mention_ping must check ChatProfiles::should_mute_highlight_sounds() in both on_live_verdict and on_live_message"
        );
    }

    #[test]
    fn custom_profile_overrides_mute_highlight_sounds() {
        let _sm_guard = crate::services::streamer_mode::TEST_LOCK
            .lock()
            .unwrap_or_else(|e| e.into_inner());
        let _reset = ResetGuard;
        reset_all();

        let mut settings = Settings::default();
        let mut profiles = default_chat_profiles();
        profiles.push(ChatProfile {
            id: "focus".to_string(),
            name: "Focus".to_string(),
            icon: "sparkle".to_string(),
            color: Some("#7fe7ff".to_string()),
            builtin: false,
            overrides: ChatProfileOverrides {
                mute_highlight_sounds: Some(true),
                ..ChatProfileOverrides::default()
            },
        });
        settings.chat_profiles.profiles = profiles;
        settings.chat_profiles.active_id = Some("focus".to_string());
        ChatProfiles::refresh(&settings);
        assert!(ChatProfiles::should_mute_highlight_sounds());

        settings.chat_profiles.active_id = Some("watching".to_string());
        ChatProfiles::refresh(&settings);
        assert!(!ChatProfiles::should_mute_highlight_sounds());
    }
}
