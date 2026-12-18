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
import { computeCoords } from './identityPopoverPlacement';
import { useAppStore } from '../../stores/AppStore';
import {
  NAMED_TWITCH_CHAT_COLORS,
  resetCosmeticsClosetStartedForTest,
  useCosmeticsClosetStore,
  type CosmeticLook,
} from '../../stores/cosmeticsClosetStore';
import { usePicksStore } from '../../mobile/profile/picksStore';
import { clearChannelBadgesCacheForTest, type ChannelBadgesResult } from '../../utils/channelBadgesCache';
import { t } from '../../i18n';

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
  named_colors: NAMED_TWITCH_CHAT_COLORS.map(({ labelKey, value, hex }) => ({
    label: t(labelKey),
    value,
    hex,
  })),
};

beforeEach(() => {
  invokeMock.mockReset();
  resetCosmeticsClosetStartedForTest();
  clearChannelBadgesCacheForTest();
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

    const trigger = host.querySelector<HTMLButtonElement>('button[aria-label="Closet and badges"]')!;
    await act(async () => {
      trigger.click();
    });

    usePicksStore.setState({ ext: null });
    const dialog = document.body.querySelector<HTMLElement>('[role="dialog"][aria-label="Closet and badges"]')!;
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
      'Deleted "Cozy"',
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

    const trigger = host.querySelector<HTMLButtonElement>('button[aria-label="Closet and badges"]')!;
    const focusSpy = vi.spyOn(trigger, 'focus');

    await act(async () => {
      trigger.click();
    });

    const dialog = document.body.querySelector<HTMLElement>('[role="dialog"][aria-label="Closet and badges"]')!;
    const swapTab = Array.from(dialog.querySelectorAll<HTMLButtonElement>('button[role="tab"]')).find(
      (b) => b.textContent?.includes('One at a time'),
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
    const reopened = document.body.querySelector<HTMLElement>('[role="dialog"][aria-label="Closet and badges"]')!;
    const reopenedInput = reopened.querySelector<HTMLInputElement>('input[aria-label="Search badges and paints"]')!;
    expect(reopenedInput.value).toBe('');

    await act(async () => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await Promise.resolve();
    });
    expect(focusSpy).toHaveBeenCalledTimes(1);

    loadPicksSpy.mockRestore();
  });

  it('loads per-channel Twitch badges, updates optimistically, rolls back on error, and opens Edit profile', async () => {
    const loadPicksSpy = vi.spyOn(usePicksStore.getState(), 'loadPicks').mockResolvedValue();
    const openSettingsSpy = vi.spyOn(useAppStore.getState(), 'openSettings').mockImplementation(() => {});
    const addToastSpy = vi.spyOn(useAppStore.getState(), 'addToast');
    usePicksStore.setState({
      ext: {
        ...SAMPLE_EXT,
        drops_signed_in: true,
        twitch_selectable: [
          {
            id: 'turbo',
            version: '1',
            title: 'Turbo',
            image_url: 'https://cdn/turbo/3',
            is_selected: true,
          },
        ],
      },
    });

    const channelPayload: ChannelBadgesResult = {
      channel_id: '71092938',
      channel_login: 'xqc',
      drops_signed_in: true,
      has_override: false,
      badges: [
        {
          id: 'subscriber',
          version: '12',
          title: '1-Year Subscriber',
          image_url: 'https://cdn/sub12/3',
          is_selected: false,
        },
        {
          id: 'turbo',
          version: '1',
          title: 'Turbo',
          image_url: 'https://cdn/turbo/3',
          is_selected: false,
        },
      ],
      channel_exclusive_ids: ['subscriber'],
      authority_badges: [
        {
          id: 'vip',
          version: '1',
          title: 'VIP',
          image_url: 'https://cdn/vip/3',
          is_selected: true,
        },
      ],
    };

    let failNextUpdate = false;
    invokeMock.mockImplementation(async (cmd: unknown) => {
      if (cmd === 'fetch_channel_identity_badges') return channelPayload;
      if (cmd === 'update_channel_chat_identity') {
        if (failNextUpdate) throw new Error('Twitch refused');
        return { success: true, message: 'Channel badge updated', badge_id: 'subscriber' };
      }
      return [];
    });

    await act(async () => {
      root.render(<ChatIdentityPopover channelLogin="xQc" channelId="71092938" channelDisplayName="xQc" />);
    });

    const trigger = host.querySelector<HTMLButtonElement>('button[aria-label="Closet and badges"]')!;
    await act(async () => {
      trigger.click();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    const dialog = document.body.querySelector<HTMLElement>('[role="dialog"][aria-label="Closet and badges"]')!;
    const swapTab = Array.from(dialog.querySelectorAll<HTMLButtonElement>('button[role="tab"]')).find(
      (b) => b.textContent?.includes('One at a time'),
    )!;
    await act(async () => {
      swapTab.click();
    });

    expect(dialog.textContent).toContain('This channel · #xQc');
    expect(dialog.textContent).toContain('Using global');

    const subBtn = dialog.querySelector<HTMLButtonElement>('button[aria-label="1-Year Subscriber in xQc"]')!;
    await act(async () => {
      subBtn.click();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(invokeMock).toHaveBeenCalledWith('update_channel_chat_identity', {
      channelId: '71092938',
      badgeId: 'subscriber',
      badgeVersion: '12',
      authority: false,
    });
    expect(dialog.textContent).toContain('Custom');
    expect(subBtn.getAttribute('aria-pressed')).toBe('true');

    // Revert back to global fails -> should roll back optimistically and toast
    failNextUpdate = true;
    const globalBtn = dialog.querySelector<HTMLButtonElement>('button[aria-label="Use global badge in xQc"]')!;
    await act(async () => {
      globalBtn.click();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(invokeMock).toHaveBeenCalledWith('update_channel_chat_identity', {
      channelId: '71092938',
      badgeId: '',
      badgeVersion: '',
      authority: false,
    });
    expect(addToastSpy).toHaveBeenCalledWith(expect.stringContaining('Could not switch channel badge'), 'error');
    expect(dialog.textContent).toContain('Custom');

    // Quick Edit profile shortcut opens Profile -> Customize
    const editProfileBtn = Array.from(dialog.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.textContent?.includes('Customize profile'),
    )!;
    await act(async () => {
      editProfileBtn.click();
    });
    expect(openSettingsSpy).toHaveBeenCalledWith('Profile', 'customize');

    loadPicksSpy.mockRestore();
    openSettingsSpy.mockRestore();
    addToastSpy.mockRestore();
  });

  it('scopes channel badge cache by userId, fences stale fetches against mutations, shows loading on Retry, and maps NEEDS_DROPS_AUTH cleanly', async () => {
    const loadPicksSpy = vi.spyOn(usePicksStore.getState(), 'loadPicks').mockResolvedValue();
    const addToastSpy = vi.spyOn(useAppStore.getState(), 'addToast');
    usePicksStore.setState({ ext: { ...SAMPLE_EXT, drops_signed_in: true } });

    const u1Payload: ChannelBadgesResult = {
      channel_id: '71092938',
      channel_login: 'xqc',
      drops_signed_in: true,
      has_override: false,
      badges: [
        {
          id: 'subscriber',
          version: '12',
          title: '1-Year Subscriber',
          image_url: 'https://cdn/sub12/3',
          is_selected: false,
        },
      ],
      channel_exclusive_ids: ['subscriber'],
      authority_badges: [],
    };
    const u2Payload: ChannelBadgesResult = {
      channel_id: '71092938',
      channel_login: 'xqc',
      drops_signed_in: true,
      has_override: false,
      badges: [],
      channel_exclusive_ids: [],
      authority_badges: [],
    };

    let fetchCount = 0;
    let resolveDeferredFetch: ((v: ChannelBadgesResult) => void) | null = null;
    invokeMock.mockImplementation(async (cmd: unknown) => {
      if (cmd === 'fetch_channel_identity_badges') {
        fetchCount += 1;
        if (fetchCount === 1) return u1Payload;
        if (fetchCount === 2) {
          return await new Promise<ChannelBadgesResult>((resolve) => {
            resolveDeferredFetch = resolve;
          });
        }
        if (fetchCount === 3) throw new Error('HTTP 500');
        if (fetchCount === 4) {
          return await new Promise<ChannelBadgesResult>(() => {});
        }
        return u2Payload;
      }
      if (cmd === 'update_channel_chat_identity') {
        return { success: true, message: 'ok', badge_id: 'subscriber' };
      }
      return [];
    });

    await act(async () => {
      root.render(<ChatIdentityPopover channelLogin="xQc" channelDisplayName="xQc" />);
    });

    const trigger = host.querySelector<HTMLButtonElement>('button[aria-label="Closet and badges"]')!;
    await act(async () => {
      trigger.click();
      await new Promise((r) => setTimeout(r, 0));
    });

    // Close and reopen on cached channel -> triggers background fetch #2 while cached u1 data is shown
    await act(async () => {
      document.body.querySelector<HTMLButtonElement>('button[aria-label="Close chat identity popover"]')!.click();
    });
    await act(async () => {
      trigger.click();
      await new Promise((r) => setTimeout(r, 0));
    });

    const dialog = document.body.querySelector<HTMLElement>('[role="dialog"][aria-label="Closet and badges"]')!;
    const swapTab = Array.from(dialog.querySelectorAll<HTMLButtonElement>('button[role="tab"]')).find(
      (b) => b.textContent?.includes('One at a time'),
    )!;
    await act(async () => {
      swapTab.click();
    });

    // Click subscriber while background fetch #2 is still in flight
    const subBtn = dialog.querySelector<HTMLButtonElement>('button[aria-label="1-Year Subscriber in xQc"]')!;
    await act(async () => {
      subBtn.click();
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(dialog.textContent).toContain('Custom');

    // Now stale pre-mutation fetch #2 resolves -> must NOT overwrite Custom back to Using global
    await act(async () => {
      resolveDeferredFetch?.(u1Payload);
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(dialog.textContent).toContain('Custom');

    // Switch account from u1 to u2 -> u1 cached badges must NOT leak; fetch #3 rejects -> Retry shows skeleton
    await act(async () => {
      useAppStore.setState({
        currentUser: {
          user_id: 'u2',
          login: 'alt_account',
          username: 'alt_account',
          display_name: 'alt_account',
        } as never,
      });
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(dialog.querySelector('button[aria-label="1-Year Subscriber in xQc"]')).toBeNull();
    expect(dialog.textContent).toContain('Could not load #xQc badges.');

    const retryBtn = Array.from(dialog.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.textContent?.includes('Retry'),
    )!;
    await act(async () => {
      retryBtn.click();
    });
    expect(dialog.querySelector('[aria-label="Loading channel badges"]')).not.toBeNull();
    expect(dialog.textContent).not.toContain('Could not load #xQc badges.');

    // Verify NEEDS_DROPS_AUTH maps to friendly message and APPROVAL_CLOSED stays quiet
    clearChannelBadgesCacheForTest();
    useAppStore.setState({
      currentUser: { user_id: 'u3', login: 'third', username: 'third', display_name: 'third' } as never,
    });
    let updateErr = 'NEEDS_DROPS_AUTH';
    invokeMock.mockImplementation(async (cmd: unknown) => {
      if (cmd === 'fetch_channel_identity_badges') return u1Payload;
      if (cmd === 'update_channel_chat_identity') throw new Error(updateErr);
      return [];
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
    const subBtn3 = dialog.querySelector<HTMLButtonElement>('button[aria-label="1-Year Subscriber in xQc"]')!;
    await act(async () => {
      subBtn3.click();
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(addToastSpy).toHaveBeenCalledWith('Connect Twitch Drops to change channel badges.', 'error');

    addToastSpy.mockClear();
    updateErr = 'APPROVAL_CLOSED';
    await act(async () => {
      subBtn3.click();
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(addToastSpy).not.toHaveBeenCalled();

    loadPicksSpy.mockRestore();
    addToastSpy.mockRestore();
  });
});

describe('ChatIdentityPopover placement', () => {
  const rect = (left: number, width: number, top = 0, height = 30) =>
    ({ left, right: left + width, width, top, bottom: top + height, height, x: left, y: top, toJSON: () => ({}) }) as DOMRect;

  it('stays inside the chat column instead of hanging over the video', () => {
    const column = document.createElement('div');
    column.setAttribute('data-chat-surface', '');
    const trigger = document.createElement('button');
    column.appendChild(trigger);
    document.body.appendChild(column);
    vi.spyOn(column, 'getBoundingClientRect').mockReturnValue(rect(1200, 400, 0, 900));
    vi.spyOn(trigger, 'getBoundingClientRect').mockReturnValue(rect(1440, 28, 860));
    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(1920);
    vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(1000);
    const { left } = computeCoords(trigger);
    expect(left).toBeGreaterThanOrEqual(1208);
    expect(left + 336).toBeLessThanOrEqual(1592);
    column.remove();
  });
});
