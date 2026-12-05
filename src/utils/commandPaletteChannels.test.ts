// @vitest-environment node
// SN-758: the palette's channel rows. Followed and searched channels carry what
// the rich row draws (live, viewers, game, title, start, partner), and one
// channel found both ways shows once, as the followed row.
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ invoke: vi.fn(), followed: [] as unknown[] }));

// Always a promise: logService's flush timer can call invoke after the mocks are reset.
vi.mock('@tauri-apps/api/core', () => ({ invoke: (...a: unknown[]) => mocks.invoke(...a) ?? Promise.resolve(undefined) }));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => {}), emit: vi.fn(async () => {}) }));
vi.mock('../stores/AppStore', () => ({
  useAppStore: {
    getState: () => ({
      currentStream: null,
      currentMediaType: null,
      followedStreams: mocks.followed,
      currentUser: null,
      settings: {},
    }),
  },
  clipSourceOf: vi.fn(),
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
vi.mock('./platform', () => ({ IS_MAC: false, IS_MOBILE: false }));

import { dedupePaletteItems, getFollowedItems, searchTwitchChannels } from './commandPaletteSources';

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
  mocks.invoke.mockReset();
  mocks.invoke.mockResolvedValue(undefined);
  mocks.followed = [];
});

describe('channel rows', () => {
  it('a followed channel carries its live facts', () => {
    mocks.followed = [stream({})];
    const [row] = getFollowedItems();
    expect(row.channel).toEqual({
      login: 'summit1g',
      live: true,
      viewers: 8314,
      game: 'World of Warcraft',
      streamTitle: 'WoW Classic grind',
      startedAt: '2026-12-04T14:00:00Z',
      verified: true,
    });
  });

  it('an offline search result keeps its last game and title, no viewers or start', async () => {
    mocks.invoke.mockImplementation(async (cmd: string) =>
      cmd === 'search_channels'
        ? [stream({ viewer_count: 0, is_live: false, started_at: '', broadcaster_type: 'affiliate', title: 'Last time' })]
        : undefined,
    );
    const [row] = await searchTwitchChannels('summit');
    expect(row.section).toBe('Streamers');
    expect(row.channel).toEqual({
      login: 'summit1g',
      live: false,
      viewers: 0,
      game: 'World of Warcraft',
      streamTitle: 'Last time',
      startedAt: '',
      verified: false,
    });
  });

  it('a channel found both ways shows once, as the followed row', async () => {
    // Fails with the old check: it keyed the search row by name and the
    // followed row by id, so both stayed (summit1g twice in SN-758).
    mocks.followed = [stream({})];
    mocks.invoke.mockImplementation(async (cmd: string) =>
      cmd === 'search_channels' ? [stream({}), stream({ user_id: '9', user_login: 'summit2g', user_name: 'summit2g' })] : undefined,
    );
    const searched = await searchTwitchChannels('summit');
    const rows = dedupePaletteItems([...getFollowedItems(), ...searched]);
    expect(rows.map((r) => [r.section, r.title])).toEqual([
      ['Followed Channels', 'summit1g'],
      ['Streamers', 'summit2g'],
    ]);
  });

  it('keeps a chatter row beside the same person\'s channel row (it whispers)', () => {
    mocks.followed = [stream({})];
    const chatter = { id: 'chatter.26490481', section: 'Recent Chatters' as const, title: 'summit1g', twitchUserId: '26490481', run: () => {} };
    expect(dedupePaletteItems([...getFollowedItems(), chatter])).toHaveLength(2);
  });
});
