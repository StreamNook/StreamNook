// One line of a live stream's tag chips over the video (SN-298): the solo
// player's info overlay and a full MultiNook tile. It shows the chips that fit
// on one line, then a "+N" chip that expands the rest in place (no popover: no
// portal, no outside press, no overlay hold). The line resets on its tags'
// text (`tagLineKey`), never on array identity, so a viewer update that brings
// the same tags keeps an expanded line open.
//
// The overlays it sits in are `pointer-events-none` (VideoPlayer's info
// overlay): every chip opts back in with `pointer-events-auto`, as the category
// pill does, while the line itself does not, so the space beside the chips
// still passes clicks to the video.
import { useLayoutEffect, useRef, useState } from 'react';
import { tagChipLabel, tagLineKey } from '../utils/streamTags';

export interface StreamTagChipsProps {
  tags: readonly string[];
  /** The category pill's glass look over the video (the one look today). */
  look: 'glass';
  onOpen: (tag: string) => void;
  /** Caps one chip's width (default `max-w-[160px]`). */
  maxWidthClass?: string;
}

// Room kept at the end of the first line for the "+N" chip.
const MORE_RESERVE = 46;

const CHIP =
  'pointer-events-auto cursor-pointer inline-flex min-w-0 items-center px-2 py-0.5 rounded-full bg-black/30 border border-white/15 text-white/85 text-[11.5px] leading-4 transition-colors hover:bg-black/45 hover:border-white/30 hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/60';

export default function StreamTagChips({ tags, look, onOpen, maxWidthClass = 'max-w-[160px]' }: StreamTagChipsProps) {
  const lineRef = useRef<HTMLDivElement>(null);
  const lastWidth = useRef(0);
  // null = the measuring pass (every chip drawn, so the wrap can be read).
  const [visibleCount, setVisibleCount] = useState<number | null>(null);
  const [expanded, setExpanded] = useState(false);

  // A new tag line measures again from scratch, during render
  // (adjust-state-on-prop-change), so the measuring pass is the next render.
  const key = tagLineKey(tags);
  const [measuredKey, setMeasuredKey] = useState(key);
  if (key !== measuredKey) {
    setMeasuredKey(key);
    setVisibleCount(null);
    setExpanded(false);
  }

  // Which chips sit on the first line; room for "+N" when any wrap.
  useLayoutEffect(() => {
    if (visibleCount !== null || expanded) return;
    const el = lineRef.current;
    if (!el) return;
    const chips = Array.from(el.querySelectorAll<HTMLElement>('[data-tag-chip]'));
    if (chips.length === 0) return;
    const firstTop = chips[0].offsetTop;
    let count = 0;
    for (const chip of chips) {
      if (chip.offsetTop <= firstTop) count++;
      else break;
    }
    if (count < chips.length && count > 0) {
      const last = chips[count - 1];
      if (el.clientWidth - (last.offsetLeft + last.offsetWidth) < MORE_RESERVE) count -= 1;
    }
    // Layout measurement: the synchronous second render before paint is the point.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setVisibleCount(Math.max(1, count));
  });

  // Width changes only (the height an expanded line adds must not loop).
  useLayoutEffect(() => {
    const el = lineRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0].contentRect.width;
      if (Math.abs(w - lastWidth.current) > 1) {
        lastWidth.current = w;
        setVisibleCount(null);
        setExpanded(false);
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  if (tags.length === 0) return null;

  const showAll = expanded || visibleCount === null;
  const shown = showAll ? tags : tags.slice(0, visibleCount);
  const hidden = tags.length - shown.length;

  return (
    <div ref={lineRef} data-tag-line data-look={look} className="flex flex-wrap items-center gap-1.5 min-w-0">
      {shown.map((tag, i) => (
        <button
          key={`${i}-${tag}`}
          type="button"
          data-tag-chip={i}
          aria-label={tagChipLabel(tag)}
          onClick={(e) => {
            e.stopPropagation();
            // Focus left here would let Space reopen it after coming back.
            e.currentTarget.blur();
            onOpen(tag);
          }}
          className={`${CHIP} ${maxWidthClass}`}
        >
          <span className="truncate">{tag}</span>
        </button>
      ))}
      {!showAll && hidden > 0 && (
        <button
          type="button"
          data-tag-more
          aria-label={`Show ${hidden} more ${hidden === 1 ? 'tag' : 'tags'}`}
          onClick={(e) => {
            e.stopPropagation();
            e.currentTarget.blur();
            setExpanded(true);
          }}
          className={CHIP}
        >
          +{hidden}
        </button>
      )}
    </div>
  );
}
