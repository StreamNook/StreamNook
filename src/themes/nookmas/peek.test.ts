// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  IDLE_PEEK_MS,
  IDLE_WAKE_MOVE_PX,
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

describe('NookMas scene peek and idle screensaver', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    resetNookPeekForTests();
  });

  afterEach(() => {
    resetNookPeekForTests();
    vi.useRealTimers();
  });

  it('starts in Enjoy-the-scene mode on stage entry, then supports idle screensaver and wake', () => {
    const h = mountController({
      stageShown: true,
      covered: false,
      hidden: false,
      away: false,
      lowPower: false,
    });

    // Enjoy the scene is on by default when entering the NookMas stage.
    expect(h.mode).toBe('manual');

    // Dismissing returns to browsing streams.
    act(() => exitNookPeek());
    expect(h.mode).toBe('off');

    act(() => {
      window.dispatchEvent(new PointerEvent('pointermove', { clientX: 100, clientY: 100 }));
      vi.advanceTimersByTime(IDLE_PEEK_MS - 1);
    });
    expect(h.mode).toBe('off');

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(h.mode).toBe('idle');

    // Tiny jitter below threshold does not wake idle screensaver.
    act(() => {
      window.dispatchEvent(
        new PointerEvent('pointermove', { clientX: 100 + IDLE_WAKE_MOVE_PX - 2, clientY: 100 }),
      );
    });
    expect(h.mode).toBe('idle');

    // Deliberate movement wakes immediately.
    act(() => {
      window.dispatchEvent(
        new PointerEvent('pointermove', { clientX: 100 + IDLE_WAKE_MOVE_PX + 5, clientY: 100 }),
      );
    });
    expect(h.mode).toBe('off');

    h.unmount();
  });

  it('defers default peek until Settings closes on theme switch, but does not re-peek after closing an overlay while browsing', () => {
    // Switching to NookMas while Settings is open (covered: true).
    const h = mountController({
      stageShown: false,
      covered: true,
      hidden: false,
      away: false,
      lowPower: false,
    });
    expect(h.mode).toBe('off');

    h.render({
      stageShown: true,
      covered: true,
      hidden: false,
      away: false,
      lowPower: false,
    });
    expect(h.mode).toBe('off');

    // Closing Settings greets with the scene.
    h.render({
      stageShown: true,
      covered: false,
      hidden: false,
      away: false,
      lowPower: false,
    });
    expect(h.mode).toBe('manual');

    // Dismiss to browse streams, then open and close a modal: stays on streams.
    act(() => exitNookPeek());
    expect(h.mode).toBe('off');

    h.render({
      stageShown: true,
      covered: true,
      hidden: false,
      away: false,
      lowPower: false,
    });
    h.render({
      stageShown: true,
      covered: false,
      hidden: false,
      away: false,
      lowPower: false,
    });
    expect(h.mode).toBe('off');

    h.unmount();
  });

  it('does not auto-idle when an input is focused or in lowPower, and resets when covered', () => {
    const input = document.createElement('input');
    document.body.appendChild(input);
    input.focus();

    const h = mountController({
      stageShown: true,
      covered: false,
      hidden: false,
      away: false,
      lowPower: false,
    });
    act(() => exitNookPeek());

    act(() => {
      vi.advanceTimersByTime(IDLE_PEEK_MS * 2);
    });
    expect(h.mode).toBe('off');

    input.blur();
    input.remove();

    act(() => {
      vi.advanceTimersByTime(IDLE_PEEK_MS);
    });
    expect(h.mode).toBe('idle');

    h.render({
      stageShown: true,
      covered: true,
      hidden: false,
      away: false,
      lowPower: false,
    });
    expect(h.mode).toBe('off');
    expect(getNookPeekMode()).toBe('off');

    h.render({
      stageShown: true,
      covered: false,
      hidden: false,
      away: false,
      lowPower: true,
    });
    act(() => {
      vi.advanceTimersByTime(IDLE_PEEK_MS * 2);
    });
    expect(h.mode).toBe('off');

    h.unmount();
  });

  it('keeps manual peek alive across pointer moves and exits on Escape, wheel, nav click, toggle, or click', () => {
    const h = mountController({
      stageShown: true,
      covered: false,
      hidden: false,
      away: false,
      lowPower: true,
    });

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

    // Clicking another control inside the nav strip exits manual peek, while the toggle itself does not race.
    const strip = document.createElement('div');
    strip.setAttribute('data-nav-strip', '');
    const tabBtn = document.createElement('button');
    const toggleBtn = document.createElement('button');
    toggleBtn.setAttribute('data-nook-peek-toggle', '');
    strip.appendChild(tabBtn);
    strip.appendChild(toggleBtn);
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
