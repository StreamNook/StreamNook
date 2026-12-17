import { useEffect, useMemo, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { twitchRoomLogin } from '../utils/providerKey';
import { formatCountdown } from '../utils/rewardStatus';
import { setTimeoutUntil } from '../utils/timerUntil';
import { useT } from '../i18n';

interface Restriction {
  expires_at_ms: number | null;
  duration_unknown?: boolean;
  reason?: string | null;
  timed_out_by?: string | null;
}

export interface RestrictionNotice {
  message: string;
  reason?: string;
  timedOutBy?: string;
}

/** The moderation state belongs to the account sending the message in each room. */
export function useChatRestrictions(channels: readonly string[], accountId: string | null | undefined): ReadonlyMap<string, RestrictionNotice> {
  const t = useT();
  const rooms = [...new Set(channels.map(twitchRoomLogin).filter(Boolean))].sort().join(',');
  const [snapshot, setSnapshot] = useState<{ account: string; entries: Map<string, Restriction> } | null>(null);
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    if (!rooms || !accountId) return;
    const watched = rooms.split(',');
    const versions = new Map<string, number>();
    const restricted = new Map<string, Restriction>();
    let retryTimer: number | undefined;
    let closed = false;
    const refresh = async (channel: string, recheck: boolean) => {
      const version = (versions.get(channel) ?? 0) + 1;
      versions.set(channel, version);
      try {
        const value = await invoke<Restriction | null>('get_chat_restriction', { channel, accountId, recheck });
        if (closed || version !== versions.get(channel)) return;
        setNow(Date.now());
        if (value) restricted.set(channel, value);
        else restricted.delete(channel);
        if (restricted.size && retryTimer === undefined) {
          retryTimer = window.setInterval(() => {
            // A moderator can lift a restriction while this window has missed live events.
            for (const [room, lock] of restricted) {
              if (lock.expires_at_ms !== null && lock.expires_at_ms <= Date.now()) restricted.delete(room);
              else if (!document.hidden) void refresh(room, true);
            }
            if (!restricted.size) {
              window.clearInterval(retryTimer);
              retryTimer = undefined;
            }
          }, 30_000);
        } else if (!restricted.size && retryTimer !== undefined) {
          window.clearInterval(retryTimer);
          retryTimer = undefined;
        }
        setSnapshot((prior) => {
          const sameAccount = prior?.account === accountId;
          const previous = sameAccount ? prior.entries.get(channel) : undefined;
          if (sameAccount && value?.expires_at_ms === previous?.expires_at_ms
              && value?.duration_unknown === previous?.duration_unknown && value?.reason === previous?.reason
              && value?.timed_out_by === previous?.timed_out_by) return prior;
          const entries = new Map(sameAccount ? prior.entries : []);
          if (value) entries.set(channel, value);
          else entries.delete(channel);
          return { account: accountId, entries };
        });
      } catch {
        // Keep the last known deadline if a waking webview cannot read native state yet.
      }
    };
    const refreshAll = () => {
      if (!closed) for (const channel of watched) void refresh(channel, true);
    };
    const onVisible = () => { if (!document.hidden) refreshAll(); };
    document.addEventListener('visibilitychange', onVisible);
    const subscription = listen<{ channel: string; account_id: string }>('chat-restriction-changed', ({ payload }) => {
      if (payload.account_id === accountId && watched.includes(payload.channel)) void refresh(payload.channel, false);
    });
    // Register before reading so an incoming timeout or early lift cannot slip between the two.
    void subscription.then(refreshAll, refreshAll);
    return () => {
      closed = true;
      window.clearInterval(retryTimer);
      document.removeEventListener('visibilitychange', onVisible);
      void subscription.then((unlisten) => unlisten(), () => {});
    };
  }, [rooms, accountId]);

  const { messages, nextTick } = useMemo(() => {
    const messages = new Map<string, RestrictionNotice>();
    let nextTick = Infinity;
    if (!snapshot || snapshot.account !== accountId) return { messages, nextTick };
    for (const channel of rooms.split(',')) {
      const restriction = snapshot.entries.get(channel);
      if (!restriction) continue;
      const reason = restriction.reason?.trim() || undefined;
      const timedOutBy = restriction.timed_out_by?.trim() || undefined;
      if (restriction.duration_unknown) {
        messages.set(channel, { message: t('use-chat-restriction-timed-out'), reason, timedOutBy });
      } else if (restriction.expires_at_ms === null) {
        messages.set(channel, { message: t('use-chat-restriction-banned') });
      } else {
        const remaining = restriction.expires_at_ms - now;
        if (remaining <= 0) continue;
        messages.set(channel, {
          message: t('use-chat-restriction-countdown', { time: formatCountdown(remaining) }),
          reason,
          timedOutBy,
        });
        nextTick = Math.min(nextTick, now + (remaining % 1000 || 1000));
      }
    }
    return { messages, nextTick };
  }, [rooms, accountId, snapshot, now, t]);
  useEffect(() => {
    if (!Number.isFinite(nextTick)) return;
    return setTimeoutUntil(nextTick, setNow, Date.now);
  }, [nextTick]);
  return messages;
}

export function useChatRestriction(channel: string | null | undefined, accountId: string | null | undefined): RestrictionNotice | null {
  const messages = useChatRestrictions(channel ? [channel] : [], accountId);
  return channel ? messages.get(twitchRoomLogin(channel)) ?? null : null;
}
