// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => undefined) }));
vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async () => () => {}),
  emit: vi.fn(),
}));
vi.mock('../bootPreload', () => ({ takePreloadedSettings: () => null }));

import { useAppStore } from '../stores/AppStore';
import { islandCollapsesOn, islandOpenLayers, islandYieldsTo, islandZIndex, overPlayerMenuZIndex } from './overPlayerLayer';

const MENU = 'var(--sn-z-titlebar-menu)';
const PAGE = 'calc(var(--sn-z-over-player-lift, 0) + 9999)';

const SETTINGS_BLUR = 50;
const ISLAND_OVER_SETTINGS_BLUR = 55;
const css = readFileSync(resolve(__dirname, '../styles/globals.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const player = readFileSync(resolve(__dirname, '../components/VideoPlayer.tsx'), 'utf8');

/** The z class on the player's header row, where the Resubscribe chip sits. */
function chipClass(): number {
  const value = Number(player.match(/className="subscribe-overlay [^"]*\bz-(\d+)\b/)?.[1]);
  expect(Number.isFinite(value), 'the Resubscribe chip row moved; point this test at it').toBe(true);
  return value;
}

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
        expect(z).toBeGreaterThan(fullscreen ? scale('--sn-z-player-fs-badge') : chipClass());
      }
    }
  });
});

describe('DynamicIsland wiring (source pins)', () => {
  const island = readFileSync(resolve(__dirname, '../components/DynamicIsland.tsx'), 'utf8').replace(/\r\n/g, '\n');

  it('holds the open layer until the collapse has ended', () => {
    expect(island).toContain('expanded: isExpanded || layerHeld');
    expect(island).toContain('setTimeout(() => setLayerHeld(false), ISLAND_COLLAPSE_MS)');
    expect(island).toContain('setTimeout(() => setSurfaceShown(false), ISLAND_COLLAPSE_MS)');
  });

  it('collapses when another layer opens, and drops its open layer at once', () => {
    expect(island).toContain('const openLayers = useAppStore((s) => islandOpenLayers(s, spotlightOpen));');
    const held = island.indexOf('if (isExpanded && !layerHeld) setLayerHeld(true);');
    const yielded = island.indexOf(
      '    if (layersWereOpen !== openLayers) {\n' +
        '        setLayersWereOpen(openLayers);\n' +
        '        if (islandCollapsesOn({ wasOpen: layersWereOpen, open: openLayers, expanded: isExpanded || layerHeld })) {\n' +
        '            setIsExpanded(false);\n' +
        '            setLayerHeld(false);\n' +
        '        }\n' +
        '    }',
    );
    expect(held).toBeGreaterThan(-1);
    expect(yielded).toBeGreaterThan(held);
  });

  it('keeps the hold on an ordinary close', () => {
    const close = island.slice(island.indexOf('const [layerHeld, setLayerHeld]'), island.indexOf('setTimeout(() => setLayerHeld(false), ISLAND_COLLAPSE_MS)'));
    expect(close.match(/setLayerHeld\(false\)/g)).toHaveLength(1);
    expect(close).toContain('if (islandCollapsesOn({');
  });
});

describe('islandCollapsesOn', () => {
  it('collapses the open island when Drops opens over it', () => {
    expect(islandCollapsesOn({ wasOpen: '', open: 'drops', expanded: true })).toBe(true);
  });

  it('collapses the open island when a second layer opens over Drops', () => {
    expect(islandCollapsesOn({ wasOpen: 'drops', open: 'drops,palette', expanded: true })).toBe(true);
  });

  it('keeps the island open when it is opened with Drops already up', () => {
    expect(islandCollapsesOn({ wasOpen: 'drops', open: 'drops', expanded: true })).toBe(false);
  });

  it('does nothing to the island when a layer closes', () => {
    expect(islandCollapsesOn({ wasOpen: 'drops,palette', open: 'drops', expanded: true })).toBe(false);
    expect(islandCollapsesOn({ wasOpen: 'drops', open: '', expanded: true })).toBe(false);
    expect(islandCollapsesOn({ wasOpen: 'drops', open: '', expanded: false })).toBe(false);
  });

  it('leaves a closed island alone when a layer opens', () => {
    expect(islandCollapsesOn({ wasOpen: '', open: 'drops', expanded: false })).toBe(false);
  });
});

describe('islandOpenLayers', () => {
  const layerOverHome = readFileSync(resolve(__dirname, '../stores/layerOverHome.ts'), 'utf8');
  const source = readFileSync(resolve(__dirname, 'overPlayerLayer.ts'), 'utf8');

  it('names every layer drawn over Home except Settings, so a layer added there is not missed here', () => {
    const body = layerOverHome.slice(layerOverHome.indexOf('export function layerOverHomeOpen'), layerOverHome.indexOf('export function useLayerOverHomeOpen'));
    const fields = [...body.matchAll(/\bs\.(\w+)/g)].map((m) => m[1]);
    expect(fields).toContain('showDropsOverlay');
    for (const field of new Set(fields)) {
      if (field === 'isSettingsOpen') continue;
      expect(source, field).toContain(`s.${field}`);
    }
  });

  it('keys Drops and the palette together, in a fixed order', () => {
    const s = { ...useAppStore.getState(), showDropsOverlay: true, isCommandPaletteOpen: true, isSettingsOpen: true };
    expect(islandOpenLayers(s, false)).toBe('drops,palette');
    expect(islandOpenLayers(s, true)).toBe('drops,palette,badgeSpotlight');
  });
});

describe('islandYieldsTo', () => {
  const app = () => useAppStore.getState();
  beforeEach(() => {
    useAppStore.setState({
      isSettingsOpen: false, showDropsOverlay: false, showBadgesOverlay: false, showWhispersOverlay: false,
      isCommandPaletteOpen: false, profileModalUser: null, vodModal: null, clipModal: null,
    });
  });

  it('gives way to Drops opened by its Ctrl+Shift+D command', () => {
    const commands = readFileSync(resolve(__dirname, '../keybindings/commands.ts'), 'utf8');
    expect(commands).toMatch(/defaultBindings: \['Ctrl\+Shift\+D'\],[^}]*run: \(\) => app\(\)\.setShowDropsOverlay\(true\)/);
    expect(islandYieldsTo(app(), false)).toBe(false);
    app().setShowDropsOverlay(true);
    expect(islandYieldsTo(app(), false)).toBe(true);
  });

  it('gives way to the palette, the profile, Badges, Whispers, VODs, the clip modal and the badge spotlight', () => {
    const opened: Array<Partial<ReturnType<typeof app>>> = [
      { isCommandPaletteOpen: true },
      { profileModalUser: { id: '1' } as never },
      { showBadgesOverlay: true },
      { showWhispersOverlay: true },
      { vodModal: {} as never },
      { clipModal: {} as never },
    ];
    for (const open of opened) expect(islandYieldsTo({ ...app(), ...open }, false), JSON.stringify(open)).toBe(true);
    expect(islandYieldsTo(app(), true)).toBe(true);
  });

  it('stays open over Settings, which it sits over', () => {
    expect(islandYieldsTo({ ...app(), isSettingsOpen: true }, false)).toBe(false);
  });
});
