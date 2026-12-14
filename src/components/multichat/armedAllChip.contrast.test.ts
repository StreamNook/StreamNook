// The armed All chip's label ink holds 4.5:1 on its tinted glass in every
// built-in theme, over the glaze floor at Glassiness 0 and over the bare
// surface at Glassiness 1.

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { needsLightContentOn } from '../../themes';
import builtin from '../../themes/builtinThemes.json';

type Rgb = [number, number, number];

const css = readFileSync(resolve(__dirname, '../../styles/globals.css'), 'utf8');

function cssColor(pattern: RegExp): string {
  const match = pattern.exec(css);
  if (!match) throw new Error(`globals.css is missing ${pattern}`);
  return match[1];
}

const darkInk = cssColor(/\.sn-armed-chip-ink\s*\{\s*color:\s*(#[0-9a-fA-F]{6})/);
const lightInk = cssColor(
  /html\[data-theme-tone="light"\]\s+\.sn-armed-chip-ink\s*\{\s*color:\s*(#[0-9a-fA-F]{6})/,
);
const tintPercent = Number(
  cssColor(/\.chrome-glaze--tinted\s*\{[^}]*?color-mix\(in srgb, var\(--color-accent\) (\d+)%/),
);

function hex(value: string): Rgb {
  const h = value.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as Rgb;
}

function over(fg: Rgb, alpha: number, bg: Rgb): Rgb {
  return fg.map((c, i) => c * alpha + bg[i] * (1 - alpha)) as Rgb;
}

function luminance(color: Rgb): number {
  const [r, g, b] = color.map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

function rgbaOf(value: string): { rgb: Rgb; alpha: number } {
  if (value.startsWith('#')) return { rgb: hex(value), alpha: 1 };
  const [r, g, b, a = 1] = (value.match(/[\d.]+/g) ?? []).map(Number);
  return { rgb: [r, g, b], alpha: a };
}

interface ThemeRow {
  id: string;
  palette: {
    background: string;
    backgroundSecondary: string;
    backgroundTertiary: string;
    accent: string;
  };
}

describe('armed All chip label contrast', () => {
  const rows = (builtin as unknown as { themes: ThemeRow[] }).themes;

  it('puts the tone-aware ink on the armed chip in the router', () => {
    const router = readFileSync(resolve(__dirname, 'SplitInputRouter.tsx'), 'utf8');
    const armed = /effectiveBroadcast\s*\?\s*'([^']*chrome-glaze--tinted[^']*)'/.exec(router);
    expect(armed).not.toBeNull();
    expect(armed![1].split(' ')).toContain('sn-armed-chip-ink');
    expect(armed![1]).not.toMatch(/\btext-(textPrimary|background)\b/);
  });

  it('covers every built-in theme in both tones', () => {
    expect(rows).toHaveLength(23);
    const tones = new Set(rows.map((t) => needsLightContentOn(t.palette.background)));
    expect(tones.size).toBe(2);
  });

  it.each(rows.map((t) => [t.id, t] as const))('%s holds 4.5:1 at Glassiness 0 and 1', (_id, theme) => {
    const p = theme.palette;
    const background = hex(p.background);
    const secondary = rgbaOf(p.backgroundSecondary);
    const surfaces: Rgb[] = [background, over(secondary.rgb, secondary.alpha, background)];
    const ink = hex(needsLightContentOn(p.background) ? darkInk : lightInk);
    const accent = hex(p.accent);

    const glassinessZero = over(accent, tintPercent / 100, hex(p.backgroundTertiary));
    expect(contrast(ink, glassinessZero), `${theme.id} at Glassiness 0`).toBeGreaterThanOrEqual(4.5);

    for (const surface of surfaces) {
      const glassinessOne = over(accent, tintPercent / 100, surface);
      expect(contrast(ink, glassinessOne), `${theme.id} at Glassiness 1`).toBeGreaterThanOrEqual(4.5);
    }
  });
});
