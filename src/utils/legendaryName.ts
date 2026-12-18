// Legendary emotes (Twitch Emote Chests): the wire types the Rust core sends,
// the display rule for a name (its family plain, the rarity word it ends with
// in the tier color), rarest-first order, and Twitch's image address by id.
import type { SevenTvTier } from './staticEmoteUrl';

export type LegendaryTier = 'uncommon' | 'rare' | 'epic' | 'divine';

export interface LegendaryMark {
  tier: LegendaryTier;
  family: string;
}

export interface LegendaryPull {
  id: string;
  token: string;
  tier: LegendaryTier;
}

export const LEGENDARY_TIERS: readonly LegendaryTier[] = ['uncommon', 'rare', 'epic', 'divine'];

export const LEGENDARY_TIER_WORD_KEY: Record<LegendaryTier, string> = {
  uncommon: 'legendary-tier-uncommon',
  rare: 'legendary-tier-rare',
  epic: 'legendary-tier-epic',
  divine: 'legendary-tier-divine',
};

const TIER_SUFFIX: Record<LegendaryTier, string> = {
  uncommon: 'Uncommon',
  rare: 'Rare',
  epic: 'Epic',
  divine: 'Divine',
};

const TIER_RANK: Record<LegendaryTier, number> = { uncommon: 1, rare: 2, epic: 3, divine: 4 };

export function isLegendaryTier(value: unknown): value is LegendaryTier {
  return value === 'uncommon' || value === 'rare' || value === 'epic' || value === 'divine';
}

export function splitLegendaryName(name: string, mark: LegendaryMark): { family: string; suffix: string } | null {
  if (!isLegendaryTier(mark.tier)) return null;
  const suffix = TIER_SUFFIX[mark.tier];
  if (name.length <= suffix.length || !name.endsWith(suffix)) return null;
  return { family: name.slice(0, name.length - suffix.length), suffix };
}

export function rarestFirst(pulls: readonly LegendaryPull[] | null | undefined): LegendaryPull[] {
  return (pulls ?? [])
    .filter((pull) => !!pull && typeof pull.id === 'string' && pull.id !== '' && isLegendaryTier(pull.tier))
    .map((pull, at) => ({ pull, at }))
    .sort((a, b) => TIER_RANK[b.pull.tier] - TIER_RANK[a.pull.tier] || a.at - b.at)
    .map(({ pull }) => pull);
}

export const NAME_MARK = '';

export function splitAroundMark(sentence: string): [string, string] | null {
  const at = sentence.indexOf(NAME_MARK);
  return at < 0 ? null : [sentence.slice(0, at), sentence.slice(at + NAME_MARK.length)];
}

export function twitchEmoteImageUrl(
  id: string,
  { still, dark, tier }: { still: boolean; dark: boolean; tier: SevenTvTier },
): string {
  const scale = tier === '1x' ? '1.0' : tier === '2x' ? '2.0' : '3.0';
  return `https://static-cdn.jtvnw.net/emoticons/v2/${encodeURIComponent(id)}/${still ? 'static' : 'default'}/${dark ? 'dark' : 'light'}/${scale}`;
}
