// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { BlendedChatPane } from './BlendedChatPane';
import { useChatRestrictions, type RestrictionNotice } from '../../hooks/useChatRestriction';
import { useAppStore } from '../../stores/AppStore';
import { recordTwitchSlowMode, TwitchSlowModeError, useChatSlowModeStore } from '../../stores/chatSlowModeStore';
import * as outgoing from '../../utils/sendToSource';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
vi.mock('../../hooks/useChatRestriction', () => ({ useChatRestrictions: vi.fn() }));
vi.mock('../ChatMessageList', () => ({ default: () => null }));
vi.mock('../chat/ChatOverlayStack', () => ({ ChatOverlayStack: () => null }));
vi.mock('../chat/chatTopStack', () => ({ useChatTopStack: () => ({ control: {} }) }));
vi.mock('./useBlendedHypeTrains', () => ({ useBlendedHypeTrains: () => new Map() }));
vi.mock('../../services/twitchBadges', () => ({ initializeBadgeCache: vi.fn() }));
vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(async (command: string) => command === 'sn_registry_snapshot'
    ? { membersLoaded: true, cosmeticsLoaded: true, atmospheresLoaded: true }
    : null),
  Channel: class {},
  convertFileSrc: (s: string) => s,
}));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => {}), emit: vi.fn() }));

function typeText(input: HTMLInputElement, text: string) {
  return act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, text);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

function pressEnter(input: HTMLInputElement) {
  return act(async () => { input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); });
}

it('keeps a draft when all rooms are restricted and sends only to eligible destinations', async () => {
  const alpha = { channel: '  #AlPhA ', channelName: 'Alpha' };
  const beta = { channel: 'beta', channelName: 'Beta' };
  const rooms = [alpha, beta];
  const notices = new Map<string, RestrictionNotice>();
  const send = vi.spyOn(outgoing, 'sendToSource').mockResolvedValue(undefined);
  const rootEl = document.createElement('div');
  document.body.appendChild(rootEl);
  const root = createRoot(rootEl);
  const previousAuth = useAppStore.getState().isAuthenticated;
  useAppStore.setState({ isAuthenticated: true });
  const render = () => act(async () => {
    vi.mocked(useChatRestrictions).mockReturnValue(new Map(notices));
    root.render(<BlendedChatPane channels={rooms} />);
  });
  try {
    await render();
    const input = rootEl.querySelector('input')!;
    const button = rootEl.querySelector<HTMLButtonElement>('button[aria-label="Send"]')!;
    await typeText(input, 'hello');
    notices.set('alpha', { message: 'Timed out for 12s', reason: 'No spoilers' });
    notices.set('beta', { message: 'Timed out for 9s', timedOutBy: 'BetaMod' });
    await render();
    expect(input.disabled).toBe(true);
    expect(button.disabled).toBe(true);
    expect(button.hasAttribute('data-chat-restricted')).toBe(true);
    expect(input.value).toBe('hello');
    const notice = document.getElementById(input.getAttribute('aria-describedby')!)!;
    expect(button.getAttribute('aria-describedby')).toBe(notice.id);
    expect(Array.from(notice.querySelectorAll('p'), (room) => room.textContent)).toEqual([
      expect.stringMatching(/^Alpha · Timed out for 12s\s*Reason: No spoilers$/),
      expect.stringMatching(/^Beta · Timed out for 9s\s*Timed out by BetaMod$/),
    ]);
    await pressEnter(input);
    expect(send).not.toHaveBeenCalled();
    notices.delete('beta');
    await render();
    expect(input.disabled).toBe(false);
    expect(button.disabled).toBe(false);
    expect(button.hasAttribute('data-chat-restricted')).toBe(false);
    expect(input.value).toBe('hello');
    expect(send).not.toHaveBeenCalled();
    await pressEnter(input);
    expect(send.mock.calls).toEqual([[beta, 'hello']]);
  } finally {
    act(() => root.unmount());
    rootEl.remove();
    useAppStore.setState({ isAuthenticated: previousAuth });
    send.mockRestore();
  }
});

it('keeps a slow-mode draft editable and retries only the room that refused it', async () => {
  vi.useFakeTimers();
  const alpha = { channel: 'alpha', channelName: 'Alpha' };
  const beta = { channel: 'beta', channelName: 'Beta' };
  const channels = [alpha, beta];
  const send = vi.spyOn(outgoing, 'sendToSource').mockResolvedValue(undefined);
  const rootEl = document.createElement('div');
  document.body.appendChild(rootEl);
  const root = createRoot(rootEl);
  const render = () => act(async () => root.render(<BlendedChatPane channels={channels} />));
  vi.mocked(useChatRestrictions).mockReturnValue(new Map());
  const previousUser = useAppStore.getState().currentUser;
  const previousAuth = useAppStore.getState().isAuthenticated;
  useAppStore.setState({ isAuthenticated: true, currentUser: { username: 'viewer', user_id: '1', access_token: '' } });
  recordTwitchSlowMode('#ALPHA', '1', 3000);
  try {
    await render();
    const input = rootEl.querySelector('input')!;
    const button = rootEl.querySelector<HTMLButtonElement>('button[aria-label="Send"]')!;
    await typeText(input, '/mods');
    expect(button.disabled).toBe(false);
    await typeText(input, '/me waves');
    expect(button.disabled).toBe(true);
    await typeText(input, 'draft');
    expect(input.disabled).toBe(false);
    expect(button.disabled).toBe(true);
    await pressEnter(input);
    expect(input.value).toBe('draft');
    await typeText(input, ' revised draft ');
    await act(async () => { await vi.advanceTimersByTimeAsync(2999); });
    expect(button.disabled).toBe(true);
    await act(async () => { await vi.advanceTimersByTimeAsync(1); });
    expect(button.disabled).toBe(false);
    expect(send).not.toHaveBeenCalled();

    send.mockResolvedValueOnce(undefined).mockImplementationOnce(async () => {
      recordTwitchSlowMode('beta', '1', 3000);
      throw new TwitchSlowModeError();
    });
    await act(async () => button.click());
    expect(send.mock.calls).toEqual([[alpha, 'revised draft'], [beta, 'revised draft']]);
    expect(input.value).toBe(' revised draft ');
    expect(rootEl.textContent).toContain('Retry in Beta');
    await pressEnter(input);
    expect(send).toHaveBeenCalledTimes(2);
    await act(async () => { await vi.advanceTimersByTimeAsync(3000); });
    expect(send).toHaveBeenCalledTimes(2);
    let refuse!: (error: Error) => void;
    send.mockReturnValueOnce(new Promise((_, reject) => { refuse = reject; }));
    await pressEnter(input);
    expect(send.mock.calls.slice(2)).toEqual([[beta, 'revised draft']]);
    expect(input.value).toBe(' revised draft ');
    expect(button.disabled).toBe(true);
    await pressEnter(input);
    expect(send).toHaveBeenCalledTimes(3);
    await typeText(input, 'revised again');
    expect(button.disabled).toBe(true);
    await pressEnter(input);
    expect(send).toHaveBeenCalledTimes(3);
    await act(async () => refuse(new Error('Chat is not connected')));
    expect(input.value).toBe('revised again');
    await pressEnter(input);
    expect(send.mock.calls.slice(3)).toEqual([[beta, 'revised again']]);
    expect(input.value).toBe('');

    // A response arriving after the user starts another line cannot replace it.
    send.mockReturnValueOnce(new Promise((_, reject) => { refuse = reject; }));
    await typeText(input, 'first line');
    await pressEnter(input);
    await typeText(input, 'new line');
    await act(async () => refuse(new TwitchSlowModeError()));
    expect(input.value).toBe('new line');
    expect(rootEl.textContent).not.toContain('Retry in');
  } finally {
    act(() => root.unmount());
    rootEl.remove();
    useAppStore.setState({ currentUser: previousUser, isAuthenticated: previousAuth });
    useChatSlowModeStore.setState({ deadlines: new Map() });
    send.mockRestore();
    vi.useRealTimers();
  }
});

it('disables Twitch sending and prompts login when signed out (SN-181)', async () => {
  const alpha = { channel: 'alpha', channelName: 'Alpha' };
  const send = vi.spyOn(outgoing, 'sendToSource').mockResolvedValue(undefined);
  const rootEl = document.createElement('div');
  document.body.appendChild(rootEl);
  const root = createRoot(rootEl);
  vi.mocked(useChatRestrictions).mockReturnValue(new Map());
  const previousUser = useAppStore.getState().currentUser;
  const previousAuth = useAppStore.getState().isAuthenticated;
  useAppStore.setState({ isAuthenticated: false, currentUser: null });
  try {
    await act(async () => root.render(<BlendedChatPane channels={[alpha]} />));
    const input = rootEl.querySelector('input')!;
    const button = rootEl.querySelector<HTMLButtonElement>('button[aria-label="Send"]')!;
    expect(input.placeholder).toContain('Log in to send');
    await typeText(input, 'hello');
    expect(button.disabled).toBe(true);
    await pressEnter(input);
    expect(send).not.toHaveBeenCalled();
  } finally {
    act(() => root.unmount());
    rootEl.remove();
    useAppStore.setState({ currentUser: previousUser, isAuthenticated: previousAuth });
    send.mockRestore();
  }
});
