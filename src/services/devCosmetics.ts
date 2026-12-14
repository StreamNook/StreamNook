// Dev-only badge slots, the badge counterpart of devAtmospheres.ts. These entries
// merge into the catalog on dev builds only (import.meta.env.DEV), count as owned
// and equip without touching the server, so a candidate badge can be judged in
// real chat rows, the picker and the hover card before its `cosmetics` row exists.
// Assets come from the untracked dev-preview/ folder served by the Vite dev server.
import type { CosmeticCatalogEntry } from './supabaseService';

// Empty between candidates. A dev entry REPLACES a live row of the same slug, so
// remove an entry the moment its real row exists. An entry is the
// `CosmeticCatalogEntry` exactly as its future row. asset_path must be an
// absolute http(s) URL: resolveCosmeticAsset drops anything else and the badge
// would silently never render; use `${location.origin}/dev-preview/<file>` for a
// candidate not yet uploaded.
export const DEV_COSMETICS: CosmeticCatalogEntry[] = [];

const DEV_SLUGS = new Set(DEV_COSMETICS.map((c) => c.slug));

/** True for a dev-only slot, so the catalog treats it as owned and equips it
 *  locally on dev builds. Always false in production (the set is unreachable). */
export const isDevCosmetic = (slug: string | null | undefined): boolean =>
  !!import.meta.env.DEV && !!slug && DEV_SLUGS.has(slug);

// A dev badge equipped locally survives a reload through localStorage, since
// the server never hears about it.
const ACTIVE_KEY = 'sn_dev_active_cosmetic_v1';

export const readDevActiveCosmetic = (): { userId: string; slug: string } | null => {
  if (!import.meta.env.DEV) return null;
  try {
    const raw = localStorage.getItem(ACTIVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { userId?: unknown; slug?: unknown };
    if (typeof parsed.userId === 'string' && typeof parsed.slug === 'string' && DEV_SLUGS.has(parsed.slug)) {
      return { userId: parsed.userId, slug: parsed.slug };
    }
  } catch { /* ignore */ }
  return null;
};

export const writeDevActiveCosmetic = (userId: string, slug: string | null): void => {
  if (!import.meta.env.DEV) return;
  try {
    if (slug) localStorage.setItem(ACTIVE_KEY, JSON.stringify({ userId, slug }));
    else localStorage.removeItem(ACTIVE_KEY);
  } catch { /* ignore */ }
};
