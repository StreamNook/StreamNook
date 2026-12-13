// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';

let hidden = false;
let visibilityChanged: () => void = () => {};
vi.mock('./windowVisibility', () => ({
  isWindowHidden: () => hidden,
  onWindowVisibility: (cb: () => void) => {
    visibilityChanged = cb;
    return () => {};
  },
}));
const invoke = vi.fn((..._args: unknown[]) => Promise.resolve());
vi.mock('@tauri-apps/api/core', () => ({ invoke: (...args: unknown[]) => invoke(...args) }));
vi.mock('./logger', () => ({ Logger: { warn: vi.fn() } }));

const { latenessSummary, startPageHeartbeat } = await import('./pageHeartbeat');

describe('latenessSummary', () => {
  it('is zero for no samples', () => {
    expect(latenessSummary([])).toEqual({ p95: 0, max: 0 });
  });

  it('takes the 95th percentile and the maximum', () => {
    expect(latenessSummary(Array.from({ length: 100 }, (_, i) => i + 1))).toEqual({ p95: 96, max: 100 });
  });
});

describe('startPageHeartbeat', () => {
  afterEach(() => vi.useRealTimers());

  it('tells Rust once that the window is hidden, then runs no timer until it is back', () => {
    vi.useFakeTimers();
    vi.spyOn(document, 'hasFocus').mockReturnValue(true);
    startPageHeartbeat();
    vi.advanceTimersByTime(10_000);
    expect(vi.getTimerCount()).toBe(3);

    hidden = true;
    invoke.mockClear();
    visibilityChanged();
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(60_000);
    expect(invoke.mock.calls).toEqual([['page_heartbeat', { focused: false }]]);

    hidden = false;
    visibilityChanged();
    expect(vi.getTimerCount()).toBe(3);
    expect(invoke).toHaveBeenLastCalledWith('page_heartbeat', { focused: true });
  });
});
