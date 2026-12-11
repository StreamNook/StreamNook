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
vi.mock('@tauri-apps/api/window', () => ({
  getCurrentWindow: () => ({ listen: vi.fn(async () => () => {}), onFocusChanged: vi.fn(async () => () => {}), label: 'main' }),
}));

import { invoke } from '@tauri-apps/api/core';
import DropsCenter from './DropsCenter';
import { useAppStore } from '../stores/AppStore';
import { useInstalledPlugins } from '../stores/installedPluginsStore';
import type { PluginInfo, PluginOffReason } from '../types/plugins';

const autopilot = (reason: PluginOffReason | null, state: 'on' | 'off' = 'off'): PluginInfo => ({
  id: 'app.example.autopilot',
  name: 'Autopilot',
  version: '0.5.12',
  author: 'StreamNook',
  tier: 'B',
  description: 'Watches drops for you',
  homepage: null,
  enabled: state === 'on',
  running: state === 'on',
  kind: 'process',
  has_ui: true,
  source: 'https://example.org/index.json',
  granted: { events: [], host_methods: [], credentials: [], network: 'none', ui: [] },
  credential_consent: {},
  has_panel: false,
  status: { state, retry_in_secs: null, retry_at_ms: null, reason, summary: null, prompt: null, ui_error: null },
  home: { slot: 'drops.settings', place: 'Drops' },
  keywords: [],
  data_has_content: false,
});

const OVERVIEW = {
  games: [],
  inventory_items: [],
  completed_drops: [],
  statistics: null,
  progress: [],
  earned_badge_titles: [],
  known_badge_titles: [],
  locked_drops: {},
  inventory_stale: false,
};

let host: HTMLElement;
let root: Root;

const tab = (label: string) =>
  [...host.querySelectorAll('button')].find((b) => b.textContent?.trim() === label) as HTMLButtonElement | undefined;

async function mount() {
  await act(async () => {
    root.render(<DropsCenter />);
  });
}

beforeEach(() => {
  vi.mocked(invoke).mockReset();
  vi.mocked(invoke).mockImplementation(async (command: string) => {
    if (command === 'plugins_list') return useInstalledPlugins.getState().plugins;
    if (command === 'get_cached_drops_overview' || command === 'get_drops_overview') return OVERVIEW;
    return null;
  });
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  useAppStore.setState({ dropsTabRequest: null });
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe('Drops with an installed plugin that is off', () => {
  it('keeps the Settings tab and offers Turn on there', async () => {
    useInstalledPlugins.setState({ plugins: [autopilot({ kind: 'you' })], loaded: true });
    await mount();
    expect(tab('Settings')).toBeTruthy();
    await act(async () => tab('Settings')!.click());
    expect(host.textContent).toContain('Autopilot is off');
    const turnOn = [...host.querySelectorAll('button')].find((b) => b.textContent === 'Turn on')!;
    await act(async () => turnOn.click());
    expect(invoke).toHaveBeenCalledWith('plugins_set_enabled', { pluginId: 'app.example.autopilot', enabled: true });
  });

  it('shows the quiet strip on Games for a crash and none for a turned-off plugin', async () => {
    useInstalledPlugins.setState({
      plugins: [autopilot({ kind: 'crashed', at: Date.now(), crashes: 4, detail: '' })],
      loaded: true,
    });
    await mount();
    expect(host.textContent).toContain('Autopilot is off, so Collect is hidden.');

    await act(async () => useInstalledPlugins.setState({ plugins: [autopilot({ kind: 'you' })] }));
    expect(host.textContent).not.toContain('Collect is hidden');
    expect(tab('Settings')).toBeTruthy();
  });

  it('lands on the Settings tab when the app asks for it', async () => {
    useInstalledPlugins.setState({ plugins: [autopilot({ kind: 'you' })], loaded: true });
    useAppStore.setState({ dropsTabRequest: 'settings' });
    await mount();
    expect(host.textContent).toContain('Autopilot is off');
    expect(useAppStore.getState().dropsTabRequest).toBeNull();
  });

  it('has no Settings tab when the plugin is not installed (control)', async () => {
    useInstalledPlugins.setState({ plugins: [], loaded: true });
    await mount();
    expect(tab('Settings')).toBeUndefined();
    expect(host.textContent).not.toContain('Autopilot');
  });
});
