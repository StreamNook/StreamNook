// @vitest-environment happy-dom
// Run with: npm test
//
// One media hold (D22) in render: useMediaHeld follows every part of the hold, and a MultiNook
// tile driven by the real useMultiNookPlayer (fake hls.js and Plyr) never saves a hold's mute as
// its own, starts muted when a hold turned on while it was being built, and still saves the
// viewer's own mute after a hold.

import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const fakes = vi.hoisted(() => {
  const platform = { main: true };
  // volumechange events the fake players queued. flush() delivers them as the browser does, in a
  // later task than the write, and each listener reads the player as it is then.
  const queued: Array<() => void> = [];
  // hls.js's event, error type and error detail names: each reads as its own key.
  const names = new Proxy({} as Record<string, string>, { get: (_target, key) => String(key) });

  class FakeHls {
    static supported = true;
    static last: FakeHls | null = null;
    static Events = names;
    static ErrorTypes = names;
    static ErrorDetails = names;
    static isSupported() {
      return FakeHls.supported;
    }
    config = {};
    latency = 0;
    liveSyncPosition = null;
    loadingEnabled = true;
    handlers = new Map<string, Array<(event: string, data: unknown) => void>>();
    constructor() {
      FakeHls.last = this;
    }
    on(event: string, fn: (event: string, data: unknown) => void) {
      this.handlers.set(event, [...(this.handlers.get(event) ?? []), fn]);
    }
    off() {}
    emit(event: string) {
      for (const fn of this.handlers.get(event) ?? []) fn(event, {});
    }
    loadSource() {}
    attachMedia() {}
    startLoad() {}
    stopLoad() {}
    recoverMediaError() {}
    destroy() {}
  }

  // Plyr over the real <video>: a write queues a volumechange only when the value really changes
  // (HTML spec), and a volume above zero unmutes a muted player, as Plyr's own setter does.
  class FakePlyr {
    static all: FakePlyr[] = [];
    media: HTMLVideoElement;
    fullscreen = { active: false };
    elements = {};
    handlers = new Map<string, Array<() => void>>();
    constructor(media: HTMLVideoElement, options: { muted?: boolean }) {
      this.media = media;
      FakePlyr.all.push(this);
      this.muted = !!options.muted;
    }
    on(event: string, fn: () => void) {
      this.handlers.set(event, [...(this.handlers.get(event) ?? []), fn]);
    }
    get muted() {
      return this.media.muted;
    }
    set muted(value: boolean) {
      if (this.media.muted === value) return;
      this.media.muted = value;
      this.changed();
    }
    get volume() {
      return this.media.volume;
    }
    set volume(value: number) {
      if (this.media.volume !== value) {
        this.media.volume = value;
        this.changed();
      }
      if (this.muted && value > 0) this.muted = false;
    }
    destroy() {}
    changed() {
      queued.push(() => {
        for (const fn of this.handlers.get('volumechange') ?? []) fn();
      });
    }
  }

  return { platform, queued, FakeHls, FakePlyr };
});

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => null) }));
vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async () => () => {}),
  emit: vi.fn(async () => {}),
}));
// happy-dom's user agent follows the host, so the platform flags are explicit.
vi.mock('./platform', () => ({
  IS_MOBILE: false,
  IS_ANDROID: false,
  IS_MAC: false,
  IS_LINUX: false,
  IS_WEBKITGTK: false,
  IS_MAIN_WINDOW: true,
  isMainWindow: () => fakes.platform.main,
}));
vi.mock('hls.js', () => ({ default: fakes.FakeHls }));
vi.mock('plyr', () => ({ default: fakes.FakePlyr }));
// The tile's helpers that start clocks or reach the window: inert here.
vi.mock('./windowFullscreen', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./windowFullscreen')>()),
  claimPlayerFullscreen: () => {},
  handOffPlayerFullscreen: () => {},
  syncTauriWindowFullscreen: async () => {},
}));
vi.mock('./liveLatencyGovernor', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./liveLatencyGovernor')>()),
  startLatencyGovernor: () => () => {},
}));
vi.mock('../components/multi-nook/tileTicker', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../components/multi-nook/tileTicker')>()),
  onTileTick: () => () => {},
}));
vi.mock('../components/multi-nook/tileSync', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../components/multi-nook/tileSync')>()),
  alignTile: () => {},
  isSynced: () => false,
  registerSyncTile: () => () => {},
  syncDelayFor: () => null,
}));

import { useAppStore } from '../stores/AppStore';
import { useClipSessionStore, type ClipSessionView } from '../stores/clipSessionStore';
import { usemultiNookStore } from '../stores/multiNookStore';
import { useMultiNookPlayer } from '../components/multi-nook/useMultiNookPlayer';
import { useMediaHeld } from './mediaHold';
import type { MultiNookSlot } from '../types';

const STREAM_URL = 'https://relay.test/tile-a.m3u8';
const CLIP_URL = 'https://clips.test/a.mp4';

let host: HTMLElement;
let root: Root;
let restore: Array<() => void> = [];

const editor = (open: boolean) =>
  act(() => {
    useClipSessionStore.setState({ state: { rev: 1, view: open ? ({} as ClipSessionView) : null, finishing: 0 } });
  });

const flush = () =>
  act(() => {
    for (let next = fakes.queued.shift(); next; next = fakes.queued.shift()) next();
  });

function slot(): MultiNookSlot {
  const s = usemultiNookStore.getState().slots[0];
  if (!s) throw new Error('no tile in the store');
  return s;
}

function player() {
  const p = fakes.FakePlyr.all[fakes.FakePlyr.all.length - 1];
  if (!p) throw new Error('the tile built no player');
  return p;
}

function video(): HTMLVideoElement {
  const v = host.querySelector('video');
  if (!v) throw new Error('no video element');
  return v;
}

/** A tile as MultiNookCell mounts it: the tile's own mute, mute-all and the hold ORed into the
 *  player's mute. The clip editor stands for the hold here (it held tiles before D22 too). */
function Tile() {
  const s = usemultiNookStore((st) => st.slots[0]);
  const isAllMuted = usemultiNookStore((st) => st.isAllMuted);
  const editorOpen = useClipSessionStore((st) => st.state.view !== null);
  const { videoRef } = useMultiNookPlayer({
    streamUrl: STREAM_URL,
    streamId: 'a',
    volume: s?.volume ?? 1,
    muted: (s?.muted ?? false) || isAllMuted || editorOpen,
    isMinimized: false,
  });
  return <video ref={videoRef} />;
}

async function mount(path: 'hls' | 'native') {
  fakes.FakeHls.supported = path === 'hls';
  if (path === 'native') {
    const spy = vi.spyOn(HTMLMediaElement.prototype, 'canPlayType').mockReturnValue('maybe');
    restore.push(() => spy.mockRestore());
  }
  await act(async () => {
    root.render(<Tile />);
  });
}

/** The player build: MANIFEST_PARSED on the hls.js path, the native player's metadata on Safari's. */
function build(path: 'hls' | 'native') {
  act(() => {
    if (path === 'native') {
      video().dispatchEvent(new Event('loadedmetadata'));
      return;
    }
    const hls = fakes.FakeHls.last;
    if (!hls) throw new Error('the tile made no hls.js instance');
    hls.emit('MANIFEST_PARSED');
  });
}

beforeEach(() => {
  fakes.platform.main = true;
  fakes.queued.length = 0;
  fakes.FakePlyr.all.length = 0;
  fakes.FakeHls.last = null;
  fakes.FakeHls.supported = true;
  // The store's settings arrive from Rust at boot; the tile's build reads the player settings.
  const base = useAppStore.getState().settings;
  useAppStore.setState({
    clipModal: null,
    recapAudioHeld: false,
    settings: { ...base, video_player: { ...base.video_player, volume: 1, muted: false } },
  });
  useClipSessionStore.setState({ state: { rev: 0, view: null, finishing: 0 } });
  usemultiNookStore.setState({
    slots: [{ id: 'a', channelLogin: 'a', volume: 1, muted: false, isFocused: false, streamUrl: STREAM_URL }],
    isAllMuted: false,
  });
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  for (const undo of restore) undo();
  restore = [];
});

describe('useMediaHeld', () => {
  function Probe() {
    return <span>{useMediaHeld() ? 'held' : 'free'}</span>;
  }

  it('follows the clip modal, the clip editor (main window only) and the Recap video', async () => {
    await act(async () => {
      root.render(<Probe />);
    });
    expect(host.textContent).toBe('free');
    act(() => useAppStore.setState({ clipModal: { url: CLIP_URL, info: {} as never } }));
    expect(host.textContent).toBe('held');
    act(() => useAppStore.setState({ clipModal: { url: CLIP_URL, info: {} as never, shareOnly: true } }));
    expect(host.textContent).toBe('free');
    act(() => useAppStore.setState({ clipModal: null }));
    editor(true);
    expect(host.textContent).toBe('held');
    editor(false);
    fakes.platform.main = false;
    editor(true);
    expect(host.textContent).toBe('free');
    editor(false);
    act(() => useAppStore.setState({ recapAudioHeld: true }));
    expect(host.textContent).toBe('held');
    act(() => useAppStore.setState({ recapAudioHeld: false }));
    expect(host.textContent).toBe('free');
  });
});

describe.each(['hls', 'native'] as const)('a MultiNook tile on the %s player', (path) => {
  it('keeps slot.muted false through a hold on and off', async () => {
    await mount(path);
    build(path);
    flush();
    editor(true);
    flush();
    expect(player().muted).toBe(true);
    editor(false);
    flush();
    expect(slot().muted).toBe(false);
    expect(slot().heldMuted).toBeUndefined();
    expect(player().muted).toBe(false);
  });

  it('starts muted when a hold turned on after its build began (V5-m1)', async () => {
    await mount(path);
    editor(true);
    build(path);
    flush();
    expect(player().muted).toBe(true);
    editor(false);
    flush();
    expect(player().muted).toBe(false);
    expect(slot().muted).toBe(false);
  });

  it('saves the viewer\'s own mute after a hold on and off, with heldMuted', async () => {
    await mount(path);
    build(path);
    flush();
    editor(true);
    flush();
    editor(false);
    flush();
    expect(player().muted).toBe(false);
    act(() => {
      player().muted = true;
    });
    flush();
    expect(slot()).toMatchObject({ muted: true, heldMuted: true });
  });

  it('saves a hands-on mute right after the build at volume 1, with heldMuted (X4-M2)', async () => {
    await mount(path);
    build(path);
    expect(fakes.queued).toHaveLength(0); // the build wrote the values already there: no event
    act(() => {
      player().muted = true;
    });
    flush();
    expect(slot()).toMatchObject({ muted: true, heldMuted: true });
  });
});
