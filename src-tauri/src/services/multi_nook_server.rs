use crate::services::ad_detect;
use crate::services::ll_origin::{
    self, arc_bytes, empty_cors, media_response, opt_raw_query, parse_directive, parse_part_path,
    playlist_response, LlOrigin, PlaylistServe,
};
use crate::services::stream_server::{clear_pseg, new_pseg, SharedPseg};
use anyhow::Result;
use log::{debug, info, warn};
use once_cell::sync::Lazy;
// rand 0.10 moved random_range onto RngExt.
use rand::RngExt;
use reqwest::Client;
use std::collections::HashMap;
use std::net::SocketAddr;
use std::sync::Arc;
use tokio::sync::Mutex;
use warp::Filter;

/// What kind of upstream a tile is serving. Twitch gets SSAI ad detection,
/// segment projection and the LL-HLS origin; every other platform gets the
/// plain generic path. Mirrors the solo relay's `UpstreamProfile`, which is
/// process-global and therefore unusable here: tiles need this per instance,
/// since one grid can hold a Twitch tile and a Kick tile at once.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum TileProfile {
    Twitch,
    GenericHls,
}

/// Re-signs this tile's manifest url. Same shape as the solo relay's
/// `Refresher`, but held PER TILE: the solo one is a process-global static, so a
/// grid with two Kick tiles would have them overwrite each other's re-signer.
pub type TileRefresher =
    Arc<dyn Fn() -> futures::future::BoxFuture<'static, Option<String>> + Send + Sync>;

/// What a tile's resolve produced, kept so the tile can be handed to the SOLO
/// player without resolving again. The upstream playlist itself lives in
/// `StreamInstance::proxy_url` and is read alongside this (see
/// `take_promotion_target`); this carries only what the resolve knew and the
/// relay cannot re-derive: the quality menu and the entitlement decision the
/// ad-source badge is drawn from.
#[derive(Clone)]
pub struct TilePromotion {
    /// The quality the resolver actually served for this tile.
    pub quality: String,
    /// The quality menu discovered for it, so the solo player's selector is
    /// populated without a second probe.
    pub available: Vec<String>,
    /// Entitlement / proxy decision. `None` for a non-Twitch tile, whose solo
    /// path carries no ad-source badge either.
    pub status: Option<crate::services::auth_proxy::PlaybackStatus>,
    /// The small-tile cap this stream was resolved under, if any. A capped
    /// stream is never handed to the solo player, which wants the viewer's own
    /// quality.
    pub capped: Option<u32>,
    /// The served rendition's CODECS attribute, when known. A swap in place is
    /// only safe within one codec family: the player's decoder is not told.
    pub codecs: Option<String>,
}

/// A tile as the solo player takes it over: the upstream the tile serves now,
/// what its resolve knew, and the profile and re-signer that go with that
/// upstream.
pub struct PromotionTarget {
    pub upstream: String,
    pub promotion: TilePromotion,
    pub profile: TileProfile,
    pub refresher: Option<TileRefresher>,
}

/// Represents a single stream proxy instance
struct StreamInstance {
    handle: tokio::task::JoinHandle<()>,
    port: u16,
    proxy_url: Arc<Mutex<Option<String>>>,
    /// Per-tile ad-detection state (shared marker logic via `ad_detect`).
    ad_state: Arc<std::sync::Mutex<ad_detect::AdDetectionState>>,
    /// Per-tile LL-HLS origin, same engine as the solo relay. Active only when the
    /// tile's channel is a low-latency broadcast; inactive tiles use the plain
    /// playlist proxy below.
    ll_origin: Arc<LlOrigin>,
    /// Which upstream treatment this tile gets. See `TileProfile`.
    profile: TileProfile,
    /// Re-signs the upstream url when it starts being refused. Kick's master url
    /// carries a JWT that expires mid-session; without this a tile plays until
    /// expiry and then stops for good.
    refresher: Option<TileRefresher>,
    /// One re-sign at a time per tile. Everyone who queues behind the winner
    /// gets the winner's url rather than stampeding the platform.
    resign_lock: Arc<Mutex<()>>,
    /// Set right after the tile resolves, read only when the tile is promoted
    /// to the solo player. `None` until `set_promotion` runs, and for a tile
    /// that failed to resolve at all.
    promotion: Option<TilePromotion>,
    /// Codec families this tile already restarted to get away from. A second
    /// failure on one of them means its re-resolve found nothing else to play,
    /// so restarting again would only loop.
    codec_steps: Vec<&'static str>,
    /// A plugin swap that arrived while this tile was parked, applied on the
    /// tile's next playlist request (`take_held_swap`, `apply_held_swap`).
    pending_swap: Option<String>,
    /// What this tile's relay has seen of its upstream playlist, read by the
    /// provider end rule (`provider_tile_ended`).
    end_state: Arc<std::sync::Mutex<ProviderEndState>>,
    /// This tile's absolute segment URLs, served back as `pseg/<n>` (see
    /// `stream_server::rewrite_absolute_segments_for`). Per tile, so two tiles
    /// never resolve each other's segments.
    pseg: SharedPseg,
}

pub struct MultiNookServer;

/// Some tile holds a swap in `pending_swap`: lets a playlist request skip the
/// registry lock when none does. Cleared by a pass that finds none held.
static TILE_SWAP_HELD: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(false);

/// A Twitch tile as `link_adapt` moves it (`MultiNookServer::adapt_tile`). Its
/// player reports whole segments only on the whole-segment path, where they
/// come straight from the CDN through a `vseg/` redirect.
struct TwitchTileRoute {
    stream_id: String,
}

impl crate::services::link_adapt::Route for TwitchTileRoute {
    fn switch(&self, to: crate::services::link_adapt::Rung, same_decoder: bool) -> crate::services::link_adapt::SwitchFuture {
        let id = self.stream_id.clone();
        Box::pin(async move { MultiNookServer::adapt_tile(&id, &to.url, same_decoder).await })
    }

    fn player_measures_link(&self) -> bool {
        true
    }

    fn segment_secs(&self) -> Option<f64> {
        Some(crate::services::link_adapt::TWITCH_SEGMENT_SECS)
    }

    fn parked(&self) -> bool {
        tile_parked(&self.stream_id)
    }
}

pub fn twitch_tile_route(stream_id: &str) -> Arc<dyn crate::services::link_adapt::Route> {
    Arc::new(TwitchTileRoute {
        stream_id: stream_id.to_string(),
    })
}

/// Whether nothing is being read for this tile's player: its origin is parked,
/// or no player has asked for its playlist for the park span. A tile served by
/// its own relay (no origin registered) is parked once its player has not asked
/// for a playlist for the park span. A player that asked for a playlist inside
/// the park span is loading, whatever its origin says. False for a tile known
/// to neither.
pub fn tile_parked(stream_id: &str) -> bool {
    tile_parked_at(stream_id, ll_origin::mono_ms())
}

fn tile_parked_at(stream_id: &str, now: u64) -> bool {
    let last_request = TILE_REQUESTS
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .get(stream_id)
        .copied();
    let span = ll_origin::park_idle_ms();
    if last_request.is_some_and(|last| !ll_origin::idle_for_park(last, now, span)) {
        return false;
    }
    let by_origin = TILE_ORIGINS
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .get(stream_id)
        .map(|origin| origin.parked_or_idle());
    if let Some(parked) = by_origin {
        return parked;
    }
    last_request.is_some_and(|last| ll_origin::idle_for_park(last, now, span))
}

/// The tile's origin, rebuilt at the live edge (see `LlOrigin::rebuild_at_edge`).
/// False when the tile has no origin armed.
pub fn rebuild_tile_at_edge(stream_id: &str) -> bool {
    let origin = TILE_ORIGINS
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .get(stream_id)
        .cloned();
    origin.is_some_and(|origin| origin.rebuild_at_edge())
}

/// A player asked a relay of its own (YouTube's local HLS, TikTok) for this
/// tile's playlist. The tile is not parked while these keep arriving.
pub(crate) fn note_tile_playlist_request(stream_id: &str) {
    note_tile_playlist_request_at(stream_id, ll_origin::mono_ms());
}

fn note_tile_playlist_request_at(stream_id: &str, ms: u64) {
    TILE_REQUESTS
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .insert(stream_id.to_string(), ms);
}

/// The event a provider tile's end is reported on; the payload is `{ "slotId" }`.
const TILE_ENDED_EVENT: &str = "multi-nook://tile-ended";

// The end rule itself is shared with the relays every build compiles.
pub(crate) use crate::services::tile_end::{provider_tile_ended, ProviderEndState, TileFetch};

/// Tell the page this provider tile's stream ended.
fn announce_tile_ended(stream_id: &str) {
    use tauri::Emitter;
    let Some(app) = crate::services::providers::app_handle() else {
        return;
    };
    let _ = app.emit(TILE_ENDED_EVENT, serde_json::json!({ "slotId": stream_id }));
}

/// The tiles served by an adapter's own relay (YouTube's high quality, TikTok)
/// whose end was already announced. Cleared per tile when it stops or starts
/// again, and whole when the grid stops.
static TILE_ENDS_REPORTED: Lazy<std::sync::Mutex<std::collections::HashSet<String>>> =
    Lazy::new(|| std::sync::Mutex::new(std::collections::HashSet::new()));

/// Whether this is the first end reported for `stream_id` since it last
/// started. Never for the solo stream, which has no tile to end.
fn first_tile_end(stream_id: &str) -> bool {
    if stream_id == crate::services::stream_server::SOLO_STREAM_ID {
        return false;
    }
    TILE_ENDS_REPORTED
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .insert(stream_id.to_string())
}

/// A tile served by an adapter's own relay found its stream ended: tell the
/// page, once per start of the tile.
pub(crate) fn report_tile_ended(stream_id: &str) {
    if first_tile_end(stream_id) {
        announce_tile_ended(stream_id);
    }
}

/// A tile is starting: the end of its previous run is no longer reported.
pub(crate) fn forget_tile_ended(stream_id: &str) {
    TILE_ENDS_REPORTED
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .remove(stream_id);
}

impl MultiNookServer {
    /// A tile is starting: playlist requests noted for its previous run, which
    /// a late request of that run's player may have left behind, no longer
    /// count.
    pub fn forget_tile_requests(stream_id: &str) {
        TILE_REQUESTS
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .remove(stream_id);
    }
}

/// Registry of all active stream proxy instances, keyed by stream_id
static STREAM_REGISTRY: Lazy<Arc<Mutex<HashMap<String, StreamInstance>>>> =
    Lazy::new(|| Arc::new(Mutex::new(HashMap::new())));

/// Each registered tile's LL origin, readable without the async registry lock
/// so a route can ask whether its tile is parked.
static TILE_ORIGINS: Lazy<std::sync::Mutex<HashMap<String, Arc<LlOrigin>>>> =
    Lazy::new(|| std::sync::Mutex::new(HashMap::new()));

/// When each relay-served tile's player last asked for a playlist (`mono_ms`),
/// for the tiles that have no LL origin to say whether they are parked.
static TILE_REQUESTS: Lazy<std::sync::Mutex<HashMap<String, u64>>> =
    Lazy::new(|| std::sync::Mutex::new(HashMap::new()));

/// Global HTTP client with optimized connection pooling
static HTTP_CLIENT: Lazy<Client> = Lazy::new(|| {
    Client::builder()
        .tcp_keepalive(std::time::Duration::from_secs(15))
        .pool_idle_timeout(std::time::Duration::from_secs(30))
        .timeout(std::time::Duration::from_secs(10))
        .build()
        .expect("Failed to build global HTTP client")
});

/// The delay a MultiNook Resync holds every tile at, behind live. While set,
/// tile windows reach that far back (`ll_origin::window_for_delay`).
static SYNC_DELAY: std::sync::Mutex<Option<f64>> = std::sync::Mutex::new(None);

fn sync_window() -> usize {
    match *SYNC_DELAY.lock().unwrap_or_else(|e| e.into_inner()) {
        Some(d) => ll_origin::window_for_delay(d),
        None => ll_origin::TILE_MAX_SEGMENTS,
    }
}

impl MultiNookServer {
    /// Hold (or release, with None) the shared delay a Resync lines tiles up
    /// at: every tile's playlist window follows it, tiles started later too.
    pub async fn set_sync_delay(delay: Option<f64>) {
        *SYNC_DELAY.lock().unwrap_or_else(|e| e.into_inner()) = delay;
        let window = sync_window();
        let registry = STREAM_REGISTRY.lock().await;
        for instance in registry.values() {
            instance.ll_origin.set_window(window);
        }
    }

    /// Start a new proxy server for a specific stream, or update the URL if one
    /// already exists. `session` is asked under the registry lock: a start for
    /// a session that is no longer current changes nothing and fails.
    pub async fn start_proxy(
        stream_id: &str,
        stream_url: String,
        profile: TileProfile,
        refresher: Option<TileRefresher>,
        session: Option<crate::services::stream_server::SessionCheck>,
    ) -> Result<u16> {
        Self::start_proxy_for(stream_id, stream_url, Some((profile, refresher)), true, session).await
    }

    /// Point a tile that is already registered at a new upstream, keeping its
    /// profile and re-signer. The entry is looked up under the same registry
    /// lock the start runs under, and a tile closed meanwhile is an error: a
    /// swap or a rendition change never brings a closed tile back.
    async fn start_proxy_existing(stream_id: &str, stream_url: String) -> Result<u16> {
        Self::start_proxy_for(stream_id, stream_url, None, false, None).await
    }

    /// Like `start_proxy_existing`, but the tile also takes on `profile` and
    /// `refresher`. For a tile switched to another rendition or size: a tile
    /// closed meanwhile is an error rather than a new tile. `session` is asked
    /// under the registry lock, as for `start_proxy`.
    pub async fn restart_existing(
        stream_id: &str,
        stream_url: String,
        profile: TileProfile,
        refresher: Option<TileRefresher>,
        session: Option<crate::services::stream_server::SessionCheck>,
    ) -> Result<u16> {
        Self::start_proxy_for(stream_id, stream_url, Some((profile, refresher)), false, session).await
    }

    /// The start behind `start_proxy`, `start_proxy_existing` and
    /// `restart_existing`. `retarget` is the profile and re-signer the tile takes
    /// on; `None` keeps the registered tile's own. `create` lets a tile that is
    /// not registered be started; without it a missing tile is an error.
    /// `session`, when given, must still hold under the registry lock before the
    /// tile is updated or created.
    async fn start_proxy_for(
        stream_id: &str,
        stream_url: String,
        retarget: Option<(TileProfile, Option<TileRefresher>)>,
        create: bool,
        session: Option<crate::services::stream_server::SessionCheck>,
    ) -> Result<u16> {
        // Get-or-create under the registry lock, but probe the LL origin AFTER
        // releasing it: the probe fetches the upstream playlist plus backfill
        // segments, and holding the registry across that would serialize every
        // tile's startup when a preset cold-starts a whole grid.
        let (port, origin, profile) = {
            let mut registry = STREAM_REGISTRY.lock().await;

            // A tile closed or started again since this start began has a new
            // session (or none): this start belongs to a stream that is gone.
            if let Some(current) = &session {
                if !current() {
                    return Err(anyhow::anyhow!(
                        "tile '{stream_id}' was closed or started again during its switch"
                    ));
                }
            }

            if let Some(instance) = registry.get_mut(stream_id) {
                debug!(
                    "[MultiNook] Updating proxy URL for stream '{}' on port {}",
                    stream_id, instance.port
                );
                *instance.proxy_url.lock().await = Some(stream_url.clone());
                // New stream on this tile: clear stale ad-detection state.
                *instance.ad_state.lock().unwrap() = ad_detect::AdDetectionState::default();
                // A tile can be retargeted at a different platform (preset load,
                // swap), so the profile follows the new upstream.
                if let Some((profile, refresher)) = retarget {
                    instance.profile = profile;
                    instance.refresher = refresher;
                }
                // A swap held for the old upstream is moot once the tile is retargeted.
                instance.pending_swap = None;
                // The new upstream starts with a clean record of refusals.
                *instance.end_state.lock().unwrap_or_else(|e| e.into_inner()) =
                    ProviderEndState::default();
                // The old upstream's segment URLs mean nothing for the new one.
                clear_pseg(&instance.pseg);
                (instance.port, instance.ll_origin.clone(), instance.profile)
            } else {
                let (Some((profile, refresher)), true) = (retarget, create) else {
                    return Err(anyhow::anyhow!("no relay session for tile '{stream_id}'"));
                };
                // Start a new server on a random port
                let port = rand::rng().random_range(10000..20000);
                let proxy_url: Arc<Mutex<Option<String>>> =
                    Arc::new(Mutex::new(Some(stream_url.clone())));
                let ad_state: Arc<std::sync::Mutex<ad_detect::AdDetectionState>> =
                    Arc::new(std::sync::Mutex::new(ad_detect::AdDetectionState::default()));
                let end_state: Arc<std::sync::Mutex<ProviderEndState>> =
                    Arc::new(std::sync::Mutex::new(ProviderEndState::default()));
                let origin = LlOrigin::new(ll_origin::TILE_MAX_SEGMENTS);
                origin.set_window(sync_window());
                origin.set_adapt_id(stream_id);
                // A refused first poll after a park re-signs through the tile's
                // own refresher.
                let resign_id = stream_id.to_string();
                origin.set_resigner(Some(Arc::new(move |stale: String| {
                    let id = resign_id.clone();
                    Box::pin(async move { Self::resign_tile(&id, &stale).await })
                        as futures::future::BoxFuture<'static, Option<String>>
                })));

                let addr = SocketAddr::from(([127, 0, 0, 1], port));
                let proxy_url_clone = proxy_url.clone();
                let ad_state_clone = ad_state.clone();
                let end_state_clone = end_state.clone();
                let pseg = new_pseg();
                let pseg_clone = pseg.clone();
                let origin_clone = origin.clone();
                let sid = stream_id.to_string();
                let profile_for_filter = profile;

                // Wildcard route like the solo relay: when the LL origin is active the
                // playlist references relative `part/...` and `seg/...` URIs that must
                // resolve against this same port.
                let proxy = warp::path::full()
                    .and(warp::method())
                    .and(opt_raw_query())
                    .and(warp::any().map(move || proxy_url_clone.clone()))
                    .and(warp::any().map(move || ad_state_clone.clone()))
                    .and(warp::any().map(move || sid.clone()))
                    .and(warp::any().map(move || origin_clone.clone()))
                    .and(warp::any().map(move || profile_for_filter))
                    .and(warp::any().map(move || end_state_clone.clone()))
                    .and(warp::any().map(move || pseg_clone.clone()))
                    .and_then(Self::proxy_handler)
                    .boxed();

                let handle = tokio::spawn(async move {
                    warp::serve(proxy).run(addr).await;
                });

                debug!(
                    "[MultiNook] Started proxy for stream '{}' on port {}",
                    stream_id, port
                );

                TILE_ORIGINS
                    .lock()
                    .unwrap_or_else(|e| e.into_inner())
                    .insert(stream_id.to_string(), origin.clone());
                registry.insert(
                    stream_id.to_string(),
                    StreamInstance {
                        handle,
                        port,
                        proxy_url,
                        ad_state,
                        ll_origin: origin.clone(),
                        profile,
                        refresher,
                        resign_lock: Arc::new(Mutex::new(())),
                        promotion: None,
                        codec_steps: Vec::new(),
                        pending_swap: None,
                        end_state,
                        pseg,
                    },
                );
                (port, origin, profile)
            }
        };

        // Probe the upstream: on a low-latency broadcast this builds the live edge and
        // spawns the per-tile reader BEFORE we return, so `is_low_latency` reads a
        // settled answer when `start_multi_nook` tags the proxy URL. On a
        // normal-latency channel the origin stays inactive and the plain playlist
        // proxy serves the tile.
        // Twitch only: the LL-HLS origin speaks Twitch's low-latency playlist
        // shape. Probing a Kick playlist with it wastes a fetch at best and
        // mis-serves the tile at worst.
        // Twitch only, and never on a loopback plugin relay (e.g. Ad-Free
        // Playback's filtering relay): the plugin owns the playlist and
        // activating LL-HLS over it causes ad-prefetch leaks and break stalls.
        if profile == TileProfile::Twitch && !crate::plugin_host::hand_back::is_loopback_url(&stream_url) {
            origin.start(stream_url).await;
        } else {
            // A tile moved off Twitch or onto a plugin relay must not keep (or wake) its old origin.
            origin.stop();
        }

        Ok(port)
    }

    /// Re-sign one tile's upstream url after it started being refused, returning
    /// the fresh url. Mirrors the solo relay's blocking re-sign: one at a time,
    /// and a caller that queued behind the winner gets the winner's url instead
    /// of asking the platform again.
    ///
    /// The registry lock is never held across the refresher await, or one tile
    /// re-signing would stall every other tile's requests.
    async fn resign_tile(stream_id: &str, stale: &str) -> Option<String> {
        let (refresher, resign_lock, proxy_url) = {
            let registry = STREAM_REGISTRY.lock().await;
            let inst = registry.get(stream_id)?;
            (
                inst.refresher.clone()?,
                inst.resign_lock.clone(),
                inst.proxy_url.clone(),
            )
        };

        let _guard = resign_lock.lock().await;

        // Someone else re-signed while we queued: take theirs.
        if let Some(current) = proxy_url.lock().await.clone() {
            if current != stale {
                return Some(current);
            }
        }

        let fresh = refresher().await?;
        *proxy_url.lock().await = Some(fresh.clone());
        info!(
            "[MultiNook] '{}' manifest url re-signed after a refused request",
            stream_id
        );
        Some(fresh)
    }

    /// Stop a specific stream's proxy server
    pub async fn stop_instance(stream_id: &str) -> Result<()> {
        // Every tile kind adapts, including the ones served by an adapter's own
        // relay and so never registered here.
        crate::services::link_adapt::end(stream_id);
        let mut registry = STREAM_REGISTRY.lock().await;

        TILE_ORIGINS
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .remove(stream_id);
        TILE_REQUESTS
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .remove(stream_id);
        forget_tile_ended(stream_id);
        if let Some(instance) = registry.remove(stream_id) {
            debug!(
                "[MultiNook] Stopping proxy for stream '{}' on port {}",
                stream_id, instance.port
            );
            // Closed, not just stopped: a start still probing for this tile
            // must not bring a reader back after the tile is gone.
            instance.ll_origin.close();
            instance.handle.abort();
            *instance.proxy_url.lock().await = None;
            crate::services::hls_projection::reset(stream_id);
        } else {
            debug!(
                "[MultiNook] No proxy found for stream '{}', nothing to stop",
                stream_id
            );
        }

        Ok(())
    }

    /// Remove a tile's relay instance while its session goes on: the tile is
    /// now served by an adapter's own relay, so nothing here reads for it. Its
    /// playlist requests keep counting (the adapter's relay notes them); the
    /// adapt session and the end report are left alone.
    pub async fn drop_relay(stream_id: &str) {
        let mut registry = STREAM_REGISTRY.lock().await;
        TILE_ORIGINS
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .remove(stream_id);
        if let Some(instance) = registry.remove(stream_id) {
            debug!(
                "[MultiNook] Dropping relay for stream '{}' on port {}",
                stream_id, instance.port
            );
            instance.ll_origin.close();
            instance.handle.abort();
            *instance.proxy_url.lock().await = None;
            crate::services::hls_projection::reset(stream_id);
        }
    }

    /// Stop all stream proxy servers (cleanup on exit or mode switch)
    pub async fn stop_all() -> Result<()> {
        crate::services::link_adapt::end_tiles();
        let mut registry = STREAM_REGISTRY.lock().await;
        let count = registry.len();
        TILE_ORIGINS
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .clear();
        TILE_REQUESTS
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .clear();
        TILE_ENDS_REPORTED
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .clear();

        for (id, instance) in registry.drain() {
            debug!(
                "[MultiNook] Stopping proxy for stream '{}' on port {}",
                id, instance.port
            );
            instance.ll_origin.close();
            instance.handle.abort();
            *instance.proxy_url.lock().await = None;
            crate::services::hls_projection::reset(&id);
        }

        debug!("[MultiNook] Stopped {} proxy servers", count);
        Ok(())
    }

    /// Record what this tile's resolve produced, so it can later be handed to
    /// the solo player without resolving again. Called by `start_multi_nook`
    /// once the relay is serving; a tile that is not in the registry (it was
    /// closed while resolving) is silently skipped.
    pub async fn set_promotion(stream_id: &str, promotion: TilePromotion) {
        let mut registry = STREAM_REGISTRY.lock().await;
        if let Some(instance) = registry.get_mut(stream_id) {
            instance.promotion = Some(promotion);
        }
    }

    /// Everything the solo player needs to take this tile over: the upstream
    /// playlist the relay is currently serving, plus the resolve metadata.
    ///
    /// The upstream is read from `proxy_url` rather than from a copy taken at
    /// start, because a Kick tile re-signs its url mid-session and a plugin can
    /// swap it outright; the live value is the only one that still plays.
    ///
    /// Read-only: the tile keeps running. The caller stops the grid itself,
    /// AFTER the solo relay is serving, so nothing is torn down on a path that
    /// might still fail.
    pub async fn promotion_target(stream_id: &str) -> Option<PromotionTarget> {
        let registry = STREAM_REGISTRY.lock().await;
        let instance = registry.get(stream_id)?;
        let promotion = instance.promotion.clone()?;
        let upstream = instance.proxy_url.lock().await.clone()?;
        Some(PromotionTarget {
            upstream,
            promotion,
            profile: instance.profile,
            refresher: instance.refresher.clone(),
        })
    }

    /// Every tile's id with the upstream playlist its relay serves right now.
    pub async fn tile_upstreams() -> Vec<(String, String)> {
        let registry = STREAM_REGISTRY.lock().await;
        let mut out = Vec::with_capacity(registry.len());
        for (id, instance) in registry.iter() {
            if let Some(url) = instance.proxy_url.lock().await.clone() {
                out.push((id.clone(), url));
            }
        }
        out
    }

    /// The CODECS of the rendition this tile's resolve picked, when known.
    pub async fn tile_codecs(stream_id: &str) -> Option<String> {
        let registry = STREAM_REGISTRY.lock().await;
        registry.get(stream_id)?.promotion.as_ref()?.codecs.clone()
    }

    /// Record that this tile restarts to get away from `family`. False when it
    /// already did once for that family, is not in the registry, or is not a
    /// Twitch tile (only the Twitch resolver honors the codec list, so another
    /// platform's re-resolve would land on the same codec).
    pub async fn take_codec_step(stream_id: &str, family: &'static str) -> bool {
        let mut registry = STREAM_REGISTRY.lock().await;
        let Some(instance) = registry.get_mut(stream_id) else {
            return false;
        };
        if instance.profile != TileProfile::Twitch || instance.codec_steps.contains(&family) {
            return false;
        }
        instance.codec_steps.push(family);
        true
    }

    /// The quality menu this tile's resolve discovered. `None` for a tile that
    /// is not in the registry or has not finished resolving.
    pub async fn tile_qualities(stream_id: &str) -> Option<Vec<String>> {
        let registry = STREAM_REGISTRY.lock().await;
        let promotion = registry.get(stream_id)?.promotion.as_ref()?;
        Some(promotion.available.clone())
    }

    /// Get the port for a specific stream
    pub async fn get_port(stream_id: &str) -> Option<u16> {
        let registry = STREAM_REGISTRY.lock().await;
        registry.get(stream_id).map(|i| i.port)
    }

    /// Whether the tile's LL-HLS origin is active (low-latency broadcast). Read by
    /// `start_multi_nook` after `start_proxy` settles the probe, to tag the proxy
    /// URL the player picks its hls.js mode from.
    pub async fn is_low_latency(stream_id: &str) -> bool {
        let registry = STREAM_REGISTRY.lock().await;
        registry
            .get(stream_id)
            .map(|i| i.ll_origin.is_active())
            .unwrap_or(false)
    }

    /// Get a list of all active stream IDs
    pub async fn get_active_streams() -> Vec<String> {
        let registry = STREAM_REGISTRY.lock().await;
        registry.keys().cloned().collect()
    }

    /// Get the count of active stream proxies
    pub async fn active_count() -> usize {
        let registry = STREAM_REGISTRY.lock().await;
        registry.len()
    }

    /// Move a Twitch tile to another rendition of the same broadcast for
    /// `link_adapt`. Spliced into the playlist its player already polls when
    /// the whole-segment projection serves it and the decoder stays the same
    /// (no reload; the renditions share sequence numbers and timestamps).
    /// Otherwise the relay restarts on the rendition, keeping its port, and the
    /// returned URL is the one the tile reloads on.
    pub async fn adapt_tile(stream_id: &str, playlist_url: &str, same_decoder: bool) -> Result<Option<String>> {
        let (proxy_url, ad_state, origin, port) = {
            let registry = STREAM_REGISTRY.lock().await;
            let inst = registry
                .get(stream_id)
                .ok_or_else(|| anyhow::anyhow!("no relay session for tile '{stream_id}'"))?;
            (
                inst.proxy_url.clone(),
                inst.ad_state.clone(),
                inst.ll_origin.clone(),
                inst.port,
            )
        };
        // A paused tile makes no request, a splice's included.
        if origin.parked_or_idle() {
            return Err(anyhow::Error::new(crate::services::link_adapt::RelayParked));
        }
        let splice = same_decoder && ll_origin::engine_disabled() && !origin.is_active();
        if splice {
            crate::services::hls_projection::begin_switch(stream_id);
            *proxy_url.lock().await = Some(playlist_url.to_string());
            // Record the new rendition's segments now rather than at the next
            // poll, so a fetch in between already gets them. Not during an ad
            // break: the next poll records them through the ad filter.
            if !ad_state.lock().unwrap().ads_present {
                if let Ok(res) = HTTP_CLIENT.get(playlist_url).send().await {
                    if let Ok(text) = res.text().await {
                        let base = crate::services::hls_projection::base_url_of(playlist_url);
                        let _ = crate::services::hls_projection::stabilize(stream_id, &text, &base);
                    }
                }
            }
            return Ok(None);
        }
        // A parked origin stays parked: restarting it would read again for a
        // tile that is not watching. The refusal is an error so the caller does
        // not record a switch that never happened.
        if !origin.stop_unless_parked() {
            return Err(anyhow::Error::new(crate::services::link_adapt::RelayParked));
        }
        crate::services::hls_projection::reset(stream_id);
        Self::start_proxy_existing(stream_id, playlist_url.to_string()).await?;
        let low_latency = Self::is_low_latency(stream_id).await;
        Ok(Some(format!(
            "http://localhost:{}/stream.m3u8?t={}{}",
            port,
            chrono::Utc::now().timestamp_millis(),
            if low_latency { "&ll=1" } else { "" }
        )))
    }

    /// Replace a tile's upstream playlist with one a resolution-owning plugin
    /// supplied via `set_upstream`. Reuses the tile-restart path: the relay
    /// keeps its port, resets its ad state, and re-probes the new upstream.
    ///
    /// While the tile is parked (paused) the swap is held instead and applied
    /// on the tile's next playlist request: starting a proxy now would read
    /// again for a tile that is not watching.
    pub async fn swap_upstream(stream_id: &str, playlist_url: String) -> Result<()> {
        let to_apply = {
            let mut registry = STREAM_REGISTRY.lock().await;
            let inst = registry
                .get_mut(stream_id)
                .ok_or_else(|| anyhow::anyhow!("no relay session for tile '{stream_id}'"))?;
            let parked = inst.ll_origin.parked_or_idle();
            ll_origin::hold_swap_if_parked(&mut inst.pending_swap, parked, playlist_url)
        };
        let Some(playlist_url) = to_apply else {
            TILE_SWAP_HELD.store(true, std::sync::atomic::Ordering::SeqCst);
            info!(
                "[MultiNook] '{}' upstream swap held until playback resumes",
                stream_id
            );
            return Ok(());
        };
        Self::swap_upstream_now(stream_id, playlist_url).await
    }

    /// The swap held while the tile was parked, taken now that a player is
    /// loading its playlist again (`apply_held_swap` runs it).
    async fn take_held_swap(stream_id: &str, origin: &LlOrigin) -> Option<String> {
        let parked = origin.parked_or_idle();
        let mut registry = STREAM_REGISTRY.lock().await;
        let url = match registry.get_mut(stream_id) {
            Some(inst) => ll_origin::take_held_swap(&mut inst.pending_swap, parked),
            None => None,
        };
        let any_held = registry.values().any(|i| i.pending_swap.is_some());
        TILE_SWAP_HELD.store(any_held, std::sync::atomic::Ordering::SeqCst);
        url
    }

    /// Run a held swap in the background, so the playlist request that woke it
    /// is not delayed; the player reloads through the swap's normal path. Not
    /// async on purpose: the relay's request handler calls it without taking
    /// the swap's future into its own.
    fn apply_held_swap(stream_id: &str, url: String) {
        let id = stream_id.to_string();
        tokio::spawn(async move {
            if let Err(e) = Self::swap_upstream_now(&id, url).await {
                warn!("[MultiNook] '{}' held upstream swap failed: {}", id, e);
            }
        });
    }

    /// The swap itself: restart the tile's relay on `playlist_url`.
    async fn swap_upstream_now(stream_id: &str, playlist_url: String) -> Result<()> {
        let exists = STREAM_REGISTRY.lock().await.contains_key(stream_id);
        if !exists {
            return Err(anyhow::anyhow!("no relay session for tile '{stream_id}'"));
        }
        // A pivot points the tile at a new region with its own segment numbering;
        // drop the old region's projection map so no synthetic URL survives it.
        crate::services::hls_projection::reset(stream_id);
        Self::start_proxy_existing(stream_id, playlist_url).await?;
        info!(
            "[MultiNook] '{}' upstream swapped by a playback plugin",
            stream_id
        );
        Ok(())
    }

    /// Snapshot every tile's ad-detection state, keyed by stream_id (for a
    /// command / the future auto-pivot). Parity with the solo `ad_state()`.
    pub async fn ad_snapshot() -> HashMap<String, ad_detect::AdDetectionState> {
        let registry = STREAM_REGISTRY.lock().await;
        registry
            .iter()
            .map(|(id, inst)| (id.clone(), inst.ad_state.lock().unwrap().clone()))
            .collect()
    }

    async fn proxy_handler(
        path: warp::path::FullPath,
        method: warp::http::Method,
        raw_query: String,
        proxy_url: Arc<Mutex<Option<String>>>,
        ad_state: Arc<std::sync::Mutex<ad_detect::AdDetectionState>>,
        stream_id: String,
        origin: Arc<LlOrigin>,
        profile: TileProfile,
        end_state: Arc<std::sync::Mutex<ProviderEndState>>,
        pseg: SharedPseg,
    ) -> Result<warp::http::Response<bytes::Bytes>, warp::Rejection> {
        // Handle CORS preflight instantly without touching upstream.
        if method == warp::http::Method::OPTIONS {
            return Ok(warp::http::Response::builder()
                .status(200)
                .header("Access-Control-Allow-Origin", "*")
                .header("Access-Control-Allow-Methods", "GET, OPTIONS")
                .header("Access-Control-Allow-Headers", "*")
                .header("Access-Control-Max-Age", "86400")
                .body(bytes::Bytes::new())
                .unwrap());
        }

        let request_path = path.as_str().trim_start_matches('/');

        // ── LL-HLS origin path: identical routing to the solo relay ──
        // When the tile's origin is live it owns the media playlist, parts, and
        // complete segments (served from memory); the upstream proxy below only
        // handles the non-LL case.
        if origin.is_active() {
            // Origin-generated init segment (TS transmux path).
            if request_path == "init.mp4" {
                if let Some(bytes) = origin.get_init() {
                    return Ok(media_response(arc_bytes(bytes)));
                }
                return Ok(empty_cors(404));
            }
            if let Some(rest) = request_path.strip_prefix("part/") {
                if let Some((sn, k)) = parse_part_path(rest) {
                    if let Some(bytes) = origin.get_part(sn, k) {
                        return Ok(media_response(arc_bytes(bytes)));
                    }
                }
                return Ok(empty_cors(404));
            }
            if let Some(rest) = request_path.strip_prefix("seg/") {
                if let Some(sn) = rest.strip_suffix(".ts").and_then(|s| s.parse::<u64>().ok()) {
                    if let Some(bytes) = origin.get_segment(sn) {
                        return Ok(media_response(bytes));
                    }
                }
                return Ok(empty_cors(404));
            }
            if request_path == "stream.m3u8" || request_path.is_empty() {
                let msn = parse_directive(&raw_query, "_HLS_msn");
                let part = parse_directive(&raw_query, "_HLS_part");
                // A tile that loads again after a pause wakes its parked origin.
                origin.wake_for_request(true);
                if TILE_SWAP_HELD.load(std::sync::atomic::Ordering::Relaxed) {
                    if let Some(url) = Self::take_held_swap(&stream_id, &origin).await {
                        Self::apply_held_swap(&stream_id, url);
                    }
                }
                match origin.serve_playlist_checked(msn, part).await {
                    PlaylistServe::Playlist(pl) => {
                        return Ok(playlist_response(pl.into_bytes()));
                    }
                    // A woken origin still waiting on its reader: the player
                    // retries, and the request never reaches the upstream.
                    PlaylistServe::NotReady => return Ok(empty_cors(503)),
                    // Origin went inactive between the check and now: fall through.
                    PlaylistServe::Inactive => {}
                }
            }
        }

        // Stable whole-segment projection: a synthetic `vseg/<tile>/<sn>.ts`
        // 302-redirects to the freshest real CDN URL (see stream_server). A
        // distinct `vseg/` prefix, so it never collides with the LL origin's
        // `seg/`; the per-tile session id keeps two tiles' equal sequence numbers
        // from resolving to each other.
        if let Some((sid, sn)) = crate::services::hls_projection::parse_vseg_path(request_path) {
            return Ok(
                match crate::services::hls_projection::redirect_target(&sid, sn) {
                    Some(u) => warp::http::Response::builder()
                        .status(302)
                        .header("Location", u)
                        .header("Access-Control-Allow-Origin", "*")
                        .header(
                            "Cache-Control",
                            "no-cache, no-store, must-revalidate, max-age=0",
                        )
                        .body(bytes::Bytes::new())
                        .unwrap(),
                    None => empty_cors(404),
                },
            );
        }

        // A provider tile's absolute segment URLs, rewritten out of its playlist
        // below. Served from here because googlevideo sends no CORS header, so
        // the player cannot fetch them from the CDN itself.
        if profile == TileProfile::GenericHls {
            if let Some(response) =
                crate::services::stream_server::serve_pseg_for(&pseg, request_path, &stream_id).await
            {
                return Ok(response);
            }
        }

        // Otherwise tiles only relay the media playlist on the non-LL path;
        // stabilized segment URLs in it 302 back here via the `vseg/` route above.
        if request_path != "stream.m3u8" && !request_path.is_empty() {
            return Ok(empty_cors(404));
        }

        // A playlist request on the plain path: a player is loading, so the
        // tile is not parked, and a swap held while it was can run.
        origin.note_plain_request();
        if TILE_SWAP_HELD.load(std::sync::atomic::Ordering::Relaxed) {
            if let Some(url) = Self::take_held_swap(&stream_id, &origin).await {
                Self::apply_held_swap(&stream_id, url);
            }
        }

        // A keep-alive connection can deliver one last poll after the tile relay
        // stops (the abort only kills the accept loop). A warp rejection would be
        // a bare 404 without CORS headers, which the webview logs as a CORS error;
        // answer with a CORS'd 404 instead.
        let Some(url) = proxy_url.lock().await.clone() else {
            return Ok(empty_cors(404));
        };

        // At most one re-sign per request. A refused playlist is the signal that
        // the upstream url expired (Kick's master carries a JWT with a lifetime
        // shorter than a viewing session); without this the tile would serve the
        // refusal body and stop for good with no way back.
        let mut url = url;
        let mut resigned = false;
        // The tile's re-sign was tried and gave nothing (or the tile has none).
        let mut resign_failed = false;
        let (status, mut bytes) = loop {
            let response = match HTTP_CLIENT.get(&url).send().await {
                Ok(res) => res,
                Err(e) => {
                    debug!("[MultiNook] Upstream request failed: {}", e);
                    return Ok(warp::http::Response::builder()
                        .status(502)
                        .header("Access-Control-Allow-Origin", "*")
                        .body(bytes::Bytes::new())
                        .unwrap());
                }
            };

            let status = response.status();
            let body = match response.bytes().await {
                Ok(b) => b.to_vec(),
                Err(e) => {
                    debug!("[MultiNook] Failed to read body bytes: {}", e);
                    return Ok(warp::http::Response::builder()
                        .status(502)
                        .header("Access-Control-Allow-Origin", "*")
                        .body(bytes::Bytes::new())
                        .unwrap());
                }
            };

            if status.is_success() || resigned {
                break (status, body);
            }
            warn!(
                "[MultiNook] '{}' upstream returned {}; attempting to re-sign",
                stream_id, status
            );
            match Self::resign_tile(&stream_id, &url).await {
                Some(fresh) => {
                    url = fresh;
                    resigned = true;
                }
                // No refresher (Twitch tiles), or re-signing failed: serve what
                // the upstream said rather than inventing a different failure.
                None => {
                    resign_failed = true;
                    break (status, body);
                }
            }
        };

        // A provider tile's stream has ended when its playlist says so or its
        // upstream keeps refusing it. Twitch tiles are told by the channel poll.
        if profile == TileProfile::GenericHls {
            let fetch = if status.is_success() {
                TileFetch::Playlist {
                    endlist: std::str::from_utf8(&bytes).is_ok_and(|t| t.contains("#EXT-X-ENDLIST")),
                }
            } else if resign_failed && matches!(status.as_u16(), 404 | 410) {
                TileFetch::Refused { at_ms: ll_origin::mono_ms() }
            } else {
                TileFetch::Failed
            };
            let first_end = {
                let mut seen = end_state.lock().unwrap_or_else(|e| e.into_inner());
                let (next, first_end) = provider_tile_ended(std::mem::take(&mut *seen), fetch);
                *seen = next;
                first_end
            };
            if first_end {
                announce_tile_ended(&stream_id);
            }
        }

        // Detect ad markers for the per-tile state — same shared logic as the solo
        // player, read-only: the tile relay is ad-neutral and serves the upstream's
        // segments untouched. For playback only; the core never reports ads to a plugin.
        // Segments never reach this point (a provider tile's come back through
        // `pseg/` above), so every body is a playlist worth scanning; free. The one rewrite is lowering Twitch's
        // over-declared #EXT-X-TARGETDURATION (6s for ~2s segments) to the real segment
        // size: hls.js derives its live-playlist RELOAD cadence from targetduration, so
        // the inflated 6 makes it re-poll too slowly to keep a small per-tile buffer fed
        // and the tile stalls shortly after starting. Tile low latency, when enabled, is
        // served by the per-tile parts origin above and never reaches here.
        if let Ok(text) = std::str::from_utf8(&bytes) {
            // SSAI marker detection is Twitch-specific; other platforms do not
            // stitch ads into the media playlist, so running it there only
            // produces phantom state.
            if profile == TileProfile::Twitch {
                let mut st = ad_state.lock().unwrap();
                if let Some(n) = ad_detect::update(&mut st, text) {
                    info!(
                        "[MultiNook] ad markers detected on '{}' (break #{}): {:?}",
                        stream_id, n, st.matched_markers
                    );
                }
            }
            // Retarget, then pin segment URLs stable across refreshes. Gated like the
            // solo path: only on a live playlist (not VOD/#EXT-X-ENDLIST) and only when
            // the experimental low-latency engine is off, so our `vseg/` rewrite never
            // races the per-tile origin's `seg/` scheme for the same media sequence.
            let is_live = crate::services::hls_kind::classify(text)
                == crate::services::hls_kind::PlaylistKind::Live;
            // Segment projection is part of the Twitch profile too (it exists to
            // survive Twitch's ad-stitched sequence rewrites).
            let stabilize_ok = profile == TileProfile::Twitch
                && is_live
                && crate::services::ll_origin::engine_disabled();
            let work: String =
                ad_detect::retarget_playlist(text).unwrap_or_else(|| text.to_string());
            bytes = if stabilize_ok {
                let base = crate::services::hls_projection::base_url_of(&url);
                crate::services::hls_projection::stabilize(&stream_id, &work, &base).into_bytes()
            } else if profile == TileProfile::GenericHls && status.is_success() {
                // Same as the solo relay: absolute segment URLs come back through
                // here. Kick's IVS is CORS-open, YouTube's googlevideo is not, and a
                // tile that handed those to the player never started (SN-263).
                crate::services::stream_server::rewrite_absolute_segments_for(&pseg, &work, &stream_id)
                    .into_bytes()
            } else {
                work.into_bytes()
            };
        }

        Ok(warp::http::Response::builder()
            .status(status)
            .header("Content-Type", "application/x-mpegURL")
            .header("Access-Control-Allow-Origin", "*")
            .header("Access-Control-Allow-Methods", "GET, OPTIONS")
            .header(
                "Cache-Control",
                "no-cache, no-store, must-revalidate, max-age=0",
            )
            .header("Pragma", "no-cache")
            .header("Expires", "0")
            .body(bytes.into())
            .unwrap())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_tile_route_is_parked_when_its_origin_is() {
        let id = "test-parked-tile-route";
        let route = twitch_tile_route(id);
        assert!(!route.parked(), "a tile with no origin is not parked");

        let origin = LlOrigin::new(ll_origin::TILE_MAX_SEGMENTS);
        TILE_ORIGINS
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .insert(id.to_string(), origin.clone());
        assert!(!route.parked(), "a running origin is not parked");

        origin.mark_parked_for_test();
        assert!(route.parked());

        TILE_ORIGINS
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .remove(id);
        assert!(!route.parked(), "a removed tile is not parked");
    }

    #[test]
    fn a_swap_during_a_tile_park_is_held_and_taken_once_after() {
        let rt = tokio::runtime::Builder::new_current_thread().enable_time().build().unwrap();
        rt.block_on(async {
            let id = "test-held-tile-swap";
            let origin = LlOrigin::new(ll_origin::TILE_MAX_SEGMENTS);
            let proxy_url = Arc::new(Mutex::new(Some("https://example.test/old.m3u8".to_string())));
            STREAM_REGISTRY.lock().await.insert(
                id.to_string(),
                StreamInstance {
                    handle: tokio::spawn(async {}),
                    port: 0,
                    proxy_url: proxy_url.clone(),
                    ad_state: Arc::new(std::sync::Mutex::new(ad_detect::AdDetectionState::default())),
                    ll_origin: origin.clone(),
                    profile: TileProfile::Twitch,
                    refresher: None,
                    resign_lock: Arc::new(Mutex::new(())),
                    promotion: None,
                    codec_steps: Vec::new(),
                    pending_swap: None,
                    end_state: Arc::new(std::sync::Mutex::new(ProviderEndState::default())),
                    pseg: new_pseg(),
                },
            );
            let held = |registry: &HashMap<String, StreamInstance>| registry.get(id).unwrap().pending_swap.clone();

            // Parked: the swap is held, the upstream is unchanged, no proxy started.
            origin.mark_parked_for_test();
            MultiNookServer::swap_upstream(id, "https://example.test/new.m3u8".to_string())
                .await
                .unwrap();
            assert_eq!(proxy_url.lock().await.as_deref(), Some("https://example.test/old.m3u8"));
            assert_eq!(held(&*STREAM_REGISTRY.lock().await).as_deref(), Some("https://example.test/new.m3u8"));

            // A newer swap replaces the held one.
            MultiNookServer::swap_upstream(id, "https://example.test/newer.m3u8".to_string())
                .await
                .unwrap();
            assert_eq!(held(&*STREAM_REGISTRY.lock().await).as_deref(), Some("https://example.test/newer.m3u8"));

            // Still parked: a request takes nothing.
            assert_eq!(MultiNookServer::take_held_swap(id, &origin).await, None);

            // Playing again: the next request takes it once.
            origin.stop();
            assert_eq!(
                MultiNookServer::take_held_swap(id, &origin).await.as_deref(),
                Some("https://example.test/newer.m3u8")
            );
            assert_eq!(MultiNookServer::take_held_swap(id, &origin).await, None);

            STREAM_REGISTRY.lock().await.remove(id);
        });
    }

    #[test]
    fn a_closed_tile_origin_never_gets_a_reader_back() {
        let origin = LlOrigin::new(ll_origin::TILE_MAX_SEGMENTS);
        origin.close();
        let outcome = tokio::runtime::Builder::new_current_thread()
            .enable_all()
            .build()
            .unwrap()
            .block_on(origin.clone().start("http://127.0.0.1:1/x.m3u8".to_string()));
        assert!(!outcome.active);
        assert!(!origin.is_active());
        assert!(!origin.unpark());

        // Every other precondition for a wake is back after the close: an edge,
        // an upstream and a park. The close still wins.
        origin.arm_for_test("http://127.0.0.1:1/x.m3u8");
        origin.mark_parked_for_test();
        assert!(!origin.unpark(), "a closed origin never wakes");
        assert!(!origin.has_reader_for_test(), "no reader was started");
    }

    #[test]
    fn a_swap_or_an_adapt_never_brings_a_closed_tile_back() {
        let rt = tokio::runtime::Builder::new_current_thread().enable_all().build().unwrap();
        rt.block_on(async {
            let id = "test-closed-tile-swap";
            let url = "https://example.test/new.m3u8".to_string();
            let origin = LlOrigin::new(ll_origin::TILE_MAX_SEGMENTS);
            STREAM_REGISTRY.lock().await.insert(
                id.to_string(),
                StreamInstance {
                    handle: tokio::spawn(async {}),
                    port: 0,
                    proxy_url: Arc::new(Mutex::new(Some("https://example.test/old.m3u8".to_string()))),
                    ad_state: Arc::new(std::sync::Mutex::new(ad_detect::AdDetectionState::default())),
                    ll_origin: origin.clone(),
                    profile: TileProfile::GenericHls,
                    refresher: None,
                    resign_lock: Arc::new(Mutex::new(())),
                    promotion: None,
                    codec_steps: Vec::new(),
                    pending_swap: None,
                    end_state: Arc::new(std::sync::Mutex::new(ProviderEndState::default())),
                    pseg: new_pseg(),
                },
            );
            TILE_ORIGINS
                .lock()
                .unwrap_or_else(|e| e.into_inner())
                .insert(id.to_string(), origin.clone());

            // The tile closes before the swap gets to start it.
            MultiNookServer::stop_instance(id).await.unwrap();
            let gone = |registry: &HashMap<String, StreamInstance>| {
                !registry.contains_key(id)
                    && !TILE_ORIGINS.lock().unwrap_or_else(|e| e.into_inner()).contains_key(id)
            };

            assert!(MultiNookServer::swap_upstream_now(id, url.clone()).await.is_err());
            assert!(gone(&*STREAM_REGISTRY.lock().await), "the swap recreated the tile");

            assert!(MultiNookServer::start_proxy_existing(id, url.clone()).await.is_err());
            assert!(gone(&*STREAM_REGISTRY.lock().await), "the start recreated the tile");

            assert!(MultiNookServer::adapt_tile(id, &url, false).await.is_err());
            assert!(gone(&*STREAM_REGISTRY.lock().await), "the adapt recreated the tile");

            let restarted =
                MultiNookServer::restart_existing(id, url.clone(), TileProfile::GenericHls, None, None).await;
            assert!(restarted.is_err(), "a restart of a closed tile must fail");
            assert!(gone(&*STREAM_REGISTRY.lock().await), "the restart recreated the tile");
        });
    }

    #[test]
    fn a_provider_tile_is_parked_when_its_origin_is() {
        let id = "test-parked-provider-tile";
        assert!(!tile_parked(id), "a tile with no origin is not parked");

        let origin = LlOrigin::new(ll_origin::TILE_MAX_SEGMENTS);
        TILE_ORIGINS
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .insert(id.to_string(), origin.clone());
        assert!(!tile_parked(id), "a running origin is not parked");

        origin.mark_parked_for_test();
        assert!(tile_parked(id));

        TILE_ORIGINS
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .remove(id);
        assert!(!tile_parked(id), "a removed tile is not parked");
    }

    #[test]
    fn a_relay_served_tile_is_parked_after_the_span_without_requests() {
        let id = "test-parked-relay-tile";
        let span = ll_origin::park_idle_ms();
        assert!(!tile_parked_at(id, 10 * span), "a tile known to neither is not parked");

        let started = 1_000;
        note_tile_playlist_request_at(id, started);
        assert!(!tile_parked_at(id, started + span - 1), "inside the span it is playing");
        assert!(tile_parked_at(id, started + span), "a whole span without a request parks it");

        // Requests that keep arriving keep it playing.
        for poll in 1..=4u64 {
            let at = started + poll * (span / 2);
            note_tile_playlist_request_at(id, at);
            assert!(!tile_parked_at(id, at + span - 1), "polled {poll}: still playing");
        }
        let last = started + 4 * (span / 2);
        assert!(tile_parked_at(id, last + span));

        TILE_REQUESTS
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .remove(id);
    }

    #[test]
    fn stopping_a_relay_served_tile_removes_its_request_entry() {
        let rt = tokio::runtime::Builder::new_current_thread().enable_all().build().unwrap();
        rt.block_on(async {
            let id = "test-stopped-relay-tile";
            note_tile_playlist_request_at(id, 1_000);
            assert!(TILE_REQUESTS.lock().unwrap_or_else(|e| e.into_inner()).contains_key(id));

            MultiNookServer::stop_instance(id).await.unwrap();
            assert!(
                !TILE_REQUESTS.lock().unwrap_or_else(|e| e.into_inner()).contains_key(id),
                "a stopped tile keeps no entry"
            );
            assert!(!tile_parked_at(id, 1_000 + 10 * ll_origin::park_idle_ms()));
        });
    }

    fn refused(at_ms: u64) -> TileFetch {
        TileFetch::Refused { at_ms }
    }

    #[test]
    fn a_playlist_with_an_endlist_ends_the_tile_once() {
        let (state, ended) = provider_tile_ended(
            ProviderEndState::default(),
            TileFetch::Playlist { endlist: false },
        );
        assert!(!ended);
        let (state, ended) = provider_tile_ended(state, TileFetch::Playlist { endlist: true });
        assert!(ended);
        let (_, again) = provider_tile_ended(state, TileFetch::Playlist { endlist: true });
        assert!(!again, "the end is reported once per tile");
    }

    #[test]
    fn six_refusals_over_twelve_seconds_end_the_tile() {
        let mut state = ProviderEndState::default();
        for i in 0..5u64 {
            let (next, ended) = provider_tile_ended(state, refused(1_000 + i * 2_400));
            assert!(!ended, "refusal {} is too early", i + 1);
            state = next;
        }
        let (_, ended) = provider_tile_ended(state, refused(1_000 + 5 * 2_400));
        assert!(ended, "the sixth refusal, 12 s after the first, ends it");
    }

    #[test]
    fn six_refusals_in_five_seconds_do_not_end_the_tile() {
        let mut state = ProviderEndState::default();
        for i in 0..8u64 {
            let (next, ended) = provider_tile_ended(state, refused(1_000 + i * 700));
            assert!(!ended, "refusal {} came too fast to be an end", i + 1);
            state = next;
        }
        let (_, ended) = provider_tile_ended(state, refused(1_000 + 12_000));
        assert!(ended, "once the run spans 12 s it ends");
    }

    #[test]
    fn a_served_playlist_resets_the_refusals() {
        let mut state = ProviderEndState::default();
        for i in 0..5u64 {
            state = provider_tile_ended(state, refused(1_000 + i * 4_000)).0;
        }
        let (state, ended) = provider_tile_ended(state, TileFetch::Playlist { endlist: false });
        assert!(!ended);
        assert_eq!(state, ProviderEndState::default());
        let (_, ended) = provider_tile_ended(state, refused(30_000));
        assert!(!ended, "the run starts over after a reset");
    }

    #[test]
    fn another_answer_between_refusals_continues_the_count() {
        // 404, 403, 404: the 403 neither counts nor clears the run.
        let (state, ended) = provider_tile_ended(ProviderEndState::default(), refused(1_000));
        assert!(!ended);
        let (state, ended) = provider_tile_ended(state, TileFetch::Failed);
        assert!(!ended);
        assert_eq!(state.refusals, 1);
        assert_eq!(state.first_refusal_ms, 1_000);
        let (state, _) = provider_tile_ended(state, refused(3_400));
        assert_eq!(state.refusals, 2);
        assert_eq!(state.first_refusal_ms, 1_000);

        // Refusals broken up by other answers still reach the end.
        let mut state = state;
        for i in 2..5u64 {
            state = provider_tile_ended(state, TileFetch::Failed).0;
            state = provider_tile_ended(state, refused(1_000 + i * 2_400)).0;
        }
        let (_, ended) = provider_tile_ended(state, refused(1_000 + 5 * 2_400));
        assert!(ended, "six refusals over twelve seconds end it, whatever came between");
    }

    #[test]
    fn a_tile_end_is_reported_once_per_start() {
        let id = "test-reported-tile-end";
        forget_tile_ended(id);
        assert!(first_tile_end(id), "the first end is reported");
        assert!(!first_tile_end(id), "the same end is not reported twice");

        forget_tile_ended(id);
        assert!(first_tile_end(id), "a tile that started again can end again");

        let rt = tokio::runtime::Builder::new_current_thread().enable_all().build().unwrap();
        rt.block_on(async {
            MultiNookServer::stop_instance(id).await.unwrap();
        });
        assert!(first_tile_end(id), "stopping the tile forgets its report");
        forget_tile_ended(id);

        assert!(!first_tile_end(crate::services::stream_server::SOLO_STREAM_ID), "the solo stream has no tile to end");
    }

    #[test]
    fn a_tile_with_a_fresh_playlist_request_never_reads_as_parked() {
        let id = "test-requested-parked-origin";
        let span = ll_origin::park_idle_ms();
        let origin = LlOrigin::new(ll_origin::TILE_MAX_SEGMENTS);
        origin.mark_parked_for_test();
        TILE_ORIGINS
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .insert(id.to_string(), origin);
        assert!(tile_parked_at(id, 10 * span), "an idle origin with no request is parked");

        let asked = 20 * span;
        note_tile_playlist_request_at(id, asked);
        assert!(!tile_parked_at(id, asked + span - 1), "a player asked inside the span");
        assert!(tile_parked_at(id, asked + span), "a whole span without a request parks it again");

        TILE_ORIGINS
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .remove(id);
        MultiNookServer::forget_tile_requests(id);
    }

    async fn registered(id: &str, url: &str) -> Arc<Mutex<Option<String>>> {
        let proxy_url = Arc::new(Mutex::new(Some(url.to_string())));
        let origin = LlOrigin::new(ll_origin::TILE_MAX_SEGMENTS);
        let instance = StreamInstance {
            handle: tokio::spawn(async {}),
            port: 0,
            proxy_url: proxy_url.clone(),
            ad_state: Arc::new(std::sync::Mutex::new(ad_detect::AdDetectionState::default())),
            ll_origin: origin,
            profile: TileProfile::GenericHls,
            refresher: None,
            resign_lock: Arc::new(Mutex::new(())),
            promotion: None,
            codec_steps: Vec::new(),
            pending_swap: None,
            end_state: Arc::new(std::sync::Mutex::new(ProviderEndState::default())),
            pseg: new_pseg(),
        };
        STREAM_REGISTRY.lock().await.insert(id.to_string(), instance);
        proxy_url
    }

    #[test]
    fn a_switch_whose_session_was_replaced_changes_nothing() {
        let rt = tokio::runtime::Builder::new_current_thread().enable_all().build().unwrap();
        rt.block_on(async {
            let id = "test-replaced-switch-session";
            let url = registered(id, "https://example.test/new-start.m3u8").await;

            // The switch began under session 1; the tile was stopped and started
            // again, so session 2 is the current one.
            let current = Arc::new(std::sync::atomic::AtomicU64::new(2));
            let began_under = 1;
            let check = || -> crate::services::stream_server::SessionCheck {
                let current = current.clone();
                Arc::new(move || current.load(std::sync::atomic::Ordering::SeqCst) == began_under)
            };

            let restarted = MultiNookServer::restart_existing(
                id,
                "https://example.test/old-switch.m3u8".to_string(),
                TileProfile::GenericHls,
                None,
                Some(check()),
            )
            .await;
            assert!(restarted.is_err(), "a replaced session's switch is refused");
            assert_eq!(
                url.lock().await.as_deref(),
                Some("https://example.test/new-start.m3u8"),
                "the new start's url is untouched"
            );

            let started = MultiNookServer::start_proxy(
                id,
                "https://example.test/old-switch.m3u8".to_string(),
                TileProfile::GenericHls,
                None,
                Some(check()),
            )
            .await;
            assert!(started.is_err());
            assert_eq!(url.lock().await.as_deref(), Some("https://example.test/new-start.m3u8"));

            // The same switch under the current session goes through.
            current.store(began_under, std::sync::atomic::Ordering::SeqCst);
            MultiNookServer::restart_existing(
                id,
                "https://example.test/switched.m3u8".to_string(),
                TileProfile::GenericHls,
                None,
                Some(check()),
            )
            .await
            .unwrap();
            assert_eq!(url.lock().await.as_deref(), Some("https://example.test/switched.m3u8"));

            STREAM_REGISTRY.lock().await.remove(id);
        });
    }

    #[test]
    fn a_switch_after_a_close_creates_nothing() {
        let rt = tokio::runtime::Builder::new_current_thread().enable_all().build().unwrap();
        rt.block_on(async {
            let id = "test-closed-switch-session";
            // The tile closed: its session is gone, so no check holds.
            let closed: crate::services::stream_server::SessionCheck = Arc::new(|| false);

            let started = MultiNookServer::start_proxy(
                id,
                "https://example.test/live.m3u8".to_string(),
                TileProfile::GenericHls,
                None,
                Some(closed),
            )
            .await;
            assert!(started.is_err(), "a switch after a close must fail");
            assert!(MultiNookServer::get_port(id).await.is_none(), "the switch created a tile");
            assert!(!TILE_ORIGINS.lock().unwrap_or_else(|e| e.into_inner()).contains_key(id));
        });
    }

    #[test]
    fn dropping_a_relay_keeps_the_tiles_request_clock() {
        let rt = tokio::runtime::Builder::new_current_thread().enable_all().build().unwrap();
        rt.block_on(async {
            let id = "test-dropped-relay-tile";
            registered(id, "https://example.test/live.m3u8").await;
            note_tile_playlist_request_at(id, 1_000);

            MultiNookServer::drop_relay(id).await;
            assert!(MultiNookServer::get_port(id).await.is_none());
            assert!(!TILE_ORIGINS.lock().unwrap_or_else(|e| e.into_inner()).contains_key(id));
            assert!(
                TILE_REQUESTS.lock().unwrap_or_else(|e| e.into_inner()).contains_key(id),
                "the adapter's relay keeps noting this tile's requests"
            );
            MultiNookServer::forget_tile_requests(id);
        });
    }
}
