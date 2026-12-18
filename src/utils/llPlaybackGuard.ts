// Module-scoped automatic reload cap and contiguous-buffer playhead clamp for
// live HLS playback (`VideoPlayer.tsx`, SN-607). Kept in its own module so
// reload tracking survives `<VideoPlayer key={streamUrl} />` remounts across
// `restartStream()` calls and stays pure/testable without DOM or Plyr.

export const AUTO_RELOAD_CAP = 4;
const AUTO_RELOAD_WINDOW_MS = 60_000;

const autoReloadTrack: { channel: string; times: number[] } = { channel: '', times: [] };

export function resetAutoReloadTrack(channel?: string): void {
  if (!channel || autoReloadTrack.channel === channel.toLowerCase()) {
    autoReloadTrack.times = [];
  }
}

/** Record an automatic reload attempt for `channel` at `now`. Returns `true`
 *  when allowed, or `false` once `AUTO_RELOAD_CAP` reloads occurred inside
 *  `AUTO_RELOAD_WINDOW_MS`. */
export function recordAutoReloadAttempt(channel: string, now: number = Date.now()): boolean {
  const key = channel.toLowerCase();
  if (autoReloadTrack.channel !== key) {
    autoReloadTrack.channel = key;
    autoReloadTrack.times = [];
  }
  autoReloadTrack.times = autoReloadTrack.times.filter((t) => now - t < AUTO_RELOAD_WINDOW_MS);
  if (autoReloadTrack.times.length >= AUTO_RELOAD_CAP) {
    return false;
  }
  autoReloadTrack.times.push(now);
  return true;
}

/** Clamp a low-latency target playhead strictly into a contiguous buffered
 *  range so WebKit on macOS never seeks into an unbuffered gap between disjoint
 *  TimeRanges and wedges at HAVE_METADATA (SN-607). */
export function clampToBufferedRange(
  pos: number,
  ct: number,
  ranges: ReadonlyArray<readonly [number, number]>,
): { target: number; skip: boolean } {
  if (ranges.length === 0) return { target: pos, skip: false };
  const inRange = (t: number) => ranges.find(([s, e]) => e > s && t >= s && t <= e);
  const ctRange = inRange(ct);
  if (ctRange && Math.abs(ct - pos) < 1.5) {
    return { target: ct, skip: true };
  }
  const posRange = inRange(pos);
  if (posRange) {
    const [s, e] = posRange;
    return { target: Math.min(pos, Math.max(s, e - 0.1)), skip: false };
  }
  const [lastStart, lastEnd] = ranges[ranges.length - 1];
  if (lastEnd > lastStart) {
    return {
      target: Math.min(Math.max(pos, lastStart), Math.max(lastStart, lastEnd - 0.1)),
      skip: false,
    };
  }
  return { target: pos, skip: false };
}
