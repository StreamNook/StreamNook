// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(async (cmd: string) => {
    if (cmd === 'get_cached_global_badges') {
      return {
        data: [
          {
            set_id: 'vip',
            versions: [
              { id: '1', image_url_2x: 'https://cdn.test/badge-a.png' },
              { id: '2', image_url_2x: 'https://cdn.test/badge-b.png' },
              { id: '3', image_url_2x: 'https://cdn.test/badge-c.png' },
            ],
          },
        ],
      };
    }
    if (cmd === 'get_drops_settings') return null;
    if (cmd === 'get_drops_progress') return null;
    return null;
  }),
}));

vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async () => () => {}),
}));

vi.mock('@tauri-apps/api/window', () => ({
  Window: {
    getCurrent: () => ({
      isMaximized: async () => false,
      isFocused: async () => true,
      onResized: async () => () => {},
      onFocusChanged: async () => () => {},
      minimize: async () => {},
      toggleMaximize: async () => {},
      close: async () => {},
      setAlwaysOnTop: async () => {},
    }),
  },
}));

vi.mock('framer-motion', () => ({
  AnimatePresence: ({ children }: { children: React.ReactNode }) => children,
  motion: {
    img: ({
      src,
      alt,
      className,
      draggable,
    }: {
      src?: string;
      alt?: string;
      className?: string;
      draggable?: boolean;
    }) => <img src={src} alt={alt} className={className} draggable={draggable} />,
    div: ({ children, className }: { children?: React.ReactNode; className?: string }) => (
      <div className={className}>{children}</div>
    ),
  },
}));

vi.mock('../utils/overlayPrefetch', () => ({
  prefetchOverlay: vi.fn(),
}));

import TitleBar from './TitleBar';

describe('TitleBar Global Cosmetics button hover-edge stability', () => {
  let container: HTMLDivElement;
  let root: Root;

  const flush = () =>
    act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.restoreAllMocks();
  });

  it('locks badge image inside fixed pointer-transparent slot and prevents endless edge-jitter cycling', async () => {
    let nowMs = 1_000;
    vi.spyOn(performance, 'now').mockImplementation(() => nowMs);

    await act(async () => {
      root.render(<TitleBar />);
    });
    await flush();
    await flush();

    const btn = container.querySelector<HTMLButtonElement>('[data-titlebar-cosmetics]');
    expect(btn).not.toBeNull();

    const slot = btn!.querySelector<HTMLSpanElement>('.titlebar-badge-slot');
    expect(slot).not.toBeNull();
    expect(slot!.className).toContain('pointer-events-none');

    const imgBefore = btn!.querySelector<HTMLImageElement>('img');
    expect(imgBefore).not.toBeNull();
    expect(imgBefore!.className).toContain('absolute');
    expect(imgBefore!.className).toContain('pointer-events-none');
    const firstSrc = imgBefore!.getAttribute('src');
    expect(firstSrc).toBeTruthy();

    // Stub button bounds (28x28 at x=100..128, y=4..32).
    vi.spyOn(btn!, 'getBoundingClientRect').mockReturnValue({
      left: 100,
      top: 4,
      right: 128,
      bottom: 32,
      width: 28,
      height: 28,
      x: 100,
      y: 4,
      toJSON: () => ({}),
    });

    // 1. Spurious mouseleave without a prior mouseenter never cycles.
    await act(async () => {
      btn!.dispatchEvent(new MouseEvent('mouseout', { bubbles: true, clientX: 80, clientY: 16 }));
    });
    expect(btn!.querySelector('img')?.getAttribute('src')).toBe(firstSrc);

    // 2. Hovering the button and firing spurious leaves while pointer is still inside rect never cycles.
    await act(async () => {
      btn!.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, clientX: 126, clientY: 16 }));
      for (let i = 0; i < 6; i++) {
        btn!.dispatchEvent(new MouseEvent('mouseout', { bubbles: true, clientX: 126, clientY: 16 }));
      }
    });
    expect(btn!.querySelector('img')?.getAttribute('src')).toBe(firstSrc);

    // 3. Genuine exit outside the button cycles ONCE; rapid edge jitter within 260ms cooldown does NOT loop.
    nowMs = 1_500;
    await act(async () => {
      btn!.dispatchEvent(new MouseEvent('mouseout', { bubbles: true, clientX: 135, clientY: 16 }));
    });
    const secondSrc = btn!.querySelector('img')?.getAttribute('src');
    expect(secondSrc).not.toBe(firstSrc);

    // Rapid jitter right back in & out 40ms later is absorbed by cooldown.
    nowMs = 1_540;
    await act(async () => {
      btn!.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, clientX: 126, clientY: 16 }));
      btn!.dispatchEvent(new MouseEvent('mouseout', { bubbles: true, clientX: 135, clientY: 16 }));
    });
    expect(btn!.querySelector('img')?.getAttribute('src')).toBe(secondSrc);

    // 4. After cooldown (>= 260ms), a genuine re-enter + leave advances cleanly.
    nowMs = 1_900;
    await act(async () => {
      btn!.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, clientX: 114, clientY: 16 }));
      btn!.dispatchEvent(new MouseEvent('mouseout', { bubbles: true, clientX: 140, clientY: 16 }));
    });
    const thirdSrc = btn!.querySelector('img')?.getAttribute('src');
    expect(thirdSrc).not.toBe(secondSrc);
  });
});
