// @vitest-environment happy-dom
import { act, StrictMode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const { state, mockClient } = vi.hoisted(() => {
  const listeners = new Set<() => void>();
  return {
    state: {
      isMobile: false,
      stillUrl: null as string | null,
      stillRequested: false,
      stillCalls: 0,
      addedScenes: 0,
    },
    mockClient: {
      listeners,
      reset() {
        state.isMobile = false;
        state.stillUrl = null;
        state.stillRequested = false;
        state.stillCalls = 0;
        state.addedScenes = 0;
        listeners.clear();
      },
      publishStill(url: string) {
        state.stillUrl = url;
        for (const cb of listeners) cb();
      },
    },
  };
});

vi.mock('../utils/platform', () => ({
  get IS_MOBILE() {
    return state.isMobile;
  },
  IS_ANDROID: false,
  IS_MAC: false,
  IS_LINUX: false,
  IS_WEBKITGTK: false,
  IS_MAIN_WINDOW: true,
  isMainWindow: () => true,
}));

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => null) }));
vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async () => () => {}),
  emit: vi.fn(async () => {}),
}));
vi.mock('@tauri-apps/api/webviewWindow', () => ({
  getCurrentWebviewWindow: () => ({
    listen: vi.fn(async () => () => {}),
  }),
}));

vi.mock('../themes/nookmas/client', () => ({
  addScene: () => {
    state.addedScenes++;
    return { setSize() {}, setLive() {}, remove() {} };
  },
  reportNookFailure: () => {},
  requestStill: () => {
    if (state.stillRequested) return;
    state.stillRequested = true;
    state.stillCalls++;
  },
  subscribeNookStill: (cb: () => void) => {
    mockClient.listeners.add(cb);
    return () => mockClient.listeners.delete(cb);
  },
  getNookStill: () => state.stillUrl,
  isNookFailed: () => false,
}));

import type { Atmosphere } from '../services/atmospheres';
import { AtmosphereBackground } from './AtmosphereBackground';

const AURORA: Atmosphere = {
  id: 'aurora',
  name: 'Aurora',
  accent: '60, 245, 180',
  swatch: '#061033',
  baseColor: '#061033',
  layers: 'linear-gradient(#061033, #0c1a44)',
  motion: 'aurora',
  chatEdge: 'none',
};

const SNOWFALL: Atmosphere = {
  id: 'snowfall',
  name: 'Snowfall',
  accent: '232, 67, 83',
  swatch: '#0c0c10',
  baseColor: '#0c0c10',
  motion: 'aurora',
  chatEdge: 'none',
  kind: 'nookmas-scene',
};

describe('AtmosphereBackground nookmas-scene', () => {
  let host: HTMLElement;
  let root: Root;
  const origTransfer = HTMLCanvasElement.prototype.transferControlToOffscreen;

  beforeEach(() => {
    mockClient.reset();
    HTMLCanvasElement.prototype.transferControlToOffscreen = function () {
      return {} as OffscreenCanvas;
    };
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    HTMLCanvasElement.prototype.transferControlToOffscreen = origTransfer;
  });

  it('mounts live scene on desktop live profile and falls back to still on mobile', () => {
    state.isMobile = false;
    act(() => {
      root.render(<AtmosphereBackground atm={SNOWFALL} variant="profile" live />);
    });
    expect(state.addedScenes).toBe(1);
    expect(state.stillCalls).toBe(0);

    act(() => root.unmount());
    root = createRoot(host);
    mockClient.reset();
    state.isMobile = true;
    act(() => {
      root.render(<AtmosphereBackground atm={SNOWFALL} variant="profile" live />);
    });
    expect(state.addedScenes).toBe(0);
    expect(state.stillCalls).toBe(1);
  });

  it('requests still once under StrictMode without image, skips with image, updates on publish, and switches Aurora/Snowfall cleanly', () => {
    act(() => {
      root.render(
        <StrictMode>
          <AtmosphereBackground atm={SNOWFALL} variant="profile" />
        </StrictMode>,
      );
    });
    expect(state.stillCalls).toBe(1);

    act(() => {
      mockClient.publishStill('blob:nook-still');
    });
    expect(host.innerHTML).toContain('blob:nook-still');

    // With explicit image, never calls requestStill.
    act(() => root.unmount());
    root = createRoot(host);
    mockClient.reset();
    act(() => {
      root.render(
        <StrictMode>
          <AtmosphereBackground atm={{ ...SNOWFALL, image: 'https://cdn/still.png' }} variant="profile" />
        </StrictMode>,
      );
    });
    expect(state.stillCalls).toBe(0);
    expect(host.innerHTML).toContain('https://cdn/still.png');

    // Switching Aurora -> Snowfall -> Aurora on one root throws nothing.
    act(() => {
      root.render(<AtmosphereBackground atm={AURORA} variant="profile" />);
    });
    act(() => {
      root.render(<AtmosphereBackground atm={SNOWFALL} variant="profile" />);
    });
    act(() => {
      root.render(<AtmosphereBackground atm={AURORA} variant="profile" />);
    });
    expect(host.querySelector('.sn-aurora-1')).not.toBeNull();
  });
});
