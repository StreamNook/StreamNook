// @vitest-environment happy-dom
// SN-298: Browse's Tags mode lists the tags on the streams already shown when
// the box is empty (no request), asks Rust for typed text after 350 ms with
// room for 20, opens the Tag screen from a row, and waits for Rust on Enter.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TwitchStream } from '../../types';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => {}) }));
vi.mock('../../stores/AppStore', () => ({
  useAppStore: { getState: () => ({ streamUrl: null, isLoading: false }) },
}));
vi.mock('../../stores/badgeSpotlightStore', () => ({
  useBadgeSpotlightStore: { getState: () => ({ close: () => {} }) },
}));
vi.mock('../phonePrefs', () => ({ startTab: () => 'following' }));
vi.mock('../../utils/logger', () => ({ Logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() } }));

import { invoke } from '@tauri-apps/api/core';
import { BrowseTagsBody } from './BrowseTagsBody';
import { useMobileNavStore } from '../navStore';

const rows = [
  { id: '1', user_id: '1', tags: ['English', 'Chill'] },
  { id: '2', user_id: '2', tags: ['english', 'Speedrun'] },
] as unknown as TwitchStream[];
const searches = () => vi.mocked(invoke).mock.calls.filter((c) => c[0] === 'search_stream_tags');
const rowButton = (words: string) => [...document.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent === words);

let host: HTMLElement;
let root: Root;
const enterRef: { current: (() => void) | null } = { current: null };
const render = (query: string) => act(() => root.render(<BrowseTagsBody query={query} streams={rows} enterRef={enterRef} />));
const wait = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

beforeEach(() => {
  vi.useFakeTimers();
  vi.mocked(invoke).mockReset();
  vi.mocked(invoke).mockResolvedValue({ labels: ['Speedrun', 'Speedrunner'], offer_typed: null, retry_after_ms: null });
  useMobileNavStore.setState({ browseTags: null, playerMode: 'full', activeTab: 'browse' });
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

describe('BrowseTagsBody', () => {
  it('an empty box lists the tags on these streams and asks nothing', async () => {
    // Fails without tagsOnScreen: an empty box had nothing to offer.
    render('');
    await wait(1000);
    expect(document.body.textContent).toContain('Tags on these streams');
    expect(rowButton('English')).toBeDefined();
    expect(rowButton('Chill')).toBeDefined();
    expect(rowButton('Speedrun')).toBeDefined();
    expect(searches()).toHaveLength(0);
  });

  it('typed text asks Rust after 350 ms, with room for 20', async () => {
    // Fails without the hook: Browse searched categories with the tag text.
    render('spee');
    await wait(349);
    expect(searches()).toHaveLength(0);
    await wait(1);
    await wait(0);
    expect(searches()).toEqual([['search_stream_tags', { query: 'spee', limit: 20 }]]);
    expect(rowButton('Speedrunner')).toBeDefined();
  });

  it('a row opens the Tag screen on that tag', async () => {
    render('');
    act(() => rowButton('Chill')?.click());
    const nav = useMobileNavStore.getState();
    expect(nav.browseTags).toEqual(['Chill']);
    expect(nav.activeTab).toBe('browse');
    expect(nav.playerMode).toBe('mini');
  });

  it('Enter before the answer waits, then opens the first label', async () => {
    // Fails without the wait: Enter opened text Rust had not checked, or nothing.
    render('spee');
    act(() => enterRef.current?.());
    expect(useMobileNavStore.getState().browseTags).toBeNull();
    await wait(350);
    await wait(0);
    expect(useMobileNavStore.getState().browseTags).toEqual(['Speedrun']);
  });

  it('says when Twitch could not be reached', async () => {
    vi.mocked(invoke).mockRejectedValue(new Error('ipc'));
    render('spee');
    await wait(350);
    await wait(0);
    expect(document.body.textContent).toContain("Couldn't reach Twitch for tag suggestions");
  });
});
