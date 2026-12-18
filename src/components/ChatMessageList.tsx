import React, { useRef, useEffect, useLayoutEffect, useCallback, useMemo, useState, memo, cloneElement, type ReactElement } from 'react';
import ChatMessage from './ChatMessage';
import type { ReplyClickContext } from '../utils/chatTriageHelpers';
import HeldMessageRow from './chat/HeldMessageRow';
import OwnSendRow from './chat/OwnSendRow';
import { isHiddenEvent, isModActionRow } from '../utils/chatEvents';
import { calculateChatRowPadding } from '../utils/chatLayoutUtils';
import { useEffectiveChatSettings } from './chat/chatProfileContextStore';
import { observeOffscreen } from '../utils/offscreenPause';
import { EmoteSet } from '../services/emoteService';
import { BackendChatMessage } from '../services/twitchChat';
import { ModerationContext } from '../hooks/useTwitchChat';
import { sameModerationContext } from './chat/moderationTagText';
import { useAppStore } from '../stores/AppStore';
import { useStreamerMode } from '../utils/streamerMode';
import { useChatUserStore } from '../stores/chatUserStore';
import type { ProviderId } from '../types/providers';
import { ScrollbarMarks } from './chat/ScrollbarMarks';
import type { EmoteCardTarget } from '../stores/emoteCardStore';
import { holdChatRow, moderateWithToast, PICKER_EVENT, ROW_HOLD_EVENT, useLineConfig, useModSliderSteps, useSliderConfig, type ModStep } from '../services/moderation';
import { edgesMoved, heldRowMoved, isStill, tapAgain, type Edges, type Tap } from './chat/modPress';
import { armThaw, touchPauseIntent } from './chat/chatHold';
import { lineButtons, type LineButton } from './chat/modLine';
import { bindLineStrips, bindLineWheel, useLineArt, useLineButtons } from './chat/lineArt';
import { collectMarks, FALLBACK_MARK_KINDS } from './chat/scrollbarMarkLayout';
import { spacerScrollTop, supportsOverflowAnchor } from './chat/stackSpacer';
import { IS_MAC, IS_MOBILE } from '../utils/platform';
import { stripesFor, type StripeRow } from '../utils/chatStripes';
import { createHoverPause, hoverBandPx, joinView, newerThan, type ThawCause } from '../utils/hoverPause';
import { useHoverPauseConfig, useHoverPauseInput } from '../hooks/useHoverPause';
import { HoverPauseChip } from './chat/HoverPauseChip';
import { useNewestFirst } from '../hooks/useFirstScreen';
import { sameRepeatEntry, type RepeatEntry } from '../utils/messageRepeat';
import { tsOf } from '../hooks/useBlendedChatSource';
import { decideThreadJoin } from './chat/replyThread';
import { findNearestTimestampIndex } from './multichat/splitSyncScroll';
import { useT } from '../i18n';

export interface ChatListScrollSyncApi {
  scrollToTimestamp: (targetMs: number) => void;
  releaseHoverFreeze: () => void;
  getAnchorTimestamp: () => number | null;
  isAtBottom: () => boolean;
}

/**
 * How many of the newest rows always paint (see MessageRow). Enough to fill
 * a tall chat column at the smallest text size.
 */
const NEWEST_ROWS_PAINTED = 40;

const USER_SCROLL_INPUT_WINDOW_MS = 250;

const FIRST_CHAT_ROWS = 30;

/** On the phone the list meets the player band at its top edge: rows fade in
 *  over 24px there instead of being cut by a hard line. On the list's box, so
 *  the scroller inside keeps its own composited scrolling. */
const PHONE_TOP_FADE: React.CSSProperties = {
  WebkitMaskImage: 'linear-gradient(to bottom, transparent 0, #000 24px)',
  maskImage: 'linear-gradient(to bottom, transparent 0, #000 24px)',
};

/** No slider timeouts yet: one array, so the line's hooks see no change. */
const NO_STEPS: ModStep[] = [];

/** A moderator's one-press buttons on a row: the hover dock's, a held
 *  message's Allow and Deny, and a line's buttons (one strip). The slider grip
 *  is a drag that shows its row before it acts, so it is not one. */
const CONTROL_SELECTOR = '[data-row-dock] button, [data-mod-act] button, [data-mod-line]';

function controlOf(target: EventTarget | null): Element | null {
  return target instanceof Element ? target.closest(CONTROL_SELECTOR) : null;
}

function rowAt(list: Element, x: number, y: number): Element | null {
  const hit = document.elementFromPoint(x, y);
  return hit && list.contains(hit) ? hit.closest('.chat-message-row') : null;
}

function edgesOf(row: Element): Edges {
  const box = row.getBoundingClientRect();
  return { top: box.top, bottom: box.bottom };
}

/** Every row on the list's screen with its edges. The rows are one column, so
 *  a binary search finds the first one reaching below the top. */
function rowsInView(rows: HTMLCollection, top: number, bottom: number): Map<Element, Edges> {
  let lo = 0;
  let hi = rows.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (rows[mid].getBoundingClientRect().bottom > top) hi = mid;
    else lo = mid + 1;
  }
  const view = new Map<Element, Edges>();
  for (let i = lo; i < rows.length; i += 1) {
    const edges = edgesOf(rows[i]);
    if (edges.top >= bottom) break;
    view.set(rows[i], edges);
  }
  return view;
}

/** The last row wholly inside `list`'s box, with its top, or null: what a
 *  frozen view keeps still where the browser has no overflow anchoring. */
function lastRowInView(list: Element, content: Element): { row: HTMLElement; top: number } | null {
  const box = list.getBoundingClientRect();
  let last: { row: HTMLElement; top: number } | null = null;
  for (const [row, edges] of rowsInView(content.children, box.top, box.bottom)) {
    if (row instanceof HTMLElement && edges.top >= box.top && edges.bottom <= box.bottom) last = { row, top: edges.top };
  }
  return last;
}

/** A drawn view held by a press or a hover pause, with the `viewKey` it was taken in. */
interface HeldView {
  key: string;
  rows: (string | BackendChatMessage)[];
}

/**
 * Per-row wrapper carrying the native-virtualization styles, with one
 * exception: a row whose sender has an animated Atmosphere opts OUT of
 * `content-visibility: auto`.
 *
 * Atmosphere members render a perpetually-composited aurora layer behind their
 * message (`.sn-aurora-*` in globals.css — an infinite `transform` animation
 * with `will-change`). Under `content-visibility: auto`, WebView2/Chromium
 * fails to invalidate that composited layer as the row scrolls, stranding a
 * stale paint ghost of the entire row. A fresh ghost is left behind with every
 * new message that scrolls the row upward, so a single message ends up looking
 * like it was sent many times over. Painting these (few) rows normally lets the
 * compositor track their scroll correctly. Plain rows have no composited layer,
 * never ghost, and keep full virtualization.
 */
interface MessageRowProps {
  messageId: string | null;
  userId: string | undefined;
  isModFocus: boolean;
  /** One of the newest rows, which are on screen whenever the list follows. */
  isNewest: boolean;
  /** The tinted row of the alternating backgrounds, fixed per message
   *  (utils/chatStripes). False when the list is not striped. */
  stripe: boolean;
  /** A reply to this row is drawn right under it, joined by a rail. */
  threadDown: boolean;
  /** This reply answers the row right above it (chat/replyThread). */
  joinsAbove: boolean;
  /** The message this reply answers was deleted or its author timed out. */
  replyParentGone: boolean;
  intrinsicSizeCSS: string;
  /** Blended feed: the platform logo ChatMessage draws in the name line. */
  sourceProvider: ProviderId | undefined;
  message: string | BackendChatMessage;
  isHighlighted: boolean;
  moderationContext: ModerationContext | null;
  emotes: EmoteSet | null;
  isModerator?: boolean;
  broadcasterId?: string;
  /** The platform being watched, so a row from one of the streamer's OTHER
   *  platforms can be told apart from this channel's own. */
  homeProvider?: ProviderId;
  /** The line buttons, one shared array for every row (null when off). */
  modLine: LineButton[] | null;
  repeat?: RepeatEntry;
  onUsernameClick: ChatMessageListProps['onUsernameClick'];
  onReplyClick: ChatMessageListProps['onReplyClick'];
  onMessageCopy?: ChatMessageListProps['onMessageCopy'];
  onEmoteRightClick: ChatMessageListProps['onEmoteRightClick'];
  onEmoteOpen?: ChatMessageListProps['onEmoteOpen'];
  onUsernameRightClick: ChatMessageListProps['onUsernameRightClick'];
  onBadgeClick: ChatMessageListProps['onBadgeClick'];
}

// Mirrors chatMessageAreEqual's rules for the shared props, so the row-level
// memo never suppresses a repaint the inner comparator would allow. The
// message rule replicates its string branch exactly: a string on EITHER side
// re-renders (own-echo upgrade, repaintOwnBadges/Color and the id-stamp all
// swap same-id string values in place), and reference-unequal objects are
// equal only when both ids exist and match. Callbacks are ignored, same
// contract as chatMessageAreEqual.
const messageRowAreEqual = (prev: MessageRowProps, next: MessageRowProps): boolean => {
  if (prev.messageId !== next.messageId) return false;
  if (prev.userId !== next.userId) return false;
  if (prev.isModFocus !== next.isModFocus) return false;
  if (prev.isNewest !== next.isNewest) return false;
  if (prev.stripe !== next.stripe) return false;
  if (prev.threadDown !== next.threadDown) return false;
  if (prev.joinsAbove !== next.joinsAbove) return false;
  if (prev.replyParentGone !== next.replyParentGone) return false;
  if (prev.intrinsicSizeCSS !== next.intrinsicSizeCSS) return false;
  if (prev.sourceProvider !== next.sourceProvider) return false;
  if (prev.message !== next.message) {
    if (typeof prev.message === 'string' || typeof next.message === 'string') return false;
    if (!prev.message.id || !next.message.id) return false;
    if (prev.message.id !== next.message.id) return false;
    // Same row re-stamped by Rust with new segments (see chatMessageAreEqual).
    if (prev.message.segments !== next.message.segments) return false;
    // A held AutoMod row folds in place once decided.
    if (prev.message.automodHeld !== next.message.automodHeld) return false;
    // An own line's send state (Sending, May not have posted, Not sent).
    if (prev.message.own_send !== next.message.own_send) return false;
    if (prev.message.timestamp !== next.message.timestamp) return false;
  }
  if (prev.isHighlighted !== next.isHighlighted) return false;
  if (!sameModerationContext(prev.moderationContext, next.moderationContext)) return false;
  if (prev.emotes !== next.emotes) return false;
  if (prev.isModerator !== next.isModerator) return false;
  if (prev.broadcasterId !== next.broadcasterId) return false;
  if (prev.homeProvider !== next.homeProvider) return false;
  if (prev.modLine !== next.modLine) return false;
  if (!sameRepeatEntry(prev.repeat, next.repeat)) return false;
  return true;
};

const MessageRow = memo(function MessageRow({
  messageId,
  userId,
  isModFocus,
  isNewest,
  stripe,
  threadDown,
  joinsAbove,
  replyParentGone,
  intrinsicSizeCSS,
  sourceProvider,
  message,
  isHighlighted,
  moderationContext,
  emotes,
  isModerator,
  broadcasterId,
  homeProvider,
  modLine,
  repeat,
  onUsernameClick,
  onReplyClick,
  onMessageCopy,
  onEmoteRightClick,
  onEmoteOpen,
  onUsernameRightClick,
  onBadgeClick,
}: MessageRowProps) {
  const atmospheresInChat = useAppStore((s) => s.settings.chat_design?.show_chat_atmospheres) !== false;
  const hasAtmosphere = useChatUserStore((s) => {
    if (!userId || !atmospheresInChat) return false;
    const u = s.users.get(userId);
    // Cologne rows carry the same animated composited wash as an Atmosphere, so
    // they need the same always-paint treatment to dodge the ghost bug.
    return !u?.themeHiddenInChat && !!(u?.atmosphereId || u?.cologne);
  });
  // Native virtualization for normal rows. Atmosphere rows paint always to
  // dodge the content-visibility compositing-ghost bug (see above). The newest
  // rows paint always too: a row lands below the fold, and under `auto` it is
  // laid out at the size hint until the browser marks it relevant, so a
  // wrapped row arrived at the hint and grew a frame later, jolting the list
  // a second time while the row slid in. They are on screen whenever the list
  // follows, so skipping them never saved anything.
  const paintAlways = hasAtmosphere || isNewest;
  const style = useMemo(
    () => ({
      contentVisibility: paintAlways ? ('visible' as const) : ('auto' as const),
      // Off-screen size hint, computed per-user from font size and spacing.
      // Set on rows that paint always too: it takes no part in their layout,
      // but its `auto` makes the browser remember each row's real height, so a
      // row leaving the newest few keeps its height instead of dropping to the
      // hint (paused chat jumped by one row per arrival).
      containIntrinsicBlockSize: intrinsicSizeCSS,
    }),
    [paintAlways, intrinsicSizeCSS],
  );
  // An Atmosphere or Cologne row paints always (above), so its infinite wash
  // would keep animating while scrolled out of the list. The observer marks it
  // off-screen and globals.css pauses the wash until it scrolls back.
  const rowRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = rowRef.current;
    if (!hasAtmosphere || !el) return;
    return observeOffscreen(el);
  }, [hasAtmosphere]);
  const msgTs = tsOf(message);
  return (
    <div
      ref={rowRef}
      data-message-id={messageId || undefined}
      data-msg-ts={msgTs > 0 ? String(msgTs) : undefined}
      data-stripe={stripe ? '' : undefined}
      // The row's own order (badges, name, body) is left to right whatever a
      // chatter types; their text is isolated inside it (ChatMessage).
      dir="ltr"
      className={`chat-message-row${isModFocus ? ' is-mod-focus' : ''}${
        typeof message !== 'string' && message.metadata?.from_backfill ? ' is-backfill' : ''
      }`}
      style={style}
    >
      {typeof message !== 'string' && message.automodHeld ? (
        <HeldMessageRow row={message.automodHeld} />
      ) : (
      <ChatMessage
        message={message}
        onUsernameClick={onUsernameClick}
        onReplyClick={onReplyClick}
        onMessageCopy={onMessageCopy}
        isHighlighted={isHighlighted}
        moderationContext={moderationContext}
        onEmoteRightClick={onEmoteRightClick}
        onEmoteOpen={onEmoteOpen}
        onUsernameRightClick={onUsernameRightClick}
        onBadgeClick={onBadgeClick}
        emotes={emotes}
        isModerator={isModerator}
        broadcasterId={broadcasterId}
        homeProvider={homeProvider}
        sourceMark={sourceProvider}
        modLine={modLine}
        repeat={repeat}
        thread={threadDown || joinsAbove || replyParentGone ? { down: threadDown, joinsAbove, parentGone: replyParentGone } : undefined}
      />
      )}
      {typeof message !== 'string' && message.own_send && <OwnSendRow rowId={message.id} own={message.own_send} />}
    </div>
  );
}, messageRowAreEqual);

interface ChatMessageListProps {
  messages: (string | BackendChatMessage)[];
  /** A quiet line in the middle while there are no rows ("No recent messages"
   *  once the join's history answered with none). Gone with the first row. */
  emptyNote?: string | null;
  /**
   * Bump this whenever the feed changed. It is not read in the body — it exists
   * purely so this component's `memo` has a reliable change signal.
   *
   * Keep it. The store now writes a fresh array on every change (copy-on-write,
   * see chatConnectionStore), so `messages` identity is a valid signal too;
   * the token is the channel-wide one and also covers moderation-mark and
   * meta changes that are not list props. Use the channel's `renderToken`
   * from ChannelChatSnapshot.
   */
  renderToken: number;
  isPaused: boolean;
  onScroll: (distanceToBottom: number, isUserScroll: boolean) => void;
  // Fired the instant a real user scroll-up gesture is detected (wheel/touch/
  // keyboard), BEFORE any scroll event or distance threshold. This is the
  // reliable pause signal in fast chats — it never depends on out-racing the
  // auto-scroll snap-back, and it is naturally immune to layout jolts (a tall
  // message moves the scrollbar but never emits a wheel event). `deliberate`:
  // a press that means pause (the scrollbar, a reason picker), which skips the
  // host's settle windows; those are for wheel inertia and layout settling.
  // `unseen`: when the gesture ended a hover pause, the rows that came during
  // it and now sit below the reader, which the host's "N new" counts.
  onPauseIntent?: (opts?: { deliberate?: boolean; unseen?: number }) => void;
  /** Resume to live, as the Chat Paused button does. Called when a reason
   *  picker that paused chat closes and nobody paused it since. */
  onResumeIntent?: () => void;
  onHeldRowMoved?: () => void;
  /** Phones whose rows take sideways swipes: the swipe's ratio while one could still start on
   *  the touch, so a sideways drag never pauses chat (`touchPauseIntent`). Absent everywhere else,
   *  where any downward move pauses. */
  touchPauseRatio?: () => number | undefined;
  onUsernameClick?: (
    userId: string,
    username: string,
    displayName: string,
    color: string,
    badges: Array<{ key: string; info: Record<string, unknown> }>,
    event: React.MouseEvent
  ) => void;
  onReplyClick?: (parentMsgId: string, context?: ReplyClickContext) => void;
  onMessageCopy?: (content: string) => void;
  onEmoteRightClick: (emoteName: string) => void;
  /** The phone's emote sheet (ChatMessage `onEmoteOpen`). Must keep one identity: rows ignore a
   *  new callback. */
  onEmoteOpen?: (shown: EmoteCardTarget, stack: EmoteCardTarget[]) => void;
  onUsernameRightClick?: (messageId: string, username: string) => void;
  onBadgeClick?: (badgeKey: string, badgeInfo: Record<string, unknown>) => void;
  highlightedMessageId: string | null;
  /** Message id with the persistent keyboard-moderation focus ring (or null). */
  modFocusId?: string | null;
  deletedMessageIds: Set<string>;
  // Messages whose IDs are in this set are filtered out entirely (rendered
  // nothing). Used by /clearmessages for visual-only chat clears, distinct
  // from `deletedMessageIds` which renders moderation context (strikethrough).
  hiddenMessageIds?: Set<string>;
  clearedUserContexts: Map<string, { context: ModerationContext; affectedMessageIds: Set<string> }>;
  emotes: EmoteSet | null;
  getMessageId: (message: string | BackendChatMessage) => string | null;
  isModerator?: boolean;
  broadcasterId?: string;
  /** The platform being watched, so a row from one of the streamer's OTHER
   *  platforms can be told apart from this channel's own. */
  homeProvider?: ProviderId;
  /** Blended view: mark each row with its source platform (a provider-colored
   *  left stripe), so a merged multi-source feed shows where each message is from.
   *  Off everywhere else, so normal single-source chat is untouched. */
  showSource?: boolean;
  /** Something above this list already cleared the floating header, so it must
   *  not reserve that space a second time. */
  headerSpaceReserved?: boolean;
  /** How tall the floating header over this list is, measured by the host (a
   *  hype train makes it much taller). Defaults to the plain header's 40px. */
  headerInset?: number;
  /** Ids of this channel's pinned messages, for the scrollbar's pinned marks. */
  pinnedIds?: ReadonlySet<string>;
  /** Filled with this list's eased scroll to the live bottom. Call it in the
   *  same handler that un-pauses, before the re-render pins the list. */
  scrollToBottomRef?: React.RefObject<(() => void) | null>;
  /** This list offers hover pause (SN-299): while the viewer has it on, the
   *  list holds still under a moving mouse (utils/hoverPause.ts). Desktop
   *  owners pass it; phones and clip chat do not. */
  hoverPause?: boolean;
  /** Offered but taking no input right now (the overlay's click-through): the
   *  band stays, so nothing moves, and nothing freezes. */
  hoverPauseOff?: boolean;
  /** What this list shows (channel, filter, local views, replay or merged
   *  feed). A change ends a hover pause at once, so another view's rows never
   *  stay drawn. */
  viewKey?: string | null;
  /** Filled with "is this message id drawn now", for an owner's jump to a row
   *  a long hover pause still shows after the store trimmed it. */
  drawnRef?: React.RefObject<((id: string) => boolean) | null>;
  repeatMap?: ReadonlyMap<string, RepeatEntry>;
  scrollSyncRef?: React.RefObject<ChatListScrollSyncApi | null>;
  onUserScrollTimestamp?: (anchorTs: number | null, atBottom: boolean) => void;
}

/**
 * Scrollable chat message container. Virtualization is CSS `content-visibility: auto`,
 * with no JavaScript height estimation or measurement.
 */
const ChatMessageList = memo(function ChatMessageList({
  messages: allMessages,
  emptyNote,
  isPaused,
  onScroll,
  onPauseIntent,
  onResumeIntent,
  onHeldRowMoved,
  touchPauseRatio,
  onUsernameClick,
  onReplyClick,
  onMessageCopy,
  onEmoteRightClick,
  onEmoteOpen,
  onUsernameRightClick,
  onBadgeClick,
  highlightedMessageId,
  modFocusId,
  hiddenMessageIds,
  deletedMessageIds,
  clearedUserContexts,
  emotes,
  getMessageId,
  isModerator,
  broadcasterId,
  homeProvider,
  showSource,
  headerSpaceReserved,
  headerInset,
  pinnedIds,
  scrollToBottomRef,
  hoverPause,
  hoverPauseOff,
  viewKey,
  drawnRef,
  repeatMap,
  scrollSyncRef,
  onUserScrollTimestamp,
}: ChatMessageListProps) {
  const t = useT();
  const liveMessages = useNewestFirst(allMessages, FIRST_CHAT_ROWS, 'chat', highlightedMessageId !== null);
  // The spacer at the top of the list: how much of it the floating chrome (the
  // header, the top-of-chat stack) covers. A host that measured it says so with
  // `headerInset`, even when something in flow already cleared the header.
  const topSpace = headerInset ?? (headerSpaceReserved ? 0 : 40);
  // While a moderator presses a mod button, or a row to slide or drag it, the
  // list keeps drawing the rows that were on screen, so nothing moves and
  // nothing is trimmed away however fast chat runs; it catches up to live when
  // the press ends. Chat never pauses on its own: a moderator pauses it the way
  // everyone does, by scrolling up or grabbing the scrollbar. The frozen array
  // is the store's own copy-on-write snapshot, so holding it costs one
  // reference. Everything below draws `messages`.
  //
  // A hover pause (SN-299) holds the same view while the mouse moves over the
  // list (utils/hoverPause.ts). When it ends, the rows that came meanwhile join
  // below the held ones (`joinBase`, `joinView`), the list glides to the
  // bottom, and only then draws live again: nothing above the reader is cut.
  // Both views keep the `viewKey` they were taken in; one that no longer
  // matches is dropped in this render, so another channel, filter or seek
  // draws its own rows at once and an old view never comes back.
  const viewKeyNow = viewKey ?? '';
  const [frozenView, setFrozenView] = useState<HeldView | null>(null);
  const [joinBase, setJoinBase] = useState<HeldView | null>(null);
  if (frozenView !== null && frozenView.key !== viewKeyNow) setFrozenView(null);
  if (joinBase !== null && joinBase.key !== viewKeyNow) setJoinBase(null);
  const frozenRows = frozenView !== null && frozenView.key === viewKeyNow ? frozenView.rows : null;
  const joinRows = joinBase !== null && joinBase.key === viewKeyNow ? joinBase.rows : null;
  const joined = useMemo(
    () => (joinRows ? joinView(joinRows, liveMessages, getMessageId) : null),
    [joinRows, liveMessages, getMessageId],
  );
  const messages = frozenRows ?? joined ?? liveMessages;
  const shownRef = useRef(messages);
  // The latest live rows: a scroll that ends a hover pause counts the rows it
  // joined below the reader against them.
  const liveRef = useRef(liveMessages);
  useLayoutEffect(() => {
    shownRef.current = messages;
    liveRef.current = liveMessages;
  });
  const viewFrozenRef = useRef(false);
  // The view key the held views are taken in (the hover pause's `[viewKey]`
  // layout effect writes it).
  const viewKeyRef = useRef(viewKeyNow);
  // Whether a press holds a row, or a hover pause holds the view. The view
  // thaws when neither does.
  const freezeRef = useRef({ press: false, hover: false });
  const syncFreeze = useCallback(() => {
    const want = freezeRef.current.press || freezeRef.current.hover;
    if (want === viewFrozenRef.current) return;
    viewFrozenRef.current = want;
    setFrozenView(want ? { key: viewKeyRef.current, rows: shownRef.current } : null);
  }, []);
  // Hover pause: the controller (one per list, its timer inside), true exactly
  // while it holds the view frozen, true from its thaw until the joined view is
  // live again (only settleJoin and scrollToBottom move the scroller then), the
  // row a frozen view keeps still on WebKit, and the rows the last scroll thaw
  // joined below the reader.
  const [controller] = useState(() => createHoverPause());
  const hoverFrozenRef = useRef(false);
  const joinedRef = useRef(false);
  const freezeAnchorRef = useRef<{ row: HTMLElement; top: number } | null>(null);
  const lastUnseenRef = useRef(0);
  const settleJoinRef = useRef<(origin: 'start' | 'scroll' | 'landing') => void>(() => {});
  const containerRef = useRef<HTMLDivElement>(null);
  // Last committed scrollTop, updated on every scroll and programmatic write so
  // shrinking topSpace (e.g. closing a pinned message while paused near the
  // bottom) still knows the pre-clamp scrollTop and keeps rows dead still.
  const lastScrollTopRef = useRef<number | null>(null);
  const isAdjustingSpacerRef = useRef(false);
  const spacerAdjustRafRef = useRef<number | null>(null);
  // Changing `paddingTop` on `contentRef` suppresses Chromium CSS scroll
  // anchoring (W3C CSS Scroll Anchoring §2.2), and WebKit has none. Compensate
  // synchronously in the same layout pass on every engine so opening/closing a
  // pinned message never moves a single chat row (SN-789).
  const spacerRef = useRef(topSpace);
  useLayoutEffect(() => {
    const prev = spacerRef.current;
    spacerRef.current = topSpace;
    const el = containerRef.current;
    if (!el || prev === topSpace) return;
    const isLive = !isPausedRef.current && !userScrolledUpRef.current && wasAtBottomRef.current;
    const next = spacerScrollTop({
      prev,
      next: topSpace,
      scrollTop: lastScrollTopRef.current ?? el.scrollTop,
      scrollHeight: el.scrollHeight,
      clientHeight: el.clientHeight,
      isLive,
    });
    if (next !== el.scrollTop) {
      isAdjustingSpacerRef.current = true;
      el.scrollTop = next;
      lastScrollTopRef.current = el.scrollTop;
      if (spacerAdjustRafRef.current !== null) cancelAnimationFrame(spacerAdjustRafRef.current);
      spacerAdjustRafRef.current = requestAnimationFrame(() => {
        spacerAdjustRafRef.current = null;
        isAdjustingSpacerRef.current = false;
      });
    } else {
      lastScrollTopRef.current = el.scrollTop;
    }
  }, [topSpace]);
  useEffect(() => () => {
    if (spacerAdjustRafRef.current !== null) cancelAnimationFrame(spacerAdjustRafRef.current);
  }, []);
  // Inner messages-wrapper div. We observe its size with a ResizeObserver so
  // that any height change (badge/emote/cosmetic images settling in after a
  // new message's first paint, content-visibility resolving to a slightly
  // different actual size, etc.) re-pins the scroll to bottom while the user
  // was already there. Without this, every new message left a brief upward
  // shimmer for the time between the first scrollTop=scrollHeight call and
  // when async content finished sizing.
  const contentRef = useRef<HTMLDivElement>(null);
  const isScrollingProgrammatically = useRef(false);
  const programmaticScrollModeRef = useRef<'none' | 'bottom' | 'history'>('none');
  const historyPostLayoutRafRef = useRef<number | null>(null);
  const historyGuardRaf1Ref = useRef<number | null>(null);
  const historyGuardRaf2Ref = useRef<number | null>(null);
  const historyGuardTimerRef = useRef<number | null>(null);
  const topSpaceRef = useRef(topSpace);
  const lastUserScrollInputAtRef = useRef(0);
  const scrollbarDragActiveRef = useRef(false);
  const onUserScrollTimestampRef = useRef(onUserScrollTimestamp);
  useLayoutEffect(() => {
    topSpaceRef.current = topSpace;
    onUserScrollTimestampRef.current = onUserScrollTimestamp;
  });
  const autoScrollTimerRef = useRef<number | null>(null);
  const autoScrollClearTimerRef = useRef<number | null>(null);
  const channelLoadTimerRef = useRef<number | null>(null);
  const resizeClearTimerRef = useRef<number | null>(null);
  const clearProgrammaticGuard = useCallback(() => {
    if (historyPostLayoutRafRef.current !== null) {
      cancelAnimationFrame(historyPostLayoutRafRef.current);
      historyPostLayoutRafRef.current = null;
    }
    if (historyGuardRaf1Ref.current !== null) {
      cancelAnimationFrame(historyGuardRaf1Ref.current);
      historyGuardRaf1Ref.current = null;
    }
    if (historyGuardRaf2Ref.current !== null) {
      cancelAnimationFrame(historyGuardRaf2Ref.current);
      historyGuardRaf2Ref.current = null;
    }
    if (historyGuardTimerRef.current !== null) {
      window.clearTimeout(historyGuardTimerRef.current);
      historyGuardTimerRef.current = null;
    }
    isScrollingProgrammatically.current = false;
    programmaticScrollModeRef.current = 'none';
  }, []);
  const cancelAutoScrollTimers = useCallback(() => {
    if (autoScrollTimerRef.current !== null) {
      window.clearTimeout(autoScrollTimerRef.current);
      autoScrollTimerRef.current = null;
    }
    if (autoScrollClearTimerRef.current !== null) {
      window.clearTimeout(autoScrollClearTimerRef.current);
      autoScrollClearTimerRef.current = null;
    }
    if (channelLoadTimerRef.current !== null) {
      window.clearTimeout(channelLoadTimerRef.current);
      channelLoadTimerRef.current = null;
    }
    if (resizeClearTimerRef.current !== null) {
      window.clearTimeout(resizeClearTimerRef.current);
      resizeClearTimerRef.current = null;
    }
  }, []);
  useEffect(() => {
    return () => {
      cancelAutoScrollTimers();
      clearProgrammaticGuard();
    };
  }, [cancelAutoScrollTimers, clearProgrammaticGuard]);
  const wasAtBottomRef = useRef(true);
  const prevMessageCountRef = useRef(0);
  // Resume-glide animation state (see scrollToBottom). While a glide is in
  // flight this is true, and the auto-scroll re-pin sites below stand down so
  // freshly-arriving messages don't instant-jump and stutter the smooth scroll
  // back to the live bottom. resumeRafRef holds the in-flight frame so a new
  // resume (or unmount) can cancel it.
  const isResumeAnimatingRef = useRef(false);
  const resumeRafRef = useRef<number | null>(null);
  // The row a moderator is pressing to slide or drag (ModSlider, the drag
  // pickup), and where it sat on screen. A press also freezes the view, so the
  // 100-row buffer cannot trim the held row away mid-slide (which cancels the
  // slide). While it is held the list stops following new messages and, after
  // every update, scrolls by however far the row moved, so the row stays under
  // the pointer. The browser's own scroll anchoring was not enough: it let go
  // after a few hundred milliseconds of trimming. The hold ends on its own
  // when the button comes up or the row leaves the list, so it can never
  // stick; then the list catches up to the live bottom unless it was paused.
  const rowHoldRef = useRef<{ row: HTMLElement; top: number } | null>(null);
  // Written in the hover pause's `[isPaused]` layout effect below, so a freeze
  // and the press release read the committed value from layout time.
  const isPausedRef = useRef(isPaused);
  const isRowHeld = () => {
    const held = rowHoldRef.current;
    if (held && !held.row.isConnected) rowHoldRef.current = null;
    return rowHoldRef.current !== null;
  };
  /** Scroll by however far the anchor row moved, so it stays put on screen: a
   *  pressed row, or the row a hover-frozen view keeps still on WebKit. An
   *  anchor that left the page (re-rendered, or its image swapped) hands the
   *  job to the last row now wholly in view, measured from here on. */
  const keepRowStill = (anchor: React.RefObject<{ row: HTMLElement; top: number } | null>) => {
    const held = anchor.current;
    const el = containerRef.current;
    if (!held || !el) return;
    if (!held.row.isConnected) {
      anchor.current = contentRef.current ? lastRowInView(el, contentRef.current) : null;
      return;
    }
    const drift = held.row.getBoundingClientRect().top - held.top;
    if (Math.abs(drift) < 0.5) return;
    isScrollingProgrammatically.current = true;
    programmaticScrollModeRef.current = 'bottom';
    el.scrollTop += drift;
    setTimeout(() => {
      if (programmaticScrollModeRef.current === 'bottom') {
        isScrollingProgrammatically.current = false;
        programmaticScrollModeRef.current = 'none';
      }
    }, 60);
  };
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const freeze = freezeRef.current;
    // The thaw a lifted press is waiting on (its click, or the backstop).
    let thaw: (() => void) | null = null;
    function stopThaw() {
      thaw?.();
      thaw = null;
    }
    function stopListening() {
      window.removeEventListener('pointerup', onUp, true);
      window.removeEventListener('pointercancel', release, true);
      window.removeEventListener('blur', release);
      document.removeEventListener('visibilitychange', onHidden);
    }
    function release() {
      stopThaw();
      stopListening();
      freeze.press = false;
      syncFreeze();
      if (!rowHoldRef.current) return;
      rowHoldRef.current = null;
      if (isPausedRef.current || userScrolledUpRef.current) return;
      // A hover pause holds the view, or settles its join itself.
      if (hoverFrozenRef.current || joinedRef.current) {
        settleJoinRef.current('start');
        return;
      }
      isScrollingProgrammatically.current = true;
      programmaticScrollModeRef.current = 'bottom';
      el!.scrollTop = el!.scrollHeight;
      wasAtBottomRef.current = true;
      setTimeout(() => {
        if (programmaticScrollModeRef.current === 'bottom') {
          isScrollingProgrammatically.current = false;
          programmaticScrollModeRef.current = 'none';
        }
      }, 150);
    }
    // The pressed button's click comes after the button-up, so the thaw waits
    // for it: thawing first can re-pin or trim the button away, and a button
    // removed before its click gets none. On a phone the click can come a few
    // frames after the lift, and Chromium aims it at the layout of that moment,
    // so the thaw waits for the click itself (or a backstop).
    function onUp() {
      stopThaw();
      thaw = armThaw(window, release);
    }
    // A window losing focus or hiding mid-press may never send the button-up.
    function onHidden() {
      if (document.hidden) release();
    }
    const onHold = (e: Event) => {
      if ((e as CustomEvent<{ on?: boolean }>).detail?.on !== true) {
        release();
        return;
      }
      const row = e.target as HTMLElement;
      stopThaw();
      rowHoldRef.current = { row, top: row.getBoundingClientRect().top };
      freeze.press = true;
      syncFreeze();
      window.addEventListener('pointerup', onUp, true);
      window.addEventListener('pointercancel', release, true);
      window.addEventListener('blur', release);
      document.addEventListener('visibilitychange', onHidden);
    };
    el.addEventListener(ROW_HOLD_EVENT, onHold);
    return () => {
      el.removeEventListener(ROW_HOLD_EVENT, onHold);
      stopThaw();
      stopListening();
      freeze.press = false;
      syncFreeze();
    };
  }, [syncFreeze]);

  // Per-row CSS `contain-intrinsic-block-size` placeholder size. The browser
  // uses this for off-screen messages (content-visibility: auto). Picking a
  // value close to the real rendered height prevents a layout shift on the
  // FIRST render of each message — the prior hardcoded 50px was tuned for
  // single-line messages. The timestamp leads the message line, so it adds no height.
  // The `auto` keyword still lets the browser remember the actual size after
  // first render, so this is just the initial-paint guess.
  const effectiveChat = useEffectiveChatSettings();
  const chatDesign = effectiveChat.chatDesign;
  const hiddenEvents = effectiveChat.hiddenProviderEvents;
  const intrinsicSizeCSS = useMemo(() => {
    const fontSize = chatDesign?.font_size ?? 14;
    const messageSpacing = chatDesign?.message_spacing ?? 8;
    const padding = calculateChatRowPadding(messageSpacing, chatDesign?.padding_style).padY * 2;
    const contentLine = Math.round(fontSize * 1.5);
    const total = contentLine + padding + 1;
    return `auto ${total}px`;
  }, [chatDesign?.font_size, chatDesign?.message_spacing, chatDesign?.padding_style]);

  // Line buttons. Rust's steps for the viewer's line list are resolved here,
  // once for the whole list, and every row gets the same array: no per-row
  // hooks or subscriptions on the hot path. Nothing is asked for unless the
  // viewer moderates this channel and has them on.
  const lineOn = !!isModerator && chatDesign?.mod_line_buttons === true;
  const lineConfig = useLineConfig();
  const lineSteps = useModSliderSteps(homeProvider ?? 'twitch', lineConfig, lineOn);
  // What the rows get: only that the buttons are on, so a scrolled length
  // (below) never re-renders a row.
  const modLine = useMemo(
    () => (lineOn && lineSteps && lineSteps.length > 0 ? lineButtons(lineSteps) : null),
    [lineOn, lineSteps],
  );
  const lineActive = modLine !== null;
  // Hover: only the line under the pointer shows them, pushing its text over.
  const lineShow = chatDesign?.mod_line_show === 'always' ? 'always' : 'hover';
  // A scroll over the buttons walks a timeout up or down the slider's
  // timeouts (its Steps, as Rust applies them on this platform).
  const sliderConfig = useSliderConfig();
  const ladderSteps = useModSliderSteps(homeProvider ?? 'twitch', sliderConfig, lineOn);
  const lineLadder = useMemo(() => ladderSteps?.filter((s) => s.action === 'timeout') ?? NO_STEPS, [ladderSteps]);
  const { buttons: lineNow, nudge: nudgeLine, reset: resetLine, around: aroundLine } = useLineButtons(lineOn ? lineSteps : null, lineLadder);
  // Timeouts drawn as wide as any length a scroll can reach.
  const lineFit = useMemo(
    () => [...lineLadder, ...(lineSteps ?? []).filter((s) => s.action === 'timeout')].map((s) => s.label),
    [lineLadder, lineSteps],
  );
  // The buttons' picture, drawn once for the list; every strip shows it.
  const lineArt = useLineArt(lineNow, chatDesign?.font_size ?? 14, lineFit, modLine);
  const lineArtRef = useRef<{ art: NonNullable<typeof lineArt>; buttons: LineButton[] } | null>(null);
  useLayoutEffect(() => {
    lineArtRef.current = lineArt && lineNow ? { art: lineArt, buttons: lineNow } : null;
  });
  const lineWheelRef = useRef({ nudge: nudgeLine, reset: resetLine, around: aroundLine });
  useLayoutEffect(() => {
    lineWheelRef.current = { nudge: nudgeLine, reset: resetLine, around: aroundLine };
  });
  // One set of listeners on the list serves every row's line buttons.
  // - The button under the pointer lights up (`bindLineStrips`).
  // - A press holds the row until it lifts (the moderator effect below, which
  //   first checks the rows under it held still).
  // - A press keeps the composer's focus and starts no text selection.
  // - A click picks the button under the pointer and sends it through
  //   `moderate_chatter`, with Undo in the toast for a timeout or ban.
  useEffect(() => {
    const el = containerRef.current;
    if (!el || !lineActive) return;
    const unbind = bindLineStrips(el, () => lineArtRef.current, (hit) => void moderateWithToast(hit.request));
    // The wheel over a line's buttons walks its timeout's length; it never
    // reaches the list's own wheel handling, so chat holds still meanwhile.
    const unbindWheel = bindLineWheel(
      el,
      () => lineArtRef.current,
      (index, dir) => lineWheelRef.current.nudge(index, dir),
      () => lineWheelRef.current.reset(),
      (index) => lineWheelRef.current.around(index),
    );
    return () => {
      unbind();
      unbindWheel();
    };
  }, [lineActive]);


  // Set when the user scrolls UP by wheel; persists until they scroll DOWN or reach the bottom.
  const userScrolledUpRef = useRef(false);
  const lastTouchY = useRef(0);
  // Where the touch began, for a host's sideways-swipe rule (`touchPauseRatio`).
  const touchStartAt = useRef({ x: 0, y: 0 });
  // Counts the viewer's own pause gestures (a wheel or finger up, a scrollbar
  // press), so a reason picker knows whether chat is still paused only
  // because of it.
  const userPausesRef = useRef(0);
  // A wheel, finger or scrollbar press up (or a reason picker's pause) during
  // a hover pause ends it first, so the rows that came meanwhile join below
  // the reader and today's pause follows. Returns how many joined below.
  const endFreezeForScroll = useCallback((): number => {
    if (!hoverFrozenRef.current) return 0;
    controller.scrollTook();
    const unseen = lastUnseenRef.current;
    lastUnseenRef.current = 0;
    return unseen;
  }, [controller]);

  // The wheel fires only on real input, so scroll-up intent is read from it at once
  // instead of from a scroll event + distance threshold that auto-scroll would
  // keep stomping on in a fast chat.
  const handleWheel = useCallback((e: React.WheelEvent) => {
    lastUserScrollInputAtRef.current = Date.now();
    if (e.deltaY < 0) {
      const unseen = endFreezeForScroll();
      cancelAutoScrollTimers();
      clearProgrammaticGuard();
      userScrolledUpRef.current = true;
      userPausesRef.current += 1;
      onPauseIntent?.(unseen > 0 ? { unseen } : undefined);
    } else if (e.deltaY > 0) {
      if (programmaticScrollModeRef.current === 'history') clearProgrammaticGuard();
      userScrolledUpRef.current = false;
    }
  }, [onPauseIntent, endFreezeForScroll, cancelAutoScrollTimers, clearProgrammaticGuard]);

  // Grabbing the scrollbar is a scroll-up like a wheel notch up: the list
  // stops following at once and chat pauses, so a message arriving mid-drag
  // never pulls the view back to the bottom. The rows fill the scroller's
  // content box, so a press that lands on the scroller itself is on its
  // scrollbar. Deliberate: a press is not wheel inertia, so the host's settle
  // windows never drop it (a set flag with no pause would leave the list not
  // following, with no Chat Paused to resume from).
  // A drag that selects text upward scrolls the list without a wheel or a
  // scrollbar press: while a mouse button is down over the rows, a scroll up
  // pauses like a wheel notch does (pauseOnSelectDrag), so the selection is
  // not torn away. It is read as distance from the bottom, which rows trimmed
  // off the top (the history cap) never change.
  const selectDragRef = useRef<{ fromBottom: number } | null>(null);
  const handleScrollbarPress = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button === 0 && e.target !== e.currentTarget) {
      const el = e.currentTarget;
      selectDragRef.current = { fromBottom: el.scrollHeight - el.clientHeight - el.scrollTop };
    }
    if (e.pointerType === 'touch' || e.button !== 0 || e.target !== e.currentTarget) return;
    lastUserScrollInputAtRef.current = Date.now();
    scrollbarDragActiveRef.current = true;
    cancelAutoScrollTimers();
    clearProgrammaticGuard();
    const unseen = endFreezeForScroll();
    userPausesRef.current += 1;
    onPauseIntent?.(unseen > 0 ? { deliberate: true, unseen } : { deliberate: true });
    userScrolledUpRef.current = true;
  }, [onPauseIntent, endFreezeForScroll, cancelAutoScrollTimers, clearProgrammaticGuard]);

  const handleScrollKey = useCallback((e: React.KeyboardEvent<HTMLDivElement>) => {
    lastUserScrollInputAtRef.current = Date.now();
    if (e.target !== e.currentTarget || e.altKey || e.metaKey) return;
    if (e.key === 'PageUp' || e.key === 'Home' || e.key === 'ArrowUp') {
      clearProgrammaticGuard();
      const unseen = endFreezeForScroll();
      userScrolledUpRef.current = true;
      userPausesRef.current += 1;
      onPauseIntent?.(unseen > 0 ? { deliberate: true, unseen } : { deliberate: true });
    } else if (e.key === 'PageDown' || e.key === 'ArrowDown') {
      clearProgrammaticGuard();
    } else if (e.key === 'End') {
      clearProgrammaticGuard();
      userScrolledUpRef.current = false;
      if (onResumeIntent) {
        e.preventDefault();
        onResumeIntent();
      }
    }
  }, [onPauseIntent, onResumeIntent, endFreezeForScroll, clearProgrammaticGuard]);

  // The select drag (handleScrollbarPress records its start) ends with the button.
  useEffect(() => {
    const end = () => {
      selectDragRef.current = null;
      scrollbarDragActiveRef.current = false;
    };
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    return () => {
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
    };
  }, []);
  const pauseOnSelectDrag = useCallback((el: HTMLDivElement) => {
    const drag = selectDragRef.current;
    if (!drag || userScrolledUpRef.current) return;
    const fromBottom = el.scrollHeight - el.clientHeight - el.scrollTop;
    if (fromBottom > drag.fromBottom + 2) {
      selectDragRef.current = null;
      const unseen = endFreezeForScroll();
      userScrolledUpRef.current = true;
      userPausesRef.current += 1;
      onPauseIntent?.(unseen > 0 ? { deliberate: true, unseen } : { deliberate: true });
    } else {
      drag.fromBottom = fromBottom;
    }
  }, [onPauseIntent, endFreezeForScroll]);

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    lastTouchY.current = e.touches[0].clientY;
    touchStartAt.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  }, []);

  // Touch is the INVERSE of wheel, and reading it the wheel way is what made
  // touch chat thrash: dragging the finger DOWN drags content down with it,
  // revealing OLDER messages (scrollTop decreases) — that is the scroll-up
  // intent that must pause. Dragging UP chases the newest messages, which is
  // the return-to-live direction. Inverted, every "let me read back" gesture
  // cleared the pause and the auto-scroll yanked the view straight back down.
  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    lastUserScrollInputAtRef.current = Date.now();
    const currentY = e.touches[0].clientY;
    const fingerDelta = currentY - lastTouchY.current; // positive = finger moved down
    lastTouchY.current = currentY;
    const intent = touchPauseIntent(
      fingerDelta,
      e.touches[0].clientX - touchStartAt.current.x,
      currentY - touchStartAt.current.y,
      touchPauseRatio?.(),
    );

    if (intent === 'pause') {
      clearProgrammaticGuard();
      const unseen = endFreezeForScroll();
      userScrolledUpRef.current = true;
      userPausesRef.current += 1;
      onPauseIntent?.(unseen > 0 ? { unseen } : undefined);
    } else if (intent === 'clear') {
      clearProgrammaticGuard();
      userScrolledUpRef.current = false;
    }
  }, [onPauseIntent, touchPauseRatio, endFreezeForScroll, clearProgrammaticGuard]);

  // The latest pause and resume callbacks, so a new one never restarts the
  // moderator effect below.
  const onPauseIntentRef = useRef(onPauseIntent);
  const onResumeIntentRef = useRef(onResumeIntent);
  const onHeldRowMovedRef = useRef(onHeldRowMoved);
  useLayoutEffect(() => {
    onPauseIntentRef.current = onPauseIntent;
    onResumeIntentRef.current = onResumeIntent;
    onHeldRowMovedRef.current = onHeldRowMoved;
  });

  // A moderator's one-press buttons act only on rows that hold still. Chat
  // never pauses by itself, so in a live chat rows slide under the pointer,
  // and a press there would land on a chatter nobody aimed at.
  // - After every paint the list samples every row on screen: rows moved when
  //   the row at the pointer shifted (both edges moved) or just came onto the
  //   screen, or another row now sits under a pointer that did not move
  //   (chat/modPress.ts). Keeping all of them means a pointer that moved in
  //   the same frame as a scroll still finds its row's last place.
  // - Until they have held still for STILL_MS, the row under the pointer
  //   carries data-rows-moving (its mod buttons rest dimmed), and a press on
  //   any mod button does nothing. A press that passes holds its row until the
  //   button comes up.
  // - Sampling once per frame, after the frame's re-pin, reads only what was
  //   painted. Inside a pointer handler a row is caught between its own hover
  //   growth and the re-pin, and a pointer move arrives before a scroll's own
  //   event.
  // It also opens "On hover" line buttons on the row a real move is over (a
  // row that slides under a still pointer never opens), runs the touch tap
  // rules, and pauses chat while a reason picker is open.
  useEffect(() => {
    const el = containerRef.current;
    if (!el || !isModerator) return;
    el.dataset.lineAim = 'true';
    // The pointer's last point in the list: a mouse or pen move, or a touch
    // coming down. Null once a mouse leaves.
    let spot: { x: number; y: number } | null = null;
    // What the last sample saw: the pointer's point, the row under it, and
    // every row on screen with its edges.
    let seenSpot: { x: number; y: number } | null = null;
    let seenRow: Element | null = null;
    let seen = new Map<Element, Edges>();
    let movedAt: number | null = null;
    let dimmed: HTMLElement | null = null;
    // The row whose line buttons show in "On hover" mode.
    let open: HTMLElement | null = null;
    const setOpen = (row: Element | null) => {
      const next = row instanceof HTMLElement ? row : null;
      if (next === open) return;
      if (open) delete open.dataset.lineOpen;
      open = next;
      if (open) open.dataset.lineOpen = 'true';
    };
    const sample = () => {
      const now = performance.now();
      const box = el.getBoundingClientRect();
      const view = contentRef.current ? rowsInView(contentRef.current.children, box.top, box.bottom) : new Map<Element, Edges>();
      const row = spot ? rowAt(el, spot.x, spot.y) : null;
      const still = spot !== null && seenSpot !== null && spot.x === seenSpot.x && spot.y === seenSpot.y;
      let moved = still && row !== seenRow;
      if (!moved && row) {
        // However far the pointer went since, its row was on screen last
        // time, or it has just come onto the screen and so moved.
        const was = seen.get(row);
        moved = was === undefined || edgesMoved(was, view.get(row) ?? edgesOf(row));
      } else if (!moved) {
        // No row under the pointer, so nothing grew under it: any row seen
        // last time that shifted means the rows moved.
        for (const [r, edges] of seen) {
          if (r.isConnected && edgesMoved(edges, view.get(r) ?? edgesOf(r))) {
            moved = true;
            break;
          }
        }
      }
      if (moved) movedAt = now;
      // A strip whose row slid away from a still pointer closes.
      if (still && open && row !== open) setOpen(null);
      const dim = row instanceof HTMLElement && !isStill(movedAt, now) ? row : null;
      if (dim !== dimmed) {
        if (dimmed) delete dimmed.dataset.rowsMoving;
        dimmed = dim;
        if (dimmed) dimmed.dataset.rowsMoving = 'true';
      }
      seen = view;
      seenSpot = spot ? { x: spot.x, y: spot.y } : null;
      seenRow = row;
    };
    // After each paint: rAF runs before the frame's layout and re-pin, the
    // timeout after it.
    let frame = 0;
    let after: number | undefined;
    const loop = () => {
      frame = requestAnimationFrame(() => {
        after = window.setTimeout(() => {
          sample();
          loop();
        }, 0);
      });
    };
    const stopLoop = () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(after);
      frame = 0;
      if (dimmed) {
        delete dimmed.dataset.rowsMoving;
        dimmed = null;
      }
      seen = new Map();
      seenRow = null;
      seenSpot = null;
    };
    // Rows may have moved unseen while the list was not drawn, so a start
    // counts as a move. Run only while a pointer is actually over the chat list
    // so AFK moderators never burn 60 fps of forced DOM layout reads (SN-789).
    const startLoop = () => {
      if (frame || document.hidden || spot === null) return;
      movedAt = performance.now();
      seen = new Map();
      seenRow = null;
      seenSpot = null;
      loop();
    };
    const onVisibility = () => {
      if (document.hidden) stopLoop();
      else if (spot !== null) startLoop();
    };

    const onMove = (e: PointerEvent) => {
      spot = { x: e.clientX, y: e.clientY };
      if (e.pointerType === 'touch') return;
      startLoop();
      setOpen(e.target instanceof Element ? e.target.closest('.chat-message-row') : null);
    };
    const onLeave = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      spot = null;
      setOpen(null);
      stopLoop();
    };

    // The reason picker's pause: the count of the viewer's own pauses when it
    // paused chat, or null when it did not. It resumes only while that count
    // is unchanged, so a pause the viewer made meanwhile stays.
    let pickerPause: number | null = null;
    let resumeLater: number | undefined;
    const pauseForPicker = () => {
      if (pickerPause !== null || isPausedRef.current || userScrolledUpRef.current) return;
      const unseen = endFreezeForScroll();
      pickerPause = userPausesRef.current;
      onPauseIntentRef.current?.(unseen > 0 ? { deliberate: true, unseen } : { deliberate: true });
      userScrolledUpRef.current = true;
    };
    const onPicker = (e: Event) => {
      window.clearTimeout(resumeLater);
      if ((e as CustomEvent<{ open?: boolean }>).detail?.open) {
        pauseForPicker();
        return;
      }
      // After this turn, so a picker that only moved to another button keeps
      // its pause.
      resumeLater = window.setTimeout(() => {
        if (pickerPause !== null && pickerPause === userPausesRef.current) onResumeIntentRef.current?.();
        pickerPause = null;
      }, 0);
    };

    // A press, and the touch tap rules: a tap lands where the finger lifts, on
    // whatever the touch itself brought up there (the dock mounts on a row's
    // first touch), so a tap acts only on a mod button it came down on, and a
    // quick second tap at the same spot cannot press one the tap before
    // brought up.
    let stopped = false;
    let tapStart: Element | null = null;
    let tapDown: Tap | null = null;
    let lastTap: Tap | null = null;
    const onPress = (e: PointerEvent) => {
      stopped = false;
      const control = controlOf(e.target);
      spot = { x: e.clientX, y: e.clientY };
      if (e.pointerType === 'touch') {
        tapStart = e.target instanceof Element ? e.target : null;
        tapDown = { x: e.clientX, y: e.clientY, t: performance.now(), box: control?.getBoundingClientRect() ?? null };
      } else if (e.button !== 0) {
        return;
      }
      if (!control) return;
      sample();
      const row = control.closest('.chat-message-row');
      if (!isStill(movedAt, performance.now()) || (row instanceof HTMLElement && row.dataset.rowsMoving)) {
        stopped = true;
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      // Alt opens the reason picker: pause now, before the button-up's
      // catch-up can move the row the picker will hang from.
      if (e.altKey && control.matches('[data-mod-reason]')) pauseForPicker();
      holdChatRow(control as HTMLElement, true);
    };
    const onClick = (e: MouseEvent) => {
      if ((e as PointerEvent).pointerType === 'touch') {
        const control = controlOf(e.target);
        const startedOn = tapStart !== null && control !== null && control.contains(tapStart);
        const again = tapAgain(tapDown, lastTap);
        lastTap = tapDown;
        tapDown = null;
        tapStart = null;
        if (control && (stopped || !startedOn || again)) {
          stopped = false;
          e.preventDefault();
          e.stopPropagation();
        }
        return;
      }
      if (!stopped || e.detail === 0) return;
      stopped = false;
      e.preventDefault();
      e.stopPropagation();
    };
    // A tap opens its row's line buttons once it has landed, so the next tap
    // can press one; the tap itself acted on what it saw.
    const onTap = (e: MouseEvent) => {
      if (e.target instanceof Element && e.target.closest('[data-no-row-tap]')) return;
      if ((e as PointerEvent).pointerType !== 'touch') return;
      setOpen(e.target instanceof Element ? e.target.closest('.chat-message-row') : null);
    };

    el.addEventListener('pointermove', onMove, { passive: true });
    el.addEventListener('pointerleave', onLeave);
    el.addEventListener('pointerdown', onPress, true);
    el.addEventListener('click', onClick, true);
    el.addEventListener('click', onTap);
    el.addEventListener(PICKER_EVENT, onPicker);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      stopLoop();
      window.clearTimeout(resumeLater);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerleave', onLeave);
      el.removeEventListener('pointerdown', onPress, true);
      el.removeEventListener('click', onClick, true);
      el.removeEventListener('click', onTap);
      el.removeEventListener(PICKER_EVENT, onPicker);
      document.removeEventListener('visibilitychange', onVisibility);
      setOpen(null);
      if (dimmed) delete dimmed.dataset.rowsMoving;
      delete el.dataset.lineAim;
    };
  }, [isModerator, endFreezeForScroll]);

  const hasOpenHeldRows = messages.some((m) => typeof m !== 'string' && !!m.automodHeld && !m.automodHeld.line);
  const touchHeldGuardOn = !isModerator && hasOpenHeldRows;
  const heldTouchStateRef = useRef<{
    tracked: WeakMap<Element, { anchorTop: number; movedAt: number | null }>;
    blockedControl: Element | null;
    blockedUntil: number;
  }>({
    tracked: new WeakMap(),
    blockedControl: null,
    blockedUntil: 0,
  });

  const sampleHeldRows = useCallback((now: number, settle: boolean) => {
    const el = containerRef.current;
    if (!el) return;
    const { tracked } = heldTouchStateRef.current;
    const nodes = el.querySelectorAll('[data-mod-act]');
    for (let i = 0; i < nodes.length; i += 1) {
      const node = nodes[i];
      const top = node.getBoundingClientRect().top;
      const entry = tracked.get(node);
      if (!entry) {
        tracked.set(node, { anchorTop: top, movedAt: isPausedRef.current || settle ? null : now });
      } else if (settle) {
        entry.anchorTop = top;
        entry.movedAt = null;
      } else if (heldRowMoved(entry.anchorTop, top)) {
        entry.anchorTop = top;
        entry.movedAt = now;
      }
    }
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || !touchHeldGuardOn) return;
    const touchState = heldTouchStateRef.current;
    const onHeldPointerDown = (e: PointerEvent) => {
      touchState.blockedControl = null;
      if (e.pointerType === 'mouse') return;
      const button = e.target instanceof Element ? e.target.closest('[data-mod-act] button') : null;
      if (!button) return;
      const box = button.closest('[data-mod-act]');
      if (!box) return;
      const now = performance.now();
      const nowTop = box.getBoundingClientRect().top;
      let entry = touchState.tracked.get(box);
      if (!entry) {
        entry = { anchorTop: nowTop, movedAt: isPausedRef.current ? null : now };
        touchState.tracked.set(box, entry);
      }
      if (heldRowMoved(entry.anchorTop, nowTop) || !isStill(entry.movedAt, now)) {
        touchState.blockedControl = button;
        touchState.blockedUntil = now + 800;
        cancelAutoScrollTimers();
        clearProgrammaticGuard();
        userScrolledUpRef.current = true;
        entry.anchorTop = nowTop;
        entry.movedAt = null;
        onPauseIntentRef.current?.({ deliberate: true });
        onHeldRowMovedRef.current?.();
      }
    };
    const onHeldPointerCancel = () => {
      touchState.blockedControl = null;
    };
    const onHeldScroll = () => {
      sampleHeldRows(performance.now(), false);
    };
    const onHeldClick = (e: MouseEvent) => {
      if (!touchState.blockedControl) return;
      const button = e.target instanceof Element ? e.target.closest('[data-mod-act] button') : null;
      if (button === touchState.blockedControl && performance.now() <= touchState.blockedUntil) {
        touchState.blockedControl = null;
        e.preventDefault();
        e.stopPropagation();
      }
    };

    el.addEventListener('pointerdown', onHeldPointerDown, true);
    el.addEventListener('click', onHeldClick, true);
    el.addEventListener('pointercancel', onHeldPointerCancel, true);
    el.addEventListener('scroll', onHeldScroll, { passive: true });
    return () => {
      el.removeEventListener('pointerdown', onHeldPointerDown, true);
      el.removeEventListener('click', onHeldClick, true);
      el.removeEventListener('pointercancel', onHeldPointerCancel, true);
      el.removeEventListener('scroll', onHeldScroll);
      touchState.blockedControl = null;
    };
  }, [touchHeldGuardOn, cancelAutoScrollTimers, clearProgrammaticGuard, sampleHeldRows]);

  useEffect(() => {
    if (!touchHeldGuardOn) return;
    sampleHeldRows(performance.now(), false);
  }, [touchHeldGuardOn, messages, sampleHeldRows]);

  useEffect(() => {
    if (!touchHeldGuardOn || !isPaused) return;
    sampleHeldRows(performance.now(), true);
  }, [touchHeldGuardOn, isPaused, sampleHeldRows]);

  // ResizeObserver: re-pin to bottom whenever the inner messages-wrapper
  // grows (badge/emote images settling, paint shaders sizing, etc.) OR the
  // outer scroll container shrinks (e.g. a multi-line message growing the
  // composer below chat, SN-789 #12). This keeps the newest chat message
  // moving up above the growing text box instead of being covered by it.
  useEffect(() => {
    const target = contentRef.current;
    const container = containerRef.current;
    if (!target) return;
    let prevClientHeight = container?.clientHeight ?? 0;
    const ro = new ResizeObserver(() => {
      const c = containerRef.current;
      if (!c) return;
      const nextClientHeight = c.clientHeight;
      const heightDelta = prevClientHeight > 0 ? prevClientHeight - nextClientHeight : 0;
      prevClientHeight = nextClientHeight;
      if (isPausedRef.current) {
        // While paused (e.g. typing a multi-line message or opening a Reply
        // card above the composer), preserve the bottom-visible row anchor when
        // the scroll viewport shrinks/grows so rows are not covered and
        // distanceToBottom does not spuriously trip auto-resume (SN-642).
        if (Math.abs(heightDelta) >= 1) {
          isAdjustingSpacerRef.current = true;
          c.scrollTop = Math.max(0, c.scrollTop + heightDelta);
          lastScrollTopRef.current = c.scrollTop;
          if (spacerAdjustRafRef.current !== null) cancelAnimationFrame(spacerAdjustRafRef.current);
          spacerAdjustRafRef.current = requestAnimationFrame(() => {
            spacerAdjustRafRef.current = null;
            isAdjustingSpacerRef.current = false;
          });
        }
        return;
      }
      // A resume glide is driving the scroll itself; an instant re-pin here
      // would jump past the animation and kill the smoothness.
      if (isResumeAnimatingRef.current) return;
      // Bail the instant the user expresses scroll-up intent, even before the
      // paused state has committed — otherwise a height change landing in that
      // window would re-pin to bottom and fight the pause.
      if (userScrolledUpRef.current) return;
      // A row is being slid; it must stay under the pointer.
      if (isRowHeld()) {
        keepRowStill(rowHoldRef);
        return;
      }
      // A hover pause: a frozen view stays where it is (on WebKit, by its
      // anchor row), and a joined one settles itself.
      if (hoverFrozenRef.current) {
        keepRowStill(freezeAnchorRef);
        return;
      }
      if (joinedRef.current) {
        settleJoinRef.current('start');
        return;
      }
      // Only re-pin when the user was already at bottom — never YANK them
      // down if they've scrolled up to read history.
      if (!wasAtBottomRef.current) return;
      isScrollingProgrammatically.current = true;
      programmaticScrollModeRef.current = 'bottom';
      c.scrollTop = c.scrollHeight;
      lastScrollTopRef.current = c.scrollTop;
      if (resizeClearTimerRef.current !== null) window.clearTimeout(resizeClearTimerRef.current);
      resizeClearTimerRef.current = window.setTimeout(() => {
        resizeClearTimerRef.current = null;
        if (programmaticScrollModeRef.current === 'bottom') {
          isScrollingProgrammatically.current = false;
          programmaticScrollModeRef.current = 'none';
        }
      }, 60);
    });
    ro.observe(target);
    if (container) ro.observe(container);
    return () => ro.disconnect();
  }, []);

  const lastMessageId = messages.length > 0 ? getMessageId(messages[messages.length - 1]) : null;

  // A layout effect, so the pin lands before the new row is painted: pinned
  // after paint, the row first drew below the fold and the list jumped to it a
  // frame later, mid-entrance.
  useLayoutEffect(() => {
    if (!containerRef.current) return;
    
    const prevCount = prevMessageCountRef.current;
    const currentCount = messages.length;
    
    // Detect channel switch: messages went from 0 to N (bulk load from IVR history)
    const isChannelLoad = prevCount === 0 && currentCount > 0;
    
    prevMessageCountRef.current = currentCount;
    
    // If paused (and not a channel load), don't auto-scroll
    if (!isChannelLoad && isPaused) return;
    // Same for fresh up-intent that hasn't propagated to `isPaused` yet — the
    // wheel/touch handler sets this synchronously, so honoring it here closes
    // the one-frame gap where a fast-arriving message could snap the view back
    // down before the pause commits. (A channel load always re-pins.)
    if (!isChannelLoad && userScrolledUpRef.current) return;
    // A resume glide owns the scroll position until it lands; let it run
    // rather than instant-jumping on every message and stuttering it.
    if (isResumeAnimatingRef.current) return;
    // A row being slid stays put; the hold's release catches up.
    if (!isChannelLoad && isRowHeld()) {
      keepRowStill(rowHoldRef);
      return;
    }
    // A hover pause: the frozen view holds still, and a joined one settles
    // itself (its glide is measured now, with the joined rows on the page).
    if (hoverFrozenRef.current) return;
    if (joinedRef.current) {
      settleJoinRef.current('start');
      return;
    }

    // NOT PAUSED: Always scroll to bottom, now (before paint), then once more
    // after content-visibility resolves for anything further up. Cancel any
    // earlier pending timers so rapid bursts never stack overlapping unlocks.
    cancelAutoScrollTimers();
    isScrollingProgrammatically.current = true;
    programmaticScrollModeRef.current = 'bottom';
    containerRef.current.scrollTop = containerRef.current.scrollHeight;
    lastScrollTopRef.current = containerRef.current.scrollTop;
    wasAtBottomRef.current = true;

    autoScrollTimerRef.current = window.setTimeout(() => {
      autoScrollTimerRef.current = null;
      if (!containerRef.current || isPaused) return;
      if (!isChannelLoad && userScrolledUpRef.current) return;
      if (isResumeAnimatingRef.current) return;
      if (isRowHeld()) return;
      if (hoverFrozenRef.current || joinedRef.current) return;
      isScrollingProgrammatically.current = true;
      programmaticScrollModeRef.current = 'bottom';
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
      lastScrollTopRef.current = containerRef.current.scrollTop;
      wasAtBottomRef.current = true;
      
      if (autoScrollClearTimerRef.current !== null) window.clearTimeout(autoScrollClearTimerRef.current);
      autoScrollClearTimerRef.current = window.setTimeout(() => {
        autoScrollClearTimerRef.current = null;
        if (programmaticScrollModeRef.current === 'bottom') {
          isScrollingProgrammatically.current = false;
          programmaticScrollModeRef.current = 'none';
        }
      }, 150);
    }, 50);
    
    if (isChannelLoad) {
      channelLoadTimerRef.current = window.setTimeout(() => {
        channelLoadTimerRef.current = null;
        if (containerRef.current && !hoverFrozenRef.current && !joinedRef.current) {
          isScrollingProgrammatically.current = true;
          programmaticScrollModeRef.current = 'bottom';
          containerRef.current.scrollTop = containerRef.current.scrollHeight;
          lastScrollTopRef.current = containerRef.current.scrollTop;
          if (autoScrollClearTimerRef.current !== null) window.clearTimeout(autoScrollClearTimerRef.current);
          autoScrollClearTimerRef.current = window.setTimeout(() => {
            autoScrollClearTimerRef.current = null;
            if (programmaticScrollModeRef.current === 'bottom') {
              isScrollingProgrammatically.current = false;
              programmaticScrollModeRef.current = 'none';
            }
          }, 150);
        }
      }, 150);
    }
  }, [lastMessageId, isPaused, messages.length, cancelAutoScrollTimers]);

  const getRenderedTimestampRows = useCallback((): Array<{ el: HTMLElement; ts: number }> => {
    const root = contentRef.current ?? containerRef.current;
    if (!root) return [];
    const nodes = root.querySelectorAll<HTMLElement>('[data-msg-ts]');
    const rows: Array<{ el: HTMLElement; ts: number }> = [];
    for (let i = 0; i < nodes.length; i++) {
      const el = nodes[i];
      const raw = el.getAttribute('data-msg-ts');
      if (!raw) continue;
      const ts = Number(raw);
      if (Number.isFinite(ts) && ts > 0) {
        rows.push({ el, ts });
      }
    }
    return rows;
  }, []);

  const getAnchorTimestamp = useCallback((): number | null => {
    const container = containerRef.current;
    if (!container) return null;
    const root = contentRef.current ?? container;
    const nodes = root.querySelectorAll<HTMLElement>('[data-msg-ts]');
    if (nodes.length === 0) return null;
    const anchorY = container.scrollTop + container.clientHeight * 0.35;
    let lo = 0;
    let hi = nodes.length - 1;
    let at = 0;
    while (lo <= hi) {
      const mid = (lo + hi) >>> 1;
      if (nodes[mid].offsetTop <= anchorY) {
        at = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    const distanceTo = (el: HTMLElement) => Math.abs(el.offsetTop + el.offsetHeight * 0.5 - anchorY);
    let pick = nodes[at];
    const next = nodes[at + 1];
    const coversAnchor = pick.offsetTop <= anchorY && pick.offsetTop + pick.offsetHeight >= anchorY;
    if (!coversAnchor && next && distanceTo(next) < distanceTo(pick)) pick = next;
    const ts = Number(pick.getAttribute('data-msg-ts'));
    return Number.isFinite(ts) && ts > 0 ? ts : null;
  }, []);

  const handleScroll = useCallback(() => {
    if (!containerRef.current) return;
    if (isAdjustingSpacerRef.current) {
      lastScrollTopRef.current = containerRef.current.scrollTop;
      return;
    }
    if (!isScrollingProgrammatically.current) pauseOnSelectDrag(containerRef.current);

    const { scrollTop, scrollHeight, clientHeight } = containerRef.current;
    const prevScrollTop = lastScrollTopRef.current;
    const scrollingUp = prevScrollTop !== null && scrollTop < prevScrollTop - 0.5;
    lastScrollTopRef.current = scrollTop;
    const distanceToBottom = scrollHeight - clientHeight - scrollTop;
    
    if (!isScrollingProgrammatically.current) {
      // Never clear userScrolledUpRef on an upward scroll gesture (e.g. a small
      // wheel notch up inside <100px while typing/looking for a reply); only
      // clear once the viewer scrolls back down to the bottom (SN-642).
      const atBottom = !scrollingUp && distanceToBottom < 30;
      wasAtBottomRef.current = !scrollingUp && distanceToBottom < 100;
      
      const isUserScroll = userScrolledUpRef.current && (distanceToBottom > 50 || scrollingUp);
      
      if (atBottom) {
        userScrolledUpRef.current = false;
      }
      
      onScroll(distanceToBottom, isUserScroll);

      const fromUserInput =
        scrollbarDragActiveRef.current || Date.now() - lastUserScrollInputAtRef.current < USER_SCROLL_INPUT_WINDOW_MS;
      if (onUserScrollTimestampRef.current && fromUserInput) {
        const syncAtBottom = distanceToBottom < 30;
        const anchorTs = syncAtBottom ? null : getAnchorTimestamp();
        onUserScrollTimestampRef.current(anchorTs, syncAtBottom);
      }
    } else {
      wasAtBottomRef.current = programmaticScrollModeRef.current !== 'history';
    }
    settleJoinRef.current('scroll');
  }, [onScroll, pauseOnSelectDrag, getAnchorTimestamp]);

  // Scroll to bottom (for the Resume button + auto-resume). Smooth by default:
  // a brisk eased glide back to the live bottom rather than an abrupt snap.
  // Auto-scroll on new messages (the other scrollTop sites above) intentionally
  // stays instant; animating those would fight itself in fast chats.
  const smoothScrollOnResume =
    useAppStore((s) => s.settings.chat_render?.smooth_scroll_on_resume) ?? true;

  // Cancel any in-flight resume glide and release its guard.
  const cancelResumeAnimation = useCallback(() => {
    if (resumeRafRef.current !== null) {
      cancelAnimationFrame(resumeRafRef.current);
      resumeRafRef.current = null;
    }
    isResumeAnimatingRef.current = false;
  }, []);

  const scrollToBottom = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    cancelResumeAnimation();
    clearProgrammaticGuard();
    isScrollingProgrammatically.current = true;
    programmaticScrollModeRef.current = 'bottom';
    wasAtBottomRef.current = true;
    userScrolledUpRef.current = false;

    const liveBottom = () => el.scrollHeight - el.clientHeight;
    const start = el.scrollTop;
    const distance = liveBottom() - start;

    if (!smoothScrollOnResume || distance < 40) {
      el.scrollTop = el.scrollHeight;
      requestAnimationFrame(() => {
        if (programmaticScrollModeRef.current === 'bottom') {
          isScrollingProgrammatically.current = false;
          programmaticScrollModeRef.current = 'none';
        }
        settleJoinRef.current('landing');
      });
      return;
    }

    const duration = Math.min(420, Math.max(200, distance * 0.4));
    const startTime = performance.now();
    const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

    isResumeAnimatingRef.current = true;
    const step = (now: number) => {
      const node = containerRef.current;
      if (!node || userScrolledUpRef.current || hoverFrozenRef.current) {
        cancelResumeAnimation();
        if (programmaticScrollModeRef.current === 'bottom') {
          isScrollingProgrammatically.current = false;
          programmaticScrollModeRef.current = 'none';
        }
        return;
      }
      const t = Math.min(1, (now - startTime) / duration);
      const target = node.scrollHeight - node.clientHeight;
      node.scrollTop = start + (target - start) * easeOutCubic(t);
      if (t < 1) {
        resumeRafRef.current = requestAnimationFrame(step);
        return;
      }
      node.scrollTop = node.scrollHeight;
      resumeRafRef.current = null;
      isResumeAnimatingRef.current = false;
      settleJoinRef.current('landing');
      requestAnimationFrame(() => {
        if (programmaticScrollModeRef.current === 'bottom') {
          isScrollingProgrammatically.current = false;
          programmaticScrollModeRef.current = 'none';
        }
      });
    };
    resumeRafRef.current = requestAnimationFrame(step);
  }, [smoothScrollOnResume, cancelResumeAnimation, clearProgrammaticGuard]);

  // Cancel a glide in flight if the list unmounts.
  useEffect(() => () => cancelResumeAnimation(), [cancelResumeAnimation]);

  // Off unless the viewer turned it on and this list's owner offers it (the
  // desktop chats; never a phone or clip chat). Nothing here runs per mouse
  // move: the controller decides, and the list only draws a held view.
  const hoverCfg = useHoverPauseConfig();
  const band = hoverBandPx(hoverCfg, !!hoverPause && !IS_MOBILE);
  const freezeActive = band > 0 && !hoverPauseOff;
  const [rootEl, setRootEl] = useState<HTMLDivElement | null>(null);

  // The controller's freeze: draw what is on screen now. Refused (the next
  // move asks again) with no rows, while chat is paused or on its way to a
  // scroll pause, and while an earlier thaw's join is still settling.
  const freezeView = useCallback((): boolean => {
    if (shownRef.current.length === 0 || isPausedRef.current || userScrolledUpRef.current || joinedRef.current) {
      return false;
    }
    hoverFrozenRef.current = true;
    cancelResumeAnimation();
    clearProgrammaticGuard();
    const el = containerRef.current;
    freezeAnchorRef.current =
      el && contentRef.current && !supportsOverflowAnchor() ? lastRowInView(el, contentRef.current) : null;
    freezeRef.current.hover = true;
    syncFreeze();
    return true;
  }, [cancelResumeAnimation, clearProgrammaticGuard, syncFreeze]);

  // The controller's thaw. `detach` (a new view key, or the list going) goes
  // straight back to live, refs only. Every other cause joins the rows that
  // came meanwhile below the held ones, in one urgent batch with the thaw, so
  // no commit ever draws live in between; settleJoin then glides and swaps.
  const thawView = useCallback(
    (cause: ThawCause) => {
      const snapshot = shownRef.current;
      hoverFrozenRef.current = false;
      freezeAnchorRef.current = null;
      freezeRef.current.hover = false;
      if (cause === 'detach') {
        joinedRef.current = false;
        viewFrozenRef.current = freezeRef.current.press;
        return;
      }
      lastUnseenRef.current = cause === 'scroll' ? newerThan(snapshot, liveRef.current, getMessageId) : 0;
      joinedRef.current = true;
      setJoinBase({ key: viewKeyRef.current, rows: snapshot });
      syncFreeze();
    },
    [getMessageId, syncFreeze],
  );

  // The joined view's way back to live: a glide to the bottom, then the swap,
  // which runs only from a scroll event or a frame callback (never an effect
  // body). `start` only glides; `scroll` swaps at the bottom or glides;
  // `landing` (a glide's or a snap's last frame) swaps at the bottom.
  const settleJoin = useCallback(
    (origin: 'start' | 'scroll' | 'landing') => {
      const el = containerRef.current;
      if (!el || !joinedRef.current || viewFrozenRef.current) return;
      if (isPausedRef.current || userScrolledUpRef.current) return;
      if (origin === 'start') {
        if (!isResumeAnimatingRef.current) scrollToBottom();
        return;
      }
      if (origin === 'scroll' && isResumeAnimatingRef.current) return;
      if (el.scrollHeight - el.clientHeight - el.scrollTop <= 2) {
        joinedRef.current = false;
        setJoinBase(null);
        return;
      }
      if (origin === 'scroll') scrollToBottom();
    },
    [scrollToBottom],
  );
  useLayoutEffect(() => {
    settleJoinRef.current = settleJoin;
  });

  // Another channel, filter or seek: the held views no longer match (and are
  // dropped in render), so its rows draw at once and nothing of the old view's
  // pause carries over.
  useLayoutEffect(() => {
    if (viewKeyRef.current === viewKeyNow) return;
    viewKeyRef.current = viewKeyNow;
    controller.detach();
    viewFrozenRef.current = false;
    joinedRef.current = false;
  }, [controller, viewKeyNow]);

  useLayoutEffect(
    () => controller.connect({ freeze: freezeView, unfreeze: thawView }),
    [controller, freezeView, thawView],
  );

  // Hover pause turned off (or click-through on) ends a freeze with a join
  // before paint; the input listeners go after it.
  useLayoutEffect(() => {
    controller.configure({
      mode: freezeActive ? hoverCfg.mode : 'scroll',
      resumeMs: hoverCfg.resumeMs,
      holdWhileHovered: hoverCfg.holdWhileHovered,
    });
  }, [controller, freezeActive, hoverCfg.mode, hoverCfg.resumeMs, hoverCfg.holdWhileHovered]);

  // A new join glides once its rows are on the page (measured after this
  // commit, never before it, or the glide has nowhere to go and snaps).
  useLayoutEffect(() => {
    settleJoinRef.current('start');
  }, [joinBase]);

  // The owner's pause, at layout time: a pause from outside the list (a reply
  // or search jump) ends a freeze with the newer rows already joined, so the
  // jump's next-frame lookup finds them; its end lets a join settle.
  useLayoutEffect(() => {
    isPausedRef.current = isPaused;
    controller.ownerPaused(isPaused);
    settleJoinRef.current('start');
  }, [controller, isPaused]);

  useHoverPauseInput(controller, rootEl, freezeActive, userScrolledUpRef);

  // The band comes or goes with the setting: a list at its newest rows stays
  // there.
  const bandRef = useRef(band);
  useLayoutEffect(() => {
    const prev = bandRef.current;
    bandRef.current = band;
    const el = containerRef.current;
    if (!el || prev === band) return;
    if (hoverFrozenRef.current || joinedRef.current || isPausedRef.current || userScrolledUpRef.current) return;
    if (rowHoldRef.current !== null || isResumeAnimatingRef.current) return;
    isScrollingProgrammatically.current = true;
    programmaticScrollModeRef.current = 'bottom';
    el.scrollTop = el.scrollHeight;
    wasAtBottomRef.current = true;
    requestAnimationFrame(() => {
      if (programmaticScrollModeRef.current === 'bottom') {
        isScrollingProgrammatically.current = false;
        programmaticScrollModeRef.current = 'none';
      }
    });
  }, [band]);

  // The owner's jump asks whether a row is drawn: a long hover pause can draw
  // rows the store already trimmed.
  useLayoutEffect(() => {
    if (!drawnRef) return;
    const drawn = (id: string) => shownRef.current.some((m) => getMessageId(m) === id);
    drawnRef.current = drawn;
    return () => {
      if (drawnRef.current === drawn) drawnRef.current = null;
    };
  }, [drawnRef, getMessageId]);

  // Hand this list's own glide to its parent: one window-wide slot would make Resume
  // glide whichever list mounted last (MultiChat tabs and splits, docked chats)
  // while the visible one snapped to the bottom.
  const scrollToTimestamp = useCallback(
    (targetMs: number) => {
      const container = containerRef.current;
      if (!container) return;
      endFreezeForScroll();
      cancelAutoScrollTimers();
      cancelResumeAnimation();
      clearProgrammaticGuard();
      const rows = getRenderedTimestampRows();
      if (rows.length === 0) return;
      const idx = findNearestTimestampIndex(
        rows.map((r) => r.ts),
        targetMs,
      );
      if (idx < 0) return;
      const targetRow = rows[idx].el;
      isScrollingProgrammatically.current = true;
      programmaticScrollModeRef.current = 'history';
      wasAtBottomRef.current = false;
      userScrolledUpRef.current = true;

      const anchorOffset = Math.max(topSpaceRef.current, container.clientHeight * 0.35);
      const maxScroll = Math.max(0, container.scrollHeight - container.clientHeight);
      const desiredTop = Math.max(0, Math.min(maxScroll, targetRow.offsetTop - anchorOffset));
      container.scrollTop = desiredTop;
      lastScrollTopRef.current = container.scrollTop;

      historyPostLayoutRafRef.current = requestAnimationFrame(() => {
        historyPostLayoutRafRef.current = null;
        const c = containerRef.current;
        if (
          !c ||
          !isScrollingProgrammatically.current ||
          programmaticScrollModeRef.current !== 'history' ||
          !targetRow.isConnected
        ) {
          return;
        }
        const settledAnchor = Math.max(topSpaceRef.current, c.clientHeight * 0.35);
        const settledMax = Math.max(0, c.scrollHeight - c.clientHeight);
        const settledTop = Math.max(0, Math.min(settledMax, targetRow.offsetTop - settledAnchor));
        if (Math.abs(c.scrollTop - settledTop) > 1) {
          c.scrollTop = settledTop;
          lastScrollTopRef.current = c.scrollTop;
        }
      });

      historyGuardRaf1Ref.current = requestAnimationFrame(() => {
        historyGuardRaf1Ref.current = null;
        historyGuardRaf2Ref.current = requestAnimationFrame(() => {
          historyGuardRaf2Ref.current = null;
          historyGuardTimerRef.current = window.setTimeout(() => {
            historyGuardTimerRef.current = null;
            if (programmaticScrollModeRef.current === 'history') {
              isScrollingProgrammatically.current = false;
              programmaticScrollModeRef.current = 'none';
            }
          }, 80);
        });
      });
    },
    [
      endFreezeForScroll,
      cancelAutoScrollTimers,
      cancelResumeAnimation,
      clearProgrammaticGuard,
      getRenderedTimestampRows,
    ],
  );

  useEffect(() => {
    if (!scrollSyncRef) return;
    const api: ChatListScrollSyncApi = {
      scrollToTimestamp,
      releaseHoverFreeze: () => {
        endFreezeForScroll();
      },
      getAnchorTimestamp,
      isAtBottom: () => {
        const el = containerRef.current;
        if (!el) return true;
        return el.scrollHeight - el.clientHeight - el.scrollTop < 30;
      },
    };
    scrollSyncRef.current = api;
    return () => {
      if (scrollSyncRef.current === api) scrollSyncRef.current = null;
    };
  }, [scrollSyncRef, scrollToTimestamp, endFreezeForScroll, getAnchorTimestamp]);

  useEffect(() => {
    if (!scrollToBottomRef) return;
    scrollToBottomRef.current = scrollToBottom;
    return () => {
      if (scrollToBottomRef.current === scrollToBottom) scrollToBottomRef.current = null;
    };
  }, [scrollToBottom, scrollToBottomRef]);

  const emoteScale = chatDesign?.emote_scale ?? 1;
  const emoteMargin = chatDesign?.emote_margin ?? 0.125;
  const deletedStyle = chatDesign?.deleted_message_style ?? 'strikethrough';
  // Streamer mode hides restricted (low-trust) users' rows: a ban evader's
  // message must not appear on stream while a mod reviews it.
  const streamerModeActive = useStreamerMode((st) => st.active);
  const hideSharedChat = chatDesign?.hide_shared_chat ?? false;

  // Ids already rendered THIS pass, so a duplicate id can never give two children the
  // same React key (that orphans DOM and leaks memory). The store dedupes, but a sent
  // message's real id is never added to seenMessageIds, so a backfill/echo can re-add it.
  const renderedIds = new Set<string>();
  // Alternating backgrounds: each drawn row's stripe, fixed per message
  // (utils/chatStripes), so trimming the oldest row re-styles nothing. The
  // rows are collected as they are drawn and striped together, so history
  // loaded above live rows alternates across the seam.
  const striped = !!chatDesign?.alternating_backgrounds;
  const drawnRows: StripeRow[] = [];
  // Thread line (chat/replyThread): a reply to the row drawn right above it
  // joins that row with a rail, so the upper row learns it once both are drawn.
  const threadsOn = (chatDesign?.reply_style ?? 'full') === 'full';
  const threadDown = new Set<string>();
  const withStripes = (rows: (ReactElement<MessageRowProps> | null)[]) => {
    const threaded =
      threadDown.size === 0
        ? rows
        : rows.map((el) => (el && el.props.messageId && threadDown.has(el.props.messageId) ? cloneElement(el, { threadDown: true }) : el));
    if (!striped) return threaded;
    const stripes = stripesFor(drawnRows);
    let next = 0;
    return threaded.map((el) => (el ? cloneElement(el, { stripe: stripes[next++] }) : el));
  };

  // Scrollbar marks: Rust stamps which rows are marked; this keeps the ones the
  // viewer chose to see. One pass per feed change, no row re-renders. A phone
  // draws no scrollbar, so there is nothing for the ticks to sit on.
  const marksOn = !IS_MOBILE && (chatDesign?.scrollbar_marks ?? true);
  const markKinds = chatDesign?.scrollbar_mark_kinds;
  const shownKinds = useMemo(
    () => new Set<string>(marksOn ? (markKinds ?? FALLBACK_MARK_KINDS) : []),
    [marksOn, markKinds],
  );
  const marks = useMemo(
    () => collectMarks(messages, getMessageId, shownKinds, pinnedIds),
    [messages, getMessageId, shownKinds, pinnedIds],
  );

  return (
    <div
      ref={setRootEl}
      className="relative h-full"
      // While hover pause is on, a fixed band under the scroller holds its chip,
      // so a freeze never moves a row to make room for it.
      style={IS_MOBILE ? PHONE_TOP_FADE : band > 0 ? { paddingBottom: band } : undefined}
    >
      <div
        ref={containerRef}
        data-scroll-root=""
        // On the phone the bar shows only while the list is paused (sn-chat-live
        // in styles/mobile.css): pinned to the newest line it moves every message.
        className={`h-full overflow-y-auto overflow-x-hidden scrollbar-thin${isPaused ? '' : ' sn-chat-live'}`}
        data-line-show={lineActive ? lineShow : undefined}
        // A screen reader finds the chat as a log it can browse, without new
        // lines read aloud as they come (a busy room would never stop talking),
        // and the keyboard can scroll it once focused.
        role="log"
        aria-label={t('chat-message-list-label')}
        aria-live="off"
        tabIndex={0}
        onKeyDown={handleScrollKey}
        onScroll={handleScroll}
        onPointerDown={handleScrollbarPress}
        onWheel={handleWheel}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        style={{
          overflowAnchor: 'auto',
          '--sn-emote-scale': emoteScale,
          // Chat GIF size (ChatMessage); Rust holds the saved value to 0.5-2.
          '--sn-gif-scale': chatDesign?.gif_scale ?? 1,
          // Emote words' Word size; Rust holds the saved value to 0.6-1.4.
          '--sn-emote-word-scale': chatDesign?.emote_words_scale ?? 1,
          '--sn-emote-margin': `${emoteMargin}rem`,
          '--sn-backfill-opacity': Math.max(0.3, Math.min(1, (chatDesign?.backfill_opacity ?? 100) / 100)),
          '--sn-badge-scale': Math.max(0.5, Math.min(2.5, chatDesign?.badge_scale ?? 1)),
          ...lineArt?.vars,
        } as React.CSSProperties}
      >
        {/* Messages container with native virtualization. The top padding clears
            the chat header, which floats OVER this column rather than sitting
            above it, so the space has to be reserved here — inside the scroll
            content — or the oldest message hides behind it at the top of
            scrollback. When something above already reserved it (the
            combined-chat bar sits below the header and pushes this list down),
            reserving it twice leaves a dead gap instead.
            data-entrance drives a CSS-only arrival animation on live rows
            (history rows carry .is-backfill and are excluded by the selector). */}
        <div
          ref={contentRef}
          className={`flex flex-col min-h-full justify-end${chatDesign?.alternating_backgrounds ? ' chat-striped' : ''}`}
          style={topSpace > 0 ? { paddingTop: topSpace } : undefined}
          // How much of the list's top the floating header covers; the mod
          // slider's chip goes under a line that close to it.
          data-header-inset={topSpace}
          data-entrance={chatDesign?.message_entrance && chatDesign.message_entrance !== 'none' ? chatDesign.message_entrance : undefined}
        >
          {withStripes(messages.map((message, index) => {
            const messageId = getMessageId(message);
            if (
              typeof message !== 'string' &&
              (isHiddenEvent(message, hiddenEvents) ||
                (!effectiveChat.showModMessages && isModActionRow(message)))
            ) {
              return null;
            }

            if (messageId) {
              if (renderedIds.has(messageId)) return null;
              renderedIds.add(messageId);
            }

            if (messageId && hiddenMessageIds?.has(messageId)) {
              return null;
            }

            const userId = typeof message !== 'string'
              ? message.user_id
              : message.match(/(?:^@|;)user-id=([^;]+)/)?.[1];

            let moderationContext: ModerationContext | null = null;

            if (messageId && deletedMessageIds.has(messageId)) {
              moderationContext = { type: 'deleted' };
            } else if (messageId) {
              if (userId && clearedUserContexts.has(userId)) {
                const entry = clearedUserContexts.get(userId)!;
                if (entry.affectedMessageIds.has(messageId)) {
                  moderationContext = entry.context;
                }
              }
            }

            if (moderationContext && deletedStyle === 'hidden') {
              return null;
            }
            if (
              streamerModeActive &&
              typeof message !== 'string' &&
              message.metadata?.suspicious === 'restricted'
            ) {
              return null;
            }
            if (hideSharedChat && typeof message !== 'string') {
              const srcRoom = message.tags?.['source-room-id'] as string | undefined;
              const curRoom = message.tags?.['room-id'] as string | undefined;
              if (srcRoom && curRoom && srcRoom !== curRoom) {
                return null;
              }
            }
            if (moderationContext && deletedStyle === 'keep') {
              moderationContext = null;
            }

            const sourceProvider =
              showSource && typeof message !== 'string'
                ? ((message as BackendChatMessage).provider as ProviderId | undefined)
                : undefined;
            const replyInfo = typeof message !== 'string' ? message.metadata?.reply_info : undefined;
            let joinsAbove = false;
            let replyParentGone = false;
            if (replyInfo && messageId) {
              const parentId = replyInfo.parent_msg_id;
              if (threadsOn) {
                const rowAbove = drawnRows.length > 0 ? drawnRows[drawnRows.length - 1].id ?? undefined : undefined;
                const plainRow = typeof message !== 'string' && !message.metadata?.is_first_message;
                joinsAbove = decideThreadJoin(messageId, parentId, plainRow ? rowAbove : undefined);
                if (joinsAbove) threadDown.add(parentId);
              }
              replyParentGone =
                deletedStyle !== 'keep' &&
                (deletedMessageIds.has(parentId) ||
                  !!clearedUserContexts.get(replyInfo.parent_user_id)?.affectedMessageIds.has(parentId));
            }
            // Its stripe is stamped once every drawn row is known (withStripes).
            drawnRows.push({ row: message, id: messageId });
            return (
              <MessageRow
                key={messageId || `msg-${index}`}
                messageId={messageId}
                userId={userId}
                isModFocus={!!modFocusId && messageId === modFocusId}
                isNewest={index >= messages.length - NEWEST_ROWS_PAINTED}
                stripe={false}
                threadDown={false}
                joinsAbove={joinsAbove}
                replyParentGone={replyParentGone}
                intrinsicSizeCSS={intrinsicSizeCSS}
                sourceProvider={sourceProvider}
                message={message}
                isHighlighted={highlightedMessageId === messageId}
                moderationContext={moderationContext}
                emotes={emotes}
                isModerator={isModerator}
                broadcasterId={broadcasterId}
                homeProvider={homeProvider}
                modLine={modLine}
                repeat={messageId ? repeatMap?.get(messageId) : undefined}
                onUsernameClick={onUsernameClick}
                onReplyClick={onReplyClick}
                onMessageCopy={onMessageCopy}
                onEmoteRightClick={onEmoteRightClick}
                onEmoteOpen={onEmoteOpen}
                onUsernameRightClick={onUsernameRightClick}
                onBadgeClick={onBadgeClick}
              />
            );
          }))}
        </div>
      </div>
      {marksOn && (
        <ScrollbarMarks scrollerRef={containerRef} contentRef={contentRef} marks={marks} overlay={IS_MAC} />
      )}
      {band > 0 && <HoverPauseChip controller={controller} />}
      {emptyNote && liveMessages.length === 0 && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center px-6">
          <p className="text-center text-[13px] text-textMuted">{emptyNote}</p>
        </div>
      )}
    </div>
  );
});

export default ChatMessageList;
