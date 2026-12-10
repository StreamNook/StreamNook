// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { clearMocks, mockWindows } from '@tauri-apps/api/mocks';
import ChatWidget from './ChatWidget';
import { useChannelStateStore } from '../stores/channelStateStore';
import { usemultiNookStore } from '../stores/multiNookStore';
import type { MultiNookSlot } from '../types';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const chat = vi.hoisted(() => ({
  connectChat: vi.fn(),
  sendMessage: vi.fn(),
  setPaused: vi.fn(),
  isConnected: true,
  roomState: { subsOnly: false, modes: null },
  userBadges: '',
}));

vi.mock('../hooks/useTwitchChat', () => ({ useTwitchChat: () => chat }));
vi.mock('@tauri-apps/api/core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tauri-apps/api/core')>()),
  invoke: vi.fn((command: string) =>
    command === 'get_chat_restriction' ? Promise.resolve(null) : new Promise(() => {}),
  ),
}));
vi.mock('@tauri-apps/api/event', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tauri-apps/api/event')>()),
  listen: vi.fn(async () => () => {}),
}));

function makeSlot(over: Partial<MultiNookSlot> = {}): MultiNookSlot {
  return {
    id: 'slot-1',
    provider: 'twitch',
    channelLogin: 'room',
    channelName: 'Room',
    channelId: '2',
    volume: 1,
    muted: false,
    isFocused: true,
    startedAt: new Date(Date.now() - 120_000).toISOString(),
    ...over,
  };
}

afterEach(() => {
  usemultiNookStore.setState({
    isMultiNookActive: false,
    activeChatChannelId: null,
    slots: [],
  });
  useChannelStateStore.getState().remove('room');
  clearMocks();
});

describe('ChatWidget MultiNook side-chat uptime', () => {
  it('renders header uptime when active Twitch slot is live and hides it on offline or loadError', async () => {
    mockWindows('main');
    const startedAt = new Date(Date.now() - 120_000).toISOString();
    usemultiNookStore.setState({
      isMultiNookActive: true,
      activeChatChannelId: 'twitch:room',
      slots: [makeSlot({ startedAt })],
    });

    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    try {
      await act(async () => {
        root.render(<ChatWidget />);
      });
      expect(host.querySelector('.chat-header-uptime')).not.toBeNull();

      await act(async () => {
        useChannelStateStore.getState().apply({
          login: 'room',
          section: 'viewers',
          at: Date.now(),
          viewer_count: 100,
          started_at: startedAt,
          title: 'Live',
          game_name: 'Just Chatting',
          tags: [],
        });
        usemultiNookStore.setState({
          slots: [makeSlot({ startedAt, offline: true })],
        });
      });
      expect(host.querySelector('.chat-header-uptime')).toBeNull();

      await act(async () => {
        useChannelStateStore.getState().remove('room');
        usemultiNookStore.setState({
          slots: [makeSlot({ startedAt, offline: false, loadError: false })],
        });
      });
      expect(host.querySelector('.chat-header-uptime')).not.toBeNull();

      await act(async () => {
        usemultiNookStore.setState({
          slots: [makeSlot({ startedAt, loadError: true })],
        });
      });
      expect(host.querySelector('.chat-header-uptime')).toBeNull();
    } finally {
      act(() => root.unmount());
      host.remove();
    }
  });
});
