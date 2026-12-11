import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import themes from '../themes/builtinThemes.json';
import { CHAT_BACKGROUND_OPTIONS, chatBackgroundAttr, normalizeChatBackground } from './chatBackground';

type Rgba = [number, number, number, number];

const css = readFileSync(join(__dirname, '../styles/globals.css'), 'utf8');
const LIGHT_THEMES = new Set(['solarized-sand', 'catppuccin-latte']);
const PRESETS = CHAT_BACKGROUND_OPTIONS.map((o) => o.value).filter((v) => v !== 'default');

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
  return layers;
}

function layersFor(preset: string, light: boolean): Layer[] {
  const found =
    preset === 'vignette' && light
      ? layersOf(ruleBody('html[data-theme-tone="light"] [data-chat-bg="vignette"]'))
      : layersOf(ruleBody(`[data-chat-bg="${preset}"]`));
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
    const caps: Record<string, number> = { gradient: 0.055, dots: 0.04, grid: 0.03, mesh: 0.04, vignette: 0.09 };
    for (const preset of PRESETS) {
      for (const layer of layersFor(preset, false)) expect(layer.alpha).toBeLessThanOrEqual(caps[preset]);
    }
    for (const layer of layersFor('vignette', true)) expect(layer.alpha).toBeLessThanOrEqual(0.05);
  });

  it('switches the pattern off over video and in the overlay window', () => {
    expect(ruleBody('.chat-fullscreen-overlay [data-chat-surface]')).toMatch(/background-image:\s*none\s*!important/);
    expect(ruleBody('.sn-chat-overlay-frame [data-chat-bg]')).toMatch(/background-image:\s*none\s*!important/);
  });

  it('keeps primary and secondary text at 4.5:1 on every built-in theme and every style', () => {
    expect(themes.themes).toHaveLength(23);
    for (const theme of themes.themes) {
      const p = theme.palette;
      const light = LIGHT_THEMES.has(theme.id);
      const background = over(parseColor(p.background), [0, 0, 0, 1]);
      const grounds = [background, over(parseColor(p.backgroundSecondary), background)];
      const tokens = { accent: parseColor(p.accent), 'text-primary': parseColor(p.textPrimary), black: [0, 0, 0, 1] as Rgba };
      for (const preset of PRESETS) {
        for (const ground of grounds) {
          let painted = ground;
          for (const layer of layersFor(preset, light)) {
            const color = tokens[layer.token];
            painted = over([color[0], color[1], color[2], layer.alpha], painted);
          }
          for (const text of [p.textPrimary, p.textSecondary]) {
            const ratio = contrast(over(parseColor(text), painted), painted);
            expect(ratio, `${theme.id} ${preset} ${text}`).toBeGreaterThanOrEqual(4.5);
          }
        }
      }
    }
  });
});
