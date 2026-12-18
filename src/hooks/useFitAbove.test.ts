import { describe, expect, it } from 'vitest';
import { roomAbove, untransformedBottom } from './useFitAbove';

describe('roomAbove', () => {
  it('keeps the full height when there is room', () => {
    expect(roomAbove(1278, 40, 520)).toBe(520);
  });

  it('shrinks to the space between the menu and the column top', () => {
    // A short window: the menu's bottom sits 400 px below the column top.
    expect(roomAbove(440, 40, 520)).toBe(392);
  });

  it('never goes below a usable minimum', () => {
    expect(roomAbove(120, 40, 520)).toBe(160);
  });
});

describe('untransformedBottom', () => {
  it('leaves untransformed elements unchanged', () => {
    expect(untransformedBottom(500, 'none')).toBe(500);
    expect(untransformedBottom(500, '')).toBe(500);
  });

  it('removes active Framer Motion translateY from 2D and 3D transform matrices', () => {
    expect(untransformedBottom(510, 'matrix(0.98, 0, 0, 0.98, 0, 10)')).toBe(500);
    expect(untransformedBottom(506, 'matrix3d(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 6, 0, 1)')).toBe(500);
  });
});
