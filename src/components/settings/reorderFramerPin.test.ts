// @vitest-environment node
//
// Guard (passes on dev today, round 2 Minor 11): the badge order list's
// keyboard model (Space picks up, arrows move, Space drops, Escape cancels, in
// ReorderList.tsx) is the app's own, because framer-motion 13's Reorder has
// none. framer-motion 14 handles keys inside Reorder itself, which would
// double every key press on the grip. This fails only on an upgrade to 14 or
// later: check ReorderList's keys against the new Reorder before moving the pin.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = resolve(__dirname, '..', '..', '..');

describe('framer-motion pin', () => {
  it('stays on major 13 while ReorderList keeps its own keyboard model', () => {
    const installed = JSON.parse(readFileSync(resolve(root, 'node_modules', 'framer-motion', 'package.json'), 'utf8')) as {
      version: string;
    };
    expect(
      Number(installed.version.split('.')[0]),
      'framer-motion 14 handles Reorder keys itself, which would double the badge order grip keys',
    ).toBe(13);
  });
});
