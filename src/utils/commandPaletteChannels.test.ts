// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { t } from '../i18n';

const storageBacking = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (k: string) => storageBacking.get(k) ?? null,
    setItem: (k: string, v: string) => {
      storageBacking.set(k, String(v));
    },
    removeItem: (k: string) => {
      storageBacking.delete(k);
    },
    clear: () => {
      storageBacking.clear();
    },
  },
});

const mocks = vi.hoisted(() => ({
  invoke: vi.fn(),
  followed: [] as unknown[],
  liveByKey: {} as Record<string, unknown>,
  settings: {} as Record<string, unknown>,
  startStream: vi.fn(),
  startOfflineChat: vi.fn(),
  toggleHome: vi.fn(),
  addToast: vi.fn(),
  isHomeActive: false,
  isMainWindow: false,
  openStreamInMultiNook: vi.fn(),
}));

vi.mock('@tauri-apps/api/core', () => ({
  Channel: class MockChannel<T> {
    onmessage: ((msg: T) => void) | null = null;
  },
  invoke: (...a: unknown[]) => mocks.invoke(...a) ?? Promise.resolve(undefined),
}));
vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async () => () => {}),
  emit: vi.fn(async () => {}),
}));
vi.mock('../stores/AppStore', () => ({
  useAppStore: {
    getState: () => ({
      currentStream: null,
      currentMediaType: null,
      followedStreams: mocks.followed,
      currentUser: null,
      settings: mocks.settings,
      isHomeActive: mocks.isHomeActive,
      startStream: mocks.startStream,
      startOfflineChat: mocks.startOfflineChat,
      toggleHome: mocks.toggleHome,
      addToast: mocks.addToast,
    }),
  },
  clipSourceOf: vi.fn(),
}));
vi.mock('../stores/followsStore', () => ({
  useFollowsStore: {
    getState: () => ({
      liveByKey: mocks.liveByKey,
    }),
  },
}));
vi.mock('../stores/multiNookStore', () => ({ usemultiNookStore: { getState: () => ({}) } }));
vi.mock('../stores/chatDockStore', () => ({
  chatKey: vi.fn(),
  dockView: vi.fn(),
  setDockPanelOpen: vi.fn(),
  showDockedChat: vi.fn(),
  useChatDockStore: { getState: () => ({}) },
}));
vi.mock('../keybindings/chatModController', () => ({ getChatModController: () => null }));
vi.mock('../keybindings/chatSearchController', () => ({ getChatSearchController: () => null }));
vi.mock('../keybindings/paneFocusController', () => ({ getPaneFocusController: () => null }));
vi.mock('./windowFullscreen', () => ({ exitPlayerFullscreen: vi.fn() }));
vi.mock('./platform', () => ({
  IS_MAC: false,
  IS_MOBILE: false,
  isMainWindow: () => mocks.isMainWindow,
}));
vi.mock('./openInMultiNook', () => ({
  openStreamInMultiNook: (...a: unknown[]) => mocks.openStreamInMultiNook(...a),
}));

import {
  channelDedupeKey,
  dedupePaletteItems,
  directChannelUrlItem,
  getFollowedItems,
  loadRecentChannels,
  pushRecentChannel,
  recentChannelToItem,
  searchAllChannels,
  searchTwitchChannels,
} from './commandPaletteSources';

const stream = (over: Record<string, unknown>) => ({
  id: '1',
  user_id: '26490481',
  user_login: 'summit1g',
  user_name: 'summit1g',
  title: 'WoW Classic grind',
  viewer_count: 8314,
  game_id: '',
  game_name: 'World of Warcraft',
  thumbnail_url: 'https://static-cdn.jtvnw.net/jtv_user_pictures/summit.png',
  started_at: '2026-12-04T14:00:00Z',
  broadcaster_type: 'partner',
  profile_image_url: 'https://static-cdn.jtvnw.net/jtv_user_pictures/summit.png',
  is_live: true,
  ...over,
});

beforeEach(() => {
  storageBacking.clear();
  mocks.invoke.mockReset();
  mocks.invoke.mockResolvedValue(undefined);
  mocks.followed = [];
  mocks.liveByKey = {};
  mocks.settings = {};
  mocks.startStream.mockReset();
  mocks.startOfflineChat.mockReset();
  mocks.toggleHome.mockReset();
  mocks.addToast.mockReset();
  mocks.isHomeActive = false;
  mocks.isMainWindow = false;
  mocks.openStreamInMultiNook.mockReset();
});

describe('channel rows', () => {
  it('a followed channel carries its live facts', () => {
    mocks.followed = [stream({})];
    const [row] = getFollowedItems(t);
    expect(row.channel).toEqual({
      login: 'summit1g',
      provider: 'twitch',
      live: true,
      viewers: 8314,
      game: 'World of Warcraft',
      streamTitle: 'WoW Classic grind',
      startedAt: '2026-12-04T14:00:00Z',
      verified: true,
      thumbnailUrl: 'https://static-cdn.jtvnw.net/jtv_user_pictures/summit.png',
    });
  });

  it('an offline search result keeps its last game and title, no viewers or start', async () => {
    mocks.invoke.mockImplementation(async (cmd: string) =>
      cmd === 'search_channels'
        ? [stream({ viewer_count: 0, is_live: false, started_at: '', broadcaster_type: 'affiliate', title: 'Last time' })]
        : undefined,
    );
    const [row] = await searchTwitchChannels('summit', t);
    expect(row.section).toBe('Streamers');
    expect(row.channel).toEqual({
      login: 'summit1g',
      provider: 'twitch',
      live: false,
      viewers: 0,
      game: 'World of Warcraft',
      streamTitle: 'Last time',
      startedAt: '',
      verified: false,
    });
  });

  it('a channel found both ways shows once, as the followed row', async () => {
    mocks.followed = [stream({})];
    mocks.invoke.mockImplementation(async (cmd: string) =>
      cmd === 'search_channels' ? [stream({}), stream({ user_id: '9', user_login: 'summit2g', user_name: 'summit2g' })] : undefined,
    );
    const searched = await searchTwitchChannels('summit', t);
    const rows = dedupePaletteItems([...getFollowedItems(t), ...searched]);
    expect(rows.map((r) => [r.section, r.title])).toEqual([
      ['Followed Channels', 'summit1g'],
      ['Streamers', 'summit2g'],
    ]);
  });

  it("keeps a chatter row beside the same person's channel row (it whispers)", () => {
    mocks.followed = [stream({})];
    const chatter = { id: 'chatter.26490481', section: 'Recent Chatters' as const, title: 'summit1g', twitchUserId: '26490481', run: () => {} };
    expect(dedupePaletteItems([...getFollowedItems(t), chatter])).toHaveLength(2);
  });

  it('merges liveByKey from followsStore while filtering out offline rows', () => {
    mocks.followed = [stream({})];
    mocks.liveByKey = {
      'kick:xqc': stream({
        provider: 'kick',
        user_id: '77',
        user_login: 'xqc',
        user_name: 'xQc',
        is_live: true,
        viewer_count: 15000,
      }),
      'kick:offlineguy': stream({
        provider: 'kick',
        user_id: '88',
        user_login: 'offlineguy',
        user_name: 'OfflineGuy',
        is_live: false,
        viewer_count: 0,
      }),
    };
    const items = getFollowedItems(t);
    expect(items.map((r) => [r.id, r.channel?.provider])).toEqual([
      ['stream.26490481', 'twitch'],
      ['stream.kick:xqc', 'kick'],
    ]);
    expect(items[1].twitchUserId).toBeUndefined();
    expect(items[1].channel?.channelId).toBeUndefined();
  });

  it('dedupes per-provider with makeKey and preserves case-sensitive YouTube IDs and YouTube-only channelId', () => {
    mocks.followed = [
      stream({ user_id: '100', user_login: 'xqc', user_name: 'xQc' }),
    ];
    mocks.liveByKey = {
      'kick:xqc': stream({ provider: 'kick', user_id: '999', user_login: 'xqc', user_name: 'xQc', is_live: true }),
      'youtube:AbCdEf12345': stream({
        provider: 'youtube',
        user_id: 'UC1234567890123456789012',
        user_login: 'AbCdEf12345',
        user_name: 'Creator A',
        is_live: true,
      }),
      'youtube:abcdef12345': stream({
        provider: 'youtube',
        user_id: 'UC9999999999999999999999',
        user_login: 'abcdef12345',
        user_name: 'Creator B',
        is_live: true,
      }),
    };
    const items = getFollowedItems(t);
    expect(dedupePaletteItems(items)).toHaveLength(4);
    expect(items[2].channel?.channelId).toBe('UC1234567890123456789012');
    expect(items[1].channel?.channelId).toBeUndefined();
    expect(items[0].channel?.channelId).toBeUndefined();
  });

  it('never falls back Twitch avatarUrl to a {width}x{height} thumbnail_url template', async () => {
    mocks.invoke.mockImplementation(async (cmd: string) =>
      cmd === 'search_channels'
        ? [
            stream({
              profile_image_url: '',
              thumbnail_url: 'https://static-cdn.jtvnw.net/previews-ttv/live_user_x-{width}x{height}.jpg',
            }),
          ]
        : undefined,
    );
    const [row] = await searchTwitchChannels('summit', t);
    expect(row.avatarUrl).toBeUndefined();
  });

  it('routes non-Twitch offline and recent channels through startStream, never startOfflineChat', async () => {
    mocks.invoke.mockImplementation(async (cmd: string) =>
      cmd === 'search_channels'
        ? [
            stream({
              provider: 'kick',
              user_id: '555',
              user_login: 'xqc',
              user_name: 'xQc',
              is_live: false,
              viewer_count: 0,
            }),
          ]
        : undefined,
    );
    const [kickOffline] = await searchTwitchChannels('xqc', t);
    await kickOffline.run();
    expect(mocks.startOfflineChat).not.toHaveBeenCalled();
    expect(mocks.startStream).toHaveBeenCalledWith('xqc', expect.objectContaining({ provider: 'kick' }));

    mocks.startStream.mockReset();
    const ytRecent = recentChannelToItem(
      {
        id: 'streamer.youtube:AbCdEf12345',
        title: 'Creator A',
        provider: 'youtube',
        login: 'AbCdEf12345',
        channelId: 'UC1234567890123456789012',
        verified: false,
      },
      t,
    );
    await ytRecent.run();
    expect(mocks.startOfflineChat).not.toHaveBeenCalled();
    expect(mocks.startStream).toHaveBeenCalledWith(
      'UC1234567890123456789012',
      expect.objectContaining({ provider: 'youtube' }),
    );

    mocks.startStream.mockReset();
    const malformedKickRecent = recentChannelToItem(
      {
        id: 'streamer.kick:xqc',
        title: 'xQc',
        provider: 'kick',
        login: 'xqc',
        channelId: 'UCmalformedNonYouTubeId',
        verified: false,
      },
      t,
    );
    expect(malformedKickRecent.channel?.channelId).toBeUndefined();
    await malformedKickRecent.run();
    expect(mocks.startStream).toHaveBeenCalledWith(
      'xqc',
      expect.objectContaining({ id: 'xqc', user_id: '', provider: 'kick' }),
    );
  });

  it('persists StoredRecentChannel snapshots and matches live followed rows via channelDedupeKey', async () => {
    mocks.invoke.mockImplementation(async (cmd: string) =>
      cmd === 'search_channels' ? [stream({ is_live: false, viewer_count: 0 })] : undefined,
    );
    const [searched] = await searchTwitchChannels('summit', t);
    pushRecentChannel(searched);
    const stored = loadRecentChannels();
    expect(stored).toHaveLength(1);
    expect(stored[0].id).toBe('streamer.26490481');

    const hydrated = recentChannelToItem(stored[0], t);
    mocks.followed = [stream({})];
    const [liveFollowed] = getFollowedItems(t);
    expect(channelDedupeKey(hydrated)).toBe(channelDedupeKey(liveFollowed));

    pushRecentChannel(liveFollowed);
    const afterUpgrade = loadRecentChannels();
    expect(afterUpgrade).toHaveLength(1);
    expect(afterUpgrade[0].id).toBe('stream.26490481');
  });

  it('filters hidden platforms via suggest_platforms_off and streams progressive merged batches in searchAllChannels', async () => {
    mocks.settings = { suggest_platforms_off: ['youtube', 'tiktok'] };
    const progressSnapshots: string[][] = [];

    mocks.invoke.mockImplementation(async (cmd: string, args: Record<string, unknown>) => {
      if (cmd !== 'search_platforms') return undefined;
      expect(args.query).toBe('xqc');
      expect(args.providers).toEqual(['twitch', 'kick']);
      const onBatch = args.onBatch as { onmessage: ((b: unknown) => void) | null };
      onBatch.onmessage?.({
        provider: 'kick',
        streams: [
          stream({
            provider: 'kick',
            user_id: '77',
            user_login: 'xqc',
            user_name: 'xQc',
            is_live: true,
            viewer_count: 24000,
          }),
        ],
        ranks: [0],
        error: null,
      });
      onBatch.onmessage?.({
        provider: 'twitch',
        streams: [
          stream({
            provider: 'twitch',
            user_id: '71092938',
            user_login: 'xqc',
            user_name: 'xQc',
            is_live: true,
            viewer_count: 32000,
          }),
        ],
        ranks: [0],
        error: null,
      });
      return undefined;
    });

    const finalRows = await searchAllChannels('xqc', t, (items) => {
      progressSnapshots.push(items.map((item) => item.id));
    });

    expect(mocks.invoke).toHaveBeenCalledWith(
      'search_platforms',
      expect.objectContaining({ query: 'xqc', providers: ['twitch', 'kick'] }),
    );
    expect(progressSnapshots).toEqual([
      ['streamer.kick:xqc'],
      ['streamer.71092938', 'streamer.kick:xqc'],
    ]);
    expect(finalRows.map((row) => [row.id, row.channel?.provider])).toEqual([
      ['streamer.71092938', 'twitch'],
      ['streamer.kick:xqc', 'kick'],
    ]);
  });

  it('builds direct URL jump rows and excludes reserved platform path segments', () => {
    const twitch = directChannelUrlItem('https://twitch.tv/shroud', t);
    expect(twitch?.title).toBe('Open shroud on Twitch');
    expect(twitch?.exactNames).toEqual(['https://twitch.tv/shroud']);
    expect(twitch?.icon).toEqual({ kind: 'provider', provider: 'twitch' });

    const kick = directChannelUrlItem('https://kick.com/xqc', t);
    expect(kick?.title).toBe('Open xqc on Kick');

    const yt = directChannelUrlItem('https://youtube.com/@MrBeast', t);
    expect(yt?.title).toBe('Open @MrBeast on YouTube');

    const tt = directChannelUrlItem('https://www.tiktok.com/@some.creator/live', t);
    expect(tt?.title).toBe('Open some.creator on TikTok');

    expect(directChannelUrlItem('https://twitch.tv/directory', t)).toBeNull();
    expect(directChannelUrlItem('https://twitch.tv/videos', t)).toBeNull();
    expect(directChannelUrlItem('https://kick.com/categories', t)).toBeNull();
  });

  it('gates onAddToMultiNook on live && isMainWindow()', () => {
    mocks.followed = [stream({})];
    mocks.isMainWindow = false;
    expect(getFollowedItems(t)[0].channel?.onAddToMultiNook).toBeUndefined();

    mocks.isMainWindow = true;
    const item = getFollowedItems(t)[0];
    expect(typeof item.channel?.onAddToMultiNook).toBe('function');
    item.channel?.onAddToMultiNook?.();
    expect(mocks.openStreamInMultiNook).toHaveBeenCalledTimes(1);
  });
});
