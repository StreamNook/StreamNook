use crate::models::settings::AppState;
use crate::models::stream::{TwitchClip, TwitchStream, TwitchVideo};
use crate::models::user::{ChannelInfo, UserInfo};
use crate::services::clip_session::ClipFail;
use crate::services::drops_auth_service::DropsAuthService;
use crate::services::twitch_service::{DeviceCodeInfo, TokenHealthStatus, TwitchService};
use anyhow::Result;
use log::{debug, error, warn};
use std::path::PathBuf;
use std::sync::Arc;
use crate::rt::AppHandle;
use tauri::{Manager, State, WebviewUrl};

// Device Code Flow - the main login command
#[tauri::command]
pub async fn twitch_login(
    state: State<'_, AppState>,
    app: AppHandle,
) -> Result<(String, String), String> {
    // Single device flow: the poller spawned inside login() waits on the same
    // code we hand back to the UI, so authorizing the displayed code completes
    // the login (no orphaned second device code that hangs the poller).
    let (verification_uri, user_code) = TwitchService::login(&state, app)
        .await
        .map_err(|e| e.to_string())?;

    Ok((verification_uri, user_code))
}

/// Where a web sign-in starts, and the redirect it ends on.
#[derive(serde::Serialize)]
pub struct WebLogin {
    /// Twitch's authorize page, which asks for the password first when the
    /// page holds no twitch.tv session.
    pub url: String,
    /// The page Twitch redirects to with `code` and `state` (or `error`). The
    /// sheet stops there and hands them to `finish_twitch_web_login`.
    pub redirect: String,
}

/// Primary sign-in on Twitch's own login and Authorize pages, for a shell that
/// shows them in its own web view (the iPhone app). Completes through
/// `finish_twitch_web_login`, which emits the same `twitch-login-complete` /
/// `twitch-login-error` the device-code login does.
#[tauri::command]
pub async fn begin_twitch_web_login() -> Result<WebLogin, String> {
    Ok(WebLogin {
        url: TwitchService::begin_web_login().map_err(|e| e.to_string())?,
        redirect: TwitchService::web_login_redirect().to_string(),
    })
}

/// The redirect of a web sign-in began with `begin_twitch_web_login`.
#[tauri::command]
pub async fn finish_twitch_web_login(
    app: AppHandle,
    code: Option<String>,
    state: Option<String>,
    error: Option<String>,
) -> Result<(), String> {
    TwitchService::finish_web_login(&app, code, state, error)
        .await
        .map_err(|e| e.to_string())
}

#[derive(serde::Serialize)]
pub struct CreateClipResult {
    pub id: String,
    pub edit_url: String,
}

/// Create a clip of the given live broadcaster (the channel currently being
/// watched). On failure the error is a short code — REAUTH / OFFLINE / DISABLED
/// / FORBIDDEN / NOTFOUND / NETWORK / ERROR — that the frontend maps to a
/// friendly message.
#[tauri::command]
pub async fn create_clip(broadcaster_id: String) -> Result<CreateClipResult, String> {
    TwitchService::create_clip(&broadcaster_id)
        .await
        .map(|(id, edit_url)| CreateClipResult { id, edit_url })
        .map_err(|e| e.to_string())
}

// --- VOD clip creation via the GQL "raw media" pipeline ---------------------
// Helix Create Clip is live-only; clipping a VOD at a timestamp uses Twitch's
// web GQL flow (CreateRawMedia -> CreateClipFromRawMedia). Reuses the Android-
// client, no-integrity GQL pattern the watch-event path's sendSpadeEvents uses,
// with the drops (Android-client) token. Hashes and shape were
// reverse-engineered from live traffic; there is no published schema.

const ANDROID_CLIENT_ID: &str = env!("TWITCH_ANDROID_CLIENT_ID");
const H_CREATE_RAW_MEDIA: &str = "19cbfe94f0aff2e1338fd8ee472d90c8d334e17a84ebe8b06dcb236bd9394dfd";
const H_CREATE_CLIP_FROM_RAW: &str =
    "dfc972bc2a6d70778cb63256123fd1a6a024bec914a947de47ea500b75fc9216";
const H_SHARE_CLIP_RENDER_STATUS: &str =
    "324783ea014524fa10a88739aa507de7a52f9624574dba9739a52b8c97d885cf";
const H_DELETE_CLIPS: &str = "df142a7eec57c5260d274b92abddb0bd1229dc538341434c90367cf1f22d71c4";
const H_GET_RAW_MEDIA: &str = "a702cc4a4701f0e32fd666630ca707806dc502103f5810323c3ab32d98179fac";

/// Twitch's suggested portrait crop varies; this centered frame is a safe
/// default for the 9:16 variant and doesn't affect the landscape clip.
fn default_portrait_frame() -> serde_json::Value {
    serde_json::json!({
        "topLeft": { "xPercentage": 34.1796875, "yPercentage": 0 },
        "bottomRight": { "xPercentage": 65.8203125, "yPercentage": 100 }
    })
}

/// Twitch echoes `__typename` into objects it returns; the mutation input
/// rejects them, so drop them before reusing the suggested-crop frame.
fn strip_typename(v: serde_json::Value) -> serde_json::Value {
    use serde_json::Value;
    match v {
        Value::Object(map) => Value::Object(
            map.into_iter()
                .filter(|(k, _)| k != "__typename")
                .map(|(k, val)| (k, strip_typename(val)))
                .collect(),
        ),
        Value::Array(arr) => Value::Array(arr.into_iter().map(strip_typename).collect()),
        other => other,
    }
}

/// The clip calls' own client: a connect that stalls fails fast as a connect error, so a create
/// that never left is told apart from one whose answer was lost.
fn clip_client() -> &'static reqwest::Client {
    static CLIENT: std::sync::OnceLock<reqwest::Client> = std::sync::OnceLock::new();
    CLIENT.get_or_init(|| {
        reqwest::Client::builder()
            .connect_timeout(std::time::Duration::from_secs(5))
            .timeout(std::time::Duration::from_secs(30))
            .build()
            .unwrap_or_else(|_| crate::services::http::client().clone())
    })
}

/// How long a clip GQL call may take.
const CLIP_GQL_TIMEOUT: std::time::Duration = std::time::Duration::from_secs(15);

/// The create mutation: a lost answer may still have made the clip.
const OP_CREATE_CLIP: &str = "ClipCreation_CreateClipFromRawMedia";

/// One clip GQL call, its failure typed: a connect error is Network, 401 Reauth, 429 Throttled.
/// For the create mutation any other failure is Unknown (Twitch may have made the clip); for the
/// rest a request that went out without a usable answer is Unsent and any other refusal Other.
async fn clip_gql(
    token: &str,
    operation: &str,
    variables: serde_json::Value,
    hash: &str,
    timeout: std::time::Duration,
) -> std::result::Result<serde_json::Value, ClipFail> {
    use crate::services::clip_session::ClipFail as F;
    let creates = operation == OP_CREATE_CLIP;
    let body = serde_json::json!({
        "operationName": operation,
        "variables": variables,
        "extensions": { "persistedQuery": { "version": 1, "sha256Hash": hash } }
    });
    // X-Device-Id / Client-Session-Id matter: without a device id, Twitch drops
    // GQL into a harsh anonymous rate-limit bucket and clip creation gets
    // REQUEST_THROTTLED almost immediately. Every other GQL caller in the app
    // (chat_identity / channel_points / drops) sends these; the clip path must too.
    let device_id = uuid::Uuid::new_v4().to_string().replace('-', "");
    let session_id = uuid::Uuid::new_v4().to_string().replace('-', "");
    let lost = |e: &reqwest::Error| {
        if e.is_connect() {
            F::Network
        } else if creates && e.is_timeout() {
            F::UnknownTimeout
        } else if creates {
            F::UnknownDropped
        } else {
            F::Unsent
        }
    };
    let resp = clip_client()
        .post("https://gql.twitch.tv/gql")
        .header("Client-ID", ANDROID_CLIENT_ID)
        .header("Authorization", format!("OAuth {}", token))
        .header("Origin", "https://www.twitch.tv")
        .header("Referer", "https://www.twitch.tv")
        .header("Accept-Language", "en-US")
        .header("X-Device-Id", device_id)
        .header("Client-Session-Id", session_id)
        .json(&body)
        .timeout(timeout)
        .send()
        .await
        .map_err(|e| lost(&e))?;
    let status = resp.status();
    match status.as_u16() {
        401 => return Err(F::Reauth),
        429 => return Err(F::Throttled),
        _ if !status.is_success() => {
            warn!("[clip] {operation}: HTTP {}", status.as_u16());
            return Err(if creates { F::UnknownDropped } else { F::Other });
        }
        _ => {}
    }
    let json: serde_json::Value = resp.json().await.map_err(|e| lost(&e))?;
    // GQL-level errors (PersistedQueryNotFound, integrity, ...) go to the log, never to a shell.
    if let Some(errs) = json.get("errors").filter(|e| !e.is_null()) {
        warn!("[clip] {operation}: {errs}");
        return Err(if creates { F::UnknownDropped } else { F::Other });
    }
    Ok(json)
}

#[tauri::command]
pub async fn create_vod_clip(
    vod_id: String,
    offset_seconds: f64,
    title: Option<String>,
) -> Result<CreateClipResult, String> {
    create_vod_clip_inner(&vod_id, offset_seconds, title)
        .await
        .map_err(|e| e.to_string())
}

async fn create_vod_clip_inner(
    vod_id: &str,
    offset_seconds: f64,
    title: Option<String>,
) -> Result<CreateClipResult> {
    let token = DropsAuthService::get_token()
        .await
        .map_err(|_| anyhow::anyhow!("REAUTH"))?;
    let offset = offset_seconds.max(0.0).round() as i64;

    // 1. Capture the raw media around the VOD offset.
    let raw = clip_gql(
        &token,
        "CreateRawMedia",
        serde_json::json!({
            "input": { "vodID": vod_id, "broadcastID": null, "offsetSeconds": offset }
        }),
        H_CREATE_RAW_MEDIA,
        CLIP_GQL_TIMEOUT,
    )
    .await?;
    let raw_media = raw
        .pointer("/data/createRawMedia/rawMedia")
        .ok_or_else(|| anyhow::anyhow!("CreateRawMedia: no rawMedia in response"))?;
    let raw_media_id = raw_media
        .get("id")
        .and_then(|v| v.as_str())
        .ok_or_else(|| anyhow::anyhow!("CreateRawMedia: no rawMedia id"))?
        .to_string();

    // Carry Twitch's suggested portrait crop through; default to a full frame.
    let main_frame = raw_media
        .pointer("/suggestedCropping/fullTemplateMetadata/mainFrame")
        .cloned()
        .map(strip_typename)
        .unwrap_or_else(|| {
            serde_json::json!({
                "topLeft": { "xPercentage": 0, "yPercentage": 0 },
                "bottomRight": { "xPercentage": 100, "yPercentage": 100 }
            })
        });

    let clip_title = title
        .map(|t| t.trim().to_string())
        .filter(|t| !t.is_empty())
        .unwrap_or_else(|| "Clip".to_string());

    // 2. Cut a 30s clip from the start of that raw media. The raw media needs a
    // moment to process before a clip can be made from it (the web client polls
    // GetRawMedia in between); until it's ready this mutation returns a null
    // `clip` + a payload `error`. So retry until the slug appears, surfacing the
    // last payload error if it never does.
    let clip_vars = serde_json::json!({
        "input": {
            "rawMediaID": raw_media_id,
            "shouldFeature": false,
            "shouldIncludeCaptions": false,
            "title": clip_title,
            "segments": [{ "durationSeconds": 30, "offsetSeconds": 0 }],
            "portraitMetadata": {
                "layout": "FULL",
                "fullHeightMetadata": { "mainFrame": main_frame }
            }
        }
    });

    let mut last_detail = String::from("(no clip, no error field)");
    for attempt in 0..12u32 {
        if attempt > 0 {
            tokio::time::sleep(std::time::Duration::from_millis(1200)).await;
        }
        let made = clip_gql(
            &token,
            OP_CREATE_CLIP,
            clip_vars.clone(),
            H_CREATE_CLIP_FROM_RAW,
            CLIP_GQL_TIMEOUT,
        )
        .await?;
        let payload = made.pointer("/data/createClipFromRawMedia");
        if let Some(slug) = payload
            .and_then(|p| p.get("clip"))
            .and_then(|c| c.get("slug"))
            .and_then(|v| v.as_str())
        {
            return Ok(CreateClipResult {
                id: slug.to_string(),
                edit_url: format!("https://clips.twitch.tv/{}/edit", slug),
            });
        }
        // No slug yet — remember why (the payload's `error`) and retry.
        last_detail = payload
            .and_then(|p| p.get("error"))
            .filter(|e| !e.is_null())
            .map(|e| e.to_string())
            .unwrap_or_else(|| last_detail.clone());
    }

    Err(anyhow::anyhow!("clip never finalized: {}", last_detail))
}

#[derive(serde::Serialize)]
pub struct ClipRenderStatus {
    /// True once Twitch has finished rendering the clip (creationState CREATED).
    pub ready: bool,
    /// Direct playable MP4 once ready (highest quality), else null.
    pub src: Option<String>,
    pub thumbnail: Option<String>,
}

/// Poll a clip's render state via `ShareClipRenderStatus`. A just-created clip
/// reports `CREATING` for a few seconds (its asset is a black/empty frame until
/// done), so the UI polls this and only plays once `ready` + `src` are set —
/// instead of grabbing the not-yet-rendered asset and showing black.
#[tauri::command]
pub async fn get_clip_render_status(slug: String) -> Result<ClipRenderStatus, String> {
    get_clip_render_status_inner(&slug)
        .await
        .map_err(|e| e.to_string())
}

async fn get_clip_render_status_inner(slug: &str) -> Result<ClipRenderStatus> {
    let token = DropsAuthService::get_token()
        .await
        .map_err(|_| anyhow::anyhow!("REAUTH"))?;
    Ok(clip_render_status(&token, slug, CLIP_GQL_TIMEOUT).await?)
}

/// A clip's render state with a given credential and deadline (the clip session's wait).
async fn clip_render_status(
    token: &str,
    slug: &str,
    timeout: std::time::Duration,
) -> std::result::Result<ClipRenderStatus, ClipFail> {
    let json = clip_gql(
        token,
        "ShareClipRenderStatus",
        serde_json::json!({ "slug": slug }),
        H_SHARE_CLIP_RENDER_STATUS,
        timeout,
    )
    .await?;

    let asset = json.pointer("/data/clip/assets/0");
    let ready = asset
        .and_then(|a| a.get("creationState"))
        .and_then(|v| v.as_str())
        .map(|s| s.eq_ignore_ascii_case("CREATED"))
        .unwrap_or(false);
    let thumbnail = asset
        .and_then(|a| a.get("thumbnailURL"))
        .and_then(|v| v.as_str())
        .filter(|s| !s.is_empty())
        .map(String::from);
    // videoQualities is ordered best-first; take the first non-empty source.
    let src = if ready {
        asset
            .and_then(|a| a.get("videoQualities"))
            .and_then(|q| q.as_array())
            .and_then(|arr| {
                arr.iter().find_map(|q| {
                    q.get("sourceURL")
                        .and_then(|v| v.as_str())
                        .filter(|s| !s.is_empty())
                })
            })
            .map(String::from)
    } else {
        None
    };

    Ok(ClipRenderStatus {
        ready,
        src,
        thumbnail,
    })
}

/// Delete a clip the user owns via `Clips_DeleteClips`; its "Your clips" row goes with it.
#[tauri::command]
pub async fn delete_clip(app: AppHandle, slug: String) -> Result<(), String> {
    delete_clip_inner(&slug).await.map_err(|e| e.to_string())?;
    let forget = slug.clone();
    match tokio::task::spawn_blocking(move || crate::services::my_clips::forget(&forget)).await {
        Ok(Err(e)) => warn!("[Clip] could not forget {slug}: {e}"),
        Err(e) => warn!("[Clip] could not forget {slug}: {e}"),
        Ok(Ok(())) => {}
    }
    notify_my_clips(&app);
    Ok(())
}

async fn delete_clip_inner(slug: &str) -> Result<()> {
    let token = DropsAuthService::get_token()
        .await
        .map_err(|_| anyhow::anyhow!("REAUTH"))?;
    clip_gql(
        &token,
        "Clips_DeleteClips",
        serde_json::json!({ "input": { "slugs": [slug] } }),
        H_DELETE_CLIPS,
        CLIP_GQL_TIMEOUT,
    )
    .await?;
    Ok(())
}

// --- Quick clip (phones) ------------------------------------------------------
// One call makes a clip of the last 30 seconds: of a live stream (its uptime is
// the offset) or of a VOD (the playhead). It uses the editor's raw-media flow
// with the editor's default selection, the window's last 30 seconds, records the
// clip in "Your clips", and fills in its thumbnail once Twitch has rendered it.

/// A clip covers the 30 seconds before this point, so a point earlier has nothing to grab.
const QUICK_CLIP_SECONDS: f64 = 30.0;

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MadeClip {
    pub slug: String,
    pub url: String,
    pub title: String,
    pub channel_name: String,
}

/// The words the quick clip (`clip_create`, the iPhone's sheet before the trim editor) shows.
/// Kept as they were until that sheet is gone.
fn clip_failure_words(fail: &ClipFail) -> String {
    match fail {
        ClipFail::Offline => "You can only clip a live stream".to_string(),
        ClipFail::Reauth => "Sign in to Twitch again to make clips".to_string(),
        ClipFail::EarlyLive => "This stream just started. Give it 30 seconds before clipping.".to_string(),
        ClipFail::EarlyVod => "Play at least 30 seconds of the video first".to_string(),
        ClipFail::Throttled => "Twitch is busy making clips. Try again in a minute.".to_string(),
        _ => "Could not make a clip".to_string(),
    }
}

/// Where the clip ends: the VOD playhead, or how long the broadcast has run.
fn quick_clip_offset(vod_offset: Option<f64>, started_at: Option<&str>, now_ms: i64) -> Option<f64> {
    if let Some(offset) = vod_offset {
        return Some(offset.max(0.0));
    }
    let started = chrono::DateTime::parse_from_rfc3339(started_at?).ok()?;
    Some(((now_ms - started.timestamp_millis()) as f64 / 1000.0).max(0.0))
}

#[tauri::command]
pub async fn clip_create(
    app: AppHandle,
    channel_id: String,
    login: String,
    name: Option<String>,
    title: Option<String>,
    vod_id: Option<String>,
    vod_offset: Option<f64>,
) -> Result<MadeClip, String> {
    let live = vod_id.is_none();
    let name = name.filter(|n| !n.trim().is_empty()).unwrap_or_else(|| login.clone());
    let made = quick_clip(&channel_id, vod_id.as_deref(), vod_offset, title.clone()).await;
    let (raw_title, slug, duration) = match made {
        Ok(made) => made,
        Err(fail) => {
            warn!("[Clip] {login}: {fail:?}");
            return Err(clip_failure_words(&fail));
        }
    };
    let clip = crate::services::my_clips::MyClip {
        slug: slug.clone(),
        title: raw_title.clone(),
        channel_id,
        channel_login: login.to_lowercase(),
        channel_name: name.clone(),
        made_at: chrono::Utc::now().timestamp_millis(),
        duration_seconds: duration,
        source: if live { "live" } else { "vod" }.to_string(),
        thumbnail_url: None,
    };
    let url = clip.url();
    if let Err(e) = crate::services::my_clips::record(clip) {
        warn!("[Clip] could not record {slug}: {e}");
    }
    notify_my_clips(&app);
    // The render takes a few seconds; the thumbnail joins the list when it is done.
    let poll_app = app.clone();
    let poll_slug = slug.clone();
    tauri::async_runtime::spawn(async move {
        for _ in 0..20 {
            tokio::time::sleep(std::time::Duration::from_millis(1500)).await;
            if let Ok(status) = get_clip_render_status_inner(&poll_slug).await {
                if let Some(thumb) = status.thumbnail.filter(|_| status.ready) {
                    let _ = crate::services::my_clips::set_thumbnail(&poll_slug, &thumb);
                    notify_my_clips(&poll_app);
                    return;
                }
            }
        }
    });
    Ok(MadeClip {
        slug,
        url,
        title: raw_title,
        channel_name: name,
    })
}

fn notify_my_clips(app: &AppHandle) {
    use tauri::Emitter;
    let _ = app.emit("my-clips://changed", ());
}

/// (title, slug, seconds) of a fresh 30 second clip ending at the live edge or the playhead.
async fn quick_clip(
    channel_id: &str,
    vod_id: Option<&str>,
    vod_offset: Option<f64>,
    title: Option<String>,
) -> std::result::Result<(String, String, f64), ClipFail> {
    let token = DropsAuthService::get_token().await.map_err(|_| ClipFail::Reauth)?;
    let (broadcast_id, offset) = match vod_id {
        Some(_) => (None, quick_clip_offset(vod_offset, None, 0)),
        None => {
            let live = TwitchService::live_for_clip(Some(channel_id), "").await?;
            let now = live.server_now_ms.unwrap_or_else(|| chrono::Utc::now().timestamp_millis());
            (Some(live.broadcast_id), quick_clip_offset(None, Some(&live.started_at), now))
        }
    };
    let offset = offset.ok_or(ClipFail::NoStart)?;
    if offset < QUICK_CLIP_SECONDS {
        return Err(if vod_id.is_none() { ClipFail::EarlyLive } else { ClipFail::EarlyVod });
    }
    let session = begin_clip_edit_inner(&token, vod_id, broadcast_id.as_deref(), offset).await?;
    let length = QUICK_CLIP_SECONDS.min(session.duration_seconds.max(5.0));
    let start = (session.duration_seconds - length).max(0.0);
    let title = title
        .map(|t| t.trim().to_string())
        .filter(|t| !t.is_empty())
        .unwrap_or_else(|| "Clip".to_string());
    let made = finalize_clip_inner(&token, &session.raw_media_id, start, length, Some(title.clone())).await?;
    Ok((title, made.id, length))
}

// --- The clip editor's session (every shell) -----------------------------------------------
// `services::clip_session` owns the session; these commands are its doors and `AppClipBackend`
// is how it reaches Twitch and "Your clips".

use crate::services::clip_session::{
    self as clip_session, Answer, Capture, ClipBackend, ClipSessions, ClipState, Ev, LiveSource, RenderStatus,
};

struct AppClipBackend {
    app: AppHandle,
}

#[async_trait::async_trait]
impl ClipBackend for AppClipBackend {
    async fn token(&self) -> std::result::Result<String, ClipFail> {
        DropsAuthService::get_token().await.map_err(|_| ClipFail::Reauth)
    }

    async fn live(&self, channel_id: Option<&str>, login: &str) -> std::result::Result<LiveSource, ClipFail> {
        TwitchService::live_for_clip(channel_id, login).await
    }

    async fn capture(
        &self,
        token: &str,
        vod_id: Option<&str>,
        broadcast_id: Option<&str>,
        offset: f64,
    ) -> std::result::Result<Capture, ClipFail> {
        let s = begin_clip_edit_inner(token, vod_id, broadcast_id, offset).await?;
        Ok(Capture { raw_media_id: s.raw_media_id, preview_url: s.preview_url, window: s.duration_seconds })
    }

    async fn finish(
        &self,
        token: &str,
        raw_media_id: &str,
        start: f64,
        length: f64,
        title: &str,
    ) -> std::result::Result<String, ClipFail> {
        Ok(finalize_clip_inner(token, raw_media_id, start, length, Some(title.to_string())).await?.id)
    }

    async fn render(&self, token: &str, slug: &str) -> std::result::Result<RenderStatus, ClipFail> {
        let s = clip_render_status(token, slug, std::time::Duration::from_secs(3)).await?;
        Ok(RenderStatus { ready: s.ready, thumbnail: s.thumbnail })
    }

    async fn play_url(&self, slug: &str) -> std::result::Result<String, ClipFail> {
        // The web session, as `resolve_clip_media` plays a clip from chat.
        let oauth = self.app.state::<AppState>().twitch_auth.get_token().await.ok();
        crate::services::twitch_resolver::resolve_clip(slug, oauth.as_deref(), "best")
            .await
            .map(|r| r.url)
            .map_err(|_| ClipFail::Other)
    }

    fn owner(&self) -> Option<String> {
        crate::services::vod_progress_service::owner_id()
    }

    fn now_ms(&self) -> i64 {
        chrono::Utc::now().timestamp_millis()
    }

    fn record(&self, owner: Option<&str>, clip: crate::services::my_clips::MyClip) {
        let slug = clip.slug.clone();
        if let Err(e) = crate::services::my_clips::record_for(owner, clip) {
            warn!("[Clip] could not record {slug}: {e}");
        }
        notify_my_clips(&self.app);
    }

    fn set_thumbnail(&self, owner: Option<&str>, slug: &str, url: &str) {
        if let Err(e) = crate::services::my_clips::set_thumbnail_for(owner, slug, url) {
            warn!("[Clip] could not set the thumbnail of {slug}: {e}");
        }
        notify_my_clips(&self.app);
    }
}

/// The app's one clip session, made on first use.
fn clip_sessions(app: &AppHandle) -> std::sync::Arc<ClipSessions> {
    static SESSIONS: std::sync::OnceLock<std::sync::Arc<ClipSessions>> = std::sync::OnceLock::new();
    SESSIONS
        .get_or_init(|| {
            let spawn: clip_session::Spawner =
                std::sync::Arc::new(|f| tauri::async_runtime::spawn(f).inner().abort_handle());
            ClipSessions::new(
                std::sync::Arc::new(AppClipBackend { app: app.clone() }),
                std::sync::Arc::new(clip_session::AppSink(app.clone())),
                spawn,
            )
        })
        .clone()
}

/// Opens the clip editor for a target (or keeps the open one for the same clip). Refusals are
/// sentences.
#[tauri::command]
pub async fn clip_open(
    app: AppHandle,
    channel_id: Option<String>,
    login: String,
    name: Option<String>,
    title: Option<String>,
    vod_id: Option<String>,
    vod_offset: Option<f64>,
) -> Result<ClipState, String> {
    let target = clip_session::check_target(
        channel_id.as_deref(),
        &login,
        name.as_deref(),
        title.as_deref(),
        vod_id.as_deref(),
        vod_offset,
    )
    .map_err(|f| f.words())?;
    let sessions = clip_sessions(&app);
    let owner = sessions.backend().owner();
    match sessions.feed(Ev::Open { target, owner }) {
        (Answer::Refused(f), _) => Err(f.words()),
        (_, state) => Ok(state),
    }
}

/// The person's selection or title so far (sent at a drag's end and after typing settles).
#[tauri::command]
pub async fn clip_draft(
    app: AppHandle,
    id: u64,
    seq: u64,
    start: Option<f64>,
    end: Option<f64>,
    title: Option<String>,
) -> Result<ClipState, String> {
    let selection = start.zip(end);
    Ok(clip_sessions(&app).feed(Ev::Draft { id, seq, selection, title }).1)
}

/// Create clip: settles the selection and the title and makes the clip.
#[tauri::command]
pub async fn clip_finish(
    app: AppHandle,
    id: u64,
    start: Option<f64>,
    length: Option<f64>,
    title: String,
) -> Result<ClipState, String> {
    // The credential and the account signed in now (never the ones read when the editor opened).
    let sessions = clip_sessions(&app);
    let token = sessions.backend().token().await.ok();
    let owner = sessions.backend().owner();
    match sessions.feed(Ev::Finish { id, start, length, title, token, owner }) {
        (Answer::Stale, _) => Err(clip_session::STALE_WORDS.to_string()),
        (_, state) => Ok(state),
    }
}

/// Closes the editor. A clip being made still gets made.
#[tauri::command]
pub async fn clip_close(app: AppHandle, id: u64) -> Result<ClipState, String> {
    Ok(clip_sessions(&app).feed(Ev::Close { id }).1)
}

/// The newest clip session state, for a shell that mounts or comes back.
#[tauri::command]
pub async fn clip_session_get(app: AppHandle) -> Result<ClipState, String> {
    Ok(clip_sessions(&app).snapshot())
}

/// "Your clips": Twitch's list of the clips this account made, newest first.
#[tauri::command]
pub async fn my_clips_list() -> Result<Vec<MyClipRow>, String> {
    Ok(crate::services::my_clips::list_merged()
        .await
        .into_iter()
        .map(MyClipRow::from)
        .collect())
}

/// Take a clip off "Your clips" for this account (the clip stays on Twitch).
#[tauri::command]
pub async fn my_clips_forget(app: AppHandle, slug: String) -> Result<(), String> {
    tokio::task::spawn_blocking(move || crate::services::my_clips::forget(&slug))
        .await
        .map_err(|e| e.to_string())??;
    notify_my_clips(&app);
    Ok(())
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MyClipRow {
    #[serde(flatten)]
    pub clip: crate::services::my_clips::MyClip,
    pub url: String,
    pub age_label: String,
    pub length_label: String,
}

impl From<crate::services::my_clips::MyClip> for MyClipRow {
    fn from(clip: crate::services::my_clips::MyClip) -> Self {
        use crate::services::channel_media::{age_ms, clip_length};
        let url = clip.url();
        let age_label = age_ms(clip.made_at, chrono::Utc::now().timestamp_millis());
        let length_label = clip_length(clip.duration_seconds);
        MyClipRow { clip, url, age_label, length_label }
    }
}

#[cfg(test)]
mod quick_clip_tests {
    use super::*;

    #[test]
    fn the_offset_is_the_playhead_or_the_uptime() {
        assert_eq!(quick_clip_offset(Some(95.5), None, 0), Some(95.5));
        let now = chrono::DateTime::parse_from_rfc3339("2026-10-18T10:01:00Z").unwrap().timestamp_millis();
        assert_eq!(quick_clip_offset(None, Some("2026-10-18T10:00:00Z"), now), Some(60.0));
        assert_eq!(quick_clip_offset(None, Some("not a date"), now), None);
    }

    #[test]
    fn failures_read_as_words() {
        assert_eq!(clip_failure_words(&ClipFail::Offline), "You can only clip a live stream");
        assert_eq!(clip_failure_words(&ClipFail::EarlyLive), "This stream just started. Give it 30 seconds before clipping.");
        assert_eq!(clip_failure_words(&ClipFail::EarlyVod), "Play at least 30 seconds of the video first");
        assert_eq!(clip_failure_words(&ClipFail::Reauth), "Sign in to Twitch again to make clips");
        assert_eq!(clip_failure_words(&ClipFail::Other), "Could not make a clip");
    }
}

// --- Clip trim editor (raw-media flow) --------------------------------------
// The editor captures a ~90s raw-media window around the VOD offset, lets the
// user scrub it and pick an exact [start, start+duration] segment + title, then
// finalizes. `begin_clip_edit_inner` does CreateRawMedia + polls GetRawMedia for
// the SIGNED footage URL + length; `finalize_clip_inner` does
// CreateClipFromRawMedia. The clip session (`services::clip_session`) drives both.

/// What the clip editor says when Twitch will not capture footage: one plain
/// sentence by the error's `code`, never the raw GQL object (SN-277: a channel
/// with clips turned off put `{"__typename":"CreateRawMediaError",...}` on
/// screen). An unknown code keeps the code so a report can name it.
fn raw_media_refusal(code: Option<&str>, detail: &str) -> String {
    match code {
        Some("CHANNEL_NOT_CLIPPABLE") => "This channel has clips turned off.".to_string(),
        Some("REQUEST_THROTTLED") => {
            "Twitch is limiting clips right now. Wait a minute and try again.".to_string()
        }
        Some(other) => format!("Twitch won't make a clip here right now ({other})."),
        None if detail.contains("THROTTLED") => {
            "Twitch is limiting clips right now. Wait a minute and try again.".to_string()
        }
        None => "Twitch didn't answer with any footage. Try again in a moment.".to_string(),
    }
}

#[cfg(test)]
mod raw_media_refusal_tests {
    use super::raw_media_refusal;

    #[test]
    fn a_refusal_reads_as_one_plain_sentence() {
        assert_eq!(
            raw_media_refusal(Some("CHANNEL_NOT_CLIPPABLE"), "{\"__typename\":\"CreateRawMediaError\"}"),
            "This channel has clips turned off."
        );
        assert!(raw_media_refusal(Some("REQUEST_THROTTLED"), "").starts_with("Twitch is limiting clips"));
        assert!(raw_media_refusal(None, "REQUEST_THROTTLED").starts_with("Twitch is limiting clips"));
        assert_eq!(
            raw_media_refusal(Some("SOMETHING_NEW"), ""),
            "Twitch won't make a clip here right now (SOMETHING_NEW)."
        );
        for s in [
            raw_media_refusal(Some("CHANNEL_NOT_CLIPPABLE"), ""),
            raw_media_refusal(None, "{\"data\":{}}"),
        ] {
            assert!(!s.contains("__typename") && !s.contains("CreateRawMedia"), "{s}");
        }
    }
}

#[derive(serde::Serialize)]
pub struct ClipEditSession {
    pub raw_media_id: String,
    /// Length of the captured window in seconds (≈90) — the trim range.
    pub duration_seconds: f64,
    /// Signed, directly-playable MP4 of the captured footage (for scrubbing).
    pub preview_url: String,
}

/// The longest the footage may take to get ready after Twitch accepts the capture.
const RAW_MEDIA_WAIT: std::time::Duration = std::time::Duration::from_secs(45);

async fn begin_clip_edit_inner(
    token: &str,
    vod_id: Option<&str>,
    broadcast_id: Option<&str>,
    offset_seconds: f64,
) -> std::result::Result<ClipEditSession, ClipFail> {
    let offset = offset_seconds.max(0.0).round() as i64;

    // 1. Capture the raw-media window around the offset. The input differs only in
    // which source id is set: a VOD sends `vodID`, a live broadcast sends
    // `broadcastID` (with the live offset = stream uptime). Everything after is
    // identical. Twitch rate-limits raw media creation (payload error code
    // REQUEST_THROTTLED) under heavy use; retry through a short throttle.
    let input = if let Some(bid) = broadcast_id {
        serde_json::json!({ "vodID": null, "broadcastID": bid, "offsetSeconds": offset })
    } else {
        serde_json::json!({ "vodID": vod_id, "broadcastID": null, "offsetSeconds": offset })
    };
    let vars = serde_json::json!({ "input": input });
    let mut raw_media_id: Option<String> = None;
    let mut last_err = String::from("(no rawMedia, no error field)");
    let mut last_code: Option<String> = None;
    for attempt in 0..4u32 {
        if attempt > 0 {
            tokio::time::sleep(std::time::Duration::from_secs(4)).await;
        }
        let raw = match clip_gql(token, "CreateRawMedia", vars.clone(), H_CREATE_RAW_MEDIA, CLIP_GQL_TIMEOUT).await {
            Ok(raw) => raw,
            // An HTTP throttle is retried like a payload one.
            Err(ClipFail::Throttled) => {
                last_err = "REQUEST_THROTTLED (HTTP 429)".to_string();
                last_code = Some("REQUEST_THROTTLED".to_string());
                continue;
            }
            Err(f) => return Err(f),
        };
        if let Some(id) = raw
            .pointer("/data/createRawMedia/rawMedia/id")
            .and_then(|v| v.as_str())
        {
            raw_media_id = Some(id.to_string());
            break;
        }
        let error = raw
            .pointer("/data/createRawMedia/error")
            .filter(|e| !e.is_null());
        last_code = error
            .and_then(|e| e.get("code"))
            .and_then(|c| c.as_str())
            .map(str::to_string);
        last_err = error
            .map(|e| e.to_string())
            .unwrap_or_else(|| raw.to_string().chars().take(300).collect());
        // Only a throttle is worth retrying; any other error is terminal.
        if !last_err.contains("THROTTLED") {
            break;
        }
    }
    let raw_media_id = raw_media_id.ok_or_else(|| {
        warn!("[clip] CreateRawMedia refused: {}", last_err);
        ClipFail::Words {
            text: raw_media_refusal(last_code.as_deref(), &last_err),
            retry: last_code.as_deref() != Some("CHANNEL_NOT_CLIPPABLE"),
        }
    })?;

    // 2. Poll GetRawMedia until the footage has processed (status CREATED), then
    // grab its signed source + duration. A read that fails in passing (a dropped
    // connection, a throttle) counts as not ready yet; only a refused sign-in ends it.
    let mut answered = false;
    let poll = async {
        for attempt in 0..30u32 {
            if attempt > 0 {
                tokio::time::sleep(std::time::Duration::from_millis(1200)).await;
            }
            let g = match clip_gql(
                token,
                "GetRawMedia",
                serde_json::json!({ "id": raw_media_id }),
                H_GET_RAW_MEDIA,
                std::time::Duration::from_secs(5),
            )
            .await
            {
                Ok(g) => g,
                Err(ClipFail::Reauth) => return Err(ClipFail::Reauth),
                Err(ClipFail::Network | ClipFail::Unsent) => continue,
                Err(_) => {
                    answered = true;
                    continue;
                }
            };
            answered = true;
            let rm = g.pointer("/data/rawMedia");
            let ready = rm
                .and_then(|m| m.get("status"))
                .and_then(|v| v.as_str())
                .map(|s| s.eq_ignore_ascii_case("CREATED"))
                .unwrap_or(false);
            if !ready {
                continue;
            }
            let asset_rendition = rm.and_then(|m| m.pointer("/assets/0/renditions/0"));
            let duration_seconds = asset_rendition
                .and_then(|r| r.get("duration"))
                .and_then(|v| v.as_f64())
                .unwrap_or(0.0);
            // Twitch sometimes says CREATED before it has the length: keep polling.
            if !(duration_seconds > 0.0) {
                continue;
            }
            let preview_url = asset_rendition
                .and_then(|r| r.get("sourceURL"))
                .and_then(|v| v.as_str())
                .or_else(|| {
                    rm.and_then(|m| m.pointer("/renditions/0/sourceURL"))
                        .and_then(|v| v.as_str())
                })
                .map(String::from);
            if let Some(preview_url) = preview_url.filter(|s| !s.is_empty()) {
                return Ok(Some(ClipEditSession {
                    raw_media_id: raw_media_id.clone(),
                    duration_seconds,
                    preview_url,
                }));
            }
        }
        Ok(None)
    };
    match tokio::time::timeout(RAW_MEDIA_WAIT, poll).await {
        Ok(Ok(Some(session))) => return Ok(session),
        Ok(Err(fail)) => return Err(fail),
        Ok(Ok(None)) | Err(_) => {}
    }
    warn!("[clip] raw media {raw_media_id} never finished processing (answered: {answered})");
    if !answered {
        return Err(ClipFail::Network);
    }
    Err(ClipFail::Words {
        text: "The footage took too long to get ready. Try again in a moment.".to_string(),
        retry: true,
    })
}

async fn finalize_clip_inner(
    token: &str,
    raw_media_id: &str,
    start_seconds: f64,
    duration_seconds: f64,
    title: Option<String>,
) -> std::result::Result<CreateClipResult, ClipFail> {
    let clip_title = title
        .map(|t| t.trim().to_string())
        .filter(|t| !t.is_empty())
        .unwrap_or_else(|| "Clip".to_string());

    let vars = serde_json::json!({
        "input": {
            "rawMediaID": raw_media_id,
            "shouldFeature": false,
            "shouldIncludeCaptions": false,
            "title": clip_title,
            "segments": [{
                "durationSeconds": duration_seconds.max(0.5),
                "offsetSeconds": start_seconds.max(0.0)
            }],
            "portraitMetadata": {
                "layout": "FULL",
                "fullHeightMetadata": { "mainFrame": default_portrait_frame() }
            }
        }
    });

    // The raw media is already CREATED (the capture waited). A create is not safe to repeat
    // (Twitch may have made the clip from a lost answer), so only Twitch's own "try again" for its
    // music check runs it a second time; a lost answer, a 5xx or a GQL error is Unknown and stops.
    for attempt in 0..2u32 {
        if attempt > 0 {
            tokio::time::sleep(std::time::Duration::from_millis(1200)).await;
        }
        let made = clip_gql(token, OP_CREATE_CLIP, vars.clone(), H_CREATE_CLIP_FROM_RAW, CLIP_GQL_TIMEOUT).await?;
        let payload = made.pointer("/data/createClipFromRawMedia");
        if let Some(slug) = payload
            .and_then(|p| p.get("clip"))
            .and_then(|c| c.get("slug"))
            .and_then(|v| v.as_str())
        {
            return Ok(CreateClipResult {
                id: slug.to_string(),
                edit_url: format!("https://clips.twitch.tv/{}/edit", slug),
            });
        }
        let Some(code) = payload.and_then(|p| p.get("error")).and_then(clip_error_code) else {
            warn!("[clip] create answered with neither a clip nor an error: {made}");
            return Err(ClipFail::UnknownDropped);
        };
        if code == "RAW_MEDIA_NOT_FOUND" {
            return Err(ClipFail::RawMediaGone);
        }
        let (message, retry) = clip_error_message(&code);
        if code == "CONTENT_CHECK_UNAVAILABLE" && attempt == 0 {
            continue;
        }
        return Err(ClipFail::Words { text: message.to_string(), retry });
    }
    Err(ClipFail::Words { text: clip_error_message("CONTENT_CHECK_UNAVAILABLE").0.to_string(), retry: true })
}

/// The code in a `createClipFromRawMedia` error: Twitch sends the code as a string, or an
/// object carrying it in `code`.
fn clip_error_code(err: &serde_json::Value) -> Option<String> {
    match err {
        serde_json::Value::String(s) if !s.is_empty() => Some(s.clone()),
        serde_json::Value::Object(o) => o.get("code").and_then(|c| c.as_str()).map(str::to_string),
        _ => None,
    }
}

/// What a viewer reads for each of Twitch's clip creation error codes (twitch.tv's
/// `ClipCreationErrorCode`: CATALOG_DETECTED, CONTENT_CHECK_UNAVAILABLE, RAW_MEDIA_NOT_FOUND,
/// TITLE_FAILED, UNAUTHORIZED, UNKNOWN), and whether trying again can help. A clip that Twitch
/// refuses for copyrighted music, a refused title or a refused account never succeeds on a retry.
fn clip_error_message(code: &str) -> (&'static str, bool) {
    match code {
        "CATALOG_DETECTED" => (
            "Twitch won't make this clip because it has copyrighted music in it. Try a moment without music.",
            false,
        ),
        "TITLE_FAILED" => ("Twitch didn't accept that title. Try a different one.", false),
        "UNAUTHORIZED" => ("Twitch didn't let your account clip this channel.", false),
        "CONTENT_CHECK_UNAVAILABLE" => ("Twitch's music check isn't answering right now. Try again in a minute.", true),
        "RAW_MEDIA_NOT_FOUND" => ("The recording for this clip expired. Start the clip again.", true),
        _ => ("Twitch couldn't make the clip. Try again.", true),
    }
}

#[cfg(test)]
mod clip_error_tests {
    use super::*;

    /// SN-290: a clip of a stretch with copyrighted music came back CATALOG_DETECTED, was retried
    /// five times and shown as `clip never finalized: "CATALOG_DETECTED"`.
    #[test]
    fn copyrighted_music_is_said_plainly_and_never_retried() {
        let code = clip_error_code(&serde_json::json!("CATALOG_DETECTED")).unwrap();
        let (message, retry) = clip_error_message(&code);
        assert!(!retry);
        assert!(message.contains("copyrighted music"));
        assert!(!message.contains("CATALOG"));
    }

    #[test]
    fn codes_read_from_a_string_or_an_object_and_only_passing_trouble_retries() {
        assert_eq!(clip_error_code(&serde_json::json!({ "code": "TITLE_FAILED" })).as_deref(), Some("TITLE_FAILED"));
        assert_eq!(clip_error_code(&serde_json::json!(null)), None);
        assert!(!clip_error_message("TITLE_FAILED").1);
        assert!(!clip_error_message("UNAUTHORIZED").1);
        assert!(clip_error_message("CONTENT_CHECK_UNAVAILABLE").1);
        assert!(clip_error_message("RAW_MEDIA_NOT_FOUND").1);
        assert!(clip_error_message("SOMETHING_NEW").1);
    }
}

// Device code commands (kept for backward compatibility)
#[tauri::command]
pub async fn twitch_start_device_login(
    state: State<'_, AppState>,
) -> Result<DeviceCodeInfo, String> {
    TwitchService::start_device_login(&state)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn twitch_complete_device_login(
    device_code: String,
    state: State<'_, AppState>,
) -> Result<String, String> {
    let result = TwitchService::complete_device_login(&device_code, &state)
        .await
        .map_err(|e| e.to_string());
    if result.is_ok() {
        // A fresh login: clear any logged-out state and re-harvest the session
        // for the newly signed-in account on the next resolve.
        state.twitch_auth.on_account_changed().await;
        crate::services::auth_proxy::clear_entitlement_caches();
    }
    result
}

#[tauri::command]
pub async fn twitch_logout(state: State<'_, AppState>) -> Result<(), String> {
    // Rules sending as the signed-out accounts stop first and stay held until
    // this door returns (the push unregister inside `logout` takes seconds).
    let ids = crate::commands::accounts::sign_out_hook_ids();
    crate::services::member_stats::flush_members(&ids).await;
    let _leaving = crate::services::account_automations::before_accounts_removed(&ids).await;
    let result = TwitchService::logout().await.map_err(|e| e.to_string());
    // Reads stay logged-out (no fallback to the default store's lingering
    // cookie) until the next login, and cached entitlement is dropped.
    state.twitch_auth.on_logged_out().await;
    crate::services::auth_proxy::clear_entitlement_caches();
    // Channel points and drops run off a SEPARATE credential (its own device
    // login); clear it too so the watch heartbeat stops crediting the account
    // that just signed out.
    let _ = crate::services::drops_auth_service::DropsAuthService::logout().await;
    result
}

#[tauri::command]
pub async fn get_category_info(
    game_name: String,
    game_id: Option<String>,
) -> Result<Option<crate::models::stream::CategoryInfo>, String> {
    crate::services::category_tags::category_info_for(&game_name, game_id.as_deref()).await
}

/// Clear WebView2 browsing data (cookies, cache, etc.) to force re-login
/// This is used during migrations or when a full logout is required
#[tauri::command]
pub async fn clear_webview_data(app: AppHandle) -> Result<(), String> {
    use std::fs;
    use tauri::Manager;

    debug!("[CLEAR_WEBVIEW] Starting WebView2 data cleanup...");

    // Try multiple possible locations for WebView2 data
    let mut paths_to_clear = Vec::new();

    // 1. Tauri's app_data_dir (typically AppData/Local/com.streamnook.dev/)
    if let Ok(app_data_dir) = app.path().app_data_dir() {
        paths_to_clear.push(app_data_dir.join("EBWebView"));
    }

    // 2. Config directory (AppData/Roaming/StreamNook/)
    if let Some(config_dir) = dirs::config_dir() {
        paths_to_clear.push(config_dir.join("StreamNook").join("EBWebView"));
    }

    // 3. Local data directory (AppData/Local/)
    if let Some(local_dir) = dirs::data_local_dir() {
        paths_to_clear.push(local_dir.join("StreamNook").join("EBWebView"));
        paths_to_clear.push(local_dir.join("com.streamnook.dev").join("EBWebView"));
    }

    // 4. Roaming data directory
    if let Some(data_dir) = dirs::data_dir() {
        paths_to_clear.push(data_dir.join("StreamNook").join("EBWebView"));
    }

    let mut cleared_any = false;
    for webview_data_path in paths_to_clear {
        if webview_data_path.exists() {
            debug!(
                "[CLEAR_WEBVIEW] Found WebView2 data at: {:?}",
                webview_data_path
            );

            // Remove the entire WebView2 data directory
            if let Err(e) = fs::remove_dir_all(&webview_data_path) {
                error!(
                    "[CLEAR_WEBVIEW] Warning: Could not fully remove {:?}: {}",
                    webview_data_path, e
                );
            } else {
                debug!(
                    "[CLEAR_WEBVIEW] Successfully cleared: {:?}",
                    webview_data_path
                );
                cleared_any = true;
            }
        }
    }

    if !cleared_any {
        debug!("[CLEAR_WEBVIEW] No WebView2 data directories found to clear");
    }

    Ok(())
}

/// The WebView2 profile holding the active account's twitch.tv web session.
///
/// Both the login window and the subscribe window resolve through here so they
/// can never disagree about which session to show. When an account is linked
/// it's that account's own profile (adopting a freshly-staged first login if
/// one is waiting); before any account is recorded it's the staging profile the
/// login window writes to, which the first per-account window later adopts.
#[cfg(desktop)]
fn active_twitch_web_profile_dir() -> Result<PathBuf, String> {
    crate::services::twitch_service::active_twitch_web_profile_dir().map_err(|e| e.to_string())
}


/// JS injected into the Twitch webview so the URL bar tracks where the page
/// actually is. Twitch is a single-page app: after the first load most route
/// changes are `history.pushState`/`replaceState`/`popstate` with no document
/// load, so a top-level navigation hook alone would miss them. This reports
/// `location.href` on load and on each in-page navigation, deduped, to the
/// `report_login_popup_url` command, which pushes it into this window's bar.
/// Overlays whose page opens its sign-in in a new window, so that window must be
/// kept inside the overlay instead of escaping as a bare WebView2 popup.
///
/// Google does this: the overlay loads the full-page sign-in, but the account
/// picker arrives as a popup, and nothing in the app handled WebView2's
/// `NewWindowRequested`, so it landed as an undecorated window floating over the
/// desktop with the overlay sitting empty behind it. It reads as "the login opened
/// outside the overlay", and it only LOOKS fixed when the app is maximized,
/// because then the stray window happens to land on top of the app.
///
/// Deliberately a LIST rather than blanket behaviour: the Twitch subscribe panel
/// is an overlay too, and payment flows use popups legitimately, so swallowing
/// every new window could break checkout. Twitch and Kick sign-in are full-page
/// and never needed this.
///
/// `test` is in the cfg because `overlay_script_tests` below asserts on this
/// list on every platform, including the macOS CI job.
#[cfg(any(windows, test))]
const CONTAIN_POPUPS_IN_OVERLAY: &[&str] = &["youtube-login"];

/// Overlays whose sign-in hands off to a provider popup that answers the page
/// that OPENED it, so the popup has to be a real window that keeps
/// `window.opener`. Navigating the overlay to it, the way the YouTube sign-in
/// contains its account picker, would cut that link and the sign-in would
/// finish into nothing.
///
/// TikTok's page does this for Apple (`appleid.apple.com/auth/authorize` with
/// `response_mode=web_message`) and Google (`accounts.google.com` with
/// `redirect_uri=gis_transform`). Unhandled, both were refused and TikTok
/// said `popup_blocked_by_browser`.
///
/// On Linux the CEF runtime never consults a builder's `on_new_window` (a
/// webview that installs one only gets its popups denied), so the same list
/// drives the process-wide popup policy in `linux_cef` instead, and the popup
/// is a native Chromium window on the overlay's profile.
#[cfg(any(desktop, test))]
pub(crate) const OPENER_POPUPS_IN_OVERLAY: &[&str] = &["tiktok-login"];

#[cfg(desktop)]
static SIGN_IN_POPUP_SEQ: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(1);

/// Every sign-in popup of an overlay starts with this. No capability names it,
/// so a provider's page gets no bridge into the app.
#[cfg(any(desktop, test))]
fn sign_in_popup_prefix(owner_label: &str) -> String {
    format!("{owner_label}-popup-")
}

#[cfg(any(desktop, test))]
fn sign_in_popup_label(owner_label: &str, n: u64) -> String {
    format!("{}{n}", sign_in_popup_prefix(owner_label))
}

/// Open a sign-in popup as a real window: placed and sized as the page asked,
/// owned by the overlay so it stays above it, and sharing the overlay's web
/// profile through `window_features`, so the session the provider completes
/// lands in the cookie jar the sign-in reads.
///
/// Not on Linux: the CEF runtime opens the popup itself under the policy in
/// `linux_cef`, and a builder that installs this handler would get every
/// popup denied instead.
#[cfg(all(desktop, not(target_os = "linux")))]
fn sign_in_popup(
    app: &AppHandle,
    owner_label: &str,
    url: tauri::Url,
    features: tauri::webview::NewWindowFeatures,
) -> crate::rt::NewWindowResponse {
    use crate::rt::NewWindowResponse;

    // A provider's page is https; a scripted popup starts blank and is pointed
    // somewhere afterwards. Nothing else gets a window.
    if url.scheme() != "https" && url.as_str() != "about:blank" {
        log::warn!("[overlay] refused a popup to {}", url);
        return NewWindowResponse::Deny;
    }
    let n = SIGN_IN_POPUP_SEQ.fetch_add(1, std::sync::atomic::Ordering::Relaxed);
    let label = sign_in_popup_label(owner_label, n);
    let Ok(blank) = "about:blank".parse() else {
        return NewWindowResponse::Deny;
    };
    let builder = crate::rt::WebviewWindowBuilder::new(app, &label, WebviewUrl::External(blank))
        .window_features(features)
        .title("Sign in")
        .on_document_title_changed(|window, title| {
            let _ = window.set_title(&title);
        })
        .skip_taskbar(true)
        .focused(true);
    let builder = match app.get_webview_window(owner_label) {
        Some(owner) => match builder.parent(&owner) {
            Ok(b) => b,
            Err(e) => {
                error!("[overlay] couldn't own the sign-in popup to '{}': {}", owner_label, e);
                return NewWindowResponse::Deny;
            }
        },
        None => builder,
    };
    match builder.build() {
        Ok(window) => {
            debug!("[overlay] sign-in popup '{}' -> {}", label, url);
            NewWindowResponse::Create { window }
        }
        Err(e) => {
            error!("[overlay] couldn't open the sign-in popup: {}", e);
            NewWindowResponse::Deny
        }
    }
}

/// Make a popup from `win`'s page navigate the overlay itself instead of opening a
/// separate window.
///
/// This is done NATIVELY rather than by overriding `window.open` in the injected
/// script, because a script override only covers the frame it runs in and Google's
/// sign-in prompt is raised from a CROSS-ORIGIN iframe. That frame can neither be
/// reached by a top-frame override nor navigate the top document itself, so the
/// script approach silently leaves the popup escaping. `NewWindowRequested` fires
/// for the whole webview whichever frame asked, which is why it is the right seam.
#[cfg(windows)]
fn contain_overlay_popups(win: &crate::rt::WebviewWindow) {
    use webview2_com::take_pwstr;
    use webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2;
    use webview2_com::NewWindowRequestedEventHandler;
    use windows::core::{HSTRING, PWSTR};

    let dispatched = win.with_webview(|platform_webview| unsafe {
        let core = match platform_webview.controller().CoreWebView2() {
            Ok(c) => c,
            Err(e) => {
                error!("[overlay] no CoreWebView2 to contain popups on: {}", e);
                return;
            }
        };
        // webview2-com 0.38 types the registration token as a plain i64.
        let mut token: i64 = 0;
        let handler = NewWindowRequestedEventHandler::create(Box::new(
            move |sender: Option<ICoreWebView2>, args| {
                let (Some(sender), Some(args)) = (sender, args) else {
                    return Ok(());
                };
                let mut uri = PWSTR::null();
                args.Uri(&mut uri as *mut PWSTR)?;
                let target = take_pwstr(uri);
                // A scripted popup (`window.open('')` then document.write) has no
                // real URL. Navigating the overlay to about:blank would wipe the
                // page the user is on, which is worse than the stray window, so
                // leave those unhandled for WebView2 to open as it always did.
                if target.is_empty() || target.starts_with("about:") {
                    debug!("[overlay] popup has no URL ('{}'); left to WebView2", target);
                    return Ok(());
                }
                // Claim the request BEFORE navigating: leaving it unhandled lets
                // WebView2 open its own window too, showing the page twice.
                args.SetHandled(true)?;
                debug!("[overlay] popup contained -> {}", target);
                sender.Navigate(&HSTRING::from(target))?;
                Ok(())
            },
        ));
        if let Err(e) = core.add_NewWindowRequested(&handler, &mut token) {
            error!("[overlay] add_NewWindowRequested failed: {}", e);
        }
    });
    // with_webview posts to the UI thread; a failure here means the hook was never
    // installed, so say so rather than leaving a silent gap.
    if let Err(e) = dispatched {
        error!("[overlay] couldn't reach the webview to contain popups: {}", e);
    }
}

#[cfg(desktop)]
fn spa_url_report_script(window_label: &str, is_overlay: bool) -> String {
    let label = serde_json::to_string(window_label).unwrap_or_else(|_| "\"\"".to_string());
    // For the in-app overlay there's no close button, so Esc dismisses it even while
    // focus is in the Twitch page. A separate window (subscribe) has its own close.
    let escape = if is_overlay {
        "\n  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { try { window.__TAURI_INTERNALS__.invoke('close_login_overlay', { label: label }); } catch (e) {} } });"
    } else {
        ""
    };
    format!(
        r#"(function() {{
  var label = {label};
  var last = "";
  function report() {{
    try {{
      if (window.top !== window.self) return;
      var u = location.href;
      if (!u || u === "about:blank") return;
      if (u === last) return;
      last = u;
      window.__TAURI_INTERNALS__.invoke('report_login_popup_url', {{ windowLabel: label, url: u }});
    }} catch (e) {{}}
  }}
  var _push = history.pushState;
  history.pushState = function() {{ var r = _push.apply(this, arguments); report(); return r; }};
  var _replace = history.replaceState;
  history.replaceState = function() {{ var r = _replace.apply(this, arguments); report(); return r; }};
  window.addEventListener('popstate', report);
  window.addEventListener('hashchange', report);
  report();
  setTimeout(report, 800);{escape}
}})();"#
    )
}

/// Forward the live page URL to the React address bar. Called by the injected
/// reporter in the Twitch webview on load and on each in-page navigation. The bar
/// is now part of the React app, so this emits an event keyed by overlay label
/// instead of poking a second webview.
#[cfg(desktop)]
#[tauri::command]
pub fn report_login_popup_url(app: AppHandle, window_label: String, url: String) {
    use tauri::Emitter;

    // The drops grant lands with its credential on the fragment. Take it here and
    // return WITHOUT emitting: the overlay renders this url in a bar, and a token
    // must never be painted on screen.
    if window_label == "drops-login" {
        if let Some(token) =
            crate::services::drops_auth_service::DropsAuthService::access_token_from_redirect(&url)
        {
            let app = app.clone();
            tauri::async_runtime::spawn(async move {
                let outcome =
                    crate::services::drops_auth_service::DropsAuthService::store_access_token(token)
                        .await;
                dismiss_login_overlay(&app, "drops-login");
                let _ = match outcome {
                    Ok(()) => app.emit("drops-login-complete", ()),
                    Err(e) => app.emit("drops-login-error", e.to_string()),
                };
            });
            return;
        }
    }

    let _ = app.emit(
        "twitch-overlay-url",
        serde_json::json!({ "label": window_label, "url": url }),
    );
}

/// Open the Twitch page for an in-app overlay (login, drops sign-in, or subscribe) as
/// a SEPARATE borderless window owned by the main window, positioned at the screen
/// rect the React overlay measured. React draws all the chrome (the read-only URL
/// bar, and for subscribe the centered panel frame); this window is only the Twitch
/// page, which can't be an iframe.
///
/// It is a top-level *owned* window, NOT a child composited onto the main window via
/// `add_child`. A composited child wedges the main window's UI thread when the
/// Alt+Tab switcher (a fullscreen overlay) occludes it: that was the 8.0.8 login
/// "Not Responding". An owned top-level window has its own windowed WebView2
/// controller (the same hosting that never froze pre-8.0.8), stays above the main
/// window, and is hidden/destroyed with it. `x`/`y` are screen coords (the React
/// chrome lives on the main window, so the frontend adds the main window's client
/// origin to the body rect before calling here).
#[cfg(desktop)]
#[tauri::command]
pub async fn mount_twitch_overlay(
    app: AppHandle,
    label: String,
    url: String,
    x: f64,
    y: f64,
    width: f64,
    height: f64,
    // Which persistent web profile backs the overlay. Absent = the active Twitch
    // account's, which is every existing caller. Other platforms name their own
    // so a sign-in lands in the right cookie jar.
    profile: Option<String>,
) -> Result<(), String> {
    // First, before any early return: this overlay's held open is delivered,
    // so a failed mount never leaves a request to replay.
    PENDING_OVERLAY.clear_if(&label);
    use crate::rt::WebviewWindowBuilder;

    debug!(
        "[overlay] open '{}' at screen ({}, {}) {}x{} -> {}",
        label, x, y, width, height, url
    );

    // Replace any stale window under this label so a reopen is clean.
    if let Some(existing) = app.get_webview_window(&label) {
        let _ = existing.close();
    }

    let main = app
        .get_webview_window("main")
        .ok_or_else(|| "main window not found".to_string())?;
    let profile = match profile.as_deref() {
        Some("kick-account") => crate::services::providers::kick::account_profile_dir(&app),
        Some("youtube-account") => crate::services::youtube_auth_service::youtube_profile_dir(),
        Some("tiktok-account") => crate::services::tiktok_auth_service::tiktok_profile_dir(),
        _ => active_twitch_web_profile_dir()?,
    };
    let parsed = url.parse().map_err(|e| format!("Invalid URL: {}", e))?;

    let mut builder = WebviewWindowBuilder::new(&app, label.clone(), WebviewUrl::External(parsed))
        .data_directory(profile)
        .initialization_script(spa_url_report_script(&label, true))
        .decorations(false)
        .shadow(false)
        .skip_taskbar(true)
        .position(x, y)
        .inner_size(width.max(1.0), height.max(1.0))
        .focused(true);

    // Kick's consent redirect targets a fixed http://localhost:3000/callback.
    // Read the code off the navigation here rather than out of a socket: the
    // port belongs to whatever claimed it first on the user's machine, and the
    // sign-in must not depend on winning that race. Cancelling the navigation
    // also keeps a connection error off the screen at the last step.
    if label == "kick-login" {
        builder = builder.on_navigation(|url| {
            !crate::services::kick_auth_service::capture_redirect(url.as_str())
        });
    }

    // Provider popups that must keep their opener (see OPENER_POPUPS_IN_OVERLAY).
    // Linux: the CEF runtime never calls this handler; the popup policy in
    // linux_cef allows these overlays' popups process-wide instead.
    #[cfg(not(target_os = "linux"))]
    if OPENER_POPUPS_IN_OVERLAY.contains(&label.as_str()) {
        let popup_app = app.clone();
        let owner = label.clone();
        builder = builder
            .on_new_window(move |url, features| sign_in_popup(&popup_app, &owner, url, features));
    }

    // Owned by the main window: it stays above it, hides with it, and is not a
    // task of its own. The CEF runtime answers `parent()` with an error on
    // Linux, so there the ownership is written onto the X window after the
    // build (WM_TRANSIENT_FOR, which is what GTK's `parent` set underneath).
    #[cfg(not(target_os = "linux"))]
    let builder = builder
        .parent(&main)
        .map_err(|e| format!("Failed to own overlay to main window: {}", e))?;
    let win = builder.build().map_err(|e| {
        let msg = format!("Failed to open Twitch overlay window: {}", e);
        error!("[overlay] {}", msg);
        msg
    })?;
    #[cfg(target_os = "linux")]
    {
        if let Err(e) = crate::linux_x11::make_transient_for(&win, &main) {
            warn!("[overlay] couldn't make '{}' transient for the main window: {}", label, e);
        }
        linux_overlays::mounted(&label);
    }

    // The content sits inside React's rounded panel frame, so it must be a crisp
    // rectangle; suppress the DWM rounded corners Win11 gives borderless windows.
    #[cfg(windows)]
    square_window_corners(&win);

    // Keep this overlay's own popups inside it, for the platforms that need it.
    #[cfg(windows)]
    if CONTAIN_POPUPS_IN_OVERLAY.contains(&label.as_str()) {
        contain_overlay_popups(&win);
    }

    debug!("[overlay] open '{}' ok", label);
    // Tag the hang watchdog with what's on screen, so a "Not Responding" report names
    // the overlay and URL that were up when the UI thread wedged.
    crate::services::ui_hang_watchdog::set_active_overlay(Some(format!("{label} @ {url}")));
    Ok(())
}

/// Suppress the rounded corners DWM applies to borderless windows on Windows 11, so
/// the overlay content reads as a crisp rectangle inside React's rounded panel frame.
#[cfg(windows)]
#[cfg(desktop)]
fn square_window_corners(win: &crate::rt::WebviewWindow) {
    use std::ffi::c_void;
    use windows::Win32::Foundation::HWND;
    use windows::Win32::Graphics::Dwm::{
        DwmSetWindowAttribute, DWMWA_WINDOW_CORNER_PREFERENCE, DWMWCP_DONOTROUND,
    };
    if let Ok(h) = win.hwnd() {
        let pref = DWMWCP_DONOTROUND;
        unsafe {
            let _ = DwmSetWindowAttribute(
                HWND(h.0),
                DWMWA_WINDOW_CORNER_PREFERENCE,
                &pref as *const _ as *const c_void,
                std::mem::size_of_val(&pref) as u32,
            );
        }
    }
}

/// Reposition/resize the overlay window to the screen rect React measured. Called when
/// the main window moves or resizes so the content keeps tracking the chrome.
#[cfg(desktop)]
#[tauri::command]
pub async fn set_twitch_overlay_bounds(app: AppHandle, label: String, x: f64, y: f64, width: f64, height: f64) {
    use tauri::{LogicalPosition, LogicalSize};
    if let Some(win) = app.get_webview_window(&label) {
        let _ = win.set_position(LogicalPosition::new(x, y));
        let _ = win.set_size(LogicalSize::new(width.max(1.0), height.max(1.0)));
    }
}

/// Show/hide the overlay window. The owned window already hides with the main window
/// on minimize; this stays as a belt-and-suspenders driven from React on
/// `visibilitychange`, and toggles the whole window (no per-webview controller call
/// that could touch native state from a window-event path).
#[cfg(desktop)]
#[tauri::command]
pub async fn set_twitch_overlay_visible(app: AppHandle, label: String, visible: bool) {
    if let Some(win) = app.get_webview_window(&label) {
        let _ = if visible { win.show() } else { win.hide() };
    }
}

/// Close the overlay's Twitch window and tell the React overlay to clear its chrome.
/// Safe to call when nothing is open (no-op). Driven from the backend on login success
/// AND from the frontend (Esc, close, completion), so dismissal never hangs on
/// frontend timing.
#[cfg(desktop)]
pub fn dismiss_login_overlay(app: &AppHandle, label: &str) {
    use tauri::Emitter;
    // A dismissed overlay's held open must not come back on the next mount.
    PENDING_OVERLAY.clear_if(label);
    if let Some(win) = app.get_webview_window(label) {
        let _ = win.close();
    }
    // Its sign-in popups go with it. A provider page usually closes itself once
    // it has answered, but one left open would float over the app afterwards.
    let popup_prefix = sign_in_popup_prefix(label);
    for (popup_label, popup) in app.webview_windows() {
        if popup_label.starts_with(&popup_prefix) {
            let _ = popup.close();
        }
    }
    crate::services::ui_hang_watchdog::set_active_overlay(None);
    // A Twitch approval waiting on this overlay learns it is gone.
    if label == "drops-login" {
        crate::services::twitch_approval::sheet_dismissed();
    }
    // Back from Twitch's bits page: a purchase changed the balance.
    if label.starts_with("bits-") {
        crate::commands::bits::refresh_balance_after_purchase(app);
    }
    // Back from Twitch's Donate page: a donation changed the total.
    if let Some(login) = charity_login_of_label(label) {
        crate::services::channel_state::charity_panel_closed(login);
    }
    let _ = app.emit("twitch-overlay-close", serde_json::json!({ "label": label }));
}

/// Command form for the frontend completion / Esc handlers.
#[cfg(desktop)]
#[tauri::command]
pub fn close_login_overlay(app: AppHandle, label: String) {
    dismiss_login_overlay(&app, &label);
}

/// The half of window ownership that `WM_TRANSIENT_FOR` does not cover on
/// Linux. An owned overlay on Windows hides when the main window hides (close
/// to tray) and is destroyed with it; a transient X window is only iconified
/// with its owner, so a hidden main would leave the overlay floating over the
/// desktop. These keep the overlays with the main window instead.
#[cfg(target_os = "linux")]
pub mod linux_overlays {
    use crate::rt::AppHandle;
    use std::sync::Mutex;
    use tauri::Manager;

    /// Labels `mount_twitch_overlay` has opened; a closed one is skipped.
    static MOUNTED: Mutex<Vec<String>> = Mutex::new(Vec::new());
    /// The overlays `hide_with_main` hid, to show again with the main window.
    static HIDDEN_WITH_MAIN: Mutex<Vec<String>> = Mutex::new(Vec::new());

    pub fn mounted(label: &str) {
        if let Ok(mut mounted) = MOUNTED.lock() {
            if !mounted.iter().any(|l| l == label) {
                mounted.push(label.to_string());
            }
        }
    }

    fn open_overlays(app: &AppHandle) -> Vec<(String, crate::rt::WebviewWindow)> {
        let Ok(mut mounted) = MOUNTED.lock() else {
            return Vec::new();
        };
        mounted.retain(|label| app.get_webview_window(label).is_some());
        mounted
            .iter()
            .filter_map(|label| app.get_webview_window(label).map(|w| (label.clone(), w)))
            .collect()
    }

    /// The main window is hiding: hide every overlay that is showing.
    pub fn hide_with_main(app: &AppHandle) {
        let mut hidden = Vec::new();
        for (label, window) in open_overlays(app) {
            if window.is_visible().unwrap_or(false) && window.hide().is_ok() {
                hidden.push(label);
            }
        }
        if !hidden.is_empty() {
            log::debug!("[overlay] hidden with the main window: {hidden:?}");
        }
        if let Ok(mut h) = HIDDEN_WITH_MAIN.lock() {
            h.extend(hidden);
        }
    }

    /// The main window is back: show what `hide_with_main` hid.
    pub fn show_with_main(app: &AppHandle) {
        let labels = HIDDEN_WITH_MAIN.lock().map(|mut h| std::mem::take(&mut *h)).unwrap_or_default();
        for label in labels {
            if let Some(window) = app.get_webview_window(&label) {
                let _ = window.show();
            }
        }
    }

    /// The main window is gone: its overlays go with it.
    pub fn close_with_main(app: &AppHandle) {
        if let Ok(mut h) = HIDDEN_WITH_MAIN.lock() {
            h.clear();
        }
        for (label, _) in open_overlays(app) {
            super::dismiss_login_overlay(app, &label);
        }
    }
}

/// What `twitch-overlay-open` carries: the overlay's label, its page, "fullbody"
/// or "panel", and the web profile (`None` = the active Twitch account's). A
/// held open (`take_pending_overlay_open`) answers in this same shape, so a
/// Kick or YouTube subscribe comes back with its own profile.
#[derive(serde::Serialize, Clone, Debug, PartialEq)]
pub struct OverlayOpenRequest {
    pub label: String,
    pub url: String,
    pub mode: String,
    pub profile: Option<String>,
}

impl OverlayOpenRequest {
    fn new(label: &str, url: &str, mode: &str, profile: Option<&str>) -> Self {
        Self {
            label: label.to_string(),
            url: url.to_string(),
            mode: mode.to_string(),
            profile: profile.map(str::to_string),
        }
    }
}

/// How long a held Donate or Subscribe open can still be taken.
#[cfg(desktop)]
const PENDING_OVERLAY_FOR: std::time::Duration = std::time::Duration::from_secs(60);

/// The newest Donate or Subscribe open, held in case no page heard it. The
/// panel lives only in the main window, which `show_main_window` may have just
/// recreated (or whose page may still be loading), so the emit can land before
/// any listener; `TwitchOverlay` takes it once its listeners are up. Every press
/// fills it, delivery clears it (the panel's mount or dismissal names its
/// label), and a take always clears it and answers only within a minute, so
/// nothing stale ever opens by itself.
#[cfg(desktop)]
pub(crate) struct PendingOverlay(std::sync::Mutex<Option<(OverlayOpenRequest, std::time::Instant)>>);

#[cfg(desktop)]
impl PendingOverlay {
    pub(crate) const fn new() -> Self {
        Self(std::sync::Mutex::new(None))
    }

    fn slot(&self) -> std::sync::MutexGuard<'_, Option<(OverlayOpenRequest, std::time::Instant)>> {
        self.0.lock().unwrap_or_else(|p| p.into_inner())
    }

    /// A press: hold its open (a newer press replaces an older one).
    pub(crate) fn fill(&self, req: OverlayOpenRequest) {
        *self.slot() = Some((req, std::time::Instant::now()));
    }

    /// The held open if it was filled within the last minute. Always clears it.
    pub(crate) fn take(&self, now: std::time::Instant) -> Option<OverlayOpenRequest> {
        let (req, at) = self.slot().take()?;
        (now.saturating_duration_since(at) <= PENDING_OVERLAY_FOR).then_some(req)
    }

    /// The overlay `label` was delivered (mounted) or dismissed: its open is done.
    pub(crate) fn clear_if(&self, label: &str) {
        let mut slot = self.slot();
        if slot.as_ref().is_some_and(|(req, _)| req.label == label) {
            *slot = None;
        }
    }
}

#[cfg(desktop)]
static PENDING_OVERLAY: PendingOverlay = PendingOverlay::new();

/// The Donate or Subscribe open no page may have heard (the main window was
/// recreated for it, or was still loading). `TwitchOverlay` asks once its
/// listeners are up and applies it only when no overlay is open. Clears it; an
/// open older than a minute answers nothing.
#[cfg(desktop)]
#[tauri::command]
pub fn take_pending_overlay_open() -> Option<OverlayOpenRequest> {
    PENDING_OVERLAY.take(std::time::Instant::now())
}

/// Tell the React overlay to take over the app body (or, for subscribe, a centered
/// panel) with a Twitch page. React renders the chrome and mounts the single Twitch
/// webview at the rect it measures. `mode` is "fullbody" (login, drops) or "panel"
/// (subscribe).
#[cfg(desktop)]
fn emit_overlay_open(app: &AppHandle, label: &str, url: &str, mode: &str) -> Result<(), String> {
    emit_overlay_open_with(app, label, url, mode, None)
}

/// As above, naming the web profile the overlay should use. The frontend passes
/// it straight back to `mount_twitch_overlay`.
pub(crate) fn emit_overlay_open_with(
    app: &AppHandle,
    label: &str,
    url: &str,
    mode: &str,
    profile: Option<&str>,
) -> Result<(), String> {
    use tauri::Emitter;
    app.emit(
        "twitch-overlay-open",
        OverlayOpenRequest::new(label, url, mode, profile),
    )
    .map_err(|e| e.to_string())
}

/// Take over the app body with the Twitch device-code login, isolated to the active
/// account's web profile. A per-account profile means a re-login lands on the same
/// account and can't silently inherit a different account's web session. The React
/// overlay shows the live URL in a bar at the top.
#[cfg(desktop)]
#[tauri::command]
pub fn open_twitch_login_window(app: AppHandle, url: String) -> Result<(), String> {
    emit_overlay_open(&app, "twitch-login", &url, "fullbody")
}

/// The memberships (`/join`) page for a YouTube identifier.
///
/// A handle or a UC id addresses the channel directly. A bare VIDEO id does not,
/// and that is the common case here: a YouTube stream opened from a browse row is
/// addressed by video id, because that is what resolves to the broadcast. The chat
/// adapter caches the owning channel id when it resolves a stream, so the watched
/// case is a cache hit; None when nothing has resolved that id yet, which the
/// caller reports rather than opening a page for the wrong channel.
fn youtube_join_url(identifier: &str) -> Option<String> {
    let id = identifier.trim();
    if let Some(handle) = id.strip_prefix('@') {
        return Some(format!("https://www.youtube.com/@{}/join", handle));
    }
    if id.starts_with("UC") && id.len() == 24 {
        return Some(format!("https://www.youtube.com/channel/{}/join", id));
    }
    let channel_id = crate::services::providers::youtube::channel_meta(id)?.user_id?;
    Some(format!("https://www.youtube.com/channel/{}/join", channel_id))
}

/// Open the Twitch subscribe page for a channel as a centered in-app panel, isolated
/// to the active (main) account's web profile so you subscribe as the account you
/// watch and stream as. Returns the overlay label so the caller can dismiss it when a
/// subscription is detected. The panel header shows the live URL.
///
/// Async: it may recreate the main window (`show_main_window`), and a sync
/// command runs on the main thread, where building a window deadlocks on
/// Windows. Callers invoke it exactly as before.
#[cfg(desktop)]
#[tauri::command]
pub async fn open_subscribe_window(
    app: AppHandle,
    channel_login: String,
    title: Option<String>,
    // Which platform the channel is on. Absent = twitch, so every existing
    // caller is unchanged.
    provider: Option<String>,
) -> Result<String, String> {
    let _ = title; // the panel header shows the live URL, not a window title
    let label = format!(
        "subscribe-{}-{}",
        channel_login,
        chrono::Utc::now().timestamp_millis()
    );
    let (url, profile) = subscribe_target(provider.as_deref(), &channel_login)?;
    // The panel lives only in the main window, and this press may come from a
    // MultiChat popout or `/gift` with main hidden, minimized or destroyed by
    // Go Live. Held first (a main window recreated here takes it on mount),
    // then main comes forward, then the live page hears it.
    PENDING_OVERLAY.fill(OverlayOpenRequest::new(&label, &url, "panel", profile));
    crate::show_main_window(&app);
    emit_overlay_open_with(&app, &label, &url, "panel", profile)?;
    Ok(label)
}

/// The phone's Subscribe: the platform's own checkout in the login overlay
/// (Android) or sheet (iPhone). Either shares the app's one cookie jar, which
/// already holds the Twitch session from sign-in and the Kick session from
/// Kick sign-in, so the checkout opens as the signed-in account. Async so the
/// plugin call stays off the main thread. Returns a label for parity with
/// desktop; Android closes the overlay with `close_mobile_login`, the iPhone
/// sheet is closed by the person.
#[cfg(mobile)]
#[tauri::command]
pub async fn open_subscribe_window(
    app: AppHandle,
    channel_login: String,
    title: Option<String>,
    provider: Option<String>,
) -> Result<String, String> {
    let (url, _) = subscribe_target(provider.as_deref(), &channel_login)?;
    let title = title.unwrap_or_else(|| format!("Subscribe to {}", channel_login));
    #[cfg(target_os = "android")]
    crate::twitch_login_plugin::open_overlay(&app, &url, &title)?;
    #[cfg(target_os = "ios")]
    crate::services::ios_sheet::open_overlay(&app, &url, &title)?;
    Ok(format!("subscribe-{}", channel_login))
}

/// Twitch's own Donate page for a channel's charity fundraiser.
fn charity_url(channel_login: &str) -> Result<String, String> {
    let login = channel_login.trim().trim_start_matches('#').to_ascii_lowercase();
    if login.is_empty() || !login.chars().all(|c| c.is_ascii_alphanumeric() || c == '_') {
        return Err("Not a Twitch channel".to_string());
    }
    Ok(format!("https://www.twitch.tv/charity/{login}"))
}

/// The overlay label the Donate panel opens under; the login comes back out
/// of it when the panel closes (`charity_login_of_label`).
fn charity_label(channel_login: &str) -> String {
    format!(
        "charity-{}-{}",
        channel_login.trim().to_ascii_lowercase(),
        chrono::Utc::now().timestamp_millis()
    )
}

/// The channel a Donate panel's label was opened for. Twitch logins hold no
/// `-`, so the login is everything between the prefix and the last `-`.
#[cfg(any(desktop, test))]
fn charity_login_of_label(label: &str) -> Option<&str> {
    let rest = label.strip_prefix("charity-")?;
    let (login, stamp) = rest.rsplit_once('-')?;
    (!login.is_empty() && stamp.chars().all(|c| c.is_ascii_digit())).then_some(login)
}

/// Donate to a channel's charity fundraiser (Twitch Charity, "Together for
/// Good"): Twitch's own Donate page, `twitch.tv/charity/<login>`, as a centered
/// in-app panel in the active account's web profile, exactly as Subscribe
/// opens `/subs/<login>`. The amount, payment and checkout are all Twitch's;
/// the app never sees them. Closing the panel reads the total again.
///
/// Async for the same reason as `open_subscribe_window`: the fundraiser card
/// sits in MultiChat popouts too, so this may recreate the main window.
#[cfg(desktop)]
#[tauri::command]
pub async fn open_charity_window(app: AppHandle, channel_login: String) -> Result<String, String> {
    let url = charity_url(&channel_login)?;
    let label = charity_label(&channel_login);
    // Held first (a main window recreated here takes it on mount), then main
    // comes forward, then the live page hears it.
    PENDING_OVERLAY.fill(OverlayOpenRequest::new(&label, &url, "panel", None));
    crate::show_main_window(&app);
    emit_overlay_open_with(&app, &label, &url, "panel", None)?;
    Ok(label)
}

/// The phone's Donate: the same Twitch page in the login overlay (Android) or
/// sheet (iPhone), which share the app's cookie jar and its Twitch session.
/// Neither tells Rust when the person closes it, so a watch asks whether it is
/// still open and reads the fundraiser's total again once it closes, as the
/// desktop panel's close does.
#[cfg(mobile)]
#[tauri::command]
pub async fn open_charity_window(app: AppHandle, channel_login: String) -> Result<String, String> {
    #[cfg(target_os = "android")]
    use crate::twitch_login_plugin as overlay;
    #[cfg(target_os = "ios")]
    use crate::services::ios_sheet as overlay;

    let url = charity_url(&channel_login)?;
    let title = "Donate";
    #[cfg(target_os = "android")]
    crate::twitch_login_plugin::open_overlay(&app, &url, title)?;
    #[cfg(target_os = "ios")]
    crate::services::ios_sheet::open_overlay(&app, &url, title)?;
    let login = channel_login.trim().trim_start_matches('#').to_ascii_lowercase();
    let watched = app.clone();
    tauri::async_runtime::spawn(async move {
        if watch_panel_close(move || overlay::overlay_is_open(&watched), PANEL_POLL, PANEL_WATCH_CAP).await {
            crate::services::channel_state::charity_panel_closed(&login);
        }
    });
    Ok(charity_label(&channel_login))
}

/// How often a phone's Donate panel is asked whether it is still open, and
/// for how long at most.
#[cfg(any(mobile, test))]
const PANEL_POLL: std::time::Duration = std::time::Duration::from_secs(2);
#[cfg(any(mobile, test))]
const PANEL_WATCH_CAP: std::time::Duration = std::time::Duration::from_secs(30 * 60);
/// A panel not seen open within this many looks never opened: the watch stops.
#[cfg(any(mobile, test))]
const PANEL_OPEN_WITHIN: u32 = 5;

/// Watch a panel the shell gives no close hook for. Waits one `period` first
/// (the panel is still coming up), then asks `is_open` every `period`. True
/// once a "closed" follows an "open" (the caller refreshes once); false when
/// it was not seen open within the first `PANEL_OPEN_WITHIN` looks, or is
/// still open at `cap`.
#[cfg(any(mobile, test))]
async fn watch_panel_close(is_open: impl Fn() -> bool, period: std::time::Duration, cap: std::time::Duration) -> bool {
    let mut waited = std::time::Duration::ZERO;
    let mut looks = 0u32;
    let mut seen_open = false;
    while waited < cap {
        tokio::time::sleep(period).await;
        waited += period;
        looks += 1;
        if is_open() {
            seen_open = true;
        } else if seen_open {
            return true;
        } else if looks >= PANEL_OPEN_WITHIN {
            return false;
        }
    }
    false
}

/// A channel's charity fundraiser, for a surface no open chat watches (the
/// channel state carries it for every chat that is open). `None` when the
/// channel runs none.
#[tauri::command]
pub async fn channel_charity_campaign(
    channel_login: String,
) -> Result<Option<crate::services::charity::CharityCampaign>, String> {
    crate::services::charity::channel_campaign(&channel_login, false).await
}

/// Each platform's subscribe page, and the signed-in web profile the desktop
/// opens it in: subscribing has to happen as the account the user is actually
/// signed in as on that platform.
fn subscribe_target(
    provider: Option<&str>,
    channel_login: &str,
) -> Result<(String, Option<&'static str>), String> {
    Ok(match provider {
        Some("kick") => (
            format!("https://kick.com/{}/subscribe", channel_login),
            Some("kick-account"),
        ),
        // YouTube's paid tier is channel MEMBERSHIP, so `/join` is the page that
        // matches what Subscribe means on Twitch and Kick (its own free "subscribe"
        // button costs nothing and is not what this control is for).
        Some("youtube") => (
            youtube_join_url(channel_login).ok_or_else(|| {
                "Couldn't work out which YouTube channel to open memberships for".to_string()
            })?,
            Some("youtube-account"),
        ),
        _ => (format!("https://www.twitch.tv/subs/{}", channel_login), None),
    })
}

/// Open YouTube's own channel switcher as an in-app panel, in the app's YouTube
/// web profile.
///
/// A Google account can own several YouTube channels (Google calls the extra ones
/// brand accounts), and each is a SEPARATE identity with its own subscriptions,
/// memberships and moderator powers. Google's sign-in picks an ACCOUNT and never a
/// CHANNEL, so signing in always lands on the default one. Before this, the only
/// route to the others was the account switcher buried inside a channel's membership
/// sheet, which meant opening Join on some unrelated streamer, closing it, switching,
/// and opening it again. A user reported exactly that, having found it themselves.
///
/// Deliberately YouTube's own page rather than a picker of our own. Switching here
/// changes the real session, so the served page and `youtube_auth_service`'s identity
/// probe agree. A local picker would store a choice that the next re-harvest would
/// read off the page and silently overwrite, because the probe treats the page as the
/// source of truth. This also gets multiple Google logins and "add account" right for
/// free, and stays right when YouTube changes the flow.
///
/// CLOSING the panel is what applies it: `TwitchOverlay` re-reads the identity when
/// any `youtube-account` overlay closes, and re-imports the follow list if the active
/// channel changed.
#[cfg(desktop)]
#[tauri::command]
pub fn open_youtube_channel_switcher(app: AppHandle) -> Result<String, String> {
    let label = format!("youtube-switch-{}", chrono::Utc::now().timestamp_millis());
    emit_overlay_open_with(
        &app,
        &label,
        "https://www.youtube.com/channel_switcher",
        "panel",
        Some("youtube-account"),
    )?;
    Ok(label)
}

/// Check if stored credentials exist (for showing appropriate toasts)
#[tauri::command]
pub async fn has_stored_credentials() -> Result<bool, String> {
    Ok(TwitchService::has_stored_credentials().await)
}

#[tauri::command]
pub async fn get_followed_streams(state: State<'_, AppState>) -> Result<Vec<TwitchStream>, String> {
    TwitchService::get_followed_streams(&state)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn get_channel_info(
    channel_name: String,
    state: State<'_, AppState>,
) -> Result<ChannelInfo, String> {
    TwitchService::get_channel_info(&channel_name, &state)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn get_user_info(_state: State<'_, AppState>) -> Result<UserInfo, String> {
    TwitchService::get_user_info()
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn get_recommended_streams(
    state: State<'_, AppState>,
) -> Result<Vec<TwitchStream>, String> {
    let mut streams = TwitchService::get_recommended_streams(&state)
        .await
        .map_err(|e| e.to_string())?;
    crate::services::hidden_channels::retain_twitch(&mut streams, crate::services::hidden_channels::Realm::Browse);
    Ok(streams)
}

#[tauri::command]
pub async fn get_recommended_streams_paginated(
    state: State<'_, AppState>,
    cursor: Option<String>,
    limit: u32,
    languages: Option<Vec<String>>,
    personalized: Option<bool>,
) -> Result<(Vec<TwitchStream>, Option<String>), String> {
    let (mut streams, next) = TwitchService::get_recommended_streams_paginated(
        &state,
        cursor,
        limit,
        crate::services::browse_languages::resolve_stored(
            &languages.unwrap_or_else(|| crate::services::browse_languages::stored(&state)),
        ),
        personalized.unwrap_or(false),
    )
    .await
    .map_err(|e| e.to_string())?;
    crate::services::hidden_channels::retain_twitch(&mut streams, crate::services::hidden_channels::Realm::Browse);
    Ok((streams, next))
}

#[cfg(not(target_os = "ios"))]
#[tauri::command]
pub async fn open_browser_url(app: AppHandle, url: String) -> Result<(), String> {
    use tauri_plugin_opener::OpenerExt;

    app.opener()
        .open_url(url, None::<String>)
        .map_err(|e| format!("Failed to open browser: {}", e))
}

#[cfg(target_os = "ios")]
#[tauri::command]
pub async fn open_browser_url(_app: AppHandle, url: String) -> Result<(), String> {
    crate::ios_ffi::open_url(&url)
}

#[cfg(desktop)]
#[tauri::command]
pub async fn focus_window(app: AppHandle) -> Result<(), String> {
    use tauri::Manager;

    if let Some(window) = app.get_webview_window("main") {
        window
            .set_focus()
            .map_err(|e| format!("Failed to focus window: {}", e))?;

        // Also unminimize if minimized
        if window.is_minimized().unwrap_or(false) {
            window
                .unminimize()
                .map_err(|e| format!("Failed to unminimize window: {}", e))?;
        }

        Ok(())
    } else {
        Err("Main window not found".to_string())
    }
}

#[tauri::command]
pub async fn get_top_games(
    state: State<'_, AppState>,
    limit: u32,
) -> Result<Vec<crate::services::twitch_service::CategoryRow>, String> {
    TwitchService::get_top_games(&state, limit)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn get_top_games_paginated(
    state: State<'_, AppState>,
    cursor: Option<String>,
    limit: u32,
) -> Result<(Vec<crate::services::twitch_service::CategoryRow>, Option<String>), String> {
    TwitchService::get_top_games_paginated(&state, cursor, limit)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn get_streams_by_game(
    state: State<'_, AppState>,
    game_id: String,
    cursor: Option<String>,
    limit: u32,
) -> Result<(Vec<TwitchStream>, Option<String>), String> {
    let (mut streams, next) = TwitchService::get_streams_by_game(&state, &game_id, cursor, limit)
        .await
        .map_err(|e| e.to_string())?;
    crate::services::hidden_channels::retain_twitch(&mut streams, crate::services::hidden_channels::Realm::Browse);
    crate::services::home_snapshot::stamp_drops(&mut streams).await;
    crate::services::category_tags::record_streams(&streams);
    Ok((streams, next))
}

#[tauri::command]
pub async fn search_channels(
    state: State<'_, AppState>,
    query: String,
) -> Result<Vec<TwitchStream>, String> {
    let mut streams = TwitchService::search_channels(&state, &query)
        .await
        .map_err(|e| e.to_string())?;
    crate::services::hidden_channels::retain_twitch(&mut streams, crate::services::hidden_channels::Realm::Search);
    crate::services::home_snapshot::stamp_drops(&mut streams).await;
    Ok(streams)
}

/// Live streams in a category filtered by freeform tags (server-side via GQL).
#[tauri::command]
pub async fn get_streams_by_game_with_tags(
    game_name: String,
    tags: Vec<String>,
    cursor: Option<String>,
    limit: u32,
) -> Result<(Vec<TwitchStream>, Option<String>), String> {
    let (mut streams, next) = TwitchService::get_streams_by_game_with_tags(&game_name, tags, cursor, limit)
        .await
        .map_err(|e| e.to_string())?;
    crate::services::hidden_channels::retain_twitch(&mut streams, crate::services::hidden_channels::Realm::Browse);
    crate::services::home_snapshot::stamp_drops(&mut streams).await;
    crate::services::category_tags::record_streams(&streams);
    Ok((streams, next))
}

/// The tag filter's choices for a category, for the desktop search box and
/// both phones: with an empty `query`, the screen's row (new picks first, then
/// what it already `shown`s, then the category's own tags and common tags of its
/// live streams); otherwise the matches for the typed text.
#[tauri::command]
pub async fn category_tag_suggestions(
    game_name: String,
    query: String,
    selected: Vec<String>,
    shown: Vec<String>,
    limit: u32,
) -> Result<crate::services::category_tags::TagSuggestions, String> {
    Ok(crate::services::category_tags::suggestions(&game_name, &query, &selected, &shown, limit).await)
}

/// Live streams with every one of `tags` (cleaned in Rust: spaces removed, 1
/// to 25 characters, at most five, none is an error), across all categories,
/// for the Tag page. Hidden channels are left out, with one more page read
/// when they emptied this one, and drops are stamped. These rows are not
/// recorded into any category's tag pool, and no discovery language applies
/// (the category page applies none either).
#[tauri::command]
pub async fn get_streams_by_tags(
    tags: Vec<String>,
    cursor: Option<String>,
    limit: u32,
) -> Result<(Vec<TwitchStream>, Option<String>), String> {
    let tags = crate::services::stream_tags::clean_picked_tags(&tags)?;
    let (mut streams, mut next) = TwitchService::get_streams_by_tags(&tags, cursor.as_deref(), limit)
        .await
        .map_err(|e| e.to_string())?;
    let raw = streams.len();
    crate::services::hidden_channels::retain_twitch(&mut streams, crate::services::hidden_channels::Realm::Browse);
    if crate::services::stream_tags::needs_second_read(raw, streams.len(), next.as_deref()) {
        let (more, after) = TwitchService::get_streams_by_tags(&tags, next.as_deref(), limit)
            .await
            .map_err(|e| e.to_string())?;
        streams = more;
        next = after;
        crate::services::hidden_channels::retain_twitch(&mut streams, crate::services::hidden_channels::Realm::Browse);
    }
    crate::services::home_snapshot::stamp_drops(&mut streams).await;
    Ok((streams, next))
}

/// Tag names that match typed text, for every tag search box (desktop
/// search, the Tag page's "Add a tag", the palette, the phone's Browse
/// Tags), cleaned and with the typed offer decided here. Never an error: a
/// failed read answers `retry_after_ms` with the typed offer kept.
#[tauri::command]
pub async fn search_stream_tags(
    query: String,
    limit: u32,
) -> Result<crate::services::category_tags::TagSuggestions, String> {
    Ok(crate::services::stream_tags::search(&query, limit).await)
}

#[tauri::command]
pub async fn get_user_by_id(user_id: String) -> Result<UserInfo, String> {
    TwitchService::get_user_by_id(&user_id)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn get_user_by_login(login: String) -> Result<UserInfo, String> {
    TwitchService::get_user_by_login(&login)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn follow_channel(target_user_id: String) -> Result<(), String> {
    // Follow rides on the Drops approval; a missing one is asked for here.
    crate::services::twitch_approval::run(|| TwitchService::follow_channel(&target_user_id)).await?;
    // A followers-only room you are in now words itself for the new follow.
    crate::services::irc_service::own_follow_changed(&target_user_id, true).await;
    crate::services::channel_state::own_follow_changed(&target_user_id, true).await;
    // The live-alert sheet lists follows from a 10 minute cache.
    crate::commands::settings_extras::clear_alert_follows_cache();
    // The phone's go-live pushes cover the new follow.
    #[cfg(mobile)]
    crate::services::push_alerts::server::schedule();
    Ok(())
}

#[tauri::command]
pub async fn unfollow_channel(target_user_id: String) -> Result<(), String> {
    crate::services::twitch_approval::run(|| TwitchService::unfollow_channel(&target_user_id)).await?;
    crate::services::irc_service::own_follow_changed(&target_user_id, false).await;
    crate::services::channel_state::own_follow_changed(&target_user_id, false).await;
    crate::commands::settings_extras::clear_alert_follows_cache();
    #[cfg(mobile)]
    crate::services::push_alerts::server::schedule();
    Ok(())
}

/// The viewer's follow and subscription state for a Twitch channel, for the
/// follow and subscribe controls (`following` is null while unknown).
/// `fresh` reads the subscription past the 5-minute cache: the open subscribe
/// page's watch asks it, so a sub made seconds ago closes the page.
#[tauri::command]
pub async fn channel_relationship(
    channel_id: String,
    channel_login: String,
    fresh: Option<bool>,
) -> Result<crate::services::channel_relationship::Relationship, String> {
    Ok(crate::services::channel_relationship::twitch(&channel_id, &channel_login.to_lowercase(), fresh.unwrap_or(false))
        .await)
}

/// The subscriber badge art a Subscribe control shows for a Twitch or Kick
/// channel: its own badge for `months` (0 when left out), else the platform's
/// standard one. Never empty.
#[tauri::command]
pub async fn channel_sub_badge(
    provider: String,
    channel_id: Option<String>,
    login: String,
    months: Option<i64>,
) -> Result<String, String> {
    let months = months.unwrap_or(0).max(0);
    match provider.as_str() {
        "twitch" => Ok(crate::services::sub_badge::twitch_art(&login, channel_id.as_deref(), months).await),
        "kick" => Ok(crate::services::sub_badge::kick_art(&login, months).await),
        _ => Err("unsupported provider".to_string()),
    }
}

#[tauri::command]
pub async fn get_all_followed_channels(
    limit: u32,
    cursor: Option<String>,
) -> Result<(Vec<TwitchStream>, Option<String>), String> {
    TwitchService::get_all_followed_channels(limit, cursor)
        .await
        .map_err(|e| e.to_string())
}

/// Live status for channels you don't necessarily follow, which is what
/// favourites need. See `TwitchService::get_streams_by_user_ids`.
#[tauri::command]
pub async fn get_streams_by_user_ids(user_ids: Vec<String>) -> Result<Vec<TwitchStream>, String> {
    TwitchService::get_streams_by_user_ids(&user_ids)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn get_offline_last_broadcasts(
    user_ids: Vec<String>,
) -> Result<std::collections::HashMap<String, Option<String>>, String> {
    TwitchService::get_offline_last_broadcasts(user_ids)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn check_following_status(target_user_id: String) -> Result<bool, String> {
    TwitchService::check_following_status(&target_user_id)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn get_pinned_chat_messages(
    channel_id: String,
) -> Result<Vec<serde_json::Value>, String> {
    TwitchService::get_pinned_chat_messages(&channel_id)
        .await
        .map_err(|e| e.to_string())
}

/// Verify the current token's health and return detailed status
/// This should be called on app startup to proactively check/refresh the token
#[tauri::command]
pub async fn verify_token_health() -> Result<TokenHealthStatus, String> {
    TwitchService::verify_token_health()
        .await
        .map_err(|e| e.to_string())
}

/// Force refresh the token even if it hasn't expired yet
#[tauri::command]
pub async fn force_refresh_token() -> Result<String, String> {
    TwitchService::force_refresh_token()
        .await
        .map_err(|e| e.to_string())
}

/// Get the current access token for authenticated API calls
/// Returns None (as error) if user is not logged in
#[tauri::command]
pub async fn get_twitch_token() -> Result<String, String> {
    TwitchService::get_token().await.map_err(|e| e.to_string())
}

/// Check if a specific stream is currently online by user login
/// Returns the stream data if online, None if offline
#[tauri::command]
pub async fn check_stream_online(user_login: String) -> Result<Option<TwitchStream>, String> {
    TwitchService::check_stream_online(&user_login)
        .await
        .map_err(|e| e.to_string())
}

/// One login → one enriched stream row (avatar, partner mark, liveness; the
/// channel's title and category when offline). The single lookup every
/// non-list open path uses. See `TwitchService::resolve_stream_for_login`.
#[tauri::command]
pub async fn resolve_stream_for_login(login: String) -> Result<TwitchStream, String> {
    TwitchService::resolve_stream_for_login(&login)
        .await
        .map_err(|e| e.to_string())
}

/// Batched liveness check for many logins (chunked 100/call). Returns only the
/// logins that are currently live. Use this over N× check_stream_online for
/// large allow-lists (e.g. special-event ACL drops).
#[tauri::command]
pub async fn check_streams_online(user_logins: Vec<String>) -> Result<Vec<TwitchStream>, String> {
    TwitchService::check_streams_online(&user_logins)
        .await
        .map_err(|e| e.to_string())
}

/// Get streams by game name (convenience method that resolves game name to ID)
/// Returns streams sorted by viewer count (highest first)
#[tauri::command]
pub async fn get_streams_by_game_name(
    state: State<'_, AppState>,
    game_name: String,
    exclude_user_login: Option<String>,
    cursor: Option<String>,
    limit: u32,
) -> Result<(Vec<TwitchStream>, Option<String>), String> {
    let (mut streams, next) = TwitchService::get_streams_by_game_name(
        &state,
        &game_name,
        exclude_user_login.as_deref(),
        cursor.as_deref(),
        limit,
    )
    .await
    .map_err(|e| e.to_string())?;
    crate::services::hidden_channels::retain_twitch(&mut streams, crate::services::hidden_channels::Realm::Browse);
    crate::services::category_tags::record_streams(&streams);
    Ok((streams, next))
}

/// Get streams by category id directly (no name→id resolution)
/// Returns streams sorted by viewer count (highest first)
#[tauri::command]
pub async fn get_streams_by_game_id(
    state: State<'_, AppState>,
    game_id: String,
    exclude_user_login: Option<String>,
    cursor: Option<String>,
    limit: u32,
) -> Result<(Vec<TwitchStream>, Option<String>), String> {
    let (mut streams, next) = TwitchService::get_streams_by_game_id(
        &state,
        &game_id,
        exclude_user_login.as_deref(),
        cursor.as_deref(),
        limit,
    )
    .await
    .map_err(|e| e.to_string())?;
    crate::services::hidden_channels::retain_twitch(&mut streams, crate::services::hidden_channels::Realm::Browse);
    crate::services::category_tags::record_streams(&streams);
    Ok((streams, next))
}

/// Search for a user to whisper using official Helix API
#[tauri::command]
pub async fn search_whisper_user(
    username: String,
) -> Result<Option<(String, String, String, Option<String>)>, String> {
    // Use the official Helix API to find user by login
    match TwitchService::get_user_by_login(&username).await {
        Ok(user) => Ok(Some((
            user.id,
            user.login,
            user.display_name,
            user.profile_image_url,
        ))),
        Err(_) => {
            // User not found
            Ok(None)
        }
    }
}

/// Categories matching `query`: the exact name first, then names starting with
/// it, then the rest, each tier by live viewers (see `rank_category_results`).
#[tauri::command]
pub async fn search_categories(
    query: String,
    limit: u32,
) -> Result<Vec<crate::services::twitch_service::CategoryRow>, String> {
    TwitchService::search_categories(&query, limit)
        .await
        .map_err(|e| e.to_string())
}

/// Which of these names are real categories, matched exactly, in one round trip.
/// Unknown names are simply missing from the result, so a caller can use it to
/// test a list of candidates rather than to guess at one.
#[tauri::command]
pub async fn get_categories_by_name(
    names: Vec<String>,
) -> Result<Vec<serde_json::Value>, String> {
    TwitchService::categories_by_name(&names)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn get_clips_by_game(
    _state: State<'_, AppState>,
    game_id: String,
    limit: u32,
    cursor: Option<String>,
    period: Option<String>,
) -> Result<(Vec<TwitchClip>, Option<String>), String> {
    TwitchService::get_clips_by_game(&game_id, limit, cursor.as_deref(), period.as_deref())
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn get_clips_by_broadcaster(
    _state: State<'_, AppState>,
    broadcaster_id: String,
    limit: u32,
    cursor: Option<String>,
    period: Option<String>,
) -> Result<(Vec<TwitchClip>, Option<String>), String> {
    TwitchService::get_clips_by_broadcaster(
        &broadcaster_id,
        limit,
        cursor.as_deref(),
        period.as_deref(),
    )
    .await
    .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn get_clip_reactions(
    _state: State<'_, AppState>,
    slugs: Vec<String>,
) -> Result<Vec<crate::models::stream::ClipReactions>, String> {
    TwitchService::get_clip_reactions(&slugs)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn get_games_by_ids(
    _state: State<'_, AppState>,
    ids: Vec<String>,
) -> Result<Vec<serde_json::Value>, String> {
    TwitchService::get_games_by_ids(&ids)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn get_videos_by_game(
    _state: State<'_, AppState>,
    game_id: String,
    sort: String,
    limit: u32,
    cursor: Option<String>,
    period: Option<String>,
) -> Result<(Vec<TwitchVideo>, Option<String>), String> {
    let (mut videos, cursor) =
        TwitchService::get_videos_by_game(&game_id, &sort, period.as_deref(), limit, cursor.as_deref())
            .await
            .map_err(|e| e.to_string())?;
    crate::services::vod_progress_service::attach(&mut videos);
    Ok((videos, cursor))
}

#[tauri::command]
pub async fn get_user_videos(
    _state: State<'_, AppState>,
    user_id: String,
    sort: String,
    video_type: Option<String>,
    limit: u32,
    cursor: Option<String>,
) -> Result<(Vec<TwitchVideo>, Option<String>), String> {
    let (mut videos, cursor) = TwitchService::get_user_videos(
        &user_id,
        &sort,
        video_type.as_deref(),
        limit,
        cursor.as_deref(),
    )
    .await
    .map_err(|e| e.to_string())?;
    crate::services::vod_progress_service::attach(&mut videos);
    Ok((videos, cursor))
}

/// A channel's videos or clips for the phones' Channel sheet, labels worded (see
/// `services::channel_media`).
#[tauri::command]
pub async fn channel_media(
    channel_id: String,
    kind: String,
    filter: Option<String>,
    sort: Option<String>,
    cursor: Option<String>,
) -> Result<crate::services::channel_media::MediaPage, String> {
    crate::services::channel_media::page(&channel_id, &kind, filter.as_deref(), sort.as_deref(), cursor.as_deref())
        .await
        .map_err(|e| e.to_string())
}

/// Clips made during a Twitch channel's live broadcast, newest first, for the phones' dock
/// ("Clips this stream"; see `services::channel_media::stream_clips`).
#[tauri::command]
pub async fn stream_clips(
    channel_id: String,
    login: String,
) -> Result<Vec<crate::services::channel_media::MediaRow>, String> {
    crate::services::channel_media::stream_clips(&channel_id, &login).await.map_err(|e| e.to_string())
}

// --- VOD chat replay (synced historical comments) ---------------------------
// VODs expose no Helix chat endpoint; Twitch's own web player reads historical
// chat via the GQL VideoCommentsByOffsetOrCursor persisted query. We page by
// content offset — never by cursor: cursor-mode trips Twitch's integrity
// challenge on the 2nd request of a session, offset-mode doesn't, and offset
// paging is exactly what playback-synced replay needs. The query is public, so
// this uses the web Client-ID with no OAuth (the same anonymous path every VOD
// chat downloader uses). Each comment is rendered into a synthetic IRC PRIVMSG
// line and run through the same parser the live + IVR-historical paths use, so
// badges / emotes / segments come out identical to live chat.

const TWITCH_WEB_CLIENT_ID: &str = "kimne78kx3ncx6brgo4mv6wki5h1ko";
const H_VIDEO_COMMENTS: &str =
    "b70a3591ff0f4e0313d126c6a1502d79a1c02baebb288227c582044aa76adf6a";

fn vod_comments_client() -> &'static reqwest::Client {
    static CLIENT: std::sync::OnceLock<reqwest::Client> = std::sync::OnceLock::new();
    CLIENT.get_or_init(reqwest::Client::new)
}

/// Start replaying a VOD's chat from `position` (the player's clock). A clip replays its
/// window of the source VOD: `startOffset` and `endOffset` are seconds into that VOD.
#[tauri::command]
pub async fn vod_replay_begin(
    app: AppHandle,
    video_id: String,
    login: String,
    position: f64,
    start_offset: Option<f64>,
    end_offset: Option<f64>,
) -> Result<(), String> {
    crate::services::vod_replay::begin(&app, &video_id, &login, start_offset.unwrap_or(0.0), end_offset, position);
    Ok(())
}

/// The replay rows to add with the player at `position` (about once a second).
#[tauri::command]
pub async fn vod_replay_tick(
    app: AppHandle,
    video_id: String,
    position: f64,
) -> Result<crate::services::vod_replay::ReplayStep, String> {
    Ok(crate::services::vod_replay::tick(&app, &video_id, position))
}

#[tauri::command]
pub async fn vod_replay_stop() -> Result<(), String> {
    crate::services::vod_replay::stop();
    Ok(())
}

#[derive(serde::Serialize)]
pub struct VodComment {
    /// Playback offset (seconds into the VOD) this comment was posted at.
    /// `vod_replay` drips it into chat when the playhead passes this.
    pub content_offset_seconds: f64,
    pub message: crate::models::chat_layout::ChatMessage,
}

// GQL response shape. Every nested field is optional/defaulted: commenter is
// null for deleted accounts, userColor is null when unset, emote is null on
// plain-text fragments.
#[derive(serde::Deserialize)]
struct VcResponse {
    data: Option<VcData>,
}
#[derive(serde::Deserialize)]
struct VcData {
    video: Option<VcVideo>,
}
#[derive(serde::Deserialize)]
struct VcVideo {
    /// The channel the VOD belongs to; its id is the replayed rows' room.
    creator: Option<VcCreator>,
    comments: Option<VcComments>,
}
#[derive(serde::Deserialize)]
struct VcCreator {
    id: Option<String>,
}
#[derive(serde::Deserialize)]
struct VcComments {
    #[serde(default)]
    edges: Vec<VcEdge>,
}
#[derive(serde::Deserialize)]
struct VcEdge {
    node: VcNode,
}
#[derive(serde::Deserialize)]
struct VcNode {
    #[serde(default)]
    id: String,
    #[serde(rename = "contentOffsetSeconds", default)]
    content_offset_seconds: f64,
    #[serde(rename = "createdAt")]
    created_at: Option<String>,
    commenter: Option<VcCommenter>,
    message: Option<VcMessage>,
}
#[derive(serde::Deserialize)]
struct VcCommenter {
    id: Option<String>,
    login: Option<String>,
    #[serde(rename = "displayName")]
    display_name: Option<String>,
}
#[derive(serde::Deserialize)]
struct VcMessage {
    #[serde(rename = "userColor")]
    user_color: Option<String>,
    #[serde(rename = "userBadges", default)]
    user_badges: Vec<VcBadge>,
    #[serde(default)]
    fragments: Vec<VcFragment>,
}
#[derive(serde::Deserialize)]
struct VcBadge {
    #[serde(rename = "setID")]
    set_id: Option<String>,
    version: Option<String>,
}
#[derive(serde::Deserialize)]
struct VcFragment {
    text: Option<String>,
    emote: Option<VcEmote>,
}
#[derive(serde::Deserialize)]
struct VcEmote {
    #[serde(rename = "emoteID")]
    emote_id: Option<String>,
}

/// parse_privmsg reads these tag values raw (no IRCv3 unescape for name/color/
/// badges), so strip only the characters that would break tag/line framing.
/// Display names, colors and badge ids never legitimately contain them.
fn sanitize_tag_value(s: &str) -> String {
    s.chars()
        .filter(|c| !matches!(c, ';' | ' ' | '\\' | '\r' | '\n'))
        .collect()
}

/// Render one GQL comment node into a raw IRC PRIVMSG line that `parse_privmsg`
/// understands. Emote spans use Twitch code-point (inclusive) indices, matching
/// the native `emotes` tag the live path consumes. The real playback offset
/// rides along in a synthetic `vod-offset` tag so it travels *with* the message
/// through the parser (parse_privmsg copies all tags), keeping offset↔message
/// alignment bulletproof regardless of batch ordering. `room_id` is the VOD
/// channel's id: as on a live row, it picks the channel's own badge art
/// (subscriber, bits) over Twitch's default set.
fn build_vod_comment_line(node: &VcNode, channel_lc: &str, room_id: &str) -> String {
    let (login, display_name, user_id) = match &node.commenter {
        Some(c) => (
            c.login.clone().unwrap_or_else(|| "unknown".to_string()),
            c.display_name
                .clone()
                .or_else(|| c.login.clone())
                .unwrap_or_else(|| "unknown".to_string()),
            c.id.clone().unwrap_or_default(),
        ),
        None => ("unknown".to_string(), "unknown".to_string(), String::new()),
    };
    let login_lc = login.to_lowercase();

    let (content, emotes_tag, badges_tag, user_color) = match &node.message {
        Some(m) => {
            // Concatenate fragment text = the message content. Emote fragments
            // carry the emote code as their text, exactly like the live path.
            let mut content = String::new();
            let mut cp = 0usize; // running code-point cursor over `content`
            let mut emote_groups: Vec<String> = Vec::new();
            for f in &m.fragments {
                let text = f.text.as_deref().unwrap_or("");
                let len = text.chars().count();
                if let Some(em) = &f.emote {
                    if let Some(id) = &em.emote_id {
                        if len > 0 {
                            emote_groups.push(format!("{}:{}-{}", id, cp, cp + len - 1));
                        }
                    }
                }
                content.push_str(text);
                cp += len;
            }
            // CR/LF would break line framing; replace 1:1 so code-point offsets
            // computed above stay valid.
            let content = content.replace(['\r', '\n'], " ");
            let badges_tag = m
                .user_badges
                .iter()
                .filter_map(|b| match (&b.set_id, &b.version) {
                    (Some(s), Some(v)) if !s.is_empty() => {
                        Some(format!("{}/{}", sanitize_tag_value(s), sanitize_tag_value(v)))
                    }
                    _ => None,
                })
                .collect::<Vec<_>>()
                .join(",");
            // Replayed rows draw their badges in the same order as live chat.
            let badges_tag = crate::models::chat_layout::order_twitch_badge_tag(&badges_tag);
            (content, emote_groups.join("/"), badges_tag, m.user_color.clone())
        }
        None => (String::new(), String::new(), String::new(), None),
    };

    let ts_ms = node
        .created_at
        .as_deref()
        .and_then(|s| chrono::DateTime::parse_from_rfc3339(s).ok())
        .map(|dt| dt.timestamp_millis())
        .unwrap_or(0);

    let mut tags = format!(
        "vod-offset={};id={};user-id={};display-name={};tmi-sent-ts={}",
        node.content_offset_seconds,
        sanitize_tag_value(&node.id),
        sanitize_tag_value(&user_id),
        sanitize_tag_value(&display_name),
        ts_ms
    );
    if !room_id.is_empty() {
        tags.push_str(&format!(";room-id={}", sanitize_tag_value(room_id)));
    }
    if let Some(color) = &user_color {
        if !color.is_empty() {
            tags.push_str(&format!(";color={}", sanitize_tag_value(color)));
        }
    }
    if !badges_tag.is_empty() {
        tags.push_str(&format!(";badges={}", badges_tag));
    }
    if !emotes_tag.is_empty() {
        tags.push_str(&format!(";emotes={}", emotes_tag));
    }

    format!(
        "@{} :{lp}!{lp}@{lp}.tmi.twitch.tv PRIVMSG #{chan} :{content}",
        tags,
        lp = login_lc,
        chan = channel_lc,
        content = content
    )
}

/// One page of a VOD's recorded chat from `offset_seconds`, parsed like live rows.
/// `channel_login` keys the per-channel 7TV/BTTV emote set during parsing, so
/// third-party emotes render exactly as in live chat. Comments come in ascending
/// offset order; `vod_replay` dedups same-second overlap by comment id.
pub(crate) async fn vod_comments_at(
    video_id: &str,
    channel_login: &str,
    offset_seconds: f64,
    emote_service: Arc<tokio::sync::RwLock<crate::services::emote_service::EmoteService>>,
) -> Result<Vec<VodComment>, String> {
    let offset_int = offset_seconds.max(0.0).floor() as i64;
    let body = serde_json::json!({
        "operationName": "VideoCommentsByOffsetOrCursor",
        "variables": { "videoID": video_id, "contentOffsetSeconds": offset_int },
        "extensions": { "persistedQuery": { "version": 1, "sha256Hash": H_VIDEO_COMMENTS } }
    });
    // Device/session ids keep GQL out of the harsh anonymous rate-limit bucket
    // (same reason the clip path sends them).
    let device_id = uuid::Uuid::new_v4().to_string().replace('-', "");
    let session_id = uuid::Uuid::new_v4().to_string().replace('-', "");
    let resp = vod_comments_client()
        .post("https://gql.twitch.tv/gql")
        .header("Client-ID", TWITCH_WEB_CLIENT_ID)
        .header("Origin", "https://www.twitch.tv")
        .header("Referer", "https://www.twitch.tv")
        .header("X-Device-Id", device_id)
        .header("Client-Session-Id", session_id)
        .json(&body)
        .timeout(std::time::Duration::from_secs(15))
        .send()
        .await
        .map_err(|_| "NETWORK".to_string())?;
    let status = resp.status();
    if !status.is_success() {
        return Err(format!("HTTP {}", status.as_u16()));
    }
    let parsed: VcResponse = resp.json().await.map_err(|_| "PARSE".to_string())?;
    let video = parsed.data.and_then(|d| d.video);
    let room_id = video
        .as_ref()
        .and_then(|v| v.creator.as_ref())
        .and_then(|c| c.id.clone())
        .unwrap_or_default();
    let edges = video.and_then(|v| v.comments).map(|c| c.edges).unwrap_or_default();

    let chan = channel_login.to_lowercase();

    // Populate the channel's 7TV/BTTV/FFZ set in the parse cache. VOD replay
    // never JOINs the channel over IRC (which is what normally fills this), so
    // without this third-party emotes would fall back to plain text. Guarded to
    // fetch at most once per channel per session.
    if !chan.is_empty() {
        crate::services::irc_service::IrcService::ensure_channel_emotes_for_parse(&chan, emote_service)
        .await;
    }
    // The channel's own badge set, read once, before the rows are drawn: the
    // phones' rows take their art from it, and without it a sub badge is
    // Twitch's default one. Joining the room is what reads it for live chat.
    if !room_id.is_empty() && !crate::services::chat_row_view::has_room_badges(&room_id) {
        if let Err(e) = crate::commands::badges::fetch_channel_badges(room_id.clone()).await {
            log::debug!("[VodReplay] channel badges for {room_id} unavailable: {e}");
        }
    }

    let raws: Vec<String> = edges
        .iter()
        .map(|e| build_vod_comment_line(&e.node, &chan, &room_id))
        .collect();

    // Same parse path as IVR historical chat, so rendering is byte-identical.
    let messages =
        crate::services::irc_service::IrcService::parse_historical_messages(raws).await;

    // Offset rode through parsing in the `vod-offset` tag, so read it back per
    // message — no positional zip that a dropped line could desync.
    let out = messages
        .into_iter()
        .map(|message| {
            let content_offset_seconds = message
                .tags
                .get("vod-offset")
                .and_then(|s| s.parse::<f64>().ok())
                .unwrap_or(0.0);
            VodComment {
                content_offset_seconds,
                message,
            }
        })
        .collect();
    Ok(out)
}

#[tauri::command]
pub async fn update_chat_settings(
    broadcaster_id: String,
    settings: serde_json::Value,
) -> Result<(), String> {
    TwitchService::update_chat_settings(&broadcaster_id, settings)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn clear_chat(broadcaster_id: String) -> Result<(), String> {
    TwitchService::clear_chat(&broadcaster_id)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn delete_chat_message(broadcaster_id: String, message_id: String) -> Result<(), String> {
    TwitchService::delete_chat_message(&broadcaster_id, &message_id)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn pin_chat_message(
    broadcaster_id: String,
    message_id: String,
    duration_seconds: Option<u32>,
) -> Result<(), String> {
    TwitchService::pin_chat_message(&broadcaster_id, &message_id, duration_seconds)
        .await
        .map_err(|e| e.to_string())?;
    crate::services::channel_state::settle_pin(&broadcaster_id, crate::services::channel_state::PinChange::Pinned(message_id));
    Ok(())
}

#[tauri::command]
pub async fn unpin_chat_message(
    broadcaster_id: String,
    message_id: Option<String>,
) -> Result<(), String> {
    let unpinned = TwitchService::unpin_chat_message(&broadcaster_id, message_id.as_deref())
        .await
        .map_err(|e| e.to_string())?;
    crate::services::channel_state::settle_pin(&broadcaster_id, crate::services::channel_state::PinChange::Unpinned(Some(unpinned)));
    Ok(())
}

#[tauri::command]
pub async fn ban_user(
    broadcaster_id: String,
    target_user_id: String,
    duration: Option<u32>,
    reason: Option<String>,
) -> Result<(), String> {
    TwitchService::ban_user(
        &broadcaster_id,
        &target_user_id,
        duration,
        reason.as_deref(),
    )
    .await
    .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn unban_user(broadcaster_id: String, target_user_id: String) -> Result<(), String> {
    TwitchService::unban_user(&broadcaster_id, &target_user_id)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn add_channel_moderator(
    broadcaster_id: String,
    target_user_id: String,
) -> Result<(), String> {
    TwitchService::add_channel_moderator(&broadcaster_id, &target_user_id)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn remove_channel_moderator(
    broadcaster_id: String,
    target_user_id: String,
) -> Result<(), String> {
    TwitchService::remove_channel_moderator(&broadcaster_id, &target_user_id)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn add_channel_vip(broadcaster_id: String, target_user_id: String) -> Result<(), String> {
    TwitchService::add_channel_vip(&broadcaster_id, &target_user_id)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn remove_channel_vip(
    broadcaster_id: String,
    target_user_id: String,
) -> Result<(), String> {
    TwitchService::remove_channel_vip(&broadcaster_id, &target_user_id)
        .await
        .map_err(|e| e.to_string())
}

/// `channel` (the room's login) lets the change show at once: Twitch's own
/// update event can lag, so it is recorded and announced here too.
#[tauri::command]
pub async fn update_suspicious_user_status(
    app: AppHandle,
    broadcaster_id: String,
    target_user_id: String,
    status: String,
    channel: Option<String>,
) -> Result<(), String> {
    TwitchService::update_suspicious_user_status(&broadcaster_id, &target_user_id, &status)
        .await
        .map_err(|e| e.to_string())?;
    let channel = channel.map(|c| c.trim_start_matches('#').to_lowercase()).filter(|c| !c.is_empty());
    if let Some(channel) = channel {
        let now = crate::services::suspicious_users::SuspiciousUsers::note(&serde_json::json!({
            "broadcaster_user_login": channel,
            "user_id": target_user_id,
            "low_trust_status": status.to_lowercase(),
        }));
        use tauri::Emitter;
        let _ = app.emit(
            "eventsub://suspicious-user-update",
            serde_json::json!({ "channel": channel, "user_id": target_user_id, "status": now }),
        );
    }
    Ok(())
}

/// A user's Twitch bio; empty when they have none.
#[tauri::command]
pub async fn get_twitch_bio(user_id: String) -> Result<String, String> {
    TwitchService::get_user_bio(&user_id).await.map_err(|e| e.to_string())
}

/// Sets the signed-in account's Twitch bio (at most 300 characters) through
/// the twitch.tv web session; answers what Twitch stored.
#[tauri::command]
pub async fn update_twitch_bio(
    state: tauri::State<'_, crate::models::settings::AppState>,
    description: String,
) -> Result<String, String> {
    let me = TwitchService::get_user_info().await.map_err(|e| e.to_string())?;
    crate::services::twitch_profile_edit::update_bio(&state.twitch_auth, &me.id, &description)
        .await
        .map(|stored| stored.description)
}

/// Changes the capitalization of the signed-in account's Twitch display name
/// through the twitch.tv web session; answers what Twitch stored.
#[tauri::command]
pub async fn update_twitch_display_name(
    state: tauri::State<'_, crate::models::settings::AppState>,
    display_name: String,
) -> Result<crate::services::twitch_profile_edit::ProfileEditResult, String> {
    let me = TwitchService::get_user_info().await.map_err(|e| e.to_string())?;
    crate::services::twitch_profile_edit::update_display_name(&state.twitch_auth, &me.id, &me.login, &display_name).await
}

/// Uploads a new Twitch profile picture or banner (`kind` `picture` or
/// `banner`, the file as base64; PNG, JPG or GIF up to 10 MB) through the
/// twitch.tv web session. Twitch shows it a few seconds later.
#[tauri::command]
pub async fn upload_twitch_profile_image(
    state: tauri::State<'_, crate::models::settings::AppState>,
    kind: crate::services::twitch_profile_edit::ProfileImageKind,
    data_base64: String,
) -> Result<(), String> {
    let me = TwitchService::get_user_info().await.map_err(|e| e.to_string())?;
    crate::services::twitch_profile_edit::upload_image(&state.twitch_auth, &me.id, kind, &data_base64).await
}

#[tauri::command]
pub async fn update_user_chat_color(target_user_id: String, color: String) -> Result<(), String> {
    TwitchService::update_user_chat_color(&target_user_id, &color)
        .await
        .map_err(|e| e.to_string())
}

/// Batch-fetch users' chosen Twitch name colors (`user_id -> hex`). Never errors:
/// returns an empty map when unauthenticated or on request failure so the chat
/// render path degrades to its default color.
#[tauri::command]
pub async fn get_user_chat_colors(
    user_ids: Vec<String>,
) -> Result<std::collections::HashMap<String, String>, String> {
    Ok(TwitchService::get_user_chat_colors(user_ids).await)
}

#[tauri::command]
pub async fn block_user(target_user_id: String) -> Result<(), String> {
    TwitchService::block_user(&target_user_id)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn unblock_user(target_user_id: String) -> Result<(), String> {
    TwitchService::unblock_user(&target_user_id)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn get_channel_moderators(
    broadcaster_id: String,
) -> Result<Vec<serde_json::Value>, String> {
    TwitchService::get_channel_moderators(&broadcaster_id)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn get_channel_vips(broadcaster_id: String) -> Result<Vec<serde_json::Value>, String> {
    TwitchService::get_channel_vips(&broadcaster_id)
        .await
        .map_err(|e| e.to_string())
}

/// A channel's moderators and VIPs, read signed in (the web session, then the
/// rewards sign-in, then anonymous). `/mods` and `/vips` print theirs through
/// `slash_role_list`, which the slash dispatcher calls on every platform.
#[tauri::command]
pub async fn get_chatters_by_role(
    state: State<'_, AppState>,
    channel_login: String,
) -> Result<serde_json::Value, String> {
    TwitchService::get_chatters_by_role(&channel_login, Some(&state.twitch_auth))
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn get_channel_chatters(
    state: State<'_, AppState>,
    broadcaster_id: String,
    channel_login: String,
) -> Result<serde_json::Value, String> {
    let mut chatters = TwitchService::get_channel_chatters(&broadcaster_id, &channel_login, Some(&state.twitch_auth))
        .await
        .map_err(|e| e.to_string())?;
    // Twitch leaves the broadcaster out whenever they are not connected to
    // their own chat (streaming from software that never joins it), but the
    // list is "who is here", and the channel owner always is.
    if needs_broadcaster(&chatters) {
        let display = TwitchService::get_user_by_login(&channel_login)
            .await
            .map(|u| u.display_name)
            .unwrap_or_default();
        add_broadcaster(&mut chatters, &broadcaster_id, &channel_login, &display);
    }
    if let Some(obj) = chatters.as_object_mut() {
        obj.insert("role_badges".into(), role_badge_art().await);
    }
    Ok(chatters)
}

fn needs_broadcaster(chatters: &serde_json::Value) -> bool {
    chatters
        .get("broadcaster")
        .and_then(|b| b.as_array())
        .is_none_or(|b| b.is_empty())
}

/// Put the channel owner in the broadcaster group, out of any other group a
/// role lookup miss left them in.
fn add_broadcaster(chatters: &mut serde_json::Value, id: &str, login: &str, display: &str) {
    let Some(obj) = chatters.as_object_mut() else { return };
    let login = login.to_lowercase();
    let mut found: Option<serde_json::Value> = None;
    for group in ["moderators", "vips", "viewers"] {
        if let Some(list) = obj.get_mut(group).and_then(|g| g.as_array_mut()) {
            if let Some(i) = list.iter().position(|c| {
                c.get("user_login").and_then(|l| l.as_str()).is_some_and(|l| l.eq_ignore_ascii_case(&login))
            }) {
                found = Some(list.remove(i));
            }
        }
    }
    let entry = found.unwrap_or_else(|| {
        let name = if display.trim().is_empty() { login.as_str() } else { display };
        serde_json::json!({ "user_id": id, "user_login": login, "user_name": name })
    });
    obj.insert("broadcaster".into(), serde_json::json!([entry]));
    // Not in chat means not in Twitch's count either.
    let listed: usize = ["broadcaster", "moderators", "vips", "viewers"]
        .iter()
        .filter_map(|g| obj.get(*g).and_then(|v| v.as_array()).map(|a| a.len()))
        .sum();
    let total = obj.get("total").and_then(|t| t.as_u64()).unwrap_or(0) as usize;
    obj.insert("total".into(), serde_json::json!(total.max(listed)));
}

#[cfg(test)]
mod vod_comment_tests {
    use super::{build_vod_comment_line, VcResponse};

    /// The shape Twitch answers `VideoCommentsByOffsetOrCursor` with (trimmed).
    const PAGE: &str = r##"{"data":{"video":{"id":"2919544082",
        "creator":{"id":"26490481","channel":{"id":"26490481"}},
        "comments":{"edges":[{"node":{"id":"c1","contentOffsetSeconds":61,
            "createdAt":"2026-11-04T20:00:00Z",
            "commenter":{"id":"9","login":"viewer","displayName":"Viewer"},
            "message":{"userColor":"#FF0000","userBadges":[{"setID":"subscriber","version":"12"}],
                "fragments":[{"text":"hello","emote":null}]}}}]}}}}"##;

    #[test]
    fn a_replayed_row_carries_the_vod_channel_as_its_room() {
        let video = serde_json::from_str::<VcResponse>(PAGE).unwrap().data.unwrap().video.unwrap();
        let room = video.creator.unwrap().id.unwrap();
        let node = &video.comments.unwrap().edges[0].node;
        let line = build_vod_comment_line(node, "summit1g", &room);
        assert!(line.contains(";room-id=26490481;"), "{line}");
        assert!(line.contains("badges=subscriber/12"), "{line}");
    }

    #[test]
    fn an_unknown_channel_adds_no_room() {
        let video = serde_json::from_str::<VcResponse>(PAGE).unwrap().data.unwrap().video.unwrap();
        let node = &video.comments.unwrap().edges[0].node;
        assert!(!build_vod_comment_line(node, "summit1g", "").contains("room-id"));
    }
}

#[cfg(test)]
mod broadcaster_tests {
    use super::{add_broadcaster, needs_broadcaster};

    #[test]
    fn an_absent_broadcaster_is_added() {
        let mut c = serde_json::json!({ "broadcaster": [], "moderators": [], "vips": [], "viewers": [
            { "user_id": "2", "user_login": "someone", "user_name": "someone" }
        ], "total": 1, "truncated": false });
        assert!(needs_broadcaster(&c));
        add_broadcaster(&mut c, "1", "Caedrel", "Caedrel");
        assert_eq!(c["broadcaster"][0]["user_login"], "caedrel");
        assert_eq!(c["broadcaster"][0]["user_name"], "Caedrel");
        assert_eq!(c["total"], 2);
    }

    #[test]
    fn a_broadcaster_filed_elsewhere_moves_up() {
        let mut c = serde_json::json!({ "broadcaster": [], "moderators": [], "vips": [], "viewers": [
            { "user_id": "1", "user_login": "caedrel", "user_name": "Caedrel" }
        ], "total": 1, "truncated": false });
        add_broadcaster(&mut c, "1", "caedrel", "");
        assert_eq!(c["viewers"].as_array().unwrap().len(), 0);
        assert_eq!(c["broadcaster"][0]["user_id"], "1");
        assert_eq!(c["total"], 1);
    }

    #[test]
    fn a_listed_broadcaster_is_left_alone() {
        let c = serde_json::json!({ "broadcaster": [{ "user_login": "caedrel" }] });
        assert!(!needs_broadcaster(&c));
    }
}

/// The real Twitch badge art for each viewers-list group header (broadcaster,
/// moderator, VIP), from the global badge set. A role whose art cannot be
/// read is null and the list keeps its generic icon.
async fn role_badge_art() -> serde_json::Value {
    let badges = match crate::commands::badges::get_cached_global_badges().await {
        Ok(Some(b)) => Some(b),
        _ => crate::commands::badges::fetch_global_badges().await.ok(),
    };
    role_badge_art_from(badges.as_ref())
}

fn role_badge_art_from(badges: Option<&crate::commands::badges::HelixBadgesResponse>) -> serde_json::Value {
    let art = |set_id: &str| -> Option<String> {
        let set = badges?.data.iter().find(|s| s.set_id == set_id)?;
        let version = set.versions.iter().find(|v| v.id == "1").or(set.versions.first())?;
        Some(version.image_url_2x.clone()).filter(|u| !u.is_empty())
    };
    serde_json::json!({
        "broadcaster": art("broadcaster"),
        "moderators": art("moderator"),
        "vips": art("vip"),
    })
}

#[cfg(test)]
mod role_badge_art_tests {
    use super::role_badge_art_from;
    use crate::commands::badges::{HelixBadgeSet, HelixBadgeVersion, HelixBadgesResponse};

    fn set(id: &str, url: &str) -> HelixBadgeSet {
        HelixBadgeSet {
            set_id: id.into(),
            versions: vec![HelixBadgeVersion {
                id: "1".into(),
                image_url_1x: String::new(),
                image_url_2x: url.into(),
                image_url_4x: String::new(),
                title: id.into(),
                description: String::new(),
                click_action: None,
                click_url: None,
            }],
        }
    }

    #[test]
    fn maps_role_sets_to_group_keys() {
        let badges = HelixBadgesResponse {
            data: vec![set("moderator", "m.png"), set("vip", "v.png"), set("broadcaster", "b.png")],
        };
        let out = role_badge_art_from(Some(&badges));
        assert_eq!(out["moderators"], "m.png");
        assert_eq!(out["vips"], "v.png");
        assert_eq!(out["broadcaster"], "b.png");
    }

    #[test]
    fn missing_art_is_null() {
        let out = role_badge_art_from(None);
        assert!(out["moderators"].is_null());
    }
}

#[tauri::command]
pub async fn send_chat_announcement(
    broadcaster_id: String,
    message: String,
    color: Option<String>,
) -> Result<(), String> {
    TwitchService::send_chat_announcement(&broadcaster_id, &message, color.as_deref())
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn send_shoutout(broadcaster_id: String, target_user_id: String) -> Result<(), String> {
    TwitchService::send_shoutout(&broadcaster_id, &target_user_id)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn start_commercial(broadcaster_id: String, length: u32) -> Result<(), String> {
    TwitchService::start_commercial(&broadcaster_id, length)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn create_poll(
    broadcaster_id: String,
    title: String,
    choices: Vec<String>,
    duration: u32,
    points_per_vote: Option<u32>,
) -> Result<serde_json::Value, String> {
    let created = TwitchService::create_poll(&broadcaster_id, &title, &choices, duration, points_per_vote)
        .await
        .map_err(|e| e.to_string())?;
    // Show it in this chat right away and follow it, whether or not PubSub
    // covers this channel. Twitch can take a moment to show a new poll.
    tauri::async_runtime::spawn(async move {
        for _ in 0..4 {
            tokio::time::sleep(std::time::Duration::from_millis(1500)).await;
            if let Ok(Some(_)) =
                crate::services::slash_commands::watch_poll_now(&broadcaster_id, Some("poll-created")).await
            {
                break;
            }
        }
    });
    Ok(created)
}

#[tauri::command]
pub async fn add_blocked_term(
    broadcaster_id: String,
    text: String,
) -> Result<serde_json::Value, String> {
    TwitchService::add_blocked_term(&broadcaster_id, &text)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn remove_blocked_term(broadcaster_id: String, text: String) -> Result<(), String> {
    TwitchService::remove_blocked_term(&broadcaster_id, &text)
        .await
        .map_err(|e| e.to_string())
}

/// Every blocked term in the channel, newest first, with its words ready.
#[tauri::command]
pub async fn list_blocked_terms(
    broadcaster_id: String,
) -> Result<Vec<crate::services::twitch_service::BlockedTermRow>, String> {
    TwitchService::list_blocked_terms(&broadcaster_id)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn remove_blocked_term_by_id(broadcaster_id: String, id: String) -> Result<(), String> {
    TwitchService::remove_blocked_term_by_id(&broadcaster_id, &id)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn get_active_poll(broadcaster_id: String) -> Result<Option<serde_json::Value>, String> {
    TwitchService::get_active_poll(&broadcaster_id)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn end_poll(
    broadcaster_id: String,
    poll_id: String,
    status: String,
) -> Result<serde_json::Value, String> {
    let ended = TwitchService::end_poll(&broadcaster_id, &poll_id, &status)
        .await
        .map_err(|e| e.to_string())?;
    // Twitch accepted it: every banner on this poll closes (or shows its
    // result) now, not at the next poll read with a guessed reason.
    crate::services::slash_commands::announce_poll_ended(&broadcaster_id, &poll_id, &status, &ended);
    Ok(ended)
}

#[tauri::command]
pub async fn create_prediction(
    broadcaster_id: String,
    title: String,
    outcomes: Vec<String>,
    window: u32,
) -> Result<serde_json::Value, String> {
    TwitchService::create_prediction(&broadcaster_id, &title, &outcomes, window)
        .await
        .map_err(|e| e.to_string())
}

/// The channel's prediction while it can still be locked, cancelled or paid
/// out (ACTIVE or LOCKED), or null.
#[tauri::command]
pub async fn get_open_prediction(broadcaster_id: String) -> Result<Option<serde_json::Value>, String> {
    TwitchService::get_open_prediction(&broadcaster_id)
        .await
        .map_err(|e| e.to_string())
}

/// Lock, cancel or pay out the channel's open prediction, found fresh. A
/// payout names its winner by position (1-based) or title. Answers the line
/// to show the user.
#[tauri::command]
pub async fn finish_prediction(
    broadcaster_id: String,
    action: crate::services::twitch_service::PredictionEnd,
    outcome: Option<String>,
) -> Result<String, String> {
    TwitchService::finish_open_prediction(&broadcaster_id, action, outcome.as_deref()).await
}

#[tauri::command]
pub async fn start_raid(broadcaster_id: String, target_user_id: String) -> Result<(), String> {
    TwitchService::start_raid(&broadcaster_id, &target_user_id)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn cancel_raid(broadcaster_id: String) -> Result<(), String> {
    TwitchService::cancel_raid(&broadcaster_id)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn create_stream_marker(
    user_id: String,
    description: Option<String>,
) -> Result<(), String> {
    TwitchService::create_stream_marker(&user_id, description.as_deref())
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn warn_chat_user(
    broadcaster_id: String,
    target_user_id: String,
    reason: String,
) -> Result<(), String> {
    TwitchService::warn_chat_user(&broadcaster_id, &target_user_id, &reason)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn update_shield_mode(broadcaster_id: String, is_active: bool) -> Result<(), String> {
    TwitchService::update_shield_mode(&broadcaster_id, is_active)
        .await
        .map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Both URL forms were checked against YouTube and return 200:
    /// `/@handle/join` and `/channel/UC…/join`. The video-id path can't be tested
    /// here (it reads the chat adapter's live meta cache), which is exactly why the
    /// two direct forms are pinned.
    #[test]
    fn youtube_join_urls_for_direct_identifiers() {
        assert_eq!(
            youtube_join_url("@theburntpeanut").as_deref(),
            Some("https://www.youtube.com/@theburntpeanut/join"),
        );
        assert_eq!(
            youtube_join_url("UCMNEVbszv8ZyvSXoTn3yhpQ").as_deref(),
            Some("https://www.youtube.com/channel/UCMNEVbszv8ZyvSXoTn3yhpQ/join"),
        );
        // A bare video id addresses a BROADCAST, not a channel. With nothing cached
        // for it, None is correct: the caller reports that rather than opening the
        // memberships page of whatever channel a malformed URL happens to hit.
        assert_eq!(youtube_join_url("OMwQgcK-6PE"), None);
    }
}

#[cfg(test)]
mod overlay_script_tests {
    use super::*;

    /// The Donate panel's label carries its channel back out when it closes,
    /// and only Twitch logins make a Donate page.
    #[test]
    fn charity_label_round_trips_its_login() {
        let label = charity_label("Furball_Farm");
        assert_eq!(charity_login_of_label(&label), Some("furball_farm"));
        assert_eq!(charity_login_of_label("subscribe-abc-123"), None);
        assert_eq!(charity_login_of_label("charity-abc"), None);
        assert_eq!(charity_url("#Furball_Farm").unwrap(), "https://www.twitch.tv/charity/furball_farm");
        assert!(charity_url("a/b").is_err());
        assert!(charity_url("").is_err());
    }

    /// Popup containment is a native NewWindowRequested hook, not a script
    /// override, so this only pins the LIST: YouTube's sign-in needs it, and the
    /// subscribe panel must never get it (payment flows use popups legitimately).
    #[test]
    fn popup_containment_is_scoped_to_the_youtube_login() {
        assert!(CONTAIN_POPUPS_IN_OVERLAY.contains(&"youtube-login"));
        for label in ["twitch-login", "kick-login", "drops-login", "subscribe-abc-123"] {
            assert!(
                !CONTAIN_POPUPS_IN_OVERLAY.contains(&label),
                "{} must keep native popups",
                label,
            );
        }
    }

    /// TikTok's Apple and Google popups must keep their opener, so its overlay
    /// opens real windows; YouTube's contains its popup instead. An overlay in
    /// both lists would do neither properly.
    #[test]
    fn opener_popups_are_scoped_to_the_tiktok_login() {
        assert!(OPENER_POPUPS_IN_OVERLAY.contains(&"tiktok-login"));
        for label in OPENER_POPUPS_IN_OVERLAY {
            assert!(!CONTAIN_POPUPS_IN_OVERLAY.contains(label), "{} is in both lists", label);
        }
        for label in ["twitch-login", "kick-login", "drops-login", "subscribe-abc-123"] {
            assert!(!OPENER_POPUPS_IN_OVERLAY.contains(&label), "{} must keep native popups", label);
        }
    }

    /// A sign-in popup shows a provider's page (Apple, Google). No capability
    /// may name its window, or that page would get a bridge into the app.
    #[test]
    fn a_sign_in_popup_is_granted_nothing() {
        let popup = sign_in_popup_label("tiktok-login", 7);
        assert_eq!(popup, "tiktok-login-popup-7");
        assert!(popup.starts_with(&sign_in_popup_prefix("tiktok-login")));
        for file in [
            include_str!("../../capabilities/desktop.json"),
            include_str!("../../capabilities/remote-bridge.json"),
            include_str!("../../capabilities/mobile.json"),
        ] {
            let cap: serde_json::Value = serde_json::from_str(file).expect("capability json");
            for key in ["windows", "webviews"] {
                for pattern in cap[key].as_array().into_iter().flatten().filter_map(|p| p.as_str()) {
                    let matches = match pattern.strip_suffix('*') {
                        Some(prefix) => popup.starts_with(prefix),
                        None => popup == pattern,
                    };
                    assert!(!matches, "capability pattern '{}' would grant the popup '{}'", pattern, popup);
                }
            }
        }
    }

    /// The script is built by string interpolation into a raw literal, so a stray
    /// brace or a missing separator would ship broken JS that fails silently in
    /// the page. Check the pieces land in order and the braces balance.
    #[test]
    fn generated_overlay_script_is_well_formed() {
        let s = spa_url_report_script("youtube-login", true);
        assert!(s.starts_with("(function() {"));
        assert!(s.trim_end().ends_with("})();"));
        assert!(s.contains("var label = \"youtube-login\";"));
        let report_at = s.find("setTimeout(report, 800)").expect("reporter");
        let esc_at = s.find("'Escape'").expect("escape handler");
        assert!(report_at < esc_at);
        assert_eq!(
            s.chars().filter(|c| *c == '{').count(),
            s.chars().filter(|c| *c == '}').count(),
            "unbalanced braces in the generated script",
        );
    }
}

#[cfg(test)]
mod panel_watch_tests {
    use super::*;
    use std::cell::Cell;
    use std::time::Duration;

    const MS: Duration = Duration::from_millis(10);

    /// A panel that answers `script[i]` on look `i` (the last answer repeats).
    fn scripted(script: &'static [bool]) -> impl Fn() -> bool {
        let looks = Cell::new(0usize);
        move || {
            let i = looks.get();
            looks.set(i + 1);
            script[i.min(script.len() - 1)]
        }
    }

    #[tokio::test(start_paused = true)]
    async fn a_close_after_the_panel_was_seen_open_refreshes_once() {
        let start = tokio::time::Instant::now();
        let first_look = Cell::new(None);
        let looks = Cell::new(0u32);
        let script = [true, true, false];
        let closed = watch_panel_close(
            || {
                if looks.get() == 0 {
                    first_look.set(Some(start.elapsed()));
                }
                looks.set(looks.get() + 1);
                script[(looks.get() as usize - 1).min(script.len() - 1)]
            },
            MS,
            Duration::from_secs(1),
        )
        .await;
        assert!(closed, "closed after it was open");
        assert_eq!(looks.get(), 3, "stops at the first close");
        assert!(first_look.get().is_some_and(|t| t >= MS), "waits one period before the first look");
    }

    #[tokio::test(start_paused = true)]
    async fn a_panel_still_coming_up_is_not_a_close() {
        // Not open yet on the first look, then open, then closed: one refresh.
        assert!(watch_panel_close(scripted(&[false, true, false]), MS, Duration::from_secs(1)).await);
    }

    #[tokio::test(start_paused = true)]
    async fn a_panel_never_seen_open_is_given_up() {
        let looks = Cell::new(0u32);
        let closed = watch_panel_close(
            || {
                looks.set(looks.get() + 1);
                false
            },
            MS,
            Duration::from_secs(60),
        )
        .await;
        assert!(!closed, "no refresh");
        assert_eq!(looks.get(), PANEL_OPEN_WITHIN);
    }

    #[tokio::test(start_paused = true)]
    async fn a_panel_still_open_at_the_cap_is_not_a_close() {
        let looks = Cell::new(0u32);
        let closed = watch_panel_close(
            || {
                looks.set(looks.get() + 1);
                true
            },
            PANEL_POLL,
            PANEL_WATCH_CAP,
        )
        .await;
        assert!(!closed, "no refresh");
        assert_eq!(looks.get(), 900, "every 2 s for 30 minutes");
    }

    /// This file without this module and the ones after it, CRLF folded, so a
    /// pin never matches its own text.
    fn code() -> String {
        let src = include_str!("twitch.rs").replace("\r\n", "\n");
        let code = src.split("mod panel_watch_tests {").next().unwrap().to_string();
        assert!(code.len() > 100_000, "cut too early: {}", code.len());
        code
    }

    /// The item starting at `head` (attributes included) up to its closing
    /// brace at the start of a line.
    fn item<'a>(src: &'a str, head: &str) -> &'a str {
        let at = src.find(head).unwrap_or_else(|| panic!("{head:?} not found"));
        let rest = &src[at..];
        &rest[..rest.find("\n}\n").expect("the item closes") + 2]
    }

    #[test]
    fn the_phone_donate_watches_its_panel_and_refreshes_on_close() {
        let code = code();
        let phone = item(&code, "#[cfg(mobile)]\n#[tauri::command]\npub async fn open_charity_window(");
        for needle in ["tauri::async_runtime::spawn(", "watch_panel_close(", "overlay::overlay_is_open(", "charity_panel_closed(&login)"] {
            assert!(phone.contains(needle), "the phone Donate lacks {needle}");
        }
    }

    #[test]
    fn desktop_donate_and_subscribe_are_async_and_hold_then_raise_main_before_the_emit() {
        let code = code();
        for head in [
            "#[cfg(desktop)]\n#[tauri::command]\npub async fn open_charity_window(",
            "#[cfg(desktop)]\n#[tauri::command]\npub async fn open_subscribe_window(",
        ] {
            let body = item(&code, head);
            let at = |needle: &str| body.find(needle).unwrap_or_else(|| panic!("{head:?} lacks {needle}"));
            let (fill, show, emit) = (at("PENDING_OVERLAY.fill("), at("crate::show_main_window(&app)"), at("emit_overlay_open_with("));
            assert!(fill < show && show < emit, "{head:?}: hold, then raise main, then emit");
        }
    }

    #[test]
    fn a_mount_clears_the_held_open_first_and_a_dismiss_clears_it() {
        let code = code();
        let mount = item(&code, "pub async fn mount_twitch_overlay(");
        let body = &mount[mount.find("{\n").expect("body") + 2..];
        let first = body.lines().map(str::trim).find(|l| !l.is_empty() && !l.starts_with("//"));
        assert_eq!(first, Some("PENDING_OVERLAY.clear_if(&label);"), "before any early return");
        assert!(item(&code, "pub fn dismiss_login_overlay(").contains("PENDING_OVERLAY.clear_if(label);"));
    }

    #[test]
    fn ensure_main_window_is_async_and_the_aspect_hook_installs_on_the_window_thread() {
        let lib = include_str!("../lib.rs").replace("\r\n", "\n");
        assert!(
            lib.contains("#[cfg(desktop)]\n#[tauri::command]\nasync fn ensure_main_window(app: crate::rt::AppHandle) {"),
            "ensure_main_window is async"
        );
        let show = item(&lib, "pub(crate) fn show_main_window(");
        assert!(show.contains("app.run_on_main_thread(move || services::window_aspect::install(&aspect_win))"));
        assert!(!show.contains("            services::window_aspect::install(&win);"), "never from a tokio worker");
    }
}

#[cfg(all(test, desktop))]
mod panel_open_tests {
    use super::*;
    use std::time::{Duration, Instant};

    fn donate(label: &str) -> OverlayOpenRequest {
        OverlayOpenRequest::new(label, "https://www.twitch.tv/charity/abc", "panel", None)
    }

    /// The held open is the event's own payload, so a replay rebuilds a Kick
    /// or YouTube subscribe exactly, its profile included.
    #[test]
    fn the_held_open_is_the_overlay_open_payload() {
        let kick = OverlayOpenRequest::new("subscribe-abc-1", "https://kick.com/abc/subscribe", "panel", Some("kick-account"));
        assert_eq!(
            serde_json::to_value(&kick).unwrap(),
            serde_json::json!({ "label": "subscribe-abc-1", "url": "https://kick.com/abc/subscribe", "mode": "panel", "profile": "kick-account" })
        );
        assert_eq!(serde_json::to_value(donate("charity-abc-1")).unwrap()["profile"], serde_json::Value::Null);
    }

    #[test]
    fn a_delivered_open_is_cleared_by_its_own_label_only() {
        let slot = PendingOverlay::new();
        slot.fill(donate("charity-abc-1"));
        slot.clear_if("charity-xyz-2");
        assert_eq!(slot.take(Instant::now()), Some(donate("charity-abc-1")), "another label leaves it");
        slot.fill(donate("charity-abc-1"));
        slot.clear_if("charity-abc-1");
        assert_eq!(slot.take(Instant::now()), None, "its own mount or dismiss clears it");
    }

    #[test]
    fn a_take_answers_once_and_only_within_a_minute() {
        let slot = PendingOverlay::new();
        slot.fill(donate("charity-abc-1"));
        assert_eq!(slot.take(Instant::now() + Duration::from_secs(61)), None, "older than a minute");
        assert_eq!(slot.take(Instant::now()), None, "the late take cleared it");
        slot.fill(donate("charity-abc-1"));
        assert_eq!(slot.take(Instant::now()), Some(donate("charity-abc-1")));
        assert_eq!(slot.take(Instant::now()), None, "a second take finds nothing");
        slot.fill(donate("charity-abc-1"));
        slot.fill(donate("charity-abc-2"));
        assert_eq!(slot.take(Instant::now()).map(|r| r.label), Some("charity-abc-2".to_string()), "the newest press wins");
    }
}
