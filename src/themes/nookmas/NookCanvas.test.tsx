// @vitest-environment happy-dom
import { act, StrictMode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const { mockClient, watchSpy, visListeners } = vi.hoisted(() => ({
  mockClient: {
    addedCanvases: [] as unknown[],
    sizes: [] as Array<{ w: number; h: number; dpr: number }>,
    lives: [] as boolean[],
    removed: 0,
    failed: 0,
  },
  watchSpy: vi.fn((_el: Element, cb: (seen: boolean) => void) => {
    cb(true);
    return () => {};
  }),
  visListeners: new Map<string, (e: { payload?: unknown }) => void>(),
}));

vi.mock('@tauri-apps/api/webviewWindow', () => ({
  getCurrentWebviewWindow: () => ({
    listen: vi.fn(async (name: string, cb: (e: { payload?: unknown }) => void) => {
      visListeners.set(name, cb);
      return () => visListeners.delete(name);
    }),
  }),
}));

vi.mock('../../utils/pictureVisibility', () => ({
  watchPictureVisibility: (el: Element, cb: (seen: boolean) => void) => watchSpy(el, cb),
}));

vi.mock('./client', () => ({
  addScene: (offscreen: OffscreenCanvas, _mode: string, size: { w: number; h: number; dpr: number }) => {
    mockClient.addedCanvases.push(offscreen);
    mockClient.sizes.push(size);
    return {
      setSize: (s: { w: number; h: number; dpr: number }) => mockClient.sizes.push(s),
      setLive: (live: boolean) => mockClient.lives.push(live),
      remove: () => {
        mockClient.removed++;
      },
    };
  },
  reportNookFailure: () => {
    mockClient.failed++;
  },
}));

import { useAppStore } from '../../stores/AppStore';
import { setLowPowerSource } from '../../utils/lowPower';
import { initWindowVisibility } from '../../utils/windowVisibility';
import { NookCanvas } from './NookCanvas';

describe('NookCanvas host wiring', () => {
  let host: HTMLElement;
  let root: Root;
  let roCb: ((entries: ResizeObserverEntry[]) => void) | null = null;
  const origRO = globalThis.ResizeObserver;
  const origIO = globalThis.IntersectionObserver;
  const origTransfer = HTMLCanvasElement.prototype.transferControlToOffscreen;
  const origDpr = window.devicePixelRatio;

  beforeEach(async () => {
    vi.useFakeTimers();
    initWindowVisibility();
    await Promise.resolve();
    await Promise.resolve();
    visListeners.get('window-visibility')?.({ payload: { hidden: false, away: false } });
    setLowPowerSource('performance', { quiet: false, still: false, flat: false });
    useAppStore.setState({ settings: { ...useAppStore.getState().settings, motion_mode: 'full' } });

    mockClient.addedCanvases = [];
    mockClient.sizes = [];
    mockClient.lives = [];
    mockClient.removed = 0;
    mockClient.failed = 0;
    watchSpy.mockClear();
    roCb = null;

    Object.defineProperty(window, 'devicePixelRatio', { configurable: true, value: 1.5 });
    (globalThis as unknown as { IntersectionObserver: unknown }).IntersectionObserver = undefined;
    (globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
      constructor(cb: (entries: ResizeObserverEntry[]) => void) {
        roCb = cb;
      }
      observe() {}
      disconnect() {}
    };
    HTMLCanvasElement.prototype.transferControlToOffscreen = function () {
      const flag = this as unknown as { __transferred?: boolean };
      if (flag.__transferred) throw new DOMException('InvalidStateError');
      flag.__transferred = true;
      return { __canvas: this } as unknown as OffscreenCanvas;
    };

    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    vi.useRealTimers();
    globalThis.ResizeObserver = origRO;
    globalThis.IntersectionObserver = origIO;
    HTMLCanvasElement.prototype.transferControlToOffscreen = origTransfer;
    Object.defineProperty(window, 'devicePixelRatio', { configurable: true, value: origDpr });
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
  });

  it('handles StrictMode, ResizeObserver fallbacks, and live hold transitions', () => {
    act(() => {
      root.render(
        <StrictMode>
          <NookCanvas mode="theme" stageShown={true} />
        </StrictMode>,
      );
    });

    // StrictMode mounts/unmounts/remounts: two fresh canvases, one active scene, last live true.
    expect(mockClient.addedCanvases).toHaveLength(2);
    expect(new Set(mockClient.addedCanvases).size).toBe(2);
    expect(mockClient.removed).toBe(1);
    expect(mockClient.lives.at(-1)).toBe(true);
    expect(watchSpy).toHaveBeenCalled();
    expect(watchSpy.mock.calls.at(-1)?.[0]).toBe(host.firstElementChild);

    // ResizeObserver entry with devicePixelContentBoxSize, then without (throttled 150 ms).
    act(() => {
      roCb?.([
        {
          devicePixelContentBoxSize: [{ inlineSize: 900, blockSize: 600 }],
          contentRect: { width: 600, height: 400 } as DOMRectReadOnly,
        } as unknown as ResizeObserverEntry,
      ]);
      vi.advanceTimersByTime(150);
    });
    expect(mockClient.sizes.at(-1)).toEqual({ w: 900, h: 600, dpr: 1.5 });

    act(() => {
      roCb?.([
        {
          contentRect: { width: 400, height: 200 } as DOMRectReadOnly,
        } as unknown as ResizeObserverEntry,
      ]);
      vi.advanceTimersByTime(150);
    });
    expect(mockClient.sizes.at(-1)).toEqual({ w: 600, h: 300, dpr: 1.5 });

    // Hidden -> restore visible
    act(() => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(mockClient.lives.at(-1)).toBe(false);
    act(() => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(mockClient.lives.at(-1)).toBe(true);

    // Away -> restore
    act(() => {
      visListeners.get('window-visibility')?.({ payload: { hidden: false, away: true } });
    });
    expect(mockClient.lives.at(-1)).toBe(false);
    act(() => {
      visListeners.get('window-visibility')?.({ payload: { hidden: false, away: false } });
    });
    expect(mockClient.lives.at(-1)).toBe(true);

    // Low power -> restore
    act(() => {
      setLowPowerSource('performance', { quiet: true, still: false, flat: true });
    });
    expect(mockClient.lives.at(-1)).toBe(false);
  });

  it('calls reportNookFailure when transferControlToOffscreen is missing or throws', () => {
    HTMLCanvasElement.prototype.transferControlToOffscreen = undefined as unknown as typeof origTransfer;
    act(() => {
      root.render(<NookCanvas mode="theme" stageShown={true} />);
    });
    expect(mockClient.failed).toBe(1);

    act(() => root.unmount());
    root = createRoot(host);
    HTMLCanvasElement.prototype.transferControlToOffscreen = () => {
      throw new Error('blocked');
    };
    act(() => {
      root.render(<NookCanvas mode="theme" stageShown={true} />);
    });
    expect(mockClient.failed).toBe(2);
  });
});
