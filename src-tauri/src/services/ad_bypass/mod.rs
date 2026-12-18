//! Ad-free live playback for Android.
//!
//! # Why this exists
//!
//! Ad handling shipped inside the core relay through v7.8.6. `99bd2e1` took it
//! out: the core became ad-neutral and resolution became a plugin hook
//! (`playback.resolve`). On desktop that works. On Android it can't: a plugin
//! is a spawned native child process talking stdio JSON-RPC, and the platform's
//! W^X sandbox forbids executing an installed binary, so the hook can never be
//! filled and the phone has had no ad path at all.
//!
//! This module brings 7.8.6's proven behavior forward for Android only. Desktop
//! keeps its ad-neutral core and its plugin model, unchanged: the whole module
//! is compiled for Android only, and the relay reaches it through gated lines
//! that do not exist in a desktop build.
//!
//! # Shape
//!
//! - `proxies`: the bundled relay pool and the user's override.
//! - `master`: race the pool, validate the answer, splice the above-1080p
//!   tiers back in from the viewer's own authenticated master.
//! - `filter`: strip ad segments out of every served media playlist.
//! - `pivot`: when a whole window is ads, re-resolve through another region.
//!
//! # The two seams it occupies
//!
//! Resolve happens once per stream, in `commands::streaming`, in the same place
//! a resolution-owning plugin would be asked. Serving happens on every playlist
//! poll, in `stream_server`, strictly before `hls_projection::stabilize` (which
//! records segment URLs, so feeding it ad segments would poison it).
//!
//! # Low latency
//!
//! The LL-HLS origin synthesizes its own playlist and serves it before the
//! relay's filter seam is ever reached, and it activates on CMAF (HEVC/AV1)
//! regardless of the experimental setting. The two cannot both own the
//! playlist, so `LlOrigin::start` returns inactive while `active()` is true.

// Phone builds only (Android and iPhone), plus the desktop's test build: the
// relay's rules (the splice, the filter, the vertical view's stand-down) are
// tested in the shared desktop `cargo test` like `push_alerts` and
// `live_poll`. Nothing in a desktop app build reaches it; every call site is
// `#[cfg(mobile)]`.
#![cfg(any(mobile, test))]

pub mod filter;
pub mod master;
pub mod pivot;
pub mod proxies;

use log::{debug, info};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Mutex, MutexGuard};
use std::time::{Duration, Instant};

use crate::models::settings::VideoPlayerSettings;
use crate::services::twitch_auth_service::TwitchAuthService;
use crate::services::twitch_resolver::{self as tr, ResolvedLive};
use master::sorted_heights;

/// The user's setting, mirrored where the relay can read it. The relay's
/// playlist handler runs far from any Tauri `State`, so the authoritative value
/// is copied here on every live resolve (which is also the only moment it can
/// change what happens to a stream).
static ENABLED: AtomicBool = AtomicBool::new(true);

/// True while the stream now playing was resolved through a relay. Distinct
/// from `ENABLED`: an entitled viewer (Turbo or a channel sub) is already
/// ad-free through Twitch itself and never routes through a relay, and a stream
/// whose relays all failed fell back to the direct master.
static ACTIVE: AtomicBool = AtomicBool::new(false);

/// How long a stream coasts on its buffer once a break reaches the live edge.
/// From the first poll whose newest segment is an ad, the stripped playlist
/// stops growing (it ends at the content before the break), and the player
/// plays out what it holds. The player restarts a stream whose playhead has
/// sat still for 8 s (`watchStalls`), and a restart is a new Twitch session
/// that replays the break from its first ad, so the coast ends well inside
/// that and still leaves the pivot a moment to land. Polls come about 2 s
/// apart.
const COAST: Duration = Duration::from_secs(4);

/// What the stream now playing was last served, so a break at the live edge is
/// cut only while the player has something left to play. The Ad-Free Playback
/// plugin's relay keeps the same rule per session.
struct Coast {
    /// Some poll of this player served a real segment.
    served_real: bool,
    /// Since when the newest segment upstream has been an ad.
    behind_since: Option<Instant>,
    /// The last poll served the break as it is. The player then holds nothing
    /// but the ad, so it keeps playing until real segments come back.
    serving_raw: bool,
}

impl Coast {
    const fn new() -> Self {
        Self { served_real: false, behind_since: None, serving_raw: false }
    }

    /// Whether this poll serves the break as it is: the content before it and
    /// the ads after. `real` is what the stripped playlist would hold.
    fn serve_raw(&mut self, newest_is_ad: bool, real: u32, now: Instant) -> bool {
        if !newest_is_ad {
            *self = Self { served_real: self.served_real || real > 0, ..Self::new() };
            return false;
        }
        self.served_real |= real > 0;
        let since = *self.behind_since.get_or_insert(now);
        self.serving_raw =
            !self.served_real || self.serving_raw || now.saturating_duration_since(since) >= COAST;
        self.serving_raw
    }
}

static COASTING: Mutex<Coast> = Mutex::new(Coast::new());

fn coasting() -> MutexGuard<'static, Coast> {
    COASTING.lock().unwrap_or_else(|e| e.into_inner())
}

/// The player starts empty: a new stream, a pivot to another region, a tile
/// promoted to the solo player, a stop. Called where the relay's upstream
/// changes (`stream_server::reset_ad_state`), never at resolve time, which an
/// old player's polls can still follow.
pub fn player_starts_empty() {
    *coasting() = Coast::new();
}

/// What one poll serves: the playlist (`None` for upstream's own bytes), what
/// the filter saw, and whether it is the break as it is.
fn serve(playlist: &str, now: Instant, coast: &mut Coast) -> (Option<String>, filter::FilterOutcome, bool) {
    let (stripped, outcome) = filter::filter_ad_segments(playlist);
    let raw = coast.serve_raw(outcome.newest_is_ad, outcome.real, now);
    let body = if raw {
        let (through, kept) = filter::filter_ad_segments_through(playlist, true);
        (kept.dropped > 0).then_some(through)
    } else if outcome.dropped > 0 {
        Some(stripped)
    } else {
        filter::strip_prefetch_after_discontinuity(playlist)
    };
    (body, outcome, raw)
}

/// Whether ad-free playback is switched on.
pub fn enabled() -> bool {
    ENABLED.load(Ordering::Relaxed)
}

/// Whether the stream now playing is being served through a relay. This is what
/// makes ad-free playback and the LL-HLS origin mutually exclusive.
///
/// Only live starts touch it, so a VOD or clip opened after a relayed live
/// stream reads the stale `true`. That is harmless: a VOD carries no
/// `#EXT-X-TWITCH-PREFETCH` hints, so the origin declines it either way.
pub fn active() -> bool {
    ACTIVE.load(Ordering::Relaxed)
}

/// Resolve a live channel through a relay, ad-free.
///
/// Mirrors the `playback.resolve` plugin contract exactly, because it sits in
/// the same seam: `core` is the core resolver's own result, and returning
/// `None` means "the core resolution serves". It declines in four cases: the
/// feature is off, the viewer is entitled (already ad-free, and routing them
/// through a relay would cost them their above-1080p tiers), every relay
/// failed, or the relay's master turned out to be unusable. An ad-bearing
/// stream beats no stream, which is 7.8.6's rule and Streamlink's before it.
pub async fn resolve_master(
    channel: &str,
    quality: &str,
    core: Option<&ResolvedLive>,
    settings: &VideoPlayerSettings,
    auth: TwitchAuthService,
) -> Option<ResolvedLive> {
    // What Twitch offered this viewer and what it held back, logged on EVERY
    // live resolve including the entitled one. This is the only spot on a
    // shipped build's log that has the viewer's own master in hand: the
    // region-unlock path inside `fetch_auth_master` reports failure at `debug!`
    // and success not at all, so without this a missing 1440p tier is
    // indistinguishable from an unlock that ran and failed.
    if let Some(c) = core {
        info!(
            "[AdBypass] {} viewer ladder={:?} withheld={:?} (mode={}, entitled={})",
            channel,
            sorted_heights(&c.master),
            master::withheld_reasons(&c.master),
            c.status.mode,
            c.status.entitled
        );
    }

    ENABLED.store(settings.ad_bypass_enabled, Ordering::Relaxed);
    {
        let mut guard = LAST_MOBILE_SETTING.lock().unwrap_or_else(|e| e.into_inner());
        guard.get_or_insert_with(|| (settings.ad_bypass_enabled, settings.ad_bypass_proxies.trim().to_string()));
    }
    if !settings.ad_bypass_enabled {
        stand_down();
        return None;
    }
    if core.map(|r| r.status.entitled).unwrap_or(false) {
        debug!("[AdBypass] {} is entitled; no relay needed", channel);
        stand_down();
        return None;
    }

    let (configured, user_supplied) = configured_bases(settings);
    let resolved =
        resolve_through_relay(channel, quality, core, &configured, &[], !user_supplied).await;
    let Some((resolved, base)) = resolved else {
        stand_down();
        return None;
    };

    info!(
        "[AdBypass] {} resolved ad-free through {} (region={:?})",
        channel, base, resolved.status.proxy_region
    );
    ACTIVE.store(true, Ordering::Relaxed);
    pivot::arm(
        channel.to_string(),
        quality.to_string(),
        configured,
        user_supplied,
        base,
        auth,
    );
    Some(resolved)
}

/// The ad-free resolution for a stream that plays somewhere other than this
/// phone (a Cast device). Same entitlement rule, race and splice as
/// [`resolve_master`], with none of its effects: `ENABLED`, `ACTIVE` and the
/// pivot all describe the stream this phone's own player is serving, and a TV
/// stream must not arm or disarm them.
pub(crate) async fn resolve_detached(
    channel: &str,
    core: Option<&ResolvedLive>,
    settings: &VideoPlayerSettings,
) -> Option<ResolvedLive> {
    if !settings.ad_bypass_enabled || core.map(|r| r.status.entitled).unwrap_or(false) {
        return None;
    }
    let (configured, user_supplied) = configured_bases(settings);
    resolve_through_relay(channel, "best", core, &configured, &[], !user_supplied)
        .await
        .map(|(resolved, _)| resolved)
}

/// The relay bases to prefer, and whether they came from the user rather than
/// the bundled pool (which decides whether falling back to the pool is allowed).
fn configured_bases(settings: &VideoPlayerSettings) -> (Vec<String>, bool) {
    let custom = proxies::parse_bases(&settings.ad_bypass_proxies);
    if custom.is_empty() {
        (proxies::bundled(), false)
    } else {
        (custom, true)
    }
}

/// Race `preferred` (falling back to the rest of the bundled pool), verify the
/// chosen rendition opens clean (retrying another relay or direct `embed`/`popout`
/// backup if a preroll is active), graft clean above-1080p tiers onto the winner,
/// and select the requested quality. Returns the resolution and the winning base.
/// Shared by the initial resolve and the pivot's re-resolve.
pub(crate) async fn resolve_through_relay(
    channel: &str,
    quality: &str,
    core: Option<&ResolvedLive>,
    preferred: &[String],
    avoid: &[String],
    allow_bundled_fallback: bool,
) -> Option<(ResolvedLive, String)> {
    let mut skip: Vec<String> = avoid.to_vec();
    let mut picked: Option<(String, String)> = None;
    let mut fallback_leaky: Option<(String, String)> = None;

    for _attempt in 0..2 {
        let pref: Vec<String> = preferred
            .iter()
            .filter(|b| !skip.contains(b))
            .cloned()
            .collect();
        let next = master::fetch_with_fallback(channel, &pref, &skip, allow_bundled_fallback).await;
        let Ok((base, relay_master)) = next else {
            break;
        };
        let variants = tr::parse_master(&relay_master);
        let open_clean = match tr::select_variant(&variants, quality) {
            Some((idx, _)) => {
                master::peek_clean_url(&variants[idx].url, Duration::from_secs(2)).await
            }
            None => None,
        };
        if open_clean == Some(false) {
            info!("[AdBypass] {} relay {} opened on a preroll ad; trying another source", channel, base);
            skip.push(base.clone());
            if fallback_leaky.is_none() {
                fallback_leaky = Some((base, relay_master));
            }
            continue;
        }
        picked = Some((base, relay_master));
        break;
    }

    if picked.is_none() && allow_bundled_fallback {
        picked = master::fetch_clean_direct_backup(channel, quality).await;
    }
    let Some((base, relay_master)) = picked.or(fallback_leaky) else {
        debug!("[AdBypass] {} no relay or backup answered", channel);
        return None;
    };

    // The relay's own ladder, to sit beside the viewer ladder logged at resolve
    // time. Together they say whether a missing tier was never in the viewer's
    // master or was there and did not survive the splice.
    info!(
        "[AdBypass] {} relay ladder={:?} via {}",
        channel,
        sorted_heights(&relay_master),
        base
    );
    let full_master = match core {
        Some(c) => {
            let spliced = master::splice(&relay_master, &c.master);
            // If splicing causes the requested quality to pick a signed-in tier
            // that currently opens on a preroll ad, keep the clean relay master
            // so the viewer does not immediately get blasted by preroll ads.
            let relay_urls: std::collections::HashSet<String> =
                tr::parse_master(&relay_master).into_iter().map(|v| v.url).collect();
            let spliced_variants = tr::parse_master(&spliced);
            let picked_auth = tr::select_variant(&spliced_variants, quality)
                .map(|(i, _)| spliced_variants[i].url.clone())
                .filter(|u| !relay_urls.contains(u));
            if let Some(auth_url) = picked_auth {
                if master::peek_clean_url(&auth_url, Duration::from_millis(1500)).await == Some(false) {
                    info!(
                        "[AdBypass] {} spliced high tier opens on a preroll ad; serving clean relay tiers instead",
                        channel
                    );
                    relay_master
                } else {
                    spliced
                }
            } else {
                spliced
            }
        }
        None => relay_master,
    };
    let region = proxies::region_for_base(&base);

    match tr::resolve_from_master(channel, full_master, quality, Some(base.clone()), region) {
        Ok(mut resolved) => {
            // `resolve_from_master` stamps the plugin provenance; this is the
            // in-core mobile path, so say so for the UI's playback badge.
            resolved.status.mode = "proxy".to_string();
            Some((resolved, base))
        }
        Err(e) => {
            debug!("[AdBypass] {} relay master unusable ({})", channel, e);
            None
        }
    }
}

/// Give the stream back to the normal path: no relay in use, no pivot armed.
pub(crate) fn stand_down() {
    ACTIVE.store(false, Ordering::Relaxed);
    pivot::disarm();
}

static LAST_MOBILE_SETTING: Mutex<Option<(bool, String)>> = Mutex::new(None);
static VERTICAL_DECLINED_TICKET: AtomicU64 = AtomicU64::new(0);
static REFRESH_GEN: AtomicU64 = AtomicU64::new(0);

fn next_refresh_gen(changed: bool) -> u64 {
    if changed {
        REFRESH_GEN.fetch_add(1, Ordering::Relaxed).wrapping_add(1)
    } else {
        0
    }
}

fn is_vertical_declined(
    solo_active: bool,
    is_twitch: bool,
    ticket: u64,
    status_reason: Option<&str>,
) -> bool {
    let declined_for_ticket = solo_active
        && is_twitch
        && ticket != 0
        && VERTICAL_DECLINED_TICKET.load(Ordering::Relaxed) == ticket;
    declined_for_ticket || status_reason == Some("vertical")
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum RefreshAction {
    Noop,
    StandDownOnly,
    HotSwap,
}

fn record_mobile_setting(video: &VideoPlayerSettings, seed_only: bool) -> bool {
    let next = (video.ad_bypass_enabled, video.ad_bypass_proxies.trim().to_string());
    let mut guard = LAST_MOBILE_SETTING.lock().unwrap_or_else(|e| e.into_inner());
    if seed_only {
        *guard = Some(next);
        return false;
    }
    let changed = guard.as_ref().is_some_and(|prev| *prev != next);
    *guard = Some(next);
    changed
}

/// Pure decision helper for `refresh_settings`: preserves SN-40 vertical
/// stand-down even across unrelated settings saves, and skips swaps on
/// non-Twitch, entitled, or vertical streams.
fn decide_refresh(
    video: &VideoPlayerSettings,
    changed: bool,
    solo_active: bool,
    is_twitch: bool,
    entitled: bool,
    is_vertical: bool,
) -> RefreshAction {
    if !is_vertical {
        ENABLED.store(video.ad_bypass_enabled, Ordering::Relaxed);
    }
    if !changed {
        return RefreshAction::Noop;
    }
    if !video.ad_bypass_enabled {
        stand_down();
        if !solo_active || !is_twitch || entitled || is_vertical {
            return RefreshAction::StandDownOnly;
        }
        return RefreshAction::HotSwap;
    }
    if !solo_active || !is_twitch || entitled || is_vertical {
        return RefreshAction::Noop;
    }
    RefreshAction::HotSwap
}

/// Seed the last-known mobile Ad-Free setting at app startup without triggering
/// a swap, so the very first toggle or custom-relay edit in a session fires.
pub(crate) fn seed_settings(video: &VideoPlayerSettings) {
    record_mobile_setting(video, true);
    ENABLED.store(video.ad_bypass_enabled, Ordering::Relaxed);
}

/// Apply live mobile Ad-Free settings changes (`ad_bypass_enabled` or
/// `ad_bypass_proxies`) to any active solo Twitch stream without waiting for
/// the viewer to restart playback.
#[cfg(mobile)]
pub(crate) fn refresh_settings(video: &VideoPlayerSettings) {
    let changed = record_mobile_setting(video, false);
    let gen = next_refresh_gen(changed);
    let solo_active = crate::services::stream_server::solo_session_active();
    let is_twitch =
        crate::services::stream_server::upstream_profile() == crate::services::stream_server::UpstreamProfile::Twitch;
    let channel = if solo_active && is_twitch {
        crate::services::stream_server::solo_channel()
    } else {
        None
    };
    let active_status = channel
        .as_deref()
        .and_then(crate::services::auth_proxy::get_status);
    let entitled = active_status.as_ref().is_some_and(|s| s.entitled);
    let ticket = crate::services::twitch_view::current_start_ticket();
    let is_vertical = is_vertical_declined(
        solo_active,
        is_twitch,
        ticket,
        active_status.as_ref().and_then(|s| s.reason.as_deref()),
    );
    if decide_refresh(video, changed, solo_active, is_twitch, entitled, is_vertical)
        != RefreshAction::HotSwap
    {
        return;
    }
    let Some(channel) = channel else { return };
    let Some(app) = crate::services::stream_server::app_handle() else {
        return;
    };
    let video = video.clone();
    tauri::async_runtime::spawn(async move {
        use tauri::Manager;
        let state = app.state::<crate::models::settings::AppState>();
        let (quality, stream_timeout) = {
            let Ok(s) = state.settings.lock() else { return };
            (s.quality.clone(), s.streamlink.stream_timeout)
        };
        let auth = state.twitch_auth.clone();
        let oauth = auth.get_token().await.ok();
        let core = tr::resolve_live_resilient(&channel, oauth.as_deref(), &quality, 0, stream_timeout)
            .await
            .ok();
        if !crate::services::twitch_view::start_ticket_is_current(ticket)
            || REFRESH_GEN.load(Ordering::Relaxed) != gen
        {
            return;
        }
        let target = if video.ad_bypass_enabled {
            resolve_master(&channel, &quality, core.as_ref(), &video, auth)
                .await
                .or(core)
        } else {
            core
        };
        let Some(resolved) = target else { return };
        if !crate::services::twitch_view::start_ticket_is_current(ticket)
            || REFRESH_GEN.load(Ordering::Relaxed) != gen
        {
            return;
        }
        let serve = crate::services::link_adapt::begin(
            crate::services::link_adapt::SOLO,
            &tr::playable_variants(&resolved.master, &resolved.status.channel),
            &resolved.url,
            crate::commands::streaming::is_auto_quality(&quality),
            crate::services::stream_server::solo_twitch_route(),
        )
        .map_or_else(|| resolved.url.clone(), |rung| rung.url);
        let meta = crate::services::stream_server::SwapMeta {
            mode: resolved.status.mode.clone(),
            entitled: resolved.status.entitled,
            region: resolved.status.proxy_region.clone(),
        };
        if crate::services::stream_server::swap_upstream_with(serve, meta).await.is_ok() {
            crate::services::auth_proxy::set_status(resolved.status);
        }
    });
}

/// A vertical view start (SN-40) plays the portrait ladder straight from
/// Twitch, skipping `resolve_master`, so the relay session the previous
/// landscape start armed stands down here: no relay in use (`ACTIVE` false,
/// so the low-latency origin may run), the pivot disarmed (its generation
/// moves, so an escalation in flight discards itself instead of swapping a
/// landscape relay picture in under the tall layout), and ad stripping off
/// for this session, so Twitch's ads play as the notice says rather than a
/// stripped all-ad window freezing the picture. The next landscape start sets
/// all three again from the settings.
pub fn decline_for_vertical() {
    VERTICAL_DECLINED_TICKET.store(
        crate::services::twitch_view::current_start_ticket(),
        Ordering::Relaxed,
    );
    ENABLED.store(false, Ordering::Relaxed);
    stand_down();
    info!("[AdBypass] vertical view plays straight from Twitch; the relay and ad stripping stand down");
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A live window of 14 two-second segments starting at `first`, ads where
    /// `ad(seq)` says, with a discontinuity at each change as Twitch writes it.
    fn window(first: u64, ad: impl Fn(u64) -> bool) -> String {
        let mut s = format!("#EXTM3U\n#EXT-X-TARGETDURATION:2\n#EXT-X-MEDIA-SEQUENCE:{first}\n");
        let mut prev = None;
        for n in first..first + 14 {
            let is_ad = ad(n);
            if prev.is_some_and(|p| p != is_ad) {
                s.push_str("#EXT-X-DISCONTINUITY\n");
            }
            s.push_str(&format!("#EXTINF:2.000,{}\nhttps://cdn/{n}.ts\n", if is_ad { "Amazon|1" } else { "live" }));
            prev = Some(is_ad);
        }
        s
    }

    /// The first and the newest sequence number a served playlist hands the player.
    fn served(body: &str) -> (u64, Option<u64>) {
        let first = body
            .lines()
            .find_map(|l| l.strip_prefix("#EXT-X-MEDIA-SEQUENCE:"))
            .and_then(|v| v.trim().parse().ok())
            .unwrap();
        let count = body.lines().filter(|l| !l.is_empty() && !l.starts_with('#')).count() as u64;
        (first, count.checked_sub(1).map(|n| first + n))
    }

    #[test]
    fn a_midroll_never_leaves_the_player_still_long_enough_to_restart() {
        // A 60 s break (sequences 1000 to 1029) slides through a 28 s window, one
        // poll every 2 s, the way a live player sees it.
        let is_ad = |n: u64| (1000..1030).contains(&n);
        let t0 = Instant::now();
        let mut coast = Coast::new();
        let (mut last_first, mut newest, mut newest_since) = (0u64, 0u64, 0u64);
        let (mut longest_still, mut played_raw, mut back_to_stripped) = (0u64, false, false);
        for (poll, first) in (980..1040u64).enumerate() {
            let secs = poll as u64 * 2;
            let pl = window(first, is_ad);
            let (body, outcome, raw) = serve(&pl, t0 + Duration::from_secs(secs), &mut coast);
            let body = body.unwrap_or(pl);
            let (seq, last) = served(&body);
            assert!(seq >= last_first, "poll {poll}: the media sequence went back from {last_first} to {seq}");
            last_first = seq;
            let last = last.expect("every poll serves a segment");
            if last > newest {
                newest = last;
                newest_since = secs;
            }
            longest_still = longest_still.max(secs - newest_since);
            played_raw |= raw;
            back_to_stripped |= played_raw && !raw && !outcome.newest_is_ad;
        }
        assert!(played_raw, "the break plays once the coast runs out");
        assert!(back_to_stripped, "and the stream comes back stripped when content resumes");
        assert!(longest_still < 8, "the newest segment stood still {longest_still} s: the player would restart");
        assert!(longest_still >= 2, "the coast still gives a pivot its moment");
    }

    #[test]
    fn a_start_inside_a_break_plays_at_once_and_a_reset_starts_over() {
        let t = Instant::now();
        let all_ads = window(500, |_| true);
        let mut coast = Coast::new();
        let (body, _, raw) = serve(&all_ads, t, &mut coast);
        assert!(raw, "nothing is buffered: an empty playlist would never start");
        assert_eq!(served(&body.unwrap_or(all_ads.clone())), (500, Some(513)));
        // Content before the break at a start: that plays, then the break.
        player_starts_empty();
        let mut coast = Coast::new();
        let edge = window(500, |n| n >= 510);
        assert!(!serve(&edge, t, &mut coast).2);
        assert!(serve(&edge, t + COAST, &mut coast).2);
        // The real reset hook clears what the shared player state held.
        coasting().served_real = true;
        player_starts_empty();
        assert!(!coasting().served_real && coasting().behind_since.is_none());
    }

    static TEST_STATE_LOCK: Mutex<()> = Mutex::new(());

    #[test]
    fn a_vertical_start_stands_the_relay_session_down() {
        let _guard = TEST_STATE_LOCK.lock().unwrap_or_else(|e| e.into_inner());
        // A landscape start was relayed: relay in use, pivot armed, stripping on.
        ENABLED.store(true, Ordering::Relaxed);
        ACTIVE.store(true, Ordering::Relaxed);
        pivot::arm_for_test("test-vertical");
        assert!(pivot::armed());
        let before = pivot::generation();

        decline_for_vertical();

        assert!(!active(), "no relay in use, so the low-latency origin may run");
        assert!(!enabled(), "ad stripping is off for this session");
        assert!(!pivot::armed());
        assert!(pivot::generation() > before, "an escalation in flight discards itself");
        // Past the debounce nothing escalates: a spawn here would panic, as
        // this test runs on no async runtime.
        for _ in 0..5 {
            pivot::maybe_trigger(true);
        }
        assert!(!pivot::armed());
        // An all-ad playlist passes through untouched.
        let all_ads = "#EXTM3U\n#EXT-X-MEDIA-SEQUENCE:10\n\
#EXTINF:2.0,Amazon|1\nhttps://cdn/ad0.ts\n#EXTINF:2.0,Amazon|2\nhttps://cdn/ad1.ts\n";
        assert_eq!(filter_and_escalate(all_ads), all_ads);
    }

    #[test]
    fn seed_settings_allows_first_toggle_and_skips_identical_saves() {
        let _guard = TEST_STATE_LOCK.lock().unwrap_or_else(|e| e.into_inner());
        let mut video = VideoPlayerSettings::default();
        video.ad_bypass_enabled = true;
        video.ad_bypass_proxies = String::new();
        seed_settings(&video);
        assert!(enabled());

        // Identical save (e.g. an unrelated preference changed) must not trigger a swap.
        assert!(!record_mobile_setting(&video, false));
        assert_eq!(
            decide_refresh(&video, false, true, true, false, false),
            RefreshAction::Noop
        );

        // Very first toggle in the session must be detected and trigger a hot-swap.
        video.ad_bypass_enabled = false;
        assert!(record_mobile_setting(&video, false));
        assert_eq!(
            decide_refresh(&video, true, true, true, false, false),
            RefreshAction::HotSwap
        );
        assert!(!enabled());

        // Custom relay edit while enabled also triggers a hot-swap.
        video.ad_bypass_enabled = true;
        video.ad_bypass_proxies = "https://custom.relay.test".into();
        assert!(record_mobile_setting(&video, false));
        assert_eq!(
            decide_refresh(&video, true, true, true, false, false),
            RefreshAction::HotSwap
        );
        assert!(enabled());
    }

    #[test]
    fn refresh_settings_preserves_vertical_stand_down_and_skips_non_twitch_or_entitled() {
        let _guard = TEST_STATE_LOCK.lock().unwrap_or_else(|e| e.into_inner());
        let mut video = VideoPlayerSettings::default();
        video.ad_bypass_enabled = true;
        seed_settings(&video);
        decline_for_vertical();
        assert!(!enabled());

        // Unrelated settings save while vertical must NOT re-enable ad stripping.
        let changed = record_mobile_setting(&video, false);
        assert!(!changed);
        assert_eq!(
            decide_refresh(&video, changed, true, true, false, true),
            RefreshAction::Noop
        );
        assert!(!enabled(), "vertical stand-down must survive unrelated settings saves");

        // Editing Ad-Free relays while vertical must NOT re-enable stripping or swap to landscape.
        video.ad_bypass_proxies = "https://custom.relay.test".into();
        let changed = record_mobile_setting(&video, false);
        assert!(changed);
        assert_eq!(
            decide_refresh(&video, changed, true, true, false, true),
            RefreshAction::Noop
        );
        assert!(!enabled(), "vertical stand-down must survive Ad-Free edits while vertical");

        // Turning Ad-Free OFF while vertical stands down without spawning a landscape swap.
        video.ad_bypass_enabled = false;
        let changed = record_mobile_setting(&video, false);
        assert!(changed);
        assert_eq!(
            decide_refresh(&video, changed, true, true, false, true),
            RefreshAction::StandDownOnly
        );

        // Non-Twitch (Kick/YouTube/VOD) or entitled streams never hot-swap.
        video.ad_bypass_enabled = true;
        assert_eq!(
            decide_refresh(&video, true, true, false, false, false),
            RefreshAction::Noop
        );
        assert_eq!(
            decide_refresh(&video, true, true, true, true, false),
            RefreshAction::Noop
        );
    }

    #[test]
    fn vertical_started_with_ad_free_off_stays_protected_when_toggled_on() {
        let _guard = TEST_STATE_LOCK.lock().unwrap_or_else(|e| e.into_inner());
        let mut video = VideoPlayerSettings::default();
        video.ad_bypass_enabled = false;
        seed_settings(&video);

        // Start a vertical stream while Ad-Free is OFF: streaming.rs sets
        // status.reason = None, and calls decline_for_vertical() under this ticket.
        let ticket = crate::services::twitch_view::mint_start_ticket();
        decline_for_vertical();
        assert!(!enabled());

        // Toggling Ad-Free ON mid-stream must still see is_vertical == true
        // via VERTICAL_DECLINED_TICKET even when status.reason is None.
        video.ad_bypass_enabled = true;
        let changed = record_mobile_setting(&video, false);
        assert!(changed);
        let is_vertical = is_vertical_declined(true, true, ticket, None);
        assert!(is_vertical);
        assert_eq!(
            decide_refresh(&video, changed, true, true, false, is_vertical),
            RefreshAction::Noop
        );
        assert!(!enabled(), "toggling Ad-Free ON must not re-enable stripping on vertical");

        // Toggling OFF then ON again on the same vertical ticket stays protected
        // (stand_down must not clear VERTICAL_DECLINED_TICKET).
        video.ad_bypass_enabled = false;
        let changed = record_mobile_setting(&video, false);
        assert_eq!(
            decide_refresh(&video, changed, true, true, false, is_vertical_declined(true, true, ticket, None)),
            RefreshAction::StandDownOnly
        );
        video.ad_bypass_enabled = true;
        let changed = record_mobile_setting(&video, false);
        assert!(is_vertical_declined(true, true, ticket, None));
        assert_eq!(
            decide_refresh(&video, changed, true, true, false, is_vertical_declined(true, true, ticket, None)),
            RefreshAction::Noop
        );
        assert!(!enabled());

        // A new landscape start mints a new ticket, so vertical guard no longer applies.
        let next_ticket = crate::services::twitch_view::mint_start_ticket();
        assert!(!is_vertical_declined(true, true, next_ticket, None));
    }

    #[test]
    fn refresh_gen_bumps_only_when_ad_bypass_settings_changed() {
        let _guard = TEST_STATE_LOCK.lock().unwrap_or_else(|e| e.into_inner());
        let before = REFRESH_GEN.load(Ordering::Relaxed);
        assert_eq!(next_refresh_gen(false), 0);
        assert_eq!(REFRESH_GEN.load(Ordering::Relaxed), before, "unrelated saves must not cancel in-flight swaps");
        let bumped = next_refresh_gen(true);
        assert_eq!(bumped, before.wrapping_add(1));
        assert_eq!(REFRESH_GEN.load(Ordering::Relaxed), bumped);
    }
}

/// Strip leaked ad segments out of a served media playlist, and escalate to a
/// different relay region when stripping leaves nothing playable.
///
/// Returns the playlist to serve: the original text byte-for-byte whenever the
/// feature is off or nothing was dropped, so an ad-free poll is untouched.
/// Filtering runs whether or not a relay is in use, because a leaked ad on an
/// entitled stream is worth removing too. The escalation only fires for a relayed
/// stream, since that is the only one with somewhere else to go.
pub fn filter_and_escalate(playlist: &str) -> String {
    // Only a media playlist is in scope. The relay routes every non-`.ts` body
    // through here, which includes CMAF segments that happen to decode as UTF-8
    // and any error page a CDN answers 200 with. Letting those through would
    // also let them reset the escalation debounce, which is counted in polls.
    if !enabled() || !playlist.contains("#EXTINF:") {
        return playlist.to_string();
    }
    let (body, outcome, raw, changed) = {
        let mut coast = coasting();
        let was_raw = coast.serving_raw;
        let (body, outcome, raw) = serve(playlist, Instant::now(), &mut coast);
        (body, outcome, raw, raw != was_raw)
    };
    // Escalation is only meaningful for a stream that is actually on a relay;
    // an entitled or direct stream has nowhere else to go. A break at the live
    // edge is the cue: by the time the whole window is ads the player has long
    // run dry.
    if active() {
        pivot::maybe_trigger(outcome.newest_is_ad);
    }
    if changed {
        info!(
            "[AdBypass] {}",
            if raw {
                "a break reached the live edge and outlasted the buffer; playing it until the stream is back"
            } else {
                "the stream is back; stripping ads again"
            }
        );
    } else if !raw && outcome.dropped > 0 {
        debug!(
            "[AdBypass] stripped {} ad segment(s); {} real remain",
            outcome.dropped, outcome.real
        );
    }
    body.unwrap_or_else(|| playlist.to_string())
}
