// @vitest-environment happy-dom
// The fundraiser card on the phones: it reads the campaign of the chat on screen
// (the active chat tab's Twitch login), never the stream being watched; Donate
// opens that same channel's page and leaves the card as it was; a tap outside
// the open card folds it, a drag does not; over a VOD's recorded chat on the
// watch screen it is not there.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MotionGlobalConfig } from 'framer-motion';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

MotionGlobalConfig.skipAnimations = true;
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const world = vi.hoisted(() => {
  const campaign = (id: string, name: string) => ({
    id,
    charity_name: name,
    charity_logo_url: null,
    raised: 50000,
    goal: 100000,
    currency: 'USD',
    raised_text: '$500.00',
    goal_text: '$1,000.00',
    percent: 50,
    progress_text: '$500.00 raised of $1,000.00',
  });
  const tab = (login: string, pinnedToStream: boolean, provider = 'twitch') => ({
    channel: provider === 'twitch' ? login.toLowerCase() : `kick:${login.toLowerCase()}`,
    provider,
    login,
    channelId: provider === 'twitch' ? `id-${login.toLowerCase()}` : null,
    label: login,
    pinnedToStream,
    kept: true,
    live: true,
    viewerCount: null,
    mentions: 0,
  });
  return {
    campaign,
    tab,
    tabs: { tabs: [] as ReturnType<typeof tab>[], activeChannel: null as string | null },
    app: {
      currentStream: { user_login: 'streamer' } as { user_login: string } | null,
      currentMediaType: 'live' as 'live' | 'clip' | 'video' | 'offline_chat' | null,
      settings: { chat_design: {} as { fundraiser_card?: boolean } },
      addToast: () => {},
    },
    replay: { active: false, showing: 'replay' as 'replay' | 'live' },
    states: new Map<string, { login: string; charity: ReturnType<typeof campaign> | null }>(),
  };
});

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => 'charity-reader'), convertFileSrc: (p: string) => p, Channel: class {} }));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => {}), emit: vi.fn(async () => {}) }));
vi.mock('../../utils/platform', () => ({
  IS_MOBILE: true,
  IS_ANDROID: true,
  IS_MAC: false,
  IS_LINUX: false,
  IS_WEBKITGTK: false,
  IS_MAIN_WINDOW: true,
  isMainWindow: () => true,
}));
vi.mock('../../utils/logger', () => ({ Logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() } }));
vi.mock('../../utils/lowPower', () => ({ usePerformanceQuiet: () => false }));
vi.mock('../../stores/AppStore', () => ({
  useAppStore: Object.assign((sel: (s: typeof world.app) => unknown) => sel(world.app), { getState: () => world.app }),
}));
vi.mock('../../stores/vodReplayStore', () => ({
  useVodReplayStore: (sel: (s: typeof world.replay) => unknown) => sel(world.replay),
}));
vi.mock('./chatTabsStore', () => ({
  useChatTabsStore: (sel: (s: typeof world.tabs) => unknown) => sel(world.tabs),
}));
vi.mock('../../stores/channelStateStore', () => ({
  useChannelState: (login: string | null | undefined) => (login ? world.states.get(login.toLowerCase()) ?? null : null),
  refreshChannelState: vi.fn(async () => {}),
  watchChannel: vi.fn(async () => {}),
  unwatchChannel: vi.fn(async () => {}),
}));

import { invoke } from '@tauri-apps/api/core';
import { PhoneCharityStackCard } from './CharityStackCard';
import type { StackCardControl } from '../../components/chat/chatTopStack';

const control = (over: Partial<StackCardControl> = {}): StackCardControl => ({
  placed: true,
  open: false,
  form: 'strip',
  height: 36,
  moreCards: 0,
  order: 6,
  onToggle: () => {},
  onPresence: () => {},
  onWaiting: () => {},
  ...over,
});

let host: HTMLElement;
let outside: HTMLElement;
let root: Root;
beforeEach(() => {
  // The chat on screen is Reader's room; the stream playing is Streamer's.
  world.tabs.tabs = [world.tab('Reader', false), world.tab('Streamer', true), world.tab('KickRoom', false, 'kick')];
  world.tabs.activeChannel = 'reader';
  world.app.currentStream = { user_login: 'streamer' };
  world.app.currentMediaType = 'live';
  world.app.settings.chat_design = {};
  world.replay.active = false;
  world.replay.showing = 'replay';
  world.states.clear();
  world.states.set('reader', { login: 'reader', charity: world.campaign('camp-reader', 'Reader Relief') });
  world.states.set('streamer', { login: 'streamer', charity: world.campaign('camp-streamer', 'Streamer Fund') });
  vi.mocked(invoke).mockClear();
  host = document.createElement('div');
  outside = document.createElement('div');
  document.body.append(host, outside);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  outside.remove();
});

const draw = (stack: StackCardControl, surface: 'watch' | 'chats' = 'watch') =>
  act(() => root.render(<PhoneCharityStackCard stack={stack} surface={surface} />));
const tap = (el: Element | null, pointerId: number) => {
  expect(el).not.toBeNull();
  act(() => {
    el!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId, clientX: 10, clientY: 10 }));
    el!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
};

describe("the phone's fundraiser card reads the chat on screen", () => {
  it("shows the active chat tab's campaign, not the watched stream's, and Donate opens that channel", () => {
    const ids: Array<string | null> = [];
    const onToggle = vi.fn();
    draw(control({ onToggle, onPresence: (id) => ids.push(id) }));
    expect(ids.at(-1)).toBe('camp-reader');
    expect(host.textContent).toContain('Reader Relief');
    expect(host.textContent).not.toContain('Streamer Fund');
    tap(host.querySelector('[aria-label="Donate to Reader Relief"]'), 1);
    expect(vi.mocked(invoke)).toHaveBeenCalledWith('open_charity_window', { channelLogin: 'reader' });
    expect(onToggle).not.toHaveBeenCalled();
  });

  it('follows the tab: switching to the stream tab shows its campaign', () => {
    world.tabs.activeChannel = 'streamer';
    draw(control());
    expect(host.textContent).toContain('Streamer Fund');
    expect(host.textContent).not.toContain('Reader Relief');
  });

  it('shows nothing on a Kick room, whatever the stream runs', () => {
    world.tabs.activeChannel = 'kick:kickroom';
    const ids: Array<string | null> = [];
    draw(control({ onPresence: (id) => ids.push(id) }));
    expect(ids).not.toContain('camp-streamer');
    expect(host.querySelector('[data-charity-card]')).toBeNull();
  });

  it("is not there over the stream tab's recorded chat on the watch screen; Chats still shows it", () => {
    world.tabs.activeChannel = 'streamer';
    world.app.currentMediaType = 'video';
    world.replay.active = true;
    draw(control(), 'watch');
    expect(host.querySelector('[data-charity-card]')).toBeNull();
    draw(control(), 'chats');
    expect(host.querySelector('[data-charity-card="camp-streamer"]')).not.toBeNull();
  });
});
// New module: no behavior of today's code to catch.

describe("the phone's open fundraiser card", () => {
  it('folds on a tap outside, not on Donate, and not on a drag', () => {
    const onToggle = vi.fn();
    draw(control({ form: 'open', open: true, height: 120, onToggle }));
    tap(host.querySelector('[aria-label="Donate to Reader Relief"]'), 2);
    expect(vi.mocked(invoke)).toHaveBeenCalledWith('open_charity_window', { channelLogin: 'reader' });
    expect(onToggle).not.toHaveBeenCalled();
    // A drag over the chat (scrolling) folds nothing.
    act(() => {
      outside.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 3, clientX: 10, clientY: 10 }));
      outside.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 3, clientX: 10, clientY: 90 }));
      outside.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(onToggle).not.toHaveBeenCalled();
    tap(outside, 4);
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it('a strip listens for no outside tap', () => {
    const onToggle = vi.fn();
    draw(control({ onToggle }));
    tap(outside, 5);
    expect(onToggle).not.toHaveBeenCalled();
  });
});
// New module: no behavior of today's code to catch.
