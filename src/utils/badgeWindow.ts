// Badge window display helpers.
//
// Resolving a badge's earn window (campaign timestamps, stamps in the copy,
// prose like "Dec 19 – Jan 01") lives in Rust, services/badge_window.rs; the
// runs it produces are read against the clock by windowStatusAt in
// services/badgeStanding.ts. What remains here is formatting for display.

import type { WindowRun } from '../services/badgeStanding';

export type BadgeWindowStatus = 'available' | 'coming-soon' | 'expired';

/**
 * The year a year-less range in badge copy ("Dec 1-12", "Dec 19 – Jan 01") is
 * shown in: the year of the window Rust resolved (badge_window.rs reads
 * year-less copy in the year the badge was added). Without that window, `null`,
 * and the range is shown without a year. Never today's year: last year's copy
 * would then read as open again every time its month comes round.
 */
export function proseRangeYear(runs: WindowRun[] | null | undefined): number | null {
  const first = runs?.find((r) => r.start_ms != null)?.start_ms ?? runs?.find((r) => r.end_ms != null)?.end_ms;
  return first != null ? new Date(first).getFullYear() : null;
}

const FULL_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const FULL_MONTH = `(${FULL_MONTHS.join('|')})`;
// "December 2 – December 13", "February 14–28", "February 27 to March 2". A
// range whose end carries a year ("June 24 – July 12, 2025") is left alone.
const FULL_MONTH_RANGE = new RegExp(
  String.raw`\b${FULL_MONTH}\s+(\d{1,2})(?:st|nd|rd|th)?\s*(?:[–—-]|to|through|until)\s*(?:${FULL_MONTH}\s+)?(\d{1,2})(?:st|nd|rd|th)?(?!\d)(?!,?\s*\d{4})`,
);

export interface YearlessRange {
  index: number;
  length: number;
  /** Months 0-11. */
  startMonth: number;
  startDay: number;
  endMonth: number;
  endDay: number;
}

/**
 * The first year-less range written with full month names in badge copy, or
 * `null`. The page shows it in `proseRangeYear`'s year like the short forms;
 * left as plain text, last year's "December 2 – December 13" read as open.
 */
export function yearlessFullMonthRange(text: string): YearlessRange | null {
  const m = FULL_MONTH_RANGE.exec(text);
  if (!m) return null;
  const startMonth = FULL_MONTHS.indexOf(m[1]);
  return {
    index: m.index,
    length: m[0].length,
    startMonth,
    startDay: Number(m[2]),
    endMonth: m[3] ? FULL_MONTHS.indexOf(m[3]) : startMonth,
    endDay: Number(m[4]),
  };
}

const ISO_STAMP = String.raw`\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?Z?`;

/** Scraped copy arrives with entities intact, which breaks the dash regexes. */
export function decodeHtmlEntities(text: string): string {
  let result = text;

  result = result.replace(/&#(\d+);/g, (_match, dec) => String.fromCharCode(parseInt(dec, 10)));
  result = result.replace(/&#x([0-9a-fA-F]+);/g, (_match, hex) =>
    String.fromCharCode(parseInt(hex, 16))
  );

  const entities: Record<string, string> = {
    '&amp;': '&',
    '&lt;': '<',
    '&gt;': '>',
    '&quot;': '"',
    '&apos;': "'",
    '&nbsp;': ' ',
    '&ndash;': '–',
    '&mdash;': '—',
  };
  for (const [entity, char] of Object.entries(entities)) {
    result = result.split(entity).join(char);
  }
  return result;
}

/**
 * Render a badge's `date_info` for display. Any ISO stamp in it becomes local
 * wall-clock text; prose windows ("Dec 1-12") are already readable and pass
 * through untouched.
 *
 * Sources emit these stamps in UTC, so a raw one is not just machine-looking,
 * it tells the reader the wrong time. A bare stamp with no zone suffix is
 * therefore read as UTC rather than as local. The year is shown only when it is
 * not the current one, which keeps the common case short enough for a toast.
 */
export function formatBadgeDateInfo(dateInfo?: string | null, now: number = Date.now()): string {
  if (!dateInfo) return '';
  const currentYear = new Date(now).getFullYear();
  return decodeHtmlEntities(dateInfo)
    .replace(new RegExp(ISO_STAMP, 'g'), (stamp) => {
      const date = new Date(/[Zz]$/.test(stamp) ? stamp : `${stamp}Z`);
      if (isNaN(date.getTime())) return stamp;
      return date.toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        ...(date.getFullYear() === currentYear ? {} : { year: 'numeric' }),
        hour: 'numeric',
        minute: '2-digit',
      });
    })
    .trim();
}
