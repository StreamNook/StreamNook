//! Plugin manifest (`plugin.toml`) parsing and validation.
//! The schema is frozen in docs/plugins/MANIFEST.md; validation fails closed.

use anyhow::{anyhow, bail, Result};
use serde::{Deserialize, Serialize};
use sn_i18n::FluentValue;

use crate::services::i18n::{t, t_args};

/// Events a plugin may subscribe to (protocol v1).
pub const KNOWN_EVENTS: &[&str] = &[
    "on_stream_start",
    "on_stream_stop",
    "on_channel_change",
    "on_watch_tick",
    "on_followed_live",
    "on_chat_message",
    "on_settings_change",
    "on_panel_change",
];

/// Host methods a plugin may call (protocol v1). `get_credential` is governed
/// by the `credentials` capability list, not by `host_methods`.
pub const KNOWN_HOST_METHODS: &[&str] = &[
    "get_followed_live",
    "set_upstream",
    "notify",
    "log",
    "register_panel",
    "get_panel_values",
];

/// Credential kinds the broker can hand over (protocol v1).
pub const KNOWN_CREDENTIALS: &[&str] = &["twitch.android"];

/// UI contributions (protocol v1).
pub const KNOWN_UI: &[&str] = &["panel"];

pub const PROTOCOL_VERSION: u64 = 1;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub enum Tier {
    A,
    B,
    C,
}

impl Tier {
    pub fn as_str(&self) -> &'static str {
        match self {
            Tier::A => "A",
            Tier::B => "B",
            Tier::C => "C",
        }
    }
    pub fn parse(s: &str) -> Result<Tier> {
        match s {
            "A" => Ok(Tier::A),
            "B" => Ok(Tier::B),
            "C" => Ok(Tier::C),
            other => bail!(
                "{}",
                t_args("rs-plugin-manifest-unknown-tier", &[("tier", FluentValue::from(other))])
            ),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PluginManifest {
    pub id: String,
    pub name: String,
    pub version: String,
    pub author: String,
    pub tier: String,
    pub description: String,
    #[serde(default)]
    pub homepage: Option<String>,
    pub host_min: String,
    pub runtime: RuntimeSpec,
    #[serde(default)]
    pub capabilities: Capabilities,
    /// Named hooks this plugin fills. The host exposes hooks; plugins fill
    /// them; the host never names a specific plugin. See docs/plugins/HOOKS.md.
    #[serde(default)]
    pub contributes: Contributes,
}

/// What a plugin plugs into. All entries are namespaced ids (e.g. `drops.run`)
/// defined by the host feature that exposes the hook, not by the plugin.
#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct Contributes {
    /// Actions the plugin handles when the host UI invokes them.
    #[serde(default)]
    pub actions: Vec<String>,
    /// Status slots the plugin pushes values into for the host UI to show.
    #[serde(default)]
    pub status: Vec<String>,
    /// Feature flags the plugin provides; the host lights up the matching UI.
    #[serde(default)]
    pub provides: Vec<String>,
    /// The host slot where the plugin's own controls live (for example
    /// `drops.settings`); the host draws the door and the off notice there.
    #[serde(default)]
    pub home: Option<String>,
    /// Words that find the plugin in search; invalid ones are dropped.
    #[serde(default)]
    pub keywords: Vec<String>,
}

const KEYWORDS_MAX: usize = 8;
const KEYWORD_MIN_CHARS: usize = 2;
const KEYWORD_MAX_CHARS: usize = 24;

fn is_valid_keyword(word: &str) -> bool {
    let chars = word.chars().count();
    (KEYWORD_MIN_CHARS..=KEYWORD_MAX_CHARS).contains(&chars)
        && word
            .chars()
            .all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == ' ')
}

/// The keywords that pass the rules (lowercase letters, digits and spaces, 2
/// to 24 characters), at most eight; the rest are dropped.
pub fn clean_keywords(words: &[String]) -> Vec<String> {
    words
        .iter()
        .filter(|w| is_valid_keyword(w))
        .take(KEYWORDS_MAX)
        .cloned()
        .collect()
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RuntimeSpec {
    pub kind: String,
    pub entry: String,
    #[serde(default)]
    pub args: Vec<String>,
    #[serde(default = "default_transport")]
    pub transport: String,
    /// Optional in-app UI module for a `process` plugin (a "hybrid" plugin):
    /// the sidecar does the background work, this bundle contributes its
    /// native UI. Relative path, same rules as `entry`. See UI_PLUGINS.md.
    #[serde(default)]
    pub ui_entry: Option<String>,
}

/// A relative path that stays inside the plugin directory.
fn is_safe_relative_path(p: &str) -> bool {
    !(p.is_empty()
        || p.contains("..")
        || p.starts_with('/')
        || p.starts_with('\\')
        || p.chars().nth(1) == Some(':'))
}

fn default_transport() -> String {
    "stdio".to_string()
}

/// A dotted, lowercase identifier with at least two segments, e.g. `drops.run`.
fn is_namespaced_id(s: &str) -> bool {
    let parts: Vec<&str> = s.split('.').collect();
    parts.len() >= 2
        && parts.iter().all(|p| {
            !p.is_empty()
                && p.chars()
                    .all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '-')
        })
}

fn default_network() -> String {
    "none".to_string()
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Capabilities {
    #[serde(default)]
    pub events: Vec<String>,
    #[serde(default)]
    pub host_methods: Vec<String>,
    #[serde(default)]
    pub credentials: Vec<String>,
    #[serde(default = "default_network")]
    pub network: String,
    #[serde(default)]
    pub ui: Vec<String>,
}

impl Default for Capabilities {
    fn default() -> Self {
        Self {
            events: Vec::new(),
            host_methods: Vec::new(),
            credentials: Vec::new(),
            network: default_network(),
            ui: Vec::new(),
        }
    }
}

impl PluginManifest {
    pub fn parse(toml_text: &str) -> Result<Self> {
        let manifest: PluginManifest = toml::from_str(toml_text).map_err(|e| {
            anyhow!(
                "{}",
                t_args(
                    "rs-plugin-manifest-parse-error",
                    &[("error", FluentValue::from(e.to_string()))],
                )
            )
        })?;
        manifest.validate()?;
        Ok(manifest)
    }

    pub fn tier(&self) -> Result<Tier> {
        Tier::parse(&self.tier)
    }

    /// Full fail-closed validation per docs/plugins/MANIFEST.md.
    pub fn validate(&self) -> Result<()> {
        // id: reverse-DNS, lowercase, max 64
        if self.id.len() > 64 {
            bail!("{}", t("rs-plugin-manifest-id-too-long"));
        }
        let id_ok = {
            let parts: Vec<&str> = self.id.split('.').collect();
            parts.len() >= 2
                && parts.iter().all(|p| {
                    !p.is_empty()
                        && p.chars()
                            .all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '-')
                        && !p.starts_with('-')
                })
        };
        if !id_ok {
            bail!(
                "{}",
                t_args("rs-plugin-manifest-id-invalid", &[("id", FluentValue::from(self.id.as_str()))])
            );
        }
        if self.name.is_empty() || self.name.chars().count() > 40 {
            bail!("{}", t("rs-plugin-manifest-name-length"));
        }
        semver::Version::parse(&self.version).map_err(|e| {
            anyhow!(
                "{}",
                t_args(
                    "rs-plugin-manifest-version-invalid",
                    &[("error", FluentValue::from(e.to_string()))],
                )
            )
        })?;
        Tier::parse(&self.tier)?;
        if self.description.chars().count() > 200 {
            bail!("{}", t("rs-plugin-manifest-description-too-long"));
        }
        if let Some(h) = &self.homepage {
            if !h.starts_with("https://") {
                bail!("{}", t("rs-plugin-manifest-homepage-https"));
            }
        }
        semver::Version::parse(&self.host_min).map_err(|e| {
            anyhow!(
                "{}",
                t_args(
                    "rs-plugin-manifest-host-min-invalid",
                    &[("error", FluentValue::from(e.to_string()))],
                )
            )
        })?;

        // runtime
        match self.runtime.kind.as_str() {
            "process" => {}
            // An in-app interface module (UI_PLUGINS.md). No process is
            // spawned, so transport/args do not apply and the wire-protocol
            // capability lists stay empty.
            "ui" => {
                if !self.capabilities.events.is_empty()
                    || !self.capabilities.host_methods.is_empty()
                    || !self.capabilities.credentials.is_empty()
                    || !self.capabilities.ui.is_empty()
                {
                    bail!("{}", t("rs-plugin-manifest-ui-caps-not-empty"));
                }
                if self.runtime.ui_entry.is_some() {
                    bail!("{}", t("rs-plugin-manifest-ui-entry-process-only"));
                }
            }
            "wasm" => bail!("{}", t("rs-plugin-manifest-wasm-reserved")),
            other => bail!(
                "{}",
                t_args(
                    "rs-plugin-manifest-unknown-runtime-kind",
                    &[("kind", FluentValue::from(other))],
                )
            ),
        }
        if self.runtime.kind == "process" {
            match self.runtime.transport.as_str() {
                "stdio" => {}
                "socket" => {
                    bail!("{}", t("rs-plugin-manifest-socket-reserved"))
                }
                other => bail!(
                    "{}",
                    t_args(
                        "rs-plugin-manifest-unknown-transport",
                        &[("transport", FluentValue::from(other))],
                    )
                ),
            }
        }
        if !is_safe_relative_path(&self.runtime.entry) {
            bail!("{}", t("rs-plugin-manifest-entry-relative"));
        }
        // A process plugin may carry a ui_entry (hybrid: sidecar + native UI).
        if let Some(ui_entry) = &self.runtime.ui_entry {
            if !is_safe_relative_path(ui_entry) {
                bail!("{}", t("rs-plugin-manifest-ui-entry-relative"));
            }
        }

        // capabilities: unknown strings fail closed
        for e in &self.capabilities.events {
            if !KNOWN_EVENTS.contains(&e.as_str()) {
                bail!(
                    "{}",
                    t_args("rs-plugin-manifest-unknown-event", &[("cap", FluentValue::from(e.as_str()))])
                );
            }
        }
        for m in &self.capabilities.host_methods {
            if !KNOWN_HOST_METHODS.contains(&m.as_str()) {
                bail!(
                    "{}",
                    t_args(
                        "rs-plugin-manifest-unknown-host-method",
                        &[("cap", FluentValue::from(m.as_str()))],
                    )
                );
            }
        }
        for c in &self.capabilities.credentials {
            if !KNOWN_CREDENTIALS.contains(&c.as_str()) {
                bail!(
                    "{}",
                    t_args(
                        "rs-plugin-manifest-unknown-credential",
                        &[("cap", FluentValue::from(c.as_str()))],
                    )
                );
            }
        }
        match self.capabilities.network.as_str() {
            "none" | "external" => {}
            other => bail!(
                "{}",
                t_args("rs-plugin-manifest-invalid-network", &[("value", FluentValue::from(other))])
            ),
        }
        for u in &self.capabilities.ui {
            if !KNOWN_UI.contains(&u.as_str()) {
                bail!(
                    "{}",
                    t_args("rs-plugin-manifest-unknown-ui-cap", &[("cap", FluentValue::from(u.as_str()))])
                );
            }
        }
        // Contributions are free-form, plugin-author-supplied ids, but must be
        // namespaced (e.g. `drops.run`) so they cannot collide with internals.
        for hook in self
            .contributes
            .actions
            .iter()
            .chain(&self.contributes.status)
            .chain(&self.contributes.provides)
        {
            if !is_namespaced_id(hook) {
                bail!(
                    "{}",
                    t_args(
                        "rs-plugin-manifest-invalid-contribution",
                        &[("hook", FluentValue::from(hook.as_str()))],
                    )
                );
            }
        }
        if let Some(home) = &self.contributes.home {
            if !is_namespaced_id(home) {
                bail!(
                    "{}",
                    t_args(
                        "rs-plugin-manifest-invalid-home",
                        &[("home", FluentValue::from(home.as_str()))],
                    )
                );
            }
        }
        Ok(())
    }

    /// Checks the running host version against the manifest's `host_min`.
    pub fn check_host_min(&self, host_version: &str) -> Result<()> {
        let min = semver::Version::parse(&self.host_min)?;
        let host = semver::Version::parse(host_version).map_err(|e| {
            anyhow!(
                "{}",
                t_args(
                    "rs-plugin-manifest-host-version-invalid",
                    &[
                        ("version", FluentValue::from(host_version)),
                        ("error", FluentValue::from(e.to_string())),
                    ],
                )
            )
        })?;
        if host < min {
            bail!(
                "{}",
                t_args(
                    "rs-plugin-manifest-requires-newer-app",
                    &[
                        ("required", FluentValue::from(self.host_min.as_str())),
                        ("current", FluentValue::from(host_version)),
                    ],
                )
            );
        }
        Ok(())
    }
}

#[cfg(test)]
mod shipped_manifest_tests {
    use super::*;

    #[test]
    fn the_drops_farmer_manifest_parses_and_handles_the_viewer_fact() {
        let path = concat!(env!("CARGO_MANIFEST_DIR"), "/../plugins/drops-farmer/plugin.toml");
        let text = std::fs::read_to_string(path).expect("plugin.toml is readable");
        let manifest = PluginManifest::parse(&text).expect("the shipped manifest parses");
        assert!(manifest.contributes.actions.iter().any(|a| a == "drops.viewer-watching"));
    }

    #[test]
    fn every_shipped_first_party_manifest_still_parses() {
        for dir in ["drops-farmer", "ad-bypass"] {
            let path = format!("{}/../plugins/{dir}/plugin.toml", env!("CARGO_MANIFEST_DIR"));
            let Ok(text) = std::fs::read_to_string(&path) else { continue };
            PluginManifest::parse(&text).unwrap_or_else(|e| panic!("{dir}: {e}"));
        }
    }
}

#[cfg(test)]
mod home_and_keyword_tests {
    use super::*;

    const BASE: &str = r#"
id = "app.example.thing"
name = "Thing"
version = "1.0.0"
author = "someone"
tier = "A"
description = "does a thing"
host_min = "8.0.0"

[runtime]
kind = "process"
entry = "thing.exe"
"#;

    #[test]
    fn home_and_keywords_parse() {
        let text = format!(
            "{BASE}\n[contributes]\nhome = \"drops.settings\"\nkeywords = [\"drops\", \"points\"]\n"
        );
        let manifest = PluginManifest::parse(&text).expect("parses");
        assert_eq!(manifest.contributes.home.as_deref(), Some("drops.settings"));
        assert_eq!(clean_keywords(&manifest.contributes.keywords), vec!["drops", "points"]);
    }

    #[test]
    fn an_old_manifest_without_them_parses() {
        let manifest = PluginManifest::parse(BASE).expect("parses");
        assert!(manifest.contributes.home.is_none());
        assert!(manifest.contributes.keywords.is_empty());
    }

    #[test]
    fn a_home_that_is_not_a_namespaced_id_is_refused() {
        let text = format!("{BASE}\n[contributes]\nhome = \"Drops Settings\"\n");
        assert!(PluginManifest::parse(&text).is_err());
    }

    #[test]
    fn bad_keywords_are_dropped_and_never_refuse_the_install() {
        let text = format!(
            "{BASE}\n[contributes]\nkeywords = [\"ok word\", \"X\", \"UPPER\", \"this one is far too long to keep\", \"fine\"]\n"
        );
        let manifest = PluginManifest::parse(&text).expect("still parses");
        assert_eq!(clean_keywords(&manifest.contributes.keywords), vec!["ok word", "fine"]);
    }

    #[test]
    fn at_most_eight_keywords_survive() {
        let many: Vec<String> = (0..12).map(|i| format!("word{i}")).collect();
        assert_eq!(clean_keywords(&many).len(), 8);
    }
}
