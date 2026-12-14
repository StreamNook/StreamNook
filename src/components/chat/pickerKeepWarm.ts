import { useEffect } from 'react';

/** How long a closed picker stays built, so reopening it is instant. */
export const PICKER_KEEP_WARM_MS = 120_000;

/**
 * Calls `release` once the picker has stayed closed for `ms`. Opening it again
 * before then cancels the release, so the built grid and its decoded emotes
 * are reused.
 */
export function usePickerKeepWarm(closed: boolean, release: () => void, ms: number = PICKER_KEEP_WARM_MS): void {
  useEffect(() => {
    if (!closed) return;
    const timer = window.setTimeout(release, ms);
    return () => window.clearTimeout(timer);
  }, [closed, release, ms]);
}
