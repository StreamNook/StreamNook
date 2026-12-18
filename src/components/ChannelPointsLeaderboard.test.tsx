// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { ReactNode } from 'react';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const invokeMock = vi.fn();
const updateSettingsMock = vi.fn();
let flatValue = false;
interface MockSettings {
  animate_leaderboard?: boolean;
  motion_mode: 'full' | 'reduced' | 'off';
}
interface MockStoreState {
  followedStreams: unknown[];
  startStream: ReturnType<typeof vi.fn>;
  settings: MockSettings;
  updateSettings: (next: MockSettings) => Promise<void>;
}
let storeState: MockStoreState = {
  followedStreams: [],
  startStream: vi.fn(),
  settings: {
    animate_leaderboard: true,
    motion_mode: 'full',
  },
  updateSettings: (next: MockSettings) => {
    storeState = { ...storeState, settings: next };
    updateSettingsMock(next);
    return Promise.resolve();
  },
};

vi.mock('@tauri-apps/api/core', () => ({
  invoke: (...args: unknown[]) => invokeMock(...args),
}));
vi.mock('../services/helix', () => ({
  helixGet: vi.fn(async () => ({ data: [] })),
}));
vi.mock('./ui/Tooltip', () => ({
  Tooltip: ({ children }: { children: ReactNode }) => children,
}));
vi.mock('./SevenTvAvatar', () => ({
  SevenTvAvatar: () => null,
}));
vi.mock('../utils/lowPower', () => ({
  useFlat: () => flatValue,
}));
vi.mock('../stores/AppStore', () => ({
  useAppStore: Object.assign(
    <T,>(selector: (s: typeof storeState) => T): T => selector(storeState),
    { getState: () => storeState },
  ),
}));

import ChannelPointsLeaderboard from './ChannelPointsLeaderboard';

const SAMPLE_BALANCES = [
  { channel_id: '1', channel_name: 'gold', balance: 50000 },
  { channel_id: '2', channel_name: 'silver', balance: 30000 },
  { channel_id: '3', channel_name: 'bronze', balance: 15000 },
  { channel_id: '4', channel_name: 'fourth', balance: 5000 },
];

describe('ChannelPointsLeaderboard shimmer toggle (SN-619)', () => {
  let host: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    flatValue = false;
    storeState = {
      ...storeState,
      settings: { animate_leaderboard: true, motion_mode: 'full' },
    };
    updateSettingsMock.mockReset();
    invokeMock.mockReset();
    invokeMock.mockResolvedValue(SAMPLE_BALANCES);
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

  it('animates the top 3 shimmer by default and turns it off via the header toggle', async () => {
    await act(async () => {
      root.render(<ChannelPointsLeaderboard />);
    });
    expect(host.querySelectorAll('[data-leaderboard-shimmer]')).toHaveLength(3);

    const toggle = host.querySelector<HTMLButtonElement>('button[aria-pressed="true"]');
    expect(toggle).toBeTruthy();

    await act(async () => {
      toggle!.click();
    });
    expect(updateSettingsMock).toHaveBeenCalledWith(
      expect.objectContaining({ animate_leaderboard: false }),
    );

    await act(async () => {
      root.render(<ChannelPointsLeaderboard />);
    });
    expect(host.querySelectorAll('[data-leaderboard-shimmer]')).toHaveLength(0);
    expect(host.querySelector('button[aria-pressed="false"]')).toBeTruthy();
  });

  it('suppresses the shimmer when motion_mode is reduced/off or performance flat mode is active', async () => {
    storeState = {
      ...storeState,
      settings: { animate_leaderboard: true, motion_mode: 'reduced' },
    };
    await act(async () => {
      root.render(<ChannelPointsLeaderboard />);
    });
    expect(host.querySelectorAll('[data-leaderboard-shimmer]')).toHaveLength(0);

    storeState = {
      ...storeState,
      settings: { animate_leaderboard: true, motion_mode: 'full' },
    };
    flatValue = true;
    await act(async () => {
      root.render(<ChannelPointsLeaderboard />);
    });
    expect(host.querySelectorAll('[data-leaderboard-shimmer]')).toHaveLength(0);
  });
});
