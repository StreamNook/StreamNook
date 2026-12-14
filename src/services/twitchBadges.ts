import { Logger } from '../utils/logger';
// Twitch badge parsing for the chat pipeline: parseBadges turns an IRC badge
// string into renderable entries, and initializeBadgeCache builds the lookup
// indexes it reads. Everything else badge-related lives in badgeService.

// Prebuilt lookup indexes. getBadgeInfoFromCache runs per badge of every parsed
// message, so these keep it to two Map hits with the info objects constructed
// once at index time.
/** `id` is the version id (the part after the slash in `set/version`);
 *  BadgeDetailOverlay keys its metadata, earn guide and window lookups on it. */
export interface BadgeVersionInfo {
  id: string;
  image_url_1x?: string;
  image_url_2x?: string;
  image_url_4x?: string;
  title?: string;
  description?: string;
  click_action?: string | null;
  click_url?: string | null;
}
type BadgeIndex = Map<string, Map<string, BadgeVersionInfo>>;
let globalBadgeIndex: BadgeIndex | null = null;
const channelBadgeIndexes = new Map<string, BadgeIndex>();
const MAX_CHANNEL_INDEXES = 32;

function buildBadgeIndex(payload: any): BadgeIndex {
  const index: BadgeIndex = new Map();
  if (!payload?.data) return index;
  for (const badgeSet of payload.data) {
    const versions = new Map<string, BadgeVersionInfo>();
    for (const v of badgeSet.versions ?? []) {
      versions.set(v.id, {
        id: v.id,
        image_url_1x: v.image_url_1x,
        image_url_2x: v.image_url_2x,
        image_url_4x: v.image_url_4x,
        title: v.title,
        description: v.description,
        click_action: v.click_action,
        click_url: v.click_url,
      });
    }
    index.set(badgeSet.set_id, versions);
  }
  return index;
}

/**
 * Must complete BEFORE chat messages are consumed, otherwise `parseBadges()`
 * returns `{info:null}` and ChatMessage won't render them.
 */
export async function initializeBadgeCache(channelId?: string): Promise<void> {
  void listenForChannelBadgeChanges();
  // Before any await: a change announced while the global set is still loading must reach it.
  let releaseRoom = channelId ? holdLoadingRoom(channelId) : () => {};
  try {
    const { invoke } = await import('@tauri-apps/api/core');

    let globalBadges = await invoke('get_cached_global_badges');

    if (!globalBadges) {
      // The unified badge service caches in memory only, and won't populate
      // `get_cached_global_badges`.
      Logger.debug('[BadgeCache] Global badges not cached, prefetching...');
      await invoke('prefetch_global_badges');
      globalBadges = await invoke('get_cached_global_badges');
    }

    if (globalBadges) {
      globalBadgeIndex = buildBadgeIndex(globalBadges);
      Logger.debug('[BadgeCache] Loaded global badges into memory cache');
    } else {
      Logger.warn('[BadgeCache] Failed to load global badges even after prefetch');
    }

    if (channelId) {
      try {
        const channelBadges = await invoke<any>('fetch_channel_badges', { channelId });

        channelBadgeIndexes.delete(channelId);
        channelBadgeIndexes.set(channelId, buildBadgeIndex(channelBadges));
        while (channelBadgeIndexes.size > MAX_CHANNEL_INDEXES) {
          const oldest = channelBadgeIndexes.keys().next().value;
          if (oldest === undefined) break;
          channelBadgeIndexes.delete(oldest);
        }
        Logger.debug('[BadgeCache] Loaded channel badges into memory cache for:', channelId);
      } catch (e) {
        Logger.warn('[BadgeCache] Failed to fetch channel badges:', e);
      } finally {
        releaseRoom();
        releaseRoom = () => {};
      }

      // Warms the unified service's in-memory cache for other codepaths (profile lookups).
      try {
        await invoke('prefetch_channel_badges_unified', { channelId });
      } catch {
        // ignore
      }
    }
  } catch (error) {
    Logger.warn('[BadgeCache] Failed to initialize badge cache:', error);
  } finally {
    releaseRoom();
  }
}

let channelBadgeListener: Promise<unknown> | null = null;

const loadingChannels = new Map<string, number>();
const changedWhileLoading = new Set<string>();

/** The last release re-reads the room if its art changed meanwhile, since the
 *  answer that just landed may predate the change. */
function holdLoadingRoom(channelId: string): () => void {
  loadingChannels.set(channelId, (loadingChannels.get(channelId) ?? 0) + 1);
  let released = false;
  return () => {
    if (released) return;
    released = true;
    const left = (loadingChannels.get(channelId) ?? 1) - 1;
    if (left > 0) {
      loadingChannels.set(channelId, left);
      return;
    }
    loadingChannels.delete(channelId);
    if (changedWhileLoading.delete(channelId) && channelBadgeIndexes.has(channelId)) {
      void reindexChannelBadges(channelId);
    }
  };
}

/** A null channel in Rust's announcement means every channel. */
function listenForChannelBadgeChanges(): Promise<unknown> {
  if (channelBadgeListener) return channelBadgeListener;
  channelBadgeListener = import('@tauri-apps/api/event')
    .then(({ listen }) =>
      listen<{ channel_id?: string | null }>('twitch-channel-badges-changed', ({ payload }) => {
        const ids = payload?.channel_id
          ? [payload.channel_id]
          : [...new Set([...channelBadgeIndexes.keys(), ...loadingChannels.keys()])];
        for (const id of ids) {
          if (loadingChannels.has(id)) changedWhileLoading.add(id);
          else if (channelBadgeIndexes.has(id)) void reindexChannelBadges(id);
        }
      }),
    )
    .catch((e) => {
      channelBadgeListener = null;
      Logger.warn('[BadgeCache] Could not listen for channel badge changes:', e);
    });
  return channelBadgeListener;
}

async function reindexChannelBadges(channelId: string): Promise<void> {
  try {
    const { invoke } = await import('@tauri-apps/api/core');
    const channelBadges = await invoke<unknown>('fetch_channel_badges', { channelId });
    if (channelBadgeIndexes.has(channelId)) channelBadgeIndexes.set(channelId, buildBadgeIndex(channelBadges));
  } catch (e) {
    Logger.warn('[BadgeCache] Failed to refetch channel badges:', channelId, e);
  }
}

export function parseBadges(badgeString: string, channelId?: string): Array<{ key: string; info: any }> {
  if (!badgeString) return [];

  return badgeString.split(',').map((badge) => {
    const [name, version] = badge.split('/');
    const key = `${name}/${version}`;

    const info = getBadgeInfoFromCache(name, version, channelId);

    return {
      key,
      info,
    };
  });
}

function getBadgeInfoFromCache(setId: string, versionId: string, channelId?: string): any | null {
  if (channelId) {
    const hit = channelBadgeIndexes.get(channelId)?.get(setId)?.get(versionId);
    if (hit) return hit;
  }
  return globalBadgeIndex?.get(setId)?.get(versionId) ?? null;
}
