// @vitest-environment happy-dom
// SN-298: the phone's watch tag line fits its width (the category, the chips
// that fit, "+N", or one "N tags" pill), never scrolls, and stops only the
// click: the press reaches the watch band, so a drag from a chip moves the
// player and the band's after-drag click swallow never eats the next chip tap.
import { act, useRef } from 'react';
import type { ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// The real ink reads the theme store; the class name is the real one.
vi.mock('../chat/overVideo', () => ({ OVER_VIDEO_CLASS: 'sn-over-video', useOverVideoStyle: () => undefined }));

import { CATEGORY_MIN_PX, fitTagLine, WatchTagLine } from './WatchTagLine';

const source = (path: string) => readFileSync(resolve(__dirname, path), 'utf8').split('\r\n').join('\n');

// happy-dom lays nothing out: a measured copy is 6 px a character plus 12 px of
// padding, and the line is `lineWidth` wide.
let lineWidth = 400;
const saved = {
  offsetWidth: Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetWidth'),
  clientWidth: Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth'),
};
beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, 'offsetWidth', {
    configurable: true,
    get(this: HTMLElement) {
      return (this.textContent ?? '').length * 6 + 12;
    },
  });
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
    configurable: true,
    get(this: HTMLElement) {
      return this.hasAttribute('data-tag-line') ? lineWidth : 0;
    },
  });
});
afterAll(() => {
  for (const name of ['offsetWidth', 'clientWidth'] as const) {
    const d = saved[name];
    if (d) Object.defineProperty(HTMLElement.prototype, name, d);
    else delete (HTMLElement.prototype as unknown as Record<string, unknown>)[name];
  }
});

let host: HTMLElement;
let root: Root;
beforeEach(() => {
  lineWidth = 400;
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const TAGS = ['English', 'Chill', 'Speedrun'];
const render = (node: ReactNode) => act(() => root.render(node));
const chips = () => [...host.querySelectorAll<HTMLButtonElement>('button[aria-label^="Show streams tagged"]')];
const showAll = () => host.querySelector<HTMLButtonElement>('button[aria-label="Show all 3 tags"]');
const press = (el: Element, type: 'pointerdown' | 'pointerup') =>
  act(() => {
    el.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1 }));
  });

describe('fitTagLine', () => {
  it('keeps the category its share, then fits chips and "+N", else the count pill', () => {
    // Fails without the fit: a long line ran under the header's edge, or scrolled inside the band.
    expect(CATEGORY_MIN_PX).toBe(72);
    const base = { categoryWidth: 100, chipWidths: [50, 60, 70], moreWidth: 30, gap: 4 };
    expect(fitTagLine({ ...base, width: 300 })).toEqual({ shown: 3, count: false });
    expect(fitTagLine({ ...base, width: 200 })).toEqual({ shown: 1, count: false });
    expect(fitTagLine({ ...base, width: 120 })).toEqual({ shown: 0, count: true });
    // A category shorter than the floor keeps only its own width.
    expect(fitTagLine({ ...base, categoryWidth: 40, width: 200 })).toEqual({ shown: 2, count: false });
    // The landscape line has no category.
    expect(fitTagLine({ ...base, categoryWidth: 0, gap: 6, width: 200 })).toEqual({ shown: 3, count: false });
    expect(fitTagLine({ ...base, chipWidths: [], width: 10 })).toEqual({ shown: 0, count: false });
  });
});

describe('WatchTagLine', () => {
  it('draws inside the over-video ink and shows every chip that fits', () => {
    render(<WatchTagLine tags={TAGS} variant="inline" category="Just Chatting" onOpen={() => {}} onShowAll={() => {}} />);
    expect(host.querySelector('[data-tag-line]')?.closest('.sn-over-video')).not.toBeNull();
    expect(chips().map((c) => c.textContent)).toEqual(TAGS);
    expect(showAll()).toBeNull();
    expect(host.textContent).toContain('Just Chatting');
  });

  it('a narrower line shows the category, the chips that fit and "+N"', () => {
    lineWidth = 220;
    const onShowAll = vi.fn();
    render(<WatchTagLine tags={TAGS} variant="inline" category="Just Chatting" onOpen={() => {}} onShowAll={onShowAll} />);
    expect(chips().map((c) => c.textContent)).toEqual(['English', 'Chill']);
    expect(showAll()?.textContent).toBe('+1');
    act(() => showAll()?.click());
    expect(onShowAll).toHaveBeenCalledTimes(1);
  });

  it('narrower still, one "N tags" pill takes the chips\' place', () => {
    lineWidth = 130;
    const onShowAll = vi.fn();
    render(<WatchTagLine tags={TAGS} variant="inline" category="Just Chatting" onOpen={() => {}} onShowAll={onShowAll} />);
    expect(chips()).toHaveLength(0);
    expect(showAll()?.textContent).toBe('3 tags');
    act(() => showAll()?.click());
    expect(onShowAll).toHaveBeenCalledTimes(1);
  });

  it('with no tags the inline line is the category text alone', () => {
    render(<WatchTagLine tags={[]} variant="inline" category="Just Chatting" onOpen={() => {}} onShowAll={() => {}} />);
    expect(host.querySelectorAll('button')).toHaveLength(0);
    expect(host.textContent).toContain('Just Chatting');
  });

  it('lets the press reach the band and stops only the click', () => {
    // Fails if a chip stops pointerdown (the band never starts its gesture) or lets the click toggle the controls.
    const downs: string[] = [];
    const clicks: string[] = [];
    const onOpen = vi.fn();
    const onShowAll = vi.fn();
    for (const width of [400, 220, 130]) {
      lineWidth = width;
      render(
        <div onPointerDown={() => downs.push('down')} onClick={() => clicks.push('click')}>
          <WatchTagLine key={width} tags={TAGS} variant="inline" category="Just Chatting" onOpen={onOpen} onShowAll={onShowAll} />
        </div>,
      );
      const target = width === 400 ? chips()[0] : showAll();
      expect(target).not.toBeNull();
      press(target as Element, 'pointerdown');
      act(() => (target as HTMLButtonElement).click());
    }
    expect(downs).toEqual(['down', 'down', 'down']);
    expect(clicks).toEqual([]);
    expect(onOpen).toHaveBeenCalledWith('English');
    expect(onShowAll).toHaveBeenCalledTimes(2);
  });

  it('the first chip tap after a drag opens the tag (a model of the band)', () => {
    // Fails if a chip stops pointerdown: the band's pointerup never clears its flag and the capture eats the tap.
    const onOpen = vi.fn();
    const toggles: string[] = [];
    function Band({ children }: { children: ReactNode }) {
      const gesture = useRef<{ moved: boolean } | null>(null);
      // As a finished drag leaves it: set, waiting for the click that trails it.
      const suppress = useRef(true);
      return (
        <div
          onPointerDown={() => {
            gesture.current = { moved: false };
          }}
          onPointerUp={() => {
            const g = gesture.current;
            if (!g) return;
            gesture.current = null;
            suppress.current = g.moved;
          }}
          onClickCapture={(e) => {
            if (suppress.current) {
              suppress.current = false;
              e.stopPropagation();
            }
          }}
          onClick={() => toggles.push('toggle')}
        >
          {children}
        </div>
      );
    }
    render(
      <Band>
        <WatchTagLine tags={TAGS} variant="inline" category="Just Chatting" onOpen={onOpen} onShowAll={() => {}} />
      </Band>,
    );
    const chip = chips()[0];
    press(chip, 'pointerdown');
    press(chip, 'pointerup');
    act(() => chip.click());
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onOpen).toHaveBeenCalledWith('English');
    expect(toggles).toEqual([]);
  });

  it('never scrolls and never stops a press (source pin)', () => {
    // Fails if the line scrolls inside the band or a chip handles pointerdown.
    const line = source('WatchTagLine.tsx');
    expect(line).not.toContain('overflow-x');
    expect(line).not.toContain('overflow-auto');
    expect(line).not.toContain('onPointerDown');
  });

  it('the band still swallows only the click after a drag (Guard on WatchScreen)', () => {
    // Guard: passes today; fails if the band's swallow changes shape, which would make the model above stale.
    const band = source('../screens/WatchScreen.tsx');
    const capture = band.indexOf('onClickCapture={(e) => {');
    expect(capture).toBeGreaterThan(-1);
    expect(band.slice(capture, capture + 160)).toContain('if (suppressClick.current) {');
    expect(band).toContain('suppressClick.current = g.moved;');
  });
});
