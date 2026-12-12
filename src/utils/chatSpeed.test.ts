import { describe, expect, it } from 'vitest';
import { messagesPerMinute, withSample, type SpeedSample } from './chatSpeed';

const run = (readings: [number, number][]) =>
  readings.reduce<SpeedSample[]>((kept, [seconds, total]) => withSample(kept, { at: seconds * 1000, total }), []);

describe('chat speed', () => {
  it('waits for a few seconds of chat before it says anything', () => {
    expect(messagesPerMinute([])).toBeNull();
    expect(messagesPerMinute(run([[0, 100], [4, 120]]))).toBeNull();
    expect(messagesPerMinute(run([[0, 100], [4, 120], [6, 130]]))).toBe(300);
  });

  it('counts the last minute only', () => {
    expect(messagesPerMinute(run([[0, 0], [30, 900], [60, 900], [90, 900], [120, 900]]))).toBe(0);
    expect(messagesPerMinute(run([[0, 0], [60, 84]]))).toBe(84);
  });

  it('starts over when the counter does', () => {
    const samples = run([[0, 500], [10, 600], [12, 3]]);
    expect(samples).toHaveLength(1);
    expect(messagesPerMinute(samples)).toBeNull();
  });
});
