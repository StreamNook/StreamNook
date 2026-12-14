/**
 * Unit tests for streamQueueStore: key normalization, YouTube durable identity,
 * listener synchronization, queue mutations, and MultiNook/Solo playNow routing.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { QueuedStream, StreamQueueSettings, TwitchStream } from '../types';

const invoke = vi.fn();
const listeners = new Map<string, (event: { payload: unknown }) => void>();
const listen = vi.fn((event: string, cb: (event: { payload: unknown }) => void) => {
  listeners.set(event, cb);
  return Promise.resolve(() => {
    listeners.delete(event);
  });
});

vi.mock('@tauri-apps/api/core', () => ({ invoke: (...a: unknown[]) => invoke(...a) }));
vi.mock('@tauri-apps/api/event', () => ({
  listen: (event: string, cb: (event: { payload: unknown }) => void) => listen(event, cb),
}));

const appState = {
  currentStream: null as TwitchStream | null,
  currentMediaType: null as 'live' | 'video' | 'clip' | null,
  vodPlayback: null as unknown,
  offlineRoom: null as unknown,
  addToast: vi.fn(),
  startStream: vi.fn().mockResolvedValue(undefined),
};

vi.mock('./AppStore', () => ({
  useAppStore: Object.assign(vi.fn(), {
    getState: () => appState,
    setState: vi.fn((fn: unknown) => {
      if (typeof fn === 'function') Object.assign(appState, (fn as (s: typeof appState) => Partial<typeof appState>)(appState));
      else Object.assign(appState, fn);
    }),
    subscribe: vi.fn(),
  }),
}));

import {
  initStreamQueueListener,
  isChannelQueued,
  isCurrentlyPlayingSoloStream,
  isMobilePlayableQueueProvider,
  isPlayableQueueProvider,
  queuedFromStream,
  queuedStreamKey,
  registerMultiNookPlayNowHook,
  useStreamQueueStore,
} from './streamQueueStore';

function makeStream(over: Partial<TwitchStream> = {}): TwitchStream {
  return {
    id: '1',
    user_id: '100',
    user_name: 'Shroud',
    user_login: 'shroud',
    title: 'Playing',
    viewer_count: 5000,
    game_name: 'VALORANT',
    thumbnail_url: '',
    started_at: '2026-12-10T00:00:00Z',
    is_live: true,
    ...over,
  };
}

function makeSettings(over: Partial<StreamQueueSettings> = {}): StreamQueueSettings {
  return {
    items: [],
    advance_on_offline: true,
    advance_on_category_change: false,
    skip_offline: true,
    ...over,
  };
}

beforeEach(() => {
  invoke.mockReset();
  listen.mockClear();
  listeners.clear();
  appState.currentStream = null;
  appState.currentMediaType = null;
  appState.vodPlayback = null;
  appState.offlineRoom = null;
  appState.addToast.mockReset();
  appState.startStream.mockReset().mockResolvedValue(undefined);
  registerMultiNookPlayNowHook(null);
  useStreamQueueStore.setState({
    items: [],
    advance_on_offline: true,
    advance_on_category_change: false,
    skip_offline: true,
    statusByKey: {},
    loadingStatus: false,
    isOpen: false,
  });
});

afterEach(() => {
  registerMultiNookPlayNowHook(null);
});

describe('streamQueueStore helpers', () => {
  it('validates playable and mobile-playable providers', () => {
    expect(isPlayableQueueProvider('twitch')).toBe(true);
    expect(isPlayableQueueProvider('kick')).toBe(true);
    expect(isPlayableQueueProvider('youtube')).toBe(true);
    expect(isPlayableQueueProvider('tiktok')).toBe(true);
    expect(isPlayableQueueProvider('rumble')).toBe(false);
    expect(isPlayableQueueProvider('x')).toBe(false);

    expect(isMobilePlayableQueueProvider('twitch')).toBe(true);
    expect(isMobilePlayableQueueProvider('kick')).toBe(true);
    expect(isMobilePlayableQueueProvider('youtube')).toBe(false);
    expect(isMobilePlayableQueueProvider('tiktok')).toBe(false);
  });

  it('stores YouTube channels by durable UC channel ID and matches both video and UC rows', () => {
    const ytStream = makeStream({
      provider: 'youtube',
      user_id: 'UCdurable12345678901234',
      user_login: 'dQw4w9WgXcQ',
      user_name: 'Creator',
    });
    const queued = queuedFromStream(ytStream);
    expect(queued.provider).toBe('youtube');
    expect(queued.login).toBe('UCdurable12345678901234');
    expect(queuedStreamKey(queued)).toBe('youtube:UCdurable12345678901234');

    expect(isChannelQueued([queued], ytStream)).toBe(true);
    expect(
      isChannelQueued([queued], {
        provider: 'youtube',
        user_id: 'UCdurable12345678901234',
        user_login: 'anotherVid1',
      }),
    ).toBe(true);
  });

  it('detects currently playing solo live stream', () => {
    const shroud = makeStream({ user_login: 'shroud' });
    appState.currentStream = shroud;
    appState.currentMediaType = 'live';
    expect(isCurrentlyPlayingSoloStream(shroud)).toBe(true);
    expect(isCurrentlyPlayingSoloStream(makeStream({ user_login: 'tarik' }))).toBe(false);
    appState.vodPlayback = { id: 'v1' };
    expect(isCurrentlyPlayingSoloStream(shroud)).toBe(false);
  });
});

describe('streamQueueStore commands and events', () => {
  it('syncs on boot and reacts to stream-queue://changed events', async () => {
    const initial = makeSettings({
      items: [{ provider: 'twitch', login: 'shroud', userName: 'Shroud' }],
    });
    invoke.mockResolvedValueOnce(initial);

    const stop = initStreamQueueListener();
    await vi.waitFor(() => {
      expect(useStreamQueueStore.getState().items).toHaveLength(1);
    });
    expect(invoke).toHaveBeenCalledWith('stream_queue_get');

    const cb = listeners.get('stream-queue://changed');
    expect(cb).toBeDefined();
    cb?.({
      payload: makeSettings({
        items: [
          { provider: 'twitch', login: 'shroud' },
          { provider: 'kick', login: 'xqc' },
        ],
        advance_on_category_change: true,
      }),
    });

    expect(useStreamQueueStore.getState().items).toHaveLength(2);
    expect(useStreamQueueStore.getState().advance_on_category_change).toBe(true);
    stop();
  });

  it('routes playNow through MultiNook hook first and falls through to solo startStream when unhandled', async () => {
    const item: QueuedStream = { provider: 'twitch', login: 'shroud', userName: 'Shroud' };
    const hook = vi.fn().mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    registerMultiNookPlayNowHook(hook);

    useStreamQueueStore.setState({ isOpen: true });
    await useStreamQueueStore.getState().playNow(item);
    expect(hook).toHaveBeenCalledWith(item, 'shroud');
    expect(appState.startStream).not.toHaveBeenCalled();
    expect(useStreamQueueStore.getState().isOpen).toBe(false);

    const popped = makeStream({ user_login: 'shroud' });
    invoke.mockResolvedValueOnce(popped);
    await useStreamQueueStore.getState().playNow(item);
    expect(invoke).toHaveBeenCalledWith('stream_queue_pop_next', {
      excludeKeys: [],
      forceKey: 'shroud',
    });
    expect(appState.startStream).toHaveBeenCalledWith('shroud', popped);
  });

  it('reorders optimistically via moveItem and calls stream_queue_reorder', async () => {
    const items: QueuedStream[] = [
      { provider: 'twitch', login: 'a' },
      { provider: 'kick', login: 'b' },
    ];
    useStreamQueueStore.setState({ items });
    invoke.mockResolvedValueOnce(makeSettings({ items: [items[1], items[0]] }));

    await useStreamQueueStore.getState().moveItem(1, -1);
    expect(invoke).toHaveBeenCalledWith('stream_queue_reorder', {
      orderedKeys: ['kick:b', 'a'],
    });
    expect(useStreamQueueStore.getState().items.map((i) => i.login)).toEqual(['b', 'a']);
  });

  it('drops stale out-of-order refreshStatus responses', async () => {
    useStreamQueueStore.setState({
      items: [{ provider: 'twitch', login: 'shroud', userName: 'Shroud' }],
    });

    let resolveFirst!: (rows: unknown[]) => void;
    let resolveSecond!: (rows: unknown[]) => void;
    invoke
      .mockImplementationOnce(() => new Promise((r) => { resolveFirst = r; }))
      .mockImplementationOnce(() => new Promise((r) => { resolveSecond = r; }));

    const first = useStreamQueueStore.getState().refreshStatus();
    const second = useStreamQueueStore.getState().refreshStatus();

    resolveSecond([{ key: 'shroud', isLive: true, viewerCount: 9001, gameName: 'CS2' }]);
    await second;
    expect(useStreamQueueStore.getState().statusByKey.shroud?.viewerCount).toBe(9001);

    resolveFirst([{ key: 'shroud', isLive: false, viewerCount: 0, gameName: 'Old' }]);
    await first;
    expect(useStreamQueueStore.getState().statusByKey.shroud?.viewerCount).toBe(9001);
    expect(useStreamQueueStore.getState().statusByKey.shroud?.isLive).toBe(true);
  });
});
