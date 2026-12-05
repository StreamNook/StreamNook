// The ONE frontend invoker for "How you watch" across every app surface
// (desktop Settings, desktop member card + live preview, Android You WatchSheet
// and member sheet). Owns key resets, part-set locking per key, ResizeObserver
// height holding across in-place account switches, and retry.

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import type { WatchAnswer, WatchStatsView, PublicWatchView } from './watchStatsView';

export type WatchSectionOptions =
  | {
      mode: 'owner';
      expectedId: string | null | undefined;
      /** Per-open key (e.g. WatchSheet) so every open asks Rust again. */
      resetKey?: string;
      active?: boolean;
    }
  | {
      mode: 'public';
      userId: string | null | undefined;
      active?: boolean;
    };

export type WatchSectionStatus = 'idle' | 'loading' | 'shown' | 'none' | 'error';

export interface WatchSectionState {
  status: WatchSectionStatus;
  answer: WatchAnswer | null;
  /** Non-null only during an in-place own-account switch while waiting on the new key. */
  heldHeight: number | null;
  boxRef: (el: HTMLDivElement | null) => void;
  retry: () => void;
}

const OPTIONAL_VIEW_KEYS = ['rhythm', 'platforms', 'week', 'longest', 'channels', 'channelCount'] as const;

function lockParts(
  view: WatchStatsView | PublicWatchView,
  locked: ReadonlySet<string> | null,
): { view: WatchStatsView | PublicWatchView; nextLocked: Set<string> } {
  if (!locked) {
    const initial = new Set<string>();
    for (const k of OPTIONAL_VIEW_KEYS) {
      if (k in view && (view as unknown as Record<string, unknown>)[k] !== undefined) initial.add(k);
    }
    return { view, nextLocked: initial };
  }
  const copy = { ...(view as unknown as Record<string, unknown>) };
  for (const k of OPTIONAL_VIEW_KEYS) {
    if (!locked.has(k)) delete copy[k];
  }
  return { view: copy as unknown as WatchStatsView | PublicWatchView, nextLocked: new Set(locked) };
}

export function useWatchSection(opts: WatchSectionOptions): WatchSectionState {
  const active = opts.active ?? true;
  const id = opts.mode === 'owner' ? opts.expectedId : opts.userId;
  const trimmedId = id?.trim() ?? '';
  const key = active && trimmedId
    ? opts.mode === 'owner'
      ? `owner:${opts.resetKey ?? trimmedId}`
      : `public:${trimmedId}`
    : null;

  const [state, setState] = useState<{
    forKey: string | null;
    status: WatchSectionStatus;
    answer: WatchAnswer | null;
    heldHeight: number | null;
  }>({
    forKey: key,
    status: key ? 'loading' : 'idle',
    answer: null,
    heldHeight: null,
  });

  const [retrySeq, setRetrySeq] = useState(0);
  const boxElRef = useRef<HTMLDivElement | null>(null);
  const lastHeightRef = useRef<number>(0);
  const lockedPartsRef = useRef<Set<string> | null>(null);
  const prevKeyRef = useRef<string | null>(key);

  // Synchronous key-change transition: drop old answers immediately and, on an
  // own-account switch while a drawn box has non-zero height, hold that height
  // until the new key's first answer settles.
  if (prevKeyRef.current !== key) {
    const prevKey = prevKeyRef.current;
    prevKeyRef.current = key;
    lockedPartsRef.current = null;
    const hold =
      opts.mode === 'owner' &&
      prevKey !== null &&
      prevKey.startsWith('owner:') &&
      key !== null &&
      lastHeightRef.current > 0
        ? lastHeightRef.current
        : null;
    if (hold === null) lastHeightRef.current = 0;
    setState({
      forKey: key,
      status: key ? 'loading' : 'idle',
      answer: null,
      heldHeight: hold,
    });
  }

  const measure = useCallback((el: HTMLDivElement | null) => {
    if (!el) return;
    const h = el.getBoundingClientRect().height;
    if (h > 0) lastHeightRef.current = h;
  }, []);

  const boxRef = useCallback(
    (el: HTMLDivElement | null) => {
      boxElRef.current = el;
      measure(el);
    },
    [measure],
  );

  // Keep the drawn box's latest height in lastHeightRef across resizes and
  // late image loads.
  useLayoutEffect(() => {
    const el = boxElRef.current;
    if (!el || state.status !== 'shown') return;
    measure(el);
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      const entryHeight = entries[0]?.contentRect?.height ?? 0;
      const h = entryHeight > 0 ? entryHeight : el.getBoundingClientRect().height;
      if (h > 0) lastHeightRef.current = h;
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [measure, state.status, state.forKey, state.answer]);

  useEffect(() => {
    if (!key || !trimmedId) return;
    let cancelled = false;
    setState((s) => (s.forKey === key ? { ...s, status: s.answer ? s.status : 'loading' } : s));

    const req =
      opts.mode === 'owner'
        ? invoke<WatchAnswer>('watch_stats_own', { expectedId: trimmedId })
        : invoke<WatchAnswer>('watch_stats_public', { userId: trimmedId });

    req
      .then((raw) => {
        if (cancelled) return;
        if (!raw || raw.state !== 'shown') {
          lockedPartsRef.current = null;
          lastHeightRef.current = 0;
          setState({
            forKey: key,
            status: 'none',
            answer: raw ?? { v: 1, state: 'none' },
            heldHeight: null,
          });
          return;
        }
        const { view, nextLocked } = lockParts(raw.view, lockedPartsRef.current);
        lockedPartsRef.current = nextLocked;
        setState({
          forKey: key,
          status: 'shown',
          answer: { ...raw, view },
          heldHeight: null,
        });
      })
      .catch(() => {
        if (cancelled) return;
        lastHeightRef.current = 0;
        setState((prev) => ({
          forKey: key,
          status: prev.forKey === key && prev.answer?.state === 'shown' ? 'shown' : 'error',
          answer: prev.forKey === key ? prev.answer : null,
          heldHeight: null,
        }));
      });

    return () => {
      cancelled = true;
    };
  }, [key, trimmedId, opts.mode, retrySeq]);

  const retry = useCallback(() => {
    if (!key) return;
    setState((s) => ({ ...s, status: 'loading' }));
    setRetrySeq((n) => n + 1);
  }, [key]);

  return {
    status: state.forKey === key ? state.status : key ? 'loading' : 'idle',
    answer: state.forKey === key ? state.answer : null,
    heldHeight: state.forKey === key ? state.heldHeight : null,
    boxRef,
    retry,
  };
}
