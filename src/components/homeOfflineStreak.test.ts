import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { streakWording } from '../utils/streakWording';

const home = readFileSync(join(__dirname, 'Home.tsx'), 'utf8');
const mark = readFileSync(join(__dirname, 'ui', 'StreakMark.tsx'), 'utf8');

describe('offline favorite watch streak label', () => {
  it('is an image whose label names the streak by the one wording, in the singular for one stream', () => {
    expect(mark).toContain('role="img"');
    expect(mark).toContain('aria-label={streakWording(count)}');
    expect(streakWording(1)).toBe('1-stream watch streak');
    expect(home).toContain('<StreakMark count={offlineStreak} />');
  });

  it('adds the streak to the card label when there is one', () => {
    expect(home).toContain("offlineStreak > 0 ? `, ${offlineStreak}-stream watch streak` : ''");
  });
});
