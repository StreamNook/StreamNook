// The channel's chat modes, as one chip at the message box's trailing edge.
//
// Rust words the room (services/room_modes.rs) and ships it on the ROOMSTATE
// frame; this orders modes strictly with hard barriers first (roomModeSummary)
// so a softer mode like slow mode can never overshadow followers-only or
// sub-only, and hovering/tapping lists every active mode with per-mode status.
import React, { useLayoutEffect, useRef } from 'react';
import { Fingerprint, Heart, Smiley, Star, Timer, type Icon } from 'phosphor-react';
import { useT } from '../../i18n';
import { Tooltip } from '../ui/Tooltip';
import type { RoomModeKind, RoomModeView } from '../../stores/chatConnectionStore';
import { isHardBarrier, summarizeRoomModes } from './roomModeSummary';

const ICONS: Record<RoomModeKind, Icon> = {
  subs_only: Star,
  emote_only: Smiley,
  followers_only: Heart,
  slow: Timer,
  unique: Fingerprint,
};

/** The chip's distance from the field's right edge. */
export const EDGE_PX = 6;
/** Clear space between the typed text and the chip. */
export const CLEAR_PX = 6;

/** Every active mode with its sentence, per-mode standing cue, and overall standing line. */
export const RoomModeDetails: React.FC<{ view: RoomModeView }> = ({ view }) => {
  const t = useT();
  const summary = summarizeRoomModes(view);
  return (
    <div className="flex w-[268px] flex-col gap-2 py-0.5 text-left">
      {summary.ordered.map((mode) => {
        const ModeIcon = ICONS[mode.kind];
        const blocksYou = isHardBarrier(mode.kind) && mode.applies_to_you === true;
        const metByYou = mode.applies_to_you === false && !view.standing;
        return (
          <div key={mode.kind} className="flex items-start gap-2">
            <ModeIcon
              size={13}
              weight={blocksYou ? 'fill' : 'bold'}
              className={`mt-[2px] flex-shrink-0 ${
                blocksYou ? 'text-warning' : metByYou ? 'text-success' : 'text-textSecondary'
              }`}
              aria-hidden
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <span className="text-[12px] font-semibold leading-4 text-textPrimary">{mode.label}</span>
                {blocksYou && (
                  <span className="mt-px shrink-0 rounded-full bg-amber-500/15 px-1.5 py-px text-[9.5px] font-semibold leading-tight text-warning">
                    {t('room-mode-status-blocks')}
                  </span>
                )}
                {metByYou && (
                  <span className="mt-px shrink-0 rounded-full bg-emerald-500/15 px-1.5 py-px text-[9.5px] font-semibold leading-tight text-success">
                    {t('room-mode-status-exempt')}
                  </span>
                )}
              </div>
              <div className="text-[11px] leading-[15px] text-textSecondary">{mode.detail}</div>
            </div>
          </div>
        );
      })}
      {view.standing && (
        <div className="flex items-center gap-2 text-[11px] leading-[15px] text-textPrimary">
          <span className="flex w-[13px] flex-shrink-0 justify-center" aria-hidden>
            <span className="h-1.5 w-1.5 rounded-full bg-success" />
          </span>
          {view.standing}
        </div>
      )}
    </div>
  );
};

export const RoomModeIndicator: React.FC<{
  view: RoomModeView;
  /** Touch has no hover: a tap opens wherever the surface lists the modes. */
  onActivate?: () => void;
  /** A flex item in the field's own row (the phone) instead of an inset over
   *  the field's padding. */
  inline?: boolean;
}> = ({ view, onActivate, inline = false }) => {
  const ref = useRef<HTMLSpanElement>(null);
  const summary = summarizeRoomModes(view);
  const shown = summary.ordered.length > 0 && !!summary.chipText;

  // Hand the field the chip's width. Layout only: the words are Rust's.
  useLayoutEffect(() => {
    const chip = ref.current;
    const field = chip?.parentElement;
    if (inline || !chip || !field) return;
    const reserve = () => field.style.setProperty('--sn-room-pad', `${chip.offsetWidth + EDGE_PX + CLEAR_PX}px`);
    reserve();
    const observer = new ResizeObserver(reserve);
    observer.observe(chip);
    return () => {
      observer.disconnect();
      field.style.removeProperty('--sn-room-pad');
    };
  }, [inline, shown]);

  if (!shown) return null;
  const words = summary.ordered.map((m) => m.label).join(', ');
  const extra = summary.ordered.length - 1;
  const barrierTone = summary.hardBlocked ? 'blocked' : view.exempt ? 'exempt' : 'active';
  return (
    <Tooltip content={<RoomModeDetails view={view} />} side="top">
      <span
        ref={ref}
        role={onActivate ? 'button' : 'img'}
        tabIndex={onActivate ? 0 : undefined}
        aria-label={view.standing ? `${words}. ${view.standing}` : words}
        data-barrier={barrierTone}
        onClick={onActivate}
        // Clicking the chip never takes the caret out of the field.
        onMouseDown={(e) => e.preventDefault()}
        className={`sn-room-chip ${inline ? 'flex-shrink-0 self-center' : 'absolute top-1/2 z-10 -translate-y-1/2'} ${
          summary.hardBlocked ? 'text-warning' : view.exempt ? 'text-textMuted' : 'text-textSecondary'
        }`}
        style={inline ? undefined : { right: EDGE_PX }}
      >
        {summary.chipText}
        {extra > 0 && <span className="sn-room-chip-more">+{extra}</span>}
      </span>
    </Tooltip>
  );
};
