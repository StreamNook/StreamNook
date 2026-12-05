// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';

const { devIds } = vi.hoisted(() => ({
  devIds: new Set(['dev-only-slot']),
}));

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => null) }));
vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async () => () => {}),
  emit: vi.fn(async () => {}),
}));

vi.mock('../services/devAtmospheres', () => ({
  DEV_ATMOSPHERES: [],
  isDevAtmosphere: (id: string | null | undefined) => !!id && devIds.has(id),
}));

import { applyMemberTheme, useChatUserStore } from './chatUserStore';

describe('applyMemberTheme dev atmosphere preservation', () => {
  it('keeps a dev atmosphere id when Rust resolved atmosphereId to null, and drops non-dev unknown ids', async () => {
    const store = useChatUserStore.getState();
    store.addUser({ userId: 'u1', username: 'alice', displayName: 'Alice', color: '#fff' });
    store.addUser({ userId: 'u2', username: 'bob', displayName: 'Bob', color: '#fff' });
    store.addUser({ userId: 'u3', username: 'carol', displayName: 'Carol', color: '#fff' });
    store.addUser({ userId: 'u4', username: 'dave', displayName: 'Dave', color: '#fff' });

    applyMemberTheme({
      memberId: 'u1',
      theme: 'dev-only-slot',
      atmosphereId: null,
      cologne: null,
      hiddenInChat: false,
    });
    applyMemberTheme({
      memberId: 'u2',
      theme: 'tier',
      atmosphereId: null,
      cologne: null,
      hiddenInChat: false,
    });
    applyMemberTheme({
      memberId: 'u3',
      theme: 'cs2-major-cologne+coin',
      atmosphereId: null,
      cologne: null,
      hiddenInChat: false,
    });
    applyMemberTheme({
      memberId: 'u4',
      theme: 'non-dev-unknown',
      atmosphereId: null,
      cologne: null,
      hiddenInChat: false,
    });
    await Promise.resolve();
    expect(useChatUserStore.getState().users.get('u1')?.atmosphereId).toBe('dev-only-slot');
    expect(useChatUserStore.getState().users.get('u2')?.atmosphereId).toBeNull();
    expect(useChatUserStore.getState().users.get('u3')?.atmosphereId).toBeNull();
    expect(useChatUserStore.getState().users.get('u4')?.atmosphereId).toBeNull();
  });
});
