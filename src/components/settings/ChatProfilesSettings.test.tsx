// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAppStore } from '../../stores/AppStore';
import { useChatProfileStore } from '../../stores/chatProfileStore';
import ChatProfilesSettings from './ChatProfilesSettings';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('@tauri-apps/api/core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tauri-apps/api/core')>()),
  invoke: vi.fn(async () => ({
    effective_id: null,
    source: 'manual',
    broadcast_active: false,
  })),
}));
vi.mock('@tauri-apps/api/event', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tauri-apps/api/event')>()),
  listen: vi.fn(async () => () => {}),
}));

describe('ChatProfilesSettings', () => {
  const originalSettings = useAppStore.getState().settings;
  const originalUpdate = useAppStore.getState().updateSettings;

  beforeEach(() => {
    useChatProfileStore.getState().resetForTest();
    useAppStore.setState({
      settings: {
        ...originalSettings,
        chat_filters: { hide_bots: true, hide_commands: false },
      },
      updateSettings: vi.fn(async (next) => {
        useAppStore.setState({ settings: next });
      }),
    });
  });

  afterEach(() => {
    useChatProfileStore.getState().resetForTest();
    useAppStore.setState({ settings: originalSettings, updateSettings: originalUpdate });
  });

  it('edits sparse overrides, shows honest global filter hint, and creates/deletes custom profiles', async () => {
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);

    await act(async () => {
      root.render(<ChatProfilesSettings />);
    });

    expect(host.querySelector('[data-chat-profile-card="watching"]')).not.toBeNull();
    expect(host.querySelector('[data-chat-profile-card="streaming"]')).not.toBeNull();
    expect(host.querySelector('[data-chat-profile-card="modding"]')).not.toBeNull();
    expect(host.querySelector('[data-chat-profile-card="fast"]')).not.toBeNull();

    const editWatching = host.querySelector<HTMLButtonElement>('button[aria-label="Edit Watching"]');
    expect(editWatching).not.toBeNull();
    await act(async () => {
      editWatching!.click();
    });

    const hideBotsRow = Array.from(host.querySelectorAll('div')).find(
      (d) => d.firstElementChild?.textContent === 'Hide bots',
    );
    expect(hideBotsRow).toBeTruthy();
    const offBtn = Array.from(hideBotsRow!.querySelectorAll('button')).find(
      (b) => b.textContent === 'Off',
    );
    expect(offBtn).toBeTruthy();
    await act(async () => {
      offBtn!.click();
    });

    expect(host.querySelector('[data-chat-profile-global-filter-hint]')).not.toBeNull();

    const newBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('New profile'),
    );
    expect(newBtn).toBeTruthy();
    await act(async () => {
      newBtn!.click();
    });

    const customCards = host.querySelectorAll('[data-chat-profile-card^="custom-"]');
    expect(customCards.length).toBe(1);

    const deleteBtn = host.querySelector<HTMLButtonElement>(
      'button[aria-label="Delete Custom Profile"]',
    );
    expect(deleteBtn).not.toBeNull();
    await act(async () => {
      deleteBtn!.click();
    });
    expect(host.querySelectorAll('[data-chat-profile-card^="custom-"]').length).toBe(0);

    await act(async () => root.unmount());
    host.remove();
  });
});
