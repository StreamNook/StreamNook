// Share offers above the message box (a resub, a watch streak) the viewer closed or used.
// Kept by the offer's own id in every window, so it stays closed and the next one still shows.
import { useSyncExternalStore } from 'react';

const KEY = 'sn-closed-chat-offers';
const MOST = 200;

function read(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(saved) ? saved.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

let closed: ReadonlySet<string> = new Set(read());
const listeners = new Set<() => void>();

function reload(): void {
  closed = new Set(read());
  listeners.forEach((told) => told());
}

const onStorage = (e: StorageEvent) => {
  if (e.key === KEY || e.key === null) reload();
};

function subscribe(told: () => void): () => void {
  if (listeners.size === 0) window.addEventListener('storage', onStorage);
  listeners.add(told);
  return () => {
    listeners.delete(told);
    if (listeners.size === 0) window.removeEventListener('storage', onStorage);
  };
}

export function closeOffer(id: string): void {
  const next = [...read().filter((held) => held !== id), id].slice(-MOST);
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    closed = new Set([...closed, id]);
    listeners.forEach((told) => told());
    return;
  }
  reload();
}

export const resubOffer = (offer: { id: string }): string => `resub:${offer.id}`;
export const streakOffer = (offer: { milestone_id: string }): string => `streak:${offer.milestone_id}`;

export function useOfferClosed(id: string | null): boolean {
  return useSyncExternalStore(subscribe, () => id !== null && closed.has(id));
}
