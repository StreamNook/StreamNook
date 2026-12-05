// Whether THIS window is hidden, as Rust knows it.
//
// Chromium cannot see that the window is minimized here (native occlusion
// detection is off, see the browser args in main.rs), so `document.hidden`
// stays false while the window sits in the taskbar and every gate that read
// it kept running. Rust polls `is_minimized` and emits `window-visibility` to
// the window; this module folds that into one `isWindowHidden()` that the
// existing gates read instead of `document.hidden`, marks `<html>` with
// `data-sn-hidden` for the stylesheet (animations paused, video element out of
// the render tree, audio unaffected) and fires a `sn-visibility` DOM event so
// interval hooks can catch up the moment the window is back.
import { getCurrentWebviewWindow } from '@tauri-apps/api/webviewWindow';

let rustHidden = false;
let rustAway = false;
let initialised = false;

function applyVisibility(hidden: boolean, away: boolean) {
  const hiddenChanged = rustHidden !== hidden;
  const awayChanged = rustAway !== away;
  if (!hiddenChanged && !awayChanged) return;
  if (hiddenChanged) rustHidden = hidden;
  if (awayChanged) rustAway = away;
  try {
    if (hiddenChanged) {
      if (hidden) document.documentElement.dataset.snHidden = 'true';
      else delete document.documentElement.dataset.snHidden;
      window.dispatchEvent(new Event('sn-visibility'));
    }
    if (awayChanged) {
      window.dispatchEvent(new Event('sn-nookmas-visibility'));
    }
  } catch {
    /* non-DOM context */
  }
}

/** Register the Rust listener once per window. Safe to call repeatedly. */
export function initWindowVisibility(): void {
  if (initialised || typeof window === 'undefined') return;
  initialised = true;
  // Window-scoped: Rust sends this to each window by label, and a plain
  // `listen` would take every other window's minimize for this one's.
  void Promise.resolve()
    .then(() =>
      getCurrentWebviewWindow().listen<{ hidden: boolean; away?: boolean }>('window-visibility', (event) => {
        applyVisibility(!!event.payload?.hidden, !!event.payload?.away);
      }),
    )
    .catch(() => {
      initialised = false;
    });
}

/** True when the page is hidden by the browser's own account OR minimized
 *  per Rust. Use this instead of `document.hidden`. */
export function isWindowHidden(): boolean {
  if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return true;
  return rustHidden;
}

/** True when StreamNook has been out of front for 2 min or idle for 10 min. */
export function isWindowAway(): boolean {
  return rustAway;
}

/** Subscribe to away changes from Rust's window-visibility event. */
export function onWindowAway(cb: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener('sn-nookmas-visibility', cb);
  return () => {
    window.removeEventListener('sn-nookmas-visibility', cb);
  };
}

/** Subscribe to visibility changes from either source. Returns the unsubscribe. */
export function onWindowVisibility(cb: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  document.addEventListener('visibilitychange', cb);
  window.addEventListener('sn-visibility', cb);
  return () => {
    document.removeEventListener('visibilitychange', cb);
    window.removeEventListener('sn-visibility', cb);
  };
}

initWindowVisibility();
