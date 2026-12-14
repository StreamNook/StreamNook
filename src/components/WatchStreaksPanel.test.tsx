// @vitest-environment happy-dom
import { act, useEffect } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const invokeMock = vi.hoisted(() => vi.fn(async (..._args: unknown[]) => ({})));
vi.mock('@tauri-apps/api/core', () => ({ invoke: invokeMock }));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => {}) }));

import { useAppStore } from '../stores/AppStore';
import { useWatchStreaks, type WatchStreaksState } from './WatchStreaksPanel';
import type { TwitchStream } from '../types';

function stream(user_id: string, extra: Partial<TwitchStream> = {}): TwitchStream {
  return {
    id: `s${user_id}`,
    user_id,
    user_name: `Name${user_id}`,
    user_login: `login${user_id}`,
    title: '',
    viewer_count: 1,
    game_name: '',
    thumbnail_url: '',
    started_at: '',
    ...extra,
  } as TwitchStream;
}

let latest: WatchStreaksState | null = null;

function Probe({ onState }: { onState: (state: WatchStreaksState) => void }) {
  const state = useWatchStreaks(true);
  useEffect(() => {
    onState(state);
  });
  return null;
}

describe('useWatchStreaks', () => {
  let host: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    latest = null;
    invokeMock.mockClear();
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
  });

  async function mount(state: Partial<ReturnType<typeof useAppStore.getState>>) {
    useAppStore.setState({ isAuthenticated: true, followedStreams: [], watchStreaks: {}, ...state });
    await act(async () => {
      root.render(<Probe onState={(state) => (latest = state)} />);
    });
  }

  it('asks about a live favorite that is not followed, and shows its streak', async () => {
    const favorites = [stream('200')];
    const following = { ...useAppStore.getState().following, favorites };
    await mount({ followedStreams: [stream('100')], following, watchStreaks: { '100': 3, '200': 8 } });

    expect(invokeMock).toHaveBeenCalledWith('get_watch_streaks_batch', { channelIds: ['100', '200'] });
    expect(latest!.rows.map((r) => [r.stream.user_id, r.count])).toEqual([
      ['200', 8],
      ['100', 3],
    ]);
  });

  it('lists a channel once when it is both followed and a favorite', async () => {
    const following = { ...useAppStore.getState().following, favorites: [stream('100')] };
    await mount({ followedStreams: [stream('100')], following, watchStreaks: { '100': 3 } });

    expect(invokeMock).toHaveBeenCalledWith('get_watch_streaks_batch', { channelIds: ['100'] });
    expect(latest!.rows).toHaveLength(1);
  });

  it('leaves out a favorite from another platform', async () => {
    const following = {
      ...useAppStore.getState().following,
      favorites: [stream('300', { provider: 'kick' })],
    };
    await mount({ followedStreams: [], following, watchStreaks: { '300': 5 } });

    expect(invokeMock).not.toHaveBeenCalled();
    expect(latest!.rows).toEqual([]);
  });
});
