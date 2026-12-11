// @vitest-environment happy-dom
// Unit tests for ChatIdentityPopover focus handoff, hydration-safe look save, undo delete, and Quick Swap search state.

import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MotionGlobalConfig } from 'framer-motion';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ExternalPickerView } from '../../types/profileView';

MotionGlobalConfig.skipAnimations = true;
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const invokeMock = vi.hoisted(() => vi.fn(async (..._args: unknown[]) => [] as unknown));
vi.mock('@tauri-apps/api/core', () => ({
  invoke: (...args: unknown[]) => invokeMock(...args),
}));
vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async () => () => {}),
  emit: vi.fn(async () => {}),
}));

import ChatIdentityPopover from './ChatIdentityPopover';
import { useAppStore } from '../../stores/AppStore';
import {
  NAMED_TWITCH_CHAT_COLORS,
  resetCosmeticsClosetStartedForTest,
  useCosmeticsClosetStore,
  type CosmeticLook,
} from '../../stores/cosmeticsClosetStore';
import { usePicksStore } from '../../mobile/profile/picksStore';

let host: HTMLDivElement;
let root: Root;

const SAMPLE_EXT: ExternalPickerView = {
  seventv_signed_in: true,
  seventv_user_id: '7tv-1',
  paints: [],
  seventv_badges: [],
  drops_signed_in: false,
  twitch_selectable: [],
  twitch_earned: [],
  chat_clients: [],
  chat_color: '#1e90ff',
  named_colors: [...NAMED_TWITCH_CHAT_COLORS],
};

beforeEach(() => {
  invokeMock.mockReset();
  resetCosmeticsClosetStartedForTest();
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  useAppStore.setState({
    currentUser: {
      user_id: 'u1',
      login: 'br_winters',
      username: 'br_winters',
      display_name: 'br_winters',
    } as never,
    toasts: [],
  });
  useCosmeticsClosetStore.setState({ looks: [], applyingLookId: null });
  usePicksStore.setState({ userId: 'u1', ext: null, sn: null });
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe('ChatIdentityPopover', () => {
  it('awaits loadPicks before saving when ext is null and shows Undo toast on delete', async () => {
    const loadPicksSpy = vi.spyOn(usePicksStore.getState(), 'loadPicks').mockImplementation(async () => {
      usePicksStore.setState({ ext: SAMPLE_EXT });
    });
    const saveLookSpy = vi.spyOn(useCosmeticsClosetStore.getState(), 'saveLook').mockImplementation(async (look) => {
      useCosmeticsClosetStore.setState({ looks: [look] });
      return [look];
    });
    const deleteLookSpy = vi.spyOn(useCosmeticsClosetStore.getState(), 'deleteLook').mockImplementation(async () => {
      useCosmeticsClosetStore.setState({ looks: [] });
      return [];
    });
    const addToastSpy = vi.spyOn(useAppStore.getState(), 'addToast');

    await act(async () => {
      root.render(<ChatIdentityPopover />);
    });

    const trigger = host.querySelector<HTMLButtonElement>('button[aria-label="Chat identity and Closet"]')!;
    await act(async () => {
      trigger.click();
    });

    usePicksStore.setState({ ext: null });
    const dialog = document.body.querySelector<HTMLElement>('[role="dialog"][aria-label="Chat identity and Closet"]')!;
    const input = dialog.querySelector<HTMLInputElement>('input[aria-label="New look name"]')!;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;

    await act(async () => {
      setter?.call(input, 'Cozy');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });

    const saveBtn = dialog.querySelector<HTMLButtonElement>('button[aria-label="Save current look"]')!;
    await act(async () => {
      saveBtn.click();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(loadPicksSpy).toHaveBeenCalled();
    expect(saveLookSpy).toHaveBeenCalledTimes(1);
    const savedDraft = saveLookSpy.mock.calls[0][0] as CosmeticLook;
    expect(savedDraft.chatColor).toEqual({ mode: 'set', value: 'dodger_blue' });

    const deleteBtn = dialog.querySelector<HTMLButtonElement>('button[aria-label="Delete Cozy"]')!;
    await act(async () => {
      deleteBtn.click();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(deleteLookSpy).toHaveBeenCalledWith(savedDraft.id);
    expect(addToastSpy).toHaveBeenCalledWith(
      "Deleted 'Cozy'",
      'info',
      expect.objectContaining({ label: 'Undo' }),
    );

    loadPicksSpy.mockRestore();
    saveLookSpy.mockRestore();
    deleteLookSpy.mockRestore();
    addToastSpy.mockRestore();
  });

  it('does not focus trigger on X close, clears swapQuery on close, and shows Drops hint when signed out', async () => {
    const loadPicksSpy = vi.spyOn(usePicksStore.getState(), 'loadPicks').mockResolvedValue();
    usePicksStore.setState({ ext: SAMPLE_EXT });

    await act(async () => {
      root.render(<ChatIdentityPopover />);
    });

    const trigger = host.querySelector<HTMLButtonElement>('button[aria-label="Chat identity and Closet"]')!;
    const focusSpy = vi.spyOn(trigger, 'focus');

    await act(async () => {
      trigger.click();
    });

    const dialog = document.body.querySelector<HTMLElement>('[role="dialog"][aria-label="Chat identity and Closet"]')!;
    const swapTab = Array.from(dialog.querySelectorAll<HTMLButtonElement>('button[role="tab"]')).find(
      (b) => b.textContent?.includes('Quick Swap'),
    )!;
    await act(async () => {
      swapTab.click();
    });

    expect(dialog.textContent).toContain('Sign in to Drops to pick a Twitch badge.');

    const searchInput = dialog.querySelector<HTMLInputElement>('input[aria-label="Search badges and paints"]')!;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    await act(async () => {
      setter?.call(searchInput, 'gold');
      searchInput.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(dialog.querySelector('button[aria-label="Clear search"]')).not.toBeNull();
    expect(dialog.textContent).toContain('No matching Twitch badges.');

    const closeBtn = dialog.querySelector<HTMLButtonElement>('button[aria-label="Close chat identity popover"]')!;
    await act(async () => {
      closeBtn.click();
      await Promise.resolve();
    });
    expect(focusSpy).not.toHaveBeenCalled();

    await act(async () => {
      trigger.click();
    });
    const reopened = document.body.querySelector<HTMLElement>('[role="dialog"][aria-label="Chat identity and Closet"]')!;
    const reopenedInput = reopened.querySelector<HTMLInputElement>('input[aria-label="Search badges and paints"]')!;
    expect(reopenedInput.value).toBe('');

    await act(async () => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await Promise.resolve();
    });
    expect(focusSpy).toHaveBeenCalledTimes(1);

    loadPicksSpy.mockRestore();
  });
});
