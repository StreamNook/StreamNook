import { useMemo } from 'react';
import { create } from 'zustand';

export type PositiveLocalView = 'mod' | 'sub' | 'ascii';
export type NegativeLocalView = 'nobots' | 'nocmds';
export type RustLocalView = PositiveLocalView | NegativeLocalView;
export type LocalView = RustLocalView | 'r9k';

export const LOCAL_VIEW_FILTER_ID: Record<RustLocalView, string> = {
  mod: 'local:mod',
  sub: 'local:sub',
  ascii: 'local:ascii',
  nobots: '!local:bot',
  nocmds: '!local:cmd',
};

export const LOCAL_VIEW_LABEL_KEY: Record<RustLocalView, string> = {
  mod: 'local-chat-view-store-mods-only',
  sub: 'local-chat-view-store-subs-only',
  nobots: 'local-chat-view-store-hide-bots',
  nocmds: 'local-chat-view-store-hide-commands',
  ascii: 'local-chat-view-store-ascii-only',
};

export function paneScopeKey(channel: string, surfaceId?: string | null): string {
  const ch = channel.toLowerCase();
  const surface = surfaceId?.trim().toLowerCase();
  return surface ? `${surface}::${ch}` : ch;
}

interface LocalChatViewState {
  views: Record<string, LocalView[]>;
  savedFilters: Record<string, string | null>;
  setView: (channel: string, view: LocalView, on: boolean, surfaceId?: string | null) => void;
  toggleView: (channel: string, view: LocalView, surfaceId?: string | null) => void;
  clearViews: (
    channel: string,
    surfaceId?: string | null,
    opts?: { includeR9k?: boolean },
  ) => void;
  setSavedFilter: (channel: string, filterId: string | null, surfaceId?: string | null) => void;
}

const EMPTY: LocalView[] = [];

export const useLocalChatViewStore = create<LocalChatViewState>((set) => ({
  views: {},
  savedFilters: {},
  setView: (channel, view, on, surfaceId) =>
    set((s) => {
      const chKey = channel.toLowerCase();
      const paneKey = paneScopeKey(channel, surfaceId);
      const now = s.views[paneKey] ?? EMPTY;
      const nextViews = { ...s.views };
      if (on) {
        nextViews[paneKey] = now.includes(view) ? now : [...now, view];
      } else {
        if (now.includes(view)) {
          nextViews[paneKey] = now.filter((v) => v !== view);
        }
        if (paneKey !== chKey) {
          const chNow = s.views[chKey] ?? EMPTY;
          if (chNow.includes(view)) {
            nextViews[chKey] = chNow.filter((v) => v !== view);
          }
        }
      }
      return { views: nextViews };
    }),
  toggleView: (channel, view, surfaceId) =>
    set((s) => {
      const chKey = channel.toLowerCase();
      const paneKey = paneScopeKey(channel, surfaceId);
      const paneNow = s.views[paneKey] ?? EMPTY;
      const chNow = paneKey !== chKey ? (s.views[chKey] ?? EMPTY) : EMPTY;
      const active = paneNow.includes(view) || chNow.includes(view);
      const nextViews = { ...s.views };
      if (active) {
        if (paneNow.includes(view)) {
          nextViews[paneKey] = paneNow.filter((v) => v !== view);
        }
        if (paneKey !== chKey && chNow.includes(view)) {
          nextViews[chKey] = chNow.filter((v) => v !== view);
        }
      } else {
        nextViews[paneKey] = [...paneNow, view];
      }
      return { views: nextViews };
    }),
  clearViews: (channel, surfaceId, opts) =>
    set((s) => {
      const includeR9k = opts?.includeR9k === true;
      const keep = (v: LocalView) => (!includeR9k && v === 'r9k');
      const chKey = channel.toLowerCase();
      const paneKey = paneScopeKey(channel, surfaceId);
      const nextViews = { ...s.views };
      if (paneKey in nextViews) {
        nextViews[paneKey] = nextViews[paneKey].filter(keep);
      }
      if (paneKey !== chKey && chKey in nextViews) {
        nextViews[chKey] = nextViews[chKey].filter(keep);
      }
      return { views: nextViews };
    }),
  setSavedFilter: (channel, filterId, surfaceId) =>
    set((s) => {
      const key = paneScopeKey(channel, surfaceId);
      return { savedFilters: { ...s.savedFilters, [key]: filterId } };
    }),
}));

export function useActiveLocalViews(
  channel: string | null | undefined,
  surfaceId?: string | null,
): readonly LocalView[] {
  const chKey = channel ? channel.toLowerCase() : null;
  const paneKey = channel ? paneScopeKey(channel, surfaceId) : null;
  const chViews = useLocalChatViewStore((s) => (chKey ? s.views[chKey] : undefined) ?? EMPTY);
  const paneViews = useLocalChatViewStore(
    (s) => (paneKey && paneKey !== chKey ? s.views[paneKey] : undefined) ?? EMPTY,
  );
  return useMemo(() => {
    if (chViews.length === 0) return paneViews;
    if (paneViews.length === 0) return chViews;
    const merged = new Set<LocalView>(chViews);
    for (const v of paneViews) merged.add(v);
    return Array.from(merged);
  }, [chViews, paneViews]);
}

export function useLocalViewFilterIds(
  channel: string | null | undefined,
  surfaceId?: string | null,
): string[] {
  const views = useActiveLocalViews(channel, surfaceId);
  return useMemo(
    () =>
      views.flatMap((v) =>
        v in LOCAL_VIEW_FILTER_ID ? [LOCAL_VIEW_FILTER_ID[v as RustLocalView]] : [],
      ),
    [views],
  );
}

export function useLocalR9kActive(
  channel: string | null | undefined,
  surfaceId?: string | null,
): boolean {
  const views = useActiveLocalViews(channel, surfaceId);
  return views.includes('r9k');
}

export function useSavedChatFilterId(
  channel: string | null | undefined,
  surfaceId?: string | null,
): string | null {
  const key = channel ? paneScopeKey(channel, surfaceId) : null;
  return useLocalChatViewStore((s) => (key ? (s.savedFilters[key] ?? null) : null));
}

export function passesLocalViews(
  row:
    | {
        metadata?: { filter_ids?: string[]; rules_evaluated?: boolean };
        automodHeld?: unknown;
        own_send?: unknown;
      }
    | string,
  required: string[],
): boolean {
  if (required.length === 0 || typeof row === 'string') return true;
  if (!row.metadata?.rules_evaluated || Boolean(row.automodHeld) || Boolean(row.own_send)) {
    return true;
  }
  const ids = row.metadata.filter_ids ?? [];
  return required.every((id) =>
    id.startsWith('!') ? !ids.includes(id.slice(1)) : ids.includes(id),
  );
}
