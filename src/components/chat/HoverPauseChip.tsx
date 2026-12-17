import { useLayoutEffect, useRef } from 'react';
import { CaretDown } from 'phosphor-react';
import { useHoverPauseView } from '../../hooks/useHoverPause';
import { DRAIN_FADE_MS, drainMode, drainTiming, hoverPauseText, type HoverPauseController } from '../../utils/hoverPause';
import { useT } from '../../i18n';
import './hoverPauseChip.css';

/**
 * Hover pause's own chip (SN-299), in the band the list keeps under its rows:
 * why chat holds still, a drain of the time left once the mouse rests or
 * leaves, and a click that resumes at once. The only part of the list that
 * re-renders while a hover pause changes.
 */
export function HoverPauseChip({ controller }: { controller: HoverPauseController }) {
  const t = useT();
  const { reason, countdown } = useHoverPauseView(controller);
  const trackRef = useRef<HTMLSpanElement>(null);
  const fillRef = useRef<HTMLSpanElement>(null);
  const startedAt = countdown?.startedAt;
  const ms = countdown?.ms;
  // Timed here, never in render: the drain starts part-way through when it
  // shows (after 150 ms of rest), and a new delay restarts it from where it is.
  // Reduced motion fades the fill out instead of shrinking it; Off draws none.
  useLayoutEffect(() => {
    const track = trackRef.current;
    const fill = fillRef.current;
    if (startedAt === undefined || ms === undefined || !track || !fill) return;
    const mode = drainMode(document.documentElement.dataset.motion);
    track.style.display = mode === 'none' ? 'none' : '';
    if (mode === 'none') return;
    const { duration, delay } = drainTiming(startedAt, ms, performance.now());
    const runs = [
      track.animate([{ opacity: 0 }, { opacity: 1 }], { duration: DRAIN_FADE_MS, fill: 'backwards' }),
      mode === 'drain'
        ? fill.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], {
            duration,
            delay,
            easing: 'linear',
            fill: 'forwards',
          })
        : fill.animate([{ opacity: 1 }, { opacity: 0 }], { duration, delay, easing: 'linear', fill: 'forwards' }),
    ];
    return () => {
      for (const run of runs) run.cancel();
    };
  }, [startedAt, ms]);

  if (reason === null) return null;
  return (
    <button
      type="button"
      aria-label={t('hover-pause-chip-resume')}
      // The composer keeps its focus.
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => controller.resumeClick()}
      className="sn-hover-chip chrome-glaze chrome-glaze--control chrome-glaze--frosted absolute bottom-[2px] left-1/2 z-50 flex h-[22px] transform -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-[11.5px] font-medium text-white"
    >
      <CaretDown size={12} weight="bold" aria-hidden />
      {/* Both labels share one cell, so the chip keeps its width between them. */}
      <span className="grid">
        <span className={`sn-hover-chip-label col-start-1 row-start-1${reason === 'hover' ? '' : ' invisible'}`}>
          {hoverPauseText('hover', t)}
        </span>
        <span className={`sn-hover-chip-label col-start-1 row-start-1${reason === 'action' ? '' : ' invisible'}`}>
          {hoverPauseText('action', t)}
        </span>
      </span>
      {countdown && (
        <span ref={trackRef} className="sn-hover-chip-track" aria-hidden>
          <span ref={fillRef} className="sn-hover-chip-fill" />
        </span>
      )}
    </button>
  );
}
