// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { MobileChatInput, type ChatGating } from './MobileChatInput';
import { useAppStore } from '../../stores/AppStore';
import * as chat from '../../stores/chatConnectionStore';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(async (cmd: string) => {
    if (cmd === 'match_emote_tokens') return { rows: [], counts: {} };
    if (cmd === 'get_home_snapshot') return {
      followed_live_at: null, offline_at: null, recommended_at: null, hype_at: null,
      streaks_at: null, drops_at: null, continue_watching_at: null, unified_discover_at: null,
    };
    return null;
  }),
  convertFileSrc: (p: string) => p,
  Channel: class {},
}));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => {}), emit: vi.fn() }));

it('holds the draft during a timeout, isolates the other room and sends only after the viewer presses Send again', async () => {
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  const originalUser = useAppStore.getState().currentUser;
  useAppStore.setState({ currentUser: { username: 'viewer', user_id: 'u1', access_token: '' } });
  const send = vi.spyOn(chat, 'sendChannelMessage').mockResolvedValue({ message_id: 'sent', is_sent: true, drop_reason: null });
  const renderRoom = (channel: string, restriction: ChatGating['restriction']) => act(async () => {
    root.render(<MobileChatInput channel={channel} provider="twitch" channelId={null} channelLabel={channel}
      gating={{ blocked: null, reason: null, labels: [], restriction }} emotes={null} isModerator={false}
      modToolsOn={false} onToggleModTools={() => {}} onAddChat={() => {}} onReload={() => {}} />);
  });
  const field = () => host.querySelector('textarea')!;
  try {
    await renderRoom('alpha', null);
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(field(), 'my draft');
      field().dispatchEvent(new Event('input', { bubbles: true }));
    });
    const plane = host.querySelector('button[aria-label="Send"] svg[stroke="currentColor"] path')!.getAttribute('d');
    expect(plane).toBeTruthy();

    await renderRoom('alpha', { message: 'Timed out for 12s', timedOutBy: 'AlphaMod' });
    expect(field().disabled).toBe(true);
    expect(field().value).toBe('Timed out for 12s');
    const lockedSend = host.querySelector<HTMLButtonElement>('button[aria-label="Send"]')!;
    expect(lockedSend.disabled).toBe(true);
    expect(lockedSend.hasAttribute('data-chat-restricted')).toBe(true);
    expect(lockedSend.getAttribute('aria-description')).toBe('Timed out for 12s. Timed out by AlphaMod');
    const details = document.getElementById(field().getAttribute('aria-describedby')!)!;
    expect(details.textContent).toBe('Timed out by AlphaMod');
    expect(lockedSend.querySelector('svg[stroke="currentColor"] path')?.getAttribute('d')).toBe(plane);
    expect(host.querySelector<HTMLButtonElement>('button[aria-label="Chat options"]')?.disabled).toBe(false);
    await act(async () => { field().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); });

    await renderRoom('beta', null);
    expect(field().disabled).toBe(false);
    expect(field().value).toBe('');
    expect(field().hasAttribute('aria-describedby')).toBe(false);
    expect(host.textContent).not.toContain('AlphaMod');
    await renderRoom('alpha', null);
    expect(field().value).toBe('my draft');
    expect(host.querySelector('button[data-chat-restricted]')).toBeNull();
    expect(send).not.toHaveBeenCalled();
    await act(async () => { host.querySelector<HTMLButtonElement>('button[aria-label="Send"]')!.click(); });
    expect(send).toHaveBeenCalledOnce();
    expect(send.mock.calls[0].slice(0, 2)).toEqual(['alpha', 'my draft']);
  } finally {
    act(() => root.unmount());
    host.remove();
    useAppStore.setState({ currentUser: originalUser });
    send.mockRestore();
  }
});
