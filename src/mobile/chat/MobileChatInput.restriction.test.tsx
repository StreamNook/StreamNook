// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { MobileChatInput, type ChatGating } from './MobileChatInput';
import { useAppStore } from '../../stores/AppStore';
import * as chat from '../../stores/chatConnectionStore';
import { recordTwitchSlowMode } from '../../stores/chatSlowModeStore';
import { sentOutcome } from '../../test/fixtures/sendOutcome';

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

let host: HTMLDivElement;
let root: Root;
let originalUser: ReturnType<typeof useAppStore.getState>['currentUser'];

beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  originalUser = useAppStore.getState().currentUser;
  useAppStore.setState({ currentUser: { username: 'viewer', user_id: 'u1', access_token: '' } });
});

afterEach(() => {
  act(() => root.unmount());
  recordTwitchSlowMode('guessroom', 'u1', 0);
  host.remove();
  useAppStore.setState({ currentUser: originalUser });
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const field = () => host.querySelector('textarea')!;
const sendButton = () => host.querySelector<HTMLButtonElement>('button[aria-label^="Send"]')!;
const pressSend = () => act(async () => { sendButton().click(); });
const pressEnter = () => act(async () => {
  field().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
});
const type = (text: string) => act(async () => {
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(field(), text);
  field().dispatchEvent(new Event('input', { bubbles: true }));
});
const renderRoom = (channel: string, restriction: ChatGating['restriction'] = null) => act(async () => {
  root.render(<MobileChatInput channel={channel} provider="twitch" channelId={null} channelLabel={channel}
    gating={{ blocked: null, reason: null, labels: [], restriction }} emotes={null} isModerator={false}
    modToolsOn={false} onToggleModTools={() => {}} onAddChat={() => {}} onReload={() => {}} />);
});
const accepted = sentOutcome('sent');

it('holds the draft during a timeout, isolates the other room and sends only after the viewer presses Send again', async () => {
  const send = vi.spyOn(chat, 'sendChannelMessage').mockResolvedValue(accepted);
  await renderRoom('alpha');
  await type('my draft');
  const plane = host.querySelector('button[aria-label="Send"] svg[stroke="currentColor"] path')!.getAttribute('d');
  expect(plane).toBeTruthy();

  await renderRoom('alpha', { message: 'Timed out for 12s', timedOutBy: 'AlphaMod' });
  expect(field().disabled).toBe(true);
  expect(field().value).toBe('my draft');
  expect(host.querySelector('button[aria-label="Send"]')).toBeNull();
  const details = document.getElementById(field().getAttribute('aria-describedby')!)!;
  expect(details.textContent).toContain('Timed out for 12s');
  expect(details.textContent).toContain('Timed out by AlphaMod');
  expect(host.querySelector<HTMLButtonElement>('button[aria-label="Chat options"]')?.disabled).toBe(false);
  await pressEnter();

  await renderRoom('beta', null);
  expect(field().disabled).toBe(false);
  expect(field().value).toBe('');
  expect(field().hasAttribute('aria-describedby')).toBe(false);
  expect(host.textContent).not.toContain('AlphaMod');
  await renderRoom('alpha', null);
  expect(field().value).toBe('my draft');
  expect(host.querySelector<HTMLButtonElement>('button[aria-label="Send"] svg[stroke="currentColor"] path')?.getAttribute('d')).toBe(plane);
  expect(send).not.toHaveBeenCalled();
  await pressSend();
  expect(send).toHaveBeenCalledOnce();
  expect(send.mock.calls[0].slice(0, 2)).toEqual(['alpha', 'my draft']);
});

it.each([
  { response: 'accepts', isSent: true, nextGuess: '!guess red' },
  { response: 'accepts a guess since retyped', isSent: true, nextGuess: '!guess blue' },
  { response: 'refuses in slow mode', isSent: false, nextGuess: null },
  { response: 'refuses an edited guess in slow mode', isSent: false, nextGuess: '!guess red' },
])('keeps the editable room draft when Twitch $response after switching tabs', async ({ isSent, nextGuess }) => {
  vi.useFakeTimers();
  const room = 'guessroom';
  const guess = '!guess blue';
  let finish!: (result: chat.SendChannelOutcome) => void;
  const send = vi.spyOn(chat, 'sendChannelMessage').mockResolvedValue(accepted)
    .mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));

  await renderRoom(room);
  await type(guess);
  await pressEnter();
  expect(send).toHaveBeenCalledOnce();
  if (nextGuess !== null) {
    await type('');
    await type(nextGuess);
  }
  await renderRoom('otherroom');
  expect(field().value).toBe('');
  await type('other draft');
  await act(async () => {
    // The shared store observes the native response for the submitted room.
    recordTwitchSlowMode(room, 'u1', 2000);
    finish({ is_sent: isSent, message_id: isSent ? 'sent' : null, drop_reason: isSent ? null : 'Slow mode', slow_mode_wait_ms: 2000 });
  });
  expect(field().value).toBe('other draft');
  expect(sendButton().disabled).toBe(false);

  await renderRoom(room);
  expect(field().disabled).toBe(false);
  expect(field().value).toBe(nextGuess ?? guess);
  expect(host.querySelector('[role="alert"]')).toBeNull();
  expect(sendButton().getAttribute('aria-label')).toBe('Send again in 2 seconds');
  expect(sendButton().disabled).toBe(true);
  await type('!guess green');
  await pressEnter();
  await pressSend();
  expect(send).toHaveBeenCalledOnce();
  expect(field().value).toBe('!guess green');

  await act(async () => { await vi.advanceTimersByTimeAsync(2000); });
  expect(sendButton().disabled).toBe(false);
  expect(field().value).toBe('!guess green');
  expect(send).toHaveBeenCalledOnce();
  await pressSend();
  expect(send.mock.calls.map(([channel, text]) => [channel, text])).toEqual([[room, guess], [room, '!guess green']]);
  expect(field().value).toBe('');
  await renderRoom('otherroom');
  expect(field().value).toBe('other draft');
});
