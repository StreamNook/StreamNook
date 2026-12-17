// BlendedChatPane — one continuous, time-ordered feed merging EVERY open source
// in a MultiChat window (e.g. a streamer's Twitch chat + their Kick chat, or two
// Twitch channels). Each message keeps its own rendering (baked emote segments +
// native badges) and is prefixed with its source provider's logo (ChatMessageList
// `showSource`). Emotes are resolved at parse time in Rust, so a mixed-source
// array needs no per-message emote context — we pass `emotes={null}`.
//
// The composer sends to any subset of the blended sources, chosen from a themed
// checkbox picker grouped by provider: tick a whole provider or individual
// channels, then one send fans out to every ticked channel.

import { useCallback, useEffect, useId, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import ChatMessageList from '../ChatMessageList';
import { ProviderLogo } from '../ProviderLogo';
import { subscribeOwnLines, useChatConnectionStore } from '../../stores/chatConnectionStore';
import { useChatUserStore } from '../../stores/chatUserStore';
import { parseKey, sliceLookupKey, twitchRoomLogin } from '../../utils/providerKey';
import { invoke } from '@tauri-apps/api/core';
import { DesktopPins } from '../mentions/DesktopPins';
import type { PinRoomRef } from '../../utils/pinSurfaces';
import { MentionContextCard } from '../mentions/MentionContextCard';
import type { HypeTrainData, MentionEntry, MentionPin } from '../../types';
import { openProfilePopup } from '../../utils/openProfilePopup';
import { chatBackgroundAttr } from '../../utils/chatBackground';
import { PROVIDERS, PROVIDER_IDS, type ProviderId } from '../../types/providers';
import { parseMessage, type BackendChatMessage } from '../../services/twitchChat';
import { sendToSource, sourceKeyOf, sourceProviderOf, SourceSendRefused, sourceRefusedNote } from '../../utils/sendToSource';
import { useBlendedChatSource } from '../../hooks/useBlendedChatSource';
import { useAutoTranslateFeed } from '../../hooks/useAutoTranslateFeed';
import { BLENDED_AUTO_TRANSLATE_KEY } from '../../utils/chatTranslation';
import { useChatRestrictions } from '../../hooks/useChatRestriction';
import { useTwitchSlowModes } from '../../hooks/useTwitchSlowMode';
import { isPacedChatLine, TwitchSlowModeError } from '../../stores/chatSlowModeStore';
import { useAppStore } from '../../stores/AppStore';
import {
  passesLocalViews,
  useLocalChatViewStore,
  useLocalViewFilterIds,
} from '../../stores/localChatViewStore';
import {
  onSearchJump,
  takeSearchJump,
  type ChatSearchJumpOutcome,
} from '../../stores/chatSearchJumpStore';
import { registerChatSearchController } from '../../keybindings/chatSearchController';
import ChatFilterPopover from '../chat/ChatFilterPopover';
import ChatFilterStrip from '../chat/ChatFilterStrip';
import ChatTranslateButton from '../chat/ChatTranslateButton';
import ChatProfilePopover from '../chat/ChatProfilePopover';
import ChatIdentityPopover from '../chat/ChatIdentityPopover';
import { ChatProfileProvider } from '../chat/ChatProfileContext';
import {
  useChatProfileControl,
  useEffectiveChatSettings,
} from '../chat/chatProfileContextStore';
import { switchActiveChatProfile } from '../../stores/chatProfileStore';
import { passesProfileFilters } from '../../utils/chatProfiles';
import ChatSearchBar from '../chat/ChatSearchBar';
import { classifySearchJumpOutcome } from '../chat/globalSearchRouting';
import { projectMessageRepeats } from '../../utils/messageRepeat';
import { isHiddenEvent, isModActionRow } from '../../utils/chatEvents';
import { useStreamerMode } from '../../utils/streamerMode';
import { initializeBadgeCache } from '../../services/twitchBadges';
import { usePlatformAccountStore } from '../../stores/platformAccountStore';
import { ChatOverlayStack } from '../chat/ChatOverlayStack';
import { HypeStackCard } from '../chat/HypeStackCard';
import { useChatTopStack, type StackKind } from '../chat/chatTopStack';
import { jumpTarget } from '../chat/stackSpacer';
import { useBlendedHypeTrains } from './useBlendedHypeTrains';
import { Logger } from '../../utils/logger';
import { Tooltip } from '../ui/Tooltip';
import { isImeComposing } from '../../utils/imeComposing';
import { useOutsidePress } from '../../hooks/useOutsidePress';
import { CheerBar } from '../chat/CheerBar';
import { TimeoutDetails } from '../chat/TimeoutDetails';
import { ReplyContextCard } from '../chat/ReplyContextCard';
import { CaretDown, MagnifyingGlass, PaperPlaneTilt, WarningCircle } from 'phosphor-react';
import { useCheerPromptStore } from '../../stores/cheerPromptStore';
import { openBadgeInfo } from '../../stores/badgeSpotlightStore';
import { twitchRowBadgeRef, type TwitchRowBadgeInfo } from '../../utils/badgeSpotlight';
import { t as translate, useT } from '../../i18n';
import { useFormat } from '../../i18n/format';

interface BlendedChannel {
  channel: string;
  provider?: ProviderId;
  channelName: string;
}

const noop = () => {};
const NO_TRAINS: readonly HypeTrainData[] = [];
const HYPE_ONLY: readonly StackKind[] = ['hype'];

// Minimum spacing between pause/resume transitions (mirrors ChatWidget's
// PAUSE_SETTLE_MS): real gestures are hundreds of ms apart, so this is invisible,
// but it caps the machine-speed scroll/auto-scroll oscillation a fast chat produces.
// `force` transitions (Resume button, reply-jump) bypass it.
const PAUSE_SETTLE_MS = 120;
/** The list's own top room (what it reserved before the stack floated over it): the stack's
 *  drawn bottom raises it, an empty stack never takes it away. */
const BLENDED_TOP_INSET_PX = 40;

// The provider/key helpers and the send router are shared with the main chat
// panel (utils/sendToSource), so both surfaces route a reply the same way.
const provOf = sourceProviderOf;
const sourceKey = sourceKeyOf;

// Small themed checkbox (checked / indeterminate / empty).
function Check({ checked, indeterminate }: { checked: boolean; indeterminate?: boolean }) {
  const on = checked || indeterminate;
  return (
    <span
      className="flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border transition-colors"
      style={{
        borderColor: on ? 'var(--color-accent)' : 'rgba(255,255,255,0.25)',
        backgroundColor: on ? 'var(--color-accent)' : 'transparent',
      }}
    >
      {checked ? (
        <svg className="h-3 w-3 text-black" viewBox="0 0 20 20" fill="currentColor">
          <path
            fillRule="evenodd"
            d="M16.7 5.3a1 1 0 010 1.42l-7.5 7.5a1 1 0 01-1.42 0L3.3 9.74a1 1 0 011.42-1.42l3.07 3.07 6.79-6.79a1 1 0 011.42 0z"
            clipRule="evenodd"
          />
        </svg>
      ) : indeterminate ? (
        <span className="h-[2px] w-2 rounded bg-black" />
      ) : null}
    </span>
  );
}

function BlendedChatPaneInner({
  channels,
  readOnly = false,
  transparent = false,
  pins = false,
  hoverPauseOff = false,
}: {
  channels: BlendedChannel[];
  /** The overlay window's click-through: hover pause takes no input (its band
   *  stays, so no row moves). */
  hoverPauseOff?: boolean;
  /** The MultiChat host's blended chat registers as the `blended` pin surface
   *  (SN-284). The click-through overlay window never passes it: it shows no
   *  pins and reports no surface. */
  pins?: boolean;
  /** No composer: the overlay window is a viewer, not a place to type. */
  readOnly?: boolean;
  /** No own background: the host paints the (glass) ground. */
  transparent?: boolean;
}) {
  const t = useT();
  const fmt = useFormat();
  // The merge itself is shared with the main chat panel (hooks/useBlendedChatSource),
  // so both surfaces order, dedupe and reconcile a multi-source feed identically.
  const [paused, setPaused] = useState(false);
  const {
    messages,
    deletedMessageIds,
    clearedUserContexts,
    renderToken: revision,
    sourceRef: idToChannelRef,
    seqRef,
  } = useBlendedChatSource(channels, paused);

  // Twitch Hype Trains across the blended Twitch sources (blended mounts no per-pane
  // poller, so this drives both the banner here and the activity-feed rows).
  const hypeTrains = useBlendedHypeTrains(channels);
  const [feedEl, setFeedEl] = useState<HTMLElement | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const searchOpenRef = useRef(false);
  useEffect(() => {
    searchOpenRef.current = searchOpen;
  }, [searchOpen]);
  const [blendedFilterId, setBlendedFilterId] = useState<string | null>(null);
  const blendedFilterIds = useLocalViewFilterIds(readOnly ? null : 'blended');
  const topStack = useChatTopStack(feedEl, {
    surface: 'blended',
    only: searchOpen ? HYPE_ONLY : undefined,
  });
  const [stackBottom, setStackBottom] = useState(0);
  const stackBottomRef = useRef(0);
  useEffect(() => {
    stackBottomRef.current = stackBottom;
  }, [stackBottom]);
  const effectiveChat = useEffectiveChatSettings();
  const { profile: activeProfile } = useChatProfileControl();
  const showHypeTrain = effectiveChat.showHypeTrain;
  const trainList = useMemo(() => [...hypeTrains.values()], [hypeTrains]);
  const localViews = useLocalChatViewStore((s) => s.views);
  const repeatSettings = effectiveChat.messageRepeat;
  const currentUser = useAppStore((s) => s.currentUser);
  const connectedKickLogin = usePlatformAccountStore((s) =>
    s.kick.connected ? (s.kick.name?.toLowerCase() ?? null) : null,
  );
  const deletedStyle = effectiveChat.chatDesign?.deleted_message_style ?? 'strikethrough';
  const hideSharedChat = effectiveChat.chatDesign?.hide_shared_chat ?? false;
  const chatBackground = chatBackgroundAttr(effectiveChat.chatDesign?.chat_background);
  const hiddenEvents = effectiveChat.hiddenProviderEvents;
  const showModMessages = effectiveChat.showModMessages;
  const streamerModeActive = useStreamerMode((st) => st.active);
  const blendedSliceKeys = useMemo(
    () => channels.map((c) => sliceLookupKey(provOf(c), c.channel)),
    [channels],
  );
  const modSliceKeysSig = useChatConnectionStore((s) =>
    blendedSliceKeys
      .filter((key) => {
        const slice = s.channels.get(key);
        const badges = slice?.userBadges ?? slice?.userBadgesFromIrc ?? '';
        return /\bmoderator\/|\bbroadcaster\/|\bglobal_mod\//.test(badges);
      })
      .join('\0'),
  );
  const modSliceKeys = useMemo(
    () => new Set(modSliceKeysSig ? modSliceKeysSig.split('\0') : []),
    [modSliceKeysSig],
  );
  const isModeratorForChannel = useCallback(
    (channelKey: string) => modSliceKeys.has(channelKey),
    [modSliceKeys],
  );
  const isLocalR9kForChannel = useCallback(
    (channelKey: string) => (localViews[channelKey] ?? []).includes('r9k'),
    [localViews],
  );
  const isRowHidden = useCallback(
    (m: BackendChatMessage): boolean => {
      if (isHiddenEvent(m, hiddenEvents)) return true;
      if (!showModMessages && isModActionRow(m)) return true;
      if (deletedStyle === 'hidden' && m.id) {
        if (deletedMessageIds.has(m.id)) return true;
        const entry = m.user_id ? clearedUserContexts.get(m.user_id) : undefined;
        if (entry?.affectedMessageIds.has(m.id)) return true;
      }
      if (streamerModeActive && m.metadata?.suspicious === 'restricted') return true;
      if (hideSharedChat) {
        const srcRoom = m.tags?.['source-room-id'];
        const curRoom = m.tags?.['room-id'];
        if (srcRoom && curRoom && srcRoom !== curRoom) return true;
      }
      return false;
    },
    [
      hiddenEvents,
      showModMessages,
      deletedStyle,
      deletedMessageIds,
      clearedUserContexts,
      streamerModeActive,
      hideSharedChat,
    ],
  );
  const viewerUserId = currentUser?.user_id ?? null;
  const viewerLogin = (currentUser?.login || currentUser?.username)?.toLowerCase() ?? null;
  const filteredMessages = useMemo(() => {
    let base = messages;
    if (!readOnly) {
      if (blendedFilterId) {
        base = base.filter(
          (m) => typeof m !== 'string' && Boolean(m.metadata?.filter_ids?.includes(blendedFilterId)),
        );
      }
      if (blendedFilterIds.length > 0) {
        base = base.filter((m) => passesLocalViews(m, blendedFilterIds));
      }
    }
    if (
      effectiveChat.profileFilterIds.length === 0 &&
      !effectiveChat.profileSavedFilterId
    ) {
      return base;
    }
    return base.filter((m) => passesProfileFilters(m, effectiveChat));
  }, [readOnly, messages, blendedFilterId, blendedFilterIds, effectiveChat]);
  const repeatProjection = useMemo(
    () =>
      projectMessageRepeats(filteredMessages, {
        settings: repeatSettings,
        perChannel: true,
        isModeratorForChannel,
        isLocalR9kForChannel,
        viewerUserId,
        viewerLogin,
        kickViewerLogin: connectedKickLogin,
        isRowHidden,
      }),
    [
      filteredMessages,
      repeatSettings,
      isModeratorForChannel,
      isLocalR9kForChannel,
      viewerUserId,
      viewerLogin,
      connectedKickLogin,
      isRowHidden,
    ],
  );
  const visibleMessagesRef = useRef(repeatProjection.visible);
  useEffect(() => {
    visibleMessagesRef.current = repeatProjection.visible;
  }, [repeatProjection.visible]);

  useAutoTranslateFeed({
    messages: repeatProjection.visible,
    channelKey: BLENDED_AUTO_TRANSLATE_KEY,
    isBlended: true,
    disabled: readOnly,
  });

  // Stable view of the current feed + source map for the row callbacks, so those
  // callbacks keep a fixed identity (they read the ref) and don't defeat the row
  // memo by changing every tick.
  const messagesRef = useRef(messages);
  messagesRef.current = messages;

  const getMessageId = useCallback(
    (m: string | BackendChatMessage) => (typeof m === 'string' ? m.match(/(?:^@|;)id=([^;]+)/)?.[1] ?? null : m.id),
    [],
  );

  // The blended pane renders ChatMessage directly, bypassing ChatWidget — which is what
  // normally loads chatter cosmetics (7TV paint/badge + third-party badges) into
  // chatUserStore AND populates the Twitch badge metadata (global mod/staff/turbo +
  // per-channel subscriber/bits) that parseBadges reads. In its own popout window those
  // module caches start empty, so without doing it here the merged feed shows only
  // baked-URL badges (Kick/YouTube) and no Twitch native or 7TV badges/paints.
  //
  // Global Twitch badges load once up front (cheap, disk-cached). Channel badges +
  // chatter cosmetics resolve as each NEW message/chatter is first seen; addUser dedupes
  // and fetches once per user, with the same provider namespacing ChatWidget uses.
  useEffect(() => {
    void initializeBadgeCache();
  }, []);
  const cosmeticsSeenRef = useRef<Set<string>>(new Set());
  const badgeChannelsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    const addUser = useChatUserStore.getState().addUser;
    const seen = cosmeticsSeenRef.current;
    for (const m of messages) {
      const mid = getMessageId(m);
      if (!mid || seen.has(mid)) continue;
      seen.add(mid);
      let userId: string | undefined;
      let username: string | undefined;
      let displayName: string | undefined;
      let color: string | undefined;
      let provider: ProviderId = 'twitch';
      let channelId: string | undefined;
      let channelName = '';
      if (typeof m === 'string') {
        const parsed = parseMessage(m);
        userId = parsed.tags.get('user-id');
        username = parsed.username;
        displayName = parsed.tags.get('display-name') || parsed.username;
        color = parsed.color;
        channelId = parsed.tags.get('source-room-id') || parsed.tags.get('room-id');
      } else {
        userId = m.tags?.['user-id'] || m.user_id;
        username = m.username;
        displayName = m.display_name || m.username;
        color = m.color;
        provider = (m.provider as ProviderId) || 'twitch';
        channelId = m.tags?.['source-room-id'] || m.tags?.['room-id'];
        channelName = m.channel ? parseKey(m.channel).channel : '';
      }
      // Load this Twitch channel's subscriber/bits badge set once (global set is
      // already warming from the mount effect above).
      if (provider === 'twitch' && channelId && !badgeChannelsRef.current.has(channelId)) {
        badgeChannelsRef.current.add(channelId);
        void initializeBadgeCache(channelId);
      }
      if (!userId || !username) continue;
      addUser(
        {
          userId: provider === 'twitch' ? userId : `${provider}:${userId}`,
          username,
          displayName: displayName || username,
          color: color || '#9147FF',
        },
        channelId ? { channelId, channelName } : undefined,
      );
    }
    // Bound the seen set to messages still present (slices are capped).
    if (seen.size > messages.length * 2 + 128) {
      const present = new Set(
        messages.map((m) => getMessageId(m)).filter((id): id is string => !!id),
      );
      for (const id of seen) if (!present.has(id)) seen.delete(id);
    }
  }, [messages, getMessageId]);

  const paneRef = useRef<HTMLDivElement>(null);

  // Pause, mirroring ChatWidget's stable implementation: one rate-limited mutator +
  // grace periods stop the rapid pause/resume flapping a fast chat would otherwise
  // produce. `pausedRef` mirrors the state for synchronous reads in the scroll
  // handlers; `pausedAtSeqRef` snapshots the arrival counter on the pause edge for the
  // exact "N new" count. The `paused` state itself is declared above the merge,
  // which needs it to stop trimming while the reader is scrolled up.
  const pausedRef = useRef(false);
  const lastPauseToggleRef = useRef(0);
  const lastResumeTimeRef = useRef(0);
  const lastNavTimeRef = useRef(0);
  const mountTimeRef = useRef(0);
  const pausedAtSeqRef = useRef(0);
  // Rows a hover pause drew below the reader when a scroll ended it: the pause
  // edge counts from before them, so "N new" includes them.
  const carryRef = useRef(0);
  useEffect(() => {
    mountTimeRef.current = Date.now();
  }, []);
  // The merged list's own glide to the live bottom (ChatMessageList fills it).
  const listScrollToBottomRef = useRef<(() => void) | null>(null);
  const setChatPaused = useCallback(
    (next: boolean, opts?: { force?: boolean; scrollToBottom?: boolean }) => {
      if (pausedRef.current === next) return;
      const now = Date.now();
      if (!opts?.force && now - lastPauseToggleRef.current < PAUSE_SETTLE_MS) return;
      lastPauseToggleRef.current = now;
      pausedRef.current = next;
      if (next) pausedAtSeqRef.current = seqRef.current.next - carryRef.current;
      setPaused(next);
      if (!next && opts?.scrollToBottom) {
        lastResumeTimeRef.current = now;
        // Same tick as the unpause: the glide must be running before the
        // re-render's bottom pin, or that pin snaps first and leaves nothing
        // to glide.
        listScrollToBottomRef.current?.();
      }
    },
    // seqRef is a ref, so its identity never changes; listing it satisfies the
    // exhaustive-deps rule without affecting the callback's own stability, which
    // is what keeps the row memo intact.
    [seqRef],
  );

  // Reply jump. Normal panes get this from ChatWidget; the blended pane wires its
  // own, scoped to its own container so it can't grab a same-id row in another
  // surface. Clicking a reply scrolls the merged feed to the quoted message + flashes
  // it (the same `data-message-id` + `.overflow-y-auto` scroll the main pane uses).
  const [highlightedMessageId, setHighlightedMessageId] = useState<string | null>(null);
  const highlightTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(
    () => () => {
      if (highlightTimer.current) clearTimeout(highlightTimer.current);
    },
    [],
  );
  const handleReplyClick = useCallback(
    (parentMsgId: string) => {
      if (!messagesRef.current.some((m) => getMessageId(m) === parentMsgId)) return;
      // Hold the feed (force past the settle window) + mark a navigation so the scroll
      // handlers don't fight the jump; the resume pill takes you back to live.
      lastNavTimeRef.current = Date.now();
      setChatPaused(true, { force: true });
      setHighlightedMessageId(parentMsgId);
      requestAnimationFrame(() => {
        const el = paneRef.current?.querySelector(
          `[data-message-id="${CSS.escape(parentMsgId)}"]`,
        ) as HTMLElement | null;
        const container = el?.closest('.overflow-y-auto') as HTMLElement | null;
        if (el && container) {
          // Below the floating stack, which covers the feed's top.
          container.scrollTo({
            top: jumpTarget({
              align: 'center',
              elementTop: el.offsetTop,
              elementHeight: el.offsetHeight,
              scrollTop: container.scrollTop,
              containerHeight: container.clientHeight,
              scrollHeight: container.scrollHeight,
              inset: stackBottomRef.current,
            }),
            behavior: 'smooth',
          });
        }
      });
      if (highlightTimer.current) clearTimeout(highlightTimer.current);
      highlightTimer.current = setTimeout(() => setHighlightedMessageId(null), 2000);
    },
    [getMessageId, setChatPaused],
  );

  const blendedJumpMountedRef = useRef(true);
  const clearFilterJumpTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const blendedRoomsKey = blendedSliceKeys.join('|');
  const blendedRoomsKeyRef = useRef(blendedRoomsKey);
  const jumpToSearchMessageRef = useRef<(messageId: string) => ChatSearchJumpOutcome>(
    () => 'missing',
  );
  useEffect(() => {
    blendedJumpMountedRef.current = true;
    return () => {
      blendedJumpMountedRef.current = false;
      if (clearFilterJumpTimerRef.current) {
        clearTimeout(clearFilterJumpTimerRef.current);
        clearFilterJumpTimerRef.current = null;
      }
    };
  }, []);
  useEffect(() => {
    blendedRoomsKeyRef.current = blendedRoomsKey;
    if (clearFilterJumpTimerRef.current) {
      clearTimeout(clearFilterJumpTimerRef.current);
      clearFilterJumpTimerRef.current = null;
    }
  }, [blendedRoomsKey]);

  const jumpToSearchMessage = useCallback(
    (messageId: string): ChatSearchJumpOutcome => {
      const visRow = visibleMessagesRef.current.find((m) => getMessageId(m) === messageId);
      const rawRow = messagesRef.current.find((m) => getMessageId(m) === messageId);
      const hasAdHoc = Boolean(blendedFilterId) || blendedFilterIds.length > 0;
      const hasProfileFilter =
        activeProfile !== null &&
        (effectiveChat.profileFilterIds.length > 0 || Boolean(effectiveChat.profileSavedFilterId));
      const passesAdHocSaved = (row: (typeof rawRow)) =>
        !blendedFilterId ||
        (row !== undefined &&
          typeof row !== 'string' &&
          Boolean(row.metadata?.filter_ids?.includes(blendedFilterId)));
      const passesAdHocLocal = (row: (typeof rawRow)) =>
        row === undefined || passesLocalViews(row, blendedFilterIds);
      const passesProfile = (row: (typeof rawRow)) =>
        row === undefined || passesProfileFilters(row, effectiveChat);

      const outcome = classifySearchJumpOutcome({
        visRow,
        rawRow,
        isRowHidden,
        hasActiveFilters: hasAdHoc || hasProfileFilter,
        passesSavedFilter: (row) => passesAdHocSaved(row) && passesProfile(row),
        passesLocalFilters: (row) => passesAdHocLocal(row) && passesProfile(row),
      });
      if (outcome === 'landed') {
        handleReplyClick(messageId);
        return 'landed';
      }
      if (outcome === 'hidden_by_filter' && rawRow !== undefined) {
        const adHocRejected =
          hasAdHoc && (!passesAdHocSaved(rawRow) || !passesAdHocLocal(rawRow));
        const profileRejected = hasProfileFilter && !passesProfile(rawRow);
        const expectedRoomsKey = blendedRoomsKey;
        const message =
          adHocRejected && profileRejected
            ? translate('blended-chat-pane-hidden-filters-profile')
            : profileRejected
              ? translate('blended-chat-pane-hidden-profile')
              : translate('blended-chat-pane-hidden-filters');
        const label =
          adHocRejected && profileRejected
            ? translate('blended-chat-pane-clear-filters-profile')
            : profileRejected
              ? translate('blended-chat-pane-switch-default')
              : translate('blended-chat-pane-clear-filters');
        useAppStore.getState().addToast(message, 'info', {
          label,
          onClick: () => {
            void (async () => {
              if (
                !blendedJumpMountedRef.current ||
                blendedRoomsKeyRef.current !== expectedRoomsKey
              ) {
                return;
              }
              if (adHocRejected) {
                useLocalChatViewStore.getState().clearViews('blended');
                setBlendedFilterId(null);
              }
              if (profileRejected) {
                await switchActiveChatProfile(null);
              }
              if (
                !blendedJumpMountedRef.current ||
                blendedRoomsKeyRef.current !== expectedRoomsKey
              ) {
                return;
              }
              if (clearFilterJumpTimerRef.current) {
                clearTimeout(clearFilterJumpTimerRef.current);
              }
              clearFilterJumpTimerRef.current = setTimeout(() => {
                clearFilterJumpTimerRef.current = null;
                if (
                  !blendedJumpMountedRef.current ||
                  blendedRoomsKeyRef.current !== expectedRoomsKey
                ) {
                  return;
                }
                jumpToSearchMessageRef.current(messageId);
              }, 80);
            })();
          },
        });
        return 'hidden_by_filter';
      }
      if (outcome === 'collapsed_or_hidden') {
        useAppStore
          .getState()
          .addToast(translate('blended-chat-pane-hidden-settings'), 'info');
        return 'collapsed_or_hidden';
      }
      useAppStore.getState().addToast(translate('blended-chat-pane-too-old'), 'info');
      return 'missing';
    },
    [
      getMessageId,
      isRowHidden,
      handleReplyClick,
      blendedFilterId,
      blendedFilterIds,
      blendedRoomsKey,
      activeProfile,
      effectiveChat,
    ],
  );
  useEffect(() => {
    jumpToSearchMessageRef.current = jumpToSearchMessage;
  }, [jumpToSearchMessage]);

  useEffect(() => {
    if (readOnly) return;
    return registerChatSearchController({
      isActive: () => true,
      isMain: () => true,
      openSearch: () => setSearchOpen(true),
      closeSearch: () => {
        if (!searchOpenRef.current) return false;
        setSearchOpen(false);
        return true;
      },
    });
  }, [readOnly]);

  useEffect(() => {
    if (readOnly || blendedSliceKeys.length === 0) return;
    const take = () => {
      const jump = takeSearchJump(
        (j) => j.targetSurface !== 'pane' && blendedSliceKeys.includes(j.channel),
      );
      if (!jump) return;
      jumpToSearchMessageRef.current(jump.id);
    };
    take();
    return onSearchJump(take);
  }, [readOnly, blendedSliceKeys]);

  // Pinned mentions over the merged feed (SN-284): the same pins as each
  // source's own chat, opened here. A message no longer in the feed shows as
  // the "Older than chat history" card instead.
  const pinRooms = useMemo(
    () => (readOnly || !pins ? '' : channels.map((c) => sliceLookupKey(provOf(c), c.channel)).join('|')),
    [channels, readOnly, pins],
  );
  const pinRoomRefs = useMemo<PinRoomRef[]>(
    () => channels.map((c) => ({ provider: provOf(c), channel: c.channel })),
    [channels],
  );
  // The card belongs to the rooms it was opened in: another set of chats
  // never shows it.
  const [pinCardFor, setPinCardFor] = useState<{ rooms: string; entry: MentionEntry } | null>(null);
  const pinCard = pinCardFor && pinCardFor.rooms === pinRooms ? pinCardFor.entry : null;
  const setPinCard = useCallback(
    (entry: MentionEntry | null) => setPinCardFor(entry ? { rooms: pinRooms, entry } : null),
    [pinRooms],
  );
  const dismissPinCard = useCallback(() => setPinCard(null), [setPinCard]);
  const openPinnedMention = useCallback(
    (pin: MentionPin) => {
      const { entry } = pin;
      // Read it and drop its pin in Rust without waiting: the scroll is now.
      invoke('open_mention', { id: entry.id }).catch((err) => {
        Logger.warn('[BlendedChat] open_mention for a pin failed:', err);
      });
      if (messagesRef.current.some((m) => getMessageId(m) === entry.id)) {
        setPinCard(null);
        handleReplyClick(entry.id);
      } else {
        setPinCard(entry);
      }
    },
    [getMessageId, handleReplyClick, setPinCard],
  );

  // ----- composer -----------------------------------------------------------
  const [text, setText] = useState('');
  // A retry of a partially delivered line goes only to the rooms that refused it.
  const [retryRooms, setRetryRooms] = useState<Set<string> | null>(null);
  const retryBody = useRef('');
  const openChannels = useRef(channels);
  openChannels.current = channels;
  const draftVersion = useRef(0);
  const sendRounds = useRef(new Set<{ body: string; handedBack: Set<string> }>());
  const latestRound = useRef<{ body: string; handedBack: Set<string> } | null>(null);
  const [pendingRooms, setPendingRooms] = useState<Set<string>>(() => new Set());
  const version = draftVersion.current;
  const reviseDraft = useCallback(() => {
    draftVersion.current++;
    setRetryRooms(null);
  }, []);
  const editText = useCallback((value: string) => {
    draftVersion.current++;
    // Opening another blend can remove all rooms that the prior draft still needed.
    setRetryRooms((rooms) => value && rooms && openChannels.current.some((c) => rooms.has(sourceKey(c))) ? rooms : null);
    setText(value);
  }, []);
  const [pickerOpen, setPickerOpen] = useState(false);
  const pickerRef = useRef<HTMLDivElement>(null);
  const markInsidePicker = useOutsidePress(pickerOpen, [pickerRef], () => setPickerOpen(false));
  // From the shared event-driven store. Previously two 5s polls per blended pane,
  // both reading in-memory bools that change only on connect/disconnect.
  const kickConnected = usePlatformAccountStore((s) => s.kick.connected);
  const youtubeConnected = usePlatformAccountStore((s) => s.youtube.connected);
  const tiktokConnected = usePlatformAccountStore((s) => s.tiktok.connected);
  // Right-click-a-name reply target. The send routes to THIS source + account,
  // overriding the multi-select for that one message.
  // `row` is the message being answered, for the card's cosmetics and quote.
  const [replyingTo, setReplyingTo] = useState<
    { messageId: string; username: string; channel: BlendedChannel; row: BackendChatMessage | null } | null
  >(null);
  const cancelReply = useCallback(() => {
    reviseDraft();
    setReplyingTo(null);
  }, [reviseDraft]);
  const inputRef = useRef<HTMLInputElement>(null);
  // A line Twitch refused in one of these rooms comes back here: into an empty
  // box (retrying only that room, with why), or, when other words are in the
  // box, it stays in chat as a Not sent row.
  const textRef = useRef(text);
  useEffect(() => {
    textRef.current = text;
  }, [text]);
  const [refusedNote, setRefusedNote] = useState<{ text: string; reason: string } | null>(null);
  const typedBody = text.trim();
  useEffect(() => {
    setRefusedNote((note) => (note && typedBody !== note.text.trim() ? null : note));
  }, [typedBody]);
  useEffect(() => {
    const roomOf = (key: string) =>
      openChannels.current.find((c) => provOf(c) === 'twitch' && twitchRoomLogin(c.channel) === key);
    const putCaretAtEnd = (value: string) =>
      requestAnimationFrame(() => {
        inputRef.current?.focus({ preventScroll: true });
        inputRef.current?.setSelectionRange(value.length, value.length);
      });
    return subscribeOwnLines({
      refused: (line) => {
        const room = roomOf(line.key);
        if (!room || !inputRef.current) return null;
        const box = textRef.current.trim();
        if (box && box !== line.text.trim()) return 'kept';
        for (const round of sendRounds.current) {
          if (round.body === line.text.trim()) round.handedBack.add(sourceKey(room));
        }
        if (!box) {
          setText(line.text);
          textRef.current = line.text;
          if (line.replyTo) {
            const parent = messagesRef.current.find((m) => typeof m !== 'string' && m.id === line.replyTo);
            const row = parent && typeof parent !== 'string' ? parent : null;
            setReplyingTo((current) => current ?? {
              messageId: line.replyTo!,
              username: row?.display_name || row?.username || '',
              channel: room,
              row,
            });
          }
        }
        retryBody.current = line.text.trim();
        setRetryRooms((rooms) => new Set([...(rooms ?? []), sourceKey(room)]));
        setRefusedNote({ text: line.text, reason: line.reason });
        putCaretAtEnd(line.text);
        return 'restored';
      },
      put: (line) => {
        if (!roomOf(line.key) || !inputRef.current) return false;
        const current = textRef.current;
        const value = current.trim() ? `${current} ${line.text}` : line.text;
        editText(value);
        textRef.current = value;
        putCaretAtEnd(value);
        return true;
      },
    });
  }, [editText, messagesRef]);
  const replyToPinnedMention = useCallback(
    (pin: MentionPin) => {
      const pinProvider = (pin.row.provider ?? pin.entry.platform ?? 'twitch') as ProviderId;
      const targetChannel =
        channels.find(
          (c) =>
            (c.provider ?? 'twitch') === pinProvider &&
            c.channel.toLowerCase() === (pin.entry.channel_login ?? '').toLowerCase(),
        ) ?? channels[0];
      if (!targetChannel) return;
      setReplyingTo({
        messageId: pin.entry.id,
        username: pin.row.username || pin.entry.sender_login,
        channel: targetChannel,
        row: pin.row,
      });
      inputRef.current?.focus({ preventScroll: true });
    },
    [channels],
  );
  // A row's Copy puts its text in this composer, as in single-channel chat.
  const handleMessageCopy = useCallback((content: string) => {
    editText(content + ' ');
    inputRef.current?.focus({ preventScroll: true });
  }, [editText]);
  // Track DESELECTED sources (by sourceKey); everything else is on. New channels
  // are then on by default and closed channels drop out with no reconciliation.
  const [deselected, setDeselected] = useState<Set<string>>(() => new Set());

  const isOn = useCallback((c: BlendedChannel) => !deselected.has(sourceKey(c)), [deselected]);
  const selected = useMemo(() => channels.filter(isOn), [channels, isOn]);
  const accountId = useAppStore((s) => s.currentUser?.user_id);
  const isAuthenticated = useAppStore((s) => s.isAuthenticated);
  const twitchChannels = useMemo(
    () => (readOnly ? [] : channels.filter((c) => provOf(c) === 'twitch')),
    [channels, readOnly],
  );
  const twitchRooms = useMemo(
    () => twitchChannels.map((c) => c.channel),
    [twitchChannels],
  );
  const activeIdentityTwitchChannel = useMemo(() => {
    const selectedTwitch = selected.filter((c) => provOf(c) === 'twitch');
    if (selectedTwitch.length === 1) return selectedTwitch[0];
    if (twitchChannels.length === 1) return twitchChannels[0];
    return null;
  }, [selected, twitchChannels]);
  const restrictions = useChatRestrictions(twitchRooms, accountId);
  const restrictionFor = useCallback(
    (c: BlendedChannel) => provOf(c) === 'twitch' ? restrictions.get(twitchRoomLogin(c.channel)) : undefined,
    [restrictions],
  );
  const restrictionNoticeId = useId();

  // Whether we can actually post to a source: Twitch unless restricted; Kick, YouTube and
  // TikTok once their account is connected; read-only providers never.
  const canSendTo = useCallback(
    (c: BlendedChannel) => {
      const p = provOf(c);
      if (p === 'twitch') return isAuthenticated && !restrictionFor(c);
      if (p === 'kick') return kickConnected;
      if (p === 'youtube') return youtubeConnected;
      if (p === 'tiktok') return tiktokConnected;
      return false;
    },
    [isAuthenticated, kickConnected, youtubeConnected, tiktokConnected, restrictionFor],
  );
  // The per-source picker badge: 'login' (connect to send), 'readonly' (no send
  // path at all), or null (good to go).
  const sendStatus = useCallback(
    (c: BlendedChannel): 'login' | 'readonly' | null => {
      const p = provOf(c);
      if (p === 'twitch') return isAuthenticated ? null : 'login';
      if (p === 'kick') return kickConnected ? null : 'login';
      if (p === 'youtube') return youtubeConnected ? null : 'login';
      if (p === 'tiktok') return tiktokConnected ? null : 'login';
      return 'readonly';
    },
    [isAuthenticated, kickConnected, youtubeConnected, tiktokConnected],
  );
  const sendableSelected = useMemo(() => selected.filter(canSendTo), [selected, canSendTo]);
  const restrictedTargets = (replyingTo ? [replyingTo.channel] : selected).filter((c) => restrictionFor(c));
  const inputRestricted = restrictedTargets.length > 0 && (!!replyingTo || sendableSelected.length === 0);
  const targets = (replyingTo ? [replyingTo.channel].filter(canSendTo) : sendableSelected)
    .filter((c) => !retryRooms || retryRooms.has(sourceKey(c)));
  const targetKeys = targets.map((c) => provOf(c) === 'twitch' ? `${accountId}:${sourceKey(c)}` : sourceKey(c));
  const body = text.trim();
  const chatLine = isPacedChatLine(body);
  const waitingForSend = chatLine && targetKeys.some((key) => pendingRooms.has(key));
  const slowWait = useTwitchSlowModes(
    readOnly || !chatLine ? [] : targets.filter((c) => provOf(c) === 'twitch').map((c) => c.channel),
    accountId,
  );
  const slowNoticeId = useId();
  const retryNoticeId = useId();
  const draftNotices = [retryRooms && retryNoticeId, slowWait > 0 && slowNoticeId].filter(Boolean);
  const describedBy = (restricted: boolean) =>
    [restricted && restrictionNoticeId, ...draftNotices].filter(Boolean).join(' ') || undefined;

  // Providers present, in canonical order, each with its channels.
  const groups = useMemo(() => {
    return PROVIDER_IDS.map((p) => ({ provider: p, chans: channels.filter((c) => provOf(c) === p) })).filter(
      (g) => g.chans.length > 0,
    );
  }, [channels]);

  const toggleChannel = useCallback((c: BlendedChannel) => {
    const k = sourceKey(c);
    setDeselected((prev) => {
      const next = new Set(prev);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      return next;
    });
  }, []);

  const toggleProvider = useCallback(
    (p: ProviderId) => {
      const chans = channels.filter((c) => provOf(c) === p);
      const allOn = chans.every(isOn);
      setDeselected((prev) => {
        const next = new Set(prev);
        // All on -> turn the whole provider off; otherwise turn it fully on.
        for (const c of chans) {
          if (allOn) next.add(sourceKey(c));
          else next.delete(sourceKey(c));
        }
        return next;
      });
    },
    [channels, isOn],
  );

  // Route logins to the Account Connections settings instead of pushing a connect
  // button into the chat space (which shifted the feed). MultiChatWindow listens for
  // this and opens settings on the Connections tab.
  const openConnections = useCallback(() => {
    setPickerOpen(false);
    window.dispatchEvent(new Event('open-multichat-connections'));
  }, []);

  // Right-click a name -> reply to that person, routed to the source they posted in.
  const handleUsernameRightClick = useCallback(
    (messageId: string, username: string) => {
      const channel = idToChannelRef.current.get(messageId);
      if (!channel) return;
      reviseDraft();
      const row = messagesRef.current.find((m) => typeof m !== 'string' && m.id === messageId);
      setReplyingTo({ messageId, username, channel, row: row && typeof row !== 'string' ? row : null });
      requestAnimationFrame(() => inputRef.current?.focus({ preventScroll: true }));
    },
    // A ref identity, stable for the component's life: the callback still never
    // changes, which is what stops it defeating the row memo.
    [idToChannelRef, reviseDraft],
  );

  // Click a badge on a message -> its Twitch badge page in main, with the
  // version id the page keys its lookups on. Kick / YouTube / TikTok badges
  // have no such page and open the small card in this window instead.
  const handleBadgeClick = useCallback(
    (badgeKey: string, badgeInfo: TwitchRowBadgeInfo) => {
      openBadgeInfo(twitchRowBadgeRef(badgeKey, badgeInfo));
    },
    [],
  );

  // Left-click a name -> open that user's profile card, scoped to the channel they
  // posted in (found via the row's data-message-id) so the card's data AND its
  // Moderator Actions target the right channel — where this mod actually has rights.
  // Twitch-only: the profile card is a Twitch surface. Without this, clicking a name
  // in the blended feed did nothing.
  const handleUsernameClick = useCallback(
    (
      userId: string,
      username: string,
      displayName: string,
      color: string,
      badges: Array<{ key: string; info: { url?: string; image_url_4x?: string } }>,
      event: ReactMouseEvent,
    ) => {
      const row = (event.target as HTMLElement | null)?.closest?.('[data-message-id]');
      const mid = row?.getAttribute('data-message-id') ?? undefined;
      const channel = mid ? idToChannelRef.current.get(mid) : undefined;
      if (channel && provOf(channel) !== 'twitch') return; // no profile/mod surface for other providers here
      const login = channel?.channel;
      // Am I a mod/broadcaster in that channel? My USERSTATE badges live on its slice.
      const badgesStr =
        (login && useChatConnectionStore.getState().channels.get(login.toLowerCase())?.userBadges) || '';
      const isMod = badgesStr.includes('moderator') || badgesStr.includes('broadcaster');
      void openProfilePopup({
        userId,
        username,
        displayName,
        color,
        badges,
        channelName: login,
        isModerator: isMod,
        clientX: event.clientX,
        clientY: event.clientY,
      });
    },
    // A ref identity, stable for the component's life: the callback still never
    // changes, which is what stops it defeating the row memo.
    [idToChannelRef],
  );

  // Drop a pending reply if its channel was removed from the blend.
  useEffect(() => {
    if (replyingTo && !channels.some((c) => sourceKey(c) === sourceKey(replyingTo.channel))) {
      cancelReply();
    }
  }, [channels, replyingTo, cancelReply]);

  // Other providers keep a queue per source. Submit Twitch immediately so its
  // limiter checks the manual press now, even if an earlier send is in flight.
  const sendQueuesRef = useRef(new Map<string, Promise<void>>());
  const queueSend = useCallback((c: BlendedChannel, send: () => Promise<void>) => {
    if (provOf(c) === 'twitch') return send();
    const key = sourceKey(c);
    const queues = sendQueuesRef.current;
    const result = (queues.get(key) ?? Promise.resolve()).then(send);
    const next = result.catch(() => {});
    queues.set(key, next);
    void next.then(() => {
      if (queues.get(key) === next) queues.delete(key);
    });
    return result;
  }, []);

  // A cheer held for one of this pane's Twitch chats shows its card here.
  const heldCheer = useCheerPromptStore((s) => s.status?.check.channel);
  const cheerChannel = heldCheer && selected.some(
    (c) => provOf(c) === 'twitch' && !restrictionFor(c) && twitchRoomLogin(c.channel) === heldCheer,
  )
    ? heldCheer
    : undefined;

  const handleSend = () => {
    if (!body || slowWait > 0 || waitingForSend || !targets.length || version !== draftVersion.current) return;
    const submittedVersion = ++draftVersion.current;
    setRefusedNote(null);
    const keepWhileSending = chatLine && (!!retryRooms || targets.some((c) => {
      if (provOf(c) !== 'twitch') return false;
      const room = useChatConnectionStore.getState().channels.get(twitchRoomLogin(c.channel))?.roomState;
      return (room?.modes?.slow_seconds ?? room?.slow ?? 0) > 0;
    }));
    if (keepWhileSending) {
      setPendingRooms((pending) => new Set([...pending, ...targetKeys]));
    } else {
      setText('');
      setReplyingTo(null);
      setRetryRooms(null);
    }
    if (retryRooms) retryBody.current = body;
    const round = { body, handedBack: new Set<string>() };
    sendRounds.current.add(round);
    latestRound.current = round;
    const attempts = targets.map((c) => queueSend(c, () => replyingTo
      ? sendToSource(c, body, { parentId: replyingTo.messageId, parentUser: replyingTo.username })
      : sendToSource(c, body)));
    void Promise.allSettled(attempts).then((results) => {
      sendRounds.current.delete(round);
      const refused = new Set(round.handedBack);
      let slowRefusal = false;
      let why = '';
      const sourceRefusals: SourceSendRefused[] = [];
      results.forEach((result, i) => {
        if (result.status === 'fulfilled') return;
        const key = sourceKey(targets[i]);
        refused.add(key);
        if (result.reason instanceof SourceSendRefused) sourceRefusals.push(result.reason);
        if (result.reason instanceof TwitchSlowModeError) slowRefusal = true;
        else {
          Logger.warn(`[Blended] send to ${key} failed:`, result.reason);
          const words = typeof result.reason === 'string' ? result.reason : result.reason instanceof Error ? result.reason.message : '';
          if (!why) why = words.trim().replace(/\.$/, '') || 'it could not be sent';
        }
      });
      if (keepWhileSending) {
        setPendingRooms((pending) => new Set([...pending].filter((key) => !targetKeys.includes(key))));
      }
      const sameAccount = useAppStore.getState().currentUser?.user_id === accountId;
      const boxLine = textRef.current.trim();
      const holdsThis = !boxLine || boxLine === body;
      const wordsComeBack = sameAccount && holdsThis && !!inputRef.current;
      for (const refusal of sourceRefusals) sourceRefusedNote(refusal, wordsComeBack ? undefined : body);
      if (!sameAccount) return;
      const untouched = draftVersion.current === submittedVersion;
      const stillOpen = openChannels.current.some((c) => refused.has(sourceKey(c)));
      const latest = latestRound.current === round;
      if (untouched) {
        if (holdsThis) {
          retryBody.current = body;
          setRetryRooms(refused.size && (stillOpen || keepWhileSending) ? refused : null);
        }
      } else if (latest && retryBody.current === body) setRetryRooms((rooms) => rooms && refused.size && (stillOpen || keepWhileSending) ? refused : null);
      if (!refused.size) {
        if (untouched && keepWhileSending) {
          setText('');
          setReplyingTo(null);
          setRetryRooms(null);
        }
        return;
      }
      const boxEmpty = !textRef.current.trim();
      if (!untouched && !boxEmpty) return;
      if (boxEmpty) {
        setText(text);
        textRef.current = text;
        setReplyingTo((current) => current ?? replyingTo);
        if (!slowRefusal && why) setRefusedNote({ text, reason: why });
        if (stillOpen) {
          retryBody.current = body;
          setRetryRooms(refused);
        }
      }
    });
  };

  // Scroll-to-pause, mirroring ChatWidget: `onPauseIntent` is the primary pause (fires
  // on a real scroll-up gesture, before any threshold); `onScroll` adds distance-based
  // pause/resume with hysteresis (>150px to pause, <30px to auto-resume) so it can't
  // flap near a single threshold. Grace periods skip the initial layout settle,
  // post-resume inertia, and the reply-jump animation. The resume pill forces past the
  // settle window and glides to the live bottom.
  const inGrace = useCallback(() => {
    const now = Date.now();
    return (
      now - mountTimeRef.current < 2000 ||
      now - lastResumeTimeRef.current < 1000 ||
      now - lastNavTimeRef.current < 1000
    );
  }, []);
  // A deliberate pause (a scrollbar press) is not wheel inertia, so the grace
  // windows never drop it: the list has already stopped following.
  const onPauseIntent = useCallback(
    (opts?: { deliberate?: boolean; unseen?: number }) => {
      // Read inside the mutator at the pause edge, so a refused pause carries nothing.
      carryRef.current = opts?.unseen ?? 0;
      if (opts?.deliberate) setChatPaused(true, { force: true });
      else if (!inGrace()) setChatPaused(true);
      carryRef.current = 0;
    },
    [inGrace, setChatPaused],
  );
  const onScroll = useCallback(
    (distanceToBottom: number, isUserScroll: boolean) => {
      if (inGrace()) return;
      if (isUserScroll && distanceToBottom > 150 && !pausedRef.current) {
        setChatPaused(true);
      } else if (pausedRef.current && distanceToBottom < 30) {
        setChatPaused(false, { scrollToBottom: true });
      }
    },
    [inGrace, setChatPaused],
  );
  const handleResume = useCallback(() => {
    setChatPaused(false, { scrollToBottom: true, force: true });
  }, [setChatPaused]);
  const newSincePause = paused ? Math.max(0, seqRef.current.next - pausedAtSeqRef.current) : 0;

  // Summary label for the picker button.
  const summary =
    selected.length === 0
      ? t('blended-chat-pane-no-chats-selected')
      : selected.length === channels.length
      ? t('blended-chat-pane-all-chats', { count: channels.length })
      : selected.length === 1
      ? `${selected[0].channelName} · ${PROVIDERS[provOf(selected[0])]?.label ?? provOf(selected[0])}`
      : t('blended-chat-pane-some-chats', { selected: selected.length, total: channels.length });

  return (
    <div
      ref={paneRef}
      className={`flex h-full min-h-0 min-w-0 flex-1 flex-col ${transparent ? 'bg-transparent' : 'bg-secondary'}`}
      data-chat-bg={transparent ? undefined : chatBackground}
    >
      {!readOnly && (
        <>
          <div className="flex items-center justify-between gap-2 border-b border-borderSubtle bg-glass/40 px-2.5 py-1.5 backdrop-blur-md">
            <span className="truncate text-[11px] font-semibold uppercase tracking-wider text-textSecondary">
              {t('blended-chat-pane-title', { count: channels.length })}
            </span>
            <div className="flex shrink-0 items-center gap-1.5">
              {twitchRooms.length > 0 && isAuthenticated && Boolean(accountId) && (
                <ChatIdentityPopover
                  variant="bar"
                  channelLogin={
                    activeIdentityTwitchChannel
                      ? twitchRoomLogin(activeIdentityTwitchChannel.channel)
                      : undefined
                  }
                  channelDisplayName={activeIdentityTwitchChannel?.channelName}
                />
              )}
              <ChatProfilePopover variant="bar" />
              <ChatFilterPopover
                channelKey="blended"
                filterId={blendedFilterId}
                onFilterIdChange={setBlendedFilterId}
                variant="bar"
              />
              <ChatTranslateButton chat={BLENDED_AUTO_TRANSLATE_KEY} rooms={blendedSliceKeys} variant="bar" />
              <Tooltip content={t('blended-chat-pane-search-tooltip')} side="bottom">
                <button
                  type="button"
                  onClick={() => setSearchOpen((o) => !o)}
                  aria-label={t('blended-chat-pane-search')}
                  aria-pressed={searchOpen}
                  className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border transition-colors ${
                    searchOpen
                      ? 'border-accent/40 bg-accent/10 text-accent'
                      : 'border-borderSubtle bg-surface/50 text-textSecondary hover:bg-textPrimary/[0.06] hover:text-textPrimary'
                  }`}
                >
                  <MagnifyingGlass size={13} weight="bold" aria-hidden />
                </button>
              </Tooltip>
            </div>
          </div>
          <ChatFilterStrip
            channelKey="blended"
            filterId={blendedFilterId}
            onFilterIdChange={setBlendedFilterId}
          />
        </>
      )}
      <div ref={setFeedEl} className="relative min-h-0 flex-1 overflow-hidden">
        {!readOnly && searchOpen && (
          <ChatSearchBar
            channelKey={null}
            channels={blendedSliceKeys}
            onJumpTo={(id) => jumpToSearchMessage(id)}
            onClose={() => setSearchOpen(false)}
          />
        )}
        <ChatMessageList
          messages={repeatProjection.visible}
          repeatMap={repeatProjection.repeats}
          renderToken={revision}
          isPaused={paused}
          onScroll={onScroll}
          onPauseIntent={onPauseIntent}
          onUsernameClick={readOnly ? undefined : handleUsernameClick}
          onReplyClick={readOnly ? undefined : handleReplyClick}
          onMessageCopy={readOnly ? undefined : handleMessageCopy}
          onEmoteRightClick={noop}
          onUsernameRightClick={readOnly ? undefined : handleUsernameRightClick}
          onBadgeClick={readOnly ? undefined : handleBadgeClick}
          highlightedMessageId={highlightedMessageId}
          deletedMessageIds={deletedMessageIds}
          clearedUserContexts={clearedUserContexts}
          emotes={null}
          getMessageId={getMessageId}
          showSource={channels.length > 1}
          headerInset={Math.max(stackBottom, BLENDED_TOP_INSET_PX)}
          scrollToBottomRef={listScrollToBottomRef}
          hoverPause
          hoverPauseOff={hoverPauseOff}
          emptyNote={
            !readOnly &&
            (Boolean(blendedFilterId) || blendedFilterIds.length > 0) &&
            messages.length > 0 &&
            repeatProjection.visible.length === 0
              ? t('blended-chat-pane-no-match')
              : null
          }
        />
        {/* The top-of-chat stack, over the feed: a strip per hype train, the
            card for a mention too old to scroll to, then the pinned mentions. */}
        <ChatOverlayStack top={8} hidden={searchOpen} maxHeight={topStack.maxHeight} more={topStack.more} onBottom={setStackBottom}>
          <HypeStackCard
            trains={showHypeTrain ? trainList : NO_TRAINS}
            stack={topStack.control.hype}
            measure={topStack.measure}
            confettiTarget={feedEl}
            renderLabel={(t) => (
              <div className="flex items-center gap-1.5 px-1 pb-0.5">
                <ProviderLogo provider="twitch" size={12} className="flex-shrink-0" />
                <span className="truncate text-[11px] font-semibold text-textPrimary">
                  {t.broadcaster_user_name || t.broadcaster_user_login}
                </span>
              </div>
            )}
          />
          {pinCard && (
            <MentionContextCard
              entry={pinCard}
              onDismiss={dismissPinCard}
              stack={topStack.control.mention_context}
              measure={topStack.measure}
            />
          )}
          {pins && !readOnly && (
            <DesktopPins
              surfaceId="blended"
              rooms={pinRoomRefs}
              active
              chatViewActive
              searchOpen={searchOpen}
              onOpenOwn={openPinnedMention}
              onReply={replyToPinnedMention}
              stack={topStack.control.mention_pins}
              measure={topStack.measure}
            />
          )}
        </ChatOverlayStack>
        {/* Identical to the core app's paused indicator (ChatWidget) so the resume
            affordance reads the same everywhere. */}
        {paused && (
          <div className="pointer-events-auto absolute bottom-3 left-1/2 z-20 -translate-x-1/2 transform">
            <button
              type="button"
              onClick={handleResume}
              className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white shadow-lg chrome-glaze chrome-glaze--control chrome-glaze--frosted"
            >
              <CaretDown size={16} weight="bold" aria-hidden />
              <span>{newSincePause > 0 ? t('blended-chat-pane-paused-new', { count: newSincePause }) : t('blended-chat-pane-paused')}</span>
              <CaretDown size={16} weight="bold" aria-hidden />
            </button>
          </div>
        )}
      </div>

      {!readOnly && (
      <div className="relative border-t border-white/5 p-2">
        {/* This box sends to several chats, so no live check: a cheer Rust
            held asks here once, and a refused one comes back to the box. */}
        <CheerBar channelLogin={cheerChannel} channelId={undefined} onSetText={editText} />
        {replyingTo && (
          // A merged feed always says which room the reply goes to.
          <ReplyContextCard
            username={replyingTo.username}
            row={replyingTo.row}
            source={{ provider: provOf(replyingTo.channel), channelName: replyingTo.channel.channelName }}
            onCancel={cancelReply}
          />
        )}
        {restrictedTargets.length > 0 && (
          <div id={restrictionNoticeId} className="mb-1.5 text-xs tabular-nums text-warning">
            {restrictedTargets.map((c) => {
              const notice = restrictionFor(c)!;
              return (
                <p key={sourceKey(c)}>
                  {c.channelName} · {notice.message}
                  <TimeoutDetails notice={notice} />
                </p>
              );
            })}
          </div>
        )}
        {refusedNote && body && body === refusedNote.text.trim() && (
          <div className="mb-1.5 flex items-center gap-1.5 text-xs" role="alert">
            <WarningCircle size={13} weight="fill" className="shrink-0 text-warning" aria-hidden />
            <span className="min-w-0 flex-1 text-textSecondary">{t('blended-chat-pane-not-sent', { reason: refusedNote.reason })}</span>
            <span className="text-textMuted" aria-hidden>·</span>
            <button
              type="button"
              onClick={handleSend}
              disabled={slowWait > 0 || waitingForSend || !targets.length}
              className="shrink-0 px-1 font-semibold text-accent hover:opacity-80 disabled:opacity-50"
            >
              {t('blended-chat-pane-send-again')}
            </button>
          </div>
        )}
        {retryRooms && (
          <p id={retryNoticeId} className="mb-1.5 text-xs text-textSecondary">
            {targets.length
              ? t('blended-chat-pane-retry-in', { rooms: fmt.list(targets.map((c) => c.channelName)) })
              : t('blended-chat-pane-retry-select')}
          </p>
        )}
        {slowWait > 0 && (
          <p id={slowNoticeId} className="mb-1.5 text-xs tabular-nums text-warning">
            {t('blended-chat-pane-slow-mode', { seconds: slowWait })}
          </p>
        )}
        <div className="relative flex items-center gap-2">
          {/* Target picker: themed, grouped-by-provider, multi-select. */}
          <div ref={pickerRef} onPointerDownCapture={markInsidePicker} className="relative shrink-0">
            <Tooltip content={t('blended-chat-pane-choose-targets')}>
              <button
                type="button"
                onClick={() => setPickerOpen((o) => !o)}
                className="glass-input flex items-center gap-1.5 rounded-md px-2.5 py-2 text-xs text-textPrimary"
                style={{ maxWidth: '12rem' }}
              >
                <span className="truncate">{summary}</span>
                <svg
                  className={`h-3 w-3 shrink-0 text-textSecondary transition-transform ${pickerOpen ? 'rotate-180' : ''}`}
                  viewBox="0 0 20 20"
                  fill="currentColor"
                >
                  <path
                    fillRule="evenodd"
                    d="M5.3 7.3a1 1 0 011.4 0L10 10.6l3.3-3.3a1 1 0 111.4 1.4l-4 4a1 1 0 01-1.4 0l-4-4a1 1 0 010-1.4z"
                    clipRule="evenodd"
                  />
                </svg>
              </button>
            </Tooltip>

            {pickerOpen && (
              <>
                <div
                  className="glass-flyout no-live-blur absolute bottom-full z-50 mb-1 max-h-64 w-56 overflow-y-auto rounded-xl scrollbar-thin"
                  // No live blur: it flickers over chat. The flyout's base is near-opaque on its own.
                  style={{ backdropFilter: 'none', WebkitBackdropFilter: 'none' }}
                >
                  {groups.map((g) => {
                    const allOn = g.chans.every(isOn);
                    const someOn = g.chans.some(isOn);
                    return (
                      <div key={g.provider}>
                        <button
                          type="button"
                          onClick={() => toggleProvider(g.provider)}
                          className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-xs font-semibold text-textPrimary transition-colors hover:bg-white/[0.06]"
                        >
                          <Check checked={allOn} indeterminate={!allOn && someOn} />
                          <ProviderLogo provider={g.provider} size={14} />
                          <span>{PROVIDERS[g.provider]?.label ?? g.provider}</span>
                        </button>
                        {g.chans.map((c) => {
                          const status = sendStatus(c);
                          return (
                            <div
                              key={sourceKey(c)}
                              className="flex w-full items-center gap-2 rounded-lg py-2 pl-8 pr-2 text-xs transition-colors hover:bg-white/[0.06]"
                            >
                              <button
                                type="button"
                                onClick={() => toggleChannel(c)}
                                className="flex min-w-0 flex-1 items-center gap-2 text-left text-textSecondary transition-colors hover:text-textPrimary"
                              >
                                <Check checked={isOn(c)} />
                                <span className="min-w-0 flex-1 truncate">{c.channelName}</span>
                              </button>
                              {status === 'login' && (
                                <Tooltip content={t('blended-chat-pane-sign-in-tooltip')}>
                                  <button
                                    type="button"
                                    onClick={openConnections}
                                    className="shrink-0 rounded bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-amber-400 transition-colors hover:bg-amber-500/30"
                                  >
                                    {t('blended-chat-pane-log-in')}
                                  </button>
                                </Tooltip>
                              )}
                              {status === 'readonly' && (
                                <span className="shrink-0 rounded bg-white/10 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-textMuted">
                                  {t('blended-chat-pane-read-only')}
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          <input
            ref={inputRef}
            value={text}
            disabled={inputRestricted}
            aria-describedby={describedBy(restrictedTargets.length > 0)}
            onChange={(e) => editText(e.target.value)}
            onKeyDown={(e) => {
              if (isImeComposing(e)) return;
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              } else if (e.key === 'Escape' && replyingTo) {
                e.preventDefault();
                cancelReply();
              }
            }}
            placeholder={
              inputRestricted ? '' : replyingTo
                ? canSendTo(replyingTo.channel)
                  ? t('blended-chat-pane-reply-to', { name: replyingTo.username })
                  : t('blended-chat-pane-log-in-to-reply', { provider: PROVIDERS[provOf(replyingTo.channel)]?.label ?? provOf(replyingTo.channel) })
                : sendableSelected.length === 0
                ? t('blended-chat-pane-log-in-to-send')
                : sendableSelected.length < selected.length
                ? t('blended-chat-pane-send-connected', { count: sendableSelected.length })
                : selected.length > 1
                ? t('blended-chat-pane-send-selected')
                : t('blended-chat-pane-send-message')
            }
            className="glass-input min-w-0 flex-1 rounded-md px-3 py-2 text-sm text-textPrimary placeholder-textSecondary focus:outline-none"
          />
          <Tooltip content={t('blended-chat-pane-send')}>
            <button
              type="button"
              onClick={handleSend}
              data-chat-restricted={inputRestricted ? '' : undefined}
              aria-describedby={describedBy(inputRestricted)}
              disabled={!body || slowWait > 0 || targets.length === 0 || waitingForSend}
              className="glass-button flex h-9 w-9 shrink-0 items-center justify-center self-center rounded text-white transition-all disabled:cursor-not-allowed disabled:opacity-50"
            >
              <PaperPlaneTilt size={20} weight="bold" aria-hidden />
            </button>
          </Tooltip>
        </div>
      </div>
      )}
    </div>
  );
}

export function BlendedChatPane(props: Parameters<typeof BlendedChatPaneInner>[0]) {
  return (
    <ChatProfileProvider>
      <BlendedChatPaneInner {...props} />
    </ChatProfileProvider>
  );
}

export default BlendedChatPane;
