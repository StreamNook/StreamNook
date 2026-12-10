// @vitest-environment happy-dom
// Run with: npm test
//
// Hover pause's input (SN-299): what the list's root, the window and the
// document tell the controller, and nothing at all while hover pause is off.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => null) }));
vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async () => () => {}),
  emit: vi.fn(async () => {}),
}));
vi.mock('../utils/platform', () => ({
  IS_MOBILE: false,
  IS_ANDROID: false,
  IS_MAC: false,
  IS_LINUX: false,
  IS_WEBKITGTK: false,
  IS_MAIN_WINDOW: true,
  isMainWindow: () => true,
}));

import { useHoverPauseInput } from './useHoverPause';
import { CHAT_HOLD_EVENT, chatHold, createHoverPause, HOVER_PAUSE_ROOT_ATTR, type HoverPauseController } from '../utils/hoverPause';
import { PICKER_EVENT } from '../services/moderation';
import { THAW_BACKSTOP_MS } from '../components/chat/chatHold';
import { useAppStore } from '../stores/AppStore';
import { useBadgeSpotlightStore } from '../stores/badgeSpotlightStore';
import { useEmoteCardStore } from '../stores/emoteCardStore';
import { useContextMenuStore } from '../stores/contextMenuStore';

/** A controller that records every call as "method:arg:arg". */
function recorder() {
  const calls: string[] = [];
  const say =
    (name: string) =>
    (...args: unknown[]) => {
      calls.push([name, ...args.map((a) => (a instanceof Element ? `<${a.id}>` : String(a)))].join(':'));
    };
  const c = {
    configure: say('configure'),
    connect: () => () => {},
    move: say('move'),
    leave: say('leave'),
    reenter: say('reenter'),
    activity: say('activity'),
    blur: say('blur'),
    hold: say('hold'),
    release: say('release'),
    scrollTook: say('scrollTook'),
    ownerPaused: say('ownerPaused'),
    resumeClick: say('resumeClick'),
    inputGone: say('inputGone'),
    detach: say('detach'),
    isFrozen: () => false,
    subscribe: () => () => {},
    getSnapshot: () => null,
    getServerSnapshot: () => null,
  } as unknown as HoverPauseController;
  return { c, calls };
}

function Host(props: {
  controller: HoverPauseController;
  root: HTMLElement | null;
  active: boolean;
  scrolledUp: { current: boolean };
}) {
  useHoverPauseInput(props.controller, props.root, props.active, props.scrolledUp);
  return null;
}

const OURS = [
  'pointermove',
  'pointerenter',
  'pointerleave',
  'wheel',
  'pointerdown',
  'pointerup',
  'pointercancel',
  PICKER_EVENT,
  CHAT_HOLD_EVENT,
  'selectionchange',
  'blur',
  'visibilitychange',
];

let mountAt: HTMLElement;
let react: Root;
let list: HTMLElement;
let child: HTMLElement;
const scrolledUp = { current: false };

beforeEach(() => {
  mountAt = document.createElement('div');
  document.body.appendChild(mountAt);
  react = createRoot(mountAt);
  list = document.createElement('div');
  list.id = 'list';
  child = document.createElement('span');
  child.id = 'row1';
  child.textContent = 'a chat row';
  list.appendChild(child);
  document.body.appendChild(list);
  scrolledUp.current = false;
});

afterEach(() => {
  act(() => react.unmount());
  list.remove();
  mountAt.remove();
  document.getSelection()?.removeAllRanges();
  useBadgeSpotlightStore.setState({ badge: null, fromBadges: false });
  useAppStore.setState({ emoteSpotlight: null });
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const render = (c: HoverPauseController, active = true) =>
  act(() => react.render(<Host controller={c} root={list} active={active} scrolledUp={scrolledUp} />));
const unmountHost = () => act(() => react.render(<span />));
const pointer = (type: string, init: PointerEventInit = {}) =>
  new PointerEvent(type, { bubbles: true, pointerType: 'mouse', ...init });
const fire = (target: EventTarget, event: Event) =>
  act(() => {
    target.dispatchEvent(event);
  });

describe('while hover pause is off', () => {
  // Fails if every chat listens for everyone.
  it('attaches nothing and marks nothing', () => {
    const spies = [list, window, document].map((t) => vi.spyOn(t, 'addEventListener'));
    const { c } = recorder();
    render(c, false);
    const types = spies.flatMap((s) => s.mock.calls.map((call) => String(call[0])));
    expect(types.filter((t) => OURS.includes(t))).toEqual([]);
    expect(list.hasAttribute(HOVER_PAUSE_ROOT_ATTR)).toBe(false);
    render(c, true);
    expect(list.hasAttribute(HOVER_PAUSE_ROOT_ATTR)).toBe(true);
  });

  // Fails if key mode creeps back.
  it('listens for no key at all once on', () => {
    const spies = [list, window, document].map((t) => vi.spyOn(t, 'addEventListener'));
    render(recorder().c, true);
    const types = spies.flatMap((s) => s.mock.calls.map((call) => String(call[0])));
    expect(types).toContain('pointermove');
    expect(types).not.toContain('keydown');
    expect(types).not.toContain('keyup');
  });
});

describe('the mouse', () => {
  // Fails if touch freezes chat, or a pending scroll pause is frozen over.
  it('passes mouse moves and leaves on, never touch moves, and none while a scroll pause is on its way', () => {
    const { c, calls } = recorder();
    render(c);
    fire(child, pointer('pointermove', { screenX: 5, screenY: 6 }));
    fire(child, pointer('pointermove', { pointerType: 'touch', screenX: 7, screenY: 8 }));
    fire(list, new PointerEvent('pointerleave', { pointerType: 'mouse' }));
    scrolledUp.current = true;
    fire(child, pointer('pointermove', { screenX: 9, screenY: 9 }));
    expect(calls).toEqual(['move:5:6', 'leave']);
  });

  // Fails if a line button's wheel (which stops its own event) extends nothing.
  it('counts a wheel the line buttons stop as activity', () => {
    const { c, calls } = recorder();
    render(c);
    child.addEventListener('wheel', (e) => e.stopPropagation());
    fire(child, new WheelEvent('wheel', { bubbles: true, deltaY: 10 }));
    expect(calls).toEqual(['activity']);
  });

  // Fails if a selection drag that ends outside keeps the list "inside".
  it('takes a button-up outside the list for a leave', () => {
    const { c, calls } = recorder();
    render(c);
    vi.spyOn(list, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      right: 100,
      bottom: 100,
      width: 100,
      height: 100,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    } as DOMRect);
    fire(window, new PointerEvent('pointerup', { clientX: 50, clientY: 50 }));
    expect(calls).toEqual([]);
    fire(window, new PointerEvent('pointerup', { clientX: 200, clientY: 50 }));
    expect(calls).toEqual(['leave']);
  });

  // Fails if a press across Alt+Tab, or a hidden window, freezes chat.
  it('takes the window losing focus or hiding for a blur', () => {
    const { c, calls } = recorder();
    render(c);
    fire(window, new Event('blur'));
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    try {
      fire(document, new Event('visibilitychange'));
    } finally {
      delete (document as { visibilityState?: string }).visibilityState;
    }
    expect(calls).toEqual(['blur', 'blur']);
  });
});

describe('a press', () => {
  // Fails if the thaw moves the button before its click lands.
  it('lets go one turn after its click, or at the backstop with no click', () => {
    vi.useFakeTimers();
    const { c, calls } = recorder();
    render(c);
    fire(child, pointer('pointerdown', { buttons: 1 }));
    fire(child, pointer('pointerup'));
    expect(calls).toEqual(['hold:press']);
    fire(child, new MouseEvent('click', { bubbles: true }));
    expect(calls).toEqual(['hold:press']);
    act(() => vi.advanceTimersByTime(0));
    expect(calls).toEqual(['hold:press', 'release:press']);

    fire(child, pointer('pointerdown', { buttons: 1 }));
    fire(child, pointer('pointerup'));
    act(() => vi.advanceTimersByTime(THAW_BACKSTOP_MS - 1));
    expect(calls.filter((x) => x === 'release:press')).toHaveLength(1);
    act(() => vi.advanceTimersByTime(1));
    expect(calls.filter((x) => x === 'release:press')).toHaveLength(2);
  });

  // Fails if a badge strip's stopped button-up or cancel holds chat.
  it('hears a button-up and a cancel that a strip stops, and lets a cancelled press go at once', () => {
    vi.useFakeTimers();
    const { c, calls } = recorder();
    render(c);
    for (const type of ['pointerup', 'pointercancel']) child.addEventListener(type, (e) => e.stopPropagation());
    fire(child, pointer('pointerdown', { buttons: 1 }));
    fire(child, pointer('pointerup'));
    act(() => vi.advanceTimersByTime(THAW_BACKSTOP_MS));
    expect(calls).toEqual(['hold:press', 'release:press']);
    fire(child, pointer('pointerdown', { buttons: 1 }));
    fire(child, pointer('pointercancel'));
    expect(calls).toEqual(['hold:press', 'release:press', 'hold:press', 'release:press']);
  });

  // Fails if a button-up lost outside the window leaves chat frozen.
  it('takes a buttonless move after a press for a lost button-up, but not while its thaw waits', () => {
    const { c, calls } = recorder();
    render(c);
    fire(child, pointer('pointerdown', { buttons: 1 }));
    fire(child, pointer('pointermove', { buttons: 1, screenX: 1, screenY: 1 }));
    expect(calls).toEqual(['hold:press', 'move:1:1']);
    fire(child, pointer('pointermove', { buttons: 0, screenX: 2, screenY: 2 }));
    expect(calls).toEqual(['hold:press', 'move:1:1', 'release:press', 'move:2:2']);
    vi.useFakeTimers();
    fire(child, pointer('pointerdown', { buttons: 1 }));
    fire(child, pointer('pointerup'));
    fire(child, pointer('pointermove', { buttons: 0, screenX: 3, screenY: 3 }));
    expect(calls.slice(4)).toEqual(['hold:press', 'move:3:3']);
  });
});

describe('holds', () => {
  // Fails if the picker's row slides away under it.
  it('holds for an open reason picker by its row, and lets that row go', () => {
    const { c, calls } = recorder();
    render(c);
    fire(child, new CustomEvent(PICKER_EVENT, { bubbles: true, detail: { open: true } }));
    fire(child, new CustomEvent(PICKER_EVENT, { bubbles: true, detail: { open: false } }));
    expect(calls).toEqual(['hold:picker:<row1>', 'release:picker:<row1>']);
  });

  // Fails if a trimmed row's strip leaves chat frozen.
  it("lets a strip's hold go on the list even after its row is gone, once", () => {
    const { c, calls } = recorder();
    render(c);
    let release = () => {};
    act(() => {
      release = chatHold(child, 'fold');
    });
    child.remove();
    act(() => release());
    act(() => release());
    expect(calls).toEqual(['hold:fold:<row1>', 'release:fold:<row1>']);
  });

  // Fails if turning hover pause off and on again drops a user card that stayed open,
  // or brings back one that closed.
  it('takes up an open user card hold again when input comes back, and only while it is open', () => {
    const { c, calls } = recorder();
    render(c);
    let release = () => {};
    act(() => {
      release = chatHold(child, 'userCard');
    });
    render(c, false);
    calls.length = 0;
    render(c, true);
    expect(calls).toContain('hold:userCard:<row1>');
    act(() => release());
    render(c, false);
    calls.length = 0;
    render(c, true);
    expect(calls.filter((x) => x.startsWith('hold:userCard'))).toEqual([]);
  });

  // Fails if one list's card holds every list, or none.
  it('holds for the emote card only in the list the mouse was over when it opened', () => {
    const { c, calls } = recorder();
    render(c);
    const emote = { provider: '7tv', id: 'e1', name: 'KEKW', url: 'u' };
    vi.spyOn(list, 'matches').mockImplementation(() => true);
    act(() => useEmoteCardStore.setState({ emote }));
    act(() => useEmoteCardStore.setState({ emote: null }));
    expect(calls).toEqual(['hold:card', 'release:card']);
    vi.spyOn(list, 'matches').mockImplementation(() => false);
    act(() => useEmoteCardStore.setState({ emote }));
    act(() => useEmoteCardStore.setState({ emote: null }));
    expect(calls).toEqual(['hold:card', 'release:card']);
  });

  // Fails if a menu opened from this list does not hold it, or one opened elsewhere holds every list.
  it('holds for the selection menu only in the list the mouse was over when it opened', () => {
    const { c, calls } = recorder();
    render(c);
    vi.spyOn(list, 'matches').mockImplementation(() => true);
    act(() => useContextMenuStore.setState({ isOpen: true }));
    act(() => useContextMenuStore.setState({ isOpen: false }));
    expect(calls).toEqual(['hold:menu', 'release:menu']);
    vi.spyOn(list, 'matches').mockImplementation(() => false);
    act(() => useContextMenuStore.setState({ isOpen: true }));
    act(() => useContextMenuStore.setState({ isOpen: false }));
    expect(calls).toEqual(['hold:menu', 'release:menu']);
  });

  // Fails if rows move under a selection, or twenty changes need twenty collapses.
  it('holds for a selection inside the list, and one collapse lets go after twenty changes', () => {
    const { c, calls } = recorder();
    render(c);
    const sel = document.getSelection()!;
    // happy-dom also sends its own selectionchange for this selection.
    act(() => sel.selectAllChildren(child));
    fire(document, new Event('selectionchange'));
    expect(calls.length).toBeGreaterThan(0);
    expect(calls.every((x) => x === 'hold:select')).toBe(true);
    unmountHost();

    let t = 0;
    let timer: (() => void) | null = null;
    const real = createHoverPause({
      now: () => t,
      every: (_ms, fn) => {
        timer = fn;
        return () => {
          timer = null;
        };
      },
    });
    real.connect({ freeze: () => true, unfreeze: () => {} });
    real.configure({ mode: 'hover', resumeMs: 750, holdWhileHovered: false });
    render(real);
    real.move(1, 1);
    for (let i = 0; i < 20; i += 1) fire(document, new Event('selectionchange'));
    expect(real.getSnapshot().reason).toBe('action');
    act(() => sel.removeAllRanges());
    fire(document, new Event('selectionchange'));
    expect(real.getSnapshot().reason).toBe('hover');
    t = 1000;
    (timer as (() => void) | null)?.();
    expect(real.isFrozen()).toBe(false);
  });
});

describe('lifetime', () => {
  // Fails if a timer or snapshot outlives the list.
  it('detaches once on unmount and drops a pending press thaw', () => {
    vi.useFakeTimers();
    const { c, calls } = recorder();
    render(c);
    fire(child, pointer('pointerdown', { buttons: 1 }));
    fire(child, pointer('pointerup'));
    unmountHost();
    act(() => vi.advanceTimersByTime(THAW_BACKSTOP_MS * 2));
    expect(calls.filter((x) => x === 'detach')).toHaveLength(1);
    expect(calls).not.toContain('release:press');
  });

  // Fails if the cleanup's detach skips the 'config' join (straight to live).
  it('takes hover pause turning off for input gone, not a detach', () => {
    const { c, calls } = recorder();
    render(c, true);
    render(c, false);
    expect(calls).toEqual(['inputGone']);
    unmountHost();
    expect(calls).toEqual(['inputGone', 'detach']);
  });
});

describe('spotlight holds and hover recheck', () => {
  const sampleBadge = {
    provider: 'bttv',
    id: 'b1',
    title: 'VIP',
    art: [{ url: 'https://example.invalid/b.png' }],
  };

  it('holds for BadgeSpotlight on direct hover or open fold strip, reenters on close, and ignores fromBadges', () => {
    let rafCb: FrameRequestCallback | null = null;
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      rafCb = cb;
      return 1;
    });
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {
      rafCb = null;
    });
    vi.spyOn(document, 'hasFocus').mockReturnValue(true);

    const { c, calls } = recorder();
    render(c);

    const matches = vi.spyOn(list, 'matches').mockReturnValue(true);
    act(() => useBadgeSpotlightStore.getState().open(sampleBadge));
    expect(calls).toEqual(['hold:badgeCard']);

    act(() => useBadgeSpotlightStore.getState().close());
    expect(calls).toEqual(['hold:badgeCard', 'release:badgeCard']);
    act(() => rafCb?.(16));
    expect(calls).toEqual(['hold:badgeCard', 'release:badgeCard', 'reenter']);

    calls.length = 0;
    matches.mockReturnValue(false);
    let releaseFold = () => {};
    act(() => {
      releaseFold = chatHold(child, 'fold');
    });
    act(() => useBadgeSpotlightStore.getState().open(sampleBadge));
    expect(calls).toEqual(['hold:fold:<row1>', 'hold:badgeCard']);
    act(() => useBadgeSpotlightStore.getState().close());
    act(() => releaseFold());
    expect(calls).toEqual(['hold:fold:<row1>', 'hold:badgeCard', 'release:badgeCard', 'release:fold:<row1>']);

    calls.length = 0;
    matches.mockReturnValue(true);
    act(() => useBadgeSpotlightStore.getState().open(sampleBadge, { fromBadges: true }));
    act(() => useBadgeSpotlightStore.getState().close());
    expect(calls).toEqual([]);
  });

  it('holds for AppStore emoteSpotlight while hovered and reenters on close', () => {
    let rafCb: FrameRequestCallback | null = null;
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      rafCb = cb;
      return 1;
    });
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {
      rafCb = null;
    });
    vi.spyOn(document, 'hasFocus').mockReturnValue(true);

    const { c, calls } = recorder();
    render(c);

    const matches = vi.spyOn(list, 'matches').mockReturnValue(true);
    act(() => useAppStore.setState({ emoteSpotlight: { id: 'e1', name: 'KEKW' } }));
    expect(calls).toEqual(['hold:emoteSpotlight']);
    act(() => useAppStore.setState({ emoteSpotlight: null }));
    expect(calls).toEqual(['hold:emoteSpotlight', 'release:emoteSpotlight']);
    act(() => rafCb?.(16));
    expect(calls).toEqual(['hold:emoteSpotlight', 'release:emoteSpotlight', 'reenter']);

    calls.length = 0;
    matches.mockReturnValue(false);
    act(() => useAppStore.setState({ emoteSpotlight: { id: 'e2', name: 'POG' } }));
    act(() => useAppStore.setState({ emoteSpotlight: null }));
    expect(calls).toEqual([]);
  });

  it('skips recheckHover reenter after blur or when document lacks focus', () => {
    let rafCb: FrameRequestCallback | null = null;
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      rafCb = cb;
      return 1;
    });
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {
      rafCb = null;
    });
    const hasFocus = vi.spyOn(document, 'hasFocus').mockReturnValue(true);

    const { c, calls } = recorder();
    render(c);
    vi.spyOn(list, 'matches').mockReturnValue(true);

    act(() => useAppStore.setState({ emoteSpotlight: { id: 'e1', name: 'KEKW' } }));
    act(() => useAppStore.setState({ emoteSpotlight: null }));
    fire(window, new Event('blur'));
    expect(rafCb).toBeNull();
    expect(calls).toEqual(['hold:emoteSpotlight', 'release:emoteSpotlight', 'blur']);

    calls.length = 0;
    hasFocus.mockReturnValue(false);
    act(() => useAppStore.setState({ emoteSpotlight: { id: 'e2', name: 'LUL' } }));
    act(() => useAppStore.setState({ emoteSpotlight: null }));
    act(() => rafCb?.(16));
    expect(calls).toEqual(['hold:emoteSpotlight', 'release:emoteSpotlight']);
  });
});
