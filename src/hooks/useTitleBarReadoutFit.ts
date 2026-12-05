import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { MIN_DRAG_CLEARANCE_PX, nextTitleBarGiveWay } from '../utils/titleBarGiveWay';

export interface TitleBarGiveWay {
  /** Compact View's viewers and uptime are hidden. */
  readoutsHidden: boolean;
  /** The search field is folded to its magnifier. */
  searchFolded: boolean;
  /** Secondary left-side pills are hidden to preserve drag clearance on narrow windows (SN-768). */
  secondaryChromeHidden: boolean;
  /** Centre slot and account stack are hidden on tiny miniplayer widths (SN-768). */
  centreHidden: boolean;
}

/**
 * What the title bar gives up so its centre keeps room for the notification
 * door, its search, Home's strip, and a bare draggable strip (SN-757, SN-758,
 * SN-768; order and rule in utils/titleBarGiveWay.ts). Measured like
 * useTitleBarNavDensity: a layout effect and a ResizeObserver, so each step
 * lands before paint.
 */
export function useTitleBarReadoutFit(barRef: RefObject<HTMLElement | null>): TitleBarGiveWay {
  const [level, setLevel] = useState(0);
  const freedRef = useRef<number[]>([]);

  useLayoutEffect(() => {
    const bar = barRef.current;
    if (!bar) return;
    const left = bar.querySelector<HTMLElement>('[data-titlebar-left]');
    const right = bar.querySelector<HTMLElement>('[data-titlebar-right]');
    const centre = bar.querySelector<HTMLElement>('[data-titlebar-centre]');
    if (!left || !right) return;
    // What sits in the centre: the door's slot, its search, Home's strip.
    const centreItems = centre ? [...centre.children].filter((c): c is HTMLElement => c instanceof HTMLElement) : [];

    const gapOf = (el: Element) => parseFloat(getComputedStyle(el).columnGap) || 0;
    const measure = () => {
      const cs = getComputedStyle(bar);
      const inner = bar.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const room = inner - left.offsetWidth - right.offsetWidth - 2 * gapOf(bar);
      // Everything drawn in the centre, plus the guaranteed bare drag strip (SN-768).
      const shown = centreItems.map((c) => c.offsetWidth).filter((w) => w > 0);
      const contentNeed = shown.reduce((sum, w) => sum + w, 0) + Math.max(0, shown.length - 1) * (centre ? gapOf(centre) : 0);
      const need = contentNeed + MIN_DRAG_CLEARANCE_PX;

      // What each step gives back, read while its piece is still drawn.
      if (level < 1) {
        const readout = left.querySelector<HTMLElement>('[data-titlebar-readout]');
        freedRef.current[0] = readout && readout.offsetWidth > 0
          ? readout.offsetWidth + (parseFloat(getComputedStyle(readout).marginLeft) || 0) + gapOf(left)
          : 0;
      }
      if (level < 2) {
        const label = centre?.querySelector<HTMLElement>('[data-titlebar-search-label]');
        freedRef.current[1] = label && label.offsetWidth > 0 && label.parentElement
          ? label.offsetWidth + gapOf(label.parentElement)
          : 0;
      }
      if (level < 3) {
        const secondary = left.querySelector<HTMLElement>('[data-titlebar-secondary]');
        freedRef.current[2] = secondary && secondary.offsetWidth > 0
          ? secondary.offsetWidth + gapOf(left)
          : 0;
      }
      if (level < 4) {
        const account = right.querySelector<HTMLElement>('[data-titlebar-account]');
        const accountW = account && account.offsetWidth > 0 ? account.offsetWidth : 0;
        freedRef.current[3] = contentNeed + accountW;
      }
      const next = nextTitleBarGiveWay(level, room, need, freedRef.current);
      if (next !== level) setLevel(next);
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(bar);
    ro.observe(left);
    ro.observe(right);
    for (const c of centreItems) ro.observe(c);
    return () => ro.disconnect();
  }, [barRef, level]);

  return {
    readoutsHidden: level >= 1,
    searchFolded: level >= 2,
    secondaryChromeHidden: level >= 3,
    centreHidden: level >= 4,
  };
}
