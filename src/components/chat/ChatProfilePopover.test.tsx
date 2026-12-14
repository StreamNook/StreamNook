// @vitest-environment happy-dom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAppStore } from '../../stores/AppStore';
import { useChatProfileStore } from '../../stores/chatProfileStore';
import { useLocalChatViewStore } from '../../stores/localChatViewStore';
import { ChatProfileProvider, ManageProfilesProvider } from './ChatProfileContext';
import ChatProfilePopover from './ChatProfilePopover';
import ChatFilterStrip from './ChatFilterStrip';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('framer-motion', () => ({
  AnimatePresence: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  motion: {
    div: React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
      ({ children, ...rest }, ref) => (
        <div ref={ref} {...rest}>
          {children}
        </div>
      ),
    ),
  },
}));
vi.mock('@tauri-apps/api/core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tauri-apps/api/core')>()),
  invoke: vi.fn(async (cmd: string, args?: Record<string, unknown>) => {
    if (cmd === 'set_active_chat_profile') {
      return {
        effective_id: (args?.profileId as string | null) ?? null,
        source: 'manual',
        broadcast_active: false,
      };
    }
    return new Promise(() => {});
  }),
}));
vi.mock('@tauri-apps/api/event', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tauri-apps/api/event')>()),
  listen: vi.fn(async () => () => {}),
}));

describe('ChatProfilePopover and tucked ChatFilterStrip', () => {
  const originalSettings = useAppStore.getState().settings;

  beforeEach(() => {
    useChatProfileStore.getState().resetForTest();
    useAppStore.setState({ settings: originalSettings });
    useLocalChatViewStore.setState({ views: {}, savedFilters: {} });
  });

  afterEach(() => {
    useChatProfileStore.getState().resetForTest();
    useAppStore.setState({ settings: originalSettings });
  });

  it('supports header and bar variants, MultiChat tri-state, and ManageProfilesProvider', async () => {
    const onManage = vi.fn();
    const onPaneOverrideChange = vi.fn();
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);

    await act(async () => {
      root.render(
        <ManageProfilesProvider onManageProfiles={onManage}>
          <ChatProfileProvider
            paneOverride={undefined}
            onPaneOverrideChange={onPaneOverrideChange}
          >
            <ChatProfilePopover variant="header" />
            <ChatProfilePopover variant="bar" />
          </ChatProfileProvider>
        </ManageProfilesProvider>,
      );
    });

    const buttons = host.querySelectorAll<HTMLButtonElement>('button[aria-label="Chat profile"]');
    expect(buttons).toHaveLength(2);
    expect(buttons[0].closest('.chat-header-profile')).not.toBeNull();
    expect(buttons[1].className).toContain('h-7');

    await act(async () => {
      buttons[0].click();
    });

    const dialog = document.body.querySelector<HTMLElement>('[role="dialog"][aria-label="Chat profiles"]');
    expect(dialog).not.toBeNull();
    const radioGroup = dialog!.querySelector<HTMLElement>('[role="radiogroup"][aria-label="Chat profiles"]');
    expect(radioGroup).not.toBeNull();
    expect(radioGroup!.querySelectorAll('[role="radio"]').length).toBeGreaterThanOrEqual(6);
    expect(dialog!.querySelectorAll('[role="menuitemradio"]').length).toBe(0);
    expect(dialog?.textContent).toContain('Follow global (Default)');
    expect(dialog?.textContent).toContain('Watching');
    expect(dialog?.textContent).toContain('Streaming');

    const moddingBtn = Array.from(dialog!.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Modding'),
    );
    expect(moddingBtn).toBeTruthy();
    await act(async () => {
      moddingBtn!.click();
    });
    expect(onPaneOverrideChange).toHaveBeenCalledWith('modding');

    await act(async () => {
      buttons[0].click();
    });
    const manageBtn = Array.from(
      document.body.querySelectorAll<HTMLButtonElement>('[role="dialog"] button'),
    ).find((b) => b.textContent?.includes('Manage profiles'));
    expect(manageBtn).toBeTruthy();
    await act(async () => {
      manageBtn!.click();
    });
    expect(onManage).toHaveBeenCalledTimes(1);

    await act(async () => root.unmount());
    host.remove();
  });

  it('renders tucked-header profile chip in ChatFilterStrip without broken Clear button when no ad-hoc filters are active', async () => {
    useChatProfileStore.getState().setOptimisticActive('fast');
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);

    await act(async () => {
      root.render(
        <ChatProfileProvider>
          <ChatFilterStrip channelKey="room" filterId={null} headerTucked />
        </ChatProfileProvider>,
      );
    });

    const chip = host.querySelector<HTMLButtonElement>('[data-chat-profile-strip-chip]');
    expect(chip).not.toBeNull();
    expect(chip?.textContent).toContain('Fast Chat');
    const clearBtn = Array.from(host.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Clear',
    );
    expect(clearBtn).toBeUndefined();

    await act(async () => {
      chip!.click();
    });
    expect(useChatProfileStore.getState().effectiveId).toBeNull();

    await act(async () => root.unmount());
    host.remove();
  });

  it('offers Switch to Default search-jump toast once when profile hides a row and does not loop on Default', async () => {
    const { classifySearchJumpOutcome } = await import('./globalSearchRouting');
    const { DEFAULT_CHAT_PROFILES, passesProfileFilters, resolveEffectiveChatSettings } =
      await import('../../utils/chatProfiles');
    const { switchActiveChatProfile } = await import('../../stores/chatProfileStore');

    const botRow = {
      id: 'm-bot',
      metadata: { rules_evaluated: true, filter_ids: ['local:bot'] },
    };
    const watching = DEFAULT_CHAT_PROFILES.find((p) => p.id === 'watching')!;
    const effWatching = resolveEffectiveChatSettings({}, watching);

    const firstOutcome = classifySearchJumpOutcome({
      visRow: undefined,
      rawRow: botRow,
      isRowHidden: () => false,
      hasActiveFilters: effWatching.profileFilterIds.length > 0,
      passesSavedFilter: (row) => passesProfileFilters(row, effWatching),
      passesLocalFilters: (row) => passesProfileFilters(row, effWatching),
    });
    expect(firstOutcome).toBe('hidden_by_filter');

    await switchActiveChatProfile(null);
    expect(useChatProfileStore.getState().effectiveId).toBeNull();

    const effDefault = resolveEffectiveChatSettings({}, null);
    const secondOutcome = classifySearchJumpOutcome({
      visRow: botRow,
      rawRow: botRow,
      isRowHidden: () => false,
      hasActiveFilters: effDefault.profileFilterIds.length > 0,
      passesSavedFilter: (row) => passesProfileFilters(row, effDefault),
      passesLocalFilters: (row) => passesProfileFilters(row, effDefault),
    });
    expect(secondOutcome).toBe('landed');

    const hiddenByBaseOutcome = classifySearchJumpOutcome({
      visRow: undefined,
      rawRow: botRow,
      isRowHidden: () => true,
      hasActiveFilters: effDefault.profileFilterIds.length > 0,
      passesSavedFilter: (row) => passesProfileFilters(row, effDefault),
      passesLocalFilters: (row) => passesProfileFilters(row, effDefault),
    });
    expect(hiddenByBaseOutcome).toBe('collapsed_or_hidden');
  });
});
