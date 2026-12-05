//! Twitch Recap commands: the story, the shelf of years, the Home card's close
//! button, and sharing.
//!
//! Sharing works on the primary account's kept story, never on URLs a shell
//! sends. The picture is Twitch's own share image when the story has one (the
//! viewer can also pick ours), downloaded over https only, from a URL the
//! kept story holds, capped at 10 MB while it streams, within 15 s; a 403 or
//! 404 (Twitch's image links expire) refreshes the story once and tries again.
//! Ours is drawn once per account and year and kept (`share_image::Kept`):
//! `recap_share_preview` hands the share card that PNG, and a share of ours
//! sends the same bytes.
//!
//! A share is done when its action returned: the desktop clipboard or file
//! write succeeded, Android saved to Downloads or opened the share sheet, the
//! iPhone sheet was asked for, or the link was copied. Only then is Twitch told
//! (the Recap emote grant), in the background.

use std::path::{Path, PathBuf};
use std::pin::Pin;
use std::sync::Arc;
use std::time::Duration;

use futures::{Stream, StreamExt};
use image::RgbaImage;
use log::warn;
use once_cell::sync::Lazy;
use serde::{Deserialize, Serialize};

use crate::rt::AppHandle;
use crate::services::account_store::AccountStore;
use crate::services::recap_share_image::{self as share_image, Drawn, Kept, PictureKind, Purpose};
use crate::services::{recap_collection, recap_hours_math, recap_memes, recap_streamnook};
use crate::services::twitch_recap::RecapShelfYear;
use crate::services::twitch_recap_story::{self as story, RecapStoryAnswer};

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum ShareImage {
    /// Twitch's own share image (ours when Twitch has none).
    Twitch,
    /// The Twitch Recap picture StreamNook draws.
    Ours,
    /// StreamNook's own picture: its hours, the haul, the meme verdict.
    Streamnook,
    /// The two together.
    Both,
}

impl ShareImage {
    fn kind(self) -> PictureKind {
        match self {
            ShareImage::Streamnook => PictureKind::StreamNook,
            ShareImage::Both => PictureKind::Both,
            ShareImage::Twitch | ShareImage::Ours => PictureKind::Twitch,
        }
    }
}

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum ShareAction {
    Copy,
    Save,
    Share,
    Link,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct ShareOutcome {
    pub result: ShareResult,
    pub path: Option<String>,
}

/// The share card's preview of our picture.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct SharePreview {
    /// `data:image/png;base64,...`: the very PNG a share of ours sends.
    pub data_url: String,
}

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum ShareResult {
    Copied,
    Saved,
    Shared,
    LinkCopied,
}

const NOT_SIGNED_IN: &str = "Sign in to Twitch to share your Recap.";
const NOT_READY: &str = "Your Recap is not ready to share yet.";
const COPY_DESKTOP_ONLY: &str = "Copy image works on desktop. Use Share here.";
const SHARE_PHONE_ONLY: &str = "Share opens on phones. Use Copy image or Save image here.";
const DRAW_FAILED: &str = "Could not draw your Recap image. Try again.";
const COPY_FAILED: &str = "Could not copy the image.";
const SAVE_FAILED: &str = "Could not save the image.";
const LINK_FAILED: &str = "Could not copy the link.";
const DOWNLOAD_FAILED: &str = "Could not get Twitch's Recap image. Try again.";
const NO_STREAMNOOK: &str = "StreamNook's stats are on your newest Recap.";

/// Twitch's share image may be no larger than this.
const MAX_IMAGE_BYTES: usize = 10 * 1024 * 1024;
/// The whole download of Twitch's share image.
const TWITCH_IMAGE_TIMEOUT: Duration = Duration::from_secs(15);
/// The longest wait for the answer or for its next piece.
const DOWNLOAD_IDLE: Duration = Duration::from_secs(5);

// ── Commands ───────────────────────────────────────────────────────────────

/// The primary account's Recap story for `year`. Never `Err` in practice:
/// failures are `Failed`.
#[tauri::command]
pub async fn recap_story(
    app: AppHandle,
    year: i32,
    refresh: bool,
) -> Result<RecapStoryAnswer, String> {
    let mut answer = story::answer(&app, year, refresh).await;
    // StreamNook's own part rides on the newest year's story only (its counts
    // are all time, not that year's).
    if let RecapStoryAnswer::Ready { story } = &mut answer {
        if let Some(account) = AccountStore::primary() {
            // The badges and paints new in the year are dated by their release,
            // so every year's story has its own; StreamNook's part (and the
            // meme page with it) rides on the newest year's only.
            let newest = recap_streamnook::rides_on(story.year, &story.years);
            let (collection, part, memes) = tokio::join!(
                recap_collection::for_account(&app, &account.user_id, story.year),
                async {
                    if newest {
                        recap_streamnook::for_member(&account.user_id, &account.login).await
                    } else {
                        None
                    }
                },
                async {
                    if newest {
                        recap_memes::for_member(&account.user_id).await
                    } else {
                        None
                    }
                },
            );
            story.collection = collection;
            story.memes = memes.filter(|_| part.is_some());
            story.streamnook = part;
            // The year's hours as days, movies and flights, with a line about them.
            if let Some(cached) = story::cached_story(&account.user_id, story.year) {
                story.hours_math = recap_hours_math::build_now(cached.hours);
            }
        }
        story.decor = recap_hours_math::decor();
    }
    Ok(answer)
}

/// The Recap shelf: every year of the primary account's Recap the story can
/// open, newest first, any day of the year. Empty when signed out.
#[tauri::command]
pub async fn recap_shelf() -> Result<Vec<RecapShelfYear>, String> {
    Ok(AccountStore::primary()
        .map(|account| crate::services::twitch_recap::shelf(&account.user_id))
        .unwrap_or_default())
}

/// Closes (`true`) or reopens (`false`) the Recap card on Following for `year`.
#[tauri::command]
pub async fn set_recap_home_card_dismissed(
    _app: AppHandle,
    year: i32,
    dismissed: bool,
) -> Result<(), String> {
    let account = AccountStore::primary().ok_or_else(|| "Sign in to Twitch first.".to_string())?;
    // Saves at once and tells the Home snapshot itself.
    crate::services::twitch_recap::set_dismissed(&account.user_id, year, dismissed)
}

/// Shares the primary account's Recap for `year`. The `Err` is a short
/// sentence drawn on the pressed button.
#[tauri::command]
pub async fn recap_share(
    app: AppHandle,
    year: i32,
    image: ShareImage,
    action: ShareAction,
) -> Result<ShareOutcome, String> {
    if let Some(words) = refused(action, cfg!(desktop)) {
        return Err(words.to_string());
    }
    let account = AccountStore::primary().ok_or_else(|| NOT_SIGNED_IN.to_string())?;
    // At the press: the viewer's ask is stamped and the integrity token starts
    // beside the download or render [R2-M4, T3-4].
    let grant = story::GrantPress::start(&app, year, &account.user_id);
    let outcome = perform(&app, &account.user_id, year, image, action).await?;
    if let Some(press) = grant {
        story::spawn_grant(app.clone(), press);
    }
    Ok(outcome)
}

/// A picture StreamNook draws for `year` (`image`: ours, the default, or
/// StreamNook's, or both), for the share card to show: the PNG a share of it
/// sends, drawn once and kept. The `Err` is a short sentence.
#[tauri::command]
pub async fn recap_share_preview(
    app: AppHandle,
    year: i32,
    image: Option<ShareImage>,
) -> Result<SharePreview, String> {
    let account = AccountStore::primary().ok_or_else(|| NOT_SIGNED_IN.to_string())?;
    let cached = kept_story(&app, &account.user_id, year).await?;
    let kind = image.unwrap_or(ShareImage::Ours).kind();
    let drawn = render_ours(&app, &account.user_id, year, &cached, kind, Purpose::Preview).await?;
    Ok(SharePreview {
        data_url: drawn.data_url(),
    })
}

/// Actions a platform has no way to do, refused before any work.
fn refused(action: ShareAction, desktop: bool) -> Option<&'static str> {
    match (action, desktop) {
        (ShareAction::Copy, false) => Some(COPY_DESKTOP_ONLY),
        (ShareAction::Share, true) => Some(SHARE_PHONE_ONLY),
        _ => None,
    }
}

async fn perform(
    app: &AppHandle,
    account: &str,
    year: i32,
    image: ShareImage,
    action: ShareAction,
) -> Result<ShareOutcome, String> {
    let picture = match action {
        ShareAction::Link => {
            copy_link(app, story::SHARE_LINK)?;
            return Ok(ShareOutcome {
                result: ShareResult::LinkCopied,
                path: None,
            });
        }
        _ => picture(app, account, year, image).await?,
    };
    match action {
        ShareAction::Copy => {
            copy_image(app, &picture)?;
            Ok(ShareOutcome {
                result: ShareResult::Copied,
                path: None,
            })
        }
        ShareAction::Save => save(app, year, &picture),
        _ => share(app, year, &picture),
    }
}

// ── The picture ────────────────────────────────────────────────────────────

/// A share picture: Twitch's file as downloaded, or ours as drawn and kept.
enum Picture {
    Twitch(Vec<u8>),
    Ours(Arc<Drawn>),
}

impl Picture {
    /// The file to save or share: bytes, extension, mime type. Ours is the
    /// kept PNG the share card previews, never drawn again here.
    fn file(&self) -> Result<(Vec<u8>, &'static str, &'static str), String> {
        match self {
            Picture::Twitch(bytes) => {
                let (ext, mime) = file_kind(bytes).ok_or_else(|| DOWNLOAD_FAILED.to_string())?;
                Ok((bytes.clone(), ext, mime))
            }
            Picture::Ours(drawn) => Ok((drawn.png.clone(), "png", "image/png")),
        }
    }

    /// The pixels, for the clipboard.
    #[cfg_attr(mobile, allow(dead_code))]
    fn rgba(&self) -> Result<Arc<RgbaImage>, String> {
        match self {
            Picture::Twitch(bytes) => share_image::decode_limited(bytes)
                .map(|img| Arc::new(img.to_rgba8()))
                .ok_or_else(|| DOWNLOAD_FAILED.to_string()),
            Picture::Ours(drawn) => image::load_from_memory_with_format(&drawn.png, image::ImageFormat::Png)
                .map(|img| Arc::new(img.to_rgba8()))
                .map_err(|_| DRAW_FAILED.to_string()),
        }
    }
}

fn file_kind(bytes: &[u8]) -> Option<(&'static str, &'static str)> {
    match image::guess_format(bytes).ok()? {
        image::ImageFormat::Png => Some(("png", "image/png")),
        image::ImageFormat::Jpeg => Some(("jpg", "image/jpeg")),
        image::ImageFormat::WebP => Some(("webp", "image/webp")),
        image::ImageFormat::Gif => Some(("gif", "image/gif")),
        _ => None,
    }
}

/// Twitch's share images of a kept story, in the story's order (summary first).
fn twitch_urls(cached: &story::CachedStory) -> Vec<String> {
    cached
        .story
        .share
        .twitch_images
        .iter()
        .map(|i| i.url.clone())
        .collect()
}

/// The kept story for (account, year), asking for it when none is kept.
async fn kept_story(app: &AppHandle, account: &str, year: i32) -> Result<story::CachedStory, String> {
    match story::cached_story(account, year) {
        Some(cached) => Ok(cached),
        None => match story::answer(app, year, false).await {
            RecapStoryAnswer::Ready { .. } => {
                story::cached_story(account, year).ok_or_else(|| NOT_READY.to_string())
            }
            _ => Err(NOT_READY.to_string()),
        },
    }
}

async fn picture(
    app: &AppHandle,
    account: &str,
    year: i32,
    image: ShareImage,
) -> Result<Picture, String> {
    let cached = kept_story(app, account, year).await?;
    let urls = twitch_urls(&cached);
    // Ours when asked for, or when Twitch has no image for the year.
    if image != ShareImage::Twitch || urls.is_empty() {
        return render_ours(app, account, year, &cached, image.kind(), Purpose::Share)
            .await
            .map(Picture::Ours);
    }
    let app = app.clone();
    let owner = account.to_string();
    let refresh = move || async move {
        story::answer(&app, year, true).await;
        story::cached_story(&owner, year)
            .map(|c| twitch_urls(&c))
            .unwrap_or_default()
    };
    match fetch_with_refresh(&ReqwestFetch, &urls, refresh).await {
        Ok(bytes) => Ok(Picture::Twitch(bytes)),
        Err(e) => {
            warn!("[RecapShare] Twitch's share image: {}", e.words());
            Err(DOWNLOAD_FAILED.to_string())
        }
    }
}

/// Our pictures per (account, year, kind), each drawn once: the preview and
/// every share of it read it (one drawing at a time; a second ask joins it).
static KEPT: Lazy<Kept> = Lazy::new(Kept::new);

async fn render_ours(
    app: &AppHandle,
    account: &str,
    year: i32,
    cached: &story::CachedStory,
    kind: PictureKind,
    purpose: Purpose,
) -> Result<Arc<Drawn>, String> {
    let mut model = share_image::ShareCardModel::from_cached(cached);
    if kind != PictureKind::Twitch {
        model = with_streamnook(app, account, year, cached, model, kind).await?;
    }
    KEPT.get((account.to_string(), year, kind), model, purpose, share_image::render)
        .await
        .map_err(|e| {
            warn!("[RecapShare] {e}");
            DRAW_FAILED.to_string()
        })
}

/// StreamNook's part of a picture, as the story shows it: its hours and stats
/// (the newest year's only), the year's haul and the meme verdict. Each is
/// kept for minutes by its own service, so this rarely asks anyone.
async fn with_streamnook(
    app: &AppHandle,
    account: &str,
    year: i32,
    cached: &story::CachedStory,
    model: share_image::ShareCardModel,
    kind: PictureKind,
) -> Result<share_image::ShareCardModel, String> {
    let years = crate::services::twitch_recap::cached_years(account);
    if !recap_streamnook::rides_on(year, &years) {
        return Err(NO_STREAMNOOK.to_string());
    }
    let (part, collection, memes) = tokio::join!(
        recap_streamnook::for_member(account, &cached.story.login),
        recap_collection::for_account(app, account, year),
        recap_memes::for_member(account),
    );
    let part = part.ok_or_else(|| NO_STREAMNOOK.to_string())?;
    Ok(model.with_streamnook(
        kind,
        share_image::ShareStreamNook::from_recap(&part),
        collection.as_ref().map(share_image::ShareHaul::from_collection),
        memes.as_ref().map(share_image::ShareMemes::from_memes),
    ))
}

// ── Downloading Twitch's image ─────────────────────────────────────────────

#[derive(Clone, Debug, PartialEq)]
pub(crate) enum DownloadError {
    NotHttps,
    NotFromStory,
    Status(u16),
    TooLarge,
    Timeout,
    Network(String),
}

impl DownloadError {
    fn words(&self) -> String {
        match self {
            DownloadError::NotHttps => "not https".into(),
            DownloadError::NotFromStory => "not a URL from the kept story".into(),
            DownloadError::Status(s) => format!("status {s}"),
            DownloadError::TooLarge => "larger than 10 MB".into(),
            DownloadError::Timeout => "took too long".into(),
            DownloadError::Network(e) => e.clone(),
        }
    }
}

type Chunks = Pin<Box<dyn Stream<Item = Result<Vec<u8>, String>> + Send>>;

pub(crate) struct Opened {
    status: u16,
    length: Option<u64>,
    chunks: Chunks,
}

/// Opens a URL. Production is `ReqwestFetch`; tests answer from a fake.
#[async_trait::async_trait]
pub(crate) trait Fetch: Send + Sync {
    async fn open(&self, url: &str) -> Result<Opened, DownloadError>;
}

struct ReqwestFetch;

#[async_trait::async_trait]
impl Fetch for ReqwestFetch {
    async fn open(&self, url: &str) -> Result<Opened, DownloadError> {
        let resp = crate::services::http::client_no_redirect()
            .get(url)
            .send()
            .await
            .map_err(|e| DownloadError::Network(e.to_string()))?;
        let status = resp.status().as_u16();
        let length = resp.content_length();
        let chunks = futures::stream::unfold(Some(resp), |resp| async move {
            let mut resp = resp?;
            match resp.chunk().await {
                Ok(Some(bytes)) => Some((Ok(bytes.to_vec()), Some(resp))),
                Ok(None) => None,
                Err(e) => Some((Err(e.to_string()), None)),
            }
        });
        Ok(Opened {
            status,
            length,
            chunks: Box::pin(chunks),
        })
    }
}

/// One download: https only, a URL the kept story holds, a 2xx answer, never
/// more than `cap` bytes (checked on the length header and while streaming),
/// no wait longer than `idle` for the answer or its next piece.
pub(crate) async fn download(
    fetch: &dyn Fetch,
    url: &str,
    allowed: &[String],
    cap: usize,
    idle: Duration,
) -> Result<Vec<u8>, DownloadError> {
    if !url.starts_with("https://") {
        return Err(DownloadError::NotHttps);
    }
    if !allowed.iter().any(|a| a == url) {
        return Err(DownloadError::NotFromStory);
    }
    let opened = tokio::time::timeout(idle, fetch.open(url))
        .await
        .map_err(|_| DownloadError::Timeout)??;
    if !(200..300).contains(&opened.status) {
        return Err(DownloadError::Status(opened.status));
    }
    if opened.length.is_some_and(|n| n > cap as u64) {
        return Err(DownloadError::TooLarge);
    }
    let mut chunks = opened.chunks;
    let mut body = Vec::new();
    loop {
        match tokio::time::timeout(idle, chunks.next()).await {
            Err(_) => return Err(DownloadError::Timeout),
            Ok(None) => return Ok(body),
            Ok(Some(Err(e))) => return Err(DownloadError::Network(e)),
            Ok(Some(Ok(chunk))) => {
                if body.len() + chunk.len() > cap {
                    return Err(DownloadError::TooLarge);
                }
                body.extend_from_slice(&chunk);
            }
        }
    }
}

/// The download of Twitch's image within its 15 s.
async fn bounded(
    fetch: &dyn Fetch,
    url: &str,
    allowed: &[String],
) -> Result<Vec<u8>, DownloadError> {
    tokio::time::timeout(
        TWITCH_IMAGE_TIMEOUT,
        download(fetch, url, allowed, MAX_IMAGE_BYTES, DOWNLOAD_IDLE),
    )
    .await
    .unwrap_or(Err(DownloadError::Timeout))
}

/// Twitch's first share image; on a 403 or 404 (an expired link) the story is
/// refreshed once (`refresh` gives its new image URLs) and the new first image
/// is tried once [R-M7].
pub(crate) async fn fetch_with_refresh<R, Fut>(
    fetch: &dyn Fetch,
    urls: &[String],
    refresh: R,
) -> Result<Vec<u8>, DownloadError>
where
    R: FnOnce() -> Fut,
    Fut: std::future::Future<Output = Vec<String>>,
{
    let first = urls.first().ok_or(DownloadError::NotFromStory)?;
    match bounded(fetch, first, urls).await {
        Err(DownloadError::Status(403 | 404)) => {
            let fresh = refresh().await;
            let again = fresh.first().ok_or(DownloadError::NotFromStory)?;
            bounded(fetch, again, &fresh).await
        }
        other => other,
    }
}

// ── Platforms ──────────────────────────────────────────────────────────────

#[cfg(desktop)]
fn copy_image(app: &AppHandle, picture: &Picture) -> Result<(), String> {
    use tauri_plugin_clipboard_manager::ClipboardExt;
    let rgba = picture.rgba()?;
    let image = tauri::image::Image::new_owned(rgba.as_raw().clone(), rgba.width(), rgba.height());
    app.clipboard().write_image(&image).map_err(|e| {
        warn!("[RecapShare] clipboard: {e}");
        COPY_FAILED.to_string()
    })
}

#[cfg(mobile)]
fn copy_image(_app: &AppHandle, _picture: &Picture) -> Result<(), String> {
    Err(COPY_DESKTOP_ONLY.to_string())
}

#[cfg(not(target_os = "ios"))]
fn copy_link(app: &AppHandle, link: &str) -> Result<(), String> {
    use tauri_plugin_clipboard_manager::ClipboardExt;
    app.clipboard().write_text(link.to_string()).map_err(|e| {
        warn!("[RecapShare] clipboard: {e}");
        LINK_FAILED.to_string()
    })
}

#[cfg(target_os = "ios")]
fn copy_link(_app: &AppHandle, link: &str) -> Result<(), String> {
    crate::ios_ffi::copy_text(link);
    Ok(())
}

/// `dir/stem.ext`, or `dir/stem (2).ext` and up when that name is taken.
#[cfg_attr(mobile, allow(dead_code))]
fn unique_path(dir: &Path, stem: &str, ext: &str) -> PathBuf {
    let first = dir.join(format!("{stem}.{ext}"));
    if !first.exists() {
        return first;
    }
    (2..1000)
        .map(|n| dir.join(format!("{stem} ({n}).{ext}")))
        .find(|p| !p.exists())
        .unwrap_or(first)
}

fn file_stem(year: i32) -> String {
    format!("twitch-recap-{year}")
}

#[cfg(desktop)]
fn save(app: &AppHandle, year: i32, picture: &Picture) -> Result<ShareOutcome, String> {
    use tauri::Manager;
    let (bytes, ext, _mime) = picture.file()?;
    let dir = app.path().download_dir().map_err(|e| {
        warn!("[RecapShare] no Downloads folder: {e}");
        SAVE_FAILED.to_string()
    })?;
    let path = unique_path(&dir, &file_stem(year), ext);
    std::fs::write(&path, bytes).map_err(|e| {
        warn!("[RecapShare] could not write {}: {e}", path.display());
        SAVE_FAILED.to_string()
    })?;
    Ok(ShareOutcome {
        result: ShareResult::Saved,
        path: Some(path.display().to_string()),
    })
}

#[cfg(desktop)]
fn share(_app: &AppHandle, _year: i32, _picture: &Picture) -> Result<ShareOutcome, String> {
    Err(SHARE_PHONE_ONLY.to_string())
}

/// Writes the picture where the phone's share sheet or Downloads copy reads it.
#[cfg(mobile)]
fn stage_file(app: &AppHandle, name: &str, bytes: &[u8]) -> Result<PathBuf, String> {
    use tauri::Manager;
    let dir = app
        .path()
        .app_cache_dir()
        .map_err(|e| e.to_string())?
        .join("shared-recap");
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let path = dir.join(name);
    std::fs::write(&path, bytes).map_err(|e| e.to_string())?;
    Ok(path)
}

#[cfg(target_os = "android")]
fn save(app: &AppHandle, year: i32, picture: &Picture) -> Result<ShareOutcome, String> {
    let (bytes, ext, mime) = picture.file()?;
    let name = format!("{}.{ext}", file_stem(year));
    let fail = |e: String| {
        warn!("[RecapShare] save: {e}");
        SAVE_FAILED.to_string()
    };
    let path = stage_file(app, &name, &bytes).map_err(fail)?;
    if crate::twitch_login_plugin::save_to_downloads(app, &path, &name, mime).map_err(fail)? {
        return Ok(ShareOutcome {
            result: ShareResult::Saved,
            path: None,
        });
    }
    // Android 9 and older: no Downloads copy without a storage permission.
    crate::twitch_login_plugin::share_file(app, &path, &name, mime).map_err(fail)?;
    Ok(ShareOutcome {
        result: ShareResult::Shared,
        path: None,
    })
}

#[cfg(target_os = "android")]
fn share(app: &AppHandle, year: i32, picture: &Picture) -> Result<ShareOutcome, String> {
    let (bytes, ext, mime) = picture.file()?;
    let name = format!("{}.{ext}", file_stem(year));
    let fail = |e: String| {
        warn!("[RecapShare] share: {e}");
        SAVE_FAILED.to_string()
    };
    let path = stage_file(app, &name, &bytes).map_err(fail)?;
    crate::twitch_login_plugin::share_file(app, &path, &name, mime).map_err(fail)?;
    Ok(ShareOutcome {
        result: ShareResult::Shared,
        path: None,
    })
}

/// The iPhone's sheet has Save Image and Copy; asking for it is the share.
#[cfg(target_os = "ios")]
fn share(app: &AppHandle, year: i32, picture: &Picture) -> Result<ShareOutcome, String> {
    let (bytes, ext, mime) = picture.file()?;
    let name = format!("{}.{ext}", file_stem(year));
    let path = stage_file(app, &name, &bytes).map_err(|e| {
        warn!("[RecapShare] share: {e}");
        SAVE_FAILED.to_string()
    })?;
    crate::ios_ffi::share_file(&path, mime, &name);
    Ok(ShareOutcome {
        result: ShareResult::Shared,
        path: None,
    })
}

#[cfg(target_os = "ios")]
fn save(app: &AppHandle, year: i32, picture: &Picture) -> Result<ShareOutcome, String> {
    share(app, year, picture)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashMap;
    use std::sync::atomic::{AtomicUsize, Ordering};
    use std::sync::Mutex;

    #[test]
    fn copy_is_desktop_only_and_share_is_phone_only() {
        assert_eq!(refused(ShareAction::Copy, false), Some(COPY_DESKTOP_ONLY));
        assert_eq!(refused(ShareAction::Share, true), Some(SHARE_PHONE_ONLY));
        for action in [ShareAction::Save, ShareAction::Link] {
            assert_eq!(refused(action, true), None);
            assert_eq!(refused(action, false), None);
        }
        assert_eq!(refused(ShareAction::Copy, true), None);
        assert_eq!(refused(ShareAction::Share, false), None);
    }

    #[test]
    fn the_wire_shapes_are_snake_case() {
        let out = ShareOutcome {
            result: ShareResult::LinkCopied,
            path: None,
        };
        assert_eq!(
            serde_json::to_string(&out).unwrap(),
            r#"{"result":"link_copied","path":null}"#
        );
        let image: ShareImage = serde_json::from_str(r#""ours""#).unwrap();
        assert_eq!(image, ShareImage::Ours);
        // The shells' words for the three pictures we draw.
        for (word, kind) in [
            ("ours", PictureKind::Twitch),
            ("streamnook", PictureKind::StreamNook),
            ("both", PictureKind::Both),
        ] {
            let image: ShareImage = serde_json::from_str(&format!("\"{word}\"")).unwrap();
            assert_eq!(image.kind(), kind);
        }
        let action: ShareAction = serde_json::from_str(r#""link""#).unwrap();
        assert_eq!(action, ShareAction::Link);
    }

    #[test]
    fn a_taken_file_name_gets_a_number() {
        let dir = std::env::temp_dir().join(format!("sn-recap-share-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        assert_eq!(
            unique_path(&dir, "twitch-recap-2026", "png"),
            dir.join("twitch-recap-2026.png")
        );
        std::fs::write(dir.join("twitch-recap-2026.png"), b"x").unwrap();
        assert_eq!(
            unique_path(&dir, "twitch-recap-2026", "png"),
            dir.join("twitch-recap-2026 (2).png")
        );
        std::fs::write(dir.join("twitch-recap-2026 (2).png"), b"x").unwrap();
        assert_eq!(
            unique_path(&dir, "twitch-recap-2026", "png"),
            dir.join("twitch-recap-2026 (3).png")
        );
        let _ = std::fs::remove_dir_all(&dir);
    }

    fn drawn() -> Arc<Drawn> {
        let mut img = RgbaImage::new(9, 16);
        img.put_pixel(3, 4, image::Rgba([145, 70, 255, 255]));
        Arc::new(Drawn {
            model: share_image::ShareCardModel {
                kind: PictureKind::Twitch,
                sn: None,
                haul: None,
                memes: None,
                year: 2026,
                name: "Viewer".into(),
                login: "viewer".into(),
                avatar_url: None,
                hours: 1,
                days: 1,
                messages: 0,
                channels: Vec::new(),
                category: None,
                emote: None,
            },
            png: share_image::encode_png(&img).unwrap(),
            whole: true,
        })
    }

    /// The file a share of ours sends is the kept PNG the preview shows, and
    /// the clipboard gets that PNG's pixels.
    #[test]
    fn ours_is_shared_as_the_previewed_png() {
        let drawn = drawn();
        let preview = SharePreview {
            data_url: drawn.data_url(),
        };
        let picture = Picture::Ours(drawn.clone());
        let (bytes, ext, mime) = picture.file().unwrap();
        assert_eq!((ext, mime), ("png", "image/png"));
        assert_eq!(bytes, drawn.png);
        use base64::Engine as _;
        let shown = base64::engine::general_purpose::STANDARD
            .decode(preview.data_url.strip_prefix("data:image/png;base64,").unwrap())
            .unwrap();
        assert_eq!(shown, bytes);
        let rgba = picture.rgba().unwrap();
        assert_eq!((rgba.width(), rgba.height()), (9, 16));
        assert_eq!(rgba.get_pixel(3, 4), &image::Rgba([145, 70, 255, 255]));
        assert_eq!(
            serde_json::to_value(&preview).unwrap(),
            serde_json::json!({ "data_url": preview.data_url })
        );
    }
    // Catches: a share that encodes or draws ours again instead of sending the kept PNG.

    /// The preview and every share of ours read the one kept picture.
    #[test]
    fn the_preview_and_the_share_read_the_kept_picture() {
        let src = source();
        let preview = fn_body(&src, "pub async fn recap_share_preview(");
        assert!(preview.contains("render_ours(&app, &account.user_id, year, &cached, kind, Purpose::Preview)"));
        assert!(preview.contains("drawn.data_url()"));
        let share = fn_body(&src, "async fn picture(");
        assert!(share.contains("render_ours(app, account, year, &cached, image.kind(), Purpose::Share)"));
        let render = fn_body(&src, "async fn render_ours(");
        assert!(render.contains("KEPT.get((account.to_string(), year, kind)"));
        assert!(!src.contains(&["share_image::", "encode_png(drawn"].concat()));
    }

    #[test]
    fn only_picture_files_are_kept() {
        let png = share_image::encode_png(&RgbaImage::new(2, 2)).unwrap();
        assert_eq!(file_kind(&png), Some(("png", "image/png")));
        assert_eq!(file_kind(b"<html>not a picture</html>"), None);
    }

    /// How a fake answer streams.
    #[derive(Clone)]
    enum Body {
        Chunks(Vec<Vec<u8>>),
        /// 1 MB pieces without end.
        Endless,
        /// Never another piece.
        Stalls,
    }

    #[derive(Clone)]
    struct Answer {
        status: u16,
        length: Option<u64>,
        body: Body,
    }

    #[derive(Default)]
    struct FakeFetch {
        answers: Mutex<HashMap<String, Vec<Answer>>>,
        opens: AtomicUsize,
        pulls: Arc<AtomicUsize>,
    }

    impl FakeFetch {
        fn with(answers: &[(&str, Answer)]) -> FakeFetch {
            let fake = FakeFetch::default();
            for (url, answer) in answers {
                fake.answers
                    .lock()
                    .unwrap()
                    .entry(url.to_string())
                    .or_default()
                    .push(answer.clone());
            }
            fake
        }
    }

    #[async_trait::async_trait]
    impl Fetch for FakeFetch {
        async fn open(&self, url: &str) -> Result<Opened, DownloadError> {
            self.opens.fetch_add(1, Ordering::SeqCst);
            let answer = {
                let mut answers = self.answers.lock().unwrap();
                let list = answers.get_mut(url).expect("a fake answer for this URL");
                if list.len() > 1 {
                    list.remove(0)
                } else {
                    list[0].clone()
                }
            };
            let pulls = self.pulls.clone();
            let chunks: Chunks = match answer.body {
                Body::Chunks(chunks) => Box::pin(futures::stream::iter(chunks.into_iter().map(Ok))),
                Body::Endless => Box::pin(futures::stream::repeat_with(move || {
                    pulls.fetch_add(1, Ordering::SeqCst);
                    Ok(vec![0u8; 1024 * 1024])
                })),
                Body::Stalls => Box::pin(futures::stream::pending()),
            };
            Ok(Opened {
                status: answer.status,
                length: answer.length,
                chunks,
            })
        }
    }

    fn ok(bytes: &[u8]) -> Answer {
        Answer {
            status: 200,
            length: Some(bytes.len() as u64),
            body: Body::Chunks(vec![bytes.to_vec()]),
        }
    }

    fn status(code: u16) -> Answer {
        Answer {
            status: code,
            length: Some(0),
            body: Body::Chunks(vec![]),
        }
    }

    const A: &str = "https://recap.twitch.tv/a.jpg";
    const B: &str = "https://recap.twitch.tv/b.jpg";

    fn allowed(urls: &[&str]) -> Vec<String> {
        urls.iter().map(|u| u.to_string()).collect()
    }

    async fn get(fake: &FakeFetch, url: &str, allow: &[&str]) -> Result<Vec<u8>, DownloadError> {
        download(
            fake,
            url,
            &allowed(allow),
            MAX_IMAGE_BYTES,
            Duration::from_millis(200),
        )
        .await
    }

    #[tokio::test]
    async fn a_url_that_is_not_https_or_not_from_the_story_is_never_opened() {
        let fake = FakeFetch::default();
        assert_eq!(
            get(
                &fake,
                "http://recap.twitch.tv/a.jpg",
                &["http://recap.twitch.tv/a.jpg"]
            )
            .await,
            Err(DownloadError::NotHttps)
        );
        assert_eq!(
            get(&fake, "https://evil.example/a.jpg", &[A]).await,
            Err(DownloadError::NotFromStory)
        );
        assert_eq!(fake.opens.load(Ordering::SeqCst), 0);
    }

    #[tokio::test]
    async fn a_good_answer_is_read_whole() {
        let fake = FakeFetch::with(&[(
            A,
            Answer {
                status: 200,
                length: None,
                body: Body::Chunks(vec![vec![1, 2], vec![3]]),
            },
        )]);
        assert_eq!(get(&fake, A, &[A]).await, Ok(vec![1, 2, 3]));
    }

    #[tokio::test]
    async fn an_error_status_is_refused() {
        let fake = FakeFetch::with(&[(A, status(500))]);
        assert_eq!(get(&fake, A, &[A]).await, Err(DownloadError::Status(500)));
    }

    #[tokio::test]
    async fn a_length_header_over_the_cap_is_refused_before_reading() {
        let fake = FakeFetch::with(&[(
            A,
            Answer {
                status: 200,
                length: Some(MAX_IMAGE_BYTES as u64 + 1),
                body: Body::Endless,
            },
        )]);
        assert_eq!(get(&fake, A, &[A]).await, Err(DownloadError::TooLarge));
        assert_eq!(fake.pulls.load(Ordering::SeqCst), 0);
    }

    #[tokio::test]
    async fn an_endless_answer_stops_at_the_cap_while_streaming() {
        let fake = FakeFetch::with(&[(
            A,
            Answer {
                status: 200,
                length: None,
                body: Body::Endless,
            },
        )]);
        assert_eq!(get(&fake, A, &[A]).await, Err(DownloadError::TooLarge));
        assert!(
            fake.pulls.load(Ordering::SeqCst) <= 11,
            "read no more than the cap and one piece"
        );
    }

    #[tokio::test]
    async fn an_answer_that_stalls_times_out() {
        let fake = FakeFetch::with(&[(
            A,
            Answer {
                status: 200,
                length: None,
                body: Body::Stalls,
            },
        )]);
        assert_eq!(get(&fake, A, &[A]).await, Err(DownloadError::Timeout));
    }

    #[tokio::test]
    async fn an_expired_link_refreshes_the_story_once_then_tries_again() {
        let fake = FakeFetch::with(&[(A, status(403)), (B, ok(b"jpeg"))]);
        let refreshes = AtomicUsize::new(0);
        let got = fetch_with_refresh(&fake, &allowed(&[A]), || async {
            refreshes.fetch_add(1, Ordering::SeqCst);
            allowed(&[B])
        })
        .await;
        assert_eq!(got, Ok(b"jpeg".to_vec()));
        assert_eq!(refreshes.load(Ordering::SeqCst), 1);
        assert_eq!(fake.opens.load(Ordering::SeqCst), 2);
    }

    #[tokio::test]
    async fn a_second_404_is_not_retried_again() {
        let fake = FakeFetch::with(&[(A, status(404))]);
        let refreshes = AtomicUsize::new(0);
        let got = fetch_with_refresh(&fake, &allowed(&[A]), || async {
            refreshes.fetch_add(1, Ordering::SeqCst);
            allowed(&[A])
        })
        .await;
        assert_eq!(got, Err(DownloadError::Status(404)));
        assert_eq!(refreshes.load(Ordering::SeqCst), 1);
        assert_eq!(fake.opens.load(Ordering::SeqCst), 2);
    }

    #[tokio::test]
    async fn a_server_error_does_not_refresh_the_story() {
        let fake = FakeFetch::with(&[(A, status(500))]);
        let refreshes = AtomicUsize::new(0);
        let got = fetch_with_refresh(&fake, &allowed(&[A]), || async {
            refreshes.fetch_add(1, Ordering::SeqCst);
            allowed(&[A])
        })
        .await;
        assert_eq!(got, Err(DownloadError::Status(500)));
        assert_eq!(refreshes.load(Ordering::SeqCst), 0);
        assert_eq!(fake.opens.load(Ordering::SeqCst), 1);
    }

    fn source() -> String {
        include_str!("recap.rs").replace("\r\n", "\n")
    }

    fn fn_body<'a>(src: &'a str, head: &str) -> &'a str {
        let at = src.find(head).unwrap_or_else(|| panic!("{head} not found"));
        let end = src[at..].find("\n}\n").expect("the fn ends");
        &src[at..at + end]
    }

    /// [R2-M4] The grant starts at the press (before the share's work) and is
    /// sent only after the share returned Ok (`?` leaves before it on Err).
    #[test]
    fn the_grant_starts_at_the_press_and_is_sent_only_after_the_share() {
        let src = source();
        let body = fn_body(&src, "pub async fn recap_share(");
        let press = body.find("story::GrantPress::start(").expect("the press");
        let share = body
            .find("perform(&app, &account.user_id, year, image, action).await?;")
            .expect("the share, with ?");
        let grant = body.find("story::spawn_grant(").expect("the grant");
        assert!(press < share && share < grant);
    }

    /// The image clipboard is desktop-only: the clipboard plugin is not built
    /// for iPhone, and Android's has no image write.
    #[test]
    fn the_image_clipboard_is_fenced_to_desktop() {
        let src = source();
        let at = src
            .find("app.clipboard().write_image(")
            .expect("write_image");
        let head = src[..at]
            .rfind("\nfn copy_image(")
            .expect("inside copy_image");
        let attr = src[..head].rfind("#[cfg(").expect("a cfg on copy_image");
        assert_eq!(&src[attr..head], "#[cfg(desktop)]");
    }
}
