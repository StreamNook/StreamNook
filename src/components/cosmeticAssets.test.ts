// The badge detail card's large art: the manifest's `profile` cut when a badge
// lists one, its usual art otherwise, and never for reduced motion.
import { describe, expect, it, vi } from 'vitest';

vi.mock('../services/streamnookArt', () => ({ streamnookArtSrc: (url: string) => url }));

import { resolveCosmeticAsset } from './cosmeticAssets';

const usual = 'https://cdn.streamnook.app/badges/frost-2026.webp?v=1';
const large = 'https://cdn.streamnook.app/badges/frost-2026-256.webp?v=1';

describe('resolveCosmeticAsset large', () => {
  it('takes the profile cut for a large render', () => {
    const badge = { slug: 'frost-2026', asset_path: usual, asset_manifest: { version: 1, assets: { animated: usual, profile: large } } };
    expect(resolveCosmeticAsset(badge, { large: true })).toBe(large);
    expect(resolveCosmeticAsset(badge)).toBe(usual);
    expect(resolveCosmeticAsset(badge, { large: true, reducedMotion: true })).not.toBe(large);
  });

  it('keeps the usual art for a badge without a profile cut', () => {
    expect(resolveCosmeticAsset({ slug: 'seep', asset_path: usual }, { large: true })).toBe(usual);
  });
});
