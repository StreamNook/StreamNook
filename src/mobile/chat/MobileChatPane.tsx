// Mobile chat: ChatMessageList (the full cosmetics render path: paints, badges,
// atmosphere washes) + a lean touch composer, over N concurrent channels.
// Deliberately NOT ChatWidget: that component drags mod rooms and MultiNook into
// the bundle.
//
// Channels are owned by chatTabsStore, which holds a reference-counted
// subscription per tab, so every open room stays connected and switching tabs is
// a re-render rather than a reconnect. This pane renders whichever tab is active
// via `useChannelChat`.
import React, { useCallback, useDeferredValue, useEffect, useId, useMemo, useRef, useState } from 'react';
import { acceptsComposerEvent, type PaneEventDetail } from '../../components/chat/managerStore';
import { HandPointing, Translate, X } from 'phosphor-react';
import ChatMessageList from '../../components/ChatMessageList';
import {
  setChannelPaused,
  useChannelChat,
  useChannelChatMeta,
  useChannelEmotes,
} from '../../stores/chatConnectionStore';
import { useAppStore } from '../../stores/AppStore';
import {
  LOCAL_VIEW_LABEL,
  passesLocalViews,
  useActiveLocalViews,
  useLocalChatViewStore,
  useLocalR9kActive,
  useLocalViewFilterIds,
  useSavedChatFilterId,
  type RustLocalView,
} from '../../stores/localChatViewStore';
import { onSearchJump, takeSearchJump } from '../../stores/chatSearchJumpStore';
import { classifySearchJumpOutcome } from '../../components/chat/globalSearchRouting';
import { projectMessageRepeats } from '../../utils/messageRepeat';
import { chatBackgroundAttr } from '../../utils/chatBackground';
import { isHiddenEvent, isModActionRow } from '../../utils/chatEvents';
import { ChatProfileProvider } from '../../components/chat/ChatProfileContext';
import {
  useChatProfileControl,
  useEffectiveChatSettings,
} from '../../components/chat/chatProfileContextStore';
import { ChatProfileIconGlyph } from '../../components/chat/ChatProfileIconGlyph';
import { switchActiveChatProfile } from '../../stores/chatProfileStore';
import { useChatTranslationStore } from '../../stores/chatTranslationStore';
import { useAutoTranslateFeed } from '../../hooks/useAutoTranslateFeed';
import {
  buildTranslatableSegments,
  extractTranslatableTextSpans,
  isChannelAutoTranslateEnabled,
  isTranslatableMessage,
  langLabel,
  normalizeAutoTranslateKey,
  resolveTranslationId,
} from '../../utils/chatTranslation';
import { setSettingsFields } from '../../utils/settingsFields';
import { passesProfileFilters } from '../../utils/chatProfiles';
import { sectionIdFromLabel } from '../../components/settings/sectionId';
import { MobileChatProfileSheet } from './MobileChatProfileSheet';
import { ChatSettingsSheet } from './ChatSettingsSheet';
import { useStreamerMode } from '../../utils/streamerMode';
import { useChatUserStore } from '../../stores/chatUserStore';
import { parseMessage } from '../../services/twitchChat';
import type { BackendChatMessage } from '../../services/twitchChat';
import { Logger } from '../../utils/logger';
import { moderateWithToast } from '../../services/moderation';
import { MobileChatInput, composerRoomKey, type ChatGating, type ComposerFold } from './MobileChatInput';
import { MobileDropsLip } from './MobileDropsLip';
import { UserProfileSheet, type SheetUser } from '../profile/UserProfileSheet';
import { EmoteSheet } from './EmoteSheet';
import type { EmoteCardTarget } from '../../stores/emoteCardStore';
import type { EmoteCreator } from '../../services/emoteCredit';
import { openExternal } from '../../utils/openExternal';
import { ChatTabStrip } from './ChatTabStrip';
import { AddChatSheet } from './AddChatSheet';
import { useChatTabsStore } from './chatTabsStore';
import { useChatWatchdog } from './useChatWatchdog';
import { useChatRestriction } from '../../hooks/useChatRestriction';
import { isModeratorFrom, pinMessage } from './modActions';
import { ChatFanOut, type FanAction, type FanTarget, type FanThreadContext } from './ChatFanOut';
import { ReplyThreadSheet, type OpenMobileReplyThread } from './ReplyThreadSheet';
import {
  isRealMessageId,
  readReplyThread,
  repliedThreadRootOf,
  type ReplyClickContext,
  type ReplyThreadEntry,
} from '../../utils/chatTriageHelpers';
import { hapticCommit, hapticTick } from '../ui/haptics';
import { usePhonePrefs } from '../phonePrefs';
import { isWindowHidden } from '../../utils/windowVisibility';
import { useLongPressDrag } from './useLongPressDrag';
import { usePinStore } from '../../stores/pinStore';
import { scrollChatToMessage } from '../../utils/scrollChatToMessage';
import { useMentionJump } from '../mentions/useMentionJump';
import { useMentionsStore, type InboxSurface } from '../mentions/mentionInbox';
import { InboxSheet } from '../mentions/InboxSheet';
import { InboxArrival } from '../mentions/InboxArrival';
import { backTakenBeforePlayer, useMobileNavStore } from '../navStore';
import { readInsets } from '../nativeInsets';
import { setChatSwipeExclusion } from '../nativeBridge';
import { IS_MOBILE } from '../../utils/platform';
import { useAutomodStore } from '../../stores/automodStore';
import { heldRowMessage, heldRows, isHeldRowId, mergeHeld } from './heldRows';
import { SwipeModerator } from './SwipeModerator';
import { messageReach, reachCanDelete, reachCanTimeout, type MessageReach, type SwipeTarget, type TouchSlider } from './swipeSteps';
import { REPLY_PROVIDERS, canReplyTo, composerTakesText, notSentYet, replyAfterSend, replyHintWords, replyRowOf, type ComposerState, type ReplyTarget } from './replySwipe';
import { learnReplyHint, replyHintOnPause, useReplyHintLearned } from './replyHint';
import { measureText } from './placeholderFit';
import { usePlatformAccountStore } from '../../stores/platformAccountStore';
import { invoke } from '@tauri-apps/api/core';
import { setVodReplayShowing, useVodReplaySnapshot, useVodReplayStore, type ReplayShowing } from '../../stores/vodReplayStore';
import { SegmentedControl, type Segment } from '../ui/SegmentedControl';
import { HoldWhile } from '../ui/HoldWhile';
import { PausedOverlay } from './ResumeLiveButton';
import { useComposerRiserLift } from './pausedOverlay';
import { openBadgeInfo } from '../../stores/badgeSpotlightStore';
import { twitchRowBadgeRef, type TwitchRowBadgeInfo } from '../../utils/badgeSpotlight';
import { CHAT_BUTTON_SLOT, type VerticalChatState } from '../watch/verticalView';
import { OVER_VIDEO_CLASS, useOverVideoStyle, useThemeDark } from './overVideo';
import { NameColorToneContext } from '../../hooks/useNameColor';

/** A tapped badge in a row opens the phone's badge sheet (BadgeSheet, mounted in MobileApp).
 *  Module scope, so the rows' memo never sees a new callback. */
const openRowBadge = (badgeKey: string, badgeInfo: Record<string, unknown>) =>
  openBadgeInfo(twitchRowBadgeRef(badgeKey, badgeInfo as TwitchRowBadgeInfo));
import { inboxPaneOnScreen, watchLayerUp } from '../ui/coveredSurface';

// How long a pause/resume transition is protected from being reversed. Matches
// desktop's ChatWidget, and is what stops a touchmove and the compositor scroll
// it causes from fighting each other frame by frame. See `pause` below.
const PAUSE_SETTLE_MS = 120;
/** Set once a swipe has run (or its hint was dismissed): the hint stays gone. */
const SWIPE_HINT_KEY = 'sn-swipe-mod-learned';

/** What the read-only overlay leaves out of the fan. Module-level so the fan
 *  sees one array, not a fresh one per render. */
const READ_ONLY_HIDES: FanAction[] = ['reply'];
/** A non-Twitch room has no profile the phone can show: the sheet is Helix-backed. */
const OTHER_PLATFORM_HIDES: FanAction[] = ['profile'];
const OTHER_PLATFORM_READ_ONLY_HIDES: FanAction[] = ['reply', 'profile'];
/** What Hold menu buttons off takes out of the fan (Settings > Moderation); the
 *  user card's Moderate row and the swipe keep them. */
const MOD_TILES: FanAction[] = ['delete', 'timeout', 'ban'];

/** The desktop's VOD chat switch, word for word. */
const REPLAY_SEGMENTS: Segment<ReplayShowing>[] = [
  { value: 'replay', label: 'VOD Chat' },
  { value: 'live', label: 'Live Chat' },
];

/** The mention that buzzed last. The watch layer keeps its pane mounted under
 *  the mini player while the Chats screen shows another, so one mention reaches
 *  two panes; it buzzes once. */
let lastBuzzed: string | null = null;

/**
 * `readOnly`: the landscape overlay. Chat is for reading there; the composer,
 * the reply swipe and the fan's Reply are gone, because a keyboard over a
 * sideways video is not something anyone asked for.
 *
 * `strip`: the tab strip over the list. The Chats screen draws its own, with
 * the play and add controls beside the tabs.
 *
 * `paused`: the pane is mounted but out of sight (the Chats tab behind another
 * tab). It reads no room, so arriving messages render nothing until it shows.
 *
 * `top`: the top-of-chat stack (SN-284: the hype train, the poll and
 * prediction, the channel's pin, the mention context card, the pinned
 * mentions), floating over the top of the list under the tabs, since it
 * belongs to the room on screen. It never takes room from the list: the host
 * reads where the stack ends and gives the list that much spacer (`topInset`).
 *
 * `surface`: which chat this is (under the player, or the Chats tab), for the
 * inbox: its sheet opens in the chat whose tray was tapped, and a new
 * mention's card rises only over the chat that is on screen.
 *
 * The stream tab is pointed at the player by `useChatsLifecycle`, once, in the
 * shell: a pane only exists while it is on screen.
 */
const MobileChatPaneInner: React.FC<{
  readOnly?: boolean;
  strip?: boolean;
  paused?: boolean;
  /** Out of sight for now (under the mini player, in PiP, the app in the
   *  background): the room stays joined and sheets stay open, the list holds
   *  still and catches up in one render when seen again. */
  idle?: boolean;
  top?: React.ReactNode;
  /** Where the floating stack ends, from the top of the list: the list's spacer. */
  topInset?: number;
  /** A chat's own surface; `home` (browsing) has no chat. */
  surface?: Exclude<InboxSurface, 'home'>;
  /** The watch chat is not on screen (mini player, landscape with chat off): sheets that belong
   *  to its rows close. The app going to the background is not this. */
  hidden?: boolean;
  /** The tall layout's chat (SN-40): `lower` (and `cleared`, out of sight) is the lower third
   *  over the picture, its rows inert and each on its own backing, live, with no row swipes,
   *  hold or fan; `expanded` is the full chat grown up the screen. Absent everywhere else. */
  vertical?: VerticalChatState;
  /** The lower third's own touch area over the rows (the watch layer's: a tap or a drag up grows
   *  the chat, sideways clears it, down shrinks the player). */
  lowerTouch?: React.ReactNode;
  /** The side chat beside the video is too narrow for a message bar (SN-268): the bar folds to a
   *  button, and the host widens the column while it is open. */
  composerFold?: ComposerFold;
}> = ({
  readOnly = false,
  strip = true,
  paused = false,
  idle = false,
  top,
  topInset = 0,
  surface = 'watch',
  hidden = false,
  vertical,
  lowerTouch,
  composerFold,
}) => {
  // The lower third (or cleared, which keeps its rules while out of sight): rows held at the
  // newest, inert, every gesture on them the watch layer's.
  const folded = vertical === 'lower' || vertical === 'cleared';
  // Chat straight over the video (the lower third, the landscape overlay, which is the only
  // read-only pane) takes dark ink in a light theme (overVideo.ts): the lower third's list
  // carries the variables here, the overlay's whole column carries them in the watch screen.
  // Its names are adjusted for the dark backing; `null` leaves every other pane on the theme.
  // The names follow a beat behind, in a render React can interrupt, so growing, folding or
  // turning the phone never waits on every row rendering again.
  const themeDark = useThemeDark();
  const overVideo = folded || readOnly;
  const nameTone = useDeferredValue(overVideo && !themeDark ? true : null);
  const lowerInk = useOverVideoStyle(folded);
  // This pane's own name, so a slash command's page action (/clearmessages,
  // /poll) reaches only the pane it was typed in.
  const paneSource = useId();
  const currentUser = useAppStore((s) => s.currentUser);
  const addToast = useAppStore((s) => s.addToast);

  const tabs = useChatTabsStore((s) => s.tabs);
  const activeChannel = useChatTabsStore((s) => s.activeChannel);
  const removeTab = useChatTabsStore((s) => s.removeTab);
  const reload = useChatTabsStore((s) => s.reload);

  const activeTab = useMemo(
    () => tabs.find((t) => t.channel === activeChannel) ?? null,
    [tabs, activeChannel],
  );

  // A VOD's recorded chat takes the stream's tab under the player, replayed by
  // Rust in step with the player (as on desktop and the iPhone), with the
  // switch back to the channel's live chat. Replay is read-only.
  const currentMediaType = useAppStore((s) => s.currentMediaType);
  const replayActive = useVodReplayStore((s) => s.active);
  const replayShowing = useVodReplayStore((s) => s.showing);
  const replayError = useVodReplayStore((s) => s.error);
  const vodHere =
    surface === 'watch' &&
    replayActive &&
    !!activeTab?.pinnedToStream &&
    (currentMediaType === 'video' || currentMediaType === 'clip' || currentMediaType === 'offline_chat');
  const replayOn = vodHere && replayShowing === 'replay';
  const noSend = readOnly || replayOn;
  const replayChat = useVodReplaySnapshot();
  const liveChat = useChannelChat(paused ? null : activeChannel);
  const chat = replayOn ? replayChat : liveChat;
  // The join's history answered with nothing: the room says so until a row arrives.
  const historyLoaded = useChannelChatMeta(activeChannel).historyLoaded;
  const {
    messages,
    renderToken,
    deletedMessageIds,
    clearedUserContexts,
    userBadges,
    roomState,
    isConnected,
  } = chat;

  const activeProvider = activeTab?.provider ?? 'twitch';
  const activeRoomKey = composerRoomKey(activeProvider, activeTab?.login);
  const isTwitchRoom = activeProvider === 'twitch';
  const emotes = useChannelEmotes(activeTab?.login ?? null, activeTab?.channelId ?? null, activeProvider);
  const chatTranslationSettings = useAppStore((s) => s.settings.chat_translation);
  const showTranslateButton = chatTranslationSettings?.show_translate_button !== false;
  const translationTargetLang = chatTranslationSettings?.target_language ?? 'auto';
  const globalAutoTranslate = chatTranslationSettings?.auto_translate_global === true;
  const autoTranslateActive = isChannelAutoTranslateEnabled(chatTranslationSettings, activeChannel);
  const translationRateLimited = useChatTranslationStore((s) => s.rateLimitedUntilMs > 0);
  const targetChipLang =
    translationTargetLang === 'auto' ? 'Auto' : langLabel(translationTargetLang);

  useAutoTranslateFeed({
    messages,
    channelKey: activeChannel,
    emotes,
    disabled: replayOn || readOnly || paused,
  });

  // A mention buzzes once. The flash the row paints is easy to miss on a
  // phone held at arm's length, or with the screen dimmed for a long watch.
  // Rust stamps is_mentioned and is_reply_to_me on every message, so this only has to notice
  // NEW rows: the ref remembers the newest id it has seen, and the first pass
  // for a room (or a reload's backfill) only primes it. Rows older than a few
  // seconds are history catching up, never a live mention.
  const mentionHaptic = usePhonePrefs((s) => s.mentionHaptic);
  const mentionCursor = useRef<{ channel: string | null; lastId: string | null }>({
    channel: null,
    lastId: null,
  });
  useEffect(() => {
    const cur = mentionCursor.current;
    const last = messages[messages.length - 1] as BackendChatMessage | string | undefined;
    const lastId = last && typeof last !== 'string' ? last.id : null;
    if (cur.channel !== activeChannel || cur.lastId === null) {
      mentionCursor.current = { channel: activeChannel, lastId };
      return;
    }
    if (lastId === cur.lastId) return;
    let buzz: string | null = null;
    const now = Date.now();
    for (let i = messages.length - 1; i >= 0; i--) {
      const m = messages[i] as BackendChatMessage | string;
      if (typeof m === 'string') continue;
      if (m.id === cur.lastId) break;
      // Rust never flags your own rows, on any platform.
      if (!m.metadata?.is_mentioned && !m.metadata?.is_reply_to_me) continue;
      const ts = Number(m.timestamp);
      const at = Number.isFinite(ts) ? (ts < 1e12 ? ts * 1000 : ts) : Date.parse(m.timestamp);
      if (Number.isFinite(at) && now - at > 8000) continue;
      buzz = m.id;
      break;
    }
    mentionCursor.current = { channel: activeChannel, lastId };
    if (buzz && buzz !== lastBuzzed && mentionHaptic && !isWindowHidden()) {
      lastBuzzed = buzz;
      hapticCommit();
    }
  }, [messages, activeChannel, mentionHaptic]);

  // Rebuilds the connection if it dies while the app is open. Every room rides
  // one connection, so watching the active one covers all of them.
  // Twitch only: Kick rooms ride their own adapter, whose health the connection
  // store watches itself.
  useChatWatchdog(isTwitchRoom ? activeChannel : null);

  const isModerator = isTwitchRoom && isModeratorFrom(userBadges);
  /** Every Helix mod action keys off the channel's numeric id. */
  const broadcasterId = activeTab?.channelId ?? null;
  // The room's chat modes in Rust's words (services/room_modes.rs), shown in
  // the composer while the setting is on.
  const showRoomModes = useAppStore((s) => s.settings.chat_input?.show_room_modes ?? true);
  const restriction = useChatRestriction(
    isTwitchRoom && !noSend && !paused ? activeTab?.login : null,
    currentUser?.user_id,
  );
  const roomModes =
    showRoomModes && roomState?.modes && roomState.modes.modes.length > 0 ? roomState.modes : null;
  // Whether you can send here is Rust's call (your badges and your own follow
  // of a followers-only room); the chat menu lists the modes in the same words.
  const gating = useMemo<ChatGating>(() => {
    const view = roomState?.modes;
    return {
      labels: view ? view.modes.map((m) => m.label) : [],
      blocked: view?.blocked ?? null,
      reason: view?.reason ?? null,
      view: view && view.modes.length > 0 ? view : null,
      warning: view?.warning ?? null,
      restriction,
    };
  }, [roomState, restriction]);
  // What the reply rule reads of this room's composer (replySwipe.ts `canReplyTo`): a swipe that
  // ticks where no reply can be typed would be a lie.
  const kickConnected = usePlatformAccountStore((s) => s.kick.connected);
  const readOnlyComposer = noSend || !!restriction;
  const composer = useMemo<ComposerState>(
    () => ({
      readOnly: readOnlyComposer,
      blocked: gating.blocked,
      warning: !!gating.warning,
      kickSignedOut: activeProvider === 'kick' && !kickConnected,
    }),
    [readOnlyComposer, gating.blocked, gating.warning, activeProvider, kickConnected],
  );
  // The room's own platform threads replies (YouTube and TikTok send a reply as a plain line).
  // Never on the lower third's inert rows (SN-40).
  const replyEnabled = REPLY_PROVIDERS.includes(activeProvider) && composerTakesText(composer) && !folded;
  // Moderator tools are ON wherever you have the badge. A mod opening their own
  // channel expects their tools, and making them hunt for a toggle every time is
  // the wrong default. The destructive actions are protected by the fan's
  // geometry instead: Ban sits on the far arc, so it takes a deliberate longer
  // reach than Delete.
  //
  // Stored as the set of channels where you turned them OFF, so the default
  // survives switching rooms without an effect resetting state. Losing the badge
  // disarms regardless, since `isModerator` gates it.
  const [modToolsOffFor, setModToolsOffFor] = useState<ReadonlySet<string>>(new Set());
  const modToolsOn = !!activeChannel && !modToolsOffFor.has(activeChannel);
  const modToolsArmed = isModerator && modToolsOn;

  const toggleModTools = useCallback(() => {
    if (!activeChannel) return;
    setModToolsOffFor((prev) => {
      const next = new Set(prev);
      if (next.has(activeChannel)) next.delete(activeChannel);
      else next.add(activeChannel);
      return next;
    });
  }, [activeChannel]);

  // Paused state and the reply draft are keyed BY CHANNEL rather than reset when
  // you switch tabs. Same outcome, but nothing has to write state from an effect
  // (which is a cascading-render error under react-hooks v7), and coming back to
  // a room restores nothing stale because the key simply stops matching.
  const [pausedChannel, setPausedChannel] = useState<string | null>(null);
  const isPaused = !!activeChannel && pausedChannel === activeChannel;

  const [sheetUser, setSheetUser] = useState<SheetUser | null>(null);
  const [addChatOpen, setAddChatOpen] = useState(false);
  // Long-press arms the fan-out over the pressed row; it owns every message
  // action now, so there is no separate action sheet.
  const [fanTarget, setFanTarget] = useState<FanTarget | null>(null);
  // What the fan offers on its message, decided once when it arms: the live buffer keeps trimming
  // while it is open, and a re-check would take tiles away and lay the rest out again under the
  // finger. `armRules` holds the latest rules for the moment it arms.
  const [fanArm, setFanArm] = useState<{ canReply: boolean; reach: MessageReach }>({ canReply: true, reach: 'all' });
  const armRules = useRef<{ canReply: (id: string) => boolean; reach: (id: string) => MessageReach }>({
    canReply: () => false,
    reach: () => 'nothing',
  });
  const [replyDraft, setReplyDraft] = useState<{
    messageId: string;
    username: string;
    channel: string;
  } | null>(null);
  const replyTo = replyDraft && replyDraft.channel === activeChannel ? replyDraft : null;
  const draftStateRef = useRef<((roomKey: string) => { isEmpty: boolean; edits: number }) | null>(null);
  const [openThread, setOpenThread] = useState<OpenMobileReplyThread | null>(null);
  const autoReplyRef = useRef<{
    messageId: string;
    channel: string;
    roomKey: string;
    edits: number;
  } | null>(null);

  const clearAutoReply = useCallback(() => {
    const mine = autoReplyRef.current;
    autoReplyRef.current = null;
    if (!mine) return;
    const draft = draftStateRef.current?.(mine.roomKey) ?? null;
    if (!draft || (draft.isEmpty && draft.edits === mine.edits)) {
      setReplyDraft((prev) =>
        prev && prev.channel === mine.channel && prev.messageId === mine.messageId ? null : prev,
      );
    }
  }, []);

  const closeThreadSheet = useCallback(() => {
    setOpenThread(null);
    clearAutoReply();
  }, [clearAutoReply]);

  const prevThreadEnvRef = useRef({ activeChannel, replayOn });
  useEffect(() => {
    const prev = prevThreadEnvRef.current;
    const envChanged = prev.activeChannel !== activeChannel || prev.replayOn !== replayOn;
    prevThreadEnvRef.current = { activeChannel, replayOn };
    if (envChanged || paused || hidden) {
      setOpenThread(null);
      clearAutoReply();
    }
  }, [activeChannel, replayOn, paused, hidden, clearAutoReply]);

  // Held still so the memoized children below actually stay memoized. This pane
  // re-renders on every arriving message, and an inline arrow prop is a new
  // reference each time, which defeats React.memo entirely. onCloseChat is the
  // easy one to miss: it is conditional, so it silently churns whenever the
  // active tab is a room you added by hand.
  const handleCancelReply = useCallback(() => {
    autoReplyRef.current = null;
    setReplyDraft(null);
  }, []);
  // A finished send clears the reply only if it is still the one it went out with: a reply started
  // while it was on its way stays.
  const handleReplySent = useCallback(
    (sentWith: string | null) => {
      if (sentWith && autoReplyRef.current?.messageId === sentWith) {
        autoReplyRef.current = null;
      }
      setReplyDraft((d) => (replyAfterSend(d?.messageId ?? null, sentWith) ? null : d));
    },
    [],
  );
  const handleAddChat = useCallback(() => setAddChatOpen(true), []);
  const handleCloseAddChat = useCallback(() => setAddChatOpen(false), []);
  const handleCloseSheet = useCallback(() => setSheetUser(null), []);
  const handleReload = useCallback(() => {
    if (activeChannel) reload(activeChannel);
  }, [activeChannel, reload]);
  const activeTabChannel = activeTab?.channel;
  const activeTabPinned = activeTab?.pinnedToStream;
  const handleCloseChat = useMemo(
    () =>
      activeTabChannel && !activeTabPinned ? () => removeTab(activeTabChannel) : undefined,
    [activeTabChannel, activeTabPinned, removeTab],
  );

  // Dedupe set for the cosmetics registration loop, tagged with the channel it
  // describes so switching rooms invalidates it without an effect reset.
  const processed = useRef<{ channel: string | null; ids: Set<string> }>({
    channel: null,
    ids: new Set(),
  });

  // Seed YOUR OWN row on connect: Twitch never echoes your PRIVMSG back, so the
  // per-message loop below never adds you, and your paint/badge would have
  // nothing to attach to. Mirrors ChatWidget's own-user seeding.
  useEffect(() => {
    if (!isConnected || !currentUser?.user_id) return;
    useChatUserStore.getState().addUser({
      userId: currentUser.user_id,
      username: currentUser.login || currentUser.username || '',
      displayName: currentUser.display_name || currentUser.username || currentUser.user_id,
      color: '#9147FF',
    });
  }, [isConnected, currentUser?.user_id, currentUser]);

  // Register every chatter with chatUserStore: this is what triggers the
  // per-user cosmetics fetch (7TV paint/badge, third-party badges). Lean
  // Twitch-only mirror of ChatWidget's message-processing effect.
  useEffect(() => {
    const { addUser } = useChatUserStore.getState();
    if (processed.current.channel !== activeChannel) {
      processed.current = { channel: activeChannel, ids: new Set() };
    }
    const seen = processed.current.ids;
    const currentIds = new Set<string>();

    for (const message of messages) {
      let msgId: string | undefined;
      if (typeof message === 'string') {
        const m = message.match(/(?:^@|;)id=([^;\s]+)/);
        msgId = m ? m[1] : undefined;
      } else {
        msgId = (message as BackendChatMessage).id;
      }
      if (msgId) {
        currentIds.add(msgId);
        if (seen.has(msgId)) continue;
        seen.add(msgId);
      }

      try {
        let userId: string | undefined;
        let username: string | undefined;
        let displayName: string | undefined;
        let userColor: string | undefined;
        let channelId: string | undefined;

        if (typeof message === 'string') {
          const channelIdMatch = message.match(/room-id=([^;]+)/);
          channelId = channelIdMatch ? channelIdMatch[1] : undefined;
          const parsed = parseMessage(message, channelId);
          userId = parsed.tags.get('user-id');
          username = parsed.username;
          displayName = parsed.tags.get('display-name') || parsed.username;
          userColor = parsed.color;
        } else {
          const backend = message as BackendChatMessage;
          const parsed = parseMessage(backend);
          // Namespaced the way the desktop keys this store: bare for Twitch,
          // `provider:id` otherwise. Only Twitch carries a `user-id` tag, so a
          // Kick or YouTube chatter falls through to the raw platform id, and a
          // bare Kick id is indistinguishable from a Twitch one — same numeric
          // range, so the two chatters would share a row, share cosmetics, and
          // overwrite each other in the mention index.
          const rawId = backend.tags['user-id'] || backend.user_id;
          const msgProvider = backend.provider ?? 'twitch';
          userId = rawId
            ? msgProvider === 'twitch'
              ? rawId
              : `${msgProvider}:${rawId}`
            : undefined;
          username = backend.username;
          displayName = backend.display_name || backend.username;
          userColor = backend.color || parsed.color;
          channelId = backend.tags['room-id'];
        }

        if (userId && username && displayName) {
          const ctxId = channelId || activeTab?.channelId || '';
          const ctxName = activeTab?.channel || '';
          addUser(
            { userId, username, displayName, color: userColor || '#9147FF' },
            ctxId ? { channelId: ctxId, channelName: ctxName } : undefined,
          );
        }
      } catch (err) {
        Logger.error('[MobileChatPane] failed to parse message:', err, message);
      }
    }

    for (const id of seen) {
      if (!currentIds.has(id)) seen.delete(id);
    }
  }, [messages, renderToken, activeChannel, activeTab?.channelId, activeTab?.channel]);

  const getMessageId = useCallback((message: string | BackendChatMessage): string | null => {
    if (typeof message !== 'string') return message.id;
    const idMatch = message.match(/(?:^|;)id=([^;]+)/);
    return idMatch ? idMatch[1] : null;
  }, []);

  // Pause transitions are GUARDED, and the guards are the whole fix for the
  // "chat thrashes up and down and takes a few swipes to register" bug.
  //
  // The loop that produced it: a 6px read-back drag fires onPauseIntent ->
  // pause(true); the compositor scrolls 6px; ChatMessageList's handleScroll sees
  // distance < 100, clears its own up-intent flag, and reports back; this
  // handler saw `distance < 24 && isPaused` and immediately un-paused; the
  // auto-scroll effect then re-ran with the intent flag already cleared and did
  // `scrollTop = scrollHeight` WITH THE FINGER STILL DOWN. Next touchmove, same
  // again. It only broke out when a single frame cleared the window, which is
  // exactly why a slow deliberate swipe never registered but a hard flick did.
  //
  // Desktop never had this because ChatWidget wraps the same transition in an
  // idempotence check and a settle window. Porting those two is what breaks the
  // oscillation: pause at t=0, the resume attempt ~5ms later is refused, and by
  // the time 120ms has passed a real swipe is well clear of the resume
  // threshold.
  //
  // NOTE we deliberately do NOT port desktop's 150px *pause* threshold. Desktop
  // pauses from scroll distance; mobile pauses from INTENT (the first downward
  // touchmove), which is the better trigger and the one that makes a slow
  // read-back pause on the first gesture. A 150px gate here would mean a
  // deliberate 60-80px read-back never paused at all.
  const isPausedRef = useRef(false);
  const lastPauseToggleRef = useRef(0);
  useEffect(() => {
    isPausedRef.current = isPaused;
  }, [isPaused]);

  const pause = useCallback(
    (p: boolean, opts?: { force?: boolean }) => {
      if (!activeChannel) return;
      // Idempotent. Without this, onPauseIntent fired pause(true) on EVERY touch
      // frame, and each call reached setChannelPaused -> bumpRevision -> a
      // zustand setState -> a full re-render of every chat subscriber. That was
      // a per-frame re-render storm on top of the visual glitch.
      if (isPausedRef.current === p) return;
      const now = Date.now();
      if (!opts?.force && now - lastPauseToggleRef.current < PAUSE_SETTLE_MS) return;
      lastPauseToggleRef.current = now;
      isPausedRef.current = p;
      setPausedChannel(p ? activeChannel : null);
      setChannelPaused(activeChannel, p);
      // The reply hint shows on a pause, a few times at most.
      if (p && replyEnabled) replyHintOnPause();
    },
    [activeChannel, replyEnabled],
  );

  // Scrolling back to the bottom resumes, the way tapping Resume does.
  //
  // This used to gate on the list's `isUserScroll`, which the list defines as
  // "up-intent AND more than 50px from the bottom". Resume needs LESS than
  // 30px. The two never overlap, so a scroll back down could never resume and
  // the Resume button was the only way back to live. The guard existed for
  // the read-back oscillation (a 6px drag pausing, then the same drag reading
  // as "at the bottom" and un-pausing under the finger). The honest test for
  // that is distance, not intent: resume only once the reader has actually
  // been AWAY from the bottom and then come back to it. A read-back that never
  // leaves the bottom band stays paused; a real return, dragged or flung,
  // lands live. ChatMessageList already withholds its own programmatic scrolls
  // from this callback, so nothing here fires for an auto-scroll.
  const wasAwayRef = useRef(false);
  const onScroll = useCallback(
    (distanceToBottom: number) => {
      if (!isPausedRef.current) {
        wasAwayRef.current = false;
        return;
      }
      if (distanceToBottom > 80) {
        wasAwayRef.current = true;
        return;
      }
      if (distanceToBottom < 30 && wasAwayRef.current) {
        wasAwayRef.current = false;
        pause(false);
      }
    },
    [pause],
  );

  // Returning to live: unpause, then let the list glide smoothly to the bottom
  // (ChatMessageList fills this ref with its eased scroll for exactly this).
  const listScrollToBottomRef = useRef<(() => void) | null>(null);
  const resumeLive = useCallback(() => {
    // `force`: this is an explicit tap on the Resume control, so it must never
    // be swallowed by the settle window the way a stray scroll report should be.
    pause(false, { force: true });
    // Same tick as the unpause: a frame later the re-render has already pinned
    // the list to the bottom and the glide finds nothing left to cover.
    listScrollToBottomRef.current?.();
  }, [pause]);

  // The lower third is always live (SN-40): a list held paused never sits behind the picture,
  // where nothing could scroll it back.
  useEffect(() => {
    if (folded && isPaused) resumeLive();
  }, [folded, isPaused, resumeLive]);

  // The pane's own element: jumps look for their row only inside it (Chats
  // stays mounted, hidden, under the full player on the same room).
  const paneRef = useRef<HTMLDivElement | null>(null);
  const replyClickRef = useRef<(parentMsgId: string, context?: ReplyClickContext) => void>(() => {});
  const handleReplyClick = useCallback(
    (parentMsgId: string, context?: ReplyClickContext) => replyClickRef.current(parentMsgId, context),
    [],
  );

  // Opening a mention (an inbox row, a notification or a pin) lands here once
  // its chat is on screen: scroll and flash, or one backfill, or the context
  // card. Only inside this pane, and only while it is the one on screen.
  useMentionJump({
    rootRef: paneRef,
    activeChannel,
    messages,
    getMessageId,
    pause,
    login: activeTab?.login ?? null,
    provider: activeProvider,
    channelId: broadcasterId,
  });

  const onUsernameClick = useCallback(
    (
      userId: string,
      username: string,
      displayName: string,
      color: string,
      badges: Array<{ key: string; info: Record<string, unknown> }>,
    ) => {
      // The profile sheet is Helix-backed; a Kick chatter's id would open an
      // unrelated Twitch account.
      if (!isTwitchRoom) return;
      // The row's badges ride along: a worn sub badge is the live answer to
      // "subscribed here right now".
      setSheetUser({ userId, username, displayName, color, badges });
    },
    [isTwitchRoom],
  );

  // Slash command page actions (utils/slashUi.ts). /usercard and /user open the
  // profile sheet; /clearmessages hides what this room shows right now (visual
  // only: new rows still arrive, and another room is untouched).
  const [hiddenRows, setHiddenRows] = useState<{ channel: string; ids: ReadonlySet<string> } | null>(null);
  useEffect(() => {
    const openCard = (e: Event) => {
      const d = (e as CustomEvent<{ userId?: string; username?: string; displayName?: string }>).detail;
      if (!isTwitchRoom || !d?.userId || !d.username) return;
      setSheetUser({ userId: d.userId, username: d.username, displayName: d.displayName ?? d.username, color: '' });
    };
    const clearRows = (e: Event) => {
      if (!activeChannel) return;
      // The pane's own box typed it; the room is whichever this pane shows.
      if (!acceptsComposerEvent((e as CustomEvent<PaneEventDetail>).detail, paneSource, null)) return;
      const ids = new Set<string>();
      for (const message of messages) {
        const id = getMessageId(message);
        if (id) ids.add(id);
      }
      setHiddenRows({ channel: activeChannel, ids });
    };
    window.addEventListener('streamnook-open-user-card', openCard);
    window.addEventListener('streamnook-clear-local-chat', clearRows);
    return () => {
      window.removeEventListener('streamnook-open-user-card', openCard);
      window.removeEventListener('streamnook-clear-local-chat', clearRows);
    };
  }, [isTwitchRoom, activeChannel, messages, getMessageId, paneSource]);
  // Messages AutoMod held, inline where they arrived, for a moderator of this
  // room: Allow and Deny on the row, which folds once someone decides it.
  const heldKey = isModerator && activeChannel ? activeChannel.toLowerCase() : '';
  const heldNow = useAutomodStore((s) => (heldKey ? s.held[heldKey] : undefined));
  const decidedNow = useAutomodStore((s) => (heldKey ? s.decided[heldKey] : undefined));
  useEffect(() => {
    if (heldKey) void useAutomodStore.getState().seed(heldKey);
  }, [heldKey]);
  const heldMessages = useMemo(() => heldRows(heldNow, decidedNow).map(heldRowMessage), [heldNow, decidedNow]);
  const localR9k = useLocalR9kActive(activeChannel);
  const activeLocalViews = useActiveLocalViews(activeChannel);
  const localFilterIds = useLocalViewFilterIds(activeChannel);
  const savedFilterId = useSavedChatFilterId(activeChannel);
  const savedFilters = useAppStore((s) => s.settings.chat_query?.filters);
  const activePresets = useMemo(
    () => activeLocalViews.filter((v): v is RustLocalView => v !== 'r9k'),
    [activeLocalViews],
  );
  const activeSavedFilterLabel = useMemo(() => {
    if (!savedFilterId) return null;
    const match = (savedFilters ?? []).find((f) => f.id === savedFilterId && f.enabled);
    return match ? match.name || match.expr : null;
  }, [savedFilterId, savedFilters]);
  const hasActiveFilters = activePresets.length > 0 || Boolean(savedFilterId);
  const effectiveChat = useEffectiveChatSettings();
  const { profile: activeProfile } = useChatProfileControl();
  const [profileSheetOpen, setProfileSheetOpen] = useState(false);
  const [chatSettingsSection, setChatSettingsSection] = useState<string | null>(null);
  const pendingManageProfilesRef = useRef(false);
  const handleOpenProfiles = useCallback(() => setProfileSheetOpen(true), []);
  const repeatSettings = effectiveChat.messageRepeat;
  const connectedKickLogin = usePlatformAccountStore((s) =>
    s.kick.connected ? (s.kick.name?.toLowerCase() ?? null) : null,
  );
  const deletedStyle = effectiveChat.chatDesign?.deleted_message_style ?? 'strikethrough';
  const hideSharedChat = effectiveChat.chatDesign?.hide_shared_chat ?? false;
  const chatBackground = chatBackgroundAttr(effectiveChat.chatDesign?.chat_background);
  const hiddenEvents = effectiveChat.hiddenProviderEvents;
  const showModMessages = effectiveChat.showModMessages;
  const streamerModeActive = useStreamerMode((st) => st.active);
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
  const filteredMessages = useMemo(() => {
    const visible =
      !hiddenRows || hiddenRows.channel !== activeChannel
        ? messages
        : messages.filter((m) => {
            const id = getMessageId(m);
            return !id || !hiddenRows.ids.has(id);
          });
    const withHeld = mergeHeld(visible, heldMessages);
    const afterSaved = savedFilterId
      ? withHeld.filter(
          (m) =>
            typeof m === 'string' ||
            Boolean(m.automodHeld) ||
            Boolean(m.own_send) ||
            !m.metadata?.rules_evaluated ||
            Boolean(m.metadata?.filter_ids?.includes(savedFilterId)),
        )
      : withHeld;
    const afterLocal =
      localFilterIds.length > 0
        ? afterSaved.filter((m) => passesLocalViews(m, localFilterIds))
        : afterSaved;
    if (
      effectiveChat.profileFilterIds.length === 0 &&
      !effectiveChat.profileSavedFilterId
    ) {
      return afterLocal;
    }
    return afterLocal.filter((m) => passesProfileFilters(m, effectiveChat));
  }, [
    hiddenRows,
    activeChannel,
    messages,
    getMessageId,
    heldMessages,
    savedFilterId,
    localFilterIds,
    effectiveChat,
  ]);
  const viewerUserId = currentUser?.user_id ?? null;
  const viewerLogin = (currentUser?.login || currentUser?.username)?.toLowerCase() ?? null;
  const repeatProjection = useMemo(
    () =>
      projectMessageRepeats(filteredMessages, {
        settings: repeatSettings,
        localR9k,
        isModerator,
        viewerUserId,
        viewerLogin,
        kickViewerLogin: connectedKickLogin,
        isRowHidden,
      }),
    [filteredMessages, repeatSettings, localR9k, isModerator, viewerUserId, viewerLogin, connectedKickLogin, isRowHidden],
  );
  const { visible: shownMessages, repeats: repeatMap } = repeatProjection;
  const shownMessagesRef = useRef(shownMessages);
  const rawMessagesRef = useRef(messages);
  const isRowHiddenRef = useRef(isRowHidden);
  const activeFiltersRef = useRef({ savedFilterId, localFilterIds, activeProfile, effectiveChat });
  useEffect(() => {
    shownMessagesRef.current = shownMessages;
    rawMessagesRef.current = messages;
    isRowHiddenRef.current = isRowHidden;
    activeFiltersRef.current = { savedFilterId, localFilterIds, activeProfile, effectiveChat };
  }, [shownMessages, messages, isRowHidden, savedFilterId, localFilterIds, activeProfile, effectiveChat]);

  const openThreadSheet = useCallback(
    (rootId: string, parentMsgId: string, context?: ReplyClickContext, resolvedRoot?: ReplyThreadEntry) => {
      if (!activeChannel) return;
      const root =
        resolvedRoot ??
        readReplyThread(filteredMessages, parentMsgId, context, (id) => !isHeldRowId(id)).view.root;
      setOpenThread({ channelKey: activeChannel, rootId, parentMsgId, context });
      const canReplyToRoot = !noSend && replyEnabled && isRealMessageId(root.id);
      const draft = draftStateRef.current?.(activeRoomKey) ?? { isEmpty: true, edits: 0 };
      if (
        canReplyToRoot &&
        draft.isEmpty &&
        (replyTo == null ||
          (autoReplyRef.current?.channel === activeChannel &&
            autoReplyRef.current?.messageId === replyTo.messageId))
      ) {
        setReplyDraft({ messageId: root.id, username: root.username, channel: activeChannel });
        autoReplyRef.current = {
          messageId: root.id,
          channel: activeChannel,
          roomKey: activeRoomKey,
          edits: draft.edits,
        };
      }
    },
    [activeChannel, filteredMessages, noSend, replyEnabled, activeRoomKey, replyTo],
  );

  useEffect(() => {
    replyClickRef.current = (parentMsgId: string, context?: ReplyClickContext) => {
      const { view } = readReplyThread(filteredMessages, parentMsgId, context, (id) => !isHeldRowId(id));
      if (view.shouldOpenDrawer) {
        openThreadSheet(view.rootId, parentMsgId, context, view.root);
        return;
      }
      const present = !!paneRef.current?.querySelector(`[data-message-id="${CSS.escape(parentMsgId)}"]`);
      if (present) {
        pause(true, { force: true });
        const ok = scrollChatToMessage(parentMsgId, { align: 'center', flash: true, root: paneRef.current });
        if (!ok) openThreadSheet(view.rootId, parentMsgId, context, view.root);
      } else {
        openThreadSheet(view.rootId, parentMsgId, context, view.root);
      }
    };
  });

  const describeMessage = useCallback(
    (messageId: string) => {
      if (isHeldRowId(messageId)) return null;
      for (const message of filteredMessages) {
        if (getMessageId(message) !== messageId) continue;
        try {
          const parsed = parseMessage(message as string | BackendChatMessage);
          const username = parsed.username ?? '';
          if (!username) return null;
          const displayName = parsed.tags.get('display-name') || username;
          const userId = parsed.tags.get('user-id') ?? '';
          const content = parsed.content ?? '';
          let threadContext: FanThreadContext | null = null;
          if (parsed.replyInfo) {
            const threadParentMsgId = parsed.tags.get('reply-thread-parent-msg-id') || undefined;
            const rootId = threadParentMsgId || parsed.replyInfo.parentMsgId;
            threadContext = {
              rootId,
              parentMsgId: parsed.replyInfo.parentMsgId,
              context: {
                threadParentMsgId,
                parentDisplayName: parsed.replyInfo.parentShownName || parsed.replyInfo.parentDisplayName,
                parentUserLogin: parsed.replyInfo.parentUserLogin || undefined,
                parentMsgBody: parsed.replyInfo.parentMsgBody,
                parentUserId: parsed.replyInfo.parentUserId || undefined,
                clickedMsgId: messageId,
              },
            };
          } else {
            const repliedRoot = repliedThreadRootOf(filteredMessages, messageId, (id) => !isHeldRowId(id));
            if (repliedRoot) {
              threadContext = {
                rootId: repliedRoot,
                parentMsgId: messageId,
                context: {
                  threadParentMsgId: repliedRoot,
                  parentDisplayName: displayName,
                  parentUserLogin: username,
                  parentMsgBody: content,
                  parentUserId: userId || undefined,
                  clickedMsgId: messageId,
                },
              };
            }
          }
          return {
            messageId,
            username,
            userId,
            content,
            threadContext,
          };
        } catch {
          return null;
        }
      }
      return null;
    },
    [filteredMessages, getMessageId],
  );

  // Suppress the synthesized contextmenu entirely: the fan-out owns the hold now,
  // and letting both fire would open a menu behind the fan.
  const onListContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
  }, []);

  const listRef = useRef<HTMLDivElement | null>(null);

  const resolveRow = useCallback(
    (el: HTMLElement) => el.getAttribute('data-message-id'),
    [],
  );

  const onArmFan = useCallback(
    (messageId: string, x: number, y: number) => {
      const found = describeMessage(messageId);
      if (!found) return;
      const rules = armRules.current;
      setFanArm({ canReply: rules.canReply(messageId), reach: rules.reach(messageId) });
      setFanTarget({ ...found, originX: x, originY: y });
    },
    [describeMessage],
  );

  // Swiping a row to moderate it is on where moderator tools are, never in
  // the read-only overlay.
  const swipeSetting = useAppStore((s) => s.settings.chat_design?.mod_slider ?? true);
  // Left-handed swipes: left moderates, right replies.
  const swipeFlipped = useAppStore((s) => s.settings.chat_design?.mod_slider_flipped ?? false);
  const holdModButtons = useAppStore((s) => s.settings.chat_design?.mod_hold_buttons ?? true);
  const swipeOn = swipeSetting && modToolsArmed && !!broadcasterId && !noSend && !folded;
  // Rows take sideways swipes: right for a moderator's slider, left for a reply.
  const rowSwipeOn = swipeOn || replyEnabled;
  const press = useLongPressDrag({
    resolve: resolveRow,
    onArm: onArmFan,
    scrollLockRef: listRef,
    // A sideways drift gives the hold up sooner, so the fan never opens over a swipe.
    cancelSlop: swipeOn ? 6 : undefined,
  });

  const closeFan = useCallback(() => {
    setFanTarget(null);
    press.release();
  }, [press]);

  // Swipe right (left, flipped) on a message to moderate it. Rust lays the slider out for each
  // press, from where the thumb landed and with the chatter's name in its
  // words; the saved steps, Length and Style are read there.
  const sliderFor = useCallback(
    (rowWidth: number, startX: number, target: SwipeTarget) =>
      invoke<TouchSlider>('get_touch_mod_slider', {
        provider: 'twitch',
        rowWidth,
        startX,
        targetName: target.name,
        targetId: target.userId,
        targetBadges: target.badges,
        channel: activeTab?.login ?? activeChannel,
      }).catch((err) => {
        Logger.debug('[Swipe] slider unavailable:', err);
        return null;
      }),
    [activeTab?.login, activeChannel],
  );
  // The fan's quick Timeout is the swipe's first timeout length.
  const sliderSettings = useAppStore((s) => (s.settings.chat_design?.mod_slider_timeouts ?? []).join(','));
  const [quickSeconds, setQuickSeconds] = useState<number | undefined>(undefined);
  useEffect(() => {
    if (!swipeOn) return;
    let cancelled = false;
    void invoke<TouchSlider>('get_touch_mod_slider', { provider: 'twitch', rowWidth: 390 })
      .then((slider) => !cancelled && setQuickSeconds(slider.quick_seconds))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [swipeOn, sliderSettings]);
  const [hintLearned, setHintLearned] = useState(() => {
    try {
      return localStorage.getItem(SWIPE_HINT_KEY) === '1';
    } catch {
      return false;
    }
  });
  const learnSwipe = useCallback(() => {
    setHintLearned(true);
    try {
      localStorage.setItem(SWIPE_HINT_KEY, '1');
    } catch {
      // Private storage is off; the hint just shows again next time.
    }
  }, []);
  // "Swipe left on a message to reply" shows while paused until learned (replyHint.ts).
  const replyHintLearned = useReplyHintLearned();

  // The viewer's standing here, for what Twitch allows on each message.
  const viewerRole: 'broadcaster' | 'moderator' | null = !modToolsArmed
    ? null
    : !!broadcasterId && currentUser?.user_id === broadcasterId
      ? 'broadcaster'
      : 'moderator';

  /** The chatter behind a row and what Twitch allows on it (`messageReach`):
   *  Delete alone on the viewer's own message, nothing on the broadcaster's. */
  const reachOf = useCallback(
    (messageId: string): { target: SwipeTarget; reach: MessageReach } | null => {
      // A line Twitch has not echoed yet has only a local id, which no delete can name.
      if (isHeldRowId(messageId) || notSentYet(messageId)) return null;
      for (const message of messages) {
        if (getMessageId(message) !== messageId) continue;
        try {
          const parsed = parseMessage(message as string | BackendChatMessage);
          const userId = parsed.tags.get('user-id') ?? '';
          if (!userId || parsed.username === 'System') return null;
          // Subs, raids and other event rows are the room's, not a chatter's line.
          if (parsed.tags.get('system-msg')) return null;
          const badges = (parsed.tags.get('badges') ?? '').split(',').filter(Boolean);
          const target = { userId, name: parsed.tags.get('display-name') || parsed.username || '', badges };
          return { target, reach: messageReach(viewerRole, currentUser?.user_id ?? '', userId, badges) };
        } catch {
          return null;
        }
      }
      return null;
    },
    [messages, getMessageId, viewerRole, currentUser?.user_id],
  );
  const swipeTargetFor = useCallback(
    (messageId: string): SwipeTarget | null => {
      const found = reachOf(messageId);
      if (found && found.reach !== 'nothing') return found.target;
      // Why a press starts no swipe, for the app log (the iPhone logs the same).
      const why = !found
        ? notSentYet(messageId)
          ? 'Twitch has not echoed this line yet, so it has no id to delete'
          : 'no chatter on this row'
        : `Twitch allows nothing on it (own ${found.target.userId === currentUser?.user_id}, role ${viewerRole ?? 'viewer'}, sender badges ${found.target.badges.join(',') || 'none'})`;
      Logger.warn('[Swipe]', `down on ${messageId}: not swipeable: ${why}`);
      return null;
    },
    [reachOf, viewerRole, currentUser?.user_id],
  );
  // The reply a row would start: the one rule for the swipe, the hold menu's Reply and the hint.
  const replyFor = useCallback(
    (messageId: string): ReplyTarget | null => {
      if (isHeldRowId(messageId)) return null;
      for (const message of messages) {
        if (getMessageId(message) !== messageId) continue;
        try {
          const parsed = parseMessage(message as string | BackendChatMessage);
          const provider = typeof message === 'string' ? undefined : (message as BackendChatMessage).provider;
          const row = replyRowOf(messageId, parsed, provider, activeProvider);
          return canReplyTo(row, composer) ? { messageId, username: row.username } : null;
        } catch {
          return null;
        }
      }
      return null;
    },
    [messages, getMessageId, composer, activeProvider],
  );
  // The rules the hold menu reads the moment it arms (`onArmFan`), kept current after each render.
  useEffect(() => {
    armRules.current = {
      canReply: (id) => replyFor(id) != null,
      reach: (id) => reachOf(id)?.reach ?? 'nothing',
    };
  });

  // Every route into a reply (the swipe, the hold menu's Reply) starts it here, inside the touch's
  // own handler, so the box's focus raises the keyboard (or opens the emote panel in an
  // emote-only room). Only the swipe teaches its hint.
  const composerFocusRef = useRef<(() => void) | null>(null);
  const startReply = useCallback(
    (t: ReplyTarget, via: 'swipe' | 'menu') => {
      autoReplyRef.current = null;
      setReplyDraft({ messageId: t.messageId, username: t.username, channel: activeChannel ?? '' });
      const focus = composerFocusRef.current;
      focus?.();
      requestAnimationFrame(() => {
        const kb = getComputedStyle(document.documentElement).getPropertyValue('--sn-kb').trim() || '0px';
        Logger.warn(
          '[Swipe]',
          `reply focus: ${focus ? 'called' : 'no composer'}, active ${document.activeElement?.tagName ?? 'none'}, keyboard ${kb}`,
        );
      });
      if (via === 'swipe') learnReplyHint();
    },
    [activeChannel],
  );
  const handleThreadReply = useCallback(
    (root: ReplyThreadEntry) => {
      autoReplyRef.current = null;
      setReplyDraft({ messageId: root.id, username: root.username, channel: activeChannel ?? '' });
      setOpenThread(null);
      composerFocusRef.current?.();
    },
    [activeChannel],
  );
  const handleThreadJump = useCallback(
    (messageId: string) => {
      closeThreadSheet();
      pause(true, { force: true });
      scrollChatToMessage(messageId, { align: 'center', flash: true, root: paneRef.current });
    },
    [closeThreadSheet, pause],
  );
  const onSwipeReply = useCallback((t: ReplyTarget) => startReply(t, 'swipe'), [startReply]);
  // The swipe's ratio for the list's touch rule, read on every touch move.
  const pauseRatioRef = useRef<() => number | undefined>(() => undefined);
  const touchPauseRatio = useCallback(() => pauseRatioRef.current(), []);

  // The room's resolved role, logged when it changes.
  useEffect(() => {
    if (!isTwitchRoom) return;
    Logger.warn(
      '[Swipe]',
      `room ${activeTab?.login ?? activeChannel}: role ${viewerRole ?? 'viewer'}, viewer ${currentUser?.user_id || 'unknown'}, mod tools ${modToolsArmed ? 'on' : 'off'}, room id ${broadcasterId ?? 'unknown'}`,
    );
  }, [isTwitchRoom, viewerRole, modToolsArmed, broadcasterId, currentUser?.user_id, activeTab?.login, activeChannel]);

  // What the fan leaves out: by platform and the read-only overlay, and the mod
  // tiles while Hold menu buttons is off.
  const fanHides = useMemo(() => {
    const base = isTwitchRoom
      ? noSend
        ? READ_ONLY_HIDES
        : undefined
      : noSend
        ? OTHER_PLATFORM_READ_ONLY_HIDES
        : OTHER_PLATFORM_HIDES;
    // The hold menu's Reply follows the reply rule, as the swipe does, as it stood when it armed.
    const noReply: FanAction[] = !noSend && fanTarget && !fanArm.canReply ? ['reply'] : [];
    const noThread: FanAction[] = fanTarget && !fanTarget.threadContext ? ['thread'] : [];
    let hideTranslate = !showTranslateButton;
    if (!hideTranslate && fanTarget) {
      const row = messages.find(
        (m): m is BackendChatMessage =>
          typeof m !== 'string' && resolveTranslationId(m, m.tags?.id) === fanTarget.messageId,
      );
      if (!row || !isTranslatableMessage(row)) {
        hideTranslate = true;
      } else {
        const { textSpans } = extractTranslatableTextSpans(buildTranslatableSegments(row, emotes));
        if (textSpans.length === 0) hideTranslate = true;
      }
    }
    const noTranslate: FanAction[] = hideTranslate ? ['translate'] : [];
    if (!holdModButtons) return [...(base ?? []), ...MOD_TILES, ...noReply, ...noThread, ...noTranslate];
    // Only what Twitch allows on the held message: Delete alone on your own.
    const reach = fanTarget ? fanArm.reach : 'all';
    const refused: FanAction[] = [
      ...noReply,
      ...noThread,
      ...noTranslate,
      ...(reachCanDelete(reach) ? [] : (['delete'] as FanAction[])),
      ...(reachCanTimeout(reach) ? [] : (['timeout', 'ban'] as FanAction[])),
    ];
    return refused.length ? [...(base ?? []), ...refused] : base;
  }, [isTwitchRoom, noSend, holdModButtons, fanTarget, fanArm, showTranslateButton, messages, emotes]);

  // An emote tapped in a row opens its sheet (SN-38); a creator chip's profile opens once that
  // sheet has gone. The opener keeps one identity (rows ignore a new callback) and reads the hold
  // menu through a ref: an armed or open hold menu wins over the emote under it.
  const [emoteSheet, setEmoteSheet] = useState<{ target: EmoteCardTarget; stack: EmoteCardTarget[] } | null>(null);
  const [emoteOpen, setEmoteOpen] = useState(false);
  const pendingProfile = useRef<SheetUser | null>(null);
  const fanBusyRef = useRef<() => boolean>(() => false);
  useEffect(() => {
    fanBusyRef.current = () => press.isArmed() || fanTarget != null;
  });
  const onEmoteOpen = useCallback((target: EmoteCardTarget, stack: EmoteCardTarget[]) => {
    if (fanBusyRef.current()) return;
    pendingProfile.current = null;
    setEmoteSheet({ target, stack });
    setEmoteOpen(true);
  }, []);
  const closeEmote = useCallback(() => setEmoteOpen(false), []);
  const switchEmote = useCallback(
    (target: EmoteCardTarget) => setEmoteSheet((s) => (s ? { ...s, target } : s)),
    [],
  );
  const onCreatorTwitch = useCallback(
    (c: EmoteCreator) => {
      const link = c.link;
      if (link.kind !== 'twitch') return;
      if (!isTwitchRoom || !link.id) {
        void openExternal(`https://www.twitch.tv/${link.login}`);
        return;
      }
      pendingProfile.current = { userId: link.id, username: link.login, displayName: c.name, color: '' };
    },
    [isTwitchRoom],
  );
  const onEmoteExited = useCallback(() => {
    const profile = pendingProfile.current;
    pendingProfile.current = null;
    setEmoteSheet(null);
    if (profile) setSheetUser(profile);
  }, []);

  // Out of sight, nothing of this room stays up: the fan and the sheets draw
  // outside the pane, so hiding the pane would not hide them.
  useEffect(() => {
    if (!paused) return;
    closeFan();
    setSheetUser(null);
    setAddChatOpen(false);
    setEmoteOpen(false);
    pendingProfile.current = null;
  }, [paused, closeFan]);
  // The watch chat hidden (mini player, landscape with chat off): its emote sheet goes with it.
  useEffect(() => {
    if (!hidden) return;
    setEmoteOpen(false);
    pendingProfile.current = null;
  }, [hidden]);

  const runFanAction = useCallback(
    (action: FanAction, timeoutSecs?: number) => {
      const t = fanTarget;
      closeFan();
      if (!t) return;
      switch (action) {
        case 'reply':
          startReply({ messageId: t.messageId, username: t.username }, 'menu');
          break;
        case 'copy':
          void navigator.clipboard.writeText(t.content).catch(() => {});
          break;
        case 'profile':
          setSheetUser({
            userId: t.userId,
            username: t.username,
            displayName: t.username,
            color: '#9147FF',
          });
          break;
        case 'thread':
          if (t.threadContext) {
            openThreadSheet(t.threadContext.rootId, t.threadContext.parentMsgId, t.threadContext.context);
          }
          break;
        case 'translate': {
          const row = messages.find(
            (m): m is BackendChatMessage =>
              typeof m !== 'string' && resolveTranslationId(m, m.tags?.id) === t.messageId,
          );
          if (!row || !isTranslatableMessage(row)) break;
          const id = resolveTranslationId(row, row.tags?.id);
          if (!id) break;
          const store = useChatTranslationStore.getState();
          const existing = store.entries.get(id);
          if (
            existing?.status === 'translated' &&
            existing.requestedTarget === translationTargetLang
          ) {
            store.toggleShowOriginal(id);
          } else {
            const { textSpans } = extractTranslatableTextSpans(buildTranslatableSegments(row, emotes));
            if (textSpans.length > 0) {
              void store.translateMessage(id, textSpans, {
                targetLanguage: translationTargetLang,
                isAuto: false,
              });
            }
          }
          break;
        }
        // The same door as desktop's hover dock: Rust's words and Undo on
        // success, Twitch's reason on a refusal, and the first saved reason on
        // a timeout or ban.
        case 'delete':
          if (broadcasterId) {
            void moderateWithToast({
              provider: 'twitch',
              broadcasterId,
              targetUserId: t.userId,
              targetName: t.username,
              action: { kind: 'delete', messageId: t.messageId },
            });
          }
          break;
        case 'timeout':
          if (broadcasterId && t.userId) {
            void moderateWithToast({
              provider: 'twitch',
              broadcasterId,
              targetUserId: t.userId,
              targetName: t.username,
              action: { kind: 'timeout', seconds: timeoutSecs ?? 600 },
              useSavedReason: true,
            });
          }
          break;
        case 'ban':
          if (broadcasterId && t.userId) {
            void moderateWithToast({
              provider: 'twitch',
              broadcasterId,
              targetUserId: t.userId,
              targetName: t.username,
              action: { kind: 'ban' },
              useSavedReason: true,
            });
          }
          break;
        case 'pin':
          if (broadcasterId) {
            void pinMessage(broadcasterId, t.messageId).then((ok) => {
              if (ok) usePinStore.getState().requestRefresh();
              else addToast('Could not pin that message.', 'error');
            });
          }
          break;
      }
    },
    [fanTarget, closeFan, startReply, openThreadSheet, broadcasterId, addToast, messages, emotes, translationTargetLang],
  );

  // Rides above the composer's suggestion strip while it covers the list.
  const overlayLift = useComposerRiserLift(paneRef, listRef, isPaused, surface);
  // The paused hint's column: the overlay's middle (the list less its 10 px and 56 px sides and
  // the badge's own 16 px of padding), at the hint's 10.5 px.
  const [hintBox, setHintBox] = useState<{ width: number; font: string }>({ width: 0, font: '' });
  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      setHintBox({ width: Math.round(entry.contentRect.width) - 82, font: `10.5px ${getComputedStyle(el).fontFamily}` });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // Measured once per size change, not on every chat flush.
  const hintWords = useMemo(
    () => replyHintWords(hintBox.width, (t) => measureText(t, hintBox.font), swipeFlipped),
    [hintBox, swipeFlipped],
  );


  // The inbox over this chat: its bottom sheet, or a new mention's card, only
  // where the chat is on screen. The full watch layer sits over everything,
  // Chats included, from its first frame (a stream, a load, an offline room):
  // while it is up its chat is the one on screen, and Chats' only while it is
  // not. The layer rule rules out the mini box; the watch pane's own `idle`
  // covers PiP and landscape with chat away.
  const playerMode = useMobileNavStore((s) => s.playerMode);
  const coveredByLayer = useMobileNavStore(backTakenBeforePlayer);
  const swipeOwner = useId();
  const streamUrl = useAppStore((s) => s.streamUrl);
  const isLoading = useAppStore((s) => s.isLoading);
  const onScreen = inboxPaneOnScreen(surface, watchLayerUp(playerMode, streamUrl, isLoading), idle, paused);

  useEffect(() => {
    if (!onScreen || readOnly || folded || !activeChannel) return;
    const roomKey = activeChannel.toLowerCase();
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let clearFilterTimer: ReturnType<typeof setTimeout> | null = null;
    const landOrExplain = (messageId: string) => {
      if (cancelled) return;
      const { savedFilterId: sf, localFilterIds: lf, activeProfile: ap, effectiveChat: eff } =
        activeFiltersRef.current;
      const rawRow = rawMessagesRef.current.find((m) => getMessageId(m) === messageId);
      const hasAdHoc = Boolean(sf) || lf.length > 0;
      const hasProfileFilter =
        ap !== null && (eff.profileFilterIds.length > 0 || Boolean(eff.profileSavedFilterId));
      const passesAdHocSaved = (row: (typeof rawRow)) =>
        !sf ||
        row === undefined ||
        typeof row === 'string' ||
        Boolean(row.automodHeld) ||
        Boolean(row.own_send) ||
        !row.metadata?.rules_evaluated ||
        Boolean(row.metadata?.filter_ids?.includes(sf));
      const passesAdHocLocal = (row: (typeof rawRow)) =>
        row === undefined || passesLocalViews(row, lf);
      const passesProfile = (row: (typeof rawRow)) =>
        row === undefined || passesProfileFilters(row, eff);

      const outcome = classifySearchJumpOutcome({
        visRow: shownMessagesRef.current.find((m) => getMessageId(m) === messageId),
        rawRow,
        isRowHidden: (row) => isRowHiddenRef.current(row),
        hasActiveFilters: hasAdHoc || hasProfileFilter,
        passesSavedFilter: (row) => passesAdHocSaved(row) && passesProfile(row),
        passesLocalFilters: (row) => passesAdHocLocal(row) && passesProfile(row),
      });
      if (outcome === 'landed') {
        pause(true, { force: true });
        const root = paneRef.current;
        if (!scrollChatToMessage(messageId, { align: 'center', flash: true, root })) {
          requestAnimationFrame(() => {
            scrollChatToMessage(messageId, { align: 'center', flash: true, root: paneRef.current });
          });
        }
        return;
      }
      if (outcome === 'hidden_by_filter' && rawRow !== undefined) {
        const adHocRejected =
          hasAdHoc && (!passesAdHocSaved(rawRow) || !passesAdHocLocal(rawRow));
        const profileRejected = hasProfileFilter && !passesProfile(rawRow);
        const message =
          adHocRejected && profileRejected
            ? 'Message is hidden by active filters and chat profile'
            : profileRejected
              ? 'Message is hidden by active chat profile'
              : 'Message is hidden by active filters';
        const label =
          adHocRejected && profileRejected
            ? 'Clear filters & profile'
            : profileRejected
              ? 'Switch to Default'
              : 'Clear filters';
        useAppStore.getState().addToast(message, 'info', {
          label,
          onClick: () => {
            void (async () => {
              if (cancelled) return;
              if (adHocRejected) {
                useLocalChatViewStore.getState().clearViews(activeChannel);
                useLocalChatViewStore.getState().setSavedFilter(activeChannel, null);
              }
              if (profileRejected) {
                await switchActiveChatProfile(null);
              }
              if (cancelled) return;
              if (clearFilterTimer) clearTimeout(clearFilterTimer);
              clearFilterTimer = setTimeout(() => {
                clearFilterTimer = null;
                if (cancelled) return;
                landOrExplain(messageId);
              }, 80);
            })();
          },
        });
        return;
      }
      if (outcome === 'collapsed_or_hidden') {
        useAppStore
          .getState()
          .addToast('Message is collapsed or hidden by display settings', 'info');
        return;
      }
      useAppStore.getState().addToast('Message is older than the chat buffer', 'info');
    };
    const take = () => {
      if (!paneRef.current || paneRef.current.getClientRects().length === 0) return;
      const jump = takeSearchJump((j) => j.channel === roomKey);
      if (!jump) return;
      if (rawMessagesRef.current.length === 0) {
        timer = setTimeout(() => landOrExplain(jump.id), 120);
        return;
      }
      landOrExplain(jump.id);
    };
    take();
    const off = onSearchJump(take);
    return () => {
      cancelled = true;
      off();
      if (timer) clearTimeout(timer);
      if (clearFilterTimer) clearTimeout(clearFilterTimer);
    };
  }, [onScreen, readOnly, folded, activeChannel, getMessageId, pause]);

  useEffect(() => {
    const active = IS_MOBILE && onScreen && rowSwipeOn && !folded && !coveredByLayer && !fanTarget;
    if (!active) {
      setChatSwipeExclusion(swipeOwner, null);
      return;
    }
    const wantsLeft = swipeFlipped ? replyEnabled : swipeOn;
    const wantsRight = swipeFlipped ? swipeOn : replyEnabled;
    const measure = () => {
      const el = listRef.current;
      if (!el) {
        setChatSwipeExclusion(swipeOwner, null);
        return;
      }
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) {
        setChatSwipeExclusion(swipeOwner, null);
        return;
      }
      const insets = readInsets();
      const leftTouch = Math.max(insets.gestureLeft, insets.left, 24);
      const rightTouch = Math.max(insets.gestureRight, insets.right, 24);
      const left = wantsLeft && rect.left <= leftTouch ? { top: rect.top, bottom: rect.bottom } : null;
      const right =
        wantsRight && rect.right >= window.innerWidth - rightTouch ? { top: rect.top, bottom: rect.bottom } : null;
      setChatSwipeExclusion(swipeOwner, left || right ? { left, right } : null);
    };
    measure();
    const ro = typeof ResizeObserver !== 'undefined' && listRef.current ? new ResizeObserver(measure) : null;
    if (ro && listRef.current) ro.observe(listRef.current);
    window.addEventListener('resize', measure);
    const springTimer = window.setTimeout(measure, 420);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', measure);
      window.clearTimeout(springTimer);
      setChatSwipeExclusion(swipeOwner, null);
    };
  }, [
    swipeOwner,
    onScreen,
    rowSwipeOn,
    replyEnabled,
    swipeOn,
    swipeFlipped,
    folded,
    coveredByLayer,
    fanTarget,
    topInset,
    vertical,
  ]);

  const onHeldRowMoved = useCallback(() => {
    hapticTick();
    useAppStore.getState().addToast("Chat moved as you pressed, so it's paused. Tap again to choose.", 'info');
  }, []);
  const inboxSide = useAppStore((s) => (s.settings.chat_input?.inbox_button_side === 'right' ? 'right' : 'left'));
  const cardHere =
    useMentionsStore((s) => !!s.arrival && !s.composerBusy[surface] && !s.sheetIn) && onScreen && !readOnly;
  // Rows under the card fade out above it instead of showing as slivers; the
  // top fade stays when the pane draws one.
  const clear = cardHere ? '62px' : null;
  const listMask = clear
    ? `linear-gradient(to bottom, ${strip ? '#000 0' : 'transparent 0, #000 24px'}, #000 calc(100% - ${clear} - 24px), transparent calc(100% - ${clear}))`
    : undefined;

  const showPersonalEmotes = useAppStore((s) => s.settings.chat_design?.show_personal_emotes !== false);
  const threadEmoteTarget = useMemo(
    () => ({
      provider: activeProvider,
      channel: activeTab?.login ?? null,
      userId: openThread?.context?.parentUserId ?? null,
      showPersonalEmotes,
    }),
    [activeProvider, activeTab?.login, openThread?.context?.parentUserId, showPersonalEmotes],
  );

  return (
    <div ref={paneRef} data-stack-bottom={topInset} className="flex-1 min-h-0 flex flex-col">
      {strip && <ChatTabStrip />}
      {!folded &&
        !readOnly &&
        (hasActiveFilters || activeProfile !== null || autoTranslateActive || translationRateLimited) &&
        activeChannel && (
        <div
          data-mobile-filter-strip=""
          className="shrink-0 flex items-center gap-1.5 overflow-x-auto border-b border-borderSubtle bg-glass/65 px-2.5 py-1.5 backdrop-blur-md"
        >
          {activeProfile && (
            <div
              data-mobile-profile-pill=""
              className="inline-flex shrink-0 items-center rounded-full border border-accent/35 bg-accent/[0.12] text-[11.5px] font-medium text-accent"
            >
              <button
                type="button"
                onClick={handleOpenProfiles}
                aria-label={`Chat profile: ${activeProfile.name}`}
                className="inline-flex items-center gap-1 py-1 pl-2.5 pr-1 active:opacity-75"
              >
                <ChatProfileIconGlyph
                  icon={activeProfile.icon}
                  size={11}
                  weight="fill"
                  style={activeProfile.color ? { color: activeProfile.color } : undefined}
                />
                <span className="max-w-[120px] truncate">{activeProfile.name}</span>
              </button>
              <button
                type="button"
                onClick={() => void switchActiveChatProfile(null)}
                aria-label={`Reset ${activeProfile.name} profile`}
                className="inline-flex items-center py-1 pl-0.5 pr-2 active:opacity-75"
              >
                <X size={10} weight="bold" aria-hidden />
              </button>
            </div>
          )}
          {activePresets.map((view) => (
            <button
              key={view}
              type="button"
              onClick={() => useLocalChatViewStore.getState().toggleView(activeChannel, view)}
              aria-label={`Remove ${LOCAL_VIEW_LABEL[view]} filter`}
              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-accent/35 bg-accent/[0.12] px-2.5 py-1 text-[11.5px] font-medium text-accent active:opacity-75"
            >
              <span>{LOCAL_VIEW_LABEL[view]}</span>
              <X size={10} weight="bold" aria-hidden />
            </button>
          ))}
          {activeSavedFilterLabel && (
            <button
              type="button"
              onClick={() => useLocalChatViewStore.getState().setSavedFilter(activeChannel, null)}
              aria-label={`Remove ${activeSavedFilterLabel} filter`}
              className="inline-flex max-w-[160px] shrink-0 items-center gap-1 rounded-full border border-accent/35 bg-accent/[0.12] px-2.5 py-1 text-[11.5px] font-medium text-accent active:opacity-75"
            >
              <span className="truncate">{activeSavedFilterLabel}</span>
              <X size={10} weight="bold" className="shrink-0" aria-hidden />
            </button>
          )}
          {autoTranslateActive && (
            <button
              type="button"
              data-mobile-auto-translate-pill=""
              onClick={() => {
                const onError = () => {
                  useAppStore.getState().addToast('Could not update auto-translate setting', 'error');
                };
                if (globalAutoTranslate) {
                  void setSettingsFields({ 'chat_translation.auto_translate_global': false }).catch(
                    onError,
                  );
                } else {
                  const key = normalizeAutoTranslateKey(activeChannel);
                  if (key) {
                    void invoke('toggle_channel_auto_translate', {
                      channel: key,
                      enabled: false,
                    }).catch(onError);
                  }
                }
              }}
              aria-label={
                globalAutoTranslate
                  ? 'Turn off global auto-translate'
                  : 'Turn off auto-translate for this chat'
              }
              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-accent/35 bg-accent/[0.12] px-2.5 py-1 text-[11.5px] font-medium text-accent active:opacity-75"
            >
              <Translate size={11} weight="bold" aria-hidden />
              <span>
                {globalAutoTranslate
                  ? `Auto-translate (Global · ${targetChipLang})`
                  : `Auto-translate (${targetChipLang})`}
              </span>
              <X size={10} weight="bold" aria-hidden />
            </button>
          )}
          {translationRateLimited && (
            <button
              type="button"
              data-mobile-translation-rate-limited-pill=""
              onClick={() => useChatTranslationStore.getState().dismissRateLimit()}
              aria-label="Dismiss auto-translate rate limit notice"
              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-borderSubtle bg-surface/80 px-2.5 py-1 text-[11.5px] font-medium text-textSecondary active:opacity-75"
            >
              <span>Auto-translate paused (rate limited)</span>
              <X size={10} weight="bold" aria-hidden />
            </button>
          )}
          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                useLocalChatViewStore.getState().clearViews(activeChannel);
                useLocalChatViewStore.getState().setSavedFilter(activeChannel, null);
              }}
              className="ml-auto shrink-0 rounded-md px-2 py-1 text-[11.5px] font-medium text-textSecondary active:opacity-75"
            >
              Clear
            </button>
          )}
        </div>
      )}
      <div
        className="flex-1 min-h-0 relative flex flex-col"
        data-chat-bg={overVideo ? undefined : chatBackground}
      >
      {top && (
        // The stack floats over the list, never shrinking it. Over the video (the lower third)
        // its cards wear the same dark ink as the rows under it; it takes touches only on its
        // own cards and controls.
        <div
          data-top-stack-host=""
          className={`pointer-events-none absolute inset-x-0 top-0 z-20 h-0 ${folded ? OVER_VIDEO_CLASS : ''}`}
          style={lowerInk}
        >
          {top}
        </div>
      )}
      <div
        ref={listRef}
        // The lower third's rows take dark ink in every theme (overVideo.ts); the composer
        // under them keeps the theme.
        style={
          listMask || lowerInk
            ? { ...lowerInk, ...(listMask ? { WebkitMaskImage: listMask, maskImage: listMask } : null) }
            : undefined
        }
        data-chat-list=""
        // `select-none` is load-bearing, not tidiness: Android WebView answers a
        // long-press on text by starting its OWN text selection, which wins the
        // gesture and the fan never arms. Chat text needs no selection anyway —
        // the fan's Copy bucket is the way to take a message.
        // With row swipes on, a sideways move on a row is the swipe's from the first pixel:
        // `sn-row-swipe` gives the rows themselves `touch-action: pan-y`. On this wrapper it would do
        // nothing, since the browser reads touch-action only from the touched element up to its
        // scroll container.
        // The lower third (SN-40): every row on its own soft backing and inert, and no hold, fan
        // or row swipe; the watch layer's touch area over the rows owns every touch there.
        className={`flex-1 min-h-0 relative select-none [-webkit-touch-callout:none] ${strip || listMask ? '' : 'sn-fade-top'} ${rowSwipeOn ? 'sn-row-swipe' : ''}${folded ? ` sn-chat-vertical ${OVER_VIDEO_CLASS}` : ''}`}
        onContextMenu={onListContextMenu}
        onPointerDown={folded ? undefined : press.onPointerDown}
        onPointerMove={folded ? undefined : press.onPointerMove}
        onPointerUp={folded ? undefined : press.onPointerUp}
        onPointerCancel={folded ? undefined : press.onPointerCancel}
      >
        <HoldWhile hold={idle}>
          <NameColorToneContext.Provider value={nameTone}>
          <ChatMessageList
            scrollToBottomRef={listScrollToBottomRef}
            messages={shownMessages}
            repeatMap={repeatMap}
            emptyNote={
              replayOn
                ? replayError
                : hasActiveFilters && messages.length > 0 && shownMessages.length === 0
                  ? 'No messages match active filters'
                  : historyLoaded
                    ? 'No recent messages'
                    : null
            }
            renderToken={renderToken}
            isPaused={isPaused}
            onPauseIntent={folded ? undefined : (opts) => pause(true, opts?.deliberate ? { force: true } : undefined)}
            onHeldRowMoved={folded ? undefined : onHeldRowMoved}
            onScroll={onScroll}
            touchPauseRatio={rowSwipeOn ? touchPauseRatio : undefined}
            onUsernameClick={onUsernameClick}
            onReplyClick={handleReplyClick}
            onEmoteRightClick={() => {}}
            onEmoteOpen={onEmoteOpen}
            onUsernameRightClick={() => {}}
            onBadgeClick={openRowBadge}
            highlightedMessageId={null}
            deletedMessageIds={deletedMessageIds}
            clearedUserContexts={clearedUserContexts}
            emotes={emotes}
            // The room's own platform: rows from it carry no platform mark, which
            // is only for telling sources apart in a combined chat.
            homeProvider={activeProvider}
            getMessageId={getMessageId}
            // The list's top spacer: what the floating stack covers (never less than the
            // 40 px the oldest row has always had under the top fade).
            headerInset={Math.max(40, topInset)}
          />
          </NameColorToneContext.Provider>
        </HoldWhile>
        {swipeOn && !hintLearned && (
          <div className="pointer-events-none absolute left-0 right-0 top-2 z-10 flex justify-center">
            {/* Only the X takes a touch: a swipe on the row under the pill still starts. */}
            <div className="glass-badge flex items-center gap-1.5 rounded-full py-1 pl-3 pr-1.5 text-[12px] text-textPrimary">
              <HandPointing size={14} weight="bold" className="text-accent" />
              {swipeFlipped ? 'Swipe left on a message to moderate it' : 'Swipe right on a message to moderate it'}
              <button type="button" onClick={learnSwipe} aria-label="Dismiss the swipe hint" className="pointer-events-auto p-1 text-textMuted">
                <X size={11} weight="bold" />
              </button>
            </div>
          </div>
        )}
        <PausedOverlay
          paused={isPaused}
          sliceKey={replayOn ? '' : (activeChannel ?? '').toLowerCase()}
          hint={replyEnabled && !replyHintLearned}
          hintWords={hintWords}
          lift={overlayLift}
          onResume={resumeLive}
        />
        {folded && lowerTouch}
      </div>
      {/* Outside the list, so a press in them never reaches its gestures. */}
      {onScreen && !readOnly && <InboxArrival side={inboxSide} surface={surface} />}
      <InboxSheet surface={surface} />
      </div>
      {/* The landscape overlay and the lower third have no room for it and show whichever is
          chosen; the grown chat shows it. */}
      {vodHere && !readOnly && !folded && (
        <div
          className="px-2.5 pt-1.5"
          // With no composer under it, the switch clears the gesture bar itself.
          style={replayOn ? { paddingBottom: 'calc(var(--sn-safe-b, 0px) + 10px)' } : undefined}
        >
          <SegmentedControl
            label="Chat for this video"
            segments={REPLAY_SEGMENTS}
            value={replayShowing}
            onChange={setVodReplayShowing}
            fill
          />
        </div>
      )}
      {/* Drops progress rises out of the composer's top edge, for the room the
          account is earning in. */}
      {!noSend && !vodHere && isTwitchRoom && activeTab && (
        <MobileDropsLip channelId={broadcasterId ?? ''} login={activeTab.login} />
      )}
      {!noSend && (
        <MobileChatInput
          // The tall layout's chat button sits beside the message box (SN-40).
          trailingSlot={vertical ? CHAT_BUTTON_SLOT : 0}
          fold={composerFold}
          inboxSurface={surface}
          channel={activeTab?.login ?? null}
          sliceKey={activeChannel}
          provider={activeProvider}
          channelId={broadcasterId}
          channelLabel={activeTab?.label ?? null}
          gating={gating}
          roomModes={roomModes}
          emotes={emotes}
          replyTo={replyTo}
          onCancelReply={handleCancelReply}
          onReplySent={handleReplySent}
          focusRef={composerFocusRef}
          draftStateRef={draftStateRef}
          isModerator={isModerator}
          modToolsOn={modToolsOn}
          onToggleModTools={toggleModTools}
          onAddChat={handleAddChat}
          onReload={handleReload}
          onCloseChat={handleCloseChat}
          onOpenProfiles={handleOpenProfiles}
          paused={paused}
          source={paneSource}
        />
      )}
      {/* Channel context matters: Twitch badges like sub tiers and moderator are
          scoped to the room, so without it the profile shows only global ones. */}
      <UserProfileSheet
        user={isTwitchRoom ? sheetUser : null}
        channelId={broadcasterId}
        channelName={activeChannel}
        onClose={handleCloseSheet}
      />
      <AddChatSheet open={addChatOpen} onClose={handleCloseAddChat} />
      <EmoteSheet
        open={emoteOpen}
        target={emoteSheet?.target ?? null}
        stack={emoteSheet?.stack ?? []}
        onClose={closeEmote}
        onExited={onEmoteExited}
        onSwitch={switchEmote}
        onOpenTwitch={onCreatorTwitch}
      />
      <ReplyThreadSheet
        thread={openThread}
        channelKey={paused ? null : activeChannel}
        override={replayOn ? replayChat : null}
        hiddenIds={hiddenRows?.channel === activeChannel ? hiddenRows.ids : null}
        emoteTarget={threadEmoteTarget}
        emotes={emotes}
        noSend={noSend}
        replyEnabled={replyEnabled}
        onReply={handleThreadReply}
        onClose={closeThreadSheet}
        onJump={handleThreadJump}
      />
      {/* Long-press fan-out. Owns every per-message action now, for everyone:
          moderators simply get more buckets. */}
      <SwipeModerator
        listRef={listRef}
        modEnabled={swipeOn}
        replyEnabled={replyEnabled}
        flipped={swipeFlipped}
        broadcasterId={broadcasterId}
        targetFor={swipeTargetFor}
        replyFor={replyFor}
        sliderFor={sliderFor}
        fanArmed={press.isArmed}
        cancelHold={press.release}
        onDone={learnSwipe}
        onReply={onSwipeReply}
        pauseRatioRef={pauseRatioRef}
      />
      <ChatFanOut
        target={fanTarget}
        isModerator={modToolsArmed}
        canPin={modToolsArmed && !!broadcasterId}
        hide={fanHides}
        onCommit={runFanAction}
        quickSeconds={quickSeconds}
        onCancel={closeFan}
      />
      <MobileChatProfileSheet
        open={profileSheetOpen}
        onClose={() => setProfileSheetOpen(false)}
        onManageProfiles={() => {
          pendingManageProfilesRef.current = true;
          setProfileSheetOpen(false);
        }}
        onExited={() => {
          if (pendingManageProfilesRef.current) {
            pendingManageProfilesRef.current = false;
            setChatSettingsSection(sectionIdFromLabel('Chat Profiles'));
          }
        }}
      />
      <ChatSettingsSheet
        open={chatSettingsSection !== null}
        initialSectionId={chatSettingsSection}
        onClose={() => setChatSettingsSection(null)}
      />
    </div>
  );
};

export const MobileChatPane: React.FC<Parameters<typeof MobileChatPaneInner>[0]> = (props) => (
  <ChatProfileProvider>
    <MobileChatPaneInner {...props} />
  </ChatProfileProvider>
);
