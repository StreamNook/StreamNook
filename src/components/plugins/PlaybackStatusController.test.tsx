// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const handlers = vi.hoisted(() => new Map<string, (event: { payload: unknown }) => void>());

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));
vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async (name: string, cb: (event: { payload: unknown }) => void) => {
    handlers.set(name, cb);
    return () => handlers.delete(name);
  }),
}));
vi.mock('../../stores/AppStore', async () => {
  const { create } = await import('zustand');
  return { useAppStore: create(() => ({ adSource: { mode: 'plugin', entitled: false } as unknown })) };
});

import { invoke } from '@tauri-apps/api/core';
import { useAppStore } from '../../stores/AppStore';
import { liveStatusFor, usePlaybackStatus } from '../../stores/playbackStatus';
import PlaybackStatusController from './PlaybackStatusController';

let host: HTMLElement;
let root: Root;

const push = (payload: unknown) => act(async () => handlers.get('plugin://status')?.({ payload }));
const streams = (channel: string) => ({
  v: 1,
  streams: [{ stream_id: 'solo', channel, state: 'exposed', via: 'shared', reason: 'showing-ad' }],
});

beforeEach(async () => {
  handlers.clear();
  vi.mocked(invoke).mockReset();
  vi.mocked(invoke).mockImplementation(async (cmd: string) => {
    if (cmd === 'plugins_provides') return 'ad-bypass';
    if (cmd === 'plugins_get_status_slot') return null;
    return null;
  });
  usePlaybackStatus.getState().clear();
  (useAppStore as unknown as { setState: (s: object) => void }).setState({ adSource: { mode: 'plugin', entitled: false } });
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => root.render(<PlaybackStatusController />));
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe('PlaybackStatusController', () => {
  it('asks who provides playback.resolve and hydrates cached status', () => {
    expect(invoke).toHaveBeenCalledWith('plugins_provides', { feature: 'playback.resolve' });
    expect(invoke).toHaveBeenCalledWith('plugins_get_status_slot', {
      pluginId: 'ad-bypass',
      slot: 'playback.status',
    });
  });

  it('hydrates cached playback status immediately on mount without waiting for a new event', async () => {
    act(() => root.unmount());
    usePlaybackStatus.getState().clear();
    vi.mocked(invoke).mockImplementation(async (cmd: string) => {
      if (cmd === 'plugins_provides') return 'ad-bypass';
      if (cmd === 'plugins_get_status_slot') return streams('hydrated');
      return null;
    });
    root = createRoot(host);
    await act(async () => root.render(<PlaybackStatusController />));
    const map = usePlaybackStatus.getState().byStream;
    expect(liveStatusFor(map, 'solo', 'hydrated')?.state).toBe('exposed');
  });

  it('re-hydrates cached status when adSource returns after clearing', async () => {
    await act(async () => {
      (useAppStore as unknown as { setState: (s: object) => void }).setState({ adSource: null });
    });
    expect(usePlaybackStatus.getState().byStream).toEqual({});
    vi.mocked(invoke).mockImplementation(async (cmd: string) => {
      if (cmd === 'plugins_provides') return 'ad-bypass';
      if (cmd === 'plugins_get_status_slot') return streams('resumed');
      return null;
    });
    await act(async () => {
      (useAppStore as unknown as { setState: (s: object) => void }).setState({ adSource: { mode: 'plugin', entitled: false } });
    });
    expect(liveStatusFor(usePlaybackStatus.getState().byStream, 'solo', 'resumed')?.state).toBe('exposed');
  });

  it('stores the provider status, and the note ignores another channel', async () => {
    await push({ plugin_id: 'ad-bypass', slot: 'playback.status', value: streams('other') });
    const map = usePlaybackStatus.getState().byStream;
    expect(liveStatusFor(map, 'solo', 'other')?.state).toBe('exposed');
    expect(liveStatusFor(map, 'solo', 'mine')).toBeNull();
  });

  it('ignores other slots and other plugins', async () => {
    await push({ plugin_id: 'ad-bypass', slot: 'drops.status', value: streams('mine') });
    await push({ plugin_id: 'someone-else', slot: 'playback.status', value: streams('mine') });
    expect(usePlaybackStatus.getState().byStream).toEqual({});
  });

  it('clears when the ad source clears', async () => {
    await push({ plugin_id: 'ad-bypass', slot: 'playback.status', value: streams('mine') });
    expect(Object.keys(usePlaybackStatus.getState().byStream)).toEqual(['solo']);
    await act(async () => {
      (useAppStore as unknown as { setState: (s: object) => void }).setState({ adSource: null });
    });
    expect(usePlaybackStatus.getState().byStream).toEqual({});
  });
});
