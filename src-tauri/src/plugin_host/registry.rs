//! Persisted plugin registry: installed plugins, granted capabilities,
//! credential consent state, sources, and pinned author keys.
//! Stored at <app data>/plugins/registry.json.

use anyhow::{anyhow, Result};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::time::Duration;

use crate::services::cache_service;
use crate::services::i18n::t_args;
use sn_i18n::FluentValue;

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct Registry {
    #[serde(default)]
    pub plugins: Vec<InstalledPlugin>,
    #[serde(default)]
    pub sources: Vec<SourceEntry>,
    /// Trust-on-first-use pinned author keys: author handle -> minisign public key.
    #[serde(default)]
    pub author_keys: HashMap<String, String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct InstalledPlugin {
    pub id: String,
    pub name: String,
    pub version: String,
    pub author: String,
    pub tier: String,
    pub description: String,
    #[serde(default)]
    pub homepage: Option<String>,
    enabled: bool,
    #[serde(default)]
    off_reason: Option<OffReason>,
    #[serde(default)]
    retried_at_launch: bool,
    #[serde(default)]
    pub host_min: Option<String>,
    #[serde(default)]
    pub home: Option<String>,
    #[serde(default)]
    pub keywords: Vec<String>,
    /// Source index URL, or "local-dev" for a folder install.
    pub source: String,
    /// Runtime kind: "process" (separate executable) or "ui" (in-app module).
    #[serde(default = "default_kind")]
    pub kind: String,
    /// Absolute directory the plugin runs from (contains plugin.toml and the entry).
    pub dir: String,
    pub entry: String,
    /// Optional in-app UI module for a process plugin (hybrid: sidecar + UI).
    #[serde(default)]
    pub ui_entry: Option<String>,
    #[serde(default)]
    pub args: Vec<String>,
    pub granted: GrantedCaps,
    /// Per credential kind: "ask" (default), "always", or "revoked".
    #[serde(default)]
    pub credential_consent: HashMap<String, String>,
}

fn default_kind() -> String {
    "process".to_string()
}

/// Why an installed plugin is not running. Written together with `enabled`
/// by `InstalledPlugin::set_power`, so an off plugin always says why.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum OffReason {
    You,
    Crashed {
        at: i64,
        crashes: u32,
        detail: String,
        #[serde(default)]
        retried: bool,
    },
    NeedsApp { version: String },
    Permission { what: String },
    Unknown,
}

/// The one way a plugin's on or off state changes.
#[derive(Debug, Clone, PartialEq)]
pub enum Power {
    On,
    /// The single automatic try at launch for a crash-stopped plugin.
    RetryAtLaunch,
    Off(OffReason),
}

impl InstalledPlugin {
    /// An off record with nothing filled in; install code and test fixtures
    /// start here and set the public fields they need.
    pub fn blank(id: &str) -> Self {
        Self {
            id: id.to_string(),
            name: id.to_string(),
            version: "0.0.0".to_string(),
            author: String::new(),
            tier: "A".to_string(),
            description: String::new(),
            homepage: None,
            enabled: false,
            off_reason: None,
            retried_at_launch: false,
            host_min: None,
            home: None,
            keywords: Vec::new(),
            source: String::new(),
            kind: default_kind(),
            dir: String::new(),
            entry: String::new(),
            ui_entry: None,
            args: Vec::new(),
            granted: GrantedCaps::default(),
            credential_consent: HashMap::new(),
        }
    }

    pub fn is_enabled(&self) -> bool {
        self.enabled
    }

    pub fn off_reason(&self) -> Option<&OffReason> {
        self.off_reason.as_ref()
    }

    pub fn retried_at_launch(&self) -> bool {
        self.retried_at_launch
    }

    pub fn set_power(&mut self, power: Power) {
        match power {
            Power::On => {
                self.enabled = true;
                self.off_reason = None;
                self.retried_at_launch = false;
            }
            Power::RetryAtLaunch => {
                self.enabled = true;
                self.off_reason = None;
                self.retried_at_launch = true;
            }
            Power::Off(reason) => {
                self.enabled = false;
                self.off_reason = Some(reason);
            }
        }
    }

    /// Carries what the viewer decided into an updated record: on or off, why,
    /// and whether the launch retry was used.
    pub fn carry_power_from(&mut self, installed: &InstalledPlugin) {
        self.enabled = installed.enabled;
        self.off_reason = installed.off_reason.clone();
        self.retried_at_launch = installed.retried_at_launch;
    }

    /// An update installed over a crash-stopped plugin is the likely fix, so
    /// it comes back on.
    pub fn turn_on_if_crashed(&mut self) -> bool {
        if !self.enabled && matches!(self.off_reason, Some(OffReason::Crashed { .. })) {
            self.set_power(Power::On);
            return true;
        }
        false
    }

    /// Off because of a crash, with the one launch retry still unused.
    pub fn wants_launch_retry(&self) -> bool {
        !self.enabled
            && matches!(self.off_reason, Some(OffReason::Crashed { .. }))
            && !self.retried_at_launch
    }

    /// The version the running app must reach before this plugin may run.
    /// Computed every time, never persisted, so an app downgrade is covered.
    pub fn needs_app(&self) -> Option<String> {
        self.needs_app_at(env!("CARGO_PKG_VERSION"))
    }

    pub fn needs_app_at(&self, host_version: &str) -> Option<String> {
        let min = self.host_min.as_deref()?;
        let min_v = semver::Version::parse(min).ok()?;
        let host_v = semver::Version::parse(host_version).ok()?;
        (host_v < min_v).then(|| min.to_string())
    }

    /// Whether a supervisor may start this plugin right now.
    pub fn may_run(&self) -> bool {
        self.enabled && self.needs_app().is_none()
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct GrantedCaps {
    #[serde(default)]
    pub events: Vec<String>,
    #[serde(default)]
    pub host_methods: Vec<String>,
    #[serde(default)]
    pub credentials: Vec<String>,
    #[serde(default)]
    pub network: String,
    #[serde(default)]
    pub ui: Vec<String>,
    /// Named hooks the plugin fills (actions it handles, status slots it
    /// pushes, feature flags it provides). The host routes generically by
    /// these names and never references a specific plugin.
    #[serde(default)]
    pub actions: Vec<String>,
    #[serde(default)]
    pub status: Vec<String>,
    #[serde(default)]
    pub provides: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SourceEntry {
    pub url: String,
    pub name: String,
    pub operator: String,
    pub operator_pubkey: String,
    pub official: bool,
}

pub fn plugins_dir() -> Result<PathBuf> {
    let dir = cache_service::get_app_data_dir()
        .map_err(|e| {
            anyhow!(
                "{}",
                t_args(
                    "rs-plugin-registry-app-data-unavailable",
                    &[("error", FluentValue::from(e.to_string()))],
                )
            )
        })?
        .join("plugins");
    std::fs::create_dir_all(&dir)?;
    Ok(dir)
}

pub fn plugin_state_dir(plugin_id: &str) -> Result<PathBuf> {
    let dir = plugins_dir()?.join(plugin_id);
    std::fs::create_dir_all(&dir)?;
    Ok(dir)
}

/// Scratch directory a plugin may persist its own state in (handed over in
/// the initialize handshake).
pub fn plugin_data_dir(plugin_id: &str) -> Result<PathBuf> {
    let dir = plugin_state_dir(plugin_id)?.join("data");
    std::fs::create_dir_all(&dir)?;
    Ok(dir)
}

fn registry_path() -> Result<PathBuf> {
    Ok(plugins_dir()?.join("registry.json"))
}

pub fn load() -> Result<Registry> {
    let path = registry_path()?;
    let registry: Registry = if path.exists() {
        let json = std::fs::read_to_string(&path)?;
        serde_json::from_str(&json)?
    } else {
        Registry::default()
    };
    // Whether a drops-automation provider is installed and allowed decides if
    // the app may keep running with no window.
    #[cfg(desktop)]
    crate::services::background_mode::note_registry(&registry);
    Ok(registry)
}

/// Renames after a Windows sharing violation are retried this many times.
const RENAME_RETRIES: u32 = 5;

/// A rename that failed because something (a scanner, an indexer) briefly
/// holds the target open.
fn is_sharing_error(e: &std::io::Error) -> bool {
    e.kind() == std::io::ErrorKind::PermissionDenied || matches!(e.raw_os_error(), Some(5 | 32 | 33))
}

fn rename_with_retries(from: &Path, to: &Path) -> std::io::Result<()> {
    let mut attempt = 0;
    loop {
        match std::fs::rename(from, to) {
            Ok(()) => return Ok(()),
            Err(e) if attempt < RENAME_RETRIES && is_sharing_error(&e) => {
                attempt += 1;
                std::thread::sleep(Duration::from_millis(50));
            }
            Err(e) => return Err(e),
        }
    }
}

/// Every registry writer goes through here. The file is written beside the
/// registry and renamed over it, so a crash or a reader never sees half a
/// file.
pub fn save(registry: &Registry) -> Result<()> {
    let path = registry_path()?;
    let json = serde_json::to_string_pretty(registry)?;
    let mut tmp_name = path.as_os_str().to_owned();
    tmp_name.push(".tmp");
    let tmp = PathBuf::from(tmp_name);
    std::fs::write(&tmp, json)?;
    if let Err(e) = rename_with_retries(&tmp, &path) {
        let _ = std::fs::remove_file(&tmp);
        return Err(e.into());
    }
    #[cfg(desktop)]
    crate::services::background_mode::note_registry(registry);
    Ok(())
}

fn rotated(path: &Path) -> PathBuf {
    let mut name = path.as_os_str().to_owned();
    name.push(".1");
    PathBuf::from(name)
}

/// Appends `line` to the log at `path`. Past `max_bytes` the file is first
/// moved to `<name>.1` (one old file kept), so a log never fills the disk.
pub fn append_rotating(path: &Path, line: &str, max_bytes: u64) {
    if std::fs::metadata(path).is_ok_and(|m| m.len() > max_bytes) {
        let _ = std::fs::rename(path, rotated(path));
    }
    let _ = std::fs::OpenOptions::new()
        .create(true)
        .append(true)
        .open(path)
        .and_then(|mut f| std::io::Write::write_all(&mut f, line.as_bytes()));
}

const AUDIT_FILE: &str = "audit.log";
/// Many thousands of handovers, and small enough to show whole.
const AUDIT_MAX_BYTES: u64 = 1024 * 1024;

/// Appends a line to the plugin's local audit log (credential handovers).
pub fn audit_append(plugin_id: &str, line: &str) {
    if let Ok(dir) = plugin_state_dir(plugin_id) {
        let stamped = format!("{} {}\n", chrono::Utc::now().to_rfc3339(), line);
        append_rotating(&dir.join(AUDIT_FILE), &stamped, AUDIT_MAX_BYTES);
    }
}

/// The audit log, oldest line first, the file rotated out before it included.
pub fn audit_read(plugin_id: &str) -> Vec<String> {
    plugin_state_dir(plugin_id).map(|dir| read_rotated(&dir.join(AUDIT_FILE))).unwrap_or_default()
}

fn read_rotated(path: &Path) -> Vec<String> {
    [rotated(path), path.to_path_buf()]
        .iter()
        .filter_map(|p| std::fs::read_to_string(p).ok())
        .flat_map(|text| text.lines().map(str::to_string).collect::<Vec<_>>())
        .collect()
}

/// Persisted panel state for a plugin (schema registered over RPC plus values).
pub fn panel_schema_path(plugin_id: &str) -> Result<PathBuf> {
    Ok(plugin_state_dir(plugin_id)?.join("panel.json"))
}

/// Read-only check for whether a plugin has a persisted panel schema, avoiding
/// `create_dir_all` calls when listing installed plugins.
pub fn panel_schema_exists(plugin_id: &str) -> bool {
    cache_service::get_app_data_dir()
        .map(|d| d.join("plugins").join(plugin_id).join("panel.json").exists())
        .unwrap_or(false)
}

/// Whether an uninstall would remove saved data of the plugin's own: a
/// non-empty `data/` folder or saved panel values. Read-only, nothing is created.
pub fn data_has_content(plugin_id: &str) -> bool {
    let Ok(root) = cache_service::get_app_data_dir() else {
        return false;
    };
    let dir = root.join("plugins").join(plugin_id);
    let data_filled = std::fs::read_dir(dir.join("data"))
        .map(|mut entries| entries.next().is_some())
        .unwrap_or(false);
    data_filled || dir.join("panel_values.json").exists()
}

pub fn panel_values_path(plugin_id: &str) -> Result<PathBuf> {
    Ok(plugin_state_dir(plugin_id)?.join("panel_values.json"))
}

pub fn read_json_file(path: &PathBuf) -> Option<serde_json::Value> {
    std::fs::read_to_string(path)
        .ok()
        .and_then(|t| serde_json::from_str(&t).ok())
}

pub fn write_json_file(path: &PathBuf, value: &serde_json::Value) -> Result<()> {
    std::fs::write(path, serde_json::to_string_pretty(value)?)?;
    Ok(())
}

#[cfg(test)]
mod rotation_tests {
    use super::*;

    #[test]
    fn a_full_log_rotates_once_and_the_newest_lines_read_last() {
        let dir = std::env::temp_dir().join(format!("sn-audit-{}", uuid::Uuid::new_v4()));
        std::fs::create_dir_all(&dir).unwrap();
        let path = dir.join(AUDIT_FILE);
        for i in 0..1_000 {
            append_rotating(&path, &format!("line {i}\n"), 500);
        }
        let size = |p: &Path| std::fs::metadata(p).unwrap().len();
        assert!(size(&path) <= 520 && size(&rotated(&path)) <= 520);
        assert_eq!(std::fs::read_dir(&dir).unwrap().count(), 2, "one old file");
        let lines = read_rotated(&path);
        assert_eq!(lines.last().map(String::as_str), Some("line 999"));
        assert!(lines.len() > 50 && lines.len() < 120);
        std::fs::remove_dir_all(&dir).unwrap();
    }
}

#[cfg(test)]
mod power_tests {
    use super::*;

    fn crashed() -> OffReason {
        OffReason::Crashed { at: 1, crashes: 4, detail: "x".into(), retried: false }
    }

    #[test]
    fn user_off_writes_you_and_on_clears_it() {
        let mut p = InstalledPlugin::blank("a.b");
        p.set_power(Power::On);
        p.set_power(Power::Off(OffReason::You));
        assert!(!p.is_enabled());
        assert_eq!(p.off_reason(), Some(&OffReason::You));
        p.set_power(Power::On);
        assert!(p.is_enabled());
        assert_eq!(p.off_reason(), None);
    }

    #[test]
    fn crash_budget_writes_crashed_with_time_and_count() {
        let mut p = InstalledPlugin::blank("a.b");
        p.set_power(Power::On);
        p.set_power(Power::Off(crashed()));
        assert!(matches!(
            p.off_reason(),
            Some(OffReason::Crashed { at: 1, crashes: 4, .. })
        ));
        assert!(p.wants_launch_retry());
    }

    #[test]
    fn turn_on_resets_the_retry() {
        let mut p = InstalledPlugin::blank("a.b");
        p.set_power(Power::Off(crashed()));
        p.set_power(Power::RetryAtLaunch);
        assert!(p.retried_at_launch());
        p.set_power(Power::Off(crashed()));
        assert!(!p.wants_launch_retry());
        p.set_power(Power::On);
        assert!(!p.retried_at_launch());
    }

    #[test]
    fn only_a_crash_stop_with_an_unused_retry_wants_one() {
        let mut p = InstalledPlugin::blank("a.b");
        p.set_power(Power::Off(OffReason::You));
        assert!(!p.wants_launch_retry());
        p.set_power(Power::Off(OffReason::Permission { what: "Twitch login".into() }));
        assert!(!p.wants_launch_retry());
    }

    #[test]
    fn host_min_above_app_reads_needs_app_and_is_not_spawned() {
        let mut p = InstalledPlugin::blank("a.b");
        p.host_min = Some("9.0.0".into());
        p.set_power(Power::On);
        assert_eq!(p.needs_app_at("8.9.4"), Some("9.0.0".to_string()));
        assert!(p.needs_app_at("9.0.0").is_none());
        assert!(!InstalledPlugin { host_min: Some("999.0.0".into()), ..p.clone() }.may_run());
        p.host_min = None;
        assert!(p.may_run());
    }

    #[test]
    fn an_old_registry_file_without_the_new_fields_loads_and_round_trips() {
        let old = r#"{ "plugins": [{
            "id": "a.b", "name": "A", "version": "1.0.0", "author": "x", "tier": "A",
            "description": "", "enabled": false, "source": "s", "dir": "d", "entry": "e",
            "granted": {}
        }] }"#;
        let registry: Registry = serde_json::from_str(old).expect("old file loads");
        let plugin = &registry.plugins[0];
        assert!(!plugin.is_enabled());
        assert_eq!(plugin.off_reason(), None);
        assert!(plugin.home.is_none() && plugin.keywords.is_empty() && plugin.host_min.is_none());
        let again: Registry =
            serde_json::from_str(&serde_json::to_string(&registry).unwrap()).expect("round trip");
        assert_eq!(again.plugins[0].id, "a.b");
    }

    #[test]
    fn the_new_fields_survive_a_round_trip() {
        let mut p = InstalledPlugin::blank("a.b");
        p.home = Some("drops.settings".into());
        p.keywords = vec!["drops".into()];
        p.host_min = Some("8.9.5".into());
        p.set_power(Power::Off(crashed()));
        let back: InstalledPlugin = serde_json::from_str(&serde_json::to_string(&p).unwrap()).unwrap();
        assert_eq!(back.home.as_deref(), Some("drops.settings"));
        assert_eq!(back.keywords, vec!["drops"]);
        assert_eq!(back.off_reason(), p.off_reason());
    }

    #[test]
    fn no_other_file_in_the_host_assigns_enabled() {
        let dir = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("src/plugin_host");
        for entry in std::fs::read_dir(dir).unwrap().flatten() {
            let path = entry.path();
            let name = path.file_name().unwrap().to_string_lossy().to_string();
            if name == "registry.rs" || path.extension().map_or(true, |e| e != "rs") {
                continue;
            }
            let text = std::fs::read_to_string(&path).unwrap();
            for line in text.lines() {
                let code = line.trim_start();
                assert!(
                    !(code.contains(".enabled =") && !code.contains("==")),
                    "{name} assigns `enabled` directly: {code}"
                );
            }
        }
    }
}
