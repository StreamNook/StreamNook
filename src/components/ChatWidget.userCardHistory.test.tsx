// @vitest-environment happy-dom
// The in-window profile card (shown when its own window cannot open) reads the
// chatter's messages from Rust's session history.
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
const asked = vi.hoisted(() => [] as unknown[]);
const histories = vi.hoisted(() => [] as { content: string }[][]);
vi.mock('../hooks/useTwitchChat', () => ({ useTwitchChat: () => chat }));
vi.mock('../utils/openProfilePopup', () => ({ openProfilePopup: async () => false }));
vi.mock('./UserProfileCard', () => ({
  default: ({ messageHistory }: { messageHistory: { content: string }[] }) => {
    histories.push(messageHistory);
    return null;
  },
}));
vi.mock('@tauri-apps/api/core', async (importOriginal) => ({
  ...await importOriginal<typeof import('@tauri-apps/api/core')>(),
  invoke: vi.fn((command: string, args?: unknown) => {
    if (command === 'get_chat_restriction') return Promise.resolve(null);
    if (command === 'get_user_message_history') {
      asked.push(args);
      return Promise.resolve([{ id: 'm1', content: 'from rust', timestamp: '1' }]);
    }
    return new Promise(() => {});
  }),
}));
vi.mock('@tauri-apps/api/event', async (importOriginal) => ({
  ...await importOriginal<typeof import('@tauri-apps/api/event')>(),
  listen: vi.fn(async () => () => {}),
}));

it('fills the in-window card from the session history', async () => {
  mockWindows('multichat-default');
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  const previous = useAppStore.getState().currentUser;
  useAppStore.setState({ currentUser: { username: 'viewer', user_id: '1', access_token: '' } });
  try {
    await act(async () => root.render(<ChatWidget channelOverride={{ user_login: 'room', user_id: '2' }} />));
    await act(async () => {
      window.dispatchEvent(new CustomEvent('streamnook-open-user-card', {
        detail: { userId: '42', username: 'chatter', displayName: 'Chatter' },
      }));
    });
    expect(asked).toEqual([{ userId: '42' }]);
    expect(histories.at(-1)?.map((m) => m.content)).toEqual(['from rust']);
  } finally {
    act(() => root.unmount());
    host.remove();
    clearMocks();
    useAppStore.setState({ currentUser: previous });
  }
});
