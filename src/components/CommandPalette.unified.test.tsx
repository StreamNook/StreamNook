// @vitest-environment happy-dom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const storageBacking = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (k: string) => storageBacking.get(k) ?? null,
    setItem: (k: string, v: string) => {
      storageBacking.set(k, String(v));
    },
    removeItem: (k: string) => {
      storageBacking.delete(k);
    },
    clear: () => {
      storageBacking.clear();
    },
  },
});

const mocks = vi.hoisted(() => ({
  invoke: vi.fn((..._args: unknown[]): Promise<unknown> => Promise.resolve(null)),
  isMainWindow: false,
  openStreamInMultiNook: vi.fn(),
}));

vi.mock('@tauri-apps/api/core', () => ({
  invoke: (...a: unknown[]) => mocks.invoke(...a) ?? Promise.resolve(null),
}));
vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(() => Promise.resolve(() => {})),
}));
vi.mock('framer-motion', () => ({
  AnimatePresence: ({ children }: { children: React.ReactNode }) => children,
  motion: {
    div: ({ children, ...props }: React.HTMLAttributes<HTMLDivElement>) => React.createElement('div', props, children),
  },
}));
vi.mock('../utils/platform', async (orig) => {
  const actual = await orig<typeof import('../utils/platform')>();
  return {
    ...actual,
    isMainWindow: () => mocks.isMainWindow,
  };
});
vi.mock('../utils/openInMultiNook', () => ({
  openStreamInMultiNook: (...a: unknown[]) => mocks.openStreamInMultiNook(...a),
}));

import { useAppStore } from '../stores/AppStore';
import { useContextMenuStore } from '../stores/contextMenuStore';
import { useSnippetStore } from '../stores/snippetStore';
import {
  enrichStreamerDescription,
  loadRecentChannels,
  loadRecentCommandIds,
} from '../utils/commandPaletteSources';
import CommandPalette from './CommandPalette';
import { StreamContextMenu } from './StreamContextMenu';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const liveTwitchStream = {
  id: '101',
  user_id: '26490481',
  user_login: 'summit1g',
  user_name: 'summit1g',
  title: 'Late night stream',
  viewer_count: 9200,
  game_name: 'Escape from Tarkov',
  thumbnail_url: 'https://static-cdn.jtvnw.net/previews-ttv/live_user_summit1g-{width}x{height}.jpg',
  started_at: '2026-12-10T10:00:00Z',
  broadcaster_type: 'partner',
  profile_image_url: 'https://static-cdn.jtvnw.net/jtv_user_pictures/summit.png',
  is_live: true,
};

describe('CommandPalette unified overhaul', () => {
  let host: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;

  beforeEach(() => {
    vi.useFakeTimers();
    storageBacking.clear();
    mocks.invoke.mockReset();
    mocks.invoke.mockResolvedValue(null);
    mocks.isMainWindow = false;
    mocks.openStreamInMultiNook.mockReset();
    useAppStore.setState({
      isCommandPaletteOpen: false,
      commandPaletteSeed: '',
      commandPaletteOpenedAt: 1,
      followedStreams: [],
      currentStream: null,
    });
    useContextMenuStore.getState().closeMenu();
    useSnippetStore.setState({ customSnippets: [], favoriteIds: new Set(), aliases: new Map() });
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    host.remove();
    useAppStore.setState({
      isCommandPaletteOpen: false,
      commandPaletteSeed: '',
      followedStreams: [],
      currentStream: null,
    });
    useContextMenuStore.getState().closeMenu();
    useSnippetStore.setState({ customSnippets: [], favoriteIds: new Set(), aliases: new Map() });
    vi.useRealTimers();
  });

  it('exposes full dialog/combobox/listbox ARIA and renders zero nested buttons inside option rows', async () => {
    mocks.isMainWindow = true;
    useAppStore.setState({
      followedStreams: [liveTwitchStream],
      isCommandPaletteOpen: true,
      commandPaletteSeed: 'summit1g',
      commandPaletteOpenedAt: 123,
    });

    await act(async () => {
      root.render(React.createElement(CommandPalette));
    });

    const dialog = document.body.querySelector('[role="dialog"]');
    expect(dialog).not.toBeNull();
    expect(host.querySelector('[role="dialog"]')).toBeNull();
    expect(dialog?.getAttribute('aria-modal')).toBe('true');
    expect(dialog?.parentElement?.className).toContain('z-[var(--sn-z-command-palette)]');

    const input = document.body.querySelector('input[role="combobox"]');
    const listbox = document.body.querySelector('[role="listbox"]');
    expect(input).not.toBeNull();
    expect(listbox).not.toBeNull();
    expect(input?.getAttribute('aria-controls')).toBe(listbox?.getAttribute('id'));
    expect(input?.getAttribute('aria-expanded')).toBe('true');

    const options = Array.from(document.body.querySelectorAll('[role="option"]'));
    expect(options.length).toBeGreaterThan(0);
    for (const opt of options) {
      expect(opt.tagName).toBe('DIV');
      expect(opt.getAttribute('tabindex')).toBe('-1');
    }
    expect(document.body.querySelector('button button')).toBeNull();
  });

  it('renders true X SVG on social link rows and zero single-letter tiles on static/settings/tips rows', async () => {
    mocks.invoke.mockImplementation(async (cmd: unknown) => {
      if (cmd === 'get_channel_about_data') {
        return {
          description: 'Streamer bio',
          social_links: [
            { name: 'twitter', title: 'X', url: 'https://x.com/summit1g', platform: 'x', card: false },
          ],
        };
      }
      return null;
    });

    await enrichStreamerDescription(liveTwitchStream.user_id, liveTwitchStream.user_login);

    useAppStore.setState({
      currentStream: liveTwitchStream,
      isCommandPaletteOpen: true,
      commandPaletteSeed: '',
      commandPaletteOpenedAt: 123,
    });

    await act(async () => {
      root.render(React.createElement(CommandPalette));
    });

    const xPath = document.body.querySelector('svg path[d^="M18.901 1.153"]');
    expect(xPath).not.toBeNull();

    const options = Array.from(document.body.querySelectorAll('[role="option"]'));
    expect(options.length).toBeGreaterThan(5);
    for (const opt of options) {
      const hasGraphic = opt.querySelector('svg, img') !== null;
      expect(hasGraphic).toBe(true);
    }
  });

  it('shows Searching channels loading state instead of No results and ignores stale responses', async () => {
    let resolveSlow!: (v: unknown) => void;
    let resolveFast!: (v: unknown) => void;

    mocks.invoke.mockImplementation((cmd: unknown, rawArgs?: unknown) => {
      const args = rawArgs as { query?: string } | undefined;
      if (cmd === 'search_channels') {
        if (args?.query === 'zzzzslow') {
          return new Promise((r) => {
            resolveSlow = r;
          });
        }
        if (args?.query === 'zzzzfast') {
          return new Promise((r) => {
            resolveFast = r;
          });
        }
        return Promise.resolve([]);
      }
      return Promise.resolve(null);
    });

    useAppStore.setState({
      isCommandPaletteOpen: true,
      commandPaletteSeed: 'zzzzslow',
      commandPaletteOpenedAt: 123,
    });

    await act(async () => {
      root.render(React.createElement(CommandPalette));
    });

    expect(document.body.textContent).toContain('Searching channels…');
    expect(document.body.textContent).not.toContain('No results');

    await act(async () => {
      vi.advanceTimersByTime(260);
    });

    const input = document.body.querySelector('input[role="combobox"]') as HTMLInputElement;
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setter?.call(input, 'zzzzfast');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });

    await act(async () => {
      vi.advanceTimersByTime(260);
    });

    await act(async () => {
      resolveFast([
        {
          ...liveTwitchStream,
          user_id: '2',
          user_login: 'zzzzfastguy',
          user_name: 'zzzzfastguy',
        },
      ]);
      await Promise.resolve();
    });

    expect(document.body.textContent).toContain('zzzzfastguy');

    await act(async () => {
      resolveSlow([
        {
          ...liveTwitchStream,
          user_id: '3',
          user_login: 'zzzzslowguy',
          user_name: 'zzzzslowguy',
        },
      ]);
      await Promise.resolve();
    });

    expect(document.body.textContent).toContain('zzzzfastguy');
    expect(document.body.textContent).not.toContain('zzzzslowguy');
  });

  it('gates Ctrl+Enter MultiNook dispatch and footer hint on isMainWindow()', async () => {
    mocks.isMainWindow = true;
    useAppStore.setState({
      followedStreams: [liveTwitchStream],
      isCommandPaletteOpen: true,
      commandPaletteSeed: 'summit1g',
      commandPaletteOpenedAt: 123,
    });

    await act(async () => {
      root.render(React.createElement(CommandPalette));
    });

    expect(document.body.textContent).toContain('MultiNook');
    expect(document.body.querySelector('button[aria-label="Add to MultiNook"]')).not.toBeNull();

    const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement;
    await act(async () => {
      dialog.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true, cancelable: true }),
      );
      await Promise.resolve();
    });

    expect(mocks.openStreamInMultiNook).toHaveBeenCalledTimes(1);

    mocks.openStreamInMultiNook.mockReset();
    mocks.isMainWindow = false;
    await act(async () => {
      useAppStore.setState({
        followedStreams: [liveTwitchStream],
        currentStream: null,
        isCommandPaletteOpen: true,
        commandPaletteSeed: 'summit1g',
        commandPaletteOpenedAt: 124,
      });
      root.render(React.createElement(CommandPalette));
    });

    expect(document.body.textContent).not.toContain('MultiNook');
    expect(document.body.querySelector('button[aria-label="Add to MultiNook"]')).toBeNull();

    const nonMainDialog = document.body.querySelector('[role="dialog"]') as HTMLElement;
    await act(async () => {
      nonMainDialog.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true, cancelable: true }),
      );
      await Promise.resolve();
    });

    expect(mocks.openStreamInMultiNook).not.toHaveBeenCalled();
  });

  it('dedupes Recent stream.* and streamer.* pairs for the same channel while live and offline', async () => {
    mocks.invoke.mockImplementation((cmd: unknown) => {
      if (cmd === 'search_channels') {
        return Promise.resolve([{ ...liveTwitchStream, is_live: false, viewer_count: 0, started_at: '' }]);
      }
      return Promise.resolve(null);
    });

    const summitOptions = () =>
      Array.from(document.body.querySelectorAll('[role="option"]')).filter((el) => el.textContent?.includes('summit1g'));

    const openPalette = async (
      followedStreams: (typeof liveTwitchStream)[],
      seed: string,
      openedAt: number,
    ) => {
      await act(async () => {
        useAppStore.setState({ isCommandPaletteOpen: false });
      });
      await act(async () => {
        useAppStore.setState({
          followedStreams,
          currentStream: null,
          isCommandPaletteOpen: true,
          commandPaletteSeed: seed,
          commandPaletteOpenedAt: openedAt,
        });
        root.render(React.createElement(CommandPalette));
      });
    };

    await openPalette([], 'summit1g', 201);
    await act(async () => {
      vi.advanceTimersByTime(260);
      await Promise.resolve();
    });

    const searchedRow = summitOptions()[0] as HTMLElement | undefined;
    expect(searchedRow).toBeDefined();
    await act(async () => {
      searchedRow?.click();
      await Promise.resolve();
    });
    expect(loadRecentCommandIds()).toEqual(['streamer.26490481']);

    await openPalette([liveTwitchStream], '', 202);
    const upgradedRow = summitOptions()[0] as HTMLElement | undefined;
    expect(summitOptions()).toHaveLength(1);
    expect(upgradedRow?.textContent).toContain('watching');
    await act(async () => {
      upgradedRow?.click();
      await Promise.resolve();
    });

    expect(loadRecentCommandIds()).toEqual(['stream.26490481', 'streamer.26490481']);
    expect(loadRecentChannels()).toHaveLength(1);

    await openPalette([liveTwitchStream], '', 203);
    expect(summitOptions()).toHaveLength(1);

    await openPalette([], '', 204);
    expect(summitOptions()).toHaveLength(1);

    await openPalette([], 'summit1g', 205);
    await act(async () => {
      vi.advanceTimersByTime(260);
      await Promise.resolve();
    });

    const searchedAgainRow = summitOptions()[0] as HTMLElement | undefined;
    expect(searchedAgainRow).toBeDefined();
    await act(async () => {
      searchedAgainRow?.click();
      await Promise.resolve();
    });
    expect(loadRecentCommandIds()).toEqual(['streamer.26490481', 'stream.26490481']);

    await openPalette([liveTwitchStream], '', 206);
    expect(summitOptions()).toHaveLength(1);
  });

  it('keeps palette open on tip.search without writing recents and closes on window-level Escape capture', async () => {
    useAppStore.setState({
      isCommandPaletteOpen: true,
      commandPaletteSeed: '',
      commandPaletteOpenedAt: 300,
    });

    await act(async () => {
      root.render(React.createElement(CommandPalette));
    });

    const tipRow = Array.from(document.body.querySelectorAll('[role="option"]')).find((el) =>
      el.textContent?.includes('Search for a streamer or game'),
    ) as HTMLElement | undefined;
    expect(tipRow).toBeDefined();

    await act(async () => {
      tipRow?.click();
      await Promise.resolve();
    });

    expect(useAppStore.getState().isCommandPaletteOpen).toBe(true);
    expect(loadRecentCommandIds()).not.toContain('tip.search');

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    });
    expect(useAppStore.getState().isCommandPaletteOpen).toBe(false);
  });

  it('keeps activeId pinned on local exact match and user-moved selection when async remote results arrive', async () => {
    let resolveRemote!: (v: unknown) => void;
    mocks.invoke.mockImplementation((cmd: unknown) => {
      if (cmd === 'search_channels') {
        return new Promise((r) => {
          resolveRemote = r;
        });
      }
      return Promise.resolve(null);
    });

    useAppStore.setState({
      isCommandPaletteOpen: true,
      commandPaletteSeed: 'chat',
      commandPaletteOpenedAt: 301,
    });

    await act(async () => {
      root.render(React.createElement(CommandPalette));
    });

    const selectedBefore = document.body.querySelector('[role="option"][aria-selected="true"]');
    expect(selectedBefore?.textContent).toContain('Chat');

    await act(async () => {
      vi.advanceTimersByTime(260);
    });

    await act(async () => {
      resolveRemote([
        {
          ...liveTwitchStream,
          user_id: '777',
          user_login: 'chat',
          user_name: 'chat',
          is_live: true,
          viewer_count: 5000,
        },
      ]);
      await Promise.resolve();
    });

    const optionsAfter = Array.from(document.body.querySelectorAll('[role="option"]'));
    expect(optionsAfter[0]?.textContent).toContain('chat');
    const selectedAfter = document.body.querySelector('[role="option"][aria-selected="true"]');
    expect(selectedAfter?.textContent).toContain('Chat');
    expect(selectedAfter).not.toBe(optionsAfter[0]);

    const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement;
    const input = document.body.querySelector('input[role="combobox"]') as HTMLInputElement;
    let resolveMoved!: (v: unknown) => void;
    mocks.invoke.mockImplementation((cmd: unknown) => {
      if (cmd === 'search_channels') {
        return new Promise((r) => {
          resolveMoved = r;
        });
      }
      return Promise.resolve(null);
    });

    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setter?.call(input, 'sett');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });

    await act(async () => {
      dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
    });

    const movedBefore = document.body.querySelector('[role="option"][aria-selected="true"]')?.textContent;
    expect(movedBefore).toBeTruthy();

    await act(async () => {
      vi.advanceTimersByTime(260);
    });

    await act(async () => {
      resolveMoved([
        {
          ...liveTwitchStream,
          user_id: '888',
          user_login: 'sett',
          user_name: 'sett',
          is_live: true,
          viewer_count: 9000,
        },
      ]);
      await Promise.resolve();
    });

    const movedAfter = document.body.querySelector('[role="option"][aria-selected="true"]')?.textContent;
    expect(movedAfter).toBe(movedBefore);
  });

  it('orders sections by sectionMatchTier so offline squat handles and partial aliases never outrank stronger matches', async () => {
    const sectionHeaders = () =>
      Array.from(document.body.querySelectorAll('[role="listbox"] > div')).map((el) =>
        el.querySelector('span.truncate')?.textContent?.trim(),
      );

    const offlineSquat = (login: string) => ({
      ...liveTwitchStream,
      user_id: `off-${login}`,
      user_login: login,
      user_name: login,
      is_live: false,
      viewer_count: 0,
      started_at: '',
    });

    const openWithQuery = async (seed: string, followed: (typeof liveTwitchStream)[] = []) => {
      await act(async () => {
        useAppStore.setState({ isCommandPaletteOpen: false });
      });
      await act(async () => {
        useAppStore.setState({
          followedStreams: followed,
          isCommandPaletteOpen: true,
          commandPaletteSeed: seed,
          commandPaletteOpenedAt: Date.now(),
        });
        root.render(React.createElement(CommandPalette));
      });
      await act(async () => {
        vi.advanceTimersByTime(400);
        await Promise.resolve();
        await Promise.resolve();
      });
    };

    mocks.invoke.mockImplementation((cmd: unknown, rawArgs?: unknown) => {
      const q = (rawArgs as { query?: string } | undefined)?.query ?? '';
      if (cmd === 'search_channels') {
        if (q === 'sum') return Promise.resolve([offlineSquat('sum1')]);
        if (q === 'appe') return Promise.resolve([offlineSquat('appe1')]);
        if (q === 'valo') return Promise.resolve([offlineSquat('valo1')]);
        return Promise.resolve([]);
      }
      if (cmd === 'search_categories' && q === 'valo') {
        return Promise.resolve([{ id: '516575', name: 'VALORANT', box_art_url: '' }]);
      }
      if (cmd === 'search_stream_tags') {
        return Promise.resolve({ labels: [] });
      }
      return Promise.resolve(null);
    });

    await openWithQuery('sum', [liveTwitchStream]);
    const sumHeaders = sectionHeaders();
    expect(sumHeaders).toContain('Streamers');
    expect(sumHeaders[0]).toBe('Followed Channels');

    await openWithQuery('appe');
    const appeHeaders = sectionHeaders();
    expect(appeHeaders).toContain('Streamers');
    expect(appeHeaders[0]).toBe('Settings');

    useSnippetStore.setState({
      customSnippets: [
        {
          id: 'custom.chatting',
          title: 'Chatting emote',
          category: 'Classic',
          content: 'chatting',
          keywords: 'chatting',
          custom: true,
        },
      ],
      aliases: new Map([['custom.chatting', 'chatting']]),
    });
    await openWithQuery('chat');
    const chatHeaders = sectionHeaders();
    expect(chatHeaders).toContain('Snippets');
    expect(chatHeaders[0]).toBe('Settings');

    useSnippetStore.setState({ customSnippets: [], favoriteIds: new Set(), aliases: new Map() });
    await openWithQuery('valo');
    const valoHeaders = sectionHeaders();
    expect(valoHeaders).toContain('Streamers');
    expect(valoHeaders[0]).toBe('Categories');
  });

  it('yields Escape to open StreamContextMenu on --sn-z-context-menu and clears stale menus on palette transitions', async () => {
    useAppStore.setState({
      isCommandPaletteOpen: true,
      commandPaletteSeed: '',
      commandPaletteOpenedAt: 400,
    });

    await act(async () => {
      root.render(
        React.createElement(
          React.Fragment,
          null,
          React.createElement(CommandPalette),
          React.createElement(StreamContextMenu),
        ),
      );
    });

    const input = document.body.querySelector('input[role="combobox"]') as HTMLInputElement;
    expect(input).not.toBeNull();

    await act(async () => {
      useContextMenuStore.setState({
        isOpen: true,
        x: 120,
        y: 120,
        menuType: 'input',
        inputElement: input,
        stream: null,
        selectionText: null,
      });
    });

    const menuBackdrop = document.body.querySelector('.z-\\[var\\(--sn-z-context-menu\\)\\]');
    expect(menuBackdrop).not.toBeNull();
    expect(host.querySelector('.z-\\[var\\(--sn-z-context-menu\\)\\]')).toBeNull();

    await act(async () => {
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    });
    expect(useContextMenuStore.getState().isOpen).toBe(false);
    expect(useAppStore.getState().isCommandPaletteOpen).toBe(true);

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    });
    expect(useAppStore.getState().isCommandPaletteOpen).toBe(false);

    await act(async () => {
      useContextMenuStore.setState({ isOpen: true, menuType: 'selection', selectionText: 'hi' });
      useAppStore.getState().openCommandPalette();
    });
    expect(useContextMenuStore.getState().isOpen).toBe(false);

    await act(async () => {
      useContextMenuStore.setState({ isOpen: true, menuType: 'selection', selectionText: 'hi' });
      useAppStore.getState().closeCommandPalette();
    });
    expect(useContextMenuStore.getState().isOpen).toBe(false);

    await act(async () => {
      useContextMenuStore.setState({ isOpen: true, menuType: 'selection', selectionText: 'hi' });
      useAppStore.getState().toggleCommandPalette();
    });
    expect(useContextMenuStore.getState().isOpen).toBe(false);
  });
});
