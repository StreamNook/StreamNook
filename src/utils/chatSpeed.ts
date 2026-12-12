// Messages per minute, from a counter that only goes up. Reads it every couple of seconds and
// keeps the last minute of readings; before a minute has passed it scales up what it has.
export const SPEED_SAMPLE_MS = 2000;
const WINDOW_MS = 60_000;
const ENOUGH_MS = 6000;

export interface SpeedSample {
  at: number;
  total: number;
}

/** `samples` with one more reading. A counter that went back is a new chat, so it starts over. */
export function withSample(samples: readonly SpeedSample[], next: SpeedSample): SpeedSample[] {
  const last = samples[samples.length - 1];
  if (last && next.total < last.total) return [next];
  const kept = samples.filter((sample) => next.at - sample.at <= WINDOW_MS);
  return [...kept, next];
}

/** Null until there is enough to say anything honest. */
export function messagesPerMinute(samples: readonly SpeedSample[]): number | null {
  const first = samples[0];
  const last = samples[samples.length - 1];
  if (!first || last.at - first.at < ENOUGH_MS) return null;
  return Math.round(((last.total - first.total) * WINDOW_MS) / (last.at - first.at));
}
