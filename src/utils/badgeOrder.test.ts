// @vitest-environment node
//
// The viewer's badge order (SN-296): the resolver, ranks, tiers and the move /
// swap projection run the shared cases in badgeTierOrder.json, which Rust's
// services/badge_order.rs runs too, so the two sides can never disagree.
// Fails without the change: none of these exports or the case file exist.
import { describe, expect, it } from 'vitest';
import tierOrder from './badgeTierOrder.json';
import {
  BADGE_CHAT_CLIENT_TIERS,
  BADGE_TIER_DEFAULT_ORDER,
  DEFAULT_BADGE_ORDER_RANK,
  badgeOrderRank,
  badgeTierId,
  moveTier,
  rankForStored,
  resolveBadgeOrder,
  sortByTier,
  swapTiers,
} from './badgeOrder';

interface ResolveCase {
  name: string;
  default?: string[];
  stored: unknown[];
  resolved: string[];
}
interface RankCase {
  name: string;
  stored: string[];
  tiers: string[];
  sorted: string[];
}
interface TierCase {
  provider: string;
  key: string;
  tier: string;
}
type Op =
  | { op: 'move'; id: string; to: number; from: string[] }
  | { op: 'swap'; a: string; b: string; from: string[] }
  | { op: 'reset' };
interface OpCase {
  name: string;
  stored: string[];
  op: Op;
  outcome: 'applied' | 'unchanged' | 'stale' | 'error';
  stored_after?: string[];
  error?: string;
}

const cases = tierOrder as unknown as {
  default_order: string[];
  resolve_cases: ResolveCase[];
  rank_cases: RankCase[];
  tier_cases: TierCase[];
  op_cases: OpCase[];
};

const D = BADGE_TIER_DEFAULT_ORDER;

describe('the default order', () => {
  it('is the JSON list: platform, 7TV, the 12 chat clients, StreamNook', () => {
    expect([...D]).toEqual(cases.default_order);
    expect(D).toHaveLength(15);
    expect([D[0], D[1], D[14]]).toEqual(['platform', '7tv', 'streamnook']);
    expect(BADGE_CHAT_CLIENT_TIERS).toHaveLength(12);
    expect(BADGE_CHAT_CLIENT_TIERS).not.toContain('platform');
    expect(D.indexOf('homies-custom') + 1).toBe(D.indexOf('homies'));
  });

  it('ranks 2 x the place, and an unknown provider right after the rightmost chat client', () => {
    expect(DEFAULT_BADGE_ORDER_RANK.isDefault).toBe(true);
    expect(DEFAULT_BADGE_ORDER_RANK.rankOf('platform')).toBe(0);
    expect(DEFAULT_BADGE_ORDER_RANK.rankOf('streamnook')).toBe(28);
    expect(DEFAULT_BADGE_ORDER_RANK.unknown).toBe(27);
    expect(DEFAULT_BADGE_ORDER_RANK.rankOf('some-new-client')).toBe(27);
    expect(DEFAULT_BADGE_ORDER_RANK.key).toBe(D.join(','));
  });
});

describe('the shared cases (Rust runs the same file)', () => {
  it('resolves every resolve case', () => {
    expect(cases.resolve_cases.length).toBeGreaterThanOrEqual(10);
    for (const c of cases.resolve_cases) {
      expect(resolveBadgeOrder(c.stored, c.default ?? D), c.name).toEqual(c.resolved);
    }
  });

  it('sorts every rank case', () => {
    expect(cases.rank_cases.length).toBeGreaterThanOrEqual(6);
    for (const c of cases.rank_cases) {
      const items = c.tiers.map((tier) => ({ tier }));
      expect(sortByTier(items, rankForStored(c.stored)).map((i) => i.tier), c.name).toEqual(c.sorted);
    }
  });

  it('names every tier case', () => {
    expect(cases.tier_cases.length).toBeGreaterThanOrEqual(14);
    for (const c of cases.tier_cases) {
      expect(badgeTierId(c.provider, c.key), `${c.provider} ${c.key}`).toBe(c.tier);
    }
  });

  it('projects every applied or unchanged move and swap as Rust stores it', () => {
    let projected = 0;
    for (const c of cases.op_cases) {
      if (c.op.op === 'reset' || (c.outcome !== 'applied' && c.outcome !== 'unchanged')) continue;
      const current = resolveBadgeOrder(c.stored);
      const next = c.op.op === 'move' ? moveTier(current, c.op.id, c.op.to) : swapTiers(current, c.op.a, c.op.b);
      expect(next, c.name).toEqual(resolveBadgeOrder(c.stored_after));
      projected += 1;
    }
    expect(projected).toBeGreaterThanOrEqual(8);
  });
});

describe('badgeTierId', () => {
  it('reads a Homies custom badge by its wear category too', () => {
    expect(badgeTierId('homies', 'some-id', 'homies-custom')).toBe('homies-custom');
    expect(badgeTierId('homies', 'some-id', 'homies')).toBe('homies');
    expect(badgeTierId(undefined)).toBe('platform');
    expect(badgeTierId('YouTube')).toBe('platform');
  });
});

describe('moveTier, swapTiers, sortByTier', () => {
  it('move clamps and copies; an absent id changes nothing', () => {
    expect(moveTier(D, '7tv', 0).slice(0, 2)).toEqual(['7tv', 'platform']);
    expect(moveTier(D, 'platform', 99)[14]).toBe('platform');
    expect(moveTier(D, 'platform', -3)[0]).toBe('platform');
    expect(moveTier(D, 'zzz', 0)).toEqual([...D]);
    expect(moveTier(D, '7tv', 0)).not.toBe(D);
  });

  it('swap trades two places; one id or an absent id changes nothing', () => {
    const s = swapTiers(D, '7tv', 'streamnook');
    expect([s[1], s[14]]).toEqual(['streamnook', '7tv']);
    expect(swapTiers(D, 'ffz', 'ffz')).toEqual([...D]);
    expect(swapTiers(D, 'ffz', 'zzz')).toEqual([...D]);
  });

  it('sorts stably: one tier keeps its own order', () => {
    const rank = rankForStored(['streamnook', 'platform']);
    const items = [
      { tier: 'platform', n: 1 },
      { tier: 'streamnook', n: 2 },
      { tier: 'platform', n: 3 },
      { tier: 'zzz', n: 4 },
      { tier: 'yyy', n: 5 },
    ];
    expect(sortByTier(items, rank).map((i) => i.n)).toEqual([2, 1, 3, 4, 5]);
  });
});

describe('rankForStored', () => {
  it('gives one object per resolved order', () => {
    expect(rankForStored(undefined)).toBe(DEFAULT_BADGE_ORDER_RANK);
    expect(rankForStored([])).toBe(DEFAULT_BADGE_ORDER_RANK);
    expect(rankForStored(['7tv']), "['7tv'] resolves to the default").toBe(DEFAULT_BADGE_ORDER_RANK);
    const stored = ['streamnook', 'platform'];
    const first = rankForStored(stored);
    expect(first.isDefault).toBe(false);
    expect(first.order[0]).toBe('streamnook');
    expect(rankForStored(stored), 'the same array').toBe(first);
    expect(rankForStored(['streamnook', 'platform']), 'an equal new array (a settings reread)').toBe(first);
    expect(rankForStored(['STREAMNOOK', ' platform ']), 'the same resolved order').toBe(first);
    expect(rankForStored(['7tv', 'platform'])).not.toBe(first);
  });

  it('keeps only the last 4 contents (round 3, Minor 13)', () => {
    // Ten different non-default orders: StreamNook at places 0 to 9.
    const contents = Array.from({ length: 10 }, (_, i) => moveTier(D, 'streamnook', i));
    const ranks = contents.map((c) => rankForStored([...c]));
    expect(new Set(ranks).size).toBe(10);
    expect(rankForStored([...contents[0]]), 'the first content was dropped long ago').not.toBe(ranks[0]);
    expect(rankForStored([...contents[9]]), 'the last content is still kept').toBe(ranks[9]);
  });
});

describe('badgeOrderRank (the in-edit order)', () => {
  it('keeps one slot (round 2, Minor 4)', () => {
    const pairs: [string, string][] = [];
    for (let i = 0; i < D.length && pairs.length < 50; i++) {
      for (let j = i + 1; j < D.length && pairs.length < 50; j++) pairs.push([D[i], D[j]]);
    }
    const orders = pairs.map(([a, b]) => swapTiers(D, a, b));
    const first = badgeOrderRank(orders[0]);
    for (const order of orders.slice(1)) badgeOrderRank(order);
    expect(badgeOrderRank(orders[0]), 'only the last order is kept').not.toBe(first);
    const again = badgeOrderRank(orders[7]);
    expect(badgeOrderRank([...orders[7]]), 'the same order twice in a row').toBe(again);
    expect(badgeOrderRank(D)).toBe(DEFAULT_BADGE_ORDER_RANK);
  });
});
