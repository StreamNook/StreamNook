import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { MultiNookLayout, MultiNookSlot } from '../types';

// Rust is the other side of every call here; each test says what it answers.
const invoke = vi.fn();
vi.mock('@tauri-apps/api/core', () => ({ invoke: (...a: unknown[]) => invoke(...a) }));
const appState: { settings: { multi_nook_layout?: MultiNookLayout }; addToast: () => void; startStream: () => Promise<void>; isHomeActive: boolean; streamUrl: string | null } = {
  settings: {},
  addToast: vi.fn(),
  startStream: vi.fn().mockResolvedValue(undefined),
  isHomeActive: false,
  streamUrl: null,
};
vi.mock('./AppStore', () => ({
  useAppStore: Object.assign(vi.fn(), {
    getState: () => appState,
    setState: vi.fn((fn: Partial<typeof appState> | ((s: typeof appState) => Partial<typeof appState>)) =>
      Object.assign(appState, typeof fn === 'function' ? fn(appState) : fn),
    ),
    subscribe: vi.fn(),
  }),
  registerMultiNookExitHook: vi.fn(),
  registerMultiNookActiveHook: vi.fn(),
}));
vi.mock('../utils/settingsBroadcast', () => ({ patchSettings: vi.fn().mockResolvedValue(undefined) }));

import { usemultiNookStore } from './multiNookStore';

function slot(id: string, over: Partial<MultiNookSlot> = {}): MultiNookSlot {
  return { id, channelLogin: id, volume: 1, muted: true, isFocused: false, ...over };
}

function setLayout(layout: Partial<MultiNookLayout>) {
  appState.settings.multi_nook_layout = { mode: 'main_row', strip_share: 0.25, small_quality_cap: null, ...layout };
}

const ids = () => usemultiNookStore.getState().slots.map((s) => s.id);
const byId = (id: string) => usemultiNookStore.getState().slots.find((s) => s.id === id)!;

beforeEach(() => {
  invoke.mockReset();
  invoke.mockResolvedValue(undefined);
  appState.settings = {};
  usemultiNookStore.setState({ slots: [], maximizedSlotId: null, activeChatChannelId: null, isChatPinned: false });
});

describe('pinned chat', () => {
  const pinnedOn = (key: string) => {
    usemultiNookStore.setState({
      slots: [slot('a', { isFocused: true, muted: false }), slot('b'), slot('c', { isMinimized: true })],
      activeChatChannelId: key,
    });
    usemultiNookStore.getState().toggleChatPinned();
  };
  const chat = () => usemultiNookStore.getState().activeChatChannelId;

  it('stays put while focus moves, and sound still follows focus', () => {
    pinnedOn('twitch:a');
    const s = usemultiNookStore.getState();
    s.toggleFocusSlot('b');
    expect(chat()).toBe('twitch:a');
    expect(byId('b')).toMatchObject({ isFocused: true, muted: false });
    s.makeMainSlot('a');
    s.toggleMaximizeSlot('b');
    s.swapDockedSlot('c');
    expect(chat()).toBe('twitch:a');
  });

  it('follows focus again once unpinned', () => {
    pinnedOn('twitch:a');
    usemultiNookStore.getState().toggleChatPinned();
    usemultiNookStore.getState().toggleFocusSlot('b');
    expect(chat()).toBe('twitch:b');
  });

  it('drops the pin when the pinned channel leaves the grid', async () => {
    pinnedOn('twitch:b');
    await usemultiNookStore.getState().removeSlot('b');
    expect(usemultiNookStore.getState().isChatPinned).toBe(false);
    expect(chat()).toBe('twitch:a');
  });
});

describe('makeMainSlot', () => {
  it('swaps the tile into the main spot and moves sound and chat to it', () => {
    usemultiNookStore.setState({
      slots: [slot('a', { isFocused: true, muted: false }), slot('b'), slot('c'), slot('d')],
    });
    usemultiNookStore.getState().makeMainSlot('c');
    expect(ids()).toEqual(['c', 'b', 'a', 'd']);
    expect(byId('c')).toMatchObject({ isFocused: true, muted: false });
    expect(byId('a')).toMatchObject({ isFocused: false, muted: true });
    expect(usemultiNookStore.getState().activeChatChannelId).toBe('twitch:c');
  });

  it('skips a docked first tile: main is the first VISIBLE tile', () => {
    usemultiNookStore.setState({ slots: [slot('docked', { isMinimized: true }), slot('a'), slot('b')] });
    usemultiNookStore.getState().makeMainSlot('b');
    expect(ids()).toEqual(['docked', 'b', 'a']);
  });

  it('keeps the main tile focused when it is made main again', () => {
    usemultiNookStore.setState({ slots: [slot('a', { isFocused: true, muted: false }), slot('b')] });
    usemultiNookStore.getState().makeMainSlot('a');
    expect(byId('a')).toMatchObject({ isFocused: true, muted: false });
  });
});

describe('reconcileTileCaps', () => {
  const loaded = (id: string, over: Partial<MultiNookSlot> = {}) => slot(id, { streamUrl: `http://localhost/${id}`, ...over });

  it('does nothing without a cap', async () => {
    setLayout({ small_quality_cap: null });
    usemultiNookStore.setState({ slots: [loaded('a'), loaded('b')] });
    await usemultiNookStore.getState().reconcileTileCaps();
    expect(invoke).not.toHaveBeenCalled();
  });

  it('swaps small tiles in place and keeps their players', async () => {
    setLayout({ small_quality_cap: 480 });
    usemultiNookStore.setState({ slots: [loaded('a'), loaded('b'), loaded('c')] });
    invoke.mockImplementation(async (cmd: string) => (cmd === 'retier_multi_nook_tile' ? 'swapped' : undefined));
    await usemultiNookStore.getState().reconcileTileCaps();
    const retiered = invoke.mock.calls.filter(([c]) => c === 'retier_multi_nook_tile').map(([, a]) => a);
    expect(retiered.map((a) => a.streamId).sort()).toEqual(['b', 'c']);
    expect(retiered.every((a) => a.small === true)).toBe(true);
    expect(byId('b')).toMatchObject({ startedCap: 480, streamUrl: 'http://localhost/b' });
    expect(byId('a').startedCap ?? null).toBeNull();
    expect(invoke.mock.calls.some(([c]) => c === 'stop_multi_nook')).toBe(false);
  });

  it('restarts a tile Rust cannot swap, and one whose swap fails', async () => {
    setLayout({ small_quality_cap: 480 });
    usemultiNookStore.setState({ slots: [loaded('a'), loaded('b'), loaded('c')] });
    invoke.mockImplementation(async (cmd: string, a: { streamId: string }) => {
      if (cmd !== 'retier_multi_nook_tile') return undefined;
      if (a.streamId === 'b') return 'restart';
      throw new Error('resolve failed');
    });
    await usemultiNookStore.getState().reconcileTileCaps();
    const stopped = invoke.mock.calls.filter(([c]) => c === 'stop_multi_nook').map(([, a]) => a.streamId).sort();
    expect(stopped).toEqual(['b', 'c']);
    expect(byId('b').streamUrl).toBeUndefined();
    expect(byId('c').streamUrl).toBeUndefined();
    expect(byId('a').streamUrl).toBe('http://localhost/a');
  });

  it('lifts the cap from a tile that becomes main or is spotlighted', async () => {
    setLayout({ small_quality_cap: 480 });
    usemultiNookStore.setState({
      slots: [loaded('a', { startedCap: 480 }), loaded('b', { startedCap: 480 })],
      maximizedSlotId: 'b',
    });
    invoke.mockImplementation(async (cmd: string) => (cmd === 'retier_multi_nook_tile' ? 'swapped' : undefined));
    await usemultiNookStore.getState().reconcileTileCaps();
    const calls = invoke.mock.calls.filter(([c]) => c === 'retier_multi_nook_tile').map(([, a]) => [a.streamId, a.small]);
    expect(calls.sort()).toEqual([['a', false], ['b', false]]);
    expect(byId('a').startedCap).toBeNull();
    expect(byId('b').startedCap).toBeNull();
  });

  it('caps nothing in Grid', async () => {
    setLayout({ mode: 'grid', small_quality_cap: 480 });
    usemultiNookStore.setState({ slots: [loaded('a'), loaded('b')] });
    await usemultiNookStore.getState().reconcileTileCaps();
    expect(invoke).not.toHaveBeenCalled();
  });

  it('caps nothing in Sliced, where every tile is the same size', async () => {
    setLayout({ mode: 'sliced', small_quality_cap: 480 });
    usemultiNookStore.setState({ slots: [loaded('a'), loaded('b')] });
    await usemultiNookStore.getState().reconcileTileCaps();
    expect(invoke).not.toHaveBeenCalled();
  });

  it('caps non-main floating overlays in PiP mode while leaving main uncapped', async () => {
    setLayout({ mode: 'pip', small_quality_cap: 480 });
    usemultiNookStore.setState({ slots: [loaded('a'), loaded('b'), loaded('c')] });
    invoke.mockImplementation(async (cmd: string) => (cmd === 'retier_multi_nook_tile' ? 'swapped' : undefined));
    await usemultiNookStore.getState().reconcileTileCaps();
    const retiered = invoke.mock.calls.filter(([c]) => c === 'retier_multi_nook_tile').map(([, a]) => a);
    expect(retiered.map((a) => a.streamId).sort()).toEqual(['b', 'c']);
    expect(retiered.every((a) => a.small === true)).toBe(true);
    expect(byId('a').startedCap ?? null).toBeNull();
    expect(byId('b').startedCap).toBe(480);
  });
});

describe('PiP makeMainSlot rect transfer', () => {
  it('transfers promoted overlay custom rect to demoted main tile and keeps self-swap a no-op', async () => {
    setLayout({
      mode: 'pip',
      pip_rects: { 'twitch:b': { x: 0.1, y: 0.2, w: 0.25 } },
    });
    usemultiNookStore.setState({
      slots: [slot('a', { isFocused: true, muted: false }), slot('b')],
    });
    usemultiNookStore.getState().makeMainSlot('a');
    expect(appState.settings.multi_nook_layout?.pip_rects).toEqual({ 'twitch:b': { x: 0.1, y: 0.2, w: 0.25 } });

    usemultiNookStore.getState().makeMainSlot('b');
    expect(usemultiNookStore.getState().draftPipRects).toEqual({ 'twitch:a': { x: 0.1, y: 0.2, w: 0.25 } });
    await Promise.resolve();
    await Promise.resolve();
    expect(appState.settings.multi_nook_layout?.pip_rects).toEqual({ 'twitch:a': { x: 0.1, y: 0.2, w: 0.25 } });
    expect(usemultiNookStore.getState().draftPipRects).toBeNull();
  });
});

describe('mode-scoped resetLayoutSizing, weight clearing, z-order, and teardown', () => {
  it('resets only the active mode sizing fields', async () => {
    setLayout({
      mode: 'grid',
      strip_share: 0.45,
      col_weights: [0.3, 0.7],
      row_weights: [0.4, 0.6],
      slice_video_share: 0.35,
      pip_rects: { 'twitch:b': { x: 0.1, y: 0.1, w: 0.2 } },
    });
    await usemultiNookStore.getState().resetLayoutSizing();
    expect(appState.settings.multi_nook_layout?.col_weights).toBeUndefined();
    expect(appState.settings.multi_nook_layout?.row_weights).toBeUndefined();
    expect(appState.settings.multi_nook_layout?.strip_share).toBe(0.45);
    expect(appState.settings.multi_nook_layout?.slice_video_share).toBe(0.35);
    expect(appState.settings.multi_nook_layout?.pip_rects).toBeDefined();

    setLayout({
      mode: 'pip',
      strip_share: 0.45,
      pip_rects: { 'twitch:b': { x: 0.1, y: 0.1, w: 0.2 } },
    });
    await usemultiNookStore.getState().resetLayoutSizing();
    expect(appState.settings.multi_nook_layout?.pip_rects).toBeUndefined();
    expect(appState.settings.multi_nook_layout?.strip_share).toBe(0.45);
  });

  it('clears track weights when leaving grid or sliced to prevent cross-mode leakage', async () => {
    setLayout({ mode: 'grid', col_weights: [0.3, 0.7], row_weights: [0.4, 0.6] });
    await usemultiNookStore.getState().setLayout({ mode: 'main_row' });
    expect(appState.settings.multi_nook_layout?.col_weights).toBeUndefined();
    expect(appState.settings.multi_nook_layout?.row_weights).toBeUndefined();
    await usemultiNookStore.getState().setLayout({ mode: 'sliced' });
    expect(appState.settings.multi_nook_layout?.col_weights).toBeUndefined();
  });

  it('bounds pipZOrder to 8 active entries and clears ephemeral state on teardown paths', async () => {
    const tenSlots = Array.from({ length: 10 }, (_, i) => slot(`s${i}`));
    usemultiNookStore.setState({ slots: tenSlots });
    for (let i = 0; i < 10; i++) {
      usemultiNookStore.getState().bringPipToFront(`s${i}`);
    }
    expect(usemultiNookStore.getState().pipZOrder).toHaveLength(8);
    expect(usemultiNookStore.getState().pipZOrder.at(-1)).toBe('s9');

    usemultiNookStore.setState({
      draftColWeights: [0.3, 0.7],
      draftSliceVideoShare: 0.4,
      isResizingLayout: true,
      pipOverlaysHidden: true,
    });
    await usemultiNookStore.getState().clearAllSlots();
    expect(usemultiNookStore.getState().draftColWeights).toBeNull();
    expect(usemultiNookStore.getState().draftSliceVideoShare).toBeNull();
    expect(usemultiNookStore.getState().isResizingLayout).toBe(false);
    expect(usemultiNookStore.getState().pipOverlaysHidden).toBe(false);
    expect(usemultiNookStore.getState().pipZOrder).toEqual([]);

    usemultiNookStore.setState({
      isMultiNookActive: true,
      slots: [slot('a')],
      pipOverlaysHidden: true,
      isResizingLayout: true,
      pipZOrder: ['a'],
    });
    await usemultiNookStore.getState().toggleMultiNook();
    expect(usemultiNookStore.getState().pipOverlaysHidden).toBe(false);
    expect(usemultiNookStore.getState().isResizingLayout).toBe(false);
    expect(usemultiNookStore.getState().pipZOrder).toEqual([]);

    usemultiNookStore.setState({
      isMultiNookActive: true,
      slots: [slot('a')],
      pipOverlaysHidden: true,
      draftPipRects: { 'twitch:a': { x: 0.1, y: 0.1, w: 0.2 } },
    });
    await usemultiNookStore.getState().promoteSlotToSolo('a');
    expect(usemultiNookStore.getState().pipOverlaysHidden).toBe(false);
    expect(usemultiNookStore.getState().draftPipRects).toBeNull();
  });
});
