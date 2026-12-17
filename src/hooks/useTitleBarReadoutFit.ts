import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { MIN_DRAG_CLEARANCE_PX, TITLE_BAR_GIVE_WAY_STEPS, nextTitleBarGiveWay } from '../utils/titleBarGiveWay';

export interface TitleBarGiveWay {
  readoutsHidden: boolean;
  searchFolded: boolean;
  secondaryChromeHidden: boolean;
  centreHidden: boolean;
}

/** Order and rule in utils/titleBarGiveWay.ts (SN-757, SN-758, SN-768). */
export function useTitleBarReadoutFit(barRef: RefObject<HTMLElement | null>): TitleBarGiveWay {
  const [level, setLevel] = useState(0);
  const freedRef = useRef<number[]>([]);
  // Oscillation guard (SN-812): if hiding a step freed slightly more width than
  // its pre-step estimate (e.g. a collapsed grid track or zero-width hidden
  // sibling), `useLayoutEffect([barRef, level])` could ping-pong `k -> k+1 -> k`
  // synchronously inside one commit and trip React's Maximum update depth error.
  // Track actual room delta on step-up and block revisiting a rejected level at
  // the same bar width.
  const stepContextRef = useRef<{
    width: number;
    rejectedBelow: number;
    stepsAtWidth: number;
    preStepRoom: number | null;
    preStepNeed: number | null;
    steppedTo: number | null;
  }>({
    width: -1,
    rejectedBelow: 0,
    stepsAtWidth: 0,
    preStepRoom: null,
    preStepNeed: null,
    steppedTo: null,
  });

  useLayoutEffect(() => {
    const bar = barRef.current;
    if (!bar) return;
    const left = bar.querySelector<HTMLElement>('[data-titlebar-left]');
    const right = bar.querySelector<HTMLElement>('[data-titlebar-right]');
    const centre = bar.querySelector<HTMLElement>('[data-titlebar-centre]');
    if (!left || !right) return;
    const centreItems = centre ? [...centre.children].filter((c): c is HTMLElement => c instanceof HTMLElement) : [];

    const gapOf = (el: Element) => parseFloat(getComputedStyle(el).columnGap) || 0;
    const measure = () => {
      const cs = getComputedStyle(bar);
      const barWidth = bar.clientWidth;
      const inner = barWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const room = inner - left.offsetWidth - right.offsetWidth - 2 * gapOf(bar);
      const shown = centreItems.map((c) => Math.max(c.offsetWidth, c.scrollWidth)).filter((w) => w > 0);
      const contentNeed = shown.reduce((sum, w) => sum + w, 0) + Math.max(0, shown.length - 1) * (centre ? gapOf(centre) : 0);
      const need = contentNeed + MIN_DRAG_CLEARANCE_PX;

      const ctx = stepContextRef.current;
      if (barWidth !== ctx.width) {
        ctx.width = barWidth;
        ctx.rejectedBelow = 0;
        ctx.stepsAtWidth = 0;
        ctx.preStepRoom = null;
        ctx.preStepNeed = null;
        ctx.steppedTo = null;
      } else if (ctx.steppedTo === level && ctx.preStepRoom !== null && ctx.preStepNeed !== null && level > 0) {
        const gained = (room - need) - (ctx.preStepRoom - ctx.preStepNeed);
        if (gained > (freedRef.current[level - 1] ?? 0)) {
          freedRef.current[level - 1] = gained;
        }
        ctx.preStepRoom = null;
        ctx.preStepNeed = null;
        ctx.steppedTo = null;
      }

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
      let next = nextTitleBarGiveWay(level, room, need, freedRef.current);
      if (next < ctx.rejectedBelow) {
        next = level;
      }
      if (next !== level) {
        if (ctx.stepsAtWidth >= TITLE_BAR_GIVE_WAY_STEPS * 2) return;
        ctx.stepsAtWidth += 1;
        if (next > level) {
          ctx.rejectedBelow = Math.max(ctx.rejectedBelow, next);
          ctx.preStepRoom = room;
          ctx.preStepNeed = need;
          ctx.steppedTo = next;
        }
        setLevel(next);
      }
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
