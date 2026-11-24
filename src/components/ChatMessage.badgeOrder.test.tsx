// @vitest-environment node
//
// SN-296: a chat row hands its badge strip the viewer's order as one rank
// object built from the row's existing `chat_design` read, and the same order
// read again (a new array with the same ids) hands it the very same object, so
// no badge strip's props change on a settings reread. ChatBadgeIcons is a stub
// that records the `rank` it is given; each server render reads the store's
// initial state, so a render after a change stands for the row's next render.
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  const store = new Map<string, string>();
  const storage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
    key: () => null,
    length: 0,
  };
  const noop = () => {};
  const el = () => ({ style: {}, dataset: {} as Record<string, string>, setAttribute: noop, appendChild: noop, classList: { add: noop, remove: noop, toggle: noop }, addEventListener: noop, removeEventListener: noop });
  const g = globalThis as Record<string, unknown>;
  g.localStorage = storage;
  g.sessionStorage = storage;
  g.document = { documentElement: el(), body: el(), head: el(), createElement: el, addEventListener: noop, removeEventListener: noop, querySelector: () => null, querySelectorAll: () => [], visibilityState: 'visible', fonts: { ready: Promise.resolve() } };
  g.window = Object.assign(globalThis, {
    location: { hash: '', href: 'http://localhost/', origin: 'http://localhost', search: '' },
    addEventListener: noop,
    removeEventListener: noop,
    matchMedia: () => ({ matches: false, addEventListener: noop, removeEventListener: noop, addListener: noop, removeListener: noop }),
    requestAnimationFrame: (cb: () => void) => setTimeout(cb, 0),
    cancelAnimationFrame: noop,
    __TAURI_INTERNALS__: { invoke: () => Promise.resolve(null), transformCallback: () => 0, metadata: { currentWindow: { label: 'main' }, currentWebview: { label: 'main' } } },
  });
  if (!g.navigator) g.navigator = { userAgent: 'node', platform: 'Win32', language: 'en-US' };
});

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(() => Promise.resolve(null)),
  convertFileSrc: (p: string) => p,
  Channel: class {},
}));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(() => Promise.resolve(() => {})), emit: vi.fn() }));
vi.mock('@tauri-apps/api/window', () => ({ getCurrentWindow: () => ({ label: 'main' }) }));
vi.mock('@tauri-apps/api/webviewWindow', () => ({ WebviewWindow: class {}, getCurrentWebviewWindow: () => ({ label: 'main' }) }));

const seen = vi.hoisted(() => ({ ranks: [] as unknown[] }));
vi.mock('./chat/ChatBadgeIcons', async () => {
  const { createElement } = await import('react');
  return {
    ChatBadgeIcons: ({ rank }: { rank: { order: readonly string[] } }) => {
      seen.ranks.push(rank);
      return createElement('span', { 'data-badge-order': rank.order.join(',') });
    },
  };
});

import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import ChatMessage from './ChatMessage';
import { useAppStore } from '../stores/AppStore';
import { BADGE_TIER_DEFAULT_ORDER, DEFAULT_BADGE_ORDER_RANK, moveTier } from '../utils/badgeOrder';

// One plain Twitch row wearing a moderator badge (art resolved in Rust), so
// the row draws its badge strip.
const ROW = {
  id: 'm1',
  user_id: '4242',
  username: 'viewer',
  display_name: 'Viewer',
  color: '#FF69B4',
  badges: [{ name: 'moderator', version: '1', image_url_2x: 'https://x/mod/2', title: 'Moderator' }],
  badges_resolved: true,
  timestamp: '2000',
  content: 'hello',
  provider: 'twitch',
  channel: 'chan',
  tags: { 'user-id': '4242', id: 'm1' },
  segments: [{ type: 'text', content: 'hello' }],
  metadata: { is_action: false, is_mentioned: false, is_first_message: false, is_from_shared_chat: false },
};

/** Renders the row with `order` as the stored badge order; answers the rank its strip got. */
function render(order: string[] | undefined): { rank: unknown; html: string } {
  const initial = useAppStore.getInitialState() as unknown as { settings: Record<string, unknown> };
  initial.settings.chat_design = { ...(initial.settings.chat_design as object), badge_order: order };
  seen.ranks.length = 0;
  const html = renderToStaticMarkup(createElement(ChatMessage, { message: ROW as never }));
  expect(seen.ranks.length).toBeGreaterThan(0);
  return { rank: seen.ranks[seen.ranks.length - 1], html };
}

describe('a chat row passes the viewer badge order to its strip', () => {
  // Fails without the change: ChatMessage passes no rank (the stub reads
  // `rank.order` and throws).
  it('draws the stored order', () => {
    const { rank, html } = render(moveTier(BADGE_TIER_DEFAULT_ORDER, '7tv', 0));
    expect((rank as { order: readonly string[] }).order[0]).toBe('7tv');
    expect(html).toContain('data-badge-order="7tv,platform,');
  });

  // Fails without `rankForStored`'s content key: a new array would hand the
  // strip a new rank object on every settings reread.
  it('the same order read again hands the strip the same rank object', () => {
    const order = moveTier(BADGE_TIER_DEFAULT_ORDER, 'streamnook', 0);
    const first = render([...order]).rank;
    const again = render([...order]).rank;
    expect(again).toBe(first);
  });

  it('no saved order is the default rank', () => {
    expect(render(undefined).rank).toBe(DEFAULT_BADGE_ORDER_RANK);
  });
});
