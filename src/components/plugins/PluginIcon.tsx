// One place that decides what image represents a plugin in the marketplace.
// Resolution order:
//   1. an explicit icon the plugin shipped (icon_url)
//   2. for first-party (official) plugins: the StreamNook logo
//   3. otherwise: the GitHub avatar of an author whose handle the source
//      verified (an unverified name is never guessed into someone's avatar)
//   4. last resort (e.g. an avatar that 404s): a neutral glyph on a tier tint
// So first-party plugins carry the brand automatically and verified authors
// wear their own face, with no per-plugin icon files required.

import { useState } from 'react';
import { PuzzlePiece } from 'phosphor-react';
import type { PluginTier } from '../../types/plugins';
import streamNookLogo from '../../assets/streamnook-logo-128.webp';

// Canonical bevel recipe lives in globals.css as --bevel-tile.
const TILE_BEVEL = 'var(--bevel-tile)';

const TIER_TINT: Record<PluginTier, string> = {
  A: 'rgba(110, 200, 160, 0.16)',
  B: 'rgba(225, 185, 120, 0.16)',
  C: 'rgba(225, 130, 130, 0.16)',
};

/** GitHub serves any user's or org's avatar at https://github.com/<name>.png. */
function githubAvatar(handle: string, size: number): string {
  return `https://github.com/${encodeURIComponent(handle)}.png?size=${size}`;
}

interface PluginIconProps {
  iconUrl?: string | null;
  /** First-party plugin: falls back to the StreamNook logo. */
  official?: boolean;
  /** Author handle (a GitHub username); its avatar is the third-party fallback only when verified. */
  author?: string;
  authorVerified?: boolean;
  tier: PluginTier;
  /** Container sizing + rounding classes, e.g. "h-11 w-11 rounded-xl". */
  sizeClass: string;
  /** Lucide glyph size for the last-resort fallback. */
  glyphSize: number;
}

export function PluginIcon({
  iconUrl,
  official,
  author,
  authorVerified,
  tier,
  sizeClass,
  glyphSize,
}: PluginIconProps) {
  const [failed, setFailed] = useState(false);
  const isLogo = !iconUrl && !!official;
  const resolved = iconUrl
    ? iconUrl
    : official
      ? streamNookLogo
      : author && authorVerified
        ? githubAvatar(author, glyphSize * 4)
        : null;
  const showImage = !!resolved && !failed;
  return (
    // A span (with display:flex from the class) so the icon can sit inside
    // text containers like <p> without invalid DOM nesting.
    <span
      className={`flex flex-shrink-0 items-center justify-center overflow-hidden ${sizeClass}`}
      style={showImage ? undefined : { background: TIER_TINT[tier], boxShadow: TILE_BEVEL }}
    >
      {showImage ? (
        <img
          src={resolved}
          alt=""
          // The portrait brand logo is shown whole; square avatars/icons fill.
          className={`h-full w-full ${isLogo ? 'object-contain' : 'object-cover'}`}
          loading="lazy"
          onError={() => setFailed(true)}
        />
      ) : (
        <PuzzlePiece size={glyphSize} weight="fill" className="text-textPrimary" />
      )}
    </span>
  );
}

export default PluginIcon;
