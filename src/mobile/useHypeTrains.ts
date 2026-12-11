// Hype-train badges for whatever stream list a screen is showing.
// Desktop's Home.tsx hands the Rust-owned Home snapshot the extra on-screen ids
// via `set_home_extra_channels`; the phone has no single list owner, so this hook
// is that owner per screen. Statuses arrive as `home-snapshot` events the store
// applies to `activeHypeTrainChannels`; Shared Viewership reads the same ids.
import { useEffect, useRef } from 'react';
import { invoke } from '@tauri-apps/api/core';
import type { TwitchStream } from '../types';
import { isTwitchStream } from '../utils/streamProvider';

// Matches desktop. The delay is not politeness, it is to keep this off the wire
// while HLS segments are in flight.
const DEBOUNCE_MS = 2000;

export function useHypeTrains(streams: TwitchStream[]): void {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Key on the SET of ids, not the array. A list re-fetched with the same
  // channels (pull-to-refresh, a viewer-count tick) produces a new array every
  // time, and depending on that would re-request on every render.
  const key = Array.from(new Set(streams.filter(isTwitchStream).map((s) => s.user_id).filter(Boolean)))
    .sort()
    .join(',');

  useEffect(() => {
    if (!key) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      void invoke('set_home_extra_channels', { channelIds: key.split(',') }).catch(() => {});
    }, DEBOUNCE_MS);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [key]);
}
