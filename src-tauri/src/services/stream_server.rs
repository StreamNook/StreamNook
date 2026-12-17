use crate::services::ll_origin::{
    arc_bytes, empty_cors, media_response, opt_raw_query, parse_directive, parse_part_path,
    playlist_response, PlaylistServe,
};
use anyhow::Result;
use log::{error, info, warn};
use once_cell::sync::Lazy;
// rand 0.10 moved random_range onto the RngExt extension trait.
use rand::RngExt;
use reqwest::Client;
use std::net::SocketAddr;
use std::sync::Arc;
use tauri::{Emitter};
use tokio::sync::Mutex;
use warp::Filter;

pub struct StreamServer;

static SERVER_HANDLE: Lazy<Arc<Mutex<Option<tokio::task::JoinHandle<()>>>>> =
    Lazy::new(|| Arc::new(Mutex::new(None)));
static PROXY_URL: Lazy<Arc<Mutex<Option<String>>>> = Lazy::new(|| Arc::new(Mutex::new(None)));
static CURRENT_PORT: Lazy<Arc<Mutex<Option<u16>>>> = Lazy::new(|| Arc::new(Mutex::new(None)));

/// How to obtain a FRESH signed manifest url for whatever is playing.
///
/// Kick's playback url is an IVS master carrying a JWT with an expiry. When it
/// lapses mid-session the origin starts refusing every fetch and playback simply
/// stops — there was recovery machinery for this (`qualities_for(slug, force)`)
/// but nothing ever called it with `force`, so an expired url was terminal.
///
/// Registered by the playback starter rather than resolved here, so this file
/// stays provider-agnostic.
pub type Refresher = Arc<dyn Fn() -> futures::future::BoxFuture<'static, Option<String>> + Send + Sync>;
static REFRESHER: Lazy<Arc<Mutex<Option<Refresher>>>> = Lazy::new(|| Arc::new(Mutex::new(None)));
/// One re-resolve at a time; a refusal usually arrives on several requests at once.
static REFRESHING: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(false);

/// Register (or clear) how to re-sign the current stream's manifest url.
pub async fn set_manifest_refresher(f: Option<Refresher>) {
    *REFRESHER.lock().await = f;
}

/// An upstream refused us. If the stream knows how to re-sign itself, do it once
/// and swap the new url in; later requests read it from the same holder.
///
/// Returns whether a refresh was started, purely for logging.
async fn refresh_manifest_after_refusal(status: u16) -> bool {
    use std::sync::atomic::Ordering;
    let Some(refresher) = REFRESHER.lock().await.clone() else {
        return false;
    };
    if REFRESHING.swap(true, Ordering::SeqCst) {
        return false;
    }
    warn!(
        "[StreamServer] upstream returned {}; re-signing the manifest url",
        status
    );
    tokio::spawn(async move {
        match refresher().await {
            Some(fresh) => {
                *PROXY_URL.lock().await = Some(fresh);
                info!("[StreamServer] manifest url re-signed; playback should recover");
            }
            None => warn!("[StreamServer] could not re-sign the manifest url"),
        }
        REFRESHING.store(false, Ordering::SeqCst);
    });
    true
}
/// One re-sign at a time, and the WINNER's url is handed to everyone who queued
/// behind it. Separate from `REFRESHING` (which guards the fire-and-forget
/// segment path) because the playlist path needs the resulting url, not just to
/// know that a refresh started.
static RESIGN_LOCK: Lazy<Mutex<()>> = Lazy::new(|| Mutex::new(()));

/// Re-sign now and hand back the fresh url.
///
/// Unlike `refresh_manifest_after_refusal`, this AWAITS the result so the caller
/// can retry its fetch inline. Callers queued behind the lock re-read the holder
/// first: if the winner already replaced the stale url, they reuse it rather than
/// re-signing again (a refusal usually arrives on several requests at once).
async fn resign_blocking(stale: &str) -> Option<String> {
    let _guard = RESIGN_LOCK.lock().await;
    if let Some(current) = PROXY_URL.lock().await.clone() {
        if current != stale {
            return Some(current);
        }
    }
    let refresher = REFRESHER.lock().await.clone()?;
    let fresh = refresher().await?;
    *PROXY_URL.lock().await = Some(fresh.clone());
    info!("[StreamServer] manifest url re-signed for a refused playlist request");
    Some(fresh)
}

/// The upstream media playlist on the whole-segment path even while the
/// low-latency origin owns `stream.m3u8`. AVPlayer plays it when it cannot run
/// Apple's low-latency mode, and the origin's edge reader keeps running beside
/// it, so `relay_probe` measures both paths against the same edge.
const PLAIN_PLAYLIST: &str = "plain.m3u8";

/// Auto distance behind live on a promoted low-latency broadcast and on a
/// normal-latency one: the desktop's and Android's `AUTO_GAP` (src/utils/latency.ts).
const AUTO_PROMOTION_GAP_SECS: f64 = 3.0;
const AUTO_PLAIN_GAP_SECS: f64 = 5.0;

/// AVPlayer's whole-segment playlist carries the same target as the other apps:
/// `EXT-X-SERVER-CONTROL:HOLD-BACK` from the viewer's gap (or the path's Auto)
/// plus `link_adapt`'s cushion after stalls. Never under three target durations,
/// the spec's floor, which AVPlayer enforces anyway. A playlist that already
/// declares server control is left as it is.
fn with_plain_hold_back(playlist: &str, gap_secs: f64, cushion_secs: f64) -> String {
    if playlist.contains("#EXT-X-SERVER-CONTROL") {
        return playlist.to_string();
    }
    let Some(target) = playlist
        .lines()
        .find_map(|l| l.strip_prefix("#EXT-X-TARGETDURATION:"))
        .and_then(|v| v.trim().parse::<f64>().ok())
    else {
        return playlist.to_string();
    };
    let hold = (gap_secs + cushion_secs).max(target * 3.0);
    let mut out = String::with_capacity(playlist.len() + 48);
    for line in playlist.lines() {
        out.push_str(line);
        out.push('\n');
        if line.starts_with("#EXT-X-TARGETDURATION:") {
            out.push_str(&format!("#EXT-X-SERVER-CONTROL:HOLD-BACK={hold:.3}\n"));
        }
    }
    out
}

/// A one-variant master over `plain.m3u8` that declares the stream as AAC
/// audio only. Played for the `audio_only` rendition on the iPhone: given the
/// bare media playlist, AVPlayer cannot tell there is no video and keeps a
/// video pipeline it then tears down in the background.
#[cfg(any(target_os = "ios", test))]
const AUDIO_PLAYLIST: &str = "audio.m3u8";

/// The audio-only master's text. The query rides along to `plain.m3u8`, so the
/// directives a player appends (`promote=1`, the cache stamp) still reach it.
#[cfg(any(target_os = "ios", test))]
fn audio_only_master(raw_query: &str) -> String {
    let query = if raw_query.is_empty() { String::new() } else { format!("?{raw_query}") };
    format!(
        "#EXTM3U\n#EXT-X-INDEPENDENT-SEGMENTS\n\
         #EXT-X-STREAM-INF:BANDWIDTH=160000,CODECS=\"mp4a.40.2\"\n{PLAIN_PLAYLIST}{query}\n"
    )
}

/// Local request path -> upstream url, against a given manifest url.
///
/// Pulled out of the handler so the same mapping can be re-applied to a freshly
/// re-signed manifest on retry; the query string carries the upstream's auth and
/// must ride along on variant and chunk requests too.
fn map_upstream_url(manifest_url: &str, request_path: &str) -> String {
    if request_path == "stream.m3u8" || request_path == PLAIN_PLAYLIST || request_path.is_empty() {
        return manifest_url.to_string();
    }
    let (url_without_query, query) = match manifest_url.find('?') {
        Some(q_idx) => (&manifest_url[..q_idx], &manifest_url[q_idx..]),
        None => (manifest_url, ""),
    };
    let base_url = match url_without_query.rfind('/') {
        Some(last_slash) => &url_without_query[..=last_slash],
        None => url_without_query,
    };
    format!("{}{}{}", base_url, request_path, query)
}

/// Serializes solo `start_proxy_server` calls end to end. The existence check,
/// `ll_origin::start` (a multi-second backfill await), and the SERVER_HANDLE write
/// are otherwise non-atomic, so two concurrent cold starts (e.g. a fast channel
/// re-trigger) could both see "no server", both bind warp, and both run the shared
/// SOLO origin's start — one silently wiping the other's edge mid-setup. Held for
/// the whole function so the second caller observes a fully-initialized server and
/// takes the reuse path.
static SOLO_START_LOCK: Lazy<Mutex<()>> = Lazy::new(|| Mutex::new(()));

/// True while a start on the already-listening solo server brings the parts
/// origin up for its new upstream. Until `ll_origin::start` resolves, a
/// playlist request would fall through to the whole-segment path and get the
/// `vseg/` playlist, and the next one the origin's `seg/`+`part/` playlist
/// under the same URL. hls.js rejects that as a fatal "media sequence
/// mismatch" (the same sequence number under a new URI), and the switch from
/// TS to CMAF bytes mid-stream tears down its audio buffer. Playlist requests
/// wait this out instead (`origin_start_settled`).
static SOLO_ORIGIN_STARTING: Lazy<tokio::sync::watch::Sender<bool>> =
    Lazy::new(|| tokio::sync::watch::Sender::new(false));

/// How long a playlist request waits for an origin start before it is
/// answered with a 503 the player retries. Starts take about half a second.
const ORIGIN_START_WAIT: std::time::Duration = std::time::Duration::from_secs(3);

/// Marks an origin start for as long as it lives, so an error or a cancelled
/// start can never leave playlist requests waiting.
struct OriginStarting<'a>(&'a tokio::sync::watch::Sender<bool>);

impl<'a> OriginStarting<'a> {
    fn begin(flag: &'a tokio::sync::watch::Sender<bool>) -> Self {
        flag.send_replace(true);
        Self(flag)
    }
}

impl Drop for OriginStarting<'_> {
    fn drop(&mut self) {
        self.0.send_replace(false);
    }
}

/// Whether no origin start is in progress, waiting up to `limit` for one to
/// finish. Answers at once when none is running.
async fn origin_start_settled(
    flag: &tokio::sync::watch::Sender<bool>,
    limit: std::time::Duration,
) -> bool {
    let mut rx = flag.subscribe();
    let settled = matches!(
        tokio::time::timeout(limit, rx.wait_for(|starting| !*starting)).await,
        Ok(Ok(_))
    );
    settled
}

/// Global HTTP client with optimized connection pooling
static HTTP_CLIENT: Lazy<Client> = Lazy::new(|| {
    Client::builder()
        .tcp_keepalive(std::time::Duration::from_secs(15))
        .pool_idle_timeout(std::time::Duration::from_secs(30))
        .timeout(std::time::Duration::from_secs(10))
        .user_agent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36")
        .build()
        .expect("Failed to build global HTTP client")
});

// Live ad-detection state for the solo stream. The marker logic is shared with
// MultiNook via `ad_detect` (single source of truth). The player re-polls the
// media playlist through this server every few seconds, so scanning those bytes
// is free (no extra requests) and closes the "trust the proxy blindly" gap.
pub use crate::services::ad_detect::AdDetectionState;

static AD_STATE: Lazy<std::sync::Mutex<AdDetectionState>> =
    Lazy::new(|| std::sync::Mutex::new(AdDetectionState::default()));

/// Snapshot the current ad-detection state (for the Tauri command / the pivot).
pub fn ad_state() -> AdDetectionState {
    AD_STATE.lock().unwrap_or_else(|e| e.into_inner()).clone()
}

/// Whether the solo relay has served a stabilized whole-segment playlist for
/// the current upstream: the condition for splicing a rendition switch into
/// it (`adapt_upstream`).
static SOLO_STABILIZED: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(false);

/// Whether a playlist request for a parked origin comes from a player that is
/// loading (and so wants the stream downloading again).
fn wakes_parked_origin(apple: bool, msn: Option<u64>) -> bool {
    !apple || msn.is_none()
}

fn reset_ad_state() {
    SOLO_STABILIZED.store(false, std::sync::atomic::Ordering::Relaxed);
    // A new or stopped stream starts unparked.
    note_solo_plain_request_at(0);
    *AD_STATE.lock().unwrap_or_else(|e| e.into_inner()) = AdDetectionState::default();
    // The player on the new upstream starts with nothing buffered.
    #[cfg(mobile)]
    crate::services::ad_bypass::player_starts_empty();
    // Tear down the LL-HLS origin (background reader + live edge) for the old stream.
    // No park carries over to the next stream.
    crate::services::earning_gate::reset_main_park();
    crate::services::ll_origin::stop();
    crate::services::relay_probe::reset();
    // Drop the stable-projection segment map for the old stream so a synthetic
    // `vseg/<sn>.ts` can never resolve to a previous stream's segment.
    crate::services::hls_projection::reset(SOLO_STREAM_ID);
}

/// Build the relay's playlist/segment response with the headers the player
/// needs. Shared by the Twitch path and the generic-HLS early return.
fn finish_playlist_response(
    status: warp::http::StatusCode,
    request_path: &str,
    bytes: Vec<u8>,
) -> Result<warp::http::Response<bytes::Bytes>, warp::Rejection> {
    let content_type = if request_path.ends_with(".ts") {
        "video/MP2T"
    } else {
        "application/x-mpegURL"
    };
    Ok(warp::http::Response::builder()
        .status(status)
        .header("Content-Type", content_type)
        .header("Access-Control-Allow-Origin", "*")
        .header("Access-Control-Allow-Methods", "GET, OPTIONS")
        .header("Access-Control-Allow-Headers", "*")
        .header(
            "Cache-Control",
            "no-cache, no-store, must-revalidate, max-age=0",
        )
        .header("Pragma", "no-cache")
        .header("Expires", "0")
        .body(bytes.into())
        .unwrap())
}

/// Fold a relayed media playlist into the solo stream's ad-detection state.
/// Read-only and for the core's own playback only: the relay serves the
/// playlist untouched and only RECORDS whether ad markers are present, which
/// gates the low-latency prefetch promotion (`ads_now`) so it never
/// fast-forwards into an ad. The core never acts on ads beyond that and never
/// reports them to a plugin; a resolution-owning plugin detects ads itself.
fn detect_ads_in_playlist(playlist: &str) {
    let mut st = AD_STATE.lock().unwrap_or_else(|e| e.into_inner());
    if let Some(n) = crate::services::ad_detect::update(&mut st, playlist) {
        info!(
            "[StreamServer] ad markers detected in live playlist (break #{}): {:?}",
            n, st.matched_markers
        );
    }
}

/// The stream id the solo relay session is addressed by in the plugin
/// protocol (`set_upstream`). MultiNook tiles use their own per-tile ids.
pub const SOLO_STREAM_ID: &str = "solo";

/// Which upstream the relay is serving, which decides how much of the
/// playlist pipeline runs.
///
/// `Twitch` is the full path. `GenericHls` (Kick, YouTube) skips the three
/// Twitch-CONTRACTUAL steps — SSAI ad detection, `vseg/` segment projection
/// (which exists to absorb Twitch re-signing its segment paths), and the LL
/// origin probe (keyed on `#EXT-X-TWITCH-PREFETCH`). It deliberately KEEPS the
/// TARGETDURATION retarget: that is pure `#EXTINF` math, and these platforms
/// over-declare it the same way Twitch does (Kick ships `TARGETDURATION:6` for
/// ~2.35s segments), so the latency win applies verbatim.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum UpstreamProfile {
    Twitch,
    GenericHls,
}

static UPSTREAM_PROFILE: Lazy<std::sync::Mutex<UpstreamProfile>> =
    Lazy::new(|| std::sync::Mutex::new(UpstreamProfile::Twitch));

/// Set by the start path before the relay is handed a new upstream.
pub fn set_upstream_profile(profile: UpstreamProfile) {
    if let Ok(mut p) = UPSTREAM_PROFILE.lock() {
        *p = profile;
    }
    // A new stream means the previous stream's segment URLs are meaningless.
    if let Ok(mut m) = pseg_map().lock() {
        m.clear();
    }
}

/// Whether the stream a start belongs to is still the solo session.
pub type SessionCheck = Arc<dyn Fn() -> bool + Send + Sync>;

/// What a solo start installs with the relay's new upstream: the profile, and
/// the re-signer of the stream's manifest url (None for a stream that has none,
/// which also drops one a previous stream registered). Installed under the start
/// lock together with the url, so a start can never inherit another stream's.
pub struct SoloUpstream {
    pub profile: UpstreamProfile,
    pub refresher: Option<Refresher>,
    /// Asked under the start lock: a start for a session that ended or was
    /// replaced since it began installs nothing and fails. None for a start
    /// that begins its own session.
    pub session: Option<SessionCheck>,
}

impl SoloUpstream {
    /// A live or VOD Twitch start: the full Twitch profile and no re-signer.
    pub fn twitch() -> Self {
        Self { profile: UpstreamProfile::Twitch, refresher: None, session: None }
    }
}

/// Counts the upstreams installed, so a stop can tell that a start came in
/// beside it.
static SOLO_INSTALLS: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(0);

/// Lets go of the stopped stream's segments and re-signer. `installs` is the
/// count when the stop began: a start that installed its own since owns both.
async fn release_stopped_upstream(installs: u64) {
    let mut refresher = REFRESHER.lock().await;
    if SOLO_INSTALLS.load(std::sync::atomic::Ordering::SeqCst) == installs {
        *refresher = None;
        clear_pseg(&PSEG);
    }
}

/// Put `upstream` in place for the relay, with the start lock held.
async fn install_solo_upstream(upstream: SoloUpstream) -> Result<()> {
    if let Some(current) = &upstream.session {
        if !current() {
            anyhow::bail!("the stream this start belongs to is no longer playing");
        }
    }
    SOLO_INSTALLS.fetch_add(1, std::sync::atomic::Ordering::SeqCst);
    set_upstream_profile(upstream.profile);
    set_manifest_refresher(upstream.refresher).await;
    Ok(())
}

/// `install_solo_upstream` for a start that serves its stream without the relay
/// (a local HLS the adapter serves itself): takes the start lock, so the install
/// never interleaves with a relay start, and fails when the start's session is
/// no longer the solo one.
pub async fn install_solo_upstream_locked(upstream: SoloUpstream) -> Result<()> {
    let _init_guard = SOLO_START_LOCK.lock().await;
    install_solo_upstream(upstream).await
}

/// Absolute segment URLs, addressed by a relay-local index.
///
/// Twitch's media playlists use RELATIVE segment URIs, so they resolve against
/// this relay and inherit its CORS header for free. YouTube's are ABSOLUTE
/// googlevideo URLs, which the player would fetch directly — and googlevideo
/// sends no `access-control-allow-origin`, so the browser blocks it and playback
/// never starts. Rewriting those to `pseg/<n>` routes the bytes back through
/// here, where the header is ours to set.
///
/// Rust is not a browser and has no CORS rules, so fetching them from this side
/// is exactly the part that is allowed.
#[derive(Default)]
pub(crate) struct PsegMap {
    /// index -> already-downloaded bytes, for segments fetched ahead of the
    /// player. warp 0.4 offers no public streaming body (its `wrap_stream` is
    /// crate-private), so a segment must be whole before it can be served —
    /// which serialises a full download in front of playback and shows up as a
    /// stall while the buffer fills. Prefetching moves that download to BEFORE
    /// the request instead of during it, using the playlist as the schedule: it
    /// names precisely which segments the player is about to ask for.
    /// Bodies are `Bytes`, so a cache hit serves by refcount instead of copying.
    cache: std::collections::HashMap<u32, bytes::Bytes>,
    /// Indices already being fetched, so a prefetch and a live request can't
    /// download the same segment twice.
    inflight: std::collections::HashSet<u32>,
    /// index -> absolute URL.
    by_index: std::collections::HashMap<u32, String>,
    /// absolute URL -> index, for URIs that carry no sequence number (an
    /// `#EXT-X-MAP` init, or the segments of a playlist that does not state its
    /// MEDIA-SEQUENCE).
    by_url: std::collections::HashMap<String, u32>,
    /// Media sequence number -> index, so a segment that survives a playlist
    /// refresh keeps the SAME local URI even when the upstream re-signs its URL
    /// (Kick's IVS does on every `playlist-creation`). A new URI for a sequence
    /// number the player already holds is a fatal "media sequence mismatch".
    seq: crate::services::hls_seq_ids::SeqIds,
    next: u32,
}

impl PsegMap {
    fn clear(&mut self) {
        self.by_index.clear();
        self.by_url.clear();
        self.seq.clear();
        self.cache.clear();
        self.inflight.clear();
        // `next` deliberately keeps counting: reusing indices across streams
        // could hand the player a cached URI pointing at different bytes.
    }

    /// A fresh index for `url`.
    fn alloc(&mut self, url: &str) -> u32 {
        let idx = self.next;
        self.next = self.next.wrapping_add(1);
        self.by_index.insert(idx, url.to_string());
        // Bound it. A live window is a handful of segments; this keeps enough
        // history for a slow client without growing across a long session.
        if self.by_index.len() > 512 {
            let cutoff = idx.saturating_sub(256);
            self.by_index.retain(|k, _| *k > cutoff);
            self.by_url.retain(|_, v| *v > cutoff);
            self.seq.retain_ids_above(cutoff);
        }
        idx
    }

    fn intern(&mut self, url: &str) -> u32 {
        if let Some(i) = self.by_url.get(url) {
            return *i;
        }
        let idx = self.alloc(url);
        self.by_url.insert(url.to_string(), idx);
        idx
    }

    /// The index for the segment at relayed sequence number `sn`, pointing it
    /// at `url`, the freshest signature the upstream gave for it.
    fn segment(&mut self, sn: u64, url: &str) -> u32 {
        if let Some(idx) = self.seq.get(sn) {
            self.by_index.insert(idx, url.to_string());
            return idx;
        }
        let idx = self.alloc(url);
        self.seq.insert(sn, idx);
        idx
    }

    /// Keeps a downloaded body, unless the map was cleared since the download
    /// began: its stream is gone and nothing will ask for it.
    fn keep(&mut self, index: u32, bytes: bytes::Bytes) {
        if !self.by_index.contains_key(&index) {
            return;
        }
        self.cache.insert(index, bytes);
        self.trim_cache(index);
    }

    /// Drop prefetched bodies the player has moved past. Bytes are the expensive
    /// thing here, so this window is much tighter than the URL map's: a live
    /// playlist only ever references a handful of segments at once.
    fn trim_cache(&mut self, newest: u32) {
        const KEEP: u32 = 8;
        self.cache.retain(|k, _| k.saturating_add(KEEP) > newest);
    }
}

/// Fetch a segment into the cache unless it is already there or already being
/// fetched. Called for every segment a freshly-rewritten playlist names, so the
/// bytes are usually resident before the player asks for them. `adapt` names
/// the session whose link the download is timed against: the solo player's, or
/// a tile's.
fn prefetch_segment_in(map: &SharedPseg, index: u32, adapt: &str) {
    let url = {
        let Ok(mut m) = map.lock() else { return };
        if m.cache.contains_key(&index) || m.inflight.contains(&index) {
            return;
        }
        let Some(url) = m.by_index.get(&index).cloned() else {
            return;
        };
        // Refused here too, not only when the player asks: a prefetch is a
        // fetch the relay makes entirely on the playlist's say-so.
        if !relay_may_fetch(&url) {
            return;
        }
        m.inflight.insert(index);
        url
    };
    let map = map.clone();
    let adapt = adapt.to_string();
    tokio::spawn(async move {
        // Prefetches run several at once; only one that ran alone timed the link.
        let transfer = crate::services::link_adapt::begin_transfer(&adapt);
        let fetched = match HTTP_CLIENT.get(&url).send().await {
            // The reqwest body is already one contiguous `Bytes`; store it as is.
            Ok(res) if res.status().is_success() => res.bytes().await.ok(),
            // A failure here is not worth reporting: the player will request the
            // segment itself in a moment and that path logs properly.
            _ => None,
        };
        // The player reads this segment from memory, so the link is measured
        // here, where it crossed the internet.
        if let Some(bytes) = fetched.as_ref() {
            transfer.finish(bytes.len() as u64);
        }
        if let Ok(mut m) = map.lock() {
            m.inflight.remove(&index);
            if let Some(bytes) = fetched {
                m.keep(index, bytes);
            }
        }
    });
}

/// A segment map that can be handed to a spawned prefetch. The solo player
/// owns one (`PSEG`); every MultiNook tile owns its own, so two tiles never
/// resolve each other's `pseg/<n>`.
pub(crate) type SharedPseg = Arc<std::sync::Mutex<PsegMap>>;

static PSEG: Lazy<SharedPseg> = Lazy::new(new_pseg);

fn pseg_map() -> &'static std::sync::Mutex<PsegMap> {
    &PSEG
}

/// An empty segment map, for a relay that serves one stream.
pub(crate) fn new_pseg() -> SharedPseg {
    Arc::new(std::sync::Mutex::new(PsegMap::default()))
}

/// Forget a map's segments: the relay is about to serve a different stream.
pub(crate) fn clear_pseg(map: &SharedPseg) {
    if let Ok(mut m) = map.lock() {
        m.clear();
    }
}

/// `rewrite_absolute_segments` for a relay that is not the solo player: the
/// playlist's absolute segment and init URIs become `pseg/<n>` in `map`, and the
/// newest few are fetched ahead, timed against `adapt`'s link.
pub(crate) fn rewrite_absolute_segments_for(map: &SharedPseg, playlist: &str, adapt: &str) -> String {
    let (out, seen_indices, init) = match map.lock() {
        Ok(mut m) => rewrite_uris_in(&mut m, playlist),
        Err(_) => return playlist.to_string(),
    };
    // The init is needed before any segment can be decoded, so it goes first.
    if let Some(idx) = init {
        prefetch_segment_in(map, idx, adapt);
    }
    // Prefetch ONLY the newest few segments, never the whole playlist. A live
    // YouTube playlist carries the entire DVR window (dozens of segments), and
    // firing a download for each one saturates the connection and starves the
    // single segment the player is actually waiting for. The player consumes
    // from the live edge, so the tail is the only part worth fetching early.
    let start = seen_indices.len().saturating_sub(PREFETCH_AHEAD);
    for idx in &seen_indices[start..] {
        prefetch_segment_in(map, *idx, adapt);
    }
    out
}

/// Serve a `pseg/<n>` request from `map`: from memory when it was fetched
/// ahead, otherwise fetched now under the same rules as the solo relay. `None`
/// when the path is not a `pseg/` path or names a segment this map never handed
/// out.
pub(crate) async fn serve_pseg_for(
    map: &SharedPseg,
    request_path: &str,
    adapt: &str,
) -> Option<warp::http::Response<bytes::Bytes>> {
    let index = request_path.strip_prefix("pseg/")?.parse::<u32>().ok()?;
    let (hit, target) = {
        let m = map.lock().ok()?;
        (m.cache.get(&index).cloned(), m.by_index.get(&index).cloned())
    };
    if let Some(bytes) = hit {
        return Some(media_response(bytes));
    }
    let target = target?;
    if !relay_may_fetch(&target) {
        warn!("[StreamServer] refused a tile segment url that is not an https CDN host");
        return Some(empty_cors(403));
    }
    let transfer = crate::services::link_adapt::begin_transfer(adapt);
    Some(match HTTP_CLIENT.get(&target).send().await {
        Ok(res) if res.status().is_success() => match res.bytes().await {
            Ok(bytes) => {
                transfer.finish(bytes.len() as u64);
                if let Ok(mut m) = map.lock() {
                    m.keep(index, bytes.clone());
                }
                media_response(bytes)
            }
            Err(e) => {
                error!("[StreamServer] tile segment body failed: {}", e);
                empty_cors(502)
            }
        },
        Ok(res) => {
            warn!("[StreamServer] tile segment returned {}", res.status());
            empty_cors(res.status().as_u16())
        }
        Err(e) => {
            error!("[StreamServer] tile segment request failed: {}", e);
            empty_cors(502)
        }
    })
}

/// Whether the relay may fetch `url` on a playlist's say-so.
///
/// The relay returns what it fetches to the page under a permissive CORS header,
/// so a URL taken on trust turns it into a fetcher for anything reachable from
/// this machine. Every platform on this path serves segments over HTTPS from
/// named CDN hosts, so the rule costs them nothing: HTTPS only, and never an
/// address literal or a loopback name. Certificate validation then does the
/// rest, since a local service cannot present a valid certificate for a name
/// the playlist invented.
fn relay_may_fetch(url: &str) -> bool {
    let Ok(parsed) = reqwest::Url::parse(url) else {
        return false;
    };
    if parsed.scheme() != "https" {
        return false;
    }
    let Some(host) = parsed.host_str() else {
        return false;
    };
    let host = host.trim_end_matches('.').to_ascii_lowercase();
    if host.parse::<std::net::IpAddr>().is_ok() || host.starts_with('[') {
        return false;
    }
    host != "localhost" && !host.ends_with(".localhost")
}

/// Rewrite absolute `http(s)://` URIs in a media playlist to `pseg/<n>`.
///
/// Two shapes carry one: a bare segment line, and the `URI="..."` attribute of
/// `#EXT-X-MAP`, which is how an fMP4 playlist names its init segment. A rule
/// that only looked at lines starting with `http` missed the second entirely,
/// and every fMP4 upstream would then have fetched its init straight from the
/// CDN, bypassing the relay whose whole purpose is carrying the CORS header.
///
/// Returns the playlist plus the indices of the segment lines and of the init,
/// so the caller decides what to fetch ahead. Pure apart from interning, which
/// is what makes it testable without a runtime.
#[cfg(test)]
fn rewrite_uris(playlist: &str) -> (String, Vec<u32>, Option<u32>) {
    match pseg_map().lock() {
        Ok(mut m) => rewrite_uris_in(&mut m, playlist),
        Err(_) => (playlist.to_string(), Vec::new(), None),
    }
}

/// `rewrite_uris` against a given map.
///
/// Segments are keyed by media sequence number whenever the playlist states
/// one, and the playlist's `#EXT-X-MEDIA-SEQUENCE` is rewritten to the relayed
/// number of its first segment, so the number the player computes for every
/// `pseg/<n>` line is the number that index was first handed out for.
/// `#EXT-X-PREFETCH` lines are tags, not segments, and are left alone.
fn rewrite_uris_in(m: &mut PsegMap, playlist: &str) -> (String, Vec<u32>, Option<u32>) {
    let relayed_first = crate::services::hls_seq_ids::scan(playlist).map(|s| m.seq.begin(&s));
    let mut out = String::with_capacity(playlist.len());
    let mut segments: Vec<u32> = Vec::new();
    let mut init: Option<u32> = None;
    let mut position: u64 = 0;
    for line in playlist.lines() {
        let trimmed = line.trim();
        if crate::services::hls_seq_ids::is_uri_line(trimmed) {
            let sn = relayed_first.map(|first| first + position);
            position += 1;
            if trimmed.starts_with("http://") || trimmed.starts_with("https://") {
                let idx = match sn {
                    Some(sn) => m.segment(sn, trimmed),
                    None => m.intern(trimmed),
                };
                segments.push(idx);
                out.push_str(&format!("pseg/{}", idx));
            } else {
                out.push_str(line);
            }
        } else if let (Some(first), true) =
            (relayed_first, trimmed.starts_with("#EXT-X-MEDIA-SEQUENCE:"))
        {
            out.push_str(&format!("#EXT-X-MEDIA-SEQUENCE:{}", first));
        } else if trimmed.starts_with("#EXT-X-MAP") {
            out.push_str(&rewrite_map_line(m, line, &mut init));
        } else {
            out.push_str(line);
        }
        out.push('\n');
    }
    (out, segments, init)
}

/// Rewrite an absolute `URI="..."` on an `#EXT-X-MAP` line to `pseg/<n>`.
fn rewrite_map_line(m: &mut PsegMap, line: &str, init: &mut Option<u32>) -> String {
    let Some(open) = line.find("URI=\"") else {
        return line.to_string();
    };
    let value_start = open + 5;
    let Some(close_rel) = line[value_start..].find('"') else {
        return line.to_string();
    };
    let close = value_start + close_rel;
    let uri = &line[value_start..close];
    if !(uri.starts_with("http://") || uri.starts_with("https://")) {
        return line.to_string();
    }
    let idx = m.intern(uri);
    *init = Some(idx);
    format!("{}pseg/{}{}", &line[..value_start], idx, &line[close..])
}

/// How many of a playlist's newest segments are fetched ahead of the player.
const PREFETCH_AHEAD: usize = 3;

fn rewrite_absolute_segments(playlist: &str) -> String {
    rewrite_absolute_segments_for(&PSEG, playlist, crate::services::link_adapt::SOLO)
}

/// `pseg/<n>` -> the absolute URL it stands for.
fn pseg_target(request_path: &str) -> Option<String> {
    let n: u32 = request_path.strip_prefix("pseg/")?.parse().ok()?;
    pseg_map().lock().ok()?.by_index.get(&n).cloned()
}

pub fn upstream_profile() -> UpstreamProfile {
    UPSTREAM_PROFILE
        .lock()
        .map(|p| *p)
        .unwrap_or(UpstreamProfile::Twitch)
}

/// The channel the solo relay is currently serving, when it is a live stream
/// (None for VOD/clip playback and when stopped). This is what makes the solo
/// session addressable by plugins.
static SOLO_CHANNEL: Lazy<std::sync::Mutex<Option<String>>> =
    Lazy::new(|| std::sync::Mutex::new(None));
static APP_HANDLE: once_cell::sync::OnceCell<crate::rt::AppHandle> = once_cell::sync::OnceCell::new();
/// True when the LL-HLS origin is actively serving parts for this stream — what the
/// player keys `lowLatencyMode` on. A real spec LL-HLS playlist (`#EXT-X-PART` +
/// blocking reload) is being served, so hls.js's native low-latency controller has
/// parts to consume. Driven by the experimental-low-latency setting (the origin kill
/// switch); false on the stable whole-segment path.
pub fn is_low_latency() -> bool {
    crate::services::ll_origin::is_active()
}

/// Store the app handle so the relay can emit reload events and reach the
/// plugin host for `on_ad_window` notifications.
pub fn set_app_handle(handle: crate::rt::AppHandle) {
    let _ = APP_HANDLE.set(handle);
}

/// Record (or clear) the live channel the solo relay serves. Live starts set
/// it; VOD/clip starts and stops clear it. Every start and stop sets the
/// session, so a swap held for the previous stream goes with it; a swap's own
/// restart does not, which keeps a swap held across it.
pub fn set_solo_session(channel: Option<String>) {
    *PENDING_SOLO_SWAP.lock().unwrap_or_else(|e| e.into_inner()) = None;
    *PENDING_SOLO_META.lock().unwrap_or_else(|e| e.into_inner()) = None;
    *SOLO_CHANNEL.lock().unwrap_or_else(|e| e.into_inner()) = channel;
}

/// The live channel the solo relay serves, if any.
pub fn solo_channel() -> Option<String> {
    SOLO_CHANNEL.lock().unwrap_or_else(|e| e.into_inner()).clone()
}

/// True while the solo relay is serving a live channel (the precondition for
/// a plugin to swap its upstream).
pub fn solo_session_active() -> bool {
    SOLO_CHANNEL.lock().unwrap_or_else(|e| e.into_inner()).is_some()
}

/// Replace the solo relay's upstream playlist with one a resolution-owning
/// plugin supplied via `set_upstream`, and tell the player to reload onto it.
/// This is the mid-stream escalation path (e.g. the plugin re-resolved through
/// a different region after a leaked ad window).
///
/// While the stream is parked (paused) the swap is held instead and applied on
/// the next playlist request: starting a proxy now would read again for a
/// player that is not watching.
pub async fn swap_upstream(playlist_url: String) -> Result<()> {
    swap_upstream_at(playlist_url, solo_parked()).await
}

/// What a swap says about the source it lands on, carried in the `ad-pivot`
/// event so the player's note follows the new source.
#[derive(Clone, Debug, PartialEq)]
pub struct SwapMeta {
    pub mode: String,
    pub entitled: bool,
    pub region: Option<String>,
}

/// `swap_upstream` for a swap that names its source (a hand-back to the core
/// resolver or a re-adoption by a plugin).
pub async fn swap_upstream_with(playlist_url: String, meta: SwapMeta) -> Result<()> {
    swap_upstream_at_with(playlist_url, solo_parked(), Some(meta)).await
}

/// `swap_upstream`, given whether the stream is parked.
async fn swap_upstream_at(playlist_url: String, parked: bool) -> Result<()> {
    swap_upstream_at_with(playlist_url, parked, None).await
}

async fn swap_upstream_at_with(playlist_url: String, parked: bool, meta: Option<SwapMeta>) -> Result<()> {
    if !solo_session_active() {
        return Err(anyhow::anyhow!("no live solo relay session"));
    }
    let to_apply = {
        let mut slot = PENDING_SOLO_SWAP.lock().unwrap_or_else(|e| e.into_inner());
        let mut held_meta = PENDING_SOLO_META.lock().unwrap_or_else(|e| e.into_inner());
        let applied = crate::services::ll_origin::hold_swap_if_parked(&mut slot, parked, playlist_url);
        *held_meta = if applied.is_none() { meta.clone() } else { None };
        applied
    };
    let Some(playlist_url) = to_apply else {
        info!("[StreamServer] upstream swap held until playback resumes");
        return Ok(());
    };
    swap_upstream_now(playlist_url, meta).await
}

/// The `ad-pivot` event payload for a swap.
pub fn pivot_payload(url: &str, channel: &str, meta: Option<&SwapMeta>) -> serde_json::Value {
    let mut payload = serde_json::json!({ "url": url, "channel": channel });
    if let (Some(meta), Some(map)) = (meta, payload.as_object_mut()) {
        map.insert("mode".into(), serde_json::json!(meta.mode));
        map.insert("entitled".into(), serde_json::json!(meta.entitled));
        if let Some(region) = &meta.region {
            map.insert("region".into(), serde_json::json!(region));
        }
    }
    payload
}

/// The upstream playlist the solo relay serves right now.
pub async fn solo_upstream() -> Option<String> {
    PROXY_URL.lock().await.clone()
}

/// The app handle the relay emits through, once setup stored it.
pub fn app_handle() -> Option<crate::rt::AppHandle> {
    APP_HANDLE.get().cloned()
}

/// The swap itself: point the relay at `playlist_url` and tell the player to
/// reload onto it.
async fn swap_upstream_now(playlist_url: String, meta: Option<SwapMeta>) -> Result<()> {
    let channel = SOLO_CHANNEL
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .clone()
        .ok_or_else(|| anyhow::anyhow!("no live solo relay session"))?;
    let port = StreamServer::start_proxy_server(playlist_url).await?;
    if let Some(app) = APP_HANDLE.get() {
        let url = crate::commands::streaming::local_player_url(port);
        let _ = app.emit("ad-pivot", pivot_payload(&url, &channel, meta.as_ref()));
    }
    info!(
        "[StreamServer] {} upstream swapped by a playback plugin",
        channel
    );
    Ok(())
}

/// Tell the player what `link_adapt` decided (`playback-adapt`).
pub fn emit_playback_adapt(event: &crate::services::link_adapt::AdaptEvent) {
    if let Some(app) = APP_HANDLE.get() {
        let _ = app.emit("playback-adapt", event);
    }
}

/// The solo live Twitch stream as `link_adapt` moves it: spliced or restarted
/// by `adapt_upstream`. Its player's segments come straight from the CDN
/// (a `vseg/` redirect) unless the parts origin serves them over loopback.
struct SoloTwitchRoute;

impl crate::services::link_adapt::Route for SoloTwitchRoute {
    fn switch(&self, to: crate::services::link_adapt::Rung, same_decoder: bool) -> crate::services::link_adapt::SwitchFuture {
        Box::pin(async move { adapt_upstream(&to.url, same_decoder).await })
    }

    fn player_measures_link(&self) -> bool {
        !crate::services::ll_origin::is_active()
    }

    fn seamless(&self) -> bool {
        solo_can_splice()
    }

    fn segment_secs(&self) -> Option<f64> {
        Some(crate::services::link_adapt::TWITCH_SEGMENT_SECS)
    }

    fn ads_playing(&self) -> bool {
        ad_state().ads_present
    }

    fn parked(&self) -> bool {
        solo_parked()
    }
}

/// When a player last asked the solo relay for a playlist on the plain
/// (whole-segment) path, on `ll_origin::mono_ms`; 0 until it has.
static SOLO_PLAIN_LAST_MS: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(0);

/// Whether the solo stream is parked as of `now`: the parts origin is parked, or
/// the whole-segment path has had no playlist request for the park span. The
/// parts origin parks its own reader, so with it active only its flag counts.
/// A player that asked for a playlist within the span is loading, so the stream
/// is never parked then, whichever path served that request.
fn solo_parked_at(now: u64) -> bool {
    parked_from(
        crate::services::ll_origin::is_parked(),
        crate::services::ll_origin::is_active(),
        SOLO_PLAIN_LAST_MS.load(std::sync::atomic::Ordering::SeqCst),
        now,
        crate::services::ll_origin::park_idle_ms(),
    )
}

/// `solo_parked_at` over its inputs: the origin's parked and active flags, the
/// time of the last playlist request (0 = none), the clock and the park span.
fn parked_from(origin_parked: bool, origin_active: bool, last: u64, now: u64, span: u64) -> bool {
    !loading_from(last, now, span) && (origin_parked || (!origin_active && last != 0))
}

/// Whether a player asked for a playlist within the park span: it is loading.
fn loading_from(last: u64, now: u64, span: u64) -> bool {
    last != 0 && now.saturating_sub(last) < span
}

/// Whether a player is loading the solo stream as of `now`, whichever path
/// served its last playlist request.
fn solo_loading_at(now: u64) -> bool {
    loading_from(
        SOLO_PLAIN_LAST_MS.load(std::sync::atomic::Ordering::SeqCst),
        now,
        crate::services::ll_origin::park_idle_ms(),
    )
}

/// Stop the parts origin for a restart. A loading player wants the new stream,
/// so the origin stops even when it is parked; otherwise a parked origin is
/// left alone (`stop_unless_parked`). False when the restart must be refused.
fn stop_origin_for_restart(
    loading: bool,
    stop: impl FnOnce(),
    stop_unless_parked: impl FnOnce() -> bool,
) -> bool {
    if loading {
        stop();
        true
    } else {
        stop_unless_parked()
    }
}

/// Whether the solo stream is parked now. Also read by the provider routes, so
/// a Kick or YouTube stream holds still while paused like a Twitch one.
pub(crate) fn solo_parked() -> bool {
    solo_parked_at(crate::services::ll_origin::mono_ms())
}

/// A playlist request arrived at the solo relay at `ms`.
fn note_solo_plain_request_at(ms: u64) {
    SOLO_PLAIN_LAST_MS.store(ms, std::sync::atomic::Ordering::SeqCst);
}

/// A player asked for a playlist of a solo stream that does not come through
/// this relay's own handler (YouTube's local HLS above 1080p): the stream is
/// not parked while these keep arriving.
pub(crate) fn note_solo_playlist_request() {
    note_solo_plain_request_at(crate::services::ll_origin::mono_ms());
}

/// A plugin swap that arrived while the solo stream was parked, applied when a
/// player loads again (`run_pending_solo_swap`).
static PENDING_SOLO_SWAP: std::sync::Mutex<Option<String>> = std::sync::Mutex::new(None);

/// What the held swap says about its source, applied with it.
static PENDING_SOLO_META: std::sync::Mutex<Option<SwapMeta>> = std::sync::Mutex::new(None);

/// The swap held while the solo stream was parked, taken once it no longer is.
/// A stream that is still parked keeps it.
fn take_pending_solo_swap() -> Option<(String, Option<SwapMeta>)> {
    let mut slot = PENDING_SOLO_SWAP.lock().unwrap_or_else(|e| e.into_inner());
    let url = crate::services::ll_origin::take_held_swap(&mut slot, solo_parked())?;
    let meta = PENDING_SOLO_META.lock().unwrap_or_else(|e| e.into_inner()).take();
    Some((url, meta))
}

/// Apply the swap held while the solo stream was parked, now that a player is
/// loading again. Spawned, so the request that woke it is not delayed; the
/// player reloads through the swap's normal `ad-pivot` event.
fn run_pending_solo_swap() {
    let Some((url, meta)) = take_pending_solo_swap() else { return };
    tokio::spawn(async move {
        if let Err(e) = swap_upstream_now(url, meta).await {
            warn!("[StreamServer] held upstream swap failed: {}", e);
        }
    });
}

/// Whether a rendition switch would splice into the playlist the solo player
/// reads now: a stabilized whole-segment playlist with the parts origin off.
/// Everywhere else a switch restarts the relay and reloads the player.
pub fn solo_can_splice() -> bool {
    SOLO_STABILIZED.load(std::sync::atomic::Ordering::Relaxed) && !crate::services::ll_origin::is_active()
}

pub fn solo_twitch_route() -> std::sync::Arc<dyn crate::services::link_adapt::Route> {
    std::sync::Arc::new(SoloTwitchRoute)
}

/// Move the live solo stream to another rendition of the same broadcast.
///
/// On the whole-segment path the switch is spliced into the playlist the
/// player is already polling (`hls_projection::begin_switch`): no reload, the
/// segments after the last one it fetched simply come from the new rendition.
/// That needs a stabilized
/// playlist, the parts origin off, and the same decoder (`same_decoder`).
/// Otherwise the relay restarts on the new rendition and the returned URL is
/// the one the player reloads on.
pub async fn adapt_upstream(playlist_url: &str, same_decoder: bool) -> Result<Option<String>> {
    if !solo_session_active() {
        anyhow::bail!("no live solo relay session");
    }
    // A paused stream makes no request, a splice's included.
    if solo_parked() {
        return Err(anyhow::Error::new(crate::services::link_adapt::RelayParked));
    }
    let splice = same_decoder && solo_can_splice();
    if splice {
        crate::services::hls_projection::begin_switch(SOLO_STREAM_ID);
        *PROXY_URL.lock().await = Some(playlist_url.to_string());
        // Record the new rendition's segments now rather than at the player's
        // next poll, so a fetch in between already gets them. Skipped during
        // an ad break: the next poll records them through the ad filter.
        if !ad_state().ads_present {
            if let Ok(res) = HTTP_CLIENT.get(playlist_url).send().await {
                if let Ok(text) = res.text().await {
                    let base = crate::services::hls_projection::base_url_of(playlist_url);
                    let _ = crate::services::hls_projection::stabilize(SOLO_STREAM_ID, &text, &base);
                }
            }
        }
        return Ok(None);
    }
    // A parked origin stays parked: restarting it would read again for a
    // player that is not watching. A player on the plain playlist is loading
    // even while the origin is parked, and that restart goes ahead. The refusal
    // is an error so the caller does not record a switch that never happened.
    if !stop_origin_for_restart(
        solo_loading_at(crate::services::ll_origin::mono_ms()),
        crate::services::ll_origin::stop,
        crate::services::ll_origin::stop_unless_parked,
    ) {
        return Err(anyhow::Error::new(crate::services::link_adapt::RelayParked));
    }
    let port = StreamServer::start_proxy_server(playlist_url.to_string()).await?;
    Ok(Some(crate::commands::streaming::local_player_url(port)))
}

/// Whether `ll_origin::start` should probe `upstream`. Loopback plugin
/// upstreams (e.g. Ad-Free Playback's filtering relay) own the playlist so
/// LL-HLS stands down cleanly for them.
pub(crate) fn should_probe_ll_origin(probe_ll: bool, profile: UpstreamProfile, upstream: &str) -> bool {
    probe_ll
        && profile == UpstreamProfile::Twitch
        && !crate::plugin_host::hand_back::is_loopback_url(upstream)
}

impl StreamServer {
    /// Serve `stream_url` through the relay, probing the low-latency origin
    /// (the live default).
    pub async fn start_proxy_server(stream_url: String) -> Result<u16> {
        Self::start_proxy_server_with(stream_url, true, None).await
    }

    /// `probe_ll: false` for VOD playlists: they never carry the prefetch
    /// tags the origin keys on, and a recording VOD playlist is thousands of
    /// lines, so the probe would only pay one big fetch to learn "inactive".
    ///
    /// `owner` is the profile and re-signer this start installs, under the
    /// start lock with the url; None keeps what the relay already has, for a
    /// restart of the stream it is already serving.
    pub async fn start_proxy_server_with(
        stream_url: String,
        probe_ll: bool,
        owner: Option<SoloUpstream>,
    ) -> Result<u16> {
        // The upstream media-playlist URL the LL-HLS origin will poll. `reset_ad_state`
        // (below) stops any prior origin; `ll_origin::start` probes this URL and, if it's
        // a low-latency broadcast, builds the live edge before we return — so the player
        // can read `get_stream_low_latency` and pick the right hls.js mode.
        let upstream = stream_url.clone();

        // Serialize the whole start sequence (TOCTOU guard): without this two
        // concurrent cold starts could both spawn a warp server and both run the
        // shared SOLO origin's start, racing each other's edge setup.
        let _init_guard = SOLO_START_LOCK.lock().await;

        // The profile and re-signer belong to this start alone, so a Twitch
        // upstream never inherits another provider's.
        if let Some(owner) = owner {
            install_solo_upstream(owner).await?;
        }

        // A refused first poll after a park re-signs through the same path the
        // playlist requests use.
        crate::services::ll_origin::set_resigner(Some(Arc::new(|stale: String| {
            Box::pin(async move { resign_blocking(&stale).await })
                as futures::future::BoxFuture<'static, Option<String>>
        })));

        // Whether the parts-based LL-HLS origin should probe this upstream.
        // Loopback plugin upstreams (e.g. Ad-Free Playback's localhost filtering
        // relay) own the playlist: LL-HLS would pre-fetch past ad boundaries,
        // stall when PREFETCH tags are stripped during breaks, and trip offline
        // deactivation on empty coasting polls. Standing down on loopback keeps
        // the stable whole-segment path (which preserves #EXT-X-MAP for CMAF
        // and retargets TARGETDURATION to 2s) cleanly in charge.
        let run_ll = should_probe_ll_origin(probe_ll, upstream_profile(), &upstream);

        // A player can poll while the origin starts on either path: the reused
        // listener is up, and after a stop the previous player's keep-alive
        // connections outlive the aborted listener and read the same
        // `PROXY_URL`. Held from before the url swap so no playlist of the new
        // upstream is served until the origin has decided which kind it will be.
        let _starting = run_ll.then(|| OriginStarting::begin(&SOLO_ORIGIN_STARTING));

        // Check if server is already running
        let server_exists = SERVER_HANDLE.lock().await.is_some();

        if server_exists {
            // Server already running - just update the URL
            *PROXY_URL.lock().await = Some(stream_url);
            // New stream on the existing server: clear stale ad-detection state.
            reset_ad_state();
            // Bring up the parts-based LL-HLS origin for the new stream (a no-op unless
            // the experimental setting enabled it and the channel is low-latency).
            // Skipped outright for non-Twitch upstreams and loopback plugin relays.
            if run_ll {
                let outcome = crate::services::ll_origin::start(upstream).await;
                log::debug!(
                    "[StreamServer] LL origin start (reuse): active={}",
                    outcome.active
                );
            } else {
                crate::services::ll_origin::stop();
            }
            // Return the existing port by parsing it from a static variable
            return Self::get_current_port().await;
        }

        // Start new server
        let port = rand::rng().random_range(10000..20000);

        *PROXY_URL.lock().await = Some(stream_url);
        reset_ad_state();
        if run_ll {
            let outcome = crate::services::ll_origin::start(upstream).await;
            log::debug!("[StreamServer] LL origin start: active={}", outcome.active);
        }

        // Store the port
        *CURRENT_PORT.lock().await = Some(port);

        let addr = SocketAddr::from(([127, 0, 0, 1], port));
        let proxy_url_clone = PROXY_URL.clone();

        // Use a wildcard proxy that catches ALL paths so relative chunks are automatically mapped.
        // The raw query string is captured too, for the LL-HLS blocking-reload directives
        // (`_HLS_msn`/`_HLS_part`).
        let proxy = warp::path::full()
            .and(warp::method())
            .and(opt_raw_query())
            .and(warp::any().map(move || proxy_url_clone.clone()))
            .and_then(Self::dynamic_proxy_handler)
            .boxed();

        // Bind with a deep listen backlog. The relay shares the app's async
        // runtime with the CPU-bound TS->fMP4 transmux, so a transmux burst can
        // briefly keep the acceptor task off a worker thread. With the default
        // (small) backlog the OS then refuses the next connection (an RST, which
        // hls.js reports as ERR_CONNECTION_REFUSED, dropping a part and setting
        // off a fragGap cascade). A deep backlog turns that momentary stall into
        // a sub-second queue wait instead of a hard refusal.
        let socket = tokio::net::TcpSocket::new_v4()?;
        socket.set_reuseaddr(true)?;
        socket.bind(addr)?;
        let listener = socket.listen(1024)?;

        let handle = tokio::spawn(async move {
            warp::serve(proxy).incoming(listener).run().await;
        });

        *SERVER_HANDLE.lock().await = Some(handle);

        Ok(port)
    }

    /// Bring the relay's listener back after iOS suspended the app and
    /// reclaimed its sockets. A loopback connect tells a live listener from a
    /// defunct one (its accept loop can keep running on a dead socket); only a
    /// dead one is replaced, on the same port, so the player's URL still works.
    /// True when it re-bound.
    #[cfg(target_os = "ios")]
    pub async fn rebind_if_dead() -> Result<bool> {
        let _init_guard = SOLO_START_LOCK.lock().await;
        let Some(port) = *CURRENT_PORT.lock().await else {
            return Ok(false);
        };
        let finished = SERVER_HANDLE
            .lock()
            .await
            .as_ref()
            .map(|h| h.is_finished())
            .unwrap_or(true);
        let answers = tokio::time::timeout(
            std::time::Duration::from_millis(500),
            tokio::net::TcpStream::connect(("127.0.0.1", port)),
        )
        .await
        .map(|r| r.is_ok())
        .unwrap_or(false);
        if answers && !finished {
            return Ok(false);
        }
        if let Some(old) = SERVER_HANDLE.lock().await.take() {
            old.abort();
        }
        let proxy_url_clone = PROXY_URL.clone();
        let proxy = warp::path::full()
            .and(warp::method())
            .and(opt_raw_query())
            .and(warp::any().map(move || proxy_url_clone.clone()))
            .and_then(Self::dynamic_proxy_handler)
            .boxed();
        let socket = tokio::net::TcpSocket::new_v4()?;
        socket.set_reuseaddr(true)?;
        socket.bind(SocketAddr::from(([127, 0, 0, 1], port)))?;
        let listener = socket.listen(1024)?;
        let handle = tokio::spawn(async move {
            warp::serve(proxy).incoming(listener).run().await;
        });
        *SERVER_HANDLE.lock().await = Some(handle);
        warn!("[StreamServer] relay listener on {port} was dead after a resume; re-bound it");
        Ok(true)
    }

    async fn dynamic_proxy_handler(
        path: warp::path::FullPath,
        method: warp::http::Method,
        raw_query: String,
        proxy_url: Arc<Mutex<Option<String>>>,
    ) -> Result<warp::http::Response<bytes::Bytes>, warp::Rejection> {
        // None means stop() already ran. The abort only kills the accept loop;
        // hyper's per-connection tasks survive it, so the player's keep-alive
        // connection can still deliver a final poll. A warp rejection here would
        // answer it with a bare 404 (no CORS headers), which the webview reports
        // as a CORS error. Answer with a CORS'd 404 so the straggler dies quietly.
        // First touch of every request. During famine incidents, playlist
        // requests provably leave hls.js and produce no o_pl for seconds: this
        // either shows them arriving here (blockage in our routing below) or
        // not arriving at all (blockage in the socket/accept layer or the
        // webview's pool) — the last unattributed hop.
        if crate::services::ll_diagnostics::is_active() {
            crate::services::ll_diagnostics::event(&format!(
                "\"ev\":\"o_req\",\"p\":{:?}",
                path.as_str()
            ));
        }
        // A playlist asked for while the origin starts waits for its answer, so
        // the player only ever sees the kind of playlist this stream keeps.
        // Before the url is read, so a waited request is served from the new one.
        if method == warp::http::Method::GET
            && matches!(path.as_str().trim_start_matches('/'), "stream.m3u8" | "")
            && !origin_start_settled(&SOLO_ORIGIN_STARTING, ORIGIN_START_WAIT).await
        {
            return Ok(empty_cors(503));
        }
        let Some(manifest_url) = proxy_url.lock().await.clone() else {
            return Ok(empty_cors(404));
        };

        // Handle CORS Preflight INSTANTLY without hitting Twitch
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

        #[cfg(target_os = "ios")]
        if request_path == AUDIO_PLAYLIST {
            let master = audio_only_master(&raw_query).into_bytes();
            return finish_playlist_response(warp::http::StatusCode::OK, request_path, master);
        }

        // ── LL-HLS origin path (active only on low-latency channels) ──
        // When the origin is live it owns the media playlist, parts, and complete
        // segments (served from memory). This must come before the non-LL stable-URL
        // redirect, which shares the `seg/` prefix.
        if crate::services::ll_origin::is_active() {
            // AVPlayer's requests carry `apple=1` (see `ll_origin::render_apple`).
            let apple = parse_directive(&raw_query, "apple") == Some(1);
            let probing = crate::services::relay_probe::is_active();
            // Origin-generated init segment (TS transmux path).
            if request_path == "init.mp4" {
                if probing {
                    crate::services::relay_probe::note_fetch("init".into());
                }
                if let Some(bytes) = crate::services::ll_origin::get_init() {
                    crate::services::ll_diagnostics::event(&format!(
                        "\"ev\":\"o_init\",\"len\":{}",
                        bytes.len()
                    ));
                    return Ok(media_response(arc_bytes(bytes)));
                }
                return Ok(empty_cors(404));
            }
            if let Some(rest) = request_path.strip_prefix("part/") {
                if let Some((sn, k)) = parse_part_path(rest) {
                    let t0 = std::time::Instant::now();
                    let found = if apple {
                        crate::services::ll_origin::get_part_apple(sn, k).await
                    } else {
                        crate::services::ll_origin::get_part(sn, k)
                    };
                    if probing {
                        crate::services::relay_probe::note_fetch(format!(
                            "part {sn}/{k}{} {}ms",
                            if found.is_some() { "" } else { " miss" },
                            t0.elapsed().as_millis()
                        ));
                    }
                    if let Some(bytes) = found {
                        let h = if crate::services::ll_diagnostics::is_active() {
                            crate::services::ll_diagnostics::quick_hash(bytes.as_ref())
                        } else {
                            0
                        };
                        crate::services::ll_diagnostics::event(&format!(
                            "\"ev\":\"o_part\",\"sn\":{sn},\"k\":{k},\"len\":{},\"h\":{h}",
                            bytes.len()
                        ));
                        return Ok(media_response(arc_bytes(bytes)));
                    }
                    crate::services::ll_diagnostics::event(&format!(
                        "\"ev\":\"o_part_miss\",\"sn\":{sn},\"k\":{k}"
                    ));
                }
                return Ok(empty_cors(404));
            }
            if let Some(rest) = request_path.strip_prefix("seg/") {
                if let Some(sn) = rest.strip_suffix(".ts").and_then(|s| s.parse::<u64>().ok()) {
                    if probing {
                        crate::services::relay_probe::note_fetch(format!("seg {sn}"));
                    }
                    if let Some(bytes) = crate::services::ll_origin::get_segment(sn) {
                        // Whole-segment fetch (the suspected A/V-skew trigger): record sn
                        // and size so it correlates with the frontend append burst.
                        crate::services::ll_diagnostics::event(&format!(
                            "\"ev\":\"o_seg\",\"sn\":{sn},\"len\":{}",
                            bytes.len()
                        ));
                        return Ok(media_response(bytes));
                    }
                    crate::services::ll_diagnostics::event(&format!(
                        "\"ev\":\"o_seg_miss\",\"sn\":{sn}"
                    ));
                }
                return Ok(empty_cors(404));
            }
            if request_path == "stream.m3u8" || request_path.is_empty() {
                let msn = parse_directive(&raw_query, "_HLS_msn");
                let part = parse_directive(&raw_query, "_HLS_part");
                // hls.js asks only while it loads; AVPlayer's first load carries no
                // directives. A paused AVPlayer's blocking reloads do not count.
                let wakes = wakes_parked_origin(apple, msn);
                if wakes && crate::services::ll_origin::is_parked() {
                    // The phones' park timer learns the relay woke (a no-op when it
                    // is not parked); the origin itself wakes just below.
                    crate::services::earning_gate::relay_wake();
                }
                crate::services::ll_origin::wake_for_request(wakes);
                if wakes {
                    // A loading player is not a parked one, whichever path serves it.
                    note_solo_plain_request_at(crate::services::ll_origin::mono_ms());
                    run_pending_solo_swap();
                }
                // Serve-side timing: hls.js reports levelLoadTimeOut pairs before
                // stalls even though the blocking hold is bounded well under its
                // budget; this measures whether the server ever actually exceeds
                // it, separating origin-side delay from client-side accounting.
                let t0 = std::time::Instant::now();
                let served = if apple {
                    let port = CURRENT_PORT.lock().await.unwrap_or_default();
                    let base = format!("http://127.0.0.1:{port}/");
                    let hold = parse_directive(&raw_query, "apple_hold")
                        .unwrap_or(crate::services::ll_origin::APPLE_HOLD_BACK_PARTS)
                        .clamp(2, crate::services::ll_origin::APPLE_HOLD_BACK_PARTS);
                    crate::services::ll_origin::serve_playlist_apple(msn, part, &base, hold).await
                } else {
                    crate::services::ll_origin::serve_playlist_checked(msn, part).await
                };
                if probing {
                    crate::services::relay_probe::note_fetch(format!(
                        "pl {}/{} {}ms",
                        msn.map(|v| v as i64).unwrap_or(-1),
                        part.map(|v| v as i64).unwrap_or(-1),
                        t0.elapsed().as_millis()
                    ));
                }
                match served {
                    PlaylistServe::Playlist(pl) => {
                        if crate::services::ll_diagnostics::is_active() {
                            crate::services::ll_diagnostics::event(&format!(
                                "\"ev\":\"o_pl\",\"ms\":{},\"msn\":{},\"part\":{}",
                                t0.elapsed().as_millis(),
                                msn.map(|v| v as i64).unwrap_or(-1),
                                part.map(|v| v as i64).unwrap_or(-1)
                            ));
                        }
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

        // Stable whole-segment projection: a synthetic `vseg/<sid>/<sn>.ts` is
        // 302-redirected to the freshest real CDN URL recorded when the playlist
        // was stabilized, so the player-visible path never changes even as Twitch
        // re-signs the real URL. Handled before any upstream fetch. The LL origin
        // owns `seg/` when active; this scheme uses a distinct `vseg/` prefix.
        if let Some((sid, sn)) = crate::services::hls_projection::parse_vseg_path(request_path) {
            if crate::services::relay_probe::is_active() {
                crate::services::relay_probe::note_fetch(format!("vseg {sn}"));
            }
            return Ok(match crate::services::hls_projection::redirect_target(&sid, sn) {
                Some(url) => warp::http::Response::builder()
                    .status(302)
                    .header("Location", url)
                    .header("Access-Control-Allow-Origin", "*")
                    .header(
                        "Cache-Control",
                        "no-cache, no-store, must-revalidate, max-age=0",
                    )
                    .body(bytes::Bytes::new())
                    .unwrap(),
                None => empty_cors(404),
            });
        }

        // A segment we rewrote out of a playlist whose URLs were absolute. Its
        // real URL is already complete and signed, so it is fetched verbatim —
        // NOT joined against the manifest base and NOT given the manifest's query
        // (that convention is Twitch's, and appending it here would corrupt an
        // already-signed googlevideo URL).
        // Already fetched ahead of the request: hand it straight over. This is
        // the path that removes the startup stall.
        if let Some(index) = request_path
            .strip_prefix("pseg/")
            .and_then(|s| s.parse::<u32>().ok())
        {
            let hit = pseg_map()
                .lock()
                .ok()
                .and_then(|m| m.cache.get(&index).cloned());
            if let Some(bytes) = hit {
                return Ok(media_response(bytes));
            }
        }

        if let Some(target) = pseg_target(request_path) {
            if !relay_may_fetch(&target) {
                warn!("[StreamServer] refused a segment url that is not an https CDN host");
                return Ok(empty_cors(403));
            }
            let transfer = crate::services::link_adapt::begin_transfer(crate::services::link_adapt::SOLO);
            return Ok(match HTTP_CLIENT.get(&target).send().await {
                Ok(res) if res.status().is_success() => match res.bytes().await {
                    // `media_response` sniffs TS vs fMP4 and carries the CORS
                    // headers — the reason this detour exists at all.
                    Ok(bytes) => {
                        transfer.finish(bytes.len() as u64);
                        // Keep it: hls.js re-requests a segment after a recovered
                        // error, and a second surface on the same stream would
                        // otherwise pay for the same download again. The clone is
                        // a refcount, not a copy.
                        if let Some(index) = request_path
                            .strip_prefix("pseg/")
                            .and_then(|s| s.parse::<u32>().ok())
                        {
                            if let Ok(mut m) = pseg_map().lock() {
                                m.keep(index, bytes.clone());
                            }
                        }
                        media_response(bytes)
                    }
                    Err(e) => {
                        error!("[StreamServer] segment body failed: {}", e);
                        empty_cors(502)
                    }
                },
                Ok(res) => {
                    // A 403 is the one to read carefully. Two very different
                    // causes: a signed URL that simply expired (harmless — the
                    // next playlist refresh replaces it), or YouTube's
                    // Proof-of-Origin enforcement, which lets a live stream play
                    // for roughly 30 seconds and THEN starts refusing. The
                    // sequence number distinguishes them: failures that begin
                    // partway into a stream, at a consistent offset, are the
                    // latter and are not fixable by retrying.
                    let sq = target
                        .split("/sq/")
                        .nth(1)
                        .and_then(|s| s.split('/').next())
                        .unwrap_or("?");
                    error!(
                        "[StreamServer] segment returned {} (sq={})",
                        res.status(),
                        sq
                    );
                    // 403/401 on a SIGNED url is the expiry case, which is
                    // recoverable by re-signing rather than terminal.
                    if matches!(res.status().as_u16(), 401 | 403) {
                        refresh_manifest_after_refusal(res.status().as_u16()).await;
                    }
                    empty_cors(res.status().as_u16())
                }
                Err(e) => {
                    error!("[StreamServer] segment request failed: {}", e);
                    empty_cors(502)
                }
            });
        }

        // A playlist request on the plain path: a player is loading, so the
        // stream is not parked, and a swap held while it was can run.
        if request_path.is_empty() || request_path.ends_with(".m3u8") {
            note_solo_plain_request_at(crate::services::ll_origin::mono_ms());
            run_pending_solo_swap();
        }

        // Map the local path to the upstream CDN.
        let fetch_url = map_upstream_url(&manifest_url, &request_path);

        let mut response = match HTTP_CLIENT.get(&fetch_url).send().await {
            Ok(res) => res,
            Err(e) => {
                error!("[StreamServer] Upstream request failed: {}", e);
                return Ok(warp::http::Response::builder()
                    .status(502)
                    .header("Access-Control-Allow-Origin", "*")
                    .body(bytes::Bytes::new())
                    .unwrap());
            }
        };

        // An expiring upstream token starts refusing EVERY fetch once it lapses
        // (Kick's IVS master carries a JWT with an expiry). The segment path
        // already re-signed on a refusal, but this playlist path did not, so a
        // lapsed token surfaced to hls.js as a fatal levelLoadError and playback
        // stopped on a channel that was still perfectly live. Re-sign and retry
        // inline so the refusal never reaches the player.
        if matches!(response.status().as_u16(), 401 | 403) {
            if let Some(fresh) = resign_blocking(&manifest_url).await {
                let retry_url = map_upstream_url(&fresh, &request_path);
                match HTTP_CLIENT.get(&retry_url).send().await {
                    Ok(res) => {
                        info!(
                            "[StreamServer] re-signed after {}; retry returned {}",
                            response.status().as_u16(),
                            res.status().as_u16()
                        );
                        response = res;
                    }
                    Err(e) => error!("[StreamServer] re-signed retry failed: {}", e),
                }
            }
        }

        let status = response.status();
        let mut bytes = match response.bytes().await {
            Ok(b) => b.to_vec(),
            Err(e) => {
                error!("[StreamServer] Failed to read body bytes: {}", e);
                return Ok(warp::http::Response::builder()
                    .status(502)
                    .header("Access-Control-Allow-Origin", "*")
                    .body(bytes::Bytes::new())
                    .unwrap());
            }
        };

        // Playlist handling (never on .ts payloads). These bytes are already in hand,
        // and the live media playlist is re-fetched on every live-edge poll, so this is
        // free. Detection is read-only: the relay is ad-neutral and serves the upstream's
        // segments as they are. Ad markers are only RECORDED, for the UI counter and the
        // resolution-owning plugin (which escalates by swapping the upstream; core never
        // edits ads out). The one rewrite is lowering Twitch's over-declared
        // #EXT-X-TARGETDURATION (6s for ~2s segments) to the real segment size, so hls.js
        // rides at its cushion instead of being forced several seconds back. The
        // parts-based low-latency origin (when enabled) owns its own playlist and never
        // reaches here.
        if !request_path.ends_with(".ts") {
            if let Ok(text) = std::str::from_utf8(&bytes) {
                // Non-Twitch upstreams: retarget only. Ad detection would be
                // scanning for markers that platform never emits, and the
                // `vseg/` projection would rewrite segment URLs that are already
                // absolute, stable, and CORS-open (so the player fetches them
                // straight from the CDN and they never come back through here).
                let generic = upstream_profile() == UpstreamProfile::GenericHls;
                if generic {
                    // Stopped while this was fetched: its segments are not wanted.
                    if proxy_url.lock().await.is_none() {
                        return Ok(empty_cors(404));
                    }
                    let work = crate::services::ad_detect::retarget_playlist(text)
                        .unwrap_or_else(|| text.to_string());
                    // Absolute segment URLs would be fetched straight from the
                    // CDN by the player. That is fine when the CDN is CORS-open
                    // (Kick's IVS is) and fatal when it is not (googlevideo sends
                    // no CORS header at all), so route them back through here.
                    // Same bytes, same network path — they simply arrive from an
                    // origin whose headers we control.
                    bytes = rewrite_absolute_segments(&work).into_bytes();
                    return finish_playlist_response(status, request_path, bytes);
                }
                detect_ads_in_playlist(text);
                #[cfg(mobile)]
                let filtered = crate::services::ad_bypass::filter_and_escalate(text);
                #[cfg(mobile)]
                let text = filtered.as_str();
                // Lower the over-declared TARGETDURATION, then (LIVE only) pin every
                // segment URL stable across refreshes so Twitch re-signing a path
                // can't trip hls.js into replaying a segment. Gated two ways: a
                // VOD/ended playlist (#EXT-X-ENDLIST) is static and fully seekable so
                // rewriting+pruning it would break seeking; and the experimental
                // low-latency engine, when ON, owns the playlist with its own `seg/`
                // scheme (served from memory) — our `vseg/` rewrite alongside it
                // would hand the player two URLs for one media sequence and trip the
                // exact refresh-mismatch we fix, so we only stabilize when the engine
                // is off (the whole-segment path).
                // `hls_kind` tells a recording VOD (`PLAYLIST-TYPE:EVENT`, no
                // ENDLIST, only grows) apart from a live window: it is a VOD
                // for the relay's purposes, and stabilizing it broke seeking
                // past the projection's retention window (GitHub #216).
                let is_live = crate::services::hls_kind::classify(text)
                    == crate::services::hls_kind::PlaylistKind::Live;
                // `plain.m3u8` never meets the engine's `seg/` scheme, so it
                // stabilizes even while the engine runs. So does a live playlist
                // the parts origin did not take (a normal-latency channel with
                // the engine on): nothing serves `seg/` for it, and stable paths
                // are what let "Auto" splice a rendition switch in without a
                // reload.
                let plain = request_path == PLAIN_PLAYLIST;
                let stabilize_ok = is_live
                    && (plain
                        || crate::services::ll_origin::engine_disabled()
                        || !crate::services::ll_origin::is_active());
                let mut work: String = crate::services::ad_detect::retarget_playlist(text)
                    .unwrap_or_else(|| text.to_string());
                // `promote=1`: AVPlayer on the whole-segment path rides the
                // in-progress segment too (never during an ad break).
                if is_live
                    && parse_directive(&raw_query, "promote") == Some(1)
                    && !ad_state().ads_present
                {
                    if let Some(promoted) =
                        crate::services::ad_detect::promote_oldest_prefetch(&work)
                    {
                        work = promoted;
                    }
                }
                if plain && is_live {
                    let promoted = parse_directive(&raw_query, "promote") == Some(1);
                    let gap = crate::services::ll_origin::target_gap_secs().unwrap_or(if promoted {
                        AUTO_PROMOTION_GAP_SECS
                    } else {
                        AUTO_PLAIN_GAP_SECS
                    });
                    work = with_plain_hold_back(&work, gap, crate::services::link_adapt::extra_cushion(crate::services::link_adapt::SOLO));
                }
                if plain && crate::services::relay_probe::is_active() {
                    // The newest listed sequence number, comparable with `vseg`.
                    let first: i64 = work
                        .lines()
                        .find_map(|l| l.strip_prefix("#EXT-X-MEDIA-SEQUENCE:"))
                        .and_then(|v| v.trim().parse().ok())
                        .unwrap_or(-1);
                    let listed = work.matches("#EXTINF:").count() as i64;
                    crate::services::relay_probe::note_fetch(format!(
                        "plain newest {}",
                        first + listed - 1
                    ));
                }
                bytes = if stabilize_ok {
                    SOLO_STABILIZED.store(true, std::sync::atomic::Ordering::Relaxed);
                    let base = crate::services::hls_projection::base_url_of(&manifest_url);
                    crate::services::hls_projection::stabilize(SOLO_STREAM_ID, &work, &base)
                        .into_bytes()
                } else {
                    work.into_bytes()
                };
            }
        }

        // Determine content-type (chunks are video/MP2T, playlists are x-mpegURL)
        let content_type = if request_path.ends_with(".ts") {
            "video/MP2T"
        } else {
            "application/x-mpegURL"
        };

        Ok(warp::http::Response::builder()
            .status(status)
            .header("Content-Type", content_type)
            .header("Access-Control-Allow-Origin", "*")
            .header("Access-Control-Allow-Methods", "GET, OPTIONS")
            .header("Access-Control-Allow-Headers", "*")
            .header(
                "Cache-Control",
                "no-cache, no-store, must-revalidate, max-age=0",
            )
            .header("Pragma", "no-cache")
            .header("Expires", "0")
            .body(bytes.into()) // Return perfectly preserved source bytes!
            .unwrap())
    }

    async fn proxy_handler() -> Result<warp::http::Response<bytes::Bytes>, warp::Rejection> {
        let url = PROXY_URL
            .lock()
            .await
            .clone()
            .ok_or_else(|| warp::reject::not_found())?;

        let response = match HTTP_CLIENT.get(&url).send().await {
            Ok(res) => res,
            Err(e) => {
                error!("[StreamServer] Upstream request failed: {}", e);
                return Ok(warp::http::Response::builder()
                    .status(502)
                    .header("Access-Control-Allow-Origin", "*")
                    .body(bytes::Bytes::new())
                    .unwrap());
            }
        };

        let status = response.status();
        let bytes = match response.bytes().await {
            Ok(b) => b.to_vec(),
            Err(e) => {
                error!("[StreamServer] Failed to read body bytes: {}", e);
                return Ok(warp::http::Response::builder()
                    .status(502)
                    .header("Access-Control-Allow-Origin", "*")
                    .body(bytes::Bytes::new())
                    .unwrap());
            }
        };

        let mut rewritten_bytes = bytes.clone();

        // Rewrite relative URLs to absolute URLs for VOD/Clip M3U8 manifests
        if let Ok(m3u8_str) = String::from_utf8(bytes) {
            if m3u8_str.starts_with("#EXTM3U") {
                let base_url = if let Some(last_slash) = url.rfind('/') {
                    &url[..=last_slash]
                } else {
                    &url
                };

                let mut new_m3u8 = String::with_capacity(m3u8_str.len() + 1024);
                for line in m3u8_str.lines() {
                    let trimmed = line.trim();
                    if trimmed.is_empty() {
                        new_m3u8.push('\n');
                        continue;
                    }
                    if trimmed.starts_with('#')
                        || trimmed.starts_with("http://")
                        || trimmed.starts_with("https://")
                    {
                        new_m3u8.push_str(line);
                        new_m3u8.push('\n');
                    } else {
                        new_m3u8.push_str(base_url);
                        new_m3u8.push_str(trimmed);
                        new_m3u8.push('\n');
                    }
                }
                rewritten_bytes = new_m3u8.into_bytes();
            }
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
            .body(rewritten_bytes.into())
            .unwrap())
    }

    pub async fn stop() -> Result<()> {
        let installs = SOLO_INSTALLS.load(std::sync::atomic::Ordering::SeqCst);
        if let Some(handle) = SERVER_HANDLE.lock().await.take() {
            handle.abort();
        }
        *PROXY_URL.lock().await = None;
        *CURRENT_PORT.lock().await = None;
        release_stopped_upstream(installs).await;
        reset_ad_state();
        set_solo_session(None);
        crate::services::link_adapt::end(crate::services::link_adapt::SOLO);
        Ok(())
    }

    async fn get_current_port() -> Result<u16> {
        CURRENT_PORT
            .lock()
            .await
            .ok_or_else(|| anyhow::anyhow!("No server running"))
    }
}

/// Every test that touches the solo relay's process-wide state must hold this.
#[cfg(test)]
pub(crate) static SOLO_GLOBALS_TEST_LOCK: std::sync::Mutex<()> = std::sync::Mutex::new(());

#[cfg(test)]
mod relay_rewrite_tests {
    use super::*;

    fn solo_state() -> std::sync::MutexGuard<'static, ()> {
        SOLO_GLOBALS_TEST_LOCK.lock().unwrap_or_else(|e| e.into_inner())
    }

    #[tokio::test]
    async fn a_playlist_request_without_an_origin_start_is_served_at_once() {
        let flag = tokio::sync::watch::Sender::new(false);
        let settled = tokio::time::timeout(
            std::time::Duration::from_millis(50),
            origin_start_settled(&flag, ORIGIN_START_WAIT),
        )
        .await;
        assert_eq!(settled, Ok(true));
    }

    #[tokio::test]
    async fn a_playlist_request_during_an_origin_start_waits_for_it_to_finish() {
        let flag = tokio::sync::watch::Sender::new(false);
        let starting = OriginStarting::begin(&flag);
        let waiter = origin_start_settled(&flag, ORIGIN_START_WAIT);
        tokio::pin!(waiter);

        // Still starting: the request must not fall through to the plain path.
        assert!(
            tokio::time::timeout(std::time::Duration::from_millis(50), waiter.as_mut())
                .await
                .is_err(),
            "answered while the origin was still starting"
        );

        drop(starting);
        assert!(waiter.await, "the finished start lets the request through");
    }

    #[tokio::test]
    async fn a_playlist_request_gives_up_on_an_origin_start_that_overruns() {
        let flag = tokio::sync::watch::Sender::new(false);
        let _starting = OriginStarting::begin(&flag);
        assert!(!origin_start_settled(&flag, std::time::Duration::from_millis(20)).await);
    }

    #[tokio::test]
    async fn a_failed_origin_start_never_leaves_requests_waiting() {
        let flag = tokio::sync::watch::Sender::new(false);
        let start = async {
            let _starting = OriginStarting::begin(&flag);
            Err::<(), _>("upstream refused")?;
            Ok::<(), &str>(())
        };
        assert!(start.await.is_err());
        assert!(!*flag.borrow());
        assert!(origin_start_settled(&flag, std::time::Duration::from_millis(20)).await);
    }

    #[test]
    fn a_whole_segment_stream_reads_as_parked_after_the_idle_span_until_a_request() {
        let _state = solo_state();
        let span = crate::services::ll_origin::park_idle_ms();
        let asked = u64::MAX / 2;

        note_solo_plain_request_at(0);
        assert!(!solo_parked_at(asked + span), "no request yet: not parked");

        note_solo_plain_request_at(asked);
        assert!(!solo_parked_at(asked + span - 1));
        assert!(solo_parked_at(asked + span), "idle for the span: parked");

        note_solo_plain_request_at(asked + span);
        assert!(!solo_parked_at(asked + span), "a fresh playlist request clears it");

        note_solo_plain_request_at(0);
    }

    #[test]
    fn a_swap_held_during_a_park_is_taken_by_the_next_request_once() {
        let _state = solo_state();
        let url = "https://example.test/fresh.m3u8".to_string();
        let mut slot = PENDING_SOLO_SWAP.lock().unwrap_or_else(|e| e.into_inner());
        *slot = None;

        // Parked: the swap is stored and nothing is applied.
        assert_eq!(
            crate::services::ll_origin::hold_swap_if_parked(&mut slot, true, url.clone()),
            None
        );
        assert_eq!(slot.as_deref(), Some(url.as_str()));

        // A request while still parked leaves it held; the next loading one takes it once.
        assert_eq!(crate::services::ll_origin::take_held_swap(&mut slot, true), None);
        assert_eq!(
            crate::services::ll_origin::take_held_swap(&mut slot, false).as_deref(),
            Some(url.as_str())
        );
        assert_eq!(crate::services::ll_origin::take_held_swap(&mut slot, false), None);
    }

    #[test]
    fn only_a_loading_player_wakes_a_parked_origin() {
        assert!(wakes_parked_origin(false, Some(1)));
        assert!(wakes_parked_origin(true, None));
        assert!(!wakes_parked_origin(true, Some(1)));
    }

    #[test]
    fn a_stream_being_loaded_never_reads_as_parked() {
        let span = 30_000;
        let asked = 1_000_000;

        // The origin is parked but a player asked inside the span: it is loading.
        assert!(!parked_from(true, true, asked, asked, span));
        assert!(!parked_from(true, true, asked, asked + span - 1, span));
        // Idle for the span, or never asked: the parked origin reads as parked.
        assert!(parked_from(true, true, asked, asked + span, span));
        assert!(parked_from(true, true, 0, asked, span));

        // A whole-segment stream (origin inactive) parks only after the span.
        assert!(!parked_from(false, false, asked, asked + span - 1, span));
        assert!(parked_from(false, false, asked, asked + span, span));
        assert!(!parked_from(false, false, 0, asked, span), "no request yet: not parked");

        // A running parts origin parks itself; this reading never does.
        assert!(!parked_from(false, true, asked, asked + span, span));
    }

    #[test]
    fn a_twitch_start_leaves_no_other_providers_re_signer_behind() {
        let _state = solo_state();
        let rt = tokio::runtime::Builder::new_current_thread().enable_all().build().unwrap();
        let calls = Arc::new(std::sync::atomic::AtomicUsize::new(0));
        let counted = calls.clone();
        rt.block_on(async {
            let stale = "https://example.test/stale.m3u8";
            set_manifest_refresher(Some(Arc::new(move || {
                counted.fetch_add(1, std::sync::atomic::Ordering::SeqCst);
                Box::pin(async { Some("https://example.test/fresh.m3u8".to_string()) })
                    as futures::future::BoxFuture<'static, Option<String>>
            })))
            .await;
            *PROXY_URL.lock().await = Some(stale.to_string());

            // Another provider's start brings its own re-signer.
            let own: Refresher = Arc::new(|| {
                Box::pin(async { Some("https://example.test/own.m3u8".to_string()) })
                    as futures::future::BoxFuture<'static, Option<String>>
            });
            install_solo_upstream(SoloUpstream {
                profile: UpstreamProfile::GenericHls,
                refresher: Some(own),
                session: None,
            })
            .await
            .unwrap();
            assert_eq!(upstream_profile(), UpstreamProfile::GenericHls);
            assert!(REFRESHER.lock().await.is_some());

            install_solo_upstream(SoloUpstream::twitch()).await.unwrap();
            assert_eq!(upstream_profile(), UpstreamProfile::Twitch);
            assert_eq!(resign_blocking(stale).await, None, "nothing re-signs a Twitch stream");
            assert_eq!(calls.load(std::sync::atomic::Ordering::SeqCst), 0);

            *PROXY_URL.lock().await = None;
        });
    }

    #[test]
    fn a_provider_switch_whose_session_was_replaced_by_a_twitch_start_installs_nothing() {
        let _state = solo_state();
        let rt = tokio::runtime::Builder::new_current_thread().enable_all().build().unwrap();
        rt.block_on(async {
            install_solo_upstream(SoloUpstream::twitch()).await.unwrap();

            let own: Refresher = Arc::new(|| {
                Box::pin(async { Some("https://example.test/own.m3u8".to_string()) })
                    as futures::future::BoxFuture<'static, Option<String>>
            });
            let ended: SessionCheck = Arc::new(|| false);
            let switched = install_solo_upstream(SoloUpstream {
                profile: UpstreamProfile::GenericHls,
                refresher: Some(own.clone()),
                session: Some(ended),
            })
            .await;
            assert!(switched.is_err(), "the replaced session's switch is refused");
            assert_eq!(upstream_profile(), UpstreamProfile::Twitch);
            assert!(REFRESHER.lock().await.is_none(), "no re-signer is left for the Twitch stream");

            // The same switch while its session is current goes through.
            let current: SessionCheck = Arc::new(|| true);
            install_solo_upstream(SoloUpstream {
                profile: UpstreamProfile::GenericHls,
                refresher: Some(own),
                session: Some(current),
            })
            .await
            .unwrap();
            assert_eq!(upstream_profile(), UpstreamProfile::GenericHls);
            assert!(REFRESHER.lock().await.is_some());

            install_solo_upstream(SoloUpstream::twitch()).await.unwrap();
            assert!(REFRESHER.lock().await.is_none());
        });
    }

    #[test]
    fn a_local_hls_start_installs_its_own_upstream_under_the_start_lock() {
        let _state = solo_state();
        let rt = tokio::runtime::Builder::new_current_thread().enable_all().build().unwrap();
        rt.block_on(async {
            let own: Refresher = Arc::new(|| {
                Box::pin(async { Some("https://example.test/own.m3u8".to_string()) })
                    as futures::future::BoxFuture<'static, Option<String>>
            });
            install_solo_upstream(SoloUpstream {
                profile: UpstreamProfile::Twitch,
                refresher: Some(own),
                session: None,
            })
            .await
            .unwrap();

            let ended: SessionCheck = Arc::new(|| false);
            let refused = install_solo_upstream_locked(SoloUpstream {
                profile: UpstreamProfile::GenericHls,
                refresher: None,
                session: Some(ended),
            })
            .await;
            assert!(refused.is_err(), "a start whose session ended installs nothing");
            assert_eq!(upstream_profile(), UpstreamProfile::Twitch);
            assert!(REFRESHER.lock().await.is_some(), "the refused start left the relay's re-signer alone");

            install_solo_upstream_locked(SoloUpstream {
                profile: UpstreamProfile::GenericHls,
                refresher: None,
                session: None,
            })
            .await
            .unwrap();
            assert_eq!(upstream_profile(), UpstreamProfile::GenericHls);
            assert!(REFRESHER.lock().await.is_none(), "the earlier stream's re-signer is gone");

            install_solo_upstream(SoloUpstream::twitch()).await.unwrap();
        });
    }

    fn pseg_held(index: u32) -> (bool, bool) {
        let m = pseg_map().lock().unwrap();
        (m.cache.contains_key(&index), m.by_index.contains_key(&index))
    }

    fn fill_pseg() -> u32 {
        let mut m = pseg_map().lock().unwrap();
        let index = m.intern("https://example.test/seg/1.ts");
        m.keep(index, bytes::Bytes::from_static(b"segment"));
        index
    }

    fn a_refresher() -> Refresher {
        Arc::new(|| Box::pin(async { None }) as futures::future::BoxFuture<'static, Option<String>>)
    }

    #[test]
    fn a_stop_lets_the_streams_segments_and_re_signer_go() {
        let _state = solo_state();
        let rt = tokio::runtime::Builder::new_current_thread().enable_all().build().unwrap();
        rt.block_on(async {
            set_manifest_refresher(Some(a_refresher())).await;
            let segment = fill_pseg();
            assert_eq!(pseg_held(segment), (true, true));

            StreamServer::stop().await.unwrap();
            assert_eq!(pseg_held(segment), (false, false));
            assert!(REFRESHER.lock().await.is_none());

            pseg_map().lock().unwrap().keep(segment, bytes::Bytes::from_static(b"late"));
            assert!(!pseg_held(segment).0, "a download finishing after the stop is not kept");
        });
    }

    #[test]
    fn a_start_beside_a_stop_keeps_its_own_segments_and_re_signer() {
        let _state = solo_state();
        let rt = tokio::runtime::Builder::new_current_thread().enable_all().build().unwrap();
        rt.block_on(async {
            let installs = SOLO_INSTALLS.load(std::sync::atomic::Ordering::SeqCst);
            install_solo_upstream(SoloUpstream {
                profile: UpstreamProfile::GenericHls,
                refresher: Some(a_refresher()),
                session: None,
            })
            .await
            .unwrap();
            let segment = fill_pseg();

            release_stopped_upstream(installs).await;
            assert_eq!(pseg_held(segment), (true, true));
            assert!(REFRESHER.lock().await.is_some());

            install_solo_upstream(SoloUpstream::twitch()).await.unwrap();
        });
    }

    #[test]
    fn a_restart_gate_lets_a_loading_player_restart_a_parked_origin_only() {
        let restart = |loading: bool, origin_parked: bool| {
            let stopped = std::cell::Cell::new(false);
            let allowed = stop_origin_for_restart(
                loading,
                || stopped.set(true),
                || {
                    if origin_parked {
                        false
                    } else {
                        stopped.set(true);
                        true
                    }
                },
            );
            (allowed, stopped.get())
        };
        assert_eq!(restart(true, true), (true, true), "parked and loading: restarts");
        assert_eq!(restart(false, true), (false, false), "parked and idle: refused");
        assert_eq!(restart(false, false), (true, true), "unparked: restarts");
        assert_eq!(restart(true, false), (true, true));
    }

    #[test]
    fn a_player_on_the_plain_playlist_is_loading_for_the_park_span_only() {
        let _state = solo_state();
        let span = crate::services::ll_origin::park_idle_ms();
        let asked = u64::MAX / 2;

        note_solo_plain_request_at(0);
        assert!(!solo_loading_at(asked), "no request yet: not loading");

        note_solo_plain_request_at(asked);
        assert!(solo_loading_at(asked + span - 1));
        assert!(!solo_loading_at(asked + span));

        note_solo_plain_request_at(0);
    }

    #[test]
    fn a_local_hls_stream_never_reads_as_parked_while_its_playlists_keep_coming() {
        let _state = solo_state();
        let span = crate::services::ll_origin::park_idle_ms();
        let started = u64::MAX / 2;

        // The hand-off notes once, then each playlist poll does.
        note_solo_plain_request_at(started);
        for poll in 1..=4 {
            let at = started + poll * (span / 2);
            note_solo_plain_request_at(at);
            assert!(!solo_parked_at(at + span - 1), "polled {poll}: still playing");
        }

        // The player stops polling: parked once a whole span goes by.
        let last = started + 4 * (span / 2);
        assert!(solo_parked_at(last + span));

        // The real note stamps the clock, so the stream reads as loading.
        note_solo_playlist_request();
        assert!(!solo_parked_at(crate::services::ll_origin::mono_ms()));
        note_solo_plain_request_at(0);
    }

    #[test]
    fn a_held_swap_outlives_a_reset_and_goes_with_a_stop_or_a_start() {
        let _state = solo_state();
        let rt = tokio::runtime::Builder::new_current_thread().enable_all().build().unwrap();
        let url = "https://example.test/fresh.m3u8".to_string();
        let held = || PENDING_SOLO_SWAP.lock().unwrap_or_else(|e| e.into_inner()).clone();

        set_solo_session(Some("somechannel".to_string()));
        assert!(held().is_none());

        // Parked: the swap is held, not applied.
        rt.block_on(swap_upstream_at(url.clone(), true)).unwrap();
        assert_eq!(held().as_deref(), Some(url.as_str()));

        // The restart a swap itself runs resets the ad state and keeps the swap.
        reset_ad_state();
        assert_eq!(held().as_deref(), Some(url.as_str()));

        // A player loads again: the take hands it over once.
        note_solo_plain_request_at(crate::services::ll_origin::mono_ms());
        assert_eq!(take_pending_solo_swap().map(|(u, _)| u).as_deref(), Some(url.as_str()));
        assert_eq!(take_pending_solo_swap(), None);

        // Held again, a stop (or a new start) drops it.
        rt.block_on(swap_upstream_at(url.clone(), true)).unwrap();
        set_solo_session(None);
        assert!(held().is_none());
        assert!(
            rt.block_on(swap_upstream_at(url, true)).is_err(),
            "no session: nothing to hold a swap for"
        );
        assert!(held().is_none());

        note_solo_plain_request_at(0);
    }

    #[test]
    fn a_held_swap_keeps_its_mode_and_entitled() {
        let _state = solo_state();
        let rt = tokio::runtime::Builder::new_current_thread().enable_all().build().unwrap();
        let url = "https://example.test/direct.m3u8".to_string();
        let meta = SwapMeta { mode: "turbo".to_string(), entitled: true, region: None };

        set_solo_session(Some("somechannel".to_string()));
        rt.block_on(swap_upstream_at_with(url.clone(), true, Some(meta.clone()))).unwrap();

        note_solo_plain_request_at(crate::services::ll_origin::mono_ms());
        assert_eq!(take_pending_solo_swap(), Some((url.clone(), Some(meta))));

        rt.block_on(swap_upstream_at_with(url.clone(), true, Some(SwapMeta { mode: "plugin".into(), entitled: false, region: Some("EU".into()) })))
            .unwrap();
        rt.block_on(swap_upstream_at(url, true)).unwrap();
        note_solo_plain_request_at(crate::services::ll_origin::mono_ms());
        assert_eq!(take_pending_solo_swap().map(|(_, m)| m), Some(None));

        set_solo_session(None);
        note_solo_plain_request_at(0);
    }

    #[test]
    fn the_pivot_payload_names_the_source_only_when_the_swap_does() {
        let plain = pivot_payload("http://localhost:1/s.m3u8", "somechannel", None);
        assert!(plain.get("mode").is_none() && plain.get("entitled").is_none());
        let named = pivot_payload(
            "http://localhost:1/s.m3u8",
            "somechannel",
            Some(&SwapMeta { mode: "auth-only".into(), entitled: false, region: Some("EU".into()) }),
        );
        assert_eq!(named["mode"], "auth-only");
        assert_eq!(named["entitled"], false);
        assert_eq!(named["region"], "EU");
        assert_eq!(named["channel"], "somechannel");
    }

    #[test]
    fn ll_origin_stands_down_on_loopback_plugin_upstreams() {
        assert!(!should_probe_ll_origin(true, UpstreamProfile::Twitch, "http://127.0.0.1:54321/s/1/0"));
        assert!(!should_probe_ll_origin(true, UpstreamProfile::Twitch, "http://localhost:54321/s/1/0"));
        assert!(should_probe_ll_origin(true, UpstreamProfile::Twitch, "https://video-weaver.jfk04.hls.ttvnw.net/v1/playlist/abc.m3u8"));
        assert!(!should_probe_ll_origin(false, UpstreamProfile::Twitch, "https://video-weaver.jfk04.hls.ttvnw.net/v1/playlist/abc.m3u8"));
        assert!(!should_probe_ll_origin(true, UpstreamProfile::GenericHls, "https://video-weaver.jfk04.hls.ttvnw.net/v1/playlist/abc.m3u8"));
    }

    #[test]
    fn the_plain_playlist_carries_the_target_never_under_three_targets() {
        let pl = "#EXTM3U\n#EXT-X-TARGETDURATION:2\n#EXT-X-MEDIA-SEQUENCE:5\n#EXTINF:2.000,\nseg.ts\n";
        let auto = with_plain_hold_back(pl, AUTO_PLAIN_GAP_SECS, 0.0);
        assert!(auto.contains("#EXT-X-TARGETDURATION:2\n#EXT-X-SERVER-CONTROL:HOLD-BACK=6.000\n"));
        let wide = with_plain_hold_back(pl, 8.0, 1.5);
        assert!(wide.contains("HOLD-BACK=9.500"));
        let declared = "#EXTM3U\n#EXT-X-TARGETDURATION:2\n#EXT-X-SERVER-CONTROL:CAN-BLOCK-RELOAD=YES\n";
        assert_eq!(with_plain_hold_back(declared, 9.0, 0.0), declared);
    }

    #[test]
    fn the_audio_only_master_declares_aac_alone_over_the_plain_playlist() {
        let master = audio_only_master("t=1&promote=1");
        assert!(master.starts_with("#EXTM3U\n"));
        assert!(master.contains("CODECS=\"mp4a.40.2\""));
        assert!(!master.contains("avc1") && !master.contains("RESOLUTION"));
        assert!(master.trim_end().ends_with("\nplain.m3u8?t=1&promote=1"));
        assert!(audio_only_master("").trim_end().ends_with("\nplain.m3u8"));
        assert_eq!(AUDIO_PLAYLIST, "audio.m3u8");
    }

    #[test]
    fn the_init_named_by_ext_x_map_comes_through_the_relay_too() {
        let playlist = concat!(
            "#EXTM3U\n",
            "#EXT-X-VERSION:7\n",
            "#EXT-X-MAP:URI=\"https://cdn.example.com/live/init.mp4\"\n",
            "#EXTINF:2.000,\n",
            "https://cdn.example.com/live/seg-1.m4s\n",
        );
        let (out, segments, init) = rewrite_uris(playlist);
        let init = init.expect("the EXT-X-MAP uri must be interned");
        assert!(
            out.contains(&format!("#EXT-X-MAP:URI=\"pseg/{}\"", init)),
            "the init must be served by the relay, not fetched from the CDN: {out}"
        );
        assert_eq!(segments.len(), 1);
        assert!(!out.contains("cdn.example.com"), "an upstream url leaked: {out}");
    }

    /// SN-263: a YouTube tile handed googlevideo urls straight to the player,
    /// which CORS blocks. Each tile relay rewrites them into its own map, and one
    /// tile's `pseg/<n>` never resolves to another tile's segment.
    #[test]
    fn each_tile_rewrites_absolute_segments_into_its_own_map() {
        // http:// so the relay refuses to prefetch: no runtime, no network.
        let a_list = "#EXTM3U\n#EXT-X-MEDIA-SEQUENCE:7\n#EXTINF:2.0,\nhttp://rr1.googlevideo.test/a/sq/7\n";
        let b_list = "#EXTM3U\n#EXT-X-MEDIA-SEQUENCE:7\n#EXTINF:2.0,\nhttp://rr2.googlevideo.test/b/sq/7\n";
        let (a, b) = (new_pseg(), new_pseg());
        let a_out = rewrite_absolute_segments_for(&a, a_list, "tile-a");
        let b_out = rewrite_absolute_segments_for(&b, b_list, "tile-b");
        assert!(!a_out.contains("googlevideo"), "an upstream url leaked: {a_out}");
        assert!(!b_out.contains("googlevideo"), "an upstream url leaked: {b_out}");
        let index = |out: &str| -> u32 {
            out.lines().find_map(|l| l.strip_prefix("pseg/")).unwrap().parse().unwrap()
        };
        let target = |map: &SharedPseg, n: u32| map.lock().unwrap().by_index.get(&n).cloned();
        assert_eq!(target(&a, index(&a_out)).as_deref(), Some("http://rr1.googlevideo.test/a/sq/7"));
        assert_eq!(target(&b, index(&b_out)).as_deref(), Some("http://rr2.googlevideo.test/b/sq/7"));

        clear_pseg(&a);
        assert_eq!(target(&a, index(&a_out)), None, "a retargeted tile forgets its old segments");
    }

    #[test]
    fn a_relative_map_uri_is_left_for_the_existing_relative_handling() {
        let playlist = "#EXT-X-MAP:URI=\"init.mp4\"\n#EXTINF:2.0,\nseg.ts\n";
        let (out, segments, init) = rewrite_uris(playlist);
        assert_eq!(init, None);
        assert!(segments.is_empty());
        assert!(out.contains("#EXT-X-MAP:URI=\"init.mp4\""), "{out}");
    }

    /// The two playlists hls.js reported in a "media sequence mismatch 322"
    /// (Kick, IVS), exactly as the relay served them. The second came right
    /// after a new `playlist-creation` DATERANGE.
    const RELAYED_321: &str = include_str!("fixtures/kick_ivs_relayed_seq321.m3u8");
    const RELAYED_322: &str = include_str!("fixtures/kick_ivs_relayed_seq322.m3u8");

    /// Turn a relayed fixture back into what IVS sent: each `pseg/<n>` line
    /// becomes an absolute segment URL whose path is fixed per sequence number
    /// and whose `dna=` signature changes with every `playlist-creation`, which
    /// is how IVS re-signs a recreated playlist.
    fn upstream_of(relayed: &str) -> String {
        let scan = crate::services::hls_seq_ids::scan(relayed).expect("a media playlist");
        let creation = relayed
            .split("playlist-creation-")
            .nth(1)
            .and_then(|s| s.split('"').next())
            .expect("a playlist-creation id");
        let mut sn = scan.first;
        let mut out = String::new();
        for line in relayed.lines() {
            if line.starts_with("pseg/") {
                out.push_str(&format!(
                    "https://fa723fc1b171.1da94767c301.j.cloudfront.hls.live-video.net/v1/segment/seg{sn}.ts?dna=sig{creation}"
                ));
                sn += 1;
            } else {
                out.push_str(line);
            }
            out.push('\n');
        }
        out
    }

    /// (sequence number, relay uri) for every segment, the pairs hls.js
    /// compares between refreshes.
    fn segment_uris(served: &str) -> Vec<(u64, String)> {
        let first = crate::services::hls_seq_ids::scan(served).expect("a media playlist").first;
        served
            .lines()
            .filter(|l| crate::services::hls_seq_ids::is_uri_line(l.trim()))
            .enumerate()
            .map(|(i, l)| (first + i as u64, l.trim().to_string()))
            .collect()
    }

    #[test]
    fn the_logged_mismatch_is_the_same_sequence_number_under_two_paths() {
        let before = segment_uris(RELAYED_321);
        let after = segment_uris(RELAYED_322);
        assert_eq!(before[1], (322, "pseg/72".to_string()));
        assert_eq!(after[0], (322, "pseg/78".to_string()));
    }

    #[test]
    fn a_recreated_ivs_playlist_keeps_every_segments_relay_path() {
        let mut m = PsegMap::default();
        let (first, _, _) = rewrite_uris_in(&mut m, &upstream_of(RELAYED_321));
        let (second, _, _) = rewrite_uris_in(&mut m, &upstream_of(RELAYED_322));
        assert!(first.contains("#EXT-X-MEDIA-SEQUENCE:321\n"), "{first}");
        assert!(second.contains("#EXT-X-MEDIA-SEQUENCE:322\n"), "{second}");

        let before = segment_uris(&first);
        let after = segment_uris(&second);
        let mut overlap = 0;
        for (sn, uri) in &after {
            if let Some((_, old)) = before.iter().find(|(s, _)| s == sn) {
                assert_eq!(uri, old, "sequence {sn} changed its relay path");
                overlap += 1;
            }
        }
        assert_eq!(overlap, 6, "322..=327 are in both windows");

        // The newest segment is new and the index behind a kept path now
        // points at the freshest signature.
        assert_eq!(after.last().unwrap().0, 328);
        let idx: u32 = after[0].1.strip_prefix("pseg/").unwrap().parse().unwrap();
        assert!(m.by_index[&idx].ends_with("seg322.ts?dna=sig1791827445"));
    }

    #[test]
    fn prefetch_lines_are_neither_rewritten_nor_counted_as_segments() {
        let mut m = PsegMap::default();
        let upstream = upstream_of(RELAYED_322);
        let (out, segments, _) = rewrite_uris_in(&mut m, &upstream);
        assert_eq!(segments.len(), 7);
        let prefetch_in = upstream.lines().filter(|l| l.starts_with("#EXT-X-PREFETCH:")).count();
        let prefetch_out: Vec<&str> =
            out.lines().filter(|l| l.starts_with("#EXT-X-PREFETCH:")).collect();
        assert_eq!(prefetch_in, 2);
        assert_eq!(prefetch_out.len(), 2);
        assert!(prefetch_out.iter().all(|l| l.contains("cloudfront.hls.live-video.net")));
        assert_eq!(segment_uris(&out).last().unwrap().0, 328);
    }

    #[test]
    fn an_upstream_restart_never_moves_the_relayed_sequence_backwards() {
        let mut m = PsegMap::default();
        let (a, _, _) = rewrite_uris_in(&mut m, &upstream_of(RELAYED_322));
        let restarted = upstream_of(RELAYED_321)
            .replace("#EXT-X-MEDIA-SEQUENCE:321", "#EXT-X-MEDIA-SEQUENCE:0")
            .replace("seg", "restart-seg");
        let (b, _, _) = rewrite_uris_in(&mut m, &restarted);
        let last_before = segment_uris(&a).last().unwrap().0;
        let first_after = segment_uris(&b)[0].0;
        assert_eq!(first_after, last_before + 1, "{b}");
        // And none of the restarted segments reuses an earlier path.
        let old: Vec<String> = segment_uris(&a).into_iter().map(|(_, u)| u).collect();
        assert!(segment_uris(&b).iter().all(|(_, u)| !old.contains(u)));
    }

    #[test]
    fn a_playlist_without_a_media_sequence_keeps_url_keyed_paths() {
        let mut m = PsegMap::default();
        let pl = "#EXTM3U\n#EXTINF:2.0,\nhttps://cdn.example.com/a.ts\n";
        let (first, _, _) = rewrite_uris_in(&mut m, pl);
        let (again, _, _) = rewrite_uris_in(&mut m, pl);
        assert_eq!(first, again);
        assert!(!first.contains("MEDIA-SEQUENCE"));
    }

    #[test]
    fn the_relay_will_not_fetch_on_a_playlists_say_so_outside_https_cdns() {
        // Every platform on this path looks like these, and must keep working.
        assert!(relay_may_fetch("https://rr5---sn-q4fl6nsd.googlevideo.com/videoplayback/x"));
        assert!(relay_may_fetch(
            "https://fa723fc1b171.us-west-2.playback.live-video.net/api/video/v1/x.ts"
        ));
        // Everything that would make the relay a fetcher for this machine.
        assert!(!relay_may_fetch("http://rr5---sn-q4fl6nsd.googlevideo.com/videoplayback/x"));
        assert!(!relay_may_fetch("https://127.0.0.1:8080/admin"));
        assert!(!relay_may_fetch("https://192.168.1.1/cgi-bin/reboot"));
        assert!(!relay_may_fetch("https://[::1]/x"));
        assert!(!relay_may_fetch("https://localhost/x"));
        assert!(!relay_may_fetch("https://api.localhost./x"));
        assert!(!relay_may_fetch("file:///etc/passwd"));
        assert!(!relay_may_fetch("not a url"));
    }
}
