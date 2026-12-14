// @vitest-environment happy-dom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  resolveAvatar: vi.fn(),
  getCachedAvatar: vi.fn(),
  useProfilePicture: vi.fn(),
  isAuthenticated: true,
}));

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(() => Promise.resolve(null)) }));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(() => Promise.resolve(() => {})) }));
vi.mock('../../utils/avatarCache', () => ({
  getCachedAvatar: (...a: unknown[]) => mocks.getCachedAvatar(...a),
  resolveAvatar: (...a: unknown[]) => mocks.resolveAvatar(...a),
}));
vi.mock('../../hooks/useProfilePicture', () => ({
  useProfilePicture: (...a: unknown[]) => mocks.useProfilePicture(...a),
}));
vi.mock('../../stores/AppStore', () => ({
  useAppStore: Object.assign(
    (selector: (s: { settings: Record<string, unknown> }) => unknown) => selector({ settings: {} }),
    {
      getState: () => ({
        isAuthenticated: mocks.isAuthenticated,
        settings: {},
      }),
    },
  ),
}));

import type { PaletteItem } from '../../utils/commandPaletteSources';
import { PaletteRowIcon } from './PaletteRowIcon';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const baseItem = (over: Partial<PaletteItem>): PaletteItem => ({
  id: 'test.row',
  section: 'Quick Actions',
  title: 'Test Row',
  run: () => {},
  ...over,
});

describe('PaletteRowIcon', () => {
  let host: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;

  beforeEach(() => {
    vi.useFakeTimers();
    mocks.resolveAvatar.mockReset();
    mocks.getCachedAvatar.mockReset();
    mocks.getCachedAvatar.mockReturnValue(null);
    mocks.useProfilePicture.mockReset();
    mocks.useProfilePicture.mockReturnValue(null);
    mocks.isAuthenticated = true;
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    host.remove();
    vi.useRealTimers();
  });

  it('renders the true X SVG path from SocialLogo instead of a single-letter tile', () => {
    act(() => {
      root.render(
        React.createElement(PaletteRowIcon, {
          item: baseItem({
            title: 'Open shroud on X',
            icon: { kind: 'social', platform: 'x' },
          }),
        }),
      );
    });

    const path = host.querySelector('svg path');
    expect(path).not.toBeNull();
    expect(path?.getAttribute('d')).toContain('M18.901 1.153');
    expect(host.textContent?.trim()).toBe('');
  });

  it('delegates social kick to ProviderMark and adds light-theme contrast class on linktree path', () => {
    act(() => {
      root.render(
        React.createElement(PaletteRowIcon, {
          item: baseItem({ icon: { kind: 'social', platform: 'kick' } }),
        }),
      );
    });
    expect(host.querySelector('img')).not.toBeNull();

    act(() => {
      root.render(
        React.createElement(PaletteRowIcon, {
          item: baseItem({ icon: { kind: 'social', platform: 'linktree' } }),
        }),
      );
    });
    const path = host.querySelector('svg path');
    expect(path?.getAttribute('class')).toContain('[html[data-theme-tone=light]_&]:text-[#168A3E]');
  });

  it('renders ProviderMark for provider icons and logo image for streamnook', () => {
    act(() => {
      root.render(
        React.createElement(PaletteRowIcon, {
          item: baseItem({ icon: { kind: 'provider', provider: 'twitch' } }),
        }),
      );
    });
    expect(host.querySelector('img')).not.toBeNull();

    act(() => {
      root.render(
        React.createElement(PaletteRowIcon, {
          item: baseItem({ icon: { kind: 'streamnook' } }),
        }),
      );
    });
    expect(host.querySelector('img')).not.toBeNull();
  });

  it('renders 3:4 category box art, falls back to Gamepad2 on error, and draws purple Drops micro-badge', () => {
    act(() => {
      root.render(
        React.createElement(PaletteRowIcon, {
          item: baseItem({
            section: 'Categories',
            icon: {
              kind: 'category',
              boxArtUrl: 'https://static-cdn.jtvnw.net/ttv-boxart/516575-104x144.jpg',
              badge: 'drops',
            },
          }),
        }),
      );
    });

    const img = host.querySelector('img');
    expect(img).not.toBeNull();
    expect(img?.getAttribute('src')).toContain('-104x144.jpg');
    const dropsPill = host.querySelector('span[class*="bg-[#9146FF]"]');
    expect(dropsPill).not.toBeNull();

    act(() => {
      img?.dispatchEvent(new Event('error'));
    });

    expect(host.querySelector('img')).toBeNull();
    expect(host.querySelector('svg')).not.toBeNull();
  });

  it('debounces Twitch chatter avatar lookup by 200ms and skips lookup for non-Twitch chatters', async () => {
    mocks.resolveAvatar.mockResolvedValue('https://cdn.example.com/alice.png');

    act(() => {
      root.render(
        React.createElement(PaletteRowIcon, {
          item: baseItem({
            section: 'Recent Chatters',
            icon: {
              kind: 'person',
              twitchLogin: 'alice',
              fallbackInitial: 'A',
            },
          }),
        }),
      );
    });

    expect(mocks.resolveAvatar).not.toHaveBeenCalled();
    expect(host.textContent).toBe('A');

    await act(async () => {
      vi.advanceTimersByTime(200);
    });

    expect(mocks.resolveAvatar).toHaveBeenCalledWith('alice');
    expect(host.querySelector('img')?.getAttribute('src')).toBe('https://cdn.example.com/alice.png');

    mocks.resolveAvatar.mockReset();
    act(() => {
      root.render(
        React.createElement(PaletteRowIcon, {
          item: baseItem({
            section: 'Recent Chatters',
            icon: {
              kind: 'person',
              sevenTvId: 'kick:123',
              fallbackInitial: 'K',
            },
          }),
        }),
      );
    });
    await act(async () => {
      vi.advanceTimersByTime(300);
    });
    expect(mocks.resolveAvatar).not.toHaveBeenCalled();
  });

  it('falls back to round initial when a 7TV-only person avatar fails to load', () => {
    mocks.useProfilePicture.mockReturnValue({
      id: 'pic1',
      still: [{ url: 'https://cdn.7tv.app/user/abc/1x.webp', scale: 1 }],
      animated: [],
    });

    act(() => {
      root.render(
        React.createElement(PaletteRowIcon, {
          item: baseItem({
            section: 'Recent Chatters',
            icon: {
              kind: 'person',
              sevenTvId: '12345',
              fallbackInitial: 'Z',
            },
          }),
        }),
      );
    });

    const img = host.querySelector('img');
    expect(img).not.toBeNull();
    act(() => {
      img?.dispatchEvent(new Event('error'));
    });
    expect(host.querySelector('img')).toBeNull();
    expect(host.textContent).toBe('Z');
  });

  it('renders Lucide icons and Puzzle fallback with zero single-letter tiles', () => {
    act(() => {
      root.render(
        React.createElement(PaletteRowIcon, {
          item: baseItem({ icon: { kind: 'lucide', name: 'settings' } }),
        }),
      );
    });
    expect(host.querySelector('svg')).not.toBeNull();
    expect(host.textContent?.trim()).toBe('');

    act(() => {
      root.render(
        React.createElement(PaletteRowIcon, {
          item: baseItem({ title: 'Untyped Plugin Row', initial: 'U', icon: undefined }),
        }),
      );
    });
    expect(host.querySelector('svg')).not.toBeNull();
    expect(host.textContent?.trim()).toBe('');
  });
});
