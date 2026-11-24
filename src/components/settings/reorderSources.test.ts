// @vitest-environment node
//
// Source pins for the Badge order list (SN-296) that happy-dom cannot see:
// every Reorder.Item drags only from its grip (round 2, Minor 13) and snaps
// back instantly with motion off (round 3, Minor 1), and the three settings
// scrollers are framer layout scrollers so rows never jump while Reorder
// auto-scrolls a drag (DESIGN-C 3.6 Scrollers).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (rel: string) => readFileSync(new URL(rel, import.meta.url), 'utf8').replace(/\r\n/g, '\n');

describe('Badge order list sources', () => {
  const list = read('./ReorderList.tsx');
  const items = [...list.matchAll(/<Reorder\.Item\b([\s\S]*?)\n\s*>\n/g)].map((m) => m[1]);

  // Fails without dragListener={false}: the whole row drags and framer sets
  // touch-action pan-x on it, which blocks scrolling Settings on phones.
  it('every Reorder.Item drags only from its grip', () => {
    expect(items.length).toBeGreaterThan(0);
    for (const props of items) expect(props).toContain('dragListener={false}');
  });

  // Fails without the instant snap-back (probe 7 is the real check).
  it('every Reorder.Item snaps back instantly while motion is off', () => {
    for (const props of items) expect(props).toContain('dragTransition={p.instant ? INSTANT_SNAP : undefined}');
    expect(read('./reorderState.ts')).toContain('export const INSTANT_SNAP = { type: false } as unknown as InertiaOptions;');
  });

  // Fails while a scroller is a plain div.
  it.each([
    ['../SettingsDialog.tsx', /<motion\.div\s+layoutScroll\s+ref=\{contentRef\}/],
    ['../multichat/ChatOnlySettingsModal.tsx', /<motion\.div layoutScroll ref=\{contentRef\}/],
    ['../../mobile/screens/SettingsScreen.tsx', /<motion\.div\s+layoutScroll\s+ref=\{scrollRef\}/],
  ])('%s scrolls in a layoutScroll motion.div', (file, pattern) => {
    expect(read(file)).toMatch(pattern);
  });
});
