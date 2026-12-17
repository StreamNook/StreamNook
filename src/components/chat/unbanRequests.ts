// Unban requests a channel's moderators can answer, live from Rust
// (`get_unban_requests`, pushed as `unban-requests`). Shared by the desktop
// Tools menu's Unban requests page and the phones' Moderation sheet.

import { useCallback, useEffect, useMemo, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { t as translate } from '../../i18n';
import { Logger } from '../../utils/logger';

export interface UnbanRequest {
  id: string;
  /** Lowercase broadcaster login. */
  channel: string;
  broadcaster_id: string;
  user_id: string;
  user_login: string;
  user_name: string;
  /** What the chatter wrote. */
  text: string;
  created_at_ms: number;
  /** How long ago, in Rust's words: "4 minutes ago". */
  age: string;
}

/** Who settled a request that left the list, as Rust heard it. */
export interface UnbanSettled {
  request_id: string;
  user_id: string;
  /** The moderator who settled it; null when nothing says who. */
  by_id: string | null;
  by_name: string | null;
  /** "approved", "denied" or "unbanned". */
  action: string;
}

interface UnbanPush {
  channel: string;
  requests: UnbanRequest[];
  /** Requests that just left the list and who settled them (empty on a plain refresh). */
  settled?: UnbanSettled[];
}

/** Twitch's limit on the reply the chatter sees. */
export const UNBAN_REPLY_MAX = 500;

/** How often an open pane asks again, so ages stay current. */
const REFRESH_MS = 60_000;

/** One channel's rows out of whatever the hook last heard. */
export function rowsFor(rows: UnbanRequest[], channel: string): UnbanRequest[] {
  const key = channel.toLowerCase();
  return rows.filter((r) => r.channel === key);
}

/** The Tools button's tooltip words: "1 unban request", "2 unban requests". */
export function countLabel(count: number): string {
  return `${count} ${count === 1 ? 'unban request' : 'unban requests'}`;
}

/** The channel's pending unban requests, live, and the way to answer one. */
export function useUnbanRequests(channelId: string, channel: string, enabled = true) {
  const key = channel.toLowerCase();
  const [heard, setHeard] = useState<UnbanRequest[]>([]);
  /** request id -> who settled it, for rows that settle in place. */
  const [settled, setSettled] = useState<Record<string, UnbanSettled>>({});
  /** The channel whose first read answered (either way), for a surface that lays out below the list. */
  const [loadedKey, setLoadedKey] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled || !key) return;
    let alive = true;
    const load = () => {
      invoke<UnbanRequest[]>('get_unban_requests', { channelId, channel: key })
        .then((rows) => {
          if (alive) setHeard(rows);
        })
        .catch((err) => Logger.debug('[Unban requests] read failed:', err))
        .finally(() => {
          if (alive) setLoadedKey(key);
        });
    };
    load();
    const off = listen<UnbanPush>('unban-requests', (e) => {
      if (!alive || e.payload.channel !== key) return;
      setHeard(e.payload.requests);
      const news = e.payload.settled ?? [];
      if (news.length > 0) {
        setSettled((cur) => {
          const next = { ...cur };
          for (const s of news) next[s.request_id] = s;
          return next;
        });
      }
    });
    const timer = window.setInterval(load, REFRESH_MS);
    return () => {
      alive = false;
      window.clearInterval(timer);
      void off.then((f) => f());
    };
  }, [channelId, key, enabled]);

  const rows = useMemo(() => (enabled ? rowsFor(heard, key) : []), [enabled, heard, key]);

  const resolve = useCallback(
    async (requestId: string, approve: boolean, reply: string): Promise<string | null> => {
      try {
        await invoke('resolve_unban_request', {
          channelId,
          requestId,
          approve,
          text: reply.trim() ? reply : null,
        });
        return null;
      } catch (err) {
        return typeof err === 'string' ? err : translate('unban-requests-failed');
      }
    },
    [channelId],
  );

  return { rows, resolve, settled, loaded: enabled && loadedKey === key };
}
