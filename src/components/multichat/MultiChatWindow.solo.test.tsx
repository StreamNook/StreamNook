// @vitest-environment happy-dom
// One chat open: its tab lives in the title bar and the tab row is gone; a second chat
// brings the row back. The activity feed is one line that appears with the first event.

import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MotionGlobalConfig } from 'framer-motion';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { emit } from '@tauri-apps/api/event';
import { mockIPC, mockWindows, clearMocks } from '@tauri-apps/api/mocks';
import type { MultiChatPaneProps } from './MultiChatPane';
import MultiChatWindow from './MultiChatWindow';
import { useActivityStore } from '../../stores/activityStore';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
MotionGlobalConfig.skipAnimations = true;

vi.mock('./MultiChatPane', async () => {
  const Stub = (props: MultiChatPaneProps) => <div data-stub-pane={props.paneKey} data-named-above={String(!!props.namedAbove)} />;
  return { default: Stub, MultiChatPane: Stub };
});
vi.mock('../../hooks/useTabLive', () => ({ useTabLive: () => ({ stats: [], byKey: new Map() }) }));
vi.mock('../../services/activityNormalizer', () => ({ startActivityNormalizer: vi.fn(async () => {}), stopActivityNormalizer: vi.fn() }));
vi.mock('@tauri-apps/api/core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tauri-apps/api/core')>()),
  invoke: vi.fn(async (cmd: string) =>
    cmd === 'activity_load' ? [] : cmd === 'activity_append' ? { added: true, evicted: [] } : null,
  ),
}));

const saved = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    get length() {
      return saved.size;
    },
    clear: () => saved.clear(),
    getItem: (key: string) => saved.get(key) ?? null,
    key: (index: number) => [...saved.keys()][index] ?? null,
    removeItem: (key: string) => void saved.delete(key),
    setItem: (key: string, value: string) => void saved.set(key, String(value)),
  },
});

let host: HTMLDivElement;
let root: Root;
const settle = () => act(async () => void (await new Promise((r) => setTimeout(r, 20))));
const strip = () => host.querySelector<HTMLElement>('[data-tab-strip]')!;

beforeEach(async () => {
  window.location.hash = '#/multichat?id=solo&channel=alpha';
  saved.clear();
  mockWindows('multichat-solo', 'main');
  mockIPC((cmd) => (cmd === 'plugin:window|get_all_windows' ? ['main', 'multichat-solo'] : null), { shouldMockEvents: true });
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  await act(async () => root.render(<MultiChatWindow />));
  await settle();
});
afterEach(async () => {
  act(() => root.unmount());
  await settle();
  host.remove();
  act(() => useActivityStore.setState({ events: [] }));
  clearMocks();
});

const event = (id: string, at = Date.now() + 1000) =>
  useActivityStore.getState().addEvent({
    id,
    timestamp: new Date(at).toISOString(),
    provider: 'twitch',
    channel: 'twitch:alpha',
    channel_display: 'alpha',
    kind: 'giftbomb',
    gift_count: 10,
    actor: { username: 'nordwind', display_name: 'nordwind' },
  } as never);

it('keeps one chat’s tab in the title bar and gives the row back with a second chat', async () => {
  expect(strip().dataset.tabStrip).toBe('title-bar');
  expect(host.querySelectorAll('[data-tab-strip]')).toHaveLength(1);
  expect(strip().querySelector('[aria-label="Add channel"]')).not.toBeNull();
  expect(host.querySelector('[data-stub-pane]')!.getAttribute('data-named-above')).toBe('true');
  await act(async () => void (await emit('multichat-set-channels', { channels: [{ channel: 'alpha' }, { channel: 'beta' }] })));
  await settle();
  expect(strip().dataset.tabStrip).toBe('row');
  expect(host.querySelectorAll('[data-tab-strip]')).toHaveLength(1);
});

it('gives the row back when Go Live starts, for its red switch', async () => {
  await act(async () => void (await emit('main-closed')));
  await settle();
  expect(strip().dataset.tabStrip).toBe('row');
});

it('shows no activity until something happens here, then one line that opens the feed', async () => {
  const line = () => host.querySelector<HTMLButtonElement>('[data-activity-folded]');
  expect(line()).toBeNull();
  await act(async () => event('old', Date.now() - 86_400_000));
  expect(line()).toBeNull();
  await act(async () => event('new'));
  expect(line()!.textContent).toContain('nordwind');
  expect(line()!.textContent).toContain('10 subs');
  await act(async () => line()!.click());
  expect(line()).toBeNull();
  expect(JSON.parse(saved.get('streamnook.multichat.solo')!).activityFolded).toBe(false);
  const fold = [...host.querySelectorAll('button')].find((b) => b.textContent === 'Activity')!;
  await act(async () => fold.click());
  expect(line()).not.toBeNull();
});
