// @vitest-environment happy-dom
import { act, forwardRef, type CSSProperties, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const hoisted = vi.hoisted(() => ({
  isMobile: false,
  invokeMock: vi.fn<(cmd: string, args?: { tab?: string | null }) => Promise<unknown>>(async () => null),
  unlistenMock: vi.fn(),
  listeners: new Map<string, Set<() => void>>(),
}));

vi.mock('framer-motion', () => ({
  motion: {
    div: forwardRef<HTMLDivElement, { children?: ReactNode; className?: string; style?: CSSProperties }>(
      function MotionDiv({ children, className, style }, ref) {
        return (
          <div ref={ref} className={className} style={style}>
            {children}
          </div>
        );
      },
    ),
  },
}));

vi.mock('../../utils/platform', () => ({
  get IS_MOBILE() {
    return hoisted.isMobile;
  },
  IS_MAC: false,
  IMG_DECODING: 'async',
}));

vi.mock('@tauri-apps/api/core', () => ({
  invoke: (cmd: string, args?: { tab?: string | null }) => hoisted.invokeMock(cmd, args),
  convertFileSrc: (p: string) => p,
}));

vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async (event: string, cb: () => void) => {
    const set = hoisted.listeners.get(event) ?? new Set<() => void>();
    set.add(cb);
    hoisted.listeners.set(event, set);
    return () => {
      set.delete(cb);
      hoisted.unlistenMock(event);
    };
  }),
  emit: vi.fn(),
}));

vi.mock('../../services/favoriteEmoteService', () => ({
  loadFavoriteEmotes: vi.fn(async () => []),
  isFavoriteEmote: vi.fn(() => false),
  addFavoriteEmote: vi.fn(async () => {}),
  removeFavoriteEmote: vi.fn(async () => {}),
}));

vi.mock('../../services/emoteService', () => ({
  enhanceRustEmotes: (rows: unknown[]) => rows,
  getCachedEmoteUrl: () => null,
  queueEmoteForDisplayCaching: vi.fn(),
  setEmoteCacheBurst: vi.fn(),
  inlineEmoteTier: () => '2x',
  sevenTvTierUrl: (id: string) => `https://cdn.7tv.app/emote/${id}/2x.webp`,
}));

vi.mock('../../services/gifService', () => ({
  getGifPickerStatus: vi.fn(async () => ({ is_enabled: false, can_use: false })),
  searchGifs: vi.fn(async () => []),
  sendGifMessage: vi.fn(async () => ({ sent: false })),
  gifSendMessage: () => '',
}));

vi.mock('../../services/emoteMatch', () => ({
  matchEmotes: vi.fn(async () => ({ rows: [], total: 0, ready: true, counts: {} })),
  personalEmoteOverrides: vi.fn(async () => new Map()),
}));

const { invokeMock, unlistenMock, listeners } = hoisted;
import { EmotePickerPanel } from './EmotePickerPanel';

let host: HTMLDivElement;
let root: Root;

function sampleEmote(id: string, name: string) {
  return {
    id,
    name,
    url: `https://example.invalid/${id}.png`,
    provider: 'twitch',
  };
}

async function flush() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

beforeEach(() => {
  hoisted.isMobile = false;
  invokeMock.mockReset();
  invokeMock.mockImplementation(async () => null);
  unlistenMock.mockReset();
  listeners.clear();
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.clearAllMocks();
});

describe('EmotePickerPanel Recent tab and live usage refresh', () => {
  it('shows Recent before Favorites when idle, hides it during search, and hides it on TikTok', async () => {
    invokeMock.mockImplementation(async (cmd: string, args?: { tab?: string | null }) => {
      if (cmd !== 'emote_picker') return null;
      return {
        ready: true,
        tab: args?.tab ?? 'twitch',
        tabs: [
          { id: 'recent', count: 3 },
          { id: 'favorites', count: 1 },
          { id: 'twitch', count: 2 },
        ],
        sections: [],
      };
    });

    await act(async () => {
      root.render(
        <EmotePickerPanel
          open
          onClose={() => {}}
          emotes={null}
          isTwitch
          isKick={false}
          channelLogin="shroud"
          channelId="37402112"
          onInsert={() => {}}
        />,
      );
    });
    await flush();

    const tabRow = host.querySelector('.sn-emote-tabs')!;
    const recentBtn = tabRow.querySelector<HTMLButtonElement>('button[aria-label="Recent"]');
    expect(recentBtn).not.toBeNull();
    expect(recentBtn!.textContent).toContain('3');

    const buttons = Array.from(tabRow.querySelectorAll('button'));
    const recentIndex = buttons.indexOf(recentBtn!);
    const favIndex = buttons.findIndex((b) => b.textContent?.includes('★'));
    expect(recentIndex).toBe(0);
    expect(favIndex).toBe(1);

    const searchInput = host.querySelector<HTMLInputElement>('input[type="text"]')!;
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
      setter.call(searchInput, 'kappa');
      searchInput.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await flush();

    expect(host.querySelector('.sn-emote-tabs button[aria-label="Recent"]')).toBeNull();

    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
      setter.call(searchInput, '');
      searchInput.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await flush();

    expect(host.querySelector('.sn-emote-tabs button[aria-label="Recent"]')).not.toBeNull();

    await act(async () => {
      root.render(
        <EmotePickerPanel
          open
          onClose={() => {}}
          emotes={null}
          isTwitch={false}
          isKick={false}
          isYouTube={false}
          channelLogin="tiktokuser"
          onInsert={() => {}}
        />,
      );
    });
    await flush();

    expect(host.querySelector('.sn-emote-tabs button[aria-label="Recent"]')).toBeNull();
    expect(host.querySelector('.sn-emote-tabs button[aria-label="Emoji"]')).not.toBeNull();
    expect(Array.from(host.querySelectorAll('.sn-emote-tabs button')).some((b) => b.textContent?.includes('All'))).toBe(false);
  });

  it('clicking Recent requests tab recent and renders Most used and Recently used sections', async () => {
    invokeMock.mockImplementation(async (cmd: string, args?: { tab?: string | null }) => {
      if (cmd !== 'emote_picker') return null;
      if (args?.tab === 'recent') {
        return {
          ready: true,
          tab: 'recent',
          tabs: [
            { id: 'recent', count: 2 },
            { id: 'favorites', count: 0 },
            { id: 'twitch', count: 2 },
          ],
          sections: [
            {
              key: 'most_used',
              title: 'Most used',
              columns: 7,
              emotes: [sampleEmote('25', 'Kappa')],
            },
            {
              key: 'recent',
              title: 'Recently used',
              columns: 7,
              emotes: [sampleEmote('25', 'Kappa'), sampleEmote('305954156', 'PogChamp')],
            },
          ],
        };
      }
      return {
        ready: true,
        tab: args?.tab ?? 'twitch',
        tabs: [
          { id: 'recent', count: 2 },
          { id: 'favorites', count: 0 },
          { id: 'twitch', count: 2 },
        ],
        sections: [],
      };
    });

    await act(async () => {
      root.render(
        <EmotePickerPanel
          open
          onClose={() => {}}
          emotes={null}
          isTwitch
          isKick={false}
          channelLogin="shroud"
          channelId="37402112"
          onInsert={() => {}}
        />,
      );
    });
    await flush();

    const recentBtn = host.querySelector<HTMLButtonElement>('button[aria-label="Recent"]')!;
    await act(async () => {
      recentBtn.click();
    });
    await flush();

    expect(invokeMock).toHaveBeenCalledWith(
      'emote_picker',
      expect.objectContaining({ tab: 'recent' }),
    );
    const headings = Array.from(host.querySelectorAll('h3')).map((h) => h.textContent);
    expect(headings.some((h) => h?.includes('Most used'))).toBe(true);
    expect(headings.some((h) => h?.includes('Recently used'))).toBe(true);
  });

  it('shows truthful empty states for Recent and Favorites on Desktop and Mobile', async () => {
    invokeMock.mockImplementation(async (cmd: string, args?: { tab?: string | null }) => {
      if (cmd !== 'emote_picker') return null;
      return {
        ready: true,
        tab: args?.tab ?? 'twitch',
        tabs: [
          { id: 'recent', count: 0 },
          { id: 'favorites', count: 0 },
          { id: 'twitch', count: 0 },
        ],
        sections: [],
      };
    });

    await act(async () => {
      root.render(
        <EmotePickerPanel
          open
          onClose={() => {}}
          emotes={null}
          isTwitch
          isKick={false}
          channelLogin="shroud"
          channelId="37402112"
          onInsert={() => {}}
        />,
      );
    });
    await flush();

    await act(async () => {
      host.querySelector<HTMLButtonElement>('button[aria-label="Recent"]')!.click();
    });
    await flush();
    expect(host.textContent).toContain('No recent emotes yet');
    expect(host.textContent).toContain('Emotes you send in chat appear here.');

    const favBtn = Array.from(host.querySelectorAll<HTMLButtonElement>('.sn-emote-tabs button')).find((b) =>
      b.textContent?.includes('★'),
    )!;
    await act(async () => {
      favBtn.click();
    });
    await flush();
    expect(host.textContent).toContain('No favorites yet');
    expect(host.textContent).toContain('Hover an emote and click the star to save it here.');

    hoisted.isMobile = true;
    await act(async () => {
      root.render(
        <EmotePickerPanel
          open
          onClose={() => {}}
          emotes={null}
          isTwitch
          isKick={false}
          channelLogin="shroud"
          channelId="37402112"
          onInsert={() => {}}
        />,
      );
    });
    await flush();
    expect(host.textContent).toContain('No favorites yet');
    expect(host.textContent).toContain('Your favorite emotes appear here.');
    expect(host.textContent).not.toContain('Hover an emote');
  });

  it('refreshes an open picker when emote-usage-updated fires and cleans up listener on close', async () => {
    let hasUsage = false;
    invokeMock.mockImplementation(async (cmd: string, args?: { tab?: string | null }) => {
      if (cmd !== 'emote_picker') return null;
      const count = hasUsage ? 1 : 0;
      return {
        ready: true,
        tab: args?.tab ?? 'twitch',
        tabs: [
          { id: 'recent', count },
          { id: 'favorites', count: 0 },
          { id: 'twitch', count: 1 },
        ],
        sections:
          args?.tab === 'recent' && hasUsage
            ? [{ key: 'recent', title: 'Recently used', columns: 7, emotes: [sampleEmote('25', 'Kappa')] }]
            : [],
      };
    });

    await act(async () => {
      root.render(
        <EmotePickerPanel
          open
          onClose={() => {}}
          emotes={null}
          isTwitch
          isKick={false}
          channelLogin="shroud"
          channelId="37402112"
          onInsert={() => {}}
        />,
      );
    });
    await flush();

    await act(async () => {
      host.querySelector<HTMLButtonElement>('button[aria-label="Recent"]')!.click();
    });
    await flush();
    expect(host.textContent).toContain('No recent emotes yet');

    hasUsage = true;
    const before = invokeMock.mock.calls.filter(([c]) => c === 'emote_picker').length;
    await act(async () => {
      for (const cb of listeners.get('emote-usage-updated') ?? []) cb();
    });
    await flush();

    const after = invokeMock.mock.calls.filter(([c]) => c === 'emote_picker').length;
    expect(after).toBeGreaterThan(before);
    expect(host.textContent).toContain('Recently used');

    await act(async () => {
      root.render(
        <EmotePickerPanel
          open={false}
          onClose={() => {}}
          emotes={null}
          isTwitch
          isKick={false}
          channelLogin="shroud"
          channelId="37402112"
          onInsert={() => {}}
        />,
      );
    });
    await flush();
    expect(unlistenMock).toHaveBeenCalledWith('emote-usage-updated');
  });

  it('renders mobile Flame and Clock section marks on Recent and keeps desktop headers text-only', async () => {
    invokeMock.mockImplementation(async (cmd: string, args?: { tab?: string | null }) => {
      if (cmd !== 'emote_picker') return null;
      return {
        ready: true,
        tab: args?.tab ?? 'twitch',
        tabs: [
          { id: 'recent', count: 2 },
          { id: 'favorites', count: 0 },
          { id: 'twitch', count: 2 },
        ],
        sections:
          args?.tab === 'recent'
            ? [
                { key: 'most_used', title: 'Most used', columns: 7, emotes: [sampleEmote('25', 'Kappa')] },
                { key: 'recent', title: 'Recently used', columns: 7, emotes: [sampleEmote('25', 'Kappa')] },
              ]
            : [],
      };
    });

    await act(async () => {
      root.render(
        <EmotePickerPanel
          open
          onClose={() => {}}
          emotes={null}
          isTwitch
          isKick={false}
          channelLogin="shroud"
          channelId="37402112"
          onInsert={() => {}}
        />,
      );
    });
    await flush();
    await act(async () => {
      host.querySelector<HTMLButtonElement>('button[aria-label="Recent"]')!.click();
    });
    await flush();

    const desktopHeadings = Array.from(host.querySelectorAll('h3'));
    expect(desktopHeadings).toHaveLength(2);
    expect(desktopHeadings[0].querySelector('svg')).toBeNull();
    expect(desktopHeadings[1].querySelector('svg')).toBeNull();

    hoisted.isMobile = true;
    await act(async () => {
      root.render(
        <EmotePickerPanel
          open
          onClose={() => {}}
          emotes={null}
          isTwitch
          isKick={false}
          channelLogin="shroud"
          channelId="37402112"
          onInsert={() => {}}
        />,
      );
    });
    await flush();

    const mobileHeadings = Array.from(host.querySelectorAll('h3'));
    expect(mobileHeadings).toHaveLength(2);
    const flameSvg = mobileHeadings[0].querySelector('svg');
    const clockSvg = mobileHeadings[1].querySelector('svg');
    expect(flameSvg).not.toBeNull();
    expect(flameSvg!.getAttribute('class') ?? '').toContain('text-orange-400');
    expect(flameSvg!.getAttribute('class') ?? '').toContain('[html[data-theme-tone=light]_&]:text-orange-600');
    expect(clockSvg).not.toBeNull();
    expect(clockSvg!.getAttribute('class') ?? '').toContain('text-textSecondary');
  });
});
