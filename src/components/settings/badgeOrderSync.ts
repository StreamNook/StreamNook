// The Badge order editor's writes (SN-296), framework-free. Rust owns
// `chat_design.badge_order` and `chat_design.hidden_badge_providers`; this
// module sends relative edits through `edit_settings_list` and keeps what the
// editor draws in step with Rust's answers and `badge-order-changed` events.
//
// - The order lane: one write in flight, the rest queued; each write names the
//   order it was made from (`from`), and a stale answer is retried once. The
//   editor draws `display`: the queued edits, and the in-flight one until our
//   own write has landed, projected onto the newest order Rust has told us.
// - The hidden lane: a service switch sends the op for the state it should
//   end in, at once, and draws that state until the answer to its latest
//   write arrives.
//
// Every change builds a new frozen snapshot, so `useSyncExternalStore` redraws
// on it; nothing changes the snapshot in place. badgeOrderSyncWindow.ts holds
// the window's one instance.
import {
  BADGE_TIER_DEFAULT_ORDER,
  moveTier,
  swapTiers,
  type BadgeOrderAnswer,
  type BadgeOrderChangedEvent,
} from '../../utils/badgeOrder';
import type { ReorderIntent } from './reorderState';

export type OrderIntent = ReorderIntent | { readonly kind: 'reset' };

export const ORDER_PATH = 'chat_design.badge_order';
export const HIDDEN_PATH = 'chat_design.hidden_badge_providers';
export const STALE_LINE = 'The badge order changed in another window.';
export const ORDER_ERROR = 'Could not save the badge order.';
export const HIDDEN_ERROR = 'Could not save the badge services.';

/** A service switch's state while its write is out: what it should end in, and the write's number. */
export interface PendingShown {
  readonly desired: boolean;
  readonly seq: number;
}

export interface BadgeOrderSnapshot {
  /** The newest order Rust has told this window, and its revision (-1 before any answer or event). */
  readonly canonical: { readonly order: readonly string[]; readonly rev: number };
  /** What the list draws: `canonical` with the unsent and in-flight edits projected onto it. */
  readonly display: readonly string[];
  readonly pendingHidden: Readonly<Record<string, PendingShown>>;
  /** The visibility reset's write number while it is out, else null. */
  readonly resetSeq: number | null;
  /** The last line this module wants spoken, and a counter that moves with each one. */
  readonly announce: string | null;
  readonly announceSeq: number;
}

export interface SendArgs {
  readonly path: string;
  readonly edit: Record<string, unknown>;
  /** This window's label, so Rust's event names whose write it was. */
  readonly origin: string;
}

export interface BadgeOrderSyncDeps {
  send: (args: SendArgs) => Promise<unknown>;
  /** Writes Rust's answered hidden list into this window's store (local only). */
  setHidden: (list: string[]) => void;
  /** This window's label (`getCurrentWebviewWindow().label`). */
  label: string;
  toast: (text: string) => void;
  /** Starts listening for `badge-order-changed`; called once, on the first subscribe. */
  attach: (onEvent: (event: BadgeOrderChangedEvent) => void) => void;
}

export interface BadgeOrderSync {
  subscribe: (onChange: () => void) => () => void;
  getSnapshot: () => BadgeOrderSnapshot;
  /** The store's resolved order; taken only before any answer or event and while nothing is out. */
  noteStore: (order: readonly string[]) => void;
  push: (intent: OrderIntent) => void;
  say: (text: string) => void;
  setShown: (id: string, shown: boolean) => void;
  resetHidden: () => void;
  onEvent: (event: BadgeOrderChangedEvent) => void;
}

/** One edit applied to an order, as the editor shows it before Rust answers. */
export function projectIntent(order: readonly string[], intent: OrderIntent): string[] {
  switch (intent.kind) {
    case 'move':
      return moveTier(order, intent.id, intent.to);
    case 'swap':
      return swapTiers(order, intent.a, intent.b);
    case 'reset':
      return [...BADGE_TIER_DEFAULT_ORDER];
  }
}

/**
 * Whether a service switch draws on: its own pending write when it is newer
 * than a pending visibility reset, else on while that reset is out, else the
 * store's hidden list.
 */
export function drawnShown(snap: BadgeOrderSnapshot, storeHidden: readonly string[], id: string): boolean {
  const pending = snap.pendingHidden[id];
  if (pending && (snap.resetSeq === null || pending.seq > snap.resetSeq)) return pending.desired;
  if (snap.resetSeq !== null) return true;
  return !storeHidden.includes(id);
}

function orderEdit(intent: OrderIntent, from: readonly string[]): Record<string, unknown> {
  switch (intent.kind) {
    case 'move':
      return { op: 'move', id: intent.id, to_index: intent.to, from: [...from] };
    case 'swap':
      return { op: 'swap', a: intent.a, b: intent.b, from: [...from] };
    case 'reset':
      return { op: 'reset' };
  }
}

function isOrderAnswer(value: unknown): value is BadgeOrderAnswer {
  if (!value || typeof value !== 'object') return false;
  const v = value as Partial<BadgeOrderAnswer>;
  return Array.isArray(v.order) && typeof v.rev === 'number' && typeof v.outcome === 'string';
}

function stringList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((x): x is string => typeof x === 'string') : [];
}

interface InFlight {
  readonly token: number;
  readonly intent: OrderIntent;
  readonly sentAtRev: number;
  readonly retried: boolean;
  /** Our own write's event arrived: `canonical` already holds the edit. */
  readonly landed: boolean;
}

export function createBadgeOrderSync(deps: BadgeOrderSyncDeps): BadgeOrderSync {
  const listeners = new Set<() => void>();
  let attached = false;

  let canonical: { readonly order: readonly string[]; readonly rev: number } = { order: [], rev: -1 };
  let inFlight: InFlight | null = null;
  let queue: OrderIntent[] = [];
  let token = 0;

  let seq = 0;
  let pendingHidden: Record<string, PendingShown> = {};
  let resetSeq: number | null = null;
  /** The newest hidden answer written into the store. */
  let storeSeq = 0;
  /** Each id's settled write: its number and the state its answer showed. */
  const settled = new Map<string, { seq: number; shown: boolean }>();
  /** The newest visibility reset that answered (it settles every id as shown). */
  let settledReset = -1;

  let announce: string | null = null;
  let announceSeq = 0;

  const display = (): readonly string[] => {
    let order = canonical.order;
    if (order.length === 0) return order;
    if (inFlight && !inFlight.landed) order = projectIntent(order, inFlight.intent);
    for (const intent of queue) order = projectIntent(order, intent);
    return order;
  };

  const build = (): BadgeOrderSnapshot =>
    Object.freeze({
      canonical: Object.freeze({ order: canonical.order, rev: canonical.rev }),
      display: Object.freeze([...display()]),
      pendingHidden: Object.freeze({ ...pendingHidden }),
      resetSeq,
      announce,
      announceSeq,
    });

  let snapshot = build();

  const change = () => {
    snapshot = build();
    for (const fn of [...listeners]) fn();
  };

  /** Takes an order Rust sent when it is newer than the one held. */
  const take = (order: readonly string[], rev: number): boolean => {
    if (rev <= canonical.rev) return false;
    canonical = { order: [...order], rev };
    return true;
  };

  const sendOrder = (intent: OrderIntent, retried: boolean) => {
    token += 1;
    const mine = token;
    inFlight = { token: mine, intent, sentAtRev: canonical.rev, retried, landed: false };
    void deps.send({ path: ORDER_PATH, edit: orderEdit(intent, canonical.order), origin: deps.label }).then(
      (answer) => onOrderAnswer(mine, answer),
      () => onOrderError(mine),
    );
  };

  const pump = () => {
    if (inFlight) return;
    const next = queue[0];
    if (next === undefined) return;
    queue = queue.slice(1);
    sendOrder(next, false);
  };

  const onOrderAnswer = (mine: number, answer: unknown) => {
    const current = inFlight;
    if (!current || current.token !== mine) return;
    inFlight = null;
    if (isOrderAnswer(answer)) {
      take(answer.order, answer.rev);
      if (answer.outcome === 'stale') {
        if (!current.retried) {
          sendOrder(current.intent, true);
          change();
          return;
        }
        announce = STALE_LINE;
        announceSeq += 1;
      }
    }
    pump();
    change();
  };

  const onOrderError = (mine: number) => {
    if (!inFlight || inFlight.token !== mine) return;
    inFlight = null;
    deps.toast(ORDER_ERROR);
    pump();
    change();
  };

  const sendHidden = (id: string | null, edit: Record<string, unknown>) => {
    const mine = seq;
    void deps.send({ path: HIDDEN_PATH, edit, origin: deps.label }).then(
      (answer) => onHiddenAnswer(mine, id, stringList(answer)),
      () => onHiddenError(mine, id),
    );
  };

  const setShown = (id: string, shown: boolean) => {
    seq += 1;
    pendingHidden = { ...pendingHidden, [id]: { desired: shown, seq } };
    sendHidden(id, shown ? { op: 'remove', value: id } : { op: 'add', item: id });
    change();
  };

  const resetHidden = () => {
    seq += 1;
    resetSeq = seq;
    sendHidden(null, { op: 'reset' });
    change();
  };

  const withoutUpTo = (upTo: number): Record<string, PendingShown> => {
    const kept: Record<string, PendingShown> = {};
    for (const [key, pending] of Object.entries(pendingHidden)) if (pending.seq > upTo) kept[key] = pending;
    return kept;
  };

  const settledFor = (id: string): { seq: number; shown: boolean } | null => {
    const own = settled.get(id);
    if (own && own.seq > settledReset) return own;
    if (settledReset >= 0) return { seq: settledReset, shown: true };
    return own ?? null;
  };

  const onHiddenAnswer = (s: number, id: string | null, list: string[]) => {
    if (s > storeSeq) {
      storeSeq = s;
      deps.setHidden(list);
    }
    if (id === null) {
      if (resetSeq !== s) return;
      pendingHidden = withoutUpTo(s);
      resetSeq = null;
      settledReset = Math.max(settledReset, s);
      change();
      return;
    }
    const pending = pendingHidden[id];
    if (pending && pending.seq === s) {
      const kept = { ...pendingHidden };
      delete kept[id];
      pendingHidden = kept;
      settled.set(id, { seq: s, shown: !list.includes(id) });
      change();
      return;
    }
    // A newer write for this id is out; its own answer settles the switch.
    if (pending) return;
    // An older write's answer arrived after the id settled and says the
    // opposite: Rust may have run the two in the other order. Send the
    // settled state once more (idempotent when Rust already holds it).
    const known = settledFor(id);
    if (known && known.seq > s && list.includes(id) === known.shown) setShown(id, known.shown);
  };

  const onHiddenError = (s: number, id: string | null) => {
    if (id === null) {
      if (resetSeq !== s) return;
      pendingHidden = withoutUpTo(s);
      resetSeq = null;
      deps.toast(HIDDEN_ERROR);
      change();
      return;
    }
    const pending = pendingHidden[id];
    if (!pending || pending.seq !== s) return;
    const kept = { ...pendingHidden };
    delete kept[id];
    pendingHidden = kept;
    deps.toast(HIDDEN_ERROR);
    change();
  };

  const onEvent = (event: BadgeOrderChangedEvent) => {
    let changed = take(event.order, event.rev);
    if (inFlight && !inFlight.landed && event.writer === deps.label && event.rev > inFlight.sentAtRev) {
      inFlight = { ...inFlight, landed: true };
      changed = true;
    }
    if (changed) change();
  };

  return {
    subscribe: (onChange) => {
      listeners.add(onChange);
      if (!attached) {
        attached = true;
        deps.attach(onEvent);
      }
      return () => {
        listeners.delete(onChange);
      };
    },
    getSnapshot: () => snapshot,
    noteStore: (order) => {
      if (canonical.rev !== -1 || inFlight || queue.length > 0) return;
      const same = canonical.order.length === order.length && canonical.order.every((id, i) => id === order[i]);
      if (same) return;
      canonical = { order: [...order], rev: -1 };
      change();
    },
    push: (intent) => {
      queue = [...queue, intent];
      pump();
      change();
    },
    say: (text) => {
      announce = text;
      announceSeq += 1;
      change();
    },
    setShown,
    resetHidden,
    onEvent,
  };
}
