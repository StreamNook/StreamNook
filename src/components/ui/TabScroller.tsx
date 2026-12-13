import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useTooltipStore } from '../../stores/TooltipStore';

export const TAB_FADE_PX = 24;

/**
 * Scrolls sideways with no scrollbar. The active tab (the child carrying
 * `data-tab-key={activeKey}`) is kept in view, clear of the edge fades. It takes
 * only the width its tabs need, so buttons placed after it follow the last tab
 * while the tabs fit.
 */
export function TabScroller({
  activeKey,
  count,
  className = '',
  onOverflowChange,
  unfolded = false,
  fitLabel,
  children,
}: {
  activeKey: string | null;
  /** Lets a tab added past the edge be scrolled to. */
  count: number;
  className?: string;
  onOverflowChange?: (overflowing: boolean) => void;
  /** Stop scrolling and let the tabs wrap (the caller wraps its tab row and
   *  places this element). Overflow is not re-measured meanwhile: unfolded,
   *  the tabs always fit, which would read as "no longer overflowing". */
  unfolded?: boolean;
  /** Inside the chat bar: the bar gives up its free savings before these tabs scroll. */
  fitLabel?: boolean;
  children: ReactNode;
}) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const unfoldedRef = useRef(unfolded);
  useEffect(() => {
    unfoldedRef.current = unfolded;
  });
  const [edges, setEdges] = useState({ left: false, right: false });
  const overflowCb = useRef(onOverflowChange);
  useEffect(() => {
    overflowCb.current = onOverflowChange;
  });
  const overflowing = useRef<boolean | null>(null);
  const measureEdges = useCallback(() => {
    const el = scrollerRef.current;
    if (!el || unfoldedRef.current) return;
    const left = el.scrollLeft > 1;
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
    setEdges((prev) => (prev.left === left && prev.right === right ? prev : { left, right }));
    const over = el.scrollWidth > el.clientWidth + 1;
    if (overflowing.current !== over) {
      overflowing.current = over;
      overflowCb.current?.(over);
    }
  }, []);
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    // Trackpads already send deltaX, so only a mostly-vertical wheel is turned sideways.
    const observer = new ResizeObserver(measureEdges);
    observer.observe(el);
    if (el.firstElementChild) observer.observe(el.firstElementChild);
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX) || el.scrollWidth <= el.clientWidth) return;
      e.preventDefault();
      useTooltipStore.getState().hideTooltip();
      el.scrollLeft += e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    measureEdges();
    return () => {
      observer.disconnect();
      el.removeEventListener('wheel', onWheel);
    };
  }, [measureEdges]);
  // Scroll a tab fully clear of the edge fades. Only for the ACTIVE tab: a
  // row that scrolled toward the tab under the pointer moved it away from the
  // cursor.
  const bringIntoView = useCallback((tab: Element) => {
    const el = scrollerRef.current;
    if (!el) return;
    const t = tab.getBoundingClientRect();
    const s = el.getBoundingClientRect();
    const clear = Math.min(TAB_FADE_PX, Math.max(0, (s.width - t.width) / 2));
    const fromLeft = t.left - s.left - clear;
    const fromRight = Math.min(t.right - s.right + clear, fromLeft);
    if (fromLeft < -1 && el.scrollLeft > 1) {
      el.scrollBy({ left: fromLeft, behavior: 'smooth' });
    } else if (fromRight > 1 && el.scrollLeft + el.clientWidth < el.scrollWidth - 1) {
      el.scrollBy({ left: fromRight, behavior: 'smooth' });
    }
  }, []);
  // A tab that opens its name once active, or a row that narrows around it, still ends
  // up whole; a row the viewer has scrolled stays where they left it.
  const viewerScrolled = useRef(false);
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el || !activeKey) return;
    const tab = el.querySelector<HTMLElement>(`[data-tab-key="${CSS.escape(activeKey)}"]`);
    if (!tab) return;
    viewerScrolled.current = false;
    bringIntoView(tab);
    const follow = () => {
      if (!viewerScrolled.current && !unfoldedRef.current) bringIntoView(tab);
    };
    const observer = new ResizeObserver(follow);
    observer.observe(tab);
    observer.observe(el);
    el.addEventListener('scrollend', follow);
    return () => {
      observer.disconnect();
      el.removeEventListener('scrollend', follow);
    };
  }, [activeKey, count, bringIntoView]);
  const edgeMask =
    edges.left || edges.right
      ? `linear-gradient(to right, ${edges.left ? `transparent, #000 ${TAB_FADE_PX}px` : '#000'}, ${
          edges.right ? `#000 calc(100% - ${TAB_FADE_PX}px), transparent` : '#000'
        })`
      : undefined;

  // The standard scrollbar-width (not ::-webkit-scrollbar) hides the bar, so it
  // also beats the macOS thin-bar rule in globals.css.
  return (
    <div
      ref={scrollerRef}
      onScroll={() => {
        measureEdges();
        useTooltipStore.getState().hideTooltip();
      }}
      onWheel={() => (viewerScrolled.current = true)}
      onTouchMove={() => (viewerScrolled.current = true)}
      onFocus={() => (viewerScrolled.current = true)}
      data-tab-scroller
      data-fit-label={fitLabel || undefined}
      className={`flex min-w-0 flex-initial items-center overflow-x-auto ${className}`}
      style={
        unfolded
          ? { overflow: 'visible' }
          : { scrollbarWidth: 'none', maskImage: edgeMask, WebkitMaskImage: edgeMask }
      }
    >
      {children}
    </div>
  );
}
