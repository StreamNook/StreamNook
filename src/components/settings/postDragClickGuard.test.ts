// @vitest-environment happy-dom
//
// The click a drop leaves behind is swallowed however long the drag was held
// (round 3, M1), and only that one click.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { armPostDragClickGuard, disarmPostDragClickGuard } from './postDragClickGuard';

let target: HTMLButtonElement;

beforeEach(() => {
  vi.useFakeTimers();
  target = document.createElement('button');
  document.body.appendChild(target);
});

afterEach(() => {
  disarmPostDragClickGuard();
  target.remove();
  vi.useRealTimers();
});

const clickTarget = () => {
  const e = new MouseEvent('click', { bubbles: true, cancelable: true });
  target.dispatchEvent(e);
  return e;
};

describe('postDragClickGuard', () => {
  // Fails with round 2's 1000 ms timer: the guard was gone before a 1.5 s drag dropped.
  it("swallows the drop's click after a long drag, then lets the next click through", () => {
    const seen = vi.fn();
    target.addEventListener('click', seen);
    armPostDragClickGuard();
    vi.advanceTimersByTime(1500);
    target.dispatchEvent(new Event('pointerup', { bubbles: true }));
    const dropClick = clickTarget();
    expect(dropClick.defaultPrevented).toBe(true);
    expect(seen).not.toHaveBeenCalled();
    vi.runOnlyPendingTimers();
    clickTarget();
    expect(seen).toHaveBeenCalledTimes(1);
  });

  it('lets go one task after the pointerup even when no click follows', () => {
    const seen = vi.fn();
    target.addEventListener('click', seen);
    armPostDragClickGuard();
    target.dispatchEvent(new Event('pointercancel', { bubbles: true }));
    vi.runOnlyPendingTimers();
    clickTarget();
    expect(seen).toHaveBeenCalledTimes(1);
  });

  it('a new press disarms it', () => {
    const seen = vi.fn();
    target.addEventListener('click', seen);
    armPostDragClickGuard();
    target.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    clickTarget();
    expect(seen).toHaveBeenCalledTimes(1);
  });

  it('arming twice is one guard: one pointerup, one click swallowed', () => {
    const seen = vi.fn();
    target.addEventListener('click', seen);
    armPostDragClickGuard();
    armPostDragClickGuard();
    target.dispatchEvent(new Event('pointerup', { bubbles: true }));
    clickTarget();
    clickTarget();
    expect(seen).toHaveBeenCalledTimes(1);
  });
});
