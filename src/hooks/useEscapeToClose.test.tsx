// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useEscapeToClose } from './useEscapeToClose';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function Layer({ open, depth, keepsTyping, onClose }: { open: boolean; depth?: number; keepsTyping?: boolean; onClose: () => void }) {
  useEscapeToClose(open, onClose, { depth, keepsTyping });
  return null;
}

const press = (target: EventTarget = document.body) => {
  const e = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
  act(() => void target.dispatchEvent(e));
  return e;
};

describe('useEscapeToClose', () => {
  let root: Root;
  beforeEach(() => {
    root = createRoot(document.createElement('div'));
  });
  afterEach(() => {
    act(() => root.unmount());
    document.body.replaceChildren();
  });

  it('closes the inner panel first, even when both open in the same moment', () => {
    const outer = vi.fn();
    const inner = vi.fn();
    const draw = (innerOpen: boolean) =>
      act(() =>
        root.render(
          <>
            <Layer open={innerOpen} depth={1} onClose={inner} />
            <Layer open onClose={outer} />
          </>,
        ),
      );
    draw(true);
    press();
    expect([inner.mock.calls.length, outer.mock.calls.length]).toEqual([1, 0]);
    draw(false);
    press();
    expect([inner.mock.calls.length, outer.mock.calls.length]).toEqual([1, 1]);
  });

  it('leaves the key to a menu that already took it, and to nobody once closed', () => {
    const close = vi.fn();
    act(() => root.render(<Layer open onClose={close} />));
    const menu = document.body.appendChild(document.createElement('div'));
    menu.addEventListener('keydown', (e) => e.preventDefault());
    press(menu);
    expect(close).not.toHaveBeenCalled();
    act(() => root.render(<Layer open={false} onClose={close} />));
    expect(press().defaultPrevented).toBe(false);
    expect(close).not.toHaveBeenCalled();
  });

  it('a field with text gives up focus first, then the window closes', () => {
    const close = vi.fn();
    act(() => root.render(<Layer open keepsTyping onClose={close} />));
    const input = document.body.appendChild(document.createElement('input'));
    input.value = 'half a thought';
    input.focus();
    press(input);
    expect(close).not.toHaveBeenCalled();
    expect(document.activeElement).not.toBe(input);
    press();
    expect(close).toHaveBeenCalledTimes(1);
  });
});
