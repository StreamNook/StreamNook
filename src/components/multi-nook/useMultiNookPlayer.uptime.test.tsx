// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const mocks = vi.hoisted(() => {
  const tickListeners = new Set<() => void>();
  let hlsHandlers: Record<string, Array<(...args: unknown[]) => void>> = {};
  let plyrHandlers: Record<string, Array<(...args: unknown[]) => void>> = {};
  let plyrContainer: HTMLDivElement | null = null;
  let plyrInstance: {
    fullscreen: { active: boolean };
    volume: number;
    muted: boolean;
    elements: { container: HTMLDivElement };
    on: (ev: string, fn: (...args: unknown[]) => void) => void;
    destroy: ReturnType<typeof vi.fn>;
  } | null = null;

  return {
    tickListeners,
    reset() {
      tickListeners.clear();
      hlsHandlers = {};
      plyrHandlers = {};
      plyrContainer = null;
      plyrInstance = null;
    },
    emitHls(event: string, ...args: unknown[]) {
      for (const fn of hlsHandlers[event] ?? []) fn(...args);
    },
    emitPlyr(event: string, ...args: unknown[]) {
      for (const fn of plyrHandlers[event] ?? []) fn(...args);
    },
    triggerTick() {
      for (const fn of Array.from(tickListeners)) fn();
    },
    getPlyrContainer: () => plyrContainer,
    getPlyr: () => plyrInstance,
    registerHlsHandler(ev: string, fn: (...args: unknown[]) => void) {
      (hlsHandlers[ev] ??= []).push(fn);
    },
    createPlyr(video: HTMLVideoElement) {
      const container = document.createElement('div');
      container.className = 'plyr';
      const controls = document.createElement('div');
      controls.className = 'plyr__controls';
      const play = document.createElement('button');
      play.setAttribute('data-plyr', 'play');
      controls.appendChild(play);
      container.appendChild(controls);
      video.parentElement?.appendChild(container);
      plyrContainer = container;
      plyrInstance = {
        fullscreen: { active: false },
        volume: 1,
        muted: true,
        elements: { container },
        on(ev: string, fn: (...args: unknown[]) => void) {
          (plyrHandlers[ev] ??= []).push(fn);
        },
        destroy: vi.fn(() => {
          container.remove();
        }),
      };
      return plyrInstance;
    },
  };
});

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn().mockResolvedValue(undefined) }));

vi.mock('hls.js', () => {
  class MockHls {
    static isSupported = () => true;
    static Events = {
      MANIFEST_PARSED: 'hlsManifestParsed',
      ERROR: 'hlsError',
      FRAG_BUFFERED: 'hlsFragBuffered',
      FRAG_LOADED: 'hlsFragLoaded',
    };
    static ErrorDetails = { BUFFER_ADD_CODEC_ERROR: 'bufferAddCodecError' };
    static ErrorTypes = { MEDIA_ERROR: 'mediaError', NETWORK_ERROR: 'networkError' };
    config = { startPosition: -1 };
    latency = 2;
    liveSyncPosition = 10;
    loadSource = vi.fn();
    attachMedia = vi.fn();
    startLoad = vi.fn();
    stopLoad = vi.fn();
    recoverMediaError = vi.fn();
    destroy = vi.fn();
    on = (ev: string, fn: (...args: unknown[]) => void) => {
      mocks.registerHlsHandler(ev, fn);
    };
  }
  return { default: MockHls };
});

vi.mock('plyr', () => {
  class MockPlyr {
    constructor(video: HTMLVideoElement) {
      return mocks.createPlyr(video) as unknown as MockPlyr;
    }
  }
  return { default: MockPlyr };
});

vi.mock('./tileTicker', () => ({
  onTileTick: (fn: () => void) => {
    mocks.tickListeners.add(fn);
    return () => {
      mocks.tickListeners.delete(fn);
    };
  },
}));

vi.mock('./tileSync', () => ({
  alignTile: vi.fn(),
  isSynced: () => false,
  registerSyncTile: () => () => {},
  syncDelayFor: () => null,
}));

vi.mock('../../utils/liveLatencyGovernor', () => ({
  startLatencyGovernor: () => () => {},
}));

vi.mock('../../utils/windowFullscreen', () => ({
  claimPlayerFullscreen: vi.fn(),
  handOffPlayerFullscreen: vi.fn(),
  PLYR_FULLSCREEN_I18N: {},
  plyrFullscreenI18n: () => ({}),
  syncTauriWindowFullscreen: vi.fn(),
}));

vi.mock('../../stores/AppStore', () => ({
  useAppStore: Object.assign(
    (sel: (s: { settings: { video_player: Record<string, unknown> } }) => unknown) =>
      sel({ settings: { video_player: {} } }),
    {
      getState: () => ({ settings: { video_player: {} }, currentUser: null, isPlayerFullscreen: false }),
      setState: vi.fn(),
    },
  ),
}));

vi.mock('../../stores/multiNookStore', () => ({
  usemultiNookStore: {
    getState: () => ({
      slots: [{ id: 'tile-1', channelLogin: 'alpha', volume: 1, muted: true, isFocused: true }],
      isAllMuted: false,
      retrySlot: vi.fn(),
      updateSlot: vi.fn(),
      setAllMuted: vi.fn(),
    }),
  },
}));

import { useMultiNookPlayer } from './useMultiNookPlayer';

interface HarnessProps {
  streamUrl?: string;
  startedAt?: string;
  hideUptime?: boolean;
  isMinimized?: boolean;
}

function Harness({ streamUrl, startedAt, hideUptime = false, isMinimized = false }: HarnessProps) {
  const { videoRef } = useMultiNookPlayer({
    streamUrl,
    streamId: 'tile-1',
    volume: 1,
    muted: true,
    isMinimized,
    startedAt,
    hideUptime,
  });
  return <video ref={videoRef} />;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-10T12:05:30Z'));
  mocks.reset();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useMultiNookPlayer uptime control', () => {
  it('injects uptime before LIVE, updates on tileTicker, toggles on fullscreen, survives streamUrl change, and cleans up on unmount', async () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);

    await act(async () => {
      root.render(
        <Harness
          streamUrl="http://localhost:9000/tile-1.m3u8?v=1&ll=1"
          startedAt="2026-12-10T12:00:00Z"
          hideUptime={false}
        />,
      );
    });

    await act(async () => {
      mocks.emitHls('hlsManifestParsed');
    });

    const container = mocks.getPlyrContainer()!;
    const uptime = container.querySelector('[data-streamnook-uptime]') as HTMLSpanElement | null;
    const liveBtn = container.querySelector('[data-streamnook-live]') as HTMLButtonElement | null;
    expect(uptime).not.toBeNull();
    expect(liveBtn).not.toBeNull();
    expect(uptime!.nextElementSibling).toBe(liveBtn);
    expect(uptime!.className).toContain('plyr__controls__item');
    expect(uptime!.className).toContain('plyr__time');
    expect(uptime!.className).toContain('sn-live-uptime');
    expect(uptime!.getAttribute('aria-label')).toBe('Stream uptime');
    expect(uptime!.hidden).toBe(false);
    expect(uptime!.textContent).toBe('5:30');

    vi.setSystemTime(new Date('2026-12-10T12:05:35Z'));
    act(() => {
      mocks.triggerTick();
    });
    expect(uptime!.textContent).toBe('5:35');

    await act(async () => {
      root.render(
        <Harness
          streamUrl="http://localhost:9000/tile-1.m3u8?v=1&ll=1"
          startedAt="2026-12-10T12:00:00Z"
          hideUptime={true}
        />,
      );
    });
    expect(uptime!.hidden).toBe(true);
    expect(uptime!.textContent).toBe('');

    const player = mocks.getPlyr()!;
    act(() => {
      player.fullscreen.active = true;
      mocks.emitPlyr('enterfullscreen');
    });
    expect(uptime!.hidden).toBe(false);
    expect(uptime!.textContent).toBe('5:35');

    act(() => {
      player.fullscreen.active = false;
      mocks.emitPlyr('exitfullscreen');
    });
    expect(uptime!.hidden).toBe(true);

    await act(async () => {
      root.render(
        <Harness
          streamUrl="http://localhost:9000/tile-1.m3u8?v=2&ll=1"
          startedAt="2026-12-10T12:00:00Z"
          hideUptime={false}
        />,
      );
    });
    expect(container.querySelector('[data-streamnook-uptime]')).toBe(uptime);
    expect(uptime!.isConnected).toBe(true);
    expect(uptime!.hidden).toBe(false);
    expect(uptime!.textContent).toBe('5:35');

    await act(async () => {
      root.unmount();
    });
    expect(uptime!.isConnected).toBe(false);
    host.remove();
  });
});
