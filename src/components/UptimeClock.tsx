import { useLayoutEffect, useRef } from 'react';
import { formatUptimeClock } from '../utils/streamStats';

/**
 * A stream's "Live for" clock, ticking once a second.
 *
 * Each clock owns its own span through a ref and writes the time straight into
 * it, so the 1 Hz tick re-renders nothing around it (the chat header and the
 * title bar both host one). Never look the span up by a DOM id: MultiChat
 * mounts several chat headers in one window, and a shared id made every
 * header's timer write into the first one (it flipped between two channels'
 * times) while the others froze until something else re-rendered them.
 */
export function UptimeClock({ startedAt, className }: { startedAt: string | null | undefined; className?: string }) {
  const spanRef = useRef<HTMLSpanElement | null>(null);

  // A layout effect fills the span before the first paint, so a new clock
  // never shows one empty frame. The span renders no children of its own, so
  // React never holds a text node that this write replaces.
  useLayoutEffect(() => {
    const tick = () => {
      if (spanRef.current) spanRef.current.textContent = formatUptimeClock(startedAt);
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [startedAt]);

  return <span ref={spanRef} className={className} />;
}
