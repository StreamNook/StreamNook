import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

vi.mock('@tauri-apps/api/core', () => ({ convertFileSrc: (p: string) => p }));

// Counts tones started on the shared context: each play is one oscillator.
let tonesStarted = 0;
// Every gain node's param, so a test can read the volume it was set to.
let gains: Array<{ value?: number }> = [];

class FakeAudioContext {
  state = 'running';
  currentTime = 0;
  destination = {};
  resume() { return Promise.resolve(); }
  createOscillator() {
    const param = { setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} };
    return { type: '', frequency: param, connect() {}, start() { tonesStarted += 1; }, stop() {} };
  }
  createGain() {
    const param = { value: undefined as number | undefined, setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} };
    gains.push(param);
    return { gain: param, connect() {} };
  }
}

describe('playNotificationSound', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(1_000_000);
    tonesStarted = 0;
    gains = [];
    vi.stubGlobal('window', { AudioContext: FakeAudioContext });
    vi.resetModules();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('plays one tone for a burst of go-live notifications', async () => {
    const { playNotificationSound } = await import('./notificationSound');
    for (let i = 0; i < 7; i++) playNotificationSound('boop');
    expect(tonesStarted).toBe(1);
  });

  it('plays again once the gap has passed', async () => {
    const { playNotificationSound } = await import('./notificationSound');
    playNotificationSound('boop');
    vi.advanceTimersByTime(1999);
    playNotificationSound('whisper');
    expect(tonesStarted).toBe(1);
    vi.advanceTimersByTime(1);
    playNotificationSound('whisper');
    expect(tonesStarted).toBe(2);
  });

  it('does not gate the settings preview', async () => {
    const { playNotificationSound, playSound } = await import('./notificationSound');
    playNotificationSound('boop');
    playSound('boop');
    playSound('tick');
    expect(tonesStarted).toBe(3);
  });

  it('plays a retro tone as its run of notes', async () => {
    const { playSound } = await import('./notificationSound');
    playSound('morse');
    // ... -- ... is eight marks.
    expect(tonesStarted).toBe(8);
  });

  it('awaits resume() when the shared AudioContext is suspended (SN-789)', async () => {
    let resumeCalls = 0;
    class SuspendedAudioContext extends FakeAudioContext {
      state = 'suspended';
      resume() {
        resumeCalls += 1;
        this.state = 'running';
        return Promise.resolve();
      }
    }
    vi.stubGlobal('window', { AudioContext: SuspendedAudioContext });
    vi.resetModules();
    const { playSound } = await import('./notificationSound');
    playSound('boop');
    expect(resumeCalls).toBe(1);
    expect(tonesStarted).toBe(0);
    await Promise.resolve();
    expect(tonesStarted).toBe(1);
  });

  it('recreates a closed AudioContext on next play (SN-789)', async () => {
    const instances: FakeAudioContext[] = [];
    class TrackingAudioContext extends FakeAudioContext {
      constructor() {
        super();
        instances.push(this);
      }
    }
    vi.stubGlobal('window', { AudioContext: TrackingAudioContext });
    vi.resetModules();
    const { playSound } = await import('./notificationSound');
    playSound('boop');
    expect(instances).toHaveLength(1);
    instances[0].state = 'closed';
    playSound('boop');
    expect(instances).toHaveLength(2);
    expect(tonesStarted).toBe(2);
  });

  it('prefers receivedAtMs over skewed sentAtMs and skips backfill in playSoundThrottled (SN-789)', async () => {
    const { playSoundThrottled } = await import('./notificationSound');
    const now = Date.now();
    // Backfill never plays even when fresh.
    playSoundThrottled({ key: 'p1', soundId: 'boop', fromBackfill: true, receivedAtMs: now, sentAtMs: now });
    expect(tonesStarted).toBe(0);
    // Skewed server clock (>15s behind) still plays when local receivedAtMs is fresh.
    playSoundThrottled({ key: 'p1', soundId: 'boop', fromBackfill: false, receivedAtMs: now - 200, sentAtMs: now - 30_000 });
    expect(tonesStarted).toBe(1);
  });

  it('falls back to boop and evicts broken Audio elements when custom sound fails (SN-789)', async () => {
    let audioConstructed = 0;
    class FailingAudio {
      dataset: Record<string, string> = {};
      volume = 1;
      currentTime = 0;
      error: { code: number } | null = null;
      constructor() {
        audioConstructed += 1;
      }
      play() {
        this.error = { code: 4 };
        const err = new Error('unsupported source');
        err.name = 'NotSupportedError';
        return Promise.reject(err);
      }
    }
    vi.stubGlobal('Audio', FailingAudio);
    const { playSoundFile } = await import('./notificationSound');
    playSoundFile('file:custom1', 'C:/Users/zoox/Desktop/ping.mp3', 100);
    await Promise.resolve();
    await Promise.resolve();
    expect(tonesStarted).toBe(1);
    // Evicted after error so next call creates a fresh element instead of reusing the broken one.
    playSoundFile('file:custom1', 'C:/Users/zoox/Desktop/ping.mp3', 100);
    expect(audioConstructed).toBe(2);
  });

  describe('playTestNotificationSound', () => {
    const on = { play_sound: true, sound_type: 'boop' };

    it('plays on every press, whatever the shared gate holds', async () => {
      const { playNotificationSound, playTestNotificationSound } = await import('./notificationSound');
      playTestNotificationSound(on);
      playTestNotificationSound(on);
      playNotificationSound('boop');
      playTestNotificationSound(on);
      expect(tonesStarted).toBe(4);
    });

    it('plays at the picked volume', async () => {
      const { playTestNotificationSound } = await import('./notificationSound');
      playTestNotificationSound({ ...on, sound_volume: 50 });
      expect(tonesStarted).toBe(1);
      expect(gains.some((g) => g.value === 0.5)).toBe(true);
    });

    it('stays quiet with Sound off', async () => {
      const { playTestNotificationSound } = await import('./notificationSound');
      playTestNotificationSound({ ...on, play_sound: false });
      playTestNotificationSound(undefined);
      expect(tonesStarted).toBe(0);
    });

    it('gates bursts of automation sounds so simultaneous go-lives do not stack (SN-714)', async () => {
      const { playAutomationSound } = await import('./notificationSound');
      for (let i = 0; i < 6; i++) playAutomationSound('boop', 100);
      expect(tonesStarted).toBe(1);
      vi.advanceTimersByTime(1500);
      playAutomationSound('boop', 100);
      expect(tonesStarted).toBe(2);
    });

    it('respects longer retro durations like granvals before allowing the next notification ping (SN-714)', async () => {
      const { playNotificationSound } = await import('./notificationSound');
      playNotificationSound('granvals');
      const afterFirst = tonesStarted;
      vi.advanceTimersByTime(2100);
      playNotificationSound('boop');
      expect(tonesStarted).toBe(afterFirst);
      vi.advanceTimersByTime(1500);
      playNotificationSound('boop');
      expect(tonesStarted).toBe(afterFirst + 1);
    });
  });
});

describe('built-in tones', () => {
  it('every built-in has a label, and Rust accepts exactly the same ids', async () => {
    const { BUILT_IN_SOUNDS, SOUND_LABELS } = await import('./notificationSound');
    expect(Object.keys(SOUND_LABELS).sort()).toEqual([...BUILT_IN_SOUNDS].sort());
    const rules = readFileSync(resolve(__dirname, '..', '..', 'src-tauri/src/services/chat_rules.rs'), 'utf8');
    const list = rules.match(/const VALID_SOUND_IDS: \[&str; \d+\] = \[([^\]]*)\]/);
    expect(list).not.toBeNull();
    const rustIds = [...list![1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
    expect(rustIds.sort()).toEqual([...BUILT_IN_SOUNDS].sort());
  });
});
