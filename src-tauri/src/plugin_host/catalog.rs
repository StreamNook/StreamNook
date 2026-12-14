//! The one plugin catalog: every source fetched in parallel through the shared
//! index cache, merged official first, and each entry marked with what this
//! install can do with it (install, update, or "needs a newer StreamNook").
//! The Marketplace, the title bar badge, the palette and search all read it.

use futures::future::join_all;
use serde::Serialize;
use std::collections::HashMap;
use std::future::Future;
use std::sync::Arc;
use std::time::Duration;
use tauri::Emitter;
use tokio::sync::Mutex as TokioMutex;

use super::install::{self, IndexDoc, IndexEntry};
use super::registry::SourceEntry;
use super::{HostInner, SourceListing};

pub const REFRESH_EVERY: Duration = Duration::from_secs(30 * 60);

#[derive(Debug, Clone, Serialize)]
pub struct CatalogEntry {
    #[serde(flatten)]
    pub entry: IndexEntry,
    pub installed_version: Option<String>,
    pub update: String,
    pub needs_app: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CatalogSource {
    pub url: String,
    pub name: String,
    pub official: bool,
    pub entries: Vec<CatalogEntry>,
    pub unavailable_here: usize,
    pub platform: String,
    pub error: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct CatalogUpdate {
    pub id: String,
    pub name: String,
    pub version: String,
    pub source_url: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct Catalog {
    pub sources: Vec<CatalogSource>,
    pub updates: Vec<CatalogUpdate>,
}

#[derive(Default)]
pub struct CatalogCache {
    last_json: TokioMutex<Option<String>>,
    last_good: TokioMutex<HashMap<String, SourceListing>>,
}

pub fn listing_from_entries(plugins: Vec<IndexEntry>) -> SourceListing {
    let platform = install::current_platform_key();
    let total = plugins.len();
    let entries = install::installable_on(plugins, &platform);
    SourceListing { unavailable_here: total - entries.len(), entries, platform }
}

fn version_newer(offered: &str, installed: &str) -> bool {
    match (semver::Version::parse(offered), semver::Version::parse(installed)) {
        (Ok(o), Ok(i)) => o > i,
        _ => false,
    }
}

fn needs_app_version(host_min: &str, host_version: &str) -> Option<String> {
    let min = semver::Version::parse(host_min).ok()?;
    let host = semver::Version::parse(host_version).ok()?;
    (host < min).then(|| host_min.to_string())
}

pub fn annotate(
    entries: Vec<IndexEntry>,
    installed: &HashMap<String, String>,
    host_version: &str,
) -> Vec<CatalogEntry> {
    entries
        .into_iter()
        .map(|entry| {
            let installed_version = installed.get(&entry.id).cloned();
            let needs_app = needs_app_version(&entry.host_min, host_version);
            let newer = installed_version
                .as_deref()
                .is_some_and(|v| version_newer(&entry.version, v));
            let update = match (newer, needs_app.is_some()) {
                (true, true) => "needs_app",
                (true, false) => "available",
                (false, _) => "none",
            };
            CatalogEntry { entry, installed_version, update: update.to_string(), needs_app }
        })
        .collect()
}

/// Installed plugins with a newer version this app can run, one per id, the
/// first source (official first) naming it winning. A version that needs a
/// newer app never counts.
pub fn updates_of(sources: &[CatalogSource]) -> Vec<CatalogUpdate> {
    let mut seen = std::collections::HashSet::new();
    let mut out = Vec::new();
    for source in sources {
        for e in &source.entries {
            if !seen.insert(e.entry.id.clone()) {
                continue;
            }
            if e.update == "available" {
                out.push(CatalogUpdate {
                    id: e.entry.id.clone(),
                    name: e.entry.name.clone(),
                    version: e.entry.version.clone(),
                    source_url: source.url.clone(),
                });
            }
        }
    }
    out
}

pub async fn build<F, Fut>(
    mut sources: Vec<SourceEntry>,
    installed: &HashMap<String, String>,
    host_version: &str,
    last_good: &mut HashMap<String, SourceListing>,
    fetch: F,
) -> Catalog
where
    F: Fn(SourceEntry) -> Fut,
    Fut: Future<Output = anyhow::Result<IndexDoc>>,
{
    sources.sort_by_key(|s| !s.official);
    let fetched = join_all(sources.iter().cloned().map(|s| {
        let url = s.url.clone();
        let fut = fetch(s);
        async move { (url, fut.await) }
    }))
    .await;
    let mut results: HashMap<String, anyhow::Result<IndexDoc>> = fetched.into_iter().collect();
    let mut out = Vec::new();
    for source in &sources {
        let (listing, error) = match results.remove(&source.url) {
            Some(Ok(doc)) => {
                let listing = listing_from_entries(doc.plugins);
                last_good.insert(source.url.clone(), listing.clone());
                (Some(listing), None)
            }
            Some(Err(e)) => (last_good.get(&source.url).cloned(), Some(e.to_string())),
            None => (None, Some("not fetched".to_string())),
        };
        let listing = listing.unwrap_or_else(|| listing_from_entries(Vec::new()));
        out.push(CatalogSource {
            url: source.url.clone(),
            name: source.name.clone(),
            official: source.official,
            entries: annotate(listing.entries, installed, host_version),
            unavailable_here: listing.unavailable_here,
            platform: listing.platform,
            error,
        });
    }
    let updates = updates_of(&out);
    Catalog { sources: out, updates }
}

/// Reads every source (again, with `force`) and returns the catalog. Emits
/// `plugin://catalog-changed` only when what it holds is different from last
/// time.
pub async fn current(host: &Arc<HostInner>, force: bool) -> Catalog {
    let (sources, installed) = {
        let registry = host.registry.lock().await;
        let installed: HashMap<String, String> =
            registry.plugins.iter().map(|p| (p.id.clone(), p.version.clone())).collect();
        (registry.sources.clone(), installed)
    };
    let mut good = host.catalog.last_good.lock().await;
    let catalog = build(sources, &installed, env!("CARGO_PKG_VERSION"), &mut good, |s| async move {
        if force {
            install::fetch_index_fresh(&s.url, &s.operator_pubkey).await
        } else {
            install::fetch_index_cached(&s.url, &s.operator_pubkey).await
        }
    })
    .await;
    drop(good);
    if let Ok(json) = serde_json::to_string(&catalog) {
        let mut last = host.catalog.last_json.lock().await;
        if last.as_deref() != Some(json.as_str()) {
            *last = Some(json);
            let _ = host.app.emit("plugin://catalog-changed", serde_json::json!({}));
        }
    }
    catalog
}

/// Recomputes the catalog after a registry write (install, update, uninstall)
/// so the badge and every card follow at once.
pub fn recompute_soon(host: &Arc<HostInner>) {
    let host = host.clone();
    tokio::spawn(async move {
        current(&host, false).await;
    });
}

pub fn start_background_refresh(host: Arc<HostInner>) {
    tokio::spawn(async move {
        let mut every = tokio::time::interval(REFRESH_EVERY);
        every.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Delay);
        loop {
            every.tick().await;
            if host.shutting_down.load(std::sync::atomic::Ordering::SeqCst) {
                break;
            }
            current(&host, true).await;
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicUsize, Ordering};

    fn entry(id: &str, version: &str, host_min: &str) -> IndexEntry {
        serde_json::from_value(serde_json::json!({
            "id": id, "name": id, "version": version, "tier": "A", "description": "",
            "host_min": host_min,
            "author": { "name": "a", "pubkey": "k" },
            "artifact": { "url": "https://x/a.zip", "sha256": "aa", "signature_url": "https://x/a.sig" },
            "platforms": { format!("{}-{}", std::env::consts::OS, std::env::consts::ARCH):
                { "url": "https://x/a.zip", "sha256": "aa", "signature_url": "https://x/a.sig" } },
        }))
        .expect("entry fixture")
    }

    fn doc(plugins: Vec<IndexEntry>) -> IndexDoc {
        IndexDoc {
            format: 1,
            name: "n".into(),
            operator: "o".into(),
            operator_pubkey: "k".into(),
            previous_operator_pubkeys: Vec::new(),
            generated_at: None,
            plugins,
        }
    }

    fn source(url: &str, official: bool) -> SourceEntry {
        SourceEntry {
            url: url.into(),
            name: url.into(),
            operator: "o".into(),
            operator_pubkey: "k".into(),
            official,
        }
    }

    fn installed(pairs: &[(&str, &str)]) -> HashMap<String, String> {
        pairs.iter().map(|(a, b)| (a.to_string(), b.to_string())).collect()
    }

    #[test]
    fn needs_app_entry_is_marked_and_not_counted() {
        let entries = vec![entry("a.b", "2.0.0", "99.0.0"), entry("c.d", "2.0.0", "1.0.0")];
        let marked = annotate(entries, &installed(&[("a.b", "1.0.0"), ("c.d", "1.0.0")]), "8.9.4");
        assert_eq!(marked[0].update, "needs_app");
        assert_eq!(marked[0].needs_app.as_deref(), Some("99.0.0"));
        assert_eq!(marked[1].update, "available");
        let source = CatalogSource {
            url: "u".into(),
            name: "n".into(),
            official: true,
            entries: marked,
            unavailable_here: 0,
            platform: "p".into(),
            error: None,
        };
        let updates = updates_of(&[source]);
        assert_eq!(updates.len(), 1);
        assert_eq!(updates[0].id, "c.d");
    }

    #[test]
    fn a_not_installed_entry_above_the_app_is_marked_needing_it() {
        let marked = annotate(vec![entry("a.b", "1.0.0", "99.0.0")], &installed(&[]), "8.9.4");
        assert_eq!(marked[0].update, "none");
        assert_eq!(marked[0].needs_app.as_deref(), Some("99.0.0"));
    }

    #[tokio::test]
    async fn one_fetch_per_source_per_build_and_official_first() {
        let calls = Arc::new(AtomicUsize::new(0));
        let counter = calls.clone();
        let mut good = HashMap::new();
        let catalog = build(
            vec![source("community", false), source("official", true)],
            &installed(&[("a.b", "1.0.0")]),
            "8.9.4",
            &mut good,
            move |s| {
                counter.fetch_add(1, Ordering::SeqCst);
                let version = if s.official { "1.1.0" } else { "1.2.0" };
                async move { Ok(doc(vec![entry("a.b", version, "1.0.0")])) }
            },
        )
        .await;
        assert_eq!(calls.load(Ordering::SeqCst), 2);
        assert_eq!(catalog.sources[0].url, "official");
        assert_eq!(catalog.updates.len(), 1);
        assert_eq!(catalog.updates[0].version, "1.1.0");
    }

    #[tokio::test]
    async fn a_source_that_fails_keeps_its_last_good_entries() {
        let mut good = HashMap::new();
        build(
            vec![source("s", true)],
            &installed(&[]),
            "8.9.4",
            &mut good,
            |_| async { Ok(doc(vec![entry("a.b", "1.0.0", "1.0.0")])) },
        )
        .await;
        let again = build(vec![source("s", true)], &installed(&[]), "8.9.4", &mut good, |_| async {
            Err(anyhow::anyhow!("offline"))
        })
        .await;
        assert_eq!(again.sources[0].entries.len(), 1);
        assert_eq!(again.sources[0].error.as_deref(), Some("offline"));
    }

    #[test]
    fn catalog_changed_emits_only_on_change() {
        let src = include_str!("catalog.rs").replace("\r\n", "\n");
        let body = &src[src.find("pub async fn current").unwrap()..src.find("pub fn recompute_soon").unwrap()];
        assert!(body.contains("if last.as_deref() != Some(json.as_str())"));
        let emit = body.find("plugin://catalog-changed").unwrap();
        let guard = body.find("if last.as_deref()").unwrap();
        assert!(guard < emit);
    }

    #[test]
    fn the_wire_names_match_what_the_ui_reads() {
        let source = CatalogSource {
            url: "u".into(),
            name: "n".into(),
            official: true,
            entries: Vec::new(),
            unavailable_here: 2,
            platform: "p".into(),
            error: None,
        };
        let json = serde_json::to_value(&source).unwrap();
        assert_eq!(json["unavailableHere"], 2);
        assert!(json.get("unavailable_here").is_none());
        let entry = annotate(vec![entry("a.b", "1.0.0", "1.0.0")], &installed(&[]), "9.0.0");
        let json = serde_json::to_value(&entry[0]).unwrap();
        assert_eq!(json["id"], "a.b");
        assert!(json.get("installed_version").is_some());
        assert!(json.get("needs_app").is_some());
    }
}
