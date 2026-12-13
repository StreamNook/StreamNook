// Docked chat goes away and comes back on the side it was.
import { beforeEach, expect, it, vi } from 'vitest';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => null), convertFileSrc: (x: string) => x }));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => {}), emit: vi.fn(async () => {}) }));
vi.mock('../bootPreload', () => ({ takePreloadedSettings: () => null }));

import { useAppStore } from '../stores/AppStore';
import type { Settings } from '../types';
import { toggleDockedChat } from './dockedChatButton';

const kept = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => kept.get(k) ?? null,
  setItem: (k: string, v: string) => void kept.set(k, v),
  removeItem: (k: string) => void kept.delete(k),
});
const at = () => useAppStore.getState().settings.chat_placement;
const start = (chat_placement: string) =>
  useAppStore.setState((s) => ({
    settings: { ...s.settings, chat_placement },
    updateSettings: async (settings: Settings) => useAppStore.setState({ settings }),
  }));

beforeEach(() => kept.clear());

it.each(['right', 'left', 'bottom'])('%s goes away and comes back there', (side) => {
  start(side);
  toggleDockedChat();
  expect(at()).toBe('hidden');
  toggleDockedChat();
  expect(at()).toBe(side);
});

it('chat hidden before the button was ever used comes back on the right', () => {
  start('hidden');
  toggleDockedChat();
  expect(at()).toBe('right');
});
