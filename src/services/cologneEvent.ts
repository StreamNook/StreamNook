// CS2 Major Cologne 2026 event cosmetic, earned by watching the Major in-app.
// Layers: background (free once earned), coin (add-on for supporters), border
// (add-on for subscribers). The add-ons are suffix flags on the single
// `profile_theme` string so they stay viewer-readable with no schema change.

export const MAJOR_COLOGNE_ACCOLADE_ID = 'cs2_major_cologne_2026';

export const MAJOR_COLOGNE_THEME_ID = 'cs2-major-cologne';

export interface CologneCosmetics {
  coin: boolean;
  frame: boolean;
}

export function isCologneTheme(theme: string | null | undefined): boolean {
  return typeof theme === 'string' && theme.startsWith(MAJOR_COLOGNE_THEME_ID);
}

export function parseCologneTheme(theme: string | null | undefined): CologneCosmetics | null {
  if (!isCologneTheme(theme)) return null;
  return { coin: theme!.includes('+coin'), frame: theme!.includes('+border') };
}

export function buildCologneTheme(c: CologneCosmetics): string {
  return MAJOR_COLOGNE_THEME_ID + (c.coin ? '+coin' : '') + (c.frame ? '+border' : '');
}
