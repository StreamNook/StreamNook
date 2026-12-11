import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import themes from '../themes/builtinThemes.json';
import fixture from '../themes/chatBackgroundStrength.fixture.json';
import {
  CHAT_BACKGROUND_LAYERS,
  CHAT_BACKGROUND_PRESETS,
  FINE_PATTERN_ALPHA,
  FINE_PATTERN_MAX_STRENGTH,
  MAX_CHAT_BACKGROUND_STRENGTH,
  TEXT_FLOOR,
  chatBackgroundContrasts,
  chatBackgroundFallbackStrengths,
  chatBackgroundFaint,
  chatBackgroundGrounds,
  chatBackgroundLightness,
  chatBackgroundLimit,
  chatBackgroundStrengths,
  minLightnessSteps,
  type ChatBackgroundLayer,
  type ChatBackgroundPreset,
  type ChatBackgroundStrengths,
} from '../themes/chatBackgroundStrength';
import { CHAT_BACKGROUND_OPTIONS, chatBackgroundAttr, normalizeChatBackground } from './chatBackground';

const css = readFileSync(join(__dirname, '../styles/globals.css'), 'utf8');
const LIGHT_THEMES = new Set(['solarized-sand', 'catppuccin-latte']);
const STRENGTH_FIXTURE = fixture as Record<string, ChatBackgroundStrengths>;

const TIGHT_THEMES: Record<string, ChatBackgroundPreset[]> = {
  dracula: ['gradient', 'mesh'],
  nord: ['gradient', 'dots', 'grid', 'mesh'],
  monokai: ['gradient', 'mesh'],
  'catppuccin-latte': ['gradient', 'dots', 'grid', 'mesh', 'vignette'],
  everforest: ['gradient', 'dots', 'grid', 'mesh'],
};

const PRESETS = CHAT_BACKGROUND_OPTIONS.map((o) => o.value).filter((v) => v !== 'default') as ChatBackgroundPreset[];

function ruleBody(selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = new RegExp(`(?:^|\\n)${escaped}\\s*\\{([^}]*)\\}`).exec(css);
  if (!match) throw new Error(`no rule for ${selector}`);
  return match[1];
}

const FACTOR =
  '(?:var\\(--chat-bg-strength-([a-z]+), 1\\)|min\\(var\\(--chat-bg-strength-([a-z]+), 1\\), ([\\d.]+)\\))';
const MIX = new RegExp(`color-mix\\(in srgb, var\\(--color-([a-z-]+)\\) calc\\(([\\d.]+)% \\* ${FACTOR}\\), transparent\\)`, 'g');
const BLACK = new RegExp(`rgba\\(0, 0, 0, calc\\(([\\d.]+) \\* ${FACTOR}\\)\\)`, 'g');

interface PaintedLayer extends ChatBackgroundLayer {
  variable: string;
}

function layersOf(body: string): PaintedLayer[] {
  const layers: PaintedLayer[] = [];
  for (const m of body.matchAll(MIX)) {
    layers.push({
      token: m[1] as ChatBackgroundLayer['token'],
      alpha: parseFloat(m[2]) / 100,
      maxStrength: m[5] ? parseFloat(m[5]) : MAX_CHAT_BACKGROUND_STRENGTH,
      variable: m[3] ?? m[4],
    });
  }
  for (const m of body.matchAll(BLACK)) {
    layers.push({
      token: 'black',
      alpha: parseFloat(m[1]),
      maxStrength: m[4] ? parseFloat(m[4]) : MAX_CHAT_BACKGROUND_STRENGTH,
      variable: m[2] ?? m[3],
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
  for (const layer of found) expect(layer.variable, `${preset} reads its own strength`).toBe(preset);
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

  it('draws the fine patterns at half the old line alpha with larger dots, so they sit under the dividers', () => {
    for (const preset of ['dots', 'grid'] as const) {
      for (const tone of ['dark', 'light'] as const) {
        expect(CHAT_BACKGROUND_LAYERS[preset][tone][0].alpha).toBe(FINE_PATTERN_ALPHA);
      }
      const strongest = FINE_PATTERN_ALPHA * FINE_PATTERN_MAX_STRENGTH;
      expect(strongest).toBeLessThanOrEqual(0.03);
    }
    expect(ruleBody('[data-chat-bg="dots"]')).toMatch(/\) 1\.25px,\s*transparent 1\.5px/);
    expect(ruleBody('[data-chat-bg="grid"]')).toContain('calc(1.5% * min(var(--chat-bg-strength-grid, 1), 2))');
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
    expect(() =>
      layersOf('background-image: linear-gradient(rgba(0, 0, 0, calc(0.35 * var(--chat-bg-strength, 1))), transparent);'),
    ).toThrow();
    expect(
      layersOf('background-image: linear-gradient(rgba(0, 0, 0, calc(0.35 * var(--chat-bg-strength-vignette, 1))), transparent);'),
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

  it('matches the committed fixture the phones mirror: theme, then style, then strength', () => {
    for (const theme of themes.themes) {
      expect(Object.keys(STRENGTH_FIXTURE[theme.id]).sort(), theme.id).toEqual([...CHAT_BACKGROUND_PRESETS].sort());
      expect(chatBackgroundStrengths(theme), theme.id).toEqual(STRENGTH_FIXTURE[theme.id]);
    }
  });

  it('keeps primary and secondary text at 4.5:1 for every style on every ground that reads at 4.5:1 without one, striped rows included', () => {
    const scaled = (k: ChatBackgroundStrengths, fraction: number): ChatBackgroundStrengths => ({
      gradient: k.gradient * fraction,
      dots: k.dots * fraction,
      grid: k.grid * fraction,
      mesh: k.mesh * fraction,
      vignette: k.vignette * fraction,
    });
    let checked = 0;
    for (const theme of themes.themes) {
      const k = STRENGTH_FIXTURE[theme.id];
      for (const reading of chatBackgroundContrasts(theme.palette, k)) {
        expect(reading.ratio, `${theme.id} ${reading.preset} ${reading.token} ${reading.ground} ${reading.text}`).toBeGreaterThanOrEqual(TEXT_FLOOR);
        checked += 1;
      }
      for (const fraction of [0, 0.25, 0.5, 0.75]) {
        for (const reading of chatBackgroundContrasts(theme.palette, scaled(k, fraction))) {
          expect(reading.ratio, `${theme.id} at ${fraction} of its strength`).toBeGreaterThanOrEqual(TEXT_FLOOR);
        }
      }
    }
    expect(checked).toBeGreaterThan(0);
  });

  it('gives each style the most it can carry alone, so the tightest style never dims the others', () => {
    for (const theme of themes.themes) {
      const k = STRENGTH_FIXTURE[theme.id];
      for (const preset of PRESETS) {
        const top = Math.max(...CHAT_BACKGROUND_LAYERS[preset][chatBackgroundGrounds(theme.palette).light ? 'light' : 'dark'].map((l) => l.maxStrength));
        if (k[preset] >= top) continue;
        const more = { ...k, [preset]: k[preset] + 0.01 };
        const worst = Math.min(...chatBackgroundContrasts(theme.palette, more).filter((c) => c.preset === preset).map((c) => c.ratio));
        expect(worst, `${theme.id} ${preset} has room left`).toBeLessThan(TEXT_FLOOR);
      }
    }
    const latte = chatBackgroundStrengths(themes.themes.find((t) => t.id === 'catppuccin-latte')!);
    expect(latte.dots).toBeGreaterThan(latte.vignette);
    expect(latte.gradient).toBeGreaterThan(latte.vignette);
    const sand = chatBackgroundStrengths(themes.themes.find((t) => t.id === 'solarized-sand')!);
    expect(sand.gradient).toBeGreaterThan(sand.mesh);
  });

  it('shows every style on every theme by its perceived lightness change, bar the computed tight list', () => {
    const tightFound: Record<string, ChatBackgroundPreset[]> = {};
    for (const theme of themes.themes) {
      for (const preset of PRESETS) {
        const change = chatBackgroundLightness(theme.palette, preset, STRENGTH_FIXTURE[theme.id][preset]);
        if (change < minLightnessSteps(preset)) (tightFound[theme.id] ??= []).push(preset);
      }
    }
    expect(tightFound).toEqual(TIGHT_THEMES);
  });

  it('explains every tight theme by the layer and ground that stop it', () => {
    for (const [id, presets] of Object.entries(TIGHT_THEMES)) {
      const theme = themes.themes.find((t) => t.id === id)!;
      for (const preset of presets) {
        const limit = chatBackgroundLimit(theme.palette, preset, STRENGTH_FIXTURE[id][preset]);
        const reason = limit
          ? `${id} ${preset}: ${limit.token} on ${limit.ground} with ${limit.text} reaches ${limit.ratio.toFixed(2)}:1`
          : `${id} ${preset}: not limited by contrast`;
        expect(limit, reason).not.toBeNull();
        expect(limit!.ratio, reason).toBeLessThan(TEXT_FLOOR);
        expect(limit!.ratio, reason).toBeGreaterThan(TEXT_FLOOR - 0.5);
      }
    }
  });

  it('shows the vignette past a 1x lift on a near-black theme', () => {
    const glass = themes.themes.find((t) => t.id === 'winters-glass')!;
    const k = STRENGTH_FIXTURE['winters-glass'].vignette;
    expect(k).toBeGreaterThan(1);
    expect(chatBackgroundLightness(glass.palette, 'vignette', k)).toBeGreaterThan(
      chatBackgroundLightness(glass.palette, 'vignette', 1) + 1,
    );
    expect(chatBackgroundLightness(glass.palette, 'vignette', k)).toBeGreaterThanOrEqual(minLightnessSteps('vignette') * 3);
  });

  it('caps the fine patterns at 2x and the vignette edge at 1x', () => {
    for (const preset of ['dots', 'grid'] as const) {
      for (const tone of ['dark', 'light'] as const) {
        for (const l of CHAT_BACKGROUND_LAYERS[preset][tone]) expect(l.maxStrength).toBe(FINE_PATTERN_MAX_STRENGTH);
      }
      expect(cssLayers(preset, false)[0].maxStrength).toBe(FINE_PATTERN_MAX_STRENGTH);
      for (const theme of themes.themes) expect(STRENGTH_FIXTURE[theme.id][preset]).toBeLessThanOrEqual(FINE_PATTERN_MAX_STRENGTH);
    }
    for (const preset of ['gradient', 'mesh'] as const) {
      for (const l of CHAT_BACKGROUND_LAYERS[preset].dark) expect(l.maxStrength).toBe(MAX_CHAT_BACKGROUND_STRENGTH);
    }
    for (const tone of ['dark', 'light'] as const) {
      const edge = CHAT_BACKGROUND_LAYERS.vignette[tone].find((l) => l.token === 'black')!;
      expect(edge.maxStrength).toBe(1);
    }
    expect(CHAT_BACKGROUND_LAYERS.vignette.dark.find((l) => l.token === 'text-primary')!.maxStrength).toBe(MAX_CHAT_BACKGROUND_STRENGTH);
  });

  it('reads an unreadable palette as the smallest built-in strength of each style and never throws', () => {
    const base = themes.themes[0].palette;
    const smallest = chatBackgroundFallbackStrengths();
    for (const preset of PRESETS) {
      expect(smallest[preset], preset).toBe(Math.min(...Object.values(STRENGTH_FIXTURE).map((k) => k[preset])));
    }
    expect(chatBackgroundStrengths({ palette: { ...base, background: 'not-a-color' } })).toEqual(smallest);
    expect(chatBackgroundStrengths({ palette: { ...base, textSecondary: '' } })).toEqual(smallest);
    expect(chatBackgroundStrengths({ palette: { ...base, accent: 'var(--x)' } })).toEqual(smallest);
  });

  it('calls a style faint exactly where its lightness change falls under the threshold', () => {
    const nord = themes.themes.find((t) => t.id === 'nord')!;
    const glass = themes.themes.find((t) => t.id === 'winters-glass')!;
    expect(chatBackgroundFaint(nord.palette, 'gradient', STRENGTH_FIXTURE.nord.gradient)).toBe(true);
    expect(chatBackgroundFaint(glass.palette, 'gradient', STRENGTH_FIXTURE['winters-glass'].gradient)).toBe(false);
    expect(chatBackgroundFaint({ ...glass.palette, background: 'not-a-color' }, 'gradient', 1)).toBe(false);
  });
});
