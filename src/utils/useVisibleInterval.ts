import { useEffect, useRef } from 'react';
import { isWindowHidden, onWindowVisibility } from './windowVisibility';

/**
 * Only for polling that updates an on-screen surface; anything that must run
 * regardless of visibility (background heartbeats Twitch needs to see) stays in Rust.
 */
export function useVisibleInterval(fn: () => void | Promise<void>, ms: number) {
  const fnRef = useRef(fn);
  useEffect(() => {
    fnRef.current = fn;
  });

  useEffect(() => {
    let cancelled = false;

    const run = () => {
      if (cancelled) return;
      // Rust-aware: a minimized window still reads as visible to Chromium here.
      if (isWindowHidden()) return;
      void fnRef.current();
    };

    const id = setInterval(run, ms);

    const onVisibilityChange = () => {
      if (!isWindowHidden()) run();
    };
    const off = onWindowVisibility(onVisibilityChange);
    return () => {
      cancelled = true;
      clearInterval(id);
      off();
    };
  }, [ms]);
}
