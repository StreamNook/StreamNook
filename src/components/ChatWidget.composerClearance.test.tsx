// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import { mockWindows, clearMocks } from '@tauri-apps/api/mocks';
import { useAppStore } from '../stores/AppStore';
import ChatWidget from './ChatWidget';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const chat = vi.hoisted(() => ({
  connectChat: vi.fn(), sendMessage: vi.fn(), setPaused: vi.fn(), isConnected: true,
  roomState: { subsOnly: false, modes: null }, userBadges: '',
}));
vi.mock('../hooks/useTwitchChat', () => ({ useTwitchChat: () => chat }));
vi.mock('@tauri-apps/api/core', async (importOriginal) => ({
  ...await importOriginal<typeof import('@tauri-apps/api/core')>(),
  invoke: vi.fn((command: string) => command === 'get_chat_restriction' ? Promise.resolve(null) : new Promise(() => {})),
}));
vi.mock('@tauri-apps/api/event', async (importOriginal) => ({
  ...await importOriginal<typeof import('@tauri-apps/api/event')>(),
  listen: vi.fn(async () => () => {}),
}));

const twoLineHeight = 80;
const scrollHeight = vi.spyOn(HTMLTextAreaElement.prototype, 'scrollHeight', 'get');

afterEach(() => {
  scrollHeight.mockReset();
});

async function mount() {
  scrollHeight.mockImplementation(function (this: HTMLTextAreaElement) {
    return this.value.includes('\n') ? twoLineHeight : 36;
  });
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
  const done = () => {
    act(() => root.unmount());
    host.remove();
    clearMocks();
  };
  return { host, box, type, done };
}

it('two short lines keep the box padding small and show no length label', async () => {
  const previous = useAppStore.getState().currentUser;
  const ui = await mount();
  try {
    await ui.type('first line\nsecond line');
    expect(ui.box.style.paddingBottom).toBe('8px');
    expect(ui.host.textContent).not.toMatch(/\d+\/500/);
  } finally {
    ui.done();
    useAppStore.setState({ currentUser: previous });
  }
});

it('a long message on two lines makes room under the text for the length label', async () => {
  const previous = useAppStore.getState().currentUser;
  const ui = await mount();
  try {
    const long = `${'a'.repeat(210)}\n${'b'.repeat(210)}`;
    await ui.type(long);
    expect(ui.box.style.paddingBottom).toBe('20px');
    expect(ui.host.textContent).toContain(`${long.length}/500`);
  } finally {
    ui.done();
    useAppStore.setState({ currentUser: previous });
  }
});
