// "Make room for chat" in Sliced: the MultiNook toolbar leaves the layout and
// slides out from the top of the stage when pointed at, and each slice's chat
// header folds to one line that slides its full row out the same way. The
// pure answers (whether the toolbar tucks, where it sits, how far it pushes
// the top row's tile controls down) and the reveal state machine live here so
// tests can drive them without a DOM; `useTuckReveal` wires them to the page.

import { useEffect, useLayoutEffect, useReducer, useState, type CSSProperties, type RefObject } from 'react';
import type { MultiNookLayoutMode } from '../../types';
import { openTuckMenu, setTuckHeld, TUCK_HIDE_MS } from '../../stores/tuckHeldStore';
import { setTimeoutUntil } from '../../utils/timerUntil';

export { TUCK_HIDE_MS };
/** How long the pointer rests on the trigger before the bar slides out. */
export const TUCK_DWELL_MS = 120;
export const TUCK_REVEAL_MS = 160;
export const TUCK_CONCEAL_MS = 120;
/** The toolbar strip's height (h-11). */
export const NOOK_TOOLBAR_H = 44;
/** The title bar's height, which an auto-hidden title bar brings back over the stage. */
export const TITLE_BAR_H = 40;

export interface TuckInputs {
  mode: MultiNookLayoutMode;
  /** The layout really produced slices (no Grid fallback). An unmeasured stage counts as sliced. */
  sliced: boolean;
  /** A tile fills the space. */
  spotlight: boolean;
  visibleTiles: number;
  setting: boolean;
}

/** Whether the toolbar tucks away: the switch is on, the layout is Sliced and really sliced, nothing is spotlighted, and a tile shows. */
export function tuckActive({ mode, sliced, spotlight, visibleTiles, setting }: TuckInputs): boolean {
  return setting && mode === 'sliced' && sliced && !spotlight && visibleTiles > 0;
}

export type ToolbarPlacementKind = 'flow' | 'overlay-top0' | 'overlay-top40';

export interface ToolbarPlacement {
  kind: ToolbarPlacementKind;
  /** The toolbar's top and bottom in stage coordinates. */
  top: number;
  bottom: number;
}

/**
 * Where the toolbar sits. In the layout when not tucked; tucked, over the top
 * of the stage, or under the title bar while an auto-hidden title bar is out.
 */
export function toolbarPlacement({
  tucked,
  titleBarAutoHide,
  titleBarShown,
}: {
  tucked: boolean;
  titleBarAutoHide: boolean;
  titleBarShown: boolean;
}): ToolbarPlacement {
  if (!tucked) return { kind: 'flow', top: 0, bottom: NOOK_TOOLBAR_H };
  if (titleBarAutoHide && titleBarShown) {
    return { kind: 'overlay-top40', top: TITLE_BAR_H, bottom: TITLE_BAR_H + NOOK_TOOLBAR_H };
  }
  return { kind: 'overlay-top0', top: 0, bottom: NOOK_TOOLBAR_H };
}

/**
 * The tucked toolbar's slide. It sits at the stage's top and one transform
 * carries both the reveal and the title bar's offset (`top`), so the bar
 * coming out moves it in the same motion with no jump. Slide only, never
 * fade: opacity on an ancestor of the glaze clusters strips their backdrop
 * blur.
 */
export function tuckSlideStyle({ shown, top, animate }: { shown: boolean; top: number; animate: boolean }): CSSProperties {
  return {
    transform: shown ? `translateY(${top}px)` : 'translateY(-100%)',
    transition: animate ? `transform ${shown ? TUCK_REVEAL_MS : TUCK_CONCEAL_MS}ms ease-out` : 'none',
    WebkitAppRegion: 'no-drag',
  } as CSSProperties;
}

/**
 * The dock band, where a dragged tile docks. Keyed on the auto-hide setting,
 * never on the title bar's live state, so it never moves during a drag (a
 * drag brings the title bar out with the toolbar).
 */
export function dockBandPlacement(tucked: boolean, titleBarAutoHide: boolean): ToolbarPlacement {
  return toolbarPlacement({ tucked, titleBarAutoHide, titleBarShown: true });
}

/**
 * How far a tile's top controls move down so the shown toolbar does not sit
 * on them: the toolbar's bottom less the tile's top, both in stage
 * coordinates, never below 0. Only a shown, tucked toolbar overlaps anything.
 */
export function tuckOverlap({
  tucked,
  shown,
  placement,
  tileY,
  stageY = 0,
}: {
  tucked: boolean;
  shown: boolean;
  placement: ToolbarPlacement;
  tileY: number;
  stageY?: number;
}): number {
  if (!tucked || !shown || placement.kind === 'flow') return 0;
  return Math.max(0, placement.bottom - (tileY - stageY));
}

/**
 * Every tile's overlap by id, for tiles placed at `y` inside a stage padded
 * by `stagePad`. The tile being dragged has none: it moves under the pointer
 * and its controls must not shift while it does.
 */
export function tileOverlapsFor(
  places: ReadonlyMap<string, { y: number } | undefined>,
  {
    tucked,
    shown,
    placement,
    stagePad,
    dragId,
  }: { tucked: boolean; shown: boolean; placement: ToolbarPlacement; stagePad: number; dragId: string | null },
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [id, place] of places) {
    if (!place || id === dragId) continue;
    const px = tuckOverlap({ tucked, shown, placement, tileY: stagePad + place.y });
    if (px > 0) out[id] = px;
  }
  return out;
}

/**
 * The overlaps the tiles show. A tile under the pointer keeps the overlap it
 * has until the pointer leaves it, so its controls never slide out from under
 * the pointer when the toolbar hides.
 */
export function holdOverlaps(
  shown: Readonly<Record<string, number>>,
  target: Readonly<Record<string, number>>,
  pointerTile: string | null,
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const id of new Set([...Object.keys(shown), ...Object.keys(target)])) {
    const kept = id === pointerTile ? (shown[id] ?? 0) : 0;
    const value = Math.max(target[id] ?? 0, kept);
    if (value > 0) out[id] = value;
  }
  return out;
}

export function sameOverlaps(a: Readonly<Record<string, number>>, b: Readonly<Record<string, number>>): boolean {
  const ak = Object.keys(a);
  if (ak.length !== Object.keys(b).length) return false;
  return ak.every((k) => a[k] === b[k]);
}

export interface TuckFlipInputs {
  setting: boolean;
  /** Sliced and really sliced (no Grid fallback). */
  sliced: boolean;
}

/**
 * Whether this change moves the stage because the toolbar tucked or came
 * back: the switch flipped while Sliced, or Sliced fell back to Grid (or back)
 * while the switch is on. A spotlight is not an input, so it keeps its zoom.
 */
export function tuckFlipped(prev: TuckFlipInputs, next: TuckFlipInputs): boolean {
  if (prev.setting !== next.setting) return prev.sliced || next.sliced;
  return next.setting && prev.sliced !== next.sliced;
}

export type TuckPhase = 'hidden' | 'dwelling' | 'shown' | 'leaving';
export type TuckHoldKey = 'menu' | 'focus' | 'drag' | 'bar';

export interface TuckState {
  phase: TuckPhase;
  /** When a dwell reveals, or a leave hides. */
  deadline: number | null;
  /** Revealed by a click: out until a press outside. */
  pinned: boolean;
  /** The pointer is on the trigger or the shown bar. */
  over: boolean;
  holds: Record<TuckHoldKey, boolean>;
  /** Until when `tuckHeld` stays true after the pointer left or a hold let go, even while the title bar's own hold keeps the toolbar shown. */
  graceUntil: number | null;
}

export const TUCK_HIDDEN: TuckState = {
  phase: 'hidden',
  deadline: null,
  graceUntil: null,
  pinned: false,
  over: false,
  holds: { menu: false, focus: false, drag: false, bar: false },
};

export type TuckEvent =
  | { type: 'enter'; now: number; reveals: boolean }
  | { type: 'leave'; now: number }
  | { type: 'click'; now: number }
  | { type: 'outside-down'; now: number }
  | { type: 'hold'; key: TuckHoldKey; on: boolean; now: number }
  | { type: 'tick'; now: number }
  | { type: 'reset' };

export const tuckShown = (s: TuckState): boolean => s.phase === 'shown' || s.phase === 'leaving';

const holding = (s: TuckState): boolean =>
  s.over || s.pinned || s.holds.menu || s.holds.focus || s.holds.drag || s.holds.bar;

const show = (s: TuckState): TuckState => ({ ...s, phase: 'shown', deadline: null });
const hide = (s: TuckState): TuckState => ({ ...s, phase: 'hidden', deadline: null, over: false });

export function tuckReducer(s: TuckState, e: TuckEvent): TuckState {
  switch (e.type) {
    case 'reset':
      return TUCK_HIDDEN;
    case 'enter': {
      const entered = { ...s, graceUntil: null };
      if (e.reveals) {
        if (s.phase === 'hidden') return { ...entered, over: true, phase: 'dwelling', deadline: e.now + TUCK_DWELL_MS };
        if (s.phase === 'dwelling') return { ...entered, over: true };
        return show({ ...entered, over: true });
      }
      return tuckShown(s) ? show({ ...entered, over: true }) : s;
    }
    case 'leave': {
      const next = { ...s, over: false };
      if (s.phase === 'dwelling') return hide(next);
      if (!tuckShown(s)) return next;
      const graced = s.over ? { ...next, graceUntil: e.now + TUCK_HIDE_MS } : next;
      if (holding(graced)) return show(graced);
      return { ...graced, phase: 'leaving', deadline: e.now + TUCK_HIDE_MS };
    }
    case 'click':
      return show({ ...s, pinned: true });
    case 'outside-down': {
      const next = { ...s, pinned: false, over: false, graceUntil: null, holds: { ...s.holds, focus: false } };
      if (next.holds.menu || next.holds.drag || next.holds.bar) return tuckShown(s) ? show(next) : next;
      return hide(next);
    }
    case 'hold': {
      if (s.holds[e.key] === e.on) return s;
      const next = { ...s, holds: { ...s.holds, [e.key]: e.on } };
      if (e.on) return show(next);
      if (!tuckShown(s)) return next;
      const graced = e.key === 'bar' ? next : { ...next, graceUntil: e.now + TUCK_HIDE_MS };
      if (holding(graced)) return graced;
      if (e.key === 'bar') return hide(graced);
      return { ...graced, phase: 'leaving', deadline: e.now + TUCK_HIDE_MS };
    }
    case 'tick': {
      const t = s.graceUntil !== null && e.now >= s.graceUntil ? { ...s, graceUntil: null } : s;
      if (t.deadline === null || e.now < t.deadline) return t;
      if (t.phase === 'dwelling') return show(t);
      if (t.phase === 'leaving') return holding(t) ? show(t) : hide(t);
      return t;
    }
  }
}

/** The next moment a `tick` changes something: the earlier of the reveal or hide deadline and the end of the grace. */
export function nextTuckTick(s: TuckState): number | null {
  if (s.deadline === null) return s.graceUntil;
  if (s.graceUntil === null) return s.deadline;
  return Math.min(s.deadline, s.graceUntil);
}

/**
 * The hold the auto-hidden title bar reads: a toolbar menu open, a drag,
 * keyboard focus, or the pointer in the shown strip (through the leaving
 * grace, so a slip out of the strip or a menu closing gets the same 400 ms as
 * the bar's own, even while the bar's hold keeps the toolbar shown).
 * False unless the toolbar is tucked.
 */
export function tuckHeldFrom(s: TuckState, active: boolean): boolean {
  if (!active) return false;
  return s.holds.menu || s.holds.drag || s.holds.focus || (s.phase === 'shown' && s.over) || s.graceUntil !== null;
}

/** Holds the tucked toolbar out while a toolbar menu is open. Every toolbar menu calls it. */
export function useTuckHold(open: boolean): void {
  useEffect(() => {
    if (!open) return;
    return openTuckMenu();
  }, [open]);
}

const inside = (el: Element | null | undefined, x: number, y: number): boolean => {
  if (!el) return false;
  const r = el.getBoundingClientRect();
  return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
};

export interface TuckRevealOptions {
  active: boolean;
  triggerRef: RefObject<HTMLElement | null>;
  panelRef: RefObject<HTMLElement | null>;
  /** An open menu inside the panel, found in its DOM. */
  menuSelector?: string;
  /** Menus that say so through `useTuckHold`. */
  externalMenus?: boolean;
  dragging?: boolean;
  /** The auto-hidden title bar is out. */
  barShown?: boolean;
  /** Publish `tuckHeld` for the title bar. One caller only: the toolbar. */
  publishHeld?: boolean;
}

/**
 * Wires `tuckReducer` to the page: the trigger's dwell and click, the
 * pointer anywhere in the shown bar's rect (attached only while shown, so it
 * holds and never reveals), presses outside, open menus, keyboard focus,
 * drags and the title bar. A hidden bar gives up focus, so a key cannot fire
 * a button no one can see.
 */
export function useTuckReveal({
  active,
  triggerRef,
  panelRef,
  menuSelector,
  externalMenus = false,
  dragging = false,
  barShown = false,
  publishHeld = false,
}: TuckRevealOptions) {
  const [state, dispatch] = useReducer(tuckReducer, TUCK_HIDDEN);
  const shown = active && tuckShown(state);

  useEffect(() => {
    if (!active) dispatch({ type: 'reset' });
  }, [active]);

  const nextTick = nextTuckTick(state);
  useEffect(() => {
    if (nextTick === null) return;
    return setTimeoutUntil(nextTick, (now) => dispatch({ type: 'tick', now }));
  }, [nextTick]);

  const [domMenu, setDomMenu] = useState(false);
  useEffect(() => {
    const panel = panelRef.current;
    if (!active || !panel || !menuSelector) {
      setDomMenu(false);
      return;
    }
    const read = () => setDomMenu(!!panel.querySelector(menuSelector));
    read();
    const mo = new MutationObserver(read);
    mo.observe(panel, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-expanded', 'class'] });
    return () => mo.disconnect();
  }, [active, panelRef, menuSelector]);

  const menuOpen = active && (domMenu || externalMenus);
  useEffect(() => dispatch({ type: 'hold', key: 'menu', on: menuOpen, now: performance.now() }), [menuOpen]);
  const dragHold = active && dragging;
  useEffect(() => dispatch({ type: 'hold', key: 'drag', on: dragHold, now: performance.now() }), [dragHold]);
  const barHold = active && barShown;
  useEffect(() => dispatch({ type: 'hold', key: 'bar', on: barHold, now: performance.now() }), [barHold]);

  useEffect(() => {
    const panel = panelRef.current;
    if (!active || !panel) return;
    const onIn = (e: FocusEvent) => {
      const target = e.target;
      const keyboard = target instanceof Element && target.matches(':focus-visible');
      dispatch({ type: 'hold', key: 'focus', on: keyboard, now: performance.now() });
    };
    const onOut = (e: FocusEvent) => {
      const next = e.relatedTarget;
      if (!(next instanceof Node) || !panel.contains(next)) {
        dispatch({ type: 'hold', key: 'focus', on: false, now: performance.now() });
      }
    };
    panel.addEventListener('focusin', onIn);
    panel.addEventListener('focusout', onOut);
    return () => {
      panel.removeEventListener('focusin', onIn);
      panel.removeEventListener('focusout', onOut);
    };
  }, [active, panelRef]);

  const over = state.over;
  useEffect(() => {
    if (!shown) return;
    let wasInside = over;
    const onMove = (e: PointerEvent) => {
      const now = inside(panelRef.current, e.clientX, e.clientY) || inside(triggerRef.current, e.clientX, e.clientY);
      if (now === wasInside) return;
      wasInside = now;
      dispatch(now ? { type: 'enter', now: performance.now(), reveals: false } : { type: 'leave', now: performance.now() });
    };
    const onOut = (e: MouseEvent) => {
      if (e.relatedTarget !== null || !wasInside) return;
      wasInside = false;
      dispatch({ type: 'leave', now: performance.now() });
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('mouseout', onOut);
    return () => {
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('mouseout', onOut);
    };
  }, [shown, over, panelRef, triggerRef]);

  const engaged = active && state.phase !== 'hidden';
  useEffect(() => {
    if (!engaged) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target;
      if (t instanceof Node && (panelRef.current?.contains(t) || triggerRef.current?.contains(t))) return;
      dispatch({ type: 'outside-down', now: performance.now() });
    };
    window.addEventListener('pointerdown', onDown, { capture: true, passive: true });
    return () => window.removeEventListener('pointerdown', onDown, { capture: true });
  }, [engaged, panelRef, triggerRef]);

  const escDismissible = active && !state.holds.menu && (state.pinned || state.holds.focus);
  useEffect(() => {
    if (!escDismissible) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      e.preventDefault();
      if (panelRef.current?.contains(document.activeElement)) {
        const target = triggerRef.current;
        const focusEl = target && (target.tabIndex >= 0 ? target : target.querySelector<HTMLElement>('button, [tabindex]'));
        focusEl?.focus();
      }
      dispatch({ type: 'outside-down', now: performance.now() });
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [escDismissible, panelRef, triggerRef]);

  useLayoutEffect(() => {
    if (shown) return;
    const panel = panelRef.current;
    const focused = document.activeElement;
    if (panel && focused instanceof HTMLElement && panel.contains(focused)) focused.blur();
  }, [shown, panelRef]);

  const held = publishHeld && tuckHeldFrom(state, active);
  useEffect(() => {
    if (!publishHeld) return;
    setTuckHeld(held);
  }, [publishHeld, held]);
  useEffect(() => {
    if (!publishHeld) return;
    return () => setTuckHeld(false);
  }, [publishHeld]);

  const now = () => performance.now();
  const triggerProps = {
    onPointerEnter: () => dispatch({ type: 'enter', now: now(), reveals: true }),
    onPointerLeave: () => {
      if (!tuckShown(state)) dispatch({ type: 'leave', now: now() });
    },
  };
  const click = () => dispatch({ type: 'click', now: now() });

  return { state, shown, triggerProps, click };
}
