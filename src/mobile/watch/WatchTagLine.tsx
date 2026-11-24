// The watched stream's tags over the phone's video (SN-298). One line that
// FITS its width and never scrolls sideways: the watch band owns every drag
// (touchAction none), so a line that scrolled inside it would fight the band.
// What does not fit becomes a "+N" chip, or, when not even one chip fits, one
// "N tags" pill; both open every tag in a sheet (WatchTagArea).
//
// - inline (portrait): it IS the header's category line, 16 px tall like the
//   category text, so the header keeps its three lines and its 72 px scrim.
//   The category shrinks first, down to CATEGORY_MIN_PX (or its own width).
// - line (landscape full screen): its own line under the category.
//
// Chips stop only the click from bubbling, like the header's avatar button.
// The press reaches the band, so a drag that starts on a chip moves the player
// as anywhere on the video, and the band's own pointerup clears its "swallow
// the click after a drag" flag before the chip's click arrives.
import React, { useLayoutEffect, useRef, useState } from 'react';
import { OVER_VIDEO_CLASS, useOverVideoStyle } from '../chat/overVideo';
import { tagChipLabel, tagLineKey } from '../../utils/streamTags';

/** The category keeps at least this much of the inline line (or its whole width when shorter). */
export const CATEGORY_MIN_PX = 72;
/** The gap between parts: gap-1 inline, gap-1.5 on the line. */
const GAP_PX = { inline: 4, line: 6 } as const;

/** How many chips show (`shown`), or one "N tags" pill instead (`count`). */
export interface TagFit {
  shown: number;
  count: boolean;
}

/** The most chips that fit in `width` after the category's share, leaving
 *  room for a "+N" chip when some are left out; none fits: the count pill. */
export function fitTagLine(args: {
  width: number;
  categoryWidth: number;
  chipWidths: readonly number[];
  moreWidth: number;
  gap: number;
}): TagFit {
  const n = args.chipWidths.length;
  if (n === 0) return { shown: 0, count: false };
  const reserve = args.categoryWidth > 0 ? Math.min(args.categoryWidth, CATEGORY_MIN_PX) + args.gap : 0;
  const room = args.width - reserve;
  for (let k = n; k >= 1; k -= 1) {
    let used = (k - 1) * args.gap;
    for (let i = 0; i < k; i += 1) used += args.chipWidths[i];
    if (k < n) used += args.gap + args.moreWidth;
    if (used <= room) return { shown: k, count: false };
  }
  return { shown: 0, count: true };
}

// Dark ink in every theme: the video under it is not the theme's surface.
const INK = 'border border-white/15 bg-black/35 text-white/90';
const CHIP = {
  inline: `inline-flex h-4 shrink-0 items-center whitespace-nowrap rounded-full px-1.5 text-[11px] font-semibold leading-none ${INK}`,
  line: `inline-flex h-7 shrink-0 items-center whitespace-nowrap rounded-full px-2.5 text-[12px] font-semibold leading-none ${INK}`,
} as const;
/** The 16 px inline chips get a 32 px tall finger target that takes no layout room. */
const HIT = {
  inline: "relative before:absolute before:-inset-y-2 before:inset-x-0 before:content-['']",
  line: 'relative',
} as const;

export interface WatchTagLineProps {
  tags: readonly string[];
  variant: 'inline' | 'line';
  /** The category text (inline only): drawn first, shrinking first. */
  category?: string;
  onOpen: (tag: string) => void;
  /** "+N" or "N tags": show every tag. */
  onShowAll: () => void;
}

export const WatchTagLine: React.FC<WatchTagLineProps> = ({ tags, variant, category = '', onOpen, onShowAll }) => {
  const overVideo = useOverVideoStyle(true);
  const rootRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [fit, setFit] = useState<TagFit | null>(null);
  const inline = variant === 'inline';
  const key = tagLineKey(tags);

  // The line's own width, now and on every resize (rotation, a fold).
  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    // Layout measurement before paint; the synchronous second render is the point.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setWidth(el.clientWidth);
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Which chips fit, read from the hidden full-size copies, before paint.
  useLayoutEffect(() => {
    const box = measureRef.current;
    if (!box) return;
    const widthOf = (selector: string) => box.querySelector<HTMLElement>(selector)?.offsetWidth ?? 0;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setFit(
      fitTagLine({
        width,
        categoryWidth: inline && category ? widthOf('[data-measure-category]') : 0,
        chipWidths: [...box.querySelectorAll<HTMLElement>('[data-measure-chip]')].map((el) => el.offsetWidth),
        moreWidth: widthOf('[data-measure-more]'),
        gap: GAP_PX[variant],
      }),
    );
  }, [key, width, variant, inline, category]);

  const shown = fit && !fit.count ? tags.slice(0, fit.shown) : [];
  const rest = tags.length - shown.length;
  const allLabel = `Show all ${tags.length} tags`;
  const countText = tags.length === 1 ? '1 tag' : `${tags.length} tags`;
  const chipClass = `${CHIP[variant]} ${HIT[variant]}`;

  return (
    <div
      ref={rootRef}
      data-tag-line=""
      className={`${OVER_VIDEO_CLASS} relative flex min-w-0 items-center ${inline ? 'h-4 gap-1' : 'mt-1 h-7 gap-1.5'}`}
      style={overVideo}
    >
      {inline && category && <span className="min-w-0 truncate text-[12px] leading-4 text-white/70">{category}</span>}
      {shown.map((tag, i) => (
        <button
          key={`${i}:${tag}`}
          type="button"
          data-tag-chip=""
          aria-label={tagChipLabel(tag)}
          onClick={(e) => {
            e.stopPropagation();
            onOpen(tag);
          }}
          className={chipClass}
        >
          {tag}
        </button>
      ))}
      {fit && !fit.count && rest > 0 && (
        <button
          type="button"
          aria-label={allLabel}
          onClick={(e) => {
            e.stopPropagation();
            onShowAll();
          }}
          className={chipClass}
        >
          +{rest}
        </button>
      )}
      {fit?.count && (
        <button
          type="button"
          aria-label={allLabel}
          onClick={(e) => {
            e.stopPropagation();
            onShowAll();
          }}
          className={chipClass}
        >
          {countText}
        </button>
      )}
      {/* Full-size copies for the fit. Invisible, out of the accessibility tree,
          in a zero-size clip so they never widen the line; clipped boxes still
          measure at their natural size. */}
      <div
        ref={measureRef}
        aria-hidden
        className="pointer-events-none invisible absolute left-0 top-0 h-0 w-0 overflow-hidden"
      >
        <div className="flex w-max items-center">
          {inline && category && (
            <span data-measure-category="" className="text-[12px] leading-4">
              {category}
            </span>
          )}
          {tags.map((tag, i) => (
            <span key={`${i}:${tag}`} data-measure-chip="" className={CHIP[variant]}>
              {tag}
            </span>
          ))}
          <span data-measure-more="" className={CHIP[variant]}>
            +{tags.length}
          </span>
        </div>
      </div>
    </div>
  );
};
