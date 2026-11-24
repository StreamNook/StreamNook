// The phone shell's Back asks the claims (utils/backClaim.ts) before it
// closes Settings, so a badge row picked up in Settings > Chat > Badge order
// is put back first (SN-296). Fails without the runBackClaim() line in
// handleBack's settingsView branch.
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  const g = globalThis as Record<string, unknown>;
  g.window ??= { dispatchEvent: () => true, addEventListener: () => {}, removeEventListener: () => {} };
  g.CustomEvent ??= class {
    constructor(
      public type: string,
      public init?: unknown,
    ) {}
  };
});
vi.mock('../stores/AppStore', () => ({
  useAppStore: { getState: () => ({ streamUrl: null, isLoading: false }) },
}));
vi.mock('./phonePrefs', () => ({ startTab: () => 'following' }));

import { useMobileNavStore } from './navStore';
import { claimBack } from '../utils/backClaim';

describe('phone Back and claims', () => {
  it('a claim inside Settings takes Back before Settings closes', () => {
    useMobileNavStore.setState({ settingsView: 'chat', sheetStack: [], songsOpen: false, mentionsOpen: false, cosmeticsOpen: false });
    let calls = 0;
    const release = claimBack(() => {
      calls += 1;
      return true;
    });
    expect(useMobileNavStore.getState().handleBack()).toBe(true);
    expect(calls).toBe(1);
    expect(useMobileNavStore.getState().settingsView).toBe('chat');
    release();
    expect(useMobileNavStore.getState().handleBack()).toBe(true);
    expect(useMobileNavStore.getState().settingsView).toBeNull();
  });
});
