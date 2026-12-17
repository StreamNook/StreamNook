import { useLayoutEffect, useRef, useState } from 'react';
import { nextHeaderDensity, type HeaderDensity } from '../utils/playerHeaderFit';

export interface PlayerHeaderFit {
  density: HeaderDensity;
  /** The action row's drawn size, or null while it is not on screen. */
  row: { width: number; height: number } | null;
}

/**
 * Fits the player's action row and title block into the player's width
 * (SN-757; rules in utils/playerHeaderFit.ts). The row comes and goes with the
 * hover overlay, so it is passed as an element (a callback ref's state) and
 * the observer follows it; the player is the `.video-player-container` it
 * sits in. The density is kept while the row is away, so it comes back in the
 * form it left in rather than stepping down again in view. Corrections land
 * in a layout effect, before paint.
 */
export function usePlayerHeaderFit(rowEl: HTMLElement | null): PlayerHeaderFit {
  const [density, setDensity] = useState<HeaderDensity>(0);
  const [row, setRow] = useState<PlayerHeaderFit['row']>(null);
  const widthsRef = useRef<Partial<Record<0 | 1, number>>>({});
  const childCountRef = useRef<number | null>(null);

  useLayoutEffect(() => {
    const player = rowEl?.closest<HTMLElement>('.video-player-container');
    if (!rowEl || !player) return;
    const measure = () => {
      if (childCountRef.current !== null && childCountRef.current !== rowEl.childElementCount) {
        widthsRef.current = {};
      }
      childCountRef.current = rowEl.childElementCount;
      const width = rowEl.offsetWidth;
      const height = rowEl.offsetHeight;
      setRow((prev) => (prev && prev.width === width && prev.height === height ? prev : { width, height }));
      const next = nextHeaderDensity(density, player.clientWidth, width, widthsRef.current);
      if (next !== density) setDensity(next);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(player);
    ro.observe(rowEl);
    return () => ro.disconnect();
  }, [rowEl, density]);

  // A size from a row that has since gone (a clip has none) reserves nothing.
  return { density, row: rowEl ? row : null };
}
