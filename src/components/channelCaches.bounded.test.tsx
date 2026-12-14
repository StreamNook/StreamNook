// @vitest-environment happy-dom
// What the About drawer and the Viewers panel remember between openings.
import { act, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const asked = vi.hoisted(() => ({ calls: [] as string[], lookups: [] as string[] }));
vi.mock('@tauri-apps/api/core', async (importOriginal) => ({
  ...await importOriginal<typeof import('@tauri-apps/api/core')>(),
  invoke: vi.fn((command: string, args?: Record<string, string>) => {
    if (command === 'get_similar_channels') {
      asked.calls.push(`similar:${args?.channelLogin}`);
      return Promise.resolve([]);
    }
    if (command === 'fetch_link_preview') {
      asked.calls.push(`card:${args?.url}`);
      return Promise.resolve({ url: args?.url, kind: 'youtube', title: 'T' });
    }
    if (command === 'get_channel_chatters') {
      asked.calls.push(`chatters:${args?.channelLogin}`);
      return Promise.resolve({ total: 0, broadcaster: [], moderators: [], vips: [], viewers: [], truncated: false });
    }
    return new Promise(() => {});
  }),
}));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => {}), emit: vi.fn(async () => {}) }));
vi.mock('./chat/LinkPreviewCard', () => ({ LinkPreviewCard: () => null }));

import { SocialLinks } from './SocialLinks';
import StreamerAboutPanel from './StreamerAboutPanel';
import ViewersPanel from './ViewersPanel';

let deletes: number;
const open = async (ui: ReactNode) => {
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  await act(async () => root.render(ui));
  await act(async () => void (await new Promise((r) => setTimeout(r, 0))));
  await act(async () => root.unmount());
  host.remove();
};

beforeEach(() => {
  asked.calls.length = 0;
  deletes = 0;
});
afterEach(() => vi.restoreAllMocks());

it('remembers the cards of the newest 200 social links', async () => {
  const links = (from: number, count: number) =>
    Array.from({ length: count }, (_, i) => ({ platform: 'youtube', url: `https://y.test/${from + i}`, title: 'Y', card: true }));
  await open(<SocialLinks links={links(0, 100) as never} />);
  await open(<SocialLinks links={links(100, 100) as never} />);
  await open(<SocialLinks links={links(0, 1) as never} />);
  await open(<SocialLinks links={links(200, 5) as never} />);
  asked.calls.length = 0;
  await open(<SocialLinks links={[...links(0, 1), ...links(204, 1), ...links(1, 1)] as never} />);
  expect(asked.calls).toEqual(['card:https://y.test/1']);
});

it('remembers the similar channels of the newest 64 channels', async () => {
  for (let i = 0; i < 65; i += 1) await open(<StreamerAboutPanel channelLogin={`room${i}`} />);
  asked.calls.length = 0;
  await open(<StreamerAboutPanel channelLogin="room64" />);
  await open(<StreamerAboutPanel channelLogin="room1" />);
  expect(asked.calls).toEqual([]);
  await open(<StreamerAboutPanel channelLogin="room0" />);
  expect(asked.calls).toEqual(['similar:room0']);
});

it('a closed Viewers panel lets its list go once it is too old to show', async () => {
  const realDelete = Map.prototype.delete;
  vi.spyOn(Map.prototype, 'delete').mockImplementation(function (this: Map<unknown, unknown>, key: unknown) {
    if (key === 'viewersroom') deletes += 1;
    return realDelete.call(this, key);
  });
  const timers = vi.spyOn(globalThis, 'setTimeout');
  await open(<ViewersPanel broadcasterId="1" channelLogin="viewersroom" onUsernameClick={() => {}} onClose={() => {}} />);
  expect(asked.calls).toEqual(['chatters:viewersroom']);
  const sweep = timers.mock.calls.filter(([, ms]) => ms === 30_000).at(-1);
  expect(sweep).toBeDefined();
  deletes = 0;
  vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 31_000);
  (sweep![0] as () => void)();
  expect(deletes).toBe(1);
});
