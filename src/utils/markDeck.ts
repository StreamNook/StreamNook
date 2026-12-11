/** Geometry for the stacked "All platforms" mark.
 *
 *  The deck's total span is a property of the SLOT it sits in, not of how many
 *  platforms are watchable: the step between cards shrinks as marks are added
 *  rather than the deck growing to fit them, so it cannot overhang its flyout slot.
 */
export interface DeckGeometry {
  card: number;
  glyph: number;
  dx: number;
  dy: number;
  spread: number;
  height: number;
}

/** Span of the deck as a multiple of one card, across and down. */
const SPAN_X = 1.88;
const SPAN_Y = 1.6;

export function deckGeometry(size: number, count: number): DeckGeometry {
  const card = Math.round(size * 0.88);
  const glyph = Math.round(card * 0.72);
  const n = Math.max(1, count);
  const dx = n > 1 ? Math.round((card * SPAN_X - card) / (n - 1)) : 0;
  const dy = n > 1 ? Math.round((card * SPAN_Y - card) / (n - 1)) : 0;
  return {
    card,
    glyph,
    dx,
    dy,
    spread: card + dx * (n - 1),
    height: card + dy * (n - 1),
  };
}
