// @vitest-environment happy-dom
// SN-503: a stack card measures the rows scrolled away inside its body only in
// its open form. While the channel pin folds back to its strip, the open card's
// exit is still in the column, every row of its shrinking body reads as hidden,
// and counted into the strip's height it made the strip taller than the open
// card: Rust then drew every later open as a strip and the pin never opened again.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('../../utils/lowPower', () => ({ usePerformanceQuiet: () => false }));

import { StackCard } from './ChatOverlayStack';
import { openCardCap, type StackCardControl, type StackForm } from './chatTopStack';

let observers: Array<() => void> = [];
class FakeResizeObserver {
  private readonly cb: () => void;
  constructor(cb: () => void) {
    this.cb = cb;
  }
  observe() {
    observers.push(this.cb);
  }
  disconnect() {
    observers = observers.filter((o) => o !== this.cb);
  }
  unobserve() {}
}

const control = (form: StackForm): StackCardControl => ({
  placed: true,
  open: form === 'open',
  form,
  height: 0,
  moreCards: 0,
  order: 0,
  onToggle: () => {},
  onPresence: () => {},
  onWaiting: () => {},
});

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  observers = [];
  vi.stubGlobal('ResizeObserver', FakeResizeObserver);
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

/** Renders the card with a scrolled body 120 px taller than its box and fires a resize. */
function measured(form: StackForm): ReturnType<typeof vi.fn> {
  const measure = vi.fn();
  act(() =>
    root.render(
      <StackCard kind="channel_pin" control={control(form)} measure={measure}>
        <div data-fade-scroll="" />
      </StackCard>,
    ),
  );
  const body = host.querySelector<HTMLElement>('[data-fade-scroll]')!;
  Object.defineProperty(body, 'scrollHeight', { configurable: true, value: 160 });
  Object.defineProperty(body, 'clientHeight', { configurable: true, value: 40 });
  const card = host.querySelector<HTMLElement>('[data-stack-card]')!;
  card.getBoundingClientRect = () => ({ height: 36 }) as DOMRect;
  act(() => observers.forEach((o) => o()));
  return measure;
}

describe('StackCard measure (SN-503)', () => {
  it('counts the rows scrolled away in the open form', () => {
    expect(measured('open')).toHaveBeenLastCalledWith('channel_pin', 'open', 156);
  });

  it('never counts an exiting body into the strip', () => {
    expect(measured('strip')).toHaveBeenLastCalledWith('channel_pin', 'strip', 36);
  });

  it('measures only the matching [data-stack-form] child while an exiting sibling is still mounted (SN-789 #8)', () => {
    const measure = vi.fn();
    act(() =>
      root.render(
        <StackCard kind="channel_pin" control={control('strip')} measure={measure}>
          <div data-stack-form="open" />
          <div data-stack-form="strip" />
        </StackCard>,
      ),
    );
    const card = host.querySelector<HTMLElement>('[data-stack-card]')!;
    const strip = host.querySelector<HTMLElement>('[data-stack-form="strip"]')!;
    card.getBoundingClientRect = () => ({ height: 220 }) as DOMRect;
    strip.getBoundingClientRect = () => ({ height: 34 }) as DOMRect;
    act(() => observers.forEach((o) => o()));
    expect(measure).toHaveBeenLastCalledWith('channel_pin', 'strip', 34);
  });

  it('reports an open card only once it has finished growing open, then at its full height (SN-899)', async () => {
    const measure = vi.fn();
    act(() =>
      root.render(
        <StackCard kind="channel_pin" control={control('open')} measure={measure}>
          <div data-stack-form="open" data-stack-entering="" />
        </StackCard>,
      ),
    );
    const open = host.querySelector<HTMLElement>('[data-stack-form="open"]')!;
    open.getBoundingClientRect = () => ({ height: 90 }) as DOMRect;
    act(() => observers.forEach((o) => o()));
    expect(measure).not.toHaveBeenCalled();
    open.getBoundingClientRect = () => ({ height: 178 }) as DOMRect;
    await act(async () => {
      open.removeAttribute('data-stack-entering');
      await Promise.resolve();
    });
    expect(measure).toHaveBeenCalledTimes(1);
    expect(measure).toHaveBeenLastCalledWith('channel_pin', 'open', 178);
  });

  it('holds an open card Rust sized from its guess to the column, never to the guess (SN-899)', () => {
    const open = { ...control('open'), height: 90 };
    expect(openCardCap({ ...open, openMeasured: false, columnMax: 240 })).toBe(240);
    expect(openCardCap({ ...open, openMeasured: false, columnMax: 0 })).toBe(0);
    expect(openCardCap({ ...open, openMeasured: true, columnMax: 240 })).toBe(90);
    expect(openCardCap(open)).toBe(90);
    expect(openCardCap({ ...control('strip'), height: 36, openMeasured: false, columnMax: 240 })).toBe(0);
    expect(openCardCap(undefined)).toBe(0);
  });

  it('the stack wrapper holds a first open card to the column, not to the guess (SN-899)', () => {
    act(() =>
      root.render(
        <StackCard kind="channel_pin" control={{ ...control('open'), height: 90, openMeasured: false, columnMax: 240 }} scrollOpen>
          <div data-stack-form="open" />
        </StackCard>,
      ),
    );
    expect(host.querySelector<HTMLElement>('[data-stack-card]')!.style.maxHeight).toBe('240px');
  });

  it('the channel pin marks its open card while it grows', async () => {
    const { readFileSync } = await import('node:fs');
    const src = readFileSync(`${process.cwd()}/src/components/chat/PinnedBar.tsx`, 'utf8');
    expect(src).toMatch(/onAnimationStart=\{\(\) => openCardRef\.current\?\.setAttribute\('data-stack-entering', ''\)\}/);
    expect(src).toMatch(/onAnimationComplete=\{\(\) => openCardRef\.current\?\.removeAttribute\('data-stack-entering'\)\}/);
  });
});
