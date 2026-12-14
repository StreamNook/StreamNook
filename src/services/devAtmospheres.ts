// Dev-only atmosphere slots: these entries merge into the catalog on dev builds
// only (import.meta.env.DEV), so a candidate asset can be judged in the real app
// before a row is ever inserted. The asset is served by the Vite dev server from
// the untracked dev-preview/ folder at the repo root.
import type { Atmosphere } from './atmospheres';

// A dev entry REPLACES a live row of the same id on dev builds, so remove an
// entry the moment its real row exists. An entry is the `Atmosphere` object
// exactly as its future `atmospheres` row, with `image` pointing at
// `${location.origin}/dev-preview/<file>` until the asset is on the CDN.
export const DEV_ATMOSPHERES: Atmosphere[] = [];

const DEV_IDS = new Set(DEV_ATMOSPHERES.map((a) => a.id));

export const isDevAtmosphere = (id: string | null | undefined): boolean =>
  !!import.meta.env.DEV && !!id && DEV_IDS.has(id);
