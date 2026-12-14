// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { mockWindows, clearMocks } from '@tauri-apps/api/mocks';
import { useAppStore } from '../stores/AppStore';
import ChatWidget from './ChatWidget';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const chat = vi.hoisted(() => ({
  connectChat: vi.fn(), sendMessage: vi.fn(), setPaused: vi.fn(), isConnected: true,
  roomState: { subsOnly: false, modes: null }, userBadges: '',
}));
vi.mock('../hooks/useTwitchChat', () => ({ useTwitchChat: () => chat }));
vi.mock('../stores/chatConnectionStore', async (importOriginal) => {
  const real = await importOriginal<typeof import('../stores/chatConnectionStore')>();
  const snapshot = {
    messages: [{
      id: 'm1', user_id: '7', username: 'bob', display_name: 'Bob', content: 'hi', color: '#9147FF',
      badges: [], timestamp: '1', tags: {},
    }],
    isConnected: true, error: null, roomState: { subsOnly: false, modes: null }, userBadges: null,
    deletedMessageIds: new Set<string>(), clearedUserContexts: new Map(), liveMessageCount: 1,
    pinnedMessage: null, renderToken: 1,
  };
  return { ...real, useChannelChat: () => snapshot };
});
vi.mock('./ChatMessageList', () => ({
  default: ({ onReplyClick }: { onReplyClick: (id: string, ctx: { parentDisplayName: string; parentMsgBody: string }) => void }) => (
    <button id="open-thread" onClick={() => onReplyClick('root-9', { parentDisplayName: 'Alice', parentMsgBody: 'earlier words' })} />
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

async function mount() {
  mockWindows('multichat-default');
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  useAppStore.setState({ currentUser: { username: 'viewer', user_id: '1', access_token: '' } });
  await act(async () => root.render(<ChatWidget channelOverride={{ user_login: 'room', user_id: '2' }} />));
  const box = host.querySelector<HTMLTextAreaElement>('#chat-compose-input')!;
  const type = (value: string) => act(async () => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(box, value);
    box.dispatchEvent(new Event('input', { bubbles: true }));
  });
  const openThread = () => act(async () => host.querySelector<HTMLButtonElement>('#open-thread')!.click());
  const button = (label: string) => Array.from(host.querySelectorAll('button')).find((b) => b.textContent === label);
  const done = () => {
    act(() => root.unmount());
    host.remove();
    clearMocks();
  };
  return { host, box, type, openThread, button, done };
}

it('opening a thread does not turn the box into a reply while it holds other words', async () => {
  const previous = useAppStore.getState().currentUser;
  const ui = await mount();
  try {
    await ui.type('words for something else');
    await ui.openThread();
    expect(ui.host.textContent).toContain('Reply thread');
    expect(ui.host.textContent).not.toContain('Replying to');
    expect(ui.box.value).toBe('words for something else');
  } finally {
    ui.done();
    useAppStore.setState({ currentUser: previous });
  }
});

it('opening a thread over an empty box starts a reply, and the thread keeps its place after Reply', async () => {
  const previous = useAppStore.getState().currentUser;
  const ui = await mount();
  try {
    await ui.type('');
    await ui.openThread();
    expect(ui.host.textContent).toContain('Replying to');
    await act(async () => ui.button('Reply')!.click());
    expect(ui.host.textContent).toContain('Reply thread');
    expect(ui.host.textContent).toContain('Replying to');
  } finally {
    ui.done();
    useAppStore.setState({ currentUser: previous });
  }
});
