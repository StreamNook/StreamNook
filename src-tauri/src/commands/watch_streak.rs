//! Watch Streak Commands
//!
//! Handles the "Share Watch Streak" feature that allows users to share
//! their watch streak milestone in chat when they've watched 3+ consecutive streams.

use crate::services::drops_auth_service::DropsAuthService;
use crate::services::i18n::{t, t_args};
use log::{debug, info, warn};
use reqwest::header::{HeaderMap, HeaderValue, ACCEPT, AUTHORIZATION};
use serde::{Deserialize, Serialize};
use sn_i18n::FluentValue;
use std::collections::HashMap;
use uuid::Uuid;

// Use Twitch Android app client ID for GQL operations
const ANDROID_CLIENT_ID: &str = env!("TWITCH_ANDROID_CLIENT_ID");
const CLIENT_URL: &str = "https://www.twitch.tv";

// GQL hash for RewardList query
const REWARD_LIST_HASH: &str = "0b1471876d7647993731b9e3c6a13bf304c67fb31d07f06a945d42286ee377c4";

// ============================================================================
// TYPES
// ============================================================================

/// Represents an available watch streak milestone that can be shared
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WatchStreakMilestone {
    /// Milestone ID (base64 encoded, e.g. "U3RyZWFrQWN0...")
    pub milestone_id: String,
    /// Current consecutive streams watched
    pub streak_count: i32,
    /// Threshold needed to qualify (typically 3)
    pub threshold: i32,
    /// Share status: CAN_SHARE, SHARED, CAN_NOT_SHARE, etc.
    pub share_status: String,
    /// Channel points bonus amount for sharing
    pub copo_bonus: i32,
}

/// Represents the summary of a watch streak returned by the batch query
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WatchStreakSummary {
    /// Current consecutive streams watched
    pub streak_count: i32,
    /// Share status: CAN_SHARE, SHARED, CAN_NOT_SHARE, etc.
    pub share_status: String,
    /// Milestone ID used by `share_watch_streak` when `share_status == "CAN_SHARE"`
    #[serde(default)]
    pub milestone_id: String,
    /// Channel points bonus granted when sharing the milestone
    #[serde(default)]
    pub copo_bonus: i32,
}

// ============================================================================
// GQL RESPONSE TYPES (RewardList query)
// ============================================================================

#[derive(Debug, Deserialize)]
struct WatchStreakResponse {
    data: Option<WatchStreakData>,
    #[serde(default)]
    errors: Vec<serde_json::Value>,
}

#[derive(Debug, Deserialize)]
struct WatchStreakData {
    channel: Option<WatchStreakChannel>,
}

#[derive(Debug, Deserialize)]
struct WatchStreakChannel {
    #[serde(rename = "self")]
    self_connection: Option<WatchStreakSelfConnection>,
}

#[derive(Debug, Deserialize)]
struct WatchStreakSelfConnection {
    #[serde(rename = "watchStreakMilestone")]
    watch_streak_milestone: Option<GqlWatchStreakMilestoneOuter>,
}

#[derive(Debug, Deserialize)]
struct GqlWatchStreakMilestoneOuter {
    #[serde(rename = "watchStreakMilestone")]
    inner_milestone: GqlWatchStreakMilestoneInner,
    #[serde(rename = "watchStreakThreshold")]
    watch_streak_threshold: i32,
    #[serde(rename = "watchStreakCopoBonus")]
    watch_streak_copo_bonus: i32,
    #[serde(flatten)]
    extra: HashMap<String, serde_json::Value>,
}

#[derive(Debug, Deserialize)]
struct GqlWatchStreakMilestoneInner {
    id: String,
    value: String,
    #[serde(rename = "shareStatus")]
    share_status: String,
    #[serde(flatten)]
    extra: HashMap<String, serde_json::Value>,
}

// ============================================================================
// GQL RESPONSE TYPES (ShareMilestone mutation)
// ============================================================================

#[derive(Debug, Deserialize)]
struct ShareMilestoneResponse {
    data: Option<ShareMilestoneData>,
    /// GraphQL's own errors. Twitch answers a refused share (unauthenticated, a failed integrity
    /// check) with HTTP 200, these, and a null `shareViewerMilestone`.
    #[serde(default)]
    errors: Vec<GqlError>,
}

#[derive(Debug, Deserialize)]
struct GqlError {
    #[serde(default)]
    message: String,
}

#[derive(Debug, Deserialize)]
struct ShareMilestoneData {
    #[serde(rename = "shareViewerMilestone")]
    share_viewer_milestone: Option<ShareMilestonePayload>,
}

#[derive(Debug, Deserialize)]
struct ShareMilestonePayload {
    error: Option<ShareMilestoneError>,
}

#[derive(Debug, Deserialize)]
struct ShareMilestoneError {
    code: Option<String>,
}

// ============================================================================
// HELPERS
// ============================================================================

const WEB_CLIENT_ID: &str = env!("TWITCH_WEB_CLIENT_ID");

/// Create headers for GQL requests using the Web Client ID
fn create_web_gql_headers(token: &str) -> HeaderMap {
    let device_id = Uuid::new_v4().to_string().replace("-", "");
    let session_id = Uuid::new_v4().to_string().replace("-", "");

    let mut headers = HeaderMap::new();
    headers.insert("Client-ID", HeaderValue::from_static(WEB_CLIENT_ID));
    headers.insert(ACCEPT, HeaderValue::from_static("*/*"));
    headers.insert("Accept-Encoding", HeaderValue::from_static("gzip"));
    headers.insert(
        AUTHORIZATION,
        HeaderValue::from_str(&format!("OAuth {}", token)).unwrap(),
    );
    headers.insert("Origin", HeaderValue::from_static(CLIENT_URL));
    headers.insert("Referer", HeaderValue::from_static(CLIENT_URL));
    headers.insert("X-Device-Id", HeaderValue::from_str(&device_id).unwrap());
    headers.insert(
        "Client-Session-Id",
        HeaderValue::from_str(&session_id).unwrap(),
    );
    headers
}

/// Create headers for GQL requests using the Android Client ID
fn create_gql_headers(token: &str) -> HeaderMap {
    let device_id = Uuid::new_v4().to_string().replace("-", "");
    let session_id = Uuid::new_v4().to_string().replace("-", "");

    let mut headers = HeaderMap::new();
    headers.insert("Client-ID", HeaderValue::from_static(ANDROID_CLIENT_ID));
    headers.insert(ACCEPT, HeaderValue::from_static("*/*"));
    headers.insert("Accept-Encoding", HeaderValue::from_static("gzip"));
    headers.insert(
        AUTHORIZATION,
        HeaderValue::from_str(&format!("OAuth {}", token)).unwrap(),
    );
    headers.insert("Origin", HeaderValue::from_static(CLIENT_URL));
    headers.insert("Referer", HeaderValue::from_static(CLIENT_URL));
    headers.insert("X-Device-Id", HeaderValue::from_str(&device_id).unwrap());
    headers.insert(
        "Client-Session-Id",
        HeaderValue::from_str(&session_id).unwrap(),
    );
    headers
}

// ============================================================================
// COMMANDS
// ============================================================================

/// Check if the user has a shareable watch streak milestone for a channel.
/// Returns the milestone info if share_status == "CAN_SHARE", or null otherwise.
#[tauri::command]
pub async fn get_watch_streak(channel_id: String) -> Result<Option<WatchStreakMilestone>, String> {
    debug!(
        "[WatchStreak] Checking watch streak for channel: {}",
        channel_id
    );

    // Get auth token
    let token = DropsAuthService::get_token().await.map_err(|e| {
        t_args(
            "rs-watch-streak-auth-token-failed",
            &[("error", FluentValue::from(e.to_string()))],
        )
    })?;

    let client = crate::services::http::client().clone();

    // Build GQL request for RewardList
    let request_body = serde_json::json!({
        "operationName": "RewardList",
        "variables": {
            "channelID": channel_id,
            "shouldIncludeAllSuspendedStreaks": false
        },
        "extensions": {
            "persistedQuery": {
                "version": 1,
                "sha256Hash": REWARD_LIST_HASH
            }
        }
    });

    let response = client
        .post("https://gql.twitch.tv/gql")
        .headers(create_web_gql_headers(&token))
        .json(&request_body)
        .send()
        .await
        .map_err(|e| {
            t_args(
                "rs-watch-streak-gql-request-failed",
                &[("error", FluentValue::from(e.to_string()))],
            )
        })?;

    if !response.status().is_success() {
        return Err(t_args(
            "rs-watch-streak-gql-http-status",
            &[("status", FluentValue::from(response.status().to_string()))],
        ));
    }

    let response_text = response.text().await.map_err(|e| {
        t_args(
            "rs-watch-streak-read-response-failed",
            &[("error", FluentValue::from(e.to_string()))],
        )
    })?;

    // Parse response
    let parsed: WatchStreakResponse = serde_json::from_str(&response_text).map_err(|e| {
        t_args(
            "rs-watch-streak-parse-response-failed",
            &[("error", FluentValue::from(e.to_string()))],
        )
    })?;

    // Extract watch streak milestone if present
    let milestone = parsed
        .data
        .and_then(|d| d.channel)
        .and_then(|c| c.self_connection)
        .and_then(|s| s.watch_streak_milestone);

    match milestone {
        Some(m) => {
            let streak_val = m.inner_milestone.value.parse::<i32>().unwrap_or(0);

            // What Twitch offers in this room, in the core log: a missing banner is then either
            // Twitch's answer or our bug, never a guess.
            info!(
                "[WatchStreak] offer: channel={} streak={} threshold={} status={} bonus={}",
                channel_id,
                streak_val,
                m.watch_streak_threshold,
                m.inner_milestone.share_status,
                m.watch_streak_copo_bonus
            );

            // Only return if the user can actually share
            if m.inner_milestone.share_status == "CAN_SHARE" {
                crate::services::legendary_season::note_offer_answered(&channel_id, &m.inner_milestone.id);
                if !m.extra.is_empty() || !m.inner_milestone.extra.is_empty() {
                    info!(
                        "[WatchStreak] extra fields: channel={} outer={:?} inner={:?}",
                        channel_id, m.extra, m.inner_milestone.extra
                    );
                }
                Ok(Some(WatchStreakMilestone {
                    milestone_id: m.inner_milestone.id,
                    streak_count: streak_val,
                    threshold: m.watch_streak_threshold,
                    share_status: m.inner_milestone.share_status,
                    copo_bonus: m.watch_streak_copo_bonus,
                }))
            } else {
                Ok(None)
            }
        }
        // No milestone: Twitch has none to offer, or the read itself was refused (GraphQL errors
        // come back with HTTP 200 and an empty viewer edge, which reads the same).
        None if response_text.contains("\"errors\"") => {
            warn!("[WatchStreak] offer check failed: channel={} answer={}", channel_id, response_text);
            Ok(None)
        }
        None => {
            info!("[WatchStreak] offer: channel={} none", channel_id);
            Ok(None)
        }
    }
}

/// What a ShareMilestone answer means: `Ok(true)` only when Twitch returned the share's payload
/// with no error of any kind; `Ok(false)` when Twitch refused it with a code; `Err` with Twitch's
/// words when GraphQL failed it outright. Anything less than a clean payload is not a share.
fn share_outcome(response_text: &str) -> Result<bool, String> {
    let parsed: ShareMilestoneResponse = serde_json::from_str(response_text).map_err(|e| {
        t_args(
            "rs-watch-streak-parse-response-failed",
            &[("error", FluentValue::from(e.to_string()))],
        )
    })?;
    if !parsed.errors.is_empty() {
        let words: Vec<&str> = parsed.errors.iter().map(|e| e.message.as_str()).collect();
        return Err(t_args(
            "rs-watch-streak-share-refused",
            &[("reason", FluentValue::from(words.join("; ")))],
        ));
    }
    let Some(payload) = parsed.data.and_then(|d| d.share_viewer_milestone) else {
        return Err(t("rs-watch-streak-share-no-result"));
    };
    Ok(payload.error.and_then(|e| e.code).is_none())
}

async fn post_share_milestone(
    client: &reqwest::Client,
    token: &str,
    channel_id: &str,
    milestone_id: &str,
    message: Option<&str>,
) -> Result<bool, String> {
    let mut input = serde_json::json!({
        "milestoneID": milestone_id,
        "channelID": channel_id
    });

    if let Some(msg) = message {
        if !msg.is_empty() {
            input
                .as_object_mut()
                .unwrap()
                .insert("messageBody".to_string(), serde_json::Value::String(msg.to_string()));
        }
    }

    let request_body = serde_json::json!({
        "operationName": "ShareMilestone",
        "variables": {
            "input": input
        },
        "extensions": {
            "persistedQuery": {
                "version": 1,
                "sha256Hash": "25d20e60945d10123e8d466e30f21a1f1f578dfdea52c72095030b118eda9f39"
            }
        }
    });

    let response = client
        .post("https://gql.twitch.tv/gql")
        .headers(create_gql_headers(token))
        .json(&request_body)
        .send()
        .await
        .map_err(|e| {
            warn!("[WatchStreak] share failed: channel={} request error: {}", channel_id, e);
            t_args(
                "rs-watch-streak-gql-request-failed",
                &[("error", FluentValue::from(e.to_string()))],
            )
        })?;

    if !response.status().is_success() {
        warn!("[WatchStreak] share failed: channel={} HTTP {}", channel_id, response.status());
        return Err(t_args(
            "rs-watch-streak-gql-http-status",
            &[("status", FluentValue::from(response.status().to_string()))],
        ));
    }

    let response_text = response.text().await.map_err(|e| {
        t_args(
            "rs-watch-streak-read-response-failed",
            &[("error", FluentValue::from(e.to_string()))],
        )
    })?;

    match share_outcome(&response_text) {
        Ok(true) => {
            info!("[WatchStreak] share sent: channel={} milestone={}", channel_id, milestone_id);
            Ok(true)
        }
        Ok(false) => {
            warn!("[WatchStreak] share refused: channel={} answer={}", channel_id, response_text);
            Ok(false)
        }
        Err(why) => {
            warn!("[WatchStreak] share failed: channel={} {} answer={}", channel_id, why, response_text);
            Err(why)
        }
    }
}

/// Share (send) the watch streak milestone to chat.
/// Uses the ShareMilestone mutation (persisted hash) with the Android client, the client the
/// drops token belongs to: the same pairing MakePrediction and the poll vote use, since Twitch
/// holds web-client mutations to an integrity check this app cannot pass. Returns true only when
/// Twitch confirms the share.
///
/// If Twitch refuses or returns a service error (commonly a stale milestone ID after a watch
/// heartbeat rolled the streak forward), re-queries `get_watch_streak` once: if a newer
/// `CAN_SHARE` milestone ID is offered, retries automatically with the fresh ID.
#[tauri::command]
pub async fn share_watch_streak(
    channel_id: String,
    milestone_id: String,
    message: Option<String>,
) -> Result<bool, String> {
    info!(
        "[WatchStreak] share start: channel={} milestone={} with_message={}",
        channel_id,
        milestone_id,
        message.as_deref().is_some_and(|m| !m.is_empty())
    );

    let token = DropsAuthService::get_token().await.map_err(|e| {
        t_args(
            "rs-watch-streak-auth-token-failed",
            &[("error", FluentValue::from(e.to_string()))],
        )
    })?;

    let client = crate::services::http::client().clone();
    let first = post_share_milestone(&client, &token, &channel_id, &milestone_id, message.as_deref()).await;
    if matches!(first, Ok(true)) {
        return first;
    }

    // Re-check once: if Twitch rolled the milestone over to a newer ID, retry with it.
    if let Ok(Some(fresh)) = get_watch_streak(channel_id.clone()).await {
        if fresh.milestone_id != milestone_id {
            info!(
                "[WatchStreak] milestone rotated ({} -> {}); retrying share on channel={}",
                milestone_id, fresh.milestone_id, channel_id
            );
            return post_share_milestone(
                &client,
                &token,
                &channel_id,
                &fresh.milestone_id,
                message.as_deref(),
            )
            .await;
        }
    }

    first
}

/// Maps one chunk's batched answer back onto its channel ids. A channel is present with `Some`
/// for a positive streak, present with `None` when Twitch answered cleanly with none, and absent
/// when its answer carried GraphQL errors, no data, or never arrived (a short response array).
fn streaks_from_answers(
    chunk: &[String],
    answers: Vec<WatchStreakResponse>,
) -> HashMap<String, Option<WatchStreakSummary>> {
    let mut out = HashMap::new();
    for (idx, res) in answers.into_iter().enumerate() {
        let Some(channel_id) = chunk.get(idx) else {
            break;
        };
        if !res.errors.is_empty() || res.data.is_none() {
            continue;
        }
        let milestone = res
            .data
            .and_then(|d| d.channel)
            .and_then(|c| c.self_connection)
            .and_then(|s| s.watch_streak_milestone);
        let summary = milestone.and_then(|m| {
            let streak_val = m.inner_milestone.value.parse::<i32>().unwrap_or(0);
            (streak_val > 0).then(|| WatchStreakSummary {
                streak_count: streak_val,
                share_status: m.inner_milestone.share_status,
                milestone_id: m.inner_milestone.id,
                copo_bonus: m.watch_streak_copo_bonus,
            })
        });
        out.insert(channel_id.clone(), summary);
    }
    out
}

/// Why one chunk's read failed. `token_refused` is Twitch turning the token itself away, which
/// no other chunk will get past.
struct ChunkFailure {
    why: String,
    token_refused: bool,
}

impl ChunkFailure {
    fn other(why: String) -> Self {
        Self { why, token_refused: false }
    }

    fn from_status(status: reqwest::StatusCode) -> Self {
        Self {
            why: t_args(
                "rs-watch-streak-gql-http-status",
                &[("status", FluentValue::from(status.to_string()))],
            ),
            token_refused: matches!(status.as_u16(), 401 | 403),
        }
    }
}

/// The chunks of one batched read as they land. A chunk failure is kept apart from the rest;
/// a refused token ends the run and fails it whatever earlier chunks answered.
#[derive(Default)]
struct ChunkRun {
    answers: HashMap<String, Option<WatchStreakSummary>>,
    failures: usize,
    last_error: String,
    token_refused: bool,
}

impl ChunkRun {
    /// Takes one chunk's outcome and says whether the next chunk should still be read.
    fn record(&mut self, outcome: Result<HashMap<String, Option<WatchStreakSummary>>, ChunkFailure>) -> bool {
        match outcome {
            Ok(answered) => {
                self.answers.extend(answered);
                true
            }
            Err(failure) => {
                warn!("[WatchStreak] batch chunk failed: {}", failure.why);
                self.failures += 1;
                self.last_error = failure.why;
                self.token_refused |= failure.token_refused;
                !failure.token_refused
            }
        }
    }

    fn finish(self, total: usize) -> Result<HashMap<String, Option<WatchStreakSummary>>, String> {
        if self.token_refused || self.failures == total {
            return Err(self.last_error);
        }
        Ok(self.answers)
    }
}

async fn fetch_streak_chunk(
    client: &reqwest::Client,
    token: &str,
    chunk: &[String],
) -> Result<HashMap<String, Option<WatchStreakSummary>>, ChunkFailure> {
    let request_body: Vec<serde_json::Value> = chunk
        .iter()
        .map(|channel_id| {
            serde_json::json!({
                "operationName": "RewardList",
                "variables": {
                    "channelID": channel_id,
                    "shouldIncludeAllSuspendedStreaks": false
                },
                "extensions": {
                    "persistedQuery": {
                        "version": 1,
                        "sha256Hash": REWARD_LIST_HASH
                    }
                }
            })
        })
        .collect();

    let response = client
        .post("https://gql.twitch.tv/gql")
        .headers(create_web_gql_headers(token))
        .json(&request_body)
        .send()
        .await
        .map_err(|e| {
            ChunkFailure::other(t_args(
                "rs-watch-streak-gql-request-failed",
                &[("error", FluentValue::from(e.to_string()))],
            ))
        })?;

    if !response.status().is_success() {
        return Err(ChunkFailure::from_status(response.status()));
    }

    let response_text = response.text().await.map_err(|e| {
        ChunkFailure::other(t_args(
            "rs-watch-streak-read-response-failed",
            &[("error", FluentValue::from(e.to_string()))],
        ))
    })?;

    debug!("[WatchStreak] Raw batch response: {}", response_text);

    let parsed: Vec<WatchStreakResponse> = serde_json::from_str(&response_text).map_err(|e| {
        ChunkFailure::other(t_args(
            "rs-watch-streak-parse-response-failed",
            &[("error", FluentValue::from(e.to_string()))],
        ))
    })?;

    Ok(streaks_from_answers(chunk, parsed))
}

/// Batched streak read that keeps what Twitch did not answer apart from what it answered with
/// none: see `streaks_from_answers`. A failed chunk is logged and skipped; only a run where every
/// chunk failed is an error, or one stopped by a refused token (HTTP 401 or 403), which ends at
/// the first chunk that meets it.
pub(crate) async fn fetch_watch_streaks_batch(
    channel_ids: &[String],
) -> Result<HashMap<String, Option<WatchStreakSummary>>, String> {
    if channel_ids.is_empty() {
        return Ok(HashMap::new());
    }

    debug!(
        "[WatchStreak] Fetching batched watch streaks for {} channels",
        channel_ids.len()
    );

    let token = DropsAuthService::get_token().await.map_err(|e| {
        t_args(
            "rs-watch-streak-auth-token-failed",
            &[("error", FluentValue::from(e.to_string()))],
        )
    })?;

    let client = crate::services::http::client().clone();

    let mut run = ChunkRun::default();
    let chunks = channel_ids.chunks(35);
    let total = chunks.len();

    for chunk in chunks {
        let outcome = fetch_streak_chunk(&client, &token, chunk).await;
        if !run.record(outcome) {
            break;
        }
    }

    run.finish(total)
}

/// Fetch watch streaks for multiple channels in batched GQL requests.
/// Returns a map of channel_id -> WatchStreakSummary for channels with a positive streak.
#[tauri::command]
pub async fn get_watch_streaks_batch(
    channel_ids: Vec<String>,
) -> Result<HashMap<String, WatchStreakSummary>, String> {
    let fetched = fetch_watch_streaks_batch(&channel_ids).await?;
    Ok(fetched
        .into_iter()
        .filter_map(|(id, summary)| summary.filter(|s| s.streak_count > 0).map(|s| (id, s)))
        .collect())
}

#[cfg(test)]
mod batch_tests {
    use super::{streaks_from_answers, ChunkFailure, ChunkRun, WatchStreakResponse};
    use reqwest::StatusCode;
    use std::collections::HashMap;

    fn answered(id: &str) -> HashMap<String, Option<super::WatchStreakSummary>> {
        HashMap::from([(id.to_string(), None)])
    }

    #[test]
    fn a_refused_token_stops_the_run_and_fails_it_even_after_an_answered_chunk() {
        let mut run = ChunkRun::default();
        assert!(run.record(Ok(answered("1"))));
        assert!(!run.record(Err(ChunkFailure::from_status(StatusCode::UNAUTHORIZED))));
        assert!(run.finish(5).is_err());

        let mut run = ChunkRun::default();
        assert!(!run.record(Err(ChunkFailure::from_status(StatusCode::FORBIDDEN))));
        assert!(run.finish(5).is_err());
    }

    #[test]
    fn other_failures_skip_the_chunk_and_keep_reading() {
        for status in [StatusCode::TOO_MANY_REQUESTS, StatusCode::INTERNAL_SERVER_ERROR] {
            let mut run = ChunkRun::default();
            assert!(run.record(Err(ChunkFailure::from_status(status))));
            assert!(run.record(Ok(answered("2"))));
            let out = run.finish(2).expect("one chunk answered");
            assert!(out.contains_key("2"));
        }
        let mut run = ChunkRun::default();
        assert!(run.record(Err(ChunkFailure::other("timeout".to_string()))));
        assert!(run.record(Err(ChunkFailure::other("timeout".to_string()))));
        assert!(run.finish(2).is_err());
    }

    fn ids(list: &[&str]) -> Vec<String> {
        list.iter().map(|s| s.to_string()).collect()
    }

    fn answers(json: &str) -> Vec<WatchStreakResponse> {
        serde_json::from_str(json).expect("answers parse")
    }

    const STREAK_5: &str = r#"{"data":{"channel":{"self":{"watchStreakMilestone":{"watchStreakMilestone":{"id":"m1","value":"5","shareStatus":"CAN_SHARE"},"watchStreakThreshold":3,"watchStreakCopoBonus":300}}}}}"#;
    const CLEAN_NONE: &str = r#"{"data":{"channel":{"self":{"watchStreakMilestone":null}}}}"#;

    #[test]
    fn a_positive_streak_is_some_and_a_clean_none_is_none() {
        let out = streaks_from_answers(
            &ids(&["1", "2"]),
            answers(&format!("[{STREAK_5},{CLEAN_NONE}]")),
        );
        assert_eq!(out.get("1").and_then(|s| s.as_ref()).map(|s| s.streak_count), Some(5));
        assert!(matches!(out.get("2"), Some(None)));
    }

    #[test]
    fn a_zero_value_streak_is_a_clean_none() {
        let zero = STREAK_5.replace("\"value\":\"5\"", "\"value\":\"0\"");
        let out = streaks_from_answers(&ids(&["1"]), answers(&format!("[{zero}]")));
        assert!(matches!(out.get("1"), Some(None)));
    }

    #[test]
    fn an_answer_with_errors_or_no_data_is_left_out() {
        let errored = r#"{"errors":[{"message":"service error"}],"data":{"channel":null}}"#;
        let empty = r#"{"data":null}"#;
        let out = streaks_from_answers(
            &ids(&["1", "2", "3"]),
            answers(&format!("[{errored},{empty},{STREAK_5}]")),
        );
        assert!(!out.contains_key("1"));
        assert!(!out.contains_key("2"));
        assert!(out.contains_key("3"));
    }

    #[test]
    fn a_short_answer_array_leaves_the_rest_unanswered() {
        let out = streaks_from_answers(&ids(&["1", "2", "3"]), answers(&format!("[{STREAK_5}]")));
        assert_eq!(out.len(), 1);
        assert!(out.contains_key("1"));
    }

    #[test]
    fn a_long_answer_array_never_indexes_past_the_chunk() {
        let out = streaks_from_answers(
            &ids(&["1"]),
            answers(&format!("[{STREAK_5},{STREAK_5},{STREAK_5}]")),
        );
        assert_eq!(out.len(), 1);
    }
}

#[cfg(test)]
mod share_tests {
    use super::share_outcome;

    #[test]
    fn a_clean_payload_is_a_share() {
        assert_eq!(share_outcome(r#"{"data":{"shareViewerMilestone":{"error":null}}}"#), Ok(true));
    }

    #[test]
    fn a_refusal_code_is_not_a_share() {
        assert_eq!(
            share_outcome(r#"{"data":{"shareViewerMilestone":{"error":{"code":"MILESTONE_ALREADY_SHARED"}}}}"#),
            Ok(false)
        );
    }

    /// Twitch's real answer to an unauthenticated share (captured anonymously, fake ids): HTTP 200,
    /// a GraphQL error and a null payload. It used to count as shared.
    #[test]
    fn graphql_errors_with_a_null_payload_are_not_a_share() {
        let answer = r#"{"errors":[{"message":"unauthenticated","path":["shareViewerMilestone"],"extensions":{"code":"Unauthenticated"}}],"data":{"shareViewerMilestone":null},"extensions":{"durationMilliseconds":6,"operationName":"ShareMilestone"}}"#;
        let outcome = share_outcome(answer);
        assert!(matches!(&outcome, Err(why) if why.contains("unauthenticated")), "{outcome:?}");
    }

    #[test]
    fn no_payload_at_all_is_not_a_share() {
        assert!(share_outcome(r#"{"data":{"shareViewerMilestone":null}}"#).is_err());
        assert!(share_outcome(r#"{"data":null}"#).is_err());
    }
}
