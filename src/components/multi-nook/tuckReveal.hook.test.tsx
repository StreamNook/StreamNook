// @vitest-environment happy-dom
import { act, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { TUCK_DWELL_MS, TUCK_HIDE_MS, useTuckReveal } from './tuckReveal';
import { useTuckHeldStore } from '../../stores/tuckHeldStore';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let skew = 0;

function Harness({ externalMenus = false }: { externalMenus?: boolean }) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const reveal = useTuckReveal({ active: true, triggerRef, panelRef, externalMenus, publishHeld: true });
  return (
    <>
      <button ref={triggerRef} data-trigger onClick={reveal.click} {...reveal.triggerProps} />
      <div ref={panelRef} data-panel data-shown={reveal.shown ? 'yes' : 'no'}>
        <button data-panel-btn type="button">Action</button>
      </div>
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

it('Escape dismisses a pinned panel, restores focus to trigger when focus is inside, and ignores defaultPrevented', async () => {
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  try {
    await act(async () => root.render(<Harness />));
    const trigger = host.querySelector<HTMLButtonElement>('[data-trigger]')!;
    const panelBtn = host.querySelector<HTMLButtonElement>('[data-panel-btn]')!;
    const shown = () => host.querySelector('[data-panel]')!.getAttribute('data-shown');

    await act(async () => {
      trigger.click();
    });
    expect(shown()).toBe('yes');

    await act(async () => {
      panelBtn.focus();
    });
    expect(document.activeElement).toBe(panelBtn);

    await act(async () => {
      const prevented = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true });
      prevented.preventDefault();
      window.dispatchEvent(prevented);
    });
    expect(shown()).toBe('yes');
    expect(document.activeElement).toBe(panelBtn);

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }));
    });
    expect(shown()).toBe('no');
    expect(document.activeElement).toBe(trigger);
  } finally {
    act(() => root.unmount());
    host.remove();
  }
});

it('Escape while externalMenus is open does not unpin the bar or steal focus to trigger', async () => {
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  try {
    await act(async () => root.render(<Harness externalMenus={true} />));
    const trigger = host.querySelector<HTMLButtonElement>('[data-trigger]')!;
    const panelBtn = host.querySelector<HTMLButtonElement>('[data-panel-btn]')!;
    const shown = () => host.querySelector('[data-panel]')!.getAttribute('data-shown');

    await act(async () => {
      trigger.click();
    });
    expect(shown()).toBe('yes');

    await act(async () => {
      panelBtn.focus();
    });
    expect(document.activeElement).toBe(panelBtn);

    const whileMenuOpen = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true });
    await act(async () => {
      window.dispatchEvent(whileMenuOpen);
    });
    expect(whileMenuOpen.defaultPrevented).toBe(false);
    expect(shown()).toBe('yes');
    expect(document.activeElement).toBe(panelBtn);

    await act(async () => root.render(<Harness externalMenus={false} />));
    const afterMenuClosed = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true });
    await act(async () => {
      window.dispatchEvent(afterMenuClosed);
    });
    expect(afterMenuClosed.defaultPrevented).toBe(true);
    expect(shown()).toBe('no');
    expect(document.activeElement).toBe(trigger);
  } finally {
    act(() => root.unmount());
    host.remove();
  }
});
