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
const emitSpy = vi.hoisted(() =>
  vi.fn(async (_event: string, _payload?: unknown): Promise<void> => {}),
);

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

  it('does not wipe native watch_drops on repeated is_active: false pushes or disabling an idle/held plugin, and resets complete on resume', async () => {
    let providerId: string | null = 'community.drops-farmer';
    invokeSpy.mockImplementation((cmd: string, args?: Record<string, unknown>) => {
      if (cmd === 'plugins_provides') return Promise.resolve(providerId);
      if (cmd === 'plugins_get_slot_value' && args?.slot === 'drops.status') {
        return Promise.resolve({
          active: true,
          is_active: false,
          held_by_viewer: { login: 'kathi', display_name: 'Kathi', earning: true },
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
        complete: true,
        lead: null,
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
                current_minutes: 30,
                required_minutes: 30,
                claimed: true,
                ready: false,
                pending: false,
                connect: false,
                needs_link: false,
                watched: false,
                locked: false,
                lead: true,
                status: 'Claimed',
              },
            ],
          },
        ],
      },
    };

    await act(async () => {
      root.render(createElement(DropProgressController));
    });

    // Native watch_drops is visible (and complete = true).
    expect(useAppStore.getState().liveDropProgress?.current_campaign).toBe('kathi-camp');
    expect(useAppStore.getState().dropProgressComplete).toBe(true);
    emitSpy.mockClear();

    // Repeated 60s / display-name `is_active: false` pushes while held MUST NOT
    // wipe `liveDropProgress` or emit `drop-progress { active: false }`.
    const statusListeners = listeners.get('plugin://status') ?? [];
    for (let i = 0; i < 3; i += 1) {
      await act(async () => {
        for (const cb of statusListeners) {
          cb({
            payload: {
              plugin_id: 'community.drops-farmer',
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
    }
    expect(useAppStore.getState().liveDropProgress?.current_campaign).toBe('kathi-camp');
    expect(
      emitSpy.mock.calls.some(
        (call) => call[0] === 'drop-progress' && (call[1] as { active?: boolean })?.active === false,
      ),
    ).toBe(false);

    // Resuming Autopilot after native `complete = true` resets dropProgressComplete to false.
    await act(async () => {
      for (const cb of statusListeners) {
        cb({
          payload: {
            plugin_id: 'community.drops-farmer',
            slot: 'drops.status',
            value: {
              active: true,
              is_active: true,
              campaign_id: 'camp-rust',
              drop_id: 'tier-rust-1',
              drop_name: 'Rust Helmet',
              game_name: 'Rust',
              channel_login: 'saltydolphin',
              current_minutes: 4,
              required_minutes: 60,
            },
          },
        });
      }
    });
    expect(useAppStore.getState().dropProgressComplete).toBe(false);
    expect(useAppStore.getState().liveDropProgress?.current_campaign).toBe('camp-rust');

    // Return to held (native takes over again), then disable the idle/held plugin:
    // native progress MUST stay intact!
    await act(async () => {
      for (const cb of statusListeners) {
        cb({
          payload: {
            plugin_id: 'community.drops-farmer',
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
    expect(useAppStore.getState().liveDropProgress?.current_campaign).toBe('kathi-camp');

    providerId = null;
    const stateListeners = listeners.get('plugin://state-changed') ?? [];
    await act(async () => {
      for (const cb of stateListeners) {
        cb({ payload: { plugin_id: 'community.drops-farmer', running: false } });
      }
    });
    expect(useAppStore.getState().externalDropsProvider).toBe(false);
    expect(useAppStore.getState().liveDropProgress?.current_campaign).toBe('kathi-camp');
  });

  it('guards against mount hydration overwriting a fresher live push and filters mismatched plugin_id', async () => {
    let resolveInitial!: (v: unknown) => void;
    const initialPromise = new Promise<unknown>((resolve) => {
      resolveInitial = resolve;
    });
    invokeSpy.mockImplementation((cmd: string, args?: Record<string, unknown>) => {
      if (cmd === 'plugins_provides') return Promise.resolve('community.drops-farmer');
      if (cmd === 'plugins_get_slot_value' && args?.slot === 'drops.status') {
        return initialPromise;
      }
      if (cmd === 'get_active_drop_campaigns') return Promise.resolve([]);
      return Promise.resolve(null);
    });

    await act(async () => {
      root.render(createElement(DropProgressController));
    });

    // Live push arrives BEFORE plugins_get_slot_value resolves.
    const statusListeners = listeners.get('plugin://status') ?? [];
    await act(async () => {
      for (const cb of statusListeners) {
        cb({
          payload: {
            plugin_id: 'community.drops-farmer',
            slot: 'drops.status',
            value: {
              active: true,
              is_active: true,
              campaign_id: 'camp-1',
              drop_id: 'tier-1',
              drop_name: 'Fresh Drop',
              game_name: 'Rust',
              channel_login: 'saltydolphin',
              current_minutes: 25,
              required_minutes: 60,
            },
          },
        });
      }
    });
    expect(useAppStore.getState().liveDropProgress?.current_drop?.current_minutes).toBe(25);

    // Stale mount hydration resolves AFTER the live push -> MUST be ignored!
    await act(async () => {
      resolveInitial({
        active: true,
        is_active: true,
        campaign_id: 'camp-1',
        drop_id: 'tier-1',
        drop_name: 'Stale Drop',
        game_name: 'Rust',
        channel_login: 'saltydolphin',
        current_minutes: 10,
        required_minutes: 60,
      });
      await Promise.resolve();
    });
    expect(useAppStore.getState().liveDropProgress?.current_drop?.current_minutes).toBe(25);
    expect(useAppStore.getState().liveDropProgress?.current_drop?.drop_name).toBe('Fresh Drop');

    // A status event from another plugin_id MUST be ignored.
    await act(async () => {
      for (const cb of statusListeners) {
        cb({
          payload: {
            plugin_id: 'other.plugin',
            slot: 'drops.status',
            value: {
              active: true,
              is_active: true,
              campaign_id: 'spoof',
              drop_id: 'spoof-1',
              drop_name: 'Spoof',
              game_name: 'SpoofGame',
              channel_login: 'spoofchan',
              current_minutes: 1,
              required_minutes: 10,
            },
          },
        });
      }
    });
    expect(useAppStore.getState().liveDropProgress?.current_campaign).toBe('camp-1');
  });

  it('runs native watched-stream stall recovery while an external provider is installed but held/idle', async () => {
    invokeSpy.mockImplementation((cmd: string, args?: Record<string, unknown>) => {
      if (cmd === 'plugins_provides') return Promise.resolve('community.drops-farmer');
      if (cmd === 'plugins_get_slot_value' && args?.slot === 'drops.status') {
        return Promise.resolve({
          active: true,
          is_active: false,
          held_by_viewer: { login: 'kathi', display_name: 'Kathi', earning: true },
        });
      }
      if (cmd === 'ack_drop_stall') return Promise.resolve(false);
      if (cmd === 'get_active_drop_campaigns') return Promise.resolve([]);
      return Promise.resolve(null);
    });

    watchDropsSnapshot.current = {
      version: 1,
      view: {
        channel_id: '418422047',
        login: 'kathi',
        game_name: 'Valorant',
        stalled: true,
        stall_episode: 7,
        complete: false,
        lead: null,
        campaigns: [],
      },
    };

    await act(async () => {
      root.render(createElement(DropProgressController));
    });

    expect(useAppStore.getState().externalDropsProvider).toBe(true);
    expect(invokeSpy).toHaveBeenCalledWith('ack_drop_stall', { episode: 7 });
  });
});
