import React, { Fragment, useEffect, useLayoutEffect, useRef, useState, useMemo, useCallback, useId } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import ChatMessageList, { type ChatListScrollSyncApi } from './ChatMessageList';
import type { ChatScrollSyncHandle } from './multichat/splitSyncScroll';
import type { ArmedShare, PaneComposerBridge } from './multichat/paneComposerBridge';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { openProfilePopup } from '../utils/openProfilePopup';
import ChatSearchBar from './chat/ChatSearchBar';
import {
  classifySearchJumpOutcome,
  findSearchJumpClipHost,
  isSearchJumpHostVisible,
} from './chat/globalSearchRouting';
import ChatFilterPopover from './chat/ChatFilterPopover';
import ChatFilterStrip from './chat/ChatFilterStrip';
import ChatProfilePopover from './chat/ChatProfilePopover';
import ChatIdentityPopover from './chat/ChatIdentityPopover';
import { ChatProfileProvider } from './chat/ChatProfileContext';
import {
  useChatProfileControl,
  useEffectiveChatSettings,
} from './chat/chatProfileContextStore';
import { switchActiveChatProfile } from '../stores/chatProfileStore';
import { useAutoTranslateFeed } from '../hooks/useAutoTranslateFeed';
import { isChannelAutoTranslateEnabled } from '../utils/chatTranslation';
import { translateWholeChat, useTargetName } from '../utils/translateWholeChat';
import ChatTranslateButton from './chat/ChatTranslateButton';
import ChatHeaderArrange, { type ChatHeaderAbsences } from './chat/ChatHeaderArrange';
import {
  chatHeaderGroups,
  chatHeaderHidden,
  pickedChatHeader,
  type ChatHeaderGroup,
  type ChatHeaderPart,
} from './chat/chatHeaderLayout';
import { followLanguages } from '../stores/chatTranslationStore';
import { passesProfileFilters } from '../utils/chatProfiles';
import { chatBackgroundAttr } from '../utils/chatBackground';
import { fitHeaderDensity } from './chat/fitHeaderDensity';
import { useMultiNookChatFocus } from './chat/useMultiNookChatFocus';
import { CHAT_MESSAGE_LIMIT, composerLengthCounterShows } from '../utils/composerLength';
import AutomodQueueStrip from './chat/AutomodQueueStrip';
import DropsChatBar from './chat/DropsChatBar';
import { useStreamerMode } from '../utils/streamerMode';
import { firstDropOf, imagesTabOn, isDroppableImagePath, uploadIntoBox } from '../services/imageUploadService';
import { getCurrentWebview } from '@tauri-apps/api/webview';
import { IS_MOBILE } from '../utils/platform';
import { registerChatSearchController } from '../keybindings/chatSearchController';

import { useTwitchChat, type ModerationContext } from '../hooks/useTwitchChat';
import { useChatRestriction } from '../hooks/useChatRestriction';
import { useDeadlineSeconds, useTwitchSlowMode } from '../hooks/useTwitchSlowMode';
import { isPacedChatLine, slowModeDeadline, TwitchSlowModeError, useChatSlowModeStore } from '../stores/chatSlowModeStore';
import { useChannelEmotes, ensureChannelEmotes, getChannelEmotes, emoteCacheKey, refreshChannelEmotes, useChannelChat, useChannelChatMeta, useChatConnectionStore, setChannelPaused, sliceLookupKey, injectSystemMessage, systemSourceFor, ensureChannelHistory, OwnLineRefusedError, setOwnLineParker, subscribeOwnLines, typedTextOf } from '../stores/chatConnectionStore';
import { useSpellcheck } from '../hooks/useSpellcheck';
import { warmSpellcheck } from '../utils/spellcheck';
import SpellcheckUnderlay from './chat/SpellcheckUnderlay';
import { makeKey, parseKey } from '../utils/providerKey';
import { onWalletRequest, takeWalletRequest } from '../utils/walletRequest';
import { useLegendaryCollectionAsk } from '../stores/legendaryStore';
import { onMentionJump, requestMentionJump, takeMentionJump, type MentionJump } from '../stores/mentionJumpStore';
import {
  onSearchJump,
  setActiveBlendCompanions,
  takeSearchJump,
  type ChatSearchJumpOutcome,
} from '../stores/chatSearchJumpStore';
import { useVisibleMentionRooms } from '../stores/mentionInboxStore';
import { MentionContextCard } from './mentions/MentionContextCard';
import { isHomeRow, rowProvider } from '../utils/chatAuthority';
import { useBlendedChatSource } from '../hooks/useBlendedChatSource';
import { useBlendCompanions, type BlendCompanion } from '../hooks/useBlendCompanions';
import { sendToSource, SourceSendRefused, sourceRefusedNote } from '../utils/sendToSource';
import { refreshChatFrom, setChatFrom } from '../stores/chatFromStore';
import { varyRepeat } from '../utils/sentContent';
import { ReplyContextCard } from './chat/ReplyContextCard';
import { replyTint } from './chat/replyThread';
import BlendBar, { type BlendView } from './chat/BlendBar';
import { BlendSourcesButton } from './chat/BlendSourcesButton';
import { historyKey as chatterHistoryKey } from '../utils/chatterIdentity';
import { streamProvider } from '../utils/streamProvider';
import { combinedViewerNote, displayedViewerCount } from '../utils/sharedViewers';
import { asAtMention, stripAt } from '../utils/mentionMatch';
import type { ProviderId } from '../types/providers';
import { t as translate, useT } from '../i18n';
import { formatNow, useFormat } from '../i18n/format';
import { Rich } from '../i18n/Rich';
import { useOutsidePress } from '../hooks/useOutsidePress';
import { chatConnectionStatus } from '../stores/chatConnectionStore';
import { TUCK_CONCEAL_MS, TUCK_REVEAL_MS, useTuckReveal } from './multi-nook/tuckReveal';
import { ArrowSquareOut, CaretDown, ChatCircle, Chats, Lightning, MagnifyingGlass, PencilSimple, PushPin, SidebarSimple, Timer, Translate, WarningCircle, X } from 'phosphor-react';
import {
  extractComposerEmotes,
  isRealMessageId,
  mergeThread,
  readReplyThread,
  repliedThreadRootOf,
  type ReplyClickContext,
  type ReplyThreadEntry,
} from '../utils/chatTriageHelpers';
import { COMPOSER_STRIP, COMPOSER_STRIP_STYLE } from './ui/glazeButtons';
import { ChatDockPanel, ChatDockSwitcher, ChatDockTabs } from './chat/ChatDock';
import { NookChatTabs } from './multi-nook/NookChatTabs';
import { useDockSwitcherFloor } from '../hooks/useChatDock';
import ChatViewButton, { type LookPanel } from './chat/ChatViewButton';
import type { PopoverControl } from './chat/usePopoverTrigger';
import { LiveDot } from './ui/LiveDot';
import ChatHeaderMenu, { type ChatHeaderMenuItem } from './chat/ChatHeaderMenu';
import { dockChat, setDockPanelOpen, undockChat, useChatDockStore } from '../stores/chatDockStore';
import {
  passesLocalViews,
  useLocalChatViewStore,
  useLocalR9kActive,
  useLocalViewFilterIds,
} from '../stores/localChatViewStore';
import { projectMessageRepeats } from '../utils/messageRepeat';
import { isHiddenEvent, isModActionRow } from '../utils/chatEvents';
import { PlatformAccountChip } from './PlatformAccountChip';
import { PlatformLoginButton } from './PlatformLoginButton';
import { useAccountRosterStore } from '../stores/accountRosterStore';
import { signInReasonText, twitchSignInReason } from '../utils/twitchSignIn';
import { ProviderLogo } from './ProviderLogo';
import { useAppStore } from '../stores/AppStore';
import { useChannelState, watchChannel, unwatchChannel, refreshChannelState } from '../stores/channelStateStore';
import { useProviderEmoteStore } from '../stores/providerEmoteStore';
import { usePlatformAccountStore } from '../stores/platformAccountStore';
import { EmoteText, emoteWordMap, useTextEmotes, type TextEmotesTarget } from '../utils/emoteText';
import { isImeComposing } from '../utils/imeComposing';
import { extractLivePickerToken, type LivePickerToken } from '../utils/livePickerQuery';
import { syncComposerPlaceholder, trackComposerWidth } from '../utils/composerNarrow';
import { usePausedNewCount } from '../hooks/usePausedNewCount';
import { useStableHandler } from '../hooks/useStableHandler';
import { chatHold } from '../utils/hoverPause';
import { PinnedBar, type PinnedMessage } from './chat/PinnedBar';
import UserProfileCard from './UserProfileCard';
import ErrorBoundary from './ErrorBoundary';
import PredictionOverlay from './PredictionOverlay';
import PollOverlay from './PollOverlay';
import { ChatOverlayStack } from './chat/ChatOverlayStack';
import { HypeStackCard } from './chat/HypeStackCard';
import { CharityStackCard } from './chat/CharityStackCard';
import { jumpTarget, recenterAfterSearch, stackSpacer } from './chat/stackSpacer';
import { useChatTopStack, type StackKind } from './chat/chatTopStack';
import PollPredictionComposer from './chat/PollPredictionComposer';
import StreamManagerPanel, { type ManagerPanelKind } from './chat/StreamManagerPanel';
import ManageChannelWindow from './chat/ManageChannelWindow';
import { acceptsComposerEvent, managesHere, mustCloseSurfaces, type PaneEventDetail } from './chat/managerStore';
import { useManagerInterest, useStreamManager, useTwitchAccount, type PageId } from '../services/streamManager';

import ConfettiBurst from './ConfettiBurst';
import { useConfettiClearMs } from '../hooks/useConfettiClearMs';
import ViewersPanel from './ViewersPanel';
import ModRoomPane from './modroom/ModRoomPane';
import { EmotePickerPanel, useSwappingSmiley } from './chat/EmotePickerPanel';
import { isCachedModerator, setCachedModerator, loadModeratedChannelIds, subscribeModeratedChannels } from '../services/modRoomService';
import type { ModRoomMember } from '../services/modRoomService';
import { ensureRoom, releaseRoom } from '../services/modRoomManager';
import { useModRoomStore } from '../stores/modRoomStore';
import { WalletFace, WalletMenu, type WalletPoints } from './chat/ChannelWallet';
import { walletHasAny } from '../utils/wallet';
import ChannelToolsMenu, { type DropsTool } from './chat/ChannelToolsMenu';
import { CheerBar } from './chat/CheerBar';
import { TimeoutDetails } from './chat/TimeoutDetails';
import { useCheerDraft } from '../stores/cheerPromptStore';
import { channelToolSections } from '../utils/channelTools';
import ResubNotificationBanner, { ResubNotification } from './ResubNotificationBanner';
import { onOwnSubSettled } from '../utils/ownSubWatch';
import { closeOffer, resubOffer, streakOffer, useOfferClosed } from '../utils/closedOffers';
import WatchStreakBanner, { WatchStreakMilestone } from './WatchStreakBanner';
import { EmoteSet, queueChannelEmotesForCaching, setEmoteCacheBurst, youTubeChannelEmojiRows, type YouTubeChannelEmoji } from '../services/emoteService';
import { useEmotePalette, type PaletteChannel } from '../hooks/useEmotePalette';
import { prefetchChannelBadges } from '../services/badgeService';
import { initializeBadgeImageCache } from '../services/badgeImageCacheService';
import { parseMessage } from '../services/twitchChat';
import { loadFavoriteEmotes } from '../services/favoriteEmoteService';
import { useChatUserStore, type ChatUser } from '../stores/chatUserStore';
import { forceRefreshCosmetics } from '../services/cosmeticsCache';
import MentionAutocomplete from './MentionAutocomplete';
import CommandAutocomplete from './chat/CommandAutocomplete';
import EmoteAutocomplete from './chat/EmoteAutocomplete';
import EmoteSearchList from './chat/EmoteSearchList';
import SendAsPicker from './SendAsPicker';
import { useSendAccountStore } from '../stores/sendAccountStore';
import {
  insertAtCaret,
  getWordRange,
  wordBeforeCaret,
  emoteSearchTrigger,
  wrapIndex,
  emoteOptionId,
  EmoteTabCandidate,
} from '../utils/chatInputWord';
import {
  matchEmoteFill,
  matchEmotes,
  rowsToTabCandidates,
  createRequestSeq,
  type EmoteMatchChannel,
  type EmoteMatchRow,
} from '../services/emoteMatch';
import {
  COMMAND_DEFINITIONS,
  CommandDefinition,
  buildUserCommandDefinitions,
  rankCommandMatches,
} from '../utils/chatCommands';
import { handleSlashCommand } from '../utils/commandHandler';
import { runProviderSlashCommand } from '../utils/providerSlashCommand';
import ChatBurstStatus from './chat/ChatBurstStatus';
import { getRemindFlowSuggestions, tokenizeRemindOverlay } from '../utils/reminderEngine';

import { BackendChatMessage } from '../services/twitchChat';
import { registerChatModController, getChatModController, type ChatModController } from '../keybindings';
import { Tooltip } from './ui/Tooltip';
import { AutomationDot } from './chat/AutomationDot';
import { useAutomationDot } from '../hooks/useAutomationStatus';
import { RoomModeDetails, RoomModeIndicator } from './chat/RoomModeIndicator';
import { summarizeRoomModes } from './chat/roomModeSummary';
import {
  composerInputLook,
  composerLook,
  composerPaddingLeft as composerPaddingLeftFor,
  composerShellLook,
  composerVerticalPadding,
} from './chat/composerParts';
import { ComposerDeck } from './chat/ComposerDeck';
import { ComposerSendButton } from './chat/ComposerSendButton';
import type { MomentEmote } from '../hooks/useEmoteMoment';
import { desktopHints, nextHintEngaged, useGifsOffered } from './chat/composerHints';
import { useLowPower } from '../utils/lowPower';

interface ParsedMessage {
  username: string;
  content: string;
  color: string;
  badges: Array<{ key: string; info: any }>;
  tags: Map<string, string>;
  emotes: string;
}

import { activeChatSlot, usemultiNookStore } from '../stores/multiNookStore';
import { usePinStore } from '../stores/pinStore';
import { useVodReplayStore, useVodReplaySnapshot, setVodReplayShowing } from '../stores/vodReplayStore';
import { SegmentedSelect } from './settings/_primitives';
import type { TwitchStream, HypeTrainData, MentionEntry, MentionPin } from '../types';
import { DesktopPins } from './mentions/DesktopPins';
import { setChatCover } from '../utils/chatCovers';
import { useDesktopMentionChatShown } from '../hooks/useChatSurfaceShown';
import { useNameColorAdjust } from '../hooks/useNameColor';
import type { PinRoomRef } from '../utils/pinSurfaces';

import { Logger } from '../utils/logger';
import { stopArgs, stoppedCollectingToast, stopToast } from '../utils/dropsStop';

// Unsent composer text per channel key, for the per-channel draft restore.
// Only non-empty drafts are kept, newest last, and at most MAX_CHAT_DRAFTS,
// so a long session of channel hopping cannot grow it without end.
const chatDrafts = new Map<string, string>();
const MAX_CHAT_DRAFTS = 50;
/** The most a paste can bring the chat box to, in characters (code points). */
const MAX_COMPOSER_CODE_POINTS = 2000;
function parkDraft(key: string, text: string): void {
  chatDrafts.delete(key);
  if (!text.trim()) return;
  chatDrafts.set(key, text);
  while (chatDrafts.size > MAX_CHAT_DRAFTS) {
    const oldest = chatDrafts.keys().next().value;
    if (oldest === undefined) break;
    chatDrafts.delete(oldest);
  }
}
// A line Twitch refused in a room no chat box shows waits as that room's
// draft, unless one is parked there already (then its Not sent row stays).
setOwnLineParker((line) => {
  if (chatDrafts.has(line.key)) return false;
  parkDraft(line.key, line.text);
  return true;
});
// Every chat pane on a YouTube room hears the same "may not have posted" event
// (the main chat and a docked or MultiChat copy of it), so only the first pane
// to hear it shows the toast.
let lastUnconfirmedSend = { key: '', at: 0 };
function firstToHearUnconfirmed(channel: string, text: string): boolean {
  const key = `${channel}\u0000${text}`;
  const now = Date.now();
  if (lastUnconfirmedSend.key === key && now - lastUnconfirmedSend.at < 3000) return false;
  lastUnconfirmedSend = { key, at: now };
  return true;
}
import { useVisibleInterval } from '../utils/useVisibleInterval';
import { formatUptimeClock, pickLiveStartedAt } from '../utils/streamStats';
import { fitCount } from '../utils/fitNumber';
import { lastLiveLabel } from '../utils/lastLive';
import { moderateWithToast, type ModAction, type ModRequest } from '../services/moderation';
import { openBadgeInfo } from '../stores/badgeSpotlightStore';
import { twitchRowBadgeRef, type TwitchRowBadgeInfo } from '../utils/badgeSpotlight';
import { ListeningStrip } from './chat/ListeningStrip';

/** Renders against a caller-supplied channel (the MultiChat popout). Takes
 *  precedence over both `currentStream` and the MultiNook active slot.
 *  `user_login` and `user_id` are required; the rest is optional and fills the
 *  stream-view chrome (header counters, About panel) with real values, not zeros. */
export interface ChatWidgetChannelOverride {
  user_login: string;
  user_id: string;
  user_name?: string;
  title?: string;
  game_name?: string;
  viewer_count?: number;
  started_at?: string;
  thumbnail_url?: string;
  profile_image_url?: string;
  broadcaster_type?: string;
  is_live?: boolean;
  /** MultiChat only: whether this pane is the active/focused one. The active pane
   *  owns the keyboard-moderation controller (so the popout's hotkeys act on the
   *  pane you're looking at, not every pane at once). */
  is_active?: boolean;
  /** Source platform. Absent/twitch = the full native Twitch path (unchanged).
   *  A non-twitch provider reads the shared `provider:channel` chat slice and
   *  gates off every Twitch-only behavior (Helix polls, points, mod, emotes). */
  provider?: ProviderId;
  /** Which surface this widget is mounted on. Absent means MultiChat (the only
   *  caller that passed an override before the main window could watch provider
   *  streams). 'main' keeps the surface-level affordances that MultiChat hosts
   *  elsewhere — notably the platform connect prompt, which in a popout lives in
   *  the Connections settings tab instead. */
  context?: 'main' | 'multichat';
  /** MultiNook's "Make room for chat": the header folds to one 18px line (state,
   *  viewers, uptime) and its full row slides out below that line when the line
   *  is pointed at. */
  header_tucked?: boolean;
}

function ViewersStat({
  count,
  open,
  onToggle,
  live,
  detail,
}: {
  count: number;
  open: boolean;
  /** Absent where there is no list to open. */
  onToggle?: () => void;
  live: boolean;
  detail?: string | null;
}) {
  const t = useT();
  const fmt = useFormat();
  const body = (
    <>
      {live && <LiveDot />}
      {fmt.number(count)}
    </>
  );
  const toggleTip = open
    ? t('chat-viewers-back')
    : detail
      ? t('chat-viewers-see-who-detail', { detail })
      : t('chat-viewers-see-who');
  return onToggle ? (
    <Tooltip content={toggleTip} side="bottom">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onToggle();
        }}
        className="chat-header-stat chat-header-stat--button pointer-events-auto"
        aria-label={detail ? t('chat-viewers-list-detail', { detail }) : t('chat-viewers-list')}
        aria-pressed={open}
      >
        {body}
      </button>
    </Tooltip>
  ) : (
    <Tooltip content={detail ?? t('chat-widget-watching-now')} side="bottom">
      <span className="chat-header-stat cursor-default pointer-events-auto">{body}</span>
    </Tooltip>
  );
}

/** Live for how long. The widget's tick owns its text. */
function UptimeStat({ textRef, iconSize = 13 }: { textRef: React.RefCallback<HTMLSpanElement>; iconSize?: number }) {
  const t = useT();
  return (
    <Tooltip content={t('chat-widget-live-for')} side="bottom">
      <span className="chat-header-stat chat-header-uptime cursor-default pointer-events-auto">
        <Timer size={iconSize} weight="bold" />
        <span ref={textRef} />
      </span>
    </Tooltip>
  );
}

const NO_TRAINS: readonly HypeTrainData[] = [];

export interface ExternalReplyTarget {
  messageId: string;
  username: string;
  source?: { provider: ProviderId; channel: string; channelName?: string };
  row: BackendChatMessage | null;
}

export interface ChatWidgetProps {
  channelOverride?: ChatWidgetChannelOverride;
  /** Lightweight focus flag for Sliced / MultiChat panes so toggling focus
   *  does not recreate `channelOverride` and re-run channel effects (SN-826). */
  isActive?: boolean;
  /** MultiChat only: the per-pane hype train (polled by MultiChatPane). The main
   *  app leaves this unset and uses the global store value instead. */
  hypeTrainOverride?: HypeTrainData | null;
  /** Saved message filter (settings.chat_query.filters id) this pane starts
   *  on. The pane owns the live value; MultiChat persists it per tab. */
  filterId?: string | null;
  onFilterIdChange?: (id: string | null) => void;
  /** This chat's pin surface id (SN-284): `main-chat`, `dock`, `main-provider`
   *  or `pane:<...>`. Absent: the main window's chat is `main-chat`, any other
   *  override is a pane of its own room. */
  surfaceId?: string;
  /** The MultiChat tab above already names this chat: the header keeps its platform mark
   *  and name out, and leads with the stream instead. */
  namedAbove?: boolean;
  /** MultiNook's one shared chat panel: the bar leads with a tab for every tile's chat. */
  nookTabs?: boolean;
  profileId?: string | null;
  onProfileIdChange?: (id: string | null | undefined) => void;
  hideComposer?: boolean;
  onExternalReply?: (reply: ExternalReplyTarget) => void;
  onExternalInsertText?: (text: string, mode: 'append' | 'replace') => void;
  onRegisterScrollSync?: (
    handle: ChatScrollSyncHandle | null,
    expected?: ChatScrollSyncHandle | null,
  ) => void;
  onUserScrollTimestamp?: (anchorTs: number | null, atBottom: boolean) => void;
  onUserResumeLive?: () => void;
  onExternalShareArmed?: () => void;
  onExternalShareDisarmed?: () => void;
  onRegisterComposerBridge?: (
    bridge: PaneComposerBridge | null,
    expected?: PaneComposerBridge | null,
  ) => void;
}

// Minimum spacing between pause/resume transitions. Real gestures are hundreds
// of ms apart, so this is invisible to users, but it caps machine-speed
// scroll/auto-scroll oscillation so it can never reach React's 50-deep render
// limit. `force` transitions (channel switch, navigation, Resume button) bypass
// it. See `setChatPaused` in ChatWidget.
const PAUSE_SETTLE_MS = 120;

// What the top-of-chat stack keeps while another view replaces the chat (Viewers,
// Mod Room) or search is open: the hype train, which must keep counting down.
const HYPE_ONLY: readonly StackKind[] = ['hype'];

// Structurally complete, empty, frozen. YouTube has no third-party emote fetch,
// so `useChannelEmotes` returns null for it forever, but the picker still needs
// a real EmoteSet to merge the harvested `youtube` slot into. Without a base
// object the merge below short-circuits and every tab renders zero.
const EMPTY_EMOTE_SET = Object.freeze({
  twitch: [],
  bttv: [],
  '7tv': [],
  ffz: [],
  kick: [],
  youtube: [],
}) as unknown as EmoteSet;

// The message-list subtree owns its own per-channel chat subscription, so only
// this panel re-renders on message traffic. Replay mode has no live slice, so
// the parent passes the replay snapshot through as an override.
interface ChatMessagesPanelSource {
  messages: (string | BackendChatMessage)[];
  renderToken: number;
  deletedMessageIds: Set<string>;
  clearedUserContexts: Map<string, { context: ModerationContext; affectedMessageIds: Set<string> }>;
}

export interface OpenReplyThread {
  rootId: string;
  parentId: string;
  context?: ReplyClickContext;
  /** The one chat the thread is read from (a merged feed holds several). */
  channelKey: string;
  /** That chat's channel, for its emotes. */
  emoteTarget: TextEmotesTarget;
}

interface ReplyThreadDrawerProps {
  thread: OpenReplyThread;
  /** The chat panel's live key; ignored while `override` feeds the panel. */
  channelKey: string | null;
  override: ChatMessagesPanelSource | null;
  /** The chat key a buffered row belongs to. */
  scopeOf: (id: string) => string;
  emotes: EmoteSet | null;
  onReply: (root: ReplyThreadEntry) => void;
  onClose: () => void;
  onJump: (id: string) => void;
}

/**
 * A reply thread read live from the chat buffer: new replies appear as they
 * arrive, and replies that scroll out of a fast chat stay listed. It holds its
 * own subscription so message traffic re-renders this drawer only.
 */
export function ReplyThreadDrawer({
  thread,
  channelKey,
  override,
  scopeOf,
  emotes,
  onReply,
  onClose,
  onJump,
}: ReplyThreadDrawerProps) {
  const adjustNameColor = useNameColorAdjust();
  const t = useT();
  const drawerRef = useRef<HTMLDivElement>(null);
  const markInside = useOutsidePress(true, [drawerRef, '.sn-reply-quote', '.sn-reply-chip'], onClose);
  const live = useChannelChat(override ? null : channelKey);
  const src = override ?? live;
  const [view, setView] = useState(
    () =>
      readReplyThread(src.messages, thread.parentId, thread.context, (id) => scopeOf(id) === thread.channelKey)
        .view,
  );
  useEffect(() => {
    const { view: next, liveIds } = readReplyThread(
      src.messages,
      thread.parentId,
      thread.context,
      (id) => scopeOf(id) === thread.channelKey,
    );
    setView((prev) => mergeThread(prev, next, liveIds));
  }, [src.messages, src.renderToken, thread, scopeOf]);

  const texts = useMemo(
    () => [view.root, ...view.replies].filter((entry) => !entry.segments).map((entry) => entry.content),
    [view],
  );
  const textEmotes = useTextEmotes(thread.emoteTarget, texts, emotes);
  const emoteMapOf = (entry: ReplyThreadEntry) =>
    entry.segments ? emoteWordMap(entry.segments, emotes) : textEmotes(entry.content);
  const canReply = isRealMessageId(view.root.id);

  return (
    <div
      ref={drawerRef}
      onPointerDownCapture={markInside}
      data-reply-thread=""
      className="mb-2 rounded-lg border border-borderSubtle bg-glass-raised/95 backdrop-blur-md shadow-sm overflow-hidden"
    >
      <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 border-b border-borderSubtle/70 bg-surface-hover/40">
        <span className="text-[11px] font-semibold text-textSecondary">
          {t('chat-thread-title', { count: 1 + view.replies.length })}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={!canReply}
            onClick={() => onReply(view.root)}
            className="px-1.5 py-0.5 text-[11px] font-medium rounded bg-accent/15 text-accent hover:bg-accent/25 transition-colors disabled:opacity-50 disabled:cursor-default"
          >
            {t('chat-thread-reply')}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('chat-thread-close')}
            className="p-0.5 rounded text-textSecondary hover:text-textPrimary hover:bg-surface-hover transition-colors"
          >
            <X size={13} weight="bold" />
          </button>
        </div>
      </div>
      <div className="max-h-48 overflow-y-auto scrollbar-thin divide-y divide-borderSubtle/40">
        <div
          onClick={() => {
            if (view.root.inHistory) onJump(view.root.id);
          }}
          className={`px-2.5 py-1.5 text-xs ${view.root.inHistory ? 'cursor-pointer hover:bg-surface-hover/50' : ''}`}
        >
          <div className="flex items-center gap-1.5">
            <span className="font-semibold" style={{ color: adjustNameColor(view.root.color) }}>
              {view.root.displayName}
            </span>
            {!view.root.inHistory && (
              <span className="text-[10px] text-textMuted">{t('chat-thread-left-chat-tag')}</span>
            )}
          </div>
          <p className="text-textPrimary/90 break-words leading-snug mt-0.5">
            <EmoteText text={view.root.content} emoteMap={emoteMapOf(view.root)} keyPrefix="thread-root" />
          </p>
        </div>
        {view.replies.map((entry) => (
          <div
            key={entry.id}
            onClick={() => {
              if (entry.inHistory) onJump(entry.id);
            }}
            className={`px-2.5 py-1.5 pl-4 text-xs transition-colors ${entry.inHistory ? 'cursor-pointer hover:bg-surface-hover/50' : ''}`}
          >
            <span className="font-semibold mr-1.5" style={{ color: adjustNameColor(entry.color) }}>
              {entry.displayName}
            </span>
            <span className="text-textPrimary/90 break-words leading-snug">
              <EmoteText text={entry.content} emoteMap={emoteMapOf(entry)} keyPrefix={`thread-${entry.id}`} />
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Stable empty source list. The merge memoizes on this array's identity, so a
 *  fresh `[]` while blend is off would re-run a walk of every open chat slice on
 *  every render of the widget. */
const NO_BLEND_SOURCES: BlendCompanion[] = [];


/** A chatter's line as Rust's session history keeps it (`UserMessageSummary`). */
interface ChatterHistoryRow {
  id: string;
  content: string;
  timestamp: string;
  color?: string;
}

/** Built outside the widget so the sender holds only the chat it was made for,
 *  and a send still waiting when the viewer switches goes where it was typed. */
const providerSenderFor =
  (provider: ProviderId, channel: string | null, providerKey: string | null) =>
  async (
    messageText: string,
    _userInfo?: unknown,
    replyParentMsgId?: string,
    _senderAccount?: unknown,
    _options?: { restoreToComposer?: boolean },
  ) => {
    if (!channel) return;
    let text = messageText;
    let replyTo = replyParentMsgId ?? null;
    // YouTube and TikTok live chat have no reply threads, so a reply becomes
    // the @mention their own clients send. Resolved here because the backend
    // keeps no parent-message cache to look the display name up in.
    if ((provider === 'youtube' || provider === 'tiktok') && replyParentMsgId) {
      const sliceMsgs = providerKey
        ? useChatConnectionStore.getState().channels.get(providerKey)?.messages ?? []
        : [];
      const parent = sliceMsgs.find(
        (m) => typeof m !== 'string' && (m as BackendChatMessage).id === replyParentMsgId,
      ) as BackendChatMessage | undefined;
      const parentName = parent?.display_name || parent?.username;
      if (parentName) text = `${asAtMention(parentName)} ${text}`;
      replyTo = null;
    }
    const outcome = await invoke<{
      message_id: string | null;
      is_sent: boolean;
      drop_reason: string | null;
    }>('provider_send_message', {
      provider,
      channel: channel.toLowerCase(),
      text,
      replyTo,
    });
    // The platform can accept the request and still refuse the message (timeout,
    // slow mode, banned word). Throwing routes into the caller's catch, which
    // restores the composer text and surfaces the reason.
    if (outcome && outcome.is_sent === false) {
      throw new Error(outcome.drop_reason || 'Message not sent');
    }
  };

const providerPauserFor = (providerKey: string | null) => (paused: boolean) => {
  if (providerKey) setChannelPaused(providerKey, paused);
};

/** The chat the composer's @ list is for, and the streamer who leads it. */
interface MentionRoom {
  provider: ProviderId;
  login: string | undefined;
  id: string | undefined;
  name: string | undefined;
}

/** The room's streamer, so the @ list leads with them: in a Twitch room even
 *  before they chat, in a Kick or YouTube room once they have (a Kick room
 *  key need not be the username, a YouTube one is a channel id). */
function mentionLeadOf(room: MentionRoom): ChatUser | null {
  const login = room.login?.toLowerCase();
  if (!login) return null;
  const chatted = useChatUserStore.getState().getUserByUsername(login, room.provider);
  if (chatted) return chatted;
  if (room.provider !== 'twitch') return null;
  return {
    userId: room.id || login,
    username: login,
    displayName: room.name || login,
    color: '',
    lastSeen: 0,
  };
}

/** The @ list for what is typed, the streamer first. A command's username
 *  argument (/ban, /timeout) keeps plain recency. */
const mentionMatchesIn = (room: MentionRoom, query: string, commandArg: boolean): ChatUser[] =>
  useChatUserStore.getState().getMatchingUsers(query, 5, commandArg ? null : mentionLeadOf(room));

/** What decides which commands a person can run in this chat. */
interface CommandAccess {
  isTwitch: boolean;
  isSevenTvEditor: boolean;
  isModerator: boolean;
  isBroadcaster: boolean;
  managesChannel: boolean;
  userCommands: Parameters<typeof buildUserCommandDefinitions>[0];
}

/** The commands this person can run here, then their own custom commands
 *  (always available whatever the role), the one the typed name runs first. */
function commandMatchesFor(access: CommandAccess, query: string): CommandDefinition[] {
  const availableCommands = COMMAND_DEFINITIONS.filter((cmd) => {
    if (cmd.requiresSevenTvEditor && (!access.isTwitch || !access.isSevenTvEditor)) return false;
    if (cmd.category === 'Everyone' || cmd.category === '7TV editor') return true;
    if (cmd.category === 'Moderator' || cmd.category === 'Chat Flow') return access.isModerator;
    if (cmd.category === 'Engagement' || cmd.category === 'Broadcaster') return access.isModerator || access.isBroadcaster;
    // Polls, predictions, title and category: for whoever Rust says manages here (editors too).
    if (cmd.category === 'Channel') return access.managesChannel;
    return false;
  });
  return rankCommandMatches([...availableCommands, ...buildUserCommandDefinitions(access.userCommands)], query);
}

interface ChatMessagesPanelProps {
  /** Live slice key (bare Twitch login / composite provider key); ignored when
   *  an override snapshot is supplied. */
  channelKey: string | null;
  provider: ProviderId;
  providerKey: string | null;
  stream: TwitchStream | null | undefined;
  kickAccountName: string | null;
  onKickModeratorDetected: () => void;
  setIsSharedChat: (v: boolean) => void;
  sharedRoomsRef: React.RefObject<Set<string>>;
  processedIdsRef: React.RefObject<Set<string>>;
  messagesRef: React.RefObject<(string | BackendChatMessage)[]>;
  visibleMessagesRef: React.RefObject<(string | BackendChatMessage)[]>;
  override: ChatMessagesPanelSource | null;
  isPaused: boolean;
  onPauseIntent: (opts?: { deliberate?: boolean; unseen?: number }) => void;
  /** Resume to live, as the Chat Paused button does (ChatMessageList calls it
   *  when a reason picker that paused chat closes). */
  onResumeIntent: () => void;
  onScroll: (distanceToBottom: number, isUserScroll: boolean) => void;
  onUsernameClick: React.ComponentProps<typeof ChatMessageList>['onUsernameClick'];
  onReplyClick: (parentMsgId: string, context?: ReplyClickContext) => void;
  onMessageCopy?: (content: string) => void;
  onEmoteRightClick: (emoteName: string) => void;
  onUsernameRightClick: (messageId: string, username: string) => void;
  onBadgeClick: (badgeKey: string, badgeInfo: Record<string, unknown>) => void;
  highlightedMessageId: string | null;
  modFocusId?: string | null;
  hiddenMessageIds?: Set<string>;
  emotes: EmoteSet | null;
  getMessageId: (message: string | BackendChatMessage) => string | null;
  isModerator?: boolean;
  broadcasterId?: string;
  hoveringRef: React.RefObject<boolean>;
  filterId?: string | null;
  surfaceId?: string;
  isRowHiddenRef?: React.RefObject<((m: BackendChatMessage) => boolean) | null>;
  /** The combined-chat bar above this panel already cleared the floating header. */
  headerSpaceReserved?: boolean;
  /** The floating header's measured height, for when nothing else cleared it. */
  headerInset?: number;
  /** This channel's pinned message ids, for the scrollbar's pinned marks. */
  pinnedIds?: ReadonlySet<string>;
  /** Filled with the list's own glide to the live bottom (ChatMessageList). */
  scrollToBottomRef?: React.RefObject<(() => void) | null>;
  /** Chat Paused, drawn over this panel's own bottom edge: clear of the strips
   *  and the composer below. */
  pausedPill?: React.ReactNode;
  /** The listening pill (and the answer after it), floating over the last
   *  messages at this panel's foot: never over the strips or the composer
   *  below. Chat Paused rises above it while it shows (listeningStrip.css). */
  listeningPill?: React.ReactNode;
  /** What the merged feed or replay shows, for the list's hover pause view key:
   *  `replay:<session>:<resets>`, `blend` or `live`. */
  viewEpoch: string;
  /** Filled by the list: whether it still draws a message id (scrollToMessage). */
  drawnRef: React.RefObject<((id: string) => boolean) | null>;
  isReplay?: boolean;
  scrollSyncRef?: React.RefObject<ChatListScrollSyncApi | null>;
  onUserScrollTimestamp?: (anchorTs: number | null, atBottom: boolean) => void;
}

/** How many consecutive untagged messages end the shared-chat indicator. */
const SHARED_CHAT_END_STREAK = 10;

/** How long a share banner says "shared" before it goes. */
const SHARE_SHOWN_MS = 2500;

const ChatMessagesPanel = ({
  channelKey,
  provider,
  providerKey,
  stream,
  kickAccountName,
  onKickModeratorDetected,
  setIsSharedChat,
  sharedRoomsRef,
  processedIdsRef,
  messagesRef,
  visibleMessagesRef,
  override,
  isPaused,
  onPauseIntent,
  onResumeIntent,
  onScroll,
  onUsernameClick,
  onReplyClick,
  onMessageCopy,
  onEmoteRightClick,
  onUsernameRightClick,
  onBadgeClick,
  highlightedMessageId,
  modFocusId,
  hiddenMessageIds,
  emotes,
  getMessageId,
  isModerator,
  broadcasterId,
  hoveringRef,
  filterId,
  surfaceId,
  isRowHiddenRef,
  headerSpaceReserved,
  headerInset,
  pinnedIds,
  scrollToBottomRef,
  pausedPill,
  listeningPill,
  viewEpoch,
  drawnRef,
  isReplay,
  scrollSyncRef,
  onUserScrollTimestamp,
}: ChatMessagesPanelProps) => {
  const t = useT();
  const live =useChannelChat(override ? null : channelKey);
  const src: ChatMessagesPanelSource = override ?? live;
  const historyLoaded = useChannelChatMeta(override ? null : channelKey).historyLoaded;
  // A saved filter narrows this pane to rows the Rust rule engine stamped
  // with its id (metadata.filter_ids). Render-time only, so switching the
  // filter never drops history; O(buffer) per flush, and the buffer is capped.
  // Local views (/localmod, /localsub, /localascii) narrow it further, on the
  // built-in ids the same engine stamps on every message.
  const localViewKey = useLocalViewFilterIds(channelKey, surfaceId).join(',');
  const localR9k = useLocalR9kActive(channelKey, surfaceId);
  const effectiveChat = useEffectiveChatSettings();
  const repeatSettings = effectiveChat.messageRepeat;
  const currentUser = useAppStore((s) => s.currentUser);
  const deletedStyle = effectiveChat.chatDesign?.deleted_message_style ?? 'strikethrough';
  const hideSharedChat = effectiveChat.chatDesign?.hide_shared_chat ?? false;
  const hiddenEvents = effectiveChat.hiddenProviderEvents;
  const showModMessages = effectiveChat.showModMessages;
  const streamerModeActive = useStreamerMode((st) => st.active);
  const connectedKickLogin = usePlatformAccountStore((s) =>
    s.kick.connected ? (s.kick.name?.toLowerCase() ?? null) : null,
  );
  const isRowHidden = useCallback(
    (m: BackendChatMessage): boolean => {
      if (isHiddenEvent(m, hiddenEvents)) return true;
      if (!showModMessages && isModActionRow(m)) return true;
      if (m.id && hiddenMessageIds?.has(m.id)) return true;
      if (deletedStyle === 'hidden' && m.id) {
        if (src.deletedMessageIds.has(m.id)) return true;
        const entry = m.user_id ? src.clearedUserContexts.get(m.user_id) : undefined;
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
      hiddenMessageIds,
      deletedStyle,
      src.deletedMessageIds,
      src.clearedUserContexts,
      streamerModeActive,
      hideSharedChat,
    ],
  );
  const filteredMessages = useMemo(() => {
    const base = filterId
      ? src.messages.filter(
          (m) => typeof m !== 'string' && !!m.metadata?.filter_ids?.includes(filterId),
        )
      : src.messages;
    const afterLocal = localViewKey
      ? base.filter((m) => passesLocalViews(m, localViewKey.split(',')))
      : base;
    if (
      effectiveChat.profileFilterIds.length === 0 &&
      !effectiveChat.profileSavedFilterId
    ) {
      return afterLocal;
    }
    return afterLocal.filter((m) => passesProfileFilters(m, effectiveChat));
  }, [src.messages, filterId, localViewKey, effectiveChat]);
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
  useAutoTranslateFeed({
    messages: shownMessages,
    channelKey,
    emotes,
    disabled: Boolean(isReplay || isPaused),
  });
  const addUser = useChatUserStore((state) => state.addUser);
  const sharedChatQuietRef = useRef(0);

  // Keyboard moderation reads the visible messages synchronously through this
  // ref; the panel keeps it fresh.
  useEffect(() => {
    messagesRef.current = src.messages;
  }, [src.messages, src.renderToken, messagesRef]);

  useEffect(() => {
    visibleMessagesRef.current = shownMessages;
  }, [shownMessages, visibleMessagesRef]);

  useEffect(() => {
    if (isRowHiddenRef) isRowHiddenRef.current = isRowHidden;
  }, [isRowHidden, isRowHiddenRef]);

  // Extract the message id CHEAPLY (regex on raw IRC tags, or the object's
  // `id`) and check processedMessageIdsRef BEFORE calling the far more
  // expensive parseMessage. Parsing the whole capped array on every render
  // stalls the main thread in a fast chat, since almost all of it is already
  // processed.
  useEffect(() => {
    const seen = processedIdsRef.current;
    const currentIds = new Set<string>();

    for (const message of src.messages) {
      let msgId: string | undefined;
      if (typeof message === 'string') {
        const m = message.match(/(?:^@|;)id=([^;\s]+)/);
        msgId = m ? m[1] : undefined;
      } else {
        msgId = message.id;
      }

      if (msgId) {
        currentIds.add(msgId);
        if (seen.has(msgId)) continue;
        seen.add(msgId);
      }

      try {
        let parsed: ParsedMessage;
        let userId: string | undefined;
        let username: string | undefined;
        let displayName: string | undefined;
        let userColor: string | undefined;

        if (typeof message === 'string') {
          const channelIdMatch = message.match(/room-id=([^;]+)/);
          const channelId = channelIdMatch ? channelIdMatch[1] : undefined;
          parsed = parseMessage(message, channelId);
          userId = parsed.tags.get('user-id');
          username = parsed.username;
          displayName = parsed.tags.get('display-name') || parsed.username;
          userColor = parsed.color;
        } else {
          parsed = parseMessage(message);
          userId = message.tags['user-id'] || message.user_id;
          username = message.username;
          displayName = message.display_name || message.username;
          userColor = message.color || parsed.color;
        }

        // The platform THIS row came from, which is not the panel's `provider`
        // once a merged feed is showing the streamer's other platforms too.
        // Everything below that identifies a person, or asks "am I a mod here",
        // has to use this: raw platform user ids collide across platforms (Kick
        // user 676 and Twitch user 676 are different people), and the panel-level
        // provider would file one under the other's namespace.
        const msgProvider = rowProvider(message, provider);
        const msgIsHome = msgProvider === provider;

        // YouTube ships each custom emoji inline with the message that uses it and
        // offers no set to fetch, so the picker learns them here. Segments come off
        // the BACKEND message (Rust pre-parses them); `parsed` doesn't carry them.
        // Home rows only, and deliberately so: the picker exists to SEND, and the
        // composer always sends to the channel being watched. Learning a blended
        // YouTube companion's emoji would file them under a channel you cannot
        // send them to, under a key space (case-preserving) that the lowercased
        // routing channel on the row cannot reconstruct.
        if (msgIsHome && msgProvider === 'youtube' && providerKey && typeof message !== 'string') {
          const segments = message.segments;
          if (segments?.length) {
            useProviderEmoteStore.getState().harvest(providerKey, segments);
          }
        }

        // Shared-chat detection, incremental: a cross-room message flips the
        // sticky flag and prefetches the source room's badge metadata ONCE
        // (subscriber/bits/founder badges render blank without that prefetch).
        // Home rows only. The quiet streak below reads "no source-room-id" as
        // "the shared-chat session ended", and companion rows never carry that
        // tag — ten of them in a row would silently drop the indicator and its
        // badge prefetch in the middle of a live shared-chat session.
        if (msgIsHome && msgProvider === 'twitch') {
          const srcRoom =
            typeof message === 'string'
              ? parsed.tags.get('source-room-id')
              : message.tags['source-room-id'];
          const ownRoom =
            typeof message === 'string'
              ? parsed.tags.get('room-id')
              : message.tags['room-id'];
          if (srcRoom && ownRoom && srcRoom !== ownRoom) {
            sharedChatQuietRef.current = 0;
            setIsSharedChat(true);
            if (!sharedRoomsRef.current.has(srcRoom)) {
              sharedRoomsRef.current.add(srcRoom);
              prefetchChannelBadges(srcRoom).catch((err) =>
                Logger.warn('[ChatWidget] Failed to prefetch badges for shared channel:', srcRoom, err),
              );
              // Rows from the guest channel resolve against its own badge set
              // (its sub badges, its moderator / VIP art), so index it too.
              void import('../services/twitchBadges').then(({ initializeBadgeCache }) =>
                initializeBadgeCache(srcRoom),
              );
            }
          } else if (srcRoom) {
            // Still in the session, just a message from this channel itself.
            sharedChatQuietRef.current = 0;
          } else if (++sharedChatQuietRef.current >= SHARED_CHAT_END_STREAK) {
            // Twitch tags EVERY message in a shared-chat session with source-room-id,
            // including the host channel's own, so messages arriving without it mean the
            // session ended. Without this the flag stays set until the next channel
            // change.
            //
            // A streak rather than a single miss: the docs describe the tag's presence
            // without guaranteeing it on every message shape, and one stray untagged line
            // must not flicker the indicator.
            setIsSharedChat(false);
          }
        }

        // Home rows only. `badges` has the same shape on every provider, so this
        // shape test does not discriminate: watching Kick with the linked Twitch
        // blended in, your own Twitch broadcaster badge would flip this and light
        // up Kick mod tools for a channel you do not moderate.
        if (
          msgIsHome &&
          msgProvider !== 'twitch' &&
          kickAccountName &&
          typeof message !== 'string' &&
          ((message.username as string) || '').toLowerCase() === kickAccountName
        ) {
          const mBadges = (message.badges as Array<{ name?: string }> | undefined) || [];
          if (mBadges.some((b) => b.name === 'moderator' || b.name === 'broadcaster')) {
            onKickModeratorDetected();
          }
        }

        if (userId) {
          // Add user to mention autocomplete store. Channel context drives
          // third-party badge resolution inside the store.
          if (username && displayName) {
            // The `stream` fallbacks describe the channel being WATCHED, so they
            // are only right for a row from it. A companion row in a merged feed
            // carries neither IRC room tag, and falling through would resolve its
            // chatter's third-party badges against the watched broadcaster's room
            // — the wrong channel's badges, or none. No context is the honest
            // answer there; the store already accepts being given none.
            const channelId = msgIsHome
              ? parsed.tags.get('source-room-id') ||
                parsed.tags.get('room-id') ||
                stream?.user_id ||
                ''
              : parsed.tags.get('source-room-id') || parsed.tags.get('room-id') || '';
            const channelName = msgIsHome
              ? stream?.user_login || stream?.user_name || parsed.tags.get('room') || ''
              : parsed.tags.get('room') || '';
            addUser(
              {
                // Namespace non-Twitch chatters so their 7TV cosmetics resolve
                // under the right platform and never collide with a Twitch id of
                // the same number. Twitch stays the bare id (byte-identical). This
                // matches ChatMessage's `cosmeticsKey`.
                userId: msgProvider === 'twitch' ? userId : `${msgProvider}:${userId}`,
                username,
                displayName,
                color: userColor || '#9147FF',
              },
              channelId ? { channelId, channelName } : undefined,
            );
          }
        }
      } catch (err) {
        Logger.error('[ChatWidget] Failed to parse message:', err, message);
      }
    }

    // Drop processed-IDs for messages that have rolled out of the array.
    // Without this the set would grow unbounded across the session.
    for (const id of seen) {
      if (!currentIds.has(id)) seen.delete(id);
    }
    // `renderToken` stays in the deps alongside `messages`. The store writes a
    // fresh array per change, so identity alone would cover the Twitch path, but
    // the token also covers provider snapshots and any future in-place writer.
    // A missed run means chatters never reach the chat-user store and never
    // resolve 7TV cosmetics. Re-running per flush is cheap: every message already
    // handled is skipped, so each new one is parsed exactly once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src.messages, src.renderToken, addUser]);

  return (
    <div
      className="sn-chat-panel relative flex-1 overflow-hidden animate-panel-slide-down"
      onMouseEnter={() => { hoveringRef.current = true; }}
      onMouseLeave={() => { hoveringRef.current = false; }}
    >
      {src.messages.length === 0 ? (
        <div className="h-full flex items-center justify-center px-6">
          {historyLoaded ? (
            <p className="text-center text-[13px] text-textMuted">{t('chat-widget-no-recent')}</p>
          ) : (
            <p className="text-textSecondary text-sm">{t('chat-widget-waiting')}</p>
          )}
        </div>
      ) : (
        <ErrorBoundary componentName="ChatWidgetList" reportToLogService={true}>
          <ChatMessageList
            messages={shownMessages}
            renderToken={src.renderToken}
            isPaused={isPaused}
            onPauseIntent={onPauseIntent}
            onResumeIntent={onResumeIntent}
            onScroll={onScroll}
            onUsernameClick={onUsernameClick}
            onReplyClick={onReplyClick}
            onMessageCopy={onMessageCopy}
            onEmoteRightClick={onEmoteRightClick}
            onUsernameRightClick={onUsernameRightClick}
            onBadgeClick={onBadgeClick}
            highlightedMessageId={highlightedMessageId}
            modFocusId={modFocusId}
            deletedMessageIds={src.deletedMessageIds}
            hiddenMessageIds={hiddenMessageIds}
            clearedUserContexts={src.clearedUserContexts}
            emotes={emotes}
            getMessageId={getMessageId}
            isModerator={isModerator}
            broadcasterId={broadcasterId}
            homeProvider={provider}
            headerSpaceReserved={headerSpaceReserved}
            headerInset={headerInset}
            pinnedIds={pinnedIds}
            scrollToBottomRef={scrollToBottomRef}
            scrollSyncRef={scrollSyncRef}
            onUserScrollTimestamp={onUserScrollTimestamp}
            hoverPause
            viewKey={`${channelKey ?? ''}|${filterId ?? ''}|${localViewKey}|${viewEpoch}`}
            drawnRef={drawnRef}
            repeatMap={repeatMap}
            emptyNote={
              (Boolean(filterId) || Boolean(localViewKey)) &&
              src.messages.length > 0 &&
              shownMessages.length === 0
                ? t('chat-widget-no-filter-match')
                : null
            }
          />
        </ErrorBoundary>
      )}
      {listeningPill}
      {pausedPill}
    </div>
  );
};

// "N new since paused". Isolated here so its per-flush subscription re-renders
// only this span, never the widget. Takes the slice keys it should count rather
// than one channel: a merged feed's "N new" is the total across every source,
// and reading only the watched channel would under-count it by however much the
// companions said while you were away.
const PausedNewCount = ({ sliceKeys, isPaused, carried }: { sliceKeys: string; isPaused: boolean; carried: number }) => {
  const t = useT();
  const delta = usePausedNewCount(sliceKeys, isPaused, carried);
  // Capped at 99+: a busy room passes thousands in seconds, and the pill
  // must stay one line.
  return delta > 0 ? <> {t('chat-widget-new-count', { shown: fitCount(delta) })}</> : null;
};

const ChatWidgetInner = ({
  channelOverride,
  isActive: isActiveProp,
  hypeTrainOverride,
  filterId: filterIdProp,
  onFilterIdChange,
  surfaceId: surfaceIdProp,
  namedAbove = false,
  nookTabs = false,
  hideComposer = false,
  onExternalReply,
  onExternalInsertText,
  onRegisterScrollSync,
  onUserScrollTimestamp,
  onUserResumeLive,
  onExternalShareArmed,
  onExternalShareDisarmed,
  onRegisterComposerBridge,
}: ChatWidgetProps = {}) => {
  const hideComposerRef = useRef(hideComposer);
  const onExternalReplyRef = useRef(onExternalReply);
  const onExternalInsertTextRef = useRef(onExternalInsertText);
  const onUserResumeLiveRef = useRef(onUserResumeLive);
  const onExternalShareArmedRef = useRef(onExternalShareArmed);
  const onExternalShareDisarmedRef = useRef(onExternalShareDisarmed);
  const listScrollSyncRef = useRef<ChatListScrollSyncApi | null>(null);
  const preFillCommandRef = useRef<(cmdText: string) => void>(() => {});
  useLayoutEffect(() => {
    hideComposerRef.current = hideComposer;
    onExternalReplyRef.current = onExternalReply;
    onExternalInsertTextRef.current = onExternalInsertText;
    onUserResumeLiveRef.current = onUserResumeLive;
    onExternalShareArmedRef.current = onExternalShareArmed;
    onExternalShareDisarmedRef.current = onExternalShareDisarmed;
  });
  const effectiveChat = useEffectiveChatSettings();
  const chatBackground = chatBackgroundAttr(effectiveChat.chatDesign?.chat_background);
  const { profile: activeProfile, onPaneOverrideChange } = useChatProfileControl();
  const t = useT();
  const fmt = useFormat();
  // Single source of truth for the source platform. Twitch (the default) runs the
  // entire native path below unchanged; a non-twitch provider reads the shared
  // `provider:channel` slice and every Twitch-only effect early-returns on it.
  const provider: ProviderId = channelOverride?.provider ?? 'twitch';
  const isTwitch = provider === 'twitch';
  const isMainSurface = !channelOverride || channelOverride.context === 'main';

  // Message-source seam. Both hooks ALWAYS run
  // (rules-of-hooks); we select by provider. Twitch -> `chat` IS the
  // useTwitchChat() result. A provider -> read its already-
  // connected slice (the MultiChat add-source flow connected it) and stub the
  // Twitch-only actions (connect is a no-op; send is read-only until OAuth).
  const twitchChat = useTwitchChat();
  const providerKey =
    !isTwitch && channelOverride ? makeKey(provider, channelOverride.user_login.toLowerCase()) : null;
  const providerMeta = useChannelChatMeta(providerKey);
  // Hoisted out of the memo below so their identities survive a flush. The memo
  // recomputes on every renderToken bump, so functions declared inline in it
  // would churn per frame and destabilize everything downstream (setChatPaused
  // depends on setPaused, and the message list's handlers depend on that).
  const providerConnectChat = useCallback(async () => {}, []);
  const providerRoom = channelOverride?.user_login ?? null;
  const providerSendMessage = useMemo(
    () => providerSenderFor(provider, providerRoom, providerKey),
    [provider, providerRoom, providerKey],
  );
  const providerSetPaused = useMemo(() => providerPauserFor(providerKey), [providerKey]);
  const providerChat = useMemo(
    () => ({
      connectChat: providerConnectChat,
      sendMessage: providerSendMessage,
      isConnected: providerMeta.isConnected,
      error: providerMeta.error,
      setPaused: providerSetPaused,
      roomState: providerMeta.roomState,
      userBadges: providerMeta.userBadges,
    }),
    [
      providerMeta.isConnected,
      providerMeta.error,
      providerMeta.roomState,
      providerMeta.userBadges,
      providerConnectChat,
      providerSendMessage,
      providerSetPaused,
    ],
  );
  // VOD chat replay seam. In the main widget (never a popout) while a VOD is
  // playing, the panel defaults to synced historical chat and can toggle to the
  // channel's live chat. The replay hook always runs (rules of hooks); we just
  // select it as the message source when in replay mode. Replay is read-only.
  // Read before the replay seam below, which gates on it.
  const currentMediaType = useAppStore((s) => s.currentMediaType);
  const currentStreamUrl = useAppStore((s) => s.streamUrl);
  const currentVodPlayback = useAppStore((s) => s.vodPlayback);
  const replayChat = useVodReplaySnapshot();
  const replayActive = useVodReplayStore((s) => s.active);
  // The toggle is available whenever a VOD replay session exists - started for a
  // VOD opened from the Videos list OR via the offline-channel button. Never in
  // popouts (they always show their own live channel), and never over a LIVE
  // room or an idle offline room without an active VOD playing (SN-544).
  const isVodReplay =
    !channelOverride &&
    replayActive &&
    (currentMediaType === 'video' ||
      currentMediaType === 'clip' ||
      (currentMediaType === 'offline_chat' &&
        Boolean(currentVodPlayback) &&
        Boolean(currentStreamUrl) &&
        currentStreamUrl !== 'offline'));
  // The VOD Chat / Live Chat switch lives in the replay store, shared with the
  // phone's chat pane; a new VOD always starts on replay, and switching back to
  // replay catches up to the playhead at once.
  const chatMode = useVodReplayStore((s) => s.showing);
  const chat = isVodReplay && chatMode === 'replay' ? replayChat : isTwitch ? twitchChat : providerChat;
  const { connectChat, sendMessage, isConnected, setPaused: setBufferPaused, roomState, userBadges } = chat;

  // Kick sending requires a connected Kick account (OAuth). Connection state
  // comes from the shared store, which is event-driven.
  const kickConnected = usePlatformAccountStore((s) => provider === 'kick' && s.kick.connected);
  // Set when StreamNook signed you out of Twitch itself: Twitch sends wait on a
  // new sign-in, and the composer says so instead of swallowing input.
  const twitchSignInOwedFor = useAccountRosterStore((s) => (isTwitch ? twitchSignInReason(s.roster) : null));
  const twitchSignInOwed = twitchSignInOwedFor !== null;
  // The connected Kick account's username, lowercased — used to spot our OWN
  // (badged) messages so we can tell whether we may moderate this Kick channel
  // (Kick gives no Twitch-style USERSTATE with our role).
  const kickAccountName = usePlatformAccountStore((s) =>
    provider === 'kick' && s.kick.connected ? (s.kick.name?.toLowerCase() ?? null) : null,
  );
  // YouTube sending + moderation drive the webview-session login.
  const youtubeConnected = usePlatformAccountStore(
    (s) => provider === 'youtube' && s.youtube.connected,
  );
  // TikTok sends through the signed-in TikTok page (Rust `tiktok_send`).
  const tiktokConnected = usePlatformAccountStore(
    (s) => provider === 'tiktok' && s.tiktok.connected,
  );
  // The sign-in chips offer only what this build can sign in to (Rust's roster).
  const youtubeCanSignIn = usePlatformAccountStore((s) => s.youtube.canSignIn);
  const tiktokCanSignIn = usePlatformAccountStore((s) => s.tiktok.canSignIn);
  const connectPlatformAccount = usePlatformAccountStore((s) => s.connect);
  // YouTube exposes no "are you a mod" flag, so the backend probes a message's
  // context menu. This one is a REAL network probe, not a local read, so it stays
  // a poll — the answer depends on a message having been seen and on the probe
  // succeeding. Visibility-gated now, so a backgrounded window stops asking; the
  // backend also rate-limits a failing probe to once a minute.
  const [youtubeCanModerate, setYoutubeCanModerate] = useState(false);
  const youtubeSlug = channelOverride?.user_login;
  const canModerateActive = provider === 'youtube' && youtubeConnected && !!youtubeSlug;
  // Cleared on every channel change too: the previous channel's answer must not
  // grant mod tools here while the new probe is in flight.
  useEffect(() => {
    setYoutubeCanModerate(false);
  }, [canModerateActive, youtubeSlug]);
  useEffect(() => {
    if (!canModerateActive) return;
    let active = true;
    invoke<boolean>('youtube_can_moderate', { channel: youtubeSlug })
      .then((c) => {
        if (active) setYoutubeCanModerate(c);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [canModerateActive, youtubeSlug]);
  useVisibleInterval(() => {
    if (!canModerateActive) return;
    invoke<boolean>('youtube_can_moderate', { channel: youtubeSlug })
      .then(setYoutubeCanModerate)
      .catch(() => {});
  }, 8000);
  // Kick's authoritative mod check. The badge heuristic below can only learn our
  // role once we have SPOKEN in the channel, so a moderator who is only watching
  // had no mod controls at all. Deliberately NOT polled: unlike YouTube's probe
  // (which depends on a message having been seen), this asks Kick directly and
  // the answer is near-static, and the heuristic still covers a mid-session
  // promotion. The backend caches for 5 minutes, negatives included.
  const [kickViewer, setKickViewer] = useState<{
    can_moderate: boolean;
    following_since: string | null;
    subscribed_for: number;
  } | null>(null);
  const kickCanModerate = kickViewer ? kickViewer.can_moderate : null;
  const kickSlug = provider === 'kick' ? channelOverride?.user_login?.toLowerCase() : undefined;
  const kickModActive = provider === 'kick' && kickConnected && !!kickSlug;
  useEffect(() => {
    if (kickModActive) return;
    setKickViewer(null);
  }, [kickModActive]);
  useEffect(() => {
    if (!kickModActive) return;
    let active = true;
    invoke<{ can_moderate: boolean; following_since: string | null; subscribed_for: number }>(
      'kick_viewer_state',
      { channel: kickSlug },
    )
      .then((v) => {
        if (active) setKickViewer(v);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [kickModActive, kickSlug]);
  // Field selectors instead of whole-store subscriptions: ChatWidget re-renders
  // only when these specific fields change, not on every unrelated store tick.
  const rawCurrentStream = useAppStore((s) => s.currentStream);
  const currentUser = useAppStore((s) => s.currentUser);
  const openEmoteSets = useAppStore((s) => s.openEmoteSets);
  const externalDropsProvider = useAppStore((s) => s.externalDropsProvider);
  const globalHypeTrain = useAppStore((s) => s.currentHypeTrain);
  // In MultiChat the pane drives its own hype train (via the prop); the main app
  // uses the global store value. Resolving it here means the banner, countdown
  // and level-up logic below all work per-pane with no further changes.
  const currentHypeTrain = channelOverride ? (hypeTrainOverride ?? null) : globalHypeTrain;
  const hypeTrains = useMemo(() => (currentHypeTrain ? [currentHypeTrain] : []), [currentHypeTrain]);
  const isMultiNookActive = usemultiNookStore((s) => s.isMultiNookActive);
  const nookTabsShown = usemultiNookStore((s) => nookTabs && s.isMultiNookActive && s.slots.length > 1);
  // The chat dock, main window only (MultiNook picks its chat among tiles).
  // While anything is docked the window keeps several chats, so nothing here
  // may treat a switch between them as leaving a channel.
  const dockChats = useChatDockStore((s) => s.chats);
  const dockHeld = isMainSurface && dockChats.length > 0 && !isMultiNookActive;
  const dockTabs = useAppStore((s) => s.settings.chat_design?.chat_dock_switcher === 'tabs') && dockHeld;
  const dockSwitcherFloor = useDockSwitcherFloor();
  const { activeChatChannelId, slots } = useMultiNookChatFocus(!!channelOverride);

  const currentStream = useMemo(() => {
    // Popout (StreamNook MultiChat) channel takes priority. Synthesizes a
    // TwitchStream from caller-supplied metadata; the popout polls Helix for
    // viewer count / uptime / game / title and threads them through here.
    if (channelOverride) {
      return {
        id: channelOverride.user_id,
        user_id: channelOverride.user_id,
        user_login: channelOverride.user_login,
        user_name: channelOverride.user_name || channelOverride.user_login,
        game_id: '',
        game_name: channelOverride.game_name ?? '',
        type: channelOverride.is_live === false ? '' : 'live',
        title: channelOverride.title ?? '',
        viewer_count: channelOverride.viewer_count ?? 0,
        // Empty (not `new Date()`) when the start time is unknown: faking "now"
        // made the uptime tick from when you opened the chat (a fake local start)
        // and flip to that whenever a meta poll briefly lacked started_at. Empty
        // just hides the uptime until the real start time is known.
        started_at: channelOverride.started_at ?? '',
        language: 'en',
        thumbnail_url: channelOverride.thumbnail_url ?? '',
        profile_image_url: channelOverride.profile_image_url,
        broadcaster_type: channelOverride.broadcaster_type,
        is_live: channelOverride.is_live ?? true,
        tag_ids: [],
        is_mature: false,
      } as TwitchStream;
    }
    if (isMultiNookActive) {
      // Use the same `activeChatSlot` resolver as App.tsx so switching Twitch
      // tiles in MultiNook never falls back to a stale solo `rawCurrentStream` (SN-812).
      const activeSlot = activeChatSlot(slots, activeChatChannelId);
      if (activeSlot) {
        return {
          id: activeSlot.channelId || activeSlot.id,
          user_id: activeSlot.channelId || '',
          user_login: activeSlot.channelLogin,
          user_name: activeSlot.channelName || activeSlot.channelLogin,
          game_id: '',
          game_name: 'multi-nook',
          type: 'live',
          title: `multi-nook: ${activeSlot.channelName || activeSlot.channelLogin}`,
          viewer_count: 0,
          started_at: activeSlot.offline || activeSlot.loadError ? '' : (activeSlot.startedAt || ''),
          language: 'en',
          thumbnail_url: '',
          tag_ids: [],
          is_mature: false,
          // Rust's grid live check (Twitch tiles): an offline tile's chat says
          // when it was last live, as everywhere else.
          is_live: activeSlot.offline !== true,
        } as TwitchStream;
      }
    }
    return rawCurrentStream;
  }, [channelOverride, rawCurrentStream, isMultiNookActive, activeChatChannelId, slots]);

  // Kick has no USERSTATE, so derive our role from our OWN messages: the
  // panel's per-new-message loop spots our moderator/broadcaster badge (matched
  // by the connected Kick username) and reports it once, sticky until the
  // channel changes.
  const [kickModDetected, setKickModDetected] = useState(false);
  const onKickModeratorDetected = useCallback(() => setKickModDetected(true), []);
  // Our Twitch badges for the channel this pane SHOWS. `userBadges` from the
  // chat hook follows the channel it has finished joining, which trails a
  // switch by the whole JOIN round trip; read through it, the previous
  // channel's moderator badge granted mod tools (and wrote the mod-room cache)
  // in a channel where we are not a moderator. null until USERSTATE lands; ''
  // once Twitch confirms we hold no badges here.
  const twitchBadgeMeta = useChannelChatMeta(
    isTwitch && chat !== replayChat ? currentStream?.user_login?.toLowerCase() ?? null : null,
  );
  const ownTwitchBadges = twitchBadgeMeta.userBadges;
  const connectionMeta = useChannelChatMeta(isTwitch ? (currentStream?.user_login?.toLowerCase() ?? null) : providerKey);
  const connectionStatus = chatConnectionStatus({
    isConnected,
    everConnected: connectionMeta.everConnected,
    error: connectionMeta.error,
  });
  const connectionWord =
    connectionStatus === 'reconnecting'
      ? t('chat-status-reconnecting')
      : connectionStatus === 'connecting'
        ? t('chat-status-connecting')
        : t('chat-status-disconnected');
  const isModerator = useMemo(() => {
    if (provider === 'youtube') return youtubeCanModerate;
    // The API answer wins once it arrives, but the badge heuristic stays as an OR:
    // a promotion made during this session shows up in our badges long before the
    // cached probe expires.
    if (provider === 'kick') {
      return kickCanModerate === null ? kickModDetected : kickCanModerate || kickModDetected;
    }
    if (!isTwitch) return false; // tiktok + other read-only providers: no mod actions
    if (!ownTwitchBadges) return false;
    return /(?:^|,)(?:moderator|broadcaster)\//.test(ownTwitchBadges);
  }, [provider, youtubeCanModerate, isTwitch, kickModDetected, kickCanModerate, ownTwitchBadges]);
  
  const [messageInput, setMessageInput] = useState('');
  // Put text in the box and the caret at its end (the cheer bar's remove and
  // a refused cheer coming back).
  const setComposerText = useCallback((text: string) => {
    setMessageInput(text);
    inputRef.current?.focus({ preventScroll: true });
    setTimeout(() => inputRef.current?.setSelectionRange(text.length, text.length), 0);
  }, []);
  // Per-channel drafts: switching channels parks the unsent text and brings
  // back whatever was typed there before (module-level, survives remounts).
  const draftKeyRef = useRef<string | null>(null);
  // Other providers derive the countdown from the last line sent in this pane.
  const [lastSent, setLastSent] = useState<{ channel: string | null; at: number } | null>(null);
  const pendingSlowSends = useRef(new Set<string>());
  const pendingMomentProviderSends = useRef<Set<string>>(new Set());
  const draftEdits = useRef(0);
  // A YouTube send whose answer came back without its posted row counts as
  // sent. Rust watches chat for the row and says so here when it never came,
  // so the text can be put back and sent again.
  useEffect(() => {
    if (!providerKey) return;
    const key = providerKey.toLowerCase();
    let disposed = false;
    let unlisten: (() => void) | null = null;
    void listen<{ channel: string; text: string }>('provider-send-unconfirmed', (event) => {
      if (event.payload.channel.toLowerCase() !== key) return;
      const text = event.payload.text;
      if (!firstToHearUnconfirmed(key, text)) return;
      useAppStore.getState().addToast(translate('chat-widget-youtube-unconfirmed'), 'warning', {
        label: translate('chat-widget-restore'),
        onClick: () => {
          if (hideComposerRef.current && onExternalInsertTextRef.current) {
            onExternalInsertTextRef.current(text, 'append');
            return;
          }
          setMessageInput((prev) => (prev.trim() ? `${prev} ${text}` : text));
        },
      });
    }).then((fn) => {
      if (disposed) fn();
      else unlisten = fn;
    });
    return () => {
      disposed = true;
      unlisten?.();
    };
  }, [providerKey]);
  const [activeView, setActiveView] = useState<'chat' | 'viewers' | 'modroom'>('chat');
  // Streamer mode (Rust-owned flag): hides the viewer count here.
  const streamerModeActive = useStreamerMode((st) => st.active);
  useEffect(() => {
    useStreamerMode.getState().start();
  }, []);
  const [searchOpen, setSearchOpen] = useState(false);
  const searchOpenRef = useRef(false);
  useEffect(() => {
    searchOpenRef.current = searchOpen;
  }, [searchOpen]);
  // Saved message filter bound to this pane (settings.chat_query.filters).
  const [filterId, setFilterIdState] = useState<string | null>(filterIdProp ?? null);
  useEffect(() => {
    setFilterIdState(filterIdProp ?? null);
  }, [filterIdProp]);
  const setFilterId = useStableHandler((id: string | null) => {
    setFilterIdState(id);
    onFilterIdChange?.(id);
  });
  const [modRoomStatus, setModRoomStatus] = useState<{
    memberCount: number;
    encrypted: boolean;
    connected: boolean;
    members: ModRoomMember[];
  }>({
    memberCount: 0,
    encrypted: false,
    connected: false,
    members: [],
  });

  // Optimistic mod-room eligibility: show the toggle instantly on revisit from a
  // per-channel cache while USERSTATE (isModerator) confirms or clears it. Safe to
  // be optimistic — the gate verifies mod status server-side.
  const [cachedMod, setCachedMod] = useState(false);
  useEffect(() => {
    setCachedMod(isCachedModerator(currentStream?.user_id));
  }, [currentStream?.user_id]);
  useEffect(() => {
    // Twitch only: a Kick/YouTube provider snapshot must never write its channel
    // id into the Twitch mod-room cache (the id namespaces collide).
    if (!isTwitch) return;
    const id = currentStream?.user_id;
    // Persist only once USERSTATE has resolved for THIS channel. An empty badge
    // list is an answer too (no badges here), and it must clear a stale flag.
    if (!id || ownTwitchBadges == null) return;
    setCachedModerator(id, isModerator);
    setCachedMod(isModerator);
  }, [isTwitch, isModerator, ownTwitchBadges, currentStream?.user_id]);
  // Mod rooms are Twitch-only: without the isTwitch gate, a Kick/YouTube
  // moderator in an override pane would get a Mods toggle whose channel id
  // belongs to the wrong platform.
  const modRoomEligible = isTwitch && (isModerator || cachedMod);

  // Keep the room connected while watching a moderated channel, independent of
  // which view is showing, so unread/mention badges work from the Chat view.
  useEffect(() => {
    const id = currentStream?.user_id;
    if (!id || !modRoomEligible) return;
    ensureRoom(id);
    return () => releaseRoom(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modRoomEligible, currentStream?.user_id]);

  const modRoomUnread = useModRoomStore((s) =>
    currentStream ? s.sessions[currentStream.user_id]?.unread ?? 0 : 0,
  );
  const modRoomMentions = useModRoomStore((s) =>
    currentStream ? s.sessions[currentStream.user_id]?.mentions ?? 0 : 0,
  );

  // Seed the moderated-channel cache once (if the scoped token exists) so the
  // toggle shows on first visit too, not only on revisit.
  useEffect(() => {
    loadModeratedChannelIds().then(() => setCachedMod(isCachedModerator(currentStream?.user_id)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Re-check when the moderated list re-resolves (e.g. right after consent), so
  // the toggle appears for this channel without an app restart. Re-subscribes on
  // channel change to read the current channel's status.
  useEffect(() => {
    return subscribeModeratedChannels(() => setCachedMod(isCachedModerator(currentStream?.user_id)));
  }, [currentStream?.user_id]);

  // The viewers list is Twitch-only (anyone gets the public list; moderators the
  // full roster). The mod-room tab uses the optimistic eligibility so it isn't
  // yanked before USERSTATE lands.
  useEffect(() => {
    if (activeView === 'viewers' && !isTwitch) setActiveView('chat');
    if (activeView === 'modroom' && !modRoomEligible) setActiveView('chat');
  }, [activeView, modRoomEligible, isTwitch]);
  const [showEmotePicker, setShowEmotePicker] = useState(false);
  const [composerCaret, setComposerCaret] = useState(0);
  // The picker covers the pins' stack while it is open (chatSurfaceShown).
  useEffect(() => {
    if (!showEmotePicker) return;
    setChatCover('emote-picker', true);
    return () => setChatCover('emote-picker', false);
  }, [showEmotePicker]);
  // The drops drawer and the emote picker share the space above the message
  // box: opening the drawer closes the picker, and the bar closes its drawer
  // when the picker opens.
  const closeEmotePicker = useCallback(() => setShowEmotePicker(false), []);
  const emoteButtonRef = useRef<HTMLButtonElement>(null);
  // While the picker is open, fill the emote disk cache aggressively (the user is
  // actively waiting on these); the matching cleanup drops back to the polite
  // background trickle on close. Ref-counted in the service so split panes /
  // popouts compose without one close cutting another's burst short.
  useEffect(() => {
    if (!showEmotePicker) return;
    setEmoteCacheBurst(true);
    return () => setEmoteCacheBurst(false);
  }, [showEmotePicker]);
  // Multi-account "send as" picker. Only shown when 2+ accounts are linked, so a
  // single-account user sees no change. Load the registry once on mount.
  const linkedAccountCount = useSendAccountStore((s) => s.accounts.length);
  const secondarySender = useSendAccountStore((s) =>
    s.accounts.find((account) => account.user_id === s.sendAsId && !account.is_primary),
  );
  const showSendAsPicker = linkedAccountCount >= 2;
  useEffect(() => {
    useSendAccountStore.getState().loadAccounts();
  }, []);
  // Shared per-channel EmoteSet from chatConnectionStore. Multiple ChatWidget
  // instances rendering the same channel (e.g. split-mode columns or the
  // popout opened alongside the main app) hold a single reference instead
  // of each fetching + caching their own copy. Keyed strictly by lowercase
  // channel login so 7TV name collisions across channels stay isolated.
  const baseEmotes = useChannelEmotes(
    currentStream?.user_login ?? null,
    currentStream?.user_id ?? null,
    provider,
  );
  // YouTube's emoji are learned from chat rather than fetched (no set endpoint
  // exists), so they live in their own store and are folded in here. Subscribing
  // to the map for THIS channel only, so an unrelated channel's harvest can't
  // re-render this widget.
  const harvestedYouTube = useProviderEmoteStore((s) =>
    provider === 'youtube' && providerKey ? s.byChannel[providerKey] : undefined,
  );
  // Channels whose authoritative set we've already installed. Deliberately NOT
  // `byChannel[key].size`: message harvesting writes into the same map, so a
  // single emote posted before the seed landed would look like "already seeded"
  // and lock the picker to whatever chat happened to say.
  const seededYouTubeRef = useRef<Set<string>>(new Set());
  // The channel's REAL emoji set, from the live_chat page the adapter already
  // loads. Harvesting from messages only learns what somebody happened to post;
  // this is the whole list, and it seeds the store so the two merge.
  useEffect(() => {
    if (provider !== 'youtube' || !providerKey) return;
    const videoId = channelOverride?.user_login;
    if (!videoId) return;
    // Already installed: the extra deps below cost nothing from here on.
    if (seededYouTubeRef.current.has(providerKey)) return;
    // Timing, and why `isConnected` is in the deps: the Rust side caches this
    // channel's emoji while it resolves chat, so a mount-time call routinely
    // lands BEFORE the data exists and used to fail silently and never retry.
    // `isConnected` cannot go true until that same resolve has run, which makes
    // it an exact "the set is ready now" signal: no polling, no retry timer.
    let cancelled = false;
    void invoke<YouTubeChannelEmoji[]>(
      'get_youtube_channel_emojis',
      { channel: videoId },
    )
      .then((list) => {
        if (cancelled) return;
        if (!list?.length) {
          if (providerMeta.isConnected) {
            // Connected and still nothing: a signed-out session (YouTube only
            // ships the emoji set to viewers who can type) or a channel with no
            // emoji. Say so once instead of leaving a silently empty tab.
            Logger.debug(`[ChatWidget] No YouTube emoji available for ${videoId}`);
          }
          return;
        }
        seededYouTubeRef.current.add(providerKey);
        useProviderEmoteStore.getState().seed(providerKey, youTubeChannelEmojiRows(list));
      })
      .catch(() => {
        // Chat still resolving. The isConnected dep brings us back.
      });
    return () => {
      cancelled = true;
    };
  }, [provider, providerKey, channelOverride?.user_login, providerMeta.isConnected, showEmotePicker]);
  const emotes = useMemo(() => {
    if (provider !== 'youtube') return baseEmotes;
    // `baseEmotes` carries the channel's 7TV set (fetched like Kick's), but
    // it is still null while that fetch is in flight or when the channel has no
    // set at all. Falling back to an empty base rather than returning null is
    // what keeps the picker rendering, since YouTube's own emoji live in
    // `harvestedYouTube` and arrive on a completely separate path.
    return {
      ...(baseEmotes ?? EMPTY_EMOTE_SET),
      youtube: harvestedYouTube ? Array.from(harvestedYouTube.values()) : [],
    };
  }, [baseEmotes, harvestedYouTube, provider]);
  // Forget a channel's harvested emoji when its chat goes away. Bounded per
  // channel already, but without this every YouTube channel opened in a session
  // stays resident for the life of the app.
  useEffect(() => {
    if (provider !== 'youtube' || !providerKey) return;
    return () => {
      useProviderEmoteStore.getState().clear(providerKey);
      // Drop the seeded flag with the data it describes. This pane can switch
      // channels without unmounting, and coming back to a cleared channel has to
      // re-seed rather than trust a stale flag.
      seededYouTubeRef.current.delete(providerKey);
    };
  }, [provider, providerKey]);


  const smiley = useSwappingSmiley();
  const [isLoadingEmotes, setIsLoadingEmotes] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  // Always-latest reference to handleUsernameClick so window-event listeners
  // (the /usercard and /user slash commands) open the card with current channel
  // context instead of a stale mount-time closure.
  const handleUsernameClickRef = useRef<
    ((userId: string, username: string, displayName: string, color: string, badges: Array<{ key: string; info: any }>, event: React.MouseEvent) => void) | null
  >(null);
  const [isPaused, setIsPaused] = useState(false);
  // Rows a hover pause drew below the reader when a scroll ended it, which the
  // "N new" count includes (usePausedNewCount's `carried`). A pause that did
  // not happen drops it on the next render.
  const [pauseCarry, setPauseCarry] = useState(0);
  if (!isPaused && pauseCarry !== 0) setPauseCarry(0);
  // "N new since paused" badge. Anchored to the channel's MONOTONIC live-message
  // counter (liveMessageCount) at the instant we enter pause, then shown as a
  // delta — accurate even when the buffer is capped/trimmed, unlike a
  // messages.length diff. See the capture effect below.
  const isHoveringChatRef = useRef<boolean>(false);
  // Ctrl+F routes to the hovered pane, else the main-window chat.
  useEffect(
    () =>
      registerChatSearchController({
        isActive: () => isHoveringChatRef.current === true,
        isMain: () => !channelOverride,
        openSearch: () => {
          setShowEmotePicker(false);
          setSearchOpen(true);
        },
        closeSearch: () => {
          const was = searchOpenRef.current;
          if (was) setSearchOpen(false);
          return was;
        },
      }),
    [channelOverride],
  );
  const lastResumeTimeRef = useRef<number>(0);
  const lastNavigationTimeRef = useRef<number>(0);

  // `isPaused` (above) is the one authority for paused state. The store's
  // buffer-pause flag is a strict mirror, written ONLY through the single
  // mutator below, so the two can never disagree. Every pause/resume in this
  // component routes through `setChatPaused`:
  //   • `isPausedRef` mirrors the committed value so the guard reads live state
  //     synchronously inside a burst of scroll events. The render-time
  //     `isPaused` closure goes stale mid-burst, which is what let repeated
  //     toggles pile up faster than React could settle a commit.
  //   • `lastPauseToggleRef` rate-limits transitions. Real pause/resume gestures
  //     are hundreds of ms apart, so this settle window is invisible to users
  //     but makes a machine-speed scroll/auto-scroll feedback storm physically
  //     unable to drive an unbounded setState cascade. This is the chat-freeze
  //     guard: at most one transition per window, so the 50-deep render limit
  //     cannot be reached by oscillation. `force` bypasses it for deliberate,
  //     non-repeating transitions (channel switch, message navigation, the
  //     Resume button).
  const isPausedRef = useRef(isPaused);
  // This pane's own list glide: a window-wide slot would belong to whichever
  // list mounted last, so Resume in one MultiChat pane would glide another.
  const listScrollToBottomRef = useRef<(() => void) | null>(null);
  // Hover pause (SN-299): the list answers whether it still draws a row a jump
  // wants (scrollToMessage), and the in-window user card holds a hover-paused
  // list while it is open.
  const drawnRef = useRef<((id: string) => boolean) | null>(null);
  const cardHoldRef = useRef<(() => void) | null>(null);
  const dropCardHold = useCallback(() => {
    cardHoldRef.current?.();
    cardHoldRef.current = null;
  }, []);
  useEffect(() => dropCardHold, [dropCardHold]);
  const lastPauseToggleRef = useRef(0);
  // Filled by an effect further down, where the blend is wired. A ref because
  // `setChatPaused` is declared above that point.
  const pausedSourcesRef = useRef<BlendCompanion[]>(NO_BLEND_SOURCES);
  // Points at the merge's own id -> source map once the blend is wired below.
  const blendSourceRef = useRef<Map<string, BlendCompanion>>(new Map());
  const setChatPaused = useStableHandler((next: boolean, opts?: { force?: boolean; scrollToBottom?: boolean }) => {
    if (isPausedRef.current === next) return;
    const now = Date.now();
    if (!opts?.force && now - lastPauseToggleRef.current < PAUSE_SETTLE_MS) return;
    lastPauseToggleRef.current = now;
    isPausedRef.current = next;
    setIsPaused(next);
    setBufferPaused(next);
    // Every source in a merged feed, not just the one being watched.
    // `setBufferPaused` only ever knew about the home channel, so a companion
    // kept trimming to its cap while you sat scrolled up reading: its rows
    // disappeared out of the MIDDLE of a frozen viewport and took the scroll
    // position with them.
    for (const c of pausedSourcesRef.current) {
      setChannelPaused(sliceLookupKey(c.provider, c.channel), next);
    }
    if (!next && opts?.scrollToBottom) {
      lastResumeTimeRef.current = now;
      listScrollToBottomRef.current?.();
    }
  });

  // Dev-only re-render-storm tripwire. ChatWidget sits at the head of the
  // scroll/pause feedback path, so if a future change reintroduces a setState
  // loop, surface it as one labeled error early instead of letting React melt
  // the tree at its 50-deep limit. The settle guard above should keep this from
  // ever firing; it exists to catch the next class of regression. No-op in
  // production. (No dep array: runs once per commit. It never sets state, so it
  // cannot itself cause the loop it watches for.)
  const renderStampsRef = useRef<number[]>([]);
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const stamps = renderStampsRef.current;
    stamps.push(Date.now());
    if (stamps.length > 60) stamps.shift();
    if (stamps.length >= 50 && stamps[stamps.length - 1] - stamps[0] < 1000) {
      Logger.error(
        '[ChatWidget] Re-render storm: 50+ commits in under 1s. A pause/scroll setState loop is likely; the pause settle-guard should bound this, so investigate recent effect or scroll changes.',
      );
      renderStampsRef.current = [];
    }
  });

  const mountTimeRef = useRef<number>(Date.now());
  const [viewerCount, setViewerCount] = useState<number | null>(null);
  // This header's own "Live for" span. Held by ref, never found by a DOM id:
  // MultiChat and the chat dock mount several ChatWidgets in one window, and a
  // shared id sent every header's tick into the first one (it flipped between
  // two channels' times) while the others froze.
  const uptimeSpanRef = useRef<HTMLSpanElement | null>(null);
  // Hype train rendering (countdown, level-up) lives in HypeTrainBanner. Its
  // level-up confetti is thrown here, over the whole chat column, so what lands
  // on the composer's controls stays there (until hovered) after the bar's
  // celebration, or the train itself, has ended. `burst` counts level-ups so
  // each one throws another handful into the same canvas.
  const [chatContainerEl, setChatContainerEl] = useState<HTMLElement | null>(null);
  const showHypeTrain = effectiveChat.showHypeTrain;
  const hypeConfettiEnabled = effectiveChat.hypeConfettiEnabled;
  const [hypeConfetti, setHypeConfetti] = useState<{ burst: number; golden: boolean; colors: string[] } | null>(null);
  const throwHypeConfetti = useCallback(
    (golden: boolean, colors: string[]) => {
      if (!hypeConfettiEnabled) return;
      setHypeConfetti((prev) => ({ burst: (prev?.burst ?? 0) + 1, golden, colors }));
    },
    [hypeConfettiEnabled],
  );
  const hypeConfettiDone = useCallback(() => setHypeConfetti(null), []);
  const confettiClearAfter = useConfettiClearMs();
  // How tall the floating chat header currently is. It is absolutely positioned
  // OVER this column, and its height moves: a hype train, an expanded pinned
  // message. The combined-chat bar has to sit flush under it to read as one
  // stack of chrome rather than a second surface, and the two hardcoded
  // reservations the other panes use (pt-10 / pt-24) miss it by ~15px in the
  // hype-train case. Measured instead of guessed.
  const [chromeEl, setChromeEl] = useState<HTMLElement | null>(null);
  const [chromeHeight, setChromeHeight] = useState(40);
  useEffect(() => {
    if (!chromeEl) return;
    const sync = () => setChromeHeight(Math.round(chromeEl.getBoundingClientRect().height));
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(chromeEl);
    return () => ro.disconnect();
  }, [chromeEl]);
  // Folded to one line (MultiNook's "Make room for chat"): pointing at the line
  // slides the full row out below it, with the toolbar's hold and release rules.
  const headerTucked = channelOverride?.header_tucked === true;
  const glanceRef = useRef<HTMLDivElement | null>(null);
  const revealRowRef = useRef<HTMLDivElement | null>(null);
  const [revealRowEl, setRevealRowEl] = useState<HTMLDivElement | null>(null);
  const setRevealRow = useCallback((el: HTMLDivElement | null) => {
    revealRowRef.current = el;
    setRevealRowEl(el);
  }, []);
  const headerReveal = useTuckReveal({
    active: headerTucked,
    triggerRef: glanceRef,
    panelRef: revealRowRef,
    menuSelector: '[aria-haspopup][aria-expanded="true"]',
  });
  // The header row compacts in place instead of pushing its last controls past
  // the edge, where the header clips them (a moderator's Chat / Mods switch is
  // wide enough to do that at an ordinary chat width). Six steps, each giving
  // up less than the next: tighter spacing; words become their icons; the
  // uptime goes; the buttons that are also in More go; the viewer count goes;
  // the chat list keeps only its pictures and the combine button waits.
  // Steps 1 through 3 also run to keep the header title whole before
  // truncating it; the rest wait for a real overflow. Written straight
  // to the element, so a resize never re-renders the chat.
  const [headerRowEl, setHeaderRowEl] = useState<HTMLDivElement | null>(null);
  useEffect(() => (headerRowEl ? fitHeaderDensity(headerRowEl, 6, 2) : undefined), [headerRowEl]);
  // Rows scroll beneath the floating header, so the header takes pointer input
  // itself: a click on it must never land on a name hidden underneath. The
  // wheel is the one input that should still reach what it covers, so it is
  // handed to the list below, both to scroll it and so the list's own wheel
  // handler still reads the pause-on-scroll-up intent.
  const forwardHeaderWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    // Something in the header used it already (the dock's tab row scrolling
    // sideways), so the chat underneath must not scroll as well.
    if (e.defaultPrevented) return;
    const header = e.currentTarget;
    // Never steal wheel scrolling from menus, popovers, or scrollable lists
    // opened inside the chat header (SN-627).
    const targetEl = e.target as HTMLElement | null;
    if (targetEl?.closest?.('.glass-flyout, [role="menu"], [role="listbox"], [role="dialog"]')) {
      return;
    }
    let inner: HTMLElement | null = targetEl;
    while (inner && inner !== header) {
      if (inner.scrollHeight > inner.clientHeight && /(auto|scroll)/.test(getComputedStyle(inner).overflowY)) {
        return;
      }
      inner = inner.parentElement;
    }
    const beneath = document
      .elementsFromPoint(e.clientX, e.clientY)
      .find((el) => !header.contains(el));
    if (!beneath) return;
    let scroller: Element | null = beneath;
    while (scroller && !(scroller.scrollHeight > scroller.clientHeight && /(auto|scroll)/.test(getComputedStyle(scroller).overflowY))) {
      scroller = scroller.parentElement;
    }
    if (!scroller) return;
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? scroller.clientHeight : 1;
    beneath.dispatchEvent(new WheelEvent('wheel', {
      deltaX: e.deltaX,
      deltaY: e.deltaY,
      deltaMode: e.deltaMode,
      clientX: e.clientX,
      clientY: e.clientY,
      bubbles: true,
    }));
    scroller.scrollBy({ top: e.deltaY * unit });
  };
  // Where the combined-chat bar ends. It sits in flow under the header and its
  // height moves too (an invite, a suggestion, the link editor), so the floating
  // pinned message is placed below whichever of the two reaches lower instead of
  // at a fixed offset that lands on top of the bar.
  const [topBarEl, setTopBarEl] = useState<HTMLElement | null>(null);
  const [topBarBottom, setTopBarBottom] = useState(0);
  useEffect(() => {
    if (!topBarEl) return;
    const sync = () => setTopBarBottom(topBarEl.offsetTop + topBarEl.offsetHeight);
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(topBarEl);
    return () => ro.disconnect();
  }, [topBarEl]);
  // The pin surface this chat is (SN-284), in the shape the open and folded
  // choices and the pins' registry both key by.
  const pinSurfaceId =
    surfaceIdProp ??
    (isMainSurface
      ? channelOverride
        ? 'main-provider'
        : 'main-chat'
      : `pane:${makeKey(provider, channelOverride?.user_login ?? '')}`);
  // The channel's pinned message, open or folded. One store per chat: the
  // header's pin button, the stack's strip and the card all write it, and the
  // stack reads it for Rust's open choice.
  // Follows the setting until the user opens or folds the pin, so settings that
  // load after mount (a pop-out window) still decide how it starts.
  const [pinnedPicked, setPinnedPicked] = useState<boolean | null>(null);
  const pinnedStartsOpen = useAppStore((s) => !(s.settings.chat_design?.pinned_start_collapsed ?? true));
  const isPinnedExpanded = pinnedPicked ?? pinnedStartsOpen;
  const setIsPinnedExpanded = setPinnedPicked;
  const seenPinIdRef = useRef<string | null>(null);
  // The top-of-chat stack's layout, from Rust: the hype train, the poll and
  // prediction, the channel's pin, the mention context card and the pinned
  // mentions in one order, the one open card, and a cap measured against this
  // chat's height. The other views of the column (Viewers, Mod Room, search)
  // keep the hype train and nothing else.
  const topStack = useChatTopStack(chatContainerEl, {
    surface: pinSurfaceId,
    provider,
    channel: channelOverride?.user_login ?? currentStream?.user_login ?? null,
    channelPinOpened: isPinnedExpanded,
    onChannelPinOpen: setIsPinnedExpanded,
    only: activeView === 'chat' && !searchOpen ? undefined : HYPE_ONLY,
  });
  // Where the stack's drawn bottom is in the column (0 when it draws nothing):
  // the list's spacer, the other views' padding and the jumps read it.
  const [stackBottom, setStackBottom] = useState(0);
  // The floating stack never shrinks the list: the list gets a spacer as tall
  // as what covers its top (zero where the combined-chat bar already cleared
  // it), and the other views pad by the stack's bottom.
  const listSpacer = stackSpacer({ header: chromeHeight, bar: topBarEl ? topBarBottom : 0, stack: stackBottom });
  const paneTop = Math.max(chromeHeight, stackBottom);
  // The jump below reads the spacer when it runs, not when it was made.
  const listSpacerRef = useRef(0);
  useEffect(() => {
    listSpacerRef.current = listSpacer;
  }, [listSpacer]);


  const settings = useAppStore((s) => s.settings);

  const [selectedUser, setSelectedUser] = useState<{
    userId: string;
    username: string;
    displayName: string;
    color: string;
    badges: Array<{ key: string; info: any }>;
    position: { x: number; y: number };
    messageHistory: ChatterHistoryRow[];
  } | null>(null);
  // Source rooms whose badges were already prefetched this channel session -
  // shared-chat detection runs incrementally per NEW message.
  const sharedRoomsSeenRef = useRef<Set<string>>(new Set());
  const connectedChannelRef = useRef<string | null>(null);
  // Tracks the room_id we connected with so we can detect a late-arriving
  // broadcaster_id in MultiChat (MultiChatPane resolves channel info async,
  // so the first connect can happen with an empty user_id; badges fail to
  // load until we re-trigger acquireChannel with the real id).
  const connectedRoomIdRef = useRef<string | null>(null);
  // Tracks the channel whose LIVE chat we joined for a VOD's live-toggle, so a
  // replay↔live flip doesn't re-join on every effect run.
  const liveJoinedRef = useRef<string | null>(null);

  useEffect(() => {
    initializeBadgeImageCache();
  }, []);
  // Track which messages we've already processed (parsed, added to user
  // history, sent to chatUserStore). A Set of processed IDs stays correct
  // however the array rotates past the store cap (an integer high-water mark
  // skips every new message once slice(N>length) returns empty), and is bounded
  // by `messages.length` because we prune entries no longer present.
  const processedMessageIdsRef = useRef<Set<string>>(new Set());
  const [highlightedMessageId, setHighlightedMessageId] = useState<string | null>(null);
  // Keyboard moderation: the message focused via J/K (a persistent ring, distinct
  // from the transient reply-jump highlight above). Refs mirror the latest values
  // so the controller registered with the keybinding engine reads current data
  // from inside a global keystroke handler.
  const [modFocusId, setModFocusId] = useState<string | null>(null);
  const modFocusIdRef = useRef<string | null>(null);
  const messagesRef = useRef<(string | BackendChatMessage)[]>([]);
  const visibleMessagesRef = useRef<(string | BackendChatMessage)[]>([]);
  const isRowHiddenRef = useRef<((m: BackendChatMessage) => boolean) | null>(null);
  const isModeratorRef = useRef(isModerator);
  const broadcasterIdRef = useRef<string | undefined>(undefined);
  const [isSharedChat, setIsSharedChat] = useState<boolean>(false);
  // `source` is set only when replying to a row from ANOTHER platform in a
  // merged feed. Absent means the channel being watched, which is every reply
  // outside combined chat.
  // `row` is the message being answered, so the card over the composer can draw
  // its author's cosmetics and quote it.
  // `origin: 'thread'` marks a reply the open thread drawer set on its root, so
  // closing the drawer can take it back while nothing was typed for it.
  const [replyingTo, setReplyingTo] = useState<
    {
      messageId: string;
      username: string;
      /** How the answered author is shown when chat no longer holds their row. */
      shownName?: string;
      color?: string;
      source?: BlendCompanion;
      row: BackendChatMessage | null;
      origin?: 'thread';
    } | null
  >(null);
  const replyingToRef = useRef(replyingTo);
  useEffect(() => {
    replyingToRef.current = replyingTo;
  }, [replyingTo]);

  // A line Twitch refused in the room this box shows comes back here: into an
  // empty box (with its reply and why), or, when other words are in the box,
  // it stays in chat as a Not sent row.
  const [refusedNote, setRefusedNote] = useState<{ key: string; text: string; reason: string } | null>(null);
  useEffect(() => {
    setRefusedNote((note) => (note && messageInput.trim() !== note.text.trim() ? null : note));
  }, [messageInput]);
  useEffect(
    () =>
      subscribeOwnLines({
        refused: (sent) => {
          const line = { ...sent, text: typedTextOf(sent.text) };
          const box = inputRef.current;
          if (!box || draftKeyRef.current !== line.key) return null;
          if (box.value.trim() && box.value.trim() !== line.text.trim()) return 'kept';
          draftEdits.current++;
          setComposerText(line.text);
          if (line.replyTo && !replyingToRef.current) {
            const parent = useChatConnectionStore
              .getState()
              .channels.get(line.key)
              ?.messages.find((m) => typeof m !== 'string' && m.id === line.replyTo) as BackendChatMessage | undefined;
            setReplyingTo({
              messageId: line.replyTo,
              username: parent?.display_name || parent?.username || '',
              row: parent ?? null,
            });
          }
          setRefusedNote({ key: line.key, text: line.text, reason: line.reason });
          return 'restored';
        },
        put: (sent) => {
          const line = { ...sent, text: typedTextOf(sent.text) };
          const box = inputRef.current;
          if (!box || draftKeyRef.current !== line.key) return false;
          const current = box.value;
          setComposerText(current.trim() ? `${current} ${line.text}` : line.text);
          return true;
        },
      }),
    [setComposerText],
  );

  const [showMentionAutocomplete, setShowMentionAutocomplete] = useState(false);
  const [mentionQuery, setMentionQuery] = useState('');
  const [mentionSelectedIndex, setMentionSelectedIndex] = useState(0);
  const [mentionStartPosition, setMentionStartPosition] = useState<number | null>(null);
  // These are stable store actions (vanilla zustand never recreates them), so we
  // read them imperatively rather than subscribing. Subscribing here made the
  // whole ChatWidget re-render on every chatUserStore write, and addUser fires
  // once per chatter, so on a busy channel that was a constant re-render storm.
  const { addUser, clearUsers } =useChatUserStore.getState();

  const [showCommandAutocomplete, setShowCommandAutocomplete] = useState(false);
  const [commandSelectedIndex, setCommandSelectedIndex] = useState(0);
  const [matchingCommands, setMatchingCommands] = useState<CommandDefinition[]>([]);
  // When the command popup is walking the user through the multi-step /remind
  // flow, this holds the start index of the token Tab/Enter should replace.
  // null means we're completing a top-level command name (the normal path).
  const flowReplaceFromRef = useRef<number | null>(null);

  // Emote tab completion state. The currently-inserted match is matches[index];
  // the carousel shows N back / current / N forward as preview.
  interface EmoteTabState {
    matches: EmoteTabCandidate[];
    index: number;
    /** Cursor position right after the inserted token. */
    expectedCursor: number;
    /** Text the textarea is expected to contain at the moment Tab is processed. */
    expectedValue: string;
    /** Word boundaries of the original (pre-replacement) query. */
    originalStart: number;
    originalQuery: string;
    /** Length of the currently-inserted token (name + optional trailing space). */
    currentLen: number;
  }
  const [emoteTabState, setEmoteTabState] = useState<EmoteTabState | null>(null);
  // A Tab lookup still waiting on Rust: the text and caret it is for, and the
  // Tab (+1) / Shift+Tab (-1) presses that landed meanwhile, applied on arrival.
  const tabLookupRef = useRef<{ value: string; cursor: number; steps: number } | null>(null);

  // The emote list, opened by ":" plus two letters, plain-word typing, or Tab.
  // `anchor` is where the text it replaces starts (the colon, word start, or Tab).
  interface EmoteListState {
    source: 'colon' | 'tab' | 'type';
    anchor: number;
    /** What was typed since the anchor, as last asked for. */
    query: string;
    rows: EmoteMatchRow[];
    total: number;
    ready: boolean;
    /** A reply for `query` has not arrived yet. */
    pending: boolean;
    selected: number;
    /** True once the user moved selection with arrows (used by plain-word type suggest). */
    navigated?: boolean;
  }
  const [emoteList, setEmoteList] = useState<EmoteListState | null>(null);
  const [openThread, setOpenThread] = useState<OpenReplyThread | null>(null);
  const [emoteListSeq] = useState(createRequestSeq);
  const emoteListId = useId();

  /**
   * The channel the composer's emote matching runs against. Rust resolves it to
   * the emote sets it already holds for this chat, the same identity
   * `useChannelEmotes` fetched them with.
   */
  const emoteMatchTarget = useMemo<EmoteMatchChannel>(
    () => ({
      provider,
      channel: currentStream?.user_login ?? '',
      channelId: currentStream?.user_id ?? null,
    }),
    [provider, currentStream?.user_login, currentStream?.user_id],
  );

  const mentionRoom = useMemo<MentionRoom>(
    () => ({
      provider,
      login: currentStream?.user_login,
      id: currentStream?.user_id,
      name: currentStream?.user_name,
    }),
    [provider, currentStream?.user_login, currentStream?.user_id, currentStream?.user_name],
  );

  /**
   * Open (or re-query) the emote list for the text typed since `anchor`. The
   * rows already showing stay until the new ones arrive, so narrowing never
   * flickers; a reply to an older keystroke is dropped.
   */
  const openEmoteList = useStableHandler((source: 'colon' | 'tab' | 'type', anchor: number, query: string) => {
    const n = emoteListSeq.next();
    setEmoteList((prev) =>
      prev && prev.anchor === anchor
        ? { ...prev, source, query, pending: true, navigated: false }
        : { source, anchor, query, rows: [], total: 0, ready: true, pending: true, selected: 0, navigated: false },
    );
    const ask =
      source === 'colon'
        ? matchEmoteFill(emoteMatchTarget, `:${query}`)
        : matchEmotes(emoteMatchTarget, query, source === 'type' ? 'suggest' : 'search', {
            limit: source === 'type' ? 80 : query ? 150 : 200,
          });
    void ask.then((res) => {
      if (!emoteListSeq.isCurrent(n)) return;
      setEmoteList((prev) =>
        prev && prev.anchor === anchor
          ? { ...prev, rows: res.rows, total: res.total, ready: res.ready, pending: false, selected: 0, navigated: false }
          : prev,
      );
    });
  });

  const closeEmoteList = useCallback(() => {
    emoteListSeq.next();
    setEmoteList(null);
  }, [emoteListSeq]);

  const emoteColonMatchMode = settings.chat_input?.emote_colon_match_mode ?? 'includes';
  const emoteTabMatchMode = settings.chat_input?.emote_tab_complete_match_mode ?? 'starts_with';
  const emoteListRef = useRef(emoteList);
  useEffect(() => {
    emoteListRef.current = emoteList;
  }, [emoteList]);
  const prevMatchModesRef = useRef({ colon: emoteColonMatchMode, tab: emoteTabMatchMode });
  useEffect(() => {
    const prev = prevMatchModesRef.current;
    const colonChanged = prev.colon !== emoteColonMatchMode;
    const tabChanged = prev.tab !== emoteTabMatchMode;
    prevMatchModesRef.current = { colon: emoteColonMatchMode, tab: emoteTabMatchMode };
    const current = emoteListRef.current;
    if (!current) return;
    if (
      (colonChanged && (current.source === 'colon' || current.source === 'type')) ||
      (tabChanged && current.source === 'tab')
    ) {
      openEmoteList(current.source, current.anchor, current.query);
    }
  }, [emoteColonMatchMode, emoteTabMatchMode, openEmoteList]);

  // Sent-message history for arrow-key recall (Chatterino-style). Newest is at
  // the end. `historyIndex` is -1 when not navigating, otherwise the offset back
  // from the newest entry. `historyDraftRef` preserves whatever was being typed
  // before the user started scrolling back, so ArrowDown can restore it.
  const sentHistoryRef = useRef<string[]>([]);
  const historyDraftRef = useRef<string>('');
  const [historyIndex, setHistoryIndex] = useState(-1);
  const MAX_SENT_HISTORY = 100;

  const commandState = useMemo(() => {
    if (!messageInput.startsWith('/')) return { isCommand: false, isValid: false, definition: null };
    
    if (messageInput.trim() === '/') return { isCommand: true, isValid: false, definition: null };

    const parts = messageInput.split(' ');
    const cmdName = parts[0].substring(1).toLowerCase();
    
    const definition = COMMAND_DEFINITIONS.find(c => c.name === cmdName);
    if (!definition) return { isCommand: true, isValid: false, definition: null };
    
    const usageParts = definition.usage.split(' ').slice(1);
    const requiredArgsCount = usageParts.filter(p => p.startsWith('<') && p.endsWith('>')).length;
    
    const providedArgsCount = parts.slice(1).filter(p => p.trim() !== '').length;
    
    return {
      isCommand: true,
      isValid: providedArgsCount >= requiredArgsCount,
      definition
    };
  }, [messageInput]);

  // In-field chip overlay for an in-progress /remind command. Active once the
  // command word is solidified (a space follows it); the backdrop below renders
  // the text with each option boxed, aligned over the (transparent-text) textarea.
  const remindOverlay = useMemo(
    () => (/^\/remind\s/i.test(messageInput) ? tokenizeRemindOverlay(messageInput) : null),
    [messageInput],
  );
  const remindOverlayActive = !!remindOverlay;
  const remindBackdropRef = useRef<HTMLDivElement>(null);

  // Spell check for the composer. This replaces the webview's own checker
  // (turned off on the textarea below), which has no idea what an emote is and
  // underlines half of every message.
  //
  // Suppressed while the /remind overlay is up: that mode already swaps the
  // textarea's text for a chipped backdrop at a wider word spacing, so a second
  // mirror at the normal spacing would draw its squiggles in the wrong places.
  const spellcheckEnabled = settings.chat_input?.spellcheck_enabled ?? true;
  const spellEmoteKey = currentStream?.user_login
    ? emoteCacheKey(currentStream.user_login, provider)
    : null;
  const spellUnderlayRef = useRef<HTMLDivElement>(null);
  const spellRanges = useSpellcheck(messageInput, {
    enabled: spellcheckEnabled && !remindOverlayActive,
    emoteKey: spellEmoteKey,
  });
  // Box styling for a solidified /remind token. Horizontal padding is cancelled
  // by an equal negative margin so the chip keeps the plain text's advance width
  // (the caret underneath stays aligned); the gap BETWEEN chips comes from the
  // shared word-spacing applied to both the textarea and this backdrop. Flat
  // filled pill — no border, no bevel.
  const remindChipStyle = (kind: string) => {
    const accent = kind === 'verb' || kind === 'repeat';
    const cmd = kind === 'cmd';
    return {
      borderRadius: '5px',
      padding: '1.5px 0.2em',
      margin: '0 -0.2em',
      background: accent ? 'rgba(200, 224, 232, 0.18)' : cmd ? 'rgba(255, 255, 255, 0.06)' : 'rgba(255, 255, 255, 0.10)',
      color: accent ? 'var(--color-accent)' : cmd ? 'var(--color-text-secondary)' : 'var(--color-text-primary)',
    };
  };

  const [resubNotification, setResubNotification] = useState<ResubNotification | null>(null);
  const [isResubMode, setIsResubMode] = useState(false);
  const [includeStreak, setIncludeStreak] = useState(false);
  const resubDismissed = useOfferClosed(resubNotification && resubOffer(resubNotification));

  const [watchStreak, setWatchStreak] = useState<WatchStreakMilestone | null>(null);
  const [isWatchStreakMode, setIsWatchStreakMode] = useState(false);
  const watchStreakDismissed = useOfferClosed(watchStreak && streakOffer(watchStreak));
  // Twitch's answer to the last share, shown in its banner: a brief "shared"
  // before the banner goes, or one line saying it did not go through.
  const [streakFeedback, setStreakFeedback] = useState<'shared' | 'failed' | null>(null);
  const [resubFeedback, setResubFeedback] = useState<'shared' | 'failed' | null>(null);

  const [dropsCampaign, setDropsCampaign] = useState<{ id: string; name: string; game_name: string } | null>(null);
  const [isDropProgressing, setIsDropProgressing] = useState(false);
  const [isLoadingDrops, setIsLoadingDrops] = useState(false);

  const [channelPoints, setChannelPoints] = useState<number | null>(null);
  // Bonus-chest claim for the actively watched channel. When auto-claim is on
  // Rust collects it silently; when off a clickable chest surfaces on the
  // points button. Background automation of channels you are not watching is a
  // separate opt-in plugin, not this.
  const [availableClaim, setAvailableClaim] = useState<{ id: string; channelId: string } | null>(null);
  const [claimingChest, setClaimingChest] = useState(false);
  const claimingChestRef = useRef(false);
  const autoClaimWatching = useAppStore((s) => s.settings.auto_claim_points_watching ?? true);
  const [showChannelPointsMenu, setShowChannelPointsMenu] = useState(false);
  const pointsButtonRef = useRef<HTMLButtonElement>(null);
  const [isLoadingChannelPoints, setIsLoadingChannelPoints] = useState(false);
  const [customPointsName, setCustomPointsName] = useState<string | null>(null);
  const [customPointsIconUrl, setCustomPointsIconUrl] = useState<string | null>(null);

  const [pinnedMessages, setPinnedMessages] = useState<PinnedMessage[]>([]);
  // The scrollbar's pinned marks find their rows by these ids.
  const pinnedIds = useMemo(
    () => new Set(pinnedMessages.map((m) => m.message_id).filter(Boolean)),
    [pinnedMessages],
  );

  // Pinned-message bodies arrive as plain text with no emote ranges, so Rust
  // cuts each text chunk the pin draws (its non-link segments, and the whole
  // text for the collapsed bar) with the channel's table, as it does a chat row.
  // The chunks must be the very ones the card renders, or the lookup misses.
  const pinTexts = useMemo(
    () =>
      pinnedMessages.flatMap((pin) => [
        pin.message_text,
        ...(pin.segments ?? [{ type: 'text' as const, content: pin.message_text }]).flatMap((seg) =>
          seg.type === 'link' ? [] : [seg.content],
        ),
      ]),
    [pinnedMessages],
  );
  const pinEmotes = useTextEmotes(
    { provider, channel: isTwitch ? currentStream?.user_login : channelOverride?.user_login },
    pinTexts,
    emotes,
  );

  // Render a plain-text chunk of a pinned message with emote words swapped for
  // inline images. `emoteClass` sets the image size (expanded body vs collapsed bar).
  const renderPinTextWithEmotes = (text: string, keyPrefix: string, emoteClass: string) => (
    <EmoteText
      text={text}
      emoteMap={pinEmotes(text)}
      keyPrefix={keyPrefix}
      imgClassName={`inline-block align-middle object-contain ${emoteClass}`}
    />
  );


  const isSubOnly = roomState?.subsOnly || false;
  const isBroadcaster = currentUser?.login && currentStream?.user_login && currentUser.login.toLowerCase() === currentStream.user_login.toLowerCase();
  // Rust's verdict when it has worded the room (`blocked`, as the phone reads
  // it): it also learns a sub made while chat is open, which the badges only
  // show after an own message that sub-only chat would refuse.
  const canBypassSubOnly = roomState?.modes
    ? roomState.modes.blocked !== 'subs_only'
    : isBroadcaster || (userBadges ? /(broadcaster|moderator|subscriber|founder|vip)/i.test(userBadges) : false);
  // Twitch always sends; Kick, YouTube and TikTok once their account is
  // connected. Disable + label the composer accordingly rather than letting a
  // no-op send swallow input.
  // VOD chat replay is historical — you can't post into the past, so the
  // composer is read-only until the viewer toggles to live chat.
  const isReplayReadOnly = isVodReplay && chatMode === 'replay';
  const twitchRoom = isTwitch && !isReplayReadOnly ? currentStream?.user_login : null;
  const primaryRestriction = useChatRestriction(twitchRoom, currentUser?.user_id);
  // Companion replies use the primary account in the source room. Ordinary
  // messages use the account in Send As. A timeout belongs to that exact pair.
  const replySource = replyingTo?.source;
  const otherSendRoom = replySource
    ? (replySource.provider === 'twitch' ? replySource.channel : null)
    : secondarySender ? twitchRoom : null;
  const otherRestriction = useChatRestriction(otherSendRoom, replySource ? currentUser?.user_id : secondarySender?.user_id);
  const chatRestriction = (replySource || secondarySender) && !isWatchStreakMode && !isResubMode
    ? otherRestriction
    : primaryRestriction;
  const restrictionNoticeId = useId();
  const isAuthenticated = useAppStore((s) => s.isAuthenticated);
  const twitchSignedIn = isAuthenticated || !!currentUser;
  const twitchSignedOut = isTwitch && !twitchSignedIn;
  const canSendHere =
    !isReplayReadOnly &&
    ((isTwitch && twitchSignedIn) ||
      (provider === 'kick' && kickConnected) ||
      (provider === 'youtube' && youtubeConnected) ||
      (provider === 'tiktok' && tiktokConnected));
  const modeSummary = summarizeRoomModes(roomState?.modes ?? null);
  const hardModeBlocked = isTwitch
    ? modeSummary.hardBlocked ?? (isSubOnly && !canBypassSubOnly ? 'subs_only' : null)
    : null;
  const momentSecondaryRestriction = useChatRestriction(secondarySender ? twitchRoom : null, secondarySender?.user_id);
  const momentRestriction = secondarySender ? momentSecondaryRestriction : primaryRestriction;
  const momentHardBlocked = !!hardModeBlocked;
  const momentSenderReady = isTwitch ? !!currentUser : canSendHere;
  const twitchProfileLoading = isTwitch && !currentUser && isAuthenticated;
  const canMomentSend =
    provider !== 'tiktok' &&
    isConnected &&
    !twitchSignInOwed &&
    !momentRestriction &&
    !momentHardBlocked &&
    (momentSenderReady || twitchProfileLoading);
  const composerRestriction =
    chatRestriction?.message ??
    (hardModeBlocked === 'subs_only'
      ? roomState?.modes?.reason ?? t('chat-widget-subs-only')
      : hardModeBlocked === 'followers_only'
        ? roomState?.modes?.reason ?? t('chat-widget-followers-only')
        : null);
  const [barrierFollowing, setBarrierFollowing] = useState(false);
  const canFollowToUnlock =
    !chatRestriction &&
    hardModeBlocked === 'followers_only' &&
    canSendHere &&
    isTwitch &&
    !!currentStream?.user_id &&
    roomState?.modes?.reason === t('rs-room-modes-follow-to-chat');
  const handleBarrierFollow = useCallback(async () => {
    const targetUserId = currentStream?.user_id;
    if (!targetUserId || barrierFollowing) return;
    setBarrierFollowing(true);
    try {
      await invoke('follow_channel', { targetUserId });
    } catch (err) {
      Logger.warn('[ChatWidget] barrier follow_channel failed:', err);
    } finally {
      setBarrierFollowing(false);
    }
  }, [currentStream?.user_id, barrierFollowing]);
  const isInputDisabled = !!composerRestriction || !canSendHere || !isConnected || twitchSignInOwed;
  // A reconnect blip disables the box and the browser drops its focus. When it
  // comes back, typing carries on there, unless the viewer has since put focus
  // somewhere else.
  const composerFocusedRef = useRef(false);
  useEffect(() => {
    if (isInputDisabled || !composerFocusedRef.current) return;
    const active = document.activeElement;
    if (!active || active === document.body) inputRef.current?.focus({ preventScroll: true });
  }, [isInputDisabled]);
  // The length label counts characters as a person does: an emoji is one, not
  // the two UTF-16 units `.length` counts.
  const composerLength = useMemo(() => Array.from(messageInput).length, [messageInput]);
  // A chat nothing can be sent to (a VOD's recorded chat, a platform with no
  // send path) shows no composer at all, as on both phones: nothing explains
  // what it cannot do. A platform whose account is only not connected yet
  // keeps the composer and asks for the sign-in.
  const composerHidden =
    isReplayReadOnly ||
    (!canSendHere && !isTwitch && provider !== 'kick' && provider !== 'youtube' && provider !== 'tiktok');
  // The room's chat modes, worded by Rust (services/room_modes.rs) and shipped
  // on the ROOMSTATE frame, for every platform that reports them. One place
  // shows them, the viewer's pick: a chip at the field's end that stays while
  // you type (the default), or the prompt in place of "Send a message".
  // Your Chat Input settings applied to this composer (chat/composerParts,
  // shared with Settings > Chat's preview): the prompt, the room modes as a
  // chip or the prompt, the emote button and the wallet's balance modes.
  const look = composerLook(settings.chat_input, {
    canSend: canSendHere,
    provider,
    signInOwed: twitchSignInOwed,
    watchStreak: isWatchStreakMode,
    resub: isResubMode,
    subOnlyBlocked: isSubOnly && !canBypassSubOnly,
    inputDisabled: isInputDisabled,
    roomModes: roomState?.modes ?? null,
  }, t);
  const { showEmoteButton, showPointsBalance, pointsBalanceInline, walletGains } = look;
  // The box's text cheers (Rust's live check): Send becomes the cheer.
  const composerCheer = useCheerDraft(isTwitch ? (channelOverride?.user_login ?? currentStream?.user_login) : null, messageInput);
  const replyPrompt =
    replyingTo && !isResubMode && !isWatchStreakMode
      ? t('chat-reply-to', { name: (replyingTo.row?.display_name || replyingTo.shownName || replyingTo.username).replace(/^@+/, '') })
      : null;
  const visiblePlaceholder = composerRestriction ? '' : replyPrompt ?? look.placeholder;
  const visiblePlaceholderNarrow = composerRestriction ? '' : replyPrompt ?? look.placeholderNarrow;
  // The teaching placeholder (chat/ComposerDeck) rests on the plain prompt
  // once the box has held anything, however it got there (typed, picked,
  // Tab, history), until you leave the composer: an active chatter never sees
  // it move under the caret after a send. Derived while rendering, so every
  // writer counts.
  const [hintEngaged, setHintEngaged] = useState(false);
  const engagedNow = nextHintEngaged(hintEngaged, messageInput);
  if (engagedNow !== hintEngaged) setHintEngaged(engagedNow);
  const lowPower = useLowPower();
  // The menu's GIFs section shows on the same answer (Rust caches it).
  const gifsOffered = useGifsOffered(isTwitch && !primaryRestriction, currentStream?.user_id);
  const emoteOnlyRoom = !!roomState?.modes?.modes.some((m) => m.kind === 'emote_only');
  // A render that changes the prompt writes the full one onto the field; put
  // the short one back while the row is narrow (the row's width observer
  // covers resizes).
  useLayoutEffect(() => {
    const row = inputRef.current?.closest<HTMLElement>('.sn-composer-row');
    if (row) syncComposerPlaceholder(row);
  }, [visiblePlaceholder, visiblePlaceholderNarrow]);
  // 36px clears the inset emote button; 12px is the plain input inset once it's
  // hidden. The /remind highlight backdrop reuses this so its text stays
  // pixel-aligned with the real textarea underneath it.
  const composerPaddingLeft = composerPaddingLeftFor(showSendAsPicker, showEmoteButton);

  // Dry run of the /nuke being typed, so you see the blast radius before you
  // commit to it. Deliberately a count in ChatWidget's own state rendered above
  // the input: it never reaches ChatMessageList, so typing can't re-render the
  // message rows.
  const [nukePreview, setNukePreview] = useState<
    { messages: number; users: number; action: string } | null
  >(null);

  const [composerKind, setComposerKind] = useState<'poll' | 'prediction' | null>(null);

  useEffect(() => {
    const raw = messageInput.trim();
    const lower = raw.toLowerCase();
    const channel = currentStream?.user_login;
    if (!channel || !isModerator || !lower.startsWith('/nuke ')) {
      setNukePreview(null);
      return;
    }
    const args = raw.slice('/nuke '.length).trim();
    if (!args || args.toLowerCase() === 'stop') {
      setNukePreview(null);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        // Rust counts from the same code the command acts with. A half-typed
        // command is the normal case while typing, so one that does not parse
        // yet answers null and shows nothing.
        const preview = await invoke<{ messages: number; users: number; action: string } | null>('nuke_preview', {
          channel,
          args,
        });
        if (!cancelled) setNukePreview(preview);
      } catch {
        if (!cancelled) setNukePreview(null);
      }
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [messageInput, currentStream?.user_login, isModerator]);

  // Panel wiring: the live key mirrors the acquisition keys used by
  // connectChat; replay mode passes the replay snapshot through since it has
  // no live slice. This is the only parent-side touch of message data, and it
  // changes only on replay ticks / mode flips.
  const panelChannelKey = isTwitch
    ? currentStream?.user_login?.toLowerCase() ?? null
    : providerKey;

  // The streamer's other platforms merged into this one panel. Off by default
  // and inert when off: `useBlendCompanions` invokes nothing, `blendSources` is
  // a module-level constant so the merge's memo never re-runs, and
  // `panelOverride` stays null, which leaves the single-channel path exactly as
  // it was.
  //
  // MultiChat is excluded on purpose — it already has its own blended view, and
  // running a second one inside each of its panes would attach the same sources
  // several times over.
  const homeChannel = isTwitch
    ? currentStream?.user_login ?? null
    : channelOverride?.user_login ?? null;
  // Read by the reply thread callbacks, which keep a fixed identity for the
  // message rows.
  const threadHomeRef = useRef({ key: panelChannelKey, provider, channel: homeChannel });
  useEffect(() => {
    threadHomeRef.current = { key: panelChannelKey, provider, channel: homeChannel };
  }, [panelChannelKey, provider, homeChannel]);
  const {
    linked: blendLinked,
    attached: blendAttached,
    refresh: refreshBlendLinks,
    enabled: blendEnabled,
    suggestions: blendSuggestions,
    dismissSuggestion: hideBlendSuggestion,
    chatFrom,
  } = useBlendCompanions(provider, isMainSurface ? homeChannel : null);
  // Default ON, because linking is already the deliberate act: a viewer who
  // told the app "these are the same streamer" has opted in, and making them
  // re-confirm it on every launch is friction for nothing. Still gated by
  // `blendActive` below, so a channel with no links combines nothing, and the
  // bar's toggle remains a quick way back to one platform.
  const [blendOn, setBlendOn] = useState(true);
  // The combined-chat panel under the header: closed unless the viewer opens it
  // from the header button. Suggestions never open it on their own, because a
  // question pushed into chat on every stream is in the way. Stamped with the
  // channel, so switching streams always lands closed.
  const blendPanelKey = homeChannel ? `${provider}:${homeChannel}` : '';
  const [blendPanelState, setBlendPanelState] = useState<{ key: string; view: BlendView }>({
    key: '',
    view: 'closed',
  });
  const blendPanelView: BlendView = blendPanelState.key === blendPanelKey ? blendPanelState.view : 'closed';
  // Answering the last suggestion leaves nothing to show, so the panel is closed.
  const blendPanel: BlendView =
    blendPanelView === 'suggestions' && blendSuggestions.length === 0 ? 'closed' : blendPanelView;
  const setBlendPanel = useStableHandler((view: BlendView) => setBlendPanelState({ key: blendPanelKey, view }));
  // Which suggestions the viewer has already looked at, so the header's hint
  // stops asking for attention once they have. Session-only on purpose.
  const [seenBlendSuggestions, setSeenBlendSuggestions] = useState('');
  const blendSuggestionsKey = blendSuggestions
    .map((s) => `${s.candidate.provider}:${s.candidate.channel}`)
    .join('|');
  const blendSuggestionsUnseen = !!blendSuggestionsKey && blendSuggestionsKey !== seenBlendSuggestions;
  const blendActive = blendEnabled && blendOn && blendAttached.length > 0 && !!homeChannel;
  // The rooms this panel shows, as composite keys, for the automations dot: a
  // pane's own room, MultiNook's active tile, or the stream's chat (the dock
  // swaps that one), plus every platform a combined chat draws in.
  const automationKeys = useMemo(() => {
    const own = channelOverride
      ? makeKey(provider, channelOverride.user_login)
      : isMultiNookActive && activeChatChannelId
        ? activeChatChannelId
        : currentStream?.user_login
          ? makeKey('twitch', currentStream.user_login)
          : null;
    const keys = own ? [own] : [];
    if (blendActive) for (const c of blendAttached) keys.push(makeKey(c.provider, c.channel));
    return keys;
  }, [channelOverride, provider, isMultiNookActive, activeChatChannelId, currentStream?.user_login, blendActive, blendAttached]);
  const automationDot = useAutomationDot(automationKeys);
  const blendSources = useMemo<BlendCompanion[]>(
    () =>
      blendActive && homeChannel
        ? [
            {
              provider,
              channel: homeChannel,
              channelName: currentStream?.user_name || homeChannel,
              hidden: false,
            },
            ...blendAttached,
          ]
        : NO_BLEND_SOURCES,
    [blendActive, homeChannel, provider, currentStream?.user_name, blendAttached],
  );
  const blendSource = useBlendedChatSource(blendSources, isPaused);
  // Linking and unlinking go through Rust, which owns the link table and
  // persists it; `refreshBlendLinks` then re-reads so the bar updates without a
  // round trip through settings.
  const editBlendLink = useStableHandler(
    async (
      member: { provider: ProviderId; channel: string; display_name?: string; avatar?: string },
      action: 'link' | 'unlink' | 'dismiss' | 'hide' | 'show',
    ) => {
      if (!homeChannel) return;
      try {
        await invoke('update_channel_link', {
          provider,
          channel: homeChannel,
          member: { display_name: null, avatar: null, ...member },
          action,
        });
        refreshBlendLinks();
        // Unlinking the platform the panel is "chat from" drops that choice in Rust.
        refreshChatFrom();
      } catch (err) {
        Logger.error('[Blend] could not update the link:', err);
      }
    },
  );

  // Whatever a companion's slice is reporting, so a platform that could not
  // connect says so on its chip instead of being quietly absent from the feed.
  const blendErrors = useChatConnectionStore((st): string => {
    if (!blendActive) return '';
    // Serialized rather than returned as an object: zustand compares the
    // selector's RESULT, and a fresh object each tick would re-render the widget
    // on every chat flush.
    const parts: string[] = [];
    for (const c of blendAttached) {
      const err = st.channels.get(sliceLookupKey(c.provider, c.channel))?.error;
      if (err) parts.push(`${c.provider}\u0000${err}`);
    }
    return parts.join('\u0001');
  });
  const blendErrorMap = useMemo(() => {
    if (!blendErrors) return undefined;
    const out: Partial<Record<ProviderId, string>> = {};
    for (const part of blendErrors.split('\u0001')) {
      const [p, msg] = part.split('\u0000');
      out[p as ProviderId] = msg;
    }
    return out;
  }, [blendErrors]);
  // What the paused counter totals: every blended source, or just the channel
  // being watched. Replay has no live slice to count, so it counts nothing.
  const pausedCountKeys = useMemo(() => {
    if (isVodReplay && chatMode === 'replay') return '';
    if (blendActive) {
      return blendSources.map((c) => sliceLookupKey(c.provider, c.channel)).join('|');
    }
    return panelChannelKey ? panelChannelKey.toLowerCase() : '';
  }, [isVodReplay, chatMode, blendActive, blendSources, panelChannelKey]);
  useEffect(() => {
    // Only the companions: the home channel is already covered by setBufferPaused.
    pausedSourcesRef.current = blendActive ? blendAttached : NO_BLEND_SOURCES;
    blendSourceRef.current = blendActive ? blendSource.sourceRef.current : new Map();
  }, [blendActive, blendAttached, blendSource.sourceRef]);
  useEffect(() => {
    const key = panelChannelKey;
    const prev = draftKeyRef.current;
    if (prev === key) return;
    if (prev) parkDraft(prev, messageInput);
    draftKeyRef.current = key;
    const restored = key ? chatDrafts.get(key) ?? '' : '';
    // Taken, not copied: the box holds it now, and it is parked again on the
    // next switch or close (a sent draft must not come back later).
    if (key) chatDrafts.delete(key);
    // Only touch the input when the channel actually changed.
    setMessageInput(restored);
    // A reply, a resub or watch-streak share and the open popups belong to the
    // channel they were started in: kept, Enter sent the old channel's reply
    // parent (or shared its resub) into the new one.
    if (prev !== null) {
      setReplyingTo(null);
      setOpenThread(null);
      setIsResubMode(false);
      setIsWatchStreakMode(false);
      setHistoryIndex(-1);
      setShowMentionAutocomplete(false);
      setMentionStartPosition(null);
      setShowCommandAutocomplete(false);
      setEmoteTabState(null);
      setEmoteList(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [panelChannelKey]);
  // Closing the pane (a MultiChat tab, leaving the page) parks the unsent text
  // too, so it is back when that channel is opened again.
  const messageInputRef = useRef(messageInput);
  useEffect(() => {
    messageInputRef.current = messageInput;
  }, [messageInput]);
  useEffect(() => () => {
    const key = draftKeyRef.current;
    // Empty text parks nothing: a dev double-mount runs this before the
    // restored draft reaches the box, and must not throw it away.
    if (key && messageInputRef.current.trim()) parkDraft(key, messageInputRef.current);
  }, []);
  const slowSeconds = roomState?.modes ? roomState.modes.slow_seconds : (roomState?.slow ?? 0);
  const providerSlowUntil =
    !isTwitch && slowSeconds > 0 && !isModerator && lastSent && lastSent.channel === panelChannelKey
      ? lastSent.at + slowSeconds * 1000
      : 0;
  const providerWait = useDeadlineSeconds(providerSlowUntil);
  const pacedLine = isPacedChatLine(messageInput) && !isResubMode && !isWatchStreakMode;
  const actionLine = pacedLine && messageInput.startsWith('/');
  // /me goes to the primary room and account; companion replies use their source.
  const slowRoom = replySource && !actionLine ? otherSendRoom : twitchRoom;
  const slowAccount = replySource || actionLine ? currentUser?.user_id : secondarySender?.user_id ?? currentUser?.user_id;
  const twitchWait = useTwitchSlowMode(slowRoom, slowAccount);
  const slowRemaining = pacedLine ? (slowRoom ? twitchWait : Math.min(providerWait, slowSeconds)) : 0;
  const [slowPeak, setSlowPeak] = useState(0);
  const [sendLaunchTick, setSendLaunchTick] = useState(0);
  if (slowRemaining <= 0 && slowPeak !== 0) setSlowPeak(0);
  else if (slowRemaining > slowPeak) setSlowPeak(slowRemaining);
  // When the empty box teaches what the emote menu holds (chat/ComposerDeck).
  const hintGate = desktopHints({
    teaches: look.teaches,
    empty: messageInput === '',
    engaged: hintEngaged,
    slowWait: slowRemaining,
    replying: !!replyingTo,
    remindOverlay: remindOverlayActive,
    motionMode: settings.motion_mode,
    lowPower,
  });
  // Replay still wins: it is a different feed entirely, not a merge of live ones.
  const blendOverride = useMemo(
    () =>
      blendActive
        ? {
            messages: blendSource.messages,
            renderToken: blendSource.renderToken,
            deletedMessageIds: blendSource.deletedMessageIds,
            clearedUserContexts: blendSource.clearedUserContexts,
          }
        : null,
    // The merge hands back the SAME references on a tick that changed nothing,
    // so this object's identity is stable too and the memoized panel bails.
    [
      blendActive,
      blendSource.messages,
      blendSource.renderToken,
      blendSource.deletedMessageIds,
      blendSource.clearedUserContexts,
    ],
  );
  const panelOverride =
    isVodReplay && chatMode === 'replay'
      ? {
          messages: replayChat.messages,
          renderToken: replayChat.renderToken,
          deletedMessageIds: replayChat.deletedMessageIds,
          clearedUserContexts: replayChat.clearedUserContexts,
        }
      : blendOverride;
  // What the list shows, for its hover pause: a seek or a new replay session is
  // a new view, and so is switching between the merged feed and live chat.
  const replaySessionId = useVodReplayStore((s) => s.sessionId);
  const replayResets = useVodReplayStore((s) => s.resets);
  const localFilterIds = useLocalViewFilterIds(panelChannelKey, pinSurfaceId);
  const hasActiveFilters = Boolean(filterId) || localFilterIds.length > 0;
  const chatTranslationSettings = useAppStore((s) => s.settings.chat_translation);
  const autoTranslateActive = isChannelAutoTranslateEnabled(
    chatTranslationSettings,
    panelChannelKey,
  );
  const translateTarget = useTargetName();
  const [translatePanelOpen, setTranslatePanelOpen] = useState(false);
  const [arrangingHeader, setArrangingHeader] = useState(false);
  const localR9k = useLocalR9kActive(panelChannelKey, pinSurfaceId);
  useEffect(() => {
    if (!isMainSurface || isMultiNookActive || pinSurfaceId === 'dock') return;
    setActiveBlendCompanions(
      blendActive ? blendAttached.map((c) => sliceLookupKey(c.provider, c.channel)) : [],
    );
    return () => setActiveBlendCompanions([]);
  }, [isMainSurface, isMultiNookActive, pinSurfaceId, blendActive, blendAttached]);
  const repeatSettings = effectiveChat.messageRepeat;
  const baseEpoch =
    isVodReplay && chatMode === 'replay' ? `replay:${replaySessionId}:${replayResets}` : blendOverride ? 'blend' : 'live';
  const viewEpoch = `${baseEpoch}|r:${localR9k ? 1 : 0}:${repeatSettings?.mode ?? 'off'}:${repeatSettings?.match ?? 'normalized'}:${repeatSettings?.threshold ?? 2}:${repeatSettings?.window_seconds ?? 60}:${repeatSettings?.exempt_privileged !== false ? 1 : 0}:${repeatSettings?.keep_all_when_moderator !== false ? 1 : 0}|p:${effectiveChat.profileKey}`;
  useEffect(() => {
    setKickModDetected(false);
  }, [panelChannelKey]);



  // Reliably resolve the CURRENT USER's own 7TV cosmetics when chat connects.
  //
  // Twitch never echoes your own PRIVMSG back over IRC, so your own messages
  // exist only as the local optimistic copy — you are the one chatter who never
  // receives a fresh incoming message to re-trigger cosmetics resolution. If your
  // first resolution ever comes back empty (e.g. the App-mount prefetch racing
  // 7TV's warmup, which then caches a stable empty), `chatUserStore` pins your
  // row without a paint for the whole session while everyone else resolves
  // normally during chat. Force a fresh resolution on connect: invalidate any
  // poisoned entry, then re-fetch. The result publishes through cosmeticsCache,
  // so addUser's cache read (on your next send) gets the real paint, and the
  // subscribeToCosmetics bridge repaints an already-rendered own message.
  useEffect(() => {
    // Twitch-only BY MECHANISM, not as a parity gap: this exists purely because
    // Twitch never echoes your own PRIVMSG back, so nothing else ever adds you to
    // the chat-user store. Kick's Pusher room broadcasts your own message like
    // anyone else's, and YouTube's send publishes the rendered item immediately
    // (and the read loop echoes it again), so on both platforms your own message
    // arrives as a normal incoming message and seeds your cosmetics for free.
    // Seeding here for a provider would also key off the TWITCH user id, which is
    // the wrong identity entirely.
    if (!isTwitch) return;
    if (!isConnected) return;
    const me = currentUser;
    const selfId = me?.user_id;
    if (!me || !selfId) return;

    // Seed YOUR OWN user into the per-user chat store on connect. Twitch never
    // echoes your own PRIVMSG back over IRC, so the message-processing effect
    // that adds every OTHER chatter to the store never adds YOU. On your first
    // send your row therefore has no store record at all (`hasStoreEntry:false`),
    // so there is nothing to hang your 7TV paint/badge on, AND the
    // cosmetics-repaint bridge bails because it only updates users already in
    // the store. Seeding here guarantees the record exists before your first
    // message renders; forceRefreshCosmetics below then publishes your real
    // cosmetics onto it via the bridge.
    addUser({
      userId: selfId,
      username: me.login || me.username || '',
      displayName: me.display_name || me.username || selfId,
      color: '#9147FF',
    });

    // Deep refresh: clears BOTH the cosmeticsCache LRU AND the lower-level 7TV
    // userCache before re-fetching. A plain invalidate left a poisoned
    // success-empty (early prefetch racing 7TV warmup) cached in the 7TV layer
    // for 5 minutes, so the "force fresh on connect" still served the empty and
    // your own paint/7TV badge never resolved until something else re-hit 7TV.
    void forceRefreshCosmetics(selfId)
      .then((c) => {
        const sel = (c?.paints || []).find((p: any) => p?.selected);
        Logger.debug('[selfpaint] connect-resolve', {
          selfId,
          paintCount: c?.paints?.length ?? 0,
          selectedPaintId: sel?.id ?? null,
          badgeCount: c?.badges?.length ?? 0,
        });
      })
      .catch((e) => Logger.warn('[selfpaint] connect-resolve failed', e));
  }, [isTwitch, isConnected, currentUser?.user_id]);

  // Viewer count, channel points and pinned messages come from the Rust
  // channel-state service: one watch per channel per window, Rust polls each
  // section on its own cadence (viewers as one Helix batch for every watched
  // channel) and emits only on change. Non-Twitch viewer counts ride the
  // provider override.
  const channelStateLogin = isTwitch ? (currentStream?.user_login?.toLowerCase() ?? null) : null;
  const channelState = useChannelState(channelStateLogin);
  useEffect(() => {
    if (!channelStateLogin || !currentStream?.user_id) return;
    void watchChannel(channelStateLogin, currentStream.user_id);
    return () => {
      void unwatchChannel(channelStateLogin);
    };
  }, [channelStateLogin, currentStream?.user_id]);
  useEffect(() => {
    if (!isTwitch) {
      setViewerCount((channelOverride ?? currentStream)?.viewer_count ?? null);
      return;
    }
    setViewerCount(displayedViewerCount(channelState?.viewer_count, channelState?.collab));
  }, [isTwitch, channelOverride, currentStream, channelState?.viewer_count, channelState?.collab]);
  const viewerCountDetail = useMemo(() => {
    if (!isTwitch) return null;
    return combinedViewerNote(channelState?.viewer_count, channelState?.collab);
  }, [isTwitch, channelState?.collab, channelState?.viewer_count]);
  // When the broadcast began. For Twitch, Rust's channel state (polled with the
  // viewer count) is the source, so a MultiNook chat switch, whose synthesized
  // stream has no start time, keeps the real uptime. The stream's own value is
  // the fallback until Rust answers, but not under a VOD, clip or offline
  // chat: there it is the video's date, not a live start.
  const playingRecording =
    !channelOverride &&
    (currentMediaType === 'video' || currentMediaType === 'clip' || currentMediaType === 'offline_chat');
  const liveStartedAt = pickLiveStartedAt(
    isTwitch ? channelState?.started_at : null,
    currentStream?.started_at,
    playingRecording,
  );
  // Known to be offline, never merely "not answered yet": the main view's
  // offline room, or a docked / MultiChat channel Rust reported offline. The
  // header then says when it was last live, worded like everywhere else.
  const knownOffline = channelOverride
    ? channelOverride.is_live === false
    : isMultiNookActive
      ? currentStream?.is_live === false
      : currentMediaType === 'offline_chat';
  const offlineChannelId = knownOffline ? (currentStream?.user_id ?? '') : '';
  const lastLiveAt = useAppStore((s) => {
    if (!offlineChannelId) return null;
    if (!channelOverride && s.offlineRoom?.user_id === offlineChannelId) return s.offlineRoom.last_live_at;
    return s.offlineLastBroadcasts[offlineChannelId] ?? null;
  });
  // Shared Viewership: while the channel streams with others, the header shows
  // a Together chip beside the channel's own count. Outside one, a Twitch
  // Shared Chat session takes the same slot ("Shared chat" with the partners'
  // faces; Rust reads it with the group), so people know whose chatters these
  // are.
  const sharedChatGroup = isTwitch ? (channelState?.shared_chat ?? null) : null;

  // Auto-heal a set whose 7TV rows are not this channel's real dictionary. Rust
  // says so with `seven_tv_ok`: false when the channel document fetch failed and
  // the rows are a fallback (globals only, or a disk copy). Re-fetch on a gentle,
  // visibility-gated cadence so the picker converges on its own once 7TV
  // answers, instead of needing a manual /refresh. Length zero is the legacy
  // signal for sets that predate the flag; a globals-only set is NOT empty,
  // which is why the flag exists.
  useVisibleInterval(() => {
    const login = currentStream?.user_login;
    const id = currentStream?.user_id;
    if (!login || !id) return;
    // Twitch and Kick are the only platforms with a 7TV channel set to wait for.
    // On YouTube/TikTok the set is permanently empty, so this retried forever and
    // each attempt hit Twitch's Helix emote API with a non-Twitch channel id.
    const p = streamProvider(currentStream);
    if (p !== 'twitch' && p !== 'kick') return;
    const set = getChannelEmotes(login, p);
    if (set && (set.seven_tv_ok === false || set['7tv'].length === 0)) {
      void refreshChannelEmotes(login, id, p);
    }
  }, 60000);

  // Tick this header's uptime once a second, written straight into its span so
  // the whole chat never re-renders for it. A layout effect fills the span
  // before the first paint; each tick reads the ref afresh, so a remounted span
  // is picked up. Same clock the Compact View chips use, so the two agree.
  useLayoutEffect(() => {
    const updateUptime = () => {
      if (uptimeSpanRef.current) uptimeSpanRef.current.textContent = formatUptimeClock(liveStartedAt);
    };
    updateUptime();
    const intervalId = window.setInterval(updateUptime, 1000);
    return () => window.clearInterval(intervalId);
  }, [liveStartedAt]);

  // Only the main surface empties the chatter store on a channel switch. The
  // store is one per window, so in MultiChat every pane shares it, and a pane
  // that mounted or changed channel used to wipe the paints, 7TV badges and
  // third-party badges off every message on screen in every pane until each
  // chatter spoke again. A layout effect, because the message effect that
  // re-adds the backlog lives in ChatMessagesPanel, and a child's passive
  // effects run before this component's: clearing in a passive effect wiped
  // the backlog right after it was added, and nothing added it back.
  const usersClearedForRef = useRef<string | null>(null);
  useLayoutEffect(() => {
    const login = currentStream?.user_login;
    // With chats docked or MultiNook active, the window shows several chats
    // (or slices) sharing one chatterStore; emptying it on each switch would
    // strip paints and badges off the other mounted chats. Its LRU cap bounds it.
    if (!isMainSurface || dockHeld || isMultiNookActive || !login || usersClearedForRef.current === login) return;
    usersClearedForRef.current = login;
    clearUsers();
  }, [isMainSurface, dockHeld, isMultiNookActive, currentStream?.user_login, clearUsers]);

  useEffect(() => {
    // Late-arriving room id: same login, but user_id changed from empty to
    // populated. Re-call connectChat so chatConnectionStore can register the
    // real broadcaster_id (which it needs to populate the Twitch badge cache).
    // This is the MultiChat repaint path — main app sets user_id synchronously
    // before mounting ChatWidget, so this branch is a no-op there.
    if (
      currentStream?.user_login &&
      connectedChannelRef.current === currentStream.user_login &&
      currentStream.user_id &&
      !connectedRoomIdRef.current
    ) {
      connectedRoomIdRef.current = currentStream.user_id;
      // Replay mode never opens the live IRC join (read-only historical chat);
      // still load emotes so replay renders third-party emotes.
      if (!isReplayReadOnly) connectChat(currentStream.user_login, currentStream.user_id);
      loadEmotes(currentStream.user_login, currentStream.user_id);
    }

    if (currentStream?.user_login && connectedChannelRef.current !== currentStream.user_login) {
      connectedChannelRef.current = currentStream.user_login;
      connectedRoomIdRef.current = currentStream.user_id || null;
      setChatPaused(false, { force: true });
      mountTimeRef.current = Date.now(); // Reset grace period on channel switch
      // Pass roomId (user_id) to enable fetching recent messages from IVR API.
      // Skipped for a VOD in replay mode: chat is read-only historical, so we
      // bind the channel (for header/emotes) without joining live IRC.
      if (!isReplayReadOnly) connectChat(currentStream.user_login, currentStream.user_id);
      // Defer emote loading until user_id is known. MultiChat pops in with an
      // empty user_id (async stream-info poll), so without this guard we'd
      // fetch globals-only first (Rust caches them under "global"), THEN
      // re-fetch with the real channel id once it arrives. That double-fetch
      // is what makes MultiChat feel sluggish on first open AND briefly shows
      // an empty Twitch tab in the emote picker. The late-arrival branch
      // above handles the deferred fetch once user_id lands.
      if (currentStream.user_id) {
        loadEmotes(currentStream.user_login, currentStream.user_id);
      }
      sharedRoomsSeenRef.current.clear();
      setIsSharedChat(false);
      // Clear Rust user message history when switching channels; not while
      // chats are docked, where a switch between them is not leaving one
      // (the history's LRU cap bounds it).
      if (!(isMainSurface && !isMultiNookActive && useChatDockStore.getState().chats.length > 0)) {
        invoke('clear_user_message_history').catch(err =>
          Logger.warn('[ChatWidget] Failed to clear Rust user history:', err)
        );
      }
      setChannelPoints(null);
      setCustomPointsName(null);
      setCustomPointsIconUrl(null);
      setShowChannelPointsMenu(false);
      setResubNotification(null);
      setIsResubMode(false);
      setIncludeStreak(false);
      setWatchStreak(null);
      setIsWatchStreakMode(false);
      setPinnedMessages([]);
      setPinnedPicked(null);
      setActiveView('chat');
      
      // MultiNook moved the chat to another tile: drop the banner of the train
      // it was showing. The watch EventSub socket, drops monitoring and the
      // predictions set follow the grid's focus in Rust, declared by
      // MultiNookView (set_multi_nook_focus). Popouts (`channelOverride`)
      // never move them: a chat-only window is not a viewing context.
      if (isMultiNookActive && !channelOverride) {
        useAppStore.getState().setCurrentHypeTrain(null);
      }
    }
    
    // VOD live-chat toggle. The channel is already "bound" (branches above set
    // connectedChannelRef but skipped the IRC join in replay), so a mode flip
    // never re-enters them — join live chat here when the viewer asks for it.
    if (
      isVodReplay &&
      chatMode === 'live' &&
      currentStream?.user_login &&
      liveJoinedRef.current !== currentStream.user_login
    ) {
      liveJoinedRef.current = currentStream.user_login;
      connectChat(currentStream.user_login, currentStream.user_id);
      if (currentStream.user_id) loadEmotes(currentStream.user_login, currentStream.user_id);
    } else if (!(isVodReplay && chatMode === 'live')) {
      liveJoinedRef.current = null;
    }

    return () => {
      if (currentStream?.user_login !== connectedChannelRef.current) connectedChannelRef.current = null;
    };
  }, [currentStream?.user_login, currentStream?.user_id, isMultiNookActive, channelOverride, setChatPaused, setBufferPaused, isVodReplay, chatMode]);

  // Pre-warm the channel's live chat while a VOD is playing, so the FIRST switch
  // to Live shows messages instantly instead of a blank "waiting" screen. The
  // display stays on replay (read-only) until the viewer toggles; this only
  // populates the live slice in the background. Uses `twitchChat.connectChat` —
  // the REAL connect — because the display-selected `connectChat` is the replay
  // no-op while in replay mode. Idempotent per channel; released on unmount.
  useEffect(() => {
    if (!isVodReplay) return;
    const login = currentStream?.user_login;
    if (!login) return;
    void twitchChat.connectChat(login, currentStream?.user_id ?? undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isVodReplay, currentStream?.user_login, currentStream?.user_id]);

  useEffect(() => {
    if (activeView === 'chat') {
      // Re-trigger the scroll stabilization grace period so the sudden remount
      // doesn't falsely trigger a user scroll-up event
      mountTimeRef.current = Date.now();
      
      const timer = setTimeout(() => {
        setChatPaused(false, { force: true, scrollToBottom: true });
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [activeView, setChatPaused, setBufferPaused]);

  const fetchChannelPoints = useCallback(async () => {
    if (!isTwitch || !channelStateLogin) return;
    await refreshChannelState(channelStateLogin, 'points');
  }, [isTwitch, channelStateLogin]);
  // Points arrive through the channel-state store; mirror them into the
  // local state the header, the tooltip and the claim flow already read. A
  // null / disabled answer clears everything.
  useEffect(() => {
    if (!isTwitch || channelState?.points_at == null) return;
    const points = channelState.points;
    if (!points || !points.enabled) {
      setChannelPoints(null);
      setCustomPointsName(null);
      setCustomPointsIconUrl(null);
      setAvailableClaim(null);
      setIsLoadingChannelPoints(false);
      return;
    }
    setCustomPointsName(points.name);
    setCustomPointsIconUrl(points.icon_url);
    if (typeof points.balance === 'number') setChannelPoints(points.balance);
    if (points.available_claim_id && currentStream?.user_id) {
      setAvailableClaim({ id: points.available_claim_id, channelId: currentStream.user_id });
    } else {
      setAvailableClaim(null);
    }
    setIsLoadingChannelPoints(false);
  }, [isTwitch, channelState?.points, channelState?.points_at, currentStream?.user_id]);

  // Automatically fetch channel points when entering a new channel. Clear any
  // prior channel's chest first so its claim id can't be clicked against the
  // new channel during the brief fetch window.
  useEffect(() => {
    // The watch above already fetches on channel change; the points effect
    // clears the loading flag when the first answer lands.
    setAvailableClaim(null);
    setIsLoadingChannelPoints(isTwitch && !!currentStream?.user_login);
  }, [isTwitch, currentStream?.user_login]);

  // The wallet's points: present while the first answer is on its way and
  // while the channel has points on; null where it has them off.
  const walletPoints: WalletPoints | null = isTwitch && (isLoadingChannelPoints || channelState?.points?.enabled)
    ? {
        balance: channelPoints,
        name: customPointsName,
        iconUrl: customPointsIconUrl,
        loading: isLoadingChannelPoints,
        lastGain: channelState?.points?.last_gain ?? null,
      }
    : null;
  const chestWaiting = !!availableClaim && !autoClaimWatching;

  // A notification's Rewards button: open the wallet once this chat shows the
  // channel it named (the click may have just started that stream).
  const walletChannel = isTwitch ? currentStream?.user_login : undefined;
  useEffect(() => {
    const take = () => {
      if (takeWalletRequest(walletChannel)) setShowChannelPointsMenu(true);
    };
    take();
    return onWalletRequest(take);
  }, [walletChannel]);

  const legendaryLogin = isTwitch && isMainSurface ? (channelOverride?.user_login ?? currentStream?.user_login ?? null) : null;
  const [collectionAsk, setCollectionAsk] = useState(0);
  useLegendaryCollectionAsk(
    legendaryLogin ? { channelId: channelOverride?.user_id ?? currentStream?.user_id ?? null, login: legendaryLogin } : null,
    () => {
      setShowEmotePicker(true);
      setCollectionAsk((n) => n + 1);
    },
  );

  // A click on the chest button (auto-claim off). Rust claims it and reports
  // the claim; the `watched-chest-claimed` listener below shows the "+N".
  const claimWatchedChest = useStableHandler(async (claimId: string, channelId: string) => {
    if (!isTwitch) return; // channel-points claim is Twitch-only
    if (claimingChestRef.current) return;
    claimingChestRef.current = true;
    setClaimingChest(true);
    try {
      await invoke('claim_channel_points', {
        channelId,
        channelName: currentStream?.user_login ?? '',
        claimId,
      });
    } catch (err) {
      Logger.warn('[ChatWidget] bonus chest claim failed:', err);
    } finally {
      claimingChestRef.current = false;
      setClaimingChest(false);
    }
  });

  // Every chest Rust collects on this channel, automatic or clicked: clear the
  // chest. The new balance and the "+N" arrive through channel_state.
  useEffect(() => {
    const channelId = currentStream?.user_id;
    if (!isTwitch || !channelId) return;
    const unlisten = listen<{ channel_id: string; points_earned: number; new_balance: number }>(
      'watched-chest-claimed',
      (event) => {
        if (event.payload.channel_id !== channelId) return;
        setAvailableClaim(null);
      },
    );
    return () => {
      void unlisten.then((fn) => fn());
    };
  }, [isTwitch, currentStream?.user_id]);

  // Instant chest detection: PubSub pushes claim-available the moment Twitch
  // offers the bonus. Detection only — sets availableClaim; the auto-claim
  // effect below decides whether to collect it.
  useEffect(() => {
    if (!currentStream?.user_id) return;
    const channelId = currentStream.user_id;
    const unlisten = listen<{ channel_id?: string | null; claim_id?: string }>(
      'channel-points-claim-available',
      (event) => {
        const claimId = event.payload.claim_id;
        if (!claimId || event.payload.channel_id !== channelId) return;
        setAvailableClaim({ id: claimId, channelId });
      }
    );
    return () => {
      unlisten.then(fn => fn());
    };
  }, [currentStream?.user_id]);

  // (The minute poll for a mid-stream chest runs in Rust: channel_state polls
  // points every 60 s for every watched channel and emits on change. With
  // auto-claim on, Rust collects the chest itself (services/watched_chest.rs),
  // whichever chat is on screen; detection here only drives the chest button.)

  // Fetch resub notification when entering a new channel
  useEffect(() => {
    if (!isTwitch) return; // resub prompts are Twitch-only
    const fetchResubNotification = async () => {
      if (!currentStream?.user_login) return;
      
      try {
        const notification = await invoke<ResubNotification | null>('get_resub_notification', {
          channelLogin: currentStream.user_login,
        });
        setResubNotification(notification);
        if (notification) {
          Logger.debug('[ChatWidget] Resub notification available:', notification.cumulative_tenure_months, 'months');
        }
      } catch (err) {
        Logger.warn('[ChatWidget] Failed to fetch resub notification:', err);
        setResubNotification(null);
      }
    };
    
    fetchResubNotification();
    // Your sub here may have just changed (the subscribe page closed, or Twitch
    // confirmed it): a resub only reaches chat once shared, so offer it again.
    return onOwnSubSettled(currentStream?.user_login, () => void fetchResubNotification());
  }, [isTwitch, currentStream?.user_login]);

  // Fetch watch streak milestone when entering a live Twitch channel. Skipped in
  // popout mode and on offline/VOD/clip views: Twitch only allows sharing a
  // milestone on a live broadcast, and stale offers from a previous stream get
  // rejected with `service error` once the new broadcast's watch heartbeat ticks.
  useEffect(() => {
    let cancelled = false;
    const isLiveTwitch = isTwitch && currentMediaType === 'live' && !channelOverride && !!currentStream?.user_id;
    if (!isLiveTwitch) {
      setWatchStreak(null);
      setIsWatchStreakMode(false);
      return;
    }

    const channelId = currentStream.user_id;
    const fetchWatchStreak = async () => {
      try {
        const milestone = await invoke<WatchStreakMilestone | null>('get_watch_streak', {
          channelId,
        });
        if (cancelled) return;
        setWatchStreak(milestone);
        if (!milestone) setIsWatchStreakMode(false);
        if (milestone) {
          Logger.debug('[ChatWidget] Watch streak available:', milestone.streak_count, 'streams, bonus:', milestone.copo_bonus);
        }
      } catch (err) {
        Logger.warn('[ChatWidget] Failed to fetch watch streak:', err);
        if (!cancelled) setWatchStreak(null);
      }
    };

    void fetchWatchStreak();
    return () => {
      cancelled = true;
    };
  }, [isTwitch, currentMediaType, currentStream?.user_id, channelOverride]);

  // While an unclaimed watch-streak banner is visible on a live Twitch channel,
  // quietly re-check every 2 minutes so a milestone that expires or rolls over
  // after a watch-heartbeat tick disappears on its own instead of failing later.
  useEffect(() => {
    if (!watchStreak || watchStreakDismissed || !isTwitch || currentMediaType !== 'live' || channelOverride || !currentStream?.user_id) {
      return;
    }
    let cancelled = false;
    const channelId = currentStream.user_id;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      void invoke<WatchStreakMilestone | null>('get_watch_streak', { channelId })
        .then((fresh) => {
          if (cancelled) return;
          setWatchStreak(fresh);
          if (!fresh) {
            setIsWatchStreakMode(false);
            setStreakFeedback(null);
          }
        })
        .catch(() => {});
    }, 2 * 60 * 1000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [watchStreak?.milestone_id, watchStreakDismissed, isTwitch, currentMediaType, channelOverride, currentStream?.user_id]);

  // Pins change rarely: 30s + visibility-gating means a tray-backgrounded
  // window stops polling, and a visible window catches pins within half a
  // minute of them being set.
  const fetchPinnedMessages = useStableHandler(async () => {
    if (!isTwitch || !channelStateLogin) {
      if (isTwitch) setPinnedMessages([]);
      usePinStore.getState().setPinnedIds([]);
      return;
    }
    await refreshChannelState(channelStateLogin, 'pinned');
  });
  useEffect(() => {
    if (!isTwitch || channelState?.pinned_at == null) return;
    const messages = (channelState.pinned as PinnedMessage[]) || [];
    setPinnedMessages(messages);
    usePinStore.getState().setPinnedIds(messages.map((m) => m.message_id).filter(Boolean));
  }, [isTwitch, channelState?.pinned, channelState?.pinned_at]);
  // Any pin/unpin action bumps refreshNonce for an immediate read. Rust's
  // pin and unpin commands keep re-reading on their own until Twitch's pinned
  // chat reflects the change (it lags the Helix answer, longer when a pin
  // replaces another), so no timed second pass is needed here. Skips the
  // initial mount (nonce 0).
  const pinRefreshNonce = usePinStore((s) => s.refreshNonce);
  useEffect(() => {
    if (pinRefreshNonce === 0) return;
    fetchPinnedMessages();
  }, [pinRefreshNonce, isTwitch, channelStateLogin, fetchPinnedMessages]);
  // Non-Twitch (e.g. Kick) pins are pushed over the chat bus into the channel
  // slice, not fetched — feed that into the same pinned banner.
  useEffect(() => {
    if (isTwitch) return;
    const pin = providerMeta.pinnedMessage;
    setPinnedMessages(pin ? [pin] : []);
  }, [isTwitch, providerMeta.pinnedMessage]);

  // Load drops data when stream changes to check if game has active drops
  useEffect(() => {
    const loadDropsForStream = async () => {
      if (!currentStream?.game_name) {
        setDropsCampaign(null);
        setIsDropProgressing(false);
        return;
      }
      setIsLoadingDrops(true);
      try {
        const campaigns = await invoke<Array<{ id: string; name: string; game_name: string; game_id: string }>>('get_active_drop_campaigns');
        if (campaigns && campaigns.length > 0) {
          const gameName = currentStream.game_name.toLowerCase();
          const matchingCampaign = campaigns.find(
            campaign => campaign.game_name?.toLowerCase() === gameName
          );
          if (matchingCampaign) {
            setDropsCampaign(matchingCampaign);
            // Reflect whether an automation plugin is already collecting this game, from
            // the bridge-cached status (check by game_name, not campaign name).
            const dropProgress = useAppStore.getState().liveDropProgress;
            const progressGameName = dropProgress?.current_drop?.game_name?.toLowerCase() ||
              dropProgress?.current_channel?.game_name?.toLowerCase();
            setIsDropProgressing(!!dropProgress?.active && progressGameName === gameName);
          } else {
            setDropsCampaign(null);
            setIsDropProgressing(false);
          }
        } else {
          setDropsCampaign(null);
          setIsDropProgressing(false);
        }
      } catch (err) {
        Logger.warn('[ChatWidget] Could not load drops data:', err);
        setDropsCampaign(null);
      } finally {
        setIsLoadingDrops(false);
      }
    };
    loadDropsForStream();
  }, [currentStream?.game_name]);

  // Listen for automation status changes from anywhere in the app.
  // Real-time updates arrive via the `automation-status-changed` event listener;
  // the polling fallback is just a stale-protection net so we use a 60-min
  // cadence (aligned with the TitleBar backup poll) and visibility-gate it.
  const handleDropProgressChange = useStableHandler(async () => {
    if (!dropsCampaign || !currentStream?.game_name) return;
    const dropProgress = useAppStore.getState().liveDropProgress;
    const gameName = currentStream.game_name.toLowerCase();
    const progressGameName = dropProgress?.current_drop?.game_name?.toLowerCase() ||
      dropProgress?.current_channel?.game_name?.toLowerCase();
    setIsDropProgressing(!!dropProgress?.active && progressGameName === gameName);
  });

  useEffect(() => {
    let unlisten: (() => void) | null = null;
    let isMounted = true;

    const setupListener = async () => {
      try {
        const { listen } = await import('@tauri-apps/api/event');
        const unlistenFn = await listen('drop-progress', handleDropProgressChange);
        if (isMounted) {
          unlisten = unlistenFn;
        } else {
          // Unmounted before listen resolved (StrictMode): unlisten now. Guard the
          // promise — Tauri's unlisten can reject during teardown (registry gone).
          void Promise.resolve(unlistenFn()).catch(() => {});
        }
      } catch (err) {
        Logger.warn('[ChatWidget] Failed to set up automation event listener:', err);
      }
    };
    setupListener();

    return () => {
      isMounted = false;
      if (unlisten) unlisten();
    };
  }, [handleDropProgressChange]);

  useVisibleInterval(handleDropProgressChange, 60 * 60 * 1000);

  // Start or stop collecting drops for the current channel. Automation is
  // plugin-powered; this control only renders when a plugin provides it, so
  // start and stop go to it. The Tools menu's Drops row shows the answer.
  const handleToggleAutomation = async (): Promise<{ ok: boolean; message: string }> => {
    if (!dropsCampaign || !useAppStore.getState().externalDropsProvider) {
      return { ok: false, message: translate('chat-widget-drops-nothing') };
    }
    const game = dropsCampaign.game_name;
    if (isDropProgressing) {
      try {
        await invoke('plugins_invoke_action', { action: 'drops.stop', args: stopArgs(dropsCampaign.id) });
        setIsDropProgressing(false);
        return {
          ok: true,
          message: stopToast(useAppStore.getState().settings?.drops, stoppedCollectingToast(game, translate), translate),
        };
      } catch (err) {
        Logger.error('[ChatWidget] Failed to stop collecting:', err);
        return { ok: false, message: typeof err === 'string' && err ? err : translate('chat-widget-drops-stop-failed') };
      }
    }
    try {
      // The plugin resolves an eligible channel itself.
      await invoke('plugins_invoke_action', { action: 'drops.run', args: { campaign_id: dropsCampaign.id } });
      setIsDropProgressing(true);
      return { ok: true, message: translate('chat-widget-drops-collecting', { game }) };
    } catch (err) {
      Logger.error('[ChatWidget] Failed to start collecting:', err);
      return { ok: false, message: typeof err === 'string' && err ? err : translate('chat-widget-drops-start-failed') };
    }
  };

  // This pane's own name, so a slash command's page action (/poll,
  // /clearmessages) reaches only the pane it was typed in.
  const paneSource = useId();
  // The stream manager, read from Rust for every signed-in Twitch chat (one
  // read, then Rust's pushes), so the Tools menu opens with its rows already
  // there, and so an editor (who has no badge) is known to manage here.
  // Moderators on a VOD replay's chat too, for the Chat modes card.
  const twitchAccount = useTwitchAccount();
  const streamManager = useStreamManager(
    isTwitch && !!twitchAccount ? currentStream?.user_id : null,
    currentStream?.user_login ?? '',
    true,
    `${isModerator ? 'm' : ''}${isBroadcaster ? 'b' : ''}`,
  );
  const managerView = streamManager.view && streamManager.view.channel_id === currentStream?.user_id ? streamManager.view : null;
  const manages = managesHere({
    twitch: isTwitch && !!currentStream?.user_id,
    signedIn: !!twitchAccount,
    replay: !!isVodReplay,
    modBadge: !!isModerator,
    broadcaster: !!isBroadcaster,
    pages: managerView ? managerView.pages.length : null,
  });
  const sendAsId = useSendAccountStore((s) => s.sendAsId);
  const sevenTvAccountKey = useAccountRosterStore((s) => {
    const row = s.roster?.extras.find((a) => a.id === 'seventv');
    return row ? `${row.status}:${row.account_id ?? ''}` : '';
  });
  const [sevenTvAuthVersion, setSevenTvAuthVersion] = useState(0);
  useEffect(() => {
    if (!isTwitch || !sendAsId) return;
    let active = true;
    const unlistenPromise = listen<string>('seventv-connected-account', (event) => {
      if (!active) return;
      if (!event.payload || event.payload === sendAsId) {
        setSevenTvAuthVersion((v) => v + 1);
      }
    });
    return () => {
      active = false;
      void unlistenPromise.then((fn) => fn()).catch(() => {});
    };
  }, [isTwitch, sendAsId]);
  const sevenTvChannelLogin = (channelOverride?.user_login ?? currentStream?.user_login ?? '').trim().toLowerCase();
  const sevenTvChannelId = channelOverride?.user_id ?? currentStream?.user_id ?? null;
  const sevenTvEditorKey = isTwitch && sevenTvChannelLogin
    ? `${sevenTvChannelLogin}|${sevenTvChannelId ?? ''}|${sendAsId ?? ''}|${twitchAccount ?? ''}|${sevenTvAccountKey}|${sevenTvAuthVersion}`
    : '';
  const [sevenTvEditorState, setSevenTvEditorState] = useState<{ key: string; editor: boolean } | null>(null);
  useEffect(() => {
    if (!sevenTvEditorKey) return;
    let cancelled = false;
    void invoke<boolean>('seventv_is_editor_for_channel', {
      channel: sevenTvChannelLogin,
      channelId: sevenTvChannelId,
      accountId: sendAsId ?? null,
    })
      .then((ok) => {
        if (!cancelled) setSevenTvEditorState({ key: sevenTvEditorKey, editor: Boolean(ok) });
      })
      .catch(() => {
        if (!cancelled) setSevenTvEditorState({ key: sevenTvEditorKey, editor: false });
      });
    return () => {
      cancelled = true;
    };
  }, [sevenTvEditorKey, sevenTvChannelLogin, sevenTvChannelId, sendAsId]);
  const isSevenTvEditor = Boolean(sevenTvEditorKey && sevenTvEditorState?.key === sevenTvEditorKey && sevenTvEditorState.editor);
  const livePickerSearchEnabled = !IS_MOBILE && (settings.chat_input?.emote_picker_live_search ?? true);
  const livePickerActive = showEmotePicker && !chatRestriction && livePickerSearchEnabled;
  const [liveSeed, setLiveSeed] = useState<{ prefix: string; token: LivePickerToken } | null>(null);
  const [seenLivePickerActive, setSeenLivePickerActive] = useState(false);
  const [dismissedLiveText, setDismissedLiveText] = useState<string | null>(null);
  if (seenLivePickerActive !== livePickerActive) {
    setSeenLivePickerActive(livePickerActive);
    setDismissedLiveText(null);
    const seed = livePickerActive ? extractLivePickerToken(messageInput, composerCaret) : null;
    setLiveSeed(seed ? { prefix: messageInput.slice(0, seed.start), token: seed } : null);
  }
  const typedLiveToken = livePickerActive ? extractLivePickerToken(messageInput, composerCaret) : null;
  const liveTokenIsOld = Boolean(
    typedLiveToken &&
      liveSeed &&
      typedLiveToken.start === liveSeed.token.start &&
      messageInput.startsWith(liveSeed.prefix) &&
      typedLiveToken.token.startsWith(liveSeed.token.token),
  );
  const activeLiveToken =
    typedLiveToken && !liveTokenIsOld && dismissedLiveText !== messageInput ? typedLiveToken : null;
  // The Tools button's sections (chat/ChannelToolsMenu). The stream manager's
  // rows show wherever Rust says you manage; drops need the drops plugin,
  // since core earns natively on the watched channel with no automation
  // control; the moderation rows are all Helix calls, so Twitch only.
  const toolSections = channelToolSections({
    isTwitch,
    isModerator: !!isModerator,
    isVodReplay: !!isVodReplay,
    manages,
    hasDropsCampaign: !!dropsCampaign && !!externalDropsProvider,
  });
  // The stream manager, read from Rust when a chat you manage opens (one read,
  // then Rust's pushes), so the Tools menu opens with its rows already there.
  // At most one of: a panel over the message box, the builder, the Manage
  // channel window. A channel switch, or no longer managing this one, closes
  // all three at once, so nothing of one channel is ever written from another.
  const [managerPanel, setManagerPanel] = useState<ManagerPanelKind | null>(null);
  const [managerWindow, setManagerWindow] = useState<{ page: PageId | null } | null>(null);
  // Opened from the other size with what was typed: no "Picking up" line.
  const [managerHandedOff, setManagerHandedOff] = useState(false);
  // The channel and the last known account the surfaces were opened for.
  const [managerSeen, setManagerSeen] = useState<{ channelId: string | undefined; account: string | null }>(() => ({
    channelId: currentStream?.user_id,
    account: twitchAccount,
  }));
  const managerSurfaceOpen = !!(managerPanel || composerKind || managerWindow);
  if (
    mustCloseSurfaces(
      managerSeen,
      { channelId: currentStream?.user_id, account: twitchAccount, manages },
      managerSurfaceOpen,
    )
  ) {
    setManagerSeen({ channelId: currentStream?.user_id, account: twitchAccount ?? managerSeen.account });
    if (managerSurfaceOpen) {
      setManagerPanel(null);
      setComposerKind(null);
      setManagerWindow(null);
    }
  } else if (twitchAccount !== null && managerSeen.account === null) {
    setManagerSeen({ ...managerSeen, account: twitchAccount });
  }
  // While a surface (or the Tools menu) is open, Rust keeps this channel's
  // view current on its own: deadlines, Twitch's pushes, a re-read now and then.
  const [toolsMenuOpen, setToolsMenuOpen] = useState(false);
  // No Tools button, no menu: a menu that went away while open is closed.
  if (!toolSections.any && toolsMenuOpen) setToolsMenuOpen(false);
  const managerChannelId = currentStream?.user_id;
  const managerLogin = currentStream?.user_login ?? '';
  useManagerInterest(!!managerPanel, managerChannelId, managerLogin);
  useManagerInterest(!!composerKind, managerChannelId, managerLogin);
  useManagerInterest(!!managerWindow, managerChannelId, managerLogin);
  useManagerInterest(toolsMenuOpen, managerChannelId, managerLogin);
  // Opening any of them reads the channel at once.
  const refreshManager = streamManager.refresh;
  useEffect(() => {
    if (managerSurfaceOpen || toolsMenuOpen) void refreshManager();
  }, [managerSurfaceOpen, toolsMenuOpen, refreshManager]);
  const openManagerPanel = (kind: ManagerPanelKind, handedOff = false) => {
    setComposerKind(null);
    setManagerWindow(null);
    setManagerHandedOff(handedOff);
    setManagerPanel(kind);
  };
  const openManagerBuilder = (kind: 'poll' | 'prediction', handedOff = false) => {
    setManagerPanel(null);
    setManagerWindow(null);
    setManagerHandedOff(handedOff);
    setComposerKind(kind);
  };
  const openManagerWindow = (page: PageId | null, handedOff = false) => {
    setManagerPanel(null);
    setComposerKind(null);
    setManagerHandedOff(handedOff);
    setManagerWindow({ page });
  };
  // /poll and /prediction open the builder: only in the pane the command was
  // typed in, while it still shows that channel. Rust has already checked
  // that you may run one here, so the listener is always attached.
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<PaneEventDetail>).detail;
      if (!acceptsComposerEvent(detail, paneSource, currentStream?.user_login)) return;
      if (detail?.kind === 'poll' || detail?.kind === 'prediction') {
        setManagerPanel(null);
        setManagerWindow(null);
        setManagerHandedOff(false);
        setComposerKind(detail.kind);
      }
    };
    window.addEventListener('streamnook-open-poll-composer', handler);
    return () => window.removeEventListener('streamnook-open-poll-composer', handler);
  }, [currentStream?.user_login, paneSource]);
  const dropsTool: DropsTool | null =
    toolSections.drops && dropsCampaign
      ? {
          gameName: dropsCampaign.game_name,
          collecting: isDropProgressing,
          busy: isLoadingDrops,
          toggle: handleToggleAutomation,
        }
      : null;

  const getMessageId = useCallback((message: string | BackendChatMessage): string | null => {
    if (typeof message !== 'string') {
      return message.id;
    }
    const idMatch = message.match(/(?:^|;)id=([^;]+)/);
    return idMatch ? idMatch[1] : null;
  }, []);

  // /clearmessages — visual-only clear. Snapshots every currently-rendered
  // message id into a hidden set so the renderer skips them. New incoming
  // messages still appear. The set is reset on channel change.
  const [locallyHiddenMessageIds, setLocallyHiddenMessageIds] = useState<Set<string>>(new Set());
  useEffect(() => {
    setLocallyHiddenMessageIds(new Set());
  }, [currentStream?.user_id]);
  useEffect(() => {
    const handler = (e: Event) => {
      // Only the pane /clearmessages was typed in.
      if (!acceptsComposerEvent((e as CustomEvent<PaneEventDetail>).detail, paneSource, currentStream?.user_login)) return;
      const ids = new Set<string>();
      messagesRef.current.forEach((m) => {
        const id = getMessageId(m);
        if (id) ids.add(id);
      });
      setLocallyHiddenMessageIds(ids);
    };
    window.addEventListener('streamnook-clear-local-chat', handler);
    return () => window.removeEventListener('streamnook-clear-local-chat', handler);
  }, [getMessageId, paneSource, currentStream?.user_login]);

  // Shift-clicking a message's timeout/ban control drops the command into the
  // composer instead of firing it, so the reason can be edited before sending.
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<{ channel?: string; command?: string }>).detail;
      if (!detail?.command) return;
      // Ignore prefills meant for another surface's channel. Compare through
      // the key codec rather than by stripping a `twitch:` prefix: the row's
      // channel is a composite for every non-Twitch provider, so the old string
      // compare made a Kick or YouTube stream's own prefill look foreign and
      // drop it with no feedback. parseKey reads a bare login as Twitch, so the
      // ordinary case is unchanged.
      const mine = currentStream?.user_login
        ? makeKey(provider, currentStream.user_login).toLowerCase()
        : null;
      const from = detail.channel ? parseKey(detail.channel) : null;
      const theirs = from ? makeKey(from.provider, from.channel).toLowerCase() : null;
      if (mine && theirs && mine !== theirs) return;
      preFillCommandRef.current(detail.command);
    };
    window.addEventListener('streamnook-prefill-command', handler);
    return () => window.removeEventListener('streamnook-prefill-command', handler);
  }, [currentStream?.user_login, provider]);

  // /usercard - open the profile card from a slash command via a synthetic
  // mouse-event stub (handleUsernameClick only reads clientX/Y in its fallback
  // path, which rarely fires for users who can already open the app).
  useEffect(() => {
    const handler = (raw: Event) => {
      const e = raw as CustomEvent<{ userId: string; username: string; displayName: string; color?: string }>;
      if (!e.detail?.userId) return;
      const fakeEvent = {
        clientX: window.innerWidth / 2,
        clientY: window.innerHeight / 2,
      } as unknown as React.MouseEvent;
      // Call through the ref so we always use the latest closure (current
      // channel context), not the one captured when this listener mounted.
      // Pass resolved Twitch color when available; empty string lets
      // UserProfileCard fetch the user's real color instead of forcing purple (SN-856).
      handleUsernameClickRef.current?.(
        e.detail.userId,
        e.detail.username,
        e.detail.displayName,
        e.detail.color || '',
        [],
        fakeEvent,
      );
    };
    window.addEventListener('streamnook-open-user-card', handler);
    return () => window.removeEventListener('streamnook-open-user-card', handler);
  }, []);

  // /redeem opens this channel's rewards, the same menu as the points button.
  useEffect(() => {
    const handler = (e: Event) => {
      const channel = (e as CustomEvent<{ channel?: string }>).detail?.channel?.toLowerCase();
      if (!isTwitch || !currentStream?.user_login) return;
      if (channel && channel !== currentStream.user_login.toLowerCase()) return;
      setShowChannelPointsMenu(true);
    };
    window.addEventListener('streamnook-open-channel-points', handler);
    return () => window.removeEventListener('streamnook-open-channel-points', handler);
  }, [isTwitch, currentStream?.user_login]);

  // Maintain the "N new since paused" badge off the monotonic live-message
  // counter. Anchor the baseline exactly on the not-paused -> paused edge (so a
  // brief pause flicker can't corrupt it), zero it while live, and recompute the
  // delta as messages keep arriving while paused.


  useEffect(() => {
    if (!onRegisterScrollSync) return;
    const handle: ChatScrollSyncHandle = {
      scrollToTimestamp: (targetMs: number) => {
        const listApi = listScrollSyncRef.current;
        if (!listApi) return;
        listApi.releaseHoverFreeze();
        setChatPaused(true, { force: true });
        lastNavigationTimeRef.current = Date.now();
        listApi.scrollToTimestamp(targetMs);
      },
      scrollToLiveBottom: () => {
        listScrollSyncRef.current?.releaseHoverFreeze();
        setChatPaused(false, { scrollToBottom: true, force: true });
      },
      getAnchorTimestamp: () => listScrollSyncRef.current?.getAnchorTimestamp() ?? null,
      isAtBottom: () => listScrollSyncRef.current?.isAtBottom() ?? true,
    };
    onRegisterScrollSync(handle);
    return () => onRegisterScrollSync(null, handle);
  }, [onRegisterScrollSync, setChatPaused]);

  const handleResume = () => {
    setChatPaused(false, { scrollToBottom: true, force: true });
    onUserResumeLiveRef.current?.();
  };
  const handleResumeIntent = useCallback(() => {
    setChatPaused(false, { scrollToBottom: true, force: true });
    onUserResumeLiveRef.current?.();
  }, [setChatPaused]);

  // A Twitch badge click opens its badge page in the Badges overlay with the
  // version id (the page's metadata, earn guide and window lookups key on it).
  // Kick / YouTube / TikTok badges have no such page and open the small card
  // in this window instead.
  const handleBadgeClick = useCallback((badgeKey: string, badgeInfo: TwitchRowBadgeInfo) => {
    openBadgeInfo(twitchRowBadgeRef(badgeKey, badgeInfo));
  }, []);

  // Uses container-aware scrolling to avoid scrolling the entire document
  // which can cause the title bar to disappear in Tauri apps with custom decorations
  const scrollToMessage = useStableHandler((messageId: string, options?: { highlight?: boolean; align?: 'start' | 'center' | 'end' | 'auto' }) => {
    const { highlight = true, align = 'center' } = options || {};

    Logger.debug('[ChatWidget] scrollToMessage called:', { messageId, highlight, align });

    // Find the message index. A long hover pause can draw rows the store has
    // already trimmed; the list says when it still draws this one.
    const messageIndex = messagesRef.current.findIndex(msg => getMessageId(msg) === messageId);

    if (messageIndex === -1 && !drawnRef.current?.(messageId)) {
      Logger.warn('[ChatWidget] Message not found in buffer. ID:', messageId);
      return false;
    }

    // Pause chat to prevent auto-scrolling interference. Force: deliberate
    // navigation must win over the settle window.
    setChatPaused(true, { force: true });

    // Mark navigation start time to prevent auto-resume from snapping back to bottom
    lastNavigationTimeRef.current = Date.now();

    if (highlight) {
      setHighlightedMessageId(messageId);
    }

    // Scoped to this widget: a MultiChat split can show the same channel in two
    // panes, and a document-wide lookup would scroll whichever came first.
    // Escaped because provider message ids are not guaranteed selector-safe.
    requestAnimationFrame(() => {
      const element = (chatContainerEl ?? document).querySelector(
        `[data-message-id="${CSS.escape(messageId)}"]`,
      ) as HTMLElement | null;
      if (element) {
        const container = element.closest('.overflow-y-auto') as HTMLElement | null;
        if (container) {
          // The list's top is covered by the floating stack: land below it.
          const targetScrollTop = jumpTarget({
            align,
            elementTop: element.offsetTop,
            elementHeight: element.offsetHeight,
            scrollTop: container.scrollTop,
            containerHeight: container.clientHeight,
            scrollHeight: container.scrollHeight,
            inset: listSpacerRef.current,
          });

          container.scrollTo({
            top: targetScrollTop,
            behavior: 'smooth'
          });
          
          Logger.debug('[ChatWidget] Scrolled to message via container-aware scroll');
        } else {
          Logger.warn('[ChatWidget] Could not find scrollable container for message');
        }
      } else {
        Logger.warn('[ChatWidget] Could not find DOM element for message:', messageId);
      }
    });

    if (highlight) {
      setTimeout(() => setHighlightedMessageId(null), 2000);
    }

    return true;
  });

  const searchJumpMountedRef = useRef(true);
  const clearFilterJumpTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const panelChannelKeyRef = useRef(panelChannelKey);
  const jumpToSearchMessageRef = useRef<(messageId: string) => ChatSearchJumpOutcome>(
    () => 'missing',
  );
  useEffect(() => {
    searchJumpMountedRef.current = true;
    return () => {
      searchJumpMountedRef.current = false;
      if (clearFilterJumpTimerRef.current) {
        clearTimeout(clearFilterJumpTimerRef.current);
        clearFilterJumpTimerRef.current = null;
      }
    };
  }, []);
  useEffect(() => {
    panelChannelKeyRef.current = panelChannelKey;
    if (clearFilterJumpTimerRef.current) {
      clearTimeout(clearFilterJumpTimerRef.current);
      clearFilterJumpTimerRef.current = null;
    }
  }, [panelChannelKey]);

  const jumpToSearchMessage = useStableHandler(
    (messageId: string): ChatSearchJumpOutcome => {
      const visRow = visibleMessagesRef.current.find((m) => getMessageId(m) === messageId);
      const rawRow = messagesRef.current.find((m) => getMessageId(m) === messageId);
      const hasAdHoc = Boolean(filterId) || localFilterIds.length > 0;
      const hasProfileFilter =
        activeProfile !== null &&
        (effectiveChat.profileFilterIds.length > 0 || Boolean(effectiveChat.profileSavedFilterId));
      const passesAdHocSaved = (row: (typeof rawRow)) =>
        !filterId ||
        (row !== undefined &&
          typeof row !== 'string' &&
          Boolean(row.metadata?.filter_ids?.includes(filterId)));
      const passesAdHocLocal = (row: (typeof rawRow)) =>
        row === undefined || passesLocalViews(row, localFilterIds);
      const passesProfile = (row: (typeof rawRow)) =>
        row === undefined || passesProfileFilters(row, effectiveChat);

      const outcome = classifySearchJumpOutcome({
        visRow,
        rawRow,
        drawn: drawnRef.current?.(messageId),
        isRowHidden: (row) => isRowHiddenRef.current?.(row) ?? false,
        hasActiveFilters: hasAdHoc || hasProfileFilter,
        passesSavedFilter: (row) => passesAdHocSaved(row) && passesProfile(row),
        passesLocalFilters: (row) => passesAdHocLocal(row) && passesProfile(row),
      });
      if (outcome === 'landed') {
        scrollToMessage(messageId, { highlight: true, align: 'center' });
        return 'landed';
      }
      if (outcome === 'hidden_by_filter' && rawRow !== undefined) {
        const adHocRejected =
          hasAdHoc && (!passesAdHocSaved(rawRow) || !passesAdHocLocal(rawRow));
        const profileRejected = hasProfileFilter && !passesProfile(rawRow);
        const targetChannelKey = panelChannelKey;
        const message =
          adHocRejected && profileRejected
            ? translate('chat-widget-hidden-filters-profile')
            : profileRejected
              ? translate('chat-widget-hidden-profile')
              : translate('chat-widget-hidden-filters');
        const label =
          adHocRejected && profileRejected
            ? translate('chat-widget-clear-filters-profile')
            : profileRejected
              ? translate('chat-widget-switch-default')
              : translate('chat-widget-clear-filters');
        useAppStore.getState().addToast(message, 'info', {
          label,
          onClick: () => {
            void (async () => {
              if (!searchJumpMountedRef.current || panelChannelKeyRef.current !== targetChannelKey) {
                return;
              }
              if (adHocRejected) {
                if (panelChannelKey) {
                  useLocalChatViewStore.getState().clearViews(panelChannelKey, pinSurfaceId);
                }
                setFilterId(null);
              }
              if (profileRejected) {
                if (onPaneOverrideChange) {
                  onPaneOverrideChange(null);
                } else {
                  await switchActiveChatProfile(null);
                }
              }
              if (!searchJumpMountedRef.current || panelChannelKeyRef.current !== targetChannelKey) {
                return;
              }
              if (clearFilterJumpTimerRef.current) {
                clearTimeout(clearFilterJumpTimerRef.current);
              }
              clearFilterJumpTimerRef.current = setTimeout(() => {
                clearFilterJumpTimerRef.current = null;
                if (
                  !searchJumpMountedRef.current ||
                  panelChannelKeyRef.current !== targetChannelKey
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
          .addToast(translate('chat-widget-hidden-settings'), 'info');
        return 'collapsed_or_hidden';
      }
      useAppStore.getState().addToast(translate('chat-widget-too-old'), 'info');
      return 'missing';
    },
  );
  useEffect(() => {
    jumpToSearchMessageRef.current = jumpToSearchMessage;
  }, [jumpToSearchMessage]);
  const pendingSearchViewJumpRef = useRef<string | null>(null);
  useEffect(() => {
    if (activeView !== 'chat' || !pendingSearchViewJumpRef.current) return;
    const id = pendingSearchViewJumpRef.current;
    pendingSearchViewJumpRef.current = null;
    const timer = setTimeout(() => {
      jumpToSearchMessageRef.current(id);
    }, 60);
    return () => clearTimeout(timer);
  }, [activeView]);
  const activeViewRef = useRef(activeView);
  useEffect(() => {
    activeViewRef.current = activeView;
  }, [activeView]);
  useEffect(() => {
    if (isVodReplay && chatMode === 'replay') return;
    const rooms = pausedCountKeys ? pausedCountKeys.split('|').filter(Boolean) : [];
    if (rooms.length === 0) return;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    const take = () => {
      if (!isSearchJumpHostVisible(chatContainerEl)) return;
      const jump = takeSearchJump(
        (j) => j.targetSurface !== 'blended' && rooms.includes(j.channel),
      );
      if (!jump) return;
      if (activeViewRef.current !== 'chat') {
        pendingSearchViewJumpRef.current = jump.id;
        setActiveView('chat');
        return;
      }
      if (messagesRef.current.length === 0) {
        retryTimer = setTimeout(() => {
          jumpToSearchMessageRef.current(jump.id);
        }, 120);
        return;
      }
      jumpToSearchMessageRef.current(jump.id);
    };
    let wasVisible = isSearchJumpHostVisible(chatContainerEl);
    take();
    const off = onSearchJump(take);
    let ro: ResizeObserver | null = null;
    if (chatContainerEl && typeof ResizeObserver !== 'undefined') {
      const clipHost = findSearchJumpClipHost(chatContainerEl);
      ro = new ResizeObserver(() => {
        const visible = isSearchJumpHostVisible(chatContainerEl);
        if (visible && !wasVisible) {
          wasVisible = true;
          take();
        } else if (!visible) {
          wasVisible = false;
        }
      });
      ro.observe(chatContainerEl);
      if (clipHost && clipHost !== chatContainerEl) {
        ro.observe(clipHost);
      }
    }
    return () => {
      off();
      ro?.disconnect();
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, [pausedCountKeys, isVodReplay, chatMode, chatContainerEl]);

  // The reply target for a buffered row.
  const replyTargetFor = useStableHandler(
    (messageId: string, username: string, look?: { shownName?: string; color?: string }) => {
      // Which source this row came from. A raw Twitch IRC line carries no slug of
      // its own, so the merge's id -> source map is the only way to know.
      const from = blendSourceRef.current.get(messageId);
      const row = messagesRef.current.find((m) => typeof m !== 'string' && m.id === messageId);
      return {
        messageId,
        username,
        shownName: look?.shownName || undefined,
        color: look?.color || undefined,
        source: from && from.provider !== provider ? from : undefined,
        row: row && typeof row !== 'string' ? row : null,
      };
    },
  );

  // The one chat a buffered row belongs to, and that chat's channel for its
  // emotes. In a merged feed a thread and its reply stay inside one source.
  const threadHomeOf = useCallback((messageId: string): Pick<OpenReplyThread, 'channelKey' | 'emoteTarget'> => {
    const from = blendSourceRef.current.get(messageId);
    if (from) {
      return {
        channelKey: sliceLookupKey(from.provider, from.channel),
        emoteTarget: { provider: from.provider, channel: from.channel },
      };
    }
    const home = threadHomeRef.current;
    return {
      channelKey: (home.key ?? '').toLowerCase(),
      emoteTarget: { provider: home.provider, channel: home.channel },
    };
  }, []);
  const threadScopeOf = useCallback((id: string) => threadHomeOf(id).channelKey, [threadHomeOf]);

  // Showing a conversation never touches the message box: a reply starts only
  // from the conversation's own Reply button, or the row's.
  const showThread = useCallback((thread: OpenReplyThread) => setOpenThread(thread), []);
  const closeThread = useCallback(() => setOpenThread(null), []);

  const handleReplyClick = useCallback((parentMsgId: string, context?: ReplyClickContext) => {
    Logger.debug('[ChatWidget] handleReplyClick called for parentMsgId:', parentMsgId);

    const home = threadHomeOf(context?.clickedMsgId ?? parentMsgId);
    const { view: thread } = readReplyThread(
      messagesRef.current,
      parentMsgId,
      context,
      (id) => threadScopeOf(id) === home.channelKey,
    );
    const open: OpenReplyThread = { rootId: thread.rootId, parentId: parentMsgId, context, ...home };
    if (thread.shouldOpenDrawer) {
      // Opening the thread drawer already shows the parent and every reply;
      // keep live chat moving instead of jumping back to the root message (SN-814).
      showThread(open);
      return;
    }

    const success = scrollToMessage(parentMsgId, { highlight: true, align: 'center' });

    if (!success) {
      // Fallback: open the thread viewer with the reconstructed parent instead of a dead toast.
      showThread(open);
    }
  }, [scrollToMessage, threadHomeOf, threadScopeOf, showThread]);

  // The conversation's Reply: the box answers its first message and takes
  // the keyboard, and the conversation closes now that its job is done.
  const replyToThreadRoot = useCallback((root: ReplyThreadEntry) => {
    if (!isRealMessageId(root.id)) return;
    const reply = replyTargetFor(root.id, root.username, { shownName: root.displayName, color: root.color });
    setOpenThread(null);
    if (hideComposerRef.current && onExternalReplyRef.current) {
      onExternalReplyRef.current(reply);
      return;
    }
    replyingToRef.current = reply;
    setReplyingTo(reply);
    requestAnimationFrame(() => inputRef.current?.focus({ preventScroll: true }));
  }, [replyTargetFor]);

  const jumpToThreadEntry = useCallback(
    (id: string) => {
      scrollToMessage(id, { highlight: true, align: 'center' });
    },
    [scrollToMessage],
  );

  // The rooms this chat shows (the slice keys the paused counter totals, which
  // are Rust's room keys). The main chat reports them as on screen, and any
  // chat showing a mention's room takes its jump: scroll to the message and
  // flash it; if it is not loaded yet, wait for the join history, then ask for
  // the history once more; if it is older than that, pin the entry on top.
  const mentionRooms = activeView === 'chat' && !(isVodReplay && chatMode === 'replay') ? pausedCountKeys : '';
  const mainChatVisibleForMentions = useDesktopMentionChatShown();
  useVisibleMentionRooms(isMainSurface && mainChatVisibleForMentions ? mentionRooms : '');
  const [mentionCard, setMentionCard] = useState<{ rooms: string; entry: MentionEntry } | null>(null);
  const mentionChannelId = isTwitch ? currentStream?.user_id : undefined;
  const mentionScrollRef = useRef(scrollToMessage);
  useEffect(() => { mentionScrollRef.current = scrollToMessage; }, [scrollToMessage]);
  // A jump made from chat search lands while the stack shows only the hype
  // train; the cards return as search closes and cover the list's top, so the
  // row is centered again below them once they have settled.
  const searchJumpRef = useRef<string | null>(null);
  const searchWasOpenRef = useRef(false);
  useEffect(() => {
    if (searchOpen) {
      searchWasOpenRef.current = true;
      return;
    }
    if (!searchWasOpenRef.current) return;
    searchWasOpenRef.current = false;
    const id = searchJumpRef.current;
    searchJumpRef.current = null;
    if (!id) return;
    const timer = setTimeout(() => {
      // Only while the list is still paused where the jump left it and the row is
      // in view: a viewer who scrolled or resumed since is never pulled back.
      const row = document.querySelector<HTMLElement>(`[data-message-id="${CSS.escape(id)}"]`);
      const list = row?.closest<HTMLElement>('.overflow-y-auto');
      const rect = (el: HTMLElement | null | undefined) => {
        const r = el?.getBoundingClientRect();
        return r ? { top: r.top, bottom: r.bottom } : null;
      };
      if (!recenterAfterSearch({ paused: isPausedRef.current, row: rect(row), list: rect(list) })) return;
      mentionScrollRef.current(id, { highlight: false, align: 'center' });
    }, 400);
    return () => clearTimeout(timer);
  }, [searchOpen]);
  // Scrolling or resuming ends the search jump's claim on the list.
  useEffect(() => {
    if (!isPaused) searchJumpRef.current = null;
  }, [isPaused]);
  useEffect(() => {
    if (!mentionRooms) return;
    const rooms = mentionRooms.split('|');
    let cancelled = false;
    let inFlight: MentionJump | null = null;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const wait = (ms: number) => new Promise<void>((resolve) => { timers.push(setTimeout(resolve, ms)); });
    const loaded = (id: string) => messagesRef.current.some((m) => getMessageId(m) === id);
    const waitFor = async (id: string, ms: number) => {
      const end = Date.now() + ms;
      while (!cancelled && Date.now() < end) {
        if (loaded(id)) return true;
        await wait(250);
      }
      return loaded(id);
    };
    const run = async (jump: MentionJump) => {
      inFlight = jump;
      let hit = await waitFor(jump.id, 4000);
      if (!hit && !cancelled && mentionChannelId && !jump.room.includes(':')) {
        await ensureChannelHistory(jump.room, mentionChannelId);
        hit = await waitFor(jump.id, 1500);
      }
      if (cancelled) return;
      inFlight = null;
      if (hit) {
        setMentionCard(null);
        mentionScrollRef.current(jump.id, { highlight: true, align: 'center' });
      } else {
        setMentionCard(jump.entry ? { rooms: mentionRooms, entry: jump.entry } : null);
      }
    };
    const take = () => {
      const jump = takeMentionJump(rooms);
      if (jump) void run(jump);
    };
    take();
    const off = onMentionJump(take);
    return () => {
      cancelled = true;
      off();
      timers.forEach(clearTimeout);
      // The rooms changed mid-search (a companion attached): hand the jump
      // back so the chat's next set of rooms takes it.
      if (inFlight) requestMentionJump(inFlight);
    };
  }, [mentionRooms, mentionChannelId, getMessageId]);
  const shownMentionCard = mentionCard && mentionCard.rooms === mentionRooms ? mentionCard.entry : null;
  const dismissMentionCard = useCallback(() => setMentionCard(null), []);

  // A pinned mention clicked (SN-284): opened here, in this chat only (never
  // through the window-wide jump hand-off, which another pane showing the
  // same room could take). Rust marks it read and drops its pin; then it is
  // scrolled to, or after one history fetch, or shown as the card.
  // The chats this surface shows, in the (provider, channel) shape Rust
  // builds its own room keys from.
  const pinRooms = useMemo<PinRoomRef[]>(
    () =>
      (pausedCountKeys ? pausedCountKeys.split('|').filter(Boolean) : []).map((k) => {
        const i = k.indexOf(':');
        return i > 0 ? { provider: k.slice(0, i), channel: k.slice(i + 1) } : { provider: 'twitch', channel: k };
      }),
    [pausedCountKeys],
  );
  const openPinnedMention = useCallback(
    async (pin: MentionPin) => {
      const rooms = mentionRooms;
      const { entry } = pin;
      // Read it and drop its pin in Rust without waiting: the scroll is now.
      invoke('open_mention', { id: entry.id }).catch((err) => {
        Logger.warn('[ChatWidget] open_mention for a pin failed:', err);
      });
      const show = () =>
        messagesRef.current.some((m) => getMessageId(m) === entry.id) &&
        mentionScrollRef.current(entry.id, { highlight: true, align: 'center' });
      if (show()) return;
      if (entry.platform === 'twitch' && entry.channel_id) {
        await ensureChannelHistory(entry.room, entry.channel_id);
        // The backfilled rows still have to land: look for up to 1.5 s.
        for (let i = 0; i < 6; i++) {
          await new Promise((resolve) => setTimeout(resolve, 250));
          if (show()) return;
        }
      }
      setMentionCard({ rooms, entry });
    },
    [mentionRooms, getMessageId],
  );

  // Bridges the global keybinding engine to this chat. Only the primary chat
  // (no channelOverride) drives keyboard moderation; popout/MultiNook instances
  // opt out so they never clobber the single registered controller.
  const scrollToMessageRef = useRef(scrollToMessage);
  useEffect(() => { scrollToMessageRef.current = scrollToMessage; }, [scrollToMessage]);
  useEffect(() => { isModeratorRef.current = isModerator; }, [isModerator]);
  useEffect(() => { broadcasterIdRef.current = currentStream?.user_id; }, [currentStream?.user_id]);
  useEffect(() => { modFocusIdRef.current = modFocusId; }, [modFocusId]);

  // Drop the focus ring when the channel changes or chat resumes to the live
  // bottom (resuming live reads as "done moderating that spot").
  useEffect(() => { setModFocusId(null); }, [currentStream?.user_id]);
  useEffect(() => { if (!isPaused) setModFocusId(null); }, [isPaused]);

  const isActiveOverride = isActiveProp ?? channelOverride?.is_active;

  useEffect(() => {
    // The main app (no override) always owns the moderation keys; in MultiChat
    // and Sliced MultiNook the ACTIVE pane owns them, so hotkeys act on the
    // pane you're looking at without recreating `channelOverride` (SN-826).
    const ownsKeys = !channelOverride || isActiveOverride === true;
    if (!ownsKeys) return;

    // `id` addresses the DOM row (matches data-message-id); `deleteId` is the
    // IRC `id` tag the Helix delete endpoint expects (the existing per-message
    // delete tool uses the tag, so mirror that and fall back to `id`).
    interface ModMsg { id: string; deleteId: string; userId: string; username: string; displayName: string }
    const list = (): ModMsg[] => {
      const out: ModMsg[] = [];
      for (const m of visibleMessagesRef.current) {
        if (typeof m === 'string') continue;
        const bm = m as BackendChatMessage;
        if (!bm.id || !bm.user_id) continue;
        // Only the platform being watched. The actions below take their target
        // from `provider` and `broadcasterIdRef`, which both mean "the channel
        // being watched", while a merged feed can hold rows from two others.
        // Kick and Twitch user ids are both numeric strings, so a focused Kick
        // row would send a Kick user id to Helix as a Twitch one, and Helix
        // would accept it and ban a real unrelated account.
        if (!isHomeRow(bm, provider)) continue;
        out.push({
          id: bm.id,
          deleteId: (bm.tags && bm.tags['id']) || bm.id,
          userId: bm.user_id,
          username: bm.username,
          displayName: bm.display_name || bm.username,
        });
      }
      return out;
    };
    const focusAt = (items: ModMsg[], idx: number) => {
      const t = items[idx];
      if (!t) return;
      setModFocusId(t.id);
      scrollToMessageRef.current?.(t.id, { highlight: false, align: 'auto' });
    };
    const move = (dir: 1 | -1) => {
      const items = list();
      if (items.length === 0) return;
      const curId = modFocusIdRef.current;
      const curIdx = curId ? items.findIndex((x) => x.id === curId) : -1;
      const idx = curIdx === -1 ? items.length - 1 : Math.max(0, Math.min(items.length - 1, curIdx + dir));
      focusAt(items, idx);
    };
    const focused = (): { items: ModMsg[]; idx: number; t: ModMsg } | null => {
      const curId = modFocusIdRef.current;
      if (!curId) return null;
      const items = list();
      const idx = items.findIndex((x) => x.id === curId);
      if (idx === -1) {
        setModFocusId(null);
        useAppStore.getState().addToast(translate('chat-widget-left-buffer'), 'info');
        return null;
      }
      return { items, idx, t: items[idx] };
    };
    // Rust `moderate_chatter` picks the platform API for `provider` and words
    // the toast with what the platform really applied.
    const request = (t: ModMsg, b: string, action: ModAction): ModRequest => ({
      provider,
      broadcasterId: b,
      channel: youtubeSlug,
      targetUserId: t.userId,
      targetName: t.displayName,
      action,
      // One key press; Rust asks for a second B when Ban confirmation is on.
      onePress: true,
    });
    // Through `moderateWithToast`, so a key ban or timeout gets the same words
    // and Undo as every other surface.
    const act = async (action: (t: ModMsg) => ModAction, advance: boolean) => {
      const f = focused();
      if (!f) return;
      const broadcasterId = broadcasterIdRef.current;
      if (!broadcasterId) {
        useAppStore.getState().addToast(translate('chat-widget-no-channel-moderate'), 'warning');
        return;
      }
      const outcome = await moderateWithToast(request(f.t, broadcasterId, action(f.t)));
      // A first B with Ban confirmation on did nothing yet: focus stays put
      // so the second B lands on the same chatter.
      if (outcome && !outcome.confirmMs && advance) {
        const older = f.items[f.idx - 1];
        if (older) focusAt(f.items, f.idx - 1);
        else setModFocusId(null);
      }
    };

    const controller: ChatModController = {
      isModerator: () => isModeratorRef.current,
      hasFocus: () => modFocusIdRef.current !== null,
      focusNewer: () => move(1),
      focusOlder: () => move(-1),
      clearFocus: () => setModFocusId(null),
      openUserCard: () => {
        const f = focused();
        if (!f) return;
        window.dispatchEvent(new CustomEvent('streamnook-open-user-card', {
          detail: { userId: f.t.userId, username: f.t.username, displayName: f.t.displayName },
        }));
      },
      deleteFocused: () => void act((t) => ({ kind: 'delete', messageId: t.deleteId }), true),
      timeoutFocused: (seconds: number) => void act(() => ({ kind: 'timeout', seconds }), true),
      banFocused: () => void act(() => ({ kind: 'ban' }), true),
      unbanFocused: () => void act(() => ({ kind: 'unban' }), false),
    };
    registerChatModController(controller);
    return () => {
      // Singleton: only clear if WE'RE still the registered controller (a different
      // pane may have taken ownership before this cleanup runs).
      if (getChatModController() === controller) registerChatModController(null);
    };
    // All other live data is read through refs, so re-registration only needs
    // to track channelOverride and isActiveOverride (primary chat vs popout/MultiNook).
  }, [channelOverride, isActiveOverride]);

  const loadEmotes = async (channelName: string, channelId?: string) => {
    setIsLoadingEmotes(true);
    try {
      // Seed the channel-scoped Twitch badge cache in the background. Channel
      // badges (subscriber, bits, founder) are per-room and are NOT covered by
      // the global set, so without this the room's own badges render blank.
      // Twitch-only: Kick badge art is baked into each message (badges_v2 + sub
      // art), so there's no Twitch badge cache to seed for a Kick channel.
      // Third-party databases need no priming; the Rust side fetches them.
      if (isTwitch && channelId) {
        prefetchChannelBadges(channelId).catch(err =>
          Logger.warn('[ChatWidget] Badge prefetch error (non-blocking):', err),
        );
      }

      // PRIORITY: Fetch emotes first and display immediately.
      // Routes through `ensureChannelEmotes` so the per-channel EmoteSet is
      // shared with any other ChatWidget instances on the same channel (split
      // panes, parallel popouts) instead of each holding its own ~MB-scale
      // copy. The subscription inside `useChannelEmotes` re-renders this
      // component when the cache populates; we still receive the set here
      // for the downstream owner-name + favorite-emote effects.
      const emoteSet = await ensureChannelEmotes(channelName, channelId ?? '', provider);
      setIsLoadingEmotes(false);

      // Proactively warm the on-disk cache for the WHOLE set at the size it will
      // render, stream-politely (same single-serial, idle-scheduled queue as
      // display caching — this only feeds it more items, it does not raise the
      // download rate). This is what makes a later open of the picker disk-first
      // instead of re-pulling provider CDNs for every cell on every open.
      if (emoteSet) queueChannelEmotesForCaching(emoteSet);

      // Note: We use loading="lazy" on emote picker images instead of preloading
      // This prevents WebView connection throttling issues with 900+ images

      // BACKGROUND: Load favorite emotes for the picker (non-blocking). Completion
      // ranking reads favorites from Rust.
      loadFavoriteEmotes().catch(err => Logger.warn('[ChatWidget] Failed to load favorites:', err));

    } catch (err) {
      Logger.error('Failed to load emotes:', err);
      setIsLoadingEmotes(false);
    }
  };

  // Per-channel last-sent text (as sent, suffix included) for the
  // bypass-duplicate feature, keyed by the chat the line went to.
  const lastSentRef = useRef<Map<string, string>>(new Map());

  const handleProviderSlashCommand = (raw: string, depth = 0) =>
    runProviderSlashCommand(
      raw,
      {
        provider,
        providerKey,
        broadcasterId: channelOverride?.user_id,
        channelSlug: youtubeSlug,
        isModerator,
        paneSource,
        recentMessages: () => messagesRef.current,
        sendMessage,
        notice: (text) => {
          if (!providerKey) return;
          injectSystemMessage(providerKey, text, undefined, systemSourceFor(providerKey));
        },
      },
      depth,
    );

  const armedShareKind: ArmedShare | null =
    isResubMode && resubNotification && currentStream?.user_login
      ? 'resub'
      : isWatchStreakMode && watchStreak && currentStream?.user_id
        ? 'streak'
        : null;

  const submitArmedShare = async (messageToSend: string): Promise<'shared' | 'failed' | null> => {
    if (isResubMode && resubNotification && currentStream?.user_login) {
      setIsResubMode(false);
      try {
        const success = await invoke<boolean>('use_resub_token', {
          channelLogin: currentStream.user_login,
          message: messageToSend || null,
          includeStreak: includeStreak,
          tokenId: resubNotification.id,
        });
        if (success) {
          setResubFeedback('shared');
          setTimeout(() => {
            closeOffer(resubOffer(resubNotification));
            setResubNotification(null);
            setResubFeedback(null);
          }, SHARE_SHOWN_MS);
          return 'shared';
        }
        setResubFeedback('failed');
        return 'failed';
      } catch (err) {
        Logger.warn('[ChatWidget] Resub share did not go through:', err);
        setResubFeedback('failed');
        return 'failed';
      }
    }

    if (isWatchStreakMode && watchStreak && currentStream?.user_id) {
      const streakChannelId = currentStream.user_id;
      setIsWatchStreakMode(false);
      const refreshAfterFailure = async () => {
        const fresh = await invoke<WatchStreakMilestone | null>('get_watch_streak', {
          channelId: streakChannelId,
        }).catch(() => watchStreak);
        if (!fresh) {
          setWatchStreak(null);
          setStreakFeedback(null);
        } else {
          setWatchStreak(fresh);
          setStreakFeedback('failed');
        }
      };
      try {
        const success = await invoke<boolean>('share_watch_streak', {
          channelId: streakChannelId,
          milestoneId: watchStreak.milestone_id,
          message: messageToSend || null,
        });
        if (success) {
          setStreakFeedback('shared');
          setTimeout(() => {
            closeOffer(streakOffer(watchStreak));
            setWatchStreak(null);
            setStreakFeedback(null);
          }, SHARE_SHOWN_MS);
          return 'shared';
        }
        await refreshAfterFailure();
        return 'failed';
      } catch (err) {
        Logger.warn('[ChatWidget] Watch streak share did not go through:', err);
        await refreshAfterFailure();
        return 'failed';
      }
    }

    return null;
  };

  const handleSendMessage = async (opts?: { keepInput?: boolean }) => {
    if (composerRestriction || (pacedLine && twitchWait > 0)) return;
    // Keep the guess in place until Twitch answers in a paced room. Another
    // Enter while that request is in flight must not send the next guess.
    const pendingKey = pacedLine && slowRoom && slowAccount && (slowSeconds > 0 || replySource || (secondarySender && roomState?.slow))
      ? `${slowRoom}:${slowAccount}` : null;
    if (pendingKey && pendingSlowSends.current.has(pendingKey)) return;
    // A chat line that went out to this room starts its slow-mode wait. A
    // command, a failed send or a reply sent to another platform's room
    // leaves the wait alone.
    const sendStartedAt = Date.now();
    const sendChannel = panelChannelKey;
    const noteChatLineSent = () => {
      if (!isTwitch) setLastSent({ channel: sendChannel, at: sendStartedAt });
    };
    // Twitch sends need the Twitch account; a provider send needs only that
    // platform's own connection, so a Kick/YouTube user with no Twitch login
    // can still talk.
    const senderReady = isTwitch ? !!currentUser : canSendHere;
    // Signed in, with the profile still on its way (a session kept through a
    // network failure at launch): the draft stays and the toast says why,
    // as the phone's composer does. Never a silent drop.
    if (isTwitch && !currentUser && messageInput.trim() && isConnected) {
      useAppStore.getState().addToast(
        useAppStore.getState().isAuthenticated
          ? t('chat-toast-profile-loading')
          : t('chat-toast-signin-send'),
        useAppStore.getState().isAuthenticated ? 'warning' : 'info',
      );
      return;
    }
    if ((messageInput.trim() || isWatchStreakMode || isResubMode) && isConnected && senderReady) {
      setRefusedNote(null);
      const inputSettings = useAppStore.getState().settings.chat_input;
      const keepInput = !!opts?.keepInput;
      let messageToSend = messageInput;

      // Bypass duplicate: a repeat of the last line sent here goes out varied
      // or plain, whichever differs from that line (varyRepeat). Skipped for
      // slash commands (which Twitch doesn't dedupe) and resub/streak modes
      // (different code path entirely).
      const channelKey = sendChannel || '_';
      if (
        isTwitch &&
        inputSettings?.bypass_duplicate &&
        !messageToSend.startsWith('/') &&
        !isResubMode &&
        !isWatchStreakMode
      ) {
        messageToSend = varyRepeat(messageToSend, lastSentRef.current.get(channelKey));
      }
      // What actually went out, so the next repeat flips the other way.
      if (!pendingKey) lastSentRef.current.set(channelKey, messageToSend.trimEnd());

      const trimmedForHistory = messageInput.trim();
      if (trimmedForHistory) {
        const hist = sentHistoryRef.current;
        if (hist[hist.length - 1] !== messageInput) {
          hist.push(messageInput);
          if (hist.length > MAX_SENT_HISTORY) hist.shift();
        }
      }
      setHistoryIndex(-1);

      const replyParentMsgId = replyingTo?.messageId;
      const replyTarget = replyParentMsgId ? replyingTo?.source : undefined;
      const replyTargetUser = replyingTo?.username ?? '';
      // What a send that did not go out puts back: the typed text (not the
      // duplicate-bypass variant) and the reply it was answering.
      const typedText = messageInput;
      const replySnapshot = replyingTo;
      const submittedEdit = draftEdits.current;
      let refused = false;
      const clearHeldDraft = () => {
        if (!pendingKey || refused) return;
        lastSentRef.current.set(channelKey, messageToSend.trimEnd());
        if (keepInput) return;
        if (draftKeyRef.current !== sendChannel || !inputRef.current) {
          if (sendChannel && chatDrafts.get(sendChannel) === typedText) chatDrafts.delete(sendChannel);
        } else if (draftEdits.current === submittedEdit && inputRef.current.value === typedText) {
          setMessageInput('');
          setComposerCaret(0);
          setReplyingTo(current => current === replySnapshot ? null : current);
        }
      };
      const keepUnsent = (): boolean => {
        refused = true;
        const box = messageInputRef.current;
        const boxHoldsIt = !box.trim() || box === typedText;
        if (pendingKey || keepInput) return boxHoldsIt;
        if (draftKeyRef.current !== sendChannel || !inputRef.current) {
          if (!sendChannel || chatDrafts.has(sendChannel)) return false;
          parkDraft(sendChannel, typedText);
          return true;
        }
        if (draftEdits.current !== submittedEdit) return false;
        setMessageInput(current => current || typedText);
        if (replySnapshot) setReplyingTo(replySnapshot);
        return boxHoldsIt;
      };
      if (!keepInput && !pendingKey) {
        setSendLaunchTick((n) => n + 1);
        setMessageInput('');
        setComposerCaret(0);
        setShowEmotePicker(false);
        setReplyingTo(null);
        if (inputRef.current) {
          inputRef.current.style.height = '34px';
        }
      } else if (!keepInput) {
        setSendLaunchTick((n) => n + 1);
        setShowEmotePicker(false);
      }
      inputRef.current?.focus({ preventScroll: true });

      const shareOutcome = await submitArmedShare(messageToSend);
      if (shareOutcome) {
        if (shareOutcome === 'failed') setMessageInput(messageToSend);
        return;
      }

      if (pendingKey) pendingSlowSends.current.add(pendingKey);
      try {
        // Plain-text user commands (require_slash: false) run in Rust like the
        // slash ones; an expansion that starts with "/" runs as that command.
        // Only asked when one is saved, so ordinary chat makes no extra call.
        if (!messageToSend.startsWith('/')) {
          const own = useAppStore.getState().settings.chat_commands?.user_commands;
          const room = isTwitch ? currentStream?.user_login || '' : providerKey ?? '';
          if (room && own?.some((c) => c.enabled && c.require_slash === false)) {
            const user = currentUser;
            const send =
              isTwitch && user
                ? (msg: string) =>
                    sendMessage(msg, {
                      username: user.login || user.username,
                      displayName: user.display_name || user.username,
                      userId: user.user_id,
                      color: undefined,
                      badges: '',
                    })
                : (msg: string) => sendMessage(msg);
            if (await handleSlashCommand(messageToSend, isTwitch ? currentStream?.user_id || '' : '', room, send, 0, paneSource, keepUnsent)) {
              clearHeldDraft();
              return;
            }
          }
        }

        // Provider slash commands never reach the Twitch handler below: every
        // command in it is Helix/GQL or raw IRC, so a Kick/YouTube channel id
        // would be sent to Twitch's API for a completely unrelated channel.
        if (messageToSend.startsWith('/') && !isTwitch) {
          await handleProviderSlashCommand(messageToSend);
          return;
        }

        if (messageToSend.startsWith('/')) {
          // The profile can still be on its way (a session kept through a
          // network failure at launch): the line then goes without one.
          const user = currentUser;
          const handled = await handleSlashCommand(
            messageToSend,
            currentStream?.user_id || '',
            currentStream?.user_login || '',
            (msg) =>
              user
                ? sendMessage(msg, {
                    username: user.login || user.username,
                    displayName: user.display_name || user.username,
                    userId: user.user_id,
                    color: undefined,
                    badges: '',
                  })
                : sendMessage(msg),
            0,
            paneSource,
            keepUnsent,
          );

          if (handled) {
            clearHeldDraft();
            return;
          }

          // /me is a chat line: it takes the normal send, whose own row Rust
          // builds as an action. IRC never echoes your own line, so without
          // that row it never showed.
          if (messageToSend.startsWith('/me ') && currentUser) {
            const sent = await sendMessage(messageToSend, {
              username: currentUser.login || currentUser.username,
              displayName: currentUser.display_name || currentUser.username,
              userId: currentUser.user_id,
              color: undefined,
              badges: ''
            });
            if (sent === false) {
              keepUnsent();
              useAppStore.getState().addToast(translate('chat-widget-not-sent-disconnected'), 'error');
              return;
            }
            noteChatLineSent();
            clearHeldDraft();
            return;
          }

          // Other unhandled slash commands (like /mods, /vips) get sent directly
          // through IRC without optimistic rendering. Twitch IRC responds with
          // a NOTICE message which the frontend already handles inline.
          await invoke('send_chat_message', {
            message: messageToSend,
            replyParentMsgId: null,
          });
          return;
        }

        // Badges come from the IRC USERSTATE cached inside useTwitchChat
        // (populated on channel JOIN).
        // If a linked secondary account is selected in the picker, send as it.
        const senderAccount = secondarySender
          ? { userId: secondarySender.user_id, login: secondarySender.login, displayName: secondarySender.display_name }
          : undefined;

        if (replyTarget) {
          // Replying to a row from one of the streamer's other platforms. It
          // goes back THERE — the parent message id means nothing on the
          // channel being watched, and the person being answered is reading a
          // different room. Routed through the shared per-provider sender, the
          // same one the MultiChat composer uses.
          await sendToSource(replyTarget, messageToSend, {
            parentId: replyParentMsgId!,
            parentUser: replyTargetUser,
          });
        } else {
          const sent = await sendMessage(messageToSend, currentUser ? {
            username: currentUser.login || currentUser.username,
            displayName: currentUser.display_name || currentUser.username,
            userId: currentUser.user_id,
            color: undefined,
            badges: ''
          } : undefined, replyParentMsgId, senderAccount);
          // Nothing went out (the room dropped between the key press and the
          // send): the text and its reply come back and the slow-mode wait
          // does not start.
          if (sent === false) {
            keepUnsent();
            return;
          }
          noteChatLineSent();
        }
        clearHeldDraft();
      } catch (err) {
        // Twitch refused the line: it is already back in this box or on its
        // Not sent row, with why.
        if (err instanceof OwnLineRefusedError) return;
        const restored = keepUnsent();
        if (err instanceof TwitchSlowModeError) return;
        if (err instanceof SourceSendRefused) sourceRefusedNote(err, restored ? undefined : typedText);
        Logger.error('Failed to send message:', err);
        // A provider refusal carries the platform's own reason (timeout, slow
        // mode, banned word); showing it beats a generic retry prompt.
        const reason =
          !isTwitch && err instanceof Error && err.message
            ? err.message
            : translate('chat-widget-send-failed');
        useAppStore.getState().addToast(reason, 'error');
      } finally {
        if (pendingKey) pendingSlowSends.current.delete(pendingKey);
      }
    }
  };

  const handleShiftClickMoment = async (moment: MomentEmote) => {
    const rawName = moment.name.trim();
    if (!rawName || provider === 'tiktok') return;
    if (twitchSignInOwed || momentRestriction || momentHardBlocked || !isConnected) return;
    if (isTwitch && !currentUser && useAppStore.getState().isAuthenticated) {
      useAppStore.getState().addToast(t('chat-toast-profile-loading'), 'warning');
      return;
    }
    if (!(isTwitch ? !!currentUser : canSendHere)) return;

    const momentRoom = twitchRoom;
    const momentAccount = secondarySender?.user_id ?? currentUser?.user_id;
    if (isTwitch) {
      const deadline = slowModeDeadline(useChatSlowModeStore.getState().deadlines, momentRoom, momentAccount);
      const waitSec = Math.ceil((deadline - Date.now()) / 1000);
      if (waitSec > 0) {
        useAppStore.getState().addToast(translate('chat-widget-slow-mode-wait', { seconds: waitSec }), 'info');
        return;
      }
    } else if (providerWait > 0) {
      useAppStore.getState().addToast(translate('chat-widget-slow-mode-wait', { seconds: providerWait }), 'info');
      return;
    }

    const pendingKey =
      momentRoom && momentAccount && (slowSeconds > 0 || (secondarySender && roomState?.slow))
        ? `${momentRoom}:${momentAccount}`
        : null;
    if (pendingKey && pendingSlowSends.current.has(pendingKey)) return;

    const providerPendingKey = !isTwitch && panelChannelKey ? panelChannelKey : null;
    if (providerPendingKey && pendingMomentProviderSends.current.has(providerPendingKey)) return;

    const inputSettings = useAppStore.getState().settings.chat_input;
    const sendStartedAt = Date.now();
    const sendChannel = panelChannelKey;
    const channelKey = sendChannel || '_';
    let messageToSend = rawName;
    if (isTwitch && inputSettings?.bypass_duplicate && !rawName.startsWith('/')) {
      messageToSend = varyRepeat(rawName, lastSentRef.current.get(channelKey));
    }
    if (!pendingKey) lastSentRef.current.set(channelKey, messageToSend.trimEnd());

    const senderAccount = secondarySender
      ? { userId: secondarySender.user_id, login: secondarySender.login, displayName: secondarySender.display_name }
      : undefined;

    if (pendingKey) pendingSlowSends.current.add(pendingKey);
    if (providerPendingKey) pendingMomentProviderSends.current.add(providerPendingKey);
    try {
      const sent = await sendMessage(
        messageToSend,
        currentUser
          ? {
              username: currentUser.login || currentUser.username,
              displayName: currentUser.display_name || currentUser.username,
              userId: currentUser.user_id,
              color: undefined,
              badges: '',
            }
          : undefined,
        undefined,
        senderAccount,
        { restoreToComposer: false },
      );
      if (sent === false) {
        useAppStore.getState().addToast(translate('chat-widget-not-sent-disconnected'), 'error');
        return;
      }
      if (!isTwitch) setLastSent({ channel: sendChannel, at: sendStartedAt });
      if (pendingKey) lastSentRef.current.set(channelKey, messageToSend.trimEnd());
    } catch (err) {
      if (err instanceof OwnLineRefusedError || err instanceof TwitchSlowModeError) return;
      Logger.error('Failed to send trending emote:', err);
      useAppStore
        .getState()
        .addToast(
          !isTwitch && err instanceof Error && err.message
            ? err.message
            : translate('chat-widget-send-failed'),
          'error',
        );
    } finally {
      if (pendingKey) pendingSlowSends.current.delete(pendingKey);
      if (providerPendingKey) pendingMomentProviderSends.current.delete(providerPendingKey);
    }
  };

  /** Give up the reply being written: the reply and its typed text both go,
   *  from Escape in the box or the reply card's X (SN-264). */
  const cancelReply = () => {
    setReplyingTo(null);
    setMessageInput('');
    inputRef.current?.focus({ preventScroll: true });
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    // An IME composing owns every key until it commits: Enter confirms the
    // candidate (it must not send or pick a suggestion), arrows walk candidates.
    if (isImeComposing(e)) return;
    if (emoteList) {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeEmoteList();
        return;
      }
      if (emoteList.rows.length > 0) {
        const move = (delta: number) =>
          setEmoteList((prev) =>
            prev
              ? { ...prev, selected: wrapIndex(prev.selected, delta, prev.rows.length), navigated: true }
              : prev,
          );
        // Arrows (and Shift+Tab) walk the list; Tab inserts the highlighted row
        // immediately (SN-764: single Tab to complete, matching @ and / menus).
        // Enter inserts for explicit : / Tab lists or after arrowing in type-suggest.
        const plain = !e.ctrlKey && !e.altKey && !e.metaKey;
        if (e.key === 'ArrowUp' || (e.key === 'Tab' && e.shiftKey && plain)) {
          e.preventDefault();
          move(-1);
          return;
        }
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          move(1);
          return;
        }
        if (e.key === 'Tab' && !e.shiftKey && plain) {
          e.preventDefault();
          insertEmoteFromList(emoteList.rows[emoteList.selected] ?? emoteList.rows[0]);
          return;
        }
        if (
          e.key === 'Enter' &&
          !e.shiftKey &&
          plain &&
          (emoteList.source !== 'type' || emoteList.navigated)
        ) {
          e.preventDefault();
          insertEmoteFromList(emoteList.rows[emoteList.selected] ?? emoteList.rows[0]);
          return;
        }
      }
    }

    if (showMentionAutocomplete) {
      const commandArg = mentionStartPosition !== null && messageInput.charAt(mentionStartPosition) === ' ';
      const matchingUsers = mentionMatchesIn(mentionRoom, mentionQuery, commandArg);

      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setMentionSelectedIndex(prev => 
          prev > 0 ? prev - 1 : matchingUsers.length - 1
        );
        return;
      }
      
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setMentionSelectedIndex(prev => 
          prev < matchingUsers.length - 1 ? prev + 1 : 0
        );
        return;
      }
      
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        const selectedUser = matchingUsers[mentionSelectedIndex];
        if (selectedUser) {
          insertMention(selectedUser);
        }
        return;
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        setShowMentionAutocomplete(false);
        return;
      }

      if (e.key === 'Tab') {
        e.preventDefault();
        const selectedUser = matchingUsers[mentionSelectedIndex];
        if (selectedUser) {
          insertMention(selectedUser);
        }
        return;
      }
    }
    
    if (showCommandAutocomplete) {
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setCommandSelectedIndex(prev => 
          prev > 0 ? prev - 1 : matchingCommands.length - 1
        );
        return;
      }
      
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setCommandSelectedIndex(prev => 
          prev < matchingCommands.length - 1 ? prev + 1 : 0
        );
        return;
      }
      
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        const selectedCmd = matchingCommands[commandSelectedIndex];
        if (selectedCmd) {
          insertCommand(selectedCmd);
        }
        return;
      }
      
      if (e.key === 'Escape') {
        e.preventDefault();
        setShowCommandAutocomplete(false);
        return;
      }
      
      if (e.key === 'Tab') {
        e.preventDefault();
        const selectedCmd = matchingCommands[commandSelectedIndex];
        if (selectedCmd) {
          insertCommand(selectedCmd);
        }
        return;
      }
    }
    
    if (e.key === 'Escape' && showEmotePicker) {
      e.preventDefault();
      e.stopPropagation();
      closeEmotePicker();
      return;
    }

    // Escape gives up a reply (an open menu above took its own Escape first),
    // the same as the reply's X: the reply and what was typed for it go (SN-264).
    if (e.key === 'Escape' && replyingTo) {
      e.preventDefault();
      e.stopPropagation();
      cancelReply();
      return;
    }

    // Arrow-key recall of previously-sent messages (Chatterino-style). Active
    // only when neither autocomplete dropdown is open (those return above for
    // arrows). ArrowUp walks back through history when the caret is on the first
    // line; ArrowDown walks forward and finally restores the in-progress draft.
    if (!showMentionAutocomplete && !showCommandAutocomplete && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      const ta = inputRef.current;
      const history = sentHistoryRef.current;
      if (ta && history.length > 0) {
        const noSelection = ta.selectionStart === ta.selectionEnd;
        const onFirstLine = ta.value.slice(0, ta.selectionStart).indexOf('\n') === -1;
        const onLastLine = ta.value.slice(ta.selectionStart).indexOf('\n') === -1;

        const applyRecalled = (text: string) => {
          setMessageInput(text);
          // Caret to the end after React commits the new value.
          requestAnimationFrame(() => {
            const el = inputRef.current;
            if (el) {
              const end = el.value.length;
              el.setSelectionRange(end, end);
            }
          });
        };

        // Over typed text, ArrowUp first does what it does in any text box (the
        // caret goes to the start); recall begins from an empty box, from the
        // very start of the text, or once already walking the history.
        const mayRecall = historyIndex !== -1 || !messageInput.trim() || ta.selectionStart === 0;
        if (e.key === 'ArrowUp' && noSelection && onFirstLine && mayRecall) {
          e.preventDefault();
          if (historyIndex === -1) historyDraftRef.current = messageInput;
          const nextIndex = Math.min(historyIndex + 1, history.length - 1);
          setHistoryIndex(nextIndex);
          applyRecalled(history[history.length - 1 - nextIndex]);
          return;
        }

        if (e.key === 'ArrowDown' && noSelection && onLastLine && historyIndex !== -1) {
          e.preventDefault();
          const nextIndex = historyIndex - 1;
          if (nextIndex < 0) {
            setHistoryIndex(-1);
            applyRecalled(historyDraftRef.current);
          } else {
            setHistoryIndex(nextIndex);
            applyRecalled(history[history.length - 1 - nextIndex]);
          }
          return;
        }
      }
    }

    // Emote tab completion (only when no other autocomplete is active). Ctrl,
    // Alt and Meta+Tab are never ours (MultiChat's Ctrl+Tab switches channels).
    // Tab is EITHER the inline carousel OR the emote list, by setting, never
    // both: mixing them made a second Tab after a carousel insert (which ends
    // in a space) open the list.
    if (e.key === 'Tab' && !e.ctrlKey && !e.altKey && !e.metaKey) {
      if ((settings.chat_input?.emote_tab_style ?? 'carousel') === 'list') {
        const ta = inputRef.current;
        const tabOn = settings.chat_input?.emote_tab_complete_enabled ?? true;
        // Shift+Tab is left alone so keyboard focus can still leave the field.
        if (tabOn && !livePickerActive && ta && !e.shiftKey && ta.selectionStart === ta.selectionEnd) {
          // Only the word being typed, up to the caret, becomes the search;
          // nothing before it. An empty spot opens the whole list.
          const { start, text: typed } = wordBeforeCaret(ta.value, ta.selectionStart);
          e.preventDefault();
          setEmoteTabState(null);
          openEmoteList('tab', start, typed);
          return;
        }
      } else {
        const used = handleEmoteTabPress(e.shiftKey);
        if (used) {
          e.preventDefault();
          return;
        }
      }
    }

    // Any other key beyond Tab/Shift drops the tab-cycle state. We can't gate
    // this inside handleInputChange because non-printing keys (arrows, Home)
    // also move the cursor away from the expected position.
    if (
      e.key !== 'Tab' &&
      e.key !== 'Shift' &&
      e.key !== 'Control' &&
      e.key !== 'Alt' &&
      e.key !== 'Meta'
    ) {
      if (emoteTabState) setEmoteTabState(null);
      tabLookupRef.current = null;
    }

    // Normal Enter to send message. Ctrl+Enter is "Quick Send" — sends but
    // keeps the message in the input box for rapid-fire re-send. Shift+Enter
    // still inserts a newline (textarea default behavior).
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      const quickSendEnabled = useAppStore.getState().settings.chat_input?.quick_send ?? false;
      const keepInput = quickSendEnabled && (e.ctrlKey || e.metaKey);
      if (emoteList) closeEmoteList();
      handleSendMessage({ keepInput });
    }
  };

  const matchChatFontSize = !IS_MOBILE && (settings.chat_input?.match_chat_font_size ?? false);
  const composerFontSizePx = matchChatFontSize
    ? Math.max(11, Math.min(28, effectiveChat.chatDesign?.font_size ?? 14))
    : undefined;
  const showComposerEmotePreview = !IS_MOBILE && (settings.chat_input?.show_emote_preview ?? true);
  const rawComposerEmotes = useMemo(
    () => (showComposerEmotePreview ? extractComposerEmotes(messageInput, emotes) : []),
    [showComposerEmotePreview, messageInput, emotes],
  );
  // Wait briefly when the last word is still unfinished (no trailing space) so
  // typing normal English words like "Do you" does not flash a short emote like
  // "yo" mid-word and bounce the composer height (SN-904).
  const [settledComposerEmotes, setSettledComposerEmotes] = useState(rawComposerEmotes);
  useEffect(() => {
    // Apply clears, removals, or completed words (trailing whitespace) right
    // away; only debounce additions mid-word so typing "Do you" through "Do yo"
    // never flashes a short emote and bounces the composer (SN-904).
    if (
      rawComposerEmotes.length === 0 ||
      rawComposerEmotes.length < settledComposerEmotes.length ||
      /\s$/.test(messageInput)
    ) {
      setSettledComposerEmotes(rawComposerEmotes);
      return;
    }
    const timer = window.setTimeout(() => setSettledComposerEmotes(rawComposerEmotes), 220);
    return () => window.clearTimeout(timer);
  }, [rawComposerEmotes, settledComposerEmotes.length, messageInput]);
  const composerEmotes = showComposerEmotePreview ? settledComposerEmotes : [];

  const showLengthCounter = composerLengthCounterShows(composerLength);
  const composerVertical = composerVerticalPadding(composerFontSizePx ?? 14, true, showLengthCounter);

  useEffect(() => {
    const textarea = inputRef.current;
    if (!textarea) return;

    textarea.style.overflow = 'hidden';
    textarea.style.height = 'auto';
    const placeholder = textarea.value ? '' : textarea.placeholder;
    if (placeholder) textarea.placeholder = '';
    const fontPx = composerFontSizePx ?? 14;
    const maxHeight = Math.max(120, fontPx * 6);
    const newHeight = Math.min(textarea.scrollHeight, maxHeight);
    if (placeholder) textarea.placeholder = placeholder;
    textarea.style.height = `${newHeight}px`;
    textarea.style.overflow = newHeight >= maxHeight ? 'auto' : 'hidden';
  }, [messageInput, composerFontSizePx]);

  // The composer's insert-at-caret, for uploads that finish after a render.
  const insertTextRef = useRef<(text: string) => void>(() => {});
  // Paste an image -> Rust uploads it to the chosen host -> the link goes in
  // at the caret. Only while paste upload is on; otherwise paste is untouched.
  const handlePaste = useCallback((e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    // A huge paste (a log, a whole page) is cut to what the box keeps: every
    // keystroke after it re-measured, re-checked spelling and re-drew the
    // overlays over the whole text, and no chat takes a line that long.
    const pasted = e.clipboardData?.getData('text/plain') ?? '';
    if (pasted) {
      const ta = e.currentTarget;
      const before = ta.value.slice(0, ta.selectionStart);
      const after = ta.value.slice(ta.selectionEnd);
      const room = Math.max(0, MAX_COMPOSER_CODE_POINTS - Array.from(before + after).length);
      const chars = Array.from(pasted);
      if (chars.length > room) {
        e.preventDefault();
        const kept = chars.slice(0, room).join('');
        setMessageInput(before + kept + after);
        const caret = before.length + kept.length;
        requestAnimationFrame(() => inputRef.current?.setSelectionRange(caret, caret));
        useAppStore
          .getState()
          .addToast(
            translate('chat-widget-paste-cut', { count: MAX_COMPOSER_CODE_POINTS, shown: formatNow().number(MAX_COMPOSER_CODE_POINTS) }),
            'info',
          );
        return;
      }
    }
    if (!useAppStore.getState().settings.chat_input?.image_uploader?.enabled) return;
    const file = Array.from(e.clipboardData?.files ?? []).find((f) => f.type.startsWith('image/'));
    if (!file) return;
    e.preventDefault();
    void uploadIntoBox({ file }, insertTextRef);
  }, []);

  // Drop a picture on this chat: it uploads and the link goes in the box.
  // Windows that keep Tauri's native drop handler (the main one) report drops
  // with file paths; the rest deliver HTML5 drops (the handlers on the root).
  // Several chats can share a window, so each takes only drops on itself, and
  // firstDropOf drops the second copy where a window delivers both.
  const [dropOver, setDropOver] = useState(false);
  const dragHasImageRef = useRef(false);
  useEffect(() => {
    if (IS_MOBILE || !chatContainerEl) return;
    let off: (() => void) | undefined;
    let alive = true;
    const inside = (pos: { x: number; y: number }) => {
      const r = chatContainerEl.getBoundingClientRect();
      const x = pos.x / window.devicePixelRatio;
      const y = pos.y / window.devicePixelRatio;
      return r.width > 0 && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
    };
    void getCurrentWebview()
      .onDragDropEvent(({ payload: p }) => {
        if (!imagesTabOn()) return;
        if (p.type === 'enter') dragHasImageRef.current = p.paths.some(isDroppableImagePath);
        if (p.type === 'enter' || p.type === 'over') setDropOver(dragHasImageRef.current && inside(p.position));
        else if (p.type === 'leave') setDropOver(false);
        else if (p.type === 'drop') {
          setDropOver(false);
          const path = p.paths.find(isDroppableImagePath);
          if (path && inside(p.position) && firstDropOf(path)) void uploadIntoBox({ path }, insertTextRef);
        }
      })
      .then(
        (u) => {
          if (alive) off = u;
          else u();
        },
        () => {},
      );
    return () => {
      alive = false;
      off?.();
    };
  }, [chatContainerEl]);
  const onImageDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    if (IS_MOBILE || !imagesTabOn()) return;
    if (Array.from(e.dataTransfer.items).some((i) => i.kind === 'file' && i.type.startsWith('image/'))) {
      e.preventDefault();
      setDropOver(true);
    }
  };
  const onImageDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDropOver(false);
  };
  const onImageDrop = (e: React.DragEvent<HTMLDivElement>) => {
    setDropOver(false);
    if (IS_MOBILE || !imagesTabOn()) return;
    const file = Array.from(e.dataTransfer.files).find((x) => x.type.startsWith('image/') || isDroppableImagePath(x.name));
    if (!file) return;
    e.preventDefault();
    if (firstDropOf(file.name)) void uploadIntoBox({ file }, insertTextRef);
  };

  const dismissLiveQuery = useCallback(() => setDismissedLiveText(messageInputRef.current), [setDismissedLiveText]);
  const ownsChannel = !!isBroadcaster;
  const managesChannel = manages === 'yes';
  const commandAccess = useMemo<CommandAccess>(
    () => ({
      isTwitch,
      isSevenTvEditor,
      isModerator,
      isBroadcaster: ownsChannel,
      managesChannel,
      userCommands: settings.chat_commands?.user_commands,
    }),
    [isTwitch, isSevenTvEditor, isModerator, ownsChannel, managesChannel, settings.chat_commands?.user_commands],
  );
  const openCommandListRef = useRef({ text: '', open: false });
  useLayoutEffect(() => {
    openCommandListRef.current = { text: messageInput, open: showCommandAutocomplete };
  });
  useEffect(() => {
    const { text, open } = openCommandListRef.current;
    if (!open || flowReplaceFromRef.current !== null) return;
    if (!text.startsWith('/') || text.includes(' ')) return;
    const matches = commandMatchesFor(commandAccess, text.slice(1).toLowerCase());
    setMatchingCommands(matches);
    setShowCommandAutocomplete(matches.length > 0);
    setCommandSelectedIndex((index) => Math.min(index, Math.max(0, matches.length - 1)));
  }, [commandAccess]);

  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLTextAreaElement>) => {
    draftEdits.current++;
    const value = e.target.value;
    // `??`, not `||`: a caret at 0 is a real position, not "no caret".
    const cursorPos = e.target.selectionStart ?? value.length;

    // User typed/edited the input (controlled setMessageInput from Tab doesn't
    // fire this event), so any Tab-cycle in progress no longer matches.
    if (emoteTabState) setEmoteTabState(null);
    // A manual edit ends arrow-key history navigation; next ArrowUp restarts
    // from the newest entry (React no-ops when already -1).
    setHistoryIndex(-1);

    setMessageInput(value);
    setComposerCaret(cursorPos);

    // Emote list: follow the word it was opened on, open on a colon, or
    // (when enabled on desktop) suggest emotes while typing plain words (SN-764).
    const caret = e.target.selectionStart ?? value.length;
    if (livePickerActive) {
      if (emoteList) closeEmoteList();
    } else if (emoteList?.source === 'tab') {
      const typed = value.slice(emoteList.anchor, caret);
      if (caret < emoteList.anchor || /\s/.test(typed)) closeEmoteList();
      else openEmoteList('tab', emoteList.anchor, typed);
    } else {
      const colonOn = settings.chat_input?.emote_colon_search_enabled ?? true;
      const trigger = colonOn ? emoteSearchTrigger(value, caret) : null;
      if (trigger) {
        openEmoteList('colon', trigger.anchor, trigger.query);
      } else if (!IS_MOBILE && (settings.chat_input?.emote_suggest_on_type ?? false) && !value.startsWith('/')) {
        const { start, text: typed } = wordBeforeCaret(value, caret);
        if (typed.length >= 3 && /^[\p{L}\p{N}_]+$/u.test(typed)) {
          openEmoteList('type', start, typed);
        } else if (emoteList) {
          closeEmoteList();
        }
      } else if (emoteList) {
        closeEmoteList();
      }
    }

    const isCommand = value.startsWith('/');
    if (isCommand) {
      const firstSpaceIndex = value.indexOf(' ');
      
      if (firstSpaceIndex === -1 && value.length > 0) {
        const query = value.slice(1).toLowerCase();
        
        const matches = commandMatchesFor(commandAccess, query);
        setMatchingCommands(matches);
        flowReplaceFromRef.current = null; // completing a command name, not a /remind arg
        setShowCommandAutocomplete(matches.length > 0);
        setCommandSelectedIndex(0);

        setShowMentionAutocomplete(false);
        return;
      } else {
        const cmdName = value.substring(1, firstSpaceIndex).toLowerCase();

        // Guided /remind flow: keep the command popup open and walk the user
        // through each step (subcommand → when → message, or which reminder to
        // manage). Each accepted step stays in the input and the next appears.
        if (cmdName === 'remind') {
          const flow = getRemindFlowSuggestions(value, settings.reminders?.reminders ?? [], t);
          if (flow && flow.suggestions.length > 0) {
            setMatchingCommands(flow.suggestions);
            flowReplaceFromRef.current = flow.replaceFrom;
            setShowCommandAutocomplete(true);
            setCommandSelectedIndex(0);
            setShowMentionAutocomplete(false);
            return;
          }
          // No suggestions for this step (e.g. typing the message body): drop the
          // popup and let the normal mention/emote autocomplete run below.
          setShowCommandAutocomplete(false);
          flowReplaceFromRef.current = null;
        } else {
          // Other commands: hide the command popup.
          setShowCommandAutocomplete(false);
          flowReplaceFromRef.current = null;
        }

        const cmdDef = COMMAND_DEFINITIONS.find(c => c.name.toLowerCase() === cmdName);

        if (cmdDef && (cmdDef.usage.includes('<username>') || cmdDef.usage.includes('[username]'))) {
          const afterCommand = value.substring(firstSpaceIndex + 1);
          const secondSpaceIndex = afterCommand.indexOf(' ');
          
          if (secondSpaceIndex === -1 && cursorPos > firstSpaceIndex) {
            const query = afterCommand;
            setMentionQuery(query);
            setMentionStartPosition(firstSpaceIndex);
            setMentionSelectedIndex(0);

            const matches = mentionMatchesIn(mentionRoom, query, true);
            setShowMentionAutocomplete(matches.length > 0);
            return;
          }
        }
      }
    } else {
      setShowCommandAutocomplete(false);
    }

    const textBeforeCursor = value.slice(0, cursorPos);
    const lastAtIndex = textBeforeCursor.lastIndexOf('@');
    
    if (lastAtIndex !== -1) {
      const textAfterAt = textBeforeCursor.slice(lastAtIndex + 1);
      const hasSpace = textAfterAt.includes(' ');
      
      const charBeforeAt = lastAtIndex > 0 ? textBeforeCursor[lastAtIndex - 1] : ' ';
      const isValidStart = /\s/.test(charBeforeAt) || lastAtIndex === 0;
      
      if (!hasSpace && isValidStart) {
        const query = textAfterAt;
        setMentionQuery(query);
        setMentionStartPosition(lastAtIndex);
        setMentionSelectedIndex(0);

        const matches = mentionMatchesIn(mentionRoom, query, false);
        setShowMentionAutocomplete(matches.length > 0);
        return;
      }
    }

    setShowMentionAutocomplete(false);
    setMentionQuery('');
    setMentionStartPosition(null);
  }, [mentionRoom, commandAccess, livePickerActive, settings.reminders?.reminders, settings.chat_input?.emote_colon_search_enabled, settings.chat_input?.emote_suggest_on_type, emoteTabState, emoteList, openEmoteList, closeEmoteList, t]);

  // The blur's delayed popup hides, cancelled when the box is focused again.
  const blurHideTimersRef = useRef<number[]>([]);
  const clearBlurHides = () => {
    for (const t of blurHideTimersRef.current) window.clearTimeout(t);
    blurHideTimersRef.current = [];
  };
  useEffect(() => () => {
    for (const t of blurHideTimersRef.current) window.clearTimeout(t);
  }, []);

  // The caret moved without an edit (arrow keys, a click): a popup opened for
  // the word it was on closes once the caret leaves that word, so Enter or Tab
  // never completes a name into the wrong spot.
  const handleInputSelect = (e: React.SyntheticEvent<HTMLTextAreaElement>) => {
    const ta = e.currentTarget;
    const caret = ta.selectionStart ?? ta.value.length;
    setComposerCaret(caret);
    if (showMentionAutocomplete && mentionStartPosition !== null) {
      const word = ta.value.slice(mentionStartPosition + 1, caret);
      if (caret <= mentionStartPosition || ta.selectionStart !== ta.selectionEnd || /\s/.test(word)) {
        setShowMentionAutocomplete(false);
        setMentionStartPosition(null);
      }
    }
    if (showCommandAutocomplete && flowReplaceFromRef.current === null) {
      const nameEnd = ta.value.indexOf(' ');
      if (!ta.value.startsWith('/') || caret === 0 || (nameEnd !== -1 && caret > nameEnd)) {
        setShowCommandAutocomplete(false);
      }
    }
  };

  const preFillCommand = useCallback((cmdText: string) => {
    if (hideComposerRef.current && onExternalInsertTextRef.current) {
      onExternalInsertTextRef.current(cmdText, 'replace');
      return;
    }
    setMessageInput(cmdText);
    
    setShowCommandAutocomplete(false);
    
    inputRef.current?.focus({ preventScroll: true });
    setTimeout(() => {
      inputRef.current?.setSelectionRange(cmdText.length, cmdText.length);
    }, 0);
  }, []);
  useLayoutEffect(() => {
    preFillCommandRef.current = preFillCommand;
  }, [preFillCommand]);

  // Roll the input into the /remind flow's next step (or close the popup when
  // there's nothing left to suggest). Shared by the two insert paths below.
  const advanceRemindFlow = useCallback((newValue: string) => {
    const next = getRemindFlowSuggestions(newValue, useAppStore.getState().settings.reminders?.reminders ?? [], t);
    if (next && next.suggestions.length > 0) {
      setMatchingCommands(next.suggestions);
      flowReplaceFromRef.current = next.replaceFrom;
      setShowCommandAutocomplete(true);
      setCommandSelectedIndex(0);
    } else {
      setShowCommandAutocomplete(false);
      flowReplaceFromRef.current = null;
    }
  }, [t]);

  // Everything the command menu can show: every built-in plus the user's own
  // commands. Unlike the slash autocomplete it does not filter by role; the
  // menu dims and locks what this channel does not allow, so the whole
  // command set stays discoverable.
  const browsableCommands = useMemo(
    () => [
      ...COMMAND_DEFINITIONS.filter((cmd) => !cmd.requiresSevenTvEditor || (isTwitch && isSevenTvEditor)),
      ...buildUserCommandDefinitions(settings.chat_commands?.user_commands),
    ],
    [settings.chat_commands?.user_commands, isTwitch, isSevenTvEditor],
  );

  const insertCommand = useStableHandler((cmd: CommandDefinition) => {
    const replaceFrom = flowReplaceFromRef.current;

    // Guided /remind flow: replace the current token and advance to the next
    // step. A hint row has nothing to insert — keep focus and let the user type.
    if (replaceFrom !== null) {
      if (cmd.hint) {
        inputRef.current?.focus({ preventScroll: true });
        return;
      }
      const newValue = `${messageInput.slice(0, replaceFrom)}${cmd.insertText ?? cmd.name} `;
      setMessageInput(newValue);
      advanceRemindFlow(newValue);
      inputRef.current?.focus({ preventScroll: true });
      setTimeout(() => {
        inputRef.current?.setSelectionRange(newValue.length, newValue.length);
      }, 0);
      return;
    }

    // Normal path: complete a top-level command name with a trailing space.
    const newValue = `/${cmd.name} `;
    setMessageInput(newValue);

    // For /remind, step straight into its guided flow instead of closing.
    if (cmd.name.toLowerCase() === 'remind') {
      advanceRemindFlow(newValue);
    } else {
      setShowCommandAutocomplete(false);
      flowReplaceFromRef.current = null;
    }

    inputRef.current?.focus({ preventScroll: true });
    setTimeout(() => {
      inputRef.current?.setSelectionRange(newValue.length, newValue.length);
    }, 0);
  });

  const insertMention = useStableHandler((user: { username: string; displayName: string }) => {
    if (mentionStartPosition === null) return;
    
    const triggerChar = messageInput.charAt(mentionStartPosition);
    const isCommandArg = triggerChar === ' ';
    
    const beforeMention = messageInput.slice(0, mentionStartPosition);
    const afterMention = messageInput.slice(mentionStartPosition + 1 + mentionQuery.length);
    
    // Commands expect raw usernames, whereas normal mentions need the @ prefix
    const prefix = isCommandArg ? ' ' : '@';
    // A YouTube "username" is a lowercased display name that can contain spaces,
    // so mentioning one needs the display name as YouTube itself writes it.
    // Twitch and Kick logins are the canonical mention token on their platforms.
    const rawMention =
      provider === 'youtube' ? user.displayName || user.username : user.username;
    const mentionText = stripAt(rawMention);
    const newValue = `${beforeMention}${prefix}${mentionText} ${afterMention}`;
    setMessageInput(newValue);

    setShowMentionAutocomplete(false);
    setMentionQuery('');
    setMentionStartPosition(null);

    inputRef.current?.focus({ preventScroll: true });
    const newCursorPos = beforeMention.length + mentionText.length + 2;
    setTimeout(() => {
      inputRef.current?.setSelectionRange(newCursorPos, newCursorPos);
    }, 0);
  });

  // At the cursor, spaced from its neighbours. The textarea keeps its caret
  // while focus is elsewhere (the emote menu, or the popped-out one in another
  // window), so this lands where the viewer left off.
  const insertEmote = (emoteName: string, meta?: { fromExternalQuery?: boolean }) => {
    if (hideComposerRef.current && onExternalInsertTextRef.current) {
      onExternalInsertTextRef.current(emoteName, 'append');
      return;
    }
    const ta = inputRef.current;
    const value = ta?.value ?? messageInput;
    const caretPos = ta?.selectionStart ?? composerCaret;
    const liveToken = meta?.fromExternalQuery && livePickerActive
      ? extractLivePickerToken(value, caretPos)
      : null;
    let text: string;
    let caret: number;
    if (liveToken) {
      const before = value.slice(0, liveToken.start);
      const after = value.slice(liveToken.end);
      const trail = after.startsWith(' ') ? '' : ' ';
      text = `${before}${emoteName}${trail}${after}`;
      caret = before.length + emoteName.length + 1;
    } else {
      ({ text, caret } = insertAtCaret(
        value,
        ta?.selectionStart ?? value.length,
        ta?.selectionEnd ?? value.length,
        emoteName,
      ));
    }
    // Committed before the caret is placed. A pick from the popped-out menu
    // arrives as a Tauri event, not a React one, so a plain state update renders
    // in a later task, and that commit would put the caret back at the end
    // after any timer had moved it.
    flushSync(() => {
      setMessageInput(text);
      setComposerCaret(caret);
    });
    const el = inputRef.current;
    el?.focus({ preventScroll: true });
    el?.setSelectionRange(caret, caret);
  };
  useLayoutEffect(() => {
    insertTextRef.current = insertEmote;
  });
  // The emote menu popped out into its own window types into this chat box.
  const paletteChannel = useMemo<PaletteChannel | null>(() => {
    if (!currentStream?.user_login || (provider !== 'twitch' && provider !== 'kick' && provider !== 'youtube')) return null;
    return {
      login: currentStream.user_login,
      id: currentStream.user_id || null,
      name: currentStream.user_name || null,
      provider,
    };
  }, [currentStream, provider]);
  const popOutEmotes = useEmotePalette(paletteChannel, insertEmote);

  /**
   * Put matches[index] in place of the word being completed and remember the
   * cycle, so the next Tab moves on from here. `prevLen` is the length of what
   * currently sits at `originalStart` (the typed word, or the last insert).
   */
  const applyTabMatch = useCallback(
    (
      matches: EmoteTabCandidate[],
      index: number,
      originalStart: number,
      originalQuery: string,
      prevLen: number,
      value: string,
    ) => {
      const match = matches[index];
      const before = value.slice(0, originalStart);
      const after = value.slice(originalStart + prevLen);
      const addTrailingSpace = after.length === 0 || after[0] !== ' ';
      const replacement = (match.insertText ?? match.name) + (addTrailingSpace ? ' ' : '');
      const newValue = before + replacement + after;
      const newCursor = originalStart + replacement.length;

      setMessageInput(newValue);
      setEmoteTabState({
        matches,
        index,
        expectedCursor: newCursor,
        expectedValue: newValue,
        originalStart,
        originalQuery,
        currentLen: replacement.length,
      });

      setTimeout(() => {
        const ta = inputRef.current;
        if (ta) {
          ta.focus({ preventScroll: true });
          ta.setSelectionRange(newCursor, newCursor);
        }
      }, 0);
    },
    [],
  );

  /**
   * Tab: replace the word at the cursor with its best match, and on the next
   * Tab (or Shift+Tab) the next (or previous) one. Matches are ranked in Rust
   * (`match_emote_tokens`); chatter names follow them. The cycle holds while the
   * text and caret are exactly what the last Tab left; any edit or caret move
   * starts a fresh lookup.
   *
   * Returns whether the key was used. The first press of a word is claimed
   * before its matches arrive, and presses that land while it is out are
   * counted and applied together.
   */
  const handleEmoteTabPress = useStableHandler((isBackwards: boolean) => {
    if (!(settings.chat_input?.emote_tab_complete_enabled ?? true)) return false;
    const textarea = inputRef.current;
    if (!textarea) return false;
    const value = textarea.value;
    const cursor = textarea.selectionStart ?? value.length;
    if (textarea.selectionEnd !== cursor) return false;

    if (
      emoteTabState &&
      emoteTabState.expectedValue === value &&
      emoteTabState.expectedCursor === cursor &&
      emoteTabState.matches.length > 0
    ) {
      applyTabMatch(
        emoteTabState.matches,
        wrapIndex(emoteTabState.index, isBackwards ? -1 : 1, emoteTabState.matches.length),
        emoteTabState.originalStart,
        emoteTabState.originalQuery,
        emoteTabState.currentLen,
        value,
      );
      return true;
    }

    const pending = tabLookupRef.current;
    if (pending && pending.value === value && pending.cursor === cursor) {
      pending.steps += isBackwards ? -1 : 1;
      return true;
    }

    const [ws, we] = getWordRange(value, cursor);
    // An empty spot (nothing typed yet) starts the carousel on the viewer's
    // emotes: favorites, then this channel's, then the rest. Shift+Tab there is
    // left alone so keyboard focus can still leave the field backwards.
    const atGap = cursor === ws && (cursor === value.length || /\s/.test(value.charAt(cursor)));
    if (cursor === ws && (!atGap || isBackwards)) return false;
    const word = atGap ? '' : value.slice(ws, we);
    if (!atGap && !word.trim()) return false;

    const lookup = { value, cursor, steps: 0 };
    tabLookupRef.current = lookup;
    const request = atGap
      ? matchEmotes(emoteMatchTarget, '', 'search', { limit: 50 })
      : matchEmotes(emoteMatchTarget, word, 'cycle');
    void request.then((res) => {
      if (tabLookupRef.current !== lookup) return;
      tabLookupRef.current = null;
      // Applied only to the text it was asked about.
      const ta = inputRef.current;
      if (!ta || ta.value !== value || ta.selectionStart !== cursor) return;
      // A cycle answer carries the room's recent chatters after the emotes.
      const matches = rowsToTabCandidates(res.rows);
      if (matches.length === 0) return;
      applyTabMatch(matches, wrapIndex(0, lookup.steps, matches.length), ws, word, word.length, value);
    });
    return true;
  });

  const bridgeStateRef = useRef({
    armedShareKind,
    submitArmedShare,
    channelId: '',
    emoteMatchTarget,
    isModerator,
  });
  useLayoutEffect(() => {
    bridgeStateRef.current = {
      armedShareKind,
      submitArmedShare,
      channelId: (channelOverride ? channelOverride.user_id : currentStream?.user_id) ?? '',
      emoteMatchTarget,
      isModerator,
    };
  });
  useEffect(() => {
    if (!onRegisterComposerBridge) return;
    const bridge: PaneComposerBridge = {
      armedShare: () => bridgeStateRef.current.armedShareKind,
      submitShare: async (text) => (await bridgeStateRef.current.submitArmedShare(text)) === 'shared',
      cancelShare: () => {
        setIsResubMode(false);
        setIsWatchStreakMode(false);
      },
      channelId: () => bridgeStateRef.current.channelId,
      isModerator: () => bridgeStateRef.current.isModerator,
      setDraft: (text) => setMessageInput(text),
      completeEmoteWord: async (word, step = 0) => {
        const res = await matchEmotes(bridgeStateRef.current.emoteMatchTarget, word, 'cycle');
        const matches = rowsToTabCandidates(res.rows);
        if (matches.length === 0) return null;
        const pick = matches[wrapIndex(0, step, matches.length)];
        return pick.insertText ?? pick.name;
      },
    };
    onRegisterComposerBridge(bridge);
    return () => onRegisterComposerBridge(null, bridge);
  }, [onRegisterComposerBridge]);
  const previousShareKindRef = useRef<ArmedShare | null>(null);
  useEffect(() => {
    const previous = previousShareKindRef.current;
    previousShareKindRef.current = armedShareKind;
    if (!hideComposer) return;
    if (armedShareKind) onExternalShareArmedRef.current?.();
    else if (previous) onExternalShareDisarmedRef.current?.();
  }, [armedShareKind, hideComposer]);

  /**
   * Swap what Tab opens from the popover itself, and show the other view on the
   * same word at once. Going to the list, the carousel's pick is taken back out
   * first, so the list searches for what was typed rather than for the emote the
   * carousel put in.
   */
  const switchEmoteTabStyle = useStableHandler(
    (next: 'carousel' | 'list') => {
      const state = useAppStore.getState();
      const cur = state.settings;
      void state.updateSettings({ ...cur, chat_input: { ...cur.chat_input, emote_tab_style: next } });
      if (next === 'carousel') {
        closeEmoteList();
        handleEmoteTabPress(false);
        return;
      }
      const tab = emoteTabState;
      setEmoteTabState(null);
      tabLookupRef.current = null;
      if (!tab) return;
      const value = inputRef.current?.value ?? messageInput;
      const restored =
        value.slice(0, tab.originalStart) + tab.originalQuery + value.slice(tab.originalStart + tab.currentLen);
      const caret = tab.originalStart + tab.originalQuery.length;
      setMessageInput(restored);
      setTimeout(() => {
        const ta = inputRef.current;
        if (ta) {
          ta.focus({ preventScroll: true });
          ta.setSelectionRange(caret, caret);
        }
      }, 0);
      openEmoteList('tab', tab.originalStart, tab.originalQuery);
    },
  );

  /** Replace the text from the list's anchor to the caret with the picked emote. */
  const insertEmoteFromList = useStableHandler(
    (row: EmoteMatchRow) => {
      if (!emoteList) return;
      const ta = inputRef.current;
      const value = ta?.value ?? messageInput;
      const cursor = Math.max(ta?.selectionStart ?? value.length, emoteList.anchor);
      const before = value.slice(0, emoteList.anchor);
      const after = value.slice(cursor);
      const addTrailingSpace = after.length === 0 || after[0] !== ' ';
      const replacement = (row.insertText ?? row.name) + (addTrailingSpace ? ' ' : '');
      const newCursor = before.length + replacement.length;
      setMessageInput(before + replacement + after);
      closeEmoteList();
      setTimeout(() => {
        const el = inputRef.current;
        if (el) {
          el.focus({ preventScroll: true });
          el.setSelectionRange(newCursor, newCursor);
        }
      }, 0);
    },
  );

  // The handlers passed down to ChatMessageList are all useCallback'd. They feed
  // a memoized list of up to ~1150 rows, so an unstable identity here re-renders
  // every visible message on every ChatWidget render — including every keystroke
  // in the input below.
  const handleEmoteRightClick = useCallback((emoteName: string) => {
    if (hideComposerRef.current && onExternalInsertTextRef.current) {
      onExternalInsertTextRef.current(emoteName, 'append');
      return;
    }
    setMessageInput(prev => {
      if (prev.trim()) return prev + (prev.endsWith(' ') ? '' : ' ') + emoteName + ' ';
      return emoteName + ' ';
    });
    inputRef.current?.focus({ preventScroll: true });
  }, []);

  const handleUsernameRightClick = useCallback((messageId: string, username: string) => {
    const reply = replyTargetFor(messageId, username);
    if (hideComposerRef.current && onExternalReplyRef.current) {
      onExternalReplyRef.current(reply);
    } else {
      replyingToRef.current = reply;
      setReplyingTo(reply);
      inputRef.current?.focus({ preventScroll: true });
    }
    const home = threadHomeOf(messageId);
    const inScope = (id: string) => threadScopeOf(id) === home.channelKey;
    const rootId = repliedThreadRootOf(messagesRef.current, messageId, inScope);
    if (rootId) {
      const context: ReplyClickContext = { threadParentMsgId: rootId, parentDisplayName: '', parentMsgBody: '' };
      const { view } = readReplyThread(messagesRef.current, messageId, context, inScope);
      showThread({ rootId: view.rootId, parentId: messageId, context, ...home });
    }
  }, [replyTargetFor, threadHomeOf, threadScopeOf, showThread]);

  const replyToPinnedMention = useCallback(
    (pin: MentionPin) => {
      const from = blendSourceRef.current.get(pin.entry.id);
      const reply = {
        messageId: pin.entry.id,
        username: pin.row.username || pin.entry.sender_login,
        source: from && from.provider !== provider ? from : undefined,
        row: pin.row,
      };
      if (hideComposerRef.current && onExternalReplyRef.current) {
        onExternalReplyRef.current(reply);
        return;
      }
      setReplyingTo(reply);
      inputRef.current?.focus({ preventScroll: true });
    },
    [provider],
  );

  const handleMessageCopy = useCallback((content: string) => {
    if (hideComposerRef.current && onExternalInsertTextRef.current) {
      onExternalInsertTextRef.current(content, 'append');
      return;
    }
    setMessageInput((prev) => (prev.trim() ? `${prev.trimEnd()} ${content} ` : `${content} `));
    inputRef.current?.focus({ preventScroll: true });
  }, []);

  // Declared here, above the early returns below, because hooks can't live after
  // a conditional return.
  const handleUsernameClick = useStableHandler(async (userId: string, username: string, displayName: string, color: string, badges: Array<{ key: string; info: any }>, event: React.MouseEvent, fromProvider: ProviderId = 'twitch') => {
    // The name's row, taken before the await: the in-window card holds a
    // hover-paused list until it closes.
    const anchor = event.target instanceof Element ? event.target : null;
    // Placement lives in openProfilePopup, the single implementation: it
    // converts physical and logical units properly and clamps the card inside
    // the monitor the cursor is actually on.
    const opened = await openProfilePopup({
      userId,
      username,
      displayName,
      color,
      badges,
      // `currentStream` and `isModerator` describe the channel being WATCHED. A
      // merged feed also carries the streamer's other platforms, and the card's
      // Moderator Actions zone takes its broadcaster target from `channelId` —
      // so passing this channel's id alongside another platform's chatter would
      // aim a real mod action at an unrelated account. No channel and no mod
      // rights is the honest answer for a row from somewhere else.
      channelId: fromProvider === provider ? currentStream?.user_id || '' : '',
      channelName: fromProvider === provider ? currentStream?.user_login || '' : '',
      isModerator: isModerator && fromProvider === provider,
      provider: fromProvider,
      clientX: event.clientX,
      clientY: event.clientY,
    });
    if (!opened) {
      dropCardHold();
      cardHoldRef.current = anchor ? chatHold(anchor, 'userCard') : null;
      const opening = { userId, username, displayName, color, badges, position: { x: event.clientX, y: event.clientY }, messageHistory: [] };
      setSelectedUser(opening);
      void invoke<ChatterHistoryRow[]>('get_user_message_history', { userId: chatterHistoryKey(userId, fromProvider) })
        .then((rows) => {
          if (rows?.length) setSelectedUser((shown) => (shown === opening ? { ...opening, messageHistory: rows } : shown));
        })
        .catch((err) => Logger.warn('[ChatWidget] Could not read chat history for the card:', err));
    }
  });
  // Refresh the latest-handler ref each render so window-event callers (e.g. the
  // /usercard and /user commands) invoke the current closure.
  handleUsernameClickRef.current = handleUsernameClick;

  const handlePauseIntent = useCallback((opts?: { deliberate?: boolean; unseen?: number }) => {
    // A scroll that ended a hover pause hands over the rows it joined below the
    // reader, so "N new" counts them (dropped on the next render if no pause follows).
    if (opts?.unseen) setPauseCarry(opts.unseen);
    // Fired the instant the user scrolls up by any amount. This
    // is the primary pause path — no distance threshold, just
    // like Twitch: scroll up at all and chat pauses. It is safe
    // from layout jolts because only a real wheel/touch gesture
    // reaches here (a tall message moving the scrollbar does not).
    // A deliberate pause (a scrollbar press, a reason picker opening) is a
    // press, not wheel inertia or a settling layout, so the windows below
    // never drop it: the list has already stopped following.
    if (opts?.deliberate) {
      setChatPaused(true, { force: true });
      return;
    }
    const now = Date.now();
    if (now - mountTimeRef.current < 2000) return;       // initial layout settle
    if (now - lastResumeTimeRef.current < 1000) return;  // post-resume inertia
    if (now - lastNavigationTimeRef.current < 1000) return; // scrollToMessage animation
    setChatPaused(true);
  }, [setChatPaused]);

  const handleListScroll = useCallback((distanceToBottom: number, isUserScroll: boolean) => {
    // A viewer's own scroll ends a search jump's claim on the list.
    if (isUserScroll) searchJumpRef.current = null;
    if (isUserScroll && distanceToBottom > 150) {
      Logger.debug('[ChatWidget] Potential Pause Trigger:', { distanceToBottom, isUserScroll, isPaused });
    }

    // Grace Periods:
    // 1. Initial Load: Ignore first 2s to allow layout stabilization
    // 2. Resume: Ignore first 1s after clicking resume
    const now = Date.now();
    if (now - mountTimeRef.current < 2000) return;
    if (now - lastResumeTimeRef.current < 1000) return;
    if (now - lastNavigationTimeRef.current < 1000) return; // Skip during scrollToMessage animation

    // User scrolled up (away from bottom) - pause chat
    // STRICT: Only pause if Child component confirms it was a USER interaction (isUserScroll)
    if (isUserScroll && distanceToBottom > 150 && !isPaused) {
      setChatPaused(true);
    }
    // User scrolled back to bottom while paused - auto-resume.
    // Guarded (no force): the settle window absorbs the rapid
    // toggles a fast chat would otherwise produce here.
    else if (isPaused && distanceToBottom < 30 && !isUserScroll) {
      setChatPaused(false, { scrollToBottom: true });
    }
  }, [isPaused, setChatPaused]);




  const pickerLatest = useRef({ insertEmote, popOutEmotes, insertCommand, streamUserId: currentStream?.user_id });
  useEffect(() => {
    pickerLatest.current = { insertEmote, popOutEmotes, insertCommand, streamUserId: currentStream?.user_id };
  });
  const insertFromPicker = useCallback(
    (text: string, meta?: { fromExternalQuery?: boolean }) => pickerLatest.current.insertEmote(text, meta),
    [],
  );
  const popOutFromPicker = useCallback(() => {
    setShowEmotePicker(false);
    pickerLatest.current.popOutEmotes?.();
  }, []);
  const manageEmotesFromPicker = useCallback(() => {
    setShowEmotePicker(false);
    openEmoteSets({ twitchId: pickerLatest.current.streamUserId, tab: 'emotes' });
  }, []);
  const pickerCommands = useMemo(
    () => ({
      commands: browsableCommands,
      isModerator,
      isBroadcaster: !!isBroadcaster,
      onPick: (cmd: CommandDefinition) => {
        setShowEmotePicker(false);
        pickerLatest.current.insertCommand(cmd);
      },
      onInsertText: (text: string) => {
        setShowEmotePicker(false);
        setShowCommandAutocomplete(false);
        flowReplaceFromRef.current = null;
        setMessageInput(text);
        inputRef.current?.focus({ preventScroll: true });
        setTimeout(() => inputRef.current?.setSelectionRange(text.length, text.length), 0);
      },
    }),
    [browsableCommands, isModerator, isBroadcaster],
  );

  const emptyChatTabs = nookTabsShown && (
    <div className="absolute inset-x-0 top-0 border-b border-borderSubtle px-3 py-1.5">
      <div className="chat-header-row flex items-center">
        <NookChatTabs />
      </div>
    </div>
  );

  if (!currentStream) {
    return (
      <div className="relative h-full bg-glass-raised/0 backdrop-blur-md flex items-center justify-center p-4">
        {emptyChatTabs}
        <p className="text-textSecondary">{t('chat-widget-no-stream')}</p>
      </div>
    );
  }

  // isConnected (meta) drives the exit from this screen; the length read is a
  // one-shot getState peek, which is enough because connect always re-renders.
  // A merged feed can have plenty to show while the channel you are watching is
  // still connecting, or is not live at all — a Twitch-offline, Kick-live
  // streamer is precisely the case combined chat exists for. Reading only the
  // home slice there covered a full feed with "Connecting to chat...".
  const showLoadingScreen =
    !isConnected &&
    blendSource.messages.length === 0 &&
    (panelChannelKey
      ? useChatConnectionStore.getState().channels.get(panelChannelKey)?.messages.length ?? 0
      : 0) === 0;
  // The header row and its pin button both open and close the pinned message.
  // Pins float over chat only, so from the viewers list or the mod room the
  // pin button returns to chat with the pin open.
  const togglePinned = () => {
    const next = activeView !== 'chat' || !isPinnedExpanded;
    if (activeView !== 'chat') setActiveView('chat');
    setIsPinnedExpanded(next);
    if (next) seenPinIdRef.current = pinnedMessages[0]?.id || '';
  };
  // Everything floating at the top of chat stacks from where the chrome ends:
  // the header (a hype train grows it), then the combined-chat bar, then the
  // poll / prediction cards, then the pinned message.
  const chromeBottom = Math.max(chromeHeight, topBarEl ? topBarBottom : 0);
  const overlayTop = chromeBottom + 8;
  const showViewerCount = viewerCount !== null && !streamerModeActive;
  const showUptime = Boolean(liveStartedAt) && !knownOffline;
  const hasPlayerBesideIt = isMainSurface && !channelOverride && !isMultiNookActive;
  const holdUptimeSpan = (el: HTMLSpanElement | null) => {
    uptimeSpanRef.current = el;
    if (el && liveStartedAt) el.textContent = formatUptimeClock(liveStartedAt);
  };
  const toggleViewers = () => setActiveView(activeView === 'viewers' ? 'chat' : 'viewers');
  const viewersListButton = isTwitch && currentStream ? toggleViewers : undefined;
  // Folded, the full header row lives in the row that slides out under the
  // glance line, outside the measured chrome, so revealing it never moves
  // the chat or the overlays under it.
  const placeShelf = (shelf: React.ReactNode) =>
    headerTucked ? (revealRowEl ? createPortal(shelf, revealRowEl) : null) : shelf;
  // Dock this chat (keep it open beside whatever stream plays), or close it
  // when it is a docked chat. `provider` is this widget's own platform, so a
  // docked pane (an override on its platform) reads as docked too.
  const canDockChat = isMainSurface && !isMultiNookActive && !!currentStream?.user_login;
  const thisChatKey = currentStream?.user_login ? makeKey(provider, currentStream.user_login) : null;
  const thisChatDocked = !!thisChatKey && dockChats.some((c) => makeKey(c.provider, c.login) === thisChatKey);

  // The header's "more" menu. Pop out opens a MultiChat window with this
  // channel (every tile's chat in MultiNook) and survives the main window;
  // float opens the see-through overlay. Neither is offered inside a popout or
  // a docked pane, where they would open a second copy of what is on screen.
  const headerMenuItems: ChatHeaderMenuItem[] = [];
  if (panelChannelKey && !autoTranslateActive) {
    const chat = panelChannelKey;
    headerMenuItems.push({
      key: 'translate',
      icon: <Translate size={15} />,
      label: t('chat-widget-translate-chat'),
      detail: translateTarget
        ? t('chat-widget-translate-chat-target', { language: translateTarget })
        : t('chat-widget-translate-chat-yours'),
      onSelect: () => translateWholeChat(chat, true),
    });
  }
  const openChatSearch = () => {
    setShowEmotePicker(false);
    setSearchOpen(true);
  };
  if (activeView === 'chat') {
    headerMenuItems.push({
      key: 'search',
      icon: <MagnifyingGlass size={15} />,
      label: t('chat-widget-search-chat'),
      detail: t('chat-widget-search-chat-detail'),
      onSelect: openChatSearch,
    });
  }
  if (canDockChat && currentStream && thisChatKey) {
    const stream = currentStream;
    const key = thisChatKey;
    headerMenuItems.push({
      key: 'dock',
      icon: <SidebarSimple size={15} weight={thisChatDocked ? 'fill' : 'regular'} />,
      label: thisChatDocked ? t('chat-menu-undock') : t('chat-menu-dock'),
      detail: thisChatDocked ? t('chat-menu-undock-desc') : t('chat-menu-dock-desc'),
      active: thisChatDocked,
      onSelect: () => {
        if (thisChatDocked) {
          void undockChat(key);
          return;
        }
        // Shown on dock: while it is the stream being watched it simply is
        // that stream's chat, and after a stream switch it stays on screen.
        void dockChat(
          {
            provider,
            login: stream.user_login,
            channel_id: stream.user_id || '',
            display_name: stream.user_name || stream.user_login,
            avatar_url: stream.profile_image_url || null,
          },
          true,
        );
      },
    });
  }
  if (canDockChat) {
    headerMenuItems.push({
      key: 'dock-list',
      icon: <Chats size={15} />,
      label: dockChats.length > 0 ? t('chat-menu-dock-list') : t('chat-menu-dock-another'),
      detail: dockChats.length > 0 ? t('chat-menu-dock-list-desc') : t('chat-menu-dock-another-desc'),
      onSelect: () => setDockPanelOpen(true),
    });
  }
  if (currentStream && !channelOverride) {
    const stream = currentStream;
    const popAll = isMultiNookActive && slots.length > 1;
    headerMenuItems.push({
      key: 'popout',
      icon: (
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 2h5v5" />
          <path d="M14 2L7 9" />
          <path d="M13 9v4a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h4" />
        </svg>
      ),
      label: popAll ? t('chat-menu-popout-all') : t('ctx-popout-chat'),
      detail: t('chat-menu-popout-desc'),
      onSelect: async () => {
        try {
          const { openMultiChatWindow } = await import('../utils/multichatWindow');
          const mn = usemultiNookStore.getState();
          if (mn.isMultiNookActive && mn.slots.length > 1) {
            // In MultiNook with multiple streams: pop out ALL of them into a
            // FRESH MultiChat window (replace any tabs that were open). The IRC
            // bridge is shared and these channels are already joined (MultiNook
            // keeps every tile connected), so the popout attaches to the live
            // session instead of reloading it.
            await openMultiChatWindow({
              replace: true,
              channels: mn.slots.map((s) => ({
                channel: s.channelLogin,
                channelId: s.channelId ?? null,
                channelName: s.channelName ?? s.channelLogin,
              })),
            });
            // Chat now lives in the popout: hide the in-grid chat panel to
            // reclaim space. (Re-show any time via the toolbar chat toggle.)
            const after = usemultiNookStore.getState();
            if (!after.isChatHidden) after.toggleChatHidden();
          } else {
            await openMultiChatWindow({
              channel: stream.user_login,
              channelId: stream.user_id || undefined,
              channelName: stream.user_name || undefined,
            });
          }
        } catch (err) {
          Logger.error('[ChatWidget] Pop out chat failed:', err);
        }
      },
    });
  }
  if (currentStream && !channelOverride && isTwitch) {
    const stream = currentStream;
    headerMenuItems.push({
      key: 'float',
      icon: (
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <rect x="2" y="2" width="9" height="9" rx="1.5" />
          <path d="M6 14h7.5a.5.5 0 0 0 .5-.5V6" strokeDasharray="2 1.5" />
        </svg>
      ),
      label: t('chat-menu-float'),
      detail: t('chat-menu-float-desc'),
      onSelect: async () => {
        try {
          const { openChatOverlayWindow } = await import('../utils/chatOverlayWindow');
          await openChatOverlayWindow({
            channel: stream.user_login,
            channelId: stream.user_id || undefined,
            channelName: stream.user_name || undefined,
          });
        } catch (err) {
          Logger.error('[ChatWidget] Open chat overlay failed:', err);
        }
      },
    });
  }

  headerMenuItems.push({
    key: 'arrange',
    icon: <PencilSimple size={15} />,
    label: t('chat-widget-edit-bar'),
    detail: t('chat-widget-edit-bar-detail'),
    onSelect: () => setArrangingHeader(true),
  });

  const dropsChannel = {
    channelId: (channelOverride ? channelOverride.user_id : currentStream?.user_id) ?? '',
    login: (channelOverride ? channelOverride.user_login : currentStream?.user_login) ?? '',
  };
  const pickedParts = pickedChatHeader(settings.chat_header);
  const translateAsked = pickedParts.includes('translate');
  const translateJoins = !translateAsked && (autoTranslateActive || translatePanelOpen);
  // Translating shows itself while it is on. The player bar already shows live time, so the
  // chat beside it leaves that out.
  const headerParts: ChatHeaderPart[] = chatHeaderHidden(settings.chat_header)
    ? []
    : [
        ...pickedParts.flatMap((id): ChatHeaderPart[] =>
          id === 'viewers' && showUptime && !hasPlayerBesideIt ? ['viewers', 'uptime'] : [id],
        ),
        ...(translateJoins ? (['translate'] as const) : []),
        'menu',
      ];
  const viewersList = viewersListButton && (
    <Tooltip content={activeView === 'viewers' ? t('chat-widget-back-to-chat') : t('chat-widget-viewers')} side="bottom">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          toggleViewers();
        }}
        className={`chat-header-btn ${activeView === 'viewers' ? 'is-active' : ''}`}
        aria-label={t('chat-widget-viewers-list')}
        aria-pressed={activeView === 'viewers'}
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      </button>
    </Tooltip>
  );
  const popOutItem = headerMenuItems.find((item) => item.key === 'popout');
  const canLinkChats = isMainSurface && Boolean(homeChannel);
  const headerAbsences: ChatHeaderAbsences = {
    platforms: !canLinkChats
      ? t('chat-widget-absent-beside-stream')
      : blendEnabled
        ? undefined
        : t('chat-widget-absent-combined-off'),
    popout: popOutItem ? undefined : t('chat-widget-absent-beside-stream'),
    closet:
      isTwitch && isAuthenticated
        ? undefined
        : isTwitch
          ? t('chat-widget-absent-sign-in')
          : t('chat-widget-absent-twitch-only'),
  };
  const activeChannelDisplayName =
    (channelOverride ? channelOverride.user_name : currentStream?.user_name) || dropsChannel.login || undefined;
  const lookPanel = (id: LookPanel, control: PopoverControl) =>
    id === 'identity' ? (
      <ChatIdentityPopover
        variant="header"
        control={control}
        channelLogin={dropsChannel.login || undefined}
        channelId={dropsChannel.channelId || undefined}
        channelDisplayName={activeChannelDisplayName}
      />
    ) : id === 'profiles' ? (
      <ChatProfilePopover control={control} />
    ) : (
      <ChatFilterPopover
        channelKey={panelChannelKey}
        surfaceId={pinSurfaceId}
        filterId={filterId}
        onFilterIdChange={setFilterId}
        control={control}
      />
    );
  const canDressUp = isTwitch && isAuthenticated && Boolean(currentUser?.user_id);
  // A narrow bar drops these two only while Look and filter is there to open them from.
  const swapClass = `contents ${pickedParts.includes('look') ? 'chat-header-shortcut' : ''}`;
  const headerWidgets: Partial<Record<ChatHeaderPart, React.ReactNode>> = {
    profile: (
      <span className={swapClass}>
        <ChatProfilePopover />
      </span>
    ),
    closet: canDressUp && (
      <span className={swapClass}>
        <ChatIdentityPopover
          channelLogin={dropsChannel.login || undefined}
          channelId={dropsChannel.channelId || undefined}
          channelDisplayName={activeChannelDisplayName}
        />
      </span>
    ),
    look: (
      <ChatViewButton
        panels={canDressUp ? ['identity', 'profiles', 'filter'] : ['profiles', 'filter']}
        channelKey={panelChannelKey}
        surfaceId={pinSurfaceId}
        filterId={filterId}
        panel={lookPanel}
      />
    ),
    // Which platforms this feed draws from, as one control with a switch per platform. A
    // switch drops that platform out of THIS streamer's feed, stored with the link in Rust;
    // the global switches belong to Settings.
    platforms: blendEnabled && isMainSurface && homeChannel && (
      <BlendSourcesButton
        rows={blendLinked.map((c) => {
          const offInSettings = settings.chat_blend?.platforms?.[c.provider] === false;
          return {
            source: c,
            included: !chatFrom && blendOn && !offInSettings && !c.hidden,
            offInSettings,
            error: blendErrorMap?.[c.provider],
          };
        })}
        home={{
          provider,
          channel: homeChannel,
          channelName: currentStream?.user_name || homeChannel,
          offInSettings: settings.chat_blend?.platforms?.[provider] === false,
        }}
        chatFrom={chatFrom}
        onChooseChatFrom={(source) => void setChatFrom(provider, homeChannel, source)}
        suggestions={blendSuggestions}
        suggestionsUnseen={blendSuggestionsUnseen}
        panelOpen={blendPanel !== 'closed'}
        onToggle={(c) => {
          const included = blendOn && !c.hidden;
          if (!blendOn) {
            setBlendOn(true);
            if (c.hidden) void editBlendLink({ provider: c.provider, channel: c.channel }, 'show');
            return;
          }
          void editBlendLink({ provider: c.provider, channel: c.channel }, included ? 'hide' : 'show');
        }}
        onOpenSuggestions={() => {
          setSeenBlendSuggestions(blendSuggestionsKey);
          setBlendPanel('suggestions');
        }}
        onOpenEditor={() => setBlendPanel('editor')}
        onClosePanel={() => setBlendPanel('closed')}
      />
    ),
    viewers:
      !headerTucked &&
      (showViewerCount ? (
        <ViewersStat count={viewerCount} open={activeView === 'viewers'} onToggle={viewersListButton} live={!knownOffline} detail={viewerCountDetail} />
      ) : knownOffline && viewerCount === null && !liveStartedAt ? (
        <Tooltip
          content={
            lastLiveAt
              ? t('chat-widget-last-live', { when: fmt.date(new Date(lastLiveAt), { dateStyle: 'medium', timeStyle: 'short' }) })
              : t('chat-widget-not-streaming')
          }
          side="bottom"
        >
          <span className="chat-header-stat cursor-default pointer-events-auto text-textSecondary">
            {lastLiveLabel(lastLiveAt, t)}
          </span>
        </Tooltip>
      ) : null),
    uptime: !headerTucked && <UptimeStat textRef={holdUptimeSpan} />,
    search: activeView === 'chat' && (
      <Tooltip content={t('chat-widget-search-chat')} side="bottom">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            openChatSearch();
          }}
          className="chat-header-btn chat-header-shortcut"
          aria-label={t('chat-widget-search-chat')}
        >
          <MagnifyingGlass size={13} weight="bold" aria-hidden />
        </button>
      </Tooltip>
    ),
    popout: popOutItem && (
      <Tooltip content={popOutItem.label} side="bottom">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            popOutItem.onSelect();
          }}
          className="chat-header-btn chat-header-shortcut"
          aria-label={popOutItem.label}
        >
          <ArrowSquareOut size={13} weight="bold" aria-hidden />
        </button>
      </Tooltip>
    ),
    pinned: pinnedMessages.length > 0 && (() => {
      const isUnseen = (pinnedMessages[0]?.id || '') !== seenPinIdRef.current;
      return (
        <Tooltip content={isPinnedExpanded ? t('chat-widget-hide-pinned') : t('chat-widget-show-pinned')} side="bottom">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              togglePinned();
            }}
            className={`chat-header-btn chat-header-btn--pin ${isUnseen ? 'is-unseen' : ''} ${isPinnedExpanded ? 'is-open' : ''}`}
            aria-label={t('chat-widget-pinned-message')}
            aria-expanded={isPinnedExpanded}
          >
            <PushPin size={13} weight="fill" aria-hidden />
            <CaretDown size={9} weight="bold" aria-hidden />
          </button>
        </Tooltip>
      );
    })(),
    translate: (
      <ChatTranslateButton
        chat={panelChannelKey}
        rooms={[
          panelChannelKey ?? '',
          ...(blendEnabled ? blendLinked.map((c) => sliceLookupKey(c.provider, c.channel)) : []),
        ]}
        always={translateAsked}
        onOpenChange={setTranslatePanelOpen}
      />
    ),
    menu: <ChatHeaderMenu items={headerMenuItems} onOpen={followLanguages} />,
  };
  const headerGroups =
    activeView === 'modroom'
      ? []
      : chatHeaderGroups(
          headerParts.filter((id) => headerWidgets[id] || (id === 'viewers' && viewersList)),
          Boolean(headerWidgets.viewers),
        );
  const renderHeaderGroup = ({ key, kind, widgets }: ChatHeaderGroup) => {
    if (kind === 'own') return <Fragment key={key}>{headerWidgets[widgets[0]]}</Fragment>;
    if (kind === 'buttons') {
      return (
        <div key={key} className="chrome-glaze chrome-glaze--flat chat-header-cluster chat-header-tools pointer-events-auto">
          {widgets.map((id) => (
            <Fragment key={id}>{headerWidgets[id] || (id === 'viewers' && viewersList)}</Fragment>
          ))}
        </div>
      );
    }
    const numbers = widgets.filter((id) => headerWidgets[id]);
    return (
      <Fragment key={key}>
        {numbers.length > 0 && (
          <div
            className={`chrome-glaze chrome-glaze--flat chat-header-stats ${
              showViewerCount && numbers.includes('viewers') ? '' : 'chat-header-stats--uptime-only'
            }`}
          >
            {numbers.map((id, i) => (
              <Fragment key={id}>
                {i > 0 && <span className="chat-header-rule" aria-hidden />}
                {headerWidgets[id]}
              </Fragment>
            ))}
          </div>
        )}
        {widgets.includes('viewers') && viewersList && (
          <div className="chrome-glaze chrome-glaze--flat chat-header-cluster chat-header-viewers-list pointer-events-auto">
            {viewersList}
          </div>
        )}
      </Fragment>
    );
  };
  // Words only where they say something the chat itself does not.
  const statusTitle =
    !isConnected && connectionStatus !== 'connecting'
      ? connectionWord
      : channelOverride && !isMainSurface
        ? namedAbove
          ? null
          : channelOverride.user_name || channelOverride.user_login || null
        : isSharedChat && !sharedChatGroup
          ? t('chat-status-shared')
          : currentMediaType === 'offline_chat'
            ? t('chat-status-offline')
            : null;
  const dockSwitcherShown = dockHeld && !dockTabs;
  const headerNeedsDot = Boolean(statusTitle) || dockSwitcherShown || activeView === 'modroom';
  const headerIsLed = headerNeedsDot || nookTabsShown;
  const headerIsEmpty =
    !headerIsLed && !automationDot && headerGroups.length === 0;

  if (showLoadingScreen) {
    return (
      <div className="relative h-full bg-glass-raised/0 backdrop-blur-md flex items-center justify-center p-4">
        {emptyChatTabs}
        <p className="text-textSecondary">{t('chat-connecting')}</p>
      </div>
    );
  }

  const keptSurfaces = (
    <>
      {composerKind && streamManager.view && (
        <PollPredictionComposer
          key={`${streamManager.view.channel_id}:${composerKind}`}
          view={streamManager.view}
          layout="panel"
          initialKind={composerKind}
          onClose={() => setComposerKind(null)}
          onExpand={(kind) => openManagerWindow(kind, true)}
        />
      )}
      {managerPanel && streamManager.view && (
        <StreamManagerPanel
          key={`${streamManager.view.channel_id}:${managerPanel}`}
          kind={managerPanel}
          view={streamManager.view}
          queue={streamManager.queue}
          onQueue={streamManager.setQueue}
          handedOff={managerHandedOff}
          onExpand={() => openManagerWindow(managerPanel, true)}
          onClose={() => setManagerPanel(null)}
        />
      )}
      {managerWindow && currentStream?.user_id && (
        <ManageChannelWindow
          key={currentStream.user_id}
          view={streamManager.view}
          error={streamManager.error}
          onRetry={() => void streamManager.refresh()}
          channelId={currentStream.user_id}
          channelLogin={currentStream.user_login}
          requested={managerWindow.page}
          handedOff={managerHandedOff}
          queue={streamManager.queue}
          onQueue={streamManager.setQueue}
          roomState={roomState}
          onCollapse={(target) =>
            target === 'poll' || target === 'prediction' ? openManagerBuilder(target, true) : openManagerPanel(target, true)
          }
          onClose={() => setManagerWindow(null)}
        />
      )}
      <AnimatePresence>
        {showChannelPointsMenu && currentStream && walletHasAny(walletPoints, channelState?.bits) && (
          <WalletMenu
            channelLogin={currentStream.user_login}
            channelId={currentStream.user_id}
            points={walletPoints}
            bits={channelState?.bits}
            onClose={() => setShowChannelPointsMenu(false)}
            ignoreRef={pointsButtonRef}
            onPointsRefresh={fetchChannelPoints}
            onEmotesChange={() => loadEmotes(currentStream.user_login, currentStream.user_id)}
            onInsert={insertEmote}
          />
        )}
      </AnimatePresence>
      {resubNotification && !resubDismissed && currentStream && (
        <ResubNotificationBanner
          resubNotification={resubNotification}
          channelLogin={currentStream.user_login}
          isResubMode={isResubMode}
          feedback={resubFeedback}
          includeStreak={includeStreak}
          onActivateShare={() => {
            setResubFeedback(null);
            setIsResubMode(true);
            setReplyingTo(null);
            inputRef.current?.focus({ preventScroll: true });
          }}
          onDismiss={() => {
            closeOffer(resubOffer(resubNotification));
            setIsResubMode(false);
          }}
          onToggleStreak={() => setIncludeStreak(!includeStreak)}
          onCancelShare={() => {
            setIsResubMode(false);
            setMessageInput('');
          }}
        />
      )}
      {watchStreak && !watchStreakDismissed && currentStream && (
        <WatchStreakBanner
          milestone={watchStreak}
          isStreakMode={isWatchStreakMode}
          feedback={streakFeedback}
          onActivateShare={() => {
            setStreakFeedback(null);
            setIsWatchStreakMode(true);
            setIsResubMode(false);
            setReplyingTo(null);
            inputRef.current?.focus({ preventScroll: true });
          }}
          onDismiss={() => {
            closeOffer(streakOffer(watchStreak));
            setIsWatchStreakMode(false);
          }}
          onCancelShare={() => {
            setIsWatchStreakMode(false);
            setMessageInput('');
          }}
        />
      )}
      {isTwitch && currentStream?.user_login && (
        <ChatBurstStatus key={currentStream.user_login} channelLogin={currentStream.user_login} />
      )}
    </>
  );

  const threadDrawer = openThread ? (
    <ReplyThreadDrawer
      key={`${openThread.channelKey}\u0000${openThread.rootId}`}
      thread={openThread}
      channelKey={panelChannelKey}
      override={panelOverride}
      scopeOf={threadScopeOf}
      emotes={emotes}
      onReply={replyToThreadRoot}
      onClose={closeThread}
      onJump={jumpToThreadEntry}
    />
  ) : null;

  return (
    <>
      <div
        ref={setChatContainerEl}
        data-chat-surface=""
        data-chat-bg={chatBackground}
        // `isolate`: chat's own layers (the drops lip at z-[55], menus at
        // z-[60]) rank against each other only. Without it they competed with
        // the app's dialogs, and the drops lip drew over Settings and stayed
        // clickable there (SN-264). Nothing here draws past the column anyway
        // (overflow-hidden).
        className="isolate h-full bg-secondary overflow-hidden flex flex-col relative"
        onDragOver={onImageDragOver}
        onDragLeave={onImageDragLeave}
        onDrop={onImageDrop}
      >
        {dropOver && (
          <div
            className="pointer-events-none absolute inset-0 z-[60] flex items-center justify-center rounded-[inherit] shadow-[inset_0_0_0_2px_color-mix(in_srgb,var(--color-accent)_55%,transparent)]"
            aria-hidden
          >
            <span className="glass-panel rounded-full px-4 py-2 text-[13px] font-medium text-textPrimary">{t('chat-drop-upload')}</span>
          </div>
        )}
        {isMainSurface && !isMultiNookActive && <ChatDockPanel top={paneTop} />}
        {/* Floating cards at the top of chat. Twitch allows a poll and a
            prediction at once, so they stack in one column, laid out by Rust:
            the user's order, one card open, and no more than its share of
            the chat's height (the open card scrolls inside it).
            Polls and predictions are Twitch products driven by EventSub. On a
            provider stream both overlays were still mounting and watching a
            Kick slug / YouTube UC id that can never produce an event. */}
        <ChatOverlayStack
          top={overlayTop}
          // Chat search takes the top of the column (its bar sits under the stack's
          // layer): the cards stay mounted, hidden, and return as search closes.
          hidden={searchOpen}
          maxHeight={topStack.maxHeight}
          more={topStack.more}
          onBottom={setStackBottom}
        >
          {/* The hype train is the first card of the stack, under the header,
              and stays mounted on every view. */}
          <HypeStackCard
            trains={showHypeTrain ? hypeTrains : NO_TRAINS}
            stack={topStack.control.hype}
            measure={topStack.measure}
            onLevelUp={throwHypeConfetti}
            onExpire={() => {
              if (!channelOverride) useAppStore.getState().setCurrentHypeTrain(null);
            }}
          />
          {isTwitch && settings.show_predictions !== false && (
            <PredictionOverlay
              key="prediction"
              channelId={currentStream?.user_id}
              channelLogin={currentStream?.user_login}
              stack={topStack.control.prediction}
            />
          )}
          {isTwitch && settings.show_polls !== false && (
            <PollOverlay
              key="poll"
              channelId={currentStream?.user_id}
              channelLogin={currentStream?.user_login}
              stack={topStack.control.poll}
            />
          )}
          {/* The channel's pinned message: open or the one-line bar, as Rust
              says. The header's pin button, the card and the strip all write
              the one open store. */}
          <PinnedBar
            pins={pinnedMessages}
            expanded={isPinnedExpanded}
            onExpand={(pinId) => {
              setIsPinnedExpanded(true);
              seenPinIdRef.current = pinId;
            }}
            onCollapse={() => setIsPinnedExpanded(false)}
            provider={provider}
            channelId={currentStream?.user_id}
            top={0}
            stack={topStack.control.channel_pin}
            measure={topStack.measure}
            onUnpin={
              isModerator && currentStream?.user_id
                ? async (messageId) => {
                    try {
                      await invoke('unpin_chat_message', { broadcasterId: currentStream.user_id, messageId });
                      usePinStore.getState().requestRefresh();
                    } catch (err) {
                      Logger.error('[ChatWidget] Failed to unpin message:', err);
                    }
                  }
                : undefined
            }
            onBadgeClick={handleBadgeClick}
            renderText={renderPinTextWithEmotes}
          />
          {/* The channel's Twitch Charity fundraiser: one strip with Donate, open on
              a tap. Rust steps it out while a hype train, poll, prediction or mention
              card is up. Twitch chats only, never a VOD's recorded chat. */}
          {isTwitch && (
            <CharityStackCard
              campaign={channelState?.charity ?? null}
              login={channelStateLogin}
              replay={isVodReplay && chatMode === 'replay'}
              stack={topStack.control.charity}
              measure={topStack.measure}
            />
          )}
          {/* A mention older than this chat's history, pinned above the
              messages until the viewer puts it away. */}
          {shownMentionCard && (
            <MentionContextCard
              entry={shownMentionCard}
              onDismiss={dismissMentionCard}
              stack={topStack.control.mention_context}
              measure={topStack.measure}
            />
          )}
          {/* Pinned mentions (SN-284): the last card, so the others never move
              when they come and go. */}
          <DesktopPins
            surfaceId={pinSurfaceId}
            rooms={pinRooms}
            active={channelOverride ? isActiveOverride !== false : true}
            chatViewActive={activeView === 'chat' && !(isVodReplay && chatMode === 'replay')}
            searchOpen={searchOpen}
            onOpenOwn={openPinnedMention}
            onReply={replyToPinnedMention}
            stack={topStack.control.mention_pins}
            measure={topStack.measure}
          />
        </ChatOverlayStack>

        {/* Level-up confetti over the whole column; some lands on the
            composer's controls and is brushed off when the pointer passes over one. */}
        {hypeConfetti && hypeConfettiEnabled && (
          <ConfettiBurst
            burst={hypeConfetti.burst}
            golden={hypeConfetti.golden}
            colors={hypeConfetti.colors}
            perchOn=".sn-composer-row"
            onDone={hypeConfettiDone}
            clearAfterMs={confettiClearAfter}
          />
        )}
        {/* While the dock's tab row is unfolded the header rises above the pinned
            message (z-15) and the poll stack (z-40): the unfolded lines live
            inside the header's own stacking context and could not otherwise
            draw over them. */}
        {/* The header area is measured as a whole (the chat below and the
            overlays make room for all of it) but paints nothing itself: the
            shelf (the stream-info row and the dock's tabs) wears the bar's
            background, edge and shadow, and the hype train card floats under
            it as its own glaze card, never sitting on that square shelf. The
            gap around the card passes clicks through to the chat. */}
        <div ref={setChromeEl} data-chat-chrome="" onWheel={forwardHeaderWheel} className="pointer-events-none absolute top-0 left-0 right-0 z-10 has-[.sn-tabs-unfolded]:z-[45] overflow-x-clip flex flex-col">
          {/* Folded: one 18px line that never moves. The live state, then
              the numbers at the stats' usual right inset. Clicking it does
              what clicking the header row does. */}
          {headerTucked && (
            <div
              ref={glanceRef}
              data-chat-glance=""
              {...headerReveal.triggerProps}
              onClick={headerReveal.click}
              className="pointer-events-auto flex h-[18px] cursor-pointer items-center gap-1.5 border-b border-borderSubtle px-3 backdrop-blur-ultra"
              style={{ backgroundColor: 'color-mix(in srgb, var(--color-background) calc(100% - 10% * var(--glass-strength, 1)), transparent)' }}
            >
              <button
                type="button"
                aria-label={t('chat-widget-show-header')}
                onClick={(e) => {
                  e.stopPropagation();
                  headerReveal.click();
                }}
                className="flex flex-1 min-w-0 items-center gap-1.5 h-full text-left bg-transparent border-0 p-0 cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-accent/60 rounded-sm"
              >
                <span className={`chat-header-dot ${isConnected ? '' : 'chat-header-dot--off'}`} aria-hidden />
                {!isConnected ? (
                  <span className="truncate text-[10.5px] font-medium leading-none text-textSecondary">
                    {connectionWord}
                  </span>
                ) : knownOffline && !liveStartedAt ? (
                  <span className="truncate text-[10.5px] leading-none text-textMuted">{t('chat-glance-offline')}</span>
                ) : null}
              </button>
              <div className="ml-auto flex shrink-0 items-center">
                {(showViewerCount || (showUptime && !hasPlayerBesideIt)) && (
                  <div className="chrome-glaze chrome-glaze--flat chat-header-stats !h-4 !gap-1.5 !px-1.5 !text-[10.5px]">
                    {showViewerCount && (
                      <ViewersStat count={viewerCount} open={activeView === 'viewers'} onToggle={viewersListButton} live={!knownOffline} detail={viewerCountDetail} />
                    )}
                    {showViewerCount && showUptime && !hasPlayerBesideIt && <span className="chat-header-rule" aria-hidden />}
                    {showUptime && !hasPlayerBesideIt && <UptimeStat textRef={holdUptimeSpan} iconSize={11} />}
                  </div>
                )}
              </div>
            </div>
          )}
          {(!headerIsEmpty || dockTabs) && placeShelf(
          /* The tint follows Glassiness: 10% of the rows show through at full
              glass, none at 0%, where the blur is stripped too. */
          <div className={`pointer-events-auto px-3 py-1.5 border-b backdrop-blur-ultra shadow-[0_8px_18px_-12px_rgba(0,0,0,0.7)] ${
            isSharedChat && !currentHypeTrain ? 'iridescent-border' : 'border-borderSubtle'
          }`} style={{ backgroundColor: 'color-mix(in srgb, var(--color-background) calc(100% - 10% * var(--glass-strength, 1)), transparent)' }}>
          {!headerIsEmpty && (
          <div className="relative z-10">
              <div
                ref={setHeaderRowEl}
                className="chat-header-row flex items-center gap-2"
                onContextMenu={(e) => {
                  if (IS_MOBILE || activeView === 'modroom') return;
                  e.preventDefault();
                  e.stopPropagation();
                  setArrangingHeader(true);
                }}
              >
                {nookTabsShown && <NookChatTabs />}
                {!headerTucked && headerNeedsDot && (
                  <span className={`chat-header-dot ${isConnected ? '' : 'chat-header-dot--off'}`} aria-hidden />
                )}
                {/* MultiChat panes: show which platform this chat is from, so split
                    columns are identifiable at a glance. */}
                {channelOverride && !isMainSurface && !namedAbove && (
                  <ProviderLogo provider={channelOverride.provider ?? 'twitch'} size={13} className="flex-shrink-0" />
                )}
                <AnimatePresence mode="wait" initial={false}>
                  {activeView === 'modroom' ? (
                    <motion.div
                      key="modroom-header"
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 4 }}
                      transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                      data-fit-label
                      className="flex min-w-0 items-center gap-2 overflow-hidden whitespace-nowrap"
                    >
                      {modRoomStatus.connected ? (
                        <Tooltip
                          side="bottom"
                          content={
                            modRoomStatus.members.length > 0 ? (
                              <div className="flex flex-col gap-1 py-0.5">
                                {modRoomStatus.members.map((mm) => (
                                  <span key={mm.userId} className="flex items-center gap-1.5 text-xs">
                                    <span
                                      className={`h-1.5 w-1.5 shrink-0 rounded-full ${mm.active !== false ? 'bg-accent' : 'bg-white/25'}`}
                                    />
                                    <span className={mm.role === 'broadcaster' ? 'text-[#f0c674]' : 'text-textPrimary'}>
                                      {mm.login}
                                    </span>
                                  </span>
                                ))}
                              </div>
                            ) : (
                              t('chat-widget-just-you')
                            )
                          }
                        >
                          <span className="flex cursor-default items-center whitespace-nowrap text-xs text-textSecondary">
                            <motion.span
                              key={modRoomStatus.memberCount}
                              initial={{ opacity: 0, y: -3, scale: 0.7 }}
                              animate={{ opacity: 1, y: 0, scale: 1 }}
                              transition={{ type: 'spring', stiffness: 520, damping: 26 }}
                              className="mr-1 inline-block font-semibold text-textPrimary"
                            >
                              {modRoomStatus.memberCount || 1}
                            </motion.span>
                            {t('chat-widget-in-room')}
                          </span>
                        </Tooltip>
                      ) : (
                        <span className="text-xs text-textSecondary">{t('chat-widget-connecting')}</span>
                      )}
                    </motion.div>
                  ) : dockSwitcherShown ? (
                    <motion.div
                      key="chat-dock-switch"
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 4 }}
                      transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                      // The capsule's floor, sized to the name it shows
                      // (useDockSwitcherFloor). Squeezed below it, the capsule
                      // spilled over the platform marks beside it instead of
                      // the row reporting overflow, so the header never
                      // compacted. Not min-w-min: that is the full name's
                      // width, so a long name would refuse to truncate.
                      className="flex items-center"
                      style={{ minWidth: dockSwitcherFloor }}
                    >
                      <ChatDockSwitcher />
                    </motion.div>
                  ) : statusTitle ? (
                    <motion.p
                      key="chat-header"
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 4 }}
                      transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                      data-fit-label
                      className={`chat-header-title min-w-0 truncate whitespace-nowrap ${isSharedChat && !sharedChatGroup ? 'iridescent-title' : ''}`}
                    >
                      {statusTitle}
                    </motion.p>
                  ) : null}
                </AnimatePresence>
                {automationDot && activeView !== 'modroom' && <AutomationDot state={automationDot} />}
                {/* MultiChat panes have no player, so surface the live title/game
                    here. The MAIN window does have one — showing them again in the
                    chat header just repeats what is already on screen, which is why
                    Twitch's chat header carries neither. */}
                {channelOverride && !isMainSurface && currentStream?.title && activeView !== 'modroom' && (
                  <Tooltip content={currentStream.title} side="bottom">
                    {namedAbove ? (
                      <p className="flex h-4 min-w-0 flex-1 flex-wrap gap-x-1.5 overflow-hidden text-[11.5px] leading-4 text-textMuted">
                        {currentStream.game_name && (
                          <span className="max-w-full truncate font-semibold text-textSecondary">{currentStream.game_name}</span>
                        )}
                        {/* With no room for a few words of it, the title wraps out of sight whole. */}
                        <span className="min-w-[72px] flex-1 truncate">{currentStream.title}</span>
                      </p>
                    ) : (
                      <p className="min-w-0 flex-1 truncate text-[10px] font-normal leading-4 text-textMuted">
                        {currentStream.game_name ? `${currentStream.game_name} · ` : ''}
                        {currentStream.title}
                      </p>
                    )}
                  </Tooltip>
                )}
                {!headerIsLed && headerGroups.slice(0, 1).map(renderHeaderGroup)}
                <div className="chat-header-actions flex items-center gap-2 ml-auto shrink-0">
                  {/* Mod Room now lives in Tools > Moderation (SN-789) so the
                      Chat header stays clean; while inside Mod Room (where the
                      composer/Tools button is hidden), show a one-click Back to
                      Chat button beside the Encrypted badge. */}
                  {activeView === 'modroom' && currentStream && (
                    <div className="chrome-glaze chrome-glaze--flat chat-header-capsule pointer-events-auto order-last">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveView('chat');
                        }}
                        aria-label={t('chat-widget-back-to-chat')}
                        className="chat-header-pill chat-header-seg text-textPrimary hover:text-white transition-colors"
                      >
                        <ChatCircle size={13} weight="fill" className="relative z-10" aria-hidden />
                        <span className="relative z-10">{t('chat-widget-chat')}</span>
                      </button>
                    </div>
                  )}
                  {/* In the mod room: the premium encrypted badge takes the place of
                      the viewers / uptime / pop-out cluster. */}
                  {activeView === 'modroom' && (
                    <motion.span
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ type: 'spring', stiffness: 520, damping: 30 }}
                      className="chat-header-capsule select-none gap-1.5 px-2.5 font-semibold tracking-tight text-emerald-300"
                      style={{
                        background: 'linear-gradient(180deg, rgba(16,185,129,0.16), rgba(16,185,129,0.08))',
                        boxShadow: 'inset 0 0 0 1px rgba(16,185,129,0.28), inset 0 1px 0 rgba(255,255,255,0.06)',
                      }}
                    >
                      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="3" y="11" width="18" height="11" rx="2" />
                        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                      </svg>
                      <span className="chat-header-badge-label">{t('chat-widget-encrypted')}</span>
                    </motion.span>
                  )}
                  {(headerIsLed ? headerGroups : headerGroups.slice(1)).map(renderHeaderGroup)}
                </div>
              </div>
          </div>
          )}
          {/* The dock's tab row, right under the stream-info row, on the shelf. */}
          {dockTabs && <ChatDockTabs />}
          </div>,
          )}
        </div>
        {headerTucked && (
          <div
            className="pointer-events-none absolute left-0 right-0 z-[45] overflow-hidden"
            style={{ top: chromeHeight }}
          >
            <div
              ref={setRevealRow}
              data-chat-reveal-row=""
              style={{
                transform: headerReveal.shown ? 'translateY(0)' : 'translateY(-100%)',
                transition: `transform ${headerReveal.shown ? TUCK_REVEAL_MS : TUCK_CONCEAL_MS}ms ease-out`,
              }}
            />
          </div>
        )}

        {arrangingHeader && (
          <ChatHeaderArrange anchor={chromeEl} absences={headerAbsences} onClose={() => setArrangingHeader(false)} />
        )}

        {/* Staging area removed - using direct rendering with ResizeObserver */}

        {/* Viewers list - replaces chat when active */}
        {activeView === 'viewers' && currentStream && (
          <div className="flex-1 overflow-hidden animate-panel-slide-up" style={{ paddingTop: paneTop }}>
            <ViewersPanel
              key={currentStream.user_id}
              broadcasterId={currentStream.user_id}
              channelLogin={currentStream.user_login}
              onUsernameClick={handleUsernameClick}
              onClose={() => setActiveView('chat')}
            />
          </div>
        )}

        <AnimatePresence mode="popLayout">
          {activeView === 'modroom' && currentStream && (
            <motion.div
              key="modroom-pane"
              className="flex-1 overflow-hidden"
              style={{ paddingTop: paneTop }}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            >
              <ModRoomPane
                key={currentStream.user_id}
                channelId={currentStream.user_id}
                channelLogin={currentStream.user_login}
                emotes={emotes}
                onStatus={setModRoomStatus}
                onUsernameClick={(login, userId, event) =>
                  handleUsernameClick(userId, login, login, '', [], event)
                }
              />
            </motion.div>
          )}
        </AnimatePresence>

        {activeView === 'chat' && searchOpen && (
          <ChatSearchBar
            channelKey={panelChannelKey}
            onJumpTo={(id) => {
              searchJumpRef.current = id;
              return jumpToSearchMessage(id);
            }}
            onClose={() => setSearchOpen(false)}
          />
        )}
        {activeView === 'chat' &&
          (blendEnabled ||
            hasActiveFilters ||
            (headerTucked && activeProfile !== null)) && (
          <div ref={setTopBarEl} style={{ paddingTop: chromeHeight }}>
            {blendEnabled && (
              <BlendBar
                homeProvider={provider}
                linked={blendLinked}
                onAdd={(p, ch, extra) => void editBlendLink({ provider: p, channel: ch, ...extra }, 'link')}
                onRemove={(c) => void editBlendLink({ provider: c.provider, channel: c.channel }, 'unlink')}
                view={blendPanel}
                onViewChange={setBlendPanel}
                suggestions={blendSuggestions}
                onAcceptSuggestion={(sug) => {
                  hideBlendSuggestion(sug);
                  void editBlendLink(
                    {
                      provider: sug.candidate.provider,
                      channel: sug.candidate.channel,
                      display_name: sug.candidate.display_name ?? undefined,
                      avatar: sug.candidate.avatar ?? undefined,
                    },
                    'link',
                  );
                  setBlendOn(true);
                }}
                onRefuseSuggestion={(sug) => {
                  hideBlendSuggestion(sug);
                  void editBlendLink(
                    { provider: sug.candidate.provider, channel: sug.candidate.channel },
                    'dismiss',
                  );
                }}
              />
            )}
            {(hasActiveFilters ||
              (headerTucked && activeProfile !== null)) && (
              <ChatFilterStrip
                channelKey={panelChannelKey}
                surfaceId={pinSurfaceId}
                filterId={filterId}
                onFilterIdChange={setFilterId}
                headerTucked={headerTucked}
              />
            )}
          </div>
        )}
        {activeView === 'chat' && (
          <ChatMessagesPanel
            channelKey={panelChannelKey}
            filterId={filterId}
            surfaceId={pinSurfaceId}
            isRowHiddenRef={isRowHiddenRef}
            provider={provider}
            providerKey={providerKey}
            stream={currentStream}
            kickAccountName={kickAccountName}
            onKickModeratorDetected={onKickModeratorDetected}
            setIsSharedChat={setIsSharedChat}
            sharedRoomsRef={sharedRoomsSeenRef}
            processedIdsRef={processedMessageIdsRef}
            messagesRef={messagesRef}
            visibleMessagesRef={visibleMessagesRef}
            override={panelOverride}
            isReplay={isVodReplay && chatMode === 'replay'}
            isPaused={isPaused}
            onPauseIntent={handlePauseIntent}
            onResumeIntent={handleResumeIntent}
            onScroll={handleListScroll}
            onUsernameClick={handleUsernameClick}
            onReplyClick={handleReplyClick}
            onMessageCopy={handleMessageCopy}
            onEmoteRightClick={handleEmoteRightClick}
            onUsernameRightClick={handleUsernameRightClick}
            onBadgeClick={handleBadgeClick}
            highlightedMessageId={highlightedMessageId}
            modFocusId={modFocusId}
            hiddenMessageIds={locallyHiddenMessageIds}
            emotes={emotes}
            getMessageId={getMessageId}
            isModerator={isModerator}
            broadcasterId={currentStream?.user_id}
            hoveringRef={isHoveringChatRef}
            headerInset={listSpacer}
            pinnedIds={pinnedIds}
            scrollToBottomRef={listScrollToBottomRef}
            scrollSyncRef={listScrollSyncRef}
            onUserScrollTimestamp={onUserScrollTimestamp}
            viewEpoch={viewEpoch}
            drawnRef={drawnRef}
            pausedPill={
              isPaused ? (
                <div className="sn-chat-paused absolute bottom-3 left-1/2 transform -translate-x-1/2 z-50 pointer-events-auto">
                  <button onMouseDown={(e) => e.preventDefault()} onClick={handleResume} className="flex items-center gap-2 whitespace-nowrap px-4 py-2 chrome-glaze chrome-glaze--control chrome-glaze--frosted text-white text-sm font-medium shadow-lg">
                    <CaretDown size={16} weight="bold" aria-hidden />
                    <span>{t('chat-paused')}<PausedNewCount sliceKeys={pausedCountKeys} isPaused={isPaused} carried={pauseCarry} /></span>
                    <CaretDown size={16} weight="bold" aria-hidden />
                  </button>
                </div>
              ) : null
            }
            listeningPill={
              // While a song is identified for this chat, and its answer
              // after. Its room is the one this widget's slash commands
              // answer into (the Twitch login, or the provider's key).
              <ListeningStrip room={isTwitch ? (currentStream?.user_login ?? null) : providerKey} />
            }
          />
        )}
        {/* AutoMod held-message queue (moderators, Twitch). Rust owns the
            queue; this strip mirrors it and sends Allow / Deny to Helix. */}
        {activeView === 'chat' && isModerator && isTwitch && panelChannelKey && (
          <AutomodQueueStrip channel={panelChannelKey} />
        )}

        {/* Drops progress for the channel this account is earning on. Rust
            decides which reward and how far along; the bar only draws it, and
            its drawer floats over chat. */}
        {activeView === 'chat' && isTwitch && (
          <DropsChatBar
            {...dropsChannel}
            headerInset={paneTop}
            emotePickerOpen={showEmotePicker}
            onDrawerOpen={closeEmotePicker}
          />
        )}

        {activeView === 'chat' && (hideComposer ? (
          <div
            data-split-hidden-composer-shelf=""
            className="relative flex-shrink-0 empty:hidden border-t border-borderSubtle p-2"
            style={{ backgroundColor: 'color-mix(in srgb, var(--color-background) 94%, transparent)' }}
          >
            {keptSurfaces}
            {threadDrawer}
            {!isConnected && <p className="text-xs text-yellow-400">{t('chat-widget-not-connected')}</p>}
          </div>
        ) : (
        <div className="flex-shrink-0 border-t border-borderSubtle" style={{ backgroundColor: 'color-mix(in srgb, var(--color-background) 94%, transparent)' }}>
          <div className="p-2">
            <div className="relative">
              {/* channelId/channelLogin below are THIS widget's channel, not the
                  main window's. Reading `currentStream` meant a MultiChat pane (or
                  the main window watching a provider stream) loaded the emote set
                  for whatever the main player happened to be on — a different
                  channel, and on Kick a different platform entirely. */}
              <EmotePickerPanel
                open={showEmotePicker && !chatRestriction}
                onClose={closeEmotePicker}
                ignoreRef={emoteButtonRef}
                composerRef={inputRef}
                externalQuery={activeLiveToken?.token}
                onDismissExternalQuery={dismissLiveQuery}
                emotes={emotes}
                isTwitch={isTwitch}
                isKick={provider === 'kick'}
                isYouTube={provider === 'youtube'}
                channelId={channelOverride?.user_id ?? currentStream?.user_id}
                channelLogin={channelOverride?.user_login ?? currentStream?.user_login}
                isLoadingEmotes={isLoadingEmotes}
                gifs={!primaryRestriction}
                onInsert={insertFromPicker}
                images={provider !== 'tiktok'}
                onPopOut={popOutEmotes ? popOutFromPicker : undefined}
                // The overlay this opens is scoped to a Twitch user id, so it
                // only ever made sense on a Twitch pane.
                onManageEmotes={isTwitch ? manageEmotesFromPicker : undefined}
                // The menu's Commands section: every command, with the ones
                // this channel does not allow you dimmed and locked.
                commands={pickerCommands}
                collectionRequest={collectionAsk}
              />

              {/* While the message cheers: what Send will spend, live, and a
                  way to take the cheer out. Send is the yes. */}
              {isTwitch && !primaryRestriction && (
                <CheerBar
                  channelLogin={channelOverride?.user_login ?? currentStream?.user_login}
                  channelId={channelOverride?.user_id ?? currentStream?.user_id}
                  text={messageInput}
                  onSetText={setComposerText}
                />
              )}
              <AnimatePresence>
                {showCommandAutocomplete && (
                  <CommandAutocomplete
                    commands={matchingCommands}
                    selectedIndex={commandSelectedIndex}
                    onSelect={(cmd) => insertCommand(cmd)}
                    onSelectedIndexChange={setCommandSelectedIndex}
                  />
                )}
              </AnimatePresence>
              {keptSurfaces}
              {/* /nuke dry run. Transient — it only exists while the command is
                  in the box, so it can't add permanent height to this shelf. */}
              {nukePreview && (
                <div className={`${COMPOSER_STRIP} pr-3`} style={COMPOSER_STRIP_STYLE}>
                  <Lightning
                    size={16}
                    weight="bold"
                    aria-hidden
                    className={`shrink-0 ${nukePreview.messages > 0 ? 'text-warning' : 'text-textSecondary'}`}
                  />
                  <span className="min-w-0 flex-1 text-[12.5px] leading-[18px] text-textSecondary">
                    {nukePreview.messages === 0 ? (
                      t('chat-widget-nuke-empty')
                    ) : (
                      <Rich
                        id="chat-widget-nuke-preview"
                        args={{
                          action: nukePreview.action,
                          messages: fmt.number(nukePreview.messages),
                          messageCount: nukePreview.messages,
                          users: fmt.number(nukePreview.users),
                          userCount: nukePreview.users,
                        }}
                        tags={{ n: (content) => <span className="text-warning font-semibold">{content}</span> }}
                      />
                    )}
                  </span>
                </div>
              )}
              {threadDrawer}
              {replyingTo && !isResubMode && !isWatchStreakMode && (
                <ReplyContextCard
                  username={replyingTo.shownName ?? replyingTo.username}
                  color={replyingTo.color}
                  row={replyingTo.row}
                  source={replyingTo.source}
                  onCancel={cancelReply}
                />
              )}
              {/* A line Twitch refused, back in the box: why, once, with the
                  way forward. Gone once the text is edited or sent. */}
              {refusedNote &&
                refusedNote.key === panelChannelKey &&
                messageInput.trim() === refusedNote.text.trim() &&
                !isResubMode &&
                !isWatchStreakMode && (
                  <div className="mb-1.5 flex items-center gap-1.5 px-1 text-[12px]" role="alert">
                    <WarningCircle size={13} weight="fill" className="shrink-0 text-warning" aria-hidden />
                    <span className="min-w-0 flex-1 text-textSecondary">{t('chat-widget-not-sent', { reason: refusedNote.reason })}</span>
                    <span className="text-textMuted" aria-hidden>·</span>
                    <button
                      type="button"
                      onClick={() => void handleSendMessage()}
                      disabled={(pacedLine && twitchWait > 0) || !!composerRestriction || !isConnected}
                      className="shrink-0 px-1 font-semibold text-accent hover:opacity-80 disabled:opacity-50"
                    >
                      {t('chat-widget-send-again')}
                    </button>
                  </div>
                )}
              {composerEmotes.length > 0 && !composerHidden && (
                <div
                  aria-label={t('chat-widget-typed-emotes')}
                  className="mb-1.5 flex items-center gap-1.5 flex-wrap px-2 py-1 rounded-lg border border-borderSubtle/60 bg-glass-raised/85"
                >
                  {composerEmotes.map(({ emote, key }) => {
                    const blurComposerEmote = Boolean(
                      settings.chat_design?.blur_unlisted_7tv_emotes && emote.isUnlisted,
                    );
                    return (
                      <Tooltip
                        key={key}
                        content={blurComposerEmote ? t('chat-widget-unlisted-emote', { name: emote.name }) : emote.name}
                        side="top"
                      >
                        {blurComposerEmote ? (
                          <span className="inline-flex items-center justify-center overflow-hidden rounded ring-1 ring-textPrimary/15">
                            <img
                              src={emote.localUrl || emote.url}
                              alt={emote.name}
                              className="h-5 w-auto max-w-[44px] object-contain blur-[5px] scale-105"
                              loading="lazy"
                            />
                          </span>
                        ) : (
                          <img
                            src={emote.localUrl || emote.url}
                            alt={emote.name}
                            className="h-5 w-auto max-w-[44px] object-contain"
                            loading="lazy"
                          />
                        )}
                      </Tooltip>
                    );
                  })}
                </div>
              )}

              {/* VOD chat source toggle. Uses the app's standard segmented control
                  (recessed track + sliding thumb) so it matches Settings and the
                  rest of the app instead of a one-off style. */}
              {isVodReplay && (
                <div className="mb-2">
                  <SegmentedSelect
                    fullWidth
                    value={chatMode}
                    onChange={(v) => setVodReplayShowing(v)}
                    options={[
                      { value: 'replay', label: t('chat-widget-vod-chat') },
                      { value: 'live', label: t('chat-widget-live-chat') },
                    ]}
                  />
                </div>
              )}

              {/* In a narrow chat column the tools compress in place so the
                  field keeps a usable width (utils/composerNarrow.ts). */}
              {!composerHidden && composerRestriction && (
                <div className="sn-barrier-bar mb-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs tabular-nums" data-composer-barrier="">
                  <p id={restrictionNoticeId} className="min-w-0 flex-1 leading-snug text-warning">
                    {composerRestriction}
                    {chatRestriction && <TimeoutDetails notice={chatRestriction} />}
                  </p>
                  {modeSummary.secondaryModes.length > 0 && roomState?.modes && (
                    <Tooltip content={<RoomModeDetails view={roomState.modes} />} side="top">
                      <span className="inline-flex flex-wrap items-center gap-1" data-barrier-secondary-modes="">
                        {modeSummary.secondaryModes.map((mode) => (
                          <span key={mode.kind} className="sn-barrier-mode-pill">
                            {mode.short}
                          </span>
                        ))}
                      </span>
                    </Tooltip>
                  )}
                  {canFollowToUnlock && (
                    <button
                      type="button"
                      onClick={() => void handleBarrierFollow()}
                      disabled={barrierFollowing}
                      data-barrier-follow=""
                      className="sn-barrier-follow-btn"
                    >
                      {barrierFollowing ? t('room-mode-following-cta') : t('room-mode-follow-cta')}
                    </button>
                  )}
                </div>
              )}
              {!composerHidden && (
              <div
                ref={trackComposerWidth}
                className="sn-composer-row flex items-center gap-2 min-w-0"
                // The empty box may teach again once focus leaves the
                // composer row (Send, the deck and the tools are part of it).
                onBlur={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                    setHintEngaged((prev) => nextHintEngaged(prev, messageInput, true));
                  }
                }}
              >
                {/* The channel wallet: points and bits, balances on the
                    button or on hover. While the watched channel has a bonus
                    chest ready and auto-collect is off, it becomes the claim
                    control. Stays visible while a chest is waiting even if the
                    balance is hidden, so hiding the number never costs you
                    points. */}
                {currentStream && (walletHasAny(walletPoints, channelState?.bits) || chestWaiting) && (showPointsBalance || chestWaiting) && (
                  <WalletFace
                    key={currentStream.user_login}
                    points={walletPoints}
                    bits={channelState?.bits}
                    mode={pointsBalanceInline ? 'always' : 'hover'}
                    gains={walletGains}
                    hideBitsBalance={look.hideBitsBalance}
                    open={showChannelPointsMenu}
                    onToggle={() => setShowChannelPointsMenu(!showChannelPointsMenu)}
                    chest={
                      availableClaim && chestWaiting
                        ? { onClaim: () => claimWatchedChest(availableClaim.id, availableClaim.channelId), claiming: claimingChest }
                        : null
                    }
                    buttonRef={pointsButtonRef}
                  />
                )}
                {/* Tools: what you can do to the channel (drops, polls and
                    predictions, chat modes, moderation) behind one button that
                    shows only when something applies here. currentStream is
                    synthesized from channelOverride in a MultiChat pane, so the
                    ids are this pane's channel, not the main window's. */}
                {currentStream && (toolSections.any || modRoomEligible) && (
                  <ChannelToolsMenu
                    broadcasterId={currentStream.user_id}
                    channelLogin={currentStream.user_login}
                    isBroadcaster={!!isBroadcaster}
                    canModerate={toolSections.moderate}
                    canRunPolls={toolSections.polls}
                    onStartPoll={(kind) => openManagerBuilder(kind)}
                    pollBuilderOpen={!!composerKind || !!managerPanel || !!managerWindow}
                    manager={streamManager.view}
                    managerError={streamManager.error}
                    onRetryManager={() => void streamManager.refresh()}
                    onOpenManager={(kind) => openManagerPanel(kind)}
                    onOpenWindow={(page) => openManagerWindow(page)}
                    onOpenChange={setToolsMenuOpen}
                    drops={dropsTool}
                    modRoom={
                      modRoomEligible
                        ? {
                            eligible: true,
                            active: false,
                            unread: modRoomUnread,
                            mentions: modRoomMentions,
                            onOpen: () => setActiveView('modroom'),
                          }
                        : undefined
                    }
                    roomState={roomState}
                  />
                )}
                {/* Input container with emoji button inset on the left and
                    the room's chat-mode chip inset on the right. */}
                <div className="sn-composer-field relative flex-1 min-w-0 flex items-center">
                  {showMentionAutocomplete && (
                    <MentionAutocomplete
                      users={mentionMatchesIn(
                        mentionRoom,
                        mentionQuery,
                        mentionStartPosition !== null && messageInput.charAt(mentionStartPosition) === ' ',
                      )}
                      selectedIndex={mentionSelectedIndex}
                      onSelect={(user) => insertMention(user)}
                      onSelectedIndexChange={setMentionSelectedIndex}
                    />
                  )}
                  {/* Emote list (":" plus a letter or digit, or Tab) */}
                  <AnimatePresence>
                    {emoteList &&
                      (emoteList.rows.length > 0 ||
                        !emoteList.ready ||
                        (emoteList.source === 'tab' && !emoteList.pending)) &&
                      !showMentionAutocomplete &&
                      !showCommandAutocomplete && (
                      <EmoteSearchList
                        id={emoteListId}
                        query={emoteList.query}
                        rows={emoteList.rows}
                        total={emoteList.total}
                        ready={emoteList.ready}
                        selectedIndex={emoteList.selected}
                        onSelect={insertEmoteFromList}
                        onSelectedIndexChange={(i) => setEmoteList((prev) => (prev ? { ...prev, selected: i } : prev))}
                        onSwitchToCarousel={emoteList.source === 'tab' ? () => switchEmoteTabStyle('carousel') : undefined}
                      />
                    )}
                  </AnimatePresence>
                  <AnimatePresence>
                    {emoteTabState && !emoteList && !showMentionAutocomplete && !showCommandAutocomplete && (
                      <EmoteAutocomplete
                        current={emoteTabState.matches[emoteTabState.index]}
                        backwards={emoteTabState.matches.slice(Math.max(0, emoteTabState.index - 3), emoteTabState.index)}
                        forwards={emoteTabState.matches.slice(emoteTabState.index + 1, emoteTabState.index + 4)}
                        onSwitchToList={() => switchEmoteTabStyle('list')}
                      />
                    )}
                  </AnimatePresence>
                  <div
                    {...composerShellLook({
                      watchStreak: isWatchStreakMode,
                      commandValid: commandState.isValid,
                      isCommand: commandState.isCommand,
                      replyTint: replyingTo && !isResubMode ? replyTint(replyingTo.row?.color || replyingTo.row?.tags?.color) : undefined,
                    })}
                  >
                    <div className="relative flex w-full items-center">
                      <ComposerDeck
                        showButton={showEmoteButton && !chatRestriction}
                        open={showEmotePicker}
                        room={emoteMatchTarget.channel ? { provider, channel: emoteMatchTarget.channel } : null}
                        smiley={smiley.currentSmiley}
                        label={isTwitch ? t('chat-widget-deck-twitch') : t('chat-widget-deck-other')}
                        slash
                        gifs={gifsOffered && !emoteOnlyRoom}
                        text={messageInput}
                        gate={hintGate}
                        layerClassName="text-sm leading-[1.4] sn-composer-hint"
                        layerStyle={{
                          paddingTop: composerVertical.paddingTop,
                          paddingBottom: composerVertical.paddingBottom,
                          paddingLeft: composerPaddingLeft,
                          paddingRight: 'var(--sn-room-pad, 12px)',
                          ...(composerFontSizePx ? { fontSize: `${composerFontSizePx}px` } : {}),
                        }}
                        buttonRef={emoteButtonRef}
                        onClick={() => {
                          const nextOpen = !showEmotePicker;
                          if (nextOpen && isTwitch && emotes && emotes.twitch.length <= 15) {
                            Logger.warn('[ChatWidget] Detected fallback emotes only. Retrying fetch before opening picker...');
                            if (currentStream) {
                              loadEmotes(currentStream.user_login, currentStream.user_id);
                            }
                          }
                          if (nextOpen) {
                            closeEmoteList();
                          }
                          setShowEmotePicker(nextOpen);
                          if (nextOpen && !IS_MOBILE) {
                            inputRef.current?.focus({ preventScroll: true });
                          }
                        }}
                        onShiftClickMoment={canMomentSend ? handleShiftClickMoment : undefined}
                        onMouseLeave={smiley.cycleEmoteSmiley}
                      />
                      {showSendAsPicker && (
                        <div className="absolute left-8 top-1/2 -translate-y-1/2 z-10">
                          <SendAsPicker />
                        </div>
                      )}
                      {remindOverlayActive && (
                        <div
                          ref={remindBackdropRef}
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 overflow-hidden whitespace-pre-wrap break-words text-sm leading-[1.4]"
                          style={{
                            paddingTop: composerVertical.paddingTop,
                            paddingBottom: composerVertical.paddingBottom,
                            paddingLeft: composerPaddingLeft,
                            paddingRight: 'var(--sn-room-pad, 12px)',
                            color: 'var(--color-text-primary)',
                            wordSpacing: '0.4em',
                            ...(composerFontSizePx ? { fontSize: `${composerFontSizePx}px` } : {}),
                          }}
                        >
                          {remindOverlay!.map((s, i) =>
                            s.chip ? (
                              <span key={i} style={remindChipStyle(s.kind)}>{s.text}</span>
                            ) : (
                              <span key={i}>{s.text}</span>
                            ),
                          )}
                        </div>
                      )}
                      <textarea
                        id="chat-compose-input"
                        ref={inputRef}
                        value={messageInput}
                        onChange={handleInputChange}
                        onKeyDown={handleKeyPress}
                        aria-describedby={composerRestriction ? restrictionNoticeId : undefined}
                        aria-autocomplete="list"
                        aria-expanded={!!emoteList && emoteList.rows.length > 0}
                        aria-controls={emoteList ? emoteListId : undefined}
                        aria-activedescendant={
                          emoteList && emoteList.rows.length > 0 ? emoteOptionId(emoteListId, emoteList.selected) : undefined
                        }
                        onPaste={(e) => void handlePaste(e)}
                        onFocus={() => {
                          composerFocusedRef.current = true;
                          clearBlurHides();
                          warmSpellcheck();
                        }}
                        onSelect={handleInputSelect}
                        spellCheck={false}
                        data-spellcheck={spellcheckEnabled ? 'true' : undefined}
                        data-spellcheck-emotes={spellEmoteKey ?? undefined}
                        onScroll={(e) => {
                          if (remindBackdropRef.current) {
                            remindBackdropRef.current.scrollTop = e.currentTarget.scrollTop;
                            remindBackdropRef.current.scrollLeft = e.currentTarget.scrollLeft;
                          }
                          if (spellUnderlayRef.current) {
                            spellUnderlayRef.current.scrollTop = e.currentTarget.scrollTop;
                            spellUnderlayRef.current.scrollLeft = e.currentTarget.scrollLeft;
                          }
                        }}
                        placeholder={visiblePlaceholder}
                        data-placeholder-wide={visiblePlaceholder}
                        data-placeholder-narrow={visiblePlaceholderNarrow}
                        data-hint-layer={hintGate.layer ? '' : undefined}
                        // glass-exempt: the input is clear on purpose; the enclosing shell carries the glass-input surface.
                        {...(() => {
                          const inputLook = composerInputLook({
                            remindOverlay: remindOverlayActive,
                            watchStreak: isWatchStreakMode,
                            commandValid: commandState.isValid,
                            isCommand: commandState.isCommand,
                            paddingLeft: composerPaddingLeft,
                            inShell: true,
                            fontSizePx: composerFontSizePx ?? 14,
                            compactBottom: showLengthCounter,
                          });
                          return {
                            ...inputLook,
                            style: {
                              ...inputLook.style,
                              ...(composerFontSizePx ? { fontSize: `${composerFontSizePx}px` } : {}),
                            },
                          };
                        })()}
                        rows={1}
                        disabled={isInputDisabled}
                        onBlur={(e) => {
                          if (!e.currentTarget.disabled) composerFocusedRef.current = false;
                          clearBlurHides();
                          blurHideTimersRef.current.push(
                            window.setTimeout(() => setShowMentionAutocomplete(false), 150),
                            window.setTimeout(() => setShowCommandAutocomplete(false), 150),
                          );
                          setEmoteTabState(null);
                          if (emoteList) closeEmoteList();
                        }}
                      />
                      {look.roomModesChip && <RoomModeIndicator view={look.roomModesChip} />}
                      {spellRanges.length > 0 && (
                        <SpellcheckUnderlay
                          innerRef={spellUnderlayRef}
                          text={messageInput}
                          ranges={spellRanges}
                          className="text-sm leading-[1.4]"
                          style={{
                            border: 0,
                            paddingTop: composerVertical.paddingTop,
                            paddingBottom: composerVertical.paddingBottom,
                            paddingLeft: composerPaddingLeft,
                            paddingRight: 'var(--sn-room-pad, 12px)',
                            ...(composerFontSizePx ? { fontSize: `${composerFontSizePx}px` } : {}),
                          }}
                        />
                      )}
                    </div>
                    {showLengthCounter && (
                      <div
                        data-composer-length-footer=""
                        onMouseDown={(e) => {
                          e.preventDefault();
                          inputRef.current?.focus({ preventScroll: true });
                        }}
                        className="flex shrink-0 select-none items-center justify-end px-3 pb-1.5 pt-0.5 text-[10px] leading-none tabular-nums text-textSecondary/70"
                      >
                        <span className={composerLength > CHAT_MESSAGE_LIMIT ? 'text-error' : ''}>
                          {composerLength}/{CHAT_MESSAGE_LIMIT}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
                <Tooltip
                  content={
                    !chatRestriction && hardModeBlocked && composerRestriction
                      ? composerRestriction
                      : isWatchStreakMode
                        ? t('chat-widget-share-streak')
                        : slowRemaining > 0
                          ? t('chat-widget-slow-mode-tip', { seconds: slowRemaining })
                          : composerCheer
                            ? t('chat-widget-cheer', { count: composerCheer.total, shown: fmt.number(composerCheer.total) })
                            : t('chat-widget-send-message')
                  }
                  side="top"
                >
                <ComposerSendButton
                  onClick={() => handleSendMessage()}
                  restricted={!!chatRestriction}
                  locked={!chatRestriction && !!hardModeBlocked}
                  aria-describedby={composerRestriction ? restrictionNoticeId : undefined}
                  aria-label={composerCheer ? t('chat-widget-cheer', { count: composerCheer.total, shown: fmt.number(composerCheer.total) }) : undefined}
                  disabled={(!messageInput.trim() && !isWatchStreakMode && !isResubMode) || isInputDisabled || (pacedLine && twitchWait > 0) || (!!composerCheer && composerCheer.problems.length > 0)}
                  ready={!!messageInput.trim() || isWatchStreakMode || isResubMode}
                  watchStreak={isWatchStreakMode}
                  resub={isResubMode}
                  commandValid={commandState.isValid}
                  replyTint={replyingTo && !isResubMode ? replyTint(replyingTo.row?.color || replyingTo.row?.tags?.color) : undefined}
                  cheerIconUrl={!chatRestriction && !isWatchStreakMode ? composerCheer?.icon_url : null}
                  slowRemaining={slowRemaining}
                  slowTotal={Math.max(slowSeconds, slowPeak)}
                  slowCountLabel={t('chat-widget-send-again-in', { count: slowRemaining })}
                  launchTick={sendLaunchTick}
                />
                </Tooltip>
              </div>
              )}
            </div>
            {!isConnected && <p className="text-xs text-yellow-400 mt-2">{t('chat-widget-not-connected')}</p>}
            {/* Why Twitch sends are off, beside the same sign-in Home runs.
                Main app only, like the connect chips below. */}
            {isMainSurface && twitchSignInOwedFor && (
              <div className="mt-2 flex items-center justify-end gap-2.5">
                <span className="min-w-0 text-right text-[11px] leading-[14px] text-textMuted">
                  {signInReasonText(twitchSignInOwedFor, t)}
                </span>
                <PlatformLoginButton
                  provider="twitch"
                  onClick={() => void useAppStore.getState().loginToTwitch()}
                  label={t('chat-connect-narrow')}
                  size="sm"
                />
              </div>
            )}
            {isMainSurface && twitchSignedOut && !twitchSignInOwedFor && (
              <div className="mt-2 flex items-center justify-end gap-2.5">
                <span className="min-w-0 text-right text-[11px] leading-[14px] text-textMuted">
                  {t('chat-signin-twitch-to-chat')}
                </span>
                <PlatformLoginButton
                  provider="twitch"
                  onClick={() => void useAppStore.getState().loginToTwitch()}
                  label={t('chat-connect-narrow')}
                  size="sm"
                />
              </div>
            )}
            {/* Connect chips only in the MAIN app — either watching Twitch (no
                override at all) or watching a provider stream in the main window
                (`context: 'main'`). In a MultiChat popout sign-in lives in Account
                Connections, so the chat space stays clean. */}
            {/* Both chips run the SAME connect the Accounts panel runs: `kick_connect`
                alone takes only the OAuth token, which would leave you "Connected"
                with a permanently empty Following list. */}
            {isMainSurface && provider === 'kick' && !kickConnected && (
              <div className="mt-2 flex justify-end">
                <PlatformAccountChip
                  connected={kickConnected}
                  onConnect={() => void connectPlatformAccount('kick')}
                />
              </div>
            )}
            {isMainSurface && provider === 'youtube' && !youtubeConnected && youtubeCanSignIn && (
              <div className="mt-2 flex justify-end">
                <PlatformAccountChip
                  provider="youtube"
                  connected={youtubeConnected}
                  onConnect={() => void connectPlatformAccount('youtube')}
                />
              </div>
            )}
            {isMainSurface && provider === 'tiktok' && !tiktokConnected && tiktokCanSignIn && (
              <div className="mt-2 flex justify-end">
                <PlatformAccountChip
                  provider="tiktok"
                  connected={tiktokConnected}
                  onConnect={() => void connectPlatformAccount('tiktok')}
                />
              </div>
            )}
          </div>
        </div>
        ))}
      </div>
      {
        selectedUser && (
          <UserProfileCard userId={selectedUser.userId} username={selectedUser.username} displayName={selectedUser.displayName}
            color={selectedUser.color} badges={selectedUser.badges}
            messageHistory={selectedUser.messageHistory}
            onClose={() => { dropCardHold(); setSelectedUser(null); }} position={selectedUser.position}
            isModerator={isModerator}
            viewerIsBroadcaster={!!isBroadcaster}
            broadcasterId={currentStream?.user_id}
            provider={provider}
            onPreFillCommand={preFillCommand} />
        )
      }
    </>
  );
};

const ChatWidget = (props: ChatWidgetProps = {}) => (
  <ChatProfileProvider
    paneOverride={props.profileId}
    onPaneOverrideChange={props.onProfileIdChange}
  >
    <ChatWidgetInner {...props} />
  </ChatProfileProvider>
);

export default ChatWidget;

