import { describe, expect, it } from 'vitest';
import { CHAT_MESSAGE_LIMIT, LENGTH_COUNTER_FROM, composerLengthCounterShows } from './composerLength';

describe('composer length label', () => {
  it('stays hidden for ordinary messages, so a new line grows the box by one line only', () => {
    expect(composerLengthCounterShows(0)).toBe(false);
    expect(composerLengthCounterShows(12)).toBe(false);
    expect(composerLengthCounterShows(LENGTH_COUNTER_FROM - 1)).toBe(false);
  });

  it('shows as the limit comes into view and past it', () => {
    expect(composerLengthCounterShows(LENGTH_COUNTER_FROM)).toBe(true);
    expect(composerLengthCounterShows(CHAT_MESSAGE_LIMIT)).toBe(true);
    expect(composerLengthCounterShows(CHAT_MESSAGE_LIMIT + 40)).toBe(true);
  });
});
