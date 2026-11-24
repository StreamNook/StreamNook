// @vitest-environment happy-dom
//
// The Badge order list's events (DESIGN-C 3.6 and 8C): selection, the keyboard
// model, Escape in every mode, the per-row drag controls, outside presses, the
// phones' Back and StrictMode. framer-motion's Reorder is replaced by plain
// divs that hand the test each item's drag props, because happy-dom has no
// layout for a real drag; the list's own wiring is what these tests prove.
import { act, StrictMode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

interface FakeControls {
  start: ReturnType<typeof vi.fn>;
  stop: ReturnType<typeof vi.fn>;
  cancel: ReturnType<typeof vi.fn>;
  subscribe: () => () => void;
}

const h = vi.hoisted(() => ({
  items: new Map<string, { onDragStart?: () => void; onDragEnd?: () => void; dragControls?: unknown; dragListener?: unknown }>(),
  group: { onReorder: null as null | ((next: string[]) => void) },
}));

vi.mock('framer-motion', async () => {
  const React = await import('react');
  const makeControls = (): FakeControls => ({ start: vi.fn(), stop: vi.fn(), cancel: vi.fn(), subscribe: () => () => {} });
  function Group(props: Record<string, unknown>) {
    const onReorder = props.onReorder as (next: string[]) => void;
    React.useEffect(() => {
      h.group.onReorder = onReorder;
    });
    return React.createElement(
      'div',
      { role: props.role as string, 'aria-label': props['aria-label'] as string, className: props.className as string },
      props.children as React.ReactNode,
    );
  }
  const Item = React.forwardRef<HTMLDivElement, Record<string, unknown>>(function Item(props, ref) {
    const value = props.value as string;
    const { onDragStart, onDragEnd, dragControls, dragListener } = props;
    React.useEffect(() => {
      h.items.set(value, {
        onDragStart: onDragStart as () => void,
        onDragEnd: onDragEnd as () => void,
        dragControls,
        dragListener,
      });
    });
    return React.createElement(
      'div',
      { ref, role: props.role as string, className: props.className as string, 'data-reorder-row': value },
      props.children as React.ReactNode,
    );
  });
  return {
    Reorder: { Group, Item },
    useDragControls: () => React.useState(makeControls)[0],
  };
});

vi.mock('../../utils/platform', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  IS_MOBILE: false,
  IS_ANDROID: false,
  IS_MAC: false,
  IS_LINUX: false,
}));

import { ReorderList } from './ReorderList';
import { runBackClaim } from '../../utils/backClaim';
import { disarmPostDragClickGuard } from './postDragClickGuard';

const IDS = ['platform', '7tv', 'ffz', 'streamnook'];
const LABELS: Record<string, string> = { platform: 'Platform badges', '7tv': '7TV', ffz: 'FFZ', streamnook: 'StreamNook' };

let host: HTMLElement;
let root: Root;

beforeEach(() => {
  h.items.clear();
  h.group.onReorder = null;
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  disarmPostDragClickGuard();
});

function mount(strict = false) {
  const onIntent = vi.fn();
  const onLiveOrder = vi.fn();
  const onSwitch = vi.fn();
  const ui = (
    <div>
      <ReorderList
        order={IDS}
        labelOf={(id) => LABELS[id]}
        ariaLabel="Badge order"
        instant={false}
        renderMark={() => null}
        renderTrailing={(id) => (
          <button type="button" data-switch={id} onClick={() => onSwitch(id)}>
            switch
          </button>
        )}
        dimmed={() => false}
        onIntent={onIntent}
        onLiveOrder={onLiveOrder}
      />
      <button type="button" data-outside="">
        outside
      </button>
    </div>
  );
  act(() => root.render(strict ? <StrictMode>{ui}</StrictMode> : ui));
  return { onIntent, onLiveOrder, onSwitch };
}

const rows = () => Array.from(host.querySelectorAll('[data-reorder-row]')).map((el) => el.getAttribute('data-reorder-row'));
const grip = (id: string): HTMLButtonElement => {
  const el = host.querySelector<HTMLButtonElement>(`[data-reorder-row="${id}"] button[aria-describedby]`);
  if (!el) throw new Error(`no grip for ${id}`);
  return el;
};
const live = () => host.querySelector('[aria-live="polite"]')?.textContent ?? '';
const key = (el: Element, type: 'keydown' | 'keyup', k: string): KeyboardEvent => {
  const e = new KeyboardEvent(type, { key: k, bubbles: true, cancelable: true });
  act(() => {
    el.dispatchEvent(e);
  });
  return e;
};
const click = (el: Element, detail = 1) =>
  act(() => {
    el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail }));
  });
const press = (el: Element) =>
  act(() => {
    el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0, pointerId: 1 }));
  });
const release = () =>
  act(() => {
    window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1 }));
  });
const nextTask = () =>
  act(async () => {
    await new Promise((r) => setTimeout(r, 0));
  });
const controlsOf = (id: string) => h.items.get(id)?.dragControls as FakeControls;
const dragStart = (id: string) =>
  act(() => {
    h.items.get(id)?.onDragStart?.();
  });
const dragEnd = (id: string) =>
  act(() => {
    h.items.get(id)?.onDragEnd?.();
  });
/** A dialog's own Escape handler: a bubble-phase window listener. */
const bubbleKeys = () => {
  const seen = vi.fn();
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') seen();
  };
  window.addEventListener('keydown', onKey);
  return { seen, stop: () => window.removeEventListener('keydown', onKey) };
};

describe('ReorderList', () => {
  it('a grip click selects its row and a second click cancels', () => {
    mount();
    click(grip('7tv'));
    expect(live()).toBe('7TV selected. Choose another row to swap with.');
    expect(grip('ffz').getAttribute('aria-label')).toBe('Swap with 7TV');
    click(grip('7tv'));
    expect(live()).toBe('Swap canceled.');
    expect(grip('ffz').getAttribute('aria-label')).toBe('Move FFZ, position 3 of 4');
  });

  it('a click on another grip swaps the two and keeps focus on the first-selected row', () => {
    const { onIntent } = mount();
    click(grip('7tv'));
    click(grip('streamnook'));
    expect(onIntent).toHaveBeenCalledTimes(1);
    expect(onIntent).toHaveBeenCalledWith({ kind: 'swap', a: '7tv', b: 'streamnook' });
    expect(rows()).toEqual(['platform', 'streamnook', 'ffz', '7tv']);
    expect(live()).toBe('7TV and StreamNook swapped. 7TV is at position 4 of 4.');
    expect(document.activeElement).toBe(grip('7tv'));
  });

  // Fails when a <button> turns Space into a click (the row would also be selected).
  it('Space picks up without selecting; its keyup default is prevented; a detail-0 click right after is ignored', () => {
    mount();
    grip('ffz').focus();
    key(grip('ffz'), 'keydown', ' ');
    expect(live()).toBe('FFZ picked up, position 3 of 4.');
    const up = key(grip('ffz'), 'keyup', ' ');
    expect(up.defaultPrevented).toBe(true);
    click(grip('ffz'), 0);
    expect(live()).toBe('FFZ picked up, position 3 of 4.');
    expect(grip('7tv').getAttribute('aria-label')).toBe('Move 7TV, position 2 of 4');
    const enter = key(grip('ffz'), 'keydown', 'Enter');
    expect(enter.defaultPrevented).toBe(true);
    expect(live()).toBe('FFZ dropped at position 3 of 4.');
  });

  // Round 2, M8: fails when every detail-0 click is ignored.
  it('a screen-reader click (detail 0) with no key before it selects, and so does one a task after a key', async () => {
    mount();
    click(grip('ffz'), 0);
    expect(live()).toBe('FFZ selected. Choose another row to swap with.');
    click(grip('ffz'));
    grip('ffz').focus();
    key(grip('ffz'), 'keydown', ' ');
    key(grip('ffz'), 'keydown', 'Escape');
    expect(live()).toBe('Move canceled. FFZ is back at position 3 of 4.');
    await nextTask();
    click(grip('ffz'), 0);
    expect(live()).toBe('FFZ selected. Choose another row to swap with.');
  });

  // Round 2, M1: fails without the listener during a drag (the dialog closes)
  // or with cancel() (the row stays where it was dragged).
  it('Escape mid-drag restores the order, stops the drag with stop() and never reaches the dialog', () => {
    const { onIntent } = mount();
    const keys = bubbleKeys();
    press(grip('ffz'));
    dragStart('ffz');
    act(() => h.group.onReorder?.(['ffz', 'platform', '7tv', 'streamnook']));
    expect(rows()).toEqual(['ffz', 'platform', '7tv', 'streamnook']);
    key(document.body, 'keydown', 'Escape');
    expect(keys.seen).not.toHaveBeenCalled();
    expect(rows()).toEqual(IDS);
    expect(controlsOf('ffz').stop).toHaveBeenCalledTimes(1);
    expect(controlsOf('ffz').cancel).not.toHaveBeenCalled();
    dragEnd('ffz');
    release();
    expect(onIntent).not.toHaveBeenCalled();
    expect(rows()).toEqual(IDS);
    keys.stop();
  });

  // Round 3, M2: fails with one list-wide controls object.
  it('Escape stops only the pressed row', async () => {
    mount();
    expect(controlsOf('7tv')).not.toBe(controlsOf('ffz'));
    press(grip('ffz'));
    dragStart('ffz');
    key(document.body, 'keydown', 'Escape');
    expect(controlsOf('ffz').stop).toHaveBeenCalledTimes(1);
    expect(controlsOf('7tv').stop).not.toHaveBeenCalled();
    release();
    await nextTask();
    press(grip('7tv'));
    key(document.body, 'keydown', 'Escape');
    expect(controlsOf('7tv').stop).toHaveBeenCalledTimes(1);
    expect(controlsOf('ffz').stop).toHaveBeenCalledTimes(1);
    release();
  });

  // Round 3, Minor 3: fails when the listener attaches only once dragging.
  it('Escape before the 4 px threshold stays in the list and writes nothing', () => {
    const { onIntent } = mount();
    const keys = bubbleKeys();
    press(grip('ffz'));
    expect(controlsOf('ffz').start).toHaveBeenCalledTimes(1);
    expect(controlsOf('ffz').start.mock.calls[0][1]).toEqual({ distanceThreshold: 4 });
    key(document.body, 'keydown', 'Escape');
    expect(keys.seen).not.toHaveBeenCalled();
    expect(rows()).toEqual(IDS);
    expect(onIntent).not.toHaveBeenCalled();
    release();
    keys.stop();
  });

  it('every row drags only from its grip', () => {
    mount();
    for (const id of IDS) expect(h.items.get(id)?.dragListener).toBe(false);
  });

  // Round 2, Minor 9: fails when the outside press is armed only for a selection.
  it('a press outside the list puts a keyboard pick back and writes nothing', async () => {
    const { onIntent } = mount();
    grip('ffz').focus();
    key(grip('ffz'), 'keydown', ' ');
    key(grip('ffz'), 'keydown', 'ArrowUp');
    expect(rows()).toEqual(['platform', 'ffz', '7tv', 'streamnook']);
    const outside = host.querySelector('[data-outside]');
    if (!outside) throw new Error('no outside button');
    press(outside);
    await nextTask();
    expect(rows()).toEqual(IDS);
    expect(onIntent).not.toHaveBeenCalled();
  });

  it('a press outside the list cancels a selection', async () => {
    mount();
    click(grip('7tv'));
    const outside = host.querySelector('[data-outside]');
    if (!outside) throw new Error('no outside button');
    press(outside);
    await nextTask();
    expect(live()).toBe('Swap canceled.');
  });

  // Fails when rows are keyed by index or focus is not put back after a move.
  it('arrow moves keep focus on the moved grip, and a drop writes one move', () => {
    const { onIntent } = mount();
    grip('ffz').focus();
    key(grip('ffz'), 'keydown', ' ');
    key(grip('ffz'), 'keydown', 'ArrowDown');
    expect(rows()).toEqual(['platform', '7tv', 'streamnook', 'ffz']);
    expect(document.activeElement).toBe(grip('ffz'));
    expect(live()).toBe('FFZ moved to position 4 of 4.');
    key(grip('ffz'), 'keydown', 'Home');
    expect(rows()).toEqual(['ffz', 'platform', '7tv', 'streamnook']);
    key(grip('ffz'), 'keydown', 'End');
    key(grip('ffz'), 'keydown', ' ');
    expect(onIntent).toHaveBeenCalledTimes(1);
    expect(onIntent).toHaveBeenCalledWith({ kind: 'move', id: 'ffz', to: 3 });
    expect(live()).toBe('FFZ dropped at position 4 of 4.');
  });

  it('Escape restores a pick, focuses the restored grip and never reaches the dialog', () => {
    const { onIntent } = mount();
    const keys = bubbleKeys();
    grip('ffz').focus();
    key(grip('ffz'), 'keydown', ' ');
    key(grip('ffz'), 'keydown', 'ArrowUp');
    key(grip('ffz'), 'keydown', 'Escape');
    expect(rows()).toEqual(IDS);
    expect(document.activeElement).toBe(grip('ffz'));
    expect(keys.seen).not.toHaveBeenCalled();
    expect(onIntent).not.toHaveBeenCalled();
    keys.stop();
  });

  it('a row switch toggles and never swaps', () => {
    const { onIntent, onSwitch } = mount();
    click(grip('7tv'));
    const sw = host.querySelector('[data-switch="ffz"]');
    if (!sw) throw new Error('no switch');
    click(sw);
    expect(onSwitch).toHaveBeenCalledWith('ffz');
    expect(onIntent).not.toHaveBeenCalled();
    expect(grip('ffz').getAttribute('aria-label')).toBe('Swap with 7TV');
  });

  it("the phones' Back puts a selection away first", () => {
    mount();
    click(grip('7tv'));
    let taken = false;
    act(() => {
      taken = runBackClaim();
    });
    expect(taken).toBe(true);
    expect(live()).toBe('Swap canceled.');
    expect(runBackClaim()).toBe(false);
  });

  // Round 3, Minor 4: fails when the reducer runs inside a state updater
  // (StrictMode runs updaters twice and the write would go out twice).
  it('under StrictMode a keyboard drop and a swap each write exactly once', () => {
    const { onIntent } = mount(true);
    grip('ffz').focus();
    key(grip('ffz'), 'keydown', ' ');
    key(grip('ffz'), 'keydown', 'ArrowDown');
    key(grip('ffz'), 'keydown', ' ');
    expect(onIntent).toHaveBeenCalledTimes(1);
    expect(onIntent).toHaveBeenLastCalledWith({ kind: 'move', id: 'ffz', to: 3 });
    expect(live()).toBe('FFZ dropped at position 4 of 4.');
    expect(rows()).toEqual(['platform', '7tv', 'streamnook', 'ffz']);
    click(grip('platform'));
    click(grip('7tv'));
    expect(onIntent).toHaveBeenCalledTimes(2);
    expect(onIntent).toHaveBeenLastCalledWith({ kind: 'swap', a: 'platform', b: '7tv' });
    expect(live()).toBe('Platform badges and 7TV swapped. Platform badges is at position 2 of 4.');
  });
});
