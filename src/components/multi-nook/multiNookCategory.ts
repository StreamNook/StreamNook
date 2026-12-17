import type { MultiNookLayoutMode } from '../../types';

export const SLICED_CATEGORY_MAX_SLOTS = 4;

export interface MultiNookCategoryVisibility {
  layoutMode: MultiNookLayoutMode;
  visibleCount: number;
  isMain: boolean;
  isMaximized: boolean;
  isPipOverlay: boolean;
  gameName?: string | null;
}

export function showMultiNookCategory({
  layoutMode,
  visibleCount,
  isMain,
  isMaximized,
  isPipOverlay,
  gameName,
}: MultiNookCategoryVisibility): boolean {
  if (!gameName?.trim()) return false;
  if (isMaximized) return true;
  if (layoutMode === 'pip') return isMain && !isPipOverlay;
  if (layoutMode === 'sliced') return visibleCount <= SLICED_CATEGORY_MAX_SLOTS;
  return true;
}
