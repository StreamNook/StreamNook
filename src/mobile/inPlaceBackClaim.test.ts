// The in-place phone shell's Back asks the claims (utils/backClaim.ts) before
// it closes Settings (SN-296). Fails without the runBackClaim() line in the
// isSettingsOpen branch.
import { describe, expect, it, vi } from 'vitest';

const store = vi.hoisted(() => {
  (globalThis as Record<string, unknown>).window ??= {};
  return { closeSettings: vi.fn() };
});
vi.mock('../stores/AppStore', () => ({
  useAppStore: {
    getState: () => ({
      showDropsOverlay: false,
      isSettingsOpen: true,
      closeSettings: store.closeSettings,
      isHomeActive: true,
      homeActiveTab: 'following',
    }),
  },
}));

import { installInPlaceBackHandler } from './inPlaceBack';
import { claimBack } from '../utils/backClaim';

describe('in-place Back and claims', () => {
  it('a claim inside Settings takes Back before Settings closes', () => {
    installInPlaceBackHandler();
    const back = (window as Window & { __SN_BACK__?: () => boolean }).__SN_BACK__;
    if (!back) throw new Error('no Back handler');
    const release = claimBack(() => true);
    expect(back()).toBe(true);
    expect(store.closeSettings).not.toHaveBeenCalled();
    release();
    expect(back()).toBe(true);
    expect(store.closeSettings).toHaveBeenCalledTimes(1);
  });
});
