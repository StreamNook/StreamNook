// The viewer's badge order (SN-296) on the profile surfaces: the user card's
// badge panel, which groups badges by provider, and the member hero's worn row.
// Chat rows sort in ChatBadgeIcons; Rust ranks the phones' sheets itself.
import { badgeTierId, sortByTier, type BadgeOrderRank } from '../../utils/badgeOrder';

/**
 * A badge panel group's rank. A group is keyed `platform` (the Twitch group),
 * `7tv`, a chat-client provider key (`THIRD_PARTY_PROVIDER_GROUPS`), `other`
 * or `streamnook`. Homies holds two tiers (its role badges and its custom
 * badge) and sits at the smaller rank of the two; `other` holds providers no
 * list knows and takes the unknown rank, right after the rightmost chat client.
 */
export function badgeGroupRank(key: string, rank: BadgeOrderRank): number {
  if (key === 'homies') return Math.min(rank.rankOf('homies'), rank.rankOf('homies-custom'));
  if (key === 'other') return rank.unknown;
  return rank.rankOf(key);
}

/** The groups in the viewer's order (a stable sorted copy). Under the default
 *  order this is Twitch, 7TV, the chat clients, Other, StreamNook. */
export function orderBadgeGroups<T extends { key: string }>(groups: readonly T[], rank: BadgeOrderRank): T[] {
  return [...groups].sort((a, b) => badgeGroupRank(a.key, rank) - badgeGroupRank(b.key, rank));
}

const text = (v: unknown): string | undefined => (typeof v === 'string' ? v : undefined);

/** One group's badges by tier (a stable sorted copy): inside Homies, the custom
 *  badge and the role badges follow the viewer's order; every other group holds
 *  one tier and keeps its order. */
export function sortGroupBadges<T extends { provider?: unknown; id?: unknown; category?: unknown }>(
  badges: readonly T[],
  rank: BadgeOrderRank,
): T[] {
  const tierOf = (b: T) => rank.rankOf(badgeTierId(text(b.provider), text(b.id), text(b.category)));
  return [...badges].sort((a, b) => tierOf(a) - tierOf(b));
}

/**
 * The member hero's worn badges in the viewer's order. At the default order
 * they keep the order they are listed in (today's hero order, BTTV Pro after
 * the other add-ons), so a viewer who never touched the setting sees no
 * change; any other order sorts them by tier, stably, so BTTV Pro stays
 * inside the BTTV tier.
 */
export function orderHeroBadges<T extends { tier: string }>(items: T[], rank: BadgeOrderRank): T[] {
  if (rank.isDefault) return items;
  return sortByTier([...items], rank);
}
