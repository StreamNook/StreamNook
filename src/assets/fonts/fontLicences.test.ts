import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Satoshi is under Fontshare's ITF Free Font License, which forbids hosting the
// file in a repository (and converting it). scripts/fetch-fonts.mjs fetches it
// per machine at npm install instead. These tests keep it, and any other font
// whose licence has not been read, out of git.

const root = join(__dirname, '..', '..', '..');

function git(args: string[]): string | null {
  try {
    return execFileSync('git', args, { cwd: root, encoding: 'utf8' });
  } catch {
    return null;
  }
}

const tracked = git(['ls-files', '-z']);

/** Fonts under the SIL OFL, free to carry in a public repository. */
const OFL_FONTS = new Set([
  'Geist-Variable.woff2',
  'Inter-Variable.woff2',
  'Inter-VariableItalic.woff2',
  'Manrope-Variable.woff2',
  'Outfit-Variable.woff2',
  'SpaceGrotesk-Variable.woff2',
]);

/** Families under the ITF Free Font License: never tracked, in any format. */
const ITF_FAMILIES = [/satoshi/i];

const FONT_FILE = /\.(woff2?|ttf|otf|ttc|eot)$/i;

describe('font licences', () => {
  it.skipIf(tracked === null)('no ITF-licensed font is tracked by git', () => {
    const files = tracked!.split('\0').filter((f) => FONT_FILE.test(f));
    const itf = files.filter((f) => ITF_FAMILIES.some((re) => re.test(f)));
    expect(itf, 'fetched by scripts/fetch-fonts.mjs, never committed').toEqual([]);
  });

  it.skipIf(tracked === null)('every font the app bundles has a licence that allows the repository to carry it', () => {
    const appFonts = tracked!.split('\0').filter((f) => f.startsWith('src/assets/fonts/') && FONT_FILE.test(f));
    const unread = appFonts.filter((f) => !OFL_FONTS.has(f.slice('src/assets/fonts/'.length)));
    expect(unread, 'read the new font licence first; OFL goes in OFL_FONTS, anything else is fetched').toEqual([]);
  });

  it.skipIf(tracked === null)('git ignores the fetched Satoshi files', () => {
    for (const file of ['Satoshi-Variable.woff2', 'Satoshi-VariableItalic.woff2']) {
      expect(git(['check-ignore', '-q', '--no-index', `src/assets/fonts/${file}`]), file).not.toBeNull();
    }
  });

  it('npm install fetches Satoshi and a build refuses to ship without it', () => {
    const scripts = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).scripts as Record<string, string>;
    expect(scripts.postinstall).toContain('node scripts/fetch-fonts.mjs');
    expect(scripts.postinstall).not.toContain('--required');
    expect(scripts.prebuild).toContain('node scripts/fetch-fonts.mjs --required');
  });

  it('the fetch writes the exact files globals.css draws', () => {
    const css = readFileSync(join(root, 'src', 'styles', 'globals.css'), 'utf8');
    const script = readFileSync(join(root, 'scripts', 'fetch-fonts.mjs'), 'utf8');
    const named = [...css.matchAll(/assets\/fonts\/(Satoshi-[\w-]+\.woff2)/g)].map((m) => m[1]);
    expect(named.length).toBeGreaterThan(0);
    for (const file of new Set(named)) expect(script, file).toContain(`'${file}'`);
  });
});
