// One inbox view for a desktop surface (the island, MultiChat's Mentions mode):
// Rust's `get_inbox_view` a page at a time. Rust owns the rows, read state and counts.
import { useCallback, useEffect, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { Logger } from '../../utils/logger';
import {
  CHANNEL_AVATARS_EVENT,
  INBOX_CHANGED_EVENT,
  MENTION_INBOX_CHANGED_EVENT,
  WHISPER_ARCHIVE_CHANGED_EVENT,
  WHISPER_UPDATED_EVENT,
  acceptInboxCounts,
} from '../../stores/mentionInboxStore';
import type { InboxFilterId, InboxItem, InboxSurface, InboxViewPayload } from '../../types';

export const INBOX_PAGE = 20;
export const INBOX_PAGE_MAX = 200;
const RELOAD_DELAY_MS = 120;
const RELOAD_EVENTS = [
  MENTION_INBOX_CHANGED_EVENT,
  WHISPER_UPDATED_EVENT,
  WHISPER_ARCHIVE_CHANGED_EVENT,
  INBOX_CHANGED_EVENT,
  CHANNEL_AVATARS_EVENT,
];

export interface InboxViewState {
  rows: InboxItem[];
  hasMore: boolean;
  loaded: boolean;
  /** Answers whether it added rows: false when the read failed or held nothing new. */
  loadOlder: () => Promise<boolean>;
  /** The next read from Rust replaces the change. */
  patch: (fn: (rows: InboxItem[]) => InboxItem[]) => void;
  chips: InboxViewPayload['chips'];
}

const NO_CHIPS: InboxViewPayload['chips'] = [];

function seedCounts(view: InboxViewPayload): void {
  // The view carries Rust's whole published snapshot, so every count (the
  // Whispers window reads `whispers`) is right from the first answer.
  acceptInboxCounts(view.counts);
}

export function useInboxView(surface: InboxSurface, enabled: boolean, filter: InboxFilterId = 'all'): InboxViewState {
  const [rows, setRows] = useState<InboxItem[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [chips, setChips] = useState<InboxViewPayload['chips']>(NO_CHIPS);
  const cursor = useRef<string | null>(null);
  const loadedCount = useRef(INBOX_PAGE);
  const loadingOlder = useRef(false);
  const rowsRef = useRef(rows);
  useEffect(() => {
    rowsRef.current = rows;
  }, [rows]);

  useEffect(() => {
    loadedCount.current = Math.max(INBOX_PAGE, rows.length);
  }, [rows.length]);

  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const reload = () => {
      invoke<InboxViewPayload>('get_inbox_view', {
        filter,
        surface,
        limit: Math.min(loadedCount.current, INBOX_PAGE_MAX),
      })
        .then((view) => {
          if (!alive) return;
          setRows(view.rows);
          setHasMore(view.has_more);
          setChips(view.chips ?? NO_CHIPS);
          cursor.current = view.cursor;
          setLoaded(true);
          seedCounts(view);
        })
        .catch((e) => {
          Logger.debug('[Inbox] get_inbox_view failed:', e);
          if (alive) setLoaded(true);
        });
    };
    const schedule = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(reload, RELOAD_DELAY_MS);
    };
    loadedCount.current = INBOX_PAGE;
    reload();
    const unlistens = RELOAD_EVENTS.map((name) => listen(name, schedule));
    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
      unlistens.forEach((u) => {
        void u.then((fn) => fn());
      });
    };
  }, [enabled, surface, filter]);

  const loadOlder = useCallback((): Promise<boolean> => {
    if (!enabled || !hasMore || !cursor.current) return Promise.resolve(false);
    if (loadingOlder.current) return Promise.resolve(true);
    loadingOlder.current = true;
    return invoke<InboxViewPayload>('get_inbox_view', { filter, surface, cursor: cursor.current, limit: INBOX_PAGE })
      .then((view) => {
        const known = new Set(rowsRef.current.map((r) => r.row_id));
        const added = view.rows.filter((r) => !known.has(r.row_id));
        setRows((prev) => {
          const seen = new Set(prev.map((r) => r.row_id));
          return [...prev, ...view.rows.filter((r) => !seen.has(r.row_id))];
        });
        setHasMore(view.has_more);
        cursor.current = view.cursor;
        seedCounts(view);
        return added.length > 0;
      })
      .catch((e) => {
        Logger.debug('[Inbox] older page failed:', e);
        return false;
      })
      .finally(() => {
        loadingOlder.current = false;
      });
  }, [enabled, hasMore, surface, filter]);

  const patch = useCallback((fn: (rows: InboxItem[]) => InboxItem[]) => setRows(fn), []);

  return { rows, hasMore, loaded, loadOlder, patch, chips };
}
