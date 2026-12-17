// Loads and unloads ui-plugin modules in this window. The bundle is read
// through the host (which enforces kind and enabled state), imported as a
// blob module, and activated with a per-plugin api object. Unloading runs
// the module's deactivate, the activate cleanup, and the api disposer, which
// clears every registered contribution.

import { invoke } from '@tauri-apps/api/core';
import type * as React from 'react';
import { Logger } from '../utils/logger';
import { t as translate } from '../i18n';
import { buildPluginApi } from './api';
import { installHostLibs } from './hostLibs';
import type { PluginApi, PluginUiModule } from './types';

export interface PluginInfoLite {
  id: string;
  name: string;
  version?: string;
  kind?: string;
  has_ui?: boolean;
  enabled: boolean;
  status?: { state: string };
}

interface LoadedUiPlugin {
  version: string;
  dispose: () => void;
}

/** What a sync pass must do: unload plugins that are off or on another version
 *  than the one loaded, then load every wanted plugin that is not loaded. */
export function planUiSync(
  loadedVersions: ReadonlyMap<string, string>,
  all: PluginInfoLite[],
): { unload: string[]; load: string[] } {
  const wanted = all.filter(
    (p) => p.enabled && p.status?.state !== 'off' && (p.has_ui ?? p.kind === 'ui'),
  );
  const stillValid = new Set(
    wanted.filter((p) => loadedVersions.get(p.id) === (p.version ?? '')).map((p) => p.id),
  );
  return {
    unload: [...loadedVersions.keys()].filter((id) => !stillValid.has(id)),
    load: wanted.map((p) => p.id).filter((id) => !stillValid.has(id)),
  };
}

const loaded = new Map<string, LoadedUiPlugin>();
const failedLoads = new Map<string, string>();

function reportUiLoad(pluginId: string, ok: boolean, message: string | null): void {
  invoke('plugins_report_ui_load', { pluginId, ok, message }).catch((err) => {
    Logger.debug(`[PluginUi] could not report the load of ${pluginId}:`, err);
  });
}
let syncing = false;
let pendingResync = false;

async function importBundle(pluginId: string): Promise<PluginUiModule> {
  installHostLibs();
  const code = await invoke<string>('plugins_ui_bundle', { pluginId });
  const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
  try {
    return (await import(/* @vite-ignore */ url)) as PluginUiModule;
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function load(pluginId: string, version: string): Promise<LoadedUiPlugin> {
  const module = await importBundle(pluginId);
  const { api, dispose: disposeApi } = buildPluginApi(pluginId);
  let cleanup: void | (() => void);
  try {
    cleanup = module.activate?.(api);
  } catch (err) {
    disposeApi();
    throw err;
  }
  Logger.debug(`[PluginUi] loaded ${pluginId}`);
  return {
    version,
    dispose: () => {
      try {
        module.deactivate?.();
      } catch (err) {
        Logger.warn(`[PluginUi] ${pluginId} deactivate failed:`, err);
      }
      if (typeof cleanup === 'function') {
        try {
          cleanup();
        } catch (err) {
          Logger.warn(`[PluginUi] ${pluginId} activate cleanup failed:`, err);
        }
      }
      disposeApi();
      Logger.debug(`[PluginUi] unloaded ${pluginId}`);
    },
  };
}

/** Brings this window's loaded set in line with the registry: loads enabled
 *  ui plugins that are not loaded, unloads ones no longer enabled. Serialized;
 *  a call during a sync schedules one follow-up pass. */
export async function syncUiPlugins(onError?: (message: string) => void): Promise<void> {
  if (syncing) {
    pendingResync = true;
    return;
  }
  syncing = true;
  try {
    const all = await invoke<PluginInfoLite[]>('plugins_list');
    const plan = planUiSync(
      new Map([...loaded].map(([id, handle]) => [id, handle.version])),
      all,
    );
    for (const id of plan.unload) {
      loaded.get(id)?.dispose();
      loaded.delete(id);
    }
    for (const id of [...failedLoads.keys()]) {
      if (!plan.load.includes(id)) failedLoads.delete(id);
    }
    for (const id of plan.load) {
      const version = all.find((p) => p.id === id)?.version ?? '';
      if (failedLoads.get(id) === version) continue;
      try {
        loaded.set(id, await load(id, all.find((p) => p.id === id)?.version ?? ''));
        reportUiLoad(id, true, null);
      } catch (err) {
        Logger.error(`[PluginUi] failed to load ${id}:`, err);
        failedLoads.set(id, version);
        reportUiLoad(id, false, String(err));
        onError?.(
          translate('loader-plugin-load-failed', {
            name: all.find((p) => p.id === id)?.name ?? id,
          }),
        );
      }
    }
  } catch (err) {
    Logger.error('[PluginUi] sync failed:', err);
  } finally {
    syncing = false;
    if (pendingResync) {
      pendingResync = false;
      void syncUiPlugins(onError);
    }
  }
}

/** Popout-window path: imports the module and asks it for the component that
 *  renders the given surface. Returns the component plus a disposer for the
 *  api (listeners the surface registered through it). */
export async function loadWindowSurface(
  pluginId: string,
  surface: string,
): Promise<{ Component: React.ComponentType | null; api: PluginApi; dispose: () => void }> {
  const module = await importBundle(pluginId);
  const { api, dispose } = buildPluginApi(pluginId);
  const Component = module.windowSurface?.(surface, api) ?? null;
  return { Component, api, dispose };
}
