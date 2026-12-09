import { useEffect, useState } from 'react';
import { slowModeDeadline, useChatSlowModeStore } from '../stores/chatSlowModeStore';

/** Seconds until the sender can submit to every selected Twitch room. */
export function useTwitchSlowModes(channels: readonly string[], accountId: string | null | undefined): number {
  const until = useChatSlowModeStore(({ deadlines }) => channels.reduce(
    (latest, room) => Math.max(latest, slowModeDeadline(deadlines, room, accountId)), 0,
  ));
  return useDeadlineSeconds(until);
}

export function useDeadlineSeconds(until: number): number {
  const [tick, setTick] = useState(0);
  const left = Math.max(0, Math.ceil((until - Date.now()) / 1000));
  useEffect(() => {
    if (!left) return;
    const timer = window.setTimeout(() => setTick(n => n + 1), Math.max(1, until - (left - 1) * 1000 - Date.now()));
    return () => window.clearTimeout(timer);
  }, [until, left, tick]);
  return left;
}

export function useTwitchSlowMode(channel: string | null | undefined, accountId: string | null | undefined): number {
  return useTwitchSlowModes(channel ? [channel] : [], accountId);
}
