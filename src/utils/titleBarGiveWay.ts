// What the title bar gives up, in order, when a narrow window squeezes its
// centre or eats into its draggable grab area (SN-757, SN-758, SN-768). The
// bar is a `1fr auto 1fr` grid whose centre track may shrink to nothing, so a
// left cluster widened by Compact View's readouts used to squeeze the centre to
// zero, and a miniplayer-sized window left zero bare space to drag the window.
// Pieces give way one step at a time while preserving a minimum drag strip:
//
// 1: Compact View's viewers and uptime hide (a readout, nothing to press).
// 2: the search field folds to its magnifier (still one press away).
// 3: secondary left-side pills (platform switcher, nav flipper, left action
//    group) hide so narrow/mini windows always keep an open drag region.
// 4: the centre track and account stack hide on tiny miniplayer widths, leaving
//    the logo, a wide bare drag strip, and Compact View / pin / window controls.

export const TITLE_BAR_GIVE_WAY_STEPS = 4;

/** Minimum bare draggable strip reserved in the title bar at every width (SN-768). */
export const MIN_DRAG_CLEARANCE_PX = 48;

// Slack on the way back, so a width on the boundary does not flip a step on
// and off on every resize tick.
const RETURN_SLACK_PX = 8;

/**
 * The next level, from the bar as drawn now. `room` is what the centre track
 * has between the clusters, `need` what the centre's contents take, and
 * `freed[i]` the width step i + 1 gave back when it was taken (measured while
 * its item was last shown). A step comes back only when the centre keeps its
 * room with it back.
 */
export function nextTitleBarGiveWay(
  level: number,
  room: number,
  need: number,
  freed: readonly number[],
  steps: number = TITLE_BAR_GIVE_WAY_STEPS,
): number {
  if (room < need) return Math.min(level + 1, steps);
  if (level > 0) {
    const back = freed[level - 1];
    if (back !== undefined && room - back >= need + RETURN_SLACK_PX) return level - 1;
  }
  return level;
}
