// The shape of the window we are actually running in: how much room there is
// (Android's own size classes) and whether a hinge crosses the screen, and where.
// Orientation alone cannot express either: an unfolded Fold is roughly 840x757,
// so "portrait vs landscape" means little there.
import { useEffect, useState } from 'react';

/** Android window size classes, in CSS px (which track dp here). */
export type SizeClass = 'compact' | 'medium' | 'expanded';

export interface FoldInfo {
  vertical: boolean;
  /** 'half' is the tent/book half-open posture; 'flat' is fully opened. */
  posture: 'flat' | 'half';
  /** Hinge rect in CSS px. */
  x: number;
  width: number;
  y: number;
  height: number;
}

export interface WindowShape {
  w: number;
  h: number;
  sizeClass: SizeClass;
  landscape: boolean;
  /** Null when there is no hinge (ordinary phone, tablet, folded Fold). */
  fold: FoldInfo | null;
  /**
   * Where a two-pane split should fall, in CSS px from the left edge.
   * Snaps to the hinge when one crosses vertically, so neither pane is bisected;
   * otherwise a plain proportional split.
   */
  splitX: number;
  /**
   * Where a top/bottom split should fall, in CSS px from the top, when the
   * device is half-open across a HORIZONTAL hinge (tabletop). Null otherwise.
   * Flat is one continuous surface and gets no split; only the bent posture
   * makes the crease a natural boundary.
   */
  splitY: number | null;
  twoPane: boolean;
  /**
   * A genuinely large screen: tablet or unfolded foldable. Decided by the
   * SMALLEST side (Android's own sw600dp rule), not by width. An ordinary
   * 411dp-wide phone is 890 to 915dp wide in landscape, which the width
   * classes call `expanded`; treating that as a tablet forced the two-column
   * layout with chat on the right and no way to dismiss it, because the
   * landscape chat toggle only applies to phones. A phone on its side is
   * still a phone.
   */
  largeScreen: boolean;
}

function classify(w: number): SizeClass {
  if (w < 600) return 'compact';
  if (w < 840) return 'medium';
  return 'expanded';
}

export function deriveShape(size: { w: number; h: number }, fold: FoldInfo | null): WindowShape {
  const sizeClass = classify(size.w);
  const landscape = size.w > size.h;

  // Two panes need real width. `medium` qualifies only in landscape, where the
  // height would otherwise leave each stacked pane too short to use.
  const twoPane = sizeClass === 'expanded' || (sizeClass === 'medium' && landscape);

  // A vertical hinge dictates the split. Otherwise favour the player: chat needs
  // less width than video does.
  const splitX =
    fold?.vertical && fold.x > 0 && fold.x < size.w
      ? fold.x + fold.width / 2
      : Math.round(size.w * 0.62);

  const splitY =
    fold && !fold.vertical && fold.posture === 'half' && fold.y > 0 && fold.y < size.h
      ? fold.y + fold.height / 2
      : null;

  const largeScreen = Math.min(size.w, size.h) >= 600;

  return { w: size.w, h: size.h, sizeClass, landscape, fold, splitX, splitY, twoPane, largeScreen };
}

export function useWindowShape(): WindowShape {
  const [size, setSize] = useState(() => ({
    w: window.innerWidth,
    h: window.innerHeight,
  }));
  const [fold, setFold] = useState<FoldInfo | null>(null);

  useEffect(() => {
    const onResize = () => setSize({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize);
    // Folding does not always fire resize before the layout settles, so listen
    // to the orientation change too.
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  useEffect(() => {
    const onFold = (e: Event) => setFold((e as CustomEvent<FoldInfo | null>).detail ?? null);
    window.addEventListener('sn:fold', onFold);
    return () => window.removeEventListener('sn:fold', onFold);
  }, []);

  return deriveShape(size, fold);
}
