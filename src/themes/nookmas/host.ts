// Pure NookMas worker host: owns registered canvases, the single 12 Hz tick
// timer, size deferral while live, and per-scene error isolation.

import type { NookMode, NookScene } from './engine';

export const NOOK_FPS = 12;
export const NOOK_PERIOD_MS = 1000 / NOOK_FPS;

export interface HostCanvas {
  width: number;
  height: number;
  getContext(id: '2d'): CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
}

export interface HostTimers {
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(id: unknown): void;
  now(): number;
}

export interface NookHostDeps {
  createScene: (ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, mode: NookMode) => NookScene;
  timers: HostTimers;
  onDropped?: (id: number) => void;
}

interface Entry {
  id: number;
  canvas: HostCanvas;
  scene: NookScene;
  w: number;
  h: number;
  dpr: number;
  live: boolean;
  pendingSize: boolean;
}

export function createNookHost({ createScene, timers, onDropped }: NookHostDeps) {
  const entries = new Map<number, Entry>();
  let timer: unknown = null;

  const anyLive = (): boolean => {
    for (const e of entries.values()) {
      if (e.live) return true;
    }
    return false;
  };

  const syncTimer = (): void => {
    if (anyLive()) {
      if (timer === null) {
        timer = timers.setTimeout(tick, NOOK_PERIOD_MS);
      }
    } else if (timer !== null) {
      timers.clearTimeout(timer);
      timer = null;
    }
  };

  const applySize = (e: Entry): void => {
    e.canvas.width = e.w;
    e.canvas.height = e.h;
    const dpr = e.dpr > 0 ? e.dpr : 1;
    e.scene.resize(e.w / dpr, e.h / dpr, dpr);
    e.pendingSize = false;
  };

  const drawSafe = (e: Entry, now: number): boolean => {
    try {
      e.scene.draw(now);
      return true;
    } catch {
      entries.delete(e.id);
      onDropped?.(e.id);
      syncTimer();
      return false;
    }
  };

  const tick = (): void => {
    timer = null;
    const now = timers.now();
    const list = [...entries.values()];
    for (const e of list) {
      if (!entries.has(e.id) || !e.live) continue;
      if (e.pendingSize) applySize(e);
      drawSafe(e, now);
    }
    if (anyLive() && timer === null) {
      timer = timers.setTimeout(tick, NOOK_PERIOD_MS);
    }
  };

  return {
    add(msg: { id: number; canvas: HostCanvas; mode: NookMode; w: number; h: number; dpr: number }): void {
      const ctx = msg.canvas.getContext('2d');
      if (!ctx) {
        onDropped?.(msg.id);
        return;
      }
      const dpr = msg.dpr > 0 ? msg.dpr : 1;
      const scene = createScene(ctx, msg.mode);
      const entry: Entry = {
        id: msg.id,
        canvas: msg.canvas,
        scene,
        w: msg.w,
        h: msg.h,
        dpr,
        live: false,
        pendingSize: false,
      };
      entries.set(msg.id, entry);
      applySize(entry);
      drawSafe(entry, timers.now());
    },

    size(msg: { id: number; w: number; h: number; dpr: number }): void {
      const e = entries.get(msg.id);
      if (!e) return;
      const dpr = msg.dpr > 0 ? msg.dpr : 1;
      if (e.w === msg.w && e.h === msg.h && e.dpr === dpr) return;
      e.w = msg.w;
      e.h = msg.h;
      e.dpr = dpr;
      e.pendingSize = true;
      if (!e.live) {
        applySize(e);
        drawSafe(e, timers.now());
      }
    },

    live(msg: { id: number; live: boolean }): void {
      const e = entries.get(msg.id);
      if (!e) return;
      const wasLive = e.live;
      e.live = msg.live;
      if (wasLive && !msg.live) {
        if (e.pendingSize) applySize(e);
        drawSafe(e, timers.now());
      }
      syncTimer();
    },

    remove(msg: { id: number }): void {
      entries.delete(msg.id);
      syncTimer();
    },

    redraw(msg: { id: number }): void {
      const e = entries.get(msg.id);
      if (!e) return;
      applySize(e);
      drawSafe(e, timers.now());
    },

    sceneCount(): number {
      return entries.size;
    },
  };
}
