//! "How you watch" data fetched from streamnook.app, cached in Rust so every
//! window and sheet reads one copy, and filtered against the member's hidden
//! preferences before leaving Rust.
//!
//! Own mode (`/api/v1/watch/stats/me`) checks Rust's active Twitch identity id,
//! attaches the account's bearer token, checks `owner: true` and `member` on the
//! reply, drops the result if the account generation changed in flight, and
//! falls back to the stale same-account cache when a refresh fails.
//!
//! Public mode (`/api/v1/watch/stats/<id>`) never sends a bearer, gates on the
//! member registry, caches up to 64 unfiltered member answers stamped with
//! `member_epoch` for 60 s (sharing concurrent misses per `(id, epoch)`), and
//! filters on EVERY call with `member_theme::try_profile_prefs` so hides apply
//! at once and prefs read failures fail closed.

use crate::services::{
    account_roster, cosmetics_registry as registry, member_profile, member_theme, profile_view,
    sn_transport, twitch_service::TwitchService,
};
use lru::LruCache;
use reqwest::{Client, Request};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::HashMap;
use std::future::Future;
use std::num::NonZeroUsize;
use std::sync::{Arc, LazyLock, Mutex};
use std::time::{Duration, Instant};
use tokio::sync::watch;

const API_BASE: &str = "https://streamnook.app";
const CACHE_TTL: Duration = Duration::from_secs(60);
const PUBLIC_CACHE_CAP: usize = 64;

/// Top-level view keys removed by each visibility switch, shared with TS.
static PART_PATHS: LazyLock<HashMap<String, Vec<String>>> = LazyLock::new(|| {
    serde_json::from_str(include_str!(
        "../../../src/components/profile/watch/fixtures/part_paths.json"
    ))
    .expect("valid part_paths.json")
});

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct WatchHours {
    pub tracked: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct WatchRhythm {
    pub curve: Vec<u32>,
    pub peak: u32,
    pub persona: String,
    pub parts: [u32; 4],
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct WatchPlatformRow {
    pub key: String,
    pub hours: u64,
    pub share: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct WatchLongest {
    pub days: u32,
    pub from: String,
    pub to: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct WatchChannelRow {
    pub login: String,
    pub name: String,
    pub hours: u64,
    pub share: u32,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub avatar: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct WatchCurrent {
    pub days: u32,
    pub from: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct WatchMonth {
    pub last_minutes: u64,
    pub so_far_minutes: u64,
    pub pace_minutes: u64,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub delta: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct WatchNextUp {
    pub kind: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub name: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub target: Option<u64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub have: Option<u64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub eta: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct WatchView {
    pub since: String,
    pub utc: bool,
    pub hours: WatchHours,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub rhythm: Option<WatchRhythm>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub platforms: Option<Vec<WatchPlatformRow>>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub week: Option<Vec<u32>>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub longest: Option<WatchLongest>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub channels: Option<Vec<WatchChannelRow>>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub channel_count: Option<u64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub today: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub today_minutes: Option<u64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub current: Option<WatchCurrent>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub grid: Option<Vec<u8>>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub month: Option<WatchMonth>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub next: Option<WatchNextUp>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct WatchAnswer {
    pub v: u32,
    pub state: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub owner: Option<bool>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub member: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub view: Option<WatchView>,
}

impl WatchAnswer {
    pub fn none() -> Self {
        Self {
            v: 1,
            state: "none".to_string(),
            owner: None,
            member: None,
            view: None,
        }
    }
}

/// Filters a public `WatchAnswer` by `hidden_sections`, honoring legacy section
/// keys (`is_stat_hidden`) and `part_paths.json`. When `hours` (or legacy
/// `roast`) is hidden, or every watch part is hidden, returns `{ v: 1, state: "none" }`.
pub fn filter_by_hidden(answer: WatchAnswer, hidden: &[String]) -> WatchAnswer {
    if answer.state != "shown" {
        return answer;
    }
    if member_profile::is_stat_hidden(hidden, "hours") {
        return WatchAnswer::none();
    }
    let off: Vec<&String> = PART_PATHS
        .keys()
        .filter(|k| member_profile::is_stat_hidden(hidden, k))
        .collect();
    if off.len() == PART_PATHS.len() {
        return WatchAnswer::none();
    }
    let Some(view) = answer.view else {
        return WatchAnswer::none();
    };
    let Ok(Value::Object(mut map)) = serde_json::to_value(&view) else {
        return WatchAnswer::none();
    };
    for key in off {
        if let Some(paths) = PART_PATHS.get(key) {
            for path in paths {
                map.remove(path);
            }
        }
    }
    match serde_json::from_value::<WatchView>(Value::Object(map)) {
        Ok(filtered_view) => WatchAnswer {
            v: answer.v,
            state: answer.state,
            owner: answer.owner,
            member: answer.member,
            view: Some(filtered_view),
        },
        Err(_) => WatchAnswer::none(),
    }
}

fn is_digits_id(id: &str) -> bool {
    !id.is_empty() && id.len() <= 15 && id.bytes().all(|b| b.is_ascii_digit())
}

/// Builds the owner request (`GET /api/v1/watch/stats/me`, bearer, no query, no zone header).
pub(crate) fn build_own_request(client: &Client, base: &str, bearer: &str) -> Result<Request, String> {
    client
        .get(format!("{base}/api/v1/watch/stats/me"))
        .bearer_auth(bearer)
        .build()
        .map_err(|e| format!("build_own_request: {e}"))
}

/// Builds the public request (`GET /api/v1/watch/stats/<id>`, no bearer).
pub(crate) fn build_public_request(client: &Client, base: &str, user_id: &str) -> Result<Request, String> {
    client
        .get(format!("{base}/api/v1/watch/stats/{user_id}"))
        .build()
        .map_err(|e| format!("build_public_request: {e}"))
}

// ---- Own cache --------------------------------------------------------------

#[derive(Clone)]
struct CachedOwn {
    generation: u64,
    fetched_at: Instant,
    answer: WatchAnswer,
}

#[derive(Default)]
struct OwnStore {
    by_account: HashMap<String, CachedOwn>,
}

impl OwnStore {
    fn fresh(&self, id: &str, generation: u64, now: Instant, ttl: Duration) -> Option<WatchAnswer> {
        let e = self.by_account.get(id)?;
        (e.generation == generation && now.saturating_duration_since(e.fetched_at) < ttl)
            .then(|| e.answer.clone())
    }

    fn stale(&self, id: &str, generation: u64) -> Option<WatchAnswer> {
        let e = self.by_account.get(id)?;
        (e.generation == generation).then(|| e.answer.clone())
    }

    fn put(&mut self, id: String, generation: u64, now: Instant, answer: WatchAnswer) {
        self.by_account.insert(
            id,
            CachedOwn {
                generation,
                fetched_at: now,
                answer,
            },
        );
    }
}

static OWN_CACHE: LazyLock<Mutex<OwnStore>> = LazyLock::new(|| Mutex::new(OwnStore::default()));

fn validate_owner_answer(answer: &WatchAnswer, expected_id: &str) -> Result<(), String> {
    if answer.owner != Some(true) || answer.member.as_deref() != Some(expected_id) {
        return Err("owner answer mismatch".to_string());
    }
    Ok(())
}

async fn own_fetch_with<F, Fut>(
    store: &Mutex<OwnStore>,
    expected_id: &str,
    identity_id: Option<&str>,
    generation_now: impl Fn() -> u64,
    token_generation: u64,
    now: impl Fn() -> Instant,
    ttl: Duration,
    fetch: F,
) -> Result<WatchAnswer, String>
where
    F: FnOnce() -> Fut,
    Fut: Future<Output = Result<WatchAnswer, String>>,
{
    if identity_id != Some(expected_id) {
        return Err("account identity mismatch".to_string());
    }
    if generation_now() != token_generation {
        return Err("account changed".to_string());
    }
    let stale = {
        let guard = store.lock().unwrap_or_else(|e| e.into_inner());
        if let Some(fresh) = guard.fresh(expected_id, token_generation, now(), ttl) {
            return Ok(fresh);
        }
        guard.stale(expected_id, token_generation)
    };

    match fetch().await {
        Ok(answer) => {
            if generation_now() != token_generation {
                return Err("account changed during fetch".to_string());
            }
            validate_owner_answer(&answer, expected_id)?;
            store
                .lock()
                .unwrap_or_else(|e| e.into_inner())
                .put(expected_id.to_string(), token_generation, now(), answer.clone());
            Ok(answer)
        }
        Err(err) => {
            if generation_now() != token_generation {
                return Err("account changed".to_string());
            }
            stale.ok_or(err)
        }
    }
}

pub async fn get_own(expected_id: &str) -> Result<WatchAnswer, String> {
    let identity_id = account_roster::twitch_user_id();
    if identity_id.as_deref() != Some(expected_id) {
        return Err("account identity mismatch".to_string());
    }
    let (token, generation) = TwitchService::get_token_with_generation()
        .await
        .map_err(|e| format!("no_token: {e}"))?;
    let client = crate::services::http::client().clone();
    let req = build_own_request(&client, API_BASE, &token)?;
    own_fetch_with(
        &OWN_CACHE,
        expected_id,
        identity_id.as_deref(),
        TwitchService::account_generation,
        generation,
        Instant::now,
        CACHE_TTL,
        || async move {
            let builder = reqwest::RequestBuilder::from_parts(client, req);
            let resp = sn_transport::send(builder)
                .await
                .map_err(|e| format!("network: {e}"))?;
            if !resp.status().is_success() {
                return Err(format!("HTTP {}", resp.status().as_u16()));
            }
            resp.json::<WatchAnswer>()
                .await
                .map_err(|e| format!("decode: {e}"))
        },
    )
    .await
}

// ---- Public cache + shared flights ------------------------------------------

#[derive(Clone)]
struct CachedPublic {
    epoch: u64,
    fetched_at: Instant,
    answer: WatchAnswer,
}

#[derive(Clone)]
enum PublicFlightState {
    Running,
    Done(WatchAnswer),
    Failed(String),
}

struct PublicStore {
    cache: LruCache<String, CachedPublic>,
    flights: HashMap<(String, u64), watch::Receiver<PublicFlightState>>,
}

impl PublicStore {
    fn new(cap: usize) -> Self {
        Self {
            cache: LruCache::new(NonZeroUsize::new(cap.max(1)).expect("non-zero")),
            flights: HashMap::new(),
        }
    }
}

static PUBLIC_STORE: LazyLock<Arc<Mutex<PublicStore>>> =
    LazyLock::new(|| Arc::new(Mutex::new(PublicStore::new(PUBLIC_CACHE_CAP))));

async fn public_fetch_with<F, Fut, P, PFut>(
    store: &Arc<Mutex<PublicStore>>,
    user_id: &str,
    members_loaded: bool,
    is_member: bool,
    epoch: u64,
    now: impl Fn() -> Instant + Copy,
    ttl: Duration,
    fetch: F,
    read_prefs: P,
) -> Result<WatchAnswer, String>
where
    F: FnOnce() -> Fut,
    Fut: Future<Output = Result<WatchAnswer, String>> + Send + 'static,
    P: FnOnce() -> PFut,
    PFut: Future<Output = Result<Vec<String>, String>>,
{
    if !is_digits_id(user_id) {
        return Ok(WatchAnswer::none());
    }
    if !members_loaded {
        return Err("members not loaded".to_string());
    }
    if !is_member {
        return Ok(WatchAnswer::none());
    }

    let unfiltered = {
        let hit = {
            let mut g = store.lock().unwrap_or_else(|e| e.into_inner());
            if let Some(entry) = g.cache.get(user_id) {
                if entry.epoch == epoch && now().saturating_duration_since(entry.fetched_at) < ttl {
                    Some(entry.answer.clone())
                } else {
                    None
                }
            } else {
                None
            }
        };
        if let Some(answer) = hit {
            answer
        } else {
            let mut rx = {
                let mut g = store.lock().unwrap_or_else(|e| e.into_inner());
                let flight_key = (user_id.to_string(), epoch);
                if let Some(existing) = g.flights.get(&flight_key) {
                    existing.clone()
                } else {
                    let (tx, rx) = watch::channel(PublicFlightState::Running);
                    g.flights.insert(flight_key.clone(), rx.clone());
                    let fut = fetch();
                    let store_ref = store.clone();
                    let uid = user_id.to_string();
                    let fetched_at = now();
                    tokio::spawn(async move {
                        let res = fut.await;
                        let state = {
                            let mut g = store_ref.lock().unwrap_or_else(|e| e.into_inner());
                            g.flights.remove(&flight_key);
                            match res {
                                Ok(mut answer) => {
                                    // A public entry never carries owner tags.
                                    answer.owner = None;
                                    answer.member = None;
                                    g.cache.put(
                                        uid,
                                        CachedPublic {
                                            epoch,
                                            fetched_at,
                                            answer: answer.clone(),
                                        },
                                    );
                                    PublicFlightState::Done(answer)
                                }
                                Err(err) => PublicFlightState::Failed(err),
                            }
                        };
                        let _ = tx.send(state);
                    });
                    rx
                }
            };
            loop {
                let state = rx.borrow_and_update().clone();
                match state {
                    PublicFlightState::Running => {
                        if rx.changed().await.is_err() {
                            return Err("watch_stats fetch ended without an answer".to_string());
                        }
                    }
                    PublicFlightState::Done(answer) => break answer,
                    PublicFlightState::Failed(err) => return Err(err),
                }
            }
        }
    };

    let hidden = read_prefs().await?;
    Ok(filter_by_hidden(unfiltered, &hidden))
}

pub async fn get_public(user_id: &str) -> Result<WatchAnswer, String> {
    if !is_digits_id(user_id) {
        return Ok(WatchAnswer::none());
    }
    registry::ready(Duration::from_secs(3)).await;
    let members_loaded = registry::members_loaded();
    let is_member = members_loaded && registry::is_member(user_id);
    let epoch = profile_view::member_epoch(user_id);
    let uid = user_id.to_string();
    let uid_prefs = user_id.to_string();
    public_fetch_with(
        &PUBLIC_STORE,
        user_id,
        members_loaded,
        is_member,
        epoch,
        Instant::now,
        CACHE_TTL,
        move || async move {
            let client = crate::services::http::client().clone();
            let req = build_public_request(&client, API_BASE, &uid)?;
            let builder = reqwest::RequestBuilder::from_parts(client, req);
            let resp = sn_transport::send(builder)
                .await
                .map_err(|e| format!("network: {e}"))?;
            if resp.status().as_u16() == 404 {
                return Ok(WatchAnswer::none());
            }
            if !resp.status().is_success() {
                return Err(format!("HTTP {}", resp.status().as_u16()));
            }
            resp.json::<WatchAnswer>()
                .await
                .map_err(|e| format!("decode: {e}"))
        },
        move || async move {
            let prefs = member_theme::try_profile_prefs(&uid_prefs).await?;
            Ok(prefs.hidden_sections)
        },
    )
    .await
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicU64, AtomicUsize, Ordering};
    use tokio::sync::oneshot;

    const OWNER_FIXTURE: &str =
        include_str!("../../../src/components/profile/watch/fixtures/owner.json");
    const PUBLIC_FIXTURE: &str =
        include_str!("../../../src/components/profile/watch/fixtures/public.json");
    const SOME_HIDDEN_FIXTURE: &str =
        include_str!("../../../src/components/profile/watch/fixtures/public-some-hidden.json");
    const NONE_FIXTURE: &str =
        include_str!("../../../src/components/profile/watch/fixtures/none.json");
    const HIDDEN_CASES: &str =
        include_str!("../../../src/components/profile/watch/fixtures/hidden_cases.json");

    #[test]
    fn fixtures_round_trip_without_float_or_key_drift() {
        for raw in [OWNER_FIXTURE, PUBLIC_FIXTURE, NONE_FIXTURE] {
            let expected: Value = serde_json::from_str(raw).unwrap();
            let parsed: WatchAnswer = serde_json::from_value(expected.clone()).unwrap();
            let reserialized = serde_json::to_value(&parsed).unwrap();
            assert_eq!(reserialized, expected);
        }
    }

    #[test]
    fn filter_by_hidden_matches_shared_fixture_and_all_cases() {
        let public_val: WatchAnswer = serde_json::from_str(PUBLIC_FIXTURE).unwrap();
        let some_hidden: Value = serde_json::from_str(SOME_HIDDEN_FIXTURE).unwrap();
        let hidden: Vec<String> = serde_json::from_value(some_hidden["hidden"].clone()).unwrap();
        let expected: WatchAnswer = serde_json::from_value(some_hidden["answer"].clone()).unwrap();
        assert_eq!(filter_by_hidden(public_val.clone(), &hidden), expected);

        let cases_doc: Value = serde_json::from_str(HIDDEN_CASES).unwrap();
        for case in cases_doc["cases"].as_array().unwrap() {
            let hidden: Vec<String> = serde_json::from_value(case["hidden"].clone()).unwrap();
            let out = filter_by_hidden(public_val.clone(), &hidden);
            if case["keys"].as_str() == Some("none") {
                assert_eq!(out, WatchAnswer::none(), "hidden={hidden:?}");
            } else {
                let mut expected_keys: Vec<String> =
                    serde_json::from_value(case["keys"].clone()).unwrap();
                expected_keys.sort();
                let view_obj = serde_json::to_value(out.view.expect("shown view")).unwrap();
                let mut actual_keys: Vec<String> =
                    view_obj.as_object().unwrap().keys().cloned().collect();
                actual_keys.sort();
                assert_eq!(actual_keys, expected_keys, "hidden={hidden:?}");
            }
        }
    }

    #[test]
    fn built_requests_match_zone_and_auth_rules() {
        let client = Client::new();
        let own = build_own_request(&client, API_BASE, "tok123").unwrap();
        assert_eq!(own.url().as_str(), "https://streamnook.app/api/v1/watch/stats/me");
        assert!(own.url().query().is_none());
        assert_eq!(
            own.headers().get("authorization").and_then(|v| v.to_str().ok()),
            Some("Bearer tok123")
        );
        assert!(own.headers().get("x-sn-time-zone").is_none());

        let pub_req = build_public_request(&client, API_BASE, "123456789").unwrap();
        assert_eq!(
            pub_req.url().as_str(),
            "https://streamnook.app/api/v1/watch/stats/123456789"
        );
        assert!(pub_req.headers().get("authorization").is_none());
    }

    #[tokio::test]
    async fn own_mode_checks_identity_owner_member_generation_cache_and_stale() {
        let store = Mutex::new(OwnStore::default());
        let owner_ans: WatchAnswer = serde_json::from_str(OWNER_FIXTURE).unwrap();
        let calls = Arc::new(AtomicUsize::new(0));
        let gen = Arc::new(AtomicU64::new(1));
        let now_cell = Arc::new(Mutex::new(Instant::now()));
        let now = || *now_cell.lock().unwrap();

        // Identity mismatch -> Err without fetching.
        let c = calls.clone();
        let err = own_fetch_with(
            &store,
            "123456789",
            Some("999"),
            || gen.load(Ordering::SeqCst),
            1,
            now,
            CACHE_TTL,
            || async move {
                c.fetch_add(1, Ordering::SeqCst);
                Ok(WatchAnswer::none())
            },
        )
        .await;
        assert!(err.is_err());
        assert_eq!(calls.load(Ordering::SeqCst), 0);

        // Missing owner: true or mismatched member -> refused, not cached.
        let mut bad_owner = owner_ans.clone();
        bad_owner.owner = None;
        let err = own_fetch_with(
            &store,
            "123456789",
            Some("123456789"),
            || gen.load(Ordering::SeqCst),
            1,
            now,
            CACHE_TTL,
            || async move { Ok(bad_owner) },
        )
        .await;
        assert!(err.is_err());

        let mut wrong_member = owner_ans.clone();
        wrong_member.member = Some("777".into());
        let err = own_fetch_with(
            &store,
            "123456789",
            Some("123456789"),
            || gen.load(Ordering::SeqCst),
            1,
            now,
            CACHE_TTL,
            || async move { Ok(wrong_member) },
        )
        .await;
        assert!(err.is_err());

        // Generation changes mid-flight -> dropped, not cached.
        let g_clone = gen.clone();
        let ans_clone = owner_ans.clone();
        let err = own_fetch_with(
            &store,
            "123456789",
            Some("123456789"),
            || gen.load(Ordering::SeqCst),
            1,
            now,
            CACHE_TTL,
            || async move {
                g_clone.store(2, Ordering::SeqCst);
                Ok(ans_clone)
            },
        )
        .await;
        assert!(err.is_err());

        // Success -> cached for < 60 s.
        let c = calls.clone();
        let ans_clone = owner_ans.clone();
        let ok1 = own_fetch_with(
            &store,
            "123456789",
            Some("123456789"),
            || gen.load(Ordering::SeqCst),
            2,
            now,
            CACHE_TTL,
            || async move {
                c.fetch_add(1, Ordering::SeqCst);
                Ok(ans_clone)
            },
        )
        .await
        .unwrap();
        assert_eq!(ok1, owner_ans);
        assert_eq!(calls.load(Ordering::SeqCst), 1);

        let c = calls.clone();
        let ok2 = own_fetch_with(
            &store,
            "123456789",
            Some("123456789"),
            || gen.load(Ordering::SeqCst),
            2,
            now,
            CACHE_TTL,
            || async move {
                c.fetch_add(1, Ordering::SeqCst);
                Ok(WatchAnswer::none())
            },
        )
        .await
        .unwrap();
        assert_eq!(ok2, owner_ans);
        assert_eq!(calls.load(Ordering::SeqCst), 1);

        // Past 60 s: refetches; failure falls back to stale same-account cache.
        *now_cell.lock().unwrap() += Duration::from_secs(61);
        let c = calls.clone();
        let stale = own_fetch_with(
            &store,
            "123456789",
            Some("123456789"),
            || gen.load(Ordering::SeqCst),
            2,
            now,
            CACHE_TTL,
            || async move {
                c.fetch_add(1, Ordering::SeqCst);
                Err("network down".into())
            },
        )
        .await
        .unwrap();
        assert_eq!(stale, owner_ans);
        assert_eq!(calls.load(Ordering::SeqCst), 2);
    }

    #[tokio::test]
    async fn public_mode_gates_shares_flights_expires_by_epoch_and_filters_every_call() {
        let store = Arc::new(Mutex::new(PublicStore::new(64)));
        let public_ans: WatchAnswer = serde_json::from_str(PUBLIC_FIXTURE).unwrap();
        let base = Instant::now();
        let now_cell = Arc::new(Mutex::new(base));

        // Non-digit id -> none, no request.
        let fetches = Arc::new(AtomicUsize::new(0));
        let f = fetches.clone();
        let out = public_fetch_with(
            &store,
            "not-digits",
            true,
            true,
            0,
            || *now_cell.lock().unwrap(),
            CACHE_TTL,
            move || async move {
                f.fetch_add(1, Ordering::SeqCst);
                Ok(WatchAnswer::none())
            },
            || async { Ok(vec![]) },
        )
        .await
        .unwrap();
        assert_eq!(out, WatchAnswer::none());
        assert_eq!(fetches.load(Ordering::SeqCst), 0);

        // Members not loaded -> Err.
        let err = public_fetch_with(
            &store,
            "123456789",
            false,
            false,
            0,
            || *now_cell.lock().unwrap(),
            CACHE_TTL,
            || async { Ok(WatchAnswer::none()) },
            || async { Ok(vec![]) },
        )
        .await;
        assert!(err.is_err());

        // Non-member -> none, no request.
        let f = fetches.clone();
        let out = public_fetch_with(
            &store,
            "999999",
            true,
            false,
            0,
            || *now_cell.lock().unwrap(),
            CACHE_TTL,
            move || async move {
                f.fetch_add(1, Ordering::SeqCst);
                Ok(WatchAnswer::none())
            },
            || async { Ok(vec![]) },
        )
        .await
        .unwrap();
        assert_eq!(out, WatchAnswer::none());
        assert_eq!(fetches.load(Ordering::SeqCst), 0);

        // Concurrent requests for same (id, epoch) share one fetch; cache stores unfiltered.
        let (tx, rx) = oneshot::channel::<WatchAnswer>();
        let f1 = fetches.clone();
        let f2 = fetches.clone();
        let pa1 = public_ans.clone();
        let s1 = store.clone();
        let s2 = store.clone();
        let nc1 = now_cell.clone();
        let nc2 = now_cell.clone();
        let (r1, r2, _) = tokio::join!(
            public_fetch_with(
                &s1,
                "123456789",
                true,
                true,
                1,
                || *nc1.lock().unwrap(),
                CACHE_TTL,
                move || async move {
                    f1.fetch_add(1, Ordering::SeqCst);
                    Ok(rx.await.unwrap())
                },
                || async { Ok(vec![]) },
            ),
            public_fetch_with(
                &s2,
                "123456789",
                true,
                true,
                1,
                || *nc2.lock().unwrap(),
                CACHE_TTL,
                move || async move {
                    f2.fetch_add(1, Ordering::SeqCst);
                    Ok(pa1)
                },
                || async { Ok(vec!["watch_week".into()]) },
            ),
            async {
                tokio::time::sleep(Duration::from_millis(30)).await;
                let _ = tx.send(public_ans.clone());
            }
        );
        assert_eq!(fetches.load(Ordering::SeqCst), 1);
        assert!(r1.unwrap().view.unwrap().week.is_some());
        assert!(r2.unwrap().view.unwrap().week.is_none());

        // Cache hit still applies new hidden list on every call, and prefs error -> Err.
        let f = fetches.clone();
        let hit_filtered = public_fetch_with(
            &store,
            "123456789",
            true,
            true,
            1,
            || *now_cell.lock().unwrap(),
            CACHE_TTL,
            move || async move {
                f.fetch_add(1, Ordering::SeqCst);
                Ok(WatchAnswer::none())
            },
            || async { Ok(vec!["hours".into()]) },
        )
        .await
        .unwrap();
        assert_eq!(hit_filtered, WatchAnswer::none());
        assert_eq!(fetches.load(Ordering::SeqCst), 1);

        let prefs_err = public_fetch_with(
            &store,
            "123456789",
            true,
            true,
            1,
            || *now_cell.lock().unwrap(),
            CACHE_TTL,
            || async { Ok(WatchAnswer::none()) },
            || async { Err("prefs down".into()) },
        )
        .await;
        assert!(prefs_err.is_err());

        // Epoch change is a miss; failure returns Err (nothing cached, no stale).
        let f = fetches.clone();
        let miss_err = public_fetch_with(
            &store,
            "123456789",
            true,
            true,
            2,
            || *now_cell.lock().unwrap(),
            CACHE_TTL,
            move || async move {
                f.fetch_add(1, Ordering::SeqCst);
                Err("502".into())
            },
            || async { Ok(vec![]) },
        )
        .await;
        assert!(miss_err.is_err());
        assert_eq!(fetches.load(Ordering::SeqCst), 2);

        // `none` answer is cached.
        let f = fetches.clone();
        let none1 = public_fetch_with(
            &store,
            "555",
            true,
            true,
            0,
            || *now_cell.lock().unwrap(),
            CACHE_TTL,
            move || async move {
                f.fetch_add(1, Ordering::SeqCst);
                Ok(WatchAnswer::none())
            },
            || async { Ok(vec![]) },
        )
        .await
        .unwrap();
        assert_eq!(none1, WatchAnswer::none());
        let f = fetches.clone();
        let none2 = public_fetch_with(
            &store,
            "555",
            true,
            true,
            0,
            || *now_cell.lock().unwrap(),
            CACHE_TTL,
            move || async move {
                f.fetch_add(1, Ordering::SeqCst);
                Ok(WatchAnswer::none())
            },
            || async { Ok(vec![]) },
        )
        .await
        .unwrap();
        assert_eq!(none2, WatchAnswer::none());
        assert_eq!(fetches.load(Ordering::SeqCst), 3);
    }
}
