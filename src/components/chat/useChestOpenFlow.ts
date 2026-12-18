// One Emote Chest opening as this window sees it. Open spins at once, before
// Rust answers; Rust's `legendary-open-changed` settles it on the results, or
// stops it calmly with Rust's own words (never a pulled emote). Only the window
// that pressed Open follows that event; other windows find the results waiting
// the next time their collection opens. The reel (ChestReel, a later card)
// reads `phase`, calls `settle` when it lands, and `skip` jumps to the results.
import { useCallback, useEffect, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { LEGENDARY_OPEN_CHANGED_EVENT, readOpenChanged } from '../../services/legendaryChests';
import { useLegendaryStore } from '../../stores/legendaryStore';

export type ChestPhase = 'idle' | 'spinning' | 'settled' | 'results';

export const OPEN_GIVE_UP_MS = 35_000;
export const OPEN_HARD_CEILING_MS = 60_000;

export interface ChestOpenFlow {
  phase: ChestPhase;
  error: string | null;
  open: () => void;
  skip: () => void;
  settle: () => void;
  reset: () => void;
}

const errorWords = (err: unknown): string =>
  typeof err === 'string' ? err : err instanceof Error ? err.message : String(err);

export function useChestOpenFlow(channelId: string | null, settleMs: number | null = 0): ChestOpenFlow {
  const [phase, setPhase] = useState<ChestPhase>('idle');
  const [error, setError] = useState<string | null>(null);
  const pressed = useRef(false);
  const giveUp = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hardGuard = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearGiveUp = useCallback(() => {
    if (giveUp.current !== null) clearTimeout(giveUp.current);
    giveUp.current = null;
    if (hardGuard.current !== null) clearTimeout(hardGuard.current);
    hardGuard.current = null;
  }, []);

  const stop = useCallback(
    (words: string | null) => {
      pressed.current = false;
      clearGiveUp();
      setPhase('idle');
      setError(words);
    },
    [clearGiveUp],
  );

  useEffect(() => {
    let cancelled = false;
    let unlisten: (() => void) | undefined;
    void listen<unknown>(LEGENDARY_OPEN_CHANGED_EVENT, (event) => {
      if (cancelled || !pressed.current) return;
      const change = readOpenChanged(event.payload);
      if (!change || change.opening) return;
      if (change.error) {
        stop(change.error);
        return;
      }
      if (!change.results_waiting) {
        stop(null);
        return;
      }
      pressed.current = false;
      clearGiveUp();
      setPhase((now) => (now === 'spinning' ? 'settled' : now));
    })
      .then((fn) => {
        if (cancelled) fn();
        else unlisten = fn;
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      unlisten?.();
      clearGiveUp();
    };
  }, [stop, clearGiveUp]);

  useEffect(() => {
    if (phase !== 'settled' || settleMs === null) return;
    const timer = setTimeout(() => setPhase((now) => (now === 'settled' ? 'results' : now)), settleMs);
    return () => clearTimeout(timer);
  }, [phase, settleMs]);

  const open = useCallback(() => {
    if (pressed.current) return;
    pressed.current = true;
    setError(null);
    setPhase('spinning');
    clearGiveUp();
    giveUp.current = setTimeout(() => {
      if (pressed.current && useLegendaryStore.getState().status?.opening !== true) stop(null);
    }, OPEN_GIVE_UP_MS);
    hardGuard.current = setTimeout(() => {
      if (pressed.current) stop(null);
    }, OPEN_HARD_CEILING_MS);
    invoke<unknown>('open_legendary_chests', { channelId })
      .then((answer) => {
        if ((answer as { opening?: unknown } | null)?.opening === false && pressed.current) stop(null);
      })
      .catch((err: unknown) => {
        if (pressed.current) stop(errorWords(err));
      });
  }, [channelId, clearGiveUp, stop]);

  const skip = useCallback(() => setPhase((now) => (now === 'spinning' || now === 'settled' ? 'results' : now)), []);
  const settle = useCallback(() => setPhase((now) => (now === 'settled' ? 'results' : now)), []);
  const reset = useCallback(() => {
    pressed.current = false;
    clearGiveUp();
    setPhase('idle');
    setError(null);
  }, [clearGiveUp]);

  return { phase, error, open, skip, settle, reset };
}
