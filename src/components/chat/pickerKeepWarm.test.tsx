// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PICKER_KEEP_WARM_MS, usePickerKeepWarm } from './pickerKeepWarm';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function Probe({ closed, release }: { closed: boolean; release: () => void }) {
  usePickerKeepWarm(closed, release);
  return null;
}

let root: Root;

beforeEach(() => {
  vi.useFakeTimers();
  root = createRoot(document.createElement('div'));
});

afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
});

describe('a closed emote picker stays built for a while', () => {
  it('is released only after staying closed for the whole window', () => {
    const release = vi.fn();
    act(() => root.render(<Probe closed release={release} />));
    act(() => vi.advanceTimersByTime(PICKER_KEEP_WARM_MS - 1));
    expect(release).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));
    expect(release).toHaveBeenCalledTimes(1);
  });

  it('reopening inside the window keeps the built picker', () => {
    const release = vi.fn();
    act(() => root.render(<Probe closed release={release} />));
    act(() => vi.advanceTimersByTime(PICKER_KEEP_WARM_MS / 2));
    act(() => root.render(<Probe closed={false} release={release} />));
    act(() => vi.advanceTimersByTime(PICKER_KEEP_WARM_MS * 2));
    expect(release).not.toHaveBeenCalled();
  });

  it('an open picker is never released', () => {
    const release = vi.fn();
    act(() => root.render(<Probe closed={false} release={release} />));
    act(() => vi.advanceTimersByTime(PICKER_KEEP_WARM_MS * 10));
    expect(release).not.toHaveBeenCalled();
  });
});
