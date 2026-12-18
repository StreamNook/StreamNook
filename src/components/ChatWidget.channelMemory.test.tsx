// @vitest-environment happy-dom
// Watching one channel after another must not keep the earlier channels' emote
// sets alive: a memoized callback that outlives its render holds that whole
// render, and two that rebuild on different renders hold each other in a chain.
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { mockWindows, clearMocks } from '@tauri-apps/api/mocks';
import { useAppStore } from '../stores/AppStore';
import ChatWidget from './ChatWidget';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const sets = vi.hoisted(() => new Map<string, WeakRef<object>>());
const chat = vi.hoisted(() => ({
  connectChat: () => {}, sendMessage: () => {}, setPaused: () => {}, isConnected: true,
  roomState: { subsOnly: false, modes: null }, userBadges: '',
}));
vi.mock('../hooks/useTwitchChat', () => ({ useTwitchChat: () => chat }));
vi.mock('@tauri-apps/api/core', async (importOriginal) => ({
  ...await importOriginal<typeof import('@tauri-apps/api/core')>(),
  invoke: (command: string) => (command === 'get_chat_restriction' ? Promise.resolve(null) : new Promise(() => {})),
}));
vi.mock('@tauri-apps/api/event', async (importOriginal) => ({
  ...await importOriginal<typeof import('@tauri-apps/api/event')>(),
  listen: async () => () => {},
}));
vi.mock('../services/emoteService', async (importOriginal) => ({
  ...await importOriginal<typeof import('../services/emoteService')>(),
  queueChannelEmotesForCaching: () => {},
  fetchAllEmotes: async (channel: string) => {
    const set = {
      twitch: [{ id: `e-${channel}`, name: `Hi${channel}`, url: 'https://emotes.test/a.png', provider: 'twitch' }],
      bttv: [], '7tv': [], ffz: [], kick: [], youtube: [],
    };
    sets.set(channel, new WeakRef(set));
    return set;
  },
}));

it('drops the emote sets of channels left behind, typing in between', async () => {
  mockWindows('multichat-default');
  setFlagsFromString('--expose-gc');
  const gc = runInNewContext('gc') as () => void;
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  const previous = useAppStore.getState().currentUser;
  useAppStore.setState({ currentUser: { username: 'viewer', user_id: '1', access_token: '' } });
  const type = (value: string) =>
    act(async () => {
      const box = host.querySelector<HTMLTextAreaElement>('#chat-compose-input')!;
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(box, value);
      box.dispatchEvent(new Event('input', { bubbles: true }));
    });
  try {
    for (let i = 0; i < 12; i += 1) {
      const room = { user_login: `room${i}`, user_id: '' };
      await act(async () => root.render(<ChatWidget channelOverride={room} />));
      await act(async () => root.render(<ChatWidget channelOverride={{ ...room, user_id: `${100 + i}` }} />));
      await type(`:h${i}`);
      await act(async () => root.render(<ChatWidget channelOverride={{ ...room, user_id: `${100 + i}`, user_name: `Room ${i}` }} />));
      await act(async () => { await new Promise((r) => setTimeout(r, 5)); });
      await type(`hello ${i}`);
      await type(`@v${i}`);
      await type('');
    }
    for (let i = 0; i < 6; i += 1) {
      await new Promise((r) => setTimeout(r, 10));
      gc();
    }
    expect(sets.size).toBe(12);
    const held = [...sets].filter(([, ref]) => ref.deref()).map(([channel]) => channel);
    expect(held).toContain('room11');
    expect(held.length).toBeLessThanOrEqual(3);
  } finally {
    act(() => root.unmount());
    host.remove();
    clearMocks();
    useAppStore.setState({ currentUser: previous });
  }
}, 30_000);
