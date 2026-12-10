// @vitest-environment happy-dom
// Run with: npm test
//
// SN-299: a hover-frozen chat list draws its snapshot and no auto-scroll site
// moves it; a thaw joins the newer rows below, glides from where the reader
// is, and draws live only at the bottom. happy-dom has no layout, so the
// scroller is stubbed (20 px a drawn row, 100 px tall) and every scrollTop
// write is recorded in order; rAF, ResizeObserver, CSS.supports, element rects
// and Element.animate are stubbed too. Each frozen case has an identical
// control case that is not frozen.
import { act, Profiler, type ComponentProps } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => null), convertFileSrc: (p: string) => p, Channel: class {} }));
vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async () => () => {}),
  emit: vi.fn(async () => {}),
}));
vi.mock('@tauri-apps/api/window', () => ({ getCurrentWindow: () => ({ label: 'main' }) }));
vi.mock('@tauri-apps/api/webviewWindow', () => ({
  WebviewWindow: class {},
  getCurrentWebviewWindow: () => ({ label: 'main', listen: vi.fn() }),
}));
vi.mock('../utils/platform', async (original) => ({
  ...(await original<typeof import('../utils/platform')>()),
  IS_MOBILE: false,
  IS_MAC: false,
}));
// Moderator line steps come from an external store; they play no part here.
vi.mock('../services/moderation', async (original) => ({
  ...(await original<typeof import('../services/moderation')>()),
  useModSliderSteps: () => null,
}));
// The list's business is which rows it draws, not how a row looks: a counted stand-in.
const renders = vi.hoisted(() => ({ rows: 0 }));
vi.mock('./ChatMessage', async () => {
  const { createElement } = await import('react');
  return {
    default: ({ message }: { message: { id: string } }) => {
      renders.rows += 1;
      return createElement('span', null, message.id);
    },
  };
});

import ChatMessageList from './ChatMessageList';
import { useAppStore } from '../stores/AppStore';
import { holdChatRow } from '../services/moderation';
import type { ChatRenderSettings, Settings } from '../types';

type ListProps = ComponentProps<typeof ChatMessageList>;

const ROW_PX = 20;
const VIEW_PX = 100;

const row = (n: number) => ({
  id: String(n),
  user_id: '42',
  username: 'u',
  display_name: 'U',
  color: '#fff',
  badges: [],
  timestamp: '0',
  content: `row ${n}`,
  provider: 'twitch',
  channel: 'chan',
  tags: { id: String(n) },
  segments: [],
  metadata: {},
});
const rows = (from: number, to: number) =>
  Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => row(from + i)) as unknown as ListProps['messages'];
const ids = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => String(from + i));
const getMessageId = (m: unknown) => (typeof m === 'string' ? null : (m as { id: string }).id);
const noop = () => {};
const NO_IDS = new Set<string>();
const NO_CONTEXTS = new Map();

function props(over: Partial<ListProps> = {}): ListProps {
  return {
    messages: rows(1, 50),
    renderToken: 1,
    isPaused: false,
    onScroll: noop,
    onUsernameClick: noop,
    onReplyClick: noop,
    onEmoteRightClick: noop,
    onUsernameRightClick: noop,
    onBadgeClick: noop,
    highlightedMessageId: null,
    deletedMessageIds: NO_IDS,
    clearedUserContexts: NO_CONTEXTS,
    emotes: null,
    getMessageId,
    hoverPause: true,
    viewKey: 'chan',
    ...over,
  };
}

// ---- layout, frame and observer stubs ---------------------------------------
let writes: number[] = [];
let anchorSupported = true;
const shift = new Map<string, number>();
let stored = new WeakMap<Element, number>();
let frames = new Map<number, FrameRequestCallback>();
let nextFrame = 1;
let observers: Array<{ cb: () => void; on: boolean }> = [];
const savedProps: Record<string, PropertyDescriptor | undefined> = {};
const realRect = Element.prototype.getBoundingClientRect;
const realAnimate = Element.prototype.animate;

const isScroller = (el: Element) => el.hasAttribute('data-scroll-root');
const rowCount = (el: Element) => el.querySelectorAll('.chat-message-row').length;
const rect = (top: number, bottom: number) =>
  ({ top, bottom, left: 0, right: 300, width: 300, height: bottom - top, x: 0, y: top, toJSON: () => ({}) }) as DOMRect;

class FakeObserver {
  entry: { cb: () => void; on: boolean };
  constructor(cb: () => void) {
    this.entry = { cb, on: true };
    observers.push(this.entry);
  }
  observe() {}
  unobserve() {}
  disconnect() {
    this.entry.on = false;
  }
}

function stubLayout() {
  const proto = HTMLElement.prototype;
  for (const name of ['scrollHeight', 'clientHeight', 'scrollTop']) savedProps[name] = Object.getOwnPropertyDescriptor(proto, name);
  Object.defineProperty(proto, 'scrollHeight', {
    configurable: true,
    get(this: HTMLElement) {
      return isScroller(this) ? rowCount(this) * ROW_PX : 0;
    },
  });
  Object.defineProperty(proto, 'clientHeight', {
    configurable: true,
    get(this: HTMLElement) {
      return isScroller(this) ? VIEW_PX : 0;
    },
  });
  Object.defineProperty(proto, 'scrollTop', {
    configurable: true,
    get(this: HTMLElement) {
      return stored.get(this) ?? 0;
    },
    set(this: HTMLElement, v: number) {
      if (isScroller(this)) writes.push(Math.round(v));
      stored.set(this, Math.min(Math.max(0, this.scrollHeight - this.clientHeight), Math.max(0, v)));
    },
  });
  Element.prototype.getBoundingClientRect = function (this: Element) {
    if (!this.isConnected) return rect(0, 0);
    if (isScroller(this)) return rect(0, VIEW_PX);
    if (this.classList.contains('chat-message-row')) {
      const list = this.closest('[data-scroll-root]') as HTMLElement | null;
      const all = list ? Array.from(list.querySelectorAll('.chat-message-row')) : [];
      const top =
        all.indexOf(this) * ROW_PX - (list?.scrollTop ?? 0) + (shift.get(this.getAttribute('data-message-id') ?? '') ?? 0);
      return rect(top, top + ROW_PX);
    }
    return rect(0, 0);
  };
  Element.prototype.animate = (() => ({ cancel() {} })) as unknown as typeof Element.prototype.animate;
}

function restoreLayout() {
  const proto = HTMLElement.prototype;
  for (const name of ['scrollHeight', 'clientHeight', 'scrollTop']) {
    const d = savedProps[name];
    if (d) Object.defineProperty(proto, name, d);
    else delete (proto as unknown as Record<string, unknown>)[name];
  }
  Element.prototype.getBoundingClientRect = realRect;
  Element.prototype.animate = realAnimate;
}

// ---- rendering ----------------------------------------------------------------
let host: HTMLElement;
let root: Root;
let seen: string[][] = [];
let point = 0;

const scroller = () => host.querySelector('[data-scroll-root]') as HTMLElement;
const listRoot = () => scroller().parentElement as HTMLElement;
const drawn = () => Array.from(host.querySelectorAll('.chat-message-row'), (el) => el.getAttribute('data-message-id') ?? '');
const chip = () => host.querySelector('.sn-hover-chip');
const view = (p: ListProps) => (
  <Profiler id="list" onRender={() => seen.push(drawn())}>
    <ChatMessageList {...p} />
  </Profiler>
);
const mount = (p: ListProps) => act(() => root.render(view(p)));
const unmount = () => act(() => root.render(<span />));
const wait = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms);
  });
const frame = () =>
  act(() => {
    vi.advanceTimersByTime(16);
    const due = Array.from(frames.values());
    frames = new Map();
    for (const cb of due) cb(performance.now());
  });
const frameAll = () => {
  for (let i = 0; i < 80 && frames.size > 0; i += 1) frame();
};
const fireObservers = () =>
  act(() => {
    for (const o of observers) if (o.on) o.cb();
  });
/** Mount pins and their timers done, and the writes forgotten. */
const settle = () => {
  wait(300);
  frameAll();
  writes = [];
};
/** A mouse move to a new point over the list: freezes it in hover mode. */
const hover = () =>
  act(() => {
    point += 1;
    listRoot().dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse', screenX: point, screenY: point }));
  });
const wheel = (deltaY: number) =>
  act(() => {
    scroller().dispatchEvent(new WheelEvent('wheel', { bubbles: true, deltaY }));
  });
const setRender = (render: Partial<ChatRenderSettings>) =>
  act(() =>
    useAppStore.setState((s) => ({ settings: { ...s.settings, chat_render: { ...s.settings.chat_render, ...render } } })),
  );

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] });
  vi.spyOn(performance, 'now').mockImplementation(() => Date.now());
  writes = [];
  anchorSupported = true;
  shift.clear();
  stored = new WeakMap();
  frames = new Map();
  observers = [];
  seen = [];
  renders.rows = 0;
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    const id = nextFrame++;
    frames.set(id, cb);
    return id;
  });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => {
    frames.delete(id);
  });
  vi.stubGlobal('ResizeObserver', FakeObserver);
  vi.stubGlobal('CSS', { supports: () => anchorSupported, escape: (s: string) => s });
  stubLayout();
  act(() =>
    useAppStore.setState((s) => ({
      settings: {
        ...s.settings,
        chat_render: { pause_on: 'hover', pause_resume_ms: 750, smooth_scroll_on_resume: true },
        chat_design: { ...s.settings.chat_design, scrollbar_marks: false },
      } as Settings,
    })),
  );
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  restoreLayout();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('the band', () => {
  // Fails if rows fill the band, or the overlay's rows move on click-through.
  it('sits under the scroller, never inside it, only while hover pause is offered and on', () => {
    mount(props());
    expect(listRoot().style.paddingBottom).toBe('26px');
    expect(scroller().style.paddingBottom).toBe('');
    expect((scroller().firstElementChild as HTMLElement).style.paddingBottom).toBe('');
    expect(listRoot().hasAttribute('data-hover-pause-root')).toBe(true);
    mount(props({ hoverPause: false }));
    expect(listRoot().style.paddingBottom).toBe('');
    mount(props({ hoverPauseOff: true }));
    expect(listRoot().style.paddingBottom).toBe('26px');
    expect(listRoot().hasAttribute('data-hover-pause-root')).toBe(false);
    setRender({ pause_on: 'scroll' });
    mount(props());
    expect(listRoot().style.paddingBottom).toBe('');
  });

  // Fails if turning hover pause on hides the newest row, or a re-pin cuts a glide short.
  it('keeps the newest row in view when it comes or goes, unless chat is paused or gliding', () => {
    setRender({ pause_on: 'scroll' });
    mount(props());
    settle();
    setRender({ pause_on: 'hover' });
    expect(writes).toEqual([1000]);

    setRender({ pause_on: 'scroll' });
    mount(props({ isPaused: true }));
    settle();
    setRender({ pause_on: 'hover' });
    expect(writes).toEqual([]);

    const glide: NonNullable<ListProps['scrollToBottomRef']> = { current: null };
    setRender({ pause_on: 'scroll' });
    mount(props({ scrollToBottomRef: glide }));
    settle();
    act(() => {
      scroller().scrollTop = 300;
    });
    act(() => glide.current?.());
    writes = [];
    setRender({ pause_on: 'hover' });
    expect(writes).toEqual([]);
  });
});

describe('while frozen, nothing moves the view', () => {
  // Fails if a delayed pin from a message before the freeze lands on it.
  it('the 50 ms pin of an earlier message stands down', () => {
    for (const frozen of [true, false]) {
      unmount();
      mount(props());
      settle();
      mount(props({ messages: rows(1, 51) }));
      writes = [];
      if (frozen) hover();
      wait(50);
      expect(writes, String(frozen)).toEqual(frozen ? [] : [1020]);
    }
  });

  // Fails if a channel load's third pin lands on a freeze.
  it("the 150 ms pin of a channel's first rows stands down", () => {
    for (const frozen of [true, false]) {
      unmount();
      mount(props({ messages: rows(1, 0) }));
      settle();
      mount(props());
      writes = [];
      if (frozen) hover();
      wait(200);
      if (frozen) expect(writes).toEqual([]);
      else expect(writes).toContain(1000);
    }
  });

  // Fails if an image settling in yanks a frozen view.
  it('the ResizeObserver stands down', () => {
    for (const frozen of [true, false]) {
      unmount();
      mount(props());
      settle();
      if (frozen) hover();
      fireObservers();
      expect(writes, String(frozen)).toEqual(frozen ? [] : [1000]);
    }
  });

  // Fails if a mod press inside a freeze ends with a jump.
  it('the row-press release stands down', () => {
    for (const frozen of [true, false]) {
      unmount();
      mount(props());
      settle();
      if (frozen) hover();
      const pressed = host.querySelector('[data-message-id="45"]') as HTMLElement;
      act(() => holdChatRow(pressed, true));
      act(() => holdChatRow(pressed, false));
      expect(writes, String(frozen)).toEqual(frozen ? [] : [1000]);
    }
  });

  // Fails if a freeze during a Resume glide is carried to the bottom.
  it('the resume glide stands down', () => {
    for (const frozen of [true, false]) {
      unmount();
      const glide: NonNullable<ListProps['scrollToBottomRef']> = { current: null };
      mount(props({ scrollToBottomRef: glide }));
      settle();
      act(() => {
        scroller().scrollTop = 600;
      });
      act(() => glide.current?.());
      writes = [];
      if (frozen) hover();
      frame();
      if (frozen) {
        expect(writes).toEqual([]);
      } else {
        expect(writes).toHaveLength(1);
        expect(writes[0]).toBeGreaterThan(600);
      }
    }
  });

  // Fails if rows leave from above the reader.
  it('draws its snapshot while the store adds and trims rows', () => {
    for (const frozen of [true, false]) {
      unmount();
      mount(props());
      settle();
      if (frozen) hover();
      mount(props({ messages: rows(6, 55) }));
      expect(drawn(), String(frozen)).toEqual(frozen ? ids(1, 50) : ids(6, 55));
    }
  });

  // Fails if every freeze re-renders every row.
  it('renders no row to freeze', () => {
    mount(props());
    settle();
    renders.rows = 0;
    hover();
    expect(chip()).not.toBeNull();
    expect(renders.rows).toBe(0);
  });

  // Fails if a row growing above the view shifts it on macOS.
  it('keeps a frozen view still by its anchor row where the browser does not anchor', () => {
    anchorSupported = false;
    mount(props());
    settle();
    hover();
    shift.set('50', 20);
    fireObservers();
    expect(writes).toEqual([920]);

    unmount();
    shift.clear();
    anchorSupported = true;
    mount(props());
    settle();
    hover();
    shift.set('50', 20);
    fireObservers();
    expect(writes).toEqual([]);
  });

  // Fails if a detached anchor goes on being measured (no drift, or a jump from a zero rect).
  it('picks a new anchor row when the old one leaves the page', () => {
    anchorSupported = false;
    mount(props());
    settle();
    hover();
    (host.querySelector('[data-message-id="50"]') as HTMLElement).remove();
    fireObservers();
    expect(writes).toEqual([]);
    shift.set('49', 20);
    fireObservers();
    expect(writes).toEqual([920]);
  });

  // Fails if "Waiting for messages" hides the first rows until the mouse leaves.
  it('never freezes an empty list', () => {
    mount(props({ messages: rows(1, 0) }));
    settle();
    hover();
    expect(chip()).toBeNull();
    mount(props({ messages: rows(1, 5) }));
    expect(drawn()).toEqual(ids(1, 5));
  });
});

describe('the thaw', () => {
  // Fails if the thaw cuts rows above the view, or never returns to live.
  it('joins the new rows below the held ones, glides, then draws live at the bottom', () => {
    mount(props());
    settle();
    hover();
    mount(props({ messages: rows(6, 55) }));
    wait(800);
    expect(chip()).toBeNull();
    expect(drawn()).toEqual(ids(1, 55));
    expect(frames.size).toBe(1);
    frameAll();
    expect(drawn()).toEqual(ids(6, 55));
  });

  // Fails without joinedRef: the arrival layout effect writes 1100 on the thaw commit, before any frame.
  it('does not snap: the glide starts from the held position once the join is drawn', () => {
    mount(props());
    settle();
    hover();
    mount(props({ messages: rows(6, 55) }));
    expect(writes).toEqual([]);
    wait(800);
    expect(writes).toEqual([]);
    frameAll();
    const landing = writes.indexOf(1100);
    expect(landing).toBeGreaterThan(2);
    const glide = writes.slice(0, landing);
    expect(glide[0]).toBeGreaterThan(900);
    glide.forEach((w, i) => {
      expect(w).toBeLessThanOrEqual(1000);
      if (i > 0) expect(w).toBeGreaterThanOrEqual(glide[i - 1]);
    });
    // After the swap the live rows pin to their bottom, where the view already is.
    expect(writes.slice(landing + 1).every((w) => w === 1000)).toBe(true);
    expect(drawn()).toEqual(ids(6, 55));
  });

  // Fails if Smooth resume off jumps before the join is drawn, or never swaps.
  it('snaps to the bottom of the join when Smooth resume is off, then swaps in that frame', () => {
    setRender({ smooth_scroll_on_resume: false });
    mount(props());
    settle();
    hover();
    mount(props({ messages: rows(6, 55) }));
    wait(800);
    expect(writes.length).toBeGreaterThan(0);
    expect(writes.every((w) => w === 1100)).toBe(true);
    expect(drawn()).toEqual(ids(1, 55));
    frame();
    expect(drawn()).toEqual(ids(6, 55));
  });

  // Fails without the joined gate in the arrival effect: the thaw commit pins, and later pins follow.
  it('no pin moves the joined view while it glides', () => {
    mount(props());
    settle();
    hover();
    mount(props({ messages: rows(6, 55) }));
    wait(800);
    frame();
    writes = [];
    mount(props({ messages: rows(6, 56) }));
    fireObservers();
    wait(150);
    expect(writes).toEqual([]);
  });

  // Fails if a freeze snapshots the join and stops its glide.
  it('refuses a freeze until the join is live again', () => {
    mount(props());
    settle();
    hover();
    mount(props({ messages: rows(6, 55) }));
    wait(800);
    frame();
    hover();
    expect(chip()).toBeNull();
    expect(drawn()).toEqual(ids(1, 55));
    frameAll();
    expect(drawn()).toEqual(ids(6, 55));
    hover();
    expect(chip()).not.toBeNull();
  });

  // Fails if detach goes straight to live and the rows above leave at once.
  it('turning hover pause off mid-freeze joins and glides, never a jump to live', () => {
    mount(props());
    settle();
    hover();
    mount(props({ messages: rows(6, 55) }));
    setRender({ pause_on: 'scroll' });
    expect(drawn()).toEqual(ids(1, 55));
    expect(writes).toEqual([]);
    expect(frames.size).toBe(1);
    frameAll();
    expect(drawn()).toEqual(ids(6, 55));
  });

  it('stays frozen past resumeMs while hovered when pause_hold_while_hovered is enabled, then thaws after leave', () => {
    setRender({ pause_on: 'hover', pause_resume_ms: 750, pause_hold_while_hovered: true });
    mount(props());
    settle();
    hover();
    mount(props({ messages: rows(6, 55) }));
    wait(3000);
    expect(chip()).not.toBeNull();
    expect(drawn()).toEqual(ids(1, 50));

    act(() => {
      listRoot().dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' }));
    });
    wait(700);
    expect(chip()).not.toBeNull();
    expect(drawn()).toEqual(ids(1, 50));

    wait(100);
    expect(chip()).toBeNull();
    expect(drawn()).toEqual(ids(1, 55));
    frameAll();
    expect(drawn()).toEqual(ids(6, 55));
  });
});

describe('the owner', () => {
  // Fails if the freeze swallows the scroll pause, or the owner's count starts at its pause and reads "0 new".
  it("a wheel-up during a freeze takes today's pause and carries the rows it joined below", () => {
    const onPauseIntent = vi.fn();
    mount(props({ onPauseIntent }));
    settle();
    hover();
    mount(props({ onPauseIntent, messages: rows(6, 55) }));
    wheel(-10);
    expect(onPauseIntent).toHaveBeenCalledTimes(1);
    expect(onPauseIntent).toHaveBeenCalledWith({ unseen: 5 });
    expect(chip()).toBeNull();
    expect(drawn()).toEqual(ids(1, 55));
    mount(props({ onPauseIntent, messages: rows(6, 55), isPaused: true }));
    wheel(10);
    mount(props({ onPauseIntent, messages: rows(6, 55), isPaused: false }));
    frameAll();
    expect(drawn()).toEqual(ids(6, 55));

    const live = vi.fn();
    unmount();
    mount(props({ onPauseIntent: live }));
    settle();
    wheel(-10);
    expect(live).toHaveBeenCalledTimes(1);
    expect(live.mock.calls[0][0]).toBeUndefined();
  });

  // Fails if a reply jump to a row newer than the snapshot finds nothing.
  it('an owner pause during a freeze draws the newer rows before the jump looks', () => {
    mount(props());
    settle();
    hover();
    mount(props({ messages: rows(1, 55) }));
    let found = false;
    act(() => {
      root.render(view(props({ messages: rows(1, 55), isPaused: true })));
      requestAnimationFrame(() => {
        found = !!host.querySelector('[data-message-id="55"]');
      });
    });
    frame();
    expect(found).toBe(true);
    expect(chip()).toBeNull();
  });

  // Fails if the owner's jump finds nothing for a row the reader can see.
  it('answers that a row the store trimmed is still drawn, until the view is live again', () => {
    const drawnRef: NonNullable<ListProps['drawnRef']> = { current: null };
    mount(props({ drawnRef }));
    settle();
    hover();
    mount(props({ drawnRef, messages: rows(2, 51) }));
    expect(drawnRef.current?.('1')).toBe(true);
    let found = false;
    act(() => {
      root.render(view(props({ drawnRef, messages: rows(2, 51), isPaused: true })));
      requestAnimationFrame(() => {
        found = !!host.querySelector('[data-message-id="1"]');
      });
    });
    frame();
    expect(found).toBe(true);
    mount(props({ drawnRef, messages: rows(2, 51), isPaused: false }));
    frameAll();
    expect(drawnRef.current?.('1')).toBe(false);
  });
});

describe('another view', () => {
  // Fails if the old channel's rows show under the new header for a commit.
  it('a channel switch draws the new rows at once and ends the freeze', () => {
    mount(props());
    settle();
    hover();
    seen = [];
    mount(props({ viewKey: 'other', messages: rows(100, 120) }));
    expect(drawn()).toEqual(ids(100, 120));
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.every((d) => d[0] === '100')).toBe(true);
    expect(chip()).toBeNull();
    wait(2000);
    expect(frames.size).toBe(0);
    hover();
    expect(chip()).not.toBeNull();
  });

  // Fails if a filtered or seeked view keeps a snapshot of rows it does not hold.
  it('a filter change or a seek is a new view too', () => {
    mount(props({ viewKey: 'chan||' }));
    settle();
    hover();
    mount(props({ viewKey: 'chan|f1|', messages: rows(6, 55) }));
    expect(drawn()).toEqual(ids(6, 55));
    hover();
    mount(props({ viewKey: 'chan|f1||replay:1:2', messages: rows(10, 59) }));
    expect(drawn()).toEqual(ids(10, 59));
  });

  // Fails if a view held before a switch comes back with its old snapshot.
  it('coming back to an earlier view draws its live rows, not the old snapshot', () => {
    mount(props());
    settle();
    hover();
    mount(props({ viewKey: 'other', messages: rows(100, 120) }));
    mount(props({ viewKey: 'chan', messages: rows(6, 55) }));
    expect(drawn()).toEqual(ids(6, 55));
  });

  // Fails if a timer outlives the list.
  it('stops the timer on unmount', () => {
    mount(props());
    settle();
    const before = vi.getTimerCount();
    hover();
    expect(vi.getTimerCount()).toBe(before + 1);
    unmount();
    expect(vi.getTimerCount()).toBe(before);
  });
});
