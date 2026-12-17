import { describe, expect, it } from 'vitest';
import {
  effectiveTurn,
  isTallPicture,
  nextTurn,
  turnAvailable,
  turnBox,
  turnDegrees,
  turnLabel,
} from './turnPicture';

describe('turn picture', () => {
  it('cycles clockwise, the other way, then back to normal', () => {
    expect(nextTurn('none')).toBe('cw');
    expect(nextTurn('cw')).toBe('ccw');
    expect(nextTurn('ccw')).toBe('none');
  });

  it('labels the next state', () => {
    expect(turnLabel('none')).toBe('Turn picture');
    expect(turnLabel('cw')).toBe('Turn the other way');
    expect(turnLabel('ccw')).toBe('Turn back');
  });

  it('turns 90 degrees each way', () => {
    expect(turnDegrees('none')).toBe(0);
    expect(turnDegrees('cw')).toBe(90);
    expect(turnDegrees('ccw')).toBe(-90);
  });

  it('calls a picture tall only when its height beats its width', () => {
    expect(isTallPicture(720, 1280)).toBe(true);
    expect(isTallPicture(1280, 720)).toBe(false);
    expect(isTallPicture(720, 720)).toBe(false);
    expect(isTallPicture(0, 0)).toBe(false);
  });

  it('is available only in landscape on a tall picture', () => {
    expect(turnAvailable(true, true)).toBe(true);
    expect(turnAvailable(false, true)).toBe(false);
    expect(turnAvailable(true, false)).toBe(false);
  });

  it('resets when the phone leaves landscape or the picture becomes wide', () => {
    expect(effectiveTurn('cw', true, true)).toBe('cw');
    expect(effectiveTurn('ccw', true, true)).toBe('ccw');
    expect(effectiveTurn('cw', false, true)).toBe('none');
    expect(effectiveTurn('ccw', true, false)).toBe('none');
  });

  it('swaps the box against the container when turned', () => {
    expect(turnBox('none')).toEqual({
      width: '100cqw',
      height: '100cqh',
      transform: 'translate(-50%, -50%) rotate(0deg)',
    });
    expect(turnBox('cw').width).toBe('100cqh');
    expect(turnBox('cw').height).toBe('100cqw');
    expect(turnBox('ccw').transform).toBe('translate(-50%, -50%) rotate(-90deg)');
  });

  it('composes horizontal flip before rotation so mirrored video stays screen-horizontal when turned (SN-941)', () => {
    expect(turnBox('none', false).transform).toBe('translate(-50%, -50%) rotate(0deg)');
    expect(turnBox('none', true).transform).toBe('translate(-50%, -50%) scaleX(-1) rotate(0deg)');
    expect(turnBox('cw', true)).toEqual({
      width: '100cqh',
      height: '100cqw',
      transform: 'translate(-50%, -50%) scaleX(-1) rotate(90deg)',
    });
    expect(turnBox('ccw', true).transform).toBe('translate(-50%, -50%) scaleX(-1) rotate(-90deg)');
  });
});
