import { beforeEach, describe, expect, it } from 'vitest';
import { resetStripesForTests, stripeFor } from './chatStripes';

/** Draw a list top to bottom the way ChatMessageList does. */
function draw(ids: string[]): boolean[] {
  let above: boolean | null = null;
  return ids.map((id) => {
    const stripe = stripeFor({ id }, id, above);
    above = stripe;
    return stripe;
  });
}

describe('chat row stripes', () => {
  beforeEach(() => resetStripesForTests());

  it('alternate down a fresh list', () => {
    expect(draw(['a', 'b', 'c', 'd'])).toEqual([false, true, false, true]);
  });

  it('keep their stripe when the oldest rows are trimmed', () => {
    draw(['a', 'b', 'c', 'd']);
    // The cap trims a and b; e and f arrive.
    expect(draw(['c', 'd', 'e', 'f'])).toEqual([false, true, false, true]);
    // Trimming one row (an odd count) used to flip every row under :nth-child.
    expect(draw(['d', 'e', 'f', 'g'])).toEqual([true, false, true, false]);
  });

  it('are the same when a row is asked for again', () => {
    draw(['a', 'b']);
    expect(stripeFor({ id: 'b' }, 'b', null)).toBe(true);
  });

  it('follow the row above for a row with no id', () => {
    const above = stripeFor({ id: 'x' }, 'x', null);
    const text = '@badges=;user-id=1 :someone PRIVMSG #c :hi';
    expect(stripeFor(text, null, above)).toBe(!above);
    expect(stripeFor(text, null, null)).toBe(!above);
  });
});
