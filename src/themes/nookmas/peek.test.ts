// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  exitNookPeek,
  getNookPeekMode,
  resetNookPeekForTests,
  toggleNookPeek,
  useNookPeekController,
  type NookPeekControllerInputs,
  type NookPeekMode,
} from './peek';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function mountController(initial: NookPeekControllerInputs) {
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root: Root = createRoot(host);
  let latest: NookPeekMode = 'off';
  function Harness(props: NookPeekControllerInputs) {
    latest = useNookPeekController(props);
    return null;
  }
  const render = (props: NookPeekControllerInputs) => {
    act(() => {
      root.render(createElement(Harness, props));
    });
  };
  render(initial);
  return {
    get mode() {
      return latest;
    },
    render,
    unmount() {
      act(() => {
        root.unmount();
      });
      host.remove();
    },
  };
}

describe('NookMas scene peek (manual-only)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    resetNookPeekForTests();
  });

  afterEach(() => {
    resetNookPeekForTests();
    vi.useRealTimers();
  });

  it('starts off on stage entry and never auto-hides streams after idling', () => {
    const h = mountController({
      stageShown: true,
      covered: false,
      hidden: false,
      away: false,
      lowPower: false,
    });

    expect(h.mode).toBe('off');

    act(() => {
      vi.advanceTimersByTime(600_000);
    });
    expect(h.mode).toBe('off');

    h.unmount();
  });

  it('keeps manual peek alive across pointer moves and exits on Escape, wheel, nav click, toggle, cover, or explicit exit', () => {
    const h = mountController({
      stageShown: true,
      covered: false,
      hidden: false,
      away: false,
      lowPower: true,
    });

    expect(h.mode).toBe('off');

    act(() => toggleNookPeek());
    expect(h.mode).toBe('manual');

    // Moving cursor around does not cancel manual peek.
    act(() => {
      window.dispatchEvent(new PointerEvent('pointermove', { clientX: 400, clientY: 300 }));
    });
    expect(h.mode).toBe('manual');

    // Escape exits manual peek.
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(h.mode).toBe('off');

    // Wheel exits manual peek.
    act(() => toggleNookPeek());
    expect(h.mode).toBe('manual');
    act(() => {
      window.dispatchEvent(new WheelEvent('wheel', { deltaY: 100 }));
    });
    expect(h.mode).toBe('off');

    // Explicit exit clears manual peek.
    act(() => toggleNookPeek());
    expect(h.mode).toBe('manual');
    act(() => exitNookPeek());
    expect(h.mode).toBe('off');

    // Covering the stage (e.g. opening Settings) resets manual peek.
    act(() => toggleNookPeek());
    expect(h.mode).toBe('manual');
    h.render({
      stageShown: true,
      covered: true,
      hidden: false,
      away: false,
      lowPower: false,
    });
    expect(h.mode).toBe('off');
    expect(getNookPeekMode()).toBe('off');

    // Uncovering stays off (never re-peeks unexpectedly).
    h.render({
      stageShown: true,
      covered: false,
      hidden: false,
      away: false,
      lowPower: false,
    });
    expect(h.mode).toBe('off');

    // Clicking another control inside the nav strip exits manual peek, while the toggle itself does not race.
    const strip = document.createElement('div');
    strip.setAttribute('data-nav-strip', '');
    const tabBtn = document.createElement('button');
    const toggleBtn = document.createElement('button');
    toggleBtn.setAttribute('data-nook-peek-toggle', '');
    strip.append(tabBtn, toggleBtn);
    document.body.appendChild(strip);

    act(() => toggleNookPeek());
    expect(h.mode).toBe('manual');

    act(() => {
      toggleBtn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    });
    expect(h.mode).toBe('manual');

    act(() => {
      tabBtn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    });
    expect(h.mode).toBe('off');

    strip.remove();
    h.unmount();
  });
});
