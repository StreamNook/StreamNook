// Day buckets for list headers. Calendar days rather than rolling windows: "Today" has to mean
// today, or a header is worse than none.
import type { TranslateFn } from '../i18n';
import type { AppFormatter } from '../i18n/format';

/** Labels timestamps by day as of `at`. Formatting a date is slow, so each day is worded once. */
export function dayLabeler(
  t: TranslateFn,
  fmt: Pick<AppFormatter, 'date'>,
  at: Date = new Date(),
): (timestamp: number) => string {
  const dayStart = (daysAgo: number) => new Date(at.getFullYear(), at.getMonth(), at.getDate() - daysAgo).getTime();
  const today = dayStart(0);
  const tomorrow = dayStart(-1);
  const yesterday = dayStart(1);
  const weekAgo = dayStart(6);
  const worded = new Map<number, string>();
  return (timestamp) => {
    if (timestamp >= today && timestamp < tomorrow) return t('day-label-today');
    if (timestamp >= yesterday && timestamp < today) return t('day-label-yesterday');
    const day = new Date(timestamp).setHours(0, 0, 0, 0);
    let label = worded.get(day);
    if (label === undefined) {
      label = fmt.date(timestamp, timestamp >= weekAgo ? { weekday: 'long' } : { month: 'short', day: 'numeric' });
      worded.set(day, label);
    }
    return label;
  };
}
