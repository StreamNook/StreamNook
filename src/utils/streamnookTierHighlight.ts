// StreamNook tier-aware highlight color and wash helpers.
// Resolves WCAG-verified border colors for dark and light chat surfaces and
// computes hex-alpha background washes compatible with Android WebView.
import type { HighlightDisplayStyle } from '../types';

export type StreamnookHighlightTier = 'ethereal' | 'mythic';

export const STREAMNOOK_TIER_COLORS: Record<'dark' | 'light', Record<StreamnookHighlightTier, string>> = {
  dark: {
    ethereal: '#A78BFA',
    mythic: '#FBBF24',
  },
  light: {
    ethereal: '#6D28D9',
    mythic: '#92400E',
  },
};

export function streamnookTierKey(tier: string | undefined | null): StreamnookHighlightTier | null {
  if (tier === 'ethereal' || tier === 'mythic') return tier;
  return null;
}

export function streamnookTierColor(tier: StreamnookHighlightTier, isDark: boolean): string {
  return STREAMNOOK_TIER_COLORS[isDark ? 'dark' : 'light'][tier];
}

export function streamnookTierWashAlphaHex(opacityPct: number, isDark: boolean): string | null {
  const clamped = Math.max(0, Math.min(100, opacityPct));
  const capped = Math.min(clamped, isDark ? 8 : 10);
  if (capped <= 0) return null;
  return Math.round((capped / 100) * 255)
    .toString(16)
    .padStart(2, '0');
}

export function streamnookTierWash(
  color: string,
  displayStyle: HighlightDisplayStyle,
  opacityPct: number,
  isDark: boolean,
): string | undefined {
  if (displayStyle !== 'standard' && displayStyle !== 'solid') return undefined;
  const alphaHex = streamnookTierWashAlphaHex(opacityPct, isDark);
  if (!alphaHex) return undefined;
  if (displayStyle === 'solid') {
    return `linear-gradient(90deg, ${color}${alphaHex}, ${color}${alphaHex})`;
  }
  return `linear-gradient(90deg, ${color}${alphaHex}, transparent 85%)`;
}
