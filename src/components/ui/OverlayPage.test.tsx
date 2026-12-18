// @vitest-environment happy-dom
import fs from 'node:fs';
import path from 'node:path';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const capturedMotionProps: Array<Record<string, unknown>> = [];

vi.mock('framer-motion', () => ({
  motion: {
    span: ({ children, ...props }: React.HTMLAttributes<HTMLSpanElement> & Record<string, unknown>) => {
      capturedMotionProps.push(props);
      const {
        layoutId: _layoutId,
        transition: _transition,
        onLayoutAnimationComplete: _onLayoutAnimationComplete,
        ...rest
      } = props;
      void _layoutId;
      void _transition;
      void _onLayoutAnimationComplete;
      return <span {...rest}>{children}</span>;
    },
  },
}));

vi.mock('../ui/Tooltip', () => ({
  Tooltip: ({ children }: { children: React.ReactElement }) => children,
}));

vi.mock('../../i18n', () => ({
  useT: () => (k: string) => k,
}));

vi.mock('../../i18n/format', () => ({
  useFormat: () => ({ number: (n: number) => String(n) }),
}));

import { OverlayControls, OverlayPage, OverlayTabs } from './OverlayPage';
import { resolveInitialBadgesTab } from '../badge/badgesOverlayInitial';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const GLOBALS_CSS = fs.readFileSync(path.resolve(process.cwd(), 'src/styles/globals.css'), 'utf8');

function extractRuleBodies(css: string, selector: string): string[] {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`^${escaped}\\s*\\{([\\s\\S]*?)^\\}`, 'gm');
  const out: string[] = [];
  for (let m = re.exec(css); m; m = re.exec(css)) {
    out.push(m[1]);
  }
  return out;
}

describe('OverlayPage & overlay motion anti-thrash invariants', () => {
  let host: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;
  const origResizeObserver = globalThis.ResizeObserver;

  beforeEach(() => {
    capturedMotionProps.length = 0;
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    host.remove();
    globalThis.ResizeObserver = origResizeObserver;
  });

  it('never transitions transform or opacity on Framer Motion glass surfaces in globals.css', () => {
    for (const selector of ['.liquid-glass-panel', '.glass-panel', '.sn-popover']) {
      const bodies = extractRuleBodies(GLOBALS_CSS, selector);
      expect(bodies.length, `${selector} rule count`).toBeGreaterThan(0);
      const transitions = bodies
        .map((body) => /transition\s*:([\s\S]*?);/.exec(body)?.[1] ?? null)
        .filter((v): v is string => v !== null);
      expect(transitions.length, `${selector} must declare a scoped transition`).toBeGreaterThan(0);
      for (const transitionValue of transitions) {
        expect(transitionValue, `${selector} must not transition transform`).not.toMatch(/\btransform\b/);
        expect(transitionValue, `${selector} must not transition opacity`).not.toMatch(/\bopacity\b/);
        expect(transitionValue, `${selector} must not transition all`).not.toMatch(/\ball\b/);
      }
    }
  });

  it('measures wrapped OverlayControls synchronously in useLayoutEffect without waiting for ResizeObserver', () => {
    const origOffsetTop = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetTop');
    const origOffsetHeight = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight');
    Object.defineProperty(HTMLElement.prototype, 'offsetTop', {
      configurable: true,
      get(this: HTMLElement) {
        if (this.classList.contains('overlay-page-controls')) return 48;
        if (this.classList.contains('overlay-page-tabs')) return 8;
        return 0;
      },
    });
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
      configurable: true,
      get(this: HTMLElement) {
        if (this.classList.contains('overlay-page-tabs')) return 32;
        return 0;
      },
    });

    try {
      act(() => {
        root.render(
          <OverlayPage onClose={vi.fn()}>
            <OverlayTabs
              tabs={[
                { id: 'a', label: 'A' },
                { id: 'b', label: 'B' },
              ]}
              value="a"
              onChange={vi.fn()}
            />
            <OverlayControls>
              <button type="button">Filter</button>
            </OverlayControls>
          </OverlayPage>,
        );
      });

      const controls = host.querySelector('.overlay-page-controls');
      expect(controls?.className).toContain('overlay-page-controls--own-row');
    } finally {
      if (origOffsetTop) Object.defineProperty(HTMLElement.prototype, 'offsetTop', origOffsetTop);
      if (origOffsetHeight) Object.defineProperty(HTMLElement.prototype, 'offsetHeight', origOffsetHeight);
    }
  });

  it('suppresses layoutId spring on initial mount and async count updates, springing only on tab clicks', () => {
    function Harness() {
      const [tab, setTab] = React.useState<'badges' | 'emotes'>('emotes');
      const [count, setCount] = React.useState<number | '…'>('…');
      return (
        <OverlayPage onClose={vi.fn()}>
          <OverlayTabs<'badges' | 'emotes'>
            tabs={[
              { id: 'badges', label: 'Badges', count: 100 },
              { id: 'emotes', label: 'Emotes', count },
            ]}
            value={tab}
            onChange={setTab}
          />
          <button type="button" data-bump-count="1" onClick={() => setCount(42)}>
            bump
          </button>
        </OverlayPage>
      );
    }

    act(() => {
      root.render(<Harness />);
    });

    const initialTransition = capturedMotionProps.at(-1)?.transition as Record<string, unknown>;
    expect(initialTransition).toEqual({ duration: 0 });

    // Async count update must NOT trigger a spring projection.
    act(() => {
      host.querySelector<HTMLButtonElement>('[data-bump-count]')?.click();
    });
    const afterCountTransition = capturedMotionProps.at(-1)?.transition as Record<string, unknown>;
    expect(afterCountTransition).toEqual({ duration: 0 });

    // User clicking another tab enables the spring glide.
    act(() => {
      const tabs = host.querySelectorAll<HTMLButtonElement>('[role="tab"]');
      tabs[0]?.click();
    });
    const afterClickTransition = capturedMotionProps.at(-1)?.transition as Record<string, unknown>;
    expect(afterClickTransition?.type).toBe('spring');
  });

  it('resolves BadgesOverlay initial tab synchronously from deep-link targets without flashing twitch-badges', () => {
    expect(resolveInitialBadgesTab({ initialTarget: { tab: 'twitch-emotes', query: 'Pog' } })).toBe('twitch-emotes');
    expect(resolveInitialBadgesTab({ initialStreamNook: true })).toBe('streamnook');
    expect(resolveInitialBadgesTab({ initialPaintId: 'paint-1' })).toBe('7tv-paints');
    expect(resolveInitialBadgesTab({ initialBadgeId: 'badge-1' })).toBe('7tv-badges');
    expect(resolveInitialBadgesTab({})).toBe('twitch-badges');
    expect(resolveInitialBadgesTab({ initialTarget: { tab: 'unknown-tab' } })).toBe('twitch-badges');
  });
});
