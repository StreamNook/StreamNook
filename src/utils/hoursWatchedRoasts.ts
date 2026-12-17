// Hours-watched roast generator: one-liners (hoursRoasts.json, also read by the
// phones' Rust code) that turn a member's watch hours into something absurd.
// The picker is pure. Comparisons are brand-free and timeless on purpose (no
// show or movie names).
import type { TranslateFn } from '../i18n';
import type { AppFormatter } from '../i18n/format';
import data from './hoursRoasts.json';

export type RoastTone = 'roast' | 'neutral' | 'cute';

type Unit = 'days' | 'weeks' | 'movies' | 'seasons' | 'flights';

interface RoastLine {
  tone: RoastTone;
  text: string;
  requires?: Unit;
}

export interface PickedRoast {
  text: string;
  tone: RoastTone;
}

// Derived-unit divisors (hours / divisor, rounded):
//   days  = a full 24-hour day
//   weeks = a full-time 40-hour work week
//   movies = a ~2-hour feature film
//   seasons = a ~9-hour season of television (~22 episodes)
//   flights = a ~5-hour cross-country flight
const DIVISORS = data.divisors as Record<Unit, number>;
const POOL = (data.pool as RoastLine[]).map((line, index) => ({ ...line, index }));
const LOW_HOURS: { text: string; index: number }[] = (data.low_hours as string[]).map((text, index) => ({ text, index }));
const LOW_HOURS_MAX: number = data.low_hours_max;

// A templated line needs at least this many of its unit, so a plural never reads "1 full days".
const MIN_UNIT = 2;

const computeUnits = (hours: number): Record<Unit, number> => ({
  days: Math.round(hours / DIVISORS.days),
  weeks: Math.round(hours / DIVISORS.weeks),
  movies: Math.round(hours / DIVISORS.movies),
  seasons: Math.round(hours / DIVISORS.seasons),
  flights: Math.round(hours / DIVISORS.flights),
});

const renderPoolLine = (
  line: RoastLine & { index: number },
  units: Record<Unit, number>,
  t: TranslateFn,
  fmt: Pick<AppFormatter, 'number'>,
): string => {
  const key = `hours-watched-roasts-pool-${line.index}`;
  if (!line.requires) return t.or(key, line.text);
  const count = fmt.number(units[line.requires] ?? 0);
  return t.or(key, line.text.replace(`{${line.requires}}`, count), { count });
};

const at = <T,>(list: T[], r: number): T => list[Math.min(list.length - 1, Math.floor(r * list.length))];

/**
 * Pick a roast line for the given lifetime watch hours. Weights tone
 * 60/30/10 (roast/neutral/cute), only offers templated lines whose unit
 * rounds to 2 or more, and avoids repeating `last`, the line returned before.
 */
export const pickHoursRoast = (
  hours: number,
  t: TranslateFn,
  fmt: Pick<AppFormatter, 'number'>,
  rand: () => number = Math.random,
  last: string | null = null,
): PickedRoast => {
  if (!hours || hours < LOW_HOURS_MAX) {
    const rendered = LOW_HOURS.map((l) => t.or(`hours-watched-roasts-low-${l.index}`, l.text));
    const fresh = rendered.filter((text) => text !== last);
    return { text: at(fresh.length ? fresh : rendered, rand()), tone: 'roast' };
  }

  const units = computeUnits(hours);
  const eligible = POOL.filter((l) => !l.requires || (units[l.requires] ?? 0) >= MIN_UNIT);

  const r = rand();
  const tone: RoastTone = r < 0.6 ? 'roast' : r < 0.9 ? 'neutral' : 'cute';

  // Prefer the weighted tone, but never get stuck: fall back to any eligible
  // line, then ignore the no-repeat guard only as a last resort.
  let candidates = eligible.filter((l) => l.tone === tone && renderPoolLine(l, units, t, fmt) !== last);
  if (!candidates.length) candidates = eligible.filter((l) => renderPoolLine(l, units, t, fmt) !== last);
  if (!candidates.length) candidates = eligible;

  const line = at(candidates, rand());
  return { text: renderPoolLine(line, units, t, fmt), tone: line.tone };
};
