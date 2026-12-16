import { describe, expect, it } from 'vitest';
import { stepVolume, toggleVolumeMute } from './playerMouseControls';

describe('stepVolume', () => {
  it('skips redundant volume writes at 0% and 100% bounds (SN-920)', () => {
    let volumeWrites = 0;
    let muteWrites = 0;
    let vol = 0;
    let muted = false;
    const target = {
      get volume() {
        return vol;
      },
      set volume(v: number) {
        volumeWrites += 1;
        vol = v;
      },
      get muted() {
        return muted;
      },
      set muted(m: boolean) {
        muteWrites += 1;
        muted = m;
      },
    };

    expect(stepVolume(target, -1)).toEqual({ volume: 0, muted: false });
    expect(volumeWrites).toBe(0);
    expect(muteWrites).toBe(0);

    vol = 1;
    expect(stepVolume(target, 1)).toEqual({ volume: 1, muted: false });
    expect(volumeWrites).toBe(0);
    expect(muteWrites).toBe(0);
  });

  it('unmutes when stepping volume up from muted, stays muted stepping down', () => {
    const target = { volume: 0.2, muted: true };
    expect(stepVolume(target, -1)).toEqual({ volume: 0.15, muted: true });
    expect(stepVolume(target, 1)).toEqual({ volume: 0.15, muted: false });
    expect(stepVolume(target, 1)).toEqual({ volume: 0.2, muted: false });
  });

  it('one notch up off a mute brings back the muted level, not one step above it (SN-942)', () => {
    const mutedAtFive = { volume: 0.05, muted: true };
    expect(stepVolume(mutedAtFive, 1, 0.05)).toEqual({ volume: 0.05, muted: false });
    const twoNotches = { volume: 0.05, muted: true };
    expect(stepVolume(twoNotches, 2, 0.05)).toEqual({ volume: 0.1, muted: false });
    const mutedAtZero = { volume: 0, muted: true };
    expect(stepVolume(mutedAtZero, 1, 0.05)).toEqual({ volume: 0.05, muted: false });
  });

  it('restores audible volume in one click when toggling mute at 0% (SN-787 / SN-920)', () => {
    const unmutedZero = { volume: 0, muted: false };
    expect(toggleVolumeMute(unmutedZero, 0.7)).toEqual({ volume: 0.7, muted: false });

    const mutedZero = { volume: 0, muted: true };
    expect(toggleVolumeMute(mutedZero, 0)).toEqual({ volume: 0.5, muted: false });

    const audible = { volume: 0.6, muted: false };
    expect(toggleVolumeMute(audible, 0.6)).toEqual({ volume: 0.6, muted: true });
  });
});
