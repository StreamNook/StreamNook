// @vitest-environment happy-dom
// Verifies mutually exclusive Android mention-visibility rules so a hidden
// full-player chat never leaks visibility from an underlying Chats tab.
import { describe, expect, it, vi } from 'vitest';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => null) }));
vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async () => () => {}),
  emit: vi.fn(async () => {}),
}));

import { mobileMentionChatShown } from './useChatsLifecycle';

const base = {
  pageVisible: true,
  hasActiveChannel: true,
  sheetOpen: false,
  playerFull: false,
  watchChatVisible: false,
  replayShown: false,
  activeTab: 'following',
  inPip: false,
};

describe('mobileMentionChatShown', () => {
  it('returns true when full player is up with live chat visible', () => {
    expect(mobileMentionChatShown({ ...base, playerFull: true, watchChatVisible: true })).toBe(true);
  });

  it('returns false when full player hides chat even if Chats tab is underneath', () => {
    expect(
      mobileMentionChatShown({
        ...base,
        playerFull: true,
        watchChatVisible: false,
        activeTab: 'chats',
      }),
    ).toBe(false);
  });

  it('returns false when full player shows VOD replay chat', () => {
    expect(
      mobileMentionChatShown({
        ...base,
        playerFull: true,
        watchChatVisible: true,
        replayShown: true,
      }),
    ).toBe(false);
  });

  it('returns true on Chats tab when full player is not up and not in PiP', () => {
    expect(mobileMentionChatShown({ ...base, playerFull: false, activeTab: 'chats', inPip: false })).toBe(true);
    expect(mobileMentionChatShown({ ...base, playerFull: false, activeTab: 'chats', inPip: true })).toBe(false);
  });

  it('returns false when a sheet is open or the page is hidden', () => {
    expect(mobileMentionChatShown({ ...base, activeTab: 'chats', sheetOpen: true })).toBe(false);
    expect(mobileMentionChatShown({ ...base, activeTab: 'chats', pageVisible: false })).toBe(false);
  });
});
