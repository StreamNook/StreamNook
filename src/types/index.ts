import type { ProviderCategory, ProviderId } from './providers';
import type { BackendChatMessage } from '../services/twitchChat';

export interface AudioBoostSettings {
  enabled: boolean;
  gain: number; // Makeup gain multiplier applied after compression (1 = unity)
  threshold: number; // dB, level where compression begins
  knee: number; // dB, how gradually compression ramps in around the threshold
  ratio: number; // x:1 compression ratio above the threshold
  attack: number; // seconds to clamp down once over the threshold
  release: number; // seconds to ease back off once under the threshold
}

// Gentle, pleasant defaults: enabling the feature with these values gives an
// immediately nicer, slightly louder and more even mix that the user can tweak.
// Off by default so playback is never touched until the user opts in.
export const DEFAULT_AUDIO_BOOST: AudioBoostSettings = {
  enabled: false,
  gain: 1.5,
  threshold: -30,
  knee: 30,
  ratio: 6,
  attack: 0.003,
  release: 0.25,
};

export interface SongIdSettings {
  // Seconds of audio to fingerprint. Longer is more robust (especially over
  // talking or noise) at the cost of a longer wait before the result.
  capture_seconds: number;
  // Extra capture + lookup attempts when the first finds nothing. Each retry
  // listens again, so a missed window (ad break, quiet moment) gets another shot.
  retries: number;
}

// 10s captures comfortably beat the ~5s minimum for a confident match; one retry
// rescues the occasional miss without a long wait.
export const DEFAULT_SONG_ID: SongIdSettings = {
  capture_seconds: 10,
  retries: 1,
};

export interface VideoPlayerSettings {
  max_buffer_length: number;
  autoplay: boolean;
  muted: boolean;
  volume: number;
  start_quality: number;
  lock_aspect_ratio: boolean;
  cinema_mode?: boolean;
  /** The title bar slides away while a stream or VOD plays in the main
   *  window and comes back when the pointer reaches the top edge. */
  hide_title_bar_while_watching?: boolean;
  audio_boost?: AudioBoostSettings;
  song_id?: SongIdSettings;
  experimental_low_latency?: boolean;
  /** Live-edge gap in displayed seconds; null or absent = automatic per delivery path. */
  ll_target_latency?: number | null;
  /** Set once the low-latency engine has been switched on by default for this install. */
  low_latency_engine_defaulted?: boolean;
  /** Ad-free live playback. Android only; the desktop app resolves through its
   *  plugin seam and ignores both of these. */
  ad_bypass_enabled?: boolean;
  /** Relay bases to prefer, comma or newline separated. Empty = bundled pool. */
  ad_bypass_proxies?: string;
  /**
   * What happens once a playing stream can no longer float. Phones only.
   * Leaving the app always floats the video in picture-in-picture first, where
   * the phone allows it.
   *
   * 'pip'   - closing the window ends the stream (default).
   * 'audio' - Background play: closing the window, or leaving when the video
   *           cannot float, keeps playing on the audio-only rendition behind a
   *           media notification that taps back into the app.
   */
  background_mode?: 'pip' | 'audio';
  /** Phones only (SN-283): leaving the app floats the video in
   *  picture-in-picture. Off goes straight to what Background play says
   *  (the audio, or a pause). Default true. Typed in Rust. */
  pip_on_leave?: boolean;
  /** Phones only: on its side the stream fills a long screen by trimming its
   *  top and bottom (never its sides, at most 1.5x). Set by a pinch on the
   *  video or the Player switch. Default false. Typed in Rust. */
  zoom_to_fill?: boolean;
  /** Phones only (SN-269): on its side, a vertical swipe on the video sets
   *  brightness (left half) or volume (right half). Default true. Typed in Rust. */
  swipe_dials?: boolean;
  /** Phones only (SN-40): a dual-format Twitch stream opens in its vertical
   *  view. Default false. Typed in Rust and backend-owned: only the core's
   *  `change_stream_view` writes it and only the core reads it, so no shell
   *  patches or reads this field. */
  vertical_view?: boolean;
  /** Scroll over the player to adjust volume. Default true. */
  scroll_volume?: boolean;
  /** Scroll down over the player to open the channel About drawer. Default
   *  true. Moves to Shift + scroll down while `scroll_volume` is also on. */
  scroll_about_reveal?: boolean;
  /** A click on the video pauses and plays it (the main player and a
   *  maximized MultiNook tile). Default false: a click only moves focus out of
   *  a text box so the player keys work. Typed in Rust. */
  click_to_pause?: boolean;
  /** Middle-click the player to toggle mute. Default true. */
  middle_click_mute?: boolean;
  /** Middle-click a stream card or sidebar row to open it in MultiNook.
   *  Default true. */
  middle_click_multinook?: boolean;
  /** The keyboard's media keys reach the player. Default true. Off keeps the
   *  app out of the system media controls so the keys go to your music player;
   *  read at launch on Windows, so a change applies on the next start. Typed
   *  in Rust. */
  media_keys?: boolean;
  /** What playing a paused LIVE stream does (SN-247, SN-302). 'resume' (default)
   *  picks up where you paused, and jumps to live once the pause has outlived
   *  the stream's window (about 30 seconds). 'live' always jumps to the live
   *  edge. A VOD always resumes. Typed in Rust. */
  unpause_behavior?: 'resume' | 'live';
  /** Volume moved per wheel notch, 0.01-0.25. Default 0.05. */
  wheel_volume_step?: number;
  /** Reopen a VOD where you left off. Default true. Typed in Rust. */
  resume_vod_playback?: boolean;
  /** Keep Continue Watching and VOD positions the same across your
   *  StreamNook installs (and your place in Twitch's apps). Only applies while
   *  resume_vod_playback is on. Default true. */
  sync_vod_progress?: boolean;
  /** Home's Continue Watching row also shows live streams you left partway
   *  through, opening each recording where you left. Only applies while
   *  resume_vod_playback is on. Default false. Typed in Rust. */
  continue_watching_live?: boolean;
}

export interface CacheSettings {
  enabled: boolean;
  expiry_days: number;
}

export interface StreamlinkSettings {
  stream_timeout: number;          // Native retry budget (seconds)
  retry_streams: number;           // Native retry delay between attempts (seconds)
  /** Request h265 + AV1 in addition to h264. Unlocks Twitch Enhanced
   *  Broadcasting tiers (1440p60 AV1, 720p60 HEVC). Default on. */
  enhanced_codecs?: boolean;
}

export type RecoveryMode = 'Automatic' | 'Relaxed' | 'ManualOnly';

export interface RecoverySettings {
  recovery_mode?: RecoveryMode;
  stale_progress_threshold_seconds?: number;
  streamer_blacklist_duration_seconds?: number;
  campaign_deprioritize_duration_seconds?: number;
  detect_game_category_change?: boolean;
  notify_on_recovery_action?: boolean;
  max_recovery_attempts?: number;
}

export interface PriorityChannel {
  channel_id: string;
  channel_login: string;
  display_name: string;
}

// Chat logging to plain text files: one folder per channel, one file per day.
// Mirrors ChatLoggingSettings on the Rust side, which does the writing.
export interface ChatLoggingSettings {
  enabled?: boolean; // Off by default
  folder?: string; // Custom base folder; empty uses ChatLogs under the app data dir
  channels?: PriorityChannel[]; // Channels to log; empty logs every channel you open
  include_events?: boolean; // Also log subs, raids, announcements, and moderation actions (default: true)
  timestamps?: boolean; // Start each line with the time it was sent (default: true)
}

export interface DropsSettings {
  auto_claim_drops: boolean;
  auto_claim_channel_points: boolean;
  notify_on_drop_available: boolean;
  notify_on_drop_claimed: boolean;
  notify_on_points_claimed: boolean;
  check_interval_seconds: number;
  // Automation settings
  automation_enabled?: boolean;
  priority_games?: string[];
  excluded_games?: string[];
  priority_mode?: 'PriorityOnly' | 'EndingSoonest' | 'LowAvailFirst';
  watch_interval_seconds?: number;
  // Watch token allocation settings
  reserve_token_for_current_stream?: boolean; // Reserve one watch token for current stream (default: true)
  auto_reserve_on_watch?: boolean; // Automatically reserve token when starting a stream (default: true)
  priority_channels?: PriorityChannel[]; // Channels to prioritize for channel points automation
  prefer_favorites?: boolean; // Collect your live favorited channels instead of the priority list (default: false)
  prefer_missing_badges?: boolean; // Work first on campaigns that award a badge you're missing (default: true)
  auto_pick_evolution?: boolean; // Equip a Pokémon line to evolve when none is equipped (default: true)
  collect_missing_badges?: boolean; // Collect every watch-based badge you're missing (default: false)
  keep_running_when_closed?: boolean; // With Missing badges on, closing keeps StreamNook in the tray (default: true)
  start_at_login?: boolean; // With both on, start in the tray at sign-in (default: false; this machine only)
  told_keep_running?: boolean; // Rust-owned: the one-time tray notice was shown
  // Recovery settings
  recovery_settings?: RecoverySettings;
}

export interface DropChannel {
  id: string;
  name: string;
  display_name: string;
  game_name: string;
  viewer_count: number;
  is_live: boolean;
  drops_enabled: boolean;
}

export interface CurrentDropInfo {
  campaign_id: string;
  campaign_name: string;
  drop_id: string;
  drop_name: string;
  drop_image?: string; // Image URL from benefit_edges
  required_minutes: number;
  current_minutes: number;
  game_name: string;
  /** Extra progress wording, e.g. "Day 2 of 3 · 12/20 min today" for multi-day drops. */
  detail?: string;
  /** The game's box art, sized; absent when unknown or the campaign has no category. */
  box_art?: string;
  /** What the reward is, when known. */
  reward_kind?: DropRewardKind;
  /** "3d left" as Rust words it; absent when unknown (then `ends_at` is used). */
  ends_label?: string;
  /** When the campaign ends (ISO), for a source that sends no label. */
  ends_at?: string;
  /** The campaign's watch-time rewards in order, for the hover card's reward strip. */
  tiers?: DropTierPreview[];
}

export type DropRewardKind = 'badge' | 'emote' | 'item';

/** One watch-time reward of the campaign under way, as the hover card draws it. */
export interface DropTierPreview {
  id: string;
  name: string;
  /** '' when the source has none yet (the card fills it from the Drops model). */
  image: string;
  required_minutes: number;
  claimed: boolean;
}

export interface DropsDeviceCodeInfo {
  user_code: string;
  verification_uri: string;
  device_code: string;
  interval: number;
  expires_in: number;
}

export interface DropProgressStatus {
  active: boolean;
  // Every watch-time reward for the watched game/campaign is already earned, so
  // there is nothing left to farm. Distinct from `active: false` (nothing being
  // watched): complete means "done here", so the UI shows a finished state
  // rather than reverting to the idle gift.
  complete?: boolean;
  current_channel: DropChannel | null;
  current_campaign: string | null;
  current_drop: CurrentDropInfo | null;
  eligible_channels: DropChannel[];
  last_update: string;
}

export type ChatBackgroundStyle = 'default' | 'gradient' | 'dots' | 'grid' | 'mesh' | 'vignette';

export interface ChatDesignSettings {
  show_dividers: boolean;
  alternating_backgrounds: boolean;
  chat_background?: ChatBackgroundStyle;
  message_spacing: number; // 0-20 pixels
  padding_style?: 'cozy' | 'compact' | 'twitch';
  font_size: number; // 10-48 pixels
  font_weight: number; // 300-700
  activity_font_size?: number; // 10-28 pixels (MultiChat activity feed rows)
  mention_color: string; // Hex color for @ mentions
  reply_color: string; // Hex color for reply threads
  mention_animation: boolean; // Enable red-shift animation for mentions
  // Keep a mention or reply to you tinted the whole time it is on screen.
  // Typed in Rust (ChatDesignSettings), which owns the default: off.
  mention_hold?: boolean;
  // SN-284: a mention, reply, highlight word or gift to you received live
  // stays pinned at the top of the chat you are reading for
  // pin_mentions_minutes of using StreamNook. Off by default. Typed in Rust
  // (ChatDesignSettings); Rust decides the pins.
  pin_mentions?: boolean;
  // Minutes of use a pin stays: 1-60, default 1; 0 = "Until I close them"
  // (a pin with no clock). Rust clamps anything else.
  pin_mentions_minutes?: number;
  // Most pins at once: 1-25, default 10. The oldest ends for good when a new
  // one would pass it.
  pin_mentions_max?: number;
  show_timestamps?: boolean; // Show timestamp next to each message
  show_timestamp_seconds?: boolean; // Include seconds in timestamps
  timestamp_format?: '12h' | '24h'; // Formatted in Rust; default 12h
  // Where the time sits: leading the name line (default) or on its own line
  // above the message. Typed in Rust too (ChatDesignSettings).
  timestamp_position?: 'inline' | 'own_line';
  emote_scale?: number; // Emote size multiplier (0.5x to 3x). Default 1.
  // Animated emotes: play always (default), only while the row is hovered,
  // or never (first frame). Typed in Rust too; the CDNs serve static files.
  animate_emotes?: 'always' | 'hover' | 'never';
  // Twitch chat GIFs (Tier 2/3 subscribers). Off swaps each for a chip that
  // reveals on click. Typed in Rust too (ChatDesignSettings). Default true.
  show_chat_gifs?: boolean;
  // Drops progress in chat for the channel this account is earning on: the
  // bar above the message box on desktop, the drop card on Android. Typed in
  // Rust too (ChatDesignSettings). Default true.
  show_drops_in_chat?: boolean;
  // Chat GIF size multiplier on the 80px default, 0.5 to 2. Typed and clamped
  // in Rust (ChatDesignSettings.gif_scale). Default 1.
  gif_scale?: number;
  // Opacity of history rows loaded on join, 0-100. Default 100.
  backfill_opacity?: number;
  emote_margin?: number; // Horizontal margin around emotes in rem. Negative values overlap. Default 0.125.
  // Height in pixels of the enlarged emote shown in the hover preview card.
  // Default 96 (one step up from the original fixed 64px preview).
  emote_hover_size?: number;
  // How deleted/moderated messages render. 'strikethrough' is the prior
  // default behavior. 'hidden' fully suppresses the row. 'dimmed' reduces
  // opacity without strike. 'keep' leaves the message rendered as if nothing
  // happened (useful for mods auditing what was said).
  deleted_message_style?: 'strikethrough' | 'hidden' | 'dimmed' | 'keep' | 'italic';
  // Suppress messages flagged as originating from another room in a Twitch
  // shared-chat session. Default false (keep them visible).
  hide_shared_chat?: boolean;
  // Toggle the inline paint render on @mentions in message bodies. Default
  // true (preserves prior always-painted behavior). Off renders the mention
  // chip in the mentioned user's flat color only.
  paint_mentions_in_body?: boolean;
  // Use compact emote tooltips (just the name) instead of the upscaled
  // emote preview. Default false (preview tooltip is the current behavior).
  compact_emote_tooltips?: boolean;
  // The typed word beside each emote, so a sentence of emotes still reads:
  // a small caption under it, the word after it, or a pill of a small emote
  // and the word. Default 'off'. Typed in Rust too (ChatDesignSettings).
  emote_words?: 'off' | 'under' | 'after' | 'chips';
  // Word only the emotes of a message that also has plain words (Rust's
  // metadata.has_words), so emote-only messages stay bare. Default true.
  emote_words_sentences_only?: boolean;
  // Size of the emote's word against its look's own size, 0.6 to 1.4. Typed
  // and held to that range in Rust (ChatDesignSettings). Default 1.
  emote_words_scale?: number;
  // Apply FrankerFaceZ modifier effects (ffzW wide, ffzX/Y flips, ffzRainbow,
  // ...) to the preceding emote, like FFZ's own client. Default true. Off
  // renders modifier emotes as plain overlay emotes instead.
  ffz_emote_effects?: boolean;
  // Apply BetterTTV modifier effects (w! wide, h!/v! flips, c! cursed, p!
  // party, s! shake, l!/r! rotate, z! zero space) to the emote AFTER them,
  // like BetterTTV's own client. Default true. Off renders the modifiers as
  // plain emotes.
  bttv_emote_modifiers?: boolean;
  show_emote_modifier_text?: boolean;
  // Render the last emote of a "Gigantify an Emote" power-up message (msg-id
  // gigantified-emote-message) at 4x below the message body, like Twitch does.
  // Default true. Off renders the emote inline at its normal size.
  giant_emotes?: boolean;
  // Which half of the user card opens first: their recent messages (default) or
  // the profile body. The card switches between the two either way.
  user_card_opens_messages?: boolean;
  // Show an in-chat notice when a channel's 7TV emote set changes live (a mod
  // adds, removes, or renames an emote). Default true.
  seventv_emote_notices?: boolean;
  // Auto-expand inline preview cards for links from trusted domains (YouTube,
  // Twitch, imgur, etc.). Other links stay plain clickable links. Default true.
  link_previews?: boolean;
  // When a link has a preview card, also keep the inline link visible in the
  // message ("Card + link"). When false, the inline link is hidden and only the
  // card is shown ("Clean"). Default false (clean). Ignored when previews are off.
  link_preview_keep_link?: boolean;
  // Show links as a compact host + truncated path label instead of the full
  // raw URL (the full URL stays the click target and hover tooltip). Default true.
  shorten_links?: boolean;
  // Registrable hosts the user has chosen to trust (auto-expand their previews),
  // in addition to the built-in allowlist. Stored stripped of a leading `www.`
  // so an entry matches every subdomain. Managed from Chat settings.
  link_preview_trusted_domains?: string[];
  // When the pinned message is collapsed, 'bar' shows a thin one-line bar (sender
  // + truncated text) you can click to expand; 'hidden' keeps the prior behavior
  // where only the header pin icon remains. Default 'bar'.
  pinned_collapsed_style?: 'bar' | 'hidden';
  // Pinned messages start collapsed to the compact bar when entering a channel;
  // expanding is a per-channel choice that lasts until you switch. Default true.
  pinned_start_collapsed?: boolean;
  // Live polls open collapsed to their header instead of expanded. Independent
  // of `show_polls`, which hides the card entirely. Default false (polls open).
  polls_start_collapsed?: boolean;
  // Live predictions open collapsed to their strip. A prediction already closed
  // and waiting for its result starts collapsed either way. Default false.
  predictions_start_collapsed?: boolean;
  /** Show the Hype Train progress bar at the top of chat while a hype train runs. Default true. */
  show_hype_train?: boolean;
  /** Show confetti bursts when a Hype Train levels up. Default true. */
  hype_confetti?: boolean;
  /** Hype train confetti that landed on the message box fades away on its own. Default false: it stays until brushed away. */
  confetti_auto_clear?: boolean;
  /** Seconds a landed piece of confetti rests before it fades (0 to 15, default 5; 0 disables landing on the message box). */
  confetti_clear_seconds?: number;
  /** The fundraiser card at the top of chat while a channel runs a Twitch Charity fundraiser. Typed in Rust too (ChatDesignSettings.fundraiser_card). Read `?? true`: default on. */
  fundraiser_card?: boolean;
  /** Sound when a live message mentions you: a built-in tone id or `file:<id>`. Absent or empty: no sound. */
  mention_sound?: string;
  /** Mention sound volume, percent of the sound's own level (0-200, default 100). */
  mention_sound_volume?: number;
  /** A reply to one of your messages also plays the mention sound (default true), while `reply_sound` follows it. */
  mention_sound_replies?: boolean;
  /** Sound for a reply to you: absent or empty follows the mention sound, 'none' is silent, else a tone id or `file:<id>`. */
  reply_sound?: string;
  /** Volume of a reply sound of its own, percent (0-200, default 100). */
  reply_sound_volume?: number;
  /** @mention text weight in message bodies (default medium). */
  mention_weight?: 'regular' | 'medium' | 'bold';
  /** @mention slant: inherit (italic inside /me messages, the default), never, or always. */
  mention_italic?: 'inherit' | 'never' | 'always';
  /** /me messages slant (default true); false keeps them upright. */
  action_italic?: boolean;
  /** /me message text wears the chatter's 7TV paint (default false: their Twitch name color, the name keeps its paint). */
  paint_action_text?: boolean;
  /** Keep tinted mention/reply fill shape: 'wash' (left-to-right fade, default) or 'solid' (full dimmed background, SN-789). */
  mention_fill_style?: 'wash' | 'solid';
  /** @mention shape: plain coloured text (default) or a tinted pill. */
  mention_style?: 'plain' | 'pill';
  /** @mention colour. Absent follows the mentioned user's name colour. */
  mention_text_color?: string;
  /** How docked chats are switched in a chat column (default menu). */
  chat_dock_switcher?: 'menu' | 'tabs';
  /** Ticks on the chat scrollbar where marked rows sit (default on). */
  scrollbar_marks?: boolean;
  /** Which mark kinds draw: mention (replies to you included), highlight,
   *  pinned, announcement, sub, redeem, raid, first_time. Rust owns the default. */
  scrollbar_mark_kinds?: string[];
  // --- Username prefix styling (normal messages only; action/"/me" stay plain) ---
  // Glyph rendered between the username and the message body.
  username_separator?: 'none' | 'colon' | 'dot' | 'arrow' | 'pipe' | 'dash';
  // How the username itself is emphasized as a prefix: plain, a thin accent bar
  // before it, a frosted chip/tag, bracketed [name], or a small color dot.
  username_style?: 'plain' | 'bar' | 'chip' | 'brackets' | 'dot';
  // Color source for the separator glyph, accent bar, dot, brackets, and chip
  // tint: the chatter's own color, or the active theme accent.
  username_accent_source?: 'user' | 'theme';
  // Deprecated: superseded by username_separator. Kept so an existing "colon on"
  // setting migrates to username_separator: 'colon'.
  username_colon?: boolean;
  // Readable name colors: 'hsl_loop' (default) nudges a chatter's color
  // lighter on a dark theme (darker on a light one) until it stands out,
  // keeping the hue; 'off' shows colors exactly as set.
  name_color_adjustment?: 'off' | 'hsl_loop';
  // --- Badges ---
  // Native platform badges (Twitch, Kick, YouTube). Default true.
  show_badges?: boolean;
  // Badge size multiplier, 0.5-2.5. Default 1.
  badge_scale?: number;
  // A channel's own moderator and VIP badge art from FrankerFaceZ in place of
  // Twitch's. Rust applies it to the channel badge set. Default true.
  ffz_custom_role_badges?: boolean;
  // 7TV, FFZ, Chatterino and the other add-on badges. Default true.
  show_third_party_badges?: boolean;
  // Add-on badge providers to leave out (lowercase ids: 'streamnook', '7tv',
  // 'ffz', 'bttv', 'chatterino', 'homies', 'moltorino', 'chatsen', 'chatty',
  // 'dankchat', 'limerino', 'jilchat', 'bchat', 'badgehq', 'chatlee'). Default none.
  hidden_badge_providers?: string[];
  // The viewer's badge order (SN-296): badge tier ids, left to right
  // ('platform', '7tv', the chat clients, 'streamnook';
  // src/utils/badgeTierOrder.json). Empty or absent is the default order.
  // Rust owns it with hidden_badge_providers: both change only through
  // edit_settings_list (move, swap, reset) and reset_settings, never through
  // updateSettings. Default [].
  badge_order?: string[];
  // Your own StreamNook badge beside your name on this screen (chat rows,
  // profile headers). False leaves it out here only, for clean screenshots;
  // others still see it. Default true.
  show_own_streamnook_badge?: boolean;
  // How many badges a chat row shows before folding the rest into a "+N"
  // chip that unfolds on hover (tap on phones). 0 shows all. Default 0.
  badge_fold_limit?: number;
  // Set once Rust moved an install from the old default 3 to Show all.
  badge_fold_show_all_adopted?: boolean;
  // StreamNook atmospheres (and the Cologne event look) behind members' chat
  // rows. Off keeps every row plain; profiles still show them. Default true.
  show_chat_atmospheres?: boolean;
  // How a new message arrives: none (default), fade, slide, rise. History
  // rows loaded on join never animate.
  message_entrance?: 'none' | 'fade' | 'slide' | 'rise';
  // Which emoji set draws emoji in messages. Default 'apple'; 'system' uses
  // the device font.
  emoji_style?: 'system' | 'apple' | 'google' | 'twitter' | 'facebook';
  // Show 7TV personal emotes (off renders their text). Default true.
  show_personal_emotes?: boolean;
  blur_unlisted_7tv_emotes?: boolean;
  // Where a gigantified emote sits under the message; 'inline' keeps it in
  // the text at normal size. Default 'center'.
  giant_emote_align?: 'left' | 'center' | 'right' | 'inline';
  // Profile pictures beside names on platforms that send them (YouTube,
  // TikTok). Default true.
  show_avatars?: boolean;
  // Put an @ before every name. Default false.
  show_at_sign?: boolean;
  // How a reply shows its parent: a context line (default), an @name in the
  // body, or nothing.
  reply_style?: 'full' | 'mention' | 'off';
  // Link color (hex); empty uses the theme's link color. Default empty.
  link_color?: string;
  // Underline links. Default true.
  link_underline?: boolean;
  // The hover buttons (delete/timeout/ban in the corner of the hovered
  // message): 'buttons' or 'none'. Default 'buttons'. Rust moves the values
  // left from drag to tiles ('both', 'drag') on load.
  mod_action_style?: 'buttons' | 'none';
  // The slider on a message's left edge: drag right through the timeout steps
  // to Ban, release to apply. Moderators only. Default true.
  mod_slider?: boolean;
  // The slider's steps: Delete first (default true), the timeouts in seconds
  // (default 1m, 5m, 10m, 30m, 1h, 1d, 1w; drawn shortest first), then Ban (default
  // true). The order is fixed so further right is always harsher.
  mod_slider_delete?: boolean;
  mod_slider_timeouts?: number[];
  mod_slider_ban?: boolean;
  // The phones' press-and-hold menu offers Delete, Timeout and Ban (moderators).
  mod_hold_buttons?: boolean;
  // How far the slider's steps sit apart: 18, 22 (default) or 28 px each, the
  // same at every chat width (a narrow chat squeezes them to fit).
  mod_slider_length?: 'short' | 'medium' | 'long';
  // How the slider draws a pull: 'preview' (default; the message stays put,
  // struck through in the step's color, a chip names the step), 'rail' (every
  // step laid out on a rail over the message) or 'capsule' (the message
  // slides aside for a capsule that names the step).
  mod_slider_style?: 'preview' | 'rail' | 'capsule';
  // The phones' swipes the other way round: left moderates (the slider
  // mirrored) and right replies. Default false.
  mod_slider_flipped?: boolean;
  // Line buttons: one-click action buttons at the start of every line a
  // moderator can act on. They take the left edge, so the slider grip is not
  // drawn while they are on. Default false.
  mod_line_buttons?: boolean;
  // The line buttons' own list: Delete (default true), the timeouts in seconds
  // (default 10m; drawn shortest first), then Ban (default true).
  mod_line_delete?: boolean;
  mod_line_timeouts?: number[];
  mod_line_ban?: boolean;
  // When the line buttons show: 'hover' (default; only on the line under the
  // pointer, pushing its text over) or 'always' (on every line).
  mod_line_show?: 'hover' | 'always';
}

export interface HighlightPhrase {
  id: string;
  pattern: string;
  enabled: boolean;
  case_sensitive: boolean;
  whole_word: boolean;
  is_regex: boolean;
  color: string;
  // Optional sound played when the phrase matches. null/undefined = silent.
  sound_id?: string | null;
  sound_volume?: number;
  // Per-phrase cooldown for the sound, in seconds. Default 3.
  cooldown_seconds?: number;
  // Keep tinted: hold the color behind the row while it is on screen, like
  // chat_design.mention_hold does for mentions. Stamped by Rust. Default off.
  hold?: boolean;
}

// A user-supplied audio file usable as a highlight sound. `id` is
// `file:<random>` so it can sit in the same field as the built-in tone ids.
export interface CustomSound {
  id: string;
  name: string;
  path: string;
}

export type StreamnookUserNotifyMode = 'off' | 'island' | 'toast' | 'sound';

export interface StreamnookUserAlert {
  id: string;
  room: string;
  open_key: string;
  watch_url: string;
  provider: string;
  channel: string;
  user_id: string;
  display_name: string;
  member_number: number;
  tier: string;
  body: string;
  mode: 'island' | 'toast' | 'sound' | string;
  silent: boolean;
  arrival_at_ms: number;
}

export interface ChatHighlightSettings {
  phrases: HighlightPhrase[];
  custom_sounds?: CustomSound[];
  built_in?: BuiltInHighlightSettings;
  users?: HighlightUser[];
  badges?: HighlightBadge[];
  streamnook_tier_highlights?: boolean;
  streamnook_user_notify?: StreamnookUserNotifyMode;
  // Global appearance controls applied to every match (phrase / user / badge /
  // built-in event). Sound and title-flash still fire under 'none' — this only
  // governs the in-row visual.
  appearance?: HighlightAppearanceSettings;
}

export type HighlightDisplayStyle = 'standard' | 'solid' | 'minimal' | 'none';

export interface HighlightAppearanceSettings {
  display_style?: HighlightDisplayStyle; // default 'standard'
  opacity?: number; // 0-100, default 20. Modulates the row tint alpha only.
  // When true, any highlight match that arrives while the window is blurred
  // will flash document.title until the window regains focus. Default off.
  flash_title_when_unfocused?: boolean;
}

// Always-highlight specific users. Match by login (case-insensitive). The
// login is what we have at parse time without an extra Helix call, and it's
// stable enough for this UI use (users who change their name infrequently
// will just need the rule updated). User-id binding could be added later.
export interface HighlightUser {
  id: string; // rule id (UUID), not the Twitch user id
  enabled: boolean;
  username: string; // Twitch login, lowercased on save
  color: string;
  sound_id?: string | null;
  sound_volume?: number;
  cooldown_seconds?: number;
  hold?: boolean; // Keep tinted, as on HighlightPhrase
}

// Highlight all messages from users carrying a specific badge. badge_key is
// the IRC tag format `name/version` (e.g. "moderator/1", "subscriber/12").
// A trailing /* matches any version (e.g. "subscriber/*" highlights every
// tier-1 sub regardless of tenure).
export interface HighlightBadge {
  id: string;
  enabled: boolean;
  badge_key: string;
  label?: string; // optional display name for the settings UI
  color: string;
  sound_id?: string | null;
  sound_volume?: number;
  cooldown_seconds?: number;
  hold?: boolean; // Keep tinted, as on HighlightPhrase
}

// Built-in (flag-driven) message highlights. Each event is OFF by default to
// preserve the prior baseline; turning a row on applies a tinted background +
// left border in the configured color whenever the IRC tag is present.
export interface BuiltInHighlightRule {
  // First-time chatters only. 'wash' (default) is the fading tint with a left
  // bar; 'solid' is a full dimmed background with a left bar (SN-789); 'ring'
  // outlines the row in the color instead.
  style?: 'wash' | 'solid' | 'ring';
  // 'ring' only: a faint color-matched fill inside the ring.
  fill?: boolean;
  // A one-shot glint when the row arrives: none (default), sheen, pulse, chase.
  animation?: 'none' | 'sheen' | 'pulse' | 'chase';
  animate_repeat?: boolean;
  enabled: boolean;
  color: string;
}

export interface BuiltInHighlightSettings {
  // first-msg=1 IRC tag. Already shipped pre-2026-05-24 with a hardcoded
  // purple gradient; this entry lets the user re-color (or disable) it.
  first_time_chatter?: BuiltInHighlightRule;
  // returning-chatter=1 IRC tag.
  returning_chatter?: BuiltInHighlightRule;
  // Messages where parsed.user_id === currentUser.user_id.
  self_message?: BuiltInHighlightRule;
  // USERNOTICE msg-id=raid (the raid announcement row itself).
  raider?: BuiltInHighlightRule;
  // Messages from channels/streamers the viewer follows (SN-764).
  followed_users?: BuiltInHighlightRule;
}

// Per-user customization. nickname and color are independent: either can be set
// without the other. Keyed by Twitch user_id (stable across name changes).
export interface UserChatOverride {
  user_id: string;
  // Last-seen real username, captured purely so the Settings UI can show the
  // user "Bob → Robert" without re-fetching. Not load-bearing.
  username?: string;
  nickname?: string | null;
  color?: string | null;
}

export interface ChatCustomizationSettings {
  user_overrides?: Record<string, UserChatOverride>;
}

// User-defined slash command. Trigger is the bare word matched at the start
// (and optionally end) of a message. Expansion is the templated message body.
// Rust expands it (`expand_user_command` in services/slash_dispatch.rs, the
// full placeholder grammar): {N}, {N+}, {*}, {{ }}, and dotted fields
// (user.name, user.id, channel.name, channel.id, stream.title, stream.game,
// stream.uptime).
export interface UserSlashCommand {
  id: string;
  trigger: string;
  expansion: string;
  description?: string;
  enabled: boolean;
  // When true (default), the trigger only matches messages starting with `/`
  // and the leading slash is stripped before matching. When false, the trigger
  // matches plain text and the message body is rewritten in place.
  require_slash?: boolean;
  // When true, the trigger also matches at the END of a message (suffix mode),
  // not just the start. Useful for shortcut catchphrases. Default false.
  also_match_suffix?: boolean;
}

export interface ChatCommandsSettings {
  user_commands: UserSlashCommand[];
}

// ─────────────────────────────────────────────────────────────────────────
// Reminders — messages StreamNook auto-posts into a streamer's chat to nudge
// the broadcaster (or chat) about something. Each reminder pairs one trigger
// with the text to post. The firing engine lives in utils/reminderEngine.ts.
// ─────────────────────────────────────────────────────────────────────────

// The "avenue" that makes a reminder fire.
export type ReminderTriggerType =
  | 'interval' // repeat every N minutes while you're connected to the channel
  | 'delay'    // once, N minutes after you join the channel's chat
  | 'clock'    // once per day, at a local HH:MM time
  | 'uptime'   // once, when the watched stream has been live N minutes
  | 'keyword'; // when an incoming chat message matches a word or phrase

export type ReminderKeywordMatch = 'contains' | 'word' | 'exact';
export type ReminderKeywordFrom = 'anyone' | 'broadcaster' | 'mods';
// Whether a reminder follows whatever channel you're watching, or is pinned to
// one specific channel.
export type ReminderChannelScope = 'current' | 'specific';

export interface Reminder {
  id: string;
  enabled: boolean;
  // Friendly name shown in the list. Falls back to the message when empty.
  label?: string;
  // Text posted to chat. Supports the same {placeholder} grammar as custom
  // commands ({channel}, {stream.title}, {stream.uptime}, etc.) so it can, for
  // example, @mention the streamer.
  message: string;
  trigger: ReminderTriggerType;
  // How many copies to post per fire (1-5). Copies past the first carry the
  // invisible duplicate-bypass suffix so Twitch accepts the repeats.
  repeat_count?: number;
  // Which chat it posts in.
  channel_scope?: ReminderChannelScope;
  channel_login?: string;
  channel_id?: string;
  // Trigger parameters. Only the field matching `trigger` is read. Durations are
  // stored in SECONDS so any amount can be set; the older *_minutes fields are
  // still read as a fallback for reminders made before seconds support.
  interval_seconds?: number;
  delay_seconds?: number;
  clock_time?: string; // "HH:MM", 24-hour local time
  uptime_seconds?: number;
  /** @deprecated read-only fallback — new code writes interval_seconds */
  interval_minutes?: number;
  /** @deprecated read-only fallback — new code writes delay_seconds */
  delay_minutes?: number;
  /** @deprecated read-only fallback — new code writes uptime_seconds */
  uptime_minutes?: number;
  keyword?: string;
  keyword_match?: ReminderKeywordMatch;
  keyword_from?: ReminderKeywordFrom;
  // Smallest gap between keyword fires, so a busy chat can't spam it. Default 5.
  keyword_cooldown_minutes?: number;
}

export interface RemindersSettings {
  reminders: Reminder[];
}

// Chat input QoL options. Both default off — preserve prior behavior.
// 7TV / cosmetic visual controls. Today: paint drop-shadow render mode.
// Default 'all' preserves the prior behavior (whatever shadows the paint
// artist defined render in full). 'one' = first shadow only (faster + less
// busy). 'none' = no shadows (cleanest, best on busy backgrounds).
export interface CosmeticsSettings {
  paint_shadows?: 'all' | 'one' | 'none';
  // Whose picture a person shows: 'seventv' (the picture they set on 7TV,
  // otherwise their platform's) or 'twitch' (always the platform's own; no
  // 7TV picture is looked up). Default 'seventv'. Replaces the old
  // seventv_profile_pictures switch, which Rust reads as the source on load.
  // Mirrored in models/settings.rs (CosmeticsSettings).
  profile_picture_source?: 'seventv' | 'twitch';
  // When a 7TV picture moves: 'always', 'hover' (focal surfaces move, lists
  // on hover) or 'never'. Default 'always'. Separate from motion_mode.
  profile_picture_animation?: 'always' | 'hover' | 'never';
  looks?: import('./cosmeticCloset').CosmeticLook[];
}

// Account automations. Mirrored in models/automations.rs. Rust owns every
// write through the automations commands; a settings page never patches
// `automations` (it is backend-owned), and writes `automation_prefs` field by
// field.
export type AutomationRunState = 'off' | 'test' | 'on';

export interface AutomationAway {
  message: string;
  since_ms: number;
}

export interface Automations {
  version: number;
  run: AutomationRunState;
  /** What Resume returns to; never 'off'. */
  last_active: AutomationRunState;
  /** This device's away; null when clear. */
  away: AutomationAway | null;
  last_away_message: string;
  /** Stored rules, raw. Read them typed (AutomationRule) through the automations commands. */
  rules: unknown[];
  converted_reminders: string[];
}

export interface AutomationPrefs {
  /** 1 to 20. Default 10. */
  sends_per_minute: number;
  /** Default false. */
  other_channels: boolean;
  /** 10 to 600. Default 30. */
  other_channel_gap_seconds: number;
  /** Default true. */
  chat_notes: boolean;
  /** 1 to 30. Default 20. */
  whisper_people_per_day: number;
}

export interface AutomationAccountRef {
  provider: string;
  id: string;
  login: string;
  name: string;
}

export type AutomationMatchMode = 'any_word' | 'all_words' | 'phrase' | 'contains' | 'starts_with' | 'exact' | 'regex';

export interface AutomationTextMatch {
  mode: AutomationMatchMode;
  pattern: string;
  case_sensitive: boolean;
}

/** A chat platform a rule listens on (Rust `Platform`). A rule that posts names exactly one, and only Twitch and Kick can be posted to. */
export type AutomationPlatform = 'twitch' | 'kick' | 'youtube' | 'tiktok';

export type AutomationEventKind =
  | 'sub'
  | 'resub'
  | 'gift'
  | 'gift_bomb'
  | 'raid'
  | 'cheer'
  | 'announcement'
  | 'super_chat'
  | 'super_sticker'
  | 'membership'
  | 'member_gift'
  | 'tiktok_gift'
  | 'tiktok_follow'
  | 'tiktok_share';

export type AutomationBadgeLeg = 'announced' | 'earnable' | 'both';

export interface AutomationBadgeLink {
  preset: 'streamnook' | 'streamdatabase' | 'custom' | 'none';
  custom: string;
  if_not_ready: 'streamnook' | 'no_link';
}

export type AutomationTrigger =
  | { kind: 'message'; text: AutomationTextMatch }
  | { kind: 'mention'; replies_too: boolean }
  | { kind: 'first_message' }
  | {
      kind: 'channel_event';
      events: AutomationEventKind[];
      min_months: number;
      min_gifts: number;
      min_viewers: number;
      min_bits: number;
    }
  | { kind: 'badge_drop'; on: AutomationBadgeLeg; link: AutomationBadgeLink; batch_text: string }
  | { kind: 'whisper'; text: AutomationTextMatch | null }
  | { kind: 'timer'; every_seconds: number; min_messages: number }
  | { kind: 'clock'; at: string; days: AutomationWeekday[] }
  | { kind: 'uptime'; seconds: number; late_ok: boolean }
  | { kind: 'delay'; seconds: number }
  | { kind: 'follow' }
  | { kind: 'reward_redeemed'; reward_id: string | null }
  | { kind: 'poll_started' }
  | { kind: 'prediction_started' }
  | { kind: 'live_change'; online: boolean };

export interface AutomationChannelRef {
  id: string;
  /** Built in Rust: `twitch:login`. */
  key: string;
  room_id: string;
  name: string;
}

export type AutomationChannelScope =
  | { kind: 'own' }
  | { kind: 'these'; list: AutomationChannelRef[] }
  | { kind: 'any_open' }
  | { kind: 'watching' };

export type AutomationSenderRole = 'broadcaster' | 'moderator' | 'vip' | 'subscriber' | 'viewer';

export type AutomationWeekday = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';

export interface AutomationHours {
  /** "HH:MM", local. */
  from: string;
  to: string;
  /** Empty means every day. */
  days: AutomationWeekday[];
}

export interface AutomationConditions {
  /** The platforms the rule listens on; `['twitch']` by default. */
  platforms: AutomationPlatform[];
  channels: AutomationChannelScope;
  roles: AutomationSenderRole[];
  skip_users: string[];
  only_users: string[];
  only_live: boolean;
  only_away: boolean;
  shared_chat: boolean;
  hours: AutomationHours | null;
  /** Post only in a chat a window holds; offered for every rule, set by "Make it a rule". Optional here: Rust always writes it. */
  only_while_open?: boolean;
  /** Set by "Make it a rule" for a "mods" keyword; backend-owned, kept by every save. */
  lead_moderator_excluded?: boolean;
  /** Set by "Make it a rule" for a pinned uptime reminder; backend-owned, kept by every save. */
  only_while_watching?: boolean;
  /** The saved-filter language, chat rows only. */
  expression: string | null;
}

export interface AutomationWhisperTarget {
  user_id: string;
  login: string;
  name: string;
}

export type AutomationAnnounceColor = 'primary' | 'blue' | 'green' | 'orange' | 'purple';

export interface AutomationLine {
  id: string;
  text: string;
}

export type AutomationPick = 'random' | 'shuffle' | 'in_order';

export type AutomationAction =
  | { kind: 'reply'; id: string; texts: AutomationLine[]; pick: AutomationPick; thread: boolean }
  | { kind: 'send'; id: string; to: AutomationChannelRef | null; texts: AutomationLine[]; pick: AutomationPick }
  | {
      kind: 'notify';
      id: string;
      title: string;
      body: string;
      toast: boolean;
      system: boolean;
      sound: string | null;
      /** 0 to 1. */
      volume: number;
    }
  | { kind: 'command'; id: string; line: string }
  | { kind: 'whisper'; id: string; to: AutomationWhisperTarget | null; texts: AutomationLine[]; pick: AutomationPick }
  | { kind: 'timeout'; id: string; seconds: number; reason: string }
  | { kind: 'delete'; id: string }
  | { kind: 'pin'; id: string; seconds: number | null }
  | { kind: 'announce'; id: string; text: string; color: AutomationAnnounceColor }
  | { kind: 'shoutout'; id: string }
  | { kind: 'join_chat'; id: string; channel: AutomationChannelRef }
  | { kind: 'leave_chat'; id: string; channel: AutomationChannelRef }
  | { kind: 'wait'; id: string; seconds: number }
  | { kind: 'log'; id: string; to_file: boolean }
  | { kind: 'speak'; id: string; text: string; on_stream: boolean }
  | { kind: 'highlight'; id: string; color: string };

export interface AutomationLimits {
  rule_cooldown_seconds: number;
  user_cooldown_seconds: number;
  max_per_hour: number;
  max_wait_seconds: number;
}

/** What "Make it a rule" stores so the rule claims as its reminder does. Backend-owned: no editor writes it. */
export interface AutomationClaimAs {
  account_id: string;
  kind: 'interval' | 'delay' | 'clock' | 'uptime' | 'keyword';
  family_hash: string;
  seconds: number;
  cooldown_s: number;
  trigger_kind: string;
  scope_kind: string;
  scope_key: string;
  send_to: string | null;
}

export interface AutomationRule {
  id: string;
  name: string;
  enabled: boolean;
  /** false = Test. */
  live: boolean;
  owner: AutomationAccountRef;
  send_as: AutomationAccountRef;
  when: AutomationTrigger;
  only_if: AutomationConditions;
  actions: AutomationAction[];
  limits: AutomationLimits;
  vary: boolean;
  origin: string | null;
  /** Set only by "Make it a rule"; Rust keeps it across saves while it still applies. Optional here: no client writes it. */
  claim_as?: AutomationClaimAs | null;
  created_ms: number;
  updated_ms: number;
}

export interface AutomationFieldError {
  path: string;
  message: string;
}

// /spam and /pyramid. Mirrored in models/settings.rs (ChatBurstSettings).
export interface ChatBurstSettings {
  // Milliseconds between two lines, 10 to 5000. Default 1000.
  delay_ms?: number;
  // Vary a line that repeats the one before it with invisible characters so
  // Twitch's duplicate filter keeps it. Default true.
  vary_repeats?: boolean;
}

// One docked widget (services/watch_dock.rs DockWidget). Strings, so a list from a newer
// version still loads: kinds as `watch_dock.rs` KINDS names them (older `you_here`,
// `live_pulse`, `together` and `sleep_timer` read as the card they joined); size `small`,
// `medium`, `large`.
export interface DockWidget {
  kind: string;
  size: string;
}

// Chat's share of each large-window layout's split (0.1 to 0.9), as the viewer dragged it.
// Absent is the layout's default (the fold on an iPhone Duo). A and B: chat's share of the
// usable width; D and upright: of the height under the picture's top. Layout C uses
// `fullscreen_chat.width`. Mirrored in models/settings.rs.
export interface WatchDockSplits {
  a?: number;
  b?: number;
  d?: number;
  upright?: number;
  // Two chats at once: the top room's share of the chat column (0.25 to 0.75).
  chats?: number;
}

// The large-window layouts (the open iPhone Duo, iPad) and the widget dock.
// Mirrored in models/settings.rs (WatchDockSettings).
export interface WatchDockSettings {
  // `auto`, `a` (picture and widgets beside chat), `b` (cinema), `c` (chat over the
  // picture) or `d` (stacked). Default `auto`.
  arrangement?: string;
  splits?: WatchDockSplits;
  // The drag handle on each layout's split. Default true.
  handle?: boolean;
  // The docked widgets in order; absent is the fresh install's dock.
  widgets?: DockWidget[];
  // Where a prediction or poll goes: `dock` (the default) or `chat`.
  live_cards?: string;
  // The Commands card's pinned commands in order (`builtin:<name>`, `custom:<trigger>`);
  // absent is the fresh install's pad. Written only by Rust (`dock_command_pad_edit`).
  commands?: string[];
}

// What counts as a mention of you, and which chats keep them quiet.
// Mirrored in models/settings.rs (MentionSettings).
export interface MentionSettings {
  // Your login as a whole word, without the @. Default true.
  match_bare_login?: boolean;
  // Your display name, when it differs from your login. Default true.
  match_display_name?: boolean;
  // Highlight phrases count as mentions (inbox and notifications). Default true.
  highlight_words?: boolean;
  // Room keys (bare Twitch login, provider:slug otherwise) that never notify
  // or reach the inbox.
  muted_channels?: string[];
  // Mentions while you're away: StreamNook's server watches chat in followed
  // channels for your name and replies (services/mention_watch.rs). Default false.
  away_alerts?: boolean;
}

// One entry in the mentions inbox (services/mention_inbox.rs `MentionEntry`).
// Rust files, reads and removes them; the pages only draw them.
// `gift`: someone gifted you a sub (filed from the chat's gift notice).
export type MentionKind = 'mention' | 'reply' | 'word' | 'gift';

/** Where a pin's chat is, when it is not the surface's own chat (Rust
 *  `mention_pins::ChannelMark`). */
export interface MentionPinChannelMark {
  room: string;
  platform: string;
  channel: string;
}

/** One pinned mention as a surface draws it (Rust `mention_pins::PinOut`). */
export interface MentionPin {
  /** The inbox entry (the newest copy of the message): opener data, kind, time. */
  entry: MentionEntry;
  /** The `ChatMessage`-shaped row Rust built from the filed message, with its
   *  badges' art resolved (`badges_resolved`). Drawn by the shell's own row. */
  row: BackendChatMessage;
  channel_mark: MentionPinChannelMark | null;
  /** `running`: counting down; `held`: not counting right now; `none`: until closed. */
  clock: 'running' | 'held' | 'none';
  /** The use time left; null for an until-closed pin. */
  left_ms: number | null;
  /** How many copies of the same message this pin stands for. */
  run: number;
  /** The row's hash: the shell redraws the row when it changes. */
  rev: number;
  /** The row shows its day: it was not filed today. */
  day: boolean;
}

/** `get_mention_pins`: oldest first. */
export interface MentionPins {
  revision: number;
  pins: MentionPin[];
  /** Most at once. */
  max: number;
}

export interface MentionEntry {
  /** The platform's message id. */
  id: string;
  platform: string;
  /** Chat key: bare Twitch login, `provider:slug` otherwise (lowercased). */
  room: string;
  /** What opens this chat (`startStream`): like `room` but keeping the
   *  channel's own case (a YouTube id is case-sensitive). Older entries lack it. */
  open_key?: string;
  /** The channel's own page on its platform (live page or video), for a shell
   *  that cannot show this platform's chat. Older entries lack it. */
  watch_url?: string;
  /** A Twitch login (lowercased), else the slug or id with its own case. */
  channel_login: string;
  channel_id?: string | null;
  sender_id: string;
  sender_login: string;
  sender_name: string;
  sender_color?: string | null;
  text: string;
  kind: MentionKind;
  reply_parent_id?: string | null;
  /** The message a reply answers (yours), on one line. Replies only. */
  reply_parent_text?: string | null;
  at_ms: number;
  read: boolean;
  /** A moderator deleted the message after it was filed. */
  removed: boolean;
  /** The message as the chat drew it, words and emotes in order. Absent on
   *  older entries and on a message with no emote: show `text`. */
  parts?: MentionPart[];
  /** It arrived while its chat was on screen; the desktop island leaves it
   *  out (`get_mention_inbox` with `unseenOnly`). */
  seen_live?: boolean;
}

/** One piece of a filed message (mention_inbox.rs `MentionPart`). */
export type MentionPart =
  | { type: 'text'; text: string }
  | { type: 'emote'; name: string; url: string; is_unlisted?: boolean };

/** The phones' inbox chips (mention_inbox.rs `InboxFilter`; `whispers` once
 *  the whisper store joins the view). */
export type InboxFilterId = 'all' | 'mentions' | 'highlights' | 'whispers';

/** `mention-arrived`: a live entry just filed unread, for the card over the
 *  message bar. */
export interface MentionArrival {
  entry: MentionEntry;
  avatar: string | null;
  /** The pin surface that took this mention as a pin (SN-284), when it pinned:
   *  a surface showing it on screen skips the card, which would say it twice. */
  pin_surface?: string | null;
}

/** `get_mention_inbox` (commands/mention_inbox.rs `MentionPage`). */
export interface MentionPage {
  /** Newest first. */
  entries: MentionEntry[];
  has_more: boolean;
  unread_total: number;
}

// Render / perf controls. All optional with defaults preserving prior behavior.
export interface ChatRenderSettings {
  // Animate the scroll when the user clicks the "Resume" button at the
  // bottom of the chat (a brisk eased glide back to the live bottom).
  // Defaults to on. Auto-scroll on new messages stays instant either way —
  // smooth-scrolling on every PRIVMSG would fight itself in fast chats.
  smooth_scroll_on_resume?: boolean;
  // Max messages held in the local buffer per channel. Default 100.
  // Range 50-1000. Larger = more scrollback at memory cost.
  message_buffer_cap?: number;
  batch_duration_ms?: number;
  // Hover pause (desktop): 'hover' also pauses chat while the mouse moves over
  // it. Default 'scroll' (only scrolling up pauses). Read through
  // utils/hoverPause.ts readHoverPauseConfig, which snaps any other value.
  pause_on?: PauseOn;
  // How long chat waits after the mouse stops or leaves before it moves again,
  // in ms: 250, 500, 750, 1000, 2500 or 5000. Default 750. A number.
  pause_resume_ms?: number;
  pause_hold_while_hovered?: boolean;
}

/** What pauses chat: scrolling up only, or also a mouse moving over it. */
export type PauseOn = 'scroll' | 'hover';

export interface ImageUploaderSettings {
  // Paste upload (desktop): an image pasted into the message box uploads.
  enabled?: boolean;
  // The emote menu's Images section. Default true.
  show_in_menu?: boolean;
  // A preset id from Rust services/image_upload.rs (nuuls, kappa, imgdrip,
  // catbox, litterbox, uguu) or "custom" for the fields below.
  preset?: string;
  // Extra text form fields some hosts require, url-encoded "k=v&k2=v2".
  extra_fields?: string;
  // Multipart POST target for a custom host.
  url?: string;
  // Form field name for the file.
  form_field?: string;
  // Where the link is in the reply: empty = the body is the link, a dotted
  // JSON path (data.link) or a {field} template ({link}{ext}).
  response_path?: string;
  // How the Images tab shows uploads: "grid" (pictures) or "list" (details).
  view?: 'grid' | 'list';
}

/** One upload (`upload_chat_image`, `reupload_image`, the panel's groups). */
export interface UploadedImage {
  url: string;
  width: number;
  height: number;
  /** The host key it went to. */
  host: string;
  /** When its link stops working (ms since the epoch), if it does. */
  expires_ms?: number;
  /** "2 days left", "Expired"; absent for a link that lasts. */
  time_left?: string;
  expired: boolean;
  /** A kept copy can be sent again for a fresh link. */
  can_reupload: boolean;
  /** The kept copy on disk, drawn in place of a dead link. */
  copy_path?: string;
  /** The small picture on disk, which is what the Images section draws. */
  thumb_path?: string;
  /** Less than a day left on the link. */
  urgent: boolean;
  uploaded_ms: number;
  /** "2 hours ago". */
  uploaded: string;
  /** "Oct 21, 3:40 PM". */
  uploaded_at: string;
  /** "Expires Oct 23, 3:40 PM (2 days left)", "Kept indefinitely", ... */
  expiry: string;
  /** "1920 × 1080 · PNG · 1.4 MB". */
  details: string;
}

/** One image host StreamNook can upload to (`image_upload_hosts`). */
export interface UploadHost {
  id: string;
  label: string;
  /** The name on the Images tab's host tabs. */
  short: string;
  note: string;
  max_mb: number;
  /** Deleting an upload deletes the file there too. */
  deletes_from_host: boolean;
  /** Its links stop working after a while. */
  expires: boolean;
  /** How long its links last, when the host says (Litterbox 72, uguu 3). */
  lifetime_hours?: number | null;
}

/** The uploads to one host, newest first. */
export interface UploadGroup {
  host: UploadHost;
  items: UploadedImage[];
}

/** The emote menu's Images section (`image_upload_panel`). */
export interface ImageUploadPanel {
  /** Where the next upload goes. */
  host: UploadHost;
  hosts: UploadHost[];
  needs_consent: boolean;
  /** Uploads by host, the host used most recently first. */
  groups: UploadGroup[];
  /** "48 MB on this device": what the kept files take. */
  storage: string;
  /** The folder can be shown in the file manager (desktop). */
  can_open_folder: boolean;
}

export type DefaultEmoteTab = 'auto' | 'recent' | 'favorites' | 'emoji' | 'twitch' | '7tv' | 'bttv' | 'ffz';

export interface ChatInputSettings {
  // Append an invisible suffix when sending the same message twice in a row,
  // so Twitch's duplicate-message rejection doesn't eat the second send.
  bypass_duplicate?: boolean;
  // Image uploads: the emote menu's Images section, paste upload and the host.
  image_uploader?: ImageUploaderSettings;
  // Ctrl+Enter sends the message AND keeps it in the input box. Plain Enter
  // still sends + clears like normal.
  quick_send?: boolean;
  // Emote tab completion in the chat input. Tab cycles forward through
  // matching emotes/chatters, Shift+Tab cycles back. Match mode is read by Rust
  // too (emote_match.rs).
  emote_tab_complete_enabled?: boolean;
  emote_tab_complete_match_mode?: 'starts_with' | 'includes';
  emote_colon_match_mode?: 'starts_with' | 'includes';
  emote_tab_complete_include_chatters?: boolean;
  // Phones: suggestions only for a word that starts with ":" (emotes) or "@"
  // (chatters); a plain word gets none. Rust decides (emote_match.rs
  // fill_gate). Defaults to off.
  emote_suggest_colon_only?: boolean;
  // What Tab opens: the inline carousel (complete in place, Tab again cycles;
  // the default) or the emote list (narrows as you type). Never both.
  emote_tab_style?: 'carousel' | 'list';
  // Typing ":" plus a letter opens the emote list. Defaults to on.
  emote_colon_search_enabled?: boolean;
  // Desktop: show matching emotes automatically while typing plain words (3+ chars),
  // without needing a leading ":" first (SN-764). Defaults to off.
  emote_suggest_on_type?: boolean;
  emote_picker_live_search?: boolean;
  // Scale the chat input box text to match `chat_design.font_size` (SN-764). Defaults to off.
  match_chat_font_size?: boolean;
  // Show a compact preview of recognized emotes typed in the chat input box (SN-764). Defaults to on.
  show_emote_preview?: boolean;
  // Underline misspelled words in the composer and offer corrections on
  // right-click. Replaces the webview's own spell check, which flags every
  // emote name and every login because it has never seen Twitch chat.
  // Defaults to on.
  spellcheck_enabled?: boolean;
  // Words taught from the right-click menu. Stored lowercase.
  spellcheck_custom_words?: string[];
  // Chrome around the composer, for people who want the row as bare as
  // possible. All default to showing.
  hide_placeholder?: boolean;
  hide_emote_button?: boolean;
  default_emote_tab?: DefaultEmoteTab;
  hide_points_balance?: boolean;
  // Show the wallet's balances (channel points, bits) beside its button
  // instead of only on hover. Ignored while hide_points_balance is on.
  show_points_balance_inline?: boolean;
  hide_bits_balance?: boolean;
  // Which gains rise off the wallet button as a "+N": every gain (the
  // default) or only the bonus chest.
  wallet_gains?: 'all' | 'chest';
  // Show the channel's chat modes (emote-only, followers-only, slow mode...)
  // in the message box while they are on. Typed in Rust
  // (models/settings.rs ChatInputSettings), which owns the default: on.
  show_room_modes?: boolean;
  // Which end of the phones' message bar the inbox button takes: left (the
  // default, the chat menu on the right) or right (the pair mirrored). Typed
  // in Rust (models/settings.rs ChatInputSettings), which owns the default.
  inbox_button_side?: 'left' | 'right';
  // How the modes show: named in place of "Send a message" only while one
  // holds you back (the default), or one chip at the box's edge whenever a
  // mode is on. Typed in Rust beside show_room_modes.
  room_modes_style?: 'chip' | 'prompt';
  // Backend-owned: set once the install moved from the chip to the prompt.
  room_modes_prompt_adopted?: boolean;
}

// Screen anchor a toast popup appears at. Mirrors the Rust `toast_position`
// string field; keep the two in sync.
export type ToastPosition =
  | 'top-left'
  | 'top-center'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right';

export const DEFAULT_TOAST_POSITION: ToastPosition = 'bottom-right';
// Default gap from the anchored top/bottom edge, in px. Lifts toasts clear of
// the chat input (which sits in the bottom-right corner) out of the box.
export const DEFAULT_TOAST_EDGE_OFFSET = 72;

/** Identity for a favorited channel, so an unfollowed favorite can still be
 *  drawn while it is offline. Mirrors the Rust `FavoriteChannel`. */
export interface FavoriteChannel {
  /** The key used in favorite_streamers: a Twitch numeric user id, or a
   *  composite `provider:channel`. See utils/favorites. */
  id: string;
  provider: ProviderId;
  /** Login / slug / @handle / UC id: what chat and playback address. */
  channel: string;
  display_name?: string;
  avatar?: string;
  added_at?: string;
}

export interface LiveNotificationSettings {
  enabled: boolean;
  play_sound: boolean;
  sound_type?: string; // a built-in tone id (BUILT_IN_SOUNDS) or `file:<id>`
  /** Notification sound volume, percent of the sound's own level (0-200, default 100). */
  sound_volume?: number;
  // Notification type toggles
  show_live_notifications?: boolean;
  // Go-live notifications for FAVORITED channels, which may not be followed.
  // Separate from show_live_notifications so a long favorites list can be
  // silenced without losing notifications for the channels you follow.
  show_favorite_live_notifications?: boolean;
  // A live FAVORITED channel switches category. Off until turned on.
  show_favorite_category_notifications?: boolean;
  // A Twitch go-live shows the streamer's own go-live message instead of the
  // stream title, when they set one. Off by default.
  streamer_go_live_text?: boolean;
  show_whisper_notifications?: boolean;
  show_update_notifications?: boolean;
  show_drops_notifications?: boolean;
  show_favorite_drops_notifications?: boolean; // Notify on startup when favorited categories have new drops
  show_channel_points_notifications?: boolean;
  show_badge_notifications?: boolean;
  // Gift subs you RECEIVE. Polled from Twitch's own notification feed, which
  // is the only source for them: EventSub's gift subscription authorizes as
  // the broadcaster, and the push socket's sub-gift topic is channel-scoped.
  show_gift_sub_notifications?: boolean;
  // Rewards Twitch names for your account, off the same feed: a badge you
  // earned, a drop reward waiting to be claimed.
  show_twitch_reward_notifications?: boolean;
  // Someone mentions you, or replies to you, in a Twitch chat you joined,
  // while StreamNook is not the window in use (Rust: services/mention_notify.rs).
  show_mention_notifications?: boolean;
  // Extras on the Windows channel points notification (Rust
  // services/points_notify.rs), off by default: a Rewards button with a
  // right-click way to these settings, and a bar toward the next reward.
  points_rewards_button?: boolean;
  points_next_reward?: boolean;
  // A notification when a prediction opens on a watched channel while
  // StreamNook is not the window in use. Off by default.
  show_prediction_notifications?: boolean;
  // Notification method toggles (Dynamic Island vs Toast)
  use_dynamic_island?: boolean;
  use_toast?: boolean;
  // System notifications: Windows / macOS / Linux desktop notifications while
  // StreamNook is not the window in use (Rust services/system_notify.rs); the
  // phone keeps it on, the system shade being its delivery surface.
  use_native_notifications?: boolean;
  // Left from an earlier desktop attempt; nothing reads it.
  native_only_when_unfocused?: boolean;
  // Quick update: clicking update toast immediately starts update
  quick_update_on_toast?: boolean;
  // Toast placement: anchor + distance from the anchored top/bottom edge (px)
  toast_position?: ToastPosition;
  toast_edge_offset?: number;
  // Android background delivery. The in-app path needs a live WebView, so these
  // drive the WorkManager poll that keeps notifications arriving once the app is
  // closed. Desktop never reads them.
  background_checks?: boolean;
  background_interval_minutes?: number;
  // Android instant push (FCM) registration. Desktop never reads it.
  push_notifications?: boolean;
  // Channel logins excluded from live alerts. Empty means everything you follow
  // notifies, so an upgrade changes nothing until a channel is opted out.
  muted_live_channels?: string[];
  // Small notices, each on its own switch (src/utils/notices.ts, Rust
  // services/notice_types.json). Absent means on.
  notice_welcome_back?: boolean;
  notice_drop_claimed?: boolean;
  notice_copied?: boolean;
  notice_quality_changed?: boolean;
  notice_stream_restarted?: boolean;
  notice_vod_resumed?: boolean;
}

export type AutoSwitchMode = 'same_category' | 'followed_streams';

export interface AutoSwitchSettings {
  enabled: boolean;
  mode: AutoSwitchMode;         // 'same_category' = switch to stream in same game, 'followed_streams' = switch to a followed streamer
  show_notification: boolean;   // Show toast when auto-switching
  auto_redirect_on_raid?: boolean; // Automatically follow raids to the target channel
  stay_in_offline_chat?: boolean;  // Do not auto-switch if stream goes offline, instead fallback to offline chat mode
  priority_channels?: string[];    // Ordered Twitch logins preferred when mode === 'followed_streams' (SN-760)
}

export interface QueuedStream {
  provider: string;
  login: string;
  userId?: string;
  userName?: string;
  profileImageUrl?: string;
  addedAtMs?: number;
}

export interface StreamQueueSettings {
  items: QueuedStream[];
  advance_on_offline: boolean;
  advance_on_category_change: boolean;
  skip_offline: boolean;
}

export interface QueuedStreamStatus {
  key: string;
  provider: string;
  login: string;
  isLive: boolean;
  title?: string | null;
  gameName?: string | null;
  viewerCount?: number | null;
  profileImageUrl?: string | null;
  userName?: string | null;
}

// Compact View Presets
export interface CompactViewPreset {
  id: string;              // Unique identifier (e.g., 'preset-1080x608' or 'custom-1')
  name: string;            // Display name (e.g., "1080p Second Monitor")
  width: number;           // Window width in pixels
  height: number;          // Window height in pixels (excluding title bar)
  isBuiltIn: boolean;      // true for built-in presets, false for custom
}

export interface CompactViewSettings {
  selectedPresetId: string;           // Currently selected preset ID
  customPresets: CompactViewPreset[]; // User-defined custom presets
}

// Custom Theme Types
export interface CustomThemeColor {
  value: string;      // hex (#rrggbb) format
  opacity: number;    // 0-100 for colors that support opacity
}

export interface CustomThemePalette {
  // Core colors
  background: CustomThemeColor;
  backgroundSecondary: CustomThemeColor;
  backgroundTertiary: CustomThemeColor;
  
  // Surface colors
  surface: CustomThemeColor;
  surfaceHover: CustomThemeColor;
  surfaceActive: CustomThemeColor;
  
  // Text colors
  textPrimary: CustomThemeColor;
  textSecondary: CustomThemeColor;
  textMuted: CustomThemeColor;
  
  // Accent colors
  accent: CustomThemeColor;
  accentHover: CustomThemeColor;
  accentMuted: CustomThemeColor;
  /** Written by Rust on load (theme_palette::lift_custom_themes): the accent
   *  floored to 3:1 on the theme's raised surface. Absent on an older save. */
  accentOnSurface?: CustomThemeColor;

  // Border colors
  border: CustomThemeColor;
  borderLight: CustomThemeColor;
  borderSubtle: CustomThemeColor;
  
  // Semantic colors
  success: CustomThemeColor;
  warning: CustomThemeColor;
  error: CustomThemeColor;
  info: CustomThemeColor;
  
  // Special colors
  scrollbarThumb: CustomThemeColor;
  scrollbarTrack: CustomThemeColor;
  
  // Glass effect opacities (stored as decimal string, e.g., "0.15")
  glassOpacity: string;
  glassHoverOpacity: string;
  glassActiveOpacity: string;
  
  // Highlight colors
  highlight: {
    pink: CustomThemeColor;
    purple: CustomThemeColor;
    blue: CustomThemeColor;
    cyan: CustomThemeColor;
    green: CustomThemeColor;
    yellow: CustomThemeColor;
    orange: CustomThemeColor;
    red: CustomThemeColor;
  };
}

export interface CustomTheme {
  id: string;         // unique identifier (e.g., 'custom-1704567890')
  name: string;       // user-defined name
  createdAt: number;  // timestamp
  updatedAt: number;  // timestamp
  palette: CustomThemePalette;
}

/** What Rust reports about a Twitch tile's channel (services/multi_nook_meta.rs). */
export interface MultiNookTileMeta {
  login: string;
  live: boolean;
  title: string | null;
  game_name: string | null;
  /** The live stream's tags as Rust knows them; null when not known (offline,
   *  or a signed-out row whose tags could not be read), which keeps the slot's. */
  tags: string[] | null;
  broadcaster_type: string | null;
  /** The channel's account, looked up once per session: fills a saved grid's
   *  missing id and name and replaces an expired avatar. */
  user_id: string | null;
  display_name: string | null;
  profile_image_url: string | null;
  started_at?: string | null;
}

export type MultiNookLayoutMode = 'grid' | 'main_row' | 'main_column' | 'sliced' | 'pip';

export interface MultiNookPipRect {
  x: number;
  y: number;
  w: number;
}

export interface MultiNookLayout {
  mode: MultiNookLayoutMode;
  strip_share: number;
  small_quality_cap: number | null;
  col_weights?: number[];
  row_weights?: number[];
  slice_video_share?: number;
  pip_rects?: Record<string, MultiNookPipRect>;
}

export const DEFAULT_MULTI_NOOK_LAYOUT: MultiNookLayout = { mode: 'grid', strip_share: 0.25, small_quality_cap: null };

export interface MultiNookSlot {
  id: string;             // Unique identifier for the slot (e.g., cell-1)
  // The platform this tile is on. ABSENT MEANS TWITCH, matching the bare-key
  // convention in utils/providerKey.ts, so grids saved before this field keep
  // loading untouched. The Rust MultiNookSlot must name this field too: that
  // struct is typed on Settings and never reaches the `extra` catch-all, so a
  // key it does not know is dropped on save (see its `quality` comment).
  provider?: ProviderId;
  channelLogin: string;   // The channel's login/slug on `provider`
  channelId?: string;     // The platform user ID for chat connection mapping
  channelName?: string;   // The capitalization-correct display name
  volume: number;         // 0.0 to 1.0
  muted: boolean;         // Mute state
  /** Muted by you on the tile itself (its player), not by focus. Focus,
   *  promote, maximize, dock and undock never unmute it; your own unmute on
   *  the tile clears it. Saved with the grid (Rust `held_muted`). */
  heldMuted?: boolean;
  isFocused: boolean;     // Whether this stream has focus (unmuted while all others are muted)
  streamUrl?: string;     // The local proxy URL (ephemeral, not saved)
  isMinimized?: boolean;  // Whether the stream is tucked into the tray to save grid space
  profileImageUrl?: string; // Cache of the channel's profile avatar
  gameName?: string;         // Current stream category (for rich presence majority game)
  quality?: string;          // Preferred Streamlink quality for this tile (defaults to 'best')
  loadError?: boolean;       // Ephemeral: the proxy failed to start (offline/unreachable). Not persisted.
  offline?: boolean;         // Ephemeral: Rust's live check (Twitch tiles) says the channel is not streaming; undefined until it answers. Not persisted.
  title?: string;            // Ephemeral: current stream title, refreshed from Helix while the grid is open. Not persisted, since a saved title goes stale the moment the streamer edits it.
  tags?: string[];           // Ephemeral: the live stream's tags (multi-nook://meta), drawn under a full tile's title. Not persisted, like the title.
  broadcasterType?: string;  // Ephemeral: 'partner' | 'affiliate' | ''. Drives the verified mark on the tile. Resolved from helix/users, which every slot-creating path already calls.
  raid?: MultiNookRaid;      // Ephemeral: the channel this tile's streamer raided. Covers the tile with a card until dismissed. Not persisted.
  startedCap?: number | null; // Ephemeral: the small-tile cap this tile's stream was started under (null = its own quality). A change means a restart. Not persisted.
  startedAt?: string;
  audioBoost?: AudioBoostSettings; // This tile's own Audio Boost. Absent: the tile uses the player's video_player.audio_boost until it is changed on the tile. Named on the Rust MultiNookSlot too.
  poppedOut?: boolean;
}

export interface NookPopoutSeed {
  slotId: string;
  provider: ProviderId;
  channelLogin: string;
  channelId?: string;
  channelName?: string;
  profileImageUrl?: string;
  title?: string;
  gameName?: string;
  broadcasterType?: string;
  streamUrl?: string;
  volume: number;
  muted: boolean;
  allMuted: boolean;
  quality?: string;
  startedAt?: string;
  offline?: boolean;
  loadError?: boolean;
  raid?: MultiNookRaid;
}

export type NookPopoutAction =
  | { kind: 'remove' }
  | { kind: 'retry' }
  | { kind: 'change_quality'; quality: string }
  | { kind: 'add_raid_target' }
  | { kind: 'dismiss_raid' };

/** A raid out of a MultiNook tile, as Rust emits it on `multi-nook://raid`
 *  (services/multi_nook_raids.rs). `source_id` is the tile's channel. */
export interface MultiNookRaid {
  source_id: string;
  target_id: string;
  target_login: string;
  target_name: string;
  target_image?: string | null;
  target_title?: string | null;
}

/** A single channel stored inside a MultiNook preset. Deliberately a lean subset
 *  of MultiNookSlot. A preset records *which* channels to open, not transient
 *  view state (volume/mute/focus/minimize), which is re-derived on load. */
export interface MultiNookPresetChannel {
  provider?: ProviderId;     // Platform; absent means Twitch, as on MultiNookSlot
  channelLogin: string;      // The channel's login/slug on `provider` (canonical key)
  channelId?: string;        // Platform user ID, cached for instant chat mapping on load
  channelName?: string;      // Capitalization-correct display name for the preset UI
  profileImageUrl?: string;  // Cached avatar so preset rows render without a network hit
  quality?: string;          // Preferred Streamlink quality carried into the loaded tile
  audioBoost?: AudioBoostSettings; // The tile's own Audio Boost, carried into the loaded tile like quality
}

/** Visual icon for a MultiNook preset: either a Twitch game category's box art or
 *  one of the preset's channel avatars. Absent means fall back to the default
 *  overlapping avatar stack built from the preset's channels. */
export interface MultiNookPresetIcon {
  type: 'game' | 'channel';
  imageUrl: string;  // Ready-to-render image (box art at a fixed size, or an avatar)
  label?: string;    // Game name or channel display name, used for alt text
}

/** A named, reusable set of channels the user can open into the MultiNook grid in
 *  one click (e.g. "FNCS", "ALGS"). Presets are pure data: they hold no live
 *  proxies or players, so unloaded presets consume nothing at runtime. */
export interface MultiNookPreset {
  id: string;                       // Stable unique id (e.g. preset-<timestamp>)
  name: string;                     // User-facing label
  channels: MultiNookPresetChannel[];
  icon?: MultiNookPresetIcon;       // Optional custom icon; default is the avatar stack
  layout?: MultiNookLayout;         // The layout it was saved with; absent keeps whatever layout is current
  createdAt: number;                // Epoch ms, for stable default ordering
  updatedAt: number;                // Epoch ms, bumped on every edit
}

/** Customizable keyboard shortcut overrides. Maps a bindable-command id to its
 *  user-assigned chord strings (e.g. { 'player.mute': ['M', 'Ctrl+M'] }). Absent
 *  ids fall back to the code-defined defaults; an explicit empty array means the
 *  user intentionally cleared all binds for that command. */
export type KeybindingOverrides = Record<string, string[]>;

// Animation level for the whole UI (Interface > Motion). 'full' animates
// everything; 'reduced' keeps quick fades but drops movement; 'off' is instant.
export type MotionMode = 'full' | 'reduced' | 'off';

// When Performance mode (Interface > Performance mode) draws the cheap look:
// never, while StreamNook is not the app in front, or always.
export type PerformanceMode = 'off' | 'background' | 'always';

// Which of the two floating chat cards sits on top when both are live. Twitch
// allows a poll and a prediction to run at once, so both stack either way.
export type ChatOverlayOrder = 'prediction-first' | 'poll-first';

// How strictly two messages must match to count as a repeat. 'normalized' also
// folds case, spacing and trailing punctuation, so "LULW!!" joins "lulw".
export type RepeatMatchMode = 'exact' | 'normalized';

// What to do with a run of identical messages. 'collapse' keeps the first and
// folds the rest into its counter; 'label' leaves every message in place and
// just numbers them; 'off' disables detection entirely.
export type RepeatDisplayMode = 'collapse' | 'label' | 'off';

// Folding runs of the same message (a copypasta wave, or 30 people posting one
// emote) into a single row with a count. Matching is cross-user.
export interface MessageRepeatSettings {
  mode?: RepeatDisplayMode;
  match?: RepeatMatchMode;
  // Copies needed before the counter appears. 2 shows "x2" on the first repeat.
  threshold?: number;
  // How long after the first message a copy still joins its run, in seconds.
  window_seconds?: number;
  // Counter colour. Empty falls back to the muted chat text colour.
  color?: string;
  // Never fold messages from the broadcaster, moderators or VIPs.
  exempt_privileged?: boolean;
  // Keep every message visible in channels where you're a moderator, so a
  // hidden copy can never be a message you needed to action.
  keep_all_when_moderator?: boolean;
}

// Hiding chat from chosen users and known bots. Names match the stream
// overlay's blocklist dialect: case-insensitive, leading @ stripped, matched
// against login OR display name. Per-channel keys are composite provider keys
// (`makeKey`, e.g. `twitch:xqc`); utils/chatFilters.ts owns the matching.
/** One command pattern to hide: "!" as a prefix hides every !command; "!drops"
 *  as exact hides only that word at the start of a message. */
export interface CommandFilter {
  value: string;
  mode: 'prefix' | 'exact';
}

export type ChatEventCategory = 'subscription' | 'gift' | 'raid' | 'cheer' | 'milestone' | 'follow' | 'announcement';

export interface ChatEventSettings {
  // 'cards' (default): the tinted event cards. 'outline': a ring in the event
  // color on a plain row. 'plain': the row with no decoration.
  event_style?: 'cards' | 'outline' | 'plain';
  // Ring color for 'outline'; empty follows the theme accent.
  event_outline_color?: string;
  // A one-shot glint on each event row: none (default), sheen, pulse, chase.
  event_animation?: 'none' | 'sheen' | 'pulse' | 'chase';
  // Keep the glint cycling instead of playing once.
  event_animate_repeat?: boolean;
  // A Twitch cheer as its own card (default) or as an ordinary message.
  cheer_display?: 'card' | 'message';
  // Hex tint of channel points rows (Highlight My Message, rewards that post
  // to chat); empty keeps the theme's cyan and blue.
  redemption_color?: string;
  // How channel points rows wear that tint (SN-281): 'gradient' (default, the
  // banded wash), 'solid' (one even tint), 'edge' (a bar down the left side
  // over a faint tint).
  redemption_style?: 'gradient' | 'solid' | 'edge';
  // Show Super Chat amounts converted to this currency code; empty = as sent.
  superchat_currency?: string;
  // Event categories to leave out, keyed "provider:category" (e.g. "twitch:gift").
  hidden_provider_events?: string[];
  // Custom wording per category with {tokens}; a template that names a token
  // the event lacks is skipped in favour of the platform's wording.
  event_templates?: Partial<Record<ChatEventCategory, string>>;
}

export interface ChatFilterSettings {
  // Hide well-known bots (StreamElements, Nightbot, ...) in every channel.
  hide_bots?: boolean;
  // Hidden everywhere, on every platform.
  hidden_users?: string[];
  // Hidden only in one channel: composite channel key -> names.
  per_channel?: Record<string, string[]>;
  // Phrases that hide a message everywhere. Evaluated in Rust
  // (services/chat_rules.rs) before the message reaches any window.
  ignored_phrases?: IgnoredPhrase[];
  // Hide messages that are bot commands (start with a pattern below). Default off.
  hide_commands?: boolean;
  // The command patterns; defaults to a single "!" prefix when empty.
  command_filters?: CommandFilter[];
}

export interface IgnoredPhrase {
  id: string;
  pattern: string;
  enabled: boolean;
  case_sensitive?: boolean;
  whole_word?: boolean;
  is_regex?: boolean;
}

// A saved message filter in Chatterino's expression syntax, evaluated in
// Rust for every message. Panes bind to a filter id and show only rows the
// engine stamped with it (metadata.filter_ids).
export interface SavedChatFilter {
  id: string;
  name: string;
  expr: string;
  enabled: boolean;
}

// Rust-owned chat query engine settings: saved filters and the per-channel
// search history cap (default 1000, range 200-5000).
export interface ChatQuerySettings {
  filters?: SavedChatFilter[];
  history_cap?: number;
}

export type ChatProfileIcon =
  | 'eye'
  | 'broadcast'
  | 'shield'
  | 'lightning'
  | 'sparkle'
  | 'sliders';

export interface ChatProfileOverrides {
  font_size?: number;
  message_spacing?: number;
  show_timestamps?: boolean;
  show_badges?: boolean;
  animate_emotes?: 'always' | 'hover' | 'never';
  emote_words?: 'off' | 'under' | 'after' | 'chips';
  deleted_message_style?: 'strikethrough' | 'hidden' | 'dimmed' | 'italic' | 'keep';
  repeat_mode?: RepeatDisplayMode;
  show_hype_train?: boolean;
  highlight_display_style?: HighlightDisplayStyle;
  hide_shared_chat?: boolean;
  hidden_provider_events?: string[];
  show_mod_messages?: boolean;
  mod_line_buttons?: boolean;
  mute_highlight_sounds?: boolean;
  hide_bots?: boolean;
  hide_commands?: boolean;
  filter_preset?: string;
}

export interface ChatProfile {
  id: string;
  name: string;
  icon: string;
  color?: string | null;
  builtin?: boolean;
  overrides: ChatProfileOverrides;
}

export interface ChatProfilesSettings {
  active_id: string | null;
  auto_streaming_profile_id: string | null;
  profiles: ChatProfile[];
}

export type ChatTranslationEngine = 'google_gtx' | 'libretranslate' | 'deepl';

export interface ChatTranslationSettings {
  target_language: string;
  engine: ChatTranslationEngine;
  custom_endpoint: string;
  auto_translate_global: boolean;
  auto_translate_channels: string[];
  show_translate_button: boolean;
}

// Which rows the chat user card shows. Everything defaults to on, so a user
// who never opens this sees the card exactly as it has always looked.
export interface UserCardSettings {
  show_join_date?: boolean;
  show_followage?: boolean;
  show_follows_count?: boolean;
  show_past_subscriber?: boolean;
  show_last_live?: boolean;
  show_chatter_count?: boolean;
  // Append "(6y ago)" next to the join date, followage and sub tenure.
  show_relative_time?: boolean;
  // Link out to the user's 7TV profile from the card header.
  show_seventv_link?: boolean;
  // Pronouns from pronouns.alejo.io (one small request per unique user,
  // cached six hours in the backend). Off by default: it is a third-party call.
  show_pronouns?: boolean;
  // Private notes on a user, kept by user id in app data.
  show_notes?: boolean;
}

// What the main window's close button does. Mirrors the Rust CloseToTrayMode
// enum (kebab-case); keep the two in sync. 'with-popouts' is the default and
// the long-standing behavior.
export type CloseToTrayMode = 'with-popouts' | 'always' | 'never';

// Which of YouTube's two live-chat views to read. Mirrors the Rust
// YouTubeChatView enum (kebab-case); keep the two in sync. 'live' is the
// unfiltered firehose and the default; 'top' is YouTube's own filtered view,
// which drops messages it judges low quality so a very fast chat stays readable.
export type YouTubeChatView = 'live' | 'top';

export interface StreamerModeSettings {
  // 'auto' watches for OBS / Streamlabs / XSplit / Twitch Studio / vMix.
  mode?: 'off' | 'on' | 'auto';
}

export interface ChatOverlaySettings {
  opacity?: number; // 0-100, default 70
}

export interface FullscreenChatSettings {
  // No longer read. The player's full screen always opens as video only and
  // the chat button (or C) brings chat up; older settings files may still
  // carry this, so it stays typed.
  mode?: 'overlay' | 'hidden';
  // Background opacity of the overlay column, 0-100. Default 55.
  opacity?: number;
  // Column width in px, 240-640. Default 340.
  width?: number;
  // Fade the column out with the player controls; hover or focus keeps it.
  // Default false: chat brought up stays up until it is put away.
  auto_hide?: boolean;
  // Which edge; 'auto' follows chat_placement (bottom docks to the right).
  side?: 'auto' | 'left' | 'right';
  // Desktop: shift the fullscreen video aside so chat sits next to it instead
  // of overlaying the picture (SN-764). Default false.
  push_video?: boolean;
  // Phone only. In landscape the chat toggle either floats chat over the video
  // (sharing opacity, width and side with the desktop overlay) or gives it a
  // column beside the picture. Default 'overlay'.
  phone_layout?: 'overlay' | 'beside';
  // Phone only. Whether a stream's landscape opens with chat shown (in the
  // phone_layout), as the person last left it. Default true: chat beside the
  // stream until they choose otherwise.
  landscape_open?: boolean;
  // Phone only (SN-40). Whether a tall stream on an upright phone opens with
  // the lower-third chat shown, as the person last left it. Default true.
  vertical_open?: boolean;
}

/** How the Discord status looks. Mirrors Rust `DiscordPresenceSettings`
 *  (models/settings.rs); Rust treats a value it does not know as the default. */
export interface DiscordPresenceSettings {
  large_image: 'category' | 'streamer' | 'streamnook';
  small_image: 'platform' | 'streamer' | 'category' | 'none';
  activity_type: 'watching' | 'playing' | 'listening';
  status_display: 'app' | 'top' | 'bottom';
  timer: 'watching' | 'uptime' | 'off';
  link_text: boolean;
  watching_top: string;
  watching_bottom: string;
  replay_top: string;
  replay_bottom: string;
  grid_top: string;
  grid_bottom: string;
  offline_top: string;
  offline_bottom: string;
  watch_button: boolean;
  watch_button_label: string;
  /** Off hides the StreamNook button: subscribers only. */
  promo_button: boolean;
  /** The name after the verb ("Watching Twitch"): subscribers only. */
  app_name: 'streamnook' | 'platform';
  idle_mode: 'phrases' | 'custom' | 'hidden';
  idle_text: string;
  /** Off clears the status while the app runs only in the tray. */
  show_in_tray: boolean;
}

export interface Settings {
  quality: string;
  chat_placement: string;
  // When chat_placement is 'left' or 'right', hide the docked chat and reveal it
  // on hover toward that edge (it slides in and the player flexes to make room).
  chat_auto_hide?: boolean;
  // Vertical screens: while the window is taller than it is wide, the player
  // runs the full width at 16:9 and chat fills the space under it, whatever
  // chat_placement says (unless that is 'hidden'). Off unless chosen. While
  // that layout is on, the title bar and the sidebar tuck away and come back
  // on hover, unless switched off here (both default on).
  vertical_screens?: {
    enabled?: boolean;
    hide_title_bar?: boolean;
    hide_sidebar?: boolean;
  };
  // Chat brought up over the video in the player's full screen (the chat
  // button or C). Same WebView, no second window: the docked chat panel is
  // lifted above Plyr's fullscreen layer as a translucent column.
  fullscreen_chat?: FullscreenChatSettings;
  // Transparent always-on-top chat overlay window (#/chat-overlay). Its
  // opacity; the window itself is opened by the user and placed by Rust.
  chat_overlay?: ChatOverlaySettings;
  // Streamer mode: hide viewer counts, link previews, restricted users' rows
  // and mute highlight sounds while broadcasting. Detection runs in Rust.
  streamer_mode?: StreamerModeSettings;
  accounts: string[];
  current_account: string;
  hide_search_bar_on_startup: boolean;
  discord_rpc_enabled: boolean;
  discord_presence: DiscordPresenceSettings;
  video_player: VideoPlayerSettings;
  cache: CacheSettings;
  streamlink?: StreamlinkSettings;
  drops: DropsSettings;
  favorite_streamers: string[];
  // Display identity for the entries in favorite_streamers. A sidecar, not a
  // replacement: favorite_streamers stays the answer to "is this favorited".
  favorite_channels?: FavoriteChannel[];
  // Starred Twitch categories, in the order they were starred. Typed in Rust
  // (models/settings.rs FavoriteCategory); edited only through the
  // set_favorite_category command, never a page-built write.
  favorite_categories?: FavoriteCategory[];
  // Channels hidden from browsing (Discover, the sidebar's suggestions,
  // categories, directories), keyed like favorite_streamers. Typed in Rust;
  // edited only through set_channel_hidden and set_hidden_channel_blocked.
  hidden_channels?: HiddenChannel[];
  // What a newly hidden channel is hidden from besides browsing. Typed in Rust
  // (HiddenRealms), which owns the default: everything.
  hidden_channel_defaults?: HiddenRealms;
  // Pokémon evolution campaigns whose strip the viewer closed, by campaign id.
  // The board (Rust) leaves them out; edited only through set_evolution_closed.
  evolution_closed?: string[];
  chat_design?: ChatDesignSettings;
  chat_highlights?: ChatHighlightSettings;
  chat_customization?: ChatCustomizationSettings;
  chat_commands?: ChatCommandsSettings;
  reminders?: RemindersSettings;
  chat_input?: ChatInputSettings;
  chat_render?: ChatRenderSettings;
  // Cross-platform chat merging. `channel_links` is BACKEND-owned (the link
  // service writes it and a settings patch can never override it), so never patch it
  // through updateSettings — go through the channel-link commands.
  channel_links?: ChannelLinkGroup[];
  chat_blend?: ChatBlendSettings;
  /** The command palette's snippets (models/settings.rs SnippetSettings). */
  snippets?: SnippetSettings;
  cosmetics?: CosmeticsSettings;
  chat_burst?: ChatBurstSettings;
  mentions?: MentionSettings;
  /** The large-window layouts and the widget dock (the open iPhone Duo, iPad). */
  watch_dock?: WatchDockSettings;
  /** Account automations. Backend-owned (models/automations.rs): changed only through the automations commands, never a settings patch. */
  automations?: Automations;
  /** Automation preferences, written field by field. */
  automation_prefs?: AutomationPrefs;
  chat_profiles?: ChatProfilesSettings;
  chat_translation?: ChatTranslationSettings;
  /** The phones' Chats screen keeps the screen on while in front, until 30 min pass with no touch. Default on. */
  chats_keep_screen_on?: boolean;
  live_notifications?: LiveNotificationSettings;
  last_seen_version?: string;
  auto_switch?: AutoSwitchSettings;
  stream_queue?: StreamQueueSettings;
  theme?: string; // Theme ID (e.g., 'winters-glass', 'dracula', 'nord')
  font?: string; // Interface font id (see FONT_OPTIONS in themes). Default 'satoshi'.
  font_custom?: string; // Typed family name used when font === 'custom'. Ignored otherwise.
  app_language?: string | null; // UI language override (BCP-47 code). null/absent follows device language.
  error_reporting_enabled?: boolean; // Local diagnostic log verbosity; nothing is sent off-device (default: true)
  setup_complete?: boolean; // Whether the first-time setup wizard has been completed
  first_run_look_adopted?: boolean; // Backend-owned: set once the install moved onto the first-run chat look
  pin_mentions_enabled_at_ms?: number; // Backend-owned (SN-284): when Pin mentions was last turned on; never sent from a window, never in a backup
  auto_claim_points_watching?: boolean; // Auto-claim the bonus chest on the channel you're actively watching. On by default; when off, a clickable chest appears on the points button. Scoped to the watched channel only (background automation is a separate opt-in plugin).
  compact_view?: CompactViewSettings; // Compact view preset settings
  custom_themes?: CustomTheme[]; // User-created custom themes
  glass_transparency?: number; // Global glassiness, 0-100 (100 = full frosted glass, 0 = solid panels). Default 100.
  glass_blur?: boolean; // Backdrop blur behind glass. Rust supplies the default (on everywhere); the toggle is the escape hatch for a weak GPU.
  oled_accent?: string; // Accent hex (#rrggbb) for the OLED theme, which lets you pick any accent. Default DEFAULT_OLED_ACCENT.
  multi_nook_slots?: MultiNookSlot[]; // Persisted multi-nook grid configurations
  multi_nook_chat_hidden?: boolean; // Whether the chat panel is globally hidden in MultiNook
  multi_nook_tuck_bars?: boolean; // Sliced only: "Make room for chat", the toolbar slides away and each slice's chat header folds to one line. Never in a preset.
  multi_nook_start_volume_adopted?: boolean; // Set once saved tiles at the old fixed 50% moved to Start volume
  /** How the MultiNook tiles are arranged. Rust reads it leniently and fills the default. */
  multi_nook_layout?: MultiNookLayout;
  multi_nook_presets?: MultiNookPreset[]; // Saved, named channel sets openable into the grid in one click
  multi_nook_active_preset_id?: string; // Id of the preset currently loaded into the grid (the "equipped" preset), if any
  show_mod_logs?: boolean; // Whether to display the Mod Logs pane
  show_polls?: boolean; // Show the live poll overlay card at the top of chat (default on)
  show_predictions?: boolean; // Show the live prediction overlay card at the top of chat (default on)
  // Which card sits on top when a poll and a prediction are live at the same
  // time. Both always render (they stack); this only picks the order.
  chat_overlay_order?: ChatOverlayOrder;
  show_channel_point_redemptions?: boolean; // Show no-input channel-point redemptions as chat rows (default on)
  collapse_gift_subs?: boolean; // Collapse mass gift-sub bombs into one announcement row with recipients (default on)
  expand_gift_sub_recipients?: boolean; // Show every gifted recipient name in a collapsed gift-sub batch by default (default on)
  // How event rows (subs, gifts, bits, milestones) look and read. Frontend
  // managed; rides the Rust settings catch-all.
  chat_events?: ChatEventSettings;
  clip_chat_replay?: boolean; // Show the chat that was live during a clip, beside it in the clip player (default on)
  chat_logging?: ChatLoggingSettings; // Save chat to plain text files as you watch
  moderation?: ModerationSettings;
  keybindings?: KeybindingOverrides; // Customizable keyboard shortcut overrides (id -> chords)
  // Which action buttons show in the video player's top-right overlay, by id:
  // 'follow' | 'subscribe' | 'clip' | 'clipsvods' | 'multinook' | 'refresh' | 'close'.
  // Undefined = show all (the default). Each button still respects its own
  // context gate (clip only when clippable, multinook/refresh only when live, …).
  player_overlay_buttons?: string[];
  // How the Settings UI is presented. true (or undefined) = a centered window
  // (the default). false = a full-page layout that fills the entire app, so long
  // tabs are easier to scan with less scrolling.
  compact_settings_window?: boolean;
  // Animation level for the whole UI (Interface > Motion). 'full' (or undefined)
  // animates everything; 'reduced' keeps fades but drops movement; 'off' is
  // instant. Applied app-wide by MotionScope (data-motion + framer MotionConfig).
  motion_mode?: MotionMode;
  // What closing the main window does. Read by the Rust window-event handler.
  close_to_tray?: CloseToTrayMode;
  // Performance mode (Interface > Performance mode): when every window draws
  // the cheap look (no blur, no player glow, decoration still, entrances
  // instant). Typed in Rust too (services::performance_mode reads it).
  performance_mode?: PerformanceMode;
  // Performance mode also freezes chat emotes, 7TV paints, animated badges and
  // pictures on their first frame and shows chat GIFs as chips. Default false.
  // Typed in Rust too.
  performance_still_chat?: boolean;
  // Float the window above other apps while Compact View is active, so the
  // small player stays visible over a browser. Scoped to Compact View on
  // purpose: a full-size window glued in front of everything is overbearing.
  // Only the frontend reads it, so it rides Rust's `extra` catch-all.
  keep_on_top_in_compact?: boolean;
  // Compact View keeps chat where it is docked instead of hiding it; the
  // preset's window makes room for it (utils/compactView.ts). Off by default.
  // Only the frontend reads it, so it rides Rust's `extra` catch-all like
  // keep_on_top_in_compact above.
  keep_chat_in_compact?: boolean;
  // Full screen (F11) while watching tucks the title bar and sidebar away so
  // only the stream and chat show; each comes back when the cursor reaches its
  // edge. Frontend-only, so it rides Rust's `extra` catch-all. Default ON,
  // hence every read is `!== false`.
  fullscreen_stream_only?: boolean;
  // Tint a stream's container from the colour of what is playing in it. Only
  // the frontend reads it (Rust is handed frames, it does not decide whether to
  // ask for them), so it rides Rust's `extra` catch-all exactly like
  // keep_on_top_in_compact above. Default ON, hence every read is `!== false`.
  media_glow?: boolean;
  // Immersive mode: the picture's own colour spills onto the letterbox bars
  // above and below it. Rides `extra` like its neighbours — Rust is handed
  // frames, it never decides what the page does with the answer. Off by
  // default: it is a mode you choose, not the normal look.
  immersive_glow?: boolean;
  // Which rows the chat user card shows.
  user_card?: UserCardSettings;
  // Folding runs of the same message into one row with a count.
  message_repeat?: MessageRepeatSettings;
  // Hiding chat from chosen users and known bots, per channel or everywhere.
  // Only the frontend reads it, so it rides Rust's `extra` catch-all.
  chat_filters?: ChatFilterSettings;
  chat_query?: ChatQuerySettings;
  // Last 10 polls and predictions you started, newest first, so running the
  // same one again is two clicks in the composer.
  recent_polls?: RecentPollEntry[];
  recent_predictions?: RecentPollEntry[];
  // Channels followed inside StreamNook on platforms whose own follow list we
  // can't read (Kick, TikTok). A TYPED Rust field, not an `extra` key, because
  // the backend who's-live poller reads it.
  provider_follows?: ProviderFollow[];
  // Which YouTube live-chat view to read. A TYPED Rust field, not an `extra`
  // key, because the YouTube adapter reads it when it resolves a stream.
  youtube_chat_view?: YouTubeChatView;
  // Which platform the Home tabs are filtered to. Frontend-only, rides `extra`.
  /** Which platform the app is scoped to (the rail's selection). Frontend-only,
   *  so it rides Rust's settings catch-all as a top-level key. */
  active_platform?: ProviderId | 'all';
  // Whether the sidebar merges platforms into one list or groups them into
  // collapsible per-platform sections. Frontend-only, rides `extra`.
  sidebar_provider_grouping?: 'unified' | 'grouped';
  /** Broadcast-language filter for the Discover feed and sidebar Recommended
   *  section (Helix codes, e.g. ["fr", "de"]). Empty or absent = no filter.
   *  Frontend-only, passed to the backend per-call, so it rides Rust's
   *  settings catch-all as a top-level key. */
  discovery_languages?: string[];
  /** Opt-in account personalization for the Discover feed. Off (default) =
   *  recommendations stay anonymous: no account credentials are ever sent.
   *  Frontend-only, passed to the backend per-call, rides `extra`. */
  discovery_personalized?: boolean;
}

/** A channel the user follows inside StreamNook. Mirrors the Rust struct. */
export interface ProviderFollow {
  provider: ProviderId;
  /** Slug / @handle / UC id, lowercased for Kick, verbatim for YouTube ids. */
  channel: string;
  display_name?: string;
  /** Cached platform user id, filled on the first successful live check. */
  user_id?: string;
  /** ISO-UTC. */
  added_at: string;
  /** The user subscribes to this channel on the platform. */
  subscribed?: boolean;
  /** Imported from the platform's own follow list rather than added by hand. */
  imported?: boolean;
  /** Channel avatar captured at import (and backfilled once after a sync), so
   *  the roster draws without a per-card lookup on every app start. */
  avatar?: string;
}

/** One platform's half of a streamer who broadcasts in more than one place.
 *  Mirrors LinkMember on the Rust side, which owns the writing. */
export interface LinkMember {
  provider: ProviderId;
  /** Login / slug / UC id — whatever that platform's own live check accepts,
   *  never a YouTube video id. Verbatim case: YouTube ids are case-sensitive,
   *  so this is passed straight to acquireChannel, never rebuilt from a key. */
  channel: string;
  display_name?: string;
  avatar?: string;
}

/** The channels one streamer broadcasts on. Addressed by ANY member, so the
 *  same link resolves whether the viewer arrives from Twitch or from Kick. */
export interface ChannelLinkGroup {
  id: string;
  members: LinkMember[];
  /** `provider:channel` entries the user said are NOT this streamer. */
  dismissed?: string[];
  /** `provider:channel` members kept linked but left out of this streamer's
   *  combined feed (the chat header's platform marks). */
  hidden?: string[];
  /** `provider:channel` of the member whose chat this streamer's chat panel
   *  shows and sends to, whichever platform is watched. Absent = Combined.
   *  Backend-owned: written only by the `set_chat_from` command. */
  chat_from?: string;
}

/** Merging other platforms' chat into the normal chat panel. Mirrors
 *  ChatBlendSettings on the Rust side. */
/** A snippet the user wrote. Ids start `custom.`. */
export interface CustomSnippetSetting {
  id: string;
  title: string;
  category: string;
  content: string;
  keywords?: string;
}

export interface SnippetSettings {
  custom: CustomSnippetSetting[];
  /** Starred snippet ids, built-in or custom. */
  favorites: string[];
  /** Snippet id -> lowercase shortcut. */
  aliases: Record<string, string>;
}

export interface ChatBlendSettings {
  // Master switch. Off means nothing connects and nothing probes. Default off.
  enabled?: boolean;
  // Which platforms may join a merged feed, keyed by provider id (see
  // CHAT_PROVIDERS). Absent means allowed; only an explicit false excludes.
  platforms?: Partial<Record<ProviderId, boolean>>;
  // Offer a link when a channel looks like it exists on Kick or YouTube.
  // Default on.
  suggest_links?: boolean;
  // Mark rows from a platform other than the one being watched. Default on.
  show_platform_badge?: boolean;
  // Set once Rust has reset the global platform switches the chat header's
  // marks used to write. Backend bookkeeping; the page never sets it.
  header_marks_scoped?: boolean;
}

/** A title plus its choices, remembered so the composer can offer it again. */
export interface RecentPollEntry {
  title: string;
  options: string[];
}

export interface ModerationSettings {
  // Surface timeouts, bans and deletions (IRC CLEARCHAT / CLEARMSG) as system
  // rows in chat. Off by default for everyone, moderators included. A
  // moderator's rows name who acted and why (EventSub channel.moderate).
  show_mod_messages?: boolean;
  // When a mod runs /clear, suppress the local visual wipe so the user's
  // backlog stays readable. Inverse of the /clearmessages user command.
  ignore_clear_chat?: boolean;
  // Per-category highlight colors for the mod log, keyed by category
  // (see utils/modLogCategories). Unset keys fall back to the category default.
  mod_log_colors?: Record<string, string>;
  // How mod-log severity is shown: a filled card with a matching same-color
  // border (default), a colored left bar, or just a colored dot.
  mod_log_highlight_style?: 'box' | 'bar' | 'dot';
  // Reason recorded against bans and timeouts issued by /nuke. Twitch shows it
  // in the channel's mod view, so a real sentence beats the "/nuke" default.
  nuke_reason?: string;
  // Reasons offered when banning or timing out from the user card or a
  // message's moderation controls. First entry is the prefilled default.
  saved_ban_reasons?: string[];
  // Timeout durations (seconds) offered on the hover dock and drag dial.
  // Default [1, 600, 3600, 86400]. The phones' user card shows the first four.
  timeout_presets?: number[];
  // The viewer's own buttons on a user card in channels they moderate
  // (Rust services/chatter_card.rs reads them; at most six are shown).
  card_actions?: ModCardAction[];
  // A Ban from one press (the user card, the hover buttons, the line buttons,
  // the B key) waits for a second press first. Off by default; Rust reads it.
  confirm_bans?: boolean;
}

export interface ModCardAction {
  label: string;
  kind: 'timeout' | 'ban' | 'unban' | 'warn';
  /** Timeout length in seconds (timeouts only). */
  seconds?: number;
  /** Sent with the action; a warning without one asks for it. */
  reason?: string;
}

export interface ModLogEvent {
  id: string;
  action: string;
  timestamp: string;
  moderator_name: string;
  /** Acting moderator's id + login, when known (EventSub feed). Enables opening their profile. */
  moderator_id?: string;
  moderator_login?: string;
  target_user_name?: string;
  /** Target user's id + login, when known. Enables opening their profile. */
  target_user_id?: string;
  target_user_login?: string;
  /** The message content involved in the action (e.g. the deleted message text). */
  message?: string;
  reason?: string;
  duration?: number;
  /** How many of the target's messages were removed (recovered from chat history).
   *  Set for ban / timeout / YouTube author-removals. */
  removed_count?: number;
  details?: Record<string, unknown>;
  /** Lowercase channel login this action happened in (multi-stream routing + labeling). */
  channel?: string;
  /** Channel display name, when available. */
  channel_display?: string;
  /** Which feed produced this entry. EventSub carries the moderator's identity; IRC is anonymized but universal. */
  source?: 'eventsub' | 'irc';
}

/** Mirrors `services::changelog::SectionKind`: which glyph a section gets. */
export type ChangelogSectionKind =
  | 'fixes'
  | 'performance'
  | 'maintenance'
  | 'removed'
  | 'plugins'
  | 'interface'
  | 'changes'
  | 'features'
  | 'other';

export interface ChangelogItem {
  /** The change's headline: a bold title, or a plain bullet's first sentence. */
  title: string;
  desc: string;
  /** A one-sentence bullet with no bold title: the whole line is the change. */
  plain: boolean;
  /** Who asked for it or reported it, taken off the end of the bullet in Rust. */
  credit?: ChangelogCredit | null;
}

/** Mirrors `services::changelog::Credit`. */
export interface ChangelogCredit {
  kind: 'requested' | 'reported';
  people: { name: string; id: string | null }[];
}

/** Mirrors `services::changelog::NoteNode`, parsed in Rust. Rust keeps only
 *  the changes for this device and drops the platform headings, so none
 *  arrive here. */
export type ChangelogNode =
  | { t: 'hero'; title: string; desc: string }
  | { t: 'image'; url: string; alt: string }
  | { t: 'note'; desc: string }
  | {
      t: 'section';
      label: string | null;
      kind: ChangelogSectionKind;
      intro: string[];
      items: ChangelogItem[];
    };

/** Mirrors `services::app_links::AppPage`: a page an app link opens. */
export type AppLinkPage =
  | 'drops'
  | 'whispers'
  | 'badges'
  | 'emote_sets'
  | 'multichat'
  | 'songs'
  | 'profile'
  | 'home';

/** Mirrors `services::app_links::AppLink`: where a `streamnook://` link in the
 *  update notes goes, as Rust read it. */
export type AppLink =
  | { kind: 'settings'; tab: string; row: string | null }
  | { kind: 'open'; page: AppLinkPage };

export interface ChangelogRelease {
  /** Without a leading "v". */
  version: string;
  published_at: string | null;
  prerelease: boolean;
  notes: ChangelogNode[];
}

/** What `get_changelog` returns, newest release first. */
export interface Changelog {
  releases: ChangelogRelease[];
}

/** Mirrors `services::changelog::ChangeTopic`, for an Android change's icon. */
export type AndroidChangeTopic =
  | 'audio'
  | 'power'
  | 'playback'
  | 'profile'
  | 'link'
  | 'chat'
  | 'notifications'
  | 'fix'
  | 'build'
  | 'other';

/** What `get_android_changelog` returns while a release is published. */
export interface AndroidRelease {
  version: string;
  published_at: string | null;
  changes: { title: string; body: string; topic: AndroidChangeTopic }[];
  /** The APK's size in bytes, when the manifest names it. */
  size: number | null;
}

/** A rise in one of the viewer's balances on a channel (Rust `WalletGain`),
 *  for the wallet button's "+N". */
export interface WalletGain {
  /** Grows with every gain: a new number means a new "+N". */
  seq: number;
  amount: number;
  /** Why, in the viewer's words ("for watching"); null when Twitch did not say. */
  reason: string | null;
  /** A bonus chest. */
  chest: boolean;
}

/** Channel points as the Rust channel-state service reports them. */
export interface ChannelPoints {
  enabled: boolean;
  balance: number | null;
  name: string | null;
  icon_url: string | null;
  available_claim_id: string | null;
  last_gain: WalletGain | null;
}

/** What the wallet button needs about bits on a channel (Rust
 *  `ChannelBitsFace`). The Bits tab reads `get_bits_state` when it opens. */
export interface ChannelBitsFace {
  enabled: boolean;
  /** The smallest single cheer here. */
  pick_min: number;
  /** null when the twitch.tv session could not be read. */
  balance: number | null;
  /** Twitch's still Cheer gem for the balance; null until known. */
  gem_url: string | null;
  last_gain: WalletGain | null;
}

/** One channel in a Twitch collaboration, as Rust reports it. */
export interface Collaborator {
  user_id: string;
  login: string;
  display_name: string;
  avatar_url: string | null;
  /** This channel's own viewers. Rust leaves members who are not live out. */
  viewer_count: number;
  is_leader: boolean;
  /** The watched channel itself. */
  is_self: boolean;
}

/** Twitch's Shared Viewership: the watched channel first, then the rest by
 *  their own viewer count. Always at least two members. */
export interface Collaboration {
  /** Unique viewers across every member. */
  shared_viewers: number;
  members: Collaborator[];
  /** The group in plain words, built by Rust: "1,500 watching together with A and B". */
  label: string;
}

/** Twitch's Shared Chat outside a Shared Viewership group (Rust
 *  `shared_chat::SharedChat`): live channels only, the channel first, then by
 *  their own viewers; `is_leader` marks the session's host. At least two. */
export interface SharedChat {
  members: Collaborator[];
  /** The session in plain words, built by Rust: "Sharing chat with A and B". */
  label: string;
}

/** The signed-in viewer's relationship to a Twitch channel (Rust
 *  `channel_relationship::Relationship`). */
export interface ChannelRelationship {
  /** null while unknown (no sign-in, or Twitch did not answer). */
  following: boolean | null;
  subscribed: boolean;
  /** Subscribed before, not now: the control offers to resubscribe. */
  has_sub_history: boolean;
  cumulative_months: number;
  /** The subscriber badge the viewer's months (or next month) wear. */
  badge_url: string | null;
}

/** Per-channel chat state owned by Rust (src-tauri/src/services/channel_state.rs). */
export interface ChannelState {
  login: string;
  channel_id: string;
  viewer_count: number | null;
  /** When the current broadcast began (RFC 3339); null while offline. */
  started_at: string | null;
  /** The live broadcast's title and category; null while offline. */
  title: string | null;
  game_name: string | null;
  /** The live broadcast's tags: null while not known (offline, a hint, or a
   *  signed-out poll whose tags read failed), `[]` when known to have none. */
  tags: string[] | null;
  viewers_at: number | null;
  points: ChannelPoints | null;
  points_at: number | null;
  bits: ChannelBitsFace | null;
  bits_at: number | null;
  pinned: unknown[];
  pinned_at: number | null;
  collab: Collaboration | null;
  /** Outside a Stream Together group, the Twitch Shared Chat session the
   *  channel's chat is in. Read with `collab` (same tick, `collab_at`). */
  shared_chat: SharedChat | null;
  collab_at: number | null;
  /** The viewer's follow and subscription here, read when the chat opens;
   *  null until the first answer. */
  relationship: ChannelRelationship | null;
  relationship_at: number | null;
  /** The channel's Twitch Charity fundraiser; null when it runs none (or
   *  before the first answer, which `charity_at` tells apart). */
  charity: CharityCampaign | null;
  charity_at: number | null;
}

/** A channel's Twitch Charity fundraiser, ready to show (Rust
 *  `charity::CharityCampaign`; every string is built in Rust). */
export interface CharityCampaign {
  id: string;
  charity_name: string;
  charity_logo_url: string | null;
  /** Raised so far, in the currency's smallest unit. */
  raised: number;
  goal: number | null;
  currency: string;
  /** "$2,031.00", as twitch.tv writes it. */
  raised_text: string;
  /** "$10,000.00"; null without a goal. */
  goal_text: string | null;
  /** 0 to 100 toward the goal; null without a goal. */
  percent: number | null;
  /** "$2,031.00 raised of $10,000.00", or "$2,031.00 raised" without a goal. */
  progress_text: string;
}

/** One changed section, the payload of the `channel-state` event. */
export type ChannelStateUpdate =
  | {
      section: 'viewers';
      login: string;
      viewer_count: number | null;
      started_at: string | null;
      title: string | null;
      game_name: string | null;
      tags: string[] | null;
      at: number;
    }
  | { section: 'points'; login: string; points: ChannelPoints | null; at: number }
  | { section: 'bits'; login: string; bits: ChannelBitsFace | null; at: number }
  | { section: 'pinned'; login: string; pinned: unknown[]; at: number }
  | { section: 'collab'; login: string; collab: Collaboration | null; shared_chat: SharedChat | null; at: number }
  | { section: 'relationship'; login: string; relationship: ChannelRelationship | null; at: number }
  | { section: 'charity'; login: string; charity: CharityCampaign | null; at: number };

/** One channel's bulk hype-train status, as Rust reports it. */
export interface HypeTrainBulkStatus {
  channel_id: string;
  is_active: boolean;
  level: number;
  is_golden_kappa: boolean;
  /** The kind of train, for the badge's color and word. */
  look?: HypeTrainLookData;
}

/** How a type of train is told apart (Rust `hype_train_kind::Palette`): the
 *  card stays the app's glass; the type lives in the progress and the label. */
export interface HypeTrainPalette {
  /** The track's flowing gradient (one tile; first and last stop match),
   *  also its glow, sparks and the card's faint tint. */
  fill: string[];
  /** The type words in the label, the timer ring, the level-up words. */
  accent: string;
  /** The stream card chip's one color. */
  badge: string;
}

/** The kind of hype train and everything the bars say about it, decided in
 *  Rust (`services/hype_train_kind.rs` `TrainLook`); the apps draw it and pick
 *  no colors of their own. */
export interface HypeTrainLookData {
  /** regular | golden_kappa | treasure | mythic | community | pinata */
  kind: string;
  /** 'heist': a regular train in Twitch's GTA VI theme. */
  theme: string | null;
  shared: boolean;
  all_time_high: boolean;
  treasure: { discount_percent: number; unlock_level: number } | null;
  /** "Hype Train", "Heist Train", "Shared Heist Train", ... */
  name: string;
  /** The card chip's word ("Heist", "Golden"); empty for a plain train. */
  short_name: string;
  /** What the bar says as the train starts ("The Heist Is On!"). */
  kickoff: string | null;
  /** "-35% gifts from L5": read out, and the chip's tooltip. */
  treasure_words: string | null;
  /** The type words before "· Level n" ("Heist Train", "Golden Kappa",
   *  "Shared Heist Train"); empty for a plain train. */
  bar_name: string;
  /** The same words for a tight row ("Heist", "Shared Heist"). */
  bar_name_short: string;
  /** The bar's treasure chip: "-35% at L5". */
  treasure_short: string | null;
  /** null: the app's own rainbow (a regular train). */
  palette: HypeTrainPalette | null;
  /** Twitch's own mark for the kind, from its CDN; null for a plain train. */
  icon: string | null;
  /** Twitch's trophy for an all-time-high train. */
  trophy_icon: string | null;
  channel_color: string | null;
}

/** The Recap card on the Following view (Rust `twitch_recap::RecapHomeCard`).
 *  `hours_text` is worded by Rust ("12,345 hours watched"). */
export interface RecapHomeCard {
  year: number;
  hours_text: string;
}

/** The Rust-owned Home snapshot (src-tauri/src/services/home_snapshot.rs):
 *  everything the Home grid and the Sidebar render, with a fetch time per
 *  section (unix seconds, null until first fetched). */
export interface HomeSnapshot {
  followed_live: TwitchStream[];
  followed_live_at: number | null;
  offline_follows: TwitchStream[];
  last_broadcasts: Record<string, string | null>;
  offline_at: number | null;
  recommended: TwitchStream[];
  recommended_cursor: string | null;
  recommended_at: number | null;
  hype_trains: HypeTrainBulkStatus[];
  hype_at: number | null;
  /** Twitch channel id -> its Shared Viewership group, only for channels in one. */
  collaborations?: Record<string, Collaboration>;
  collab_at?: number | null;
  /** Twitch channel id -> its Shared Chat session, only for channels in one
   *  and not in a Shared Viewership group. */
  shared_chats?: Record<string, SharedChat>;
  shared_chat_at?: number | null;
  watch_streaks: Record<string, number>;
  streaks_at: number | null;
  drops_campaigns: DropCampaign[];
  drops_active_game_names: string[];
  drops_at: number | null;
  continue_watching: ContinueWatchingItem[];
  continue_watching_at: number | null;
  /** Home's Discover tab on the unified view, finished in Rust
   *  (src-tauri/src/services/unified_discover.rs): Twitch's picks and every
   *  other platform's directory as one ranked list, without the channels the
   *  Following tab or the Favourites section already show. Render it as-is. */
  unified_discover: TwitchStream[];
  unified_discover_at: number | null;
  /** Your channels across every platform, finished in Rust
   *  (src-tauri/src/services/unified_following.rs). Surfaces only pick the
   *  platform whose rows they show. */
  following: FollowingLists;
  following_at: number | null;
  /** The Following revision this snapshot's lists carry (see `followingRev`). */
  following_rev?: number;
  /** The unified Categories tab's "On other platforms" row, built in Rust from
   *  each platform's cached categories. */
  other_categories: ProviderCategory[];
  other_categories_at: number | null;
  /** The Categories tab's favorites row, built in Rust with live viewer
   *  counts, in the order the categories were starred. */
  favorite_categories?: TwitchCategory[];
  favorite_categories_at?: number | null;
  /** The Recap card on Following, or null. Undefined from a build without it. */
  recap?: RecapHomeCard | null;
  /** The revision `recap` went out under; a window applies it when at least as
   *  new as the revision it holds. */
  recap_rev?: number;
}

/** A channel hidden from browsing, and whether StreamNook also blocked it on
 *  Twitch. Mirrors Rust `models::settings::HiddenChannel`. */
export interface HiddenChannel extends FavoriteChannel, Partial<HiddenRealms> {
  blocked?: boolean;
}

/** Where a hidden channel is hidden besides browsing lists. Mirrors Rust
 *  `models::settings::HiddenRealms`; absent means true. */
export interface HiddenRealms {
  /** Their messages, in every chat room. */
  chat: boolean;
  /** Search results. */
  search: boolean;
  /** Following, favorites, the sidebar and live notifications. */
  follows: boolean;
}

/** A starred Twitch category. Mirrors Rust `models::settings::FavoriteCategory`. */
export interface FavoriteCategory {
  id: string;
  name: string;
  box_art_url: string;
}

/** Live favourites, the other live follows (ranked by viewers across every
 *  platform) and the offline roster, each across every platform. */
export interface FollowingLists {
  favorites: TwitchStream[];
  live: TwitchStream[];
  offline: TwitchStream[];
  /** Every live follow on every platform, favourite or not, most watched
   *  first: the phones' Following list (they keep the platforms they play). */
  followed_live?: TwitchStream[];
  /** The platforms you follow at least one channel on, in platform order. */
  platforms?: string[];
  /** Every favorite id, as Rust holds them: what every favorite label reads. */
  favorite_ids?: string[];
  /** Each favorite with its kept channel, so a row known only by login (a
   *  Twitch room before its id arrives) can still be labeled. */
  favorites_list?: FavoriteListEntry[];
}

/** One favorite as Rust pushes it with the Following lists. */
export interface FavoriteListEntry {
  id: string;
  provider: string;
  /** Login, slug, handle or UC id; empty when only a bare id is known. */
  channel: string;
}

/** One card in Home's Continue Watching row. Rust builds these from the local
 *  watch-position store, so the row renders with no Twitch call. Only VODs the
 *  viewer deliberately opened ever appear — live sessions, live rewinds and
 *  the offline auto-play all record nothing. */
export interface ContinueWatchingItem {
  video_id: string;
  channel_login: string;
  /** Display name, already falling back to the login in Rust. */
  channel_name: string;
  title: string;
  thumbnail_url: string;
  position_secs: number;
  duration_secs: number;
  /** Empty until Rust's hourly hydrate has seen the VOD once. */
  profile_image_url: string;
  /** Twitch partner: the card shows the verified mark. */
  partner: boolean;
  /** Category of the broadcast; empty until Rust's hydrate has seen it. */
  game_name: string;
  /** The channel's Twitch user id; empty until Rust's hydrate has seen it. */
  channel_id?: string;
}

/** One changed section, the payload of the `home-snapshot` event. */
export type HomeSnapshotUpdate =
  | { section: 'followed_live'; streams: TwitchStream[]; at: number }
  | { section: 'offline'; channels: TwitchStream[]; last_broadcasts: Record<string, string | null>; at: number }
  | { section: 'recommended'; streams: TwitchStream[]; cursor: string | null; at: number }
  | { section: 'hype_trains'; statuses: HypeTrainBulkStatus[]; at: number }
  | { section: 'collaborations'; collabs: Record<string, Collaboration>; at: number }
  | { section: 'shared_chats'; chats: Record<string, SharedChat>; at: number }
  | { section: 'watch_streaks'; streaks: Record<string, number>; at: number }
  | { section: 'drops'; campaigns: DropCampaign[]; active_game_names: string[]; at: number }
  | { section: 'continue_watching'; items: ContinueWatchingItem[]; at: number }
  | { section: 'unified_discover'; streams: TwitchStream[]; at: number }
  /** The Sidebar's second section, built in Rust for `scope` ('all' or one
   *  provider id): ranked, minus what its Favourites and Followed show. */
  | { section: 'sidebar_discover'; scope: string; streams: TwitchStream[]; at: number }
  | {
      section: 'following';
      favorites: TwitchStream[];
      live: TwitchStream[];
      offline: TwitchStream[];
      followed_live?: TwitchStream[];
      platforms?: string[];
      favorite_ids?: string[];
      favorites_list?: FavoriteListEntry[];
      /** Process-wide and only rising; a push applies when newer than held. */
      rev?: number;
      at: number;
    }
  | { section: 'other_categories'; categories: ProviderCategory[]; at: number }
  | { section: 'favorite_categories'; categories: TwitchCategory[]; at: number }
  /** Only ever rising `rev`; `card: null` hides the card. */
  | { section: 'recap'; rev: number; card: RecapHomeCard | null };

/**
 * A live stream row. The name is historical: rows may now come from any
 * platform, tagged by `provider`. Non-Twitch rows are field-compatible but
 * differ semantically — `user_id` is the platform's own id (Kick numeric,
 * YouTube UC…), `thumbnail_url` is a direct URL with no {width} template, and
 * `game_id` / `tags` / `broadcaster_type` may be absent.
 */
export interface TwitchStream {
  id: string;
  user_id: string;
  user_name: string;
  user_login: string;
  title: string;
  viewer_count: number;
  game_id?: string;
  game_name: string;
  thumbnail_url: string;
  started_at: string;
  broadcaster_type?: string;
  profile_image_url?: string;
  is_live?: boolean;
  // Free-form stream tags (e.g. "English", "Speedrun"); used by the category tag filter.
  tags?: string[];
  /** Broadcast language in Helix form ("en", "fr", "zh-hk"). */
  language?: string;
  /** Source platform. ABSENT = twitch (every pre-existing producer). */
  provider?: ProviderId;
  /** Canonical platform watch URL, set by provider rows; drives `start_stream`. */
  watch_url?: string;
  /** Watching here earns drops right now; stamped by Rust on the Twitch lists it serves. */
  drops_earnable?: boolean;
}

/** Platform-neutral alias for new code; identical to `TwitchStream`. */
export type Stream = TwitchStream;

/** A Twitch channel's offline room (Rust `open_offline_room`): what the player
 *  area shows while the channel is not streaming. */
export interface OfflineRoom {
  user_id: string;
  login: string;
  display_name: string;
  avatar_url: string | null;
  offline_image_url: string | null;
  /** Streaming after all: the card that opened the room was stale. */
  live: TwitchStream | null;
  /** When the last broadcast ended (RFC 3339). */
  last_live_at: string | null;
  last_title: string | null;
  last_category: string | null;
  latest_vod: {
    id: string;
    title: string;
    created_at: string;
    length_seconds: number;
    thumbnail_url: string;
    category: string | null;
    /** Where the viewer left this broadcast, when worth resuming. */
    resume_secs: number | null;
  } | null;
  next_stream: {
    start_at: string;
    end_at: string | null;
    title: string | null;
    category: string | null;
  } | null;
  /** peepoSad, waiting for them: 7TV's global one (seasonal when 7TV dresses
   *  its globals up for a holiday), else FFZ's. */
  sad_emote_url: string;
  /** peepoHappy, for the moment they go live, chosen the same way. */
  happy_emote_url: string;
  /** A rare golden peepoSad (Rust rolls it per room). */
  shiny: boolean;
  /** People in the chat right now, waiting with you; refreshed while open. */
  chatters: number | null;
}

export interface TwitchClip {
  id: string;
  url: string;
  embed_url: string;
  broadcaster_id: string;
  broadcaster_name: string;
  /** Broadcaster LOGIN (lowercase), distinct from the display name. Chat replay keys a
   *  channel's third-party emote set off the login. Absent on the Helix clip path, which
   *  only carries the display name; resolve it from broadcaster_id there. */
  broadcaster_login?: string;
  creator_id: string;
  creator_name: string;
  video_id: string;
  game_id: string;
  game_name?: string;
  language: string;
  title: string;
  view_count: number;
  created_at: string;
  thumbnail_url: string;
  duration: number;
  vod_offset?: number;
}

export interface TwitchVideo {
  id: string;
  stream_id?: string;
  user_id: string;
  user_login: string;
  user_name: string;
  title: string;
  description: string;
  created_at: string;
  published_at: string;
  url: string;
  thumbnail_url: string;
  viewable: string;
  view_count: number;
  language: string;
  type: string;
  duration: string;
  /** "recording" while the broadcast is still live, "recorded" when finished.
   *  Only the GQL user-videos path fills it. */
  status?: string;
  /** Length in whole seconds (the number `duration` is formatted from). */
  length_seconds?: number;
  /** The viewer's stored watch position, joined on by Rust. Absent when never
   *  watched. */
  progress?: VodProgressSummary;
  /** Category of the broadcast. Only the GQL user-videos path fills it. */
  game_name?: string;
}

/** Rust-owned VOD watch state, the slice a card needs for its bar. */
export interface VodProgressSummary {
  position_secs: number;
  duration_secs: number;
  completed: boolean;
}

/** What `start_stream` returns alongside the proxy URL for a VOD: how to run
 *  it (a "recording" VOD is a growing EVENT playlist, not live) and where to
 *  begin. */
export interface VodStartInfo {
  video_id: string;
  status: 'recording' | 'recorded' | 'unknown' | string;
  length_seconds?: number;
  recorded_at?: string;
  channel_login?: string;
  title?: string;
  thumbnail_url?: string;
  /** Resume position, or the mapped broadcast position for a live rewind. */
  start_position_secs?: number;
  /** The viewer rewound a live broadcast into this recording. */
  rewound_from_live: boolean;
  /** Rust's stamp for this start. Every position report carries it back, and
   *  Rust decides from it what the report may write. Always sent. */
  play_id: number;
  /** Audio ranges Twitch muted, merged and clamped by Rust. Absent or empty
   *  when none are known: on a `recording` VOD that means Twitch has not
   *  determined them yet, NOT that there are none. */
  muted_segments?: MutedRange[];
  /** Category changes over the broadcast. Absent when Twitch reports none. */
  chapters?: VodChapter[];
  /** Seek-preview sprite sheets. Finished VODs only. */
  storyboard?: VodStoryboard;
}

/** An audio range Twitch muted on a VOD, in seconds from the VOD start.
 *  Merged, sorted and clamped in Rust (services/muted_segments.rs). */
export interface MutedRange {
  start_secs: number;
  end_secs: number;
}

/** A category the broadcast ran under, in seconds from the VOD start. Sorted,
 *  non-overlapping, merged and clamped in Rust (services/vod_chapters.rs). */
export interface VodChapter {
  start_secs: number;
  end_secs: number;
  title: string;
  game_id?: string;
  /** Box art at the size the chapter list draws, already resolved. */
  box_art_url?: string;
}

export interface VodStoryboardVariant {
  quality: string;
  width: number;
  height: number;
  rows: number;
  cols: number;
  count: number;
  interval_secs: number;
  images: string[];
}

/** Seek-preview sprite sheets of a finished VOD (services/vod_storyboard.rs).
 *  `images` are relative to `base_url`. */
export interface VodStoryboard {
  base_url: string;
  variants: VodStoryboardVariant[];
}

/** Rust's answer to "can this live broadcast be rewound": Twitch keeps a
 *  recording only while the channel has VODs enabled. */
export interface LiveRewindInfo {
  available: boolean;
  video_id?: string;
  recorded_at?: string;
  /** Where the viewer left this broadcast before this playback, for the
   *  timeline's "you left here" mark. Absent when there is nothing to go
   *  back to. */
  left_off_secs?: number;
  /** Why rewind is off when it is not "no recording": a channel that limits
   *  its recordings and a viewer it leaves out. Rust's words. */
  reason?: string;
}

export interface TwitchUser {
  access_token: string;
  username: string;
  user_id: string;
  login?: string;
  display_name?: string;
  profile_image_url?: string;
  broadcaster_type?: string;
}

export interface UserInfo {
  id: string;
  login: string;
  display_name: string;
  email?: string;
  profile_image_url?: string;
  broadcaster_type?: string;
}

export interface SevenTVBadge {
  id: string;
  name: string;
  tooltip: string;
  urls: Array<[string, string]>;
  /** False when 7TV keeps it for the account but won't let it be worn now. */
  accessible?: boolean;
}

export interface SevenTVPaint {
  id: string;
  name: string;
  /** False when 7TV keeps it for the account but won't let it be worn now. */
  accessible?: boolean;
  function: 'LINEAR_GRADIENT' | 'RADIAL_GRADIENT' | 'URL';
  color?: number;
  stops?: Array<{ at: number; color: number }>;
  repeat?: boolean;
  angle?: number;
  image_url?: string;
  shadows?: Array<{
    x_offset: number;
    y_offset: number;
    radius: number;
    color: number;
  }>;
}

export interface ChatUser {
  id: string;
  username: string;
  displayName: string;
  color?: string;
  badges?: Record<string, string>;
  seventvBadge?: SevenTVBadge;
  seventvPaint?: SevenTVPaint;
}

export interface TwitchGame {
  id: string;
  name: string;
  box_art_url: string;
  igdb_id?: string;
}

export interface TwitchCategory extends TwitchGame {
  viewer_count?: number;
  /** The tile's words for `viewer_count`, from Rust's one compact format
   *  (services/count_text.rs); absent when nobody counted. */
  viewers_line?: string;
  tags?: string[];
}

export interface CategoryTag {
  id: string;
  localizedName: string;
}

export interface CategoryInfo {
  id: string;
  name: string;
  displayName: string | null;
  description: string | null;
  followersCount: number | null;
  boxArtUrl: string | null;
  tags: CategoryTag[] | null;
}

// Unified Game Interface for Drops UI Overhaul
export interface UnifiedGame {
  id: string;                          // Game ID
  name: string;                        // Game Name
  box_art_url: string;                 // Game artwork

  // Active campaign data
  active_campaigns: DropCampaign[];    // Currently running campaigns
  total_active_drops: number;          // Sum of drops across campaigns
  drops_in_progress: number;           // Drops being worked on

  // Inventory data
  inventory_items: InventoryItem[];    // Past/earned campaigns
  total_claimed: number;               // Total claimed drops for this game

  // Status
  active: boolean;                  // Currently automation this game
  has_claimable: boolean;              // Has drops ready to claim
  all_drops_claimed: boolean;          // All available drops have been claimed (game complete)
  release_ms: number;                  // Newest active campaign's start (epoch ms)
}

/** The Drops page model, built in Rust (services/drops_overview.rs). */
export interface DropsOverview {
  games: UnifiedGame[];
  inventory_items: InventoryItem[];
  completed_drops: CompletedDrop[];
  statistics: DropsStatistics | null;
  progress: DropProgress[];
  /** Lowercased badge titles this account has earned. */
  earned_badge_titles: string[];
  /** Earned plus Twitch's global catalog, lowercased. */
  known_badge_titles: string[];
  /** Rewards this account cannot earn yet (an evolution stage whose earlier
   *  form is not held), by drop id: "Needs the Gastly badge first". */
  locked_drops: Record<string, string>;
  /** The favourite games when it was built: the grid's favourites-first sort
   *  before the page's own settings read lands. */
  favorite_games?: string[];
  inventory_stale?: boolean;
  /** Set only on an incomplete read with no earlier whole model: what Twitch left out. */
  partial?: PartialCause | null;
}

export type PartialCause = 'inventory' | 'campaigns';

// Drops inventory types
export interface DropBenefit {
  id: string;
  name: string;
  image_url: string;
  /** Distribution type - "BADGE" for Twitch chat badges, "DIRECT_ENTITLEMENT" for in-game items */
  distribution_type?: string;
}

export interface DropProgress {
  campaign_id: string;
  drop_id: string;
  current_minutes_watched: number;
  required_minutes_watched: number;
  is_claimed: boolean;
  last_updated: string;
  drop_instance_id?: string; // Required for claiming drops - compound ID from Twitch
  drop_name?: string; // Cached drop name from backend events
  drop_image?: string; // Cached drop image from backend events
  /** Twitch's own progress detail for multi-day and subscription drops. */
  twitch_progress?: TwitchProgress | null;
}

/** Progress Twitch reports beyond plain minutes (Rust `TwitchProgress`). */
export interface TwitchProgress {
  days_done: number;
  /** Minutes in the current day window; 0 once that window has lapsed. */
  minutes_today: number;
  window_expires_at: string | null;
  /** Minutes rose in the last few minutes: this is being earned now. */
  accruing: boolean;
  subs_done: number;
  /** Earned and waiting to be claimed (Twitch's `CLAIMABLE`); for a draw, waiting to be opened. */
  ready_to_claim: boolean;
  /** What the viewer got or holds: for a random draw, the one that came out. */
  earned?: DropBenefit | null;
}

export interface TimeBasedDrop {
  id: string;
  name: string;
  required_minutes_watched: number;
  benefit_edges: DropBenefit[];
  progress?: DropProgress;
  /** Whether this drop can be auto-collected. Drops with required_minutes_watched = 0 
   * are event-based, badge-based, or require special actions and cannot be auto-collected */
  is_collectible?: boolean;
  /** Subscriptions (or gifted subs) the reward needs; 0 = none. */
  required_subs?: number;
  /** Separate days the watch time repeats on; 0 or 1 = once. `required_minutes_watched` is the total. */
  required_days?: number;
  /** The reward is one drawn at random from this many. */
  random_of?: number | null;
  /** A draw with one reward left unheld: what it will give (Twitch never repeats one). */
  next_reward?: DropBenefit | null;
  /** Twitch holds it until the campaign's other rewards are earned (the Golden Iguana): never ready or claimed. Rust lists it in `locked_drops`. */
  needs_earlier?: boolean;
  /** Every reward a draw can give, named, with whether the account holds it (Rust, second list only). */
  pool_rewards?: PoolReward[];
  /** A subscription tier that only gets a container another tier opens (a Special Great Ball): not a reward of its own. */
  obtains_container?: boolean;
  /** Drops of the same campaign that must be claimed first (Twitch's `preconditionDrops`); Rust lists an unmet chain in `locked_drops`. */
  precondition_drops?: string[];
  /** Rust: Twitch grants it only once the campaign's game account is linked; its minutes still count. */
  needs_link?: boolean;
}

/** One reward a draw can give: a pool member. */
export interface PoolReward {
  id: string;
  name: string;
  image_url: string;
  /** "badge", "emote" or "item". */
  kind: string;
  /** The account already holds it; Twitch never gives it again. */
  held: boolean;
}

export interface AllowedChannel {
  id: string;
  name: string;
}

export interface DropCampaign {
  id: string;
  name: string;
  game_id: string;
  game_name: string;
  description: string;
  image_url: string;
  start_at: string;
  end_at: string;
  time_based_drops: TimeBasedDrop[];
  is_account_connected: boolean;
  allowed_channels: AllowedChannel[];
  is_acl_based: boolean;
  account_link?: string; // URL to connect game account for drops
  details_url?: string;
  /** Each tier carries its own progress (multi-day and container drops), not one shared watch-time count. */
  separate_progress?: boolean;
  /** `game_id` is a real category; false when it only groups a cross-category campaign. */
  has_category?: boolean;
  /** Every category a stream can be live in to credit this drop; empty means `game_id` alone. */
  category_ids?: string[];
  /** Rust: not linked, with a page to link it, and a reward that needs it. */
  needs_link?: boolean;
  /** Rust: the line shown beside Connect when `needs_link`. */
  link_prompt?: string | null;
}

export type CampaignStatus = 'Active' | 'Upcoming' | 'Expired';

export interface InventoryItem {
  campaign: DropCampaign;
  status: CampaignStatus;
  progress_percentage: number;
  total_drops: number;
  claimed_drops: number;
  drops_in_progress: number;
}

export interface InventoryResponse {
  items: InventoryItem[];
  total_campaigns: number;
  active_campaigns: number;
  upcoming_campaigns: number;
  expired_campaigns: number;
  completed_drops: CompletedDrop[];
}

export interface CompletedDrop {
  id: string;
  name: string;
  image_url: string;
  game_name: string | null;
  is_connected: boolean;
  required_account_link: string | null;
  last_awarded_at: string;
  total_count: number;
}

export interface ClaimedDrop {
  id: string;
  campaign_id: string;
  drop_id: string;
  drop_name: string;
  game_name: string;
  benefit_name: string;
  benefit_image_url: string;
  claimed_at: string;
}

export interface ChannelPointsClaim {
  id: string;
  channel_id: string;
  channel_name: string;
  points_earned: number;
  claimed_at: string;
  claim_type: 'Watch' | 'Raid' | 'Prediction' | 'Bonus' | 'Other';
}

export interface ChannelPointsBalance {
  channel_id: string;
  channel_name: string;
  balance: number;
  last_updated: string;
  /** Custom channel points name (e.g., "Kisses" for Hamlinz). undefined = default */
  points_name?: string;
  /** Custom channel points icon URL. undefined = uses default Twitch icon */
  points_icon_url?: string;
}

/** A custom channel reward that users can redeem with channel points */
export interface ChannelReward {
  id: string;
  title: string;
  cost: number;
  prompt?: string;
  image_url?: string;
  background_color: string;
  is_enabled: boolean;
  is_paused: boolean;
  is_in_stock: boolean;
  is_user_input_required: boolean;
  cooldown_expires_at?: string;
  max_per_stream?: number;
  max_per_user_per_stream?: number;
  global_cooldown_seconds?: number;
  reward_type?: string | null;
  redemptions_redeemed_current_stream?: number | null;
  is_sub_only?: boolean;
  is_hidden_for_subs?: boolean;
  /** What a built-in reward does; custom rewards carry `prompt` instead. */
  description?: string | null;
  /** Rust's verdict on whether the viewer can redeem it right now. */
  availability: RewardAvailability;
  /** How it is redeemed and what its controls say (services/reward_redeem.rs). */
  view: RewardView;
}

/** What redeeming a reward involves, from its built-in type (Rust). */
export type RewardKind = 'highlight' | 'sub_message' | 'random_emote' | 'choose_emote' | 'modify_emote' | 'input' | 'standard';

/** Rust's words for a reward's controls (models/drops.rs RewardView). */
export interface RewardView {
  kind: RewardKind;
  /** The redeem carries the viewer's typed text. */
  takes_text: boolean;
  /** "950", "3k", "2.5k", "1.2M". */
  cost_label: string;
  /** "Redeem", "Send highlighted", "Send", "Choose emote". */
  action: string;
  /** "Redeeming...", "Sending...". */
  busy: string;
  placeholder: string | null;
  /** "Can't be undone". */
  hint: string | null;
}

/** `redeem_reward`: what a redeem came to, with the toast to show. */
export interface RedeemOutcome {
  success: boolean;
  message: string;
  new_balance: number | null;
  unlocked_emote: UnlockedEmote | null;
}

/** Why Rust judged a reward not redeemable (models/drops.rs RewardBlock). */
export type RewardBlock =
  | 'disabled'
  | 'paused'
  | 'out_of_stock'
  | 'max_per_stream_reached'
  | 'on_cooldown'
  | 'not_enough_points'
  | 'needs_sub_only_mode'
  | 'already_can_chat'
  | 'chat_reconnecting'
  | 'subscribers_only'
  | 'only_while_live';

/** Rust's verdict for one reward (services/channel_rewards.rs). */
export interface RewardAvailability {
  redeemable: boolean;
  reason: RewardBlock | null;
  cooldown_until_ms: number | null;
  affordable: boolean;
  /** A few words for the list row; null when redeemable. */
  label?: string | null;
  /** The full sentence for the detail view; null when redeemable. */
  detail?: string | null;
}

/**
 * `get_channel_rewards`, and the `channel-rewards` event Rust sends when it
 * re-judges a list (sub-only mode toggled, the stream went live or offline).
 */
export interface ChannelRewardsSnapshot {
  /** The channel's Twitch login, lowercase. */
  login: string;
  rewards: ChannelReward[];
  balance: number | null;
  fetched_at_ms: number;
}

/** Result of attempting to redeem a channel reward */
export interface RedemptionResult {
  success: boolean;
  error_code?: string;
  error_message?: string;
  new_balance?: number;
  /** For emote unlock rewards - contains info about the unlocked emote */
  unlocked_emote?: UnlockedEmote;
}

/** Information about an unlocked emote (for random emote unlock rewards) */
export interface UnlockedEmote {
  id: string;
  name: string;
  image_url: string;
}

export interface DropsStatistics {
  total_drops_claimed: number;
  total_channel_points_earned: number;
  active_campaigns: number;
  drops_in_progress: number;
  recent_claims: ClaimedDrop[];
  channel_points_history: ChannelPointsClaim[];
}

// Dynamic Island Notification Types
export type NotificationType = 'live' | 'whisper' | 'system' | 'update' | 'drops' | 'channel_points' | 'badge' | 'gift_sub' | 'twitch_reward' | 'membership_gift';

export interface DynamicIslandNotification {
  id: string;
  type: NotificationType;
  timestamp: number;
  read: boolean;
  data: LiveNotificationData | WhisperNotificationData | SystemNotificationData | UpdateNotificationData | DropsNotificationData | ChannelPointsNotificationData | BadgeNotificationData | GiftSubNotificationData | TwitchRewardNotificationData | MembershipGiftNotificationData;
}

/** One run of a gift-sub sentence. Twitch sends the body as markdown with
 *  `**bold**` around the gifter, tier and channel; Rust splits it so the row
 *  renders spans instead of re-parsing a string per render. */
export interface GiftSubBodySpan {
  text: string;
  bold: boolean;
}

/** Somebody gave this member a StreamNook membership.
 *
 *  There is deliberately no gifter here. The name lives on `comp_memberships.
 *  granted_by`, which the app cannot read (RLS is on with no policies), so the
 *  row must not imply one. */
export interface MembershipGiftNotificationData {
  grantedAt: string;
  /** A permanent grant rather than a fixed term. */
  permanent: boolean;
  /** The server's gift id. Absent on rows saved before gifts had ids. */
  id?: number;
  /** Months given; null for a permanent grant. */
  termMonths?: number | null;
  /** When the member's own paused billing resumes, if it was paused. */
  billingResumesAt?: string | null;
  /** The sentence Rust built for this gift. Absent on older saved rows. */
  bodyPlain?: string;
}

/** A reward Twitch named for your account (badge earned, drop reward), off
 *  its own notification feed. Rust classifies and bold-parses it. */
export interface TwitchRewardNotificationData {
  kind: 'badge' | 'drop';
  /** Twitch's sentence with the markdown removed. */
  body_plain: string;
  body_spans: GiftSubBodySpan[];
  /** The reward's own art. */
  thumbnail_url: string;
  action_url?: string;
}

export interface GiftSubNotificationData {
  /** Twitch's sentence with the markdown removed, for native OS notifications
   *  and anywhere spans cannot be rendered. */
  body_plain: string;
  body_spans: GiftSubBodySpan[];
  /** Avatar of whoever the row is about. Twitch always populates this. */
  thumbnail_url: string;
  /** Present when the action URL was a plain channel link, so clicking opens
   *  the stream rather than a browser. */
  channel_login?: string;
  action_url?: string;
}

export interface LiveNotificationData {
  streamer_name: string;
  streamer_login: string;
  /** Every platform this one entry stands for.
   *
   *  A channel that goes live on Twitch and then on Kick is one event to the
   *  person reading it, so the two collapse into a single entry carrying both
   *  marks rather than two rows with the same face and name. `streamer_login`
   *  stays whatever the FIRST one carried, so the click still opens something
   *  real. Optional because entries cached before this existed have no idea. */
  providers?: ProviderId[];
  streamer_avatar?: string;
  game_name?: string;
  game_image?: string;
  stream_title?: string;
  is_live: boolean; // Current status - may change
  is_test?: boolean; // Dummy preview entry from the "Test" button; clicking it must not open a real stream
  /** The streamer's 7TV cosmetics id from Rust (a bare Twitch id, `kick:<id>`
   *  or `youtube:UC...`), for their 7TV picture. Absent on older entries. */
  seventv_id?: string;
  /** Each platform's channel this entry stands for, as Rust names it, so the
   *  row's "Turn off alerts" mutes every one. Absent on older entries. */
  channels?: AlertChannel[];
  /** Set on a category change of a live favorite: the category it switched
   *  from (`game_name` is the one it switched to). */
  previous_game_name?: string;
}

/** One platform's channel in a go-live, as Rust's `AlertChannel`. */
export interface AlertChannel {
  provider: string;
  user_id: string;
  user_login: string;
}

export interface WhisperNotificationData {
  from_user_id: string;
  from_user_login: string;
  from_user_name: string;
  message: string;
  whisper_id: string;
  profile_image_url?: string;
}

export interface SystemNotificationData {
  /** Where the entry came from, when that is more useful than its level.
   *  A plugin saying "farming is now active" is a plugin talking, and the
   *  generic info glyph buries that under the same mark every other status
   *  message gets. */
  source?: 'plugin';
  /** A face for entries that are ABOUT somebody, in practice the signed-in user.
   *  "Welcome back, br_winters" with a generic success tick says the operation
   *  succeeded, which is not the point of it; the point is who you are. When
   *  absent the row falls back to the level glyph, which is right for the ones
   *  that really are just status. */
  avatar_url?: string;
  /** The cosmetics id of whoever `avatar_url` shows, for their 7TV picture. */
  avatar_seventv_id?: string;
  /** A song you identified (its key in Your songs): the row draws
   *  `avatar_url` as the song's cover, square, and opens the song there. */
  song_key?: string;
  title: string;
  message: string;
  icon?: string;
  // Toast level this entry was mirrored from, so the island can pick an icon/color.
  level?: 'info' | 'success' | 'warning' | 'error';
}

export interface UpdateNotificationData {
  current_version: string;
  latest_version: string;
  has_update: boolean;
}

export interface DropsNotificationData {
  drop_name: string;
  game_name: string;
  benefit_name?: string;
  benefit_image_url?: string;
}

export interface ChannelPointsNotificationData {
  channel_name: string;
  points_earned: number;
  total_points?: number;
  /** One channel's burst: its face, its own name for its points and its
   *  points icon, from Rust (services/points_notify.rs). Absent for older
   *  entries and for several channels at once. */
  avatar_url?: string;
  points_name?: string;
  icon_url?: string;
}

export interface BadgeNotificationData {
  badge_name: string;
  badge_set_id: string;
  badge_version: string;
  badge_image_url: string;
  badge_description?: string;
  status: 'new' | 'available' | 'coming_soon';
  date_info?: string; // e.g., "Dec 1-12" or "Available now"
  enrichment?: Record<string, unknown>;
  // The earn window Rust resolved when the badge arrived (same shape as
  // services/badgeStanding WindowRun), kept so the stored row reads its status
  // against the clock at render time instead of freezing the one that was true
  // when it arrived. Absent on rows stored before it existed.
  window?: { start_ms: number | null; end_ms: number | null }[] | null;
}

// Whisper Types
export interface Whisper {
  id: string;
  from_user_id: string;
  from_user_login: string;
  from_user_name: string;
  to_user_id: string;
  to_user_login: string;
  to_user_name: string;
  message: string;
  timestamp: number;
  is_sent: boolean; // true if sent by current user
}

export interface WhisperConversation {
  user_id: string;
  user_login: string;
  user_name: string;
  profile_image_url?: string;
  messages: Whisper[];
  last_message_timestamp: number;
  unread_count: number;
}

/** Account facts from IVR (Rust services/ivr.rs). */
export interface IvrUserSummary {
  followers: number | null;
  created_at: string | null;
  is_affiliate: boolean;
  is_partner: boolean;
  is_staff: boolean;
}

/** A user's subscription standing in one channel, from IVR. */
export interface IvrSubageSummary {
  /** "paid", "gift", "prime", ...; null when not subscribed now. */
  active_sub_type: string | null;
  cumulative_months: number | null;
  /** Cumulative, else the current period's months, else the streak. */
  lifetime_months: number;
}

/** One conversation's change, recorded by Rust (services/whisper_inbox.rs):
 *  move `replaced_key` to `key` if set, take `meta`, append `message`. */
export interface WhisperUpdate {
  owner_id: string;
  key: string;
  replaced_key: string | null;
  meta: {
    user_id: string;
    user_login: string;
    user_name: string;
    profile_image_url: string | null;
    last_message_timestamp: number;
    unread_count: number;
  };
  message: Whisper | null;
}

/** One row of Rust's `whisper_list`: the conversation's meta, flattened, with
 *  its newest line. */
export interface WhisperListRow {
  key: string;
  user_id: string;
  user_login: string;
  user_name: string;
  profile_image_url: string | null;
  last_message_timestamp: number;
  unread_count: number;
  last_text: string;
  last_is_sent: boolean;
}

/** Rust's `whisper_list`: the signed-in account's conversations, newest
 *  first. `owner_id` is empty when nobody is signed in; the writes take it. */
export interface WhisperList {
  owner_id: string;
  conversations: WhisperListRow[];
  unread_total: number;
}

/** Where one of our own sends stands (services/whisper_store.rs `Delivery`). */
export type WhisperDelivery = 'sending' | 'sent' | 'unknown' | 'delivered' | 'not_delivered';

/** Where a stored whisper came from (services/whisper_store.rs `Origin`). */
export type WhisperOrigin = 'twitch' | 'local_sent' | 'scraped';

/** A Twitch badge shown beside a whisper partner's name. */
export interface TwitchWhisperBadge {
  set_id: string;
  version: string;
  title: string;
  image_url: string;
}

/** One stored whisper (services/whisper_store.rs `StoredWhisper`). */
export interface StoredWhisperMessage {
  id: string;
  from_user_id: string;
  from_user_login: string;
  from_user_name: string;
  to_user_id: string;
  to_user_login: string;
  to_user_name: string;
  message: string;
  timestamp: number;
  is_sent: boolean;
  parts: MentionPart[];
  deleted: boolean;
  edited_ms: number | null;
  origin: WhisperOrigin;
  delivery: WhisperDelivery | null;
  failure: string | null;
  cut_to: number | null;
}

/** A whisper partner's live broadcast (whisper_live.rs `LiveNow`). */
export interface WhisperLiveNow {
  title: string;
  category: string;
  viewers: number;
}

/** What every surface draws for a conversation (whisper_inbox.rs `RowMeta`). */
export interface WhisperRowMeta {
  key: string;
  user_id: string;
  user_login: string;
  user_name: string;
  profile_image_url: string | null;
  color: string | null;
  badges: TwitchWhisperBadge[];
  last_message_timestamp: number;
  last_text: string;
  last_parts: MentionPart[];
  last_is_sent: boolean;
  unread_count: number;
  archived: boolean;
  muted: boolean;
  /** The iPhone's pinned-sender view; desktop and Android use `useChatterLook`. */
  sender_view?: unknown | null;
  /** Live right now, as far as StreamNook knows; absent or null while offline. */
  live?: WhisperLiveNow | null;
}

/** One conversation's change (`whisper-conversation-updated`). */
export interface WhisperUpdatePayload {
  owner_id: string;
  key: string;
  replaced_key: string | null;
  meta: WhisperRowMeta;
  message: StoredWhisperMessage | null;
  removed_message_id: string | null;
  loading: boolean | null;
  error: string | null;
}

/** Rust's `whisper_list` once the new store lands. */
export interface WhisperListPayload {
  owner_id: string;
  conversations: WhisperRowMeta[];
  unread_total: number;
  syncing: boolean;
  signed_in: boolean;
  session_problem: string | null;
}

/** Rust's `whisper_page`: one conversation's row and a page of its messages, oldest first. */
export interface WhisperPagePayload {
  meta: WhisperRowMeta | null;
  messages: StoredWhisperMessage[];
  cursor: string | null;
  has_more_local: boolean;
  older_on_twitch: boolean;
}

/** The inbox counts every badge reads (`inbox-changed`, services/inbox_counts.rs). */
export interface InboxCounts {
  unread_total: number;
  mentions: number;
  whispers: number;
  island: number;
  /** MultiChat's Mentions badge: every unread mention and the whispers after its Clear. */
  multichat?: number;
  rev: number;
}

/** Which surface asks for the inbox view (mention_inbox.rs `Surface`). */
export type InboxSurface = 'phone' | 'island' | 'multichat';

// The inbox view, the archive event, the arrival and the sync answer: one
// place for the desktop and Android.

/** A mention row of `get_inbox_view` (mention_inbox.rs `InboxItem::Mention`):
 *  the newest of a run of identical messages. */
export interface InboxMentionItem {
  kind: 'mention';
  /** Unique within a view: the entry's id. */
  row_id: string;
  entry: MentionEntry;
  /** The older identical messages, newest first. */
  folded: { id: string; at_ms: number; read: boolean }[];
  /** Any message in the row is unread. */
  unread: boolean;
  /** The sender's picture, once Rust has it. */
  avatar: string | null;
}

/** A whisper conversation row of `get_inbox_view` (`InboxItem::Whisper`), at
 *  its newest message. `row_id` is `w:<key>`. */
export interface InboxWhisperItem {
  kind: 'whisper';
  row_id: string;
  whisper: WhisperRowMeta;
}

/** One row of `get_inbox_view`, tagged by `kind`. */
export type InboxItem = InboxMentionItem | InboxWhisperItem;

/** `get_inbox_view` (commands/mention_inbox.rs `InboxView`). */
export interface InboxViewPayload {
  rows: InboxItem[];
  has_more: boolean;
  /** Opaque: what asks for the next page. */
  cursor: string | null;
  unread_total: number;
  chips: { id: InboxFilterId; unread: number }[];
  /** The revision of the counts; a shell keeps the highest it has seen. */
  counts_rev: number;
  /** The island's count from the same snapshot. */
  island_unread: number;
  /** The whole snapshot those counts come from (seeds every badge at mount). */
  counts: InboxCounts;
}

/** `whisper-archive-changed`: many conversations changed, or a sync started or ended. */
export interface WhisperArchiveChangedPayload {
  owner_id: string;
  /** A sync is running. */
  syncing: boolean;
}

/** `whisper-arrived`: a live whisper filed unread, for the card over the message bar. */
export interface WhisperArrivedPayload {
  update: WhisperUpdatePayload;
}

/** `whisper_status`: what the inbox says about whispers beyond its rows. */
export interface WhisperStatusPayload {
  signed_in: boolean;
  syncing: boolean;
  /** Why whispers cannot load (the twitch.tv session is someone else's), or null. */
  session_problem: string | null;
  unread_total: number;
}

/** `whisper_sync_now` (whisper_sync.rs `SyncOutcome`, tagged by `outcome`). */
export type WhisperSyncOutcome =
  | { outcome: 'done'; added: number }
  | { outcome: 'partial'; added: number }
  | { outcome: 'superseded' }
  | { outcome: 'no_session' }
  | { outcome: 'wrong_session' }
  | { outcome: 'still_running' }
  | { outcome: 'failed'; reason: string };

// Hype Train Types
export interface HypeTrainContributor {
  user_id: string;
  user_login: string;
  user_name: string;
  type: 'bits' | 'subscription' | 'other';
  total: number;
}

export interface HypeTrainData {
  id: string;
  broadcaster_user_id: string;
  broadcaster_user_login: string;
  broadcaster_user_name: string;
  level: number;
  total: number;
  progress: number;
  goal: number;
  top_contributions: HypeTrainContributor[];
  started_at: string;
  expires_at: string;
  is_golden_kappa?: boolean;
  /** Twitch's gift sub art (the Sub Gifter badge), from Rust's watch; the
   *  iPhone's subs mark. Desktop and Android read their own badge cache. */
  gift_art?: string | null;
  /** The kind of train and how the bar draws it (Rust's watch). */
  look?: HypeTrainLookData;
}

/** A chatter's sub in a channel, with its words. Mirrors `SubStanding` in
 *  src-tauri/src/services/sub_standing.rs. */
export interface SubStanding {
  state: 'current' | 'past' | 'never' | 'unknown';
  founder: boolean;
  kind: 'paid' | 'gift' | 'prime' | null;
  tier: number | null;
  months: number | null;
  streak_months: number | null;
  gifter_login: string | null;
  gifter_display_name: string | null;
  title: string | null;
  detail: string | null;
  gift_label: string | null;
  gift_url: string | null;
  /** "month" or "months", beside `months` shown large. */
  months_unit: string | null;
  /** "Tier 1" beside the months; null for Prime, which is a fact instead. */
  tier_label: string | null;
  /** Each fact with Twitch's own badge art where one exists (founder, Prime
   *  Gaming, Sub Gifter); a streak has none. */
  facts: Array<{ kind: 'founder' | 'prime' | 'streak' | 'gift'; text: string; art: string | null }>;
  /** The channel's sub badge for this tenure and tier. */
  badge_art: string | null;
  next_badge: {
    months: number;
    months_left: number;
    progress: number;
    art: string | null;
    text: string;
  } | null;
}

// ---- Poll and prediction cards (services/predictions.rs, services/poll_view.rs) ----
// Rust decides every number and word on these cards; the shells only draw them.

/** One side of a prediction, as Rust worded it. */
export interface OutcomeView {
  id: string;
  title: string;
  /** Twitch's color for the side, lowercase: `blue`, `pink`, others as sent. */
  color: string;
  /** Share of the points, 0 to 100. */
  percent: number;
  /** What one point returns if this side wins: "1:2.78". */
  ratio: string;
  points_label: string;
  people_label: string;
  winner: boolean;
  mine: boolean;
}

/** How a prediction ended, for the viewer. */
export interface ResultView {
  tone: 'won' | 'lost' | 'refunded' | 'ended';
  line: string;
}

/** One prediction card, decided in full by Rust. */
export interface PredictionView {
  channel_id: string;
  prediction_id: string;
  title: string;
  phase: 'open' | 'locked' | 'resolving' | 'ended';
  /** Unix ms the window closes, while open: the card ticks to it. */
  deadline_ms: number | null;
  /** The time slot's words when there is no countdown: "Closed", "Ended". */
  badge: string | null;
  outcomes: OutcomeView[];
  can_predict: boolean;
  /** The side the viewer already staked; the other sides cannot be chosen. */
  picked: string | null;
  status_line: string | null;
  result: ResultView | null;
  totals_line: string;
  points_name: string;
  points_icon: string | null;
}

/** `prediction-state` push, and `get_channel_prediction`'s answer. */
export interface PredictionPush {
  channel_id: string;
  view: PredictionView | null;
}

export interface BetPreset {
  label: string;
  amount: number;
}

/** What a bet would do, in the card's and the confirm's words. Spends nothing. */
export interface BetView {
  amount: number;
  max: number;
  presets: BetPreset[];
  ok: boolean;
  problem: string | null;
  button: string;
  win_line: string;
  confirm_title: string;
  confirm_line: string;
  confirm_note: string | null;
  balance_line: string | null;
}

/** What `predict` answered; `message` is the toast either way. */
export interface PredictOutcome {
  success: boolean;
  message: string;
  view: PredictionView | null;
}

export interface ChoiceView {
  id: string;
  title: string;
  /** Share of the votes, 0 to 100. */
  percent: number;
  votes_label: string;
  mine: boolean;
  winner: boolean;
}

/** One poll card, decided in full by Rust. */
export interface PollView {
  channel_id: string;
  poll_id: string;
  title: string;
  phase: 'open' | 'closed' | 'ended';
  /** Unix ms the poll closes, while open: the card ticks to it. */
  deadline_ms: number | null;
  /** The time slot's words when there is no countdown: "Closed", "Final". */
  badge: string | null;
  choices: ChoiceView[];
  can_vote: boolean;
  my_choice_id: string | null;
  footer: string;
  voters_line: string;
  result_line: string | null;
}

/** `poll-state` push. */
export interface PollPush {
  channel_id: string;
  view: PollView | null;
}
