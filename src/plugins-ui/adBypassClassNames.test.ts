// The Ad-Free plugin panel is styled by the app's stylesheet, which Tailwind
// builds only from class names the app's own source spells out. A class used
// only in the plugin's panel is never generated, so the panel renders unstyled
// with no error anywhere. Every class token in the plugin's panel source must
// therefore also appear, as a whole token, somewhere in the app's `src/`.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = resolve(__dirname, '..', '..');
const pluginSrc = join(root, 'plugins', 'ad-bypass', 'ui', 'src');
const appSrc = join(root, 'src');
const THIS_FILE = resolve(__filename);

function filesUnder(dir: string, keep: (name: string) => boolean): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules') continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...filesUnder(full, keep));
    else if (keep(name)) out.push(full);
  }
  return out;
}

const CLASS_ATTRIBUTE = /\bclass(?:Name)?\s*=\s*(?:"([^"]*)"|\{\s*`([^`]*)`\s*\}|\{\s*'([^']*)'\s*\})/g;

function classTokens(source: string): Set<string> {
  const tokens = new Set<string>();
  for (const match of source.matchAll(CLASS_ATTRIBUTE)) {
    const text = (match[1] ?? match[2] ?? match[3] ?? '').replace(/\$\{[^}]*\}/g, ' ');
    for (const token of text.split(/\s+/)) {
      if (token) tokens.add(token);
    }
  }
  return tokens;
}

const CLASS_CHAR = /[A-Za-z0-9_\-:/[\]%.#]/;

function appearsAsWholeToken(token: string, corpus: string): boolean {
  let from = 0;
  for (;;) {
    const at = corpus.indexOf(token, from);
    if (at < 0) return false;
    const before = at === 0 ? '' : corpus[at - 1];
    const after = corpus[at + token.length] ?? '';
    if (!CLASS_CHAR.test(before) && !CLASS_CHAR.test(after)) return true;
    from = at + 1;
  }
}

describe('the class tokens helper', () => {
  it('reads plain, template and quoted-expression class names and drops interpolations', () => {
    const source = [
      '<div className="flex gap-2" />',
      '<div className={`a-b ${tone} c-d`} />',
      "<div className={'e-f'} />",
    ].join('\n');
    expect([...classTokens(source)].sort()).toEqual(['a-b', 'c-d', 'e-f', 'flex', 'gap-2']);
  });

  it('matches whole tokens only', () => {
    expect(appearsAsWholeToken('px-3', 'className="flex px-3 py-1"')).toBe(true);
    expect(appearsAsWholeToken('px-3', 'className="flex px-35"')).toBe(false);
    expect(appearsAsWholeToken('px-3', 'className="flex xpx-3"')).toBe(false);
    expect(appearsAsWholeToken('text-[12px]', "'text-[12px]'")).toBe(true);
  });
});

describe.skipIf(!existsSync(pluginSrc))('the Ad-Free panel classes', () => {
  it('every class the plugin panel uses is one the app itself spells out', () => {
    const corpus = filesUnder(appSrc, (n) => /\.(tsx?|css|html)$/.test(n))
      .filter((f) => resolve(f) !== THIS_FILE)
      .map((f) => readFileSync(f, 'utf8'))
      .join('\n');
    const missing = new Map<string, string[]>();
    for (const file of filesUnder(pluginSrc, (n) => /\.tsx?$/.test(n) && !/\.test\./.test(n))) {
      for (const token of classTokens(readFileSync(file, 'utf8'))) {
        if (!appearsAsWholeToken(token, corpus)) {
          missing.set(token, [...(missing.get(token) ?? []), file.slice(pluginSrc.length + 1)]);
        }
      }
    }
    expect([...missing.entries()]).toEqual([]);
  });
});
