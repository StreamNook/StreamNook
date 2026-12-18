// @vitest-environment happy-dom
import { act, forwardRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const { COLLECTION } = vi.hoisted(() => ({
  COLLECTION: {
    status: {
      eligible: true,
      owns: true,
      chests: { free: 0, paid: 2, ftue: 0 },
      unacked: true,
      results_waiting: false,
      opening: false,
      can_show_entry: true,
      entry_label: 'Emote Collection, 1 of 4 · 2 Emote Chests',
    },
    season: {
      name: 'Legendary Emotes',
      owned: 1,
      total: 4,
      families: [
        {
          family: 'Kappa',
          emotes: ['uncommon', 'rare', 'epic', 'divine'].map((tier, i) => ({
            id: `k${i}`,
            token: `Kappa${tier}`,
            tier,
            family: 'Kappa',
            owned: i === 0,
            animated: false,
          })),
        },
      ],
      chests_line: '2 Emote Chests ready',
      can_open: true,
      bonus_line: null,
      ends_line: null,
      ends_at: null,
      how_to_earn: [],
    },
    earlier: [],
    results: null,
    empty_line: null,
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
  invoke: vi.fn(async (cmd: string, args?: { tab?: string | null; channelId?: string | null }) => {
    if (cmd === 'legendary_collection') {
      return args?.channelId ? COLLECTION : { ...COLLECTION, season: { ...COLLECTION.season, can_open: false } };
    }
    if (cmd !== 'emote_picker') return null;
    const tab = args?.tab ?? 'twitch';
    return {
      ready: true,
      tabs: [{ id: 'twitch', count: 1 }],
      tab,
      sections: [
        {
          key: tab,
          title: 'Twitch',
          columns: 7,
          emotes: [{ id: '25', name: 'Kappa', url: 'https://static-cdn.jtvnw.net/emoticons/v2/25/default/dark/1.0', provider: 'twitch' }],
        },
      ],
    };
  }),
  convertFileSrc: (p: string) => p,
}));

vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async () => () => {}),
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
  matchEmotes: vi.fn(async () => ({ rows: [], total: 0, ready: true, counts: {} })),
  personalEmoteOverrides: vi.fn(async () => new Map()),
}));

import { invoke } from '@tauri-apps/api/core';
import { openLegendaryCollection, useLegendaryCollectionAsk, useLegendaryStore } from '../../stores/legendaryStore';
import { useTooltipStore } from '../../stores/TooltipStore';
import type { LegendaryStatus } from '../../services/legendaryChests';
import { EmotePickerPanel, type EmotePickerPanelProps } from './EmotePickerPanel';

const STATUS = COLLECTION.status as LegendaryStatus;

function ChatHost() {
  const [open, setOpen] = useState(false);
  const [asked, setAsked] = useState(0);
  useLegendaryCollectionAsk({ channelId: '42', login: 'chan' }, () => {
    setOpen(true);
    setAsked((n) => n + 1);
  });
  return (
    <EmotePickerPanel
      open={open}
      onClose={() => setOpen(false)}
      onInsert={() => {}}
      isTwitch
      isKick={false}
      emotes={{ twitch: [], bttv: [], ffz: [], kick: [], youtube: [], '7tv': [] }}
      channelLogin="chan"
      channelId="42"
      collectionRequest={asked}
    />
  );
}

describe('EmotePickerPanel Emote Collection', () => {
  let container: HTMLDivElement;
  let root: Root;
  const onClose = vi.fn();

  const render = async (over: Partial<EmotePickerPanelProps> = {}) => {
    await act(async () => {
      root.render(
        <EmotePickerPanel
          open
          onClose={onClose}
          onInsert={() => {}}
          isTwitch
          isKick={false}
          emotes={{ twitch: [], bttv: [], ffz: [], kick: [], youtube: [], '7tv': [] }}
          channelLogin="chan"
          channelId="42"
          {...over}
        />,
      );
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 60));
    });
  };
  const q = (sel: string) => container.querySelector(sel);
  const escape = () =>
    act(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });

  beforeEach(() => {
    vi.mocked(invoke).mockClear();
    onClose.mockClear();
    useLegendaryStore.setState({ status: STATUS });
    globalThis.IntersectionObserver = class {
      observe() {}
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
    useLegendaryStore.setState({ status: null });
    useTooltipStore.setState({ content: null, triggerId: null, isVisible: false });
  });

  it("shows the entry on a Twitch room with Rust's label, as a calm 3D chest with nothing waiting (never a diamond)", async () => {
    useLegendaryStore.setState({ status: { ...STATUS, chests: { free: 0, paid: 0, ftue: 0 } } });
    await render();
    const entry = q('[data-legendary-entry]');
    expect(entry?.getAttribute('aria-label')).toBe('Emote Collection, 1 of 4 · 2 Emote Chests');
    expect(entry?.getAttribute('data-glyph')).toBe('chest');
    expect(entry?.getAttribute('data-chest-state')).toBe('idle');
    expect(entry?.getAttribute('data-ready')).toBe('false');
    expect(entry?.querySelector('[data-chest-glyph-variant="artwork"] img')?.getAttribute('src')).toContain(
      'emote-chest-single-still-240.png',
    );
  });

  it('switches the official 3D chest artwork cleanly across free, paid, and results-waiting states', async () => {
    // Free chest waiting -> vibrant silver closed chest
    useLegendaryStore.setState({ status: { ...STATUS, chests: { free: 1, paid: 0, ftue: 0 }, results_waiting: false } });
    await render();
    expect(q('[data-legendary-entry]')?.getAttribute('data-chest-state')).toBe('free');
    expect(q('[data-legendary-entry]')?.getAttribute('data-ready')).toBe('true');
    expect(q('[data-legendary-entry] [data-chest-glyph-variant="artwork"] img')?.getAttribute('src')).toContain(
      'emote-chest-single-still-240.png',
    );

    // Paid chest waiting -> gold closed chest
    useLegendaryStore.setState({ status: { ...STATUS, chests: { free: 0, paid: 2, ftue: 0 }, results_waiting: false } });
    await render();
    expect(q('[data-legendary-entry]')?.getAttribute('data-chest-state')).toBe('paid');
    expect(q('[data-legendary-entry] [data-chest-glyph-variant="artwork"] img')?.getAttribute('src')).toContain(
      'premium-emote-chest-single-still-240.png',
    );

    // Results waiting -> open bursting chest
    useLegendaryStore.setState({ status: { ...STATUS, chests: { free: 0, paid: 0, ftue: 0 }, results_waiting: true } });
    await render();
    expect(q('[data-legendary-entry]')?.getAttribute('data-chest-state')).toBe('open');
    expect(q('[data-legendary-entry]')?.getAttribute('data-ready')).toBe('true');
    expect(q('[data-legendary-entry] [data-chest-glyph-variant="artwork"] img')?.getAttribute('src')).toContain(
      'premium-emote-chest-open-260x260.png',
    );
  });

  it('shows no entry where Rust says not to, on Kick, YouTube or a whisper box', async () => {
    useLegendaryStore.setState({ status: { ...STATUS, can_show_entry: false } });
    await render();
    expect(q('[data-legendary-entry]')).toBeNull();
    useLegendaryStore.setState({ status: STATUS });
    await render({ isTwitch: false, isKick: true });
    expect(q('[data-legendary-entry]')).toBeNull();
    await render({ isTwitch: false, isYouTube: true });
    expect(q('[data-legendary-entry]')).toBeNull();
    await render({ isWhisper: true, channelLogin: undefined, channelId: undefined });
    expect(q('[data-legendary-entry]')).toBeNull();
  });

  it('opens the collection from the entry, and Escape goes back to the grid before closing', async () => {
    await render();
    await act(async () => {
      (q('[data-legendary-entry]') as HTMLButtonElement).click();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(q('[data-legendary-collection]')).not.toBeNull();
    expect(vi.mocked(invoke).mock.calls.some(([cmd, args]) => cmd === 'legendary_collection' && (args as { channelId?: string }).channelId === '42')).toBe(true);
    escape();
    expect(q('[data-legendary-collection]')).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
    escape();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('goes straight to the collection when results are waiting', async () => {
    useLegendaryStore.setState({ status: { ...STATUS, results_waiting: true } });
    await render({ open: false });
    await render({ open: true });
    expect(q('[data-legendary-collection]')).not.toBeNull();
  });

  it('opens the collection when a notice or the phone strip asks', async () => {
    await render({ collectionRequest: 0 });
    expect(q('[data-legendary-collection]')).toBeNull();
    await render({ collectionRequest: 1 });
    expect(q('[data-legendary-collection]')).not.toBeNull();
  });

  it('asks without a channel in the mod room, so Open gives way to the where line', async () => {
    await render({ chestActions: false, collectionRequest: 1 });
    await render({ chestActions: false, collectionRequest: 2 });
    expect(q('[data-legendary-collection]')).not.toBeNull();
    expect(
      vi.mocked(invoke).mock.calls.some(([cmd, args]) => cmd === 'legendary_collection' && (args as { channelId?: string | null }).channelId === null),
    ).toBe(true);
    expect(q('[data-legendary-open]')).toBeNull();
    expect(q('[data-legendary-open-where]')).not.toBeNull();
  });

  it('openLegendaryCollection from outside opens a closed menu straight to the collection', async () => {
    await act(async () => {
      root.render(<ChatHost />);
    });
    expect(q('[data-legendary-collection]')).toBeNull();
    await act(async () => {
      openLegendaryCollection({ channelId: '42' });
      await new Promise((resolve) => setTimeout(resolve, 60));
    });
    expect(q('[data-legendary-collection]')).not.toBeNull();
    expect(useLegendaryStore.getState().collectionAsk).toBeNull();
  });

  it('leaves an ask for another channel to that channel', async () => {
    await act(async () => {
      root.render(<ChatHost />);
    });
    await act(async () => {
      openLegendaryCollection({ channelId: '7' });
      await new Promise((resolve) => setTimeout(resolve, 60));
    });
    expect(q('[data-legendary-collection]')).toBeNull();
    expect(useLegendaryStore.getState().collectionAsk?.channelId).toBe('7');
  });

  it('resets collection detour on close so a kept-warm menu never invokes legendary_collection', async () => {
    await render({ open: true, collectionRequest: 0 });
    await render({ open: true, collectionRequest: 1 });
    expect(q('[data-legendary-collection]')).not.toBeNull();
    vi.mocked(invoke).mockClear();
    await render({ open: false, collectionRequest: 1 });
    expect(q('[data-legendary-collection]')).toBeNull();
    expect(vi.mocked(invoke).mock.calls.filter(([cmd]) => cmd === 'legendary_collection')).toHaveLength(0);
  });

  it('reserves the entry slot while legendaryStatus is still null', async () => {
    useLegendaryStore.setState({ status: null });
    await render({ open: true });
    expect(q('[data-legendary-entry]')).toBeNull();
    expect(q('[data-legendary-slot]')).not.toBeNull();
  });

  it('marks emote_picker opening true only on the first call of an open', async () => {
    await render({ open: true });
    const first = vi.mocked(invoke).mock.calls.filter(([cmd]) => cmd === 'emote_picker');
    expect(first.length).toBeGreaterThan(0);
    expect((first[0]?.[1] as { opening?: boolean } | undefined)?.opening).toBe(true);
    vi.mocked(invoke).mockClear();
    const input = q('input') as HTMLInputElement;
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setter?.call(input, 'pog');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    const followUps = vi.mocked(invoke).mock.calls.filter(([cmd]) => cmd === 'emote_picker');
    for (const [, args] of followUps) {
      expect((args as { opening?: boolean } | undefined)?.opening).toBe(false);
    }
  });
});
