import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import themes from '../themes/builtinThemes.json';
import { CHAT_BACKGROUND_OPTIONS, chatBackgroundAttr, normalizeChatBackground } from './chatBackground';

type Rgba = [number, number, number, number];

const css = readFileSync(join(__dirname, '../styles/globals.css'), 'utf8');
const LIGHT_THEMES = new Set(['solarized-sand', 'catppuccin-latte']);
const STRIPED_FLOOR = 4.6;
const MIN_STEPS: Record<string, number> = { gradient: 1.3, dots: 1.6, grid: 1.6, mesh: 1.3, vignette: 4 };
const MIN_STEPS_LIGHT_VIGNETTE = 2;
const PRESETS =CHAT_BACKGROUND_OPTIONS.map((o) => o.value).filter((v) => v !== 'default');

function parseColor(value: string): Rgba {
  const hex = /^#([0-9a-f]{6})$/i.exec(value.trim());
  if (hex) {
    const n = parseInt(hex[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1];
  }
  const rgba = /^rgba?\(([^)]+)\)$/.exec(value.trim());
  if (!rgba) throw new Error(`unparsed color ${value}`);
  const [r, g, b, a] = rgba[1].split(',').map((p) => parseFloat(p));
  return [r, g, b, a ?? 1];
}

function over(top: Rgba, base: Rgba): Rgba {
  const a = top[3];
  return [
    top[0] * a + base[0] * (1 - a),
    top[1] * a + base[1] * (1 - a),
    top[2] * a + base[2] * (1 - a),
    1,
  ];
}

function luminance([r, g, b]: Rgba): number {
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrast(a: Rgba, b: Rgba): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

function ruleBody(selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = new RegExp(`(?:^|\\n)${escaped}\\s*\\{([^}]*)\\}`).exec(css);
  if (!match) throw new Error(`no rule for ${selector}`);
  return match[1];
}

interface Layer {
  token: 'accent' | 'text-primary' | 'black';
  alpha: number;
}

function layersOf(body: string): Layer[] {
  const layers: Layer[] = [];
  for (const m of body.matchAll(/color-mix\(in srgb, var\(--color-([a-z-]+)\) ([\d.]+)%, transparent\)/g)) {
    layers.push({ token: m[1] as Layer['token'], alpha: parseFloat(m[2]) / 100 });
  }
  for (const m of body.matchAll(/rgba\(0, 0, 0, ([\d.]+)\)/g)) {
    layers.push({ token: 'black', alpha: parseFloat(m[1]) });
  }
  const expressions = body.match(/color-mix\(|rgba?\(|hsla?\(|hwb\(|oklch\(|oklab\(|lab\(|lch\(|color\(|#[0-9a-f]{3,8}\b/gi) ?? [];
  if (expressions.length !== layers.length) {
    throw new Error(`${expressions.length} color expressions but ${layers.length} parsed layers in: ${body}`);
  }
  return layers;
}

function layersFor(preset: string, light: boolean): Layer[] {
  const found =
    preset === 'vignette' && light
      ? layersOf(ruleBody('html[data-theme-tone="light"] [data-chat-bg="vignette"]'))
      : layersOf(ruleBody(`[data-chat-bg="${preset}"]`));
  expect(found.length, `${preset} has no parsed layer`).toBeGreaterThan(0);
  const strongest = new Map<Layer['token'], number>();
  for (const layer of found) strongest.set(layer.token, Math.max(strongest.get(layer.token) ?? 0, layer.alpha));
  return [...strongest].map(([token, alpha]) => ({ token, alpha }));
}

describe('chat background values', () => {
  it('reads only the six known styles and anything else as the plain ground', () => {
    for (const style of ['default', 'gradient', 'dots', 'grid', 'mesh', 'vignette']) {
      expect(normalizeChatBackground(style)).toBe(style);
    }
    for (const bad of [undefined, null, '', 'wallpaper', 'DOTS']) {
      expect(normalizeChatBackground(bad)).toBe('default');
    }
  });

  it('puts no attribute on the plain ground and the style on every other', () => {
    expect(chatBackgroundAttr('default')).toBeUndefined();
    expect(chatBackgroundAttr(undefined)).toBeUndefined();
    expect(chatBackgroundAttr('wallpaper')).toBeUndefined();
    expect(chatBackgroundAttr('grid')).toBe('grid');
  });
});

describe('chat background styles', () => {
  it('sets only background-image and background-size, never the shorthand or a filter', () => {
    for (const preset of PRESETS) {
      const body = ruleBody(`[data-chat-bg="${preset}"]`);
      expect(body).toMatch(/background-image:/);
      expect(body).not.toMatch(/(^|[\s;])background:/);
      expect(body).not.toMatch(/backdrop-filter/);
    }
  });

  it('caps every layer at the calibrated strength', () => {
    const caps: Record<string, number> = { gradient: 0.02, dots: 0.013, grid: 0.013, mesh: 0.02, vignette: 0.35 };
    for (const preset of PRESETS) {
      for (const layer of layersFor(preset, false)) expect(layer.alpha).toBeLessThanOrEqual(caps[preset] + 1e-9);
    }
    for (const layer of layersFor('vignette', true)) expect(layer.alpha).toBeLessThanOrEqual(0.05 + 1e-9);
  });

  it('switches the pattern off over video and in the overlay window', () => {
    expect(ruleBody('.chat-fullscreen-overlay [data-chat-surface]')).toMatch(/background-image:\s*none\s*!important/);
    expect(ruleBody('.sn-chat-overlay-frame [data-chat-bg]')).toMatch(/background-image:\s*none\s*!important/);
  });

  it('keeps primary and secondary text at 4.5:1 on every ground that reads at 4.5:1 without a style, striped rows included', () => {
    expect(themes.themes).toHaveLength(23);
    let checked = 0;
    for (const theme of themes.themes) {
      const p = theme.palette;
      const light = LIGHT_THEMES.has(theme.id);
      const background = over(parseColor(p.background), [0, 0, 0, 1]);
      const secondary = over(parseColor(p.backgroundSecondary), background);
      const surface = parseColor(p.surface);
      const tokens = { accent: parseColor(p.accent), 'text-primary': parseColor(p.textPrimary), black: [0, 0, 0, 1] as Rgba };
      for (const preset of PRESETS) {
        for (const layer of layersFor(preset, light)) {
          const color = tokens[layer.token];
          const ink: Rgba = [color[0], color[1], color[2], layer.alpha];
          const grounds: Array<[string, Rgba, Rgba, number]> = [
            ['background', background, over(ink, background), 4.5],
            ['secondary', secondary, over(ink, secondary), 4.5],
            ['striped background', over(surface, background), over(surface, over(ink, background)), STRIPED_FLOOR],
            ['striped secondary', over(surface, secondary), over(surface, over(ink, secondary)), STRIPED_FLOOR],
          ];
          for (const [name, plain, painted, floor] of grounds) {
            for (const text of [p.textPrimary, p.textSecondary]) {
              const before = contrast(over(parseColor(text), plain), plain);
              if (before < floor) continue;
              const ratio = contrast(over(parseColor(text), painted), painted);
              expect(ratio, `${theme.id} ${preset} ${layer.token} ${name} ${text}`).toBeGreaterThanOrEqual(4.5);
              checked += 1;
            }
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(0);
  });

  it('shows on every theme: each style moves its strongest spot off the plain ground by its minimum steps of 255', () => {
    for (const theme of themes.themes) {
      const p = theme.palette;
      const light = LIGHT_THEMES.has(theme.id);
      const background = over(parseColor(p.background), [0, 0, 0, 1]);
      const grounds = [background, over(parseColor(p.backgroundSecondary), background)];
      const tokens = { accent: parseColor(p.accent), 'text-primary': parseColor(p.textPrimary), black: [0, 0, 0, 1] as Rgba };
      for (const preset of PRESETS) {
        for (const ground of grounds) {
          let strongest = 0;
          for (const layer of layersFor(preset, light)) {
            const color = tokens[layer.token];
            const painted = over([color[0], color[1], color[2], layer.alpha], ground);
            strongest = Math.max(strongest, ...[0, 1, 2].map((i) => Math.abs(painted[i] - ground[i])));
          }
          expect(strongest, `${theme.id} ${preset}`).toBeGreaterThanOrEqual(
            light && preset === 'vignette' ? MIN_STEPS_LIGHT_VIGNETTE : MIN_STEPS[preset],
          );
        }
      }
    }
  });

  it('refuses a color it cannot parse and a rule with no color at all', () => {
    expect(() => layersOf('background-image: linear-gradient(hsl(0 0% 0% / 0.2), transparent);')).toThrow();
    expect(() => layersOf('background-image: linear-gradient(color-mix(in oklab, red 4%, transparent), transparent);')).toThrow();
    expect(layersOf('background-image: linear-gradient(rgba(0, 0, 0, 0.35), transparent);')).toHaveLength(1);
  });
});
