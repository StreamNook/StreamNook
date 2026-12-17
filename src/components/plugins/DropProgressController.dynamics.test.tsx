// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const listeners = vi.hoisted(
  () => new Map<string, Array<(event: { payload: unknown }) => void>>(),
);
const invokeSpy = vi.hoisted(() =>
  vi.fn((_cmd: string, _args?: Record<string, unknown>): Promise<unknown> => Promise.resolve(null)),
);
const emitSpy = vi.hoisted(() => vi.fn(async () => {}));

const watchDropsSnapshot = vi.hoisted(() => ({
  current: null as null | {
    version: number;
    view: Record<string, unknown>;
  },
}));

vi.mock('@tauri-apps/api/core', () => ({
  invoke: invokeSpy,
  convertFileSrc: (p: string) => p,
}));
vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async (event: string, cb: (e: { payload: unknown }) => void) => {
    const arr = listeners.get(event) ?? [];
    arr.push(cb);
    listeners.set(event, arr);
    return () => {
      const list = listeners.get(event) ?? [];
      listeners.set(
        event,
        list.filter((fn) => fn !== cb),
      );
    };
  }),
  emit: emitSpy,
}));
vi.mock('../../stores/watchDropsStore', () => ({
  useWatchDrops: (enabled: boolean) => (enabled ? watchDropsSnapshot.current : null),
}));

import DropProgressController from './DropProgressController';
import { useAppStore } from '../../stores/AppStore';

describe('DropProgressController extension dynamics', () => {
  let host: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    listeners.clear();
    invokeSpy.mockReset();
    emitSpy.mockClear();
    watchDropsSnapshot.current = null;
    useAppStore.setState({
      externalDropsProvider: false,
      dropProgressActive: false,
      dropProgressComplete: false,
      liveDropProgress: null,
      currentStream: null,
    });
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    host.remove();
  });

  it('hydrates initial drops.status on mount with the real drop_id and falls back to native watch_drops when held for the viewer', async () => {
    invokeSpy.mockImplementation((cmd: string, args?: Record<string, unknown>) => {
      if (cmd === 'plugins_provides') return Promise.resolve('community.drops-farmer');
      if (cmd === 'plugins_get_slot_value' && args?.slot === 'drops.status') {
        return Promise.resolve({
          active: true,
          is_active: true,
          campaign_id: 'camp-1',
          drop_id: 'tier-real-1',
          drop_name: 'Rust Helmet',
          game_name: 'Rust',
          channel_login: 'saltydolphin',
          current_minutes: 12,
          required_minutes: 60,
          drops: [
            { drop_id: 'tier-real-1', name: 'Rust Helmet', current_minutes: 12, required_minutes: 60, is_claimed: false },
          ],
        });
      }
      if (cmd === 'get_active_drop_campaigns') return Promise.resolve([]);
      return Promise.resolve(null);
    });

    watchDropsSnapshot.current = {
      version: 1,
      view: {
        channel_id: '418422047',
        login: 'kathi',
        game_name: 'Valorant',
        stalled: false,
        stall_episode: 0,
        complete: false,
        lead: {
          campaign_id: 'kathi-camp',
          drop_id: 'kathi-drop-1',
          name: 'Buddy',
          image: '',
        },
        campaigns: [
          {
            id: 'kathi-camp',
            name: 'Valorant Drops',
            game_name: 'Valorant',
            ends: '2026-12-30T00:00:00Z',
            drops: [
              {
                id: 'kathi-drop-1',
                name: 'Buddy',
                current_minutes: 5,
                required_minutes: 30,
                claimed: false,
                ready: false,
                pending: false,
                connect: false,
                needs_link: false,
                watched: false,
                locked: false,
                lead: true,
                status: '25m to watch',
              },
            ],
          },
        ],
      },
    };

    await act(async () => {
      root.render(createElement(DropProgressController));
    });

    // 1. Hydrated immediately from plugins_get_slot_value with real tier drop_id.
    const hydrated = useAppStore.getState();
    expect(hydrated.externalDropsProvider).toBe(true);
    expect(hydrated.dropProgressActive).toBe(true);
    expect(hydrated.liveDropProgress?.current_drop?.drop_id).toBe('tier-real-1');
    expect(hydrated.liveDropProgress?.current_drop?.campaign_id).toBe('camp-1');

    // 2. Autopilot pauses for the watched stream (kathi) -> native watch_drops takes over cleanly.
    const statusListeners = listeners.get('plugin://status') ?? [];
    expect(statusListeners.length).toBeGreaterThan(0);
    await act(async () => {
      for (const cb of statusListeners) {
        cb({
          payload: {
            slot: 'drops.status',
            value: {
              active: true,
              is_active: false,
              held_by_viewer: { login: 'kathi', display_name: 'Kathi', earning: true },
            },
          },
        });
      }
    });

    const nativeFallback = useAppStore.getState();
    expect(nativeFallback.dropProgressActive).toBe(true);
    expect(nativeFallback.liveDropProgress?.current_campaign).toBe('kathi-camp');
    expect(nativeFallback.liveDropProgress?.current_drop?.drop_id).toBe('kathi-drop-1');

    // 3. Viewer leaves kathi and Autopilot resumes -> native stand-down must NOT
    // wipe Autopilot's freshly written status!
    await act(async () => {
      for (const cb of statusListeners) {
        cb({
          payload: {
            slot: 'drops.status',
            value: {
              active: true,
              is_active: true,
              campaign_id: 'camp-1',
              drop_id: 'tier-real-1',
              drop_name: 'Rust Helmet',
              game_name: 'Rust',
              channel_login: 'saltydolphin',
              current_minutes: 13,
              required_minutes: 60,
            },
          },
        });
      }
    });

    const resumed = useAppStore.getState();
    expect(resumed.dropProgressActive).toBe(true);
    expect(resumed.liveDropProgress?.current_campaign).toBe('camp-1');
    expect(resumed.liveDropProgress?.current_drop?.drop_id).toBe('tier-real-1');
    expect(resumed.liveDropProgress?.current_drop?.current_minutes).toBe(13);
  });
});
