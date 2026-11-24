// @vitest-environment happy-dom
// SN-298: the phone's Tag screen asks 30 rows for its tags, mounts a fresh list
// for a new set while its header and field stay, retries a failed first page
// once and then offers Try again, refuses a sixth tag in words, waits for
// Rust's answer on Enter, and closes its suggestions on a tap outside (never on
// a drag). Its place: over the category drill, under Chats and the player.
import type { ReactNode } from 'react';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TwitchStream } from '../../types';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// Every page call is held until the test answers it; tag search answers at once.
const rust = vi.hoisted(() => {
  type Call = {
    args: Record<string, unknown> | undefined;
    resolve: (value: unknown) => void;
    reject: (reason: unknown) => void;
  };
  const calls: Call[] = [];
  const search = { labels: ['Speedrun'] as string[], offer_typed: null as string | null, retry_after_ms: null as number | null };
  const invoke = (cmd: string, args?: Record<string, unknown>) => {
    if (cmd === 'search_stream_tags') return Promise.resolve({ ...search });
    if (cmd !== 'get_streams_by_tags') return Promise.resolve(null);
    return new Promise((resolve, reject) => {
      calls.push({ args, resolve, reject });
    });
  };
  return { calls, search, invoke };
});
const io = vi.hoisted(() => ({ callbacks: [] as Array<(entries: Array<{ isIntersecting: boolean }>) => void> }));

vi.mock('@tauri-apps/api/core', () => ({ invoke: rust.invoke }));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => {}) }));
vi.mock('../../utils/platform', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../utils/platform')>()),
  IS_MOBILE: true,
}));
vi.mock('../../stores/AppStore', () => {
  const state = { startStream: vi.fn(), activeHypeTrainChannels: new Map(), watchStreaks: {}, streamUrl: null, isLoading: false };
  return {
    useAppStore: Object.assign((select: (s: typeof state) => unknown) => select(state), { getState: () => state }),
  };
});
vi.mock('../../stores/badgeSpotlightStore', () => ({
  useBadgeSpotlightStore: { getState: () => ({ close: () => {} }) },
}));
vi.mock('../phonePrefs', () => ({ startTab: () => 'following' }));
vi.mock('../../utils/logger', () => ({ Logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() } }));
vi.mock('../ui/DrillInScreen', () => ({
  DrillInScreen: ({ open, children }: { open: boolean; children: ReactNode }) => (open ? <div>{children}</div> : null),
}));
vi.mock('../useHypeTrains', () => ({ useHypeTrains: () => {} }));
vi.mock('../ui/MobileStreamCard', () => ({
  MobileStreamCard: ({ stream, tagFilter }: { stream: { user_login: string }; tagFilter?: { onToggle: (tag: string) => void } }) => (
    <div data-testid="card" data-login={stream.user_login}>
      <button type="button" data-testid="card-tag" onClick={() => tagFilter?.onToggle('English')}>
        English
      </button>
    </div>
  ),
}));
vi.mock('../ui/AdaptiveGrid', () => ({ AdaptiveGrid: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock('../ui/SkeletonCards', () => ({ SkeletonCards: () => <div data-testid="skeleton" /> }));

class FakeObserver {
  constructor(callback: (entries: Array<{ isIntersecting: boolean }>) => void) {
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

import { TagScreen } from './TagScreen';
import { useMobileNavStore } from '../navStore';

const stream = (login: string) =>
  ({ id: login, user_id: `u${login}`, user_login: login, user_name: login, title: '', viewer_count: 1, game_id: '1', game_name: 'Art', thumbnail_url: '', started_at: '2026-01-01T00:00:00Z', tags: ['English'] }) as TwitchStream;

let root: Root;
let host: HTMLDivElement;
const flush = () => act(async () => { await vi.advanceTimersByTimeAsync(0); });
const wait = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const shown = () => [...document.querySelectorAll('[data-testid="card"]')].map((el) => el.getAttribute('data-login'));
const text = () => document.body.textContent ?? '';
const field = () => document.querySelector<HTMLInputElement>('input[aria-label="Add a tag"]') as HTMLInputElement;
const buttonByText = (words: string) => [...document.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent === words);
const tags = () => useMobileNavStore.getState().browseTags;

async function answer(index: number, logins: string[], cursor: string | null) {
  await act(async () => {
    rust.calls[index].resolve([logins.map(stream), cursor]);
  });
  await flush();
}
async function fail(index: number) {
  await act(async () => {
    rust.calls[index].reject(new Error('offline'));
  });
  await flush();
}
function type(value: string) {
  act(() => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    setter.call(field(), value);
    field().dispatchEvent(new Event('input', { bubbles: true }));
  });
}
function pressEnter() {
  act(() => {
    field().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  });
}
async function open(picked: string[]) {
  useMobileNavStore.setState({ browseTags: picked, playerMode: 'mini', activeTab: 'browse' });
  act(() => root.render(<TagScreen />));
  await flush();
}

beforeEach(() => {
  vi.useFakeTimers();
  rust.calls.length = 0;
  rust.search.labels = ['Speedrun'];
  io.callbacks.length = 0;
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  useMobileNavStore.setState({ browseTags: null });
  vi.useRealTimers();
});

describe('the Tag screen list', () => {
  it('asks 30 rows for the picked tags', async () => {
    // Fails with a page size over 30: Twitch refuses every root streams page.
    await open(['Speedrun']);
    expect(rust.calls[0].args).toEqual({ tags: ['Speedrun'], cursor: null, limit: 30 });
    await answer(0, ['a', 'b'], 'gql:c1');
    expect(shown()).toEqual(['a', 'b']);
  });

  it('a new set of tags is a fresh list', async () => {
    // Fails without the keyed list: the old set's rows stayed under the new chips.
    await open(['Speedrun']);
    await answer(0, ['a'], null);
    act(() => document.querySelector<HTMLButtonElement>('[data-testid="card-tag"]')?.click());
    expect(tags()).toEqual(['Speedrun', 'English']);
    await flush();
    expect(rust.calls[1].args).toEqual({ tags: ['Speedrun', 'English'], cursor: null, limit: 30 });
    expect(shown()).toEqual([]);
    expect(document.querySelector('[data-testid="skeleton"]')).not.toBeNull();
  });

  it('retries a failed first page once, then shows the error row; Try again asks again', async () => {
    // Fails without the retry step: one hiccup said nobody was live.
    await open(['Speedrun']);
    await fail(0);
    expect(document.querySelector('[data-testid="skeleton"]')).not.toBeNull();
    await wait(3000);
    expect(rust.calls).toHaveLength(2);
    await fail(1);
    expect(text()).toContain("Couldn't load these streams");
    expect(text()).toContain("Twitch didn't answer. Try again in a moment.");
    act(() => buttonByText('Try again')?.click());
    await flush();
    expect(rust.calls).toHaveLength(3);
  });

  it('says nobody is live in words that fit one tag or several', async () => {
    await open(['Speedrun']);
    await answer(0, [], null);
    expect(text()).toContain('Nobody is live with this tag right now.');
    act(() => useMobileNavStore.getState().setBrowseTags(['Speedrun', 'Chill']));
    await flush();
    await answer(1, [], null);
    expect(text()).toContain('Nobody is live with all of these tags. Remove one to see more.');
  });
});

describe('the Tag screen header', () => {
  it('removing a chip keeps the field, its focus and its text while the list remounts', async () => {
    // Fails if the whole screen is keyed on the tags: the field lost its text and the keyboard.
    await open(['English', 'Chill']);
    await answer(0, ['a'], null);
    const input = field();
    act(() => input.focus());
    type('spe');
    act(() => document.querySelector<HTMLButtonElement>('button[aria-label="Remove Chill"]')?.click());
    await flush();
    expect(tags()).toEqual(['English']);
    expect(field()).toBe(input);
    expect(document.activeElement).toBe(input);
    expect(input.value).toBe('spe');
    expect(rust.calls).toHaveLength(2);
  });

  it('the suggestions hang from the field row, outside the chip line, with nothing clipping them', async () => {
    // Fails if the dropdown sits in the sideways-scrolling chip line: an overflow box clips it.
    // happy-dom has no offsetParent, so the containing-block chain is checked instead.
    await open(['English']);
    act(() => field().focus());
    type('spe');
    const dropdown = document.querySelector<HTMLElement>('[data-tag-suggestions]') as HTMLElement;
    const fieldRow = document.querySelector<HTMLElement>('[data-tag-field]') as HTMLElement;
    const chipLine = document.querySelector<HTMLElement>('[data-tag-chip-line]') as HTMLElement;
    const header = document.querySelector<HTMLElement>('[data-tag-header]') as HTMLElement;
    expect(dropdown.parentElement).toBe(fieldRow);
    expect(fieldRow.classList.contains('relative')).toBe(true);
    for (const c of ['absolute', 'top-full', 'left-0', 'right-0', 'z-10']) expect(dropdown.classList.contains(c)).toBe(true);
    expect(chipLine.contains(fieldRow)).toBe(false);
    expect(header.classList.contains('relative')).toBe(true);
    expect(header.classList.contains('z-20')).toBe(true);
    for (let el: HTMLElement | null = dropdown; el && el !== header.parentElement; el = el.parentElement) {
      if (el === dropdown) continue;
      expect([...el.classList].some((c) => c.startsWith('overflow-'))).toBe(false);
    }
  });

  it('a tap outside closes the suggestions, a drag does not; rows and chip removes carry their keyboard marks', async () => {
    // Fails without the outside-press wiring (HARD rule: tap outside dismisses).
    await open(['English']);
    await answer(0, ['a'], null);
    act(() => field().focus());
    type('spe');
    await wait(350);
    await flush();
    const row = buttonByText('Speedrun') as HTMLButtonElement;
    expect(row.hasAttribute('data-taps-through-keyboard')).toBe(true);
    expect(document.querySelector('button[aria-label="Remove English"]')?.hasAttribute('data-keeps-keyboard')).toBe(true);
    const outside = document.querySelector('[data-tag-list]') as HTMLElement;
    // A drag: the finger moves past the tap slop, so the click that follows closes nothing.
    act(() => {
      outside.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1, clientX: 10, clientY: 10 }));
      outside.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 1, clientX: 10, clientY: 80 }));
      outside.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(document.querySelector('[data-tag-suggestions]')).not.toBeNull();
    // A tap.
    act(() => {
      outside.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 2, clientX: 10, clientY: 10 }));
      outside.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(document.querySelector('[data-tag-suggestions]')).toBeNull();
  });

  it('a suggestion adds its tag; Enter before Rust answers waits, then takes the first label', async () => {
    // Fails without the wait: Enter picked from an older answer, or did nothing.
    await open(['English']);
    act(() => field().focus());
    type('spee');
    pressEnter();
    expect(tags()).toEqual(['English']);
    await wait(350);
    await flush();
    expect(tags()).toEqual(['English', 'Speedrun']);
    expect(field().value).toBe('');
  });

  it('says why an Enter found nothing, for 2 s', async () => {
    // Fails without ENTER_HINT: Enter did nothing with no word.
    await open(['English']);
    act(() => field().focus());
    type('x'.repeat(26));
    pressEnter();
    expect(text()).toContain('Tags are letters and numbers, up to 25');
    await wait(2000);
    expect(text()).not.toContain('Tags are letters and numbers, up to 25');
  });

  it('refuses a sixth tag with a shake and "Up to 5 tags"', async () => {
    // Fails without the refusal: a sixth tag was added (Twitch would answer nothing for it).
    await open(['a', 'b', 'c', 'd', 'e']);
    await answer(0, ['s1'], null);
    act(() => document.querySelector<HTMLButtonElement>('[data-testid="card-tag"]')?.click());
    expect(tags()).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(text()).toContain('Up to 5 tags');
    expect(document.querySelector('[data-tag-chip-line]')?.classList.contains('sn-refuse-shake')).toBe(true);
    await wait(2000);
    expect(text()).not.toContain('Up to 5 tags');
  });

  it('removing the last chip closes the screen', async () => {
    await open(['English']);
    act(() => document.querySelector<HTMLButtonElement>('button[aria-label="Remove English"]')?.click());
    expect(tags()).toBeNull();
  });
});

describe('the Tag screen place (source pins)', () => {
  const read = (path: string) => readFileSync(resolve(__dirname, path), 'utf8').split('\r\n').join('\n');

  it('draws after the category drill at its z, under Chats (36) and the watch layer', () => {
    // Fails if the screen opens under the category drill, or over Chats (whose kept surface is z-[36]).
    const screen = read('TagScreen.tsx');
    expect(screen).toContain('layerKey="tags"');
    expect(screen).toContain('absolute inset-0 z-[35]');
    expect(read('CategoryStreamsScreen.tsx')).toContain('absolute inset-0 z-[35]');
    expect(read('../KeptSurface.tsx')).toContain('z-[36]');
  });
});
