/**
 * Shared Zustand store for the persistent Stream Queue across Desktop and Android.
 * Syncs with Rust via `stream_queue_*` commands and the `stream-queue://changed` event,
 * and accepts an optional Desktop MultiNook hook for Play now without importing MultiNook.
 */
import { create } from 'zustand';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import type { QueuedStream, QueuedStreamStatus, StreamQueueSettings, TwitchStream } from '../types';
import type { ProviderId } from '../types/providers';
import { followIdentifier, streamKey, streamProvider } from '../utils/streamProvider';
import { Logger } from '../utils/logger';
import { useAppStore } from './AppStore';
import { t as translate } from '../i18n';

export const PLAYABLE_QUEUE_PROVIDERS = new Set<string>(['twitch', 'kick', 'youtube', 'tiktok']);
export const MOBILE_PLAYABLE_QUEUE_PROVIDERS = new Set<string>(['twitch', 'kick']);

export function isPlayableQueueProvider(provider: string | undefined | null): boolean {
  return PLAYABLE_QUEUE_PROVIDERS.has((provider ?? 'twitch').toLowerCase());
}

export function isMobilePlayableQueueProvider(provider: string | undefined | null): boolean {
  return MOBILE_PLAYABLE_QUEUE_PROVIDERS.has((provider ?? 'twitch').toLowerCase());
}

export function queuedStreamKey(item: Pick<QueuedStream, 'provider' | 'login'>): string {
  const provider = ((item.provider || 'twitch').toLowerCase()) as ProviderId;
  return streamKey({ provider, user_login: item.login });
}

export function queuedFromStream(
  stream: Pick<TwitchStream, 'provider' | 'user_login' | 'user_id' | 'user_name' | 'profile_image_url'>,
): QueuedStream {
  const provider = streamProvider(stream);
  return {
    provider,
    login: followIdentifier(stream),
    userId: stream.user_id || undefined,
    userName: stream.user_name || undefined,
    profileImageUrl: stream.profile_image_url || undefined,
  };
}

export function isChannelQueued(
  items: QueuedStream[],
  stream: Pick<TwitchStream, 'provider' | 'user_login' | 'user_id'>,
): boolean {
  const provider = streamProvider(stream);
  const targetPrimary = streamKey({ provider, user_login: followIdentifier(stream) }).toLowerCase();
  const targetLogin = streamKey({ provider, user_login: stream.user_login }).toLowerCase();
  const targetYoutubeId =
    provider === 'youtube' && stream.user_id
      ? streamKey({ provider: 'youtube', user_login: stream.user_id }).toLowerCase()
      : null;

  return items.some((item) => {
    const itemPrimary = queuedStreamKey(item).toLowerCase();
    if (itemPrimary === targetPrimary || itemPrimary === targetLogin) return true;
    if (targetYoutubeId && itemPrimary === targetYoutubeId) return true;
    if (item.provider === 'youtube' && item.userId) {
      const itemAlt = streamKey({ provider: 'youtube', user_login: item.userId }).toLowerCase();
      if (itemAlt === targetPrimary || itemAlt === targetLogin || (targetYoutubeId && itemAlt === targetYoutubeId)) {
        return true;
      }
    }
    return false;
  });
}

export function isCurrentlyPlayingSoloStream(
  stream: Pick<TwitchStream, 'provider' | 'user_login' | 'user_id'>,
): boolean {
  const app = useAppStore.getState();
  if (app.currentMediaType !== 'live' || app.vodPlayback || app.offlineRoom || !app.currentStream) {
    return false;
  }
  const curProvider = streamProvider(app.currentStream);
  const targetProvider = streamProvider(stream);
  if (curProvider !== targetProvider) return false;
  const curKey = streamKey({ provider: curProvider, user_login: followIdentifier(app.currentStream) }).toLowerCase();
  const targetKey = streamKey({ provider: targetProvider, user_login: followIdentifier(stream) }).toLowerCase();
  if (curKey === targetKey) return true;
  if (curProvider === 'youtube' && app.currentStream.user_id && stream.user_id) {
    return app.currentStream.user_id.toLowerCase() === stream.user_id.toLowerCase();
  }
  return app.currentStream.user_login.toLowerCase() === stream.user_login.toLowerCase();
}

export type MultiNookPlayNowHook = (item: QueuedStream, forceKey: string) => Promise<boolean>;

let multiNookPlayNowHook: MultiNookPlayNowHook | null = null;
let statusSeq = 0;

export function registerMultiNookPlayNowHook(fn: MultiNookPlayNowHook | null): void {
  multiNookPlayNowHook = fn;
}

interface StreamQueueState {
  items: QueuedStream[];
  advance_on_offline: boolean;
  advance_on_category_change: boolean;
  skip_offline: boolean;
  statusByKey: Record<string, QueuedStreamStatus>;
  loadingStatus: boolean;
  isOpen: boolean;

  setOpen: (open: boolean) => void;
  toggleOpen: () => void;
  applySettings: (settings: StreamQueueSettings) => void;
  refresh: () => Promise<void>;
  refreshStatus: () => Promise<void>;
  add: (item: QueuedStream, prepend?: boolean) => Promise<boolean>;
  remove: (provider: string, login: string, userId?: string) => Promise<void>;
  reorder: (orderedKeys: string[]) => Promise<void>;
  moveItem: (index: number, delta: -1 | 1) => Promise<void>;
  clear: () => Promise<void>;
  setOptions: (options: {
    advance_on_offline?: boolean;
    advance_on_category_change?: boolean;
    skip_offline?: boolean;
  }) => Promise<void>;
  playNow: (item: QueuedStream) => Promise<void>;
  playNext: () => Promise<boolean>;
}

export const useStreamQueueStore = create<StreamQueueState>((set, get) => ({
  items: [],
  advance_on_offline: true,
  advance_on_category_change: false,
  skip_offline: true,
  statusByKey: {},
  loadingStatus: false,
  isOpen: false,

  setOpen: (open) => {
    set({ isOpen: open });
    if (open) {
      void get().refreshStatus();
    }
  },

  toggleOpen: () => {
    const next = !get().isOpen;
    set({ isOpen: next });
    if (next) {
      void get().refreshStatus();
    }
  },

  applySettings: (settings) => {
    set({
      items: settings.items ?? [],
      advance_on_offline: settings.advance_on_offline ?? true,
      advance_on_category_change: settings.advance_on_category_change ?? false,
      skip_offline: settings.skip_offline ?? true,
    });
  },

  refresh: async () => {
    try {
      const settings = await invoke<StreamQueueSettings>('stream_queue_get');
      get().applySettings(settings);
    } catch (err) {
      Logger.warn('[StreamQueue] Failed to load queue:', err);
    }
  },

  refreshStatus: async () => {
    const seq = ++statusSeq;
    if (get().items.length === 0) {
      set({ statusByKey: {}, loadingStatus: false });
      return;
    }
    set({ loadingStatus: true });
    try {
      const rows = await invoke<QueuedStreamStatus[]>('stream_queue_status');
      if (seq !== statusSeq) return;
      const next: Record<string, QueuedStreamStatus> = {};
      for (const row of rows) {
        next[row.key.toLowerCase()] = row;
      }
      set({ statusByKey: next, loadingStatus: false });
    } catch (err) {
      if (seq !== statusSeq) return;
      Logger.warn('[StreamQueue] Failed to refresh queue status:', err);
      set({ loadingStatus: false });
    }
  },

  add: async (item, prepend = false) => {
    try {
      const updated = await invoke<StreamQueueSettings>('stream_queue_add', {
        item,
        prepend,
      });
      get().applySettings(updated);
      return true;
    } catch (err) {
      const msg = typeof err === 'string' ? err : translate('stream-queue-store-add-failed');
      useAppStore.getState().addToast(msg, 'error');
      return false;
    }
  },

  remove: async (provider, login, userId) => {
    try {
      const updated = await invoke<StreamQueueSettings>('stream_queue_remove', {
        provider,
        login,
        userId: userId ?? null,
      });
      get().applySettings(updated);
    } catch (err) {
      Logger.warn('[StreamQueue] Failed to remove item:', err);
    }
  },

  reorder: async (orderedKeys) => {
    const prev = get().items;
    const byKey = new Map(prev.map((it) => [queuedStreamKey(it).toLowerCase(), it]));
    const optimistic: QueuedStream[] = [];
    const used = new Set<string>();
    for (const key of orderedKeys) {
      const lower = key.toLowerCase();
      const found = byKey.get(lower);
      if (found && !used.has(lower)) {
        optimistic.push(found);
        used.add(lower);
      }
    }
    for (const it of prev) {
      const lower = queuedStreamKey(it).toLowerCase();
      if (!used.has(lower)) optimistic.push(it);
    }
    set({ items: optimistic });
    try {
      const updated = await invoke<StreamQueueSettings>('stream_queue_reorder', {
        orderedKeys,
      });
      get().applySettings(updated);
    } catch (err) {
      Logger.warn('[StreamQueue] Failed to reorder queue:', err);
      set({ items: prev });
    }
  },

  moveItem: async (index, delta) => {
    const items = get().items;
    const target = index + delta;
    if (index < 0 || index >= items.length || target < 0 || target >= items.length) return;
    const keys = items.map(queuedStreamKey);
    const [moved] = keys.splice(index, 1);
    keys.splice(target, 0, moved);
    await get().reorder(keys);
  },

  clear: async () => {
    try {
      const updated = await invoke<StreamQueueSettings>('stream_queue_clear');
      statusSeq += 1;
      get().applySettings(updated);
      set({ statusByKey: {} });
    } catch (err) {
      Logger.warn('[StreamQueue] Failed to clear queue:', err);
    }
  },

  setOptions: async (options) => {
    try {
      const updated = await invoke<StreamQueueSettings>('stream_queue_set_options', {
        advanceOnOffline: options.advance_on_offline ?? null,
        advanceOnCategoryChange: options.advance_on_category_change ?? null,
        skipOffline: options.skip_offline ?? null,
      });
      get().applySettings(updated);
    } catch (err) {
      Logger.warn('[StreamQueue] Failed to update options:', err);
    }
  },

  playNow: async (item) => {
    const forceKey = queuedStreamKey(item);
    if (multiNookPlayNowHook) {
      try {
        if (await multiNookPlayNowHook(item, forceKey)) {
          set({ isOpen: false });
          return;
        }
      } catch (err) {
        Logger.warn('[StreamQueue] MultiNook playNow hook failed:', err);
      }
    }
    try {
      const stream = await invoke<TwitchStream | null>('stream_queue_pop_next', {
        excludeKeys: [],
        forceKey,
      });
      if (!stream) {
        useAppStore.getState().addToast(translate('stream-queue-store-not-in-queue'), 'info');
        return;
      }
      set({ isOpen: false });
      await useAppStore.getState().startStream(stream.user_login, stream);
    } catch (err) {
      Logger.warn('[StreamQueue] playNow failed:', err);
      useAppStore.getState().addToast(translate('stream-queue-store-start-failed'), 'error');
    }
  },

  playNext: async () => {
    const app = useAppStore.getState();
    const excludeKeys: string[] = [];
    if (app.currentStream && app.currentMediaType === 'live') {
      const curProvider = streamProvider(app.currentStream);
      excludeKeys.push(streamKey({ provider: curProvider, user_login: app.currentStream.user_login }));
      if (curProvider === 'youtube' && app.currentStream.user_id) {
        excludeKeys.push(streamKey({ provider: 'youtube', user_login: app.currentStream.user_id }));
      }
    }
    try {
      const stream = await invoke<TwitchStream | null>('stream_queue_pop_next', {
        excludeKeys,
        forceKey: null,
      });
      if (!stream) {
        useAppStore.getState().addToast(translate('stream-queue-store-no-live-streams'), 'info');
        return false;
      }
      set({ isOpen: false });
      await useAppStore.getState().startStream(stream.user_login, stream);
      return true;
    } catch (err) {
      Logger.warn('[StreamQueue] playNext failed:', err);
      useAppStore.getState().addToast(translate('stream-queue-store-advance-failed'), 'error');
      return false;
    }
  },
}));

export function initStreamQueueListener(): () => void {
  let disposed = false;
  let unlisten: (() => void) | undefined;

  void useStreamQueueStore.getState().refresh();

  void listen<StreamQueueSettings>('stream-queue://changed', (event) => {
    if (disposed || !event.payload) return;
    useStreamQueueStore.getState().applySettings(event.payload);
  }).then((fn) => {
    if (disposed) {
      fn();
    } else {
      unlisten = fn;
    }
  });

  return () => {
    disposed = true;
    unlisten?.();
  };
}
