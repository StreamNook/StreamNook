// @vitest-environment happy-dom
// `useOutsidePress` takes a predicate part (PLAN 7.0, X4-M1): the Recap story
// names the title bar's own element as inside, but not the buttons in it,
// which a selector cannot say.
import { act, useRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('../utils/platform', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  IS_MOBILE: false,
  IS_ANDROID: false,
}));

import { useOutsidePress } from './useOutsidePress';

const onOutside = vi.fn();
const barOnly = (target: Element) => target.matches('[data-titlebar]');

function Menu() {
  const ref = useRef<HTMLDivElement>(null);
  const mark = useOutsidePress(true, [ref, barOnly], onOutside);
  return (
    <div ref={ref} onPointerDownCapture={mark}>
      <button id="in">inside</button>
    </div>
  );
}

let root: Root;

beforeEach(() => {
  onOutside.mockReset();
  document.body.innerHTML = `
    <div data-titlebar id="bar"><button id="barbutton">Settings</button></div>
    <button id="other">other</button>
    <div id="app"></div>`;
  root = createRoot(document.getElementById('app')!);
  act(() => root.render(<Menu />));
});

afterEach(() => {
  act(() => root.unmount());
});

async function press(id: string) {
  await act(async () => {
    document.getElementById(id)!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
    await new Promise((r) => setTimeout(r, 5));
  });
}

describe('a predicate inside part', () => {
  it('a press it accepts is inside', async () => {
    await press('bar');
    expect(onOutside).not.toHaveBeenCalled();
  });
  // Catches: today a function part is read as a ref (`part.current` is undefined), so the press closes.

  it('a press it refuses is outside, even inside the same element', async () => {
    await press('barbutton');
    expect(onOutside).toHaveBeenCalledTimes(1);
  });

  it('refs still count, and any other press is outside', async () => {
    await press('in');
    expect(onOutside).not.toHaveBeenCalled();
    await press('other');
    expect(onOutside).toHaveBeenCalledTimes(1);
  });
});
