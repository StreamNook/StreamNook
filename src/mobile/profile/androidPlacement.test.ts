import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(__dirname, '..', '..', '..');
const read = (rel: string) => readFileSync(resolve(root, rel), 'utf8');

const catalog = read('src-tauri/crates/sn-i18n/locales/en-US.ftl').replace(/\r\n/g, '\n');

describe('Android watch section placement', () => {
  it('places the How you watch row in a group after Your Twitch on YouScreen whenever signed in', () => {
    const you = read('src/mobile/screens/YouScreen.tsx');
    const authGate = you.indexOf('{currentUser?.user_id && (');
    const yourTwitch = you.indexOf("t('you-screen-your-twitch')", authGate);
    const howYouWatch = you.indexOf("t('you-screen-how-you-watch')", authGate);
    const openOn = you.indexOf("t('you-screen-open-on')");
    expect(catalog).toMatch(/^you-screen-your-twitch = Your Twitch$/m);
    expect(catalog).toMatch(/^you-screen-how-you-watch = How you watch$/m);
    expect(catalog).toMatch(/^you-screen-open-on = Open the app on$/m);
    expect(authGate).toBeGreaterThan(-1);
    expect(yourTwitch).toBeGreaterThan(authGate);
    expect(howYouWatch).toBeGreaterThan(yourTwitch);
    expect(howYouWatch).toBeLessThan(openOn);
    expect(you).toContain("t('you-screen-how-you-watch-detail')");
    expect(catalog).toMatch(/^you-screen-how-you-watch-detail = Your day, week and streaks$/m);
    expect(you).toContain('<WatchSheet');
  });

  it('places SheetWatchSection after Recent messages in UserProfileSheet', () => {
    const sheet = read('src/mobile/profile/UserProfileSheet.tsx');
    const recent = sheet.indexOf("t('m-user-profile-sheet-recent-messages')");
    expect(catalog).toMatch(/^m-user-profile-sheet-recent-messages = Recent messages$/m);
    const watch = sheet.indexOf('<SheetWatchSection', recent);
    expect(recent).toBeGreaterThan(-1);
    expect(watch).toBeGreaterThan(recent);
  });
});
