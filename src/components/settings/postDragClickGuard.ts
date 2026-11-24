// The click a pointer drag leaves behind (SN-296). framer-motion 13.2.0 takes
// no pointer capture, so the click that follows a drop lands on whatever is
// under the pointer: the grip (which would select its row) or the Settings
// backdrop (which would close Settings). Armed when a drag starts, the guard
// swallows exactly one click: the one the gesture's own pointerup produces.
// It has no timer while armed, so a drag held for any length is covered; it
// lets go one task after that pointerup (the browser dispatches the click
// before the next task), or at the next press.
let armed = false;
let disarmTimer: ReturnType<typeof setTimeout> | null = null;

const onClick = (e: MouseEvent) => {
  if (!armed) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  disarmPostDragClickGuard();
};

const onPointerEnd = () => {
  if (!armed || disarmTimer !== null) return;
  disarmTimer = setTimeout(disarmPostDragClickGuard, 0);
};

const onPointerDown = () => {
  disarmPostDragClickGuard();
};

/** Swallow the next click (re-arming an armed guard is a no-op). */
export function armPostDragClickGuard(): void {
  if (armed) return;
  armed = true;
  window.addEventListener('click', onClick, true);
  window.addEventListener('pointerup', onPointerEnd, true);
  window.addEventListener('pointercancel', onPointerEnd, true);
  window.addEventListener('pointerdown', onPointerDown, true);
}

/** Lets go: the next click goes through. */
export function disarmPostDragClickGuard(): void {
  if (!armed) return;
  armed = false;
  if (disarmTimer !== null) {
    clearTimeout(disarmTimer);
    disarmTimer = null;
  }
  window.removeEventListener('click', onClick, true);
  window.removeEventListener('pointerup', onPointerEnd, true);
  window.removeEventListener('pointercancel', onPointerEnd, true);
  window.removeEventListener('pointerdown', onPointerDown, true);
}
