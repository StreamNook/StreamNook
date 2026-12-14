// Alternating chat row backgrounds (`.chat-striped`), decided once per message, not by position:
// a busy chat trims its oldest row on almost every flush, so `:nth-child(even)` flipped every row
// and re-styled the whole list (six MultiNook chats: 68 fps against 164, measured 2026-12-02).
// New rows take the opposite of the row above; history loaded above takes the opposite of the row below.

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
