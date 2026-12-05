// Run with: npm test
// Node strips the types natively, so no test runner is needed.
//
// Display formatting only. Window parsing and classification moved to Rust
// (src-tauri/src/services/badge_window.rs), where their cases are tested.

import { test } from 'vitest';
import assert from 'node:assert/strict';

import { readFileSync } from 'node:fs';
import { decodeHtmlEntities, formatBadgeDateInfo, proseRangeYear, yearlessFullMonthRange } from './badgeWindow.ts';

const at = (iso: string) => new Date(iso).getTime();

// Asserted by property, not against a literal string: the output is
// locale- and timezone-dependent, so a fixed expectation would only pass in the
// zone it was written in.
test('date_info: an ISO stamp is rendered as local wall-clock text', () => {
  const out = formatBadgeDateInfo('2026-07-24T07:00:00Z');
  assert.ok(!out.includes('T'), `still machine-shaped: ${out}`);
  assert.ok(!out.includes('Z'), `still carries a zone suffix: ${out}`);
  assert.ok(out.length > 0);
});

test('date_info: a stamp with no zone suffix is read as UTC, not as local', () => {
  assert.equal(
    formatBadgeDateInfo('2026-07-24T07:00'),
    formatBadgeDateInfo('2026-07-24T07:00:00Z')
  );
});

test('date_info: prose windows are already readable and pass through', () => {
  assert.equal(formatBadgeDateInfo('Dec 1-12'), 'Dec 1-12');
  assert.equal(formatBadgeDateInfo(''), '');
  assert.equal(formatBadgeDateInfo(undefined), '');
});

test('date_info: the year appears only when it is not the current one', () => {
  const stamp = '2026-07-24T07:00:00Z';
  assert.ok(!formatBadgeDateInfo(stamp, at('2026-11-01T00:00:00Z')).includes('2026'));
  // Mid-year on purpose: a Jan 1 UTC instant is still the previous year in any
  // zone behind UTC, which would make this assertion pass or fail by locale.
  assert.ok(formatBadgeDateInfo(stamp, at('2027-06-01T00:00:00Z')).includes('2026'));
});

// Ugly Sweater (Holiday Hoopla 2025): "between Dec 1- 12", added 1 December
// 2025. In December 2026 the detail page showed "December 1, 2026 – December
// 12, 2026", and viewers took last year's badge for an open one.
test('a year-less range shows the year of the resolved window, not this year', () => {
  const runs2025 = [{ start_ms: at('2025-12-01T12:00:00Z'), end_ms: at('2025-12-12T12:00:00Z') }];
  assert.equal(proseRangeYear(runs2025), 2025);
  // An open-start window still names its year.
  assert.equal(proseRangeYear([{ start_ms: null, end_ms: at('2025-06-01T12:00:00Z') }]), 2025);
  // No window (not resolved yet, or none): no year at all, never today's.
  assert.equal(proseRangeYear(null), null);
  assert.equal(proseRangeYear([]), null);
});

// Clip the Halls and the 2024 Pixel Hearts: "December 2 – December 13" and
// "December 3–15" with full month names went out as plain text, which on
// December 4 2026 read as open.
test('year-less ranges with full month names are found, and ranges with a year are not', () => {
  const clip = 'during the campaign period (December 2 – December 13). Simply';
  const r = yearlessFullMonthRange(clip);
  assert.ok(r);
  assert.deepEqual(
    { s: r.startMonth, sd: r.startDay, e: r.endMonth, ed: r.endDay, text: clip.substr(r.index, r.length) },
    { s: 11, sd: 2, e: 11, ed: 13, text: 'December 2 – December 13' },
  );
  assert.deepEqual(
    (({ startMonth, startDay, endMonth, endDay }) => [startMonth, startDay, endMonth, endDay])(
      yearlessFullMonthRange('from December 3–15.')!,
    ),
    [11, 3, 11, 15],
  );
  assert.deepEqual(
    (({ startMonth, startDay, endMonth, endDay }) => [startMonth, startDay, endMonth, endDay])(
      yearlessFullMonthRange('from February 27 to March 2 only')!,
    ),
    [1, 27, 2, 2],
  );
  // A range that carries its year is the full-date pattern's, not this one's.
  assert.equal(yearlessFullMonthRange('June 24 – July 12, 2025'), null);
  assert.equal(yearlessFullMonthRange('December 6, 2025 – December 7, 2025'), null);
  // A bare date is not a range.
  assert.equal(yearlessFullMonthRange('added December 3'), null);
});

test('the badge detail never stamps today\'s year onto year-less copy', () => {
  const src = readFileSync(new URL('../components/BadgeDetailOverlay.tsx', import.meta.url), 'utf8');
  assert.ok(src.includes('proseRangeYear(windowRuns)'), 'year-less ranges read the resolved window');
  assert.ok(src.includes('yearlessFullMonthRange(text)'), 'full month names are dated too');
  assert.ok(!/new Date\(currentYear,/.test(src), 'a year-less range built in the current year');
  assert.ok(!/new Date\(\)\.getFullYear\(\)/.test(src), 'the overlay reads the clock for a year');
});

test('decodes the entities that scraped copy arrives with', () => {
  assert.equal(decodeHtmlEntities('Dec 6 &ndash; Dec 7'), 'Dec 6 – Dec 7');
  assert.equal(decodeHtmlEntities('Chaos Orb &#8220;PoE2&#8221;'), 'Chaos Orb “PoE2”');
});
