// What the app puts over (or takes away from) the chat column, for `chatSurfaceShown` (SN-284):
// the drops drawer, the emote picker, a collapsed hover-reveal column. A key is app-wide on
// purpose: while one is up, no chat surface counts as in front.

import { useSyncExternalStore } from 'react';

const covers = new Set<string>();
const listeners = new Set<() => void>();
const hiddenChatKeys = new Set<string>();
const hiddenChatListeners = new Set<() => void>();

export function setChatCover(key: string, on: boolean): void {
  if (on === covers.has(key)) return;
  if (on) covers.add(key);
  else covers.delete(key);
  listeners.forEach((fn) => fn());
}

export function isChatCovered(): boolean {
  return covers.size > 0;
}

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};

export function useChatCovered(): boolean {
  return useSyncExternalStore(subscribe, isChatCovered, isChatCovered);
}

export function setMentionChatHidden(key: string, on: boolean): void {
  if (on === hiddenChatKeys.has(key)) return;
  if (on) hiddenChatKeys.add(key);
  else hiddenChatKeys.delete(key);
  hiddenChatListeners.forEach((fn) => fn());
}

export function isMentionChatHidden(): boolean {
  return hiddenChatKeys.size > 0;
}

const subscribeHiddenChat = (fn: () => void) => {
  hiddenChatListeners.add(fn);
  return () => {
    hiddenChatListeners.delete(fn);
  };
};

export function useMentionChatHidden(): boolean {
  return useSyncExternalStore(subscribeHiddenChat, isMentionChatHidden, isMentionChatHidden);
}

export function resetChatCovers(): void {
  covers.clear();
  hiddenChatKeys.clear();
  listeners.forEach((fn) => fn());
  hiddenChatListeners.forEach((fn) => fn());
}
