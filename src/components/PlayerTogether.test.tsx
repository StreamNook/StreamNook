// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MotionGlobalConfig } from 'framer-motion';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => null) }));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => {}), emit: vi.fn() }));

import { useChannelStateStore } from '../stores/channelStateStore';
import { PlayerTogether } from './PlayerTogether';

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
MotionGlobalConfig.skipAnimations = true;

const member = (login: string, self: boolean) => ({
  user_id: login, login, display_name: login, avatar_url: '', viewer_count: 5, is_leader: self, is_self: self,
});
const group = { label: 'x', shared_viewers: 10, members: [member('kai', true), member('mia', false)] };

let host: HTMLDivElement;
let root: Root;
const channel = (patch: object) =>
  act(async () => useChannelStateStore.setState({ channels: new Map([['kai', { login: 'kai', channel_id: '1', ...patch }]]) } as never));

beforeEach(async () => {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => root.render(<PlayerTogether login="Kai" userId="1" />));
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

describe('Streaming together over the video', () => {
  it('is there only while the channel streams with someone', async () => {
    expect(host.innerHTML).toBe('');
    await channel({ collab: group });
    expect(host.textContent).toContain('Together');
    await channel({ collab: null });
    await vi.waitFor(() => expect(host.innerHTML).toBe(''));
  });

  it('stays away for a chat that is only shared', async () => {
    await channel({ collab: null, shared_chat: group });
    expect(host.innerHTML).toBe('');
  });
});
