import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(__dirname, '..', '..', '..');
const read = (rel: string) => readFileSync(resolve(root, rel), 'utf8');

describe('Android watch section placement', () => {
  it('places the How you watch row in a group after Your Twitch on YouScreen whenever signed in', () => {
    const you = read('src/mobile/screens/YouScreen.tsx');
    const authGate = you.indexOf('{currentUser?.user_id && (');
    const yourTwitch = you.indexOf('Your Twitch', authGate);
    const howYouWatch = you.indexOf('How you watch', authGate);
    const openOn = you.indexOf('Open the app on');
    expect(authGate).toBeGreaterThan(-1);
    expect(yourTwitch).toBeGreaterThan(authGate);
    expect(howYouWatch).toBeGreaterThan(yourTwitch);
    expect(howYouWatch).toBeLessThan(openOn);
    expect(you).toContain('Your day, week and streaks');
    expect(you).toContain('<WatchSheet');
  });

  it('places SheetWatchSection after Recent messages in UserProfileSheet', () => {
    const sheet = read('src/mobile/profile/UserProfileSheet.tsx');
    const recent = sheet.indexOf('Recent messages');
    const watch = sheet.indexOf('<SheetWatchSection', recent);
    expect(recent).toBeGreaterThan(-1);
    expect(watch).toBeGreaterThan(recent);
  });
});
