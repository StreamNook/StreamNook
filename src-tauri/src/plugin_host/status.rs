//! What the app tells people about an installed plugin: on, starting,
//! restarting, or off and why. Rust decides this once; every surface shows it.

use serde::Serialize;
use serde_json::Value;
use std::collections::HashMap;

use super::registry::{InstalledPlugin, OffReason};

pub const SUMMARY_MAX_CHARS: usize = 80;

#[derive(Debug, Clone, Serialize, PartialEq)]
pub struct PluginStatus {
    pub state: String,
    pub retry_in_secs: Option<u64>,
    pub retry_at_ms: Option<i64>,
    pub reason: Option<OffReason>,
    pub summary: Option<String>,
    pub prompt: Option<Value>,
    pub ui_error: Option<String>,
}

pub struct StatusInputs<'a> {
    pub running: bool,
    pub retry_at_ms: Option<i64>,
    pub now_ms: i64,
    pub ui_error: Option<&'a str>,
    pub slots: Option<&'a HashMap<String, Value>>,
}

fn trimmed_summary(value: &Value) -> Option<String> {
    let text = value.get("summary")?.as_str()?.trim();
    if text.is_empty() {
        return None;
    }
    Some(text.chars().take(SUMMARY_MAX_CHARS).collect())
}

/// The first status slot the plugin declares (in declared order) whose value
/// carries a string `summary`.
fn summary_of(plugin: &InstalledPlugin, slots: Option<&HashMap<String, Value>>) -> Option<String> {
    let slots = slots?;
    plugin
        .granted
        .status
        .iter()
        .find_map(|slot| slots.get(slot).and_then(trimmed_summary))
}

fn prompt_of(plugin: &InstalledPlugin, slots: Option<&HashMap<String, Value>>) -> Option<Value> {
    let slots = slots?;
    plugin.granted.status.iter().find_map(|slot| {
        let prompt = slots.get(slot)?.get("prompt")?;
        let usable = prompt.get("title").and_then(|t| t.as_str()).is_some()
            && prompt.get("body").and_then(|b| b.as_str()).is_some();
        usable.then(|| prompt.clone())
    })
}

/// What a plugin's status slots currently show people: the one-line summary
/// and the prompt. A change in either is worth telling every window.
pub fn summary_and_prompt(
    plugin: &InstalledPlugin,
    slots: Option<&HashMap<String, Value>>,
) -> (Option<String>, Option<Value>) {
    (summary_of(plugin, slots), prompt_of(plugin, slots))
}

pub fn compute_status(plugin: &InstalledPlugin, inputs: &StatusInputs) -> PluginStatus {
    let ui_error = inputs.ui_error.map(str::to_string);
    if let Some(version) = plugin.needs_app() {
        return PluginStatus {
            state: "off".into(),
            retry_in_secs: None,
            retry_at_ms: None,
            reason: Some(OffReason::NeedsApp { version }),
            summary: None,
            prompt: None,
            ui_error,
        };
    }
    if !plugin.is_enabled() {
        let reason = match plugin.off_reason() {
            Some(OffReason::Crashed { at, crashes, detail, .. }) => OffReason::Crashed {
                at: *at,
                crashes: *crashes,
                detail: detail.clone(),
                retried: plugin.retried_at_launch(),
            },
            Some(other) => other.clone(),
            None => OffReason::Unknown,
        };
        return PluginStatus {
            state: "off".into(),
            retry_in_secs: None,
            retry_at_ms: None,
            reason: Some(reason),
            summary: None,
            prompt: None,
            ui_error,
        };
    }
    let (state, retry_in_secs, retry_at_ms) = if inputs.running {
        ("on", None, None)
    } else if let Some(at) = inputs.retry_at_ms {
        let secs = ((at - inputs.now_ms).max(0) as u64).div_ceil(1000);
        ("retrying", Some(secs), Some(at))
    } else {
        ("starting", None, None)
    };
    let live = state == "on";
    PluginStatus {
        state: state.into(),
        retry_in_secs,
        retry_at_ms,
        reason: None,
        summary: if live { summary_of(plugin, inputs.slots) } else { None },
        prompt: if live { prompt_of(plugin, inputs.slots) } else { None },
        ui_error,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::plugin_host::registry::Power;
    use serde_json::json;

    fn plugin(slots: &[&str]) -> InstalledPlugin {
        let mut p = InstalledPlugin::blank("a.b");
        p.granted.status = slots.iter().map(|s| s.to_string()).collect();
        p
    }

    fn inputs<'a>(running: bool, slots: Option<&'a HashMap<String, Value>>) -> StatusInputs<'a> {
        StatusInputs { running, retry_at_ms: None, now_ms: 1_000, ui_error: None, slots }
    }

    #[test]
    fn a_pre_existing_off_record_reads_unknown() {
        let status = compute_status(&plugin(&[]), &inputs(false, None));
        assert_eq!(status.state, "off");
        assert_eq!(status.reason, Some(OffReason::Unknown));
    }

    #[test]
    fn user_off_reads_you() {
        let mut p = plugin(&[]);
        p.set_power(Power::Off(OffReason::You));
        assert_eq!(compute_status(&p, &inputs(false, None)).reason, Some(OffReason::You));
    }

    #[test]
    fn a_crash_stop_carries_whether_the_launch_retry_was_used() {
        let mut p = plugin(&[]);
        p.set_power(Power::Off(OffReason::Crashed {
            at: 5,
            crashes: 4,
            detail: "boom".into(),
            retried: false,
        }));
        let fresh = compute_status(&p, &inputs(false, None));
        assert!(matches!(fresh.reason, Some(OffReason::Crashed { retried: false, crashes: 4, .. })));
        p.set_power(Power::RetryAtLaunch);
        p.set_power(Power::Off(OffReason::Crashed {
            at: 9,
            crashes: 4,
            detail: "again".into(),
            retried: false,
        }));
        let again = compute_status(&p, &inputs(false, None));
        assert!(matches!(again.reason, Some(OffReason::Crashed { retried: true, .. })));
    }

    #[test]
    fn host_min_above_app_reads_needs_app() {
        let mut p = plugin(&[]);
        p.host_min = Some("99.0.0".into());
        p.set_power(Power::On);
        let status = compute_status(&p, &inputs(true, None));
        assert_eq!(status.state, "off");
        assert_eq!(status.reason, Some(OffReason::NeedsApp { version: "99.0.0".into() }));
    }

    #[test]
    fn backoff_reads_retrying_with_the_exact_delay_never_starting() {
        let mut p = plugin(&[]);
        p.set_power(Power::On);
        let status = compute_status(
            &p,
            &StatusInputs { running: false, retry_at_ms: Some(26_000), now_ms: 1_000, ui_error: None, slots: None },
        );
        assert_eq!(status.state, "retrying");
        assert_eq!(status.retry_in_secs, Some(25));
        assert_eq!(compute_status(&p, &inputs(false, None)).state, "starting");
    }

    #[test]
    fn the_first_declared_slot_with_a_summary_wins_and_long_ones_are_cut() {
        let mut p = plugin(&["drops.status", "drops.other"]);
        p.set_power(Power::On);
        let mut slots = HashMap::new();
        slots.insert("drops.other".to_string(), json!({ "summary": "second" }));
        slots.insert("drops.status".to_string(), json!({ "summary": "x".repeat(200) }));
        let status = compute_status(&p, &inputs(true, Some(&slots)));
        assert_eq!(status.summary.as_deref().map(|s| s.chars().count()), Some(SUMMARY_MAX_CHARS));
        slots.insert("drops.status".to_string(), json!({ "summary": 5 }));
        assert_eq!(compute_status(&p, &inputs(true, Some(&slots))).summary.as_deref(), Some("second"));
    }

    #[test]
    fn a_plugin_without_a_summary_just_reads_on_and_a_stopped_one_has_none() {
        let mut p = plugin(&["drops.status"]);
        p.set_power(Power::On);
        let mut slots = HashMap::new();
        slots.insert("drops.status".to_string(), json!({ "summary": "Collecting" }));
        assert_eq!(compute_status(&p, &inputs(true, None)).summary, None);
        assert_eq!(compute_status(&p, &inputs(false, Some(&slots))).summary, None);
    }

    #[test]
    fn a_prompt_needs_a_title_and_a_body() {
        let mut p = plugin(&["playback.status"]);
        p.set_power(Power::On);
        let mut slots = HashMap::new();
        slots.insert("playback.status".to_string(), json!({ "prompt": { "title": "Paused" } }));
        assert!(compute_status(&p, &inputs(true, Some(&slots))).prompt.is_none());
        slots.insert(
            "playback.status".to_string(),
            json!({ "prompt": { "title": "Paused", "body": "Ads are off" } }),
        );
        assert!(compute_status(&p, &inputs(true, Some(&slots))).prompt.is_some());
    }
}
