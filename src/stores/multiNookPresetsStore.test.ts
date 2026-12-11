import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { MultiNookLayout, MultiNookPreset } from '../types';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn().mockResolvedValue(undefined) }));
const appState: {
  settings: { multi_nook_layout?: MultiNookLayout; multi_nook_tuck_bars?: boolean; multi_nook_presets?: MultiNookPreset[] };
  addToast: () => void;
} = { settings: {}, addToast: vi.fn() };
vi.mock('./AppStore', () => ({
  useAppStore: Object.assign(vi.fn(), {
    getState: () => appState,
    setState: vi.fn((fn: (s: typeof appState) => Partial<typeof appState>) => Object.assign(appState, fn(appState))),
    subscribe: vi.fn(),
  }),
  registerMultiNookExitHook: vi.fn(),
  registerMultiNookActiveHook: vi.fn(),
}));
vi.mock('../utils/settingsBroadcast', () => ({ patchSettings: vi.fn().mockResolvedValue(undefined) }));

import { usemultiNookStore } from './multiNookStore';
import { useMultiNookPresetsStore } from './multiNookPresetsStore';

beforeEach(() => {
  appState.settings = {
    multi_nook_layout: { mode: 'sliced', strip_share: 0.25, small_quality_cap: null },
    multi_nook_tuck_bars: true,
  };
  useMultiNookPresetsStore.setState({ presets: [], hydrated: true });
  usemultiNookStore.setState({
    slots: [{ id: 'a', channelLogin: 'a', volume: 1, muted: true, isFocused: false }],
  });
});

describe('saving the grid as a preset', () => {
  it('keeps the layout and never carries "Make room for chat"', async () => {
    const id = await useMultiNookPresetsStore.getState().saveCurrentGridAsPreset('Mine');
    const saved = useMultiNookPresetsStore.getState().presets.find((p) => p.id === id);
    expect(saved?.layout?.mode).toBe('sliced');
    expect(JSON.stringify(saved)).not.toContain('tuck');
  });

  it('replaces layout cleanly on applyPreset so stale splits and pip_rects never leak', async () => {
    appState.settings.multi_nook_layout = {
      mode: 'grid',
      strip_share: 0.5,
      small_quality_cap: 480,
      col_weights: [0.3, 0.7],
      pip_rects: { 'twitch:a': { x: 0.1, y: 0.2, w: 0.25 } },
    };
    const id = await useMultiNookPresetsStore.getState().createPreset(
      'Clean Grid',
      [{ channelLogin: 'a' }],
      undefined,
      { mode: 'grid', strip_share: 0.25, small_quality_cap: null },
    );
    await useMultiNookPresetsStore.getState().applyPreset(id, 'replace');
    expect(appState.settings.multi_nook_layout).toEqual({
      mode: 'grid',
      strip_share: 0.25,
      small_quality_cap: null,
    });
  });

  it('deep-copies layout weights and pip_rects on duplicatePreset', async () => {
    const id = await useMultiNookPresetsStore.getState().createPreset(
      'Weighted',
      [{ channelLogin: 'a' }],
      undefined,
      {
        mode: 'pip',
        strip_share: 0.25,
        small_quality_cap: 480,
        col_weights: [0.4, 0.6],
        pip_rects: { 'twitch:b': { x: 0.2, y: 0.3, w: 0.25 } },
      },
    );
    await useMultiNookPresetsStore.getState().duplicatePreset(id);
    const [orig, copy] = useMultiNookPresetsStore.getState().presets;
    expect(copy.layout).toEqual(orig.layout);
    expect(copy.layout).not.toBe(orig.layout);
    expect(copy.layout?.col_weights).not.toBe(orig.layout?.col_weights);
    expect(copy.layout?.pip_rects?.['twitch:b']).not.toBe(orig.layout?.pip_rects?.['twitch:b']);
  });
});
