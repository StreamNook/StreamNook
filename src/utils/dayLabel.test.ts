import { describe, expect, it } from 'vitest';
import { t } from '../i18n';
import { formatNow } from '../i18n/format';
import { dayLabeler } from './dayLabel';
import { formatWhen } from './formatWhen';

const at = new Date(2026, 11, 13, 9, 30);
const day = (date: number, hour = 12) => new Date(2026, 11, date, hour).getTime();

describe('dayLabeler', () => {
  it('names calendar days, not rolling windows', () => {
    const label = dayLabeler(t, formatNow(), at);
    expect(label(day(13, 0))).toBe('Today');
    expect(label(day(12, 23))).toBe('Yesterday');
    expect(label(day(11))).toBe('Friday');
    expect(label(day(7, 0))).toBe('Monday');
    expect(label(day(6, 23))).toBe('Dec 6');
  });
});

describe('formatWhen', () => {
  it('reads the same as the browser call it stands in for', () => {
    const options = { hour: 'numeric', minute: '2-digit' } as const;
    expect(formatWhen(at, 'en-US', options)).toBe(at.toLocaleString('en-US', options));
    expect(formatWhen(at.getTime(), [], { weekday: 'long' })).toBe(at.toLocaleString([], { weekday: 'long' }));
    expect(formatWhen(at, 'de-DE', options)).toBe(at.toLocaleString('de-DE', options));
  });

  it('answers a date that is not one instead of throwing', () => {
    expect(formatWhen(new Date('nope'), 'en-US', { month: 'short' })).toBe('Invalid Date');
  });
});
