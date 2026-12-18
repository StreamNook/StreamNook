// @vitest-environment happy-dom
import fs from 'node:fs';
import path from 'node:path';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  openCommandPalette: vi.fn(),
}));

vi.mock('../../stores/AppStore', () => ({
  useAppStore: (selector: (s: { openCommandPalette: typeof mocks.openCommandPalette }) => unknown) =>
    selector({ openCommandPalette: mocks.openCommandPalette }),
}));

import TitleBarSearch from './TitleBarSearch';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('TitleBarSearch', () => {
  let host: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;

  beforeEach(() => {
    mocks.openCommandPalette.mockReset();
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    host.remove();
  });

  it('renders an unfolded button trigger with Search label, keycap, and zero inputs', () => {
    act(() => {
      root.render(React.createElement(TitleBarSearch, { folded: false }));
    });

    const button = host.querySelector('button[type="button"]');
    expect(button).not.toBeNull();
    expect(host.querySelector('input')).toBeNull();
    expect(button?.getAttribute('aria-label')).toBe('Search');
    expect(button?.getAttribute('data-tauri-drag-region')).toBe('false');

    const label = host.querySelector('[data-titlebar-search-label]');
    expect(label).not.toBeNull();
    expect(label?.textContent).toContain('Search');
    expect(host.querySelector('kbd.sn-bar-search-key')).not.toBeNull();

    act(() => {
      button?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(mocks.openCommandPalette).toHaveBeenCalledTimes(1);
  });

  it('renders a folded icon trigger that opens the command palette', () => {
    act(() => {
      root.render(React.createElement(TitleBarSearch, { folded: true }));
    });

    const button = host.querySelector('button[type="button"]');
    expect(button).not.toBeNull();
    expect(host.querySelector('input')).toBeNull();
    expect(host.querySelector('[data-titlebar-search-label]')).toBeNull();
    expect(button?.className).toContain('sn-bar-search--folded');

    act(() => {
      button?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(mocks.openCommandPalette).toHaveBeenCalledTimes(1);
  });

  it('keeps TitleBar centre shadow-gutter max-width wider than 100% so Search is never clipped by overflow-x-clip', () => {
    const titleBarSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/TitleBar.tsx'), 'utf8');
    const centreLine = titleBarSrc.split('\n').find((l) => l.includes('data-titlebar-centre')) ?? '';
    expect(centreLine).toContain('overflow-x-clip');
    expect(centreLine).not.toMatch(/\bmax-w-full\b/);
    expect(centreLine).toContain('max-w-[calc(100%+0.75rem)]');
    expect(centreLine).toContain('-mx-1.5 px-1.5');

    const globalsCss = fs.readFileSync(path.resolve(process.cwd(), 'src/styles/globals.css'), 'utf8');
    const searchRule = /^\.sn-bar-search\s*\{([\s\S]*?)^\}/m.exec(globalsCss)?.[1] ?? '';
    expect(searchRule).toContain('flex-shrink: 0');
  });
});
