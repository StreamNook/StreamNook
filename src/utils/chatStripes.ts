// Alternating chat row backgrounds ("Alternating backgrounds", the
// `.chat-striped` list), decided once per message instead of by position.
//
// The stripe used to be `:nth-child(even)`. A busy chat trims its oldest row
// at its cap on almost every flush, which moves every other row's position by
// one, so every row of the list flipped its background and the browser had to
// re-style the whole list each time. With six busy chats in MultiNook's Sliced
// layout that was the largest cost left on the page thread (measured
// 2026-12-02: 68 fps with the stripes against 164 without). A row now keeps
// the stripe it was drawn with: the opposite of the row drawn just above it
// when it first appeared. Trimming changes nothing for the rows that stay, and
// the stripes no longer shift under the reader's eye as rows scroll away.
//
// Called while a list renders. The answer for a message is fixed the first
// time it is asked for, so asking again (a second render, another list showing
// the same message) returns the same stripe.

type Row = string | object;

/** Rows keyed by message id (the id survives Rust re-stamping the row). */
const byId = new Map<string, boolean>();
/** Rows with no id, by the row value itself. */
const byRow = new WeakMap<object, boolean>();
const byText = new Map<string, boolean>();

/** Kept well above every list's cap so a row still on screen never loses its
 *  stripe; past it, the oldest decisions are dropped first. */
const MAX_REMEMBERED = 20_000;

function remember(map: Map<string, boolean>, key: string, stripe: boolean): void {
  map.set(key, stripe);
  if (map.size > MAX_REMEMBERED) {
    const oldest = map.keys().next().value;
    if (oldest !== undefined) map.delete(oldest);
  }
}

/**
 * The stripe of a row: true for the tinted one. `id` is the message id when
 * there is one; `above` is the stripe of the row drawn just above it, or null
 * for the first row of the list.
 */
export function stripeFor(row: Row, id: string | null, above: boolean | null): boolean {
  const known = id ? byId.get(id) : typeof row === 'string' ? byText.get(row) : byRow.get(row);
  if (known !== undefined) return known;
  const stripe = above === null ? false : !above;
  if (id) remember(byId, id, stripe);
  else if (typeof row === 'string') remember(byText, row, stripe);
  else byRow.set(row, stripe);
  return stripe;
}

/** Tests only: forget every decision. */
export function resetStripesForTests(): void {
  byId.clear();
  byText.clear();
}
