import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { invoke } from '@tauri-apps/api/core';
import { Check, Loader2, RefreshCw } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../../stores/AppStore';
import { isTwitchStream } from '../../utils/streamProvider';
import { WatchStreakFlame } from '../icons/WatchStreakFlame';
import { Tooltip } from '../ui/Tooltip';
import { Logger } from '../../utils/logger';

export interface WatchStreakSummary {
  streak_count: number;
  share_status: string;
  milestone_id?: string;
  copo_bonus?: number;
}

/**
 * Top-bar Watch Streaks button & popover (SN-769).
 *
 * Shows live followed Twitch channels where you have an active watch streak,
 * highlights channels with a claimable (`CAN_SHARE`) milestone, and lets you
 * claim/share watch streaks in one click without leaving StreamNook.
 */
export function WatchStreaksButton() {
  const { isAuthenticated, followedStreams, watchStreaks } = useAppStore(
    useShallow((s) => ({
      isAuthenticated: s.isAuthenticated,
      followedStreams: s.followedStreams,
      watchStreaks: s.watchStreaks,
    })),
  );
  const startStream = useAppStore((s) => s.startStream);

  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [summaries, setSummaries] = useState<Record<string, WatchStreakSummary>>({});
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [claimedIds, setClaimedIds] = useState<Record<string, boolean>>({});
  const [claimError, setClaimError] = useState<string | null>(null);
  const [pos, setPos] = useState<{ top: number; left: number }>({ top: 44, left: 16 });
  const btnRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const liveTwitchStreams = useMemo(
    () => followedStreams.filter((s) => isTwitchStream(s) && !!s.user_id),
    [followedStreams],
  );
  const liveIdsKey = useMemo(
    () => liveTwitchStreams.map((s) => s.user_id).sort().join(','),
    [liveTwitchStreams],
  );

  const refreshStreaks = useCallback(async () => {
    if (!isAuthenticated || liveTwitchStreams.length === 0) {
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
      Logger.warn('[WatchStreaksButton] Failed to fetch watch streaks:', err);
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, liveTwitchStreams]);

  // Refresh whenever the set of live followed channels changes (for the claimable badge)
  // and whenever the user opens the popover.
  useEffect(() => {
    if (!isAuthenticated || !liveIdsKey) return;
    let cancelled = false;
    const ids = liveIdsKey.split(',').filter(Boolean);
    void invoke<Record<string, WatchStreakSummary>>('get_watch_streaks_batch', { channelIds: ids })
      .then((result) => {
        if (!cancelled) setSummaries(result ?? {});
      })
      .catch((err) => {
        Logger.warn('[WatchStreaksButton] Failed to fetch watch streaks:', err);
      });
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, liveIdsKey]);

  const toggleOpen = () => {
    setOpen((prev) => {
      const next = !prev;
      if (next) {
        const rect = btnRef.current?.getBoundingClientRect();
        if (rect) {
          const panelWidth = 304;
          const maxLeft = Math.max(12, window.innerWidth - panelWidth - 12);
          setPos({
            top: Math.round(rect.bottom + 8),
            left: Math.min(Math.max(12, Math.round(rect.left - 80)), maxLeft),
          });
        }
        void refreshStreaks();
      }
      return next;
    });
  };

  // Close on outside click or Escape.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (btnRef.current?.contains(target) || panelRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const rows = useMemo(() => {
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
      .filter((r): r is NonNullable<typeof r> => r !== null)
      .sort((a, b) => {
        if (a.canShare !== b.canShare) return a.canShare ? -1 : 1;
        return b.count - a.count;
      });
  }, [liveTwitchStreams, summaries, watchStreaks, claimedIds]);

  const claimableCount = useMemo(() => rows.filter((r) => r.canShare).length, [rows]);

  const handleClaim = async (channelId: string, milestoneId: string) => {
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
      }
    } catch (err) {
      Logger.warn('[WatchStreaksButton] Failed to share watch streak:', err);
      setClaimError(typeof err === 'string' ? err : 'Could not claim watch streak.');
    } finally {
      setClaimingId(null);
    }
  };

  if (!isAuthenticated) return null;

  const tooltip =
    claimableCount > 0
      ? `Watch Streaks — ${claimableCount} ready to claim`
      : rows.length > 0
        ? `Watch Streaks (${rows.length} active)`
        : 'Watch Streaks';

  return (
    <>
      <Tooltip content={tooltip} delay={200} disabled={open}>
        <button
          ref={btnRef}
          type="button"
          onClick={toggleOpen}
          aria-expanded={open}
          aria-label="Watch Streaks"
          className={`titlebar-icon-btn relative ${open ? '!text-highlight-orange !bg-highlight-orange/15' : ''}`}
        >
          <WatchStreakFlame
            size={17}
            className={claimableCount > 0 ? 'text-highlight-orange' : undefined}
          />
          {claimableCount > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-3.5 min-w-[14px] items-center justify-center rounded-full bg-amber-500 px-1 text-[9px] font-bold leading-none text-zinc-950">
              {claimableCount}
            </span>
          )}
        </button>
      </Tooltip>

      {createPortal(
        <AnimatePresence>
          {open && (
            <motion.div
              ref={panelRef}
              key="watch-streaks-popover"
              className="glass-flyout w-[304px] !p-3"
              style={{
                position: 'fixed',
                top: pos.top,
                left: pos.left,
                zIndex: 'var(--sn-z-titlebar-menu)',
                transformOrigin: 'top left',
              }}
              initial={{ opacity: 0, scale: 0.96, y: -5 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: -4, transition: { duration: 0.12, ease: 'easeIn' } }}
              transition={{ type: 'spring', stiffness: 360, damping: 32, mass: 0.9, opacity: { duration: 0.15, ease: 'easeOut' } }}
            >
              <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-borderSubtle">
                <div className="flex items-center gap-1.5 min-w-0">
                  <WatchStreakFlame size={15} className="text-highlight-orange shrink-0" />
                  <span className="text-xs font-semibold text-textPrimary">Watch Streaks</span>
                  {claimableCount > 0 && (
                    <span className="rounded-full bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                      {claimableCount} ready
                    </span>
                  )}
                </div>
                <Tooltip content="Refresh watch streaks" side="top">
                  <button
                    type="button"
                    onClick={() => void refreshStreaks()}
                    disabled={loading}
                    aria-label="Refresh watch streaks"
                    className="p-1 rounded-md text-textMuted hover:bg-glass hover:text-textPrimary disabled:opacity-40 transition-colors"
                  >
                    <RefreshCw size={12} className={loading ? 'animate-spin' : ''} />
                  </button>
                </Tooltip>
              </div>

              {claimError && (
                <div className="mb-2 rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-1.5 text-[11px] text-red-300">
                  {claimError}
                </div>
              )}

              {rows.length === 0 ? (
                <div className="py-5 text-center space-y-1">
                  <p className="text-xs font-medium text-textSecondary">
                    {loading ? 'Checking live followed channels...' : 'No active streaks right now'}
                  </p>
                  <p className="text-[11px] text-textMuted">
                    Active streaks for live followed channels appear here so you can claim them in one click.
                  </p>
                </div>
              ) : (
                <ul className="max-h-[300px] overflow-y-auto space-y-1.5 pr-0.5">
                  {rows.map((row) => {
                    const isClaiming = claimingId === row.stream.user_id;
                    const wasClaimed = claimedIds[row.stream.user_id] || row.shareStatus === 'SHARED';
                    return (
                      <li
                        key={row.stream.user_id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-borderSubtle bg-glass/40 px-2.5 py-2"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setOpen(false);
                            void startStream(row.stream.user_login, row.stream);
                          }}
                          className="flex items-center gap-2 min-w-0 flex-1 text-left group"
                        >
                          {row.stream.profile_image_url ? (
                            <img
                              src={row.stream.profile_image_url}
                              alt=""
                              className="w-7 h-7 rounded-full object-cover shrink-0 border border-borderSubtle"
                            />
                          ) : (
                            <div className="w-7 h-7 rounded-full bg-glass shrink-0 flex items-center justify-center text-[11px] font-bold text-textSecondary">
                              {(row.stream.user_name || row.stream.user_login).slice(0, 1).toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-xs font-semibold text-textPrimary group-hover:text-accent transition-colors">
                              {row.stream.user_name || row.stream.user_login}
                            </div>
                            <div className="flex items-center gap-1 text-[11px] text-textMuted">
                              <WatchStreakFlame size={11} className="text-highlight-orange" />
                              <span className="tabular-nums font-medium text-textSecondary">{row.count} stream streak</span>
                            </div>
                          </div>
                        </button>

                        {row.canShare ? (
                          <button
                            type="button"
                            disabled={isClaiming}
                            onClick={() => void handleClaim(row.stream.user_id, row.milestoneId)}
                            className="shrink-0 inline-flex items-center gap-1 rounded-md bg-amber-500 px-2 py-1 text-[11px] font-semibold text-zinc-950 hover:bg-amber-400 disabled:opacity-50 transition-colors"
                          >
                            {isClaiming ? (
                              <Loader2 size={11} className="animate-spin" />
                            ) : row.copoBonus > 0 ? (
                              `Claim +${row.copoBonus}`
                            ) : (
                              'Claim'
                            )}
                          </button>
                        ) : wasClaimed ? (
                          <span className="shrink-0 inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-2 py-1 text-[10px] font-semibold text-emerald-300">
                            <Check size={11} />
                            Shared
                          </span>
                        ) : (
                          <span className="shrink-0 text-[10px] font-medium text-textMuted px-1">
                            Active
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </>
  );
}
