// Run with: npm test
//
// The uptime clock feeds both the chat header and the Compact View chips, so a
// mistake at the hour boundary or in the zero-padding is visible every second.

import { test } from 'vitest';
import assert from 'node:assert/strict';

import { formatLiveFor, formatShortCount, formatViewerCount, formatUptimeClock, pickLiveStartedAt } from './streamStats.ts';

const NOW = Date.parse('2026-08-20T12:00:00.000Z');
const startedAgo = (ms: number) => new Date(NOW - ms).toISOString();

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;

test('live-for reads minutes, then hours and minutes, dropping a zero rest', () => {
  assert.equal(formatLiveFor(startedAgo(20 * SECOND), NOW), '1m');
  assert.equal(formatLiveFor(startedAgo(41 * MINUTE + 30 * SECOND), NOW), '41m');
  assert.equal(formatLiveFor(startedAgo(HOUR), NOW), '1h');
  assert.equal(formatLiveFor(startedAgo(2 * HOUR + 13 * MINUTE), NOW), '2h 13m');
  assert.equal(formatLiveFor(startedAgo(31 * HOUR + 5 * MINUTE), NOW), '31h 5m');
});

test('live-for is empty with no start, a bad one, or one in the future', () => {
  assert.equal(formatLiveFor('', NOW), '');
  assert.equal(formatLiveFor(undefined, NOW), '');
  assert.equal(formatLiveFor('not a date', NOW), '');
  assert.equal(formatLiveFor(new Date(NOW + MINUTE).toISOString(), NOW), '');
});

test('switches to H:MM:SS exactly at the first hour', () => {
  assert.equal(formatUptimeClock(startedAgo(59 * MINUTE + 59 * SECOND), NOW), '59:59');
  assert.equal(formatUptimeClock(startedAgo(HOUR), NOW), '1:00:00');
});

test('pads minutes and seconds to two digits', () => {
  assert.equal(formatUptimeClock(startedAgo(HOUR + 2 * MINUTE + 3 * SECOND), NOW), '1:02:03');
  assert.equal(formatUptimeClock(startedAgo(5 * MINUTE + 7 * SECOND), NOW), '5:07');
});

test('does not pad the leading unit', () => {
  assert.equal(formatUptimeClock(startedAgo(7 * SECOND), NOW), '0:07');
  assert.equal(formatUptimeClock(startedAgo(12 * HOUR + 34 * MINUTE + 56 * SECOND), NOW), '12:34:56');
});

test('returns empty for a missing or unusable start time', () => {
  assert.equal(formatUptimeClock(undefined, NOW), '');
  assert.equal(formatUptimeClock(null, NOW), '');
  assert.equal(formatUptimeClock('', NOW), '');
  assert.equal(formatUptimeClock('not a timestamp', NOW), '');
});

test('clamps a start time in the future instead of going negative', () => {
  assert.equal(formatUptimeClock(startedAgo(-5 * MINUTE), NOW), '0:00');
  assert.equal(formatUptimeClock(startedAgo(0), NOW), '0:00');
});

test('abbreviates viewer counts at the thousand and million boundaries', () => {
  assert.equal(formatViewerCount(0), '0');
  assert.equal(formatViewerCount(999), '999');
  assert.equal(formatViewerCount(1000), '1.0K');
  assert.equal(formatViewerCount(12300), '12.3K');
  assert.equal(formatViewerCount(999949), '999.9K');
  // Rounding up to the next unit takes the next unit's letter.
  assert.equal(formatViewerCount(999950), '1.0M');
  assert.equal(formatViewerCount(999999), '1.0M');
  assert.equal(formatViewerCount(1000000), '1.0M');
  assert.equal(formatViewerCount(1234567), '1.2M');
});

test('the chat header counts from Rust, and never from a recording or a missing start', () => {
  const rust = '2026-08-20T09:00:00Z';
  const stream = '2026-08-20T11:59:00Z';
  // Rust has answered: its start wins, live or under a VOD of a live channel.
  assert.equal(pickLiveStartedAt(rust, stream, false), rust);
  assert.equal(pickLiveStartedAt(rust, '', false), rust);
  assert.equal(pickLiveStartedAt(rust, stream, true), rust);
  // Before Rust answers (or for Kick and friends): the stream's own start.
  assert.equal(pickLiveStartedAt(null, stream, false), stream);
  assert.equal(pickLiveStartedAt(undefined, stream, false), stream);
  // A MultiNook tile's synthesized stream has no start: show nothing, not now.
  assert.equal(pickLiveStartedAt(null, '', false), '');
  // Under a VOD, clip or offline chat the stream's date is the video's.
  assert.equal(pickLiveStartedAt(null, stream, true), '');
  assert.equal(pickLiveStartedAt('', stream, true), '');
});

test('short counts drop a zero tenth and keep any other', () => {
  assert.equal(formatShortCount(136000), '136K');
  assert.equal(formatShortCount(136049), '136K');
  assert.equal(formatShortCount(136400), '136.4K');
  assert.equal(formatShortCount(1000000), '1M');
  assert.equal(formatShortCount(999999), '1M');
  assert.equal(formatShortCount(1600000), '1.6M');
  assert.equal(formatShortCount(10000), '10K');
  assert.equal(formatShortCount(999), '999');
  assert.equal(formatShortCount(0), '0');
});
