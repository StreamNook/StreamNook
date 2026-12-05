import { describe, expect, it, vi } from 'vitest';
import { createNookHost, NOOK_PERIOD_MS, type HostCanvas, type HostTimers } from './host';

function makeHarness() {
  let now = 1000;
  let nextTimerId = 1;
  const scheduled = new Map<number, { fn: () => void; ms: number }>();
  const timers: HostTimers = {
    setTimeout: (fn, ms) => {
      const id = nextTimerId++;
      scheduled.set(id, { fn, ms });
      return id;
    },
    clearTimeout: (id) => {
      scheduled.delete(id as number);
    },
    now: () => now,
  };
  const dropped: number[] = [];
  const draws = new Map<number, number[]>();
  const resizes = new Map<number, Array<[number, number, number]>>();
  const throwOnDraw = new Set<number>();

  let sceneSeq = 0;
  const host = createNookHost({
    createScene: (ctx) => {
      const id = (ctx as unknown as { __id: number }).__id ?? ++sceneSeq;
      draws.set(id, []);
      resizes.set(id, []);
      return {
        resize(w, h, dpr) {
          resizes.get(id)!.push([w, h, dpr]);
        },
        draw(ts) {
          if (throwOnDraw.has(id)) throw new Error('boom');
          draws.get(id)!.push(ts);
        },
      };
    },
    timers,
    onDropped: (id) => dropped.push(id),
  });

  const makeCanvas = (id: number): HostCanvas => ({
    width: 0,
    height: 0,
    getContext: () => ({ __id: id }) as unknown as CanvasRenderingContext2D,
  });

  const fireNext = () => {
    const first = scheduled.entries().next();
    if (first.done) return false;
    const [tid, entry] = first.value;
    scheduled.delete(tid);
    now += entry.ms;
    entry.fn();
    return true;
  };

  return { host, scheduled, dropped, draws, resizes, throwOnDraw, makeCanvas, fireNext };
}

describe('nook host clock', () => {
  it('follows every worker scheduling, sizing, live, and isolation rule', () => {
    const h = makeHarness();

    // No timer before live; add while held draws once.
    h.host.add({ id: 1, canvas: h.makeCanvas(1), mode: 'theme', w: 100, h: 50, dpr: 1 });
    expect(h.scheduled.size).toBe(0);
    expect(h.draws.get(1)).toHaveLength(1);

    // live -> held -> live within one period leaves one timer.
    h.host.live({ id: 1, live: true });
    expect(h.scheduled.size).toBe(1);
    h.host.live({ id: 1, live: false });
    expect(h.scheduled.size).toBe(0);
    expect(h.draws.get(1)).toHaveLength(2);
    h.host.live({ id: 1, live: true });
    expect(h.scheduled.size).toBe(1);

    // One draw per live scene per tick.
    h.host.add({ id: 2, canvas: h.makeCanvas(2), mode: 'rail', w: 56, h: 400, dpr: 1 });
    h.host.live({ id: 2, live: true });
    expect(h.scheduled.size).toBe(1);
    expect([...h.scheduled.values()][0].ms).toBe(NOOK_PERIOD_MS);

    h.fireNext();
    expect(h.draws.get(1)).toHaveLength(3);
    expect(h.draws.get(2)).toHaveLength(2);
    expect(h.scheduled.size).toBe(1);

    // Equal size is a no-op; new size while live waits for next tick.
    const resizesBefore = h.resizes.get(1)!.length;
    h.host.size({ id: 1, w: 100, h: 50, dpr: 1 });
    expect(h.resizes.get(1)).toHaveLength(resizesBefore);
    h.host.size({ id: 1, w: 200, h: 100, dpr: 2 });
    expect(h.resizes.get(1)).toHaveLength(resizesBefore);
    h.fireNext();
    expect(h.resizes.get(1)!.at(-1)).toEqual([100, 50, 2]);

    // Removed between ticks is not drawn; zero timers when none live; unknown ids ignored.
    h.host.remove({ id: 2 });
    const draws2Before = h.draws.get(2)!.length;
    h.fireNext();
    expect(h.draws.get(2)).toHaveLength(draws2Before);
    h.host.size({ id: 999, w: 10, h: 10, dpr: 1 });
    h.host.live({ id: 999, live: true });
    h.host.remove({ id: 999 });

    // New size while held applies and draws at once.
    h.host.live({ id: 1, live: false });
    expect(h.scheduled.size).toBe(0);
    const dBefore = h.draws.get(1)!.length;
    h.host.size({ id: 1, w: 300, h: 150, dpr: 1 });
    expect(h.resizes.get(1)!.at(-1)).toEqual([300, 150, 1]);
    expect(h.draws.get(1)).toHaveLength(dBefore + 1);

    // Throwing draw drops only that scene.
    h.host.add({ id: 3, canvas: h.makeCanvas(3), mode: 'vignette', w: 80, h: 80, dpr: 1 });
    h.host.live({ id: 1, live: true });
    h.host.live({ id: 3, live: true });
    h.throwOnDraw.add(1);
    h.fireNext();
    expect(h.dropped).toEqual([1]);
    expect(h.host.sceneCount()).toBe(1);
    expect(h.draws.get(3)!.length).toBeGreaterThan(1);
  });

  it('calls onDropped cleanly if context is null', () => {
    const onDropped = vi.fn();
    const host = createNookHost({
      createScene: () => ({ resize() {}, draw() {} }),
      timers: { setTimeout: () => 1, clearTimeout() {}, now: () => 0 },
      onDropped,
    });
    host.add({
      id: 7,
      canvas: { width: 0, height: 0, getContext: () => null },
      mode: 'theme',
      w: 10,
      h: 10,
      dpr: 1,
    });
    expect(onDropped).toHaveBeenCalledWith(7);
    expect(host.sceneCount()).toBe(0);
  });
});
