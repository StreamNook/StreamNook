use crate::services::background_service::BackgroundService;
use crate::services::drops_service::DropsService;
use crate::services::emote_service::EmoteService;
use crate::services::twitch_auth_service::TwitchAuthService;
use crate::models::automations::{AutomationPrefs, Automations};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::{Arc, Mutex};
use tokio::sync::{Mutex as TokioMutex, RwLock};

/// Web Audio processing for the player: a dynamics compressor followed by a
/// makeup-gain stage. Together they level out loud/quiet swings and let the
/// stream be pushed louder than the source without the clipping you'd get from
/// raising volume past 100%. Off by default; flipping `enabled` applies the
/// values below, which are tuned as a gentle, pleasant starting point the user
/// can then adjust.
#[derive(Serialize, Deserialize, Clone)]
pub struct AudioBoostSettings {
    #[serde(default)]
    pub enabled: bool,
    #[serde(default = "default_audio_gain")]
    pub gain: f32, // Makeup gain multiplier applied after compression (1.0 = unity)
    #[serde(default = "default_audio_threshold")]
    pub threshold: f32, // dB, level where compression begins
    #[serde(default = "default_audio_knee")]
    pub knee: f32, // dB, how gradually compression ramps in around the threshold
    #[serde(default = "default_audio_ratio")]
    pub ratio: f32, // x:1 compression ratio above the threshold
    #[serde(default = "default_audio_attack")]
    pub attack: f32, // seconds to clamp down once over the threshold
    #[serde(default = "default_audio_release")]
    pub release: f32, // seconds to ease back off once under the threshold
}

/// Blur behind glass, on everywhere: every desktop now renders with a
/// Chromium-family compositor (WebView2, CEF) or WebKit on macOS, where a
/// backdrop blur is a one-off filter rather than a per-frame layer walk.
fn default_glass_blur() -> bool {
    true
}

fn default_audio_gain() -> f32 {
    1.5
}
fn default_audio_threshold() -> f32 {
    -30.0
}
fn default_audio_knee() -> f32 {
    30.0
}
fn default_audio_ratio() -> f32 {
    6.0
}
fn default_audio_attack() -> f32 {
    0.003
}
fn default_audio_release() -> f32 {
    0.25
}

impl Default for AudioBoostSettings {
    fn default() -> Self {
        Self {
            enabled: false,
            gain: default_audio_gain(),
            threshold: default_audio_threshold(),
            knee: default_audio_knee(),
            ratio: default_audio_ratio(),
            attack: default_audio_attack(),
            release: default_audio_release(),
        }
    }
}

impl AudioBoostSettings {
    /// Every value held to the range the audio graph accepts, so a bad write
    /// can never reach a compressor or gain node. A non-finite value takes the
    /// default.
    pub fn clamped(self) -> Self {
        let d = Self::default();
        let fit = |v: f32, lo: f32, hi: f32, fallback: f32| if v.is_finite() { v.clamp(lo, hi) } else { fallback };
        Self {
            enabled: self.enabled,
            gain: fit(self.gain, 0.0, 4.0, d.gain),
            threshold: fit(self.threshold, -100.0, 0.0, d.threshold),
            knee: fit(self.knee, 0.0, 40.0, d.knee),
            ratio: fit(self.ratio, 1.0, 20.0, d.ratio),
            attack: fit(self.attack, 0.0, 1.0, d.attack),
            release: fit(self.release, 0.0, 1.0, d.release),
        }
    }
}

/// Song identification (the /song command and the player's music button):
/// how long to listen and how many times to try again. The page captures and
/// clamps them (3 to 30 seconds, 0 to 3 retries); this is where they persist.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct SongIdSettings {
    /// Seconds of audio to fingerprint.
    #[serde(default = "default_song_capture_seconds")]
    pub capture_seconds: u32,
    /// Extra listens when the first finds nothing.
    #[serde(default = "default_song_retries")]
    pub retries: u32,
}

fn default_song_capture_seconds() -> u32 {
    10
}
fn default_song_retries() -> u32 {
    1
}

impl Default for SongIdSettings {
    fn default() -> Self {
        Self { capture_seconds: default_song_capture_seconds(), retries: default_song_retries() }
    }
}

#[derive(Serialize, Deserialize, Clone)]
pub struct VideoPlayerSettings {
    pub max_buffer_length: u32,
    pub autoplay: bool,
    pub muted: bool,
    pub volume: f32,
    pub start_quality: i32,
    pub lock_aspect_ratio: bool,
    /// When true the letterbox bars stay solid black (cinema). Default false makes
    /// them match the theme background so the video appears to float.
    #[serde(default)]
    pub cinema_mode: bool,
    /// While a stream or VOD plays in the main window, the title bar slides
    /// away and the picture takes the top edge; the bar comes back when the
    /// pointer reaches the top. Off by default.
    #[serde(default)]
    pub hide_title_bar_while_watching: bool,
    #[serde(default)]
    pub audio_boost: AudioBoostSettings,
    #[serde(default)]
    pub song_id: SongIdSettings,
    /// Drive playback through the parts-based LL-HLS origin (Twitch-parity
    /// latency) instead of the whole-segment path. On by default since 2026-09-21,
    /// when it was measured level with twitch.tv on H.264 and 1440p channels; the
    /// frontend syncs it to the runtime kill switch at startup. Off remains the
    /// fallback for a channel or machine that stutters on it.
    #[serde(default = "default_true")]
    pub experimental_low_latency: bool,
    /// Set once the engine has been switched on by default for this install.
    /// Every file written before the default flipped carries the old `false`
    /// that nobody chose; `enable_low_latency_engine_once` flips it exactly one
    /// time, and a viewer who turns it off afterwards stays off.
    #[serde(default)]
    pub low_latency_engine_defaulted: bool,
    /// Displayed "behind live" the viewer wants to ride at on the low-latency path
    /// (seconds). Lower rides closer to live but needs a capable system/connection;
    /// higher is safer. The player adds the display calibration to get the real cushion
    /// and governor target. Default 2.5.
    /// The viewer's live-edge gap in displayed seconds, or `None` for the
    /// automatic per-path default the frontend resolves (parts origin,
    /// promoted low-latency broadcast, normal-latency broadcast). Was a
    /// plain `f32` defaulting to 6.0; see `retire_legacy_live_edge_gap`.
    #[serde(default)]
    pub ll_target_latency: Option<f32>,
    /// Scrolling over the player adjusts volume. On by default.
    #[serde(default = "default_true")]
    pub scroll_volume: bool,
    /// Scrolling down over the player opens the channel About drawer. On by
    /// default. When `scroll_volume` is also on, the plain wheel belongs to
    /// volume and this moves to Shift + scroll down, so both can coexist.
    #[serde(default = "default_true")]
    pub scroll_about_reveal: bool,
    /// A click on the video pauses and plays it (the main player and a
    /// maximized MultiNook tile). Off by default, as a click was before 8.8.16:
    /// it only moves focus out of a text box so the player keys work. Pausing
    /// stops the download whichever way it happens, so this changes only what
    /// a click does.
    #[serde(default)]
    pub click_to_pause: bool,
    /// Middle-clicking the player toggles mute. On by default.
    #[serde(default = "default_true")]
    pub middle_click_mute: bool,
    /// Middle-clicking a stream card or sidebar row opens it in MultiNook. On
    /// by default.
    #[serde(default = "default_true")]
    pub middle_click_multinook: bool,
    /// The keyboard's media keys (play/pause, next, previous) reach the player.
    /// On by default. Off keeps StreamNook out of the system media controls so
    /// the keys go to the viewer's music player instead. Read once at launch
    /// (Windows): it is a browser switch, so a change applies on the next start.
    #[serde(default = "default_true")]
    pub media_keys: bool,
    /// What playing a paused LIVE stream does (SN-247, SN-302): "resume"
    /// (default) picks up where it was paused and jumps to live once the pause
    /// has outlived the stream's window (about 30 s); "live" always jumps to
    /// the live edge. A VOD always resumes. Every player reads it where it
    /// decides a resync (desktop `utils/pausePark.ts`, Android
    /// `mobile/player/pausePolicy.ts`, iPhone `PausePark`).
    #[serde(default = "default_unpause_behavior")]
    pub unpause_behavior: String,
    /// How much one wheel notch moves the volume (0.01-0.25). Default 5%.
    #[serde(default = "default_wheel_volume_step")]
    pub wheel_volume_step: f32,
    /// Reopen a VOD where the viewer left off. On by default; off starts every
    /// VOD from the top (positions are still recorded for the cards).
    #[serde(default = "default_true")]
    pub resume_vod_playback: bool,
    /// Keep Continue Watching in step across the viewer's StreamNook installs
    /// (and their place in Twitch's own apps), so a VOD left on one device
    /// resumes on another. On by default; only applies while
    /// `resume_vod_playback` is on.
    #[serde(default = "default_true")]
    pub sync_vod_progress: bool,
    /// Home's Continue Watching row also shows the live broadcasts the viewer
    /// left partway through (the `live_bookmark` entries), opening each one's
    /// recording at that spot. Off by default: a stream you quit stays off the
    /// row unless you ask for it. Only applies while `resume_vod_playback` is on.
    #[serde(default)]
    pub continue_watching_live: bool,
    /// Ad-free live playback (Android). Routes the playlist through a public
    /// relay and strips ad segments out of what the player is served. On by
    /// default, matching the behavior the phone app shipped with through 7.8.6.
    /// Read only by the Android build; desktop resolves through its plugin
    /// seam and ignores this.
    #[serde(default = "default_true")]
    pub ad_bypass_enabled: bool,
    /// Relay bases to prefer, comma or newline separated. Empty means the
    /// bundled pool, which is what almost everyone should use.
    #[serde(default)]
    pub ad_bypass_proxies: String,
    /// What leaving the app does while a stream is playing (Android only).
    ///
    /// Leaving the app always floats the video in a system picture-in-picture
    /// window where the phone allows it; this decides what happens after that:
    /// "pip"   - closing the window ends the stream. Default.
    /// "audio" - "Background play": closing the window, or leaving when the
    ///           video cannot float, keeps the stream going on its audio-only
    ///           rendition behind a media notification, which taps back into
    ///           the app.
    ///
    /// The audio path is not merely a preference. Backgrounding without PiP
    /// destroys the activity's window surface, and Chromium tears down a media
    /// pipeline that has a video track and nowhere to render it. Audio-only has
    /// nothing to render, so it survives.
    #[serde(default = "default_background_mode")]
    pub background_mode: String,
    /// Phones only (SN-283). Leaving the app while a stream plays floats the
    /// video in picture-in-picture. Off skips the window: with Background play
    /// on the stream goes straight to its audio behind the media notification,
    /// with it off it pauses. On by default.
    #[serde(default = "default_true")]
    pub pip_on_leave: bool,
    /// Phones only. On its side the stream fills a long screen by trimming its
    /// top and bottom (never its sides, at most 1.5x). A pinch on the video or
    /// the Player settings switch sets it. The desktop player ignores it.
    #[serde(default)]
    pub zoom_to_fill: bool,
    /// Phones only (SN-269). On its side, a swipe up or down on the left half
    /// of the video sets the screen brightness, on the right half the volume.
    /// Off leaves vertical swipes on the video alone. On by default.
    #[serde(default = "default_true")]
    pub swipe_dials: bool,
    /// Phones only (SN-40). A dual-format Twitch stream (one that also
    /// broadcasts a portrait picture) opens in its vertical view. Off by
    /// default: landscape until the viewer picks Vertical on the player's view
    /// pill, which remembers the last pick. Backend-owned: written only by
    /// `commit_vertical_view` after a pick played (`adopt_backend_owned`
    /// keeps it through every other save), read only by the core.
    #[serde(default)]
    pub vertical_view: bool,
    /// Desktop player control bar: show the live latency pill next to the LIVE
    /// button (e.g. `1.8s` with health state, click to jump live, Shift+click
    /// or right-click to toggle stats). On by default.
    #[serde(default = "default_true")]
    pub show_stream_bar_latency: bool,
    /// Mirror the video picture left-to-right (`scaleX(-1)` on `<video>` only,
    /// leaving controls, overlays, and captions unflipped). Off by default.
    #[serde(default)]
    pub flip_video_horizontal: bool,
    /// Desktop only (SN-901): keep stream title, tags, action buttons, and the
    /// bottom player control bar visible without hovering the video. Off by default.
    #[serde(default)]
    pub always_show_stream_info: bool,
}

fn default_background_mode() -> String {
    "pip".to_string()
}

/// A fresh install keeps the audio going on lock or Home when the video cannot
/// float (Background play on). An older file without the key stays on "pip".
fn first_run_background_mode() -> String {
    "audio".to_string()
}

fn default_unpause_behavior() -> String {
    "resume".to_string()
}

fn default_wheel_volume_step() -> f32 {
    0.05
}

impl Default for VideoPlayerSettings {
    fn default() -> Self {
        Self {
            max_buffer_length: 120,
            autoplay: true,
            muted: false,
            volume: 1.0,
            start_quality: -1,
            lock_aspect_ratio: true,
            cinema_mode: false,
            hide_title_bar_while_watching: false,
            audio_boost: AudioBoostSettings::default(),
            song_id: SongIdSettings::default(),
            experimental_low_latency: true,
            low_latency_engine_defaulted: true,
            ll_target_latency: None,
            ad_bypass_enabled: true,
            ad_bypass_proxies: String::new(),
            background_mode: first_run_background_mode(),
            pip_on_leave: true,
            scroll_volume: true,
            scroll_about_reveal: true,
            click_to_pause: false,
            middle_click_mute: true,
            middle_click_multinook: true,
            media_keys: true,
            unpause_behavior: default_unpause_behavior(),
            wheel_volume_step: 0.05,
            resume_vod_playback: true,
            sync_vod_progress: true,
            continue_watching_live: false,
            zoom_to_fill: false,
            swipe_dials: true,
            vertical_view: false,
            show_stream_bar_latency: true,
            flip_video_horizontal: false,
            always_show_stream_info: false,
        }
    }
}

#[derive(Serialize, Deserialize, Clone)]
pub struct CacheSettings {
    pub enabled: bool,
    pub expiry_days: u32,
}

impl Default for CacheSettings {
    fn default() -> Self {
        Self {
            enabled: true,
            expiry_days: 7,
        }
    }
}

#[derive(Serialize, Deserialize, Clone)]
pub struct StreamlinkSettings {
    /// Total budget (seconds) for the native resolver's retry-until-live loop.
    pub stream_timeout: u32,
    /// Delay (seconds) between native resolve attempts (0 = single attempt).
    pub retry_streams: u32,
    /// Request Twitch's Enhanced Broadcasting variants (h265 + AV1 in addition
    /// to h264) when resolving.
    #[serde(default = "default_true")]
    pub enhanced_codecs: bool,
}

impl Default for StreamlinkSettings {
    fn default() -> Self {
        Self {
            stream_timeout: 60,
            retry_streams: 3,
            enhanced_codecs: true,
        }
    }
}

#[derive(Serialize, Deserialize, Clone)]
pub struct ChatDesignSettings {
    pub show_dividers: bool,
    pub alternating_backgrounds: bool,
    pub message_spacing: u32,    // 0-20 pixels
    #[serde(default = "default_padding_style", deserialize_with = "deserialize_padding_style")]
    pub padding_style: String,
    /// The pattern behind chat messages: one of `CHAT_BACKGROUNDS`. Anything
    /// else (null, a number, an unknown name) reads as "default".
    #[serde(default = "default_chat_background", deserialize_with = "deserialize_chat_background")]
    pub chat_background: String,
    pub font_size: u32,          // 10-20 pixels
    pub font_weight: u32,        // 300-700
    pub mention_color: String,   // Hex color for @ mentions
    pub reply_color: String,     // Hex color for reply threads
    pub mention_animation: bool, // Enable red-shift animation for mentions
    /// Keep a mention or reply to you tinted in its color for as long as it is
    /// on screen, instead of only flashing as it lands.
    #[serde(default)]
    pub mention_hold: bool,
    /// SN-284: a mention, reply, highlight word or gift to you received live
    /// stays pinned at the top of the chat you are reading for
    /// `pin_mentions_minutes` of using StreamNook (services::mention_inbox and
    /// services::mention_pins decide the pins). Off by default.
    #[serde(default)]
    pub pin_mentions: bool,
    /// How long a pinned mention stays, in minutes of use: 1 to 60, or 0 for
    /// "Until I close them" (a pin with no clock). Rust clamps anything else.
    #[serde(default = "default_pin_mentions_minutes")]
    pub pin_mentions_minutes: u32,
    /// The most pins at once, 1 to 25; the oldest ends for good when a new one
    /// would pass it. A field-level default would read 0, so it has its own fn.
    #[serde(default = "default_pin_mentions_max")]
    pub pin_mentions_max: u32,
    #[serde(default)]
    pub show_timestamps: bool, // Show timestamp next to each message
    #[serde(default)]
    pub show_timestamp_seconds: bool, // Include seconds in timestamps
    /// "12h" (default) | "24h". Read by irc_service's timestamp formatter.
    #[serde(default = "default_timestamp_format")]
    pub timestamp_format: String,
    /// "inline" (default): the time leads the name line. "own_line": the time
    /// sits on its own line above the message.
    #[serde(default = "default_timestamp_position")]
    pub timestamp_position: String,
    // The fields below were added to the TS type over time but were missing here,
    // so they silently failed to persist (serde drops unknown fields on save).
    // Each carries a serde default matching the frontend default so old
    // settings.json files (which lack the field) still load.
    #[serde(default = "default_emote_scale")]
    pub emote_scale: f64, // Inline emote size multiplier (0.5-3)
    /// "always" (default) | "hover" | "never": animated emotes play, play only
    /// while the row is hovered, or show their first frame. A real CPU lever.
    #[serde(default = "default_animate_emotes")]
    pub animate_emotes: String,
    /// Twitch chat GIFs (Tier 2/3 subscribers): render the asset, or a chip
    /// that reveals it on click. Default true.
    #[serde(default = "default_true")]
    pub show_chat_gifs: bool,
    /// Drops progress in chat for the channel this account is earning on: the
    /// bar above the message box on desktop, the drop card on Android.
    /// Default true, also for a settings file saved before it existed.
    #[serde(default = "default_true")]
    pub show_drops_in_chat: bool,
    /// A channel's charity fundraiser as a card at the top of its chat: the
    /// cause, how much is raised and a Donate button. Default true, also for
    /// a settings file saved before it existed.
    #[serde(default = "default_true")]
    pub fundraiser_card: bool,
    /// The Hype Train progress bar at the top of chat while a hype train runs.
    /// Default true, also for a settings file saved before it existed.
    #[serde(default = "default_true")]
    pub show_hype_train: bool,
    /// Twitch chat GIF size multiplier on the 80px base height, held to
    /// `GIF_SCALE_MIN..=GIF_SCALE_MAX` on every load and save. Default 1.
    #[serde(default = "default_gif_scale", deserialize_with = "deserialize_gif_scale")]
    pub gif_scale: f64,
    /// Opacity of backfilled history rows, 0-100 (100 = same as live).
    #[serde(default = "default_backfill_opacity")]
    pub backfill_opacity: u32,
    #[serde(default = "default_emote_margin")]
    pub emote_margin: f64, // Horizontal margin around emotes, rem
    #[serde(default = "default_emote_hover_size")]
    pub emote_hover_size: u32, // Enlarged emote height in hover preview, px
    #[serde(default = "default_deleted_message_style")]
    pub deleted_message_style: String, // strikethrough | hidden | dimmed | italic | keep
    #[serde(default)]
    pub hide_shared_chat: bool,
    #[serde(default = "default_true")]
    pub paint_mentions_in_body: bool,
    #[serde(default)]
    pub compact_emote_tooltips: bool,
    /// The typed word beside each emote, so a sentence of emotes still reads:
    /// "off" (default) | "under" (a small caption under the emote) | "after"
    /// (the word follows it) | "chips" (a pill of a small emote and the word).
    #[serde(default = "default_emote_words")]
    pub emote_words: String,
    /// Word only the emotes of a message that also has plain words
    /// (`MessageMetadata::has_words`), so an emote-only message stays bare.
    #[serde(default = "default_true")]
    pub emote_words_sentences_only: bool,
    /// Size of the emote's word against its look's own size, held to
    /// `EMOTE_WORDS_SCALE_MIN..=EMOTE_WORDS_SCALE_MAX` on every load. Default 1.
    #[serde(
        default = "default_emote_words_scale",
        deserialize_with = "deserialize_emote_words_scale"
    )]
    pub emote_words_scale: f64,
    #[serde(default = "default_true")]
    pub ffz_emote_effects: bool,
    #[serde(default = "default_true")]
    pub bttv_emote_modifiers: bool,
    #[serde(default)]
    pub show_emote_modifier_text: bool,
    /// Render the last emote of a "Gigantify an Emote" power-up message
    /// (msg-id gigantified-emote-message) at 4x below the message body.
    #[serde(default = "default_true")]
    pub giant_emotes: bool,
    /// Which half of the user card opens first: the profile body (default) or
    /// their recent messages.
    #[serde(default)]
    pub user_card_opens_messages: bool,
    #[serde(default = "default_true")]
    pub seventv_emote_notices: bool,
    #[serde(default = "default_true")]
    pub link_previews: bool,
    #[serde(default)]
    pub link_preview_keep_link: bool,
    #[serde(default = "default_true")]
    pub shorten_links: bool,
    #[serde(default)]
    pub link_preview_trusted_domains: Vec<String>,
    // Username prefix styling: separator glyph + name emphasis + color source.
    #[serde(default = "default_username_separator")]
    pub username_separator: String, // none | colon | dot | arrow | pipe | dash
    #[serde(default = "default_username_style")]
    pub username_style: String, // plain | bar | chip | brackets | dot
    #[serde(default = "default_username_accent_source")]
    pub username_accent_source: String, // user | theme
    /// The hover buttons (Ban, Delete and a timeout in the corner of the
    /// hovered message): "buttons" or "none". Older files also hold "both"
    /// and "drag", from when this also switched drag to tiles on;
    /// `retire_mod_tiles` moves those on load.
    #[serde(default = "default_mod_action_style")]
    pub mod_action_style: String,
    #[serde(default = "default_pinned_collapsed_style")]
    pub pinned_collapsed_style: String, // bar | hidden
    /// The slider on a message's left edge: drag right through the timeout
    /// steps to Ban, release to apply. Moderators only.
    #[serde(default = "default_true")]
    pub mod_slider: bool,
    /// The slider's first step deletes the message.
    #[serde(default = "default_true")]
    pub mod_slider_delete: bool,
    /// The slider's timeouts in seconds (drawn shortest first whatever order
    /// they are saved in).
    #[serde(default = "default_mod_slider_timeouts")]
    pub mod_slider_timeouts: Vec<u32>,
    /// The slider ends in Ban.
    #[serde(default = "default_true")]
    pub mod_slider_ban: bool,
    /// The phones' press-and-hold menu offers Delete, Timeout and Ban.
    /// Moderators only; the user card's Moderate row keeps them either way.
    #[serde(default = "default_true")]
    pub mod_hold_buttons: bool,
    /// How far the slider's steps sit apart, the same at every chat width:
    /// "short" (18 px), "medium" (22 px), "long" (28 px); a narrow chat
    /// squeezes them to fit.
    #[serde(default = "default_mod_slider_length")]
    pub mod_slider_length: String,
    /// How the slider draws a pull: "preview" (the message stays put and
    /// shows the step struck through in its color, a chip names it),
    /// "rail" (every step laid out on a rail over the message) or "capsule"
    /// (the message slides aside for a capsule that names the step).
    #[serde(default = "default_mod_slider_style")]
    pub mod_slider_style: String,
    /// The phones' swipes the other way round: left moderates (the slider
    /// mirrored, Delete nearest the right edge) and right replies.
    #[serde(default)]
    pub mod_slider_flipped: bool,
    /// Line buttons: small action buttons at the start of every line a
    /// moderator can act on, one click each. They take the left edge, so the
    /// slider grip is not drawn while they are on. Moderators only.
    #[serde(default)]
    pub mod_line_buttons: bool,
    /// The line buttons start with Delete.
    #[serde(default = "default_true")]
    pub mod_line_delete: bool,
    /// The line buttons' timeouts in seconds (drawn shortest first).
    #[serde(default = "default_mod_line_timeouts")]
    pub mod_line_timeouts: Vec<u32>,
    /// The line buttons end with Ban.
    #[serde(default = "default_true")]
    pub mod_line_ban: bool,
    /// When the line buttons show: "hover" (only on the line under the
    /// pointer, pushing its text over) or "always" (on every line).
    #[serde(default = "default_mod_line_show")]
    pub mod_line_show: String,
    /// "hsl_loop" (default) walks a chatter's color toward the readable side
    /// of the theme; "off" renders it as Twitch sent it.
    #[serde(default = "default_name_color_adjustment")]
    pub name_color_adjustment: String,
    // Badges, entrance, emoji, emote extras, replies and links: the render
    // options the OBS overlay had that chat did not.
    #[serde(default = "default_true")]
    pub show_badges: bool,
    #[serde(default = "default_badge_scale")]
    pub badge_scale: f64,
    /// A channel's own moderator and VIP badge art from its FrankerFaceZ room
    /// in place of Twitch's (`services::ffz_room_badges`).
    #[serde(default = "default_true")]
    pub ffz_custom_role_badges: bool,
    #[serde(default = "default_true")]
    pub show_third_party_badges: bool,
    #[serde(default)]
    pub hidden_badge_providers: Vec<String>,
    /// The viewer's badge order (SN-296): tier ids left to right
    /// (`services::badge_order`), empty for the default. Rust-owned with
    /// `hidden_badge_providers`: both change only through
    /// `commands::settings::commit_badge_lists`, and every other save keeps
    /// them (`Settings::adopt_backend_owned`). A bad entry never fails the load.
    #[serde(default, deserialize_with = "lenient_string_list")]
    pub badge_order: Vec<String>,
    /// Your own StreamNook badge beside your name on this screen (chat rows,
    /// your profile header). Off leaves it out here only, for clean screenshots;
    /// nothing is written anywhere else (`chat_row_view::own_badge_hidden`).
    #[serde(default = "default_true")]
    pub show_own_streamnook_badge: bool,
    /// How many badges a chat row shows before folding the rest into a "+N"
    /// chip (`services::badge_fold`). 0 shows them all. Default 0.
    #[serde(default = "default_badge_fold_limit")]
    pub badge_fold_limit: u8,
    /// Set once `move_badge_fold_to_show_all_once` has run. Field default
    /// false so a file from before it existed takes the move; a new install
    /// starts with it set.
    #[serde(default)]
    pub badge_fold_show_all_adopted: bool,
    /// StreamNook atmospheres (and the Cologne event look) behind members' chat
    /// rows. Profiles show them either way.
    #[serde(default = "default_true")]
    pub show_chat_atmospheres: bool,
    #[serde(default = "default_message_entrance")]
    pub message_entrance: String, // none | fade | slide | rise
    #[serde(default = "default_emoji_style")]
    pub emoji_style: String, // system | apple | google | twitter | facebook
    #[serde(default = "default_true")]
    pub show_personal_emotes: bool,
    #[serde(default)]
    pub blur_unlisted_7tv_emotes: bool,
    #[serde(default = "default_giant_emote_align")]
    pub giant_emote_align: String, // left | center | right | inline
    #[serde(default = "default_true")]
    pub show_avatars: bool,
    #[serde(default)]
    pub show_at_sign: bool,
    #[serde(default = "default_reply_style")]
    pub reply_style: String, // full | mention | off
    #[serde(default)]
    pub link_color: String,
    #[serde(default = "default_true")]
    pub link_underline: bool,
    // Optional on the TS side and left optional here on purpose: the frontend
    // applies its own default when the key is absent, and turning an absent
    // key into a concrete value on save would change what a fresh install
    // sees. Absent stays absent.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub activity_font_size: Option<u32>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub username_colon: Option<bool>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub pinned_start_collapsed: Option<bool>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub polls_start_collapsed: Option<bool>,
    /// Live predictions wait as a strip (absent: on for desktop, off for the phones).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub predictions_start_collapsed: Option<bool>,
    /// Show confetti bursts when a Hype Train levels up (default true, SN-789).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub hype_confetti: Option<bool>,
    /// Hype train confetti that landed on the message box fades away on its
    /// own (default false: it stays until it is brushed away).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub confetti_auto_clear: Option<bool>,
    /// Seconds a landed piece of confetti rests before it fades (0 to 15, default 5;
    /// 0 disables landing on the message box, SN-789).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub confetti_clear_seconds: Option<u32>,
    /// Keep-tinted mention/reply background fill shape: "wash" (default fade)
    /// or "solid" (full dimmed row background, SN-789).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub mention_fill_style: Option<String>,
    /// Sound played when a live message mentions you: a built-in tone id or
    /// `file:<id>` from the custom sounds. Absent or empty means no sound.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub mention_sound: Option<String>,
    /// Mention sound volume, percent of the sound's own level (0-200).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub mention_sound_volume: Option<u32>,
    /// Whether a reply to one of your messages also plays the mention sound,
    /// while `reply_sound` follows the mention sound.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub mention_sound_replies: Option<bool>,
    /// Sound for a reply to one of your messages: absent or empty follows the
    /// mention sound (and `mention_sound_replies`), "none" is silent, anything
    /// else is a built-in tone id or `file:<id>` of its own.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub reply_sound: Option<String>,
    /// Volume of a reply sound of its own, percent of its level (0-200).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub reply_sound_volume: Option<u32>,
    /// @mention text weight in message bodies: regular | medium | bold.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub mention_weight: Option<String>,
    /// @mention slant: inherit (italic inside /me messages) | never | always.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub mention_italic: Option<String>,
    /// /me messages slant (absent = true, as Twitch shows them); false keeps them upright.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub action_italic: Option<bool>,
    /// /me message text wears the chatter's 7TV paint (absent = false: the text takes their
    /// Twitch name colour and only the name keeps its paint).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub paint_action_text: Option<bool>,
    /// @mention shape: plain (coloured text, the default) | pill (tinted capsule).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub mention_style: Option<String>,
    /// @mention colour: absent follows the mentioned user's name colour.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub mention_text_color: Option<String>,
    /// How docked chats are switched in a chat column: menu | tabs.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub chat_dock_switcher: Option<String>,
    /// Ticks on the chat scrollbar where marked rows sit (mentions, subs,
    /// announcements and so on), so a viewer scrolled away can find them.
    #[serde(default = "default_true")]
    pub scrollbar_marks: bool,
    /// Which mark kinds draw: mention (replies to you included) | highlight
    /// | pinned | announcement | sub | redeem | raid | first_time.
    #[serde(default = "default_scrollbar_mark_kinds")]
    pub scrollbar_mark_kinds: Vec<String>,
}

pub fn default_scrollbar_mark_kinds() -> Vec<String> {
    ["mention", "highlight", "pinned", "announcement", "sub", "redeem", "raid"]
        .iter()
        .map(|k| k.to_string())
        .collect()
}

fn default_name_color_adjustment() -> String {
    "hsl_loop".to_string()
}

fn default_badge_scale() -> f64 {
    1.0
}

fn default_badge_fold_limit() -> u8 {
    0
}

fn default_message_entrance() -> String {
    "none".to_string()
}

fn default_emoji_style() -> String {
    "apple".to_string()
}

fn default_giant_emote_align() -> String {
    "center".to_string()
}

fn default_reply_style() -> String {
    "full".to_string()
}

fn default_emote_scale() -> f64 {
    1.0
}

/// Smallest chat GIF size: half the 80px default.
pub const GIF_SCALE_MIN: f64 = 0.5;
/// Largest chat GIF size: twice the 80px default.
pub const GIF_SCALE_MAX: f64 = 2.0;

fn default_gif_scale() -> f64 {
    1.0
}

/// A GIF size held to its range; anything that is not a finite number (a
/// hand-edited file, a stray null) takes the default instead of failing the
/// whole settings load.
pub fn clamp_gif_scale(value: f64) -> f64 {
    if value.is_finite() {
        value.clamp(GIF_SCALE_MIN, GIF_SCALE_MAX)
    } else {
        default_gif_scale()
    }
}

fn deserialize_gif_scale<'de, D>(deserializer: D) -> Result<f64, D::Error>
where
    D: serde::Deserializer<'de>,
{
    let raw = serde_json::Value::deserialize(deserializer)?;
    Ok(clamp_gif_scale(raw.as_f64().unwrap_or_else(default_gif_scale)))
}

/// A list of strings that never fails the whole settings load: `null` or any
/// value that is not an array reads as empty, and entries that are not
/// strings are dropped (a hand-edited file, another build's shape).
fn lenient_string_list<'de, D>(deserializer: D) -> Result<Vec<String>, D::Error>
where
    D: serde::Deserializer<'de>,
{
    let raw = serde_json::Value::deserialize(deserializer)?;
    Ok(raw
        .as_array()
        .map(|items| items.iter().filter_map(|v| v.as_str().map(str::to_string)).collect())
        .unwrap_or_default())
}

/// Smallest emote word: 0.6 of its look's own size.
pub const EMOTE_WORDS_SCALE_MIN: f64 = 0.6;
/// Largest emote word: 1.4 of its look's own size.
pub const EMOTE_WORDS_SCALE_MAX: f64 = 1.4;

fn default_emote_words_scale() -> f64 {
    1.0
}

/// An emote word size held to its range, the default for anything that is not
/// a finite number.
pub fn clamp_emote_words_scale(value: f64) -> f64 {
    if value.is_finite() {
        value.clamp(EMOTE_WORDS_SCALE_MIN, EMOTE_WORDS_SCALE_MAX)
    } else {
        default_emote_words_scale()
    }
}

fn deserialize_emote_words_scale<'de, D>(deserializer: D) -> Result<f64, D::Error>
where
    D: serde::Deserializer<'de>,
{
    let raw = serde_json::Value::deserialize(deserializer)?;
    Ok(clamp_emote_words_scale(
        raw.as_f64().unwrap_or_else(default_emote_words_scale),
    ))
}
fn default_emote_margin() -> f64 {
    0.125
}
fn default_pin_mentions_minutes() -> u32 {
    1
}
fn default_pin_mentions_max() -> u32 {
    10
}

fn default_emote_hover_size() -> u32 {
    96
}
fn default_deleted_message_style() -> String {
    "strikethrough".to_string()
}
fn default_username_separator() -> String {
    "none".to_string()
}
fn default_username_style() -> String {
    "plain".to_string()
}
fn default_username_accent_source() -> String {
    "user".to_string()
}
fn default_mod_action_style() -> String {
    "buttons".to_string()
}
fn default_mod_slider_length() -> String {
    "medium".to_string()
}
fn default_mod_slider_style() -> String {
    "preview".to_string()
}
fn default_mod_line_show() -> String {
    "hover".to_string()
}
fn default_mod_slider_timeouts() -> Vec<u32> {
    crate::services::moderation::DEFAULT_SLIDER_TIMEOUTS.to_vec()
}
fn default_mod_line_timeouts() -> Vec<u32> {
    crate::services::moderation::DEFAULT_LINE_TIMEOUTS.to_vec()
}
fn default_pinned_collapsed_style() -> String {
    "bar".to_string()
}

fn default_padding_style() -> String {
    "cozy".to_string()
}

fn deserialize_padding_style<'de, D>(deserializer: D) -> Result<String, D::Error>
where
    D: serde::Deserializer<'de>,
{
    let raw = serde_json::Value::deserialize(deserializer)?;
    match raw.as_str() {
        Some("cozy") => Ok("cozy".to_string()),
        Some("compact") => Ok("compact".to_string()),
        Some("twitch") => Ok("twitch".to_string()),
        _ => Ok(default_padding_style()),
    }
}

pub const CHAT_BACKGROUNDS: &[&str] = &["default", "gradient", "dots", "grid", "mesh", "vignette"];

fn default_chat_background() -> String {
    "default".to_string()
}

fn deserialize_chat_background<'de, D>(deserializer: D) -> Result<String, D::Error>
where
    D: serde::Deserializer<'de>,
{
    let raw = serde_json::Value::deserialize(deserializer)?;
    let name = raw.as_str().map(|s| s.trim().to_lowercase());
    Ok(match name {
        Some(name) if CHAT_BACKGROUNDS.contains(&name.as_str()) => name,
        _ => default_chat_background(),
    })
}

impl Default for ChatDesignSettings {
    fn default() -> Self {
        Self {
            show_dividers: false,
            alternating_backgrounds: false,
            chat_background: default_chat_background(),
            // Twitch's own chat, measured: 14px text, 4px above and below each
            // message (spacing 8 renders as 8 / 2 per side). Emotes are 2em, so
            // 14px text also gives Twitch's 28px emotes.
            message_spacing: 8,
            padding_style: default_padding_style(),
            font_size: 14,
            font_weight: 400,
            mention_color: "#ff4444".to_string(),
            reply_color: "#ff6b6b".to_string(),
            mention_animation: true,
            mention_hold: false,
            pin_mentions: false,
            pin_mentions_minutes: default_pin_mentions_minutes(),
            pin_mentions_max: default_pin_mentions_max(),
            show_timestamps: false,
            show_timestamp_seconds: false,
            timestamp_format: default_timestamp_format(),
            timestamp_position: default_timestamp_position(),
            emote_scale: 1.0,
            animate_emotes: default_animate_emotes(),
            show_chat_gifs: true,
            show_drops_in_chat: true,
            fundraiser_card: true,
            show_hype_train: true,
            gif_scale: default_gif_scale(),
            backfill_opacity: default_backfill_opacity(),
            emote_margin: 0.125,
            emote_hover_size: 96,
            deleted_message_style: "strikethrough".to_string(),
            hide_shared_chat: false,
            paint_mentions_in_body: true,
            compact_emote_tooltips: false,
            emote_words: default_emote_words(),
            emote_words_sentences_only: true,
            emote_words_scale: default_emote_words_scale(),
            ffz_emote_effects: true,
            bttv_emote_modifiers: true,
            show_emote_modifier_text: false,
            giant_emotes: true,
            user_card_opens_messages: false,
            seventv_emote_notices: true,
            link_previews: true,
            link_preview_keep_link: false,
            shorten_links: true,
            link_preview_trusted_domains: Vec::new(),
            username_separator: "none".to_string(),
            username_style: "plain".to_string(),
            name_color_adjustment: default_name_color_adjustment(),
            show_badges: true,
            badge_scale: 1.0,
            ffz_custom_role_badges: true,
            show_third_party_badges: true,
            hidden_badge_providers: Vec::new(),
            badge_order: Vec::new(),
            show_own_streamnook_badge: true,
            badge_fold_limit: default_badge_fold_limit(),
            badge_fold_show_all_adopted: true,
            show_chat_atmospheres: true,
            message_entrance: default_message_entrance(),
            emoji_style: default_emoji_style(),
            show_personal_emotes: true,
            blur_unlisted_7tv_emotes: false,
            giant_emote_align: default_giant_emote_align(),
            show_avatars: true,
            show_at_sign: false,
            reply_style: default_reply_style(),
            link_color: String::new(),
            link_underline: true,
            activity_font_size: None,
            username_colon: None,
            pinned_start_collapsed: None,
            polls_start_collapsed: None,
            predictions_start_collapsed: None,
            hype_confetti: None,
            confetti_auto_clear: None,
            confetti_clear_seconds: None,
            mention_fill_style: None,
            mention_sound: None,
            mention_sound_volume: None,
            mention_sound_replies: None,
            reply_sound: None,
            reply_sound_volume: None,
            mention_weight: None,
            mention_italic: None,
            action_italic: None,
            paint_action_text: None,
            mention_style: None,
            mention_text_color: None,
            chat_dock_switcher: None,
            scrollbar_marks: true,
            scrollbar_mark_kinds: default_scrollbar_mark_kinds(),
            username_accent_source: "user".to_string(),
            mod_action_style: default_mod_action_style(),
            pinned_collapsed_style: "bar".to_string(),
            mod_slider: true,
            mod_slider_delete: true,
            mod_slider_timeouts: default_mod_slider_timeouts(),
            mod_slider_ban: true,
            mod_hold_buttons: true,
            mod_slider_length: default_mod_slider_length(),
            mod_slider_style: default_mod_slider_style(),
            mod_slider_flipped: false,
            mod_line_buttons: false,
            mod_line_delete: true,
            mod_line_timeouts: default_mod_line_timeouts(),
            mod_line_ban: true,
            mod_line_show: default_mod_line_show(),
        }
    }
}

impl ChatDesignSettings {
    /// The look a brand-new install starts with. `Default` stays what an
    /// absent `chat_design` block has always meant, so an old settings file
    /// that lacks one never changes under its owner.
    ///
    /// Phones keep Twitch's 14px text and 8px spacing on a narrow screen.
    pub fn first_run() -> Self {
        let desktop = cfg!(not(mobile));
        Self {
            font_size: if desktop { 16 } else { 14 },
            message_spacing: if desktop { 11 } else { 8 },
            message_entrance: "slide".to_string(),
            deleted_message_style: "italic".to_string(),
            ..Self::default()
        }
    }
}

#[derive(Serialize, Deserialize, Clone)]
pub struct LiveNotificationSettings {
    pub enabled: bool,
    pub play_sound: bool,
    #[serde(default)]
    pub sound_type: Option<String>,
    /// Notification sound volume, percent of the sound's own level (0-200).
    /// Absent plays at the sound's own level.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub sound_volume: Option<u32>,
    // Notification type toggles
    #[serde(default = "default_true")]
    pub show_live_notifications: bool,
    /// Go-live notifications for FAVOURITED channels, which may not be followed.
    /// Separate from `show_live_notifications` so a large favourites list can be
    /// silenced without losing notifications for the channels you follow.
    #[serde(default = "default_true")]
    pub show_favorite_live_notifications: bool,
    /// A live FAVOURITED channel switches category (favorite_live_service).
    /// Off until turned on, so a long favourites list does not start alerting
    /// the moment this arrives in an update.
    #[serde(default)]
    pub show_favorite_category_notifications: bool,
    /// A Twitch go-live shows the streamer's own go-live message (the text they
    /// set for their followers' notifications) instead of the stream title,
    /// when they set one. Off by default.
    #[serde(default)]
    pub streamer_go_live_text: bool,
    #[serde(default = "default_true")]
    pub show_whisper_notifications: bool,
    #[serde(default = "default_true")]
    pub show_update_notifications: bool,
    #[serde(default = "default_true")]
    pub show_drops_notifications: bool,
    /// A notification when a new emote you can earn appears, and before one
    /// you started closes (services/emote_alerts.rs). Desktop and Android.
    #[serde(default = "default_true")]
    pub show_emote_drop_notifications: bool,
    #[serde(default = "default_true")]
    pub show_favorite_drops_notifications: bool,
    #[serde(default = "default_true")]
    pub show_channel_points_notifications: bool,
    #[serde(default = "default_true")]
    pub show_badge_notifications: bool,
    #[serde(default)]
    pub show_badge_ending_soon_notifications: bool,
    #[serde(default = "default_badge_ending_soon_timing")]
    pub badge_ending_soon_timing: String,
    /// Gift subs you RECEIVE, polled off Twitch's own notification feed.
    /// Nothing else can see these: EventSub's gift subscription authorizes as
    /// the broadcaster, and Hermes' sub-gift topic is channel-scoped.
    #[serde(default = "default_true")]
    pub show_gift_sub_notifications: bool,
    /// Rewards Twitch tells your account about by name, off the same feed: a
    /// badge you earned, a drop reward waiting to be claimed. The only place
    /// that names them, whoever did the watching or the claiming.
    #[serde(default = "default_true")]
    pub show_twitch_reward_notifications: bool,
    /// Someone mentions you, or replies to you, in a Twitch chat you joined,
    /// while StreamNook is not the window in use (services/mention_notify.rs).
    #[serde(default = "default_true")]
    pub show_mention_notifications: bool,
    /// A Rewards button, and a right-click item for these settings, on the
    /// Windows channel points notification (services/points_notify.rs).
    #[serde(default)]
    pub points_rewards_button: bool,
    /// A bar toward the cheapest reward you cannot afford yet, on the Windows
    /// channel points notification.
    #[serde(default)]
    pub points_next_reward: bool,
    /// A notification when a prediction opens on a channel you are watching,
    /// while StreamNook is not the window in use.
    #[serde(default)]
    pub show_prediction_notifications: bool,
    /// A notification when Emote Chests arrive (Twitch Legendary Emotes;
    /// services/legendary_season.rs). Desktop.
    #[serde(default = "default_true")]
    pub show_legendary_chest_notifications: bool,
    // Notification method toggles (Dynamic Island vs Toast)
    #[serde(default = "default_true")]
    pub use_dynamic_island: bool,
    #[serde(default = "default_true")]
    pub use_toast: bool,
    /// System notifications: Windows / macOS / Linux desktop notifications
    /// while StreamNook is not the window in use (services/system_notify.rs).
    /// The phone keeps it on; the system shade is its delivery surface.
    #[serde(default)]
    pub use_native_notifications: bool,
    /// Left from an earlier desktop attempt; nothing reads it. System
    /// notifications always wait until StreamNook is not the window in use.
    #[serde(default = "default_true")]
    pub native_only_when_unfocused: bool,
    // Quick update: clicking update toast immediately starts update
    #[serde(default)]
    pub quick_update_on_toast: bool,
    // Toast placement: which screen anchor toasts appear at, and how far they
    // sit from the anchored top/bottom edge (raise the offset to lift toasts off
    // the chat input).
    #[serde(default = "default_toast_position")]
    pub toast_position: String,
    #[serde(default = "default_toast_edge_offset")]
    pub toast_edge_offset: u32,
    // Android background delivery. The in-app path needs a live WebView, so
    // these drive the WorkManager poll that keeps notifications arriving after
    // the app is closed. Desktop never reads them.
    #[serde(default = "default_true")]
    pub background_checks: bool,
    #[serde(default = "default_background_interval")]
    pub background_interval_minutes: u32,
    // Android push (FCM) registration. Desktop never reads it.
    #[serde(default = "default_true")]
    pub push_notifications: bool,
    // Channels excluded from live alerts, by login. Empty means every followed
    // channel notifies, which is the behaviour everyone already has, so an
    // upgrade changes nothing until someone opts a channel out.
    #[serde(default)]
    pub muted_live_channels: Vec<String>,
    // Small notices, each switched on its own (services/notice_types.json
    // lists them; the frontend passes the id to addToast as `notice`).
    #[serde(default = "default_true")]
    pub notice_welcome_back: bool,
    #[serde(default = "default_true")]
    pub notice_drop_claimed: bool,
    #[serde(default = "default_true")]
    pub notice_copied: bool,
    #[serde(default = "default_true")]
    pub notice_quality_changed: bool,
    #[serde(default = "default_true")]
    pub notice_stream_restarted: bool,
    #[serde(default = "default_true")]
    pub notice_vod_resumed: bool,
    #[serde(default = "default_true")]
    pub notice_legendary_chests: bool,
}

fn default_true() -> bool {
    true
}

fn default_badge_ending_soon_timing() -> String {
    "24h_and_2h".to_string()
}

/// WorkManager's floor is 15 minutes and it will not schedule anything tighter.
fn default_background_interval() -> u32 {
    15
}

fn default_toast_position() -> String {
    "bottom-right".to_string()
}

fn default_toast_edge_offset() -> u32 {
    72
}

impl Default for LiveNotificationSettings {
    fn default() -> Self {
        Self {
            enabled: true,
            play_sound: true,
            sound_type: None,
            sound_volume: None,
            show_live_notifications: true,
            show_favorite_live_notifications: true,
            show_favorite_category_notifications: false,
            streamer_go_live_text: false,
            show_whisper_notifications: true,
            show_update_notifications: true,
            show_drops_notifications: true,
            show_emote_drop_notifications: true,
            show_favorite_drops_notifications: true,
            show_channel_points_notifications: true,
            show_badge_notifications: true,
            show_badge_ending_soon_notifications: false,
            badge_ending_soon_timing: default_badge_ending_soon_timing(),
            show_gift_sub_notifications: true,
            show_twitch_reward_notifications: true,
            show_mention_notifications: true,
            points_rewards_button: false,
            points_next_reward: false,
            show_prediction_notifications: false,
            show_legendary_chest_notifications: true,
            use_dynamic_island: true,
            use_toast: true,
            use_native_notifications: false,
            native_only_when_unfocused: true,
            quick_update_on_toast: false,
            toast_position: "bottom-right".to_string(),
            toast_edge_offset: 72,
            background_checks: true,
            background_interval_minutes: 15,
            push_notifications: true,
            muted_live_channels: Vec::new(),
            notice_welcome_back: true,
            notice_drop_claimed: true,
            notice_copied: true,
            notice_quality_changed: true,
            notice_stream_restarted: true,
            notice_vod_resumed: true,
            notice_legendary_chests: true,
        }
    }
}

// Re-export DropsSettings from the drops module to avoid duplication
// The drops module has the complete struct with automation fields (priority_games, etc.)
pub use crate::models::drops::DropsSettings;

#[derive(Serialize, Deserialize, Clone, Default)]
#[serde(rename_all = "snake_case")]
pub enum AutoSwitchMode {
    #[default]
    SameCategory, // Switch to a stream in the same game/category
    FollowedStreams, // Switch to one of your live followed streamers
}

#[derive(Serialize, Deserialize, Clone)]
pub struct AutoSwitchSettings {
    pub enabled: bool,
    #[serde(default)]
    pub mode: AutoSwitchMode, // What to switch to when stream goes offline
    pub show_notification: bool, // Show toast when auto-switching
    #[serde(default = "default_true")]
    pub auto_redirect_on_raid: bool, // Automatically follow raids to the target channel
    // Stay in the channel's chat when it goes offline instead of auto-switching.
    // The frontend has read this field for some time; without it here the
    // setting was dropped on every save.
    #[serde(default)]
    pub stay_in_offline_chat: bool,
    /// Ordered Twitch logins preferred when `mode == FollowedStreams` (SN-760).
    /// The first live channel in this list wins; falls back to highest viewers.
    #[serde(default)]
    pub priority_channels: Vec<String>,
}

impl Default for AutoSwitchSettings {
    fn default() -> Self {
        Self {
            enabled: true,
            mode: AutoSwitchMode::SameCategory,
            show_notification: true,
            auto_redirect_on_raid: true, // Enabled by default
            stay_in_offline_chat: false,
            priority_channels: Vec::new(),
        }
    }
}

pub const MAX_QUEUE_ITEMS: usize = 50;
pub const PLAYABLE_QUEUE_PROVIDERS: [&str; 4] = ["twitch", "kick", "youtube", "tiktok"];

fn default_provider_twitch() -> String {
    "twitch".to_string()
}

pub fn is_playable_queue_provider(provider: &str) -> bool {
    let lower = provider.trim().to_ascii_lowercase();
    PLAYABLE_QUEUE_PROVIDERS.contains(&lower.as_str())
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct QueuedStream {
    #[serde(default = "default_provider_twitch")]
    pub provider: String,
    pub login: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub user_id: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub user_name: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub profile_image_url: Option<String>,
    #[serde(default)]
    pub added_at_ms: u64,
}

#[derive(Serialize, Clone, Debug, PartialEq, Eq)]
pub struct StreamQueueSettings {
    pub items: Vec<QueuedStream>,
    pub advance_on_offline: bool,
    pub advance_on_category_change: bool,
    pub skip_offline: bool,
}

impl Default for StreamQueueSettings {
    fn default() -> Self {
        Self {
            items: Vec::new(),
            advance_on_offline: true,
            advance_on_category_change: false,
            skip_offline: true,
        }
    }
}

pub fn sanitize_queued_stream(mut item: QueuedStream) -> Option<QueuedStream> {
    let raw_provider = item.provider.trim();
    let provider = if raw_provider.is_empty() {
        "twitch".to_string()
    } else {
        raw_provider.to_ascii_lowercase()
    };
    if !PLAYABLE_QUEUE_PROVIDERS.contains(&provider.as_str()) {
        return None;
    }
    let user_id = item
        .user_id
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(|s| s.to_string());
    let mut login = crate::services::providers::key::normalize_channel(&provider, &item.login);
    if provider == "youtube" {
        if let Some(uid) = user_id.as_deref() {
            if uid.starts_with("UC") && !login.starts_with("UC") {
                login = uid.to_string();
            }
        }
    }
    if login.is_empty() {
        return None;
    }
    item.provider = provider;
    item.login = login;
    item.user_id = user_id;
    item.user_name = item
        .user_name
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(|s| s.to_string());
    item.profile_image_url = item
        .profile_image_url
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(|s| s.to_string());
    Some(item)
}

impl<'de> Deserialize<'de> for StreamQueueSettings {
    fn deserialize<D>(deserializer: D) -> Result<Self, D::Error>
    where
        D: serde::Deserializer<'de>,
    {
        #[derive(Deserialize)]
        struct RawStreamQueueSettings {
            #[serde(default)]
            items: Vec<QueuedStream>,
            #[serde(default = "default_true")]
            advance_on_offline: bool,
            #[serde(default)]
            advance_on_category_change: bool,
            #[serde(default = "default_true")]
            skip_offline: bool,
        }

        let raw = RawStreamQueueSettings::deserialize(deserializer)?;
        let mut seen = std::collections::HashSet::new();
        let mut items = Vec::new();
        for item in raw.items {
            let Some(clean) = sanitize_queued_stream(item) else {
                continue;
            };
            let primary = crate::services::providers::key::stream_key(&clean.provider, &clean.login)
                .to_ascii_lowercase();
            let alt = (clean.provider == "youtube")
                .then(|| {
                    clean
                        .user_id
                        .as_deref()
                        .map(|u| crate::services::providers::key::stream_key("youtube", u).to_ascii_lowercase())
                })
                .flatten();
            if seen.contains(&primary) || alt.as_ref().is_some_and(|k| seen.contains(k)) {
                continue;
            }
            seen.insert(primary);
            if let Some(alt_key) = alt {
                seen.insert(alt_key);
            }
            items.push(clean);
            if items.len() >= MAX_QUEUE_ITEMS {
                break;
            }
        }
        Ok(Self {
            items,
            advance_on_offline: raw.advance_on_offline,
            advance_on_category_change: raw.advance_on_category_change,
            skip_offline: raw.skip_offline,
        })
    }
}

#[derive(Serialize, Deserialize, Clone)]
pub struct CompactViewPreset {
    pub id: String,
    pub name: String,
    pub width: u32,
    pub height: u32,
    #[serde(rename = "isBuiltIn")]
    pub is_built_in: bool,
}

#[derive(Serialize, Deserialize, Clone, Default)]
pub struct CompactViewSettings {
    #[serde(rename = "selectedPresetId")]
    pub selected_preset_id: String,
    #[serde(rename = "customPresets", default)]
    pub custom_presets: Vec<CompactViewPreset>,
}

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq, Default)]
#[serde(rename_all = "snake_case")]
pub enum MultiNookLayoutMode {
    #[default]
    Grid,
    MainRow,
    MainColumn,
    Sliced,
    Pip,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct MultiNookPipRect {
    pub x: f64,
    pub y: f64,
    pub w: f64,
}

#[derive(Serialize, Clone, Debug, PartialEq)]
pub struct MultiNookLayout {
    pub mode: MultiNookLayoutMode,
    pub strip_share: f64,
    pub small_quality_cap: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub col_weights: Option<Vec<f64>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub row_weights: Option<Vec<f64>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub slice_video_share: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub pip_rects: Option<std::collections::BTreeMap<String, MultiNookPipRect>>,
}

impl MultiNookLayout {
    pub const MIN_SHARE: f64 = 0.15;
    pub const MAX_SHARE: f64 = 0.60;
    pub const DEFAULT_SHARE: f64 = 0.25;
    pub const CAPS: [u32; 3] = [720, 480, 360];
    pub const MIN_TRACK_WEIGHT: f64 = 0.12;
    pub const MAX_TRACKS: usize = 12;
    pub const MIN_SLICE_VIDEO_SHARE: f64 = 0.08;
    pub const MAX_SLICE_VIDEO_SHARE: f64 = 0.75;
    pub const MIN_PIP_W: f64 = 0.04;
    pub const MAX_PIP_W: f64 = 0.65;
    pub const MAX_PIP_RECTS: usize = 25;

    pub fn caps_small_tiles(&self) -> Option<u32> {
        match self.mode {
            MultiNookLayoutMode::Grid | MultiNookLayoutMode::Sliced => None,
            _ => self.small_quality_cap,
        }
    }

    pub fn project_weights(raw: &[f64]) -> Option<Vec<f64>> {
        let n = raw.len();
        if n < 2 || n > Self::MAX_TRACKS || raw.iter().any(|x| !x.is_finite() || *x <= 0.0) {
            return None;
        }
        let min_w = Self::MIN_TRACK_WEIGHT.min(0.5 / n as f64);
        let sum: f64 = raw.iter().sum();
        if !sum.is_finite() || sum <= 0.0 {
            return None;
        }
        let mut w: Vec<f64> = if (sum - 1.0).abs() <= 1e-15 {
            raw.to_vec()
        } else {
            raw.iter().map(|x| x / sum).collect()
        };
        let mut pinned = vec![false; n];
        for _ in 0..n {
            let mut newly_pinned = false;
            for i in 0..n {
                if !pinned[i] && w[i] <= min_w + 1e-12 {
                    pinned[i] = true;
                    w[i] = min_w;
                    newly_pinned = true;
                }
            }
            if !newly_pinned {
                break;
            }
            let pinned_count = pinned.iter().filter(|&&p| p).count();
            let rem = 1.0 - (pinned_count as f64) * min_w;
            let unpinned_sum: f64 = (0..n).filter(|&i| !pinned[i]).map(|i| w[i]).sum();
            if !unpinned_sum.is_finite() || unpinned_sum <= 0.0 {
                break;
            }
            let scale = rem / unpinned_sum;
            for i in 0..n {
                if !pinned[i] {
                    w[i] *= scale;
                }
            }
        }
        Some(w)
    }

    fn parse_weights(val: Option<&serde_json::Value>) -> Option<Vec<f64>> {
        let arr = val?.as_array()?;
        let nums: Option<Vec<f64>> = arr.iter().map(|x| x.as_f64()).collect();
        Self::project_weights(&nums?)
    }
}

impl Default for MultiNookLayout {
    fn default() -> Self {
        Self {
            mode: MultiNookLayoutMode::Grid,
            strip_share: Self::DEFAULT_SHARE,
            small_quality_cap: None,
            col_weights: None,
            row_weights: None,
            slice_video_share: None,
            pip_rects: None,
        }
    }
}

impl<'de> Deserialize<'de> for MultiNookLayout {
    fn deserialize<D: serde::Deserializer<'de>>(d: D) -> Result<Self, D::Error> {
        let v = serde_json::Value::deserialize(d)?;
        let mut out = Self::default();
        if let Some(mode) = v.get("mode").and_then(|m| serde_json::from_value::<MultiNookLayoutMode>(m.clone()).ok()) {
            out.mode = mode;
        }
        if let Some(share) = v.get("strip_share").and_then(|x| x.as_f64()).filter(|x| x.is_finite()) {
            out.strip_share = share.clamp(Self::MIN_SHARE, Self::MAX_SHARE);
        }
        out.small_quality_cap = v
            .get("small_quality_cap")
            .and_then(|x| x.as_u64())
            .and_then(|x| u32::try_from(x).ok())
            .filter(|x| Self::CAPS.contains(x));
        out.col_weights = Self::parse_weights(v.get("col_weights"));
        out.row_weights = Self::parse_weights(v.get("row_weights"));
        out.slice_video_share = v
            .get("slice_video_share")
            .and_then(|x| x.as_f64())
            .filter(|x| x.is_finite())
            .map(|x| x.clamp(Self::MIN_SLICE_VIDEO_SHARE, Self::MAX_SLICE_VIDEO_SHARE));
        if let Some(obj) = v.get("pip_rects").and_then(|x| x.as_object()) {
            let mut map = std::collections::BTreeMap::new();
            for (k, val) in obj {
                if map.len() >= Self::MAX_PIP_RECTS {
                    break;
                }
                if k.is_empty() {
                    continue;
                }
                let Some(rect_obj) = val.as_object() else {
                    continue;
                };
                let (Some(x), Some(y), Some(w)) = (
                    rect_obj.get("x").and_then(|n| n.as_f64()).filter(|n| n.is_finite()),
                    rect_obj.get("y").and_then(|n| n.as_f64()).filter(|n| n.is_finite()),
                    rect_obj.get("w").and_then(|n| n.as_f64()).filter(|n| n.is_finite()),
                ) else {
                    continue;
                };
                map.insert(
                    k.clone(),
                    MultiNookPipRect {
                        x: x.clamp(0.0, 1.0),
                        y: y.clamp(0.0, 1.0),
                        w: w.clamp(Self::MIN_PIP_W, Self::MAX_PIP_W),
                    },
                );
            }
            if !map.is_empty() {
                out.pip_rects = Some(map);
            }
        }
        Ok(out)
    }
}

#[derive(Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct MultiNookSlot {
    pub id: String,
    pub channel_login: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub channel_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub channel_name: Option<String>,
    pub volume: f32,
    pub muted: bool,
    /// Muted by the viewer on the tile itself, not by focus: focus, promote,
    /// maximize, dock and undock leave it muted. Named here because this
    /// struct is typed (a field it does not name is dropped on save).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub held_muted: Option<bool>,
    pub is_focused: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub stream_url: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_minimized: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub profile_image_url: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub game_name: Option<String>,
    /// Preferred Streamlink quality for this tile (set via the focused tile's gear
    /// menu). Without this field serde dropped the frontend's `quality` on the
    /// save round-trip, so per-tile quality reset to 'best' after every restart.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub quality: Option<String>,
    /// Which platform this tile is on ("kick", "youtube", ...). Absent means
    /// Twitch, matching the bare-key convention in utils/providerKey.ts, so
    /// every grid saved before this field keeps working untouched.
    ///
    /// This struct is TYPED on `Settings` (`multi_nook_slots`), so it never
    /// reaches the flattened `extra` catch-all: a field the frontend sends but
    /// this struct does not name is silently dropped on save. See `quality`
    /// directly above, which is here for exactly that reason.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub provider: Option<String>,
    /// This tile's own Audio Boost, set from the tile's boost panel. Absent
    /// means the tile uses the player's `video_player.audio_boost` until the
    /// viewer changes it on the tile.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub audio_boost: Option<AudioBoostSettings>,
}

#[derive(Serialize, Deserialize, Clone)]
pub struct Settings {
    pub quality: String,
    pub chat_placement: String,
    pub accounts: Vec<String>,
    pub current_account: String,
    pub hide_search_bar_on_startup: bool,
    pub discord_rpc_enabled: bool,
    /// How the Discord status looks (Settings > Integrations > Customize).
    #[serde(default)]
    pub discord_presence: DiscordPresenceSettings,
    pub video_player: VideoPlayerSettings,
    pub cache: CacheSettings,
    #[serde(default)]
    pub streamlink: StreamlinkSettings,
    #[serde(default)]
    pub drops: DropsSettings,
    #[serde(default)]
    pub favorite_streamers: Vec<String>,
    /// Display identity for the entries in `favorite_streamers`. Kept beside it
    /// rather than replacing it so every existing reader keeps working and no
    /// settings file in the field needs migrating.
    #[serde(default)]
    pub favorite_channels: Vec<FavoriteChannel>,
    /// Twitch categories the viewer starred, in the order they were added.
    /// Edited only through `set_favorite_category` (an in-place change).
    #[serde(default)]
    pub favorite_categories: Vec<FavoriteCategory>,
    /// Channels hidden from browsing (Discover, suggestions, categories,
    /// directories), keyed like `favorite_streamers`. Edited only through
    /// `set_channel_hidden` and `set_hidden_channel_blocked`.
    #[serde(default)]
    pub hidden_channels: Vec<HiddenChannel>,
    /// What a newly hidden channel is hidden from besides browsing; each
    /// hidden channel keeps its own copy, adjustable in Settings.
    #[serde(default)]
    pub hidden_channel_defaults: HiddenRealms,
    /// Pokémon evolution campaigns whose strip the viewer closed, by campaign
    /// id. The board leaves them out; the next evolution event shows again.
    /// Edited only through `set_evolution_closed`.
    #[serde(default)]
    pub evolution_closed: Vec<String>,
    /// When the Pokémon being evolved has its minutes for the day, the next one
    /// that can still earn takes its place (`services::evolution::keep_swapping`).
    #[serde(default = "default_true")]
    pub evolution_auto_swap: bool,
    /// The line the viewer picked on each track, which goes first each day.
    /// Written only by `set_evolution_home`.
    #[serde(default)]
    pub evolution_home: std::collections::HashMap<String, String>,
    #[serde(default)]
    pub chat_design: ChatDesignSettings,
    #[serde(default)]
    pub live_notifications: LiveNotificationSettings,
    #[serde(default)]
    pub last_seen_version: Option<String>,
    #[serde(default)]
    pub auto_switch: AutoSwitchSettings,
    #[serde(default)]
    pub stream_queue: StreamQueueSettings,
    #[serde(default = "default_theme")]
    pub theme: String,
    /// Interface font id (see FONT_OPTIONS on the frontend). Persisted so the
    /// chosen font survives restarts; None falls back to the default font.
    #[serde(default)]
    pub font: Option<String>,
    /// User-typed interface font family, used when `font` is "custom".
    /// Ignored for any other font id.
    #[serde(default)]
    pub font_custom: Option<String>,
    /// UI language override (BCP-47 code such as "fr", "es", "de", "pt-BR", "ja",
    /// "en-US"). None follows the device language via sys-locale.
    #[serde(default, deserialize_with = "deserialize_app_language")]
    pub app_language: Option<String>,
    /// Global glassiness, 0-100. Persisted so the slider survives restarts;
    /// None falls back to the default (100) on the frontend.
    #[serde(default)]
    pub glass_transparency: Option<u32>,
    /// Backdrop blur behind glass surfaces. On by default everywhere; only the
    /// Linux build offers the switch (Settings > Theme), for machines where
    /// the frost costs frames. A settings file written before this field
    /// existed gets the default.
    #[serde(default = "default_glass_blur")]
    pub glass_blur: bool,
    #[serde(default)]
    pub setup_complete: bool,
    /// These settings were written on an install that keeps the install
    /// marker (`services::install_marker`). Backed up with the settings, so a
    /// restore that finds it without the marker knows it came from elsewhere.
    /// Backend-owned: a frontend save never writes it.
    #[serde(default)]
    pub install_marked: bool,
    /// Set once this install has been moved onto the first-run chat look (see
    /// `adopt_first_run_look_once`). Backend-owned: a frontend save never
    /// writes it, so a later choice of the old look is never flipped again.
    #[serde(default)]
    pub first_run_look_adopted: bool,
    /// SN-284: when Pin mentions was last turned on (ms since the epoch). A
    /// mention pins only if it arrived at or after this, so turning pins off
    /// and on never brings back what ended. Rust-owned: only the settings
    /// writers set it (`stamp_pin_mentions`), a window's save never carries it
    /// back (`adopt_backend_owned`) and a backup never holds it
    /// (`NON_PORTABLE_KEYS`). Absent means nothing pins until the switch is
    /// turned on.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub pin_mentions_enabled_at_ms: Option<i64>,
    /// When Emote drops alerts were last turned on (together with
    /// notifications as a whole): a campaign that started before it is never
    /// announced as new. Rust-owned exactly like `pin_mentions_enabled_at_ms`.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub emote_drops_enabled_at_ms: Option<i64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub badge_ending_soon_24h_enabled_at_ms: Option<i64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub badge_ending_soon_2h_enabled_at_ms: Option<i64>,
    #[serde(default)]
    pub compact_view: Option<CompactViewSettings>,
    /// Whether diagnostic logging is enabled (defaults to true)
    #[serde(default = "default_true")]
    pub error_reporting_enabled: bool,
    /// Persisted multi-stream grid configurations
    #[serde(default)]
    pub multi_nook_slots: Vec<MultiNookSlot>,
    #[serde(default)]
    pub multi_nook_chat_hidden: bool,
    /// Sliced only: the MultiNook toolbar slides away until pointed at, and
    /// each slice's chat header folds to one line. Off unless chosen, and
    /// never part of a preset's layout.
    #[serde(default)]
    pub multi_nook_tuck_bars: bool,
    /// Set once saved grid tiles at the old fixed 50% have moved to the
    /// player's Start volume. Absent on older files (false), so the move runs
    /// once there; `Default` is true, so a fresh install never runs it.
    #[serde(default)]
    pub multi_nook_start_volume_adopted: bool,
    /// Set once polls and predictions stopped opening by themselves on this install.
    /// Any chat setting used to save the old `false` for both, a value nobody chose;
    /// `adopt_vote_cards_once` clears it one time.
    #[serde(default)]
    pub vote_cards_adopted: bool,
    /// How the MultiNook tiles are arranged (grid, or one main tile with the
    /// rest small).
    #[serde(default)]
    pub multi_nook_layout: MultiNookLayout,
    /// Whether the Moderator Logs pane is shown. Persisted so it survives app
    /// restarts and settings reloads instead of resetting to off each session.
    #[serde(default)]
    pub show_mod_logs: bool,
    /// Customizable keyboard shortcut overrides. Maps a bindable-command id to
    /// its user-assigned chord strings. Absent ids fall back to code defaults.
    #[serde(default)]
    pub keybindings: HashMap<String, Vec<String>>,
    /// Chat logging to plain text files (one folder per channel, one file per
    /// day), written by services::chat_logger_service.
    #[serde(default)]
    pub chat_logging: ChatLoggingSettings,
    /// What closing the main window does. Modelled here rather than left to
    /// `extra` because the window-event handler in main.rs reads it.
    #[serde(default)]
    pub close_to_tray: CloseToTrayMode,
    /// Channels followed inside StreamNook on platforms whose own follow list we
    /// can't read (Kick, TikTok). Modelled here rather than left to `extra`
    /// because the who's-live poller (provider_live_service) reads it.
    #[serde(default)]
    pub provider_follows: Vec<ProviderFollow>,
    /// Which YouTube live-chat view to read. Modelled here rather than left to
    /// `extra` because the YouTube adapter reads it when it resolves a stream.
    #[serde(default)]
    pub youtube_chat_view: YouTubeChatView,
    /// Streamers whose channels on different platforms are known to be the same
    /// person. Modelled here rather than left to `extra` because the link
    /// service WRITES it (a probe result), and an untyped field the backend
    /// writes is dropped by the next frontend save. `save_settings` re-stamps it
    /// from backend state for the same reason.
    #[serde(default)]
    pub channel_links: Vec<ChannelLinkGroup>,
    /// Merged cross-platform chat. Modelled here rather than left to `extra`
    /// because the link service reads `enabled` to decide whether to do any work
    /// at all.
    #[serde(default)]
    pub chat_blend: ChatBlendSettings,
    /// The command palette's snippets: the user's own entries, the ones they
    /// starred and their typed shortcuts. Kept here so a backup carries them and
    /// every window sees one copy.
    #[serde(default)]
    pub snippets: SnippetSettings,
    /// How 7TV cosmetics draw: paint shadows and 7TV profile pictures. Typed so
    /// a new field persists; unknown keys inside the group ride its own `extra`.
    #[serde(default)]
    pub cosmetics: CosmeticsSettings,
    /// The message box's own preferences. Typed so a new field persists and
    /// its default comes from here; the composer keys this struct does not
    /// name ride its own `extra`.
    #[serde(default)]
    pub chat_input: ChatInputSettings,
    /// `/spam` and `/pyramid`: the pause between lines and whether repeats
    /// are varied. Typed because the Rust runner reads it.
    #[serde(default)]
    pub chat_burst: ChatBurstSettings,
    /// What counts as a mention of you, and which chats keep them quiet.
    /// Typed because the chat rules and the mentions inbox read it.
    #[serde(default)]
    pub mentions: MentionSettings,
    /// The large-window layouts and the widget dock (the open iPhone Duo, iPad). Typed so a
    /// new field persists; services/watch_dock.rs reads the widget list.
    #[serde(default)]
    pub watch_dock: WatchDockSettings,
    /// The phones' Chats screen keeps the screen on while it is in front, until
    /// `chat_tabs::KEEP_AWAKE_IDLE_SECS` pass with no touch.
    #[serde(default = "default_true")]
    pub chats_keep_screen_on: bool,
    /// Performance mode (Settings > Interface): when every window draws the
    /// cheap look. Typed because `services::performance_mode` reads it; an
    /// unknown value reads as Off (see its `Deserialize`).
    #[serde(default)]
    pub performance_mode: PerformanceMode,
    /// Performance mode also holds chat emotes, 7TV paints and animated badges
    /// on their first frame. Typed beside `performance_mode` for the same reason.
    #[serde(default)]
    pub performance_still_chat: bool,
    /// Animate the gold/silver/bronze shimmer on the top three rows of the Stats
    /// channel points leaderboard (SN-619). On by default.
    #[serde(default = "default_true")]
    pub animate_leaderboard: bool,
    /// Account automations: run state, this device's away and the rules (raw
    /// JSON values). Backend-owned: only the automations commands write it,
    /// and a window's save never carries it back (`adopt_backend_owned`).
    #[serde(default)]
    pub automations: Automations,
    /// Automation preferences (pace, other channels, chat notes), written
    /// field by field like any preference.
    #[serde(default)]
    pub automation_prefs: AutomationPrefs,
    #[serde(default, deserialize_with = "lenient_chat_profiles")]
    pub chat_profiles: ChatProfilesSettings,
    #[serde(default, deserialize_with = "lenient_chat_translation")]
    pub chat_translation: ChatTranslationSettings,
    /// What the bar above chat shows, in order. Absent: the usual set. With "hidden" in it: no bar.
    #[serde(default, skip_serializing_if = "Option::is_none", deserialize_with = "lenient_opt_string_list")]
    pub chat_header: Option<Vec<String>>,
    /// Catch-all for preference groups the frontend manages but this struct does
    /// not model field-by-field: highlight phrases, custom chat commands,
    /// moderation prefs, custom themes, the OLED accent, and any future ones.
    /// Without this, serde silently drops every key it doesn't recognize on save,
    /// so those settings never reached settings.json and reset on each restart.
    /// Flattening round-trips them verbatim, so the full frontend Settings shape
    /// persists across restarts and travels intact in exported backups.
    #[serde(flatten, default)]
    pub extra: HashMap<String, serde_json::Value>,
}

/// A channel the user follows inside StreamNook, for platforms that don't
/// expose their own follow list to us. Mirrors the frontend `ProviderFollow`.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ProviderFollow {
    pub provider: String,
    /// Slug / @handle / UC id — what chat and playback address.
    pub channel: String,
    #[serde(default)]
    pub display_name: Option<String>,
    /// Cached platform user id, filled on the first successful live check (Kick's
    /// batch live endpoint takes numeric ids, not slugs).
    #[serde(default)]
    pub user_id: Option<String>,
    #[serde(default)]
    pub added_at: String,
    /// The user subscribes to this channel on the platform. Imported from the
    /// account sync; drives the subscriber marker in lists and the player.
    #[serde(default)]
    pub subscribed: bool,
    /// The channel's avatar, captured when the follow was imported.
    ///
    /// Both platforms hand us this in the import payload and it used to be
    /// discarded, after which the offline roster re-fetched the same image one
    /// channel at a time, on every app start. Stored here it costs nothing to
    /// draw. Absent for rows imported before this existed, and for any the
    /// import didn't carry — the per-card resolver still covers those.
    #[serde(default)]
    pub avatar: Option<String>,
    /// Imported from the platform's own follow list rather than added by hand
    /// here. A re-sync may remove these; hand-added follows are never touched.
    #[serde(default)]
    pub imported: bool,
}

/// One platform's half of a streamer who broadcasts in more than one place.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct LinkMember {
    /// "twitch" | "kick" | "youtube".
    pub provider: String,
    /// Login / slug / UC id — whatever that platform's own live check accepts,
    /// never a YouTube video id, which names one broadcast and never returns.
    /// Stored with its original case: YouTube ids are case-sensitive.
    pub channel: String,
    #[serde(default)]
    pub display_name: Option<String>,
    #[serde(default)]
    pub avatar: Option<String>,
}

/// The channels one streamer broadcasts on, so chat from all of them can be
/// merged into whichever one the viewer is actually watching.
///
/// A group is addressed by ANY of its members, not by a designated primary, so
/// the same link works whether the viewer arrives from Twitch or from Kick.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct ChannelLinkGroup {
    pub id: String,
    pub members: Vec<LinkMember>,
    /// Platforms the user said are NOT this streamer, so a probe never suggests
    /// them again. Stored as `provider:channel`.
    #[serde(default)]
    pub dismissed: Vec<String>,
    /// Members kept linked but left out of this streamer's combined feed, from
    /// the platform marks in the chat header. Stored as `provider:channel`.
    /// Per streamer on purpose: the Settings platform switches are the global
    /// default, and a header click must never change them.
    #[serde(default)]
    pub hidden: Vec<String>,
    /// The one member whose chat this streamer's chat panel shows (and sends
    /// to) while the viewer watches ANY of their platforms, stored as
    /// `provider:channel`. Absent means Combined: the watched platform's chat
    /// with the linked ones merged in. Per streamer, so the choice is
    /// remembered whichever platform the viewer arrives from.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub chat_from: Option<String>,
}

/// One snippet the user wrote. Ids start `custom.` so they never collide with
/// the built-in library.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct CustomSnippet {
    pub id: String,
    pub title: String,
    pub category: String,
    pub content: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub keywords: Option<String>,
}

/// How the Discord status looks. Mirrors the frontend `DiscordPresenceSettings`.
/// Every choice is a plain string, so a value a newer build adds reads here as
/// the default (`services::discord_presence` treats unknown values that way)
/// instead of failing the whole settings file; keys this build does not know
/// ride `extra` and survive its saves.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(default)]
pub struct DiscordPresenceSettings {
    /// "category" | "streamer" | "streamnook"
    pub large_image: String,
    /// "platform" | "streamer" | "category" | "none"
    pub small_image: String,
    /// "watching" | "playing" | "listening"
    pub activity_type: String,
    /// What the member list shows: "app" | "top" | "bottom"
    pub status_display: String,
    /// "watching" | "uptime" | "off"
    pub timer: String,
    /// The top line (and a streamer picture) link to the channel.
    pub link_text: bool,
    pub watching_top: String,
    pub watching_bottom: String,
    pub replay_top: String,
    pub replay_bottom: String,
    pub grid_top: String,
    pub grid_bottom: String,
    pub offline_top: String,
    pub offline_bottom: String,
    pub watch_button: bool,
    pub watch_button_label: String,
    /// Off hides the StreamNook button: subscribers only (others always send it).
    pub promo_button: bool,
    /// The name after the verb: "streamnook" | "platform" ("Watching Twitch",
    /// with Discord's own platform mark). Subscribers only.
    pub app_name: String,
    /// While browsing: "phrases" | "custom" | "hidden"
    pub idle_mode: String,
    pub idle_text: String,
    /// Off clears the status while no StreamNook window is open and the app
    /// runs on in the tray.
    pub show_in_tray: bool,
    #[serde(flatten)]
    pub extra: HashMap<String, serde_json::Value>,
}

impl Default for DiscordPresenceSettings {
    fn default() -> Self {
        Self {
            large_image: "category".into(),
            small_image: "platform".into(),
            activity_type: "watching".into(),
            status_display: "app".into(),
            timer: "watching".into(),
            link_text: false,
            watching_top: "Watching {streamer}".into(),
            watching_bottom: "{title}".into(),
            replay_top: "Watching {streamer}".into(),
            replay_bottom: "{kind}: {title}".into(),
            grid_top: "Watching {count} Streams".into(),
            grid_bottom: "{streamers}".into(),
            offline_top: "In {streamer}'s chat".into(),
            offline_bottom: "Offline".into(),
            watch_button: true,
            watch_button_label: "Watch {kind}".into(),
            promo_button: true,
            app_name: "streamnook".into(),
            idle_mode: "phrases".into(),
            idle_text: "Browsing streams".into(),
            show_in_tray: true,
            extra: HashMap::new(),
        }
    }
}

/// The message box. Mirrors the frontend `ChatInputSettings`.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(default)]
pub struct ChatInputSettings {
    /// Show the channel's chat modes (emote-only, followers-only, slow mode
    /// and the rest) in the message box while they are on.
    pub show_room_modes: bool,
    /// How the modes show: `prompt` (the default: named in place of "Send a
    /// message", and only while a mode holds you back) or `chip` (one chip at
    /// the box's edge whenever a mode is on).
    pub room_modes_style: String,
    /// Set once `move_room_modes_to_prompt_once` has run. Field default false
    /// so a file from before it existed takes the move; a new install starts
    /// with it set.
    #[serde(default)]
    pub room_modes_prompt_adopted: bool,
    /// Which end of the phones' message bar the inbox button takes: `left`
    /// (the default, the chat menu on the right) or `right` (the pair
    /// mirrored, for a right thumb).
    pub inbox_button_side: String,
    /// Image uploads: the emote menu's Images section, paste upload, and the
    /// host both send to (`services::image_upload`).
    pub image_uploader: ImageUploaderSettings,
    /// Scale the chat input box font size to match `chat_design.font_size` (SN-764).
    #[serde(default)]
    pub match_chat_font_size: bool,
    /// Show a compact live preview strip of recognized emotes typed in the
    /// chat input box for instant visual confirmation (SN-764).
    #[serde(default = "default_true")]
    pub show_emote_preview: bool,
    /// Open matching emote suggestions automatically while typing plain words
    /// (3+ characters) on desktop, without requiring a leading `:` (SN-764).
    #[serde(default)]
    pub emote_suggest_on_type: bool,
    /// Only suggest emotes when prefixed with `:` (or `@` for chatters) (SN-904).
    #[serde(default)]
    pub emote_suggest_colon_only: bool,
    #[serde(default = "default_true")]
    pub emote_picker_live_search: bool,
    /// The composer keys this struct does not name (placeholder, buttons,
    /// spellcheck, tab completion, ...), kept verbatim.
    #[serde(flatten)]
    pub extra: HashMap<String, serde_json::Value>,
}

impl Default for ChatInputSettings {
    fn default() -> Self {
        Self {
            show_room_modes: true,
            room_modes_style: "prompt".into(),
            room_modes_prompt_adopted: true,
            inbox_button_side: "left".into(),
            image_uploader: ImageUploaderSettings::default(),
            match_chat_font_size: false,
            show_emote_preview: true,
            emote_suggest_on_type: false,
            emote_suggest_colon_only: false,
            emote_picker_live_search: true,
            extra: HashMap::new(),
        }
    }
}

/// Where chat images go. Mirrors the frontend `ImageUploaderSettings`.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(default)]
pub struct ImageUploaderSettings {
    /// Paste upload (desktop): an image pasted into the message box uploads.
    pub enabled: bool,
    /// The emote menu's Images section.
    pub show_in_menu: bool,
    /// A preset id (`services::image_upload::PRESETS`) or "custom".
    #[serde(skip_serializing_if = "Option::is_none")]
    pub preset: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub url: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub form_field: Option<String>,
    /// Extra text form fields, url-encoded "k=v&k2=v2".
    #[serde(skip_serializing_if = "Option::is_none")]
    pub extra_fields: Option<String>,
    /// Where the link is in the reply: empty = the body is the link, a dotted
    /// JSON path, or a `{field}` template (`services::image_upload::link_from_reply`).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub response_path: Option<String>,
    /// How the Images tab shows uploads: "grid" (pictures) or "list" (details).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub view: Option<String>,
    #[serde(flatten)]
    pub extra: HashMap<String, serde_json::Value>,
}

impl Default for ImageUploaderSettings {
    fn default() -> Self {
        Self {
            enabled: false,
            show_in_menu: true,
            preset: None,
            url: None,
            form_field: None,
            extra_fields: None,
            response_path: None,
            view: None,
            extra: HashMap::new(),
        }
    }
}

pub const MAX_CLOSET_LOOKS: usize = 25;
const MAX_CLOSET_LOOK_ID_LEN: usize = 64;
const MAX_CLOSET_LOOK_NAME_LEN: usize = 40;

fn default_keep<T>() -> ClosetChoice<T> {
    ClosetChoice::Keep
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[serde(tag = "mode", content = "value", rename_all = "camelCase")]
pub enum ClosetChoice<T> {
    Keep,
    Clear,
    Set(T),
}

impl<T> Default for ClosetChoice<T> {
    fn default() -> Self {
        Self::Keep
    }
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ClosetTwitchBadge {
    pub set_id: String,
    pub version: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub title: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub image_url: Option<String>,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ClosetSeventvCosmetic {
    pub id: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub name: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub image_url: Option<String>,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct CosmeticLook {
    pub id: String,
    pub name: String,
    #[serde(default = "default_keep")]
    pub twitch_badge: ClosetChoice<ClosetTwitchBadge>,
    #[serde(default = "default_keep")]
    pub seventv_badge: ClosetChoice<ClosetSeventvCosmetic>,
    #[serde(default = "default_keep")]
    pub seventv_paint: ClosetChoice<ClosetSeventvCosmetic>,
    #[serde(default = "default_keep")]
    pub chat_color: ClosetChoice<String>,
    #[serde(default = "default_keep")]
    pub streamnook_badge: ClosetChoice<String>,
    #[serde(default)]
    pub created_at_ms: u64,
    #[serde(default)]
    pub updated_at_ms: u64,
}

fn trim_non_empty(raw: Option<String>) -> Option<String> {
    raw.and_then(|s| {
        let t = s.trim();
        if t.is_empty() { None } else { Some(t.to_string()) }
    })
}

fn sanitize_seventv_choice(choice: ClosetChoice<ClosetSeventvCosmetic>) -> ClosetChoice<ClosetSeventvCosmetic> {
    match choice {
        ClosetChoice::Keep => ClosetChoice::Keep,
        ClosetChoice::Clear => ClosetChoice::Clear,
        ClosetChoice::Set(mut c) => {
            c.id = c.id.trim().to_string();
            if c.id.is_empty() {
                ClosetChoice::Keep
            } else {
                c.name = trim_non_empty(c.name);
                c.image_url = trim_non_empty(c.image_url);
                ClosetChoice::Set(c)
            }
        }
    }
}

pub fn sanitize_cosmetic_look(mut look: CosmeticLook) -> Option<CosmeticLook> {
    let id: String = look.id.trim().chars().take(MAX_CLOSET_LOOK_ID_LEN).collect();
    let name: String = look.name.trim().chars().take(MAX_CLOSET_LOOK_NAME_LEN).collect();
    if id.is_empty() || name.is_empty() {
        return None;
    }
    look.id = id;
    look.name = name;
    look.twitch_badge = match look.twitch_badge {
        ClosetChoice::Keep | ClosetChoice::Clear => ClosetChoice::Keep,
        ClosetChoice::Set(mut b) => {
            b.set_id = b.set_id.trim().to_string();
            b.version = b.version.trim().to_string();
            if b.set_id.is_empty() {
                ClosetChoice::Keep
            } else {
                b.title = trim_non_empty(b.title);
                b.image_url = trim_non_empty(b.image_url);
                ClosetChoice::Set(b)
            }
        }
    };
    look.seventv_badge = sanitize_seventv_choice(look.seventv_badge);
    look.seventv_paint = sanitize_seventv_choice(look.seventv_paint);
    look.chat_color = match look.chat_color {
        ClosetChoice::Keep | ClosetChoice::Clear => ClosetChoice::Keep,
        ClosetChoice::Set(raw) => {
            let normalized = crate::services::profile_view::normalize_twitch_chat_color(&raw);
            if normalized.is_empty() {
                ClosetChoice::Keep
            } else {
                ClosetChoice::Set(normalized)
            }
        }
    };
    look.streamnook_badge = match look.streamnook_badge {
        ClosetChoice::Keep => ClosetChoice::Keep,
        ClosetChoice::Clear => ClosetChoice::Clear,
        ClosetChoice::Set(slug) => {
            let trimmed = slug.trim().to_string();
            if trimmed.is_empty() {
                ClosetChoice::Keep
            } else {
                ClosetChoice::Set(trimmed)
            }
        }
    };
    Some(look)
}

pub fn sanitize_cosmetic_looks(looks: Vec<CosmeticLook>) -> Vec<CosmeticLook> {
    let mut seen = std::collections::HashSet::new();
    let mut out = Vec::with_capacity(looks.len().min(MAX_CLOSET_LOOKS));
    for raw in looks {
        if out.len() >= MAX_CLOSET_LOOKS {
            break;
        }
        if let Some(clean) = sanitize_cosmetic_look(raw) {
            if seen.insert(clean.id.clone()) {
                out.push(clean);
            }
        }
    }
    out
}

/// 7TV cosmetic display. Mirrors the frontend `CosmeticsSettings`.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(from = "CosmeticsSettingsFile")]
pub struct CosmeticsSettings {
    /// Paint drop shadows: "all", "one" or "none"; unset draws them all.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub paint_shadows: Option<String>,
    /// Whose picture a person shows: "seventv" (the picture they set on 7TV,
    /// otherwise their platform's) or "twitch" (always the platform's own,
    /// and no 7TV picture is ever looked up).
    pub profile_picture_source: String,
    /// When a 7TV picture moves: "always", "hover" (focal surfaces move,
    /// lists on hover) or "never". Separate from the Motion setting.
    pub profile_picture_animation: String,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub looks: Vec<CosmeticLook>,
    /// Keys the frontend adds to this group before this struct names them.
    #[serde(flatten)]
    pub extra: HashMap<String, serde_json::Value>,
}

pub const PROFILE_PICTURE_SOURCE_SEVENTV: &str = "seventv";
pub const PROFILE_PICTURE_SOURCE_TWITCH: &str = "twitch";

impl CosmeticsSettings {
    /// Whether 7TV profile pictures are shown, so looked up at all.
    pub fn shows_seventv_pictures(&self) -> bool {
        self.profile_picture_source != PROFILE_PICTURE_SOURCE_TWITCH
    }
}

impl Default for CosmeticsSettings {
    fn default() -> Self {
        Self {
            paint_shadows: None,
            profile_picture_source: PROFILE_PICTURE_SOURCE_SEVENTV.to_string(),
            profile_picture_animation: "always".to_string(),
            looks: Vec::new(),
            extra: HashMap::new(),
        }
    }
}

/// `CosmeticsSettings` as a file may hold it, including the on/off switch the
/// source choice replaced (`seventv_profile_pictures`): a file that turned
/// 7TV pictures off reads as the Twitch source, and the old key is not kept.
#[derive(Deserialize, Default)]
#[serde(default)]
struct CosmeticsSettingsFile {
    paint_shadows: Option<String>,
    profile_picture_source: Option<String>,
    seventv_profile_pictures: Option<bool>,
    profile_picture_animation: Option<String>,
    #[serde(default)]
    looks: Vec<serde_json::Value>,
    #[serde(flatten)]
    extra: HashMap<String, serde_json::Value>,
}

impl From<CosmeticsSettingsFile> for CosmeticsSettings {
    fn from(mut file: CosmeticsSettingsFile) -> Self {
        let defaults = Self::default();
        let source = match file.profile_picture_source.as_deref() {
            Some(PROFILE_PICTURE_SOURCE_TWITCH) => PROFILE_PICTURE_SOURCE_TWITCH,
            Some(_) => PROFILE_PICTURE_SOURCE_SEVENTV,
            None if file.seventv_profile_pictures == Some(false) => PROFILE_PICTURE_SOURCE_TWITCH,
            None => PROFILE_PICTURE_SOURCE_SEVENTV,
        };
        file.extra.remove("looks");
        let parsed_looks: Vec<CosmeticLook> = file
            .looks
            .into_iter()
            .filter_map(|v| serde_json::from_value::<CosmeticLook>(v).ok())
            .collect();
        let looks = sanitize_cosmetic_looks(parsed_looks);
        Self {
            paint_shadows: file.paint_shadows,
            profile_picture_source: source.to_string(),
            profile_picture_animation: file.profile_picture_animation.unwrap_or(defaults.profile_picture_animation),
            looks,
            extra: file.extra,
        }
    }
}

/// `/spam` and `/pyramid`. Mirrors the frontend `ChatBurstSettings`.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(default)]
pub struct ChatBurstSettings {
    /// Milliseconds between two lines (10 to 5000). 1000 is Twitch's
    /// per-channel pace for a regular viewer.
    pub delay_ms: u32,
    /// Make a line that repeats the one before it differ by invisible
    /// characters, so Twitch's duplicate filter does not drop it.
    pub vary_repeats: bool,
    /// Keys the frontend adds to this group before this struct names them.
    #[serde(flatten)]
    pub extra: HashMap<String, serde_json::Value>,
}

impl Default for ChatBurstSettings {
    fn default() -> Self {
        Self {
            delay_ms: crate::services::chat_burst::DEFAULT_DELAY_MS,
            vary_repeats: true,
            extra: HashMap::new(),
        }
    }
}

/// The layouts of large windows (the open iPhone Duo, iPad) and the widget dock beside the
/// picture (services/watch_dock.rs). The phones read and write it field by field. Mirrors the
/// frontend `WatchDockSettings`. Read leniently (`from_value`): a value a newer build wrote,
/// or a wrong type anywhere in the group, reads as that field's default and never fails the
/// settings load.
#[derive(Serialize, Clone, Debug, PartialEq)]
pub struct WatchDockSettings {
    /// `auto`, `a` (picture and widgets beside chat), `b` (cinema), `c` (chat over the
    /// picture) or `d` (stacked, held wide too). An unknown value reads as `auto`.
    pub arrangement: String,
    /// Chat's share of each layout's split, as the viewer dragged it (0 to 1). Absent is the
    /// layout's default: the fold on an iPhone Duo, 38% chat on an iPad.
    pub splits: WatchDockSplits,
    /// The drag handle on each layout's split.
    pub handle: bool,
    /// The docked widgets in order (`services::watch_dock::DockWidget`). Absent is the fresh
    /// install's dock; an empty list is a dock the viewer emptied.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub widgets: Option<Vec<crate::services::watch_dock::DockWidget>>,
    /// Where a prediction or poll goes: `dock` (it takes the dock over) or `chat` (the top of
    /// chat, as on a phone).
    pub live_cards: String,
    /// The Commands card's pinned commands in order (`builtin:<name>`, `custom:<trigger>`,
    /// `services::dock_pad`). Absent is the fresh install's pad; an empty list is a pad the
    /// viewer emptied. Written only by Rust (`dock_command_pad_edit`).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub commands: Option<Vec<String>>,
    /// Keys the phones add to this group before this struct names them.
    #[serde(flatten)]
    pub extra: HashMap<String, serde_json::Value>,
}

impl Default for WatchDockSettings {
    fn default() -> Self {
        Self {
            arrangement: "auto".to_string(),
            splits: WatchDockSplits::default(),
            handle: true,
            widgets: None,
            live_cards: "dock".to_string(),
            commands: None,
            extra: HashMap::new(),
        }
    }
}

impl WatchDockSettings {
    const NAMED: [&'static str; 6] = ["arrangement", "splits", "handle", "widgets", "live_cards", "commands"];

    pub fn from_value(v: &serde_json::Value) -> Self {
        use crate::services::watch_dock::{other_keys, read_widgets, read_word};
        let d = Self::default();
        if !v.is_object() {
            return d;
        }
        Self {
            arrangement: read_word(v.get("arrangement"), &["auto", "a", "b", "c", "d"], &d.arrangement),
            splits: v.get("splits").map(WatchDockSplits::from_value).unwrap_or_default(),
            handle: v.get("handle").and_then(|h| h.as_bool()).unwrap_or(d.handle),
            widgets: read_widgets(v.get("widgets")),
            live_cards: read_word(v.get("live_cards"), &["dock", "chat"], &d.live_cards),
            commands: crate::services::dock_pad::read_commands(v.get("commands")),
            extra: other_keys(v, &Self::NAMED),
        }
    }
}

impl<'de> Deserialize<'de> for WatchDockSettings {
    fn deserialize<D: serde::Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        Ok(Self::from_value(&serde_json::Value::deserialize(deserializer)?))
    }
}

/// Chat's share of the split per layout; `None` is the layout's default. Layouts A and B:
/// chat's share of the usable width. D and upright: chat's share of the height under the
/// picture's top. Layout C uses the phone overlay's own width (`fullscreen_chat.width`).
#[derive(Serialize, Clone, Debug, Default, PartialEq)]
pub struct WatchDockSplits {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub a: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub b: Option<f64>,
    /// Layout D: the height chat takes under the picture.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub d: Option<f64>,
    /// A large window turned tall: the height chat takes under the picture.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub upright: Option<f64>,
    /// Two chats at once: the top room's share of the chat column (0.25 to 0.75).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub chats: Option<f64>,
    #[serde(flatten)]
    pub extra: HashMap<String, serde_json::Value>,
}

impl WatchDockSplits {
    pub fn from_value(v: &serde_json::Value) -> Self {
        use crate::services::watch_dock::{other_keys, read_chats_share, read_share};
        Self {
            a: read_share(v.get("a")),
            b: read_share(v.get("b")),
            d: read_share(v.get("d")),
            upright: read_share(v.get("upright")),
            chats: read_chats_share(v.get("chats")),
            extra: other_keys(v, &["a", "b", "d", "upright", "chats"]),
        }
    }
}

impl<'de> Deserialize<'de> for WatchDockSplits {
    fn deserialize<D: serde::Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        Ok(Self::from_value(&serde_json::Value::deserialize(deserializer)?))
    }
}

/// What counts as someone mentioning you, and where mentions stay quiet.
/// Read by the chat rules (services/mention_match.rs) and the mentions inbox.
/// Mirrors the frontend `MentionSettings`.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(default)]
pub struct MentionSettings {
    /// Your login as a whole word, without the `@`.
    pub match_bare_login: bool,
    /// Your display name, when it differs from your login.
    pub match_display_name: bool,
    /// Your highlight phrases count as mentions too: they file into the
    /// inbox and notify.
    pub highlight_words: bool,
    /// Chats whose mentions still highlight but never notify or reach the
    /// inbox, by room key (bare Twitch login, `provider:slug` otherwise).
    pub muted_channels: Vec<String>,
    /// Mentions while you're away: StreamNook's server watches chat in the
    /// channels you follow for your name and replies (`services::mention_watch`).
    /// Off until chosen.
    pub away_alerts: bool,
    /// Keys the frontend adds to this group before this struct names them.
    #[serde(flatten)]
    pub extra: HashMap<String, serde_json::Value>,
}

impl Default for MentionSettings {
    fn default() -> Self {
        Self {
            match_bare_login: true,
            match_display_name: true,
            highlight_words: true,
            muted_channels: Vec::new(),
            away_alerts: false,
            extra: HashMap::new(),
        }
    }
}

#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
#[serde(default)]
pub struct SnippetSettings {
    pub custom: Vec<CustomSnippet>,
    /// Starred snippet ids, built-in or custom.
    pub favorites: Vec<String>,
    /// Snippet id -> the lowercase shortcut that boosts it in the palette.
    pub aliases: std::collections::BTreeMap<String, String>,
}

/// Merging other platforms' chat into the normal chat panel.
#[derive(Serialize, Deserialize, Clone)]
pub struct ChatBlendSettings {
    /// Master switch. Off means nothing connects, nothing probes, and the
    /// single-channel path is untouched.
    #[serde(default)]
    pub enabled: bool,
    /// Which platforms may join a merged feed, by provider id. A platform
    /// absent from the map is allowed; only an explicit `false` excludes it.
    #[serde(default)]
    pub platforms: HashMap<String, bool>,
    /// Offer a link when a channel looks like it exists on another platform:
    /// Kick by an exact channel lookup, YouTube through one search call (which
    /// only sees live channels, and never a watch-page fetch).
    #[serde(default = "default_true")]
    pub suggest_links: bool,
    /// Mark rows that came from a platform other than the one being watched.
    #[serde(default = "default_true")]
    pub show_platform_badge: bool,
    /// Set once `scope_blend_header_marks_once` has run. The header's platform
    /// marks used to write `platforms`, so a click meant for one streamer turned
    /// a platform off everywhere and stopped its link suggestions too.
    #[serde(default)]
    pub header_marks_scoped: bool,
}

impl Default for ChatBlendSettings {
    fn default() -> Self {
        Self {
            enabled: false,
            platforms: HashMap::new(),
            suggest_links: true,
            show_platform_badge: true,
            header_marks_scoped: true,
        }
    }
}

impl ChatBlendSettings {
    /// A brand-new install merges a streamer's other platforms into one chat
    /// from the start. `Default` (off) stays what an absent block means.
    pub fn first_run() -> Self {
        Self { enabled: true, ..Self::default() }
    }
}

/// Identity for a favourited channel, so an unfollowed favourite can still be
/// drawn while it is offline (a name and a face; `favorite_streamers` is only
/// ids). Membership stays in `favorite_streamers` — this is a best-effort
/// display cache keyed by the SAME string, never a second answer to "is this
/// favourited".
///
/// Rows whose id has left `favorite_streamers` are ignored where they're read
/// rather than pruned, so nothing has to write settings during startup.
/// A hidden channel: the favourites' row shape, so the list in Settings can
/// draw it, whether StreamNook also blocked it on Twitch, and where besides
/// browsing (always) it is hidden.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct HiddenChannel {
    #[serde(flatten)]
    pub channel: FavoriteChannel,
    #[serde(default)]
    pub blocked: bool,
    #[serde(flatten)]
    pub realms: HiddenRealms,
}

/// Where a hidden channel is hidden besides browsing lists.
#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(default)]
pub struct HiddenRealms {
    /// Their messages, in every chat room.
    pub chat: bool,
    /// Search results.
    pub search: bool,
    /// Following, favourites, the Sidebar and live notifications.
    pub follows: bool,
}

impl Default for HiddenRealms {
    fn default() -> Self {
        Self { chat: true, search: true, follows: true }
    }
}

/// A starred Twitch category. The name and box art are kept so the row paints
/// before Twitch answers, and when it does not.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Default)]
pub struct FavoriteCategory {
    /// Twitch game id.
    pub id: String,
    pub name: String,
    /// Helix's template form (`{width}x{height}`) or a sized URL.
    #[serde(default)]
    pub box_art_url: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct FavoriteChannel {
    /// The key used in `favorite_streamers`: a Twitch numeric user id, or a
    /// composite `provider:channel`.
    pub id: String,
    /// "twitch" | "kick" | "youtube" | "tiktok".
    pub provider: String,
    /// Login / slug / @handle / UC id — what chat and playback address, and
    /// what the platform's live check accepts.
    pub channel: String,
    #[serde(default)]
    pub display_name: Option<String>,
    #[serde(default)]
    pub avatar: Option<String>,
    #[serde(default)]
    pub added_at: String,
}

fn default_theme() -> String {
    "winters-glass".to_string()
}

/// The quality a fresh install starts on. The desktop starts on Auto, as
/// twitch.tv does; the phones' "best" has always been their Auto. A saved file
/// always names its quality, so this never reaches an existing install.
fn first_run_quality() -> String {
    if cfg!(mobile) { "best" } else { "auto" }.to_string()
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            quality: first_run_quality(),
            chat_placement: "right".to_string(),
            accounts: vec![],
            current_account: "".to_string(),
            hide_search_bar_on_startup: true,
            discord_rpc_enabled: true,
            discord_presence: DiscordPresenceSettings::default(),
            video_player: VideoPlayerSettings::default(),
            cache: CacheSettings::default(),
            streamlink: StreamlinkSettings::default(),
            drops: DropsSettings::default(),
            favorite_streamers: vec![],
            favorite_channels: vec![],
            favorite_categories: vec![],
            hidden_channels: vec![],
            hidden_channel_defaults: HiddenRealms::default(),
            evolution_closed: vec![],
            evolution_auto_swap: true,
            evolution_home: std::collections::HashMap::new(),
            provider_follows: vec![],
            youtube_chat_view: YouTubeChatView::default(),
            channel_links: vec![],
            chat_blend: ChatBlendSettings::first_run(),
            snippets: SnippetSettings::default(),
            cosmetics: CosmeticsSettings::default(),
            chat_input: ChatInputSettings::default(),
            chat_burst: ChatBurstSettings::default(),
            mentions: MentionSettings::default(),
            watch_dock: WatchDockSettings::default(),
            chats_keep_screen_on: true,
            chat_design: ChatDesignSettings::first_run(),
            live_notifications: LiveNotificationSettings::default(),
            last_seen_version: None,
            auto_switch: AutoSwitchSettings::default(),
            stream_queue: StreamQueueSettings::default(),
            theme: default_theme(),
            font: None,
            font_custom: None,
            app_language: None,
            glass_transparency: None,
            glass_blur: default_glass_blur(),
            setup_complete: false, // New users need to complete setup
            install_marked: false,
            first_run_look_adopted: true, // already starts with that look
            pin_mentions_enabled_at_ms: None,
            emote_drops_enabled_at_ms: None,
            badge_ending_soon_24h_enabled_at_ms: None,
            badge_ending_soon_2h_enabled_at_ms: None,
            compact_view: None,
            error_reporting_enabled: true, // Diagnostics enabled by default
            multi_nook_slots: Vec::new(),
            multi_nook_chat_hidden: false,
            multi_nook_tuck_bars: false,
            multi_nook_start_volume_adopted: true,
            vote_cards_adopted: true,
            multi_nook_layout: MultiNookLayout::default(),
            show_mod_logs: false,
            keybindings: HashMap::new(),
            chat_logging: ChatLoggingSettings::default(),
            close_to_tray: CloseToTrayMode::default(),
            performance_mode: PerformanceMode::default(),
            performance_still_chat: false,
            animate_leaderboard: true,
            automations: Automations::default(),
            automation_prefs: AutomationPrefs::default(),
            chat_profiles: ChatProfilesSettings::default(),
            chat_translation: ChatTranslationSettings::default(),
            chat_header: None,
            extra: HashMap::new(),
        }
    }
}

pub const CHAT_PROFILE_FONT_SIZE_MIN: u32 = 10;
pub const CHAT_PROFILE_FONT_SIZE_MAX: u32 = 28;
pub const CHAT_PROFILE_SPACING_MIN: u32 = 0;
pub const CHAT_PROFILE_SPACING_MAX: u32 = 24;

fn default_chat_profile_icon() -> String {
    "sliders".to_string()
}

fn lenient_opt_bool<'de, D>(deserializer: D) -> Result<Option<bool>, D::Error>
where
    D: serde::Deserializer<'de>,
{
    let raw = serde_json::Value::deserialize(deserializer)?;
    Ok(raw.as_bool())
}

fn lenient_opt_u32_clamped<'de, D>(deserializer: D, min: u32, max: u32) -> Result<Option<u32>, D::Error>
where
    D: serde::Deserializer<'de>,
{
    let raw = serde_json::Value::deserialize(deserializer)?;
    Ok(raw
        .as_f64()
        .filter(|v| v.is_finite())
        .map(|v| v.round().clamp(min as f64, max as f64) as u32))
}

fn lenient_opt_font_size<'de, D>(deserializer: D) -> Result<Option<u32>, D::Error>
where
    D: serde::Deserializer<'de>,
{
    lenient_opt_u32_clamped(deserializer, CHAT_PROFILE_FONT_SIZE_MIN, CHAT_PROFILE_FONT_SIZE_MAX)
}

fn lenient_opt_message_spacing<'de, D>(deserializer: D) -> Result<Option<u32>, D::Error>
where
    D: serde::Deserializer<'de>,
{
    lenient_opt_u32_clamped(deserializer, CHAT_PROFILE_SPACING_MIN, CHAT_PROFILE_SPACING_MAX)
}

fn lenient_opt_string_enum<'de, D>(deserializer: D, allowed: &[&str]) -> Result<Option<String>, D::Error>
where
    D: serde::Deserializer<'de>,
{
    let raw = serde_json::Value::deserialize(deserializer)?;
    Ok(raw
        .as_str()
        .filter(|s| allowed.contains(s))
        .map(str::to_string))
}

fn lenient_opt_animate_emotes<'de, D>(deserializer: D) -> Result<Option<String>, D::Error>
where
    D: serde::Deserializer<'de>,
{
    lenient_opt_string_enum(deserializer, &["always", "hover", "never"])
}

fn lenient_opt_emote_words<'de, D>(deserializer: D) -> Result<Option<String>, D::Error>
where
    D: serde::Deserializer<'de>,
{
    lenient_opt_string_enum(deserializer, &["off", "under", "after", "chips"])
}

fn lenient_opt_deleted_style<'de, D>(deserializer: D) -> Result<Option<String>, D::Error>
where
    D: serde::Deserializer<'de>,
{
    lenient_opt_string_enum(deserializer, &["strikethrough", "hidden", "dimmed", "italic", "keep"])
}

fn lenient_opt_repeat_mode<'de, D>(deserializer: D) -> Result<Option<String>, D::Error>
where
    D: serde::Deserializer<'de>,
{
    lenient_opt_string_enum(deserializer, &["off", "collapse", "label"])
}

fn lenient_opt_highlight_display_style<'de, D>(deserializer: D) -> Result<Option<String>, D::Error>
where
    D: serde::Deserializer<'de>,
{
    lenient_opt_string_enum(deserializer, &["standard", "solid", "minimal", "none"])
}

fn lenient_opt_non_empty_string<'de, D>(deserializer: D) -> Result<Option<String>, D::Error>
where
    D: serde::Deserializer<'de>,
{
    let raw = serde_json::Value::deserialize(deserializer)?;
    Ok(raw
        .as_str()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string))
}

fn lenient_opt_string_list<'de, D>(deserializer: D) -> Result<Option<Vec<String>>, D::Error>
where
    D: serde::Deserializer<'de>,
{
    let raw = serde_json::Value::deserialize(deserializer)?;
    Ok(raw.as_array().map(|items| {
        items
            .iter()
            .filter_map(|v| v.as_str().map(str::to_string))
            .collect()
    }))
}

fn lenient_chat_profile_overrides<'de, D>(deserializer: D) -> Result<ChatProfileOverrides, D::Error>
where
    D: serde::Deserializer<'de>,
{
    let raw = serde_json::Value::deserialize(deserializer)?;
    if !raw.is_object() {
        return Ok(ChatProfileOverrides::default());
    }
    Ok(serde_json::from_value(raw).unwrap_or_default())
}

#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
#[serde(default)]
pub struct ChatProfileOverrides {
    #[serde(skip_serializing_if = "Option::is_none", deserialize_with = "lenient_opt_font_size")]
    pub font_size: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none", deserialize_with = "lenient_opt_message_spacing")]
    pub message_spacing: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none", deserialize_with = "lenient_opt_bool")]
    pub show_timestamps: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none", deserialize_with = "lenient_opt_bool")]
    pub show_badges: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none", deserialize_with = "lenient_opt_animate_emotes")]
    pub animate_emotes: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none", deserialize_with = "lenient_opt_emote_words")]
    pub emote_words: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none", deserialize_with = "lenient_opt_deleted_style")]
    pub deleted_message_style: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none", deserialize_with = "lenient_opt_repeat_mode")]
    pub repeat_mode: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none", deserialize_with = "lenient_opt_bool")]
    pub show_hype_train: Option<bool>,
    #[serde(
        skip_serializing_if = "Option::is_none",
        deserialize_with = "lenient_opt_highlight_display_style"
    )]
    pub highlight_display_style: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none", deserialize_with = "lenient_opt_bool")]
    pub hide_shared_chat: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none", deserialize_with = "lenient_opt_string_list")]
    pub hidden_provider_events: Option<Vec<String>>,
    #[serde(skip_serializing_if = "Option::is_none", deserialize_with = "lenient_opt_bool")]
    pub show_mod_messages: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none", deserialize_with = "lenient_opt_bool")]
    pub mod_line_buttons: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none", deserialize_with = "lenient_opt_bool")]
    pub mute_highlight_sounds: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none", deserialize_with = "lenient_opt_bool")]
    pub hide_bots: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none", deserialize_with = "lenient_opt_bool")]
    pub hide_commands: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none", deserialize_with = "lenient_opt_non_empty_string")]
    pub filter_preset: Option<String>,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(default)]
pub struct ChatProfile {
    pub id: String,
    pub name: String,
    #[serde(default = "default_chat_profile_icon")]
    pub icon: String,
    #[serde(default, skip_serializing_if = "Option::is_none", deserialize_with = "lenient_opt_non_empty_string")]
    pub color: Option<String>,
    #[serde(default)]
    pub builtin: bool,
    #[serde(default, deserialize_with = "lenient_chat_profile_overrides")]
    pub overrides: ChatProfileOverrides,
}

impl Default for ChatProfile {
    fn default() -> Self {
        Self {
            id: String::new(),
            name: String::new(),
            icon: default_chat_profile_icon(),
            color: None,
            builtin: false,
            overrides: ChatProfileOverrides::default(),
        }
    }
}

pub fn default_chat_profiles() -> Vec<ChatProfile> {
    vec![
        ChatProfile {
            id: "watching".to_string(),
            name: "Watching".to_string(),
            icon: "eye".to_string(),
            color: None,
            builtin: true,
            overrides: ChatProfileOverrides {
                hide_bots: Some(true),
                hide_commands: Some(true),
                repeat_mode: Some("collapse".to_string()),
                ..ChatProfileOverrides::default()
            },
        },
        ChatProfile {
            id: "streaming".to_string(),
            name: "Streaming".to_string(),
            icon: "broadcast".to_string(),
            color: None,
            builtin: true,
            overrides: ChatProfileOverrides {
                font_size: Some(16),
                hide_bots: Some(true),
                hide_commands: Some(true),
                deleted_message_style: Some("hidden".to_string()),
                repeat_mode: Some("collapse".to_string()),
                mute_highlight_sounds: Some(true),
                ..ChatProfileOverrides::default()
            },
        },
        ChatProfile {
            id: "modding".to_string(),
            name: "Modding".to_string(),
            icon: "shield".to_string(),
            color: None,
            builtin: true,
            overrides: ChatProfileOverrides {
                show_timestamps: Some(true),
                deleted_message_style: Some("strikethrough".to_string()),
                repeat_mode: Some("off".to_string()),
                mod_line_buttons: Some(true),
                show_mod_messages: Some(true),
                ..ChatProfileOverrides::default()
            },
        },
        ChatProfile {
            id: "fast".to_string(),
            name: "Fast Chat".to_string(),
            icon: "lightning".to_string(),
            color: None,
            builtin: true,
            overrides: ChatProfileOverrides {
                repeat_mode: Some("collapse".to_string()),
                hide_bots: Some(true),
                hide_commands: Some(true),
                animate_emotes: Some("never".to_string()),
                show_hype_train: Some(false),
                ..ChatProfileOverrides::default()
            },
        },
    ]
}

#[derive(Serialize, Clone, Debug, PartialEq)]
pub struct ChatProfilesSettings {
    pub active_id: Option<String>,
    pub auto_streaming_profile_id: Option<String>,
    pub profiles: Vec<ChatProfile>,
}

impl Default for ChatProfilesSettings {
    fn default() -> Self {
        Self {
            active_id: None,
            auto_streaming_profile_id: None,
            profiles: default_chat_profiles(),
        }
    }
}

impl<'de> Deserialize<'de> for ChatProfilesSettings {
    fn deserialize<D: serde::Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        let raw = serde_json::Value::deserialize(deserializer)?;
        let Some(obj) = raw.as_object() else {
            return Ok(Self::default());
        };
        let active_id = obj
            .get("active_id")
            .and_then(|v| v.as_str())
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(str::to_string);
        let auto_streaming_profile_id = obj
            .get("auto_streaming_profile_id")
            .and_then(|v| v.as_str())
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(str::to_string);
        let profiles = match obj.get("profiles") {
            None | Some(serde_json::Value::Null) => default_chat_profiles(),
            Some(serde_json::Value::Array(items)) => items
                .iter()
                .filter(|item| item.is_object())
                .filter_map(|item| serde_json::from_value::<ChatProfile>(item.clone()).ok())
                .filter_map(|mut p| {
                    let id = p.id.trim().to_string();
                    let name = p.name.trim().to_string();
                    if id.is_empty() || name.is_empty() {
                        return None;
                    }
                    p.id = id;
                    p.name = name;
                    if p.icon.trim().is_empty() {
                        p.icon = default_chat_profile_icon();
                    }
                    Some(p)
                })
                .collect(),
            Some(_) => default_chat_profiles(),
        };
        Ok(Self {
            active_id,
            auto_streaming_profile_id,
            profiles,
        })
    }
}

fn lenient_chat_profiles<'de, D>(deserializer: D) -> Result<ChatProfilesSettings, D::Error>
where
    D: serde::Deserializer<'de>,
{
    ChatProfilesSettings::deserialize(deserializer)
}

/// Which languages auto-translate touches. A click on one message ignores it.
#[derive(Serialize, Deserialize, Clone, Copy, Debug, Default, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum TranslateFrom {
    #[default]
    Every,
    Only,
    Except,
}

#[derive(Serialize, Clone, Debug, PartialEq)]
pub struct ChatTranslationSettings {
    pub target_language: String,
    pub auto_translate_global: bool,
    pub auto_translate_channels: Vec<String>,
    pub auto_translate_from: TranslateFrom,
    /// The languages `auto_translate_from` is about, as catalog codes.
    pub auto_translate_languages: Vec<String>,
    pub show_translate_button: bool,
}

impl Default for ChatTranslationSettings {
    fn default() -> Self {
        Self {
            target_language: "en".to_string(),
            auto_translate_global: false,
            auto_translate_channels: Vec::new(),
            auto_translate_from: TranslateFrom::Every,
            auto_translate_languages: Vec::new(),
            show_translate_button: true,
        }
    }
}

impl<'de> Deserialize<'de> for ChatTranslationSettings {
    fn deserialize<D: serde::Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        let raw = serde_json::Value::deserialize(deserializer)?;
        let Some(obj) = raw.as_object() else {
            return Ok(Self::default());
        };
        let target_language = obj
            .get("target_language")
            .and_then(|v| v.as_str())
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(str::to_string)
            .unwrap_or_else(|| Self::default().target_language);
        let auto_translate_global = obj
            .get("auto_translate_global")
            .and_then(|v| v.as_bool())
            .unwrap_or(false);
        let auto_translate_channels = match obj.get("auto_translate_channels") {
            Some(serde_json::Value::Array(items)) => {
                let mut normalized = Vec::new();
                for item in items {
                    let Some(raw_ch) = item.as_str() else {
                        continue;
                    };
                    let ch = raw_ch.trim().to_ascii_lowercase();
                    if !ch.is_empty() && !normalized.contains(&ch) {
                        normalized.push(ch);
                    }
                }
                normalized
            }
            _ => Vec::new(),
        };
        let auto_translate_from = obj
            .get("auto_translate_from")
            .and_then(|v| serde_json::from_value(v.clone()).ok())
            .unwrap_or_default();
        let mut auto_translate_languages: Vec<String> = Vec::new();
        for code in obj.get("auto_translate_languages").and_then(|v| v.as_array()).into_iter().flatten() {
            let Some(code) = code.as_str().map(str::trim) else { continue };
            if !code.is_empty() && !auto_translate_languages.iter().any(|held| held == code) {
                auto_translate_languages.push(code.to_string());
            }
        }
        let show_translate_button = obj
            .get("show_translate_button")
            .and_then(|v| v.as_bool())
            .unwrap_or(true);
        Ok(Self {
            target_language,
            auto_translate_global,
            auto_translate_channels,
            auto_translate_from,
            auto_translate_languages,
            show_translate_button,
        })
    }
}

fn lenient_chat_translation<'de, D>(deserializer: D) -> Result<ChatTranslationSettings, D::Error>
where
    D: serde::Deserializer<'de>,
{
    ChatTranslationSettings::deserialize(deserializer)
}

/// One channel entry in the chat-logging allowlist. The shape matches the
/// frontend channel picker so the list round-trips with its display data;
/// only `channel_login` drives the filter.
#[derive(Serialize, Deserialize, Clone, Default)]
pub struct ChatLogChannel {
    #[serde(default)]
    pub channel_id: String,
    #[serde(default)]
    pub channel_login: String,
    #[serde(default)]
    pub display_name: String,
}

/// What the main window's close button does.
///
/// `WithPopouts` is the long-standing behavior and stays the default: closing
/// hides to the tray only while MultiChat popouts are open, because quitting
/// would take them with it. The other two make the choice explicit.
#[derive(Serialize, Deserialize, Clone, Copy, PartialEq, Eq, Debug, Default)]
#[serde(rename_all = "kebab-case")]
pub enum CloseToTrayMode {
    /// Hide to the tray only when MultiChat popouts are open.
    #[default]
    WithPopouts,
    /// Always hide to the tray. Quit from the tray menu.
    Always,
    /// Always quit, even with popouts open.
    Never,
}

/// When Performance mode draws the cheap look. Read leniently (see its
/// `Deserialize`): settings load as ONE parse, so a value this build does not
/// know must never fail the file.
#[derive(Serialize, Clone, Copy, PartialEq, Eq, Debug, Default)]
#[serde(rename_all = "lowercase")]
pub enum PerformanceMode {
    /// Never.
    #[default]
    Off,
    /// While StreamNook is not the app in front.
    Background,
    /// All the time.
    Always,
}

impl<'de> Deserialize<'de> for PerformanceMode {
    /// Anything but the two known names (a newer build's value, a hand edit,
    /// a number) reads as Off.
    fn deserialize<D: serde::Deserializer<'de>>(d: D) -> Result<Self, D::Error> {
        let v = serde_json::Value::deserialize(d)?;
        Ok(match v.as_str() {
            Some("background") => Self::Background,
            Some("always") => Self::Always,
            _ => Self::Off,
        })
    }
}

#[cfg(test)]
mod automation_settings_tests {
    use super::*;
    use crate::models::automations::RunState;
    use serde_json::json;

    fn newer_rule() -> serde_json::Value {
        json!({
            "id": "r-000000000001",
            "name": "From a newer build",
            "when": { "kind": "stream_poll", "every_seconds": 900 },
            "limits": { "max_per_hour": 30, "burst_guard": 3 },
            "actions": [{ "kind": "reply", "id": "a-00000001", "texts": [], "future_flag": 7 }]
        })
    }

    #[test]
    fn a_stale_window_cannot_wipe_the_rules() {
        let mut authoritative = Settings::default();
        authoritative.automations.rules = vec![newer_rule()];
        authoritative.automations.run = RunState::On;
        // A window that loaded before the rule existed saves its copy.
        let mut incoming = Settings::default();
        incoming.adopt_backend_owned(&authoritative);
        assert_eq!(incoming.automations, authoritative.automations);
    }

    #[test]
    fn raw_rules_survive_a_theme_save_unchanged() {
        let mut authoritative = Settings::default();
        authoritative.automations.rules = vec![newer_rule()];
        let mut sent = serde_json::to_value(&authoritative).unwrap();
        sent["theme"] = "dracula".into();
        sent["automations"]["rules"] = json!([]);
        let mut saved: Settings = serde_json::from_value(sent).unwrap();
        saved.adopt_backend_owned(&authoritative);
        let written = serde_json::to_value(&saved).unwrap();
        assert_eq!(written["theme"], "dracula");
        assert_eq!(written["automations"]["rules"], json!([newer_rule()]));
    }

    #[test]
    fn both_groups_are_typed_with_their_defaults() {
        let v = serde_json::to_value(Settings::default()).unwrap();
        assert_eq!(v["automations"]["run"], "off");
        assert_eq!(v["automations"]["last_active"], "test");
        assert!(v["automations"].get("away").is_some_and(serde_json::Value::is_null), "an explicit null");
        assert_eq!(v["automation_prefs"]["sends_per_minute"], 10);
        assert_eq!(v["automation_prefs"]["other_channels"], false);
        assert_eq!(v["automation_prefs"]["other_channel_gap_seconds"], 30);
        assert_eq!(v["automation_prefs"]["chat_notes"], true);
        assert_eq!(v["automation_prefs"]["whisper_people_per_day"], 20);
        let s: Settings = serde_json::from_value(v).unwrap();
        assert!(!s.extra.contains_key("automations"), "typed, not riding extra");
        assert!(!s.extra.contains_key("automation_prefs"));
    }

    #[test]
    fn an_older_file_and_a_damaged_group_still_load() {
        let mut v = serde_json::to_value(Settings::default()).unwrap();
        let obj = v.as_object_mut().unwrap();
        obj.remove("automations");
        obj.remove("automation_prefs");
        let older: Settings = serde_json::from_value(v.clone()).expect("an older file parses");
        assert_eq!(older.automations.run, RunState::Off);
        assert_eq!(older.automation_prefs.sends_per_minute, 10);
        v["automations"] = json!("garbage");
        let damaged: Settings = serde_json::from_value(v.clone()).expect("a damaged group never fails the file");
        assert!(damaged.automations.rules.is_empty());
        v["automations"] = json!({ "run": "paused", "rules": [newer_rule()] });
        let unknown: Settings = serde_json::from_value(v).unwrap();
        assert_eq!(unknown.automations.run, RunState::Off);
        assert_eq!(unknown.automations.rules, vec![newer_rule()]);
    }

    #[test]
    fn a_field_write_to_the_prefs_persists() {
        let mut v = serde_json::to_value(Settings::default()).unwrap();
        v["automation_prefs"]["sends_per_minute"] = 5.into();
        v["automation_prefs"]["other_channels"] = true.into();
        let s: Settings = serde_json::from_value(v).unwrap();
        assert_eq!(s.automation_prefs.sends_per_minute, 5);
        assert!(s.automation_prefs.other_channels);
        let saved = serde_json::to_value(&s).unwrap();
        assert_eq!(saved["automation_prefs"]["sends_per_minute"], 5);
    }
}

#[cfg(test)]
mod performance_mode_settings_tests {
    use super::*;

    #[test]
    fn both_fields_are_typed_and_read_leniently() {
        let mut v = serde_json::to_value(Settings::default()).expect("defaults serialize");
        assert_eq!(v["performance_mode"], "off");
        assert_eq!(v["performance_still_chat"], false);

        v["performance_mode"] = "always".into();
        v["performance_still_chat"] = true.into();
        let s: Settings = serde_json::from_value(v.clone()).expect("reads");
        assert_eq!(s.performance_mode, PerformanceMode::Always);
        assert!(s.performance_still_chat);
        assert!(!s.extra.contains_key("performance_mode"), "typed, not riding extra");
        assert!(!s.extra.contains_key("performance_still_chat"), "typed, not riding extra");
        let back = serde_json::to_value(&s).expect("writes");
        assert_eq!(back["performance_mode"], "always");

        v["performance_mode"] = "background".into();
        let s: Settings = serde_json::from_value(v.clone()).expect("reads");
        assert_eq!(s.performance_mode, PerformanceMode::Background);

        v["performance_mode"] = "turbo".into();
        v["theme"] = "kept-theme".into();
        let s: Settings = serde_json::from_value(v.clone()).expect("an unknown mode never fails the file");
        assert_eq!(s.performance_mode, PerformanceMode::Off);
        assert_eq!(s.theme, "kept-theme");

        v["performance_mode"] = serde_json::json!(7);
        let s: Settings = serde_json::from_value(v.clone()).expect("a number never fails the file");
        assert_eq!(s.performance_mode, PerformanceMode::Off);

        let obj = v.as_object_mut().expect("an object");
        obj.remove("performance_mode");
        obj.remove("performance_still_chat");
        let s: Settings = serde_json::from_value(v).expect("an older file reads");
        assert_eq!(s.performance_mode, PerformanceMode::Off);
        assert!(!s.performance_still_chat);
    }
}

/// Which of YouTube's two live-chat views to read.
///
/// `Live` is the unfiltered firehose and stays the default. `Top` is what
/// youtube.com itself defaults to: YouTube drops messages it judges low quality
/// (and most of one author's repeats), so a very fast chat stays readable at the
/// cost of not seeing everything.
///
/// Measured by polling both views over the SAME window on one stream: Live 159
/// messages, Top 129, and every Top id was also in Live. So Top is a strict
/// subset that dropped about 19% here, not a different feed. Its join backlog is
/// smaller too (51 rows against 73).
#[derive(Serialize, Deserialize, Clone, Copy, PartialEq, Eq, Debug, Default)]
#[serde(rename_all = "kebab-case")]
pub enum YouTubeChatView {
    /// Every message YouTube publishes.
    #[default]
    Live,
    /// YouTube's own filtered view.
    Top,
}

#[derive(Serialize, Deserialize, Clone)]
pub struct ChatLoggingSettings {
    /// Off by default: writing files to disk is the user's call.
    #[serde(default)]
    pub enabled: bool,
    /// Custom base folder; empty uses ChatLogs under the app data dir.
    #[serde(default)]
    pub folder: String,
    /// Channels to log; empty logs every channel the app has open.
    #[serde(default)]
    pub channels: Vec<ChatLogChannel>,
    /// Also log subscriptions, raids, announcements, and moderation actions.
    #[serde(default = "default_true")]
    pub include_events: bool,
    /// Start each line with the time it was sent.
    #[serde(default = "default_true")]
    pub timestamps: bool,
}

impl Default for ChatLoggingSettings {
    fn default() -> Self {
        Self {
            enabled: false,
            folder: String::new(),
            channels: Vec::new(),
            include_events: true,
            timestamps: true,
        }
    }
}

#[derive(Clone)]
pub struct AppState {
    pub settings: Arc<Mutex<Settings>>,
    pub drops_service: Arc<TokioMutex<DropsService>>,
    pub background_service: Arc<TokioMutex<BackgroundService>>,
    pub emote_service: Arc<RwLock<EmoteService>>,
    /// Single owner of the Twitch web auth cookie. All code that previously
    /// scraped the cookie via `webview_cookie::read_twitch_web_auth_token`
    /// goes through this service instead.
    pub twitch_auth: TwitchAuthService,
    /// Out-of-process plugin host (spawn, supervise, capability and
    /// credential brokering). See docs/plugins/.
    pub plugin_host: Arc<crate::plugin_host::PluginHost>,
    /// Core parity watch heartbeat: one minute-watched per minute for the
    /// on-screen channel while it plays. See watch_heartbeat_service.rs.
    pub watch_heartbeat: Arc<crate::services::watch_heartbeat_service::WatchHeartbeatService>,
}

/// The gap used to be a plain number defaulting to 6.0, so every settings
/// file in the field carries a 6.0 that nobody chose. On a low-latency
/// channel that is a 7 s cushion against delivery that never pauses more
/// than a third of a second. Read the legacy default as "never set" so
/// those installs get the automatic per-path gap; a value anyone moved the
/// slider to survives untouched. Done on load like the avatar repair: a
/// one-field check, idempotent, persisted by the next ordinary save.
const LEGACY_LIVE_EDGE_GAP_DEFAULT: f32 = 6.0;

impl Settings {
    /// Overwrite the fields the BACKEND owns with the authoritative copies, so a
    /// save carrying the frontend's view of them cannot clobber the real values.
    ///
    /// Every field here is `#[serde(default)]`, which is what makes this
    /// necessary rather than merely tidy: a frontend save that omits the key
    /// deserializes it to an empty value, and the save then writes that emptiness
    /// to disk. `provider_follows` and `channel_links` lose entire user-made
    /// lists that way; `drops` loses automation state the plugin panel wrote.
    ///
    /// One owner on purpose. These used to be three separate assignments inside
    /// `save_settings`, which is exactly the shape where a fourth backend-owned
    /// field gets added and silently not re-stamped.
    pub fn adopt_backend_owned(&mut self, authoritative: &Settings) {
        self.provider_follows = authoritative.provider_follows.clone();
        self.drops = authoritative.drops.clone();
        self.channel_links = authoritative.channel_links.clone();
        self.first_run_look_adopted = authoritative.first_run_look_adopted;
        self.install_marked = authoritative.install_marked;
        // Favorites change only through `set_favorite_channel` and the
        // identity fill; a window's copy of them is never written back.
        self.favorite_streamers = authoritative.favorite_streamers.clone();
        self.favorite_channels = authoritative.favorite_channels.clone();
        // The vertical view pick changes only through `commit_vertical_view`
        // (SN-40): a window's `video_player` group never carries it back.
        self.video_player.vertical_view = authoritative.video_player.vertical_view;
        // Rules, run state and away change only through the automations
        // commands: a window's stale copy never wipes or rewinds them.
        self.automations = authoritative.automations.clone();
        // The Pin mentions stamp changes only in the settings writers
        // (`stamp_pin_mentions`): a window's copy is stale at best.
        self.pin_mentions_enabled_at_ms = authoritative.pin_mentions_enabled_at_ms;
        self.emote_drops_enabled_at_ms = authoritative.emote_drops_enabled_at_ms;
        self.badge_ending_soon_24h_enabled_at_ms = authoritative.badge_ending_soon_24h_enabled_at_ms;
        self.badge_ending_soon_2h_enabled_at_ms = authoritative.badge_ending_soon_2h_enabled_at_ms;
        // The badge order and the badge services (SN-296) change only through
        // `commands::settings::commit_badge_lists`: a window's stale
        // `chat_design` copy never moves or turns them back.
        self.chat_design.badge_order = authoritative.chat_design.badge_order.clone();
        self.chat_design.hidden_badge_providers = authoritative.chat_design.hidden_badge_providers.clone();
        self.stream_queue.items = authoritative.stream_queue.items.clone();
        self.cosmetics.looks = authoritative.cosmetics.looks.clone();
        self.evolution_home = authoritative.evolution_home.clone();
    }

    /// The Pin mentions stamp (SN-284): set to `now_ms` when the saved switch
    /// goes from off to on, comparing the settings held before (`prior`) with
    /// these. Called inside the settings lock by every writer, so the stamp is
    /// saved in the same write. Never from a boot load: a launch is not a
    /// viewer turning pins on. Answers whether it stamped.
    pub fn stamp_pin_mentions(&mut self, prior_on: bool, now_ms: i64) -> bool {
        if self.chat_design.pin_mentions && !prior_on {
            self.pin_mentions_enabled_at_ms = Some(now_ms);
            return true;
        }
        false
    }

    /// Emote drops alerts can go out: notifications on and their own switch on.
    pub fn emote_drops_on(&self) -> bool {
        self.live_notifications.enabled && self.live_notifications.show_emote_drop_notifications
    }

    /// The Emote drops stamp: `now_ms` when alerts go from off to on, against
    /// the settings held before. The same writers and lock as
    /// `stamp_pin_mentions`. Answers whether it stamped.
    pub fn stamp_emote_drops(&mut self, prior_on: bool, now_ms: i64) -> bool {
        if self.emote_drops_on() && !prior_on {
            self.emote_drops_enabled_at_ms = Some(now_ms);
            return true;
        }
        false
    }

    /// The load fill for the Emote drops stamp: alerts on with no stamp (a
    /// first run, or a file from before the stamp) is stamped with now, once.
    pub fn fill_emote_drops_stamp(&mut self, now_ms: i64) -> bool {
        if self.emote_drops_on() && self.emote_drops_enabled_at_ms.is_none() {
            self.emote_drops_enabled_at_ms = Some(now_ms);
            return true;
        }
        false
    }

    pub fn badge_ending_soon_tiers(&self) -> (bool, bool) {
        let on = self.live_notifications.enabled
            && self.live_notifications.show_badge_ending_soon_notifications;
        if !on {
            return (false, false);
        }
        let timing = crate::services::badge_reminders::ReminderTiming::from_setting(
            &self.live_notifications.badge_ending_soon_timing,
        );
        (timing.includes_24h(), timing.includes_2h())
    }

    pub fn stamp_badge_ending_soon(&mut self, prior: (bool, bool), now_ms: i64) -> bool {
        let cur = self.badge_ending_soon_tiers();
        let mut changed = false;
        if cur.0 && (!prior.0 || self.badge_ending_soon_24h_enabled_at_ms.is_none()) {
            self.badge_ending_soon_24h_enabled_at_ms = Some(now_ms);
            changed = true;
        }
        if cur.1 && (!prior.1 || self.badge_ending_soon_2h_enabled_at_ms.is_none()) {
            self.badge_ending_soon_2h_enabled_at_ms = Some(now_ms);
            changed = true;
        }
        changed
    }

    pub fn fill_badge_ending_soon_stamps(&mut self, now_ms: i64) -> bool {
        let cur = self.badge_ending_soon_tiers();
        let mut changed = false;
        if cur.0 && self.badge_ending_soon_24h_enabled_at_ms.is_none() {
            self.badge_ending_soon_24h_enabled_at_ms = Some(now_ms);
            changed = true;
        }
        if cur.1 && self.badge_ending_soon_2h_enabled_at_ms.is_none() {
            self.badge_ending_soon_2h_enabled_at_ms = Some(now_ms);
            changed = true;
        }
        changed
    }

    /// The load fill: a file with Pin mentions on and no stamp (written
    /// before the stamp existed, or rebuilt from a backup) is stamped with
    /// now, once. Answers whether it filled.
    pub fn fill_pin_mentions_stamp(&mut self, now_ms: i64) -> bool {
        if self.chat_design.pin_mentions && self.pin_mentions_enabled_at_ms.is_none() {
            self.pin_mentions_enabled_at_ms = Some(now_ms);
            return true;
        }
        false
    }

    /// One-time move of an existing install onto the first-run chat look,
    /// setting by setting: a setting still at the value it shipped with was
    /// never changed (as far as a settings file can tell), so it takes the new
    /// default; anything the viewer picked stays. Runs once per install, so a
    /// viewer who sets the old value back afterwards keeps it.
    pub fn adopt_first_run_look_once(&mut self) {
        if self.first_run_look_adopted {
            return;
        }
        let new = ChatDesignSettings::first_run();
        let d = &mut self.chat_design;
        if d.font_size == 14 {
            d.font_size = new.font_size;
        }
        if d.message_spacing == 8 {
            d.message_spacing = new.message_spacing;
        }
        if d.message_entrance == "none" {
            d.message_entrance = new.message_entrance;
        }
        if d.deleted_message_style == "strikethrough" {
            d.deleted_message_style = new.deleted_message_style;
        }
        if !self.chat_blend.enabled {
            self.chat_blend.enabled = ChatBlendSettings::first_run().enabled;
        }
        self.first_run_look_adopted = true;
    }

    /// Moves an install off the removed drag-to-tiles moderation.
    /// `mod_action_style` used to hold the hover buttons and the tiles
    /// together ("both" = buttons and tiles, "drag" = tiles only); it now
    /// holds only the hover buttons. A viewer whose message edge was Tiles
    /// (the slider and the line buttons both off) gets the slider, so a
    /// moderator never loses the gesture. Once no "both" or "drag" is left
    /// there is nothing to move, so this runs once in effect.
    pub fn retire_mod_tiles(&mut self) {
        let d = &mut self.chat_design;
        let hover = match d.mod_action_style.as_str() {
            "both" => "buttons",
            "drag" => "none",
            _ => return,
        };
        if !d.mod_slider && !d.mod_line_buttons {
            d.mod_slider = true;
        }
        d.mod_action_style = hover.to_string();
    }

    /// One-time flip of the low-latency engine to on for installs written before
    /// it became the default (see `low_latency_engine_defaulted`).
    pub fn enable_low_latency_engine_once(&mut self) {
        if !self.video_player.low_latency_engine_defaulted {
            self.video_player.experimental_low_latency = true;
            self.video_player.low_latency_engine_defaulted = true;
        }
    }

    /// One-time clearing of a poll or prediction saved as opening by itself (see
    /// `vote_cards_adopted`), so both follow the shell's own default.
    pub fn adopt_vote_cards_once(&mut self) {
        if self.vote_cards_adopted {
            return;
        }
        for saved in [&mut self.chat_design.polls_start_collapsed, &mut self.chat_design.predictions_start_collapsed] {
            *saved = saved.filter(|collapsed| *collapsed);
        }
        self.vote_cards_adopted = true;
    }

    /// One-time move of saved MultiNook tiles from the old fixed 50% to the
    /// player's Start volume. Every tile opened before Start volume applied
    /// to the grid was saved at exactly 0.5, a value nobody chose.
    pub fn adopt_multi_nook_start_volume_once(&mut self) {
        if self.multi_nook_start_volume_adopted {
            return;
        }
        let start = self.video_player.volume;
        let start = if start.is_finite() { start.clamp(0.0, 1.0) } else { 1.0 };
        for slot in &mut self.multi_nook_slots {
            if slot.volume == 0.5 {
                slot.volume = start;
            }
        }
        self.multi_nook_start_volume_adopted = true;
    }

    /// One-time reset of the global combined-chat platform switches, for
    /// installs written while the chat header's marks still wrote them. Almost
    /// every `false` there came from a header click aimed at one streamer, and
    /// it silently kept that platform out of every feed and every suggestion.
    /// The Settings switches stay the global control from here on.
    /// One-time move of an existing install from "Badges before +N" 3 (the
    /// old default) to Show all, the default since. Other limits were chosen
    /// and stay. Runs once, so choosing 3 again afterwards sticks.
    pub fn move_badge_fold_to_show_all_once(&mut self) {
        let design = &mut self.chat_design;
        if !design.badge_fold_show_all_adopted {
            if design.badge_fold_limit == 3 {
                design.badge_fold_limit = 0;
            }
            design.badge_fold_show_all_adopted = true;
        }
    }

    /// One-time move of an existing install from the room-mode chip (the old
    /// default) to the prompt, which says nothing unless a mode holds you back.
    /// Runs once, so choosing the chip again afterwards sticks.
    pub fn move_room_modes_to_prompt_once(&mut self) {
        let input = &mut self.chat_input;
        if !input.room_modes_prompt_adopted {
            if input.room_modes_style == "chip" {
                input.room_modes_style = "prompt".into();
            }
            input.room_modes_prompt_adopted = true;
        }
    }

    pub fn scope_blend_header_marks_once(&mut self) {
        if !self.chat_blend.header_marks_scoped {
            self.chat_blend.platforms.clear();
            self.chat_blend.header_marks_scoped = true;
        }
    }

    /// Moves the retired second OLED theme onto OLED. It was a fixed-orange
    /// variant of the now-unified OLED theme, so a viewer with no accent of
    /// their own keeps the orange and their look is unchanged. Runs on load, so
    /// every shell gets it; returns whether anything changed.
    pub fn retire_oled_v2(&mut self) -> bool {
        if self.theme != "prince0fdubai-oled-v2" {
            return false;
        }
        self.theme = crate::services::theme_palette::OLED_THEME_ID.to_string();
        let has_accent = self
            .extra
            .get("oled_accent")
            .and_then(|v| v.as_str())
            .is_some_and(|a| !a.is_empty());
        if !has_accent {
            self.extra.insert("oled_accent".into(), serde_json::json!("#ff9933"));
        }
        true
    }

    pub fn retire_legacy_live_edge_gap(&mut self) {
        if self.video_player.ll_target_latency == Some(LEGACY_LIVE_EDGE_GAP_DEFAULT) {
            self.video_player.ll_target_latency = None;
        }
    }

    /// Lifts each custom theme's muted text to the contrast floor in the saved
    /// value itself, so every window that builds a palette from settings paints
    /// the lifted color. Runs on load and on every save; returns whether
    /// anything changed.
    pub fn lift_custom_theme_muted(&mut self) -> bool {
        self.extra
            .get_mut("custom_themes")
            .is_some_and(crate::services::theme_palette::lift_custom_themes)
    }

    /// Rewrites hidden chat event keys an older iPhone build saved in its own
    /// spelling (`twitch:subscriptions`, `kick:follows`) into the keys every
    /// shell matches rows by (`twitch:subscription`, `kick:follow`), so a kind
    /// someone turned off stays off on every device. Runs on load, on every
    /// save and on import; returns whether anything changed.
    pub fn map_legacy_event_keys(&mut self) -> bool {
        let Some(list) = self
            .extra
            .get_mut("chat_events")
            .and_then(|e| e.get_mut("hidden_provider_events"))
            .and_then(|l| l.as_array_mut())
        else {
            return false;
        };
        let mut changed = false;
        let mut next: Vec<serde_json::Value> = Vec::with_capacity(list.len());
        for item in list.iter() {
            let mapped = item.as_str().and_then(legacy_event_key).map(serde_json::Value::from);
            changed |= mapped.is_some();
            let value = mapped.unwrap_or_else(|| item.clone());
            if next.contains(&value) {
                changed = true;
            } else {
                next.push(value);
            }
        }
        if changed {
            *list = next;
        }
        changed
    }
}

/// The settings key for a hidden chat event an older iPhone build wrote, or
/// None when `key` is already current.
fn legacy_event_key(key: &str) -> Option<&'static str> {
    Some(match key {
        "twitch:subscriptions" => "twitch:subscription",
        "twitch:gifts" => "twitch:gift",
        "twitch:bits" => "twitch:cheer",
        "twitch:raids" => "twitch:raid",
        "twitch:milestones" => "twitch:milestone",
        "twitch:channel_points" => "twitch:redemption",
        "twitch:announcements" => "twitch:announcement",
        "kick:subscriptions" => "kick:subscription",
        "kick:gifts" => "kick:gift",
        "kick:follows" => "kick:follow",
        "kick:raids" => "kick:raid",
        _ => return None,
    })
}

#[cfg(test)]
mod backup_persistence_tests {
    use super::*;

    #[test]
    fn the_retired_oled_theme_becomes_oled_with_its_orange() {
        let mut old = Settings::default();
        old.theme = "prince0fdubai-oled-v2".into();
        assert!(old.retire_oled_v2());
        assert_eq!(old.theme, crate::services::theme_palette::OLED_THEME_ID);
        assert_eq!(old.extra.get("oled_accent").and_then(|v| v.as_str()), Some("#ff9933"));
        // An accent the viewer picked stays, and a second pass changes nothing.
        let mut picked = Settings::default();
        picked.theme = "prince0fdubai-oled-v2".into();
        picked.extra.insert("oled_accent".into(), serde_json::json!("#00e0ff"));
        assert!(picked.retire_oled_v2());
        assert_eq!(picked.extra.get("oled_accent").and_then(|v| v.as_str()), Some("#00e0ff"));
        assert!(!picked.retire_oled_v2());
        assert!(!Settings::default().retire_oled_v2());
    }

    #[test]
    fn legacy_iphone_event_keys_become_the_shared_ones() {
        let mut s = Settings::default();
        s.extra.insert(
            "chat_events".into(),
            serde_json::json!({ "hidden_provider_events": [
                "twitch:subscriptions", "twitch:bits", "twitch:subscription", "kick:follows", "youtube:cheer", 7
            ] }),
        );
        assert!(s.map_legacy_event_keys());
        assert_eq!(
            s.extra["chat_events"]["hidden_provider_events"],
            serde_json::json!(["twitch:subscription", "twitch:cheer", "kick:follow", "youtube:cheer", 7])
        );
        // Current keys are left alone, and a second pass changes nothing.
        assert!(!s.map_legacy_event_keys());
        assert!(!Settings::default().map_legacy_event_keys());
    }

    #[test]
    fn header_marks_reset_the_global_platform_switches_once() {
        let mut old = Settings::default();
        old.chat_blend.header_marks_scoped = false;
        old.chat_blend.platforms.insert("kick".into(), false);
        old.scope_blend_header_marks_once();
        assert!(old.chat_blend.platforms.is_empty());
        // A switch turned off in Settings afterwards survives the next load.
        old.chat_blend.platforms.insert("youtube".into(), false);
        old.scope_blend_header_marks_once();
        assert_eq!(old.chat_blend.platforms.get("youtube"), Some(&false));
    }

    #[test]
    fn the_engine_turns_on_once_and_a_later_off_stays_off() {
        // An install from before the default flipped: off, never defaulted.
        let mut old = Settings::default();
        old.video_player.experimental_low_latency = false;
        old.video_player.low_latency_engine_defaulted = false;
        old.enable_low_latency_engine_once();
        assert!(old.video_player.experimental_low_latency);
        assert!(old.video_player.low_latency_engine_defaulted);
        // The viewer turns it off afterwards: the next load leaves it alone.
        old.video_player.experimental_low_latency = false;
        old.enable_low_latency_engine_once();
        assert!(!old.video_player.experimental_low_latency);
        // A file without either field parses to on.
        let mut json = serde_json::to_value(Settings::default()).expect("serialize");
        let vp = json["video_player"].as_object_mut().expect("video_player object");
        vp.remove("experimental_low_latency");
        vp.remove("low_latency_engine_defaulted");
        let mut parsed: Settings = serde_json::from_value(json).expect("parse");
        parsed.enable_low_latency_engine_once();
        assert!(parsed.video_player.experimental_low_latency);
    }

    #[test]
    fn a_saved_open_vote_card_is_cleared_once_and_a_later_choice_stays() {
        assert!(Settings::default().vote_cards_adopted);

        let mut value = serde_json::to_value(Settings::default()).expect("serialize");
        value.as_object_mut().expect("settings is an object").remove("vote_cards_adopted");
        value["chat_design"]["polls_start_collapsed"] = serde_json::json!(false);
        value["chat_design"]["predictions_start_collapsed"] = serde_json::json!(true);
        let mut old: Settings = serde_json::from_value(value).expect("parse");
        assert!(!old.vote_cards_adopted);
        old.adopt_vote_cards_once();
        assert_eq!(old.chat_design.polls_start_collapsed, None);
        assert_eq!(old.chat_design.predictions_start_collapsed, Some(true));
        assert!(old.vote_cards_adopted);

        old.chat_design.polls_start_collapsed = Some(false);
        old.adopt_vote_cards_once();
        assert_eq!(old.chat_design.polls_start_collapsed, Some(false));
    }

    #[test]
    fn saved_tiles_at_the_old_half_volume_adopt_start_volume_once() {
        assert!(Settings::default().multi_nook_start_volume_adopted);

        // A file from before the flag: two tiles, one at the old fixed 50%.
        let mut value = serde_json::to_value(Settings::default()).expect("serialize");
        let obj = value.as_object_mut().expect("settings is an object");
        obj.remove("multi_nook_start_volume_adopted");
        obj.insert(
            "multi_nook_slots".into(),
            serde_json::json!([
                { "id": "cell-1", "channelLogin": "a", "volume": 0.5, "muted": false, "isFocused": true },
                { "id": "cell-2", "channelLogin": "b", "volume": 0.4, "muted": true, "isFocused": false }
            ]),
        );
        let mut old: Settings = serde_json::from_value(value).expect("parse");
        assert!(!old.multi_nook_start_volume_adopted);
        old.video_player.volume = 0.09;
        old.adopt_multi_nook_start_volume_once();
        assert_eq!(old.multi_nook_slots[0].volume, 0.09);
        assert_eq!(old.multi_nook_slots[1].volume, 0.4);
        assert!(old.multi_nook_start_volume_adopted);

        // A tile set to 50% afterwards stays at 50% on the next load.
        old.multi_nook_slots[1].volume = 0.5;
        old.video_player.volume = 0.3;
        old.adopt_multi_nook_start_volume_once();
        assert_eq!(old.multi_nook_slots[0].volume, 0.09);
        assert_eq!(old.multi_nook_slots[1].volume, 0.5);

        // An unusable Start volume never lands on a tile as-is.
        let mut bad = old.clone();
        bad.multi_nook_start_volume_adopted = false;
        bad.multi_nook_slots[0].volume = 0.5;
        bad.video_player.volume = f32::NAN;
        bad.adopt_multi_nook_start_volume_once();
        assert_eq!(bad.multi_nook_slots[0].volume, 1.0);
        let mut loud = old.clone();
        loud.multi_nook_start_volume_adopted = false;
        loud.multi_nook_slots[0].volume = 0.5;
        loud.video_player.volume = 1.7;
        loud.adopt_multi_nook_start_volume_once();
        assert_eq!(loud.multi_nook_slots[0].volume, 1.0);
    }

    #[test]
    fn hide_title_bar_while_watching_persists_and_defaults_off() {
        assert!(!Settings::default().video_player.hide_title_bar_while_watching);

        let mut on = Settings::default();
        on.video_player.hide_title_bar_while_watching = true;
        let json = serde_json::to_string(&on).expect("serialize");
        let back: Settings = serde_json::from_str(&json).expect("parse");
        assert!(back.video_player.hide_title_bar_while_watching);

        // A file written before the field existed parses to off.
        let mut old = serde_json::to_value(Settings::default()).expect("serialize");
        old["video_player"]
            .as_object_mut()
            .expect("video_player object")
            .remove("hide_title_bar_while_watching");
        let parsed: Settings = serde_json::from_value(old).expect("settings without the field parse");
        assert!(!parsed.video_player.hide_title_bar_while_watching);
    }

    #[test]
    fn gif_scale_persists_defaults_to_one_and_stays_in_range() {
        assert_eq!(Settings::default().chat_design.gif_scale, 1.0);

        let mut big = Settings::default();
        big.chat_design.gif_scale = 1.75;
        let json = serde_json::to_string(&big).expect("serialize");
        let back: Settings = serde_json::from_str(&json).expect("parse");
        assert_eq!(back.chat_design.gif_scale, 1.75);

        // `None` drops the key, as a file written before the field existed.
        let parse_with = |value: Option<serde_json::Value>| -> f64 {
            let mut file = serde_json::to_value(Settings::default()).expect("serialize");
            let cd = file["chat_design"].as_object_mut().expect("chat_design object");
            match value {
                Some(v) => cd.insert("gif_scale".into(), v),
                None => cd.remove("gif_scale"),
            };
            let parsed: Settings = serde_json::from_value(file).expect("settings parse");
            parsed.chat_design.gif_scale
        };
        assert_eq!(parse_with(None), 1.0);
        // Out of range is held to the slider's ends, never a broken row.
        assert_eq!(parse_with(Some(serde_json::json!(9.0))), GIF_SCALE_MAX);
        assert_eq!(parse_with(Some(serde_json::json!(0.1))), GIF_SCALE_MIN);
        assert_eq!(parse_with(Some(serde_json::json!(0.75))), 0.75);
        // A stray null takes the default instead of failing the whole load.
        assert_eq!(parse_with(Some(serde_json::Value::Null)), 1.0);
    }

    #[test]
    fn badge_order_defaults_to_empty_and_drops_non_strings() {
        assert!(Settings::default().chat_design.badge_order.is_empty());
        let parse_with = |value: Option<serde_json::Value>| -> Vec<String> {
            let mut file = serde_json::to_value(Settings::default()).expect("serialize");
            let cd = file["chat_design"].as_object_mut().expect("chat_design object");
            match value {
                Some(v) => cd.insert("badge_order".into(), v),
                None => cd.remove("badge_order"),
            };
            let parsed: Settings = serde_json::from_value(file).expect("settings parse");
            parsed.chat_design.badge_order
        };
        assert!(parse_with(None).is_empty(), "a file written before the field");
        assert_eq!(
            parse_with(Some(serde_json::json!(["7tv", 3, null, "platform", { "a": 1 }]))),
            vec!["7tv", "platform"],
            "non-strings are dropped, the rest kept in order"
        );
        assert!(parse_with(Some(serde_json::Value::Null)).is_empty(), "null never fails the load");
        assert!(parse_with(Some(serde_json::json!("7tv"))).is_empty(), "a string never fails the load");
        assert!(parse_with(Some(serde_json::json!({ "order": ["7tv"] }))).is_empty(), "an object never fails the load");
        // The stored list round-trips as written; readers resolve it.
        let mut s = Settings::default();
        s.chat_design.badge_order = vec!["streamnook".into(), "7tv".into()];
        let back: Settings = serde_json::from_str(&serde_json::to_string(&s).unwrap()).unwrap();
        assert_eq!(back.chat_design.badge_order, vec!["streamnook", "7tv"]);
    }

    #[test]
    fn legacy_default_gap_becomes_automatic_but_a_chosen_gap_survives() {
        let mut s = Settings::default();
        s.video_player.ll_target_latency = Some(6.0);
        s.retire_legacy_live_edge_gap();
        assert_eq!(s.video_player.ll_target_latency, None);

        let mut chosen = Settings::default();
        chosen.video_player.ll_target_latency = Some(3.2);
        chosen.retire_legacy_live_edge_gap();
        assert_eq!(chosen.video_player.ll_target_latency, Some(3.2));

        // A file written before the field existed at all parses to automatic.
        let mut json = serde_json::to_value(Settings::default()).expect("serialize");
        json["video_player"].as_object_mut().expect("video_player object").remove("ll_target_latency");
        let parsed: Settings = serde_json::from_value(json).expect("settings without the field parse");
        assert_eq!(parsed.video_player.ll_target_latency, None);
    }

    /// A settings.json from before `glass_blur` existed lands on the default,
    /// which is on for every platform (the frontend's DEFAULT_GLASS_BLUR agrees).
    #[test]
    fn glass_blur_defaults_on_when_absent() {
        let mut value = serde_json::to_value(Settings::default()).expect("serialize");
        value
            .as_object_mut()
            .expect("settings object")
            .remove("glass_blur");
        let parsed: Settings = serde_json::from_value(value).expect("parse without the field");
        assert!(parsed.glass_blur);
        assert!(Settings::default().glass_blur);
    }

    /// The viewer's choice survives the round-trip at the top level, not in `extra`.
    #[test]
    fn glass_blur_round_trips() {
        let mut s = Settings::default();
        s.glass_blur = !s.glass_blur;
        let value = serde_json::to_value(&s).expect("serialize");
        assert_eq!(value.get("glass_blur").and_then(|v| v.as_bool()), Some(s.glass_blur));
        let back: Settings = serde_json::from_value(value).expect("deserialize");
        assert_eq!(back.glass_blur, s.glass_blur);
        assert!(!back.extra.contains_key("glass_blur"));
    }

    /// A modeled top-level preference must survive the save/load round-trip, and
    /// must NOT be swallowed by the flattened `extra` map on the way back.
    #[test]
    fn youtube_chat_view_round_trips() {
        let mut s = Settings::default();
        assert_eq!(s.youtube_chat_view, YouTubeChatView::Live, "firehose is the default");

        s.youtube_chat_view = YouTubeChatView::Top;
        let value = serde_json::to_value(&s).expect("serialize");
        assert_eq!(
            value.get("youtube_chat_view").and_then(|v| v.as_str()),
            Some("top"),
            "kebab-case on the wire, matching the TS YouTubeChatView union",
        );
        assert!(
            value.get("extra").is_none(),
            "modeled fields serialize at the top level",
        );

        let back: Settings = serde_json::from_value(value).expect("deserialize");
        assert_eq!(back.youtube_chat_view, YouTubeChatView::Top);
        assert!(!back.extra.contains_key("youtube_chat_view"));
    }

    /// A settings.json written before this setting existed must load, and land on
    /// the default rather than failing the whole parse.
    #[test]
    fn youtube_chat_view_defaults_when_absent() {
        let mut value = serde_json::to_value(Settings::default()).expect("serialize");
        value
            .as_object_mut()
            .expect("object")
            .remove("youtube_chat_view");
        let loaded: Settings = serde_json::from_value(value).expect("older settings still load");
        assert_eq!(loaded.youtube_chat_view, YouTubeChatView::Live);
    }

    fn a_group(members: &[(&str, &str)]) -> ChannelLinkGroup {
        ChannelLinkGroup {
            id: "g1".into(),
            members: members
                .iter()
                .map(|(provider, channel)| LinkMember {
                    provider: (*provider).into(),
                    channel: (*channel).into(),
                    display_name: None,
                    avatar: None,
                })
                .collect(),
            dismissed: vec![],
            hidden: vec![],
            chat_from: None,
        }
    }

    /// A save carrying the frontend's (empty) view of a backend-owned field must
    /// not erase it. Every one of these is `#[serde(default)]`, so an omitted key
    /// arrives as an empty list rather than as "leave this alone" — which is what
    /// makes losing a user's entire follow or link list a one-line mistake.
    #[test]
    fn a_frontend_save_cannot_wipe_backend_owned_fields() {
        let mut authoritative = Settings::default();
        authoritative.channel_links = vec![a_group(&[("twitch", "xqc"), ("kick", "xqc")])];
        authoritative.provider_follows = vec![ProviderFollow {
            provider: "kick".into(),
            channel: "xqc".into(),
            display_name: None,
            user_id: None,
            added_at: String::new(),
            subscribed: false,
            avatar: None,
            imported: false,
        }];

        // What a frontend save looks like: it never knew about either list.
        let mut incoming = Settings::default();
        assert!(incoming.channel_links.is_empty());
        incoming.adopt_backend_owned(&authoritative);

        assert_eq!(incoming.channel_links.len(), 1, "the link survived the save");
        assert_eq!(incoming.provider_follows.len(), 1, "the follow survived too");
    }

    #[test]
    fn a_save_cannot_write_the_favorite_lists() {
        let mut authoritative = Settings::default();
        authoritative.favorite_streamers = vec!["1".into()];
        authoritative.favorite_channels = vec![FavoriteChannel {
            id: "1".into(),
            provider: "twitch".into(),
            channel: "one".into(),
            display_name: None,
            avatar: None,
            added_at: String::new(),
        }];
        let mut incoming = Settings::default();
        incoming.favorite_streamers = vec!["2".into()];
        incoming.adopt_backend_owned(&authoritative);
        assert_eq!(incoming.favorite_streamers, vec!["1"]);
        assert_eq!(incoming.favorite_channels.len(), 1);
    }

    /// YouTube channel ids are case-SENSITIVE, and the link member is handed
    /// straight to acquireChannel rather than rebuilt from a (lowercased) slice
    /// key. A settings round trip that folded the case would point chat at a
    /// channel that does not exist, with no error.
    #[test]
    fn a_youtube_link_member_keeps_its_case() {
        let mut s = Settings::default();
        s.channel_links = vec![a_group(&[("youtube", "UCxvT6Dy8OjXlpLFhCAyPWlQ")])];

        let value = serde_json::to_value(&s).expect("serialize");
        assert!(value.get("extra").is_none(), "modeled fields stay top level");
        assert!(
            value.get("channel_links").is_some(),
            "channel_links must be a typed field, never swallowed by the catch-all",
        );

        let back: Settings = serde_json::from_value(value).expect("deserialize");
        assert_eq!(back.channel_links[0].members[0].channel, "UCxvT6Dy8OjXlpLFhCAyPWlQ");
        assert!(!back.extra.contains_key("channel_links"));
    }

    /// A fresh install starts with blend on, and a settings file written
    /// before it existed loads with it off rather than failing the parse or
    /// switching it on under its owner.
    #[test]
    fn chat_blend_is_on_for_a_fresh_install_and_off_for_an_older_file() {
        assert!(Settings::default().chat_blend.enabled, "on for a fresh install");
        assert!(Settings::default().chat_blend.suggest_links);

        let mut value = serde_json::to_value(Settings::default()).expect("serialize");
        let obj = value.as_object_mut().expect("object");
        obj.remove("chat_blend");
        obj.remove("channel_links");
        let parsed: Settings = serde_json::from_value(value).expect("an older file still parses");
        assert!(!parsed.chat_blend.enabled);
        assert!(parsed.channel_links.is_empty());
    }

    /// An existing install written before the first-run look: every setting
    /// still at its shipped value takes the new one, anything chosen stays,
    /// and it happens once.
    #[test]
    fn an_existing_install_adopts_the_first_run_look_only_where_untouched() {
        let mut value = serde_json::to_value(Settings::default()).expect("serialize");
        let obj = value.as_object_mut().expect("object");
        obj.remove("first_run_look_adopted");
        obj.insert("chat_design".into(), serde_json::to_value(ChatDesignSettings::default()).unwrap());
        obj.insert("chat_blend".into(), serde_json::to_value(ChatBlendSettings::default()).unwrap());
        let mut old: Settings = serde_json::from_value(value).expect("parses");
        assert!(!old.first_run_look_adopted);
        // Two choices the viewer made.
        old.chat_design.message_spacing = 4;
        old.chat_design.deleted_message_style = "hidden".into();

        old.adopt_first_run_look_once();
        let fresh = ChatDesignSettings::first_run();
        assert!(old.first_run_look_adopted);
        assert!(old.chat_blend.enabled);
        assert_eq!(old.chat_design.font_size, fresh.font_size);
        assert_eq!(old.chat_design.message_entrance, "slide");
        assert_eq!(old.chat_design.message_spacing, 4, "a chosen spacing stays");
        assert_eq!(old.chat_design.deleted_message_style, "hidden", "a chosen style stays");

        // Setting the old look back afterwards sticks across loads.
        old.chat_design.font_size = 14;
        old.chat_blend.enabled = false;
        old.adopt_first_run_look_once();
        assert_eq!(old.chat_design.font_size, 14);
        assert!(!old.chat_blend.enabled);

        // A frontend save cannot clear the flag and re-run it.
        let mut incoming = old.clone();
        incoming.first_run_look_adopted = false;
        incoming.adopt_backend_owned(&old);
        assert!(incoming.first_run_look_adopted);
    }

    /// Tiles were removed: a message edge on Tiles moves to the slider, and
    /// the hover buttons keep whatever they were.
    #[test]
    fn tiles_move_to_the_slider() {
        let with = |style: &str, slider: bool, line: bool| {
            let mut s = Settings::default();
            s.chat_design.mod_action_style = style.into();
            s.chat_design.mod_slider = slider;
            s.chat_design.mod_line_buttons = line;
            s.retire_mod_tiles();
            (s.chat_design.mod_action_style, s.chat_design.mod_slider, s.chat_design.mod_line_buttons)
        };
        // Tiles at the edge, with and without the hover buttons.
        assert_eq!(with("both", false, false), ("buttons".into(), true, false));
        assert_eq!(with("drag", false, false), ("none".into(), true, false));
        // Slider or line buttons at the edge: the tiles never showed.
        assert_eq!(with("both", true, false), ("buttons".into(), true, false));
        assert_eq!(with("drag", false, true), ("none".into(), false, true));
        // Already moved, or never had tiles: nothing changes, so it runs once.
        assert_eq!(with("buttons", false, false), ("buttons".into(), false, false));
        assert_eq!(with("none", false, true), ("none".into(), false, true));
    }

    /// A file written while the tiles existed still loads: the removed keys
    /// are dropped and the legacy values move.
    #[test]
    fn a_settings_file_with_tile_keys_loads() {
        let mut value = serde_json::to_value(Settings::default()).expect("serialize");
        let cd = value["chat_design"].as_object_mut().expect("chat_design");
        cd.insert("mod_action_style".into(), "both".into());
        cd.insert("mod_slider".into(), false.into());
        cd.insert("drag_moderation_enabled".into(), true.into());
        cd.insert("mod_drag_layout".into(), "bar".into());
        cd.insert("mod_drag_cursor".into(), "edge".into());
        cd.insert("mod_pin_style".into(), "inline".into());
        cd.insert("mod_bucket_timeout".into(), 3600.into());
        let mut parsed: Settings = serde_json::from_value(value).expect("parses");
        parsed.retire_mod_tiles();
        assert_eq!(parsed.chat_design.mod_action_style, "buttons");
        assert!(parsed.chat_design.mod_slider);
        let saved = serde_json::to_value(&parsed).expect("serialize");
        for gone in ["mod_drag_layout", "mod_drag_cursor", "mod_pin_style", "mod_bucket_timeout", "drag_moderation_enabled"] {
            assert!(saved["chat_design"].get(gone).is_none(), "{gone} is not saved again");
        }
    }

    /// The first-run chat look reaches only a fresh install. A file that
    /// predates a field (or the whole block) keeps the look it always had.
    #[test]
    fn a_fresh_install_keeps_audio_and_old_files_keep_pip() {
        assert_eq!(Settings::default().video_player.background_mode, "audio");
        assert_eq!(default_background_mode(), "pip");
    }

    /// SN-283: the picture-in-picture switch is on for a fresh install and for
    /// a file that predates it, and an off survives a save.
    #[test]
    fn pip_on_leave_defaults_on_and_round_trips() {
        assert!(Settings::default().video_player.pip_on_leave);
        let mut v = serde_json::to_value(VideoPlayerSettings::default()).expect("serialize");
        v.as_object_mut().unwrap().remove("pip_on_leave");
        let old: VideoPlayerSettings = serde_json::from_value(v).expect("parse");
        assert!(old.pip_on_leave);
        let mut value = serde_json::to_value(Settings::default()).expect("serialize");
        value["video_player"]["pip_on_leave"] = serde_json::Value::Bool(false);
        let parsed: Settings = serde_json::from_value(value).expect("parse");
        assert!(!parsed.video_player.pip_on_leave);
        let saved = serde_json::to_value(&parsed).expect("serialize");
        assert_eq!(saved["video_player"]["pip_on_leave"], serde_json::Value::Bool(false));
    }

    #[test]
    fn zoom_to_fill_defaults_off_and_round_trips() {
        assert!(!Settings::default().video_player.zoom_to_fill);
        let mut value = serde_json::to_value(Settings::default()).expect("serialize");
        value["video_player"]["zoom_to_fill"] = serde_json::Value::Bool(true);
        let parsed: Settings = serde_json::from_value(value).expect("parse");
        assert!(parsed.video_player.zoom_to_fill);
        let saved = serde_json::to_value(&parsed).expect("serialize");
        assert_eq!(saved["video_player"]["zoom_to_fill"], serde_json::Value::Bool(true));
    }

    #[test]
    fn flip_video_horizontal_defaults_off_and_round_trips() {
        assert!(!Settings::default().video_player.flip_video_horizontal);
        let mut value = serde_json::to_value(Settings::default()).expect("serialize");
        value["video_player"]["flip_video_horizontal"] = serde_json::Value::Bool(true);
        let parsed: Settings = serde_json::from_value(value).expect("parse");
        assert!(parsed.video_player.flip_video_horizontal);
        let saved = serde_json::to_value(&parsed).expect("serialize");
        assert_eq!(saved["video_player"]["flip_video_horizontal"], serde_json::Value::Bool(true));
    }

    #[test]
    fn always_show_stream_info_defaults_off_and_round_trips() {
        assert!(!Settings::default().video_player.always_show_stream_info);
        let mut value = serde_json::to_value(Settings::default()).expect("serialize");
        value["video_player"]["always_show_stream_info"] = serde_json::Value::Bool(true);
        let parsed: Settings = serde_json::from_value(value).expect("parse");
        assert!(parsed.video_player.always_show_stream_info);
        let saved = serde_json::to_value(&parsed).expect("serialize");
        assert_eq!(saved["video_player"]["always_show_stream_info"], serde_json::Value::Bool(true));
    }

    #[test]
    fn animate_leaderboard_defaults_on_and_round_trips() {
        assert!(Settings::default().animate_leaderboard);
        let mut value = serde_json::to_value(Settings::default()).expect("serialize");
        value["animate_leaderboard"] = serde_json::Value::Bool(false);
        let parsed: Settings = serde_json::from_value(value).expect("parse");
        assert!(!parsed.animate_leaderboard);
        let saved = serde_json::to_value(&parsed).expect("serialize");
        assert_eq!(saved["animate_leaderboard"], serde_json::Value::Bool(false));
    }

    #[test]
    fn vertical_view_defaults_off_round_trips_and_survives_a_stale_save() {
        assert!(!Settings::default().video_player.vertical_view);
        let mut value = serde_json::to_value(Settings::default()).expect("serialize");
        value["video_player"]["vertical_view"] = serde_json::Value::Bool(true);
        let parsed: Settings = serde_json::from_value(value).expect("parse");
        assert!(parsed.video_player.vertical_view);
        let saved = serde_json::to_value(&parsed).expect("serialize");
        assert_eq!(saved["video_player"]["vertical_view"], serde_json::Value::Bool(true));
        // An older file without the key loads with it off.
        let mut older = serde_json::to_value(Settings::default()).expect("serialize");
        older["video_player"].as_object_mut().unwrap().remove("vertical_view");
        let older: Settings = serde_json::from_value(older).expect("an older file parses");
        assert!(!older.video_player.vertical_view);
        // A window's stale group never writes it back.
        let mut incoming = Settings::default();
        incoming.adopt_backend_owned(&parsed);
        assert!(incoming.video_player.vertical_view);
    }

    #[test]
    fn pin_mentions_settings_round_trip_with_until_closed_and_the_ten_default() {
        let d = Settings::default().chat_design;
        assert!(!d.pin_mentions);
        assert_eq!((d.pin_mentions_minutes, d.pin_mentions_max), (1, 10));
        // 0 = "Until I close them" survives a save and a load.
        let mut value = serde_json::to_value(Settings::default()).expect("serialize");
        value["chat_design"]["pin_mentions_minutes"] = serde_json::json!(0);
        value["chat_design"]["pin_mentions_max"] = serde_json::json!(25);
        let parsed: Settings = serde_json::from_value(value).expect("parse");
        assert_eq!((parsed.chat_design.pin_mentions_minutes, parsed.chat_design.pin_mentions_max), (0, 25));
        let saved = serde_json::to_value(&parsed).expect("serialize");
        assert_eq!(saved["chat_design"]["pin_mentions_minutes"], serde_json::json!(0));
        assert_eq!(saved["chat_design"]["pin_mentions_max"], serde_json::json!(25));
        // A file from before the maximum existed reads 10, never the serde 0.
        let mut older = serde_json::to_value(Settings::default()).expect("serialize");
        older["chat_design"].as_object_mut().unwrap().remove("pin_mentions_max");
        older["chat_design"].as_object_mut().unwrap().remove("pin_mentions_minutes");
        let older: Settings = serde_json::from_value(older).expect("an older file parses");
        assert_eq!((older.chat_design.pin_mentions_minutes, older.chat_design.pin_mentions_max), (1, 10));
    }

    #[test]
    fn the_pin_stamp_is_set_on_off_to_on_only_and_a_window_never_carries_it() {
        let mut s = Settings::default();
        assert!(s.pin_mentions_enabled_at_ms.is_none(), "never turned on: nothing pins");
        assert!(!s.stamp_pin_mentions(false, 5), "still off");
        s.chat_design.pin_mentions = true;
        assert!(s.stamp_pin_mentions(false, 100), "off to on");
        assert_eq!(s.pin_mentions_enabled_at_ms, Some(100));
        assert!(!s.stamp_pin_mentions(true, 200), "on to on: unchanged");
        assert_eq!(s.pin_mentions_enabled_at_ms, Some(100));
        // The load fill: only an absent stamp, only with pins on.
        let mut v1 = Settings::default();
        v1.chat_design.pin_mentions = true;
        assert!(v1.fill_pin_mentions_stamp(300));
        assert!(!v1.fill_pin_mentions_stamp(400));
        assert_eq!(v1.pin_mentions_enabled_at_ms, Some(300));
        let mut off = Settings::default();
        assert!(!off.fill_pin_mentions_stamp(300));
        // It is saved, left out when absent, and a stale window copy never overwrites it.
        let value = serde_json::to_value(&s).expect("serialize");
        assert_eq!(value["pin_mentions_enabled_at_ms"], serde_json::json!(100));
        assert!(serde_json::to_value(Settings::default()).unwrap().get("pin_mentions_enabled_at_ms").is_none());
        let mut stale = Settings::default();
        stale.pin_mentions_enabled_at_ms = Some(1);
        stale.adopt_backend_owned(&s);
        assert_eq!(stale.pin_mentions_enabled_at_ms, Some(100));
    }

    #[test]
    fn first_run_chat_look_reaches_only_a_fresh_install() {
        let fresh = Settings::default().chat_design;
        assert_eq!(fresh.message_entrance, "slide");
        assert_eq!(fresh.deleted_message_style, "italic");
        assert_eq!(fresh.font_size, if cfg!(mobile) { 14 } else { 16 });
        assert_eq!(fresh.message_spacing, if cfg!(mobile) { 8 } else { 11 });
        assert_eq!(fresh.mod_action_style, "buttons");
        assert!(!fresh.show_dividers);

        // A file without the block at all.
        let mut value = serde_json::to_value(Settings::default()).expect("serialize");
        value.as_object_mut().expect("object").remove("chat_design");
        let parsed: Settings = serde_json::from_value(value).expect("parses");
        assert_eq!(parsed.chat_design.message_entrance, "none");
        assert_eq!(parsed.chat_design.font_size, 14);
        assert_eq!(parsed.chat_design.deleted_message_style, "strikethrough");

        // A file whose block predates the newer fields.
        let mut value = serde_json::to_value(Settings::default()).expect("serialize");
        let design = value["chat_design"].as_object_mut().expect("block");
        design.remove("message_entrance");
        design.remove("deleted_message_style");
        let parsed: Settings = serde_json::from_value(value).expect("parses");
        assert_eq!(parsed.chat_design.message_entrance, "none");
        assert_eq!(parsed.chat_design.deleted_message_style, "strikethrough");
    }

    /// A fresh desktop install starts on Auto; the phones keep "best", their
    /// Auto. A saved file keeps whatever quality it names, "best" included.
    #[test]
    fn a_fresh_install_starts_on_auto_and_a_saved_best_stays_best() {
        let fresh = Settings::default();
        assert_eq!(fresh.quality, if cfg!(mobile) { "best" } else { "auto" });

        let mut value = serde_json::to_value(Settings::default()).expect("serialize");
        value["quality"] = serde_json::json!("best");
        let parsed: Settings = serde_json::from_value(value).expect("parses");
        assert_eq!(parsed.quality, "best");

        let mut value = serde_json::to_value(Settings::default()).expect("serialize");
        value["quality"] = serde_json::json!("720p60");
        let parsed: Settings = serde_json::from_value(value).expect("parses");
        assert_eq!(parsed.quality, "720p60");
    }

    /// Frontend-managed preference groups the struct doesn't model (highlight
    /// phrases, custom themes, the OLED accent, ...) must survive a save/load
    /// round-trip through the flattened `extra` map instead of being dropped,
    /// and must serialize back at the top level (not nested under "extra").
    #[test]
    fn cosmetics_are_modelled_and_an_old_file_keeps_its_paint_shadows() {
        let defaults = Settings::default();
        assert_eq!(defaults.cosmetics.profile_picture_source, "seventv", "7TV profile pictures are the default source");
        assert!(defaults.cosmetics.shows_seventv_pictures());
        assert_eq!(defaults.cosmetics.paint_shadows, None);
        assert_eq!(defaults.cosmetics.profile_picture_animation, "always", "every install starts on Always");

        // A file written while `cosmetics` rode the top-level catch-all.
        let mut value = serde_json::to_value(Settings::default()).unwrap();
        value["cosmetics"] = serde_json::json!({ "paint_shadows": "none", "future_key": 3 });
        let parsed: Settings = serde_json::from_value(value).unwrap();
        assert!(!parsed.extra.contains_key("cosmetics"));
        assert_eq!(parsed.cosmetics.paint_shadows.as_deref(), Some("none"));
        assert_eq!(parsed.cosmetics.profile_picture_source, "seventv", "a missing field takes the default");
        assert_eq!(parsed.cosmetics.profile_picture_animation, "always", "a missing choice is Always");

        let mut off = parsed.clone();
        off.cosmetics.profile_picture_source = "twitch".to_string();
        off.cosmetics.profile_picture_animation = "never".to_string();
        let back: Settings = serde_json::from_value(serde_json::to_value(&off).unwrap()).unwrap();
        assert_eq!(back.cosmetics.profile_picture_source, "twitch");
        assert!(!back.cosmetics.shows_seventv_pictures());
        assert_eq!(back.cosmetics.profile_picture_animation, "never");
        assert_eq!(back.cosmetics.extra.get("future_key"), Some(&serde_json::json!(3)));
    }

    /// `chat_input` used to ride the top-level catch-all whole. Typed now, its
    /// other keys must survive a load and save, and a file without the room
    /// modes switch shows them.
    #[test]
    fn badge_fold_moves_from_the_old_three_to_show_all_once() {
        // An install from before the move, on the old default 3.
        let mut value = serde_json::to_value(Settings::default()).unwrap();
        let cd = value["chat_design"].as_object_mut().unwrap();
        cd.remove("badge_fold_show_all_adopted");
        cd.insert("badge_fold_limit".into(), 3.into());
        let mut old: Settings = serde_json::from_value(value.clone()).unwrap();
        assert!(!old.chat_design.badge_fold_show_all_adopted);
        old.move_badge_fold_to_show_all_once();
        assert_eq!(old.chat_design.badge_fold_limit, 0);
        assert!(old.chat_design.badge_fold_show_all_adopted);

        // Choosing 3 again afterwards sticks across later loads.
        old.chat_design.badge_fold_limit = 3;
        let mut again: Settings =
            serde_json::from_value(serde_json::to_value(&old).unwrap()).unwrap();
        again.move_badge_fold_to_show_all_once();
        assert_eq!(again.chat_design.badge_fold_limit, 3);

        // A limit someone picked (not the old default) stays.
        value["chat_design"]["badge_fold_limit"] = 4.into();
        let mut picked: Settings = serde_json::from_value(value).unwrap();
        picked.move_badge_fold_to_show_all_once();
        assert_eq!(picked.chat_design.badge_fold_limit, 4);

        // A new install starts on Show all with nothing to move.
        let fresh = Settings::default();
        assert_eq!(fresh.chat_design.badge_fold_limit, 0);
        assert!(fresh.chat_design.badge_fold_show_all_adopted);
    }

    #[test]
    fn room_modes_move_from_the_chip_to_the_prompt_once() {
        // An install from before the move, still on the old chip default.
        let mut value = serde_json::to_value(Settings::default()).unwrap();
        value["chat_input"] = serde_json::json!({ "show_room_modes": true, "room_modes_style": "chip" });
        let mut old: Settings = serde_json::from_value(value).unwrap();
        assert!(!old.chat_input.room_modes_prompt_adopted);
        old.move_room_modes_to_prompt_once();
        assert_eq!(old.chat_input.room_modes_style, "prompt");
        assert!(old.chat_input.room_modes_prompt_adopted);

        // Choosing the chip again afterwards sticks across later loads.
        old.chat_input.room_modes_style = "chip".into();
        let mut again: Settings = serde_json::from_value(serde_json::to_value(&old).unwrap()).unwrap();
        again.move_room_modes_to_prompt_once();
        assert_eq!(again.chat_input.room_modes_style, "chip");

        // A new install starts on the prompt with nothing to move.
        let fresh = Settings::default();
        assert_eq!(fresh.chat_input.room_modes_style, "prompt");
        assert!(fresh.chat_input.room_modes_prompt_adopted);
    }

    #[test]
    fn image_uploader_reads_old_files_and_defaults_the_menu_on() {
        let mut value = serde_json::to_value(Settings::default()).unwrap();
        value["chat_input"]["image_uploader"] = serde_json::json!({ "enabled": true, "preset": "catbox", "later_key": 2 });
        let s: Settings = serde_json::from_value(value).unwrap();
        assert!(s.chat_input.image_uploader.enabled);
        assert!(s.chat_input.image_uploader.show_in_menu, "the Images section is on unless turned off");
        assert_eq!(s.chat_input.image_uploader.preset.as_deref(), Some("catbox"));
        let back = serde_json::to_value(&s).unwrap();
        assert_eq!(back["chat_input"]["image_uploader"]["preset"], "catbox");
        assert_eq!(back["chat_input"]["image_uploader"]["later_key"], 2);
        assert!(!Settings::default().chat_input.image_uploader.enabled, "paste upload starts off");
    }

    #[test]
    fn chat_input_is_modelled_and_keeps_its_other_keys() {
        assert!(Settings::default().chat_input.show_room_modes, "room modes show by default");

        let mut value = serde_json::to_value(Settings::default()).unwrap();
        value["chat_input"] = serde_json::json!({ "hide_placeholder": true, "emote_tab_complete_match_mode": "includes" });
        let parsed: Settings = serde_json::from_value(value).unwrap();
        assert!(!parsed.extra.contains_key("chat_input"));
        assert!(parsed.chat_input.show_room_modes, "a missing switch takes the default");
        assert_eq!(parsed.chat_input.room_modes_style, "prompt", "a missing style takes the prompt");
        assert!(!parsed.chat_input.room_modes_prompt_adopted, "a file from before the move still takes it");
        assert_eq!(parsed.chat_input.extra.get("hide_placeholder"), Some(&serde_json::json!(true)));

        let mut off = parsed.clone();
        off.chat_input.show_room_modes = false;
        off.chat_input.room_modes_style = "prompt".into();
        let out = serde_json::to_value(&off).unwrap();
        assert_eq!(out["chat_input"]["show_room_modes"], false);
        assert_eq!(out["chat_input"]["room_modes_style"], "prompt");
        assert_eq!(out["chat_input"]["emote_tab_complete_match_mode"], "includes", "flattened back in place");
        let back: Settings = serde_json::from_value(out).unwrap();
        assert!(!back.chat_input.show_room_modes);
        assert_eq!(back.chat_input.room_modes_style, "prompt");
    }

    /// The on/off switch the source choice replaced: a file that turned 7TV
    /// pictures off keeps platform pictures, one that left them on keeps 7TV,
    /// a saved source wins over the old switch, and the old key is dropped.
    #[test]
    fn the_old_seventv_picture_switch_reads_as_a_source() {
        let read = |cosmetics: serde_json::Value| -> CosmeticsSettings {
            let mut value = serde_json::to_value(Settings::default()).unwrap();
            value["cosmetics"] = cosmetics;
            serde_json::from_value::<Settings>(value).unwrap().cosmetics
        };
        let off = read(serde_json::json!({ "seventv_profile_pictures": false, "profile_picture_animation": "hover" }));
        assert_eq!(off.profile_picture_source, "twitch");
        assert_eq!(off.profile_picture_animation, "hover");
        assert!(!off.extra.contains_key("seventv_profile_pictures"), "the old key is not carried along");
        assert_eq!(read(serde_json::json!({ "seventv_profile_pictures": true })).profile_picture_source, "seventv");
        assert_eq!(
            read(serde_json::json!({ "seventv_profile_pictures": false, "profile_picture_source": "seventv" })).profile_picture_source,
            "seventv",
            "a saved source wins"
        );
        assert_eq!(read(serde_json::json!({ "profile_picture_source": "bogus" })).profile_picture_source, "seventv");
        let written = serde_json::to_value(&off).unwrap();
        assert_eq!(written["profile_picture_source"], "twitch");
        assert!(written.get("seventv_profile_pictures").is_none());
    }

    #[test]
    fn chat_burst_settings_persist_and_an_old_file_gets_the_defaults() {
        let defaults = Settings::default();
        assert_eq!(defaults.chat_burst.delay_ms, 1000);
        assert!(defaults.chat_burst.vary_repeats);

        // A file from before the group existed.
        let mut value = serde_json::to_value(Settings::default()).unwrap();
        value.as_object_mut().unwrap().remove("chat_burst");
        let parsed: Settings = serde_json::from_value(value).unwrap();
        assert_eq!(parsed.chat_burst, ChatBurstSettings::default());

        // What the page saves comes back, and never lands in the catch-all.
        let mut value = serde_json::to_value(Settings::default()).unwrap();
        value["chat_burst"] = serde_json::json!({ "delay_ms": 30, "vary_repeats": false });
        let parsed: Settings = serde_json::from_value(value).unwrap();
        assert!(!parsed.extra.contains_key("chat_burst"));
        assert_eq!((parsed.chat_burst.delay_ms, parsed.chat_burst.vary_repeats), (30, false));
    }

    #[test]
    fn watch_dock_settings_persist_and_an_old_file_gets_the_defaults() {
        let defaults = Settings::default();
        assert_eq!(defaults.watch_dock.arrangement, "auto");
        assert!(defaults.watch_dock.handle);
        assert_eq!(defaults.watch_dock.live_cards, "dock");
        assert!(defaults.watch_dock.widgets.is_none());

        let mut value = serde_json::to_value(Settings::default()).unwrap();
        value.as_object_mut().unwrap().remove("watch_dock");
        let parsed: Settings = serde_json::from_value(value).unwrap();
        assert_eq!(parsed.watch_dock, WatchDockSettings::default());

        // What the phones write comes back, a widget kind from a newer version included, and
        // never lands in the catch-all.
        let mut value = serde_json::to_value(Settings::default()).unwrap();
        value["watch_dock"] = serde_json::json!({
            "arrangement": "b",
            "splits": { "a": 0.5, "upright": 0.4 },
            "handle": false,
            "widgets": [{ "kind": "drops", "size": "large" }, { "kind": "future_kind", "size": "huge" }],
            "live_cards": "chat",
        });
        let parsed: Settings = serde_json::from_value(value).unwrap();
        assert!(!parsed.extra.contains_key("watch_dock"));
        let dock = &parsed.watch_dock;
        assert_eq!((dock.arrangement.as_str(), dock.handle, dock.live_cards.as_str()), ("b", false, "chat"));
        assert_eq!((dock.splits.a, dock.splits.b, dock.splits.upright), (Some(0.5), None, Some(0.4)));
        let widgets = dock.widgets.as_ref().unwrap();
        assert_eq!(widgets[1].kind, "future_kind");
        let back = serde_json::to_value(&parsed).unwrap();
        assert_eq!(back["watch_dock"]["widgets"][1]["size"], "huge");
        assert!(back["watch_dock"]["splits"].get("b").is_none(), "a default split writes nothing");
        assert!(back["watch_dock"].get("commands").is_none(), "a never-saved pad writes nothing");

        // The Commands card's pins: strings only, kept in order, written once (never also in the
        // group's catch-all, where flatten would write the stale copy after the field).
        let mut value = serde_json::to_value(Settings::default()).unwrap();
        value["watch_dock"] = serde_json::json!({ "commands": ["builtin:uptime", 7, "custom:hype"] });
        let parsed: Settings = serde_json::from_value(value).unwrap();
        assert_eq!(parsed.watch_dock.commands, Some(vec!["builtin:uptime".to_string(), "custom:hype".to_string()]));
        assert!(!parsed.watch_dock.extra.contains_key("commands"));
        let back = serde_json::to_value(&parsed).unwrap();
        assert_eq!(back["watch_dock"]["commands"], serde_json::json!(["builtin:uptime", "custom:hype"]));
        let again: Settings = serde_json::from_value(back).unwrap();
        assert_eq!(again.watch_dock.commands, parsed.watch_dock.commands);

        // An empty group reads every default (the handle on), and junk anywhere in the group
        // never fails the settings load.
        for junk in [
            serde_json::json!({}),
            serde_json::json!(null),
            serde_json::json!("dock"),
            serde_json::json!({ "arrangement": "e", "handle": "yes", "live_cards": 3, "splits": { "a": "half", "d": 2.0 }, "widgets": "drops", "newer": { "x": 1 } }),
        ] {
            let mut value = serde_json::to_value(Settings::default()).unwrap();
            value["watch_dock"] = junk.clone();
            let parsed: Settings = serde_json::from_value(value).unwrap_or_else(|e| panic!("{junk}: {e}"));
            let dock = &parsed.watch_dock;
            assert_eq!((dock.arrangement.as_str(), dock.handle, dock.live_cards.as_str()), ("auto", true, "dock"), "{junk}");
            assert!(dock.widgets.is_none(), "{junk}");
            assert_eq!(dock.splits.a, None);
        }
        let mut value = serde_json::to_value(Settings::default()).unwrap();
        value["watch_dock"] = serde_json::json!({ "splits": { "d": 2.0, "c": 0.3 }, "newer": { "x": 1 } });
        let parsed: Settings = serde_json::from_value(value).unwrap();
        assert_eq!(parsed.watch_dock.splits.d, Some(0.9), "a share is held to 0.1..0.9");
        // The two-chat seam keeps its own range, and its key is written once (never in `extra`).
        let mut chats = serde_json::to_value(Settings::default()).unwrap();
        chats["watch_dock"] = serde_json::json!({ "splits": { "chats": 0.9 } });
        let chats: Settings = serde_json::from_value(chats).unwrap();
        assert_eq!(chats.watch_dock.splits.chats, Some(0.75), "the top room's share is held to 0.25..0.75");
        assert!(chats.watch_dock.splits.extra.is_empty());
        let mut junk_chats = serde_json::to_value(Settings::default()).unwrap();
        junk_chats["watch_dock"] = serde_json::json!({ "splits": { "chats": "half" } });
        let junk_chats: Settings = serde_json::from_value(junk_chats).unwrap();
        assert_eq!(junk_chats.watch_dock.splits.chats, None);
        let back = serde_json::to_value(&parsed).unwrap();
        assert_eq!(back["watch_dock"]["newer"]["x"], 1, "a newer build's key is written back");
        assert_eq!(back["watch_dock"]["splits"]["c"], 0.3);
    }

    #[test]
    fn snippets_are_modelled_and_survive_a_round_trip() {
        let mut value = serde_json::to_value(Settings::default()).unwrap();
        value["snippets"] = serde_json::json!({
            "custom": [{ "id": "custom.gg.ab12", "title": "gg", "category": "Hype", "content": "GG" }],
            "favorites": ["custom.gg.ab12", "classic.kappa"],
            "aliases": { "custom.gg.ab12": "gg" }
        });
        let parsed: Settings = serde_json::from_value(value).unwrap();
        assert!(!parsed.extra.contains_key("snippets"));
        assert_eq!(parsed.snippets.custom[0].title, "gg");
        assert_eq!(parsed.snippets.favorites.len(), 2);
        let back = serde_json::to_value(&parsed).unwrap();
        assert_eq!(back["snippets"]["aliases"]["custom.gg.ab12"], "gg");
        assert!(back["snippets"]["custom"][0].get("keywords").is_none());
    }

    #[test]
    fn unknown_keys_round_trip_through_extra() {
        let mut value = serde_json::to_value(Settings::default()).expect("serialize defaults");
        let obj = value.as_object_mut().expect("settings is an object");
        obj.insert(
            "chat_highlights".into(),
            serde_json::json!({ "phrases": ["raid", "gifted"] }),
        );
        obj.insert("oled_accent".into(), serde_json::json!("#ff9933"));

        let parsed: Settings = serde_json::from_value(value).expect("deserialize with extras");
        assert!(parsed.extra.contains_key("chat_highlights"));
        assert_eq!(
            parsed.extra.get("oled_accent").and_then(|v| v.as_str()),
            Some("#ff9933")
        );

        let reserialized = serde_json::to_value(&parsed).expect("serialize back");
        let out = reserialized.as_object().expect("object");
        assert!(out.contains_key("chat_highlights"));
        assert!(out.contains_key("oled_accent"));
        assert!(!out.contains_key("extra"));
    }

    /// A full settings dump with no unrecognized keys round-trips with an empty
    /// catch-all and emits no stray "extra" wrapper key (backward compatible).
    /// The readable-name-color mode and the four chat_design keys the struct
    /// never named (they were being dropped on every save) must survive a
    /// round trip. The optional ones stay ABSENT when unset, so a fresh
    /// install keeps the frontend default rather than a value written by save.
    #[test]
    fn chat_design_name_color_and_optional_keys_round_trip() {
        let mut value = serde_json::to_value(Settings::default()).expect("serialize defaults");
        let design = value["chat_design"].as_object_mut().expect("chat_design object");
        assert_eq!(design.get("name_color_adjustment").and_then(|v| v.as_str()), Some("hsl_loop"));
        assert!(design.get("activity_font_size").is_none(), "absent stays absent");
        design.insert("name_color_adjustment".into(), serde_json::json!("off"));
        design.insert("activity_font_size".into(), serde_json::json!(16));
        design.insert("username_colon".into(), serde_json::json!(true));
        design.insert("pinned_start_collapsed".into(), serde_json::json!(true));
        design.insert("polls_start_collapsed".into(), serde_json::json!(false));
        design.insert("predictions_start_collapsed".into(), serde_json::json!(true));
        assert!(design.get("confetti_auto_clear").is_none(), "absent stays absent");
        design.insert("confetti_auto_clear".into(), serde_json::json!(false));
        design.insert("confetti_clear_seconds".into(), serde_json::json!(12));

        let parsed: Settings = serde_json::from_value(value).expect("deserialize");
        assert_eq!(parsed.chat_design.confetti_auto_clear, Some(false));
        assert_eq!(parsed.chat_design.confetti_clear_seconds, Some(12));
        assert_eq!(parsed.chat_design.name_color_adjustment, "off");
        assert_eq!(parsed.chat_design.activity_font_size, Some(16));
        assert_eq!(parsed.chat_design.username_colon, Some(true));
        assert_eq!(parsed.chat_design.pinned_start_collapsed, Some(true));
        assert_eq!(parsed.chat_design.polls_start_collapsed, Some(false));
        assert_eq!(parsed.chat_design.predictions_start_collapsed, Some(true));

        let again = serde_json::to_value(&parsed).expect("re-serialize");
        assert_eq!(again["chat_design"]["activity_font_size"], serde_json::json!(16));
        assert_eq!(again["chat_design"]["name_color_adjustment"], serde_json::json!("off"));
    }

    /// The scrollbar marks keys persist through a save, and an old settings
    /// file without them gets marks on with the default kinds.
    #[test]
    fn scrollbar_marks_settings_persist_and_default_on() {
        let mut value = serde_json::to_value(Settings::default()).expect("serialize defaults");
        let design = value["chat_design"].as_object_mut().expect("chat_design object");
        assert_eq!(design.get("scrollbar_marks"), Some(&serde_json::json!(true)));
        design.remove("scrollbar_marks");
        design.remove("scrollbar_mark_kinds");
        let old: Settings = serde_json::from_value(value.clone()).expect("deserialize old file");
        assert!(old.chat_design.scrollbar_marks);
        assert_eq!(old.chat_design.scrollbar_mark_kinds, default_scrollbar_mark_kinds());

        let design = value["chat_design"].as_object_mut().unwrap();
        design.insert("scrollbar_marks".into(), serde_json::json!(false));
        design.insert("scrollbar_mark_kinds".into(), serde_json::json!(["mention", "first_time"]));
        let parsed: Settings = serde_json::from_value(value).expect("deserialize");
        let again = serde_json::to_value(&parsed).expect("re-serialize");
        assert_eq!(again["chat_design"]["scrollbar_marks"], serde_json::json!(false));
        assert_eq!(
            again["chat_design"]["scrollbar_mark_kinds"],
            serde_json::json!(["mention", "first_time"])
        );
    }

    #[test]
    fn drops_in_chat_setting_persists_and_defaults_on() {
        let mut value = serde_json::to_value(Settings::default()).expect("serialize defaults");
        let design = value["chat_design"].as_object_mut().expect("chat_design object");
        assert_eq!(design.get("show_drops_in_chat"), Some(&serde_json::json!(true)));
        design.remove("show_drops_in_chat");
        let old: Settings = serde_json::from_value(value.clone()).expect("deserialize old file");
        assert!(old.chat_design.show_drops_in_chat, "a file saved before the setting existed reads on");

        value["chat_design"]
            .as_object_mut()
            .unwrap()
            .insert("show_drops_in_chat".into(), serde_json::json!(false));
        let parsed: Settings = serde_json::from_value(value).expect("deserialize");
        assert!(!parsed.chat_design.show_drops_in_chat);
        let again = serde_json::to_value(&parsed).expect("re-serialize");
        assert_eq!(again["chat_design"]["show_drops_in_chat"], serde_json::json!(false));
    }

    /// A `chat_design` block saved before the Fundraiser card existed has no
    /// `fundraiser_card` key: the card is on for that viewer, as for a new one,
    /// and a saved off stays off.
    #[test]
    fn fundraiser_card_defaults_on_for_a_file_without_it() {
        let old: ChatDesignSettings = serde_json::from_str(
            r##"{"show_dividers":false,"alternating_backgrounds":false,"message_spacing":8,"font_size":14,"font_weight":400,"mention_color":"#ff4444","reply_color":"#ff6b6b","mention_animation":true}"##,
        )
        .expect("an old chat_design block loads");
        assert!(old.fundraiser_card, "a file saved before the setting existed reads on");
        assert!(ChatDesignSettings::default().fundraiser_card);
        assert!(ChatDesignSettings::first_run().fundraiser_card);

        let mut value = serde_json::to_value(Settings::default()).expect("serialize defaults");
        let design = value["chat_design"].as_object_mut().expect("chat_design object");
        assert_eq!(design.get("fundraiser_card"), Some(&serde_json::json!(true)));
        design.insert("fundraiser_card".into(), serde_json::json!(false));
        let parsed: Settings = serde_json::from_value(value).expect("deserialize");
        assert!(!parsed.chat_design.fundraiser_card, "off is kept");
        let again = serde_json::to_value(&parsed).expect("re-serialize");
        assert_eq!(again["chat_design"]["fundraiser_card"], serde_json::json!(false));
    }

    #[test]
    fn chat_background_defaults_and_normalizes_anything_invalid() {
        let block = |extra: &str| {
            format!(
                r##"{{"show_dividers":false,"alternating_backgrounds":false,"message_spacing":8,"font_size":14,"font_weight":400,"mention_color":"#ff4444","reply_color":"#ff6b6b","mention_animation":true{extra}}}"##
            )
        };
        let read = |extra: &str| -> String {
            serde_json::from_str::<ChatDesignSettings>(&block(extra))
                .expect("loads")
                .chat_background
        };
        assert_eq!(read(""), "default");
        assert_eq!(read(r#","chat_background":"mesh""#), "mesh");
        assert_eq!(read(r#","chat_background":" Vignette ""#), "vignette");
        assert_eq!(read(r#","chat_background":"wallpaper""#), "default");
        assert_eq!(read(r#","chat_background":null"#), "default");
        assert_eq!(read(r#","chat_background":7"#), "default");
        assert_eq!(ChatDesignSettings::default().chat_background, "default");
        assert_eq!(ChatDesignSettings::first_run().chat_background, "default");
        for name in CHAT_BACKGROUNDS {
            assert_eq!(read(&format!(r#","chat_background":"{name}""#)), *name);
        }

        let mut value = serde_json::to_value(Settings::default()).expect("serialize defaults");
        value["chat_design"]["chat_background"] = serde_json::json!("grid");
        let parsed: Settings = serde_json::from_value(value).expect("deserialize");
        assert_eq!(parsed.chat_design.chat_background, "grid");
        let again = serde_json::to_value(&parsed).expect("re-serialize");
        assert_eq!(again["chat_design"]["chat_background"], serde_json::json!("grid"));
    }

    #[test]
    fn show_hype_train_defaults_on_for_a_file_without_it() {
        let old: ChatDesignSettings = serde_json::from_str(
            r##"{"show_dividers":false,"alternating_backgrounds":false,"message_spacing":8,"font_size":14,"font_weight":400,"mention_color":"#ff4444","reply_color":"#ff6b6b","mention_animation":true}"##,
        )
        .expect("an old chat_design block loads");
        assert!(old.show_hype_train);
        assert!(ChatDesignSettings::default().show_hype_train);
        assert!(ChatDesignSettings::first_run().show_hype_train);

        let mut value = serde_json::to_value(Settings::default()).expect("serialize defaults");
        let design = value["chat_design"].as_object_mut().expect("chat_design object");
        assert_eq!(design.get("show_hype_train"), Some(&serde_json::json!(true)));
        design.insert("show_hype_train".into(), serde_json::json!(false));
        let parsed: Settings = serde_json::from_value(value).expect("deserialize");
        assert!(!parsed.chat_design.show_hype_train);
        let again = serde_json::to_value(&parsed).expect("re-serialize");
        assert_eq!(again["chat_design"]["show_hype_train"], serde_json::json!(false));
    }

    #[test]
    fn default_settings_round_trip_with_empty_extra() {
        let original = Settings::default();
        let json = serde_json::to_string(&original).expect("serialize");
        assert!(!json.contains("\"extra\""));

        let parsed: Settings = serde_json::from_str(&json).expect("deserialize");
        assert!(parsed.extra.is_empty());
        assert_eq!(parsed.theme, original.theme);
    }

    /// MultiNook presets are a frontend-managed key the struct does not model
    /// field-by-field; they must round-trip through `extra` so they persist across
    /// restarts AND ride along in exported settings backups (export_settings
    /// serializes this exact shape, minus the non-portable session keys). Every
    /// nested field (per-channel quality, the icon) must survive verbatim.
    /// A layout this build cannot read must cost only the layout, never the
    /// settings file: the whole file is one parse.
    /// The Song Identification sliders write `video_player.song_id`. With no
    /// typed field, a save dropped it and the values reverted on restart.
    #[test]
    fn song_id_settings_survive_a_save() {
        let mut v = serde_json::to_value(Settings::default()).unwrap();
        v["video_player"]["song_id"] = serde_json::json!({ "capture_seconds": 18, "retries": 3 });
        let parsed: Settings = serde_json::from_value(v).expect("deserialize");
        assert_eq!(parsed.video_player.song_id, SongIdSettings { capture_seconds: 18, retries: 3 });
        let back = serde_json::to_value(&parsed).unwrap();
        assert_eq!(back["video_player"]["song_id"]["capture_seconds"], 18);
        assert_eq!(back["video_player"]["song_id"]["retries"], 3);
    }

    /// A file from before the field, or a partial object, loads the defaults
    /// the page has always used (10 seconds, one retry).
    #[test]
    fn song_id_settings_default_when_absent_or_partial() {
        let mut v = serde_json::to_value(Settings::default()).unwrap();
        v["video_player"].as_object_mut().unwrap().remove("song_id");
        let parsed: Settings = serde_json::from_value(v.clone()).unwrap();
        assert_eq!(parsed.video_player.song_id, SongIdSettings { capture_seconds: 10, retries: 1 });
        v["video_player"]["song_id"] = serde_json::json!({ "retries": 0 });
        let parsed: Settings = serde_json::from_value(v).unwrap();
        assert_eq!(parsed.video_player.song_id, SongIdSettings { capture_seconds: 10, retries: 0 });
    }

    #[test]
    fn a_bad_multi_nook_layout_never_fails_the_settings_load() {
        let mut v = serde_json::to_value(Settings::default()).unwrap();
        v["multi_nook_layout"] = serde_json::json!({ "mode": "hexagon_swirl", "strip_share": 9.5, "small_quality_cap": 123 });
        v["multi_nook_chat_hidden"] = serde_json::json!(true);
        let parsed: Settings = serde_json::from_value(v).expect("the rest of the file still loads");
        assert!(parsed.multi_nook_chat_hidden);
        assert_eq!(parsed.multi_nook_layout.mode, MultiNookLayoutMode::Grid);
        assert_eq!(parsed.multi_nook_layout.strip_share, MultiNookLayout::MAX_SHARE);
        assert_eq!(parsed.multi_nook_layout.small_quality_cap, None);

        let mut v = serde_json::to_value(Settings::default()).unwrap();
        v["multi_nook_layout"] = serde_json::json!("not even an object");
        let parsed: Settings = serde_json::from_value(v).expect("still loads");
        assert_eq!(parsed.multi_nook_layout, MultiNookLayout::default());
    }

    #[test]
    fn a_multi_nook_layout_round_trips() {
        let mut s = Settings::default();
        s.multi_nook_layout = MultiNookLayout {
            mode: MultiNookLayoutMode::MainColumn,
            strip_share: 0.3,
            small_quality_cap: Some(480),
            ..Default::default()
        };
        let json = serde_json::to_string(&s).unwrap();
        assert!(json.contains("\"mode\":\"main_column\""));
        let back: Settings = serde_json::from_str(&json).unwrap();
        assert_eq!(back.multi_nook_layout, s.multi_nook_layout);
        assert_eq!(back.multi_nook_layout.caps_small_tiles(), Some(480));
        let grid = MultiNookLayout { mode: MultiNookLayoutMode::Grid, ..s.multi_nook_layout.clone() };
        assert_eq!(grid.caps_small_tiles(), None, "a grid has no small tiles");
    }

    #[test]
    fn multi_nook_tuck_bars_reads_false_when_absent_and_round_trips() {
        assert!(!Settings::default().multi_nook_tuck_bars);
        let mut v = serde_json::to_value(Settings::default()).unwrap();
        v.as_object_mut().unwrap().remove("multi_nook_tuck_bars");
        let parsed: Settings = serde_json::from_value(v).expect("an older file still loads");
        assert!(!parsed.multi_nook_tuck_bars);

        let mut s = Settings::default();
        s.multi_nook_tuck_bars = true;
        let back: Settings = serde_json::from_str(&serde_json::to_string(&s).unwrap()).unwrap();
        assert!(back.multi_nook_tuck_bars);
    }

    #[test]
    fn a_sliced_layout_round_trips_and_caps_nothing() {
        let mut s = Settings::default();
        s.multi_nook_layout = MultiNookLayout {
            mode: MultiNookLayoutMode::Sliced,
            strip_share: 0.25,
            small_quality_cap: Some(360),
            ..Default::default()
        };
        let json = serde_json::to_string(&s).unwrap();
        assert!(json.contains("\"mode\":\"sliced\""));
        let back: Settings = serde_json::from_str(&json).unwrap();
        assert_eq!(back.multi_nook_layout.mode, MultiNookLayoutMode::Sliced);
        assert_eq!(back.multi_nook_layout.caps_small_tiles(), None, "slices are all the same size");
    }

    #[test]
    fn multi_nook_layout_pip_round_trips_and_caps_small_tiles() {
        let mut pip_rects = std::collections::BTreeMap::new();
        pip_rects.insert("twitch:alpha".to_string(), MultiNookPipRect { x: 0.72, y: 0.68, w: 0.24 });
        let mut s = Settings::default();
        s.multi_nook_layout = MultiNookLayout {
            mode: MultiNookLayoutMode::Pip,
            strip_share: 0.55,
            small_quality_cap: Some(480),
            pip_rects: Some(pip_rects),
            ..Default::default()
        };
        let json = serde_json::to_string(&s).unwrap();
        assert!(json.contains("\"mode\":\"pip\""));
        let back: Settings = serde_json::from_str(&json).unwrap();
        assert_eq!(back.multi_nook_layout, s.multi_nook_layout);
        assert_eq!(back.multi_nook_layout.caps_small_tiles(), Some(480));
        assert_eq!(MultiNookLayout::MAX_SHARE, 0.60);
    }

    #[test]
    fn multi_nook_layout_default_serializes_no_extra_keys() {
        let v = serde_json::to_value(Settings::default()).unwrap();
        let obj = v["multi_nook_layout"].as_object().unwrap();
        let mut keys: Vec<&str> = obj.keys().map(|k| k.as_str()).collect();
        keys.sort();
        assert_eq!(keys, vec!["mode", "small_quality_cap", "strip_share"]);
    }

    #[test]
    fn multi_nook_layout_water_filling_weights_floor_and_idempotency() {
        let extreme = vec![0.001, 0.001, 0.001, 0.002, 0.995];
        let once = MultiNookLayout::project_weights(&extreme).expect("valid extreme weights");
        let twice = MultiNookLayout::project_weights(&once).expect("idempotent");
        let min_w = MultiNookLayout::MIN_TRACK_WEIGHT.min(0.5 / 5.0);
        assert!((once.iter().sum::<f64>() - 1.0).abs() < 1e-9);
        for (a, b) in once.iter().zip(twice.iter()) {
            assert!(*a >= min_w - 1e-12, "weight {a} below floor {min_w}");
            assert!((a - b).abs() < 1e-12, "not idempotent: {a} vs {b}");
        }

        let cascading = vec![0.01, 0.13, 0.86];
        let proj = MultiNookLayout::project_weights(&cascading).expect("valid cascading weights");
        assert!((proj.iter().sum::<f64>() - 1.0).abs() < 1e-9);
        for w in &proj {
            assert!(*w >= MultiNookLayout::MIN_TRACK_WEIGHT - 1e-12);
        }
        let proj2 = MultiNookLayout::project_weights(&proj).expect("idempotent cascading");
        for (a, b) in proj.iter().zip(proj2.iter()) {
            assert!((a - b).abs() < 1e-12);
        }

        let seven: Vec<f64> = vec![1.0; 7];
        assert_eq!(MultiNookLayout::project_weights(&seven).unwrap().len(), 7);
        let twelve: Vec<f64> = vec![1.0; 12];
        assert_eq!(MultiNookLayout::project_weights(&twelve).unwrap().len(), 12);
        let thirteen: Vec<f64> = vec![1.0; 13];
        assert!(MultiNookLayout::project_weights(&thirteen).is_none());
        assert!(MultiNookLayout::project_weights(&[1.0]).is_none());
        assert!(MultiNookLayout::project_weights(&[0.5, -0.5]).is_none());
        assert!(MultiNookLayout::project_weights(&[0.5, f64::NAN]).is_none());
    }

    #[test]
    fn multi_nook_layout_clamps_slice_share_and_isolates_bad_pip_rects() {
        let mut v = serde_json::to_value(Settings::default()).unwrap();
        v["multi_nook_layout"] = serde_json::json!({
            "mode": "sliced",
            "strip_share": 0.60,
            "slice_video_share": 0.99,
            "col_weights": [0.001, 0.001, 0.001, 0.002, 0.995],
            "row_weights": [0.3, 0.7],
            "pip_rects": {
                "twitch:good": { "x": -0.2, "y": 1.5, "w": 0.01 },
                "twitch:wide": { "x": 0.25, "y": 0.25, "w": 0.95 },
                "twitch:bad": { "x": "oops", "y": 0.2, "w": 0.2 },
                "": { "x": 0.1, "y": 0.1, "w": 0.2 }
            }
        });
        let parsed: Settings = serde_json::from_value(v).unwrap();
        assert_eq!(parsed.multi_nook_layout.strip_share, 0.60);
        assert_eq!(parsed.multi_nook_layout.slice_video_share, Some(MultiNookLayout::MAX_SLICE_VIDEO_SHARE));
        assert_eq!(parsed.multi_nook_layout.col_weights.as_ref().unwrap().len(), 5);
        assert_eq!(parsed.multi_nook_layout.row_weights.as_ref().unwrap().len(), 2);
        let rects = parsed.multi_nook_layout.pip_rects.as_ref().unwrap();
        assert_eq!(rects.len(), 2);
        assert_eq!(rects.get("twitch:good"), Some(&MultiNookPipRect { x: 0.0, y: 1.0, w: MultiNookLayout::MIN_PIP_W }));
        assert_eq!(rects.get("twitch:wide"), Some(&MultiNookPipRect { x: 0.25, y: 0.25, w: MultiNookLayout::MAX_PIP_W }));
        assert!(rects.get("twitch:bad").is_none());

        let mut v2 = serde_json::to_value(Settings::default()).unwrap();
        v2["multi_nook_layout"] = serde_json::json!({
            "mode": "sliced",
            "slice_video_share": 0.01,
            "pip_rects": { "bad": "not-an-object" }
        });
        let parsed2: Settings = serde_json::from_value(v2).unwrap();
        assert_eq!(parsed2.multi_nook_layout.slice_video_share, Some(MultiNookLayout::MIN_SLICE_VIDEO_SHARE));
        assert!(parsed2.multi_nook_layout.pip_rects.is_none());
    }

    #[test]
    fn multi_nook_slot_keeps_its_audio_boost() {
        let slot: MultiNookSlot = serde_json::from_value(serde_json::json!({
            "id": "cell-1", "channelLogin": "mande", "volume": 0.5, "muted": false, "isFocused": true,
            "audioBoost": { "enabled": true, "gain": 2.25 }
        }))
        .expect("slot with a boost");
        let boost = slot.audio_boost.clone().expect("boost kept");
        assert!(boost.enabled);
        assert_eq!(boost.gain, 2.25);
        assert_eq!(boost.ratio, default_audio_ratio(), "missing fields take the defaults");
        let out = serde_json::to_value(&slot).expect("serialize slot");
        assert_eq!(out["audioBoost"]["gain"], serde_json::json!(2.25));

        let plain: MultiNookSlot = serde_json::from_value(serde_json::json!({
            "id": "cell-2", "channelLogin": "x", "volume": 0.5, "muted": true, "isFocused": false
        }))
        .expect("slot without a boost");
        assert!(plain.audio_boost.is_none());
        assert!(serde_json::to_value(&plain).unwrap().get("audioBoost").is_none());
    }

    #[test]
    fn audio_boost_clamps_to_the_graph_range() {
        let wild = AudioBoostSettings {
            enabled: true,
            gain: 99.0,
            threshold: 12.0,
            knee: f32::NAN,
            ratio: 0.0,
            attack: -1.0,
            release: f32::INFINITY,
        }
        .clamped();
        assert_eq!(wild.gain, 4.0);
        assert_eq!(wild.threshold, 0.0);
        assert_eq!(wild.knee, default_audio_knee());
        assert_eq!(wild.ratio, 1.0);
        assert_eq!(wild.attack, 0.0);
        assert_eq!(wild.release, default_audio_release());
        assert!(wild.enabled);
    }

    #[test]
    fn multi_nook_presets_round_trip_through_extra() {
        let mut value = serde_json::to_value(Settings::default()).expect("serialize defaults");
        let obj = value.as_object_mut().expect("settings is an object");
        obj.insert(
            "multi_nook_presets".into(),
            serde_json::json!([
                {
                    "id": "preset-1",
                    "name": "FNCS",
                    "channels": [
                        { "channelLogin": "mande", "channelName": "Mande", "quality": "720p60" }
                    ],
                    "icon": { "type": "game", "imageUrl": "https://example/boxart.jpg", "label": "Fortnite" },
                    "createdAt": 1,
                    "updatedAt": 2
                }
            ]),
        );

        let parsed: Settings = serde_json::from_value(value).expect("deserialize with presets");
        assert!(parsed.extra.contains_key("multi_nook_presets"));

        let reserialized = serde_json::to_value(&parsed).expect("serialize back");
        let out = reserialized.as_object().expect("object");
        // Re-emitted at the top level (so export_settings carries it), not nested under "extra".
        assert!(!out.contains_key("extra"));
        let presets = out
            .get("multi_nook_presets")
            .and_then(|v| v.as_array())
            .expect("presets array survived");
        let first = presets[0].as_object().expect("preset object");
        assert_eq!(first.get("name").and_then(|v| v.as_str()), Some("FNCS"));
        assert!(first.get("icon").is_some());
        let chan = first["channels"][0].as_object().expect("channel object");
        assert_eq!(chan.get("quality").and_then(|v| v.as_str()), Some("720p60"));
    }

    /// A slot's `provider` must survive the save round trip. `multi_nook_slots`
    /// is a TYPED field, so unlike presets it does NOT ride the flattened
    /// `extra` catch-all: any key this struct does not name is dropped on save.
    /// That already happened once with `quality`, and a provider lost here would
    /// look fine in testing and silently turn every non-Twitch tile back into a
    /// Twitch one after a restart.
    #[test]
    fn multi_nook_slot_provider_round_trips() {
        let mut value = serde_json::to_value(Settings::default()).expect("serialize defaults");
        let obj = value.as_object_mut().expect("settings is an object");
        obj.insert(
            "multi_nook_slots".into(),
            serde_json::json!([
                {
                    "id": "cell-1",
                    "channelLogin": "xqc",
                    "volume": 1.0,
                    "muted": false,
                    "isFocused": true,
                    "provider": "kick"
                }
            ]),
        );

        let parsed: Settings = serde_json::from_value(value).expect("deserialize with slots");
        assert_eq!(
            parsed.multi_nook_slots[0].provider.as_deref(),
            Some("kick"),
            "provider must deserialize onto the typed slot"
        );

        let reserialized = serde_json::to_value(&parsed).expect("serialize back");
        let slots = reserialized
            .get("multi_nook_slots")
            .and_then(|v| v.as_array())
            .expect("slots array survived");
        let slot = slots[0].as_object().expect("slot object");
        assert_eq!(
            slot.get("provider").and_then(|v| v.as_str()),
            Some("kick"),
            "provider must survive serialization back to disk"
        );
    }

    /// A grid saved before the provider field existed must keep loading, with
    /// the absent provider meaning Twitch (the bare-key convention).
    #[test]
    fn multi_nook_slot_without_provider_still_loads() {
        let mut value = serde_json::to_value(Settings::default()).expect("serialize defaults");
        let obj = value.as_object_mut().expect("settings is an object");
        obj.insert(
            "multi_nook_slots".into(),
            serde_json::json!([
                { "id": "cell-1", "channelLogin": "xqc", "volume": 1.0, "muted": false, "isFocused": true }
            ]),
        );

        let parsed: Settings = serde_json::from_value(value).expect("legacy slot must deserialize");
        assert_eq!(parsed.multi_nook_slots[0].provider, None);
        let reserialized = serde_json::to_value(&parsed).expect("serialize back");
        let slot = reserialized["multi_nook_slots"][0]
            .as_object()
            .expect("slot object");
        assert!(
            !slot.contains_key("provider"),
            "an absent provider must not be written back as null"
        );
    }

    #[test]
    fn app_language_deserializes_leniently_and_serializes_null_by_default() {
        let defaults = serde_json::to_value(Settings::default()).expect("serialize defaults");
        assert!(
            defaults.get("app_language").is_some_and(|v| v.is_null()),
            "default app_language must serialize as null so backups restore Auto"
        );

        let mut without = defaults.clone();
        without.as_object_mut().unwrap().remove("app_language");
        let parsed: Settings = serde_json::from_value(without).expect("missing app_language loads");
        assert_eq!(parsed.app_language, None);

        for raw in [
            serde_json::json!(null),
            serde_json::json!(""),
            serde_json::json!("   "),
            serde_json::json!("auto"),
            serde_json::json!("AUTO"),
            serde_json::json!(123),
            serde_json::json!(true),
        ] {
            let mut v = defaults.clone();
            v["app_language"] = raw.clone();
            let s: Settings = serde_json::from_value(v).expect("lenient load");
            assert_eq!(s.app_language, None, "raw={raw:?} must collapse to None");
        }

        let mut fr = defaults;
        fr["app_language"] = serde_json::json!(" fr ");
        let s: Settings = serde_json::from_value(fr).expect("valid language loads");
        assert_eq!(s.app_language.as_deref(), Some("fr"));
    }

    #[test]
    fn cosmetics_looks_round_trip_sanitize_and_protect() {
        let default_json = serde_json::to_value(Settings::default()).unwrap();
        assert!(default_json["cosmetics"].get("looks").is_none());

        let look = CosmeticLook {
            id: "look-1".into(),
            name: "Neon Night".into(),
            twitch_badge: ClosetChoice::Set(ClosetTwitchBadge {
                set_id: "glhf-pledge".into(),
                version: "1".into(),
                title: Some("GLHF".into()),
                image_url: None,
            }),
            seventv_badge: ClosetChoice::Clear,
            seventv_paint: ClosetChoice::Set(ClosetSeventvCosmetic {
                id: "paint-1".into(),
                name: Some("Neon".into()),
                image_url: None,
            }),
            chat_color: ClosetChoice::Set("#1E90FF".into()),
            streamnook_badge: ClosetChoice::Set("founder".into()),
            created_at_ms: 100,
            updated_at_ms: 200,
        };
        let mut s = Settings::default();
        s.cosmetics.looks = vec![look];
        let mut v = serde_json::to_value(&s).unwrap();
        v["cosmetics"]["looks"]
            .as_array_mut()
            .unwrap()
            .push(serde_json::json!({ "broken": true }));
        let parsed: Settings = serde_json::from_value(v).expect("malformed entry never fails load");
        assert_eq!(parsed.cosmetics.looks.len(), 1);
        assert_eq!(parsed.cosmetics.looks[0].id, "look-1");
        assert_eq!(parsed.cosmetics.looks[0].chat_color, ClosetChoice::Set("dodger_blue".into()));
        assert!(!parsed.cosmetics.extra.contains_key("looks"));

        let mut stale = Settings::default();
        stale.adopt_backend_owned(&parsed);
        assert_eq!(stale.cosmetics.looks, parsed.cosmetics.looks);
    }

    #[test]
    fn padding_style_and_emote_modifier_text_round_trip() {
        let base = serde_json::to_value(ChatDesignSettings::default()).unwrap();

        let mut missing = base.clone();
        missing.as_object_mut().unwrap().remove("padding_style");
        missing.as_object_mut().unwrap().remove("show_emote_modifier_text");
        let parsed_missing: ChatDesignSettings = serde_json::from_value(missing).unwrap();
        assert_eq!(parsed_missing.padding_style, "cozy");
        assert!(!parsed_missing.show_emote_modifier_text);

        for invalid in [
            serde_json::Value::Null,
            serde_json::json!(123),
            serde_json::json!(true),
            serde_json::json!("ultra-dense"),
        ] {
            let mut v = base.clone();
            v["padding_style"] = invalid;
            let parsed: ChatDesignSettings = serde_json::from_value(v).unwrap();
            assert_eq!(parsed.padding_style, "cozy");
        }

        for valid in ["cozy", "compact", "twitch"] {
            let mut v = base.clone();
            v["padding_style"] = serde_json::json!(valid);
            v["show_emote_modifier_text"] = serde_json::json!(true);
            let parsed: ChatDesignSettings = serde_json::from_value(v).unwrap();
            assert_eq!(parsed.padding_style, valid);
            assert!(parsed.show_emote_modifier_text);
        }
    }

    #[test]
    fn chat_input_emote_picker_live_search_defaults_true() {
        assert!(ChatInputSettings::default().emote_picker_live_search);
        let empty: ChatInputSettings = serde_json::from_str("{}").unwrap();
        assert!(empty.emote_picker_live_search);
        let disabled: ChatInputSettings = serde_json::from_str(r#"{"emote_picker_live_search": false}"#).unwrap();
        assert!(!disabled.emote_picker_live_search);
    }
}

fn deserialize_app_language<'de, D>(deserializer: D) -> Result<Option<String>, D::Error>
where
    D: serde::Deserializer<'de>,
{
    let raw = serde_json::Value::deserialize(deserializer)?;
    match raw {
        serde_json::Value::String(s) => {
            let trimmed = s.trim();
            if trimmed.is_empty() || trimmed.eq_ignore_ascii_case("auto") {
                Ok(None)
            } else {
                Ok(Some(trimmed.to_string()))
            }
        }
        _ => Ok(None),
    }
}

fn default_timestamp_format() -> String {
    "12h".to_string()
}

fn default_timestamp_position() -> String {
    "inline".to_string()
}

fn default_animate_emotes() -> String {
    "always".to_string()
}

fn default_emote_words() -> String {
    "off".to_string()
}

fn default_backfill_opacity() -> u32 {
    100
}
