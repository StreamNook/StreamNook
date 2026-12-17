//! YouTube webview-session auth.
//!
//! There is no OAuth app / Data-API path here (its per-project quota caps the whole
//! userbase at ~200 actions/day). Instead we drive the user's own logged-in YouTube
//! web session — exactly how StreamNook already drives authenticated Twitch/Kick
//! sessions, and how masterchat / YouTube.js work: the user signs into YouTube in a
//! webview, we harvest the session cookies from a persistent per-platform WebView2
//! profile, and authenticate private `youtubei/v1` requests (send / moderate) with
//! the `SAPISIDHASH` scheme the web client uses.
//!
//! The harvested cookies are cached + sealed to `.youtube_session` (see
//! `token_vault`) so a send doesn't re-open a webview every launch; the WebView2
//! profile also keeps the login itself across restarts.

use crate::services::token_vault::CachedCredential;
use crate::services::twitch_service::get_app_data_dir;
use anyhow::{anyhow, Result};
use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::Mutex;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

const ORIGIN: &str = "https://www.youtube.com";
const LOGIN_WINDOW_LABEL: &str = "youtube-login";
// Land on Google's sign-in with youtube.com as the continuation, so the overlay
// opens on the thing the user came to do (Kick's overlay opens kick.com/login for
// the same reason) and the redirect back leaves the youtube.com cookies we harvest.
//
// If Google ever refuses the embedded webview ("this browser or app may not be
// secure"), the fallback is to open plain `ORIGIN` and let the user press Sign in
// there. It is the SAME gate either way, just reached one click later, so it is not
// worth pre-emptively degrading the flow.
const LOGIN_URL: &str = "https://accounts.google.com/ServiceLogin?service=youtube&continue=https%3A%2F%2Fwww.youtube.com%2F";
const HARVEST_WINDOW_LABEL: &str = "youtube-harvest";
// We harvest + send the ENTIRE youtube.com cookie set (not a cherry-picked list),
// exactly what the browser sends. Modern YouTube validates more than the classic
// SAPISID/APISID/HSID/SID/SSID set (e.g. the __Secure-*PSIDTS session-timestamp
// cookies), so sending all of them is what stops the 401 "must be signed in".

#[derive(Clone, Default, serde::Serialize, serde::Deserialize)]
struct YouTubeSession {
    cookies: HashMap<String, String>,
    #[serde(default)]
    account_name: Option<String>,
    /// The signed-in account's picture, harvested from the same account-menu
    /// response as the name so Accounts can show who is connected.
    #[serde(default)]
    account_avatar: Option<String>,
    // True once harvested with the full-cookie-set logic. Sessions persisted before
    // that (serde default false) report disconnected so a frictionless reconnect
    // re-harvests the complete set from the still-signed-in profile.
    #[serde(default)]
    complete: bool,
    /// ytcfg `SESSION_INDEX`: WHICH of the signed-in Google accounts this session
    /// acts as, echoed back on every call as `X-Goog-AuthUser`. None = the first
    /// one (index 0), which is what this used to be hardcoded to.
    #[serde(default)]
    session_index: Option<String>,
    /// ytcfg `DELEGATED_SESSION_ID`: WHICH channel under that account, echoed back
    /// as `X-Goog-PageId`. Set only while a BRAND account is active; None means the
    /// Google account's own primary channel.
    ///
    /// NOT derivable from the cookie jar, which is why it has to be stored: see
    /// `probe_identity`.
    #[serde(default)]
    delegated_session_id: Option<String>,
    /// The signed-in channel's own `UC…` id.
    ///
    /// This is what a YouTube live-chat message carries as `authorExternalChannelId`,
    /// so it is the value that lets a member's StreamNook cosmetics find them in
    /// YouTube chat. It is NOT `delegated_session_id`, which is an opaque page id
    /// and never appears in a chat payload. Cleared whenever the active channel
    /// changes, so a brand-account switch cannot keep publishing the old one.
    #[serde(default)]
    account_channel_id: Option<String>,
    /// Whether the channel id has been LOOKED FOR yet, as distinct from found.
    ///
    /// An account with no channel legitimately has none, so "still None" cannot
    /// mean "try again" or that account would re-request the menu forever.
    /// Sessions stored before this existed default to false and get exactly one
    /// look, which is how they backfill.
    #[serde(default)]
    channel_id_checked: bool,
    /// The signed-in channel's `@handle`, which is the name YouTube live chat
    /// shows and people type to mention it.
    #[serde(default)]
    account_handle: Option<String>,
    /// Whether the handle has been looked for in a signed-in account menu
    /// yet (an account can have none, so "still None" is not "try again").
    #[serde(default)]
    handle_checked: bool,
}

static SESSION: CachedCredential<YouTubeSession> = CachedCredential::new(".youtube_session");

fn session_cell() -> &'static Mutex<Option<YouTubeSession>> {
    SESSION.cell()
}

fn persist(value: &YouTubeSession) {
    if let Err(e) = SESSION.store(value) {
        log::warn!("could not store the YouTube session: {e:#}");
    }
}

fn clear_persisted() {
    SESSION.remove_file();
}

fn now() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

fn sha1_hex(input: &str) -> String {
    use sha1::{Digest, Sha1};
    let mut h = Sha1::new();
    h.update(input.as_bytes());
    h.finalize().iter().map(|b| format!("{:02x}", b)).collect()
}

/// The per-platform WebView2 profile that persists the YouTube login (mirrors the
/// Kick resolver profile layout). Public so the shared login overlay can mount
/// into this cookie jar when it is asked for the `youtube-account` profile.
pub fn youtube_profile_dir() -> PathBuf {
    let base = get_app_data_dir().unwrap_or_else(|_| std::env::temp_dir());
    let dir = crate::platform::webview_store::profile_dir(base, "platform_web_profiles/youtube");
    let _ = std::fs::create_dir_all(&dir);
    dir
}

/// The sign-in profile, for signing it out and for starting a fresh sign-in.
#[cfg(desktop)]
fn profile() -> crate::services::sign_in_profile::SignInProfile {
    crate::services::sign_in_profile::SignInProfile {
        dir: youtube_profile_dir(),
        overlay_label: LOGIN_WINDOW_LABEL,
        sign_out_label: "youtube-sign-out",
        origin: ORIGIN,
        // accounts.google.com is where the session is minted and handed on
        // from, so a sign-out that left it would be undone by the next page.
        sites: &["youtube.com", "google.com"],
        session: session_id,
        tag: "YouTube",
    }
}

// --- Public surface ---------------------------------------------------------

/// Whether we hold a usable YouTube session. Requires SAPISID (the hashed cookie)
/// AND APISID — a session missing APISID (e.g. one harvested before APISID was
/// captured) reports disconnected so a reconnect re-harvests the full set from the
/// still-logged-in profile rather than failing every authenticated request.
pub fn is_connected() -> bool {
    session_cell()
        .lock()
        .ok()
        .and_then(|s| s.clone())
        .map(|s| s.complete && sapisid(&s.cookies).is_some() && s.cookies.contains_key("APISID"))
        .unwrap_or(false)
}

/// The cached connected-account name (None if not yet fetched).
pub fn account_name() -> Option<String> {
    session_cell().lock().ok().and_then(|s| s.clone()).and_then(|s| s.account_name)
}

/// The connected account's name for the Connections UI: cached, else fetched once
/// (and cached/persisted) so an already-connected session gets its name without a
/// reconnect. None when signed out or the fetch fails.
pub async fn account_name_lazy() -> Option<String> {
    if let Some(n) = account_name() {
        return Some(n);
    }
    if !is_connected() {
        return None;
    }
    let name = fetch_account_name().await?;
    if let Ok(mut s) = session_cell().lock() {
        if let Some(sess) = s.as_mut() {
            sess.account_name = Some(name.clone());
        }
    }
    if let Some(sess) = session_cell().lock().ok().and_then(|s| s.clone()) {
        persist(&sess);
    }
    Some(name)
}

/// Which account and channel the session acts as, as one comparable string.
/// Values tied to one identity (a chat page's send token) are cached under it.
pub fn identity_key() -> String {
    let ident = stored_identity();
    let (authuser, page) = ident.effective();
    format!("{}|{}", authuser, page)
}

/// The identity a signed-in youtube.com page was rendered for, in the
/// `identity_key()` form, so the two compare directly. None for a signed-out
/// page or one whose ytcfg does not name the account.
pub(crate) fn page_identity_key(html: &str) -> Option<String> {
    use crate::services::providers::youtube::json_str_after;

    if !html.contains("\"LOGGED_IN\":true") {
        return None;
    }
    let ident = Identity {
        session_index: Some(json_str_after(html, "\"SESSION_INDEX\":\"")?).filter(|s| !s.is_empty()),
        delegated_session_id: json_str_after(html, "\"DELEGATED_SESSION_ID\":\"").filter(|s| !s.is_empty()),
    };
    let (authuser, page) = ident.effective();
    Some(format!("{}|{}", authuser, page))
}

/// The headers that authenticate a private `youtubei/v1` request as this user:
/// the Cookie header + the per-request `SAPISIDHASH` Authorization (including
/// `SAPISID1PHASH` / `SAPISID3PHASH` when those secure cookies are present).
/// None when not connected. Recomputed each call (the hash is timestamped).
pub fn auth_headers() -> Option<Vec<(String, String)>> {
    let sess = session_cell().lock().ok()?.clone()?;
    let authorization = authorization_header(&sess.cookies, now())?;
    let mut headers = vec![
        ("Cookie".to_string(), cookie_header(&sess.cookies)),
        ("Authorization".to_string(), authorization),
        ("Origin".to_string(), ORIGIN.to_string()),
        ("X-Origin".to_string(), ORIGIN.to_string()),
        // WHICH signed-in Google account. This was hardcoded "0", which silently
        // pinned every request to the FIRST account in a multi-login profile no
        // matter which one the user had actually chosen.
        (
            "X-Goog-AuthUser".to_string(),
            sess.session_index
                .clone()
                .unwrap_or_else(|| "0".to_string()),
        ),
    ];
    // WHICH channel under that account. Omitted rather than blanked when there is
    // no brand account active: absent means "the account's own primary channel",
    // which is the correct default, while an empty value is a different statement.
    if let Some(page_id) = sess
        .delegated_session_id
        .as_deref()
        .filter(|s| !s.is_empty())
    {
        headers.push(("X-Goog-PageId".to_string(), page_id.to_string()));
    }
    Some(headers)
}

/// Build the space-separated `SAPISIDHASH` / `SAPISID1PHASH` / `SAPISID3PHASH`
/// Authorization header Google's web clients send on authenticated InnerTube calls.
fn authorization_header(cookies: &HashMap<String, String>, ts: u64) -> Option<String> {
    let primary = session_id(cookies)?;
    let mut schemes = vec![format!(
        "SAPISIDHASH {}_{}",
        ts,
        sha1_hex(&format!("{} {} {}", ts, primary, ORIGIN))
    )];
    if let Some(p1) = cookies.get("__Secure-1PAPISID").filter(|v| !v.is_empty()) {
        schemes.push(format!(
            "SAPISID1PHASH {}_{}",
            ts,
            sha1_hex(&format!("{} {} {}", ts, p1, ORIGIN))
        ));
    }
    if let Some(p3) = cookies.get("__Secure-3PAPISID").filter(|v| !v.is_empty()) {
        schemes.push(format!(
            "SAPISID3PHASH {}_{}",
            ts,
            sha1_hex(&format!("{} {} {}", ts, p3, ORIGIN))
        ));
    }
    Some(schemes.join(" "))
}

/// The jar as one RFC 6265 `Cookie` header (`k=v; k2=v2`, no trailing `;`).
fn cookie_header(cookies: &HashMap<String, String>) -> String {
    cookies
        .iter()
        .map(|(k, v)| format!("{}={}", k, v))
        .collect::<Vec<_>>()
        .join("; ")
}

fn sapisid(cookies: &HashMap<String, String>) -> Option<&String> {
    cookies
        .get("SAPISID")
        .or_else(|| cookies.get("__Secure-3PAPISID"))
        .or_else(|| cookies.get("__Secure-1PAPISID"))
}

/// The value that tells one Google sign-in from another, None when signed out.
fn session_id(cookies: &HashMap<String, String>) -> Option<&str> {
    sapisid(cookies).map(String::as_str).filter(|v| !v.is_empty())
}

/// The full auth set, SAPISID and APISID. Anything less is a half-harvested
/// session that 401s every request.
fn has_auth_set(cookies: &HashMap<String, String>) -> bool {
    session_id(cookies).is_some() && cookies.contains_key("APISID")
}

/// A full auth set whose session is not the one the profile kept from before
/// this sign-in began.
fn is_new_session(cookies: &HashMap<String, String>, stale: Option<&str>) -> bool {
    has_auth_set(cookies)
        && crate::services::sign_in_profile::is_new_session(session_id(cookies), stale)
}

/// Whether any session is stored, complete or not. None stored means signed out
/// or never signed in, which is what separates a fresh sign-in from re-reading
/// the account the profile already holds.
fn has_stored_session() -> bool {
    session_cell().lock().map(|s| s.is_some()).unwrap_or(false)
}

// --- Which identity this session acts as ------------------------------------
//
// A YouTube session is not one identity, it is three values, and only the first
// is a cookie:
//
//   1. which Google login          -> the SAPISID jar (hashed into Authorization)
//   2. which signed-in account     -> ytcfg SESSION_INDEX        -> X-Goog-AuthUser
//   3. which channel under it      -> ytcfg DELEGATED_SESSION_ID -> X-Goog-PageId
//
// Brand ("delegated") channels are separate identities with their OWN subscription
// list, so getting 3 wrong does not fail, it quietly answers for a different
// channel. That is what shipped: with no X-Goog-PageId, every `youtubei/v1` call
// resolved to the Google account's primary channel, so a user whose channel is a
// brand account saw their email account's name and their email account's (nearly
// empty) subscription list.

/// The active identity as YouTube itself reports it.
#[derive(Debug, Default, Clone, PartialEq, Eq)]
struct Identity {
    session_index: Option<String>,
    delegated_session_id: Option<String>,
}

impl Identity {
    /// The identity with its defaults spelled out, which is what the comparison has
    /// to be made on.
    ///
    /// A session stored before any of this existed carries `None`/`None`, and a
    /// user sitting on their account's primary channel probes as `Some("0")`/`None`.
    /// Those are the SAME identity: the header already defaulted to account 0, and
    /// no delegated id already meant the primary channel. Comparing the raw Options
    /// would call that a channel switch and make every existing install re-import
    /// its follow list once for nothing.
    fn effective(&self) -> (&str, &str) {
        (
            self.session_index.as_deref().unwrap_or("0"),
            self.delegated_session_id.as_deref().unwrap_or(""),
        )
    }
}

/// The channel an identity stands for, owned, so two reads compare.
fn channel_of(id: &Identity) -> (String, String) {
    let (index, page) = id.effective();
    (index.to_string(), page.to_string())
}

/// The identity currently stored on the session.
fn stored_identity() -> Identity {
    session_cell()
        .lock()
        .ok()
        .and_then(|s| s.clone())
        .map(|s| Identity {
            session_index: s.session_index,
            delegated_session_id: s.delegated_session_id,
        })
        .unwrap_or_default()
}

/// Read the active identity out of a freshly-served youtube.com page.
///
/// WHY A PAGE FETCH RATHER THAN THE COOKIE JAR: the selected channel is not in the
/// jar at all. YouTube renders it into the page's `ytcfg` as `DELEGATED_SESSION_ID`,
/// and its own web client then echoes that back on every `youtubei/v1` call as
/// `X-Goog-PageId`. The HTML is the only place the choice is legible, and it is
/// where yt-dlp and youtube.js read it from too.
///
/// This is also why switching channels inside an in-app YouTube window (the `/join`
/// membership panel has a full account switcher) changed nothing here: the switch is
/// real and it does land in this profile, but it leaves no trace in the cookies.
///
/// Sent with COOKIES ONLY, deliberately. `auth_headers()` would attach the
/// previously-stored `X-Goog-PageId`, YouTube would render the page for THAT
/// channel, and the probe could then only ever confirm what it already believed.
async fn probe_identity() -> Option<Identity> {
    use crate::services::providers::youtube::json_str_after;

    let cookies = {
        let guard = session_cell().lock().ok()?;
        let sess = guard.as_ref()?;
        cookie_header(&sess.cookies)
    };
    let html = page_client()
        .get(ORIGIN)
        .header("User-Agent", UA)
        .header("Cookie", cookies)
        .send()
        .await
        .ok()?
        .text()
        .await
        .ok()?;

    let ident = identity_from_html(&html)?;
    log::info!(
        "[YouTube] identity: authuser={} channel={} (datasync={})",
        ident.session_index.as_deref().unwrap_or("0"),
        ident.delegated_session_id.as_deref().unwrap_or("primary"),
        // `<delegated>||<primary>`, the cross-check on the two values above.
        json_str_after(&html, "\"DATASYNC_ID\":\"").unwrap_or_default()
    );
    Some(ident)
}

/// The identity a served youtube.com page reports, or None if the page is not a
/// signed-in one.
///
/// A rotted cookie set answers HTTP 200 with a signed-OUT page rather than a 401
/// (the trap `recover_stale_session` exists for). Both ytcfg keys are simply absent
/// there, so parsing it anyway would read as "primary channel, no brand account" and
/// quietly wipe a correct stored identity. So a signed-out page is refused outright
/// rather than believed.
fn identity_from_html(html: &str) -> Option<Identity> {
    use crate::services::providers::youtube::json_str_after;

    if !html.contains("\"LOGGED_IN\":true") {
        log::warn!("[YouTube] identity probe got a signed-out page; keeping the stored identity");
        return None;
    }
    Some(Identity {
        session_index: json_str_after(html, "\"SESSION_INDEX\":\"").filter(|s| !s.is_empty()),
        delegated_session_id: json_str_after(html, "\"DELEGATED_SESSION_ID\":\"")
            .filter(|s| !s.is_empty()),
    })
}

/// Re-read the active identity and store it. True when it CHANGED.
///
/// The cached name and picture belong to whichever channel was active when they
/// were fetched, so a change drops both: `account_identity()` short-circuits on a
/// cached pair and would otherwise keep showing the old channel forever.
pub async fn refresh_identity() -> bool {
    let Some(next) = probe_identity().await else {
        return false;
    };
    let before = stored_identity();
    let changed = before.effective() != next.effective();
    let mut updated = None;
    if let Ok(mut guard) = session_cell().lock() {
        if let Some(sess) = guard.as_mut() {
            sess.session_index = next.session_index.clone();
            sess.delegated_session_id = next.delegated_session_id.clone();
            if changed {
                reset_channel_fields(sess);
            }
            updated = Some(sess.clone());
        }
    }
    if let Some(sess) = updated {
        persist(&sess);
    }
    if changed {
        // Every moderation answer was computed AS THE OLD CHANNEL. Left in place they
        // outlive the identity that earned them, and the app shows mod powers on a
        // channel the newly-active channel has none on. `disconnect` has always
        // cleared this for exactly this reason; a channel switch is the same event.
        crate::services::providers::youtube::clear_moderation_cache();
        log::info!(
            "[YouTube] active channel changed: {} -> {}",
            before.delegated_session_id.as_deref().unwrap_or("primary"),
            next.delegated_session_id.as_deref().unwrap_or("primary")
        );
        // Two signals on purpose. The first repaints the connected-account chip
        // (the name and face were just dropped as stale). The second is the one
        // that matters: a brand channel has its OWN subscriptions, so the imported
        // follow list now belongs to the wrong channel and has to be re-read.
        crate::services::providers::emit_platform_account_changed(&["youtube"]);
        if let Some(app) = crate::services::providers::app_handle() {
            use tauri::Emitter;
            let _ = app.emit("youtube-identity-changed", ());
        }
    }
    changed
}

/// Re-read the signed-in profile AND the identity it now acts as, for after the
/// user has had the chance to switch channels inside an in-app YouTube window.
///
/// Re-harvests first on purpose: an account switch can rewrite cookies in the
/// profile, and probing with the old jar would then answer for the old account.
/// True when the active identity actually changed.
pub async fn resync_identity() -> bool {
    if !is_connected() {
        return false;
    }
    let before = stored_identity();
    // `reharvest` ends with its own `refresh_identity`, so this covers both the
    // "switch rewrote the cookies" and "switch is server-side only" cases.
    reharvest().await;
    stored_identity().effective() != before.effective()
}

/// Outcome of a cooldown-guarded session recovery attempt.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum RecoveryOutcome {
    /// Fresh cookies were harvested (or a concurrent recovery just finished).
    Recovered,
    /// Re-harvest ran and could not recover a valid auth set (or no session stored).
    Failed,
    /// Skipped because a recovery attempt ran within the cooldown window.
    Cooldown,
}

/// Lightweight network check of the currently stored cookies against `account_menu`.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum MenuProbe {
    /// `account_menu` returned a valid signed-in account header.
    SignedIn,
    /// `account_menu` returned 401 or a 200 signed-out payload.
    Rejected,
    /// Transport error or non-2xx/non-401 status; never sign the user out on this.
    Inconclusive,
}

/// Detailed outcome of `validate_session_detailed`.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SessionValidation {
    /// Existing cookies were already accepted by `account_menu` (no re-harvest ran).
    Valid,
    /// Cookies were refreshed via `reharvest()` and verified accepted over the network.
    Recovered,
    /// Session was confirmed dead and has been disconnected.
    Expired,
    /// Network or non-401 error prevented confirmation; session left untouched.
    Inconclusive,
}

#[derive(Default)]
struct RecoveryTimestamps {
    last_attempt: Option<Instant>,
    last_success: Option<Instant>,
    last_harvest_success: Option<Instant>,
}

static RECOVERY_TIMESTAMPS: std::sync::LazyLock<Mutex<RecoveryTimestamps>> =
    std::sync::LazyLock::new(|| Mutex::new(RecoveryTimestamps::default()));

static RECOVERY_LOCK: std::sync::LazyLock<tokio::sync::Mutex<()>> =
    std::sync::LazyLock::new(|| tokio::sync::Mutex::new(()));

fn reset_recovery_timestamps() {
    if let Ok(mut ts) = RECOVERY_TIMESTAMPS.lock() {
        *ts = RecoveryTimestamps::default();
    }
}

fn note_harvest_success() {
    if let Ok(mut ts) = RECOVERY_TIMESTAMPS.lock() {
        let now = Instant::now();
        ts.last_harvest_success = Some(now);
        ts.last_success = Some(now);
    }
}

fn psidts_pair(cookies: &HashMap<String, String>) -> (Option<String>, Option<String>) {
    (
        cookies.get("__Secure-1PSIDTS").cloned(),
        cookies.get("__Secure-3PSIDTS").cloned(),
    )
}

fn psidts_rotated(before: &(Option<String>, Option<String>), after: &HashMap<String, String>) -> bool {
    let cur = psidts_pair(after);
    (cur.0.is_some() && cur.0 != before.0) || (cur.1.is_some() && cur.1 != before.1)
}

/// Sign out: drop the cached/persisted session and sign the YouTube web profile
/// out, so the next connect is a fresh login. The profile is cleared through a
/// live webview on it, since deleting its folder does not reliably sign it out
/// (see `sign_in_profile`; on macOS only YouTube's and Google's cookies go);
/// `reharvest` refuses to run with nothing stored, so nothing reads the old
/// session back in the meantime.
pub async fn disconnect() {
    if let Ok(mut s) = session_cell().lock() {
        *s = None;
    }
    reset_recovery_timestamps();
    clear_persisted();
    // Moderation answers were computed for the account that just signed out.
    crate::services::providers::youtube::clear_moderation_cache();
    #[cfg(desktop)]
    crate::services::sign_in_profile::sign_out(&profile()).await;
    crate::services::providers::emit_platform_account_changed(&["youtube"]);
}

/// Recover a session that YouTube has stopped accepting, at most once every few
/// minutes, distinguishing between "recovered", "tried and failed", and "cooldown".
pub async fn recover_stale_session_status() -> RecoveryOutcome {
    const COOLDOWN_SECS: u64 = 300;

    if !has_stored_session() {
        return RecoveryOutcome::Failed;
    }
    let entered_at = Instant::now();
    let _guard = RECOVERY_LOCK.lock().await;
    if !has_stored_session() {
        return RecoveryOutcome::Failed;
    }
    if let Ok(mut ts) = RECOVERY_TIMESTAMPS.lock() {
        if ts.last_success.is_some_and(|t| t >= entered_at) && is_connected() {
            // Another caller finished refreshing cookies while we waited on the lock,
            // so our pre-recovery request can safely retry once with the new jar.
            return RecoveryOutcome::Recovered;
        }
        if ts
            .last_attempt
            .is_some_and(|t| t.elapsed() < Duration::from_secs(COOLDOWN_SECS))
        {
            return RecoveryOutcome::Cooldown;
        }
        ts.last_attempt = Some(Instant::now());
    }
    log::info!("[YouTube] session looks stale; re-harvesting from the signed-in profile");
    let ok = reharvest().await;
    if ok {
        note_harvest_success();
    }
    log::info!("[YouTube] re-harvest {}", if ok { "succeeded" } else { "failed" });
    if ok {
        RecoveryOutcome::Recovered
    } else {
        RecoveryOutcome::Failed
    }
}

/// Boolean convenience wrapper over `recover_stale_session_status` for simple callers.
pub async fn recover_stale_session() -> bool {
    matches!(recover_stale_session_status().await, RecoveryOutcome::Recovered)
}

// --- Connect (login webview + cookie harvest) -------------------------------

/// Sign in to YouTube in the app's shared login OVERLAY, the same in-app surface
/// Twitch and Kick use, rather than a popup window. Signing into YouTube should
/// look like signing into either of those.
///
/// The session is a cookie harvest, not OAuth: YouTube's private `youtubei/v1`
/// endpoints authenticate with the site cookies plus a SAPISIDHASH, and Google
/// issues no public API key that reads a user's own subscriptions. So the flow is
/// "let the user sign in normally, then read the jar", and the jar is read from
/// RUST because the cookies that matter are HttpOnly and page script cannot see
/// them (the same reason Kick reads its site session this way).
#[cfg(desktop)]
pub async fn connect() -> Result<()> {
    use crate::services::i18n::{t, t_args};
    use crate::services::sign_in_profile;
    use sn_i18n::FluentValue;
    use tauri::Manager;

    let app = crate::services::providers::app_handle()
        .ok_or_else(|| anyhow!("{}", t("rs-youtube-auth-no-app-handle")))?;

    // With nothing stored this is a fresh sign-in, and a session the profile
    // still holds belongs to an account that signed out: the loop below would
    // take it on its first poll. So the overlay opens blank and shows the
    // sign-in only once that session is gone (see `sign_in_profile`). A
    // session stored but incomplete is the opposite case, the same account,
    // whose full set is re-read from the still-signed-in profile.
    let fresh = !has_stored_session();

    // Hand the overlay the sign-in page. React measures the app body and mounts
    // the webview at that rect; `youtube-account` selects YouTube's own cookie jar.
    crate::commands::twitch::emit_overlay_open_with(
        &app,
        LOGIN_WINDOW_LABEL,
        sign_in_profile::opening_url(fresh, LOGIN_URL),
        "fullbody",
        Some("youtube-account"),
    )
    .map_err(|e| {
        anyhow!(
            "{}",
            t_args("rs-youtube-auth-open-failed", &[("error", FluentValue::from(e))])
        )
    })?;

    // The overlay mounts asynchronously (Rust asks, React measures, Rust builds),
    // so wait for the window to exist before addressing it.
    let mut mounted = false;
    for _ in 0..60 {
        if app.get_webview_window(LOGIN_WINDOW_LABEL).is_some() {
            mounted = true;
            break;
        }
        tokio::time::sleep(Duration::from_millis(100)).await;
    }
    if !mounted {
        crate::commands::twitch::dismiss_login_overlay(&app, LOGIN_WINDOW_LABEL);
        return Err(anyhow!("{}", t("rs-youtube-auth-never-mounted")));
    }

    // Belt and braces: the session the profile held when this began is never
    // mistaken for this sign-in, whatever the clear managed.
    let mut stale: Option<String> = None;
    if fresh {
        if let Some(win) = app.get_webview_window(LOGIN_WINDOW_LABEL) {
            stale = sign_in_profile::begin_fresh(&app, &win, &profile(), LOGIN_URL).await;
        }
    }

    // Poll the overlay's cookie jar until the user finishes signing in (SAPISID
    // lands on youtube.com after the redirect back). Cap at ~5 minutes.
    let mut harvested: Option<HashMap<String, String>> = None;
    let mut dismissed = false;
    for _ in 0..200 {
        if app.get_webview_window(LOGIN_WINDOW_LABEL).is_none() {
            // The window going away mid-poll means the user closed the overlay.
            // Reported as a cancellation, not a timeout, so the UI can stay quiet.
            dismissed = true;
            break;
        }
        if let Ok(map) = fetch_cookies_from_window(&app, LOGIN_WINDOW_LABEL, &[]).await {
            // Wait for the full auth set (SAPISID + APISID), not just SAPISID, so we
            // never persist a half-harvested session that 401s every request.
            if is_new_session(&map, stale.as_deref()) {
                harvested = Some(map);
                break;
            }
        }
        tokio::time::sleep(Duration::from_millis(1500)).await;
    }

    // Closing goes through the overlay's own dismissal so React tears down its
    // chrome too; destroying the window alone would leave the frame on screen.
    crate::commands::twitch::dismiss_login_overlay(&app, LOGIN_WINDOW_LABEL);

    if dismissed && harvested.is_none() {
        log::info!("[YouTube] sign-in overlay dismissed by the user");
        return Err(anyhow!("Sign-in was cancelled"));
    }
    let cookies = harvested.ok_or_else(|| anyhow!("{}", t("rs-youtube-auth-incomplete")))?;
    let sess = YouTubeSession {
        cookies,
        account_name: None,
        account_avatar: None,
        complete: true,
        session_index: None,
        delegated_session_id: None,
        account_channel_id: None,
        channel_id_checked: false,
        account_handle: None,
        handle_checked: false,
    };
    // Store first so auth_headers() (used by the account-name fetch) sees the session.
    if let Ok(mut s) = session_cell().lock() {
        *s = Some(sess);
    }
    // WHICH channel this session acts as, before anything asks the account menu who
    // it is. A brand account answers that question differently, and the name we show
    // has to be the one whose subscriptions we are about to import.
    refresh_identity().await;
    // Both of the calls above write to the STORED session, so build the persisted
    // copy from that rather than from a local one that never saw either write.
    let name = fetch_account_name().await;
    let mut updated = None;
    if let Ok(mut s) = session_cell().lock() {
        if let Some(sess) = s.as_mut() {
            sess.account_name = name;
            updated = Some(sess.clone());
        }
    }
    if let Some(sess) = updated {
        persist(&sess);
    }
    reset_recovery_timestamps();
    crate::services::providers::emit_platform_account_changed(&["youtube"]);
    Ok(())
}

#[cfg(mobile)]
pub async fn connect() -> Result<()> {
    Err(anyhow!("{}", crate::services::i18n::t("rs-youtube-auth-desktop-only")))
}

const UA: &str = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

/// The client for signed-in YouTube PAGE fetches (a watch or channel page is
/// megabytes of HTML): a 15 s deadline and nothing else on the client. The
/// session's cookies and headers ride on each request, so one client serves
/// every account. Built once; the identity probe and the subscribe /
/// membership reads used to build one per call.
static PAGE_CLIENT: std::sync::LazyLock<reqwest::Client> = std::sync::LazyLock::new(|| {
    reqwest::Client::builder()
        .timeout(Duration::from_secs(15))
        .build()
        .expect("youtube page http client")
});

pub(crate) fn page_client() -> &'static reqwest::Client {
    &PAGE_CLIENT
}

/// Fast read-only probe of the stored session against `account_menu` (~150ms,
/// never spawns a webview and never disconnects). Used before eager recovery so
/// healthy signed-in accounts on members-only/age-restricted/geo-blocked videos
/// never waste a hidden WebView2 navigation or burn the recovery cooldown.
pub async fn probe_session_quick() -> MenuProbe {
    let Some(headers) = auth_headers() else {
        return MenuProbe::Rejected;
    };
    let body = serde_json::json!({
        "context": { "client": { "clientName": "WEB", "clientVersion": "2.20240101.00.00", "hl": "en", "gl": "US" } }
    });
    let url = "https://www.youtube.com/youtubei/v1/account/account_menu?key=AIzaSyAO_FJ2SlqU8Q4STEHLGCilw_Y9_11qcW8&prettyPrint=false";
    let mut req = crate::services::http::client_unbounded()
        .post(url)
        .timeout(Duration::from_secs(10))
        .header("User-Agent", UA)
        .header("X-Youtube-Client-Name", "1")
        .header("X-Youtube-Bootstrap-Logged-In", "true");
    for (k, v) in headers {
        req = req.header(k, v);
    }
    let Ok(resp) = req.json(&body).send().await else {
        return MenuProbe::Inconclusive;
    };
    if resp.status() == reqwest::StatusCode::UNAUTHORIZED {
        return MenuProbe::Rejected;
    }
    if !resp.status().is_success() {
        log::debug!("[youtube] session check inconclusive: HTTP {}", resp.status());
        return MenuProbe::Inconclusive;
    }
    let Ok(v) = resp.json::<serde_json::Value>().await else {
        return MenuProbe::Inconclusive;
    };
    if let Some(name) = find_account_name(&v) {
        if let Ok(mut s) = session_cell().lock() {
            if let Some(sess) = s.as_mut() {
                if sess.account_name.as_deref() != Some(name.as_str()) {
                    sess.account_name = Some(name);
                }
            }
        }
        return MenuProbe::SignedIn;
    }
    MenuProbe::Rejected
}

/// Ask YouTube whether the harvested cookie session is still accepted.
///
/// - `Some(true)`  : verified good (or recovered via re-harvest).
/// - `Some(false)` : YouTube rejected it; the session has been cleared.
/// - `None`        : could not tell (network / non-401 error). Nothing changed.
pub async fn validate_session() -> Option<bool> {
    match validate_session_detailed(true, true).await {
        SessionValidation::Valid | SessionValidation::Recovered => Some(true),
        SessionValidation::Expired => Some(false),
        SessionValidation::Inconclusive => None,
    }
}

/// Detailed session validation with explicit control over whether a hidden
/// re-harvest webview may be spawned and whether `platform-session-expired`
/// should be emitted (callers returning `SignInRequired` directly suppress the
/// generic toast so the user sees one cohesive prompt instead of two).
pub async fn validate_session_detailed(
    allow_reharvest: bool,
    emit_expired_event: bool,
) -> SessionValidation {
    if !has_stored_session() {
        return SessionValidation::Inconclusive;
    }
    match probe_session_quick().await {
        MenuProbe::SignedIn => return SessionValidation::Valid,
        MenuProbe::Inconclusive => return SessionValidation::Inconclusive,
        MenuProbe::Rejected => {}
    }

    if allow_reharvest {
        log::info!("[youtube] session check rejected; attempting re-harvest");
        if reharvest().await {
            match probe_session_quick().await {
                MenuProbe::SignedIn => {
                    log::info!("[youtube] recovered stored session via re-harvest");
                    // Best-effort persist updated account metadata.
                    let _ = account_name_lazy_uncached().await;
                    return SessionValidation::Recovered;
                }
                // Never sign the user out on a transient network / 5xx error right
                // after a successful re-harvest.
                MenuProbe::Inconclusive => {
                    log::debug!("[youtube] post-reharvest verification inconclusive; keeping session");
                    return SessionValidation::Inconclusive;
                }
                MenuProbe::Rejected => {}
            }
        }
    }

    log::info!("[youtube] session could not be restored; signing out");
    disconnect().await;
    if emit_expired_event {
        crate::services::providers::emit_platform_session_expired("youtube");
    }
    SessionValidation::Expired
}

/// Proactively re-harvest the cookie set on a slow clock, so rotation is absorbed
/// BEFORE anything fails rather than after. The reactive `recover_stale_session`
/// stays as the fast path when a sweep actually sees signed-out content; this
/// daemon just keeps the harvested set young. No-op while disconnected.
pub fn start_reharvest_daemon() {
    tauri::async_runtime::spawn(async {
        let mut tick = tokio::time::interval(Duration::from_secs(24 * 60 * 60));
        // The first interval tick fires immediately; skip it so app start doesn't
        // spawn a harvest webview alongside everything else that is launching.
        tick.tick().await;
        // The identity probe is ONE page fetch, not a webview, so unlike the
        // re-harvest it is cheap enough to run at launch — and it has to run there.
        // A session that signed in before the app read `DELEGATED_SESSION_ID` at all
        // is still acting as the wrong channel, and waiting a full day to notice is
        // the difference between "fixed on update" and "fixed tomorrow".
        tokio::time::sleep(Duration::from_secs(20)).await;
        if is_connected() {
            refresh_identity().await;
        }
        loop {
            tick.tick().await;
            if !is_connected() {
                continue;
            }
            log::info!("[youtube] daily proactive cookie re-harvest");
            let ok = reharvest().await;
            log::info!("[youtube] proactive re-harvest {}", if ok { "succeeded" } else { "failed" });
        }
    });
}

/// Forget everything that belongs to the channel that was active, after a
/// switch to another one. The channel id and handle are stale for exactly
/// the same reason as the name: left behind, the member would keep claiming
/// the channel they just switched AWAY from, and their cosmetics and
/// mentions would follow someone else's chat rows.
fn reset_channel_fields(sess: &mut YouTubeSession) {
    sess.account_name = None;
    sess.account_avatar = None;
    sess.account_channel_id = None;
    sess.channel_id_checked = false;
    sess.account_handle = None;
    sess.handle_checked = false;
}

/// A signed-in account menu names its account. Rotated cookies can make
/// YouTube answer 200 with signed-out content, which proves nothing and must
/// never be recorded as "looked, found none".
fn menu_proves_sign_in(v: &serde_json::Value) -> bool {
    find_account_name(v).is_some()
}

/// Record the account's handle from a signed-in account menu, once per
/// session. True when the session changed.
fn note_handle(sess: &mut YouTubeSession, v: &serde_json::Value) -> bool {
    if sess.handle_checked || !menu_proves_sign_in(v) {
        return false;
    }
    sess.account_handle = find_account_handle(v);
    sess.handle_checked = true;
    true
}

async fn fetch_account_name() -> Option<String> {
    // Which channel this request speaks for. A switch while it is in flight
    // resets the session's channel fields; an answer for the old channel
    // must not fill them back in.
    let asked = channel_of(&stored_identity());
    let headers = auth_headers()?;
    let body = serde_json::json!({
        "context": { "client": { "clientName": "WEB", "clientVersion": "2.20240101.00.00", "hl": "en", "gl": "US" } }
    });
    let url = "https://www.youtube.com/youtubei/v1/account/account_menu?key=AIzaSyAO_FJ2SlqU8Q4STEHLGCilw_Y9_11qcW8&prettyPrint=false";
    let mut req = crate::services::http::client_unbounded()
        .post(url)
        .header("User-Agent", UA)
        .header("X-Youtube-Client-Name", "1")
        .header("X-Youtube-Bootstrap-Logged-In", "true")
        .timeout(Duration::from_secs(10));
    for (k, v) in headers {
        req = req.header(k, v);
    }
    let resp = req.json(&body).send().await.ok()?;
    let v: serde_json::Value = resp.json().await.ok()?;
    // Stash the picture on the way past: it is in this same response, so fetching
    // it separately would be a second authenticated round trip for nothing.
    if let Some(photo) = find_account_photo(&v) {
        if let Ok(mut s) = session_cell().lock() {
            if let Some(sess) = s.as_mut() {
                sess.account_avatar = Some(photo);
            }
        }
    }
    // Same for the channel id, which rides in the same response and is what
    // YouTube chat identifies this member by.
    // Only a signed-in answer can say "this account has no channel".
    if menu_proves_sign_in(&v) && !channel_id_checked() && channel_of(&stored_identity()) == asked {
        let found = find_account_channel_id(&v);
        match &found {
            Some((id, path)) => log::info!("[YouTube] account channel id {id} via {path}"),
            None => {
                // Not an error on its own: an account with no channel has none to
                // find. It only matters that we can tell that case apart from a
                // menu whose shape moved, so say which it looks like.
                let handle = find_account_handle(&v);
                log::warn!(
                    "[YouTube] no channel id in the account menu (handle={handle:?}); \
                     cosmetics on YouTube chat will stay off for this account"
                );
            }
        }
        let resolved = match found {
            Some((id, _)) => Some(id),
            // A handle is enough to ask YouTube directly, which costs one more
            // request but only ever on the path where the menu gave us nothing.
            None => match find_account_handle(&v) {
                Some(h) => {
                    let r = resolve_handle_to_channel_id(&h).await;
                    if let Some(id) = &r {
                        log::info!("[YouTube] account channel id {id} via handle {h}");
                    }
                    r
                }
                None => None,
            },
        };
        let mut updated = None;
        if let Ok(mut s) = session_cell().lock() {
            if let Some(sess) = s.as_mut() {
                sess.account_channel_id = resolved;
                sess.channel_id_checked = true;
                updated = Some(sess.clone());
            }
        }
        if let Some(sess) = updated {
            persist(&sess);
        }
    }
    // The handle rides in the same response; it is what chat names this
    // account by.
    let same_channel = channel_of(&stored_identity()) == asked;
    let mut handled = None;
    if let Ok(mut s) = session_cell().lock() {
        if let Some(sess) = s.as_mut() {
            if same_channel && note_handle(sess, &v) {
                handled = Some(sess.clone());
            }
        }
    }
    if let Some(sess) = handled {
        persist(&sess);
    }
    find_account_name(&v)
}

/// The signed-in account's picture, if harvested.
pub fn account_avatar() -> Option<String> {
    session_cell()
        .lock()
        .ok()
        .and_then(|s| s.clone())
        .and_then(|s| s.account_avatar)
}

/// Name + picture, fetching once if either is missing.
///
/// `account_name_lazy` returns a cached NAME without asking, so a session
/// connected before the picture was captured would never backfill it. Both come
/// from the same account-menu response, so a miss on either is worth the one
/// request that fills both.
pub async fn account_identity() -> (Option<String>, Option<String>) {
    if !is_connected() {
        return (None, None);
    }
    // The channel-id and handle checks ride along, so an account connected before that
    // existed has to fall through once to pick it up. Same reasoning as the
    // picture below: a cached NAME alone is not a complete identity.
    if let (Some(name), Some(avatar), true, true) =
        (account_name(), account_avatar(), channel_id_checked(), handle_checked())
    {
        return (Some(name), Some(avatar));
    }
    // Populates the picture as a side effect and caches the name.
    // A failed or signed-out read keeps the name already known.
    let name = account_name_lazy_uncached().await.or_else(account_name);
    let avatar = account_avatar();
    // The picture and the name come from ONE response, so "name but no picture"
    // is a parsing miss, not a missing request, and is worth saying out loud.
    if avatar.is_none() {
        log::warn!(
            "[YouTube] account identity resolved without a picture (name={:?})",
            name
        );
    }
    (name, avatar)
}

/// `account_name_lazy` without its cache short-circuit, so the account-menu
/// request actually runs and repopulates whatever was missing.
async fn account_name_lazy_uncached() -> Option<String> {
    let name = fetch_account_name().await?;
    if let Ok(mut s) = session_cell().lock() {
        if let Some(sess) = s.as_mut() {
            sess.account_name = Some(name.clone());
        }
    }
    if let Some(sess) = session_cell().lock().ok().and_then(|s| s.clone()) {
        persist(&sess);
    }
    Some(name)
}

/// Recursively pull the account PICTURE out of the same account-menu response.
///
/// Separate walk rather than one that returns a pair, because the two live under
/// the same renderer but YouTube has moved either of them independently before;
/// a miss on one should not cost the other.
fn find_account_photo(v: &serde_json::Value) -> Option<String> {
    // Preferred shape first, then progressively looser fallbacks. YouTube moves
    // surfaces between renderer shapes (the subscriptions feed already caught us
    // out that way, see `youtube_account::channels_in`), and pinning ONE path is
    // exactly what breaks when it does. The name and the picture come from the
    // same response, so a rename here showed up as "the account row has a name
    // but no picture" rather than as an obvious failure.
    if let Some(url) = photo_under_key(v, "accountPhoto") {
        return Some(url);
    }
    // Some builds carry it as `accountPhotoThumbnail` / `avatar` instead.
    for key in ["accountPhotoThumbnail", "avatar", "profilePhoto"] {
        if let Some(url) = photo_under_key(v, key) {
            return Some(url);
        }
    }
    // Last resort: the biggest thumbnail inside the account header itself.
    find_header(v).and_then(|h| largest_thumbnail_url(h))
}

/// The signed-in channel's own `UC…` id, and the name of the path it came from.
///
/// There is no single documented place for this. The desktop and music clients
/// genuinely disagree: the desktop menu hangs it off the header's
/// `manageAccountTitle`, while the music menu puts it on a "Your channel" row in
/// the sections list. A third field, `channelEndpoint`, is declared in the
/// renderer's own schema but has not been observed in a real response. So this
/// tries each in turn and falls back to the first channel-shaped id anywhere in
/// the tree.
///
/// **Every candidate must sit under a `browseEndpoint`.** A bare "starts with UC
/// and is 24 characters" test over the whole document is not safe: the tracking
/// blobs YouTube embeds are base64 and one of them matches that shape exactly.
/// The parent key is what makes a match mean something.
///
/// The returned label is logged, because a menu captured from a signed-in
/// desktop session is not something we can check ahead of time. The first real
/// sign-in is the measurement, and the label is what makes it readable.
fn find_account_channel_id(v: &serde_json::Value) -> Option<(String, &'static str)> {
    if let Some(header) = find_header(v) {
        if let Some(id) = header.get("manageAccountTitle").and_then(browse_channel_id) {
            return Some((id, "header.manageAccountTitle"));
        }
        if let Some(id) = header.get("channelEndpoint").and_then(browse_channel_id) {
            return Some((id, "header.channelEndpoint"));
        }
    }
    if let Some(id) = channel_id_under_key(v, "compactLinkRenderer") {
        return Some((id, "sections.compactLinkRenderer"));
    }
    first_browse_channel_id(v).map(|id| (id, "tree scan"))
}

/// A channel-shaped `browseId` reachable from this node, through the shapes a
/// navigation target takes: the endpoint itself, a `navigationEndpoint`, or the
/// first entry of a `runs` list (which is how `manageAccountTitle` carries one).
fn browse_channel_id(node: &serde_json::Value) -> Option<String> {
    for path in [
        "/browseEndpoint/browseId",
        "/navigationEndpoint/browseEndpoint/browseId",
        "/runs/0/navigationEndpoint/browseEndpoint/browseId",
    ] {
        if let Some(id) = node.pointer(path).and_then(|x| x.as_str()) {
            if is_channel_id(id) {
                return Some(id.to_string());
            }
        }
    }
    None
}

/// The first channel id reachable from any object stored at `key`.
fn channel_id_under_key(v: &serde_json::Value, key: &str) -> Option<String> {
    match v {
        serde_json::Value::Object(map) => {
            if let Some(node) = map.get(key) {
                if let Some(id) = browse_channel_id(node) {
                    return Some(id);
                }
            }
            map.values().find_map(|c| channel_id_under_key(c, key))
        }
        serde_json::Value::Array(arr) => arr.iter().find_map(|c| channel_id_under_key(c, key)),
        _ => None,
    }
}

/// The first `browseEndpoint.browseId` anywhere in the tree that looks like a
/// channel. The `browseEndpoint` parent is the guard; see the note above.
fn first_browse_channel_id(v: &serde_json::Value) -> Option<String> {
    match v {
        serde_json::Value::Object(map) => {
            if let Some(id) = map
                .get("browseEndpoint")
                .and_then(|b| b.get("browseId"))
                .and_then(|x| x.as_str())
            {
                if is_channel_id(id) {
                    return Some(id.to_string());
                }
            }
            map.values().find_map(first_browse_channel_id)
        }
        serde_json::Value::Array(arr) => arr.iter().find_map(first_browse_channel_id),
        _ => None,
    }
}

/// `UC` plus 22 more characters. Same test the subscriptions reader uses, and it
/// is only ever applied to a value already found under a `browseEndpoint`.
fn is_channel_id(id: &str) -> bool {
    id.len() == 24
        && id.starts_with("UC")
        && id[2..]
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b == b'_' || b == b'-')
}

/// The account's `@handle`, across the two text shapes it arrives in.
fn find_account_handle(v: &serde_json::Value) -> Option<String> {
    let node = find_header(v)?.get("channelHandle")?;
    let raw = node
        .get("simpleText")
        .and_then(|x| x.as_str())
        .or_else(|| node.pointer("/runs/0/text").and_then(|x| x.as_str()))?
        .trim();
    (!raw.is_empty()).then(|| raw.to_string())
}

/// Resolve an `@handle` to its channel id.
///
/// The fallback for when the menu carries no channel id at all. Resolving a url
/// can answer with a redirect rather than the channel, so a short hop chain is
/// followed; it is bounded because a loop here would be a hang, not an error.
async fn resolve_handle_to_channel_id(handle: &str) -> Option<String> {
    let mut url = format!("https://www.youtube.com/{}", handle.trim_start_matches('@'));
    if !handle.starts_with('@') {
        url = format!("https://www.youtube.com/@{handle}");
    }
    for _ in 0..3 {
        let headers = auth_headers()?;
        let body = serde_json::json!({
            "context": { "client": { "clientName": "WEB", "clientVersion": "2.20240101.00.00", "hl": "en", "gl": "US" } },
            "url": url,
        });
        let mut req = crate::services::http::client_unbounded()
            .post("https://www.youtube.com/youtubei/v1/navigation/resolve_url?key=AIzaSyAO_FJ2SlqU8Q4STEHLGCilw_Y9_11qcW8&prettyPrint=false")
            .header("User-Agent", UA)
            .timeout(Duration::from_secs(10));
        for (k, v) in headers {
            req = req.header(k, v);
        }
        let v: serde_json::Value = req.json(&body).send().await.ok()?.json().await.ok()?;
        if let Some(id) = v
            .pointer("/endpoint/browseEndpoint/browseId")
            .and_then(|x| x.as_str())
        {
            if is_channel_id(id) {
                return Some(id.to_string());
            }
        }
        // A handle can answer with a redirect to the channel's other address.
        let next = v
            .pointer("/endpoint/urlEndpoint/url")
            .and_then(|x| x.as_str())?;
        if next == url {
            return None;
        }
        url = next.to_string();
    }
    None
}

/// Whether the channel-id walk has run for this session. A pure cache read.
fn channel_id_checked() -> bool {
    session_cell()
        .lock()
        .ok()
        .and_then(|s| s.clone())
        .map(|s| s.channel_id_checked)
        .unwrap_or(false)
}

fn handle_checked() -> bool {
    session_cell()
        .lock()
        .ok()
        .and_then(|s| s.clone())
        .map(|s| s.handle_checked)
        .unwrap_or(false)
}

/// The signed-in channel's `@handle`, if it has been read yet. A pure cache read.
pub fn account_handle() -> Option<String> {
    session_cell()
        .lock()
        .ok()
        .and_then(|s| s.clone())
        .and_then(|s| s.account_handle)
}

/// The signed-in channel's own id, if it has been read yet. A pure cache read.
pub fn account_channel_id() -> Option<String> {
    session_cell()
        .lock()
        .ok()
        .and_then(|s| s.clone())
        .and_then(|s| s.account_channel_id)
}

/// The largest thumbnail url under any object stored at `key`, anywhere in the tree.
fn photo_under_key(v: &serde_json::Value, key: &str) -> Option<String> {
    match v {
        serde_json::Value::Object(map) => {
            if let Some(node) = map.get(key) {
                if let Some(url) = largest_thumbnail_url(node) {
                    return Some(url);
                }
            }
            map.values().find_map(|c| photo_under_key(c, key))
        }
        serde_json::Value::Array(arr) => arr.iter().find_map(|c| photo_under_key(c, key)),
        _ => None,
    }
}

/// The account header renderer, wherever it sits.
fn find_header(v: &serde_json::Value) -> Option<&serde_json::Value> {
    match v {
        serde_json::Value::Object(map) => {
            if let Some(h) = map.get("activeAccountHeaderRenderer") {
                return Some(h);
            }
            map.values().find_map(find_header)
        }
        serde_json::Value::Array(arr) => arr.iter().find_map(find_header),
        _ => None,
    }
}

/// Widest entry in any `thumbnails` list beneath this node.
///
/// Width rather than position: "last is largest" holds for most InnerTube
/// thumbnail lists but is a convention, not a guarantee, and picking a 32px
/// avatar for a profile row is a silent quality regression.
fn largest_thumbnail_url(v: &serde_json::Value) -> Option<String> {
    fn walk(v: &serde_json::Value, best: &mut Option<(u64, String)>, depth: usize) {
        if depth > 6 {
            return;
        }
        match v {
            serde_json::Value::Object(map) => {
                if let Some(list) = map.get("thumbnails").and_then(|t| t.as_array()) {
                    for (i, t) in list.iter().enumerate() {
                        let Some(url) = t.get("url").and_then(|u| u.as_str()) else {
                            continue;
                        };
                        // Fall back to index so an unsized list still resolves in
                        // list order rather than being skipped entirely.
                        let w = t
                            .get("width")
                            .and_then(|w| w.as_u64())
                            .unwrap_or(i as u64 + 1);
                        if best.as_ref().is_none_or(|(bw, _)| w > *bw) {
                            *best = Some((w, url.to_string()));
                        }
                    }
                }
                for child in map.values() {
                    walk(child, best, depth + 1);
                }
            }
            serde_json::Value::Array(arr) => {
                for child in arr {
                    walk(child, best, depth + 1);
                }
            }
            _ => {}
        }
    }
    let mut best = None;
    walk(v, &mut best, 0);
    best.map(|(_, url)| crate::services::providers::youtube::absolutize_url(&url))
}

/// Recursively pull `activeAccountHeaderRenderer.accountName` out of the account-menu
/// response (its exact action index varies).
fn find_account_name(v: &serde_json::Value) -> Option<String> {
    match v {
        serde_json::Value::Object(map) => {
            if let Some(h) = map.get("activeAccountHeaderRenderer") {
                if let Some(name) = h.pointer("/accountName/simpleText").and_then(|x| x.as_str()) {
                    return Some(name.to_string());
                }
                if let Some(runs) = h.pointer("/accountName/runs").and_then(|r| r.as_array()) {
                    let s: String = runs
                        .iter()
                        .filter_map(|r| r.get("text").and_then(|t| t.as_str()))
                        .collect();
                    if !s.is_empty() {
                        return Some(s);
                    }
                }
            }
            map.values().find_map(find_account_name)
        }
        serde_json::Value::Array(arr) => arr.iter().find_map(find_account_name),
        _ => None,
    }
}

/// Re-read the auth cookies from the (still-logged-in) YouTube profile via a hidden
/// webview — used to recover when a cached session goes stale without making the
/// user sign in again. Returns true if a SAPISID was found.
///
/// WHY THIS LOADS A REAL PAGE, and why the sign-in "expires" without it:
///
/// Google's auth set is not static. Alongside the long-lived SAPISID/APISID/SID
/// cookies it issues `__Secure-1PSIDTS` / `__Secure-3PSIDTS` — session-TIMESTAMP
/// cookies it rotates on the order of an hour. Authenticated InnerTube calls are
/// validated against the current ones, so a stored snapshot goes stale on its own
/// no matter how carefully it was persisted. When it does, YouTube does not answer
/// 401; it answers 200 with signed-out content, which is why a dead session looks
/// exactly like "you follow nobody who is live".
///
/// Only Google can mint fresh timestamps, and only in response to a request to a
/// Google origin. This used to open `about:blank`, which contacts nothing — so it
/// re-read the same expired cookies off disk and reported success. Loading a real
/// youtube.com page lets the server issue new `Set-Cookie` values into the profile
/// first, which is what actually renews the session and is what a browser sitting
/// open does for free.
#[cfg(desktop)]
pub async fn reharvest() -> bool {
    use crate::rt::WebviewWindowBuilder;
    use std::sync::atomic::{AtomicBool, Ordering};
    use std::sync::Arc;
    use tauri::{Manager, WebviewUrl};

    static HARVEST_LOCK: std::sync::LazyLock<tokio::sync::Mutex<()>> =
        std::sync::LazyLock::new(|| tokio::sync::Mutex::new(()));
    let harvest_entered_at = Instant::now();
    let _harvest_guard = HARVEST_LOCK.lock().await;

    // If another caller (e.g. `validate_session` overlapping `recover_stale_session`)
    // just finished a harvest while we waited on `HARVEST_LOCK`, reuse it instead
    // of spawning a second back-to-back hidden webview.
    if let Ok(ts) = RECOVERY_TIMESTAMPS.lock() {
        if ts.last_harvest_success.is_some_and(|t| t >= harvest_entered_at) && is_connected() {
            return true;
        }
    }

    // A re-harvest renews the session the app holds and never starts one. With
    // none stored the user signed out, and whatever the profile still holds
    // belongs to the account they signed out of.
    if !has_stored_session() {
        return false;
    }
    let Some(app) = crate::services::providers::app_handle() else {
        return false;
    };
    if let Some(existing) = app.get_webview_window(HARVEST_WINDOW_LABEL) {
        let _ = existing.destroy();
    }
    let Ok(url) = tauri::Url::parse(ORIGIN) else {
        return false;
    };

    // Snapshot the pre-harvest `__Secure-*PSIDTS` values so we wait for real
    // navigation / cookie rotation instead of exiting at 1.2s with the stale jar
    // that was already on disk before youtube.com responded on slow/VPN links.
    let before_psidts = session_cell()
        .lock()
        .ok()
        .and_then(|s| s.as_ref().map(|sess| psidts_pair(&sess.cookies)))
        .unwrap_or((None, None));
    let page_finished = Arc::new(AtomicBool::new(false));
    let page_finished_cb = Arc::clone(&page_finished);

    if WebviewWindowBuilder::new(&app, HARVEST_WINDOW_LABEL, WebviewUrl::External(url))
        .title("")
        .inner_size(1.0, 1.0)
        .visible(false)
        .focused(false)
        .skip_taskbar(true)
        .data_directory(youtube_profile_dir())
        .on_page_load(move |_window, payload| {
            if payload.event() == tauri::webview::PageLoadEvent::Finished {
                page_finished_cb.store(true, Ordering::Release);
            }
        })
        .build()
        .is_err()
    {
        return false;
    }

    let mut found = false;
    let mut finished_ticks: u32 = 0;
    let mut latest_auth_map: Option<HashMap<String, String>> = None;
    const MAX_TICKS: u32 = 34; // ~10.2s total budget on slow/VPN links.
    for tick in 0..MAX_TICKS {
        tokio::time::sleep(Duration::from_millis(300)).await;
        if !has_stored_session() {
            break;
        }
        let finished = page_finished.load(Ordering::Acquire);
        if finished {
            finished_ticks += 1;
        }
        if let Ok(map) = fetch_cookies_from_window(&app, HARVEST_WINDOW_LABEL, &[]).await {
            let has_auth = has_auth_set(&map);
            if has_auth {
                let rotated = psidts_rotated(&before_psidts, &map);
                latest_auth_map = Some(map);
                // Break immediately once YouTube rotates `__Secure-*PSIDTS`, or
                // after a short post-load grace (~900ms) for `RotateCookies`.
                if rotated || finished_ticks >= 3 {
                    break;
                }
            } else if finished_ticks >= 2 {
                // `youtube.com` finished loading and the profile has no auth set:
                // genuinely signed out, so exit fast instead of burning the 10s budget.
                latest_auth_map = None;
                break;
            }
        } else if finished_ticks >= 3 && tick >= 6 {
            break;
        }
    }

    if let Some(map) = latest_auth_map {
        let prev = stored_identity();
        let sess = YouTubeSession {
            cookies: map,
            account_name: account_name(),
            account_avatar: account_avatar(),
            complete: true,
            session_index: prev.session_index,
            delegated_session_id: prev.delegated_session_id,
            account_channel_id: account_channel_id(),
            channel_id_checked: channel_id_checked(),
            account_handle: account_handle(),
            handle_checked: handle_checked(),
        };
        // Only over a session still stored: a sign-out while this ran is
        // not undone by it.
        let kept = match session_cell().lock() {
            Ok(mut s) if s.is_some() => {
                *s = Some(sess.clone());
                true
            }
            _ => false,
        };
        if kept {
            persist(&sess);
            if !has_stored_session() {
                clear_persisted();
            }
        }
        found = kept;
    }

    if let Some(window) = app.get_webview_window(HARVEST_WINDOW_LABEL) {
        let _ = window.destroy();
    }
    if found {
        note_harvest_success();
        // Fresh cookies in hand, ask YouTube who this session now acts as. Nothing
        // else notices a channel switch: it leaves the jar untouched.
        refresh_identity().await;
    }
    found
}

#[cfg(mobile)]
pub async fn reharvest() -> bool {
    false
}

/// Cookie read for a site's jar, used everywhere except Windows.
///
/// Built on `platform::cookies` (a completion-block read on macOS; see that
/// module for the deadlock `cookies_for_url` caused there). It returns
/// HTTP-only and secure cookies, which is exactly the capability the WebView2
/// COM path was hand-rolled for. Only `http`/`https` origins answer; cookies
/// set by script under `tauri://` are not visible, which is fine because
/// every caller passes a real site origin.
#[cfg(not(windows))]
pub(crate) async fn fetch_cookies_for_origin(
    app: &crate::rt::AppHandle,
    window_label: &str,
    names: &[&str],
    origin: &str,
) -> Result<HashMap<String, String>> {
    let jar = crate::platform::cookies::cookies_for_origin(app, window_label, origin).await?;

    let mut found: HashMap<String, String> = HashMap::new();
    for cookie in jar {
        // Empty `names` means "take everything", matching the harvest callers.
        if names.is_empty() || names.iter().any(|wanted| *wanted == cookie.name) {
            found.insert(cookie.name, cookie.value);
        }
    }
    Ok(found)
}

// --- WebView2 cookie read (Windows) — mirrors twitch_auth_service ------------

#[cfg(desktop)]
async fn fetch_cookies_from_window(
    app: &crate::rt::AppHandle,
    window_label: &str,
    names: &[&str],
) -> Result<HashMap<String, String>> {
    fetch_cookies_for_origin(app, window_label, names, ORIGIN).await
}

/// Read cookies straight from a webview's cookie manager.
///
/// This sees **HttpOnly** cookies, which page script never can — which is the
/// whole reason it exists. `origin` selects whose jar to read, so other
/// platforms' sign-in windows can reuse the same path.
///
/// An empty `names` means "every cookie for that origin", which is what the
/// harvest paths pass.
///
/// # Two implementations, on purpose
///
/// Windows keeps the hand-rolled WebView2 `GetCookies` COM path below. It is
/// proven in production and Tauri's own `cookies_for_url` carries a documented
/// **deadlock** on Windows when called from a synchronous command or event
/// handler (wry#583), so there is no upside to swapping it there.
///
/// Everywhere else goes through `platform::cookies`: a completion-block read
/// of `WKHTTPCookieStore` on macOS (Tauri's `cookies_for_url` pumps a nested
/// run loop there and deadlocked the app, see that module) and
/// `Webview::cookies()` over `WebKitCookieManager` on Linux. Read-only is all
/// this needs, so the cookie-SETTER gap (tauri#11691) does not matter here.
#[cfg(windows)]
pub(crate) async fn fetch_cookies_for_origin(
    app: &crate::rt::AppHandle,
    window_label: &str,
    names: &[&str],
    origin: &str,
) -> Result<HashMap<String, String>> {
    use std::sync::Arc;
    use tauri::Manager;
    use tokio::sync::oneshot;

    let webview = app
        .get_webview_window(window_label)
        .ok_or_else(|| anyhow!("webview window '{}' unavailable", window_label))?;

    let (tx, rx) = oneshot::channel::<Result<HashMap<String, String>>>();
    let tx_slot: Arc<std::sync::Mutex<Option<oneshot::Sender<_>>>> =
        Arc::new(std::sync::Mutex::new(Some(tx)));
    let tx_for_closure = tx_slot.clone();
    let targets: Vec<String> = names.iter().map(|s| s.to_string()).collect();
    let origin_owned = origin.to_string();

    let dispatched = webview.with_webview(move |platform_webview| {
        let setup = unsafe {
            request_cookies(
                platform_webview,
                tx_for_closure.clone(),
                targets.clone(),
                origin_owned.clone(),
            )
        };
        if let Err(e) = setup {
            if let Some(sender) = tx_for_closure.lock().unwrap().take() {
                let _ = sender.send(Err(anyhow!("WebView2 GetCookies setup failed: {}", e)));
            }
        }
    });
    if let Err(e) = dispatched {
        return Err(anyhow!("with_webview: {}", e));
    }
    rx.await
        .map_err(|_| anyhow!("WebView2 cookie callback dropped"))?
}

#[cfg(windows)]
unsafe fn request_cookies(
    platform_webview: tauri::webview::PlatformWebview,
    tx_slot: std::sync::Arc<std::sync::Mutex<Option<tokio::sync::oneshot::Sender<Result<HashMap<String, String>>>>>>,
    targets: Vec<String>,
    origin: String,
) -> windows::core::Result<()> {
    use webview2_com::GetCookiesCompletedHandler;
    use webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2_2;
    use windows::core::{Interface, HSTRING};

    let controller = platform_webview.controller();
    let core = controller.CoreWebView2()?;
    let core2: ICoreWebView2_2 = core.cast()?;
    let manager = core2.CookieManager()?;
    let uri = HSTRING::from(origin.as_str());

    let handler = GetCookiesCompletedHandler::create(Box::new(move |error_code, cookie_list| {
        let result = extract_cookies(error_code, cookie_list, &targets);
        if let Some(sender) = tx_slot.lock().unwrap().take() {
            let _ = sender.send(result);
        }
        Ok(())
    }));
    manager.GetCookies(&uri, &handler)?;
    Ok(())
}

#[cfg(windows)]
fn extract_cookies(
    completion: windows::core::Result<()>,
    cookie_list: Option<webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2CookieList>,
    targets: &[String],
) -> Result<HashMap<String, String>> {
    use webview2_com::take_pwstr;
    use windows::core::PWSTR;

    completion.map_err(|e| anyhow!("GetCookies: {}", e))?;
    let list = cookie_list.ok_or_else(|| anyhow!("WebView2 returned null cookie list"))?;

    let mut count: u32 = 0;
    unsafe { list.Count(&mut count as *mut u32) }.map_err(|e| anyhow!("CookieList::Count: {}", e))?;

    let mut found: HashMap<String, String> = HashMap::new();
    for i in 0..count {
        let cookie = unsafe { list.GetValueAtIndex(i) }.map_err(|e| anyhow!("CookieList[{}]: {}", i, e))?;
        let mut name_ptr = PWSTR::null();
        unsafe { cookie.Name(&mut name_ptr as *mut PWSTR) }.map_err(|e| anyhow!("cookie.Name: {}", e))?;
        let name = take_pwstr(name_ptr);
        // Empty targets = capture every cookie (the whole browser Cookie set).
        if targets.is_empty() || targets.iter().any(|t| t == &name) {
            let mut value_ptr = PWSTR::null();
            unsafe { cookie.Value(&mut value_ptr as *mut PWSTR) }.map_err(|e| anyhow!("cookie.Value: {}", e))?;
            let value = take_pwstr(value_ptr);
            if !value.is_empty() {
                found.insert(name, value);
            }
        }
    }
    Ok(found)
}

#[cfg(test)]
mod account_photo_tests {
    use super::*;
    use serde_json::json;

    /// The shape we already handled, nested where InnerTube actually puts it.
    #[test]
    fn reads_the_canonical_account_photo() {
        let v = json!({ "actions": [ { "openPopupAction": { "popup": { "multiPageMenuRenderer": {
            "header": { "activeAccountHeaderRenderer": {
                "accountName": { "simpleText": "Brandon" },
                "accountPhoto": { "thumbnails": [
                    { "url": "https://yt3/small.jpg", "width": 48 },
                    { "url": "https://yt3/big.jpg", "width": 176 }
                ] }
            } }
        } } } } ] });
        assert_eq!(
            find_account_photo(&v).as_deref(),
            Some("https://yt3/big.jpg"),
            "should take the WIDEST thumbnail, not the first"
        );
    }

    /// Width wins over position, so an out-of-order list cannot yield a 32px avatar.
    #[test]
    fn prefers_width_over_list_order() {
        let v = json!({ "accountPhoto": { "thumbnails": [
            { "url": "https://yt3/huge.jpg", "width": 800 },
            { "url": "https://yt3/tiny.jpg", "width": 32 }
        ] } });
        assert_eq!(find_account_photo(&v).as_deref(), Some("https://yt3/huge.jpg"));
    }

    /// The point of the rewrite: a renamed key still resolves instead of leaving
    /// the account row with a name and no picture.
    #[test]
    fn falls_back_to_a_renamed_key() {
        let v = json!({ "header": { "activeAccountHeaderRenderer": {
            "accountName": { "simpleText": "Brandon" },
            "avatar": { "thumbnails": [ { "url": "https://yt3/avatar.jpg", "width": 176 } ] }
        } } });
        assert_eq!(find_account_photo(&v).as_deref(), Some("https://yt3/avatar.jpg"));
    }

    /// Unknown key entirely: the header subtree scan still finds a thumbnail.
    #[test]
    fn falls_back_to_any_thumbnail_in_the_header() {
        let v = json!({ "header": { "activeAccountHeaderRenderer": {
            "accountName": { "simpleText": "Brandon" },
            "somethingNew": { "image": { "thumbnails": [ { "url": "https://yt3/new.jpg", "width": 176 } ] } }
        } } });
        assert_eq!(find_account_photo(&v).as_deref(), Some("https://yt3/new.jpg"));
    }

    /// A list with no width fields still resolves, in list order.
    #[test]
    fn unsized_thumbnails_still_resolve() {
        let v = json!({ "accountPhoto": { "thumbnails": [
            { "url": "https://yt3/a.jpg" },
            { "url": "https://yt3/b.jpg" }
        ] } });
        assert_eq!(find_account_photo(&v).as_deref(), Some("https://yt3/b.jpg"));
    }

    #[test]
    fn no_photo_anywhere_is_none() {
        assert_eq!(find_account_photo(&json!({ "unrelated": { "x": 1 } })), None);
    }
}

#[cfg(test)]
mod identity_tests {
    use super::*;

    /// Shapes taken from real ytcfg blobs. The signed-out one was probed live on
    /// 2026-09-18: note that `DATASYNC_ID` is present even there, with the right
    /// half of its `<delegated>||<primary>` split empty.
    const SIGNED_OUT: &str = r#"{"DATASYNC_ID":"V5c2f44d1||","LOGGED_IN":false,"INNERTUBE_CONTEXT_CLIENT_VERSION":"2.20260918.00.00"}"#;
    const PRIMARY: &str = r#"{"LOGGED_IN":true,"SESSION_INDEX":"0","DATASYNC_ID":"||117440512345"}"#;
    const BRAND: &str = r#"{"LOGGED_IN":true,"SESSION_INDEX":"0","DELEGATED_SESSION_ID":"117440512999","DATASYNC_ID":"117440512999||117440512345"}"#;
    const SECOND_ACCOUNT: &str = r#"{"LOGGED_IN":true,"SESSION_INDEX":"2","DATASYNC_ID":"||117440599999"}"#;

    /// The failure that shipped: nothing read the delegated id, so every call went
    /// out as the Google account's own primary channel.
    #[test]
    fn a_brand_channel_is_read_off_the_page() {
        let id = identity_from_html(BRAND).expect("a signed-in page has an identity");
        assert_eq!(id.delegated_session_id.as_deref(), Some("117440512999"));
        assert_eq!(id.session_index.as_deref(), Some("0"));
    }

    #[test]
    fn the_primary_channel_has_no_delegated_id() {
        let id = identity_from_html(PRIMARY).expect("a signed-in page has an identity");
        assert_eq!(id.delegated_session_id, None, "primary is the ABSENCE of one");
        assert_eq!(id.effective(), ("0", ""));
    }

    /// A multi-login profile: the header used to be hardcoded "0", which pinned
    /// every request to the first account no matter which one was chosen.
    #[test]
    fn a_second_google_account_keeps_its_index() {
        let id = identity_from_html(SECOND_ACCOUNT).expect("signed in");
        assert_eq!(id.effective(), ("2", ""));
    }

    /// A stale cookie set answers 200 with a signed-out page. Believing it would
    /// wipe a correct stored identity and silently demote the user to their
    /// primary channel, which is the exact bug this all exists to fix.
    #[test]
    fn a_signed_out_page_is_refused_rather_than_parsed() {
        assert!(identity_from_html(SIGNED_OUT).is_none());
    }

    /// An install that predates any of this stores None/None. A user sitting on
    /// their primary channel probes as Some("0")/None. Those are the same
    /// identity, and calling it a switch would make every existing install
    /// re-import its follow list once for nothing.
    #[test]
    fn an_unprobed_session_does_not_look_like_a_switch() {
        let never_probed = Identity::default();
        let probed_primary = identity_from_html(PRIMARY).unwrap();
        assert_ne!(
            never_probed, probed_primary,
            "the raw Options genuinely differ"
        );
        assert_eq!(
            never_probed.effective(),
            probed_primary.effective(),
            "but the identity they describe is the same one"
        );
    }

    /// The case that has to survive normalisation: a real switch.
    #[test]
    fn switching_to_a_brand_channel_is_a_change() {
        let from = identity_from_html(PRIMARY).unwrap();
        let to = identity_from_html(BRAND).unwrap();
        assert_ne!(from.effective(), to.effective());
    }

    /// Absent and empty-string mean the same thing, and neither may become an
    /// `X-Goog-PageId: ` header: the value is omitted, not blanked.
    #[test]
    fn an_empty_delegated_id_reads_as_absent() {
        let empty = r#"{"LOGGED_IN":true,"SESSION_INDEX":"0","DELEGATED_SESSION_ID":""}"#;
        let id = identity_from_html(empty).expect("signed in");
        assert_eq!(id.delegated_session_id, None);
    }
}

#[cfg(test)]
mod channel_id_tests {
    use super::*;
    use serde_json::json;

    // The two shapes below mirror real account-menu captures: the desktop client
    // hangs the channel off the header's `manageAccountTitle`, the music client
    // puts it on a "Your channel" row in the sections list. The ids are
    // placeholders of the right length and alphabet.
    const CHANNEL: &str = "UCaaaaaaaaaaaaaaaaaaaaaa";
    const OTHER: &str = "UCbbbbbbbbbbbbbbbbbbbbbb";

    fn wrap(header: serde_json::Value, sections: serde_json::Value) -> serde_json::Value {
        json!({ "actions": [{ "openPopupAction": { "popup": { "multiPageMenuRenderer": {
            "header": header, "sections": sections
        }}}}]})
    }

    #[test]
    fn desktop_menu_reads_the_header() {
        let v = wrap(
            json!({ "activeAccountHeaderRenderer": {
                "accountName": { "simpleText": "Winters" },
                "manageAccountTitle": { "runs": [{ "text": "Your channel",
                    "navigationEndpoint": { "browseEndpoint": { "browseId": CHANNEL } } }] }
            }}),
            json!([]),
        );
        assert_eq!(
            find_account_channel_id(&v),
            Some((CHANNEL.to_string(), "header.manageAccountTitle"))
        );
    }

    #[test]
    fn music_menu_reads_the_sections() {
        let v = wrap(
            json!({ "activeAccountHeaderRenderer": { "accountName": { "runs": [{ "text": "x" }] } } }),
            json!([{ "multiPageMenuSectionRenderer": { "items": [
                { "compactLinkRenderer": {
                    "title": { "runs": [{ "text": "Your channel" }] },
                    "navigationEndpoint": { "browseEndpoint": { "browseId": CHANNEL } } } }
            ]}}]),
        );
        assert_eq!(
            find_account_channel_id(&v),
            Some((CHANNEL.to_string(), "sections.compactLinkRenderer"))
        );
    }

    #[test]
    fn the_declared_channel_endpoint_is_honoured() {
        let v = wrap(
            json!({ "activeAccountHeaderRenderer": {
                "channelEndpoint": { "browseEndpoint": { "browseId": CHANNEL } }
            }}),
            json!([]),
        );
        assert_eq!(
            find_account_channel_id(&v),
            Some((CHANNEL.to_string(), "header.channelEndpoint"))
        );
    }

    #[test]
    fn a_channel_shaped_string_in_tracking_data_is_not_a_channel() {
        // The trap a loose regex falls into: a real capture carries a 24-char
        // string starting "UC" inside base64 click-tracking data. It sits under no
        // browseEndpoint, so it must never be taken for the account's channel.
        let v = wrap(
            json!({ "activeAccountHeaderRenderer": {
                "trackingParams": "CCoQp0wYUCITCOjLk8rQgpcDFZF2TAgdAAAsug==",
                "clickTrackingParams": "UCITCOjLk8rQgpcDFZF2TAgd",
                "manageAccountTitle": { "runs": [{ "text": "Manage your Google Account",
                    "navigationEndpoint": { "urlEndpoint": { "url": "https://myaccount.google.com" } } }] }
            }}),
            json!([]),
        );
        assert_eq!(find_account_channel_id(&v), None);
    }

    #[test]
    fn the_settings_browse_id_is_not_a_channel() {
        // The one browseId a signed-out menu carries. Wrong shape, so ignored.
        let v = wrap(
            json!({}),
            json!([{ "multiPageMenuSectionRenderer": { "items": [
                { "compactLinkRenderer": {
                    "navigationEndpoint": { "browseEndpoint": { "browseId": "SPaccount_overview" } } } }
            ]}}]),
        );
        assert_eq!(find_account_channel_id(&v), None);
    }

    #[test]
    fn an_account_with_no_channel_has_none() {
        // A Google account that never made a channel is offered one instead. That
        // is a real, ordinary state and has to read as "none", not as an error.
        let v = wrap(
            json!({ "activeAccountHeaderRenderer": {
                "manageAccountTitle": { "runs": [{ "text": "Create a channel",
                    "navigationEndpoint": { "channelCreationFormEndpoint": {} } }] }
            }}),
            json!([]),
        );
        assert_eq!(find_account_channel_id(&v), None);
    }

    #[test]
    fn the_header_wins_over_a_later_channel_in_the_sections() {
        // Preference order is the whole point of the chain: when both exist the
        // header is the active account's, so a stray id elsewhere cannot win.
        let v = wrap(
            json!({ "activeAccountHeaderRenderer": {
                "manageAccountTitle": { "runs": [{
                    "navigationEndpoint": { "browseEndpoint": { "browseId": CHANNEL } } }] }
            }}),
            json!([{ "multiPageMenuSectionRenderer": { "items": [
                { "compactLinkRenderer": {
                    "navigationEndpoint": { "browseEndpoint": { "browseId": OTHER } } } }
            ]}}]),
        );
        assert_eq!(find_account_channel_id(&v).map(|(id, _)| id), Some(CHANNEL.to_string()));
    }

    #[test]
    fn handle_reads_both_text_shapes() {
        let simple = wrap(
            json!({ "activeAccountHeaderRenderer": { "channelHandle": { "simpleText": "@winters" } } }),
            json!([]),
        );
        let runs = wrap(
            json!({ "activeAccountHeaderRenderer": { "channelHandle": { "runs": [{ "text": " @winters " }] } } }),
            json!([]),
        );
        assert_eq!(find_account_handle(&simple).as_deref(), Some("@winters"));
        assert_eq!(find_account_handle(&runs).as_deref(), Some("@winters"));
    }

    #[test]
    fn a_signed_out_menu_records_no_handle() {
        let mut sess = YouTubeSession::default();
        let signed_out = wrap(json!({}), json!([]));
        assert!(!note_handle(&mut sess, &signed_out));
        assert!(!sess.handle_checked);
        let signed_in = wrap(
            json!({ "activeAccountHeaderRenderer": {
                "accountName": { "simpleText": "Brandon" },
                "channelHandle": { "simpleText": "@winters" } } }),
            json!([]),
        );
        assert!(note_handle(&mut sess, &signed_in));
        assert!(sess.handle_checked);
        assert_eq!(sess.account_handle.as_deref(), Some("@winters"));
        // Once per session.
        assert!(!note_handle(&mut sess, &signed_in));
    }

    #[test]
    fn a_channel_switch_forgets_the_handle_too() {
        let mut sess = YouTubeSession {
            account_name: Some("A".into()),
            account_channel_id: Some("UCx".into()),
            channel_id_checked: true,
            account_handle: Some("@a".into()),
            handle_checked: true,
            ..Default::default()
        };
        reset_channel_fields(&mut sess);
        assert!(sess.account_name.is_none() && sess.account_channel_id.is_none());
        assert!(!sess.channel_id_checked && !sess.handle_checked && sess.account_handle.is_none());
    }

    #[test]
    fn channel_id_shape_is_strict() {
        assert!(is_channel_id(CHANNEL));
        assert!(is_channel_id("UC_-aZ09aaaaaaaaaaaaaaaa"));
        assert!(!is_channel_id("UCaaaa")); // too short
        assert!(!is_channel_id("XXaaaaaaaaaaaaaaaaaaaaaa")); // wrong prefix
        assert!(!is_channel_id("UCaaaaaaaaaaaaaaaaaaaaa=")); // base64 padding
        assert!(!is_channel_id("UCaaaaaaaaaaaaaaaaaaaa/a")); // base64 slash
    }
}

#[cfg(test)]
mod sign_in_tests {
    use super::*;

    fn jar(pairs: &[(&str, &str)]) -> HashMap<String, String> {
        pairs
            .iter()
            .map(|(k, v)| (k.to_string(), v.to_string()))
            .collect()
    }

    #[test]
    fn a_session_is_the_full_auth_set() {
        assert!(
            !has_auth_set(&jar(&[("VISITOR_INFO1_LIVE", "v"), ("YSC", "y")])),
            "a signed-out browser has cookies too"
        );
        assert!(
            !has_auth_set(&jar(&[("SAPISID", "s")])),
            "APISID too, or every request 401s"
        );
        assert!(
            !has_auth_set(&jar(&[("SAPISID", ""), ("APISID", "a")])),
            "an empty value is no session"
        );
        assert!(has_auth_set(&jar(&[("SAPISID", "s"), ("APISID", "a")])));
        assert!(
            has_auth_set(&jar(&[("__Secure-3PAPISID", "s"), ("APISID", "a")])),
            "the secure twin identifies a session as well"
        );
    }

    #[test]
    fn a_signed_out_accounts_session_is_never_taken_for_a_new_sign_in() {
        let old = jar(&[("SAPISID", "old"), ("APISID", "a")]);
        assert!(!is_new_session(&old, Some("old")), "the leftover session");
        assert!(is_new_session(&old, None), "a clean profile takes any session");
        let new = jar(&[("SAPISID", "new"), ("APISID", "b")]);
        assert!(is_new_session(&new, Some("old")), "signing in replaced it");
        assert!(
            !is_new_session(&jar(&[("SAPISID", "new")]), Some("old")),
            "not until the full set lands"
        );
        let twin = jar(&[("__Secure-3PAPISID", "old"), ("APISID", "a")]);
        assert!(
            !is_new_session(&twin, Some("old")),
            "the leftover is known by its secure twin too"
        );
    }

    #[test]
    fn authorization_header_emits_all_present_sapisid_schemes() {
        let ts = 1_700_000_000;
        let full = jar(&[
            ("SAPISID", "base-token"),
            ("__Secure-1PAPISID", "p1-token"),
            ("__Secure-3PAPISID", "p3-token"),
        ]);
        let header = authorization_header(&full, ts).expect("auth header");
        let parts: Vec<&str> = header.split(' ').collect();
        assert_eq!(parts.len(), 6, "expected 3 scheme/value pairs: {header}");
        assert_eq!(parts[0], "SAPISIDHASH");
        assert!(parts[1].starts_with(&format!("{ts}_")));
        assert_eq!(parts[2], "SAPISID1PHASH");
        assert!(parts[3].starts_with(&format!("{ts}_")));
        assert_eq!(parts[4], "SAPISID3PHASH");
        assert!(parts[5].starts_with(&format!("{ts}_")));
        assert_ne!(parts[1], parts[3]);
        assert_ne!(parts[3], parts[5]);

        let secure_only = jar(&[("__Secure-3PAPISID", "p3-only")]);
        let h2 = authorization_header(&secure_only, ts).expect("secure-only auth header");
        assert!(h2.contains("SAPISIDHASH "));
        assert!(!h2.contains("SAPISID1PHASH"));
        assert!(h2.contains("SAPISID3PHASH "));

        assert!(authorization_header(&jar(&[("APISID", "a")]), ts).is_none());
    }

    #[test]
    fn cookie_header_has_no_trailing_semicolon() {
        let single = jar(&[("SAPISID", "abc")]);
        assert_eq!(cookie_header(&single), "SAPISID=abc");

        let multi = jar(&[("SAPISID", "abc"), ("APISID", "def")]);
        let rendered = cookie_header(&multi);
        assert!(!rendered.ends_with(';'), "cookie header must not end with `;`: {rendered}");
        assert!(rendered.contains("; "), "pairs must be separated by `; `: {rendered}");
    }

    #[test]
    fn psidts_rotation_detects_cookie_refresh() {
        let old = jar(&[
            ("SAPISID", "s"),
            ("__Secure-1PSIDTS", "old-1"),
            ("__Secure-3PSIDTS", "old-3"),
        ]);
        let before = psidts_pair(&old);
        assert!(!psidts_rotated(&before, &old), "unchanged jar is not rotated");

        let rotated_1 = jar(&[
            ("SAPISID", "s"),
            ("__Secure-1PSIDTS", "new-1"),
            ("__Secure-3PSIDTS", "old-3"),
        ]);
        assert!(psidts_rotated(&before, &rotated_1));

        let absent_before = psidts_pair(&jar(&[("SAPISID", "s")]));
        assert!(psidts_rotated(&absent_before, &old));
        assert!(!psidts_rotated(&absent_before, &jar(&[("SAPISID", "s")])));
    }
}
