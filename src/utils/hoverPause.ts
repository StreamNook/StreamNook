// Hover pause (SN-299): chat holds still while the mouse moves over it, and
// moves again a short time after the mouse stops or leaves (FFZ's pause on
// hover, with its delays).
//
// One controller per chat list, with no React and no DOM reads in it.
// ChatMessageList makes it with no arguments and connects its two view calls:
// a freeze is the list drawing the rows it already showed, so the owner's
// pause, the store and the "N new" count never hear about it. Holds (a reason
// picker, a badge strip, the emote card, a press, a selection, a menu) keep it
// frozen past the delay; only a moved mouse ever starts a freeze.

import type { ChatRenderSettings, PauseOn } from '../types';

export type { PauseOn };

export interface HoverPauseConfig {
  mode: PauseOn;
  resumeMs: number;
  holdWhileHovered: boolean;
}

/** Why chat holds still: the mouse over it, or something the viewer opened. */
export type HoverPauseReason = 'hover' | 'action';

/** What the chip shows. `countdown` is set while the thaw counts down. */
export interface HoverPauseView {
  reason: HoverPauseReason | null;
  countdown: { startedAt: number; ms: number } | null;
}

/** What keeps a frozen list frozen. `picker`, `fold` and `userCard` count one
 *  hold per open strip or card, by its anchor; the others are on or off.
 *  `userCard` is the in-window user card, apart from the selection `menu`, so
 *  closing one never lets go of the other. */
export type HoldToken =
  | 'picker'
  | 'fold'
  | 'userCard'
  | 'card'
  | 'badgeCard'
  | 'emoteSpotlight'
  | 'press'
  | 'select'
  | 'menu';

export interface HoldAnchor {
  readonly isConnected: boolean;
}

export type HoverPauseClock = () => number;

/** Why a freeze ended. `detach` goes straight back to live; every other cause
 *  joins the rows that came meanwhile below the frozen ones. */
export type ThawCause = 'timer' | 'click' | 'config' | 'scroll' | 'owner' | 'detach';

/** The list's two view calls. `freeze` answers false when the list cannot
 *  hold still right now; the next move asks again. */
export interface HoverPauseOps {
  freeze(): boolean;
  unfreeze(cause: ThawCause): void;
}

/** The clock and the repeating timer, replaced in tests. */
export interface HoverPauseDeps {
  now?: HoverPauseClock;
  every?: (ms: number, fn: () => void) => () => void;
}

export interface HoverPauseController {
  configure(cfg: HoverPauseConfig): void;
  /** Hands the controller the list's view calls; returns the disconnect. */
  connect(ops: HoverPauseOps): () => void;
  /** A mouse move, by its screen point (a still pointer's repeated point is no move). */
  move(screenX: number, screenY: number): void;
  leave(): void;
  reenter(): void;
  /** A wheel inside the list: counts as movement. */
  activity(): void;
  /** The window lost focus or hid: a leave, and any press is over. */
  blur(): void;
  hold(token: HoldToken, anchor?: HoldAnchor): void;
  release(token: HoldToken, anchor?: HoldAnchor): void;
  /** The viewer's own scroll gesture (wheel up, scrollbar, finger, picker) ended the freeze. */
  scrollTook(): void;
  /** The owner's pause, at layout time. */
  ownerPaused(on: boolean): void;
  /** The chip's click. */
  resumeClick(): void;
  /** The list stopped listening (hover pause off, click-through on): holds go, a freeze stays for `configure`. */
  inputGone(): void;
  /** A new view or the list going: a freeze ends straight to live. */
  detach(): void;
  isFrozen(): boolean;
  subscribe(fn: () => void): () => void;
  getSnapshot(): HoverPauseView;
  getServerSnapshot(): HoverPauseView;
}

export const RESUME_DELAYS_MS = [250, 500, 750, 1000, 2500, 5000] as const;
export const DEFAULT_RESUME_MS = 750;
export const TICK_MS = 50;
export const COUNTDOWN_SHOW_AFTER_MS = 150;
export const DRAIN_FADE_MS = 150;
export const HOVER_BAND_PX = 26;
export const IDLE_VIEW: HoverPauseView = Object.freeze({ reason: null, countdown: null });
/** Dispatched on a list's root by `chatHold`. */
export const CHAT_HOLD_EVENT = 'sn-chat-hold';
/** On a list's root while it takes hover input. */
export const HOVER_PAUSE_ROOT_ATTR = 'data-hover-pause-root';

export interface ChatHoldDetail {
  token: 'fold' | 'userCard';
  on: boolean;
  anchor: Element;
}

type CountedToken = 'picker' | 'fold' | 'userCard';
type FlagToken = Exclude<HoldToken, CountedToken>;

const isCounted = (token: HoldToken): token is CountedToken =>
  token === 'picker' || token === 'fold' || token === 'userCard';

export function createHoverPause(deps: HoverPauseDeps = {}): HoverPauseController {
  const now = deps.now ?? (() => performance.now());
  const every =
    deps.every ??
    ((ms: number, fn: () => void) => {
      const id = setInterval(fn, ms);
      return () => clearInterval(id);
    });

  let cfg: HoverPauseConfig = { mode: 'scroll', resumeMs: DEFAULT_RESUME_MS, holdWhileHovered: false };
  let ops: HoverPauseOps | null = null;
  let frozen = false;
  let ownerPausedNow = false;
  let inside = false;
  let lastPoint: { x: number; y: number } | null = null;
  // The last move, leave, wheel, resume or hold release: the thaw counts the
  // delay from here.
  let quietFrom = 0;
  // After a resume the viewer asked for: no freeze until the mouse leaves or
  // rests for the delay, so the resume's glide is never stopped by a nudge.
  let suppressed = false;
  const flags = new Set<FlagToken>();
  const counted = new Map<CountedToken, HoldAnchor[]>();
  let stopTimer: (() => void) | null = null;
  let view: HoverPauseView = IDLE_VIEW;
  const listeners = new Set<() => void>();

  const hoveredHold = (): boolean => cfg.holdWhileHovered && inside;
  const holding = (): boolean =>
    counted.size > 0 ||
    flags.has('card') ||
    flags.has('badgeCard') ||
    flags.has('emoteSpotlight') ||
    flags.has('press') ||
    flags.has('menu') ||
    (flags.has('select') && inside);
  const acting = (): boolean =>
    counted.size > 0 ||
    flags.has('card') ||
    flags.has('badgeCard') ||
    flags.has('emoteSpotlight') ||
    flags.has('menu') ||
    (flags.has('select') && inside);

  const emit = (t: number) => {
    let next: HoverPauseView = IDLE_VIEW;
    if (frozen) {
      const reason: HoverPauseReason = acting() ? 'action' : 'hover';
      const counting =
        reason === 'hover' &&
        !holding() &&
        !hoveredHold() &&
        (!inside || t - quietFrom >= COUNTDOWN_SHOW_AFTER_MS);
      next = { reason, countdown: counting ? { startedAt: quietFrom, ms: cfg.resumeMs } : null };
    }
    const same =
      next.reason === view.reason &&
      (next.countdown === null
        ? view.countdown === null
        : view.countdown !== null &&
          next.countdown.startedAt === view.countdown.startedAt &&
          next.countdown.ms === view.countdown.ms);
    if (same) return;
    view = next;
    for (const fn of Array.from(listeners)) fn();
  };

  // A picker or strip whose row left the page holds nothing.
  const sweep = (t: number) => {
    const had = holding();
    for (const [token, anchors] of counted) {
      const kept = anchors.filter((a) => a.isConnected);
      if (kept.length === 0) counted.delete(token);
      else if (kept.length !== anchors.length) counted.set(token, kept);
    }
    if (had && !holding()) quietFrom = t;
  };

  const thaw = (cause: ThawCause) => {
    if (!frozen) return;
    frozen = false;
    stopTimer?.();
    stopTimer = null;
    emit(now());
    ops?.unfreeze(cause);
  };

  const tick = () => {
    const t = now();
    sweep(t);
    if (!frozen) return;
    if (!holding() && !hoveredHold() && t >= quietFrom + cfg.resumeMs) {
      thaw('timer');
      return;
    }
    emit(t);
  };

  const hold = (token: HoldToken, anchor?: HoldAnchor) => {
    if (isCounted(token)) {
      if (!anchor) return;
      const anchors = counted.get(token) ?? [];
      anchors.push(anchor);
      counted.set(token, anchors);
    } else {
      flags.add(token);
    }
    emit(now());
  };

  const release = (token: HoldToken, anchor?: HoldAnchor) => {
    const had = holding();
    if (isCounted(token)) {
      const anchors = counted.get(token);
      const at = anchor && anchors ? anchors.indexOf(anchor) : -1;
      if (!anchors || at < 0) return;
      anchors.splice(at, 1);
      if (anchors.length === 0) counted.delete(token);
    } else if (!flags.delete(token)) {
      return;
    }
    const t = now();
    if (had && !holding()) quietFrom = t;
    emit(t);
  };

  return {
    configure(next) {
      if (next.mode === cfg.mode && next.resumeMs === cfg.resumeMs && next.holdWhileHovered === cfg.holdWhileHovered) {
        return;
      }
      const prevHold = cfg.holdWhileHovered;
      const t = now();
      cfg = { mode: next.mode, resumeMs: next.resumeMs, holdWhileHovered: next.holdWhileHovered };
      if (prevHold && !cfg.holdWhileHovered && frozen && inside && !holding()) {
        quietFrom = t;
      }
      if (cfg.mode === 'scroll') thaw('config');
      else emit(t);
    },
    connect(next) {
      ops = next;
      return () => {
        if (ops === next) ops = null;
      };
    },
    move(x, y) {
      if (lastPoint !== null && lastPoint.x === x && lastPoint.y === y) return;
      lastPoint = { x, y };
      const t = now();
      if (suppressed && t - quietFrom >= cfg.resumeMs) suppressed = false;
      inside = true;
      quietFrom = t;
      if (cfg.mode === 'hover' && !frozen && !ownerPausedNow && !suppressed && ops !== null) {
        sweep(t);
        if (ops.freeze()) {
          frozen = true;
          stopTimer = every(TICK_MS, tick);
        }
      }
      emit(t);
    },
    leave() {
      if (!inside) return;
      const t = now();
      inside = false;
      quietFrom = t;
      suppressed = false;
      emit(t);
    },
    reenter() {
      if (!frozen || inside) return;
      inside = true;
      emit(now());
    },
    activity() {
      const t = now();
      quietFrom = t;
      emit(t);
    },
    blur() {
      release('press');
      const t = now();
      inside = false;
      quietFrom = t;
      suppressed = false;
      emit(t);
    },
    hold,
    release,
    scrollTook() {
      thaw('scroll');
    },
    ownerPaused(on) {
      if (on) {
        thaw('owner');
      } else if (ownerPausedNow) {
        suppressed = true;
        quietFrom = now();
      }
      ownerPausedNow = on;
    },
    resumeClick() {
      release('press');
      thaw('click');
      suppressed = true;
      quietFrom = now();
    },
    inputGone() {
      inside = false;
      flags.clear();
      counted.clear();
      suppressed = false;
      emit(now());
    },
    detach() {
      thaw('detach');
      inside = false;
      flags.clear();
      counted.clear();
      suppressed = false;
    },
    isFrozen: () => frozen,
    subscribe(fn) {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    getSnapshot: () => view,
    getServerSnapshot: () => IDLE_VIEW,
  };
}

/** A stored delay (a number, or a numeric string from a hand-edited file) as
 *  the nearest offered one; a tie takes the shorter. */
function snapResumeMs(value: unknown): number {
  const n =
    typeof value === 'number' ? value : typeof value === 'string' && value.trim() !== '' ? Number(value) : Number.NaN;
  if (!Number.isFinite(n)) return DEFAULT_RESUME_MS;
  let best: number = RESUME_DELAYS_MS[0];
  for (const d of RESUME_DELAYS_MS) if (Math.abs(d - n) < Math.abs(best - n)) best = d;
  return best;
}

/** The viewer's setting as the controller takes it. Any mode but `'hover'`
 *  reads `'scroll'` (an older `'key'` included); a stored `pause_key` is ignored. */
export function readHoverPauseConfig(raw: ChatRenderSettings | undefined): HoverPauseConfig {
  return {
    mode: raw?.pause_on === 'hover' ? 'hover' : 'scroll',
    resumeMs: snapResumeMs(raw?.pause_resume_ms),
    holdWhileHovered: raw?.pause_hold_while_hovered === true,
  };
}

/** The band reserved under a list's rows for the chip: only where hover pause
 *  is offered and on. */
export function hoverBandPx(cfg: HoverPauseConfig, offered: boolean): number {
  return offered && cfg.mode === 'hover' ? HOVER_BAND_PX : 0;
}

export function hoverPauseText(reason: HoverPauseReason): string {
  return reason === 'action' ? 'Taking action' : 'Paused on hover';
}

/** The drain's timing at `now`: a negative delay starts it part-way, so a
 *  re-render never restarts it full. */
export function drainTiming(startedAt: number, ms: number, now: number): { duration: number; delay: number } {
  return { duration: ms, delay: -(now - startedAt) };
}

/** Full motion drains; Reduced fades the fill out instead (no movement); Off draws no drain. */
export function drainMode(motion: string | undefined): 'drain' | 'fade' | 'none' {
  if (motion === 'off') return 'none';
  if (motion === 'reduced') return 'fade';
  return 'drain';
}

/**
 * A held view joined to live, for a thaw: the held rows up to and including
 * the newest one live still has (each taking live's object, so an edit or a
 * deletion mark shows), then every live row after it. A held row below that
 * one which live lacks (an optimistic message replaced by its echo) is dropped:
 * the live rows take its place. With none found (a long freeze trimmed past the
 * held rows), the held rows plus the live rows they lack. Rows are only ever
 * added below, so the view never moves; an unchanged join is `base` itself.
 */
export function joinView<T>(base: T[], live: T[], idOf: (m: T) => string | null): T[] {
  const liveAt = new Map<string, number>();
  live.forEach((m, i) => {
    const id = idOf(m);
    if (id !== null) liveAt.set(id, i);
  });
  let found = -1;
  for (let i = base.length - 1; i >= 0; i -= 1) {
    const id = idOf(base[i]);
    if (id !== null && liveAt.has(id)) {
      found = i;
      break;
    }
  }
  let out: T[];
  if (found === -1) {
    const inBase = new Set<string>();
    for (const m of base) {
      const id = idOf(m);
      if (id !== null) inBase.add(id);
    }
    out = [...base];
    for (const m of live) {
      const id = idOf(m);
      if (id === null || !inBase.has(id)) out.push(m);
    }
  } else {
    out = base.slice(0, found + 1).map((m) => {
      const id = idOf(m);
      const at = id === null ? undefined : liveAt.get(id);
      return at === undefined ? m : live[at];
    });
    const from = liveAt.get(idOf(base[found]) as string) as number;
    for (let j = from + 1; j < live.length; j += 1) out.push(live[j]);
  }
  if (out.length === base.length && out.every((m, i) => m === base[i])) return base;
  return out;
}

/** How many live rows follow the newest held row live still has (0 when none
 *  is found): the rows a scroll thaw joined below the reader. */
export function newerThan<T>(base: readonly T[], live: readonly T[], idOf: (m: T) => string | null): number {
  const liveAt = new Map<string, number>();
  live.forEach((m, i) => {
    const id = idOf(m);
    if (id !== null) liveAt.set(id, i);
  });
  for (let i = base.length - 1; i >= 0; i -= 1) {
    const id = idOf(base[i]);
    const at = id === null ? undefined : liveAt.get(id);
    if (at !== undefined) return live.length - 1 - at;
  }
  return 0;
}

/**
 * Holds the hover-paused list `anchor` sits in (a badge strip open on its row,
 * the in-window user card) until the returned release is called. The release
 * goes to the same list root, so it still lands after the anchor's row was
 * trimmed away. Outside a hover-paused list it does nothing.
 */
export function chatHold(anchor: Element, token: 'fold' | 'userCard'): () => void {
  const root = anchor.closest(`[${HOVER_PAUSE_ROOT_ATTR}]`);
  if (!root) return () => {};
  const send = (on: boolean) => {
    const detail: ChatHoldDetail = { token, on, anchor };
    root.dispatchEvent(new CustomEvent(CHAT_HOLD_EVENT, { detail }));
  };
  // Kept per root while open, so input that comes back (hover pause turned off
  // and on again) takes the hold up again; a release while input is away only
  // leaves this list, so no hold is ever stranded.
  const entry: ChatHoldDetail = { token, on: true, anchor };
  const open = liveHolds.get(root) ?? new Set<ChatHoldDetail>();
  open.add(entry);
  liveHolds.set(root, open);
  send(true);
  let released = false;
  return () => {
    if (released) return;
    released = true;
    open.delete(entry);
    send(false);
  };
}

const liveHolds = new WeakMap<Element, Set<ChatHoldDetail>>();

/** The `chatHold` holds still open on a list root, for input that attaches after they began. */
export function liveChatHolds(root: Element): ChatHoldDetail[] {
  return Array.from(liveHolds.get(root) ?? []);
}
