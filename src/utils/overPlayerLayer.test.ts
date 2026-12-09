import { describe, expect, it } from 'vitest';

import { islandZIndex, overPlayerMenuZIndex } from './overPlayerLayer';

const MENU = 'var(--sn-z-titlebar-menu)';
const PAGE = 'calc(var(--sn-z-over-player-lift, 0) + 9999)';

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
        const z = islandZIndex({ barLifted, expanded: true, fullscreen });
        expect([MENU, PAGE]).toContain(z);
      }
    }
  });
});
