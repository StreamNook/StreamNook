// This module now uses IRC for chat instead of EventSub
// Simply re-exports the IrcService as ChatService for backwards compatibility

use crate::models::settings::AppState;
use crate::services::account_store::AccountStore;
use crate::services::chat_send_limiter::{self, Ticket, ENGINE_SEND_TIMEOUT};
use crate::services::i18n::{t, t_args};
use crate::services::irc_service::IrcService;
use crate::services::twitch_service::{HelixSendRefused, TwitchService};
use anyhow::Result;
use sn_i18n::FluentValue;
use std::future::Future;
use std::sync::LazyLock;
use std::time::{Duration, Instant};

/// Where an automation's chat message goes.
pub(crate) const HELIX_CHAT_URL: &str = "https://api.twitch.tv/helix/chat/messages";
/// The automation HTTP client's connect timeout: a stall before the request
/// leaves reports `is_connect`, so it reads as "nothing left the device".
pub const ENGINE_CONNECT_TIMEOUT: Duration = Duration::from_secs(3);

/// The automation HTTP client: a connect timeout and a total timeout, no
/// redirects. Production passes (3 s, 5 s); tests pass shorter ones.
pub(crate) fn engine_client(connect: Duration, total: Duration) -> reqwest::Client {
    reqwest::Client::builder()
        .connect_timeout(connect)
        .timeout(total)
        .redirect(reqwest::redirect::Policy::none())
        .build()
        .expect("Failed to build the automation HTTP client")
}

static ENGINE_CLIENT: LazyLock<reqwest::Client> = LazyLock::new(|| engine_client(ENGINE_CONNECT_TIMEOUT, ENGINE_SEND_TIMEOUT));

/// How an automation's send went, read from Twitch's answer: `Refused` only
/// when nothing posted, `Unknown` whenever it may have.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum SendOutcome {
    Sent { message_id: Option<String> },
    Refused(String),
    Unknown,
}

/// The words a Helix 401 refusal starts with (Twitch refused the token
/// itself). The engine tells it from every other refusal with
/// [`is_unauthorized`].
pub const UNAUTHORIZED: &str = "Twitch rejected the sign-in";

/// Whether a `SendOutcome::Refused` reason is a Helix 401.
pub fn is_unauthorized(reason: &str) -> bool {
    reason.starts_with(UNAUTHORIZED) || reason == t("rs-chat-service-unauthorized-401")
}

/// A failed `send_message`. Its text is the cause's, as callers always saw
/// it; `may_have_left` says whether the message may have reached Twitch.
#[derive(Debug)]
pub struct SendError {
    pub source: anyhow::Error,
    pub may_have_left: bool,
}

impl SendError {
    fn before(source: anyhow::Error) -> SendError {
        SendError { source, may_have_left: false }
    }
}

impl std::fmt::Display for SendError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "{}", self.source)
    }
}

impl std::error::Error for SendError {
    fn source(&self) -> Option<&(dyn std::error::Error + 'static)> {
        self.source.source()
    }
}

/// How far the Helix half of a send got.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) enum HelixStage {
    /// No Helix attempt (a `/`-line goes straight to IRC).
    NotTried,
    /// The token could not be had (a refresh timeout included).
    NoToken,
    /// The request never left: a connect or request-builder error.
    BeforeLeft,
    /// Twitch answered with this status, 400 to 499: it posted nothing. A 3xx
    /// is never one (the engine client follows no redirect, so it may have
    /// posted): it reads `AfterLeft`.
    Refused(u16),
    /// The request may have reached Twitch.
    AfterLeft,
}

/// How far the IRC half of a send got.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) enum IrcStage {
    /// It failed before writing the line (no connection, a failed re-JOIN).
    BeforeSendLine,
    /// Writing the line failed; part of it may have gone out.
    SendLineReached,
}

/// The Helix stage a failed Helix send reached.
pub(crate) fn helix_stage(e: &anyhow::Error) -> HelixStage {
    for cause in e.chain() {
        if let Some(refused) = cause.downcast_ref::<HelixSendRefused>() {
            return if (400..500).contains(&refused.status) { HelixStage::Refused(refused.status) } else { HelixStage::AfterLeft };
        }
        if let Some(sent) = cause.downcast_ref::<reqwest::Error>() {
            return if sent.is_connect() || sent.is_builder() { HelixStage::BeforeLeft } else { HelixStage::AfterLeft };
        }
    }
    HelixStage::AfterLeft
}

/// The IRC stage a failed IRC send reached: an I/O error anywhere in its
/// chain came from writing the line.
pub(crate) fn irc_stage(e: &anyhow::Error) -> IrcStage {
    if e.chain().any(|cause| cause.downcast_ref::<std::io::Error>().is_some()) {
        IrcStage::SendLineReached
    } else {
        IrcStage::BeforeSendLine
    }
}

/// Whether a send that failed on both halves may have reached Twitch.
pub(crate) fn may_have_left(helix: HelixStage, irc: IrcStage) -> bool {
    irc == IrcStage::SendLineReached || helix == HelixStage::AfterLeft
}

/// Whether a linked account's send may have posted, so its limiter counts
/// it: sent, an unreadable 2xx (read as not sent without a reason), a 5xx,
/// or any error after the request left.
pub(crate) fn alt_send_may_have_posted(result: &anyhow::Result<SendResult>) -> bool {
    match result {
        Ok(result) => result.is_sent || result.drop_reason.as_deref().is_none_or(|r| r.trim().is_empty()),
        Err(e) => helix_stage(e) == HelixStage::AfterLeft,
    }
}

/// Whether a refusal locks the main account's message box behind a warning.
/// Only the main account's: a warned linked account never flags it.
pub(crate) fn warns_primary(is_primary: bool, drop_reason: Option<&str>) -> bool {
    is_primary && crate::services::chat_warning::is_warned_refusal(None, drop_reason)
}

/// How the main account's Helix try went.
pub(crate) enum HelixTry {
    /// Twitch answered, including its reason and remaining slow-mode wait on a drop.
    Answered(SendResult),
    /// Fall to IRC; the stage the Helix try reached.
    FallBack(HelixStage),
    /// Twitch's transient "please try again later" drop, with its reason: it
    /// posted nothing, so one paced IRC try follows.
    Transient(Option<String>),
    /// The request may have posted (a 5xx, a lost or unreadable answer): it
    /// is never sent again.
    Unconfirmed(anyhow::Error),
}

/// Whether a Helix `is_sent: false` `drop_reason` is Twitch's transient
/// internal failure ("Your message could not be sent, please try again later.")
/// rather than a room or moderation policy refusal (AutoMod, ban, slow mode,
/// duplicate, etc.). Twitch explicitly confirmed `is_sent: false`, so one more
/// try cannot double-post.
pub(crate) fn is_transient_helix_drop(drop_reason: Option<&str>) -> bool {
    let Some(raw) = drop_reason else { return false };
    let lower = raw.trim().to_ascii_lowercase();
    matches!(
        lower.as_str(),
        "internal_error" | "service_unavailable" | "timeout" | "unknown"
    ) || lower.contains("could not be sent, please try again later")
        || lower.contains("could not be sent. please try again later")
}

/// The main account's one Helix try, and when it started. Twitch's transient
/// drop reads `Transient` (never a second Helix try); a request that may have
/// posted reads `Unconfirmed`; a send that never reached Twitch, or that
/// Twitch refused with a 4xx, falls to IRC. Real policy refusals (AutoMod,
/// slow mode, duplicate, ban) are answered with their reason.
pub(crate) async fn try_primary_helix_resilient<T, TF, S, SF>(token: T, send: S) -> (HelixTry, Instant)
where
    T: FnOnce() -> TF,
    TF: Future<Output = anyhow::Result<String>>,
    S: FnOnce(String) -> SF,
    SF: Future<Output = anyhow::Result<SendResult>>,
{
    let token = match token().await {
        Ok(token) => token,
        Err(e) => {
            log::warn!("[Chat] No token for the Helix send ({}); falling back to IRC", e);
            return (HelixTry::FallBack(HelixStage::NoToken), Instant::now());
        }
    };
    let at = Instant::now();
    let attempt = match send(token).await {
        Ok(result) if result.transient_drop() => {
            log::warn!(
                "[Chat] Helix transient drop ({}); one paced IRC try follows",
                result.drop_reason.as_deref().unwrap_or("")
            );
            HelixTry::Transient(result.drop_reason)
        }
        Ok(result) if result.unreadable() => {
            log::warn!("[Chat] Helix answer could not be read; the message may have posted");
            HelixTry::Unconfirmed(anyhow::anyhow!("Twitch's answer to the message could not be read"))
        }
        Ok(result) => HelixTry::Answered(result),
        Err(e) => match helix_stage(&e) {
            HelixStage::AfterLeft => {
                log::warn!("[Chat] Helix send failed after it left ({}); the message may have posted", e);
                HelixTry::Unconfirmed(e)
            }
            stage => {
                log::warn!("[Chat] Helix send failed ({}); falling back to IRC", e);
                HelixTry::FallBack(stage)
            }
        },
    };
    (attempt, at)
}

/// How long the one IRC try after Helix waits: the larger of what is left of
/// the sender's role spacing since the Helix attempt at `helix_at` and the
/// limiter's `slot`.
pub(crate) fn irc_fallback_wait(helix_at: Instant, role_spacing: Duration, slot: Duration, now: Instant) -> Duration {
    role_spacing.saturating_sub(now.saturating_duration_since(helix_at)).max(slot)
}

/// Whether the IRC try after this Helix stage is paced: Twitch's transient
/// drop (read as `Refused(200)`) and a 429.
pub(crate) fn paces_irc(helix: HelixStage) -> bool {
    matches!(helix, HelixStage::Refused(200) | HelixStage::Refused(429))
}

/// The words the send log uses for why a line went over IRC.
fn irc_reason(helix: HelixStage) -> String {
    match helix {
        HelixStage::NotTried => "not-tried".into(),
        HelixStage::NoToken => "no-token".into(),
        HelixStage::BeforeLeft => "not-reached".into(),
        HelixStage::Refused(200) => "transient".into(),
        HelixStage::Refused(status) => format!("http-{status}"),
        HelixStage::AfterLeft => "after-left".into(),
    }
}

/// A linked account's Helix send (tests pass a fake). It has no IRC of its
/// own, so Twitch's transient drop gets exactly one more Helix try, once the
/// account's `role_spacing` has passed since the first; nothing else is
/// retried.
pub(crate) async fn send_linked_via<S, SF>(role_spacing: Duration, mut send: S) -> anyhow::Result<SendResult>
where
    S: FnMut() -> SF,
    SF: Future<Output = anyhow::Result<SendResult>>,
{
    let at = Instant::now();
    let first = send().await;
    if !first.as_ref().is_ok_and(SendResult::transient_drop) {
        return first;
    }
    log::warn!(
        "[Chat] Linked account Helix transient drop ({}); one more try after its spacing",
        first.as_ref().ok().and_then(|r| r.drop_reason.as_deref()).unwrap_or("")
    );
    let wait = irc_fallback_wait(at, role_spacing, Duration::ZERO, Instant::now());
    if !wait.is_zero() {
        tokio::time::sleep(wait).await;
    }
    send().await
}

/// A linked account's send as its caller sees it: a send that may have posted
/// (a lost or 5xx answer, an unreadable 2xx) is `SendError { may_have_left:
/// true }`; any other failure is a drop with its cause, since the main
/// account's IRC would send it from the wrong account.
pub(crate) fn linked_outcome(result: anyhow::Result<SendResult>) -> std::result::Result<SendResult, SendError> {
    match result {
        Ok(reply) if reply.unreadable() => Err(SendError {
            source: anyhow::anyhow!("Twitch's answer to the message could not be read"),
            may_have_left: true,
        }),
        Ok(reply) => Ok(reply),
        Err(e) if helix_stage(&e) == HelixStage::AfterLeft => {
            log::warn!("[Chat] send from a linked account failed after it left ({}); the message may have posted", e);
            Err(SendError { source: e, may_have_left: true })
        }
        Err(e) => {
            log::warn!("[Chat] send from a linked account failed: {}", e);
            Ok(SendResult::dropped(Some(t_args(
                "rs-chat-service-linked-failed",
                &[("error", FluentValue::from(e.to_string()))],
            ))))
        }
    }
}

/// One line per typed line: the channel, the path it took and Twitch's code
/// or reason. Never the message text.
fn log_send(channel: Option<&str>, path: &str, code: Option<&str>) {
    log::info!("[Chat] send channel={} path={} code={}", channel.unwrap_or("-"), path, code.unwrap_or("-"));
}

/// The main account's send over a given Helix send and IRC send (tests pass
/// fakes). One Helix try when `try_helix`; an answer returns as it is; a send
/// that may have posted returns `SendError { may_have_left: true }` and is
/// never sent again; anything else gets exactly one IRC try, paced by
/// [`irc_fallback_wait`] after a transient drop or a 429, and counted by the
/// limiter once it went out. A limiter refusal of that try is a drop.
pub(crate) async fn send_primary_via<T, TF, H, HF, I, IF>(
    channel: Option<&str>,
    message: &str,
    try_helix: bool,
    token: T,
    helix_send: H,
    irc_send: I,
) -> std::result::Result<SendResult, SendError>
where
    T: FnOnce() -> TF,
    TF: Future<Output = anyhow::Result<String>>,
    H: FnOnce(String) -> HF,
    HF: Future<Output = anyhow::Result<SendResult>>,
    I: FnOnce() -> IF,
    IF: Future<Output = anyhow::Result<()>>,
{
    let mut helix = HelixStage::NotTried;
    let mut transient_drop_reason: Option<String> = None;
    let mut helix_at: Option<Instant> = None;
    if try_helix {
        let (attempt, at) = try_primary_helix_resilient(token, helix_send).await;
        match attempt {
            HelixTry::Answered(result) => {
                if let Some(ch) = channel {
                    if result.is_sent {
                        chat_send_limiter::record_sent(ch, message);
                    } else if !result.held && crate::services::chat_warning::is_warned_refusal(None, result.drop_reason.as_deref()) {
                        let (ch, text) = (ch.to_string(), result.drop_reason.clone());
                        tokio::spawn(async move {
                            crate::services::chat_warning::on_refusal(&ch, None, text.as_deref()).await;
                        });
                    }
                }
                if result.is_sent {
                    log_send(channel, "helix", None);
                } else if result.held {
                    log_send(channel, "helix-held", Some("automod_held"));
                } else {
                    log_send(channel, "helix-dropped", result.drop_reason.as_deref());
                }
                return Ok(result);
            }
            HelixTry::Unconfirmed(e) => {
                log_send(channel, "unconfirmed", Some("helix"));
                return Err(SendError { source: e, may_have_left: true });
            }
            HelixTry::Transient(reason) => {
                helix = HelixStage::Refused(200);
                transient_drop_reason = reason;
                helix_at = Some(at);
            }
            HelixTry::FallBack(stage) => {
                helix = stage;
                helix_at = Some(at);
            }
        }
    }

    let reason = irc_reason(helix);
    if let Some(at) = helix_at.filter(|_| paces_irc(helix)) {
        let (role_spacing, slot) = match channel {
            Some(ch) => match chat_send_limiter::reserve_fallback(ch, message) {
                Ok(slot) => (Duration::from_millis(chat_send_limiter::budget(ch).spacing_ms), slot),
                Err(refusal) => {
                    let code = format!("{refusal:?}");
                    log_send(channel, &format!("irc-fallback {reason} refused"), Some(&code));
                    return Ok(SendResult::dropped(Some(refusal.text())));
                }
            },
            None => (chat_send_limiter::VIEWER_SPACING, Duration::ZERO),
        };
        let wait = irc_fallback_wait(at, role_spacing, slot, Instant::now());
        if !wait.is_zero() {
            tokio::time::sleep(wait).await;
        }
    }

    // No id over IRC, so the optimistic copy keeps its local id and relies on
    // echo matching.
    if let Err(e) = irc_send().await {
        let may_have_left = may_have_left(helix, irc_stage(&e));
        if may_have_left {
            log_send(channel, "unconfirmed", Some(&format!("irc-fallback {reason}")));
            return Err(SendError { source: e, may_have_left });
        }
        if let Some(drop_reason) = transient_drop_reason {
            log_send(channel, &format!("irc-fallback {reason} failed"), Some(&drop_reason));
            return Ok(SendResult::dropped(Some(drop_reason)));
        }
        log_send(channel, &format!("irc-fallback {reason} failed"), None);
        return Err(SendError { source: e, may_have_left });
    }
    if let Some(ch) = channel {
        chat_send_limiter::record_sent(ch, message);
    }
    log_send(channel, &format!("irc-fallback {reason}"), None);
    Ok(SendResult::sent(None))
}

/// The main account's single-attempt Helix try (kept for unit-test coverage of
/// the base token/stage mapping).
#[cfg(test)]
pub(crate) async fn try_primary_helix<T, TF, S, SF>(token: T, send: S) -> HelixTry
where
    T: FnOnce() -> TF,
    TF: Future<Output = anyhow::Result<String>>,
    S: FnOnce(String) -> SF,
    SF: Future<Output = anyhow::Result<SendResult>>,
{
    let token = match token().await {
        Ok(token) => token,
        Err(e) => {
            log::warn!("[Chat] No token for the Helix send ({}); falling back to IRC", e);
            return HelixTry::FallBack(HelixStage::NoToken);
        }
    };
    match send(token).await {
        Ok(result) => HelixTry::Answered(result),
        Err(e) => {
            log::warn!("[Chat] Helix send failed ({}); falling back to IRC", e);
            HelixTry::FallBack(helix_stage(&e))
        }
    }
}

/// Twitch's answer to an automation's send, read without defaults: only an
/// explicit `data[0].is_sent` decides Sent or Refused. The flag is true for a
/// refusal Twitch gave in a 2xx body with its own reason.
async fn read_engine_answer(response: reqwest::Response, channel: &str, sender_id: &str) -> (SendOutcome, bool) {
    let status = response.status();
    // A 5xx or a 3xx (never followed) may have posted: Unknown, the claim stays.
    if status.is_server_error() || status.is_redirection() {
        return (SendOutcome::Unknown, false);
    }
    if status.as_u16() == 401 {
        return (SendOutcome::Refused(t("rs-chat-service-unauthorized-401")), false);
    }
    if !status.is_success() {
        let body = response.text().await.unwrap_or_default();
        let reason = crate::services::twitch_service::helix_refusal_text(status.as_u16(), &body);
        return (SendOutcome::Refused(reason), false);
    }
    let Ok(bytes) = response.bytes().await else { return (SendOutcome::Unknown, false) };
    let Ok(json) = serde_json::from_slice::<serde_json::Value>(&bytes) else {
        return (SendOutcome::Unknown, false);
    };
    match json.pointer("/data/0/is_sent").and_then(serde_json::Value::as_bool) {
        Some(true) => {
            let message_id = json
                .pointer("/data/0/message_id")
                .and_then(|v| v.as_str())
                .filter(|id| !id.is_empty())
                .map(str::to_string);
            (SendOutcome::Sent { message_id }, false)
        }
        Some(false) => {
            let code = json.pointer("/data/0/drop_reason/code").and_then(serde_json::Value::as_str);
            let held = crate::services::twitch_service::is_automod_hold(code);
            if let Some(drop) = json.pointer("/data/0/drop_reason").filter(|_| !held) {
                crate::services::chat_restriction::on_refusal(
                    channel, sender_id, drop["code"].as_str().unwrap_or_default(), drop["message"].as_str().unwrap_or_default(),
                );
            }
            let reason = json
                .pointer("/data/0/drop_reason/message")
                .or_else(|| json.pointer("/data/0/drop_reason/code"))
                .and_then(|v| v.as_str())
                .filter(|r| !r.trim().is_empty())
                .map(str::to_string)
                .unwrap_or_else(|| t("rs-chat-service-not-accepted"));
            (SendOutcome::Refused(reason), !held)
        }
        None => (SendOutcome::Unknown, false),
    }
}

/// The automation send door over a given client and address (tests use a
/// local fake). Marks the ticket sending right before the request, records
/// it on Sent or Unknown and cancels it on Refused. No retry, no IRC.
pub(crate) async fn send_helix_only_via(
    client: &reqwest::Client,
    url: &str,
    ticket: &mut Ticket,
    token: &str,
    text: &str,
    parent: Option<&str>,
    login: &str,
    room_id: &str,
    send_as: &str,
) -> SendOutcome {
    if token.trim().is_empty() {
        chat_send_limiter::cancel_booking(ticket);
        return SendOutcome::Refused(t("rs-chat-service-sign-in-to-send"));
    }
    if let Some(reason) = crate::services::chat_restriction::refusal(login, send_as) {
        chat_send_limiter::cancel_booking(ticket);
        return SendOutcome::Refused(reason.to_string());
    }
    let mut body = serde_json::json!({ "broadcaster_id": room_id, "sender_id": send_as, "message": text });
    if let Some(parent) = parent.filter(|id| !id.starts_with("local-")) {
        body["reply_parent_message_id"] = serde_json::Value::String(parent.to_string());
    }
    let request = client
        .post(url)
        .bearer_auth(token)
        .header("Client-Id", env!("TWITCH_APP_CLIENT_ID"))
        .json(&body);
    chat_send_limiter::mark_sending(ticket);
    let (outcome, twitch_reason) = match request.send().await {
        Err(e) if e.is_connect() || e.is_builder() => (
            SendOutcome::Refused(t_args(
                "rs-chat-service-unreachable",
                &[("error", FluentValue::from(e.to_string()))],
            )),
            false,
        ),
        Err(_) => (SendOutcome::Unknown, false),
        Ok(response) => read_engine_answer(response, login, send_as).await,
    };
    match &outcome {
        SendOutcome::Refused(reason) => {
            chat_send_limiter::cancel_booking(ticket);
            if twitch_reason && warns_primary(ticket.account().is_primary(), Some(reason)) {
                let (channel, reason) = (login.to_string(), reason.clone());
                tokio::spawn(async move {
                    crate::services::chat_warning::on_refusal(&channel, None, Some(&reason)).await;
                });
            }
        }
        SendOutcome::Sent { .. } | SendOutcome::Unknown => chat_send_limiter::record_ticket(ticket),
    }
    outcome
}

/// How long a user's stop waits for a chat start already running. Bounded: a
/// start stuck on the network (the HTTP client's 30 s timeout) must not hold
/// a close.
const STOP_WAITS_FOR_START: Duration = Duration::from_secs(3);

/// Result of a send. `message_id` is Twitch's authoritative id when the message
/// went out over Helix (so the optimistic copy can be stamped and deleted
/// without waiting on the IRC echo); it is None on the IRC fallback path
/// (slash-commands, or Helix unavailable). `is_sent` is false when Twitch
/// dropped the message (e.g. AutoMod), with `drop_reason` set.
#[derive(serde::Serialize)]
pub struct SendResult {
    pub message_id: Option<String>,
    pub is_sent: bool,
    pub drop_reason: Option<String>,
    /// On a refusal, present only when slow mode blocked this line. Zero means
    /// Twitch gave no remaining time and the room's interval is unknown.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub slow_mode_wait_ms: Option<u64>,
    /// True when Twitch may have posted the line but its answer was lost or
    /// unreadable (a 5xx, a dropped connection after the request left, a
    /// partial IRC write). The line was not sent again: the page waits for its
    /// chat echo and must not hand the text back as unsent. Always false with
    /// `is_sent` true or a `drop_reason`.
    #[serde(default)]
    pub unconfirmed: bool,
    /// AutoMod is holding the line for a moderator: not sent and not
    /// refused. Twitch gives a held line no message id.
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    pub held: bool,
}

impl SendResult {
    pub fn sent(message_id: Option<String>) -> Self {
        Self { message_id, is_sent: true, drop_reason: None, slow_mode_wait_ms: None, unconfirmed: false, held: false }
    }

    pub fn dropped(drop_reason: Option<String>) -> Self {
        Self { message_id: None, is_sent: false, drop_reason, slow_mode_wait_ms: None, unconfirmed: false, held: false }
    }

    /// Twitch may have posted the line; it was not sent again.
    pub fn unconfirmed() -> Self {
        Self { unconfirmed: true, ..Self::dropped(None) }
    }

    fn transient_drop(&self) -> bool {
        !self.is_sent && self.slow_mode_wait_ms.is_none() && is_transient_helix_drop(self.drop_reason.as_deref())
    }

    /// A 2xx whose answer could not be read: not sent, with no reason and no
    /// slow-mode wait, so it may have posted.
    fn unreadable(&self) -> bool {
        !self.is_sent && self.slow_mode_wait_ms.is_none() && self.drop_reason.as_deref().is_none_or(|r| r.trim().is_empty())
    }
}

pub struct ChatService;

impl ChatService {
    pub async fn start(
        channel: &str,
        state: &AppState,
        claim: bool,
        reattach: bool,
        window: &str,
    ) -> Result<u16> {
        IrcService::start(channel, state, claim, reattach, window).await
    }

    pub async fn send_message(
        message: &str,
        reply_parent_msg_id: Option<&str>,
        target_channel: Option<&str>,
        broadcaster_id: Option<&str>,
        sender_id: Option<&str>,
        sender_account_id: Option<&str>,
        local_id: Option<&str>,
    ) -> std::result::Result<SendResult, SendError> {
        // Our own rows carry a local id until Twitch's id is stamped onto them.
        // Twitch refuses a reply to a parent id it never issued ("Message
        // cannot be replied to"), so such a reply goes out as a plain message.
        let reply_parent_msg_id = reply_parent_msg_id.filter(|id| !id.starts_with("local-"));

        // Slash-commands (/ban, /me, /timeout, ...) MUST go over IRC so Twitch
        // executes them. Helix Send Chat Message would post them as literal text.
        let is_command = message.trim_start().starts_with('/');

        // Is this being sent from a NON-primary (secondary) account? The primary
        // owns the IRC connection and the cached token; secondaries send via Helix
        // with their own token only.
        let primary_id = AccountStore::primary().map(|p| p.user_id);
        let is_secondary = match (sender_account_id, primary_id.as_deref()) {
            (Some(acc), Some(pid)) => acc != pid,
            (Some(_), None) => true,
            _ => false,
        };

        if is_secondary {
            let account_id = sender_account_id.unwrap();

            // Slash-commands need the account's own IRC connection, which only the
            // primary has. Don't silently post them as literal text from an alt.
            if is_command {
                return Ok(SendResult::dropped(Some(t("rs-chat-service-slash-main-only"))));
            }

            let bid = broadcaster_id.ok_or_else(|| {
                SendError::before(anyhow::anyhow!("broadcaster_id required to send from a secondary account"))
            })?;
            // The account id IS the Twitch user id; prefer an explicit sender_id.
            let sid = sender_id.unwrap_or(account_id);
            let token = AccountStore::get_token_for(account_id).await.map_err(SendError::before)?;

            let role_spacing = target_channel
                .map(|ch| chat_send_limiter::role_spacing_as(account_id, ch))
                .unwrap_or(chat_send_limiter::VIEWER_SPACING);
            let result = send_linked_via(role_spacing, || {
                TwitchService::send_chat_message_helix_with_token(&token, target_channel, bid, sid, message, reply_parent_msg_id)
            })
            .await;
            // The linked account's limiter counts what may have posted, so an
            // automation sending as it keeps its spacing after this message.
            if alt_send_may_have_posted(&result) {
                if let Some(ch) = target_channel {
                    chat_send_limiter::record_sent_as(account_id, ch, message);
                }
            }
            let outcome = linked_outcome(result);
            match &outcome {
                Ok(reply) => {
                    let path = if reply.is_sent { "helix-linked" } else { "helix-linked-dropped" };
                    log_send(target_channel, path, reply.drop_reason.as_deref());
                }
                Err(_) => log_send(target_channel, "helix-linked unconfirmed", None),
            }
            return outcome;
        }

        // ----- PRIMARY path -----
        // Slash-commands and a send without ids go straight to IRC. The token
        // is fetched first, so a token that cannot be had (a refresh timeout
        // included) falls to IRC as "no token": nothing left the device.
        let helix_ids = broadcaster_id.zip(sender_id).filter(|_| !is_command);
        let outcome = send_primary_via(
            target_channel,
            message,
            helix_ids.is_some(),
            TwitchService::get_token,
            |token| async move {
                let (bid, sid) = helix_ids.unwrap_or_default();
                TwitchService::send_chat_message_helix_with_token(&token, target_channel, bid, sid, message, reply_parent_msg_id)
                    .await
            },
            || IrcService::send_message(message, reply_parent_msg_id, target_channel, local_id),
        )
        .await;
        if let (Ok(result), Some((room_id, sender)), Some(channel), Some(local_id)) = (&outcome, helix_ids, target_channel, local_id) {
            if result.held {
                crate::services::own_line_holds::hold(crate::services::own_line_holds::HeldLine {
                    room_id,
                    channel,
                    sender_id: sender,
                    local_id,
                    text: message,
                    reply: reply_parent_msg_id.is_some(),
                    wire: None,
                });
            }
        }
        outcome
    }

    /// An automation's chat message: Helix only, on the automation HTTP
    /// client, on its booked ticket. The caller fetched the token and the
    /// room id and ran the send-time checks right before; this marks the
    /// ticket sending, sends, and settles the ticket (recorded on Sent or
    /// Unknown, cancelled on Refused). Never falls back to IRC, never
    /// retries.
    pub async fn send_message_helix_only(
        ticket: &mut Ticket,
        token: &str,
        text: &str,
        parent: Option<&str>,
        login: &str,
        room_id: &str,
        send_as: &str,
    ) -> SendOutcome {
        send_helix_only_via(&ENGINE_CLIENT, HELIX_CHAT_URL, ticket, token, text, parent, login, room_id, send_as).await
    }

    /// Stop chat because the USER is done with it (stopped a stream, `/disconnect`).
    ///
    /// A full `IrcService::stop()` aborts the shared local-WS bridge, which every
    /// Kick/YouTube/TikTok pane in every window is also riding. So when providers
    /// still hold the bridge, clear only the Twitch IRC half — the same condition
    /// `IrcService::start` already uses before choosing `stop_irc_only`.
    ///
    /// Recovery from a WEDGED backend is a different intent and must NOT come
    /// through here: it needs the unconditional teardown. See `restart_bridge`.
    ///
    /// `window` is the caller. While another window still holds a Twitch channel
    /// (a floating chat, a MultiChat window) the connection is theirs too and
    /// stays up; the caller's own channels PART through its releases. The same
    /// goes for a room the viewer keeps open beside any stream, a docked chat
    /// on desktop or a kept chat on the phones' Chats screen: closing the
    /// player must not take its connection away while it is still on screen.
    /// With providers on the bridge the stop would be Twitch-only and leave
    /// every socket open, so no store would notice and claim again: then any
    /// channel the caller holds keeps the connection up as well. A full stop
    /// closes the sockets and each store re-claims on reconnect.
    ///
    /// Returns whether the connection actually went down (false = kept).
    pub async fn stop(window: &str) -> Result<bool> {
        // A stop that lands mid-start tore the bridge from under a connection
        // still being built (closing a chat moments after opening it), so it
        // waits for that start first, briefly.
        let _start_guard = match tokio::time::timeout(
            STOP_WAITS_FOR_START,
            crate::services::irc_service::get_start_lock().lock(),
        )
        .await
        {
            Ok(guard) => Some(guard),
            Err(_) => {
                crate::services::irc_service::record_lifecycle(&format!(
                    "stop_chat from {}: a start still running after {} s; stopping anyway",
                    window,
                    STOP_WAITS_FOR_START.as_secs()
                ));
                None
            }
        };
        let providers = crate::services::providers::has_active_bridge_users();
        let other_windows = IrcService::held_by_other_windows(window).await;
        let held = IrcService::channels_held_by(window).await;
        let kept_for = stop_kept_for(other_windows, providers, &held, &kept_rooms());
        if let Some(why) = kept_for {
            crate::services::irc_service::record_lifecycle(&format!(
                "stop_chat from {} kept the connection: {}",
                window, why
            ));
            return Ok(false);
        }
        // Nothing but the engine keeps the connection: it stays up for the
        // engine's rooms, the caller's claims go and every other room PARTs.
        // Providers need no special case: with them on the bridge
        // `stop_kept_for` already kept the connection for a caller that held a
        // Twitch room, so only a caller that held none gets here and sockets
        // stay as they are.
        if IrcService::held_by_window(crate::services::account_automations::AUTOMATIONS_LABEL).await {
            IrcService::stop_keeping_engine_rooms(window).await;
            return Ok(true);
        }
        if providers {
            crate::services::irc_service::record_lifecycle(&format!(
                "stop_chat from {}: Twitch side stopped, the bridge stays for other platforms",
                window
            ));
            IrcService::stop_twitch_only().await;
            return Ok(true);
        }
        crate::services::irc_service::record_lifecycle(&format!(
            "stop_chat from {}: full stop (held {:?})",
            window, held
        ));
        IrcService::stop().await.map(|_| true)
    }

    /// Force the one true teardown, bridge included, regardless of provider
    /// consumers. The chat watchdog escalates here when two reconnects have failed
    /// to revive a wedged task and `start_chat`'s idempotent path cannot fix it.
    /// Provider slices are re-established by the frontend's own `reconnectAll`.
    pub async fn restart_bridge() -> Result<()> {
        IrcService::stop().await
    }

    pub async fn join_channel(channel: &str, state: &AppState, window: &str) -> Result<()> {
        IrcService::join_channel(channel, window).await?;
        // Populate the per-channel emote cache for the newly-JOINed channel.
        // Without this, `parse_text_segment` can't find 7TV/FFZ/BTTV emotes
        // for messages from this channel (it reads from CHANNEL_EMOTES which
        // is keyed per channel). Previously every `start_chat` did a full
        // tear-down + re-fetch which masked the gap; with idempotent `start`,
        // additional-channel JOINs (channel switching, MultiChat tabs, etc.)
        // now route through this path.
        // Deferred: this runs on channel switches and MultiChat tab opens, where
        // a user is waiting on the pane. The disk seed lands before we return;
        // the provider refresh follows.
        IrcService::seed_emotes_deferring_refresh(channel, state.emote_service.clone()).await;
        Ok(())
    }

    pub async fn leave_channel(channel: &str, window: &str) -> Result<()> {
        IrcService::leave_channel(channel, window).await
    }
}

/// Why the user's stop leaves the shared connection up, or `None` to take it down.
///
/// `held` is what the calling window holds (Twitch channel keys); `kept` names
/// the Twitch rooms the viewer keeps open beside any stream. A kept room counts
/// only while the caller actually holds it: one restored but never joined has
/// nothing riding the connection.
fn stop_kept_for(other_windows: bool, providers: bool, held: &[String], kept: &[String]) -> Option<&'static str> {
    if other_windows {
        return Some("another window holds a channel");
    }
    if held.iter().any(|c| kept.contains(c)) {
        return Some("a chat kept open beside the stream holds a channel");
    }
    if providers && !held.is_empty() {
        return Some("this window still holds a channel");
    }
    None
}

/// The Twitch rooms the viewer keeps open beside any stream, by channel key: a
/// kept chat on the phones' Chats screen (the stream's own tab only when kept)
/// and a docked chat on desktop.
fn kept_rooms() -> Vec<String> {
    let mut rooms: Vec<String> = crate::services::chat_tabs::joined()
        .into_iter()
        .filter(|t| t.kept && t.provider == "twitch")
        .map(|t| t.login.trim().to_lowercase())
        .collect();
    #[cfg(desktop)]
    rooms.extend(
        crate::commands::chat_dock::get_chat_dock()
            .chats
            .into_iter()
            .filter(|c| c.provider == "twitch")
            .map(|c| c.login.trim().to_lowercase()),
    );
    rooms
}

#[cfg(test)]
mod engine_stop_tests {
    fn stop_body() -> String {
        let src = include_str!("chat_service.rs").replace("\r\n", "\n");
        let start = src.find("pub async fn stop(window: &str)").expect("stop");
        src[start..start + src[start..].find("\n    }\n").expect("end")].to_string()
    }

    #[test]
    fn the_kept_decision_runs_before_the_engine_only_branch() {
        let b = stop_body();
        let kept = b.find("stop_kept_for(").expect("kept decision");
        let engine = b.find("stop_keeping_engine_rooms(").expect("engine branch");
        let providers = b.find("if providers {").expect("provider branch");
        assert!(kept < engine && engine < providers);
        assert!(b.contains("held_by_other_windows(window)"));
    }
}

#[cfg(test)]
mod stop_decision_tests {
    use super::stop_kept_for;

    fn keys(list: &[&str]) -> Vec<String> {
        list.iter().map(|s| s.to_string()).collect()
    }

    #[test]
    fn closing_the_player_keeps_a_kept_chats_room() {
        // The phone case: the stream's room is also one of your chats, so the
        // Chats screen still shows it after the player closes.
        let why = stop_kept_for(false, false, &keys(&["kathi"]), &keys(&["kathi"]));
        assert!(why.is_some());
    }

    #[test]
    fn a_kept_room_beside_another_stream_keeps_the_connection() {
        let why = stop_kept_for(false, false, &keys(&["nicewigg", "summit1g"]), &keys(&["summit1g"]));
        assert!(why.is_some());
    }

    #[test]
    fn a_docked_chat_keeps_the_connection_without_other_platforms() {
        let why = stop_kept_for(false, false, &keys(&["xqc", "lirik"]), &keys(&["lirik"]));
        assert_eq!(why, Some("a chat kept open beside the stream holds a channel"));
    }

    #[test]
    fn the_stream_chat_alone_goes_down_with_the_stream() {
        assert_eq!(stop_kept_for(false, false, &keys(&["xqc"]), &[]), None);
        assert_eq!(stop_kept_for(false, false, &[], &[]), None);
    }

    #[test]
    fn a_kept_room_that_was_never_joined_holds_nothing() {
        assert_eq!(stop_kept_for(false, false, &keys(&["xqc"]), &keys(&["lirik"])), None);
    }

    #[test]
    fn another_window_always_keeps_it() {
        assert_eq!(stop_kept_for(true, false, &[], &[]), Some("another window holds a channel"));
    }

    #[test]
    fn with_other_platforms_on_the_bridge_any_held_channel_keeps_it() {
        assert_eq!(stop_kept_for(false, true, &keys(&["xqc"]), &[]), Some("this window still holds a channel"));
        assert_eq!(stop_kept_for(false, true, &[], &[]), None);
    }
}

#[cfg(test)]
mod send_outcome_tests {
    use super::*;
    use crate::services::chat_send_limiter::{acquire_within_on, alt_entries, LimiterKey, MAX_WAIT};
    use std::sync::atomic::{AtomicBool, Ordering};

    async fn closed_port_error() -> reqwest::Error {
        let port = std::net::TcpListener::bind("127.0.0.1:0").unwrap().local_addr().unwrap().port();
        reqwest::Client::new().post(format!("http://127.0.0.1:{port}/")).send().await.unwrap_err()
    }

    #[test]
    fn may_have_left_follows_the_table() {
        use HelixStage::*;
        use IrcStage::*;
        for helix in [NoToken, BeforeLeft, Refused(401), Refused(403), Refused(400), Refused(422), NotTried] {
            assert!(!may_have_left(helix, BeforeSendLine), "{helix:?} with IRC down");
        }
        assert!(may_have_left(AfterLeft, BeforeSendLine));
        for helix in [NoToken, BeforeLeft, Refused(401), NotTried, AfterLeft] {
            assert!(may_have_left(helix, SendLineReached), "{helix:?} with a partial IRC write");
        }
    }

    #[tokio::test]
    async fn helix_stage_reads_real_errors() {
        let closed = closed_port_error().await;
        assert!(closed.is_connect());
        assert_eq!(helix_stage(&anyhow::Error::from(closed)), HelixStage::BeforeLeft);
        let bad = reqwest::Client::new().post("not a url").send().await.unwrap_err();
        assert!(bad.is_builder());
        assert_eq!(helix_stage(&anyhow::Error::from(bad)), HelixStage::BeforeLeft);
        let refused = anyhow::Error::from(HelixSendRefused { status: 401, body: serde_json::Value::Null });
        assert_eq!(helix_stage(&refused), HelixStage::Refused(401));
        let failed = anyhow::Error::from(HelixSendRefused { status: 503, body: serde_json::Value::Null });
        assert_eq!(helix_stage(&failed), HelixStage::AfterLeft);
        let moved = anyhow::Error::from(HelixSendRefused { status: 302, body: serde_json::Value::Null });
        assert_eq!(helix_stage(&moved), HelixStage::AfterLeft, "a 3xx is never an answered refusal");
        assert_eq!(helix_stage(&anyhow::anyhow!("error decoding response body")), HelixStage::AfterLeft);
    }

    #[test]
    fn irc_stage_reads_where_the_send_failed() {
        let pipe = anyhow::Error::from(std::io::Error::new(std::io::ErrorKind::BrokenPipe, "pipe"));
        assert_eq!(irc_stage(&pipe), IrcStage::SendLineReached);
        assert_eq!(irc_stage(&pipe.context("writing PRIVMSG")), IrcStage::SendLineReached);
        let rejoin = anyhow::anyhow!("Failed to re-JOIN channel {} before send: {}", "xqc", "timed out");
        assert_eq!(irc_stage(&rejoin), IrcStage::BeforeSendLine);
        assert_eq!(irc_stage(&anyhow::anyhow!("IRC connection not established")), IrcStage::BeforeSendLine);
    }

    #[test]
    fn a_send_errors_text_is_the_text_callers_always_saw() {
        for text in ["IRC connection not established", "broadcaster_id required to send from a secondary account"] {
            assert_eq!(SendError::before(anyhow::anyhow!(text)).to_string(), anyhow::anyhow!(text).to_string());
        }
        let wrapped = anyhow::Error::from(std::io::Error::new(std::io::ErrorKind::BrokenPipe, "pipe")).context("writing");
        let today = wrapped.to_string();
        assert_eq!(SendError { source: wrapped, may_have_left: true }.to_string(), today);
    }

    #[tokio::test]
    async fn no_token_falls_to_irc_as_no_token() {
        let sent = AtomicBool::new(false);
        let sent_ref = &sent;
        let out = try_primary_helix(
            || async { Err::<String, _>(anyhow::anyhow!("Token refresh was interrupted (timed out)")) },
            move |_token| async move {
                sent_ref.store(true, Ordering::SeqCst);
                Ok(SendResult::sent(None))
            },
        )
        .await;
        assert!(matches!(out, HelixTry::FallBack(HelixStage::NoToken)));
        assert!(!sent.load(Ordering::SeqCst), "no send without a token");
        let refused = try_primary_helix(
            || async { Ok("t".to_string()) },
            |_token| async { Err(HelixSendRefused { status: 422, body: serde_json::Value::Null }.into()) },
        )
        .await;
        assert!(matches!(refused, HelixTry::FallBack(HelixStage::Refused(422))));
        let ok = try_primary_helix(|| async { Ok("t".to_string()) }, |_token| async { Ok(SendResult::sent(Some("m".into()))) }).await;
        assert!(matches!(ok, HelixTry::Answered(r) if r.is_sent && r.message_id.as_deref() == Some("m")));
        let dropped = try_primary_helix(|| async { Ok("t".to_string()) }, |_token| async { Ok(SendResult::dropped(Some("automod".into()))) }).await;
        assert!(matches!(dropped, HelixTry::Answered(r) if !r.is_sent && r.drop_reason.as_deref() == Some("automod")));
    }

    #[tokio::test]
    async fn a_linked_accounts_send_counts_when_it_may_have_posted() {
        assert!(alt_send_may_have_posted(&Ok(SendResult::sent(Some("m".into())))));
        assert!(alt_send_may_have_posted(&Ok(SendResult::dropped(None))), "an unreadable 2xx");
        assert!(!alt_send_may_have_posted(&Ok(SendResult::dropped(Some("Your message is identical".into())))));
        assert!(alt_send_may_have_posted(&Err(HelixSendRefused { status: 503, body: serde_json::Value::Null }.into())));
        assert!(!alt_send_may_have_posted(&Err(HelixSendRefused { status: 403, body: serde_json::Value::Null }.into())));
        assert!(alt_send_may_have_posted(&Err(anyhow::anyhow!("error decoding response body"))));
        assert!(!alt_send_may_have_posted(&Err(closed_port_error().await.into())));
    }

    #[test]
    fn only_the_main_accounts_warned_refusal_locks_its_box() {
        let warned = "You must acknowledge the warning before you can chat";
        assert!(warns_primary(true, Some(warned)));
        assert!(!warns_primary(false, Some(warned)));
        assert!(!warns_primary(true, Some("Your message is identical")));
    }

    #[test]
    fn transient_helix_drop_matches_only_retryable_server_drops() {
        assert!(is_transient_helix_drop(Some("Your message could not be sent, please try again later.")));
        assert!(is_transient_helix_drop(Some("Your message could not be sent. Please try again later.")));
        assert!(is_transient_helix_drop(Some("internal_error")));
        assert!(is_transient_helix_drop(Some("service_unavailable")));
        assert!(is_transient_helix_drop(Some("unknown")));
        assert!(!is_transient_helix_drop(None));
        assert!(!is_transient_helix_drop(Some("Your message is identical to the previous one you sent.")));
        assert!(!is_transient_helix_drop(Some("Your message was blocked by AutoMod.")));
        assert!(!is_transient_helix_drop(Some("You are permanently banned from talking in this channel.")));
        assert!(!is_transient_helix_drop(Some("This room is in slow mode.")));
    }

    #[test]
    fn slow_mode_drop_is_returned_with_its_wait_even_if_its_text_sounds_retryable() {
        let result = SendResult {
            slow_mode_wait_ms: Some(4000),
            ..SendResult::dropped(Some("Your message could not be sent, please try again later.".into()))
        };
        assert!(!result.transient_drop());
        assert_eq!(serde_json::to_value(&result).unwrap()["slow_mode_wait_ms"], 4000);
        assert!(!alt_send_may_have_posted(&Ok(result)));
        assert!(serde_json::to_value(SendResult::dropped(None)).unwrap().get("slow_mode_wait_ms").is_none());
    }

    const TRANSIENT: &str = "Your message could not be sent, please try again later.";

    /// Helix tries and IRC tries a fake send made.
    #[derive(Default)]
    struct Tries {
        helix: std::sync::atomic::AtomicUsize,
        irc: std::sync::atomic::AtomicUsize,
    }

    impl Tries {
        fn counts(&self) -> (usize, usize) {
            (self.helix.load(Ordering::SeqCst), self.irc.load(Ordering::SeqCst))
        }
    }

    /// The main account's send of `message` in `channel` over a fake Helix
    /// answer and a fake IRC send; the outcome and how long it took.
    async fn primary(
        channel: &str,
        message: &str,
        helix: impl FnOnce() -> anyhow::Result<SendResult>,
        irc_ok: bool,
        tries: &Tries,
    ) -> (std::result::Result<SendResult, SendError>, Duration) {
        let started = Instant::now();
        let out = send_primary_via(
            Some(channel),
            message,
            true,
            || async { Ok("tok".to_string()) },
            |_token| {
                tries.helix.fetch_add(1, Ordering::SeqCst);
                let answer = helix();
                async move { answer }
            },
            || {
                tries.irc.fetch_add(1, Ordering::SeqCst);
                async move {
                    if irc_ok {
                        Ok(())
                    } else {
                        Err(anyhow::anyhow!("IRC connection not established"))
                    }
                }
            },
        )
        .await;
        (out, started.elapsed())
    }

    #[test]
    fn irc_fallback_wait_is_the_later_of_role_spacing_and_the_slot() {
        let t0 = Instant::now();
        let ms = Duration::from_millis;
        for (since, role, slot, want) in [
            (0, 1100, 0, 1100),
            (400, 1100, 0, 700),
            (2000, 1100, 0, 0),
            (0, 300, 0, 300),
            (100, 300, 900, 900),
            (500, 1100, 200, 600),
            (0, 1100, 30_250, 30_250),
        ] {
            assert_eq!(irc_fallback_wait(t0, ms(role), ms(slot), t0 + ms(since)), ms(want), "{since} {role} {slot}");
        }
        assert!(paces_irc(HelixStage::Refused(200)));
        assert!(paces_irc(HelixStage::Refused(429)));
        for stage in [HelixStage::NotTried, HelixStage::NoToken, HelixStage::BeforeLeft, HelixStage::Refused(401), HelixStage::Refused(403)] {
            assert!(!paces_irc(stage), "{stage:?}");
        }
    }

    #[tokio::test]
    async fn a_transient_drop_gets_one_irc_try_after_the_role_spacing_and_no_second_helix_try() {
        let channel = "send_test_transient";
        chat_send_limiter::note_room_state(
            channel,
            chat_send_limiter::RoomModes { slow_seconds: Some(30), ..Default::default() },
        );
        let tries = Tries::default();
        let (out, took) = primary(channel, "first line", || Ok(SendResult::dropped(Some(TRANSIENT.into()))), true, &tries).await;
        assert_eq!(tries.counts(), (1, 1), "one Helix try, then exactly one IRC try");
        assert!(matches!(out, Ok(r) if r.is_sent && r.message_id.is_none() && !r.unconfirmed));
        assert!(took >= chat_send_limiter::VIEWER_SPACING, "waits the viewer spacing since the Helix try: {took:?}");
        assert!(took < Duration::from_secs(10), "never the room's 30 s slow-mode spacing: {took:?}");

        let tries = Tries::default();
        let (out, _) = primary("send_test_transient_irc_down", "x", || Ok(SendResult::dropped(Some(TRANSIENT.into()))), false, &tries).await;
        assert_eq!(tries.counts(), (1, 1));
        assert!(matches!(out, Ok(r) if !r.is_sent && r.drop_reason.as_deref() == Some(TRANSIENT)));
    }

    #[tokio::test]
    async fn a_booked_paced_line_keeps_its_one_irc_try() {
        let channel = "send_test_paced";
        chat_send_limiter::reserve(channel, "paced line").unwrap();
        let tries = Tries::default();
        let (out, _) = primary(channel, "paced line", || Ok(SendResult::dropped(Some(TRANSIENT.into()))), true, &tries).await;
        assert_eq!(tries.counts(), (1, 1), "not refused as its own duplicate");
        assert!(matches!(out, Ok(r) if r.is_sent));
    }

    #[tokio::test]
    async fn a_limiter_refusal_of_the_irc_try_is_a_drop() {
        let channel = "send_test_subs_only";
        chat_send_limiter::note_room_state(channel, chat_send_limiter::RoomModes { subs_only: Some(true), ..Default::default() });
        let tries = Tries::default();
        let (out, _) = primary(channel, "hi", || Ok(SendResult::dropped(Some(TRANSIENT.into()))), true, &tries).await;
        assert_eq!(tries.counts(), (1, 0));
        let words = chat_send_limiter::Refusal::SubsOnly.text();
        assert!(matches!(out, Ok(r) if !r.is_sent && !r.unconfirmed && r.drop_reason.as_deref() == Some(words.as_str())));
    }

    #[tokio::test]
    async fn a_send_that_may_have_posted_is_never_resent() {
        let answers: [fn() -> anyhow::Result<SendResult>; 4] = [
            || Err(HelixSendRefused { status: 503, body: serde_json::Value::Null }.into()),
            || Err(anyhow::anyhow!("error decoding response body")),
            || Ok(SendResult::dropped(None)),
            || Ok(SendResult::dropped(Some("  ".into()))),
        ];
        for (i, answer) in answers.into_iter().enumerate() {
            let tries = Tries::default();
            let (out, _) = primary("send_test_unconfirmed", &format!("line {i}"), answer, true, &tries).await;
            assert_eq!(tries.counts(), (1, 0), "answer {i}: no IRC resend");
            assert!(matches!(out, Err(SendError { may_have_left: true, .. })), "answer {i}");
        }
        let tries = Tries::default();
        let slow = || -> anyhow::Result<SendResult> { Ok(SendResult { slow_mode_wait_ms: Some(2000), ..SendResult::dropped(None) }) };
        let (out, _) = primary("send_test_unconfirmed", "slow", slow, true, &tries).await;
        assert_eq!(tries.counts(), (1, 0));
        assert!(matches!(out, Ok(r) if !r.is_sent && !r.unconfirmed && r.slow_mode_wait_ms == Some(2000)));
    }

    #[tokio::test]
    async fn a_429_goes_to_irc_after_the_role_spacing_and_other_refusals_at_once() {
        let tries = Tries::default();
        let limited = || -> anyhow::Result<SendResult> { Err(HelixSendRefused { status: 429, body: serde_json::Value::Null }.into()) };
        let (out, took) = primary("send_test_429", "busy", limited, true, &tries).await;
        assert_eq!(tries.counts(), (1, 1));
        assert!(matches!(out, Ok(r) if r.is_sent));
        assert!(took >= chat_send_limiter::VIEWER_SPACING, "{took:?}");

        for status in [401, 403] {
            let tries = Tries::default();
            let refused = move || -> anyhow::Result<SendResult> { Err(HelixSendRefused { status, body: serde_json::Value::Null }.into()) };
            let (out, took) = primary("send_test_refused", &format!("line {status}"), refused, true, &tries).await;
            assert_eq!(tries.counts(), (1, 1), "{status}");
            assert!(matches!(out, Ok(r) if r.is_sent));
            assert!(took < Duration::from_millis(900), "{status} is not paced: {took:?}");
        }
    }

    #[test]
    fn a_linked_send_that_may_have_posted_is_unconfirmed_never_a_plain_drop() {
        let may_have_posted: [fn() -> anyhow::Result<SendResult>; 4] = [
            || Err(HelixSendRefused { status: 503, body: serde_json::Value::Null }.into()),
            || Err(anyhow::anyhow!("error decoding response body")),
            || Ok(SendResult::dropped(None)),
            || Ok(SendResult::dropped(Some(" ".into()))),
        ];
        for (i, answer) in may_have_posted.into_iter().enumerate() {
            assert!(matches!(linked_outcome(answer()), Err(SendError { may_have_left: true, .. })), "answer {i}");
        }
        let refused = linked_outcome(Err(HelixSendRefused { status: 403, body: serde_json::Value::Null }.into()));
        assert!(matches!(refused, Ok(r) if !r.is_sent && r.drop_reason.as_deref().is_some_and(|r| r.starts_with("Could not send from this account"))));
        let automod = linked_outcome(Ok(SendResult::dropped(Some("Your message was blocked by AutoMod.".into()))));
        assert!(matches!(automod, Ok(r) if !r.is_sent && !r.unconfirmed));
        assert!(matches!(linked_outcome(Ok(SendResult::sent(Some("m".into())))), Ok(r) if r.is_sent));
    }

    #[tokio::test]
    async fn a_linked_transient_drop_is_tried_once_more_after_the_role_spacing() {
        let spacing = Duration::from_millis(300);
        let tries = std::sync::atomic::AtomicUsize::new(0);
        let started = Instant::now();
        let out = send_linked_via(spacing, || {
            let n = tries.fetch_add(1, Ordering::SeqCst);
            async move {
                match n {
                    0 => Ok(SendResult::dropped(Some(TRANSIENT.into()))),
                    _ => Ok(SendResult::sent(Some("m".into()))),
                }
            }
        })
        .await;
        assert_eq!(tries.load(Ordering::SeqCst), 2);
        assert!(started.elapsed() >= spacing, "waits the role spacing, not 250 ms flat");
        assert!(matches!(out, Ok(r) if r.is_sent));

        let tries = std::sync::atomic::AtomicUsize::new(0);
        let out = send_linked_via(Duration::ZERO, || {
            tries.fetch_add(1, Ordering::SeqCst);
            async { Ok(SendResult::dropped(Some(TRANSIENT.into()))) }
        })
        .await;
        assert_eq!(tries.load(Ordering::SeqCst), 2, "still exactly one retry");
        assert!(matches!(out, Ok(r) if !r.is_sent && r.drop_reason.as_deref() == Some(TRANSIENT)));

        let answers: [fn() -> anyhow::Result<SendResult>; 3] = [
            || Err(HelixSendRefused { status: 503, body: serde_json::Value::Null }.into()),
            || Ok(SendResult::dropped(None)),
            || Ok(SendResult::dropped(Some("Your message was blocked by AutoMod.".into()))),
        ];
        for (i, answer) in answers.into_iter().enumerate() {
            let tries = std::sync::atomic::AtomicUsize::new(0);
            let _ = send_linked_via(Duration::ZERO, || {
                tries.fetch_add(1, Ordering::SeqCst);
                let reply = answer();
                async move { reply }
            })
            .await;
            assert_eq!(tries.load(Ordering::SeqCst), 1, "answer {i} is never retried");
        }
    }

    #[tokio::test]
    async fn a_policy_refusal_is_answered_once_with_no_irc_try() {
        let tries = Tries::default();
        let automod = || -> anyhow::Result<SendResult> { Ok(SendResult::dropped(Some("Your message was blocked by AutoMod.".into()))) };
        let (out, _) = primary("send_test_automod", "words", automod, true, &tries).await;
        assert_eq!(tries.counts(), (1, 0));
        assert!(matches!(out, Ok(r) if !r.is_sent && !r.unconfirmed && r.drop_reason.as_deref().is_some_and(|r| r.contains("AutoMod"))));
    }

    #[test]
    fn unconfirmed_is_on_every_send_result() {
        assert_eq!(serde_json::to_value(SendResult::unconfirmed()).unwrap()["unconfirmed"], true);
        assert_eq!(serde_json::to_value(SendResult::unconfirmed()).unwrap()["is_sent"], false);
        assert_eq!(serde_json::to_value(SendResult::dropped(None)).unwrap()["unconfirmed"], false);
        assert_eq!(serde_json::to_value(SendResult::sent(None)).unwrap()["unconfirmed"], false);
    }

    fn request_complete(seen: &[u8]) -> bool {
        let text = String::from_utf8_lossy(seen);
        let Some(head_end) = text.find("\r\n\r\n") else { return false };
        let length = text[..head_end]
            .lines()
            .find_map(|line| {
                let (k, v) = line.split_once(':')?;
                k.trim().eq_ignore_ascii_case("content-length").then(|| v.trim().parse::<usize>().ok()).flatten()
            })
            .unwrap_or(0);
        seen.len() >= head_end + 4 + length
    }

    /// A one-request HTTP server on 127.0.0.1: it reads the request and
    /// answers `reply`, or holds the connection without answering.
    async fn fake_helix(reply: Option<String>) -> String {
        use tokio::io::{AsyncReadExt, AsyncWriteExt};
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();
        tokio::spawn(async move {
            let Ok((mut sock, _)) = listener.accept().await else { return };
            let mut seen = Vec::new();
            let mut buf = [0u8; 4096];
            loop {
                let Ok(n) = sock.read(&mut buf).await else { return };
                if n == 0 {
                    break;
                }
                seen.extend_from_slice(&buf[..n]);
                if request_complete(&seen) {
                    break;
                }
            }
            match reply {
                Some(reply) => {
                    let _ = sock.write_all(reply.as_bytes()).await;
                    let _ = sock.shutdown().await;
                }
                None => tokio::time::sleep(Duration::from_secs(30)).await,
            }
        });
        format!("http://{addr}/helix/chat/messages")
    }

    /// A listener that accepts TCP and never answers, so a TLS handshake stalls.
    async fn silent_tls() -> String {
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();
        tokio::spawn(async move {
            let mut held = Vec::new();
            while let Ok((sock, _)) = listener.accept().await {
                held.push(sock);
            }
        });
        format!("https://{addr}/helix/chat/messages")
    }

    fn http(status: &str, body: &str) -> Option<String> {
        Some(format!(
            "HTTP/1.1 {status}\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
            body.len()
        ))
    }

    fn quick() -> reqwest::Client {
        engine_client(Duration::from_millis(300), Duration::from_millis(800))
    }

    /// One send through the door on its own linked account: the outcome and
    /// that account's (entries, booked slots) afterwards.
    async fn door(url: &str, client: &reqwest::Client, name: &str) -> (SendOutcome, (usize, usize)) {
        let id = format!("door-{name}");
        let (_, mut ticket) = acquire_within_on(LimiterKey::Alt(id.clone()), "doorchan", "hello", MAX_WAIT).expect("a slot");
        let out = send_helix_only_via(client, url, &mut ticket, "token", "hello", None, "doorchan", "42", "7").await;
        assert!(ticket.is_settled());
        drop(ticket);
        (out, alt_entries(&id))
    }

    #[tokio::test]
    async fn the_engine_door_reads_twitchs_answer_itself() {
        let c = quick();
        let sent = http("200 OK", r#"{"data":[{"message_id":"m1","is_sent":true}]}"#);
        assert_eq!(door(&fake_helix(sent).await, &c, "sent").await, (SendOutcome::Sent { message_id: Some("m1".into()) }, (1, 0)));
        let refused = http(
            "200 OK",
            r#"{"data":[{"message_id":"","is_sent":false,"drop_reason":{"code":"msg_duplicate","message":"Your message is identical to the previous one"}}]}"#,
        );
        assert_eq!(
            door(&fake_helix(refused).await, &c, "refused").await,
            (SendOutcome::Refused("Your message is identical to the previous one".into()), (0, 0))
        );
        assert_eq!(door(&fake_helix(http("200 OK", "not json")).await, &c, "unreadable").await, (SendOutcome::Unknown, (1, 0)));
        let no_field = http("200 OK", r#"{"data":[{"message_id":"m1"}]}"#);
        assert_eq!(door(&fake_helix(no_field).await, &c, "no-field").await, (SendOutcome::Unknown, (1, 0)));
        let server = http("503 Service Unavailable", "{}");
        assert_eq!(door(&fake_helix(server).await, &c, "server").await, (SendOutcome::Unknown, (1, 0)));
        let auth = http("401 Unauthorized", r#"{"error":"Unauthorized","status":401,"message":"Invalid OAuth token"}"#);
        let (out, entries) = door(&fake_helix(auth).await, &c, "auth").await;
        assert!(matches!(&out, SendOutcome::Refused(reason) if is_unauthorized(reason)), "{out:?}");
        assert_eq!(entries, (0, 0));
        assert!(!is_unauthorized("Your message is identical to the previous one"));
    }

    #[tokio::test]
    async fn a_twitch_timeout_prevents_the_next_post_from_leaving() {
        let channel = "chat-restriction-test";
        let account = "chat-restriction-sender";
        let client = quick();
        let rejection = http("200 OK", r#"{"data":[{"is_sent":false,"drop_reason":{"code":"msg_timedout","message":"Timed out for 60 more seconds."}}]}"#);
        let first_url = fake_helix(rejection).await;
        let (next_url, requests) = fake_redirect().await;
        for (url, reason) in [(&first_url, "Timed out for 60 more seconds."), (&next_url, "You are timed out in this chat")] {
            let (_, mut ticket) = acquire_within_on(LimiterKey::Alt(account.into()), channel, "hello", MAX_WAIT).unwrap();
            let outcome = send_helix_only_via(&client, url, &mut ticket, "test", "hello", None, channel, "42", account).await;
            assert_eq!(outcome, SendOutcome::Refused(reason.into()));
        }
        assert!(requests.lock().unwrap().is_empty());
    }

    #[tokio::test]
    async fn a_send_that_never_answers_is_unknown_at_the_total_timeout() {
        let started = std::time::Instant::now();
        assert_eq!(door(&fake_helix(None).await, &quick(), "silent").await, (SendOutcome::Unknown, (1, 0)));
        assert!(started.elapsed() < Duration::from_secs(5));
    }

    /// A server that answers every request 302 to `/moved` and records the
    /// request line of each request it saw.
    async fn fake_redirect() -> (String, std::sync::Arc<std::sync::Mutex<Vec<String>>>) {
        use tokio::io::{AsyncReadExt, AsyncWriteExt};
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();
        let paths = std::sync::Arc::new(std::sync::Mutex::new(Vec::new()));
        let seen_paths = paths.clone();
        tokio::spawn(async move {
            while let Ok((mut sock, _)) = listener.accept().await {
                let seen_paths = seen_paths.clone();
                tokio::spawn(async move {
                    let mut seen = Vec::new();
                    let mut buf = [0u8; 4096];
                    loop {
                        let Ok(n) = sock.read(&mut buf).await else { return };
                        if n == 0 {
                            return;
                        }
                        seen.extend_from_slice(&buf[..n]);
                        if request_complete(&seen) {
                            break;
                        }
                    }
                    let first = String::from_utf8_lossy(&seen).lines().next().unwrap_or_default().to_string();
                    seen_paths.lock().unwrap().push(first);
                    let reply = "HTTP/1.1 302 Found\r\nLocation: /moved\r\nContent-Length: 0\r\nConnection: close\r\n\r\n";
                    let _ = sock.write_all(reply.as_bytes()).await;
                    let _ = sock.shutdown().await;
                });
            }
        });
        (format!("http://{addr}/helix/chat/messages"), paths)
    }

    #[tokio::test]
    async fn a_redirect_is_never_followed_and_reads_unknown() {
        let (url, paths) = fake_redirect().await;
        let (out, entries) = door(&url, &quick(), "redirect").await;
        assert_eq!(out, SendOutcome::Unknown, "a 3xx may have posted: the claim stays");
        assert_eq!(entries, (1, 0), "counted like an Unknown");
        tokio::time::sleep(Duration::from_millis(100)).await;
        let seen = paths.lock().unwrap().clone();
        assert_eq!(seen.len(), 1, "{seen:?}");
        assert!(seen[0].starts_with("POST /helix/chat/messages"), "{seen:?}");
        assert!(!seen.iter().any(|line| line.contains("/moved")), "zero requests to the Location: {seen:?}");
    }

    #[tokio::test]
    async fn a_connect_stall_is_refused() {
        let url = silent_tls().await;
        let client = engine_client(Duration::from_millis(300), Duration::from_secs(3));
        let raw = client.post(&url).body("x").send().await.unwrap_err();
        assert!(raw.is_connect(), "a connect timeout reports is_connect: {raw:?}");
        let (out, entries) = door(&url, &client, "stall").await;
        assert!(matches!(out, SendOutcome::Refused(_)), "{out:?}");
        assert_eq!(entries, (0, 0));
    }

    #[tokio::test]
    async fn a_closed_port_and_an_empty_token_send_nothing() {
        let port = std::net::TcpListener::bind("127.0.0.1:0").unwrap().local_addr().unwrap().port();
        let (out, entries) = door(&format!("http://127.0.0.1:{port}/"), &quick(), "closed").await;
        assert!(matches!(out, SendOutcome::Refused(_)), "{out:?}");
        assert_eq!(entries, (0, 0));
        let (_, mut ticket) = acquire_within_on(LimiterKey::Alt("door-empty".into()), "doorchan", "hello", MAX_WAIT).unwrap();
        let out = send_helix_only_via(&quick(), "http://127.0.0.1:9/", &mut ticket, " ", "hello", None, "doorchan", "42", "7").await;
        assert_eq!(out, SendOutcome::Refused("Sign in to Twitch to send messages".into()));
        drop(ticket);
        assert_eq!(alt_entries("door-empty"), (0, 0));
    }

    #[test]
    fn the_engine_door_fetches_no_token_and_counts_only_through_its_ticket() {
        let src = include_str!("chat_service.rs").replace("\r\n", "\n");
        let door = src.split("pub async fn send_message_helix_only(").nth(1).unwrap().split("\n    }\n").next().unwrap();
        let via = src.split("pub(crate) async fn send_helix_only_via(").nth(1).unwrap().split("\n}\n").next().unwrap();
        for body in [door, via] {
            assert!(!body.contains("get_token"));
            assert!(!body.contains("record_sent"));
            assert!(!body.contains("IrcService"));
        }
        assert!(via.contains("chat_send_limiter::record_ticket(ticket)"));
        assert!(via.contains("chat_send_limiter::mark_sending(ticket);\n    let (outcome, twitch_reason) = match request.send().await"));
        assert!(src.contains("engine_client(ENGINE_CONNECT_TIMEOUT, ENGINE_SEND_TIMEOUT)"));
        let build = src.split("pub(crate) fn engine_client(").nth(1).unwrap().split("\n}\n").next().unwrap();
        assert!(build.contains(".redirect(reqwest::redirect::Policy::none())"), "the engine client follows no redirect");
        assert_eq!(ENGINE_CONNECT_TIMEOUT, Duration::from_secs(3));
        assert_eq!(ENGINE_SEND_TIMEOUT, Duration::from_secs(5));
    }
}
