// @vitest-environment node
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

vi.mock('react-dom', () => ({
  createPortal: (node: ReactNode) => node,
}));
(globalThis as { document?: { body: object; documentElement: { lang: string } } }).document ??= {
  body: {},
  documentElement: { lang: 'en-US' },
};

import jaFtl from '../../../src-tauri/crates/sn-i18n/locales/ja.ftl?raw';
import {
  __applyLocaleForTests,
  __resetI18nForTests,
  DEFAULT_AVAILABLE_LOCALES,
  t,
} from '../../i18n';
import {
  EmoteCatalogTab,
  filterChannelFold,
  filterEmoteGroups,
} from './EmoteCatalogTab';
import {
  clearEmoteStandingCache,
  type ChannelFold,
  type EmoteGroup,
  type EmoteStanding,
} from '../../services/emoteStanding';
import { closesInLabel, earnChipText, timeLeftLabel } from '../../services/badgeStanding';

const GROUPS: EmoteGroup[] = [
  {
    kind: 'drops',
    title: 'Drops',
    how_to: 'Watch a campaign’s channels before it ends.',
    owned: 1,
    owned_line: '1 yours',
    tiles: [
      { id: 'drop-1', name: 'SoTSkull', image: 'https://example.com/skull.png', state: 'earnable' },
      { id: 'drop-2', name: 'WoTSteve', state: 'yours' },
    ],
  },
  {
    kind: 'legendary',
    title: 'Legendary Emotes',
    how_to: 'Open Emote Chests to collect them.',
    owned: 9,
    owned_line: '9 of 20',
    tiles: [
      { id: 'leg-1', name: 'PogChampRare', state: 'yours' },
      { id: 'leg-2', name: 'PogChampEpic', state: 'locked' },
    ],
  },
];

const FOLD: ChannelFold = {
  title: 'Channel emotes',
  how_to: 'Subscribe to a channel to use its emotes.',
  count: 2,
  channels: [
    {
      owner_id: '100',
      name: 'shroud',
      count: 1,
      tiles: [{ id: 'ch-1', name: 'shroudW', state: 'yours' }],
    },
    {
      owner_id: '200',
      name: 'tarik',
      count: 1,
      tiles: [{ id: 'ch-2', name: 'tarikHi', state: 'yours' }],
    },
  ],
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
    closes: 'in 13d',
    catch_up: {
      label: 'Watch time left',
      stats: [{ value: '1h 3m', label: 'to watch' }],
      notes: ['Counts only the drops you have started.'],
    },
    rows: [
      {
        key: 'camp-1:drop-1',
        title: 'SoTSkull',
        image: 'https://example.com/skull.png',
        chips: [{ kind: 'watch', ticket: false, text: '2 hr', hint: 'Watch 2 hr', icon_url: null }],
        icons_only: false,
        random_note: null,
        channels_note: null,
        time_left: '13d left',
        urgent: false,
        progress: { done: 57, total: 120, line: '57 of 120 min watched' },
        action: { label: 'Open campaign', target: 'campaign:camp-1' },
      },
      {
        key: 'legendary',
        title: 'Legendary Emotes',
        image: 'https://example.com/leg.png',
        chips: [{ kind: 'other', ticket: false, text: 'Chests', hint: 'Open Emote Chests', icon_url: null }],
        icons_only: false,
        random_note: null,
        channels_note: null,
        time_left: '221d left',
        urgent: false,
        progress: { done: 9, total: 20, line: '9 of 20 collected' },
        action: { label: 'Open Emote Collection', target: 'legendary' },
      },
    ],
  },
  stale_note: null,
  empty_line: null,
  earned_title: 'Earned recently',
  earned: [{ key: 'e1', title: 'WoTSteve', image: 'https://example.com/steve.png', game: 'WoT', earned_ms: 1000 }],
  groups: GROUPS,
  channel_fold: FOLD,
  owned_total: 657,
  owned_line: '657 emotes yours',
  earnable_count: 2,
  next_change_ms: null,
};

const NEW_EMOTE_KEYS = [
  'emote-catalog-search',
  'emote-catalog-show-prefix',
  'emote-catalog-show-aria',
  'emote-catalog-show-all',
  'emote-catalog-show-yours',
  'emote-catalog-show-not-yours',
  'emote-catalog-show-channel',
  'emote-catalog-refresh',
  'emote-catalog-refreshing',
  'emote-catalog-sign-in-cta',
  'emote-catalog-connect-drops-cta',
  'emote-catalog-empty-title',
  'emote-catalog-empty-will-tell',
  'emote-catalog-empty-while-open',
  'emote-catalog-empty-turn-on',
  'emote-catalog-empty-turn-on-system',
  'emote-catalog-no-match',
  'emote-catalog-open-collection',
  'emote-catalog-open-chests',
  'emote-catalog-open-chest',
  'emote-catalog-view-results',
  'emote-catalog-view-collection',
  'emote-catalog-legendary-chests-breakdown',
  'emote-catalog-channel-fold-hint',
  'emote-catalog-picker-more',
  'emote-catalog-picker-search-more',
  'emote-catalog-tile-yours',
  'emote-catalog-tile-earnable',
  'emote-catalog-tile-locked',
  'emote-catalog-island-pill',
  'notifications-settings-help-emote-drops',
];

describe('EmoteCatalogTab filters and translations', () => {
  afterEach(() => {
    __resetI18nForTests();
    clearEmoteStandingCache();
  });

  it('filters global groups by Show mode and search query', () => {
    expect(filterEmoteGroups(GROUPS, 'all', '').map((g) => g.tiles.length)).toEqual([2, 2]);
    expect(filterEmoteGroups(GROUPS, 'yours', '').map((g) => g.tiles.map((e) => e.name))).toEqual([
      ['WoTSteve'],
      ['PogChampRare'],
    ]);
    expect(filterEmoteGroups(GROUPS, 'not_yours', '').map((g) => g.tiles.map((e) => e.name))).toEqual([
      ['SoTSkull'],
      ['PogChampEpic'],
    ]);
    expect(filterEmoteGroups(GROUPS, 'channel', '')).toEqual([]);
    expect(filterEmoteGroups(GROUPS, 'all', 'skull').map((g) => g.tiles.map((e) => e.name))).toEqual([['SoTSkull']]);
  });

  it('filters channel fold by channel name or emote name and hides on not_yours', () => {
    expect(filterChannelFold(FOLD, 'not_yours', '').channels).toEqual([]);
    expect(filterChannelFold(FOLD, 'all', 'shroud').channels.map((c) => c.name)).toEqual(['shroud']);
    expect(filterChannelFold(FOLD, 'all', 'tarikHi').channels.map((c) => c.name)).toEqual(['tarik']);
  });

  it('renders loading skeleton without crashing in SSR before standing arrives', () => {
    const html = renderToStaticMarkup(<EmoteCatalogTab searchQuery="" onSearchChange={() => {}} />);
    expect(html).toContain('animate-pulse');
  });

  it('translates every new emote-catalog key and reused reward helper in Japanese', () => {
    const enValues = new Map(
      NEW_EMOTE_KEYS.map((key) => [key, t(key, { name: 'Kappa', query: 'Kappa', free: 1, paid: 2 })]),
    );
    const enWatch = earnChipText({ kind: 'watch', minutes: 120, days: null }, t);
    const enLeft = timeLeftLabel(Date.now() + 72 * 3_600_000, t);
    const enCloses = closesInLabel(Date.now() + 72 * 3_600_000, t);

    __applyLocaleForTests({
      revision: 10,
      locale: 'ja',
      requested: 'ja',
      detected: 'en-US',
      ftl: jaFtl,
      available: DEFAULT_AVAILABLE_LOCALES,
    });

    for (const key of NEW_EMOTE_KEYS) {
      const ja = t(key, { name: 'Kappa', query: 'Kappa', free: 1, paid: 2 });
      expect(ja, `${key} should translate in ja`).not.toBe(key);
      expect(ja, `${key} should differ from en-US in ja`).not.toBe(enValues.get(key));
    }
    expect(earnChipText({ kind: 'watch', minutes: 120, days: null }, t)).not.toBe(enWatch);
    expect(timeLeftLabel(Date.now() + 72 * 3_600_000, t)).not.toBe(enLeft);
    expect(closesInLabel(Date.now() + 72 * 3_600_000, t)).not.toBe(enCloses);
    expect(STANDING.strip.rows).toHaveLength(2);
  });
});
