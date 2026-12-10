import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));
vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async () => () => {}),
  emit: vi.fn(async () => {}),
}));

import { invoke } from '@tauri-apps/api/core';
import type { ChannelState, TwitchStream, TwitchVideo } from '../types';
import { useChannelStateStore } from '../stores/channelStateStore';
import {
  clearTabHoverCache,
  getCachedTabHover,
  hasTabHoverError,
  prefetchTabHover,
  twitchPreviewUrl,
} from './tabHoverCache';

function makeStream(overrides: Partial<TwitchStream> = {}): TwitchStream {
  return {
    id: 'stream-1',
    user_id: '42',
    user_name: 'Kathi',
    user_login: 'kathi',
    title: 'Late night stream',
    viewer_count: 1200,
    game_name: 'Just Chatting',
    thumbnail_url: 'https://example.com/live.jpg',
    started_at: '2026-12-10T10:00:00Z',
    is_live: true,
    ...overrides,
  };
}

function makeVideo(overrides: Partial<TwitchVideo> = {}): TwitchVideo {
  return {
    id: 'vod-1',
    user_id: '42',
    user_login: 'kathi',
    user_name: 'Kathi',
    title: 'Yesterday marathon',
    description: '',
    created_at: '2026-12-09T18:00:00Z',
    published_at: '2026-12-09T18:00:00Z',
    url: 'https://twitch.tv/videos/1',
    thumbnail_url: 'https://vod.example.com/thumb-%{width}x%{height}.jpg',
    viewable: 'public',
    view_count: 500,
    language: 'en',
    type: 'archive',
    duration: '2h15m30s',
    length_seconds: 8130,
    status: 'recorded',
    ...overrides,
  };
}

function makeChannelState(overrides: Partial<ChannelState> = {}): ChannelState {
  return {
    login: 'kathi',
    channel_id: '42',
    viewer_count: 950,
    started_at: '2026-12-10T10:00:00Z',
    title: 'Mounted live title',
    game_name: 'Art',
    tags: null,
    viewers_at: 1000,
    points: null,
    points_at: null,
    bits: null,
    bits_at: null,
    pinned: [],
    pinned_at: null,
    collab: null,
    shared_chat: null,
    collab_at: null,
    relationship: null,
    relationship_at: null,
    charity: null,
    charity_at: null,
    ...overrides,
  };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('tabHoverCache', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-10T12:00:00Z'));
    vi.mocked(invoke).mockReset();
    clearTabHoverCache();
    useChannelStateStore.setState({ channels: new Map() });
  });

  afterEach(() => {
    clearTabHoverCache();
    useChannelStateStore.setState({ channels: new Map() });
    vi.useRealTimers();
  });

  it('caches for 60s and refreshes after TTL expires', async () => {
    vi.mocked(invoke).mockResolvedValueOnce(makeStream({ title: 'First title' }));
    const first = await prefetchTabHover('twitch', 'Kathi', { knownLive: true });
    expect(first?.title).toBe('First title');
    expect(invoke).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(59_000);
    const second = await prefetchTabHover('twitch', 'kathi', { knownLive: true });
    expect(second?.title).toBe('First title');
    expect(invoke).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(1_000);
    vi.mocked(invoke).mockResolvedValueOnce(makeStream({ title: 'Refreshed title' }));
    const third = await prefetchTabHover('twitch', 'kathi', { knownLive: true });
    expect(third?.title).toBe('Refreshed title');
    expect(invoke).toHaveBeenCalledTimes(2);
  });

  it('invalidates cached entry within 60s when liveness flips between live and offline', async () => {
    vi.mocked(invoke).mockResolvedValueOnce(makeStream({ title: 'Live now', is_live: true }));
    const liveRes = await prefetchTabHover('twitch', 'kathi', { knownLive: true });
    expect(liveRes?.live).toBe(true);
    expect(getCachedTabHover('twitch', 'kathi', true)).not.toBeNull();

    expect(getCachedTabHover('twitch', 'kathi', false)).toBeNull();

    vi.mocked(invoke)
      .mockResolvedValueOnce(makeStream({ title: 'Last stream', is_live: false }))
      .mockResolvedValueOnce([[makeVideo()], null]);
    const offRes = await prefetchTabHover('twitch', 'kathi', { knownLive: false });
    expect(offRes?.live).toBe(false);
    expect(offRes?.recentVod?.title).toBe('Yesterday marathon');
    expect(invoke).toHaveBeenCalledTimes(3);

    vi.mocked(invoke).mockResolvedValueOnce(makeStream({ title: 'Back live', is_live: true }));
    const liveAgain = await prefetchTabHover('twitch', 'kathi', { knownLive: true });
    expect(liveAgain?.live).toBe(true);
    expect(liveAgain?.title).toBe('Back live');
  });

  it('deduplicates concurrent in-flight fetches and prevents stale liveness-flip race overwrites', async () => {
    const firstDef = deferred<TwitchStream | null>();
    vi.mocked(invoke).mockReturnValueOnce(firstDef.promise);

    const p1 = prefetchTabHover('twitch', 'kathi', { knownLive: false });
    const p2 = prefetchTabHover('twitch', 'kathi', { knownLive: false });
    expect(p1).toBe(p2);
    expect(invoke).toHaveBeenCalledTimes(1);

    const secondDef = deferred<TwitchStream | null>();
    vi.mocked(invoke).mockReturnValueOnce(secondDef.promise);
    const pLive = prefetchTabHover('twitch', 'kathi', { knownLive: true });
    expect(invoke).toHaveBeenCalledTimes(2);

    secondDef.resolve(makeStream({ title: 'Newer live state', is_live: true }));
    await pLive;
    expect(getCachedTabHover('twitch', 'kathi', true)?.title).toBe('Newer live state');

    firstDef.resolve(makeStream({ title: 'Older offline state', is_live: false, user_id: '' }));
    await p1;

    expect(getCachedTabHover('twitch', 'kathi', true)?.title).toBe('Newer live state');
  });

  it('enforces 64-entry true LRU eviction order after hit-promotion', async () => {
    for (let i = 0; i < 64; i += 1) {
      vi.mocked(invoke).mockResolvedValueOnce(makeStream({ user_login: `ch${i}`, title: `T${i}` }));
      await prefetchTabHover('twitch', `ch${i}`, { knownLive: true });
    }

    expect(getCachedTabHover('twitch', 'ch0', true)?.title).toBe('T0');

    vi.mocked(invoke).mockResolvedValueOnce(makeStream({ user_login: 'ch64', title: 'T64' }));
    await prefetchTabHover('twitch', 'ch64', { knownLive: true });

    expect(getCachedTabHover('twitch', 'ch0', true)?.title).toBe('T0');
    expect(getCachedTabHover('twitch', 'ch1', true)).toBeNull();
    expect(getCachedTabHover('twitch', 'ch64', true)?.title).toBe('T64');
  });

  it('keys YouTube channels case-sensitively and lowercases Twitch live preview URLs', async () => {
    vi.mocked(invoke)
      .mockResolvedValueOnce(makeStream({ title: 'Upper YT', is_live: true }))
      .mockResolvedValueOnce(makeStream({ title: 'Lower YT', is_live: true }));

    await prefetchTabHover('youtube', 'UCabcDEF');
    await prefetchTabHover('youtube', 'UCabcdef');

    expect(getCachedTabHover('youtube', 'UCabcDEF')?.title).toBe('Upper YT');
    expect(getCachedTabHover('youtube', 'UCabcdef')?.title).toBe('Lower YT');
    expect(twitchPreviewUrl('KaThI', 12345)).toBe(
      'https://static-cdn.jtvnw.net/previews-ttv/live_user_kathi-440x248.jpg?sn=12345',
    );
  });

  it('calls get_user_videos with exact args, skips recording VODs, omits 404_processing thumbs, and supports signed-out fallback', async () => {
    vi.mocked(invoke)
      .mockRejectedValueOnce(new Error('Not signed in'))
      .mockResolvedValueOnce([[makeVideo({ thumbnail_url: 'https://vod.example.com/a-%{width}x%{height}.jpg' })], null]);

    const res = await prefetchTabHover('twitch', 'kathi', {
      channelId: '999',
      knownLive: false,
    });
    expect(invoke).toHaveBeenNthCalledWith(2, 'get_user_videos', {
      userId: '999',
      sort: 'time',
      videoType: 'archive',
      limit: 1,
      cursor: null,
    });
    expect(res?.live).toBe(false);
    expect(res?.recentVod).toEqual({
      title: 'Yesterday marathon',
      duration: '2h15m30s',
      length_seconds: 8130,
      createdAt: '2026-12-09T18:00:00Z',
      thumbnailUrl: 'https://vod.example.com/a-320x180.jpg',
    });

    clearTabHoverCache();
    vi.mocked(invoke)
      .mockResolvedValueOnce(makeStream({ is_live: false, user_id: '77' }))
      .mockResolvedValueOnce([[makeVideo({ status: 'recording' })], null]);
    const recRes = await prefetchTabHover('twitch', 'kathi', { knownLive: false });
    expect(recRes?.recentVod).toBeUndefined();

    clearTabHoverCache();
    vi.mocked(invoke)
      .mockResolvedValueOnce(makeStream({ is_live: false, user_id: '77' }))
      .mockResolvedValueOnce([
        [makeVideo({ thumbnail_url: 'https://vod-secure.twitch.tv/_404/404_processing_320x180.png' })],
        null,
      ]);
    const procRes = await prefetchTabHover('twitch', 'kathi', { knownLive: false });
    expect(procRes?.recentVod?.thumbnailUrl).toBeUndefined();
  });

  it('handles is_live null honestly without dummy viewers or false offline caching', async () => {
    vi.mocked(invoke).mockResolvedValueOnce(
      makeStream({
        is_live: null as unknown as boolean,
        viewer_count: 0,
        started_at: '2026-12-10T10:00:00Z',
        title: 'Channel title',
      }),
    );
    const liveKnown = await prefetchTabHover('twitch', 'kathi', { knownLive: true });
    expect(liveKnown?.live).toBe(true);
    expect(liveKnown?.viewers).toBeUndefined();
    expect(liveKnown?.startedAt).toBeUndefined();
    expect(liveKnown?.title).toBe('Channel title');

    clearTabHoverCache();
    vi.mocked(invoke).mockResolvedValueOnce(
      makeStream({
        is_live: null as unknown as boolean,
        viewer_count: 0,
      }),
    );
    const unknownRes = await prefetchTabHover('twitch', 'kathi');
    expect(unknownRes).toBeNull();
    expect(getCachedTabHover('twitch', 'kathi')).toBeNull();

    clearTabHoverCache();
    vi.mocked(invoke).mockRejectedValueOnce(new Error('OAuth required'));
    const signedOutUnknown = await prefetchTabHover('twitch', 'kathi');
    expect(signedOutUnknown).toBeNull();
    expect(getCachedTabHover('twitch', 'kathi')).toBeNull();
  });

  it('uses zero-IPC fast path for mounted live Twitch channels with started_at and title', async () => {
    useChannelStateStore.setState({
      channels: new Map([['kathi', makeChannelState()]]),
    });

    const res = await prefetchTabHover('twitch', 'Kathi', { knownLive: true });
    expect(invoke).not.toHaveBeenCalled();
    expect(res).toMatchObject({
      live: true,
      title: 'Mounted live title',
      category: 'Art',
      viewers: 950,
      startedAt: '2026-12-10T10:00:00Z',
    });
  });

  it('fetches non-Twitch metadata, omits offline YouTube thumbnails, and does not cache IPC errors', async () => {
    vi.mocked(invoke).mockResolvedValueOnce(
      makeStream({
        provider: 'youtube',
        is_live: false,
        title: 'Ended video',
        game_name: 'Gaming',
        thumbnail_url: 'https://i.ytimg.com/vi/abc/hqdefault.jpg',
        viewer_count: 0,
      }),
    );
    const ytOffline = await prefetchTabHover('youtube', 'UCabcDEF');
    expect(invoke).toHaveBeenCalledWith('provider_channel_meta', {
      provider: 'youtube',
      channel: 'UCabcDEF',
    });
    expect(ytOffline?.live).toBe(false);
    expect(ytOffline?.thumbnailUrl).toBeUndefined();
    expect(ytOffline?.viewers).toBeUndefined();
    expect(ytOffline?.title).toBe('Ended video');

    vi.mocked(invoke).mockRejectedValueOnce(new Error('network error'));
    const errRes = await prefetchTabHover('kick', 'xqc');
    expect(errRes).toBeNull();
    expect(getCachedTabHover('kick', 'xqc')).toBeNull();

    vi.mocked(invoke).mockResolvedValueOnce(
      makeStream({
        provider: 'kick',
        is_live: true,
        title: 'Kick live',
        viewer_count: 5400,
        thumbnail_url: 'https://kick.example.com/thumb.jpg',
      }),
    );
    const retryRes = await prefetchTabHover('kick', 'xqc');
    expect(retryRes?.live).toBe(true);
    expect(retryRes?.thumbnailUrl).toBe('https://kick.example.com/thumb.jpg');
    expect(retryRes?.viewers).toBe(5400);
  });

  it('caches fresh IPC result that disagrees with stale knownLive without refetch thrashing, while invalidating on real liveness flip', async () => {
    vi.mocked(invoke)
      .mockResolvedValueOnce(makeStream({ is_live: false, user_id: '42', title: 'Ended stream' }))
      .mockResolvedValueOnce([[makeVideo()], null]);

    const first = await prefetchTabHover('twitch', 'kathi', { knownLive: true });
    expect(first?.live).toBe(false);
    expect(first?.recentVod?.title).toBe('Yesterday marathon');
    expect(invoke).toHaveBeenCalledTimes(2);

    const second = await prefetchTabHover('twitch', 'kathi', { knownLive: true });
    expect(second).toEqual(first);
    expect(invoke).toHaveBeenCalledTimes(2);
    expect(getCachedTabHover('twitch', 'kathi', true)?.live).toBe(false);

    vi.mocked(invoke)
      .mockResolvedValueOnce(makeStream({ user_login: 'suki', is_live: false, user_id: '' }));
    const offSuki = await prefetchTabHover('twitch', 'suki', { knownLive: false });
    expect(offSuki?.live).toBe(false);
    expect(invoke).toHaveBeenCalledTimes(3);

    expect(getCachedTabHover('twitch', 'suki', true)).toBeNull();
    vi.mocked(invoke).mockResolvedValueOnce(
      makeStream({ user_login: 'suki', is_live: true, title: 'Suki went live' }),
    );
    const liveSuki = await prefetchTabHover('twitch', 'suki', { knownLive: true });
    expect(liveSuki?.live).toBe(true);
    expect(liveSuki?.title).toBe('Suki went live');
    expect(invoke).toHaveBeenCalledTimes(4);
  });

  it('resolves two concurrent deduplicated prefetchTabHover calls and populates cache', async () => {
    const req = deferred<TwitchStream | null>();
    vi.mocked(invoke).mockReturnValueOnce(req.promise);

    const p1 = prefetchTabHover('twitch', 'kathi', { knownLive: true });
    const p2 = prefetchTabHover('twitch', 'kathi', { knownLive: true });
    expect(p1).toBe(p2);
    expect(invoke).toHaveBeenCalledTimes(1);

    req.resolve(makeStream({ title: 'Deduped live title', is_live: true }));
    const [r1, r2] = await Promise.all([p1, p2]);
    expect(r1?.title).toBe('Deduped live title');
    expect(r2).toEqual(r1);
    expect(getCachedTabHover('twitch', 'kathi', true)?.title).toBe('Deduped live title');
  });

  it('calls resolve_stream_for_login and get_user_videos concurrently for offline Twitch tabs with channelId', async () => {
    const resolveDef = deferred<TwitchStream | null>();
    const videosDef = deferred<[TwitchVideo[], string | null]>();
    const calls: string[] = [];

    vi.mocked(invoke).mockImplementation((cmd) => {
      calls.push(String(cmd));
      if (cmd === 'resolve_stream_for_login') return resolveDef.promise;
      if (cmd === 'get_user_videos') return videosDef.promise;
      return Promise.resolve(null);
    });

    const pending = prefetchTabHover('twitch', 'kathi', {
      channelId: '42',
      knownLive: false,
    });

    expect(calls).toEqual(['resolve_stream_for_login', 'get_user_videos']);

    resolveDef.resolve(makeStream({ is_live: false, user_id: '42', title: 'Last stream' }));
    videosDef.resolve([[makeVideo()], null]);
    const res = await pending;
    expect(res?.live).toBe(false);
    expect(res?.recentVod?.title).toBe('Yesterday marathon');
  });

  it('tracks a 10s negative error cooldown when an unknown tab fetch fails', async () => {
    vi.mocked(invoke).mockRejectedValueOnce(new Error('network down'));
    const res = await prefetchTabHover('kick', 'brokenchan');
    expect(res).toBeNull();
    expect(hasTabHoverError('kick', 'brokenchan')).toBe(true);

    vi.advanceTimersByTime(9_999);
    expect(hasTabHoverError('kick', 'brokenchan')).toBe(true);

    vi.advanceTimersByTime(1);
    expect(hasTabHoverError('kick', 'brokenchan')).toBe(false);
  });

  it('bypasses knownLiveAtError cooldown immediately when knownLive changes', async () => {
    vi.mocked(invoke).mockRejectedValueOnce(new Error('unknown failure'));
    expect(await prefetchTabHover('kick', 'flipchan')).toBeNull();
    expect(hasTabHoverError('kick', 'flipchan', undefined)).toBe(true);
    expect(hasTabHoverError('kick', 'flipchan', true)).toBe(false);
    expect(hasTabHoverError('kick', 'flipchan', false)).toBe(false);

    clearTabHoverCache();
    vi.mocked(invoke)
      .mockRejectedValueOnce(new Error('offline failure'))
      .mockResolvedValueOnce([[], null]);
    expect(await prefetchTabHover('twitch', 'flipchan', { channelId: '42', knownLive: false })).toBeNull();
    expect(hasTabHoverError('twitch', 'flipchan', false)).toBe(true);
    expect(hasTabHoverError('twitch', 'flipchan', true)).toBe(false);
  });

  it('drops prefetched recentVod when parallel offline Twitch fetch resolves as live', async () => {
    const resolveDef = deferred<TwitchStream | null>();
    const videosDef = deferred<[TwitchVideo[], string | null]>();

    vi.mocked(invoke).mockImplementation((cmd) => {
      if (cmd === 'resolve_stream_for_login') return resolveDef.promise;
      if (cmd === 'get_user_videos') return videosDef.promise;
      return Promise.resolve(null);
    });

    const pending = prefetchTabHover('twitch', 'kathi', {
      channelId: '42',
      knownLive: false,
    });

    resolveDef.resolve(makeStream({ is_live: true, user_id: '42', title: 'Just went live' }));
    videosDef.resolve([[makeVideo()], null]);
    const res = await pending;
    expect(res?.live).toBe(true);
    expect(res?.title).toBe('Just went live');
    expect(res?.recentVod).toBeUndefined();
  });
});
