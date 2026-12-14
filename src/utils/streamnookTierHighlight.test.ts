import { describe, expect, it } from 'vitest';
import themes from '../themes/builtinThemes.json';
import {
  streamnookTierColor,
  streamnookTierNameColor,
  streamnookTierWashAlphaHex,
  type StreamnookHighlightTier,
} from './streamnookTierHighlight';

type Rgb = [number, number, number];

const rgb = (hex: string): Rgb => {
  const n = parseInt(hex.slice(1, 7), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

const luminance = ([r, g, b]: Rgb): number => {
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
};

const contrast = (a: Rgb, b: Rgb): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const washed = (tier: StreamnookHighlightTier, isDark: boolean, ground: string): Rgb => {
  const a = parseInt(streamnookTierWashAlphaHex(100, isDark)!, 16) / 255;
  const wash = rgb(streamnookTierColor(tier, isDark));
  const base = rgb(ground);
  return [0, 1, 2].map((i) => wash[i] * a + base[i] * (1 - a)) as Rgb;
};

const isDarkGround = (hex: string): boolean => luminance(rgb(hex)) < 0.4;

describe('streamnookTierNameColor', () => {
  const NAMES = ['#c47a00', '#b8860b', '#ffd700', '#ffff00', '#9acd32', '#ff69b4', '#1e90ff', '#8a2be2', '#808080', '#ffffff', '#000000'];

  it('holds every name at 4.5:1 or better on the washed ground of every built-in theme', () => {
    for (const theme of themes.themes) {
      const ground = theme.palette.background;
      if (!ground.startsWith('#') || ground.length !== 7) continue;
      const isDark = isDarkGround(ground);
      for (const tier of ['ethereal', 'mythic'] as const) {
        for (const name of NAMES) {
          const out = streamnookTierNameColor(name, tier, isDark, ground);
          const ratio = contrast(rgb(out), washed(tier, isDark, ground));
          expect(ratio, `${theme.id} ${tier} ${name} -> ${out}`).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });

  it('leaves a name that already reads, and a ground it cannot read, as it was', () => {
    expect(streamnookTierNameColor('#ffffff', 'ethereal', true, '#141418')).toBe('#ffffff');
    expect(streamnookTierNameColor('#c47a00', 'mythic', false, 'var(--color-background)')).toBe('#c47a00');
  });

  it('moves a name that fails toward the readable end and keeps its hue', () => {
    const out = streamnookTierNameColor('#c47a00', 'mythic', false, '#eff1f5');
    expect(out).not.toBe('#c47a00');
    const [r, g, b] = rgb(out);
    expect(r).toBeGreaterThan(g);
    expect(g).toBeGreaterThan(b);
  });
});
