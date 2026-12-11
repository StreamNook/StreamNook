// How strongly a theme can carry the chat background styles. One table holds
// the designed look of every style at strength 1; a theme's strength is the
// largest multiplier at which every style keeps primary and secondary text at
// 4.5:1 on every ground the chat paints. applyTheme writes it once per theme as
// --chat-bg-strength and the CSS multiplies each layer's alpha by it.

export type ChatBackgroundPreset = 'gradient' | 'dots' | 'grid' | 'mesh' | 'vignette';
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
export const CHAT_BACKGROUND_PRESETS: ChatBackgroundPreset[] = ['gradient', 'dots', 'grid', 'mesh', 'vignette'];

const layer = (token: ChatBackgroundToken, alpha: number, maxStrength = MAX_CHAT_BACKGROUND_STRENGTH): ChatBackgroundLayer => ({
  token,
  alpha,
  maxStrength,
});

export const CHAT_BACKGROUND_LAYERS: Record<ChatBackgroundPreset, { dark: ChatBackgroundLayer[]; light: ChatBackgroundLayer[] }> = {
  gradient: { dark: [layer('accent', 0.04)], light: [layer('accent', 0.04)] },
  dots: { dark: [layer('text-primary', 0.03)], light: [layer('text-primary', 0.03)] },
  grid: { dark: [layer('text-primary', 0.03)], light: [layer('text-primary', 0.03)] },
  mesh: {
    dark: [layer('accent', 0.04), layer('text-primary', 0.03)],
    light: [layer('accent', 0.04), layer('text-primary', 0.03)],
  },
  vignette: { dark: [layer('accent', 0.02, 1), layer('black', 0.35, 1)], light: [layer('black', 0.05, 1)] },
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

export function chatBackgroundContrasts(palette: ChatBackgroundPalette, strength: number): ChatBackgroundContrast[] {
  const grounds = chatBackgroundGrounds(palette);
  const checks = readings(palette, grounds);
  const results: ChatBackgroundContrast[] = [];
  for (const preset of CHAT_BACKGROUND_PRESETS) {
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
  }
  return results;
}

export function chatBackgroundSteps(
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
      strongest = Math.max(strongest, ...[0, 1, 2].map((i) => Math.abs(painted[i] - base[i])));
    }
    least = Math.min(least, strongest);
  }
  return least;
}

const holds = (palette: ChatBackgroundPalette, strength: number): boolean =>
  chatBackgroundContrasts(palette, strength).every((c) => c.ratio >= TEXT_FLOOR);

export function chatBackgroundStrength(theme: { palette: ChatBackgroundPalette }): number {
  try {
    const { palette } = theme;
    if (holds(palette, MAX_CHAT_BACKGROUND_STRENGTH)) return MAX_CHAT_BACKGROUND_STRENGTH;
    let low = 0;
    let high = MAX_CHAT_BACKGROUND_STRENGTH;
    for (let i = 0; i < 16; i += 1) {
      const mid = (low + high) / 2;
      if (holds(palette, mid)) low = mid;
      else high = mid;
    }
    return Math.floor(low * 1000) / 1000;
  } catch {
    return 1;
  }
}
