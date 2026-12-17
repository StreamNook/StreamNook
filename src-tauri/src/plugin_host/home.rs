//! Where an installed plugin lives in the app: the host slots that own a
//! plugin's controls, the place each is shown to people, and the inference for
//! plugins that predate the manifest `home` field.

use super::registry::GrantedCaps;
use crate::services::i18n::t;

pub const DROPS_SETTINGS: &str = "drops.settings";
pub const INTEGRATIONS_SETTINGS: &str = "integrations.settings";

/// `(slot id, place key)`. The only table of homes: the host never names a plugin.
pub const HOME_PLACES: &[(&str, &str)] = &[
    (DROPS_SETTINGS, "settings-section-drops"),
    (INTEGRATIONS_SETTINGS, "settings-page-integrations"),
];

pub fn place_of(slot: &str) -> Option<String> {
    match slot {
        DROPS_SETTINGS => Some(t("settings-section-drops")),
        INTEGRATIONS_SETTINGS => Some(t("settings-page-integrations")),
        _ => None,
    }
}

/// The home implied by the hook namespaces a plugin was granted: any action,
/// status or provides id under `drops.` means the Drops settings tab, under
/// `playback.` the Integrations tab. Keys on hook names, never on plugin ids.
pub fn infer(granted: &GrantedCaps) -> Option<&'static str> {
    let hooks = || {
        granted
            .actions
            .iter()
            .chain(&granted.status)
            .chain(&granted.provides)
    };
    if hooks().any(|h| h.starts_with("drops.")) {
        return Some(DROPS_SETTINGS);
    }
    if hooks().any(|h| h.starts_with("playback.")) {
        return Some(INTEGRATIONS_SETTINGS);
    }
    None
}

/// The slot a plugin lives at: its declared `home` when the host knows it,
/// nothing when it names a slot this app does not own, the inference when it
/// declares none.
pub fn resolve(declared: Option<&str>, granted: &GrantedCaps) -> Option<&'static str> {
    match declared {
        Some(slot) => HOME_PLACES.iter().find(|(s, _)| *s == slot).map(|(s, _)| *s),
        None => infer(granted),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn granted(actions: &[&str], status: &[&str], provides: &[&str]) -> GrantedCaps {
        GrantedCaps {
            actions: actions.iter().map(|s| s.to_string()).collect(),
            status: status.iter().map(|s| s.to_string()).collect(),
            provides: provides.iter().map(|s| s.to_string()).collect(),
            ..GrantedCaps::default()
        }
    }

    #[test]
    fn home_inferred_from_hook_namespaces() {
        assert_eq!(infer(&granted(&["drops.run"], &[], &[])), Some(DROPS_SETTINGS));
        assert_eq!(infer(&granted(&[], &["drops.status"], &[])), Some(DROPS_SETTINGS));
        assert_eq!(infer(&granted(&["playback.resolve"], &[], &[])), Some(INTEGRATIONS_SETTINGS));
        assert_eq!(infer(&granted(&["lists.open"], &[], &[])), None);
    }

    #[test]
    fn explicit_home_wins() {
        let g = granted(&["drops.run"], &[], &[]);
        assert_eq!(resolve(Some(INTEGRATIONS_SETTINGS), &g), Some(INTEGRATIONS_SETTINGS));
        assert_eq!(resolve(None, &g), Some(DROPS_SETTINGS));
    }

    #[test]
    fn an_unknown_slot_from_a_newer_manifest_is_no_home() {
        let g = granted(&["drops.run"], &[], &[]);
        assert_eq!(resolve(Some("future.slot"), &g), None);
    }

    #[test]
    fn every_home_has_a_place_name() {
        for (slot, _) in HOME_PLACES {
            assert!(place_of(slot).is_some_and(|p| !p.is_empty()));
        }
    }
}
