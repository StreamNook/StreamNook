// @vitest-environment node
//
// The Badge order list's gesture rules (DESIGN-C 4.3): every row of the
// table, the no-op rows returning the same state object, and the Escape path
// of a pointer drag (cancel, then a late dragOrder and the trailing dragEnd).
import { describe, expect, it } from 'vitest';
import { announceText, initialReorderState, reorderReduce, type ReorderState } from './reorderState';
import { t } from '../../i18n';

const ORDER = ['platform', '7tv', 'ffz', 'streamnook'] as const;
const LABELS: Record<string, string> = { platform: 'Platform badges', '7tv': '7TV', ffz: 'FFZ', streamnook: 'StreamNook' };
const label = (id: string) => LABELS[id];
const idle = (): ReorderState => initialReorderState([...ORDER]);
const run = (state: ReorderState, ...actions: Parameters<typeof reorderReduce>[1][]) => {
  let s = state;
  let last = reorderReduce(s, { type: 'sync', order: s.order });
  for (const a of actions) {
    last = reorderReduce(s, a);
    s = last.state;
  }
  return last;
};

describe('reorderReduce', () => {
  it('sync replaces the order while idle or selected, and is ignored while picked or dragging', () => {
    const next = ['7tv', 'platform', 'ffz', 'streamnook'];
    expect(reorderReduce(idle(), { type: 'sync', order: next }).state.order).toEqual(next);
    const selected = run(idle(), { type: 'tapGrip', id: 'ffz' }).state;
    expect(reorderReduce(selected, { type: 'sync', order: next }).state).toEqual({ order: next, mode: selected.mode });
    const picked = run(idle(), { type: 'pick', id: 'ffz' }).state;
    expect(reorderReduce(picked, { type: 'sync', order: next }).state).toBe(picked);
    const dragging = run(idle(), { type: 'dragStart', id: 'ffz' }).state;
    expect(reorderReduce(dragging, { type: 'sync', order: next }).state).toBe(dragging);
    const s = idle();
    expect(reorderReduce(s, { type: 'sync', order: [...ORDER] }).state).toBe(s);
  });

  it('pick, step, edge and drop move one row and write one move', () => {
    const picked = run(idle(), { type: 'pick', id: 'ffz' });
    expect(picked.state.mode).toEqual({ kind: 'picked', id: 'ffz', snapshot: [...ORDER] });
    expect(picked.announce).toEqual({ kind: 'picked', id: 'ffz', position: 3 });
    const up = reorderReduce(picked.state, { type: 'step', delta: -1 });
    expect(up.state.order).toEqual(['platform', 'ffz', '7tv', 'streamnook']);
    expect(up.announce).toEqual({ kind: 'moved', id: 'ffz', position: 2 });
    expect(up.intent).toBeNull();
    const end = reorderReduce(up.state, { type: 'edge', to: 'end' });
    expect(end.state.order).toEqual(['platform', '7tv', 'streamnook', 'ffz']);
    const start = reorderReduce(end.state, { type: 'edge', to: 'start' });
    expect(start.state.order).toEqual(['ffz', 'platform', '7tv', 'streamnook']);
    const dropped = reorderReduce(start.state, { type: 'drop' });
    expect(dropped.state.mode).toEqual({ kind: 'idle' });
    expect(dropped.intent).toEqual({ kind: 'move', id: 'ffz', to: 0 });
    expect(dropped.announce).toEqual({ kind: 'dropped', id: 'ffz', position: 1 });
  });

  it('a step past either end changes nothing', () => {
    const picked = run(idle(), { type: 'pick', id: 'platform' }).state;
    expect(reorderReduce(picked, { type: 'step', delta: -1 }).state).toBe(picked);
    const last = run(idle(), { type: 'pick', id: 'streamnook' }).state;
    expect(reorderReduce(last, { type: 'step', delta: 1 }).state).toBe(last);
    expect(reorderReduce(last, { type: 'edge', to: 'end' }).state).toBe(last);
  });

  it('a drop at the index it was picked from writes nothing', () => {
    const r = run(idle(), { type: 'pick', id: 'ffz' }, { type: 'step', delta: 1 }, { type: 'step', delta: -1 }, { type: 'drop' });
    expect(r.intent).toBeNull();
    expect(r.state.order).toEqual([...ORDER]);
    expect(r.state.mode).toEqual({ kind: 'idle' });
  });

  it('cancel restores a pick or a drag, and clears a selection', () => {
    const pick = run(idle(), { type: 'pick', id: 'ffz' }, { type: 'edge', to: 'start' }, { type: 'cancel' });
    expect(pick.state.order).toEqual([...ORDER]);
    expect(pick.state.mode).toEqual({ kind: 'idle' });
    expect(pick.intent).toBeNull();
    expect(pick.announce).toEqual({ kind: 'restored', id: 'ffz', position: 3 });
    const drag = run(idle(), { type: 'dragStart', id: 'ffz' }, { type: 'dragOrder', order: ['ffz', 'platform', '7tv', 'streamnook'] }, { type: 'cancel' });
    expect(drag.state.order).toEqual([...ORDER]);
    expect(drag.intent).toBeNull();
    const sel = run(idle(), { type: 'tapGrip', id: 'ffz' }, { type: 'cancel' });
    expect(sel.state.mode).toEqual({ kind: 'idle' });
    expect(sel.announce).toEqual({ kind: 'swapCanceled' });
    const s = idle();
    expect(reorderReduce(s, { type: 'cancel' }).state).toBe(s);
  });

  it('dragStart from any mode drags and clears a selection; dragEnd writes one move unless unchanged', () => {
    const fromSelected = run(idle(), { type: 'tapGrip', id: '7tv' }, { type: 'dragStart', id: 'ffz' });
    expect(fromSelected.state.mode).toEqual({ kind: 'dragging', id: 'ffz', snapshot: [...ORDER] });
    const moved = run(idle(), { type: 'dragStart', id: 'ffz' }, { type: 'dragOrder', order: ['ffz', 'platform', '7tv', 'streamnook'] }, { type: 'dragEnd' });
    expect(moved.intent).toEqual({ kind: 'move', id: 'ffz', to: 0 });
    expect(moved.state.mode).toEqual({ kind: 'idle' });
    const still = run(idle(), { type: 'dragStart', id: 'ffz' }, { type: 'dragEnd' });
    expect(still.intent).toBeNull();
  });

  // Fails without the idle dragEnd row (round 2, M1): Escape's trailing
  // dragEnd would write the dragged order.
  it('dragStart, dragOrder, cancel, then dragEnd ends on the snapshot and writes nothing', () => {
    const r = run(
      idle(),
      { type: 'dragStart', id: 'ffz' },
      { type: 'dragOrder', order: ['ffz', 'platform', '7tv', 'streamnook'] },
      { type: 'cancel' },
      { type: 'dragEnd' },
    );
    expect(r.state.order).toEqual([...ORDER]);
    expect(r.intent).toBeNull();
  });

  // Fails when dragOrder is handled in any mode (round 3, Minor 2).
  it('dragOrder outside a drag returns the same state object and no intent', () => {
    const order = ['ffz', 'platform', '7tv', 'streamnook'];
    const s = idle();
    expect(reorderReduce(s, { type: 'dragOrder', order })).toEqual({ state: s, intent: null, announce: null });
    expect(reorderReduce(s, { type: 'dragOrder', order }).state).toBe(s);
    const picked = run(idle(), { type: 'pick', id: 'ffz' }).state;
    expect(reorderReduce(picked, { type: 'dragOrder', order }).state).toBe(picked);
    const selected = run(idle(), { type: 'tapGrip', id: 'ffz' }).state;
    expect(reorderReduce(selected, { type: 'dragOrder', order }).state).toBe(selected);
    const r = run(
      idle(),
      { type: 'dragStart', id: 'ffz' },
      { type: 'dragOrder', order },
      { type: 'cancel' },
      { type: 'dragOrder', order },
      { type: 'dragEnd' },
    );
    expect(r.state.order).toEqual([...ORDER]);
    expect(r.intent).toBeNull();
  });

  it('select and swap: a grip selects, the same grip cancels, another grip or row swaps', () => {
    const sel = run(idle(), { type: 'tapGrip', id: '7tv' });
    expect(sel.state.mode).toEqual({ kind: 'selected', id: '7tv' });
    expect(sel.announce).toEqual({ kind: 'selected', id: '7tv' });
    const again = reorderReduce(sel.state, { type: 'tapGrip', id: '7tv' });
    expect(again.state.mode).toEqual({ kind: 'idle' });
    expect(again.announce).toEqual({ kind: 'swapCanceled' });
    const byGrip = reorderReduce(sel.state, { type: 'tapGrip', id: 'streamnook' });
    expect(byGrip.state.order).toEqual(['platform', 'streamnook', 'ffz', '7tv']);
    expect(byGrip.intent).toEqual({ kind: 'swap', a: '7tv', b: 'streamnook' });
    expect(byGrip.announce).toEqual({ kind: 'swapped', id: '7tv', other: 'streamnook', position: 4 });
    const byRow = reorderReduce(sel.state, { type: 'tapRow', id: 'platform' });
    expect(byRow.intent).toEqual({ kind: 'swap', a: '7tv', b: 'platform' });
    const s = idle();
    expect(reorderReduce(s, { type: 'tapRow', id: 'ffz' }).state).toBe(s);
    expect(reorderReduce(sel.state, { type: 'tapRow', id: '7tv' }).state).toBe(sel.state);
  });

  it('a pick is taken from idle or selected only', () => {
    const fromSel = run(idle(), { type: 'tapGrip', id: '7tv' }, { type: 'pick', id: 'ffz' });
    expect(fromSel.state.mode.kind).toBe('picked');
    const dragging = run(idle(), { type: 'dragStart', id: 'ffz' }).state;
    expect(reorderReduce(dragging, { type: 'pick', id: '7tv' }).state).toBe(dragging);
    const picked = run(idle(), { type: 'pick', id: 'ffz' }).state;
    expect(reorderReduce(picked, { type: 'pick', id: '7tv' }).state).toBe(picked);
    expect(reorderReduce(picked, { type: 'tapGrip', id: '7tv' }).state).toBe(picked);
  });
});

describe('announceText', () => {
  it('says each line exactly as DESIGN-C 3.6 spells it', () => {
    expect(announceText({ kind: 'picked', id: 'ffz', position: 3 }, label, 15, t)).toBe('FFZ picked up, position 3 of 15.');
    expect(announceText({ kind: 'moved', id: 'ffz', position: 2 }, label, 15, t)).toBe('FFZ moved to position 2 of 15.');
    expect(announceText({ kind: 'dropped', id: 'ffz', position: 2 }, label, 15, t)).toBe('FFZ dropped at position 2 of 15.');
    expect(announceText({ kind: 'restored', id: 'ffz', position: 3 }, label, 15, t)).toBe(
      'Move canceled. FFZ is back at position 3 of 15.',
    );
    expect(announceText({ kind: 'selected', id: '7tv' }, label, 15, t)).toBe('7TV selected. Choose another row to swap with.');
    expect(announceText({ kind: 'swapped', id: '7tv', other: 'ffz', position: 3 }, label, 15, t)).toBe(
      '7TV and FFZ swapped. 7TV is at position 3 of 15.',
    );
    expect(announceText({ kind: 'swapCanceled' }, label, 15, t)).toBe('Swap canceled.');
  });
});
