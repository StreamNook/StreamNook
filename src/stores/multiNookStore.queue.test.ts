/**
 * Unit tests for MultiNook Stream Queue in-place replacement, inFlightStarts Map
 * serialization, post-await race guards, and key-space matching in playNow.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { MultiNookLayout, MultiNookSlot, TwitchStream } from '../types';

const invoke = vi.fn();
vi.mock('@tauri-apps/api/core', () => ({ invoke: (...a: unknown[]) => invoke(...a) }));
vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(() => Promise.resolve(() => {})),
}));

const patchSettings = vi.fn().mockResolvedValue(undefined);
vi.mock('../utils/settingsBroadcast', () => ({ patchSettings: (...a: unknown[]) => patchSettings(...a) }));

const appState: {
  settings: { multi_nook_layout?: MultiNookLayout; video_player?: { volume?: number } };
  streamUrl: string | null;
  isHomeActive: boolean;
  isBooting: boolean;
  addToast: ReturnType<typeof vi.fn>;
  toggleHome: ReturnType<typeof vi.fn>;
  startStream: ReturnType<typeof vi.fn>;
} = {
  settings: {},
  streamUrl: null,
  isHomeActive: false,
  isBooting: false,
  addToast: vi.fn(),
  toggleHome: vi.fn(() => {
    appState.isHomeActive = !appState.isHomeActive;
  }),
  startStream: vi.fn().mockResolvedValue(undefined),
};

vi.mock('./AppStore', () => ({
  useAppStore: Object.assign(vi.fn(), {
    getState: () => appState,
    setState: vi.fn((fn: unknown) => {
      if (typeof fn === 'function') Object.assign(appState, (fn as (s: typeof appState) => Partial<typeof appState>)(appState));
      else Object.assign(appState, fn);
    }),
    subscribe: vi.fn(),
  }),
  registerMultiNookExitHook: vi.fn(),
  registerMultiNookActiveHook: vi.fn(),
}));

import { usemultiNookStore } from './multiNookStore';
import { useStreamQueueStore } from './streamQueueStore';

function makeSlot(id: string, over: Partial<MultiNookSlot> = {}): MultiNookSlot {
  return {
    id,
    channelLogin: id,
    channelName: id,
    streamUrl: `http://127.0.0.1:4100/${id}.m3u8`,
    volume: 0.7,
    muted: false,
    isFocused: false,
    ...over,
  };
}

function makeStream(over: Partial<TwitchStream> = {}): TwitchStream {
  return {
    id: '2',
    user_id: '202',
    user_name: 'Tarik',
    user_login: 'tarik',
    title: 'Ranked',
    viewer_count: 12000,
    game_name: 'VALORANT',
    thumbnail_url: '',
    started_at: '2026-12-10T01:00:00Z',
    is_live: true,
    ...over,
  };
}

beforeEach(() => {
  invoke.mockReset();
  invoke.mockResolvedValue('http://127.0.0.1:4100/new.m3u8');
  patchSettings.mockReset().mockResolvedValue(undefined);
  appState.isHomeActive = false;
  appState.addToast.mockReset();
  appState.toggleHome.mockClear();
  appState.startStream.mockReset().mockResolvedValue(undefined);
  appState.settings = {
    multi_nook_layout: { mode: 'grid', strip_share: 0.25, small_quality_cap: null },
    video_player: { volume: 0.75 },
  };
  usemultiNookStore.setState({
    isMultiNookActive: true,
    slots: [],
    maximizedSlotId: null,
    activeChatChannelId: null,
    isAllMuted: false,
    isChatPinned: false,
  });
  useStreamQueueStore.setState({
    items: [],
    advance_on_offline: true,
    advance_on_category_change: true,
    skip_offline: true,
    statusByKey: {},
    loadingStatus: false,
    isOpen: false,
  });
});

describe('MultiNook Stream Queue replacement & serialization', () => {
  it('replaces a slot in place preserving id, volume, mute, focus and updating activeChatChannelId', async () => {
    const oldSlot = makeSlot('cell-1', {
      channelLogin: 'shroud',
      channelId: '101',
      volume: 0.42,
      muted: true,
      heldMuted: true,
      isFocused: true,
      offline: true,
      quality: '720p60',
    });
    const sibling = makeSlot('cell-2', { channelLogin: 'xqc', provider: 'kick' });
    usemultiNookStore.setState({
      slots: [oldSlot, sibling],
      activeChatChannelId: 'twitch:shroud',
    });

    const next = makeStream({ user_login: 'tarik', user_id: '202', user_name: 'Tarik' });
    await usemultiNookStore.getState().replaceSlotInPlace('cell-1', next);

    const state = usemultiNookStore.getState();
    expect(state.slots.map((s) => s.id)).toEqual(['cell-1', 'cell-2']);
    const replaced = state.slots[0];
    expect(replaced.channelLogin).toBe('tarik');
    expect(replaced.volume).toBe(0.42);
    expect(replaced.muted).toBe(true);
    expect(replaced.heldMuted).toBe(true);
    expect(replaced.isFocused).toBe(true);
    expect(replaced.offline).toBeUndefined();
    expect(replaced.quality).toBeUndefined();
    expect(state.activeChatChannelId).toBe('twitch:tarik');

    const stopIdx = invoke.mock.calls.findIndex((c) => c[0] === 'stop_multi_nook');
    const startIdx = invoke.mock.calls.findIndex((c) => c[0] === 'start_multi_nook');
    expect(stopIdx).toBeGreaterThanOrEqual(0);
    expect(startIdx).toBeGreaterThan(stopIdx);
  });

  it('guards post-await race by restoring popped stream to front of queue if slot vanished', async () => {
    const slot = makeSlot('cell-1', { channelLogin: 'shroud' });
    usemultiNookStore.setState({ slots: [slot] });
    useStreamQueueStore.setState({
      items: [{ provider: 'twitch', login: 'tarik', userName: 'Tarik' }],
    });

    const popped = makeStream({ user_login: 'tarik' });
    let resolvePop!: (val: TwitchStream | null) => void;
    invoke.mockImplementation((cmd: string) => {
      if (cmd === 'stream_queue_pop_next') {
        return new Promise<TwitchStream | null>((r) => {
          resolvePop = r;
        });
      }
      return Promise.resolve(null);
    });

    const pending = usemultiNookStore.getState().advanceSlotFromQueue('cell-1', 'offline');
    usemultiNookStore.setState({ slots: [] });
    resolvePop(popped);
    await pending;

    expect(invoke).toHaveBeenCalledWith('stream_queue_add', {
      item: expect.objectContaining({ provider: 'twitch', login: 'tarik' }),
      prepend: true,
    });
  });

  it('serializes inFlightStarts by slotKey so a late start for channel A never overwrites replacement B', async () => {
    const slotA = makeSlot('cell-1', { channelLogin: 'alpha', streamUrl: undefined, loadError: false });
    usemultiNookStore.setState({ slots: [slotA] });

    let resolveStartA!: (url: string) => void;
    invoke.mockImplementation((cmd: string, args?: { url?: string }) => {
      if (cmd === 'start_multi_nook' && args?.url?.includes('alpha')) {
        return new Promise<string>((r) => {
          resolveStartA = r;
        });
      }
      if (cmd === 'start_multi_nook' && args?.url?.includes('beta')) {
        return Promise.resolve('http://127.0.0.1:4100/beta.m3u8');
      }
      return Promise.resolve(null);
    });

    const loadA = usemultiNookStore.getState().batchLoadMissingStreams();
    await vi.waitFor(() => expect(resolveStartA).toBeTypeOf('function'));

    usemultiNookStore.setState({
      slots: [makeSlot('cell-1', { channelLogin: 'beta', streamUrl: undefined, loadError: false })],
    });

    resolveStartA('http://127.0.0.1:4100/alpha.m3u8');
    await loadA;

    await vi.waitFor(() => {
      expect(usemultiNookStore.getState().slots[0].streamUrl).toBe('http://127.0.0.1:4100/beta.m3u8');
    });
    expect(invoke).toHaveBeenCalledWith('stop_multi_nook', { streamId: 'cell-1' });
  });

  it('matches bare Twitch forceKey against slotKey, clears other maximized tile, and focuses existing slot in playNow', async () => {
    const slotA = makeSlot('cell-1', { channelLogin: 'alpha', isFocused: true });
    const slotB = makeSlot('cell-2', { channelLogin: 'shroud', isMinimized: true, isFocused: false });
    usemultiNookStore.setState({
      isMultiNookActive: true,
      slots: [slotA, slotB],
      maximizedSlotId: 'cell-1',
    });

    invoke.mockResolvedValue(null);
    await useStreamQueueStore.getState().playNow({ provider: 'twitch', login: 'shroud', userName: 'Shroud' });

    const state = usemultiNookStore.getState();
    expect(invoke).toHaveBeenCalledWith('stream_queue_remove', {
      provider: 'twitch',
      login: 'shroud',
      userId: null,
    });
    expect(state.maximizedSlotId).toBeNull();
    const updatedB = state.slots.find((s) => s.id === 'cell-2')!;
    expect(updatedB.isMinimized).toBe(false);
    expect(updatedB.isFocused).toBe(true);
    expect(appState.startStream).not.toHaveBeenCalled();
  });

  it('falls back to popInSlot when focusPopoutSlot returns false (limit_reached)', async () => {
    const popped = makeSlot('cell-1', { channelLogin: 'shroud', poppedOut: true, isFocused: false });
    usemultiNookStore.setState({ isMultiNookActive: true, slots: [popped] });

    invoke.mockImplementation((cmd: string) => {
      if (cmd === 'open_nook_popout_window') return Promise.resolve('limit_reached');
      return Promise.resolve(null);
    });

    await useStreamQueueStore.getState().playNow({ provider: 'twitch', login: 'shroud' });

    expect(invoke).toHaveBeenCalledWith('close_nook_popout_window', { slotId: 'cell-1' });
    expect(usemultiNookStore.getState().slots[0].poppedOut).toBe(false);
  });

  it('pins original oldGame during the 2s category debounce so A -> B -> A cancels instead of advancing', async () => {
    vi.useFakeTimers();
    try {
      const slot = makeSlot('cell-1', {
        channelLogin: 'shroud',
        gameName: 'VALORANT',
        offline: false,
      });
      usemultiNookStore.setState({ isMultiNookActive: true, slots: [slot] });
      useStreamQueueStore.setState({
        items: [{ provider: 'twitch', login: 'tarik', userName: 'Tarik' }],
        advance_on_category_change: true,
      });

      usemultiNookStore.getState().patchSlotMeta('cell-1', { gameName: 'Just Chatting' });
      vi.advanceTimersByTime(500);
      usemultiNookStore.getState().patchSlotMeta('cell-1', { gameName: 'VALORANT' });
      vi.advanceTimersByTime(2500);
      await Promise.resolve();

      expect(invoke).not.toHaveBeenCalledWith('stream_queue_pop_next', expect.anything());
      expect(usemultiNookStore.getState().slots[0].channelLogin).toBe('shroud');
      expect(usemultiNookStore.getState().slots[0].gameName).toBe('VALORANT');
    } finally {
      vi.useRealTimers();
    }
  });
});
