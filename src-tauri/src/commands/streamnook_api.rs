//! One authenticated POST to StreamNook's own API, for the whole frontend.
//!
//! Every privileged write (profile theme, equipped cosmetic, user sync) used to
//! go straight to Supabase from the webview under the publishable anon key. That
//! key is in the shipped bundle, and the tables it wrote were world-writable by
//! user id, so anyone could set another member's theme, badge, or profile row.
//! Those writes now go to streamnook.app, which derives the acting user from the
//! bearer token instead of believing the request body.
//!
//! ONE command rather than one per endpoint, deliberately. A Tauri command in
//! this app is three edits (the `fn`, `generate_handler!`, and the ACL manifest),
//! and a command that reaches the handler but not the allowlist is silently
//! DENIED at invoke with no error anywhere a human would look. That has shipped
//! real bugs here three times. Five endpoints would have been fifteen chances to
//! miss one; this is three, once.
//!
//! The token stays in Rust. The frontend names a PATH, never a URL, and the path
//! is checked against a hardcoded allowlist below, so a compromised webview
//! cannot aim an authenticated request carrying the user's Twitch token at an
//! arbitrary host. That matters because streamer-authored HTML renders in this
//! webview.

use crate::services::account_store::AccountStore;
use crate::services::twitch_service::TwitchService;
use serde::Serialize;

const API_BASE: &str = "https://streamnook.app";

/// Paths the frontend may POST to. Exact matches only: no prefixes, no
/// interpolation, nothing derived from caller input. Adding an entry here is a
/// deliberate act, which is the point.
const ALLOWED_PATHS: &[&str] = &[
    "/api/v1/user/sync",
    "/api/cosmetics/theme",
    "/api/cosmetics/equip",
    // Claiming (or releasing) the Kick / YouTube account whose chat messages
    // carry this member's cosmetics. Authenticated because the claim decides
    // whose badge renders on someone else's platform, so the owning Twitch id
    // has to come from a token rather than from the request body.
    //
    // Only the WRITE belongs here. The matching read is a public lookup with no
    // bearer: routing it through this poster would attach the member's Twitch
    // token to a request that does not need one, and would make cosmetics fail
    // outright for a member who is signed into Kick or YouTube but not Twitch.
    "/api/v1/accounts/link",
    // Twitch Recap hours. Written by the Rust recap service, and by the profile
    // switch that takes them back off; the member comes from the token.
    "/api/v1/stats/recap",
    // The Recap's collector standing: the member's Twitch badges new in a year
    // go up, their place among members and their months of support come back.
    // The member comes from the token; the server counts 7TV and StreamNook.
    // Rust only (`RUST_ONLY_PATHS`).
    "/api/v1/recap/haul",
    // Which sections the member hides from their public profile. The member
    // comes from the token; the server refreshes their public page on save.
    "/api/v1/profile/prefs",
    // One minute of live, playing watching, sent by the Rust watch-minute
    // reporter. The server keys it on (member, minute), so a repeat or a
    // second device in the same minute counts once.
    "/api/v1/watch/minute",
    // The watch-minute reporter's batch: up to twenty minutes in one body. The
    // server keys each minute on (member, minute), so a minute sent here and
    // again through the single path still counts once.
    "/api/v1/watch/minutes",
    // The memberships this member was gifted, read by the Rust gift poll
    // (services::membership_gifts). The member comes from the token.
    "/api/v1/membership/gifts",
    // The member's own membership status line (paid or gifted, and when their
    // billing resumes), read by services::membership_status. The member comes
    // from the token.
    "/api/v1/membership/status",
    // Continue Watching across the member's StreamNook installs, synced by the
    // Rust services::vod_sync. The member comes from the token.
    "/api/v1/vod/sync",
    // Account automations: one claim per event, so two devices never answer
    // the same one. Rust only (`RUST_ONLY_PATHS`): its bearer is the owner's
    // verified token, which no page may choose.
    "/api/v1/automations/claim",
    // A member's counts as one batch with an id that never changes, sent by
    // services::member_batches with the member's own sign-in. Rust only
    // (`RUST_ONLY_PATHS`).
    "/api/v1/stats/counts",
    // One visit to a member's profile for the signed-in viewer, sent by
    // services::view_marks. Rust only (`RUST_ONLY_PATHS`); the count is not a
    // change to what a sheet shows (`bumps_sheets`).
    "/api/v1/profile/view",
];

/// Allowed paths only Rust may call. `streamnook_api_post` refuses them.
const RUST_ONLY_PATHS: &[&str] = &[
    "/api/v1/automations/claim",
    "/api/v1/stats/counts",
    "/api/v1/profile/view",
    // The haul's Twitch count is the one part the server takes on trust: only
    // Rust, which counted it, may send it.
    "/api/v1/recap/haul",
];

/// Whether a page may post to `path` through `streamnook_api_post`.
fn page_may_post(path: &str) -> bool {
    ALLOWED_PATHS.contains(&path) && !RUST_ONLY_PATHS.contains(&path)
}

/// Writes that change what a member's profile sheets show: their profile
/// preferences, their cosmetics (theme, equipped badge, ...) and the Twitch Recap
/// hours that count toward their watch time.
fn bumps_sheets(path: &str) -> bool {
    (path.starts_with("/api/v1/profile/") && path != "/api/v1/profile/view")
        || path.starts_with("/api/cosmetics/")
        || path == "/api/v1/stats/recap"
}

#[derive(Debug, Serialize)]
pub struct ApiResponse {
    /// HTTP status, so the caller can distinguish "rejected" from "offline".
    pub status: u16,
    pub ok: bool,
    /// Raw body. Callers parse what they expect; this stays generic so adding an
    /// endpoint needs no new Rust type.
    pub body: String,
}

/// Paths the overlay builder may call with any of GET/POST/DELETE. Exact
/// path or `/api/overlays/<id>` (one segment, no slashes inside).
const OVERLAY_PREFIX: &str = "/api/overlays";

fn overlay_path_allowed(path: &str) -> bool {
    match path.strip_prefix(OVERLAY_PREFIX) {
        None => false,
        Some("") => true,
        Some(rest) => rest.starts_with('/')
            && rest.len() > 1
            && !rest[1..].contains('/')
            && !rest.contains("..")
            && !rest.contains('?')
            && !rest.contains('#'),
    }
}

/// Authenticated GET / POST / DELETE against streamnook.app for the overlay
/// builder, so its Twitch token never enters the page. `query` is appended
/// as-is (`all=1`), `body` is sent as JSON for POST.
#[tauri::command]
pub async fn streamnook_api_request(
    method: String,
    path: String,
    query: Option<String>,
    body: Option<serde_json::Value>,
) -> Result<ApiResponse, String> {
    if !overlay_path_allowed(&path) {
        return Err(format!("path_not_allowed: {}", path));
    }
    if let Some(q) = &query {
        if q.contains('/') || q.contains('?') || q.contains('#') {
            return Err("bad_query".to_string());
        }
    }
    let token = TwitchService::get_token()
        .await
        .map_err(|e| format!("no_token: {}", e))?;
    let client = crate::services::http::client();
    let url = match query {
        Some(q) if !q.is_empty() => format!("{}{}?{}", API_BASE, path, q),
        _ => format!("{}{}", API_BASE, path),
    };
    let req = match method.to_ascii_uppercase().as_str() {
        "GET" => client.get(&url),
        "DELETE" => client.delete(&url),
        "POST" => client.post(&url).json(&body.unwrap_or(serde_json::Value::Null)),
        other => return Err(format!("method_not_allowed: {}", other)),
    };
    let resp = crate::services::sn_transport::send(req.bearer_auth(&token))
        .await
        .map_err(|e| format!("network: {}", e))?;
    let status = resp.status();
    let text = resp.text().await.unwrap_or_default();
    Ok(ApiResponse {
        status: status.as_u16(),
        ok: status.is_success(),
        body: text,
    })
}

/// POST to an allowlisted StreamNook API path, authenticated as the current
/// account (or a named linked account).
///
/// The whole implementation, callable from Rust. Split out from the command
/// below so in-process reporters (`services::version_report`) can use the
/// same allowlist and the same bearer plumbing WITHOUT a second Tauri command.
/// That is not a style preference: a command here is three edits (the `fn`,
/// `generate_handler!`, and the ACL manifest), and one that reaches the handler
/// but not the allowlist is silently DENIED at invoke for every window. A
/// service that needs no command cannot fall into that trap at all.
///
/// Returns Err only for conditions the caller can act on differently from an
/// HTTP error: no token, a disallowed path, or the request never completing. A
/// 4xx/5xx comes back as Ok with `ok: false` so callers can inspect the body.
pub(crate) async fn post_json(
    path: &str,
    body: &serde_json::Value,
    account_id: Option<&str>,
) -> Result<ApiResponse, String> {
    if !ALLOWED_PATHS.contains(&path) {
        return Err(format!("path_not_allowed: {}", path));
    }

    // The member this write is for: the chosen account, else the primary.
    let acting = account_id.map(String::from).or_else(crate::services::account_roster::twitch_user_id);
    // Authenticate as the chosen account when one is given (a linked secondary),
    // else the primary. The server upserts whichever account the bearer resolves
    // to, so each account can only ever write its own row.
    let token = match account_id {
        Some(id) => AccountStore::get_token_for(id)
            .await
            .map_err(|e| format!("no_token_for_account:{}: {}", id, e))?,
        None => TwitchService::get_token()
            .await
            .map_err(|e| format!("no_token: {}", e))?,
    };
    post_json_with_bearer(path, body, &token, acting.as_deref()).await
}

/// `post_json` with the bearer chosen by the caller: the account automations'
/// claims and releases send the owner's verified token, never one fetched
/// here. `acting` is the member the write is for (sheet epochs).
pub(crate) async fn post_json_with_bearer(
    path: &str,
    body: &serde_json::Value,
    bearer: &str,
    acting: Option<&str>,
) -> Result<ApiResponse, String> {
    if !ALLOWED_PATHS.contains(&path) {
        return Err(format!("path_not_allowed: {}", path));
    }

    // Through the StreamNook transport, so a network that drops the site's
    // addresses still delivers watch minutes, the version report and every
    // other write here by the relay.
    let request = crate::services::http::client()
        .post(format!("{}{}", API_BASE, path))
        .bearer_auth(bearer)
        .json(body);
    let sent = crate::services::sn_transport::send(request).await;
    // A write that reached the server (or may have) changes what the member's
    // sheets show, whatever the answer was.
    if bumps_sheets(path) {
        if let Some(member) = acting {
            crate::services::profile_view::bump_member_epoch(member);
        }
    }
    let resp = sent.map_err(|e| format!("network: {}", e))?;

    let status = resp.status();
    let text = resp.text().await.unwrap_or_default();
    Ok(ApiResponse {
        status: status.as_u16(),
        ok: status.is_success(),
        body: text,
    })
}

/// How long a stored sign-in must still be good for a send that never refreshes.
const STORED_TOKEN_MARGIN_S: i64 = 30;

fn stored_token_usable(expires_at: i64, now: i64) -> bool {
    expires_at > now + STORED_TOKEN_MARGIN_S
}

/// `post_json` for the exit, the account doors and the phones' background
/// flush: the account's stored sign-in as it is, never refreshed, and not used
/// when it expires within 30 seconds (`no_token: expiring`, a send that never
/// left). It reads the file without the refresh lock, so it can neither start
/// nor wait on a refresh.
pub(crate) async fn post_json_stored(path: &str, body: &serde_json::Value, account_id: &str) -> Result<ApiResponse, String> {
    let token = AccountStore::stored_token_for(account_id)
        .await
        .map_err(|e| format!("no_token_for_account:{account_id}: {e}"))?;
    if !stored_token_usable(token.expires_at, chrono::Utc::now().timestamp()) {
        return Err("no_token: expiring".to_string());
    }
    post_json_with_bearer(path, body, &token.access_token, Some(account_id)).await
}

/// The frontend's entry point to `post_json`. Behaviour is unchanged.
#[tauri::command]
pub async fn streamnook_api_post(
    path: String,
    body: serde_json::Value,
    account_id: Option<String>,
) -> Result<ApiResponse, String> {
    if !page_may_post(&path) {
        return Err(format!("path_not_allowed: {}", path));
    }
    post_json(&path, &body, account_id.as_deref()).await
}

/// The signed-in member's membership status line for their profile, as
/// streamnook.app computes it. `force` skips the one-minute reuse window.
/// None when nobody is signed in.
#[tauri::command]
pub async fn get_membership_status(
    force: Option<bool>,
) -> Result<Option<crate::services::membership_status::MembershipStatus>, String> {
    crate::services::membership_status::get(force.unwrap_or(false))
        .await
        .map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::ALLOWED_PATHS;

    #[test]
    fn allowlist_holds_only_exact_streamnook_paths() {
        for p in ALLOWED_PATHS {
            assert!(p.starts_with('/'), "{p} must be a path, not a URL");
            assert!(!p.contains("://"), "{p} must not carry a scheme");
            assert!(!p.contains('*'), "{p} must be exact, not a pattern");
        }
    }

    #[test]
    fn the_claim_path_is_allowed_for_rust_and_refused_to_pages() {
        use super::{page_may_post, RUST_ONLY_PATHS};
        assert!(ALLOWED_PATHS.contains(&"/api/v1/automations/claim"));
        assert!(RUST_ONLY_PATHS.contains(&"/api/v1/automations/claim"));
        assert!(!page_may_post("/api/v1/automations/claim"));
        assert!(page_may_post("/api/v1/watch/minute"));
        assert!(RUST_ONLY_PATHS.iter().all(|p| ALLOWED_PATHS.contains(p)));
    }

    #[test]
    fn post_json_delegates_after_its_own_token_fetch() {
        let src = include_str!("streamnook_api.rs").replace("\r\n", "\n");
        let start = src.find("pub(crate) async fn post_json(").unwrap();
        let body = &src[start..start + src[start..].find("\n}\n").unwrap()];
        assert!(body.contains("get_token_for(id)") && body.contains("post_json_with_bearer(path, body, &token, acting.as_deref())"));
        let start = src.find("pub(crate) async fn post_json_with_bearer(").unwrap();
        let body = &src[start..start + src[start..].find("\n}\n").unwrap()];
        assert!(!body.contains("get_token") && body.contains(".bearer_auth(bearer)"));
    }

    #[test]
    fn the_single_and_batch_watch_minute_paths_are_both_allowed() {
        assert!(ALLOWED_PATHS.contains(&"/api/v1/watch/minute"));
        assert!(ALLOWED_PATHS.contains(&"/api/v1/watch/minutes"));
    }

    #[test]
    fn the_batch_and_view_paths_are_allowed_for_rust_and_refused_to_pages() {
        use super::{page_may_post, RUST_ONLY_PATHS};
        for path in ["/api/v1/stats/counts", "/api/v1/profile/view"] {
            assert!(ALLOWED_PATHS.contains(&path), "{path} is allowed");
            assert!(RUST_ONLY_PATHS.contains(&path), "{path} is Rust only");
            assert!(!page_may_post(path), "{path} is refused to pages");
        }
        assert!(!ALLOWED_PATHS.contains(&"/api/v1/stats/counts/x") && !ALLOWED_PATHS.contains(&"/api/v1/profile/viewer"));
    }

    #[test]
    fn counting_a_view_does_not_bump_the_sheet_epoch_but_every_other_profile_write_does() {
        use super::bumps_sheets;
        assert!(!bumps_sheets("/api/v1/profile/view"));
        assert!(!bumps_sheets("/api/v1/stats/counts"));
        assert!(bumps_sheets("/api/v1/profile/prefs"));
        assert!(bumps_sheets("/api/v1/profile/anything-new"));
    }

    #[test]
    fn a_stored_sign_in_is_used_only_with_thirty_seconds_to_spare() {
        use super::stored_token_usable;
        assert!(stored_token_usable(1_031, 1_000));
        assert!(!stored_token_usable(1_030, 1_000));
        assert!(!stored_token_usable(900, 1_000));
    }

    #[test]
    fn the_stored_send_reads_the_file_and_never_asks_for_a_token_that_can_refresh() {
        let src = include_str!("streamnook_api.rs").replace("\r\n", "\n");
        let start = src.find("pub(crate) async fn post_json_stored(").unwrap();
        let body = &src[start..start + src[start..].find("\n}\n").unwrap()];
        assert!(body.contains("AccountStore::stored_token_for(account_id)"));
        assert!(body.find("stored_token_usable(").unwrap() < body.find("post_json_with_bearer(").unwrap());
        assert!(!body.contains("get_token") && !body.contains("refresh"));
    }

    #[test]
    fn epoch_paths_are_the_profile_and_cosmetics_writes() {
        use super::bumps_sheets;
        for path in ["/api/cosmetics/theme", "/api/cosmetics/equip", "/api/v1/profile/prefs", "/api/v1/stats/recap"] {
            assert!(ALLOWED_PATHS.contains(&path), "{path} is a writable path");
            assert!(bumps_sheets(path), "{path} changes what a sheet shows");
        }
        for path in ["/api/v1/watch/minute", "/api/v1/user/sync", "/api/v1/accounts/link", "/api/v1/vod/sync"] {
            assert!(!bumps_sheets(path), "{path} does not");
        }
        assert!(bumps_sheets("/api/v1/profile/anything-new"), "a future profile path counts too");
    }

    #[test]
    fn overlay_paths_are_exact_or_one_id_deep() {
        use super::overlay_path_allowed;
        assert!(overlay_path_allowed("/api/overlays"));
        assert!(overlay_path_allowed("/api/overlays/abc123"));
        assert!(!overlay_path_allowed("/api/overlays/"));
        assert!(!overlay_path_allowed("/api/overlays/a/b"));
        assert!(!overlay_path_allowed("/api/overlays/../user"));
        assert!(!overlay_path_allowed("/api/overlaysX"));
        assert!(!overlay_path_allowed("/api/v1/user/sync"));
    }

    #[test]
    fn allowlist_rejects_traversal_and_foreign_hosts() {
        // The command compares with `contains`, so these can never match. Asserted
        // so a future refactor to prefix matching fails here instead of in the wild.
        for bad in [
            "https://evil.example/api",
            "/api/v1/user/sync/../../admin",
            "//evil.example/api/v1/user/sync",
            "/api/admin/membership",
        ] {
            assert!(!ALLOWED_PATHS.contains(&bad), "{bad} must not be allowed");
        }
    }
}

/// Server-controlled switches from the update manifest (see
/// services/client_config.rs). Never fails: an unreachable manifest answers
/// with the legacy behaviour.
#[tauri::command]
pub async fn get_client_config() -> crate::services::client_config::ClientConfig {
    crate::services::client_config::get().await
}
