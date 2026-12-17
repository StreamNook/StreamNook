// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MotionGlobalConfig } from 'framer-motion';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';

MotionGlobalConfig.skipAnimations = true;
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn((cmd: string) => {
    if (cmd === 'get_streams_by_game' || cmd === 'get_streams_by_game_name') return Promise.resolve([[], null]);
    if (cmd === 'get_top_games') return Promise.resolve([[], null]);
    if (cmd === 'get_category_info') return Promise.resolve(null);
    if (cmd === 'provider_directory') return Promise.resolve({ streams: [], has_more: false });
    if (cmd === 'provider_categories') return Promise.resolve([]);
    return Promise.resolve(null);
  }),
  convertFileSrc: (path: string) => path,
}));
vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async () => () => {}),
  emit: vi.fn(async () => {}),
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

describe('SN-713: Back to category button stays sticky while scrolling', () => {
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
  let root: Root;

  beforeEach(() => {
    storage.clear();
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    host.remove();
  });

  it('renders a sticky Back button in the Twitch category header that navigates back to browse', async () => {
    useAppStore.setState({
      isHomeActive: true,
      activePlatform: 'twitch',
      homeActiveTab: 'category',
      homeSelectedCategory: { id: '509658', name: 'Just Chatting', box_art_url: '' },
      homeProviderCategory: null,
    });

    await act(async () => {
      root.render(createElement(Home));
    });

    const stickyHeader = host.querySelector<HTMLElement>('[data-category-sticky-header]');
    expect(stickyHeader).toBeTruthy();
    expect(stickyHeader!.className).toContain('sticky');

    const backBtn = stickyHeader!.querySelector<HTMLButtonElement>('[data-category-sticky-back]');
    expect(backBtn).toBeTruthy();
    expect(backBtn!.getAttribute('aria-label')).toBe('Back to browse');

    await act(async () => {
      backBtn!.click();
    });
    expect(useAppStore.getState().homeActiveTab).toBe('browse');
  });

  it('keeps the provider category All categories back bar sticky while scrolling', async () => {
    useAppStore.setState({
      isHomeActive: true,
      activePlatform: 'kick',
      homeActiveTab: 'browse',
      homeSelectedCategory: null,
      homeProviderCategory: {
        provider: 'kick',
        id: 'just-chatting',
        name: 'Just Chatting',
        thumbnail: '',
        viewer_count: 1200,
        channel_count: 10,
      },
    });

    await act(async () => {
      root.render(createElement(Home));
    });

    const stickyBar = host.querySelector<HTMLElement>('[data-provider-category-sticky]');
    expect(stickyBar).toBeTruthy();
    expect(stickyBar!.className).toContain('sticky');

    const backBtn = stickyBar!.querySelector<HTMLButtonElement>('button');
    expect(backBtn).toBeTruthy();
    await act(async () => {
      backBtn!.click();
    });
    expect(useAppStore.getState().homeProviderCategory).toBeNull();
  });
});
