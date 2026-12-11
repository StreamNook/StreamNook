// @vitest-environment happy-dom
// Unit tests for StreamQueuePopover positioning, focus handoff, undo toasts, and in-flight play guard.

import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MotionGlobalConfig } from 'framer-motion';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { QueuedStream } from '../types';

MotionGlobalConfig.skipAnimations = true;
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const invokeMock = vi.hoisted(() => vi.fn(async (..._args: unknown[]) => null as unknown));
vi.mock('@tauri-apps/api/core', () => ({
  invoke: (...args: unknown[]) => invokeMock(...args),
}));
vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async () => () => {}),
  emit: vi.fn(async () => {}),
}));

import { StreamQueuePopover } from './StreamQueuePopover';
import { useAppStore } from '../stores/AppStore';
import { useStreamQueueStore } from '../stores/streamQueueStore';

let host: HTMLDivElement;
let root: Root;

const ITEMS: QueuedStream[] = [
  { provider: 'twitch', login: 'shroud', userName: 'Shroud' },
  { provider: 'kick', login: 'xqc', userName: 'xQc' },
];

beforeEach(() => {
  invokeMock.mockReset();
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  useAppStore.setState({ toasts: [] });
  useStreamQueueStore.setState({
    items: ITEMS,
    advance_on_offline: true,
    advance_on_category_change: false,
    skip_offline: true,
    statusByKey: {},
    loadingStatus: false,
    isOpen: true,
  });
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe('StreamQueuePopover', () => {
  it('anchors left-aligned from trigger, closes without restoring focus on X, and restores focus on Escape', async () => {
    const anchor = document.createElement('button');
    anchor.type = 'button';
    document.body.append(anchor);
    vi.spyOn(anchor, 'getBoundingClientRect').mockReturnValue({
      left: 220,
      right: 252,
      top: 8,
      bottom: 36,
      width: 32,
      height: 28,
      x: 220,
      y: 8,
      toJSON: () => ({}),
    } as DOMRect);
    const focusSpy = vi.spyOn(anchor, 'focus');

    const anchorRef: React.RefObject<HTMLButtonElement | null> = { current: anchor };

    await act(async () => {
      root.render(<StreamQueuePopover anchorRef={anchorRef} />);
    });

    const dialog = document.body.querySelector<HTMLElement>('[role="dialog"][aria-label="Stream Queue"]')!;
    expect(dialog).not.toBeNull();
    expect(dialog.className).toContain('!p-0');
    expect(dialog.style.left).toBe('220px');
    expect(dialog.style.transformOrigin).toBe('top left');

    const closeBtn = dialog.querySelector<HTMLButtonElement>('button[aria-label="Close Stream Queue"]')!;
    await act(async () => {
      closeBtn.click();
      await Promise.resolve();
    });
    expect(useStreamQueueStore.getState().isOpen).toBe(false);
    expect(focusSpy).not.toHaveBeenCalled();

    await act(async () => {
      useStreamQueueStore.setState({ isOpen: true });
    });
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await Promise.resolve();
    });
    expect(useStreamQueueStore.getState().isOpen).toBe(false);
    expect(focusSpy).toHaveBeenCalledTimes(1);

    anchor.remove();
  });

  it('shows Undo toasts on remove and clear and guards concurrent Play now clicks', async () => {
    const addToastSpy = vi.spyOn(useAppStore.getState(), 'addToast');
    let resolvePlay!: () => void;
    const playSpy = vi.spyOn(useStreamQueueStore.getState(), 'playNow').mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          resolvePlay = resolve;
        }),
    );

    const anchorRef: React.RefObject<HTMLButtonElement | null> = { current: null };
    await act(async () => {
      root.render(<StreamQueuePopover anchorRef={anchorRef} />);
    });

    const dialog = document.body.querySelector<HTMLElement>('[role="dialog"][aria-label="Stream Queue"]')!;
    const playShroud = dialog.querySelector<HTMLButtonElement>('button[aria-label="Play Shroud now"]')!;
    await act(async () => {
      playShroud.click();
      playShroud.click();
    });
    expect(playSpy).toHaveBeenCalledTimes(1);
    expect(playShroud.disabled).toBe(true);

    await act(async () => {
      resolvePlay();
      await Promise.resolve();
    });
    expect(playShroud.disabled).toBe(false);

    invokeMock.mockResolvedValueOnce({
      items: [ITEMS[1]],
      advance_on_offline: true,
      advance_on_category_change: false,
      skip_offline: true,
    });
    const removeShroud = dialog.querySelector<HTMLButtonElement>('button[aria-label="Remove Shroud from queue"]')!;
    await act(async () => {
      removeShroud.click();
      await Promise.resolve();
    });
    expect(addToastSpy).toHaveBeenCalledWith(
      'Removed Shroud from queue',
      'info',
      expect.objectContaining({ label: 'Undo' }),
    );

    invokeMock.mockResolvedValueOnce({
      items: [],
      advance_on_offline: true,
      advance_on_category_change: false,
      skip_offline: true,
    });
    const clearBtn = Array.from(dialog.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.textContent?.trim() === 'Clear',
    )!;
    await act(async () => {
      clearBtn.click();
      await Promise.resolve();
    });
    expect(addToastSpy).toHaveBeenCalledWith(
      'Cleared 1 stream from queue',
      'info',
      expect.objectContaining({ label: 'Undo' }),
    );

    addToastSpy.mockRestore();
    playSpy.mockRestore();
  });
});
