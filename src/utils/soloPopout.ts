import { useSyncExternalStore } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import type { NookPopoutSeed } from '../types';
import { Logger } from './logger';

export interface SoloPopoutReturnState {
  currentTimeMs: number | null;
  volumePct: number;
  muted: boolean;
  paused: boolean;
}

interface ClosedPayload {
  slotId: string;
  returnState?: SoloPopoutReturnState | null;
}

interface ActionPayload {
  slotId: string;
  action?: { kind?: string };
}

let poppedOut = false;
let savedAudio: { volume: number; muted: boolean } | null = null;
let listenersInstalled = false;

const subscribers = new Set<() => void>();
const closeHandlers = new Set<(ret: SoloPopoutReturnState | null) => void>();
const retryHandlers = new Set<() => void>();

function notify(): void {
  for (const fn of subscribers) fn();
}

function ensureGlobalListeners(): void {
  if (listenersInstalled || typeof window === 'undefined') return;
  listenersInstalled = true;

  void listen<ClosedPayload>('nook-popout-closed', (event) => {
    if (event.payload?.slotId !== 'solo-pip') return;
    if (!poppedOut) return;
    poppedOut = false;
    notify();
    const ret = event.payload.returnState ?? null;
    for (const fn of closeHandlers) fn(ret);
  }).catch(() => {});

  void listen<ActionPayload>('nook-popout-action', (event) => {
    if (event.payload?.slotId !== 'solo-pip') return;
    if (event.payload.action?.kind === 'retry') {
      for (const fn of retryHandlers) fn();
    }
  }).catch(() => {});
}

export function isSoloPoppedOut(): boolean {
  return poppedOut;
}

export function getSavedSoloPopoutAudio(): { volume: number; muted: boolean } | null {
  return savedAudio;
}

export function subscribeSoloPopout(fn: () => void): () => void {
  ensureGlobalListeners();
  subscribers.add(fn);
  return () => {
    subscribers.delete(fn);
  };
}

export function useSoloPoppedOut(): boolean {
  return useSyncExternalStore(subscribeSoloPopout, isSoloPoppedOut, () => false);
}

export function onSoloPopoutClosed(fn: (ret: SoloPopoutReturnState | null) => void): () => void {
  ensureGlobalListeners();
  closeHandlers.add(fn);
  return () => {
    closeHandlers.delete(fn);
  };
}

export function onSoloPopoutRetry(fn: () => void): () => void {
  ensureGlobalListeners();
  retryHandlers.add(fn);
  return () => {
    retryHandlers.delete(fn);
  };
}

export async function openSoloPopout(
  seed: NookPopoutSeed,
  audioBeforeOpen: { volume: number; muted: boolean },
): Promise<boolean> {
  ensureGlobalListeners();
  savedAudio = audioBeforeOpen;
  try {
    const outcome = await invoke<string>('open_nook_popout_window', { seed });
    if (outcome === 'opened' || outcome === 'focused') {
      poppedOut = true;
      notify();
      return true;
    }
  } catch (err) {
    Logger.warn('[SoloPopout] open_nook_popout_window failed:', err);
  }
  return false;
}

export async function syncSoloPopout(seed: NookPopoutSeed): Promise<void> {
  if (!poppedOut) return;
  try {
    await invoke('sync_nook_popout_seed', { seed });
  } catch (err) {
    Logger.warn('[SoloPopout] sync_nook_popout_seed failed:', err);
  }
}

export async function closeSoloPopout(): Promise<void> {
  if (!poppedOut) return;
  try {
    const closed = await invoke<boolean>('close_nook_popout_window', { slotId: 'solo-pip' });
    if (!closed && poppedOut) {
      poppedOut = false;
      notify();
      for (const fn of closeHandlers) fn(null);
    }
  } catch (err) {
    Logger.warn('[SoloPopout] close_nook_popout_window failed:', err);
    if (poppedOut) {
      poppedOut = false;
      notify();
      for (const fn of closeHandlers) fn(null);
    }
  }
}
