// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MotionGlobalConfig } from 'framer-motion';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

MotionGlobalConfig.skipAnimations = true;
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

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
  IMG_DECODING: 'async',
}));

import { invoke } from '@tauri-apps/api/core';
import type { ChannelState, TwitchStream, TwitchVideo } from '../../types';
import { useTabLiveStore } from '../../stores/tabLiveStore';
import { useChannelStateStore } from '../../stores/channelStateStore';
import { useTooltipStore } from '../../stores/TooltipStore';
import { clearTabHoverCache } from '../../utils/tabHoverCache';
import { TooltipManager } from '../ui/TooltipManager';
import { MultiChatTabHover, TabHoverBody } from './MultiChatTabHoverCard';
import { NameColorToneContext } from '../../hooks/useNameColor';
import { ProviderMark, providerLogo } from '../ProviderLogo';
import * as themes from '../../themes';

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function makeStream(overrides: Partial<TwitchStream> = {}): TwitchStream {
  return {
    id: 'stream-1',
    user_id: '42',
    user_name: 'Kathi',
    user_login: 'kathi',
    title: 'Late night cozy chat',
    viewer_count: 1450,
    game_name: 'Just Chatting',
    thumbnail_url: 'https://example.com/live.jpg',
    started_at: '2026-12-10T10:30:00Z',
    is_live: true,
    ...overrides,
  };
}

function makeVideo(overrides: Partial<TwitchVideo> = {}): TwitchVideo {
  return {
    id: 'vod-1',
    user_id: '42',
    user_login: 'kathi',
    user_name: 'Kathi',
    title: 'Yesterday Cozy VOD',
    description: '',
    created_at: '2026-12-10T09:00:00Z',
    published_at: '2026-12-10T09:00:00Z',
    url: 'https://twitch.tv/videos/1',
    thumbnail_url: 'https://vod.example.com/thumb-%{width}x%{height}.jpg',
    viewable: 'public',
    view_count: 500,
    language: 'en',
    type: 'archive',
    duration: '1h30m0s',
    length_seconds: 5400,
    status: 'recorded',
    ...overrides,
  };
}

function makeChannelState(overrides: Partial<ChannelState> = {}): ChannelState {
  return {
    login: 'kathi',
    channel_id: '42',
    viewer_count: 2300,
    started_at: '2026-12-10T10:00:00Z',
    title: 'Active mounted stream',
    game_name: 'Elden Ring',
    tags: null,
    viewers_at: 1000,
    points: null,
    points_at: null,
    bits: null,
    bits_at: null,
    pinned: [],
    pinned_at: null,
    collab: {
      shared_viewers: 5000,
      label: '5,000 watching together with Elly',
      members: [
        {
          user_id: '42',
          login: 'kathi',
          display_name: 'Kathi',
          avatar_url: 'https://avatar.example.com/kathi.png',
          viewer_count: 2300,
          is_leader: true,
          is_self: true,
        },
        {
          user_id: '99',
          login: 'elly',
          display_name: 'Elly',
          avatar_url: 'https://avatar.example.com/elly.png',
          viewer_count: 2700,
          is_leader: false,
          is_self: false,
        },
      ],
    },
    shared_chat: null,
    collab_at: 1000,
    relationship: null,
    relationship_at: null,
    charity: null,
    charity_at: null,
    ...overrides,
  };
}

let host: HTMLElement;
let root: Root;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-10T12:00:00Z'));
  vi.mocked(invoke).mockReset();
  vi.mocked(invoke).mockResolvedValue(null);
  clearTabHoverCache();
  useTabLiveStore.setState({ live: {} });
  useChannelStateStore.setState({ channels: new Map() });
  useTooltipStore.getState().hideTooltip();
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  useTooltipStore.getState().hideTooltip();
  clearTabHoverCache();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('MultiChatTabHoverCard', () => {
  it('renders both active (useChannelState) and inactive (SourceLive) live Twitch tabs', async () => {
    useTabLiveStore.setState({
      live: {
        'twitch:kathi': {
          live: true,
          viewer_count: 2300,
          category: 'Elden Ring',
          title: 'Active mounted stream',
        },
        'twitch:suki': {
          live: true,
          viewer_count: 850,
          category: 'Just Chatting',
          title: 'Inactive tab live title',
        },
      },
    });
    useChannelStateStore.setState({
      channels: new Map([['kathi', makeChannelState()]]),
    });
    vi.mocked(invoke).mockResolvedValue(null);

    await act(async () => {
      root.render(
        <div>
          <div data-testid="active">
            <TabHoverBody
              entry={{ channel: 'kathi', channelId: '42', provider: 'twitch' }}
              unread={0}
              isVisible
              thumbStamp={1}
            />
          </div>
          <div data-testid="inactive">
            <TabHoverBody
              entry={{ channel: 'suki', channelId: '55', provider: 'twitch' }}
              unread={3}
              isVisible={false}
              thumbStamp={1}
            />
          </div>
        </div>,
      );
    });

    const activeEl = host.querySelector('[data-testid="active"]')!;
    expect(activeEl.textContent).toContain('Active mounted stream');
    expect(activeEl.textContent).toContain('Elden Ring');
    expect(activeEl.textContent).toContain('2.3K');
    expect(activeEl.textContent).toContain('2h 0m');
    expect(activeEl.querySelector('img[src="https://avatar.example.com/elly.png"]')).not.toBeNull();
    expect(activeEl.textContent).not.toContain('unread');

    const inactiveEl = host.querySelector('[data-testid="inactive"]')!;
    expect(inactiveEl.textContent).toContain('Inactive tab live title');
    expect(inactiveEl.textContent).toContain('Just Chatting');
    expect(inactiveEl.textContent).toContain('850');
    expect(inactiveEl.textContent).toContain('3 unread mentions');
  });

  it('updates already-mounted TabHoverBody on late prefetch (>300ms) and TooltipManager ResizeObserver re-measures', async () => {
    const callbacks: Array<ResizeObserverCallback> = [];
    const observedNodes: Element[] = [];
    class MockResizeObserver {
      constructor(cb: ResizeObserverCallback) {
        callbacks.push(cb);
      }
      observe(el: Element) {
        observedNodes.push(el);
      }
      disconnect() {}
      unobserve() {}
    }
    vi.stubGlobal('ResizeObserver', MockResizeObserver);

    const lateFetch = deferred<TwitchStream | null>();
    vi.mocked(invoke).mockReturnValueOnce(lateFetch.promise);

    await act(async () => {
      root.render(
        <>
          <TooltipManager />
          <MultiChatTabHover
            entry={{ channel: 'latechan', provider: 'kick' }}
            unread={0}
            isVisible={false}
          >
            <button type="button" data-testid="tab">
              latechan
            </button>
          </MultiChatTabHover>
        </>,
      );
    });

    const btn = host.querySelector('[data-testid="tab"]') as HTMLButtonElement;
    btn.getBoundingClientRect = () =>
      ({ left: 300, top: 10, right: 390, bottom: 40, width: 90, height: 30 }) as DOMRect;

    act(() => {
      btn.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    });
    act(() => {
      vi.advanceTimersByTime(300);
    });

    expect(useTooltipStore.getState().isVisible).toBe(true);
    expect(document.body.textContent).toContain('Checking stream status...');
    expect(observedNodes.length).toBeGreaterThan(0);

    await act(async () => {
      lateFetch.resolve(
        makeStream({
          provider: 'kick',
          is_live: true,
          title: 'Late Kick stream arrived',
          game_name: 'Valorant',
          viewer_count: 4200,
          thumbnail_url: 'https://kick.example.com/late.jpg',
        }),
      );
      await lateFetch.promise;
    });

    expect(document.body.textContent).toContain('Late Kick stream arrived');
    expect(document.body.textContent).toContain('Valorant');
    expect(document.body.textContent).toContain('4.2K');

    const measuredNode = observedNodes[observedNodes.length - 1] as HTMLDivElement;
    Object.defineProperty(measuredNode, 'offsetWidth', { configurable: true, value: 288 });
    Object.defineProperty(measuredNode, 'offsetHeight', { configurable: true, value: 245 });
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 402 });
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 600 });

    const prevLeft = (measuredNode.parentElement as HTMLElement).style.left;
    act(() => {
      const cb = callbacks[callbacks.length - 1];
      cb(
        [
          {
            target: measuredNode,
            contentRect: { width: 288, height: 245 } as DOMRectReadOnly,
          } as unknown as ResizeObserverEntry,
        ],
        {} as ResizeObserver,
      );
    });

    const nextLeft = (measuredNode.parentElement as HTMLElement).style.left;
    expect(nextLeft).not.toBe(prevLeft);
    expect(parseFloat(nextLeft)).toBeLessThanOrEqual(402 - 12 - 144);
  });

  it('debounces hover prefetch for 100ms so quick cursor transit fires zero IPC calls', async () => {
    vi.mocked(invoke).mockResolvedValue(makeStream());

    await act(async () => {
      root.render(
        <MultiChatTabHover
          entry={{ channel: 'fasttab', provider: 'twitch' }}
          unread={0}
          isVisible={false}
        >
          <button type="button" data-testid="tab">
            fasttab
          </button>
        </MultiChatTabHover>,
      );
    });

    const btn = host.querySelector('[data-testid="tab"]') as HTMLButtonElement;

    act(() => {
      btn.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    });
    act(() => {
      vi.advanceTimersByTime(50);
    });
    act(() => {
      btn.dispatchEvent(new MouseEvent('mouseout', { bubbles: true }));
    });
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(invoke).not.toHaveBeenCalled();

    act(() => {
      btn.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    });
    act(() => {
      vi.advanceTimersByTime(99);
    });
    expect(invoke).not.toHaveBeenCalled();

    await act(async () => {
      vi.advanceTimersByTime(1);
    });
    expect(invoke).toHaveBeenCalledTimes(1);
    expect(useTooltipStore.getState().isVisible).toBe(false);
  });

  it('cancels pendingShows on dragStart/contextMenu/mouseDown, suppresses pointer-click focus, and preserves Tab focus after right-click', async () => {
    vi.mocked(invoke).mockResolvedValue(null);
    const onDragStart = vi.fn();
    const onContextMenu = vi.fn();
    const onMouseDown = vi.fn();

    await act(async () => {
      root.render(
        <MultiChatTabHover
          entry={{ channel: 'kathi', provider: 'twitch' }}
          unread={0}
          isVisible={false}
        >
          <button
            type="button"
            data-testid="tab"
            onDragStart={onDragStart}
            onContextMenu={onContextMenu}
            onMouseDown={onMouseDown}
          >
            kathi
          </button>
        </MultiChatTabHover>,
      );
    });

    const btn = host.querySelector('[data-testid="tab"]') as HTMLButtonElement;

    act(() => {
      btn.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
      vi.advanceTimersByTime(50);
      btn.dispatchEvent(new Event('dragstart', { bubbles: true }));
      vi.advanceTimersByTime(350);
    });
    expect(onDragStart).toHaveBeenCalledTimes(1);
    expect(useTooltipStore.getState().isVisible).toBe(false);

    act(() => {
      btn.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
      vi.advanceTimersByTime(50);
      btn.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true }));
      vi.advanceTimersByTime(350);
    });
    expect(onContextMenu).toHaveBeenCalledTimes(1);
    expect(useTooltipStore.getState().isVisible).toBe(false);

    act(() => {
      btn.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
      vi.advanceTimersByTime(50);
      btn.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }));
      btn.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
      vi.advanceTimersByTime(350);
    });
    expect(onMouseDown).toHaveBeenCalledTimes(1);
    expect(useTooltipStore.getState().isVisible).toBe(false);

    act(() => {
      btn.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 2 }));
      btn.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true }));
      vi.advanceTimersByTime(10);
    });

    act(() => {
      btn.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    });
    expect(useTooltipStore.getState().isVisible).toBe(true);
  });

  it('renders inline live dot, viewer count, and uptime for TikTok and thumbnail-errored tabs', async () => {
    useTabLiveStore.setState({
      live: {
        'tiktok:creator': {
          live: true,
          viewer_count: 3400,
          category: null,
          title: 'TikTok live show',
        },
        'twitch:brokenimg': {
          live: true,
          viewer_count: 610,
          category: 'Music',
          title: 'Broken thumb stream',
        },
      },
    });
    vi.mocked(invoke)
      .mockResolvedValueOnce(
        makeStream({
          provider: 'tiktok',
          is_live: true,
          title: 'TikTok live show',
          viewer_count: 3400,
          started_at: '2026-12-10T11:15:00Z',
          thumbnail_url: '',
        }),
      )
      .mockResolvedValueOnce(
        makeStream({
          provider: 'twitch',
          is_live: true,
          title: 'Broken thumb stream',
          viewer_count: 610,
          started_at: '2026-12-10T11:00:00Z',
        }),
      );

    await act(async () => {
      root.render(
        <div>
          <div data-testid="tiktok">
            <TabHoverBody
              entry={{ channel: 'creator', provider: 'tiktok' }}
              unread={0}
              isVisible={false}
              thumbStamp={1}
            />
          </div>
          <div data-testid="broken">
            <TabHoverBody
              entry={{ channel: 'brokenimg', provider: 'twitch' }}
              unread={0}
              isVisible={false}
              thumbStamp={1}
            />
          </div>
        </div>,
      );
    });

    const tiktokEl = host.querySelector('[data-testid="tiktok"]')!;
    expect(tiktokEl.querySelector('.aspect-video')).toBeNull();
    expect(tiktokEl.querySelector('.blend-live-dot')).not.toBeNull();
    expect(tiktokEl.textContent).toContain('3.4K');
    expect(tiktokEl.textContent).toContain('45m');

    const brokenEl = host.querySelector('[data-testid="broken"]')!;
    const img = brokenEl.querySelector('img') as HTMLImageElement;
    expect(img).not.toBeNull();
    act(() => {
      img.dispatchEvent(new Event('error'));
    });

    expect(brokenEl.querySelector('.aspect-video')).toBeNull();
    expect(brokenEl.querySelector('.blend-live-dot')).not.toBeNull();
    expect(brokenEl.textContent).toContain('610');
    expect(brokenEl.textContent).toContain('1h 0m');
  });

  it('renders offline card without channel name, with unread pill, VOD strip + onError collapse, honest unknown state, and details-only offline', async () => {
    useTabLiveStore.setState({
      live: {
        'twitch:offchannel': {
          live: false,
          viewer_count: null,
          category: null,
          title: null,
        },
      },
    });
    vi.mocked(invoke)
      .mockResolvedValueOnce(
        makeStream({
          user_login: 'offchannel',
          user_id: '88',
          is_live: false,
          title: 'Last stream title',
          game_name: 'Art',
        }),
      )
      .mockResolvedValueOnce([[makeVideo()], null]);

    await act(async () => {
      root.render(
        <div data-testid="offline">
          <TabHoverBody
            entry={{ channel: 'offchannel', channelId: '88', provider: 'twitch' }}
            unread={1}
            isVisible={false}
            thumbStamp={1}
          />
        </div>,
      );
    });

    const offlineEl = host.querySelector('[data-testid="offline"]')!;
    expect(offlineEl.textContent).toContain('Offline');
    expect(offlineEl.textContent).not.toContain('offchannel');
    expect(offlineEl.textContent).toContain('1 unread mention');
    expect(offlineEl.textContent).toContain('Latest VOD');
    expect(offlineEl.textContent).toContain('Yesterday Cozy VOD');
    expect(offlineEl.textContent).toContain('1:30:00');
    expect(offlineEl.textContent).toContain('3h ago');

    const vodImg = offlineEl.querySelector('img') as HTMLImageElement;
    expect(vodImg).not.toBeNull();
    act(() => {
      vodImg.dispatchEvent(new Event('error'));
    });
    expect(offlineEl.querySelector('img')).toBeNull();

    vi.mocked(invoke).mockReturnValueOnce(new Promise(() => {}));
    await act(async () => {
      root.render(
        <div data-testid="unknown">
          <TabHoverBody
            entry={{ channel: 'pendingchan', provider: 'twitch' }}
            unread={2}
            isVisible={false}
            thumbStamp={1}
          />
        </div>,
      );
    });

    const unknownEl = host.querySelector('[data-testid="unknown"]')!;
    expect(unknownEl.textContent).toContain('Checking stream status...');
    expect(unknownEl.textContent).not.toContain('Offline');
    expect(unknownEl.textContent).toContain('2 unread mentions');

    vi.mocked(invoke).mockResolvedValueOnce(
      makeStream({
        provider: 'kick',
        is_live: false,
        title: 'Kick offline title',
      }),
    );
    await act(async () => {
      root.render(
        <div data-testid="details-offline">
          <TabHoverBody
            entry={{ channel: 'kickoff', provider: 'kick' }}
            unread={0}
            isVisible={false}
            thumbStamp={1}
          />
        </div>,
      );
    });

    const detailsOffEl = host.querySelector('[data-testid="details-offline"]')!;
    expect(detailsOffEl.textContent).toContain('Offline');
    expect(detailsOffEl.textContent).toContain('Kick offline title');
  });

  it('selects dark-surface ProviderMark inside NameColorToneContext value=true even on a light theme', async () => {
    vi.spyOn(themes, 'isThemeDark').mockReturnValue(false);

    await act(async () => {
      root.render(
        <div>
          <div data-testid="light-surface">
            <ProviderMark provider="tiktok" size={14} />
          </div>
          <div data-testid="dark-tone-context">
            <NameColorToneContext.Provider value={true}>
              <ProviderMark provider="tiktok" size={14} />
            </NameColorToneContext.Provider>
          </div>
          <div data-testid="explicit-on-dark">
            <ProviderMark provider="kick" size={14} onDark />
          </div>
        </div>,
      );
    });

    const lightImg = host.querySelector('[data-testid="light-surface"] img') as HTMLImageElement;
    const contextImg = host.querySelector('[data-testid="dark-tone-context"] img') as HTMLImageElement;
    const onDarkImg = host.querySelector('[data-testid="explicit-on-dark"] img') as HTMLImageElement;

    expect(lightImg.getAttribute('src')).toBe(providerLogo('tiktok', true));
    expect(contextImg.getAttribute('src')).toBe(providerLogo('tiktok', false));
    expect(onDarkImg.getAttribute('src')).toBe(providerLogo('kick', false));
  });

  it('keeps TooltipManager viewport-clamped when swapping directly to a same-size tab near the right edge without ResizeObserver firing', async () => {
    const callbacks: Array<ResizeObserverCallback> = [];
    const observedNodes: Element[] = [];
    class MockResizeObserver {
      constructor(cb: ResizeObserverCallback) {
        callbacks.push(cb);
      }
      observe(el: Element) {
        observedNodes.push(el);
      }
      disconnect() {}
      unobserve() {}
    }
    vi.stubGlobal('ResizeObserver', MockResizeObserver);
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 402 });
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 600 });

    await act(async () => {
      root.render(<TooltipManager />);
    });

    const rectA = { left: 300, top: 10, right: 390, bottom: 40, width: 90, height: 30 } as DOMRect;
    const rectB = { left: 310, top: 10, right: 396, bottom: 40, width: 86, height: 30 } as DOMRect;

    act(() => {
      useTooltipStore
        .getState()
        .showTooltip('tab-a', <div data-testid="tab-a">Tab A</div>, rectA, 'bottom');
    });

    const measuredNode = observedNodes[observedNodes.length - 1] as HTMLDivElement;
    Object.defineProperty(measuredNode, 'offsetWidth', { configurable: true, value: 288 });
    Object.defineProperty(measuredNode, 'offsetHeight', { configurable: true, value: 245 });

    act(() => {
      callbacks[callbacks.length - 1](
        [
          {
            target: measuredNode,
            contentRect: { width: 288, height: 245 } as DOMRectReadOnly,
          } as unknown as ResizeObserverEntry,
        ],
        {} as ResizeObserver,
      );
    });

    const clampedA = parseFloat((measuredNode.parentElement as HTMLElement).style.left);
    expect(clampedA).toBeLessThanOrEqual(402 - 12 - 288 / 2);

    act(() => {
      useTooltipStore
        .getState()
        .showTooltip('tab-b', <div data-testid="tab-b">Tab B</div>, rectB, 'bottom');
    });

    expect(document.body.textContent).toContain('Tab B');
    const clampedB = parseFloat((measuredNode.parentElement as HTMLElement).style.left);
    expect(clampedB).toBeLessThanOrEqual(402 - 12 - 288 / 2);
  });

  it('prefers freshly fetched IPC liveness over stale tabLiveStore, collapses empty live preview footer to h-1.5, and updates preview stamp on keyboard focus', async () => {
    useTabLiveStore.setState({
      live: {
        'twitch:stalechan': {
          live: true,
          viewer_count: 500,
          category: 'Games',
          title: 'Stale live title',
        },
        'twitch:barechan': {
          live: true,
          viewer_count: 120,
          category: null,
          title: null,
        },
      },
    });
    vi.mocked(invoke).mockImplementation(async (cmd, args) => {
      if (cmd === 'get_user_videos') return [[makeVideo()], null];
      if (cmd === 'resolve_stream_for_login') {
        const login = (args as { login?: string } | undefined)?.login;
        if (login === 'stalechan') {
          return makeStream({
            user_login: 'stalechan',
            user_id: '77',
            is_live: false,
            title: 'Offline now',
          });
        }
        return makeStream({
          user_login: 'barechan',
          user_id: '78',
          is_live: true,
          title: '',
          game_name: '',
        });
      }
      return null;
    });

    const onFocus = vi.fn();
    await act(async () => {
      root.render(
        <div>
          <TooltipManager />
          <div data-testid="stale">
            <TabHoverBody
              entry={{ channel: 'stalechan', channelId: '77', provider: 'twitch' }}
              unread={0}
              isVisible={false}
              thumbStamp={1}
            />
          </div>
          <div data-testid="bare">
            <TabHoverBody
              entry={{ channel: 'barechan', channelId: '78', provider: 'twitch' }}
              unread={0}
              isVisible
              thumbStamp={1}
            />
          </div>
          <MultiChatTabHover
            entry={{ channel: 'barechan', channelId: '78', provider: 'twitch' }}
            unread={0}
            isVisible
          >
            <button type="button" data-testid="focus-tab" onFocus={onFocus}>
              barechan
            </button>
          </MultiChatTabHover>
        </div>,
      );
    });

    const staleEl = host.querySelector('[data-testid="stale"]')!;
    expect(staleEl.textContent).toContain('Offline');
    expect(staleEl.textContent).toContain('Yesterday Cozy VOD');

    const bareEl = host.querySelector('[data-testid="bare"]')!;
    expect(bareEl.querySelector('.h-1\\.5')).not.toBeNull();
    expect(bareEl.querySelector('.px-3.py-2\\.5')).toBeNull();

    const focusBtn = host.querySelector('[data-testid="focus-tab"]') as HTMLButtonElement;
    focusBtn.getBoundingClientRect = () =>
      ({ left: 20, top: 10, right: 100, bottom: 40, width: 80, height: 30 }) as DOMRect;
    act(() => {
      focusBtn.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    });
    expect(onFocus).toHaveBeenCalledTimes(1);
    const expectedStamp = Math.floor(Date.now() / 60_000);
    const previewImg = document.body.querySelector(`img[src*="?sn=${expectedStamp}"]`);
    expect(previewImg).not.toBeNull();
  });

  it('keeps TooltipManager inside a short 360x290 viewport without flipping off the top and dismisses on Escape', async () => {
    const callbacks: Array<ResizeObserverCallback> = [];
    const observedNodes: Element[] = [];
    class MockResizeObserver {
      constructor(cb: ResizeObserverCallback) {
        callbacks.push(cb);
      }
      observe(el: Element) {
        observedNodes.push(el);
      }
      disconnect() {}
      unobserve() {}
    }
    vi.stubGlobal('ResizeObserver', MockResizeObserver);
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 360 });
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 290 });

    await act(async () => {
      root.render(<TooltipManager />);
    });

    const rect = { left: 20, top: 10, right: 110, bottom: 40, width: 90, height: 30 } as DOMRect;
    act(() => {
      useTooltipStore
        .getState()
        .showTooltip('short-win', <div data-testid="short-card">Tall card</div>, rect, 'bottom');
    });

    const measuredNode = observedNodes[observedNodes.length - 1] as HTMLDivElement;
    Object.defineProperty(measuredNode, 'offsetWidth', { configurable: true, value: 288 });
    Object.defineProperty(measuredNode, 'offsetHeight', { configurable: true, value: 245 });

    act(() => {
      callbacks[callbacks.length - 1](
        [
          {
            target: measuredNode,
            contentRect: { width: 288, height: 245 } as DOMRectReadOnly,
          } as unknown as ResizeObserverEntry,
        ],
        {} as ResizeObserver,
      );
    });

    const outer = measuredNode.parentElement as HTMLElement;
    const topPx = parseFloat(outer.style.top);
    expect(topPx).toBeGreaterThanOrEqual(12);
    expect(topPx + 245).toBeLessThanOrEqual(290 - 12);

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(useTooltipStore.getState().isVisible).toBe(false);
  });

  it('deduplicates identical offline VOD title, uses red unread mention pill, and leaves Checking on terminal IPC failure', async () => {
    useTabLiveStore.setState({
      live: {
        'twitch:dupchan': {
          live: false,
          viewer_count: null,
          category: null,
          title: null,
        },
      },
    });
    vi.mocked(invoke)
      .mockResolvedValueOnce(
        makeStream({
          user_login: 'dupchan',
          user_id: '91',
          is_live: false,
          title: 'Ranked Grind Day 5',
          game_name: 'Valorant',
        }),
      )
      .mockResolvedValueOnce([
        [makeVideo({ title: '  ranked grind day 5  ' })],
        null,
      ]);

    await act(async () => {
      root.render(
        <div data-testid="dup-offline">
          <TabHoverBody
            entry={{ channel: 'dupchan', channelId: '91', provider: 'twitch' }}
            unread={2}
            isVisible={false}
            thumbStamp={1}
          />
        </div>,
      );
    });

    const dupEl = host.querySelector('[data-testid="dup-offline"]')!;
    const matches = dupEl.textContent?.match(/Ranked Grind Day 5/gi) ?? [];
    expect(matches).toHaveLength(1);
    expect(dupEl.textContent).toContain('Latest VOD');
    expect(dupEl.textContent).toContain('2 unread mentions');
    const unreadPill = dupEl.querySelector('span[class*="var(--color-unread"]');
    expect(unreadPill).not.toBeNull();
    expect(unreadPill?.className).toContain('text-white');

    vi.mocked(invoke).mockRejectedValueOnce(new Error('offline ipc error'));
    await act(async () => {
      root.render(
        <div data-testid="failed-unknown">
          <TabHoverBody
            entry={{ channel: 'errchan', provider: 'kick' }}
            unread={0}
            isVisible={false}
            thumbStamp={1}
          />
        </div>,
      );
      await Promise.resolve();
    });

    const failedEl = host.querySelector('[data-testid="failed-unknown"]')!;
    expect(failedEl.textContent).toContain('Stream status unavailable');
    expect(failedEl.textContent).not.toContain('Checking stream status...');
  });
});
