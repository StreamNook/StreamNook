import type { PaletteItem, PaletteSection } from './commandPaletteSources';

export const EXACT_MATCH_SCORE = 1000;
export const EXACT_ALIAS_SCORE = 1500;
export const PREFIX_MATCH_FLOOR = 650;

export function scoreItem(item: PaletteItem, queryLower: string): number {
  if (!queryLower) return 0;

  if (item.alias) {
    if (item.alias === queryLower) return EXACT_ALIAS_SCORE;
    if (item.alias.startsWith(queryLower)) return 1200 - (item.alias.length - queryLower.length);
  }

  const title = item.title.toLowerCase();
  const subtitle = (item.subtitle ?? '').toLowerCase();
  const keywords = item.keywords ?? '';

  if (title === queryLower) return EXACT_MATCH_SCORE;
  if (item.exactNames?.some((n) => !!n && n.toLowerCase() === queryLower)) return EXACT_MATCH_SCORE;
  if (title.startsWith(queryLower)) return Math.max(PREFIX_MATCH_FLOOR, 700 - (title.length - queryLower.length));

  if (item.exactNames) {
    let bestLen = Infinity;
    for (const name of item.exactNames) {
      if (name && name.toLowerCase().startsWith(queryLower) && name.length < bestLen) {
        bestLen = name.length;
      }
    }
    if (bestLen < Infinity) {
      return Math.max(PREFIX_MATCH_FLOOR, 700 - (bestLen - queryLower.length));
    }
  }

  const titleIdx = title.indexOf(queryLower);
  if (titleIdx !== -1) return 500 - titleIdx;
  if (subtitle.includes(queryLower)) return 300;
  if (keywords.includes(queryLower)) return 200;

  if (item.strict) return -1;

  const maxGaps = queryLower.length * 2;
  let lastIdx = -1;
  let gaps = 0;
  for (const ch of queryLower) {
    const nextIdx = title.indexOf(ch, lastIdx + 1);
    if (nextIdx === -1) return -1;
    if (lastIdx !== -1) {
      gaps += nextIdx - lastIdx - 1;
      if (gaps > maxGaps) return -1;
    }
    lastIdx = nextIdx;
  }
  return 100 - Math.min(gaps, 80);
}

export function matchTier(score: number): number {
  if (score >= EXACT_MATCH_SCORE) return 4;
  if (score >= PREFIX_MATCH_FLOOR) return 3;
  if (score >= 400) return 2;
  if (score >= 200) return 1;
  return 0;
}

export function sectionMatchTier(score: number): number {
  if (score === EXACT_MATCH_SCORE || score === EXACT_ALIAS_SCORE) return 4;
  if (score >= PREFIX_MATCH_FLOOR) return 3;
  if (score >= 400) return 2;
  if (score >= 200) return 1;
  return 0;
}

export function compareStreamerItems(
  a: Pick<PaletteItem, 'score' | 'channel'>,
  b: Pick<PaletteItem, 'score' | 'channel'>,
): number {
  const tierDiff = matchTier(b.score ?? 0) - matchTier(a.score ?? 0);
  if (tierDiff !== 0) return tierDiff;
  const liveDiff = Number(Boolean(b.channel?.live)) - Number(Boolean(a.channel?.live));
  if (liveDiff !== 0) return liveDiff;
  const viewerDiff = (b.channel?.viewers ?? 0) - (a.channel?.viewers ?? 0);
  if (viewerDiff !== 0) return viewerDiff;
  return (b.score ?? 0) - (a.score ?? 0);
}

function isPromotableChannel(item: Pick<PaletteItem, 'section' | 'channel'>): boolean {
  return item.section !== 'Streamers' || item.channel === undefined || item.channel.live;
}

function followedBeforeOfflineNamesakes(
  order: PaletteSection[],
  items: readonly Pick<PaletteItem, 'section' | 'score' | 'channel'>[],
  liveExact: ReadonlySet<PaletteSection>,
): PaletteSection[] {
  const followedMatches = items.some(
    (it) => it.section === 'Followed Channels' && (it.score ?? -1) >= PREFIX_MATCH_FLOOR,
  );
  const streamers = order.indexOf('Streamers');
  const followed = order.indexOf('Followed Channels');
  if (!followedMatches || liveExact.has('Streamers') || streamers === -1 || followed < streamers) return order;
  const next: PaletteSection[] = order.filter((s) => s !== 'Followed Channels');
  next.splice(streamers, 0, 'Followed Channels');
  return next;
}

export function orderSections(
  base: readonly PaletteSection[],
  items: readonly Pick<PaletteItem, 'section' | 'score' | 'channel'>[],
  prefer: readonly PaletteSection[] = [],
): PaletteSection[] {
  const exact = new Set<PaletteSection>();
  const promotableExact = new Set<PaletteSection>();
  for (const it of items) {
    if (it.score === EXACT_MATCH_SCORE || it.score === EXACT_ALIAS_SCORE) {
      exact.add(it.section);
      if (isPromotableChannel(it)) promotableExact.add(it.section);
    }
  }
  const rank = (s: PaletteSection, allowed: ReadonlySet<PaletteSection>) => {
    if (!allowed.has(s)) return prefer.length;
    const i = prefer.indexOf(s);
    return i === -1 ? prefer.length : i;
  };
  if (exact.size > 0) {
    const first = base.filter((s) => exact.has(s)).sort((a, b) => rank(a, promotableExact) - rank(b, promotableExact));
    return followedBeforeOfflineNamesakes([...first, ...base.filter((s) => !exact.has(s))], items, promotableExact);
  }

  if (prefer.length === 0) return [...base];

  const baseIndex = new Map<PaletteSection, number>();
  base.forEach((s, idx) => baseIndex.set(s, idx));

  let firstPreferIdx = Infinity;
  for (const p of prefer) {
    const idx = baseIndex.get(p);
    if (idx !== undefined && idx < firstPreferIdx) firstPreferIdx = idx;
  }
  if (firstPreferIdx === Infinity) return [...base];

  const preferSet = new Set<PaletteSection>(prefer);
  const promoted = new Set<PaletteSection>();
  for (const it of items) {
    const score = it.score ?? -1;
    if (score < PREFIX_MATCH_FLOOR) continue;
    const idx = baseIndex.get(it.section);
    if (idx !== undefined && idx < firstPreferIdx) return [...base];
    if (preferSet.has(it.section) && isPromotableChannel(it)) promoted.add(it.section);
  }
  if (promoted.size === 0) return [...base];

  const first = base.filter((s) => promoted.has(s)).sort((a, b) => rank(a, promoted) - rank(b, promoted));
  return [...first, ...base.filter((s) => !promoted.has(s))];
}

export function stillMatchingChannels(items: readonly PaletteItem[], queryLower: string): PaletteItem[] {
  if (queryLower.length < 2) return [];
  return items.filter(
    (item) =>
      item.title.toLowerCase().includes(queryLower) ||
      Boolean(item.channel?.login && item.channel.login.toLowerCase().includes(queryLower)) ||
      Boolean(item.exactNames?.some((n) => !!n && n.toLowerCase().includes(queryLower))),
  );
}
