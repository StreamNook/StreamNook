// Shared bottom composer spanning MultiChat split panes, routing messages to
// either the targeted split pane or all unique sendable split rooms.

import {
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ArrowBendUpLeft,
  Broadcast,
  CaretDown,
  Check,
  PaperPlaneTilt,
  WarningCircle,
  X,
} from 'phosphor-react';
import { ProviderMark } from '../ProviderLogo';
import { Tooltip } from '../ui/Tooltip';
import { TimeoutDetails } from '../chat/TimeoutDetails';
import {
  subscribeOwnLines,
  useChatConnectionStore,
  type SendAsAccount,
} from '../../stores/chatConnectionStore';
import { useAppStore } from '../../stores/AppStore';
import { usePlatformAccountStore } from '../../stores/platformAccountStore';
import { useSendAccountStore } from '../../stores/sendAccountStore';
import { useChatRestrictions } from '../../hooks/useChatRestriction';
import { useTwitchSlowModes } from '../../hooks/useTwitchSlowMode';
import { isPacedChatLine, TwitchSlowModeError } from '../../stores/chatSlowModeStore';
import {
  sendToSource,
  sourceKeyOf,
  sourceProviderOf,
  SourceSendRefused,
  sourceRefusedNote,
} from '../../utils/sendToSource';
import { sliceLookupKey, twitchRoomLogin } from '../../utils/providerKey';
import { handleSlashCommand } from '../../utils/commandHandler';
import { runProviderSlashCommand } from '../../utils/providerSlashCommand';
import { varyRepeat } from '../../utils/sentContent';
import { wordBeforeCaret } from '../../utils/chatInputWord';
import { isImeComposing } from '../../utils/imeComposing';
import { useOutsidePress } from '../../hooks/useOutsidePress';
import { useT } from '../../i18n';
import { Logger } from '../../utils/logger';
import { PROVIDERS } from '../../types/providers';
import { ACCENT_BUTTON, ACCENT_FILL } from '../ui/glazeButtons';
import type { BackendChatMessage } from '../../services/twitchChat';
import {
  dedupeSplitPanesByRoom,
  type SplitChannelEntry,
  type VisibleSplitPane,
} from './splitPaneIdentity';
import type { PaneComposerBridge } from './paneComposerBridge';

export const ROUTER_ALL_CONFIRMED_KEY = 'sn-multichat-router-all-confirmed';

export interface SplitRouterReply {
  messageId: string;
  username: string;
  paneKey: string;
  channel: SplitChannelEntry;
  row: BackendChatMessage | null;
}

export interface SplitInputRouterHandle {
  focusInput: () => void;
  setExternalReply: (reply: SplitRouterReply) => void;
  insertExternalText: (text: string, mode: 'append' | 'replace') => void;
  disarmAll: () => void;
  notifyShareArmed: () => void;
  notifyShareDisarmed: () => void;
}

export interface SplitInputRouterProps {
  panes: readonly VisibleSplitPane[];
  targetPaneKey: string;
  onSelectPane: (paneKey: string) => void;
  routerRef?: React.Ref<SplitInputRouterHandle>;
  getPaneBridge?: (paneKey: string) => PaneComposerBridge | undefined;
  onBroadcastLitChange?: (litRooms: ReadonlySet<string>) => void;
}

interface EmoteTabCycle {
  value: string;
  caret: number;
  start: number;
  word: string;
  step: number;
  insertedLength: number;
}

const COMPOSER_MAX_HEIGHT_PX = 120;
const NO_LIT_ROOMS: ReadonlySet<string> = new Set();

function refusalWords(reason: unknown): string {
  const words =
    typeof reason === 'string' ? reason : reason instanceof Error ? reason.message : '';
  return words.trim().replace(/\.$/, '') || 'it could not be sent';
}

function readAllConfirmed(): boolean {
  try {
    return localStorage.getItem(ROUTER_ALL_CONFIRMED_KEY) === '1';
  } catch {
    return false;
  }
}

function writeAllConfirmed(): void {
  try {
    localStorage.setItem(ROUTER_ALL_CONFIRMED_KEY, '1');
  } catch {
    return;
  }
}

export function SplitInputRouter({
  panes,
  targetPaneKey,
  onSelectPane,
  routerRef,
  getPaneBridge,
  onBroadcastLitChange,
}: SplitInputRouterProps) {
  const t = useT();
  const [text, setText] = useState('');
  const [broadcastAll, setBroadcastAll] = useState(false);
  const [seenTargetPaneKey, setSeenTargetPaneKey] = useState(targetPaneKey);
  const [, setShareTick] = useState(0);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pendingAllConfirm, setPendingAllConfirm] = useState<{ count: number } | null>(null);
  const [replyingTo, setReplyingTo] = useState<SplitRouterReply | null>(null);
  const [commandError, setCommandError] = useState<string | null>(null);
  const [refusedNote, setRefusedNote] = useState<{ text: string; reason: string } | null>(null);
  const [retryRooms, setRetryRooms] = useState<Set<string> | null>(null);
  const [pendingRooms, setPendingRooms] = useState<Set<string>>(() => new Set());

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const pickerRef = useRef<HTMLDivElement>(null);
  const markInsidePicker = useOutsidePress(pickerOpen, [pickerRef], () => setPickerOpen(false));

  const textRef = useRef(text);
  const openPanesRef = useRef(panes);
  const getPaneBridgeRef = useRef(getPaneBridge);
  useLayoutEffect(() => {
    textRef.current = text;
    openPanesRef.current = panes;
    getPaneBridgeRef.current = getPaneBridge;
  }, [text, panes, getPaneBridge]);
  useLayoutEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, COMPOSER_MAX_HEIGHT_PX)}px`;
    el.style.overflowY = el.scrollHeight > COMPOSER_MAX_HEIGHT_PX ? 'auto' : 'hidden';
  }, [text]);
  const retryBodyRef = useRef('');
  const draftVersionRef = useRef(0);
  const sendRoundsRef = useRef(new Set<{ body: string; handedBack: Set<string> }>());
  const latestRoundRef = useRef<{ body: string; handedBack: Set<string> } | null>(null);
  const sendQueuesRef = useRef(new Map<string, Promise<void>>());
  const submitInFlightRef = useRef(false);
  const lastSentRef = useRef(new Map<string, string>());
  const tabCycleRef = useRef<EmoteTabCycle | null>(null);
  const paneSource = useId();

  if (seenTargetPaneKey !== targetPaneKey) {
    setSeenTargetPaneKey(targetPaneKey);
    setBroadcastAll(false);
    setPendingAllConfirm(null);
  }

  const activePane = useMemo(
    () => panes.find((p) => p.paneKey === targetPaneKey) ?? panes[0] ?? null,
    [panes, targetPaneKey],
  );
  const uniquePanes = useMemo(() => dedupeSplitPanesByRoom(panes), [panes]);

  const currentUser = useAppStore((s) => s.currentUser);
  const secondarySender = useSendAccountStore(
    (s) => s.accounts.find((account) => account.user_id === s.sendAsId && !account.is_primary) ?? null,
  );
  const effectiveTwitchAccountId = secondarySender?.user_id ?? currentUser?.user_id;
  const senderAccountForTwitch = useMemo<SendAsAccount | undefined>(
    () =>
      secondarySender
        ? {
            userId: secondarySender.user_id,
            login: secondarySender.login,
            displayName: secondarySender.display_name,
          }
        : undefined,
    [secondarySender],
  );

  const kickConnected = usePlatformAccountStore((s) => s.kick.connected);
  const youtubeConnected = usePlatformAccountStore((s) => s.youtube.connected);
  const tiktokConnected = usePlatformAccountStore((s) => s.tiktok.connected);

  const twitchRooms = useMemo(
    () =>
      uniquePanes
        .filter((p) => sourceProviderOf(p.entry) === 'twitch')
        .map((p) => p.entry.channel),
    [uniquePanes],
  );
  const twitchSliceKeys = useMemo(
    () => twitchRooms.map((channel) => twitchRoomLogin(channel)),
    [twitchRooms],
  );
  const connectedTwitchSig = useChatConnectionStore((s) =>
    twitchSliceKeys.filter((k) => Boolean(s.channels.get(k)?.isConnected)).join('\0'),
  );
  const connectedTwitchSet = useMemo(
    () => new Set(connectedTwitchSig ? connectedTwitchSig.split('\0') : []),
    [connectedTwitchSig],
  );

  const restrictions = useChatRestrictions(twitchRooms, effectiveTwitchAccountId);
  const restrictionFor = useCallback(
    (c: SplitChannelEntry) =>
      sourceProviderOf(c) === 'twitch' ? restrictions.get(twitchRoomLogin(c.channel)) : undefined,
    [restrictions],
  );

  const canSendTo = useCallback(
    (c: SplitChannelEntry): boolean => {
      const p = sourceProviderOf(c);
      if (p === 'twitch') {
        return (
          Boolean(effectiveTwitchAccountId) &&
          connectedTwitchSet.has(twitchRoomLogin(c.channel)) &&
          !restrictionFor(c)
        );
      }
      if (p === 'kick') return kickConnected;
      if (p === 'youtube') return youtubeConnected;
      if (p === 'tiktok') return tiktokConnected;
      return false;
    },
    [
      effectiveTwitchAccountId,
      connectedTwitchSet,
      restrictionFor,
      kickConnected,
      youtubeConnected,
      tiktokConnected,
    ],
  );

  const unsendableReason = useCallback(
    (c: SplitChannelEntry): string | null => {
      const p = sourceProviderOf(c);
      if (p === 'twitch') {
        const notice = restrictionFor(c);
        if (notice) return `${c.channelName} · ${notice.message}`;
        if (!effectiveTwitchAccountId) return 'Sign in to Twitch to send messages.';
        if (!connectedTwitchSet.has(twitchRoomLogin(c.channel))) {
          return `${c.channelName} · Chat is not connected.`;
        }
        return null;
      }
      if (p === 'kick') return kickConnected ? null : 'Log in to Kick in Account Connections to send.';
      if (p === 'youtube') return youtubeConnected ? null : 'Log in to YouTube in Account Connections to send.';
      if (p === 'tiktok') return tiktokConnected ? null : 'Log in to TikTok in Account Connections to send.';
      return `${PROVIDERS[p]?.label ?? p} chat is read-only.`;
    },
    [
      effectiveTwitchAccountId,
      connectedTwitchSet,
      restrictionFor,
      kickConnected,
      youtubeConnected,
      tiktokConnected,
    ],
  );

  const reviseDraft = useCallback(() => {
    draftVersionRef.current++;
    setRetryRooms(null);
    setCommandError(null);
    setPendingAllConfirm(null);
  }, []);

  const editText = useCallback((value: string) => {
    draftVersionRef.current++;
    setCommandError(null);
    setPendingAllConfirm(null);
    setRefusedNote((note) => (note && value.trim() !== note.text.trim() ? null : note));
    setRetryRooms((rooms) =>
      value && rooms && openPanesRef.current.some((p) => rooms.has(sourceKeyOf(p.entry)))
        ? rooms
        : null,
    );
    setText(value);
  }, []);

  const cancelReply = useCallback(() => {
    reviseDraft();
    setReplyingTo(null);
  }, [reviseDraft]);

  if (replyingTo && !panes.some((p) => sourceKeyOf(p.entry) === sourceKeyOf(replyingTo.channel))) {
    setReplyingTo(null);
  }
  const activeReply = replyingTo;

  const focusCaretAtEnd = useCallback((value?: string) => {
    requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (!el) return;
      el.focus({ preventScroll: true });
      const pos = (value ?? el.value).length;
      el.setSelectionRange(pos, pos);
    });
  }, []);

  useImperativeHandle(
    routerRef,
    () => ({
      focusInput: () => {
        textareaRef.current?.focus({ preventScroll: true });
      },
      setExternalReply: (reply: SplitRouterReply) => {
        const bridge = getPaneBridgeRef.current?.(reply.paneKey);
        if (bridge?.armedShare()) bridge.cancelShare();
        reviseDraft();
        setBroadcastAll(false);
        setReplyingTo(reply);
        setShareTick((tick) => tick + 1);
        focusCaretAtEnd();
      },
      disarmAll: () => {
        setBroadcastAll(false);
        setPendingAllConfirm(null);
      },
      notifyShareArmed: () => {
        setBroadcastAll(false);
        setPendingAllConfirm(null);
        setReplyingTo(null);
        setShareTick((tick) => tick + 1);
        focusCaretAtEnd();
      },
      notifyShareDisarmed: () => {
        setShareTick((tick) => tick + 1);
      },
      insertExternalText: (incoming: string, mode: 'append' | 'replace') => {
        setBroadcastAll(false);
        const nextValue =
          mode === 'replace'
            ? incoming
            : textRef.current.trim()
              ? `${textRef.current.trimEnd()} ${incoming} `
              : `${incoming} `;
        editText(nextValue);
        textRef.current = nextValue;
        focusCaretAtEnd(nextValue);
      },
    }),
    [reviseDraft, editText, focusCaretAtEnd],
  );

  const body = text.trim();
  const visibleRefusedNote =
    refusedNote && body && body === refusedNote.text.trim() ? refusedNote : null;

  useEffect(() => {
    const roomOf = (key: string) =>
      openPanesRef.current.find(
        (p) => sourceProviderOf(p.entry) === 'twitch' && twitchRoomLogin(p.entry.channel) === key,
      );
    return subscribeOwnLines({
      refused: (line) => {
        const pane = roomOf(line.key);
        if (!pane || !textareaRef.current) return null;
        const box = textRef.current.trim();
        if (box && box !== line.text.trim()) return 'kept';
        const roomKey = sourceKeyOf(pane.entry);
        for (const round of sendRoundsRef.current) {
          if (round.body === line.text.trim()) round.handedBack.add(roomKey);
        }
        if (!box) {
          setText(line.text);
          textRef.current = line.text;
          if (line.replyTo && !getPaneBridgeRef.current?.(pane.paneKey)?.armedShare()) {
            setBroadcastAll(false);
            const slice = useChatConnectionStore.getState().channels.get(line.key);
            const parent = slice?.messages.find(
              (m) => typeof m !== 'string' && m.id === line.replyTo,
            ) as BackendChatMessage | undefined;
            setReplyingTo((current) =>
              current ?? {
                messageId: line.replyTo!,
                username: parent?.display_name || parent?.username || '',
                paneKey: pane.paneKey,
                channel: pane.entry,
                row: parent ?? null,
              },
            );
          }
        }
        retryBodyRef.current = line.text.trim();
        setRetryRooms((rooms) => new Set([...(rooms ?? []), roomKey]));
        setRefusedNote({ text: line.text, reason: line.reason });
        focusCaretAtEnd(line.text);
        return 'restored';
      },
      put: (line) => {
        if (!roomOf(line.key) || !textareaRef.current) return false;
        const current = textRef.current;
        const value = current.trim() ? `${current} ${line.text}` : line.text;
        editText(value);
        textRef.current = value;
        focusCaretAtEnd(value);
        return true;
      },
    });
  }, [editText, focusCaretAtEnd]);

  const queueSend = useCallback((c: SplitChannelEntry, send: () => Promise<void>) => {
    if (sourceProviderOf(c) === 'twitch') return send();
    const key = sourceKeyOf(c);
    const queues = sendQueuesRef.current;
    const result = (queues.get(key) ?? Promise.resolve()).then(send);
    const next = result.catch(() => {});
    queues.set(key, next);
    void next.then(() => {
      if (queues.get(key) === next) queues.delete(key);
    });
    return result;
  }, []);

  const uniqueSendablePanes = useMemo(
    () => uniquePanes.filter((p) => canSendTo(p.entry)),
    [uniquePanes, canSendTo],
  );
  const shareBridge = activePane ? getPaneBridge?.(activePane.paneKey) : undefined;
  const armedShare = shareBridge?.armedShare() ?? null;
  const effectiveBroadcast = broadcastAll && !activeReply && !armedShare;
  const candidateTargets = useMemo<SplitChannelEntry[]>(() => {
    if (armedShare) return activePane && canSendTo(activePane.entry) ? [activePane.entry] : [];
    if (activeReply) return canSendTo(activeReply.channel) ? [activeReply.channel] : [];
    if (effectiveBroadcast) return uniqueSendablePanes.map((p) => p.entry);
    if (activePane && canSendTo(activePane.entry)) return [activePane.entry];
    return [];
  }, [armedShare, activeReply, effectiveBroadcast, uniqueSendablePanes, activePane, canSendTo]);

  const litRoomsSig = effectiveBroadcast ? uniqueSendablePanes.map((p) => p.entryKey).join('\0') : '';
  useEffect(() => {
    onBroadcastLitChange?.(litRoomsSig ? new Set(litRoomsSig.split('\0')) : NO_LIT_ROOMS);
  }, [litRoomsSig, onBroadcastLitChange]);
  useEffect(() => () => onBroadcastLitChange?.(NO_LIT_ROOMS), [onBroadcastLitChange]);

  const targets = useMemo(
    () =>
      candidateTargets.filter((c) => !retryRooms || retryRooms.has(sourceKeyOf(c))),
    [candidateTargets, retryRooms],
  );

  const pendingKeyFor = useCallback(
    (c: SplitChannelEntry) =>
      sourceProviderOf(c) === 'twitch'
        ? `${effectiveTwitchAccountId ?? ''}:${sourceKeyOf(c)}`
        : sourceKeyOf(c),
    [effectiveTwitchAccountId],
  );
  const targetKeys = useMemo(() => targets.map(pendingKeyFor), [targets, pendingKeyFor]);

  const chatLine = isPacedChatLine(body);
  const waitingForSend = chatLine && targetKeys.some((key) => pendingRooms.has(key));
  const slowWait = useTwitchSlowModes(
    chatLine
      ? targets.filter((c) => sourceProviderOf(c) === 'twitch').map((c) => c.channel)
      : [],
    effectiveTwitchAccountId,
  );

  const activeRestrictedList = useMemo(() => {
    const scope = activeReply
      ? [activeReply.channel]
      : effectiveBroadcast
        ? uniquePanes.map((p) => p.entry)
        : activePane
          ? [activePane.entry]
          : [];
    return scope.filter((c) => Boolean(restrictionFor(c)));
  }, [activeReply, effectiveBroadcast, uniquePanes, activePane, restrictionFor]);

  const activeUnsendableReason = useMemo(() => {
    if (activeRestrictedList.length > 0) return null;
    if (activeReply) return unsendableReason(activeReply.channel);
    if (effectiveBroadcast) {
      if (uniqueSendablePanes.length === 0) return 'No connected split panes can send messages.';
      return null;
    }
    if (activePane) return unsendableReason(activePane.entry);
    return null;
  }, [activeRestrictedList.length, activeReply, effectiveBroadcast, uniqueSendablePanes.length, activePane, unsendableReason]);

  const restrictionNoticeId = useId();
  const slowNoticeId = useId();
  const retryNoticeId = useId();
  const describedBy =
    [
      (activeRestrictedList.length > 0 || activeUnsendableReason) && restrictionNoticeId,
      retryRooms && retryNoticeId,
      slowWait > 0 && slowNoticeId,
    ]
      .filter(Boolean)
      .join(' ') || undefined;

  const dispatchToTargets = useCallback(
    (
      resolvedTargets: SplitChannelEntry[],
      rawDraft: string,
      trimmedBody: string,
      activeReply: SplitRouterReply | null,
    ) => {
      if (!trimmedBody || resolvedTargets.length === 0) return;
      const resolvedKeys = resolvedTargets.map(pendingKeyFor);
      if (isPacedChatLine(trimmedBody) && resolvedKeys.some((k) => pendingRooms.has(k))) return;

      const submittedVersion = ++draftVersionRef.current;
      const submittedAccount = effectiveTwitchAccountId;
      setRefusedNote(null);
      setCommandError(null);
      setPendingAllConfirm(null);

      const paced = isPacedChatLine(trimmedBody);
      const keepWhileSending =
        paced &&
        (Boolean(retryRooms) ||
          resolvedTargets.some((c) => {
            if (sourceProviderOf(c) !== 'twitch') return false;
            const room = useChatConnectionStore
              .getState()
              .channels.get(twitchRoomLogin(c.channel))?.roomState;
            return (room?.modes?.slow_seconds ?? room?.slow ?? 0) > 0;
          }));

      if (keepWhileSending) {
        setPendingRooms((pending) => new Set([...pending, ...resolvedKeys]));
      } else {
        setText('');
        textRef.current = '';
        setReplyingTo(null);
        setRetryRooms(null);
      }
      if (retryRooms) retryBodyRef.current = trimmedBody;

      const round = { body: trimmedBody, handedBack: new Set<string>() };
      sendRoundsRef.current.add(round);
      latestRoundRef.current = round;

      const replyPayload = activeReply
        ? { parentId: activeReply.messageId, parentUser: activeReply.username }
        : undefined;

      const varyDuplicates =
        useAppStore.getState().settings.chat_input?.bypass_duplicate === true &&
        !trimmedBody.startsWith('/');

      const attempts = resolvedTargets.map((c) => {
        const roomKey = sourceKeyOf(c);
        const isTwitchRoom = sourceProviderOf(c) === 'twitch';
        const outbound =
          isTwitchRoom && varyDuplicates
            ? varyRepeat(trimmedBody, lastSentRef.current.get(roomKey))
            : trimmedBody;
        lastSentRef.current.set(roomKey, outbound.trimEnd());
        return queueSend(c, () =>
          sendToSource(c, outbound, replyPayload, isTwitchRoom ? senderAccountForTwitch : undefined),
        );
      });

      void Promise.allSettled(attempts).then((results) => {
        sendRoundsRef.current.delete(round);
        const refused = new Set(round.handedBack);
        let slowRefusal = false;
        let why = '';
        const sourceRefusals: SourceSendRefused[] = [];

        results.forEach((result, i) => {
          if (result.status === 'fulfilled') return;
          const key = sourceKeyOf(resolvedTargets[i]);
          refused.add(key);
          if (result.reason instanceof SourceSendRefused) sourceRefusals.push(result.reason);
          if (result.reason instanceof TwitchSlowModeError) {
            slowRefusal = true;
          } else {
            Logger.warn(`[SplitInputRouter] send to ${key} failed:`, result.reason);
            const words =
              typeof result.reason === 'string'
                ? result.reason
                : result.reason instanceof Error
                  ? result.reason.message
                  : '';
            if (!why) why = words.trim().replace(/\.$/, '') || 'it could not be sent';
          }
        });

        if (keepWhileSending) {
          setPendingRooms(
            (pending) => new Set([...pending].filter((key) => !resolvedKeys.includes(key))),
          );
        }

        const currentSecondary = useSendAccountStore.getState();
        const activeSecondary = currentSecondary.accounts.find(
          (a) => a.user_id === currentSecondary.sendAsId && !a.is_primary,
        );
        const currentEffectiveAccount =
          activeSecondary?.user_id ?? useAppStore.getState().currentUser?.user_id;
        const sameAccount = currentEffectiveAccount === submittedAccount;
        const boxLine = textRef.current.trim();
        const holdsThis = !boxLine || boxLine === trimmedBody;
        const wordsComeBack = sameAccount && holdsThis && Boolean(textareaRef.current);

        for (const refusal of sourceRefusals) {
          sourceRefusedNote(refusal, wordsComeBack ? undefined : trimmedBody);
        }
        if (!sameAccount) return;

        const untouched = draftVersionRef.current === submittedVersion;
        const stillOpen = openPanesRef.current.some((p) => refused.has(sourceKeyOf(p.entry)));
        const latest = latestRoundRef.current === round;

        if (untouched) {
          if (holdsThis) {
            retryBodyRef.current = trimmedBody;
            setRetryRooms(refused.size && (stillOpen || keepWhileSending) ? refused : null);
          }
        } else if (latest && retryBodyRef.current === trimmedBody) {
          setRetryRooms((rooms) =>
            rooms && refused.size && (stillOpen || keepWhileSending) ? refused : null,
          );
        }

        if (!refused.size) {
          if (untouched && keepWhileSending) {
            setText('');
            textRef.current = '';
            setReplyingTo(null);
            setRetryRooms(null);
          }
          return;
        }

        const boxEmpty = !textRef.current.trim();
        if (!untouched && !boxEmpty) return;
        if (boxEmpty) {
          setText(rawDraft);
          textRef.current = rawDraft;
          if (activeReply && !getPaneBridgeRef.current?.(activeReply.paneKey)?.armedShare()) {
            setReplyingTo((current) => current ?? activeReply);
          }
          if (!slowRefusal && why) setRefusedNote({ text: rawDraft, reason: why });
          if (stillOpen) {
            retryBodyRef.current = trimmedBody;
            setRetryRooms(refused);
          }
        }
      });
    },
    [
      pendingKeyFor,
      pendingRooms,
      effectiveTwitchAccountId,
      retryRooms,
      queueSend,
      senderAccountForTwitch,
    ],
  );

  const handleSubmit = useCallback(
    async (requestBroadcast: boolean, skipConfirm = false) => {
      if (submitInFlightRef.current) return;
      const rawDraft = textRef.current;
      const trimmedBody = rawDraft.trim();

      const liveShareBridge = activePane ? getPaneBridge?.(activePane.paneKey) : undefined;
      if (liveShareBridge?.armedShare() && activePane) {
        if (!canSendTo(activePane.entry)) return;
        if (isPacedChatLine(trimmedBody) && slowWait > 0) return;
        submitInFlightRef.current = true;
        const submittedVersion = ++draftVersionRef.current;
        setReplyingTo(null);
        setText('');
        textRef.current = '';
        setRefusedNote(null);
        setCommandError(null);
        setPendingAllConfirm(null);
        try {
          const shared = await liveShareBridge.submitShare(rawDraft);
          if (!shared && draftVersionRef.current === submittedVersion && !textRef.current.trim()) {
            setText(rawDraft);
            textRef.current = rawDraft;
          }
        } finally {
          submitInFlightRef.current = false;
          setShareTick((tick) => tick + 1);
        }
        return;
      }

      if (!trimmedBody) return;

      const isBroadcast = requestBroadcast && !activeReply;
      const isSlashLine = trimmedBody.startsWith('/');
      if (isBroadcast && isSlashLine) {
        setCommandError('Slash commands work in one chat at a time.');
        setPendingAllConfirm(null);
        return;
      }

      const slashEntry = isBroadcast ? null : (activeReply?.channel ?? activePane?.entry ?? null);
      const slashPaneKey = activeReply ? activeReply.paneKey : activePane?.paneKey;
      if (slashEntry) {
        const prov = sourceProviderOf(slashEntry);
        const userCommands = useAppStore.getState().settings.chat_commands?.user_commands;
        const hasNoSlashUserCommand = Boolean(
          userCommands?.some((c) => c.enabled && c.require_slash === false),
        );
        if (isSlashLine || hasNoSlashUserCommand) {
          const slashBridge = slashPaneKey ? getPaneBridge?.(slashPaneKey) : undefined;
          const roomAccount = prov === 'twitch' ? senderAccountForTwitch : undefined;
          const providerKey = sliceLookupKey(prov, slashEntry.channel);
          let clearedVersion = -1;
          const clearDraftForCommand = () => {
            clearedVersion = ++draftVersionRef.current;
            setText('');
            textRef.current = '';
            setReplyingTo(null);
            setRetryRooms(null);
            setRefusedNote(null);
            setCommandError(null);
            setPendingAllConfirm(null);
          };
          const restoreDraft = (reason: unknown) => {
            if (draftVersionRef.current === clearedVersion && !textRef.current.trim()) {
              setText(rawDraft);
              textRef.current = rawDraft;
              if (activeReply && !getPaneBridgeRef.current?.(activeReply.paneKey)?.armedShare()) {
                setReplyingTo((current) => current ?? activeReply);
              }
            }
            setRefusedNote({ text: rawDraft, reason: refusalWords(reason) });
          };

          submitInFlightRef.current = true;
          try {
            if (isSlashLine && prov !== 'twitch') {
              clearDraftForCommand();
              await runProviderSlashCommand(trimmedBody, {
                provider: prov,
                providerKey,
                broadcasterId: slashBridge?.channelId() || slashEntry.channelId || undefined,
                channelSlug: slashEntry.channel.toLowerCase(),
                isModerator: slashBridge?.isModerator() ?? false,
                paneSource,
                recentMessages: () =>
                  useChatConnectionStore.getState().channels.get(providerKey)?.messages ?? [],
                sendMessage: (msg) => sendToSource(slashEntry, msg),
                notice: (words) => setCommandError(words),
              });
              return;
            }

            let runFailed = false;
            const handled = await handleSlashCommand(
              trimmedBody,
              prov === 'twitch' ? slashBridge?.channelId() || slashEntry.channelId || '' : '',
              prov === 'twitch' ? twitchRoomLogin(slashEntry.channel) : providerKey,
              (msg) => sendToSource(slashEntry, msg, undefined, roomAccount),
              0,
              '',
              () => {
                runFailed = true;
                restoreDraft('the command could not run');
              },
            );
            if (handled) {
              if (!runFailed) clearDraftForCommand();
              return;
            }
          } catch (err) {
            Logger.warn('[SplitInputRouter] command send failed:', err);
            restoreDraft(err);
            return;
          } finally {
            submitInFlightRef.current = false;
          }
        }
      }

      const resolvedTargets = (
        activeReply
          ? canSendTo(activeReply.channel)
            ? [activeReply.channel]
            : []
          : isBroadcast
            ? uniqueSendablePanes.map((p) => p.entry)
            : activePane && canSendTo(activePane.entry)
              ? [activePane.entry]
              : []
      ).filter((c) => !retryRooms || retryRooms.has(sourceKeyOf(c)));

      if (resolvedTargets.length === 0) return;
      if (isPacedChatLine(trimmedBody) && slowWait > 0) return;

      if (isBroadcast && !skipConfirm && !readAllConfirmed()) {
        setPendingAllConfirm({ count: resolvedTargets.length });
        return;
      }

      const replyForLine = isSlashLine ? null : activeReply;
      if (activeReply && !replyForLine) setReplyingTo(null);
      dispatchToTargets(resolvedTargets, rawDraft, trimmedBody, replyForLine);
    },
    [
      getPaneBridge,
      paneSource,
      activeReply,
      activePane,
      senderAccountForTwitch,
      canSendTo,
      uniqueSendablePanes,
      retryRooms,
      slowWait,
      dispatchToTargets,
    ],
  );

  const confirmAndSendAll = useCallback(() => {
    writeAllConfirmed();
    setPendingAllConfirm(null);
    void handleSubmit(true, true);
  }, [handleSubmit]);

  const cyclePane = useCallback(
    (dir: 1 | -1) => {
      if (panes.length < 2) return;
      const idx = Math.max(
        0,
        panes.findIndex((p) => p.paneKey === activePane?.paneKey),
      );
      const next = panes[(idx + dir + panes.length) % panes.length];
      if (next) onSelectPane(next.paneKey);
    },
    [panes, activePane?.paneKey, onSelectPane],
  );

  const completeEmoteAtCaret = useCallback(
    async (el: HTMLTextAreaElement) => {
      if (!(useAppStore.getState().settings.chat_input?.emote_tab_complete_enabled ?? true)) return;
      const bridge = activePane ? getPaneBridge?.(activePane.paneKey) : undefined;
      const value = el.value;
      const caret = el.selectionStart;
      if (!bridge || el.selectionEnd !== caret) return;

      const last = tabCycleRef.current;
      const cycle = last && last.value === value && last.caret === caret ? last : null;
      const typed = wordBeforeCaret(value, caret);
      if (!cycle && !typed.text) return;
      const start = cycle ? cycle.start : typed.start;
      const word = cycle ? cycle.word : typed.text;
      const step = cycle ? cycle.step + 1 : 0;
      const replacedLength = cycle ? cycle.insertedLength : word.length;

      const pick = await bridge.completeEmoteWord(word, step);
      if (!pick || el.value !== value || el.selectionStart !== caret) return;

      const after = value.slice(start + replacedLength);
      const replacement = pick + (after.startsWith(' ') ? '' : ' ');
      const nextValue = value.slice(0, start) + replacement + after;
      const nextCaret = start + replacement.length;
      editText(nextValue);
      textRef.current = nextValue;
      tabCycleRef.current = {
        value: nextValue,
        caret: nextCaret,
        start,
        word,
        step,
        insertedLength: replacement.length,
      };
      requestAnimationFrame(() => el.setSelectionRange(nextCaret, nextCaret));
    },
    [activePane, getPaneBridge, editText],
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (isImeComposing(e)) return;

      if (e.key === 'Tab') {
        if (!e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey) {
          if (textRef.current.length === 0) {
            if (panes.length > 1) {
              e.preventDefault();
              cyclePane(1);
            }
            return;
          }
          e.preventDefault();
          void completeEmoteAtCaret(e.currentTarget);
        }
        return;
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        if (pendingAllConfirm) {
          setPendingAllConfirm(null);
          return;
        }
        if (activeReply) {
          cancelReply();
          return;
        }
        if (pickerOpen) {
          setPickerOpen(false);
          return;
        }
        textareaRef.current?.blur();
        return;
      }

      if (e.key === 'Enter') {
        if (pendingAllConfirm && !e.shiftKey) {
          e.preventDefault();
          confirmAndSendAll();
          return;
        }
        if ((e.ctrlKey || e.metaKey) && e.shiftKey) {
          e.preventDefault();
          void handleSubmit(true);
          return;
        }
        if (e.shiftKey) {
          return;
        }
        if (!e.ctrlKey && !e.altKey && !e.metaKey) {
          e.preventDefault();
          void handleSubmit(broadcastAll);
        }
      }
    },
    [
      panes.length,
      cyclePane,
      completeEmoteAtCaret,
      confirmAndSendAll,
      pendingAllConfirm,
      activeReply,
      cancelReply,
      pickerOpen,
      handleSubmit,
      broadcastAll,
    ],
  );

  if (!activePane) return null;

  const activeProvider = sourceProviderOf(activePane.entry);
  const allChipLabel =
    uniqueSendablePanes.length < uniquePanes.length
      ? `All (${uniqueSendablePanes.length} of ${uniquePanes.length})`
      : 'All';

  const targetPillLabel = effectiveBroadcast
    ? `All ${uniqueSendablePanes.length} ${uniqueSendablePanes.length === 1 ? 'channel' : 'channels'}`
    : `#${activePane.entry.channelName}`;

  const placeholder = activeReply
    ? `Reply to @${activeReply.username} in #${activeReply.channel.channelName}...`
    : armedShare
      ? t(armedShare === 'streak' ? 'chat-watch-streak' : 'chat-resub')
      : effectiveBroadcast
      ? uniqueSendablePanes.length === 0
        ? 'No connected split panes to broadcast to...'
        : `Broadcast to all ${uniqueSendablePanes.length} ${uniqueSendablePanes.length === 1 ? 'channel' : 'channels'}...`
      : `Message #${activePane.entry.channelName}...`;

  const sendDisabled =
    (!body && !armedShare) ||
    waitingForSend ||
    (chatLine && slowWait > 0) ||
    targets.length === 0;

  return (
    <div
      data-split-input-router=""
      className="flex flex-shrink-0 flex-col gap-1.5 border-t border-borderSubtle bg-secondary px-2.5 py-2"
    >
      {pendingAllConfirm && (
        <div
          role="alert"
          data-router-all-confirm=""
          className="flex items-center justify-between gap-2 rounded-md border border-accent/40 bg-surface px-2.5 py-1.5 text-xs text-textPrimary"
        >
          <span className="min-w-0 flex-1">
            Send to all {pendingAllConfirm.count}{' '}
            {pendingAllConfirm.count === 1 ? 'channel' : 'channels'}?
          </span>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={confirmAndSendAll}
              className={`${ACCENT_BUTTON} px-3 py-1 text-xs`}
              style={ACCENT_FILL}
            >
              Send to all
            </button>
            <button
              type="button"
              onClick={() => setPendingAllConfirm(null)}
              className="rounded border border-borderSubtle bg-secondary px-2 py-1 text-xs font-medium text-textSecondary transition-colors hover:text-textPrimary"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {activeReply && (
        <div
          data-router-reply-banner=""
          className="flex items-center justify-between gap-2 rounded-md border border-borderSubtle bg-surface px-2.5 py-1 text-xs text-textSecondary"
        >
          <span className="flex min-w-0 items-center gap-1.5 truncate">
            <ArrowBendUpLeft size={13} weight="bold" className="shrink-0 text-accent" aria-hidden />
            <span className="truncate">
              Replying to <strong className="font-semibold text-textPrimary">@{activeReply.username}</strong> in{' '}
              <span className="font-medium text-textPrimary">#{activeReply.channel.channelName}</span>
            </span>
          </span>
          <Tooltip content="Cancel reply" side="top">
            <button
              type="button"
              onClick={cancelReply}
              aria-label="Cancel reply"
              className="grid h-5 w-5 shrink-0 place-items-center rounded text-textMuted transition-colors hover:bg-secondary hover:text-textPrimary"
            >
              <X size={12} weight="bold" aria-hidden />
            </button>
          </Tooltip>
        </div>
      )}

      {activeRestrictedList.length > 0 && (
        <div id={restrictionNoticeId} className="text-xs tabular-nums text-warning">
          {activeRestrictedList.map((c) => {
            const notice = restrictionFor(c)!;
            return (
              <p key={sourceKeyOf(c)}>
                {c.channelName} · {notice.message}
                <TimeoutDetails notice={notice} />
              </p>
            );
          })}
        </div>
      )}

      {activeUnsendableReason && (
        <p id={restrictionNoticeId} className="text-xs text-warning">
          {activeUnsendableReason}
        </p>
      )}

      {commandError && (
        <div className="flex items-center gap-1.5 text-xs text-warning" role="alert">
          <WarningCircle size={13} weight="fill" className="shrink-0" aria-hidden />
          <span>{commandError}</span>
        </div>
      )}

      {visibleRefusedNote && (
        <div className="flex items-center gap-1.5 text-xs" role="alert">
          <WarningCircle size={13} weight="fill" className="shrink-0 text-warning" aria-hidden />
          <span className="min-w-0 flex-1 text-textSecondary">Not sent: {visibleRefusedNote.reason}</span>
          <span className="text-textMuted" aria-hidden>·</span>
          <button
            type="button"
            onClick={() => void handleSubmit(effectiveBroadcast)}
            disabled={sendDisabled}
            className="shrink-0 px-1 font-semibold text-accent hover:opacity-80 disabled:opacity-50"
          >
            Send again
          </button>
        </div>
      )}

      {retryRooms && (
        <p id={retryNoticeId} className="text-xs text-textSecondary">
          {targets.length > 0
            ? `Retry in ${targets.map((c) => c.channelName).join(', ')}`
            : 'Select a remaining chat to retry this message.'}
        </p>
      )}

      {slowWait > 0 && (
        <p id={slowNoticeId} className="text-xs tabular-nums text-warning">
          Slow mode · Send again in {slowWait}s
        </p>
      )}

      <div className="flex items-end gap-2">
        <div ref={pickerRef} onPointerDownCapture={markInsidePicker} className="relative shrink-0">
          <Tooltip content="Select target pane (Tab when empty, Ctrl+Tab anytime)" side="top">
            <button
              type="button"
              data-router-target-pill=""
              onClick={() => setPickerOpen((open) => !open)}
              aria-haspopup="listbox"
              aria-expanded={pickerOpen}
              aria-label={`Target pane: ${targetPillLabel}`}
              className="flex h-9 max-w-[11rem] items-center gap-1.5 rounded-md border border-borderSubtle bg-surface px-2.5 text-xs font-medium text-textPrimary transition-colors hover:border-accent/60"
            >
              {effectiveBroadcast ? (
                <Broadcast size={13} weight="bold" className="shrink-0" aria-hidden />
              ) : (
                <ProviderMark provider={activeProvider} size={13} className="shrink-0" />
              )}
              <span className="truncate">{targetPillLabel}</span>
              <CaretDown
                size={11}
                weight="bold"
                className={`shrink-0 text-textMuted transition-transform ${pickerOpen ? 'rotate-180' : ''}`}
                aria-hidden
              />
            </button>
          </Tooltip>

          {pickerOpen && (
            <div
              role="listbox"
              aria-label="Split pane targets"
              className="glass-flyout no-live-blur absolute bottom-full left-0 z-50 mb-1 max-h-56 w-52 overflow-y-auto rounded-xl p-1"
              style={{ backdropFilter: 'none', WebkitBackdropFilter: 'none' }}
            >
              {panes.map((pane, idx) => {
                const selected = pane.paneKey === activePane.paneKey;
                const lockedReason = canSendTo(pane.entry)
                  ? null
                  : (unsendableReason(pane.entry) ?? 'Locked').replace(
                      `${pane.entry.channelName} · `,
                      '',
                    );
                return (
                  <button
                    key={pane.paneKey}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => {
                      onSelectPane(pane.paneKey);
                      setBroadcastAll(false);
                      setPickerOpen(false);
                      textareaRef.current?.focus({ preventScroll: true });
                    }}
                    className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition-colors ${
                      selected
                        ? 'bg-accent/15 font-semibold text-textPrimary'
                        : 'text-textSecondary hover:bg-surface hover:text-textPrimary'
                    }`}
                  >
                    <ProviderMark provider={sourceProviderOf(pane.entry)} size={13} className="shrink-0" />
                    <span className="min-w-0 flex-1 truncate">
                      #{pane.entry.channelName}
                      {panes.filter((p) => p.entryKey === pane.entryKey).length > 1
                        ? ` (${idx + 1})`
                        : ''}
                    </span>
                    {lockedReason && (
                      <span className="block max-w-[7rem] shrink-0 text-[10px] leading-tight text-textMuted">
                        {lockedReason}
                      </span>
                    )}
                    {selected && <Check size={12} weight="bold" className="shrink-0 text-accent" aria-hidden />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <Tooltip
          content={
            activeReply
              ? 'Replies always send only to the replied channel'
              : armedShare
                ? 'A share always sends only to its own channel'
                : 'Toggle broadcast to all unique split panes (or Ctrl+Shift+Enter)'
          }
          side="top"
        >
          <button
            type="button"
            data-router-all-chip=""
            disabled={Boolean(activeReply) || Boolean(armedShare)}
            aria-pressed={effectiveBroadcast}
            onClick={() => {
              setCommandError(null);
              setPendingAllConfirm(null);
              setBroadcastAll((prev) => !prev);
            }}
            className={`flex h-9 shrink-0 items-center gap-1.5 border px-2.5 text-xs font-semibold tabular-nums transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
              effectiveBroadcast
                ? 'chrome-glaze chrome-glaze--tinted sn-armed-chip sn-armed-chip-ink border-transparent'
                : 'rounded-md border-borderSubtle bg-surface text-textSecondary hover:border-accent/60 hover:text-textPrimary'
            }`}
          >
            <Broadcast size={14} weight={effectiveBroadcast ? 'fill' : 'bold'} aria-hidden />
            <span>{allChipLabel}</span>
          </button>
        </Tooltip>

        <textarea
          ref={textareaRef}
          rows={1}
          value={text}
          onChange={(e) => editText(e.target.value)}
          onKeyDown={handleKeyDown}
          aria-label="Shared split chat input"
          aria-describedby={describedBy}
          placeholder={placeholder}
          className="max-h-[120px] min-h-[36px] min-w-0 flex-1 resize-none rounded-md border border-borderSubtle bg-surface px-3 py-2 text-sm leading-5 text-textPrimary placeholder-textMuted focus:border-accent focus:outline-none"
        />

        <Tooltip
          content={effectiveBroadcast ? 'Send to all split panes' : 'Send (Shift+Click to broadcast all)'}
          side="top"
        >
          <button
            type="button"
            aria-label="Send"
            aria-describedby={describedBy}
            disabled={sendDisabled}
            onClick={(e) => {
              void handleSubmit(effectiveBroadcast || e.shiftKey);
              if (e.shiftKey) textareaRef.current?.focus({ preventScroll: true });
            }}
            style={ACCENT_FILL}
            className={`${ACCENT_BUTTON} flex h-9 w-9 shrink-0 items-center justify-center disabled:cursor-not-allowed`}
          >
            <PaperPlaneTilt size={18} weight="bold" aria-hidden />
          </button>
        </Tooltip>
      </div>
    </div>
  );
}

export default SplitInputRouter;
