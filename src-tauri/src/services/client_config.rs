//! Server-controlled client switches, read from the update manifest.
//!
//! Exists so the writes that moved from direct Supabase to the StreamNook API
//! can be turned back off WITHOUT shipping a build. A desktop release cannot be
//! recalled: if the new write path has a bug, is rate-limited, or an endpoint is
//! rolled back, every user on that build silently loses writes until they
//! install another one. Flipping one field in the manifest reverts them in
//! minutes. It rides on the update manifest rather than a new endpoint because
//! that file is already fetched, already edge-cached (~300 s), and already the
//! thing a release re-uploads.
//!
//! FAILS OPEN, deliberately. If the config cannot be fetched the answer is the
//! legacy behaviour (direct Supabase), because the alternative is that a
//! Cloudflare blip takes writes down as well.

use serde::Serialize;
use std::collections::BTreeMap;
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::{Duration, Instant};
use tokio::sync::Mutex;

const MANIFEST_URL: &str = "https://streamnook.app/api/v1/update";
const TTL: Duration = Duration::from_secs(5 * 60);

#[cfg(target_os = "windows")]
const PLATFORM: &str = "windows";
#[cfg(target_os = "macos")]
const PLATFORM: &str = "macos";
#[cfg(target_os = "linux")]
const PLATFORM: &str = "linux";
#[cfg(target_os = "android")]
const PLATFORM: &str = "android";
#[cfg(target_os = "ios")]
const PLATFORM: &str = "ios";

const PLATFORMS: [&str; 5] = ["windows", "macos", "linux", "android", "ios"];

/// Which members count through the batch endpoint instead of the public key:
/// `member_counts_via_api` (true, false, or one boolean per platform) and
/// `member_counts_via_api_for` (Twitch user ids that are on whatever the rest
/// says, for checking a release build before a platform is turned on).
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct MemberCountsSwitch {
    pub all: Option<bool>,
    pub per_platform: BTreeMap<String, bool>,
    pub members: Vec<String>,
}

impl MemberCountsSwitch {
    pub fn on_for(&self, member: &str) -> bool {
        self.listed(member) || self.all.unwrap_or_else(|| self.per_platform.get(PLATFORM).copied().unwrap_or(false))
    }

    pub fn listed(&self, member: &str) -> bool {
        self.members.iter().any(|m| m == member)
    }
}

/// Anything of another shape than true, false or an object of booleans reads as
/// off, and only plain Twitch user ids stay in the member list.
fn parse_member_counts(block: &serde_json::Value) -> MemberCountsSwitch {
    let mut switch = MemberCountsSwitch::default();
    match block.get("member_counts_via_api") {
        Some(serde_json::Value::Bool(on)) => switch.all = Some(*on),
        Some(serde_json::Value::Object(map)) => {
            for platform in PLATFORMS {
                if map.get(platform) == Some(&serde_json::Value::Bool(true)) {
                    switch.per_platform.insert(platform.to_string(), true);
                }
            }
        }
        _ => {}
    }
    if let Some(serde_json::Value::Array(list)) = block.get("member_counts_via_api_for") {
        switch.members = list
            .iter()
            .filter_map(|v| v.as_str())
            .filter(|id| (1..=15).contains(&id.len()) && id.bytes().all(|b| b.is_ascii_digit()))
            .map(String::from)
            .collect();
    }
    switch
}

#[derive(Debug, Clone, Default, Serialize, PartialEq, Eq)]
pub struct ClientConfig {
    /// Route privileged writes through the StreamNook API instead of Supabase.
    pub write_via_api: bool,
    /// Builds below this are asked to update; empty means no floor.
    pub min_supported_version: String,
    /// First path segments the site keeps for itself, as the manifest's
    /// top-level `reserved_slugs` lists them (raw: the reader lowercases and
    /// checks them). Not part of the wire shape the pages read.
    #[serde(skip_serializing)]
    pub reserved_slugs: Vec<String>,
    /// Who counts through the batch endpoint. Not part of the wire shape the
    /// pages read.
    #[serde(skip_serializing)]
    pub member_counts: MemberCountsSwitch,
}

/// Held across the fetch, so a burst of writes at login shares one request.
static CACHE: Mutex<Option<(Instant, ClientConfig)>> = Mutex::const_new(None);

/// The last config a fetch answered, with when it answered, readable without
/// waiting on one (the fetch lock above is held across the request).
static LAST: std::sync::Mutex<Option<(Instant, ClientConfig)>> = std::sync::Mutex::new(None);

/// The last config a fetch answered; None until one has. Never asks the network.
pub fn peek() -> Option<ClientConfig> {
    peek_stamped().map(|(_, config)| config)
}

/// `peek` with the moment of the answer.
pub fn peek_stamped() -> Option<(Instant, ClientConfig)> {
    LAST.lock().ok().and_then(|g| g.clone())
}

fn remember(config: &ClientConfig) {
    if let Ok(mut g) = LAST.lock() {
        *g = Some((Instant::now(), config.clone()));
    }
}

static WARMING: AtomicBool = AtomicBool::new(false);

fn warm_when_stale() {
    if WARMING.swap(true, Ordering::AcqRel) {
        return;
    }
    tauri::async_runtime::spawn(async {
        let _ = get().await;
        WARMING.store(false, Ordering::Release);
    });
}

/// The answer for `member`, and whether a refresh is due: nothing answered yet
/// reads off and asks for one, a stale answer is used and asks for one.
fn member_counts_answer(stamped: Option<(Duration, &MemberCountsSwitch)>, member: &str) -> (bool, bool) {
    match stamped {
        None => (false, true),
        Some((age, switch)) => (switch.on_for(member), age >= TTL),
    }
}

/// Whether `member` counts through the batch endpoint. Memory only, never the
/// network: a stale or missing answer starts a background refresh and the
/// answer comes from what is held (off before any answer in this session).
pub fn member_counts_now(member: &str) -> bool {
    let stamped = peek_stamped();
    let (on, refresh) = member_counts_answer(stamped.as_ref().map(|(at, config)| (at.elapsed(), &config.member_counts)), member);
    if refresh {
        warm_when_stale();
    }
    on
}

/// Whether `member` is in `member_counts_via_api_for`. Release builds log the
/// switch's work only for these members.
pub fn member_counts_listed(member: &str) -> bool {
    peek().is_some_and(|config| config.member_counts.listed(member))
}

/// Reads the config once in the background so `peek` has an answer soon after
/// launch. Never awaited by anything that paints.
pub fn warm() {
    tauri::async_runtime::spawn(async {
        let _ = get().await;
    });
}

/// Read the switches out of a manifest body.
///
/// `min_supported` is read outside the `client_config` block on purpose: it is
/// a TOP-LEVEL manifest field (the updater reads it there), and older clients
/// looked for `client_config.min_supported_version` only. Prefer the block when
/// present and fall back to the top-level field, so a manifest written by either
/// convention works.
pub fn parse(body: &serde_json::Value) -> ClientConfig {
    let top_level_floor = body
        .get("min_supported")
        .and_then(|v| v.as_str())
        .unwrap_or_default()
        .to_string();
    // A TOP-LEVEL manifest field like `min_supported`, read before any early
    // return so a manifest without a `client_config` block still carries it.
    let reserved_slugs: Vec<String> = body
        .get("reserved_slugs")
        .and_then(|v| v.as_array())
        .map(|list| list.iter().filter_map(|s| s.as_str().map(String::from)).collect())
        .unwrap_or_default();
    let Some(block) = body.get("client_config").filter(|v| v.is_object()) else {
        return ClientConfig { min_supported_version: top_level_floor, reserved_slugs, ..Default::default() };
    };
    ClientConfig {
        // Only an explicit `true` enables it. A malformed or missing value must
        // never silently switch every client onto the new path.
        write_via_api: block.get("write_via_api") == Some(&serde_json::Value::Bool(true)),
        min_supported_version: block
            .get("min_supported_version")
            .and_then(|v| v.as_str())
            .map(String::from)
            .unwrap_or(top_level_floor),
        reserved_slugs,
        member_counts: parse_member_counts(block),
    }
}

async fn fetch() -> Result<ClientConfig, String> {
    let body: serde_json::Value =
        crate::services::sn_transport::send(crate::services::http::client().get(MANIFEST_URL))
            .await
            .map_err(|e| e.to_string())?
        .error_for_status()
        .map_err(|e| e.to_string())?
        .json()
        .await
        .map_err(|e| e.to_string())?;
    Ok(parse(&body))
}

/// The current switches, cached for five minutes. A failed fetch answers with
/// the legacy behaviour and is not cached, so the next ask retries.
pub async fn get() -> ClientConfig {
    let mut slot = CACHE.lock().await;
    if let Some((at, config)) = slot.as_ref() {
        if at.elapsed() < TTL {
            return config.clone();
        }
    }
    match fetch().await {
        Ok(config) => {
            *slot = Some((Instant::now(), config.clone()));
            remember(&config);
            config
        }
        Err(e) => {
            // `warn`: a config fetch that always failed must leave a trace, since
            // it silently keeps every client on the legacy write path.
            log::warn!("[ClientConfig] fetch failed, using legacy behaviour: {e}");
            ClientConfig::default()
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn only_an_explicit_true_turns_api_writes_on() {
        assert!(parse(&json!({ "client_config": { "write_via_api": true } })).write_via_api);
        assert!(!parse(&json!({ "client_config": { "write_via_api": "true" } })).write_via_api);
        assert!(!parse(&json!({ "client_config": {} })).write_via_api);
        assert!(!parse(&json!({})).write_via_api);
    }

    #[test]
    fn the_floor_reads_either_convention() {
        let top = parse(&json!({ "min_supported": "8.5.0" }));
        assert_eq!(top.min_supported_version, "8.5.0");
        let block = parse(&json!({
            "min_supported": "8.5.0",
            "client_config": { "min_supported_version": "8.6.0" }
        }));
        assert_eq!(block.min_supported_version, "8.6.0");
        let fallback = parse(&json!({ "min_supported": "8.5.0", "client_config": {} }));
        assert_eq!(fallback.min_supported_version, "8.5.0");
    }

    #[test]
    fn the_reserved_list_is_read_before_any_early_return() {
        let bare = parse(&json!({ "reserved_slugs": ["help", "Pricing"] }));
        assert_eq!(bare.reserved_slugs, vec!["help".to_string(), "Pricing".to_string()]);
        let with_block = parse(&json!({ "reserved_slugs": ["a"], "client_config": { "write_via_api": true } }));
        assert_eq!(with_block.reserved_slugs, vec!["a".to_string()]);
        assert!(with_block.write_via_api);
    }

    #[test]
    fn a_broken_reserved_list_reads_as_what_it_has_and_never_fails_the_parse() {
        assert!(parse(&json!({ "reserved_slugs": "nope" })).reserved_slugs.is_empty());
        assert!(parse(&json!({})).reserved_slugs.is_empty());
        let mixed = parse(&json!({ "reserved_slugs": ["a", 5, null, "b"], "client_config": {} }));
        assert_eq!(mixed.reserved_slugs, vec!["a".to_string(), "b".to_string()]);
    }

    #[test]
    fn the_reserved_list_stays_off_the_wire_the_pages_read() {
        let wire = serde_json::to_value(parse(&json!({ "reserved_slugs": ["a"] }))).unwrap();
        assert!(wire.get("reserved_slugs").is_none());
        assert!(wire.get("write_via_api").is_some() && wire.get("min_supported_version").is_some());
    }

    #[test]
    fn peek_serves_the_last_answered_config_without_asking() {
        remember(&parse(&json!({ "reserved_slugs": ["peeked"] })));
        assert_eq!(peek().map(|c| c.reserved_slugs), Some(vec!["peeked".to_string()]));
        assert!(peek_stamped().is_some_and(|(at, _)| at.elapsed() < Duration::from_secs(60)));
    }

    fn switch_of(block: serde_json::Value) -> MemberCountsSwitch {
        parse(&json!({ "client_config": block })).member_counts
    }

    #[test]
    fn only_true_false_or_an_object_of_booleans_turns_the_batch_endpoint_on() {
        assert_eq!(parse(&json!({})).member_counts, MemberCountsSwitch::default());
        assert_eq!(switch_of(json!({})), MemberCountsSwitch::default());
        assert_eq!(switch_of(json!({ "member_counts_via_api": true })).all, Some(true));
        assert_eq!(switch_of(json!({ "member_counts_via_api": false })).all, Some(false));
        for odd in [json!("true"), json!(1), json!(null), json!([true])] {
            assert_eq!(switch_of(json!({ "member_counts_via_api": odd })), MemberCountsSwitch::default(), "{odd}");
        }
        let object = switch_of(json!({ "member_counts_via_api": { "windows": true, "macos": "yes", "linux": false, "nope": true } }));
        assert_eq!(object.all, None);
        assert_eq!(object.per_platform.keys().collect::<Vec<_>>(), vec!["windows"]);
    }

    #[test]
    fn the_running_platform_reads_its_own_key_and_a_missing_key_is_off() {
        let mut here = serde_json::Map::new();
        here.insert(PLATFORM.to_string(), json!(true));
        assert!(switch_of(json!({ "member_counts_via_api": here })).on_for("1"));
        let mut elsewhere = serde_json::Map::new();
        for platform in PLATFORMS.into_iter().filter(|p| *p != PLATFORM) {
            elsewhere.insert(platform.to_string(), json!(true));
        }
        assert!(!switch_of(json!({ "member_counts_via_api": elsewhere })).on_for("1"));
        assert!(switch_of(json!({ "member_counts_via_api": true })).on_for("1"));
        assert!(!switch_of(json!({ "member_counts_via_api": false })).on_for("1"));
        assert!(!MemberCountsSwitch::default().on_for("1"));
    }

    #[test]
    fn a_listed_member_is_on_whatever_the_rest_says_and_a_bad_list_is_empty() {
        let list = switch_of(json!({ "member_counts_via_api": false, "member_counts_via_api_for": ["1", "247942662", 5, "abc", "", "1234567890123456", null] }));
        assert_eq!(list.members, vec!["1".to_string(), "247942662".to_string()]);
        assert!(list.on_for("1") && list.on_for("247942662") && !list.on_for("2"));
        assert!(list.listed("1") && !list.listed("2"));
        assert!(switch_of(json!({ "member_counts_via_api_for": "1" })).members.is_empty());
        assert!(switch_of(json!({ "member_counts_via_api_for": { "1": true } })).members.is_empty());
    }

    #[test]
    fn a_hot_path_answers_from_memory_and_asks_for_a_refresh_only_when_it_has_none_or_it_is_stale() {
        let on = switch_of(json!({ "member_counts_via_api": true }));
        assert_eq!(member_counts_answer(None, "1"), (false, true));
        assert_eq!(member_counts_answer(Some((Duration::from_secs(10), &on)), "1"), (true, false));
        assert_eq!(member_counts_answer(Some((TTL, &on)), "1"), (true, true));
        assert_eq!(member_counts_answer(Some((Duration::from_secs(1), &MemberCountsSwitch::default())), "1"), (false, false));
    }

    #[test]
    fn the_batch_switch_stays_off_the_wire_the_pages_read_and_off_the_hot_paths_get() {
        let wire = serde_json::to_value(parse(&json!({ "client_config": { "member_counts_via_api": true } }))).unwrap();
        assert!(wire.get("member_counts").is_none() && wire.get("member_counts_via_api").is_none());
        let src = include_str!("client_config.rs").replace("\r\n", "\n");
        let live = &src[..src.find("#[cfg(test)]\nmod tests {").unwrap()];
        let hot = &live[live.find("pub fn member_counts_now(").unwrap()..];
        let hot = &hot[..hot.find("\n}\n").unwrap()];
        assert!(!hot.contains("get().await") && !hot.contains(".await"));
        let get = &live[live.find("pub async fn get()").unwrap()..];
        let get = &get[..get.find("\n}\n").unwrap()];
        assert!(get.contains("ClientConfig::default()"), "a failed fetch is answered as it always was");
    }
}
