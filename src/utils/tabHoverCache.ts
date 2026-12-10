import { useSyncExternalStore } from 'react';
import { invoke } from '@tauri-apps/api/core';
import type { ProviderId } from '../types/providers';
import type { TwitchStream, TwitchVideo } from '../types';
import { makeKey, normalizeChannel } from './providerKey';
import { vodThumbUrl } from './vodProgress';
import { useChannelStateStore } from '../stores/channelStateStore';

export interface TabHoverVod {
  title: string;
  duration: string;
  length_seconds?: number;
  createdAt: string;
  thumbnailUrl?: string;
}

export interface TabHoverDetails {
  live: boolean;
  title?: string;
  category?: string;
  viewers?: number;
  startedAt?: string;
  thumbnailUrl?: string;
  recentVod?: TabHoverVod;
  fetchedAt: number;
}

export interface PrefetchTabHoverOptions {
  channelId?: string | null;
  knownLive?: boolean;
  sourceTitle?: string;
  sourceCategory?: string;
  sourceViewers?: number | null;
}

interface CacheRecord {
  details: TabHoverDetails;
  knownLiveAtFetch?: boolean;
}

const TTL_MS = 60_000;
const MAX_ENTRIES = 64;

const cache = new Map<string, CacheRecord>();
const inflight = new Map<string, Promise<TabHoverDetails | null>>();
const fetchSeq = new Map<string, number>();
const listeners = new Set<() => void>();

const nonEmpty = (s?: string | null): string | undefined => s?.trim() || undefined;

function isValid(record: CacheRecord, knownLive?: boolean): boolean {
  if (Date.now() - record.details.fetchedAt >= TTL_MS) return false;
  if (
    knownLive !== undefined &&
    record.details.live !== knownLive &&
    record.knownLiveAtFetch !== knownLive
  ) {
    return false;
  }
  return true;
}

function notify(): void {
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function setCacheEntry(key: string, details: TabHoverDetails, knownLiveAtFetch?: boolean): void {
  cache.delete(key);
  cache.set(key, { details, knownLiveAtFetch });
  while (cache.size > MAX_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest === undefined) break;
    cache.delete(oldest);
  }
  notify();
}

export function twitchPreviewUrl(channel: string, stamp: number): string {
  const login = normalizeChannel('twitch', channel);
  return `https://static-cdn.jtvnw.net/previews-ttv/live_user_${login}-440x248.jpg?sn=${stamp}`;
}

export function getCachedTabHover(
  provider: ProviderId,
  channel: string,
  knownLive?: boolean,
): TabHoverDetails | null {
  const key = makeKey(provider, channel);
  const record = cache.get(key);
  if (!record) return null;
  if (!isValid(record, knownLive)) {
    cache.delete(key);
    notify();
    return null;
  }
  cache.delete(key);
  cache.set(key, record);
  return record.details;
}

export function useTabHoverDetails(
  provider: ProviderId,
  channel: string,
  knownLive?: boolean,
): TabHoverDetails | null {
  const key = makeKey(provider, channel);
  const getSnapshot = (): TabHoverDetails | null => {
    const record = cache.get(key);
    if (!record || !isValid(record, knownLive)) return null;
    return record.details;
  };
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

async function fetchTwitchHover(
  channel: string,
  opts: PrefetchTabHoverOptions,
): Promise<TabHoverDetails | null> {
  const login = normalizeChannel('twitch', channel);
  const { channelId, knownLive, sourceTitle, sourceCategory, sourceViewers } = opts;

  const channelState = useChannelStateStore.getState().channels.get(login);
  const stateStartedAt = nonEmpty(channelState?.started_at);
  const stateTitle = nonEmpty(channelState?.title);
  if (knownLive === true && stateStartedAt && (stateTitle || nonEmpty(sourceTitle))) {
    return {
      live: true,
      title: stateTitle ?? nonEmpty(sourceTitle),
      category: nonEmpty(channelState?.game_name) ?? nonEmpty(sourceCategory),
      viewers: channelState?.viewer_count ?? (sourceViewers ?? undefined),
      startedAt: stateStartedAt,
      fetchedAt: Date.now(),
    };
  }

  let resolved: TwitchStream | null = null;
  let resolveFailed = false;
  try {
    resolved = await invoke<TwitchStream | null>('resolve_stream_for_login', { login });
  } catch {
    resolveFailed = true;
  }

  const resolvedLive: boolean | undefined =
    typeof resolved?.is_live === 'boolean' ? resolved.is_live : knownLive;
  if (resolvedLive === undefined) {
    return null;
  }
  const live = resolvedLive;

  const title = nonEmpty(resolved?.title);
  const category = nonEmpty(resolved?.game_name);
  const viewers = resolved?.is_live === true ? resolved.viewer_count : undefined;
  const startedAt = resolved?.is_live === true ? nonEmpty(resolved?.started_at) : undefined;
  const broadcasterId = nonEmpty(resolved?.user_id) ?? nonEmpty(channelId);

  let recentVod: TabHoverVod | undefined;
  if (!live && broadcasterId) {
    try {
      const result = await invoke<[TwitchVideo[], string | null]>('get_user_videos', {
        userId: broadcasterId,
        sort: 'time',
        videoType: 'archive',
        limit: 1,
        cursor: null,
      });
      const [videos] = result ?? [];
      const latest = videos?.[0];
      if (latest && latest.status !== 'recording') {
        const formatted = vodThumbUrl(latest.thumbnail_url, 320, 180);
        const thumbnailUrl =
          formatted && !formatted.includes('404_processing') ? formatted : undefined;
        recentVod = {
          title: latest.title,
          duration: latest.duration,
          length_seconds: latest.length_seconds,
          createdAt: latest.created_at,
          thumbnailUrl,
        };
      }
    } catch {
      recentVod = undefined;
    }
  }

  if (resolveFailed && !recentVod) {
    return null;
  }

  return {
    live,
    title,
    category,
    viewers,
    startedAt,
    recentVod,
    fetchedAt: Date.now(),
  };
}

async function fetchProviderHover(
  provider: ProviderId,
  channel: string,
): Promise<TabHoverDetails | null> {
  let meta: TwitchStream | null = null;
  try {
    meta = await invoke<TwitchStream | null>('provider_channel_meta', { provider, channel });
  } catch {
    return null;
  }
  if (!meta) return null;

  const live = Boolean(meta.is_live);
  return {
    live,
    title: nonEmpty(meta.title),
    category: nonEmpty(meta.game_name),
    viewers: live ? meta.viewer_count : undefined,
    startedAt: live ? nonEmpty(meta.started_at) : undefined,
    thumbnailUrl: live ? nonEmpty(meta.thumbnail_url) : undefined,
    fetchedAt: Date.now(),
  };
}

export function prefetchTabHover(
  provider: ProviderId,
  channel: string,
  opts: PrefetchTabHoverOptions = {},
): Promise<TabHoverDetails | null> {
  const { knownLive } = opts;
  const cached = getCachedTabHover(provider, channel, knownLive);
  if (cached) return Promise.resolve(cached);

  const key = makeKey(provider, channel);
  const inflightKey = `${key}:${knownLive === true ? 'live' : knownLive === false ? 'off' : 'unk'}`;
  const existingInflight = inflight.get(inflightKey);
  if (existingInflight) return existingInflight;

  const seq = (fetchSeq.get(key) ?? 0) + 1;
  fetchSeq.set(key, seq);

  const promise: Promise<TabHoverDetails | null> = (
    provider === 'twitch' ? fetchTwitchHover(channel, opts) : fetchProviderHover(provider, channel)
  )
    .then((details) => {
      if (details && fetchSeq.get(key) === seq) {
        setCacheEntry(key, details, knownLive);
      }
      return details;
    })
    .finally(() => {
      if (inflight.get(inflightKey) === promise) {
        inflight.delete(inflightKey);
      }
    });

  inflight.set(inflightKey, promise);
  return promise;
}

export function clearTabHoverCache(): void {
  cache.clear();
  inflight.clear();
  fetchSeq.clear();
  notify();
}
