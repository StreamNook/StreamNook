import { describe, expect, it } from 'vitest';
import { nextTitleBarGiveWay } from './titleBarGiveWay';

// The door with the folded search beside it is about 76 px; the readouts give
// back about 160 px, the search label about 100 px.
const NEED = 76;
const READOUTS = 160;
const LABEL = 100;

describe('nextTitleBarGiveWay', () => {
  it('gives up nothing while the centre has its room', () => {
    expect(nextTitleBarGiveWay(0, 300, NEED, [])).toBe(0);
    expect(nextTitleBarGiveWay(0, NEED, NEED, [])).toBe(0);
  });

  it('hides the readouts first when the centre is squeezed (the SN-757 window)', () => {
    expect(nextTitleBarGiveWay(0, 0, NEED, [])).toBe(1);
  });

  it('folds the search next if hiding the readouts was not enough', () => {
    expect(nextTitleBarGiveWay(1, NEED - 10, NEED, [READOUTS])).toBe(2);
  });

  it('never goes past the last step', () => {
    expect(nextTitleBarGiveWay(4, -50, NEED, [READOUTS, LABEL, 280, 120])).toBe(4);
    expect(nextTitleBarGiveWay(2, -50, NEED, [READOUTS, LABEL], 2)).toBe(2);
  });

  it('hides secondary chrome then centre/account on miniplayer widths to preserve drag clearance (SN-768)', () => {
    const SECONDARY = 280;
    const CENTRE = 120;
    expect(nextTitleBarGiveWay(2, NEED - 10, NEED, [READOUTS, LABEL])).toBe(3);
    expect(nextTitleBarGiveWay(3, NEED - 10, NEED, [READOUTS, LABEL, SECONDARY])).toBe(4);
    expect(nextTitleBarGiveWay(4, NEED + CENTRE + 8, NEED, [READOUTS, LABEL, SECONDARY, CENTRE])).toBe(3);
    expect(nextTitleBarGiveWay(3, NEED + SECONDARY + 8, NEED, [READOUTS, LABEL, SECONDARY, CENTRE])).toBe(2);
  });

  it('unfolds the search before bringing the readouts back', () => {
    // Room for the label again, not yet for the readouts too.
    expect(nextTitleBarGiveWay(2, NEED + LABEL + 8, NEED, [READOUTS, LABEL])).toBe(1);
    expect(nextTitleBarGiveWay(1, NEED + 8, NEED, [READOUTS, LABEL])).toBe(1);
    expect(nextTitleBarGiveWay(1, NEED + READOUTS + 8, NEED, [READOUTS, LABEL])).toBe(0);
  });

  it('does not flip at the boundary', () => {
    // Taken at exactly room = need - 1; with the space back the room is
    // need - 1 + LABEL, which must stay below need + slack + LABEL.
    expect(nextTitleBarGiveWay(1, NEED - 1, NEED, [READOUTS])).toBe(2);
    expect(nextTitleBarGiveWay(2, NEED - 1 + LABEL, NEED, [READOUTS, LABEL])).toBe(2);
  });

  it('passes straight through a step with nothing to give (no readouts shown)', () => {
    expect(nextTitleBarGiveWay(0, NEED - 5, NEED, [])).toBe(1);
    expect(nextTitleBarGiveWay(1, NEED - 5, NEED, [0])).toBe(2);
    // And back: the empty step returns as soon as the room is there.
    expect(nextTitleBarGiveWay(1, NEED + 8, NEED, [0, LABEL])).toBe(0);
  });

  it('keeps a step whose width was never measured', () => {
    expect(nextTitleBarGiveWay(1, 1000, NEED, [])).toBe(1);
  });
});
