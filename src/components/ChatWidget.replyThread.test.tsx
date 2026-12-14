// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import type { BackendChatMessage } from '../services/twitchChat';
import { ReplyThreadDrawer, type OpenReplyThread } from './ChatWidget';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
vi.mock('@tauri-apps/api/core', async (importOriginal) => ({
  ...await importOriginal<typeof import('@tauri-apps/api/core')>(),
  invoke: vi.fn(() => new Promise(() => {})),
}));
vi.mock('@tauri-apps/api/event', async (importOriginal) => ({
  ...await importOriginal<typeof import('@tauri-apps/api/event')>(),
  listen: vi.fn(async () => () => {}),
}));

const row = (id: string, content: string, extra: Partial<BackendChatMessage> = {}): BackendChatMessage =>
  ({
    id,
    user_id: '1',
    username: 'alice',
    display_name: 'Alice',
    content,
    color: '#9147FF',
    badges: [],
    timestamp: '0',
    tags: id === 'root-1' ? {} : { 'reply-parent-msg-id': 'root-1', 'reply-thread-parent-msg-id': 'root-1' },
    ...extra,
  }) as BackendChatMessage;

const source = (messages: BackendChatMessage[], renderToken: number) => ({
  messages,
  renderToken,
  deletedMessageIds: new Set<string>(),
  clearedUserContexts: new Map(),
});

const thread: OpenReplyThread = {
  rootId: 'root-1',
  parentId: 'root-1',
  channelKey: 'room',
  emoteTarget: { provider: 'twitch', channel: 'room' },
};

let root: Root | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = '';
});

const mount = async (messages: BackendChatMessage[], renderToken: number, onReply = vi.fn()) => {
  const host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  const render = (msgs: BackendChatMessage[], token: number) =>
    act(async () =>
      root!.render(
        <ReplyThreadDrawer
          thread={thread}
          channelKey="room"
          override={source(msgs, token)}
          scopeOf={() => 'room'}
          emotes={null}
          onReply={onReply}
          onClose={() => {}}
          onJump={() => {}}
        />,
      ),
    );
  await render(messages, renderToken);
  return { host, render };
};

it('shows a reply that arrives while the thread is open', async () => {
  const first = [row('root-1', 'question'), row('r1', 'one')];
  const { host, render } = await mount(first, 1);
  expect(host.textContent).toContain('2 messages');
  await render([...first, row('r2', 'two arrived')], 2);
  expect(host.textContent).toContain('3 messages');
  expect(host.textContent).toContain('two arrived');
});

it('draws emotes in the thread as images', async () => {
  const kappa = row('r1', 'hi Kappa', {
    segments: [
      { type: 'text', content: 'hi ' },
      { type: 'emote', content: 'Kappa', emote_id: '25', emote_url: 'https://emotes.test/kappa.png' },
    ],
  });
  const { host } = await mount([row('root-1', 'question'), kappa], 1);
  const img = host.querySelector<HTMLImageElement>('img[alt="Kappa"]');
  expect(img?.getAttribute('src')).toBe('https://emotes.test/kappa.png');
});

it('replies to the root of the thread', async () => {
  const onReply = vi.fn();
  const { host } = await mount([row('root-1', 'question'), row('r1', 'one'), row('r2', 'two')], 1, onReply);
  const reply = Array.from(host.querySelectorAll('button')).find((b) => b.textContent === 'Reply')!;
  await act(async () => reply.click());
  expect(onReply).toHaveBeenCalledWith(expect.objectContaining({ id: 'root-1' }));
});
