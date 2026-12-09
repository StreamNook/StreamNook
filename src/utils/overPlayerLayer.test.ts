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
import { islandCollapsesOn, islandYieldsTo, islandZIndex, overPlayerMenuZIndex } from './overPlayerLayer';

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
    expect(island).toContain('const otherLayerOpen = useAppStore((s) => islandYieldsTo(s, spotlightOpen));');
    const held = island.indexOf('if (isExpanded && !layerHeld) setLayerHeld(true);');
    const yielded = island.indexOf(
      '    if (layerWasOpen !== otherLayerOpen) {\n' +
        '        setLayerWasOpen(otherLayerOpen);\n' +
        '        if (islandCollapsesOn({ wasOpen: layerWasOpen, open: otherLayerOpen, expanded: isExpanded })) {\n' +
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
    expect(islandCollapsesOn({ wasOpen: false, open: true, expanded: true })).toBe(true);
  });

  it('keeps the island open when it is opened with Drops already up', () => {
    expect(islandCollapsesOn({ wasOpen: true, open: true, expanded: true })).toBe(false);
  });

  it('does nothing to the island when Drops closes', () => {
    expect(islandCollapsesOn({ wasOpen: true, open: false, expanded: true })).toBe(false);
    expect(islandCollapsesOn({ wasOpen: true, open: false, expanded: false })).toBe(false);
  });

  it('leaves a closed island alone when a layer opens', () => {
    expect(islandCollapsesOn({ wasOpen: false, open: true, expanded: false })).toBe(false);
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
