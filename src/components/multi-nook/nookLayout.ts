// Layout and splitter geometry engine for MultiNook tiles across Grid, Main+Row,
// Main+Column, Sliced, and in-stage PiP overlay modes. Runs synchronously from
// stage pixel dimensions so layout switches and live drag resizes restyle tiles
// in place without remounting players.

import type { MultiNookLayoutMode, MultiNookPipRect } from '../../types';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type SizeTier = 'full' | 'compact' | 'mini';

export interface TilePlace extends Rect {
  tier: SizeTier;
  main: boolean;
  pip?: boolean;
  chat?: Rect;
}

export interface NookLayoutOptions {
  colWeights?: number[] | null;
  rowWeights?: number[] | null;
  sliceVideoShare?: number | null;
  slotKeys?: string[];
  pipRects?: Record<string, MultiNookPipRect> | null;
}

export type SplitGutterKind = 'strip_row' | 'strip_col' | 'col' | 'row' | 'slice_video';

export interface SplitGutter {
  id: string;
  kind: SplitGutterKind;
  orientation: 'vertical' | 'horizontal';
  x: number;
  y: number;
  w: number;
  h: number;
  index: number;
  trackCount?: number;
  availSpan?: number;
  minTrackWeight?: number;
  weights?: number[];
  rowTop?: number;
  rowHeight?: number;
  maxVideoShare?: number;
  valueNow: number;
  valueMin: number;
  valueMax: number;
}

export const RATIO = 16 / 9;
export const GAP = 8;
export const COMPACT_BELOW = 360;
export const MINI_BELOW = 220;

export const MIN_SLICE_W = 260;
export const MIN_SLICE_CHAT_H = 150;

export const MIN_SHARE = 0.15;
export const MAX_SHARE = 0.60;
export const DEFAULT_SHARE = 0.25;

export const MIN_TRACK_WEIGHT = 0.12;
export const MAX_TRACKS = 12;

export const MIN_SLICE_VIDEO_SHARE = 0.08;
export const MAX_SLICE_VIDEO_SHARE = 0.75;
export const MIN_SLICE_VIDEO_H = 72;

export const MIN_PIP_W_PX = 200;
export const MAX_PIP_W_FRAC = 0.65;
export const PIP_EDGE_PAD = 12;
export const PIP_BOTTOM_CLEARANCE = 56;
export const MIN_PIP_STAGE_H = 150;

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

export function tierFor(width: number): SizeTier {
  if (width < MINI_BELOW) return 'mini';
  if (width < COMPACT_BELOW) return 'compact';
  return 'full';
}

function fit(w: number, h: number): { w: number; h: number } {
  return w / h > RATIO ? { w: h * RATIO, h } : { w, h: w / RATIO };
}

export function projectWeights(raw: number[], minW?: number): number[] | null {
  const n = raw.length;
  if (n < 2 || n > MAX_TRACKS) return null;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const v = raw[i];
    if (!Number.isFinite(v) || v <= 0) return null;
    sum += v;
  }
  if (!Number.isFinite(sum) || sum <= 0) return null;
  const floor =
    minW !== undefined
      ? Math.min(1 / n, Math.max(0, minW))
      : Math.min(MIN_TRACK_WEIGHT, 0.5 / n);
  const w = Math.abs(sum - 1) <= 1e-15 ? raw.slice() : raw.map((x) => x / sum);
  const pinned = new Array<boolean>(n).fill(false);
  for (let iter = 0; iter < n; iter++) {
    let newlyPinned = false;
    for (let i = 0; i < n; i++) {
      if (!pinned[i] && w[i] <= floor + 1e-12) {
        pinned[i] = true;
        w[i] = floor;
        newlyPinned = true;
      }
    }
    if (!newlyPinned) break;
    let pinnedCount = 0;
    let unpinnedSum = 0;
    for (let i = 0; i < n; i++) {
      if (pinned[i]) pinnedCount += 1;
      else unpinnedSum += w[i];
    }
    const rem = 1 - pinnedCount * floor;
    if (!Number.isFinite(unpinnedSum) || unpinnedSum <= 0) break;
    const scale = rem / unpinnedSum;
    for (let i = 0; i < n; i++) {
      if (!pinned[i]) w[i] *= scale;
    }
  }
  return w;
}

export function quantizeTracks(avail: number, weights: number[]): number[] {
  const total = Math.max(0, Math.floor(avail));
  const n = weights.length;
  if (n === 0) return [];
  const exact = weights.map((w) => w * total);
  const floors = exact.map((v) => Math.floor(v));
  const remainder = total - floors.reduce((a, b) => a + b, 0);
  const order = exact
    .map((v, i) => ({ i, frac: v - floors[i] }))
    .sort((a, b) => b.frac - a.frac || a.i - b.i);
  for (let k = 0; k < remainder && k < n; k++) {
    floors[order[k].i] += 1;
  }
  return floors;
}

interface GridTopology {
  cols: number;
  rows: number;
  w: number;
  h: number;
}

function solveGridTopology(boxW: number, boxH: number, n: number, gap: number): GridTopology {
  let best = { area: 0, w: 0, h: 0, cols: 1 };
  for (let cols = 1; cols <= n; cols++) {
    const rows = Math.ceil(n / cols);
    let w = (boxW - (cols - 1) * gap) / cols;
    let h = w / RATIO;
    if (h * rows + (rows - 1) * gap > boxH) {
      h = (boxH - (rows - 1) * gap) / rows;
      w = h * RATIO;
    }
    if (w > 0 && h > 0 && w * h > best.area) best = { area: w * h, w, h, cols };
  }
  return {
    cols: best.cols,
    rows: Math.ceil(n / best.cols),
    w: Math.floor(best.w),
    h: Math.floor(best.h),
  };
}

export function gridRects(box: Rect, n: number, gap = GAP): Rect[] {
  if (n <= 0 || box.w <= 0 || box.h <= 0) return [];
  const { cols, rows, w, h } = solveGridTopology(box.w, box.h, n, gap);
  const short = n % cols;
  const rowSizes = Array.from({ length: rows }, (_, r) => (r === 0 && short > 0 ? short : cols));
  const blockH = rows * h + (rows - 1) * gap;
  let y = box.y + (box.h - blockH) / 2;
  const out: Rect[] = [];
  for (const k of rowSizes) {
    const rowW = k * w + (k - 1) * gap;
    let x = box.x + (box.w - rowW) / 2;
    for (let i = 0; i < k; i++) {
      out.push({ x: Math.round(x), y: Math.round(y), w, h });
      x += w + gap;
    }
    y += h + gap;
  }
  return out;
}

interface SolvedGrid {
  rects: Rect[];
  cols: number;
  rows: number;
  short: number;
  usedColW: number[];
  usedRowH: number[];
  colX: number[];
  rowY: number[];
  blockH: number;
  fullRowW: number;
  fullRowX0: number;
  cw: number[];
  rw: number[];
  availW: number;
  availH: number;
  minColW: number;
  minRowW: number;
}

function solveGridLayout(
  width: number,
  height: number,
  count: number,
  gap: number,
  opts?: NookLayoutOptions,
): SolvedGrid {
  const stage: Rect = { x: 0, y: 0, w: width, h: height };
  const { cols, rows, w: eqW, h: eqH } = solveGridTopology(width, height, count, gap);
  const short = count % cols;
  const availW = Math.floor(width - (cols - 1) * gap);
  const availH = Math.floor(height - (rows - 1) * gap);
  const minColW = cols >= 2 ? Math.min(MIN_TRACK_WEIGHT, 0.5 / cols) : 1;
  const minRowW = rows >= 2 ? Math.min(MIN_TRACK_WEIGHT, 0.5 / rows) : 1;
  const cwProj =
    cols >= 2 && Array.isArray(opts?.colWeights) && opts.colWeights.length === cols
      ? projectWeights(opts.colWeights, minColW)
      : null;
  const rwProj =
    rows >= 2 && Array.isArray(opts?.rowWeights) && opts.rowWeights.length === rows
      ? projectWeights(opts.rowWeights, minRowW)
      : null;

  const fallbackEqual = (): SolvedGrid => {
    const rects = gridRects(stage, count, gap);
    const usedColW = new Array<number>(cols).fill(eqW);
    const usedRowH = new Array<number>(rows).fill(eqH);
    const blockH = rows * eqH + (rows - 1) * gap;
    const y0 = (height - blockH) / 2;
    const fullRowW = cols * eqW + (cols - 1) * gap;
    const fullRowX0 = (width - fullRowW) / 2;
    const colX = Array.from({ length: cols }, (_, c) => fullRowX0 + c * (eqW + gap));
    const rowY = Array.from({ length: rows }, (_, r) => y0 + r * (eqH + gap));
    return {
      rects,
      cols,
      rows,
      short,
      usedColW,
      usedRowH,
      colX,
      rowY,
      blockH,
      fullRowW,
      fullRowX0,
      cw: new Array<number>(cols).fill(1 / cols),
      rw: new Array<number>(rows).fill(1 / rows),
      availW: Math.max(0, availW),
      availH: Math.max(0, availH),
      minColW,
      minRowW,
    };
  };

  if (count <= 1 || availW <= 0 || availH <= 0 || (!cwProj && !rwProj)) {
    return fallbackEqual();
  }

  const cw = cwProj ?? new Array<number>(cols).fill(1 / cols);
  const rw = rwProj ?? new Array<number>(rows).fill(1 / rows);
  const colBudget = quantizeTracks(availW, cw);
  const rowBudget = quantizeTracks(availH, rw);
  if (colBudget.some((b) => b <= 0) || rowBudget.some((b) => b <= 0)) {
    return fallbackEqual();
  }

  const rowSizes = Array.from({ length: rows }, (_, r) => (r === 0 && short > 0 ? short : cols));
  const tiles: Array<Array<{ w: number; h: number }>> = [];
  const usedColW = new Array<number>(cols).fill(0);
  const usedRowH = new Array<number>(rows).fill(0);

  for (let r = 0; r < rows; r++) {
    const k = rowSizes[r];
    const rowTiles: Array<{ w: number; h: number }> = [];
    for (let i = 0; i < k; i++) {
      const f = fit(colBudget[i], rowBudget[r]);
      const tw = Math.floor(f.w);
      const th = Math.floor(f.h);
      rowTiles.push({ w: tw, h: th });
      if (tw > usedColW[i]) usedColW[i] = tw;
      if (th > usedRowH[r]) usedRowH[r] = th;
    }
    tiles.push(rowTiles);
  }

  const blockH = usedRowH.reduce((a, b) => a + b, 0) + (rows - 1) * gap;
  const y0 = (height - blockH) / 2;
  const rowY: number[] = [];
  let cy = y0;
  for (let r = 0; r < rows; r++) {
    rowY.push(cy);
    cy += usedRowH[r] + gap;
  }

  const fullRowW = usedColW.reduce((a, b) => a + b, 0) + (cols - 1) * gap;
  const fullRowX0 = (width - fullRowW) / 2;
  const colX: number[] = [];
  let cxFull = fullRowX0;
  for (let c = 0; c < cols; c++) {
    colX.push(cxFull);
    cxFull += usedColW[c] + gap;
  }

  const rects: Rect[] = [];
  for (let r = 0; r < rows; r++) {
    const k = rowSizes[r];
    const rowWidths = k === cols ? usedColW : usedColW.slice(0, k);
    const rowW = k === cols ? fullRowW : rowWidths.reduce((a, b) => a + b, 0) + (k - 1) * gap;
    let cx = k === cols ? fullRowX0 : (width - rowW) / 2;
    for (let i = 0; i < k; i++) {
      const { w: tw, h: th } = tiles[r][i];
      rects.push({
        x: Math.round(cx + (rowWidths[i] - tw) / 2),
        y: Math.round(rowY[r] + (usedRowH[r] - th) / 2),
        w: tw,
        h: th,
      });
      cx += rowWidths[i] + gap;
    }
  }

  return {
    rects,
    cols,
    rows,
    short,
    usedColW,
    usedRowH,
    colX,
    rowY,
    blockH,
    fullRowW,
    fullRowX0,
    cw,
    rw,
    availW,
    availH,
    minColW,
    minRowW,
  };
}

interface SlicedTopology {
  rows: number;
  cols: number;
  w: number;
  h: number;
}

function solveSlicedTopology(boxW: number, boxH: number, n: number, gap: number): SlicedTopology | null {
  let best: { rows: number; cols: number; w: number; h: number; score: number } | null = null;
  for (let rows = 1; rows <= n; rows++) {
    const cols = Math.ceil(n / rows);
    const w = Math.floor((boxW - (cols - 1) * gap) / cols);
    const h = Math.floor((boxH - (rows - 1) * gap) / rows);
    const room = h - gap - MIN_SLICE_CHAT_H;
    if (w <= 0 || room <= 0) continue;
    const size = { rows, cols, w, h, score: Math.min(w / RATIO, room) * Math.min(1, w / MIN_SLICE_W) };
    if (w >= MIN_SLICE_W && w / RATIO <= room) {
      best = size;
      break;
    }
    if (!best || size.score > best.score) best = size;
  }
  return best ? { rows: best.rows, cols: best.cols, w: best.w, h: best.h } : null;
}

export function slicedRects(box: Rect, n: number, gap = GAP): Array<{ video: Rect; chat: Rect }> {
  if (n <= 0 || box.w <= 0 || box.h <= 0) return [];
  const best = solveSlicedTopology(box.w, box.h, n, gap);
  if (!best) return [];
  const { cols, rows, w, h } = best;
  const videoH = Math.floor(Math.min(w / RATIO, h - gap - MIN_SLICE_CHAT_H));
  if (videoH <= 0) return [];
  const videoW = Math.min(w, Math.floor(videoH * RATIO));
  const short = n % cols;
  const out: Array<{ video: Rect; chat: Rect }> = [];
  let y = box.y;
  for (let r = 0; r < rows; r++) {
    const k = r === 0 && short > 0 ? short : cols;
    let x = box.x + (box.w - (k * w + (k - 1) * gap)) / 2;
    for (let i = 0; i < k; i++) {
      const left = Math.round(x);
      const top = Math.round(y);
      out.push({
        video: { x: left + Math.round((w - videoW) / 2), y: top, w: videoW, h: videoH },
        chat: { x: left, y: top + videoH + gap, w, h: h - videoH - gap },
      });
      x += w + gap;
    }
    y += h + gap;
  }
  return out;
}

interface SolvedSliceCell {
  video: Rect;
  chat: Rect;
  left: number;
  top: number;
  colW: number;
  rowH: number;
  videoH: number;
  maxVideoH: number;
}

interface SolvedSliced {
  cells: SolvedSliceCell[];
  cols: number;
  rows: number;
  short: number;
  colWidths: number[];
  rowHeights: number[];
  fullColX: number[];
  rowY: number[];
  fullRowW: number;
  fullRowX0: number;
  cw: number[];
  rw: number[];
  availW: number;
  availH: number;
  effMinColW: number;
  effMinRowW: number;
}

function solveSlicedLayout(
  width: number,
  height: number,
  count: number,
  gap: number,
  opts?: NookLayoutOptions,
): SolvedSliced | null {
  const best = solveSlicedTopology(width, height, count, gap);
  if (!best) return null;
  const { cols, rows } = best;
  const availW = Math.floor(width - (cols - 1) * gap);
  const availH = Math.floor(height - (rows - 1) * gap);
  if (availW <= 0 || availH <= 0) return null;

  const minColPx = Math.min(MIN_SLICE_W, Math.floor(availW / cols));
  const effMinColW =
    cols === 1
      ? 1
      : Math.min(1 / cols, Math.max(Math.min(MIN_TRACK_WEIGHT, 0.5 / cols), minColPx / availW));
  const minRowPx = Math.min(MIN_SLICE_CHAT_H + gap + MIN_SLICE_VIDEO_H, Math.floor(availH / rows));
  const effMinRowW =
    rows === 1
      ? 1
      : Math.min(1 / rows, Math.max(Math.min(MIN_TRACK_WEIGHT, 0.5 / rows), minRowPx / availH));

  const cw =
    cols === 1
      ? [1]
      : Array.isArray(opts?.colWeights) && opts.colWeights.length === cols
        ? (projectWeights(opts.colWeights, effMinColW) ?? new Array<number>(cols).fill(1 / cols))
        : new Array<number>(cols).fill(1 / cols);
  const rw =
    rows === 1
      ? [1]
      : Array.isArray(opts?.rowWeights) && opts.rowWeights.length === rows
        ? (projectWeights(opts.rowWeights, effMinRowW) ?? new Array<number>(rows).fill(1 / rows))
        : new Array<number>(rows).fill(1 / rows);

  const colWidths = quantizeTracks(availW, cw);
  const rowHeights = quantizeTracks(availH, rw);

  const short = count % cols;
  const fullRowW = colWidths.reduce((a, b) => a + b, 0) + (cols - 1) * gap;
  const fullRowX0 = (width - fullRowW) / 2;
  const fullColX: number[] = [];
  let cxFull = fullRowX0;
  for (let c = 0; c < cols; c++) {
    fullColX.push(cxFull);
    cxFull += colWidths[c] + gap;
  }

  const rowY: number[] = [];
  let cy = 0;
  for (let r = 0; r < rows; r++) {
    rowY.push(cy);
    cy += rowHeights[r] + gap;
  }

  const hasCustomVideoShare =
    opts?.sliceVideoShare !== undefined &&
    opts?.sliceVideoShare !== null &&
    Number.isFinite(opts.sliceVideoShare);
  const clampedVideoShare = hasCustomVideoShare
    ? clamp(opts!.sliceVideoShare!, MIN_SLICE_VIDEO_SHARE, MAX_SLICE_VIDEO_SHARE)
    : null;

  const cells: SolvedSliceCell[] = [];
  for (let r = 0; r < rows; r++) {
    const k = r === 0 && short > 0 ? short : cols;
    const rowW =
      k === cols
        ? fullRowW
        : colWidths.slice(0, k).reduce((a, b) => a + b, 0) + (k - 1) * gap;
    let x = k === cols ? fullRowX0 : (width - rowW) / 2;
    const rowH = rowHeights[r];
    const top = Math.round(rowY[r]);
    for (let i = 0; i < k; i++) {
      const colW = colWidths[i];
      const maxVideoH = Math.floor(Math.min(colW / RATIO, rowH - gap - MIN_SLICE_CHAT_H));
      if (maxVideoH <= 0) return null;
      let videoH: number;
      if (clampedVideoShare !== null) {
        const targetH = Math.floor(rowH * clampedVideoShare);
        videoH = Math.min(maxVideoH, Math.max(Math.min(MIN_SLICE_VIDEO_H, maxVideoH), targetH));
      } else {
        videoH = maxVideoH;
      }
      const videoW = Math.min(colW, Math.floor(videoH * RATIO));
      const left = Math.round(x);
      cells.push({
        video: { x: left + Math.round((colW - videoW) / 2), y: top, w: videoW, h: videoH },
        chat: { x: left, y: top + videoH + gap, w: colW, h: rowH - videoH - gap },
        left,
        top,
        colW,
        rowH,
        videoH,
        maxVideoH,
      });
      x += colW + gap;
    }
  }

  return {
    cells,
    cols,
    rows,
    short,
    colWidths,
    rowHeights,
    fullColX,
    rowY,
    fullRowW,
    fullRowX0,
    cw,
    rw,
    availW,
    availH,
    effMinColW,
    effMinRowW,
  };
}

export function shareForGutterPos(
  mode: 'main_row' | 'main_column',
  width: number,
  height: number,
  pos: number,
  gap = GAP,
): number {
  if (mode === 'main_row') {
    if (height <= 0) return DEFAULT_SHARE;
    const mhMax = Math.floor(width / RATIO);
    const s =
      pos <= mhMax + gap / 2
        ? (height - gap / 2 - pos) / height
        : (height + mhMax - 2 * pos) / height;
    return clamp(s, MIN_SHARE, MAX_SHARE);
  }
  if (width <= 0) return DEFAULT_SHARE;
  const mwMax = Math.floor(height * RATIO);
  const s =
    pos <= mwMax + gap / 2
      ? (width - gap / 2 - pos) / width
      : (width + mwMax - 2 * pos) / width;
  return clamp(s, MIN_SHARE, MAX_SHARE);
}

export function nookLayout(
  width: number,
  height: number,
  count: number,
  mode: MultiNookLayoutMode,
  share: number,
  gap = GAP,
  opts?: NookLayoutOptions,
): TilePlace[] {
  const stage: Rect = { x: 0, y: 0, w: width, h: height };
  const place = (r: Rect, main = false, pip?: boolean): TilePlace =>
    pip === undefined ? { ...r, tier: tierFor(r.w), main } : { ...r, tier: tierFor(r.w), main, pip };
  if (count <= 0 || width <= 0 || height <= 0) return [];
  const asGrid = () => gridRects(stage, count, gap).map((r) => place(r));

  if (mode === 'sliced') {
    const solved = solveSlicedLayout(width, height, count, gap, opts);
    if (!solved) return asGrid();
    return solved.cells.map(({ video, chat }) => ({ ...place(video), chat }));
  }

  if (mode === 'pip') {
    if (count === 1) return asGrid();
    if (width < MIN_PIP_W_PX + 2 * PIP_EDGE_PAD || height < MIN_PIP_STAGE_H) return asGrid();

    const mainFit = fit(width, height);
    const mw = Math.floor(mainFit.w);
    const mh = Math.floor(mainFit.h);
    const out: TilePlace[] = [
      place({ x: Math.round((width - mw) / 2), y: Math.round((height - mh) / 2), w: mw, h: mh }, true, false),
    ];

    const pad = PIP_EDGE_PAD;
    const bottomClear = height >= 240 ? PIP_BOTTOM_CLEARANCE : pad;
    const maxW = Math.floor(
      Math.min(width * MAX_PIP_W_FRAC, width - 2 * pad, Math.max(1, (height - 2 * pad) * RATIO)),
    );
    const minW = Math.min(MIN_PIP_W_PX, maxW);

    for (let i = 1; i < count; i++) {
      const key = opts?.slotKeys?.[i];
      const custom = key && opts?.pipRects ? opts.pipRects[key] : undefined;
      if (custom && Number.isFinite(custom.x) && Number.isFinite(custom.y) && Number.isFinite(custom.w)) {
        let w = Math.round(clamp(custom.w * width, minW, maxW));
        let h = Math.max(1, Math.round(w / RATIO));
        if (h > height - 2 * pad) {
          h = Math.max(1, Math.floor(height - 2 * pad));
          w = Math.max(1, Math.floor(h * RATIO));
        }
        const x = Math.round(clamp(custom.x * width, pad, Math.max(pad, width - w - pad)));
        const y = Math.round(clamp(custom.y * height, pad, Math.max(pad, height - h - pad)));
        out.push(place({ x, y, w, h }, false, true));
      } else {
        const stackIdx = i - 1;
        const defaultW = Math.round(clamp(width * 0.24, minW, Math.min(380, maxW)));
        const defaultH = Math.max(1, Math.round(defaultW / RATIO));
        const perCol = Math.max(1, Math.floor((height - bottomClear - pad + gap) / (defaultH + gap)));
        const col = Math.floor(stackIdx / perCol);
        const row = stackIdx % perCol;
        const x = Math.round(
          clamp(width - pad - defaultW - col * (defaultW + gap), pad, Math.max(pad, width - defaultW - pad)),
        );
        const y = Math.round(
          clamp(height - bottomClear - defaultH - row * (defaultH + gap), pad, Math.max(pad, height - defaultH - pad)),
        );
        out.push(place({ x, y, w: defaultW, h: defaultH }, false, true));
      }
    }
    return out;
  }

  if (mode === 'grid') {
    const solved = solveGridLayout(width, height, count, gap, opts);
    return solved.rects.map((r) => place(r));
  }

  if ((mode !== 'main_row' && mode !== 'main_column') || count === 1) return asGrid();

  const s = clamp(Number.isFinite(share) ? share : DEFAULT_SHARE, MIN_SHARE, MAX_SHARE);
  const small = count - 1;

  if (mode === 'main_row') {
    const stripH = Math.round(height * s);
    if (height - stripH - gap <= 0 || stripH <= 0) return asGrid();
    const main = fit(width, height - stripH - gap);
    const mw = Math.floor(main.w);
    const mh = Math.floor(main.h);
    const top = (height - (mh + gap + stripH)) / 2;
    const mainRect: Rect = { x: Math.round((width - mw) / 2), y: Math.round(top), w: mw, h: mh };
    const strip: Rect = { x: 0, y: Math.round(top + mh + gap), w: width, h: stripH };
    return [place(mainRect, true), ...gridRects(strip, small, gap).map((r) => place(r))];
  }

  const stripW = Math.round(width * s);
  if (width - stripW - gap <= 0 || stripW <= 0) return asGrid();
  const main = fit(width - stripW - gap, height);
  const mw = Math.floor(main.w);
  const mh = Math.floor(main.h);
  const left = (width - (mw + gap + stripW)) / 2;
  const mainRect: Rect = { x: Math.round(left), y: Math.round((height - mh) / 2), w: mw, h: mh };
  const strip: Rect = { x: Math.round(left + mw + gap), y: 0, w: stripW, h: height };
  return [place(mainRect, true), ...gridRects(strip, small, gap).map((r) => place(r))];
}

export function nookSplitGutters(
  width: number,
  height: number,
  count: number,
  mode: MultiNookLayoutMode,
  share: number,
  gap = GAP,
  opts?: NookLayoutOptions,
): SplitGutter[] {
  if (count <= 0 || width <= 0 || height <= 0 || mode === 'pip') return [];

  if (mode === 'main_row' || mode === 'main_column') {
    if (count <= 1) return [];
    const places = nookLayout(width, height, count, mode, share, gap, opts);
    if (!places[0]?.main) return [];
    const s = clamp(Number.isFinite(share) ? share : DEFAULT_SHARE, MIN_SHARE, MAX_SHARE);
    if (mode === 'main_row') {
      return [
        {
          id: 'strip_row',
          kind: 'strip_row',
          orientation: 'horizontal',
          x: 0,
          y: places[0].y + places[0].h,
          w: width,
          h: gap,
          index: 0,
          valueNow: Math.round(s * 100),
          valueMin: Math.round(MIN_SHARE * 100),
          valueMax: Math.round(MAX_SHARE * 100),
        },
      ];
    }
    return [
      {
        id: 'strip_col',
        kind: 'strip_col',
        orientation: 'vertical',
        x: places[0].x + places[0].w,
        y: 0,
        w: gap,
        h: height,
        index: 0,
        valueNow: Math.round(s * 100),
        valueMin: Math.round(MIN_SHARE * 100),
        valueMax: Math.round(MAX_SHARE * 100),
      },
    ];
  }

  if (mode === 'grid') {
    if (count <= 1) return [];
    const g = solveGridLayout(width, height, count, gap, opts);
    const out: SplitGutter[] = [];
    if (g.cols > 1) {
      const fullStartRow = g.short > 0 ? 1 : 0;
      const spanY = g.rowY[fullStartRow];
      const spanBottom = g.rowY[g.rows - 1] + g.usedRowH[g.rows - 1];
      const spanH = Math.max(0, spanBottom - spanY);
      for (let c = 0; c < g.cols - 1; c++) {
        const pairSum = g.cw[c] + g.cw[c + 1];
        out.push({
          id: `col-${c}`,
          kind: 'col',
          orientation: 'vertical',
          x: Math.round(g.colX[c] + g.usedColW[c]),
          y: Math.round(spanY),
          w: gap,
          h: Math.round(spanH),
          index: c,
          trackCount: g.cols,
          availSpan: g.availW,
          minTrackWeight: g.minColW,
          weights: g.cw,
          valueNow: Math.round(g.cw[c] * 100),
          valueMin: Math.round(g.minColW * 100),
          valueMax: Math.round(Math.max(g.minColW, pairSum - g.minColW) * 100),
        });
      }
    }
    if (g.rows > 1) {
      for (let r = 0; r < g.rows - 1; r++) {
        const pairSum = g.rw[r] + g.rw[r + 1];
        out.push({
          id: `row-${r}`,
          kind: 'row',
          orientation: 'horizontal',
          x: Math.round(g.fullRowX0),
          y: Math.round(g.rowY[r] + g.usedRowH[r]),
          w: Math.round(g.fullRowW),
          h: gap,
          index: r,
          trackCount: g.rows,
          availSpan: g.availH,
          minTrackWeight: g.minRowW,
          weights: g.rw,
          valueNow: Math.round(g.rw[r] * 100),
          valueMin: Math.round(g.minRowW * 100),
          valueMax: Math.round(Math.max(g.minRowW, pairSum - g.minRowW) * 100),
        });
      }
    }
    return out;
  }

  if (mode === 'sliced') {
    const s = solveSlicedLayout(width, height, count, gap, opts);
    if (!s) return [];
    const out: SplitGutter[] = [];
    if (s.cols > 1) {
      const fullStartRow = s.short > 0 ? 1 : 0;
      const spanY = s.rowY[fullStartRow];
      const spanBottom = s.rowY[s.rows - 1] + s.rowHeights[s.rows - 1];
      const spanH = Math.max(0, spanBottom - spanY);
      for (let c = 0; c < s.cols - 1; c++) {
        const pairSum = s.cw[c] + s.cw[c + 1];
        out.push({
          id: `col-${c}`,
          kind: 'col',
          orientation: 'vertical',
          x: Math.round(s.fullColX[c] + s.colWidths[c]),
          y: Math.round(spanY),
          w: gap,
          h: Math.round(spanH),
          index: c,
          trackCount: s.cols,
          availSpan: s.availW,
          minTrackWeight: s.effMinColW,
          weights: s.cw,
          valueNow: Math.round(s.cw[c] * 100),
          valueMin: Math.round(s.effMinColW * 100),
          valueMax: Math.round(Math.max(s.effMinColW, pairSum - s.effMinColW) * 100),
        });
      }
    }
    if (s.rows > 1) {
      for (let r = 0; r < s.rows - 1; r++) {
        const pairSum = s.rw[r] + s.rw[r + 1];
        out.push({
          id: `row-${r}`,
          kind: 'row',
          orientation: 'horizontal',
          x: Math.round(s.fullRowX0),
          y: Math.round(s.rowY[r] + s.rowHeights[r]),
          w: Math.round(s.fullRowW),
          h: gap,
          index: r,
          trackCount: s.rows,
          availSpan: s.availH,
          minTrackWeight: s.effMinRowW,
          weights: s.rw,
          valueNow: Math.round(s.rw[r] * 100),
          valueMin: Math.round(s.effMinRowW * 100),
          valueMax: Math.round(Math.max(s.effMinRowW, pairSum - s.effMinRowW) * 100),
        });
      }
    }
    for (let i = 0; i < s.cells.length; i++) {
      const cell = s.cells[i];
      if (cell.maxVideoH <= MIN_SLICE_VIDEO_H) continue;
      const maxVideoShare = Math.min(MAX_SLICE_VIDEO_SHARE, cell.maxVideoH / cell.rowH);
      const currentShare = clamp(cell.videoH / cell.rowH, MIN_SLICE_VIDEO_SHARE, maxVideoShare);
      out.push({
        id: `slice_video-${i}`,
        kind: 'slice_video',
        orientation: 'horizontal',
        x: cell.left,
        y: cell.top + cell.videoH,
        w: cell.colW,
        h: gap,
        index: i,
        rowTop: cell.top,
        rowHeight: cell.rowH,
        maxVideoShare,
        valueNow: Math.round(currentShare * 100),
        valueMin: Math.round(MIN_SLICE_VIDEO_SHARE * 100),
        valueMax: Math.round(maxVideoShare * 100),
      });
    }
    return out;
  }

  return [];
}
