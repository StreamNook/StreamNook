/**
 * Unit tests for MultiNook standalone stream popout state, quality cap
 * uncapping, audio independence, centralized seed sync, and teardown hooks.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { MultiNookLayout, MultiNookSlot } from '../types';

const invoke = vi.fn();
vi.mock('@tauri-apps/api/core', () => ({ invoke: (...a: unknown[]) => invoke(...a) }));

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
  toggleHome: vi.fn(),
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

import { isGridVisible, usemultiNookStore, wantedCap } from './multiNookStore';

function makeSlot(id: string, over: Partial<MultiNookSlot> = {}): MultiNookSlot {
  return {
    id,
    channelLogin: id,
    channelName: id,
    streamUrl: `http://127.0.0.1:4100/${id}.m3u8`,
    volume: 0.8,
    muted: false,
    isFocused: false,
    ...over,
  };
}

const byId = (id: string) => usemultiNookStore.getState().slots.find((s) => s.id === id)!;

beforeEach(() => {
  invoke.mockReset();
  invoke.mockResolvedValue('opened');
  patchSettings.mockReset();
  patchSettings.mockResolvedValue(undefined);
  appState.addToast.mockReset();
  appState.toggleHome.mockReset();
  appState.startStream.mockReset();
  appState.startStream.mockResolvedValue(undefined);
  appState.settings = {
    multi_nook_layout: { mode: 'main_row', strip_share: 0.25, small_quality_cap: 480 },
    video_player: { volume: 0.75 },
  };
  usemultiNookStore.setState({
    isMultiNookActive: true,
    slots: [],
    maximizedSlotId: null,
    activeChatChannelId: null,
    isAllMuted: false,
    isChatPinned: false,
    activePresetId: null,
  });
});

describe('isGridVisible and wantedCap', () => {
  it('excludes both minimized and popped-out slots from the grid', () => {
    expect(isGridVisible(makeSlot('a'))).toBe(true);
    expect(isGridVisible(makeSlot('b', { isMinimized: true }))).toBe(false);
    expect(isGridVisible(makeSlot('c', { poppedOut: true }))).toBe(false);
  });

  it('never caps a popped-out stream and promotes the next visible slot to main', () => {
    const a = makeSlot('a', { poppedOut: true });
    const b = makeSlot('b');
    const c = makeSlot('c');
    const slots = [a, b, c];

    expect(wantedCap(a, slots, null)).toBeNull();
    expect(wantedCap(b, slots, null)).toBeNull();
    expect(wantedCap(c, slots, null)).toBe(480);

    const d = makeSlot('d', { poppedOut: true });
    expect(wantedCap(d, [b, c, d], null)).toBeNull();
  });
});

describe('popOutSlot and popInSlot lifecycle', () => {
  it('opens popout window, clears focus and dock state, unmutes grid siblings, and skips pre-open sync', async () => {
    usemultiNookStore.setState({
      slots: [
        makeSlot('s1', { isFocused: true, muted: false, volume: 0.65 }),
        makeSlot('s2', { muted: true }),
        makeSlot('s3', { muted: true, heldMuted: true }),
      ],
      maximizedSlotId: 's1',
    });

    await usemultiNookStore.getState().popOutSlot('s1');

    expect(byId('s1').poppedOut).toBe(true);
    expect(byId('s1').isFocused).toBe(false);
    expect(byId('s1').isMinimized).toBe(false);
    expect(byId('s1').muted).toBe(false);
    expect(byId('s2').muted).toBe(false);
    expect(byId('s3').muted).toBe(true);
    expect(usemultiNookStore.getState().maximizedSlotId).toBeNull();

    const openCalls = invoke.mock.calls.filter(([cmd]) => cmd === 'open_nook_popout_window');
    const syncCalls = invoke.mock.calls.filter(([cmd]) => cmd === 'sync_nook_popout_seed');
    expect(openCalls).toHaveLength(1);
    expect(syncCalls).toHaveLength(0);
  });

  it('allows popping out a docked tile cleanly', async () => {
    usemultiNookStore.setState({
      slots: [makeSlot('docked', { isMinimized: true, muted: true })],
    });

    await usemultiNookStore.getState().popOutSlot('docked');

    expect(byId('docked').poppedOut).toBe(true);
    expect(byId('docked').isMinimized).toBe(false);
    expect(byId('docked').muted).toBe(false);
  });

  it('rejects a 9th popout before mutating state or invoking Rust', async () => {
    const popped = Array.from({ length: 8 }, (_, i) => makeSlot(`p${i}`, { poppedOut: true }));
    const ninth = makeSlot('p8', { isFocused: true, muted: false });
    usemultiNookStore.setState({ slots: [...popped, ninth] });

    await usemultiNookStore.getState().popOutSlot('p8');

    expect(byId('p8').poppedOut).toBeFalsy();
    expect(byId('p8').isFocused).toBe(true);
    expect(invoke).not.toHaveBeenCalledWith('open_nook_popout_window', expect.anything());
    expect(appState.addToast).toHaveBeenCalledWith('Up to 8 streams can be popped out at once', 'info');
  });

  it('reverts poppedOut when Rust returns limit_reached or throws', async () => {
    usemultiNookStore.setState({ slots: [makeSlot('s1'), makeSlot('s2')] });

    invoke.mockResolvedValueOnce('limit_reached');
    await usemultiNookStore.getState().popOutSlot('s1');
    expect(byId('s1').poppedOut).toBe(false);
    expect(appState.addToast).toHaveBeenCalledWith('Up to 8 streams can be popped out at once', 'info');

    invoke.mockRejectedValueOnce(new Error('window build failed'));
    await usemultiNookStore.getState().popOutSlot('s2');
    expect(byId('s2').poppedOut).toBe(false);
    expect(appState.addToast).toHaveBeenCalledWith('Could not open stream window', 'error');
  });

  it('re-applies focus-mute on popout rollback when another visible tile is focused', async () => {
    usemultiNookStore.setState({
      slots: [
        makeSlot('focused', { isFocused: true, muted: false }),
        makeSlot('s1', { isFocused: false, muted: true }),
        makeSlot('s2', { isFocused: false, muted: true }),
      ],
    });

    invoke.mockResolvedValueOnce('limit_reached');
    await usemultiNookStore.getState().popOutSlot('s1');
    expect(byId('s1').poppedOut).toBe(false);
    expect(byId('s1').muted).toBe(true);

    invoke.mockRejectedValueOnce(new Error('window build failed'));
    await usemultiNookStore.getState().popOutSlot('s2');
    expect(byId('s2').poppedOut).toBe(false);
    expect(byId('s2').muted).toBe(true);
  });

  it('guards in-flight popouts against rapid duplicate calls', async () => {
    let finishOpen: (v: 'opened') => void = () => {};
    invoke.mockImplementation((cmd: string) => {
      if (cmd === 'open_nook_popout_window') {
        return new Promise<'opened'>((resolve) => {
          finishOpen = resolve;
        });
      }
      return Promise.resolve(undefined);
    });
    usemultiNookStore.setState({ slots: [makeSlot('s1')] });

    const first = usemultiNookStore.getState().popOutSlot('s1');
    const second = usemultiNookStore.getState().popOutSlot('s1');
    finishOpen('opened');
    await Promise.all([first, second]);

    expect(invoke.mock.calls.filter(([cmd]) => cmd === 'open_nook_popout_window')).toHaveLength(1);
  });

  it('waits for nook-popout-closed when close_nook_popout_window returns true and marks popped in immediately when false', async () => {
    usemultiNookStore.setState({
      slots: [makeSlot('s1', { poppedOut: true }), makeSlot('s2', { isFocused: true, muted: false })],
    });

    invoke.mockResolvedValueOnce(true);
    await usemultiNookStore.getState().popInSlot('s1');
    expect(byId('s1').poppedOut).toBe(true);

    usemultiNookStore.getState().markSlotPoppedIn('s1');
    expect(byId('s1').poppedOut).toBe(false);
    expect(byId('s1').muted).toBe(true);

    usemultiNookStore.setState({
      slots: [makeSlot('s1', { poppedOut: true, heldMuted: undefined }), makeSlot('s2', { isFocused: false })],
    });
    invoke.mockResolvedValueOnce(false);
    await usemultiNookStore.getState().popInSlot('s1');
    expect(byId('s1').poppedOut).toBe(false);
    expect(byId('s1').muted).toBe(false);
  });
});

describe('centralized seed sync and popout audio', () => {
  it('syncs non-audio changes after baseline and ignores applyPopoutAudio without saving slots', async () => {
    usemultiNookStore.setState({ slots: [makeSlot('s1', { title: 'Initial' })] });
    await usemultiNookStore.getState().popOutSlot('s1');
    invoke.mockClear();
    patchSettings.mockClear();

    usemultiNookStore.getState().patchSlotMeta('s1', { title: 'Updated Title', gameName: 'Just Chatting' });
    expect(invoke.mock.calls.filter(([cmd]) => cmd === 'sync_nook_popout_seed')).toHaveLength(1);

    invoke.mockClear();
    usemultiNookStore.getState().applyPopoutAudio('s1', 0.42, true);
    expect(byId('s1').volume).toBe(0.42);
    expect(byId('s1').muted).toBe(true);
    expect(byId('s1').heldMuted).toBe(true);
    expect(invoke.mock.calls.filter(([cmd]) => cmd === 'sync_nook_popout_seed')).toHaveLength(0);
    expect(patchSettings).not.toHaveBeenCalled();

    usemultiNookStore.getState().toggleAllMuted();
    expect(invoke.mock.calls.filter(([cmd]) => cmd === 'sync_nook_popout_seed')).toHaveLength(1);
  });
});

describe('audio independence and stage guards', () => {
  it('keeps popped-out audio untouched across all 6 mutators and blocks docking/maximizing/making main', async () => {
    usemultiNookStore.setState({
      slots: [
        makeSlot('pop', { poppedOut: true, muted: false, isFocused: false, volume: 0.7 }),
        makeSlot('v1', { isFocused: true, muted: false }),
        makeSlot('v2', { isFocused: false, muted: true }),
        makeSlot('d1', { isMinimized: true, muted: true }),
      ],
    });

    usemultiNookStore.getState().dockSlot('pop');
    expect(byId('pop').isMinimized).toBeFalsy();

    usemultiNookStore.getState().toggleMaximizeSlot('pop');
    expect(usemultiNookStore.getState().maximizedSlotId).toBeNull();

    usemultiNookStore.getState().makeMainSlot('pop');
    expect(byId('pop').muted).toBe(false);

    usemultiNookStore.getState().toggleFocusSlot('v2');
    expect(byId('pop').muted).toBe(false);
    expect(byId('pop').isFocused).toBe(false);

    usemultiNookStore.getState().makeMainSlot('v2');
    expect(byId('pop').muted).toBe(false);

    usemultiNookStore.getState().toggleMaximizeSlot('v2');
    expect(byId('pop').muted).toBe(false);

    usemultiNookStore.getState().swapDockedSlot('d1');
    expect(byId('pop').muted).toBe(false);

    usemultiNookStore.getState().dockSlot('d1');
    expect(byId('pop').muted).toBe(false);

    await usemultiNookStore.getState().removeSlot('v1');
    expect(byId('pop').muted).toBe(false);
  });
});

describe('teardown and persistence', () => {
  it('closes popouts only on replace presets, not append', async () => {
    usemultiNookStore.setState({ slots: [makeSlot('s1', { poppedOut: true })] });
    invoke.mockClear();

    await usemultiNookStore
      .getState()
      .loadPresetChannels([{ channelLogin: 'newchan' }], 'append');
    expect(invoke).not.toHaveBeenCalledWith('close_all_nook_popout_windows');

    invoke.mockClear();
    await usemultiNookStore
      .getState()
      .loadPresetChannels([{ channelLogin: 'otherchan' }], 'replace', 'preset-1');
    expect(invoke).toHaveBeenCalledWith('close_all_nook_popout_windows');
  });

  it('closes single popout on removeSlot and all popouts on clearAllSlots and toggleMultiNook exit', async () => {
    usemultiNookStore.setState({ slots: [makeSlot('s1', { poppedOut: true }), makeSlot('s2', { poppedOut: true })] });
    invoke.mockClear();

    await usemultiNookStore.getState().removeSlot('s1');
    expect(invoke).toHaveBeenCalledWith('close_nook_popout_window', { slotId: 's1' });

    invoke.mockClear();
    await usemultiNookStore.getState().clearAllSlots();
    expect(invoke).toHaveBeenCalledWith('close_all_nook_popout_windows');

    usemultiNookStore.setState({ isMultiNookActive: true, slots: [makeSlot('s3', { poppedOut: true })] });
    invoke.mockClear();
    await usemultiNookStore.getState().toggleMultiNook();
    expect(invoke).toHaveBeenCalledWith('close_all_nook_popout_windows');
  });

  it('strips ephemeral poppedOut when persisting slots', async () => {
    usemultiNookStore.setState({ slots: [makeSlot('s1', { poppedOut: true })] });
    await usemultiNookStore.getState().saveSlots();

    const saved = patchSettings.mock.calls.at(-1)?.[0]?.multi_nook_slots as MultiNookSlot[];
    expect(saved).toHaveLength(1);
    expect('poppedOut' in saved[0]).toBe(false);
  });
});
