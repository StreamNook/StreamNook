import { useEffect, useRef, type CSSProperties } from 'react';
import { addScene, reportNookFailure, type NookSceneHandle, type NookSize } from './client';
import type { NookMode } from './engine';
import { useNookLive } from './held';

const SIZE_THROTTLE_MS = 150;

function readWrapperSize(wrapper: HTMLElement): NookSize {
  const rect = wrapper.getBoundingClientRect();
  const dpr = typeof window !== 'undefined' && window.devicePixelRatio > 0 ? window.devicePixelRatio : 1;
  return {
    w: Math.max(0, Math.round(rect.width * dpr)),
    h: Math.max(0, Math.round(rect.height * dpr)),
    dpr,
  };
}

export function NookCanvas({
  mode,
  stageShown,
  className,
  style,
}: {
  mode: NookMode;
  stageShown: boolean;
  className?: string;
  style?: CSSProperties;
}) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const handleRef = useRef<NookSceneHandle | null>(null);
  const live = useNookLive(wrapperRef, stageShown);
  const liveRef = useRef(live);

  useEffect(() => {
    liveRef.current = live;
    handleRef.current?.setLive(live);
  }, [live]);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;

    const canvas = document.createElement('canvas');
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    wrapper.appendChild(canvas);

    let offscreen: OffscreenCanvas;
    try {
      if (typeof canvas.transferControlToOffscreen !== 'function') {
        reportNookFailure('transferControlToOffscreen unavailable');
        canvas.remove();
        return;
      }
      offscreen = canvas.transferControlToOffscreen();
    } catch {
      reportNookFailure('transferControlToOffscreen failed');
      canvas.remove();
      return;
    }

    const handle = addScene(offscreen, mode, readWrapperSize(wrapper));
    handleRef.current = handle;
    handle.setLive(liveRef.current);

    let throttleTimer: ReturnType<typeof setTimeout> | null = null;
    let pendingSize: NookSize | null = null;
    const scheduleSize = (next: NookSize) => {
      pendingSize = next;
      if (throttleTimer !== null) return;
      throttleTimer = setTimeout(() => {
        throttleTimer = null;
        if (pendingSize) {
          handle.setSize(pendingSize);
          pendingSize = null;
        }
      }, SIZE_THROTTLE_MS);
    };

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver((entries) => {
        const entry = entries[entries.length - 1];
        if (!entry) return;
        const dpr = typeof window !== 'undefined' && window.devicePixelRatio > 0 ? window.devicePixelRatio : 1;
        const dpBox = (entry as ResizeObserverEntry & {
          devicePixelContentBoxSize?: ReadonlyArray<{ inlineSize: number; blockSize: number }>;
        }).devicePixelContentBoxSize?.[0];
        if (dpBox) {
          scheduleSize({
            w: Math.max(0, Math.round(dpBox.inlineSize)),
            h: Math.max(0, Math.round(dpBox.blockSize)),
            dpr,
          });
        } else {
          scheduleSize({
            w: Math.max(0, Math.round(entry.contentRect.width * dpr)),
            h: Math.max(0, Math.round(entry.contentRect.height * dpr)),
            dpr,
          });
        }
      });
      try {
        ro.observe(wrapper, { box: 'device-pixel-content-box' });
      } catch {
        try {
          ro.observe(wrapper, { box: 'content-box' });
        } catch {
          ro.observe(wrapper);
        }
      }
    }

    let dprMedia: MediaQueryList | null = null;
    let onDprChange: (() => void) | null = null;
    const armDpr = () => {
      if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
      const dpr = window.devicePixelRatio > 0 ? window.devicePixelRatio : 1;
      const mm = window.matchMedia(`(resolution: ${dpr}dppx)`);
      dprMedia = mm;
      onDprChange = () => {
        scheduleSize(readWrapperSize(wrapper));
        armDpr();
      };
      mm.addEventListener?.('change', onDprChange, { once: true });
    };
    armDpr();

    return () => {
      if (throttleTimer !== null) clearTimeout(throttleTimer);
      ro?.disconnect();
      if (dprMedia && onDprChange) {
        dprMedia.removeEventListener?.('change', onDprChange);
      }
      if (handleRef.current === handle) handleRef.current = null;
      handle.remove();
      canvas.remove();
    };
  }, [mode]);

  return <div ref={wrapperRef} aria-hidden className={className} style={style} />;
}
