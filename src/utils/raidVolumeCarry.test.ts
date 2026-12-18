// A raid keeps the session volume, and the player's own saved-mute echo never undoes a newer mute.

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => null) }));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => {}), emit: vi.fn(async () => {}) }));
vi.mock('../bootPreload', () => ({ takePreloadedSettings: () => null }));

import { useAppStore } from '../stores/AppStore';
import { isOwnMuteEcho, persistPlayerVolume } from './mediaHold';
import { carrySessionAudioToNextStream, takeSessionAudioCarry } from './sessionAudioCarry';

const source = (rel: string) => readFileSync(resolve(__dirname, rel), 'utf8').replace(/\r\n/g, '\n');

describe('raid carries the session volume', () => {
  beforeEach(() => {
    takeSessionAudioCarry();
  });

  it('is offered once to the player build that opens the raided stream', () => {
    carrySessionAudioToNextStream(1000);
    expect(takeSessionAudioCarry(2000)).toBe(true);
    expect(takeSessionAudioCarry(2001)).toBe(false);
  });

  it('expires when the raided stream never opened', () => {
    carrySessionAudioToNextStream(1000);
    expect(takeSessionAudioCarry(1000 + 60000)).toBe(false);
  });

  it('is wired from the raid redirect into the player build', () => {
    expect(source('../stores/AppStore.ts')).toMatch(
      /carrySessionAudioToNextStream\(\);\s+await get\(\)\.startStream\(target\.user_login, target\)/,
    );
    const player = source('../components/VideoPlayer.tsx');
    expect(player).toContain('takeSessionAudioCarry()');
    expect(player).toContain('soloSessionAudio.key === audioKey || carriedByRaid');
  });
});

describe('own mute echo', () => {
  beforeEach(() => {
    useAppStore.setState({ updateSettings: async () => {} });
  });

  it('recognizes a mute it just saved, and nothing else', () => {
    const base = useAppStore.getState().settings;
    useAppStore.setState({ settings: { ...base, video_player: { ...base.video_player, muted: true } } });
    persistPlayerVolume(0.4, false);
    const now = Date.now();
    expect(isOwnMuteEcho(false, now)).toBe(true);
    expect(isOwnMuteEcho(false, now + 5000)).toBe(false);
  });

  it('the settings effect ignores that echo', () => {
    const player = source('../components/VideoPlayer.tsx');
    expect(player).toContain('prev.muted !== playerSettings.muted && !isOwnMuteEcho(playerSettings.muted)');
  });
});
