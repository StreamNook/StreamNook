import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useTooltipStore } from './TooltipStore';

const rect = { left: 0, top: 0, right: 10, bottom: 10, width: 10, height: 10 } as DOMRect;

describe('TooltipStore.updateContent', () => {
  beforeEach(() => useTooltipStore.getState().hideTooltip());
  afterEach(() => vi.useRealTimers());

  it('swaps the text of the tooltip on screen', () => {
    const s = useTooltipStore.getState();
    s.showTooltip('a', 'Show chat replay', rect);
    s.updateContent('a', 'Hide chat replay');
    expect(useTooltipStore.getState().content).toBe('Hide chat replay');
  });

  it('leaves the tooltip of another trigger alone', () => {
    const s = useTooltipStore.getState();
    s.showTooltip('a', 'Keep on top', rect);
    s.updateContent('b', 'Close');
    expect(useTooltipStore.getState().content).toBe('Keep on top');
  });

  it('does nothing while hidden', () => {
    const s = useTooltipStore.getState();
    s.showTooltip('a', 'One', rect);
    s.hideTooltip('a');
    s.updateContent('a', 'Two');
    expect(useTooltipStore.getState().content).toBe('One');
  });

  it('clears all pending show timers when hideTooltip is called with no id', () => {
    vi.useFakeTimers();
    const s = useTooltipStore.getState();
    const fireA = vi.fn();
    const fireB = vi.fn();
    s.scheduleShow('a', 300, fireA);
    s.scheduleShow('b', 300, fireB);
    expect(s.isArmed('a')).toBe(true);
    expect(s.isArmed('b')).toBe(true);

    s.hideTooltip();
    expect(s.isArmed('a')).toBe(false);
    expect(s.isArmed('b')).toBe(false);

    vi.advanceTimersByTime(500);
    expect(fireA).not.toHaveBeenCalled();
    expect(fireB).not.toHaveBeenCalled();
  });
});
