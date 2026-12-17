// @vitest-environment node
//
// The Badge order editor's write lanes (DESIGN-C 4.2, round 3), with a
// deferred fake `send` so every answer arrives exactly when a test says.
import { describe, expect, it } from 'vitest';
import { BADGE_TIER_DEFAULT_ORDER, moveTier, swapTiers, type BadgeOrderChangedEvent } from '../../utils/badgeOrder';
import {
  HIDDEN_ERROR_KEY,
  HIDDEN_PATH,
  ORDER_ERROR_KEY,
  ORDER_PATH,
  STALE_LINE_KEY,
  createBadgeOrderSync,
  drawnShown,
  type SendArgs,
} from './badgeOrderSync';
import { t } from '../../i18n';

const HIDDEN_ERROR = t(HIDDEN_ERROR_KEY);
const ORDER_ERROR = t(ORDER_ERROR_KEY);
const STALE_LINE = t(STALE_LINE_KEY);

const D = [...BADGE_TIER_DEFAULT_ORDER];

interface Call {
  args: SendArgs;
  resolve: (answer: unknown) => void;
  reject: (err: unknown) => void;
}

function harness(label = 'main') {
  const calls: Call[] = [];
  const hidden: string[][] = [];
  // The window store's hidden list, written as the real setter writes it: at once.
  const store = { hidden: [] as string[] };
  const toasts: string[] = [];
  let onEvent: (e: BadgeOrderChangedEvent) => void = () => {};
  const sync = createBadgeOrderSync({
    send: (args) => new Promise((resolve, reject) => calls.push({ args, resolve, reject })),
    setHidden: (list) => {
      hidden.push(list);
      store.hidden = list;
    },
    label,
    toast: (text) => toasts.push(text),
    attach: (fn) => {
      onEvent = fn;
    },
  });
  const displays: string[] = [];
  sync.subscribe(() => displays.push(sync.getSnapshot().display.join(',')));
  return { sync, calls, hidden, store, toasts, displays, event: (e: BadgeOrderChangedEvent) => onEvent(e) };
}

const settle = () => new Promise<void>((r) => setTimeout(r, 0));

const answer = (outcome: 'applied' | 'unchanged' | 'stale', order: readonly string[], rev: number) => ({
  outcome,
  order: [...order],
  rev,
});

describe('badgeOrderSync, the order lane', () => {
  it('keeps one write in flight, takes from at send time and projects pending edits', async () => {
    const h = harness();
    h.sync.noteStore(D);
    h.sync.push({ kind: 'move', id: '7tv', to: 0 });
    h.sync.push({ kind: 'swap', a: 'ffz', b: 'bttv' });
    expect(h.calls).toHaveLength(1);
    expect(h.calls[0].args).toEqual({ path: ORDER_PATH, edit: { op: 'move', id: '7tv', to_index: 0, from: D }, origin: 'main' });
    const moved = moveTier(D, '7tv', 0);
    expect(h.sync.getSnapshot().display).toEqual(swapTiers(moved, 'ffz', 'bttv'));
    h.calls[0].resolve(answer('applied', moved, 0));
    await settle();
    expect(h.calls).toHaveLength(2);
    expect(h.calls[1].args.edit).toEqual({ op: 'swap', a: 'ffz', b: 'bttv', from: moved });
    expect(h.sync.getSnapshot().canonical).toEqual({ order: moved, rev: 0 });
  });

  it('a higher rev wins over a late lower one', async () => {
    const h = harness();
    h.sync.noteStore(D);
    h.sync.push({ kind: 'move', id: '7tv', to: 0 });
    const other = moveTier(D, 'streamnook', 0);
    h.event({ order: other, rev: 5, writer: 'popout-1' });
    h.calls[0].resolve(answer('applied', moveTier(D, '7tv', 0), 3));
    await settle();
    expect(h.sync.getSnapshot().canonical).toEqual({ order: other, rev: 5 });
  });

  it('a stale answer is retried once from the new order, then dropped with the spoken line', async () => {
    const h = harness();
    h.sync.noteStore(D);
    h.sync.push({ kind: 'move', id: 'ffz', to: 0 });
    const theirs = moveTier(D, 'streamnook', 0);
    h.calls[0].resolve(answer('stale', theirs, 1));
    await settle();
    expect(h.calls).toHaveLength(2);
    expect(h.calls[1].args.edit).toEqual({ op: 'move', id: 'ffz', to_index: 0, from: theirs });
    const again = moveTier(D, 'chatty', 0);
    h.calls[1].resolve(answer('stale', again, 2));
    await settle();
    expect(h.calls).toHaveLength(2);
    expect(h.sync.getSnapshot().announce).toBe(STALE_LINE);
    expect(h.sync.getSnapshot().display).toEqual(again);
  });

  it('an invoke error drops the edit with the toast and goes on with the queue', async () => {
    const h = harness();
    h.sync.noteStore(D);
    h.sync.push({ kind: 'move', id: 'ffz', to: 0 });
    h.sync.push({ kind: 'reset' });
    h.calls[0].reject('boom');
    await settle();
    expect(h.toasts).toEqual([ORDER_ERROR]);
    expect(h.calls).toHaveLength(2);
    expect(h.calls[1].args.edit).toEqual({ op: 'reset' });
  });

  it('takes the store only while the rev is -1 and nothing is out', async () => {
    const h = harness();
    const custom = moveTier(D, 'ffz', 0);
    h.sync.noteStore(custom);
    expect(h.sync.getSnapshot().canonical).toEqual({ order: custom, rev: -1 });
    h.sync.push({ kind: 'move', id: '7tv', to: 0 });
    h.sync.noteStore(D);
    expect(h.sync.getSnapshot().canonical.order).toEqual(custom);
    h.calls[0].resolve(answer('applied', moveTier(custom, '7tv', 0), 4));
    await settle();
    h.sync.noteStore(D);
    expect(h.sync.getSnapshot().canonical).toEqual({ order: moveTier(custom, '7tv', 0), rev: 4 });
  });

  // Round 2, M2: fails without sentAtRev (the in-flight swap would project
  // onto the already swapped order and show the old order).
  it("our own event before the answer never shows the pre-swap order", async () => {
    const h = harness();
    h.sync.noteStore(D);
    h.event({ order: D, rev: 4 });
    h.sync.push({ kind: 'swap', a: '7tv', b: 'streamnook' });
    const swapped = swapTiers(D, '7tv', 'streamnook');
    h.event({ order: swapped, rev: 5, writer: 'main' });
    h.calls[0].resolve(answer('applied', swapped, 5));
    await settle();
    const after = h.displays.slice(h.displays.indexOf(swapped.join(',')));
    expect(after.length).toBeGreaterThan(0);
    for (const d of after) expect(d).toBe(swapped.join(','));
    expect(h.sync.getSnapshot().display).toEqual(swapped);
  });

  // Round 3, Minor 7: fails when any higher rev stops the projection.
  it("another window's event keeps our in-flight move projected, and the retry goes from it", async () => {
    const h = harness('main');
    h.sync.noteStore(D);
    h.event({ order: D, rev: 4 });
    h.sync.push({ kind: 'move', id: 'ffz', to: 0 });
    const theirs = swapTiers(D, '7tv', 'streamnook');
    const before = h.displays.length;
    h.event({ order: theirs, rev: 5, writer: 'popout-1' });
    expect(h.sync.getSnapshot().display).toEqual(moveTier(theirs, 'ffz', 0));
    h.calls[0].resolve(answer('stale', theirs, 5));
    await settle();
    expect(h.calls[1].args.edit).toEqual({ op: 'move', id: 'ffz', to_index: 0, from: theirs });
    const landed = moveTier(theirs, 'ffz', 0);
    h.event({ order: landed, rev: 6, writer: 'main' });
    for (const d of h.displays.slice(before)) expect(d).toBe(landed.join(','));
    expect(h.sync.getSnapshot().display).toEqual(landed);
  });

  it('every send names this window', () => {
    const h = harness('popout-7');
    h.sync.noteStore(D);
    h.sync.push({ kind: 'reset' });
    h.sync.setShown('ffz', false);
    h.sync.resetHidden();
    expect(h.calls.map((c) => c.args.origin)).toEqual(['popout-7', 'popout-7', 'popout-7']);
  });

  it('getSnapshot is the same object until a change, then a new frozen one', () => {
    const h = harness();
    const first = h.sync.getSnapshot();
    expect(h.sync.getSnapshot()).toBe(first);
    h.sync.noteStore(D);
    const second = h.sync.getSnapshot();
    expect(second).not.toBe(first);
    expect(Object.isFrozen(second)).toBe(true);
    expect(Object.isFrozen(second.display)).toBe(true);
    h.sync.noteStore(D);
    expect(h.sync.getSnapshot()).toBe(second);
  });
});

describe('badgeOrderSync, the hidden lane', () => {
  /** Records the drawn state of one switch, once per change of it. */
  function drawRecorder(h: ReturnType<typeof harness>, id: string) {
    const draws: boolean[] = [];
    const note = () => {
      const on = drawnShown(h.sync.getSnapshot(), h.store.hidden, id);
      if (draws[draws.length - 1] !== on) draws.push(on);
    };
    note();
    h.sync.subscribe(note);
    return { draws, note };
  }

  // Fails with round 2's chain (the second press waits for the first answer)
  // and with "clear when the store agrees" (the first answer flicks it off).
  it('a double press sends add and remove at once and ends on', async () => {
    const h = harness();
    const rec = drawRecorder(h, 'ffz');
    h.sync.setShown('ffz', false);
    h.sync.setShown('ffz', true);
    expect(h.calls.map((c) => c.args)).toEqual([
      { path: HIDDEN_PATH, edit: { op: 'add', item: 'ffz' }, origin: 'main' },
      { path: HIDDEN_PATH, edit: { op: 'remove', value: 'ffz' }, origin: 'main' },
    ]);
    h.calls[0].resolve(['ffz']);
    await settle();
    expect(rec.draws).toEqual([true, false, true]);
    h.calls[1].resolve([]);
    await settle();
    expect(h.hidden[h.hidden.length - 1]).toEqual([]);
    expect(h.sync.getSnapshot().pendingHidden).toEqual({});
    expect(rec.draws).toEqual([true, false, true]);
  });

  // Fails with "clear when the store agrees".
  it("another window's store change never clears our pending switch", async () => {
    const h = harness();
    const rec = drawRecorder(h, 'ffz');
    h.sync.setShown('ffz', false);
    // Another window's writes reach this store through its reread.
    h.store.hidden = ['ffz', 'dankchat'];
    rec.note();
    h.store.hidden = ['dankchat'];
    rec.note();
    expect(rec.draws).toEqual([true, false]);
    expect(h.sync.getSnapshot().pendingHidden.ffz).toEqual({ desired: false, seq: 1 });
    h.calls[0].resolve(['dankchat', 'ffz']);
    await settle();
    expect(h.sync.getSnapshot().pendingHidden).toEqual({});
    expect(h.hidden[h.hidden.length - 1]).toEqual(['dankchat', 'ffz']);
  });

  // Fails when the reset runs outside the lane (the two pendings draw off
  // until their answers, and their late answers roll the store back).
  it.each([
    { name: 'answers in order', order: [0, 1, 2] },
    { name: 'the reset answers first', order: [2, 0, 1] },
  ])('a reset while switch writes are out draws every switch on ($name)', async ({ order }) => {
    const h = harness();
    const ffz = drawRecorder(h, 'ffz');
    const bttv = drawRecorder(h, 'bttv');
    h.sync.setShown('ffz', false);
    h.sync.setShown('bttv', false);
    h.sync.resetHidden();
    const afterReset = { ffz: ffz.draws.length, bttv: bttv.draws.length };
    const lists = [['ffz'], ['ffz', 'bttv'], []];
    for (const i of order) {
      h.calls[i].resolve(lists[i]);
      await settle();
    }
    // Late older answers that contradict the settled reset are re-sent once.
    for (let i = 3; i < h.calls.length; i++) {
      expect(h.calls[i].args.edit).toEqual({ op: 'remove', value: h.calls[i].args.edit.value });
      h.calls[i].resolve([]);
      await settle();
    }
    expect(ffz.draws.slice(afterReset.ffz - 1).every((on) => on)).toBe(true);
    expect(bttv.draws.slice(afterReset.bttv - 1).every((on) => on)).toBe(true);
    expect(h.sync.getSnapshot().pendingHidden).toEqual({});
    expect(h.sync.getSnapshot().resetSeq).toBeNull();
    expect(h.hidden[h.hidden.length - 1]).toEqual([]);
  });

  // Fails without the out-of-order guard: Rust running the add last leaves
  // ffz hidden while the switch draws on.
  it('an older answer that contradicts the settled state re-sends once', async () => {
    const h = harness();
    h.sync.setShown('ffz', false);
    h.sync.setShown('ffz', true);
    h.calls[1].resolve([]);
    await settle();
    h.calls[0].resolve(['ffz']);
    await settle();
    expect(h.calls).toHaveLength(3);
    expect(h.calls[2].args.edit).toEqual({ op: 'remove', value: 'ffz' });
    expect(h.sync.getSnapshot().pendingHidden.ffz).toEqual({ desired: true, seq: 3 });
    h.calls[2].resolve([]);
    await settle();
    expect(h.calls).toHaveLength(3);
    expect(h.sync.getSnapshot().pendingHidden).toEqual({});
    expect(h.hidden[h.hidden.length - 1]).toEqual([]);
  });

  it("an invoke error clears only that id's latest write, with the toast", async () => {
    const h = harness();
    h.sync.setShown('ffz', false);
    h.sync.setShown('ffz', true);
    h.calls[0].reject('boom');
    await settle();
    expect(h.toasts).toEqual([]);
    expect(h.sync.getSnapshot().pendingHidden.ffz).toEqual({ desired: true, seq: 2 });
    h.calls[1].reject('boom');
    await settle();
    expect(h.toasts).toEqual([HIDDEN_ERROR]);
    expect(h.sync.getSnapshot().pendingHidden).toEqual({});
  });
});
