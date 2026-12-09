// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { clearMocks, mockWindows } from '@tauri-apps/api/mocks';
import { MotionGlobalConfig } from 'framer-motion';
import { useAppStore } from '../stores/AppStore';
import type { Settings } from '../types';
import UserProfileCard from './UserProfileCard';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
MotionGlobalConfig.skipAnimations = true;

vi.mock('@tauri-apps/api/core', async (importOriginal) => ({
  ...await importOriginal<typeof import('@tauri-apps/api/core')>(),
  invoke: vi.fn(() => new Promise(() => {})),
  Channel: class { onmessage: unknown = null; },
}));
vi.mock('@tauri-apps/api/event', async (importOriginal) => ({
  ...await importOriginal<typeof import('@tauri-apps/api/event')>(),
  listen: vi.fn(async () => () => {}),
}));

let host: HTMLDivElement;
let root: Root;
let savedSettings: Settings;

const setOpensMessages = (on: boolean) => {
  const settings = useAppStore.getState().settings;
  useAppStore.setState({ settings: { ...settings, chat_design: { ...settings.chat_design, user_card_opens_messages: on } } as Settings });
};

const mountCard = () => act(async () => {
  root.render(
    <UserProfileCard
      userId="42"
      username="chatter"
      displayName="Chatter"
      color="#9146FF"
      badges={[]}
      messageHistory={[]}
      onClose={() => {}}
      position={{ x: 0, y: 0 }}
      channelId="7"
      channelName="room"
    />,
  );
});

const buttonWithText = (text: string) =>
  Array.from(host.querySelectorAll('button')).find((b) => b.textContent?.includes(text)) ?? null;
const onMessages = () => buttonWithText('Back to profile') !== null;

beforeEach(() => {
  mockWindows('profile-card');
  savedSettings = useAppStore.getState().settings;
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  useAppStore.setState({ settings: savedSettings });
  clearMocks();
});

it('opens on the messages when the stored setting is on, even if it loads just after the card mounts', async () => {
  setOpensMessages(false);
  await mountCard();
  await act(async () => setOpensMessages(true));
  expect(onMessages()).toBe(true);
});

it('opens on the messages when the setting is already on at mount', async () => {
  setOpensMessages(true);
  await mountCard();
  expect(onMessages()).toBe(true);
});

it('follows a setting that arrives before the user picks a half', async () => {
  setOpensMessages(true);
  await mountCard();
  expect(onMessages()).toBe(true);
  await act(async () => setOpensMessages(false));
  expect(onMessages()).toBe(false);
});

it('keeps the half the user picked when the setting changes afterwards', async () => {
  setOpensMessages(true);
  await mountCard();
  expect(onMessages()).toBe(true);
  await act(async () => buttonWithText('Back to profile')!.click());
  await act(async () => setOpensMessages(false));
  await act(async () => setOpensMessages(true));
  expect(onMessages()).toBe(false);
});
