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
const panelRenders = vi.hoisted(() => ({ count: 0 }));
vi.mock('../hooks/useTwitchChat', () => ({ useTwitchChat: () => chat }));
vi.mock('./chat/pickerKeepWarm', () => ({
  usePickerKeepWarm: () => {
    panelRenders.count += 1;
  },
}));
vi.mock('@tauri-apps/api/core', async (importOriginal) => ({
  ...await importOriginal<typeof import('@tauri-apps/api/core')>(),
  invoke: vi.fn((command: string) => command === 'get_chat_restriction' ? Promise.resolve(null) : new Promise(() => {})),
}));
vi.mock('@tauri-apps/api/event', async (importOriginal) => ({
  ...await importOriginal<typeof import('@tauri-apps/api/event')>(),
  listen: vi.fn(async () => () => {}),
}));

it('a keystroke in the box does not render the closed, warm emote picker', async () => {
  mockWindows('multichat-default');
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  const previous = useAppStore.getState().currentUser;
  useAppStore.setState({ currentUser: { username: 'viewer', user_id: '1', access_token: '' } });
  try {
    await act(async () => root.render(<ChatWidget channelOverride={{ user_login: 'room', user_id: '2' }} />));
    const box = host.querySelector<HTMLTextAreaElement>('#chat-compose-input')!;
    const type = (value: string) => act(async () => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(box, value);
      box.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await type('h');
    const before = panelRenders.count;
    expect(before).toBeGreaterThan(0);
    await type('he');
    await type('hel');
    await type('hell');
    expect(panelRenders.count).toBe(before);
  } finally {
    act(() => root.unmount());
    host.remove();
    clearMocks();
    useAppStore.setState({ currentUser: previous });
  }
});
