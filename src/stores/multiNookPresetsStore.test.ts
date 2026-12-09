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
});
