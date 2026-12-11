import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import themes from '../themes/builtinThemes.json';
import fixture from '../themes/chatBackgroundStrength.fixture.json';
import {
  CHAT_BACKGROUND_LAYERS,
  CHAT_BACKGROUND_PRESETS,
  MAX_CHAT_BACKGROUND_STRENGTH,
  chatBackgroundContrasts,
  chatBackgroundGrounds,
  chatBackgroundStrength,
  chatBackgroundSteps,
  type ChatBackgroundLayer,
  type ChatBackgroundPreset,
} from '../themes/chatBackgroundStrength';
import { CHAT_BACKGROUND_OPTIONS, chatBackgroundAttr, normalizeChatBackground } from './chatBackground';

const css = readFileSync(join(__dirname, '../styles/globals.css'), 'utf8');
const themeIndexSource = readFileSync(join(__dirname, '../themes/index.ts'), 'utf8');
const LIGHT_THEMES = new Set(['solarized-sand', 'catppuccin-latte']);
const MIN_STEPS = 3;
const STRENGTH_FIXTURE = fixture as Record<string, number>;

const TIGHT_THEMES: Record<string, { reason: string; floors: Partial<Record<ChatBackgroundPreset, number>> }> = {
  'catppuccin-latte': {
    reason: 'light ground whose secondary text leaves almost no contrast headroom above 4.5:1',
    floors: { gradient: 1.5, dots: 1, grid: 1, mesh: 1.5 },
  },
  nord: {
    reason: 'secondary text sits just above 4.5:1 on its grounds',
    floors: { gradient: 2.4, dots: 2.5, grid: 2.5, mesh: 2.5 },
  },
  everforest: {
    reason: 'secondary text sits just above 4.5:1 on its grounds',
    floors: { gradient: 2.7, dots: 2.5, grid: 2.5, mesh: 2.7 },
  },
};

const PRESETS = CHAT_BACKGROUND_OPTIONS.map((o) => o.value).filter((v) => v !== 'default') as ChatBackgroundPreset[];

function ruleBody(selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = new RegExp(`(?:^|\\n)${escaped}\\s*\\{([^}]*)\\}`).exec(css);
  if (!match) throw new Error(`no rule for ${selector}`);
  return match[1];
}

const FACTOR = '(?:var\\(--chat-bg-strength, 1\\)|min\\(var\\(--chat-bg-strength, 1\\), ([\\d.]+)\\))';
const MIX = new RegExp(`color-mix\\(in srgb, var\\(--color-([a-z-]+)\\) calc\\(([\\d.]+)% \\* ${FACTOR}\\), transparent\\)`, 'g');
const BLACK = new RegExp(`rgba\\(0, 0, 0, calc\\(([\\d.]+) \\* ${FACTOR}\\)\\)`, 'g');

function layersOf(body: string): ChatBackgroundLayer[] {
  const layers: ChatBackgroundLayer[] = [];
  for (const m of body.matchAll(MIX)) {
    layers.push({
      token: m[1] as ChatBackgroundLayer['token'],
      alpha: parseFloat(m[2]) / 100,
      maxStrength: m[3] ? parseFloat(m[3]) : MAX_CHAT_BACKGROUND_STRENGTH,
    });
  }
  for (const m of body.matchAll(BLACK)) {
    layers.push({
      token: 'black',
      alpha: parseFloat(m[1]),
      maxStrength: m[2] ? parseFloat(m[2]) : MAX_CHAT_BACKGROUND_STRENGTH,
    });
  }
  const expressions = body.match(/color-mix\(|rgba?\(|hsla?\(|hwb\(|oklch\(|oklab\(|lab\(|lch\(|color\(|#[0-9a-f]{3,8}\b/gi) ?? [];
  if (expressions.length !== layers.length) {
    throw new Error(`${expressions.length} color expressions but ${layers.length} parsed layers in: ${body}`);
  }
  return layers;
}

function cssLayers(preset: string, light: boolean): ChatBackgroundLayer[] {
  const found =
    preset === 'vignette' && light
      ? layersOf(ruleBody('html[data-theme-tone="light"] [data-chat-bg="vignette"]'))
      : layersOf(ruleBody(`[data-chat-bg="${preset}"]`));
  expect(found.length, `${preset} has no parsed layer`).toBeGreaterThan(0);
  const strongest = new Map<string, ChatBackgroundLayer>();
  for (const layer of found) {
    const seen = strongest.get(layer.token);
    if (!seen || layer.alpha > seen.alpha) strongest.set(layer.token, layer);
  }
  return [...strongest.values()];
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

  it('paints exactly the layers of the strength table, each scaled by the theme strength', () => {
    expect([...PRESETS].sort()).toEqual([...CHAT_BACKGROUND_PRESETS].sort());
    for (const preset of PRESETS) {
      for (const light of [false, true]) {
        const table = CHAT_BACKGROUND_LAYERS[preset][light ? 'light' : 'dark'];
        const painted = cssLayers(preset, light);
        expect(painted.length, `${preset} ${light ? 'light' : 'dark'}`).toBe(table.length);
        for (const want of table) {
          const got = painted.find((l) => l.token === want.token);
          expect(got, `${preset} ${want.token}`).toBeDefined();
          expect(got!.alpha).toBeCloseTo(want.alpha, 9);
          expect(got!.maxStrength).toBe(want.maxStrength);
        }
      }
    }
  });

  it('switches the pattern off over video and in the overlay window', () => {
    expect(ruleBody('.chat-fullscreen-overlay [data-chat-surface]')).toMatch(/background-image:\s*none\s*!important/);
    expect(ruleBody('.sn-chat-overlay-frame [data-chat-bg]')).toMatch(/background-image:\s*none\s*!important/);
  });

  it('refuses a color it cannot parse, a layer with no strength factor, and a rule with no color at all', () => {
    expect(() => layersOf('background-image: linear-gradient(hsl(0 0% 0% / 0.2), transparent);')).toThrow();
    expect(() => layersOf('background-image: linear-gradient(color-mix(in oklab, red 4%, transparent), transparent);')).toThrow();
    expect(() =>
      layersOf('background-image: linear-gradient(color-mix(in srgb, var(--color-accent) 4%, transparent), transparent);'),
    ).toThrow();
    expect(
      layersOf('background-image: linear-gradient(rgba(0, 0, 0, calc(0.35 * var(--chat-bg-strength, 1))), transparent);'),
    ).toHaveLength(1);
  });
});

describe('chat background strength per theme', () => {
  it('has one strength for every built-in theme, and light themes are the two light ones', () => {
    expect(themes.themes).toHaveLength(23);
    expect(Object.keys(STRENGTH_FIXTURE).sort()).toEqual(themes.themes.map((t) => t.id).sort());
    for (const theme of themes.themes) {
      expect(chatBackgroundGrounds(theme.palette).light, theme.id).toBe(LIGHT_THEMES.has(theme.id));
    }
  });

  it('matches the committed fixture the phones mirror', () => {
    for (const theme of themes.themes) {
      expect(chatBackgroundStrength(theme), theme.id).toBe(STRENGTH_FIXTURE[theme.id]);
    }
  });

  it('keeps primary and secondary text at 4.5:1 for every style on every ground that reads at 4.5:1 without one, striped rows included', () => {
    let checked = 0;
    for (const theme of themes.themes) {
      const k = STRENGTH_FIXTURE[theme.id];
      for (const reading of chatBackgroundContrasts(theme.palette, k)) {
        expect(reading.ratio, `${theme.id} ${reading.preset} ${reading.token} ${reading.ground} ${reading.text}`).toBeGreaterThanOrEqual(4.5);
        checked += 1;
      }
      for (const fraction of [0, 0.25, 0.5, 0.75]) {
        for (const reading of chatBackgroundContrasts(theme.palette, k * fraction)) {
          expect(reading.ratio, `${theme.id} at ${fraction} of its strength`).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
    expect(checked).toBeGreaterThan(0);
  });

  it('shows every style on every theme by at least 3 of 255 steps, bar the listed tight themes', () => {
    for (const theme of themes.themes) {
      const k = STRENGTH_FIXTURE[theme.id];
      const tight = TIGHT_THEMES[theme.id];
      for (const preset of PRESETS) {
        const steps = chatBackgroundSteps(theme.palette, preset, k);
        const floor = tight?.floors[preset];
        if (floor === undefined) {
          expect(steps, `${theme.id} ${preset}`).toBeGreaterThanOrEqual(MIN_STEPS);
        } else {
          expect(steps, `${theme.id} ${preset} (${tight.reason})`).toBeGreaterThanOrEqual(floor);
          expect(steps, `${theme.id} ${preset} no longer tight`).toBeLessThan(MIN_STEPS);
        }
      }
    }
  });

  it('reads an unreadable palette as strength 1 and never throws', () => {
    const base = themes.themes[0].palette;
    expect(chatBackgroundStrength({ palette: { ...base, background: 'not-a-color' } })).toBe(1);
    expect(chatBackgroundStrength({ palette: { ...base, textSecondary: '' } })).toBe(1);
    expect(chatBackgroundStrength({ palette: { ...base, accent: 'var(--x)' } })).toBe(1);
  });

  it('is written to the root once per theme apply', () => {
    expect(themeIndexSource).toContain("root.style.setProperty('--chat-bg-strength', String(chatBackgroundStrength(theme)));");
  });
});
