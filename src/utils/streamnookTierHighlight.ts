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

const NAME_FLOOR = 4.5;

type Rgb = [number, number, number];

function parseHex(color: string): Rgb | null {
  const m = /^#([0-9a-f]{6})$/i.exec(color.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mixRgb(top: Rgb, bottom: Rgb, amount: number): Rgb {
  return [0, 1, 2].map((i) => top[i] * amount + bottom[i] * (1 - amount)) as Rgb;
}

function luminance([r, g, b]: Rgb): number {
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrastRatio(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const toHex = (rgb: Rgb): string =>
  '#' + rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');

/** A name color moved toward the readable end until it holds 4.5:1 on the
 *  chat ground under the strongest tier wash. A ground that is not a plain
 *  hex leaves the color as it was. */
export function streamnookTierNameColor(
  color: string,
  tier: StreamnookHighlightTier,
  isDark: boolean,
  groundHex: string,
): string {
  const ink = parseHex(color);
  const base = parseHex(groundHex);
  const wash = parseHex(streamnookTierColor(tier, isDark));
  const alphaHex = streamnookTierWashAlphaHex(100, isDark);
  if (!ink || !base || !wash || !alphaHex) return color;
  const ground = mixRgb(wash, base, parseInt(alphaHex, 16) / 255).map(Math.round) as Rgb;
  const target: Rgb = isDark ? [255, 255, 255] : [0, 0, 0];
  for (let step = 0; step <= 20; step += 1) {
    const candidate = mixRgb(target, ink, step / 20).map(Math.round) as Rgb;
    if (contrastRatio(candidate, ground) >= NAME_FLOOR) return step === 0 ? color : toHex(candidate);
  }
  return toHex(target);
}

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
