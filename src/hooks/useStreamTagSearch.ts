// Asks Rust (search_stream_tags) for tag names that match typed text (SN-298).
// Rust cleans and dedupes Twitch's names and decides the typed offer; this hook
// only debounces, keeps the newest answer drawn between keystrokes, and asks
// once more (once per text) when Rust says the read failed.
import { useEffect, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { Logger } from '../utils/logger';
import { acceptAnswer, NO_RETRY, retryStep, type RetryState, type TagSuggestions, type TagView } from '../utils/tagFilter';
import { streamTagView, type StreamTagAnswer } from '../utils/streamTags';

export interface StreamTagSearchAsk {
  /** The text in the box, exactly as typed. */
  query: string;
  /** How many labels to draw (Rust clamps to 1..20). */
  limit: number;
  /** Off while nothing shows the answer (a closed box, another search mode). */
  enabled: boolean;
  /** Quiet time before an ask: 250 ms desktop, 350 ms phone Browse and the palette. */
  debounceMs: number;
}

export function useStreamTagSearch(ask: StreamTagSearchAsk): TagView | null {
  const { query, limit, enabled, debounceMs } = ask;
  const [answer, setAnswer] = useState<StreamTagAnswer | null>(null);
  const [retries, setRetries] = useState(0);
  const latest = useRef(0);
  const retry = useRef<RetryState>(NO_RETRY);
  // Set just before a retry re-runs the effect: that ask goes out at once.
  const retryNow = useRef(false);

  useEffect(() => {
    if (!enabled || !query.trim()) return;
    let live = true;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    const reqId = ++latest.current;
    const key = query.trim();
    const delay = retryNow.current ? 0 : debounceMs;
    retryNow.current = false;
    const debounce = setTimeout(() => {
      invoke<TagSuggestions>('search_stream_tags', { query, limit })
        .then((got) => {
          if (!live || !acceptAnswer(reqId, latest.current)) return;
          const step = retryStep(retry.current, key, got);
          retry.current = step.state;
          const failed = got.retry_after_ms != null;
          setAnswer({
            labels: got.labels,
            offer_typed: got.offer_typed,
            query,
            retrying: failed && step.delay !== null,
            failed: failed && step.delay === null,
          });
          if (step.delay !== null) {
            retryTimer = setTimeout(() => {
              retryNow.current = true;
              setRetries((n) => n + 1);
            }, step.delay);
          }
        })
        .catch((err: unknown) => {
          if (!live || !acceptAnswer(reqId, latest.current)) return;
          Logger.warn('[TagSearch] search_stream_tags failed:', err);
          setAnswer({ labels: [], offer_typed: null, query, retrying: false, failed: true });
        });
    }, delay);
    return () => {
      live = false;
      clearTimeout(debounce);
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, [enabled, query, limit, debounceMs, retries]);

  return enabled ? streamTagView(answer, query) : null;
}
