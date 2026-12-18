// Twitch stream resolution primitives (GQL PlaybackAccessToken to usher master,
// plus out-of-band entitlement detection). These are the building blocks
// `twitch_resolver` composes. The relay is ad-neutral: nothing here races
// proxies, splices masters, or strips segments; a playback plugin that owns
// resolution can hand the relay an upstream instead (see docs/plugins/HOOKS.md).

use anyhow::{anyhow, Context, Result};
use base64::prelude::{Engine as _, BASE64_STANDARD};
use log::{warn};
use once_cell::sync::OnceCell;
use std::collections::HashMap;
use std::sync::Mutex;
use std::time::{Duration, Instant};

pub(crate) const TWITCH_WEB_CLIENT_ID: &str = "kimne78kx3ncx6brgo4mv6wki5h1ko";
pub(crate) const PLAYBACK_ACCESS_TOKEN_HASH: &str =
    "ed230aa1e33e07eebb8928504583da78a5173989fadfb1ac94be06a04f3cdbe9";
pub(crate) const USER_AGENT: &str =
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:146.0) Gecko/20100101 Firefox/146.0";

/// The one client for Twitch's web GQL and the playback-token flow: the site's
/// user agent and an 8 s deadline. Built once; a client per call rebuilt the
/// TLS configuration (and on Linux re-parsed the CA bundle) on every stream
/// start, VOD, clip and entitlement check.
static WEB_CLIENT: std::sync::LazyLock<reqwest::Client> = std::sync::LazyLock::new(|| {
    reqwest::Client::builder()
        .timeout(Duration::from_secs(8))
        .user_agent(USER_AGENT)
        .build()
        .expect("twitch web http client")
});

pub(crate) fn web_client() -> &'static reqwest::Client {
    &WEB_CLIENT
}

// Out-of-band entitlement detection.
//
// The PlaybackAccessToken `turbo`/`subscriber` flags are vestigial — verified
// 2026-06-02 they read false even for a Turbo account fetched from twitch.tv
// itself, so they CANNOT decide ad-free routing. Instead we ask Twitch
// directly: `currentUser.hasTurbo` (account-wide) and
// `user.self.subscriptionBenefit` (per channel). Twitch applies the ad bypass
// at the usher/SSAI layer keyed on the authenticated session, so the authed
// manifest is genuinely ad-free for an entitled viewer (proven: anonymous
// manifests stitch a `twitch-stitched-ad` pod at the same instant the authed
// one stays clean). When entitled we serve the authed master directly.
const TURBO_TTL: Duration = Duration::from_secs(1800); // 30 min; Turbo rarely changes
const SUB_TTL: Duration = Duration::from_secs(600); // 10 min per channel

// Both caches key by the viewer's OAuth token, so switching accounts (a
// different token) or a token refresh re-checks entitlement instead of serving
// the previous account's status. A Turbo main account would otherwise keep an
// alternate account flagged ad-free until the TTL expired.
static TURBO_CACHE: OnceCell<Mutex<HashMap<String, (bool, Instant)>>> = OnceCell::new();
static SUB_CACHE: OnceCell<Mutex<HashMap<(String, String), (bool, Instant)>>> = OnceCell::new();

/// Drop every cached Turbo/sub verdict. Called on account switch and logout so
/// the next resolution re-checks entitlement for the now-active account rather
/// than serving a verdict cached against the previous account's token. The
/// caches key by token, so a genuinely different token would re-check on its own
/// once the TTL lapsed; this just collapses that window to zero on a known
/// account transition.
pub(crate) fn clear_entitlement_caches() {
    if let Some(cache) = TURBO_CACHE.get() {
        cache.lock().unwrap().clear();
    }
    if let Some(cache) = SUB_CACHE.get() {
        cache.lock().unwrap().clear();
    }
}

/// POST an inline GQL query with the viewer's web cookie; return the JSON body.
pub(crate) async fn gql_query(oauth_token: &str, body: serde_json::Value) -> Result<serde_json::Value> {
    gql_query_within(oauth_token, body, Duration::from_secs(8)).await
}

pub(crate) async fn gql_query_within(
    oauth_token: &str,
    body: serde_json::Value,
    timeout: Duration,
) -> Result<serde_json::Value> {
    let client = web_client();
    let resp: serde_json::Value = client
        .post("https://gql.twitch.tv/gql")
        .timeout(timeout)
        .header("Authorization", format!("OAuth {}", oauth_token))
        .header("Client-ID", TWITCH_WEB_CLIENT_ID)
        .json(&body)
        .send()
        .await
        .context("gql request failed")?
        .json()
        .await
        .context("gql response not JSON")?;
    Ok(resp)
}

/// What Twitch said about an entitlement: a definite answer, or nothing usable
/// (a failed request, an `errors` body, a non-JSON body).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Verdict {
    Yes,
    No,
    Unknown,
}

const ATTEMPT_TIMEOUT: Duration = Duration::from_secs(3);
const ATTEMPT_GAP: Duration = Duration::from_millis(400);
const STALE_DEFINITE_MAX: Duration = Duration::from_secs(24 * 3600);

pub(crate) fn turbo_verdict(body: &serde_json::Value) -> Verdict {
    match body.pointer("/data/currentUser/hasTurbo").and_then(|x| x.as_bool()) {
        Some(true) => Verdict::Yes,
        Some(false) => Verdict::No,
        None => Verdict::Unknown,
    }
}

pub(crate) fn sub_verdict(body: &serde_json::Value) -> Verdict {
    match body.pointer("/data/user/self/subscriptionBenefit") {
        Some(x) if x.is_null() => Verdict::No,
        Some(_) => Verdict::Yes,
        None => Verdict::Unknown,
    }
}

/// One entitlement lookup: a fresh cached verdict wins; otherwise up to two
/// tries `gap` apart. Only a definite answer is cached. When both tries come
/// back Unknown, the last definite verdict for this key stands if it is under
/// 24 hours old; with none, the answer stays Unknown.
async fn settle<K, F, Fut>(
    cache: &Mutex<HashMap<K, (bool, Instant)>>,
    key: K,
    ttl: Duration,
    gap: Duration,
    stale_max: Duration,
    mut attempt: F,
) -> Verdict
where
    K: std::hash::Hash + Eq,
    F: FnMut() -> Fut,
    Fut: std::future::Future<Output = Verdict>,
{
    let as_verdict = |yes: bool| if yes { Verdict::Yes } else { Verdict::No };
    if let Some((val, at)) = cache.lock().unwrap().get(&key).copied() {
        if at.elapsed() < ttl {
            return as_verdict(val);
        }
    }
    for round in 0..2 {
        if round > 0 {
            tokio::time::sleep(gap).await;
        }
        let verdict = attempt().await;
        if verdict != Verdict::Unknown {
            cache.lock().unwrap().insert(key, (verdict == Verdict::Yes, Instant::now()));
            return verdict;
        }
    }
    match cache.lock().unwrap().get(&key).copied() {
        Some((val, at)) if at.elapsed() < stale_max => as_verdict(val),
        _ => Verdict::Unknown,
    }
}

async fn ask_twitch(oauth_token: &str, body: serde_json::Value, what: &str) -> Option<serde_json::Value> {
    match gql_query_within(oauth_token, body, ATTEMPT_TIMEOUT).await {
        Ok(v) => Some(v),
        Err(e) => {
            warn!("[AuthProxy] {what} query failed: {e}");
            None
        }
    }
}

/// Account-wide Turbo status (`currentUser.hasTurbo`). A definite answer is
/// cached per OAuth token for `TURBO_TTL`. A Turbo account is ad-free on EVERY
/// channel via the authenticated stream.
pub(crate) async fn account_turbo(oauth_token: &str) -> Verdict {
    let cache = TURBO_CACHE.get_or_init(|| Mutex::new(HashMap::new()));
    settle(cache, oauth_token.to_string(), TURBO_TTL, ATTEMPT_GAP, STALE_DEFINITE_MAX, || async move {
        let body = serde_json::json!({ "query": "query{currentUser{hasTurbo}}" });
        match ask_twitch(oauth_token, body, "hasTurbo").await {
            Some(v) => turbo_verdict(&v),
            None => Verdict::Unknown,
        }
    })
    .await
}

/// Whether the viewer has an active sub to `channel`
/// (`user.self.subscriptionBenefit` non-null). A definite answer is cached per
/// token and channel for `SUB_TTL`. A subbed channel is ad-free via the
/// authenticated stream, the same usher mechanism as Turbo, scoped to that
/// channel.
pub(crate) async fn channel_subscription(channel: &str, oauth_token: &str) -> Verdict {
    let cache = SUB_CACHE.get_or_init(|| Mutex::new(HashMap::new()));
    let key = (oauth_token.to_string(), channel.to_string());
    settle(cache, key, SUB_TTL, ATTEMPT_GAP, STALE_DEFINITE_MAX, || async move {
        let body = serde_json::json!({
            "query": "query($l:String!){user(login:$l){self{subscriptionBenefit{id}}}}",
            "variables": { "l": channel }
        });
        match ask_twitch(oauth_token, body, "sub-status").await {
            Some(v) => sub_verdict(&v),
            None => Verdict::Unknown,
        }
    })
    .await
}

/// How a channel's playback resolved, surfaced to the UI (so it can say
/// "Subscribed: native ad-free" vs "Resolved by a playback plugin: EU").
#[derive(Debug, Clone, serde::Serialize)]
pub struct PlaybackStatus {
    pub channel: String,
    /// "turbo" | "subscribed" | "auth-only" | "plugin"
    pub mode: String,
    /// True when relying on Twitch's own ad-free entitlement.
    pub entitled: bool,
    /// Upstream base a resolution-owning plugin reported, when one resolved.
    pub proxy_base: Option<String>,
    /// Region label the plugin reported for that base, best-effort.
    pub proxy_region: Option<String>,
    /// Why ad-free playback is not in use on a stream it would otherwise
    /// cover: "vertical" when a phone's vertical view declined the relay
    /// (SN-40). Absent otherwise.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub reason: Option<String>,
    /// True when Twitch gave no usable answer about Turbo or a sub, so the
    /// start was routed as a non-entitled one. Never sent to the UI.
    #[serde(skip)]
    pub entitlement_unknown: bool,
}

static STATUS: OnceCell<Mutex<HashMap<String, PlaybackStatus>>> = OnceCell::new();

pub(crate) fn set_status(status: PlaybackStatus) {
    let lock = STATUS.get_or_init(|| Mutex::new(HashMap::new()));
    lock.lock().unwrap().insert(status.channel.clone(), status);
}

/// Most recent playback decision for a channel (for the UI).
pub fn get_status(channel: &str) -> Option<PlaybackStatus> {
    let lock = STATUS.get_or_init(|| Mutex::new(HashMap::new()));
    let map = lock.lock().unwrap();
    map.get(channel).cloned()
}

/// The usher query every live master fetch sends, with this playback token.
fn usher_query(sig: &str, token: &str, player_type: &str) -> String {
    format!(
        "platform=web&player_type={player_type}&allow_source=true&allow_audio_only=true\
         &playlist_include_framerate=true&supported_codecs=av1,h264,h265&fast_bread=true\
         &include_unavailable=true&sig={sig}&token={tok}",
        player_type = player_type,
        sig = sig,
        tok = urlencoding::encode(token),
    )
}

/// The v1 live master: the landscape ladder every start plays today. v1
/// ignores `multigroup_video`, so it never carries a portrait ladder.
fn v1_usher_url(channel: &str, sig: &str, token: &str, player_type: &str) -> String {
    format!(
        "https://usher.ttvnw.net/api/channel/hls/{}.m3u8?{}",
        channel,
        usher_query(sig, token, player_type)
    )
}

/// The v2 live master with every ladder (SN-40): a dual-format broadcast's
/// portrait ladder appears only here. Same query, same signature and token.
fn v2_usher_url(channel: &str, sig: &str, token: &str, player_type: &str) -> String {
    format!(
        "https://usher.ttvnw.net/api/v2/channel/hls/{}.m3u8?{}&multigroup_video=true",
        channel,
        usher_query(sig, token, player_type)
    )
}

/// A v2 master fetch running beside the v1 one (the phones' vertical view,
/// SN-40). It answers the master, or None when it failed or was no playlist:
/// a v2 problem is never the start's error. The fetch is bounded by the web
/// client's 8 s deadline.
pub(crate) struct DualFetch {
    pub handle: tokio::task::JoinHandle<Option<String>>,
    /// When the v2 request went out, for the wait rule's deadline.
    pub started: Instant,
}

impl DualFetch {
    pub fn abort(&self) {
        self.handle.abort();
    }
}

/// Start the v2 fetch of `url` on its own task using the given `Referer`/`Origin`.
pub(crate) fn spawn_v2_with_referer(url: String, label: String, referer: &'static str) -> DualFetch {
    let started = Instant::now();
    let handle = tokio::spawn(async move {
        let resp = match web_client()
            .get(&url)
            .header("Referer", referer)
            .header("Origin", referer)
            .send()
            .await
        {
            Ok(resp) => resp,
            Err(e) => {
                log::debug!("[AuthProxy] {label} v2 master failed: {e}");
                return None;
            }
        };
        if !resp.status().is_success() {
            log::debug!("[AuthProxy] {label} v2 master returned {}", resp.status());
            return None;
        }
        let text = resp.text().await.ok()?;
        text.contains("#EXT-X-STREAM-INF").then_some(text)
    });
    DualFetch { handle, started }
}

/// Start the v2 fetch of `url` on its own task (embed referer default).
pub(crate) fn spawn_v2(url: String, label: String) -> DualFetch {
    spawn_v2_with_referer(url, label, "https://player.twitch.tv")
}

/// Direct Twitch fetch: GQL playbackAccessToken then usher master. Sends the
/// viewer's own credential when present (entitled accounts get their ad-free
/// master this way); works anonymously otherwise, same as the logged-out web
/// player. Returns the master playlist body.
pub(crate) async fn fetch_auth_master(channel: &str, oauth_token: Option<&str>) -> Result<String> {
    fetch_auth_masters(channel, oauth_token, false).await.map(|(master, _)| master)
}

/// `fetch_auth_master`, and with `want_dual` also the v2 master (all ladders)
/// on the same token, fetched alongside v1 rather than after it. Only a
/// phone's solo start asks: tiles, Cast, the ad pivot, the soaks and the
/// desktop never fetch v2. The v1 master is byte-identical either way.
/// Debug-build switch `STREAMNOOK_FORCE_ANON_PLAYBACK=1`: playback is fetched
/// anonymously and the Turbo/sub check is skipped, so an ad-free account
/// (Turbo or a sub) sees what un-entitled viewers get and the Ad-Free plugin
/// path can be exercised. Release builds never honor it.
pub(crate) fn force_anon_playback() -> bool {
    cfg!(debug_assertions)
        && std::env::var("STREAMNOOK_FORCE_ANON_PLAYBACK").is_ok_and(|v| v != "0" && !v.is_empty())
}

pub(crate) async fn fetch_auth_masters(
    channel: &str,
    oauth_token: Option<&str>,
    want_dual: bool,
) -> Result<(String, Option<DualFetch>)> {
    let oauth_token = if force_anon_playback() {
        warn!("[AuthProxy] STREAMNOOK_FORCE_ANON_PLAYBACK set: requesting {channel} anonymously");
        None
    } else {
        oauth_token
    };
    // Region unlock (below) only helps an authenticated viewer: an anonymous token
    // stays not-logged-in blocked from the high tiers regardless of fetch region.
    let authenticated = oauth_token.is_some();
    let client = web_client();

    let fetch_for_player = |player_type: &'static str, platform: &'static str, referer: &'static str| {
        let client = client.clone();
        async move {
        let gql_body = serde_json::json!({
            "operationName": "PlaybackAccessToken",
            "extensions": {
                "persistedQuery": {
                    "version": 1,
                    "sha256Hash": PLAYBACK_ACCESS_TOKEN_HASH,
                }
            },
            "variables": {
                "isLive": true,
                "login": channel,
                "isVod": false,
                "vodID": "",
                "playerType": player_type,
                "platform": platform,
            }
        });

        let mut req = client
            .post("https://gql.twitch.tv/gql")
            .header("Client-ID", TWITCH_WEB_CLIENT_ID)
            .json(&gql_body);
        if let Some(token) = oauth_token {
            req = req.header("Authorization", format!("OAuth {}", token));
        }
        let gql_resp: serde_json::Value = req
            .send()
            .await
            .context("GQL request failed")?
            .json()
            .await
            .context("GQL response not JSON")?;

        let pat = gql_resp
            .get("data")
            .and_then(|d| d.get("streamPlaybackAccessToken"))
            .ok_or_else(|| anyhow!("GQL missing streamPlaybackAccessToken: {}", gql_resp))?;
        let sig = pat
            .get("signature")
            .and_then(|v| v.as_str())
            .ok_or_else(|| anyhow!("no sig"))?;
        let value = pat
            .get("value")
            .and_then(|v| v.as_str())
            .ok_or_else(|| anyhow!("no token value"))?;

        // Inspect Twitch's token `authorization` block:
        // - Subscriber-only broadcasts return `isForbidden: true` with
        //   `forbiddenReasonCode: "SUBSCRIBER_ONLY_LIVE"` (or `SUBSCRIBER_ONLY_*`);
        //   fail fast with a clear message instead of retrying or bypassing (SN-538/SN-578).
        // - Channels like `primevideo` (Amazon-hosted broadcasts) forbid
        //   `playerType: "embed"` via `isForbidden: true` without a subscriber
        //   reason; signal that so the caller retries with `"site"` (SN-628).
        let (forbidden, forbidden_reason) = parse_token_authorization(value);
        if forbidden {
            if is_subscriber_only_reason(forbidden_reason.as_deref()) {
                return Err(anyhow!(
                    "Subscriber-only stream: a subscription to {channel} is required to watch"
                ));
            }
            if player_type == "embed" {
                return Err(anyhow!("embed playback forbidden by channel authorization"));
            }
            let detail = forbidden_reason
                .as_deref()
                .map(str::to_string)
                .unwrap_or_else(|| crate::services::i18n::t("rs-auth-proxy-channel-authorization"));
            return Err(anyhow!(
                "{}",
                crate::services::i18n::t_args(
                    "rs-auth-proxy-playback-forbidden",
                    &[
                        ("channel", sn_i18n::FluentValue::from(channel)),
                        ("detail", sn_i18n::FluentValue::from(detail)),
                    ],
                )
            ));
        }

        let usher = v1_usher_url(channel, sig, value, player_type);
        // v2 goes out now, beside v1, on the same token and player_type/referer.
        let dual = want_dual.then(|| {
            spawn_v2_with_referer(
                v2_usher_url(channel, sig, value, player_type),
                channel.to_string(),
                referer,
            )
        });
        let v1 = async {
            let resp = client
                .get(&usher)
                .header("Referer", referer)
                .header("Origin", referer)
                .send()
                .await
                .context("usher request failed")?;
            if !resp.status().is_success() {
                return Err(anyhow!("usher returned {}", resp.status()));
            }
            Ok::<String, anyhow::Error>(resp.text().await?)
        };
        match v1.await {
            Ok(master) => Ok((master, dual)),
            Err(e) => {
                if let Some(dual) = &dual {
                    dual.abort();
                }
                Err(e)
            }
        }
        }
    };

    // Try `embed` first (avoids mid-roll restrictions on ordinary channels),
    // falling back to `site`/`web` when a channel like `primevideo` disables
    // embedded playback or usher returns 403/400 on `embed` (SN-628, SN-578).
    // Subscriber-only refusals are terminal and never retried on `site`.
    let (master, dual) = match fetch_for_player("embed", "web", "https://player.twitch.tv").await {
        Ok(res) => res,
        Err(embed_err) => {
            let msg = embed_err.to_string();
            let should_retry_site = !is_subscriber_only_error_msg(&msg)
                && (msg.contains("forbidden")
                    || msg.contains("403")
                    || msg.contains("400"));
            if should_retry_site {
                log::info!(
                    "[auth_proxy] {channel}: embed master failed ({msg}); retrying with site player"
                );
                fetch_for_player("site", "web", "https://www.twitch.tv").await?
            } else {
                return Err(embed_err);
            }
        }
    };

    // Region unlock: when logged in but geo-blocked from a high tier (1440p/2160p,
    // flagged AUTHZ_GEO in the include_unavailable blob), fetch a region master
    // through the streamnook.app relay and graft ONLY the unlocked high tiers onto
    // the viewer's own master. The base tiers keep their locally-signed URLs, which
    // play reliably from here; only the added tier rides the relay's region-signed
    // URL. This never swaps a tier the viewer already had, so playback of the base
    // qualities can't regress if a relay URL doesn't hold up from the viewer's
    // location. Best-effort, and only fires for an authenticated, geo-blocked viewer.
    if authenticated && geo_blocked_tier_present(&master) {
        // Authenticated but geo-blocked from the high tiers: graft the
        // region-unlocked tiers on. authenticated == oauth_token.is_some().
        let oauth = oauth_token.expect("authenticated implies an oauth token");
        match recover_geo_blocked_master(channel, oauth).await {
            Some(relay_master) => {
                let spliced = splice_missing_tiers(&master, &relay_master);
                if grafted_tier_answers(&spliced, &master).await {
                    return Ok((spliced, dual));
                }
                log::debug!("[auth_proxy] {channel}: geo-unlocked tier did not answer from here; keeping the base tiers");
            }
            None => log::debug!("[auth_proxy] {channel}: geo-unlock relay recover failed"),
        }
    }

    Ok((master, dual))
}

/// The streamnook.app relay that re-fetches a usher master from an allowed region,
/// so a viewer geo-blocked from the high tiers gets one carrying their real signed
/// URLs. See the QualityRelay Durable Object in the streamnook.app worker.
const QUALITY_RELAY_URL: &str = "https://modroom.streamnook.app/quality-master";

/// The relay's media-playlist proxy. A region-unlocked tier's playlist is routed
/// through this so its live reloads keep egressing from the relay's region (the
/// geo gate is re-checked on every reload). Segments still load direct.
const QUALITY_MEDIA_URL: &str = "https://modroom.streamnook.app/quality-media";

/// Wrap a region-signed media-playlist URL so the player fetches it (and every
/// live reload) through the relay's region instead of directly from the viewer's
/// blocked location. This is what makes an unlocked tier actually playable, not
/// just present in the menu.
/// Parse `authorization.isForbidden` and `authorization.forbiddenReasonCode` from
/// a Twitch `streamPlaybackAccessToken` / `videoPlaybackAccessToken` JSON blob.
pub(crate) fn parse_token_authorization(token_value: &str) -> (bool, Option<String>) {
    let Some(auth) = serde_json::from_str::<serde_json::Value>(token_value)
        .ok()
        .and_then(|v| v.get("authorization").cloned())
    else {
        return (false, None);
    };
    let forbidden = auth
        .get("isForbidden")
        .and_then(|v| v.as_bool())
        .unwrap_or(false);
    let reason = auth
        .get("forbiddenReasonCode")
        .and_then(|v| v.as_str())
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(String::from);
    (forbidden, reason)
}

/// True when Twitch's `forbiddenReasonCode` indicates a subscriber-only gate.
pub(crate) fn is_subscriber_only_reason(reason: Option<&str>) -> bool {
    reason.is_some_and(|r| r.to_ascii_uppercase().contains("SUBSCRIBER_ONLY"))
}

/// True when an error returned by `fetch_auth_masters` or `fetch_vod_masters`
/// represents a terminal subscriber-only gate (no retries, no ad-bypass).
pub(crate) fn is_subscriber_only_error_msg(msg: &str) -> bool {
    let lower = msg.to_ascii_lowercase();
    lower.contains("subscriber-only") || lower.contains("subscriber_only")
}

fn relay_media_url(original: &str) -> String {
    format!(
        "{}?region=weur&u={}",
        QUALITY_MEDIA_URL,
        urlencoding::encode(original)
    )
}

/// True when `master` describes a rendition Twitch hid from THIS viewer for their
/// country (`AUTHZ_GEO`), read from the `include_unavailable` session-data blob.
/// That is the only block the region relay can lift; a not-logged-in block is
/// cleared by the viewer's own login, not by the fetch region.
fn geo_blocked_tier_present(master: &str) -> bool {
    for line in master.lines() {
        let l = line.trim_start();
        if !l.contains("com.amazon.ivs.unavailable-media") {
            continue;
        }
        let Some(b64) = extract_quoted_attr(l, "VALUE") else {
            continue;
        };
        let Ok(bytes) = BASE64_STANDARD.decode(b64.as_bytes()) else {
            continue;
        };
        let Ok(entries) = serde_json::from_slice::<Vec<serde_json::Value>>(&bytes) else {
            continue;
        };
        for e in entries {
            let geo = e
                .get("AUTHORIZATION_REASONS")
                .and_then(|r| r.as_array())
                .map(|a| a.iter().any(|v| v.as_str() == Some("AUTHZ_GEO")))
                .unwrap_or(false);
            if geo {
                return true;
            }
        }
    }
    false
}

/// Pull `KEY="..."` out of an HLS tag line.
fn extract_quoted_attr(line: &str, key: &str) -> Option<String> {
    let needle = format!("{}=\"", key);
    let start = line.find(&needle)? + needle.len();
    let rest = &line[start..];
    let end = rest.find('"')?;
    Some(rest[..end].to_string())
}

/// The video height of an `#EXT-X-STREAM-INF` line, from `RESOLUTION=WxH`
/// (unquoted) or the `NAME="1440p60"` label. None for audio-only.
fn stream_inf_height(inf: &str) -> Option<u32> {
    if let Some(pos) = inf.find("RESOLUTION=") {
        let rest = &inf[pos + "RESOLUTION=".len()..];
        let val = rest.split(',').next().unwrap_or(rest);
        if let Some(h) = val.split(['x', 'X']).nth(1).and_then(|h| h.trim().parse::<u32>().ok()) {
            return Some(h);
        }
    }
    if let Some(name) = extract_quoted_attr(inf, "NAME") {
        let digits: String = name.chars().take_while(|c| c.is_ascii_digit()).collect();
        if let Ok(h) = digits.parse::<u32>() {
            return Some(h);
        }
    }
    None
}

/// Heights of every video rendition in `master`.
fn stream_inf_heights(master: &str) -> std::collections::HashSet<u32> {
    let mut set = std::collections::HashSet::new();
    for line in master.lines() {
        if line.trim_start().starts_with("#EXT-X-STREAM-INF:") {
            if let Some(h) = stream_inf_height(line) {
                set.insert(h);
            }
        }
    }
    set
}

/// The `#EXT-X-STREAM-INF` (plus any preceding `#EXT-X-MEDIA` tag and the URL)
/// blocks in `master` whose height is NOT already in `have`.
fn missing_tier_blocks(master: &str, have: &std::collections::HashSet<u32>) -> Vec<String> {
    let lines: Vec<&str> = master.lines().collect();
    let mut out = Vec::new();
    let mut i = 0;
    while i < lines.len() {
        let inf = lines[i];
        if !inf.trim_start().starts_with("#EXT-X-STREAM-INF:") {
            i += 1;
            continue;
        }
        let mut j = i + 1;
        while j < lines.len()
            && (lines[j].trim().is_empty() || lines[j].trim_start().starts_with('#'))
        {
            j += 1;
        }
        if j >= lines.len() {
            break;
        }
        if let Some(h) = stream_inf_height(inf) {
            if !have.contains(&h) {
                let mut block = String::new();
                if i > 0 {
                    let prev = lines[i - 1].trim_start();
                    if prev.starts_with("#EXT-X-MEDIA:") && prev.contains("TYPE=VIDEO") {
                        block.push_str(lines[i - 1]);
                        block.push('\n');
                    }
                }
                block.push_str(inf);
                block.push('\n');
                // Route this unlocked tier's playlist reloads through the relay's
                // region so it stays playable from a blocked location.
                block.push_str(&relay_media_url(lines[j].trim()));
                out.push(block);
            }
        }
        i = j + 1;
    }
    out
}

/// Keep `base` (the viewer's own locally-signed master, whose tiers play reliably
/// from their location) and append only the video renditions `extra` (the region
/// relay's master) has that `base` lacks — the unlocked high tiers. Never swaps a
/// base tier for a region-signed URL, so the qualities the viewer already had can't
/// regress if a relay URL fails to play from where they are.
fn splice_missing_tiers(base: &str, extra: &str) -> String {
    let have = stream_inf_heights(base);
    let blocks = missing_tier_blocks(extra, &have);
    if blocks.is_empty() {
        return base.to_string();
    }
    let mut out = base.trim_end().to_string();
    for b in &blocks {
        out.push('\n');
        out.push_str(b);
    }
    out.push('\n');
    out
}

fn grafted_playlist_urls(spliced: &str, base: &str) -> Vec<String> {
    let have: std::collections::HashSet<&str> = base.lines().map(str::trim).collect();
    spliced
        .lines()
        .map(str::trim)
        .filter(|l| !l.is_empty() && !l.starts_with('#') && !have.contains(l))
        .map(String::from)
        .collect()
}

fn is_playable_media_playlist(body: &str) -> bool {
    body.contains("#EXTM3U") && body.contains("#EXTINF")
}

async fn grafted_tier_answers(spliced: &str, base: &str) -> bool {
    let Some(url) = grafted_playlist_urls(spliced, base).into_iter().next() else {
        return true;
    };
    let Ok(resp) = crate::services::http::client()
        .get(&url)
        .timeout(std::time::Duration::from_secs(4))
        .send()
        .await
    else {
        return false;
    };
    if !resp.status().is_success() {
        return false;
    }
    resp.text().await.map(|b| is_playable_media_playlist(&b)).unwrap_or(false)
}

/// Ask the relay to re-fetch `channel`'s master from an allowed region. AUTHZ_GEO
/// is baked into the playback token when it is MINTED (by the mint request's IP),
/// so the relay has to mint it in-region — which needs the viewer's login. We hand
/// the relay the OAuth token over HTTPS; it mints + fetches from Europe and never
/// stores it. Returns the region master when it is a usable playlist, else None so
/// the caller keeps the local one.
async fn recover_geo_blocked_master(channel: &str, oauth: &str) -> Option<String> {
    let mut req = crate::services::http::client()
        .post(QUALITY_RELAY_URL)
        .json(&serde_json::json!({
            "channel": channel,
            "oauth": oauth,
            "region": "weur",
        }));
    if let Some(key) = option_env!("STREAMNOOK_RELAY_KEY") {
        req = req.header("X-SN-Relay-Key", key);
    }
    let resp = req.send().await.ok()?;
    if !resp.status().is_success() {
        return None;
    }
    let master = resp.text().await.ok()?;
    master.contains("#EXT-X-STREAM-INF").then_some(master)
}

/// Pull an attribute value out of an `EXT-X-STREAM-INF` line. Handles both
/// quoted (CODECS="...", VIDEO="...") and unquoted (RESOLUTION=1920x1080) forms.
pub(crate) fn extract_attr(line: &str, key: &str) -> Option<String> {
    let needle_q = format!("{}=\"", key);
    if let Some(pos) = line.find(&needle_q) {
        let rest = &line[pos + needle_q.len()..];
        let end = rest.find('"')?;
        return Some(rest[..end].to_string());
    }
    let needle = format!("{}=", key);
    let pos = line.find(&needle)?;
    let rest = &line[pos + needle.len()..];
    let end = rest.find(',').unwrap_or(rest.len());
    Some(rest[..end].to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::services::twitch_resolver as tr;

    /// A geo-blocked viewer's own master: the 1440p source is hidden, so its
    /// 1080p tier is a transcode.
    const VIEWER: &str = "#EXTM3U\n\
#EXT-X-STREAM-INF:BANDWIDTH=160000,CODECS=\"mp4a.40.2\",IVS-NAME=\"audio_only\",IVS-VARIANT-SOURCE=\"transcode\"\n\
https://v/audio.m3u8\n\
#EXT-X-STREAM-INF:BANDWIDTH=6000000,RESOLUTION=1920x1080,CODECS=\"avc1.4D402A,mp4a.40.2\",FRAME-RATE=60.000,IVS-NAME=\"1080p60\",IVS-VARIANT-SOURCE=\"transcode\"\n\
https://v/1080.m3u8\n\
#EXT-X-STREAM-INF:BANDWIDTH=3400000,RESOLUTION=1280x720,CODECS=\"avc1.4D401F,mp4a.40.2\",FRAME-RATE=60.000,IVS-NAME=\"720p60\",IVS-VARIANT-SOURCE=\"transcode\"\n\
https://v/720.m3u8\n";

    /// The region relay's master for the same channel.
    const REGION: &str = "#EXTM3U\n\
#EXT-X-STREAM-INF:BANDWIDTH=9000000,RESOLUTION=2560x1440,CODECS=\"hev1.1.6.L150.90,mp4a.40.2\",FRAME-RATE=60.000,IVS-NAME=\"1440p60\",IVS-VARIANT-SOURCE=\"source\"\n\
https://r/1440.m3u8\n\
#EXT-X-STREAM-INF:BANDWIDTH=6000000,RESOLUTION=1920x1080,CODECS=\"avc1.4D402A,mp4a.40.2\",FRAME-RATE=60.000,IVS-NAME=\"1080p60\",IVS-VARIANT-SOURCE=\"transcode\"\n\
https://r/1080.m3u8\n";

    #[test]
    fn the_v1_url_is_unchanged_and_v2_adds_every_ladder_on_the_same_token() {
        let v1 = v1_usher_url("zerator", "SIG", "{\"a\":1}", "embed");
        assert_eq!(
            v1,
            "https://usher.ttvnw.net/api/channel/hls/zerator.m3u8?platform=web&player_type=embed\
             &allow_source=true&allow_audio_only=true&playlist_include_framerate=true\
             &supported_codecs=av1,h264,h265&fast_bread=true&include_unavailable=true\
             &sig=SIG&token=%7B%22a%22%3A1%7D"
        );
        assert!(!v1.contains("multigroup_video"), "v1 stays byte-identical");
        let v2 = v2_usher_url("zerator", "SIG", "{\"a\":1}", "embed");
        assert!(v2.starts_with("https://usher.ttvnw.net/api/v2/channel/hls/zerator.m3u8?"), "{v2}");
        assert!(v2.ends_with("&multigroup_video=true"), "{v2}");
        assert!(v2.contains("&sig=SIG&token=%7B%22a%22%3A1%7D"), "same signature and token: {v2}");
    }

    #[test]
    fn only_the_region_unlocked_tier_is_checked_before_it_is_offered() {
        let spliced = splice_missing_tiers(VIEWER, REGION);
        let graft = format!("{}?region=weur&u={}", QUALITY_MEDIA_URL, "https%3A%2F%2Fr%2F1440.m3u8");
        assert_eq!(grafted_playlist_urls(&spliced, VIEWER), vec![graft]);
        assert!(grafted_playlist_urls(VIEWER, VIEWER).is_empty(), "nothing grafted, nothing to check");
    }

    #[test]
    fn a_refused_or_empty_unlocked_tier_is_not_offered() {
        assert!(is_playable_media_playlist("#EXTM3U\n#EXT-X-TARGETDURATION:2\n#EXTINF:2.000,live\nhttps://s/1.ts\n"));
        assert!(!is_playable_media_playlist("#EXTM3U\n#EXT-X-TARGETDURATION:2\n"), "no segments");
        assert!(!is_playable_media_playlist("<html>403 Forbidden</html>"), "an error page");
        assert!(!is_playable_media_playlist(""));
    }

    /// Landscape golden (SN-40): the geo-spliced master keeps choosing what
    /// it chose before the vertical view (one source tier, the grafted one).
    #[test]
    fn landscape_golden_geo_spliced() {
        let spliced = splice_missing_tiers(VIEWER, REGION);
        let graft = format!("{}?region=weur&u={}", QUALITY_MEDIA_URL, "https%3A%2F%2Fr%2F1440.m3u8");
        assert!(spliced.ends_with(&format!("{graft}\n")), "{spliced}");
        let v = tr::parse_master(&spliced);
        assert_eq!(v.len(), 4);
        let url = |q: &str| tr::select_variant(&v, q).map(|(i, l)| format!("{l}={}", v[i].url));
        assert_eq!(url("best"), Some(format!("best={graft}")));
        assert_eq!(url("worst").as_deref(), Some("worst=https://v/720.m3u8"));
        assert_eq!(url("1080p60").as_deref(), Some("1080p60=https://v/1080.m3u8"));
        assert_eq!(url("1440p60"), Some(format!("1440p60={graft}")));
        let phone = vec!["1440p60", "1080p60", "720p60", "best", "audio_only", "worst"];
        let desktop = vec!["auto", "best", "1080p60", "720p60", "audio_only"];
        assert_eq!(tr::quality_names_on(true, &v), phone);
        assert_eq!(tr::quality_names_on(false, &v), desktop);
        assert_eq!(tr::quality_names(&v), if cfg!(mobile) { phone } else { desktop });
    }

    use std::sync::atomic::{AtomicUsize, Ordering};

    type TestCache = Mutex<HashMap<String, (bool, Instant)>>;

    async fn settle_aged(
        cache: &TestCache,
        script: Vec<Verdict>,
        ttl: Duration,
        stale_max: Duration,
    ) -> (Verdict, usize) {
        let calls = AtomicUsize::new(0);
        let verdict = settle(cache, "tok".to_string(), ttl, Duration::ZERO, stale_max, || {
            let i = calls.fetch_add(1, Ordering::SeqCst);
            let answer = script.get(i).copied().unwrap_or(Verdict::Unknown);
            async move { answer }
        })
        .await;
        (verdict, calls.load(Ordering::SeqCst))
    }

    async fn settle_script(cache: &TestCache, script: Vec<Verdict>) -> (Verdict, usize) {
        settle_aged(cache, script, Duration::from_secs(60), STALE_DEFINITE_MAX).await
    }

    #[test]
    fn verdicts_read_the_gql_bodies() {
        let j = |s: &str| serde_json::from_str::<serde_json::Value>(s).unwrap();
        assert_eq!(turbo_verdict(&j(r#"{"data":{"currentUser":{"hasTurbo":true}}}"#)), Verdict::Yes);
        assert_eq!(turbo_verdict(&j(r#"{"data":{"currentUser":{"hasTurbo":false}}}"#)), Verdict::No);
        assert_eq!(turbo_verdict(&j(r#"{"errors":[{"message":"x"}]}"#)), Verdict::Unknown);
        assert_eq!(turbo_verdict(&j(r#"{"data":{"currentUser":null}}"#)), Verdict::Unknown);
        let sub = r#"{"data":{"user":{"self":{"subscriptionBenefit":{"id":"1"}}}}}"#;
        assert_eq!(sub_verdict(&j(sub)), Verdict::Yes);
        let none = r#"{"data":{"user":{"self":{"subscriptionBenefit":null}}}}"#;
        assert_eq!(sub_verdict(&j(none)), Verdict::No);
        assert_eq!(sub_verdict(&j(r#"{"errors":[{"message":"x"}]}"#)), Verdict::Unknown);
    }

    #[tokio::test]
    async fn a_failed_lookup_is_not_cached() {
        let cache = TestCache::default();
        let (verdict, calls) = settle_script(&cache, vec![]).await;
        assert_eq!((verdict, calls), (Verdict::Unknown, 2));
        assert!(cache.lock().unwrap().is_empty());
        let (verdict, calls) = settle_script(&cache, vec![Verdict::Yes]).await;
        assert_eq!((verdict, calls), (Verdict::Yes, 1), "the next lookup asks again");
    }

    #[tokio::test]
    async fn one_failure_then_success_is_entitled() {
        let cache = TestCache::default();
        let (verdict, calls) = settle_script(&cache, vec![Verdict::Unknown, Verdict::Yes]).await;
        assert_eq!((verdict, calls), (Verdict::Yes, 2));
        let (verdict, calls) = settle_script(&cache, vec![]).await;
        assert_eq!((verdict, calls), (Verdict::Yes, 0), "a fresh definite answer is served from the cache");
    }

    #[tokio::test]
    async fn unknown_returns_the_last_definite_verdict() {
        let cache = TestCache::default();
        cache.lock().unwrap().insert("tok".into(), (true, Instant::now()));
        let (verdict, calls) = settle_aged(&cache, vec![], Duration::ZERO, STALE_DEFINITE_MAX).await;
        assert_eq!((verdict, calls), (Verdict::Yes, 2), "past its TTL it asks, then falls back");
        let (verdict, _) = settle_aged(&cache, vec![], Duration::ZERO, Duration::ZERO).await;
        assert_eq!(verdict, Verdict::Unknown, "a verdict over 24 hours old no longer stands");
        let (verdict, _) = settle_aged(&cache, vec![Verdict::No], Duration::ZERO, Duration::ZERO).await;
        assert_eq!(verdict, Verdict::No);
    }

    #[test]
    fn token_authorization_detects_subscriber_only_and_embed_blocks() {
        let sub_only = r#"{"authorization":{"isForbidden":true,"forbiddenReasonCode":"SUBSCRIBER_ONLY_LIVE"}}"#;
        let (forbidden, reason) = parse_token_authorization(sub_only);
        assert!(forbidden);
        assert_eq!(reason.as_deref(), Some("SUBSCRIBER_ONLY_LIVE"));
        assert!(is_subscriber_only_reason(reason.as_deref()));

        let embed_only = r#"{"authorization":{"isForbidden":true,"forbiddenReasonCode":"UNAUTHORIZED_ENTITLEMENTS"}}"#;
        let (forbidden, reason) = parse_token_authorization(embed_only);
        assert!(forbidden);
        assert!(!is_subscriber_only_reason(reason.as_deref()));

        assert!(is_subscriber_only_error_msg("Subscriber-only stream: a subscription to foo is required"));
        assert!(!is_subscriber_only_error_msg("embed playback forbidden by channel authorization"));
    }
}
