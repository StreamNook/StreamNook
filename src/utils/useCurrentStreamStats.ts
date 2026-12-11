// Keeps the watched stream's viewer count fresh: `currentStream` is written
// once when playback starts, and the channel-update listener carries no viewer
// count. Polls on `useVisibleInterval`, which skips ticks while the window is
// hidden and fires at once when it returns.
import { invoke } from '@tauri-apps/api/core';
import { useAppStore } from '../stores/AppStore';
import { useVisibleInterval } from './useVisibleInterval';
import type { TwitchStream } from '../types';
import { isTwitchStream } from './streamProvider';

// Matches the MultiChat viewer counter's cadence. Viewer counts move slowly
// enough that a faster poll buys nothing, and this is one Helix call per
// stream per interval.
const STATS_POLL_MS = 45_000;

export function useCurrentStreamStats(): void {
  const login = useAppStore((s) => s.currentStream?.user_login);
  const mediaType = useAppStore((s) => s.currentMediaType);
  // check_stream_online is Twitch: asked with a Kick slug it answers for the
  // Twitch channel of the same name and paints ITS viewer count on the stream.
  const isTwitch = useAppStore((s) => isTwitchStream(s.currentStream));

  useVisibleInterval(async () => {
    // Live streams only. A clip or VOD has no live viewer count, and its
    // `view_count` is a total that does not move while you watch it.
    if (!login || !isTwitch || mediaType !== 'live') return;
    try {
      const fresh = await invoke<TwitchStream | null>('check_stream_online', {
        userLogin: login,
      });
      if (!fresh) return;

      const current = useAppStore.getState().currentStream;
      // Re-read rather than closing over it: the user may have switched
      // channels while this request was in flight, and writing then would
      // stamp one channel's viewer count onto another.
      if (!current || current.user_login !== login) return;
      if (current.viewer_count === fresh.viewer_count) return;

      // Merged, not replaced. `check_stream_online` returns the Helix streams
      // shape, which carries no avatar and no broadcaster type, so assigning it
      // wholesale would blank fields the UI is already showing.
      useAppStore.getState().setCurrentStream({
        ...current,
        viewer_count: fresh.viewer_count,
      });
    } catch {
      // Offline or a transient failure; the next tick retries.
    }
  }, STATS_POLL_MS);
}
