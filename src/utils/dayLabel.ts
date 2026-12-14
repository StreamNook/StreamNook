// Day buckets for list headers. Calendar days rather than rolling windows: "Today" has to mean
// today, or a header is worse than none.
import { formatWhen } from './formatWhen';

/** Labels timestamps by day as of `at`. Formatting a date is slow, so each day is worded once. */
export function dayLabeler(at: Date = new Date()): (timestamp: number) => string {
  const dayStart = (daysAgo: number) => new Date(at.getFullYear(), at.getMonth(), at.getDate() - daysAgo).getTime();
  const today = dayStart(0);
  const tomorrow = dayStart(-1);
  const yesterday = dayStart(1);
  const weekAgo = dayStart(6);
  const worded = new Map<number, string>();
  return (timestamp) => {
    if (timestamp >= today && timestamp < tomorrow) return 'Today';
    if (timestamp >= yesterday && timestamp < today) return 'Yesterday';
    const day = new Date(timestamp).setHours(0, 0, 0, 0);
    let label = worded.get(day);
    if (label === undefined) {
      label = formatWhen(timestamp, 'en-US', timestamp >= weekAgo ? { weekday: 'long' } : { month: 'short', day: 'numeric' });
      worded.set(day, label);
    }
    return label;
  };
}
