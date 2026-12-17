import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const src = readFileSync(new URL('./RewardsScreen.tsx', import.meta.url), 'utf8');
const catchBlock = src.slice(src.indexOf("Logger.warn('[Rewards] load failed:'"), src.indexOf('}, []);', src.indexOf("Logger.warn('[Rewards] load failed:'")));

describe('Rewards first load', () => {
  it('a failed read never shows the approve card to someone who already approved', () => {
    expect(catchBlock).not.toMatch(/connected:\s*false/);
    expect(catchBlock).toMatch(/setFirstLoadFailed\(true\)/);
  });

  it('a failed first read offers a retry instead of loading forever', () => {
    expect(src).toMatch(/drops === null && firstLoadFailed/);
    expect(src).toMatch(/t\('rewards-screen-unreachable'\)/);
    const catalog = readFileSync(new URL('../../../src-tauri/crates/sn-i18n/locales/en-US.ftl', import.meta.url), 'utf8');
    expect(catalog).toMatch(/^rewards-screen-unreachable = Couldn't reach Twitch · Tap to try again$/m);
  });
});
