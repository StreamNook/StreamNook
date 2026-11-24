// @vitest-environment happy-dom
// SN-296: the activity feed reads the viewer's badge order once, for the list,
// and passes the one rank object through each memoized row to its badges, so a
// settings reread with an unchanged order re-renders no row.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MotionGlobalConfig } from 'framer-motion';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

MotionGlobalConfig.skipAnimations = true;
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// The feed reads its saved filter and currency from localStorage on mount; an
// in-memory one stands in (the runtime's own global can lack the methods).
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
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true, writable: true });
});

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => null) }));
vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async () => () => {}),
  emit: vi.fn(async () => {}),
}));
vi.mock('../../utils/platform', () => ({
  IS_MOBILE: false,
  IS_ANDROID: false,
  IS_MAC: false,
  IS_LINUX: false,
  IS_WEBKITGTK: false,
  IS_MAIN_WINDOW: true,
  isMainWindow: () => true,
}));
// The badge strip records the rank it gets; one call per row render.
const seen = vi.hoisted(() => ({ ranks: [] as unknown[] }));
vi.mock('../chat/ChatBadgeIcons', () => ({
  ChatBadgeIcons: ({ rank }: { rank: unknown }) => {
    seen.ranks.push(rank);
    return null;
  },
}));

import { ActivityFeedWidget } from './ActivityFeedWidget';
import { useActivityStore } from '../../stores/activityStore';
import { useAppStore } from '../../stores/AppStore';
import { rankForStored } from '../../utils/badgeOrder';
import type { ActivityEvent } from '../../types/activity';
import type { Settings } from '../../types';

const EVENT: ActivityEvent = {
  id: 'e1',
  provider: 'twitch',
  channel: 'twitch:chan',
  timestamp: '2026-11-23T12:00:00Z',
  kind: 'follow',
  actor: {
    id: '4242',
    username: 'viewer',
    display_name: 'Viewer',
    badges: [{ key: 'moderator/1', info: { title: 'Moderator', image_url_4x: 'https://x/mod/3' } }],
  },
};

function setOrder(order: string[]) {
  const settings = useAppStore.getState().settings;
  useAppStore.setState({
    settings: { ...settings, chat_design: { ...settings.chat_design, badge_order: order } } as unknown as Settings,
  });
}

let host: HTMLElement;
let root: Root;

beforeEach(() => {
  seen.ranks.length = 0;
  useActivityStore.setState({ events: [EVENT] });
  setOrder(['streamnook', 'platform']);
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe('the activity feed passes the badge order down', () => {
  // Fails without the change: ActivityRow / ActorIdentity pass no rank.
  it("each row's badges get the list's one rank object", () => {
    act(() => root.render(<ActivityFeedWidget activeKeys={['twitch:chan']} />));
    expect(seen.ranks.length).toBeGreaterThan(0);
    const rank = seen.ranks[seen.ranks.length - 1];
    expect(rank).toBe(rankForStored(['streamnook', 'platform']));
    expect((rank as { order: readonly string[] }).order[0]).toBe('streamnook');
  });

  // Fails when a row builds or receives a new rank per render: the memoized
  // ActivityRow then re-renders on every reread.
  it('a settings reread with an unchanged order re-renders no row', () => {
    act(() => root.render(<ActivityFeedWidget activeKeys={['twitch:chan']} />));
    const before = seen.ranks.length;
    // The list itself renders again (a new keys array), and the order is read
    // again as a new array with the same ids.
    act(() => {
      setOrder(['streamnook', 'platform']);
      root.render(<ActivityFeedWidget activeKeys={['twitch:chan']} />);
    });
    expect(seen.ranks.length).toBe(before);
  });
});
