// Alternating chat row backgrounds ("Alternating backgrounds", the
// `.chat-striped` list), decided once per message instead of by position.
//
// The stripe used to be `:nth-child(even)`. A busy chat trims its oldest row
// at its cap on almost every flush, which moves every other row's position by
// one, so every row of the list flipped its background and the browser had to
// re-style the whole list each time. With six busy chats in MultiNook's Sliced
// layout that was the largest cost left on the page thread (measured
// 2026-12-02: 68 fps with the stripes against 164 without). A row now keeps
// the stripe it was first drawn with. Trimming changes nothing for the rows
// that stay, and the stripes no longer shift under the reader's eye.
//
// New rows below the rows already striped take the opposite of the row above;
// history loaded above them takes the opposite of the row below, so the seam
// between history and live rows alternates too.

/** A drawn row: the message (string or object) and its id when it has one. */
export interface StripeRow {
  row: string | object;
  id: string | null;
}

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

function known({ row, id }: StripeRow): boolean | undefined {
  if (id) return byId.get(id);
  return typeof row === 'string' ? byText.get(row) : byRow.get(row);
}

function keep({ row, id }: StripeRow, stripe: boolean): boolean {
  if (id) remember(byId, id, stripe);
  else if (typeof row === 'string') remember(byText, row, stripe);
  else byRow.set(row, stripe);
  return stripe;
}

/**
 * The stripe of every drawn row, top to bottom: true for the tinted one. A row
 * keeps the stripe it was first given; a new row takes the opposite of the row
 * above it, or, above the first row that already has one, of the row below.
 */
export function stripesFor(rows: StripeRow[]): boolean[] {
  const out: boolean[] = rows.map((r) => known(r) ?? false);
  const first = rows.findIndex((r) => known(r) !== undefined);
  if (first === -1) {
    rows.forEach((r, i) => (out[i] = keep(r, i % 2 === 1)));
    return out;
  }
  for (let i = first + 1; i < rows.length; i++) {
    const had = known(rows[i]);
    out[i] = had ?? keep(rows[i], !out[i - 1]);
  }
  for (let i = first - 1; i >= 0; i--) {
    const had = known(rows[i]);
    out[i] = had ?? keep(rows[i], !out[i + 1]);
  }
  return out;
}

/** Tests only: forget every decision. */
export function resetStripesForTests(): void {
  byId.clear();
  byText.clear();
}
