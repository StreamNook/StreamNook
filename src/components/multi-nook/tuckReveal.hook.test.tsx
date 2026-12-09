// @vitest-environment happy-dom
import { act, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { TUCK_DWELL_MS, TUCK_HIDE_MS, useTuckReveal } from './tuckReveal';
import { useTuckHeldStore } from '../../stores/tuckHeldStore';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let skew = 0;

function Harness() {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const reveal = useTuckReveal({ active: true, triggerRef, panelRef, publishHeld: true });
  return (
    <>
      <button ref={triggerRef} data-trigger {...reveal.triggerProps} />
      <div ref={panelRef} data-panel data-shown={reveal.shown ? 'yes' : 'no'} />
    </>
  );
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(1_000_000);
  skew = 0;
  vi.spyOn(performance, 'now').mockImplementation(() => Date.now() - skew);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

it('a timer that fires with the clock reading early still reveals, hides and ends the grace', async () => {
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  try {
    await act(async () => root.render(<Harness />));
    const shown = () => host.querySelector('[data-panel]')!.getAttribute('data-shown');

    await act(async () => {
      host.querySelector('[data-trigger]')!.dispatchEvent(new PointerEvent('pointerover', { bubbles: true }));
    });
    skew = 0.5;
    await act(async () => {
      vi.advanceTimersByTime(TUCK_DWELL_MS);
    });
    expect(shown()).toBe('yes');

    skew = 0;
    await act(async () => {
      window.dispatchEvent(new PointerEvent('pointermove', { clientX: 500, clientY: 500 }));
    });
    expect(useTuckHeldStore.getState().held).toBe(true);
    skew = 0.5;
    await act(async () => {
      vi.advanceTimersByTime(TUCK_HIDE_MS);
    });
    expect(shown()).toBe('no');
    expect(useTuckHeldStore.getState().held).toBe(false);
  } finally {
    act(() => root.unmount());
    host.remove();
  }
});
