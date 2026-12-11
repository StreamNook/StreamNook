import { create } from 'zustand';
import { invoke } from '@tauri-apps/api/core';
import { listen, emit } from '@tauri-apps/api/event';
import type { Settings, TwitchUser, TwitchStream, UserInfo, TwitchCategory, HypeTrainData, ModLogEvent, DropProgressStatus, VodStartInfo, LiveRewindInfo, HomeSnapshot, HomeSnapshotUpdate, HypeTrainBulkStatus, HypeTrainLookData, ContinueWatchingItem, FollowingLists, Collaboration, SharedChat, OfflineRoom, RecapHomeCard } from '../types';
import { trackActivity } from '../services/logService';
import { Logger, setDiagnosticsEnabled } from '../utils/logger';
import { useInstalledPlugins } from './installedPluginsStore';
import { noticeHidden, type NoticeId } from '../utils/notices';
import { getAppVersion } from '../utils/appVersion';
// Direct import (not via the keybindings index) to avoid a storecommands cycle.
import { playheadSecs } from '../keybindings/playerControls';
import { getGlobalChatSearchController } from '../keybindings/globalChatSearchController';
import { qualitiesEquivalent, qualityLabel } from '../utils/quality';
import { compactChatPlacement } from '../utils/compactView';
import { reportCodecPreference } from '../utils/codecPreference';
import { setInlineEmoteScale } from '../services/emoteService';
import { updatePresence } from '../services/supabaseService';
import { keepRustOwnedChatDesign, patchSettings, RUST_OWNED_CHAT_DESIGN_FIELDS, settingsDiff } from '../utils/settingsBroadcast';
import { IS_MOBILE, isMainWindow } from '../utils/platform';
import { clipTargetOf, type ClipRequest } from '../utils/clipTarget';
import { openClip } from './clipSessionStore';
import { makeKey, parseKey } from '../utils/providerKey';
import { clearPauseIntent, forgetOwnChannel, holdOwnChannel } from '../utils/pausePark';
import { favoritesDiffer, RUST_ONLY_KEYS, settlePending, type FavoritePending } from '../utils/favoriteLabel';
import { buildProviderUrl, streamProvider } from '../utils/streamProvider';
import { categoryNavigation, categorySelectionKey, type StreamCategoryTarget } from '../utils/streamCategory';
import { MAX_PAGE_TAGS, normalizePageTags } from '../utils/streamTags';
import { signInRequiredFrom } from '../utils/signInRequired';
import { transientSwapVerdict } from '../utils/transientSwap';
import type { PlaybackAdapt } from '../utils/linkAdapt';
import { WATCHABLE_PROVIDERS, type ProviderId, type ProviderCategory } from '../types/providers';
import { takePreloadedSettings } from '../bootPreload';
import { settleFirstSettings } from '../utils/settingsOnceLoaded';
import { exitPlayerFullscreen, setWindowFullscreen } from '../utils/windowFullscreen';
import { useAccountRosterStore } from './accountRosterStore';
import { twitchSignInReason } from '../utils/twitchSignIn';
import { authFailureOutcome, HELD_SESSION_RECHECK_MS, isNetworkAuthError, readProfile } from '../utils/authErrors';
import { isAutomatic, noteBootAction, runAsAutomatic } from '../utils/noticeReport';
import {
  categoryAnswerOutcome,
  forgetFailedLinkedCategory,
  getLinkedCategory,
  onLateLinkedCategory,
  type LinkedCategory,
} from '../utils/linkedCategory';
import { useBadgeSpotlightStore } from './badgeSpotlightStore';
import { usePluginChanges } from './pluginChangesStore';
import { useContextMenuStore } from './contextMenuStore';
import { useTooltipStore } from './TooltipStore';
import {
  availableAfter,
  holdsLate,
  parseView,
  restartOnPosture,
  wantedView,
  type Posture,
  type StreamView,
  type VerticalAvailable,
} from '../mobile/watch/verticalView';

/** `watch_open_room`: the room, or the live row for a stale card. */
type RoomOpenResult = {
  superseded: boolean;
  room?: OfflineRoom;
  live?: TwitchStream;
  row?: TwitchStream;
};

/** `watch_start`: a superseded start carries nothing else. */
type WatchStartResult = {
  superseded: boolean;
  row?: TwitchStream;
  stream?: StreamStartResult;
};

export type StreamStartResult = {
  url: string;
  quality: string;
  /** How the live stream resolved: 'turbo' | 'subscribed' | 'auth-only' | 'plugin'. */
  mode?: string;
  /** True when Twitch's own entitlement (Turbo / channel sub) is serving an ad-free stream. */
  entitled?: boolean;
  /** Region label (e.g. 'EU') reported by a resolution-owning plugin. */
  proxy_region?: string;
  /** Quality menu the resolver discovered (variant names + best/worst). */
  available?: string[];
  /** Actual resolution of the Source (`best`) rendition, e.g. `"1080p60"`. */
  source_quality?: string;
  /** Clips only: where this clip sits inside its source broadcast, so chat replay can
   *  address the right comments. Playback never uses it. */
  clip_source?: ClipSource;
  /** Clips and VODs: the Twitch category they were recorded under. Absent for live
   *  (the stream row carries it) and for a video filed under none. */
  category?: { id: string; name: string };
  /** How the player should ingest `url`. Absent (every Twitch path) means HLS. */
  kind?: 'hls' | 'flv' | 'mp4';
  /** VOD starts only: status, length, where to begin, and whether this VOD is
   *  standing in for a live broadcast the viewer rewound. */
  vod?: VodStartInfo;
  /** Twitch live and VOD (SN-40): the picture served. Absent for other streams. */
  view?: 'landscape' | 'vertical';
  /** Twitch live and VOD: the view the core resolved this start to want. */
  wanted?: 'landscape' | 'vertical';
  /** The stream also broadcasts a playable portrait picture (dual-format). */
  vertical_available?: boolean;
  /** The served ladder is taller than wide; absent when unknown. */
  portrait?: boolean;
  /** Only `change_stream_view` to vertical: that pick gave up relayed ad-free playback. */
  gave_up_ad_free?: boolean;
  /** The solo start ticket; a `vertical-available` event names its start by it. */
  ticket?: number;
  /** Why ad-free playback is not in use although it is on: 'vertical'. */
  reason?: string;
};

/** Chat-replay coordinates for a clip. Every field is optional: a clip whose parent VOD
 *  has expired still plays, it just has no chat to show. */
export type ClipSource = {
  video_id?: string;
  vod_offset?: number;
  duration?: number;
  broadcaster_login?: string;
};

/** The current stream's ad source, surfaced as an unobtrusive note in the player. */
export type AdSource = {
  mode: string;
  entitled: boolean;
  region?: string;
  /** Why ad-free is not in use although it is on (SN-40, phones: 'vertical'). */
  reason?: string;
};

/** Derive the player ad-source note from a stream start result. */
function adSourceFrom(result: StreamStartResult): AdSource | null {
  if (!result.mode) return null;
  const source: AdSource = { mode: result.mode, entitled: !!result.entitled, region: result.proxy_region };
  // Only a phone's vertical session carries one; every other source is as before.
  if (result.reason) source.reason = result.reason;
  return source;
}

/**
 * Log when the resolver fell back to a different quality because the saved
 * preference wasn't offered for this stream. No longer toasts: that fired on
 * nearly every stream and was overbearing. The player surfaces the fallback as
 * part of its unobtrusive top-left stream note instead. Silent when the two are
 * equivalent (e.g. "480" vs "480p30"), which is just a naming difference.
 */
function logQualityFallback(requested: string | undefined, actual: string | undefined) {
  // A start before settings load (a launch link) asks with no quality: the
  // stream is fine, and there is no preference to have fallen back from. This
  // used to throw on `.trim()` and fail the whole start.
  if (!requested || !actual || qualitiesEquivalent(requested, actual)) return;
  Logger.info(`[Stream] Quality fallback: ${requested} -> ${actual}`);
}

export interface Toast {
  id: number;
  /** A short heading drawn above the message. */
  title?: string;
  message: string | React.ReactNode;
  type: 'info' | 'success' | 'warning' | 'error' | 'live' | 'channel_points';
  action?: {
    label: string;
    onClick: () => void;
  };
  timeoutId?: ReturnType<typeof setTimeout>;
  /** Milliseconds on screen; 0 keeps it until it is dismissed or taken down. */
  duration: number;
  createdAt: number;
}

export type SettingsTab = 'Profile' | 'Interface' | 'Player' | 'Chat' | 'Moderation' | 'Overlay' | 'Theme' | 'Integrations' | 'Plugins' | 'Notifications' | 'Automations' | 'Cache' | 'Command Palette' | 'Keybindings' | 'Backup' | 'Support' | 'Analytics';

export type MarketplaceTab = 'discover' | 'installed' | 'sources';

export interface MarketplaceOpenOptions {
  tab?: MarketplaceTab;
  pluginId?: string;
  detail?: boolean;
  expand?: string;
}

export interface MarketplaceRequest extends MarketplaceOpenOptions {
  tab: MarketplaceTab;
  seq: number;
}

export type HomeTab = 'following' | 'recommended' | 'browse' | 'search' | 'category' | 'tag';

/** Where the Tag page was opened from: the Home tab, and for a category
 *  return the category itself. */
export interface TagPageReturn {
  tab: HomeTab;
  category: TwitchCategory | null;
}

/** Where leaving the Tag page lands (Back, or a platform with no tags). A
 *  missing return, a category return with no category, or a return to the Tag
 *  page itself lands on Following when signed in and Discover when signed
 *  out, never on an empty category tab. */
export function tagReturnTarget(ret: TagPageReturn | null, isAuthenticated: boolean): TagPageReturn {
  if (!ret || ret.tab === 'tag' || (ret.tab === 'category' && !ret.category)) {
    return { tab: isAuthenticated ? 'following' : 'recommended', category: null };
  }
  return { tab: ret.tab, category: ret.tab === 'category' ? ret.category : null };
}

/** Whether the Tag page's forward step can be taken from here: the tab Back
 *  landed on, and for a category return that same category. NavFlipper and
 *  `navigateForward` share it, so the control never offers a step the store
 *  will not take. */
export function tagForwardFits(
  rec: { from: TagPageReturn } | null,
  tab: HomeTab,
  category: TwitchCategory | null,
): boolean {
  if (!rec || rec.from.tab !== tab) return false;
  if (tab !== 'category') return true;
  return !!rec.from.category && !!category && categorySelectionKey(rec.from.category) === categorySelectionKey(category);
}

export interface MediaInfo {
  id?: string;
  broadcaster_id?: string;
  user_id?: string;
  /** VOD owner login (lowercase). Present on TwitchVideo-sourced plays; used to
   *  bind the channel for VOD chat replay + the replay/live toggle. */
  user_login?: string;
  broadcaster_name?: string;
  user_name?: string;
  title?: string;
  view_count?: number;
  thumbnail_url?: string;
  created_at?: string;
  game_id?: string;
  game_name?: string;
  language?: string;
  /** Clips only: the source broadcast and the window inside it, used to address chat
   *  replay. Grouped rather than spread as loose fields because `duration` would collide
   *  with TwitchVideo's, which is a formatted string ("1h23m45s") not seconds. Present
   *  when the clip came from a grid; the resolver supplies it for a clip opened from a
   *  link. Absent when the parent VOD has expired. */
  clip_source?: ClipSource;
  /** Videos only: where to begin, in seconds (a clip's moment in its broadcast).
   *  Wins over the saved position Rust answers with. */
  start_at?: number;
}

/** Pull the chat-replay coordinates off a clip. Returns undefined when the clip has no
 *  usable source, which is normal once the parent broadcast has expired. */
export function clipSourceOf(clip: {
  video_id?: string;
  vod_offset?: number;
  duration?: number;
  broadcaster_login?: string;
}): ClipSource | undefined {
  if (!clip.video_id || clip.vod_offset == null) return undefined;
  return {
    video_id: clip.video_id,
    vod_offset: clip.vod_offset,
    duration: clip.duration,
    broadcaster_login: clip.broadcaster_login,
  };
}

// Types for drops data - matches backend DropCampaign struct
export interface DropCampaign {
  id: string;
  name: string;
  game_id: string;
  game_name: string;
  description: string;
  image_url: string;
  start_at: string;
  end_at: string;
  time_based_drops: Array<{
    id: string;
    name: string;
    required_minutes_watched: number;
    benefit_edges: Array<{
      id: string;
      name: string;
      image_url: string;
    }>;
  }>;
  is_account_connected: boolean;
  allowed_channels: Array<{ id: string; name: string }>;
  is_acl_based: boolean;
  details_url?: string;
}

interface DropsCache {
  // All campaigns for reference
  campaigns: DropCampaign[];
  // Map from game_id to campaigns (can have multiple per game)
  byGameId: Map<string, DropCampaign[]>;
  // Map from game_name (lowercase) to campaigns
  byGameName: Map<string, DropCampaign[]>;
  // Timestamp when data was last fetched
  lastFetchedAt: number;
}

// Cache duration: 15 minutes in milliseconds (backend uses 5 min, we use 15 for frontend)
const DROPS_CACHE_DURATION = 15 * 60 * 1000;

export interface AppState {
  settings: Settings;
  followedStreams: TwitchStream[];
  offlineFollowedChannels: TwitchStream[];
  setOfflineFollowedChannels: (channels: TwitchStream[]) => void;
  /** user_id -> last broadcast ISO time for the offline roster (Rust snapshot). */
  offlineLastBroadcasts: Record<string, string | null>;
  /** When Rust last refreshed the offline roster (unix seconds); null until it has. */
  offlineFollowsAt: number | null;
  /** Seed every Home section from the Rust snapshot (mount, window boot). */
  applyHomeSnapshot: (snapshot: HomeSnapshot) => void;
  /** Apply one changed section from the `home-snapshot` event. */
  applyHomeUpdate: (update: HomeSnapshotUpdate) => void;
  /** Active drop campaigns (Rust snapshot); Home keys them by game id and name. */
  dropsCampaigns: DropCampaign[];
  /** Lower-cased game names of campaigns the account is actively in (Sidebar indicator). */
  dropsActiveGameNames: string[];
  /** Times a Home has mounted this session: the entrance stagger runs on the first only. */
  homeOpenCount: number;
  /** Scroll offset of the Home grid when it last unmounted, restored on the next mount. */
  homeScrollTop: number;
  recommendedStreams: TwitchStream[];
  recommendedCursor: string | null;
  hasMoreRecommended: boolean;
  isLoadingMore: boolean;
  /** Home's Discover list on the unified view, finished in Rust (the
   *  `unified_discover` snapshot section): ranked, one card per channel, follows
   *  and live favourites already out. Rendered as-is. */
  unifiedDiscover: TwitchStream[];
  /** The Sidebar's second section, finished in Rust for the platform `scope`
   *  it was built for (the `sidebar_discover` snapshot section). Shown only
   *  under that scope, so a list from before a platform switch never is. */
  sidebarDiscover: { scope: string; streams: TwitchStream[] } | null;
  /** Your channels across every platform, finished in Rust (the `following`
   *  snapshot section): live favourites, the other live follows and the
   *  offline roster. Home and the Sidebar only filter to their platform. */
  following: FollowingLists;
  /** The revision of the `following` lists held, -1 before any arrived. */
  followingRev: number;
  /** Rust's lists have arrived in this window (a snapshot or a push). */
  followingApplied: boolean;
  /** Favorite presses on their way, by tagged key (utils/favoriteLabel). */
  favoritePending: Record<string, FavoritePending>;
  /** A row's key to the `id:` key Rust stored it under, when they differ. */
  favoriteAlias: Record<string, string>;
  /** Moves on every change a favorite label can read: lists rendering
   *  hearts select it. */
  favoriteVersion: number;
  /** The unified Categories tab's "On other platforms" row, built in Rust. */
  otherCategories: ProviderCategory[];
  /** The Categories tab's favorites row, built in Rust with live counts. */
  favoriteCategories: TwitchCategory[];
  streamUrl: string | null;
  // The quality the resolver is actually serving right now (canonical name from
  // the playlist). May differ from `settings.quality` if the saved preference
  // wasn't offered for this stream and we fell back to the closest match.
  activeQuality: string | null;
  /** Quality menu for the current stream (variant names + best/worst), as
   *  resolved natively. The player's quality selector is built from this. */
  availableQualities: string[];
  /** Actual resolution of the Source (`best`) rendition (e.g. `"1080p60"`). */
  sourceQuality: string | null;
  /** How the current live stream is being served ad-free (entitlement vs proxy). */
  adSource: AdSource | null;
  /** The rendition "Auto" plays right now, as Rust's link governor reports it
   *  (`playback-adapt`). Null when the stream is not adapting. */
  autoQuality: string | null;
  /** How the player should ingest `streamUrl`. 'hls' for every Twitch stream and
   *  for provider streams served through the relay; 'mp4' for clips/VODs played
   *  directly; 'flv' for platforms with no HLS rendition. Null when idle. */
  playbackKind: 'hls' | 'flv' | 'mp4' | null;
  currentStream: TwitchStream | null;
  /** Lowercase channel logins currently open in any StreamNook MultiChat
   *  popout window. The main app gates the in-app chat widget on this set —
   *  if you're watching a stream whose chat already lives in a popout, the
   *  popout becomes the sole chat surface for that channel (no duplicate
   *  chat panel in main). Maintained by the tray bridge from events the
   *  popout windows emit on their channel-list changes. */
  channelsInPopouts: Set<string>;
  currentMediaType: 'live' | 'clip' | 'video' | 'offline_chat' | null;
  originalMediaUrl: string | null;
  /** Rust's description of the VOD the player is running (status, length,
   *  start position), from `start_stream`'s `vod`. Null for live, clips and
   *  idle. The player gates every live-only mechanism off this. */
  vodPlayback: VodStartInfo | null;
  /** The live channel the viewer rewound into its recording. `currentStream`,
   *  chat and `currentMediaType: 'live'` stay on the live channel; only the
   *  relay plays the VOD, and the player offers "Back to live". */
  liveRewind: { channel: string; videoId: string } | null;
  /** The open offline room (Rust `open_offline_room`) while the main view is a
   *  channel's offline chat; null otherwise, or when the lookup failed. */
  offlineRoom: OfflineRoom | null;
  /** The room's channel is live but was not started (Auto-join is off, a VOD
   *  is playing, or its playback failed): the live row the room offers. */
  offlineRoomLive: TwitchStream | null;
  /** The room is starting its now-live stream. */
  offlineRoomJoining: boolean;
  /** Counts the viewer's opens (a stream, its offline room, a VOD or clip),
   *  so the phone puts that chat in front even when the channel did not
   *  change. A restart or a quality change is not an open. */
  streamOpenSeq: number;
  /** Whether the current live broadcast can be rewound (the channel keeps
   *  VODs). null while unknown or not live; Rust answers once per live start
   *  from a cached lookup, so the player can say "VODs are off" up front. */
  liveRewindAvailable: boolean | null;
  /** Broadcast time at recording position 0 (ISO), from the same lookup. The
   *  player's broadcast timeline is anchored on it. */
  liveRewindAnchor: string | null;
  /** Where the viewer left this broadcast before this playback (recording
   *  seconds), for the timeline's "you left here" mark. Rust decides it. */
  liveLeftOffSecs: number | null;
  /** Why rewind is off when it is not "VODs turned off" (Rust's words), e.g.
   *  a channel that limits its recordings to a viewer it leaves out. */
  liveRewindReason: string | null;
  /** Rewind the live broadcast into its recording VOD at an absolute
   *  broadcast position, or `behindSecs` behind now (null = from the start).
   *  No-op unless a Twitch live stream is playing. */
  rewindLive: (target: { positionSecs?: number; behindSecs?: number | null }) => Promise<void>;
  /** Leave a rewind and rejoin the live edge. */
  returnToLive: () => Promise<void>;
  /** Phones (SN-40): the picture playing, `landscape` or `vertical`; null for
   *  a stream that is not Twitch's, and always null on desktop. */
  streamView: StreamView | null;
  /** The stream also broadcasts a playable portrait picture: the Vertical
   *  pill shows. */
  verticalAvailable: boolean;
  /** The core's answer for the served ladder's shape; null when it knows no
   *  size (the measured frame stands in then). */
  streamPortrait: boolean | null;
  /** The playing item's own frame shape (MobilePlayer), valid only for the URL
   *  it was measured on, so every start clears it by itself. */
  streamMeasuredPortrait: boolean | null;
  streamMeasuredUrl: string | null;
  /** This session's pick from the pill; null until one is made. */
  streamViewPick: StreamView | null;
  /** A view change is in flight: the pill waits for it. */
  changingStreamView: boolean;
  /** A switch to vertical gave up the ad-free relay: the note by the pill
   *  shows for a few seconds, once per switch. */
  verticalAdsNote: boolean;
  /** How the phone is held, and whether TV screen mode owns the picture: what
   *  the wanted view is read from. Mini, PiP and the keyboard never change it. */
  streamPosture: Posture;
  streamTvOwns: boolean;
  /** The pill: reloads the stream in `view` through `change_stream_view`, which
   *  keeps the saved quality and remembers the pick only when it served it. */
  changeStreamView: (view: StreamView) => Promise<void>;
  /** The watch layer's posture and TV facts; a change can restart a stream with
   *  both pictures into the one now wanted (never saved). */
  setStreamPosture: (posture: Posture, tvOwns: boolean) => void;
  /** MobilePlayer's measured frame for `url` (null at 0x0). */
  setStreamMeasuredPortrait: (url: string, portrait: boolean | null) => void;
  /** A Twitch clip playing in the centered overlay modal, or null. The modal is
   *  independent of the main stream pipeline (a clip is a direct MP4), so the
   *  current stream/chat stays mounted underneath and resumes on close — the
   *  viewer lands back exactly where they were. `created` (with `editUrl`) marks a
   *  clip the user just made, so the modal shows the full action bar underneath
   *  (Copy / Send to chat / Edit / Open) — the all-in-one post-create surface. */
  clipModal: {
    url: string;
    info: MediaInfo;
    created?: boolean;
    editUrl?: string;
    shareOnly?: boolean;
    /** The room a made clip belongs to: "Send to chat" posts there, not to the watched room. */
    room?: { login: string; channelId: string };
  } | null;
  openClipModal: (
    url: string,
    info: MediaInfo,
    opts?: { created?: boolean; editUrl?: string; shareOnly?: boolean; room?: { login: string; channelId: string } },
  ) => void;
  closeClipModal: () => void;
  /** In-popout VOD player (parallel to clipModal). A VOD needs the HLS relay, so
   *  this only plays in the popout when main is closed (chat-only); otherwise the
   *  VOD routes to the main player. */
  vodModal: { url: string; info: MediaInfo } | null;
  openVodModal: (url: string, info: MediaInfo) => void;
  closeVodModal: () => void;
  /** Opens the clip editor (Rust's clip session) for what plays, or for the room a
   *  `/clip` was typed in. A window without the editor hands the request to the main
   *  window, which knows what plays. */
  createClip: (req?: ClipRequest) => Promise<void>;
  setCurrentStream: (stream: TwitchStream | null) => void;
  chatPlacement: string;
  isLoading: boolean;
  /** Mobile device-code login: the code + verify URL to show while the backend
   * polls for authorization; null when no login is in progress. */
  deviceCodeInfo: { userCode: string; verificationUri: string } | null;
  // The code of the Twitch sign-in in progress, kept so the in-app page can be
  // swapped for approval on another device without restarting the flow.
  twitchLoginCode: { userCode: string; verificationUri: string } | null;
  isSettingsOpen: boolean;
  settingsInitialTab: SettingsTab | null;
  // DOM id of a settings section to scroll to when the dialog opens (e.g. from a
  // right-click shortcut). Consumed by SettingsDialog, cleared on close.
  settingsInitialSection: string | null;
  // Title of a settings row to land on when the dialog opens (a link in the
  // update notes). Consumed by SettingsDialog, cleared on close.
  settingsInitialRow: string | null;
  // Monotonic counter bumped on every openSettings(...) call so SettingsDialog
  // handles repeat deep links and same-page top-resets once per request.
  settingsNavSeq: number;
  // Twitch user_id of the member whose public StreamNook profile is open in
  // the draggable viewer overlay, or null when closed.
  profileViewerUserId: string | null;
  // When set, the viewer is showing the CURRENT user's own profile as a LIVE
  // preview of what others see while they edit it in Settings. The overlay
  // PREFERS these values over its fetched/local state so edits reflect
  // instantly. null = a normal view (another member, or no preview). Cleared
  // whenever the viewer closes or opens a different (non-preview) profile.
  // `badgeRevision` is a bump counter: incrementing it makes the overlay
  // re-resolve the worn-badge row (a loadout edit) without a full reload.
  profileViewerPreview: {
    hiddenSections: string[];
    profileTheme: string;
    badgeRevision: number;
  } | null;
  isCommandPaletteOpen: boolean;
  /** When the palette last opened: its channel previews load fresh once per
   *  opening (SN-758). */
  commandPaletteOpenedAt: number;
  /** The text the palette opens with: the title bar's search hands over what
   *  was typed there ("More results"); '' otherwise. */
  commandPaletteSeed: string;
  updateInfo: { current_version: string; latest_version: string; releases_behind?: number | null } | null;
  showLiveStreamsOverlay: boolean;
  showMarketplaceOverlay: boolean;
  setShowMarketplaceOverlay: (show: boolean) => void;
  /** What the next Marketplace open should land on; PluginsSettings reads and clears it. */
  marketplaceRequest: MarketplaceRequest | null;
  openMarketplace: (opts?: MarketplaceOpenOptions) => void;
  clearMarketplaceRequest: () => void;
  /** A Drops tab the next Drops open should land on; DropsCenter reads and clears it. */
  dropsTabRequest: 'settings' | null;
  openDrops: (opts?: { tab?: 'settings' }) => void;
  clearDropsTabRequest: () => void;
  /** Takes the person to where a plugin lives: its home, or its Installed card. */
  openPluginHome: (pluginId: string) => void;
  showDropsOverlay: boolean;
  /**
   * Latches true the first time the user opens the drops overlay this session.
   * Sidebar gates its drops-inventory fetch on this so we don't poll Twitch
   * for inventory data when the user has shown no interest in drops.
   */
  dropsOverlayEverOpened: boolean;
  showBadgesOverlay: boolean;
  badgesOverlayInitialPaintId: string | null;
  badgesOverlayInitialBadgeId: string | null;
  /** Open on the StreamNook tab; a string also opens that cosmetic's card. */
  badgesOverlayInitialStreamNook: boolean | string;
  // Generic deep-link target for tabs without a dedicated detail modal (Twitch,
  // BetterTTV, Chat Clients): open the overlay on `tab` and filter to `query`
  // (a badge title) so the clicked badge surfaces. Set by openBadgesWithTarget.
  badgesOverlayInitialTarget: { tab: string; query?: string } | null;
  // 7TV "Emote Sets" editor dashboard. Optional initial channel (by Twitch id)
  // and tab so a contextual launch (e.g. from the moderator menu) can open it
  // pre-selected.
  showEmoteSetsOverlay: boolean;
  emoteSetsOverlayInitialTwitchId: string | null;
  emoteSetsOverlayInitialTab: 'emotes' | 'sets' | 'editors' | null;
  // When set, the 7TV Emotes overlay shows a focused detail for this emote with
  // a cross-channel "add to a set" picker. Set by clicking an emote in chat.
  emoteSpotlight: { id: string; name: string } | null;
  showWhispersOverlay: boolean;
  /** Your songs (components/songs/SongsPanelHost): open, with the song shown
   *  in detail by its history key, or null for the list. Presentation only;
   *  the songs are Rust's. */
  songsPanel: { focus: string | null } | null;
  /** Your clips (components/clips/MyClipsPanelHost), opened from the title
   *  bar's account menu. Presentation only; the list is Rust's. */
  myClipsOpen: boolean;
  showDashboardOverlay: boolean;
  whisperTargetUser: { id: string; login: string; display_name: string; profile_image_url?: string } | null;
  isHomeActive: boolean;
  isAuthenticated: boolean;
  // True from launch until the initial credential check resolves. The boot
  // overlay covers the UI while this is set, so the logged-out Home never
  // flashes before stored credentials have been verified.
  isBooting: boolean;
  currentUser: TwitchUser | null;
  /** Local user's FFZ subscriber status; gates which FFZ effect emotes the
   *  picker/tab-complete offer (rendering is never gated). */
  ffzIsSubwoofer: boolean;
  dropProgressActive: boolean;
  setDropProgressActive: (active: boolean) => void;
  // True when every watch-time reward for the game currently being watched is
  // already earned — nothing left to farm. Drives the title-bar "done" state.
  // Set by the DropProgressController; independent of dropProgressActive so a
  // finished game reads as complete rather than idle.
  dropProgressComplete: boolean;
  setDropProgressComplete: (complete: boolean) => void;
  // True when an external provider (an opt-in plugin) is registered for the
  // generic drops feature. Set by the always-mounted DropProgressController.
  // Provider-only controls render only when this is true; on its own core just
  // earns natively on the channel you watch, with no extra controls.
  externalDropsProvider: boolean;
  setExternalDropsProvider: (available: boolean) => void;
  // Latest live drop-progress status, written by the DropProgressController
  // (native watch-to-earn, or an external provider). It survives the Drops
  // overlay closing, so a reopened overlay can immediately show current
  // progress. Null when nothing is currently progressing a drop.
  liveDropProgress: DropProgressStatus | null;
  setLiveDropProgress: (status: DropProgressStatus | null) => void;
  isTheaterMode: boolean;
  originalChatPlacement: string | null;
  // Borderless full screen: the whole app window (title bar, sidebar, player,
  // chat) covers the entire screen including over the taskbar. Users know it
  // as Theater mode (F11). Distinct from isTheaterMode, which is Compact
  // View's internal name, and from player fullscreen (video only). Mirrors the
  // actual OS window state.
  isWindowFullscreen: boolean;
  /** Plyr CSS fullscreen is active (single player or a MultiNook tile). Set by
   *  utils/windowFullscreen; drives the fullscreen chat overlay in App. */
  isPlayerFullscreen: boolean;
  /** The player's hover overlay (controls) is currently shown. Mirrored from
   *  VideoPlayer so the fullscreen chat overlay can hide with the controls. */
  playerOverlayVisible: boolean;
  /** Chat brought up over the player's full screen (the chat button or C).
   *  Every full screen starts without it; a hand-off between players keeps it. */
  fsChatOpen: boolean;
  toggleFsChat: () => void;
  toasts: Toast[];
  isAutoSwitching: boolean;
  /** The login of a stream whose streamer dropped and is being waited out
   *  (Rust decides; the player says so), or null. */
  streamReconnecting: string | null;
  // Track when raid redirect occurred to prevent auto-switch from overriding
  profileModalUser: TwitchStream | null;
  setProfileModalUser: (user: TwitchStream | null) => void;
  /** Which tab the streamer profile modal opens on (About by default; the
   *  player-overlay "Clips & videos" button opens straight to Clips). */
  profileModalInitialTab: 'about' | 'clips' | 'videos';
  /** Open the streamer profile modal directly on its Clips/VODs view. */
  openStreamerMedia: (user: TwitchStream) => void;
  // Navigation state for deep linking
  homeActiveTab: HomeTab;
  /** Which platform the app is scoped to. `all` is the unified cross-platform
   *  view; a provider id makes the sidebar, Home and search that platform's.
   *  Persisted, so the app reopens where you left it. */
  activePlatform: ProviderId | 'all';
  homeSelectedCategory: TwitchCategory | null;
  /** The category you most recently backed out of, so navigation has somewhere
   *  forward to go. Cleared the moment you open a different one — going
   *  somewhere new ends the retrace, the way a browser drops its forward stack
   *  when you follow a fresh link. */
  homeLastExitedCategory: TwitchCategory | null;
  streamOriginCategory: TwitchCategory | null;
  /** Another platform's category drilled into on Home's Categories tab. In the
   *  store so the player's category link can open it, not only Home. */
  homeProviderCategory: ProviderCategory | null;
  /** The platform category last backed out of, so Forward can re-enter it. */
  homeLastExitedProviderCategory: ProviderCategory | null;
  /** The Tag page's picked tags (1 to 5) while `homeActiveTab` is 'tag'; [] otherwise. */
  homeTagPage: string[];
  /** Where Back leaves the Tag page for; null off the Tag page. */
  homeTagReturn: TagPageReturn | null;
  /** The Tag page you last backed out of and where you backed out to, so
   *  Forward can re-enter it from there; cleared by any new destination. */
  homeLastExitedTag: { tags: string[]; from: TagPageReturn } | null;
  /**
   * Tab the most recent search was launched from. Used to send the user back to
   * a real page (instead of an empty "search" view) after they exit a stream
   * that was opened directly from search results.
   */
  searchReturnTab: HomeTab;
  homeCategoryTab: 'live' | 'clips' | 'videos';
  /** The category page's picked tags: one category's (its name trimmed and
   *  lowercased, as `categoryKey` makes it) while you are in it. Kept here so
   *  they survive Home unmounting under the player; Home clears them on leaving
   *  the category. */
  homeCategoryTags: { key: string; tags: string[] };
  
  // Media sorting and filtering state
  clipsPeriod: string;
  videosSort: string;
  videosPeriod: string;
  mediaSearchQuery: string;
  setClipsPeriod: (period: string) => void;
  setVideosSort: (sort: string) => void;
  setVideosPeriod: (period: string) => void;
  setMediaSearchQuery: (query: string) => void;

  // Category cache
  cachedTopGames: TwitchCategory[];
  cachedGamesCursor: string | null;
  cachedHasMoreGames: boolean;
  cachedTopGamesTimestamp: number;
  dropsSearchTerm: string;
  // Centralized drops cache
  dropsCache: DropsCache | null;
  isLoadingDropsCache: boolean;
  // Hype Train state
  currentHypeTrain: HypeTrainData | null;
  setCurrentHypeTrain: (train: HypeTrainData | null) => void;
  // Hype Train status for stream badges (channel_id -> { level, isGolden })
  activeHypeTrainChannels: Map<string, { level: number; isGolden: boolean; look?: HypeTrainLookData }>;
  /** Something says the stream ended; Rust confirms and decides. `'player'`
   *  when the player stalled, so a stream still live is reloaded in place. */
  handleStreamOffline: (trigger?: 'player') => Promise<void>;
  /** Merge fresh fields into the watched stream (viewers/title from a provider
   *  metadata poll). No-op when nothing is playing. */
  patchCurrentStream: (partial: Partial<TwitchStream>) => void;
  /** `sticky` keeps the toast on screen until it is dismissed or removed by
   *  id; pass `id` to be able to remove it. */
  /** `islandOnly` records it in the Dynamic Island's history without the
   *  toast, for an answer already shown elsewhere. */
  addToast: (message: string | React.ReactNode, type: 'info' | 'success' | 'warning' | 'error' | 'live' | 'channel_points', action?: { label: string; onClick: () => void }, options?: { skipIsland?: boolean; islandOnly?: boolean; alwaysShow?: boolean; avatarUrl?: string; avatarSevenTvId?: string; source?: 'plugin'; sticky?: boolean; id?: number; title?: string; songKey?: string; notice?: NoticeId }) => void;
  removeToast: (id: number) => void;
  loadSettings: () => Promise<void>;
  updateSettings: (newSettings: Settings) => Promise<void>;
  /** Sets Rust-owned `chat_design` fields (`RUST_OWNED_CHAT_DESIGN_FIELDS`) in
   *  this window's store from an answer Rust just gave (the badge services
   *  switches, SN-296). Local only: it writes nothing anywhere, and a name
   *  outside that list is ignored. */
  setRustOwnedChatDesign: (
    fields: Partial<Pick<NonNullable<Settings['chat_design']>, 'badge_order' | 'hidden_badge_providers'>>,
  ) => void;
  watchStreaks: Record<string, number>;
  /** Twitch channel id -> its Shared Viewership group, for the stream cards.
   *  Owned by Rust's home snapshot; only channels in a group are present, and
   *  keys are Twitch ids, so read it for Twitch streams only. */
  collaborations: Record<string, Collaboration>;
  /** Twitch channel id -> its Shared Chat session, for the stream cards, when
   *  the channel is not also in a Shared Viewership group. Owned by Rust's home
   *  snapshot, Twitch ids only, like `collaborations`. */
  sharedChats: Record<string, SharedChat>;
  /** Home's Continue Watching row, owned by Rust's home snapshot. Derived from
   *  the local VOD watch-position store, so it is present on the first paint
   *  after a cold start. */
  continueWatching: ContinueWatchingItem[];
  /** Fetch stamp; null means the section has never been built (the spinner
   *  condition, matching offlineFollowsAt). */
  continueWatchingAt: number | null;
  /** Drop a VOD from the row and forget its position. */
  dismissContinueWatching: (videoId: string) => Promise<void>;
  loadFollowedStreams: () => Promise<void>;
  loadRecommendedStreams: () => Promise<void>;
  loadMoreRecommendedStreams: () => Promise<void>;
  /** `preResolved` is for a stream whose relay is ALREADY serving, which today
   *  means a MultiNook tile promoted to the solo player: the resolve happened
   *  when the tile started and `promote_multi_nook_tile` reuses it, so the only
   *  thing left to run is the session setup below. Passing it skips the resolve
   *  invoke and nothing else. */
  startStream: (channel: string, streamInfo?: TwitchStream, skipChatRefresh?: boolean, preResolved?: StreamStartResult) => Promise<void>;
  // `chatOnly` skips the VOD lookup and replay: used when the channel is LIVE
  // but playback failed, where loading a past broadcast would contradict what
  // the user was told and swap chat to historical replay.
  // `playVod` opens the room and starts its latest broadcast (Home's "Watch VOD").
  startOfflineChat: (channel: string, streamInfo?: TwitchStream, opts?: { chatOnly?: boolean; playVod?: boolean }) => Promise<void>;
  /** Play the room's latest broadcast inside the room: chat, the session and
   *  its go-live watch all stay. */
  playOfflineRoomVod: () => Promise<void>;
  /** Stop the room's VOD and return to the room screen. */
  leaveOfflineRoomVod: () => Promise<void>;
  /** The signed-in viewer's own channel: its offline room, which starts the
   *  stream itself when the channel is live. */
  openOwnChannel: () => Promise<void>;
  playMedia: (type: 'clip' | 'video', url: string, info: MediaInfo) => Promise<void>;
  stopStream: (options?: { preserveBackend?: boolean }) => Promise<void>;
  /** Restart the current stream (stops and starts again). `quiet` skips the
   *  confirmation toast, for a reload the viewer did not ask for. `ifUrl` makes
   *  the restart a no-op when the stream's URL is no longer that one (a swap
   *  replaced the stream the caller saw). A call made while a restart is
   *  running returns that restart. `reason` names an AUTOMATIC reload (the
   *  player recovering on its own); Rust counts those per channel and logs
   *  them. Absent = the viewer asked. */
  restartStream: (options?: { quiet?: boolean; ifUrl?: string; reason?: AutoReloadReason }) => Promise<void>;
  isRestartingStream: boolean;  // True from restart begin until the new stream URL lands; the player freezes its loader on this so it doesn't poll a dead backend
  /** Phone only: why a provider stream has no picture while its chat keeps
   *  running (it ended, is offline, or failed to start). Keyed by the stream's
   *  `makeKey`, so it can only ever describe the stream it was written for;
   *  the player shows it while `streamUrl` is the `'offline'` marker. */
  playbackNotice: { key: string; message: string } | null;
  reloadStreamAndChat: () => Promise<void>;  // Hard refresh: restart the stream AND reconnect/reload chat
  getAvailableQualities: () => Promise<string[]>;
  changeStreamQuality: (quality: string) => Promise<void>;
  /** Swap rendition without persisting or notifying. See the implementation. */
  applyTransientQuality: (quality: string) => Promise<void>;
  /** Apply a backend ad auto-pivot: the relay already hot-swapped to a clean
   *  region, so point the player at the fresh URL to resync cleanly. */
  applyAdPivot: (url: string, region?: string, source?: { mode?: string; entitled?: boolean }) => void;
  /** Follow Rust's link governor for the solo player: show the rendition
   *  "Auto" plays, and reload when the relay restarted on another one. */
  applyLinkAdapt: (adapt: PlaybackAdapt) => void;
  openSettings: (initialTab?: SettingsTab, initialSection?: string, initialRow?: string) => void;
  closeSettings: () => void;
  closeProfileViewer: () => void;
  // Open the viewer in LIVE-PREVIEW mode for the current user's own profile,
  // seeding it with the values currently being edited in Settings.
  openProfilePreview: (
    userId: string,
    override: { hiddenSections: string[]; profileTheme: string },
  ) => void;
  // Merge a partial edit into the active preview override (no-op when no
  // preview is open). `bumpBadges` re-resolves the worn-badge row.
  updateProfilePreview: (
    partial: { hiddenSections?: string[]; profileTheme?: string; bumpBadges?: boolean },
  ) => void;
  openCommandPalette: (seed?: string) => void;
  closeCommandPalette: () => void;
  toggleCommandPalette: () => void;
  setUpdateInfo: (info: { current_version: string; latest_version: string; releases_behind?: number | null } | null) => void;
  setShowLiveStreamsOverlay: (show: boolean) => void;
  setShowDropsOverlay: (show: boolean) => void;
  setShowBadgesOverlay: (show: boolean) => void;
  openBadgesWithPaint: (paintId: string) => void;
  openBadgesWithBadge: (badgeId: string) => void;
  openBadgesOnStreamNook: (slug?: string) => void;
  openBadgesWithTarget: (target: { tab: string; query?: string }) => void;
  openTwitchBadge: (setId: string, version: string) => void;
  setShowEmoteSetsOverlay: (show: boolean) => void;
  openEmoteSets: (opts?: { twitchId?: string; tab?: 'emotes' | 'sets' | 'editors' }) => void;
  openEmoteSpotlight: (emoteId: string, name: string) => void;
  setEmoteSpotlight: (e: { id: string; name: string } | null) => void;
  setShowWhispersOverlay: (show: boolean) => void;
  openSongs: (focus?: string | null) => void;
  closeSongs: () => void;
  setSongsFocus: (key: string | null) => void;
  openMyClips: () => void;
  closeMyClips: () => void;
  setShowDashboardOverlay: (show: boolean) => void;
  openWhisperWithUser: (user: { id: string; login: string; display_name: string; profile_image_url?: string }) => void;
  clearWhisperTargetUser: () => void;
  toggleTheaterMode: () => void;
  toggleWindowFullscreen: () => Promise<void>;
  toggleKeepOnTop: () => Promise<void>;
  loginToTwitch: () => Promise<void>;
  switchTwitchLoginToAnotherDevice: () => void;
  logoutFromTwitch: () => Promise<void>;
  /** Make a linked account the main (watch & stream as it), then re-establish identity. */
  setActiveAccount: (userId: string) => Promise<void>;
  /** Sign out of the main; promote a linked account if one exists, else full sign-out. */
  signOutActiveAccount: () => Promise<void>;
  /** Internal: refresh watched identity + follows + accounts + chat after the primary slot changes. */
  reestablishIdentityAfterSwitch: () => Promise<void>;
  checkAuthStatus: () => Promise<void>;
  toggleHome: () => void;
  exitStream: (options?: { preserveBackend?: boolean }) => Promise<void>;
  // Navigation actions for deep linking
  setHomeActiveTab: (tab: HomeTab) => void;
  setActivePlatform: (platform: ProviderId | 'all') => void;
  setHomeSelectedCategory: (category: TwitchCategory | null) => void;
  /** One step out: the stream drops you back onto Home, a category drops you
   *  back to browse. Owned here rather than in a view because the control that
   *  drives it lives in the title bar and can see none of them. */
  navigateBack: () => void;
  /** One step back in, reversing navigateBack: browse re-enters the category
   *  you just left, Home returns to the stream. */
  navigateForward: () => void;
  setStreamOriginCategory: (category: TwitchCategory | null) => void;
  setHomeProviderCategory: (category: ProviderCategory | null) => void;
  /** Open what a stream's category label points at (utils/streamCategory). */
  openStreamCategory: (target: StreamCategoryTarget) => void;
  /** Open the Tag page (SN-298) on up to 5 tags: White_Space removed, case
   *  duplicates dropped, the first 5 kept; nothing for none. Leaves full
   *  screen and another platform's view first, like a category. */
  openTagPage: (tags: string[]) => void;
  /** The Tag page's picks changed on the page: [] steps back out, more than
   *  5 is refused (false, nothing written). False off the Tag page. */
  setTagPageTags: (tags: string[]) => boolean;
  /** Drop the Tag page's forward step (a deliberate new destination: the tab
   *  strip, a category pill). */
  forgetTagForward: () => void;
  /** A category link: open the category's screen at once by id, with no name (Home asks for it). */
  openCategoryFromLink: (id: string) => void;
  /** An answer named a category: give every nameless copy of that id the name and art. */
  fillLinkedCategory: (id: string, category: TwitchCategory) => void;
  /** Close each layer drawn above Home that this store holds, through that layer's own closer. */
  closeLayersOverHome: () => void;
  /** The Recap card on Following (Rust's home snapshot), or null. */
  recapHomeCard: RecapHomeCard | null;
  /** The revision `recapHomeCard` came under; -1 before the first. */
  recapRev: number;
  /** The open Recap story (desktop), or null. Presentation state only. */
  recapStory: { year: number } | null;
  /** The story's thank-you video is playing: the one media hold keeps every player quiet. */
  recapAudioHeld: boolean;
  /** Open the Recap story for `year`. Leaves Compact View first, as a category link does. */
  openRecapStory: (year: number) => void;
  /** Close the story and release its media hold in one write. Every close goes through here. */
  closeRecapStory: () => void;
  /** The thank-you video started (true) or stopped (false). A start is refused while no story is open. */
  setRecapAudioHeld: (held: boolean) => void;
  /** Home's own tab choice. Not a person's action, so the boot watch ignores it. */
  autoSelectHomeTab: (tab: HomeTab) => void;
  setSearchReturnTab: (tab: HomeTab) => void;
  setHomeCategoryTab: (tab: 'live' | 'clips' | 'videos') => void;
  setHomeCategoryTags: (key: string, tags: string[]) => void;
  
  // Category cache actions
  setCachedTopGames: (games: TwitchCategory[], cursor: string | null, hasMore: boolean) => void;
  appendCachedTopGames: (games: TwitchCategory[], cursor: string | null, hasMore: boolean) => void;
  setDropsSearchTerm: (term: string) => void;
  navigateToHomeTab: (tab: HomeTab, category?: TwitchCategory) => void;
  navigateToCategoryByName: (categoryName: string) => Promise<void>;
  openDropsWithSearch: (searchTerm: string) => void;
  // Centralized drops cache actions
  loadActiveDropsCache: (forceRefresh?: boolean) => Promise<void>;
  getDropsCampaignByGameId: (gameId: string) => DropCampaign | undefined;
  getDropsCampaignByGameName: (gameName: string) => DropCampaign | undefined;
  // Mod Logs State
  modLogs: ModLogEvent[];
  /** Channels whose persisted history has already been merged in this session (avoids re-loading). */
  loadedModLogChannels: Set<string>;
  addModLog: (log: ModLogEvent) => void;
  /** Merge a channel's persisted mod-log history from disk into the live list. */
  loadModLogsForChannel: (channel: string) => Promise<void>;
  /** Drop in-memory entries (and the load-guard) for any channel not in the active set. */
  pruneModLogsToChannels: (activeChannels: string[]) => void;
  clearModLogs: () => void;
}

// Flags to ensure we only show session toasts once per app session

/** Newest-first, in-memory ceiling across channels. */
const MOD_LOG_CAP = 300;

/** Seconds to wait before each retry of a mod-log history load Rust rejected;
 *  the last wait repeats until the load succeeds or the channel closes. */
const MOD_LOG_RETRY_SECONDS = [1, 2, 4, 8, 16, 30];

/** The history load that owns each channel. A load keeps retrying only while it
 *  still owns its channel, so a channel is never retried by two loads at once. */
const modLogLoadOwner = new Map<string, number>();
let modLogLoadCount = 0;

/** Replace the entry with the same id in place, or put it on top. */
const upsertModLog =(logs: ModLogEvent[], entry: ModLogEvent): ModLogEvent[] => {
  const index = logs.findIndex((l) => l.id === entry.id);
  if (index === -1) return [entry, ...logs].slice(0, MOD_LOG_CAP);
  const next = logs.slice();
  next[index] = entry;
  return next;
};

// Shown once per app session, desktop only (the phone keeps boot quiet).
let hasShownWelcomeBackToast = false;

/** The next profile read while a held session's profile is out of reach. */
let heldSessionRecheck: ReturnType<typeof setTimeout> | null = null;

// The boot veil's fade-out (App.tsx), so a greeting waits for it to finish.
const BOOT_VEIL_FADE_MS = 450;

/** Run `task` once boot has visibly finished: the boot veil gone and the main
 *  thread idle. The welcome greeting springs the island open from JavaScript,
 *  frame by frame, and started in the same frame the veil began fading and Home
 *  mounted its grid, so it lost frames to both and visibly stuttered. */
function whenBootSettled(task: () => void): void {
  const settle = () => {
    window.setTimeout(() => {
      if (typeof window.requestIdleCallback === 'function') {
        window.requestIdleCallback(() => task(), { timeout: 1200 });
      } else {
        task();
      }
    }, BOOT_VEIL_FADE_MS);
  };
  if (!useAppStore.getState().isBooting) {
    settle();
    return;
  }
  const unsubscribe = useAppStore.subscribe((state) => {
    if (state.isBooting) return;
    unsubscribe();
    settle();
  });
}

// --- Watch session ------------------------------------------------------
//
// What the main window watches is a session Rust owns (services/watch_session.rs):
// the watched channel's EventSub subscription, the hype-train poll, Discord
// presence, raid redirects, the offline confirmation and the auto-switch pick,
// and the live check standing in for `stream.offline` on other platforms. This
// store tells it what is playing and acts on what it decides; the player and
// the chat panes stay here.

/** Why the player reloaded a live stream by itself (see `note_playback_reload`). */
export type AutoReloadReason = 'stall' | 'no-buffer' | 'gave-up' | 'wedge';

type StoreSet = (partial: Partial<AppState>) => void;
type StoreGet = () => AppState;

interface OfflineNotice {
  message: string;
  error: boolean;
}

/** What Rust decided about a stream that looked offline. */
type OfflineDecision =
  | { action: 'nothing'; why: string; ended?: boolean }
  | { action: 'still_live' }
  | { action: 'resume' }
  | { action: 'offline_chat' }
  | { action: 'notify'; notice: OfflineNotice }
  | { action: 'stop'; notice: OfflineNotice | null }
  | { action: 'switch_to'; stream: TwitchStream; notice: OfflineNotice | null };

let watchSessionListening = false;

/** A raid redirect follows only a stream still open in the layer: one being
 *  closed (its URL already dropped, its row not yet) stays closed. */
export function raidFollowAllowed(s: Pick<AppState, 'currentStream' | 'streamUrl' | 'isLoading'>): boolean {
  return !!s.currentStream && (!!s.streamUrl || s.isLoading);
}

interface QueueAdvanceEvent {
  reason: 'category_change';
  from_login: string;
  old_game: string;
  new_game: string;
  stream: TwitchStream;
  notice?: OfflineNotice | null;
}

export function canApplyQueueAdvance(
  s: Pick<AppState, 'currentMediaType' | 'vodPlayback' | 'currentStream' | 'streamUrl' | 'isLoading' | 'streamOpenSeq'>,
  fromLogin: string,
  savedSeq: number,
): boolean {
  return (
    !(isMultiNookActiveHook?.() ?? false) &&
    s.currentMediaType === 'live' &&
    !s.vodPlayback &&
    s.currentStream?.user_login?.toLowerCase() === fromLogin.toLowerCase() &&
    s.streamOpenSeq === savedSeq &&
    raidFollowAllowed(s)
  );
}

/** Subscribe once to the session's events, in the window that plays streams. */
function ensureWatchSessionListeners(set: StoreSet, get: StoreGet): void {
  if (watchSessionListening) return;
  watchSessionListening = true;

  // A raid to follow. The target row is a floor (ids and the raiding party's
  // size): startStream backfills the rest from the target's live row.
  void listen<{ reason: 'raid'; target: TwitchStream }>('watch-session://redirect', async (event) => {
    const { target } = event.payload;
    // Phone: a raid follows a stream that is open. One closed before the
    // notice (or during it) stays closed; the raid must not reopen the layer.
    if (IS_MOBILE && !raidFollowAllowed(get())) return;
    Logger.debug(`[WatchSession] Raid detected, joining ${target.user_login}`);
    get().addToast(`Raid starting! Joining ${target.user_login}...`, 'info');
    // Long enough to read the notice before the stream changes under it.
    await new Promise((resolve) => setTimeout(resolve, 1500));
    if (IS_MOBILE && !raidFollowAllowed(get())) {
      Logger.debug('[WatchSession] Stream closed during the raid notice; not following');
      return;
    }
    await get().startStream(target.user_login, target);
  });

  void listen('watch-session://offline', () => {
    void get().handleStreamOffline();
  });

  void listen<QueueAdvanceEvent>('watch-session://queue-advance', async (event) => {
    const payload = event.payload;
    if (!payload?.stream || !payload.from_login) return;
    const savedOpenSeq = get().streamOpenSeq;
    if (!canApplyQueueAdvance(get(), payload.from_login, savedOpenSeq)) return;
    if (payload.notice?.message) {
      get().addToast(payload.notice.message, payload.notice.error ? 'error' : 'info');
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
    if (!canApplyQueueAdvance(get(), payload.from_login, savedOpenSeq)) return;
    await get().startStream(payload.stream.user_login, payload.stream);
  });

  // Phones (SN-40): the v2 usher answered after the start returned. Applied
  // only for the start it names (applyLateView).
  if (IS_MOBILE) {
    void listen<VerticalAvailable>('vertical-available', (event) => {
      const p = event.payload;
      if (typeof p?.ticket !== 'number') return;
      onLateView(set, get, { ticket: p.ticket, available: !!p.available });
    });
  }

  // How many are waiting in the open offline room's chat (Rust, each minute).
  void listen<{ login: string; count: number }>('watch-session://waiting', (event) => {
    const { offlineRoom } = get();
    if (!offlineRoom || offlineRoom.login !== event.payload.login.toLowerCase()) return;
    if (offlineRoom.chatters === event.payload.count) return;
    set({ offlineRoom: { ...offlineRoom, chatters: event.payload.count } });
  });

  // The offline room's channel went live and is playable (Rust confirmed it):
  // the room starts it, as twitch.tv does. A VOD playing in the room is never
  // interrupted; then the room only offers the stream.
  void listen<{ stream: TwitchStream }>('watch-session://went-live', (event) => {
    const { stream } = event.payload;
    const state = get();
    if (state.currentMediaType !== 'offline_chat') return;
    if (state.currentStream?.user_login?.toLowerCase() !== stream.user_login.toLowerCase()) return;
    const live: TwitchStream = {
      ...stream,
      profile_image_url: stream.profile_image_url || state.currentStream.profile_image_url,
    };
    const watchingVod = state.streamUrl !== 'offline' && !!state.vodPlayback;
    if (watchingVod) {
      set({ offlineRoomLive: live });
      return;
    }
    Logger.info(`[WatchSession] Offline room joining its now-live stream: ${live.user_login}`);
    set({ offlineRoomLive: live, offlineRoomJoining: true });
    // You were here, waiting, when it started.
    void import('../utils/offlineAccolades')
      .then((m) => m.earnOfflineAccolade(m.WORTH_THE_WAIT_ACCOLADE_ID))
      .catch(() => {});
    // The room's chat is already the live room's chat: keep it.
    void state.startStream(live.user_login, live, true);
  });

  // Fresh title / category (Twitch channel.update) or viewers (other platforms'
  // live check). The live check falls back field by field: a poll that simply
  // did not carry a category must not blank the chrome.
  void listen<Partial<TwitchStream>>('watch-session://stream-update', (event) => {
    const current = get().currentStream;
    if (!current) return;
    const update = event.payload;
    if (streamProvider(current) === 'twitch') {
      set({
        currentStream: {
          ...current,
          title: update.title ?? current.title,
          game_name: update.game_name ?? current.game_name,
          game_id: update.game_id || current.game_id,
        },
      });
    } else {
      get().patchCurrentStream({
        viewer_count: update.viewer_count ?? current.viewer_count,
        title: update.title || current.title,
        // The id travels with its name, so a category switch can't leave the
        // player's category link pointing at the old one.
        ...(update.game_name ? { game_name: update.game_name, game_id: update.game_id ?? '' } : {}),
      });
    }
  });

  // The watched channel's hype train (the session asks Rust to watch it).
  void listen<{ login: string; train: HypeTrainData | null }>('hype-train://update', (event) => {
    const current = get().currentStream;
    if (!current || streamProvider(current) !== 'twitch') return;
    if (event.payload.login !== current.user_login.toLowerCase()) return;
    set({ currentHypeTrain: event.payload.train });
  });

  void listen<boolean>('watch-session://resolving', (event) => {
    set({ isAutoSwitching: event.payload });
  });

  // A dropped streamer is being waited out on the same stream (Rust).
  void listen<{ login: string; waiting: boolean }>('watch-session://reconnecting', (event) => {
    set({ streamReconnecting: event.payload.waiting ? event.payload.login : null });
  });

  // The streamer reconnected under a fresh manifest (a new YouTube broadcast
  // id on the same video): reload in place, as the platform's own player does.
  void listen<{ login: string }>('watch-session://reload', (event) => {
    const watching = get().currentStream;
    if (!watching || watching.user_login !== event.payload.login) return;
    Logger.info(`[WatchSession] ${event.payload.login} reconnected; reloading the stream`);
    void get().restartStream({ quiet: true });
  });

  // Surface EventSub subscription failures (e.g. channel.moderate dying on a
  // missing scope) instead of letting the mod-log pane sit silently empty.
  void listen<{ type: string; status: number; error: string }>('eventsub://subscription-failed', (event) => {
    const { type, status, error } = event.payload;
    Logger.error(`[EventSub] Subscription failed: ${type} (HTTP ${status}): ${error}`);
    if (type === 'channel.moderate') {
      get().addToast(`Couldn't start mod logs: ${error || 'subscription failed'} (HTTP ${status})`, 'warning');
    }
  });
}

/** Carry out what Rust decided about a stream that looked offline. */
async function applyOfflineDecision(
  decision: OfflineDecision,
  ended: TwitchStream,
  set: StoreSet,
  get: StoreGet,
): Promise<void> {
  const say = (notice: OfflineNotice | null) => {
    if (notice) get().addToast(notice.message, notice.error ? 'error' : 'info');
  };
  switch (decision.action) {
    case 'nothing':
      Logger.debug('[AutoSwitch] Nothing to do:', decision.why);
      // A confirmed end leaves nothing else to do, but the stream's pause and
      // the own-channel memory end with it. Other answers (a newer stream, a
      // confirmation already running) say nothing about the stream's end.
      if (decision.ended) {
        clearPauseIntent('main');
        forgetOwnChannel();
      }
      return;
    case 'still_live':
      Logger.debug('[AutoSwitch] Helix kept reporting the stream online; treating as a blip');
      return;
    case 'resume':
      // Live, and the player was stuck on a manifest the streamer reconnected
      // out of. The confirmation is over, so the restart is not refused as
      // mid-switch even if the resolving event has not landed yet.
      Logger.warn(`[WatchSession] ${ended.user_login} is live; reloading the stream in place`);
      set({ isAutoSwitching: false });
      await get().restartStream({ quiet: true, reason: 'gave-up' });
      return;
    case 'notify':
      // The stream is confirmed over: its pause and the own-channel memory end with it.
      clearPauseIntent('main');
      forgetOwnChannel();
      say(decision.notice);
      return;
    case 'offline_chat':
      // The stream ended: its pause and the own-channel memory end with it.
      clearPauseIntent('main');
      forgetOwnChannel();
      // Stop the video but not the chat, then settle into offline chat.
      await invoke('stop_stream').catch((e) => Logger.warn('[AutoSwitch] Error stopping stream video:', e));
      setTimeout(() => {
        void get().startOfflineChat(ended.user_login, ended);
      }, 100);
      return;
    case 'stop':
    case 'switch_to':
      // A provider stream that really ended goes back Home with a note.
      if (decision.action === 'stop' && streamProvider(ended) !== 'twitch') {
        // Phone: the picture ends, the room does not. The band says so and
        // chat keeps running until the viewer leaves; no toast, the band is
        // the one place it is said.
        if (IS_MOBILE) {
          const name = ended.user_name || ended.user_login;
          await keepProviderChat(ended, `${name} went offline. Chat keeps running.`, set);
          say(decision.notice);
          return;
        }
        await get().stopStream();
        set({ isHomeActive: true });
        say(decision.notice);
        return;
      }
      set({ isAutoSwitching: true });
      try {
        // The relay, the watch session, drops and channel points (services/watch_start.rs).
        await invoke('watch_stop', { preserveBackend: false }).catch((e) => Logger.warn('[AutoSwitch] Error stopping stream:', e));
        await invoke('stop_chat').catch((e) => Logger.warn('[AutoSwitch] Error stopping chat:', e));
        clearPauseIntent('main');
        forgetOwnChannel();
        set({ streamUrl: null, activeQuality: null, availableQualities: [], sourceQuality: null, adSource: null, currentStream: null, currentMediaType: null });
        say(decision.notice);
        if (decision.action === 'stop') return;
        // A beat between the old stream closing and the new one opening.
        await new Promise((resolve) => setTimeout(resolve, 500));
        await get().startStream(decision.stream.user_login, decision.stream);
        Logger.debug(`[AutoSwitch] Switched to ${decision.stream.user_name}`);
      } catch (e) {
        Logger.error('[AutoSwitch] Error during auto-switch:', e);
        get().addToast('Auto-switch failed. Please select a new stream manually.', 'error');
      } finally {
        set({ isAutoSwitching: false });
      }
      return;
  }
}

// --- Non-Twitch stream session -------------------------------------------
//
// A provider stream has none of Twitch's session machinery (EventSub, drops,
// the watch heartbeat, hype trains), so it carries its own small amount of it:
// the chat slice it acquired, and a poll that stands in for `stream.offline`.

/** The composite key the MAIN window acquired for provider chat, so teardown
 *  releases exactly what it took (and never a Twitch channel). */
let mainProviderChatKey: string | null = null;

/** Monotonic start counter. `startProviderStream` clears the module-level timer
 *  and chat key up front, but its own assignments happen AFTER three awaits, so
 *  two rapid starts could interleave and let the older call overwrite the newer
 *  one's state — orphaning a 60s interval and a chat slice for the session.
 *  Each call captures a ticket and abandons any post-await work once a newer
 *  start has begun. Same shape as `createSeqRef` in VideoPlayer. */
let providerStartSeq = 0;
// Same ticket idea for the Twitch path. A start that fails late (playback can
// take up to a minute to give up) must not clobber whatever the user switched
// to in the meantime.
let twitchStartSeq = 0;
// The audio-only swap that may still be resolving. A start, restart or stop
// waits for it, so a late swap can never land on top of the relay a newer
// start owns, and never stops a relay it does not own. See applyTransientQuality.
let transientSwapInFlight: Promise<void> | null = null;
// Each requested swap takes a number; only the latest one is worth running.
// A lock/unlock burst on the phone used to fire three re-resolves that landed
// in one tick and applied in ARRIVAL order, with the stale audio-only URL
// winning over the restore issued after it, and every one of them a full relay
// restart and player rebuild.
let transientSwapSeq = 0;
// The restart that is running. A second restart asked for meanwhile is that
// one, so two relay cycles never overlap.
let restartInFlight: Promise<void> | null = null;
/**
 * Counts an automatic reload in Rust once its restart is the one running and
 * still wanted, before its relay stops (Rust reads the channel the relay
 * serves): repeated reloads hold low latency, and HEVC and AV1 on a Twitch
 * channel, off for a while, which the start that follows then honors.
 */
async function countReload(login: string, reason: AutoReloadReason | undefined): Promise<void> {
  if (!reason) return;
  await invoke<boolean>('note_playback_reload', { login, reason }).catch(() => false);
}
async function settleTransientSwap(): Promise<void> {
  if (transientSwapInFlight) await transientSwapInFlight.catch(() => {});
}
// The close that may still be running. Home shows as soon as the video clears,
// while the close still awaits watch_stop and stop_chat; a start waits it out,
// so the close's teardown (the chat connection, its final state clear) never
// lands on the stream or room opened in the meantime.
let stopInFlight: Promise<void> | null = null;
async function settleStop(): Promise<void> {
  while (stopInFlight) await stopInFlight.catch(() => {});
}
/** Optional hook registered by `multiNookStore` on load so solo starts can exit
 *  MultiNook synchronously when idle (zero extra microtasks) and await teardown
 *  only when MultiNook is actually open (SN-787). */
let exitMultiNookIfActiveHook: (() => Promise<void> | void | null) | null = null;
export function registerMultiNookExitHook(fn: () => Promise<void> | void | null): void {
  exitMultiNookIfActiveHook = fn;
}
let isMultiNookActiveHook: (() => boolean) | null = null;
export function registerMultiNookActiveHook(fn: () => boolean): void {
  isMultiNookActiveHook = fn;
}
/** The most recent rewind / back-to-live swap, so a superseded swap only
 *  releases the loader freeze it set itself. */
let lastSwapSeq = 0;

// --- Vertical view (SN-40), phones only --------------------------------------
//
// Which picture a phone start asks for and what it was served. The rules are
// the shared ones (mobile/watch/verticalView.ts, the iPhone's SNKit twin);
// this is only their state. Desktop never sends a view and never writes any
// of it: every function here returns at once off the phone.

/** The core's resolution of the remembered pick, learned from a start that
 *  sent no view (its `wanted`). */
let rememberedView: StreamView | null = null;
/** The core's ticket for the start playing now (`vertical-available` names it). */
let viewTicket: number | null = null;
/** A late answer that reached the shell before its own start's result. */
let heldLateView: VerticalAvailable | null = null;
/** Bumped when what played is gone: a view step queued for it skips. */
let viewSession = 0;
/** The view steps (the pill, a turn's restart) run one after another, each
 *  behind any restart or audio swap still running. */
let viewStepTail: Promise<void> = Promise.resolve();
let postureTimer: ReturnType<typeof setTimeout> | null = null;
let adsNoteTimer: ReturnType<typeof setTimeout> | null = null;
/** A turn settles before it can restart anything (the iPhone's 400 ms). */
const POSTURE_SETTLE_MS = 400;
/** How long the note by the pill stays. */
const ADS_NOTE_MS = 5000;

/** The view a phone start asks for now: Landscape while the phone is turned
 *  or the TV owns the picture, else this session's pick, else null (send
 *  nothing: the core plays the remembered pick). */
function wantedViewNow(get: StoreGet): StreamView | null {
  const s = get();
  return wantedView({ posture: s.streamPosture, tv: s.streamTvOwns, airplay: false, sessionPick: s.streamViewPick });
}

/** What a start sends as `view`: the wanted view on a phone; undefined on
 *  desktop, which sends no `view` key at all. */
function startView(get: StoreGet): StreamView | null | undefined {
  return IS_MOBILE ? wantedViewNow(get) : undefined;
}

/** `args` with the `view` a start sends; untouched when there is none to send. */
function withView<T extends object>(args: T, view: StreamView | null | undefined): T {
  return view === undefined ? args : { ...args, view };
}

/** Takes a Twitch start's answer: the picture served, whether there are two,
 *  the ladder's shape and the ticket. `asked` is the view the start sent: a
 *  start that sent none learns the core's remembered pick from it. */
function applyViewResult(set: StoreSet, get: StoreGet, result: StreamStartResult, asked: StreamView | null | undefined): void {
  if (!IS_MOBILE) return;
  viewTicket = result.ticket ?? null;
  if (asked == null) {
    const remembered = parseView(result.wanted);
    if (remembered) rememberedView = remembered;
  }
  set({
    streamView: parseView(result.view),
    verticalAvailable: !!result.vertical_available,
    streamPortrait: result.portrait ?? null,
  });
  Logger.info(
    `[Streaming] view=${result.view ?? '-'} wanted=${result.wanted ?? '-'} vertical_available=${!!result.vertical_available} portrait=${result.portrait ?? '-'} ticket=${result.ticket ?? '-'} asked=${asked ?? 'remembered'}`,
  );
  // A late answer that came ahead of this result applies now, if it is this start's.
  const held = heldLateView;
  if (held && viewTicket != null && held.ticket <= viewTicket) {
    heldLateView = null;
    if (held.ticket === viewTicket) applyLateView(set, get, held);
  }
}

/** The core found (or ruled out) the portrait picture after the start
 *  returned: the pill follows, and a session that wants vertical (the
 *  remembered pick) restarts into it. */
function onLateView(set: StoreSet, get: StoreGet, event: VerticalAvailable): void {
  if (!IS_MOBILE) return;
  if (holdsLate(event, viewTicket)) {
    if ((heldLateView?.ticket ?? 0) <= event.ticket) heldLateView = event;
    return;
  }
  applyLateView(set, get, event);
}

function applyLateView(set: StoreSet, get: StoreGet, event: VerticalAvailable): void {
  const now = get().verticalAvailable;
  const next = availableAfter(event, now, viewTicket);
  if (next === now) return;
  set({ verticalAvailable: next });
  Logger.info(`[Vertical] late answer for ticket ${event.ticket}: available ${next}`);
  restartIfWanted(set, get, 'late portrait picture');
}

/** What played is gone (a close, another channel, a VOD or a room): the view
 *  starts over. A restart, quality or view change of the same media keeps it. */
function resetViewSession(set: StoreSet): void {
  if (!IS_MOBILE) return;
  viewSession += 1;
  rememberedView = null;
  viewTicket = null;
  heldLateView = null;
  if (postureTimer) clearTimeout(postureTimer);
  postureTimer = null;
  if (adsNoteTimer) clearTimeout(adsNoteTimer);
  adsNoteTimer = null;
  set({
    streamView: null,
    verticalAvailable: false,
    streamPortrait: null,
    streamViewPick: null,
    changingStreamView: false,
    verticalAdsNote: false,
  });
}

/** Queues a view step behind the last one and behind any restart or audio swap
 *  still running, so a view never lands under a relay another step owns. A
 *  step queued for media that has since gone skips. */
function queueViewStep(step: () => Promise<void>): Promise<void> {
  const session = viewSession;
  const run = viewStepTail.then(async () => {
    await settleTransientSwap();
    if (restartInFlight) await restartInFlight.catch(() => {});
    if (session !== viewSession) return;
    await step();
  });
  viewStepTail = run.catch(() => {});
  return run;
}

/** A Twitch stream (live, a rewind, a VOD) is playing on the main player. */
function playsTwitch(s: AppState): boolean {
  return !!s.currentStream && !!s.streamUrl && s.streamUrl !== 'offline' && streamProvider(s.currentStream) === 'twitch';
}

/** A posture, TV or late-answer change: a stream with both pictures restarts
 *  quietly into the one now wanted (never saved), once the step before it is
 *  done; the rule is read again when the step runs. */
function restartIfWanted(set: StoreSet, get: StoreGet, why: string): void {
  if (!IS_MOBILE) return;
  const wants = (): boolean => {
    const s = get();
    return (
      playsTwitch(s) &&
      restartOnPosture({
        verticalAvailable: s.verticalAvailable,
        served: s.streamView,
        wantedNow: wantedViewNow(get) ?? rememberedView,
      })
    );
  };
  if (!wants()) return;
  Logger.info(`[Vertical] ${why}: wants ${wantedViewNow(get) ?? rememberedView}, playing ${get().streamView}; restarting`);
  void queueViewStep(async () => {
    if (!wants()) return;
    const s = get();
    if (s.liveRewind) {
      // A rewound broadcast comes back in the recording at the playhead.
      const at = playheadSecs();
      await get().rewindLive({ positionSecs: at ?? undefined });
    } else if (s.currentMediaType === 'live') {
      // No reason: a turn is never counted toward a codec hold.
      await get().restartStream({ quiet: true });
    } else {
      await reloadVodInView(set, get, 'start_stream', startView(get));
    }
  });
}

/** A VOD (a channel's video, or an offline room's latest broadcast) loads
 *  again in `view` at its playhead: a turn's restart (`start_stream`) or the
 *  pill (`change_stream_view`). Returns the core's answer, or null when a newer
 *  start won. */
async function reloadVodInView(
  set: StoreSet,
  get: StoreGet,
  command: 'start_stream' | 'change_stream_view',
  view: StreamView | null | undefined,
): Promise<StreamStartResult | null> {
  const s = get();
  const url = s.originalMediaUrl;
  if (!url || !s.vodPlayback) return null;
  const at = playheadSecs();
  const seq = ++twitchStartSeq;
  set({ isRestartingStream: true });
  try {
    const result =
      command === 'change_stream_view'
        ? await invoke<StreamStartResult>('change_stream_view', { url, view, quality: null })
        : await invoke<StreamStartResult>('start_stream', withView({ url, quality: s.settings.quality }, view));
    if (seq !== twitchStartSeq || get().originalMediaUrl !== url) return null;
    applyViewResult(set, get, result, view);
    const vod = result.vod ?? get().vodPlayback;
    set({
      streamUrl: result.url,
      activeQuality: result.quality,
      availableQualities: result.available ?? [],
      sourceQuality: result.source_quality ?? null,
      // The playhead before the new picture's URL, so the player begins there.
      vodPlayback: vod && at != null && Number.isFinite(at) ? { ...vod, start_position_secs: at } : vod,
      isRestartingStream: false,
    });
    return result;
  } finally {
    if (seq === twitchStartSeq && get().isRestartingStream) set({ isRestartingStream: false });
  }
}

/** The note by the pill: vertical gave up the ad-free relay. Once per switch,
 *  on its own clock, so a rebuilt player bar never replays it. */
function showAdsNote(set: StoreSet): void {
  if (adsNoteTimer) clearTimeout(adsNoteTimer);
  set({ verticalAdsNote: true });
  adsNoteTimer = setTimeout(() => {
    adsNoteTimer = null;
    set({ verticalAdsNote: false });
  }, ADS_NOTE_MS);
}

/** Every start on either path takes a number, so only the latest one clears
 *  the loading flag on the phone. The phone drops the old URL at the tap
 *  (`showSwitchAtOnce`), which leaves `isLoading` as the only thing holding
 *  the watch layer open; an older start finishing first (a Twitch start a
 *  Kick tap overtook, or the reverse) must not close it under the newer one.
 *  The per-path tickets above cannot see across the two paths. */
let startLoadSeq = 0;

/** Whether `stream` is `channel` on `provider` (Twitch `xqc` and Kick `xqc` are
 *  two channels). */
function isSameChannel(stream: TwitchStream | null, provider: ProviderId, channel: string): boolean {
  return (
    !!stream &&
    streamProvider(stream) === provider &&
    stream.user_login.toLowerCase() === channel.toLowerCase()
  );
}

/**
 * Phone only: a start for another channel shows that channel at once. The
 * header takes the seed row (what the tapped card, raid or Together member
 * already knows), and the old video is dropped before `watch_start` answers,
 * so the band runs the loading mark instead of the previous stream under the
 * new name. The start's ticket rules are untouched: this writes nothing the
 * winning start does not overwrite with Rust's completed row.
 *
 * The same channel already playing live is left alone; its offline room, a
 * VOD in that room, or a failure gives way like any other switch.
 *
 * Desktop keeps its own switch (VideoPlayer hands the old player over to the
 * new URL), so this is a no-op there.
 */
function showSwitchAtOnce(
  provider: ProviderId,
  channel: string,
  seed: TwitchStream | undefined,
  set: StoreSet,
  get: StoreGet,
): void {
  if (!IS_MOBILE) return;
  const state = get();
  if (
    isSameChannel(state.currentStream, provider, channel) &&
    state.currentMediaType === 'live' &&
    !!state.streamUrl &&
    state.streamUrl !== 'offline'
  ) {
    return;
  }
  const twitch = provider === 'twitch';
  const row: TwitchStream = seed
    ? { ...seed, user_login: seed.user_login || channel, provider: twitch ? seed.provider : provider }
    : {
        id: '',
        user_id: '',
        user_name: channel,
        user_login: channel,
        title: '',
        viewer_count: 0,
        game_name: '',
        thumbnail_url: '',
        // Never fabricated: an empty start shows no uptime until Rust's row.
        started_at: '',
        provider: twitch ? undefined : provider,
      };
  set({
    streamUrl: null,
    activeQuality: null,
    availableQualities: [],
    sourceQuality: null,
    adSource: null,
    currentStream: row,
    currentMediaType: 'live',
    currentHypeTrain: null,
    vodPlayback: null,
    liveRewind: null,
    liveRewindAvailable: null,
    liveRewindAnchor: null,
    offlineRoom: null,
    offlineRoomLive: null,
    offlineRoomJoining: false,
    playbackNotice: null,
    isHomeActive: false,
    // The layer is shown while a start loads, so dropping the URL never
    // closes it between the tap and the answer.
    isLoading: true,
  });
}

/**
 * Phone only: a provider stream with no picture keeps its chat. The band says
 * why (`message`), the player is let go of before the core stops the relay,
 * and `watch_stop` ends the relay, the live check and any Twitch earning the
 * previous stream left aimed. The provider chat slice is the store's own
 * (`mainProviderChatKey`) and stays acquired.
 */
async function keepProviderChat(stream: TwitchStream, message: string, set: StoreSet): Promise<void> {
  set({
    streamUrl: 'offline',
    activeQuality: null,
    availableQualities: [],
    sourceQuality: null,
    adSource: null,
    currentStream: stream,
    currentMediaType: 'live',
    isHomeActive: false,
    playbackNotice: { key: makeKey(streamProvider(stream), stream.user_login), message },
  });
  await invoke('watch_stop', { preserveBackend: false }).catch((e) =>
    Logger.warn('[Provider] Could not stop the watch session:', e),
  );
}

/**
 * Watch a stream on a non-Twitch platform.
 *
 * Mirrors `startStream`'s shape but deliberately runs NONE of its Twitch-only
 * side effects: EventSub, drops monitoring, the watch heartbeat, hype-train
 * polling and the entitlement/ad-source badge are all Twitch-contractual. What
 * replaces them: chat comes up through the shared provider path (the same one
 * MultiChat uses), and a periodic live check stands in for `stream.offline`.
 */
async function startProviderStream(
  provider: ProviderId,
  channel: string,
  seed: TwitchStream | undefined,
  set: (partial: Partial<AppState>) => void,
  get: () => AppState,
  /** Same escape hatch as `startStream`: a relay that is already serving. */
  preResolved?: StreamStartResult,
): Promise<void> {
  // While booting, a start the person made drops the link that is still waiting.
  if (get().isBooting && isMainWindow()) noteBootAction(invoke);
  const key = makeKey(provider, channel);
  // Claim the ticket BEFORE the teardown, so a start that begins while this one
  // is still awaiting immediately invalidates everything below.
  const seq = ++providerStartSeq;
  const superseded = () => seq !== providerStartSeq;
  const loadTicket = ++startLoadSeq;
  // Another channel starts the vertical view over (SN-40, phones).
  if (!isSameChannel(get().currentStream, provider, channel)) resetViewSession(set);
  showSwitchAtOnce(provider, channel, seed, set, get);
  set({ isLoading: true, streamOpenSeq: get().streamOpenSeq + 1 });
  trackActivity(`Started watching: ${key}`);

  // Tear down the previous provider stream's chat. Drops and channel points
  // letting go of a Twitch channel before is Rust's (services/watch_start.rs).
  await teardownProviderSession();

  // Chat through the shared provider path. The main window is a real consumer
  // of the `provider:channel` slice, exactly like a MultiChat pane. Shared by
  // a start that plays and (on the phone) one that keeps only chat.
  const acquireChat = async (info: TwitchStream): Promise<void> => {
    try {
      const { acquireChannel, releaseChannel } = await import('./chatConnectionStore');
      await acquireChannel(channel, info.user_id || null, provider);
      if (superseded()) {
        // We took a real refcount on the slice, so we owe a release. Recording
        // the key instead would clobber the winner's and leak both.
        await releaseChannel(channel, provider);
        return;
      }
      mainProviderChatKey = key;
    } catch (e) {
      // acquireChannel commits the slice BEFORE it connects and deliberately
      // leaves it in place on failure so the watchdog can retry. This path
      // abandons the channel, so it owes the release that every other consumer
      // performs on unmount; without it the slice is ownerless and retries for
      // the rest of the session on a channel nobody is watching.
      try {
        const { releaseChannel } = await import('./chatConnectionStore');
        await releaseChannel(channel, provider);
      } catch {
        // Best effort: the warning below is the real report.
      }
      Logger.warn(`[${provider}] Could not connect chat for ${channel}:`, e);
    }
  };

  // Phone: the start failed, but chat does not depend on playback. The band
  // says which of the two happened and the room keeps running. A channel the
  // platform already called offline (a search hit) is offline, not a failure.
  // Only while this start still owns the screen: a newer start on either path
  // has already put its own channel up.
  const keepChatOnFailure = async (signInOffered: boolean): Promise<boolean> => {
    if (!IS_MOBILE || superseded() || !isSameChannel(get().currentStream, provider, channel)) return false;
    // The same channel still playing (a repeat tap whose start failed) keeps
    // playing; only a start that dropped the old picture owes the band line.
    const url = get().streamUrl;
    if (url && url !== 'offline') return false;
    const shown = get().currentStream as TwitchStream;
    const name = shown.user_name || shown.user_login || channel;
    const offline = seed?.is_live === false;
    if (!offline && !signInOffered) get().addToast("Couldn't play this stream, showing chat only", 'error');
    await keepProviderChat(
      shown,
      offline ? `${name} is offline. Chat keeps running.` : "Couldn't play this stream. Chat keeps running.",
      set,
    );
    if (superseded()) return true;
    await acquireChat(shown);
    return true;
  };

  try {
    const requestedQuality = get().settings.quality;
    // The watch session's events must be heard before Rust starts it.
    ensureWatchSessionListeners(set, get);
    // One Rust call resolves the relay on the platform's watch URL, completes
    // the row from the platform's channel facts (best effort, never a made-up
    // start time), lets drops and points go of any Twitch channel and starts
    // the watch session's live check. A promoted tile's relay already serves
    // the channel, so only the rest runs for it.
    const asked = startView(get);
    const started = await invoke<WatchStartResult>(
      'watch_start',
      withView(
        {
          login: channel,
          provider,
          seed: seed ?? null,
          quality: requestedQuality,
          relayReady: !!preResolved,
        },
        asked,
      ),
    );
    // A newer start won while we were resolving. Rust touched nothing, and
    // publishing this result would point the player at the losing stream.
    if (started.superseded || superseded() || !started.row) {
      Logger.debug(`[${provider}] start for ${channel} superseded; discarding result`);
      return;
    }
    const result = preResolved ?? started.stream;
    if (!result) throw new Error('No stream to play');
    if (!preResolved) logQualityFallback(requestedQuality, result.quality);
    const info: TwitchStream = { ...started.row, provider, user_login: started.row.user_login || channel };
    // A provider's picture can be tall too (a TikTok LIVE): the core says so.
    applyViewResult(set, get, result, asked);

    set({
      streamUrl: result.url,
      activeQuality: result.quality,
      availableQualities: result.available ?? [],
      sourceQuality: result.source_quality ?? null,
      playbackKind: (result.kind as 'hls' | 'flv' | 'mp4') ?? 'hls',
      // No ad-source badge: entitlement routing is a Twitch concept.
      adSource: null,
      currentStream: info,
      currentMediaType: 'live',
      originalMediaUrl: null,
      isHomeActive: false,
    });

    await acquireChat(info);

    // Presence, and the live check standing in for Twitch's `stream.offline`,
    // are the watch session's, which `watch_start` already started.
  } catch (e) {
    if (superseded()) return;
    // A stream the platform serves only to a signed-in account (an 18+ TikTok
    // LIVE). The sign-in is offered right here, and the stream plays once it
    // takes, instead of a message naming a settings page to go and find.
    const signIn = signInRequiredFrom(e);
    if (signIn) {
      Logger.info(`[${provider}] ${channel} needs a ${signIn.provider} sign-in`);
      const watching = get().currentStream;
      get().addToast(signIn.message, 'warning', {
        label: 'Sign in',
        onClick: () => {
          void (async () => {
            const { usePlatformAccountStore } = await import('./platformAccountStore');
            await usePlatformAccountStore.getState().connect(signIn.provider);
            // Replay the click only if the sign-in took and nothing else was
            // started while the sign-in window was open.
            if (!usePlatformAccountStore.getState()[signIn.provider].connected) return;
            if (seq !== providerStartSeq || get().currentStream !== watching) return;
            await get().startStream(makeKey(provider, channel), seed);
          })();
        },
      });
      // The phone keeps the room up under the offer, rather than closing on it.
      await keepChatOnFailure(true);
      return;
    }
    const message = e instanceof Error ? e.message : String(e);
    Logger.error(`Failed to start ${provider} stream:`, message);
    if (await keepChatOnFailure(false)) return;
    get().addToast(`Failed to start stream: ${message}`, 'error');
  } finally {
    // Only the winning start owns the spinner. A superseded call clearing it
    // here would blank the loading state while the real start is still running.
    if (!superseded() && (!IS_MOBILE || loadTicket === startLoadSeq)) set({ isLoading: false });
  }
}

/** Stop the provider offline poll and release the main window's provider chat
 *  slice. Safe to call when no provider stream is active. */
async function teardownProviderSession(): Promise<void> {
  if (mainProviderChatKey) {
    const key = mainProviderChatKey;
    mainProviderChatKey = null;
    try {
      const { releaseChannel } = await import('./chatConnectionStore');
      const { provider, channel } = parseKey(key);
      await releaseChannel(channel, provider);
    } catch (e) {
      Logger.warn('[Provider] Could not release chat for', key, e);
    }
  }
}

// Watch streak batch fetches are HEAVY — Twitch GraphQL with one sub-query
// per channel (28 sub-queries for a typical followed list), the response is
// a large JSON. `loadFollowedStreams` is called from 10+ call sites that
// cascade at startup, so without this guard the fetch fires 3-4× back-to-back
// for the same data. Cache for 1 hour; refetch only after that.

// Sidebar and Home both fetch followed/recommended streams on mount with no
// guard, so boot fires each fetch twice. In-flight dedupe (concurrent callers
// share one promise) plus a short TTL (back-to-back callers skip) collapse it.
let followedInFlight: Promise<void> | null = null;
let followedFetchedAt = 0;
let recommendedInFlight: Promise<void> | null = null;
let recommendedFetchedAt = 0;
const STREAMS_GUARD_TTL_MS = 10_000;

// --- Rust-owned Home snapshot (src-tauri/src/services/home_snapshot.rs) -----
//
// Rust polls followed live (60 s, shared with live notifications), the offline
// roster (10 min), recommended (5 min while a Home is mounted) and hype trains
// (30 s), builds the Discover lists (Home's unified grid, the Sidebar's second
// section) while a surface shows them, and emits `home-snapshot` with a section
// only when it changed. Each window registers the listener once and pulls the
// whole snapshot once; from then on the store is a render model, not a fetcher.
// The load* actions below are manual refresh requests to Rust (15 s floor per
// section over there).
let homeSnapshotListener: Promise<unknown> | null = null;
let homeSnapshotHydration: Promise<void> | null = null;
/** Names this page (JS context) in Rust's claims. A reload runs no React
 *  cleanup, so the surfaces of the page before it never say they left; Rust
 *  drops their claims when a claim arrives from a new page. */
const homePageContext = crypto.randomUUID();
/** Claims go out one at a time, in the order they were made, and only once
 *  this window is listening: a claim can make Rust emit a list straight away,
 *  and an emit that beats the listener is lost. */
let homeClaims: Promise<unknown> = Promise.resolve();

function sendHomeClaim(command: string, args: Record<string, unknown>): void {
  homeClaims = homeClaims
    .then(() => ensureHomeSnapshotListener())
    .then(() => invoke(command, { ...args, context: homePageContext }))
    // Said out loud: a claim that never lands leaves a surface with no list
    // and nothing else to show why (a command missing from the ACL fails
    // exactly this quietly).
    .catch((e) => Logger.warn(`[HomeSnapshot] ${command} failed:`, e));
}

/** Tell Rust a Home mounted or unmounted in this window, and whether it shows
 *  every platform at once (`set_home_mounted` in services/home_snapshot.rs). */
export function announceHome(mounted: boolean, unified: boolean): void {
  sendHomeClaim('set_home_mounted', { mounted, unified });
}

/** Tell Rust which platform scope the Sidebar shows its second section for, or
 *  `null` when it shows none. Rust builds that list and sends it back as a
 *  `sidebar_discover` update (`set_home_sidebar`). */
export function announceSidebar(scope: string | null): void {
  sendHomeClaim('set_home_sidebar', { scope });
}

/** Ask Rust to refetch the directories behind the Discover lists on screen,
 *  where due (15 s floor over there). The lists follow as each lands. */
export function refreshDiscover(): void {
  void invoke('refresh_home_section', { section: 'discover' }).catch(() => {});
}

function ensureHomeSnapshotListener(): Promise<unknown> {
  if (!homeSnapshotListener) {
    homeSnapshotListener = listen<HomeSnapshotUpdate>('home-snapshot', (event) => {
      useAppStore.getState().applyHomeUpdate(event.payload);
    }).catch((e) => {
      homeSnapshotListener = null;
      Logger.warn('[HomeSnapshot] listen failed:', e);
    });
  }
  return homeSnapshotListener;
}

/** Register the `home-snapshot` listener once per window and hydrate the
 *  store from the current snapshot. Idempotent; safe from any window. */
export function ensureHomeSnapshotSync(): Promise<void> {
  if (!homeSnapshotHydration) {
    // Listening first: a push sent between the read and the listener would be
    // lost, and the revision guard could not tell.
    homeSnapshotHydration = ensureHomeSnapshotListener()
      .then(() => invoke<HomeSnapshot>('get_home_snapshot'))
      .then((snapshot) => useAppStore.getState().applyHomeSnapshot(snapshot))
      .catch((e) => {
        homeSnapshotHydration = null;
        Logger.warn('[HomeSnapshot] hydrate failed:', e);
      });
  }
  return homeSnapshotHydration;
}

/** The store fields one applied Following list set changes: the lists, their
 *  revision, and the favorite labels when the favorites moved. */
function followingFields(
  s: Pick<AppState, 'following' | 'favoritePending' | 'favoriteVersion'>,
  next: FollowingLists,
  rev: number,
): Partial<AppState> {
  const ids = next.favorite_ids ?? [];
  const list = next.favorites_list ?? [];
  const moved = favoritesDiffer(
    { ids: s.following.favorite_ids ?? [], list: s.following.favorites_list ?? [] },
    { ids, list },
  );
  // Every applied list settles the presses its revision holds.
  const settled = settlePending(s.favoritePending, rev);
  return {
    following: { ...next, favorite_ids: ids, favorites_list: list },
    followingRev: rev,
    followingApplied: true,
    ...(moved || settled !== s.favoritePending
      ? { favoritePending: settled, favoriteVersion: s.favoriteVersion + 1 }
      : {}),
  };
}

/** Publish hype-train statuses only when the content changed (see the
 *  comment in refreshHypeTrainStatuses for why). */
function applyHypeStatuses(results: HypeTrainBulkStatus[]) {
  const newMap = new Map<string, { level: number; isGolden: boolean; look?: HypeTrainLookData }>();
  for (const result of results) {
    if (result.is_active) {
      newMap.set(result.channel_id, { level: result.level, isGolden: result.is_golden_kappa, look: result.look });
    }
  }
  const current = useAppStore.getState().activeHypeTrainChannels;
  let same = current.size === newMap.size;
  if (same) {
    for (const [id, next] of newMap) {
      const prev = current.get(id);
      if (
        !prev ||
        prev.level !== next.level ||
        prev.isGolden !== next.isGolden ||
        prev.look?.name !== next.look?.name ||
        prev.look?.palette?.badge !== next.look?.palette?.badge
      ) {
        same = false;
        break;
      }
    }
  }
  if (!same) useAppStore.setState({ activeHypeTrainChannels: newMap });
}

export const useAppStore = create<AppState>((set, get) => ({
  settings: {} as Settings,
  followedStreams: [],
  offlineFollowedChannels: [],
  setOfflineFollowedChannels: (channels: TwitchStream[]) => set({ offlineFollowedChannels: channels }),
  offlineLastBroadcasts: {},
  offlineFollowsAt: null,
  dropsCampaigns: [],
  dropsActiveGameNames: [],
  homeOpenCount: 0,
  homeScrollTop: 0,
  watchStreaks: {},
  collaborations: {},
  sharedChats: {},
  continueWatching: [],
  continueWatchingAt: null,
  recommendedStreams: [],
  recommendedCursor: null,
  hasMoreRecommended: true,
  isLoadingMore: false,
  unifiedDiscover: [],
  sidebarDiscover: null,
  following: { favorites: [], live: [], offline: [], followed_live: [], platforms: [], favorite_ids: [], favorites_list: [] },
  followingRev: -1,
  followingApplied: false,
  favoritePending: {},
  favoriteAlias: {},
  favoriteVersion: 0,
  otherCategories: [],
  favoriteCategories: [],
  streamUrl: null,
  isRestartingStream: false,
  playbackNotice: null,
  activeQuality: null,
  availableQualities: [],
  sourceQuality: null,
  adSource: null,
  autoQuality: null,
  playbackKind: null,
  currentStream: null,
  channelsInPopouts: new Set<string>(),
  currentMediaType: null,
  originalMediaUrl: null,
  vodPlayback: null,
  liveRewind: null,
  offlineRoom: null,
  offlineRoomLive: null,
  offlineRoomJoining: false,
  streamOpenSeq: 0,
  liveRewindAvailable: null,
  liveRewindAnchor: null,
  liveLeftOffSecs: null,
  liveRewindReason: null,
  streamView: null,
  verticalAvailable: false,
  streamPortrait: null,
  streamMeasuredPortrait: null,
  streamMeasuredUrl: null,
  streamViewPick: null,
  changingStreamView: false,
  verticalAdsNote: false,
  streamPosture: 'upright',
  streamTvOwns: false,
  clipModal: null,
  vodModal: null,
  recapHomeCard: null,
  recapRev: -1,
  recapStory: null,
  recapAudioHeld: false,
  setCurrentStream: (stream: TwitchStream | null) => set({ currentStream: stream }),
  chatPlacement: 'right',
  isLoading: false,
  deviceCodeInfo: null,
  twitchLoginCode: null,
  isSettingsOpen: false,
  settingsInitialTab: null,
  settingsInitialSection: null,
  settingsInitialRow: null,
  settingsNavSeq: 0,
  profileViewerUserId: null,
  profileViewerPreview: null,
  isCommandPaletteOpen: false,
  commandPaletteOpenedAt: 0,
  commandPaletteSeed: '',
  updateInfo: null,
  showLiveStreamsOverlay: false,
  showMarketplaceOverlay: false,
  setShowMarketplaceOverlay: (show: boolean) => set({ showMarketplaceOverlay: show }),
  marketplaceRequest: null,
  openMarketplace: (opts) => {
    get().closeLayersOverHome();
    set((state) => ({
      showMarketplaceOverlay: true,
      marketplaceRequest: {
        tab: opts?.tab ?? 'discover',
        pluginId: opts?.pluginId,
        detail: opts?.detail,
        expand: opts?.expand,
        seq: (state.marketplaceRequest?.seq ?? 0) + 1,
      },
    }));
  },
  clearMarketplaceRequest: () => set({ marketplaceRequest: null }),
  dropsTabRequest: null,
  openDrops: (opts) => {
    get().closeLayersOverHome();
    get().setShowDropsOverlay(true);
    set({ dropsTabRequest: opts?.tab ?? null });
  },
  clearDropsTabRequest: () => set({ dropsTabRequest: null }),
  openPluginHome: (pluginId) => {
    const plugin = useInstalledPlugins.getState().plugins.find((p) => p.id === pluginId);
    const slot = plugin?.home?.slot;
    if (slot === 'drops.settings') {
      get().openDrops({ tab: 'settings' });
    } else if (slot === 'integrations.settings') {
      get().closeLayersOverHome();
      get().openSettings('Integrations', `plugin-${pluginId}`);
    } else {
      get().openMarketplace({ tab: 'installed', expand: pluginId });
    }
  },
  showDropsOverlay: false,
  dropsOverlayEverOpened: false,
  showBadgesOverlay: false,
  badgesOverlayInitialPaintId: null,
  badgesOverlayInitialBadgeId: null,
  badgesOverlayInitialStreamNook: false,
  badgesOverlayInitialTarget: null,
  showEmoteSetsOverlay: false,
  emoteSetsOverlayInitialTwitchId: null,
  emoteSetsOverlayInitialTab: null,
  emoteSpotlight: null,
  showWhispersOverlay: false,
  songsPanel: null,
  myClipsOpen: false,
  showDashboardOverlay: false,
  whisperTargetUser: null,
  isHomeActive: true,
  isAuthenticated: false,
  isBooting: true,
  currentUser: null,
  ffzIsSubwoofer: false,
  dropProgressActive: false,
  setDropProgressActive: (active: boolean) => set({ dropProgressActive: active }),
  dropProgressComplete: false,
  setDropProgressComplete: (complete: boolean) => set({ dropProgressComplete: complete }),
  externalDropsProvider: false,
  setExternalDropsProvider: (available: boolean) => set({ externalDropsProvider: available }),
  liveDropProgress: null,
  setLiveDropProgress: (status: DropProgressStatus | null) => set({ liveDropProgress: status }),
  isTheaterMode: false,
  originalChatPlacement: null,
  isWindowFullscreen: false,
  isPlayerFullscreen: false,
  playerOverlayVisible: false,
  fsChatOpen: false,
  toggleFsChat: () => set((s) => ({ fsChatOpen: s.isPlayerFullscreen ? !s.fsChatOpen : false })),
  toasts: [],
  isAutoSwitching: false,
  streamReconnecting: null,
  // Track when raid redirect occurred to prevent auto-switch from overriding
  profileModalUser: null,
  profileModalInitialTab: 'about',
  setProfileModalUser: (user) => set({ profileModalUser: user, profileModalInitialTab: 'about' }),
  openStreamerMedia: (user) => set({ profileModalUser: user, profileModalInitialTab: 'clips' }),
  // Navigation state for deep linking
  homeActiveTab: 'following' as HomeTab,
  activePlatform: 'all' as ProviderId | 'all',
  homeSelectedCategory: null,
  homeLastExitedCategory: null,
  streamOriginCategory: null,
  homeProviderCategory: null,
  homeLastExitedProviderCategory: null,
  homeTagPage: [],
  homeTagReturn: null,
  homeLastExitedTag: null,
  searchReturnTab: 'following' as HomeTab,
  homeCategoryTab: 'live' as 'live' | 'clips' | 'videos',
  homeCategoryTags: { key: '', tags: [] },

  // Media sorting and filtering state
  clipsPeriod: 'all',
  videosSort: 'time',
  videosPeriod: 'all',
  mediaSearchQuery: '',
  setClipsPeriod: (period: string) => set({ clipsPeriod: period }),
  setVideosSort: (sort: string) => set({ videosSort: sort }),
  setVideosPeriod: (period: string) => set({ videosPeriod: period }),
  setMediaSearchQuery: (query: string) => set({ mediaSearchQuery: query }),
  
  // Category cache init
  cachedTopGames: [],
  cachedGamesCursor: null,
  cachedHasMoreGames: true,
  cachedTopGamesTimestamp: 0,
  modLogs: [],
  loadedModLogChannels: new Set<string>(),
  addModLog: (log) => {
    // Rust decides whether this is a new action or one already reported (by
    // the other feed, or by another window showing the same channel) and hands
    // back the entry to show, which this window upserts by id.
    const show = (entry: ModLogEvent) => set((state) => ({ modLogs: upsertModLog(state.modLogs, entry) }));
    if (!log.channel) {
      show(log);
      return;
    }
    invoke<ModLogEvent>('record_mod_log', { channel: log.channel, entry: log })
      .then(show)
      .catch((e) => {
        Logger.warn('[ModLogs] Failed to record entry:', e);
        show(log);
      });
  },
  loadModLogsForChannel: async (channel) => {
    const key = (channel || '').toLowerCase();
    if (!key) return;
    if (get().loadedModLogChannels.has(key)) return;
    // Mark loaded up-front so a re-render doesn't kick off a duplicate load.
    set((state) => ({ loadedModLogChannels: new Set(state.loadedModLogChannels).add(key) }));
    const load = ++modLogLoadCount;
    modLogLoadOwner.set(key, load);
    // This load still owns the channel and the channel is still open (closing
    // it drops the key from loadedModLogChannels).
    const isCurrent = () => modLogLoadOwner.get(key) === load && get().loadedModLogChannels.has(key);
    try {
      for (let attempt = 0; ; attempt++) {
        try {
          const entries = await invoke<ModLogEvent[]>('load_mod_logs', { channel: key });
          if (!isCurrent() || !entries || entries.length === 0) return;
          set((state) => {
            const seen = new Set(state.modLogs.map((l) => l.id));
            const fresh = entries.filter((e) => e && e.id && !seen.has(e.id));
            if (fresh.length === 0) return { modLogs: state.modLogs };
            const merged = [...state.modLogs, ...fresh]
              .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
              .slice(0, MOD_LOG_CAP);
            return { modLogs: merged };
          });
          return;
        } catch (e) {
          Logger.warn(`[ModLogs] Failed to load history for ${key}:`, e);
          // The history never arrived: ask again after a growing wait, until it
          // does or the channel closes.
          if (!isCurrent()) return;
          const seconds = MOD_LOG_RETRY_SECONDS[Math.min(attempt, MOD_LOG_RETRY_SECONDS.length - 1)];
          await new Promise<void>((resolve) => setTimeout(resolve, seconds * 1000));
          if (!isCurrent()) return;
        }
      }
    } finally {
      if (modLogLoadOwner.get(key) === load) modLogLoadOwner.delete(key);
    }
  },
  pruneModLogsToChannels: (activeChannels) => set((state) => {
    const active = new Set(activeChannels.map((c) => c.toLowerCase()));
    const modLogs = state.modLogs.filter((l) => l.channel && active.has(l.channel.toLowerCase()));
    const loadedModLogChannels = new Set(
      Array.from(state.loadedModLogChannels).filter((c) => active.has(c)),
    );
    // No-op if nothing changed, to avoid render churn on every channel-set tick.
    if (
      modLogs.length === state.modLogs.length &&
      loadedModLogChannels.size === state.loadedModLogChannels.size
    ) {
      return {};
    }
    return { modLogs, loadedModLogChannels };
  }),
  clearModLogs: () => {
    const loaded = Array.from(get().loadedModLogChannels);
    set({ modLogs: [], loadedModLogChannels: new Set<string>() });
    // Make "Clear" durable: wipe the persisted history for the channels in view
    // so it doesn't just reappear on the next load.
    for (const channel of loaded) {
      invoke('clear_mod_logs', { channel }).catch(() => {});
    }
  },
  dropsSearchTerm: '',
  // Centralized drops cache
  dropsCache: null,
  isLoadingDropsCache: false,
  // Hype Train state
  currentHypeTrain: null,
  setCurrentHypeTrain: (train) => set({ currentHypeTrain: train }),
  // Hype Train status for stream badges
  activeHypeTrainChannels: new Map(),
  applyHomeSnapshot: (snapshot) => {
    if (snapshot.followed_live_at !== null) {
      set({ followedStreams: snapshot.followed_live });
    }
    if (snapshot.offline_at !== null) {
      set({
        offlineFollowedChannels: snapshot.offline_follows,
        offlineLastBroadcasts: snapshot.last_broadcasts,
        offlineFollowsAt: snapshot.offline_at,
      });
    }
    if (snapshot.recommended_at !== null) {
      set({
        recommendedStreams: snapshot.recommended,
        recommendedCursor: snapshot.recommended_cursor,
        hasMoreRecommended: snapshot.recommended_cursor !== null,
      });
    }
    if (snapshot.hype_at !== null) applyHypeStatuses(snapshot.hype_trains);
    // `!= null`: a snapshot from a build without this section leaves it undefined.
    if (snapshot.collab_at != null && snapshot.collaborations) set({ collaborations: snapshot.collaborations });
    if (snapshot.shared_chat_at != null && snapshot.shared_chats) set({ sharedChats: snapshot.shared_chats });
    if (snapshot.streaks_at !== null) set({ watchStreaks: snapshot.watch_streaks });
    if (snapshot.drops_at !== null) {
      set({ dropsCampaigns: snapshot.drops_campaigns, dropsActiveGameNames: snapshot.drops_active_game_names });
    }
    if (snapshot.continue_watching_at !== null) {
      set({ continueWatching: snapshot.continue_watching, continueWatchingAt: snapshot.continue_watching_at });
    }
    if (snapshot.unified_discover_at !== null) set({ unifiedDiscover: snapshot.unified_discover });
    // `!= null`: a snapshot from a build without these sections leaves them undefined.
    // At least as new as every push at or below its revision (Rust builds it
    // under the same lock), so it applies at an equal revision; an older one
    // would roll the labels back. A build without revisions always applies.
    if (snapshot.following_at != null && snapshot.following) {
      const held = get().followingRev;
      const rev = snapshot.following_rev ?? held;
      if (snapshot.following_rev == null || rev >= held) set(followingFields(get(), snapshot.following, rev));
    }
    // The Recap card, under the same rule: a snapshot at or above the held
    // revision applies (null hides the card); an older one would bring back a
    // card a newer push hid. A build without the section leaves it undefined.
    if (snapshot.recap !== undefined) {
      const held = get().recapRev;
      const rev = snapshot.recap_rev ?? held;
      if (snapshot.recap_rev == null || rev >= held) set({ recapHomeCard: snapshot.recap, recapRev: rev });
    }
    if (snapshot.other_categories_at != null && snapshot.other_categories) {
      set({ otherCategories: snapshot.other_categories });
    }
    if (snapshot.favorite_categories_at != null && snapshot.favorite_categories) {
      set({ favoriteCategories: snapshot.favorite_categories });
    }
  },
  applyHomeUpdate: (update) => {
    switch (update.section) {
      case 'followed_live':
        set({ followedStreams: update.streams });
        break;
      case 'offline':
        set({
          offlineFollowedChannels: update.channels,
          offlineLastBroadcasts: update.last_broadcasts,
          offlineFollowsAt: update.at,
        });
        break;
      case 'recommended':
        set({
          recommendedStreams: update.streams,
          recommendedCursor: update.cursor,
          hasMoreRecommended: update.cursor !== null,
        });
        break;
      case 'hype_trains':
        applyHypeStatuses(update.statuses);
        break;
      case 'collaborations':
        set({ collaborations: update.collabs });
        break;
      case 'shared_chats':
        set({ sharedChats: update.chats });
        break;
      case 'watch_streaks':
        set({ watchStreaks: update.streaks });
        break;
      case 'drops':
        set({ dropsCampaigns: update.campaigns, dropsActiveGameNames: update.active_game_names });
        break;
      case 'continue_watching':
        set({ continueWatching: update.items, continueWatchingAt: update.at });
        break;
      case 'unified_discover':
        set({ unifiedDiscover: update.streams });
        break;
      case 'sidebar_discover':
        set({ sidebarDiscover: { scope: update.scope, streams: update.streams } });
        break;
      case 'following': {
        // Newer than held only: a push at or below the held revision is older
        // than what a snapshot already gave this window.
        const held = get().followingRev;
        if (update.rev != null && update.rev <= held) break;
        set(
          followingFields(
            get(),
            {
              favorites: update.favorites,
              live: update.live,
              offline: update.offline,
              followed_live: update.followed_live ?? [],
              platforms: update.platforms ?? [],
              favorite_ids: update.favorite_ids ?? [],
              favorites_list: update.favorites_list ?? [],
            },
            update.rev ?? held,
          ),
        );
        break;
      }
      case 'recap':
        // Newer than held only, as `following`: Rust raises the revision on every change.
        if (update.rev <= get().recapRev) break;
        set({ recapHomeCard: update.card, recapRev: update.rev });
        break;
      case 'other_categories':
        set({ otherCategories: update.categories });
        break;
      case 'favorite_categories':
        set({ favoriteCategories: update.categories });
        break;
    }
  },
  dismissContinueWatching: async (videoId) => {
    // Optimistic so the card leaves under the cursor. Rust re-emits the
    // authoritative row from its own store a moment later.
    set((s) => ({ continueWatching: s.continueWatching.filter((v) => v.video_id !== videoId) }));
    try {
      await invoke('clear_vod_progress', { videoId });
    } catch (e) {
      Logger.warn('[ContinueWatching] dismiss failed:', e);
      // Put the real row back rather than leaving a card the store still has.
      void invoke('refresh_home_section', { section: 'continue_watching' }).catch(() => {});
    }
  },
  patchCurrentStream: (partial) => {
    const current = get().currentStream;
    if (!current) return;
    set({ currentStream: { ...current, ...partial } });
  },

  handleStreamOffline: async (trigger) => {
    const state = get();
    const { currentStream } = state;

    if (!currentStream) {
      Logger.debug('[AutoSwitch] No current stream to switch from');
      return;
    }

    // Rust confirms the stream is really offline (Helix lags EventSub by a
    // while; a YouTube streamer's brief drop is waited out on the same video)
    // and decides what follows; every trigger lands on one decision, and a
    // confirmation already running answers the rest with "nothing".
    ensureWatchSessionListeners(set, get);
    const decision = await invoke<OfflineDecision>('watch_session_resolve_offline', { trigger: trigger ?? null }).catch((e) => {
      Logger.error('[AutoSwitch] Could not resolve the offline stream:', e);
      return null;
    });
    if (!decision) {
      state.addToast('Auto-switch failed. Please select a new stream manually.', 'error');
      return;
    }
    await applyOfflineDecision(decision, currentStream, set, get);
  },

  addToast: (message, type, action, options) => {
    const ln = get().settings?.live_notifications;
    // error / warning always surface; so do callers that explicitly opt in via
    // { alwaysShow: true } — used for accolade / achievement unlocks (incl. the
    // hidden grind ones), which are celebratory milestones that should land
    // even when the user has muted routine notifications.
    const alwaysShow = type === 'error' || type === 'warning' || options?.alwaysShow === true;
    // A small notice the person switched off (Settings > Notifications > Small
    // notices) shows nowhere, island included. Never an error or a warning.
    if (!alwaysShow && noticeHidden(ln, options?.notice)) return;

    // Mirror action feedback into the Dynamic Island: these are notifications
    // too, so they should leave a record in the notification center even when
    // the toast surface is muted. Gated by the same island toggles the passive
    // notifications use. The passive callers (live/whisper/drop/badge...) pass
    // { skipIsland: true } because they already register their own island entry,
    // and the rich JSX toasts can't ride the (string-only) event bus anyway, so
    // this only fires for the ~80 string action toasts. A toast whose id is
    // already showing is the same notification updated in place, so it adds no
    // second entry.
    const alreadyShowing = options?.id !== undefined && get().toasts.some(t => t.id === options.id);
    if (!options?.skipIsland && !alreadyShowing && typeof message === 'string') {
      const islandOn = !ln || (ln.enabled !== false && ln.use_dynamic_island !== false);
      if (islandOn) {
        emit('action-notification', {
          text: options?.title ? `${options.title}. ${message}` : message,
          level: type,
          // Only the callers that are about a PERSON pass this; everything else
          // keeps the level glyph.
          avatarUrl: options?.avatarUrl,
          // That person's cosmetics id, so the entry draws their 7TV picture.
          avatarSevenTvId: options?.avatarSevenTvId,
          source: options?.source,
          // A song you identified: its island row opens it in Your songs.
          songKey: options?.songKey,
        }).catch(() => {});
      }
    }
    if (options?.islandOnly) return;

    // Gate the minor "action feedback" toasts (copy, follow, mod result,
    // quality change, login, etc.) behind the user's notification settings.
    // A muted user should not get popped at for routine confirmations.
    //   - error / warning: ALWAYS surface. A failed or blocked action must
    //     never be silently swallowed, regardless of the toggles.
    //   - everything else (success / info / live / channel_points): only when
    //     notifications are enabled AND the Toast surface is on.
    // The passive notifications (went-live, whisper, drop, badge...) already
    // pass this gate, because DynamicIsland only routes them here when those
    // same toggles are on, so this is a no-op for them and a real gate for the
    // ~80 direct action callers that previously ignored the settings entirely.
    if (!alwaysShow) {
      if (ln && (ln.enabled === false || ln.use_toast === false)) {
        return;
      }
    }

    const id = options?.id ?? Date.now() + Math.random();
    const createdAt = Date.now();
    // Live toasts get longer duration (8 seconds), others get 5 seconds; a
    // sticky one has none and stays until it is dismissed or removed by id.
    const duration = options?.sticky ? 0 : type === 'live' ? 8000 : 5000;

    // A live toast, or one carrying an action (Undo), leaves its timer to the
    // surface that draws it, so hovering holds it: an Undo must never vanish
    // under the pointer. Other toasts use the simple auto-dismiss.
    // A toast added with an id that is already showing replaces it in place:
    // same position and same createdAt, with the old auto-dismiss timer cleared
    // so it cannot remove the replacement.
    const showing = get().toasts.find(t => t.id === id);
    if (showing?.timeoutId) clearTimeout(showing.timeoutId);
    const place = (toast: Toast) => set(state => ({
      toasts: state.toasts.some(t => t.id === id)
        ? state.toasts.map(t => (t.id === id ? { ...toast, createdAt: t.createdAt } : t))
        : [...state.toasts, toast],
    }));

    if (type === 'live' || options?.sticky || action) {
      place({ id, title: options?.title, message, type, action, duration, createdAt });
    } else {
      const timeoutId = setTimeout(() => {
        set(state => ({ toasts: state.toasts.filter(t => t.id !== id) }));
      }, duration);

      place({ id, title: options?.title, message, type, action, timeoutId, duration, createdAt });
    }
  },
  removeToast: (id) => {
    set(state => ({ toasts: state.toasts.filter(t => t.id !== id) }));
  },
  loadSettings: async () => {
    // Boot preload, consume-once. A null/rejected preload falls through to a
    // fresh invoke, NEVER to defaults: an early invoke can race state
    // management, and defaults here would let the next save wipe real settings.
    const pre = await (takePreloadedSettings() ?? Promise.resolve(null));
    let settings: Settings;
    try {
      settings = (pre as Settings | null) ?? ((await invoke('load_settings')) as Settings);
    } catch (e) {
      // Whoever is waiting on the first load falls back to its own read.
      settleFirstSettings(null);
      throw e;
    }
    // Ensure cache settings have defaults if not present
    if (!settings.cache) {
      settings.cache = { enabled: true, expiry_days: 7 };
    }
    // The favorite lists come from Rust, repaired there on every load
    // (services/favorite_channels.rs), and always serialized.
    // Restore the platform the app was last scoped to, ignoring a platform whose
    // watch support isn't in this build (so removing one can't strand the user
    // in an empty context).
    const savedPlatform = settings.active_platform;
    if (
      savedPlatform &&
      (savedPlatform === 'all' || WATCHABLE_PROVIDERS.includes(savedPlatform))
    ) {
      // Restoring the saved scope is not the person choosing a page, so the boot
      // watch must not count it as one.
      runAsAutomatic(() => set({ activePlatform: savedPlatform }));
    }
    // The retired second OLED theme moves to OLED in Rust when settings load
    // (Settings::retire_oled_v2), so every shell gets it.
    const state = get();
    if (state.isTheaterMode) {
      // Compact View hides chat unless the viewer keeps it there.
      set({
        settings,
        originalChatPlacement: settings.chat_placement,
        chatPlacement: compactChatPlacement(settings.chat_placement, settings.keep_chat_in_compact === true),
      });
    } else {
      set({ settings, chatPlacement: settings.chat_placement });
    }
    // Stores that need a slice of the settings at boot wait on this instead
    // of reading the file again (utils/settingsOnceLoaded.ts).
    settleFirstSettings(settings);

    // This window's own logger. Rust applies the saved setting to its logging
    // itself (at boot and when a save changes it), so a second window loading
    // its settings never turns the app's logging up or down.
    setDiagnosticsEnabled(settings.error_reporting_enabled !== false);

    // Tell the resolver which video codecs this machine can decode (capability-probed
    // here in the webview), gated by the enhanced-codecs setting. Must run before any
    // stream resolves, so the resolver can prefer AV1/HEVC where decodable.
    reportCodecPreference(settings.streamlink?.enhanced_codecs ?? true);

    // On mobile the emote size tier is chosen from the RENDERED glyph size, so
    // it needs the user's emote scale. Desktop keeps its DPR ladder and ignores
    // this. Must run before chat renders, or the first frame picks the default.
    setInlineEmoteScale(settings.chat_design?.emote_scale ?? 1);

  },
  updateSettings: async (newSettings) => {
    const oldSettings = get().settings;

    // Write only the keys this change touched; Rust announces the write to the
    // other windows. Nothing changed means nothing to write. The favorite
    // lists are Rust's alone: a caller's copy of them (often an older spread)
    // is never sent, and the store keeps the copy it holds.
    const patch = settingsDiff(oldSettings, newSettings) as Record<string, unknown>;
    for (const key of RUST_ONLY_KEYS) delete patch[key];
    if (Object.keys(patch).length === 0) {
      return;
    }

    await patchSettings(patch as Parameters<typeof patchSettings>[0]);

    const state = get();
    const kept: Record<string, unknown> = {};
    for (const key of RUST_ONLY_KEYS) kept[key] = (state.settings as unknown as Record<string, unknown>)[key];
    // The badge order and badge services are Rust's too (SN-296): this
    // window ignores its own settings event, so a caller's older copy kept
    // here would show until some other write.
    const next = keepRustOwnedChatDesign({ ...newSettings, ...kept } as Settings, state.settings);
    if (state.isTheaterMode) {
      // Compact View keeps chat hidden unless the viewer keeps it there; either
      // way the placement to come back to follows the change.
      set({
        settings: next,
        originalChatPlacement: next.chat_placement,
        chatPlacement: compactChatPlacement(next.chat_placement, next.keep_chat_in_compact === true),
      });
    } else {
      set({ settings: next, chatPlacement: next.chat_placement });
    }

    // This window's own logger; the save above already reached Rust's.
    if (newSettings.error_reporting_enabled !== oldSettings.error_reporting_enabled) {
      setDiagnosticsEnabled(newSettings.error_reporting_enabled !== false);
    }
  },
  setRustOwnedChatDesign: (fields) => {
    const settings = get().settings;
    const design = { ...(settings.chat_design ?? {}) } as Record<string, unknown>;
    for (const field of RUST_OWNED_CHAT_DESIGN_FIELDS) {
      if (field in fields) design[field] = fields[field];
    }
    set({ settings: { ...settings, chat_design: design as unknown as Settings['chat_design'] } });
  },
  loadFollowedStreams: async () => {
    if (followedInFlight) return followedInFlight;
    if (Date.now() - followedFetchedAt < STREAMS_GUARD_TTL_MS) return;
    followedInFlight = (async () => {
      try {
        await ensureHomeSnapshotSync();
        await invoke('refresh_home_section', { section: 'followed_live' });
      } catch (e) {
        Logger.warn('Could not refresh followed streams:', e);
        const state = get();
        if (!state.isAuthenticated && state.showLiveStreamsOverlay) {
          state.addToast('Please log in to Twitch to view your followed streams', 'warning');
        }
      }
    })().finally(() => {
      followedInFlight = null;
      followedFetchedAt = Date.now();
    });
    return followedInFlight;
  },
  loadRecommendedStreams: async () => {
    if (recommendedInFlight) return recommendedInFlight;
    if (Date.now() - recommendedFetchedAt < STREAMS_GUARD_TTL_MS) return;
    recommendedInFlight = (async () => {
      try {
        await ensureHomeSnapshotSync();
        // Pass the discovery preferences explicitly: the settings dialog calls
        // this before its debounced save reaches Rust.
        await invoke('refresh_home_section', {
          section: 'recommended',
          languages: get().settings.discovery_languages ?? [],
          personalized: get().settings.discovery_personalized ?? false,
        });
      } catch (e) {
        Logger.warn('Could not refresh recommended streams:', e);
      }
    })().finally(() => {
      recommendedInFlight = null;
      recommendedFetchedAt = Date.now();
    });
    return recommendedInFlight;
  },
  loadMoreRecommendedStreams: async () => {
    const { hasMoreRecommended, isLoadingMore, recommendedCursor } = get();
    if (!hasMoreRecommended || isLoadingMore || !recommendedCursor) {
      return;
    }
    set({ isLoadingMore: true });
    try {
      // Rust holds the cursor, dedups against followed and the rows already
      // shown, appends, and emits the whole list as a `recommended` update.
      await invoke('load_more_home_recommended');
      set({ isLoadingMore: false });
    } catch (e) {
      Logger.warn('Could not load more recommended streams:', e);
      set({ isLoadingMore: false, hasMoreRecommended: false });
    }
  },
  openClipModal: (url, info, opts) => {
    trackActivity(`Opened clip modal: ${info?.title || url}`);
    set({
      clipModal: {
        url,
        info,
        created: opts?.created,
        editUrl: opts?.editUrl,
        shareOnly: opts?.shareOnly,
        room: opts?.room,
      },
    });
  },
  closeClipModal: () => set({ clipModal: null }),
  openVodModal: (url, info) => {
    trackActivity(`Opened VOD modal: ${info?.title || url}`);
    set({ vodModal: { url, info } });
  },
  closeVodModal: () => set({ vodModal: null }),
  createClip: async (req) => {
    // Only the main window draws the editor and knows what plays: a popout or a
    // MultiChat window hands the request over (recreating main if it is gone).
    if (!IS_MOBILE && !isMainWindow()) {
      const { ensureMainAndEmit } = await import('../utils/ensureMainWindow');
      await ensureMainAndEmit('clip-request-in-main', req ?? {});
      return;
    }
    const s = get();
    const target = clipTargetOf(
      {
        currentStream: s.currentStream,
        currentMediaType: s.currentMediaType,
        vodPlayback: s.vodPlayback,
        liveRewind: s.liveRewind,
        originalMediaUrl: s.originalMediaUrl,
        playhead: playheadSecs(),
      },
      req,
    );
    const refused = await openClip(target);
    if (refused) {
      // An error, so the phones show it too (they keep only errors and actions).
      s.addToast(refused, 'error');
      return;
    }
    trackActivity(`Opened the clip editor for ${target.login}`);
  },
  playMedia: async (type: 'clip' | 'video', url: string, info: MediaInfo) => {
    // While booting, a start the person made drops the link that is still waiting.
    if (get().isBooting && isMainWindow()) noteBootAction(invoke);
    await settleStop();
    set({ isLoading: true });
    trackActivity(`Started watching ${type}: ${info?.title || info?.id}`);
    try {
      const { settings, stopStream, currentStream } = get();

      // Ensure exact channel termination
      if (currentStream) {
        await stopStream();
      }
      // A VOD or clip is new media: its vertical view starts over (phones).
      resetViewSession(set);
      const asked = startView(get);
      const result = await invoke<StreamStartResult>('start_stream', withView({ url: url, quality: settings.quality }, asked));
      logQualityFallback(settings.quality, result.quality);
      applyViewResult(set, get, result, asked);
      // A clip replays the chat from the moment it was cut. The resolver looks the
      // coordinates up for ANY clip, so prefer its answer over whatever the caller
      // happened to carry, and fall back to the caller for paths that pre-resolved.
      const clipSource = type === 'clip' ? (result.clip_source ?? info.clip_source) : undefined;
      const canClipReplay = !!clipSource?.video_id && clipSource?.vod_offset != null;

      // VODs carry their owner login (TwitchVideo.user_login). Binding it lets
      // the chat panel offer replay + a live-chat toggle. The live IRC connect
      // stays gated behind the replay/live toggle in ChatWidget, so setting a
      // login here does NOT auto-join live chat. A clip only binds one when it can
      // actually replay: binding it otherwise would make the connect effect join the
      // channel's LIVE chat during a clip, which nobody asked for.
      const vodOwnerLogin =
        type === 'video'
          ? (info.user_login || '').toLowerCase()
          : canClipReplay
            ? (clipSource?.broadcaster_login || '').toLowerCase()
            : '';
      const parsedInfo: TwitchStream = {
        id: info.id || '',
        user_id: info.broadcaster_id || info.user_id || '',
        user_name: info.broadcaster_name || info.user_name || 'StreamNook Media',
        user_login: vodOwnerLogin,
        title: info.title || `Twitch ${type}`,
        viewer_count: info.view_count || 0,
        // The category Rust read off the clip or VOD; none leaves the slot empty.
        game_id: result.category?.id || undefined,
        game_name: result.category?.name ?? '',
        thumbnail_url: info.thumbnail_url || '',
        // Filled in by the lookup below. Neither TwitchVideo nor TwitchClip carries the
        // broadcaster's avatar, and leaving it blank is why a VOD or clip showed no
        // profile picture while a live stream (which gets it from the stream payload)
        // always did.
        profile_image_url: '',
        started_at: info.created_at || new Date().toISOString(),
      };

      set({
        streamUrl: result.url,
        activeQuality: result.quality,
        adSource: adSourceFrom(result), availableQualities: result.available ?? [], sourceQuality: result.source_quality ?? null,
        currentStream: parsedInfo,
        currentMediaType: type,
        originalMediaUrl: url,
        streamOpenSeq: get().streamOpenSeq + 1,
        vodPlayback:
          type === 'video' && result.vod
            ? info.start_at != null
              ? { ...result.vod, start_position_secs: info.start_at }
              : result.vod
            : null,
        liveRewind: null,
        liveRewindAvailable: null,
        liveRewindAnchor: null,
        liveLeftOffSecs: null,
        isHomeActive: false,
        // Preserve the origin category so the back button works for clips/VODs.
        // stopStream() clears this, so we re-set it here from the current navigation context.
        streamOriginCategory: get().homeSelectedCategory || null,
      });

      // Resolve the broadcaster's avatar and patch it in. Fire-and-forget: playback and
      // chat must never wait on it, and a failure just leaves the picture blank as
      // before. Guarded on the session still being the same media, so a fast
      // clip-to-clip switch can't stamp the previous streamer's avatar.
      const avatarKey = parsedInfo.user_id || vodOwnerLogin;
      if (avatarKey && !parsedInfo.profile_image_url) {
        const wantUrl = url;
        void (async () => {
          try {
            const who = parsedInfo.user_id
              ? await invoke<{ profile_image_url?: string }>('get_user_by_id', { userId: parsedInfo.user_id })
              : await invoke<{ profile_image_url?: string }>('get_user_by_login', { login: vodOwnerLogin });
            const img = who?.profile_image_url;
            if (!img) return;
            const s = get();
            if (s.originalMediaUrl !== wantUrl || !s.currentStream) return;
            set({ currentStream: { ...s.currentStream, profile_image_url: img } });
          } catch {
            /* no avatar is not worth surfacing */
          }
        })();
      }

      // Start synced chat replay for VODs. The vod id comes from the url
      // (/videos/<id>); the owner login keys the channel's emote set. Replay is
      // read-only and drives the chat panel until the user toggles to live.
      if (type === 'video') {
        const vodId = url.match(/\/videos\/(\d+)/)?.[1] ?? null;
        if (vodId) {
          const login = vodOwnerLogin;
          import('./vodReplayStore')
            .then((m) => m.beginVodReplay(vodId, login))
            .catch((e) => Logger.warn('[playMedia] could not start VOD replay:', e));
        }
      } else if (canClipReplay && clipSource) {
        // The clip plays its own MP4 as always; the source VOD is only the address
        // for the comments. clipReplayWindow bounds the fetch to the clip's own span.
        const vodOffset = clipSource.vod_offset ?? 0;
        const duration = clipSource.duration;
        const videoId = clipSource.video_id as string;
        const login = vodOwnerLogin;
        import('./vodReplayStore')
          .then((m) => m.beginVodReplay(videoId, login, m.clipReplayWindow(vodOffset, duration)))
          .catch((e) => Logger.warn('[playMedia] could not start clip chat replay:', e));
      }

    } catch (e: unknown) {
      Logger.error(`Failed to start ${type}:`, e);
      get().addToast(`Failed to load ${type}: ${String(e)}`, 'error');
      set({ isHomeActive: true, currentMediaType: null, currentStream: null, streamUrl: null, activeQuality: null, vodPlayback: null, liveRewind: null, liveRewindAvailable: null, liveRewindAnchor: null, liveLeftOffSecs: null, liveRewindReason: null, offlineRoom: null, offlineRoomLive: null, offlineRoomJoining: false });
    } finally {
      set({ isLoading: false });
    }
  },
  rewindLive: async (target) => {
    const { currentStream, currentMediaType, settings } = get();
    if (!currentStream || currentMediaType !== 'live') return;
    if (streamProvider(currentStream) !== 'twitch') return;
    const channel = currentStream.user_login;
    if (!channel) return;
    if (get().liveRewindAvailable === false) {
      get().addToast(`${currentStream.user_name || channel} has VODs turned off, so this broadcast can't be rewound`, 'info');
      return;
    }
    // A relay swap is a playback start: it takes a turn in the same sequence
    // as startStream, so two quick drags, or a drag racing a channel switch,
    // can never land out of order (the older result is dropped).
    const seq = ++twitchStartSeq;
    lastSwapSeq = seq;
    try {
      // Freeze the player's loader while the relay swaps onto the VOD, exactly
      // as a restart does, so the old hls.js instance does not churn errors
      // against the changing upstream.
      set({ isRestartingStream: true });
      const asked = startView(get);
      const result = await invoke<StreamStartResult>(
        'rewind_live_stream',
        withView(
          {
            channel,
            behindSecs: target.behindSecs ?? null,
            positionSecs: target.positionSecs ?? null,
            quality: settings.quality,
          },
          asked,
        ),
      );
      const s = get();
      // Superseded (a newer swap or start) or switched away while resolving:
      // the relay now serves something else, drop this result.
      if (seq !== twitchStartSeq || s.currentStream?.user_login !== channel || s.currentMediaType !== 'live') {
        if (seq === lastSwapSeq) set({ isRestartingStream: false });
        return;
      }
      applyViewResult(set, get, result, asked);
      set({
        streamUrl: result.url,
        activeQuality: result.quality,
        availableQualities: result.available ?? [],
        sourceQuality: result.source_quality ?? null,
        playbackKind: 'hls',
        adSource: null,
        vodPlayback: result.vod ?? null,
        liveRewind: result.vod ? { channel, videoId: result.vod.video_id } : null,
        isRestartingStream: false,
      });
      trackActivity(`Rewound ${channel} into the broadcast recording`);
    } catch (e) {
      set({ isRestartingStream: false });
      Logger.warn('[Rewind] failed:', e);
      get().addToast(`Could not rewind: ${String(e)}`, 'error');
    }
  },
  returnToLive: async () => {
    const { currentStream, liveRewind, settings } = get();
    if (!liveRewind || !currentStream) return;
    const channel = liveRewind.channel;
    const seq = ++twitchStartSeq;
    lastSwapSeq = seq;
    try {
      set({ isRestartingStream: true });
      const asked = startView(get);
      const result = await invoke<StreamStartResult>(
        'start_stream',
        withView({ url: `https://twitch.tv/${channel}`, quality: settings.quality }, asked),
      );
      const s = get();
      if (seq !== twitchStartSeq || s.liveRewind?.channel !== channel) {
        if (seq === lastSwapSeq) set({ isRestartingStream: false });
        return;
      }
      applyViewResult(set, get, result, asked);
      set({
        streamUrl: result.url,
        activeQuality: result.quality,
        adSource: adSourceFrom(result),
        availableQualities: result.available ?? [],
        sourceQuality: result.source_quality ?? null,
        playbackKind: 'hls',
        vodPlayback: null,
        liveRewind: null,
        isRestartingStream: false,
      });
      // The rewind cleared the watch-heartbeat target (a recording is not the
      // live broadcast); re-arm it the way a fresh live start does.
      const channelId = currentStream.user_id;
      if (channelId) {
        invoke('start_drops_monitoring', { channelId, channelName: channel }).catch(() => {});
      }
    } catch (e) {
      set({ isRestartingStream: false });
      Logger.error('[Rewind] back to live failed:', e);
      // The live resolve carries its own retry budget, so failing here means
      // the broadcast ended while we were in the recording. Run the normal
      // offline flow (auto-switch / offline chat) instead of leaving a
      // finished recording labelled live with no way back.
      get().addToast('The broadcast has ended', 'info');
      void get().handleStreamOffline();
    }
  },
  stopStream: async (options) => {
    const preserveBackend = options?.preserveBackend ?? false;
    trackActivity('Stopped stream');
    // Stopping the stream drops the viewer's pause and the own-channel memory.
    clearPauseIntent('main');
    forgetOwnChannel();
    // Starts wait for this close to finish (settleStop).
    let finishStop: () => void = () => {};
    const stopping = new Promise<void>((resolve) => {
      finishStop = resolve;
    });
    stopInFlight = stopping;
    // Tear down any VOD chat replay session (no-op if none is active).
    import('./vodReplayStore')
      .then((m) => m.stopVodReplay())
      .catch(() => {});
    try {
      // Unmount the player (VideoPlayer is keyed on streamUrl) BEFORE the backend
      // kills the relay. The reverse order leaves hls.js live-polling the dead
      // relay port until the full state clear below, spraying non-fatal
      // levelLoadError + CORS noise for every poll that lands in that window.
      set({ streamUrl: null });

      // A swap still resolving sees the cleared URL above and stops the relay
      // it brought up; waiting here keeps that ordered before our own stop.
      await settleTransientSwap();

      // Release the provider chat slice + offline poll first, so the backend
      // relay teardown below can't race a still-live provider session.
      await teardownProviderSession();

      // preserveBackend: handing the channel off to MultiNook, which keeps
      // watching it. Leave the chat bridge, EventSub, drops monitoring and
      // active-channel registration running so MultiNook inherits them intact.
      // Tearing the chat bridge down here would race MultiNook's re-acquire of
      // the same channel and leave chat stuck "connecting" (the IRC connection
      // would already be gone — hence the "IRC connection not established" PART).
      // The relay, then the watch session (its polls always, its EventSub
      // subscription and presence unless MultiNook is taking the channel
      // over), then drops and channel points unless MultiNook keeps them: one
      // Rust call (services/watch_start.rs).
      await invoke('watch_stop', { preserveBackend }).catch((e) =>
        Logger.warn('Could not stop watching:', e),
      );

      // Handing a rewound session to MultiNook: the rewind cleared the watch
      // heartbeat target (a recording is not the live broadcast) and the grid
      // inherits drops monitoring as-is, so re-arm it for the live channel.
      if (preserveBackend && get().liveRewind) {
        const cs = get().currentStream;
        if (cs?.user_id && cs.user_login) {
          invoke('start_drops_monitoring', { channelId: cs.user_id, channelName: cs.user_login }).catch(() => {});
        }
      }

      if (!preserveBackend) {
        // Rust answers whether the connection went down. It stays up while
        // the viewer keeps a chat open beside the stream (a phone's Chats
        // room, a docked chat, another window), and those rooms are still on
        // screen.
        // A failed stop reads as "still up": the shared chatter store stays,
        // and the clear below still runs.
        const stopped = await invoke<boolean>('stop_chat').catch(() => false);

        // Drop the per-chatter store (mention list + each talker's paint/badge
        // data). It is otherwise only cleared on a channel SWITCH, so a plain
        // exit left every user from the last channel resident. Releasing it here
        // means a full exit actually frees that reference. Only then: the store
        // is shared by every chat this page shows, so clearing it under a chat
        // that stays open strips its rows' paints and badges.
        if (stopped) {
          try {
            const { useChatUserStore } = await import('./chatUserStore');
            useChatUserStore.getState().clearUsers();
          } catch (e) {
            Logger.warn('Could not clear chat user store on stop:', e);
          }
        }
      }

    } catch (e) {
      Logger.error('Failed to stop stream:', e);
    } finally {
      // Whatever failed above: a half-closed stream (no URL, its row still set)
      // would keep its chat tab pinned for good.
      set({ streamUrl: null, activeQuality: null, availableQualities: [], sourceQuality: null, adSource: null, playbackKind: null, currentStream: null, currentMediaType: null, currentHypeTrain: null, streamOriginCategory: null, vodPlayback: null, liveRewind: null, liveRewindAvailable: null, liveRewindAnchor: null, liveLeftOffSecs: null, liveRewindReason: null, offlineRoom: null, offlineRoomLive: null, offlineRoomJoining: false });
      resetViewSession(set);
      finishStop();
      if (stopInFlight === stopping) stopInFlight = null;
    }
  },

  restartStream: async (options) => {
    if (restartInFlight) return restartInFlight;
    const quiet = options?.quiet ?? false;
    const { currentStream, settings, currentMediaType, isAutoSwitching } = get();
    if (!currentStream) {
      Logger.warn('[Stream] Cannot restart: no current stream');
      return;
    }

    if (currentMediaType && currentMediaType !== 'live') {
      Logger.warn('[Stream] Cannot restart non-live media (clips/videos).');
      return;
    }

    // The behind-live watchdog keeps firing while auto-switch verifies a dead
    // stream; a restart mid-switch would tear down the backend under it.
    if (isAutoSwitching) {
      Logger.debug('[Stream] Skipping restart: auto-switch in progress');
      return;
    }

    Logger.info(`[Stream] Restarting stream for ${currentStream.user_login}...`);
    trackActivity('Restarted stream');

    // Save current stream info
    const channel = currentStream.user_login;
    const streamInfo = { ...currentStream };
    const quality = settings.quality;
    const provider = streamProvider(currentStream);

    // From here this call is the restart that is running, until it ends or
    // hands a dead channel to the offline decision (which may restart again).
    let release = () => {};
    const running = new Promise<void>((resolve) => {
      release = () => {
        if (restartInFlight === running) restartInFlight = null;
        resolve();
      };
    });
    restartInFlight = running;

    // Provider streams re-resolve through their own adapter. Same shape as the
    // Twitch path below, minus the Helix repair/liveness steps it can't use.
    if (provider !== 'twitch') {
      if (options?.ifUrl && get().streamUrl !== options.ifUrl) {
        release();
        return;
      }
      await countReload(channel, options?.reason);
      try {
        set({ isRestartingStream: true });
        await invoke('stop_stream');
        await new Promise((resolve) => setTimeout(resolve, 300));
        const asked = startView(get);
        const result = await invoke<StreamStartResult>(
          'start_stream',
          withView({ url: buildProviderUrl(provider, channel), quality }, asked),
        );
        logQualityFallback(quality, result.quality);
        applyViewResult(set, get, result, asked);
        set({
          streamUrl: result.url,
          activeQuality: result.quality,
          availableQualities: result.available ?? [],
          sourceQuality: result.source_quality ?? null,
          playbackKind: (result.kind as 'hls' | 'flv' | 'mp4') ?? 'hls',
          currentStream: streamInfo,
          isRestartingStream: false,
        });
        if (!quiet) get().addToast('Stream restarted with new settings', 'success', undefined, { notice: 'stream_restarted' });
      } catch (e) {
        Logger.error(`[${provider}] Failed to restart:`, e);
        set({ isRestartingStream: false });
        // A failed re-resolve on these platforms usually means the stream
        // ended, so check rather than retrying into a loop.
        release();
        await get().handleStreamOffline();
      } finally {
        release();
      }
      return;
    }

    // If we somehow landed here with an empty user_id (e.g. a previous startStream
    // hit a transient get_channel_info failure during a raid), repair it before
    // restarting — otherwise the Follow / Subscribe buttons stay broken across refresh.
    if (!streamInfo.user_id) {
      try {
        const rawInfo = await invoke<{ broadcaster_id?: string; broadcaster_name?: string; title?: string; game_name?: string }>('get_channel_info', { channelName: channel });
        if (rawInfo.broadcaster_id) {
          streamInfo.user_id = rawInfo.broadcaster_id;
          if (rawInfo.broadcaster_name) streamInfo.user_name = rawInfo.broadcaster_name;
          if (rawInfo.title) streamInfo.title = rawInfo.title;
          // Channel info carries no category id: a new name with the old id
          // would open the old category, so it goes by name.
          if (rawInfo.game_name && rawInfo.game_name !== streamInfo.game_name) {
            streamInfo.game_name = rawInfo.game_name;
            streamInfo.game_id = undefined;
          }
          Logger.debug(`[Stream] Repaired missing user_id for ${channel} -> ${streamInfo.user_id}`);
        }
      } catch (e) {
        Logger.warn(`[Stream] Could not repair missing user_id for ${channel}:`, e);
      }
    }
    
    // A swap still resolving must land before the relay is cycled under it.
    await settleTransientSwap();
    // The stream the caller saw has been replaced (by that swap or another):
    // there is nothing left to recover.
    if (options?.ifUrl && get().streamUrl !== options.ifUrl) {
      release();
      return;
    }
    await countReload(channel, options?.reason);

    try {
      // Freeze the running player's loader BEFORE the backend goes down: the relay
      // and its LL origin stop here, but the old hls.js instance lives until the
      // new streamUrl lands (~1-2s of resolve), and polling a dead origin in that
      // window churns non-fatal errors (fragGap "GAP tag found", empty loads).
      set({ isRestartingStream: true });

      // Stop the current stream (but don't clean up everything)
      await invoke('stop_stream');

      // Small delay to ensure clean stop
      await new Promise(resolve => setTimeout(resolve, 300));
      
      // Restart with the same channel
      const url = `https://twitch.tv/${channel}`;
      Logger.debug(`[Stream] Restarting: ${url} at quality: ${quality}`);
      
      // The view wanted when the start goes out (a turn during the stop is
      // seen), never the one that happened to be served (SN-40, phones).
      const asked = startView(get);
      const result = await invoke<StreamStartResult>('start_stream', withView({ url, quality }, asked));
      Logger.debug('[Stream] Restarted successfully:', result.url);
      logQualityFallback(quality, result.quality);
      applyViewResult(set, get, result, asked);

      set({ streamUrl: result.url, activeQuality: result.quality, adSource: adSourceFrom(result), availableQualities: result.available ?? [], sourceQuality: result.source_quality ?? null, playbackKind: 'hls', currentStream: streamInfo, vodPlayback: null, liveRewind: null, isRestartingStream: false });

      // Show toast notification
      if (!quiet) get().addToast('Stream restarted with new settings', 'success', undefined, { notice: 'stream_restarted' });
    } catch (e) {
      Logger.error('[Stream] Failed to restart:', e);

      // A restart that dies on resolve is the signature of a stream that just
      // ended: usher 404s and every further retry will too. Without this check
      // the watchdog loops restart -> 404 -> restart forever and auto-switch
      // never gets a chance. Confirm liveness and hand a dead channel to
      // handleStreamOffline (auto-switch / offline chat) instead of retrying.
      try {
        const live = await invoke('check_stream_online', { userLogin: channel }) as TwitchStream | null;
        if (!live) {
          Logger.info(`[Stream] ${channel} is offline; routing to auto-switch instead of restarting`);
          set({ isRestartingStream: false });
          release();
          await get().handleStreamOffline();
          return;
        }
      } catch (checkError) {
        Logger.warn('[Stream] Liveness check after failed restart errored:', checkError);
      }

      if (!quiet) get().addToast('Failed to restart stream', 'error');

      // Try to recover by starting fresh
      try {
        await get().startStream(channel, streamInfo);
      } catch (retryError) {
        Logger.error('[Stream] Retry also failed:', retryError);
      }
    } finally {
      // Always release the freeze; on the recovery path startStream set a fresh
      // streamUrl and the remounted player must be allowed to load.
      if (get().isRestartingStream) set({ isRestartingStream: false });
      release();
    }
  },

  reloadStreamAndChat: async () => {
    const { currentStream, currentMediaType } = get();
    if (!currentStream) {
      Logger.warn('[Stream] Cannot reload: no current stream');
      return;
    }
    // Kick off the stream restart and the chat hard-refresh together so one
    // press reloads both at once instead of serially. Chat only applies to a
    // live channel (clips/VODs hold no IRC connection), matching restartStream's
    // own live-only guard. Promise.allSettled so a failure in one half doesn't
    // abort the other.
    const tasks: Promise<unknown>[] = [get().restartStream()];
    if (currentMediaType === 'live' && currentStream.user_login) {
      tasks.push(
        (async () => {
          // Dynamic import to avoid a static cycle (chatConnectionStore imports
          // this store). Mirrors how commandHandler reaches the chat store.
          const { hardRefreshChannel } = await import('./chatConnectionStore');
          await hardRefreshChannel(currentStream.user_login, currentStream.user_id ?? null);
        })(),
      );
    }
    await Promise.allSettled(tasks);
  },

  getAvailableQualities: async () => {
    // Primary source: the menu the native resolver already returned with the
    // stream start, so it always matches what's playing and needs no re-resolve.
    const stored = get().availableQualities;
    if (stored.length > 0) {
      return stored;
    }

    // Fallback (e.g. a resumed session where we don't have a fresh start
    // result): probe the backend directly.
    const currentStream = get().currentStream;
    if (!currentStream) {
      return [];
    }
    try {
      const { currentMediaType, originalMediaUrl } = get();
      // The backend dispatches on this URL, so it has to name the real platform.
      // Hardcoding twitch.tv here sent a YouTube video id (or a Kick slug) into
      // the Twitch resolver, where it could only fail. Same branch as
      // changeStreamQuality below.
      const provider = streamProvider(currentStream);
      const liveUrl =
        provider === 'twitch'
          ? `https://twitch.tv/${currentStream.user_login}`
          : buildProviderUrl(provider, currentStream.user_login);
      const targetUrl = (currentMediaType !== 'live' && originalMediaUrl) ? originalMediaUrl : liveUrl;
      // A phone asks for the menu of the picture it plays (a vertical ladder's).
      const view = IS_MOBILE ? (get().streamView ?? wantedViewNow(get)) : undefined;
      const qualities = await invoke('get_stream_qualities', withView({ url: targetUrl }, view)) as string[];
      Logger.debug('[Qualities] Available:', qualities);
      return qualities;
    } catch (e) {
      Logger.error('Failed to get stream qualities:', e);
      return [];
    }
  },

  applyAdPivot: (url, region, source) => {
    // A pivot for a stream that is already closed must not revive it.
    if (!get().streamUrl) return;
    // The relay's upstream was already swapped; pointing the player at the
    // fresh localhost URL re-inits hls.js on the new source (same mechanism as
    // a quality change). A swap that names its source replaces the note's
    // source; otherwise the note keeps its own, and a stream with none gets none.
    const cur = get().adSource;
    Logger.info(`[AdPivot] reloading player on the swapped upstream${region ? ` (${region})` : ''}`);
    set({
      streamUrl: url,
      adSource: source?.mode
        ? { mode: source.mode, entitled: !!source.entitled, region }
        : cur
          ? { ...cur, region }
          : null,
    });
  },

  applyLinkAdapt: (adapt) => {
    set({ autoQuality: adapt.auto && adapt.quality ? adapt.quality : null });
    // The relay restarted on another rendition: reload on it exactly as a
    // quality change does. A stream already closed must not be revived.
    if (adapt.url && get().streamUrl) {
      Logger.info(`[LinkAdapt] ${adapt.quality} (${adapt.reason}), reloading`);
      set({ streamUrl: adapt.url });
    }
  },

  applyTransientQuality: async (quality: string) => {
    // A quality swap the USER did not ask for, so it must leave no trace:
    // no settings write, no toast, no "quality changed" feedback.
    //
    // Mobile uses this to drop to `audio_only` when the screen goes off. That
    // is not an optimisation, it is what makes lock-screen audio work at all:
    // turning the screen off destroys the activity's window surface, and
    // Chromium tears down the media pipeline for a WebContents that has a video
    // track and nowhere to render it. Audio-only media has nothing to render, so
    // it survives. (Xtra does the same thing by disabling the video track; we
    // resolve to a single muxed variant, so swapping renditions is our
    // equivalent.)
    //
    // Deliberately NOT changeStreamQuality: that persists the choice to
    // settings, which would leave the user permanently on audio_only after one
    // screen lock.
    const currentStream = get().currentStream;
    if (!currentStream) return;
    // Nothing to swap on a stream that is already closing. exitStream clears
    // streamUrl synchronously before any of its awaits, so this is reliable.
    if (!get().streamUrl) return;
    const seq = twitchStartSeq;
    const login = currentStream.user_login;
    const mySwap = ++transientSwapSeq;
    const previous = transientSwapInFlight;
    const run = async () => {
      // Swaps queue behind each other, and a swap that was superseded while it
      // waited never starts: a burst of screen-off / screen-on / hidden events
      // collapses to the LAST request, one relay restart instead of three.
      if (previous) await previous.catch(() => {});
      if (mySwap !== transientSwapSeq) {
        Logger.info('[TransientQuality] superseded while queued; skipping');
        return;
      }
      try {
        const { currentMediaType, originalMediaUrl } = get();
        // A Kick or YouTube stream re-resolves through its own adapter, as
        // changeStreamQuality does: a twitch.tv URL sent the slug to the Twitch
        // resolver, which could start the wrong stream on a screen lock.
        const provider = streamProvider(currentStream);
        const liveUrl =
          provider === 'twitch'
            ? `https://twitch.tv/${currentStream.user_login}`
            : buildProviderUrl(provider, currentStream.user_login);
        const targetUrl = currentMediaType !== 'live' && originalMediaUrl ? originalMediaUrl : liveUrl;
        // `start_stream`, not `change_stream_quality`: this swap is not the
        // viewer's pick, so a codec hold on the channel stays. A phone sends
        // the picture it serves (SN-40): a screen-off swap never waits on the
        // v2 usher and never changes the picture.
        const asked = IS_MOBILE ? (get().streamView ?? wantedViewNow(get)) : undefined;
        const result = await invoke<StreamStartResult>('start_stream', withView({ url: targetUrl, quality }, asked));
        // start_stream brought the relay up for `login`. Closing PiP with its X fires visibilitychange (this
        // downshift) and sn:pip-closed (exitStream) in the same instant, and the
        // late swap used to remount the player on an audio-only URL with
        // currentStream already null: audio, no overlay, no card, nothing on
        // screen saying so.
        const now = get();
        const verdict = transientSwapVerdict({
          seqAtStart: seq,
          seqNow: twitchStartSeq,
          streamUrlNow: now.streamUrl,
          loginAtStart: login,
          loginNow: now.currentStream?.user_login,
        });
        if (verdict === 'discard') {
          Logger.info('[TransientQuality] superseded mid-swap; discarding');
          return;
        }
        if (verdict === 'discard-and-stop') {
          Logger.info('[TransientQuality] stream closed mid-swap; discarding and stopping the relay');
          await invoke('stop_stream').catch(() => {});
          return;
        }
        // streamUrl only. activeQuality is left alone on purpose so the UI keeps
        // showing what the VIEWER chose, not the state we swapped in behind them.
        // The ticket is this start's now (a late v2 answer names it).
        applyViewResult(set, get, result, asked);
        set({ streamUrl: result.url });
        Logger.info(`[TransientQuality] swapped to ${result.quality} (no settings write)`);
      } catch (e) {
        // Non-fatal: failing to downshift means the stream keeps playing as it is.
        Logger.warn('[TransientQuality] swap failed, leaving playback alone:', e);
      }
    };
    const p = run();
    transientSwapInFlight = p;
    try {
      await p;
    } finally {
      if (transientSwapInFlight === p) transientSwapInFlight = null;
    }
  },

  changeStreamQuality: async (quality: string) => {
    const currentStream = get().currentStream;
    if (!currentStream) {
      Logger.warn('No active stream to change quality');
      return;
    }

    trackActivity(`Changed quality to: ${quality}`);
    try {
      Logger.debug(`[Quality] Changing to: ${quality}`);
      // Same freeze as restartStream: the backend relay restarts inside
      // change_stream_quality, so the old player must stop polling it.
      set({ isLoading: true, isRestartingStream: true });

      const { currentMediaType, originalMediaUrl, vodPlayback } = get();
      // Only a rewind whose recording is playing (the player has its timeline).
      const liveRewind = vodPlayback ? get().liveRewind : null;
      const provider = streamProvider(currentStream);
      // The backend dispatches on this URL, so a provider stream re-resolves
      // through its own adapter (whose parsed master is cached, making a quality
      // switch cheap rather than another platform round trip).
      const liveUrl =
        provider === 'twitch'
          ? `https://twitch.tv/${currentStream.user_login}`
          : buildProviderUrl(provider, currentStream.user_login);
      const vodPlays = currentMediaType !== 'live' && !!originalMediaUrl;
      // A rewound broadcast plays its recording: it stays in it, not back at live.
      const targetUrl = liveRewind
        ? `https://www.twitch.tv/videos/${liveRewind.videoId}`
        : vodPlays
          ? originalMediaUrl
          : liveUrl;
      // A VOD or a rewind picks up where it was (SN-270), as a view change does.
      const at = liveRewind || vodPlays ? playheadSecs() : null;

      // A phone keeps the picture it wants (SN-40); a quality pick never saves
      // a view (only change_stream_view does).
      const asked = startView(get);
      const result = await invoke<StreamStartResult>(
        'change_stream_quality',
        withView({ url: targetUrl, quality: quality }, asked),
      );
      applyViewResult(set, get, result, asked);

      // Persist the user's choice (the *intent*), not the actually-played
      // quality — next stream might offer the requested one even if this one
      // didn't.
      const newSettings = { ...get().settings, quality: quality };
      await patchSettings({ quality });

      // The playhead before the new quality's URL, so the player begins there.
      const vod = result.vod ?? get().vodPlayback;
      const keepsPlace = at != null && !!vod;
      set({
        streamUrl: result.url,
        activeQuality: result.quality,
        adSource: liveRewind ? null : adSourceFrom(result),
        availableQualities: result.available ?? [],
        sourceQuality: result.source_quality ?? null,
        playbackKind: (result.kind as 'hls' | 'flv' | 'mp4') ?? 'hls',
        settings: newSettings,
        ...(keepsPlace ? { vodPlayback: { ...vod, start_position_secs: at } } : {}),
        isLoading: false,
        isRestartingStream: false,
      });
      if (qualitiesEquivalent(quality, result.quality)) {
        const display = qualityLabel(result.quality, null, IS_MOBILE, result.source_quality);
        get().addToast(`Quality changed to ${display}`, 'success', undefined, { notice: 'quality_changed' });
      } else {
        Logger.info(`[Stream] Quality fallback: ${quality} -> ${result.quality}`);
        get().addToast(`Switched to "${result.quality}": this stream has no "${quality}"`, 'info');
      }
      Logger.debug('[Quality] Stream URL updated:', result.url);
      Logger.debug('[Quality] Settings updated with new quality preference:', quality);
    } catch (e) {
      Logger.error('Failed to change quality:', e);
      get().addToast(`Failed to change quality: ${e}`, 'error');
      set({ isLoading: false, isRestartingStream: false });
    }
  },
  changeStreamView: async (view) => {
    if (!IS_MOBILE) return;
    const first = get();
    if (!playsTwitch(first) || first.changingStreamView) return;
    set({ changingStreamView: true });
    const session = viewSession;
    try {
      await queueViewStep(async () => {
        const s = get();
        if (!playsTwitch(s) || !s.currentStream) return;
        // The pick takes effect when the step runs, right before its invoke: a
        // step still waiting does not change what the one running asks for.
        const before = s.streamViewPick;
        set({ streamViewPick: view });
        trackActivity(`Changed view to: ${view}`);
        try {
          const vodPlays = !s.liveRewind && s.currentMediaType !== 'live';
          let result: StreamStartResult | null;
          if (vodPlays) {
            result = await reloadVodInView(set, get, 'change_stream_view', view);
          } else {
            // Live, or a rewind playing the broadcast's recording at its playhead.
            const channel = s.currentStream.user_login;
            const rewind = s.liveRewind;
            const at = rewind ? playheadSecs() : null;
            const url = rewind ? `https://www.twitch.tv/videos/${rewind.videoId}` : `https://twitch.tv/${channel}`;
            const seq = ++twitchStartSeq;
            set({ isRestartingStream: true });
            result = await invoke<StreamStartResult>('change_stream_view', { url, view, quality: null });
            const now = get();
            if (seq !== twitchStartSeq || session !== viewSession || now.currentStream?.user_login !== channel) {
              if (seq === twitchStartSeq) set({ isRestartingStream: false });
              return;
            }
            applyViewResult(set, get, result, view);
            const vod = result.vod ?? now.vodPlayback;
            set({
              streamUrl: result.url,
              activeQuality: result.quality,
              adSource: rewind ? null : adSourceFrom(result),
              availableQualities: result.available ?? [],
              sourceQuality: result.source_quality ?? null,
              playbackKind: 'hls',
              vodPlayback: rewind ? (vod && at != null && Number.isFinite(at) ? { ...vod, start_position_secs: at } : vod) : null,
              isRestartingStream: false,
            });
          }
          if (!result) return;
          Logger.info(`[Vertical] view ${view} -> ${result.view ?? '-'} gave up ad-free ${!!result.gave_up_ad_free}`);
          // The core saved the pick only if it served it: that is the remembered one now.
          if (result.view === view) rememberedView = view;
          if (result.gave_up_ad_free) showAdsNote(set);
        } catch (e) {
          set({ streamViewPick: before, isRestartingStream: false });
          Logger.error('[Vertical] change_stream_view failed:', e);
          get().addToast("Couldn't switch the view", 'error');
        }
      });
    } finally {
      if (session === viewSession) set({ changingStreamView: false });
    }
  },
  setStreamPosture: (posture, tvOwns) => {
    if (!IS_MOBILE) return;
    const s = get();
    if (s.streamPosture === posture && s.streamTvOwns === tvOwns) return;
    set({ streamPosture: posture, streamTvOwns: tvOwns });
    if (postureTimer) clearTimeout(postureTimer);
    postureTimer = setTimeout(() => {
      postureTimer = null;
      restartIfWanted(set, get, `posture ${posture}${tvOwns ? ', on the TV' : ''}`);
    }, POSTURE_SETTLE_MS);
  },
  setStreamMeasuredPortrait: (url, portrait) => {
    if (!IS_MOBILE) return;
    const s = get();
    if (s.streamMeasuredUrl === url && s.streamMeasuredPortrait === portrait) return;
    set({ streamMeasuredUrl: url, streamMeasuredPortrait: portrait });
  },
  startStream: async (channel, providedStreamInfo?, skipChatRefresh = false, preResolved?: StreamStartResult) => {
    // A restore's automatic flag lasts only through this synchronous prefix, so the
    // starts this one hands over to after waiting carry it by hand (keepAutomatic).
    const automatic = isAutomatic();
    // While booting, a start the person made drops the link that is still waiting.
    if (get().isBooting && isMainWindow()) noteBootAction(invoke);
    // A close still running (Home shows before it ends) finishes first.
    await settleStop();
    // Joining a solo stream (e.g. from a live notification) exits MultiNook so
    // the solo player is visible and interactive instead of buried behind the grid (SN-787).
    const exitMultiNook = exitMultiNookIfActiveHook?.();
    if (exitMultiNook) await exitMultiNook.catch(() => {});
    // A live start ends any VOD/clip chat replay, on every provider. This is the
    // one entry that never went through stopStream (playMedia does), so a VOD
    // or offline-chat session followed by a sidebar click, or the "just went
    // live" wake-up, left the replay engine ticking against the LIVE player and
    // the VOD Chat / Live Chat toggle painted over a live room.
    import('./vodReplayStore')
      .then((m) => m.stopVodReplay())
      .catch(() => {});
    // `channel` may be a bare Twitch login (every legacy caller) or a composite
    // `provider:channel` key. Callers holding a row pass the provider on the row
    // itself, so nothing that already worked has to change.
    const parsed = parseKey(channel);
    const provider = providedStreamInfo?.provider ?? parsed.provider;
    if (provider !== 'twitch') {
      // When the PROVIDER came from the row rather than a `provider:` prefix,
      // nothing was actually parsed — and `parseKey` lowercases a bare key on the
      // assumption it is a Twitch login. That destroys a case-sensitive YouTube
      // video id, so use the caller's string as given.
      const target = channel.includes(':') ? parsed.channel : channel;
      return keepAutomatic(automatic, () => startProviderStream(provider, target, providedStreamInfo, set, get, preResolved));
    }
    channel = parsed.channel;

    // Phone: the new channel's header now, the old video gone now.
    const loadTicket = ++startLoadSeq;
    // Another channel (or the live stream after its VOD or room) starts the
    // vertical view over (SN-40, phones); the same live channel keeps its pick.
    if (!(isSameChannel(get().currentStream, 'twitch', channel) && get().currentMediaType === 'live')) {
      resetViewSession(set);
    }
    showSwitchAtOnce('twitch', channel, providedStreamInfo, set, get);
    set({ streamOpenSeq: get().streamOpenSeq + 1 });

    // Leaving a provider stream for a Twitch one: drop its chat + offline poll
    // before the Twitch session sets up its own.
    await teardownProviderSession();

    const seq = ++twitchStartSeq;
    const superseded = () => seq !== twitchStartSeq;
    set({ isLoading: true });
    trackActivity(`Started watching: ${channel}`);

    // Chat is started BEFORE playback and never depends on it. It used to sit
    // after start_stream inside the same try, so any playback failure (an
    // offline channel, a usher hiccup) skipped chat entirely and left the user
    // with nothing. Placed after teardownProviderSession above, which drops the
    // previous provider's chat, and kept claim:false because the widget's
    // acquireChannel registers the real consumer; a claim here has no matching
    // release, so it would pin the channel's refcount above its consumer count
    // and the room could never PART after the stream closes.
    if (get().isAuthenticated && !skipChatRefresh) {
      try {
        await invoke('start_chat', { channel, claim: false });
      } catch (e) {
        Logger.warn('Could not start chat:', e);
        // Chat connection failed, but stream can still work
      }
    } else if (skipChatRefresh) {
      Logger.debug(`[Stream] Skipping chat refresh for ${channel} (Seamless Auto-Switch enabled)`);
    }

    try {
      const requestedQuality = get().settings.quality;
      // No retry loop here on purpose. `start_stream` ALREADY retries with a
      // real budget (resolve_live_resilient gets retry_streams=3 as the delay
      // and stream_timeout=60 as the total, see commands/streaming.rs), so a
      // frontend loop on top multiplied a transient failure into minutes of
      // spinner and delayed the chat-only fallback below. A hiccup is retried
      // by the backend; when this rejects, the failure is real.
      // A promoted tile arrives already playing. Its quality was chosen by the
      // TILE's resolve, so no fallback notice is owed here: the viewer picked
      // that quality on the tile and is not being moved off it.
      // An audio-only swap still resolving would otherwise land AFTER this
      // start and re-point the relay at the channel we just left.
      await settleTransientSwap();
      // The watch session's events must be heard before Rust starts it.
      ensureWatchSessionListeners(set, get);
      // One Rust call resolves the relay, completes the row (Following's own
      // row, else this seed with its gaps filled by one lookup, never a
      // made-up start time), aims drops and channel points at the channel and
      // starts the watch session (services/watch_start.rs). A promoted tile's
      // relay already serves the channel, so only the rest runs for it.
      const seed = providedStreamInfo;
      const asked = startView(get);
      const started = await invoke<WatchStartResult>(
        'watch_start',
        withView(
          {
            login: channel,
            seed: seed ?? null,
            quality: requestedQuality,
            relayReady: !!preResolved,
          },
          asked,
        ),
      );
      // A newer start (or a stop) won while this one resolved: Rust touched
      // nothing, and neither does the store.
      if (started.superseded || superseded() || !started.row) return;
      const result = preResolved ?? started.stream;
      if (!result) throw new Error('No stream to play');
      if (!preResolved) logQualityFallback(requestedQuality, result.quality);
      // A promoted tile's relay was resolved as landscape and taught nothing
      // about the remembered pick.
      applyViewResult(set, get, result, preResolved ? 'landscape' : asked);
      // The row is Rust's; only the unified lists' provider marks ride along.
      const info: TwitchStream = { ...started.row, provider: seed?.provider, watch_url: seed?.watch_url };
      // The signed-in broadcaster opening their own live channel: it opens
      // paused, chat only (no second video pipeline on the machine that is
      // streaming, and no echo into the stream). Once per opening; any other
      // channel resets that.
      const me = get().currentUser?.user_id;
      if (me && info.user_id === me) {
        if (holdOwnChannel(makeKey('twitch', info.user_login))) {
          Logger.warn('[Stream] your own channel opens paused (chat only)');
        }
      } else {
        forgetOwnChannel();
      }

      set({ streamUrl: result.url, activeQuality: result.quality, adSource: adSourceFrom(result), availableQualities: result.available ?? [], sourceQuality: result.source_quality ?? null, playbackKind: 'hls', currentStream: info, currentMediaType: 'live', originalMediaUrl: null, vodPlayback: null, liveRewind: null, liveRewindAvailable: null, liveRewindAnchor: null, liveLeftOffSecs: null, liveRewindReason: null, offlineRoom: null, offlineRoomLive: null, offlineRoomJoining: false, isHomeActive: false });

      // Can this broadcast be rewound? One cached Rust lookup per live start;
      // the player disables Rewind (with the reason) on a channel that keeps
      // no VODs instead of letting the viewer find out from a failure.
      void invoke<LiveRewindInfo>('get_live_rewind_info', { channel })
        .then((r) => {
          if (!superseded()) set({ liveRewindAvailable: r.available, liveRewindAnchor: r.recorded_at ?? null, liveLeftOffSecs: r.left_off_secs ?? null, liveRewindReason: r.reason ?? null });
        })
        .catch(() => {});
    } catch (e) {
      const errorMessage = e instanceof Error ? e.message : String(e);
      Logger.error('Failed to start stream:', errorMessage);

      // A newer start already won: say nothing and touch nothing, or this stale
      // failure would drag the user out of the stream they are now watching.
      if (superseded()) return;

      // Playback is gone, but chat is not. Rather than leaving a dead screen,
      // fall back to the chat-only view the app already has for offline
      // channels, and say which of the two actually happened.
      let live = false;
      try {
        live = !!(await invoke<object | null>('check_stream_online', { userLogin: channel }));
      } catch {
        // Treat an unanswerable check as "live": the honest message is then
        // about playback rather than claiming the channel is offline.
        live = true;
      }
      // Offline needs no toast: the room's own screen says so.
      if (live) get().addToast("Couldn't play this stream, showing chat only", 'error');
      try {
        await keepAutomatic(automatic, () => get().startOfflineChat(channel, providedStreamInfo, { chatOnly: live }));
      } catch (fallbackErr) {
        Logger.error('[Stream] Chat-only fallback failed:', fallbackErr);
      }
    } finally {
      // Phone: only the latest start lets go of the loading flag (see
      // startLoadSeq); desktop keeps its unconditional clear.
      if (!IS_MOBILE || loadTicket === startLoadSeq) set({ isLoading: false });
    }
  },
  startOfflineChat: async (channel, providedStreamInfo?, opts?) => {
    // See startStream: the automatic flag is carried to the starts this one hands over to.
    const automatic = isAutomatic();
    // While booting, a start the person made drops the link that is still waiting.
    if (get().isBooting && isMainWindow()) noteBootAction(invoke);
    // A close still running (Home shows before it ends) finishes first.
    await settleStop();
    // Joining a solo stream (e.g. from a live notification) exits MultiNook so
    // the solo player is visible and interactive instead of buried behind the grid (SN-787).
    const exitMultiNook = exitMultiNookIfActiveHook?.();
    if (exitMultiNook) await exitMultiNook.catch(() => {});
    // Shares the Twitch start sequence: a newer stream start or room open wins,
    // and this one then touches nothing.
    const seq = ++twitchStartSeq;
    const superseded = () => seq !== twitchStartSeq;
    const login = parseKey(channel).channel;
    // A room plays nothing: its vertical view starts over (SN-40, phones).
    resetViewSession(set);
    set({ isLoading: true });
    trackActivity(`Joined offline chat: ${login}`);
    // A replay from whatever played before must not keep driving the panel.
    import('./vodReplayStore')
      .then((m) => m.stopVodReplay())
      .catch(() => {});
    try {
      // One Rust call (services/watch_start.rs `open_room`): the room's facts
      // (cached, public, works signed out; a failed lookup still opens the room
      // with what we have), whatever played stops, and the watch session waits
      // for the channel to go live (not for chatOnly: the channel is live and
      // its playback is what failed). A stale card for a live channel answers
      // with the live row instead.
      ensureWatchSessionListeners(set, get);
      const opened = await invoke<RoomOpenResult>('watch_open_room', {
        login,
        seed: providedStreamInfo ?? null,
        chatOnly: !!opts?.chatOnly,
      });
      if (opened.superseded || superseded()) return;
      const room = opened.room ?? null;

      if (opened.live) {
        await keepAutomatic(automatic, () => get().startStream(login, opened.live));
        return;
      }

      // An offline room plays nothing: no pause to keep, and the next time
      // the broadcaster's own channel goes live it opens paused again.
      clearPauseIntent('main');
      forgetOwnChannel();
      const info: TwitchStream = { ...(opened.row as TwitchStream), user_login: login, is_live: false };
      set({
        streamUrl: 'offline',
        activeQuality: null,
        availableQualities: [],
        sourceQuality: null,
        adSource: null,
        currentStream: info,
        currentMediaType: 'offline_chat',
        originalMediaUrl: null,
        vodPlayback: null,
        liveRewind: null,
        liveRewindAvailable: null,
        liveRewindAnchor: null,
        liveLeftOffSecs: null,
        isHomeActive: false,
        offlineRoom: room,
        // chatOnly: live, but playback failed. The room offers it again.
        offlineRoomLive: opts?.chatOnly ? (room?.live ?? null) : null,
        offlineRoomJoining: false,
        streamOpenSeq: get().streamOpenSeq + 1,
      });

      // Warm up the chat bridge. claim:false for the same reason as the live
      // path: ChatWidget's acquireChannel registers the real consumer, and an
      // unreleased claim here would keep the room joined forever.
      if (get().isAuthenticated) {
        try {
          await invoke('start_chat', { channel: login, claim: false });
        } catch (e) {
          Logger.warn(`[Offline room] Could not connect chat for ${login}:`, e);
        }
      }
      if (superseded()) return;

      if (opts?.playVod && !superseded()) {
        await keepAutomatic(automatic, () => get().playOfflineRoomVod());
      }
    } catch (e) {
      Logger.error('[Offline room] Failed to open:', e);
      get().addToast(`Could not open ${login}'s chat`, 'error');
    } finally {
      set({ isLoading: false });
    }
  },
  playOfflineRoomVod: async () => {
    const room = get().offlineRoom;
    const vod = room?.latest_vod;
    if (!room || !vod || get().currentMediaType !== 'offline_chat') return;
    // A call with nothing to play opened nothing, so only a real start drops the waiting link.
    if (get().isBooting && isMainWindow()) noteBootAction(invoke);
    const url = `https://twitch.tv/videos/${vod.id}`;
    set({ isLoading: true });
    try {
      const requestedQuality = get().settings.quality;
      resetViewSession(set);
      const asked = startView(get);
      const result = await invoke<StreamStartResult>('start_stream', withView({ url, quality: requestedQuality }, asked));
      // Left the room while it resolved.
      if (get().offlineRoom !== room || get().currentMediaType !== 'offline_chat') return;
      logQualityFallback(requestedQuality, result.quality);
      applyViewResult(set, get, result, asked);
      const cs = get().currentStream;
      set({
        streamUrl: result.url,
        activeQuality: result.quality,
        adSource: adSourceFrom(result),
        availableQualities: result.available ?? [],
        sourceQuality: result.source_quality ?? null,
        originalMediaUrl: url,
        vodPlayback: result.vod ?? null,
        // The overlay names what is playing; the login (and so the chat and the
        // go-live watch) stays the room's.
        currentStream: cs ? { ...cs, title: vod.title, game_name: vod.category || cs.game_name, started_at: vod.created_at, tags: undefined } : cs,
        streamOpenSeq: get().streamOpenSeq + 1,
      });
      // The VOD's own chat (synced replay) by default, with the toggle back to
      // the channel's live chat.
      import('./vodReplayStore')
        .then((m) => m.beginVodReplay(vod.id, room.login))
        .catch((e) => Logger.warn('[Offline room] could not start VOD replay:', e));
    } catch (e) {
      Logger.warn('[Offline room] Could not play the latest broadcast:', e);
      get().addToast('Could not play the latest broadcast', 'error');
    } finally {
      set({ isLoading: false });
    }
  },
  openOwnChannel: async () => {
    const { currentUser, isHomeActive, toggleHome } = get();
    const login = currentUser?.login || currentUser?.username;
    if (!login) return;
    if (isHomeActive) toggleHome();
    await get().startOfflineChat(login);
  },
  leaveOfflineRoomVod: async () => {
    if (get().currentMediaType !== 'offline_chat' || get().streamUrl === 'offline') return;
    import('./vodReplayStore')
      .then((m) => m.stopVodReplay())
      .catch(() => {});
    await invoke('stop_stream').catch((e) => Logger.warn('[Offline room] Error stopping the VOD:', e));
    resetViewSession(set);
    const { currentStream: cs, offlineRoom: room } = get();
    set({
      streamUrl: 'offline',
      activeQuality: null,
      availableQualities: [],
      sourceQuality: null,
      adSource: null,
      originalMediaUrl: null,
      vodPlayback: null,
      currentStream: cs ? { ...cs, title: room?.last_title || '', game_name: room?.last_category || '', started_at: '', tags: undefined } : cs,
    });
  },
  openSettings: (initialTab?: SettingsTab, initialSection?: string, initialRow?: string) => {
    trackActivity('Opened Settings' + (initialTab ? ` (${initialTab})` : ''));
    set((state) => ({
      isSettingsOpen: true,
      settingsInitialTab: initialTab || null,
      settingsInitialSection: initialSection || null,
      settingsInitialRow: initialRow || null,
      settingsNavSeq: state.settingsNavSeq + 1,
      // A deep-link into Settings (e.g. a plugin card pointing at the tab where
      // its real panel lives) must land visibly, so close the Marketplace
      // overlay that would otherwise stay on top covering the dialog.
      showMarketplaceOverlay: false,
    }));
  },
  closeSettings: () => {
    trackActivity('Closed Settings');
    set({ isSettingsOpen: false, settingsInitialTab: null, settingsInitialSection: null, settingsInitialRow: null });
  },
  closeProfileViewer: () => {
    set({ profileViewerUserId: null, profileViewerPreview: null });
  },
  openProfilePreview: (userId, override) => {
    set({
      profileViewerUserId: userId,
      profileViewerPreview: {
        hiddenSections: override.hiddenSections,
        profileTheme: override.profileTheme,
        badgeRevision: 0,
      },
    });
  },
  updateProfilePreview: (partial) => {
    const cur = get().profileViewerPreview;
    if (!cur) return; // preview not open — safe no-op
    set({
      profileViewerPreview: {
        hiddenSections: partial.hiddenSections ?? cur.hiddenSections,
        profileTheme: partial.profileTheme ?? cur.profileTheme,
        badgeRevision: partial.bumpBadges ? cur.badgeRevision + 1 : cur.badgeRevision,
      },
    });
  },
  openCommandPalette: (seed?: string) => {
    if (get().isCommandPaletteOpen) return;
    useContextMenuStore.getState().closeMenu();
    useTooltipStore.getState().hideTooltip();
    trackActivity('Opened Command Palette');
    set({ isCommandPaletteOpen: true, commandPaletteOpenedAt: Date.now(), commandPaletteSeed: seed ?? '' });
  },
  closeCommandPalette: () => {
    useContextMenuStore.getState().closeMenu();
    useTooltipStore.getState().hideTooltip();
    set({ isCommandPaletteOpen: false });
  },
  toggleCommandPalette: () => {
    const isOpen = get().isCommandPaletteOpen;
    useContextMenuStore.getState().closeMenu();
    useTooltipStore.getState().hideTooltip();
    if (!isOpen) trackActivity('Opened Command Palette');
    set(isOpen ? { isCommandPaletteOpen: false } : { isCommandPaletteOpen: true, commandPaletteOpenedAt: Date.now(), commandPaletteSeed: '' });
  },
  setUpdateInfo: (info) => set({ updateInfo: info }),
  setShowLiveStreamsOverlay: (show: boolean) => {
    if (show) trackActivity('Opened Live Streams');
    set({ showLiveStreamsOverlay: show });
  },
  setShowDropsOverlay: (show: boolean) => {
    if (show) {
      trackActivity('Opened Drops');
      // Latch the "ever opened" flag so the sidebar can start showing the
      // drops gift indicator. Once true, stays true for the session.
      set({ showDropsOverlay: true, dropsOverlayEverOpened: true });
    } else {
      set({ showDropsOverlay: false });
    }
  },
  setShowBadgesOverlay: (show: boolean) => {
    if (show) trackActivity('Opened Badges');
    // Clear initial deep-link state when closing
    set({
      showBadgesOverlay: show,
      badgesOverlayInitialPaintId: show ? get().badgesOverlayInitialPaintId : null,
      badgesOverlayInitialBadgeId: show ? get().badgesOverlayInitialBadgeId : null,
      badgesOverlayInitialStreamNook: show ? get().badgesOverlayInitialStreamNook : false,
      badgesOverlayInitialTarget: show ? get().badgesOverlayInitialTarget : null,
    });
  },
  openBadgesWithPaint: (paintId: string) => {
    trackActivity('Opened Badges with Paint');
    set({ showBadgesOverlay: true, badgesOverlayInitialPaintId: paintId, badgesOverlayInitialBadgeId: null, badgesOverlayInitialStreamNook: false, badgesOverlayInitialTarget: null });
  },
  openBadgesWithBadge: (badgeId: string) => {
    trackActivity('Opened Badges with Badge');
    set({ showBadgesOverlay: true, badgesOverlayInitialBadgeId: badgeId, badgesOverlayInitialPaintId: null, badgesOverlayInitialStreamNook: false, badgesOverlayInitialTarget: null });
  },
  openBadgesOnStreamNook: (slug?: string) => {
    trackActivity('Opened Badges on StreamNook');
    set({ showBadgesOverlay: true, badgesOverlayInitialStreamNook: slug || true, badgesOverlayInitialPaintId: null, badgesOverlayInitialBadgeId: null, badgesOverlayInitialTarget: null });
  },
  openBadgesWithTarget: (target: { tab: string; query?: string }) => {
    trackActivity('Opened Badges with Target');
    set({ showBadgesOverlay: true, badgesOverlayInitialTarget: target, badgesOverlayInitialPaintId: null, badgesOverlayInitialBadgeId: null, badgesOverlayInitialStreamNook: false });
  },
  openTwitchBadge: (setId: string, version: string) => {
    trackActivity(`Opened Badges with Twitch Badge: ${setId}/${version}`);
    set({
      showBadgesOverlay: true,
      badgesOverlayInitialTarget: { tab: 'twitch-badges' },
      badgesOverlayInitialPaintId: null,
      badgesOverlayInitialBadgeId: null,
      badgesOverlayInitialStreamNook: false,
    });
  },
  setShowEmoteSetsOverlay: (show: boolean) => {
    if (show) trackActivity('Opened Emote Sets');
    set({
      showEmoteSetsOverlay: show,
      emoteSetsOverlayInitialTwitchId: show ? get().emoteSetsOverlayInitialTwitchId : null,
      emoteSetsOverlayInitialTab: show ? get().emoteSetsOverlayInitialTab : null,
      emoteSpotlight: show ? get().emoteSpotlight : null,
    });
  },
  openEmoteSets: (opts?: { twitchId?: string; tab?: 'emotes' | 'sets' | 'editors' }) => {
    trackActivity('Opened Emote Sets');
    set({
      showEmoteSetsOverlay: true,
      emoteSetsOverlayInitialTwitchId: opts?.twitchId ?? null,
      emoteSetsOverlayInitialTab: opts?.tab ?? null,
    });
  },
  openEmoteSpotlight: (emoteId: string, name: string) => {
    trackActivity('Opened 7TV emote spotlight');
    // Opens ONLY the lightweight quick-add modal, not the full overlay. The
    // modal has its own "Open in 7TV Emote Manager" button to escalate.
    set({ emoteSpotlight: { id: emoteId, name } });
  },
  setEmoteSpotlight: (e: { id: string; name: string } | null) => set({ emoteSpotlight: e }),
  setShowWhispersOverlay: (show: boolean) => {
    if (show) trackActivity('Opened Whispers');
    set({ showWhispersOverlay: show });
    // Clear target user when closing
    if (!show) set({ whisperTargetUser: null });
  },
  openSongs: (focus = null) => {
    trackActivity('Opened Your songs');
    set({ songsPanel: { focus } });
  },
  closeSongs: () => set({ songsPanel: null }),
  setSongsFocus: (key) => set((s) => (s.songsPanel ? { songsPanel: { focus: key } } : s)),
  openMyClips: () => {
    trackActivity('Opened Your clips');
    set({ myClipsOpen: true });
  },
  closeMyClips: () => set({ myClipsOpen: false }),
  setShowDashboardOverlay: (show: boolean) => {
    if (show) trackActivity('Opened Dashboard');
    set({ showDashboardOverlay: show });
  },

  openWhisperWithUser: (user) => {
    trackActivity(`Opened Whisper with ${user.display_name}`);
    set({ whisperTargetUser: user, showWhispersOverlay: true });
  },

  clearWhisperTargetUser: () => {
    set({ whisperTargetUser: null });
  },

  toggleTheaterMode: () => {
    const state = get();
    const newTheaterMode = !state.isTheaterMode;
    trackActivity(newTheaterMode ? 'Enabled Theater Mode' : 'Disabled Theater Mode');

    if (newTheaterMode) {
      // Entering Compact View - save the chat placement and hide chat, unless
      // the viewer keeps chat in Compact View.
      set({
        isTheaterMode: true,
        originalChatPlacement: state.chatPlacement,
        chatPlacement: compactChatPlacement(state.chatPlacement, state.settings.keep_chat_in_compact === true),
      });
    } else {
      // Exiting theater mode - restore original chat placement
      set({
        isTheaterMode: false,
        chatPlacement: state.originalChatPlacement || 'right'
      });
    }
  },

  toggleWindowFullscreen: async () => {
    try {
      // Rust toggles the window and keeps its maximize across the trip: a
      // maximized window drops the maximize to cover the taskbar and gets it
      // back on the way out (setWindowFullscreen).
      const next = await setWindowFullscreen();
      set({ isWindowFullscreen: next });
      trackActivity(next ? 'Entered full screen' : 'Exited full screen');
    } catch (err) {
      Logger.error('[Fullscreen] Failed to toggle window fullscreen:', err);
    }
  },

  toggleKeepOnTop: async () => {
    const state = get();
    const s = state.settings;
    const next = s.keep_on_top_in_compact !== true;
    // Only writes the preference. Applying it to the window is App.tsx's job,
    // and it only takes effect while Compact View is active.
    await state.updateSettings({ ...s, keep_on_top_in_compact: next });
    trackActivity(next ? 'Pinned compact player on top' : 'Unpinned compact player');
  },

  // Leave the in-app Twitch page and approve the same code on another device
  // (phone, or any browser signed in to Twitch). The backend is already polling
  // for this code, so the sign-in completes whichever device approves it. The
  // way out when Twitch refuses the sign-in page on this machine.
  switchTwitchLoginToAnotherDevice: () => {
    const code = get().twitchLoginCode;
    if (!code) return;
    invoke('close_login_overlay', { label: 'twitch-login' }).catch(() => {});
    set({ deviceCodeInfo: code });
  },

  loginToTwitch: async () => {
    trackActivity('Started Twitch login');
    try {
      set({ isLoading: true });
      Logger.debug('Starting Twitch Device Code login...');

      // Use Device Code flow
      const [verificationUri, userCode] = await invoke('twitch_login') as [string, string];

      Logger.debug('Device code received:', userCode);
      Logger.debug('Verification URI:', verificationUri);

      set({ twitchLoginCode: { userCode, verificationUri } });

      // Show the user code to the user
      get().addToast(`Enter code ${userCode} at twitch.tv/activate`, 'info');

      const isMobile = /android|iphone|ipad|ipod/i.test(navigator.userAgent);
      if (isMobile) {
        // Android: present Twitch's login page in a native in-app WebView overlay
        // (Kotlin plugin) so the user signs in INSIDE the app, not an external
        // browser. The backend keeps polling and emits `twitch-login-complete`;
        // the handler below dismisses the overlay. Falls back to the device-code
        // panel if the plugin isn't available.
        try {
          await invoke('open_mobile_login', { url: verificationUri });
          set({ isLoading: false });
        } catch (e) {
          Logger.error('[TwitchLogin] In-app login WebView unavailable, falling back to device code:', e);
          set({ deviceCodeInfo: { userCode, verificationUri }, isLoading: false });
        }
      } else {
        // Desktop: open the verification URL in an in-app WebView window, isolated
        // to the active account's Twitch web profile so each account keeps its own
        // browser session and a re-login can't inherit a different account's.
        try {
          await invoke('open_twitch_login_window', { url: verificationUri });
          Logger.debug('In-app login window opened successfully');
        } catch (e) {
          Logger.error('Failed to open login window:', e);
          get().addToast(`Please visit ${verificationUri} and enter code: ${userCode}`, 'warning');
        }
      }

      // Listen for login completion event from backend
      const { listen } = await import('@tauri-apps/api/event');

      // Set only on Android, where the login overlay can be dismissed by the
      // user; stays null everywhere else, so the calls below are no-ops off
      // that platform. See the registration further down.
      let removeCancelListener: (() => void) | null = null;

      const unlisten = await listen('twitch-login-complete', async () => {
        Logger.debug('Login complete event received');

        // Follow, channel points and drops run on Twitch's separate Drops
        // approval, so it is asked for now, while the session sign-in just
        // made answers it (usually with no consent screen). Rust drives it
        // (connect_twitch_approval). On the phone it takes over this same
        // sheet, so the sheet is not closed first; closing it with its X is
        // the approval's own cancel now, not the sign-in's.
        const needsApproval = !(await invoke<boolean>('is_drops_authenticated').catch(() => true));
        if (needsApproval) removeCancelListener?.();

        // Dismiss the in-app login overlay
        try {
          if (isMobile) {
            if (!needsApproval) await invoke('close_mobile_login');
          } else {
            await invoke('close_login_overlay', { label: 'twitch-login' });
          }
        } catch (e) {
          Logger.warn('[TwitchLogin] Failed to close login overlay:', e);
        }

        if (needsApproval) {
          void invoke<boolean>('connect_twitch_approval')
            .catch((e) => Logger.warn('[TwitchLogin] Drops approval failed:', e))
            // Rust closes the sheet itself; this covers a failure before it opened.
            .finally(() => {
              if (isMobile) void invoke('close_mobile_login').catch(() => {});
            });
        }

        // After successful login, check auth status FIRST
        await get().checkAuthStatus();

        // Then show success message and load streams
        get().addToast('Login successful! You are now authenticated with Twitch.', 'success');
        await get().loadFollowedStreams();

        set({ isLoading: false, deviceCodeInfo: null, twitchLoginCode: null });

        // Bring the app window to focus after successful login
        try {
          await invoke('focus_window');
        } catch (e) {
          Logger.warn('Could not focus window:', e);
        }

        // Clean up listener
        unlisten();
        removeCancelListener?.();
      });

      // Also listen for login errors
      const unlistenError = await listen('twitch-login-error', async (event) => {
        Logger.error('Login error event received:', event.payload);
        const errorMessage = String(event.payload);
        get().addToast(`Login failed: ${errorMessage}`, 'error');
        set({ isLoading: false, deviceCodeInfo: null, twitchLoginCode: null });

        // Also dismiss the login overlay on error
        try {
          if (isMobile) {
            await invoke('close_mobile_login');
          } else {
            await invoke('close_login_overlay', { label: 'twitch-login' });
          }
        } catch (e) {
          Logger.warn('[TwitchLogin] Failed to close login overlay on error:', e);
        }

        unlistenError();
        removeCancelListener?.();
      });

      // Android only: the login overlay is a native view sitting on top of the
      // app, so closing it with its X leaves no trace on this side. Without
      // this the sign-in button stays spinning forever behind a screen that is
      // no longer there. The backend device-code poll is left to expire on its
      // own, since there is no command to call it off and it is harmless once
      // nothing is waiting on it.
      if (isMobile) {
        const onCancelled = () => {
          removeCancelListener?.();
          unlisten();
          unlistenError();
          set({ isLoading: false, deviceCodeInfo: null, twitchLoginCode: null });
        };
        removeCancelListener = () => {
          removeCancelListener = null;
          window.removeEventListener('sn:login-cancelled', onCancelled);
        };
        window.addEventListener('sn:login-cancelled', onCancelled);
      }

    } catch (e) {
      Logger.error('Login failed:', e);
      const errorMessage = e instanceof Error ? e.message : String(e);
      get().addToast(`Login failed: ${errorMessage}. Please try again.`, 'error');
      set({ isLoading: false });
    }
  },

  logoutFromTwitch: async () => {
    trackActivity('Logged out from Twitch');
    try {
      await invoke('twitch_logout');
      // The phone's sign-in overlay shares one app-global cookie jar. Signing
      // out of the app has to sign that browser out as well, or the next
      // sign-in silently continues as whoever just left.
      if (IS_MOBILE) await invoke('clear_mobile_login_cookies').catch(() => {});
      set({ isAuthenticated: false, currentUser: null, followedStreams: [] });

      get().addToast('Successfully logged out from Twitch', 'success');
    } catch (e) {
      Logger.error('Logout failed:', e);
      get().addToast('Failed to logout. Please try again.', 'error');
    }
  },

  // Re-establish the watched identity after the primary slot's token changed
  // (an account switch or a sign-out that promoted another account). Mirrors the
  // post-login refresh: re-read who we are, reload follows + the account list,
  // and reconnect chat so the IRC connection re-auths as the new identity.
  reestablishIdentityAfterSwitch: async () => {
    await get().checkAuthStatus();
    await get().loadFollowedStreams();
    try {
      const { useSendAccountStore } = await import('./sendAccountStore');
      await useSendAccountStore.getState().loadAccounts();
    } catch (e) {
      Logger.warn('[Accounts] Could not refresh account list after switch:', e);
    }
    try {
      const { reconnectAllChannels } = await import('./chatConnectionStore');
      await reconnectAllChannels();
    } catch (e) {
      Logger.warn('[Accounts] Chat reconnect after switch failed:', e);
    }
  },

  setActiveAccount: async (userId: string) => {
    trackActivity('Switched main account');
    try {
      const { setActiveAccount } = await import('../services/accountService');
      const account = await setActiveAccount(userId);
      await get().reestablishIdentityAfterSwitch();
      get().addToast(`Now watching as @${account.login}`, 'success');
    } catch (e) {
      Logger.error('Switch main account failed:', e);
      get().addToast(typeof e === 'string' ? e : 'Could not switch main account', 'error');
      throw e;
    }
  },

  signOutActiveAccount: async () => {
    trackActivity('Signed out of main account');
    try {
      const { signOutActiveAccount } = await import('../services/accountService');
      const promoted = await signOutActiveAccount();
      if (promoted) {
        // Signing out the main landed us on a linked account instead of fully out.
        await get().reestablishIdentityAfterSwitch();
        get().addToast(`Signed out. Now watching as @${promoted.login}`, 'success');
      } else {
        // That was the last account: a full sign-out.
        set({ isAuthenticated: false, currentUser: null, followedStreams: [] });
        get().addToast('Successfully signed out from Twitch', 'success');
      }
    } catch (e) {
      Logger.error('Sign out of main failed:', e);
      get().addToast('Failed to sign out. Please try again.', 'error');
    }
  },

  checkAuthStatus: async () => {
    let hasCredentials = false;
    let authErrorMsg = '';
    // A check now answers for any read that was waiting on the network.
    if (heldSessionRecheck) {
      clearTimeout(heldSessionRecheck);
      heldSessionRecheck = null;
    }

    try {
      // Signed in with a profile already. A session held through a network
      // failure has no profile yet, so its first profile is still a sign-in
      // for the once-a-session work below.
      const wasAuthenticated = get().isAuthenticated && get().currentUser !== null;
      // The core holding a token is what "signed in" means (the iPhone reads
      // the same answer from get_boot_state); the profile below only dresses it.
      hasCredentials = await invoke('has_stored_credentials') as boolean;

      if (!hasCredentials) {
        throw new Error('No stored credentials');
      }

      // Token-health probe, deliberately NOT awaited: it is a network round trip
      // whose result only matters for the missing-scopes case (like moderation
      // upgrades). Rejections are network noise and are swallowed; get_user_info
      // below stays the source of truth for auth state and auto-refresh.
      // Keep this the only call site: the missing-scopes path triggers a full
      // account-registry reset in Rust, so it must never fire twice per check.
      // Rust also records why (services/twitch_signin.rs) on the roster's Twitch
      // row, and useTwitchSignInPrompt asks the viewer to sign in again from
      // that, so the prompt outlives this call and reaches every window.
      invoke<{ is_valid: boolean; needs_refresh: boolean; error?: string }>('verify_token_health')
        .then((health) => {
          if (!health.is_valid && health.error && health.error.includes('Missing scopes')) {
            set({ isAuthenticated: false, currentUser: null, followedStreams: [] });
          }
        })
        .catch(() => {});

      // The profile, three tries a second apart, as the iPhone reads it: right
      // after a launch (Rust may be refreshing an expired token) or a sign-in,
      // Twitch can take a moment to answer.
      const userInfo = await readProfile(() => invoke<UserInfo>('get_user_info'));
      const user: TwitchUser = {
        access_token: '', // We don't need to expose this
        username: userInfo.login,
        user_id: userInfo.id,
        login: userInfo.login,
        display_name: userInfo.display_name,
        profile_image_url: userInfo.profile_image_url,
      };

      set({ isAuthenticated: true, currentUser: user });

      // FFZ subscriber status for effect-emote composition gating (cached
      // backend-side, so periodic auth checks re-invoking this are cheap).
      invoke<{ is_subwoofer: boolean }>('ffz_local_user_status')
        .then((s) => set({ ffzIsSubwoofer: !!s?.is_subwoofer }))
        .catch(() => set({ ffzIsSubwoofer: false }));

      // The member row, today's accolades, owned atmospheres and the login
      // and tenure rewards are Rust's (services/member_signin.rs), run once a
      // session when get_user_info above confirms the member, on every client.
      // Presence is still this page's: rejoin it under the signed-in member.
      if (!wasAuthenticated) {
        getAppVersion()
          .catch(() => undefined)
          .then((appVersion) => updatePresence(user.user_id, user.display_name || user.username, appVersion))
          .catch((e) => Logger.warn('[Auth] Failed to update presence:', e));
      }

      // A restored session gets one greeting per app session on desktop. The
      // phone skips it: a toast over the UI on every launch was too much there.
      if (!IS_MOBILE && hasCredentials && !wasAuthenticated && !hasShownWelcomeBackToast) {
        hasShownWelcomeBackToast = true;
        whenBootSettled(() =>
          get().addToast(`Welcome back, ${userInfo.display_name}!`, 'success', undefined, {
            avatarUrl: userInfo.profile_image_url,
            avatarSevenTvId: userInfo.id,
            notice: 'welcome_back',
            // A greeting, not news: it leaves no entry in the notification
            // centre's history (Brandon 2026-12-04).
            skipIsland: true,
          }),
        );
      }
    } catch (e) {
      // Check if user was previously authenticated (session expired)
      const wasAuthenticated = get().isAuthenticated;
      const previousUser = get().currentUser;
      authErrorMsg = e instanceof Error ? e.message : String(e);

      // Rust signed the user out itself and says why on the roster; that prompt
      // stays until they sign in, so no other toast should talk over it.
      const isMissingScopes =
        authErrorMsg.includes('Missing scopes') ||
        authErrorMsg.includes('Sign-in required') ||
        twitchSignInReason(useAccountRosterStore.getState().roster) !== null;
      const isNetworkError = isNetworkAuthError(authErrorMsg);

      // The core still holds the sign-in and only the network kept us from
      // confirming it: stay signed in, with the profile filled in once Twitch
      // answers (the iPhone's rule). The sign-in screen is never shown over a
      // live session, and a refused token still signs out on a later read.
      if (authFailureOutcome({ hasCredentials, message: authErrorMsg, missingScopes: isMissingScopes }) === 'keep-session') {
        Logger.warn('[Auth] Network error during auth check; keeping the session and reading again soon:', authErrorMsg);
        set({ isAuthenticated: true });
        heldSessionRecheck = setTimeout(() => {
          heldSessionRecheck = null;
          void get().checkAuthStatus();
        }, HELD_SESSION_RECHECK_MS);
        return;
      }

      // If it fails, we're not authenticated
      set({ isAuthenticated: false, currentUser: null, followedStreams: [] });

      // Proactively notify the user if they lost their session. A scope upgrade
      // is useTwitchSignInPrompt's to announce, from the reason Rust holds.
      if (isMissingScopes) {
        Logger.info('[Auth] Twitch needs a new sign-in; the sign-in prompt covers it');
      } else if (isNetworkError) {
        // No stored sign-in to keep, and the network failed too: nothing to tell them.
        Logger.warn('[Auth] Network error during auth check, failing gracefully:', authErrorMsg);
      } else if (wasAuthenticated && previousUser) {
        // They were actively using the app and the session functionally died (like 401 Unauthorized)
        get().addToast(
          'Your session has expired. Please log in again to continue.',
          'warning',
          {
            label: 'Log In',
            onClick: () => get().loginToTwitch()
          }
        );
      } else if (hasCredentials && authErrorMsg !== 'No stored credentials') {
        // They booted up the app with a token on disk (or held it through a
        // network failure without a profile yet), but it was definitively
        // invalid/expired
        get().addToast(
          'Your login session expired while away. Please log in again.',
          'warning',
          {
            label: 'Log In',
            onClick: () => get().loginToTwitch()
          }
        );
      }
    }
  },

  toggleHome: () => {
    const state = get();
    const newHomeActive = !state.isHomeActive;
    trackActivity(newHomeActive ? 'Opened Home' : 'Closed Home');
    set({ isHomeActive: newHomeActive });
  },

  exitStream: async (options) => {
    trackActivity('Exited stream');
    const state = get();
    // Exit theater mode if active so window restores to normal size
    if (state.isTheaterMode) {
      state.toggleTheaterMode();
    }
    await state.stopStream(options);
    // During a MultiNook handoff the grid is already on screen — don't raise the
    // Home view on top of it. Otherwise return to Home as usual.
    if (options?.preserveBackend) {
      set({ streamOriginCategory: null });
    } else {
      set({ isHomeActive: true, streamOriginCategory: null });
    }
  },

  // Navigation actions for deep linking
  navigateBack: () => {
    const s = get();
    // Outermost step first. Leaving the stream lands you on Home exactly where
    // you left it, so a second press can keep going out from there.
    if (!s.isHomeActive && s.streamUrl) {
      trackActivity('Opened Home');
      // Land back on the tab you left rather than a fixed one — this is a back
      // button, and restoring where you were is its whole job. The one
      // exception is Following with nothing signed in, which is an empty page
      // by construction; the control that preceded this redirected around it
      // and losing that would be a regression.
      const strandedOnFollowing = s.homeActiveTab === 'following' && !s.isAuthenticated;
      set(strandedOnFollowing ? { isHomeActive: true, homeActiveTab: 'recommended' as HomeTab } : { isHomeActive: true });
      return;
    }
    // The Tag page steps back to where it was opened from and leaves a forward
    // step to come back in from there.
    if (s.homeActiveTab === 'tag') {
      const target = tagReturnTarget(s.homeTagReturn, s.isAuthenticated);
      set({
        homeActiveTab: target.tab,
        ...(target.tab === 'category' ? { homeSelectedCategory: target.category } : {}),
        homeTagPage: [],
        homeTagReturn: null,
        homeLastExitedTag: s.homeTagPage.length > 0 ? { tags: s.homeTagPage, from: target } : null,
      });
      return;
    }
    if (s.homeActiveTab === 'category' && s.homeSelectedCategory) {
      set({
        homeLastExitedCategory: s.homeSelectedCategory,
        homeActiveTab: 'browse',
        homeSelectedCategory: null,
      });
      return;
    }
    // Another platform's category is the same step, on its Categories tab.
    if (s.homeActiveTab === 'browse' && s.homeProviderCategory) {
      set({ homeLastExitedProviderCategory: s.homeProviderCategory, homeProviderCategory: null });
    }
  },

  navigateForward: () => {
    const s = get();
    if (!s.isHomeActive) return;
    // Innermost step first, mirroring back: re-enter the Tag page, then the
    // category, before returning to the stream, so the two directions retrace
    // the same path.
    if (s.homeLastExitedTag && tagForwardFits(s.homeLastExitedTag, s.homeActiveTab, s.homeSelectedCategory)) {
      set({
        homeActiveTab: 'tag',
        homeTagPage: s.homeLastExitedTag.tags,
        homeTagReturn: s.homeLastExitedTag.from,
        homeLastExitedTag: null,
      });
      return;
    }
    if (s.homeActiveTab === 'browse' && s.homeLastExitedCategory) {
      set({
        homeActiveTab: 'category',
        homeSelectedCategory: s.homeLastExitedCategory,
        homeLastExitedCategory: null,
      });
      return;
    }
    if (s.homeActiveTab === 'browse' && !s.homeProviderCategory && s.homeLastExitedProviderCategory) {
      set({ homeProviderCategory: s.homeLastExitedProviderCategory, homeLastExitedProviderCategory: null });
      return;
    }
    if (s.streamUrl) {
      trackActivity('Closed Home');
      set({ isHomeActive: false });
    }
  },

  setHomeActiveTab: (tab: HomeTab) => {
    // The Tag page exists only with tags: openTagPage is its door.
    if (tab === 'tag' && get().homeTagPage.length === 0) return;
    set({ homeActiveTab: tab });
  },

  autoSelectHomeTab: (tab: HomeTab) => {
    // Home picks a tab by itself once sign-in resolves, during boot. That is not a
    // page the person chose, so the boot watch must not drop a waiting link for it.
    runAsAutomatic(() => set({ homeActiveTab: tab }));
  },

  setActivePlatform: (platform) => {
    const s = get();
    if (s.activePlatform === platform) return;
    // Tags are Twitch's: a platform without them leaves the Tag page for where
    // it was opened from (a Twitch category there is the old platform's, so
    // its Categories tab instead), and a search launched from the Tag page
    // returns there too.
    const leavesTags = platform !== 'all' && platform !== 'twitch';
    const back = tagReturnTarget(s.homeTagReturn, s.isAuthenticated);
    const backTab: HomeTab = back.tab === 'category' ? 'browse' : back.tab;
    // Leaving a platform drops its drill-down state, so returning later opens
    // on that platform's top level rather than a stale category.
    // Every drill-down and forward step belongs to the platform being left.
    set({
      activePlatform: platform,
      homeSelectedCategory: null,
      homeLastExitedCategory: null,
      homeProviderCategory: null,
      homeLastExitedProviderCategory: null,
      homeLastExitedTag: null,
      ...(leavesTags ? { homeTagPage: [], homeTagReturn: null } : {}),
      ...(leavesTags && s.homeActiveTab === 'tag' ? { homeActiveTab: backTab } : {}),
      ...(leavesTags && s.searchReturnTab === 'tag' ? { searchReturnTab: backTab } : {}),
    });
    // Frontend-only preference: rides the settings catch-all as a top-level key.
    const settings = get().settings;
    void get().updateSettings({ ...settings, active_platform: platform });
  },

  setHomeSelectedCategory: (category: TwitchCategory | null) => {
    // Opening a category is a new destination, not a retrace, so the forward
    // target goes with it. Clearing it to null is the back path's own doing
    // and must not wipe what that path just recorded.
    set(
      category
        ? { homeSelectedCategory: category, homeLastExitedCategory: null, homeLastExitedTag: null }
        : { homeSelectedCategory: category },
    );
  },

  setStreamOriginCategory: (category: TwitchCategory | null) => {
    set({ streamOriginCategory: category });
  },

  setHomeProviderCategory: (category) => {
    // Same rule as setHomeSelectedCategory: a new destination drops the forward step.
    set(category ? { homeProviderCategory: category, homeLastExitedProviderCategory: null } : { homeProviderCategory: null });
  },

  openStreamCategory: (target) => {
    trackActivity(`Opened category: ${target.category.name || target.category.id}`);
    // Home sits under the player's full screen, so leave it first, through the
    // window's own exit: it also covers a MultiNook tile, and unlike a toggle it
    // cannot re-enter full screen while the store flag is still catching up.
    if (get().isPlayerFullscreen) exitPlayerFullscreen();
    // A category Rust already counted brings its art and viewer count along.
    const known = target.kind === 'provider'
      ? get().otherCategories.find((c) => c.provider === target.category.provider && c.id === target.category.id)
      : undefined;
    const { platform, patch } = categoryNavigation(known ? { kind: 'provider', category: known } : target, get().activePlatform);
    // Switching platform drops the old drill-down and forward steps, so it goes first.
    if (platform) get().setActivePlatform(platform);
    // A new destination ends the Tag page's forward step; a category opened
    // from the Tag page leaves it (Back from the category goes to browse).
    const leavesTagPage = get().homeActiveTab === 'tag';
    set({
      ...patch,
      isHomeActive: true,
      showBadgesOverlay: false,
      showDropsOverlay: false,
      homeLastExitedTag: null,
      ...(leavesTagPage ? { homeTagPage: [], homeTagReturn: null } : {}),
    });
  },

  openTagPage: (tags) => {
    const picked = normalizePageTags(tags).slice(0, MAX_PAGE_TAGS);
    if (picked.length === 0) return;
    trackActivity(`Opened tag page: ${picked.join(', ')}`);
    // The category's choreography: Home sits under the player's full screen,
    // and tags are Twitch's, so another platform's view switches first.
    if (get().isPlayerFullscreen) exitPlayerFullscreen();
    const platform = get().activePlatform;
    if (platform !== 'all' && platform !== 'twitch') get().setActivePlatform('twitch');
    const s = get();
    // Opened again on the page (a card chip, a new search): keep where it came from.
    const ret: TagPageReturn | null =
      s.homeActiveTab === 'tag'
        ? s.homeTagReturn
        : { tab: s.homeActiveTab, category: s.homeActiveTab === 'category' ? s.homeSelectedCategory : null };
    set({
      homeActiveTab: 'tag',
      homeTagPage: picked,
      homeTagReturn: ret,
      // A new destination ends every forward step.
      homeLastExitedTag: null,
      homeLastExitedCategory: null,
      homeLastExitedProviderCategory: null,
      isHomeActive: true,
      showBadgesOverlay: false,
      showDropsOverlay: false,
    });
  },

  setTagPageTags: (tags) => {
    if (get().homeActiveTab !== 'tag') return false;
    const picked = normalizePageTags(tags);
    if (picked.length > MAX_PAGE_TAGS) return false;
    if (picked.length === 0) {
      get().navigateBack();
      return true;
    }
    set({ homeTagPage: picked });
    return true;
  },

  forgetTagForward: () => {
    set({ homeLastExitedTag: null });
  },

  openCategoryFromLink: (id) => {
    // Leave compact view the way exitStream does: the window is smaller there.
    if (get().isTheaterMode) get().toggleTheaterMode();
    get().closeLayersOverHome();
    // A link is always a fresh attempt for an id whose last answer failed.
    forgetFailedLinkedCategory(id);
    const selected = get().homeSelectedCategory;
    const bare: TwitchCategory = { id, name: '', box_art_url: '' };
    // The category already shown keeps its name, and a stored answer names the
    // copy at once; only an id nobody has answered for opens nameless.
    const category =
      selected && selected.id === id && selected.name !== ''
        ? selected
        : (categoryAnswerOutcome(bare, id, getLinkedCategory(id)) ?? bare);
    get().openStreamCategory({ kind: 'twitch', category });
  },

  fillLinkedCategory: (id, category) => {
    const s = get();
    const answer: LinkedCategory = { state: 'found', category };
    const selected = categoryAnswerOutcome(s.homeSelectedCategory, id, answer);
    const exited = categoryAnswerOutcome(s.homeLastExitedCategory, id, answer);
    const origin = categoryAnswerOutcome(s.streamOriginCategory, id, answer);
    if (!selected && !exited && !origin) return;
    // One write, and not through the Home selection setter: that one drops the
    // forward step, which is one of the copies this fills.
    set({
      ...(selected ? { homeSelectedCategory: selected } : {}),
      ...(exited ? { homeLastExitedCategory: exited } : {}),
      ...(origin ? { streamOriginCategory: origin } : {}),
    });
  },

  openRecapStory: (year) => {
    // Leave compact view the way a category link does: the window is smaller there.
    if (get().isTheaterMode) get().toggleTheaterMode();
    // The story draws over Home and closes whenever a layer covers Home, so a
    // press from Settings > Profile opened and closed it in the same moment.
    // Put the layers away and bring Home forward first, as a category link does.
    get().closeLayersOverHome();
    trackActivity(`Opened Recap ${year}`);
    set({ recapStory: { year }, isHomeActive: true });
  },
  closeRecapStory: () => set({ recapStory: null, recapAudioHeld: false }),
  setRecapAudioHeld: (held) => {
    // A late play event from a story already closed must not hold anything.
    if (held && get().recapStory === null) return;
    if (get().recapAudioHeld === held) return;
    set({ recapAudioHeld: held });
  },
  closeLayersOverHome: () => {
    const s = get();
    // Each layer through its own closer (some also record state), and only the
    // ones that are open, so a link logs and notifies nothing for the rest.
    if (s.isSettingsOpen) s.closeSettings();
    if (s.showBadgesOverlay) s.setShowBadgesOverlay(false);
    if (s.showWhispersOverlay) s.setShowWhispersOverlay(false);
    if (s.showEmoteSetsOverlay) s.setShowEmoteSetsOverlay(false);
    if (s.showDropsOverlay) s.setShowDropsOverlay(false);
    if (s.showLiveStreamsOverlay) s.setShowLiveStreamsOverlay(false);
    if (s.showMarketplaceOverlay) s.setShowMarketplaceOverlay(false);
    if (s.showDashboardOverlay) s.setShowDashboardOverlay(false);
    if (s.profileViewerUserId !== null) s.closeProfileViewer();
    if (s.songsPanel !== null) s.closeSongs();
    if (s.myClipsOpen) s.closeMyClips();
    if (s.emoteSpotlight !== null) s.setEmoteSpotlight(null);
    if (s.isCommandPaletteOpen) s.closeCommandPalette();
    const globalSearch = getGlobalChatSearchController();
    if (globalSearch?.isOpen()) globalSearch.close();
    if (s.profileModalUser !== null) s.setProfileModalUser(null);
    if (s.clipModal !== null) s.closeClipModal();
    if (s.vodModal !== null) s.closeVodModal();
    if (s.recapStory !== null) s.closeRecapStory();
    const spotlight = useBadgeSpotlightStore.getState();
    if (spotlight.badge !== null) spotlight.close();
    const pluginChanges = usePluginChanges.getState();
    if (pluginChanges.target !== null) pluginChanges.close();
  },

  setSearchReturnTab: (tab: HomeTab) => {
    set({ searchReturnTab: tab });
  },

  setHomeCategoryTab: (tab: 'live' | 'clips' | 'videos') => {
    set({ homeCategoryTab: tab });
  },

  setHomeCategoryTags: (key: string, tags: string[]) => {
    set({ homeCategoryTags: tags.length > 0 ? { key, tags } : { key: '', tags: [] } });
  },

  setCachedTopGames: (games: TwitchCategory[], cursor: string | null, hasMore: boolean) => {
    set({ 
      cachedTopGames: games, 
      cachedGamesCursor: cursor, 
      cachedHasMoreGames: hasMore, 
      cachedTopGamesTimestamp: Date.now() 
    });
  },

  appendCachedTopGames: (games: TwitchCategory[], cursor: string | null, hasMore: boolean) => {
    set((state) => {
      // Top games are viewer-count ordered and shift between page fetches, so a
      // game near a page boundary can return on the next page. Drop duplicates to
      // avoid repeated React keys (and duplicate cards) in the games grid.
      const seen = new Set(state.cachedTopGames.map(g => g.id));
      return {
        cachedTopGames: [...state.cachedTopGames, ...games.filter(g => !seen.has(g.id))],
        cachedGamesCursor: cursor,
        cachedHasMoreGames: hasMore,
        cachedTopGamesTimestamp: Date.now()
      };
    });
  },

  setDropsSearchTerm: (term: string) => {
    set({ dropsSearchTerm: term });
  },

  navigateToHomeTab: (tab: HomeTab, category?: TwitchCategory) => {
    trackActivity(`Navigated to Home tab: ${tab}`);
    set({
      homeActiveTab: tab,
      homeSelectedCategory: category || null,
      isHomeActive: true,
      // Close any overlays
      showBadgesOverlay: false,
      showDropsOverlay: false,
    });
  },

  navigateToCategoryByName: async (categoryName: string) => {
    trackActivity(`Navigating to category: ${categoryName}`);

    // Create a partial category object with just the name
    // Home.tsx will detect this (no ID) and use get_streams_by_game_name to load streams
    const partialCategory: TwitchCategory = {
      id: '', // Empty ID signals Home.tsx to load by name
      name: categoryName,
      box_art_url: '',
    };

    // Navigate to the category view - Home.tsx will load streams by game name
    set({
      homeActiveTab: 'category',
      homeSelectedCategory: partialCategory,
      isHomeActive: true,
      showBadgesOverlay: false,
      showDropsOverlay: false,
    });

    get().addToast(`Loading ${categoryName} streams...`, 'info');
  },

  openDropsWithSearch: (searchTerm: string) => {
    trackActivity(`Opening Drops with search: ${searchTerm}`);
    set({
      dropsSearchTerm: searchTerm,
      showDropsOverlay: true,
      showBadgesOverlay: false,
    });
  },

  // Centralized drops cache loading with 15-minute cache duration
  loadActiveDropsCache: async (forceRefresh = false) => {
    const { dropsCache, isLoadingDropsCache } = get();

    // Don't reload if already loading
    if (isLoadingDropsCache) return;

    // Check if cache is still valid
    if (!forceRefresh && dropsCache) {
      const cacheAge = Date.now() - dropsCache.lastFetchedAt;
      if (cacheAge < DROPS_CACHE_DURATION) {
        Logger.debug(`[DropsCache] Using cached data (${Math.round(cacheAge / 60000)}min old, ${dropsCache.campaigns.length} campaigns)`);
        return;
      }
    }

    set({ isLoadingDropsCache: true });

    try {
      // Use get_active_drop_campaigns which returns all 117+ active campaigns
      const campaigns = await invoke<DropCampaign[]>('get_active_drop_campaigns');

      if (campaigns && campaigns.length > 0) {
        const byGameId = new Map<string, DropCampaign[]>();
        const byGameName = new Map<string, DropCampaign[]>();

        for (const campaign of campaigns) {
          // Index by game_id (can have multiple campaigns per game)
          if (campaign.game_id) {
            const existing = byGameId.get(campaign.game_id) || [];
            existing.push(campaign);
            byGameId.set(campaign.game_id, existing);
          }
          // Index by game_name (lowercase for case-insensitive lookup)
          if (campaign.game_name) {
            const key = campaign.game_name.toLowerCase();
            const existing = byGameName.get(key) || [];
            existing.push(campaign);
            byGameName.set(key, existing);
          }
        }

        set({
          dropsCache: {
            campaigns,
            byGameId,
            byGameName,
            lastFetchedAt: Date.now(),
          },
          isLoadingDropsCache: false,
        });

        Logger.debug(`[DropsCache] Loaded ${campaigns.length} active campaigns for ${byGameId.size} games`);
      } else {
        set({
          dropsCache: {
            campaigns: [],
            byGameId: new Map(),
            byGameName: new Map(),
            lastFetchedAt: Date.now(),
          },
          isLoadingDropsCache: false,
        });
        Logger.debug('[DropsCache] No active campaigns found');
      }
    } catch (e) {
      Logger.error('[DropsCache] Failed to load active drops:', e);
      set({ isLoadingDropsCache: false });
    }
  },

  // Returns the first campaign for a game (for displaying indicator)
  getDropsCampaignByGameId: (gameId: string) => {
    const campaigns = get().dropsCache?.byGameId.get(gameId);
    return campaigns?.[0];
  },

  // Returns the first campaign for a game name (case-insensitive)
  getDropsCampaignByGameName: (gameName: string) => {
    const campaigns = get().dropsCache?.byGameName.get(gameName.toLowerCase());
    return campaigns?.[0];
  },
}));

// A name can arrive after its link opened (a late answer replaces a failed one),
// whether or not a screen shows the copy: fill the nameless copies the store holds.
onLateLinkedCategory((id, category) => useAppStore.getState().fillLinkedCategory(id, category));

/** Runs a hand-over start under the automatic flag when the start that hands over was automatic. */
function keepAutomatic<T>(automatic: boolean, fn: () => T): T {
  return automatic ? runAsAutomatic(fn) : fn();
}

/** The chat room the main view holds for the playing stream (a chat slice
 *  key): the provider room it acquired, or the Twitch channel's login. Null
 *  when it holds none. */
export function mainChatRoom(): string | null {
  if (mainProviderChatKey) return mainProviderChatKey;
  const stream = useAppStore.getState().currentStream;
  return stream?.user_login && streamProvider(stream) === 'twitch' ? stream.user_login.toLowerCase() : null;
}
