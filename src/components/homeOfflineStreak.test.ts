import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const home = readFileSync(join(__dirname, 'Home.tsx'), 'utf8');

describe('offline favorite watch streak label', () => {
  it('is an image with a label that counts one stream in the singular', () => {
    const at = home.indexOf('aria-label={`Watch streak:');
    expect(at).toBeGreaterThan(0);
    const mark = home.slice(Math.max(0, at - 400), at + 200);
    expect(mark).toContain('role="img"');
    expect(mark).toContain("offlineStreak === 1 ? 'stream' : 'streams'");
  });

  it('adds the streak to the card label when there is one', () => {
    expect(home).toContain("offlineStreak > 0 ? `, ${offlineStreak}-stream watch streak` : ''");
  });
});
