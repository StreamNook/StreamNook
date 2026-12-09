// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { clearMocks, mockWindows } from '@tauri-apps/api/mocks';
import { MotionGlobalConfig } from 'framer-motion';
import { useAppStore } from '../stores/AppStore';
import type { Settings } from '../types';
import ProfileCardPage from './ProfileCardPage';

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
vi.mock('../utils/settingsBroadcast', () => ({
  listenForSettingsUpdates: vi.fn(async () => () => {}),
}));

let host: HTMLDivElement;
let root: Root;
let saved: ReturnType<typeof useAppStore.getState>;

const storedSettings = (on: boolean) => {
  const settings = useAppStore.getState().settings;
  return { ...settings, chat_design: { ...settings.chat_design, user_card_opens_messages: on } } as Settings;
};
const onMessages = () =>
  Array.from(host.querySelectorAll('button')).some((b) => b.textContent?.includes('Back to profile'));
const cardShown = () => host.querySelectorAll('button').length > 0;

beforeEach(() => {
  mockWindows('profile-card');
  saved = useAppStore.getState();
  window.location.hash = '#/profile?userId=42&username=chatter&channelId=7&channelName=room';
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  useAppStore.setState({ settings: saved.settings, loadSettings: saved.loadSettings });
  vi.useRealTimers();
  clearMocks();
});

it('opens the pop-out card on messages when the stored setting is on', async () => {
  const stored = storedSettings(true);
  useAppStore.setState({
    settings: storedSettings(false),
    loadSettings: async () => useAppStore.setState({ settings: stored }),
  });
  await act(async () => root.render(<ProfileCardPage />));
  expect(onMessages()).toBe(true);
});

it('shows the card after the wait cap when settings never load', async () => {
  vi.useFakeTimers();
  useAppStore.setState({ settings: storedSettings(false), loadSettings: () => new Promise<void>(() => {}) });
  await act(async () => root.render(<ProfileCardPage />));
  expect(cardShown()).toBe(false);
  await act(async () => vi.advanceTimersByTime(300));
  expect(cardShown()).toBe(true);
  expect(onMessages()).toBe(false);
});
