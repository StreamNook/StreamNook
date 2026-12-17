// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MissingNowStrip } from './MissingNowStrip';
import type { BadgeStanding } from '../../services/badgeStanding';

const NOW_MS = Date.UTC(2026, 11, 16, 12, 0, 0);

const FIXTURE: BadgeStanding = {
  login: 'brandon',
  collection: 'complete',
  collection_reason: null,
  stale: true,
  refreshing: false,
  catalogue_ready: true,
  owned: ['vip/1'],
  windows: {},
  added: {},
  art: {},
  missing_now: [
    {
      key: 'sea-of-thieves/1',
      set_id: 'sea-of-thieves',
      version: '1',
      title: 'Festive Skull',
      image_url: 'https://static-cdn.jtvnw.net/badges/v1/skull/3',
      ends_ms: NOW_MS + 3 * 24 * 3_600_000,
      earn: {
        steps: [
          { kind: 'subscribe', count: 2 },
          { kind: 'watch', minutes: 120, days: null },
        ],
        random_of: 3,
        inferred: false,
        detail: 'Subscribe or watch for 2 hours during the event.',
        channels: ['shroud', 'tarik'],
      },
      category: 'Sea of Thieves',
    },
    {
      key: 'tga/1',
      set_id: 'tga',
      version: '1',
      title: 'TGA 2026',
      image_url: 'https://static-cdn.jtvnw.net/badges/v1/tga/3',
      ends_ms: NOW_MS + 5 * 3_600_000,
      earn: {
        steps: [{ kind: 'watch', minutes: 30, days: 3 }],
        random_of: null,
        inferred: false,
        detail: 'Watch 30 min on 3 different days.',
        channels: ['a', 'b', 'c', 'd'],
      },
      category: null,
    },
  ],
  next_change_ms: NOW_MS + 5 * 3_600_000,
  earn_icons: {
    subscribe: 'https://static-cdn.jtvnw.net/badges/v1/sub-gift/1',
  },
  catch_up: {
    subs: 2,
    sub_cost_cents: 1198,
    watch_minutes: 210,
    tickets: 1,
    random: 1,
    unpriced: 0,
    estimated: true,
  },
  generated_ms: NOW_MS,
};

describe('MissingNowStrip markup snapshot (byte-equal gate for EarnableStrip extraction)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW_MS);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('list state with catch-up, stale note, chips, random draw, channels, and category', () => {
    const html = renderToStaticMarkup(<MissingNowStrip standing={FIXTURE} onOpenBadge={() => {}} />);
    expect(html).toMatchSnapshot();
  });

  it('loading, failed, and empty states', () => {
    expect(renderToStaticMarkup(<MissingNowStrip standing={null} onOpenBadge={() => {}} />)).toMatchSnapshot();
    expect(
      renderToStaticMarkup(
        <MissingNowStrip
          standing={{ ...FIXTURE, collection: 'partial', collection_reason: 'fetch_failed', missing_now: [] }}
          onOpenBadge={() => {}}
        />,
      ),
    ).toMatchSnapshot();
    expect(
      renderToStaticMarkup(
        <MissingNowStrip standing={{ ...FIXTURE, missing_now: [], catch_up: null }} onOpenBadge={() => {}} />,
      ),
    ).toMatchSnapshot();
  });
});
