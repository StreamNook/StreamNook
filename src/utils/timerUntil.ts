/**
 * Calls `cb` once the clock has reached `at`, and hands it a time that is
 * never before `at`.
 *
 * Chromium rounds a fractional `setTimeout` delay down, so a timer armed for
 * `at - now` can fire up to a millisecond early. A callback that then reads
 * the clock and compares it with `at` sees the deadline not yet reached, does
 * nothing, and nothing arms it again. The delay is rounded up here, and the
 * time passed on is clamped to `at`, so the callback always sees its deadline
 * as reached.
 *
 * `now` is the clock `at` is on: `performance.now` by default, `Date.now` for
 * wall-clock deadlines. Returns a cancel function.
 */
export function setTimeoutUntil(at: number, cb: (now: number) => void, now: () => number = () => performance.now()): () => void {
  const timer = setTimeout(() => cb(Math.max(now(), at)), Math.max(0, Math.ceil(at - now())));
  return () => clearTimeout(timer);
}
