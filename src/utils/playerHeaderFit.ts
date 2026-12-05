// How the player's top row fits a narrow player (SN-757): the channel's
// title block on the left, the action buttons (Follow, Subscribe, Donate,
// Clips & VODs...) on the right. They used to share the top edge with no
// room kept between them, so in a half-screen or portrait window the text
// buttons wrapped ("Gift / Subs"), their badges spilled out, and the whole
// row sat on top of the title.
//
// 0: every button with its label, the title kept clear of the row.
// 1: the text buttons go icon-only (badge, charity logo, library icon).
// 2: still too tight, so the title drops below the row and takes the width.

export type HeaderDensity = 0 | 1 | 2;

/** The least title room worth keeping beside the row: a name and a few words. */
export const HEADER_TITLE_MIN_PX = 240;
/** The row's inset from the player's right edge (`right-3`). */
export const HEADER_ROW_RIGHT_PX = 12;
/** The title block's own left padding (`px-4`). */
export const HEADER_TITLE_LEFT_PX = 16;
/** Space kept between the title's end and the row's first button. */
export const HEADER_GAP_PX = 16;
/** Space between the row's bottom and a title dropped below it. */
export const HEADER_DROP_GAP_PX = 8;
// Slack on the way back up, so a width that lands on a boundary does not
// flip the row between two forms on every resize tick.
const STEP_UP_SLACK_PX = 8;

/** Width left for the title when the row is `rowWidth` wide. */
export function headerTitleRoom(playerWidth: number, rowWidth: number): number {
  return playerWidth - HEADER_ROW_RIGHT_PX - rowWidth - HEADER_GAP_PX - HEADER_TITLE_LEFT_PX;
}

/**
 * The next density, from the row as it is drawn now. Each form's width is
 * only known once drawn, so the row steps down while the title is squeezed
 * and steps back up when the width it last had one step up fits again.
 * `widths` remembers the full row's width (index 0) and the icon-only row's
 * (index 1); density 2 draws the icon-only row, so it records under 1.
 */
export function nextHeaderDensity(
  density: HeaderDensity,
  playerWidth: number,
  rowWidth: number,
  widths: Partial<Record<0 | 1, number>>,
): HeaderDensity {
  if (playerWidth <= 0 || rowWidth <= 0) return density;
  widths[density === 0 ? 0 : 1] = rowWidth;
  const room = headerTitleRoom(playerWidth, rowWidth);
  if (density === 0) return room < HEADER_TITLE_MIN_PX ? 1 : 0;
  if (density === 1) {
    if (room < HEADER_TITLE_MIN_PX) return 2;
    const full = widths[0];
    if (full !== undefined && headerTitleRoom(playerWidth, full) >= HEADER_TITLE_MIN_PX + STEP_UP_SLACK_PX) return 0;
    return 1;
  }
  return room >= HEADER_TITLE_MIN_PX + STEP_UP_SLACK_PX ? 1 : 2;
}

/** Padding the title block takes so it never runs under the row. */
export function headerTitleInsets(
  density: HeaderDensity,
  row: { width: number; height: number } | null,
): { right: number; top: number } {
  if (!row) return { right: 0, top: 0 };
  if (density === 2) return { right: 0, top: row.height + HEADER_DROP_GAP_PX };
  return { right: row.width + HEADER_GAP_PX, top: 0 };
}
