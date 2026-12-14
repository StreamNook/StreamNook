// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const restartStreamMock = vi.fn(async () => {});
const engineState: { state: 'idle' | 'loading' | 'playing' | 'stalled' | 'error'; reason: 'network' | 'stall' | 'timeout' | 'media' | 'unsupported' | null } = {
  state: 'playing',
  reason: null,
};

let appStoreState: Record<string, unknown> = {};

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => null) }));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => {}) }));
vi.mock('./useMobileHlsEngine', () => ({
  useMobileHlsEngine: () => ({
    state: engineState.state,
    reason: engineState.reason,
  }),
}));
vi.mock('../../stores/AppStore', () => ({
  registerMultiNookExitHook: vi.fn(),
  registerMultiNookActiveHook: vi.fn(),
  useAppStore: Object.assign(
    (selector: (s: Record<string, unknown>) => unknown) => selector(appStoreState),
    { getState: () => appStoreState },
  ),
}));
vi.mock('../../hooks/useChannelSocial', () => ({
  useChannelSocial: () => ({ isSubscribed: false, hasSubHistory: false, subscriberBadgeUrl: null }),
}));
vi.mock('../../stores/channelStateStore', () => ({
  watchChannel: vi.fn(),
  unwatchChannel: vi.fn(),
  useChannelState: () => null,
}));
vi.mock('../../hooks/useVodProgressReporter', () => ({ useVodProgressReporter: () => {} }));
vi.mock('./sleepTimer', () => ({
  listenSleepTimer: () => () => {},
  sleepTimerRunning: () => false,
  useSleepTimer: () => null,
}));
vi.mock('../chat/ChatTabStrip', () => ({ useChatTabsVisible: () => false }));
vi.mock('../../hooks/useAutomationStatus', () => ({ useAutomationDot: () => null }));
vi.mock('./liveVideo', () => ({ setLiveVideo: vi.fn(), toggleLiveMute: vi.fn(() => false) }));
vi.mock('./lockScreenAudio', () => ({
  attachLockScreenAudio: () => () => {},
  releaseLockScreenAudio: vi.fn(),
  updateNowPlaying: vi.fn(),
}));
vi.mock('./QualitySheet', () => ({ QualitySheet: () => null }));
vi.mock('./TogetherSheet', () => ({ TogetherSheet: () => null }));
vi.mock('../cast/CastSheet', () => ({ CastSheet: () => null }));
vi.mock('../cast/castState', () => ({
  isCastable: () => false,
  useCastState: () => ({ available: false, active: false }),
}));
vi.mock('./MobileOfflineRoom', () => ({ MobileOfflineRoom: () => <div data-testid="offline-room" /> }));
vi.mock('../../components/SevenTvAvatar', () => ({ SevenTvAvatar: () => <img alt="" /> }));
vi.mock('../../stores/vodReplayStore', () => ({ registerReplayClock: () => () => {} }));
vi.mock('./VodControls', () => ({
  VodMutedSkip: () => null,
  VodSeekBar: () => null,
  VodTransport: () => null,
  useVodClock: () => ({ position: 0, length: 0 }),
}));
vi.mock('./videoFill', () => ({
  createZoomSurface: () => ({ setInputs: vi.fn(), setFill: vi.fn(), dispose: vi.fn() }),
  fillScale: () => 1,
  registerZoomSurface: () => () => {},
}));
vi.mock('./zoomToFill', () => ({ useZoomToFill: () => [false, vi.fn()] }));
vi.mock('../notifyChannels', () => ({ mutedIncludes: () => false, setLiveAlert: vi.fn() }));
vi.mock('../watch/WatchTagArea', () => ({ WatchTagArea: () => null }));

class MockResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}
(globalThis as unknown as { ResizeObserver: typeof MockResizeObserver }).ResizeObserver = MockResizeObserver;

import { MobilePlayer } from './MobilePlayer';

function baseStream() {
  return {
    id: 's1',
    user_id: 'u1',
    user_login: 'streamer',
    user_name: 'Streamer',
    title: 'Live Title',
    game_name: 'Just Chatting',
    viewer_count: 420,
    started_at: new Date().toISOString(),
    broadcaster_type: 'partner',
    profile_image_url: '',
  };
}

function makeAppState(overrides: Record<string, unknown> = {}) {
  return {
    streamUrl: 'https://example.test/live.m3u8',
    currentStream: baseStream(),
    currentMediaType: 'live',
    currentVod: null,
    isLoading: false,
    streamError: null,
    offlineRoom: false,
    streamNotice: null,
    roomVod: false,
    streamView: null,
    changingStreamView: false,
    verticalAdsNote: false,
    changeStreamView: vi.fn(),
    restartStream: restartStreamMock,
    exitStream: vi.fn(),
    leaveRoomVod: vi.fn(),
    createClip: vi.fn(),
    isAuthenticated: true,
    settings: { video_player: {}, notifications: {} },
    ...overrides,
  };
}

describe('MobilePlayer playback error watch chrome', () => {
  let host: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.useFakeTimers();
    restartStreamMock.mockClear();
    engineState.state = 'playing';
    engineState.reason = null;
    appStoreState = makeAppState();
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    vi.useRealTimers();
  });

  it('reveals and pins controls on state === error, hides Play/Pause and LIVE, keeps single Close, Retry clickable, and toggles on scrim tap', async () => {
    const onCloseVideo = vi.fn();
    engineState.state = 'playing';

    act(() => {
      root.render(<MobilePlayer onCloseVideo={onCloseVideo} onMinimize={() => {}} />);
    });

    act(() => {
      vi.advanceTimersByTime(3500);
    });
    const playBtnHidden = host.querySelector('button[aria-label="Pause"], button[aria-label="Play"]');
    expect(playBtnHidden?.className).toContain('pointer-events-none');

    engineState.state = 'error';
    engineState.reason = 'network';
    act(() => {
      root.render(<MobilePlayer onCloseVideo={onCloseVideo} onMinimize={() => {}} />);
    });

    act(() => {
      vi.advanceTimersByTime(5000);
    });

    expect(host.querySelector('button[aria-label="Pause"], button[aria-label="Play"]')).toBeNull();
    const liveBadge = host.querySelector('[role="img"][aria-label="Live"]');
    expect(liveBadge?.getAttribute('aria-hidden')).toBe('true');
    expect(liveBadge?.className).toContain('opacity-0');

    const closeButtons = host.querySelectorAll('button[aria-label="Close video"]');
    expect(closeButtons).toHaveLength(1);

    const retryBtn = Array.from(host.querySelectorAll('button')).find((b) => b.textContent === 'Retry') as HTMLButtonElement;
    expect(retryBtn).toBeTruthy();
    expect(retryBtn.className).toContain('pointer-events-auto');

    act(() => {
      retryBtn.click();
    });
    expect(restartStreamMock).toHaveBeenCalledTimes(1);

    const rootSurface = host.firstElementChild as HTMLElement;
    act(() => {
      rootSurface.click();
    });
    expect(host.querySelectorAll('button[aria-label="Close video"]')).toHaveLength(2);
    const headerClose = host.querySelectorAll('button[aria-label="Close video"]')[1];
    expect(headerClose.closest('.pointer-events-none')).toBeTruthy();

    act(() => {
      rootSurface.click();
    });
    expect(host.querySelectorAll('button[aria-label="Close video"]')).toHaveLength(1);
  });

  it('shows controls and hides LIVE and offline-only corner buttons when noticeLine is active with offline === true', () => {
    appStoreState = makeAppState({
      streamUrl: 'offline',
      isLoading: false,
      playbackNotice: { key: 'twitch:streamer', message: 'Stream ended' },
    });

    act(() => {
      root.render(<MobilePlayer onCloseVideo={() => {}} onMinimize={() => {}} />);
    });

    act(() => {
      vi.advanceTimersByTime(5000);
    });

    expect(host.textContent).toContain('Stream ended');
    expect(host.querySelector('button[aria-label="Pause"], button[aria-label="Play"]')).toBeNull();
    expect(host.querySelector('button[aria-label="Close"]')).toBeNull();
    const liveBadge = host.querySelector('[role="img"][aria-label="Live"]');
    expect(liveBadge?.getAttribute('aria-hidden')).toBe('true');
    expect(liveBadge?.className).toContain('opacity-0');
  });

  it('keeps fallback Close reachable when currentStream is null and disables pointer events in compact mode', () => {
    const onCloseVideo = vi.fn();
    engineState.state = 'error';
    appStoreState = makeAppState({ currentStream: null });

    act(() => {
      root.render(<MobilePlayer onCloseVideo={onCloseVideo} />);
    });
    const fallbackClose = host.querySelector('button[aria-label="Close video"]') as HTMLButtonElement;
    expect(fallbackClose).toBeTruthy();
    expect(fallbackClose.className).toContain('pointer-events-auto');

    engineState.state = 'playing';
    appStoreState = makeAppState();
    act(() => {
      root.render(<MobilePlayer compact onCloseVideo={onCloseVideo} />);
    });
    const playInCompact = host.querySelector('button[aria-label="Pause"], button[aria-label="Play"]');
    expect(playInCompact?.className).toContain('pointer-events-none');
  });

  it('re-arms auto-hide once playback recovers from error', () => {
    engineState.state = 'error';
    act(() => {
      root.render(<MobilePlayer onCloseVideo={() => {}} />);
    });
    act(() => {
      vi.advanceTimersByTime(4000);
    });

    engineState.state = 'playing';
    act(() => {
      root.render(<MobilePlayer onCloseVideo={() => {}} />);
    });
    const playVisible = host.querySelector('button[aria-label="Pause"], button[aria-label="Play"]');
    expect(playVisible?.className).toContain('pointer-events-auto');

    act(() => {
      vi.advanceTimersByTime(3200);
    });
    const playHidden = host.querySelector('button[aria-label="Pause"], button[aria-label="Play"]');
    expect(playHidden?.className).toContain('pointer-events-none');
  });
});
