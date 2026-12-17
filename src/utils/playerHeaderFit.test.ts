import { describe, expect, it } from 'vitest';
import {
  HEADER_DROP_GAP_PX,
  HEADER_GAP_PX,
  HEADER_TITLE_MIN_PX,
  headerTitleInsets,
  headerTitleRoom,
  nextHeaderDensity,
} from './playerHeaderFit';

// The row widths from the SN-757 screenshots: about 560 px with labels in a
// 960 px window beside the sidebar (a ~680 px player), about 330 px icon-only.
const FULL = 560;
const ICONS = 330;

describe('nextHeaderDensity', () => {
  it('keeps labels in a wide player', () => {
    expect(nextHeaderDensity(0, 1400, FULL, {})).toBe(0);
  });

  it('goes icon-only when the labeled row squeezes the title', () => {
    expect(nextHeaderDensity(0, 680, FULL, {})).toBe(1);
  });

  it('drops the title below the row when even icons leave too little', () => {
    const widths = { 0: FULL };
    expect(nextHeaderDensity(1, 520, ICONS, widths)).toBe(2);
  });

  it('stays icon-only when icons fit but labels still would not', () => {
    const widths = { 0: FULL };
    expect(nextHeaderDensity(1, 680, ICONS, widths)).toBe(1);
  });

  it('steps back up to labels once the remembered labeled width fits again', () => {
    const widths = { 0: FULL };
    expect(nextHeaderDensity(1, 1400, ICONS, widths)).toBe(0);
  });

  it('does not flip at the exact boundary on the way up', () => {
    const player = FULL + HEADER_TITLE_MIN_PX + 12 + HEADER_GAP_PX + 16;
    expect(headerTitleRoom(player, FULL)).toBe(HEADER_TITLE_MIN_PX);
    // Down: exactly the minimum is enough to keep labels.
    expect(nextHeaderDensity(0, player, FULL, {})).toBe(0);
    // Up: exactly the minimum is not enough to bring them back.
    expect(nextHeaderDensity(1, player, ICONS, { 0: FULL })).toBe(1);
  });

  it('comes back from the dropped title through icon-only', () => {
    const widths = { 0: FULL };
    expect(nextHeaderDensity(2, 680, ICONS, widths)).toBe(1);
    expect(nextHeaderDensity(2, 520, ICONS, widths)).toBe(2);
  });

  it('records each form under its own width', () => {
    const widths: Partial<Record<0 | 1, number>> = {};
    nextHeaderDensity(0, 680, FULL, widths);
    nextHeaderDensity(2, 520, ICONS, widths);
    expect(widths).toEqual({ 0: FULL, 1: ICONS });
  });

  it('ignores an unmeasured player or row', () => {
    expect(nextHeaderDensity(1, 0, ICONS, {})).toBe(1);
    expect(nextHeaderDensity(2, 680, 0, {})).toBe(2);
  });

  it('does not oscillate back to density 1 when a wrapped density-2 row measures narrower than its single-line width (SN-648)', () => {
    const widths: Partial<Record<0 | 1, number>> = { 0: FULL };
    expect(nextHeaderDensity(1, 520, ICONS, widths)).toBe(2);
    expect(widths[1]).toBe(ICONS);
    // Ultra-narrow player wraps buttons onto two lines (drawn width shrinks to 180px).
    // Must stay at density 2 instead of thinking 180px fits beside the title.
    expect(nextHeaderDensity(2, 500, 180, widths)).toBe(2);
    expect(widths[1]).toBe(ICONS);
    // Once widened past single-line ICONS + title min + slack, steps cleanly back to 1.
    expect(nextHeaderDensity(2, 680, 180, widths)).toBe(1);
  });
});

describe('headerTitleInsets', () => {
  it('keeps the title clear of the row beside it', () => {
    expect(headerTitleInsets(0, { width: FULL, height: 32 })).toEqual({ right: FULL + HEADER_GAP_PX, top: 0 });
    expect(headerTitleInsets(1, { width: ICONS, height: 32 })).toEqual({ right: ICONS + HEADER_GAP_PX, top: 0 });
  });

  it('drops the title below the row at full width, including a wrapped multi-row bar (SN-648)', () => {
    expect(headerTitleInsets(2, { width: ICONS, height: 32 })).toEqual({ right: 0, top: 32 + HEADER_DROP_GAP_PX });
    expect(headerTitleInsets(2, { width: 180, height: 72 })).toEqual({ right: 0, top: 72 + HEADER_DROP_GAP_PX });
  });

  it('reserves nothing while the row is not drawn (clips have none)', () => {
    expect(headerTitleInsets(2, null)).toEqual({ right: 0, top: 0 });
  });
});
