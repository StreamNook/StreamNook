import { describe, expect, it } from 'vitest';
import {
  GAP,
  MAX_SHARE,
  MIN_PIP_W_PX,
  MIN_SLICE_CHAT_H,
  MIN_SLICE_VIDEO_H,
  MIN_SLICE_W,
  MIN_TRACK_WEIGHT,
  PIP_EDGE_PAD,
  gridRects,
  nookLayout,
  nookSplitGutters,
  projectWeights,
  quantizeTracks,
  shareForGutterPos,
  tierFor,
  type Rect,
} from './nookLayout';

// The flex grid MultiNookView drew before the layout engine: the same solver,
// returning the cell size and column count. Grid must keep producing exactly
// these cells.
function legacyCell(W: number, H: number, len: number) {
  let best = { area: 0, w: 0, h: 0, cols: 1 };
  for (let cols = 1; cols <= len; cols++) {
    const rows = Math.ceil(len / cols);
    let w = (W - (cols - 1) * GAP) / cols;
    let h = w / (16 / 9);
    if (h * rows + (rows - 1) * GAP > H) {
      h = (H - (rows - 1) * GAP) / rows;
      w = h * (16 / 9);
    }
    if (w * h > best.area) best = { area: w * h, w, h, cols };
  }
  return { w: Math.floor(best.w), h: Math.floor(best.h), cols: best.cols };
}

const overlaps = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const inside = (r: Rect, W: number, H: number) => r.x >= 0 && r.y >= 0 && r.x + r.w <= W + 0.5 && r.y + r.h <= H + 0.5;
const isWide = (r: Rect) => Math.abs(r.w / r.h - 16 / 9) < 0.05;

describe('Grid', () => {
  for (const [W, H] of [[1400, 860], [1100, 900], [800, 450], [1920, 1000]] as const) {
    for (let n = 1; n <= 25; n++) {
      it(`keeps the old cells for ${n} tiles at ${W}x${H}`, () => {
        const rects = nookLayout(W, H, n, 'grid', 0.25);
        const legacy = legacyCell(W, H, n);
        expect(rects).toHaveLength(n);
        for (const r of rects) {
          expect(r.w).toBe(legacy.w);
          expect(r.h).toBe(legacy.h);
          expect(inside(r, W, H)).toBe(true);
          expect(r.main).toBe(false);
        }
        for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) expect(overlaps(rects[i], rects[j])).toBe(false);
      });
    }
  }

  it('puts the short row on top', () => {
    // 5 tiles in a wide box solve to 3 columns: 2 on top, 3 below.
    const rects = gridRects({ x: 0, y: 0, w: 1500, h: 600 }, 5);
    const rows = [...new Set(rects.map((r) => r.y))].sort((a, b) => a - b);
    expect(rows).toHaveLength(2);
    expect(rects.filter((r) => r.y === rows[0])).toHaveLength(2);
    expect(rects.filter((r) => r.y === rows[1])).toHaveLength(3);
  });
});

describe('main layouts', () => {
  for (const mode of ['main_row', 'main_column'] as const) {
    for (const share of [0.15, 0.25, 0.4, 0.6]) {
      for (const [W, H] of [[1400, 860], [1100, 900], [1920, 1000]] as const) {
        it(`${mode} at ${share} fits 1 to 25 tiles at ${W}x${H}`, () => {
          for (let n = 1; n <= 25; n++) {
            const rects = nookLayout(W, H, n, mode, share);
            expect(rects).toHaveLength(n);
            for (const r of rects) {
              expect(inside(r, W, H)).toBe(true);
              expect(isWide(r)).toBe(true);
            }
            for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) expect(overlaps(rects[i], rects[j])).toBe(false);
            if (n > 1) {
              expect(rects[0].main).toBe(true);
              for (const r of rects.slice(1)) {
                expect(r.main).toBe(false);
                if (share < 0.5) expect(r.w).toBeLessThan(rects[0].w);
              }
            }
          }
        });
      }
    }
  }

  it('puts the strip below the main tile, or beside it', () => {
    const row = nookLayout(1400, 860, 5, 'main_row', 0.25);
    for (const r of row.slice(1)) expect(r.y).toBeGreaterThanOrEqual(row[0].y + row[0].h);
    const col = nookLayout(1400, 860, 5, 'main_column', 0.25);
    for (const r of col.slice(1)) expect(r.x).toBeGreaterThanOrEqual(col[0].x + col[0].w);
  });

  it('gives the strip more room as the share grows', () => {
    const small = nookLayout(1400, 860, 5, 'main_row', 0.15)[1];
    const large = nookLayout(1400, 860, 5, 'main_row', 0.4)[1];
    expect(large.w).toBeGreaterThan(small.w);
  });

  it('one tile fills the stage in any mode', () => {
    expect(nookLayout(1400, 860, 1, 'main_row', 0.25)).toEqual(nookLayout(1400, 860, 1, 'grid', 0.25));
  });

  it('a share out of range is held to 15 to 60 percent', () => {
    expect(nookLayout(1400, 860, 4, 'main_row', 9)).toEqual(nookLayout(1400, 860, 4, 'main_row', MAX_SHARE));
    expect(nookLayout(1400, 860, 4, 'main_row', Number.NaN)).toEqual(nookLayout(1400, 860, 4, 'main_row', 0.25));
  });

  it('an unknown mode lays out as Grid', () => {
    const unknown = 'hexagon_swirl' as unknown as 'grid';
    expect(nookLayout(1400, 860, 5, unknown, 0.25)).toEqual(nookLayout(1400, 860, 5, 'grid', 0.25));
  });

  it('a stage too small for a main tile and a strip falls back to Grid', () => {
    for (const mode of ['main_row', 'main_column'] as const) {
      const rects = nookLayout(12, 9, 4, mode, 0.4);
      for (const r of rects) {
        expect(r.w).toBeGreaterThanOrEqual(0);
        expect(r.h).toBeGreaterThanOrEqual(0);
      }
      expect(rects).toEqual(nookLayout(12, 9, 4, 'grid', 0.4));
    }
  });

  it('a stage with no size has no tiles', () => {
    expect(nookLayout(0, 860, 4, 'main_row', 0.25)).toEqual([]);
  });
});

describe('Sliced', () => {
  for (const [W, H] of [[1400, 860], [1100, 900], [800, 450], [1920, 1000], [1400, 400]] as const) {
    it(`gives 1 to 25 tiles a video and a chat that fit at ${W}x${H}`, () => {
      for (let n = 1; n <= 25; n++) {
        const rects = nookLayout(W, H, n, 'sliced', 0.25);
        expect(rects).toHaveLength(n);
        const boxes: Rect[] = [];
        for (const r of rects) {
          expect(r.main).toBe(false);
          expect(isWide(r)).toBe(true);
          expect(inside(r, W, H)).toBe(true);
          const chat = r.chat as Rect;
          expect(inside(chat, W, H)).toBe(true);
          expect(chat.h).toBeGreaterThanOrEqual(MIN_SLICE_CHAT_H);
          // The chat is under its own video, and as wide as the slice.
          expect(chat.y).toBeGreaterThanOrEqual(r.y + r.h);
          expect(chat.w).toBeGreaterThanOrEqual(r.w);
          boxes.push(r, chat);
        }
        for (let i = 0; i < boxes.length; i++) {
          for (let j = i + 1; j < boxes.length; j++) expect(overlaps(boxes[i], boxes[j])).toBe(false);
        }
      }
    });
  }

  it('stands the slices side by side while each is wide enough', () => {
    const rects = nookLayout(1400, 860, 4, 'sliced', 0.25);
    expect(new Set(rects.map((r) => r.y)).size).toBe(1);
    for (const r of rects) expect(r.w).toBeGreaterThanOrEqual(MIN_SLICE_W);
  });

  it('wraps to another row before a slice gets too thin for a chat', () => {
    const rects = nookLayout(1400, 860, 9, 'sliced', 0.25);
    expect(new Set(rects.map((r) => r.y)).size).toBe(2);
    for (const r of rects) expect((r.chat as Rect).w).toBeGreaterThanOrEqual(MIN_SLICE_W);
    // The short row is on top, as in Grid.
    const top = Math.min(...rects.map((r) => r.y));
    expect(rects.filter((r) => r.y === top)).toHaveLength(4);
  });

  it('one tile still gets its chat', () => {
    const [only] = nookLayout(1400, 860, 1, 'sliced', 0.25);
    expect(only.chat).toBeDefined();
  });

  it('only Sliced has chats', () => {
    for (const mode of ['grid', 'main_row', 'main_column'] as const) {
      for (const r of nookLayout(1400, 860, 5, mode, 0.25)) expect(r.chat).toBeUndefined();
    }
  });

  it('a stage too small for a video and a chat falls back to Grid', () => {
    expect(nookLayout(300, 120, 4, 'sliced', 0.25)).toEqual(nookLayout(300, 120, 4, 'grid', 0.25));
  });
});

describe('tierFor', () => {
  it('trims the chrome as tiles shrink', () => {
    expect(tierFor(600)).toBe('full');
    expect(tierFor(300)).toBe('compact');
    expect(tierFor(180)).toBe('mini');
  });
});

describe('projectWeights and quantizeTracks', () => {
  it('enforces floor and idempotency on extreme and cascading weights', () => {
    const extreme = [0.001, 0.001, 0.001, 0.002, 0.995];
    const once = projectWeights(extreme)!;
    const twice = projectWeights(once)!;
    const floor = Math.min(MIN_TRACK_WEIGHT, 0.5 / 5);
    expect(once.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9);
    for (let i = 0; i < once.length; i++) {
      expect(once[i]).toBeGreaterThanOrEqual(floor - 1e-12);
      expect(Math.abs(once[i] - twice[i])).toBeLessThan(1e-12);
    }

    const cascading = projectWeights([0.01, 0.13, 0.86])!;
    expect(cascading.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9);
    for (const w of cascading) expect(w).toBeGreaterThanOrEqual(MIN_TRACK_WEIGHT - 1e-12);

    expect(projectWeights(Array(7).fill(1))).toHaveLength(7);
    expect(projectWeights(Array(12).fill(1))).toHaveLength(12);
    expect(projectWeights(Array(13).fill(1))).toBeNull();
    expect(projectWeights([1])).toBeNull();
    expect(projectWeights([0.5, 0])).toBeNull();
    expect(projectWeights([0.5, Number.NaN])).toBeNull();
  });

  it('quantizes integer track budgets summing exactly to avail', () => {
    const tracks = quantizeTracks(1001, [1 / 3, 1 / 3, 1 / 3]);
    expect(tracks.reduce((a, b) => a + b, 0)).toBe(1001);
    expect(tracks).toEqual([334, 334, 333]);
  });
});

describe('weighted Grid', () => {
  it('matches equal gridRects without a jump when weights are equal', () => {
    for (const [W, H, n] of [[1400, 860, 4], [1400, 860, 5], [1448, 860, 4], [1920, 1000, 6]] as const) {
      const base = nookLayout(W, H, n, 'grid', 0.25);
      const cols = new Set(base.filter((r) => r.y === Math.max(...base.map((b) => b.y))).map((r) => r.x)).size;
      const rows = new Set(base.map((r) => r.y)).size;
      const weighted = nookLayout(W, H, n, 'grid', 0.25, GAP, {
        colWeights: cols >= 2 ? Array(cols).fill(1 / cols) : undefined,
        rowWeights: rows >= 2 ? Array(rows).fill(1 / rows) : undefined,
      });
      expect(weighted).toHaveLength(n);
      for (let i = 0; i < n; i++) {
        expect(Math.abs(weighted[i].w - base[i].w)).toBeLessThanOrEqual(2);
        expect(Math.abs(weighted[i].h - base[i].h)).toBeLessThanOrEqual(2);
        expect(Math.abs(weighted[i].x - base[i].x)).toBeLessThanOrEqual(4);
        expect(Math.abs(weighted[i].y - base[i].y)).toBeLessThanOrEqual(4);
      }
    }
  });

  it('packs weighted pyramid grids without overlap or top-row blowup', () => {
    const rects = nookLayout(1500, 700, 5, 'grid', 0.25, GAP, {
      colWeights: [0.55, 0.25, 0.20],
      rowWeights: [0.6, 0.4],
    });
    expect(rects).toHaveLength(5);
    for (const r of rects) {
      expect(inside(r, 1500, 700)).toBe(true);
      expect(isWide(r)).toBe(true);
    }
    for (let i = 0; i < rects.length; i++) {
      for (let j = i + 1; j < rects.length; j++) {
        expect(overlaps(rects[i], rects[j])).toBe(false);
      }
    }
    expect(rects[0].w).toBeGreaterThan(rects[1].w);
    expect(rects[0].h).toBeGreaterThan(rects[2].h);
  });
});

describe('weighted Sliced', () => {
  it('preserves MIN_SLICE_CHAT_H floor and zero overflow under extreme weights and video shares', () => {
    const rects = nookLayout(1400, 860, 9, 'sliced', 0.25, GAP, {
      colWeights: [0.60, 0.10, 0.10, 0.10, 0.10],
      rowWeights: [0.80, 0.20],
      sliceVideoShare: 0.75,
    });
    expect(rects).toHaveLength(9);
    const boxes: Rect[] = [];
    for (const r of rects) {
      expect(inside(r, 1400, 860)).toBe(true);
      expect(isWide(r)).toBe(true);
      const chat = r.chat as Rect;
      expect(inside(chat, 1400, 860)).toBe(true);
      expect(chat.h).toBeGreaterThanOrEqual(MIN_SLICE_CHAT_H);
      expect(chat.y).toBeGreaterThanOrEqual(r.y + r.h);
      boxes.push(r, chat);
    }
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        expect(overlaps(boxes[i], boxes[j])).toBe(false);
      }
    }
    const topY = Math.min(...rects.map((r) => r.y));
    expect(rects.filter((r) => r.y === topY)).toHaveLength(4);
  });

  it('respects a smaller custom sliceVideoShare while staying above MIN_SLICE_VIDEO_H', () => {
    const tall = nookLayout(1400, 860, 2, 'sliced', 0.25, GAP, { sliceVideoShare: 0.45 });
    const short = nookLayout(1400, 860, 2, 'sliced', 0.25, GAP, { sliceVideoShare: 0.12 });
    expect(short[0].h).toBeLessThan(tall[0].h);
    expect(short[0].h).toBeGreaterThanOrEqual(MIN_SLICE_VIDEO_H);
    expect((short[0].chat as Rect).h).toBeGreaterThan((tall[0].chat as Rect).h);
  });
});

describe('PiP overlay mode', () => {
  it('places main tile full-stage and stacks overlays deterministically without shifting untouched siblings', () => {
    const keys = ['twitch:a', 'twitch:b', 'twitch:c'];
    const base = nookLayout(1400, 860, 3, 'pip', 0.25, GAP, { slotKeys: keys });
    expect(base).toHaveLength(3);
    expect(base[0].main).toBe(true);
    expect(base[0].pip).toBe(false);
    expect(base[1].pip).toBe(true);
    expect(base[2].pip).toBe(true);
    for (const r of base) {
      expect(inside(r, 1400, 860)).toBe(true);
      expect(isWide(r)).toBe(true);
    }
    expect(overlaps(base[1], base[2])).toBe(false);

    const moved = nookLayout(1400, 860, 3, 'pip', 0.25, GAP, {
      slotKeys: keys,
      pipRects: { 'twitch:b': { x: 0.05, y: 0.08, w: 0.3 } },
    });
    expect(moved[2]).toEqual(base[2]);
    expect(moved[1].x).toBeLessThan(base[1].x);
    expect(moved[1].w).toBeGreaterThanOrEqual(MIN_PIP_W_PX);
  });

  it('clamps extreme custom pip rects inside stage bounds and preserves aspect ratio', () => {
    const rects = nookLayout(800, 300, 2, 'pip', 0.25, GAP, {
      slotKeys: ['twitch:a', 'twitch:b'],
      pipRects: { 'twitch:b': { x: 0.99, y: 0.99, w: 0.9 } },
    });
    const pip = rects[1];
    expect(inside(pip, 800, 300)).toBe(true);
    expect(isWide(pip)).toBe(true);
    expect(pip.x + pip.w).toBeLessThanOrEqual(800 - PIP_EDGE_PAD);
    expect(pip.y + pip.h).toBeLessThanOrEqual(300 - PIP_EDGE_PAD);
  });

  it('falls back to Grid on tiny collapsed stages and single tile', () => {
    expect(nookLayout(12, 9, 4, 'pip', 0.25)).toEqual(nookLayout(12, 9, 4, 'grid', 0.25));
    expect(nookLayout(1400, 860, 1, 'pip', 0.25)).toEqual(nookLayout(1400, 860, 1, 'grid', 0.25));
  });
});

describe('shareForGutterPos exact piecewise inverse', () => {
  const cases: Array<['main_row' | 'main_column', number, number]> = [
    ['main_row', 1400, 860],
    ['main_row', 800, 1000],
    ['main_column', 1400, 860],
    ['main_column', 1920, 600],
  ];

  for (const [mode, W, H] of cases) {
    it(`inverts rendered gutter center for ${mode} on ${W}x${H}`, () => {
      for (const s of [0.15, 0.25, 0.35, 0.45, 0.6]) {
        const gutters = nookSplitGutters(W, H, 4, mode, s, GAP);
        expect(gutters).toHaveLength(1);
        const g = gutters[0];
        const center = mode === 'main_row' ? g.y + g.h / 2 : g.x + g.w / 2;
        const recovered = shareForGutterPos(mode, W, H, center, GAP);
        const dim = mode === 'main_row' ? H : W;
        expect(Math.abs(recovered - s) * dim).toBeLessThanOrEqual(2);
      }
    });
  }
});

describe('nookSplitGutters', () => {
  it('returns empty for pip and single-tile grid', () => {
    expect(nookSplitGutters(1400, 860, 4, 'pip', 0.25)).toEqual([]);
    expect(nookSplitGutters(1400, 860, 1, 'grid', 0.25)).toEqual([]);
  });

  it('spans pyramid grid vertical gutters across full rows only', () => {
    const places = nookLayout(1500, 600, 5, 'grid', 0.25);
    const gutters = nookSplitGutters(1500, 600, 5, 'grid', 0.25);
    const cols = gutters.filter((g) => g.kind === 'col');
    const rows = gutters.filter((g) => g.kind === 'row');
    expect(cols).toHaveLength(2);
    expect(rows).toHaveLength(1);
    const bottomRowY = Math.max(...places.map((p) => p.y));
    for (const c of cols) {
      expect(c.y).toBe(bottomRowY);
    }
  });

  it('omits slice_video gutters when maxVideoH <= MIN_SLICE_VIDEO_H and includes maxVideoShare otherwise', () => {
    const roomy = nookSplitGutters(1400, 860, 3, 'sliced', 0.25);
    const videoGutters = roomy.filter((g) => g.kind === 'slice_video');
    expect(videoGutters).toHaveLength(3);
    for (const g of videoGutters) {
      expect(g.maxVideoShare).toBeDefined();
      expect(g.maxVideoShare!).toBeLessThanOrEqual(0.75);
    }

    const tight = nookSplitGutters(1400, 400, 25, 'sliced', 0.25);
    expect(tight.filter((g) => g.kind === 'slice_video')).toHaveLength(0);
  });
});
