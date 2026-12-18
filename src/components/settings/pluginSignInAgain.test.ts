import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// SN-307: a plugin that runs on the Drops sign-in (Autopilot) needs a way back
// when that sign-in stops working. Settings > Plugins offers "Sign in again" on
// the plugin's Twitch login row: sign out of Drops, then the usual approval.
const src = readFileSync(join(__dirname, 'PluginsSettings.tsx'), 'utf8');

describe('Sign in again on a plugin\'s Twitch login', () => {
  const at = src.indexOf("label={t('plugins-settings-sign-in-again')}");

  it('says Sign in again in the English catalog', () => {
    const catalog = readFileSync(join(__dirname, '..', '..', '..', 'src-tauri', 'crates', 'sn-i18n', 'locales', 'en-US.ftl'), 'utf8');
    expect(catalog).toMatch(/^plugins-settings-sign-in-again = Sign in again$/m);
  });

  it('is offered for the Drops sign-in only, and not while the login is revoked', () => {
    expect(at).toBeGreaterThan(-1);
    const guard = src.lastIndexOf("kind === 'twitch.android' && state !== 'revoked'", at);
    expect(guard).toBeGreaterThan(-1);
    expect(at - guard).toBeLessThan(200);
  });

  it('signs out of Drops before asking for approval again', () => {
    const body = src.slice(at, at + 400);
    const out = body.indexOf("invoke('drops_logout')");
    const back = body.indexOf("invoke('connect_twitch_approval')");
    expect(out).toBeGreaterThan(-1);
    expect(back).toBeGreaterThan(out);
  });
});
