// The notification centre's own history (go-lives, drops, rewards, gifts,
// badges, update notices) as Rust keeps it (`services/island_history.rs`: the
// order, the 200-entry and one-month limits, the file). The island sends what
// happened and draws the list each answer hands back; nothing here decides what
// is kept.
//
// Why TS: only the hand-off. An edit's answer is applied only when it is the
// newest the island has seen, because two answers can arrive out of order.
import { useCallback, useEffect, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { Logger } from '../../utils/logger';
import type { DynamicIslandNotification } from '../../types';

/** The page's old 20-entry list, handed to Rust once and then removed. */
const LEGACY_CACHE_KEY = 'streamnook_notifications';

interface HistoryView {
  rev: number;
  entries: DynamicIslandNotification[];
}

export type IslandHistoryEdit =
  | { op: 'push'; entry: DynamicIslandNotification }
  | { op: 'patch'; id: string; patch: Partial<Omit<DynamicIslandNotification, 'data'>> & { data?: Record<string, unknown> } }
  | { op: 'remove'; id: string }
  | { op: 'clear' }
  | { op: 'read_all' }
  | { op: 'import'; entries: unknown[] };

export interface IslandHistory {
  notifications: DynamicIslandNotification[];
  edit: (edit: IslandHistoryEdit) => void;
}

function takeLegacyCache(): unknown[] | null {
  try {
    const raw = localStorage.getItem(LEGACY_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { notifications?: unknown };
    return Array.isArray(parsed?.notifications) ? parsed.notifications : [];
  } catch {
    return [];
  }
}

export function useIslandHistory(): IslandHistory {
  const [notifications, setNotifications] = useState<DynamicIslandNotification[]>([]);
  const rev = useRef(0);

  const accept = useCallback((view: HistoryView) => {
    if (view.rev < rev.current) return;
    rev.current = view.rev;
    setNotifications(view.entries);
  }, []);

  useEffect(() => {
    let alive = true;
    const legacy = takeLegacyCache();
    const first =
      legacy === null
        ? invoke<HistoryView>('get_island_history')
        : invoke<HistoryView>('edit_island_history', { edit: { op: 'import', entries: legacy } }).then((view) => {
            // Rust has it now; the old copy would only be imported again.
            try {
              localStorage.removeItem(LEGACY_CACHE_KEY);
            } catch {
              /* storage unavailable: the import skips known ids anyway */
            }
            return view;
          });
    first
      .then((view) => {
        if (alive) accept(view);
      })
      .catch((e) => Logger.debug('[IslandHistory] load failed:', e));
    return () => {
      alive = false;
    };
  }, [accept]);

  const edit = useCallback(
    (change: IslandHistoryEdit) => {
      invoke<HistoryView>('edit_island_history', { edit: change })
        .then(accept)
        .catch((e) => Logger.debug('[IslandHistory] edit failed:', e));
    },
    [accept],
  );

  return { notifications, edit };
}
