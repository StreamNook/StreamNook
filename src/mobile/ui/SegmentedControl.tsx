// Segments on a track, the chosen one a darker pill set into it that glides
// between them (the look of the desktop Home tab strip and the phone's tab
// bar). The track is the theme's own raised surface and opaque, so content
// scrolling under it never shows through and the unselected labels keep the
// contrast the theme measured them on; `.sn-segment-track` in mobile.css
// carries its edge.
import { useId } from 'react';
import { motion } from 'framer-motion';

export interface Segment<T extends string> {
  value: T;
  label: string;
  /** A small count after the label (unread, say); none at 0. */
  count?: number;
}

/** A segment's unread count: the red-tinted capsule on every theme (a count in
 *  the theme's colour gets overlooked), after the label, never a corner dot. */
function segmentCount(count: number | undefined, compact: boolean) {
  if (!count) return null;
  return (
    <span
      className={`sn-unread-capsule ${compact ? 'ml-1 px-1' : 'ml-1.5 px-[5px]'} inline-flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full align-[1px] text-[10px] leading-none tabular-nums`}
    >
      {count > 99 ? '99+' : count}
    </span>
  );
}

export function SegmentedControl<T extends string>({
  segments,
  value,
  onChange,
  label,
  fill = false,
}: {
  segments: Segment<T>[];
  value: T;
  onChange: (next: T) => void;
  /** What the group chooses, for screen readers. */
  label: string;
  /** Span the row: each segment gets its label's width plus an equal share of
      what is left, so a long label never wraps beside short ones. On a narrow
      screen the labels step down from 14 px rather than break. */
  fill?: boolean;
}) {
  // One pill per control: two controls on screen must never trade pills.
  const pillId = useId();
  const hasCounts = fill && segments.some((s) => !!s.count);
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={`sn-segment-track flex max-w-full items-center overflow-hidden p-1 ${fill ? 'w-full gap-0.5' : 'gap-1'}`}
    >
      {segments.map((s) => {
        const on = s.value === value;
        return (
          <button
            key={s.value}
            role="radio"
            aria-checked={on}
            onClick={() => {
              if (!on) onChange(s.value);
            }}
            className={`relative rounded-full py-1.5 ${fill ? 'min-w-0 flex-auto px-1' : 'px-3.5'}`}
          >
            {on && (
              <motion.span
                layoutId={`segment-pill-${pillId}`}
                className="absolute inset-0 glaze-selected"
                transition={{ type: 'spring', stiffness: 350, damping: 30 }}
              />
            )}
            {/* Unselected labels sit on the raised surface, where muted text
                falls under 4.5:1, so they use secondary text. The bold label is
                drawn invisibly underneath so the segment keeps one width
                whichever weight it shows, and the track never shifts. A label
                is one line always. */}
            <span
              className={`relative z-10 grid whitespace-nowrap ${
                fill ? (hasCounts ? 'text-[min(13.5px,3.35vw)]' : 'text-[min(14px,3.6vw)]') : 'text-sm'
              }`}
            >
              <span aria-hidden className="invisible col-start-1 row-start-1 font-semibold">
                {s.label}
                {segmentCount(s.count, fill)}
              </span>
              <span
                className={`col-start-1 row-start-1 text-center transition-colors ${
                  on ? 'font-semibold text-textPrimary' : 'text-textSecondary'
                }`}
              >
                {s.label}
                {segmentCount(s.count, fill)}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
