// The Drops page's answer to a Twitch outage: an overview Rust marks `partial`
// is never kept, and the page reads again on its own (30 s, 60 s, 2 min, then
// every 5 min) while it stays open, saying so in place.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { DropsOverview, PartialCause } from '../../types';
import { t as translate, type TranslateFn } from '../../i18n';

export const RETRY_DELAYS_S: readonly number[] = [30, 60, 120];
export const RETRY_REPEAT_S = 300;

export function retryDelaySeconds(attempt: number): number {
  return RETRY_DELAYS_S[attempt] ?? RETRY_REPEAT_S;
}

export function partialNotice(cause: PartialCause, secondsLeft: number, t: TranslateFn = translate): string {
  if (cause === 'inventory') {
    return secondsLeft > 0
      ? t('partial-retry-inventory-in', { seconds: secondsLeft })
      : t('partial-retry-inventory-now');
  }
  return secondsLeft > 0
    ? t('partial-retry-campaigns-in', { seconds: secondsLeft })
    : t('partial-retry-campaigns-now');
}

interface Pending {
  cause: PartialCause;
  retryAt: number;
}

export interface PartialRetry {
  notice: { cause: PartialCause; secondsLeft: number } | null;
  /** The one guard in front of every cache writer: true when `overview` is whole
   *  and may be kept; a partial one schedules the next read and is not kept. */
  accept: (overview: DropsOverview) => boolean;
  retryNow: () => void;
}

export function usePartialRetry(reload: () => void, accountKey: string | null): PartialRetry {
  const [pending, setPending] = useState<Pending | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const attempt = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reloadRef = useRef(reload);
  useEffect(() => {
    reloadRef.current = reload;
  }, [reload]);

  const cancelTimer = useCallback(() => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
  }, []);

  const accept = useCallback(
    (overview: DropsOverview) => {
      const cause = overview.partial;
      if (!cause) {
        cancelTimer();
        attempt.current = 0;
        setPending(null);
        return true;
      }
      if (timer.current !== null) {
        setPending((p) => (p ? { ...p, cause } : p));
        return false;
      }
      const delay = retryDelaySeconds(attempt.current);
      attempt.current += 1;
      const at = Date.now();
      setNow(at);
      setPending({ cause, retryAt: at + delay * 1000 });
      timer.current = setTimeout(() => {
        timer.current = null;
        reloadRef.current();
      }, delay * 1000);
      return false;
    },
    [cancelTimer],
  );

  const retryNow = useCallback(() => {
    cancelTimer();
    reloadRef.current();
  }, [cancelTimer]);

  useEffect(
    () => () => {
      cancelTimer();
      attempt.current = 0;
      setPending(null);
    },
    [accountKey, cancelTimer],
  );

  const counting = pending !== null;
  useEffect(() => {
    if (!counting) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [counting]);

  const notice = pending
    ? { cause: pending.cause, secondsLeft: Math.max(0, Math.ceil((pending.retryAt - now) / 1000)) }
    : null;
  return { notice, accept, retryNow };
}
