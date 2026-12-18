import { describe, expect, it } from 'vitest';
import { ignoresPlayerMouse } from './playerMouseControls';
import {
  clampToBufferedRange,
  recordAutoReloadAttempt,
  resetAutoReloadTrack,
} from './llPlaybackGuard';

describe('Wave 9 regressions', () => {
  it('ignores player wheel volume inside glass-flyout and role menus (SN-627)', () => {
    const fakeEl = (selectorMatch: string) =>
      ({
        closest: (sel: string) => (sel === selectorMatch ? {} : null),
      }) as unknown as EventTarget;

    expect(ignoresPlayerMouse(fakeEl('.glass-flyout'))).toBe(true);
    expect(ignoresPlayerMouse(fakeEl('[role="menu"]'))).toBe(true);
    expect(ignoresPlayerMouse(fakeEl('[role="listbox"]'))).toBe(true);
    expect(ignoresPlayerMouse(fakeEl('[role="dialog"]'))).toBe(true);
    expect(ignoresPlayerMouse(fakeEl('.video-surface'))).toBe(false);
  });

  it('caps consecutive automatic reloads across remounts and resets on manual reload (SN-607)', () => {
    resetAutoReloadTrack();
    const t0 = 1_000_000;
    expect(recordAutoReloadAttempt('macchan', t0)).toBe(true);
    expect(recordAutoReloadAttempt('macchan', t0 + 5_000)).toBe(true);
    expect(recordAutoReloadAttempt('macchan', t0 + 10_000)).toBe(true);
    expect(recordAutoReloadAttempt('macchan', t0 + 15_000)).toBe(true);
    expect(recordAutoReloadAttempt('macchan', t0 + 20_000)).toBe(false);

    // Manual reload resets the cap so a fresh attempt gets its full budget.
    resetAutoReloadTrack('macchan');
    expect(recordAutoReloadAttempt('macchan', t0 + 21_000)).toBe(true);
    resetAutoReloadTrack();
  });

  it('clamps low-latency playhead inside contiguous buffered ranges and never into gaps (SN-607)', () => {
    const disjoint: Array<[number, number]> = [
      [0, 4],
      [8, 12],
    ];
    // Target inside the unbuffered gap (4..8) clamps into the live-edge range [8, 12].
    const gapSeek = clampToBufferedRange(6, 0, disjoint);
    expect(gapSeek.skip).toBe(false);
    expect(gapSeek.target).toBe(8);

    // Current time sitting inside the gap (6) is NOT treated as already buffered.
    const ctInGap = clampToBufferedRange(6.5, 6, disjoint);
    expect(ctInGap.skip).toBe(false);
    expect(ctInGap.target).toBe(8);

    // Current time already inside the live range near target skips redundant seek.
    const alreadyInLive = clampToBufferedRange(11, 10.5, disjoint);
    expect(alreadyInLive.skip).toBe(true);
  });
});
