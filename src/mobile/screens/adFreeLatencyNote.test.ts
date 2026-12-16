import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { descKey } from '../../components/settings/_primitives';

const NOTE = 'Removes ads before the video plays, so streams run a few seconds behind live.';
const LOCALES = ['en-US', 'de', 'es', 'fr', 'ja', 'pt-BR'];

describe('Ad-free playback says it runs behind live (SN-248)', () => {
  it('tells people the cost where they turn ad-free on', () => {
    const screen = readFileSync(resolve(__dirname, 'AdFreeSettings.tsx'), 'utf8');
    expect(screen).toContain(`'${NOTE}'`);
    expect(screen).toMatch(/Expect to be a few seconds behind live while this is on/);
  });

  it('has the note in every language', () => {
    const key = descKey(NOTE);
    for (const locale of LOCALES) {
      const ftl = readFileSync(resolve(__dirname, `../../../src-tauri/crates/sn-i18n/locales/${locale}.ftl`), 'utf8');
      expect(ftl, locale).toMatch(new RegExp(`^${key} = \\S`, 'm'));
    }
  });
});
