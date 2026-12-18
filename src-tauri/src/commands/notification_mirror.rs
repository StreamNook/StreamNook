//! Where a notification goes when the main window is not the window in use.
//!
//! The main window owns every notification: it applies the settings, keeps the
//! notification centre and plays the sound. Hidden to the tray, minimized or
//! behind another app it still does all of that, so a viewer elsewhere hears
//! the ping and has nothing to look at.
//!
//! The main window hands each announced notification here as plain data, and
//! `route` decides, in one place so the viewer sees it exactly once:
//!
//! - main window in use: nowhere else;
//! - "System notifications" on: the operating system's own notification
//!   (services/system_notify.rs) whenever the main window is not in use;
//! - otherwise, only while the main window is off screen, a card in exactly
//!   one MultiChat window that is on screen (the focused one, else the first
//!   by label), so two open MultiChat windows never show the same card twice.
//!
//! The sound stays the main window's, so it never doubles either.
//!
//! A click (on the card, or on the Windows notification) comes back through
//! `activate`, which brings the main window forward and tells it which
//! notification was clicked; the action itself (open the stream, the whisper,
//! the drops page) stays with the main window, which is the one that can
//! perform it.
//!
//! A Windows notification can outlive the process that showed it (it waits in
//! Action Center), so each one also carries its action as data (`NoticeAction`)
//! and, for whispers and chat mentions, a reply target (`NoticeReply`).
//!
//! A click is a `streamnook://notify?a=...` link (`ToastArgs::to_url`), which
//! Windows opens like any other StreamNook link: it reaches the running app
//! through single-instance, or starts it. So a click works after the app closed
//! and from a portable copy, with nothing registered beyond the link scheme the
//! app already owns. A click the main window no longer knows the id of runs the
//! data instead, through a pending slot the page takes exactly once.
//!
//! Every click that carries something to run takes a stamp from the same counter
//! as a stored link, the moment it reaches Rust, and the page reports that stamp
//! back (`notice_opened`) once the click opened something. A link stored before
//! the click is then dropped; one stored after it stays.
//!
//! A reply typed into the notification arrives through the toast's own event
//! while this process runs (a link cannot carry typed text), and is sent from
//! here without opening anything.

use std::collections::VecDeque;
use std::sync::Mutex;

use crate::rt::AppHandle;
use crate::services::i18n::{t, t_args};
use crate::services::inbound_link::{next_arrival, PendingLink};
use once_cell::sync::Lazy;
use serde::{Deserialize, Serialize};
use sn_i18n::FluentValue;
use tauri::{Emitter, Manager};

/// To the chosen MultiChat window: show this card.
pub const SHOW_EVENT: &str = "mirrored-notification";
/// To the main window: the notification with this id was clicked.
pub const ACTIVATE_EVENT: &str = "mirrored-notification-activate";
/// To the main window: a notification action is waiting in
/// `take_notice_action`.
pub const ACTION_PENDING_EVENT: &str = "notice-action-pending";

const MULTICHAT_PREFIX: &str = "multichat-";
const MAX_TITLE: usize = 120;
const MAX_BODY: usize = 240;
/// A reply typed into a notification, at most what chat and whispers accept.
const MAX_REPLY: usize = 500;
/// The key a Windows notification's reply box carries its text under.
pub const REPLY_INPUT: &str = "reply";
/// Toast arguments carry this prefix and a JSON `ToastArgs`.
const ARGS_PREFIX: &str = "sn1:";
/// `streamnook://notify?a=<base64url JSON ToastArgs>`: a notification's click.
const LINK_HOST: &str = "notify";
/// Ids of notifications the main window announced this run and still holds an
/// action for (it keeps a handful; this keeps a few more).
const PAGE_IDS_KEPT: usize = 32;

/// What clicking a notification does, as data, so it still works after a
/// restart.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "camelCase", rename_all_fields = "camelCase")]
pub enum NoticeAction {
    /// Open this stream (a `startStream` key: a Twitch login or `provider:channel`).
    Watch { channel: String },
    /// Open the whisper thread with this person.
    Whisper { user_id: String, login: String, name: String, avatar: Option<String> },
    /// Open the drops page.
    Drops,
    /// Open the badges page, on `tab` when one is named (`twitch-emotes`),
    /// optionally focusing a specific badge key (`set_id/version`).
    Badges {
        #[serde(default, skip_serializing_if = "Option::is_none")]
        tab: Option<String>,
        #[serde(default, skip_serializing_if = "Option::is_none")]
        badge_key: Option<String>,
    },
    /// Show what is new in this version.
    Changelog { version: Option<String> },
    /// Open this channel (a Twitch login) with its rewards showing.
    Rewards { channel: String },
    /// Open Settings on this tab.
    Settings { tab: String },
    /// Open the chat this mentions-inbox entry is in, at its message.
    /// `channel` is the entry's `open_key` (a `startStream` key) for when the
    /// entry is gone by the time the notification is clicked.
    Mention { id: String, channel: String },
    /// Open the Emote Collection in the focused Twitch chat; with no Twitch
    /// chat open, open `channel`'s chat (a Twitch login) first.
    Legendary { channel: Option<String> },
}

/// Who a reply typed into the notification goes to.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "camelCase", rename_all_fields = "camelCase")]
pub enum NoticeReply {
    /// A whisper back to this person, from the account it came to (`owner_id`;
    /// a reply after switching accounts is refused).
    Whisper {
        user_id: String,
        login: String,
        name: String,
        avatar: Option<String>,
        #[serde(default)]
        owner_id: Option<String>,
        #[serde(default)]
        owner_name: Option<String>,
    },
    /// A Twitch chat reply, threaded under message `parent_id` in `channel`.
    Chat { channel: String, broadcaster_id: Option<String>, parent_id: String, to_name: String },
}

impl NoticeReply {
    /// The reply box's hint.
    pub fn placeholder(&self) -> String {
        match self {
            NoticeReply::Whisper { name, .. } => {
                t_args("rs-notification-mirror-whisper-placeholder", &[("name", FluentValue::from(name.as_str()))])
            }
            NoticeReply::Chat { to_name, .. } => {
                t_args("rs-notification-mirror-reply-placeholder", &[("name", FluentValue::from(to_name.as_str()))])
            }
        }
    }
}

/// What a toast hands back when it is used: which notification, what it does,
/// and whether this was its Send button.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ToastArgs {
    pub id: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub action: Option<NoticeAction>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub reply: Option<NoticeReply>,
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    pub send: bool,
}

impl ToastArgs {
    pub fn encode(&self) -> String {
        format!("{ARGS_PREFIX}{}", serde_json::to_string(self).unwrap_or_default())
    }

    pub fn decode(raw: &str) -> Option<Self> {
        serde_json::from_str(raw.trim().strip_prefix(ARGS_PREFIX)?).ok()
    }

    /// The click as a link Windows opens like any other StreamNook link.
    pub fn to_url(&self) -> String {
        use base64::Engine;
        let json = serde_json::to_vec(self).unwrap_or_default();
        format!(
            "streamnook://{LINK_HOST}?a={}",
            base64::engine::general_purpose::URL_SAFE_NO_PAD.encode(json)
        )
    }

    /// Read a notification link. Anything can open a `streamnook://` link, so
    /// what comes back is only ever a click: a link never sends a reply.
    pub fn from_url(url: &url::Url) -> Option<Self> {
        use base64::Engine;
        if url.scheme() != "streamnook" || url.host_str() != Some(LINK_HOST) {
            return None;
        }
        let a = url.query_pairs().find(|(k, _)| k == "a")?.1;
        let json = base64::engine::general_purpose::URL_SAFE_NO_PAD.decode(a.as_bytes()).ok()?;
        let mut args: ToastArgs = serde_json::from_slice(&json).ok()?;
        args.send = false;
        Some(args)
    }
}

/// True for a `streamnook://notify` link, which is a notification's click and
/// never a channel to watch.
pub fn is_notice_url(url: &url::Url) -> bool {
    url.scheme() == "streamnook" && url.host_str() == Some(LINK_HOST)
}

/// A notification's click arrived as a link (the running app, or the one it
/// just started). Unreadable links are dropped.
pub fn on_notice_url(app: &AppHandle, url: &url::Url) {
    match ToastArgs::from_url(url) {
        Some(args) => on_activated(app, &args.encode(), None),
        None => log::debug!("[NotificationMirror] ignored an unreadable notification link"),
    }
}

static PAGE_IDS: Lazy<Mutex<VecDeque<String>>> = Lazy::new(|| Mutex::new(VecDeque::new()));
/// The action a click left for the page, with the stamp the click took when it
/// reached Rust (`take_notice_action` hands both over once).
static PENDING: Lazy<Mutex<Option<(NoticeAction, u64)>>> = Lazy::new(|| Mutex::new(None));

/// What the main window hears when a notification is clicked: which one, and the
/// stamp the click took on arrival. The page reports that stamp back through
/// `notice_opened` once the click opened something.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ActivatePayload {
    pub id: String,
    pub seq: u64,
}

/// The action a click left for the page, with that click's stamp.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TakenNotice {
    pub action: NoticeAction,
    pub seq: u64,
}

fn remember_page_id(id: &str) {
    let mut ids = PAGE_IDS.lock().unwrap_or_else(|e| e.into_inner());
    ids.push_back(id.to_string());
    while ids.len() > PAGE_IDS_KEPT {
        ids.pop_front();
    }
}

fn page_knows(id: &str) -> bool {
    PAGE_IDS.lock().unwrap_or_else(|e| e.into_inner()).iter().any(|k| k == id)
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MirroredNotice {
    pub id: String,
    /// The notification centre's type name (`live`, `whisper`, `drops`, ...);
    /// picks the glyph when there is no picture.
    pub kind: String,
    pub title: String,
    #[serde(default)]
    pub body: String,
    /// A quieter line above the body: the message a reply answers (yours).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub quote: Option<String>,
    #[serde(default)]
    pub image_url: Option<String>,
    /// Round picture (a person) rather than a square one (box art, a badge).
    #[serde(default)]
    pub round_image: bool,
    /// What a click does, in words ("Watch", "Reply"). None = not clickable.
    #[serde(default)]
    pub action_label: Option<String>,
    /// The click's action as data, for a notification used after a restart.
    #[serde(default)]
    pub action: Option<NoticeAction>,
    /// Where a reply typed into the notification goes. None = no reply box.
    #[serde(default)]
    pub reply: Option<NoticeReply>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
struct Candidate {
    label: String,
    on_screen: bool,
    focused: bool,
}

/// What the main window is doing, as far as being seen goes.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
struct Main {
    on_screen: bool,
    focused: bool,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) enum Route {
    /// The viewer can already see it in the main window, or nowhere can.
    Nowhere,
    /// The operating system's own notification.
    System,
    /// A card in this MultiChat window.
    MultiChat(String),
}

fn route(main: Main, system_on: bool, mut candidates: Vec<Candidate>) -> Route {
    if main.on_screen && main.focused {
        return Route::Nowhere;
    }
    if system_on {
        return Route::System;
    }
    if main.on_screen {
        return Route::Nowhere;
    }
    candidates.retain(|c| c.on_screen);
    candidates.sort_by(|a, b| b.focused.cmp(&a.focused).then_with(|| a.label.cmp(&b.label)));
    candidates
        .into_iter()
        .next()
        .map_or(Route::Nowhere, |c| Route::MultiChat(c.label))
}

pub(crate) fn on_screen(window: &crate::rt::WebviewWindow) -> bool {
    window.is_visible().unwrap_or(false) && !window.is_minimized().unwrap_or(true)
}

fn clamp(text: &mut String, max: usize) {
    if text.chars().count() > max {
        *text = text.chars().take(max - 1).collect::<String>() + "\u{2026}";
    }
}

fn system_notifications_on(app: &AppHandle) -> bool {
    let state = app.state::<crate::models::settings::AppState>();
    let s = state.settings.lock().unwrap_or_else(|e| e.into_inner());
    s.live_notifications.enabled && s.live_notifications.use_native_notifications
}

/// Show `notice` wherever the viewer will see it (see `route`). Returns
/// `"system"`, the MultiChat label it went to, or None when nobody needed it.
/// The main window keeps the action for this id, so a click it can still map
/// runs its own action rather than the data.
#[tauri::command]
pub async fn mirror_notification(app: AppHandle, notice: MirroredNotice) -> Option<String> {
    let id = notice.id.clone();
    let shown = deliver(app, notice).await;
    if shown.is_some() {
        remember_page_id(&id);
    }
    shown
}

/// Where a notification raised now would go. A caller with work to do before
/// it can say anything (drawing a picture) asks first, and skips the work
/// when the answer is nowhere.
pub(crate) fn current_route(app: &AppHandle) -> Route {
    let windows = app.webview_windows();
    let main = windows
        .get("main")
        .map(|w| Main { on_screen: on_screen(w), focused: w.is_focused().unwrap_or(false) })
        .unwrap_or(Main { on_screen: false, focused: false });
    let candidates = windows
        .iter()
        .filter(|(label, _)| label.starts_with(MULTICHAT_PREFIX))
        .map(|(label, w)| Candidate {
            label: label.clone(),
            on_screen: on_screen(w),
            focused: w.is_focused().unwrap_or(false),
        })
        .collect();
    route(main, system_notifications_on(app), candidates)
}

/// Route a notification Rust raised itself (a chat mention): the same places,
/// with only its data to act on.
pub async fn deliver(app: AppHandle, notice: MirroredNotice) -> Option<String> {
    deliver_with(app, notice, None).await
}

/// `deliver`, with what more a system notification can carry. A quiet one
/// (an Action Center update that never pops up) has no MultiChat card.
pub async fn deliver_with(
    app: AppHandle,
    mut notice: MirroredNotice,
    rich: Option<crate::services::system_notify::RichToast>,
) -> Option<String> {
    clamp(&mut notice.title, MAX_TITLE);
    clamp(&mut notice.body, MAX_BODY);
    match current_route(&app) {
        Route::Nowhere => None,
        Route::System => {
            crate::services::system_notify::show_with(app, notice, rich).await;
            Some("system".into())
        }
        Route::MultiChat(_) if rich.as_ref().is_some_and(|r| r.quiet) => None,
        Route::MultiChat(target) => {
            if let Err(e) = app.emit_to(target.as_str(), SHOW_EVENT, &notice) {
                log::debug!("[NotificationMirror] emit to {target} failed: {e}");
                return None;
            }
            Some(target)
        }
    }
}

/// The Settings test: a sample system notification, whichever window is in use.
#[tauri::command]
pub async fn test_system_notification(app: AppHandle) {
    let notice = MirroredNotice {
        id: "system-test".into(),
        kind: "update".into(),
        title: "StreamNook".into(),
        body: t("rs-notification-mirror-test-body"),
        quote: None,
        image_url: None,
        round_image: false,
        action_label: None,
        action: None,
        reply: None,
    };
    crate::services::system_notify::show(app, notice).await;
}

/// Whether the system lets StreamNook show its notifications: `granted`,
/// `denied`, or `default` while it has not asked. Only macOS asks, and with
/// `ask` it shows its prompt then; Windows and Linux always answer `granted`.
#[tauri::command]
pub async fn system_notification_permission(ask: bool) -> String {
    crate::services::system_notify::permission(ask).await.as_str().to_string()
}

/// Open the system's own notification settings, where a refusal is undone.
#[tauri::command]
pub fn open_system_notification_settings(app: AppHandle) -> Result<(), String> {
    use tauri_plugin_opener::OpenerExt;
    let url = crate::services::system_notify::settings_url().ok_or("No notification settings to open here")?;
    app.opener().open_url(url, None::<String>).map_err(|e| format!("Could not open notification settings: {e}"))
}

/// Bring the main window forward and let it run notification `id`'s action.
/// Shared by the MultiChat card and the Windows notification's click. `seq` is
/// the click's stamp: the page reports it back through `notice_opened` once the
/// click opened something.
pub fn activate(app: &AppHandle, id: &str, seq: u64) {
    crate::show_main_window(app);
    let payload = ActivatePayload { id: id.to_string(), seq };
    if let Err(e) = app.emit_to("main", ACTIVATE_EVENT, payload) {
        log::debug!("[NotificationMirror] activate emit failed: {e}");
    }
}

/// A MultiChat card was clicked. A card raised by Rust (a mention) has no
/// action in the page, so its data runs instead. The click takes its stamp as it
/// arrives, before either path can open anything.
#[tauri::command]
pub fn open_mirrored_notification(app: AppHandle, id: String, action: Option<NoticeAction>) {
    let seq = next_arrival();
    if page_knows(&id) || action.is_none() {
        activate(&app, &id, seq);
    } else {
        run_action(&app, action, Some(seq));
    }
}

/// What a Windows notification's arguments and typed text mean.
#[derive(Debug, PartialEq)]
enum Use {
    /// Send this text to the reply target; nothing opens.
    Reply(NoticeReply, String),
    /// The main window still holds this id's action.
    PageAction(String),
    /// Run the action from the data (or just open, when there is none).
    Data(Option<NoticeAction>),
    /// Nothing to do (an empty reply, unreadable arguments).
    Ignore,
}

fn interpret(args: &str, text: Option<String>, page_knows: impl Fn(&str) -> bool) -> Use {
    let Some(args) = ToastArgs::decode(args) else {
        return Use::Ignore;
    };
    if args.send {
        let text = text.map(|t| t.trim().to_string()).unwrap_or_default();
        return match args.reply {
            // A whisper goes as typed: the send refuses an over-long one and
            // the failure notice says why. A chat reply keeps chat's cut.
            Some(target @ NoticeReply::Whisper { .. }) if !text.is_empty() => Use::Reply(target, text),
            Some(target) if !text.is_empty() => Use::Reply(target, text.chars().take(MAX_REPLY).collect()),
            _ => Use::Ignore,
        };
    }
    if page_knows(&args.id) {
        Use::PageAction(args.id)
    } else {
        Use::Data(args.action)
    }
}

/// A Windows notification was used: a click (through its link) or a typed
/// reply (through the toast's own event, while this process runs).
pub fn on_activated(app: &AppHandle, args: &str, text: Option<String>) {
    let used = interpret(args, text, page_knows);
    log::info!(
        "[NotificationMirror] notification used: {}",
        match &used {
            Use::Reply(..) => "reply",
            Use::PageAction(_) => "click (page action)",
            Use::Data(Some(_)) => "click (action from data)",
            Use::Data(None) => "click (open)",
            Use::Ignore => "ignored",
        }
    );
    match used {
        Use::Reply(target, text) => {
            let app = app.clone();
            tauri::async_runtime::spawn(async move { send_reply(app, target, text).await });
        }
        Use::PageAction(id) => {
            let seq = next_arrival();
            activate(app, &id, seq);
        }
        Use::Data(action) => {
            // A click that carries an action takes a stamp; a bare open (no
            // action) has nothing to report and takes none.
            let seq = action.as_ref().map(|_| next_arrival());
            run_action(app, action, seq);
        }
        Use::Ignore => {}
    }
}

/// Open the main window and leave `action` for it, with the click's stamp. The
/// page takes it once, on this event or on mount (a click that started the
/// app), never twice. A bare open has no action and no stamp.
fn run_action(app: &AppHandle, action: Option<NoticeAction>, seq: Option<u64>) {
    crate::show_main_window(app);
    if let Some(action) = action {
        stash_action(action, seq.unwrap_or_else(next_arrival));
        let _ = app.emit_to("main", ACTION_PENDING_EVENT, ());
    }
}

/// Leave `action` and its click's stamp for the page; a newer click replaces an
/// older one.
fn stash_action(action: NoticeAction, seq: u64) {
    *PENDING.lock().unwrap_or_else(|e| e.into_inner()) = Some((action, seq));
}

/// The notification action waiting for the main window, if any, with the stamp
/// its click took.
#[tauri::command]
pub fn take_notice_action() -> Option<TakenNotice> {
    PENDING
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .take()
        .map(|(action, seq)| TakenNotice { action, seq })
}

/// The page ran a notification's action and it opened something: a link stored
/// before that click must not open over it. Clears the waiting link only when its
/// stamp is older than `seq`, so a link that arrived after the click stays. A
/// click that opened nothing never reports, so nothing is cleared on a guess.
#[tauri::command]
pub fn notice_opened(app: AppHandle, seq: u64) {
    if let Some(slot) = app.try_state::<PendingLink>() {
        slot.drop_if_older(seq);
    }
}

/// Send a reply typed into a notification. A failure is said in a
/// notification of its own, since nothing else is on screen.
async fn send_reply(app: AppHandle, target: NoticeReply, text: String) {
    let result = if std::env::var_os("SN_NOTIFY_DRY_RUN").is_some() {
        log::info!("[NotificationMirror] dry run: reply {target:?} with {} chars", text.chars().count());
        Ok(())
    } else {
        match &target {
            NoticeReply::Whisper { user_id, login, name, avatar, owner_id, owner_name } => {
                crate::services::whisper_send::reply_from_notification(
                    owner_id.clone(),
                    owner_name.clone(),
                    user_id,
                    login,
                    name,
                    avatar.clone(),
                    text,
                )
                .await
            }
            NoticeReply::Chat { channel, broadcaster_id, parent_id, .. } => {
                send_chat_reply(&app, channel, broadcaster_id.as_deref(), parent_id, &text).await
            }
        }
    };
    if let Err(e) = result {
        log::warn!("[NotificationMirror] reply failed: {e}");
        let to = match &target {
            NoticeReply::Whisper { name, .. } => name.clone(),
            NoticeReply::Chat { to_name, .. } => to_name.clone(),
        };
        let notice = MirroredNotice {
            id: format!("reply-failed-{}", chrono::Utc::now().timestamp_millis()),
            kind: "update".into(),
            title: t_args("rs-notification-mirror-reply-failed-title", &[("name", FluentValue::from(to.as_str()))]),
            body: e,
            quote: None,
            image_url: None,
            round_image: false,
            action_label: None,
            action: None,
            reply: None,
        };
        crate::services::system_notify::show(app, notice).await;
    }
}

async fn send_chat_reply(
    app: &AppHandle,
    channel: &str,
    broadcaster_id: Option<&str>,
    parent_id: &str,
    text: &str,
) -> Result<(), String> {
    // A typed cheer would go out as plain text and spend nothing; cheering
    // needs the confirm card in the app.
    let state = app.state::<crate::models::settings::AppState>();
    if crate::services::bits::typed_cheer(&state.twitch_auth, text, channel, broadcaster_id, true).await.is_some() {
        return Err(t("rs-notification-mirror-cheers-in-chat"));
    }
    crate::services::chat_service::ChatService::send_message(
        text,
        Some(parent_id),
        Some(channel),
        broadcaster_id,
        None,
        None,
        None,
    )
    .await
    .map_err(|e| e.to_string())
    .and_then(|sent| match sent.is_sent {
        true => Ok(()),
        false => Err(sent.drop_reason.unwrap_or_else(|| t("rs-notification-mirror-message-rejected"))),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn c(label: &str, on_screen: bool, focused: bool) -> Candidate {
        Candidate { label: label.into(), on_screen, focused }
    }

    const IN_USE: Main = Main { on_screen: true, focused: true };
    const BEHIND: Main = Main { on_screen: true, focused: false };
    const AWAY: Main = Main { on_screen: false, focused: false };

    #[test]
    fn nowhere_while_main_is_in_use() {
        assert_eq!(route(IN_USE, true, vec![c("multichat-default", true, true)]), Route::Nowhere);
        assert_eq!(route(IN_USE, false, vec![c("multichat-default", true, true)]), Route::Nowhere);
    }

    #[test]
    fn system_whenever_main_is_not_in_use() {
        assert_eq!(route(BEHIND, true, vec![]), Route::System);
        // One place: the system notification replaces the MultiChat card.
        assert_eq!(route(AWAY, true, vec![c("multichat-default", true, true)]), Route::System);
    }

    #[test]
    fn without_system_a_visible_main_keeps_it() {
        assert_eq!(route(BEHIND, false, vec![c("multichat-default", true, true)]), Route::Nowhere);
    }

    #[test]
    fn nowhere_when_no_multichat_is_on_screen() {
        assert_eq!(route(AWAY, false, vec![]), Route::Nowhere);
        assert_eq!(route(AWAY, false, vec![c("multichat-default", false, false)]), Route::Nowhere);
    }

    #[test]
    fn exactly_one_window_focused_first() {
        let picked = route(AWAY, false, vec![c("multichat-default", true, false), c("multichat-w2", true, true)]);
        assert_eq!(picked, Route::MultiChat("multichat-w2".into()));
    }

    #[test]
    fn unfocused_falls_back_to_first_label() {
        let picked = route(
            AWAY,
            false,
            vec![c("multichat-w2", true, false), c("multichat-default", true, false), c("multichat-w3", false, true)],
        );
        assert_eq!(picked, Route::MultiChat("multichat-default".into()));
    }

    fn chat_reply() -> NoticeReply {
        NoticeReply::Chat {
            channel: "somechannel".into(),
            broadcaster_id: Some("123".into()),
            parent_id: "abc-def".into(),
            to_name: "Viewer".into(),
        }
    }

    #[test]
    fn toast_args_round_trip_and_reject_anything_else() {
        let args = ToastArgs {
            id: "mention-1".into(),
            action: Some(NoticeAction::Watch { channel: "somechannel".into() }),
            reply: Some(chat_reply()),
            send: true,
        };
        let raw = args.encode();
        assert!(raw.starts_with("sn1:{"));
        assert_eq!(ToastArgs::decode(&raw), Some(args));
        assert_eq!(ToastArgs::decode("open"), None);
        assert_eq!(ToastArgs::decode(""), None);
        // The page's camelCase shape, as the TS side sends it.
        let from_page: NoticeAction =
            serde_json::from_str(r#"{"type":"whisper","userId":"9","login":"a","name":"A","avatar":null}"#).unwrap();
        assert!(matches!(from_page, NoticeAction::Whisper { ref user_id, .. } if user_id == "9"));
    }

    #[test]
    fn a_click_link_round_trips_but_never_sends() {
        let args = ToastArgs {
            id: "mirror-7".into(),
            action: Some(NoticeAction::Changelog { version: Some("8.8.12".into()) }),
            reply: Some(chat_reply()),
            send: true,
        };
        let url = url::Url::parse(&args.to_url()).unwrap();
        assert!(is_notice_url(&url));
        assert!(url.as_str().starts_with("streamnook://notify?a="));
        let back = ToastArgs::from_url(&url).unwrap();
        assert_eq!(back.id, "mirror-7");
        assert_eq!(back.action, args.action);
        assert!(!back.send, "a link must never send a reply");
        // A share link and junk are not notification links.
        assert!(!is_notice_url(&url::Url::parse("streamnook://watch/xqc").unwrap()));
        assert!(ToastArgs::from_url(&url::Url::parse("streamnook://notify?a=%%%").unwrap()).is_none());
        assert!(ToastArgs::from_url(&url::Url::parse("streamnook://notify").unwrap()).is_none());
    }

    #[test]
    fn a_send_needs_text_and_a_target() {
        let send = ToastArgs { id: "w".into(), action: None, reply: Some(chat_reply()), send: true }.encode();
        assert_eq!(
            interpret(&send, Some("  hi there  ".into()), |_| false),
            Use::Reply(chat_reply(), "hi there".into())
        );
        assert_eq!(interpret(&send, Some("   ".into()), |_| false), Use::Ignore);
        assert_eq!(interpret(&send, None, |_| false), Use::Ignore);
        let no_target = ToastArgs { id: "w".into(), action: None, reply: None, send: true }.encode();
        assert_eq!(interpret(&no_target, Some("hi".into()), |_| false), Use::Ignore);
        let long = "x".repeat(MAX_REPLY + 50);
        assert!(matches!(interpret(&send, Some(long), |_| false), Use::Reply(_, t) if t.chars().count() == MAX_REPLY));
    }

    #[test]
    fn a_whisper_reply_is_never_cut() {
        let whisper = NoticeReply::Whisper {
            user_id: "1000000000".into(),
            login: "pebble".into(),
            name: "Pebble".into(),
            avatar: None,
            owner_id: Some("99999999".into()),
            owner_name: Some("Otter".into()),
        };
        let send = ToastArgs { id: "w".into(), action: None, reply: Some(whisper), send: true }.encode();
        let long = "x".repeat(MAX_REPLY + 50);
        assert!(matches!(interpret(&send, Some(long), |_| false), Use::Reply(_, t) if t.chars().count() == MAX_REPLY + 50));
    }

    #[test]
    fn an_old_whisper_reply_without_an_owner_still_reads() {
        let old: NoticeReply =
            serde_json::from_str(r#"{"type":"whisper","userId":"9","login":"a","name":"A","avatar":null}"#).unwrap();
        assert!(matches!(old, NoticeReply::Whisper { owner_id: None, .. }));
    }

    #[test]
    fn a_legendary_click_round_trips_with_the_page() {
        for raw in [r#"{"type":"legendary","channel":"somechannel"}"#, r#"{"type":"legendary","channel":null}"#] {
            let from_page: NoticeAction = serde_json::from_str(raw).unwrap();
            assert_eq!(serde_json::to_string(&from_page).unwrap(), raw);
        }
        let args = ToastArgs {
            id: "legendary-chests-1-42".into(),
            action: Some(NoticeAction::Legendary { channel: Some("somechannel".into()) }),
            reply: None,
            send: false,
        };
        let url = url::Url::parse(&args.to_url()).unwrap();
        assert_eq!(ToastArgs::from_url(&url).unwrap().action, args.action);
    }

    #[test]
    fn a_click_runs_the_page_action_while_the_page_has_it() {
        let watch = Some(NoticeAction::Watch { channel: "x".into() });
        let click = ToastArgs { id: "mirror-1".into(), action: watch.clone(), reply: None, send: false }.encode();
        assert_eq!(interpret(&click, None, |id| id == "mirror-1"), Use::PageAction("mirror-1".into()));
        // After a restart the page knows nothing: the data runs.
        assert_eq!(interpret(&click, None, |_| false), Use::Data(watch));
        // Text typed but the body clicked: still a click.
        assert!(matches!(interpret(&click, Some("hi".into()), |_| false), Use::Data(_)));
    }

    #[test]
    fn clamp_counts_chars_not_bytes() {
        let mut s = "\u{e9}".repeat(10);
        clamp(&mut s, 5);
        assert_eq!(s.chars().count(), 5);
        assert!(s.ends_with('\u{2026}'));
        let mut short = String::from("ok");
        clamp(&mut short, 5);
        assert_eq!(short, "ok");
    }

    #[test]
    fn the_activate_event_carries_the_id_and_the_stamp() {
        // Fails without the change: the event's payload was the bare id string, so
        // the page had no stamp to report back and `ActivatePayload` did not exist.
        let payload = ActivatePayload { id: "mirror-1".into(), seq: 6 };
        assert_eq!(serde_json::to_string(&payload).unwrap(), r#"{"id":"mirror-1","seq":6}"#);
        let back: ActivatePayload = serde_json::from_str(r#"{"id":"mirror-1","seq":6}"#).unwrap();
        assert_eq!(back, payload);
    }

    #[test]
    fn a_taken_action_carries_its_clicks_stamp_and_is_taken_once() {
        // Fails without the change: `take_notice_action` returned the bare action,
        // so the page could not report which click opened it. This is the only
        // test that touches `PENDING`, so it needs no lock.
        assert!(take_notice_action().is_none(), "nothing waits before a click leaves one");
        stash_action(NoticeAction::Drops, 6);
        let taken = take_notice_action().expect("the click's action is waiting");
        assert_eq!(serde_json::to_string(&taken).unwrap(), r#"{"action":{"type":"drops"},"seq":6}"#);
        assert!(take_notice_action().is_none(), "the page takes it once");

        // A newer click replaces an older one and brings its own stamp.
        stash_action(NoticeAction::Badges { tab: None, badge_key: None }, 7);
        let whisper = NoticeAction::Whisper {
            user_id: "9".into(),
            login: "a".into(),
            name: "A".into(),
            avatar: None,
        };
        stash_action(whisper, 8);
        let newest = take_notice_action().expect("the newer click's action is waiting");
        assert_eq!(newest.seq, 8);
        assert_eq!(
            serde_json::to_string(&newest).unwrap(),
            r#"{"action":{"type":"whisper","userId":"9","login":"a","name":"A","avatar":null},"seq":8}"#
        );
        assert!(take_notice_action().is_none());
    }

    #[test]
    fn a_badges_click_keeps_reading_without_a_tab_and_carries_one_when_named() {
        let old: NoticeAction = serde_json::from_str(r#"{"type":"badges"}"#).unwrap();
        assert_eq!(old, NoticeAction::Badges { tab: None, badge_key: None });
        assert_eq!(serde_json::to_string(&old).unwrap(), r#"{"type":"badges"}"#);
        let emotes = NoticeAction::Badges { tab: Some("twitch-emotes".into()), badge_key: None };
        assert_eq!(serde_json::to_string(&emotes).unwrap(), r#"{"type":"badges","tab":"twitch-emotes"}"#);
        let keyed = NoticeAction::Badges { tab: Some("twitch-badges".into()), badge_key: Some("a/1".into()) };
        assert_eq!(serde_json::to_string(&keyed).unwrap(), r#"{"type":"badges","tab":"twitch-badges","badgeKey":"a/1"}"#);
    }

    #[test]
    fn the_notice_wire_shapes_match_the_shared_fixture() {
        // Fails without the change: neither struct existed, and the fixture's `notice` case is
        // the one file the page-side readers and these structs both answer to.
        let fixture: serde_json::Value =
            serde_json::from_str(include_str!("../../tests/fixtures/inbound_link.json")).unwrap();
        let activate = &fixture["notice"]["activate"];
        let payload: ActivatePayload = serde_json::from_value(activate.clone()).unwrap();
        assert_eq!(&serde_json::to_value(&payload).unwrap(), activate);
        let taken = &fixture["notice"]["taken"];
        let notice: TakenNotice = serde_json::from_value(taken.clone()).unwrap();
        assert_eq!(&serde_json::to_value(&notice).unwrap(), taken);
    }
}
