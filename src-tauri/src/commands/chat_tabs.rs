//! The phone chats (under the player and on the Chats screen) and the "Add a
//! chat" sheet. The rules live in `services::chat_tabs`; every change is
//! emitted as `chat-tabs` and answers which rooms the shell must join and leave.

use crate::models::settings::{AppState, LinkMember};
use crate::models::stream::TwitchStream;
use crate::rt::AppHandle;
use crate::services::channel_link_service as links;
use crate::services::chat_tabs::{self, ChatRoomInput, ChatTab, ChatTabsChange, ChatTabsView};
use crate::services::providers::key::same_channel;
use crate::services::providers::watch_urls::{classify, WatchTarget};
use serde::Serialize;
use std::sync::OnceLock;
use tauri::{Emitter, State};

static APP: OnceLock<AppHandle> = OnceLock::new();
static MENTIONS_FEED: std::sync::Once = std::sync::Once::new();

/// Every open tab's unread count, read from the mentions inbox. A room with
/// none gets 0, so reading it there clears the tab.
fn push_mention_counts() {
    let counts = crate::services::mention_inbox::unread_by_room();
    for tab in chat_tabs::view().tabs {
        let channel = tab.tab.channel;
        note_mentions(&channel, counts.get(&channel).copied().unwrap_or(0));
    }
}

/// From the first tab change on: the tabs follow the mentions inbox's counts.
fn ensure_mentions_feed() {
    MENTIONS_FEED.call_once(|| {
        let mut rx = crate::services::mention_inbox::watch_unread();
        tauri::async_runtime::spawn(async move {
            loop {
                rx.borrow_and_update();
                push_mention_counts();
                if rx.changed().await.is_err() {
                    break;
                }
            }
        });
    });
}

fn emit(app: &AppHandle, view: &ChatTabsView) {
    let _ = APP.set(app.clone());
    if let Err(e) = app.emit(chat_tabs::EVENT, view) {
        log::debug!("[ChatTabs] emit failed: {e}");
    }
}

/// Sends a change's view, and keeps the live line of every Twitch room joined
/// or left with it: the tabs' live dots and the Chats screen's play pill read
/// it, and `channel_state` batches every watched room into one poll a minute.
/// Other platforms ride the live poller, which reads the tabs itself.
fn settle(app: &AppHandle, change: &ChatTabsChange) {
    emit(app, &change.view);
    ensure_mentions_feed();
    // A room just opened shows the mentions it already has.
    if !change.acquire.is_empty() {
        let counts = crate::services::mention_inbox::unread_by_room();
        for tab in &change.acquire {
            note_mentions(&tab.channel, counts.get(&tab.channel).copied().unwrap_or(0));
        }
    }
    let watch = |tab: &ChatTab| tab.provider == "twitch" && tab.channel_id.as_deref().is_some_and(|id| !id.is_empty());
    let join: Vec<ChatTab> = change.acquire.iter().filter(|t| watch(t)).cloned().collect();
    let leave: Vec<ChatTab> = change.release.iter().filter(|t| watch(t)).cloned().collect();
    if !join.is_empty() || !leave.is_empty() {
        tauri::async_runtime::spawn(async move {
            for tab in leave {
                crate::services::channel_state::unwatch(&tab.login, true).await;
            }
            for tab in join {
                let id = tab.channel_id.clone().unwrap_or_default();
                let state = crate::services::channel_state::watch(&tab.login, &id, true).await;
                if let Some(live) = crate::services::channel_state::is_live(&tab.login).await {
                    note_live(&tab.channel, live, state.viewer_count);
                }
            }
        });
    }
    crate::services::chat_dock_live::wake();
}

/// A room's live line moved (`channel_state` for Twitch, the live poller for
/// other platforms); a tab showing it is redrawn.
pub fn note_live(channel: &str, live: bool, viewer_count: Option<u64>) {
    let (change, changed) = chat_tabs::apply(|t| (Default::default(), t.note_live(channel, live, viewer_count)));
    if let (true, Some(app)) = (changed, APP.get()) {
        emit(app, &change.view);
    }
}

/// Unread mentions in a room, from the mentions hub; feeds the tab's count and
/// the Chats tab's badge.
pub fn note_mentions(channel: &str, unread: u32) {
    let (change, changed) = chat_tabs::apply(|t| (Default::default(), t.note_mentions(channel, unread)));
    if let (true, Some(app)) = (changed, APP.get()) {
        emit(app, &change.view);
    }
}

/// The open rooms and the one on screen (the saved chats, restored, at launch).
/// Reading can restore another account's chats first: the rooms that leaves go
/// out with the answer for the shell to leave.
#[tauri::command]
pub fn chat_tabs_get(app: AppHandle) -> ChatTabsChange {
    let _ = APP.set(app.clone());
    ensure_mentions_feed();
    push_mention_counts();
    let (change, ()) = chat_tabs::apply_settled(|_| (Default::default(), ()));
    settle(&app, &change);
    change
}

/// Points the stream tab at the watched stream, or drops it with `None` when
/// the player closed (a kept one stays as one of your chats). `focus`: the
/// viewer opened this stream (`ChatTabs::open_stream`), so its tab goes on
/// screen even when it already showed it.
///
/// The stream tab is the chat of the streamer's "Chat from" platform when they
/// chose one (their Twitch chat beside their YouTube video), so the room it
/// points at can be another platform's than the stream's. Both phone shells
/// call this one command, so both follow the choice with no code of their own.
#[tauri::command]
pub async fn chat_tabs_sync_stream(
    app: AppHandle,
    room: Option<ChatRoomInput>,
    focus: Option<bool>,
    state: State<'_, AppState>,
) -> Result<ChatTabsChange, String> {
    *WATCHED.lock().unwrap_or_else(|e| e.into_inner()) = room.clone();
    let room = match room {
        Some(r) => Some(chat_room_for(&state, r).await),
        None => None,
    };
    Ok(sync_stream_now(&app, room, focus.unwrap_or(false)))
}

/// The stream the shell last pointed the stream tab at, as it named it: the
/// WATCHED stream, which is not always the room whose chat the tab shows.
static WATCHED: std::sync::Mutex<Option<ChatRoomInput>> = std::sync::Mutex::new(None);

fn watched() -> Option<ChatRoomInput> {
    WATCHED.lock().unwrap_or_else(|e| e.into_inner()).clone()
}

fn provider_of(room: &ChatRoomInput) -> String {
    room.provider.as_deref().map(str::trim).filter(|p| !p.is_empty()).unwrap_or("twitch").to_lowercase()
}

/// The room the stream tab shows for a watched stream: the streamer's chosen
/// "Chat from" platform, or the stream's own room when none is chosen (or the
/// choice is the stream itself).
async fn chat_room_for(state: &AppState, room: ChatRoomInput) -> ChatRoomInput {
    let provider = provider_of(&room);
    let from = {
        let Ok(settings) = state.settings.lock() else { return room };
        links::chat_from_member(&settings, &provider, &room.channel)
    };
    let Some(member) = from else { return room };
    if member.provider == provider && same_channel(&provider, &member.channel, &room.channel) {
        return room;
    }
    // A Twitch room carries its numeric id (Helix, points, pins); the choice
    // stores only the login. An open tab for it already knows it.
    let channel_id = if member.provider == "twitch" {
        let known = chat_tabs::view().tabs.into_iter().find_map(|t| {
            (t.tab.provider == "twitch" && t.tab.login.eq_ignore_ascii_case(&member.channel))
                .then_some(t.tab.channel_id)
                .flatten()
        });
        match known {
            Some(id) => Some(id),
            None => crate::services::twitch_service::TwitchService::get_user_by_login(&member.channel)
                .await
                .ok()
                .map(|u| u.id),
        }
    } else {
        None
    };
    ChatRoomInput {
        provider: Some(member.provider),
        channel: member.channel,
        channel_id,
        label: member.display_name,
        avatar: member.avatar,
    }
}

fn sync_stream_now(app: &AppHandle, room: Option<ChatRoomInput>, focus: bool) -> ChatTabsChange {
    let (change, ()) = chat_tabs::apply_settled(|t| {
        let fx = match room.as_ref() {
            Some(r) if focus => t.open_stream(r),
            r => t.sync_stream(r),
        };
        (fx, ())
    });
    settle(app, &change);
    change
}

/// One platform a phone's "Chat from" sheet offers.
#[derive(Serialize)]
pub struct ChatFromChoice {
    #[serde(flatten)]
    pub member: LinkMember,
    /// The chat the stream tab shows now.
    pub selected: bool,
    /// Switched off for every channel in Settings, so it cannot be picked.
    pub off: bool,
}

/// The platforms the streamer behind `(provider, channel)` is linked on, and
/// which one the phone's stream chat comes from: the viewer's choice, else the
/// platform being watched. Empty while nothing is linked. Addressed by any of
/// the streamer's channels, so asking from the room on screen works.
#[tauri::command]
pub fn get_chat_from_choices(
    provider: String,
    channel: String,
    state: State<'_, AppState>,
) -> Result<Vec<ChatFromChoice>, String> {
    let settings = state.settings.lock().map_err(|e| e.to_string())?;
    let Some(group) = links::group_for(&settings, &provider, &channel) else { return Ok(vec![]) };
    let chosen = links::chat_from_member(&settings, &provider, &channel);
    let watching = watched();
    let selected_key = chosen
        .as_ref()
        .map(|m| links::member_key(&m.provider, &m.channel))
        .or_else(|| {
            watching.as_ref().and_then(|w| {
                let wp = provider_of(w);
                group
                    .members
                    .iter()
                    .find(|m| m.provider == wp && same_channel(&wp, &m.channel, &w.channel))
                    .map(|m| links::member_key(&m.provider, &m.channel))
            })
        })
        .unwrap_or_else(|| links::member_key(&provider, &channel));
    Ok(group
        .members
        .into_iter()
        .map(|m| ChatFromChoice {
            selected: links::member_key(&m.provider, &m.channel).eq_ignore_ascii_case(&selected_key),
            off: settings.chat_blend.platforms.get(&m.provider) == Some(&false),
            member: m,
        })
        .collect())
}

/// Picks which linked platform's chat the stream tab shows for the streamer
/// behind `(provider, channel)`, and moves the tab there at once; `None` goes
/// back to the platform being watched. Nothing playing just remembers it.
#[tauri::command]
pub async fn chat_tabs_set_chat_from(
    app: AppHandle,
    provider: String,
    channel: String,
    member: Option<LinkMember>,
    state: State<'_, AppState>,
) -> Result<ChatTabsChange, String> {
    let snapshot = {
        let mut settings = state.settings.lock().map_err(|e| e.to_string())?;
        links::set_chat_from(
            &mut settings,
            &provider,
            &channel,
            member.as_ref().map(|m| (m.provider.as_str(), m.channel.as_str())),
        );
        settings.clone()
    };
    crate::commands::settings::write_settings_to_disk(&snapshot)?;
    let Some(stream) = watched() else {
        let (change, ()) = chat_tabs::apply_settled(|_| (Default::default(), ()));
        return Ok(change);
    };
    let room = chat_room_for(&state, stream).await;
    Ok(sync_stream_now(&app, Some(room), true))
}

/// Looks for the streamer on the other platforms for a phone's "Chat from"
/// sheet and answers what it found (Kick and YouTube channels that look like
/// them). Never linked on its own: the viewer says yes through
/// `update_channel_link` (see `channel_link_service::find_suggestions`).
#[tauri::command]
pub async fn chat_from_suggest(
    provider: String,
    channel: String,
    state: State<'_, AppState>,
) -> Result<Vec<links::LinkSuggestion>, String> {
    let settings = state.settings.lock().map_err(|e| e.to_string())?.clone();
    Ok(links::find_suggestions(&settings, &provider, &channel).await)
}

/// Opens a room as one of your chats and puts it on screen. A non-Twitch room
/// that knows only its slug gets its real name and picture from the platform
/// a moment later, as another `chat-tabs` event.
#[tauri::command]
pub fn chat_tabs_add(app: AppHandle, room: ChatRoomInput) -> ChatTabsChange {
    let (change, needs_meta) = chat_tabs::apply_settled(|t| t.add(&room));
    settle(&app, &change);
    if needs_meta {
        if let Some(tab) = chat_tabs::ChatTabs::tab_for(&room, false) {
            tauri::async_runtime::spawn(async move {
                match crate::commands::provider_browse::provider_channel_meta(tab.provider.clone(), tab.login.clone())
                    .await
                {
                    Ok(meta) => {
                        let (patched, changed) = chat_tabs::apply(|t| {
                            let changed = t.patch(&tab.channel, Some(meta.user_name), meta.profile_image_url);
                            (Default::default(), changed)
                        });
                        if changed {
                            emit(&app, &patched.view);
                        }
                    }
                    Err(e) => log::debug!("[ChatTabs] no channel meta for {}: {e}", tab.channel),
                }
            });
        }
    }
    change
}

/// Closes one of your chats (on the stream tab: stops keeping it).
#[tauri::command]
pub fn chat_tabs_remove(app: AppHandle, channel: String) -> ChatTabsChange {
    let (change, ()) = chat_tabs::apply_settled(|t| (t.remove(&channel), ()));
    settle(&app, &change);
    change
}

/// Picks the room shown under the stream's on a large window (two chats at once), or none. The
/// room on screen never changes.
#[tauri::command]
pub fn chat_tabs_set_second(app: AppHandle, room: Option<ChatRoomInput>) -> ChatTabsChange {
    let (change, ()) = chat_tabs::apply_settled(|t| (t.set_second(room.as_ref()), ()));
    settle(&app, &change);
    change
}

/// Swaps the two chats: the second room's stream becomes the watched one and the room watched
/// before stays as the second room. The shell then opens that stream in the player.
#[tauri::command]
pub fn chat_tabs_swap(app: AppHandle) -> ChatTabsChange {
    let (change, ()) = chat_tabs::apply_settled(|t| (t.swap(), ()));
    settle(&app, &change);
    change
}

/// Puts an open room on screen.
#[tauri::command]
pub fn chat_tabs_set_active(app: AppHandle, channel: String) -> ChatTabsChange {
    let (change, _) = chat_tabs::apply_settled(|t| (Default::default(), t.set_active(&channel)));
    settle(&app, &change);
    change
}

/// Joins every chat not joined yet: the Chats screen's first look. `resume` is
/// the return from the background, which joins only a parked list (Rust's own
/// state decides, never the page's copy of it).
#[tauri::command]
pub fn chat_tabs_connect(app: AppHandle, resume: Option<bool>) -> ChatTabsChange {
    let resume = resume.unwrap_or(false);
    let (change, ()) = chat_tabs::apply_settled(|t| (if resume { t.connect_parked() } else { t.connect() }, ()));
    settle(&app, &change);
    change
}

/// Leaves every chat after a while in the background with no player (Android).
#[tauri::command]
pub fn chat_tabs_park(app: AppHandle) -> ChatTabsChange {
    let (change, ()) = chat_tabs::apply_settled(|t| (t.park(), ()));
    settle(&app, &change);
    change
}

/// The rooms on screen right now (the Chats tab and the chat under the player),
/// empty when none is. Mentions arriving in a room you are looking at are read
/// already; the mentions hub takes this set as it is.
#[tauri::command]
pub fn chat_tabs_visible(rooms: Vec<String>) {
    let rooms: Vec<String> = rooms.into_iter().map(|r| r.trim().to_lowercase()).filter(|r| !r.is_empty()).collect();
    log::debug!("[ChatTabs] on screen: {rooms:?}");
    crate::services::mention_inbox::set_visible_rooms(rooms);
}

/// Keeps the stream's chat after the player closes, or lets it close with it.
#[tauri::command]
pub fn chat_tabs_keep(app: AppHandle, channel: String, keep: bool) -> ChatTabsChange {
    let (change, _) = chat_tabs::apply_settled(|t| (Default::default(), t.keep(&channel, keep)));
    settle(&app, &change);
    change
}

/// Rebuilds the Twitch chat with every room this window holds (see
/// `services::chat_recovery`). `force` is a deliberate reload, never throttled.
/// Answers the bridge's port when a cycle ran, also emitted as `chat-rebuilt`.
#[tauri::command]
pub async fn rebuild_chat(
    app: AppHandle,
    window: crate::rt::Window,
    state: State<'_, AppState>,
    force: Option<bool>,
    reason: Option<String>,
    channels: Option<Vec<String>>,
) -> Result<Option<u16>, String> {
    let reason = reason.unwrap_or_else(|| "manual reload".to_string());
    let fallback = channels.unwrap_or_default();
    let rebuilt = crate::services::chat_recovery::rebuild_with_fallback(
        &state,
        window.label(),
        force.unwrap_or(false),
        &reason,
        &fallback,
    )
    .await
    .map_err(|e| e.to_string())?;
    Ok(rebuilt.map(|r| {
        if let Err(e) = app.emit(crate::services::chat_recovery::EVENT, &r) {
            log::debug!("[ChatRecovery] emit failed: {e}");
        }
        r.port
    }))
}

/// The phones' "add a chat" picker: your live follows, then your offline
/// follows, from the Following snapshot (no request). `platforms` keeps the
/// ones the shell can chat on; `open` names the chats open now, read from the
/// tabs when left out.
#[tauri::command]
pub async fn chat_picker(
    platforms: Option<Vec<String>>,
    open: Option<Vec<String>>,
) -> crate::services::chat_picker::ChatPicker {
    let snap = crate::services::home_snapshot::snapshot().await;
    let open: std::collections::HashSet<String> = match open {
        Some(keys) => keys.into_iter().map(|k| k.trim().to_lowercase()).collect(),
        None => chat_tabs::view().tabs.into_iter().map(|t| t.tab.channel).collect(),
    };
    crate::services::chat_picker::build(&snap.following, &snap.last_broadcasts, platforms.as_deref(), &open)
}

/// One channel the "Add a chat" sheet lists.
#[derive(Serialize, Clone, Debug, PartialEq)]
pub struct ChatRoomRow {
    pub provider: String,
    /// The key the room's tab would get, so the sheet can mark rooms already open.
    pub key: String,
    pub user_login: String,
    /// The numeric Twitch id; empty on other platforms.
    pub user_id: String,
    pub user_name: String,
    pub profile_image_url: Option<String>,
    pub is_live: bool,
    pub viewer_count: u64,
    pub game_name: String,
    /// The row came from a pasted link, not a search.
    pub pasted: bool,
}

impl ChatRoomRow {
    fn twitch(s: TwitchStream) -> Self {
        let login = s.user_login.to_lowercase();
        Self {
            provider: "twitch".into(),
            key: login.clone(),
            user_login: login,
            user_id: s.user_id,
            user_name: s.user_name,
            profile_image_url: s.profile_image_url,
            is_live: s.is_live.unwrap_or(false),
            viewer_count: u64::from(s.viewer_count),
            game_name: s.game_name,
            pasted: false,
        }
    }

    fn provider(provider: &str, s: crate::models::provider_stream::ProviderStream) -> Self {
        let login = crate::services::providers::key::normalize_channel(provider, &s.user_login);
        Self {
            provider: provider.into(),
            key: crate::services::providers::key::make_key(provider, &login).to_lowercase(),
            user_login: login,
            user_id: String::new(),
            user_name: s.user_name,
            profile_image_url: s.profile_image_url,
            is_live: s.is_live,
            viewer_count: u64::from(s.viewer_count),
            game_name: s.game_name,
            pasted: false,
        }
    }

    fn pasted_kick(slug: &str) -> Self {
        Self {
            provider: "kick".into(),
            key: format!("kick:{slug}"),
            user_login: slug.into(),
            user_id: String::new(),
            user_name: slug.into(),
            profile_image_url: None,
            is_live: false,
            viewer_count: 0,
            game_name: String::new(),
            pasted: true,
        }
    }
}

/// A Kick room named by a pasted kick.com link (scheme, `www.` and `@`
/// optional) or typed as `kick:slug` / `kick/slug`.
pub fn kick_room_in(query: &str) -> Option<String> {
    let q = query.trim();
    let typed = q
        .strip_prefix("kick:")
        .or_else(|| q.strip_prefix("kick/"))
        .or_else(|| q.strip_prefix("Kick:"))
        .or_else(|| q.strip_prefix("Kick/"));
    let slug = match typed {
        Some(rest) => rest.trim().trim_start_matches('@').to_lowercase(),
        None if q.to_ascii_lowercase().contains("kick.com/") => match classify(q) {
            WatchTarget::Provider { provider: "kick", channel } => channel.trim_start_matches('@').to_string(),
            _ => return None,
        },
        None => return None,
    };
    let valid = !slug.is_empty() && slug.chars().all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-');
    valid.then_some(slug)
}

/// Live channels first, biggest audience first, then everyone offline in the
/// order the platforms answered: Twitch's channel search ranks by name, so a
/// live room would otherwise sink under offline lookalikes.
pub fn order_rooms(rows: Vec<ChatRoomRow>) -> Vec<ChatRoomRow> {
    let (mut live, offline): (Vec<_>, Vec<_>) = rows.into_iter().partition(|r| r.is_live);
    live.sort_by(|a, b| b.viewer_count.cmp(&a.viewer_count));
    live.extend(offline);
    live
}

/// The room a pasted link names, answered at once without a search.
#[tauri::command]
pub fn chat_room_from_link(query: String) -> Option<ChatRoomRow> {
    kick_room_in(&query).map(|slug| ChatRoomRow::pasted_kick(&slug))
}

/// Channels to open a chat with: Twitch and Kick searched together (offline
/// channels included, since chat is joinable either way), one platform failing
/// never emptying the other, ordered live first. A pasted Kick link answers
/// that one room without searching.
#[tauri::command]
pub async fn search_chat_rooms(state: State<'_, AppState>, query: String) -> Result<Vec<ChatRoomRow>, String> {
    if let Some(row) = chat_room_from_link(query.clone()) {
        return Ok(vec![row]);
    }
    let q = query.trim();
    if q.chars().count() < 2 {
        return Ok(Vec::new());
    }
    let state: &AppState = &state;
    let (twitch, kick) = tokio::join!(
        crate::services::twitch_service::TwitchService::search_channels(state, q),
        async {
            match crate::services::providers::registry().await.get_source("kick") {
                Some(src) => src.search(q).await.map(|page| page.streams),
                None => Ok(Vec::new()),
            }
        }
    );
    let mut rows = Vec::new();
    match twitch {
        Ok(found) => rows.extend(found.into_iter().map(ChatRoomRow::twitch)),
        Err(e) => log::warn!("[AddChat] twitch search failed: {e}"),
    }
    match kick {
        Ok(found) => rows.extend(found.into_iter().map(|s| ChatRoomRow::provider("kick", s))),
        Err(e) => log::warn!("[AddChat] kick search failed: {e}"),
    }
    Ok(order_rooms(rows))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn row(login: &str, live: bool, viewers: u64) -> ChatRoomRow {
        ChatRoomRow {
            provider: "twitch".into(),
            key: login.into(),
            user_login: login.into(),
            user_id: String::new(),
            user_name: login.into(),
            profile_image_url: None,
            is_live: live,
            viewer_count: viewers,
            game_name: String::new(),
            pasted: false,
        }
    }

    #[test]
    fn live_rooms_lead_by_audience_then_offline_keep_their_order() {
        let ordered = order_rooms(vec![
            row("off1", false, 0),
            row("small", true, 10),
            row("off2", false, 0),
            row("big", true, 900),
        ]);
        let logins: Vec<_> = ordered.iter().map(|r| r.user_login.as_str()).collect();
        assert_eq!(logins, ["big", "small", "off1", "off2"]);
    }

    #[test]
    fn kick_links_and_prefixes_name_a_room() {
        assert_eq!(kick_room_in("https://kick.com/xqc").as_deref(), Some("xqc"));
        assert_eq!(kick_room_in("www.kick.com/@JoeWo").as_deref(), Some("joewo"));
        assert_eq!(kick_room_in("kick.com/Some_One-1?x=1").as_deref(), Some("some_one-1"));
        assert_eq!(kick_room_in("kick:xqc").as_deref(), Some("xqc"));
        assert_eq!(kick_room_in("kick/@xqc").as_deref(), Some("xqc"));
        assert_eq!(kick_room_in("kick.com/video/abc"), None);
        assert_eq!(kick_room_in("xqc"), None);
        assert_eq!(kick_room_in("kick: two words"), None);
    }

    #[test]
    fn a_pasted_row_says_so() {
        let r = chat_room_from_link("kick.com/xqc".into()).unwrap();
        assert!(r.pasted);
        assert_eq!((r.provider.as_str(), r.key.as_str()), ("kick", "kick:xqc"));
    }
}
