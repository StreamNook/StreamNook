// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const { mockState } = vi.hoisted(() => ({
  mockState: {
    standing: null as unknown,
    collection: null as unknown,
  },
}));

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(async (cmd: string) => {
    if (cmd === 'get_emote_standing') return mockState.standing;
    if (cmd === 'legendary_collection') return mockState.collection;
    if (cmd === 'legendary_status') return null;
    return null;
  }),
}));

vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async () => () => {}),
}));

import { invoke } from '@tauri-apps/api/core';
import { t } from '../../i18n';
import { clearEmoteStandingCache, type EmoteStanding } from '../../services/emoteStanding';
import type { LegendaryStatus } from '../../services/legendaryChests';
import { useAppStore } from '../../stores/AppStore';
import { useLegendaryStore } from '../../stores/legendaryStore';
import { EmoteCatalogTab } from './EmoteCatalogTab';
import { LegendaryChestsBanner } from './LegendaryChestsBanner';

const BASE_STATUS: LegendaryStatus = {
  eligible: true,
  owns: true,
  chests: { free: 0, paid: 0, ftue: 0 },
  unacked: false,
  results_waiting: false,
  opening: false,
  can_show_entry: true,
  entry_label: 'Emote Collection, 9 of 20',
};

const STANDING: EmoteStanding = {
  state: 'list',
  signed_in: true,
  drops_signed_in: true,
  refreshing: false,
  owned_state: 'fresh',
  campaigns_ready: true,
  strip_title: 'You can earn now',
  strip: {
    state: 'list',
    refreshing: false,
    closes: '',
    catch_up: null,
    rows: [
      {
        key: 'legendary',
        title: 'Legendary Emotes',
        image: 'https://example.com/leg.png',
        chips: [],
        icons_only: false,
        random_note: null,
        channels_note: null,
        time_left: '12d left',
        urgent: false,
        progress: { done: 9, total: 20, line: '9 of 20 collected' },
        action: { label: 'Open Emote Collection', target: 'legendary' },
      },
    ],
  },
  stale_note: null,
  empty_line: null,
  earned_title: 'Earned recently',
  earned: [],
  groups: [
    {
      kind: 'legendary',
      title: 'Legendary Emotes',
      how_to: 'Open Emote Chests to collect them.',
      owned: 9,
      owned_line: '9 of 20',
      tiles: [{ id: 'leg-1', name: 'PogChampRare', state: 'yours' }],
    },
  ],
  channel_fold: { title: 'Channel emotes', how_to: '', count: 0, channels: [] },
  owned_total: 9,
  owned_line: '9 emotes yours',
  earnable_count: 1,
  next_change_ms: null,
};

const COLLECTION_VIEW = {
  status: { ...BASE_STATUS, chests: { free: 1, paid: 2, ftue: 0 } },
  season: {
    name: 'Legendary Emotes',
    owned: 9,
    total: 20,
    families: [],
    chests_line: '3 Emote Chests ready',
    can_open: false,
    bonus_line: null,
    bonus: null,
    ends_line: 'Ends in 12 days',
    ends_at: null,
    how_to_earn: [],
  },
  earlier: [],
  results: null,
  empty_line: null,
};

describe('LegendaryChestsBanner & EmoteCatalogTab integration', () => {
  let container: HTMLDivElement;
  let root: Root;

  const flush = () =>
    act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });

  beforeEach(() => {
    clearEmoteStandingCache();
    mockState.standing = STANDING;
    mockState.collection = COLLECTION_VIEW;
    vi.mocked(invoke).mockClear();
    useLegendaryStore.setState({ status: BASE_STATUS, collectionAsk: null, revealShown: 0 });
    useAppStore.setState({ showBadgesOverlay: true, currentStream: null });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    clearEmoteStandingCache();
    useLegendaryStore.setState({ status: null, collectionAsk: null, revealShown: 0 });
  });

  it('renders chests waiting (singular, plural + breakdown, results waiting, and 0 waiting) and hides when ineligible', async () => {
    const onOpen = vi.fn();

    // 1 chest waiting (paid -> gold official 3D chest artwork, with rich SVG fallback on error)
    useLegendaryStore.setState({ status: { ...BASE_STATUS, chests: { free: 0, paid: 1, ftue: 0 } } });
    await act(async () => {
      root.render(
        <LegendaryChestsBanner seasonTitle="Legendary Emotes" progressLine="9 of 20 collected" signedIn onOpenModal={onOpen} />,
      );
    });
    expect(container.querySelector('[data-legendary-chests-banner]')?.getAttribute('data-has-chests')).toBe('true');
    expect(container.querySelector('[data-legendary-banner-cta]')?.textContent).toContain(t('emote-catalog-open-chest'));
    expect(container.querySelector('[data-legendary-banner-progress]')?.textContent).toBe('9 of 20 collected');
    expect(container.querySelector('[data-chest-glyph-variant="artwork"] img')?.getAttribute('src')).toContain(
      'premium-emote-chest-single-still-240.png',
    );

    // Multiple free + ftue + paid waiting
    useLegendaryStore.setState({ status: { ...BASE_STATUS, chests: { free: 1, paid: 2, ftue: 1 } } });
    await act(async () => {
      root.render(
        <LegendaryChestsBanner seasonTitle="Legendary Emotes" progressLine="9 of 20 collected" signedIn onOpenModal={onOpen} />,
      );
    });
    expect(container.querySelector('[data-legendary-banner-cta]')?.textContent).toContain(t('emote-catalog-open-chests'));
    expect(container.querySelector('[data-legendary-banner-intro]')?.textContent).toBe(t('legendary-intro-chest'));
    expect(container.querySelector('[data-legendary-banner-breakdown]')?.textContent).toBe(
      t('emote-catalog-legendary-chests-breakdown', { free: 2, paid: 2 }),
    );

    // Results waiting
    useLegendaryStore.setState({ status: { ...BASE_STATUS, results_waiting: true } });
    await act(async () => {
      root.render(
        <LegendaryChestsBanner seasonTitle="Legendary Emotes" progressLine="9 of 20 collected" signedIn onOpenModal={onOpen} />,
      );
    });
    expect(container.querySelector('[data-legendary-banner-cta]')?.textContent).toContain(t('emote-catalog-view-results'));
    expect(container.querySelector('[data-legendary-banner-subtitle]')?.textContent).toBe(t('legendary-entry-results'));

    // 0 waiting
    useLegendaryStore.setState({ status: { ...BASE_STATUS, chests: { free: 0, paid: 0, ftue: 0 }, results_waiting: false } });
    await act(async () => {
      root.render(
        <LegendaryChestsBanner seasonTitle="Legendary Emotes" progressLine="9 of 20 collected" signedIn onOpenModal={onOpen} />,
      );
    });
    expect(container.querySelector('[data-legendary-chests-banner]')?.getAttribute('data-has-chests')).toBe('false');
    expect(container.querySelector('[data-legendary-banner-cta]')?.textContent).toContain(t('emote-catalog-view-collection'));

    // Ineligible -> hidden
    useLegendaryStore.setState({ status: { ...BASE_STATUS, can_show_entry: false } });
    await act(async () => {
      root.render(
        <LegendaryChestsBanner seasonTitle="Legendary Emotes" progressLine="9 of 20 collected" signedIn onOpenModal={onOpen} />,
      );
    });
    expect(container.querySelector('[data-legendary-chests-banner]')).toBeNull();
  });

  it('opens in-tab LegendaryCollection modal from top banner and earnable row without closing BadgesOverlay, and closes on Escape', async () => {
    useLegendaryStore.setState({ status: { ...BASE_STATUS, chests: { free: 1, paid: 2, ftue: 0 } } });
    await act(async () => {
      root.render(<EmoteCatalogTab searchQuery="" onSearchChange={() => {}} />);
    });
    await flush();

    const bannerBtn = container.querySelector<HTMLButtonElement>('[data-legendary-banner-cta]');
    expect(bannerBtn).not.toBeNull();

    await act(async () => {
      bannerBtn!.click();
    });
    await flush();

    // Modal opened via portal on document.body, BadgesOverlay stays open, and Open button is enabled even without an active stream.
    expect(useAppStore.getState().showBadgesOverlay).toBe(true);
    expect(document.body.querySelector('[data-legendary-modal]')).not.toBeNull();
    expect(document.body.querySelector('[data-legendary-open]')).not.toBeNull();

    // Escape closes the Legendary modal cleanly without closing BadgesOverlay.
    await act(async () => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(document.body.querySelector('[data-legendary-modal]')).toBeNull();
    expect(useAppStore.getState().showBadgesOverlay).toBe(true);

    // Clicking the 'legendary' row in EarnableStrip also opens the in-tab modal instead of closing BadgesOverlay.
    const rowAction = [...container.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Open Emote Collection'),
    );
    expect(rowAction).toBeDefined();
    await act(async () => {
      rowAction!.click();
    });
    await flush();
    expect(useAppStore.getState().showBadgesOverlay).toBe(true);
    expect(document.body.querySelector('[data-legendary-modal]')).not.toBeNull();
  });
});
