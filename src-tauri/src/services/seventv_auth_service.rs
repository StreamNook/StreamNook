use anyhow::Result;
use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use crate::services::i18n::{t, t_args};
use crate::services::token_vault;
use log::debug;
use serde::{Deserialize, Serialize};
use sn_i18n::FluentValue;
use std::collections::HashMap;
use std::fs;
use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tokio::sync::RwLock;

// 7TV API endpoint
const SEVENTV_GQL_URL: &str = "https://7tv.io/v4/gql";
const SEVENTV_TOKEN_FILE_NAME: &str = ".seventv_token";
const EDITOR_CACHE_TTL: Duration = Duration::from_secs(300);
const EDITOR_FAILURE_TTL: Duration = Duration::from_secs(30);

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SevenTvEditableEntry {
    pub twitch_id: Option<String>,
    pub username: String,
}

struct EditorCacheEntry {
    fetched_at: Instant,
    ttl: Duration,
    channels: Vec<SevenTvEditableEntry>,
}

#[derive(Default)]
struct EditorCache {
    entries: HashMap<String, EditorCacheEntry>,
    generation: u64,
}

impl EditorCache {
    fn get_match_at(
        &mut self,
        account_key: &str,
        channel_login: &str,
        channel_id: Option<&str>,
        now: Instant,
    ) -> Option<bool> {
        let expired = self
            .entries
            .get(account_key)
            .map(|entry| now.saturating_duration_since(entry.fetched_at) >= entry.ttl)?;
        if expired {
            self.entries.remove(account_key);
            return None;
        }
        let entry = self.entries.get(account_key)?;
        let login = channel_login.trim().trim_start_matches('#').to_lowercase();
        let cid = channel_id.map(str::trim).filter(|s| !s.is_empty());
        Some(entry.channels.iter().any(|ch| {
            (!login.is_empty() && ch.username == login)
                || (cid.is_some() && ch.twitch_id.as_deref() == cid)
        }))
    }

    fn set_at(
        &mut self,
        account_key: String,
        channels: Vec<SevenTvEditableEntry>,
        ttl: Duration,
        now: Instant,
        seen_generation: u64,
    ) -> bool {
        if seen_generation != self.generation {
            return false;
        }
        self.entries.insert(
            account_key,
            EditorCacheEntry {
                fetched_at: now,
                ttl,
                channels,
            },
        );
        true
    }

    fn invalidate(&mut self, account_key: &str) {
        self.generation = self.generation.wrapping_add(1);
        self.entries.remove(account_key);
    }

    fn clear(&mut self) {
        self.generation = self.generation.wrapping_add(1);
        self.entries.clear();
    }
}

lazy_static::lazy_static! {
    static ref SEVENTV_TOKEN: Arc<RwLock<Option<StorableSevenTVToken>>> = Arc::new(RwLock::new(None));
    static ref SEVENTV_EDITOR_CACHE: Mutex<EditorCache> = Mutex::new(EditorCache::default());
}

fn editor_cache_key(account_id: Option<&str>) -> String {
    match account_id.map(str::trim).filter(|s| !s.is_empty()) {
        Some(id)
            if crate::services::account_store::AccountStore::primary()
                .map(|p| p.user_id)
                .as_deref()
                != Some(id) =>
        {
            id.to_string()
        }
        _ => "primary".to_string(),
    }
}

pub fn get_cached_editor_match(
    account_id: Option<&str>,
    channel_login: &str,
    channel_id: Option<&str>,
) -> Option<bool> {
    let key = editor_cache_key(account_id);
    let mut cache = SEVENTV_EDITOR_CACHE.lock().ok()?;
    cache.get_match_at(&key, channel_login, channel_id, Instant::now())
}

pub fn editor_cache_generation() -> u64 {
    SEVENTV_EDITOR_CACHE.lock().map(|cache| cache.generation).unwrap_or(u64::MAX)
}

pub fn set_editor_cache(
    account_id: Option<&str>,
    channels: Vec<SevenTvEditableEntry>,
    seen_generation: u64,
) {
    let key = editor_cache_key(account_id);
    if let Ok(mut cache) = SEVENTV_EDITOR_CACHE.lock() {
        cache.set_at(key, channels, EDITOR_CACHE_TTL, Instant::now(), seen_generation);
    }
}

pub fn note_editor_lookup_failed(account_id: Option<&str>, seen_generation: u64) {
    let key = editor_cache_key(account_id);
    if let Ok(mut cache) = SEVENTV_EDITOR_CACHE.lock() {
        cache.set_at(key, Vec::new(), EDITOR_FAILURE_TTL, Instant::now(), seen_generation);
    }
}

pub fn invalidate_editor_cache(account_id: Option<&str>) {
    let key = editor_cache_key(account_id);
    if let Ok(mut cache) = SEVENTV_EDITOR_CACHE.lock() {
        cache.invalidate(&key);
        if let Some(raw) = account_id.map(str::trim).filter(|s| !s.is_empty()) {
            cache.invalidate(raw);
        }
    }
}

pub fn clear_editor_cache() {
    if let Ok(mut cache) = SEVENTV_EDITOR_CACHE.lock() {
        cache.clear();
    }
}

#[derive(Debug, Deserialize, Serialize, Clone)]
pub struct StorableSevenTVToken {
    pub access_token: String,
    pub user_id: String,   // 7TV user ID
    pub twitch_id: String, // Associated Twitch ID
    pub created_at: i64,   // Unix timestamp
}

#[derive(Debug, Clone, Serialize)]
pub struct SevenTVAuthStatus {
    pub is_authenticated: bool,
    pub user_id: Option<String>,
    pub twitch_id: Option<String>,
    /// JWT `exp`, unix seconds. 7TV mints 30-day sessions, so a shell that
    /// knows when this lands can re-mint silently before it does instead of
    /// letting the account read as signed out once a month.
    pub expires_at: Option<i64>,
}

pub struct SevenTVAuthService;

impl SevenTVAuthService {
    fn get_token_file_path() -> Result<PathBuf> {
        // Mobile: app-private sandbox dir; desktop keeps dirs::config_dir.
        let mut path = match crate::services::app_paths::mobile_base() {
            Some(base) => base.join("StreamNook"),
            None => {
                let mut p = dirs::config_dir()
                    .ok_or_else(|| anyhow::anyhow!("Could not find config directory"))?;
                p.push("StreamNook");
                p
            }
        };

        if !path.exists() {
            fs::create_dir_all(&path)?;
        }

        path.push(SEVENTV_TOKEN_FILE_NAME);
        Ok(path)
    }

    fn store_token_to_file(token: &StorableSevenTVToken) -> Result<()> {
        let path = Self::get_token_file_path()?;
        token_vault::store_json(&path, token)?;
        debug!("[7TV_AUTH] Token sealed to {:?}", path);
        Ok(())
    }

    fn load_token_from_file() -> Result<StorableSevenTVToken> {
        token_vault::load_json(&Self::get_token_file_path()?)?
            .ok_or_else(|| anyhow::anyhow!("7TV token file does not exist"))
    }

    fn delete_token_file() -> Result<()> {
        token_vault::remove(&Self::get_token_file_path()?)
    }

    /// Store a 7TV token (called after OAuth flow captures the token)
    pub async fn store_token(
        access_token: String,
        user_id: String,
        twitch_id: String,
    ) -> Result<()> {
        let storable_token = StorableSevenTVToken {
            access_token,
            user_id,
            twitch_id,
            created_at: chrono::Utc::now().timestamp(),
        };

        // Store to file
        Self::store_token_to_file(&storable_token)?;

        // Cache in memory
        let mut cached = SEVENTV_TOKEN.write().await;
        *cached = Some(storable_token);
        drop(cached);

        invalidate_editor_cache(None);
        debug!("[7TV_AUTH] 7TV token stored successfully");
        crate::services::account_roster::notify();
        Ok(())
    }

    /// Get the current 7TV token
    pub async fn get_token() -> Result<String> {
        // Check memory cache first
        {
            let cached = SEVENTV_TOKEN.read().await;
            if let Some(token) = cached.as_ref() {
                return Ok(token.access_token.clone());
            }
        }

        // Try to load from file
        match Self::load_token_from_file() {
            Ok(token) => {
                // Cache in memory for next time
                let mut cached = SEVENTV_TOKEN.write().await;
                *cached = Some(token.clone());
                Ok(token.access_token)
            }
            Err(_) => Err(anyhow::anyhow!(
                "Not authenticated with 7TV. Please connect your 7TV account."
            )),
        }
    }

    /// Get full token info (including user IDs)
    pub async fn get_token_info() -> Result<StorableSevenTVToken> {
        // Check memory cache first
        {
            let cached = SEVENTV_TOKEN.read().await;
            if let Some(token) = cached.as_ref() {
                return Ok(token.clone());
            }
        }

        // Try to load from file
        match Self::load_token_from_file() {
            Ok(token) => {
                // Cache in memory for next time
                let mut cached = SEVENTV_TOKEN.write().await;
                *cached = Some(token.clone());
                Ok(token)
            }
            Err(e) => Err(e),
        }
    }

    /// Check if authenticated
    pub async fn is_authenticated() -> bool {
        Self::get_token().await.is_ok()
    }

    /// The JWT `exp` claim, decoded without signature verification. `None`
    /// for a malformed token or one that carries no expiry.
    pub fn token_expires_at(access_token: &str) -> Option<i64> {
        // JWT format: header.payload.signature
        let parts: Vec<&str> = access_token.split('.').collect();
        if parts.len() != 3 {
            return None;
        }
        let payload_bytes = URL_SAFE_NO_PAD.decode(parts[1]).ok()?;
        let payload: serde_json::Value = serde_json::from_slice(&payload_bytes).ok()?;
        payload.get("exp").and_then(|v| v.as_i64())
    }

    /// The 7TV account a token belongs to: the JWT `sub` claim, else `user_id`,
    /// decoded without signature verification. `None` for a token that names
    /// no account.
    pub fn token_user_id(access_token: &str) -> Option<String> {
        let parts: Vec<&str> = access_token.split('.').collect();
        if parts.len() != 3 {
            return None;
        }
        let payload: serde_json::Value = serde_json::from_slice(&URL_SAFE_NO_PAD.decode(parts[1]).ok()?).ok()?;
        ["sub", "user_id"]
            .iter()
            .find_map(|k| payload.get(*k).and_then(|v| v.as_str()).filter(|s| !s.is_empty()).map(String::from))
    }

    /// Decode the JWT exp claim without signature verification (fast-path expiry check).
    /// Returns true if the token is expired or malformed.
    fn is_token_expired(access_token: &str) -> bool {
        // JWT format: header.payload.signature
        let parts: Vec<&str> = access_token.split('.').collect();
        if parts.len() != 3 {
            return true; // Malformed → treat as expired
        }
        let payload: serde_json::Value = match URL_SAFE_NO_PAD
            .decode(parts[1])
            .ok()
            .and_then(|b| serde_json::from_slice(&b).ok())
        {
            Some(v) => v,
            None => return true,
        };
        match payload.get("exp").and_then(|v| v.as_i64()) {
            Some(exp) => exp < chrono::Utc::now().timestamp(),
            None => false, // No exp claim → don't assume expired
        }
    }

    /// Status for a stored token: signed in only while the JWT is unexpired,
    /// with the expiry exposed either way.
    ///
    /// An EXPIRED token is reported, not deleted. The shells use the expiry to
    /// re-mint the session silently (a hidden reload of the 7TV login, which
    /// completes on its own while the underlying Twitch session is alive), and
    /// deleting the file here made "expired" indistinguishable from "never
    /// connected", so nothing could know a refresh was worth attempting.
    /// Explicit sign-out and a rejected request still clear it.
    fn status_of(token: &StorableSevenTVToken) -> SevenTVAuthStatus {
        let expires_at = Self::token_expires_at(&token.access_token);
        let expired = Self::is_token_expired(&token.access_token);
        SevenTVAuthStatus {
            is_authenticated: !expired,
            user_id: Some(token.user_id.clone()),
            twitch_id: Some(token.twitch_id.clone()),
            expires_at,
        }
    }

    /// Get auth status with details.
    /// Uses local JWT exp decode for instant validation (no network).
    pub async fn get_auth_status() -> SevenTVAuthStatus {
        match Self::get_token_info().await {
            Ok(token) => {
                let status = Self::status_of(&token);
                if !status.is_authenticated {
                    debug!("[7TV_AUTH] Stored token has expired (JWT exp); kept for a silent re-mint");
                }
                status
            }
            Err(_) => SevenTVAuthStatus {
                is_authenticated: false,
                user_id: None,
                twitch_id: None,
                expires_at: None,
            },
        }
    }

    /// Validate the current token by making a test request
    pub async fn validate_token() -> Result<bool> {
        let token = match Self::get_token().await {
            Ok(t) => t,
            Err(_) => return Ok(false),
        };

        let client = crate::services::http::client().clone();

        // Make a simple authenticated query to verify the token works
        let query = r#"{ users { me { id } } }"#;

        let response = client
            .post(SEVENTV_GQL_URL)
            .header("Content-Type", "application/json")
            .header("Authorization", format!("Bearer {}", token))
            .json(&serde_json::json!({
                "query": query
            }))
            .send()
            .await?;

        match validation_verdict(
            response.status().as_u16(),
            response.json().await.ok().as_ref(),
        ) {
            Validation::Valid => Ok(true),
            Validation::Rejected => {
                debug!("[7TV_AUTH] 7TV rejected the token - clearing it");
                let _ = Self::logout().await;
                Ok(false)
            }
            // A rate limit, an outage or a bad answer says nothing about the
            // token: keep it, and trust its own expiry. Wiping it here signed
            // people out of 7TV on any hiccup while Profile was open.
            Validation::Unknown => Ok(!Self::is_token_expired(&token)),
        }
    }

    /// Logout - delete the 7TV token
    pub async fn logout() -> Result<()> {
        Self::delete_token_file()?;

        // Clear memory cache
        let mut cached = SEVENTV_TOKEN.write().await;
        *cached = None;
        drop(cached);

        invalidate_editor_cache(None);
        debug!("[7TV_AUTH] 7TV logout complete - token cleared");
        crate::services::account_roster::notify();
        Ok(())
    }

    /// Get the 7TV OAuth login URL
    /// User needs to visit this URL to authenticate, then we capture the token.
    ///
    /// 7TV's current (SvelteKit) website no longer auto-logs-in via the old
    /// `7tv.app/?login=true` page (that URL now just serves the homepage and
    /// never mints a token). Login is a real OAuth round-trip: this endpoint
    /// 303-redirects into Twitch OAuth, Twitch returns to `7tv.app/login/callback`,
    /// the callback finalizes the session and writes the JWT to
    /// `localStorage['7tv-token']` before redirecting to a normal 7tv.app page.
    /// The capture script (which polls that localStorage key on every page in the
    /// login window) then picks it up from the final authenticated page.
    pub fn get_login_url() -> String {
        "https://api.7tv.app/v4/auth/login?platform=twitch".to_string()
    }

    // ── Per-account 7TV tokens (for linked secondary accounts) ───────────────
    // Each linked account's 7TV token lives in its own sealed file keyed by
    // Twitch user id, separate from the primary's single `.seventv_token`.
    // Connected through an incognito login window so the alt's Twitch session
    // never touches the main's. The primary continues to use the methods above.

    fn account_token_file_path(twitch_id: &str) -> Result<PathBuf> {
        // Mobile: app-private sandbox dir; desktop keeps dirs::config_dir.
        let mut path = match crate::services::app_paths::mobile_base() {
            Some(base) => base.join("StreamNook"),
            None => {
                let mut p = dirs::config_dir()
                    .ok_or_else(|| anyhow::anyhow!("Could not find config directory"))?;
                p.push("StreamNook");
                p
            }
        };
        if !path.exists() {
            fs::create_dir_all(&path)?;
        }
        path.push(format!(".seventv_token_{}", twitch_id));
        Ok(path)
    }

    fn load_token_for(twitch_id: &str) -> Result<StorableSevenTVToken> {
        token_vault::load_json(&Self::account_token_file_path(twitch_id)?)?.ok_or_else(|| {
            anyhow::anyhow!(
                "{}",
                t_args(
                    "rs-seventv-auth-service-no-token-for-account",
                    &[("account", FluentValue::from(twitch_id))],
                )
            )
        })
    }

    /// Store a linked account's 7TV token (after the incognito login captures it).
    pub async fn store_token_for(
        twitch_id: &str,
        access_token: String,
        seventv_user_id: String,
    ) -> Result<()> {
        let token = StorableSevenTVToken {
            access_token,
            user_id: seventv_user_id,
            twitch_id: twitch_id.to_string(),
            created_at: chrono::Utc::now().timestamp(),
        };
        token_vault::store_json(&Self::account_token_file_path(twitch_id)?, &token)?;
        invalidate_editor_cache(Some(twitch_id));
        debug!("[7TV_AUTH] stored 7TV token for account {}", twitch_id);
        Ok(())
    }

    /// A linked account's 7TV access token, if connected.
    pub async fn get_token_for(twitch_id: &str) -> Result<String> {
        Self::load_token_for(twitch_id).map(|t| t.access_token)
    }

    /// Auth status for a linked account (instant JWT-exp check, no network).
    pub async fn get_auth_status_for(twitch_id: &str) -> SevenTVAuthStatus {
        match Self::load_token_for(twitch_id) {
            Ok(token) => Self::status_of(&token),
            Err(_) => SevenTVAuthStatus {
                is_authenticated: false,
                user_id: None,
                twitch_id: None,
                expires_at: None,
            },
        }
    }

    /// Disconnect a linked account's 7TV (delete its stored token).
    pub async fn logout_for(twitch_id: &str) -> Result<()> {
        let path = Self::account_token_file_path(twitch_id)?;
        if path.exists() {
            token_vault::remove(&path)?;
            debug!("[7TV_AUTH] 7TV token deleted for account {}", twitch_id);
        }
        invalidate_editor_cache(Some(twitch_id));
        Ok(())
    }

    /// Authoritatively check a linked account's 7TV token against 7TV (not just
    /// the local JWT-exp heuristic). Clears the stored token and returns false if
    /// 7TV rejects it, so a revoked/dead token can't keep reading as "connected".
    pub async fn validate_token_for(twitch_id: &str) -> Result<bool> {
        let token = match Self::get_token_for(twitch_id).await {
            Ok(t) => t,
            Err(_) => return Ok(false),
        };

        let client = crate::services::http::client().clone();
        let response = client
            .post(SEVENTV_GQL_URL)
            .header("Content-Type", "application/json")
            .header("Authorization", format!("Bearer {}", token))
            .json(&serde_json::json!({ "query": "{ users { me { id } } }" }))
            .send()
            .await?;

        match validation_verdict(
            response.status().as_u16(),
            response.json().await.ok().as_ref(),
        ) {
            Validation::Valid => Ok(true),
            Validation::Rejected => {
                let _ = Self::logout_for(twitch_id).await;
                Ok(false)
            }
            Validation::Unknown => Ok(!Self::is_token_expired(&token)),
        }
    }
}

/// What a `users.me` check says about a 7TV token.
#[derive(Debug, PartialEq, Eq)]
pub(crate) enum Validation {
    Valid,
    /// 7TV refused it (401, 403, or `LOGIN_REQUIRED`): clear it.
    Rejected,
    /// A rate limit, outage or odd answer: the token's fate is unknown, keep it.
    Unknown,
}

pub(crate) fn validation_verdict(status: u16, body: Option<&serde_json::Value>) -> Validation {
    if status == 401 || status == 403 {
        return Validation::Rejected;
    }
    if !(200..300).contains(&status) {
        return Validation::Unknown;
    }
    let Some(body) = body else {
        return Validation::Unknown;
    };
    if body["data"]["users"]["me"]["id"].is_string() {
        return Validation::Valid;
    }
    let login_required = body["errors"].as_array().is_some_and(|errors| {
        errors.iter().any(|e| {
            e["extensions"]["code"].as_str() == Some("LOGIN_REQUIRED")
                || e["message"]
                    .as_str()
                    .is_some_and(|m| m.contains("LOGIN_REQUIRED"))
        })
    });
    // A signed-out `me` comes back null with no error on some 7TV builds.
    let me_missing = body["data"]["users"].is_object() && body["data"]["users"]["me"].is_null();
    if login_required || (me_missing && body["errors"].is_null()) {
        Validation::Rejected
    } else {
        Validation::Unknown
    }
}

#[cfg(test)]
mod validation_tests {
    use super::{validation_verdict, Validation};
    use serde_json::json;

    #[test]
    fn a_7tv_hiccup_keeps_the_token() {
        assert_eq!(validation_verdict(429, None), Validation::Unknown);
        assert_eq!(validation_verdict(503, None), Validation::Unknown);
        assert_eq!(validation_verdict(200, None), Validation::Unknown);
        let other = json!({ "errors": [{ "message": "internal" }], "data": null });
        assert_eq!(validation_verdict(200, Some(&other)), Validation::Unknown);
    }

    #[test]
    fn only_a_real_refusal_clears_it() {
        assert_eq!(validation_verdict(401, None), Validation::Rejected);
        let login =
            json!({ "errors": [{ "extensions": { "code": "LOGIN_REQUIRED" } }], "data": null });
        assert_eq!(validation_verdict(200, Some(&login)), Validation::Rejected);
        let ok = json!({ "data": { "users": { "me": { "id": "01H" } } } });
        assert_eq!(validation_verdict(200, Some(&ok)), Validation::Valid);
    }
}

/// 7TV Cosmetics Service - uses the auth token to change paints/badges
pub struct SevenTVCosmeticsService;

impl SevenTVCosmeticsService {
    /// Authenticated POST to the 7TV GQL API returning the full parsed JSON body
    /// (data plus any non-auth errors). On an AUTH failure (HTTP 401 or a
    /// `LOGIN_REQUIRED` GraphQL error) it clears the relevant stored token
    /// (`cleanup = Some(twitch_id)` for a linked account, `None` for the primary)
    /// and returns SESSION_EXPIRED. Non-auth GraphQL errors are left in the
    /// returned JSON for the caller to surface (e.g. set full, name conflict).
    pub async fn post_authed(
        token: &str,
        cleanup: Option<&str>,
        body: serde_json::Value,
    ) -> Result<serde_json::Value> {
        let client = crate::services::http::client().clone();

        let response = client
            .post(SEVENTV_GQL_URL)
            .header("Content-Type", "application/json")
            .header("Authorization", format!("Bearer {}", token))
            .json(&body)
            .send()
            .await?;

        if !response.status().is_success() {
            let status = response.status();
            let error_text = response.text().await?;
            if status == reqwest::StatusCode::UNAUTHORIZED {
                debug!("[7TV] authed request returned 401 - clearing token");
                Self::clear_token(cleanup).await;
                return Err(anyhow::anyhow!(
                    "SESSION_EXPIRED: 7TV session has expired. Please reconnect your 7TV account."
                ));
            }
            return Err(anyhow::anyhow!("Failed 7TV request: {}", error_text));
        }

        let result: serde_json::Value = response.json().await?;

        // Auth-class GraphQL errors clear the token and surface SESSION_EXPIRED;
        // every other error stays in the payload for the caller to handle.
        if let Some(arr) = result.get("errors").and_then(|e| e.as_array()) {
            let auth_err = arr.iter().any(|err| {
                err.get("extensions")
                    .and_then(|e| e.get("code"))
                    .and_then(|c| c.as_str())
                    .map(|c| c == "LOGIN_REQUIRED")
                    .unwrap_or(false)
            });
            if auth_err {
                debug!("[7TV] GQL returned LOGIN_REQUIRED - clearing token");
                Self::clear_token(cleanup).await;
                return Err(anyhow::anyhow!(
                    "SESSION_EXPIRED: 7TV session has expired. Please reconnect your 7TV account."
                ));
            }
        }

        Ok(result)
    }

    /// Run a cosmetics mutation with an explicit token. Builds the request body,
    /// delegates the authed POST + token-cleanup to `post_authed`, and collapses
    /// any GraphQL error into an `Err` (the paint/badge callers only need
    /// success/failure).
    async fn run_mutation(
        token: &str,
        cleanup: Option<&str>,
        query: &str,
        variables: serde_json::Value,
        op_name: &str,
    ) -> Result<bool> {
        let body = serde_json::json!({
            "query": query,
            "variables": variables,
            "operationName": op_name,
        });
        let result = Self::post_authed(token, cleanup, body).await?;

        if let Some(arr) = result.get("errors").and_then(|e| e.as_array()) {
            if !arr.is_empty() {
                return Err(anyhow::anyhow!("GraphQL errors: {:?}", arr));
            }
        }

        Ok(true)
    }

    async fn clear_token(cleanup: Option<&str>) {
        match cleanup {
            Some(twitch_id) => {
                let _ = SevenTVAuthService::logout_for(twitch_id).await;
            }
            None => {
                let _ = SevenTVAuthService::logout().await;
            }
        }
    }

    /// The largest profile picture 7TV takes (its upload route's body limit).
    pub const PROFILE_PICTURE_MAX_BYTES: usize = 7 * 1024 * 1024;

    /// Uploads a new 7TV profile picture for the primary account (`user_id` is
    /// the 7TV user id). 7TV processes it before it shows, and refuses a second
    /// upload while one is pending. Answers the pending picture's id.
    pub async fn upload_profile_picture(user_id: &str, bytes: Vec<u8>, mime: &str) -> Result<String> {
        let token = SevenTVAuthService::get_token().await?;
        let response = crate::services::http::client()
            .post(format!("https://7tv.io/v4/users/{}/profile-picture", urlencoding::encode(user_id)))
            .header("Authorization", format!("Bearer {}", token))
            .header("Content-Type", mime)
            .body(bytes)
            .send()
            .await?;
        let status = response.status();
        let text = response.text().await.unwrap_or_default();
        if status == reqwest::StatusCode::UNAUTHORIZED {
            Self::clear_token(None).await;
            return Err(anyhow::anyhow!(
                "SESSION_EXPIRED: 7TV session has expired. Please reconnect your 7TV account."
            ));
        }
        if !status.is_success() {
            log::warn!("[7TV] profile picture upload refused: {} {}", status, text);
            return Err(anyhow::anyhow!("{}", profile_picture_refusal(status.as_u16())));
        }
        let json: serde_json::Value = serde_json::from_str(&text).unwrap_or_default();
        Ok(json["pending_profile_picture"].as_str().unwrap_or_default().to_string())
    }

    const PAINT_MUTATION: &'static str = r#"
        mutation SetActivePaint($id: Id!, $paintId: Id) {
            users { user(id: $id) { activePaint(paintId: $paintId) { id style { activePaintId } } } }
        }
    "#;

    const BADGE_MUTATION: &'static str = r#"
        mutation SetActiveBadge($id: Id!, $badgeId: Id) {
            users { user(id: $id) { activeBadge(badgeId: $badgeId) { id style { activeBadgeId } } } }
        }
    "#;

    /// Set the primary's active paint.
    pub async fn set_active_paint(user_id: &str, paint_id: Option<&str>) -> Result<bool> {
        let token = SevenTVAuthService::get_token().await?;
        Self::run_mutation(
            &token,
            None,
            Self::PAINT_MUTATION,
            serde_json::json!({ "id": user_id, "paintId": paint_id }),
            "SetActivePaint",
        )
        .await
    }

    /// Set a linked account's active paint, using that account's 7TV token.
    pub async fn set_active_paint_for(
        twitch_id: &str,
        user_id: &str,
        paint_id: Option<&str>,
    ) -> Result<bool> {
        let token = SevenTVAuthService::get_token_for(twitch_id).await?;
        Self::run_mutation(
            &token,
            Some(twitch_id),
            Self::PAINT_MUTATION,
            serde_json::json!({ "id": user_id, "paintId": paint_id }),
            "SetActivePaint",
        )
        .await
    }

    /// Set the primary's active badge.
    pub async fn set_active_badge(user_id: &str, badge_id: Option<&str>) -> Result<bool> {
        let token = SevenTVAuthService::get_token().await?;
        Self::run_mutation(
            &token,
            None,
            Self::BADGE_MUTATION,
            serde_json::json!({ "id": user_id, "badgeId": badge_id }),
            "SetActiveBadge",
        )
        .await
    }

    /// Set a linked account's active badge, using that account's 7TV token.
    pub async fn set_active_badge_for(
        twitch_id: &str,
        user_id: &str,
        badge_id: Option<&str>,
    ) -> Result<bool> {
        let token = SevenTVAuthService::get_token_for(twitch_id).await?;
        Self::run_mutation(
            &token,
            Some(twitch_id),
            Self::BADGE_MUTATION,
            serde_json::json!({ "id": user_id, "badgeId": badge_id }),
            "SetActiveBadge",
        )
        .await
    }
}

/// The sentence a viewer reads when 7TV refuses a profile picture upload.
pub fn profile_picture_refusal(status: u16) -> String {
    t(match status {
        400 => "rs-seventv-auth-service-picture-unreadable",
        403 => "rs-seventv-auth-service-picture-sub-required",
        409 => "rs-seventv-auth-service-picture-processing",
        413 => "rs-seventv-auth-service-picture-too-large",
        429 => "rs-seventv-auth-service-picture-rate-limit",
        _ => "rs-seventv-auth-service-picture-refused",
    })
}

/// The MIME type 7TV gets for these bytes, read from the file itself.
pub fn profile_picture_mime(bytes: &[u8]) -> Option<&'static str> {
    if bytes.starts_with(&[0x89, b'P', b'N', b'G']) {
        Some("image/png")
    } else if bytes.starts_with(&[0xff, 0xd8, 0xff]) {
        Some("image/jpeg")
    } else if bytes.starts_with(b"GIF8") {
        Some("image/gif")
    } else if bytes.len() >= 12 && &bytes[0..4] == b"RIFF" && &bytes[8..12] == b"WEBP" {
        Some("image/webp")
    } else if bytes.len() >= 12 && &bytes[4..8] == b"ftyp" && (&bytes[8..12] == b"avif" || &bytes[8..12] == b"avis") {
        Some("image/avif")
    } else {
        None
    }
}

#[cfg(test)]
mod profile_picture_tests {
    use super::*;

    #[test]
    fn refusals_read_as_sentences() {
        assert_eq!(profile_picture_refusal(409), "Your last 7TV picture is still being processed. Try again once it shows.");
        assert_eq!(profile_picture_refusal(403), "Custom 7TV profile pictures come with a 7TV subscription.");
        assert_eq!(profile_picture_refusal(500), "7TV did not take that picture. Try again in a moment.");
    }

    #[test]
    fn the_mime_comes_from_the_bytes() {
        assert_eq!(profile_picture_mime(&[0x89, b'P', b'N', b'G', 0x0d, 0x0a]), Some("image/png"));
        assert_eq!(profile_picture_mime(&[0xff, 0xd8, 0xff, 0xe0]), Some("image/jpeg"));
        assert_eq!(profile_picture_mime(b"GIF89a"), Some("image/gif"));
        assert_eq!(profile_picture_mime(b"RIFF\0\0\0\0WEBPVP8 "), Some("image/webp"));
        assert_eq!(profile_picture_mime(b"\0\0\0\x1cftypavif"), Some("image/avif"));
        assert_eq!(profile_picture_mime(b"<svg"), None);
    }

    #[test]
    fn editor_cache_matches_by_login_or_twitch_id_and_invalidates_per_account() {
        let mut cache = EditorCache::default();
        let fetched_at = Instant::now();
        cache.set_at(
            "primary".into(),
            vec![SevenTvEditableEntry {
                twitch_id: Some("42".into()),
                username: "shroud".into(),
            }],
            EDITOR_CACHE_TTL,
            fetched_at,
            cache.generation,
        );
        cache.set_at(
            "alt-999".into(),
            vec![SevenTvEditableEntry {
                twitch_id: Some("77".into()),
                username: "otherchan".into(),
            }],
            EDITOR_CACHE_TTL,
            fetched_at,
            cache.generation,
        );
        assert_eq!(cache.get_match_at("primary", "Shroud", None, fetched_at), Some(true));
        assert_eq!(cache.get_match_at("primary", "unknown", Some("42"), fetched_at), Some(true));
        assert_eq!(cache.get_match_at("primary", "otherchan", Some("77"), fetched_at), Some(false));
        assert_eq!(cache.get_match_at("alt-999", "otherchan", None, fetched_at), Some(true));
        assert_eq!(cache.get_match_at("alt-999", "", Some("77"), fetched_at), Some(true));

        let before_expiry = fetched_at + EDITOR_CACHE_TTL - Duration::from_secs(1);
        assert_eq!(cache.get_match_at("primary", "shroud", None, before_expiry), Some(true));

        cache.invalidate("alt-999");
        assert_eq!(cache.get_match_at("alt-999", "otherchan", None, fetched_at), None);
        assert_eq!(cache.get_match_at("primary", "shroud", None, fetched_at), Some(true));

        let at_expiry = fetched_at + EDITOR_CACHE_TTL;
        assert_eq!(cache.get_match_at("primary", "shroud", None, at_expiry), None);

        cache.set_at(
            "primary".into(),
            vec![SevenTvEditableEntry {
                twitch_id: Some("42".into()),
                username: "shroud".into(),
            }],
            EDITOR_CACHE_TTL,
            fetched_at,
            cache.generation,
        );
        cache.clear();
        assert_eq!(cache.get_match_at("primary", "shroud", None, fetched_at), None);
    }

    #[test]
    fn editor_cache_remembers_failures_briefly_and_refuses_writes_from_before_a_sign_out() {
        let mut cache = EditorCache::default();
        let now = Instant::now();
        assert!(cache.set_at("primary".into(), Vec::new(), EDITOR_FAILURE_TTL, now, cache.generation));
        assert_eq!(cache.get_match_at("primary", "shroud", None, now), Some(false));
        let before = now + EDITOR_FAILURE_TTL - Duration::from_secs(1);
        assert_eq!(cache.get_match_at("primary", "shroud", None, before), Some(false));
        assert_eq!(cache.get_match_at("primary", "shroud", None, now + EDITOR_FAILURE_TTL), None);

        let seen_before_sign_out = cache.generation;
        cache.invalidate("primary");
        let stale = vec![SevenTvEditableEntry {
            twitch_id: Some("42".into()),
            username: "shroud".into(),
        }];
        assert!(!cache.set_at("primary".into(), stale.clone(), EDITOR_CACHE_TTL, now, seen_before_sign_out));
        assert_eq!(cache.get_match_at("primary", "shroud", None, now), None);

        let seen_before_clear = cache.generation;
        cache.clear();
        assert!(!cache.set_at("primary".into(), stale.clone(), EDITOR_CACHE_TTL, now, seen_before_clear));
        assert!(cache.set_at("primary".into(), stale, EDITOR_CACHE_TTL, now, cache.generation));
        assert_eq!(cache.get_match_at("primary", "shroud", None, now), Some(true));
    }
}
