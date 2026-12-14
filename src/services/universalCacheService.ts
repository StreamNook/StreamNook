import { invoke } from '@tauri-apps/api/core';

import { Logger } from '../utils/logger';

/** Stale means more than 24 hours since the last sync. Returns true if a sync was triggered. */
export async function autoSyncUniversalCacheIfStale(): Promise<boolean> {
  try {
    const synced = await invoke<boolean>('auto_sync_universal_cache_if_stale');
    if (synced) {
      Logger.debug('[UniversalCache] Auto-sync triggered (cache was stale)');
    }
    return synced;
  } catch (error) {
    Logger.error('[UniversalCache] Auto-sync check failed:', error);
    return false;
  }
}
