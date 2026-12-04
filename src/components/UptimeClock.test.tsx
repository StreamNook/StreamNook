// @vitest-environment happy-dom
// Run with: npm test
//
// With two chats open in MultiChat, one header's "Live for" clock flipped
// between two channels' times and the other froze, jumping forward only when
// something else re-rendered it. Every chat header looked its span up by the
// same DOM id, so each header's timer wrote into the first one. Each clock now
// owns its span.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

import { UptimeClock } from './UptimeClock';

const NOW = Date.parse('2026-12-03T12:00:00Z');
const ago = (ms: number) => new Date(NOW - ms).toISOString();

let host: HTMLElement;
let root: Root;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

describe('UptimeClock', () => {
  it('two clocks in one window each tick their own time every second', () => {
    act(() => {
      root.render(
        <>
          <span data-chat="a"><UptimeClock startedAt={ago(5 * 60_000 + 7_000)} /></span>
          <span data-chat="b"><UptimeClock startedAt={ago(2 * 3_600_000)} /></span>
        </>,
      );
    });
    const a = () => host.querySelector('[data-chat="a"]')!.textContent;
    const b = () => host.querySelector('[data-chat="b"]')!.textContent;

    expect(a()).toBe('5:07');
    expect(b()).toBe('2:00:00');

    for (let s = 1; s <= 3; s += 1) {
      act(() => vi.advanceTimersByTime(1000));
      expect(a()).toBe(`5:${String(7 + s).padStart(2, '0')}`);
      expect(b()).toBe(`2:00:0${s}`);
    }
  });

  it('a new start time restarts the clock from it, and none shows an empty first frame', () => {
    act(() => root.render(<UptimeClock startedAt={ago(10_000)} />));
    expect(host.textContent).toBe('0:10');
    act(() => root.render(<UptimeClock startedAt={ago(3_600_000)} />));
    expect(host.textContent).toBe('1:00:00');
    act(() => vi.advanceTimersByTime(1000));
    expect(host.textContent).toBe('1:00:01');
  });

  it('shows nothing without a start time', () => {
    act(() => root.render(<UptimeClock startedAt={null} />));
    expect(host.textContent).toBe('');
  });

  it('the chat header uses its own clock, never a DOM id lookup', () => {
    const src = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'ChatWidget.tsx'), 'latin1');
    expect(src).toContain('<UptimeClock startedAt={liveStartedAt}');
    expect(src).not.toContain('stream-uptime-display');
  });
});
