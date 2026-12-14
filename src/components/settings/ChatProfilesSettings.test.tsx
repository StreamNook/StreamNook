// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { invoke } from '@tauri-apps/api/core';
import { useAppStore } from '../../stores/AppStore';
import { useChatProfileStore } from '../../stores/chatProfileStore';
import { DEFAULT_CHAT_PROFILES } from '../../utils/chatProfiles';
import ChatProfilesSettings from './ChatProfilesSettings';

function setInputValue(input: HTMLInputElement, value: string): void {
  const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  descriptor?.set?.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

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

  it('guards empty Name drafts without persisting or deleting and allows multi-digit font size drafts', async () => {
    const updateMock = vi.fn(async (next) => {
      useAppStore.setState({ settings: next });
    });
    useAppStore.setState((s) => ({
      settings: {
        ...s.settings,
        chat_profiles: {
          active_id: null,
          auto_streaming_profile_id: null,
          profiles: [
            ...DEFAULT_CHAT_PROFILES,
            {
              id: 'custom-focus',
              name: 'Focus Mode',
              icon: 'sparkle',
              builtin: false,
              overrides: { font_size: 14 },
            },
          ],
        },
      },
      updateSettings: updateMock,
    }));

    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);

    await act(async () => {
      root.render(<ChatProfilesSettings />);
    });

    const editBtn = host.querySelector<HTMLButtonElement>('button[aria-label="Edit Focus Mode"]');
    expect(editBtn).not.toBeNull();
    await act(async () => {
      editBtn!.click();
    });

    const nameInput = host.querySelector<HTMLInputElement>('input[type="text"]');
    expect(nameInput).not.toBeNull();
    expect(nameInput!.value).toBe('Focus Mode');

    await act(async () => {
      setInputValue(nameInput!, '');
    });
    expect(nameInput!.value).toBe('');
    expect(updateMock).not.toHaveBeenCalled();

    await act(async () => {
      nameInput!.focus();
      nameInput!.blur();
    });
    expect(updateMock).not.toHaveBeenCalled();
    expect(nameInput!.value).toBe('Focus Mode');
    expect(
      useAppStore
        .getState()
        .settings.chat_profiles?.profiles.find((p) => p.id === 'custom-focus')?.name,
    ).toBe('Focus Mode');

    const fontInput = host.querySelector<HTMLInputElement>('input[aria-label="Profile text size"]');
    expect(fontInput).not.toBeNull();
    await act(async () => {
      setInputValue(fontInput!, '1');
    });
    expect(fontInput!.value).toBe('1');
    expect(updateMock).not.toHaveBeenCalled();

    await act(async () => {
      setInputValue(fontInput!, '18');
    });
    await act(async () => {
      fontInput!.focus();
      fontInput!.blur();
    });
    expect(updateMock).toHaveBeenCalledTimes(1);
    expect(
      useAppStore
        .getState()
        .settings.chat_profiles?.profiles.find((p) => p.id === 'custom-focus')?.overrides.font_size,
    ).toBe(18);

    await act(async () => root.unmount());
    host.remove();
  });

  it('deletes an active custom profile with async updateSettings without resurrecting it', async () => {
    let resolvePersist!: () => void;
    const persistPromise = new Promise<void>((resolve) => {
      resolvePersist = resolve;
    });
    const updateMock = vi.fn(async (next) => {
      await persistPromise;
      useAppStore.setState({ settings: next });
    });

    const invokeMock = vi.mocked(invoke);
    invokeMock.mockClear();

    useChatProfileStore.getState().applyRuntimeState({
      effective_id: 'custom-live',
      source: 'manual',
      broadcast_active: false,
    });
    useAppStore.setState((s) => ({
      settings: {
        ...s.settings,
        chat_profiles: {
          active_id: 'custom-live',
          auto_streaming_profile_id: null,
          profiles: [
            ...DEFAULT_CHAT_PROFILES,
            {
              id: 'custom-live',
              name: 'Live Custom',
              icon: 'sparkle',
              builtin: false,
              overrides: {},
            },
          ],
        },
      },
      updateSettings: updateMock,
    }));

    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);

    await act(async () => {
      root.render(<ChatProfilesSettings />);
    });

    const deleteBtn = host.querySelector<HTMLButtonElement>(
      'button[aria-label="Delete Live Custom"]',
    );
    expect(deleteBtn).not.toBeNull();

    await act(async () => {
      deleteBtn!.click();
    });

    expect(invokeMock).not.toHaveBeenCalledWith('set_active_chat_profile', expect.anything());
    expect(updateMock).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolvePersist();
      await persistPromise;
    });

    const remainingIds =
      useAppStore.getState().settings.chat_profiles?.profiles.map((p) => p.id) ?? [];
    expect(remainingIds).not.toContain('custom-live');
    expect(useAppStore.getState().settings.chat_profiles?.active_id).toBeNull();
    expect(host.querySelector('[data-chat-profile-card="custom-live"]')).toBeNull();

    await act(async () => root.unmount());
    host.remove();
  });
});
