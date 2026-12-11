// The one subscription to Rust's installed-plugin list. Every surface that
// shows a plugin (Installed cards, slot owners, palette, search) reads here
// instead of calling `plugins_list` itself.

import { create } from 'zustand';
import { invoke } from '@tauri-apps/api/core';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import type { PluginInfo } from '../types/plugins';
import { Logger } from '../utils/logger';

interface InstalledPluginsState {
  plugins: PluginInfo[];
  loaded: boolean;
  refresh: () => Promise<void>;
}

const REFRESH_DEBOUNCE_MS = 150;

export const useInstalledPlugins = create<InstalledPluginsState>((set) => ({
  plugins: [],
  loaded: false,
  refresh: async () => {
    try {
      const plugins = await invoke<PluginInfo[]>('plugins_list');
      set({ plugins, loaded: true });
    } catch (err) {
      Logger.error('[Plugins] list failed:', err);
    }
  },
}));

export function selectInstalledPlugin(plugins: PluginInfo[], id: string): PluginInfo | undefined {
  return plugins.find((p) => p.id === id);
}

export function pluginsAtSlot(plugins: PluginInfo[], slot: string): PluginInfo[] {
  return plugins.filter((p) => p.home?.slot === slot);
}

const SYNC_EVENTS = ['plugin://state-changed', 'plugin://summary-changed', 'plugin://catalog-changed'];

/** Keeps the store current for this window; returns the cleanup. */
export function startInstalledPluginsSync(): () => void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let stopped = false;
  const unlisteners: UnlistenFn[] = [];
  const schedule = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      void useInstalledPlugins.getState().refresh();
    }, REFRESH_DEBOUNCE_MS);
  };
  void useInstalledPlugins.getState().refresh();
  for (const name of SYNC_EVENTS) {
    void listen(name, schedule).then((un) => {
      if (stopped) un();
      else unlisteners.push(un);
    });
  }
  return () => {
    stopped = true;
    if (timer) clearTimeout(timer);
    unlisteners.forEach((un) => un());
  };
}
