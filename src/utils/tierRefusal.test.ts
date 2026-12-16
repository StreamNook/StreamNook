import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { forgetTierRefusal, learnedTierCap, noteTierChosen, noteTierPlayed, noteTierStepDown } from './tierRefusal';
import { defaultMultiNookQuality } from '../stores/multiNookStore';
import { useAppStore } from '../stores/AppStore';

const DAY = 24 * 60 * 60 * 1000;

function learn(slot: string, at = Date.now()) {
  noteTierStepDown(slot);
  noteTierPlayed(slot, '1080p60', 1080, at);
}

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
    noteTierPlayed('slot-a', '1080p60', 1080);
    expect(learnedTierCap()).toBe('1080p60');
  });

  it('is not learned from a tile that never stepped down', () => {
    noteTierPlayed('slot-b', '1080p60', 1080);
    expect(learnedTierCap()).toBeNull();
  });

  it('is forgotten as soon as any tile plays above 1080p', () => {
    learn('slot-c');
    noteTierPlayed('slot-other', 'best', 1440);
    expect(learnedTierCap()).toBeNull();
  });

  it('is forgotten when the viewer picks Best or a higher tier in a tile', () => {
    learn('slot-d');
    noteTierChosen('720p60');
    expect(learnedTierCap()).toBe('1080p60');
    noteTierChosen('best');
    expect(learnedTierCap()).toBeNull();
    learn('slot-d2');
    noteTierChosen('1440p60 (source)');
    expect(learnedTierCap()).toBeNull();
  });

  it('lapses after a day', () => {
    const at = Date.now();
    learn('slot-e', at);
    expect(learnedTierCap(at + DAY - 1)).toBe('1080p60');
    expect(learnedTierCap(at + DAY + 1)).toBeNull();
  });

  it('starts later Twitch tiles at the learned tier while the viewer asked for the best quality', () => {
    expect(defaultMultiNookQuality()).toBe('best');
    learn('slot-f');
    expect(defaultMultiNookQuality()).toBe('1080p60');
    expect(defaultMultiNookQuality(undefined, 'twitch')).toBe('1080p60');
  });

  it('never caps Kick or YouTube tiles', () => {
    learn('slot-g');
    expect(defaultMultiNookQuality(undefined, 'kick')).toBe('best');
    expect(defaultMultiNookQuality(undefined, 'youtube')).toBe('best');
  });

  it('never overrides a quality the viewer chose', () => {
    learn('slot-h');
    useAppStore.setState((s) => ({ settings: { ...s.settings, quality: '720p60' } }));
    expect(defaultMultiNookQuality()).toBe('720p60');
    expect(defaultMultiNookQuality('1440p60')).toBe('1440p60');
  });
});
