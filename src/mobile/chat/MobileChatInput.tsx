// Lean touch chat composer: text send, the shared emote/emoji picker, the
// channel wallet, and a menu that shares the trailing slot with Send. The
// picker and wallet tabs are the desktop composer's own components; the channel
// is a prop so the composer targets the tab in view, not the playing stream.
import React, { Fragment, useCallback, useEffect, useId, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { invoke } from '@tauri-apps/api/core';
import { ChatCircleText, DotsThreeVertical, LockSimple, WarningCircle, X } from 'phosphor-react';
import { emotePanelHeight, useLastKeyboardHeight } from '../ui/keyboardHeight';
import { CircleSlash, Inbox as InboxIcon, X as XIcon } from 'lucide-react';
import { KeyboardHideIcon, KeyboardShowIcon } from '../ui/KeyboardHideIcon';
import { useAppStore } from '../../stores/AppStore';
import { refreshChannelEmotes, sendChannelMessage, subscribeOwnLines, typedTextOf, useChatConnectionStore } from '../../stores/chatConnectionStore';
import { sliceLookupKey } from '../../utils/providerKey';
import { varyRepeat } from '../../utils/sentContent';
import type { EmoteSet } from '../../services/emoteService';
import { Logger } from '../../utils/logger';
import { EmotePickerPanel, useSwappingSmiley } from '../../components/chat/EmotePickerPanel';
import { CheerBar } from '../../components/chat/CheerBar';
import { TimeoutDetails } from '../../components/chat/TimeoutDetails';
import { ReplyContextCard } from '../../components/chat/ReplyContextCard';
import { replyTint } from '../../components/chat/replyThread';
import type { BackendChatMessage } from '../../services/twitchChat';
import { capRoomDrafts } from './chatDrafts';
import type { RestrictionNotice } from '../../hooks/useChatRestriction';
import { useTwitchSlowMode } from '../../hooks/useTwitchSlowMode';
import { isPacedChatLine } from '../../stores/chatSlowModeStore';
import { useCheerDraft } from '../../stores/cheerPromptStore';
import { WalletSheet } from '../../components/chat/ChannelWallet';
import { SplitWalletGlyph, WalletChestGlyph } from '../../components/chat/SplitWalletGlyph';
import { ChannelPointsIcon } from '../../components/ChannelPointsIcon';
import { useChannelPoints } from './useChannelPoints';
import { MobileEmoteCarousel } from './MobileEmoteCarousel';
import { emoteSearchTrigger, getWordRange, insertAtCaret, replaceInputRange, type EmoteTabCandidate } from '../../utils/chatInputWord';
import { matchEmoteFill, rowsToTabCandidates, createRequestSeq } from '../../services/emoteMatch';
import { ComposerMenuSheet } from './ComposerMenuSheet';
import { t as translate, useT } from '../../i18n';
import { closeInboxSheet, setComposerBusy, toggleInboxSheet, useMentionsStore, type InboxSurface } from '../mentions/mentionInbox';
import { fitCount } from '../../utils/fitNumber';
import { InboxTray } from '../mentions/InboxTray';
import { INBOX_SPRING } from '../mentions/inboxText';
import { MobileSheet } from '../ui/MobileSheet';
import { MobileCommandSheet } from './MobileCommandSheet';
import { applySlashOutcome, handleSlashCommand, runSlashCommand, type SlashOutcome } from '../../utils/commandHandler';
import { StreakBanners, type ArmedShare } from './StreakBanners';
import { LegendaryStrip } from './LegendaryStrip';
import type { ChatWarningView, RoomModeKind, RoomModeView, SendChannelOutcome } from '../../stores/chatConnectionStore';
import { WarningBox } from './WarningBox';
import type { ProviderId } from '../../types/providers';
import { isTwitchStream } from '../../utils/streamProvider';
import { formatShortCount } from '../../utils/streamStats';
import { bitsOn } from '../../utils/wallet';
import { usePlatformAccountStore } from '../../stores/platformAccountStore';
import { ManageChannelSheet, type ManageSheetPage } from './ManageChannelSheet';
import { ModerationSheet } from './ModerationSheet';
import { accountChanged, useStreamManager, useTwitchAccount } from '../../services/streamManager';
import { acceptsComposerEvent, managesHere, type PaneEventDetail } from '../../components/chat/managerStore';
import { useHiddenPinWaiting, usePinsOpen } from '../watch/pinsOpen';
import { useOutsidePress } from '../../hooks/useOutsidePress';
import { useLegendaryCollectionAsk } from '../../stores/legendaryStore';
import { measureText, pickFittingText } from './placeholderFit';
import { PhoneHintLayer, RoomDeckFace } from '../../components/chat/ComposerDeck';
import { summarizeRoomModes } from '../../components/chat/roomModeSummary';
import { phoneHints, useGifsOffered } from '../../components/chat/composerHints';
import { useLowPower } from '../../utils/lowPower';

// The emote menu takes the keyboard's place, at the keyboard's last height,
// the platform's own emoji-keyboard pattern: the emote button swaps one for
// the other and the composer stays where it was, so the field can be watched
// filling while several emotes are tapped. It fills the wrapper that sizes it.
const PANEL_CLASS = 'h-full w-full border-t border-borderSubtle flex flex-col overflow-hidden !bg-background';

/** About 12 characters of the placeholder at 15 px: the least the field
 *  keeps before the inbox tray leaves a narrow bar. */
const FIELD_MIN_PX = 92;
const FOLD_HYSTERESIS_PX = 12;
/** What the tray takes from the field: its 40 px and the 6 px gap. */
const TRAY_ROOM = 46;

const END_MARK = 'absolute inset-0 flex items-center justify-center transition-opacity duration-200 pointer-events-none';
const sendGlyph = (
  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
  </svg>
);

/** Twitch's message limit; the counter shows from COUNTER_FROM characters. */
const MESSAGE_LIMIT = 500;
const COUNTER_FROM = 400;

interface SendFailure {
  text: string;
  why: string;
}

/** An invoke rejection in words: Rust commands reject with a plain string. */
function failureWords(err: unknown): string {
  if (typeof err === 'string' && err.trim()) return err;
  if (err instanceof Error && err.message) return err.message;
  return translate('m-mobile-chat-input-failure');
}

export function composerRoomKey(provider: ProviderId, login: string | null | undefined): string {
  return login ? `${provider}:${login.toLowerCase()}` : '';
}

/** Whether you can send in this room, as Rust decided it (room_modes.rs). */
export interface ChatGating {
  labels: string[];
  blocked: RoomModeKind | null;
  reason: string | null;
  /** The room's modes in full for the chat menu, whatever the composer's
   *  room-mode icons are set to. */
  view?: RoomModeView | null;
  /** A moderator's warning you have not acknowledged: the field stays locked
   *  behind the Acknowledge box above it. */
  warning?: ChatWarningView | null;
  restriction: RestrictionNotice | null;
}

interface Props {
  channel: string | null;
  sliceKey?: string | null;
  /** Only Twitch rooms get points, commands and
   *  the Twitch send path; anything else sends through its own adapter. */
  provider: ProviderId;
  channelId: string | null;
  channelLabel: string | null;
  gating: ChatGating;
  /** The room's chat modes in Rust's words, or null while hidden or none: a mode that holds you
   *  back names itself in place of "Send a message". */
  roomModes?: RoomModeView | null;
  emotes: EmoteSet | null;
  replyTo?: { messageId: string; username: string; shownName?: string; color?: string } | null;
  /** The answered message, when chat still holds it, for the reply bar's quote. */
  replyRow?: BackendChatMessage | null;
  onCancelReply?: () => void;
  /** A send finished, with the reply it went out with: the pane clears the draft only if it is
   *  still that one. */
  onReplySent?: (sentWith: string | null) => void;
  /** Set to this box's reply focus while it is mounted: the keyboard, or the emote panel in an
   *  emote-only room. The pane calls it inside the touch that started the reply. */
  focusRef?: React.MutableRefObject<(() => void) | null>;
  draftStateRef?: React.MutableRefObject<((roomKey: string) => { isEmpty: boolean; edits: number }) | null>;
  isModerator: boolean;
  modToolsOn: boolean;
  onToggleModTools: () => void;
  onAddChat: () => void;
  onReload: () => void;
  /** Absent for the stream-following tab, which is not closable. */
  onCloseChat?: () => void;
  onOpenProfiles?: () => void;
  inboxSurface?: InboxSurface;
  /** The pane is mounted but out of sight: the stream manager is not read. */
  paused?: boolean;
  /** The chat pane this box belongs to, so a slash command's page action
   *  (/poll, /clearmessages) reaches only this pane. */
  source?: string;
  /** Room kept free at the row's trailing end for a control the host draws
   *  beside the box (the tall layout's chat button, SN-40), in px. */
  trailingSlot?: number;
  /** A chat column too narrow for a usable bar (the side chat beside the video
   *  dragged thin, SN-268): the bar folds to one round button until it is
   *  tapped. The host widens the column while it is open and folds it again on
   *  `onClose`. Absent wherever the bar always has room. */
  fold?: ComposerFold;
}

export interface ComposerFold {
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
}

// Memoized below. The pane re-renders on every arriving chat message and the
// composer's props barely ever change, so without this the whole input subtree
// (and the emote work behind it) is rebuilt at chat's message rate. The memo is
// only worth anything while every callback prop stays referentially stable, so
// keep them in useCallback on the pane side.
const MobileChatInputImpl: React.FC<Props> = ({
  channel,
  sliceKey,
  provider,
  channelId,
  channelLabel,
  gating,
  roomModes = null,
  emotes,
  replyTo,
  replyRow = null,
  onCancelReply,
  onReplySent,
  focusRef,
  draftStateRef,
  isModerator,
  modToolsOn,
  onToggleModTools,
  onAddChat,
  onReload,
  onCloseChat,
  onOpenProfiles,
  inboxSurface = 'watch',
  paused = false,
  source = '',
  trailingSlot = 0,
  fold,
}) => {
  const t = useT();
  const folded = !!fold && !fold.open;
  const currentUser = useAppStore((s) => s.currentUser);
  const isAuthenticated = useAppStore((s) => s.isAuthenticated);
  const chatInput = useAppStore((s) => s.settings.chat_input);
  const isTwitch = provider === 'twitch';
  const needsTwitchSignIn = isTwitch && !isAuthenticated && !currentUser;
  const notice = gating.restriction;
  const restriction = notice?.message;
  const detailsDescription = [
    notice?.reason && t('m-mobile-chat-input-reason', { reason: notice.reason }),
    notice?.timedOutBy && t('m-mobile-chat-input-timed-out-by', { name: notice.timedOutBy }),
  ].filter(Boolean).join('. ');
  const detailsId = useId();
  const kickConnected = usePlatformAccountStore((s) => s.kick.connected);
  const kickBusy = usePlatformAccountStore((s) => s.kick.busy);
  const needsKickSignIn = provider === 'kick' && !kickConnected;
  // One draft per room. A single field shared by every tab carried what you
  // typed in one room into the next, and Send then posted it there. A send
  // that is still in flight answers into the room it was typed in.
  const roomKey = composerRoomKey(provider, channel);
  const [drafts, setDrafts] = useState<Record<string, { text: string }>>({});
  const draftsRef = useRef(drafts);
  const editsRef = useRef<Record<string, number>>({});
  const [manageOpen, setManageOpen] = useState(false);
  const [managePage, setManagePage] = useState<ManageSheetPage>('home');
  const [moderationOpen, setModerationOpen] = useState(false);
  // The stream manager for this chat, read while it shows: moderators have a
  // badge, but an editor is known only from Rust's view, so the Manage channel
  // row shows once it says you manage here.
  const account = useTwitchAccount();
  const twitchRoom = isTwitch && !!channel && !!channelId;
  const manager = useStreamManager(
    twitchRoom ? channelId : null,
    channel ?? '',
    twitchRoom && !paused && !!account,
    isModerator ? 'moderator' : '',
  );
  const manages = managesHere({
    twitch: twitchRoom,
    signedIn: !!account,
    replay: false,
    modBadge: isModerator,
    broadcaster: !!account && channelId === account,
    pages: manager.view && manager.view.channel_id === channelId ? manager.view.pages.length : null,
  });
  // Known not to be yours to manage: the sheet is gone, and it must not come
  // back open by itself later. While still unknown it stays asked for: a typed
  // /poll Rust already allowed opens as soon as this chat's view lands.
  if (manageOpen && manages === 'no') setManageOpen(false);
  // Another Twitch account: nothing opened as the last one stays open.
  const [seenAccount, setSeenAccount] = useState(account);
  if (account !== null && account !== seenAccount) {
    setSeenAccount(account);
    if (accountChanged(seenAccount, account)) {
      setManageOpen(false);
      setModerationOpen(false);
    }
  }
  useEffect(() => {
    const open = (e: Event) => {
      const detail = (e as CustomEvent<PaneEventDetail>).detail;
      if (!acceptsComposerEvent(detail, source, channel)) return;
      if (detail?.kind !== 'poll' && detail?.kind !== 'prediction') return;
      setManagePage(detail.kind);
      setManageOpen(true);
    };
    window.addEventListener('streamnook-open-poll-composer', open);
    return () => window.removeEventListener('streamnook-open-poll-composer', open);
  }, [source, channel]);
  const pins = usePinsOpen();
  const hiddenPinWaiting = useHiddenPinWaiting();
  const draft = drafts[roomKey];
  const text = draft?.text ?? '';
  const setDraftFor = useCallback((key: string, next: string | ((prev: string) => string), submitted?: { text: string }) => {
    const current = draftsRef.current;
    if (submitted && current[key] !== submitted) return;
    const prev = current[key]?.text ?? '';
    const value = typeof next === 'function' ? next(prev) : next;
    if (value === prev) return;
    const out = { ...current };
    if (value) {
      delete out[key];
      out[key] = { text: value };
      capRoomDrafts(out, key);
    } else {
      delete out[key];
    }
    draftsRef.current = out;
    editsRef.current[key] = (editsRef.current[key] ?? 0) + 1;
    setDrafts(out);
  }, []);
  const setText = (next: string | ((prev: string) => string)) => setDraftFor(roomKey, next);
  // A message the room did not take stays in its draft with why, until it is
  // sent again or discarded. Editing it makes it a new message, so the line
  // shows only while the field still holds the text that failed.
  const [failures, setFailures] = useState<Record<string, SendFailure>>({});
  const setFailureFor = useCallback((key: string, failure: SendFailure | null) => {
    setFailures((f) => {
      if (!failure && !(key in f)) return f;
      const out = { ...f };
      if (failure) out[key] = failure;
      else delete out[key];
      return out;
    });
  }, []);
  const failure = failures[roomKey];
  const shownFailure = failure && text.trim() === failure.text ? failure : null;
  // A Twitch line refused after it left (or in a room not on screen) comes
  // back to that room's draft with why, the same Retry and Discard as a send
  // that failed here; a room whose draft holds other words keeps it in chat
  // as a Not sent row instead.
  useEffect(
    () =>
      subscribeOwnLines({
        refused: (sent) => {
          const line = { ...sent, text: typedTextOf(sent.text) };
          const key = `twitch:${line.key}`;
          const held = draftsRef.current[key]?.text ?? '';
          if (held.trim() && held.trim() !== line.text.trim()) return 'kept';
          const restored = { text: held.trim() ? held : line.text };
          const out = { ...draftsRef.current, [key]: restored };
          capRoomDrafts(out, key);
          draftsRef.current = out;
          editsRef.current[key] = (editsRef.current[key] ?? 0) + 1;
          setDrafts(out);
          setFailureFor(key, { text: line.text.trim(), why: line.reason });
          return 'restored';
        },
        put: (sent) => {
          const key = `twitch:${sent.key}`;
          const text = typedTextOf(sent.text);
          setDraftFor(key, (prev) => (prev.trim() ? `${prev} ${text}` : text));
          return true;
        },
      }),
    [setDraftFor, setFailureFor],
  );
  const [emotesOpen, setEmotesOpen] = useState(false);
  // A folded bar has no room for the panel; it opens again with the bar.
  if ((folded || restriction) && emotesOpen) setEmotesOpen(false);
  const keyboardHeight = useLastKeyboardHeight();
  const panelSwipe = useRef<number | null>(null);
  const emoteButtonRef = useRef<HTMLButtonElement>(null);
  // The whole composer: the emote picker's company (typing, sending and the
  // emote button leave it open, as on the iPhone) and the suggestions'.
  const composerRef = useRef<HTMLDivElement>(null);
  const [suggestionsHiddenFor, setSuggestionsHiddenFor] = useState<string | null>(null);
  const [pointsOpen, setPointsOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const trayRight = chatInput?.inbox_button_side === 'right';
  // A message bar dragged narrow (the side chat beside the video) gives the
  // field priority: the tray stays off the bar while it would leave the field
  // under about 12 characters, and the chat menu carries the inbox and its
  // count instead. Read from the field's real width, so any narrow bar
  // behaves the same; the gap between the two thresholds keeps it from
  // flickering at the edge.
  const [trayFolded, setTrayFolded] = useState(false);
  const [fieldBox, setFieldBox] = useState<{ width: number; font: string }>({ width: 0, font: '' });
  const inboxUnread = useMentionsStore((s) => s.unreadTotal);
  const [commandsOpen, setCommandsOpen] = useState(false);
  if (restriction && commandsOpen) setCommandsOpen(false);
  const [sending, setSending] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  // The folded bar opens inside the tap that asked for it (the button, or a
  // reply swipe): the bar is rendered synchronously, so the field exists to take
  // the keyboard while the touch still counts as the user's.
  const visibleComposer = useRef({ fold, roomKey, draft });
  useEffect(() => {
    visibleComposer.current = { fold, roomKey, draft };
  }, [fold, roomKey, draft]);
  const unfold = useCallback(() => {
    const f = visibleComposer.current.fold;
    if (f && !f.open) flushSync(() => f.onOpen());
  }, []);
  const [collectionAsk, setCollectionAsk] = useState(0);
  const showCollectionHere = () => {
    unfold();
    setPointsOpen(false);
    inputRef.current?.blur();
    setEmotesOpen(true);
    setCollectionAsk((n) => n + 1);
  };
  useLegendaryCollectionAsk(
    isTwitch && channel && !restriction ? { channelId: channelId ?? null, login: channel } : null,
    showCollectionHere,
  );
  // The pane starts a reply from inside a touch handler and calls this there, so the keyboard
  // rises with it. In an emote-only room the emote panel is how one types, so it opens instead.
  const emoteOnly = gating.blocked === 'emote_only';
  useEffect(() => {
    if (!focusRef) return;
    const focus = () => {
      if (restriction) return;
      unfold();
      if (emoteOnly) setEmotesOpen(true);
      else inputRef.current?.focus();
    };
    focusRef.current = focus;
    return () => {
      if (focusRef.current === focus) focusRef.current = null;
    };
  }, [focusRef, emoteOnly, restriction, unfold]);
  useEffect(() => {
    if (!draftStateRef) return;
    const read = (key: string) => ({
      isEmpty: (draftsRef.current[key]?.text ?? '').trim().length === 0,
      edits: editsRef.current[key] ?? 0,
    });
    draftStateRef.current = read;
    return () => {
      if (draftStateRef.current === read) draftStateRef.current = null;
    };
  }, [draftStateRef]);
  // A streak share the banner armed: the next send goes to it instead of to
  // chat, with whatever is typed (nothing typed is fine).
  const armedShare = useRef<ArmedShare | null>(null);
  const [shareArmed, setShareArmed] = useState<'watch' | 'resub' | null>(null);
  // Whether the field has the keyboard: while it does, the commands button is
  // the way to put the keyboard away (scrolling the chat never does).
  const [typing, setTyping] = useState(false);
  const spellcheck = chatInput?.spellcheck_enabled ?? true;
  const hidePlaceholder = chatInput?.hide_placeholder ?? false;
  const hideEmoteButton = chatInput?.hide_emote_button ?? false;
  const lastSent = useRef<Map<string, string>>(new Map());

  // All Twitch composers share the sending account's cooldown for the room.
  // Other providers count their own room's wait from a successful send.
  const twitchSlowWait = useTwitchSlowMode(isTwitch && !shareArmed && isPacedChatLine(text) ? channel : null, currentUser?.user_id);
  const [slowUntil, setSlowUntil] = useState<Record<string, number>>({});
  const [clock, setClock] = useState(() => Date.now());
  const until = slowUntil[roomKey] ?? 0;
  const slowWait = isTwitch ? twitchSlowWait : Math.max(0, Math.ceil((until - clock) / 1000));
  useEffect(() => {
    if (until <= 0) return;
    const id = window.setInterval(() => {
      const t = Date.now();
      setClock(t);
      if (t >= until) window.clearInterval(id);
    }, 250);
    return () => window.clearInterval(id);
  }, [until]);
  const startProviderSlowWait = (key: string, ch: string) => {
    const slice = useChatConnectionStore.getState().channels.get(sliceLookupKey(provider, ch));
    const wait = slice?.roomState.modes?.slow_seconds ?? 0;
    const now = Date.now();
    setClock(now);
    setSlowUntil((s) => {
      if (wait <= 0 && !(key in s)) return s;
      const out = { ...s };
      if (wait > 0) out[key] = now + wait * 1000;
      else delete out[key];
      return out;
    });
  };
  const { currentSmiley, cycleEmoteSmiley } = useSwappingSmiley();
  // The wallet follows the chat you are typing in: a cheer posts in that room,
  // and its rewards are that channel's.
  //
  // The watched stream's bonus chest still has to be collected when you are
  // typing somewhere else: Twitch only offers a chest on the channel it
  // believes you watch, and on the phone nothing else collects it. A second
  // hook on the stream does that and shows nothing.
  //
  // Points are Twitch's. While a Kick stream plays, currentStream carries a Kick
  // numeric id, and handed to GQL that id names an unrelated Twitch channel.
  const streamIsTwitch = useAppStore((s) => isTwitchStream(s.currentStream));
  const streamLogin = useAppStore((s) => s.currentStream?.user_login);
  const streamId = useAppStore((s) => s.currentStream?.user_id);
  const points = useChannelPoints(isTwitch && !paused ? channel : null, isTwitch && !paused ? channelId : null);
  const streamElsewhere =
    !paused && streamIsTwitch && !!streamLogin && streamLogin.toLowerCase() !== (isTwitch ? channel?.toLowerCase() : null);
  useChannelPoints(streamElsewhere ? streamLogin : null, streamElsewhere ? streamId : null);
  const walletBits = points.bits;
  const composerCheer = useCheerDraft(isTwitch ? channel : null, text);
  const cheerBlocked = !!composerCheer && composerCheer.problems.length > 0;
  const hasWallet = isTwitch && !!channel && !!channelId && (points.balance !== null || !!walletBits);
  // Wallet balance: Always puts the short balance beside the icon; Hidden (and
  // a saved desktop On hover, which a touch cannot do) keeps just the icon.
  const balanceAlways = useAppStore(
    (s) => s.settings.chat_input?.show_points_balance_inline === true && s.settings.chat_input?.hide_points_balance !== true,
  );
  const hideBitsBalance = useAppStore((s) => s.settings.chat_input?.hide_bits_balance === true);
  const shownBalances =
    balanceAlways && !pointsOpen && !points.availableClaimId
      ? [points.balance, hideBitsBalance ? null : (walletBits?.balance ?? null)].filter((n): n is number => n !== null)
      : [];
  const pointsArt = (size: number) =>
    points.iconUrl ? (
      <img src={points.iconUrl} alt="" style={{ width: size, height: size }} className="object-contain" draggable={false} />
    ) : (
      <ChannelPointsIcon size={size} />
    );
  const hasPointsButton = !!channel && !!channelId && points.balance !== null;
  useEffect(() => {
    if (!hasPointsButton || !channel) return;
    invoke('get_channel_rewards', { channelId: channel }).catch(() => {});
  }, [hasPointsButton, channel]);

  const flash = points.gain;
  const clearFlash = points.clearGain;

  const modeSummary = summarizeRoomModes(roomModes ?? gating.view ?? null);
  const hardBarrierBlocked =
    gating.blocked === 'subs_only' || gating.blocked === 'followers_only' || !!modeSummary.hardBlocked || !!gating.warning;
  const canSend = !!text.trim() || !!shareArmed;

  const send = async () => {
    if (restriction || hardBarrierBlocked || slowWait > 0) return;
    if (armedShare.current) {
      const key = roomKey;
      const shared = await armedShare.current(text.trim());
      if (shared && draft) setDraftFor(key, '', draft);
      return;
    }
    const message = text.trim();
    if (!message || !channel || sending) return;
    // Captured now: the answer lands in this room even if you switch tabs.
    const key = roomKey;
    const sent = () => {
      // The field stays editable while Twitch answers. A newer guess belongs to the next send.
      setDraftFor(key, '', draft);
      setFailureFor(key, null);
      const visible = visibleComposer.current;
      if (visible.roomKey === key && visible.draft === draft) visible.fold?.onClose();
    };
    const failed = (why: string) => setFailureFor(key, { text: message, why });
    // The reply this send goes out with: a reply started while it is on its way is kept.
    const sentWith = replyTo?.messageId ?? null;
    if (!isTwitch) {
      // Commands that need no Twitch API (text tools, /song, /songs, your own
      // commands) run in Rust for any platform's chat, the desktop's rule; Rust
      // answers "not mine" for the rest, which would post as text here.
      let body = message;
      if (message.startsWith('/')) {
        const answer = await runSlashCommand(message, '', key).catch((err: unknown) => {
          Logger.warn('[MobileChatInput] run_slash_command failed:', err);
          return null;
        });
        if (!answer?.handled) {
          useAppStore.getState().addToast(translate('m-mobile-chat-input-commands-twitch-only'), 'info');
          return;
        }
        const reply: { text?: string } = {};
        await applySlashOutcome(
          answer,
          key,
          '',
          (msg) => {
            reply.text = msg;
          },
          source,
        );
        if (reply.text === undefined) {
          sent();
          return;
        }
        body = reply.text;
      }
      setSending(true);
      try {
        // The platform can accept the request and still refuse the message
        // (slow mode, followers-only, a banned word).
        // YouTube/TikTok live chat has no reply threads: prepend a single
        // @mention (never @@) and clear replyTo, matching desktop (SN-704).
        const isMentionReply = (provider === 'youtube' || provider === 'tiktok') && !!replyTo;
        const sendText = isMentionReply
          ? `@${replyTo.username.replace(/^@+/, '')} ${body}`
          : body;
        const outcome = await invoke<{ is_sent: boolean; drop_reason: string | null }>(
          'provider_send_message',
          {
            provider,
            channel: channel.toLowerCase(),
            text: sendText,
            replyTo: isMentionReply ? null : (replyTo?.messageId ?? null),
          },
        );
        if (outcome && outcome.is_sent === false) {
          failed(outcome.drop_reason || t('chat-why-refused'));
          return;
        }
        sent();
        startProviderSlowWait(key, channel);
        if (onReplySent) onReplySent(sentWith);
        else onCancelReply?.();
      } catch (err) {
        Logger.warn('[MobileChatInput] send failed:', err);
        failed(failureWords(err));
      } finally {
        setSending(false);
      }
      return;
    }
    if (!currentUser) {
      // Signed in with the profile still on its way, or signed out (anonymous
      // read-only chat): keep the draft and say why, never drop it silently.
      failed(
        useAppStore.getState().isAuthenticated
          ? t('chat-why-profile-loading')
          : t('chat-why-signin-send'),
      );
      return;
    }
    const identity = {
      username: currentUser.login || currentUser.username,
      displayName: currentUser.display_name || currentUser.username,
      userId: currentUser.user_id,
      color: undefined,
      badges: '',
    };
    // Chat text to the room. With Duplicate sends on, a repeat of the last
    // line sent here goes out varied or plain, whichever differs from that
    // line (varyRepeat, the desktop composer's rule); commands are never
    // deduplicated by Twitch, so they go as typed.
    const chatSend = async (msg: string, reply?: string) => {
      const text =
        !!useAppStore.getState().settings.chat_input?.bypass_duplicate && !msg.startsWith('/')
          ? varyRepeat(msg, lastSent.current.get(key))
          : msg;
      lastSent.current.set(key, text.trimEnd());
      return sendChannelMessage(channel, text, identity, reply);
    };
    setSending(true);
    try {
      let outcome: SendChannelOutcome | null;
      // Slash commands are Helix/GQL calls on the desktop handler, never chat
      // text: same handler, same identity, the room's own broadcaster id (a
      // secondary tab's, not the stream's).
      if (message.startsWith('/')) {
        if (!channelId) {
          useAppStore.getState().addToast(translate('m-mobile-chat-input-commands-open-stream'), 'info');
          return;
        }
        const chat: { pending?: Promise<SendChannelOutcome | null>; runFailed?: boolean } = {};
        const handled = await handleSlashCommand(
          message,
          channelId,
          channel,
          (msg) => {
            chat.pending = chatSend(msg);
          },
          0,
          source,
          () => {
            chat.runFailed = true;
          },
        );
        if (chat.runFailed) return;
        if (handled && !chat.pending) {
          sent();
          return;
        }
        outcome = chat.pending ? await chat.pending : await chatSend(message, replyTo?.messageId);
      } else {
        // Plain text can be one of your own commands (those that need no
        // slash), which Rust runs like the slash ones. Only asked when one is
        // saved, so ordinary chat makes no extra call (the desktop's rule).
        // A dispatch that fails sends the text as typed: it is chat first.
        const own = useAppStore.getState().settings.chat_commands?.user_commands;
        let answer: SlashOutcome | null = null;
        if (channelId && own?.some((c) => c.enabled && c.require_slash === false)) {
          answer = await runSlashCommand(message, channelId, channel).catch((err: unknown) => {
            Logger.warn('[MobileChatInput] run_slash_command failed:', err);
            return null;
          });
        }
        if (answer?.handled) {
          const chat: { pending?: Promise<SendChannelOutcome | null> } = {};
          await applySlashOutcome(
            answer,
            channel,
            channelId ?? '',
            (msg) => {
              chat.pending = chatSend(msg);
            },
            source,
          );
          if (!chat.pending) {
            sent();
            return;
          }
          outcome = await chat.pending;
        } else {
          outcome = await chatSend(message, replyTo?.messageId);
        }
      }
      if (!outcome) {
        failed(t('chat-why-not-connected'));
        return;
      }
      // A line Twitch may have posted is never offered for Retry: its row
      // waits in chat for the echo and says so if none comes.
      if (outcome.is_sent === false && !outcome.unconfirmed && !outcome.held) {
        if ((outcome.slow_mode_wait_ms ?? 0) > 0) setFailureFor(key, null);
        else failed(outcome.drop_reason || t('chat-why-refused'));
        return;
      }
      sent();
      if (onReplySent) onReplySent(sentWith);
      else onCancelReply?.();
    } catch (err) {
      Logger.error('[MobileChatInput] send failed:', err);
      failed(failureWords(err));
    } finally {
      setSending(false);
    }
  };

  const discardFailure = () => {
    setDraftFor(roomKey, '');
    setFailureFor(roomKey, null);
  };

  const insertEmote = (token: string) => {
    if (restriction) return;
    setText((t) => insertAtCaret(t, t.length, t.length, token).text);
    if (!emotesOpen) inputRef.current?.focus();
  };

  // Completes the LAST word, rather than reading the caret. On a phone the
  // caret is essentially always at the end, and the real position would not
  // re-run this anyway: moving it changes no state. A trailing space falls out
  // of this correctly, since the word at the end is then empty.
  const [wordStart, wordEnd] = getWordRange(text, text.length);
  const word = text.slice(wordStart, wordEnd);
  // The desktop's emote fill menu, asked the same way (ranked in Rust over the
  // sets it already holds), so a word lists the same emotes in the same order
  // on every app. Each answer is kept with the word it answers, so a late
  // reply for an older word is never shown.
  const [answered, setAnswered] = useState<{ word: string; items: EmoteTabCandidate[] }>({ word: '', items: [] });
  const [suggestSeq] = useState(createRequestSeq);
  const colonOnly = chatInput?.emote_suggest_colon_only ?? false;
  const wordAllowedForFill =
    !colonOnly || word.startsWith('@') || emoteSearchTrigger(word, word.length) !== null;
  useEffect(() => {
    if (!word || !channel || !wordAllowedForFill) return;
    const n = suggestSeq.next();
    void matchEmoteFill({ provider, channel, channelId }, word).then((res) => {
      if (!suggestSeq.isCurrent(n)) return;
      setAnswered({ word, items: rowsToTabCandidates(res.rows) });
    });
  }, [
    word,
    channel,
    channelId,
    provider,
    suggestSeq,
    wordAllowedForFill,
    chatInput?.emote_suggest_colon_only,
    chatInput?.emote_colon_match_mode,
    chatInput?.emote_tab_complete_match_mode,
  ]);
  const suggestions = word && wordAllowedForFill && answered.word === word ? answered.items : [];

  // What the empty field says: why you cannot send when a mode stops you, the
  // slow-mode wait, else "Send a message" (nothing when Settings hides it). A
  // mode that only may hold you back is said once, by its icon at the field's
  // end; the chat menu names it in full.
  // Longest wording first; the field shows the first that fits on its line.
  const placeholderWordings: string[] = gating.warning
    ? [gating.warning.prompt]
    : shareArmed
    ? [shareArmed === 'watch' ? t('chat-watch-streak') : t('chat-resub')]
    : gating.blocked
    ? [
        ...(modeSummary.binding.length >= 2 && modeSummary.prompt ? [modeSummary.prompt] : []),
        gating.reason ?? t('m-mobile-chat-input-restricted'),
      ]
    : slowWait > 0
      ? [t('m-mobile-chat-input-slow-long', { seconds: slowWait }), t('m-mobile-chat-input-slow-short', { seconds: slowWait })]
      : hidePlaceholder
        ? []
        : replyTo
          ? [t('chat-reply-to', { name: (replyRow?.display_name || replyTo.shownName || replyTo.username).replace(/^@+/, '') }), t('chat-send-placeholder')]
          : modeSummary.prompt
            ? [modeSummary.prompt, modeSummary.promptShort ?? modeSummary.prompt]
            : roomModes?.prompt
              ? [roomModes.prompt, roomModes.prompt_short ?? roomModes.prompt]
              : [t('chat-send-placeholder')];
  const placeholder = pickFittingText(placeholderWordings, fieldBox.width - 2, (t) => measureText(t, fieldBox.font));
  // The teaching placeholder, desktop's (chat/ComposerDeck): while the plain
  // prompt shows and the box is empty, some chats say "Search a GIF" instead
  // of the prompt (one pick per chat, the next after each message, never on
  // a timer), where the channel offers GIFs (Twitch). The phone teaches no
  // "/": typing it brings no command list here; commands have their own
  // button in the field.
  const motionMode = useAppStore((s) => s.settings.motion_mode);
  const lowPower = useLowPower();
  const gifsOffered = useGifsOffered(isTwitch, channelId);
  const deckGifs = gifsOffered && !hideEmoteButton && !roomModes?.modes.some((m) => m.kind === 'emote_only');
  const hintGate = phoneHints({
    gifs: deckGifs,
    plainPrompt:
      !restriction && !gating.warning && !shareArmed && !gating.blocked && slowWait <= 0 && !hidePlaceholder && !roomModes?.prompt && !replyTo && !needsKickSignIn && !needsTwitchSignIn,
    empty: text === '',
    typing,
    motionMode,
    lowPower,
  });
  const deckRoom = channel ? { provider, channel } : null;
  // Characters as Twitch counts them (code points, so an emoji is one).
  const charCount = text.length >= COUNTER_FROM ? Array.from(text).length : text.length;

  const showSuggestions =
    !restriction &&
    (chatInput?.emote_tab_complete_enabled ?? true) &&
    !emotesOpen &&
    !pointsOpen &&
    suggestions.length > 0 &&
    suggestionsHiddenFor !== text;
  const markSuggestionsInside = useOutsidePress(showSuggestions, [composerRef], () => setSuggestionsHiddenFor(text));
  // Sheets and panels of the unfolded bar count as inside (presses travel through portals).
  const markFoldInside = useOutsidePress(!!fold?.open, [composerRef], () => visibleComposer.current.fold?.onClose());
  const markInside = () => {
    markSuggestionsInside();
    markFoldInside();
  };

  // A new mention's card rises into the room just above the bar. The bar's own
  // risers use that room too (the suggestions strip over a draft, the emote
  // and wallet panels), so the card waits while one is up and shows once it
  // clears, after the send. A taller draft lifts the card with the bar.
  useEffect(() => {
    setComposerBusy(inboxSurface, showSuggestions || emotesOpen || pointsOpen);
  }, [inboxSurface, showSuggestions, emotesOpen, pointsOpen]);
  useEffect(() => () => setComposerBusy(inboxSurface, false), [inboxSurface]);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    let padX = 0;
    let font = '';
    let styleDirty = true;
    const syncStyle = () => {
      const style = getComputedStyle(el);
      padX = parseFloat(style.paddingLeft || '0') + parseFloat(style.paddingRight || '0');
      font = style.font;
      styleDirty = false;
    };
    const read = () => {
      if (styleDirty) syncStyle();
      const textWidth = el.clientWidth - padX;
      setFieldBox((prev) =>
        prev.width === textWidth && prev.font === font ? prev : { width: textWidth, font },
      );
      // Typing hides the tray anyway, so the bar's resting width is not on
      // screen to judge by; the call waits for the keyboard to go.
      if (document.activeElement === el) return;
      const w = el.clientWidth;
      setTrayFolded((prev) =>
        prev ? w - TRAY_ROOM < FIELD_MIN_PX + FOLD_HYSTERESIS_PX : w < FIELD_MIN_PX,
      );
    };
    const invalidateStyle = () => {
      styleDirty = true;
      read();
    };
    read();
    const observer = new ResizeObserver(read);
    observer.observe(el);
    const rootObserver =
      typeof MutationObserver !== 'undefined' ? new MutationObserver(invalidateStyle) : null;
    rootObserver?.observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'class'] });
    document.fonts?.addEventListener?.('loadingdone', invalidateStyle);
    return () => {
      observer.disconnect();
      rootObserver?.disconnect();
      document.fonts?.removeEventListener?.('loadingdone', invalidateStyle);
    };
  }, [folded, hideEmoteButton]);
  // Send is always the right end's job; the swap setting decides which of the
  // tray and the chat menu sits left. A narrow bar folds the tray away.
  const leftEnd: 'tray' | 'menu' | null = trayFolded ? null : trayRight ? 'menu' : 'tray';
  const rightEnd: 'tray' | 'menu' = trayFolded ? 'menu' : trayRight ? 'tray' : 'menu';
  const endMode: 'send' | 'keyboardUp' | 'keyboard' | 'tray' | 'menu' = restriction
    ? rightEnd
    : canSend
      ? 'send'
      : emotesOpen
        ? 'keyboardUp'
        : typing
          ? 'keyboard'
          : rightEnd;
  const backToKeyboard = () => {
    setEmotesOpen(false);
    inputRef.current?.focus();
  };
  const inboxOpenHere = useMentionsStore((s) => s.sheetIn === inboxSurface);
  const openMenu = () => {
    setEmotesOpen(false);
    setPointsOpen(false);
    setMenuOpen(true);
  };

  const completeWith = (token: string) => {
    setText((t) => {
      const [start] = getWordRange(t, t.length);
      return `${t.slice(0, start)}${token} `;
    });
    inputRef.current?.focus();
  };

  return (
    // Bottom padding: ride the soft keyboard (--sn-kb, pushed by the native
    // WindowInsets bridge; targetSdk 36 edge-to-edge ignores adjustResize) and
    // clear the gesture pill when the keyboard is closed. SUM, not max: the
    // bridge reports the keyboard height minus the gesture bar, so the full
    // lift above the keyboard is kb + safe-b (max left the input clipped by
    // exactly the gesture-bar height).
    <div
      ref={composerRef}
      data-chat-composer=""
      onPointerDownCapture={markInside}
      // Over the tall layout's black there is no edge to draw (SN-40).
      className={`shrink-0 ${trailingSlot > 0 ? '' : 'border-t border-borderSubtle'}`}
      style={{
        paddingBottom: 'calc(var(--sn-kb, 0px) + var(--sn-safe-b, 0px) + 10px)',
        paddingRight: trailingSlot > 0 ? trailingSlot : undefined,
        transition: 'padding-bottom 0.15s ease-out',
      }}
    >
      {/* Shareable streaks, same place desktop puts them: directly above the
          composer, because sharing sends whatever you have typed along with it. */}
      {!folded && !restriction && (
        <StreakBanners
          channel={channel}
          channelId={channelId}
          armedRef={armedShare}
          onArmedChange={setShareArmed}
          focusComposer={() => inputRef.current?.focus()}
        />
      )}
      {!folded && !restriction && !shareArmed && isTwitch && !!channel && (
        <LegendaryStrip onOpen={showCollectionHere} />
      )}
      {gating.warning && channelId && <WarningBox warning={gating.warning} roomId={channelId} />}
      {folded ? (
        <div className="flex justify-end px-2.5 pt-2">
          <button
            onClick={() => {
              unfold();
              if (emoteOnly && !restriction) setEmotesOpen(true);
              else inputRef.current?.focus();
            }}
            className="chrome-glaze chrome-glaze--control relative shrink-0 flex items-center justify-center w-10 h-10 text-textSecondary active:text-textPrimary"
            aria-label={restriction ?? (text ? t('m-mobile-chat-input-finish') : t('m-mobile-chat-input-write'))}
            aria-description={detailsDescription || undefined}
          >
            {restriction ? <LockSimple size={22} weight="bold" /> : <ChatCircleText size={22} weight="bold" />}
            {(text || replyTo) && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-accent" aria-hidden />
            )}
          </button>
        </div>
      ) : (
        <>
      {shownFailure && !restriction && (
        <div className="flex items-center gap-1.5 px-3 pt-1.5 text-[12.5px]" role="alert">
          <WarningCircle size={14} weight="fill" className="shrink-0 text-warning" />
          <span className="min-w-0 flex-1 line-clamp-2 text-textSecondary">{t('chat-not-sent', { why: shownFailure.why })}</span>
          <button
            onClick={() => void send()}
            disabled={sending || slowWait > 0}
            className="shrink-0 px-1.5 py-1 font-semibold text-accent active:opacity-70 disabled:opacity-50"
          >
            {t('chat-retry')}
          </button>
          <button
            onClick={discardFailure}
            className="shrink-0 px-1.5 py-1 text-textMuted active:text-textPrimary"
          >
            {t('chat-discard')}
          </button>
        </div>
      )}
      {notice && (
        <p id={detailsId} className="px-3 pt-1.5 text-xs tabular-nums text-warning">
          {notice.message}
          <TimeoutDetails notice={notice} />
        </p>
      )}
      {replyTo && (
        <ReplyContextCard
          key={replyTo.messageId}
          username={replyTo.shownName ?? replyTo.username}
          color={replyTo.color}
          row={replyRow && replyRow.id === replyTo.messageId ? replyRow : null}
          onCancel={() => onCancelReply?.()}
          phone
        />
      )}
      {/* sn-m-composer-row: the hype train's confetti lands on this row's
          controls (WatchScreen's ConfettiBurst `perchOn`). */}
      <div className="sn-m-composer-row relative flex items-end gap-1.5 px-2.5 pt-2">
        <AnimatePresence>
          {showSuggestions && (
            <MobileEmoteCarousel
              candidates={suggestions}
              onSelect={(tok) => completeWith(tok.insertText ?? tok.name)}
            />
          )}
        </AnimatePresence>
        {leftEnd && (
          <motion.div
            className="shrink-0 self-end"
            style={{ order: -1 }}
            initial={false}
            animate={{ width: typing ? 0 : 40, marginRight: typing ? -6 : 0 }}
            transition={INBOX_SPRING}
            aria-hidden={typing}
          >
            <motion.div
              initial={false}
              animate={{ x: typing ? -48 : 0, opacity: typing ? 0 : 1 }}
              transition={INBOX_SPRING}
              style={{ pointerEvents: typing ? 'none' : undefined }}
            >
              {leftEnd === 'tray' ? (
                <InboxTray surface={inboxSurface} side="left" />
              ) : (
                <button
                  onClick={openMenu}
                  className="chrome-glaze chrome-glaze--control relative shrink-0 flex items-center justify-center w-10 h-10 text-textSecondary active:text-textPrimary"
                  aria-label={t('m-mobile-chat-input-options')}
                >
                  <DotsThreeVertical size={22} weight="bold" />
                </button>
              )}
            </motion.div>
          </motion.div>
        )}
        {/* The emote trigger and the points button live INSIDE the field so the
            typing area keeps full width instead of being squeezed by chrome.
            Exactly 40px at one line, the height of the round button beside it.
            A longer message grows it to four lines, upward (the row is aligned
            to its end), and the buttons stay on the last line. */}
        <div
          className={`glass-input flex-1 min-w-0 min-h-10 flex items-end gap-1 py-px pr-2 ${hideEmoteButton ? 'pl-3' : 'pl-1'}`}
          style={
            replyTo
              ? { borderColor: `color-mix(in srgb, ${replyTint(replyRow?.color || replyRow?.tags?.color)} 45%, transparent)` }
              : undefined
          }
        >
          {!hideEmoteButton && !restriction && (
            <button
              ref={emoteButtonRef}
              onClick={() => {
                setPointsOpen(false);
                if (emotesOpen) {
                  backToKeyboard();
                  return;
                }
                cycleEmoteSmiley();
                inputRef.current?.blur();
                setEmotesOpen(true);
              }}
              className={`shrink-0 w-9 h-9 flex items-center justify-center text-[20px] leading-none active:opacity-70 ${
                emotesOpen ? 'text-accent' : ''
              }`}
              aria-label={isTwitch ? t('m-mobile-chat-input-emotes-gifs') : t('m-mobile-chat-input-emotes')}
              aria-pressed={emotesOpen}
            >
              <RoomDeckFace room={deckRoom} text={text} gifs={deckGifs} smiley={currentSmiley} />
            </button>
          )}
          {needsKickSignIn ? (
            <button
              onClick={() => void usePlatformAccountStore.getState().connect('kick')}
              disabled={kickBusy}
              className="flex-1 min-w-0 min-h-9 py-1 text-left text-[15px] font-medium text-accent disabled:opacity-60"
            >
              {kickBusy ? t('m-mobile-chat-input-kick-waiting') : t('m-mobile-chat-input-kick-sign-in')}
            </button>
          ) : needsTwitchSignIn ? (
            <button
              onClick={() => void useAppStore.getState().loginToTwitch()}
              className="flex-1 min-w-0 min-h-9 py-1 text-left text-[15px] font-medium text-accent"
            >
              {t('chat-signin-twitch-to-chat')}
            </button>
          ) : (
            <div className="relative flex-1 min-w-0 flex items-center">
            <textarea
              ref={inputRef}
              value={text}
              aria-label={restriction ? t('m-mobile-chat-input-unavailable') : undefined}
              aria-describedby={notice ? detailsId : undefined}
              onChange={(e) => setText(e.target.value)}
              data-keyboard-hide="own"
              onFocus={(e) => {
                // A surface out of sight refuses focus before this runs (refuseFocusIn): a field
                // that is no longer focused is not being typed in.
                if (document.activeElement !== e.currentTarget) return;
                setTyping(true);
                setEmotesOpen(false);
                closeInboxSheet();
              }}
              onBlur={() => setTyping(false)}
              onKeyDown={(e) => {
                // An IME's Enter confirms the composed word; it never sends.
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  void send();
                }
              }}
              onPaste={(e) => {
                const pasted = e.clipboardData.getData('text');
                if (!/[\r\n]/.test(pasted)) return;
                e.preventDefault();
                const el = e.currentTarget;
                replaceInputRange(el, el.selectionStart, el.selectionEnd, pasted.replace(/\s*[\r\n]+\s*/g, ' '));
              }}
              placeholder={restriction ? '' : placeholder}
              data-hint-layer={hintGate.layer ? '' : undefined}
              disabled={!!restriction || !!gating.blocked || !!gating.warning}
              spellCheck={spellcheck}
              autoCorrect={spellcheck ? 'on' : 'off'}
              rows={1}
              className="flex-1 min-w-0 resize-none bg-transparent py-[7.5px] text-[15px] leading-[1.4] text-textPrimary outline-none max-h-[99px] [field-sizing:content] placeholder:text-textMuted"
              enterKeyHint="send"
            />
            <PhoneHintLayer
              room={deckRoom}
              text={text}
              gifs={deckGifs}
              gate={hintGate}
              pick={(wordings) => pickFittingText(wordings, fieldBox.width - 2, (t) => measureText(t, fieldBox.font))}
              className="py-[7.5px] text-[15px] leading-[1.4] text-textMuted"
            />
            </div>
          )}
          {!needsKickSignIn && !needsTwitchSignIn && !restriction &&
            (charCount >= COUNTER_FROM ? (
              <span
                className={`shrink-0 h-9 flex items-center px-1 text-[12px] font-medium tabular-nums ${
                  charCount > MESSAGE_LIMIT
                    ? 'text-error'
                    : charCount >= MESSAGE_LIMIT - 20
                      ? 'text-warning'
                      : 'text-textMuted'
                }`}
                aria-label={t('m-mobile-chat-input-char-count', { count: charCount, limit: MESSAGE_LIMIT })}
              >
                {charCount}/{MESSAGE_LIMIT}
              </span>
            ) : null)}
          {/* Commands are Twitch calls (any other room would post the "/" as
              text), so only a Twitch room shows it. */}
          {isTwitch && channel && !restriction && (
            <button
              onClick={() => {
                setEmotesOpen(false);
                setPointsOpen(false);
                setCommandsOpen(true);
              }}
              className="shrink-0 w-9 h-9 flex items-center justify-center text-textSecondary active:opacity-70"
              aria-label={t('m-mobile-chat-input-commands')}
            >
              <CircleSlash size={19} strokeWidth={2} />
            </button>
          )}
          {/* Icon only unless Wallet balance is Always: a number at rest costs
              the message field real width, and the menu always prints it in
              full. What matters is the MOMENT of earning, which the flash and
              the floating amount carry. */}
          {hasWallet && (
            <button
              onClick={() => {
                // A waiting chest is collected on the way in. The rewards menu
                // has no concept of the chest, so without this the only route to
                // it would be turning auto-collect back on. Opening anyway is
                // deliberate: the menu is where the new balance shows up.
                if (points.availableClaimId) points.claimChest();
                setEmotesOpen(false);
                setPointsOpen((v) => !v);
              }}
              className={`relative shrink-0 h-9 flex items-center justify-center gap-1 active:opacity-70 ${
                shownBalances.length ? 'px-1.5' : 'w-9'
              } ${pointsOpen ? 'text-accent' : 'text-textSecondary'}`}
              aria-label={pointsOpen ? t('m-mobile-chat-input-wallet-close') : t('m-mobile-chat-input-wallet')}
            >
              {/* The amount, drifting up off the icon and dissolving.
                  Amber rather than the theme accent, on purpose: the accent is
                  the colour of everything else in the composer, so a credit
                  painted in it blended into the furniture. Amber is the one
                  thing on this bar wearing it, which is what makes a glance
                  catch it.

                  Keyed on a counter so two credits close together each get
                  their own animation instead of the second being swallowed as
                  "the same element". Centred via framer's own `x`, not a
                  Tailwind translate, since framer owns the transform property
                  and would overwrite it. */}
              <AnimatePresence>
                {flash && (
                  <motion.span
                    key={flash.id}
                    className="absolute left-1/2 pointer-events-none text-[15px] font-bold whitespace-nowrap"
                    style={{ color: 'var(--color-warning)' }}
                    initial={{ opacity: 0, x: '-50%', y: 0, scale: 0.65, filter: 'blur(0px)' }}
                    animate={{
                      opacity: [0, 1, 1, 0],
                      x: '-50%',
                      y: -38,
                      scale: [0.65, 1.18, 1, 1],
                      filter: ['blur(0px)', 'blur(0px)', 'blur(0px)', 'blur(2px)'],
                    }}
                    transition={{
                      duration: 1.45,
                      ease: [0.16, 1, 0.3, 1],
                      times: [0, 0.16, 0.55, 1],
                    }}
                    onAnimationComplete={clearFlash}
                  >
                    +{flash.amount}
                  </motion.span>
                )}
              </AnimatePresence>
              {/* Two amber pulses on the icon itself.
                  Driven by `filter`, not by text colour, because this is an
                  `<img>` whenever the channel has its own points art and colour
                  would do nothing to it. A drop-shadow in amber plus a
                  brightness lift reads as a flash on both the image and the
                  fallback glyph. Two beats, not one: a single pulse at this size
                  is easy to miss entirely, and more than two starts nagging. */}
              <motion.span
                className="flex items-center justify-center"
                animate={
                  flash
                    ? {
                        scale: [1, 1.3, 1, 1.3, 1],
                        filter: [
                          'drop-shadow(0 0 0 rgba(234,179,8,0)) brightness(1)',
                          'drop-shadow(0 0 7px rgba(234,179,8,0.95)) brightness(1.55)',
                          'drop-shadow(0 0 0 rgba(234,179,8,0)) brightness(1)',
                          'drop-shadow(0 0 7px rgba(234,179,8,0.95)) brightness(1.55)',
                          'drop-shadow(0 0 0 rgba(234,179,8,0)) brightness(1)',
                        ],
                      }
                    : { scale: 1 }
                }
                transition={{
                  duration: 1.15,
                  ease: [0.2, 0.8, 0.2, 1],
                  times: [0, 0.22, 0.45, 0.67, 1],
                }}
              >
                {pointsOpen ? (
                  <X size={19} weight="bold" />
                ) : points.availableClaimId ? (
                  <span className="chest-attention flex">
                    <WalletChestGlyph size={19} />
                  </span>
                ) : points.balance === null && walletBits?.gem_url ? (
                  <img src={walletBits.gem_url} alt="" className="w-[19px] h-[19px] object-contain" draggable={false} />
                ) : walletBits?.gem_url ? (
                  <SplitWalletGlyph points={pointsArt} pointsIcon={points.iconUrl} gemUrl={walletBits.gem_url} />
                ) : (
                  pointsArt(19)
                )}
              </motion.span>
              {shownBalances.map((balance, i) => (
                <Fragment key={i}>
                  {i > 0 && <span className="h-3 w-px bg-textSecondary/35" aria-hidden="true" />}
                  <span className="text-[12px] font-semibold tabular-nums leading-none whitespace-nowrap text-textPrimary">
                    {formatShortCount(balance)}
                  </span>
                </Fragment>
              ))}
            </button>
          )}
        </div>

        <button
          // Held on the press while typing, so the field keeps the keyboard
          // until the tap lands (and after a send, for the next message).
          onPointerDown={(e) => {
            if (typing) e.preventDefault();
          }}
          onClick={() => {
            if (endMode === 'send') {
              void send();
            } else if (endMode === 'keyboardUp') {
              backToKeyboard();
            } else if (endMode === 'keyboard') {
              inputRef.current?.blur();
            } else if (endMode === 'tray') {
              toggleInboxSheet(inboxSurface);
            } else {
              openMenu();
            }
          }}
          disabled={endMode === 'send' && (sending || slowWait > 0 || cheerBlocked || hardBarrierBlocked || !!restriction)}
          data-inbox-tray={rightEnd === 'tray' ? '' : undefined}
          style={{ order: 2 }}
          className={`chrome-glaze chrome-glaze--control relative shrink-0 flex items-center justify-center self-end w-10 h-10 transition-opacity duration-200 ${
            endMode === 'send' ? 'sn-send-ink' : inboxOpenHere && endMode === 'tray' ? 'text-textPrimary' : 'text-textSecondary active:text-textPrimary'
          } ${endMode === 'send' && (sending || cheerBlocked) ? 'opacity-50' : ''}`}
          aria-label={
            endMode === 'send'
              ? slowWait > 0
                ? t('m-mobile-chat-input-send-wait', { count: slowWait })
                : composerCheer
                  ? t('m-mobile-chat-input-cheer', { count: composerCheer.total })
                  : t('m-mobile-chat-input-send')
              : endMode === 'keyboardUp'
                ? t('m-mobile-chat-input-keyboard-show')
                : endMode === 'keyboard'
                ? t('m-mobile-chat-input-keyboard-hide')
                : endMode === 'tray'
                  ? inboxOpenHere
                    ? t('m-mobile-chat-input-inbox-close')
                    : inboxUnread > 0
                      ? t('m-mobile-chat-input-inbox-new', { count: inboxUnread })
                      : t('m-mobile-chat-input-inbox')
                  : trayFolded && inboxUnread > 0
                    ? t('m-mobile-chat-input-options-new', { count: inboxUnread })
                    : t('m-mobile-chat-input-options')
          }
        >
          <span
            aria-hidden
            className="absolute inset-0 rounded-full bg-accent pointer-events-none"
            style={{
              opacity: endMode === 'send' ? 1 : 0,
              transform: `scale(${endMode === 'send' ? 1 : 0.55})`,
              transition: 'opacity 160ms ease-out, transform 280ms cubic-bezier(0.2, 0.8, 0.2, 1)',
            }}
          />
          <span className={`${END_MARK} ${endMode === 'menu' ? 'opacity-100' : 'opacity-0'}`}>
            <DotsThreeVertical size={22} weight="bold" />
          </span>
          {rightEnd === 'tray' && (
            <span className={`${END_MARK} ${endMode === 'tray' ? 'opacity-100' : 'opacity-0'}`}>
              {inboxOpenHere ? <XIcon size={19} strokeWidth={2.25} /> : <InboxIcon size={19} strokeWidth={2} />}
            </span>
          )}
          <span className={`${END_MARK} ${endMode === 'keyboard' ? 'opacity-100' : 'opacity-0'}`}>
            <KeyboardHideIcon size={20} />
          </span>
          <span className={`${END_MARK} ${endMode === 'keyboardUp' ? 'opacity-100' : 'opacity-0'}`}>
            <KeyboardShowIcon size={20} />
          </span>
          <span className={`${END_MARK} ${endMode === 'send' ? 'opacity-100' : 'opacity-0'}`}>
            {slowWait > 0 ? (
              <span className="text-[14px] font-semibold tabular-nums">{slowWait}</span>
            ) : composerCheer?.icon_url ? (
              <img src={composerCheer.icon_url} alt="" className="h-5 w-5 object-contain" draggable={false} />
            ) : sendGlyph}
          </span>
          {(endMode === 'tray' ? !inboxOpenHere : endMode === 'menu' && trayFolded) && inboxUnread > 0 && (
            <span className="sn-inbox-badge absolute -top-1 -left-1 min-w-[17px] h-[17px] px-[5px] rounded-full text-[10.5px] font-semibold leading-[17px] text-center tabular-nums pointer-events-none">
              {fitCount(inboxUnread)}
            </span>
          )}
        </button>

        {isTwitch && !restriction && (
          <CheerBar channelLogin={channel ?? undefined} channelId={channelId ?? undefined} text={text} onSetText={setText} />
        )}

      </div>

      <div
        className="overflow-hidden"
        style={{ height: emotesOpen ? emotePanelHeight(keyboardHeight) : 0, marginTop: emotesOpen ? 8 : 0 }}
        onTouchStart={(e) => {
          const top = e.currentTarget.getBoundingClientRect().top;
          const t = e.touches[0];
          panelSwipe.current = t && t.clientY - top < 96 ? t.clientY : null;
        }}
        onTouchMove={(e) => {
          const t = e.touches[0];
          if (panelSwipe.current != null && t && t.clientY - panelSwipe.current > 56) {
            panelSwipe.current = null;
            setEmotesOpen(false);
          }
        }}
        onTouchEnd={() => {
          panelSwipe.current = null;
        }}
      >
        <EmotePickerPanel
          open={emotesOpen && !paused}
          onClose={() => setEmotesOpen(false)}
          ignoreRef={composerRef}
          emotes={emotes}
          isTwitch={isTwitch}
          isKick={provider === 'kick'}
          channelId={channelId ?? undefined}
          channelLogin={channel ?? undefined}
          isLoadingEmotes={!emotes}
          onInsert={insertEmote}
          images={provider !== 'tiktok'}
          collectionRequest={collectionAsk}
          className={PANEL_CLASS}
        />
      </div>
        </>
      )}

      {/* With both tabs the sheet opens at full height, so a tab switch or the
          Bits tab's late answer never resizes it under the finger. */}
      {hasWallet && channel && channelId && (
        <MobileSheet
          open={pointsOpen}
          onClose={() => setPointsOpen(false)}
          maxHeightFraction={0.78}
          fill={points.balance !== null && bitsOn(walletBits) !== null}
        >
          <WalletSheet
            channelLogin={channel}
            channelId={channelId}
            points={
              points.balance !== null
                ? { balance: points.balance, name: points.name, iconUrl: points.iconUrl, loading: false, lastGain: null }
                : null
            }
            bits={walletBits}
            onClose={() => setPointsOpen(false)}
            onPointsRefresh={points.refresh}
            onEmotesChange={() => {
              void refreshChannelEmotes(channel, channelId);
            }}
            onInsert={insertEmote}
          />
        </MobileSheet>
      )}
      <ComposerMenuSheet
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        activeChannel={channel}
        sliceKey={sliceKey}
        provider={provider}
        activeLabel={channelLabel}
        channelId={channelId}
        isModerator={isModerator}
        roomModes={gating.view ?? null}
        modToolsOn={modToolsOn}
        onToggleModTools={onToggleModTools}
        onAddChat={onAddChat}
        onReload={onReload}
        onBrowseCommands={channel && isTwitch && !restriction ? () => setCommandsOpen(true) : undefined}
        onManageChannel={
          channel && channelId && manages === 'yes'
            ? () => {
                setManagePage('home');
                setManageOpen(true);
              }
            : undefined
        }
        onModeration={channel && channelId && isTwitch && isModerator ? () => setModerationOpen(true) : undefined}
        onShowPinned={hiddenPinWaiting ? () => pins.setOpen(true) : undefined}
        onCloseChat={onCloseChat}
        onOpenProfiles={onOpenProfiles}
        inbox={trayFolded ? { unread: inboxUnread, open: () => toggleInboxSheet(inboxSurface) } : undefined}
      />
      {channel && channelId && isTwitch && isModerator && (
        <ModerationSheet
          open={moderationOpen}
          onClose={() => setModerationOpen(false)}
          channelId={channelId}
          channelLogin={channel}
          onManageChannel={() =>
            setTimeout(() => {
              setManagePage('home');
              setManageOpen(true);
            }, 260)
          }
        />
      )}
      {channel && channelId && manages === 'yes' && (
        <ManageChannelSheet
          open={manageOpen}
          onClose={() => setManageOpen(false)}
          channelId={channelId}
          channelLogin={channel}
          manager={manager}
          initialPage={managePage}
        />
      )}
      <MobileCommandSheet
        open={commandsOpen}
        onClose={() => setCommandsOpen(false)}
        channel={channel ?? ''}
        onPick={(cmd) => {
          setText(`/${cmd.name} `);
          inputRef.current?.focus();
        }}
      />
    </div>
  );
};

export const MobileChatInput = React.memo(MobileChatInputImpl);
