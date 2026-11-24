// The order badges render in on chat ROWS, left to right (badges sit before
// the username, so "last" = rightmost = next to the name; YouTube rows put
// badges AFTER the name, where "last" is still the rightmost slot), and the
// lists of channel-scoped Twitch badge sets.
//
// The order is the VIEWER's (SN-296, Settings > Chat > Badge order), stored as
// `chat_design.badge_order`: a list of badge tiers. The default, today's order,
// is `default_order` in `badgeTierOrder.json`, which Rust reads too
// (`services/badge_order.rs`), and both sides resolve a stored list by the
// same algorithm and run the same cases:
//
//   - Source platform mark (merged feeds only) and the Shared Chat face: not
//     tiers. They draw outside ChatBadgeIcons, always leftmost.
//   - `platform`: the row's own Twitch, Kick, YouTube or TikTok badges as one
//     block, in Twitch's own order inside it (Rust sets it before a row
//     reaches the page: chat_layout::twitch_badge_rank: role, subscription,
//     earned in the channel, then global).
//   - `7tv`, then one tier per chat client (FFZ, BTTV, Chatterino, Homies
//     custom, Homies, Moltorino, Limerino, JilChat, bChat, Chatsen, Chatty,
//     DankChat), then `streamnook`, the member badge, by default rightmost.
//
// Profiles follow the same order: a member card's worn-badge row, and the user
// card's badge panel, which groups badges by provider (`orderBadgeGroups`).
// Every draw site sorts by a `BadgeOrderRank` (below); the default order skips
// the sort, since the draw sites push their badges in the default order.
import tierOrder from './badgeTierOrder.json';
import foldRules from './badgeFold.rules.json';

// Twitch badge SET ids that are scoped to the current channel (different image /
// meaning per channel) rather than global identity. Drives image caching:
// channel-scoped badges are never cached, so one channel's sub badge never
// bleeds into another.
export const CHANNEL_SPECIFIC_TWITCH_BADGES = new Set([
  'subscriber',
  'bits',
  'sub-gifter',
  'sub-gift-leader',
  'founder',
  'hype-train',
  'predictions',
]);

/**
 * Twitch badge SETS that describe a standing in ONE channel (being its
 * broadcaster, mod or VIP there, subbed, cheered), never who someone is. They
 * are left out wherever a profile shows off a person's badges: everyone who
 * goes live has the broadcaster badge, and a sub badge is one channel's art.
 * A superset of CHANNEL_SPECIFIC_TWITCH_BADGES, which only drives caching.
 */
export const CHANNEL_SCOPED_TWITCH_BADGE_SETS = new Set([
  'broadcaster',
  'moderator',
  'lead_moderator',
  'vip',
  'subscriber',
  'founder',
  'bits',
  'bits-leader',
  'sub-gifter',
  'sub-gift-leader',
  'artist-badge',
  'predictions',
  'hype-train',
  'clip-champ',
]);

/** True for a badge set that belongs to one channel, not to the person. */
export function isChannelScopedTwitchBadge(setId: string | null | undefined): boolean {
  return !!setId && CHANNEL_SCOPED_TWITCH_BADGE_SETS.has(setId);
}

// ---- The viewer's badge order (SN-296) -------------------------------------
//
// The order is a list of tier ids (`badgeTierOrder.json` `default_order`):
// `platform` (the row's own Twitch, Kick, YouTube or TikTok badges as one
// block, in Twitch's own order inside it), `7tv`, the chat clients, and
// `streamnook`. `chat_design.badge_order` stores the viewer's list (empty =
// the default); Rust owns it (`services/badge_order.rs`) and resolves it by
// the same algorithm and the same shared cases as `resolveBadgeOrder` below.

/** The default draw order, left to right: today's order. */
export const BADGE_TIER_DEFAULT_ORDER: readonly string[] = Object.freeze([...tierOrder.default_order]);

/** The chat-client tiers: the default order minus `platform`, `7tv` and `streamnook`. */
export const BADGE_CHAT_CLIENT_TIERS: readonly string[] = Object.freeze(
  BADGE_TIER_DEFAULT_ORDER.filter((id) => id !== 'platform' && id !== '7tv' && id !== 'streamnook'),
);

const PLATFORM_PROVIDERS: ReadonlySet<string> = new Set(foldRules.platform_providers);

/**
 * A stored order as the full list of tier ids, each once. Strings are trimmed
 * and lowercased; unknown ids, duplicates and non-strings are dropped; an empty
 * result is the default. Every id the list lacks goes right after the nearest
 * id before it in the default order that is already placed, else to the front,
 * so a provider a later version adds lands where it would by default.
 */
export function resolveBadgeOrder(
  stored: readonly unknown[] | undefined,
  defaults: readonly string[] = BADGE_TIER_DEFAULT_ORDER,
): string[] {
  const known = new Set(defaults);
  const kept: string[] = [];
  for (const raw of stored ?? []) {
    if (typeof raw !== 'string') continue;
    const id = raw.trim().toLowerCase();
    if (known.has(id) && !kept.includes(id)) kept.push(id);
  }
  if (kept.length === 0) return [...defaults];
  const out = kept;
  for (let i = 0; i < defaults.length; i++) {
    const missing = defaults[i];
    if (out.includes(missing)) continue;
    let at = 0;
    for (let j = i - 1; j >= 0; j--) {
      const p = out.indexOf(defaults[j]);
      if (p !== -1) {
        at = p + 1;
        break;
      }
    }
    out.splice(at, 0, missing);
  }
  return out;
}

const HOMIES_CUSTOM_TIER = 'homies-custom';

/** Raw provider spelling to tier, so a row's badges allocate no string. */
const TIER_BY_PROVIDER = new Map<string, string>();
const TIER_BY_PROVIDER_MAX = 64;

/**
 * The tier a badge belongs to: `platform` for the platform's own badges, else
 * its provider lowercased, except a Homies custom badge (by id or wear
 * category), which is the `homies-custom` tier. Rust's `badge_order::tier_id`
 * is the same rule (`tier_cases`).
 */
export function badgeTierId(provider: string | undefined, key?: string, category?: string): string {
  const raw = provider ?? '';
  let tier = TIER_BY_PROVIDER.get(raw);
  if (tier === undefined) {
    const p = raw.toLowerCase();
    tier = PLATFORM_PROVIDERS.has(p) ? 'platform' : p;
    if (TIER_BY_PROVIDER.size < TIER_BY_PROVIDER_MAX) TIER_BY_PROVIDER.set(raw, tier);
  }
  if (
    tier === 'homies' &&
    (category === HOMIES_CUSTOM_TIER || key === HOMIES_CUSTOM_TIER || key === `homies:${HOMIES_CUSTOM_TIER}`)
  ) {
    return HOMIES_CUSTOM_TIER;
  }
  return tier;
}

/** A resolved order as ranks: what every draw site sorts by. */
export interface BadgeOrderRank {
  /** The resolved order, every tier id once. */
  readonly order: readonly string[];
  /** Tier id to rank: 2 x its place in `order`. */
  readonly ranks: ReadonlyMap<string, number>;
  /** The rank of a provider in no list: right after the rightmost chat client. */
  readonly unknown: number;
  /** The order is the default: draw sites skip the sort. */
  readonly isDefault: boolean;
  /** `order` joined with commas. */
  readonly key: string;
  rankOf(tier: string): number;
  /** Ascending by rank; made once per rank object (no closure per render). */
  compare(a: { tier: string }, b: { tier: string }): number;
}

function makeRank(order: readonly string[]): BadgeOrderRank {
  const ranks = new Map<string, number>();
  order.forEach((id, i) => ranks.set(id, 2 * i));
  let lastClient = -1;
  order.forEach((id, i) => {
    if (BADGE_CHAT_CLIENT_TIERS.includes(id)) lastClient = i;
  });
  const unknown = lastClient === -1 ? Math.max(0, 2 * order.length - 1) : 2 * lastClient + 1;
  const key = order.join(',');
  const rankOf = (tier: string): number => ranks.get(tier) ?? unknown;
  return Object.freeze({
    order: Object.freeze([...order]),
    ranks,
    unknown,
    isDefault: key === BADGE_TIER_DEFAULT_ORDER.join(','),
    key,
    rankOf,
    compare: (a: { tier: string }, b: { tier: string }) => rankOf(a.tier) - rankOf(b.tier),
  });
}

/** The default order's rank object: one shared object. */
export const DEFAULT_BADGE_ORDER_RANK: BadgeOrderRank = makeRank(BADGE_TIER_DEFAULT_ORDER);

const RANK_BY_ARRAY = new WeakMap<readonly unknown[], BadgeOrderRank>();
const RANK_BY_KEY = new Map<string, BadgeOrderRank>();
const RANK_BY_KEY_MAX = 4;

/**
 * The rank of a stored order (`chat_design.badge_order`). The same array, or
 * any array with the same resolved order, gives the same object, so a settings
 * reread with an unchanged order changes no badge row's props. The content
 * cache keeps the last 4 orders; the identity cache empties itself.
 */
export function rankForStored(stored: readonly unknown[] | undefined): BadgeOrderRank {
  if (!stored || stored.length === 0) return DEFAULT_BADGE_ORDER_RANK;
  const hit = RANK_BY_ARRAY.get(stored);
  if (hit) return hit;
  const order = resolveBadgeOrder(stored);
  const key = order.join(',');
  let rank: BadgeOrderRank | undefined;
  if (key === DEFAULT_BADGE_ORDER_RANK.key) {
    rank = DEFAULT_BADGE_ORDER_RANK;
  } else {
    rank = RANK_BY_KEY.get(key);
    if (rank) {
      RANK_BY_KEY.delete(key);
    } else {
      rank = makeRank(order);
    }
    RANK_BY_KEY.set(key, rank);
    while (RANK_BY_KEY.size > RANK_BY_KEY_MAX) {
      const oldest = RANK_BY_KEY.keys().next().value as string;
      RANK_BY_KEY.delete(oldest);
    }
  }
  RANK_BY_ARRAY.set(stored, rank);
  return rank;
}

let lastEditKey = '';
let lastEditRank: BadgeOrderRank = DEFAULT_BADGE_ORDER_RANK;

/**
 * The rank of an order that is not stored (the preview's in-edit order). One
 * cache slot: the last order and its object, so a long drag never grows a cache.
 */
export function badgeOrderRank(order: readonly string[]): BadgeOrderRank {
  const resolved = resolveBadgeOrder(order);
  const key = resolved.join(',');
  if (key === DEFAULT_BADGE_ORDER_RANK.key) return DEFAULT_BADGE_ORDER_RANK;
  if (key === lastEditKey) return lastEditRank;
  lastEditKey = key;
  lastEditRank = makeRank(resolved);
  return lastEditRank;
}

/** `order` with `id` moved to index `to` (clamped); a copy, unchanged when `id` is absent. */
export function moveTier(order: readonly string[], id: string, to: number): string[] {
  const out = [...order];
  const from = out.indexOf(id);
  if (from === -1) return out;
  out.splice(from, 1);
  const at = Math.max(0, Math.min(out.length, Math.floor(to)));
  out.splice(at, 0, id);
  return out;
}

/** `order` with `a` and `b` trading places; a copy, unchanged when either is absent or they are one id. */
export function swapTiers(order: readonly string[], a: string, b: string): string[] {
  const out = [...order];
  const i = out.indexOf(a);
  const j = out.indexOf(b);
  if (i === -1 || j === -1 || i === j) return out;
  out[i] = b;
  out[j] = a;
  return out;
}

/** `badge-order-changed` as Rust sends it (`badge_order::BadgeOrderChanged`). */
export interface BadgeOrderChangedEvent {
  order: string[];
  rev: number;
  /** The window label of the page whose write this was; absent for Rust's own writes. */
  writer?: string;
}

/** What `edit_settings_list` answers for `chat_design.badge_order`. */
export interface BadgeOrderAnswer {
  outcome: 'applied' | 'unchanged' | 'stale';
  order: string[];
  rev: number;
}

/** Sorts `items` by their tier's rank, in place and stably; returns `items`. */
export function sortByTier<T extends { tier: string }>(items: T[], rank: BadgeOrderRank): T[] {
  items.sort(rank.compare);
  return items;
}

