//! Twitch's private GQL, the way the twitch.tv web client calls it.
//!
//! Features Twitch keeps out of its public API (chat GIFs, cheering, the bits
//! balance) go through `gql.twitch.tv` under the web client id. A call that
//! acts as the viewer carries the twitch.tv web session the app's own sign-in
//! creates (`TwitchAuthService`): Twitch refuses StreamNook's own login token
//! under the web client id ("The Authorization token is invalid"). A call
//! about public data goes without any token.

use std::time::Duration;

use crate::services::auth_proxy::TWITCH_WEB_CLIENT_ID;
use crate::services::twitch_auth_service::TwitchAuthService;
use crate::services::twitch_service::gql_device_id;

const GQL_URL: &str = "https://gql.twitch.tv/gql";

/// Bound on reading the web session. On a phone it waits on the UI thread, and
/// a backgrounded webview must not hang a picker or a send.
const TOKEN_BUDGET: Duration = Duration::from_secs(30);

/// The twitch.tv session token, or "not signed in to Twitch". Never prompts:
/// the session comes from the app's sign-in.
pub async fn web_session_token(auth: &TwitchAuthService) -> Result<String, String> {
    match tokio::time::timeout(TOKEN_BUDGET, auth.get_token()).await {
        Ok(Ok(token)) => Ok(token),
        _ => Err("not signed in to Twitch".to_string()),
    }
}

/// The app's twitch.tv web session from anywhere in the core, or `None` when
/// the viewer is not signed in to Twitch (or the app has not started yet).
pub async fn app_web_session() -> Option<String> {
    use tauri::Manager;
    let app = crate::services::providers::app_handle()?;
    let auth = app.try_state::<crate::models::settings::AppState>().map(|s| s.twitch_auth.clone())?;
    web_session_token(&auth).await.ok().filter(|t| !t.is_empty())
}

/// POST one inline GQL operation. `token` is the web session for calls made as
/// the viewer, `None` for public data. GraphQL `errors` are logged under `tag`
/// and returned in the JSON for the caller to read, never swallowed.
pub async fn post(token: Option<&str>, body: serde_json::Value, tag: &str) -> Result<serde_json::Value, String> {
    post_with(token, body, tag, None).await
}

/// `post` carrying a Client-Integrity token, for the mutations that refuse a
/// call without one. The call goes out as the device and browser the token
/// was minted for (`services::twitch_integrity`).
pub async fn post_with(
    token: Option<&str>,
    body: serde_json::Value,
    tag: &str,
    integrity: Option<&crate::services::twitch_integrity::Integrity>,
) -> Result<serde_json::Value, String> {
    post_status(token, body, tag, integrity).await.map_err(|(_, e)| e)
}

/// `post_with`, keeping the HTTP status of a refused request (None when no
/// answer came), so a caller can tell a rate limit or a refused session from a
/// network failure without reading the words.
pub async fn post_status(
    token: Option<&str>,
    body: serde_json::Value,
    tag: &str,
    integrity: Option<&crate::services::twitch_integrity::Integrity>,
) -> Result<serde_json::Value, (Option<u16>, String)> {
    post_status_dated(token, body, tag, integrity).await.map(|(json, _)| json)
}

/// An HTTP `Date` header (`Tue, 10 Nov 2026 12:00:00 GMT`) in unix ms.
pub fn http_date_ms(value: &str) -> Option<i64> {
    chrono::DateTime::parse_from_rfc2822(value.trim()).ok().map(|d| d.timestamp_millis())
}

/// `post_status`, plus Twitch's clock at the answer (its `Date` header, unix
/// ms), so times in this answer can be put on the local clock.
pub async fn post_status_dated(
    token: Option<&str>,
    body: serde_json::Value,
    tag: &str,
    integrity: Option<&crate::services::twitch_integrity::Integrity>,
) -> Result<(serde_json::Value, Option<i64>), (Option<u16>, String)> {
    let resp = request(token, integrity)
        .json(&body)
        .send()
        .await
        .map_err(|e| (None, format!("GQL request failed: {e}")))?;
    if !resp.status().is_success() {
        return Err((Some(resp.status().as_u16()), format!("GQL answered {}", resp.status())));
    }
    let date = resp
        .headers()
        .get(reqwest::header::DATE)
        .and_then(|v| v.to_str().ok())
        .and_then(http_date_ms);
    let json: serde_json::Value = resp
        .json()
        .await
        .map_err(|e| (None, format!("GQL response was not JSON: {e}")))?;
    if let Some(errors) = json.get("errors") {
        log::warn!("[{tag}] GQL errors: {errors}");
    }
    Ok((json, date))
}

/// A POST to gql.twitch.tv under the web client id, as the device and browser
/// an integrity token was minted for when one is carried.
fn request(
    token: Option<&str>,
    integrity: Option<&crate::services::twitch_integrity::Integrity>,
) -> reqwest::RequestBuilder {
    let mut req = crate::services::http::client().post(GQL_URL).header("Client-ID", TWITCH_WEB_CLIENT_ID);
    req = match integrity {
        Some(i) => req
            .header("X-Device-ID", &i.device_id)
            .header("Client-Integrity", &i.token)
            .header("User-Agent", &i.user_agent),
        None => req.header("X-Device-ID", gql_device_id()),
    };
    if let Some(token) = token {
        req = req.header("Authorization", format!("OAuth {}", token));
    }
    req
}

/// What became of one request, for a caller that must tell "nothing left
/// this machine" from "sent, and no answer came back" (an Emote Chest open
/// that may have happened).
#[derive(Clone, Debug, PartialEq)]
pub enum SendOutcome {
    /// No connection was made (offline, DNS, refused): Twitch saw nothing.
    NotSent,
    /// The request may have reached Twitch; no readable answer came back.
    NoAnswer,
    /// Twitch answered with this status and body.
    Http(u16, String),
    /// Twitch answered 200 with this JSON (GraphQL `errors` included).
    Json(serde_json::Value),
}

/// Twitch's persisted form of an operation: its name, its variables and the
/// hash of the document Twitch's own client sends, no document.
pub fn persisted(operation: &str, sha256: &str, variables: serde_json::Value) -> serde_json::Value {
    serde_json::json!({
        "operationName": operation,
        "variables": variables,
        "extensions": { "persistedQuery": { "version": 1, "sha256Hash": sha256 } },
    })
}

/// POST one operation (inline, or `persisted`) as the viewer and say what
/// became of it. GraphQL `errors` are logged under `tag` and left in the JSON.
pub async fn send(
    token: &str,
    body: serde_json::Value,
    tag: &str,
    integrity: Option<&crate::services::twitch_integrity::Integrity>,
) -> SendOutcome {
    let resp = match request(Some(token), integrity).json(&body).send().await {
        Ok(resp) => resp,
        Err(e) => {
            log::warn!("[{tag}] GQL request failed: {e}");
            return if e.is_connect() || e.is_builder() { SendOutcome::NotSent } else { SendOutcome::NoAnswer };
        }
    };
    let status = resp.status();
    if !status.is_success() {
        log::warn!("[{tag}] GQL answered {status}");
        return SendOutcome::Http(status.as_u16(), resp.text().await.unwrap_or_default());
    }
    match resp.json::<serde_json::Value>().await {
        Ok(json) => {
            if let Some(errors) = json.get("errors") {
                log::warn!("[{tag}] GQL errors: {errors}");
            }
            SendOutcome::Json(json)
        }
        Err(e) => {
            log::warn!("[{tag}] GQL response was not JSON: {e}");
            SendOutcome::NoAnswer
        }
    }
}

#[cfg(test)]
mod tests {
    #[test]
    fn reads_an_http_date() {
        assert_eq!(super::http_date_ms("Tue, 10 Nov 2026 12:00:00 GMT"), Some(1_794_312_000_000));
        assert_eq!(super::http_date_ms("not a date"), None);
    }

    #[test]
    fn a_persisted_operation_carries_its_hash_and_no_document() {
        let body = super::persisted("Op", "abc", serde_json::json!({ "input": { "a": 1 } }));
        assert_eq!(body["operationName"], "Op");
        assert_eq!(body["variables"]["input"]["a"], 1);
        assert_eq!(body["extensions"]["persistedQuery"], serde_json::json!({ "version": 1, "sha256Hash": "abc" }));
        assert!(body.get("query").is_none());
    }
}
