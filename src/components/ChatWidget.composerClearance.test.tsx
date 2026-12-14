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
const scrolledHeight = 260;
const scrollHeight = vi.spyOn(HTMLTextAreaElement.prototype, 'scrollHeight', 'get');

afterEach(() => {
  scrollHeight.mockReset();
});

async function mount() {
  scrollHeight.mockImplementation(function (this: HTMLTextAreaElement) {
    if (this.value.length >= 400) return scrolledHeight;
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
    expect(ui.host.querySelector('[data-composer-length-footer]')).toBeNull();
  } finally {
    ui.done();
    useAppStore.setState({ currentUser: previous });
  }
});

it('a 416+ char scrolled message renders the length label in a non-overlay footer outside the scrolling textarea', async () => {
  const previous = useAppStore.getState().currentUser;
  const ui = await mount();
  try {
    const long = Array.from({ length: 8 }, (_, i) => `${i + 1}: ${'x'.repeat(50)}`).join('\n');
    expect(long.length).toBeGreaterThanOrEqual(416);
    await ui.type(long);

    expect(ui.box.style.height).toBe('120px');
    expect(ui.box.style.overflow).toBe('auto');
    expect(ui.box.style.paddingBottom).toBe('4px');

    const footer = ui.host.querySelector<HTMLElement>('[data-composer-length-footer]');
    expect(footer).not.toBeNull();
    expect(footer!.textContent).toBe(`${long.length}/500`);
    expect(footer!.className).not.toContain('absolute');
    const textareaWrapper = ui.box.parentElement!;
    expect(textareaWrapper.contains(footer!)).toBe(false);
    const shell = textareaWrapper.parentElement!;
    expect(shell.className).toContain('glass-input');
    expect(shell.className).toContain('flex-col');
    expect(footer!.parentElement).toBe(shell);
  } finally {
    ui.done();
    useAppStore.setState({ currentUser: previous });
  }
});
