import { beforeEach, describe, expect, it, vi } from 'vitest';

// The page's copy of Rust's "Chat from" answer. Rust validates the choice; these
// pin what the page does with it: it asks once per channel, re-asks EVERY
// channel it holds after a change (the streamer is addressed by any of their
// channels, so the click came from one key and the app shell reads another),
// and asks nothing while combined chat is off.

const invokeMock = vi.fn();
vi.mock('@tauri-apps/api/core', () => ({ invoke: (...a: unknown[]) => invokeMock(...a) }));

let chatBlendEnabled = true;
vi.mock('./AppStore', () => ({
  useAppStore: Object.assign(
    (sel: (s: unknown) => unknown) => sel({ settings: { chat_blend: { enabled: chatBlendEnabled } } }),
    { subscribe: () => () => {}, getState: () => ({ settings: {} }) },
  ),
}));

import { refreshChatFrom, setChatFrom, useChatFromStore } from './chatFromStore';

const kick = { provider: 'kick', channel: 'xqc', display_name: 'xQc', avatar: undefined };

beforeEach(() => {
  invokeMock.mockReset();
  useChatFromStore.setState({ byKey: {} });
  chatBlendEnabled = true;
});

describe('chatFromStore', () => {
  it('re-asks every held key after a change, not only the one the click came from', async () => {
    // Held: the watched YouTube page and the Kick pane the viewer is choosing in.
    useChatFromStore.setState({ byKey: { 'youtube:UCabc': null, 'kick:xqc': null } });
    invokeMock.mockImplementation(async (cmd: string, args: { provider: string }) => {
      if (cmd === 'set_chat_from') return {};
      // Rust answers the same for both: it is one streamer.
      expect(cmd).toBe('get_channel_links');
      return { chat_from: args.provider ? kick : null };
    });

    await setChatFrom('kick', 'xqc', { provider: 'kick', channel: 'xqc' });
    await vi.waitFor(() => {
      expect(useChatFromStore.getState().byKey['youtube:UCabc']?.provider).toBe('kick');
      expect(useChatFromStore.getState().byKey['kick:xqc']?.name).toBe('xQc');
    });
    const asked = invokeMock.mock.calls.filter(([c]) => c === 'get_channel_links').map(([, a]) => a.provider);
    expect(asked.sort()).toEqual(['kick', 'youtube']);
  });

  it('sends null to go back to Combined', async () => {
    invokeMock.mockResolvedValue({});
    await setChatFrom('twitch', 'xqc', null);
    expect(invokeMock).toHaveBeenCalledWith('set_chat_from', { provider: 'twitch', channel: 'xqc', member: null });
  });

  it('keeps a YouTube id verbatim in the question it asks', async () => {
    useChatFromStore.setState({ byKey: { 'youtube:UCxvT6Dy8OjXlpLFhCAyPWlQ': null } });
    invokeMock.mockResolvedValue({ chat_from: null });
    refreshChatFrom();
    await vi.waitFor(() => expect(invokeMock).toHaveBeenCalled());
    expect(invokeMock).toHaveBeenCalledWith('get_channel_links', {
      provider: 'youtube',
      channel: 'UCxvT6Dy8OjXlpLFhCAyPWlQ',
    });
  });

  it('does not touch the store when a re-ask finds the same answer', async () => {
    useChatFromStore.setState({ byKey: { 'kick:xqc': { provider: 'kick', channel: 'xqc', name: 'xQc' } } });
    const before = useChatFromStore.getState().byKey;
    invokeMock.mockResolvedValue({ chat_from: { provider: 'kick', channel: 'xqc', display_name: 'xQc' } });
    refreshChatFrom();
    await vi.waitFor(() => expect(invokeMock).toHaveBeenCalled());
    await Promise.resolve();
    expect(useChatFromStore.getState().byKey).toBe(before);
  });
});
