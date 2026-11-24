// @vitest-environment node
//
// Rust owns chat_design.badge_order and chat_design.hidden_badge_providers
// (adopt_backend_owned), so a page that resets either through updateSettings
// (`resetFor(...)`) is silently undone. They reset through edit_settings_list's
// reset op instead (DESIGN-C 3.3, round 2 Minor 7). This reads every source
// file under src/ (tests excepted) for a resetFor( call naming either field,
// in any quote style, in a tuple list, or as a chat_design object key.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = resolve(__dirname, '..', '..');
const NAMES = /\b(?:badge_order|hidden_badge_providers)\b/;

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(ts|tsx)$/.test(name) && !/\.test\.(ts|tsx)$/.test(name)) out.push(p);
  }
  return out;
}

/** Every `resetFor( ... )` call in `text`, with its whole argument list. */
function resetForCalls(text: string): string[] {
  const out: string[] = [];
  let at = text.indexOf('resetFor(');
  while (at !== -1) {
    let depth = 0;
    let i = at + 'resetFor'.length;
    for (; i < text.length; i++) {
      const c = text[i];
      if (c === '(') depth++;
      else if (c === ')') {
        depth--;
        if (depth === 0) break;
      }
    }
    out.push(text.slice(at, i + 1));
    at = text.indexOf('resetFor(', i);
  }
  return out;
}

const namesABadgeList = (call: string) => NAMES.test(call);

describe('the badge lists never reset through updateSettings', () => {
  it('the pin catches every spelling (fixture)', () => {
    const caught = [
      "resetFor(['chat_design.hidden_badge_providers', []])",
      'resetFor("chat_design.badge_order")',
      'resetFor(`chat_design.badge_order`)',
      "resetFor([['chat_design.hidden_badge_providers', []], ['chat_design.show_badges', true]])",
      "resetFor(['chat_design', { ...cd, badge_order: [] }])",
      "resetFor(\n  'chat_design.badge_order',\n)",
    ];
    for (const text of caught) {
      const calls = resetForCalls(`const x = ${text};`);
      expect(calls, text).toHaveLength(1);
      expect(namesABadgeList(calls[0]), text).toBe(true);
    }
    const fine = resetForCalls("const y = resetFor(['chat_design.show_third_party_badges', true]);");
    expect(fine).toHaveLength(1);
    expect(namesABadgeList(fine[0])).toBe(false);
  });

  // Fails on dev: ChatSettings.tsx resets hidden_badge_providers with resetFor.
  it('no source file resets either badge list with resetFor', () => {
    const hits: string[] = [];
    for (const file of walk(SRC)) {
      const text = readFileSync(file, 'utf8');
      for (const call of resetForCalls(text)) {
        if (namesABadgeList(call)) hits.push(`${relative(SRC, file).split(sep).join('/')}: ${call.replace(/\s+/g, ' ')}`);
      }
    }
    expect(hits).toEqual([]);
  });
});
