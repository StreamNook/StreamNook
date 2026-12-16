import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { forgetTierRefusal, learnedTierCap, noteTierPlayed, noteTierStepDown } from './tierRefusal';
import { defaultMultiNookQuality } from '../stores/multiNookStore';
import { useAppStore } from '../stores/AppStore';

describe('a region that refuses tiers above 1080p (SN-19)', () => {
  beforeEach(() => {
    const saved = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => saved.get(k) ?? null,
      setItem: (k: string, v: string) => void saved.set(k, v),
      removeItem: (k: string) => void saved.delete(k),
    });
  });

  afterEach(() => {
    forgetTierRefusal();
    useAppStore.setState((s) => ({ settings: { ...s.settings, quality: 'best' } }));
  });

  it('is learned only once a stepped-down tile actually plays at 1080p', () => {
    noteTierStepDown('slot-a');
    expect(learnedTierCap()).toBeNull();
    noteTierPlayed('slot-a', '1080p60');
    expect(learnedTierCap()).toBe('1080p60');
  });

  it('is not learned from a tile that never stepped down', () => {
    noteTierPlayed('slot-b', '1080p60');
    expect(learnedTierCap()).toBeNull();
  });

  it('is not learned when the stepped-down tile plays at some other tier', () => {
    noteTierStepDown('slot-c');
    noteTierPlayed('slot-c', '1440p60');
    expect(learnedTierCap()).toBeNull();
  });

  it('starts later tiles at the learned tier when the viewer asked for the best quality', () => {
    useAppStore.setState((s) => ({ settings: { ...s.settings, quality: 'best' } }));
    expect(defaultMultiNookQuality()).toBe('best');
    noteTierStepDown('slot-d');
    noteTierPlayed('slot-d', '1080p60');
    expect(defaultMultiNookQuality()).toBe('1080p60');
  });

  it('never overrides a quality the viewer chose', () => {
    noteTierStepDown('slot-e');
    noteTierPlayed('slot-e', '1080p60');
    useAppStore.setState((s) => ({ settings: { ...s.settings, quality: '720p60' } }));
    expect(defaultMultiNookQuality()).toBe('720p60');
    expect(defaultMultiNookQuality('1440p60')).toBe('1440p60');
  });
});
