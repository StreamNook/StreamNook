// Short arming for moderation buttons: an Allow, Deny, Approve, Unban or Lift
// timeout button whose item has not been on screen for 0.6 s is drawn dimmed
// and does nothing, so a row that appears under a thumb already moving is never
// acted on. It is not a confirm: once armed, one tap acts. The same rule as the
// iPhone's `Arming.armed` (SNKit/DockCards.swift).
//
// First-shown times live in a book the sheet owns (not per row), so scrolling a
// row out and back never dims it again. The sheet starts a fresh book each time
// it opens, so rows present at open arm the same way.
import { useEffect, useState } from 'react';

/** How long an item is on screen before its buttons act. */
export const ARM_MS = 600;

/** When each item id was first shown, per sheet opening. */
export type ArmingBook = Map<string, number>;

export function newArmingBook(): ArmingBook {
  return new Map();
}

/** Whether an item first shown at `firstShownAt` is armed at `now`. */
export function isArmed(firstShownAt: number | undefined, now: number): boolean {
  return firstShownAt != null && now - firstShownAt >= ARM_MS;
}

/** Notes the first time `id` is shown (once per book) and returns that time. */
export function noteShown(book: ArmingBook, id: string, now: number): number {
  const at = book.get(id);
  if (at != null) return at;
  book.set(id, now);
  return now;
}

/**
 * Whether the row for `id` is armed, turning true 0.6 s after the row was
 * first shown in this book. One call per row component, never in a loop.
 */
export function useArmed(book: ArmingBook, id: string): boolean {
  const [armed, setArmed] = useState(() => isArmed(book.get(id), Date.now()));
  useEffect(() => {
    const at = noteShown(book, id, Date.now());
    // Rows are keyed by item id, so a row only ever goes from dimmed to armed.
    const timer = window.setTimeout(() => setArmed(true), Math.max(0, at + ARM_MS - Date.now()));
    return () => window.clearTimeout(timer);
  }, [book, id]);
  return armed;
}
