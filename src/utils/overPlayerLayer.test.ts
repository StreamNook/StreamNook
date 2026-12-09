import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { islandZIndex, overPlayerMenuZIndex } from './overPlayerLayer';

const MENU = 'var(--sn-z-titlebar-menu)';
const PAGE = 'calc(var(--sn-z-over-player-lift, 0) + 9999)';

const SETTINGS_BLUR = 50;
const ISLAND_OVER_SETTINGS_BLUR = 55;
const CHIP_CLASS = 50;

const css = readFileSync(resolve(__dirname, '../styles/globals.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

function scale(name: string): number {
  const value = Number(css.match(new RegExp(`:root\\s*\\{[^}]*${name}:\\s*(\\d+)`))?.[1]);
  expect(Number.isFinite(value), `${name} moved; point this test at it`).toBe(true);
  return value;
}

function resolveZ(z: string | undefined, fullscreen: boolean): number {
  if (z === MENU) return scale('--sn-z-titlebar-menu');
  const page = z?.match(/^calc\(var\(--sn-z-over-player-lift, 0\) \+ (\d+)\)$/);
  expect(page, `unknown layer ${z}`).not.toBeNull();
  const lift = fullscreen
    ? Number(css.match(/html\[data-player-fullscreen\]\s*\{[^}]*--sn-z-over-player-lift:\s*(\d+)/)?.[1])
    : 0;
  return lift + Number(page![1]);
}

describe('overPlayerMenuZIndex', () => {
  it('takes the title bar menu layer in the player full screen', () => {
    expect(overPlayerMenuZIndex(true)).toBe(MENU);
  });

  it('sits over the player and its chips in the window', () => {
    expect(overPlayerMenuZIndex(false)).toBe(PAGE);
  });
});

describe('islandZIndex', () => {
  it('open in the window rises over the player chips', () => {
    expect(islandZIndex({ barLifted: false, expanded: true, fullscreen: false })).toBe(PAGE);
  });

  it('open in full screen takes the menu layer', () => {
    expect(islandZIndex({ barLifted: false, expanded: true, fullscreen: true })).toBe(MENU);
    expect(islandZIndex({ barLifted: true, expanded: true, fullscreen: true })).toBe(MENU);
  });

  it('lifted with the bar in the window takes the menu layer, open or not', () => {
    expect(islandZIndex({ barLifted: true, expanded: false, fullscreen: false })).toBe(MENU);
    expect(islandZIndex({ barLifted: true, expanded: true, fullscreen: false })).toBe(MENU);
  });

  it('collapsed keeps its class layer, under the full-screen video', () => {
    expect(islandZIndex({ barLifted: false, expanded: false, fullscreen: false })).toBeUndefined();
    expect(islandZIndex({ barLifted: false, expanded: false, fullscreen: true })).toBeUndefined();
    expect(islandZIndex({ barLifted: true, expanded: false, fullscreen: true })).toBeUndefined();
  });

  it('every open value is above the settings blur and the chip class layers', () => {
    for (const barLifted of [false, true]) {
      for (const fullscreen of [false, true]) {
        const z = resolveZ(islandZIndex({ barLifted, expanded: true, fullscreen }), fullscreen);
        expect(z).toBeGreaterThan(ISLAND_OVER_SETTINGS_BLUR);
        expect(z).toBeGreaterThan(SETTINGS_BLUR);
        expect(z).toBeGreaterThan(fullscreen ? scale('--sn-z-player-fs-badge') : CHIP_CLASS);
      }
    }
  });
});

describe('DynamicIsland wiring (source pins)', () => {
  const island = readFileSync(resolve(__dirname, '../components/DynamicIsland.tsx'), 'utf8');

  it('holds the open layer until the collapse has ended', () => {
    expect(island).toContain('expanded: isExpanded || layerHeld');
    expect(island).toContain('setTimeout(() => setLayerHeld(false), ISLAND_COLLAPSE_MS)');
    expect(island).toContain('setTimeout(() => setSurfaceShown(false), ISLAND_COLLAPSE_MS)');
  });

  it('collapses when the command palette or a modal opens', () => {
    expect(island).toContain('s.isCommandPaletteOpen || s.clipModal !== null || s.profileModalUser !== null');
    expect(island).toContain('if (modalOpen && isExpanded) setIsExpanded(false);');
  });
});
