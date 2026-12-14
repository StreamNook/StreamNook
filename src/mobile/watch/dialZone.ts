// Where a landscape brightness / volume swipe may start. The top and bottom
// edges belong to the system (the shade from the top, the bars and home swipe
// from the bottom; immersive mode hands those touches to the app too). Kept
// beside the gesture, not in Rust: pointerdown needs the answer synchronously
// (the iPhone's twin is SNKit `Dial.canStart`).

/** Whether the brightness and volume swipes are on (SN-269): Player >
 *  "Brightness and volume swipes", on unless switched off. */
export const swipeDialsOn = (videoPlayer: { swipe_dials?: boolean } | undefined): boolean =>
  videoPlayer?.swipe_dials !== false;

/** The quiet strip at each edge: about a fingertip, in CSS px (= dp). */
export const DIAL_EDGE_GUARD = 48;

/**
 * Whether a press `y` px down a screen `height` tall may turn a dial. Each
 * strip is a fingertip, or the system's own gesture strip when that is larger.
 */
export function dialCanStart(
  y: number,
  height: number,
  edgeTop: number,
  edgeBottom: number,
): boolean {
  const top = Math.max(DIAL_EDGE_GUARD, edgeTop);
  const bottom = Math.max(DIAL_EDGE_GUARD, edgeBottom);
  return y >= top && y <= height - bottom;
}
