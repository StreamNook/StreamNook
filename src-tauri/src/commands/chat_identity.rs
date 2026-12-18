use crate::services::drops_auth_service::DropsAuthService;
use crate::services::i18n::{t, t_args};
use log::debug;
use reqwest::header::{HeaderMap, HeaderValue, ACCEPT, AUTHORIZATION};
use reqwest::Client;
use serde::{Deserialize, Serialize};
use sn_i18n::FluentValue;
use crate::rt::{AppHandle, WebviewWindowBuilder};
use tauri::{Emitter, Manager, WebviewUrl};
use uuid::Uuid;

// Use Twitch Android app client ID for GQL operations
const ANDROID_CLIENT_ID: &str = env!("TWITCH_ANDROID_CLIENT_ID");
const CLIENT_URL: &str = "https://www.twitch.tv";
// GQL hash for badge selection mutation
const BADGE_MUTATION_HASH: &str =
    "5e1b7f0ba771ca8eb81c0fcd5b8f4ff559ec2dc71cc9256e04ec2665049fc4e5";

/// Create headers for GQL requests
fn create_gql_headers(token: &str) -> HeaderMap {
    let device_id = Uuid::new_v4().to_string().replace("-", "");
    let session_id = Uuid::new_v4().to_string().replace("-", "");

    let mut headers = HeaderMap::new();
    headers.insert("Client-ID", HeaderValue::from_static(ANDROID_CLIENT_ID));
    headers.insert(ACCEPT, HeaderValue::from_static("*/*"));
    // Accept-Language omitted - not required for GQL mutations and keeps it region-neutral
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

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) enum GqlBadgeUpdateOutcome {
    Ok,
    NoDropsAuth,
    GqlError(String),
    Http(u16),
    Network(String),
}

pub(crate) async fn gql_badge_update_checked(
    badge_id: &str,
    badge_version: &str,
) -> GqlBadgeUpdateOutcome {
    let token = match DropsAuthService::get_token().await {
        Ok(t) => t,
        Err(_) => {
            debug!("[ChatIdentity] No drops auth token available");
            return GqlBadgeUpdateOutcome::NoDropsAuth;
        }
    };

    debug!(
        "[ChatIdentity] Attempting fast GQL badge update for '{}/{}'",
        badge_id, badge_version
    );

    let client = crate::services::http::client().clone();
    let request_body = serde_json::json!({
        "operationName": "ChatSettings_SelectGlobalBadge",
        "variables": {
            "input": {
                "badgeSetID": badge_id,
                "badgeSetVersion": badge_version
            }
        },
        "extensions": {
            "persistedQuery": {
                "version": 1,
                "sha256Hash": BADGE_MUTATION_HASH
            }
        }
    });

    let response = match client
        .post("https://gql.twitch.tv/gql")
        .headers(create_gql_headers(&token))
        .json(&request_body)
        .send()
        .await
    {
        Ok(r) => r,
        Err(e) => {
            debug!("[ChatIdentity] GQL request failed: {}", e);
            return GqlBadgeUpdateOutcome::Network(e.to_string());
        }
    };

    let status = response.status();
    if !status.is_success() {
        debug!("[ChatIdentity] GQL returned {}", status);
        return GqlBadgeUpdateOutcome::Http(status.as_u16());
    }

    let response_text = match response.text().await {
        Ok(t) => t,
        Err(e) => {
            debug!("[ChatIdentity] Failed to read GQL response: {}", e);
            return GqlBadgeUpdateOutcome::Network(e.to_string());
        }
    };

    if let Ok(json) = serde_json::from_str::<serde_json::Value>(&response_text) {
        if let Some(errors) = json.get("errors") {
            let msg = errors
                .as_array()
                .and_then(|arr| arr.first())
                .and_then(|e| e.get("message"))
                .and_then(|m| m.as_str())
                .map(str::to_string)
                .unwrap_or_else(|| t("rs-chat-identity-graphql-error"));
            debug!("[ChatIdentity] GQL returned errors: {}", msg);
            return GqlBadgeUpdateOutcome::GqlError(msg);
        }

        if json.get("data").is_some() {
            debug!("[ChatIdentity] GQL badge update successful!");
            return GqlBadgeUpdateOutcome::Ok;
        }
    }

    debug!("[ChatIdentity] Unexpected GQL response format");
    GqlBadgeUpdateOutcome::GqlError(t("rs-chat-identity-unexpected-response"))
}

/// Try to update badge via direct GQL mutation (fast path)
/// Returns Ok(true) if successful, Ok(false) if should fallback, Err on actual error
async fn try_gql_badge_update(badge_id: &str, badge_version: &str) -> Result<bool, String> {
    match gql_badge_update_checked(badge_id, badge_version).await {
        GqlBadgeUpdateOutcome::Ok => Ok(true),
        _ => Ok(false),
    }
}

// ============================================================================
// GQL STRUCTS FOR BADGE FETCHING
// ============================================================================

// Query hash for ChatSettings_Badges - the actual query Twitch uses for the badge picker
const CHAT_SETTINGS_BADGES_HASH: &str =
    "f30c0381c916b81bad77302c3cf986094364fa2dfc63a598804cb5ee3743225c";

const CHANNEL_BADGES_QUERY: &str = "query StreamNookChannelBadges($channelLogin: String!) { currentUser { availableBadges { setID } } user(login: $channelLogin) { id self { selectedBadge { setID version title imageURL(size: QUADRUPLE) } availableBadges { setID version title imageURL(size: QUADRUPLE) } selectedChannelAuthorityBadge { setID version title imageURL(size: QUADRUPLE) } availableChannelAuthorityBadges { setID version title imageURL(size: QUADRUPLE) } } } }";

const SELECT_CHANNEL_BADGE_MUTATION: &str = "mutation StreamNookSelectChannelBadge($input: SelectChannelBadgeInput!) { selectChannelBadge(input: $input) { user { id } } }";

const DESELECT_CHANNEL_BADGE_MUTATION: &str = "mutation StreamNookDeselectChannelBadge($input: DeselectChannelBadgeInput!) { deselectChannelBadge(input: $input) { user { id } } }";

const SELECT_CHANNEL_AUTHORITY_BADGE_MUTATION: &str = "mutation StreamNookSelectChannelAuthorityBadge($input: SelectChannelAuthorityBadgeInput!) { selectChannelAuthorityBadge(input: $input) { user { id } } }";

#[derive(Debug, Serialize)]
struct BadgeCollectionRequest {
    #[serde(rename = "operationName")]
    operation_name: String,
    variables: BadgeCollectionVariables,
    extensions: GQLExtensions,
}

#[derive(Debug, Serialize)]
struct BadgeCollectionVariables {
    #[serde(rename = "channelLogin")]
    channel_login: String,
}

#[derive(Debug, Serialize)]
struct GQLExtensions {
    #[serde(rename = "persistedQuery")]
    persisted_query: PersistedQuery,
}

#[derive(Debug, Serialize)]
struct PersistedQuery {
    version: i32,
    #[serde(rename = "sha256Hash")]
    sha256_hash: String,
}

#[derive(Debug, Deserialize)]
struct BadgeCollectionResponse {
    data: Option<BadgeCollectionData>,
}

#[derive(Debug, Deserialize)]
struct BadgeCollectionData {
    #[serde(rename = "currentUser", default)]
    current_user: Option<CurrentUserBadges>,
}

#[derive(Debug, Deserialize)]
struct CurrentUserBadges {
    #[serde(rename = "selectedBadge", default)]
    selected_badge: Option<GQLBadge>,
    #[serde(rename = "availableBadges", default)]
    available_badges: Vec<GQLBadge>,
}

#[derive(Debug, Clone, Deserialize)]
struct GQLBadge {
    #[serde(rename = "setID")]
    set_id: String,
    version: String,
    #[serde(default)]
    title: Option<String>,
    #[serde(rename = "imageURL", default)]
    image_url: Option<String>,
    #[serde(rename = "image1x", default)]
    image_1x: Option<String>,
    #[serde(rename = "image2x", default)]
    image_2x: Option<String>,
    #[serde(rename = "image4x", default)]
    image_4x: Option<String>,
}

fn map_gql_badges(
    available_badges: Vec<GQLBadge>,
    selected_badge: Option<(String, String)>,
) -> Vec<ChatIdentityBadge> {
    let badges: Vec<ChatIdentityBadge> = available_badges
        .into_iter()
        .map(|b| {
            let is_selected = selected_badge
                .as_ref()
                .is_some_and(|(sel_id, sel_ver)| sel_id == &b.set_id && sel_ver == &b.version);
            ChatIdentityBadge {
                id: b.set_id.clone(),
                version: b.version,
                title: b.title.unwrap_or_else(|| b.set_id.clone()),
                image_url: b
                    .image_url
                    .or(b.image_4x)
                    .or(b.image_2x)
                    .or(b.image_1x)
                    .unwrap_or_else(|| {
                        format!("https://static-cdn.jtvnw.net/badges/v1/{}/3", b.set_id)
                    }),
                is_selected,
            }
        })
        .collect();

    let mut seen = std::collections::HashSet::new();
    let mut sorted_badges: Vec<ChatIdentityBadge> = badges
        .into_iter()
        .filter(|b| seen.insert((b.id.clone(), b.version.clone())))
        .collect();

    sorted_badges.sort_by(|a, b| {
        if a.is_selected && !b.is_selected {
            std::cmp::Ordering::Less
        } else if !a.is_selected && b.is_selected {
            std::cmp::Ordering::Greater
        } else {
            a.title.to_lowercase().cmp(&b.title.to_lowercase())
        }
    });

    sorted_badges
}

pub(crate) async fn gql_badge_fetch_for_picker(username: &str) -> Vec<ChatIdentityBadge> {
    try_gql_badge_fetch(username).await.ok().flatten().unwrap_or_default()
}

/// Try to fetch badges via GQL (fast path)
/// Returns Ok(Some(badges)) if successful, Ok(None) if should fallback
async fn try_gql_badge_fetch(username: &str) -> Result<Option<Vec<ChatIdentityBadge>>, String> {
    debug!(
        "[ChatIdentity] Attempting fast GQL badge fetch for '{}'",
        username
    );

    let token = match DropsAuthService::get_token().await {
        Ok(t) => t,
        Err(_) => {
            debug!("[ChatIdentity] No drops auth token, will use browser fallback");
            return Ok(None);
        }
    };

    let client = crate::services::http::client().clone();

    let (available_badges, selected_badge) =
        match fetch_badge_collection(&client, username, &token).await {
            Ok(result) => result,
            Err(e) => {
                debug!(
                    "[ChatIdentity] Badge fetch failed: {}, will use browser fallback",
                    e
                );
                return Ok(None);
            }
        };

    if available_badges.is_empty() {
        debug!("[ChatIdentity] No badges found via GQL, will use browser fallback");
        return Ok(None);
    }

    let sorted_badges = map_gql_badges(available_badges, selected_badge);

    debug!(
        "[ChatIdentity] GQL fetch successful! Found {} badges",
        sorted_badges.len()
    );
    Ok(Some(sorted_badges))
}

/// The signed-in user's full global badge collection as "set_id/version"
/// strings, via the badge picker's `ChatSettings_Badges` query. This is the
/// only GQL source left for the global collection since Twitch dropped
/// `user.globalBadgeCollection` (2026-09); badge_service.rs merges it into the
/// profile overlay's earned set. Answers for the TOKEN's user only.
pub(crate) async fn fetch_badge_collection_ids(
    username: &str,
    token: &str,
) -> Result<Vec<String>, String> {
    let client = crate::services::http::client().clone();
    let (available, _selected) = fetch_badge_collection(&client, username, token).await?;
    Ok(available
        .into_iter()
        .map(|b| format!("{}/{}", b.set_id, b.version))
        .collect())
}

/// Fetch available badges and selected badge via ChatSettings_Badges query
/// Returns (available_badges, selected_badge_set_id_and_version)
async fn fetch_badge_collection(
    client: &Client,
    username: &str,
    token: &str,
) -> Result<(Vec<GQLBadge>, Option<(String, String)>), String> {
    let request = BadgeCollectionRequest {
        operation_name: "ChatSettings_Badges".to_string(),
        variables: BadgeCollectionVariables {
            channel_login: username.to_string(),
        },
        extensions: GQLExtensions {
            persisted_query: PersistedQuery {
                version: 1,
                sha256_hash: CHAT_SETTINGS_BADGES_HASH.to_string(),
            },
        },
    };

    let response = client
        .post("https://gql.twitch.tv/gql")
        .headers(create_gql_headers(token))
        .json(&vec![request])
        .send()
        .await
        .map_err(|e| {
            t_args(
                "rs-chat-identity-request-failed",
                &[("error", FluentValue::from(e.to_string()))],
            )
        })?;

    if !response.status().is_success() {
        return Err(format!("HTTP {}", response.status()));
    }

    let response_text = response
        .text()
        .await
        .map_err(|e| {
            t_args(
                "rs-chat-identity-read-failed",
                &[("error", FluentValue::from(e.to_string()))],
            )
        })?;

    let responses: Vec<BadgeCollectionResponse> = serde_json::from_str(&response_text)
        .map_err(|e| {
            t_args(
                "rs-chat-identity-parse-failed",
                &[("error", FluentValue::from(e.to_string()))],
            )
        })?;

    let current_user = responses
        .into_iter()
        .next()
        .and_then(|r| r.data)
        .and_then(|d| d.current_user);

    match current_user {
        Some(user) => {
            let selected = user.selected_badge.map(|b| (b.set_id, b.version));
            Ok((user.available_badges, selected))
        }
        None => Err(t("rs-chat-identity-not-authenticated")),
    }
}

/// Result of a badge scrape action
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BadgeScrapeResult {
    pub success: bool,
    pub message: String,
    pub badges: Vec<ChatIdentityBadge>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct ChatIdentityBadge {
    pub id: String,
    pub version: String,
    pub title: String,
    pub image_url: String,
    pub is_selected: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct ChannelBadgesResult {
    pub channel_id: Option<String>,
    pub channel_login: String,
    pub drops_signed_in: bool,
    pub has_override: bool,
    pub badges: Vec<ChatIdentityBadge>,
    pub channel_exclusive_ids: Vec<String>,
    pub authority_badges: Vec<ChatIdentityBadge>,
}

#[derive(Debug, Deserialize)]
struct ChannelBadgesResponse {
    data: Option<ChannelBadgesData>,
    #[serde(default)]
    errors: Option<Vec<ChannelBadgesError>>,
}

#[derive(Debug, Deserialize)]
struct ChannelBadgesError {
    message: Option<String>,
}

#[derive(Debug, Deserialize)]
struct ChannelBadgesData {
    #[serde(rename = "currentUser", default)]
    current_user: Option<GlobalBadgeSetIds>,
    user: Option<ChannelBadgesUser>,
}

#[derive(Debug, Deserialize)]
struct GlobalBadgeSetIds {
    #[serde(rename = "availableBadges", default)]
    available_badges: Vec<BadgeSetIdOnly>,
}

#[derive(Debug, Deserialize)]
struct BadgeSetIdOnly {
    #[serde(rename = "setID")]
    set_id: String,
}

#[derive(Debug, Deserialize)]
struct ChannelBadgesUser {
    id: Option<String>,
    #[serde(rename = "self", default)]
    self_edge: Option<ChannelSelfBadges>,
}

#[derive(Debug, Deserialize)]
struct ChannelSelfBadges {
    #[serde(rename = "selectedBadge", default)]
    selected_badge: Option<GQLBadge>,
    #[serde(rename = "availableBadges", default)]
    available_badges: Vec<GQLBadge>,
    #[serde(rename = "selectedChannelAuthorityBadge", default)]
    selected_channel_authority_badge: Option<GQLBadge>,
    #[serde(rename = "availableChannelAuthorityBadges", default)]
    available_channel_authority_badges: Vec<GQLBadge>,
}

fn parse_channel_badges_response(
    channel_login: &str,
    response_text: &str,
) -> Result<ChannelBadgesResult, String> {
    let parsed: ChannelBadgesResponse = serde_json::from_str(response_text).map_err(|e| {
        t_args(
            "rs-chat-identity-parse-failed",
            &[("error", FluentValue::from(e.to_string()))],
        )
    })?;

    if let Some(errors) = parsed.errors {
        if let Some(first) = errors.first() {
            let msg = first
                .message
                .clone()
                .unwrap_or_else(|| t("rs-chat-identity-graphql-error"));
            return Err(msg);
        }
    }

    let data = parsed.data.ok_or_else(|| {
        t_args(
            "rs-chat-identity-channel-not-found",
            &[("channel", FluentValue::from(channel_login))],
        )
    })?;

    let global_set_ids: Option<std::collections::HashSet<String>> = data
        .current_user
        .map(|cu| cu.available_badges.into_iter().map(|b| b.set_id).collect());

    let user = data.user.ok_or_else(|| {
        t_args(
            "rs-chat-identity-channel-not-found",
            &[("channel", FluentValue::from(channel_login))],
        )
    })?;

    let Some(self_edge) = user.self_edge else {
        return Ok(ChannelBadgesResult {
            channel_id: user.id,
            channel_login: channel_login.to_string(),
            drops_signed_in: false,
            has_override: false,
            badges: Vec::new(),
            channel_exclusive_ids: Vec::new(),
            authority_badges: Vec::new(),
        });
    };

    let selected = self_edge.selected_badge.map(|b| (b.set_id, b.version));
    let has_override = selected.is_some();
    let mut badges = map_gql_badges(self_edge.available_badges, selected);

    let channel_exclusive_set: std::collections::HashSet<String> = match global_set_ids {
        Some(globals) => badges
            .iter()
            .filter(|b| !globals.contains(&b.id))
            .map(|b| b.id.clone())
            .collect(),
        None => badges
            .iter()
            .filter(|b| is_known_channel_badge_set(&b.id))
            .map(|b| b.id.clone())
            .collect(),
    };

    badges.sort_by(|a, b| {
        let a_excl = channel_exclusive_set.contains(&a.id);
        let b_excl = channel_exclusive_set.contains(&b.id);
        b.is_selected
            .cmp(&a.is_selected)
            .then_with(|| b_excl.cmp(&a_excl))
            .then_with(|| a.title.to_lowercase().cmp(&b.title.to_lowercase()))
    });

    let mut channel_exclusive_ids: Vec<String> = channel_exclusive_set.into_iter().collect();
    channel_exclusive_ids.sort();

    let selected_auth = self_edge
        .selected_channel_authority_badge
        .map(|b| (b.set_id, b.version));
    let authority_badges = map_gql_badges(
        self_edge.available_channel_authority_badges,
        selected_auth,
    );

    Ok(ChannelBadgesResult {
        channel_id: user.id,
        channel_login: channel_login.to_string(),
        drops_signed_in: true,
        has_override,
        badges,
        channel_exclusive_ids,
        authority_badges,
    })
}

fn is_known_channel_badge_set(set_id: &str) -> bool {
    matches!(
        set_id,
        "subscriber"
            | "founder"
            | "bits"
            | "bits-leader"
            | "sub-gifter"
            | "sub-gift-leader"
            | "predictions"
            | "hype-train"
            | "moments"
            | "artist-badge"
            | "clip-champ"
    ) || set_id.starts_with("campaign-")
}

fn parse_channel_badge_mutation_response(
    response_text: &str,
    field_name: &str,
) -> GqlBadgeUpdateOutcome {
    let Ok(json) = serde_json::from_str::<serde_json::Value>(response_text) else {
        return GqlBadgeUpdateOutcome::GqlError(t("rs-chat-identity-unexpected-response"));
    };
    if let Some(errors) = json.get("errors").and_then(|e| e.as_array()) {
        if !errors.is_empty() {
            let msg = errors
                .first()
                .and_then(|e| e.get("message"))
                .and_then(|m| m.as_str())
                .map(str::to_string)
                .unwrap_or_else(|| t("rs-chat-identity-graphql-error"));
            return GqlBadgeUpdateOutcome::GqlError(msg);
        }
    }
    if json
        .get("data")
        .and_then(|d| d.get(field_name))
        .and_then(|s| s.get("user"))
        .and_then(|u| u.get("id"))
        .and_then(|id| id.as_str())
        .is_some()
    {
        return GqlBadgeUpdateOutcome::Ok;
    }
    GqlBadgeUpdateOutcome::GqlError(t("rs-chat-identity-unexpected-response"))
}

pub(crate) async fn fetch_channel_badges_gql(
    channel_login: &str,
) -> Result<ChannelBadgesResult, String> {
    let normalized = channel_login.trim().trim_start_matches('#').to_lowercase();
    if normalized.is_empty() {
        return Err(t("rs-chat-identity-channel-required"));
    }

    let token = match DropsAuthService::get_token().await {
        Ok(t) => t,
        Err(_) => {
            return Ok(ChannelBadgesResult {
                channel_id: None,
                channel_login: normalized,
                drops_signed_in: false,
                has_override: false,
                badges: Vec::new(),
                channel_exclusive_ids: Vec::new(),
                authority_badges: Vec::new(),
            });
        }
    };

    let client = crate::services::http::client().clone();
    let request_body = serde_json::json!({
        "operationName": "StreamNookChannelBadges",
        "query": CHANNEL_BADGES_QUERY,
        "variables": {
            "channelLogin": normalized
        }
    });

    let response = client
        .post("https://gql.twitch.tv/gql")
        .headers(create_gql_headers(&token))
        .json(&request_body)
        .send()
        .await
        .map_err(|e| {
            t_args(
                "rs-chat-identity-request-failed",
                &[("error", FluentValue::from(e.to_string()))],
            )
        })?;

    if !response.status().is_success() {
        return Err(format!("HTTP {}", response.status()));
    }

    let response_text = response
        .text()
        .await
        .map_err(|e| {
            t_args(
                "rs-chat-identity-read-failed",
                &[("error", FluentValue::from(e.to_string()))],
            )
        })?;

    parse_channel_badges_response(&normalized, &response_text)
}

pub(crate) async fn gql_channel_badge_update_checked(
    channel_id: &str,
    badge_id: &str,
    badge_version: &str,
    authority: bool,
) -> GqlBadgeUpdateOutcome {
    let channel_id = channel_id.trim();
    if channel_id.is_empty() {
        return GqlBadgeUpdateOutcome::GqlError(t("rs-chat-identity-channel-id-required"));
    }

    let token = match DropsAuthService::get_token().await {
        Ok(t) => t,
        Err(_) => {
            debug!("[ChatIdentity] No drops auth token available for channel badge update");
            return GqlBadgeUpdateOutcome::NoDropsAuth;
        }
    };

    let client = crate::services::http::client().clone();
    let badge_id_trimmed = badge_id.trim();
    let badge_version_trimmed = badge_version.trim();
    let (request_body, payload_field) = if authority {
        if badge_id_trimmed.is_empty() {
            return GqlBadgeUpdateOutcome::GqlError(t("rs-chat-identity-authority-badge-required"));
        }
        let mut input = serde_json::Map::new();
        input.insert(
            "channelID".to_string(),
            serde_json::Value::String(channel_id.to_string()),
        );
        input.insert(
            "badgeSetID".to_string(),
            serde_json::Value::String(badge_id_trimmed.to_string()),
        );
        if !badge_version_trimmed.is_empty() {
            input.insert(
                "badgeSetVersion".to_string(),
                serde_json::Value::String(badge_version_trimmed.to_string()),
            );
        }
        (
            serde_json::json!({
                "operationName": "StreamNookSelectChannelAuthorityBadge",
                "query": SELECT_CHANNEL_AUTHORITY_BADGE_MUTATION,
                "variables": { "input": input }
            }),
            "selectChannelAuthorityBadge",
        )
    } else if badge_id_trimmed.is_empty() {
        (
            serde_json::json!({
                "operationName": "StreamNookDeselectChannelBadge",
                "query": DESELECT_CHANNEL_BADGE_MUTATION,
                "variables": {
                    "input": { "channelID": channel_id }
                }
            }),
            "deselectChannelBadge",
        )
    } else {
        let mut input = serde_json::Map::new();
        input.insert(
            "channelID".to_string(),
            serde_json::Value::String(channel_id.to_string()),
        );
        input.insert(
            "badgeSetID".to_string(),
            serde_json::Value::String(badge_id_trimmed.to_string()),
        );
        if !badge_version_trimmed.is_empty() {
            input.insert(
                "badgeSetVersion".to_string(),
                serde_json::Value::String(badge_version_trimmed.to_string()),
            );
        }
        (
            serde_json::json!({
                "operationName": "StreamNookSelectChannelBadge",
                "query": SELECT_CHANNEL_BADGE_MUTATION,
                "variables": { "input": input }
            }),
            "selectChannelBadge",
        )
    };

    let response = match client
        .post("https://gql.twitch.tv/gql")
        .headers(create_gql_headers(&token))
        .json(&request_body)
        .send()
        .await
    {
        Ok(r) => r,
        Err(e) => {
            debug!("[ChatIdentity] Channel badge GQL request failed: {}", e);
            return GqlBadgeUpdateOutcome::Network(e.to_string());
        }
    };

    let status = response.status();
    if !status.is_success() {
        debug!("[ChatIdentity] Channel badge GQL returned {}", status);
        return GqlBadgeUpdateOutcome::Http(status.as_u16());
    }

    let response_text = match response.text().await {
        Ok(t) => t,
        Err(e) => {
            debug!("[ChatIdentity] Failed to read channel badge GQL response: {}", e);
            return GqlBadgeUpdateOutcome::Network(e.to_string());
        }
    };

    parse_channel_badge_mutation_response(&response_text, payload_field)
}

#[tauri::command]
pub async fn fetch_channel_identity_badges(
    app: AppHandle,
    channel_login: String,
) -> Result<ChannelBadgesResult, String> {
    let result = fetch_channel_badges_gql(&channel_login).await?;
    #[cfg(desktop)]
    {
        if !result.badges.is_empty() {
            queue_identity_badge_art(&app, &result.badges);
        }
        if !result.authority_badges.is_empty() {
            queue_identity_badge_art(&app, &result.authority_badges);
        }
    }
    #[cfg(not(desktop))]
    let _ = app;
    Ok(result)
}

#[tauri::command]
pub async fn update_channel_chat_identity(
    channel_id: String,
    badge_id: String,
    badge_version: String,
    authority: Option<bool>,
) -> Result<BadgeUpdateResult, String> {
    use crate::services::twitch_approval::{run, NEEDS_DROPS_AUTH};
    let is_authority = authority.unwrap_or(false);
    let cid = channel_id.as_str();
    let bid = badge_id.as_str();
    let bver = badge_version.as_str();
    run(|| async move {
        match gql_channel_badge_update_checked(cid, bid, bver, is_authority).await {
            GqlBadgeUpdateOutcome::Ok => Ok(()),
            GqlBadgeUpdateOutcome::NoDropsAuth => Err(anyhow::anyhow!(NEEDS_DROPS_AUTH)),
            GqlBadgeUpdateOutcome::GqlError(msg) => {
                if msg.eq_ignore_ascii_case("unauthenticated") {
                    Err(anyhow::anyhow!(NEEDS_DROPS_AUTH))
                } else {
                    Err(anyhow::anyhow!(msg))
                }
            }
            GqlBadgeUpdateOutcome::Http(401) => Err(anyhow::anyhow!(NEEDS_DROPS_AUTH)),
            GqlBadgeUpdateOutcome::Http(code) => Err(anyhow::anyhow!(
                "{}",
                t_args(
                    "rs-chat-identity-http-error",
                    &[("code", FluentValue::from(i64::from(code)))],
                )
            )),
            GqlBadgeUpdateOutcome::Network(msg) => Err(anyhow::anyhow!(
                "{}",
                t_args(
                    "rs-chat-identity-network-error",
                    &[("error", FluentValue::from(msg))],
                )
            )),
        }
    })
    .await?;

    Ok(BadgeUpdateResult {
        success: true,
        message: if badge_id.trim().is_empty() {
            "Using global badge in this channel".to_string()
        } else {
            "Channel badge updated".to_string()
        },
        badge_id,
    })
}

/// Disk-cache requests for your own Twitch badges, under the id chat rows use
/// for the same art (`twitch-<set>/<version>`), so Customize's wall and chat
/// share one copy and open from disk.
pub fn identity_badge_requests(
    badges: &[ChatIdentityBadge],
) -> Vec<crate::services::asset_cache_queue::AssetRequest> {
    badges
        .iter()
        .filter(|b| !b.id.is_empty() && !b.image_url.is_empty())
        .map(|b| crate::services::asset_cache_queue::AssetRequest {
            id: format!("twitch-{}/{}", b.id, b.version),
            url: b.image_url.clone(),
        })
        .collect()
}

#[cfg(desktop)]
fn queue_identity_badge_art(app: &AppHandle, badges: &[ChatIdentityBadge]) {
    crate::services::asset_cache_queue::enqueue(
        app,
        crate::services::asset_cache_queue::AssetKind::Badge,
        identity_badge_requests(badges),
        false,
    );
}

// ── Android: the GQL path only ───────────────────────────────────────────────
//
// The desktop commands are `#[cfg(desktop)]` because of what they fall back TO,
// not what they do first: a hidden webview that scrapes (or drives) Twitch's own
// badge editor. Android has no second window to hand that job to.
//
// The fast paths above are plain HTTP against gql.twitch.tv, so they work on the
// phone unchanged. These wrappers expose exactly that and nothing else: when GQL
// declines, the answer is an error the UI can explain rather than a fallback
// that cannot exist. Both need the drops token, which is why the caller checks
// `is_drops_authenticated` first and says so plainly.

/// Global badges you can wear, and which one you are wearing.
#[cfg(mobile)]
#[tauri::command]
pub async fn fetch_chat_identity_badges_gql(
    username: String,
) -> Result<Vec<ChatIdentityBadge>, String> {
    match try_gql_badge_fetch(&username).await? {
        Some(badges) => Ok(badges),
        None => Err("NEEDS_DROPS_AUTH".to_string()),
    }
}

/// Wear a global badge. `badge_version` comes back with the badge from the fetch.
/// Without the Drops approval it asks for it in the sign-in sheet and tries
/// once more (`twitch_approval::run`); a closed sheet answers `APPROVAL_CLOSED`.
#[cfg(mobile)]
#[tauri::command]
pub async fn update_chat_identity_gql(
    badge_id: String,
    badge_version: String,
) -> Result<(), String> {
    use crate::services::twitch_approval::{run, NEEDS_DROPS_AUTH};
    let (id, version) = (badge_id.as_str(), badge_version.as_str());
    run(|| async move {
        match try_gql_badge_update(id, version).await {
            Ok(true) => Ok(()),
            Ok(false) => Err(anyhow::anyhow!(NEEDS_DROPS_AUTH)),
            Err(e) => Err(anyhow::anyhow!(e)),
        }
    })
    .await
}

/// Result of setting a badge
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BadgeUpdateResult {
    pub success: bool,
    pub message: String,
    pub badge_id: String,
}

/// Generate the scraper script for fetching chat identity badges
fn generate_badge_scraper_script() -> String {
    r#"
    // StreamNook Chat Identity Badge Scraper
    (async function() {
        // Wait for page to fully load - popout chat can be slow
        await new Promise(r => setTimeout(r, 3000));
        
        console.log('%c✨ StreamNook Badge Scraper', 'font-size:16px;font-weight:bold;color:#a855f7');
        
        const wait = (ms) => new Promise(r => setTimeout(r, ms));
        
        // Wait for element helper with better logging
        async function waitFor(selector, timeout = 15000, description = '') {
            const start = Date.now();
            console.log('[BadgeScraper] Waiting for:', description || selector);
            while (Date.now() - start < timeout) {
                const el = document.querySelector(selector);
                if (el) {
                    console.log('[BadgeScraper] Found:', description || selector);
                    return el;
                }
                await wait(300);
            }
            console.log('[BadgeScraper] Timeout waiting for:', description || selector);
            return null;
        }

        try {
            // 1. Wait for chat to be ready - try multiple indicators
            console.log('[BadgeScraper] Waiting for chat to load...');
            
            // First check if we're logged in
            const loginBtn = document.querySelector('[data-a-target="login-button"]');
            if (loginBtn) {
                throw new Error('NOT_LOGGED_IN: Please log in to Twitch in your browser first');
            }
            
            // Wait for chat input OR the chat room container
            let chatReady = await waitFor('[data-a-target="chat-input"]', 12000, 'chat input');
            if (!chatReady) {
                chatReady = await waitFor('.chat-room', 5000, 'chat room');
            }
            if (!chatReady) {
                chatReady = await waitFor('.stream-chat', 5000, 'stream chat');
            }
            
            if (!chatReady) {
                throw new Error('Chat failed to load - chat input/room not found');
            }
            
            console.log('[BadgeScraper] Chat loaded, looking for identity button...');
            await wait(1000);

            // 2. Find and click Identity Button - try multiple approaches
            let identityBtn = null;
            
            // Method 1: Look for ChatBadgeCarousel (the actual Twitch label)
            identityBtn = document.querySelector('[aria-label="ChatBadgeCarousel"]') || 
                         document.querySelector('button[aria-label="ChatBadgeCarousel"]');
            
            // Method 2: Also try "Chat Identity" as fallback
            if (!identityBtn) {
                identityBtn = document.querySelector('[aria-label="Chat Identity"]') || 
                             document.querySelector('button[aria-label="Chat Identity"]');
            }
            
            // Method 3: Look in chat input buttons container for various identity-related labels
            if (!identityBtn) {
                const chatButtons = document.querySelectorAll('.chat-input__buttons-container button, [class*="chat-input"] button');
                for (const btn of chatButtons) {
                    const label = btn.getAttribute('aria-label') || '';
                    const lowerLabel = label.toLowerCase();
                    if (lowerLabel.includes('identity') || 
                        lowerLabel.includes('badge') || 
                        lowerLabel.includes('appearance') ||
                        lowerLabel.includes('carousel')) {
                        identityBtn = btn;
                        console.log('[BadgeScraper] Found identity button by label:', label);
                        break;
                    }
                }
            }
            
            // Method 4: Search all buttons for badge/carousel related labels
            if (!identityBtn) {
                const allButtons = document.querySelectorAll('button');
                for (const btn of allButtons) {
                    const ariaLabel = btn.getAttribute('aria-label') || '';
                    const lowerLabel = ariaLabel.toLowerCase();
                    if (lowerLabel.includes('badgecarousel') || 
                        lowerLabel.includes('badge carousel') ||
                        lowerLabel === 'chatbadgecarousel') {
                        identityBtn = btn;
                        console.log('[BadgeScraper] Found identity button:', ariaLabel);
                        break;
                    }
                }
            }
            
            if (!identityBtn) {
                // Log available buttons for debugging
                const btns = document.querySelectorAll('button');
                const btnLabels = Array.from(btns).map(b => b.getAttribute('aria-label')).filter(Boolean);
                console.log('[BadgeScraper] Available button labels:', btnLabels.join(', '));
                throw new Error('Identity button not found. Available buttons: ' + btnLabels.slice(0, 10).join(', '));
            }
            
            console.log('[BadgeScraper] Found identity button, clicking...');
            identityBtn.click();
            await wait(500);

            // 3. Wait for the identity menu to appear
            console.log('[BadgeScraper] Waiting for identity menu...');
            let menu = await waitFor('.chat-identity-menu', 5000, 'identity menu');
            
            // Sometimes the menu class is different
            if (!menu) {
                menu = await waitFor('.scrollable-area.chat-identity-menu', 3000, 'scrollable identity menu');
            }
            if (!menu) {
                // Look for any scrollable area that appeared after the click
                menu = await waitFor('[class*="chat-identity"]', 3000, 'chat identity container');
            }
            
            if (!menu) {
                throw new Error('Identity menu did not appear after clicking the button');
            }

            console.log('[BadgeScraper] Identity menu opened!');

            // 4. Wait for badges to populate (they load async)
            await wait(2000);

            // 5. Scrape Global Badges
            console.log('[BadgeScraper] Scraping badges...');
            const badges = [];
            
            // Find all badge elements with data-badge-id attribute
            const badgeElements = document.querySelectorAll('[data-badge-id]');
            
            console.log('[BadgeScraper] Found', badgeElements.length, 'badge elements with data-badge-id');
            
            if (badgeElements.length === 0) {
                // Debug: log the menu content
                console.log('[BadgeScraper] Menu HTML snippet:', menu.innerHTML.substring(0, 500));
            }
            
            badgeElements.forEach(el => {
                const id = el.getAttribute('data-badge-id');
                const version = el.getAttribute('data-badge-version') || '1';
                const title = el.getAttribute('data-badge-title') || id;
                const img = el.querySelector('img');
                
                // Skip "none" badge entry and channel-specific badges (broadcaster, subscriber)
                if (!id || id === 'none' || id === 'broadcaster' || id === 'subscriber') return;
                
                if (id && img) {
                    // Check selection state - Twitch uses aria-checked on the img or a selected class on wrapper
                    const imgAriaChecked = img.getAttribute('aria-checked') === 'true';
                    const hasSelectedClass = el.classList.contains('edit-appearance__badge-chooser--selected--thick') ||
                                            el.classList.contains('edit-appearance__badge-chooser--selected');
                    
                    const isSelected = imgAriaChecked || hasSelectedClass;
                    
                    badges.push({
                        id: id,
                        version: version,
                        title: title,
                        image_url: img.src,
                        is_selected: isSelected
                    });
                }
            });

            console.log('[BadgeScraper] Collected', badges.length, 'badges');
            
            // Sort badges: selected first, then alphabetically
            badges.sort((a, b) => {
                if (a.is_selected && !b.is_selected) return -1;
                if (!a.is_selected && b.is_selected) return 1;
                return a.title.localeCompare(b.title);
            });

            // Send result back to Tauri
            console.log('[BadgeScraper] Sending result to Tauri...');
            await window.__TAURI_INTERNALS__.invoke('receive_badge_data', {
                result: {
                    success: badges.length > 0,
                    message: badges.length > 0 ? 'Found ' + badges.length + ' badges' : 'No badges found in menu',
                    badges: badges
                }
            });
            
            console.log('[BadgeScraper] ✅ Complete!');

        } catch (e) {
            console.error('[BadgeScraper] ❌ Error:', e.message);
            await window.__TAURI_INTERNALS__.invoke('receive_badge_data', {
                result: {
                    success: false,
                    message: e.message,
                    badges: []
                }
            });
        }
    })();
    "#.to_string()
}

/// Generate the script for updating/selecting a chat identity badge
fn generate_badge_update_script(badge_id: &str, badge_version: &str) -> String {
    format!(
        r#"
    // StreamNook Chat Identity Badge Updater
    (async function() {{
        // Wait for page to load
        await new Promise(r => setTimeout(r, 2000));
        
        console.log('%c✨ StreamNook Badge Updater', 'font-size:16px;font-weight:bold;color:#a855f7');
        console.log('[BadgeUpdater] Setting badge:', '{badge_id}', 'version:', '{badge_version}');
        
        const wait = (ms) => new Promise(r => setTimeout(r, ms));
        
        async function waitFor(selector, timeout = 10000) {{
            const start = Date.now();
            while (Date.now() - start < timeout) {{
                const el = document.querySelector(selector);
                if (el) return el;
                await wait(200);
            }}
            return null;
        }}

        try {{
            // 1. Wait for chat input
            const chatInput = await waitFor('[data-a-target="chat-input"]', 15000);
            if (!chatInput) {{
                if (document.querySelector('[data-a-target="login-button"]')) {{
                    throw new Error('NOT_LOGGED_IN');
                }}
                throw new Error('Chat not loaded');
            }}

            // 2. Open identity menu - try ChatBadgeCarousel first (actual Twitch label)
            let identityBtn = document.querySelector('[aria-label="ChatBadgeCarousel"]') || 
                             document.querySelector('button[aria-label="ChatBadgeCarousel"]') ||
                             document.querySelector('[aria-label="Chat Identity"]') || 
                             document.querySelector('button[aria-label="Chat Identity"]');
            
            if (!identityBtn) {{
                // Search all buttons for badge carousel
                const allButtons = document.querySelectorAll('button');
                for (const btn of allButtons) {{
                    const label = (btn.getAttribute('aria-label') || '').toLowerCase();
                    if (label.includes('badge') && label.includes('carousel')) {{
                        identityBtn = btn;
                        break;
                    }}
                }}
            }}
            
            if (!identityBtn) {{
                throw new Error('Identity button not found');
            }}
            
            identityBtn.click();
            console.log('[BadgeUpdater] Opened identity menu');

            // 3. Wait for menu
            const menu = await waitFor('.chat-identity-menu', 5000);
            if (!menu) {{
                throw new Error('Menu did not appear');
            }}

            await wait(1000); // Let badges populate

            // 4. Find and click the target badge
            const targetId = '{badge_id}';
            let badgeBtn = menu.querySelector('[data-badge-id="' + targetId + '"]');
            
            if (!badgeBtn) {{
                // Try alternate search - look through all badge elements
                const allBadges = menu.querySelectorAll('[data-badge-id]');
                for (const badge of allBadges) {{
                    if (badge.getAttribute('data-badge-id') === targetId) {{
                        badgeBtn = badge;
                        break;
                    }}
                }}
            }}
            
            if (!badgeBtn) {{
                throw new Error('Badge not found in menu: ' + targetId);
            }}

            // Click the badge to select it
            badgeBtn.click();
            console.log('[BadgeUpdater] Clicked badge:', targetId);
            
            // Wait for Twitch to process the selection
            await wait(1000);
            
            // Verify the badge is now selected
            const isNowSelected = badgeBtn.classList.contains('edit-appearance__badge-chooser--selected--thick') ||
                                 badgeBtn.classList.contains('edit-appearance__badge-chooser--selected') ||
                                 badgeBtn.querySelector('[aria-checked="true"]') !== null;
            
            console.log('[BadgeUpdater] Badge selected state:', isNowSelected);

            // Send success result
            await window.__TAURI_INTERNALS__.invoke('receive_update_result', {{
                result: {{
                    success: true,
                    message: 'Badge updated successfully',
                    badge_id: targetId
                }}
            }});
            
            console.log('[BadgeUpdater] ✅ Complete!');

        }} catch (e) {{
            console.error('[BadgeUpdater] ❌ Error:', e.message || 'Unknown error');
            await window.__TAURI_INTERNALS__.invoke('receive_update_result', {{
                result: {{
                    success: false,
                    message: e.message || 'Unknown error',
                    badge_id: '{badge_id}'
                }}
            }});
        }}
    }})();
    "#,
        badge_id = badge_id,
        badge_version = badge_version
    )
}

/// Fetch available global badges - tries fast GQL first, falls back to browser scraping
#[cfg(desktop)]
#[tauri::command]
pub async fn fetch_chat_identity_badges(
    app: AppHandle,
    channel_name: String,
) -> Result<BadgeScrapeResult, String> {
    debug!(
        "[ChatIdentity] Fetching badges using channel: {}",
        channel_name
    );

    // FAST PATH: Try GQL first (no browser window needed)
    match try_gql_badge_fetch(&channel_name).await {
        Ok(Some(badges)) => {
            debug!(
                "[ChatIdentity] Fast GQL path succeeded with {} badges!",
                badges.len()
            );
            queue_identity_badge_art(&app, &badges);
            let result = BadgeScrapeResult {
                success: true,
                message: format!("Found {} badges via GQL", badges.len()),
                badges,
            };
            // Emit immediately to frontend
            let _ = app.emit("chat-identity-badges-found", &result);
            return Ok(result);
        }
        Ok(None) => {
            debug!("[ChatIdentity] GQL returned no badges, using browser fallback...");
        }
        Err(e) => {
            debug!("[ChatIdentity] GQL error: {}, using browser fallback...", e);
        }
    }

    // FALLBACK: Use browser scraping (slower but works when GQL fails)
    debug!("[ChatIdentity] Using browser fallback for badge scraping...");

    let window_label = format!("identity-fetch-{}", chrono::Utc::now().timestamp_millis());
    let url = format!("https://www.twitch.tv/popout/{}/chat", channel_name);

    // Close any existing fetch windows first
    for (label, window) in app.webview_windows() {
        if label.starts_with("identity-fetch-") {
            let _ = window.close();
        }
    }
    tokio::time::sleep(tokio::time::Duration::from_millis(300)).await;

    // Generate the scraper script
    let scraper_script = generate_badge_scraper_script();

    debug!("[ChatIdentity] Creating hidden window for badge scraping...");

    // Create hidden window with initialization script
    let _webview = WebviewWindowBuilder::new(
        &app,
        &window_label,
        WebviewUrl::External(url.parse::<tauri::Url>().map_err(|e| {
            t_args(
                "rs-chat-identity-invalid-url",
                &[("error", FluentValue::from(e.to_string()))],
            )
        })?),
    )
    .title("StreamNook - Fetching Badges")
    .inner_size(500.0, 600.0)
    .visible(false)
    .resizable(false)
    .minimizable(false)
    .maximizable(false)
    .skip_taskbar(true)
    .initialization_script(&scraper_script)
    .data_directory(
        crate::services::twitch_service::active_twitch_web_profile_dir().map_err(|e| {
            t_args(
                "rs-chat-identity-invalid-profile",
                &[("error", FluentValue::from(e.to_string()))],
            )
        })?,
    )
    .build()
    .map_err(|e| {
        t_args(
            "rs-chat-identity-window-failed",
            &[("error", FluentValue::from(e.to_string()))],
        )
    })?;

    debug!("[ChatIdentity] Window created, script will auto-run when page loads");

    // Return immediately - the script will call receive_badge_data when done
    Ok(BadgeScrapeResult {
        success: true,
        message: "Badge fetching started (browser fallback)...".to_string(),
        badges: vec![],
    })
}

/// Command called by the hidden window when badges are found
#[cfg(desktop)]
#[tauri::command]
pub async fn receive_badge_data(app: AppHandle, result: BadgeScrapeResult) -> Result<(), String> {
    debug!(
        "[ChatIdentity] Received {} badges from scraper (success: {}, message: {})",
        result.badges.len(),
        result.success,
        result.message
    );
    queue_identity_badge_art(&app, &result.badges);

    // Emit to frontend
    let _ = app.emit("chat-identity-badges-found", &result);

    // Always close fetch windows (production mode)
    for (label, window) in app.webview_windows() {
        if label.starts_with("identity-fetch-") {
            debug!("[ChatIdentity] Closing fetch window: {}", label);
            let _ = window.close();
        }
    }

    Ok(())
}

/// Update the selected chat identity badge
/// Tries fast GQL mutation first, falls back to browser automation if needed
#[cfg(desktop)]
#[tauri::command]
pub async fn update_chat_identity(
    app: AppHandle,
    channel_name: String,
    badge_id: String,
    badge_version: String,
) -> Result<BadgeUpdateResult, String> {
    debug!(
        "[ChatIdentity] Setting badge '{}' (v{}) in channel {}",
        badge_id, badge_version, channel_name
    );

    // FAST PATH: Try GQL mutation first (requires drops auth)
    match try_gql_badge_update(&badge_id, &badge_version).await {
        Ok(true) => {
            // GQL succeeded! Emit success immediately and return
            debug!("[ChatIdentity] Fast GQL update succeeded!");
            let result = BadgeUpdateResult {
                success: true,
                message: "Badge updated via GQL (instant)".to_string(),
                badge_id: badge_id.clone(),
            };
            let _ = app.emit("chat-identity-update-result", &result);
            return Ok(result);
        }
        Ok(false) => {
            // GQL not available or failed, fall through to browser automation
            debug!("[ChatIdentity] GQL not available, using browser fallback...");
        }
        Err(e) => {
            // Actual error occurred, but we'll still try browser fallback
            debug!("[ChatIdentity] GQL error: {}, using browser fallback...", e);
        }
    }

    // FALLBACK: Use browser automation (slower but works without drops auth)
    let window_label = format!("identity-update-{}", chrono::Utc::now().timestamp_millis());
    let url = format!("https://www.twitch.tv/popout/{}/chat", channel_name);

    // Close any existing update windows first
    for (label, window) in app.webview_windows() {
        if label.starts_with("identity-update-") {
            let _ = window.close();
        }
    }
    tokio::time::sleep(tokio::time::Duration::from_millis(300)).await;

    // Generate the update script
    let update_script = generate_badge_update_script(&badge_id, &badge_version);

    debug!("[ChatIdentity] Creating hidden window for badge update (fallback)...");

    // Create hidden window with initialization script
    let _webview = WebviewWindowBuilder::new(
        &app,
        &window_label,
        WebviewUrl::External(url.parse::<tauri::Url>().map_err(|e| {
            t_args(
                "rs-chat-identity-invalid-url",
                &[("error", FluentValue::from(e.to_string()))],
            )
        })?),
    )
    .title("StreamNook - Updating Badge")
    .inner_size(500.0, 600.0)
    .visible(false)
    .resizable(false)
    .minimizable(false)
    .maximizable(false)
    .skip_taskbar(true)
    .initialization_script(&update_script)
    .data_directory(
        crate::services::twitch_service::active_twitch_web_profile_dir().map_err(|e| {
            t_args(
                "rs-chat-identity-invalid-profile",
                &[("error", FluentValue::from(e.to_string()))],
            )
        })?,
    )
    .build()
    .map_err(|e| {
        t_args(
            "rs-chat-identity-window-failed",
            &[("error", FluentValue::from(e.to_string()))],
        )
    })?;

    debug!("[ChatIdentity] Window created, script will auto-run when page loads");

    Ok(BadgeUpdateResult {
        success: true,
        message: "Update started (browser)".to_string(),
        badge_id,
    })
}

/// Receive update result from the hidden window
#[cfg(desktop)]
#[tauri::command]
pub async fn receive_update_result(
    app: AppHandle,
    result: BadgeUpdateResult,
) -> Result<(), String> {
    debug!(
        "[ChatIdentity] Update result: {} - {} (badge: {})",
        if result.success { "OK" } else { "FAILED" },
        result.message,
        result.badge_id
    );

    let _ = app.emit("chat-identity-update-result", &result);

    // Always close update windows (production mode)
    for (label, window) in app.webview_windows() {
        if label.starts_with("identity-update-") {
            debug!("[ChatIdentity] Closing update window: {}", label);
            let _ = window.close();
        }
    }

    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn your_twitch_badges_cache_under_the_id_chat_rows_use() {
        let badge = |id: &str, version: &str, url: &str| ChatIdentityBadge {
            id: id.into(),
            version: version.into(),
            title: String::new(),
            image_url: url.into(),
            is_selected: false,
        };
        let got: Vec<(String, String)> = identity_badge_requests(&[
            badge(
                "glhf-pledge",
                "1",
                "https://static-cdn.jtvnw.net/badges/v1/a/3",
            ),
            badge("", "1", "https://x"),
            badge("partner", "1", ""),
        ])
        .into_iter()
        .map(|r| (r.id, r.url))
        .collect();
        assert_eq!(
            got,
            [(
                "twitch-glhf-pledge/1".to_string(),
                "https://static-cdn.jtvnw.net/badges/v1/a/3".to_string()
            )]
        );
    }

    #[test]
    fn selected_badge_matches_set_id_and_version_exactly() {
        let gql = |set_id: &str, version: &str, title: &str| GQLBadge {
            set_id: set_id.into(),
            version: version.into(),
            title: Some(title.into()),
            image_url: None,
            image_1x: Some(format!("https://cdn/{set_id}-{version}-1x")),
            image_2x: None,
            image_4x: None,
        };
        let mapped = map_gql_badges(
            vec![
                gql("predictions", "blue-1", "Predictions Blue"),
                gql("predictions", "pink-2", "Predictions Pink"),
                gql("glhf-pledge", "1", "GLHF Pledge"),
            ],
            Some(("predictions".into(), "pink-2".into())),
        );
        let selected: Vec<(&str, &str)> = mapped
            .iter()
            .filter(|b| b.is_selected)
            .map(|b| (b.id.as_str(), b.version.as_str()))
            .collect();
        assert_eq!(selected, vec![("predictions", "pink-2")]);
        assert_eq!(mapped[0].id, "predictions");
        assert_eq!(mapped[0].version, "pink-2");
    }

    #[test]
    fn parse_channel_badges_marks_selected_exclusive_and_authority_badges() {
        let json = r#"{
            "data": {
                "currentUser": {
                    "availableBadges": [
                        { "setID": "turbo" }
                    ]
                },
                "user": {
                    "id": "71092938",
                    "self": {
                        "selectedBadge": { "setID": "subscriber", "version": "12", "title": "1-Year Subscriber", "imageURL": "https://cdn/sub12/3" },
                        "availableBadges": [
                            { "setID": "turbo", "version": "1", "title": "Turbo", "imageURL": "https://cdn/turbo/3" },
                            { "setID": "bits", "version": "1000", "title": "cheer 1000", "imageURL": "https://cdn/bits1000/3" },
                            { "setID": "subscriber", "version": "12", "title": "1-Year Subscriber", "imageURL": "https://cdn/sub12/3" },
                            { "setID": "bits", "version": "1000", "title": "cheer 1000", "imageURL": "https://cdn/bits1000/3" }
                        ],
                        "selectedChannelAuthorityBadge": { "setID": "vip", "version": "1", "title": "VIP", "imageURL": "https://cdn/vip/3" },
                        "availableChannelAuthorityBadges": [
                            { "setID": "vip", "version": "1", "title": "VIP", "imageURL": "https://cdn/vip/3" }
                        ]
                    }
                }
            }
        }"#;
        let res = parse_channel_badges_response("xqc", json).unwrap();
        assert_eq!(res.channel_id.as_deref(), Some("71092938"));
        assert!(res.drops_signed_in);
        assert!(res.has_override);
        assert_eq!(res.badges.len(), 3);
        assert_eq!(res.badges[0].id, "subscriber");
        assert!(res.badges[0].is_selected);
        assert_eq!(res.badges[1].id, "bits");
        assert_eq!(res.badges[2].id, "turbo");
        assert_eq!(res.channel_exclusive_ids, vec!["bits", "subscriber"]);
        assert_eq!(res.authority_badges.len(), 1);
        assert_eq!(res.authority_badges[0].id, "vip");
        assert!(res.authority_badges[0].is_selected);
    }

    #[test]
    fn parse_channel_badges_reports_signed_out_when_self_is_null() {
        let json = r#"{"data":{"user":{"id":"71092938","self":null}}}"#;
        let res = parse_channel_badges_response("xqc", json).unwrap();
        assert_eq!(res.channel_id.as_deref(), Some("71092938"));
        assert!(!res.drops_signed_in);
        assert!(!res.has_override);
        assert!(res.badges.is_empty());
        assert!(res.authority_badges.is_empty());
    }

    #[test]
    fn parse_channel_badges_surfaces_gql_error() {
        let json = r#"{"errors":[{"message":"service timeout"}],"data":null}"#;
        let err = parse_channel_badges_response("xqc", json).unwrap_err();
        assert_eq!(err, "service timeout");
    }

    #[test]
    fn parse_channel_badge_mutation_checks_select_deselect_and_authority() {
        assert_eq!(
            parse_channel_badge_mutation_response(
                r#"{"data":{"selectChannelBadge":{"user":{"id":"1"}}}}"#,
                "selectChannelBadge"
            ),
            GqlBadgeUpdateOutcome::Ok
        );
        assert_eq!(
            parse_channel_badge_mutation_response(
                r#"{"data":{"deselectChannelBadge":{"user":{"id":"1"}}}}"#,
                "deselectChannelBadge"
            ),
            GqlBadgeUpdateOutcome::Ok
        );
        assert_eq!(
            parse_channel_badge_mutation_response(
                r#"{"data":{"selectChannelAuthorityBadge":{"user":{"id":"1"}}}}"#,
                "selectChannelAuthorityBadge"
            ),
            GqlBadgeUpdateOutcome::Ok
        );
        assert_eq!(
            parse_channel_badge_mutation_response(
                r#"{"errors":[{"message":"unauthenticated"}],"data":{"selectChannelBadge":null}}"#,
                "selectChannelBadge"
            ),
            GqlBadgeUpdateOutcome::GqlError("unauthenticated".to_string())
        );
        assert_eq!(
            parse_channel_badge_mutation_response(
                r#"{"data":{"deselectChannelBadge":null}}"#,
                "deselectChannelBadge"
            ),
            GqlBadgeUpdateOutcome::GqlError("Unexpected GQL response format".to_string())
        );
        assert_eq!(
            parse_channel_badge_mutation_response(
                r#"{"data":{"selectChannelBadge":{"user":null}}}"#,
                "selectChannelBadge"
            ),
            GqlBadgeUpdateOutcome::GqlError("Unexpected GQL response format".to_string())
        );
    }

    #[test]
    fn parse_channel_badges_marks_channel_badges_even_when_user_owns_zero_global_badges() {
        let json = r#"{
            "data": {
                "currentUser": { "availableBadges": [] },
                "user": {
                    "id": "71092938",
                    "self": {
                        "selectedBadge": null,
                        "availableBadges": [
                            { "setID": "subscriber", "version": "0", "title": "Subscriber", "imageURL": "https://cdn/sub/3" }
                        ],
                        "selectedChannelAuthorityBadge": null,
                        "availableChannelAuthorityBadges": []
                    }
                }
            }
        }"#;
        let res = parse_channel_badges_response("xqc", json).unwrap();
        assert!(res.drops_signed_in);
        assert!(!res.has_override);
        assert_eq!(res.channel_exclusive_ids, vec!["subscriber"]);
    }

    #[tokio::test]
    #[ignore = "live read-only probe against Twitch GQL using local DPAPI Drops token"]
    async fn live_probe_channel_badges_readonly() {
        let res = fetch_channel_badges_gql("br_winters").await.expect("channel badges");
        println!(
            "[LIVE_PROBE] br_winters id={:?} signed_in={} has_override={} badges={} exclusive={:?} authority={:?}",
            res.channel_id,
            res.drops_signed_in,
            res.has_override,
            res.badges.len(),
            res.channel_exclusive_ids,
            res.authority_badges.iter().map(|b| (&b.id, &b.version, b.is_selected)).collect::<Vec<_>>()
        );
        if let Some(cid) = res.channel_id.as_deref() {
            if !res.has_override {
                let outcome = gql_channel_badge_update_checked(cid, "", "", false).await;
                println!("[LIVE_PROBE] idempotent deselectChannelBadge (already global) on {}: {:?}", cid, outcome);
            }
            if let Some(sel_auth) = res.authority_badges.iter().find(|b| b.is_selected) {
                let outcome = gql_channel_badge_update_checked(cid, &sel_auth.id, &sel_auth.version, true).await;
                println!("[LIVE_PROBE] idempotent re-select authority {}/{}: {:?}", sel_auth.id, sel_auth.version, outcome);
            }
        }
    }
}
