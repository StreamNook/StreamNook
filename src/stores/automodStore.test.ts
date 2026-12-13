import { expect, it, vi } from 'vitest';

const handlers = vi.hoisted(() => new Map<string, (event: { payload: unknown }) => void>());
vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => []) }));
vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async (name: string, cb: (event: { payload: unknown }) => void) => {
    handlers.set(name, cb);
    return () => {};
  }),
}));

import { useAutomodStore } from './automodStore';

it('remembers the newest 200 decisions', async () => {
  await useAutomodStore.getState().seed('room');
  const decide = (message_id: string, status: string) =>
    handlers.get('eventsub://automod-update')!({ payload: { channel: 'room', message_id, status, moderator: 'mod' } });
  for (let i = 0; i < 199; i += 1) decide(`msg-${i}`, 'DENIED');
  decide('msg-0', 'ALLOWED');
  for (let i = 199; i < 260; i += 1) decide(`msg-${i}`, 'DENIED');

  const { resolved } = useAutomodStore.getState();
  expect(Object.keys(resolved)).toHaveLength(200);
  expect(resolved['msg-259'].status).toBe('DENIED');
  expect(resolved['msg-0'].status).toBe('ALLOWED');
  expect(resolved['msg-1']).toBeUndefined();
});
