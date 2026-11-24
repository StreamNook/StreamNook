// @vitest-environment happy-dom
// SN-298: the solo player holds its own live-only watch of the playing Twitch
// channel (so the tag chips stay fresh with chat hidden), takes none for other
// platforms, VODs, offline rooms or a stream without its user id, keeps it
// through a live rewind, and is mounted in VideoPlayer's body with the tag line
// in the info overlay.
import { act } from 'react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const invokeMock = vi.hoisted(() =>
  vi.fn(async (cmd: string, args?: Record<string, unknown>): Promise<unknown> =>
    cmd === 'watch_channel_state'
      ? { login: args?.login, channel_id: args?.channelId, tags: null, viewers_at: null }
      : null,
  ),
);
vi.mock('@tauri-apps/api/core', () => ({
  invoke: (cmd: string, args?: Record<string, unknown>) => invokeMock(cmd, args),
  convertFileSrc: (path: string) => path,
}));
vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async () => () => {}),
  emit: vi.fn(async () => {}),
}));
vi.mock('../utils/platform', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  IS_MOBILE: false,
  IS_LINUX: false,
  IS_MAIN_WINDOW: true,
  isMainWindow: () => true,
}));

import { useAppStore } from '../stores/AppStore';
import { useLiveTagsWatch } from './useLiveTagsWatch';

function Probe() {
  useLiveTagsWatch();
  return null;
}

const initialState = useAppStore.getState();
const stream = (over: Record<string, unknown> = {}) =>
  ({
    id: 's1',
    user_id: '71092938',
    user_login: 'xqc',
    user_name: 'xQc',
    title: 't',
    viewer_count: 1,
    game_name: 'Art',
    thumbnail_url: '',
    started_at: '2026-11-23T10:00:00Z',
    ...over,
  }) as never;
const calls = (cmd: string) => invokeMock.mock.calls.filter((c) => c[0] === cmd);
const repo = (path: string) => readFileSync(resolve(__dirname, '..', '..', path), 'utf8').split('\r\n').join('\n');

let host: HTMLElement;
let root: Root;

beforeEach(() => {
  useAppStore.setState(initialState, true);
  invokeMock.mockClear();
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const mount = async () => {
  await act(async () => {
    root.render(<Probe />);
  });
};
const unmount = async () => {
  await act(async () => {
    root.unmount();
  });
  root = createRoot(host);
};
const play = async (state: Record<string, unknown>) => {
  await act(async () => {
    useAppStore.setState(state as never);
  });
};

describe('useLiveTagsWatch', () => {
  it('watches a live Twitch channel live-only and lets go on unmount', async () => {
    // Fails without the hook: with chat hidden or popped out nothing watched the channel and tag updates were dropped.
    await play({ currentStream: stream(), currentMediaType: 'live', offlineRoom: null });
    await mount();
    expect(calls('watch_channel_state')).toEqual([
      ['watch_channel_state', { login: 'xqc', channelId: '71092938', liveOnly: true }],
    ]);
    await unmount();
    expect(calls('unwatch_channel_state')).toEqual([['unwatch_channel_state', { login: 'xqc', liveOnly: true }]]);
  });

  it('takes no watch for Kick, a VOD, an offline room or a stream without its user id', async () => {
    // Fails without the gate: a Kick login or a VOD row would be watched as a Twitch channel.
    for (const state of [
      { currentStream: stream({ provider: 'kick' }), currentMediaType: 'live', offlineRoom: null },
      { currentStream: stream(), currentMediaType: 'video', offlineRoom: null },
      { currentStream: stream(), currentMediaType: 'live', offlineRoom: { login: 'xqc' } },
      { currentStream: stream({ user_id: '' }), currentMediaType: 'live', offlineRoom: null },
    ]) {
      await play(state);
      await mount();
      await unmount();
    }
    expect(calls('watch_channel_state')).toEqual([]);
    expect(calls('unwatch_channel_state')).toEqual([]);
  });

  it('keeps the watch through a live rewind', async () => {
    // Fails with a `!vodPlayback` gate: every live rewind dropped the watch and took it again.
    await play({ currentStream: stream(), currentMediaType: 'live', offlineRoom: null });
    await mount();
    await play({ vodPlayback: { video_id: '1' }, liveRewind: { channel: 'xqc', videoId: '1' } });
    expect(calls('watch_channel_state')).toHaveLength(1);
    expect(calls('unwatch_channel_state')).toHaveLength(0);
  });

  it('moves the watch when the stream changes channel', async () => {
    await play({ currentStream: stream(), currentMediaType: 'live', offlineRoom: null });
    await mount();
    await play({ currentStream: stream({ user_id: '26490481', user_login: 'Summit1G' }) });
    expect(calls('unwatch_channel_state')).toEqual([['unwatch_channel_state', { login: 'xqc', liveOnly: true }]]);
    expect(calls('watch_channel_state')[1]).toEqual([
      'watch_channel_state',
      { login: 'summit1g', channelId: '26490481', liveOnly: true },
    ]);
  });
});

describe('VideoPlayer wiring (source pins)', () => {
  it('calls the watch in its body and renders the tag line inside the info overlay', () => {
    // Fails without the wiring: the hook and the leaf exist but nothing mounts them.
    const src = repo('src/components/VideoPlayer.tsx');
    const body = src.indexOf('const VideoPlayer = () => {');
    const hook = src.indexOf('\n  useLiveTagsWatch();\n');
    const ret = src.indexOf('\n  return (\n', body);
    const overlay = src.indexOf(
      "{currentStream && showOverlay && !(currentMediaType === 'offline_chat' && streamUrl === 'offline') && (",
    );
    const line = src.indexOf('<PlayerTagLine />');
    const overlayEnd = src.indexOf('</AnimatePresence>', overlay);
    expect(body).toBeGreaterThan(-1);
    expect(hook).toBeGreaterThan(body);
    expect(hook).toBeLessThan(ret);
    expect(overlay).toBeGreaterThan(ret);
    expect(line).toBeGreaterThan(overlay);
    expect(line).toBeLessThan(overlayEnd);
    expect(src.split('useLiveTagsWatch();').length - 1).toBe(1);
  });

  it('the watch gates on the media type, never on a VOD flag', () => {
    // Fails with a `!vodPlayback` gate: a live rewind hid the chips and dropped the watch.
    const hook = repo('src/hooks/useLiveTagsWatch.ts');
    expect(hook).toContain('liveTagsApply(');
    expect(hook).not.toContain('vodPlayback');
    expect(hook).not.toContain('vodPlaying');
  });
});
