// @vitest-environment happy-dom
import { act, forwardRef, type CSSProperties, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const { DIVINE, PLAIN, handlers } = vi.hoisted(() => ({
  handlers: new Map<string, () => void>(),
  DIVINE: {
    id: 'emotesv2_3aa2f02d0443434e9b0d1f37158ffb07',
    name: 'PogChampDivine',
    url: 'https://static-cdn.jtvnw.net/emoticons/v2/emotesv2_3aa2f02d0443434e9b0d1f37158ffb07/default/dark/1.0',
    provider: 'twitch',
    legendary: { tier: 'divine', family: 'PogChamp' },
  },
  PLAIN: {
    id: '25',
    name: 'Kappa',
    url: 'https://static-cdn.jtvnw.net/emoticons/v2/25/default/dark/1.0',
    provider: 'twitch',
  },
}));

vi.mock('framer-motion', () => ({
  motion: {
    div: forwardRef<HTMLDivElement, { children?: ReactNode; className?: string; style?: CSSProperties }>(function MotionDiv(
      { children, className, style },
      ref,
    ) {
      return (
        <div ref={ref} className={className} style={style}>
          {children}
        </div>
      );
    }),
  },
}));

vi.mock('./pickerKeepWarm', () => ({ usePickerKeepWarm: () => {} }));

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(async (cmd: string, args?: { tab?: string | null }) => {
    if (cmd !== 'emote_picker') return null;
    const tab = args?.tab ?? 'twitch';
    return {
      ready: true,
      tabs: [
        { id: 'twitch', count: 2 },
        { id: 'favorites', count: 2 },
      ],
      tab,
      sections: [
        {
          key: tab === 'twitch' ? 'legendary' : tab,
          title: tab === 'twitch' ? 'Legendary Emotes' : 'Favorites',
          columns: 7,
          emotes: [DIVINE, PLAIN],
        },
      ],
    };
  }),
  convertFileSrc: (p: string) => p,
}));

vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async (name: string, cb: () => void) => {
    handlers.set(name, cb);
    return () => {
      if (handlers.get(name) === cb) handlers.delete(name);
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
  enhanceRustEmotes: (rows: Array<Record<string, unknown>>) =>
    rows.map((r) => ({ ...r, isUnlisted: Boolean(r.is_unlisted ?? r.isUnlisted) })),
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
  matchEmotes: vi.fn(async () => ({
    rows: [
      {
        id: DIVINE.id,
        name: DIVINE.name,
        url: DIVINE.url,
        provider: 'twitch',
        sourceLabel: 'Twitch',
        sourceDetail: 'Legendary',
        legendary: DIVINE.legendary,
      },
    ],
    total: 1,
    ready: true,
    counts: { twitch: 1 },
  })),
  personalEmoteOverrides: vi.fn(async () => new Map()),
}));

import { invoke } from '@tauri-apps/api/core';
import { __applyLocaleForTests, __resetI18nForTests } from '../../i18n';
import { useAppStore } from '../../stores/AppStore';
import { useTooltipStore } from '../../stores/TooltipStore';
import type { DefaultEmoteTab } from '../../types';
import { EmotePickerPanel } from './EmotePickerPanel';

describe('EmotePickerPanel Legendary rings', () => {
  let container: HTMLDivElement;
  let root: Root;

  const cellButton = (name: string): HTMLButtonElement | null =>
    (container.querySelector(`img[alt="${name}"]`)?.closest('button') as HTMLButtonElement | null) ?? null;

  const openPicker = async (tab: DefaultEmoteTab, externalQuery?: string) => {
    const prev = useAppStore.getState().settings;
    useAppStore.setState({ settings: { ...prev, chat_input: { ...prev.chat_input, default_emote_tab: tab } } });
    await act(async () => {
      root.render(
        <EmotePickerPanel
          open
          onClose={() => {}}
          onInsert={() => {}}
          isTwitch
          isKick={false}
          externalQuery={externalQuery}
          emotes={{ twitch: [], bttv: [], ffz: [], kick: [], youtube: [], '7tv': [] }}
          channelLogin="chan"
          channelId="42"
        />,
      );
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 120));
    });
  };

  beforeEach(() => {
    globalThis.IntersectionObserver = class {
      private cb: IntersectionObserverCallback;
      constructor(cb: IntersectionObserverCallback) {
        this.cb = cb;
      }
      observe(target: Element) {
        this.cb([{ isIntersecting: true, target } as IntersectionObserverEntry], this as unknown as IntersectionObserver);
      }
      unobserve() {}
      disconnect() {}
      takeRecords() {
        return [];
      }
      root = null;
      rootMargin = '';
      thresholds = [];
    } as unknown as typeof IntersectionObserver;
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    useTooltipStore.getState().hideTooltip();
    useTooltipStore.setState({ content: null, triggerId: null, isVisible: false });
    __resetI18nForTests();
  });

  it('rings a Legendary cell in its tier on the Twitch tab, and no other cell', async () => {
    await openPicker('twitch');
    const legendary = cellButton('PogChampDivine');
    expect(legendary).not.toBeNull();
    expect(legendary!.classList.contains('sn-legendary-ring')).toBe(true);
    expect(legendary!.getAttribute('data-tier')).toBe('divine');
    const plain = cellButton('Kappa');
    expect(plain).not.toBeNull();
    expect(plain!.classList.contains('sn-legendary-ring')).toBe(false);
    expect(plain!.hasAttribute('data-tier')).toBe(false);
  });

  it('rings it in Favorites and colors its rarity word in the hover card', async () => {
    await openPicker('favorites');
    const legendary = cellButton('PogChampDivine');
    expect(legendary).not.toBeNull();
    expect(legendary!.classList.contains('sn-legendary-ring')).toBe(true);
    expect(legendary!.getAttribute('data-tier')).toBe('divine');
    expect(cellButton('Kappa')!.classList.contains('sn-legendary-ring')).toBe(false);

    const tile = legendary!.closest('div.group') as HTMLElement;
    act(() => {
      tile.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 260));
    });
    const tip = useTooltipStore.getState();
    expect(tip.isVisible).toBe(true);
    const html = renderToStaticMarkup(<>{tip.content}</>);
    expect(html).toContain('PogChamp<span class="sn-legendary-ink" data-tier="divine">Divine</span>');
    expect(html.match(/data-tier="divine"/g)).toHaveLength(1);
  });

  it('rings it in search results', async () => {
    await openPicker('twitch', 'Pog');
    await act(async () => {
      await new Promise((r) => setTimeout(r, 200));
    });
    const legendary = cellButton('PogChampDivine');
    expect(legendary).not.toBeNull();
    expect(legendary!.classList.contains('sn-legendary-ring')).toBe(true);
    expect(legendary!.getAttribute('data-tier')).toBe('divine');
  });

  it('asks Rust again when a Legendary emote is learned and when the language changes', async () => {
    await openPicker('twitch');
    const asks = () => vi.mocked(invoke).mock.calls.filter(([cmd]) => cmd === 'emote_picker').length;
    expect(handlers.has('legendary-emotes-updated')).toBe(true);
    const first = asks();
    await act(async () => {
      handlers.get('legendary-emotes-updated')?.();
      await new Promise((r) => setTimeout(r, 20));
    });
    const second = asks();
    expect(second).toBeGreaterThan(first);
    await act(async () => {
      __applyLocaleForTests({ revision: 9000, locale: 'en-US', requested: 'en-US', detected: 'en-US', ftl: '', available: [] });
      await new Promise((r) => setTimeout(r, 20));
    });
    expect(asks()).toBeGreaterThan(second);
  });
});
