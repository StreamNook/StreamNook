// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import type { OwnSendState } from '../../services/twitchChat';

const store = vi.hoisted(() => ({ putOwnLineInBox: vi.fn(() => true), resendOwnLine: vi.fn(async () => {}) }));
vi.mock('../../stores/chatConnectionStore', () => store);
import OwnSendRow from './OwnSendRow';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

async function draw(own: OwnSendState) {
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  await act(async () => root.render(<OwnSendRow rowId="local-1" own={own} />));
  const button = (name: string) => Array.from(host.querySelectorAll('button')).find((b) => b.textContent === name);
  return { host, button, done: () => { act(() => root.unmount()); host.remove(); } };
}

const base = { channel: 'room', text: 'hello', replyTo: null };

it('Sending is a quiet word with no actions', async () => {
  const row = await draw({ ...base, state: 'sending' });
  expect(row.host.textContent).toBe('Sending…');
  expect(row.host.querySelectorAll('button')).toHaveLength(0);
  row.done();
});

it('Held for moderator review is a quiet line with no actions', async () => {
  const row = await draw({ ...base, state: 'held' });
  expect(row.host.textContent).toBe('Held for moderator review');
  expect(row.host.querySelectorAll('button')).toHaveLength(0);
  row.done();
});

it('May not have posted offers Restore only, which puts it in the box', async () => {
  const row = await draw({ ...base, state: 'unconfirmed' });
  expect(row.host.textContent).toContain('May not have posted');
  expect(row.button('Resend')).toBeUndefined();
  await act(async () => row.button('Restore')!.click());
  expect(store.putOwnLineInBox).toHaveBeenCalledWith('room', 'local-1');
  row.done();
});

it('A line a moderator turned down says why and offers Put in box only', async () => {
  const row = await draw({ ...base, state: 'refused', reason: "A moderator didn't approve this message.", putOnly: true });
  expect(row.host.textContent).toContain("Not sent: A moderator didn't approve this message.");
  expect(row.button('Resend')).toBeUndefined();
  expect(row.button('Put in box')).toBeDefined();
  row.done();
});

it('Not sent says why, with Resend and Put in box', async () => {
  const row = await draw({ ...base, state: 'refused', reason: 'you are timed out in this chat' });
  expect(row.host.textContent).toContain('Not sent: you are timed out in this chat');
  await act(async () => row.button('Resend')!.click());
  expect(store.resendOwnLine).toHaveBeenCalledWith('room', 'local-1');
  expect(row.button('Put in box')).toBeDefined();
  row.done();
});
