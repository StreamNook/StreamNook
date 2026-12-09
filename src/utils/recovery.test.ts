import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('hls.js', () => ({
  default: { Events: { LEVEL_UPDATED: 'hlsLevelUpdated', FRAG_BUFFERED: 'hlsFragBuffered' } },
}));

const { RESYNC_WINDOW_MS, followLiveAfterResync } = await import('./liveResync');
const { watchStalls } = await import('./stallWatchdog');
const { RECOVERY_COOLDOWN_MS, RECOVERY_MAX_REARMS, createRecovery, playerStillStuck } = await import('./recovery');

/** Just enough of hls.js for the resume check: listeners by event name and the
 *  start of the window the origin serves. */
function fakeHls() {
  type Listener = (e?: string, data?: unknown) => void;
  const on = new Map<string, Set<Listener>>();
  return {
    liveSyncPosition: null as number | null,
    latestLevelDetails: { fragmentStart: 0 } as { fragmentStart: number } | null,
    on(e: string, f: Listener) {
      if (!on.has(e)) on.set(e, new Set());
      on.get(e)!.add(f);
    },
    off(e: string, f: Listener) {
      on.get(e)?.delete(f);
    },
  };
}

/** A media element whose playhead stays pinned unless a test moves it. */
function fakeVideo() {
  const listeners = new Map<string, Set<() => void>>();
  return {
    paused: false,
    currentTime: 10,
    buffered: { length: 0, start: () => 0, end: () => 0 },
    addEventListener(e: string, f: () => void) {
      if (!listeners.has(e)) listeners.set(e, new Set());
      listeners.get(e)!.add(f);
    },
    removeEventListener(e: string, f: () => void) {
      listeners.get(e)?.delete(f);
    },
  };
}

describe('createRecovery', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  /** The player's shape: the resume check and the freeze watchdog both end in
   *  one guard, whose stop releases both checks. */
  const wired = (opts: { current?: () => boolean; refused?: () => boolean } = {}) => {
    const hls = fakeHls();
    const video = fakeVideo();
    const restart = vi.fn();
    const stop = vi.fn();
    const onFrozen = vi.fn();
    let stopResync: () => void = () => {};
    let stopWatch: () => void = () => {};
    const recover = createRecovery({
      current: opts.current ?? (() => true),
      refused: opts.refused ?? (() => false),
      stop: () => {
        stop();
        stopResync();
        stopWatch();
      },
      restart: (why: string) => restart(why),
    });
    stopResync = followLiveAfterResync(hls as never, video as never, () => recover('resume'));
    stopWatch = watchStalls(video as never, {
      onFrozen: () => {
        onFrozen();
        recover('frozen');
      },
    });
    return { restart, stop, onFrozen };
  };

  it('restarts once when the resume check and the freeze watchdog fire on the same tick', () => {
    const { restart, stop } = wired();
    vi.advanceTimersByTime(RESYNC_WINDOW_MS);
    expect(restart).toHaveBeenCalledTimes(1);
    expect(stop).toHaveBeenCalledTimes(1);
  });

  it('restarts once and stops once over 60 seconds of a pinned playhead', () => {
    const { restart, stop } = wired();
    vi.advanceTimersByTime(60_000);
    expect(restart).toHaveBeenCalledTimes(1);
    expect(stop).toHaveBeenCalledTimes(1);
  });

  it('stops the freeze watchdog with the restart, so it never fires again', () => {
    const video = fakeVideo();
    const restart = vi.fn();
    const onFrozen = vi.fn();
    let stopWatch: () => void = () => {};
    const recover = createRecovery({
      current: () => true,
      refused: () => false,
      stop: () => stopWatch(),
      restart,
    });
    stopWatch = watchStalls(video as never, {
      onFrozen: () => {
        onFrozen();
        recover();
      },
    });
    vi.advanceTimersByTime(60_000);
    expect(onFrozen).toHaveBeenCalledTimes(1);
    expect(restart).toHaveBeenCalledTimes(1);
  });

  it('runs nothing while refused, then restarts once when it is allowed', () => {
    let refused = true;
    const { restart, stop } = wired({ refused: () => refused });
    vi.advanceTimersByTime(RESYNC_WINDOW_MS);
    expect(restart).not.toHaveBeenCalled();
    expect(stop).not.toHaveBeenCalled();
    refused = false;
    vi.advanceTimersByTime(60_000);
    expect(restart).toHaveBeenCalledTimes(1);
    expect(stop).toHaveBeenCalledTimes(1);
  });

  it('runs nothing for a player that is no longer current', () => {
    const { restart, stop } = wired({ current: () => false });
    vi.advanceTimersByTime(60_000);
    expect(restart).not.toHaveBeenCalled();
    expect(stop).not.toHaveBeenCalled();
  });

  it('passes its arguments to the restart and says whether it ran', () => {
    const restart = vi.fn();
    const recover = createRecovery({
      current: () => true,
      refused: () => false,
      stop: () => {},
      restart: (why: string, quiet = true) => restart(why, quiet),
    });
    expect(recover('first', false)).toBe(true);
    expect(recover('second')).toBe(false);
    expect(restart).toHaveBeenCalledTimes(1);
    expect(restart).toHaveBeenCalledWith('first', false);
  });

  /** A guard whose restart returns a promise the test settles by hand, the
   *  way the player's restart does when it fails and leaves the player. */
  const settling = (
    opts: { current?: () => boolean; refused?: () => boolean; stillStuck?: () => boolean } = {},
  ) => {
    const settles: Array<{ fail: () => void; done: () => void }> = [];
    const restart = vi.fn(
      (..._why: string[]) =>
        new Promise<void>((done, fail) => {
          settles.push({ fail: () => fail(new Error('restart failed')), done: () => done() });
        }),
    );
    const onGiveUp = vi.fn();
    const recover = createRecovery({
      current: opts.current ?? (() => true),
      refused: opts.refused ?? (() => false),
      stop: () => {},
      restart,
      onGiveUp,
      stillStuck: opts.stillStuck,
    });
    const failLast = async () => {
      settles[settles.length - 1].fail();
      await vi.advanceTimersByTimeAsync(0);
    };
    return { recover, restart, onGiveUp, settles, failLast };
  };

  // A restart that fails leaves the player on a dead stream, so the recovery
  // must run again rather than stay used up for the player's whole life.
  it('re-arms after a restart that failed and left the same player', async () => {
    const { recover, restart, failLast } = settling();
    expect(recover()).toBe(true);
    await failLast();
    await vi.advanceTimersByTimeAsync(RECOVERY_COOLDOWN_MS);
    expect(recover()).toBe(true);
    expect(restart).toHaveBeenCalledTimes(2);
  });

  it('never fires while a restart is still running', async () => {
    const { recover, restart, settles } = settling();
    expect(recover()).toBe(true);
    await vi.advanceTimersByTimeAsync(10 * RECOVERY_COOLDOWN_MS);
    expect(recover()).toBe(false);
    expect(restart).toHaveBeenCalledTimes(1);
    settles[0].done();
    await vi.advanceTimersByTimeAsync(0);
    expect(recover()).toBe(true);
    expect(restart).toHaveBeenCalledTimes(2);
  });

  it('does not restart again within 15 seconds even when the restart fails at once', async () => {
    const { recover, restart, failLast } = settling();
    expect(recover()).toBe(true);
    await failLast();
    await vi.advanceTimersByTimeAsync(RECOVERY_COOLDOWN_MS - 1);
    expect(recover()).toBe(false);
    expect(restart).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(recover()).toBe(true);
  });

  it('doubles the wait before each re-armed restart', async () => {
    const { recover, restart, failLast } = settling();
    expect(recover()).toBe(true);
    for (const wait of [RECOVERY_COOLDOWN_MS, 2 * RECOVERY_COOLDOWN_MS, 4 * RECOVERY_COOLDOWN_MS]) {
      await failLast();
      await vi.advanceTimersByTimeAsync(wait - 1);
      expect(recover()).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
      expect(recover()).toBe(true);
    }
    expect(restart).toHaveBeenCalledTimes(1 + RECOVERY_MAX_REARMS);
  });

  it('gives up after every re-arm failed and calls onGiveUp once instead of restarting', async () => {
    const { recover, restart, onGiveUp, failLast } = settling();
    expect(recover()).toBe(true);
    for (let i = 0; i < RECOVERY_MAX_REARMS; i++) {
      await failLast();
      await vi.advanceTimersByTimeAsync(10 * RECOVERY_COOLDOWN_MS);
      expect(recover()).toBe(true);
    }
    await failLast();
    expect(onGiveUp).not.toHaveBeenCalled();
    expect(recover()).toBe(false);
    expect(onGiveUp).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(10 * RECOVERY_COOLDOWN_MS);
    expect(recover()).toBe(false);
    expect(onGiveUp).toHaveBeenCalledTimes(1);
    expect(restart).toHaveBeenCalledTimes(1 + RECOVERY_MAX_REARMS);
  });

  // A player that never plays again fires no watchdog, so without a follow-up
  // the viewer kept a frozen frame and never saw "Stream stopped".
  it('a player that never plays again reaches every restart and the give-up on its own', async () => {
    const { recover, restart, onGiveUp, failLast } = settling({ stillStuck: () => true });
    expect(recover('frozen')).toBe(true);
    for (let i = 0; i < RECOVERY_MAX_REARMS; i++) {
      await failLast();
      await vi.advanceTimersByTimeAsync(10 * RECOVERY_COOLDOWN_MS);
    }
    expect(restart).toHaveBeenCalledTimes(1 + RECOVERY_MAX_REARMS);
    expect(restart).toHaveBeenLastCalledWith('frozen');
    expect(onGiveUp).not.toHaveBeenCalled();
    await failLast();
    await vi.advanceTimersByTimeAsync(RECOVERY_COOLDOWN_MS);
    expect(onGiveUp).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(20 * RECOVERY_COOLDOWN_MS);
    expect(onGiveUp).toHaveBeenCalledTimes(1);
    expect(restart).toHaveBeenCalledTimes(1 + RECOVERY_MAX_REARMS);
  });

  it('keeps the same waits when it follows up on its own', async () => {
    const { recover, restart, failLast } = settling({ stillStuck: () => true });
    expect(recover()).toBe(true);
    await failLast();
    await vi.advanceTimersByTimeAsync(RECOVERY_COOLDOWN_MS - 1);
    expect(restart).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(restart).toHaveBeenCalledTimes(2);
  });

  it('leaves a player that plays again alone', async () => {
    let stuck = true;
    const { recover, restart, onGiveUp, failLast } = settling({ stillStuck: () => stuck });
    expect(recover()).toBe(true);
    stuck = false;
    await failLast();
    await vi.advanceTimersByTimeAsync(20 * RECOVERY_COOLDOWN_MS);
    expect(restart).toHaveBeenCalledTimes(1);
    expect(onGiveUp).not.toHaveBeenCalled();
  });

  it('tries the follow-up again later while a restart is refused', async () => {
    let refused = false;
    const { recover, restart, failLast } = settling({ stillStuck: () => true, refused: () => refused });
    expect(recover()).toBe(true);
    refused = true;
    await failLast();
    await vi.advanceTimersByTimeAsync(3 * RECOVERY_COOLDOWN_MS);
    expect(restart).toHaveBeenCalledTimes(1);
    refused = false;
    await vi.advanceTimersByTimeAsync(RECOVERY_COOLDOWN_MS);
    expect(restart).toHaveBeenCalledTimes(2);
  });

  it('runs nothing on its own without a stillStuck check', async () => {
    const { recover, restart, onGiveUp, failLast } = settling();
    expect(recover()).toBe(true);
    await failLast();
    await vi.advanceTimersByTimeAsync(20 * RECOVERY_COOLDOWN_MS);
    expect(restart).toHaveBeenCalledTimes(1);
    expect(onGiveUp).not.toHaveBeenCalled();
  });

  it('stays used up when the restart replaced the player', async () => {
    let current = true;
    const { recover, restart, settles } = settling({ current: () => current });
    expect(recover()).toBe(true);
    current = false;
    settles[0].done();
    await vi.advanceTimersByTimeAsync(0);
    current = true;
    await vi.advanceTimersByTimeAsync(10 * RECOVERY_COOLDOWN_MS);
    expect(recover()).toBe(false);
    expect(restart).toHaveBeenCalledTimes(1);
  });

  it('ends the follow-up chain once the player is no longer current', async () => {
    let current = true;
    const { recover, restart, failLast } = settling({ stillStuck: () => true, current: () => current });
    expect(recover()).toBe(true);
    await failLast();
    current = false;
    await vi.advanceTimersByTimeAsync(RECOVERY_COOLDOWN_MS);
    expect(vi.getTimerCount()).toBe(0);
    expect(restart).toHaveBeenCalledTimes(1);
  });

  it('a playhead pinned with media buffered still reaches the give-up', async () => {
    const media = { paused: false, readyState: 4, currentTime: 42 };
    let stoppedAt: number | null = null;
    const restart = vi.fn(() => Promise.reject(new Error('restart failed')));
    const onGiveUp = vi.fn();
    const recover = createRecovery({
      current: () => true,
      refused: () => false,
      stop: () => {
        stoppedAt = media.currentTime;
      },
      restart,
      onGiveUp,
      stillStuck: () => playerStillStuck(media, stoppedAt),
    });
    expect(recover()).toBe(true);
    await vi.advanceTimersByTimeAsync(20 * RECOVERY_COOLDOWN_MS);
    expect(restart).toHaveBeenCalledTimes(1 + RECOVERY_MAX_REARMS);
    expect(onGiveUp).toHaveBeenCalledTimes(1);
  });

  it('a playhead that moved since the stop is not stuck', () => {
    expect(playerStillStuck({ paused: false, readyState: 4, currentTime: 43 }, 42)).toBe(false);
    expect(playerStillStuck({ paused: false, readyState: 4, currentTime: 43 }, null)).toBe(false);
    expect(playerStillStuck({ paused: true, readyState: 4, currentTime: 43 }, 42)).toBe(true);
    expect(playerStillStuck({ paused: false, readyState: 2, currentTime: 43 }, 42)).toBe(true);
  });

  it('the player hands its restart promise back to the recovery', () => {
    const player = readFileSync(resolve(__dirname, '../components/VideoPlayer.tsx'), 'utf8');
    expect(player).toContain('return useAppStore.getState().restartStream(');
  });
});
