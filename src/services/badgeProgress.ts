// Progress toward the StreamNook badges earned by watching (SN-756). Rust reads
// and shapes it (`sn_badge_progress`: unearned only, reachable first, the words
// made there so every surface says the same); this keeps the latest answer for
// the signed-in account and reads it again when the window comes back.
import { useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { useAppStore } from '../stores/AppStore';
import { Logger } from '../utils/logger';

export interface BadgeProgress {
  kind?: 'watch' | 'tenure';
  badge: string;
  name: string;
  description: string | null;
  /** The badge's art URL, for lists of badges not owned yet. */
  art: string | null;
  minutes: number;
  goal: number;
  /** 0..1, for the bar. */
  fraction: number;
  /** False: more watching is needed than the window has left. Drawn dimmed, no bar, last. */
  reachable: boolean;
  /** "3 h 12 m of 5 h" or "4 of 6 months". */
  label: string;
  /** "20 days left", "2 more months to unlock", or why an unreachable badge cannot be had. */
  detail: string;
  ends_at: string | null;
}

/** The signed-in account's progress, by badge slug. Empty until Rust answers,
 *  when signed out, and when the server cannot be reached. */
export function useBadgeProgress(): ReadonlyMap<string, BadgeProgress> {
  const userId = useAppStore((s) => (s.isAuthenticated ? (s.currentUser?.user_id ?? null) : null));
  // Kept with the account it was read for, so another account never sees it.
  const [read, setRead] = useState<{ userId: string; byBadge: ReadonlyMap<string, BadgeProgress> } | null>(null);
  useEffect(() => {
    if (!userId) return;
    let live = true;
    const ask = (fresh: boolean) => {
      invoke<BadgeProgress[]>('sn_badge_progress', { fresh })
        .then((rows) => {
          if (live) setRead({ userId, byBadge: new Map(rows.map((r) => [r.badge, r])) });
        })
        .catch((e) => Logger.debug('[BadgeProgress] read failed:', e));
    };
    ask(false);
    const onFocus = () => ask(false);
    window.addEventListener('focus', onFocus);
    return () => {
      live = false;
      window.removeEventListener('focus', onFocus);
    };
  }, [userId]);
  return read && read.userId === userId ? read.byBadge : EMPTY;
}

const EMPTY: ReadonlyMap<string, BadgeProgress> = new Map();
