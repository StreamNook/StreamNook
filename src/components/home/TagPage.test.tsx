// @vitest-environment happy-dom
// SN-298: the desktop Tag page. It asks 30 rows for its tags, never draws an
// older set's answer, retries a failed first page once, draws the failure and
// its "Try again", keeps rows when a later page fails, words its empty states,
// refuses a sixth tag with a shake and a hint, and its header never moves the
// grid: a fixed height, a chip line that scrolls sideways under the wheel, the
// "Add a tag" slot outside that line as the dropdown's containing block, and a
// dismissal by outside press or Escape. happy-dom has no layout, so "the grid
// does not move" is proven by structure: the same header node, the same rows,
// the hint slot always laid out, and the dropdown absolutely placed.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MotionGlobalConfig } from 'framer-motion';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

MotionGlobalConfig.skipAnimations = true;
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// Importing AppStore runs bootPreload's invoke('load_settings').catch(...) before any test sets an answer.
vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(() => Promise.resolve(undefined)) }));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => {}), emit: vi.fn(async () => {}) }));
vi.mock('../../utils/platform', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  IS_MOBILE: false,
  IS_ANDROID: false,
  IS_MAC: false,
  IS_LINUX: false,
  IS_MAIN_WINDOW: true,
  isMainWindow: () => true,
}));

type Entries = Array<{ isIntersecting: boolean }>;
const io: { callbacks: Array<(entries: Entries) => void> } = { callbacks: [] };
class FakeObserver {
  constructor(callback: (entries: Entries) => void) {
    io.callbacks.push(callback);
  }
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
}
(globalThis as { IntersectionObserver?: unknown }).IntersectionObserver = FakeObserver;

import { invoke } from '@tauri-apps/api/core';
import type { TwitchStream } from '../../types';
import { useAppStore } from '../../stores/AppStore';
import { ENTER_HINT, TAG_COPY } from '../../utils/streamTags';
import { TagPage, type CardTagRow } from './TagPage';

type Ask = { cmd: string; args: Record<string, unknown>; resolve: (v: unknown) => void; reject: (e: unknown) => void };
let asks: Ask[] = [];
let suggestions: unknown = { labels: [], offer_typed: null, retry_after_ms: null };
const pages = () => asks.filter((a) => a.cmd === 'get_streams_by_tags');
const row = (id: string): TwitchStream => ({ id, user_id: id, user_login: id, user_name: id, tags: ['English'] }) as unknown as TwitchStream;
const seen: { tagRow: CardTagRow | null } = { tagRow: null };
function renderCard(s: TwitchStream, tagRow: CardTagRow) {
  seen.tagRow = tagRow;
  return <div key={s.id} data-row={s.id} />;
}
const setTags = vi.fn((tags: string[]) => tags.length <= 5);

let host: HTMLElement;
let root: Root;

beforeEach(() => {
  vi.useFakeTimers();
  asks = [];
  io.callbacks.length = 0;
  seen.tagRow = null;
  suggestions = { labels: [], offer_typed: null, retry_after_ms: null };
  setTags.mockClear();
  vi.mocked(invoke).mockReset();
  vi.mocked(invoke).mockImplementation(((cmd: string, args?: unknown) => {
    if (cmd === 'search_stream_tags') return Promise.resolve(suggestions);
    return new Promise<unknown>((resolve, reject) => asks.push({ cmd, args: args as Record<string, unknown>, resolve, reject }));
  }) as typeof invoke);
  useAppStore.setState({ setTagPageTags: setTags } as never);
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

const mount = (tags: string[]) => act(() => root.render(<TagPage tags={tags} renderCard={renderCard} />));
const wait = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
const answerPage = (i: number, rows: TwitchStream[], cursor: string | null) =>
  act(async () => {
    pages()[i].resolve([rows, cursor]);
  });
const refusePage = (i: number) =>
  act(async () => {
    pages()[i].reject(new Error('429'));
  });
const shownRows = () => Array.from(host.querySelectorAll('[data-row]')).map((e) => e.getAttribute('data-row'));
const header = () => host.querySelector('[data-tag-header]') as HTMLElement;
const chipLine = () => host.querySelector('[data-tag-chip-line]') as HTMLElement;
const slot = () => host.querySelector('[data-tag-add-slot]') as HTMLElement;
const hintSlot = () => host.querySelector('[data-tag-hint]') as HTMLElement;
const addButton = () => Array.from(slot().querySelectorAll('button')).find((b) => b.textContent?.includes(TAG_COPY.addTag));
const boxInput = () => slot().querySelector('input');
const buttonNamed = (name: string) => Array.from(host.querySelectorAll('button')).find((b) => b.textContent?.trim() === name);
const click = (el: Element | null | undefined) =>
  act(async () => {
    if (!el) throw new Error('nothing to click');
    el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
  });
const type = (input: HTMLInputElement, value: string) =>
  act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    setter.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
const key = (el: Element, k: string) =>
  act(async () => {
    el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
  });
/** The nearest ancestor that is a containing block for an absolutely placed child. */
const positioned = (el: HTMLElement) => {
  let p = el.parentElement;
  while (p && !/(^|\s)(relative|absolute|fixed|sticky)(\s|$)/.test(p.className)) p = p.parentElement;
  return p;
};

describe('the Tag page list', () => {
  it('asks 30 rows for the picked tags with no cursor', async () => {
    // Fails without the page: no ask (and over 30 rows Twitch refuses the page).
    await mount(['English', 'Chill']);
    expect(pages()[0].args).toEqual({ tags: ['English', 'Chill'], cursor: null, limit: 30 });
    expect(host.querySelector('.animate-spin')).not.toBeNull();
    await answerPage(0, [row('a'), row('b')], 'gql:c1');
    expect(shownRows()).toEqual(['a', 'b']);
  });

  it('never draws the answer for the old tags under the new ones', async () => {
    // Fails without the keyed list: rows for "English" drew under "Speedrun".
    await mount(['English']);
    await mount(['Speedrun']);
    await answerPage(1, [row('new')], null);
    await answerPage(0, [row('old')], null);
    expect(shownRows()).toEqual(['new']);
  });

  it('retries a failed first page once after 3 s, then shows the error row and its Try again', async () => {
    // Fails without the retry step: one hiccup drew the error at once, or nothing ever did.
    await mount(['English']);
    await refusePage(0);
    expect(host.textContent).not.toContain(TAG_COPY.failTitle);
    expect(host.querySelector('.animate-spin')).not.toBeNull();
    await wait(3000);
    expect(pages()).toHaveLength(2);
    await refusePage(1);
    expect(host.textContent).toContain(TAG_COPY.failTitle);
    expect(host.textContent).toContain(TAG_COPY.failBody);
    await click(buttonNamed(TAG_COPY.tryAgain));
    expect(pages()).toHaveLength(3);
    await answerPage(2, [row('a')], null);
    expect(shownRows()).toEqual(['a']);
  });

  it('keeps the rows when a later page fails, and Try again asks that page again', async () => {
    await mount(['English']);
    await answerPage(0, [row('a')], 'gql:c1');
    await act(async () => io.callbacks[io.callbacks.length - 1]([{ isIntersecting: true }]));
    expect(pages()[1].args).toEqual({ tags: ['English'], cursor: 'gql:c1', limit: 30 });
    await refusePage(1);
    expect(shownRows()).toEqual(['a']);
    expect(host.textContent).toContain(TAG_COPY.failMore);
    await click(buttonNamed(TAG_COPY.tryAgain));
    expect(pages()[2].args).toEqual({ tags: ['English'], cursor: 'gql:c1', limit: 30 });
    await answerPage(2, [row('b')], null);
    expect(shownRows()).toEqual(['a', 'b']);
    expect(host.textContent).toContain(TAG_COPY.end);
  });

  it('words the empty page for one tag and for several', async () => {
    await mount(['English']);
    await answerPage(0, [], null);
    expect(host.textContent).toContain(TAG_COPY.emptyOne);
    await mount(['English', 'Chill']);
    await answerPage(1, [], null);
    expect(host.textContent).toContain(TAG_COPY.emptyMany);
  });
});

describe('picks on the Tag page', () => {
  it('removing the last chip asks the store for no tags (which goes back)', async () => {
    // Fails without the remove button wired to setTagPageTags.
    await mount(['English']);
    await click(host.querySelector('[aria-label="Remove English"]'));
    expect(setTags).toHaveBeenCalledWith([]);
  });

  it('a card chip toggles its tag on the page', async () => {
    await mount(['English', 'Chill']);
    await answerPage(0, [row('a')], null);
    await act(async () => seen.tagRow!.onToggle('english'));
    expect(setTags).toHaveBeenCalledWith(['Chill']);
  });

  it('refuses a sixth tag: one shake of the chip line and "Up to 5 tags" for 2 s', async () => {
    // Fails without the refusal: a sixth tag was asked for, or nothing told you why it was not.
    await mount(['A', 'B', 'C', 'D', 'E']);
    await answerPage(0, [row('a')], null);
    await act(async () => seen.tagRow!.onToggle('Sixth'));
    expect(setTags).not.toHaveBeenCalled();
    expect(chipLine().className).toContain('sn-refuse-shake');
    expect(hintSlot().textContent).toBe(TAG_COPY.tooMany);
    expect(hintSlot().style.opacity).toBe('1');
    await wait(2000);
    expect(hintSlot().style.opacity).toBe('0');
  });

  it('a suggestion picked with Enter adds the tag and closes the box', async () => {
    suggestions = { labels: ['Speedrun'], offer_typed: null, retry_after_ms: null };
    await mount(['English']);
    await click(addButton());
    await type(boxInput()!, 'spee');
    await wait(250);
    await key(boxInput()!, 'Enter');
    expect(setTags).toHaveBeenCalledWith(['English', 'Speedrun']);
    expect(boxInput()).toBeNull();
  });

  it('an Enter that finds nothing says why in the hint slot, for 2 s', async () => {
    // Fails without ENTER_HINT: Enter did nothing with no word on screen.
    await mount(['English']);
    await click(addButton());
    await type(boxInput()!, 'x'.repeat(26));
    await key(boxInput()!, 'Enter');
    expect(hintSlot().textContent).toBe(ENTER_HINT.invalid);
    expect(hintSlot().style.opacity).toBe('1');
    await wait(2000);
    expect(hintSlot().style.opacity).toBe('0');
  });
});

describe('the Tag page header', () => {
  it('has a fixed height, a sideways chip line and the Add a tag slot outside it', async () => {
    // Fails with the box inside the chip line: overflow-x-auto clips the dropdown.
    await mount(['English']);
    const h = header();
    for (const c of ['h-[84px]', 'relative', 'z-30']) expect(h.className.split(/\s+/)).toContain(c);
    expect(h.className.split(/\s+/).some((c) => c.startsWith('overflow-'))).toBe(false);
    expect(chipLine().className).toContain('overflow-x-auto');
    for (const c of ['relative', 'w-56']) expect(slot().className.split(/\s+/)).toContain(c);
    expect(chipLine().contains(slot())).toBe(false);
    expect(slot().contains(addButton()!)).toBe(true);
  });

  it('nothing in it changes the rows above the grid: five chips, the open box, the dropdown, a hint', async () => {
    // Fails with a wrapping chip row, an inline list or a hint line that appears: each pushed the grid down.
    await mount(['English']);
    const h = header();
    const rows = h.children.length;
    const hint = hintSlot();
    expect(hint.style.opacity).toBe('0');
    await mount(['English', 'A', 'B', 'C', 'D']);
    await answerPage(1, [row('a')], null);
    expect(header()).toBe(h);
    expect(h.children.length).toBe(rows);
    expect(chipLine().className).toContain('whitespace-nowrap');
    await click(addButton());
    expect(slot().contains(boxInput()!)).toBe(true);
    suggestions = { labels: ['Speedrun'], offer_typed: null, retry_after_ms: null };
    await type(boxInput()!, 'spee');
    await wait(250);
    const dropdown = slot().querySelector('[data-tag-dropdown]') as HTMLElement;
    expect(dropdown).not.toBeNull();
    for (const c of ['absolute', 'top-full']) expect(dropdown.className.split(/\s+/)).toContain(c);
    expect(positioned(dropdown)).toBe(slot());
    expect(h.children.length).toBe(rows);
    await key(boxInput()!, 'Escape');
    await act(async () => seen.tagRow!.onToggle('Sixth'));
    expect(hintSlot()).toBe(hint);
    expect(hintSlot().textContent).toBe(TAG_COPY.tooMany);
    expect(h.children.length).toBe(rows);
  });

  it('the wheel scrolls the chip line sideways only while it overflows and can move', async () => {
    // Fails without the non-passive listener: React's onWheel cannot preventDefault, so the page scrolled instead.
    await mount(['English']);
    const line = chipLine();
    let left = 0;
    Object.defineProperty(line, 'scrollWidth', { configurable: true, value: 400 });
    Object.defineProperty(line, 'clientWidth', { configurable: true, value: 200 });
    Object.defineProperty(line, 'scrollLeft', { configurable: true, get: () => left, set: (v: number) => { left = v; } });
    const wheel = (deltaY: number, deltaX = 0) => {
      const ev = new Event('wheel', { bubbles: true, cancelable: true });
      Object.defineProperty(ev, 'deltaY', { value: deltaY });
      Object.defineProperty(ev, 'deltaX', { value: deltaX });
      line.dispatchEvent(ev);
      return ev;
    };
    expect(wheel(50).defaultPrevented).toBe(true);
    expect(left).toBe(50);
    left = 200;
    expect(wheel(50).defaultPrevented).toBe(false);
    left = 0;
    expect(wheel(-50).defaultPrevented).toBe(false);
    expect(wheel(0, 30).defaultPrevented).toBe(false);
    Object.defineProperty(line, 'scrollWidth', { configurable: true, value: 200 });
    expect(wheel(50).defaultPrevented).toBe(false);
  });
});

describe('closing the Add a tag box', () => {
  it('closes on a press outside, stays open on a press inside', async () => {
    // Fails without useOutsidePress: the box stayed open over the grid (tap-outside rule).
    await mount(['English']);
    await click(addButton());
    await act(async () => {
      boxInput()!.dispatchEvent(new Event('pointerdown', { bubbles: true, cancelable: true }));
    });
    await wait(0);
    expect(boxInput()).not.toBeNull();
    const outside = document.createElement('div');
    document.body.appendChild(outside);
    await act(async () => {
      outside.dispatchEvent(new Event('pointerdown', { bubbles: true, cancelable: true }));
    });
    await wait(0);
    expect(boxInput()).toBeNull();
    expect(addButton()).toBeDefined();
    outside.remove();
  });

  it('Escape closes it and puts focus back on Add a tag', async () => {
    await mount(['English']);
    await click(addButton());
    await key(boxInput()!, 'Escape');
    expect(boxInput()).toBeNull();
    expect(document.activeElement).toBe(addButton());
  });

  it('Backspace on an empty field closes it', async () => {
    await mount(['English']);
    await click(addButton());
    await key(boxInput()!, 'Backspace');
    expect(boxInput()).toBeNull();
  });
});
