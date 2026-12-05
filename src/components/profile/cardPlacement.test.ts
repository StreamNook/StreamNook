import { describe, expect, it } from 'vitest';
import { estimateProfileCardHeight, initialProfileCardPosition } from './cardPlacement';

describe('in-window profile card placement', () => {
  it('uses 0.88 * innerHeight for member cards so late sections never lift the card', () => {
    expect(estimateProfileCardHeight(1000, false, true)).toBe(880);
    expect(estimateProfileCardHeight(1000, false, false)).toBe(400);
    expect(estimateProfileCardHeight(1000, true, false)).toBe(700);

    const placed = initialProfileCardPosition({ x: 600, y: 700 }, 402, { height: 1000 }, false, true);
    expect(placed.y).toBe(1000 - 880 - 10);
  });
});
