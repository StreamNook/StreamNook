// The one subscription to Rust's plugin catalog: every source, merged, with
// each entry's install and update state decided in Rust. The Marketplace, the
// title bar badge, the palette and search all read here.

import { create } from 'zustand';
import { invoke } from '@tauri-apps/api/core';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import type { Catalog, CatalogEntry, CatalogUpdate } from '../types/plugins';
import { Logger } from '../utils/logger';

interface PluginCatalogState {
  catalog: Catalog | null;
  loadedAt: number;
  refresh: (force?: boolean) => Promise<void>;
}

export const REFRESH_AFTER_MS = 60_000;
export const FOCUS_REFRESH_AFTER_MS = 120_000;

export const usePluginCatalog = create<PluginCatalogState>((set) => ({
  catalog: null,
  loadedAt: 0,
  refresh: async (force = false) => {
    try {
      const catalog = await invoke<Catalog>(force ? 'plugins_refresh_catalog' : 'plugins_catalog');
      set({ catalog, loadedAt: Date.now() });
    } catch (err) {
      Logger.error('[Plugins] catalog failed:', err);
    }
  },
}));

/** Asks for a re-read only when the last one is older than a minute. */
export function refreshCatalogIfStale(now: number = Date.now()): Promise<void> {
  const { loadedAt, refresh } = usePluginCatalog.getState();
  if (now - loadedAt < REFRESH_AFTER_MS) return Promise.resolve();
  return refresh(true);
}

/** Entries across sources, official first, the first listing of an id winning. */
export function catalogEntries(catalog: Catalog | null): CatalogEntry[] {
  if (!catalog) return [];
  const seen = new Set<string>();
  const out: CatalogEntry[] = [];
  for (const source of catalog.sources) {
    for (const entry of source.entries) {
      if (seen.has(entry.id)) continue;
      seen.add(entry.id);
      out.push(entry);
    }
  }
  return out;
}

/** Installed plugins with a newer version this app can run. `needs_app` never counts. */
export function countedUpdates(catalog: Catalog | null): CatalogUpdate[] {
  return catalog?.updates ?? [];
}

/** Keeps the store current for this window; returns the cleanup. */
export function startPluginCatalogSync(): () => void {
  let stopped = false;
  let unlisten: UnlistenFn | null = null;
  void usePluginCatalog.getState().refresh();
  void listen('plugin://catalog-changed', () => {
    void usePluginCatalog.getState().refresh();
  }).then((un) => {
    if (stopped) un();
    else unlisten = un;
  });
  const onFocus = () => {
    if (Date.now() - usePluginCatalog.getState().loadedAt >= FOCUS_REFRESH_AFTER_MS) {
      void usePluginCatalog.getState().refresh(true);
    }
  };
  window.addEventListener('focus', onFocus);
  return () => {
    stopped = true;
    unlisten?.();
    window.removeEventListener('focus', onFocus);
  };
}
