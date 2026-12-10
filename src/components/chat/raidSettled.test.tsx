// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RaidView, StreamManagerView } from '../../services/streamManager';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const managerActMock = vi.fn();
vi.mock('../../services/streamManager', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../services/streamManager')>();
  return {
    ...actual,
    managerAct: (...args: unknown[]) => managerActMock(...args),
    searchRaidTargets: vi.fn(async () => []),
  };
});
vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => null) }));

import { ManagerForm } from './StreamManagerPanel';
import {
  RAID_SETTLED_MS,
  finishRaidCancel,
  finishRaidNow,
  forgetAccount,
  getRaidSettled,
  noteRaidSnapshot,
  resetManagerStore,
  runTool,
  storeEpoch,
  toolKey,
} from './managerStore';

function makeView(raid: RaidView | null): StreamManagerView {
  return {
    channel_id: 'ch-1',
    channel_login: 'broadcaster',
    user_id: 'u-1',
    role: 'broadcaster',
    pages: [],
    info: null,
    poll: null,
    prediction: null,
    raid,
    ads: null,
    modes: [],
    moderation: null,
    rewards: null,
    recent_polls: [],
    recent_predictions: [],
    unban_count: 0,
  } as unknown as StreamManagerView;
}

describe('raid settled hold', () => {
  let host: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.useFakeTimers();
    resetManagerStore();
    managerActMock.mockReset();
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    resetManagerStore();
    vi.useRealTimers();
  });

  it('defers settling while raid:now is working when view.raid becomes null early, then shows Raided for 4s without closing', async () => {
    let resolveNow!: (v: { ok: boolean; message: string }) => void;
    managerActMock.mockImplementationOnce(
      () =>
        new Promise<{ ok: boolean; message: string }>((r) => {
          resolveNow = r;
        }),
    );

    const onClose = vi.fn();
    const raid: RaidView = {
      target_id: 't-1',
      target_login: 'friend',
      target_name: 'Friend',
      deadline_ms: Date.now() + 60_000,
      total_ms: 90_000,
    };

    await act(async () => {
      root.render(<ManagerForm kind="raid" layout="sheet" view={makeView(raid)} queue={null} onQueue={() => {}} onClose={onClose} />);
    });

    const raidNowBtn = Array.from(host.querySelectorAll('button')).find((b) => b.textContent?.includes('Raid now'));
    expect(raidNowBtn).toBeTruthy();

    await act(async () => {
      raidNowBtn!.click();
    });

    await act(async () => {
      root.render(<ManagerForm kind="raid" layout="sheet" view={makeView(null)} queue={null} onQueue={() => {}} onClose={onClose} />);
    });

    expect(getRaidSettled('ch-1')).toBeNull();
    expect(host.textContent).not.toContain('Raid canceled');

    await act(async () => {
      resolveNow({ ok: true, message: 'Raided' });
    });

    expect(host.textContent).toContain('Raided Friend');
    expect(onClose).not.toHaveBeenCalled();

    await act(async () => {
      vi.advanceTimersByTime(RAID_SETTLED_MS - 100);
    });
    expect(host.textContent).toContain('Raided Friend');
    expect(onClose).not.toHaveBeenCalled();

    await act(async () => {
      vi.advanceTimersByTime(150);
    });
    expect(getRaidSettled('ch-1')).toBeNull();
    expect(host.textContent).not.toContain('Raided Friend');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('settles as Raid canceled when raid:now fails after an early null snapshot, and leaves active raid intact on transient error', async () => {
    const raid: RaidView = {
      target_id: 't-2',
      target_login: 'ally',
      target_name: 'Ally',
      deadline_ms: Date.now() + 60_000,
      total_ms: 90_000,
    };
    noteRaidSnapshot('ch-2', raid);

    let resolveTransient!: (v: { ok: boolean; message: string }) => void;
    const epoch1 = storeEpoch();
    const p1 = runTool(
      toolKey('ch-2', 'raid:now'),
      () => new Promise((r) => { resolveTransient = r; }),
    );
    resolveTransient({ ok: false, message: 'Transient error' });
    const ok1 = await p1;
    finishRaidNow('ch-2', ok1, raid.target_name, epoch1);
    expect(getRaidSettled('ch-2')).toBeNull();

    let resolveCancelRace!: (v: { ok: boolean; message: string }) => void;
    const epoch2 = storeEpoch();
    const p2 = runTool(
      toolKey('ch-2', 'raid:now'),
      () => new Promise((r) => { resolveCancelRace = r; }),
    );
    noteRaidSnapshot('ch-2', null);
    expect(getRaidSettled('ch-2')).toBeNull();

    resolveCancelRace({ ok: false, message: 'No active raid' });
    const ok2 = await p2;
    finishRaidNow('ch-2', ok2, raid.target_name, epoch2);
    expect(getRaidSettled('ch-2')).toEqual({ kind: 'canceled', targetName: 'Ally' });
  });

  it('shows Raid canceled on cancel and clears settled state on forgetAccount with stale epoch guard', async () => {
    managerActMock.mockResolvedValueOnce({ ok: true, message: 'Canceled' });
    const raid: RaidView = {
      target_id: 't-3',
      target_login: 'buddy',
      target_name: 'Buddy',
      deadline_ms: Date.now() + 45_000,
      total_ms: 90_000,
    };

    await act(async () => {
      root.render(<ManagerForm kind="raid" layout="panel" view={makeView(raid)} queue={null} onQueue={() => {}} onClose={() => {}} />);
    });

    const cancelBtn = Array.from(host.querySelectorAll('button')).find((b) => b.textContent?.includes('Cancel raid'));
    expect(cancelBtn).toBeTruthy();

    await act(async () => {
      cancelBtn!.click();
    });
    await act(async () => {
      root.render(<ManagerForm kind="raid" layout="panel" view={makeView(null)} queue={null} onQueue={() => {}} onClose={() => {}} />);
    });

    expect(host.textContent).toContain('Raid canceled');

    const oldEpoch = storeEpoch();
    await act(async () => {
      forgetAccount();
    });
    expect(getRaidSettled('ch-1')).toBeNull();

    finishRaidNow('ch-1', true, 'Ghost', oldEpoch);
    finishRaidCancel('ch-1', true, 'Ghost', oldEpoch);
    expect(getRaidSettled('ch-1')).toBeNull();
  });
});
