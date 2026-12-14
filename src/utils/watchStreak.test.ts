import { describe, expect, it } from 'vitest';
import { watchStreakFor } from './watchStreak';

describe('watchStreakFor', () => {
  const streaks = { '676': 12 };

  it('reads a Twitch row by its user id', () => {
    expect(watchStreakFor(streaks, { provider: 'twitch', user_id: '676' })).toBe(12);
    expect(watchStreakFor(streaks, { user_id: '676' })).toBe(12);
  });

  it('is zero for a Twitch row with no streak', () => {
    expect(watchStreakFor(streaks, { provider: 'twitch', user_id: '1' })).toBe(0);
  });

  it('never reads a Kick row whose numeric id matches a Twitch one', () => {
    expect(watchStreakFor(streaks, { provider: 'kick', user_id: '676' })).toBe(0);
  });
});
