import { afterEach, describe, expect, it, vi } from 'vitest';
import { setTimeoutUntil } from './timerUntil';

afterEach(() => {
  vi.useRealTimers();
});

describe('setTimeoutUntil', () => {
  it('hands the callback its deadline when the clock reads early at fire time', () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    let skew = 0;
    const clock = () => Date.now() - skew;
    const cb = vi.fn();
    setTimeoutUntil(10, cb, clock);
    skew = 0.5;
    vi.advanceTimersByTime(9);
    expect(cb).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(cb).toHaveBeenCalledWith(10);
  });
  it('rounds a fractional delay up, never down', () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    const cb = vi.fn();
    setTimeoutUntil(10.2, cb, () => Date.now());
    vi.advanceTimersByTime(10);
    expect(cb).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(cb).toHaveBeenCalledWith(11);
  });
  it('cancels', () => {
    vi.useFakeTimers();
    const cb = vi.fn();
    const cancel = setTimeoutUntil(performance.now() + 5, cb);
    cancel();
    vi.advanceTimersByTime(50);
    expect(cb).not.toHaveBeenCalled();
  });
});
