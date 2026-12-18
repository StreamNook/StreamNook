import { create } from 'zustand';
import React from 'react';

export type TooltipSide = 'top' | 'bottom' | 'left' | 'right';
export type TooltipSlot = 'default' | 'card';

export interface TooltipSlotState {
  isVisible: boolean;
  content: React.ReactNode | string | null;
  rect: DOMRect | null;
  side: TooltipSide;
  containerClassName: string | null;
  gap: number | null;
  triggerId: string | null;
}

const EMPTY_SLOT: TooltipSlotState = {
  isVisible: false,
  content: null,
  rect: null,
  side: 'top',
  containerClassName: null,
  gap: null,
  triggerId: null,
};

export interface TooltipState extends TooltipSlotState {
  // Independent slot for rich hover cards (e.g. sidebar StreamHoverCard) so
  // nested control tooltips (watch streak, drops, favorite) can appear at the
  // same time without dismissing the card.
  card: TooltipSlotState;
  showTooltip: (
    id: string,
    content: React.ReactNode | string,
    rect: DOMRect,
    side?: TooltipSide,
    containerClassName?: string,
    gap?: number,
    slot?: TooltipSlot,
  ) => void;
  hideTooltip: (id?: string) => void;
  /** Run `fire` after `delayMs` unless cancelled; one pending timer per id. */
  scheduleShow: (id: string, delayMs: number, fire: () => void) => void;
  cancelShow: (id: string) => void;
  /** Swap the text of the tooltip on screen when `id` owns it (a toggle's
   *  label right after its click). Does nothing for any other tooltip. */
  updateContent: (id: string, content: string, gap?: number) => void;
  isArmed: (id: string) => boolean;
}

// Pending hover-delay timers, one per trigger id. Kept here (module scope,
// outside React state) so a Tooltip component needs no ref of its own: the
// timer is manager state, not render state.
const pendingShows = new Map<string, ReturnType<typeof setTimeout>>();

export const useTooltipStore = create<TooltipState>((set, get) => ({
  ...EMPTY_SLOT,
  card: { ...EMPTY_SLOT },
  showTooltip: (id, content, rect, side = 'top', containerClassName, gap, slot = 'default') => {
    const nextSlot: TooltipSlotState = {
      isVisible: true,
      content,
      rect,
      side,
      containerClassName: containerClassName ?? null,
      gap: gap ?? null,
      triggerId: id,
    };
    if (slot === 'card') {
      set({ card: nextSlot });
    } else {
      set(nextSlot);
    }
  },
  scheduleShow: (id, delayMs, fire) => {
    const prev = pendingShows.get(id);
    if (prev) clearTimeout(prev);
    pendingShows.set(id, setTimeout(() => {
      pendingShows.delete(id);
      fire();
    }, delayMs));
  },
  cancelShow: (id) => {
    const prev = pendingShows.get(id);
    if (prev) {
      clearTimeout(prev);
      pendingShows.delete(id);
    }
  },
  updateContent: (id, content, gap) =>
    set((state) => {
      const nextGap = gap ?? null;
      if (state.isVisible && state.triggerId === id) {
        if (state.content === content && state.gap === nextGap) return state;
        return { content, gap: nextGap };
      }
      if (state.card.isVisible && state.card.triggerId === id) {
        if (state.card.content === content && state.card.gap === nextGap) return state;
        return { card: { ...state.card, content, gap: nextGap } };
      }
      return state;
    }),
  isArmed: (id) => {
    const s = get();
    return (
      pendingShows.has(id) ||
      (s.isVisible && s.triggerId === id) ||
      (s.card.isVisible && s.card.triggerId === id)
    );
  },
  hideTooltip: (id?: string) => {
    if (!id) {
      for (const t of pendingShows.values()) clearTimeout(t);
      pendingShows.clear();
      set((state) => ({
        isVisible: false,
        card: state.card.isVisible ? { ...state.card, isVisible: false } : state.card,
      }));
      return;
    }
    set((state) => {
      const hideDefault = state.triggerId === id && state.isVisible;
      const hideCard = state.card.triggerId === id && state.card.isVisible;
      if (!hideDefault && !hideCard) {
        return state;
      }
      return {
        ...(hideDefault ? { isVisible: false } : {}),
        ...(hideCard ? { card: { ...state.card, isVisible: false } } : {}),
      };
    });
  },
}));
