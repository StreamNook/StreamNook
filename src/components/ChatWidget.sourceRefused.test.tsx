// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { mockWindows, clearMocks } from '@tauri-apps/api/mocks';
import { invoke } from '@tauri-apps/api/core';
import { useAppStore } from '../stores/AppStore';
import ChatWidget from './ChatWidget';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const chat = vi.hoisted(() => ({
  connectChat: vi.fn(), sendMessage: vi.fn(), setPaused: vi.fn(), isConnected: true,
  roomState: { subsOnly: false, modes: null }, userBadges: '',
}));
const injected = vi.hoisted(() => vi.fn());
const youtube = vi.hoisted(() => ({ provider: 'youtube' as const, channel: 'yt', channelName: 'YT', hidden: false }));
vi.mock('../hooks/useTwitchChat', () => ({ useTwitchChat: () => chat }));
vi.mock('../stores/chatConnectionStore', async (importOriginal) => ({
  ...await importOriginal<typeof import('../stores/chatConnectionStore')>(),
  injectSystemMessage: injected,
}));
vi.mock('../hooks/useBlendCompanions', () => ({
  useBlendCompanions: () => ({
    linked: [], attached: [youtube], refresh: vi.fn(), enabled: true,
    suggestions: [], dismissSuggestion: vi.fn(), chatFrom: null,
  }),
}));
vi.mock('../hooks/useBlendedChatSource', async (importOriginal) => {
  const blend = {
    messages: [{
      id: 'yt-1', user_id: '7', username: 'bob', display_name: 'Bob', content: 'hi', color: '#9147FF',
      badges: [], timestamp: '1', tags: {},
    }],
    deletedMessageIds: new Set<string>(),
    clearedUserContexts: new Map(),
    renderToken: 1,
    sourceRef: { current: new Map([['yt-1', youtube]]) },
    seqRef: { current: { next: 0 } },
  };
  return {
    ...await importOriginal<typeof import('../hooks/useBlendedChatSource')>(),
    useBlendedChatSource: () => blend,
  };
});
vi.mock('./ChatMessageList', () => ({
  default: ({ onUsernameRightClick, onMessageCopy }: {
    onUsernameRightClick: (id: string, username: string) => void;
    onMessageCopy: (content: string) => void;
  }) => (
    <>
      <button id="reply-to-youtube" onClick={() => onUsernameRightClick('yt-1', 'bob')} />
      <button id="copy-message" onClick={() => onMessageCopy('copied words')} />
    </>
  ),
}));
vi.mock('./chat/ReplyContextCard', () => ({ ReplyContextCard: () => <div>Replying to</div> }));
vi.mock('@tauri-apps/api/core', async (importOriginal) => ({
  ...await importOriginal<typeof import('@tauri-apps/api/core')>(),
  invoke: vi.fn((command: string) => command === 'get_chat_restriction' ? Promise.resolve(null) : new Promise(() => {})),
}));
vi.mock('@tauri-apps/api/event', async (importOriginal) => ({
  ...await importOriginal<typeof import('@tauri-apps/api/event')>(),
  listen: vi.fn(async () => () => {}),
}));

async function replyOnYouTube(
  answer: () => Promise<unknown>,
  whileSending?: { text?: string; copy?: boolean; release: () => void },
) {
  const previous = useAppStore.getState();
  mockWindows('main');
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  useAppStore.setState({
    currentUser: { username: 'viewer', user_id: '1', access_token: '' },
    currentStream: { user_login: 'room', user_name: 'Room', user_id: '2' } as never,
  });
  const fallback = vi.mocked(invoke).getMockImplementation()!;
  vi.mocked(invoke).mockImplementation((command: string, args?: unknown) =>
    command === 'provider_send_message' ? answer() as never : fallback(command, args as never));
  injected.mockClear();
  try {
    await act(async () => root.render(<ChatWidget />));
    await act(async () => host.querySelector<HTMLButtonElement>('#reply-to-youtube')!.click());
    expect(host.textContent).toContain('Replying to');
    const box = host.querySelector<HTMLTextAreaElement>('#chat-compose-input')!;
    const typeInBox = (value: string) => act(async () => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(box, value);
      box.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await typeInBox('over here');
    await act(async () => {
      box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(vi.mocked(invoke).mock.calls.some(([command]) => command === 'provider_send_message')).toBe(true);
    if (whileSending) {
      if (whileSending.text !== undefined) await typeInBox(whileSending.text);
      if (whileSending.copy) await act(async () => host.querySelector<HTMLButtonElement>('#copy-message')!.click());
      const filled = box.value;
      expect(filled.trim()).not.toBe('');
      await act(async () => {
        whileSending.release();
        for (let i = 0; i < 5; i += 1) await new Promise((r) => setTimeout(r, 0));
      });
      expect(box.value).toBe(filled);
    }
    return injected.mock.calls.filter(([, message]) => String(message).startsWith('Your message was not sent'));
  } finally {
    act(() => root.unmount());
    host.remove();
    clearMocks();
    vi.mocked(invoke).mockImplementation(fallback);
    useAppStore.setState({ currentUser: previous.currentUser, currentStream: previous.currentStream });
  }
}

it('a YouTube reply the platform refuses leaves one note in that chat', async () => {
  const notes = await replyOnYouTube(async () => ({ message_id: null, is_sent: false, drop_reason: 'Chat is in members-only mode' }));
  expect(notes).toEqual([['youtube:yt', 'Your message was not sent: Chat is in members-only mode.', undefined, expect.anything()]]);
});

it('a YouTube reply that never reaches the platform leaves one note in that chat', async () => {
  const notes = await replyOnYouTube(async () => { throw 'YouTube chat is not connected'; });
  expect(notes).toEqual([['youtube:yt', 'Your message was not sent: YouTube chat is not connected.', undefined, expect.anything()]]);
});

it('a YouTube reply refused after a new line was typed keeps the reply in its note', async () => {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  const notes = await replyOnYouTube(
    async () => {
      await gate;
      return { message_id: null, is_sent: false, drop_reason: 'Chat is in members-only mode' };
    },
    { text: 'a new line', release: () => release() },
  );
  expect(notes).toEqual([
    ['youtube:yt', 'Your message was not sent: Chat is in members-only mode. It said: over here', undefined, expect.anything()],
  ]);
});

it('a YouTube reply refused after a message was copied into the box keeps the reply in its note', async () => {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  const notes = await replyOnYouTube(
    async () => {
      await gate;
      return { message_id: null, is_sent: false, drop_reason: 'Chat is in members-only mode' };
    },
    { copy: true, release: () => release() },
  );
  expect(notes).toEqual([
    ['youtube:yt', 'Your message was not sent: Chat is in members-only mode. It said: over here', undefined, expect.anything()],
  ]);
});
