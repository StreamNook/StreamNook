import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => undefined) }));

import builtIn from '../themes/builtinThemes.json';
import { needsLightContentOn, WINDOW_FLOOR } from '../themes';
import { overVideoVars } from '../mobile/chat/overVideo';
import { LEGENDARY_TIERS, type LegendaryTier } from './legendaryName';

type Rgb = [number, number, number];
type Tone = 'dark' | 'light';
interface Palette {
  background: string;
  backgroundSecondary: string;
  backgroundTertiary: string;
  highlight: { purple: string; blue: string };
}

const read = (rel: string) => readFileSync(resolve(__dirname, rel), 'utf8').replace(/\r\n/g, '\n');
const css = read('../styles/globals.css');
const overlaySource = read('../components/overlay/OverlayChat.tsx');

const token = (tier: LegendaryTier, tone: Tone): string => {
  const found = new RegExp(`--legendary-${tier}-${tone}: (#[0-9a-f]{6});`).exec(css);
  if (!found) throw new Error(`globals.css has no --legendary-${tier}-${tone}`);
  return found[1];
};

const ruleBody = (selector: string): string => {
  const at = css.indexOf(`${selector} {`);
  if (at < 0) throw new Error(`globals.css has no ${selector}`);
  return css.slice(at + selector.length + 2, css.indexOf('}', at));
};

const rgba = (color: string): [number, number, number, number] => {
  const value = color.trim();
  const hex = /^#([0-9a-f]{6})$/i.exec(value);
  if (hex) {
    const n = parseInt(hex[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1];
  }
  const fn = /^rgba?\(([^)]+)\)$/i.exec(value);
  if (!fn) throw new Error(`unreadable color ${color}`);
  const [r, g, b, a = 1] = fn[1].split(',').map(Number);
  return [r, g, b, a];
};

const rgb = (color: string): Rgb => rgba(color).slice(0, 3) as Rgb;

const over = (top: string, base: Rgb, alpha?: number): Rgb => {
  const [r, g, b, a] = rgba(top);
  const k = alpha ?? a;
  return [r * k + base[0] * (1 - k), g * k + base[1] * (1 - k), b * k + base[2] * (1 - k)];
};

const dim = ([r, g, b]: Rgb, k: number): Rgb => [r * k, g * k, b * k];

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

const washShare = (hue: 'purple' | 'blue'): number => {
  const bodies = [ruleBody('.legendary-gradient'), ruleBody('.legendary-gradient:hover')];
  const shares = bodies.flatMap((body) =>
    [...body.matchAll(new RegExp(`--color-highlight-${hue}\\) (\\d+)%`, 'g'))].map((m) => Number(m[1])),
  );
  if (shares.length === 0) throw new Error(`.legendary-gradient has no ${hue}`);
  return Math.max(...shares) / 100;
};

const grounds = (palette: Palette, dark: boolean): { own: [string, Rgb][]; darkInk: [string, Rgb][] } => {
  const bg = over(palette.background, rgb(WINDOW_FLOOR));
  const tertiary = over(palette.backgroundTertiary, bg);
  const menu = over(palette.backgroundSecondary, tertiary);
  return {
    own: [
      ['chat row', bg],
      ['chat card, purple end of its wash', over(palette.highlight.purple, bg, washShare('purple'))],
      ['chat card, blue middle of its wash', over(palette.highlight.blue, bg, washShare('blue'))],
      ['autocomplete menu', menu],
      ['tertiary surface at Glassiness 0%', tertiary],
      ['emote card', dark ? over('rgba(16, 16, 20, 0.35)', dim(bg, 0.6)) : over(palette.backgroundTertiary, dim(bg, 0.6), 0.92)],
      ['phone emote sheet', over(palette.backgroundTertiary, dim(bg, 0.5), 0.78)],
    ],
    darkInk: [
      ['tooltip over chat', over('#09090b', bg, 0.8)],
      ['tooltip over a menu', over('#09090b', menu, 0.8)],
    ],
  };
};

describe('Legendary tier colors', () => {
  it('holds every tier word at 4.5:1 or better on every surface it sits on, in all 23 built-in themes', () => {
    expect(builtIn.themes).toHaveLength(23);
    for (const theme of builtIn.themes) {
      const palette = theme.palette as Palette;
      const dark = needsLightContentOn(palette.background);
      const { own, darkInk } = grounds(palette, dark);
      for (const tier of LEGENDARY_TIERS) {
        const ink = rgb(token(tier, dark ? 'dark' : 'light'));
        for (const [surface, ground] of own) {
          expect(contrast(ink, ground), `${theme.id} ${tier} on ${surface}`).toBeGreaterThanOrEqual(4.5);
        }
        const darkForm = rgb(token(tier, 'dark'));
        for (const [surface, ground] of darkInk) {
          expect(contrast(darkForm, ground), `${theme.id} ${tier} on ${surface}`).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });

  it('uses the deepened forms only under the light-tone selector', () => {
    const light = ruleBody("html[data-theme-tone='light']");
    for (const tier of LEGENDARY_TIERS) {
      expect(css).toContain(`  --legendary-${tier}: var(--legendary-${tier}-dark);`);
      expect(light).toContain(`--legendary-${tier}: var(--legendary-${tier}-light);`);
    }
  });

  it('keeps the dark forms on the dark glass a light theme still draws (tooltips, chat over video)', () => {
    const vars = overVideoVars();
    for (const tier of LEGENDARY_TIERS) expect(vars[`--legendary-${tier}`]).toBe(`var(--legendary-${tier}-dark)`);
  });

  it('draws the cell ring inset, never outside the cell', () => {
    const ring = ruleBody('.sn-legendary-ring[data-tier]');
    expect(ring.match(/box-shadow:/g)).toHaveLength(1);
    expect(ring).toMatch(/box-shadow: inset /);
    expect(ring).not.toMatch(/outline|filter/);
  });

  it('gives the stream overlay the same colors', () => {
    for (const tone of ['dark', 'light'] as const) {
      const line = `  ${tone}: { ${LEGENDARY_TIERS.map((tier) => `${tier}: '${token(tier, tone)}'`).join(', ')} },`;
      expect(overlaySource).toContain(line);
    }
  });
});
