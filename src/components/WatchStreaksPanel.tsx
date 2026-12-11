import { useCallback, useEffect, useMemo, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { Check, Loader2 } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../stores/AppStore';
import { isTwitchStream } from '../utils/streamProvider';
import { WatchStreakFlame } from './icons/WatchStreakFlame';
import { StreakMark } from './ui/StreakMark';
import { Logger } from '../utils/logger';
import type { TwitchStream } from '../types';

export interface WatchStreakSummary {
  streak_count: number;
  share_status: string;
  milestone_id?: string;
  copo_bonus?: number;
}

export interface WatchStreakRow {
  stream: TwitchStream;
  count: number;
  shareStatus: string;
  canShare: boolean;
  milestoneId: string;
  copoBonus: number;
}

export interface WatchStreaksState {
  isAuthenticated: boolean;
  rows: WatchStreakRow[];
  claimableCount: number;
  loading: boolean;
  claimingId: string | null;
  claimedIds: Record<string, boolean>;
  claimError: string | null;
  refresh: () => Promise<void>;
  claim: (channelId: string, milestoneId: string) => Promise<void>;
}

/**
 * Fetches active & claimable Twitch watch streaks across live followed and
 * favorite channels for the Notification Center's Streaks tab.
 */
export function useWatchStreaks(enabled: boolean): WatchStreaksState {
  const { isAuthenticated, followedStreams, favoriteLiveStreams, watchStreaks } = useAppStore(
    useShallow((s) => ({
      isAuthenticated: s.isAuthenticated,
      followedStreams: s.followedStreams,
      favoriteLiveStreams: s.following.favorites,
      watchStreaks: s.watchStreaks,
    })),
  );

  const [loading, setLoading] = useState(false);
  const [summaries, setSummaries] = useState<Record<string, WatchStreakSummary>>({});
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [claimedIds, setClaimedIds] = useState<Record<string, boolean>>({});
  const [claimError, setClaimError] = useState<string | null>(null);

  const liveTwitchStreams = useMemo(() => {
    const seen = new Set<string>();
    return [...followedStreams, ...favoriteLiveStreams].filter((s) => {
      if (!isTwitchStream(s) || !s.user_id || seen.has(s.user_id)) return false;
      seen.add(s.user_id);
      return true;
    });
  }, [followedStreams, favoriteLiveStreams]);
  const liveIdsKey = useMemo(
    () => liveTwitchStreams.map((s) => s.user_id).sort().join(','),
    [liveTwitchStreams],
  );

  const refresh = useCallback(async () => {
    if (!enabled || !isAuthenticated || liveTwitchStreams.length === 0) {
      setSummaries({});
      return;
    }
    setLoading(true);
    setClaimError(null);
    try {
      const result = await invoke<Record<string, WatchStreakSummary>>('get_watch_streaks_batch', {
        channelIds: liveTwitchStreams.map((s) => s.user_id),
      });
      setSummaries(result ?? {});
    } catch (err) {
      Logger.warn('[WatchStreaks] Failed to fetch watch streaks:', err);
    } finally {
      setLoading(false);
    }
  }, [enabled, isAuthenticated, liveTwitchStreams]);

  useEffect(() => {
    if (!enabled || !isAuthenticated || !liveIdsKey) return;
    let cancelled = false;
    const ids = liveIdsKey.split(',').filter(Boolean);
    void invoke<Record<string, WatchStreakSummary>>('get_watch_streaks_batch', { channelIds: ids })
      .then((result) => {
        if (!cancelled) setSummaries(result ?? {});
      })
      .catch((err) => {
        Logger.warn('[WatchStreaks] Failed to fetch watch streaks:', err);
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, isAuthenticated, liveIdsKey]);

  const rows = useMemo<WatchStreakRow[]>(() => {
    return liveTwitchStreams
      .map((stream) => {
        const summary = summaries[stream.user_id];
        const count = summary?.streak_count ?? watchStreaks[stream.user_id] ?? 0;
        if (count <= 0) return null;
        const shareStatus = claimedIds[stream.user_id] ? 'SHARED' : (summary?.share_status ?? '');
        const canShare = shareStatus === 'CAN_SHARE' && !!summary?.milestone_id;
        return {
          stream,
          count,
          shareStatus,
          canShare,
          milestoneId: summary?.milestone_id ?? '',
          copoBonus: summary?.copo_bonus ?? 0,
        };
      })
      .filter((r): r is WatchStreakRow => r !== null)
      .sort((a, b) => {
        if (a.canShare !== b.canShare) return a.canShare ? -1 : 1;
        return b.count - a.count;
      });
  }, [liveTwitchStreams, summaries, watchStreaks, claimedIds]);

  const claimableCount = useMemo(() => rows.filter((r) => r.canShare).length, [rows]);

  const claim = useCallback(async (channelId: string, milestoneId: string) => {
    if (!milestoneId || claimingId) return;
    setClaimingId(channelId);
    setClaimError(null);
    try {
      const ok = await invoke<boolean>('share_watch_streak', {
        channelId,
        milestoneId,
        message: null,
      });
      if (ok) {
        setClaimedIds((prev) => ({ ...prev, [channelId]: true }));
        setSummaries((prev) => {
          const cur = prev[channelId];
          if (!cur) return prev;
          return { ...prev, [channelId]: { ...cur, share_status: 'SHARED' } };
        });
      } else {
        setClaimError('Twitch did not accept that streak share right now.');
        void refresh();
      }
    } catch (err) {
      Logger.warn('[WatchStreaks] Failed to share watch streak:', err);
      setClaimError(typeof err === 'string' ? err : 'Could not claim watch streak.');
      void refresh();
    } finally {
      setClaimingId(null);
    }
  }, [claimingId, refresh]);

  return {
    isAuthenticated,
    rows,
    claimableCount,
    loading,
    claimingId,
    claimedIds,
    claimError,
    refresh,
    claim,
  };
}

/**
 * Notification Center body for the Streaks tab.
 * Styled to match `.sn-notif-row` and `.sn-notif-empty-ring` in DynamicIsland.
 */
export function WatchStreaksList({
  state,
  onSelectStream,
}: {
  state: WatchStreaksState;
  onSelectStream: (stream: TwitchStream) => void;
}) {
  const { rows, loading, claimingId, claimedIds, claimError, claim } = state;

  if (rows.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-14 px-6 text-center">
        <span className="sn-notif-empty-ring">
          <WatchStreakFlame size={20} className="text-textSecondary" />
        </span>
        <div className="space-y-1">
          <span className="block text-[13px] font-medium text-textSecondary">
            {loading ? 'Checking live followed and favorite channels...' : 'No active streaks right now'}
          </span>
          <span className="block text-[11.5px] text-white/40 max-w-[260px]">
            Active streaks for live followed and favorite channels appear here so you can claim them in one click.
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="pb-4">
      {claimError && (
        <div className="mx-3.5 mt-2 mb-1 rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-1.5 text-[11.5px] text-red-300">
          {claimError}
        </div>
      )}
      {rows.map((row) => {
        const isClaiming = claimingId === row.stream.user_id;
        const wasClaimed = claimedIds[row.stream.user_id] || row.shareStatus === 'SHARED';
        const displayName = row.stream.user_name || row.stream.user_login;
        return (
          <div
            key={row.stream.user_id}
            role="button"
            tabIndex={0}
            onClick={(e) => {
              e.stopPropagation();
              onSelectStream(row.stream);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                e.stopPropagation();
                onSelectStream(row.stream);
              }
            }}
            className={`sn-notif-row group cursor-pointer [&>*]:!opacity-100 ${row.canShare ? 'sn-notif-row--unread' : ''}`}
          >
            <div className="relative flex-shrink-0">
              {row.stream.profile_image_url ? (
                <img
                  src={row.stream.profile_image_url}
                  alt=""
                  className="w-9 h-9 rounded-full object-cover border border-white/10"
                />
              ) : (
                <div className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center text-xs font-bold text-white/75">
                  {displayName.slice(0, 1).toUpperCase()}
                </div>
              )}
            </div>

            <div className="flex-1 min-w-0">
              <div className="truncate text-[13.5px] font-semibold text-white group-hover:text-accent transition-colors">
                {displayName}
              </div>
              <div className="flex items-center text-[12px] text-white/75">
                <StreakMark count={row.count} size={12} ground="dark" className="!text-[12px] !gap-1" />
                <span className="truncate" aria-hidden>-stream watch streak</span>
              </div>
            </div>

            <div className="flex-shrink-0" onClick={(e) => e.stopPropagation()}>
              {row.canShare ? (
                <button
                  type="button"
                  disabled={isClaiming}
                  data-keeps-player-fullscreen
                  onClick={() => void claim(row.stream.user_id, row.milestoneId)}
                  className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 border border-amber-400/40 px-2.5 py-1 text-[11.5px] font-semibold text-amber-200 hover:bg-amber-500/30 hover:border-amber-300/60 disabled:opacity-50 transition-colors"
                >
                  {isClaiming ? (
                    <Loader2 size={12} className="animate-spin" />
                  ) : row.copoBonus > 0 ? (
                    `Claim +${row.copoBonus}`
                  ) : (
                    'Claim'
                  )}
                </button>
              ) : wasClaimed ? (
                <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-2 py-1 text-[11px] font-semibold text-[#6EE7B7]">
                  <Check size={11} />
                  Shared
                </span>
              ) : (
                <span className="inline-flex items-center rounded-md bg-white/10 px-2 py-1 text-[11px] font-semibold text-white/85">
                  Active
                </span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
