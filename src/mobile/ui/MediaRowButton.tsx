// A video or clip card row in StreamNook's unified card language (matching
// MobileStreamCard's 6px concentric frame and desktop MediaCard's chips and
// inset progress bar): 16:9 preview with duration / Live now / kind chips,
// inset 3px resume bar under the preview when present, then title, metadata
// lines, and UsersThree views. A tap opens it; a hold offers the row's menu.
// Shared by the channel sheet and You > Your clips (twin: iOS MediaRowLabel).
import React, { useRef } from 'react';
import { Film, Scissors } from 'lucide-react';
import { UsersThree } from 'phosphor-react';
import { CardChip } from '../../components/ui/CardChip';
import { hapticCommit } from './haptics';
import { useT } from '../../i18n';

/** How long a press must rest before it is a hold, and how far a finger may travel. */
const HOLD_MS = 450;
const SLOP_PX = 10;

export const MediaRowButton: React.FC<{
  thumbnailUrl?: string | null;
  title: string;
  /** The quiet lines under the title; empty ones are left out. */
  lines: (string | null | undefined)[];
  /** Duration pill in the bottom-right corner of the preview (e.g. "5:41:27", "28s"). */
  durationLabel?: string | null;
  /** View count text rendered with desktop's UsersThree icon on the meta line. */
  viewsLabel?: string | null;
  /** Optional media kind badge in the top-left corner when not recording. */
  kind?: 'video' | 'clip';
  /** True while a broadcast VOD is still recording (shows a live chip top-left). */
  recording?: boolean;
  /** 0 to 1: the inset resume bar under the thumbnail. */
  progress?: number | null;
  watched?: boolean;
  onOpen: () => void;
  onHold: () => void;
}> = ({
  thumbnailUrl,
  title,
  lines,
  durationLabel,
  viewsLabel,
  kind,
  recording = false,
  progress,
  watched = false,
  onOpen,
  onHold,
}) => {
  const t = useT();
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
      className="glass-panel media-card flex w-full items-start gap-2.5 p-1.5 text-left active:opacity-80 transition-opacity select-none [-webkit-touch-callout:none]"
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
      <div className="flex w-[152px] shrink-0 flex-col gap-[5px]">
        <div className="sn-card-thumb relative aspect-video w-full overflow-hidden bg-[#0e0f12]">
          {thumbnailUrl && (
            <img
              src={thumbnailUrl}
              alt=""
              loading="lazy"
              decoding="async"
              draggable={false}
              className={`h-full w-full object-cover ${watched ? 'opacity-60' : ''}`}
            />
          )}
          {recording ? (
            <CardChip
              kind="live"
              size="xs"
              className="pointer-events-none absolute left-1 top-1"
              style={{ fontSize: 9 }}
            >
              <span>{t('media-row-live')}</span>
            </CardChip>
          ) : kind ? (
            <CardChip
              kind="neutral"
              size="xs"
              className="pointer-events-none absolute left-1 top-1"
              style={{ fontSize: 9 }}
            >
              {kind === 'clip' ? <Scissors size={9} strokeWidth={2.5} aria-hidden /> : <Film size={9} strokeWidth={2.5} aria-hidden />}
              <span>{kind === 'clip' ? t('media-row-clip') : 'VOD'}</span>
            </CardChip>
          ) : null}
          {durationLabel && (
            <CardChip
              kind="neutral"
              size="xs"
              className="pointer-events-none absolute bottom-1 right-1 tabular-nums"
            >
              {durationLabel}
            </CardChip>
          )}
        </div>
        {progress != null && (
          <div className="px-0.5">
            <div className="h-[3px] w-full overflow-hidden rounded-full bg-textPrimary/[0.15] [html[data-theme-tone=light]_&]:bg-textPrimary/[0.20]">
              <div
                className={`h-full rounded-full ${watched ? 'bg-textPrimary/35 [html[data-theme-tone=light]_&]:bg-textPrimary/45' : 'bg-accent'}`}
                style={{ width: `${Math.max(4, Math.min(100, progress * 100))}%` }}
              />
            </div>
          </div>
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 pt-[3px] pr-1">
        <div className="line-clamp-2 text-[13.5px] font-semibold leading-[17.5px] text-textPrimary mb-px">{title}</div>
        {shown.map((line, i) => (
          <div key={i} className="truncate text-[12px] leading-4 text-textSecondary">
            {line}
          </div>
        ))}
        {viewsLabel && (
          <div className="inline-flex items-center gap-1 truncate text-[12px] leading-4 tabular-nums text-textMuted">
            <UsersThree size={12} weight="bold" className="shrink-0 opacity-80" aria-hidden />
            <span className="truncate">{viewsLabel}</span>
          </div>
        )}
      </div>
    </button>
  );
};
