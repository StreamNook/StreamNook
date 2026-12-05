import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(__dirname, '..', '..', '..');
const read = (rel: string) => readFileSync(resolve(root, rel), 'utf8');

describe('desktop watch section placement', () => {
  it('unifies WatchSection into ProfileOverview at the top of Overview, ahead of LinkedAccountsSection', () => {
    const settings = read('src/components/settings/ProfileSettings.tsx');
    const overview = read('src/components/settings/ProfileOverview.tsx');
    expect(overview).toContain('<WatchSection');
    expect(overview).toContain('useWatchSection');

    const overviewIdx = settings.indexOf("profileTab === 'overview'");
    const profileOverviewIdx = settings.indexOf('<ProfileOverview', overviewIdx);
    const linkedIdx = settings.indexOf('<LinkedAccountsSection />', overviewIdx);
    const customizeIdx = settings.indexOf("profileTab === 'customize'", overviewIdx);
    expect(overviewIdx).toBeGreaterThan(-1);
    expect(profileOverviewIdx).toBeGreaterThan(overviewIdx);
    expect(linkedIdx).toBeGreaterThan(profileOverviewIdx);
    expect(linkedIdx).toBeLessThan(customizeIdx);
    expect(settings).not.toContain('<OwnWatchSection');
  });

  it('places CardWatchSection as the last child of profile-body in UserProfileCard', () => {
    const card = read('src/components/UserProfileCard.tsx');
    const bodyStart = card.indexOf('key="profile-body"');
    const cardIdx = card.indexOf('<CardWatchSection', bodyStart);
    const bodyEnd = card.indexOf('</motion.div>', cardIdx);
    expect(bodyStart).toBeGreaterThan(-1);
    expect(cardIdx).toBeGreaterThan(bodyStart);
    expect(bodyEnd).toBeGreaterThan(cardIdx);
    expect(card.slice(cardIdx, bodyEnd)).not.toContain('<TwitchCardModerate');
  });
});
