// @vitest-environment happy-dom
// A card left open on a chatter who never stops typing keeps the newest 200 of
// the messages that arrived while it was open.
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { clearMocks, mockWindows } from '@tauri-apps/api/mocks';
import { MotionGlobalConfig } from 'framer-motion';
import { useAppStore } from '../stores/AppStore';
import type { Settings } from '../types';
import UserProfileCard from './UserProfileCard';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
MotionGlobalConfig.skipAnimations = true;

const pushed = vi.hoisted(() => new Set<(event: unknown) => void>());
vi.mock('@tauri-apps/api/core', async (importOriginal) => ({
  ...await importOriginal<typeof import('@tauri-apps/api/core')>(),
  invoke: vi.fn(() => new Promise(() => {})),
  Channel: class { onmessage: unknown = null; },
}));
vi.mock('@tauri-apps/api/event', async (importOriginal) => ({
  ...await importOriginal<typeof import('@tauri-apps/api/event')>(),
  listen: vi.fn(async (name: string, cb: (event: unknown) => void) => {
    if (name === 'user-history-message') pushed.add(cb);
    return () => void pushed.delete(cb);
  }),
}));

it('keeps the newest 200 live messages', async () => {
  mockWindows('profile-card');
  const settings = useAppStore.getState().settings;
  useAppStore.setState({ settings: { ...settings, chat_design: { ...settings.chat_design, user_card_opens_messages: true } } as Settings });
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(
      <UserProfileCard
        userId="42" username="chatter" displayName="Chatter" color="#9146FF" badges={[]} messageHistory={[]}
        onClose={() => {}} position={{ x: 0, y: 0 }} channelId="7" channelName="room"
      />,
    );
  });
  await act(async () => {
    for (let i = 0; i < 260; i += 1) {
      const payload = { user_key: '42', message: { id: `m${i}`, content: `line<${i}>`, timestamp: String(1_760_000_000_000 + i * 1000) } };
      for (const cb of pushed) cb({ payload });
    }
  });
  const lines = host.textContent?.match(/line<\d+>/g) ?? [];
  expect(new Set(lines).size).toBe(200);
  expect(lines).toContain('line<259>');
  expect(lines).toContain('line<60>');
  expect(lines).not.toContain('line<59>');
  await act(async () => root.unmount());
  host.remove();
  useAppStore.setState({ settings });
  clearMocks();
});
