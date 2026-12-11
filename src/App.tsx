import { useCallback, useEffect, useMemo, useState, useRef, lazy, Suspense } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useShallow } from 'zustand/react/shallow';
import { IS_MOBILE, isMainWindow, isPortrait, onOrientationChange } from './utils/platform';
import { initClipSession, useClipSessionStore } from './stores/clipSessionStore';
import { initStreamQueueListener } from './stores/streamQueueStore';
import { ensureCosmeticsClosetStarted } from './stores/cosmeticsClosetStore';
import MobileNav from './components/mobile/MobileNav';
import { useAppStore, type SettingsTab } from './stores/AppStore';
import { listenForSettingsUpdates } from './utils/settingsBroadcast';
import { trackPresence, isSupabaseConfigured, incrementStat, subscribeToStreamNookRegistry, subscribeToCosmeticsRegistry, subscribeToAtmospheresRegistry, refreshEntitlementRegistries } from './services/supabaseService';
import { primeClientConfig } from './services/clientConfig';
import { lastUpdateStatus, type BundleUpdateStatus } from './services/updateStatus';
import TitleBar from './components/TitleBar';
import DynamicIsland from './components/DynamicIsland';
import ChannelAboutReveal from './components/ChannelAboutReveal';
import ChatWidget from './components/ChatWidget';
import MainProviderChat from './components/MainProviderChat';
import { activeChatSlot, isGridVisible } from './stores/multiNookStore';
import { streamProvider } from './utils/streamProvider';
import { useFollowsStore, type ProviderStreamRow } from './stores/followsStore';
import type { ProviderFollow } from './types';
import { useFavoritesStore, type FavoriteStreamRow } from './stores/favoritesStore';
import type { ProviderId } from './types/providers';
import { ModLogsWidget } from './components/chat/ModLogsWidget';
import Home from './components/Home';
import { useCommandPaletteHotkey } from './hooks/useCommandPaletteHotkey';
import { usePlatformSessionCheck } from './hooks/usePlatformSessionCheck';
import { usePlatformAccountSync } from './hooks/usePlatformAccountSync';
import { useRewardGrantedToast } from './hooks/useRewardGrantedToast';
import { useNookmasAutoApply } from './themes/themeUnlocks';
import { useChatDockHold, useDockView } from './hooks/useChatDock';
import { chatKey, showDockedChat, useChatDockStore } from './stores/chatDockStore';
import GlobalChatSearchModal from './components/chat/GlobalChatSearchModal';
import {
  collectAppOpenSearchChannels,
  routeAppSearchHit,
} from './components/chat/globalSearchRouting';
import { registerGlobalChatSearchController } from './keybindings/globalChatSearchController';
import { getActiveBlendCompanions, requestSearchJump } from './stores/chatSearchJumpStore';
import type { ChatSearchHit } from './components/chat/ChatSearchBar';
import ChatDockPane from './components/chat/ChatDockPane';
import ChatFromPane from './components/chat/ChatFromPane';
import { useChatFrom } from './stores/chatFromStore';
import { useTitleBarAutoHide, useTitleBarAutoRevealed } from './hooks/useTitleBarAutoHide';
import { useVerticalLayout } from './hooks/useVerticalLayout';
import { aspectTitleBarReserve } from './utils/titleBarTuck';
import { useKeybindings } from './keybindings';
import { useCurrentStreamStats } from './utils/useCurrentStreamStats';
import { startSnippetSync } from './stores/snippetStore';
import PluginUiHost from './plugins-ui/PluginUiHost';
import PluginUpdatesChecker from './components/plugins/PluginUpdatesChecker';
import PluginUpdatesHost from './components/plugins/PluginUpdatesHost';
import PluginOverlayOutlet from './plugins-ui/PluginOverlayOutlet';
import { usemultiNookStore } from './stores/multiNookStore';
import { setChatCover, setMentionChatHidden } from './utils/chatCovers';
import { readStoredChatSize, writeStoredChatSize } from './utils/chatTriageHelpers';
import { isSoloAdapt, type PlaybackAdapt } from './utils/linkAdapt';
import LoadingWidget from './components/LoadingWidget';
import ToastManager from './components/ToastManager';
import DeviceLoginOverlay from './components/DeviceLoginOverlay';
import RecapStoryHost from './components/recap/RecapStoryHost';
import EntitlementUnlockNote from './components/EntitlementUnlockNote';
import AnnouncementsBanner from './components/AnnouncementsBanner';
import { Tooltip } from './components/ui/Tooltip';
import DropProgressController from './components/plugins/DropProgressController';
import EmoteSpotlight from './components/EmoteSpotlight';
import { NookCanvas } from './themes/nookmas/NookCanvas';
import { exitNookPeek } from './themes/nookmas/peek';
import { nookStage, NookStageShownContext, useNookStageShown } from './themes/nookmas/stage';
import BadgeSpotlightHost from './components/BadgeSpotlightHost';
import WhispersWidget from './components/WhispersWidget';
import { SongsPanelHost } from './components/songs/SongsPanelHost';
import { MyClipsPanelHost } from './components/clips/MyClipsPanelHost';
import PluginRuntimeBridge from './components/plugins/PluginRuntimeBridge';
import Sidebar from './components/Sidebar';
import TwitchOverlay from './components/TwitchOverlay';
import ErrorBoundary from './components/ErrorBoundary';
import InputContextMenuHost from './components/InputContextMenuHost';
import { listen } from '@tauri-apps/api/event';
import { useMentionPing } from './hooks/useMentionPing';
import { useAutomationStatus } from './hooks/useAutomationStatus';
import { useAutomationNotify } from './hooks/useAutomationNotify';
import { useTwitchSignInPrompt } from './hooks/useTwitchSignInPrompt';
import { applyModerateEvent } from './utils/applyModerateEvent';
import { handleSeventvEmoteSetUpdate, handleSeventvCosmeticUpdate, type EmoteSetUpdatePayload, type CosmeticUpdatePayload } from './services/seventvEventApi';
import { invoke } from '@tauri-apps/api/core';
import { getCurrentWindow, LogicalSize } from '@tauri-apps/api/window';
import { useThemeBoot } from './boot/useThemeBoot';
import { getLogicalInnerSize, clampToWorkArea } from './utils/windowSizing';
import {
  applyBadgeAnswer,
  openBadgeLink,
  resolveBadgeLink,
  splitBadgeKey,
  type BadgeLinkDeps,
} from './utils/badgeLinkOpen';
import BadgeDetailSlot, { makeCloseLinkSheet, type SelectedBadge } from './components/BadgeDetailSlot';
import { exitPlayerFullscreen } from './utils/windowFullscreen';
import { openInboundLink, startLinkDrain, type InboundLinkDeps } from './utils/inboundLinkOpen';
import { makeCloseAppLayers } from './utils/closeAppLayers';
import { noteLinkStamp, noticeWorkSettled, trackLinkPeek, watchBootActions } from './utils/noticeReport';
import { isTitlebarDragActive } from './utils/titleBarDrag';
import { getSelectedCompactViewPreset } from './constants/compactViewPresets';
import { compactChatSlot } from './utils/compactView';
import { afterBoot, type BootTier } from './utils/startupScheduler';
import { getAppVersion, primeClientIdentity } from './utils/appVersion';
import { OPEN_CHANGELOG_EVENT, requestChangelog, type OpenChangelogDetail } from './utils/changelogEvents';

import { Logger } from './utils/logger';
import { startPageHeartbeat } from './utils/pageHeartbeat';
import { startChatLatencyReporter } from './utils/chatLatency';
import { startGpuRecoveryWatch } from './utils/gpuRecovery';
import { features } from './features';
import { installDiscordPresenceFeed } from './stores/discordPresenceFeed';
import { ensureCacheFileServer } from './utils/cacheFileUrl';
import { overlayLoaders } from './utils/menuPrefetch';

// Heavy overlays load on first open instead of riding the boot bundle. Each
// always-mounted one is gated behind an "ever opened" latch in the component
// body; overlays App already mounts conditionally just gain a Suspense wrapper.
const VideoPlayer = lazy(() => import('./components/VideoPlayer'));
const SettingsDialog = lazy(overlayLoaders.settings);
const OwnProfilePreview = lazy(overlayLoaders.ownProfile);
const CommandPalette = lazy(overlayLoaders.commandPalette);
const MultiNookView = lazy(() =>
  import('./components/multi-nook/MultiNookView').then((m) => ({ default: m.MultiNookView })),
);
const MultiNookChatSwitcher = lazy(() => import('./components/multi-nook/MultiNookChatSwitcher'));
const SearchProfileModal = lazy(() =>
  import('./components/SearchProfileModal').then((m) => ({ default: m.SearchProfileModal })),
);
const DropsOverlay = lazy(overlayLoaders.drops);
const MarketplaceOverlay = lazy(overlayLoaders.marketplace);
const EmoteSetsOverlay = lazy(overlayLoaders.emoteSets);
const ChangelogOverlay = lazy(overlayLoaders.changelog);
const SetupWizard = lazy(() => import('./components/SetupWizard'));
const ClipModal = lazy(() => import('./components/ClipModal'));
const ClipEditor = lazy(() => import('./components/ClipEditor'));

// One-time migration flag for v4.9.1 webview features
// This key is set after the force re-login to ensure it only happens once
const WEBVIEW_RELOGIN_MIGRATION_KEY = 'streamnook-webview-relogin-v4.9.1';

// One-time migration flag for v2.2.0 - force re-login with full webview data clear
const V220_RELOGIN_MIGRATION_KEY = 'streamnook-relogin-v2.2.0';
// Backstop for the first-run wizard. settings.setup_complete is the source of
// truth, but it has been seen reverting to false between launches on Android, so
// completion is also recorded here where nothing else writes it.
const SETUP_COMPLETE_MARKER = 'streamnook-setup-complete';

// Default sizes for different placements (outside component to avoid recreating on each render)
const DEFAULT_CHAT_WIDTH = 402; // For 'right' placement
const DEFAULT_CHAT_HEIGHT = 200; // For 'bottom' placement
// Bumped to -v2 when the saved value switched from physical to logical pixels.
// A stale physical value replayed as a LogicalSize would reopen the app oversized.
const COMPACT_SAVED_SIZE_KEY = 'streamnook-compact-saved-size-v2';

/** Window geometry captured on the way into Compact View. `maximized` is the
 *  state the window was in, not a size: restoring a maximized window by pixel
 *  size gives a floating window with maximized dimensions, not a maximized one. */
type CompactSavedSize = { width: number; height: number; maximized?: boolean };

/** Put the window back the way Compact View found it. Callers set the
 *  self-resize guard first; this only touches geometry. */
async function restoreFromCompact(
  win: ReturnType<typeof getCurrentWindow>,
  saved: CompactSavedSize,
): Promise<void> {
  if (saved.maximized) {
    await win.maximize();
    return;
  }
  const restored = await clampToWorkArea(saved.width, saved.height);
  await win.setSize(new LogicalSize(restored.width, restored.height));
}

/**
 * The aspect ratio the video box should hold, and the chrome that sits OUTSIDE
 * it, in CSS pixels. Chat is not included: each caller adds it on the axis it
 * occupies, because they want it in different shapes.
 *
 * Shared by the aspect-ratio settle effect, the resize listener, and the
 * constraint handed to the native sizing hook, which have to agree to the pixel
 * or the window converges on a size none of them asked for. (The chat-placement
 * effect keeps its own copy: it counts the separator for 'left' too, which is a
 * real difference rather than drift.)
 */
const measureAspectChrome = (
  chatPlacement: string,
  isMultiNookActive: boolean,
  multiNookCount: number,
): { targetAspectRatio: number; uiWidthOffset: number; uiHeightOffset: number } => {
  let targetAspectRatio = 16.0 / 9.0;

  // Dynamically measure sidebar
  let uiWidthOffset = 64;
  const sidebarEl = document.querySelector('.border-r.border-borderSubtle.flex-shrink-0');
  if (sidebarEl) {
    uiWidthOffset = sidebarEl.getBoundingClientRect().width;
  }
  let uiHeightOffset = 0;

  // Account for the chat resize separator
  if (chatPlacement === 'right') uiWidthOffset += 4;
  if (chatPlacement === 'bottom') uiHeightOffset += 4;

  if (isMultiNookActive) {
    const len = multiNookCount;
    uiWidthOffset += 16; // 8px padding on L/R
    uiHeightOffset += 16; // 8px padding on T/B

    if (len === 2) { targetAspectRatio = 16.0 / 18.0; uiHeightOffset += 8; }
    else if (len >= 3 && len <= 4) { targetAspectRatio = 16.0 / 9.0; uiWidthOffset += 8; uiHeightOffset += 8; }
    else if (len >= 5 && len <= 6) { targetAspectRatio = 48.0 / 18.0; uiWidthOffset += 16; uiHeightOffset += 8; }
    else if (len >= 7 && len <= 9) { targetAspectRatio = 16.0 / 9.0; uiWidthOffset += 16; uiHeightOffset += 16; }
    else if (len >= 10 && len <= 12) { targetAspectRatio = 64.0 / 27.0; uiWidthOffset += 24; uiHeightOffset += 16; }
    else if (len >= 13 && len <= 16) { targetAspectRatio = 16.0 / 9.0; uiWidthOffset += 24; uiHeightOffset += 24; }
    else if (len >= 17 && len <= 20) { targetAspectRatio = 80.0 / 36.0; uiWidthOffset += 32; uiHeightOffset += 24; }
    else if (len > 20) { targetAspectRatio = 80.0 / 36.0; uiWidthOffset += 32; uiHeightOffset += 32; }
  }

  return { targetAspectRatio, uiWidthOffset, uiHeightOffset };
};

function App() {
  useCommandPaletteHotkey();
  useKeybindings();
  // Viewer count is written once when playback starts and never updated after,
  // so without this it shows whatever it was the instant the stream opened, for
  // as long as you watch.
  useCurrentStreamStats();
  // Main window only: popouts learn from the `platform-account-changed` broadcast
  // rather than each running a check of their own.
  usePlatformSessionCheck();
  usePlatformAccountSync();
  // Main window only: one listener, or each new reward is announced twice.
  useRewardGrantedToast();
  // Main window only: one-time December 2026 switch to ASCII Eve with "Switch back".
  useNookmasAutoApply();
  // The chat dock: loads the docked chats from Rust and keeps them joined.
  useChatDockHold();
  // Plays the mention sound when Rust says a live message mentioned you.
  useMentionPing();
  // Automations: the status every chat dot reads, and the toasts and sounds of
  // the Notify actions this window wins.
  useAutomationStatus();
  useAutomationNotify();
  // Main window only: asks you to sign in to Twitch again, until you do, when
  // Rust signed you out itself (one prompt per app, not per window).
  useTwitchSignInPrompt();
  // A YouTube account can own several channels, and a brand channel has its OWN
  // subscriptions. When Rust notices the active one changed (at launch, or after
  // the user switched channel inside an in-app YouTube window), the imported follow
  // list belongs to the channel that is no longer active. Main window only: this
  // writes settings, so exactly one window must do it.
  useEffect(() => {
    let unlisten: (() => void) | undefined;
    let disposed = false;
    void listen('youtube-identity-changed', () => {
      void useFollowsStore
        .getState()
        .syncYouTube()
        .then(({ imported }) =>
          Logger.info(`[youtube] channel changed; re-imported ${imported} subscription(s)`),
        )
        .catch((e) => Logger.warn('[youtube] re-import after a channel change failed:', e));
    }).then((fn) => {
      if (disposed) fn();
      else unlisten = fn;
    });
    return () => {
      disposed = true;
      unlisten?.();
    };
  }, []);
  // First-paint signal for the hidden-until-ready main window. The Rust
  // command lands with the visibility-gate change; until then the invoke
  // rejects and the catch keeps this a no-op. Runs on every App mount so the
  // runtime-recreated main window flows through the same reveal path.
  useEffect(() => {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      void invoke('reveal_main_window').catch(() => {});
    }));
  }, []);
  useEffect(() => {
    // In-app follows for platforms with no followed-channels API of their own.
    // The backend poller owns liveness and pushes `provider-live-update`; the
    // initial pull just paints whatever it already knows so the sidebar isn't
    // empty for the first poll interval after launch.
    const follows = useFollowsStore.getState();
    void follows.hydrate();
    void follows.refreshLive();
    let unlistenLive: (() => void) | undefined;
    let unlistenFavorites: (() => void) | undefined;
    let unlistenOffline: (() => void) | undefined;
    let cancelled = false;
    // The stream we are WATCHING ended, reported the moment the backend learns
    // it rather than on the liveness poll's schedule. That poll needs two 60s
    // cycles to agree, and never gets there at all if the check itself is
    // erroring — so without this the player just froze on its last frame.
    void listen<{ provider: ProviderId; channel: string }>(
      'provider-stream-offline',
      (event) => {
        const watching = useAppStore.getState().currentStream;
        if (!watching) return;
        const sameChannel =
          (watching.user_login || '').toLowerCase() ===
          (event.payload.channel || '').toLowerCase();
        if (streamProvider(watching) !== event.payload.provider || !sameChannel) return;
        void useAppStore.getState().handleStreamOffline();
      },
    ).then((u) => {
      if (cancelled) u();
      else unlistenOffline = u;
    });
    void listen<{ provider: ProviderId; streams: ProviderStreamRow[] }>(
      'provider-live-update',
      (event) => {
        useFollowsStore
          .getState()
          .setProviderLive(event.payload.provider, event.payload.streams ?? []);
      },
    ).then((u) => {
      if (cancelled) u();
      else unlistenLive = u;
    });
    // Rust re-read the Kick follow list (a follow made on kick.com).
    let unlistenFollows: (() => void) | undefined;
    void listen<{ follows: ProviderFollow[] }>('provider-follows-changed', (event) => {
      useFollowsStore.setState({ follows: event.payload.follows ?? [] });
    }).then((u) => {
      if (cancelled) u();
      else unlistenFollows = u;
    });

    // The same arrangement for FAVORITES, which are a separate watchlist: a
    // favorite need not be followed anywhere, so neither the Twitch follow
    // poller nor the provider one above can see it. The event carries the whole
    // snapshot across every platform, so the store replaces its map wholesale.
    void useFavoritesStore.getState().hydrate();
    void listen<{ source: string; streams: FavoriteStreamRow[] }>(
      'favorites-live-update',
      (event) => {
        useFavoritesStore.getState().setLive(event.payload.streams ?? []);
      },
    ).then((u) => {
      if (cancelled) u();
      else unlistenFavorites = u;
    });

    return () => {
      cancelled = true;
      unlistenOffline?.();
      unlistenLive?.();
      unlistenFollows?.();
      unlistenFavorites?.();
    };
  }, []);
  // Snippets live in settings; load them and follow saves from other windows.
  useEffect(() => {
    startSnippetSync();
  }, []);
  useEffect(() => {
    // One-shot drops-token validation: the device-code token cannot be
    // refreshed, and is_drops_authenticated only checks that a token file
    // exists — so a revoked/expired token showed "connected" while earning
    // nothing. validate_drops_token clears stored tokens ONLY on a real 401
    // (a transport error rejects and changes nothing), so being offline at
    // boot is safe. Fire and forget, staggered off the boot path.
    return afterBoot(2000, () => {
      invoke('validate_drops_token').catch(() => {});
    });
  }, []);
  // Actions are stable for the store's lifetime, so read them without
  // subscribing. State goes through a shallow-compared selector. Previously this
  // was a bare `useAppStore()`, i.e. a subscription to the ENTIRE store — so
  // every toast, every mod-log entry (which fires on the IRC hot path) and every
  // 30s drops poll re-rendered the root and the whole tree under it.
  const { loadSettings, checkAuthStatus, addToast, setShowBadgesOverlay, setShowWhispersOverlay, updateSettings, loadActiveDropsCache, setProfileModalUser, openSettings } = useAppStore.getState();
  const { chatPlacement: storedChatPlacement, isLoading, isBooting, streamUrl, currentMediaType, showBadgesOverlay, badgesOverlayInitialPaintId, badgesOverlayInitialBadgeId, badgesOverlayInitialStreamNook, badgesOverlayInitialTarget, showWhispersOverlay, settings, isTheaterMode, isHomeActive, profileModalUser } = useAppStore(
    useShallow((s) => ({
      chatPlacement: s.chatPlacement,
      isLoading: s.isLoading,
      isBooting: s.isBooting,
      streamUrl: s.streamUrl,
      currentMediaType: s.currentMediaType,
      showBadgesOverlay: s.showBadgesOverlay,
      badgesOverlayInitialPaintId: s.badgesOverlayInitialPaintId,
      badgesOverlayInitialBadgeId: s.badgesOverlayInitialBadgeId,
      badgesOverlayInitialStreamNook: s.badgesOverlayInitialStreamNook,
      badgesOverlayInitialTarget: s.badgesOverlayInitialTarget,
      showWhispersOverlay: s.showWhispersOverlay,
      settings: s.settings,
      isTheaterMode: s.isTheaterMode,
      isHomeActive: s.isHomeActive,
      profileModalUser: s.profileModalUser,
    })),
  );
  // Channels owned by StreamNook MultiChat popouts. When the currently-watched
  // channel is in here, the in-app chat panel collapses so the popout becomes
  // the sole chat surface — no duplicate chat across windows.
  const channelsInPopouts = useAppStore((s) => s.channelsInPopouts);
  const currentStream = useAppStore((s) => s.currentStream);
  const activeChatChannelInPopout = !!(
    currentStream?.user_login &&
    channelsInPopouts.has(currentStream.user_login.toLowerCase())
  );

  // Mobile portrait cannot use a side-docked chat: the stream view is a flex row,
  // so a docked panel squeezes the video to nothing. Rather than fork the layout,
  // force the placement the column path already handles ('bottom') and let
  // mobile.css size the two bands. Landscape is close enough to a narrow desktop
  // window that the stored preference still works there.
  const [isPortraitNow, setIsPortraitNow] = useState(() => IS_MOBILE && isPortrait());
  useEffect(() => {
    if (!IS_MOBILE) return;
    return onOrientationChange(() => setIsPortraitNow(isPortrait()));
  }, []);
  // Vertical screens (Settings > Chat > Chat Placement), the desktop take on
  // the same idea: while the window is taller than it is wide, the player runs
  // the full width at 16:9 and chat fills everything under it (globals.css
  // [data-sn-vertical]). See useVerticalLayout for when it is on.
  const isVerticalLayout = useVerticalLayout();
  const chatPlacement = (IS_MOBILE && isPortraitNow) || isVerticalLayout ? 'bottom' : storedChatPlacement;

  const [chatSize, setChatSize] = useState(() =>
    readStoredChatSize(chatPlacement, chatPlacement === 'bottom' ? DEFAULT_CHAT_HEIGHT : DEFAULT_CHAT_WIDTH),
  );
  const [fsDragWidth, setFsDragWidth] = useState<number | null>(null);
  const [isResizingFsChat, setIsResizingFsChat] = useState(false);
  const fsDragWidthRef = useRef<number | null>(null);
  const [modLogsSize, setModLogsSize] = useState(300); // Default Mod Logs size
  // Chat "reveal on hover" (auto-hide). Only the side docks (left/right) support
  // it: the chat tucks to a thin edge handle and slides out on hover, with the
  // player flexing to make room (no window resize, the reveal lives inside the
  // existing video area).
  const chatAutoHide = settings.chat_auto_hide ?? false;
  const isSideChat = chatPlacement === 'right' || chatPlacement === 'left';
  const autoHideActive = chatAutoHide && isSideChat;
  const isMultiNookActive = usemultiNookStore((s) => s.isMultiNookActive);
  const homeVisible = isHomeActive || (!streamUrl && !isLoading && !isMultiNookActive);
  const nookStageActive = nookStage({
    themeId: settings.theme ?? '',
    customThemes: settings.custom_themes,
    isMobile: IS_MOBILE,
    isBooting,
    homeVisible,
    streamUrl,
    isLoading,
    isMultiNookActive,
  });
  const { shown: nookStageShown, onExitComplete: onHomeExitComplete, peekMode: nookPeekMode } = useNookStageShown(
    nookStageActive,
    homeVisible,
  );
  // Sliced gives every tile its own chat under it, so the shared panel steps
  // aside; it is back while one tile fills the space, which has no slice chat.
  const nookSlicesHaveChat = usemultiNookStore(
    (s) => s.slots.some(isGridVisible) && !s.slots.some((x) => x.id === s.maximizedSlotId && isGridVisible(x)),
  ) && settings.multi_nook_layout?.mode === 'sliced';
  const userChatHidden = usemultiNookStore((s) => s.isChatHidden);
  const isChatHidden = userChatHidden || nookSlicesHaveChat;
  // Entering or leaving Sliced moves the panel in one step, in the frame the
  // tiles start to move: a spring here resized the stage on every frame of
  // their glide, so they chased a moving target. The Hide chat button keeps
  // its spring. Held until the next change, so a re-render mid-way does not
  // bring the spring back.
  const [panelSnap, setPanelSnap] = useState(false);
  const [panelSeen, setPanelSeen] = useState({ sliced: nookSlicesHaveChat, user: userChatHidden });
  if (panelSeen.sliced !== nookSlicesHaveChat || panelSeen.user !== userChatHidden) {
    setPanelSnap(panelSeen.sliced !== nookSlicesHaveChat);
    setPanelSeen({ sliced: nookSlicesHaveChat, user: userChatHidden });
  }
  // Whether the chat panel is on screen at all: a placement other than Hidden,
  // something with chat (live, offline chat, a replay with a channel, or a
  // MultiNook grid), and not owned by a MultiChat popout. A channel open in a
  // popout makes the popout its only chat surface, so the in-app panel
  // collapses (no duplicate chat across windows). 'video' and 'clip' carry chat
  // REPLAY; both are guarded on user_login, which playMedia only sets when
  // there is a channel to replay, so a clip with no surviving source VOD gets
  // no empty panel.
  const chatPanelShown =
    chatPlacement !== 'hidden' &&
    (currentMediaType === 'live' ||
      currentMediaType === 'offline_chat' ||
      ((currentMediaType === 'video' || currentMediaType === 'clip') && !!currentStream?.user_login) ||
      isMultiNookActive) &&
    !activeChatChannelInPopout;
  // Full-screen chat: the player's full screen opens as video only, and the
  // chat button (or C) brings the docked chat panel up over it as a
  // translucent fixed column (globals.css .chat-fullscreen-overlay). Same DOM
  // node, no remount, no second WebView. While it is down the panel stays
  // mounted in its usual place under the video, so it comes up instantly.
  const isPlayerFullscreen = useAppStore((s) => s.isPlayerFullscreen);
  const playerOverlayVisible = useAppStore((s) => s.playerOverlayVisible);
  const fsChatOpen = useAppStore((s) => s.fsChatOpen);
  const fsChat = settings.fullscreen_chat;
  const fsChatAvailable = isPlayerFullscreen && chatPanelShown && !(isMultiNookActive && isChatHidden);
  const fsOverlayActive = fsChatAvailable && fsChatOpen;
  const fsChatSide: 'left' | 'right' =
    fsChat?.side && fsChat.side !== 'auto' ? fsChat.side : chatPlacement === 'left' ? 'left' : 'right';
  const defaultFsChatWidth = Math.max(
    240,
    Math.min(640, readStoredChatSize('right', DEFAULT_CHAT_WIDTH)),
  );
  const fsChatWidth = Math.max(240, Math.min(640, fsDragWidth ?? fsChat?.width ?? defaultFsChatWidth));
  const fsChatPush = fsOverlayActive && (fsChat?.push_video ?? false);
  // Auto-hide keeps the column up while the pointer is on it or anything in
  // it has focus (typing a message), and otherwise fades it with the player
  // controls.
  const [fsChatHovered, setFsChatHovered] = useState(false);
  const [fsChatFocused, setFsChatFocused] = useState(false);
  const fsChatHidden =
    fsOverlayActive && (fsChat?.auto_hide ?? false) && !playerOverlayVisible && !fsChatHovered && !fsChatFocused;
  // Put away, the column forgets the pointer and focus it had, so the next
  // time it comes up auto-hide starts fresh. Reset during render (the
  // StrictMode-safe way, like the latches below), not in an effect.
  const [fsWasActive, setFsWasActive] = useState(fsOverlayActive);
  if (fsWasActive !== fsOverlayActive) {
    setFsWasActive(fsOverlayActive);
    if (!fsOverlayActive) {
      setFsChatHovered(false);
      setFsChatFocused(false);
    }
  }
  // Page-level marks: data-player-fullscreen lifts the menus chat opens over
  // the video, data-fs-chat-available shows the chat button, and
  // data-fs-chat-push shifts the fullscreen video aside so chat sits beside it.
  useEffect(() => {
    const root = document.documentElement;
    root.toggleAttribute('data-player-fullscreen', isPlayerFullscreen);
    root.toggleAttribute('data-fs-chat-available', fsChatAvailable);
    if (fsChatPush && !fsChatHidden) {
      root.setAttribute('data-fs-chat-push', fsChatSide);
      root.style.setProperty('--fs-chat-width', `${fsChatWidth}px`);
    } else {
      root.removeAttribute('data-fs-chat-push');
      root.style.removeProperty('--fs-chat-width');
    }
    return () => {
      root.removeAttribute('data-fs-chat-push');
      root.style.removeProperty('--fs-chat-width');
    };
  }, [isPlayerFullscreen, fsChatAvailable, fsChatPush, fsChatHidden, fsChatSide, fsChatWidth]);
  // The column ends just above the player's control bar (--fs-chat-bottom),
  // so the bar keeps its full width and its buttons, the chat button among
  // them, never move when chat comes up or goes away. Measured, because the
  // bar's height differs between the solo player and a MultiNook tile;
  // offsetHeight ignores the slide Plyr hides the bar with. Re-attached on a
  // stream switch, which builds a new bar.
  useEffect(() => {
    if (!fsOverlayActive) return;
    const root = document.documentElement;
    let observer: ResizeObserver | null = null;
    let timer = 0;
    const attach = (tries: number) => {
      const bar = document.querySelector<HTMLElement>('.plyr--fullscreen-fallback .plyr__controls');
      if (!bar) {
        if (tries > 0) timer = window.setTimeout(() => attach(tries - 1), 200);
        return;
      }
      const write = () => root.style.setProperty('--fs-chat-bottom', `${bar.offsetHeight}px`);
      write();
      observer = new ResizeObserver(write);
      observer.observe(bar);
    };
    attach(25);
    return () => {
      window.clearTimeout(timer);
      observer?.disconnect();
      root.style.removeProperty('--fs-chat-bottom');
    };
  }, [fsOverlayActive, streamUrl]);
  // What lifts a chat panel node into the column. Shared by the docked panel
  // and the hover-reveal panel, so chat comes up the same way from either.
  const fsPanelLift = fsOverlayActive
    ? {
        'data-fs-hidden': fsChatHidden ? 'true' : undefined,
        'data-fs-push': fsChatPush ? 'true' : undefined,
        onMouseEnter: () => setFsChatHovered(true),
        onMouseLeave: () => setFsChatHovered(false),
        onFocusCapture: () => setFsChatFocused(true),
        onBlurCapture: (e: React.FocusEvent<HTMLDivElement>) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFsChatFocused(false);
        },
      }
    : {};
  const fsPanelClass = fsOverlayActive ? `chat-fullscreen-overlay chat-fullscreen-overlay--${fsChatSide}` : '';
  const fsPanelVars = fsOverlayActive
    ? ({
        '--fs-chat-width': `${fsChatWidth}px`,
        '--fs-chat-opacity': `${Math.max(0, Math.min(100, fsChat?.opacity ?? 55))}%`,
      } as React.CSSProperties)
    : undefined;
  const [chatRevealed, setChatRevealed] = useState(false);
  const [globalSearchOpen, setGlobalSearchOpen] = useState(false);
  const globalSearchOpenRef = useRef(false);
  useEffect(() => {
    globalSearchOpenRef.current = globalSearchOpen;
  }, [globalSearchOpen]);
  useEffect(() => {
    if (IS_MOBILE) return;
    return registerGlobalChatSearchController({
      open: () => setGlobalSearchOpen(true),
      close: () => setGlobalSearchOpen(false),
      isOpen: () => globalSearchOpenRef.current,
    });
  }, []);
  const chatRevealTimer = useRef<number | null>(null);
  // The one link drain. The `[]` effect near the top of the effects below owns
  // it; the `[isBooting]` effect asks it to take once boot ends.
  const drainRef = useRef<{ drain: () => void; stop: () => void } | null>(null);
  const revealChat = () => {
    if (chatRevealTimer.current) { window.clearTimeout(chatRevealTimer.current); chatRevealTimer.current = null; }
    setChatRevealed(true);
  };
  const hideChatSoon = () => {
    if (chatRevealTimer.current) window.clearTimeout(chatRevealTimer.current);
    chatRevealTimer.current = window.setTimeout(() => setChatRevealed(false), 150);
  };
  // A collapsed hover-reveal column is not in front of the viewer (the pinned
  // mentions' `chatSurfaceShown` rule).
  useEffect(() => {
    const collapsed = autoHideActive && !chatRevealed;
    setChatCover('hover-reveal', collapsed);
    setMentionChatHidden('hover-reveal', collapsed);
    return () => {
      setChatCover('hover-reveal', false);
      setMentionChatHidden('hover-reveal', false);
    };
  }, [autoHideActive, chatRevealed]);
  useEffect(() => {
    setMentionChatHidden('fs-chat-hidden', fsChatHidden);
    return () => setMentionChatHidden('fs-chat-hidden', false);
  }, [fsChatHidden]);
  useEffect(() => {
    setMentionChatHidden('nook-slices-have-chat', isMultiNookActive && nookSlicesHaveChat);
    return () => setMentionChatHidden('nook-slices-have-chat', false);
  }, [isMultiNookActive, nookSlicesHaveChat]);
  // Collapse + drop any pending timer whenever auto-hide stops applying.
  useEffect(() => {
    if (!autoHideActive) setChatRevealed(false);
    return () => { if (chatRevealTimer.current) window.clearTimeout(chatRevealTimer.current); };
  }, [autoHideActive]);
  // Stream-only full screen or "Title bar auto-hide": nothing reserves the
  // title bar's row, so the stream area runs to the top edge.
  const titleBarAutoHides = useTitleBarAutoHide();
  const titleBarAutoRevealed = useTitleBarAutoRevealed();
  // What the aspect-ratio lock counts for the title bar. Keyed to the setting,
  // not the live layout (see aspectTitleBarReserve).
  const aspectBarReserve = aspectTitleBarReserve(settings.video_player?.hide_title_bar_while_watching === true);
  // Which tile the grid's chat pane is showing. Only read to decide WHICH chat
  // surface renders; ChatWidget still synthesizes the Twitch case itself.
  const multiNookSlots = usemultiNookStore((s) => s.slots);
  const activeChatChannelId = usemultiNookStore((s) => s.activeChatChannelId);
  const slots = usemultiNookStore((s) => s.slots);
  const visibleSlotsLength = slots.filter(isGridVisible).length;
  const [isResizing, setIsResizing] = useState(false);
  const [isResizingModLogs, setIsResizingModLogs] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const [selectedBadge, setSelectedBadge] = useState<SelectedBadge>(null);
  // Numbers every badge link lookup (a link's first read and each Try again), so an older lookup's
  // answer can never land on a newer placeholder.
  const badgeReadRef = useRef(0);
  const badgeLinkDeps = useMemo<BadgeLinkDeps>(
    () => ({
      isPlayerFullscreen: () => useAppStore.getState().isPlayerFullscreen,
      exitPlayerFullscreen,
      // Badges opens on the Twitch tab behind the detail, so Back lands on that list.
      showBadgeLink: (key) => {
        const { setId, version } = splitBadgeKey(key);
        useAppStore.getState().openTwitchBadge(setId, version);
        badgeReadRef.current += 1;
        const read = badgeReadRef.current;
        setSelectedBadge({ kind: 'link', key, state: 'loading', read });
        return read;
      },
      answerBadgeLink: (key, read, next) =>
        setSelectedBadge((cur) => applyBadgeAnswer(cur, key, read, next)),
    }),
    [setSelectedBadge],
  );
  // Try again on a failed placeholder: a new read number, the placeholder back to loading, one more lookup.
  const selectedBadgeRef = useRef(selectedBadge);
  useEffect(() => {
    selectedBadgeRef.current = selectedBadge;
  }, [selectedBadge]);
  const retryBadgeLink = useCallback(
    (key: string) => {
      const cur = selectedBadgeRef.current;
      if (cur?.kind !== 'link' || cur.key !== key || cur.state !== 'failed') return;
      badgeReadRef.current += 1;
      const read = badgeReadRef.current;
      setSelectedBadge({ kind: 'link', key, state: 'loading', read, retry: true });
      resolveBadgeLink(key, (next) => badgeLinkDeps.answerBadgeLink(key, read, next));
    },
    [badgeLinkDeps, setSelectedBadge],
  );
  // What a link to another screen closes first: the detail or its placeholder, the Badges list behind
  // it and a badge spotlight card.
  const closeLinkSheet = useMemo(
    () => makeCloseLinkSheet({ setSelectedBadge, setShowBadgesOverlay }),
    [setSelectedBadge, setShowBadgesOverlay],
  );
  
  // Persist savedWindowSize to localStorage so it survives app restarts. The
  // optional `maximized` flag is additive, so a stored value written before it
  // existed still parses (missing = it wasn't maximized) and needs no key bump.
  const [savedWindowSize, setSavedWindowSize] = useState<CompactSavedSize | null>(() => {
    try {
      const stored = localStorage.getItem(COMPACT_SAVED_SIZE_KEY);
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });
  
  const [showChangelog, setShowChangelog] = useState(false);
  const [changelogVersion, setChangelogVersion] = useState<string | null>(null);
  // Only the automatic post-update open records last_seen_version on close.
  // Every other open (Settings, the command palette, the update notification,
  // the dev simulated update) may be showing a version that is not installed,
  // and recording that would re-open the popup on every launch.
  const changelogRecordsSeenRef = useRef(false);
  const [showSetupWizard, setShowSetupWizard] = useState(false);

  // Narrow gate subscriptions for the lazy overlays below — never the whole store.
  const isSettingsOpen = useAppStore((s) => s.isSettingsOpen);
  const isProfileViewerOpen = useAppStore((s) => !!s.profileViewerUserId);
  const showDropsOverlay = useAppStore((s) => s.showDropsOverlay);
  const showMarketplaceOverlay = useAppStore((s) => s.showMarketplaceOverlay);
  const showEmoteSetsOverlay = useAppStore((s) => s.showEmoteSetsOverlay);
  const isCommandPaletteOpen = useAppStore((s) => s.isCommandPaletteOpen);
  const isClipModalOpen = useAppStore((s) => s.clipModal !== null);
  const isClipEditorOpen = useClipSessionStore((s) => s.state.view !== null);
  // The clip editor's session lives in Rust; this window mirrors it (only main draws it).
  useEffect(() => {
    if (isMainWindow()) void initClipSession();
  }, []);

  // "Ever opened" latches: each always-mounted overlay owns its open/close
  // animation, so once its gate first opens it stays mounted. Setting state
  // during render is the StrictMode-safe way to latch without an effect.
  const [settingsEverOpened, setSettingsEverOpened] = useState(false);
  if (isSettingsOpen && !settingsEverOpened) setSettingsEverOpened(true);
  const [profileViewerEverOpened, setProfileViewerEverOpened] = useState(false);
  if (isProfileViewerOpen && !profileViewerEverOpened) setProfileViewerEverOpened(true);
  const [dropsEverOpened, setDropsEverOpened] = useState(false);
  if (showDropsOverlay && !dropsEverOpened) setDropsEverOpened(true);
  const [marketplaceEverOpened, setMarketplaceEverOpened] = useState(false);
  if (showMarketplaceOverlay && !marketplaceEverOpened) setMarketplaceEverOpened(true);
  const [emoteSetsEverOpened, setEmoteSetsEverOpened] = useState(false);
  if (showEmoteSetsOverlay && !emoteSetsEverOpened) setEmoteSetsEverOpened(true);
  const [commandPaletteEverOpened, setCommandPaletteEverOpened] = useState(false);
  if (isCommandPaletteOpen && !commandPaletteEverOpened) setCommandPaletteEverOpened(true);
  const [clipModalEverOpened, setClipModalEverOpened] = useState(false);
  if (isClipModalOpen && !clipModalEverOpened) setClipModalEverOpened(true);
  const [clipEditorEverOpened, setClipEditorEverOpened] = useState(false);
  if (isClipEditorOpen && !clipEditorEverOpened) setClipEditorEverOpened(true);
  const [setupWizardEverOpened, setSetupWizardEverOpened] = useState(false);
  if (showSetupWizard && !setupWizardEverOpened) setSetupWizardEverOpened(true);

  // Track previous placement and chat size to detect changes
  const prevChatPlacementRef = useRef(chatPlacement);
  const prevChatSizeRef = useRef(chatSize);
  // Whether the last placement the handler saw came from Vertical screens.
  const prevVerticalRef = useRef(isVerticalLayout);
  // Read by the aspect-ratio lock's resize listener, which is set up once.
  const isVerticalLayoutRef = useRef(isVerticalLayout);

  // Refs for aspect ratio lock to avoid stale closures
  const aspectRatioLockEnabledRef = useRef(false);
  const aspectBarReserveRef = useRef(aspectBarReserve);
  const chatSizeRef = useRef(chatSize);
  const chatPlacementRef = useRef(chatPlacement);
  const isTheaterModeRef = useRef(false);
  const streamUrlRef = useRef<string | null>(null);
  const isMultiNookActiveRef = useRef(false);
  const multiNookSlotsLengthRef = useRef(0);
  const isAdjustingRef = useRef(false);
  // True only while a chat-placement change is actively resizing the window.
  // The aspect-ratio settle effect and the resize listener both bail when this
  // is set, so the placement handler's video-preserving resize is the sole
  // authority during the transition instead of racing two other resizers that
  // use a non-preserving formula and collapse the window toward its minimum.
  const placementResizeInProgressRef = useRef(false);
  // Deadline after our own setSize during which the resize listener stands down.
  // A resize we performed must never be read back as user input: the aspect formula's
  // constant offsets (title bar, gaps) don't scale, so a clamped or rounded write can
  // disagree with the formula by a pixel or two and ping-pong. This also closes the
  // gap in placementResizeInProgressRef, which is cleared in a finally block before
  // the resize event it caused has been delivered.
  const selfResizeUntilRef = useRef(0);
  // True when the OS itself is constraining the drag (Windows: the WM_SIZING
  // hook in services/window_aspect.rs). The debounced correction below then
  // stands down: two authorities resizing the same window is what made a
  // locked drag jerk and snap back, because the correction lands a setSize
  // inside the OS sizing loop and corrupts its cached rect. Set from what the
  // invoke actually reports, so a platform without the hook - or a hook that
  // failed to attach - keeps the correction rather than losing the lock.
  const nativeAspectLockRef = useRef(false);
  // When the current channel's chat is owned by a MultiChat popout, main's
  // chat panel JSX is gone — the video player container expands to fill the
  // freed width, but stays 16:9 so the user sees side black bars. The
  // aspect-ratio resize handler needs to know about this and treat chat as
  // hidden for that calculation so the window shrinks to remove the bars.
  const activeChatChannelInPopoutRef = useRef(false);

  // Handle placement changes - preserve video dimensions when moving chat around
  useEffect(() => {
    const handlePlacementChange = async () => {
      // Read before the early return, so a flip that leaves the placement as
      // it was (chat already at the bottom) is not counted against the next
      // real change.
      const verticalFlip = prevVerticalRef.current !== isVerticalLayout;
      prevVerticalRef.current = isVerticalLayout;
      if (prevChatPlacementRef.current === chatPlacement) return;

      const oldPlacement = prevChatPlacementRef.current;
      const oldChatSize = prevChatSizeRef.current;

      Logger.debug('[ChatSize] Placement changed from', oldPlacement, 'to', chatPlacement);

      // Restore the user's saved size for the new placement instead of resetting.
      const newSize = readStoredChatSize(
        chatPlacement,
        chatPlacement === 'bottom' ? DEFAULT_CHAT_HEIGHT : DEFAULT_CHAT_WIDTH,
      );
      Logger.debug('[ChatSize] Setting chat size to', newSize);
      setChatSize(newSize);

      // Vertical screens moved chat because the window changed shape. Resizing
      // the window to keep the video's size would change that shape again (and
      // could flip the layout straight back), so the window stays as it is.
      // Auto-hide reveals into the existing video area, so a placement change must
      // NOT resize the window (the chat takes no docked space until you hover it).
      if (autoHideActive || verticalFlip) {
        prevChatPlacementRef.current = chatPlacement;
        prevChatSizeRef.current = newSize;
        return;
      }
      chatSizeRef.current = newSize;

      // Only resize window if aspect ratio lock is enabled and stream is playing
      // IMPORTANT: Use the reactive isTheaterMode value, not the ref, to avoid stale state
      // when entering/exiting theater mode (where chat placement changes simultaneously)
      const lockEnabled = aspectRatioLockEnabledRef.current;
      const currentStreamUrl = streamUrlRef.current;
      const currentIsMultiNookActive = isMultiNookActiveRef.current;

      // Skip while compact is active AND on the transition out of it. Leaving
      // Compact View flips isTheaterMode and chatPlacement in one store update,
      // so this handler and the compact effect would both resize the window and
      // race; whichever landed last won, which is how a maximized window came
      // back un-maximized. The compact effect owns geometry in both directions.
      // isTheaterModeRef still holds the pre-toggle value here (a later effect
      // syncs it), so a truthy ref with isTheaterMode false means "just exited".
      if (isTheaterMode || isTheaterModeRef.current) {
        Logger.debug('[ChatSize] Skipping resize - compact view owns this transition');
        prevChatPlacementRef.current = chatPlacement;
        prevChatSizeRef.current = newSize;
        return;
      }

      if (lockEnabled && (currentStreamUrl || currentIsMultiNookActive)) {
        // Claim the resize lock for this whole transition so the aspect-ratio
        // settle effect and the window resize listener stand down instead of
        // firing their own non-preserving resize and fighting this one.
        placementResizeInProgressRef.current = true;
        try {
          const window = getCurrentWindow();

          // Don't adjust if window is maximized
          const isMaximized = await window.isMaximized();
          if (isMaximized) {
            Logger.debug('[ChatSize] Window is maximized, skipping resize');
            prevChatPlacementRef.current = chatPlacement;
            prevChatSizeRef.current = newSize;
            return;
          }

          // Same for OS fullscreen — resizing there fights the fullscreen rect.
          const isFullscreen = await window.isFullscreen();
          if (isFullscreen) {
            Logger.debug('[ChatSize] Window is fullscreen, skipping resize');
            prevChatPlacementRef.current = chatPlacement;
            prevChatSizeRef.current = newSize;
            return;
          }

          // Logical pixels: the offsets below are all CSS pixels, so the window size
          // has to be converted out of physical device pixels before mixing them.
          const size = await getLogicalInnerSize(window);
          const titleBarHeight = aspectBarReserveRef.current;

          Logger.debug('[ChatSize] Calculating window size to preserve video dimensions');
          Logger.debug('[ChatSize] Old layout:', oldPlacement, 'with chat size', oldChatSize);
          Logger.debug('[ChatSize] New layout:', chatPlacement, 'with chat size', newSize);

          let targetAspectRatio = 16.0 / 9.0;
          
          // Dynamically measure sidebar instead of hardcoding
          let uiWidthOffset = 64;
          const sidebarEl = document.querySelector('.border-r.border-borderSubtle.flex-shrink-0');
          if (sidebarEl) {
            uiWidthOffset = sidebarEl.getBoundingClientRect().width;
          }
          let uiHeightOffset = 0;

          // Account for the chat resize separator
          if (chatPlacement === 'right' || chatPlacement === 'left') uiWidthOffset += 4;
          if (chatPlacement === 'bottom') uiHeightOffset += 4;

          if (currentIsMultiNookActive) {
            const len = multiNookSlotsLengthRef.current;
            uiWidthOffset += 16; // 8px padding on L/R
            uiHeightOffset += 16; // 8px padding on T/B

            // Add inner gaps (8px each) based on grid matrix
            if (len === 2) { targetAspectRatio = 16.0 / 18.0; uiHeightOffset += 8; }
            else if (len >= 3 && len <= 4) { targetAspectRatio = 16.0 / 9.0; uiWidthOffset += 8; uiHeightOffset += 8; }
            else if (len >= 5 && len <= 6) { targetAspectRatio = 48.0 / 18.0; uiWidthOffset += 16; uiHeightOffset += 8; }
            else if (len >= 7 && len <= 9) { targetAspectRatio = 16.0 / 9.0; uiWidthOffset += 16; uiHeightOffset += 16; }
            else if (len >= 10 && len <= 12) { targetAspectRatio = 64.0 / 27.0; uiWidthOffset += 24; uiHeightOffset += 16; }
            else if (len >= 13 && len <= 16) { targetAspectRatio = 16.0 / 9.0; uiWidthOffset += 24; uiHeightOffset += 24; }
            else if (len >= 17 && len <= 20) { targetAspectRatio = 80.0 / 36.0; uiWidthOffset += 32; uiHeightOffset += 24; }
            else { uiWidthOffset += 32; uiHeightOffset += 32; }
          }

          const [newWidth, newHeight] = await invoke<[number, number]>('calculate_aspect_ratio_size_preserve_video', {
            currentWidth: size.width,
            currentHeight: size.height,
            oldChatSize: oldChatSize,
            newChatSize: newSize,
            oldChatPlacement: oldPlacement,
            newChatPlacement: chatPlacement,
            titleBarHeight: titleBarHeight,
            targetAspectRatio: targetAspectRatio,
            uiWidthOffset: uiWidthOffset,
            uiHeightOffset: uiHeightOffset,
          });

          Logger.debug('[ChatSize] New window size to preserve video:', newWidth, newHeight);

          const clamped = await clampToWorkArea(newWidth, newHeight);
          if (Math.abs(size.width - clamped.width) > 5 || Math.abs(size.height - clamped.height) > 5) {
            selfResizeUntilRef.current = Date.now() + 300;
            await window.setSize(new LogicalSize(clamped.width, clamped.height));
          }
        } catch (error) {
          Logger.error('[ChatSize] Failed to resize window:', error);
        } finally {
          placementResizeInProgressRef.current = false;
        }
      }

      prevChatPlacementRef.current = chatPlacement;
      prevChatSizeRef.current = newSize;
    };

    handlePlacementChange();
    // autoHideActive: re-read the skip-resize branch when auto-hide toggles (the
    // early return on unchanged placement keeps a bare toggle a no-op here).
  }, [chatPlacement, isTheaterMode, autoHideActive, isVerticalLayout]);

  // Listen for badge detail events from chat
  useEffect(() => {
    const handleBadgeDetail = (event: CustomEvent) => {
      const { badge, setId } = event.detail;
      setSelectedBadge({ kind: 'badge', badge, setId });
    };

    window.addEventListener('show-badge-detail', handleBadgeDetail as EventListener);

    return () => {
      window.removeEventListener('show-badge-detail', handleBadgeDetail as EventListener);
    };
  }, []);

  // Ad auto-pivot: the backend escapes a leaked ad by re-resolving through a
  // clean proxy region and emitting `ad-pivot` with the fresh player URL.
  useEffect(() => {
    const unlistenPromise = listen<{ url: string; region?: string; channel?: string }>(
      'ad-pivot',
      (event) => {
        const { url, region } = event.payload;
        if (url) useAppStore.getState().applyAdPivot(url, region);
      }
    );
    return () => {
      unlistenPromise.then((unlisten) => unlisten());
    };
  }, []);

  // Rust's link governor moved a stream in "Auto" (`link_adapt`): the solo
  // player or one grid tile names the rendition it plays, and reloads when
  // its relay restarted on another one.
  useEffect(() => {
    const unlistenPromise = listen<PlaybackAdapt>('playback-adapt', (event) => {
      if (isSoloAdapt(event.payload)) useAppStore.getState().applyLinkAdapt(event.payload);
      else usemultiNookStore.getState().applyTileAdapt(event.payload);
    });
    return () => {
      unlistenPromise.then((unlisten) => unlisten());
    };
  }, []);

  // A plugin can deep-link into a settings tab — e.g. its plugins-page card
  // pointing at the Integrations tab where its real panel renders — by emitting
  // this event. The host owns the navigation; the plugin only asks.
  useEffect(() => {
    const unlistenPromise = listen<{ tab?: SettingsTab; section?: string }>(
      'streamnook:open-settings',
      (event) => {
        // The changelog used to be a settings tab; a plugin still asking for it
        // gets the popup that replaced it.
        if ((event.payload.tab as string | undefined) === "What's New") {
          requestChangelog();
          return;
        }
        useAppStore.getState().openSettings(event.payload.tab ?? undefined, event.payload.section);
      }
    );
    return () => {
      unlistenPromise.then((unlisten) => unlisten());
    };
  }, []);

  // The one door for streamnook:// links of every kind (watch, badge, category).
  // Rust stores the link in one slot and emits `streamnook:link` with its stamp (a
  // number); `take_pending_link` hands the slot's link over once, for the event
  // and for a link the app was launched with. `startLinkDrain` owns the order:
  // the listener first, then one take, so a link stored while the listener was
  // registering is not lost. A link carries what Rust already cleaned: a watch
  // key is a bare Twitch login or `provider:channel` (a YouTube video id in it
  // is case-sensitive, so it is passed on as given).
  useEffect(() => {
    const deps: InboundLinkDeps = {
      startStream: (key) => {
        const login = key.trim();
        if (!login) return;
        void useAppStore.getState().startStream(login);
      },
      closeLinkSheet,
      openBadge: (setId, version) => openBadgeLink({ setId, version }, badgeLinkDeps),
      // Closes the layers only App holds (the changelog popup and the badge
      // detail) before a category link opens. Built here, once, from a ref and
      // setters; this effect runs once, so no memo is needed.
      closeAppLayers: makeCloseAppLayers({ changelogRecordsSeenRef, setShowChangelog, setSelectedBadge }),
      openCategory: (id) => useAppStore.getState().openCategoryFromLink(id),
    };
    drainRef.current = startLinkDrain({
      // Tauri hands a listener an event object; the drain wants the bare payload (the stamp).
      listen: (event, handler) => listen<unknown>(event, (e) => handler(e.payload)),
      take: () => invoke<unknown>('take_pending_link'),
      open: (link) => openInboundLink(link, deps),
      // While the app boots a link is not taken: it stays in Rust's slot, where a
      // notification click that opens something drops an older link, and the
      // effect below takes once boot ends. Playback needs settings and auth loaded.
      ready: () => !useAppStore.getState().isBooting,
      // A notification click's report to Rust settles before a take.
      beforeTake: noticeWorkSettled,
      onStamp: noteLinkStamp,
      peek: () => trackLinkPeek(invoke<unknown>('peek_pending_link_stamp')),
    });
    return () => {
      drainRef.current?.stop();
    };
    // The three deps above are memoized once; a restart would only re-take an empty slot.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Boot ended: take the link that waited in Rust's slot (none, usually). While
  // booting, watch the person's own actions, so an older link does not open over
  // what they just chose.
  useEffect(() => {
    if (!isBooting) {
      drainRef.current?.drain();
      return undefined;
    }
    return watchBootActions(useAppStore, invoke);
  }, [isBooting]);

  // The context-menu blocker lives in InputContextMenuHost (rendered below), so
  // MultiChat popouts get the same menu — they render MultiChatWindow, not App.
  //
  // Global Keydown Blocker for Developer Tools (F12, Ctrl+Shift+I, Cmd+Option+I)
  useEffect(() => {
    // Disabled automatically in development environment
    const handleKeyDown = (e: KeyboardEvent) => {
        if (import.meta.env.DEV) return;

        if (e.key === 'F12') {
            e.preventDefault();
        }
        if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'i') {
            e.preventDefault();
        }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
        document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // Track presence in Supabase
  useEffect(() => {
    let cleanupPresence: (() => void) | null = null;

    const initPresence = async () => {
      if (isSupabaseConfigured()) {
        const { currentUser, isAuthenticated } = useAppStore.getState();
        let appVersion;
        try {
          appVersion = await getAppVersion();
        } catch (e) {
          Logger.warn('[App] Failed to get app version for presence:', e);
        }

        if (isAuthenticated && currentUser) {
          cleanupPresence = await trackPresence(currentUser.user_id, currentUser.display_name, appVersion);
        } else {
          // Track anonymous presence
          cleanupPresence = await trackPresence(undefined, undefined, appVersion);
        }
      }
    };

    // Presence is reporting, not boot-critical: stagger it clear of startup.
    const cancel = afterBoot(5000, () => {
      void initPresence();
    });

    return () => {
      cancel();
      if (cleanupPresence) {
        cleanupPresence();
      }
    };
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    // Deferred registry init: the subscriptions start in the 5s stagger tier,
    // so the cleanup reads the unsubs from variables the deferred task fills in.
    let cleanupRegistry: (() => void) | null = null;
    let cleanupCosmetics: (() => void) | null = null;
    let cleanupAtmospheres: (() => void) | null = null;
    let onFocus: (() => void) | null = null;

    const cancel = afterBoot(5000, () => {
      // Warm the server-controlled switches before the first privileged write, so
      // a login-time write does not pay the manifest fetch (and does not fall
      // back to the legacy path just because the config had not landed yet).
      primeClientConfig();

      cleanupRegistry = subscribeToStreamNookRegistry();
      cleanupCosmetics = subscribeToCosmeticsRegistry();
      cleanupAtmospheres = subscribeToAtmospheresRegistry();

      // When the user returns to the app (e.g. after finishing a purchase on
      // streamnook.app in their browser), re-pull entitlements so a freshly
      // granted badge/perk shows right away even if the realtime channel happened
      // to miss the event. Throttled so rapid alt-tabbing doesn't spam the network.
      let lastResync = 0;
      onFocus = () => {
        const now = Date.now();
        if (now - lastResync < 10_000) return;
        lastResync = now;
        refreshEntitlementRegistries();
      };
      window.addEventListener('focus', onFocus);
    });

    return () => {
      cancel();
      cleanupRegistry?.(); cleanupCosmetics?.(); cleanupAtmospheres?.();
      if (onFocus) window.removeEventListener('focus', onFocus);
    };
  }, []);

  // NOTE (mobile port): the shell-agnostic steps of this boot effect are
  // replicated in src/mobile/boot/useMobileBoot.ts. When adding a boot step
  // here, decide whether the mobile shell needs it too and mirror it there.
  useEffect(() => {
    let isMounted = true;
    const cleanupFunctions: (() => void)[] = [];

    // Cross-window settings sync: when another window saves settings, refresh
    // ours so user-edited values (highlights, custom commands, nicknames, etc.)
    // show up everywhere without needing to reopen this window.
    let unlistenSettingsSync: (() => void) | undefined;
    void listenForSettingsUpdates(() => {
      void useAppStore.getState().loadSettings();
    }).then((unlisten) => {
      if (!isMounted) {
        unlisten();
        return;
      }
      unlistenSettingsSync = unlisten;
    });
    cleanupFunctions.push(() => unlistenSettingsSync?.());
    cleanupFunctions.push(initStreamQueueListener());
    ensureCosmeticsClosetStarted();

    // Discord presence: this window's MultiNook grid and player, as raw facts
    // for Rust. Main window only (the feed checks), desktop only.
    if (features.discordRpc) {
      void installDiscordPresenceFeed()
        .then((stop) => {
          if (isMounted) cleanupFunctions.push(stop);
          else stop();
        })
        .catch((e) => Logger.warn('[Discord] presence feed did not start:', e));
    }

    // Stagger helper scoped to this effect: schedules a task in a boot tier and
    // wires its cancel into this effect's cleanup (mirroring the isMounted
    // pattern the listeners below already use).
    const deferred = (tier: BootTier, task: () => void) => {
      const cancel = afterBoot(tier, task);
      if (isMounted) cleanupFunctions.push(cancel);
      else cancel();
    };

    const initializeApp = async () => {
      // Before auth, because checkAuthStatus writes the user row and the
      // version/platform it reports comes from here. Not awaited: a failure
      // must not hold up boot, and every reader retries.
      primeClientIdentity();

      try {
        await Promise.allSettled([loadSettings(), checkAuthStatus()]);
      } finally {
        // Auth is now resolved (logged in or confirmed logged out), or a boot
        // step failed — either way drop the boot overlay so the home screen
        // eases in instead of either flashing its logged-out state mid-check
        // or hanging on the loader forever.
        useAppStore.setState({ isBooting: false });
      }

      // Resume the stream (and automation) the user was on before an update restart.
      // Consume-once and best-effort; runs after auth so startStream has a token.
      void import('./services/sessionResume').then(({ resumePreviousSession }) =>
        resumePreviousSession(),
      );

      // Clean up orphaned localStorage from migrated services (one-time cleanup)
      // Badge polling service moved to Rust - remove old localStorage keys
      localStorage.removeItem('streamnook_known_badges');
      localStorage.removeItem('streamnook_notified_available_badges');

      // Load active drops cache on startup (cached for 1 hour)
      deferred(2000, () => {
        loadActiveDropsCache();
      });

      // Auto-sync universal cache if stale (>24 hours since last sync)
      // This downloads the latest badge manifest from GitHub in the background
      deferred(5000, () => {
        import('./services/universalCacheService').then(({ autoSyncUniversalCacheIfStale }) => {
          autoSyncUniversalCacheIfStale();
        });
      });

      // The badge-drop feed (WebSocket + latest.json fallback) is Rust's
      // (services/badge_feed.rs): it must outlive this window.

      // Pre-fetch cosmetics for current user
      const { currentUser, isAuthenticated } = useAppStore.getState();
      if (isAuthenticated && currentUser?.user_id) {
        Logger.debug('[App] Pre-fetching cosmetics for current user...');

        // The 7TV session is kept alive in Rust (seventv_cosmetics.rs,
        // spawn_seventv_keepalive): at launch and every 6 hours while open.
        const { registerOwnCosmeticAccounts, revalidateOwnCosmetics, getFullProfileWithFallback } =
          await import('./services/cosmeticsCache');
        const { seedOwnIdentitiesFromCache, getResolvedIdentity, getIdentityWithCache } =
          await import('./services/identityService');
        const { registerOwnAtmospheres } = await import('./stores/chatUserStore');
        const { listAccounts } = await import('./services/accountService');
        const selfId = currentUser.user_id;
        const selfLogin = currentUser.login || currentUser.username;

        // Every account we've added (primary + linked), so each one paints its OWN
        // cosmetics/badges/atmosphere instantly — not just the active account.
        let accountIds = [selfId];
        try {
          const ids = (await listAccounts()).map((a) => a.user_id).filter(Boolean);
          if (ids.length) accountIds = ids.includes(selfId) ? ids : [...ids, selfId];
        } catch {
          /* account registry not ready yet — fall back to the active account */
        }

        // Seed every account's paint/badge, curated third-party badges + loadout,
        // and Atmosphere from disk so chat + the profile card paint on frame one,
        // and register them so later edits write through, per account.
        registerOwnCosmeticAccounts(accountIds);
        seedOwnIdentitiesFromCache(accountIds);
        registerOwnAtmospheres(accountIds);

        // Revalidate in place (no blank window — unlike a deep clear-then-refetch).
        // The active account also warms the FULL profile cache so opening Profile
        // Settings is instant; others warm on demand when switched to. Network
        // revalidation is staggered: the disk seeds above already painted, so
        // this only refreshes them and must not compete with boot fetches.
        deferred(2000, () => {
          revalidateOwnCosmetics(selfId)
            .then(() => getFullProfileWithFallback(selfId, selfLogin, selfId, selfLogin))
            .catch((err: Error) =>
              Logger.error('[App] Failed to pre-fetch user profile:', err),
            );
          getResolvedIdentity(selfId).catch(() => {});
          getIdentityWithCache(selfId).catch(() => {});
          for (const id of accountIds) {
            if (id === selfId) continue;
            revalidateOwnCosmetics(id).catch(() => {});
            getResolvedIdentity(id).catch(() => {});
            getIdentityWithCache(id).catch(() => {});
          }
        });
      }

      // Set up event listeners for drops and channel points
      const addListener = async <T,>(event: string, handler: (event: { payload: T }) => void) => {
        try {
          const unlistenFn = await listen<T>(event, handler);
          if (isMounted) {
            cleanupFunctions.push(unlistenFn);
          } else {
            unlistenFn();
          }
        } catch (e) {
          Logger.warn(`[App] Failed to set up listener for ${event}:`, e);
        }
      };

      // Live 7TV emote-set updates (add/remove/rename) pushed from the shared
      // EventAPI socket in Rust. Updates this window's emote cache + notices.
      await addListener<EmoteSetUpdatePayload>('7tv://emote-set-update', (event) => {
        void handleSeventvEmoteSetUpdate(event.payload);
      });

      // Live 7TV cosmetics (paints/badges) for present users, delivered over the
      // same EventAPI socket. Re-resolves via GQL into the shared cosmetics cache.
      await addListener<CosmeticUpdatePayload>('7tv://cosmetic-update', (event) => {
        void handleSeventvCosmeticUpdate(event.payload);
      });

      // Moderator view: channel.moderate events from the dedicated, chat-tied
      // moderation socket (Rust). Enriches the mod log with the acting
      // moderator's identity. Mounted here (not per-stream) so it works in
      // offline chat and MultiNook with no stream open.
      await addListener<Record<string, unknown>>('eventsub://channel-moderate', (event) => {
        applyModerateEvent(event.payload);
      });

      await addListener<{ points_earned: number }>('channel-points-claimed', (event) => {
        const claim = event.payload;
        addToast(`Claimed ${claim.points_earned} channel points!`, 'success');

        // Track channel points in Supabase
        if (isSupabaseConfigured()) {
          const { currentUser, isAuthenticated } = useAppStore.getState();
          if (isAuthenticated && currentUser?.user_id) {
            incrementStat(currentUser.user_id, 'channel_points_collected', claim.points_earned);
          }
        }
      });

      // Listen for drops automation errors and report them to Discord via logService
      await addListener<{ category: string; message: string }>('drops-error', (event) => {
        const { category, message } = event.payload;
        // Log as error - this will be picked up by logService and sent to Discord
        Logger.error(`[${category}] ${message}`);
      });

      // Listen for start-whisper events from standalone profile windows
      await addListener<{ id: string; login: string; display_name: string; profile_image_url?: string }>('start-whisper', (event) => {
        Logger.debug('[App] Received start-whisper event:', event.payload);
        useAppStore.getState().openWhisperWithUser(event.payload);
      });

      // Listen for refresh-following-list events (triggered by follow/unfollow automation)
      await addListener('refresh-following-list', () => {
        Logger.debug('[App] Received refresh-following-list event, refreshing...');
        useAppStore.getState().loadFollowedStreams();
      });

      // Listen for automation status updates (for title bar gift box animation)
      await addListener<{ active: boolean }>('drop-progress', (event) => {
        Logger.debug('[App] Automation status update:', event.payload.active);
        useAppStore.getState().setDropProgressActive(event.payload.active);
      });

      // Listen for reserved stream going offline (watch token allocation feature)
      await addListener('reserved-stream-offline', () => {
        Logger.debug('[App] Reserved stream went offline, clearing reservation');
        addToast('Reserved stream went offline - token returned to rotation', 'info');
      });

      // streamnook:// links are owned by Rust: its deep-link handler stores each
      // link and emits `streamnook:link` (see the drain effect near the top of
      // this component), and a cold start takes the stored link with
      // `take_pending_link`. A second subscription here through the plugin's
      // onOpenUrl started every warm link twice (two relay starts 20 to 40 ms
      // apart, the outgoing hls.js instance erroring against a swapped upstream)
      // until 2026-09-06.
    };

    initializeApp();

    // Set up periodic auth check to detect session expiry while watching
    // Check every 5 minutes
    const authCheckInterval = setInterval(async () => {
      const { isAuthenticated: wasAuthenticated, currentStream } = useAppStore.getState();

      // Only check if we were authenticated and are currently watching a stream
      if (wasAuthenticated && currentStream) {
        Logger.debug('[App] Performing periodic auth check...');
        await checkAuthStatus();
      }
    }, 5 * 60 * 1000); // 5 minutes

    return () => {
      isMounted = false;
      cleanupFunctions.forEach(fn => fn());
      clearInterval(authCheckInterval);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadSettings, checkAuthStatus]);

  // Theme/glass/font application is shared with the mobile shell.
  useThemeBoot();
  // Tell CSS when a stream is actually on screen. Decorative chrome animations
  // (the title-bar gift pulse, the update pill's glow, the shared-chat shimmer)
  // are part of how the app feels while you browse, so they run freely on Home.
  // During playback they are pure cost: they repaint the window every frame on
  // top of the video, which measured 0.31 of a CPU core on a 144 Hz display.
  // globals.css holds them still under `html[data-watching]`. Home overlaying a
  // running stream counts as browsing, not watching, so the flag clears there.
  useEffect(() => {
    // 'offline' is the offline-chat sentinel, not a playing stream, so it does
    // not count: there is no video on screen to spend the frames on.
    const hasVideo = (!!streamUrl && streamUrl !== 'offline') || isMultiNookActive;
    const watching = hasVideo && !isHomeActive;
    if (watching) {
      document.documentElement.dataset.watching = 'true';
    } else {
      delete document.documentElement.dataset.watching;
    }
  }, [streamUrl, isMultiNookActive, isHomeActive]);

  // Check if we need to show the first-time setup wizard. Drive purely off
  // setup_complete: if it's false, show the wizard. (Gate on `quality` only as a
  // "settings have hydrated" signal.)
  useEffect(() => {
    if (settings.quality === undefined) return; // wait until settings hydrate
    if (settings.setup_complete) {
      // Mobile-only backstop: settings.setup_complete has been observed reverting
      // to false on Android between launches even after the wizard writes it
      // (root cause not yet identified; nothing in loadSettings or the
      // updateSettings callers accounts for it). Without this marker the wizard
      // reopens on every launch and the app is unusable, so record completion
      // somewhere that survives independently of the settings file. Desktop
      // deliberately does not use it: a settings reset or restore that clears
      // setup_complete must bring the wizard back.
      if (IS_MOBILE) {
        try { localStorage.setItem(SETUP_COMPLETE_MARKER, 'true'); } catch { /* private mode */ }
      }
      Logger.debug('[App] Setup already complete, skipping wizard');
      return;
    }
    if (IS_MOBILE) {
      try {
        if (localStorage.getItem(SETUP_COMPLETE_MARKER) === 'true') {
          Logger.debug('[App] Setup marked complete locally, skipping wizard');
          return;
        }
      } catch { /* private mode */ }
    }
    Logger.debug('[App] Setup not complete - showing wizard');
    setShowSetupWizard(true);
  }, [settings.quality, settings.setup_complete]);

  // Open the changelog on request: Settings, the command palette and the update
  // notification ask through OPEN_CHANGELOG_EVENT, Ctrl+Shift+C directly. With
  // no version given it opens on the installed one.
  useEffect(() => {
    const open = async (version?: string) => {
      try {
        const target = version || (await getAppVersion());
        changelogRecordsSeenRef.current = false;
        setChangelogVersion(target);
        setShowChangelog(true);
      } catch (err) {
        Logger.error('[App] Failed to open changelog:', err);
      }
    };
    const onRequest = (e: Event) => {
      void open((e as CustomEvent<OpenChangelogDetail>).detail?.version);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && (e.key === 'C' || e.key === 'c')) {
        e.preventDefault();
        void open();
      }
    };
    window.addEventListener(OPEN_CHANGELOG_EVENT, onRequest);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener(OPEN_CHANGELOG_EVENT, onRequest);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  // Check if we need to show the changelog after an update (and force relogin if needed)
  useEffect(() => {
    const checkForVersionChange = async () => {
      try {
        // Get the current app version
        const currentVersion = await getAppVersion();
        const { settings, logoutFromTwitch, isAuthenticated } = useAppStore.getState();
        const lastSeenVersion = settings.last_seen_version;

        Logger.debug('[App] Version check - Current:', currentVersion, 'Last seen:', lastSeenVersion);

        // The two migrations below force a re-login for DESKTOP users upgrading
        // from v4.9.1 and v2.2.0. They fire when localStorage lacks a marker key
        // and the user is signed in. A fresh Android install has empty
        // localStorage and has never run either version, so both would fire on
        // first launch, log the user straight back out and re-open the setup
        // wizard — every single launch, which is exactly what was happening.
        // Mark them satisfied on mobile so they never run.
        if (IS_MOBILE) {
          localStorage.setItem(WEBVIEW_RELOGIN_MIGRATION_KEY, 'true');
          localStorage.setItem(V220_RELOGIN_MIGRATION_KEY, 'true');
        }

        // One-time force re-login for v4.9.1 webview features
        // This only triggers once per user, ever, and only if they're currently logged in
        const hasCompletedWebviewMigration = localStorage.getItem(WEBVIEW_RELOGIN_MIGRATION_KEY);
        if (!hasCompletedWebviewMigration && isAuthenticated) {
          Logger.debug('[App] One-time force re-login for webview features (v4.9.1)');

          // Mark migration as complete BEFORE logout so it only happens once
          localStorage.setItem(WEBVIEW_RELOGIN_MIGRATION_KEY, 'true');

          // Log the user out
          await logoutFromTwitch();

          // Show a toast explaining why
          addToast(
            'Please log in again to enable new features (whisper import, follow/unfollow)',
            'info'
          );

          // Update last seen version
          await updateSettings({ ...settings, last_seen_version: currentVersion });

          // Show the setup wizard so they can log back in
          setShowSetupWizard(true);
          return;
        }

        // Mark migration as complete for users who weren't logged in (no action needed)
        if (!hasCompletedWebviewMigration) {
          localStorage.setItem(WEBVIEW_RELOGIN_MIGRATION_KEY, 'true');
        }

        // One-time force re-login for v2.2.0 with full webview data clear
        // This ensures Twitch session cookies are fully cleared so user must re-login
        const hasCompletedV220Migration = localStorage.getItem(V220_RELOGIN_MIGRATION_KEY);
        if (!hasCompletedV220Migration && isAuthenticated) {
          Logger.debug('[App] One-time force re-login for v2.2.0 update');

          // Mark migration as complete BEFORE logout so it only happens once
          localStorage.setItem(V220_RELOGIN_MIGRATION_KEY, 'true');

          // Log the user out (clears app tokens)
          await logoutFromTwitch();

          // Also clear WebView2 browsing data (cookies, cache) so Twitch session is fully cleared
          try {
            await invoke('clear_webview_data');
            Logger.debug('[App] WebView2 data cleared successfully');
          } catch (e) {
            Logger.warn('[App] Failed to clear WebView2 data:', e);
          }

          // Show a toast explaining why
          addToast(
            'Please log in again to continue using StreamNook',
            'info'
          );

          // Update last seen version
          await updateSettings({ ...settings, last_seen_version: currentVersion });

          // Show the setup wizard so they can log back in
          setShowSetupWizard(true);
          return;
        }

        // Mark migration as complete for users who weren't logged in (no action needed)
        if (!hasCompletedV220Migration) {
          localStorage.setItem(V220_RELOGIN_MIGRATION_KEY, 'true');
        }

        // If there's no last seen version (first run) or the version has changed
        if (lastSeenVersion && lastSeenVersion !== currentVersion) {
          Logger.debug('[App] Version changed, showing changelog');
          changelogRecordsSeenRef.current = true;
          setChangelogVersion(currentVersion);
          setShowChangelog(true);
        } else if (!lastSeenVersion) {
          // First run - just update the last seen version without showing changelog
          Logger.debug('[App] First run, setting initial version');
          updateSettings({ ...settings, last_seen_version: currentVersion });
        }
      } catch (error) {
        Logger.error('[App] Failed to check version:', error);
      }
    };

    // Only run after settings are loaded
    if (settings.quality !== undefined) {
      checkForVersionChange();
    }
  }, [settings.quality, updateSettings, addToast]);

  // Dev-only: after a simulated-update reload, pop the changelog for the version
  // we "updated" to, mirroring how production shows it after a real update. The
  // flag survives the webview reload via sessionStorage.
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const v = sessionStorage.getItem('streamnook-dev-changelog');
    if (v) {
      sessionStorage.removeItem('streamnook-dev-changelog');
      changelogRecordsSeenRef.current = false;
      setChangelogVersion(v);
      setShowChangelog(true);
    }
  }, []);

  // Handle changelog close - update the last seen version
  const handleChangelogClose = async () => {
    setShowChangelog(false);

    if (!changelogRecordsSeenRef.current) return;
    changelogRecordsSeenRef.current = false;

    if (changelogVersion) {
      try {
        const { settings } = useAppStore.getState();
        await updateSettings({ ...settings, last_seen_version: changelogVersion });
        Logger.debug('[App] Updated last_seen_version to:', changelogVersion);
      } catch (error) {
        Logger.error('[App] Failed to update last_seen_version:', error);
      }
    }
  };

  // Handle theater mode - resize window to user's selected compact view preset
  useEffect(() => {
    const handleTheaterMode = async () => {
      if (!streamUrl) return; // Only apply when a stream is playing

      try {
        const window = getCurrentWindow();

        if (isTheaterMode) {
          // Entering theater mode - save current size and resize to selected preset
          if (!savedWindowSize) {
            // Logical pixels, matching the LogicalSize this is restored with below.
            const wasMaximized = await window.isMaximized();
            const currentSize = await getLogicalInnerSize(window);
            const sizeToSave = { width: currentSize.width, height: currentSize.height, maximized: wasMaximized };
            setSavedWindowSize(sizeToSave);
            // Persist to localStorage so it survives app restart
            localStorage.setItem(COMPACT_SAVED_SIZE_KEY, JSON.stringify(sizeToSave));
            // Resizing a still-maximized window leaves Windows thinking it's
            // maximized, so the exit path restored pixel dimensions onto a
            // window that never dropped the state. Leave maximized first, then
            // shrink; exiting calls maximize() to put it back.
            if (wasMaximized) await window.unmaximize();
          }

          // Get the selected compact view preset
          const preset = getSelectedCompactViewPreset(
            settings.compact_view?.selectedPresetId,
            settings.compact_view?.customPresets
          );

          // The title bar's row, when one is reserved; window borders are 1px each side.
          // Read from render, not the ref: the ref catches up in a later effect of
          // this same commit, so a setting change would size to the old value.
          const titleBarHeight = aspectBarReserve;
          const windowBorderWidth = 2; // 1px border on each side
          // Subtract borders so total window width matches the preset exactly
          const targetWidth = preset.width - windowBorderWidth;
          // Recalculate height to maintain 16:9 aspect ratio based on adjusted width
          const videoHeight = Math.round(targetWidth / 16 * 9);
          let targetHeight = videoHeight + titleBarHeight;
          let windowWidth = targetWidth;

          // "Keep chat": the preset is still the whole window, and docked chat
          // fits inside it by the aspect lock's own rule (Rust): side chat keeps
          // the width and the window gets shorter, bottom chat keeps the height
          // and it gets narrower, so the picture stays 16:9 with no bars.
          // chatSizeRef, not chatSize: a placement change resets the size in the
          // placement effect, which runs before this one in the same commit.
          const slot = compactChatSlot({
            placement: chatPlacement,
            chatSize: chatSizeRef.current,
            revealOnHover: autoHideActive,
            chatInPopout: activeChatChannelInPopoutRef.current,
          });
          if (slot) {
            const [fitWidth, fitHeight] = await invoke<[number, number]>('calculate_aspect_ratio_size', {
              currentWidth: targetWidth,
              currentHeight: targetHeight,
              chatSize: slot.chatSize,
              chatPlacement: slot.placement,
              titleBarHeight: titleBarHeight,
              targetAspectRatio: 16.0 / 9.0,
              uiWidthOffset: slot.uiWidthOffset,
              uiHeightOffset: slot.uiHeightOffset,
            });
            windowWidth = fitWidth;
            targetHeight = fitHeight;
          }

          Logger.debug(`Entering compact view - resizing to: ${windowWidth}x${targetHeight} (${preset.name}, chat: ${slot ? `${slot.placement} ${slot.chatSize}` : 'hidden'})`);
          selfResizeUntilRef.current = Date.now() + 300;
          await window.setSize(new LogicalSize(windowWidth, targetHeight));
        } else if (savedWindowSize) {
          // Exiting theater mode - restore previous size
          Logger.debug('Exiting compact view - restoring to:', savedWindowSize.maximized ? 'maximized' : `${savedWindowSize.width}x${savedWindowSize.height}`);
          selfResizeUntilRef.current = Date.now() + 300;
          await restoreFromCompact(window, savedWindowSize);
          setSavedWindowSize(null);
          // Clear from localStorage
          localStorage.removeItem(COMPACT_SAVED_SIZE_KEY);
        }
      } catch (error) {
        Logger.error('Failed to resize window for compact view:', error);
      }
    };

    handleTheaterMode();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isTheaterMode, streamUrl, settings.compact_view?.selectedPresetId, aspectBarReserve, chatPlacement, autoHideActive]); // Re-run if the preset, the title bar's row, or where chat sits changes while in compact view (Keep chat moves chatPlacement)

  // Keep-on-top, scoped to Compact View. The only place that calls
  // setAlwaysOnTop for the main window: the store action just writes the
  // setting. Runs on mount and on every Compact View entry/exit, so leaving
  // compact always releases the window. Don't read isAlwaysOnTop() here — that
  // command isn't in the capability allowlist, so the setting is the truth.
  useEffect(() => {
    const pinned = isTheaterMode && settings.keep_on_top_in_compact === true;
    getCurrentWindow()
      .setAlwaysOnTop(pinned)
      .catch((err) => Logger.error('[Window] Failed to set always on top:', err));
  }, [settings.keep_on_top_in_compact, isTheaterMode]);

  // On app startup, if we have a saved window size from a previous session where the app
  // closed while in compact view, restore it now (if not currently in theater mode)
  useEffect(() => {
    const restoreSavedWindowSize = async () => {
      // Only restore if we have a saved size AND we're not in theater mode
      if (savedWindowSize && !isTheaterMode) {
        try {
          const window = getCurrentWindow();
          Logger.debug('Restoring window size from previous session:', savedWindowSize.maximized ? 'maximized' : `${savedWindowSize.width}x${savedWindowSize.height}`);
          selfResizeUntilRef.current = Date.now() + 300;
          await restoreFromCompact(window, savedWindowSize);
          setSavedWindowSize(null);
          localStorage.removeItem(COMPACT_SAVED_SIZE_KEY);
        } catch (error) {
          Logger.error('Failed to restore window size:', error);
        }
      }
    };

    // Only run once on mount, with a small delay to ensure app is ready
    const timeout = setTimeout(restoreSavedWindowSize, 500);
    return () => clearTimeout(timeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Run only on mount

  // Keep refs in sync with current values for use in resize listener
  useEffect(() => {
    aspectRatioLockEnabledRef.current = settings.video_player?.lock_aspect_ratio ?? true;
  }, [settings.video_player?.lock_aspect_ratio]);

  useEffect(() => {
    aspectBarReserveRef.current = aspectBarReserve;
  }, [aspectBarReserve]);

  useEffect(() => {
    chatSizeRef.current = chatSize;
    prevChatSizeRef.current = chatSize;
  }, [chatSize]);

  useEffect(() => {
    chatPlacementRef.current = chatPlacement;
  }, [chatPlacement]);

  useEffect(() => {
    isVerticalLayoutRef.current = isVerticalLayout;
  }, [isVerticalLayout]);

  useEffect(() => {
    isTheaterModeRef.current = isTheaterMode;
  }, [isTheaterMode]);

  useEffect(() => {
    streamUrlRef.current = streamUrl;
  }, [streamUrl]);

  useEffect(() => {
    isMultiNookActiveRef.current = isMultiNookActive;
  }, [isMultiNookActive]);

  useEffect(() => {
    multiNookSlotsLengthRef.current = visibleSlotsLength;
  }, [visibleSlotsLength]);

  useEffect(() => {
    activeChatChannelInPopoutRef.current = activeChatChannelInPopout;
  }, [activeChatChannelInPopout]);

  // Streams watched and the watch-to-earn reward claims are Rust's now
  // (services/member_stats.rs, member_rewards.rs), counted where the watch
  // session starts so every client counts the same; watch time itself is
  // services/watch_minutes.rs.


  // Publish the current constraint to the native sizing hook, which applies it
  // INSIDE the OS resize loop: the dragged edge tracks the pointer and the
  // other axis follows, with nothing to undo once the drag commits.
  useEffect(() => {
    const chatHiddenByPopout = Boolean(activeChatChannelInPopout);
    const placement = chatHiddenByPopout ? 'hidden' : chatPlacement;
    const size = chatHiddenByPopout ? 0 : chatSize;
    // Vertical screens gives chat whatever the 16:9 player leaves, so there is
    // no shape to hold the window to: the lock stands down while it is on.
    const enabled =
      (settings.video_player?.lock_aspect_ratio ?? true) &&
      !isTheaterMode &&
      !isVerticalLayout &&
      Boolean(streamUrl || isMultiNookActive);

    const { targetAspectRatio, uiWidthOffset, uiHeightOffset } = measureAspectChrome(
      placement,
      isMultiNookActive,
      visibleSlotsLength,
    );

    // Chat counts against whichever axis it occupies; the rest is chrome the
    // video box never gets. Same decomposition calculate_aspect_ratio_size
    // makes, expressed once instead of per placement.
    const extraWidth = uiWidthOffset + (placement === 'right' || placement === 'left' ? size : 0);
    const extraHeight = aspectBarReserve + uiHeightOffset + (placement === 'bottom' ? size : 0);

    invoke<boolean>('set_window_aspect_constraint', {
      enabled,
      ratio: targetAspectRatio,
      extraWidth: Math.max(0, Math.round(extraWidth)),
      extraHeight: Math.max(0, Math.round(extraHeight)),
    })
      .then((live) => {
        nativeAspectLockRef.current = live;
      })
      .catch((error) => {
        nativeAspectLockRef.current = false;
        Logger.error('[AspectRatio] Failed to publish the native size constraint:', error);
      });
  }, [
    settings.video_player?.lock_aspect_ratio,
    chatSize,
    chatPlacement,
    streamUrl,
    isTheaterMode,
    isMultiNookActive,
    visibleSlotsLength,
    activeChatChannelInPopout,
    aspectBarReserve,
    isVerticalLayout,
  ]);

  // Handle aspect ratio locking when setting changes or chat is resized
  useEffect(() => {
    const adjustWindowForAspectRatio = async () => {
      // Use refs for values that might be stale in closures
      const lockEnabled = aspectRatioLockEnabledRef.current;
      // When the current channel's chat is owned by a MultiChat popout, the
      // in-app chat panel JSX is gone — treat chat as effectively hidden so
      // the resize calculation shrinks the window and the player fills it
      // cleanly at 16:9 instead of growing wider than 16:9 with side bars.
      const chatHiddenByPopout = activeChatChannelInPopoutRef.current;
      const currentChatSize = chatHiddenByPopout ? 0 : chatSizeRef.current;
      const currentChatPlacement = chatHiddenByPopout ? 'hidden' : chatPlacementRef.current;
      const theaterMode = isTheaterModeRef.current;
      const currentStreamUrl = streamUrlRef.current;
      const currentIsMultiNookActive = isMultiNookActiveRef.current;
      const multiNookCount = multiNookSlotsLengthRef.current;

      // Don't adjust if in theater mode - theater mode handles its own sizing.
      // Vertical screens has no shape to hold (see the native constraint).
      if (theaterMode || !lockEnabled || isVerticalLayoutRef.current || (!currentStreamUrl && !currentIsMultiNookActive)) return;

      // Prevent re-entrant calls, and stand down while a placement change is
      // mid-resize (that handler preserves the video dimensions; running the
      // lock formula here against a half-applied window size shrinks it) or a
      // titlebar drag holds the OS modal move loop (a setSize inside it
      // corrupts the loop's cached rect).
      if (isAdjustingRef.current || placementResizeInProgressRef.current || isTitlebarDragActive()) return;
      isAdjustingRef.current = true;

      try {
        const window = getCurrentWindow();

        // Don't adjust if window is maximized
        const isMaximized = await window.isMaximized();
        if (isMaximized) {
          Logger.debug('Window is maximized, skipping aspect ratio adjustment');
          isAdjustingRef.current = false;
          return;
        }

        // Same for OS fullscreen — resizing there fights the fullscreen rect.
        const isFullscreen = await window.isFullscreen();
        if (isFullscreen) {
          Logger.debug('Window is fullscreen, skipping aspect ratio adjustment');
          isAdjustingRef.current = false;
          return;
        }

        // Logical pixels: innerSize() is physical, and every offset below is a CSS
        // pixel. Mixing the two both skews the formula and, once written back as a
        // LogicalSize, multiplies the window by the scale factor on every pass.
        const { width, height, scale } = await getLogicalInnerSize(window);

        Logger.debug('[AspectRatio] Current window size:', width, height);
        Logger.debug('[AspectRatio] Chat size:', currentChatSize);
        Logger.debug('[AspectRatio] Chat placement:', currentChatPlacement);

        const titleBarHeight = aspectBarReserve;
        const { targetAspectRatio, uiWidthOffset, uiHeightOffset } = measureAspectChrome(
          currentChatPlacement,
          currentIsMultiNookActive,
          multiNookCount,
        );

        const [newWidth, newHeight] = await invoke<[number, number]>('calculate_aspect_ratio_size', {
          currentWidth: width,
          currentHeight: height,
          chatSize: currentChatSize,
          chatPlacement: currentChatPlacement,
          titleBarHeight: titleBarHeight,
          targetAspectRatio: targetAspectRatio,
          uiWidthOffset: uiWidthOffset,
          uiHeightOffset: uiHeightOffset,
        });

        Logger.debug('[AspectRatio] Calculated new size:', newWidth, newHeight);

        // Only resize if dimensions changed significantly (more than 5px difference)
        const clamped = await clampToWorkArea(newWidth, newHeight, scale);
        if (Math.abs(width - clamped.width) > 5 || Math.abs(height - clamped.height) > 5) {
          Logger.debug('[AspectRatio] Resizing window to:', clamped.width, clamped.height);
          selfResizeUntilRef.current = Date.now() + 300;
          await window.setSize(new LogicalSize(clamped.width, clamped.height));
        } else {
          Logger.debug('[AspectRatio] Size difference too small, not resizing');
        }
      } catch (error) {
        Logger.error('Failed to adjust window for aspect ratio:', error);
      } finally {
        isAdjustingRef.current = false;
      }
    };

    // Initial adjustment when settings change
    adjustWindowForAspectRatio();
    // Placement changes are handled by the dedicated placement effect above
    // (which preserves video dimensions). This effect only reacts to chat-drag
    // resizes and lock/stream/layout changes, so chatPlacement is not a dep —
    // adding it here made this effect fire its shrinking formula on every
    // placement toggle and fight the placement handler.
  }, [settings.video_player?.lock_aspect_ratio, chatSize, streamUrl, isTheaterMode, isMultiNookActive, visibleSlotsLength, activeChatChannelInPopout, aspectBarReserve]);

  // Separate effect for the resize listener - only set up once and use refs
  useEffect(() => {
    let debounceTimeout: NodeJS.Timeout | null = null;
    let isMounted = true;
    let unlistenFn: (() => void) | null = null;

    const adjustWindowForAspectRatio = async () => {
      // Use refs for current values
      const lockEnabled = aspectRatioLockEnabledRef.current;
      const chatHiddenByPopout = activeChatChannelInPopoutRef.current;
      const currentChatSize = chatHiddenByPopout ? 0 : chatSizeRef.current;
      const currentChatPlacement = chatHiddenByPopout ? 'hidden' : chatPlacementRef.current;
      const theaterMode = isTheaterModeRef.current;
      const currentStreamUrl = streamUrlRef.current;
      const currentIsMultiNookActive = isMultiNookActiveRef.current;
      const multiNookCount = multiNookSlotsLengthRef.current;

      if (theaterMode || !lockEnabled || isVerticalLayoutRef.current || (!currentStreamUrl && !currentIsMultiNookActive)) return;
      if (isAdjustingRef.current || placementResizeInProgressRef.current || isTitlebarDragActive()) return;
      isAdjustingRef.current = true;

      try {
        const window = getCurrentWindow();

        const isMaximized = await window.isMaximized();
        if (isMaximized) {
          isAdjustingRef.current = false;
          return;
        }

        const isFullscreen = await window.isFullscreen();
        if (isFullscreen) {
          isAdjustingRef.current = false;
          return;
        }

        // Logical pixels — see the settle effect above for why this conversion is
        // what stops the window from growing on every resize event.
        const { width, height, scale } = await getLogicalInnerSize(window);

        const titleBarHeight = aspectBarReserveRef.current;
        const { targetAspectRatio, uiWidthOffset, uiHeightOffset } = measureAspectChrome(
          currentChatPlacement,
          currentIsMultiNookActive,
          multiNookCount,
        );

        const [newWidth, newHeight] = await invoke<[number, number]>('calculate_aspect_ratio_size', {
          currentWidth: width,
          currentHeight: height,
          chatSize: currentChatSize,
          chatPlacement: currentChatPlacement,
          titleBarHeight: titleBarHeight,
          targetAspectRatio: targetAspectRatio,
          uiWidthOffset: uiWidthOffset,
          uiHeightOffset: uiHeightOffset,
        });

        const clamped = await clampToWorkArea(newWidth, newHeight, scale);
        if (Math.abs(width - clamped.width) > 5 || Math.abs(height - clamped.height) > 5) {
          Logger.debug('[AspectRatio] Resize event - adjusting to:', clamped.width, clamped.height);
          selfResizeUntilRef.current = Date.now() + 300;
          await window.setSize(new LogicalSize(clamped.width, clamped.height));
        }
      } catch (error) {
        Logger.error('Failed to adjust window for aspect ratio:', error);
      } finally {
        isAdjustingRef.current = false;
      }
    };

    // Use Tauri API directly
    import('@tauri-apps/api/window').then(({ getCurrentWindow }) => {
      const window = getCurrentWindow();
      window.onResized(async () => {
        // Debounce resize events
        if (debounceTimeout) {
          clearTimeout(debounceTimeout);
        }
        debounceTimeout = setTimeout(async () => {
          // The native hook already constrained this drag as the user made it,
          // so there is nothing left to correct - and correcting anyway lands a
          // setSize inside the OS sizing loop, which is what used to snap the
          // window back to a size the pointer was nowhere near.
          if (nativeAspectLockRef.current) return;
          // Never react to a resize we performed ourselves, nor to the
          // restore/move traffic of a titlebar drag still in the OS move loop.
          if (Date.now() < selfResizeUntilRef.current || isTitlebarDragActive()) return;
          // Check refs for current state
          if (aspectRatioLockEnabledRef.current && !isTheaterModeRef.current && (streamUrlRef.current || isMultiNookActiveRef.current)) {
            await adjustWindowForAspectRatio();
          }
        }, 100);
      }).then(unlisten => {
        if (isMounted) unlistenFn = unlisten;
        else unlisten();
      });
    });

    return () => {
      isMounted = false;
      if (unlistenFn) unlistenFn();
      if (debounceTimeout) {
        clearTimeout(debounceTimeout);
      }
    };
  }, []); // Empty deps - set up once and use refs for current values

  // The title-bar update indicator follows Rust's periodic check
  // (services/update_watch.rs): shortly after start, then every half hour.
  // This window may have mounted after a check went out (reopened from the
  // tray, a slow start), so it also reads the last answer Rust kept; an event
  // that arrives first is newer and wins.
  useEffect(() => {
    let active = true;
    let heard = false;
    let unlisten: (() => void) | undefined;
    const show = (status: BundleUpdateStatus) => {
      useAppStore.getState().setUpdateInfo(
        status.update_available
          ? {
              current_version: status.current_version,
              latest_version: status.latest_version,
              releases_behind: status.releases_behind ?? null,
            }
          : null,
      );
    };
    void listen<{ status: BundleUpdateStatus }>('update://status', (event) => {
      heard = true;
      show(event.payload.status);
    }).then(async (fn) => {
      if (!active) {
        fn();
        return;
      }
      unlisten = fn;
      const last = await lastUpdateStatus(false);
      if (active && !heard && last) show(last.status);
    });
    return () => {
      active = false;
      unlisten?.();
    };
  }, []);

  // Page main-thread lateness in the log once a minute, the drawing mode and
  // the restart offer after a GPU fallback, and the cached-art server's address.
  useEffect(() => {
    void ensureCacheFileServer();
    startPageHeartbeat();
    startChatLatencyReporter();
    return startGpuRecoveryWatch();
  }, []);

  // Warm the lazy VideoPlayer chunk once boot has settled, so the first stream
  // start doesn't pay the chunk-load latency on top of stream resolution.
  // Overlay menus prefetch on hover/focus only so unused menus hold zero RAM.
  useEffect(() => afterBoot(5000, () => {
    void import('./components/VideoPlayer');
  }), []);

  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsResizing(true);
  };

  const handleFsChatResizeMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    fsDragWidthRef.current = fsChatWidth;
    setFsDragWidth(fsChatWidth);
    setIsResizingFsChat(true);
  };

  const handleModLogsMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsResizingModLogs(true);
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      // Fullscreen Chat Resizing (SN-764)
      if (isResizingFsChat) {
        const rawWidth = fsChatSide === 'left' ? e.clientX : window.innerWidth - e.clientX;
        const maxWidth = Math.min(640, Math.max(240, window.innerWidth - 320));
        const clamped = Math.round(Math.max(240, Math.min(maxWidth, rawWidth)));
        fsDragWidthRef.current = clamped;
        setFsDragWidth(clamped);
      }
      // Chat Resizing
      else if (isResizing && containerRef.current) {
        const container = containerRef.current;
        const containerRect = container.getBoundingClientRect();

        if (chatPlacement === 'right' || chatPlacement === 'left') {
          // Left dock grows rightward from the left edge; right dock grows
          // leftward from the right edge.
          const newWidth = chatPlacement === 'left'
            ? e.clientX - containerRect.left
            : containerRect.right - e.clientX;
          const maxWidth = containerRect.width - 200;
          const clampedWidth = Math.max(250, Math.min(maxWidth, newWidth));
          setChatSize(clampedWidth);
          writeStoredChatSize(chatPlacement, clampedWidth);
        } else if (chatPlacement === 'bottom') {
          const newHeight = containerRect.bottom - e.clientY;
          const maxHeight = containerRect.height - 150;
          const clampedHeight = Math.max(150, Math.min(maxHeight, newHeight));
          setChatSize(clampedHeight);
          writeStoredChatSize(chatPlacement, clampedHeight);
        }
      } 
      // Mod Logs Resizing
      else if (isResizingModLogs) {
        // Mod Logs are always on the opposite side of chat.
        // If chat is Right, Mod Logs is bottom.
        // If chat is Bottom, Mod Logs is right.
        if (chatPlacement === 'right' || chatPlacement === 'left') {
          // Mod logs is at the bottom
          const newHeight = window.innerHeight - e.clientY;
          const clampedHeight = Math.max(150, Math.min(window.innerHeight - 200, newHeight));
          setModLogsSize(clampedHeight);
        } else if (chatPlacement === 'bottom') {
          // Mod logs is at the right
          const newWidth = window.innerWidth - e.clientX;
          const clampedWidth = Math.max(200, Math.min(800, newWidth));
          setModLogsSize(clampedWidth);
        }
      }
    };

    const handleMouseUp = () => {
      if (isResizingFsChat && fsDragWidthRef.current !== null) {
        const finalWidth = fsDragWidthRef.current;
        fsDragWidthRef.current = null;
        setFsDragWidth(null);
        setIsResizingFsChat(false);
        writeStoredChatSize('right', finalWidth);
        if (chatPlacement === 'right' || chatPlacement === 'left') {
          setChatSize(finalWidth);
        }
        const cur = useAppStore.getState().settings;
        void updateSettings({
          ...cur,
          fullscreen_chat: { ...cur.fullscreen_chat, width: finalWidth },
        });
      }
      setIsResizing(false);
      setIsResizingModLogs(false);
    };

    if (isResizing || isResizingModLogs || isResizingFsChat) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
      document.body.style.userSelect = 'none';
      
      if (isResizingFsChat) {
        document.body.style.cursor = 'ew-resize';
      } else if (isResizing) {
        document.body.style.cursor = (chatPlacement === 'right' || chatPlacement === 'left') ? 'ew-resize' : 'ns-resize';
      } else {
        document.body.style.cursor = chatPlacement === 'bottom' ? 'ew-resize' : 'ns-resize';
      }
    }

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
    };
  }, [isResizing, isResizingModLogs, isResizingFsChat, fsChatSide, chatPlacement, updateSettings]);

  // The chat pane, rendered identically at both docked layouts below. A
  // non-Twitch stream routes through MainProviderChat, which feeds ChatWidget
  // the same `channelOverride` seam MultiChat panes already use.
  //
  // MultiNook is the second caller: its active chat can be ANY tile, so the
  // provider comes from that slot rather than from `currentStream` (which still
  // describes whatever the solo player last had). Routing here, rather than
  // teaching ChatWidget about providers, is deliberate: a channelOverride inside
  // ChatWidget's MultiNook branch would also flip its hype-train source, its
  // VOD-replay gate and its popout header bits, none of which a grid tile wants.
  const activeTile = isMultiNookActive
    ? activeChatSlot(multiNookSlots, activeChatChannelId)
    : null;
  const activeTileProvider = activeTile?.provider ?? 'twitch';
  // A docked chat on screen takes the pane; MultiNook never sees it (the dock
  // sleeps there, see dockView).
  const { shown: dockedChat } = useDockView();
  // "Chat from": the streamer's chat panel comes from another of their
  // platforms than the one playing (their Twitch chat beside their YouTube
  // video). Live streams only: a VOD's chat is its own replay.
  const watchedProvider = currentStream ? streamProvider(currentStream) : 'twitch';
  const watchedLogin = currentStream?.user_login ?? '';
  const chatFromChoice = useChatFrom(
    watchedProvider,
    currentMediaType === 'live' && !isMultiNookActive ? watchedLogin : null,
  );
  const chatFromElsewhere =
    chatFromChoice &&
    !(chatFromChoice.provider === watchedProvider && chatFromChoice.channel.toLowerCase() === watchedLogin.toLowerCase())
      ? chatFromChoice
      : null;
  const dockChats = useChatDockStore((s) => s.chats);
  const globalSearchChannels = useMemo(
    () =>
      globalSearchOpen
        ? collectAppOpenSearchChannels({
            isMultiNookActive,
            multiNookSlots,
            streamUrl,
            currentMediaType,
            currentStream,
            watchedProvider,
            chatFromElsewhere,
            activeBlendCompanions: getActiveBlendCompanions(),
            dockChats,
            channelsInPopouts,
          })
        : [],
    [
      globalSearchOpen,
      isMultiNookActive,
      multiNookSlots,
      streamUrl,
      currentMediaType,
      currentStream,
      watchedProvider,
      chatFromElsewhere,
      dockChats,
      channelsInPopouts,
    ],
  );
  const handleGlobalSearchSelectHit = useCallback(
    (hit: ChatSearchHit) => {
      const st = useAppStore.getState();
      const nook = usemultiNookStore.getState();
      routeAppSearchHit(hit, {
        isHomeActive: st.isHomeActive,
        toggleHome: st.toggleHome,
        isPlayerFullscreen: st.isPlayerFullscreen,
        fsChatOpen: st.fsChatOpen,
        setFsChatOpen: (open: boolean) => useAppStore.setState({ fsChatOpen: open }),
        autoHideActive,
        chatRevealed,
        revealChat,
        isMultiNookActive: nook.isMultiNookActive,
        userChatHidden: nook.isChatHidden,
        nookSlicesHaveChat,
        toggleChatHidden: () => void nook.toggleChatHidden(),
        chatPlacement,
        isTheaterMode: st.isTheaterMode,
        addToast: (msg, type) => st.addToast(msg, type),
        multiNookSlots: nook.slots,
        setActiveChatChannelId: nook.setActiveChatChannelId,
        dockChats: useChatDockStore.getState().chats,
        chatKey,
        showDockedChat,
        requestSearchJump,
      });
    },
    [autoHideActive, chatRevealed, nookSlicesHaveChat, chatPlacement],
  );
  const chatPane =
    activeTile && activeTileProvider !== 'twitch' ? (
      <MainProviderChat
        provider={activeTileProvider}
        channel={activeTile.channelLogin}
        details={{
          user_id: activeTile.channelId,
          user_name: activeTile.channelName,
          title: activeTile.title,
          profile_image_url: activeTile.profileImageUrl,
          game_name: activeTile.gameName,
          started_at: activeTile.offline || activeTile.loadError ? undefined : activeTile.startedAt,
        }}
      />
    ) : dockedChat ? (
      <ChatDockPane key={chatKey(dockedChat)} chat={dockedChat} />
    ) : chatFromElsewhere ? (
      <ChatFromPane
        key={`${chatFromElsewhere.provider}:${chatFromElsewhere.channel}`}
        choice={chatFromElsewhere}
      />
    ) : !isMultiNookActive && currentStream && streamProvider(currentStream) !== 'twitch' ? (
      <MainProviderChat
        provider={streamProvider(currentStream)}
        channel={currentStream.user_login}
      />
    ) : (
      <ChatWidget />
    );

  // sn-app-shell: the hook a theme's light treatment paints onto (see
  // styles/theme-prism.css); the room every glass surface sits in.
  return (
    <div className="sn-app-shell relative flex flex-col h-screen bg-background">
      <ErrorBoundary
        componentName="TitleBar"
        reportToLogService
        fallbackRender={({ reset }) => (
          <div className="h-[40px] bg-glass-raised/0 backdrop-blur-md border-b border-borderSubtle flex items-center justify-center gap-3">
            <span className="text-textSecondary text-xs">Title bar error</span>
            <button
              type="button"
              onClick={reset}
              className="px-2 py-0.5 text-xs rounded bg-white/10 hover:bg-white/20 text-textPrimary transition-colors"
            >
              Reload bar
            </button>
          </div>
        )}
      >
        {/* The title bar is desktop window chrome: minimise/maximise/close, the
            drag region and the update pill. None of it means anything on a phone,
            and it costs ~40px of a screen that has little to spare. */}
        {!IS_MOBILE && <TitleBar />}
      </ErrorBoundary>
      {/* Dynamic Island lives at the app root (not inside the title bar) so it can
          lift above the Settings blur overlay; it pins itself to the top center. */}
      <ErrorBoundary componentName="DynamicIsland" fallback={null}>
        <DynamicIsland />
      </ErrorBoundary>
      <ErrorBoundary
        componentName="App"
        reportToLogService
        fallbackRender={({ reset }) => (
          <div className="flex flex-1 items-center justify-center bg-background">
            <div className="glass-panel text-center px-6 py-5 rounded-xl max-w-sm">
              <p className="text-textPrimary text-sm font-medium mb-1">Something went wrong</p>
              <p className="text-textSecondary text-xs mb-4">
                The main view ran into an unexpected error. You can recover without losing your session.
              </p>
              <div className="flex items-center justify-center gap-2">
                <button
                  onClick={reset}
                  className="glass-button text-white text-xs font-medium px-3 py-1.5 rounded-lg border border-white/10 hover:bg-white/10 transition-colors"
                >
                  Try again
                </button>
                <button
                  onClick={() => window.location.reload()}
                  className="text-textSecondary hover:text-white text-xs font-medium px-3 py-1.5 rounded-lg transition-colors"
                >
                  Reload app
                </button>
              </div>
            </div>
          </div>
        )}
      >
      <NookStageShownContext.Provider value={nookStageShown}>
      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar - only visible when stream is playing. Flips to the right edge
            when chat is docked left with reveal-on-hover, so the left edge belongs
            to the chat hover and the two don't fight over the same zone. */}
        {/* The sidebar is built around edge-hover reveal and drag-to-resize, both
            of which are mouse-only. Mobile navigation is a bottom tab bar instead
            (see MobileNav), driving the same store fields. */}
        {!IS_MOBILE && (
          <ErrorBoundary componentName="Sidebar">
            <Sidebar side={chatPlacement === 'left' && autoHideActive ? 'right' : 'left'} />
          </ErrorBoundary>
        )}

        {/* Main content area with Home/PIP support.
            `sn-content-layer` is the hook the sidebar's layering hangs off: with
            the sidebar pinned this becomes a card lifted above it, and with the
            sidebar overlaid it stays flat and the drawer does the lifting
            instead. See `html[data-sn-sidebar]` in globals.css. */}
        <div className="sn-content-layer flex-1 relative overflow-hidden">
          {/* Home View - shown when isHomeActive or no stream */}
          <AnimatePresence onExitComplete={onHomeExitComplete}>
            {(isHomeActive || (!streamUrl && !isLoading && !isMultiNookActive)) && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2, ease: "easeInOut" }}
                className={`absolute inset-0 z-40 ${streamUrl || isMultiNookActive ? 'sn-glass-veil' : 'bg-background'} ${nookStageShown ? 'sn-nookmas-stage' : ''}`}
                data-nookmas-peek={nookStageShown && nookPeekMode !== 'off' ? nookPeekMode : undefined}
              >
                {nookStageShown && (
                  <>
                    <NookCanvas mode="theme" stageShown={nookStageShown} className="absolute inset-0 z-0 pointer-events-none" />
                    <div
                      aria-hidden
                      className="absolute inset-0 z-0 pointer-events-none transition-opacity duration-500 ease-out"
                      style={{ backgroundColor: '#09090d', opacity: nookPeekMode !== 'off' ? 0 : 0.3 }}
                    />
                  </>
                )}
                <ErrorBoundary componentName="Home" reportToLogService resetKeys={[isHomeActive]}>
                  <Home />
                </ErrorBoundary>
                {nookStageShown && nookPeekMode !== 'off' && (
                  <div
                    role="button"
                    tabIndex={-1}
                    aria-label="Return to streams"
                    onClick={exitNookPeek}
                    className="absolute inset-0 z-30 flex items-end justify-center pb-6 cursor-pointer"
                  >
                    {nookPeekMode === 'manual' && (
                      <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-[13px] font-medium text-textPrimary bg-[#16161e]/92 border border-white/25 shadow-[0_8px_28px_rgba(0,0,0,0.7),inset_0_1px_0_rgba(255,255,255,0.16)] select-none pointer-events-none">
                        <span aria-hidden className="w-2 h-2 rounded-full bg-accent shadow-[0_0_8px_var(--color-accent)]" />
                        Scroll or click anywhere for streams
                      </span>
                    )}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Loading state when starting stream */}
          <AnimatePresence>
            {isLoading && !streamUrl && !isMultiNookActive && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="absolute inset-0 z-50 bg-black"
              >
                <LoadingWidget useFunnyMessages={true} />
              </motion.div>
            )}
          </AnimatePresence>

          {/* Stream/Chat View - kept mounted to preserve session */}
          <AnimatePresence>
            {(streamUrl || isMultiNookActive) && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2, ease: "easeInOut" }}
                // pt-10 reserves the title bar's 40px for everything in the
                // stream area: player, MultiNook grid, chat, mod logs.
                //
                // The bar floats over content rather than sitting in flow (see
                // TitleBar.tsx), which is right for Home, where the grid passing
                // behind the chrome is the effect. It is wrong for a player: a
                // stream is not a backdrop for our own toolbar, and the top of
                // the picture is where the streamer's own overlays live.
                //
                // So the decision is made per SURFACE rather than globally, and
                // this is the surface that wants the space back. Home is a
                // sibling of this element, not a child, so it is unaffected.
                //
                // It also keeps the aspect-ratio lock honest: the lock counts
                // the bar's row as chrome outside the video box, which is only
                // true while something actually reserves it.
                //
                // Stream-only full screen and "Title bar auto-hide" tuck the
                // bar away, so nothing is reserved and the player and
                // chat run to the top edge. The bar overlays them when it comes
                // back; revealing it never moves anything.
                className={`flex flex-1 h-full overflow-hidden ${IS_MOBILE || titleBarAutoHides ? '' : 'pt-10'} ${
                  settings.show_mod_logs && chatPlacement !== 'hidden'
                    ? (isSideChat ? 'flex-col' : 'flex-row')
                    : (chatPlacement === 'bottom' ? 'flex-col' : 'flex-row')
                } ${isHomeActive ? 'pointer-events-none' : ''}`}
              >
                
                {/* Video & Chat Container */}
                <div 
                  ref={containerRef}
                  // Marker for the mobile layout layer: on a phone in portrait
                  // the first child (the player) is pinned to a 16:9 band and the
                  // chat panel takes the rest. See src/styles/mobile.css.
                  data-sn-stream-container=""
                  // Vertical screens: the player takes a 16:9 band of this
                  // box's width and chat the rest (globals.css). A MultiNook
                  // grid adds its toolbar on top, so its tile still gets 16:9.
                  // A MultiNook with its shared chat hidden (Hide chat, or
                  // Sliced's own chats) has nothing to stack: the grid fills
                  // the window, since the rule would hold it in the band above
                  // a still-mounted, zero-height panel and leave the rest blank.
                  data-sn-vertical={
                    isVerticalLayout && !(isMultiNookActive && isChatHidden)
                      ? (isMultiNookActive ? 'nook' : '')
                      : undefined
                  }
                  className={`flex flex-1 h-full overflow-hidden relative ${chatPlacement === 'bottom' ? 'flex-col' : 'flex-row'}`}
                >
                  <ChannelAboutReveal
                    enabled={!isMultiNookActive && (currentMediaType === 'live' || currentMediaType === 'video' || currentMediaType === 'offline_chat') && !!currentStream?.user_login}
                    channelLogin={currentStream?.user_login}
                  >
                    <AnimatePresence mode="wait">
                      {isMultiNookActive ? (
                        <motion.div 
                          key="multinook"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          transition={{ duration: 0.15 }}
                          className="w-full h-full absolute inset-0"
                        >
                          <ErrorBoundary componentName="MultiNook" reportToLogService>
                            <Suspense fallback={null}>
                              <MultiNookView />
                            </Suspense>
                          </ErrorBoundary>
                        </motion.div>
                      ) : (
                        <motion.div 
                          key="videoplayer"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          transition={{ duration: 0.15 }}
                          className="w-full h-full absolute inset-0"
                        >
                          <ErrorBoundary componentName="Video" reportToLogService resetKeys={[streamUrl]}>
                            <Suspense fallback={null}>
                              <VideoPlayer key={streamUrl} />
                            </Suspense>
                          </ErrorBoundary>
                        </motion.div>
                      )}
                    </AnimatePresence>
                    <AnimatePresence>
                      {isLoading && (
                        <motion.div
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          transition={{ duration: 0.2 }}
                          className="absolute inset-0 z-20"
                        >
                          <LoadingWidget useFunnyMessages={true} />
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </ChannelAboutReveal>
                  {/* Chat (see chatPanelShown for what puts it on screen). */}
                  {chatPanelShown && (
                    autoHideActive ? (
                      // Reveal-on-hover (side docks only): a thin edge handle is
                      // always visible; hovering the wrapper slides the chat out
                      // (width 0 -> chatSize) and the flex-1 video shrinks to make
                      // room in real time. For the LEFT dock, order-first + reverse
                      // put the wrapper on the left with the handle on the video side.
                      <div
                        className={`relative flex h-full flex-shrink-0 ${chatPlacement === 'left' ? 'order-first flex-row-reverse' : 'flex-row'}`}
                        onMouseEnter={revealChat}
                        onMouseLeave={hideChatSoon}
                      >
                        {/* Wider INVISIBLE hover-catch so the chat reveals before
                            you reach the very edge. Absolute (no reserved flex
                            space) and only while collapsed; it overlays the video
                            edge. Tune the width to taste. */}
                        {!chatRevealed && (
                          <div
                            aria-hidden="true"
                            onMouseEnter={revealChat}
                            className={`absolute ${titleBarAutoHides ? 'top-10' : 'top-0'} bottom-0 z-20 ${chatPlacement === 'left' ? 'left-0' : 'right-0'}`}
                            style={{ width: 24 }}
                          />
                        )}
                        <div
                          aria-hidden="true"
                          className={`h-full w-1.5 flex-shrink-0 cursor-pointer transition-colors ${chatRevealed ? 'bg-borderLight' : 'bg-borderLight/50 hover:bg-accent/70'}`}
                        />
                        {/* "Hover here for chat" cue, pinned to the docked edge and
                            shown only while collapsed (mirrors the About reveal hint).
                            pointer-events-none so the wider catch zone behind it still
                            gets the hover. */}
                        {!chatRevealed && (
                          <div
                            aria-hidden="true"
                            className={`pointer-events-none absolute top-1/2 z-20 flex -translate-y-1/2 items-center justify-center rounded-full border border-white/10 bg-glass-ink/40 p-1 text-white/70 backdrop-blur-sm ${chatPlacement === 'left' ? 'left-1.5' : 'right-1.5'}`}
                          >
                            {chatPlacement === 'left' ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
                          </div>
                        )}
                        <motion.div
                          data-chat-clip-host=""
                          animate={{ width: chatRevealed ? chatSize : 0 }}
                          transition={{ type: 'spring', stiffness: 350, damping: 30 }}
                          className="h-full flex-shrink-0 overflow-hidden bg-background"
                        >
                          <div
                            {...fsPanelLift}
                            className={`h-full flex flex-col transition-[padding-top] duration-200 ${titleBarAutoHides && titleBarAutoRevealed ? 'pt-10' : ''} ${fsPanelClass}`}
                            style={fsPanelVars ?? { width: `${chatSize}px` }}
                          >
                            {fsOverlayActive && (
                              <div
                                onMouseDown={handleFsChatResizeMouseDown}
                                aria-label="Drag to resize full screen chat"
                                className={`group absolute top-0 bottom-0 z-30 flex w-1.5 cursor-ew-resize items-center justify-center ${
                                  fsChatSide === 'left' ? 'right-0' : 'left-0'
                                }`}
                              >
                                <div
                                  className={`h-full w-px transition-colors group-hover:bg-accent ${
                                    isResizingFsChat ? 'bg-accent' : 'bg-transparent'
                                  }`}
                                />
                              </div>
                            )}
                            {isMultiNookActive && <Suspense fallback={null}><MultiNookChatSwitcher /></Suspense>}
                            <div className="flex-1 overflow-hidden relative">
                              <ErrorBoundary componentName="Chat" reportToLogService resetKeys={[streamUrl, currentMediaType]}>
                                {chatPane}
                              </ErrorBoundary>
                            </div>
                          </div>
                        </motion.div>
                      </div>
                    ) : (
                    <motion.div
                      data-chat-clip-host=""
                      // The panel opens along ONE axis (width when docked left/right,
                      // height when docked bottom) and must fill the other. Drive
                      // BOTH axes: if the fill axis is left undefined, Framer keeps
                      // the inline size it wrote while the panel was on the other
                      // edge, so after a bottom→right switch the panel stays stuck
                      // at its old height and never refills the column. Pinning the
                      // fill axis to '100%' forces it back to the container size.
                      initial={{ opacity: 0, width: isSideChat ? 0 : '100%', height: chatPlacement === 'bottom' ? 0 : '100%' }}
                      animate={{
                        opacity: (isMultiNookActive && isChatHidden) ? 0 : 1,
                        width: isSideChat ? ((isMultiNookActive && isChatHidden) ? 0 : 'auto') : '100%',
                        height: chatPlacement === 'bottom' ? ((isMultiNookActive && isChatHidden) ? 0 : 'auto') : '100%'
                      }}
                      transition={panelSnap ? { duration: 0 } : { type: "spring", stiffness: 350, damping: 25 }}
                      // Left dock reverses the children so the resize separator sits
                      // on the video-facing (right) side of the chat, and order-first
                      // moves the whole panel ahead of the video.
                      className={`flex flex-shrink-0 ${chatPlacement === 'bottom' ? 'flex-col' : chatPlacement === 'left' ? 'flex-row-reverse order-first' : 'flex-row'}`}
                      style={{ overflow: 'hidden' }}
                    >
                      <Tooltip content={isSideChat ? 'Drag to resize chat width' : 'Drag to resize chat height'} delay={100}>
                        {/* 4px invisible grab area keeps dragging easy; the
                            visible separator is a single 1px hairline. */}
                        <div
                          onMouseDown={handleMouseDown}
                          className={`
                            group flex items-center justify-center flex-shrink-0 z-10
                            ${isSideChat ? 'w-1 cursor-ew-resize' : 'h-1 cursor-ns-resize'}
                            ${fsOverlayActive || isVerticalLayout ? 'hidden' : ''}
                          `}
                        >
                          <div
                            className={`
                              ${isSideChat ? 'w-px h-full' : 'h-px w-full'}
                              bg-borderLight group-hover:bg-accent transition-colors
                              ${isResizing ? 'bg-accent' : ''}
                            `}
                          />
                        </div>
                      </Tooltip>
                      <div
                        data-chat-panel="true"
                        {...fsPanelLift}
                        className={`flex-shrink-0 flex flex-col h-full overflow-hidden bg-background ${fsPanelClass}`}
                        // Vertical screens: no drag size, chat fills the column.
                        style={fsPanelVars ?? (isVerticalLayout ? { height: 'auto', flex: '1 1 0%', minHeight: 0 } : { [isSideChat ? 'width' : 'height']: `${chatSize}px` })}
                      >
                        {fsOverlayActive && (
                          <div
                            onMouseDown={handleFsChatResizeMouseDown}
                            aria-label="Drag to resize full screen chat"
                            className={`group absolute top-0 bottom-0 z-30 flex w-1.5 cursor-ew-resize items-center justify-center ${
                              fsChatSide === 'left' ? 'right-0' : 'left-0'
                            }`}
                          >
                            <div
                              className={`h-full w-px transition-colors group-hover:bg-accent ${
                                isResizingFsChat ? 'bg-accent' : 'bg-transparent'
                              }`}
                            />
                          </div>
                        )}
                        {isMultiNookActive && <Suspense fallback={null}><MultiNookChatSwitcher /></Suspense>}
                        <div className="flex-1 overflow-hidden relative">
                          <ErrorBoundary componentName="Chat" reportToLogService resetKeys={[streamUrl, currentMediaType]}>
                            {chatPane}
                          </ErrorBoundary>
                        </div>
                      </div>
                    </motion.div>
                    )
                  )}
                </div>

                {/* Mod Logs Panel */}
                <AnimatePresence>
                  {settings.show_mod_logs && (
                    <motion.div
                      initial={{ opacity: 0, [isSideChat ? 'height' : 'width']: 0 }}
                      animate={{ opacity: 1, [isSideChat ? 'height' : 'width']: modLogsSize + 4 }}
                      exit={{ opacity: 0, [isSideChat ? 'height' : 'width']: 0 }}
                      transition={isResizingModLogs ? { duration: 0 } : { type: 'spring', stiffness: 350, damping: 30 }}
                      className={`flex ${isSideChat ? 'flex-col' : 'flex-row'} flex-shrink-0 relative overflow-hidden`}
                    >
                      {/* Resizer */}
                      <Tooltip content={isSideChat ? 'Drag to resize mod logs height' : 'Drag to resize mod logs width'} delay={100}>
                        {/* 4px invisible grab area keeps dragging easy; the
                            visible separator is a single 1px hairline. */}
                        <div
                          onMouseDown={handleModLogsMouseDown}
                          className={`
                            group flex items-center justify-center flex-shrink-0 z-10
                            ${isSideChat ? 'h-1 cursor-ns-resize w-full' : 'w-1 cursor-ew-resize h-full'}
                          `}
                        >
                          <div
                            className={`
                              ${isSideChat ? 'h-px w-full' : 'w-px h-full'}
                              bg-borderLight group-hover:bg-accent transition-colors
                              ${isResizingModLogs ? 'bg-accent' : ''}
                            `}
                          />
                        </div>
                      </Tooltip>
                      <div
                        className="bg-background overflow-hidden relative"
                        style={{
                          [isSideChat ? 'height' : 'width']: `${modLogsSize}px`
                        }}
                      >
                         <ErrorBoundary componentName="Mod Logs" reportToLogService>
                           <ModLogsWidget onOpenSettings={() => openSettings('Moderation')} />
                         </ErrorBoundary>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
      </NookStageShownContext.Provider>
      </ErrorBoundary>
      {/* Bottom tab bar replaces the desktop Sidebar on phones. Rendered as a
          sibling of the main content inside the h-screen column so it always
          holds the bottom edge, and hidden while booting so it does not appear
          over the splash. */}
      {IS_MOBILE && !isBooting && (
        <ErrorBoundary componentName="MobileNav">
          <MobileNav />
        </ErrorBoundary>
      )}
      {/* Boot overlay — sits above the home screen from launch until the initial
          auth check resolves, then fades out so home eases in. Without it the
          logged-out nav and empty state flash for a beat before stored
          credentials are verified. Starts below the 40px title bar so window
          controls stay live while booting. */}
      <AnimatePresence>
        {isBooting && (
          <motion.div
            initial={{ opacity: 1 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45, ease: 'easeInOut' }}
            className="fixed inset-x-0 bottom-0 top-[40px] z-[55] flex items-center justify-center sn-glass-veil [--veil-clear:10%]"
          >
            <LoadingWidget fullScreen={false} message="Loading StreamNook" />
          </motion.div>
        )}
      </AnimatePresence>
      {settingsEverOpened && <Suspense fallback={null}><SettingsDialog /></Suspense>}
      {profileViewerEverOpened && <Suspense fallback={null}><OwnProfilePreview /></Suspense>}
      {dropsEverOpened && <Suspense fallback={null}><DropsOverlay /></Suspense>}
      {marketplaceEverOpened && <Suspense fallback={null}><MarketplaceOverlay /></Suspense>}
      <DropProgressController />
      {emoteSetsEverOpened && <Suspense fallback={null}><EmoteSetsOverlay /></Suspense>}
      <EmoteSpotlight />
      <BadgeSpotlightHost />

      {profileModalUser && (
        <Suspense fallback={null}>
          <SearchProfileModal
            user={profileModalUser}
            onClose={() => setProfileModalUser(null)}
          />
        </Suspense>
      )}
      <BadgeDetailSlot
        selectedBadge={selectedBadge}
        setSelectedBadge={setSelectedBadge}
        showBadgesOverlay={showBadgesOverlay}
        setShowBadgesOverlay={setShowBadgesOverlay}
        overlayInitial={{
          paintId: badgesOverlayInitialPaintId,
          badgeId: badgesOverlayInitialBadgeId,
          streamNook: badgesOverlayInitialStreamNook,
          target: badgesOverlayInitialTarget,
        }}
        onRetryBadgeLink={retryBadgeLink}
      />
      <AnimatePresence>
        {showChangelog && changelogVersion && (
          <Suspense fallback={null}>
            <ChangelogOverlay
              version={changelogVersion}
              onClose={handleChangelogClose}
            />
          </Suspense>
        )}
      </AnimatePresence>
      <WhispersWidget
        isOpen={showWhispersOverlay}
        onClose={() => setShowWhispersOverlay(false)}
      />
      <SongsPanelHost />
      <MyClipsPanelHost />
      <PluginRuntimeBridge />
      <PluginUiHost />
      <PluginUpdatesChecker />
      <PluginUpdatesHost />
      <PluginOverlayOutlet />
      {setupWizardEverOpened && (
        <Suspense fallback={null}>
          <SetupWizard
            isOpen={showSetupWizard}
            onClose={() => setShowSetupWizard(false)}
          />
        </Suspense>
      )}
      {settings.setup_complete && !showSetupWizard && <AnnouncementsBanner />}
      <ToastManager />
      <DeviceLoginOverlay />
      <EntitlementUnlockNote />
      {commandPaletteEverOpened && <Suspense fallback={null}><CommandPalette /></Suspense>}
      {!IS_MOBILE && (
        <GlobalChatSearchModal
          open={globalSearchOpen}
          onClose={() => setGlobalSearchOpen(false)}
          openChannels={globalSearchChannels}
          onSelectHit={handleGlobalSearchSelectHit}
        />
      )}
      <InputContextMenuHost />
      {/* The Recap story: z-[100] under ClipModal's z-[200]. Home's own
          visibility expression, so a stream, MultiNook, a raid or a link
          taking over closes it. */}
      <RecapStoryHost
        homeVisible={isHomeActive || (!streamUrl && !isLoading && !isMultiNookActive)}
        changelogOpen={showChangelog}
      />
      {clipModalEverOpened && <Suspense fallback={null}><ClipModal /></Suspense>}
      {clipEditorEverOpened && <Suspense fallback={null}><ClipEditor /></Suspense>}
      <TwitchOverlay />
    </div>
  );
}

export default App;

