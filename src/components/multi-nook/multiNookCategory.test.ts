import { describe, expect, it } from 'vitest';
import { SLICED_CATEGORY_MAX_SLOTS, showMultiNookCategory } from './multiNookCategory';

describe('showMultiNookCategory (SN-944)', () => {
  it('hides when gameName is empty or whitespace', () => {
    expect(
      showMultiNookCategory({
        layoutMode: 'grid',
        visibleCount: 2,
        isMain: true,
        isMaximized: false,
        isPipOverlay: false,
        gameName: '   ',
      }),
    ).toBe(false);
    expect(
      showMultiNookCategory({
        layoutMode: 'grid',
        visibleCount: 2,
        isMain: true,
        isMaximized: true,
        isPipOverlay: false,
        gameName: undefined,
      }),
    ).toBe(false);
  });

  it('shows on Grid, Main + row, and Main + column for all tiles', () => {
    for (const layoutMode of ['grid', 'main_row', 'main_column'] as const) {
      expect(
        showMultiNookCategory({
          layoutMode,
          visibleCount: 6,
          isMain: false,
          isMaximized: false,
          isPipOverlay: false,
          gameName: 'Just Chatting',
        }),
      ).toBe(true);
    }
  });

  it('shows on the main tile and 1-stream grid fallback in PiP layout (and when maximized), hiding floating PiP overlays', () => {
    expect(
      showMultiNookCategory({
        layoutMode: 'pip',
        visibleCount: 3,
        isMain: true,
        isMaximized: false,
        isPipOverlay: false,
        gameName: 'Elden Ring',
      }),
    ).toBe(true);
    expect(
      showMultiNookCategory({
        layoutMode: 'pip',
        visibleCount: 1,
        isMain: false,
        isMaximized: false,
        isPipOverlay: false,
        gameName: 'Elden Ring',
      }),
    ).toBe(true);
    expect(
      showMultiNookCategory({
        layoutMode: 'pip',
        visibleCount: 3,
        isMain: false,
        isMaximized: false,
        isPipOverlay: true,
        gameName: 'Elden Ring',
      }),
    ).toBe(false);
    expect(
      showMultiNookCategory({
        layoutMode: 'pip',
        visibleCount: 3,
        isMain: false,
        isMaximized: true,
        isPipOverlay: true,
        gameName: 'Elden Ring',
      }),
    ).toBe(true);
  });

  it('shows on Sliced only when there are 4 or fewer visible streams (or maximized)', () => {
    expect(
      showMultiNookCategory({
        layoutMode: 'sliced',
        visibleCount: SLICED_CATEGORY_MAX_SLOTS,
        isMain: false,
        isMaximized: false,
        isPipOverlay: false,
        gameName: 'Counter-Strike 2',
      }),
    ).toBe(true);
    expect(
      showMultiNookCategory({
        layoutMode: 'sliced',
        visibleCount: SLICED_CATEGORY_MAX_SLOTS + 1,
        isMain: false,
        isMaximized: false,
        isPipOverlay: false,
        gameName: 'Counter-Strike 2',
      }),
    ).toBe(false);
    expect(
      showMultiNookCategory({
        layoutMode: 'sliced',
        visibleCount: 6,
        isMain: false,
        isMaximized: true,
        isPipOverlay: false,
        gameName: 'Counter-Strike 2',
      }),
    ).toBe(true);
  });
});
