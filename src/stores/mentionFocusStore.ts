// "Show me this mention in the Mentions inbox" (SN-284). A pinned mention opens
// the inbox scrolled to that entry and highlights it. Every inbox surface
// (island history, MultiChat Mentions, the phones' sheet) listens here, finds
// the entry, loading older pages as needed, and says so if it is not there.

import { useSyncExternalStore } from 'react';

export interface MentionFocus {
  /** The inbox entry's id (any copy of a folded message). */
  id: string;
  /** Rust room key of the entry's chat. */
  room: string;
  /** Orders requests: the same entry asked twice highlights twice. */
  nonce: number;
}

let current: MentionFocus | null = null;
let nonce = 0;
const listeners = new Set<() => void>();

/** Asks the inbox to open at `entry` (the pin's `entry` from Rust). */
export function requestMentionFocus(entry: { id: string; room: string }): void {
  nonce += 1;
  current = { id: entry.id, room: entry.room, nonce };
  listeners.forEach((fn) => fn());
}

export function settleMentionFocus(n: number): void {
  if (current && current.nonce === n) {
    current = null;
    listeners.forEach((fn) => fn());
  }
}

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};
const read = () => current;

export function useMentionFocus(): MentionFocus | null {
  return useSyncExternalStore(subscribe, read, read);
}

/** The most older pages an inbox loads looking for the entry. A safety stop only:
 *  the search ends at the end of the list, with a word to the viewer, long before. */
export const FOCUS_MAX_PAGES = 80;
export const FOCUS_HIGHLIGHT_MS = 2400;

export function resetMentionFocus(): void {
  current = null;
  nonce = 0;
  listeners.forEach((fn) => fn());
}
