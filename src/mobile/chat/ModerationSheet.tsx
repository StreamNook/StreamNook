// The room's moderation in one place, from the chat menu's "Moderation" row:
// what AutoMod is holding (Allow or Deny), who is asking to be unbanned
// (Approve or Deny, with an optional reply), what moderators did lately (with
// Unban on a ban or timeout), blocking a phrase, stopping a running /nuke, and
// the way into Manage channel for chat modes and Shield Mode. The same sheet
// as the iPhone's. Rust keeps the held queue (`get_automod_queue`) and the room
// log (`get_room_mod_log`, pushed as `room-mod-log`); every action goes
// through the core.
//
// Nothing moves under a thumb (moderationList.ts): rows keep their places
// while the sheet is open, new held messages and requests join at the end,
// and a row that is decided (here or by another moderator) or expires stays
// where it is, saying what happened, until the sheet opens again. Actions
// arriving in the room log wait behind an "N new" pill. Every decision acts on
// one tap once its row has been on screen 0.6 s (arming.ts, DecideButton).
import React, { useCallback, useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { ArrowDown, ArrowUp, CaretRight, Flag, SlidersHorizontal, StopCircle } from 'phosphor-react';
import { useT, type TranslateFn } from '../../i18n';
import { useFormat, type AppFormatter } from '../../i18n/format';
import { MobileSheet } from '../ui/MobileSheet';
import { useAutomodStore, type HeldMessage } from '../../stores/automodStore';
import { UNBAN_REPLY_MAX, useUnbanRequests, type UnbanRequest } from '../../components/chat/unbanRequests';
import { moderateChatter } from '../../services/moderation';
import { Logger } from '../../utils/logger';
import { newArmingBook, useArmed, type ArmingBook } from './arming';
import { DecideButton } from './DecideButton';
import { hasExpired, heldSettledLine, keepAndQueue, keepInPlace, liftState, requestSettledLine } from './moderationList';

export interface RoomModAction {
  id: string;
  channel: string;
  action: string;
  moderator: string;
  /** The moderator's Twitch user id, when the event named one. */
  moderator_id?: string | null;
  target: string | null;
  target_id: string | null;
  line: string;
  quote: string | null;
  at_ms: number;
  liftable: boolean;
  /** When a timeout runs out. */
  expires_at_ms?: number | null;
}

interface Props {
  open: boolean;
  onClose: () => void;
  channelId: string;
  channelLogin: string;
  onManageChannel: () => void;
}

/** "2 min. ago", the phone's own words for how long ago. */
function ago(atMs: number, fmt: AppFormatter): string {
  const secs = Math.round((atMs - Date.now()) / 1000);
  const abs = Math.abs(secs);
  if (abs < 60) return fmt.relative(secs, 'second', 'short');
  if (abs < 3600) return fmt.relative(Math.round(secs / 60), 'minute', 'short');
  if (abs < 86400) return fmt.relative(Math.round(secs / 3600), 'hour', 'short');
  return fmt.relative(Math.round(secs / 86400), 'day', 'short');
}

const words = (err: unknown, t: TranslateFn) => (typeof err === 'string' ? err : t('m-moderation-sheet-failed'));

const heldId = (m: HeldMessage) => m.message_id;
const requestId = (r: UnbanRequest) => r.id;

/** A settled row's line where its buttons were, so nothing shifts. */
const Outcome: React.FC<{ line: string; tone: 'good' | 'bad' | 'quiet'; tall?: boolean }> = ({ line, tone, tall }) => (
  // `tall`: an unban request's reply field and buttons (36 + 8 + 34), so the rows below stay put.
  <div
    className={`mt-2 flex ${tall ? 'h-[78px]' : 'h-[34px]'} items-center justify-center text-[14px] font-semibold ${
      tone === 'good' ? 'text-success' : tone === 'bad' ? 'text-error' : 'text-textSecondary'
    }`}
  >
    {line}
  </div>
);

/** "N new" in a section's heading: what arrived while the sheet is open, shown only on a tap. */
const NewPill: React.FC<{ count: number; onPress: () => void; below?: boolean }> = ({ count, onPress, below }) => {
  const t = useT();
  return (
    <button
      type="button"
      onClick={onPress}
      className="flex items-center gap-1 text-[12px] font-semibold normal-case tracking-normal text-accent"
    >
      {below ? <ArrowDown size={11} weight="bold" /> : <ArrowUp size={11} weight="bold" />}
      {t('m-moderation-sheet-new', { count })}
    </button>
  );
};

interface HeldRowProps {
  message: HeldMessage;
  /** The row's settled words, or null while it waits. */
  settled: { line: string; tone: 'good' | 'bad' | 'quiet' } | null;
  book: ArmingBook;
  busy: boolean;
  onDecide: (message: HeldMessage, allow: boolean) => void;
}

const HeldRow: React.FC<HeldRowProps> = ({ message: m, settled, book, busy, onDecide }) => {
  const t = useT();
  const armed = useArmed(book, `held:${m.message_id}`);
  return (
    <div className="px-3 py-2.5">
      <div className="flex items-center gap-1.5 text-[12px] font-semibold text-warning">
        <Flag size={12} weight="fill" />
        {m.label ?? t('m-moderation-sheet-held')}
      </div>
      <p className="mt-1 text-[14px] leading-snug text-textPrimary [overflow-wrap:anywhere]">
        <span className="font-bold">{m.user_name || m.user_login}</span>: {m.text}
      </p>
      {settled ? (
        <Outcome line={settled.line} tone={settled.tone} />
      ) : (
        <div className="mt-2 flex gap-2">
          <DecideButton label={t('m-moderation-sheet-allow')} tone="allow" armed={armed} busy={busy} onPress={() => onDecide(m, true)} />
          <DecideButton label={t('m-moderation-sheet-deny')} tone="deny" armed={armed} busy={busy} onPress={() => onDecide(m, false)} />
        </div>
      )}
    </div>
  );
};

interface RequestRowProps {
  request: UnbanRequest;
  settled: { line: string; tone: 'good' | 'bad' | 'quiet' } | null;
  book: ArmingBook;
  busy: boolean;
  reply: string;
  onReply: (text: string) => void;
  onAnswer: (request: UnbanRequest, approve: boolean) => void;
}

const RequestRow: React.FC<RequestRowProps> = ({ request: r, settled, book, busy, reply, onReply, onAnswer }) => {
  const t = useT();
  const armed = useArmed(book, `request:${r.id}`);
  return (
    <div className="px-3 py-2.5">
      <div className="flex items-baseline gap-2">
        <span className="min-w-0 truncate text-[14px] font-bold text-textPrimary">{r.user_name || r.user_login}</span>
        <span className="shrink-0 text-[12px] text-textMuted">{r.age}</span>
      </div>
      {r.text && <p className="mt-0.5 text-[14px] leading-snug text-textPrimary [overflow-wrap:anywhere]">{r.text}</p>}
      {settled ? (
        <Outcome line={settled.line} tone={settled.tone} tall />
      ) : (
        <>
          <input
            value={reply}
            onChange={(e) => onReply(e.target.value)}
            maxLength={UNBAN_REPLY_MAX}
            placeholder={t('m-moderation-sheet-reply-placeholder')}
            enterKeyHint="done"
            aria-label={t('m-moderation-sheet-reply-to', { name: r.user_name || r.user_login })}
            className="mt-2 h-9 w-full min-w-0 rounded-[10px] bg-white/[0.06] px-3 text-[14px] text-textPrimary outline-none placeholder:text-textMuted"
          />
          <div className="mt-2 flex gap-2">
            <DecideButton label={t('m-moderation-sheet-approve')} tone="allow" armed={armed} busy={busy} onPress={() => onAnswer(r, true)} />
            <DecideButton label={t('m-moderation-sheet-deny')} tone="deny" armed={armed} busy={busy} onPress={() => onAnswer(r, false)} />
          </div>
        </>
      )}
    </div>
  );
};

interface LogRowProps {
  entry: RoomModAction;
  log: RoomModAction[];
  /** What your own Unban or Lift timeout here did, once it went through. */
  lifted: string | undefined;
  book: ArmingBook;
  busy: boolean;
  onLift: (entry: RoomModAction) => void;
}

const LogRow: React.FC<LogRowProps> = ({ entry: e, log, lifted, book, busy, onLift }) => {
  const t = useT();
  const fmt = useFormat();
  const armed = useArmed(book, `log:${e.id}`);
  const [expired, setExpired] = useState(() => hasExpired(e, Date.now()));
  useEffect(() => {
    if (expired || e.expires_at_ms == null) return;
    const timer = window.setTimeout(() => setExpired(true), Math.max(0, e.expires_at_ms - Date.now()));
    return () => window.clearTimeout(timer);
  }, [expired, e.expires_at_ms]);
  const lift = liftState(e, log, expired, t);
  return (
    <div className="flex items-start gap-2.5 px-3 py-2.5">
      <div className="min-w-0 flex-1">
        <div className="text-[14px] text-textPrimary">{e.line}</div>
        {e.quote && <div className="mt-0.5 text-[13px] leading-snug text-textSecondary [overflow-wrap:anywhere]">“{e.quote}”</div>}
        <div className="mt-0.5 text-[12px] text-textMuted">{ago(e.at_ms, fmt)}</div>
      </div>
      {lift.kind === 'live' && !lifted && (
        <DecideButton
          label={e.action === 'timeout' ? t('m-moderation-sheet-lift-timeout') : t('m-moderation-sheet-unban')}
          tone="link"
          armed={armed}
          busy={busy}
          onPress={() => onLift(e)}
        />
      )}
      {(lifted || lift.kind === 'settled') && (
        <span className="max-w-[45%] shrink-0 py-1 text-right text-[12.5px] font-medium text-textMuted">
          {lifted ?? (lift.kind === 'settled' ? lift.line : '')}
        </span>
      )}
    </div>
  );
};

type Settled = { line: string; tone: 'good' | 'bad' | 'quiet' };

export const ModerationSheet: React.FC<Props> = ({ open, onClose, channelId, channelLogin, onManageChannel }) => {
  const t = useT();
  const channel = channelLogin.toLowerCase();
  const held = useAutomodStore((s) => s.held[channel]);
  const resolved = useAutomodStore((s) => s.resolved);
  const [log, setLog] = useState<RoomModAction[] | null>(null);
  const [nukes, setNukes] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const [heldNote, setHeldNote] = useState<string | null>(null);
  const [logNote, setLogNote] = useState<string | null>(null);
  const [phrase, setPhrase] = useState('');
  const [phraseNote, setPhraseNote] = useState<string | null>(null);
  /** The phrase just blocked, while its Undo is offered. */
  const [blocked, setBlocked] = useState<string | null>(null);
  /** Actions that arrived while the sheet is open, behind the "N new" pill. */
  const [incoming, setIncoming] = useState<RoomModAction[]>([]);
  const {
    rows: unbanRequests,
    resolve: resolveUnban,
    settled: unbanSettled,
    loaded: requestsLoaded,
  } = useUnbanRequests(channelId, channel, open && !!channelId);
  const [unbanNote, setUnbanNote] = useState<string | null>(null);
  const [unbanReplies, setUnbanReplies] = useState<Record<string, string>>({});

  // Everything below starts fresh each time the sheet opens: the arming book
  // (rows present at open arm like new ones), your own outcomes, and the rows
  // as shown (settled rows clear).
  const [wasOpen, setWasOpen] = useState(false);
  /** Counts openings: the rows remount each time, so each starts dimmed again. */
  const [openings, setOpenings] = useState(0);
  const [book, setBook] = useState<ArmingBook>(newArmingBook);
  /** Your own decisions here: id -> outcome words. */
  const [decided, setDecided] = useState<Record<string, 'Allowed' | 'Denied'>>({});
  const [unbanDecided, setUnbanDecided] = useState<Record<string, 'Approved' | 'Denied'>>({});
  const [lifted, setLifted] = useState<Record<string, string>>({});
  const [heldShown, setHeldShown] = useState<{ src: HeldMessage[] | undefined; rows: HeldMessage[] }>({ src: undefined, rows: [] });
  const [requestsShown, setRequestsShown] = useState<{ src: UnbanRequest[]; rows: UnbanRequest[] }>({ src: [], rows: [] });
  /** The /nuke row keeps its slot once shown, so the rows under it never jump. */
  const [nukeSeen, setNukeSeen] = useState(false);
  /** The held queue's first read for this opening answered: from then on new holds wait behind a pill. */
  const [heldReady, setHeldReady] = useState(false);
  const requestsReady = !channelId || requestsLoaded;

  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setOpenings((n) => n + 1);
      setBook(newArmingBook());
      setDecided({});
      setUnbanDecided({});
      setLifted({});
      setHeldShown({ src: held, rows: held ?? [] });
      setRequestsShown({ src: unbanRequests, rows: unbanRequests });
      setNukeSeen(false);
      setHeldReady(false);
    }
  } else {
    // Until a section's first read answers, everything joins (nothing is under a thumb yet);
    // after it, new items wait behind the section's pill so the sections below never move.
    if (heldShown.src !== held) {
      setHeldShown({
        src: held,
        rows: heldReady ? keepAndQueue(heldShown.rows, held ?? [], heldId).rows : keepInPlace(heldShown.rows, held ?? [], heldId),
      });
    }
    if (requestsShown.src !== unbanRequests) {
      setRequestsShown({
        src: unbanRequests,
        rows: requestsReady
          ? keepAndQueue(requestsShown.rows, unbanRequests, requestId).rows
          : keepInPlace(requestsShown.rows, unbanRequests, requestId),
      });
    }
  }
  const heldWaiting = keepAndQueue(heldShown.rows, held ?? [], heldId).waiting;
  const requestsWaiting = keepAndQueue(requestsShown.rows, unbanRequests, requestId).waiting;
  const showHeld = () => setHeldShown({ src: held, rows: keepInPlace(heldShown.rows, held ?? [], heldId) });
  const showRequests = () =>
    setRequestsShown({ src: unbanRequests, rows: keepInPlace(requestsShown.rows, unbanRequests, requestId) });
  if (nukes > 0 && !nukeSeen) setNukeSeen(true);

  const readNukes = useCallback(async () => {
    try {
      setNukes(await invoke<number>('nuke_active', { channel }));
    } catch (err) {
      Logger.debug('[Moderation] nuke state unavailable:', err);
    }
  }, [channel]);

  const reload = useCallback(async () => {
    setIncoming([]);
    void useAutomodStore
      .getState()
      .seed(channel)
      .finally(() => setHeldReady(true));
    try {
      setLog(await invoke<RoomModAction[]>('get_room_mod_log', { channel }));
    } catch (err) {
      Logger.debug('[Moderation] room log unavailable:', err);
      setLog([]);
    }
    await readNukes();
  }, [channel, readNukes]);

  useEffect(() => {
    if (!open) return;
    void reload();
    // Rust pushes each moderator action in the room as it happens.
    const off = listen<RoomModAction>('room-mod-log', (e) => {
      const entry = e.payload;
      if (entry.channel !== channel) return;
      setIncoming((cur) => (cur.some((x) => x.id === entry.id) ? cur : [entry, ...cur]));
    });
    // A /nuke window opened, closed, was stopped or undone anywhere.
    const offNuke = listen<{ channel: string; active: boolean }>('nuke://changed', (e) => {
      if (e.payload.channel === channel) void readNukes();
    });
    return () => {
      void off.then((f) => f());
      void offNuke.then((f) => f());
    };
  }, [open, channel, reload, readNukes]);

  const showIncoming = () => {
    setLog((cur) => [...incoming.filter((x) => !cur?.some((y) => y.id === x.id)), ...(cur ?? [])]);
    setIncoming([]);
  };

  const liveHeld = new Set((held ?? []).map(heldId));
  const heldSettled = (m: HeldMessage): Settled | null => {
    const id = m.message_id;
    const own = decided[id];
    if (own) {
      return { line: heldSettledLine({ status: own === 'Allowed' ? 'approved' : 'denied' }, t), tone: own === 'Allowed' ? 'good' : 'bad' };
    }
    // Your own act on its way keeps the row as it is until the answer.
    if (liveHeld.has(id) || busy === id) return null;
    const r = resolved[id];
    return { line: heldSettledLine(r, t), tone: r?.status === 'approved' ? 'good' : r?.status === 'denied' ? 'bad' : 'quiet' };
  };

  const decide = async (message: HeldMessage, allow: boolean) => {
    const id = message.message_id;
    setBusy(id);
    const failure = await useAutomodStore.getState().resolve(id, allow);
    setBusy(null);
    if (failure) {
      // Another moderator got there first: the row already says so.
      const gone = !(useAutomodStore.getState().held[channel] ?? []).some((m) => m.message_id === id);
      setHeldNote(gone ? null : failure);
      return;
    }
    setHeldNote(null);
    setDecided((cur) => ({ ...cur, [id]: allow ? 'Allowed' : 'Denied' }));
  };

  const liveRequests = new Set(unbanRequests.map(requestId));
  const requestSettled = (r: UnbanRequest): Settled | null => {
    const own = unbanDecided[r.id];
    if (own) {
      return {
        line: own === 'Approved' ? t('m-moderation-sheet-approved') : t('m-moderation-sheet-denied'),
        tone: own === 'Approved' ? 'good' : 'bad',
      };
    }
    if (liveRequests.has(r.id) || busy === r.id) return null;
    const s = unbanSettled[r.id];
    return { line: requestSettledLine(s, t), tone: s?.action === 'denied' ? 'bad' : s ? 'good' : 'quiet' };
  };

  const answerUnban = async (request: UnbanRequest, approve: boolean) => {
    setBusy(request.id);
    const failure = await resolveUnban(request.id, approve, unbanReplies[request.id] ?? '');
    setBusy(null);
    if (failure) {
      setUnbanNote(unbanSettled[request.id] ? null : failure);
      return;
    }
    setUnbanNote(null);
    setUnbanDecided((cur) => ({ ...cur, [request.id]: approve ? 'Approved' : 'Denied' }));
  };

  const lift = async (entry: RoomModAction) => {
    if (!entry.target_id) return;
    setBusy(entry.id);
    try {
      const outcome = await moderateChatter({
        provider: 'twitch',
        broadcasterId: channelId,
        targetUserId: entry.target_id,
        targetName: entry.target,
        action: { kind: 'unban', timeout: entry.action === 'timeout' },
      });
      setLogNote(null);
      setLifted((cur) => ({ ...cur, [entry.id]: entry.action === 'timeout' ? t('m-moderation-sheet-timeout-lifted') : t('m-moderation-sheet-unbanned') }));
      Logger.debug('[Moderation] lifted:', outcome.message);
    } catch (err) {
      setLogNote(words(err, t));
    } finally {
      setBusy(null);
    }
  };

  const blockPhrase = async () => {
    const text = phrase.trim();
    if (!text) return;
    setBusy('phrase');
    try {
      await invoke('add_blocked_term', { broadcasterId: channelId, text });
      setPhraseNote(t('m-moderation-sheet-blocked', { text }));
      setBlocked(text);
      setPhrase('');
    } catch (err) {
      setPhraseNote(words(err, t));
    } finally {
      setBusy(null);
    }
  };

  /** Takes the phrase just blocked off the list again. */
  const unblock = async () => {
    const text = blocked;
    if (!text) return;
    setBusy('phrase');
    try {
      await invoke('remove_blocked_term', { broadcasterId: channelId, text });
      setPhraseNote(t('m-moderation-sheet-unblocked', { text }));
      setBlocked(null);
    } catch (err) {
      setPhraseNote(words(err, t));
    } finally {
      setBusy(null);
    }
  };

  const stopNukes = async () => {
    await invoke('nuke_stop', { channel }).catch(() => {});
    await readNukes();
  };

  const heading = 'px-1 pb-1.5 pt-4 text-[12px] font-semibold uppercase tracking-[0.05em] text-textMuted';
  const note = 'px-1 pt-1.5 text-[12px] text-textSecondary';
  const heldRows = heldShown.rows;
  const requestRows = requestsShown.rows;
  const waiting = heldRows.filter((m) => liveHeld.has(m.message_id) && !decided[m.message_id]).length;
  const asking = requestRows.filter((r) => liveRequests.has(r.id) && !unbanDecided[r.id]).length;

  return (
    <MobileSheet open={open} onClose={onClose} title={t('m-moderation-sheet-title')} maxHeightFraction={0.85}>
      <div key={openings} className="px-3 pb-4">
        <div className={`${heading} flex items-baseline justify-between`}>
          {waiting > 0 ? t('m-moderation-sheet-held-count', { count: waiting }) : t('m-moderation-sheet-held')}
          {heldWaiting > 0 && <NewPill count={heldWaiting} below onPress={showHeld} />}
        </div>
        <div className="glass-panel divide-y divide-white/[0.06] overflow-hidden">
          {heldRows.length === 0 ? (
            <p className="px-3 py-3 text-[13px] text-textMuted">{t('m-moderation-sheet-nothing-held')}</p>
          ) : (
            heldRows.map((m) => (
              <HeldRow
                key={m.message_id}
                message={m}
                settled={heldSettled(m)}
                book={book}
                busy={busy != null}
                onDecide={(message, allow) => void decide(message, allow)}
              />
            ))
          )}
        </div>
        {heldNote && <p className={note}>{heldNote}</p>}

        <div className={`${heading} flex items-baseline justify-between`}>
          {asking > 0 ? t('m-moderation-sheet-requests-count', { count: asking }) : t('m-moderation-sheet-requests')}
          {requestsWaiting > 0 && <NewPill count={requestsWaiting} below onPress={showRequests} />}
        </div>
        <div className="glass-panel divide-y divide-white/[0.06] overflow-hidden">
          {requestRows.length === 0 ? (
            <p className="px-3 py-3 text-[13px] text-textMuted">{t('m-moderation-sheet-no-requests')}</p>
          ) : (
            requestRows.map((r) => (
              <RequestRow
                key={r.id}
                request={r}
                settled={requestSettled(r)}
                book={book}
                busy={busy != null}
                reply={unbanReplies[r.id] ?? ''}
                onReply={(text) => setUnbanReplies((cur) => ({ ...cur, [r.id]: text }))}
                onAnswer={(request, approve) => void answerUnban(request, approve)}
              />
            ))
          )}
        </div>
        {unbanNote && <p className={note}>{unbanNote}</p>}

        <div className={`${heading} flex items-baseline justify-between`}>
          {t('m-moderation-sheet-recent-actions')}
          {incoming.length > 0 && <NewPill count={incoming.length} onPress={showIncoming} />}
        </div>
        <div className="glass-panel divide-y divide-white/[0.06] overflow-hidden">
          {/* Drawn once the sections above have loaded, so their rows never push its Unban buttons down. */}
          {log == null || !heldReady || !requestsReady ? null : log.length === 0 && incoming.length === 0 ? (
            <p className="px-3 py-3 text-[13px] text-textMuted">{t('m-moderation-sheet-no-actions')}</p>
          ) : (
            log.map((e) => (
              <LogRow
                key={e.id}
                entry={e}
                log={log}
                lifted={lifted[e.id]}
                book={book}
                busy={busy != null}
                onLift={(entry) => void lift(entry)}
              />
            ))
          )}
        </div>
        {logNote && <p className={note}>{logNote}</p>}

        <div className={heading}>{t('m-moderation-sheet-room')}</div>
        <div className="glass-panel divide-y divide-white/[0.06] overflow-hidden">
          <div className="flex items-center gap-2 px-3 py-1.5">
            <input
              value={phrase}
              onChange={(e) => setPhrase(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && void blockPhrase()}
              placeholder={t('m-moderation-sheet-block-placeholder')}
              enterKeyHint="done"
              autoCapitalize="off"
              autoCorrect="off"
              className="h-9 min-w-0 flex-1 bg-transparent text-[15px] text-textPrimary outline-none placeholder:text-textMuted"
            />
            <button
              type="button"
              disabled={!phrase.trim() || busy != null}
              onClick={() => void blockPhrase()}
              className="shrink-0 px-1 text-[14px] font-semibold text-accent disabled:opacity-40"
            >
              {t('m-moderation-sheet-block')}
            </button>
          </div>
          {nukes > 0 ? (
            <button type="button" onClick={() => void stopNukes()} className="flex h-11 w-full items-center gap-2.5 px-3 text-left text-[14px] text-error">
              <StopCircle size={18} />
              {t('m-moderation-sheet-stop-nuke')}
            </button>
          ) : (
            nukeSeen && (
              <div className="flex h-11 w-full items-center gap-2.5 px-3 text-[14px] text-textMuted">
                <StopCircle size={18} />
                {t('m-moderation-sheet-no-nuke')}
              </div>
            )
          )}
          <button
            type="button"
            onClick={() => {
              onClose();
              onManageChannel();
            }}
            className="flex h-11 w-full items-center gap-2.5 px-3 text-left text-[14px] text-textPrimary"
          >
            <SlidersHorizontal size={18} className="text-textSecondary" />
            <span className="flex-1">{t('m-moderation-sheet-chat-modes')}</span>
            <CaretRight size={16} className="text-textMuted" />
          </button>
        </div>
        {phraseNote && (
          <div className="flex items-start gap-2 pr-3">
            <p className={`${note} flex-1`}>{phraseNote}</p>
            {blocked && (
              <button
                type="button"
                disabled={busy != null}
                onClick={() => void unblock()}
                className="shrink-0 px-1 pt-1.5 text-[12.5px] font-semibold text-accent disabled:opacity-50"
              >
                {t('common-undo')}
              </button>
            )}
          </div>
        )}
      </div>
    </MobileSheet>
  );
};
