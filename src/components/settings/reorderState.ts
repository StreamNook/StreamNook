// The gesture rules of a reorderable list (Settings > Chat > Badge order, SN-296), as
// one pure reducer. An action that does not apply in the current mode returns the same
// state object, so a stray event changes nothing.
import type { InertiaOptions } from 'framer-motion';
import { moveTier, swapTiers } from '../../utils/badgeOrder';
import type { TranslateFn } from '../../i18n';

export type ReorderMode =
  | { readonly kind: 'idle' }
  /** `snapshot` is the order before the pick. */
  | { readonly kind: 'picked'; readonly id: string; readonly snapshot: readonly string[] }
  /** `snapshot` is the order before the drag. */
  | { readonly kind: 'dragging'; readonly id: string; readonly snapshot: readonly string[] }
  /** The next grip or row pressed trades places with it. */
  | { readonly kind: 'selected'; readonly id: string };

export interface ReorderState {
  readonly order: readonly string[];
  readonly mode: ReorderMode;
}

export type ReorderIntent =
  | { readonly kind: 'move'; readonly id: string; readonly to: number }
  | { readonly kind: 'swap'; readonly a: string; readonly b: string };

export type ReorderAction =
  | { readonly type: 'sync'; readonly order: readonly string[] }
  | { readonly type: 'pick'; readonly id: string }
  | { readonly type: 'step'; readonly delta: -1 | 1 }
  | { readonly type: 'edge'; readonly to: 'start' | 'end' }
  | { readonly type: 'drop' }
  | { readonly type: 'cancel' }
  | { readonly type: 'dragStart'; readonly id: string }
  | { readonly type: 'dragOrder'; readonly order: readonly string[] }
  | { readonly type: 'dragEnd' }
  | { readonly type: 'tapGrip'; readonly id: string }
  | { readonly type: 'tapRow'; readonly id: string };

export type ReorderAnnounce =
  | { readonly kind: 'picked' | 'moved' | 'dropped' | 'restored'; readonly id: string; readonly position: number }
  | { readonly kind: 'selected'; readonly id: string }
  | { readonly kind: 'swapped'; readonly id: string; readonly other: string; readonly position: number }
  | { readonly kind: 'swapCanceled' };

export interface ReorderResult {
  readonly state: ReorderState;
  readonly intent: ReorderIntent | null;
  readonly announce: ReorderAnnounce | null;
}

/** framer-motion 13.2.0 spreads a Reorder item's `dragTransition` into its snap back to
 *  origin (VisualElementDragControls.startAnimation); `type: false` makes that an instant
 *  jump while motion is off. Its `InertiaOptions` type names no `type`, hence the cast. */
export const INSTANT_SNAP = { type: false } as unknown as InertiaOptions;

export const REORDER_SPRING = { type: 'spring', stiffness: 520, damping: 38, mass: 0.7 } as const;

const IDLE: ReorderMode = Object.freeze({ kind: 'idle' as const });

export function initialReorderState(order: readonly string[]): ReorderState {
  return { order, mode: IDLE };
}

const unchanged = (state: ReorderState): ReorderResult => ({ state, intent: null, announce: null });

const sameOrder = (a: readonly string[], b: readonly string[]): boolean =>
  a === b || (a.length === b.length && a.every((id, i) => id === b[i]));

function swap(order: readonly string[], a: string, b: string): ReorderResult {
  const next = swapTiers(order, a, b);
  return {
    state: { order: next, mode: IDLE },
    intent: { kind: 'swap', a, b },
    announce: { kind: 'swapped', id: a, other: b, position: next.indexOf(a) + 1 },
  };
}

export function reorderReduce(state: ReorderState, action: ReorderAction): ReorderResult {
  const { order, mode } = state;
  switch (action.type) {
    case 'sync':
      if (mode.kind === 'picked' || mode.kind === 'dragging') return unchanged(state);
      if (sameOrder(order, action.order)) return unchanged(state);
      return unchanged({ order: action.order, mode });
    case 'pick':
      if (mode.kind !== 'idle' && mode.kind !== 'selected') return unchanged(state);
      if (!order.includes(action.id)) return unchanged(state);
      return {
        state: { order, mode: { kind: 'picked', id: action.id, snapshot: order } },
        intent: null,
        announce: { kind: 'picked', id: action.id, position: order.indexOf(action.id) + 1 },
      };
    case 'step':
    case 'edge': {
      if (mode.kind !== 'picked') return unchanged(state);
      const from = order.indexOf(mode.id);
      const to =
        action.type === 'step'
          ? Math.max(0, Math.min(order.length - 1, from + action.delta))
          : action.to === 'start'
            ? 0
            : order.length - 1;
      if (to === from) return unchanged(state);
      return {
        state: { order: moveTier(order, mode.id, to), mode },
        intent: null,
        announce: { kind: 'moved', id: mode.id, position: to + 1 },
      };
    }
    case 'drop': {
      if (mode.kind !== 'picked') return unchanged(state);
      const to = order.indexOf(mode.id);
      return {
        state: { order, mode: IDLE },
        intent: to === mode.snapshot.indexOf(mode.id) ? null : { kind: 'move', id: mode.id, to },
        announce: { kind: 'dropped', id: mode.id, position: to + 1 },
      };
    }
    case 'cancel':
      if (mode.kind === 'picked' || mode.kind === 'dragging') {
        return {
          state: { order: mode.snapshot, mode: IDLE },
          intent: null,
          announce: { kind: 'restored', id: mode.id, position: mode.snapshot.indexOf(mode.id) + 1 },
        };
      }
      if (mode.kind === 'selected') {
        return { state: { order, mode: IDLE }, intent: null, announce: { kind: 'swapCanceled' } };
      }
      return unchanged(state);
    case 'dragStart':
      if (!order.includes(action.id)) return unchanged(state);
      return { state: { order, mode: { kind: 'dragging', id: action.id, snapshot: order } }, intent: null, announce: null };
    case 'dragOrder':
      if (mode.kind !== 'dragging') return unchanged(state);
      return { state: { order: action.order, mode }, intent: null, announce: null };
    case 'dragEnd': {
      if (mode.kind !== 'dragging') return unchanged(state);
      const to = order.indexOf(mode.id);
      const moved = to !== mode.snapshot.indexOf(mode.id);
      return {
        state: { order, mode: IDLE },
        intent: moved ? { kind: 'move', id: mode.id, to } : null,
        announce: moved ? { kind: 'dropped', id: mode.id, position: to + 1 } : null,
      };
    }
    case 'tapGrip':
      if (mode.kind === 'idle') {
        return { state: { order, mode: { kind: 'selected', id: action.id } }, intent: null, announce: { kind: 'selected', id: action.id } };
      }
      if (mode.kind === 'selected') {
        if (mode.id === action.id) return { state: { order, mode: IDLE }, intent: null, announce: { kind: 'swapCanceled' } };
        return swap(order, mode.id, action.id);
      }
      return unchanged(state);
    case 'tapRow':
      if (mode.kind === 'selected' && mode.id !== action.id) return swap(order, mode.id, action.id);
      return unchanged(state);
  }
}

export function announceText(
  a: ReorderAnnounce,
  labelOf: (id: string) => string,
  total: number,
  t: TranslateFn,
): string {
  switch (a.kind) {
    case 'picked':
      return t('reorder-state-picked', { name: labelOf(a.id), position: a.position, total });
    case 'moved':
      return t('reorder-state-moved', { name: labelOf(a.id), position: a.position, total });
    case 'dropped':
      return t('reorder-state-dropped', { name: labelOf(a.id), position: a.position, total });
    case 'restored':
      return t('reorder-state-restored', { name: labelOf(a.id), position: a.position, total });
    case 'selected':
      return t('reorder-state-selected', { name: labelOf(a.id) });
    case 'swapped':
      return t('reorder-state-swapped', {
        name: labelOf(a.id),
        other: labelOf(a.other),
        position: a.position,
        total,
      });
    case 'swapCanceled':
      return t('reorder-state-swap-canceled');
  }
}
