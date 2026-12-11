import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { TwitchStream } from '../../types';

const invoke = vi.fn();
vi.mock('@tauri-apps/api/core', () => ({ invoke: (...a: unknown[]) => invoke(...a) }));

const startStream = vi.fn(async () => {});
let main: TwitchStream | null = null;
let listener: ((s: { currentStream: TwitchStream | null }) => void) | null = null;
vi.mock('../../stores/AppStore', () => ({
  useAppStore: {
    getState: () => ({ currentStream: main, startStream }),
    subscribe: (fn: (s: { currentStream: TwitchStream | null }) => void) => {
      listener = fn;
      return () => {};
    },
  },
}));

const { usePhoneTiles, MAX_PHONE_TILES } = await import('./phoneTilesStore');

const stream = (login: string, provider?: 'kick'): TwitchStream =>
  ({ id: login, user_id: login, user_name: login, user_login: login, title: '', viewer_count: 1, game_id: '', game_name: '', thumbnail_url: '', started_at: '', provider }) as TwitchStream;

let n = 0;
beforeEach(async () => {
  await usePhoneTiles.getState().clear();
  usePhoneTiles.setState({ error: null });
  invoke.mockReset();
  startStream.mockClear();
  main = null;
  invoke.mockImplementation(async (cmd: string) =>
    cmd === 'phone_tile_start' ? { id: `relay-${++n}`, url: `http://localhost:1/stream.m3u8?x=${n}` } : undefined,
  );
});

describe('phone tiles', () => {
  it('starts a relay per tile and keeps the playlist', async () => {
    await usePhoneTiles.getState().add(stream('a'));
    const [t] = usePhoneTiles.getState().tiles;
    expect(t.url).toContain('stream.m3u8');
    expect(invoke).toHaveBeenCalledWith('phone_tile_start', expect.objectContaining({ login: 'a', provider: 'twitch' }));
  });

  it('holds three tiles and says so past that', async () => {
    for (const l of ['a', 'b', 'c', 'd']) await usePhoneTiles.getState().add(stream(l));
    expect(usePhoneTiles.getState().tiles).toHaveLength(MAX_PHONE_TILES);
    expect(usePhoneTiles.getState().error).toMatch(/holds/);
  });

  it('ignores a channel that is already a tile', async () => {
    await usePhoneTiles.getState().add(stream('a'));
    await usePhoneTiles.getState().add(stream('A'));
    expect(usePhoneTiles.getState().tiles).toHaveLength(1);
  });

  it('refuses a platform the relay does not serve', async () => {
    await usePhoneTiles.getState().add({ ...stream('a'), provider: 'youtube' } as TwitchStream);
    expect(usePhoneTiles.getState().tiles).toHaveLength(0);
    expect(usePhoneTiles.getState().error).toBeTruthy();
  });

  it('drops the tile when its relay fails to start', async () => {
    invoke.mockRejectedValueOnce('offline');
    await usePhoneTiles.getState().add(stream('a'));
    expect(usePhoneTiles.getState().tiles).toHaveLength(0);
    expect(usePhoneTiles.getState().error).toBe('offline');
  });

  it('stops the relay when a tile is removed', async () => {
    await usePhoneTiles.getState().add(stream('a'));
    const { key, relayId } = usePhoneTiles.getState().tiles[0];
    await usePhoneTiles.getState().remove(key);
    expect(usePhoneTiles.getState().tiles).toHaveLength(0);
    expect(invoke).toHaveBeenCalledWith('phone_tile_stop', { id: relayId });
  });

  it('trades places with the main stream on promote', async () => {
    main = stream('main');
    await usePhoneTiles.getState().add(stream('a'));
    await usePhoneTiles.getState().promote(usePhoneTiles.getState().tiles[0].key);
    expect(startStream).toHaveBeenCalledWith('a', expect.objectContaining({ user_login: 'a' }), true);
    const logins = usePhoneTiles.getState().tiles.map((t) => t.stream.user_login);
    expect(logins).toEqual(['main']);
  });

  it('drops a tile whose channel becomes the main stream, and all tiles when nothing plays', async () => {
    await usePhoneTiles.getState().add(stream('a'));
    await usePhoneTiles.getState().add(stream('b'));
    listener?.({ currentStream: stream('a') });
    await Promise.resolve();
    expect(usePhoneTiles.getState().tiles.map((t) => t.stream.user_login)).toEqual(['b']);
    listener?.({ currentStream: null });
    await Promise.resolve();
    expect(usePhoneTiles.getState().tiles).toHaveLength(0);
  });
});
