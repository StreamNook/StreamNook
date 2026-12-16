// The paused-stream rules, as pure functions the player, the lock-screen
// session and their tests share. No DOM, no timers of its own.

/** Paused this long, resuming jumps back to live (Rust parks the relay at the
 *  same mark: earning_gate::PARK_AFTER). */
export const RESYNC_AFTER_PAUSE_MS = 30_000;
/** Paused AND backgrounded this long, the media card and its service stand down. */
export const STAND_DOWN_AFTER_MS = 10 * 60_000;
// Checked against the WALL clock once a minute rather than one 10-minute timer:
// Chromium's timers run on a monotonic clock that stops in deep sleep, so a
// single long timer could sit for hours on a sleeping phone. A minute check
// catches up on the first wake.
const STAND_DOWN_CHECK_MS = 60_000;

/** A pause the viewer did not choose (a phone call or another app taking the
 *  sound, leaving the app with Background play off, a clip played over the
 *  stream) lasting this long comes back at the live edge. Picking up where it
 *  stopped left the stream that far behind for good: the governor closes at
 *  most a few seconds a minute, and past its rewind mark not at all (SN-287).
 *  Shorter, the loader never stopped and the governor closes the gap. */
export const INTERRUPTION_RESYNC_MS = 4_000;

/** "When you unpause" set to Jump to live (SN-247 / SN-302): a pause the
 *  viewer chose this long comes back at the live edge. It is the moment the
 *  player stops downloading (the engine's own stop-load span), so a blink of a
 *  pause still picks up in place. */
export const LIVE_UNPAUSE_RESYNC_MS = 2_000;

/** Whether playing again starts over at the live edge. `chosen`: the viewer
 *  paused it (the player's button, the media card, a headset), which keeps
 *  their place until the relay parks, unless `goLive` (the viewer's "When you
 *  unpause: Jump to live") sends it to the edge after a moment. An
 *  interruption keeps its own, sooner, rule either way. */
export function resyncOnResume(pausedAt: number | null, now: number, chosen = true, goLive = false): boolean {
  if (pausedAt === null) return false;
  const limit = !chosen ? INTERRUPTION_RESYNC_MS : goLive ? LIVE_UNPAUSE_RESYNC_MS : RESYNC_AFTER_PAUSE_MS;
  return now - pausedAt >= limit;
}

/** The behind-live watchdog after a pause that resumed in place: the distance
 *  from live is the viewer's own place, not a drought, so the watchdog holds
 *  off until the playhead is back near the edge (SN-248). */
export function resumedPlaceHolds(resumedInPlace: boolean, behind: number, cushion: number): boolean {
  return resumedInPlace && behind > cushion + 3;
}

export type SurfaceLossAction = 'none' | 'downshift' | 'pause';

/** The player lost its surface (screen off, or hidden without PiP). Background
 *  play on keeps the audio (audio rendition); off pauses. PiP is a surface. */
export function surfaceLossAction(o: { inPip: boolean; playing: boolean; backgroundPlay: boolean }): SurfaceLossAction {
  if (o.inPip || !o.playing) return 'none';
  return o.backgroundPlay ? 'downshift' : 'pause';
}

export interface StandDownDeps {
  now(): number;
  schedule(fn: () => void, ms: number): () => void;
  onDue(): void;
}

export function createStandDownWatch(deps: StandDownDeps) {
  let since: number | null = null;
  let cancel: (() => void) | null = null;
  const check = () => {
    cancel = null;
    if (since === null) return;
    if (deps.now() - since >= STAND_DOWN_AFTER_MS) {
      since = null;
      deps.onDue();
      return;
    }
    cancel = deps.schedule(check, STAND_DOWN_CHECK_MS);
  };
  return {
    arm(): void {
      if (since !== null) return;
      since = deps.now();
      cancel = deps.schedule(check, STAND_DOWN_CHECK_MS);
    },
    disarm(): void {
      since = null;
      cancel?.();
      cancel = null;
    },
    get armed(): boolean {
      return since !== null;
    },
  };
}
