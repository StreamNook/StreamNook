// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MotionGlobalConfig } from 'framer-motion';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';

MotionGlobalConfig.skipAnimations = true;
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const invokeSpy = vi.hoisted(() =>
  vi.fn((cmd: string, args?: Record<string, unknown>) => {
    if (cmd === 'search_categories') {
      return Promise.resolve([
        { id: '509658', name: 'Just Chatting', box_art_url: 'https://art.test/jc-{width}x{height}.jpg' },
      ]);
    }
    if (cmd === 'search_channels' || cmd === 'search_platforms') {
      return Promise.resolve([
        {
          id: 'u1',
          user_id: 'u1',
          user_login: 'justchattingfan',
          user_name: 'JustChattingFan',
          game_id: '509658',
          game_name: 'Just Chatting',
          title: 'Hanging out',
          viewer_count: 150,
          started_at: '2026-12-17T00:00:00Z',
          thumbnail_url: 'https://art.test/thumb-{width}x{height}.jpg',
          is_live: true,
          provider: 'twitch',
          tags: [],
        },
      ]);
    }
    if (cmd === 'get_top_games' || cmd === 'get_streams_by_game' || cmd === 'get_streams_by_game_name') {
      return Promise.resolve([[], null]);
    }
    void args;
    return Promise.resolve(null);
  }),
);

vi.mock('@tauri-apps/api/core', () => ({
  invoke: invokeSpy,
  convertFileSrc: (path: string) => path,
}));
vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async () => () => {}),
  emit: vi.fn(async () => {}),
}));
vi.mock('../services/platformSearch', () => ({
  searchPlatforms: vi.fn(async (_q: string, _platforms: string[], onBatch: (b: unknown) => void) => {
    onBatch({
      provider: 'twitch',
      streams: [
        {
          id: 'u1',
          user_id: 'u1',
          user_login: 'justchattingfan',
          user_name: 'JustChattingFan',
          game_id: '509658',
          game_name: 'Just Chatting',
          title: 'Hanging out',
          viewer_count: 150,
          started_at: '2026-12-17T00:00:00Z',
          thumbnail_url: 'https://art.test/thumb-{width}x{height}.jpg',
          is_live: true,
          provider: 'twitch',
          tags: [],
        },
      ],
    });
  }),
  mergeSearchBatches: (_platforms: string[], found: Map<string, { streams: unknown[] }>) =>
    [...found.values()].flatMap((b) => b.streams),
}));
vi.mock('../utils/platform', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  IS_MOBILE: false,
  IS_LINUX: false,
  IS_MAIN_WINDOW: true,
  isMainWindow: () => true,
}));

import Home from './Home';
import { useAppStore } from '../stores/AppStore';

describe('SN-850: Home search shows matching categories alongside channels', () => {
  const storage = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => storage.get(k) ?? null,
      setItem: (k: string, v: string) => storage.set(k, String(v)),
      removeItem: (k: string) => storage.delete(k),
      clear: () => storage.clear(),
    },
  });

  let host: HTMLDivElement;
  let navSlot: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    storage.clear();
    invokeSpy.mockClear();
    navSlot = document.createElement('div');
    navSlot.id = 'sn-nav-slot';
    document.body.appendChild(navSlot);
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    host.remove();
    navSlot.remove();
  });

  it('surfaces matching categories above channels when searching "just chatting" from Following', async () => {
    useAppStore.setState({
      isHomeActive: true,
      isAuthenticated: true,
      activePlatform: 'twitch',
      homeActiveTab: 'following',
      homeSelectedCategory: null,
      homeProviderCategory: null,
    });

    await act(async () => {
      root.render(createElement(Home));
    });

    const searchBtn = navSlot.querySelector<HTMLButtonElement>('button[aria-label*="categories"]');
    expect(searchBtn).toBeTruthy();

    await act(async () => {
      searchBtn!.click();
    });

    const input = navSlot.querySelector<HTMLInputElement>('input[type="text"]');
    expect(input).toBeTruthy();

    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    await act(async () => {
      setter.call(input, 'just chatting');
      input!.dispatchEvent(new Event('input', { bubbles: true }));
    });

    await act(async () => {
      input!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });

    expect(invokeSpy).toHaveBeenCalledWith('search_categories', { query: 'just chatting', limit: 12 });

    const shelf = host.querySelector<HTMLElement>('[data-search-categories-shelf]');
    expect(shelf).toBeTruthy();
    expect(shelf!.textContent).toContain('Just Chatting');
    expect(host.textContent).toContain('JustChattingFan');

    // Clicking the category card opens that category directly.
    const catCard = shelf!.querySelector<HTMLElement>('.media-card');
    expect(catCard).toBeTruthy();
    await act(async () => {
      catCard!.click();
    });
    expect(useAppStore.getState().homeActiveTab).toBe('category');
    expect(useAppStore.getState().homeSelectedCategory?.name).toBe('Just Chatting');
  });

  it('respects an explicit Channels pill pick by skipping category lookup', async () => {
    useAppStore.setState({
      isHomeActive: true,
      isAuthenticated: true,
      activePlatform: 'twitch',
      homeActiveTab: 'following',
      homeSelectedCategory: null,
      homeProviderCategory: null,
    });

    await act(async () => {
      root.render(createElement(Home));
    });

    const searchBtn = navSlot.querySelector<HTMLButtonElement>('button[aria-label*="categories"]');
    await act(async () => {
      searchBtn!.click();
    });

    const input = navSlot.querySelector<HTMLInputElement>('input[type="text"]');
    await act(async () => {
      input!.focus();
      input!.dispatchEvent(new FocusEvent('focus', { bubbles: true }));
    });

    const pills = [...document.body.querySelectorAll<HTMLButtonElement>('[data-search-pills] button')];
    const allPill = pills.find((b) => b.textContent?.trim() === 'All');
    const channelsPill = pills.find((b) => b.textContent?.trim() === 'Channels');
    expect(allPill?.getAttribute('aria-pressed')).toBe('true');
    expect(channelsPill).toBeTruthy();
    await act(async () => {
      channelsPill!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    });
    expect(channelsPill?.getAttribute('aria-pressed')).toBe('true');
    expect(allPill?.getAttribute('aria-pressed')).toBe('false');

    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    await act(async () => {
      setter.call(input, 'just chatting');
      input!.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => {
      input!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });

    expect(invokeSpy).not.toHaveBeenCalledWith('search_categories', expect.anything());
    expect(host.querySelector('[data-search-categories-shelf]')).toBeNull();
    expect(host.textContent).toContain('JustChattingFan');

    // Clicking back into the search input reopens the pills; picking All restores combined search.
    await act(async () => {
      input!.click();
    });
    const allPillAgain = [...document.body.querySelectorAll<HTMLButtonElement>('[data-search-pills] button')].find(
      (b) => b.textContent?.trim() === 'All',
    );
    expect(allPillAgain).toBeTruthy();
    await act(async () => {
      allPillAgain!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    });
    await act(async () => {
      input!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });
    expect(invokeSpy).toHaveBeenCalledWith('search_categories', { query: 'just chatting', limit: 12 });
    expect(host.querySelector('[data-search-categories-shelf]')?.textContent).toContain('Just Chatting');
  });

  it('keeps matching categories visible even if channel search fails', async () => {
    const platformSearch = await import('../services/platformSearch');
    vi.mocked(platformSearch.searchPlatforms).mockRejectedValueOnce(new Error('network blip'));

    useAppStore.setState({
      isHomeActive: true,
      isAuthenticated: true,
      activePlatform: 'twitch',
      homeActiveTab: 'following',
      homeSelectedCategory: null,
      homeProviderCategory: null,
    });

    await act(async () => {
      root.render(createElement(Home));
    });

    const searchBtn = navSlot.querySelector<HTMLButtonElement>('button[aria-label*="categories"]');
    await act(async () => {
      searchBtn!.click();
    });
    const input = navSlot.querySelector<HTMLInputElement>('input[type="text"]');
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    await act(async () => {
      setter.call(input, 'just chatting');
      input!.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => {
      input!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });

    const shelf = host.querySelector<HTMLElement>('[data-search-categories-shelf]');
    expect(shelf).toBeTruthy();
    expect(shelf!.textContent).toContain('Just Chatting');
  });
});
