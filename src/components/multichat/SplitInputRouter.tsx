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
  Broadcast,
  CaretDown,
  Check,
  Fire,
  PaperPlaneTilt,
  Star,
  WarningCircle,
  X,
} from 'phosphor-react';
import { ProviderMark } from '../ProviderLogo';
import { Tooltip } from '../ui/Tooltip';
import { TimeoutDetails } from '../chat/TimeoutDetails';
import { ReplyContextCard } from '../chat/ReplyContextCard';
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
import { t as translate, useT } from '../../i18n';
import { useFormat } from '../../i18n/format';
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
import { COMMAND_FAILED, refusalWords } from './splitRouterWords';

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
  const fmt = useFormat();
  const [text, setText] = useState('');
  const [broadcastAll, setBroadcastAll] = useState(false);
  const [seenTargetPaneKey, setSeenTargetPaneKey] = useState(targetPaneKey);
  const [, setShareTick] = useState(0);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pendingAllConfirm, setPendingAllConfirm] = useState<{ names: string[] } | null>(null);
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
    setRetryRooms(null);
  }

  const activePane = useMemo(
    () => panes.find((p) => p.paneKey === targetPaneKey) ?? panes[0] ?? null,
    [panes, targetPaneKey],
  );
  const uniquePanes = useMemo(() => dedupeSplitPanesByRoom(panes), [panes]);
  const activePaneKeyRef = useRef(activePane?.paneKey ?? null);
  useLayoutEffect(() => {
    activePaneKeyRef.current = activePane?.paneKey ?? null;
  }, [activePane?.paneKey]);
  useEffect(
    () => () => {
      const draft = textRef.current;
      const paneKey = activePaneKeyRef.current;
      if (draft.trim() && paneKey) getPaneBridgeRef.current?.(paneKey)?.setDraft?.(draft);
    },
    [],
  );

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
        if (!effectiveTwitchAccountId) return t('split-input-router-sign-in-twitch');
        if (!connectedTwitchSet.has(twitchRoomLogin(c.channel))) {
          return t('split-input-router-not-connected', { channel: c.channelName });
        }
        return null;
      }
      if (p === 'kick') {
        return kickConnected ? null : t('split-input-router-log-in-to-send', { platform: 'Kick' });
      }
      if (p === 'youtube') {
        return youtubeConnected ? null : t('split-input-router-log-in-to-send', { platform: 'YouTube' });
      }
      if (p === 'tiktok') {
        return tiktokConnected ? null : t('split-input-router-log-in-to-send', { platform: 'TikTok' });
      }
      return t('split-input-router-read-only', { platform: PROVIDERS[p]?.label ?? p });
    },
    [
      t,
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
  const targets = useMemo<SplitChannelEntry[]>(() => {
    const kept = (c: SplitChannelEntry) => !retryRooms || retryRooms.has(sourceKeyOf(c));
    if (armedShare) {
      return activePane && canSendTo(activePane.entry) ? [activePane.entry].filter(kept) : [];
    }
    if (activeReply) return canSendTo(activeReply.channel) ? [activeReply.channel].filter(kept) : [];
    if (retryRooms) return uniqueSendablePanes.map((p) => p.entry).filter(kept);
    if (effectiveBroadcast) return uniqueSendablePanes.map((p) => p.entry);
    return activePane && canSendTo(activePane.entry) ? [activePane.entry] : [];
  }, [armedShare, activeReply, retryRooms, effectiveBroadcast, uniqueSendablePanes, activePane, canSendTo]);

  const lightsRooms = effectiveBroadcast || (retryRooms !== null && targets.length > 1);
  const litRoomsSig = lightsRooms
    ? uniquePanes
        .filter((p) => targets.some((c) => sourceKeyOf(c) === sourceKeyOf(p.entry)))
        .map((p) => p.entryKey)
        .join('\0')
    : '';
  useEffect(() => {
    onBroadcastLitChange?.(litRoomsSig ? new Set(litRoomsSig.split('\0')) : NO_LIT_ROOMS);
  }, [litRoomsSig, onBroadcastLitChange]);
  useEffect(() => () => onBroadcastLitChange?.(NO_LIT_ROOMS), [onBroadcastLitChange]);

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
      if (uniqueSendablePanes.length === 0) return t('split-input-router-none-can-send');
      return null;
    }
    if (activePane) return unsendableReason(activePane.entry);
    return null;
  }, [activeRestrictedList.length, activeReply, effectiveBroadcast, uniqueSendablePanes.length, activePane, unsendableReason, t]);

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
            if (!why) why = refusalWords(result.reason);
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
    async (skipConfirm = false) => {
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

      const isBroadcast = effectiveBroadcast;
      const isSlashLine = trimmedBody.startsWith('/');
      if (isBroadcast && isSlashLine) {
        setCommandError(translate('split-input-router-slash-one-chat'));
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
                restoreDraft(COMMAND_FAILED);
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

      const resolvedTargets = targets;

      if (resolvedTargets.length === 0) return;
      if (isPacedChatLine(trimmedBody) && slowWait > 0) return;

      if (isBroadcast && !skipConfirm && !readAllConfirmed()) {
        setPendingAllConfirm({ names: resolvedTargets.map((c) => c.channelName) });
        return;
      }

      const replyForLine = isSlashLine ? null : activeReply;
      if (activeReply && !replyForLine) setReplyingTo(null);
      dispatchToTargets(resolvedTargets, rawDraft, trimmedBody, replyForLine);
      if (isBroadcast) setBroadcastAll(false);
    },
    [
      getPaneBridge,
      paneSource,
      activeReply,
      activePane,
      senderAccountForTwitch,
      canSendTo,
      effectiveBroadcast,
      targets,
      slowWait,
      dispatchToTargets,
    ],
  );

  const confirmAndSendAll = useCallback(() => {
    writeAllConfirmed();
    setPendingAllConfirm(null);
    void handleSubmit(true);
  }, [handleSubmit]);

  const armAll = useCallback(() => {
    if (activeReply || armedShare) return;
    setCommandError(null);
    setPendingAllConfirm(null);
    setRetryRooms(null);
    setBroadcastAll(true);
  }, [activeReply, armedShare]);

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
          armAll();
          return;
        }
        if (e.shiftKey) {
          return;
        }
        if (!e.ctrlKey && !e.altKey && !e.metaKey) {
          e.preventDefault();
          void handleSubmit();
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
      armAll,
    ],
  );

  if (!activePane) return null;

  const pillEntry = targets[0] ?? activePane.entry;
  const activeProvider = sourceProviderOf(pillEntry);
  const mixedPlatforms = new Set(uniquePanes.map((p) => sourceProviderOf(p.entry))).size > 1;

  const roomList = (names: readonly string[]): string => {
    const tags = names.map((name) => `#${name}`);
    if (tags.length <= 3) return fmt.list(tags);
    return t('split-input-router-rooms-more', {
      rooms: fmt.list(tags.slice(0, 3), 'unit'),
      count: tags.length - 3,
    });
  };

  const targetPillLabel =
    retryRooms && targets.length > 0
      ? t('split-input-router-retry-pill', {
          rooms: fmt.list(
            targets.map((c) => `#${c.channelName}`),
            'unit',
          ),
        })
      : effectiveBroadcast
        ? t('split-input-router-all-channels', { count: targets.length })
        : `#${pillEntry.channelName}`;

  const placeholder = activeReply
    ? t('chat-reply-placeholder', {
        user: activeReply.username.replace(/^@+/, ''),
        channel: activeReply.channel.channelName,
      })
    : armedShare
      ? t(armedShare === 'streak' ? 'chat-watch-streak' : 'chat-resub')
      : retryRooms && targets.length > 0
        ? t('split-input-router-retry-placeholder', { rooms: roomList(targets.map((c) => c.channelName)) })
        : effectiveBroadcast
          ? targets.length === 0
            ? t('split-input-router-none-can-send-placeholder')
            : t('split-input-router-send-all-placeholder', { count: targets.length })
          : t('split-input-router-message-placeholder', { channel: pillEntry.channelName });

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
            {t('split-input-router-confirm-send', { rooms: roomList(pendingAllConfirm.names) })}
          </span>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={confirmAndSendAll}
              className={`${ACCENT_BUTTON} px-3 py-1 text-xs`}
              style={ACCENT_FILL}
            >
              {t('split-input-router-send-to-all')}
            </button>
            <button
              type="button"
              onClick={() => setPendingAllConfirm(null)}
              className="rounded border border-borderSubtle bg-secondary px-2 py-1 text-xs font-medium text-textSecondary transition-colors hover:text-textPrimary"
            >
              {t('common-cancel')}
            </button>
          </div>
        </div>
      )}

      {activeReply && (
        <div data-router-reply-banner="">
          <ReplyContextCard
            username={activeReply.username}
            row={activeReply.row}
            source={{ provider: activeReply.channel.provider ?? 'twitch', channelName: activeReply.channel.channelName }}
            onCancel={cancelReply}
          />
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
          <span className="min-w-0 flex-1 text-textSecondary">
            {t('split-input-router-not-sent', { reason: visibleRefusedNote.reason })}
          </span>
          <span className="text-textMuted" aria-hidden>·</span>
          <button
            type="button"
            onClick={() => void handleSubmit()}
            disabled={sendDisabled}
            className="shrink-0 px-1 font-semibold text-accent hover:opacity-80 disabled:opacity-50"
          >
            {t('split-input-router-send-again')}
          </button>
        </div>
      )}

      {retryRooms && (
        <p id={retryNoticeId} className="text-xs text-textSecondary">
          {targets.length > 0
            ? t('split-input-router-retry-in', {
                rooms: fmt.list(
                  targets.map((c) => c.channelName),
                  'unit',
                ),
              })
            : t('split-input-router-pick-remaining')}
        </p>
      )}

      {slowWait > 0 && (
        <p id={slowNoticeId} className="text-xs tabular-nums text-warning">
          {t('split-input-router-slow-mode', { seconds: slowWait })}
        </p>
      )}

      <div className="flex items-end gap-2">
        <div ref={pickerRef} onPointerDownCapture={markInsidePicker} className="relative shrink-0">
          <Tooltip content={t('split-input-router-target-tip')} side="top">
            <button
              type="button"
              data-router-target-pill=""
              onClick={() => setPickerOpen((open) => !open)}
              aria-haspopup="listbox"
              aria-expanded={pickerOpen}
              aria-label={t('split-input-router-target-pane', { label: targetPillLabel })}
              className="flex h-9 max-w-[11rem] items-center gap-1.5 rounded-md border border-borderSubtle bg-surface px-2.5 text-xs font-medium text-textPrimary transition-colors hover:border-accent/60"
            >
              {effectiveBroadcast ? (
                <Broadcast size={13} weight="bold" className="shrink-0" aria-hidden />
              ) : mixedPlatforms ? (
                <ProviderMark provider={activeProvider} size={13} className="shrink-0" />
              ) : null}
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
              aria-label={t('split-input-router-targets-label')}
              className="glass-flyout no-live-blur absolute bottom-full left-0 z-50 mb-1 max-h-56 w-52 overflow-y-auto rounded-xl p-1"
              style={{ backdropFilter: 'none', WebkitBackdropFilter: 'none' }}
            >
              {panes.map((pane, idx) => {
                const selected = pane.paneKey === activePane.paneKey;
                const lockedReason = canSendTo(pane.entry)
                  ? null
                  : (unsendableReason(pane.entry) ?? t('split-input-router-locked')).replace(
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
              ? t('split-input-router-all-tip-reply')
              : armedShare
                ? t('split-input-router-all-tip-share')
                : t('split-input-router-all-tip')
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
              if (!broadcastAll) setRetryRooms(null);
              setBroadcastAll((prev) => !prev);
            }}
            className={`flex h-9 shrink-0 items-center gap-1.5 border px-2.5 text-xs font-semibold tabular-nums transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
              effectiveBroadcast
                ? 'chrome-glaze chrome-glaze--tinted sn-armed-chip sn-armed-chip-ink border-transparent'
                : 'rounded-md border-borderSubtle bg-surface text-textSecondary hover:border-accent/60 hover:text-textPrimary'
            }`}
          >
            <Broadcast size={14} weight={effectiveBroadcast ? 'fill' : 'bold'} aria-hidden />
            <span>{t('common-all')}</span>
          </button>
        </Tooltip>

        {armedShare && (
          <span
            data-router-share-chip=""
            className="flex h-9 shrink-0 items-center gap-1.5 rounded-md bg-accent/15 pl-2.5 pr-1 text-xs font-semibold text-textPrimary"
          >
            {armedShare === 'streak' ? (
              <Fire size={14} weight="fill" className="text-accent" aria-hidden />
            ) : (
              <Star size={14} weight="fill" className="text-accent" aria-hidden />
            )}
            <span>
              {armedShare === 'streak' ? t('split-input-router-share-streak') : t('split-input-router-share-resub')}
            </span>
            <Tooltip content={t('split-input-router-cancel-share')} side="top">
              <button
                type="button"
                aria-label={t('split-input-router-cancel-share')}
                onClick={() => {
                  shareBridge?.cancelShare();
                  setShareTick((tick) => tick + 1);
                  textareaRef.current?.focus({ preventScroll: true });
                }}
                className="grid h-6 w-6 place-items-center rounded text-textSecondary transition-colors hover:bg-accent/15 hover:text-textPrimary"
              >
                <X size={12} weight="bold" aria-hidden />
              </button>
            </Tooltip>
          </span>
        )}

        <textarea
          ref={textareaRef}
          rows={1}
          value={text}
          onChange={(e) => editText(e.target.value)}
          onKeyDown={handleKeyDown}
          aria-label={t('split-input-router-input-label')}
          aria-describedby={describedBy}
          placeholder={placeholder}
          className="max-h-[120px] min-h-[36px] min-w-0 flex-1 resize-none rounded-md border border-borderSubtle bg-surface px-3 pb-[7px] pt-[9px] text-sm leading-5 text-textPrimary placeholder-textSecondary focus:border-accent focus:outline-none"
        />

        <Tooltip
          content={effectiveBroadcast ? t('split-input-router-send-all-tip') : t('split-input-router-send')}
          side="top"
        >
          <button
            type="button"
            aria-label={t('split-input-router-send')}
            aria-describedby={describedBy}
            disabled={sendDisabled}
            onClick={() => void handleSubmit()}
            style={sendDisabled ? undefined : ACCENT_FILL}
            data-send-state={sendDisabled ? 'idle' : armedShare ? 'streak' : 'ready'}
            className={`sn-send-btn ${sendDisabled ? 'glass-button' : ACCENT_BUTTON} flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] disabled:cursor-not-allowed`}
          >
            <PaperPlaneTilt size={18} weight={sendDisabled ? 'bold' : 'fill'} className="sn-send-plane" aria-hidden />
          </button>
        </Tooltip>
      </div>
    </div>
  );
}

export default SplitInputRouter;
