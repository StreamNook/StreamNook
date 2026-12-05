// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { useChatRestrictions } from './useChatRestriction';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const bridge = vi.hoisted(() => ({ changed: (_: { payload: { channel: string; account_id: string } }) => {} }));
vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));
vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async (_event, callback) => {
    bridge.changed = callback;
    return () => {};
  }),
}));

function Probe({ account }: { account: string }) {
  const locks = useChatRestrictions(['#First', 'second'], account);
  return (
    <div>{[...locks].map(([channel, words]) => (
      <span key={channel}>
        {channel}: {words.message}{words.reason && ` (Reason: ${words.reason})`}{words.timedOutBy && ` (by ${words.timedOutBy})`}
      </span>
    ))}</div>
  );
}

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(10_000);
  vi.mocked(invoke).mockReset();
  host = document.createElement('div');
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
});

it('counts down from the absolute deadline and unlocks only the expiring room', async () => {
  vi.mocked(invoke).mockResolvedValueOnce({ expires_at_ms: 11_250, reason: '   ', timed_out_by: '  ' })
    .mockResolvedValueOnce({ expires_at_ms: null, reason: 'a ban reason', timed_out_by: 'ban actor' });
  await act(async () => root.render(<Probe account="one" />));
  expect(listen).toHaveBeenCalledWith('chat-restriction-changed', expect.any(Function));
  expect(host.textContent).toContain('first: Timed out · You can chat in 0:02');
  expect(host.textContent).toContain("second: You're banned");
  expect(host.textContent).not.toContain('Reason:');
  expect(host.textContent).not.toContain('(by ');
  vi.mocked(invoke).mockResolvedValueOnce({ expires_at_ms: 11_250, reason: '  No spoilers  ' });
  await act(async () => bridge.changed({ payload: { channel: 'first', account_id: 'one' } }));
  expect(host.textContent).toContain('first: Timed out · You can chat in 0:02 (Reason: No spoilers)');
  vi.mocked(invoke).mockResolvedValueOnce({ expires_at_ms: 11_250, reason: '  No spoilers  ', timed_out_by: '  roommod  ' });
  await act(async () => bridge.changed({ payload: { channel: 'first', account_id: 'one' } }));
  expect(host.textContent).toContain('(Reason: No spoilers) (by roommod)');
  await act(async () => { await vi.advanceTimersByTimeAsync(250); });
  expect(host.textContent).toContain('in 0:01');
  await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
  expect(host.textContent).not.toContain('first:');
  expect(host.textContent).toContain("second: You're banned");
  expect(host.textContent).not.toContain('No spoilers');
  expect(host.textContent).not.toContain('roommod');
  expect(invoke).toHaveBeenCalledTimes(4);
});

it('keeps a newer lift when a delayed read arrives and isolates account switches', async () => {
  let finishOldRead!: (value: { expires_at_ms: null }) => void;
  vi.mocked(invoke).mockImplementationOnce(() => new Promise((resolve) => { finishOldRead = resolve; }))
    .mockResolvedValueOnce(null)
    .mockResolvedValueOnce(null);
  await act(async () => root.render(<Probe account="one" />));
  await act(async () => bridge.changed({ payload: { channel: 'first', account_id: 'two' } }));
  expect(invoke).toHaveBeenCalledTimes(2);
  await act(async () => bridge.changed({ payload: { channel: 'first', account_id: 'one' } }));
  await act(async () => finishOldRead({ expires_at_ms: null }));
  expect(host.textContent).toBe('');
  vi.mocked(invoke).mockResolvedValueOnce({ expires_at_ms: null, duration_unknown: true, timed_out_by: 'anothermod' });
  await act(async () => bridge.changed({ payload: { channel: 'first', account_id: 'one' } }));
  expect(host.textContent).toBe("first: You're timed out in this chat (by anothermod)");
  vi.mocked(invoke).mockRejectedValueOnce(new Error('unavailable'));
  await act(async () => { await vi.advanceTimersByTimeAsync(30_000); });
  expect(invoke).toHaveBeenLastCalledWith('get_chat_restriction', { channel: 'first', accountId: 'one', recheck: true });
  expect(host.textContent).toBe("first: You're timed out in this chat (by anothermod)");
  vi.mocked(invoke).mockResolvedValue(null);
  await act(async () => root.render(<Probe account="two" />));
  expect(host.textContent).toBe('');
});
