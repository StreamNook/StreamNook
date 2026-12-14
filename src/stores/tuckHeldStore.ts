import { create } from 'zustand';

/** How long a revealed bar waits after the pointer leaves before it tucks. The title bar and the MultiNook toolbar share it. */
export const TUCK_HIDE_MS = 400;

interface TuckHeldState {
  /** The tucked MultiNook toolbar is in use (a menu open, a drag, keyboard focus, the pointer in its strip), so the auto-hidden title bar stays out with it. False whenever the toolbar is not tucked. */
  held: boolean;
  /** Toolbar menus open right now, counted by `useTuckHold`. */
  menus: number;
  /** The stage just changed size because the toolbar tucked or came back: tiles land in one step instead of gliding. */
  flip: boolean;
}

export const useTuckHeldStore = create<TuckHeldState>(() => ({ held: false, menus: 0, flip: false }));

export function setTuckHeld(held: boolean): void {
  if (useTuckHeldStore.getState().held !== held) useTuckHeldStore.setState({ held });
}

export function setTuckFlip(flip: boolean): void {
  if (useTuckHeldStore.getState().flip !== flip) useTuckHeldStore.setState({ flip });
}

export function openTuckMenu(): () => void {
  useTuckHeldStore.setState((s) => ({ menus: s.menus + 1 }));
  return () => useTuckHeldStore.setState((s) => ({ menus: Math.max(0, s.menus - 1) }));
}

export function tuckSlideEls(): HTMLElement[] {
  return typeof document === 'undefined'
    ? []
    : Array.from(document.querySelectorAll<HTMLElement>('[data-tuck-slide]'));
}

export function tuckSlideEl(): HTMLElement | null {
  return tuckSlideEls()[0] ?? null;
}

export function insideTuckSlide(node: EventTarget | null): boolean {
  if (!(node instanceof Node)) return false;
  return tuckSlideEls().some((el) => el.contains(node));
}

export function tuckSlideHovered(): boolean {
  return tuckSlideEls().some((el) => el.matches(':hover'));
}
