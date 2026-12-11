// SN-296: the profile surfaces follow the viewer's badge order. The user
// card's badge panel orders its provider groups by it (Homies at the smaller
// rank of its two tiers, Other at the unknown rank, BTTV Pro inside BetterTTV),
// and the member hero orders its worn row by it, keeping today's order at the
// default.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { badgeGroupRank, orderBadgeGroups, orderHeroBadges, sortGroupBadges } from './badgeGroupOrder';
import { BADGE_TIER_DEFAULT_ORDER, DEFAULT_BADGE_ORDER_RANK, badgeTierId, moveTier, rankForStored } from '../../utils/badgeOrder';

const GROUPS = ['platform', '7tv', 'ffz', 'bttv', 'chatterino', 'homies', 'moltorino', 'limerino', 'jilchat', 'bchat', 'chatsen', 'chatty', 'dankchat', 'badgehq', 'chatlee', 'other', 'streamnook'].map(
  (key) => ({ key }),
);
const keys = (list: { key: string }[]) => list.map((g) => g.key);

describe('orderBadgeGroups', () => {
  // Fails without the change: there is no function; the panel's JSX order is fixed.
  it('keeps the old panel order at the default order', () => {
    expect(keys(orderBadgeGroups(GROUPS, DEFAULT_BADGE_ORDER_RANK))).toEqual(keys(GROUPS));
  });

  it('follows the viewer order', () => {
    const rank = rankForStored(['streamnook', 'platform']);
    const out = keys(orderBadgeGroups(GROUPS, rank));
    expect(out.slice(0, 3)).toEqual(['streamnook', 'platform', '7tv']);
    // Other stays right after the rightmost chat client.
    expect(out.indexOf('other')).toBe(out.indexOf('chatlee') + 1);
  });

  it('places Homies at the smaller rank of its role and custom tiers', () => {
    // Homies custom moved first: the whole Homies group leads.
    const customFirst = rankForStored(moveTier(BADGE_TIER_DEFAULT_ORDER, 'homies-custom', 0));
    expect(keys(orderBadgeGroups(GROUPS, customFirst))[0]).toBe('homies');
    expect(badgeGroupRank('homies', customFirst)).toBe(0);
    // Homies roles moved last: the group still sits where the custom tier does.
    const rolesLast = rankForStored(moveTier(BADGE_TIER_DEFAULT_ORDER, 'homies', 16));
    expect(badgeGroupRank('homies', rolesLast)).toBe(rolesLast.rankOf('homies-custom'));
  });

  it('puts Other at the unknown rank', () => {
    const rank = rankForStored(['platform', '7tv', 'streamnook', 'ffz']);
    expect(badgeGroupRank('other', rank)).toBe(rank.unknown);
    expect(keys(orderBadgeGroups(GROUPS, rank)).slice(-1)).toEqual(['other']);
  });
});

describe('sortGroupBadges', () => {
  const custom = { provider: 'homies', id: 'homies-custom' };
  const role = { provider: 'homies', id: 'homies-vip' };

  it('orders the Homies custom and role badges by the viewer order', () => {
    expect(sortGroupBadges([role, custom], DEFAULT_BADGE_ORDER_RANK)).toEqual([custom, role]);
    const rolesFirst = rankForStored(['platform', '7tv', 'ffz', 'bttv', 'chatterino', 'homies', 'homies-custom']);
    expect(sortGroupBadges([custom, role], rolesFirst)).toEqual([role, custom]);
  });

  it('keeps BTTV Pro (provider BTTV) inside the BetterTTV tier, in place', () => {
    const contributor = { provider: 'bttv', id: 'bttv-contributor' };
    const pro = { provider: 'BTTV', id: 'bttv-pro' };
    expect(badgeTierId(pro.provider, pro.id)).toBe('bttv');
    expect(sortGroupBadges([contributor, pro], rankForStored(['bttv', 'platform']))).toEqual([contributor, pro]);
  });
});

describe('orderHeroBadges', () => {
  const ITEMS = [
    { tier: 'platform', key: 'tw' },
    { tier: '7tv', key: '7tv' },
    { tier: 'ffz', key: 'tp-ffz' },
    { tier: 'bttv', key: 'tp-bttv' },
    { tier: 'chatterino', key: 'tp-chatterino' },
    { tier: 'bttv', key: 'bttvpro' },
    { tier: 'streamnook', key: 'sn' },
  ];

  // Fails without the default skip: sorting at the default order would move
  // BTTV Pro next to the BetterTTV badge for every viewer.
  it('keeps the hero order at the default order, BTTV Pro after the other add-ons', () => {
    expect(keys(orderHeroBadges(ITEMS, DEFAULT_BADGE_ORDER_RANK))).toEqual(keys(ITEMS));
  });

  // Fails without the change: the hero draws in a fixed JSX order.
  it('sorts by tier for any other order, BTTV Pro staying inside the BetterTTV tier', () => {
    const bttvFirst = rankForStored(moveTier(BADGE_TIER_DEFAULT_ORDER, 'bttv', 0));
    expect(keys(orderHeroBadges(ITEMS, bttvFirst))).toEqual(['tp-bttv', 'bttvpro', 'tw', '7tv', 'tp-ffz', 'tp-chatterino', 'sn']);
  });
});

describe('the profile surfaces use the order', () => {
  const read = (p: string) => readFileSync(resolve(__dirname, p), 'utf8');

  // Guard against a later edit dropping the wiring (the hero cannot mount alone
  // in a unit test: it needs a full member profile view).
  it('the member hero draws its worn row through orderHeroBadges and useBadgeOrder', () => {
    const hero = read('MemberProfileHero.tsx');
    expect(hero).toContain('orderHeroBadges(items, badgeRank)');
    expect(hero).toContain('const badgeRank = useBadgeOrder();');
  });

  it('the user card orders its badge groups through orderBadgeGroups and useBadgeOrder', () => {
    const card = read('../UserProfileCard.tsx');
    expect(card).toContain('{orderBadgeGroups(');
    expect(card).toContain('const badgeRank = useBadgeOrder();');
  });
});
