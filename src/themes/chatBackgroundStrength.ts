// How strongly a theme can carry each chat background style. One table holds
// the designed look of every style at strength 1; a theme's strength for a
// style is the largest multiplier at which that style alone keeps primary and
// secondary text at 4.5:1 on every ground the chat paints. applyTheme writes
// each one once per theme as --chat-bg-strength-<style> and the CSS multiplies
// that style's layer alphas by it.

import fixture from './chatBackgroundStrength.fixture.json';

export type ChatBackgroundPreset = 'gradient' | 'dots' | 'grid' | 'mesh' | 'vignette';
export type ChatBackgroundStrengths = Record<ChatBackgroundPreset, number>;
export type ChatBackgroundToken = 'accent' | 'text-primary' | 'black';

export interface ChatBackgroundLayer {
  token: ChatBackgroundToken;
  alpha: number;
  maxStrength: number;
}

export interface ChatBackgroundPalette {
  background: string;
  backgroundSecondary: string;
  surface: string;
  textPrimary: string;
  textSecondary: string;
  accent: string;
}

export type Rgba = [number, number, number, number];

export const MAX_CHAT_BACKGROUND_STRENGTH = 3;
export const TEXT_FLOOR = 4.5;
export const STRIPED_FLOOR = 4.6;
export const FINE_PATTERN_MAX_STRENGTH = 2;
export const FINE_PATTERN_ALPHA = 0.015;
export const WASH_MIN_STEPS = 2;
export const FINE_MIN_STEPS = 1.5;
export const CHAT_BACKGROUND_PRESETS: ChatBackgroundPreset[] = ['gradient', 'dots', 'grid', 'mesh', 'vignette'];
export const FINE_PATTERNS: ChatBackgroundPreset[] = ['dots', 'grid'];

export const minLightnessSteps = (preset: ChatBackgroundPreset): number =>
  FINE_PATTERNS.includes(preset) ? FINE_MIN_STEPS : WASH_MIN_STEPS;

const layer = (token: ChatBackgroundToken, alpha: number, maxStrength = MAX_CHAT_BACKGROUND_STRENGTH): ChatBackgroundLayer => ({
  token,
  alpha,
  maxStrength,
});

export const CHAT_BACKGROUND_LAYERS: Record<ChatBackgroundPreset, { dark: ChatBackgroundLayer[]; light: ChatBackgroundLayer[] }> = {
  gradient: { dark: [layer('accent', 0.04)], light: [layer('accent', 0.04)] },
  dots: {
    dark: [layer('text-primary', FINE_PATTERN_ALPHA, FINE_PATTERN_MAX_STRENGTH)],
    light: [layer('text-primary', FINE_PATTERN_ALPHA, FINE_PATTERN_MAX_STRENGTH)],
  },
  grid: {
    dark: [layer('text-primary', FINE_PATTERN_ALPHA, FINE_PATTERN_MAX_STRENGTH)],
    light: [layer('text-primary', FINE_PATTERN_ALPHA, FINE_PATTERN_MAX_STRENGTH)],
  },
  mesh: {
    dark: [layer('accent', 0.04), layer('text-primary', 0.03)],
    light: [layer('accent', 0.04), layer('text-primary', 0.03)],
  },
  vignette: { dark: [layer('text-primary', 0.03), layer('black', 0.35, 1)], light: [layer('black', 0.05, 1)] },
};

export const chatBackgroundLayers = (preset: ChatBackgroundPreset, light: boolean): ChatBackgroundLayer[] =>
  CHAT_BACKGROUND_LAYERS[preset][light ? 'light' : 'dark'];

export const effectiveAlpha = (l: ChatBackgroundLayer, strength: number): number =>
  Math.min(1, l.alpha * Math.min(strength, l.maxStrength));

export function parseChatColor(value: string): Rgba {
  const text = value.trim().toLowerCase();
  if (text === 'transparent') return [0, 0, 0, 0];
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/.exec(text);
  if (hex) {
    const digits = hex[1].length === 3 ? [...hex[1]].map((c) => c + c).join('') : hex[1];
    const n = parseInt(digits.slice(0, 6), 16);
    const a = digits.length === 8 ? parseInt(digits.slice(6), 16) / 255 : 1;
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255, a];
  }
  const fn = /^rgba?\(([^)]+)\)$/.exec(text);
  if (fn) {
    const parts = fn[1].split(/[\s,/]+/).filter(Boolean).map((p) => parseFloat(p));
    if (parts.length >= 3 && parts.slice(0, 3).every((n) => Number.isFinite(n))) {
      const a = parts[3] ?? 1;
      return [parts[0], parts[1], parts[2], Number.isFinite(a) ? a : 1];
    }
  }
  throw new Error(`unparsed color ${value}`);
}

export function over(top: Rgba, base: Rgba): Rgba {
  const a = top[3];
  return [
    top[0] * a + base[0] * (1 - a),
    top[1] * a + base[1] * (1 - a),
    top[2] * a + base[2] * (1 - a),
    1,
  ];
}

const luminance = ([r, g, b]: Rgba): number => {
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
};

export function contrast(a: Rgba, b: Rgba): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const BLACK: Rgba = [0, 0, 0, 1];

export const isLightGround = (background: Rgba): boolean =>
  (0.2126 * background[0] + 0.7152 * background[1] + 0.0722 * background[2]) / 255 >= 0.5;

export interface ChatBackgroundGrounds {
  light: boolean;
  background: Rgba;
  secondary: Rgba;
  surface: Rgba;
  tokens: Record<ChatBackgroundToken, Rgba>;
}

export function chatBackgroundGrounds(palette: ChatBackgroundPalette): ChatBackgroundGrounds {
  const background = over(parseChatColor(palette.background), BLACK);
  const secondary = over(parseChatColor(palette.backgroundSecondary), background);
  return {
    light: isLightGround(background),
    background,
    secondary,
    surface: parseChatColor(palette.surface),
    tokens: {
      accent: parseChatColor(palette.accent),
      'text-primary': parseChatColor(palette.textPrimary),
      black: BLACK,
    },
  };
}

export interface ChatBackgroundContrast {
  preset: ChatBackgroundPreset;
  token: ChatBackgroundToken;
  ground: string;
  text: string;
  ratio: number;
}

interface Reading {
  name: string;
  base: Rgba;
  striped: boolean;
  text: string;
  textColor: Rgba;
  floor: number;
}

function readings(palette: ChatBackgroundPalette, grounds: ChatBackgroundGrounds): Reading[] {
  const found: Reading[] = [];
  const bases: Array<[string, Rgba, boolean, number]> = [
    ['background', grounds.background, false, TEXT_FLOOR],
    ['secondary', grounds.secondary, false, TEXT_FLOOR],
    ['striped background', grounds.background, true, STRIPED_FLOOR],
    ['striped secondary', grounds.secondary, true, STRIPED_FLOOR],
  ];
  for (const [name, base, striped, floor] of bases) {
    const plain = striped ? over(grounds.surface, base) : base;
    for (const text of [palette.textPrimary, palette.textSecondary]) {
      const textColor = parseChatColor(text);
      if (contrast(over(textColor, plain), plain) < floor) continue;
      found.push({ name, base, striped, text, textColor, floor });
    }
  }
  return found;
}

function presetContrasts(
  grounds: ChatBackgroundGrounds,
  checks: Reading[],
  preset: ChatBackgroundPreset,
  strength: number,
): ChatBackgroundContrast[] {
  const results: ChatBackgroundContrast[] = [];
  for (const l of chatBackgroundLayers(preset, grounds.light)) {
    const color = grounds.tokens[l.token];
    const ink: Rgba = [color[0], color[1], color[2], effectiveAlpha(l, strength)];
    for (const check of checks) {
      const painted = over(ink, check.base);
      const ground = check.striped ? over(grounds.surface, painted) : painted;
      results.push({
        preset,
        token: l.token,
        ground: check.name,
        text: check.text,
        ratio: contrast(over(check.textColor, ground), ground),
      });
    }
  }
  return results;
}

export function chatBackgroundContrasts(
  palette: ChatBackgroundPalette,
  strength: number | ChatBackgroundStrengths,
): ChatBackgroundContrast[] {
  const grounds = chatBackgroundGrounds(palette);
  const checks = readings(palette, grounds);
  return CHAT_BACKGROUND_PRESETS.flatMap((preset) =>
    presetContrasts(grounds, checks, preset, typeof strength === 'number' ? strength : strength[preset]),
  );
}

const lightness = ([r, g, b]: Rgba): number => {
  const y = luminance([r, g, b, 1]);
  return y > 216 / 24389 ? 116 * Math.cbrt(y) - 16 : (24389 / 27) * y;
};

export function chatBackgroundLightness(
  palette: ChatBackgroundPalette,
  preset: ChatBackgroundPreset,
  strength: number,
): number {
  const grounds = chatBackgroundGrounds(palette);
  let least = Infinity;
  for (const base of [grounds.background, grounds.secondary]) {
    let strongest = 0;
    for (const l of chatBackgroundLayers(preset, grounds.light)) {
      const color = grounds.tokens[l.token];
      const painted = over([color[0], color[1], color[2], effectiveAlpha(l, strength)], base);
      strongest = Math.max(strongest, Math.abs(lightness(painted) - lightness(base)));
    }
    least = Math.min(least, strongest);
  }
  return least;
}

export interface ChatBackgroundLimit {
  token: ChatBackgroundToken;
  ground: string;
  text: string;
  ratio: number;
}

const topStrength = (preset: ChatBackgroundPreset, light: boolean): number =>
  Math.max(...chatBackgroundLayers(preset, light).map((l) => l.maxStrength));

const searchStrength = (
  grounds: ChatBackgroundGrounds,
  checks: Reading[],
  preset: ChatBackgroundPreset,
): number => {
  const holds = (k: number): boolean => presetContrasts(grounds, checks, preset, k).every((c) => c.ratio >= TEXT_FLOOR);
  const top = topStrength(preset, grounds.light);
  if (holds(top)) return top;
  let low = 0;
  let high = top;
  for (let i = 0; i < 16; i += 1) {
    const mid = (low + high) / 2;
    if (holds(mid)) low = mid;
    else high = mid;
  }
  return Math.floor(low * 1000) / 1000;
};

const builtInFloor = (preset: ChatBackgroundPreset): number =>
  Math.min(...Object.values(fixture as Record<string, ChatBackgroundStrengths>).map((s) => s[preset]));

export function chatBackgroundFallbackStrengths(): ChatBackgroundStrengths {
  const [gradient, dots, grid, mesh, vignette] = CHAT_BACKGROUND_PRESETS.map(builtInFloor);
  return { gradient, dots, grid, mesh, vignette };
}

export function chatBackgroundStrengths(theme: { palette: ChatBackgroundPalette }): ChatBackgroundStrengths {
  try {
    const grounds = chatBackgroundGrounds(theme.palette);
    const checks = readings(theme.palette, grounds);
    const [gradient, dots, grid, mesh, vignette] = CHAT_BACKGROUND_PRESETS.map((preset) =>
      searchStrength(grounds, checks, preset),
    );
    return { gradient, dots, grid, mesh, vignette };
  } catch {
    return chatBackgroundFallbackStrengths();
  }
}

export function chatBackgroundLimit(
  palette: ChatBackgroundPalette,
  preset: ChatBackgroundPreset,
  strength: number,
): ChatBackgroundLimit | null {
  const grounds = chatBackgroundGrounds(palette);
  if (strength >= topStrength(preset, grounds.light)) return null;
  const checks = readings(palette, grounds);
  const probe = Math.min(strength + 0.01, topStrength(preset, grounds.light));
  const tightest = presetContrasts(grounds, checks, preset, probe).reduce((a, b) => (b.ratio < a.ratio ? b : a));
  return { token: tightest.token, ground: tightest.ground, text: tightest.text, ratio: tightest.ratio };
}

/** The catalog key for the tag on the chat background setting for a style held faint by contrast; the phones show the same words. */
export const CHAT_BACKGROUND_FAINT_TAG_KEY = 'chat-background-strength-faint';

/** Faint only when text contrast holds the style back, so the note's reason is always true. */
export function chatBackgroundFaint(
  palette: ChatBackgroundPalette,
  preset: ChatBackgroundPreset,
  strength: number,
): boolean {
  try {
    if (strength >= topStrength(preset, chatBackgroundGrounds(palette).light)) return false;
    return chatBackgroundLightness(palette, preset, strength) < minLightnessSteps(preset);
  } catch {
    return false;
  }
}
