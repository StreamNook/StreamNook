// Keeps a menu that grows upward from the message box inside the room it has: caps
// its max-height at the space between its bottom edge and the top of the nearest
// clipping ancestor (the chat column's `overflow: hidden` would cut the top off),
// and follows window and column resizes while the menu is open.
import { useLayoutEffect, type RefObject } from 'react';

/** Room kept clear above the menu, so it never touches the column's top edge. */
const TOP_GAP_PX = 8;
/** Below this the menu stops shrinking; a column that short clips regardless. */
const MIN_PX = 160;

/** The max-height for a menu whose bottom edge sits at `menuBottom`, inside a
 *  clipping box whose top edge is at `clipTop` (both viewport px). */
export function roomAbove(menuBottom: number, clipTop: number, maxPx: number): number {
  const room = Math.floor(menuBottom - clipTop - TOP_GAP_PX);
  return Math.max(MIN_PX, Math.min(maxPx, room));
}

function clippingAncestor(el: HTMLElement): HTMLElement | null {
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
    const { overflowY } = getComputedStyle(p);
    if (overflowY !== 'visible') return p;
  }
  return null;
}

/** Removes any active vertical translation (e.g. a Framer Motion opening slide)
 *  so `useFitAbove` measures the menu's resting bottom edge on frame 0. */
export function untransformedBottom(rectBottom: number, transform: string): number {
  if (!transform || transform === 'none') return rectBottom;
  const match2d = /^matrix\(([^)]+)\)$/.exec(transform.trim());
  if (match2d) {
    const parts = match2d[1].split(',').map((n) => parseFloat(n.trim()));
    if (parts.length === 6 && Number.isFinite(parts[5])) return rectBottom - parts[5];
  }
  const match3d = /^matrix3d\(([^)]+)\)$/.exec(transform.trim());
  if (match3d) {
    const parts = match3d[1].split(',').map((n) => parseFloat(n.trim()));
    if (parts.length === 16 && Number.isFinite(parts[13])) return rectBottom - parts[13];
  }
  return rectBottom;
}

/** Caps `ref`'s max-height to the room above it while `active`. Writes the
 *  style straight to the element: a resize should not re-render the menu. */
export function useFitAbove(ref: RefObject<HTMLElement | null>, active: boolean, maxPx: number): void {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!active || !el) return;
    const clip = clippingAncestor(el);
    const fit = () => {
      const clipTop = clip ? clip.getBoundingClientRect().top : 0;
      const bottom = untransformedBottom(el.getBoundingClientRect().bottom, getComputedStyle(el).transform);
      el.style.maxHeight = `${roomAbove(bottom, clipTop, maxPx)}px`;
    };
    fit();
    const observer = new ResizeObserver(fit);
    if (clip) observer.observe(clip);
    window.addEventListener('resize', fit);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', fit);
    };
  }, [ref, active, maxPx]);
}
