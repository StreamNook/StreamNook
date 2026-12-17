// Interactive split gutters overlaid on the MultiNook stage for dragging
// main-strip shares, grid/sliced column and row weights, and sliced video/chat
// ratios, with full WAI-ARIA 1.2 keyboard support and double-click axis reset.

import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { MultiNookLayoutMode } from '../../types';
import { usemultiNookStore } from '../../stores/multiNookStore';
import { Tooltip } from '../ui/Tooltip';
import { useT, type TranslateFn } from '../../i18n';
import {
  DEFAULT_SHARE,
  GAP,
  MAX_SHARE,
  MIN_SHARE,
  MIN_SLICE_VIDEO_SHARE,
  MIN_TRACK_WEIGHT,
  nookSplitGutters,
  shareForGutterPos,
  type SplitGutter,
} from './nookLayout';

interface MultiNookSplitGuttersProps {
  stageRef: React.RefObject<HTMLDivElement | null>;
  stageW: number;
  stageH: number;
  count: number;
  mode: MultiNookLayoutMode;
  share: number;
  colWeights: number[] | null;
  rowWeights: number[] | null;
  sliceVideoShare: number | null;
}

interface ActiveDrag {
  gutter: SplitGutter;
  pointerId: number;
  startClientX: number;
  startClientY: number;
  startWeights: number[] | null;
}

const KEYBOARD_STEP = 0.02;

function gutterLabel(gutter: SplitGutter, t: TranslateFn): string {
  switch (gutter.kind) {
    case 'strip_row':
    case 'strip_col':
      return t('multi-nook-split-gutters-resize-main-strip');
    case 'col':
      return t('multi-nook-split-gutters-resize-columns', {
        first: gutter.index + 1,
        second: gutter.index + 2,
      });
    case 'row':
      return t('multi-nook-split-gutters-resize-rows', {
        first: gutter.index + 1,
        second: gutter.index + 2,
      });
    case 'slice_video':
      return t('multi-nook-split-gutters-resize-video-chat');
  }
}

export const MultiNookSplitGutters: React.FC<MultiNookSplitGuttersProps> = ({
  stageRef,
  stageW,
  stageH,
  count,
  mode,
  share,
  colWeights,
  rowWeights,
  sliceVideoShare,
}) => {
  const t = useT();
  const {
    setLayout,
    setDraftShare,
    setDraftColWeights,
    setDraftRowWeights,
    setDraftSliceVideoShare,
    setResizingLayout,
  } = usemultiNookStore.getState();

  const [draggingId, setDraggingId] = useState<string | null>(null);
  const activeDragRef = useRef<ActiveDrag | null>(null);

  useEffect(() => {
    return () => {
      if (activeDragRef.current) {
        activeDragRef.current = null;
        setResizingLayout(false);
      }
    };
  }, [setResizingLayout]);

  const gutters = useMemo(
    () =>
      nookSplitGutters(stageW, stageH, count, mode, share, GAP, {
        colWeights,
        rowWeights,
        sliceVideoShare,
      }),
    [stageW, stageH, count, mode, share, colWeights, rowWeights, sliceVideoShare],
  );

  if (gutters.length === 0) return null;

  const resetAxis = (gutter: SplitGutter) => {
    if (gutter.kind === 'strip_row' || gutter.kind === 'strip_col') {
      setDraftShare(null);
      void setLayout({ strip_share: DEFAULT_SHARE });
      return;
    }
    if (gutter.kind === 'col') {
      setDraftColWeights(null);
      void setLayout({ col_weights: undefined });
      return;
    }
    if (gutter.kind === 'row') {
      setDraftRowWeights(null);
      void setLayout({ row_weights: undefined });
      return;
    }
    setDraftSliceVideoShare(null);
    void setLayout({ slice_video_share: undefined });
  };

  const commitDrag = (gutter: SplitGutter) => {
    const st = usemultiNookStore.getState();
    if (gutter.kind === 'strip_row' || gutter.kind === 'strip_col') {
      if (st.draftShare !== null) {
        void setLayout({ strip_share: st.draftShare }).finally(() => setDraftShare(null));
      }
      return;
    }
    if (gutter.kind === 'col') {
      if (st.draftColWeights !== null) {
        void setLayout({ col_weights: st.draftColWeights }).finally(() => setDraftColWeights(null));
      }
      return;
    }
    if (gutter.kind === 'row') {
      if (st.draftRowWeights !== null) {
        void setLayout({ row_weights: st.draftRowWeights }).finally(() => setDraftRowWeights(null));
      }
      return;
    }
    if (st.draftSliceVideoShare !== null) {
      void setLayout({ slice_video_share: st.draftSliceVideoShare }).finally(() => setDraftSliceVideoShare(null));
    }
  };

  const handlePointerDown = (gutter: SplitGutter, e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    activeDragRef.current = {
      gutter,
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startWeights: gutter.weights ? gutter.weights.slice() : null,
    };
    setDraggingId(gutter.id);
    setResizingLayout(true);
  };

  const handlePointerMove = (gutter: SplitGutter, e: React.PointerEvent<HTMLDivElement>) => {
    const drag = activeDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId || drag.gutter.id !== gutter.id) return;
    const stageRect = stageRef.current?.getBoundingClientRect();
    if (!stageRect) return;

    if (gutter.kind === 'strip_row') {
      setDraftShare(shareForGutterPos('main_row', stageW, stageH, e.clientY - stageRect.top, GAP));
      return;
    }
    if (gutter.kind === 'strip_col') {
      setDraftShare(shareForGutterPos('main_column', stageW, stageH, e.clientX - stageRect.left, GAP));
      return;
    }
    if (gutter.kind === 'col' || gutter.kind === 'row') {
      const startWeights = drag.startWeights;
      const availSpan = drag.gutter.availSpan;
      if (!startWeights || !availSpan) return;
      const deltaPx = gutter.kind === 'col' ? e.clientX - drag.startClientX : e.clientY - drag.startClientY;
      const delta = deltaPx / Math.max(1, availSpan);
      const pairSum = startWeights[gutter.index] + startWeights[gutter.index + 1];
      const minW = Math.min(drag.gutter.minTrackWeight ?? MIN_TRACK_WEIGHT, pairSum / 2);
      const nextA = Math.min(pairSum - minW, Math.max(minW, startWeights[gutter.index] + delta));
      const next = startWeights.slice();
      next[gutter.index] = nextA;
      next[gutter.index + 1] = pairSum - nextA;
      if (gutter.kind === 'col') setDraftColWeights(next);
      else setDraftRowWeights(next);
      return;
    }
    if (
      drag.gutter.rowTop !== undefined &&
      drag.gutter.rowHeight &&
      drag.gutter.maxVideoShare !== undefined
    ) {
      const raw = (e.clientY - stageRect.top - drag.gutter.rowTop) / drag.gutter.rowHeight;
      const clamped = Math.min(drag.gutter.maxVideoShare, Math.max(MIN_SLICE_VIDEO_SHARE, raw));
      setDraftSliceVideoShare(clamped);
    }
  };

  const finishDrag = (gutter: SplitGutter, e: React.PointerEvent<HTMLDivElement>) => {
    const drag = activeDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId || drag.gutter.id !== gutter.id) return;
    activeDragRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setDraggingId(null);
    setResizingLayout(false);
    commitDrag(gutter);
  };

  const handleKeyDown = (gutter: SplitGutter, e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Home' || e.key === 'Backspace' || e.key === '0') {
      e.preventDefault();
      e.stopPropagation();
      resetAxis(gutter);
      return;
    }
    let dir = 0;
    if (gutter.orientation === 'vertical') {
      if (e.key === 'ArrowRight') dir = 1;
      else if (e.key === 'ArrowLeft') dir = -1;
    } else {
      if (e.key === 'ArrowDown') dir = 1;
      else if (e.key === 'ArrowUp') dir = -1;
    }
    if (dir === 0) return;
    e.preventDefault();
    e.stopPropagation();

    if (gutter.kind === 'strip_row' || gutter.kind === 'strip_col') {
      const next = Math.min(MAX_SHARE, Math.max(MIN_SHARE, share - dir * KEYBOARD_STEP));
      void setLayout({ strip_share: next });
      return;
    }
    if ((gutter.kind === 'col' || gutter.kind === 'row') && gutter.weights) {
      const cur = gutter.weights.slice();
      const pairSum = cur[gutter.index] + cur[gutter.index + 1];
      const minW = Math.min(gutter.minTrackWeight ?? MIN_TRACK_WEIGHT, pairSum / 2);
      const nextA = Math.min(pairSum - minW, Math.max(minW, cur[gutter.index] + dir * KEYBOARD_STEP));
      cur[gutter.index] = nextA;
      cur[gutter.index + 1] = pairSum - nextA;
      if (gutter.kind === 'col') void setLayout({ col_weights: cur });
      else void setLayout({ row_weights: cur });
      return;
    }
    if (gutter.kind === 'slice_video' && gutter.maxVideoShare !== undefined) {
      const base = sliceVideoShare ?? gutter.valueNow / 100;
      const next = Math.min(gutter.maxVideoShare, Math.max(MIN_SLICE_VIDEO_SHARE, base + dir * KEYBOARD_STEP));
      void setLayout({ slice_video_share: next });
    }
  };

  return (
    <>
      {gutters.map((g) => {
        const vertical = g.orientation === 'vertical';
        const dragging = draggingId === g.id;
        const posStyle: React.CSSProperties = vertical
          ? { left: Math.round(g.x + g.w / 2 - 8), top: g.y, width: 16, height: g.h }
          : { left: g.x, top: Math.round(g.y + g.h / 2 - 8), width: g.w, height: 16 };

        return (
          <Tooltip
            key={g.id}
            content={t('multi-nook-split-gutters-resize-tip')}
            describe
            suppressPointerFocus
            disabled={dragging}
          >
            <div
              role="separator"
              tabIndex={0}
              data-sn-owns-keys=""
              data-no-wheel-volume
              aria-orientation={g.orientation}
              aria-label={gutterLabel(g, t)}
              aria-valuemin={g.valueMin}
              aria-valuemax={g.valueMax}
              aria-valuenow={g.valueNow}
              style={posStyle}
              onPointerDown={(e) => handlePointerDown(g, e)}
              onPointerMove={(e) => handlePointerMove(g, e)}
              onPointerUp={(e) => finishDrag(g, e)}
              onPointerCancel={(e) => finishDrag(g, e)}
              onLostPointerCapture={(e) => finishDrag(g, e)}
              onDoubleClick={(e) => {
                e.stopPropagation();
                e.preventDefault();
                resetAxis(g);
              }}
              onKeyDown={(e) => handleKeyDown(g, e)}
              className={`group/gutter absolute z-[24] flex items-center justify-center touch-none select-none outline-none ${
                vertical ? 'cursor-col-resize' : 'cursor-row-resize'
              }`}
            >
              <span
                aria-hidden
                className={`pointer-events-none rounded-full transition-all duration-150 ${
                  vertical ? 'h-9 w-1' : 'h-1 w-9'
                } ${
                  dragging
                    ? 'opacity-100 bg-accent'
                    : 'opacity-0 group-hover/gutter:opacity-100 group-focus-visible/gutter:opacity-100 bg-textPrimary/35 group-hover/gutter:bg-textPrimary/55'
                }`}
              />
            </div>
          </Tooltip>
        );
      })}
    </>
  );
};
