import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { GAP, slicedRects } from './nookLayout';
import {
  dockBandPlacement,
  holdOverlaps,
  NOOK_TOOLBAR_H,
  toolbarPlacement,
  TUCK_DWELL_MS,
  TUCK_HIDDEN,
  TUCK_HIDE_MS,
  nextTuckTick,
  tileOverlapsFor,
  tuckActive,
  tuckFlipped,
  tuckSlideStyle,
  tuckHeldFrom,
  tuckOverlap,
  tuckReducer,
  tuckShown,
  type TuckEvent,
  type TuckState,
} from './tuckReveal';

const run = (events: TuckEvent[], from: TuckState = TUCK_HIDDEN): TuckState => events.reduce(tuckReducer, from);
const shownAt = (now = 0) => run([{ type: 'click', now }, { type: 'outside-down', now }, { type: 'enter', now, reveals: true }, { type: 'tick', now: now + TUCK_DWELL_MS }]);

describe('tuckActive', () => {
  const base = { mode: 'sliced' as const, sliced: true, spotlight: false, visibleTiles: 3, setting: true };
  it('tucks only in a real Sliced layout with the switch on, nothing spotlighted and a tile shown', () => {
    expect(tuckActive(base)).toBe(true);
    expect(tuckActive({ ...base, setting: false })).toBe(false);
    expect(tuckActive({ ...base, mode: 'grid' })).toBe(false);
    expect(tuckActive({ ...base, sliced: false })).toBe(false);
    expect(tuckActive({ ...base, spotlight: true })).toBe(false);
    expect(tuckActive({ ...base, visibleTiles: 0 })).toBe(false);
  });
  it('an unmeasured stage stands in for sliced only: spotlight and no tile still keep it in flow', () => {
    const unmeasured = { ...base, sliced: true };
    expect(tuckActive(unmeasured)).toBe(true);
    expect(tuckActive({ ...unmeasured, spotlight: true })).toBe(false);
    expect(tuckActive({ ...unmeasured, visibleTiles: 0 })).toBe(false);
  });
});

describe('toolbarPlacement', () => {
  it('is in flow untucked, over the stage tucked, and under an auto-hidden title bar while it is out', () => {
    expect(toolbarPlacement({ tucked: false, titleBarAutoHide: true, titleBarShown: true })).toEqual({ kind: 'flow', top: 0, bottom: 44 });
    expect(toolbarPlacement({ tucked: true, titleBarAutoHide: false, titleBarShown: false })).toEqual({ kind: 'overlay-top0', top: 0, bottom: 44 });
    expect(toolbarPlacement({ tucked: true, titleBarAutoHide: true, titleBarShown: false })).toEqual({ kind: 'overlay-top0', top: 0, bottom: 44 });
    expect(toolbarPlacement({ tucked: true, titleBarAutoHide: true, titleBarShown: true })).toEqual({ kind: 'overlay-top40', top: 40, bottom: 84 });
  });
  it('the dock band follows the auto-hide setting, never the bar live, so it never moves mid-drag', () => {
    expect(dockBandPlacement(true, true)).toMatchObject({ top: 40, bottom: 84 });
    expect(dockBandPlacement(true, false)).toMatchObject({ top: 0, bottom: 44 });
  });
});

describe('tuckOverlap', () => {
  const top0 = toolbarPlacement({ tucked: true, titleBarAutoHide: false, titleBarShown: false });
  const top40 = toolbarPlacement({ tucked: true, titleBarAutoHide: true, titleBarShown: true });
  it('is the toolbar bottom less the tile top, for the top row only, in both placements', () => {
    expect(tuckOverlap({ tucked: true, shown: true, placement: top0, tileY: 8 })).toBe(36);
    expect(tuckOverlap({ tucked: true, shown: true, placement: top40, tileY: 8 })).toBe(76);
    expect(tuckOverlap({ tucked: true, shown: true, placement: top40, tileY: 108, stageY: 100 })).toBe(76);
    expect(tuckOverlap({ tucked: true, shown: true, placement: top0, tileY: 8 + 300 + GAP })).toBe(0);
  });
  it('is 0 in flow or while the toolbar is hidden', () => {
    const flow = toolbarPlacement({ tucked: false, titleBarAutoHide: false, titleBarShown: false });
    expect(tuckOverlap({ tucked: false, shown: true, placement: flow, tileY: 8 })).toBe(0);
    expect(tuckOverlap({ tucked: true, shown: false, placement: top0, tileY: 8 })).toBe(0);
  });
});

describe('tuckSlideStyle', () => {
  it('sits at the stage top and carries the title bar offset in its one transform', () => {
    expect(tuckSlideStyle({ shown: true, top: 40, animate: true }).transform).toBe('translateY(40px)');
    expect(tuckSlideStyle({ shown: true, top: 0, animate: true }).transform).toBe('translateY(0px)');
    expect(tuckSlideStyle({ shown: false, top: 40, animate: true }).transform).toBe('translateY(-100%)');
    expect(tuckSlideStyle({ shown: false, top: 0, animate: true }).transform).toBe('translateY(-100%)');
    expect(tuckSlideStyle({ shown: true, top: 40, animate: true })).not.toHaveProperty('top');
    expect(tuckSlideStyle({ shown: true, top: 40, animate: false }).transition).toBe('none');
  });
});

describe('tileOverlapsFor', () => {
  const top0 = toolbarPlacement({ tucked: true, titleBarAutoHide: false, titleBarShown: false });
  const places = new Map([
    ['a', { y: 0 }],
    ['b', { y: 0 }],
    ['c', { y: 400 }],
  ]);
  it('moves the top row only, and never the tile being dragged', () => {
    expect(tileOverlapsFor(places, { tucked: true, shown: true, placement: top0, stagePad: 8, dragId: null })).toEqual({ a: 36, b: 36 });
    expect(tileOverlapsFor(places, { tucked: true, shown: true, placement: top0, stagePad: 8, dragId: 'a' })).toEqual({ b: 36 });
  });
});

describe('holdOverlaps', () => {
  it('a tile under the pointer keeps its offset after the toolbar hides, and drops it once the pointer leaves', () => {
    const out = holdOverlaps({ a: 36, b: 36 }, {}, 'a');
    expect(out).toEqual({ a: 36 });
    expect(holdOverlaps(out, {}, null)).toEqual({});
    expect(holdOverlaps({}, { a: 36 }, null)).toEqual({ a: 36 });
  });
});

describe('tuckFlipped', () => {
  it('flips for the switch while Sliced, and for the Grid fallback while on; a spotlight alone never does', () => {
    expect(tuckFlipped({ setting: false, sliced: true }, { setting: true, sliced: true })).toBe(true);
    expect(tuckFlipped({ setting: true, sliced: true }, { setting: true, sliced: false })).toBe(true);
    expect(tuckFlipped({ setting: true, sliced: true }, { setting: true, sliced: true })).toBe(false);
    expect(tuckFlipped({ setting: false, sliced: false }, { setting: true, sliced: false })).toBe(false);
    expect(tuckFlipped({ setting: false, sliced: true }, { setting: false, sliced: false })).toBe(false);
  });
});

describe('the reveal reducer', () => {
  it('a dwell under 120 ms stays hidden; 120 ms reveals', () => {
    const dwelling = run([{ type: 'enter', now: 0, reveals: true }]);
    expect(tuckShown(run([{ type: 'tick', now: TUCK_DWELL_MS - 1 }], dwelling))).toBe(false);
    expect(tuckShown(run([{ type: 'leave', now: 100 }, { type: 'tick', now: TUCK_DWELL_MS }], dwelling))).toBe(false);
    expect(tuckShown(run([{ type: 'tick', now: TUCK_DWELL_MS }], dwelling))).toBe(true);
  });
  it('a click reveals at once and holds until a press outside', () => {
    const pinned = run([{ type: 'click', now: 0 }, { type: 'leave', now: 10 }, { type: 'tick', now: 10_000 }]);
    expect(tuckShown(pinned)).toBe(true);
    expect(tuckShown(run([{ type: 'outside-down', now: 20 }], pinned))).toBe(false);
  });
  it('keyboard focus holds and reveals; click focus is never reported as a hold', () => {
    const s = run([{ type: 'hold', key: 'focus', on: true, now: 0 }, { type: 'leave', now: 5 }, { type: 'tick', now: 10_000 }]);
    expect(tuckShown(s)).toBe(true);
    const released = run([{ type: 'hold', key: 'focus', on: false, now: 20 }], s);
    expect(released.phase).toBe('leaving');
    expect(tuckShown(run([{ type: 'tick', now: 20 + TUCK_HIDE_MS }], released))).toBe(false);
  });
  it('an outside press releases the pointer and focus holds', () => {
    const s = run([{ type: 'hold', key: 'focus', on: true, now: 0 }, { type: 'enter', now: 0, reveals: false }]);
    expect(tuckShown(run([{ type: 'outside-down', now: 1 }], s))).toBe(false);
  });
  it('a menu closing with the pointer elsewhere starts the 400 ms hide', () => {
    const open = run([{ type: 'hold', key: 'menu', on: true, now: 0 }, { type: 'leave', now: 5 }, { type: 'tick', now: 5_000 }]);
    expect(tuckShown(open)).toBe(true);
    const closed = run([{ type: 'hold', key: 'menu', on: false, now: 1_000 }], open);
    expect(tuckShown(run([{ type: 'tick', now: 1_000 + TUCK_HIDE_MS - 1 }], closed))).toBe(true);
    expect(tuckShown(run([{ type: 'tick', now: 1_000 + TUCK_HIDE_MS }], closed))).toBe(false);
  });
  it('a drag forces it out, and the title bar revealing shows it', () => {
    expect(tuckShown(run([{ type: 'hold', key: 'drag', on: true, now: 0 }]))).toBe(true);
    const bar = run([{ type: 'hold', key: 'bar', on: true, now: 0 }]);
    expect(tuckShown(bar)).toBe(true);
    expect(tuckShown(run([{ type: 'hold', key: 'bar', on: false, now: 1 }], bar))).toBe(false);
  });
  it('the pointer in the strip only holds: from hidden it never reveals', () => {
    expect(tuckShown(run([{ type: 'enter', now: 0, reveals: false }, { type: 'tick', now: 10_000 }]))).toBe(false);
  });
});

describe('tuckHeld, the hold the title bar reads', () => {
  it('with the switch off, every hold input leaves it false', () => {
    for (const key of ['menu', 'drag', 'focus'] as const) {
      expect(tuckHeldFrom(run([{ type: 'hold', key, on: true, now: 0 }]), false)).toBe(false);
    }
    expect(tuckHeldFrom(run([{ type: 'enter', now: 0, reveals: false }], shownAt()), false)).toBe(false);
  });
  it('with auto-hide on, the pointer in the strip keeps both bars out', () => {
    const top40 = run([{ type: 'hold', key: 'bar', on: true, now: 0 }, { type: 'enter', now: 1, reveals: false }]);
    expect(tuckHeldFrom(top40, true)).toBe(true);
    expect(tuckShown(run([{ type: 'tick', now: 10_000 }], top40))).toBe(true);
  });
  it('a hidden toolbar plus the pointer in the strip rect leaves it false, in both title bar modes', () => {
    expect(tuckHeldFrom(run([{ type: 'enter', now: 0, reveals: false }]), true)).toBe(false);
    const barGone = run([{ type: 'hold', key: 'bar', on: true, now: 0 }, { type: 'hold', key: 'bar', on: false, now: 1 }, { type: 'enter', now: 2, reveals: false }]);
    expect(tuckHeldFrom(barGone, true)).toBe(false);
  });
  it('leaving the strip keeps it true for 399 ms and false at 400 ms', () => {
    const left = run([{ type: 'enter', now: 0, reveals: false }, { type: 'leave', now: 1_000 }], shownAt());
    expect(tuckHeldFrom(run([{ type: 'tick', now: 1_000 + TUCK_HIDE_MS - 1 }], left), true)).toBe(true);
    expect(tuckHeldFrom(run([{ type: 'tick', now: 1_000 + TUCK_HIDE_MS }], left), true)).toBe(false);
  });
  it('with the bar hold on, leaving the strip still gets the 400 ms grace', () => {
    const bar = run([{ type: 'hold', key: 'bar', on: true, now: 0 }, { type: 'enter', now: 10, reveals: false }, { type: 'leave', now: 1_000 }]);
    expect(tuckShown(bar)).toBe(true);
    expect(tuckHeldFrom(run([{ type: 'tick', now: 1_399 }], bar), true)).toBe(true);
    expect(tuckHeldFrom(run([{ type: 'tick', now: 1_400 }], bar), true)).toBe(false);
    expect(nextTuckTick(bar)).toBe(1_400);
  });
  it('with the bar hold on, a menu closing gets the 400 ms grace', () => {
    const open = run([{ type: 'hold', key: 'bar', on: true, now: 0 }, { type: 'hold', key: 'menu', on: true, now: 5 }]);
    const closed = run([{ type: 'hold', key: 'menu', on: false, now: 1_000 }], open);
    expect(tuckHeldFrom(run([{ type: 'tick', now: 1_399 }], closed), true)).toBe(true);
    expect(tuckHeldFrom(run([{ type: 'tick', now: 1_400 }], closed), true)).toBe(false);
  });
  it('the grace ends early on a press outside, and a return to the strip takes over from it', () => {
    const left = run([{ type: 'hold', key: 'bar', on: true, now: 0 }, { type: 'enter', now: 10, reveals: false }, { type: 'leave', now: 1_000 }]);
    expect(tuckHeldFrom(run([{ type: 'outside-down', now: 1_100 }], left), true)).toBe(false);
    const back = run([{ type: 'enter', now: 1_100, reveals: false }], left);
    expect(back.graceUntil).toBeNull();
    expect(tuckHeldFrom(back, true)).toBe(true);
  });
  it('a menu, a drag or keyboard focus holds it', () => {
    for (const key of ['menu', 'drag', 'focus'] as const) {
      expect(tuckHeldFrom(run([{ type: 'hold', key, on: true, now: 0 }]), true)).toBe(true);
    }
  });
});

describe('the stage growing by the toolbar height in Sliced', () => {
  const sizes: Array<[number, number]> = [
    [1904, 940],
    [1264, 660],
    [2560, 1350],
    [1600, 820],
  ];
  for (const [w, h] of sizes) {
    for (let n = 1; n <= 8; n++) {
      it(`${n} slices at ${w}x${h}: no video shrinks, each slice gains its share of 44 px`, () => {
        const before = slicedRects({ x: 0, y: 0, w, h }, n);
        const after = slicedRects({ x: 0, y: 0, w, h: h + NOOK_TOOLBAR_H }, n);
        expect(after).toHaveLength(before.length);
        const rows = new Set(before.map((s) => s.video.y)).size;
        expect(new Set(after.map((s) => s.video.y)).size).toBe(rows);
        before.forEach((b, i) => {
          const a = after[i];
          expect(a.video.h).toBeGreaterThanOrEqual(b.video.h);
          const gained = a.video.h + a.chat.h - (b.video.h + b.chat.h);
          expect([Math.floor(NOOK_TOOLBAR_H / rows), Math.ceil(NOOK_TOOLBAR_H / rows)]).toContain(gained);
        });
      });
    }
  }
});

const components = resolve(__dirname, '..');
const read = (file: string) =>
  readFileSync(resolve(components, file), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '');

describe('wiring', () => {
  it('MultiNookView places the toolbar through toolbarPlacement and hands it the placement', () => {
    const src = read('multi-nook/MultiNookView.tsx');
    expect(src).toMatch(/toolbarPlacement\(\{\s*tucked/);
    expect(src).toMatch(/tuck=\{\s*tucked\s*\?\s*\{[^}]*top: placement\.top/);
    expect(src).toMatch(/useTuckReveal\(\{[\s\S]*?publishHeld: true/);
  });
  it('a tile keeps its offset under the pointer while tucked or clearing an auto-hide TitleBar', () => {
    expect(read('multi-nook/MultiNookView.tsx')).toMatch(/holdOverlaps\(tileOverlaps, targetOverlaps, overlapActive \? pointerTile : null\)/);
  });
  it('every toolbar menu holds the tucked toolbar, and the hook holds on keyboard focus only', () => {
    expect(read('multi-nook/MultiNookToolbar.tsx')).toMatch(/useTuckHold\(isSearchOpen\)/);
    expect(read('multi-nook/MultiNookLayoutPicker.tsx')).toMatch(/useTuckHold\(isOpen\)/);
    expect(read('multi-nook/MultiNookPresets.tsx')).toMatch(/useTuckHold\(isOpen\)/);
    expect(read('multi-nook/tuckReveal.ts')).toMatch(/matches\(':focus-visible'\)/);
  });
  it('the title bar reads tuckHeld into its in-use hold and its outside-press guards', () => {
    const src = read('TitleBar.tsx');
    expect(src).toMatch(/inUse: [^\n]*tuckHeld/);
    expect(src).toMatch(/if \(!barMenuOpen && !tuckHeld\)/);
    expect(src).toMatch(/!barMenuOpen && !tuckHeld && !barRef/);
    expect(src).toMatch(/insideTuckSlide\(node\)/);
    expect(src).toMatch(/tuckSlideHovered\(\)/);
  });
});
