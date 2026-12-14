// @vitest-environment happy-dom
// A pane with its composer hidden still lends the shared composer its armed
// share, and every write meant for its own box is forwarded instead.

import { act } from 'react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import { mockWindows, clearMocks } from '@tauri-apps/api/mocks';
import { listen } from '@tauri-apps/api/event';
import { invoke } from '@tauri-apps/api/core';
import { useAppStore } from '../../stores/AppStore';
import { emptySliceForTest, useChatConnectionStore } from '../../stores/chatConnectionStore';
import ChatWidget from '../ChatWidget';
import type { PaneComposerBridge } from './paneComposerBridge';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const chat = vi.hoisted(() => ({
  connectChat: vi.fn(),
  sendMessage: vi.fn(),
  setPaused: vi.fn(),
  isConnected: true,
  roomState: { subsOnly: false, modes: null },
  userBadges: '',
}));
const resubNotification = {
  id: 'token-1',
  token: 'abc',
  cumulative_tenure_months: 5,
  streak_tenure_months: 1,
  months: 5,
  is_gift_subscription: false,
  gifter_display_name: null,
};
vi.mock('../../hooks/useTwitchChat', () => ({ useTwitchChat: () => chat }));
vi.mock('@tauri-apps/api/core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tauri-apps/api/core')>()),
  invoke: vi.fn((command: string) => {
    if (command === 'get_resub_notification') return Promise.resolve(resubNotification);
    if (command === 'use_resub_token') return Promise.resolve(true);
    return new Promise(() => {});
  }),
}));
vi.mock('@tauri-apps/api/event', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tauri-apps/api/event')>()),
  listen: vi.fn(async () => () => {}),
}));

vi.mock('../../services/imageUploadService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../services/imageUploadService')>()),
  imagesTabOn: () => true,
  firstDropOf: () => true,
  uploadIntoBox: async (_source: unknown, insert: { current: (text: string) => void }) => {
    insert.current('https://img.example/pic.png');
  },
}));

const initialAddToast = useAppStore.getState().addToast;

afterEach(() => {
  clearMocks();
  useAppStore.setState({ addToast: initialAddToast });
  vi.mocked(listen).mockClear();
  vi.mocked(invoke).mockClear();
});

async function mount(element: React.ReactElement) {
  mockWindows('multichat-default');
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  await act(async () => root.render(element));
  await act(async () => {
    await Promise.resolve();
  });
  return {
    host,
    unmount: () => {
      act(() => root.unmount());
      host.remove();
    },
  };
}

it('lends an armed resub share to the shared composer and tells it to take over', async () => {
  const onExternalShareArmed = vi.fn();
  let bridge: PaneComposerBridge | null = null;
  const view = await mount(
    <ChatWidget
      channelOverride={{ user_login: 'room', user_id: '2' }}
      hideComposer
      onExternalShareArmed={onExternalShareArmed}
      onRegisterComposerBridge={(next) => {
        if (next) bridge = next;
      }}
    />,
  );
  try {
    expect(view.host.querySelector('#chat-compose-input')).toBeNull();
    expect(bridge).not.toBeNull();
    expect(bridge!.armedShare()).toBeNull();

    const share = Array.from(view.host.querySelectorAll('button')).find((b) => b.textContent === 'Share')!;
    expect(share).toBeTruthy();
    await act(async () => {
      share.click();
    });
    expect(onExternalShareArmed).toHaveBeenCalled();
    expect(bridge!.armedShare()).toBe('resub');
    expect(bridge!.channelId()).toBe('2');

    let shared = false;
    await act(async () => {
      shared = await bridge!.submitShare('thanks for the stream');
    });
    expect(shared).toBe(true);
    expect(vi.mocked(invoke)).toHaveBeenCalledWith(
      'use_resub_token',
      expect.objectContaining({ channelLogin: 'room', message: 'thanks for the stream', tokenId: 'token-1' }),
    );
  } finally {
    view.unmount();
  }
});

it('sends a Restore for an unconfirmed YouTube line to the shared composer, never to a hidden box', async () => {
  const addToast = vi.fn();
  useAppStore.setState({ addToast });
  const onExternalInsertText = vi.fn();
  const view = await mount(
    <ChatWidget
      channelOverride={{ user_login: 'ytroom', user_id: 'UC1', provider: 'youtube' }}
      hideComposer
      onExternalInsertText={onExternalInsertText}
    />,
  );
  try {
    const unconfirmed = vi
      .mocked(listen)
      .mock.calls.find(([event]) => event === 'provider-send-unconfirmed');
    expect(unconfirmed).toBeTruthy();
    const handler = unconfirmed![1] as (event: { payload: { channel: string; text: string } }) => void;
    act(() => {
      handler({ payload: { channel: 'youtube:ytroom', text: 'lost words' } });
    });
    const action = addToast.mock.calls[0][2] as { onClick: () => void };
    act(() => action.onClick());
    expect(onExternalInsertText).toHaveBeenCalledWith('lost words', 'append');
  } finally {
    view.unmount();
  }
});

it('tells the shared composer when its armed share is canceled and reports moderator status itself', async () => {
  const onExternalShareArmed = vi.fn();
  const onExternalShareDisarmed = vi.fn();
  let bridge: PaneComposerBridge | null = null;
  const view = await mount(
    <ChatWidget
      channelOverride={{ user_login: 'room', user_id: '2' }}
      hideComposer
      onExternalShareArmed={onExternalShareArmed}
      onExternalShareDisarmed={onExternalShareDisarmed}
      onRegisterComposerBridge={(next) => {
        if (next) bridge = next;
      }}
    />,
  );
  try {
    expect(bridge!.isModerator()).toBe(false);
    const share = Array.from(view.host.querySelectorAll('button')).find((b) => b.textContent === 'Share')!;
    await act(async () => {
      share.click();
    });
    expect(bridge!.armedShare()).toBe('resub');
    expect(onExternalShareDisarmed).not.toHaveBeenCalled();

    await act(async () => {
      bridge!.cancelShare();
    });
    expect(bridge!.armedShare()).toBeNull();
    expect(onExternalShareDisarmed).toHaveBeenCalledTimes(1);
  } finally {
    view.unmount();
  }
});

it('reports the viewer as a moderator once Twitch gives them a moderator badge in the pane', async () => {
  let bridge: PaneComposerBridge | null = null;
  const view = await mount(
    <ChatWidget
      channelOverride={{ user_login: 'room', user_id: '2' }}
      hideComposer
      onRegisterComposerBridge={(next) => {
        if (next) bridge = next;
      }}
    />,
  );
  const before = useChatConnectionStore.getState().channels;
  try {
    expect(bridge!.isModerator()).toBe(false);
    await act(async () => {
      useChatConnectionStore.setState((state) => {
        const channels = new Map(state.channels);
        const slice = channels.get('room') ?? emptySliceForTest('room', '2');
        channels.set('room', { ...slice, userBadges: 'moderator/1' });
        return { channels };
      });
    });
    expect(bridge!.isModerator()).toBe(true);
  } finally {
    useChatConnectionStore.setState({ channels: before });
    view.unmount();
  }
});

it('tells the shared composer when a share was sent', async () => {
  const onExternalShareDisarmed = vi.fn();
  let bridge: PaneComposerBridge | null = null;
  const view = await mount(
    <ChatWidget
      channelOverride={{ user_login: 'room', user_id: '2' }}
      hideComposer
      onExternalShareDisarmed={onExternalShareDisarmed}
      onRegisterComposerBridge={(next) => {
        if (next) bridge = next;
      }}
    />,
  );
  try {
    const share = Array.from(view.host.querySelectorAll('button')).find((b) => b.textContent === 'Share')!;
    await act(async () => {
      share.click();
    });
    await act(async () => {
      await bridge!.submitShare('thanks');
    });
    expect(onExternalShareDisarmed).toHaveBeenCalledTimes(1);
  } finally {
    view.unmount();
  }
});

it('sends a dropped picture link to the shared composer, never into a hidden box', async () => {
  const onExternalInsertText = vi.fn();
  const view = await mount(
    <ChatWidget
      channelOverride={{ user_login: 'room', user_id: '2' }}
      hideComposer
      onExternalInsertText={onExternalInsertText}
    />,
  );
  try {
    const surface = view.host.querySelector<HTMLElement>('[data-chat-surface]')!;
    const drop = new Event('drop', { bubbles: true, cancelable: true });
    Object.defineProperty(drop, 'dataTransfer', {
      value: { files: [{ type: 'image/png', name: 'pic.png' }], items: [] },
    });
    await act(async () => {
      surface.dispatchEvent(drop);
      await Promise.resolve();
    });
    expect(onExternalInsertText).toHaveBeenCalledWith('https://img.example/pic.png', 'append');
  } finally {
    view.unmount();
  }
});

it('forwards emote insertion before touching the pane box', () => {
  const source = readFileSync(resolve(__dirname, '../ChatWidget.tsx'), 'utf8');
  const start = source.indexOf('const insertEmote = (');
  expect(start).toBeGreaterThan(0);
  const head = source.slice(start, start + 260);
  expect(head).toContain('hideComposerRef.current && onExternalInsertTextRef.current');
  expect(head).toContain("onExternalInsertTextRef.current(emoteName, 'append')");
});
