// Pull-to-refresh: the standard mobile refresh idiom. Native touch listeners
// with a non-passive touchmove, because Android's scroll gesture claims pointer
// events (pointercancel fires as soon as the browser takes the scroll), which
// silently killed the first pointer-event implementation. While the list sits
// at its top and the finger drags down, the touchmove is preventDefault()ed
// and drives the pull; everywhere else the browser scrolls normally.
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowDown } from 'phosphor-react';
import PenroseMarch from '../../components/PenroseMarch';
import { pullDecision } from './pullGesture';

const ARM_THRESHOLD_PX = 72;
const MAX_PULL_PX = 120;

export const PullToRefresh: React.FC<{
  onRefresh: () => Promise<unknown>;
  className?: string;
  children: React.ReactNode;
  /** Gets the list's scroller, for a screen that scrolls it itself (to the top
   *  on a new tag filter). */
  scrollerRef?: React.MutableRefObject<HTMLDivElement | null>;
}> = ({ onRefresh, className, children, scrollerRef }) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const indicatorRef = useRef<HTMLDivElement>(null);
  const arrowRef = useRef<HTMLDivElement>(null);
  const pullRef = useRef(0);
  const draggingRef = useRef(false);
  const armedRef = useRef(false);
  const shownRef = useRef(false);
  const [indicatorVisible, setIndicatorVisible] = useState(false);
  const [armed, setArmed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Live values for the native listeners (registered once).
  const refreshingRef = useRef(false);
  const onRefreshRef = useRef(onRefresh);
  useEffect(() => {
    onRefreshRef.current = onRefresh;
  });

  const applyPullStyles = (nextPull: number, isDragging: boolean, isArmed: boolean, forceShow = false) => {
    pullRef.current = nextPull;
    draggingRef.current = isDragging;
    const scroller = scrollRef.current;
    if (scroller) {
      scroller.style.transition = isDragging ? 'none' : 'transform 0.2s cubic-bezier(0.2, 0.8, 0.2, 1)';
      scroller.style.transform = nextPull ? `translateY(${nextPull}px)` : '';
    }
    const indicator = indicatorRef.current;
    if (indicator) {
      indicator.style.transform = `translate3d(-50%, ${Math.max(0, nextPull - 16)}px, 0)`;
    }
    const arrow = arrowRef.current;
    if (arrow) {
      arrow.style.opacity = String(Math.min(1, nextPull / (ARM_THRESHOLD_PX * 0.4)));
      arrow.style.transform = `scale(${Math.min(1, 0.6 + nextPull / MAX_PULL_PX)})`;
    }
    const nextShown = forceShow || nextPull > 4;
    if (shownRef.current !== nextShown) {
      shownRef.current = nextShown;
      setIndicatorVisible(nextShown);
    }
    if (armedRef.current !== isArmed) {
      armedRef.current = isArmed;
      setArmed(isArmed);
    }
  };

  // Hands the scroller to a screen that asked for it. Copied out, never passed
  // as the element's `ref`: this component's own touch listeners hang off
  // `scrollRef`.
  useEffect(() => {
    if (!scrollerRef) return;
    scrollerRef.current = scrollRef.current;
    return () => {
      scrollerRef.current = null;
    };
  }, [scrollerRef]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    let startY: number | null = null;
    let startX = 0;
    let pulling = false;
    let lastPull = 0;

    const reset = () => {
      startY = null;
      pulling = false;
      lastPull = 0;
      draggingRef.current = false;
    };

    const onTouchStart = (e: TouchEvent) => {
      if (refreshingRef.current) return;
      if (el.scrollTop > 0) return;
      startY = e.touches[0].clientY;
      startX = e.touches[0].clientX;
      pulling = false;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (startY === null || refreshingRef.current) return;
      const dy = e.touches[0].clientY - startY;
      if (!pulling) {
        // Only claim the gesture when the list is at its top and the finger
        // moves more down than sideways; otherwise hand it back to native
        // scrolling, so a sideways scroller in the list (a card's tag line)
        // keeps its swipe.
        // Decided only once the finger is past the slop (inside it, neither
        // claimed nor handed back), see pullDecision.
        const decision = pullDecision(e.touches[0].clientX - startX, dy, el.scrollTop, e.cancelable);
        if (decision === 'wait') return;
        if (decision === 'release') {
          startY = null;
          return;
        }
        pulling = true;
      }
      // Claimed: stop the browser's overscroll and drive the pull.
      e.preventDefault();
      lastPull = Math.max(0, Math.min(MAX_PULL_PX, dy * 0.5));
      applyPullStyles(lastPull, true, lastPull >= ARM_THRESHOLD_PX * 0.5);
    };

    const onTouchEnd = () => {
      if (startY === null) return;
      const release = lastPull;
      reset();
      if (release >= ARM_THRESHOLD_PX * 0.5 && !refreshingRef.current) {
        refreshingRef.current = true;
        setRefreshing(true);
        applyPullStyles(ARM_THRESHOLD_PX * 0.5, false, false, true);
        void Promise.resolve(onRefreshRef.current()).finally(() => {
          refreshingRef.current = false;
          setRefreshing(false);
          applyPullStyles(0, false, false, false);
        });
      } else {
        applyPullStyles(0, false, false, false);
      }
    };

    const onTouchCancel = () => {
      if (startY === null) return;
      reset();
      applyPullStyles(0, false, false, false);
    };

    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', onTouchEnd, { passive: true });
    el.addEventListener('touchcancel', onTouchCancel, { passive: true });
    return () => {
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', onTouchCancel);
    };
  }, []);

  useLayoutEffect(() => {
    applyPullStyles(pullRef.current, draggingRef.current, armedRef.current, refreshing);
  }, [indicatorVisible, armed, refreshing]);

  return (
    <div className="relative flex-1 min-h-0 flex flex-col">
      {/* Bare indicator: no button chrome, and it rides ABOVE the content it
          pushes down (negative offset) so it never sits on top of the first
          card while the list translates. */}
      {(indicatorVisible || refreshing) && (
        <div
          ref={indicatorRef}
          className="absolute left-1/2 z-10 pointer-events-none flex items-center justify-center"
          style={{ top: -30, height: 34, transform: 'translate3d(-50%, 0px, 0)' }}
        >
          {refreshing ? (
            <PenroseMarch size={30} />
          ) : (
            <div
              ref={arrowRef}
              style={{
                opacity: 0,
                transform: 'scale(0.6)',
              }}
            >
              <span
                className="inline-flex"
                style={{
                  transform: `rotate(${armed ? 180 : 0}deg)`,
                  transition: 'transform 0.15s ease-out',
                }}
              >
                <ArrowDown size={20} weight="bold" className={armed ? 'text-accent' : 'text-textMuted'} />
              </span>
            </div>
          )}
        </div>
      )}
      <div
        ref={scrollRef}
        className={`flex-1 min-h-0 overflow-y-auto ${className ?? ''}`}
        style={{
          WebkitOverflowScrolling: 'touch',
          overscrollBehaviorY: 'contain',
          transition: 'transform 0.2s cubic-bezier(0.2, 0.8, 0.2, 1)',
        }}
      >
        {children}
      </div>
    </div>
  );
};
