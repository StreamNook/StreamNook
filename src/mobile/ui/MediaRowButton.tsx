// A video or clip row: the thumbnail with no words on it, the resume bar under it
// when there is one, then the title and up to two quiet lines. A tap opens it, a
// hold offers the row's menu. The channel sheet and You > Your clips draw their
// rows with it, as the iPhone's MediaRowLabel does for both.
import React, { useRef } from 'react';
import { hapticCommit } from './haptics';

/** How long a press must rest before it is a hold, and how far a finger may travel. */
const HOLD_MS = 450;
const SLOP_PX = 10;

export const MediaRowButton: React.FC<{
  thumbnailUrl?: string | null;
  title: string;
  /** The quiet lines under the title; empty ones are left out. */
  lines: (string | null | undefined)[];
  /** 0 to 1: the resume bar under the thumbnail. */
  progress?: number | null;
  watched?: boolean;
  onOpen: () => void;
  onHold: () => void;
}> = ({ thumbnailUrl, title, lines, progress, watched = false, onOpen, onHold }) => {
  const press = useRef<{ x: number; y: number; timer: ReturnType<typeof setTimeout> } | null>(null);
  const heldNow = useRef(false);
  const clear = () => {
    if (press.current) clearTimeout(press.current.timer);
    press.current = null;
  };
  const shown = lines.filter((line): line is string => !!line);
  return (
    <button
      type="button"
      className="flex w-full items-start gap-3 text-left active:opacity-70 select-none [-webkit-touch-callout:none]"
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        heldNow.current = false;
        clear();
        press.current = {
          x: e.clientX,
          y: e.clientY,
          timer: setTimeout(() => {
            press.current = null;
            heldNow.current = true;
            hapticCommit();
            onHold();
          }, HOLD_MS),
        };
      }}
      onPointerMove={(e) => {
        const p = press.current;
        if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > SLOP_PX) clear();
      }}
      onPointerUp={clear}
      onPointerCancel={clear}
      onClick={() => {
        if (heldNow.current) return;
        onOpen();
      }}
    >
      <div className="flex w-36 shrink-0 flex-col gap-[5px]">
        <div className={`aspect-video w-full overflow-hidden rounded-lg bg-surface ${watched ? 'opacity-60' : ''}`}>
          {thumbnailUrl && (
            <img src={thumbnailUrl} alt="" loading="lazy" draggable={false} className="h-full w-full object-cover" />
          )}
        </div>
        {progress != null && (
          <div className="h-[3px] w-full overflow-hidden rounded-full bg-white/[0.12]">
            <div
              className={`h-full rounded-full ${watched ? 'bg-white/40' : 'bg-accent'}`}
              style={{ width: `${Math.max(4, Math.min(100, progress * 100))}%` }}
            />
          </div>
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="line-clamp-2 text-[14px] font-semibold leading-[18px] text-textPrimary">{title}</div>
        {shown.map((line, i) => (
          <div key={i} className="truncate text-[12.5px] leading-4 text-textSecondary">
            {line}
          </div>
        ))}
      </div>
    </button>
  );
};
