pub mod default_name_color;
pub mod account_roster;
pub mod watch_minutes;
pub mod badge_progress;
pub mod link_detect;
pub mod web_link;
pub mod background_service;
pub mod badge_feed;
pub mod badge_polling_service;
pub mod badge_earn;
pub mod badge_fold;
pub mod badge_order;
pub mod badge_index;
pub mod badge_service;
pub mod browse_languages;
pub mod i18n;
pub mod badge_standing;
pub mod badge_reminders;
pub mod badge_widget_snapshot;
pub mod badge_wall;
pub mod badge_window;
pub mod bttv_pro_service;
pub mod shared_lookup;
pub mod member_link;
pub mod own_accolades;
pub mod own_line_holds;
pub mod own_line_slot;
pub mod watch_places;
pub mod chat_preview;

pub mod account_automations;
pub mod account_store;
pub mod activity_history_service;
// Phones only: ad-free live playback. Desktop keeps the ad-neutral core and
// its `playback.resolve` plugin seam; a phone can't host a plugin (it is a
// spawned native process), so the same work happens in-core there. Its rules
// (the splice, the filter, the vertical view's stand-down) are tested on
// desktop; every call site stays `#[cfg(mobile)]`.
#[cfg(any(mobile, test))]
pub mod ad_bypass;
pub mod ad_detect;
pub mod app_paths;
// Desktop-only: Autopilot's Missing badges mode keeps StreamNook running in
// the tray (background_mode) and owns the login entry that starts it there
// (autostart).
#[cfg(desktop)]
pub mod autostart;
#[cfg(desktop)]
pub mod background_mode;
pub mod asset_scope;
#[cfg(target_os = "ios")]
pub mod ios_sheet;
pub mod auth_proxy;
pub mod cache_service;
pub mod cast_pick;
#[cfg(target_os = "android")]
pub mod cast_session;
pub mod category_tags;
pub mod changelog;
pub mod channel_media;
pub mod clip_session;
pub mod clip_trim;
pub mod channel_avatars;
pub mod ll_diagnostics;
pub mod channel_points_websocket_service;
pub mod chat_room_redemptions;
pub mod chat_logger_service;
pub mod automod_queue;
pub mod chat_bridge_route;
pub mod chat_history;
pub mod bidi_text;
pub mod chat_rules;
pub mod chat_row_view;
pub mod shared_chat_emotes;
pub mod history_cosmetics;
pub mod command_catalog;
pub mod chat_send_limiter;
pub mod chat_restriction;
pub mod recent_emotes;
pub mod image_upload;
pub mod image_upload_store;
pub mod image_probe;
pub mod room_modes;
pub mod chatter_name;
pub mod text_spans;
pub mod chat_burst;
pub mod chat_profiles;
pub mod chat_translate;
pub mod chat_service;
pub mod client_config;
pub mod client_identity;
pub mod version_report;
pub mod twitch_recap;
pub mod twitch_recap_story;
pub mod recap_share_image;
pub mod recap_streamnook;
pub mod recap_hours_math;
pub mod recap_memes;
pub mod recap_collection;
pub mod pronouns;
pub mod mention_ping;
pub mod mention_watch;
pub mod mention_match;
pub mod mention_inbox;
pub mod island_history;
pub mod mention_pin_row;
pub mod mention_pins;
pub mod stream_manager;
pub mod stream_queue;
pub mod stream_tags;
pub mod streamer_mode;
pub mod streamnook_alert;
pub mod suspicious_users;
pub mod user_notes;
pub mod mod_history;
pub mod chat_warning;
pub mod chatter_card;
pub mod touch_mod_slider;
pub mod room_mod_log;
pub mod unban_requests;
pub mod diagnostic_logger;
pub mod hls_projection;
pub mod hls_seq_ids;
#[cfg(windows)]
pub mod webview2_failures;
// macOS twin: a WebKit web content process that died (recorded, page reloaded).
pub mod webkit_failures;
// Desktop-only: Discord Rich Presence (IPC to a running Discord client).
#[cfg(desktop)]
pub mod discord_service;
// Desktop-only: what the Discord status says, and the pump that sends it.
#[cfg(desktop)]
pub mod discord_presence;
// Desktop-only: the viewer's own Discord look for the Discord Status preview.
#[cfg(desktop)]
pub mod discord_look;
// macOS supplies its own socket discovery; see the file header for why the
// crate's Unix finder cannot locate Discord there.
#[cfg(target_os = "macos")]
pub mod discord_ipc_macos;
pub mod drop_playback;
#[cfg(desktop)]
pub mod drop_slot;
pub mod drops_auth_service;
pub mod drop_words;
pub mod drops_overview;
pub mod drops_service;
pub mod evolution;
pub mod game_suggest;
pub mod wallet_glyph;
pub mod watched_chest;
pub mod reward_drops;
pub mod reward_redeem;
pub mod rewards_drops;
pub mod watch_drop;
pub mod watch_drops;
pub mod emoji_service;
pub mod spellcheck;
pub mod asset_cache_queue;
pub mod emote_credit;
pub mod emote_match;
pub mod emote_moment;
pub mod emote_picker;
pub mod emote_prefetch_service;
#[cfg(test)]
mod emote_golden;
pub mod emote_restamp;
pub mod emote_alerts;
pub mod emote_owned;
pub mod emote_service;
pub mod emote_set_cache;
pub mod emote_standing;
pub mod legendary_emotes;
pub mod legendary_season;
pub mod legendary_chests;
pub mod hermes_user;
pub mod twitch_smilies;
pub mod twitch_smiley_style;
pub mod eventsub_budget;
pub mod eventsub_moderation;
pub mod eventsub_service;
pub mod ffz_room_badges;
pub mod file_log;
pub mod app_exit;
pub mod http;
pub mod sn_transport;
pub mod hype_train_kind;
pub mod hype_train_watch;
pub mod irc_service;
pub mod ivr;
pub mod late_third_party;
pub mod irc_transport;
pub mod kick_auth_service;
pub mod linked_accounts;
pub mod member_alias;
pub mod modroom_auth_service;
pub mod tiktok_auth_service;
pub mod youtube_auth_service;
pub mod favorite_categories;
pub mod hidden_channels;
pub mod favorite_live_service;
// Every change to the favorite lists, and their repairs.
pub mod favorite_channels;
// The live line for the desktop chat dock and the phone chats.
pub mod chat_dock_live;
pub mod live_announce;
pub mod live_bookmark;
// Per-channel go-live mutes and Copy from Twitch.
pub mod live_mute;
pub mod live_notification_service;
pub mod offline_room;
pub mod onsite_notifications;
pub mod membership_gifts;
pub mod membership_status;
pub mod provider_categories;
pub mod provider_live_service;
pub mod provider_pace;
pub mod link_adapt;
pub mod ll_origin;
pub mod page_watchdog;
pub mod playback_reload;
pub mod theme_palette;
pub mod settings_backups;
pub mod install_marker;
pub mod settings_catalog;
pub mod search_relevance;
pub mod suggest_platforms;
pub mod alert_types;
pub mod notice_types;
// Phones only: go-live push registration. Its rules are tested on desktop.
#[cfg(any(mobile, test))]
pub mod push_alerts;
// The registration's state machine, pure, so its rules are tested on desktop.
#[cfg(any(mobile, test))]
pub mod push_plan;
// Phones only: the background go-live check and its never-twice record. Its
// rules are tested on desktop.
#[cfg(any(mobile, test))]
pub mod live_poll;
pub mod client_capabilities;
#[cfg(test)]
mod ll_soak;
#[cfg(test)]
mod link_soak;
pub mod log_service;
pub mod resource_log;
pub mod runtime_watchdog;
pub mod sign_in_profile;
pub mod ui_hang_watchdog;
pub mod window_aspect;
pub mod media_glow;
pub mod mod_log_storage_service;
pub mod moderation;
// MultiNook's tile relay: desktop for the grid, and Android for the tiles a
// dual-screen handheld plays on its second screen (services::tv_screen).
#[cfg(any(desktop, target_os = "android"))]
pub mod multi_nook_server;
/// iPhones have no MultiNook grid, so the tile notices the shared relays
/// (TikTok, YouTube) send go nowhere there.
#[cfg(not(any(desktop, target_os = "android")))]
pub mod multi_nook_server {
    pub(crate) use crate::services::tile_end::{provider_tile_ended, ProviderEndState, TileFetch};

    pub(crate) fn note_tile_playlist_request(_stream_id: &str) {}

    pub(crate) fn report_tile_ended(_stream_id: &str) {}

    pub fn rebuild_tile_at_edge(_stream_id: &str) -> bool {
        false
    }

    pub struct MultiNookServer;

    impl MultiNookServer {
        pub async fn stop_all() -> anyhow::Result<()> {
            Ok(())
        }
    }
}
pub mod tile_end;
pub mod multi_nook_meta;
#[cfg(desktop)]
pub mod multi_nook_raids;
pub mod profile_cache_service;
pub mod providers;
pub mod quality;
pub mod my_clips;
pub mod relay_probe;
pub mod reminder_service;
pub mod seventv_auth_service;
pub mod seventv_cosmetics_resolver;
pub mod seventv_eventapi;
pub mod song_id;
pub mod stream_server;
pub mod cache_file_server;
pub mod sub_standing;
pub mod sub_badge;
pub mod follow_lookup;
pub mod streamnook_backend;
pub mod css_fill;
pub mod cosmetics_registry;
pub mod cosmetic_closet;
pub mod boot_clock;
pub mod member_batches;
pub mod member_profile;
pub mod member_rewards;
pub mod member_signin;
pub mod member_stats;
pub mod member_theme;
pub mod view_marks;
pub mod profile_view;
pub mod profile_snapshot;
pub mod watch_stats;
pub mod flv_fmp4;
pub mod tiktok_relay;
pub mod ts_fmp4;
pub mod webm_fmp4;
pub mod youtube_dash;
pub mod youtube_potoken;
pub mod youtube_sabr;
pub mod twitch_auth_service;
pub mod twitch_web_gql;
pub mod twitch_integrity;
pub mod bits;
// A channel's Twitch Charity fundraiser, for the Donate entry.
pub mod charity;
pub mod count_text;
pub mod twitch_resolver;
pub mod twitch_view;
pub mod twitch_limits;
pub mod token_vault;
#[cfg(target_os = "android")]
pub mod tv_screen;
#[cfg(target_os = "android")]
pub mod phone_tiles;
pub mod twitch_chat_history;
pub mod twitch_service;
pub mod twitch_approval;
pub mod twitch_signin;
pub mod twitch_profile_edit;
pub mod universal_cache_service;
pub mod update_watch;
pub mod user_message_history_service;
pub(crate) mod channel_ids;
pub mod channel_link_service;
pub mod channel_points_summary;
pub mod channel_relationship;
pub mod channel_rewards;
pub mod channel_state;
// The phone chat pane's open rooms (both phone shells).
pub mod chat_tabs;
pub mod chat_picker;
// Rebuilds a dead Twitch chat connection with its rooms (the phones' reload and watchdog).
pub mod chat_recovery;
// A native shell's outage row and gap backfill for Twitch chat.
pub mod chat_outage;
pub mod collaboration;
pub mod shared_chat;
pub mod link_preview_cache;
pub mod shared_chat_source;
// The Custom interface font's files on the phones.
pub mod custom_font;
pub mod share_link;
// streamnook:///badge/<set>[/<version>] deep links to a badge's detail.
pub mod badge_link;
// streamnook:///category/<id> links: parse, build, and what Twitch says the id is.
pub mod category_link;
// The one inbound-link type, its route, and the slot that holds one for the page.
pub mod inbound_link;
pub mod slash_commands;
pub mod chat_top_stack;
pub mod watch_dock;
pub mod reply_thread;
// The dock's Commands card and Moderation card rules (slice 3).
pub mod dock_pad;
pub mod mod_snapshot;
pub mod poll_view;
pub mod predictions;
pub mod sleep_timer;
pub mod slash_dispatch;
pub mod stream_pulse;
pub mod nuke;
pub mod hls_kind;
pub mod home_snapshot;
pub mod unified_discover;
pub mod unified_following;
pub mod muted_segments;
pub mod vod_chapters;
pub mod vod_progress_service;
pub mod vod_replay;
pub mod vod_sync;
pub mod vod_storyboard;
pub mod watch_heartbeat_service;
pub mod whisper_gql;
pub mod watch_session;
pub mod watch_start;
pub mod app_presence;
pub mod app_links;
pub mod earning_gate;
pub mod whisper_inbox;
pub mod whisper_live;
pub mod whisper_recipients;
pub mod whisper_service;
pub mod whisper_store;
pub mod whisper_sync;
pub mod whisper_send;
pub mod whisper_claims;
pub mod inbox_counts;
pub mod window_visibility;
// Desktop-only: Performance mode, the cheap look while StreamNook is in the
// background (or always).
#[cfg(desktop)]
pub mod performance_mode;
// The operating system's own notifications (desktop).
#[cfg(desktop)]
pub mod system_notify;
// Windows: the NSIS install, its updates, and the move from the portable exe.
#[cfg(windows)]
pub mod installer_update;
// A notification when someone mentions you in a Twitch chat (desktop).
#[cfg(desktop)]
pub mod mention_notify;
// Channel points and prediction notifications, drawn per channel (desktop).
#[cfg(desktop)]
pub mod points_notify;
