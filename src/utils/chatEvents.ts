// Chat events as one vocabulary across platforms: which category a notice
// belongs to, whether the viewer has hidden that category for that platform,
// and the values a custom wording template can draw on.
//
// The category table is a copy of Rust's `chat_row_view::EVENT_CATEGORIES`,
// pinned to it by the Rust test `the_web_category_table_matches`. Rows the
// rule engine evaluated carry `metadata.event_key` and never read it; it stays
// for rows the engine never saw (a notice Rust could not parse, which arrives
// as a raw line) and for the stream overlay, which also runs without Rust.
import type { EventCategory, EventTemplateContext } from '../components/overlay/overlayConfig';

export type { EventCategory };

const CATEGORY_OF: Record<string, EventCategory> = {
  sub: 'subscription', resub: 'subscription', primepaidupgrade: 'subscription',
  giftpaidupgrade: 'subscription', anongiftpaidupgrade: 'subscription',
  standardpayforward: 'subscription', communitypayforward: 'subscription',
  membership: 'subscription', sharedchatnotice: 'subscription',
  subgift: 'gift', submysterygift: 'gift', anonsubgift: 'gift', anonsubmysterygift: 'gift',
  membergift: 'gift', giftedsub: 'gift', tiktok_gift: 'gift', kick_gift: 'gift', kick_gifted: 'gift',
  raid: 'raid', unraid: 'raid',
  announcement: 'announcement', ritual: 'announcement',
  viewermilestone: 'milestone', watchstreak: 'milestone', bitsbadgetier: 'milestone',
  charitydonation: 'cheer', cheer: 'cheer', bits: 'cheer', superchat: 'cheer', superticker: 'cheer', supersticker: 'cheer',
  tiktok_follow: 'follow', tiktok_share: 'follow', follow: 'follow', kick_follow: 'follow',
  emotelevelingchestshare: 'legendary',
};

export function categoryOf(msgType: string | undefined | null): EventCategory | null {
  return msgType ? (CATEGORY_OF[msgType] ?? null) : null;
}

export interface EventLikeMessage {
  provider?: string;
  metadata?: { msg_type?: string; bits_amount?: number; rules_evaluated?: boolean; event_key?: string | null };
  tags?: Map<string, string> | Record<string, string>;
}

const tagOf = (tags: EventLikeMessage['tags'], key: string): string | undefined =>
  !tags ? undefined : tags instanceof Map ? tags.get(key) : tags[key];

/**
 * "provider:category" for an event row, or null for an ordinary message. A
 * Twitch cheer is an ordinary message carrying a bit count, so it is promoted
 * here the way the overlay does it.
 */
export function eventKeyOf(message: EventLikeMessage): string | null {
  // The rule engine's answer wins: it is the one list (Rust).
  if (message.metadata?.rules_evaluated) return message.metadata.event_key ?? null;
  const provider = message.provider ?? 'twitch';
  const msgType = message.metadata?.msg_type ?? tagOf(message.tags, 'msg-id');
  let category = categoryOf(msgType);
  if (!category && provider === 'twitch') {
    // A channel points redemption row (Rust names its reward in
    // `sn-reward-title`, which the overlay also counts as one). A reward
    // redeemed with text is that viewer's own message, not an event.
    if (tagOf(message.tags, 'sn-reward-title')) category = 'redemption';
    const bits = message.metadata?.bits_amount ?? Number(tagOf(message.tags, 'bits') ?? 0);
    if (!category && bits > 0) category = 'cheer';
  }
  return category ? `${provider}:${category}` : null;
}

export function isHiddenEvent(message: EventLikeMessage, hidden: readonly string[] | undefined): boolean {
  if (!hidden || hidden.length === 0) return false;
  const key = eventKeyOf(message);
  return key !== null && hidden.includes(key);
}

export function isModActionRow(message: EventLikeMessage | null | undefined): boolean {
  return tagOf(message?.tags, 'sn-mod-action') === '1';
}

const SUB_PLAN_LABELS: Record<string, string> = {
  Prime: 'Prime',
  '1000': 'Tier 1',
  '2000': 'Tier 2',
  '3000': 'Tier 3',
};

const count = (v: string | undefined): number | undefined => {
  if (!v) return undefined;
  const n = Number.parseInt(v, 10);
  return Number.isFinite(n) && n > 0 ? n : undefined;
};
const text = (v: string | undefined): string | undefined => (v && v.trim() ? v.trim() : undefined);

const TIER_WORD_RANK: Record<string, number> = { uncommon: 2, rare: 3, epic: 4, divine: 5 };

const chestTierRank = (raw: string | undefined): number => {
  const v = (raw ?? '').trim().toLowerCase();
  if (/^[2-5]$/.test(v)) return Number(v);
  const chest = /^chest_tier_([2-5])$/.exec(v);
  if (chest) return Number(chest[1]);
  return TIER_WORD_RANK[v] ?? 0;
};

/** The emote tokens an Emote Chest share notice names, rarest first like the card, space-joined. */
const chestEmotes = (tags: Map<string, string>): string | undefined => {
  const pulls: { token: string; rank: number }[] = [];
  for (let n = 0; n < 10 && tags.get(`msg-param-emote-id-${n}`); n++) {
    const token = text(tags.get(`msg-param-emote-token-${n}`));
    if (token) pulls.push({ token, rank: chestTierRank(tags.get(`msg-param-emote-rarity-${n}`)) });
  }
  pulls.sort((a, b) => b.rank - a.rank);
  return pulls.length > 0 ? pulls.map((p) => p.token).join(' ') : undefined;
};

/**
 * The values a wording template can use, read off a notice's IRC tags. Mirrors
 * the overlay's context so a template written for one works in the other.
 */
export function chatEventTemplateContext(
  tags: Map<string, string>,
  category: EventCategory,
  extra: { username?: string; displayName?: string; provider?: string; bits?: number; channel?: string; time?: string; defaultText?: string },
): EventTemplateContext {
  const plan = tags.get('msg-param-sub-plan');
  const months = count(tags.get('msg-param-cumulative-months')) ?? count(tags.get('msg-param-months'));
  const tierDigit = plan && /^[123]000$/.test(plan) ? Number.parseInt(plan.charAt(0), 10) : undefined;
  const platform = ({ twitch: 'Twitch', kick: 'Kick', youtube: 'YouTube', tiktok: 'TikTok' } as Record<string, string>)[
    extra.provider ?? 'twitch'
  ] ?? 'Twitch';
  return {
    username: extra.displayName || extra.username || undefined,
    userLogin: extra.username || undefined,
    tier: plan ? (SUB_PLAN_LABELS[plan] ?? plan) : text(tags.get('msg-param-sub-plan-name')),
    tierNumber: tierDigit,
    planName: text(tags.get('msg-param-sub-plan-name')),
    months,
    years: months && months >= 12 ? Math.floor(months / 12) : undefined,
    streak: category === 'milestone' ? count(tags.get('msg-param-value')) : count(tags.get('msg-param-streak-months')),
    giftMonths: count(tags.get('msg-param-gift-months')),
    multimonth: count(tags.get('msg-param-multimonth-duration')),
    priorGifter: text(tags.get('msg-param-prior-gifter-display-name')),
    recipient: text(tags.get('msg-param-recipient-display-name')),
    recipientLogin: text(tags.get('msg-param-recipient-user-name')),
    count: count(tags.get('msg-param-mass-gift-count')),
    gifterTotal: count(tags.get('msg-param-sender-count')),
    bits: extra.bits && extra.bits > 0 ? extra.bits : undefined,
    charity: text(tags.get('msg-param-charity-name')),
    amount: undefined,
    viewers: count(tags.get('msg-param-viewerCount')),
    points: count(tags.get('msg-param-copoReward')),
    emotes: category === 'legendary' ? chestEmotes(tags) : undefined,
    channel: extra.channel,
    platform,
    time: extra.time,
    default: extra.defaultText,
  };
}
