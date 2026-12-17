//! Streams a playback plugin serves are handed back to the core resolver
//! whenever that plugin stops (off, update, uninstall, crash), and taken up
//! again when it comes back on and was only restarting.
//!
//! Which streams a plugin serves is read from the relays themselves: a relay
//! whose live upstream sits on the plugin's loopback authority is served by it.
//! That authority is learned from each resolve answer (`note_served`), keyed by
//! plugin and process generation, and forgotten once the plugin's streams were
//! handed back.

use std::collections::{HashMap, HashSet};
use std::sync::{Arc, Mutex};
use std::time::Duration;

use futures::future::join_all;
use tauri::Manager;

use super::HostInner;
use crate::models::settings::AppState;
use crate::services::stream_server::{self, SwapMeta, SOLO_STREAM_ID};
use crate::services::{auth_proxy, link_adapt, twitch_resolver as tr, twitch_view};

pub const HAND_BACK_DEADLINE: Duration = Duration::from_secs(6);

#[derive(Debug, Clone, PartialEq)]
pub struct StreamNote {
    pub plugin_id: String,
    pub channel: String,
    pub quality: String,
    pub sid: Option<String>,
    /// The stream id the plugin resolved this under. It differs from the key
    /// the note is kept at once a tile was promoted to the solo player.
    pub plugin_stream_id: String,
}

#[derive(Debug, Clone, PartialEq)]
pub struct Session {
    pub stream_id: String,
    pub channel: String,
    pub quality: String,
    pub ticket: u64,
}

impl Session {
    fn is_solo(&self) -> bool {
        self.stream_id == SOLO_STREAM_ID
    }
}

#[derive(Default)]
struct BookState {
    bases: HashMap<(String, u64), HashSet<String>>,
    notes: HashMap<String, StreamNote>,
    stopping: HashSet<String>,
    handed_back: HashMap<String, Vec<Session>>,
}

#[derive(Default)]
pub struct HandBackBook {
    state: Mutex<BookState>,
}

impl HandBackBook {
    fn book(&self) -> std::sync::MutexGuard<'_, BookState> {
        self.state.lock().unwrap_or_else(|e| e.into_inner())
    }

    pub fn is_stopping(&self, plugin_id: &str) -> bool {
        self.book().stopping.contains(plugin_id)
    }

    pub fn clear_stopping(&self, plugin_id: &str) {
        self.book().stopping.remove(plugin_id);
    }

    pub(super) fn begin_stop(&self, plugin_id: &str) {
        self.book().stopping.insert(plugin_id.to_string());
    }

    /// Records that `plugin_id`'s process `generation` answered a resolve for
    /// `stream_id` with a playlist at `served_url`.
    pub fn note_served(
        &self,
        plugin_id: &str,
        generation: u64,
        stream_id: &str,
        channel: &str,
        quality: &str,
        served_url: &str,
        sid: Option<&str>,
    ) {
        let Some(authority) = authority_of(served_url).filter(|a| is_loopback(a)) else {
            return;
        };
        let mut book = self.book();
        book.bases
            .entry((plugin_id.to_string(), generation))
            .or_default()
            .insert(authority);
        book.notes.insert(
            stream_id.to_string(),
            StreamNote {
                plugin_id: plugin_id.to_string(),
                channel: channel.to_string(),
                quality: quality.to_string(),
                sid: sid.map(str::to_string),
                plugin_stream_id: stream_id.to_string(),
            },
        );
    }

    /// A tile promoted to the solo player keeps the plugin that serves it: its
    /// note moves to the solo stream id, under the solo channel. False when the
    /// tile had no note (the core serves it).
    pub fn rekey_note(&self, from: &str, to: &str, channel: &str) -> bool {
        let mut book = self.book();
        let Some(mut note) = book.notes.remove(from) else {
            return false;
        };
        note.channel = channel.to_string();
        book.notes.insert(to.to_string(), note);
        true
    }

    pub(super) fn plugin_of(&self, stream_id: &str) -> Option<String> {
        self.book().notes.get(stream_id).map(|n| n.plugin_id.clone())
    }

    /// Drops any tracked note for `stream_id` (stream stopped or switched off
    /// the plugin-served Twitch path).
    pub fn remove_note(&self, stream_id: &str) {
        self.book().notes.remove(stream_id);
    }

    /// Removes and returns the plugin side of `stream_id` when a note existed,
    /// or `(stream_id, None)` otherwise.
    pub fn take_plugin_side(&self, stream_id: &str) -> (String, Option<String>) {
        match self.book().notes.remove(stream_id) {
            Some(n) => (n.plugin_stream_id, n.sid),
            None => (stream_id.to_string(), None),
        }
    }

    /// The stream id and session id the plugin knows `stream_id` by.
    pub fn plugin_side(&self, stream_id: &str) -> (String, Option<String>) {
        match self.book().notes.get(stream_id) {
            Some(n) => (n.plugin_stream_id.clone(), n.sid.clone()),
            None => (stream_id.to_string(), None),
        }
    }

    /// The app's stream a plugin means by `plugin_stream_id`: a promoted tile's
    /// id is the solo stream, and the id that tile took over names nothing.
    pub fn app_side(&self, plugin_id: &str, plugin_stream_id: &str) -> Option<String> {
        let book = self.book();
        let moved = book
            .notes
            .iter()
            .find(|(_, n)| n.plugin_id == plugin_id && n.plugin_stream_id == plugin_stream_id);
        if let Some((stream_id, _)) = moved {
            return Some(stream_id.clone());
        }
        let taken_over = book
            .notes
            .get(plugin_stream_id)
            .is_some_and(|n| n.plugin_id == plugin_id);
        (!taken_over).then(|| plugin_stream_id.to_string())
    }

    /// A start on a stream that still plays a promoted tile's session: that
    /// session's plugin side, to be ended before the new resolve.
    pub fn take_promoted(&self, stream_id: &str) -> Option<(String, Option<String>)> {
        let mut book = self.book();
        let note = book.notes.get(stream_id)?;
        if note.plugin_stream_id == stream_id {
            return None;
        }
        book.notes.remove(stream_id).map(|n| (n.plugin_stream_id, n.sid))
    }

    /// A playback status value with the plugin's stream ids turned into the
    /// app's, and streams the app no longer has left out.
    pub fn status_for_app(&self, plugin_id: &str, mut value: serde_json::Value) -> serde_json::Value {
        let Some(streams) = value.get_mut("streams").and_then(|s| s.as_array_mut()) else {
            return value;
        };
        streams.retain_mut(|stream| {
            let Some(id) = stream.get("stream_id").and_then(|v| v.as_str()) else {
                return true;
            };
            match self.app_side(plugin_id, id) {
                Some(app_id) => {
                    stream["stream_id"] = app_id.into();
                    true
                }
                None => false,
            }
        });
        value
    }

    fn bases_for(&self, plugin_id: &str) -> HashSet<String> {
        self.book()
            .bases
            .iter()
            .filter(|((id, _), _)| id == plugin_id)
            .flat_map(|(_, set)| set.iter().cloned())
            .collect()
    }

    fn forget_bases(&self, plugin_id: &str) {
        self.book().bases.retain(|(id, _), _| id != plugin_id);
    }

    fn notes(&self) -> HashMap<String, StreamNote> {
        self.book().notes.clone()
    }

    fn park(&self, plugin_id: &str, sessions: Vec<Session>) {
        let mut book = self.book();
        if sessions.is_empty() {
            book.handed_back.remove(plugin_id);
        } else {
            book.handed_back.insert(plugin_id.to_string(), sessions);
        }
    }

    fn take_parked(&self, plugin_id: &str) -> Vec<Session> {
        self.book().handed_back.remove(plugin_id).unwrap_or_default()
    }
}

/// `host:port` of a URL, with `localhost` read as `127.0.0.1`.
pub fn authority_of(url: &str) -> Option<String> {
    let parsed = url::Url::parse(url).ok()?;
    let host = parsed.host_str()?.to_ascii_lowercase();
    let host = if host == "localhost" { "127.0.0.1".to_string() } else { host };
    let port = parsed.port_or_known_default()?;
    Some(format!("{host}:{port}"))
}

pub fn is_loopback(authority: &str) -> bool {
    authority.starts_with("127.0.0.1:") || authority.starts_with("[::1]:")
}

/// True when `url` points at a local loopback server (e.g. a playback plugin's
/// own localhost relay).
pub fn is_loopback_url(url: &str) -> bool {
    authority_of(url).is_some_and(|a| is_loopback(&a))
}

/// The relays (stream id, live upstream) a plugin serves: upstream on one of
/// the plugin's loopback authorities, with a resolve note naming that plugin.
pub fn served_candidates(
    upstreams: &[(String, String)],
    bases: &HashSet<String>,
    notes: &HashMap<String, StreamNote>,
    plugin_id: &str,
) -> Vec<(String, StreamNote)> {
    upstreams
        .iter()
        .filter(|(_, url)| authority_of(url).is_some_and(|a| bases.contains(&a)))
        .filter_map(|(id, _)| {
            notes
                .get(id)
                .filter(|n| n.plugin_id == plugin_id)
                .map(|n| (id.clone(), n.clone()))
        })
        .collect()
}

/// What is true of the viewer's player at the moment a hand-back is about to
/// act.
#[derive(Debug, Clone, Default)]
pub struct ViewerNow {
    pub ticket_current: bool,
    pub solo_channel: Option<String>,
    pub tile_channel: Option<String>,
}

fn same_channel(a: &str, b: Option<&str>) -> bool {
    b.is_some_and(|b| a.eq_ignore_ascii_case(b))
}

/// Whether the stream a session was captured for is still the one the viewer
/// has: the same solo start, or the same tile on the same channel.
pub fn still_wanted(session: &Session, now: &ViewerNow) -> bool {
    if session.is_solo() {
        now.ticket_current && same_channel(&session.channel, now.solo_channel.as_deref())
    } else {
        same_channel(&session.channel, now.tile_channel.as_deref())
    }
}

/// The URL a hand-back serves: the core's own rung or playlist, never one on a
/// loopback authority (that would be the plugin again).
pub fn direct_serve_url(core_url: &str, rung: Option<String>) -> Option<String> {
    let url = rung.unwrap_or_else(|| core_url.to_string());
    let on_loopback = authority_of(&url).is_some_and(|a| is_loopback(&a));
    (!on_loopback).then_some(url)
}

/// The sessions kept for re-adoption: only when the plugin stays on, and only
/// those whose hand-back resolve succeeded.
pub fn remember(keep_on: bool, outcomes: Vec<(Session, bool)>) -> Vec<Session> {
    if !keep_on {
        return Vec::new();
    }
    outcomes.into_iter().filter(|(_, ok)| *ok).map(|(s, _)| s).collect()
}

/// The parked sessions the viewer still has.
pub fn adoptable(parked: Vec<Session>, wanted: impl Fn(&Session) -> bool) -> Vec<Session> {
    parked.into_iter().filter(|s| wanted(s)).collect()
}

async fn live_upstreams() -> Vec<(String, String)> {
    let mut out = Vec::new();
    if stream_server::solo_session_active() {
        if let Some(url) = stream_server::solo_upstream().await {
            out.push((SOLO_STREAM_ID.to_string(), url));
        }
    }
    #[cfg(desktop)]
    out.extend(crate::services::multi_nook_server::MultiNookServer::tile_upstreams().await);
    out
}

#[cfg(desktop)]
async fn tile_channel_now(stream_id: &str) -> Option<String> {
    let target = crate::services::multi_nook_server::MultiNookServer::promotion_target(stream_id).await?;
    target.promotion.status.map(|s| s.channel)
}

#[cfg(not(desktop))]
async fn tile_channel_now(_stream_id: &str) -> Option<String> {
    None
}

async fn viewer_now(session: &Session) -> ViewerNow {
    if session.is_solo() {
        ViewerNow {
            ticket_current: twitch_view::start_ticket_is_current(session.ticket),
            solo_channel: stream_server::solo_channel(),
            tile_channel: None,
        }
    } else {
        ViewerNow {
            ticket_current: false,
            solo_channel: None,
            tile_channel: tile_channel_now(&session.stream_id).await,
        }
    }
}

async fn still_wanted_now(session: &Session) -> bool {
    still_wanted(session, &viewer_now(session).await)
}

fn capture(stream_id: &str, note: &StreamNote) -> Option<Session> {
    if stream_id == SOLO_STREAM_ID {
        let live = stream_server::solo_channel()?;
        if !live.eq_ignore_ascii_case(&note.channel) {
            return None;
        }
        return Some(Session {
            stream_id: stream_id.to_string(),
            channel: note.channel.clone(),
            quality: note.quality.clone(),
            ticket: twitch_view::current_start_ticket(),
        });
    }
    Some(Session {
        stream_id: stream_id.to_string(),
        channel: note.channel.clone(),
        quality: note.quality.clone(),
        ticket: 0,
    })
}

async fn core_resolve(host: &Arc<HostInner>, session: &Session) -> Option<tr::ResolvedLive> {
    let state = host.app.state::<AppState>();
    let stream_timeout = { state.settings.lock().ok()?.streamlink.stream_timeout };
    let oauth = state.twitch_auth.get_token().await.ok();
    tokio::time::timeout(
        HAND_BACK_DEADLINE,
        tr::resolve_live_resilient(&session.channel, oauth.as_deref(), &session.quality, 0, stream_timeout),
    )
    .await
    .ok()?
    .ok()
}

fn swap_meta(resolved: &tr::ResolvedLive) -> SwapMeta {
    SwapMeta {
        mode: resolved.status.mode.clone(),
        entitled: resolved.status.entitled,
        region: resolved.status.proxy_region.clone(),
    }
}

/// The URL a hand-back or re-adoption serves: the link adapter's rung when it
/// picked one, else the resolve's own. Only a hand-back refuses a loopback URL.
pub fn serve_url_for(resolved_url: &str, rung: Option<String>, from_core: bool) -> Option<String> {
    if from_core {
        direct_serve_url(resolved_url, rung)
    } else {
        Some(rung.unwrap_or_else(|| resolved_url.to_string()))
    }
}

fn begin_adapting(
    stream_id: &str,
    requested_quality: &str,
    resolved: &tr::ResolvedLive,
    route: Arc<dyn link_adapt::Route>,
) -> Option<String> {
    link_adapt::begin(
        stream_id,
        &tr::playable_variants(&resolved.master, &resolved.status.channel),
        &resolved.url,
        crate::commands::streaming::is_auto_quality(requested_quality),
        route,
    )
    .map(|rung| rung.url)
}

async fn apply_solo(session: &Session, resolved: &tr::ResolvedLive, from_core: bool) -> bool {
    if !still_wanted_now(session).await {
        return false;
    }
    let rung = begin_adapting(
        link_adapt::SOLO,
        &session.quality,
        resolved,
        stream_server::solo_twitch_route(),
    );
    let Some(serve) = serve_url_for(&resolved.url, rung, from_core) else {
        link_adapt::end(link_adapt::SOLO);
        return false;
    };
    if stream_server::swap_upstream_with(serve, swap_meta(resolved)).await.is_err() {
        link_adapt::end(link_adapt::SOLO);
        return false;
    }
    auth_proxy::set_status(resolved.status.clone());
    true
}

/// What a tile's hand-back does about the codec family of the rendition it
/// lands on: a running decoder is never told of a change, so another family
/// restarts the tile, exactly as a change of size does.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum TileSwap {
    InPlace,
    Restart,
}

#[cfg(desktop)]
pub fn tile_swap_for(previous_codecs: Option<&str>, next_codecs: Option<&str>) -> TileSwap {
    if crate::commands::multi_nook::same_codec_family(previous_codecs, next_codecs) {
        TileSwap::InPlace
    } else {
        TileSwap::Restart
    }
}

#[cfg(desktop)]
const TILE_RESTART_EVENT: &str = "multi-nook://tile-restart";

#[cfg(desktop)]
pub(crate) fn ask_tile_restart(host: &Arc<HostInner>, stream_id: &str) {
    use tauri::Emitter;
    let _ = host.app.emit(TILE_RESTART_EVENT, serde_json::json!({ "slotId": stream_id }));
}

#[cfg(desktop)]
async fn apply_tile(host: &Arc<HostInner>, session: &Session, resolved: &tr::ResolvedLive, from_core: bool) -> bool {
    use crate::commands::multi_nook::variant_codecs;
    use crate::services::multi_nook_server::{MultiNookServer, TilePromotion};

    if !still_wanted_now(session).await {
        return false;
    }
    let Some(previous) = MultiNookServer::promotion_target(&session.stream_id).await else {
        return false;
    };
    let codecs = variant_codecs(&resolved.master, &resolved.url, &resolved.quality);
    if tile_swap_for(previous.promotion.codecs.as_deref(), codecs.as_deref()) == TileSwap::Restart {
        log::info!(
            "[PluginHost] '{}' changes codec family on its hand-back; restarting the tile",
            session.stream_id
        );
        ask_tile_restart(host, &session.stream_id);
        return true;
    }
    let was_ll = MultiNookServer::is_low_latency(&session.stream_id).await;
    let rung = begin_adapting(
        &session.stream_id,
        &session.quality,
        resolved,
        crate::services::multi_nook_server::twitch_tile_route(&session.stream_id),
    );
    let Some(serve) = serve_url_for(&resolved.url, rung, from_core) else {
        link_adapt::end(&session.stream_id);
        return false;
    };
    if MultiNookServer::swap_upstream(&session.stream_id, serve).await.is_err() {
        link_adapt::end(&session.stream_id);
        return false;
    }
    MultiNookServer::set_promotion(
        &session.stream_id,
        TilePromotion {
            quality: resolved.quality.clone(),
            available: resolved.available.clone(),
            status: Some(resolved.status.clone()),
            capped: previous.promotion.capped,
            codecs,
        },
    )
    .await;
    if MultiNookServer::is_low_latency(&session.stream_id).await != was_ll {
        ask_tile_restart(host, &session.stream_id);
    }
    true
}

#[cfg(not(desktop))]
async fn apply_tile(_host: &Arc<HostInner>, _session: &Session, _resolved: &tr::ResolvedLive, _from_core: bool) -> bool {
    false
}

async fn apply(host: &Arc<HostInner>, session: &Session, resolved: &tr::ResolvedLive, from_core: bool) -> bool {
    if session.is_solo() {
        apply_solo(session, resolved, from_core).await
    } else {
        apply_tile(host, session, resolved, from_core).await
    }
}

async fn hand_back_one(host: &Arc<HostInner>, session: &Session) -> bool {
    let Some(core) = core_resolve(host, session).await else {
        log::debug!("[PluginHost] '{}' found no core resolution to hand back to", session.stream_id);
        return false;
    };
    apply(host, session, &core, true).await
}

/// Hands every stream `plugin_id` serves back to the core resolver. Sets the
/// plugin's stopping flag first, so a `set_upstream` it sends meanwhile is
/// refused. With `keep_on` (an update or a crash restart) the sessions handed
/// back are remembered for `re_adopt_streams`.
pub async fn hand_back_streams(host: &Arc<HostInner>, plugin_id: &str, keep_on: bool) {
    host.hand_back.begin_stop(plugin_id);
    let bases = host.hand_back.bases_for(plugin_id);
    if bases.is_empty() {
        host.hand_back.park(plugin_id, Vec::new());
        return;
    }
    let upstreams = live_upstreams().await;
    let notes = host.hand_back.notes();
    let sessions: Vec<Session> = served_candidates(&upstreams, &bases, &notes, plugin_id)
        .iter()
        .filter_map(|(id, note)| capture(id, note))
        .collect();
    let results = join_all(sessions.iter().map(|s| hand_back_one(host, s))).await;
    let outcomes = sessions.into_iter().zip(results).collect();
    host.hand_back.park(plugin_id, remember(keep_on, outcomes));
    host.hand_back.forget_bases(plugin_id);
}

/// Live core-served Twitch sessions (solo or MultiNook tiles) that are not yet
/// served by a loopback plugin relay and not entitled, so installing or turning
/// a playback plugin ON mid-stream protects what is already playing.
async fn live_core_adopt_candidates(host: &Arc<HostInner>) -> Vec<Session> {
    let mut out = Vec::new();
    let default_quality = host
        .app
        .try_state::<AppState>()
        .and_then(|s| s.settings.lock().ok().map(|cfg| cfg.quality.clone()))
        .filter(|q| !q.trim().is_empty())
        .unwrap_or_else(|| "best".to_string());
    if stream_server::solo_session_active()
        && stream_server::upstream_profile() == stream_server::UpstreamProfile::Twitch
    {
        let on_loopback = stream_server::solo_upstream()
            .await
            .is_some_and(|u| is_loopback_url(&u));
        if !on_loopback {
            if let Some(channel) = stream_server::solo_channel() {
                let status = auth_proxy::get_status(&channel);
                let entitled = status.as_ref().is_some_and(|s| s.entitled);
                let vertical = status
                    .as_ref()
                    .and_then(|s| s.reason.as_deref())
                    .is_some_and(|r| r == "vertical");
                if !entitled && !vertical {
                    let quality = if crate::commands::streaming::is_auto_quality(&default_quality) {
                        default_quality.clone()
                    } else {
                        link_adapt::current_quality(link_adapt::SOLO)
                            .unwrap_or_else(|| default_quality.clone())
                    };
                    out.push(Session {
                        stream_id: SOLO_STREAM_ID.to_string(),
                        channel,
                        quality,
                        ticket: twitch_view::current_start_ticket(),
                    });
                }
            }
        }
    }
    #[cfg(desktop)]
    {
        use crate::services::multi_nook_server::MultiNookServer;
        for (stream_id, url) in MultiNookServer::tile_upstreams().await {
            if is_loopback_url(&url) {
                continue;
            }
            let Some(target) = MultiNookServer::promotion_target(&stream_id).await else {
                continue;
            };
            let Some(status) = target.promotion.status else {
                continue;
            };
            if status.entitled {
                continue;
            }
            let quality = if target.promotion.quality.is_empty() {
                default_quality.clone()
            } else {
                target.promotion.quality
            };
            out.push(Session {
                stream_id,
                channel: status.channel,
                quality,
                ticket: 0,
            });
        }
    }
    out
}

/// Merge parked sessions (from crash/update hand-back) with live core-served
/// sessions, keeping parked metadata first and avoiding duplicates by stream id.
pub fn merge_adopt_sessions(parked: Vec<Session>, live_core: Vec<Session>) -> Vec<Session> {
    let mut seen: HashSet<String> = parked.iter().map(|s| s.stream_id.clone()).collect();
    let mut out = parked;
    for session in live_core {
        if seen.insert(session.stream_id.clone()) {
            out.push(session);
        }
    }
    out
}

/// After a plugin starts (fresh install, turned back on, update, or crash
/// restart), resolves any handed-back sessions and any live core-served Twitch
/// streams the viewer already has on screen through the plugin.
pub async fn re_adopt_streams(host: &Arc<HostInner>, plugin_id: &str, generation: u64) {
    let parked = host.hand_back.take_parked(plugin_id);
    let (current, provides_resolve) = {
        let running = host.running.read().await;
        match running.get(plugin_id) {
            Some(h) => (
                Some(h.generation),
                h.provides.contains(crate::commands::streaming::PLAYBACK_RESOLVE_HOOK),
            ),
            None => (None, false),
        }
    };
    if current != Some(generation) {
        return;
    }
    let live_core = if provides_resolve {
        live_core_adopt_candidates(host).await
    } else {
        Vec::new()
    };
    let candidates = merge_adopt_sessions(parked, live_core);
    if candidates.is_empty() {
        return;
    }
    let state = host.app.state::<AppState>();
    let mut here = HashSet::new();
    for session in &candidates {
        if still_wanted_now(session).await {
            here.insert(session.stream_id.clone());
        }
    }
    let wanted = adoptable(candidates, |s| here.contains(&s.stream_id));
    join_all(wanted.iter().map(|session| async {
        let core = core_resolve(host, session)
            .await
            .ok_or_else(|| anyhow::anyhow!("no core resolution within the deadline"));
        // Re-check before invoking the plugin: the viewer may have switched
        // channels or stopped playback while `core_resolve` was in flight.
        if !still_wanted_now(session).await {
            return;
        }
        let Some(answered) = crate::commands::streaming::resolve_via_plugin_for_adopt(
            &state,
            &session.stream_id,
            &session.channel,
            &session.quality,
            &core,
        )
        .await
        else {
            return;
        };
        if !still_wanted_now(session).await {
            crate::commands::streaming::tell_session_ended(
                state.plugin_host.clone(),
                session.stream_id.clone(),
                answered.sid,
            );
            return;
        }
        if apply(host, session, &answered.resolved, false).await {
            host.hand_back.note_served(
                &answered.plugin_id,
                answered.generation,
                &session.stream_id,
                &session.channel,
                &session.quality,
                &answered.resolved.url,
                answered.sid.as_deref(),
            );
        } else {
            crate::commands::streaming::tell_session_ended(
                state.plugin_host.clone(),
                session.stream_id.clone(),
                answered.sid,
            );
        }
    }))
    .await;
}

#[cfg(test)]
mod tests {
    use super::*;

    fn note(plugin: &str, channel: &str) -> StreamNote {
        StreamNote {
            plugin_id: plugin.into(),
            channel: channel.into(),
            quality: "best".into(),
            sid: None,
            plugin_stream_id: "solo".into(),
        }
    }

    fn session(id: &str, channel: &str, ticket: u64) -> Session {
        Session { stream_id: id.into(), channel: channel.into(), quality: "best".into(), ticket }
    }

    fn loopback(port: u16) -> HashSet<String> {
        HashSet::from([format!("127.0.0.1:{port}")])
    }

    fn upstreams() -> Vec<(String, String)> {
        vec![
            ("solo".into(), "http://127.0.0.1:4100/relay/solo/chunked.m3u8".into()),
            ("tile-a".into(), "http://localhost:4100/relay/tile-a/720p.m3u8".into()),
            ("tile-b".into(), "https://video-weaver.example.net/v1/playlist/b.m3u8".into()),
            ("tile-c".into(), "http://127.0.0.1:4200/other-plugin.m3u8".into()),
        ]
    }

    fn notes() -> HashMap<String, StreamNote> {
        HashMap::from([
            ("solo".to_string(), note("ad-free", "somechannel")),
            ("tile-a".to_string(), note("ad-free", "otherchannel")),
            ("tile-b".to_string(), note("ad-free", "thirdchannel")),
            ("tile-c".to_string(), note("someone-else", "fourth")),
        ])
    }

    #[test]
    fn off_update_uninstall_crash_each_hand_back_every_served_session() {
        let found = served_candidates(&upstreams(), &loopback(4100), &notes(), "ad-free");
        let ids: Vec<&str> = found.iter().map(|(id, _)| id.as_str()).collect();
        assert_eq!(ids, vec!["solo", "tile-a"], "solo and a MultiNook tile, never a core-served or another plugin's relay");
    }

    #[test]
    fn a_relay_served_by_the_core_or_another_plugin_is_left_alone() {
        let found = served_candidates(&upstreams(), &loopback(4200), &notes(), "ad-free");
        assert!(found.is_empty(), "port 4200 belongs to a note naming another plugin");
        let found = served_candidates(&upstreams(), &HashSet::new(), &notes(), "ad-free");
        assert!(found.is_empty());
    }

    #[test]
    fn localhost_and_the_loopback_address_are_one_authority() {
        assert_eq!(authority_of("http://localhost:4100/x"), authority_of("http://127.0.0.1:4100/y"));
        assert_eq!(authority_of("https://example.test/x").as_deref(), Some("example.test:443"));
        assert!(is_loopback("127.0.0.1:4100"));
        assert!(!is_loopback("example.test:443"));
    }

    #[test]
    fn a_hand_back_never_lands_on_a_loopback_url() {
        let core = "https://usher.example.test/channel/hls/somechannel.m3u8";
        assert_eq!(direct_serve_url(core, None).as_deref(), Some(core));
        let rung = "https://video-edge.example.test/v1/playlist/720p.m3u8".to_string();
        assert_eq!(direct_serve_url(core, Some(rung.clone())), Some(rung));
        assert_eq!(direct_serve_url(core, Some("http://127.0.0.1:4100/relay/solo/720p.m3u8".into())), None);
        assert_eq!(direct_serve_url("http://localhost:4100/plugin.m3u8", None), None);
    }

    #[test]
    fn never_swap_a_stream_the_viewer_left() {
        let solo = session("solo", "SomeChannel", 7);
        let here = ViewerNow { ticket_current: true, solo_channel: Some("somechannel".into()), tile_channel: None };
        assert!(still_wanted(&solo, &here));
        assert!(!still_wanted(&solo, &ViewerNow { ticket_current: false, ..here.clone() }), "a newer start superseded it");
        assert!(!still_wanted(&solo, &ViewerNow { solo_channel: Some("another".into()), ..here.clone() }));
        assert!(!still_wanted(&solo, &ViewerNow { solo_channel: None, ..here }));

        let tile = session("tile-a", "otherchannel", 0);
        assert!(still_wanted(&tile, &ViewerNow { tile_channel: Some("OtherChannel".into()), ..ViewerNow::default() }));
        assert!(!still_wanted(&tile, &ViewerNow { tile_channel: Some("swapped".into()), ..ViewerNow::default() }));
        assert!(!still_wanted(&tile, &ViewerNow::default()), "a closed tile");
    }

    #[test]
    fn a_stop_that_keeps_the_plugin_on_remembers_only_sessions_that_were_handed_back() {
        let outcomes = vec![
            (session("solo", "somechannel", 7), true),
            (session("tile-a", "otherchannel", 0), false),
        ];
        assert_eq!(remember(true, outcomes.clone()), vec![session("solo", "somechannel", 7)]);
        assert!(remember(false, outcomes).is_empty(), "off and uninstall forget their streams");
    }

    #[test]
    fn update_mid_stream_ends_protected_again() {
        let book = HandBackBook::default();
        book.note_served("ad-free", 1, "solo", "somechannel", "best", "http://127.0.0.1:4100/relay/solo.m3u8", Some("sid-1"));
        assert_eq!(book.bases_for("ad-free"), loopback(4100));
        book.park("ad-free", remember(true, vec![(session("solo", "somechannel", 7), true)]));
        book.forget_bases("ad-free");
        assert!(book.bases_for("ad-free").is_empty(), "the old process's address is forgotten after its hand-back");

        let parked = book.take_parked("ad-free");
        let still_here = adoptable(parked, |s| s.ticket == 7);
        assert_eq!(still_here, vec![session("solo", "somechannel", 7)]);
        assert!(book.take_parked("ad-free").is_empty(), "re-adoption runs once");
    }

    #[test]
    fn a_viewer_who_moved_on_is_not_re_adopted() {
        let parked = vec![session("solo", "somechannel", 7), session("tile-a", "otherchannel", 0)];
        let kept = adoptable(parked, |s| s.is_solo() && s.ticket == 8);
        assert!(kept.is_empty());
    }

    #[test]
    fn only_loopback_answers_are_noted_as_served() {
        let book = HandBackBook::default();
        book.note_served("ad-free", 1, "solo", "somechannel", "best", "https://video-weaver.example.net/x.m3u8", None);
        assert!(book.bases_for("ad-free").is_empty());
        assert!(book.notes().is_empty());
    }

    #[test]
    fn a_stopping_plugin_is_refused_until_it_registers_again() {
        let book = HandBackBook::default();
        assert!(!book.is_stopping("ad-free"));
        book.begin_stop("ad-free");
        assert!(book.is_stopping("ad-free"));
        assert!(!book.is_stopping("other"));
        book.clear_stopping("ad-free");
        assert!(!book.is_stopping("ad-free"));
    }

    #[test]
    fn a_promoted_tile_keeps_its_plugin_as_the_solo_stream() {
        let book = HandBackBook::default();
        book.note_served("ad-free", 1, "tile-a", "otherchannel", "best", "http://127.0.0.1:4100/relay/tile-a.m3u8", Some("sid-9"));
        book.note_served("ad-free", 1, "solo", "old", "best", "http://127.0.0.1:4100/relay/solo.m3u8", None);
        assert!(book.rekey_note("tile-a", "solo", "otherchannel"));
        let notes = book.notes();
        assert!(!notes.contains_key("tile-a"));
        let solo = notes.get("solo").expect("the solo stream is noted");
        assert_eq!((solo.plugin_id.as_str(), solo.channel.as_str(), solo.sid.as_deref()), ("ad-free", "otherchannel", Some("sid-9")));
        let found = served_candidates(
            &[("solo".to_string(), "http://127.0.0.1:4100/relay/solo/chunked.m3u8".to_string())],
            &book.bases_for("ad-free"),
            &notes,
            "ad-free",
        );
        assert_eq!(found.len(), 1, "the promoted stream is handed back when the plugin stops");
        assert!(!book.rekey_note("missing", "solo", "x"), "a core-served tile has no note to move");
    }

    fn promoted_book() -> HandBackBook {
        let book = HandBackBook::default();
        for (id, channel, sid) in [("solo", "old", "sid-1"), ("tile-a", "kept", "sid-9"), ("tile-b", "closed", "sid-7")] {
            book.note_served("ad-free", 1, id, channel, "best", "http://127.0.0.1:4100/relay/x.m3u8", Some(sid));
        }
        assert!(book.rekey_note("tile-a", "solo", "kept"));
        book
    }

    #[test]
    fn a_promoted_tiles_server_switch_reaches_the_main_player() {
        let book = promoted_book();
        assert_eq!(book.app_side("ad-free", "tile-a").as_deref(), Some("solo"));
        assert_eq!(book.app_side("ad-free", "tile-b").as_deref(), Some("tile-b"));
        assert_eq!(book.app_side("ad-free", "solo"), None, "the stream that played there before is gone");
        assert_eq!(book.app_side("other-plugin", "solo").as_deref(), Some("solo"));
        assert_eq!(HandBackBook::default().app_side("ad-free", "solo").as_deref(), Some("solo"));
    }

    #[test]
    fn closing_a_promoted_stream_ends_the_session_the_plugin_knows() {
        let book = promoted_book();
        assert_eq!(book.plugin_side("solo"), ("tile-a".to_string(), Some("sid-9".to_string())));
        assert_eq!(book.plugin_side("never-noted"), ("never-noted".to_string(), None));
    }

    #[test]
    fn a_new_start_takes_the_promoted_session_once() {
        let book = promoted_book();
        assert_eq!(book.take_promoted("solo"), Some(("tile-a".to_string(), Some("sid-9".to_string()))));
        assert_eq!(book.take_promoted("solo"), None);
        assert_eq!(book.take_promoted("tile-b"), None, "a stream under its own id is replaced by the plugin itself");
        assert_eq!(book.app_side("ad-free", "solo").as_deref(), Some("solo"), "the solo id is the plugin's again");
    }

    #[test]
    fn the_players_status_follows_a_promoted_tile() {
        let book = promoted_book();
        let sent = serde_json::json!({ "v": 1, "summary": "s", "streams": [
            { "stream_id": "solo", "channel": "old" },
            { "stream_id": "tile-a", "channel": "kept" },
            { "stream_id": "tile-b", "channel": "closed" },
        ] });
        let shown = book.status_for_app("ad-free", sent);
        assert_eq!(shown["streams"], serde_json::json!([
            { "stream_id": "solo", "channel": "kept" },
            { "stream_id": "tile-b", "channel": "closed" },
        ]));
        assert_eq!(shown["summary"], "s");
        let other = serde_json::json!({ "progress": 3 });
        assert_eq!(book.status_for_app("ad-free", other.clone()), other);
    }

    #[test]
    fn promoting_ends_the_streams_it_replaces_before_the_relays_stop() {
        let src = include_str!("../commands/multi_nook.rs").replace("\r\n", "\n");
        let promote = &src[src.find("pub async fn promote_multi_nook_tile").unwrap()..src.find("pub async fn get_active_multi_nooks").unwrap()];
        let at = |needle: &str| promote.find(needle).unwrap_or_else(|| panic!("{needle} missing"));
        assert!(at("move_to_solo(") < at("tell_tiles_ended_except(Some(&stream_id))"));
        assert!(at("tell_tiles_ended_except(Some(&stream_id))") < at("MultiNookServer::stop_all()"));
    }

    #[test]
    fn re_adoption_adapts_on_the_plugins_rung_and_a_hand_back_never_lands_on_loopback() {
        let core = "https://usher.example.test/channel/hls/somechannel.m3u8";
        let plugin = "http://127.0.0.1:4100/relay/solo/chunked.m3u8";
        assert_eq!(serve_url_for(plugin, None, false).as_deref(), Some(plugin));
        assert_eq!(serve_url_for(plugin, Some("http://127.0.0.1:4100/720p.m3u8".into()), false).as_deref(), Some("http://127.0.0.1:4100/720p.m3u8"));
        assert_eq!(serve_url_for(core, None, true).as_deref(), Some(core));
        assert_eq!(serve_url_for(plugin, None, true), None);
    }

    #[cfg(desktop)]
    #[test]
    fn a_hand_back_onto_another_codec_family_restarts_the_tile() {
        let avc = Some("avc1.64002A,mp4a.40.2");
        let hevc = Some("hvc1.1.6.L120.90,mp4a.40.2");
        assert_eq!(tile_swap_for(avc, Some("avc1.4D401F,mp4a.40.2")), TileSwap::InPlace);
        assert_eq!(tile_swap_for(avc, hevc), TileSwap::Restart);
        assert_eq!(tile_swap_for(None, avc), TileSwap::Restart, "an unknown family is never swapped under a running decoder");
        assert_eq!(tile_swap_for(avc, None), TileSwap::Restart);
    }

    #[test]
    fn the_set_upstream_arm_refuses_a_stopping_plugin() {
        let src = include_str!("broker.rs").replace("\r\n", "\n");
        let arm = &src[src.find("\"set_upstream\" =>").unwrap()..src.find("\"get_credential\" =>").unwrap()];
        assert!(arm.contains("hand_back.is_stopping(&record.id)"));
    }

    #[test]
    fn loopback_url_detection_distinguishes_plugin_relays_from_direct_twitch() {
        assert!(is_loopback_url("http://127.0.0.1:4100/s/1/0"));
        assert!(is_loopback_url("http://localhost:4100/s/1/0"));
        assert!(is_loopback_url("http://[::1]:4100/s/1/0"));
        assert!(!is_loopback_url("https://video-weaver.jfk04.hls.ttvnw.net/v1/playlist/abc.m3u8"));
        assert!(!is_loopback_url("not a url"));
    }

    #[test]
    fn take_plugin_side_clears_stale_note_on_playback_end() {
        let book = promoted_book();
        assert_eq!(book.take_plugin_side("solo"), ("tile-a".to_string(), Some("sid-9".to_string())));
        assert!(!book.notes().contains_key("solo"));
        assert_eq!(book.take_plugin_side("solo"), ("solo".to_string(), None));
    }

    #[test]
    fn merge_adopt_sessions_combines_parked_and_live_without_duplicates() {
        let parked = vec![session("solo", "alpha", 7)];
        let live = vec![session("solo", "alpha", 8), session("tile-b", "beta", 0)];
        let merged = merge_adopt_sessions(parked, live);
        assert_eq!(merged.len(), 2);
        assert_eq!(merged[0].stream_id, "solo");
        assert_eq!(merged[0].ticket, 7, "parked entry wins on duplicate stream_id");
        assert_eq!(merged[1].stream_id, "tile-b");
        assert_eq!(merged[1].channel, "beta");
    }

    #[test]
    fn re_adopt_rechecks_still_wanted_and_cleans_up_orphaned_sid() {
        let src = include_str!("hand_back.rs").replace("\r\n", "\n");
        let fn_body = &src[src.find("pub async fn re_adopt_streams").unwrap()..src.find("#[cfg(test)]").unwrap()];
        let resolve_at = fn_body.find("resolve_via_plugin_for_adopt").unwrap();
        let apply_at = fn_body.find("if apply(host, session").unwrap();
        let note_at = fn_body.find("host.hand_back.note_served(").unwrap();
        assert!(fn_body[..resolve_at].contains("still_wanted_now(session).await"));
        assert!(fn_body[resolve_at..apply_at].contains("still_wanted_now(session).await"));
        assert!(apply_at < note_at, "note_served runs only after apply succeeds");
        assert!(fn_body.contains("tell_session_ended("));
    }
}
