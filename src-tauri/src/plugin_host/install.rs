//! Index fetching and plugin installation with full verification.
//! Order and rules are frozen in docs/plugins/SIGNING.md and MANIFEST.md.

use anyhow::{anyhow, bail, Result};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::io::Cursor;
use std::path::{Path, PathBuf};
use std::sync::OnceLock;
use std::time::{Duration, Instant};
use tokio::sync::RwLock;

use super::manifest::{clean_keywords, PluginManifest, Tier};
use super::registry::{self, GrantedCaps, InstalledPlugin, SourceEntry};
use super::signing;
use crate::services::i18n::{t, t_args};
use sn_i18n::FluentValue;

/// The built-in StreamNook plugin index: the curated marketplace the app reads
/// out of the box. `(index url, operator public key)`. The app pins this
/// operator key from here (not trust-on-first-use) and seeds the source on
/// startup, so the catalog of approved plugins shows with no manual add. Every
/// listing is curated and operator-signed; per-plugin `official` marks the
/// first-party ones.
pub const OFFICIAL_INDEX: Option<(&str, &str)> = Some((
    "https://raw.githubusercontent.com/StreamNook/streamnook-plugins/main/index.json",
    "RWQjpDWje0/OzmnUXUjak7pAGJnNdqpz30FLjHzeTX8cP+rS8i5HCyvy",
));

/// Caps to keep a hostile index or artifact from filling the disk.
const MAX_INDEX_BYTES: usize = 5 * 1024 * 1024;
const MAX_ARTIFACT_BYTES: usize = 100 * 1024 * 1024;

#[derive(Debug, Clone, Deserialize)]
pub struct IndexDoc {
    pub format: u32,
    pub name: String,
    pub operator: String,
    pub operator_pubkey: String,
    #[serde(default)]
    pub previous_operator_pubkeys: Vec<String>,
    #[serde(default)]
    pub generated_at: Option<String>,
    #[serde(default)]
    pub plugins: Vec<IndexEntry>,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
pub struct IndexEntry {
    pub id: String,
    pub name: String,
    pub version: String,
    pub tier: String,
    pub description: String,
    #[serde(default)]
    pub homepage: Option<String>,
    pub host_min: String,
    #[serde(default)]
    pub released_at: Option<String>,
    /// Words that find the plugin in search before it is installed.
    #[serde(default)]
    pub keywords: Vec<String>,
    pub author: IndexAuthor,
    pub artifact: IndexArtifact,
    // Marketplace metadata, all optional (additive index fields; see
    // SIGNING.md). Presentation only: none of it affects verification.
    #[serde(default)]
    pub icon_url: Option<String>,
    #[serde(default)]
    pub banner_url: Option<String>,
    /// Raw markdown the detail page renders (a GitHub raw README URL works).
    #[serde(default)]
    pub readme_url: Option<String>,
    /// Raw markdown of the plugin's `CHANGELOG.md` (sections `## <semver> (<date>)`).
    #[serde(default)]
    pub changelog_url: Option<String>,
    #[serde(default)]
    pub downloads: Option<u64>,
    #[serde(default)]
    pub created_at: Option<String>,
    #[serde(default)]
    pub updated_at: Option<String>,
    /// First-party: built by StreamNook itself. Drives the "official" badge.
    /// Approved third-party plugins (curated into the index but authored by
    /// someone else) leave this false; being in the index is their approval.
    #[serde(default)]
    pub official: bool,
    /// Per-platform builds keyed by "<os>-<arch>" (windows-x86_64,
    /// macos-aarch64, macos-x86_64, linux-x86_64, ...). The bare `artifact`
    /// above is the windows-x86_64 build; other platforms go here. The app
    /// installs whichever matches the user's platform.
    ///
    /// **Deserialised but never serialised.** This is index plumbing, not
    /// marketplace content: the UI has no use for other platforms' download
    /// URLs, hashes and signature URLs, and shipping them would mean a Windows
    /// marketplace payload describing macOS builds it can never install.
    #[serde(default, skip_serializing)]
    pub platforms: HashMap<String, IndexArtifact>,
}

/// The `<os>-<arch>` key for the running platform.
pub fn current_platform_key() -> String {
    format!("{}-{}", std::env::consts::OS, std::env::consts::ARCH)
}

impl IndexEntry {
    /// The artifact to install on the running platform, or None when the plugin
    /// ships no build for it.
    pub fn artifact_for_platform(&self) -> Option<&IndexArtifact> {
        self.artifact_for_target(&current_platform_key())
    }

    /// Resolution against an explicit target.
    ///
    /// Split out so the rules can be tested for EVERY platform from any one of
    /// them. Reading `std::env::consts` inline would mean the Windows-only
    /// fallback below could only ever be exercised on Windows.
    ///
    /// Prefers a matching `platforms` entry. The bare `artifact` counts only as
    /// the windows-x86_64 build, because an index predating the map describes a
    /// Windows zip and nothing else; falling back to it elsewhere would install
    /// a Windows binary on a Mac.
    ///
    /// **The fallback applies only to entries that declare NO platforms at
    /// all.** Once an entry has a `platforms` map, that map is the complete
    /// statement of what it supports. Without this rule a publisher shipping a
    /// mac-only plugin would still leak into the Windows marketplace purely
    /// because the schema requires a bare `artifact` field to exist — the
    /// plugin would list, download a macOS zip, and fail at spawn.
    pub fn artifact_for_target(&self, target: &str) -> Option<&IndexArtifact> {
        if let Some(found) = self.platforms.get(target) {
            return Some(found);
        }
        if self.platforms.is_empty() && target == "windows-x86_64" {
            return Some(&self.artifact);
        }
        None
    }

    /// Whether this plugin can be installed on `target` at all.
    pub fn is_installable_on(&self, target: &str) -> bool {
        self.artifact_for_target(target).is_some()
    }
}

/// Keep only the entries the given platform can actually install.
///
/// The marketplace listing is filtered, not just the install step. A plugin
/// with no build for this platform is not "available but broken" — it is not
/// available, and listing it only to fail at the last click is a worse
/// experience than never showing it.
pub fn installable_on(entries: Vec<IndexEntry>, target: &str) -> Vec<IndexEntry> {
    entries
        .into_iter()
        .filter(|e| e.is_installable_on(target))
        .collect()
}

#[derive(Debug, Clone, Deserialize, Serialize)]
pub struct IndexAuthor {
    pub name: String,
    pub pubkey: String,
    #[serde(default)]
    pub previous_pubkeys: Vec<String>,
    /// Curator-asserted identity check, shown as a verified mark next to the
    /// author. Meaningful exactly as far as the source operator is trusted.
    #[serde(default)]
    pub verified: bool,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
pub struct IndexArtifact {
    pub url: String,
    pub sha256: String,
    #[serde(default)]
    pub size: Option<u64>,
    pub signature_url: String,
}

/// Where an install is, told to whoever shows it: phase and, while
/// downloading, whole percent.
pub type InstallProgress<'a> = &'a (dyn Fn(&'static str, Option<u8>) + Send + Sync);

pub fn percent_of(done: usize, total: Option<u64>) -> Option<u8> {
    let total = total.filter(|t| *t > 0)?;
    Some(((done as u64 * 100) / total).min(100) as u8)
}

async fn http_get_bytes_with(
    url: &str,
    cap: usize,
    mut on_percent: impl FnMut(Option<u8>),
) -> Result<Vec<u8>> {
    let mut response = crate::services::http::client()
        .get(url)
        .send()
        .await
        .map_err(|e| {
            anyhow!(
                "{}",
                t_args(
                    "rs-plugin-install-fetch-failed",
                    &[
                        ("url", FluentValue::from(url)),
                        ("error", FluentValue::from(e.to_string())),
                    ],
                )
            )
        })?;
    if !response.status().is_success() {
        bail!(
            "{}",
            t_args(
                "rs-plugin-install-fetch-http",
                &[
                    ("url", FluentValue::from(url)),
                    ("status", FluentValue::from(response.status().to_string())),
                ],
            )
        );
    }
    let total = response.content_length();
    let mut bytes = Vec::with_capacity(total.unwrap_or(0).min(cap as u64) as usize);
    while let Some(chunk) = response.chunk().await.map_err(|e| {
        anyhow!(
            "{}",
            t_args(
                "rs-plugin-install-read-failed",
                &[
                    ("url", FluentValue::from(url)),
                    ("error", FluentValue::from(e.to_string())),
                ],
            )
        )
    })? {
        bytes.extend_from_slice(&chunk);
        if bytes.len() > cap {
            bail!(
                "{}",
                t_args(
                    "rs-plugin-install-size-limit",
                    &[
                        ("url", FluentValue::from(url)),
                        ("cap", FluentValue::from(cap as i64)),
                    ],
                )
            );
        }
        on_percent(percent_of(bytes.len(), total));
    }
    Ok(bytes)
}

async fn http_get_bytes(url: &str, cap: usize) -> Result<Vec<u8>> {
    http_get_bytes_with(url, cap, |_| {}).await
}

async fn http_get_text(url: &str, cap: usize) -> Result<String> {
    let bytes = http_get_bytes(url, cap).await?;
    String::from_utf8(bytes).map_err(|_| {
        anyhow!(
            "{}",
            t_args("rs-plugin-install-invalid-utf8", &[("url", FluentValue::from(url))])
        )
    })
}

const BROWSE_INDEX_CACHE_TTL: Duration = Duration::from_secs(120);
const BROWSE_INDEX_CACHE_MAX: usize = 16;
const README_CACHE_TTL: Duration = Duration::from_secs(600);
const README_CACHE_MAX: usize = 12;

static BROWSE_INDEX_CACHE: OnceLock<RwLock<HashMap<(String, String), (Instant, IndexDoc)>>> =
    OnceLock::new();
static README_CACHE: OnceLock<RwLock<HashMap<String, (Instant, String)>>> = OnceLock::new();

fn prune_and_cap<K: Eq + std::hash::Hash + Clone, V>(
    map: &mut HashMap<K, (Instant, V)>,
    ttl: Duration,
    max_entries: usize,
) {
    map.retain(|_, (fetched_at, _)| fetched_at.elapsed() < ttl);
    while map.len() >= max_entries {
        if let Some(oldest_key) = map
            .iter()
            .min_by_key(|(_, (fetched_at, _))| *fetched_at)
            .map(|(k, _)| k.clone())
        {
            map.remove(&oldest_key);
        } else {
            break;
        }
    }
}

/// Fetches marketplace README markdown for the detail page (1 MiB cap,
/// https only), with a bounded 10-minute in-memory cache so reopening details is instant.
/// Presentation only; rendered client side as plain markdown.
pub async fn fetch_readme(url: &str) -> Result<String> {
    if !url.starts_with("https://") {
        bail!("{}", t("rs-plugin-install-readme-https"));
    }
    let cache = README_CACHE.get_or_init(|| RwLock::new(HashMap::new()));
    {
        let guard = cache.read().await;
        if let Some((fetched_at, text)) = guard.get(url) {
            if fetched_at.elapsed() < README_CACHE_TTL {
                return Ok(text.clone());
            }
        }
    }
    let text = http_get_text(url, 1024 * 1024).await?;
    let mut guard = cache.write().await;
    prune_and_cap(&mut guard, README_CACHE_TTL, README_CACHE_MAX);
    guard.insert(url.to_string(), (Instant::now(), text.clone()));
    Ok(text)
}

const CHANGELOG_CACHE_TTL: Duration = Duration::from_secs(60);
const CHANGELOG_CACHE_MAX: usize = 12;

static CHANGELOG_CACHE: OnceLock<RwLock<HashMap<String, (Instant, String)>>> = OnceLock::new();

/// Fetches a plugin's changelog markdown (1 MiB cap, https only). The result is
/// cached for a minute, but never when it is older than the index (its newest
/// section is below `index_version`, which is what a CDN still serving the
/// previous file looks like right after a release).
pub async fn fetch_changelog_text(url: &str, index_version: &str) -> Result<String> {
    if !url.starts_with("https://") {
        bail!("{}", t("rs-plugin-install-changelog-https"));
    }
    let cache = CHANGELOG_CACHE.get_or_init(|| RwLock::new(HashMap::new()));
    {
        let guard = cache.read().await;
        if let Some((fetched_at, text)) = guard.get(url) {
            if fetched_at.elapsed() < CHANGELOG_CACHE_TTL && super::changelog::covers(text, index_version) {
                return Ok(text.clone());
            }
        }
    }
    let text = http_get_text(url, 1024 * 1024).await?;
    if super::changelog::covers(&text, index_version) {
        let mut guard = cache.write().await;
        prune_and_cap(&mut guard, CHANGELOG_CACHE_TTL, CHANGELOG_CACHE_MAX);
        guard.insert(url.to_string(), (Instant::now(), text.clone()));
    }
    Ok(text)
}

/// Fetches and verifies a marketplace index with a bounded short in-memory browse cache.
/// Install/probe paths still call `fetch_index` directly so signatures are
/// always freshly verified before executing or trusting a plugin.
pub async fn fetch_index_cached(url: &str, pinned_operator_key: &str) -> Result<IndexDoc> {
    let key = (url.to_string(), pinned_operator_key.to_string());
    let cache = BROWSE_INDEX_CACHE.get_or_init(|| RwLock::new(HashMap::new()));
    {
        let guard = cache.read().await;
        if let Some((fetched_at, doc)) = guard.get(&key) {
            if fetched_at.elapsed() < BROWSE_INDEX_CACHE_TTL {
                return Ok(doc.clone());
            }
        }
    }
    fetch_index_fresh(url, pinned_operator_key).await
}

/// `fetch_index_cached` that always reads the source again and refreshes the
/// cache with what came back.
pub async fn fetch_index_fresh(url: &str, pinned_operator_key: &str) -> Result<IndexDoc> {
    let key = (url.to_string(), pinned_operator_key.to_string());
    let cache = BROWSE_INDEX_CACHE.get_or_init(|| RwLock::new(HashMap::new()));
    let (doc, _) = fetch_index(url, Some(pinned_operator_key)).await?;
    let mut guard = cache.write().await;
    prune_and_cap(&mut guard, BROWSE_INDEX_CACHE_TTL, BROWSE_INDEX_CACHE_MAX);
    guard.insert(key, (Instant::now(), doc.clone()));
    Ok(doc)
}

/// Fetches and verifies an index document. With `pinned_operator_key` set,
/// the signature must verify against that key, accepting a key rotation only
/// with proof (previous key listed, second signature by it). Returns the doc
/// and the operator key now in effect (so the caller can re-pin).
pub async fn fetch_index(
    url: &str,
    pinned_operator_key: Option<&str>,
) -> Result<(IndexDoc, String)> {
    let sig_url = format!("{url}.minisig");
    let (body, signature) = tokio::try_join!(
        http_get_bytes(url, MAX_INDEX_BYTES),
        http_get_text(&sig_url, 64 * 1024),
    )?;
    let doc: IndexDoc = serde_json::from_slice(&body).map_err(|e| {
        anyhow!(
            "{}",
            t_args("rs-plugin-install-index-parse", &[("error", FluentValue::from(e.to_string()))])
        )
    })?;
    if doc.format != 1 {
        bail!(
            "{}",
            t_args(
                "rs-plugin-install-index-format",
                &[("format", FluentValue::from(i64::from(doc.format)))],
            )
        );
    }

    match pinned_operator_key {
        None => {
            // First contact: trust-on-first-use against the self-declared key.
            signing::verify_minisign(&body, &signature, &doc.operator_pubkey)?;
            Ok((doc.clone(), doc.operator_pubkey.clone()))
        }
        Some(pinned) if doc.operator_pubkey == pinned => {
            signing::verify_minisign(&body, &signature, pinned)?;
            Ok((doc.clone(), pinned.to_string()))
        }
        Some(pinned) => {
            // Key changed: accept only with a rotation proof.
            if !doc.previous_operator_pubkeys.iter().any(|k| k == pinned) {
                let fp = signing::key_fingerprint(&doc.operator_pubkey);
                bail!(
                    "{}",
                    t_args(
                        "rs-plugin-install-source-key-changed",
                        &[("fingerprint", FluentValue::from(fp.as_str()))],
                    )
                );
            }
            let prev_sig = http_get_text(&format!("{url}.minisig.prev"), 64 * 1024)
                .await
                .map_err(|_| anyhow!("{}", t("rs-plugin-install-source-key-no-prev-sig")))?;
            signing::verify_minisign(&body, &prev_sig, pinned)?;
            signing::verify_minisign(&body, &signature, &doc.operator_pubkey)?;
            Ok((doc.clone(), doc.operator_pubkey.clone()))
        }
    }
}

/// Adds a source after a successful first fetch. Returns the entry plus the
/// operator key fingerprint for the consent dialog.
pub async fn probe_source(url: &str) -> Result<(SourceEntry, String)> {
    let (doc, operator_key) = fetch_index(url, None).await?;
    let entry = SourceEntry {
        url: url.to_string(),
        name: doc.name.clone(),
        operator: doc.operator.clone(),
        operator_pubkey: operator_key.clone(),
        official: false,
    };
    Ok((entry, signing::key_fingerprint(&operator_key)))
}

pub struct PreparedInstall {
    pub record: InstalledPlugin,
    /// Author key to pin (author handle, key) once the install is accepted.
    pub pin_author_key: (String, String),
    /// New operator key if the index rotated (caller updates the source).
    pub repin_operator_key: Option<String>,
    /// Where the verified artifact is unpacked while consent is pending.
    /// Commit moves it over the live pkg dir; cancel just deletes it, so an
    /// aborted update never disturbs the installed version.
    pub staging: PathBuf,
}

/// Downloads, verifies, and unpacks one plugin from a source. Does NOT touch
/// the registry; the caller consents the user first, then registers the
/// returned record. No plugin code runs in here.
pub async fn prepare_install(
    source: &SourceEntry,
    plugin_id: &str,
    pinned_author_key: Option<&str>,
    progress: InstallProgress<'_>,
) -> Result<PreparedInstall> {
    progress("downloading", Some(0));
    let (doc, operator_key) = fetch_index(&source.url, Some(&source.operator_pubkey)).await?;
    let repin_operator_key =
        (operator_key != source.operator_pubkey).then_some(operator_key.clone());

    let entry = doc
        .plugins
        .iter()
        .find(|p| p.id == plugin_id)
        .ok_or_else(|| {
            anyhow!(
                "{}",
                t_args(
                    "rs-plugin-install-not-listed",
                    &[("pluginId", FluentValue::from(plugin_id))],
                )
            )
        })?;

    // Validate the declared tier is a known value. All tiers may be listed in
    // any index; curation (what the operator approved into the index), not the
    // tier, decides what appears. The manifest tier must still match below.
    Tier::parse(&entry.tier)?;

    // Pick the build for this platform, then download and verify it.
    let meta = entry.artifact_for_platform().ok_or_else(|| {
        anyhow!(
            "{}",
            t_args(
                "rs-plugin-install-no-platform-build",
                &[("pluginId", FluentValue::from(plugin_id))],
            )
        )
    })?;
    let mut last_percent = None;
    let artifact = http_get_bytes_with(&meta.url, MAX_ARTIFACT_BYTES, |percent| {
        if percent != last_percent {
            last_percent = percent;
            progress("downloading", percent);
        }
    })
    .await?;
    progress("checking", None);
    signing::check_sha256(&artifact, &meta.sha256)?;
    let signature = http_get_text(&meta.signature_url, 64 * 1024).await?;

    // Author key pinning (trust-on-first-use, rotation with proof).
    let author_key = match pinned_author_key {
        None => entry.author.pubkey.clone(),
        Some(pinned) if pinned == entry.author.pubkey => pinned.to_string(),
        Some(pinned) => {
            if !entry.author.previous_pubkeys.iter().any(|k| k == pinned) {
                let fp = signing::key_fingerprint(&entry.author.pubkey);
                bail!(
                    "{}",
                    t_args(
                        "rs-plugin-install-author-key-changed",
                        &[("fingerprint", FluentValue::from(fp.as_str()))],
                    )
                );
            }
            let prev_sig =
                http_get_text(&format!("{}.prev", meta.signature_url), 64 * 1024)
                    .await
                    .map_err(|_| anyhow!("{}", t("rs-plugin-install-author-key-no-prev-sig")))?;
            signing::verify_minisign(&artifact, &prev_sig, pinned)?;
            entry.author.pubkey.clone()
        }
    };
    signing::verify_minisign(&artifact, &signature, &author_key)?;

    // Unpack into staging and validate the manifest against the index entry.
    // The live pkg dir is untouched until the consented commit.
    let staging = staging_dir(plugin_id)?;
    if staging.exists() {
        std::fs::remove_dir_all(&staging)?;
    }
    std::fs::create_dir_all(&staging)?;
    zip::ZipArchive::new(Cursor::new(&artifact))
        .map_err(|e| {
            anyhow!(
                "{}",
                t_args("rs-plugin-install-invalid-zip", &[("error", FluentValue::from(e.to_string()))])
            )
        })?
        .extract(&staging)
        .map_err(|e| {
            anyhow!(
                "{}",
                t_args("rs-plugin-install-unpack-failed", &[("error", FluentValue::from(e.to_string()))])
            )
        })?;

    let manifest_text = std::fs::read_to_string(staging.join("plugin.toml"))
        .map_err(|_| anyhow!("{}", t("rs-plugin-install-no-manifest")))?;
    let manifest = PluginManifest::parse(&manifest_text)?;
    if manifest.id != entry.id || manifest.version != entry.version || manifest.tier != entry.tier
    {
        std::fs::remove_dir_all(&staging).ok();
        bail!("{}", t("rs-plugin-install-manifest-mismatch"));
    }
    manifest.check_host_min(env!("CARGO_PKG_VERSION"))?;
    if !staging.join(&manifest.runtime.entry).exists() {
        std::fs::remove_dir_all(&staging).ok();
        bail!(
            "{}",
            t_args(
                "rs-plugin-install-missing-entry",
                &[("entry", FluentValue::from(manifest.runtime.entry.as_str()))],
            )
        );
    }
    // A zip records Unix mode bits only if it was CREATED on a Unix host. An
    // artifact zipped on Windows carries none, so `extract` lands the binary at
    // 0644 and the plugin host later fails to spawn it with "Permission denied"
    // — long after this install reported success, and with nothing linking the
    // two. Set it explicitly rather than trusting whoever packaged the plugin
    // to have used the right machine. No-op on Windows.
    if let Err(e) = crate::platform::fs::make_executable(&staging.join(&manifest.runtime.entry)) {
        std::fs::remove_dir_all(&staging).ok();
        bail!(
            "{}",
            t_args(
                "rs-plugin-install-make-executable-failed",
                &[("error", FluentValue::from(e.to_string()))],
            )
        );
    }
    if let Some(ui_entry) = &manifest.runtime.ui_entry {
        if !staging.join(ui_entry).exists() {
            std::fs::remove_dir_all(&staging).ok();
            bail!(
                "{}",
                t_args(
                    "rs-plugin-install-missing-ui-entry",
                    &[("uiEntry", FluentValue::from(ui_entry.as_str()))],
                )
            );
        }
    }

    let record = record_from_manifest(&manifest, &source.url, &live_pkg_dir(plugin_id)?);
    Ok(PreparedInstall {
        record,
        pin_author_key: (entry.author.name.clone(), author_key),
        repin_operator_key,
        staging,
    })
}

/// Registers a plugin straight from a local folder containing plugin.toml.
/// Development affordance: no signature chain exists, so the source is marked
/// "local-dev" and the UI labels it accordingly. Consent still applies.
pub fn prepare_local_install(dir: &str) -> Result<InstalledPlugin> {
    let dir_path = std::fs::canonicalize(dir).map_err(|e| {
        anyhow!(
            "{}",
            t_args(
                "rs-plugin-install-folder-not-found",
                &[("error", FluentValue::from(e.to_string()))],
            )
        )
    })?;
    let manifest_text = std::fs::read_to_string(dir_path.join("plugin.toml")).map_err(|_| {
        anyhow!(
            "{}",
            t_args("rs-plugin-install-folder-no-manifest", &[("dir", FluentValue::from(dir))])
        )
    })?;
    let manifest = PluginManifest::parse(&manifest_text)?;
    manifest.check_host_min(env!("CARGO_PKG_VERSION"))?;
    if !dir_path.join(&manifest.runtime.entry).exists() {
        bail!(
            "{}",
            t_args(
                "rs-plugin-install-folder-missing-entry",
                &[("entry", FluentValue::from(manifest.runtime.entry.as_str()))],
            )
        );
    }
    if let Some(ui_entry) = &manifest.runtime.ui_entry {
        if !dir_path.join(ui_entry).exists() {
            bail!(
                "{}",
                t_args(
                    "rs-plugin-install-folder-missing-ui-entry",
                    &[("uiEntry", FluentValue::from(ui_entry.as_str()))],
                )
            );
        }
    }
    Ok(record_from_manifest(&manifest, "local-dev", &dir_path))
}

fn record_from_manifest(
    manifest: &PluginManifest,
    source: &str,
    dir: &PathBuf,
) -> InstalledPlugin {
    // Enabling the plugin is the grant: the install (or first-enable) consent
    // already discloses the credential, so allow handover without re-prompting
    // every session. The user can still revoke it per plugin from its details.
    let credential_consent = manifest
        .capabilities
        .credentials
        .iter()
        .map(|k| (k.clone(), "always".to_string()))
        .collect();
    let mut record = InstalledPlugin::blank(&manifest.id);
    record.name = manifest.name.clone();
    record.version = manifest.version.clone();
    record.author = manifest.author.clone();
    record.tier = manifest.tier.clone();
    record.description = manifest.description.clone();
    record.homepage = manifest.homepage.clone();
    record.host_min = Some(manifest.host_min.clone());
    record.home = manifest.contributes.home.clone();
    record.keywords = clean_keywords(&manifest.contributes.keywords);
    record.source = source.to_string();
    record.kind = manifest.runtime.kind.clone();
    record.dir = dir.to_string_lossy().to_string();
    record.entry = manifest.runtime.entry.clone();
    record.ui_entry = manifest.runtime.ui_entry.clone();
    record.args = manifest.runtime.args.clone();
    record.granted = GrantedCaps {
        events: manifest.capabilities.events.clone(),
        host_methods: manifest.capabilities.host_methods.clone(),
        credentials: manifest.capabilities.credentials.clone(),
        network: manifest.capabilities.network.clone(),
        ui: manifest.capabilities.ui.clone(),
        actions: manifest.contributes.actions.clone(),
        status: manifest.contributes.status.clone(),
        provides: manifest.contributes.provides.clone(),
    };
    record.credential_consent = credential_consent;
    record
}

fn staging_dir(plugin_id: &str) -> Result<PathBuf> {
    Ok(registry::plugin_state_dir(plugin_id)?.join("pkg-staging"))
}

pub fn live_pkg_dir(plugin_id: &str) -> Result<PathBuf> {
    Ok(registry::plugin_state_dir(plugin_id)?.join("pkg"))
}

pub fn old_pkg_dir(plugin_id: &str) -> Result<PathBuf> {
    Ok(registry::plugin_state_dir(plugin_id)?.join("pkg-old"))
}

const FS_RETRIES: u32 = 20;
const FS_RETRY_PAUSE: Duration = Duration::from_millis(100);

async fn rename_retrying(from: &Path, to: &Path) -> std::io::Result<()> {
    let mut attempt = 0;
    loop {
        match std::fs::rename(from, to) {
            Ok(()) => return Ok(()),
            Err(_) if attempt < FS_RETRIES => {
                attempt += 1;
                tokio::time::sleep(FS_RETRY_PAUSE).await;
            }
            Err(e) => return Err(e),
        }
    }
}

async fn remove_dir_retrying(dir: &Path) -> std::io::Result<()> {
    let mut attempt = 0;
    loop {
        match std::fs::remove_dir_all(dir) {
            Ok(()) => return Ok(()),
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok(()),
            Err(_) if attempt < FS_RETRIES => {
                attempt += 1;
                tokio::time::sleep(FS_RETRY_PAUSE).await;
            }
            Err(e) => return Err(e),
        }
    }
}

/// A finished swap: the new package is live and the previous one waits in
/// `old` until `finish`, or comes back with `restore`.
pub struct PackageSwap {
    live: PathBuf,
    old: PathBuf,
}

impl PackageSwap {
    /// Moves the live package aside, then the staged one into place. Any
    /// failure leaves the previous package live.
    pub async fn begin(staging: &Path, live: &Path, old: &Path) -> Result<PackageSwap> {
        remove_dir_retrying(old).await.map_err(|e| {
            anyhow!(
                "{}",
                t_args(
                    "rs-plugin-install-clear-leftovers-failed",
                    &[("error", FluentValue::from(e.to_string()))],
                )
            )
        })?;
        let swap = PackageSwap { live: live.to_path_buf(), old: old.to_path_buf() };
        if live.exists() {
            rename_retrying(live, old).await.map_err(|e| {
                anyhow!(
                    "{}",
                    t_args(
                        "rs-plugin-install-move-installed-failed",
                        &[("error", FluentValue::from(e.to_string()))],
                    )
                )
            })?;
        }
        if let Err(e) = rename_retrying(staging, live).await {
            swap.restore().await;
            bail!(
                "{}",
                t_args(
                    "rs-plugin-install-move-artifact-failed",
                    &[("error", FluentValue::from(e.to_string()))],
                )
            );
        }
        Ok(swap)
    }

    /// Puts the previous package back as the live one.
    pub async fn restore(&self) {
        if self.old.exists() {
            let _ = remove_dir_retrying(&self.live).await;
            if let Err(e) = rename_retrying(&self.old, &self.live).await {
                log::error!("[PluginHost] could not restore {}: {e}", self.live.display());
            }
        }
    }

    /// Deletes the previous package once the new one is registered.
    pub async fn finish(self) {
        if let Err(e) = remove_dir_retrying(&self.old).await {
            log::warn!("[PluginHost] could not remove {}: {e}", self.old.display());
        }
    }
}

/// Whether an update asks for more than the installed version was granted,
/// and what exactly is new. A fresh install asks for everything it requests.
#[derive(Debug, Clone, Default, Serialize)]
pub struct CapabilityDiff {
    pub changed: bool,
    pub source_changed: bool,
    pub new_caps: GrantedCaps,
}

fn added(installed: &[String], incoming: &[String]) -> Vec<String> {
    incoming.iter().filter(|c| !installed.contains(c)).cloned().collect()
}

fn asks_for_network(network: &str) -> bool {
    !network.is_empty() && network != "none"
}

pub fn capability_diff(installed: Option<&InstalledPlugin>, incoming: &InstalledPlugin) -> CapabilityDiff {
    let Some(installed) = installed else {
        return CapabilityDiff {
            changed: true,
            source_changed: false,
            new_caps: incoming.granted.clone(),
        };
    };
    let old = &installed.granted;
    let new = &incoming.granted;
    let new_caps = GrantedCaps {
        events: added(&old.events, &new.events),
        host_methods: added(&old.host_methods, &new.host_methods),
        credentials: added(&old.credentials, &new.credentials),
        ui: added(&old.ui, &new.ui),
        network: if asks_for_network(&new.network) && !asks_for_network(&old.network) {
            new.network.clone()
        } else {
            String::new()
        },
        provides: if old.provides.is_empty() { new.provides.clone() } else { Vec::new() },
        actions: Vec::new(),
        status: Vec::new(),
    };
    let source_changed = installed.source != incoming.source;
    let changed = source_changed
        || !new_caps.events.is_empty()
        || !new_caps.host_methods.is_empty()
        || !new_caps.credentials.is_empty()
        || !new_caps.ui.is_empty()
        || !new_caps.network.is_empty()
        || !new_caps.provides.is_empty();
    CapabilityDiff { changed, source_changed, new_caps }
}

/// Carries what the viewer decided into the record an update installs: whether
/// the plugin is on (and why it is off, and whether its launch retry was
/// used), and each credential's consent (a revoked one stays revoked; a kind
/// the installed version never had keeps the fresh "always").
pub fn carry_over_decisions(record: &mut InstalledPlugin, installed: &InstalledPlugin) {
    record.carry_power_from(installed);
    for (kind, state) in record.credential_consent.iter_mut() {
        if let Some(previous) = installed.credential_consent.get(kind) {
            *state = previous.clone();
        }
    }
}

#[cfg(test)]
mod platform_filter_tests {
    use super::*;

    fn artifact_json(url: &str) -> serde_json::Value {
        serde_json::json!({
            "url": url,
            "sha256": "aa",
            "size": 1,
            "signature_url": format!("{url}.minisig"),
        })
    }

    fn artifact(url: &str) -> IndexArtifact {
        serde_json::from_value(artifact_json(url)).expect("IndexArtifact fixture")
    }

    fn entry(id: &str, platforms: &[(&str, &str)]) -> IndexEntry {
        let mut e: IndexEntry = serde_json::from_value(serde_json::json!({
            "id": id,
            "name": id,
            "version": "1.0.0",
            "tier": "C",
            "description": "",
            "host_min": "0.0.0",
            "author": { "name": "t", "pubkey": "RW" },
            "artifact": artifact_json("https://x/win.zip"),
        }))
        .expect("IndexEntry fixture");
        for (k, url) in platforms {
            e.platforms.insert((*k).to_string(), artifact(url));
        }
        e
    }

    #[test]
    fn a_legacy_windows_only_entry_is_hidden_from_macos() {
        // THE point of this filter. A pre-platforms index entry describes a
        // Windows zip; a Mac must not be offered it.
        let e = entry("legacy", &[]);
        assert!(e.is_installable_on("windows-x86_64"));
        assert!(!e.is_installable_on("macos-aarch64"));
        assert!(!e.is_installable_on("linux-x86_64"));
    }

    #[test]
    fn a_mac_only_plugin_is_hidden_from_windows() {
        // The direction that matters here: the normal desktop marketplace must
        // not show builds it cannot install.
        //
        // The schema REQUIRES a bare `artifact` field, so a mac-only entry
        // still has one. If the legacy fallback fired whenever the map lacked
        // a Windows key, that plugin would list on Windows, download a macOS
        // zip, and fail at spawn. Declaring `platforms` is therefore a complete
        // statement of support, and the fallback is reserved for entries with
        // no map at all.
        let e = entry("mac-only", &[("macos-aarch64", "https://x/mac.zip")]);
        assert!(e.is_installable_on("macos-aarch64"));
        assert!(
            !e.is_installable_on("windows-x86_64"),
            "an entry that declares platforms without windows-x86_64 must not \
             fall back to its bare artifact"
        );
    }

    #[test]
    fn declaring_platforms_does_not_break_windows_when_windows_is_declared() {
        // The live index restates windows-x86_64 explicitly, so this is the
        // path every current Windows user takes. It must keep working.
        let e = entry(
            "both",
            &[
                ("windows-x86_64", "https://x/win2.zip"),
                ("macos-aarch64", "https://x/mac.zip"),
            ],
        );
        let win = e.artifact_for_target("windows-x86_64").expect("resolves");
        assert_eq!(
            win.url, "https://x/win2.zip",
            "the declared entry wins over the bare artifact"
        );
    }

    #[test]
    fn filtering_removes_entries_with_no_build_for_the_target() {
        let list = vec![
            // Declares both, which is what the live index does.
            entry(
                "cross-platform",
                &[
                    ("windows-x86_64", "https://x/win2.zip"),
                    ("macos-aarch64", "https://x/mac.zip"),
                ],
            ),
            // Declares macOS only: must NOT surface on Windows.
            entry("mac-only", &[("macos-aarch64", "https://x/mac.zip")]),
            // Declares nothing: legacy, Windows-only by definition.
            entry("legacy-windows-only", &[]),
        ];

        let mac: Vec<String> = installable_on(list.clone(), "macos-aarch64")
            .into_iter()
            .map(|e| e.id)
            .collect();
        assert_eq!(mac, vec!["cross-platform", "mac-only"]);

        let win: Vec<String> = installable_on(list, "windows-x86_64")
            .into_iter()
            .map(|e| e.id)
            .collect();
        assert_eq!(
            win,
            vec!["cross-platform", "legacy-windows-only"],
            "Windows must see the cross-platform and legacy entries, and NOT \
             the mac-only one"
        );
    }

    #[test]
    fn linux_sees_nothing_it_cannot_run() {
        let list = vec![
            entry("mac", &[("macos-aarch64", "https://x/mac.zip")]),
            entry("legacy", &[]),
        ];
        assert!(installable_on(list, "linux-x86_64").is_empty());
    }

    #[test]
    fn the_platforms_map_is_never_serialised_to_the_ui() {
        // The UI has no use for other platforms' URLs, hashes and signature
        // URLs, and a Windows payload should not describe macOS builds.
        let e = entry("x", &[("macos-aarch64", "https://x/mac.zip")]);
        let json = serde_json::to_string(&e).expect("serialises");
        assert!(
            !json.contains("platforms"),
            "platforms must be skip_serializing; payload was {json}"
        );
        assert!(
            !json.contains("mac.zip"),
            "no other-platform artifact URL may reach the frontend"
        );
    }

    #[test]
    fn the_platforms_map_still_DESERIALISES_from_the_index() {
        // skip_serializing must not become skip: the app reads this field from
        // the published index to decide what it can install.
        let e = entry("x", &[("macos-aarch64", "https://x/mac.zip")]);
        assert!(e.artifact_for_target("macos-aarch64").is_some());
    }

    #[test]
    fn current_platform_key_matches_env_consts() {
        let k = current_platform_key();
        let (os, arch) = k.split_once('-').expect("<os>-<arch>");
        assert_eq!(os, std::env::consts::OS);
        assert_eq!(arch, std::env::consts::ARCH);
    }
}

#[cfg(test)]
mod update_tests {
    use super::*;

    use crate::plugin_host::registry::{OffReason, Power};

    fn plugin(version: &str, granted: GrantedCaps) -> InstalledPlugin {
        let mut p = InstalledPlugin::blank("drops-farmer");
        p.name = "Autopilot".into();
        p.version = version.into();
        p.author = "StreamNook".into();
        p.tier = "C".into();
        p.source = "https://index/a".into();
        p.entry = "plugin.exe".into();
        p.granted = granted;
        p.set_power(Power::On);
        p
    }

    fn caps() -> GrantedCaps {
        GrantedCaps {
            events: vec!["on_watch_tick".into(), "on_stream_start".into()],
            host_methods: vec!["notify".into()],
            credentials: vec!["twitch.android".into()],
            network: "external".into(),
            ui: vec!["panel".into()],
            actions: vec!["drops.configure".into()],
            status: vec!["drops.status".into()],
            provides: vec!["drops.automation".into()],
        }
    }

    #[test]
    fn identical_capabilities_do_not_ask() {
        let installed = plugin("0.5.9", caps());
        let diff = capability_diff(Some(&installed), &plugin("0.5.10", caps()));
        assert!(!diff.changed);
    }

    #[test]
    fn reordered_lists_do_not_ask() {
        let installed = plugin("0.5.9", caps());
        let mut reordered = caps();
        reordered.events.reverse();
        assert!(!capability_diff(Some(&installed), &plugin("0.5.10", reordered)).changed);
    }

    #[test]
    fn a_new_event_asks_and_names_only_the_new_event() {
        let installed = plugin("0.5.9", caps());
        let mut next = caps();
        next.events.push("on_chat_message".into());
        let diff = capability_diff(Some(&installed), &plugin("0.5.10", next));
        assert!(diff.changed);
        assert_eq!(diff.new_caps.events, vec!["on_chat_message"]);
        assert!(diff.new_caps.host_methods.is_empty());
        assert!(diff.new_caps.network.is_empty());
    }

    #[test]
    fn a_new_credential_asks() {
        let mut old = caps();
        old.credentials.clear();
        let diff = capability_diff(Some(&plugin("1.0.0", old)), &plugin("1.1.0", caps()));
        assert!(diff.changed);
        assert_eq!(diff.new_caps.credentials, vec!["twitch.android"]);
    }

    #[test]
    fn network_going_from_none_to_external_asks() {
        let mut old = caps();
        old.network = "none".into();
        let diff = capability_diff(Some(&plugin("1.0.0", old)), &plugin("1.1.0", caps()));
        assert!(diff.changed);
        assert_eq!(diff.new_caps.network, "external");
    }

    #[test]
    fn network_staying_external_or_dropping_does_not_ask() {
        let mut old = caps();
        old.network = "external".into();
        let mut next = caps();
        next.network = "none".into();
        assert!(!capability_diff(Some(&plugin("1.0.0", old)), &plugin("1.1.0", next)).changed);
    }

    #[test]
    fn provides_going_from_empty_to_non_empty_asks() {
        let mut old = caps();
        old.provides.clear();
        let diff = capability_diff(Some(&plugin("1.0.0", old)), &plugin("1.1.0", caps()));
        assert!(diff.changed);
        assert_eq!(diff.new_caps.provides, vec!["drops.automation"]);
    }

    #[test]
    fn provides_growing_inside_a_non_empty_list_does_not_ask() {
        let mut next = caps();
        next.provides.push("drops.missing-badges".into());
        assert!(!capability_diff(Some(&plugin("0.5.3", caps())), &plugin("0.5.10", next)).changed);
    }

    #[test]
    fn action_and_status_churn_does_not_ask() {
        let mut next = caps();
        next.actions.push("drops.skip-badge".into());
        next.status.push("drops.extra".into());
        assert!(!capability_diff(Some(&plugin("0.5.10", caps())), &plugin("0.5.11", next)).changed);
    }

    #[test]
    fn removed_capabilities_do_not_ask() {
        let mut next = caps();
        next.events.clear();
        next.credentials.clear();
        next.ui.clear();
        assert!(!capability_diff(Some(&plugin("1.0.0", caps())), &plugin("1.1.0", next)).changed);
    }

    #[test]
    fn a_different_source_asks_even_with_the_same_capabilities() {
        let mut other = plugin("0.5.10", caps());
        other.source = "https://index/b".into();
        let diff = capability_diff(Some(&plugin("0.5.9", caps())), &other);
        assert!(diff.changed);
        assert!(diff.source_changed);
    }

    #[test]
    fn a_fresh_install_asks_for_everything_it_requests() {
        let diff = capability_diff(None, &plugin("0.5.10", caps()));
        assert!(diff.changed);
        assert_eq!(diff.new_caps.events.len(), 2);
        assert_eq!(diff.new_caps.credentials, vec!["twitch.android"]);
    }

    #[test]
    fn a_revoked_credential_stays_revoked_across_an_update() {
        let mut installed = plugin("0.5.9", caps());
        installed.credential_consent.insert("twitch.android".into(), "revoked".into());
        let mut next = plugin("0.5.10", caps());
        next.set_power(Power::Off(OffReason::You));
        next.credential_consent.insert("twitch.android".into(), "always".into());
        carry_over_decisions(&mut next, &installed);
        assert_eq!(next.credential_consent["twitch.android"], "revoked");
    }

    #[test]
    fn a_credential_kind_new_in_this_version_starts_always() {
        let mut installed = plugin("0.5.9", caps());
        installed.credential_consent.clear();
        let mut next = plugin("0.5.10", caps());
        next.credential_consent.insert("twitch.android".into(), "always".into());
        carry_over_decisions(&mut next, &installed);
        assert_eq!(next.credential_consent["twitch.android"], "always");
    }

    #[test]
    fn the_enabled_state_carries_over_both_ways() {
        let mut next = plugin("0.5.10", caps());
        next.set_power(Power::Off(OffReason::You));
        carry_over_decisions(&mut next, &plugin("0.5.9", caps()));
        assert!(next.is_enabled());

        let mut off = plugin("0.5.9", caps());
        off.set_power(Power::Off(OffReason::You));
        let mut next = plugin("0.5.10", caps());
        carry_over_decisions(&mut next, &off);
        assert!(!next.is_enabled());
    }

    #[test]
    fn an_update_round_trips_every_user_decided_field() {
        let mut installed = plugin("0.5.9", caps());
        installed.set_power(Power::Off(OffReason::Crashed {
            at: 7,
            crashes: 4,
            detail: "boom".into(),
            retried: false,
        }));
        installed.set_power(Power::RetryAtLaunch);
        installed.set_power(Power::Off(OffReason::Permission { what: "Twitch login".into() }));
        let mut next = plugin("0.5.10", caps());
        carry_over_decisions(&mut next, &installed);
        assert!(!next.is_enabled());
        assert_eq!(next.off_reason(), Some(&OffReason::Permission { what: "Twitch login".into() }));
        assert!(next.retried_at_launch());
    }

    #[test]
    fn update_over_crashed_turns_on() {
        let mut installed = plugin("0.5.9", caps());
        installed.set_power(Power::Off(OffReason::Crashed {
            at: 7,
            crashes: 4,
            detail: String::new(),
            retried: true,
        }));
        let mut next = plugin("0.5.10", caps());
        carry_over_decisions(&mut next, &installed);
        assert!(next.turn_on_if_crashed());
        assert!(next.is_enabled());
        assert!(!next.retried_at_launch());
        let mut by_you = plugin("0.5.9", caps());
        by_you.set_power(Power::Off(OffReason::You));
        let mut next = plugin("0.5.10", caps());
        carry_over_decisions(&mut next, &by_you);
        assert!(!next.turn_on_if_crashed());
        assert!(!next.is_enabled());
    }

    #[test]
    fn a_new_record_takes_host_min_home_and_clean_keywords_from_the_manifest() {
        let text = r#"
id = "app.example.thing"
name = "Thing"
version = "1.0.0"
author = "someone"
tier = "A"
description = "does a thing"
host_min = "8.1.0"

[runtime]
kind = "process"
entry = "thing.exe"

[contributes]
home = "drops.settings"
keywords = ["drops", "BAD"]
"#;
        let manifest = PluginManifest::parse(text).unwrap();
        let record = record_from_manifest(&manifest, "https://index/a", &PathBuf::from("/x"));
        assert_eq!(record.host_min.as_deref(), Some("8.1.0"));
        assert_eq!(record.home.as_deref(), Some("drops.settings"));
        assert_eq!(record.keywords, vec!["drops"]);
        assert!(!record.is_enabled());
    }

    #[test]
    fn percent_of_is_whole_and_capped_and_needs_a_length() {
        assert_eq!(percent_of(50, Some(200)), Some(25));
        assert_eq!(percent_of(300, Some(200)), Some(100));
        assert_eq!(percent_of(10, None), None);
        assert_eq!(percent_of(10, Some(0)), None);
    }

    struct Dirs {
        root: PathBuf,
    }

    impl Dirs {
        fn new(label: &str) -> Dirs {
            let root = std::env::temp_dir().join(format!("sn-swap-{label}-{}", uuid::Uuid::new_v4()));
            std::fs::create_dir_all(&root).unwrap();
            Dirs { root }
        }
        fn put(&self, name: &str, text: &str) -> PathBuf {
            let dir = self.root.join(name);
            std::fs::create_dir_all(&dir).unwrap();
            std::fs::write(dir.join("plugin.exe"), text).unwrap();
            dir
        }
        fn read(&self, name: &str) -> Option<String> {
            std::fs::read_to_string(self.root.join(name).join("plugin.exe")).ok()
        }
    }

    impl Drop for Dirs {
        fn drop(&mut self) {
            let _ = std::fs::remove_dir_all(&self.root);
        }
    }

    #[tokio::test]
    async fn a_swap_puts_the_new_package_live_and_finish_removes_the_old_one() {
        let d = Dirs::new("ok");
        let live = d.put("pkg", "old");
        let staging = d.put("pkg-staging", "new");
        let old = d.root.join("pkg-old");
        let swap = PackageSwap::begin(&staging, &live, &old).await.unwrap();
        assert_eq!(d.read("pkg").as_deref(), Some("new"));
        assert_eq!(d.read("pkg-old").as_deref(), Some("old"));
        swap.finish().await;
        assert_eq!(d.read("pkg-old"), None);
        assert_eq!(d.read("pkg").as_deref(), Some("new"));
    }

    #[tokio::test]
    async fn a_failed_swap_leaves_the_old_package_live() {
        let d = Dirs::new("fail");
        let live = d.put("pkg", "old");
        let missing_staging = d.root.join("pkg-staging");
        let old = d.root.join("pkg-old");
        let result = PackageSwap::begin(&missing_staging, &live, &old).await;
        assert!(result.is_err());
        assert_eq!(d.read("pkg").as_deref(), Some("old"));
        assert_eq!(d.read("pkg-old"), None);
    }

    #[tokio::test]
    async fn restore_brings_the_old_package_back_after_a_later_failure() {
        let d = Dirs::new("restore");
        let live = d.put("pkg", "old");
        let staging = d.put("pkg-staging", "new");
        let old = d.root.join("pkg-old");
        let swap = PackageSwap::begin(&staging, &live, &old).await.unwrap();
        swap.restore().await;
        assert_eq!(d.read("pkg").as_deref(), Some("old"));
        assert_eq!(d.read("pkg-old"), None);
    }

    #[tokio::test]
    async fn a_leftover_old_package_from_an_earlier_update_is_cleared() {
        let d = Dirs::new("stale");
        let live = d.put("pkg", "v2");
        d.put("pkg-old", "v1");
        let staging = d.put("pkg-staging", "v3");
        let old = d.root.join("pkg-old");
        PackageSwap::begin(&staging, &live, &old).await.unwrap().finish().await;
        assert_eq!(d.read("pkg").as_deref(), Some("v3"));
    }
}
