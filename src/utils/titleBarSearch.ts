// What the title bar's search lists under its field (SN-758): channels only,
// the way the field reads ("Search" up where you watch). Live follows that
// match come first and land at once from memory; Twitch's own search fills in
// the rest when it answers. One row per channel (a follow the search also
// found stays a follow). Everything else (settings, categories, actions) is a
// press away in the full palette, which the list's last row opens with the
// same text.
import { dedupePaletteItems, type PaletteItem } from './commandPaletteSources';
import { scoreItem } from './paletteRank';

/** Live follows shown before Twitch's answer. */
export const TITLE_BAR_SEARCH_FOLLOWED_MAX = 3;
/** Channel rows in all. */
export const TITLE_BAR_SEARCH_MAX = 6;
/** Characters before anything is searched (the palette's own floor). */
export const TITLE_BAR_SEARCH_MIN_CHARS = 2;

export function titleBarSearchRows(
  query: string,
  followed: readonly PaletteItem[],
  searched: readonly PaletteItem[],
): PaletteItem[] {
  const q = query.trim().toLowerCase();
  if (q.length < TITLE_BAR_SEARCH_MIN_CHARS) return [];
  // A follow shows only when its name holds the text: the palette's fuzzy
  // rank would also match the game it plays ("su" for Super Mario), which in
  // a list of channels reads as a wrong answer.
  const follows = followed
    .filter((item) => [item.title, ...(item.exactNames ?? [])].some((n) => !!n && n.toLowerCase().includes(q)))
    .map((item) => ({ item, score: scoreItem(item, q) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, TITLE_BAR_SEARCH_FOLLOWED_MAX)
    .map((s) => s.item);
  return dedupePaletteItems([...follows, ...searched.filter((s) => s.channel)]).slice(0, TITLE_BAR_SEARCH_MAX);
}
