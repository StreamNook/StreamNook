//! The slash dispatcher's way into the app (`services::slash_dispatch::Backend`):
//! each command it names runs the same Rust the page used to invoke by that
//! name, with the same arguments.

use std::sync::Arc;

use serde::Serialize;
use serde_json::{json, Value};
use sn_i18n::FluentValue;
use tauri::Manager;

use crate::commands::emotes::EmoteServiceState;
use crate::commands::eventsub::EventSubServiceState;
use crate::models::settings::AppState;
use crate::rt::AppHandle;
use crate::services::chat_history::{ChatHistory, SweepEntry};
use crate::services::chat_send_limiter::Role;
use crate::services::i18n::{t, t_args};
use crate::services::moderation::{ModAction, ModRequest};
use crate::services::slash_commands as sc;
use crate::services::slash_dispatch::{self, Backend, BoxFut, Me};
use crate::services::twitch_service::TwitchService;

pub struct TauriBackend {
    pub app: AppHandle,
    /// The window the command was typed in (`/disconnect` releases its chat).
    pub window: String,
}

/// A backend on the app's own handle, for work that starts outside a window
/// (a reminder firing).
pub fn global() -> Option<Arc<dyn Backend>> {
    let app = crate::services::providers::app_handle()?;
    Some(Arc::new(TauriBackend { app, window: "main".to_string() }))
}

fn s(a: &Value, k: &str) -> String {
    a[k].as_str().unwrap_or_default().to_string()
}

fn os(a: &Value, k: &str) -> Option<String> {
    a[k].as_str().map(str::to_string)
}

fn ou32(a: &Value, k: &str) -> Option<u32> {
    a[k].as_i64().map(|n| u32::try_from(n.max(0)).unwrap_or(u32::MAX))
}

fn to<T: Serialize>(r: Result<T, String>) -> Result<Value, String> {
    r.and_then(|v| serde_json::to_value(v).map_err(|e| e.to_string()))
}

fn unit(r: Result<(), String>) -> Result<Value, String> {
    r.map(|_| Value::Null)
}

/// One Twitch moderation action through `services::moderation`, from the
/// arguments the page's `ban_user` / `unban_user` / `delete_chat_message` took.
/// Answers the outcome (`message` is ready for a toast).
async fn moderate(a: &Value, action: ModAction) -> Result<Value, String> {
    let request = ModRequest {
        provider: None,
        broadcaster_id: os(a, "broadcasterId"),
        channel: None,
        target_user_id: os(a, "targetUserId"),
        target_name: os(a, "targetName"),
        action,
        reason: os(a, "reason"),
        use_saved_reason: false,
        typed: None,
        one_press: false,
    };
    to(crate::services::moderation::moderate(request).await.map_err(|e| e.to_string()))
}

impl TauriBackend {
    fn state(&self) -> tauri::State<'_, AppState> {
        self.app.state::<AppState>()
    }

    /// A scripted line with a reply parent or a pin: the same wait for a slot
    /// as `chat_send_paced`, then the send, then the pin.
    async fn paced_send_with(&self, a: &Value) -> Result<Value, String> {
        let login = s(a, "channel").trim().trim_start_matches('#').to_lowercase();
        let text = s(a, "text");
        let reply = os(a, "replyTo");
        let pin = a["pinAfterSend"].as_bool().unwrap_or(false);
        let sender = match crate::services::account_store::AccountStore::primary() {
            Some(acc) => acc.user_id,
            None => TwitchService::get_user_info()
                .await
                .map_err(|_| t("rs-slash-backend-sign-in-to-send"))?
                .id,
        };
        let broadcaster = match os(a, "channelId").filter(|id| !id.is_empty()) {
            Some(id) => id,
            None => sc::user_by_login(&login)
                .await?
                .and_then(|u| u["id"].as_str().map(str::to_string))
                .ok_or_else(|| {
                    t_args(
                        "rs-slash-backend-no-channel",
                        &[("channel", FluentValue::from(login.as_str()))],
                    )
                })?,
        };
        crate::services::chat_send_limiter::acquire(&login, &text).await.map_err(|r| r.text())?;
        let sent = crate::services::chat_service::ChatService::send_message(
            &text,
            reply.as_deref(),
            Some(&login),
            Some(&broadcaster),
            Some(&sender),
            None,
            None,
        )
        .await
        .map_err(|e| e.to_string())?;
        if pin && sent.is_sent {
            if let Some(id) = sent.message_id.as_deref() {
                crate::commands::twitch::pin_chat_message(broadcaster.clone(), id.to_string(), None).await?;
            }
        }
        Ok(json!({ "is_sent": sent.is_sent, "drop_reason": sent.drop_reason }))
    }

    async fn emote_set(&self, channel: &str, id: Option<String>, fresh: bool) -> Result<crate::services::emote_service::EmoteSet, String> {
        let state = self
            .app
            .try_state::<EmoteServiceState>()
            .ok_or_else(|| t("rs-slash-backend-emotes-not-ready"))?;
        let token = TwitchService::get_token().await.ok();
        let service = state.0.read().await;
        if fresh {
            if let Some(id) = id.as_deref() {
                service.invalidate_channel(id).await;
            }
        }
        service.fetch_channel_emotes(Some(channel.to_string()), id, token, None).await.map_err(|e| e.to_string())
    }

    async fn run(&self, cmd: &str, a: Value) -> Result<Value, String> {
        use crate::commands::{settings as st, slash_commands as sl, twitch as tw};
        let app = self.app.clone();
        match cmd {
            "get_user_by_login" => to(tw::get_user_by_login(s(&a, "login")).await),
            "get_user_chat_colors" => {
                let ids: Vec<String> = a["userIds"]
                    .as_array()
                    .map(|arr| arr.iter().filter_map(|v| v.as_str().map(String::from)).collect())
                    .unwrap_or_default();
                to(tw::get_user_chat_colors(ids).await)
            }
            // Bans, timeouts, unbans and deletes go through the one moderation
            // door every surface uses (`services::moderation`).
            "ban_user" => {
                let action = match ou32(&a, "duration") {
                    Some(seconds) => ModAction::Timeout { seconds },
                    None => ModAction::Ban,
                };
                moderate(&a, action).await
            }
            "unban_user" => moderate(&a, ModAction::Unban { timeout: false }).await,
            "clear_chat" => unit(tw::clear_chat(s(&a, "broadcasterId")).await),
            "delete_chat_message" => moderate(&a, ModAction::Delete { message_id: s(&a, "messageId") }).await,
            "update_chat_settings" => unit(tw::update_chat_settings(s(&a, "broadcasterId"), a["settings"].clone()).await),
            "send_chat_announcement" => {
                unit(tw::send_chat_announcement(s(&a, "broadcasterId"), s(&a, "message"), os(&a, "color")).await)
            }
            "send_shoutout" => unit(tw::send_shoutout(s(&a, "broadcasterId"), s(&a, "targetUserId")).await),
            "start_commercial" => {
                let length = a["length"]
                    .as_i64()
                    .and_then(|n| u32::try_from(n).ok())
                    .ok_or_else(|| t("rs-slash-backend-commercial-length"))?;
                unit(tw::start_commercial(s(&a, "broadcasterId"), length).await)
            }
            "add_channel_moderator" => unit(tw::add_channel_moderator(s(&a, "broadcasterId"), s(&a, "targetUserId")).await),
            "remove_channel_moderator" => unit(tw::remove_channel_moderator(s(&a, "broadcasterId"), s(&a, "targetUserId")).await),
            "add_channel_vip" => unit(tw::add_channel_vip(s(&a, "broadcasterId"), s(&a, "targetUserId")).await),
            "remove_channel_vip" => unit(tw::remove_channel_vip(s(&a, "broadcasterId"), s(&a, "targetUserId")).await),
            "create_stream_marker" => unit(tw::create_stream_marker(s(&a, "userId"), os(&a, "description")).await),
            "update_user_chat_color" => unit(tw::update_user_chat_color(s(&a, "targetUserId"), s(&a, "color")).await),
            "block_user" => unit(tw::block_user(s(&a, "targetUserId")).await),
            "unblock_user" => unit(tw::unblock_user(s(&a, "targetUserId")).await),
            "send_whisper" => {
                let target = crate::services::whisper_send::SendTarget {
                    key: s(&a, "toUserId"),
                    user_id: s(&a, "toUserId"),
                    user_login: s(&a, "toLogin"),
                    user_name: s(&a, "toName"),
                    profile_image_url: None,
                };
                unit(crate::services::whisper_send::send(target, s(&a, "message"), None, None).await.map(|_| ()))
            }
            "stop_chat" => to(crate::services::chat_service::ChatService::stop(&self.window).await.map_err(|e| e.to_string())),
            "automations_status" => to(crate::commands::account_automations::automations_status().await),
            "automations_set_run" => {
                let state = serde_json::from_value(a["state"].clone()).map_err(|e| e.to_string())?;
                unit(crate::commands::account_automations::automations_set_run(self.app.clone(), state))
            }
            "automations_set_away" => to(crate::commands::account_automations::automations_set_away(self.app.clone(), os(&a, "message"))),
            "get_chatters_by_role" => tw::get_chatters_by_role(self.state(), s(&a, "channelLogin")).await,
            "slash_role_list" => to(sl::slash_role_list(self.state(), s(&a, "channel"), s(&a, "role")).await),
            "get_channel_chatters" => tw::get_channel_chatters(self.state(), s(&a, "broadcasterId"), s(&a, "channelLogin")).await,
            "update_suspicious_user_status" => {
                unit(
                    tw::update_suspicious_user_status(
                        self.app.clone(),
                        s(&a, "broadcasterId"),
                        s(&a, "targetUserId"),
                        s(&a, "status"),
                        os(&a, "channel"),
                    )
                    .await,
                )
            }
            "warn_chat_user" => unit(tw::warn_chat_user(s(&a, "broadcasterId"), s(&a, "targetUserId"), s(&a, "reason")).await),
            "update_shield_mode" => {
                unit(tw::update_shield_mode(s(&a, "broadcasterId"), a["isActive"].as_bool().unwrap_or(false)).await)
            }
            // Typed Stream manager commands go through the window's one door.
            "stream_manager_act" => {
                let action: crate::services::stream_manager::Action =
                    serde_json::from_value(a["action"].clone()).map_err(|e| e.to_string())?;
                let outcome = crate::commands::stream_manager::stream_manager_act(
                    app,
                    self.state(),
                    s(&a, "channelId"),
                    s(&a, "channelLogin"),
                    action,
                    None,
                )
                .await?;
                to(Ok(outcome))
            }
            "stream_manager_can" => {
                let section: crate::services::stream_manager::Section =
                    serde_json::from_value(a["section"].clone()).map_err(|e| e.to_string())?;
                let auth = self.state().twitch_auth.clone();
                unit(crate::services::stream_manager::can_open(&auth, &s(&a, "channelId"), &s(&a, "channelLogin"), section).await)
            }
            "stream_manager_publish" => {
                crate::services::stream_manager::changed_outside(&s(&a, "channelId"));
                Ok(Value::Null)
            }
            "search_categories" => {
                let limit = ou32(&a, "limit").unwrap_or(10);
                to(TwitchService::search_categories(&s(&a, "query"), limit).await.map_err(|e| e.to_string()))
            }
            "add_blocked_term" => tw::add_blocked_term(s(&a, "broadcasterId"), s(&a, "text")).await,
            "remove_blocked_term" => unit(tw::remove_blocked_term(s(&a, "broadcasterId"), s(&a, "text")).await),
            "pin_chat_message" => {
                unit(tw::pin_chat_message(s(&a, "broadcasterId"), s(&a, "messageId"), ou32(&a, "durationSeconds")).await)
            }
            "unpin_chat_message" => unit(tw::unpin_chat_message(s(&a, "broadcasterId"), None).await),
            "open_url" => unit(tw::open_browser_url(app, s(&a, "url")).await),
            "copy_text" => unit(sl::slash_copy_text(app, s(&a, "text"))),
            "open_subscribe_window" => {
                // Async on every platform, with one signature.
                let opened = tw::open_subscribe_window(app, s(&a, "channelLogin"), os(&a, "title"), os(&a, "provider")).await;
                to(opened)
            }
            "set_chat_user_hidden" => unit(
                st::set_chat_user_hidden(app, s(&a, "name"), os(&a, "channelKey"), a["hidden"].as_bool().unwrap_or(false), self.state())
                    .await,
            ),
            "set_chat_user_override" => unit(
                st::set_chat_user_override(app, s(&a, "userId"), os(&a, "username"), os(&a, "field"), os(&a, "value"), self.state())
                    .await,
            ),
            "patch_settings" => {
                let patch = a["patch"].as_object().cloned().unwrap_or_default();
                unit(st::patch_settings(app, patch, None, self.state()).await)
            }
            "reset_settings" => {
                let paths: Vec<String> = a["paths"]
                    .as_array()
                    .map(|list| list.iter().filter_map(|p| p.as_str().map(str::to_string)).collect())
                    .unwrap_or_default();
                unit(crate::commands::settings_fields::reset_settings(app, paths, None, self.state()).await)
            }
            "set_favorite_channel" => to(
                st::set_favorite_channel(
                    app,
                    s(&a, "provider"),
                    os(&a, "userId"),
                    s(&a, "userLogin"),
                    os(&a, "userName"),
                    os(&a, "avatar"),
                    a["favorite"].as_bool().unwrap_or(false),
                    self.state(),
                )
                .await,
            ),
            "get_default_settings" => to(Ok(st::get_default_settings())),
            "get_app_version" => Ok(json!(crate::commands::app::get_app_version())),
            "get_system_info" => Ok(json!(crate::commands::app::get_system_info())),
            "get_settings_dir" => to(st::get_settings_dir().await),
            "get_chat_log_dir" => to(crate::commands::chat::get_chat_log_dir(self.state()).await),
            "get_chat_lifecycle_log" => to(crate::commands::chat::get_chat_lifecycle_log().await),
            "is_eventsub_connected" => match self.app.try_state::<EventSubServiceState>() {
                Some(state) => to(crate::commands::eventsub::is_eventsub_connected(state).await),
                None => Ok(json!(false)),
            },
            "get_eventsub_session_id" => match self.app.try_state::<EventSubServiceState>() {
                Some(state) => to(crate::commands::eventsub::get_eventsub_session_id(state).await),
                None => Ok(Value::Null),
            },
            "open_logs_folder" => unit(crate::commands::logs::open_logs_folder().await),
            "chat_send_budget" => to(Ok(crate::services::chat_send_limiter::budget(&s(&a, "channel")))),
            "chat_send_paced" => {
                let channel = s(&a, "channel");
                if let Some((provider, room)) = channel.split_once(':') {
                    return to(crate::commands::chat::send_provider_message(provider.to_string(), room.to_string(), s(&a, "text"), os(&a, "replyTo"), false).await);
                }
                if a.get("replyTo").is_some() || a.get("pinAfterSend").is_some() {
                    return self.paced_send_with(&a).await;
                }
                to(crate::services::chat_send_limiter::chat_send_paced(channel, os(&a, "channelId"), s(&a, "text")).await)
            }
            "get_stream" => {
                let login = s(&a, "login");
                let v = sc::helix(reqwest::Method::GET, &format!("streams?user_login={login}"), None).await?;
                Ok(v["data"].as_array().and_then(|d| d.first()).cloned().unwrap_or(Value::Null))
            }
            "refresh_emotes" => {
                let set = self.emote_set(&s(&a, "channel"), os(&a, "channelId"), true).await?;
                Ok(json!(set.twitch.len() + set.bttv.len() + set.seven_tv.len() + set.ffz.len()))
            }
            "emote_counts" => match self.emote_set(&s(&a, "channel"), os(&a, "channelId"), false).await {
                Ok(set) => Ok(json!({ "twitch": set.twitch.len(), "bttv": set.bttv.len(), "7tv": set.seven_tv.len(), "ffz": set.ffz.len() })),
                Err(_) => Ok(Value::Null),
            },
            "seventv_graphql_authed" => {
                crate::commands::seventv_cosmetics::seventv_graphql_authed(
                    s(&a, "query"),
                    Some(a["variables"].clone()).filter(|v| !v.is_null()),
                    os(&a, "operationName"),
                    os(&a, "accountId"),
                )
                .await
            }
            "refresh_favorites" => unit(crate::commands::provider_browse::refresh_favorites(app, self.state(), os(&a, "key")).await),
            "run_chat_burst" => {
                let settings = self
                    .state()
                    .settings
                    .lock()
                    .map(|st| (st.chat_burst.delay_ms, st.chat_burst.vary_repeats))
                    .map_err(|_| t("rs-slash-backend-settings-unavailable"))?;
                to(crate::commands::chat_burst::start_burst(
                    &s(&a, "kind"),
                    &s(&a, "args"),
                    &s(&a, "channelLogin"),
                    &s(&a, "channelId"),
                    settings,
                    a["announceEnd"].as_bool().unwrap_or(false),
                )
                .await)
            }
            "post_reminder" => {
                let copies = crate::services::reminder_service::clamp_repeat(a["repeat"].as_f64());
                // `/remind now` is a direct user send: it claims nothing and answers only whether it posted.
                let (posted, _copies) =
                    crate::services::reminder_service::post_text(&s(&a, "channel"), os(&a, "channelId").as_deref(), &s(&a, "message"), copies).await;
                Ok(json!(posted))
            }
            "slash_vote" => to(sl::slash_vote(s(&a, "channelId"), s(&a, "choice")).await),
            "slash_chat_rules" => to(sl::slash_chat_rules(s(&a, "channel")).await),
            "slash_followage" => to(sl::slash_followage(s(&a, "channel"), os(&a, "user")).await),
            "slash_follower_count" => to(sl::slash_follower_count(s(&a, "channel")).await),
            "slash_account_age" => to(sl::slash_account_age(s(&a, "user")).await),
            "slash_viewer_count" => to(sl::slash_viewer_count(s(&a, "channel")).await),
            "slash_founders" => to(sl::slash_founders(s(&a, "channel")).await),
            "slash_name_history" => to(sl::slash_name_history(s(&a, "user")).await),
            "slash_recent_messages" => {
                to(sl::slash_recent_messages(s(&a, "channel"), s(&a, "login"), a["limit"].as_u64().map(|n| n as usize)).await)
            }
            "slash_last_message" => to(sl::slash_last_message(s(&a, "channel"), s(&a, "login")).await),
            "slash_delete_message" => to(sl::slash_delete_message(s(&a, "broadcasterId"), s(&a, "channel"), s(&a, "target")).await),
            "slash_automod" => to(sl::slash_automod(s(&a, "channel"), os(&a, "messageId"), a["allow"].as_bool().unwrap_or(false)).await),
            "slash_low_trust" => to(sl::slash_low_trust(s(&a, "channel")).await),
            "slash_shared_chat" => to(sl::slash_shared_chat(s(&a, "broadcasterId"), s(&a, "channel")).await),
            "slash_raid_candidates" => to(sl::slash_raid_candidates(self.state()).await),
            "slash_lead_mod" => {
                to(sl::slash_lead_mod(s(&a, "broadcasterId"), s(&a, "target"), a["assign"].as_bool().unwrap_or(false)).await)
            }
            "slash_editor" => to(sl::slash_editor(s(&a, "broadcasterId"), s(&a, "target"), a["add"].as_bool().unwrap_or(false)).await),
            "slash_mass_unban_start" => {
                let channel = s(&a, "channel");
                unit(
                    sc::start_mass_unban(s(&a, "broadcasterId"), move |p| {
                        let channel = channel.clone();
                        tauri::async_runtime::spawn(async move {
                            slash_dispatch::post_room_notice(&channel, &p.message).await;
                        });
                    })
                    .await,
                )
            }
            "slash_mass_unban_stop" => Ok(json!(sl::slash_mass_unban_stop(s(&a, "broadcasterId")))),
            "slash_add_stream_highlight" => to(sl::slash_add_stream_highlight(s(&a, "channel"), os(&a, "comment")).await),
            "slash_open_stream_highlights" => to(sl::slash_open_stream_highlights().await),
            "slash_open_streamlink" => to(sl::slash_open_streamlink(s(&a, "channel"), os(&a, "quality")).await),
            "slash_send_raw_irc" => unit(sl::slash_send_raw_irc(s(&a, "line")).await),
            "slash_inject_fake_message" => unit(sl::slash_inject_fake_message(s(&a, "line")).await),
            "slash_run_program" => to(sl::slash_run_program(app, s(&a, "commandLine")).await),
            "slash_export_text" => to(sl::slash_export_text(s(&a, "file"), s(&a, "text")).await),
            "slash_open_export" => to(sl::slash_open_export(os(&a, "file")).await),
            other => Err(t_args(
                "rs-slash-backend-unknown-command",
                &[("command", FluentValue::from(other))],
            )),
        }
    }
}

impl Backend for TauriBackend {
    fn invoke<'a>(&'a self, cmd: &'a str, args: Value) -> BoxFut<'a, Result<Value, String>> {
        Box::pin(self.run(cmd, args))
    }

    fn me(&self) -> Option<Me> {
        crate::services::account_store::AccountStore::primary().map(|a| Me { id: a.user_id, login: a.login, display_name: a.display_name })
    }

    fn role(&self, channel: &str) -> Role {
        crate::services::chat_send_limiter::budget(channel).role
    }

    fn settings(&self) -> Value {
        self.state().settings.lock().ok().and_then(|s| serde_json::to_value(&*s).ok()).unwrap_or(Value::Null)
    }

    fn last_whisper(&self) -> Option<(String, String, String)> {
        crate::services::whisper_inbox::last_from()
    }

    fn history(&self, channel: &str, since_ms: i64) -> Vec<SweepEntry> {
        ChatHistory::since(channel, since_ms)
    }

    fn latest_message_id(&self, channel: &str, login: &str) -> Option<String> {
        sc::last_message_of(channel, &login.to_lowercase()).map(|h| h.id).filter(|id| !id.starts_with("local-"))
    }

    fn is_open<'a>(&'a self, channel: &'a str) -> BoxFut<'a, bool> {
        Box::pin(async move {
            if channel.contains(':') {
                return true;
            }
            crate::services::irc_service::IrcService::is_joined(&channel.to_lowercase()).await
        })
    }

    fn post_notice<'a>(&'a self, channel: &'a str, text: String) -> BoxFut<'a, ()> {
        Box::pin(async move { slash_dispatch::post_room_notice(channel, &text).await })
    }

    fn now_ms(&self) -> i64 {
        chrono::Utc::now().timestamp_millis()
    }

    fn new_id(&self) -> String {
        uuid::Uuid::new_v4().to_string()
    }
}

#[cfg(test)]
mod tests {
    /// A name the dispatcher invokes with no arm here falls through to
    /// "unknown command" in the app, while the dispatcher's fake answers any
    /// name: this keeps the two lists together.
    #[test]
    fn every_command_the_dispatcher_invokes_has_an_arm() {
        let dispatcher = include_str!("../services/slash_dispatch.rs").replace("\r\n", "\n");
        let backend = include_str!("slash_backend.rs").replace("\r\n", "\n");
        let arm = regex::Regex::new(r#""([a-z0-9_]+)"\s*(?:=>|\|)"#).unwrap();
        let arms: std::collections::HashSet<&str> = arm.captures_iter(&backend).map(|c| c.get(1).unwrap().as_str()).collect();
        // Every shape a command name reaches `invoke` through: called directly,
        // or handed to a helper that calls it.
        let shapes = [
            r#"\.invoke\(\s*"([a-z0-9_]+)""#,
            r#"\blines\(\s*"([a-z0-9_]+)""#,
            r#"\bon_user\(\s*c,\s*o,\s*&username,\s*"([a-z0-9_]+)""#,
            r#"\btext\(\s*"([a-z0-9_]+)""#,
        ];
        let mut called: Vec<String> = Vec::new();
        for shape in shapes {
            let re = regex::Regex::new(shape).unwrap();
            called.extend(re.captures_iter(&dispatcher).map(|c| c.get(1).unwrap().as_str().to_string()));
        }
        // The moderation commands pick their name from one tuple match.
        let tuple_start = dispatcher
            .find("let (cmd, done, with_broadcaster) = match c.command {")
            .expect("the tuple match");
        let tuple = &dispatcher[tuple_start..tuple_start + dispatcher[tuple_start..].find("};").unwrap()];
        let tuple_name = regex::Regex::new(r#"=>\s*\(\s*"([a-z0-9_]+)""#).unwrap();
        called.extend(tuple_name.captures_iter(tuple).map(|c| c.get(1).unwrap().as_str().to_string()));
        // `let cmd = ...;` picks a name by condition or by match.
        let let_cmd = regex::Regex::new(r#"(?:=>|\{)\s*"([a-z0-9_]+)"\s*[,}]"#).unwrap();
        let mut from = 0;
        while let Some(at) = dispatcher[from..].find("let cmd = ") {
            let start = from + at;
            let end = start + dispatcher[start..].find(";\n").expect("statement end");
            called.extend(let_cmd.captures_iter(&dispatcher[start..end]).map(|c| c.get(1).unwrap().as_str().to_string()));
            from = end;
        }
        assert!(called.iter().any(|n| n == "slash_followage"), "the helper shapes are read");
        assert!(called.iter().any(|n| n == "send_shoutout"), "the tuple match is read");
        assert!(called.iter().any(|n| n == "add_blocked_term"), "`let cmd` conditions are read");
        assert!(called.iter().any(|n| n == "slash_founders"), "`let cmd` matches are read");
        let missing: Vec<&String> = called.iter().filter(|name| !arms.contains(name.as_str())).collect();
        assert!(missing.is_empty(), "no arm in slash_backend.rs for {missing:?}");
        assert!(arms.contains("set_favorite_channel"));
    }
}
