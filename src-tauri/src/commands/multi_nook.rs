use crate::commands::streaming::StreamStartResult;
use crate::models::settings::{AppState, AudioBoostSettings};
use crate::rt::{AppHandle, Window};
use crate::services::multi_nook_server::{
    MultiNookServer, PromotionTarget, TileProfile, TilePromotion, TileRefresher,
};
use crate::services::stream_server::{
    SessionCheck, SoloUpstream, StreamServer, UpstreamProfile,
};
use crate::services::providers::source::PlaybackKind;
use crate::services::providers::watch_urls::WatchTarget;
use crate::services::twitch_resolver as tr;
use log::debug;
use tauri::{Emitter, State};

/// Maximum number of concurrent streams allowed
const MAX_STREAMS: usize = 25;

/// Extract the channel login from a twitch.tv live URL. MultiNook tiles are
/// always live channels, so this is enough.
fn channel_from_url(url: &str) -> Option<String> {
    let after = url.split("twitch.tv/").nth(1)?;
    let seg = after.split(['/', '?', '#']).next()?.trim();
    if seg.is_empty() || seg == "videos" || seg == "directory" {
        return None;
    }
    Some(seg.to_lowercase())
}

/// The quality a tile asks its resolver for: its own pick, held to about
/// `cap` lines while it is a small tile. A height is what both resolvers'
/// pickers understand; a channel without a rendition near it gets the
/// nearest it has. "worst" and audio-only already sit under any cap.
pub fn tile_quality(own: &str, cap: Option<u32>) -> String {
    let Some(cap) = cap else { return own.to_string() };
    let lower = own.trim().to_ascii_lowercase();
    if lower == "worst" || lower.starts_with("audio") {
        return own.to_string();
    }
    match crate::services::quality::parse_quality_height(&lower) {
        Some(h) if h <= cap => own.to_string(),
        _ => format!("{cap}p"),
    }
}

/// On a handheld, a grid tile left on "auto" stops at 480p: its web view
/// cannot decode several 1080p60 streams at once. A quality picked on the tile
/// is kept. Only the grid's own tiles (`cell-`); the other screen's have theirs.
fn handheld_cap(stream_id: &str, auto: bool, cap: Option<u32>) -> Option<u32> {
    if cfg!(target_os = "android") && auto && stream_id.starts_with("cell-") {
        Some(cap.map_or(480, |c| c.min(480)))
    } else {
        cap
    }
}

/// Start a stream for multi-stream mode. Each tile resolves natively (same
/// pipeline as the solo player) and gets its own proxy server.
#[tauri::command]
pub async fn start_multi_nook(
    stream_id: String,
    url: String,
    quality: String,
    // Which platform this tile is on. Absent means Twitch, matching the
    // frontend's bare-key convention, so older callers keep working.
    provider: Option<String>,
    // The tile starts as one of the small tiles of a main layout, so the
    // small-tile quality cap applies. Absent means a full-size tile.
    small: Option<bool>,
    state: State<'_, AppState>,
) -> Result<String, String> {
    let provider = provider.unwrap_or_else(|| "twitch".to_string());
    let cap = cap_for(&state, small)?;
    // "Auto" is the tile's own pick, before the small-tile cap names a height.
    let auto = crate::commands::streaming::is_auto_quality(&quality);
    let cap = handheld_cap(&stream_id, auto, cap);
    let quality = tile_quality(&quality, cap);
    debug!(
        "[MultiNook] start_multi_nook called: id='{}', provider='{}', url='{}', quality='{}'",
        stream_id, provider, url, quality
    );

    let current_count = MultiNookServer::active_count().await;
    if current_count >= MAX_STREAMS {
        return Err(format!(
            "Maximum of {} concurrent streams reached",
            MAX_STREAMS
        ));
    }

    if provider != "twitch" {
        let proxy_url = start_provider_tile(&stream_id, &provider, &url, &quality, cap, auto).await?;
        if let Some(channel) = provider_channel_from_url(&provider, &url) {
            register_tile_watch(&state, &stream_id, &provider, &channel);
        }
        return Ok(proxy_url);
    }

    let (channel, r) = resolve_twitch_tile(&state, &stream_id, &url, &quality).await?;
    let codecs = variant_codecs(&r.master, &r.url, &r.quality);

    // The tile's session ("Auto" only), within what this machine decodes and
    // never above what the tile's size chose. A tile never moves its own rung:
    // the grid shares one link, so a tile's share of it says nothing about the
    // whole, and it starts where its pick puts it.
    crate::services::link_adapt::begin(
        &stream_id,
        &tr::playable_variants(&r.master, &channel),
        &r.url,
        auto,
        crate::services::multi_nook_server::twitch_tile_route(&stream_id),
    );

    let port = MultiNookServer::start_proxy(&stream_id, r.url.clone(), TileProfile::Twitch, None, None)
        .await
        .map_err(|e| e.to_string())?;

    // Keep what the resolve learned, so this tile can be handed to the solo
    // player later without asking usher again. Costs one clone per tile start.
    MultiNookServer::set_promotion(
        &stream_id,
        TilePromotion {
            quality: r.quality.clone(),
            available: r.available.clone(),
            status: Some(r.status.clone()),
            capped: cap,
            codecs,
        },
    )
    .await;

    // Tag the proxy URL when the tile's relay activated its LL-HLS origin (settled
    // inside start_proxy, before this point). The player must choose its hls.js mode
    // at construction, and riding the flag on the URL it already consumes keeps the
    // two atomic: a refreshed URL always carries the matching mode.
    let low_latency = MultiNookServer::is_low_latency(&stream_id).await;
    let proxy_url = format!(
        "http://localhost:{}/stream.m3u8?t={}{}",
        port,
        chrono::Utc::now().timestamp_millis(),
        if low_latency { "&ll=1" } else { "" }
    );

    debug!(
        "[MultiNook] '{}' ({}) → {} (mode={})",
        stream_id, channel, proxy_url, r.status.mode
    );

    register_tile_watch(&state, &stream_id, "twitch", &channel);
    Ok(proxy_url)
}

/// The channel a tile's watching is credited to. The saved slot carries the
/// platform id and display name; it is used only while it names the same
/// channel the tile started, so a slot saved for an earlier channel never lends
/// its identity. Without it the login stands in for the name and the id stays
/// empty until `refresh_tile_watch` finds the slot saved.
fn tile_channel(
    state: &AppState,
    slot_id: &str,
    provider: &str,
    login: &str,
) -> crate::services::watch_minutes::WatchedChannel {
    let saved = state.settings.lock().ok().and_then(|settings| {
        settings
            .multi_nook_slots
            .iter()
            .find(|s| s.id == slot_id)
            .filter(|s| {
                s.provider.as_deref().unwrap_or("twitch") == provider
                    && if provider == "twitch" {
                        s.channel_login.eq_ignore_ascii_case(login)
                    } else {
                        s.channel_login == login
                    }
            })
            .map(|s| (s.channel_id.clone(), s.channel_name.clone()))
    });
    let (channel_id, name) = saved.unwrap_or_default();
    crate::services::watch_minutes::WatchedChannel {
        platform: provider.to_string(),
        channel_id: channel_id.unwrap_or_default(),
        login: login.to_string(),
        name: name.filter(|n| !n.is_empty()).unwrap_or_else(|| login.to_string()),
    }
}

/// A tile's stream is serving: it becomes its own StreamNook watch-time source,
/// counted once its player reports playing. Tiles start only for live channels
/// (an offline channel fails to resolve and shows the offline card, and a tile
/// whose channel ends is stopped), so a registered tile is always live.
fn register_tile_watch(state: &AppState, slot_id: &str, provider: &str, login: &str) {
    crate::services::watch_minutes::set_source(
        &crate::services::watch_minutes::tile_key(slot_id),
        Some(tile_channel(state, slot_id, provider, login)),
    );
}

/// Fills in a registered tile's platform id and display name once its slot is
/// saved: a new tile can start before the grid's save lands.
pub fn refresh_tile_watch(state: &AppState, slot_id: &str) {
    let key = crate::services::watch_minutes::tile_key(slot_id);
    let Some(current) = crate::services::watch_minutes::source_channel(&key) else {
        return;
    };
    if !current.channel_id.is_empty() {
        return;
    }
    let channel = tile_channel(state, slot_id, &current.platform, &current.login);
    if !channel.channel_id.is_empty() {
        crate::services::watch_minutes::refresh_source(&key, channel);
    }
}

/// What a tile's change of size did to its stream.
#[derive(serde::Serialize, Debug, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum Retier {
    /// The relay now serves the new quality under the same local URL; the
    /// player keeps playing.
    Swapped,
    /// The tile needs a full restart (another platform, another codec family,
    /// a changed low-latency mode, or no relay to swap).
    Restart,
}

/// A tile became small or stopped being small while its small-tile cap
/// applies: serve its stream at the quality its new size wants. A Twitch tile
/// is re-resolved and swapped in place on its own relay, the path an ad pivot
/// already uses mid-playback, so the player is not rebuilt. Anything that
/// would confuse a running decoder asks for a restart instead.
#[tauri::command]
pub async fn retier_multi_nook_tile(
    stream_id: String,
    url: String,
    quality: String,
    provider: Option<String>,
    small: Option<bool>,
    state: State<'_, AppState>,
) -> Result<Retier, String> {
    if provider.as_deref().unwrap_or("twitch") != "twitch" {
        return Ok(Retier::Restart);
    }
    let Some(PromotionTarget { promotion: current, .. }) =
        MultiNookServer::promotion_target(&stream_id).await
    else {
        return Ok(Retier::Restart);
    };
    let cap = cap_for(&state, small)?;
    let auto = crate::commands::streaming::is_auto_quality(&quality);
    let cap = handheld_cap(&stream_id, auto, cap);
    let quality = tile_quality(&quality, cap);
    let was_low_latency = MultiNookServer::is_low_latency(&stream_id).await;

    let (channel, r) = resolve_twitch_tile(&state, &stream_id, &url, &quality).await?;
    let codecs = variant_codecs(&r.master, &r.url, &r.quality);
    if !same_codec_family(current.codecs.as_deref(), codecs.as_deref()) {
        debug!("[MultiNook] '{stream_id}' changes codec at its new size; restarting it");
        return Ok(Retier::Restart);
    }

    // The new rendition has its own segment URLs; drop the old projection map.
    crate::services::hls_projection::reset(&stream_id);
    // The new size has its own ceiling: the link adapts below it from here.
    crate::services::link_adapt::begin(
        &stream_id,
        &tr::playable_variants(&r.master, &channel),
        &r.url,
        auto,
        crate::services::multi_nook_server::twitch_tile_route(&stream_id),
    );
    // The tile may have closed while this resolved: it is then an error, and
    // the session begun above goes with it, never a new relay.
    if let Err(e) =
        MultiNookServer::restart_existing(&stream_id, r.url.clone(), TileProfile::Twitch, None, None).await
    {
        crate::services::link_adapt::end(&stream_id);
        return Err(e.to_string());
    }
    MultiNookServer::set_promotion(
        &stream_id,
        TilePromotion {
            quality: r.quality.clone(),
            available: r.available.clone(),
            status: Some(r.status.clone()),
            capped: cap,
            codecs,
        },
    )
    .await;
    // The player picked its hls.js mode at construction from the URL's `ll`
    // flag; a mode change needs a fresh player.
    if MultiNookServer::is_low_latency(&stream_id).await != was_low_latency {
        return Ok(Retier::Restart);
    }
    debug!("[MultiNook] '{stream_id}' now plays {} in place", r.quality);
    Ok(Retier::Swapped)
}

/// The small-tile cap from settings when the tile is small, else none.
fn cap_for(state: &State<'_, AppState>, small: Option<bool>) -> Result<Option<u32>, String> {
    if !small.unwrap_or(false) {
        return Ok(None);
    }
    Ok(state.settings.lock().map_err(|e| e.to_string())?.multi_nook_layout.caps_small_tiles())
}

/// The CODECS of the rendition a resolve picked: by its URL, else by its
/// name, else the source tier for "best".
pub(crate) fn variant_codecs(master: &str, url: &str, quality: &str) -> Option<String> {
    let variants = tr::parse_master(master);
    let by_url = variants.iter().find(|v| v.url == url);
    let by_name = || variants.iter().find(|v| v.name.eq_ignore_ascii_case(quality));
    let source = || {
        if !matches!(quality.to_ascii_lowercase().as_str(), "best" | "source") {
            return None;
        }
        variants
            .iter()
            .find(|v| v.group_id.eq_ignore_ascii_case("chunked"))
            .or_else(|| variants.iter().filter(|v| v.height.is_some()).max_by_key(|v| v.height))
    };
    by_url.or_else(by_name).or_else(source).and_then(|v| v.codecs.clone())
}

/// The video codec family of a CODECS attribute ("avc1.64002A,mp4a.40.2" is
/// "avc"). Audio entries are skipped.
fn codec_family(codecs: &str) -> Option<&'static str> {
    codecs.split(',').map(str::trim).find_map(|c| {
        let c = c.to_ascii_lowercase();
        if c.starts_with("avc1") || c.starts_with("avc3") {
            Some("avc")
        } else if c.starts_with("hvc1") || c.starts_with("hev1") {
            Some("hevc")
        } else if c.starts_with("av01") {
            Some("av1")
        } else if c.starts_with("vp09") || c.starts_with("vp9") {
            Some("vp9")
        } else {
            None
        }
    })
}

/// Whether two renditions decode alike. Unknown on either side is not safe.
pub(crate) fn same_codec_family(a: Option<&str>, b: Option<&str>) -> bool {
    match (a.and_then(codec_family), b.and_then(codec_family)) {
        (Some(x), Some(y)) => x == y,
        _ => false,
    }
}

/// True when a tile resolve error looks transient (network/5xx) rather than a
/// definitive offline/restricted answer that should fail fast without retrying.
fn is_transient_tile_error(e: &anyhow::Error) -> bool {
    let msg = format!("{e:#}").to_ascii_lowercase();
    !(msg.contains("usher returned 404")
        || msg.contains("not live")
        || msg.contains("offline")
        || msg.contains("subscriber-only")
        || msg.contains("restricted")
        || msg.contains("banned")
        || msg.contains("suspended")
        || msg.contains("does not exist"))
}

/// Resolve one Twitch tile at `quality`, through a resolution-owning plugin
/// when one takes it, exactly as the solo player resolves.
async fn resolve_twitch_tile(
    state: &State<'_, AppState>,
    stream_id: &str,
    url: &str,
    quality: &str,
) -> Result<(String, tr::ResolvedLive), String> {
    let stream_timeout = { state.settings.lock().unwrap().streamlink.stream_timeout };

    let channel =
        channel_from_url(url).ok_or_else(|| format!("Unrecognized Twitch URL: {}", url))?;
    let oauth = state.twitch_auth.get_token().await.ok();

    // MultiNook fails fast on offline channels (`usher returned 404`) so an
    // offline tile does not hammer usher/GQL for the full `stream_timeout`.
    // For a transient network or 5xx hiccup, allow one brief retry so adding a
    // live tile does not immediately land on an error card.
    let first =
        tr::resolve_live_resilient(&channel, oauth.as_deref(), quality, 0, stream_timeout).await;
    let core = match first {
        Ok(r) => Ok(r),
        Err(ref e) if is_transient_tile_error(e) => {
            log::debug!(
                "[MultiNook] {} transient resolve failure ({}); retrying once",
                channel,
                e
            );
            tokio::time::sleep(std::time::Duration::from_millis(400)).await;
            tr::resolve_live_resilient(&channel, oauth.as_deref(), quality, 0, stream_timeout).await
        }
        Err(e) => Err(e),
    };

    // Same hand-off as the solo player: a resolution-owning plugin takes the
    // non-entitled tile when installed, addressed by this tile's stream id.
    let r = match crate::commands::streaming::resolve_via_plugin(
        state, stream_id, &channel, quality, &core,
    )
    .await
    {
        Some(plugin_resolved) => plugin_resolved,
        None => core.map_err(|e| e.to_string())?,
    };
    Ok((channel, r))
}

/// Resolve and serve one non-Twitch tile.
///
/// The platform adapter hands back a media-playlist URL and the per-tile relay
/// serves it in its generic profile, exactly as `start_provider_stream` does for
/// the solo player: no SSAI ad detection, no segment projection, no LL-HLS
/// origin, while the platform-agnostic TARGETDURATION retarget stays on.
async fn start_provider_tile(
    stream_id: &str,
    provider: &str,
    url: &str,
    quality: &str,
    cap: Option<u32>,
    auto: bool,
) -> Result<String, String> {
    // A tile that starts again begins clean: its previous run's end report and
    // any playlist request a late player of that run noted no longer count.
    crate::services::multi_nook_server::forget_tile_ended(stream_id);
    MultiNookServer::forget_tile_requests(stream_id);

    // The frontend addresses tiles by URL, so recover the channel from it rather
    // than inventing a second addressing scheme. Note NO lowercasing here: the
    // Twitch helper above folds case because Twitch logins are case-insensitive,
    // and doing that for every platform would destroy case-sensitive ids.
    let channel = provider_channel_from_url(provider, url)
        .ok_or_else(|| format!("Unrecognized {} URL: {}", provider, url))?;

    let source = crate::services::providers::registry()
        .await
        .get_source(provider)
        .ok_or_else(|| format!("{} streams aren't supported in this build yet", provider))?;

    let resolved = source
        .resolve_playback(&stream_id, &channel, quality)
        .await
        .map_err(|e| e.to_string())?;

    // TikTok's tiers carry no reliable bitrate and its relay pulls one live
    // feed, so there is nothing to measure a ladder by; it keeps its pick.
    if provider != "tiktok" {
        let route = std::sync::Arc::new(ProviderTileRoute {
            stream_id: stream_id.to_string(),
            provider: provider.to_string(),
            channel: channel.clone(),
            cap,
            direct: std::sync::Arc::new(std::sync::atomic::AtomicBool::new(resolved.kind == PlaybackKind::Hls)),
            session: std::sync::atomic::AtomicU64::new(0),
        });
        crate::services::link_adapt::begin_named(
            stream_id,
            &resolved.qualities,
            &resolved.quality,
            auto,
            route.clone(),
        );
        // Read with no await since `begin_named`: the session this start owns,
        // which a later switch of this route must still find current.
        route.session.store(
            crate::services::link_adapt::generation(stream_id).unwrap_or(0),
            std::sync::atomic::Ordering::SeqCst,
        );
    }
    serve_provider_tile(stream_id, provider, &channel, quality, cap, resolved, false, None).await
}

/// A Kick or YouTube tile as `link_adapt` moves it: the adapter resolves the
/// rung by name and the tile is served again, so its player reloads. A tile on
/// the tile relay fetches its segments straight from the CDN, which measures
/// the link; YouTube's 1440p and up come from the adapter's own relay, which
/// reports its fetches instead.
struct ProviderTileRoute {
    stream_id: String,
    provider: String,
    channel: String,
    cap: Option<u32>,
    /// Served through the tile relay (segments straight from the CDN) rather
    /// than by the adapter's own relay. Follows each switch.
    direct: std::sync::Arc<std::sync::atomic::AtomicBool>,
    /// The `link_adapt` generation of the tile session this route belongs to
    /// (0 until the start that made the route has read it).
    session: std::sync::atomic::AtomicU64,
}

impl crate::services::link_adapt::Route for ProviderTileRoute {
    fn switch(&self, to: crate::services::link_adapt::Rung, _same_decoder: bool) -> crate::services::link_adapt::SwitchFuture {
        let (id, provider, channel, cap) =
            (self.stream_id.clone(), self.provider.clone(), self.channel.clone(), self.cap);
        let direct = self.direct.clone();
        let session = self.session.load(std::sync::atomic::Ordering::SeqCst);
        Box::pin(async move {
            let source = crate::services::providers::registry()
                .await
                .get_source(&provider)
                .ok_or_else(|| anyhow::anyhow!("no {provider} source"))?;
            let was_on_relay = direct.load(std::sync::atomic::Ordering::Relaxed);
            let resolved = source.resolve_playback(&id, &channel, &to.name).await?;
            let on_relay = resolved.kind == PlaybackKind::Hls;
            // Asked again under the tile registry's lock: a tile closed or
            // started again while this resolved has no session, or another one,
            // and then nothing of this switch may be installed. One that moves
            // onto the tile relay from the adapter's own is not registered
            // there yet, so the session is what tells it from a closed one.
            let current = tile_session_check(&id, session);
            if !current() {
                return Err(anyhow::anyhow!("tile '{id}' closed or started again during its switch"));
            }
            let url = serve_provider_tile(&id, &provider, &channel, &to.name, cap, resolved, was_on_relay, Some(current))
                .await
                .map_err(|e| anyhow::anyhow!(e))?;
            direct.store(on_relay, std::sync::atomic::Ordering::Relaxed);
            Ok(Some(url))
        })
    }

    fn player_measures_link(&self) -> bool {
        self.direct.load(std::sync::atomic::Ordering::Relaxed)
    }

    fn parked(&self) -> bool {
        crate::services::multi_nook_server::tile_parked(&self.stream_id)
    }
}

/// Whether the tile session with `link_adapt` generation `session` (0 = none)
/// is still the one the tile has: false once the tile closed or started again.
fn tile_session_check(stream_id: &str, session: u64) -> SessionCheck {
    let id = stream_id.to_string();
    std::sync::Arc::new(move || {
        session != 0 && crate::services::link_adapt::generation(&id) == Some(session)
    })
}

/// Serve a provider tile's resolved stream: on the tile relay, or as is when
/// the adapter already serves it from localhost. `switch` is a tile that is
/// already running on the tile relay moving to another rendition: it must still
/// be registered, and a tile closed meanwhile is an error rather than a new
/// relay. `session` is a rendition switch's own session, which must still hold
/// when the tile is updated: a tile closed or started again meanwhile is never
/// updated or created by it. A switch that moves the tile from the tile relay to
/// the adapter's own drops the relay's instance and keeps the session.
async fn serve_provider_tile(
    stream_id: &str,
    provider: &str,
    channel: &str,
    quality: &str,
    cap: Option<u32>,
    resolved: crate::services::providers::source::ResolvedPlayback,
    switch: bool,
    session: Option<SessionCheck>,
) -> Result<String, String> {
    match resolved.kind {
        PlaybackKind::Hls => {
            let profile = TileProfile::GenericHls;
            let refresher = kick_refresher(stream_id, provider, channel, quality);
            let started = if switch {
                MultiNookServer::restart_existing(stream_id, resolved.url, profile, refresher, session).await
            } else {
                MultiNookServer::start_proxy(stream_id, resolved.url, profile, refresher, session).await
            };
            let port = started.map_err(|e| e.to_string())?;
            MultiNookServer::set_promotion(
                stream_id,
                TilePromotion {
                    quality: resolved.quality.clone(),
                    available: crate::services::providers::hls_master::quality_names(
                        &resolved.qualities,
                    ),
                    // No ad-source badge on a provider stream, so nothing to carry.
                    status: None,
                    capped: cap,
                    codecs: None,
                },
            )
            .await;
            // No `&ll=1`: the LL origin is Twitch-only and is not probed for this
            // profile, so the player must not select its low-latency mode.
            let proxy_url = format!(
                "http://localhost:{}/stream.m3u8?t={}",
                port,
                chrono::Utc::now().timestamp_millis()
            );
            debug!(
                "[MultiNook] '{}' ({}:{}) -> {}",
                stream_id, provider, channel, proxy_url
            );
            Ok(proxy_url)
        }
        // Already localhost HLS produced by the adapter itself, so it is handed
        // to the player untouched: proxying would put one local server in front
        // of another.
        //
        // This is the LIVE path for a YouTube tile, not a defensive branch. It
        // became reachable when youtube_dash was keyed by stream id and the
        // grid's YouTube refusal was lifted; the url already carries this tile's
        // own /s/{stream_id}/ prefix, which is what keeps two YouTube tiles from
        // serving each other's fragments.
        PlaybackKind::LocalHls => {
            if let Some(current) = &session {
                if !current() {
                    return Err(format!("tile '{stream_id}' closed or started again during its switch"));
                }
            }
            // A tile that moved here from the tile relay has no use for its
            // relay instance, and an origin left behind would read as parked
            // while the adapter's relay plays. The session goes on.
            if switch {
                MultiNookServer::drop_relay(stream_id).await;
            }
            Ok(resolved.url)
        }
        other => Err(format!(
            "{} playback kind {:?} is not supported in the grid yet",
            provider, other
        )),
    }
}

/// Kick's master url carries a JWT that expires mid-session, so a tile needs to
/// be able to re-sign it. Same logic as the solo relay's refresher, including
/// the second opinion on "not live": `resign` forces a fresh resolve, which is
/// the request most likely to be refused by Kick's bot defense, and a refused
/// payload has no `stream` object, so it parses identically to a broadcast that
/// genuinely ended. Other providers get None (nothing to re-sign).
fn kick_refresher(stream_id: &str, provider: &str, channel: &str, quality: &str) -> Option<TileRefresher> {
    if provider != "kick" {
        return None;
    }
    let id = stream_id.to_string();
    let ch = channel.to_string();
    let q = quality.to_string();
    Some(std::sync::Arc::new(move || {
        let ch = ch.clone();
        // The rung playing now, so a re-sign never undoes a step "Auto" took.
        let q = crate::services::link_adapt::current_quality(&id).unwrap_or_else(|| q.clone());
        Box::pin(async move {
            match crate::services::providers::kick_media::KickSource::new()
                .resign(&ch, &q)
                .await
            {
                Ok(url) => Some(url),
                Err(e) => {
                    let msg = e.to_string();
                    if crate::services::providers::kick_media::is_not_live_err(&e)
                        || msg.contains("not live")
                    {
                        match crate::commands::streaming::confirm_kick_liveness(&ch).await {
                            crate::commands::streaming::Liveness::Offline => {
                                log::info!("[MultiNook] Kick '{}' has ended (verified)", ch);
                            }
                            _ => {
                                log::warn!(
                                    "[MultiNook] Kick '{}' re-sign was refused but the channel looks live; will retry on the next refused request",
                                    ch
                                );
                            }
                        }
                    } else {
                        log::warn!("[MultiNook] Kick '{}' re-sign failed: {}", ch, msg);
                    }
                    None
                }
            }
        })
    }))
}

/// Extract a channel from a provider watch URL, preserving case.
/// The channel a provider tile should resolve, recovered from its watch URL.
///
/// Delegates to `watch_urls::classify`, which is the ONE place that knows each
/// platform's URL shapes and is unit-tested against them. This used to be a
/// bespoke "take the first path segment" reader, which is right for Kick
/// (`kick.com/<slug>`) and for a YouTube `@handle`, and silently wrong for every
/// other YouTube shape the app actually produces:
///
///   youtube.com/watch?v=<id>        -> "watch"
///   youtube.com/live/<id>           -> "live"
///   youtube.com/channel/UC.../live  -> "channel"
///
/// The failure was invisible at the call site and surfaced as the RESOLVER
/// complaining that a channel named "watch" isn't live, so a YouTube tile added
/// from Discover showed "Offline or unreachable" while the same stream played
/// fine in the solo player and its chat connected normally.
///
/// Falls back to the first path segment only for a provider `classify` does not
/// know, so adding a platform cannot be broken by this delegation.
fn provider_channel_from_url(provider: &str, url: &str) -> Option<String> {
    if let WatchTarget::Provider { provider: p, channel } =
        crate::services::providers::watch_urls::classify(url)
    {
        if p == provider && !channel.is_empty() {
            return Some(channel);
        }
    }
    let after = url.split("://").nth(1)?;
    let path = after.split_once('/').map(|(_, p)| p)?;
    let seg = path.split(['/', '?', '#']).next()?.trim();
    if seg.is_empty() {
        return None;
    }
    Some(seg.to_string())
}

#[cfg(test)]
mod tile_quality_tests {
    use super::{codec_family, same_codec_family, tile_quality, variant_codecs};

    const MASTER: &str = "#EXTM3U\n\
#EXT-X-MEDIA:TYPE=VIDEO,GROUP-ID=\"chunked\",NAME=\"1080p60 (source)\",AUTOSELECT=YES,DEFAULT=YES\n\
#EXT-X-STREAM-INF:BANDWIDTH=8000000,RESOLUTION=1920x1080,CODECS=\"hvc1.1.2.L123.90,mp4a.40.2\",VIDEO=\"chunked\",FRAME-RATE=60.000\n\
https://cdn.example/source.m3u8\n\
#EXT-X-MEDIA:TYPE=VIDEO,GROUP-ID=\"480p30\",NAME=\"480p\",AUTOSELECT=YES,DEFAULT=YES\n\
#EXT-X-STREAM-INF:BANDWIDTH=1400000,RESOLUTION=852x480,CODECS=\"avc1.4D401F,mp4a.40.2\",VIDEO=\"480p30\",FRAME-RATE=30.000\n\
https://cdn.example/480.m3u8\n";

    #[test]
    fn the_codec_family_ignores_audio_and_profiles() {
        assert_eq!(codec_family("avc1.4D401F,mp4a.40.2"), Some("avc"));
        assert_eq!(codec_family("mp4a.40.2, hev1.1.6.L93.B0"), Some("hevc"));
        assert_eq!(codec_family("av01.0.08M.08"), Some("av1"));
        assert_eq!(codec_family("mp4a.40.2"), None);
    }

    #[test]
    fn a_swap_in_place_needs_one_known_codec_family() {
        assert!(same_codec_family(Some("avc1.64002A"), Some("avc1.4D401F,mp4a.40.2")));
        assert!(!same_codec_family(Some("hvc1.1.2.L123.90"), Some("avc1.4D401F")), "HEVC source to an H.264 transcode restarts");
        assert!(!same_codec_family(None, Some("avc1.4D401F")), "unknown is never safe");
    }

    #[test]
    fn the_served_rendition_is_found_by_url_name_or_source() {
        assert_eq!(variant_codecs(MASTER, "https://cdn.example/480.m3u8", "x").as_deref(), Some("avc1.4D401F,mp4a.40.2"));
        assert_eq!(variant_codecs(MASTER, "https://proxy/elsewhere", "480p").as_deref(), Some("avc1.4D401F,mp4a.40.2"));
        assert_eq!(variant_codecs(MASTER, "https://proxy/elsewhere", "best").as_deref(), Some("hvc1.1.2.L123.90,mp4a.40.2"));
        assert_eq!(variant_codecs(MASTER, "https://proxy/elsewhere", "720p60"), None);
    }

    #[test]
    fn a_full_size_tile_keeps_its_own_quality() {
        assert_eq!(tile_quality("best", None), "best");
        assert_eq!(tile_quality("720p60", None), "720p60");
    }

    #[test]
    fn a_small_tile_is_held_to_the_cap() {
        assert_eq!(tile_quality("best", Some(480)), "480p");
        assert_eq!(tile_quality("source", Some(480)), "480p");
        assert_eq!(tile_quality("1080p60", Some(720)), "720p");
        assert_eq!(tile_quality("", Some(360)), "360p");
    }

    #[test]
    fn a_pick_already_under_the_cap_stays() {
        assert_eq!(tile_quality("360p30", Some(480)), "360p30");
        assert_eq!(tile_quality("480p", Some(480)), "480p");
        assert_eq!(tile_quality("worst", Some(480)), "worst");
        assert_eq!(tile_quality("audio_only", Some(480)), "audio_only");
    }
}

#[cfg(test)]
mod provider_switch_tests {
    use super::*;
    use crate::services::link_adapt::Route;
    use crate::services::stream_server::upstream_profile;

    #[test]
    fn a_switch_of_a_closed_provider_tile_never_recreates_it() {
        let rt = tokio::runtime::Builder::new_current_thread().enable_all().build().unwrap();
        rt.block_on(async {
            let id = "test-closed-provider-switch";
            let resolved = crate::services::providers::source::ResolvedPlayback {
                kind: PlaybackKind::Hls,
                url: "https://example.test/live.m3u8".to_string(),
                quality: "480p".to_string(),
                qualities: Vec::new(),
            };
            let served = serve_provider_tile(id, "kick", "someone", "480p", None, resolved, true, None).await;
            assert!(served.is_err(), "a switch of a tile that is gone must fail");
            assert!(MultiNookServer::get_port(id).await.is_none(), "the switch recreated the tile");
            assert!(!MultiNookServer::get_active_streams().await.iter().any(|s| s == id));
        });
    }

    #[test]
    fn a_switch_of_a_replaced_or_closed_session_creates_nothing() {
        let rt = tokio::runtime::Builder::new_current_thread().enable_all().build().unwrap();
        rt.block_on(async {
            let id = "test-replaced-provider-switch";
            let resolved = || crate::services::providers::source::ResolvedPlayback {
                kind: PlaybackKind::Hls,
                url: "https://example.test/live.m3u8".to_string(),
                quality: "480p".to_string(),
                qualities: Vec::new(),
            };
            // No tile session at all (the tile closed) and a session that no
            // adapter session matches: neither check holds.
            for session in [0u64, 7] {
                let check = tile_session_check(id, session);
                assert!(!check(), "session {session} of a tile with no adapter session is not current");
                let served = serve_provider_tile(
                    id, "kick", "someone", "480p", None, resolved(), false, Some(check),
                )
                .await;
                assert!(served.is_err());
                assert!(MultiNookServer::get_port(id).await.is_none(), "the switch created the tile");
            }

            // A switch onto the adapter's own relay from a closed tile hands out
            // no URL either.
            let local = crate::services::providers::source::ResolvedPlayback {
                kind: PlaybackKind::LocalHls,
                url: "http://localhost:1/s/x/stream.m3u8".to_string(),
                quality: "1440p".to_string(),
                qualities: Vec::new(),
            };
            let served = serve_provider_tile(
                id, "youtube", "someone", "1440p", None, local, true, Some(tile_session_check(id, 7)),
            )
            .await;
            assert!(served.is_err());
        });
    }

    #[test]
    fn a_promoted_tile_brings_its_own_profile_and_re_signer() {
        let own: TileRefresher = std::sync::Arc::new(|| {
            Box::pin(async { Some("https://example.test/own.m3u8".to_string()) })
                as futures::future::BoxFuture<'static, Option<String>>
        });
        let kick = promotion_upstream(TileProfile::GenericHls, Some(own));
        assert_eq!(kick.profile, UpstreamProfile::GenericHls);
        assert!(kick.refresher.is_some());
        assert!(kick.session.is_none());

        let twitch = promotion_upstream(TileProfile::Twitch, None);
        assert_eq!(twitch.profile, UpstreamProfile::Twitch);
        assert!(twitch.refresher.is_none());
    }

    #[test]
    fn a_promoted_tile_installs_its_own_profile_and_re_signer_on_the_solo_relay() {
        let _solo = crate::services::stream_server::SOLO_GLOBALS_TEST_LOCK
            .lock()
            .unwrap_or_else(|e| e.into_inner());
        let rt = tokio::runtime::Builder::new_current_thread().enable_all().build().unwrap();
        rt.block_on(async {
            let tile = |profile: TileProfile, refresher: Option<TileRefresher>| PromotionTarget {
                upstream: "https://example.test/tile.m3u8".to_string(),
                promotion: TilePromotion {
                    quality: "480p".to_string(),
                    available: Vec::new(),
                    status: None,
                    capped: None,
                    codecs: None,
                },
                profile,
                refresher,
            };
            let own: TileRefresher = std::sync::Arc::new(|| {
                Box::pin(async { Some("https://example.test/own.m3u8".to_string()) })
                    as futures::future::BoxFuture<'static, Option<String>>
            });

            // The relay holds a re-signer only through the clone it was handed,
            // so the strong count tells whether the tile's own is installed.
            start_promoted_relay(&tile(TileProfile::Twitch, None), false).await.unwrap();
            assert_eq!(upstream_profile(), UpstreamProfile::Twitch);
            assert_eq!(std::sync::Arc::strong_count(&own), 1);

            // A Kick tile after a Twitch solo brings the generic profile and its re-signer.
            start_promoted_relay(&tile(TileProfile::GenericHls, Some(own.clone())), false)
                .await
                .unwrap();
            assert_eq!(upstream_profile(), UpstreamProfile::GenericHls);
            assert_eq!(
                std::sync::Arc::strong_count(&own),
                2,
                "the relay holds the Kick tile's re-signer"
            );

            // The reverse puts Twitch back and drops the Kick tile's re-signer.
            start_promoted_relay(&tile(TileProfile::Twitch, None), false).await.unwrap();
            assert_eq!(upstream_profile(), UpstreamProfile::Twitch);
            assert_eq!(
                std::sync::Arc::strong_count(&own),
                1,
                "a Twitch tile leaves no re-signer behind"
            );

            StreamServer::stop().await.unwrap();
        });
    }

    #[test]
    fn a_provider_tile_route_without_a_registered_tile_is_not_parked() {
        let route = ProviderTileRoute {
            stream_id: "test-unregistered-provider-route".to_string(),
            provider: "kick".to_string(),
            channel: "someone".to_string(),
            cap: None,
            direct: std::sync::Arc::new(std::sync::atomic::AtomicBool::new(true)),
            session: std::sync::atomic::AtomicU64::new(0),
        };
        assert!(!route.parked());
    }
}

#[cfg(test)]
mod provider_url_tests {
    use super::provider_channel_from_url;

    #[test]
    fn youtube_tiles_resolve_the_video_not_the_url_keyword() {
        // The regression: a Discover row's watch URL used to yield "watch".
        assert_eq!(
            provider_channel_from_url("youtube", "https://www.youtube.com/watch?v=3C1mkvtGiJw"),
            Some("3C1mkvtGiJw".to_string())
        );
        assert_eq!(
            provider_channel_from_url("youtube", "https://www.youtube.com/live/jfKfPfyJRdk"),
            Some("jfKfPfyJRdk".to_string())
        );
        // A favourite is keyed by UC id, so this shape is on the tile path too.
        assert_eq!(
            provider_channel_from_url(
                "youtube",
                "https://www.youtube.com/channel/UCXuqSBlHAE6Xw-yeJA0Tunw/live"
            ),
            Some("UCXuqSBlHAE6Xw-yeJA0Tunw".to_string())
        );
        assert_eq!(
            provider_channel_from_url("youtube", "https://www.youtube.com/@somechannel/live"),
            Some("@somechannel".to_string())
        );
    }

    #[test]
    fn other_platforms_keep_their_existing_readings() {
        assert_eq!(
            provider_channel_from_url("kick", "https://kick.com/xqc"),
            Some("xqc".to_string())
        );
        assert_eq!(
            provider_channel_from_url("tiktok", "https://www.tiktok.com/@someone/live"),
            Some("someone".to_string())
        );
        // A provider `classify` does not know still falls back rather than failing.
        assert_eq!(
            provider_channel_from_url("rumble", "https://rumble.com/c/somechannel"),
            Some("c".to_string())
        );
    }
}

/// Stop a specific stream in multi-stream mode
#[tauri::command]
pub async fn stop_multi_nook(app: AppHandle, stream_id: String) -> Result<(), String> {
    debug!("[MultiNook] Stopping stream: {}", stream_id);
    // No-op unless this tile was a YouTube one holding a DASH relay.
    crate::services::youtube_dash::stop(&stream_id).await;
    // Likewise for a TikTok tile's relay session.
    crate::services::tiktok_relay::stop(&stream_id);
    crate::services::watch_minutes::remove_source(&crate::services::watch_minutes::tile_key(&stream_id));
    // The watch session's tile list is MultiNook's, which only the desktop has.
    #[cfg(desktop)]
    crate::services::watch_session::remove_playing_tile(&app, &stream_id);
    crate::commands::streaming::tell_playback_ended_from_app(&app, &stream_id);
    MultiNookServer::stop_instance(&stream_id)
        .await
        .map_err(|e| e.to_string())
}

/// Stop all streams in multi-stream mode (cleanup)
#[tauri::command]
pub async fn stop_all_multi_nooks() -> Result<(), String> {
    debug!("[MultiNook] Stopping all multi-stream instances");
    // Everything EXCEPT the solo player's. Leaving the grid must not kill a
    // stream playing behind it: the store keeps streamUrl across the toggle and
    // the solo player remounts on it.
    crate::services::youtube_dash::stop_all_except(crate::services::stream_server::SOLO_STREAM_ID)
        .await;
    crate::services::tiktok_relay::stop_all_except(
        crate::services::stream_server::SOLO_STREAM_ID,
    );
    crate::services::watch_minutes::clear_tiles();
    #[cfg(desktop)]
    crate::services::watch_session::clear_playing_tiles();
    tell_tiles_ended_except(None).await;
    MultiNookServer::stop_all().await.map_err(|e| e.to_string())
}

/// Each tile still running, but for `kept` (one the main player takes over),
/// is told to the playback plugin as ended, before the relays go down.
/// `stop_all_for_closed_main` reaches this through `stop_all_multi_nooks`.
async fn tell_tiles_ended_except(kept: Option<&str>) {
    let Some(app) = crate::services::stream_server::app_handle() else {
        return;
    };
    for stream_id in MultiNookServer::get_active_streams().await {
        if kept != Some(stream_id.as_str()) {
            crate::commands::streaming::tell_playback_ended_from_app(&app, &stream_id);
        }
    }
}

/// The main window is gone, and its grid with it: every tile's relay stops
/// (`stop_all_multi_nooks` also clears the watch-time tiles), and the grid's
/// PubSub raid socket and live-metadata poll, which only the page declared
/// channels for, are told there are none. The tile stop is awaited, so the
/// caller's `still_current` is read again after it: a main window reopened
/// meanwhile keeps the sockets its own grid declared.
pub async fn stop_all_for_closed_main(app: &AppHandle, still_current: &(impl Fn() -> bool + Sync)) {
    if let Err(e) = stop_all_multi_nooks().await {
        log::warn!("[MultiNook] main closed: could not stop every tile: {e}");
    }
    if !still_current() {
        return;
    }
    #[cfg(desktop)]
    crate::services::multi_nook_raids::set_channels(app, vec![]);
    #[cfg(not(desktop))]
    let _ = app;
    crate::services::multi_nook_meta::set_channels(app, vec![]);
}

/// What a promoted tile puts in place on the solo relay: the profile its own
/// upstream needs (Twitch for a Twitch tile, the generic one for any other) and
/// the tile's re-signer, if it has one.
fn promotion_upstream(profile: TileProfile, refresher: Option<TileRefresher>) -> SoloUpstream {
    SoloUpstream {
        profile: match profile {
            TileProfile::Twitch => UpstreamProfile::Twitch,
            TileProfile::GenericHls => UpstreamProfile::GenericHls,
        },
        refresher,
        session: None,
    }
}

/// Point the solo relay at a promoted tile's upstream and install, under the
/// relay's start lock, the tile's own profile and re-signer with it. The relay
/// re-probes the low-latency origin against the upstream when `probe_ll` is set
/// (skipped inside the relay for a non-Twitch profile).
async fn start_promoted_relay(target: &PromotionTarget, probe_ll: bool) -> Result<u16, String> {
    StreamServer::start_proxy_server_with(
        target.upstream.clone(),
        probe_ll,
        Some(promotion_upstream(target.profile, target.refresher.clone())),
    )
    .await
    .map_err(|e| e.to_string())
}

/// Hand ONE grid tile to the solo player and tear the rest of the grid down.
///
/// The point is that nothing is resolved again. The tile's relay is already
/// serving an upstream media playlist it fetched, authorized and (for Kick)
/// signed; `promotion_target` reads that live url back out and the solo relay
/// is pointed straight at it. No usher call, no GQL, no token mint, no
/// entitlement probe: the expensive half of `start_stream` is skipped outright,
/// which is the whole difference between this and closing the grid and starting
/// the channel again.
///
/// Order is deliberate. The solo relay comes up FIRST and only then is the grid
/// stopped, so a failure anywhere in here leaves the grid exactly as it was
/// rather than half torn down with nothing playing.
///
/// Returns `None` when the tile has nothing to hand over: it never resolved, it
/// was closed while this was in flight, or it is a YouTube tile, whose adapter
/// serves its own local relay and never registers with `MultiNookServer`. The
/// caller starts that channel the ordinary way instead.
#[tauri::command]
pub async fn promote_multi_nook_tile(
    stream_id: String,
    state: State<'_, AppState>,
) -> Result<Option<StreamStartResult>, String> {
    let Some(target) = MultiNookServer::promotion_target(&stream_id).await else {
        debug!(
            "[MultiNook] '{}' has no promotion target; caller falls back to a normal start",
            stream_id
        );
        return Ok(None);
    };
    let promotion = &target.promotion;
    // A small tile's stream was resolved under the small-tile cap; the solo
    // player resolves afresh at the viewer's own quality instead.
    if promotion.capped.is_some() {
        debug!("[MultiNook] '{}' plays under the small-tile cap; promoting with a fresh resolve", stream_id);
        return Ok(None);
    }
    // A Twitch tile serving HEVC or AV1 on a channel whose codecs are held
    // (the main player kept reloading it) resolves afresh, in H.264.
    if let Some(ref s) = promotion.status {
        if tr::codec_held(&s.channel, promotion.codecs.as_deref()) {
            debug!(
                "[MultiNook] '{}' serves a codec held off {}; promoting with a fresh resolve",
                stream_id, s.channel
            );
            return Ok(None);
        }
    }

    // The badge reads from here, exactly as the solo path sets it. A provider
    // tile carries no status and leaves whatever the last Twitch stream wrote,
    // which is the same thing `start_provider_stream` does.
    let status = promotion.status.clone();
    if let Some(ref s) = status {
        crate::services::auth_proxy::set_status(s.clone());
    }

    // The relay re-probes the low-latency origin against this upstream, so the
    // solo player picks its hls.js mode from a settled answer just as it does on
    // a cold start. Probing is skipped for a non-Twitch upstream inside the
    // relay itself (the origin only speaks Twitch's playlist shape). The tile's
    // own profile and re-signer are installed with it, under the relay's start
    // lock, so the promoted stream never plays under the previous solo stream's.
    let port = start_promoted_relay(&target, true).await?;

    // The tile's rung and what it learned about the link carry over, so "Auto"
    // keeps adapting (and can climb back) on the solo player. A provider
    // tile's adapter needs its channel to switch, which the promotion does not
    // carry: it stays on what it plays until the next start.
    if status.is_some() {
        crate::services::link_adapt::handover(
            &stream_id,
            crate::services::link_adapt::SOLO,
            crate::services::stream_server::solo_twitch_route(),
        );
    } else {
        crate::services::link_adapt::end(&stream_id);
    }

    // Serving now, so the grid can go. Everything EXCEPT the tile we just
    // promoted still has a relay to stop.
    crate::services::youtube_dash::stop_all_except(crate::services::stream_server::SOLO_STREAM_ID)
        .await;
    crate::services::tiktok_relay::stop_all_except(
        crate::services::stream_server::SOLO_STREAM_ID,
    );
    // The promoted channel's watching continues as the main player's session.
    crate::services::watch_minutes::clear_tiles();
    #[cfg(desktop)]
    crate::services::watch_session::clear_playing_tiles();

    // Register the solo session only once the relay is serving, matching
    // `start_live`: the plugin protocol's "solo" stream id must always address a
    // live relay.
    crate::commands::streaming::tell_playback_ended(
        state.plugin_host.clone(),
        crate::services::stream_server::SOLO_STREAM_ID,
    );
    if let Some(ref s) = status {
        crate::services::stream_server::set_solo_session(Some(s.channel.clone()));
        if s.mode == "plugin" {
            state.plugin_host.move_to_solo(&stream_id, &s.channel);
        }
    }
    tell_tiles_ended_except(Some(&stream_id)).await;
    MultiNookServer::stop_all().await.map_err(|e| e.to_string())?;

    debug!(
        "[MultiNook] '{}' promoted to the solo player on port {} without resolving again",
        stream_id, port
    );

    Ok(Some(StreamStartResult {
        url: crate::commands::streaming::local_player_url(port),
        quality: promotion.quality.clone(),
        mode: status.as_ref().map(|s| s.mode.clone()),
        entitled: status.as_ref().map(|s| s.entitled).unwrap_or(false),
        // A tile is a landscape cell (v1, never v2), so a promoted Twitch
        // tile serves landscape and knows nothing of a portrait picture.
        view: status.as_ref().map(|_| "landscape".to_string()),
        proxy_region: status.and_then(|s| s.proxy_region),
        available: promotion.available.clone(),
        clip_source: None,
        category: None,
        vod: None,
        kind: None,
        // The promoted tile is the solo player's start now (SN-40).
        ticket: Some(crate::services::twitch_view::mint_start_ticket()),
        ..Default::default()
    }))
}

/// Get a list of active multi-stream IDs
#[tauri::command]
pub async fn get_active_multi_nooks() -> Result<Vec<String>, String> {
    Ok(MultiNookServer::get_active_streams().await)
}

/// Declare the grid's Twitch channels, by user id, so a raid out of any of them
/// reaches its tile as `multi-nook://raid`. An empty list closes the socket.
#[tauri::command]
pub fn set_multi_nook_raid_channels(app: AppHandle, channel_ids: Vec<String>) {
    #[cfg(desktop)]
    crate::services::multi_nook_raids::set_channels(&app, channel_ids);
    #[cfg(not(desktop))]
    let _ = (&app, channel_ids);
}

/// The grid's Twitch channels, for the live title and category Rust polls
/// for them (services::multi_nook_meta). An empty list ends the poll.
#[tauri::command]
pub fn set_multi_nook_meta_channels(app: AppHandle, logins: Vec<String>) {
    crate::services::multi_nook_meta::set_channels(&app, logins);
}

/// The tile whose chat the grid shows (plus the ordered list of Twitch tiles
/// for MultiNook's second channel-points presence slot), or None when the grid
/// closes or empties. The watch EventSub socket, drops monitoring and the
/// predictions set follow it (services::watch_session::set_grid_focus).
#[tauri::command]
pub fn set_multi_nook_focus(
    app: AppHandle,
    focus: Option<crate::services::watch_session::GridFocus>,
    tiles: Option<Vec<crate::services::watch_session::GridTile>>,
) {
    crate::services::watch_session::set_grid_focus(app, focus, tiles);
}

/// The delay a Resync lines MultiNook tiles up at (seconds behind live), or
/// None when no sync is held. Tile playlists then reach back that far, so
/// hls.js never snaps a held tile forward to live.
#[tauri::command]
pub async fn set_multi_nook_sync_delay(seconds: Option<f64>) -> Result<(), String> {
    let delay = seconds.filter(|s| s.is_finite() && *s > 0.0 && *s <= 60.0);
    MultiNookServer::set_sync_delay(delay).await;
    Ok(())
}

/// One tile's volume and mute as the viewer changes them, written into the
/// saved grid in place. The debounced settings writer persists it; no other
/// window shows tile volume, so nothing is broadcast. Saving the whole grid
/// through `patch_settings` instead ran a full settings round trip and made
/// every open window re-read its settings, once per scroll notch.
#[tauri::command]
pub fn set_multi_nook_slot_audio(
    app: AppHandle,
    window: Window,
    slot_id: String,
    volume: f32,
    muted: bool,
    state: State<'_, AppState>,
) -> Result<(), String> {
    let mut clamped_volume = if volume.is_finite() { volume.clamp(0.0, 1.0) } else { 1.0 };
    {
        let mut settings = state.settings.lock().map_err(|e| e.to_string())?;
        if let Some(slot) = settings.multi_nook_slots.iter_mut().find(|s| s.id == slot_id) {
            clamped_volume = if volume.is_finite() { volume.clamp(0.0, 1.0) } else { slot.volume };
            if slot.volume != clamped_volume || slot.muted != muted {
                slot.volume = clamped_volume;
                slot.muted = muted;
                crate::commands::settings::write_settings_to_disk(&settings)?;
            }
        }
    }
    if window.label().starts_with("nook-popout-") {
        // Pop-out windows are a desktop thing, and so is their module.
        #[cfg(desktop)]
        crate::commands::popout_window::note_nook_popout_audio(&slot_id, clamped_volume, muted);
        let _ = app.emit_to(
            "main",
            "nook-popout-audio",
            serde_json::json!({
                "slotId": slot_id,
                "volume": clamped_volume,
                "muted": muted,
            }),
        );
    }
    Ok(())
}

/// One tile's own Audio Boost, written into the saved grid in place the same
/// way as its volume (a fader drag writes once per step). `None` hands the
/// tile back to the player's Audio Boost.
#[tauri::command]
pub fn set_multi_nook_slot_audio_boost(
    slot_id: String,
    boost: Option<AudioBoostSettings>,
    state: State<'_, AppState>,
) -> Result<(), String> {
    let mut settings = state.settings.lock().map_err(|e| e.to_string())?;
    let Some(slot) = settings.multi_nook_slots.iter_mut().find(|s| s.id == slot_id) else {
        return Ok(());
    };
    slot.audio_boost = boost.map(AudioBoostSettings::clamped);
    crate::commands::settings::write_settings_to_disk(&settings)
}

/// A tile's player could not decode its stream, though the probe said this
/// machine plays that codec. The codec leaves selection for the session (every
/// tile and the solo player resolve without it), and the answer says whether
/// restarting this tile now gets away from it. `mime_type` is the SourceBuffer
/// type the player failed to create, when it got that far; without it the
/// tile's own served codec counts. H.264, or a tile that already restarted for
/// this codec, answers false: there is nothing better to play.
#[tauri::command]
pub async fn report_multi_nook_tile_codec_failure(stream_id: String, mime_type: Option<String>) -> bool {
    // The rung Auto has the tile on now, else the one its resolve picked.
    let serving = match crate::services::link_adapt::playing_family(&stream_id) {
        Some(family) => Some(family),
        None => MultiNookServer::tile_codecs(&stream_id).await,
    };
    // The ban is scoped to the tile's channel, never the whole app.
    let channel = MultiNookServer::promotion_target(&stream_id)
        .await
        .and_then(|target| target.promotion.status.map(|s| s.channel))
        .unwrap_or_else(|| stream_id.clone());
    let Some(family) = tr::fail_codec(&channel, mime_type.as_deref(), serving.as_deref()) else {
        return false;
    };
    let restart = MultiNookServer::take_codec_step(&stream_id, family).await;
    debug!("[MultiNook] '{stream_id}' could not decode {family}; restart={restart}");
    restart
}

/// The quality menu for one tile, so every tile in the grid can offer its own
/// selector without resolving the channel again.
///
/// A tile's relay keeps the menu its resolve discovered, which answers every
/// Twitch and Kick tile for free. A YouTube tile serves its own relay and never
/// registers, so it asks its platform adapter instead, whose parsed master is
/// already cached from starting the tile. A Twitch tile still resolving answers
/// empty rather than paying for a second resolve.
#[tauri::command]
pub async fn get_multi_nook_tile_qualities(
    stream_id: String,
    url: String,
    provider: Option<String>,
) -> Result<Vec<String>, String> {
    if let Some(qualities) = MultiNookServer::tile_qualities(&stream_id).await {
        return Ok(qualities);
    }
    let provider = provider.unwrap_or_else(|| "twitch".to_string());
    if provider == "twitch" {
        return Ok(Vec::new());
    }
    let Some(channel) = provider_channel_from_url(&provider, &url) else {
        return Ok(Vec::new());
    };
    let Some(source) = crate::services::providers::registry()
        .await
        .get_source(&provider)
    else {
        return Ok(Vec::new());
    };
    source
        .qualities(&channel)
        .await
        .map(|q| crate::services::providers::hls_master::quality_names(&q))
        .map_err(|e| e.to_string())
}
