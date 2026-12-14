import { beforeEach, describe, expect, it } from 'vitest';
import { resetStripesForTests, stripesFor } from './chatStripes';

const rows = (ids: string[]) => ids.map((id) => ({ row: { id }, id }));
const draw = (ids: string[]) => stripesFor(rows(ids));

describe('chat row stripes', () => {
  beforeEach(() => resetStripesForTests());

  it('alternate down a fresh list', () => {
    expect(draw(['a', 'b', 'c', 'd'])).toEqual([false, true, false, true]);
  });

  it('keep their stripe when the oldest rows are trimmed', () => {
    draw(['a', 'b', 'c', 'd']);
    // The cap trims a and b; e and f arrive.
    expect(draw(['c', 'd', 'e', 'f'])).toEqual([false, true, false, true]);
    // Trimming one row (an odd count) must not flip every row under :nth-child.
    expect(draw(['d', 'e', 'f', 'g'])).toEqual([true, false, true, false]);
  });

  it('alternate across the seam when history loads above live rows', () => {
    draw(['x', 'y']);
    const out = draw(['h1', 'h2', 'h3', 'x', 'y', 'z']);
    for (let i = 1; i < out.length; i++) expect(out[i], `rows ${i - 1} and ${i}`).toBe(!out[i - 1]);
  });

  it('are the same when a row is drawn again', () => {
    draw(['a', 'b']);
    expect(draw(['b'])).toEqual([true]);
  });

  it('follow the row above for a row with no id', () => {
    const text = '@badges=;user-id=1 :someone PRIVMSG #c :hi';
    const out = stripesFor([{ row: { id: 'x' }, id: 'x' }, { row: text, id: null }]);
    expect(out[1]).toBe(!out[0]);
    expect(stripesFor([{ row: text, id: null }])).toEqual([out[1]]);
  });
});
