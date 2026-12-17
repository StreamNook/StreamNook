// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearMocks, mockWindows } from '@tauri-apps/api/mocks';
import { invoke } from '@tauri-apps/api/core';
import { useAppStore } from '../stores/AppStore';
import type { RoomModeView } from '../stores/chatConnectionStore';
import ChatWidget from './ChatWidget';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const chat = vi.hoisted(() => ({
  connectChat: vi.fn(),
  sendMessage: vi.fn(),
  setPaused: vi.fn(),
  isConnected: true,
  roomState: { subsOnly: false, slow: 0, modes: null as RoomModeView | null },
  userBadges: '',
}));

vi.mock('../hooks/useTwitchChat', () => ({ useTwitchChat: () => chat }));
vi.mock('@tauri-apps/api/core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tauri-apps/api/core')>()),
  invoke: vi.fn((command: string) =>
    command === 'get_chat_restriction' || command === 'follow_channel'
      ? Promise.resolve(null)
      : new Promise(() => {}),
  ),
}));
vi.mock('@tauri-apps/api/event', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tauri-apps/api/event')>()),
  listen: vi.fn(async () => () => {}),
}));

describe('ChatWidget multi-mode barriers', () => {
  let host: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;
  const room = { user_login: 'room', user_id: '999' };

  const render = () => act(async () => root.render(<ChatWidget channelOverride={room} />));

  beforeEach(() => {
    mockWindows('multichat-default');
    host = document.createElement('div');
    document.body.append(host);
    root = createRoot(host);
    chat.roomState = { subsOnly: false, slow: 0, modes: null };
    chat.userBadges = '';
    chat.sendMessage.mockClear();
    vi.mocked(invoke).mockClear();
    useAppStore.setState({ currentUser: { username: 'viewer', user_id: '1', access_token: '' } });
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    clearMocks();
  });

  it('locks textarea + Send button on followers-only + 1m slow mode, shows Slow 1m pill, and offers 1-click Follow', async () => {
    chat.roomState = {
      subsOnly: false,
      slow: 60,
      modes: {
        modes: [
          {
            kind: 'followers_only',
            label: 'Followers-only chat',
            compact: 'Followers-only',
            short: 'Followers-only',
            detail: 'Only followers can chat.',
            applies_to_you: true,
          },
          {
            kind: 'slow',
            label: 'Slow mode (1 minute)',
            compact: 'Slow mode (1m)',
            short: 'Slow 1m',
            detail: 'Chatters wait 1 minute between messages.',
            applies_to_you: true,
          },
        ],
        chip: 'Followers-only',
        exempt: false,
        prompt: 'Follow to chat',
        prompt_short: 'Follow to chat',
        standing: null,
        slow_seconds: 60,
        blocked: 'followers_only',
        reason: 'Follow to chat',
      },
    };

    await render();
    const box = host.querySelector<HTMLTextAreaElement>('#chat-compose-input')!;
    const send = host.querySelector<HTMLButtonElement>('.sn-send-btn')!;
    const barrier = host.querySelector('[data-composer-barrier]')!;
    const secondary = host.querySelector('[data-barrier-secondary-modes]')!;
    const followBtn = host.querySelector<HTMLButtonElement>('[data-barrier-follow]')!;

    expect(box.disabled).toBe(true);
    expect(send.disabled).toBe(true);
    expect(send.getAttribute('data-send-state')).toBe('locked');
    expect(barrier.textContent).toContain('Follow to chat');
    expect(secondary.textContent).toContain('Slow 1m');
    expect(followBtn).not.toBeNull();

    await act(async () => {
      followBtn.click();
    });
    expect(vi.mocked(invoke)).toHaveBeenCalledWith('follow_channel', { targetUserId: '999' });
  });

  it('keeps composer unlocked when viewer meets followers-only requirement in a followers-only + 1m slow room', async () => {
    chat.roomState = {
      subsOnly: false,
      slow: 60,
      modes: {
        modes: [
          {
            kind: 'followers_only',
            label: 'Followers-only chat (10 minutes)',
            compact: 'Followers-only (10m)',
            short: 'Followers 10m',
            detail: 'Follow for 10 minutes.',
            applies_to_you: false,
          },
          {
            kind: 'slow',
            label: 'Slow mode (1 minute)',
            compact: 'Slow mode (1m)',
            short: 'Slow 1m',
            detail: 'Wait 1 minute.',
            applies_to_you: true,
          },
        ],
        chip: 'Slow 1m',
        exempt: false,
        prompt: 'Slow mode (1m)',
        prompt_short: 'Slow 1m',
        standing: null,
        slow_seconds: 60,
        blocked: null,
        reason: null,
      },
    };

    await render();
    const box = host.querySelector<HTMLTextAreaElement>('#chat-compose-input')!;
    const send = host.querySelector<HTMLButtonElement>('.sn-send-btn')!;
    expect(box.disabled).toBe(false);
    expect(host.querySelector('[data-composer-barrier]')).toBeNull();
    expect(send.getAttribute('data-send-state')).toBe('idle');
    expect(box.placeholder).toBe('Slow mode (1m)');
  });
});
