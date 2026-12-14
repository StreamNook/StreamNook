// @vitest-environment happy-dom
import { act } from 'react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { mockWindows, clearMocks } from '@tauri-apps/api/mocks';
import { useAppStore } from '../stores/AppStore';
import type { RoomModeView } from '../stores/chatConnectionStore';
import { recordTwitchSlowMode, TwitchSlowModeError } from '../stores/chatSlowModeStore';
import ChatWidget from './ChatWidget';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const chat = vi.hoisted(() => ({
  connectChat: vi.fn(), sendMessage: vi.fn(), setPaused: vi.fn(), isConnected: true,
  roomState: { subsOnly: false, modes: null as RoomModeView | null }, userBadges: '',
}));
const restriction = vi.hoisted(() => ({ current: null as { expires_at_ms: number | null; reason?: string; timed_out_by?: string } | null }));
vi.mock('../hooks/useTwitchChat', () => ({ useTwitchChat: () => chat }));
vi.mock('@tauri-apps/api/core', async (importOriginal) => ({
  ...await importOriginal<typeof import('@tauri-apps/api/core')>(),
  invoke: vi.fn((command: string) => command === 'get_chat_restriction'
    ? Promise.resolve(restriction.current)
    : new Promise(() => {})),
}));
vi.mock('@tauri-apps/api/event', async (importOriginal) => ({
  ...await importOriginal<typeof import('@tauri-apps/api/event')>(),
  listen: vi.fn(async () => () => {}),
}));

it('keeps a draft visible and explains subscriber-only chat when a timeout expires', async () => {
  vi.useFakeTimers();
  mockWindows('multichat-default');
  const host = document.createElement('div');
  document.body.append(host);
  const style = document.createElement('style');
  style.textContent = readFileSync(resolve(__dirname, '../styles/globals.css'), 'utf8');
  document.head.append(style);
  const root = createRoot(host);
  const previous = useAppStore.getState().currentUser;
  useAppStore.setState({ currentUser: { username: 'viewer', user_id: '1', access_token: '' } });
  const room = { user_login: 'room', user_id: '2' };
  const render = () => act(async () => root.render(<ChatWidget channelOverride={room} />));
  const description = (box: HTMLTextAreaElement) => document.getElementById(box.getAttribute('aria-describedby') ?? '')?.textContent;
  try {
    await render();
    const box = host.querySelector<HTMLTextAreaElement>('#chat-compose-input')!;
    const send = host.querySelector<HTMLButtonElement>('button[aria-label="Send message"]')!;
    const outline = () => send.querySelector<SVGPathElement>('svg path[stroke="currentColor"]')!;
    const plane = outline().getAttribute('d');
    const normalInk = getComputedStyle(outline()).color;
    const normalFill = getComputedStyle(outline()).fill;
    const normalSurface = getComputedStyle(send).backgroundColor;
    const normalBackgroundImage = getComputedStyle(send).backgroundImage;
    expect(normalSurface).toBeTruthy();
    expect(plane).toBeTruthy();
    expect(box.disabled).toBe(false);
    expect(send.disabled).toBe(true);
    expect(send.hasAttribute('data-chat-restricted')).toBe(false);
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(box, 'my draft');
      box.dispatchEvent(new Event('input', { bubbles: true }));
    });
    chat.roomState.subsOnly = true;
    restriction.current = { expires_at_ms: Date.now() + 1_000, reason: '<b>No spoilers</b>', timed_out_by: 'RoomMod' };
    await render();
    await act(async () => document.dispatchEvent(new Event('visibilitychange')));
    expect(description(box)).toMatch(/Timed out/);
    const notice = document.getElementById(box.getAttribute('aria-describedby')!)!;
    expect(notice.textContent).toContain('Reason: <b>No spoilers</b>');
    expect(notice.textContent).toContain('Timed out by RoomMod');
    expect(notice.querySelector('b')).toBeNull();
    expect(Array.from(notice.querySelectorAll('bdi'), (detail) => detail.textContent)).toEqual([
      '<b>No spoilers</b>', 'RoomMod',
    ]);
    expect(box.disabled).toBe(true);
    expect(send.disabled).toBe(true);
    expect(send.hasAttribute('data-chat-restricted')).toBe(true);
    expect(send.getAttribute('aria-describedby')).toBe(box.getAttribute('aria-describedby'));
    expect(outline().getAttribute('d')).toBe(plane);
    expect(outline().getAttribute('fill')).toBe('none');
    expect(getComputedStyle(outline()).color).not.toBe(normalInk);
    expect(getComputedStyle(outline()).fill).toBe(normalFill);
    expect(getComputedStyle(send).backgroundColor).toBe(normalSurface);
    expect(getComputedStyle(send).backgroundImage).toBe(normalBackgroundImage);
    await act(async () => { await vi.advanceTimersByTimeAsync(1_000); });
    expect(description(box)).toBe('Only subscribers can chat.');
    expect(getComputedStyle(outline()).color).toBe(normalInk);
    expect(host.textContent).not.toMatch(/No spoilers|RoomMod/);
    expect(box.disabled).toBe(true);
    expect(send.disabled).toBe(true);
    expect(send.hasAttribute('data-chat-restricted')).toBe(false);
    expect(box.value).toBe('my draft');
    chat.roomState.modes = {
      modes: [], chip: null, exempt: false, prompt: null, prompt_short: null, standing: null,
      slow_seconds: 0, blocked: 'subs_only', reason: 'Only subscribers can chat in this room.',
    };
    await render();
    expect(description(box)).toBe('Only subscribers can chat in this room.');
    expect(box.disabled).toBe(true);
    chat.roomState.modes = null;
    chat.userBadges = 'subscriber/1';
    await render();
    expect(box.disabled).toBe(false);
    expect(description(box)).toBeUndefined();
    expect(box.value).toBe('my draft');
    restriction.current = { expires_at_ms: null };
    await act(async () => document.dispatchEvent(new Event('visibilitychange')));
    expect(description(box)).toContain('banned');
    expect(send.disabled).toBe(true);
    expect(send.hasAttribute('data-chat-restricted')).toBe(true);
    restriction.current = null;
    await act(async () => document.dispatchEvent(new Event('visibilitychange')));
    expect(send.disabled).toBe(false);
    expect(send.hasAttribute('data-chat-restricted')).toBe(false);
    expect(chat.sendMessage).not.toHaveBeenCalled();
  } finally {
    act(() => root.unmount());
    chat.roomState.subsOnly = false;
    chat.roomState.modes = null;
    chat.userBadges = '';
    restriction.current = null;
    host.remove();
    style.remove();
    useAppStore.setState({ currentUser: previous });
    clearMocks();
    vi.useRealTimers();
  }
});

it('keeps an editable guess during slow mode and sends it only on the next manual submission', async () => {
  vi.useFakeTimers();
  mockWindows('multichat-default');
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  const previous = useAppStore.getState().currentUser;
  const room = { user_login: 'slowroom', user_id: '42' };
  useAppStore.setState({ currentUser: { username: 'viewer', user_id: '1', access_token: '' } });
  chat.roomState.modes = {
    modes: [], chip: null, exempt: false, prompt: null, prompt_short: null, standing: null,
    slow_seconds: 3, blocked: null, reason: null,
  };
  chat.sendMessage.mockReset().mockImplementationOnce(async () => {
    // Another client posted first. Twitch's answer is the first indication
    // that this account already owes a wait.
    recordTwitchSlowMode(room.user_login, '1', 3000);
    throw new TwitchSlowModeError();
  }).mockResolvedValue(true);
  try {
    await act(async () => root.render(<ChatWidget channelOverride={room} />));
    const box = host.querySelector<HTMLTextAreaElement>('#chat-compose-input')!;
    const send = host.querySelector<HTMLButtonElement>('button[aria-label="Send message"]')!;
    const type = (value: string) => act(async () => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(box, value);
      box.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const enter = () => act(async () => {
      box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });
    await type('first guess');
    await enter();
    expect(chat.sendMessage).toHaveBeenCalledOnce();
    expect(box.value).toBe('first guess');
    expect(box.disabled).toBe(false);
    expect(send.disabled).toBe(true);
    expect(send.textContent).toBe('3');
    await type('second guess');
    await enter();
    await act(async () => send.click());
    await act(async () => { await vi.advanceTimersByTimeAsync(2999); });
    expect(send.disabled).toBe(true);
    expect(send.textContent).toBe('1');
    await act(async () => { await vi.advanceTimersByTimeAsync(1); });
    expect(send.disabled).toBe(false);
    expect(box.value).toBe('second guess');
    expect(chat.sendMessage).toHaveBeenCalledOnce();
    await enter();
    expect(chat.sendMessage).toHaveBeenCalledTimes(2);
    expect(chat.sendMessage.mock.lastCall?.[0]).toBe('second guess');
    expect(box.value).toBe('');
  } finally {
    act(() => root.unmount());
    host.remove();
    chat.roomState.modes = null;
    chat.sendMessage.mockReset();
    recordTwitchSlowMode(room.user_login, '1', 0);
    useAppStore.setState({ currentUser: previous });
    clearMocks();
    vi.useRealTimers();
  }
});
