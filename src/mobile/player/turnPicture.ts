// Turn picture: in landscape, a tall picture (TikTok, a vertical Twitch stream) can be
// turned on its side so it fills the screen. Pure, so the cycle, the words and the reset
// rules are tested; MobilePlayer draws the result. The iPhone keeps the same rules in
// PlayerChrome. Never saved: every reset below is a plain "back to normal".

export type PictureTurn = 'none' | 'cw' | 'ccw';

/** One tap: turned clockwise, then the other way, then back to normal. */
export function nextTurn(turn: PictureTurn): PictureTurn {
  if (turn === 'none') return 'cw';
  if (turn === 'cw') return 'ccw';
  return 'none';
}

/** The button's label and aria-label: the state the next tap leads to. */
export function turnLabel(turn: PictureTurn): string {
  if (turn === 'none') return 'Turn picture';
  if (turn === 'cw') return 'Turn the other way';
  return 'Turn back';
}

/** The catalog key for the same label, for screens that draw it through `t`. */
export function turnLabelKey(turn: PictureTurn): string {
  if (turn === 'none') return 'm-turn-picture-turn';
  if (turn === 'cw') return 'm-turn-picture-other-way';
  return 'm-turn-picture-back';
}

export function turnDegrees(turn: PictureTurn): number {
  if (turn === 'cw') return 90;
  if (turn === 'ccw') return -90;
  return 0;
}

export function isTallPicture(width: number, height: number): boolean {
  return width > 0 && height > 0 && height > width;
}

export function turnAvailable(landscape: boolean, tall: boolean): boolean {
  return landscape && tall;
}

export function effectiveTurn(turn: PictureTurn, landscape: boolean, tall: boolean): PictureTurn {
  return turnAvailable(landscape, tall) ? turn : 'none';
}

/** The video's box at a turn, in the player's container-query units: width and height swap
 *  against the container when turned, so the rotated box fits the player (contain).
 *  When `flipHorizontal` is on, `scaleX(-1)` is composed BEFORE `rotate(...)` so the
 *  picture mirrors screen-horizontally even when turned sideways. */
export function turnBox(
  turn: PictureTurn,
  flipHorizontal = false,
): { width: string; height: string; transform: string } {
  const turned = turn !== 'none';
  return {
    width: turned ? '100cqh' : '100cqw',
    height: turned ? '100cqw' : '100cqh',
    transform: `translate(-50%, -50%)${flipHorizontal ? ' scaleX(-1)' : ''} rotate(${turnDegrees(turn)}deg)`,
  };
}
