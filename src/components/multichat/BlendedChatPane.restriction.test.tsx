// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { BlendedChatPane } from './BlendedChatPane';
import { useChatRestrictions, type RestrictionNotice } from '../../hooks/useChatRestriction';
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

it('keeps a draft when all rooms are restricted and sends only to eligible destinations', async () => {
  const alpha = { channel: '  #AlPhA ', channelName: 'Alpha' };
  const beta = { channel: 'beta', channelName: 'Beta' };
  const rooms = [alpha, beta];
  const notices = new Map<string, RestrictionNotice>();
  const send = vi.spyOn(outgoing, 'sendToSource').mockResolvedValue(undefined);
  const rootEl = document.createElement('div');
  document.body.appendChild(rootEl);
  const root = createRoot(rootEl);
  const render = () => act(async () => {
    vi.mocked(useChatRestrictions).mockReturnValue(new Map(notices));
    root.render(<BlendedChatPane channels={rooms} />);
  });
  try {
    await render();
    const input = rootEl.querySelector('input')!;
    const button = rootEl.querySelector<HTMLButtonElement>('button[aria-label="Send"]')!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, 'hello');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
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
    await act(async () => { input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); });
    expect(send).not.toHaveBeenCalled();
    notices.delete('beta');
    await render();
    expect(input.disabled).toBe(false);
    expect(button.disabled).toBe(false);
    expect(button.hasAttribute('data-chat-restricted')).toBe(false);
    expect(input.value).toBe('hello');
    expect(send).not.toHaveBeenCalled();
    await act(async () => { input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); });
    expect(send.mock.calls).toEqual([[beta, 'hello']]);
  } finally {
    act(() => root.unmount());
    rootEl.remove();
    send.mockRestore();
  }
});
