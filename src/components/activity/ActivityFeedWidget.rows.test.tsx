// @vitest-environment happy-dom
// A long history draws its newest 200 events and the older ones as the reader
// scrolls down to them.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MotionGlobalConfig } from 'framer-motion';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

MotionGlobalConfig.skipAnimations = true;
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const stored = vi.hoisted(() => {
  const store = new Map<string, string>();
  store.set(
    'sn-source-avatars-v1',
    JSON.stringify(Object.fromEntries(Array.from({ length: 400 }, (_, i) => [`twitch:src${i}`, `https://a/${i}`]))),
  );
  Object.defineProperty(globalThis, 'localStorage', {
    value: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, String(v)),
      removeItem: (k: string) => void store.delete(k),
      clear: () => store.clear(),
      key: () => null,
      length: 0,
    },
    configurable: true,
    writable: true,
  });
  return store;
});

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(async (command: string) => (command === 'get_user_by_login' ? { profile_image_url: 'https://a/new' } : null)),
}));
vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async () => () => {}),
  emit: vi.fn(async () => {}),
}));
vi.mock('../chat/ChatBadgeIcons', () => ({ ChatBadgeIcons: () => null }));

import { ActivityFeedWidget } from './ActivityFeedWidget';
import { useActivityStore } from '../../stores/activityStore';
import type { ActivityEvent } from '../../types/activity';

const event = (n: number, channel = 'twitch:chan'): ActivityEvent => ({
  id: `e${n}`,
  provider: 'twitch',
  channel,
  timestamp: new Date(1_760_000_000_000 + n * 1000).toISOString(),
  kind: n % 2 ? 'follow' : 'raid',
  actor: { id: `${n}`, username: `who${n}`, display_name: `who${n}`, badges: [] },
});

let host: HTMLElement;
let root: Root;
const list = () => host.querySelector<HTMLElement>('[data-scroll-root]')!;
const names = () => [...list().children].map((row) => row.textContent?.match(/who\d+/)?.[0]);
const settle = () => act(async () => void (await new Promise((r) => setTimeout(r, 10))));
const scrollTo = async (top: number) => {
  const el = list();
  Object.defineProperty(el, 'clientHeight', { configurable: true, value: 400 });
  Object.defineProperty(el, 'scrollHeight', { configurable: true, get: () => el.children.length * 30 });
  await act(async () => {
    el.scrollTop = top;
    el.dispatchEvent(new Event('scroll'));
  });
  await settle();
};
const newestFirst = (count: number, from = 0) => Array.from({ length: count }, (_, i) => event(from + count - 1 - i));

beforeEach(async () => {
  useActivityStore.setState({ events: newestFirst(900) });
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => root.render(<ActivityFeedWidget activeKeys={['twitch:chan']} />));
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

it('draws the newest 200, then 200 more each time the reader nears the end', async () => {
  expect(list().children.length).toBe(200);
  expect(names()[0]).toBe('who899');
  await scrollTo(3000);
  expect(list().children.length).toBe(200);
  await scrollTo(5500);
  expect(list().children.length).toBe(400);
  await scrollTo(11500);
  await scrollTo(17500);
  await scrollTo(23500);
  expect(list().children.length).toBe(900);
  expect(names().at(-1)).toBe('who0');
});

it('keeps the rows being read while new events arrive, and goes back to 200 at the top', async () => {
  await scrollTo(5500);
  const lowest = names().at(-1);
  await act(async () => useActivityStore.setState({ events: newestFirst(950) }));
  await settle();
  expect(names()[0]).toBe('who949');
  expect(names().at(-1)).toBe(lowest);
  await scrollTo(0);
  expect(list().children.length).toBe(200);
});

it('keeps the newest 256 source pictures, saved ones included', async () => {
  const shown = [event(5000), event(4999, 'twitch:other')];
  await act(async () => {
    useActivityStore.setState({ events: shown });
    root.render(<ActivityFeedWidget activeKeys={['twitch:chan', 'twitch:other']} />);
  });
  await settle();
  const kept = Object.keys(JSON.parse(stored.get('sn-source-avatars-v1')!));
  expect(kept).toHaveLength(256);
  expect(kept).toEqual(expect.arrayContaining(['twitch:chan', 'twitch:other', 'twitch:src399']));
  expect(kept).not.toContain('twitch:src0');
});
