/**
 * The moderated-user marks after one more timeout or ban. A user's mark only
 * matters while one of the rows it strikes is still in the buffer, so marks
 * whose rows have all scrolled out are dropped here; a still-visible user
 * keeps theirs. Returns a new Map (the store's copy-on-write signal).
 */
const PENDING_BACKFILL_WINDOW_MS = 60_000;

export function withClearedEntry<E extends { affectedMessageIds: Set<string>; clearedAtMs?: number }>(
  contexts: Map<string, E>,
  presentIds: Set<string>,
  userId: string,
  entry: E,
  now = Date.now(),
): Map<string, E> {
  const next = new Map<string, E>();
  for (const [uid, e] of contexts) {
    if (uid === userId) continue;
    let keep = false;
    for (const id of e.affectedMessageIds) {
      if (presentIds.has(id)) {
        keep = true;
        break;
      }
    }
    if (!keep && e.clearedAtMs !== undefined && now - e.clearedAtMs <= PENDING_BACKFILL_WINDOW_MS) {
      keep = true;
    }
    if (keep) next.set(uid, e);
  }
  next.set(userId, entry);
  return next;
}
