/**
 * Twitch badge images on disk, cached at 4x (72px). Rust fills the cache
 * (services/asset_cache_queue.rs, shared by every window); this keeps the
 * window's id -> file map that renders read synchronously.
 */
import { invoke } from '@tauri-apps/api/core';
import { cacheFileUrl } from '../utils/cacheFileUrl';
import { boundedSet } from '../utils/boundedMap';

import { Logger } from '../utils/logger';
import { onAssetsCached, requestAssetCaching } from './assetCacheQueue';

const cachedBadgeFiles: Map<string, string> = new Map();
const CACHED_BADGE_FILES_MAX = 5000;

onAssetsCached('badge', {
  arrived: (files) => {
    for (const [id, path] of Object.entries(files)) boundedSet(cachedBadgeFiles, id, path, CACHED_BADGE_FILES_MAX);
  },
  cleared: () => cachedBadgeFiles.clear(),
});

let initializationPromise: Promise<void> | null = null;

/** Rust answers at once when the file is already on disk. */
export function queueBadgeForCaching(id: string, url: string) {
  if (cachedBadgeFiles.has(id)) return;
  requestAssetCaching('badge', id, url);
}

export function getCachedBadgeUrl(id: string): string | undefined {
  const path = cachedBadgeFiles.get(id);
  return path ? cacheFileUrl(path) : undefined;
}

export async function initializeBadgeImageCache(): Promise<void> {
  if (cachedBadgeFiles.size > 0) return;

  if (initializationPromise) {
    return initializationPromise;
  }

  initializationPromise = (async () => {
    try {
      Logger.debug('[BadgeImageCache] Initializing badge file cache...');
      const files = await invoke('get_cached_files', { cacheType: 'badge' }) as Record<string, string>;
      Object.entries(files).forEach(([id, path]) => boundedSet(cachedBadgeFiles, id, path, CACHED_BADGE_FILES_MAX));
      Logger.debug(`[BadgeImageCache] Badge file cache initialized with ${cachedBadgeFiles.size} entries`);
    } catch (e) {
      Logger.warn('[BadgeImageCache] Failed to init badge file cache:', e);
    } finally {
      initializationPromise = null;
    }
  })();

  return initializationPromise;
}
