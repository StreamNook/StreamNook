import { beforeEach, expect, it, vi } from 'vitest';

const invoke = vi.hoisted(() => vi.fn());
const injectSystemMessage = vi.hoisted(() => vi.fn());
vi.mock('@tauri-apps/api/core', () => ({ invoke }));
vi.mock('../stores/chatConnectionStore', () => ({
  sendChannelMessage: vi.fn(),
  injectSystemMessage,
  systemSourceFor: (key: string) => ({ label: key, color: '' }),
  throwIfLineRefused: vi.fn(),
}));
vi.mock('../stores/AppStore', () => ({ useAppStore: { getState: () => ({ currentUser: null }) } }));
vi.mock('../stores/chatSlowModeStore', () => ({ throwIfSlowModeRefused: vi.fn() }));

import { sendToSource, SourceSendRefused, sourceRefusedNote } from './sendToSource';

const youtube = { channel: 'YT', provider: 'youtube' as const };

async function refusal(send: Promise<void>) {
  const err = await send.then(() => null, (e: unknown) => e);
  expect(err).toBeInstanceOf(SourceSendRefused);
  return err as SourceSendRefused;
}

beforeEach(() => {
  invoke.mockReset();
  injectSystemMessage.mockReset();
});

it('a line the platform refuses throws its reason and posts nothing', async () => {
  invoke.mockResolvedValueOnce({ message_id: null, is_sent: false, drop_reason: 'Chat is in members-only mode' });
  const err = await refusal(sendToSource(youtube, 'hi'));
  expect([err.key, err.reason, err.message]).toEqual(['youtube:yt', 'Chat is in members-only mode', 'Chat is in members-only mode']);
  expect(injectSystemMessage).not.toHaveBeenCalled();
});

it('a send that never reaches the platform throws its error as the reason and posts nothing', async () => {
  invoke.mockRejectedValueOnce('YouTube chat is not connected');
  const err = await refusal(sendToSource(youtube, 'hi'));
  expect([err.key, err.reason]).toEqual(['youtube:yt', 'YouTube chat is not connected']);
  invoke.mockRejectedValueOnce(new Error('IPC closed'));
  expect((await refusal(sendToSource(youtube, 'hi'))).reason).toBe('IPC closed');
  expect(injectSystemMessage).not.toHaveBeenCalled();
});

it('the note carries the words only when the caller says they did not come back', () => {
  const err = new SourceSendRefused('youtube:yt', 'Slow down.');
  sourceRefusedNote(err);
  sourceRefusedNote(err, 'hello');
  expect(injectSystemMessage.mock.calls.map(([key, message]) => [key, message])).toEqual([
    ['youtube:yt', 'Your message was not sent: Slow down.'],
    ['youtube:yt', 'Your message was not sent: Slow down. It said: hello'],
  ]);
});
