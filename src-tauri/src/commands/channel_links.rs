//! Reading and editing the links between one streamer's channels on different
//! platforms. The rules live in `services::channel_link_service`; this layer
//! only locks, persists and answers.
//!
//! Both commands take `(provider, channel)` as a PAIR rather than a pre-joined
//! composite key. A second place that joins and splits keys is a second codec,
//! and the app has already shipped bugs from one of those drifting from the
//! other.

use crate::models::settings::{AppState, ChannelLinkGroup, LinkMember};
use crate::services::channel_link_service as links;
use serde::{Deserialize, Serialize};
use tauri::State;

/// What the chat panel needs in one answer: the group, and the OTHER platforms'
/// channels for the one being watched. `companions` depends on which member you
/// are asking from, so it is derived here rather than left to the caller to
/// work out a second time.
#[derive(Serialize)]
pub struct ChannelLinkView {
    pub group: Option<ChannelLinkGroup>,
    pub companions: Vec<Companion>,
    /// The member whose chat the panel shows for this streamer, already checked
    /// against the Settings switches (see `channel_link_service::chat_from_of`).
    /// None means Combined. It can be the channel asked from.
    pub chat_from: Option<LinkMember>,
}

/// One of the other platforms' channels, and whether the viewer left it out of
/// this streamer's feed. Answered here so the page never compares keys itself.
#[derive(Serialize)]
pub struct Companion {
    #[serde(flatten)]
    pub member: LinkMember,
    pub hidden: bool,
}

#[derive(Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum LinkAction {
    /// This channel is the same streamer.
    Link,
    /// It is not (or no longer) the same streamer.
    Unlink,
    /// It is not this streamer, and never suggest it again.
    Dismiss,
    /// Keep it linked, but leave it out of this streamer's combined feed.
    Hide,
    /// Put a hidden member back into the feed.
    Show,
}

fn view(settings: &crate::models::settings::Settings, provider: &str, channel: &str) -> ChannelLinkView {
    let group = links::group_for(settings, provider, channel);
    let companions = links::companions_of(settings, provider, channel)
        .into_iter()
        .map(|member| Companion {
            hidden: group.as_ref().is_some_and(|g| links::is_hidden(g, &member)),
            member,
        })
        .collect();
    ChannelLinkView {
        group,
        companions,
        chat_from: links::chat_from_of(settings, provider, channel),
    }
}

/// The streamer that owns this channel, as seen FROM this channel.
#[tauri::command]
pub async fn get_channel_links(
    provider: String,
    channel: String,
    state: State<'_, AppState>,
) -> Result<ChannelLinkView, String> {
    let settings = state.settings.lock().map_err(|e| e.to_string())?;
    Ok(view(&settings, &provider, &channel))
}

/// Attach, detach, or refuse a platform for the streamer that owns
/// `(provider, channel)`.
#[tauri::command]
pub async fn update_channel_link(
    provider: String,
    channel: String,
    member: LinkMember,
    action: LinkAction,
    state: State<'_, AppState>,
) -> Result<ChannelLinkView, String> {
    if channel.trim().is_empty() || member.channel.trim().is_empty() {
        return Err("channel is required".to_string());
    }
    let (snapshot, result) = {
        let mut settings = state.settings.lock().map_err(|e| e.to_string())?;
        match action {
            LinkAction::Link => {
                links::link(&mut settings, &provider, &channel, member.clone());
            }
            LinkAction::Unlink => {
                links::unlink(&mut settings, &member.provider, &member.channel);
            }
            LinkAction::Dismiss => {
                links::dismiss(&mut settings, &provider, &channel, &member.provider, &member.channel);
            }
            LinkAction::Hide | LinkAction::Show => {
                let hide = matches!(action, LinkAction::Hide);
                links::set_hidden(&mut settings, &provider, &channel, &member.provider, &member.channel, hide);
            }
        }
        (settings.clone(), view(&settings, &provider, &channel))
    };
    crate::commands::settings::write_settings_to_disk(&snapshot)?;
    Ok(result)
}

/// Pick which linked platform's chat shows for the streamer that owns
/// `(provider, channel)`, whichever of their platforms is being watched; `null`
/// goes back to Combined. The send box follows the same choice, because the
/// panel is simply that platform's own chat.
#[tauri::command]
pub async fn set_chat_from(
    provider: String,
    channel: String,
    member: Option<LinkMember>,
    state: State<'_, AppState>,
) -> Result<ChannelLinkView, String> {
    let (snapshot, result) = {
        let mut settings = state.settings.lock().map_err(|e| e.to_string())?;
        links::set_chat_from(
            &mut settings,
            &provider,
            &channel,
            member.as_ref().map(|m| (m.provider.as_str(), m.channel.as_str())),
        );
        (settings.clone(), view(&settings, &provider, &channel))
    };
    crate::commands::settings::write_settings_to_disk(&snapshot)?;
    Ok(result)
}

/// Look for this streamer on Kick and YouTube, and emit a suggestion for each
/// one that turns up (see `channel_link_service::probe`).
///
/// Answers immediately and does the lookup on a task, so opening a stream never
/// waits on another platform's API. The result arrives on the `channel-links`
/// event.
#[tauri::command]
pub async fn probe_channel_links(
    provider: String,
    channel: String,
    app: crate::rt::AppHandle,
    state: State<'_, AppState>,
) -> Result<(), String> {
    let settings = {
        let s = state.settings.lock().map_err(|e| e.to_string())?;
        s.clone()
    };
    tauri::async_runtime::spawn(async move {
        crate::services::channel_link_service::probe(&app, &settings, &provider, &channel).await;
    });
    Ok(())
}
