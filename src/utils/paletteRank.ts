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

  const haystack = `${title} ${subtitle} ${keywords}`;
  let lastIdx = -1;
  let gaps = 0;
  for (const ch of queryLower) {
    const nextIdx = haystack.indexOf(ch, lastIdx + 1);
    if (nextIdx === -1) return -1;
    if (lastIdx !== -1) gaps += nextIdx - lastIdx - 1;
    lastIdx = nextIdx;
  }
  return 100 - Math.min(gaps, 80);
}

export function orderSections(
  base: readonly PaletteSection[],
  items: readonly Pick<PaletteItem, 'section' | 'score'>[],
  prefer: readonly PaletteSection[] = [],
): PaletteSection[] {
  const exact = new Set<PaletteSection>();
  for (const it of items) {
    if (it.score === EXACT_MATCH_SCORE || it.score === EXACT_ALIAS_SCORE) exact.add(it.section);
  }
  const rank = (s: PaletteSection) => {
    const i = prefer.indexOf(s);
    return i === -1 ? prefer.length : i;
  };
  if (exact.size > 0) {
    const first = base.filter((s) => exact.has(s)).sort((a, b) => rank(a) - rank(b));
    return [...first, ...base.filter((s) => !exact.has(s))];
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
    if (preferSet.has(it.section)) promoted.add(it.section);
  }
  if (promoted.size === 0) return [...base];

  const first = base.filter((s) => promoted.has(s)).sort((a, b) => rank(a) - rank(b));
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
