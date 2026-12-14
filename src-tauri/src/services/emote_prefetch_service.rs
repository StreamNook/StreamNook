// AFK bulk emote prefetch: walk every followed channel, fetch
// each provider emote set, and download every emote image to the on-disk cache
// so the emote menu opens disk-first with nothing to fetch when you return.
//
// Two phases, both background tasks driven by events so the UI never blocks:
//   1. plan()  — drain follows, scan emote lists (bounded concurrency), dedup
//                by the same per-DPI cache key the frontend uses, diff against
//                what is already on disk, and stash the to-download list.
//   2. start() — download the to-download list with bounded concurrency, writing
//                the manifest in batches (the single change that keeps caching
//                10k+ files linear instead of O(N^2) — see
//                universal_cache_service::save_cached_items_batch).
//
// AFK is the ideal time to be aggressive: no video is playing, so there is
// nothing to be polite to. We still cap concurrency so the free provider CDNs
// are not hammered, and dedup means a global/shared emote downloads exactly once
// across all follows.

use log::{debug, warn};
use serde::Serialize;
use std::collections::HashMap;
use std::sync::Arc;
use crate::rt::AppHandle;
use tauri::Emitter;
use tokio::sync::RwLock;
use tokio::task::JoinSet;

use crate::services::emote_service::{
    seventv_circuit_open, Emote, EmoteProvider, EmoteService, EmoteSet,
};
use crate::services::asset_cache_queue::{announce_entries, AssetKind};
use crate::services::twitch_service::TwitchService;
use crate::services::universal_cache_service::{
    cached_file_paths, download_file_to_disk, flush_manifest_now, save_cached_items_batch,
    CacheType, UniversalCacheEntry,
};

/// How many channels' emote lists to fetch at once during planning. Each fetch
/// internally fans out to 4 providers, and at 8 a scan of a hundred follows
/// drew 429s from Twitch's user-emotes endpoint. The scan runs while the viewer
/// is away, so finishing sooner buys nothing.
const SCAN_CONCURRENCY: usize = 4;
/// How many emote image downloads to keep in flight. Lower on mobile so Android
/// cellular/OEM stacks do not time out sockets in bursts (SN-854).
const DOWNLOAD_CONCURRENCY: usize = if cfg!(target_os = "android") || cfg!(target_os = "ios") {
    6
} else {
    16
};
/// Flush the manifest to memory once this many file entries have accumulated.
const MANIFEST_FLUSH_EVERY: usize = 150;
/// Emit a progress event at most every this many completed downloads.
const PROGRESS_EMIT_EVERY: usize = 25;
/// Rough average on-disk size of one cached emote that is not 7TV's, used only
/// to show an estimated total in the UI before anything is downloaded.
const AVG_EMOTE_BYTES: u64 = 10 * 1024;
/// Disk-cache lifetime for prefetched files (matches the app's default).
const EXPIRY_DAYS: u32 = 7;

const EVENT_PROGRESS: &str = "emote-prefetch-progress";
const EVENT_COMPLETE: &str = "emote-prefetch-complete";

/// Snapshot of the prefetch job, sent to the UI on every progress event and
/// returned by the status command so a reopened panel re-syncs.
#[derive(Debug, Clone, Serialize)]
pub struct PrefetchProgress {
    /// "idle" | "scanning" | "planned" | "downloading" | "complete" | "cancelled"
    pub phase: String,
    pub channels_total: usize,
    pub channels_done: usize,
    pub current_channel: Option<String>,
    /// Unique emotes discovered across all follows (deduped by cache key).
    pub total_emotes: usize,
    pub already_cached: usize,
    pub to_download: usize,
    pub downloaded: usize,
    pub failed: usize,
    /// Rough byte estimate for the to-download set (`estimated_bytes` per emote).
    pub estimated_bytes: u64,
    /// True if 7TV's API was unavailable, so the counts omit most 7TV emotes.
    pub seventv_unavailable: bool,
    /// Human-readable heads-up shown in the UI when the scan is incomplete.
    pub warning: Option<String>,
}

impl Default for PrefetchProgress {
    fn default() -> Self {
        Self {
            phase: "idle".to_string(),
            channels_total: 0,
            channels_done: 0,
            current_channel: None,
            total_emotes: 0,
            already_cached: 0,
            to_download: 0,
            downloaded: 0,
            failed: 0,
            estimated_bytes: 0,
            seventv_unavailable: false,
            warning: None,
        }
    }
}

/// One emote to cache: `key` is the cache id (what we pass to the cache so the
/// manifest key matches the frontend's lookup) and `url` is where to fetch it.
#[derive(Debug, Clone)]
struct PrefetchItem {
    key: String,
    url: String,
}

/// An emote found by the scan: where to fetch it and roughly how large it is.
struct Discovered {
    url: String,
    bytes: u64,
}

/// What pressing Start leads to.
#[derive(Debug)]
enum Start {
    /// A scan or a download is already running.
    Busy,
    /// There is no list to download, so the job is back to idle and the UI asks
    /// for a scan, as it does when it is first opened.
    NeedsScan,
    Download(Vec<PrefetchItem>),
}

/// Takes the scanned list out of `plan` and moves `progress` to downloading.
/// The list is used once: a second Start finds it gone.
fn begin_download(progress: &mut PrefetchProgress, plan: &mut Vec<PrefetchItem>) -> Start {
    if progress.phase == "scanning" || progress.phase == "downloading" {
        return Start::Busy;
    }
    let items = std::mem::take(plan);
    if items.is_empty() {
        *progress = PrefetchProgress::default();
        return Start::NeedsScan;
    }
    progress.phase = "downloading".to_string();
    progress.downloaded = 0;
    progress.failed = 0;
    progress.current_channel = None;
    Start::Download(items)
}

pub struct EmotePrefetchService {
    emote_service: Arc<RwLock<EmoteService>>,
    progress: Arc<RwLock<PrefetchProgress>>,
    plan: Arc<RwLock<Vec<PrefetchItem>>>,
    cancel: Arc<RwLock<bool>>,
}

impl EmotePrefetchService {
    pub fn new(emote_service: Arc<RwLock<EmoteService>>) -> Self {
        Self {
            emote_service,
            progress: Arc::new(RwLock::new(PrefetchProgress::default())),
            plan: Arc::new(RwLock::new(Vec::new())),
            cancel: Arc::new(RwLock::new(false)),
        }
    }

    pub async fn get_progress(&self) -> PrefetchProgress {
        self.progress.read().await.clone()
    }

    /// Request cancellation of the current scan/download. The running loop exits
    /// at its next checkpoint and emits a final "cancelled" event.
    pub async fn stop(&self) {
        *self.cancel.write().await = true;
    }

    /// Phase 1: scan all follows and compute the to-download list. Spawns a
    /// background task and returns immediately; progress arrives via events.
    pub async fn plan(&self, app_handle: AppHandle, tier: String) {
        {
            let p = self.progress.read().await;
            if p.phase == "scanning" || p.phase == "downloading" {
                return; // already busy
            }
        }
        *self.cancel.write().await = false;
        {
            let mut p = self.progress.write().await;
            *p = PrefetchProgress::default();
            p.phase = "scanning".to_string();
        }
        self.plan.write().await.clear();

        let emote_service = self.emote_service.clone();
        let progress = self.progress.clone();
        let plan = self.plan.clone();
        let cancel = self.cancel.clone();

        tokio::spawn(async move {
            run_plan(emote_service, progress, plan, cancel, app_handle, tier).await;
        });
    }

    /// Phase 2: download the stashed to-download list, which the download then
    /// owns and frees as it goes. Spawns a background task and returns
    /// immediately; progress arrives via events. Without a list (none scanned
    /// yet, or the last one already used) the job goes back to idle.
    pub async fn start(&self, app_handle: AppHandle) {
        let started = {
            let mut progress = self.progress.write().await;
            let mut plan = self.plan.write().await;
            begin_download(&mut progress, &mut plan)
        };
        let items = match started {
            Start::Busy => return,
            Start::NeedsScan => {
                emit_progress(&self.progress, &app_handle).await;
                return;
            }
            Start::Download(items) => items,
        };
        *self.cancel.write().await = false;

        let progress = self.progress.clone();
        let cancel = self.cancel.clone();

        tokio::spawn(async move {
            run_downloads(items, progress, cancel, app_handle).await;
        });
    }
}

/// Map an emote to the (cache-key, url) pair the frontend would use, so a
/// prefetched file lands under exactly the key the picker looks up. 7TV is
/// per-DPI-tiered (`id@tier`, tier url); every other provider keys by bare id at
/// its canonical url. Mirrors `emoteCacheKey` / `sevenTvTierUrl` in
/// services/emoteService.ts.
fn emote_cache_target(emote: &Emote, tier: &str) -> (String, String) {
    let key = emote_cache_key(&emote.provider, &emote.id, tier);
    match emote.provider {
        EmoteProvider::SevenTV => (key, format!("https://cdn.7tv.app/emote/{}/{}.webp", emote.id, tier)),
        _ => (key, emote.url.clone()),
    }
}

/// The 4x copy a 7TV emote's hover preview draws, as (cache-key, url), under the
/// same `id@4x` key `getCachedEmoteUrl(id, '7tv', '4x')` reads. Other providers'
/// previews use their single canonical file, which the chat-size entry covers.
fn emote_preview_target(emote: &Emote) -> Option<(String, String)> {
    matches!(emote.provider, EmoteProvider::SevenTV).then(|| {
        (
            emote_cache_key(&emote.provider, &emote.id, "4x"),
            format!("https://cdn.7tv.app/emote/{}/4x.webp", emote.id),
        )
    })
}

/// Rough size of an emote's file at `tier`. 7TV's are averages measured over its
/// WebP files (3x is in between); an emote 7TV does not mark counts as animated,
/// so the estimate errs high.
fn estimated_bytes(emote: &Emote, tier: &str) -> u64 {
    if !matches!(emote.provider, EmoteProvider::SevenTV) {
        return AVG_EMOTE_BYTES;
    }
    let still = emote.animated == Some(false);
    match (tier, still) {
        ("1x", true) => 1_850,
        ("2x", true) => 5_300,
        ("3x", true) => 9_800,
        (_, true) => 15_150,
        ("1x", false) => 62 * 1024,
        ("2x", false) => 148 * 1024,
        ("3x", false) => 240 * 1024,
        (_, false) => 343 * 1024,
    }
}

/// The disk-cache id of one emote. 7TV files are per size tier; the others are
/// provider-namespaced so a Twitch and an FFZ emote that share a numeric id
/// can't collide. Must match emoteCacheKey() in services/emoteService.ts.
pub(crate) fn emote_cache_key(provider: &EmoteProvider, id: &str, tier: &str) -> String {
    match provider {
        EmoteProvider::SevenTV => format!("{}@{}", id, tier),
        EmoteProvider::Twitch => format!("twitch-{}", id),
        EmoteProvider::BTTV => format!("bttv-{}@2x", id),
        EmoteProvider::FFZ => format!("ffz-{}", id),
        EmoteProvider::Kick => format!("kick-{}", id),
    }
}

fn set_emotes(set: &EmoteSet) -> impl Iterator<Item = &Emote> {
    set.twitch
        .iter()
        .chain(set.bttv.iter())
        .chain(set.seven_tv.iter())
        .chain(set.ffz.iter())
        .chain(set.kick.iter())
}

async fn emit_progress(progress: &Arc<RwLock<PrefetchProgress>>, app_handle: &AppHandle) {
    let snapshot = progress.read().await.clone();
    let _ = app_handle.emit(EVENT_PROGRESS, &snapshot);
}

async fn run_plan(
    emote_service: Arc<RwLock<EmoteService>>,
    progress: Arc<RwLock<PrefetchProgress>>,
    plan: Arc<RwLock<Vec<PrefetchItem>>>,
    cancel: Arc<RwLock<bool>>,
    app_handle: AppHandle,
    tier: String,
) {
    // Auth token for user-specific Twitch emotes (sub/follower/bits). Optional —
    // without it we still get globals + third-party sets.
    let token = TwitchService::get_token().await.ok();

    // Probe 7TV up front so the count can be honestly flagged as incomplete when
    // 7TV's API is down (it lists each channel's emotes; without it most of a
    // channel's set is invisible). Going through the probe also trips the circuit
    // breaker, so the scan that follows fails fast on 7TV instead of grinding.
    let seventv_ok_at_start = emote_service.read().await.seventv_api_healthy().await;
    if !seventv_ok_at_start {
        {
            let mut p = progress.write().await;
            p.seventv_unavailable = true;
            p.warning = Some(
                "7TV's API is unavailable right now, so 7TV emotes can't be scanned. This count will be incomplete — re-scan when 7TV recovers.".to_string(),
            );
        }
        emit_progress(&progress, &app_handle).await;
    }

    // Drain the full followed-channels list (live or offline).
    let mut channels: Vec<(String, String)> = Vec::new();
    let mut cursor: Option<String> = None;
    loop {
        match TwitchService::get_all_followed_channels(100, cursor.clone()).await {
            Ok((page, next)) => {
                for s in page {
                    if !s.user_login.is_empty() && !s.user_id.is_empty() {
                        channels.push((s.user_login, s.user_id));
                    }
                }
                match next {
                    Some(c) => cursor = Some(c),
                    None => break,
                }
            }
            Err(e) => {
                warn!("[EmotePrefetch] Failed to fetch followed channels: {}", e);
                break;
            }
        }
        if *cancel.read().await {
            break;
        }
    }

    {
        let mut p = progress.write().await;
        p.channels_total = channels.len();
    }
    emit_progress(&progress, &app_handle).await;

    // Discovered emotes deduped by cache key.
    let mut discovered: HashMap<String, Discovered> = HashMap::new();
    // 7TV hover previews (4x), kept apart so `total_emotes` still counts emotes.
    let mut previews: HashMap<String, Discovered> = HashMap::new();

    let mut iter = channels.into_iter();
    let mut join_set: JoinSet<(String, String, anyhow::Result<(EmoteSet, bool)>)> = JoinSet::new();
    let mut any_seventv_channel_failed = false;

    // Prime the scan pool.
    for _ in 0..SCAN_CONCURRENCY {
        if let Some((login, id)) = iter.next() {
            spawn_scan(&mut join_set, &emote_service, login, id, token.clone());
        } else {
            break;
        }
    }

    while let Some(joined) = join_set.join_next().await {
        if let Ok((login, id, result)) = joined {
            match result {
                Ok((set, seven_tv_ok)) => {
                    // Persist this channel's dictionary disk-first only when
                    // 7TV actually answered cleanly; a failed 7TV channel fetch
                    // produces a globals-only set that would otherwise stick as
                    // the first-written disk copy (SN-576).
                    if seven_tv_ok && !seventv_circuit_open() {
                        crate::services::emote_set_cache::save(&id, &set);
                    } else if !seven_tv_ok {
                        any_seventv_channel_failed = true;
                    }
                    for emote in set_emotes(&set) {
                        let (key, url) = emote_cache_target(emote, &tier);
                        discovered
                            .entry(key)
                            .or_insert_with(|| Discovered { url, bytes: estimated_bytes(emote, &tier) });
                        if let Some((key, url)) = emote_preview_target(emote) {
                            previews
                                .entry(key)
                                .or_insert_with(|| Discovered { url, bytes: estimated_bytes(emote, "4x") });
                        }
                    }
                }
                Err(e) => {
                    warn!("[EmotePrefetch] emote fetch failed for {}: {}", login, e);
                }
            }
            {
                let mut p = progress.write().await;
                p.channels_done += 1;
                p.current_channel = Some(login);
                p.total_emotes = discovered.len();
            }
            emit_progress(&progress, &app_handle).await;
        }

        if *cancel.read().await {
            join_set.abort_all();
            let mut p = progress.write().await;
            p.phase = "cancelled".to_string();
            p.current_channel = None;
            drop(p);
            emit_progress(&progress, &app_handle).await;
            return;
        }

        // Refill.
        if let Some((login, id)) = iter.next() {
            spawn_scan(&mut join_set, &emote_service, login, id, token.clone());
        }
    }

    // Diff against what is already on disk. Asking by key marks those files as
    // used today, so the store's limit spends itself on other emotes first. The
    // first question about the emote type reads its folder, so it runs on the
    // blocking pool.
    let keys: Vec<String> = discovered.keys().chain(previews.keys()).cloned().collect();
    let cached = tauri::async_runtime::spawn_blocking(move || cached_file_paths(CacheType::Emote, &keys))
        .await
        .unwrap_or_default();

    let mut to_download: Vec<PrefetchItem> = Vec::new();
    let mut already_cached = 0usize;
    let mut download_bytes = 0u64;
    for (key, found) in discovered.iter() {
        if cached.contains_key(key) {
            already_cached += 1;
        } else {
            download_bytes += found.bytes;
            to_download.push(PrefetchItem {
                key: key.clone(),
                url: found.url.clone(),
            });
        }
    }

    // Then the hover previews (skipped where the chat-size file already is 4x).
    for (key, found) in previews.iter() {
        if !discovered.contains_key(key) && !cached.contains_key(key) {
            download_bytes += found.bytes;
            to_download.push(PrefetchItem {
                key: key.clone(),
                url: found.url.clone(),
            });
        }
    }

    let to_download_count = to_download.len();
    *plan.write().await = to_download;

    // 7TV counts as failed if the up-front probe failed, the circuit opened
    // mid-scan, or any individual channel failed its 7TV fetch.
    let seventv_failed = !seventv_ok_at_start || seventv_circuit_open() || any_seventv_channel_failed;
    {
        let mut p = progress.write().await;
        p.phase = "planned".to_string();
        p.current_channel = None;
        p.total_emotes = discovered.len();
        p.already_cached = already_cached;
        p.to_download = to_download_count;
        p.estimated_bytes = download_bytes;
        p.seventv_unavailable = seventv_failed;
        if seventv_failed && p.warning.is_none() {
            p.warning = Some(
                "7TV's API errored during the scan, so some 7TV emotes may be missing. Re-scan when 7TV is stable.".to_string(),
            );
        }
    }
    debug!(
        "[EmotePrefetch] Plan ready: {} unique emotes, {} already cached, {} to download",
        discovered.len(),
        already_cached,
        to_download_count
    );
    emit_progress(&progress, &app_handle).await;
}

fn spawn_scan(
    join_set: &mut JoinSet<(String, String, anyhow::Result<(EmoteSet, bool)>)>,
    emote_service: &Arc<RwLock<EmoteService>>,
    login: String,
    id: String,
    token: Option<String>,
) {
    let es = emote_service.clone();
    join_set.spawn(async move {
        let guard = es.read().await;
        let result = guard
            // Prefetch runs over Twitch logins only.
            .fetch_channel_emotes_checked(Some(login.clone()), Some(id.clone()), token, None)
            .await;
        (login, id, result)
    });
}

/// Stores `entries` in the manifest, then tells the windows about the ones that
/// were stored. A refused entry (its file is not on disk) is not announced, and
/// neither is any entry when the store failed.
async fn save_then_announce(app_handle: &AppHandle, entries: Vec<UniversalCacheEntry>) {
    let refused = match save_cached_items_batch(entries.clone()).await {
        Ok(refused) => refused,
        Err(e) => {
            debug!("[EmotePrefetch] Could not store {} cached emotes: {e}", entries.len());
            return;
        }
    };
    if refused.is_empty() {
        announce_entries(app_handle, AssetKind::Emote, &entries);
    } else {
        let stored: Vec<UniversalCacheEntry> = entries.into_iter().filter(|e| !refused.contains(&e.id)).collect();
        announce_entries(app_handle, AssetKind::Emote, &stored);
    }
}

async fn download_with_retry(item: PrefetchItem) -> anyhow::Result<UniversalCacheEntry> {
    match download_file_to_disk(CacheType::Emote, item.key.clone(), item.url.clone(), EXPIRY_DAYS).await {
        Ok(entry) => Ok(entry),
        Err(first_err) => {
            tokio::time::sleep(std::time::Duration::from_millis(250)).await;
            match download_file_to_disk(CacheType::Emote, item.key.clone(), item.url.clone(), EXPIRY_DAYS).await {
                Ok(entry) => Ok(entry),
                Err(_) => {
                    // Some 7TV emotes only exist in .avif on cdn.7tv.app; try
                    // .avif before giving up on the emote (SN-576).
                    if let Some(avif_url) = item
                        .url
                        .starts_with("https://cdn.7tv.app/")
                        .then(|| item.url.strip_suffix(".webp"))
                        .flatten()
                        .map(|stem| format!("{stem}.avif"))
                    {
                        if let Ok(entry) =
                            download_file_to_disk(CacheType::Emote, item.key, avif_url, EXPIRY_DAYS).await
                        {
                            return Ok(entry);
                        }
                    }
                    Err(first_err)
                }
            }
        }
    }
}

fn user_friendly_download_warning(err: &anyhow::Error) -> &'static str {
    let msg = format!("{err:#}").to_ascii_lowercase();
    if msg.contains("permission")
        || msg.contains("read-only")
        || msg.contains("no space")
        || msg.contains("disk")
        || msg.contains("lock")
        || msg.contains("create")
        || msg.contains("write")
        || msg.contains("rename")
    {
        "Could not save emotes to device storage. Check free space and storage permissions."
    } else {
        "Could not reach the emote servers. Check your connection and try again."
    }
}

async fn run_downloads(
    items: Vec<PrefetchItem>,
    progress: Arc<RwLock<PrefetchProgress>>,
    cancel: Arc<RwLock<bool>>,
    app_handle: AppHandle,
) {
    let mut iter = items.into_iter();
    let mut join_set: JoinSet<anyhow::Result<UniversalCacheEntry>> = JoinSet::new();
    let mut buffer: Vec<UniversalCacheEntry> = Vec::new();
    let mut since_emit = 0usize;
    let mut logged_failures = 0u32;
    let mut consecutive_failed = 0u32;

    // Prime the download pool.
    for _ in 0..DOWNLOAD_CONCURRENCY {
        if let Some(item) = iter.next() {
            join_set.spawn(download_with_retry(item));
        } else {
            break;
        }
    }

    while let Some(joined) = join_set.join_next().await {
        let mut warning_changed = false;
        match joined {
            Ok(Ok(entry)) => {
                buffer.push(entry);
                consecutive_failed = 0;
                let mut p = progress.write().await;
                p.downloaded += 1;
                if p.warning.is_some() {
                    p.warning = None;
                    warning_changed = true;
                }
            }
            Ok(Err(err)) => {
                if logged_failures < 5 {
                    logged_failures += 1;
                    warn!("[EmotePrefetch] emote download failed: {err:#}");
                }
                consecutive_failed += 1;
                let mut p = progress.write().await;
                p.failed += 1;
                if consecutive_failed >= 5 {
                    let next_warning = user_friendly_download_warning(&err).to_string();
                    if p.warning.as_deref() != Some(next_warning.as_str()) {
                        p.warning = Some(next_warning);
                        warning_changed = true;
                    }
                }
            }
            Err(err) => {
                if logged_failures < 5 {
                    logged_failures += 1;
                    warn!("[EmotePrefetch] download task panicked/cancelled: {err}");
                }
                consecutive_failed += 1;
                progress.write().await.failed += 1;
            }
        }

        if buffer.len() >= MANIFEST_FLUSH_EVERY {
            let batch = std::mem::take(&mut buffer);
            save_then_announce(&app_handle, batch).await;
            let _ = tokio::task::spawn_blocking(flush_manifest_now).await;
        }

        since_emit += 1;
        if warning_changed || since_emit >= PROGRESS_EMIT_EVERY {
            since_emit = 0;
            emit_progress(&progress, &app_handle).await;
        }

        if *cancel.read().await {
            join_set.abort_all();
            break;
        }

        if let Some(item) = iter.next() {
            join_set.spawn(download_with_retry(item));
        }
    }

    // Nothing more is fetched, so what a cancelled run left of the list goes now.
    drop(iter);

    // Persist whatever is left and flush the manifest to disk immediately so a
    // mobile OS kill before the 5-minute debounce cannot discard cached emotes (SN-854).
    if !buffer.is_empty() {
        save_then_announce(&app_handle, buffer).await;
    }
    let _ = tokio::task::spawn_blocking(flush_manifest_now).await;

    let cancelled = *cancel.read().await;
    {
        let mut p = progress.write().await;
        p.phase = if cancelled {
            "cancelled".to_string()
        } else {
            "complete".to_string()
        };
        p.current_channel = None;
    }
    emit_progress(&progress, &app_handle).await;
    let final_snapshot = progress.read().await.clone();
    let _ = app_handle.emit(EVENT_COMPLETE, &final_snapshot);
}

#[cfg(test)]
mod tests {
    use super::*;

    fn items(count: usize) -> Vec<PrefetchItem> {
        (0..count).map(|i| PrefetchItem { key: format!("e{i}@1x"), url: format!("https://cdn/{i}") }).collect()
    }

    fn progress(phase: &str) -> PrefetchProgress {
        PrefetchProgress { phase: phase.to_string(), total_emotes: 9, downloaded: 4, failed: 1, ..Default::default() }
    }

    fn emote(provider: &str, animated: Option<bool>) -> Emote {
        let mut emote: Emote = serde_json::from_value(serde_json::json!({
            "id": "01FMDRJGJ00001FS6N1BY0TQNG",
            "name": "x",
            "url": "https://cdn.example/x",
            "provider": provider,
        }))
        .unwrap();
        emote.animated = animated;
        emote
    }

    #[test]
    fn a_download_takes_the_list_and_a_second_start_asks_for_a_scan() {
        let mut plan = items(3);
        let mut p = progress("planned");
        let Start::Download(taken) = begin_download(&mut p, &mut plan) else {
            panic!("a scanned list downloads");
        };
        assert_eq!(taken.len(), 3);
        assert_eq!((plan.len(), plan.capacity()), (0, 0), "the list is not kept beside the download");
        assert_eq!((p.phase.as_str(), p.downloaded, p.failed), ("downloading", 0, 0));

        assert!(matches!(begin_download(&mut p, &mut plan), Start::Busy));
        assert_eq!(p.phase, "downloading", "a running download is left alone");

        for done in ["complete", "cancelled"] {
            let mut p = progress(done);
            assert!(matches!(begin_download(&mut p, &mut plan), Start::NeedsScan), "{done}");
            assert_eq!((p.phase.as_str(), p.total_emotes), ("idle", 0), "{done}: as on first open");
        }
    }

    #[test]
    fn a_start_during_a_scan_changes_nothing() {
        let mut plan = Vec::new();
        let mut p = progress("scanning");
        assert!(matches!(begin_download(&mut p, &mut plan), Start::Busy));
        assert_eq!(p.phase, "scanning");
    }

    #[test]
    fn seventv_files_are_fetched_as_webp() {
        let seventv = emote("7tv", Some(true));
        let (key, url) = emote_cache_target(&seventv, "2x");
        assert_eq!(key, "01FMDRJGJ00001FS6N1BY0TQNG@2x");
        assert_eq!(url, "https://cdn.7tv.app/emote/01FMDRJGJ00001FS6N1BY0TQNG/2x.webp");
        let (_, preview) = emote_preview_target(&seventv).unwrap();
        assert_eq!(preview, "https://cdn.7tv.app/emote/01FMDRJGJ00001FS6N1BY0TQNG/4x.webp");
    }

    #[test]
    fn the_size_estimate_follows_the_tier_and_the_animation() {
        assert_eq!(estimated_bytes(&emote("7tv", Some(true)), "1x"), 62 * 1024);
        assert_eq!(estimated_bytes(&emote("7tv", Some(true)), "4x"), 343 * 1024);
        assert_eq!(estimated_bytes(&emote("7tv", Some(false)), "2x"), 5_300);
        assert_eq!(estimated_bytes(&emote("7tv", None), "2x"), 148 * 1024);
        assert_eq!(estimated_bytes(&emote("bttv", Some(true)), "1x"), AVG_EMOTE_BYTES);
    }
}
