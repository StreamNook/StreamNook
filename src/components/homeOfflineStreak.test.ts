import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { streakWording } from '../utils/streakWording';
import { t } from '../i18n';

const home = readFileSync(join(__dirname, 'Home.tsx'), 'utf8');
const mark = readFileSync(join(__dirname, 'ui', 'StreakMark.tsx'), 'utf8');

describe('offline favorite watch streak label', () => {
  it('is an image whose label names the streak by the one wording, in the singular for one stream', () => {
    expect(mark).toContain('role="img"');
    expect(mark).toContain('aria-label={streakWording(count, t)}');
    expect(streakWording(1, t)).toBe('1-stream watch streak');
    expect(home).toContain('<StreakMark count={offlineStreak} />');
  });

  it('adds the streak to the card label when there is one', () => {
    expect(home).toContain("offlineStreak > 0");
    expect(home).toContain("t('home-offline-chat-streak-aria', { user: user.user_name, count: offlineStreak })");
    const catalog = readFileSync(
      join(__dirname, '..', '..', 'src-tauri', 'crates', 'sn-i18n', 'locales', 'en-US.ftl'),
      'utf8',
    );
    expect(catalog).toMatch(/^home-offline-chat-streak-aria = .*\{ \$count \}-stream watch streak/m);
  });
});
