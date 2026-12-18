// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MotionGlobalConfig } from 'framer-motion';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

MotionGlobalConfig.skipAnimations = true;
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));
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
  IMG_DECODING: 'async',
  isMainWindow: () => true,
}));
vi.mock('../bootPreload', () => ({ takePreloadedSettings: () => null }));
vi.mock('./badge/SharpBadgeImg', () => ({
  SharpBadgeImg: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));
vi.mock('../services/streamnookArt', () => ({
  getStreamnookArtVersion: () => 0,
  subscribeStreamnookArt: () => () => {},
  streamnookArtCopyOf: () => null,
  streamnookArtSrc: (url: string) => url,
  requestStreamnookArt: () => {},
}));
vi.mock('../services/assetCacheQueue', () => ({
  onAssetsCached: () => () => {},
  requestAssetCaching: () => {},
  forgetAssetRequests: () => {},
  setAssetCacheBurst: () => {},
}));
vi.mock('../utils/cacheFileUrl', () => ({
  ensureCacheFileServer: async () => {},
  awaitCacheFileServer: async () => {},
  waitsForCacheFileServer: () => false,
  isDiskCopyUrl: () => false,
  cacheFileUrl: (url: string) => url,
}));
vi.mock('./drops/ChannelPickerModal', () => ({
  default: () => <div data-testid="channel-picker" />,
}));

import { invoke } from '@tauri-apps/api/core';
import BadgeDetailOverlay from './BadgeDetailOverlay';
import type { SelectedBadge } from './BadgeDetailSlot';
import { BADGE_LOAD_FAILED_KEY, BADGE_NOT_FOUND_KEY } from '../utils/badgeLinkOpen';
import { t } from '../i18n';

const badge = {
  id: '2',
  image_url_1x: 'https://static.example/2/1',
  image_url_2x: 'https://static.example/2/2',
  image_url_4x: 'https://static.example/2/3',
  title: 'Clover 2',
  description: 'Earned by watching.',
  click_action: null,
  click_url: null,
};
const shown: NonNullable<SelectedBadge> = { kind: 'badge', badge, setId: 'clover' };
const link = (
  state: 'loading' | 'missing' | 'failed',
  read = 1,
  retry = false,
  key = 'clover/2',
): NonNullable<SelectedBadge> => ({
  kind: 'link',
  key,
  state,
  read,
  ...(retry ? { retry: true as const } : {}),
});

let host: HTMLElement;
let root: Root;
const onClose = vi.fn();
const onBack = vi.fn();
const onRetry = vi.fn();
const q = (selector: string) => host.querySelector(selector);
const text = () => host.textContent ?? '';

async function show(selected: NonNullable<SelectedBadge>) {
  await act(async () => {
    root.render(<BadgeDetailOverlay selected={selected} onClose={onClose} onBack={onBack} onRetry={onRetry} />);
  });
}
const click = (el: Element | null) => act(async () => (el as HTMLElement).click());

beforeEach(() => {
  vi.mocked(invoke).mockReset();
  vi.mocked(invoke).mockImplementation(() => new Promise(() => {}));
  onClose.mockReset();
  onBack.mockReset();
  onRetry.mockReset();
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe('BadgeDetailOverlay with a badge', () => {
  it('draws the title between Back and Close in the header, and the art in the scroll area', async () => {
    await show(shown);
    const header = q('.border-b') as HTMLElement;
    const back = header.querySelector('button[aria-label="Back to badges"]') as HTMLElement;
    const close = header.querySelector('button[aria-label="Close"]') as HTMLElement;
    const title = header.querySelector('h2') as HTMLElement;
    expect(title.textContent).toBe('Clover 2');
    expect(back.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(title.compareDocumentPosition(close) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(header.textContent).toContain('Twitch Chat Badge');
    expect(q('.custom-scrollbar img[alt="Clover 2"]')).not.toBeNull();
  });

  it('Back, Close and the backdrop call their handlers', async () => {
    await show(shown);
    await click(q('button[aria-label="Back to badges"]'));
    expect(onBack).toHaveBeenCalledTimes(1);
    await click(q('button[aria-label="Close"]'));
    expect(onClose).toHaveBeenCalledTimes(1);
    await click(q('.absolute.inset-0'));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  // Fails if the channel picker is drawn inside the card: the card's transform would make its fixed
  // box relative to the card instead of the window.
  it('draws the channel picker beside the card, not inside it', async () => {
    vi.mocked(invoke).mockImplementation(async (cmd: string) => {
      if (cmd === 'get_badge_drop_campaign') {
        return {
          id: 'c1',
          name: 'Campaign',
          game_name: 'Game',
          game_id: '1',
          is_acl_based: true,
          allowed_channels: [1, 2, 3, 4].map((n) => ({ id: `${n}`, login: `chan${n}` })),
          time_based_drops: [],
        };
      }
      return new Promise(() => {});
    });
    await show(shown);
    const opener = () => [...host.querySelectorAll('button')].find((b) => b.textContent?.includes('Participating channels'));
    for (let i = 0; i < 50 && !opener(); i += 1) {
      await act(async () => {
        await new Promise((r) => setTimeout(r, 5));
      });
    }
    expect(opener()).toBeDefined();
    await click(opener() ?? null);
    const picker = q('[data-testid="channel-picker"]');
    expect(picker).not.toBeNull();
    expect(picker?.closest('.liquid-glass-panel')).toBeNull();
    expect(picker?.parentElement).toBe(q('.liquid-glass-panel')?.parentElement);
  });
});

describe('BadgeDetailOverlay with a link placeholder', () => {
  it('loading: a skeleton title and the Twitch Chat Badge line, no h2, a hidden "Loading badge"', async () => {
    await show(link('loading'));
    expect(q('h2')).toBeNull();
    expect(q('.animate-pulse[aria-hidden="true"]')).not.toBeNull();
    expect(q('.sr-only')?.textContent).toBe('Loading badge');
    expect(q('.border-b')?.textContent).toContain('Twitch Chat Badge');
    expect(host.querySelectorAll('.custom-scrollbar .animate-pulse')).toHaveLength(3);
  });

  it('missing: the not-found words and no button in the body', async () => {
    await show(link('missing'));
    expect(text()).toContain(t(BADGE_NOT_FOUND_KEY));
    expect(q('.custom-scrollbar button')).toBeNull();
    expect(q('.animate-pulse')).toBeNull();
  });

  it('failed: the could-not-load words and one Try again that asks the owner to read again', async () => {
    await show(link('failed'));
    expect(text()).toContain(t(BADGE_LOAD_FAILED_KEY));
    expect(text()).not.toContain(t(BADGE_NOT_FOUND_KEY));
    await click(q('.custom-scrollbar button'));
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(onRetry).toHaveBeenCalledWith('clover/2');
  });

  it('Try again stays mounted, aria-disabled and focused while the retry runs, and a second press is ignored', async () => {
    await show(link('failed', 1));
    const button = q('.custom-scrollbar button') as HTMLButtonElement;
    expect(button.getAttribute('aria-disabled')).toBe('false');
    await act(async () => button.focus());
    await click(button);
    await show(link('loading', 2, true));
    expect(q('.custom-scrollbar button')).toBe(button);
    expect(button.getAttribute('aria-disabled')).toBe('true');
    expect(document.activeElement).toBe(button);
    expect(text()).not.toContain('Loading badge');
    await click(button);
    expect(onRetry).toHaveBeenCalledTimes(1);
    await show(link('failed', 2, true));
    expect(q('.custom-scrollbar button')).toBe(button);
    expect(button.getAttribute('aria-disabled')).toBe('false');
    expect(document.activeElement).toBe(button);
  });

  it('a new link after a Try again shows its own loading body', async () => {
    await show(link('failed', 1));
    await click(q('.custom-scrollbar button'));
    await show(link('loading', 2, true));
    await show(link('failed', 2, true));
    await show(link('loading', 3, false, 'other/1'));
    expect(text()).toContain('Loading badge');
    expect(text()).not.toContain(t(BADGE_LOAD_FAILED_KEY));
    expect(q('.custom-scrollbar button')).toBeNull();
  });

  it('a repeat link of the same badge after a Try again shows its own loading body', async () => {
    await show(link('failed', 1));
    await click(q('.custom-scrollbar button'));
    await show(link('loading', 2, true));
    await show(link('loading', 3));
    expect(text()).toContain('Loading badge');
    expect(text()).not.toContain(t(BADGE_LOAD_FAILED_KEY));
  });

  it('keeps the same card and backdrop when the badge arrives', async () => {
    await show(link('loading'));
    const card = q('.liquid-glass-panel');
    const backdrop = card?.parentElement;
    await show(shown);
    expect(q('.liquid-glass-panel')).toBe(card);
    expect(q('.liquid-glass-panel')?.parentElement).toBe(backdrop);
    expect(q('h2')?.textContent).toBe('Clover 2');
    expect(q('.sr-only')).toBeNull();
  });

  it('drops unvalidated prose drops links instead of falling back to dead cards, and resolves 3-letter /dnd channels', async () => {
    const dndBadge = {
      ...badge,
      id: '1',
      title: 'D&D Red Dragon',
      description:
        "This badge was earned by watching 30 minutes on the /dnd channel during D&D Dungeon Masters: Heroes of Baldur's Gate!",
    };
    vi.mocked(invoke).mockImplementation(async (cmd: string, args?: unknown) => {
      if (cmd === 'get_active_drop_campaigns') return [];
      if (cmd === 'get_drops_inventory') return { items: [] };
      if (cmd === 'get_badge_drop_campaign') return null;
      if (cmd === 'get_badge_earn_guide') return null;
      if (cmd === 'fetch_badge_metadata') {
        return {
          date_added: null,
          usage_stats: null,
          more_info:
            "Watch 30 minutes on the channel during D&D Dungeon Masters: Heroes of Baldur's Gate!",
          enrichment: {
            action:
              "Watch 30 minutes on the channel during D&D Dungeon Masters: Heroes of Baldur's Gate!",
          },
          info_url: 'https://example.invalid',
        };
      }
      if (cmd === 'resolve_watch_places') {
        const channels = ((args as { channels?: string[] } | undefined)?.channels) ?? [];
        return {
          categories: [],
          channels: channels.includes('dnd')
            ? [
                {
                  login: 'dnd',
                  user_id: '32563943',
                  display_name: 'dnd',
                  avatar_url: null,
                  live: null,
                  status_line: 'Offline',
                },
              ]
            : [],
        };
      }
      return new Promise(() => {});
    });

    await show({ kind: 'badge', badge: dndBadge, setId: 'dnd-red-dragon' });
    for (let i = 0; i < 40; i += 1) {
      await act(async () => {
        await new Promise((r) => setTimeout(r, 5));
      });
    }

    expect(text()).not.toContain('View the drops campaign');
    expect(text()).not.toContain('Drops event');
    expect(text()).toContain('dnd');
  });

  it('validates drops event links against active campaigns even before inventory progress starts', async () => {
    const eventBadge = {
      ...badge,
      id: '1',
      title: 'D&D Red Dragon',
      description:
        "This badge was earned by watching 30 minutes on the /dnd channel during D&D Dungeon Masters: Heroes of Baldur's Gate!",
    };
    vi.mocked(invoke).mockImplementation(async (cmd: string) => {
      if (cmd === 'get_active_drop_campaigns') {
        return [
          {
            id: 'dnd-camp-1',
            name: "D&D Dungeon Masters: Heroes of Baldur's Gate",
            game_name: 'Dungeons & Dragons',
            game_id: '509577',
          },
        ];
      }
      if (cmd === 'get_drops_inventory') return { items: [] };
      if (cmd === 'get_badge_drop_campaign') return null;
      if (cmd === 'get_badge_earn_guide') return null;
      if (cmd === 'fetch_badge_metadata') return null;
      if (cmd === 'resolve_watch_places') return { categories: [], channels: [] };
      return new Promise(() => {});
    });

    await show({ kind: 'badge', badge: eventBadge, setId: 'dnd-red-dragon' });
    for (let i = 0; i < 40; i += 1) {
      await act(async () => {
        await new Promise((r) => setTimeout(r, 5));
      });
    }

    expect(text()).toContain('View the drops campaign');
    expect(text()).toContain("D&D Dungeon Masters: Heroes of Baldur's Gate");
    expect(text()).not.toContain('on the channel during');
  });

  it('renders structured BadgeBase headings, bullets, Important lead-in, and event siblings cleanly', async () => {
    const gifterBadge = {
      ...badge,
      id: '1',
      title: 'Ultimate Gifter 2026',
      description: 'Reach Level 9 during Bonus Round 2026',
    };
    vi.mocked(invoke).mockImplementation(async (cmd: string) => {
      if (cmd === 'get_active_drop_campaigns') return [];
      if (cmd === 'get_drops_inventory') return { items: [] };
      if (cmd === 'get_badge_drop_campaign') return null;
      if (cmd === 'get_badge_earn_guide') return null;
      if (cmd === 'get_cached_global_badges') {
        return {
          data: [
            {
              set_id: 'epic-gifter-2026',
              versions: [{ id: '1', title: 'Epic Gifter 2026', image_url_2x: 'https://example.invalid/epic.png' }],
            },
          ],
        };
      }
      if (cmd === 'fetch_badge_metadata') {
        return {
          date_added: '10 December 2026',
          usage_stats: '4,210 users seen with this badge',
          more_info: [
            'Ultimate Gifter 2026 is awarded during Bonus Round 2026.',
            'Participating Channels',
            'Bonus Round is available on channels with Shared Discount Promotions enabled.',
            'Important: Gifting at any point during the event unlocks all 3 badges.',
            'Event duration: 2026-12-18T18:00:00Z – 2027-01-01T07:59:00Z',
            'You can also check out the other badges from this event:\n\n• Epic Gifter 2026 (Level 1)\n• Ultra Gifter 2026 (Level 6)',
          ].join('\n\n'),
          enrichment: { action: 'Reach Level 9 during Bonus Round' },
          info_url: 'https://badgebase.co/badges/ultimate-gifter-2026-v1/',
        };
      }
      if (cmd === 'resolve_watch_places') return { categories: [], channels: [] };
      return new Promise(() => {});
    });

    await show({ kind: 'badge', badge: gifterBadge, setId: 'ultimate-gifter-2026' });
    for (let i = 0; i < 40; i += 1) {
      await act(async () => {
        await new Promise((r) => setTimeout(r, 5));
      });
    }

    const headings = Array.from(document.body.querySelectorAll('h5')).map((el) => el.textContent?.trim());
    expect(headings).toContain('Participating Channels');
    const strongs = Array.from(document.body.querySelectorAll('strong')).map((el) => el.textContent?.trim());
    expect(strongs).toContain('Important:');
    // Sibling list was split out into BadgeSiblingChips with clean title + Level pill.
    expect(text()).toContain('Epic Gifter 2026');
    expect(text()).toContain('Level 1');
    expect(text()).not.toContain('You can also check out the other badges');
  });

  it('collapses duplicate caveats differing only by trailing punctuation', async () => {
    const dinoBadge = {
      ...badge,
      id: '1',
      title: 'Two Point Dino',
      description: 'Subscribe in Two Point Museum',
    };
    vi.mocked(invoke).mockImplementation(async (cmd: string) => {
      if (cmd === 'get_active_drop_campaigns') return [];
      if (cmd === 'get_drops_inventory') return { items: [] };
      if (cmd === 'get_badge_drop_campaign') return null;
      if (cmd === 'get_badge_earn_guide') return null;
      if (cmd === 'fetch_badge_metadata') {
        return {
          date_added: '1 December 2026',
          usage_stats: null,
          more_info:
            'Subscribe or gift a subscription in Two Point Museum\n\nPrime subscriptions do not count\n\nPrime subscriptions do not count.',
          enrichment: { action: 'Subscribe or gift a subscription in Two Point Museum' },
          info_url: 'https://badgebase.co/badges/two-point-dino-v1/',
        };
      }
      if (cmd === 'resolve_watch_places') return { categories: [], channels: [] };
      return new Promise(() => {});
    });

    await show({ kind: 'badge', badge: dinoBadge, setId: 'two-point-dino' });
    for (let i = 0; i < 40; i += 1) {
      await act(async () => {
        await new Promise((r) => setTimeout(r, 5));
      });
    }

    const matches = text().match(/Prime subscriptions do not count/gi) ?? [];
    expect(matches.length).toBe(1);
  });
});
