// @vitest-environment happy-dom
// A burst of new chatters is one store update, and a caller still reads each of
// them straight after adding them.
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(() => new Promise(() => {})) }));
vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async () => () => {}),
  emit: vi.fn(async () => {}),
}));
vi.mock('../services/cosmeticsCache', () => ({
  getCosmeticsFromMemoryCache: () => null,
  getCosmeticsWithFallback: () => new Promise(() => {}),
  isUserCosmeticsRecheckDue: () => false,
  isUserCosmeticsUsable: () => false,
  subscribeToCosmetics: () => () => {},
}));

import { useChatUserStore } from './chatUserStore';

const chatter = (i: number) => ({ userId: `${i}`, username: `user${i}`, displayName: `User${i}`, color: '#fff' });
const settle = async () => {
  for (let i = 0; i < 4; i += 1) await Promise.resolve();
};

beforeEach(async () => {
  useChatUserStore.getState().clearUsers();
  await settle();
});

describe('first sightings', () => {
  it('tells subscribers once for a burst, with a fresh map that has everyone', async () => {
    const before = useChatUserStore.getState().users;
    const seen: number[] = [];
    const off = useChatUserStore.subscribe((s) => seen.push(s.users.size));
    for (let i = 0; i < 400; i += 1) useChatUserStore.getState().addUser(chatter(i));
    await settle();
    off();
    expect(seen).toEqual([400]);
    expect(useChatUserStore.getState().users).not.toBe(before);
  });

  it('can be read by id and by name right after addUser', () => {
    const { addUser, getUserByUsername, getMatchingUsers } = useChatUserStore.getState();
    addUser(chatter(7));
    expect(useChatUserStore.getState().users.get('7')?.displayName).toBe('User7');
    expect(getUserByUsername('user7', 'twitch')?.userId).toBe('7');
    expect(getMatchingUsers('user7').map((u) => u.userId)).toEqual(['7']);
  });

  it('a clear in the same tick leaves nobody behind', async () => {
    useChatUserStore.getState().addUser(chatter(1));
    useChatUserStore.getState().clearUsers();
    await settle();
    expect(useChatUserStore.getState().users.size).toBe(0);
  });

  it('never tracks more than the cap, and keeps the latest chatters', async () => {
    const clock = vi.spyOn(Date, 'now');
    for (let i = 0; i < 9500; i += 1) {
      clock.mockReturnValue(i + 1);
      useChatUserStore.getState().addUser(chatter(i));
    }
    clock.mockRestore();
    await settle();
    const { users } = useChatUserStore.getState();
    expect(users.size).toBeLessThanOrEqual(9000);
    expect(users.has('9499')).toBe(true);
    expect(users.has('0')).toBe(false);
    expect(useChatUserStore.getState().getUserByUsername('user0')).toBeUndefined();
  });
});
