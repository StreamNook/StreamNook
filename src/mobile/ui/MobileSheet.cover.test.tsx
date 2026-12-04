// @vitest-environment happy-dom
// The phone sheet's `cover` variant (twitch-events B3, X4-m8): the whole
// window edge to edge, square corners, no handle, the top and bottom clear of
// the system bars, and Back and the sheet stack as every sheet. An ordinary
// sheet keeps its handle and its caps.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MotionGlobalConfig } from 'framer-motion';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

MotionGlobalConfig.skipAnimations = true;
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => null), convertFileSrc: (p: string) => p }));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => {}), emit: vi.fn(async () => {}) }));
vi.mock('../../utils/platform', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  IS_MOBILE: true,
  IS_ANDROID: true,
}));

import { MobileSheet } from './MobileSheet';
import { useMobileNavStore } from '../navStore';

const navInitial = useMobileNavStore.getState();
let host: HTMLElement;
let root: Root;
beforeEach(() => {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  useMobileNavStore.setState(navInitial, true);
});

const classes = (el: Element) => el.className.split(/\s+/);

describe('MobileSheet cover', () => {
  // Catches today's sheet: `cover` is not a prop, so the surface keeps the
  // 640 px cap, the height cap and the handle (no [data-sheet-cover] at all).
  it('fills the window: no handle, no width or height cap, square corners, the bars cleared inside', async () => {
    await act(async () => {
      root.render(
        <MobileSheet open cover onClose={() => {}}>
          <div data-testid="page" />
        </MobileSheet>,
      );
    });
    const surface = document.body.querySelector('[data-sheet-cover]') as HTMLElement | null;
    expect(surface).not.toBeNull();
    expect(classes(surface!)).toContain('inset-0');
    expect(classes(surface!)).not.toContain('max-w-[640px]');
    expect(classes(surface!)).not.toContain('glass-modal');
    expect(surface!.style.maxHeight).toBe('');
    expect(surface!.style.height).toBe('');
    expect(surface!.style.paddingTop).toContain('--sn-inset-t');
    expect(surface!.style.paddingBottom).toContain('--sn-inset-b');
    expect(document.body.querySelector('[role="dialog"] .w-9.h-1')).toBeNull();
    expect(surface!.querySelector('[data-testid="page"]')).not.toBeNull();
  });

  it('an ordinary sheet keeps its handle, its 640 px cap and its height cap', async () => {
    await act(async () => {
      root.render(
        <MobileSheet open onClose={() => {}}>
          <div />
        </MobileSheet>,
      );
    });
    const surface = document.body.querySelector('.glass-modal') as HTMLElement | null;
    expect(surface).not.toBeNull();
    expect(surface!.hasAttribute('data-sheet-cover')).toBe(false);
    expect(classes(surface!)).toContain('max-w-[640px]');
    expect(surface!.style.maxHeight).toContain('100dvh');
    expect(document.body.querySelector('[role="dialog"] .w-9.h-1')).not.toBeNull();
  });

  it('Back closes a cover like any sheet', async () => {
    const onClose = vi.fn();
    await act(async () => {
      root.render(
        <MobileSheet open cover onClose={onClose}>
          <div />
        </MobileSheet>,
      );
    });
    expect(useMobileNavStore.getState().sheetStack).toHaveLength(1);
    act(() => {
      expect(useMobileNavStore.getState().handleBack()).toBe(true);
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
