// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => undefined) }));
vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async () => () => {}),
  emit: vi.fn(async () => {}),
}));

import { invoke } from '@tauri-apps/api/core';
import { useAppStore } from '../../stores/AppStore';
import { useInstalledPlugins } from '../../stores/installedPluginsStore';
import { PluginHomeHeader, PluginOffNotice, offNoticeCopy, stripApplies } from './PluginOffNotice';
import PluginIcon from './PluginIcon';
import { usePluginUiRegistry } from '../../plugins-ui/registry';
import { OpenHomeButton, PluginSwitch, statusLine, uninstallCopy, whenText } from './pluginParts';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { HOME_SLOTS, HOME_SLOT_OWNERS } from './homePlaces';
import type { PluginInfo, PluginOffReason, PluginStatus } from '../../types/plugins';
import { t } from '../../i18n';

const NOW = new Date(2026, 11, 11, 15, 0, 0).getTime();
const at = (h: number, m: number, dayOffset = 0) => new Date(2026, 11, 11 + dayOffset, h, m, 0).getTime();

const status = (over: Partial<PluginStatus>): PluginStatus => ({
  state: 'on',
  retry_in_secs: null,
  retry_at_ms: null,
  reason: null,
  summary: null,
  prompt: null,
  ui_error: null,
  ...over,
});

const plugin = (over: Partial<PluginInfo> = {}, st: Partial<PluginStatus> = {}): PluginInfo => ({
  id: 'app.example.autopilot',
  name: 'Autopilot',
  version: '0.5.12',
  author: 'StreamNook',
  tier: 'B',
  description: 'Watches drops for you',
  homepage: null,
  enabled: true,
  running: true,
  kind: 'process',
  has_ui: true,
  source: 'https://example.org/index.json',
  granted: { events: [], host_methods: [], credentials: [], network: 'none', ui: [] },
  credential_consent: {},
  has_panel: false,
  status: status(st),
  home: { slot: 'drops.settings', place: 'Drops' },
  keywords: [],
  data_has_content: false,
  ...over,
});

const off = (reason: PluginOffReason, extra: Partial<PluginStatus> = {}) =>
  plugin({ enabled: false, running: false }, { state: 'off', reason, ...extra });

let host: HTMLElement;
let root: Root;

beforeEach(() => {
  vi.mocked(invoke).mockReset();
  vi.mocked(invoke).mockImplementation(async (command: string) => (command === 'plugins_list' ? [] : undefined));
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  useInstalledPlugins.setState({ plugins: [], loaded: true });
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe('the status line', () => {
  it('reads every state in the exact words of the plan', () => {
    const line = (p: PluginInfo) => statusLine(p, NOW, t);
    expect(line(plugin())).toBe('On');
    expect(line(plugin({}, { summary: 'Collecting Poke Ball' }))).toBe('On · Collecting Poke Ball');
    expect(line(plugin({}, { state: 'starting' }))).toBe('Starting');
    expect(line(plugin({}, { state: 'retrying', retry_at_ms: NOW + 25_000, retry_in_secs: 25 }))).toBe(
      'Restarting in 25 s',
    );
    expect(line(off({ kind: 'you' }))).toBe('Off · You turned it off');
    expect(line(off({ kind: 'crashed', at: at(11, 42), crashes: 4, detail: 'x' }))).toBe(
      'Off · Stopped after crashing 4 times at 11:42 AM',
    );
    expect(line(off({ kind: 'needs_app', version: '8.9.5' }))).toBe('Off · Needs StreamNook 8.9.5');
    expect(line(off({ kind: 'permission', what: 'Twitch login' }))).toBe(
      'Off · Needs your OK to use your Twitch login',
    );
    expect(line(off({ kind: 'unknown' }))).toBe('Off');
    expect(line(off({ kind: 'unknown' }, { ui_error: 'boom' }))).toBe("Off · Couldn't start");
    expect(line(plugin({}, { ui_error: 'boom' }))).toBe("Couldn't start its panel");
  });

  it('counts the restart down from the real moment, never below zero', () => {
    const p = plugin({}, { state: 'retrying', retry_at_ms: NOW + 3_000 });
    expect(statusLine(p, NOW, t)).toBe('Restarting in 3 s');
    expect(statusLine(p, NOW + 9_000, t)).toBe('Restarting in 0 s');
  });

  it('says yesterday and older days in words', () => {
    expect(whenText(at(11, 42, -1), NOW, t)).toBe('yesterday at 11:42 AM');
    expect(whenText(at(11, 42, -9), NOW, t)).toBe('on Dec 2 at 11:42 AM');
  });
});

describe('the off notice', () => {
  it('has the table copy for every reason', () => {
    expect(offNoticeCopy(off({ kind: 'you' }), NOW, true, t)).toEqual({
      title: 'Autopilot is off',
      body: 'You turned it off.',
      button: 'Turn on',
    });
    expect(offNoticeCopy(off({ kind: 'crashed', at: at(11, 42), crashes: 4, detail: '' }), NOW, true, t).body).toBe(
      'It stopped after crashing 4 times at 11:42 AM. StreamNook tries it once more when it starts.',
    );
    expect(
      offNoticeCopy(off({ kind: 'crashed', at: at(11, 42), crashes: 4, detail: '', retried: true }), NOW, true, t).body,
    ).toBe('It stopped after crashing again at 11:42 AM.');
    expect(offNoticeCopy(off({ kind: 'permission', what: 'Twitch login' }), NOW, true, t)).toMatchObject({
      body: 'It needs your OK to use your Twitch login.',
      button: 'Allow Twitch login and turn on',
    });
    expect(offNoticeCopy(off({ kind: 'unknown' }), NOW, true, t)).toMatchObject({ body: '', button: 'Turn on' });
    expect(offNoticeCopy(off({ kind: 'unknown' }, { ui_error: 'x' }), NOW, true, t).body).toBe("It couldn't start.");
  });

  it('gives a plugin that needs a newer app no button', () => {
    const copy = offNoticeCopy(off({ kind: 'needs_app', version: '8.9.5' }), NOW, true, t);
    expect(copy.body).toBe('It needs StreamNook 8.9.5 or newer.');
    expect(copy.button).toBeNull();
  });

  it('puts words that name no mechanism in every string it can show', () => {
    const reasons: PluginOffReason[] = [
      { kind: 'you' },
      { kind: 'crashed', at: at(11, 42), crashes: 2, detail: '' },
      { kind: 'needs_app', version: '8.9.5' },
      { kind: 'permission', what: 'Twitch login' },
      { kind: 'unknown' },
    ];
    const text = reasons
      .flatMap((r) => [offNoticeCopy(off(r), NOW, true, t), statusLine(off(r), NOW, t)])
      .map((c) => (typeof c === 'string' ? c : `${c.title} ${c.body} ${c.button ?? ''}`))
      .join(' ');
    for (const banned of ['add-on', 'store', 'overlay', 'center', 'process', '—']) {
      expect(text.toLowerCase()).not.toContain(banned);
    }
  });

  it('strips only for a crash or a withheld permission', () => {
    expect(stripApplies(off({ kind: 'crashed', at: 1, crashes: 4, detail: '' }))).toBe(true);
    expect(stripApplies(off({ kind: 'permission', what: 'Twitch login' }))).toBe(true);
    expect(stripApplies(off({ kind: 'you' }))).toBe(false);
    expect(stripApplies(off({ kind: 'unknown' }))).toBe(false);
    expect(stripApplies(off({ kind: 'needs_app', version: '8.9.5' }))).toBe(false);
    expect(stripApplies(plugin())).toBe(false);
  });

  it('renders the strip for a crash and nothing for a turned-off plugin', () => {
    useInstalledPlugins.setState({ plugins: [off({ kind: 'crashed', at: at(11, 42), crashes: 4, detail: '' })] });
    act(() => root.render(<PluginOffNotice pluginId="app.example.autopilot" variant="strip" extra="Collect" />));
    expect(host.textContent).toContain('Autopilot is off, so Collect is hidden.');
    expect(host.textContent).toContain('Turn on');

    act(() => useInstalledPlugins.setState({ plugins: [off({ kind: 'you' })] }));
    expect(host.textContent).not.toContain('is hidden');

    act(() => useInstalledPlugins.setState({ plugins: [off({ kind: 'unknown' })] }));
    expect(host.textContent).toBe('');
  });

  it('renders nothing for a plugin that is not installed (control)', () => {
    act(() => root.render(<PluginOffNotice pluginId="app.example.autopilot" variant="card" />));
    expect(host.textContent).toBe('');
  });

  it('turns the plugin on with the target value, not a toggle', async () => {
    useInstalledPlugins.setState({ plugins: [off({ kind: 'you' })] });
    act(() => root.render(<PluginOffNotice pluginId="app.example.autopilot" variant="card" />));
    const button = [...host.querySelectorAll('button')].find((b) => b.textContent === 'Turn on');
    expect(button).toBeTruthy();
    await act(async () => {
      button!.click();
    });
    expect(invoke).toHaveBeenCalledWith('plugins_set_enabled', { pluginId: 'app.example.autopilot', enabled: true });
  });

  it('says it could not turn on when Rust refuses, and offers the same button again', async () => {
    vi.mocked(invoke).mockImplementation(async (command: string) => {
      if (command === 'plugins_set_enabled') throw new Error('nope');
      return command === 'plugins_list' ? [] : undefined;
    });
    useInstalledPlugins.setState({ plugins: [off({ kind: 'you' })] });
    act(() => root.render(<PluginOffNotice pluginId="app.example.autopilot" variant="card" />));
    await act(async () => {
      [...host.querySelectorAll('button')].find((b) => b.textContent === 'Turn on')!.click();
    });
    expect(host.textContent).toContain("Couldn't turn on Autopilot.");
    expect([...host.querySelectorAll('button')].some((b) => b.textContent === 'Turn on')).toBe(true);
  });
});

describe('the one switch', () => {
  it('is a labeled switch that follows the status', () => {
    act(() => root.render(<PluginSwitch plugin={plugin()} />));
    const sw = host.querySelector('[role="switch"]')!;
    expect(sw.getAttribute('aria-checked')).toBe('true');
    expect(sw.getAttribute('aria-label')).toBe('Autopilot');
  });

  it('is unchecked and disabled when the plugin needs a newer app', () => {
    act(() => root.render(<PluginSwitch plugin={off({ kind: 'needs_app', version: '8.9.5' })} />));
    const sw = host.querySelector('[role="switch"]') as HTMLButtonElement;
    expect(sw.getAttribute('aria-checked')).toBe('false');
    expect(sw.disabled).toBe(true);
  });

  it('sends off with the target value when it is on', async () => {
    act(() => root.render(<PluginSwitch plugin={plugin()} />));
    await act(async () => {
      (host.querySelector('[role="switch"]') as HTMLButtonElement).click();
    });
    expect(invoke).toHaveBeenCalledWith('plugins_set_enabled', { pluginId: 'app.example.autopilot', enabled: false });
  });
});

describe('the door to a plugin home', () => {
  it('closes the Marketplace and asks Drops for its Settings tab', () => {
    useInstalledPlugins.setState({ plugins: [plugin()] });
    useAppStore.setState({ showMarketplaceOverlay: true, showDropsOverlay: false, dropsTabRequest: null });
    act(() => root.render(<OpenHomeButton plugin={plugin()} />));
    expect(host.textContent).toContain('Open in Drops');
    act(() => {
      host.querySelector('button')!.click();
    });
    const s = useAppStore.getState();
    expect(s.showMarketplaceOverlay).toBe(false);
    expect(s.showDropsOverlay).toBe(true);
    expect(s.dropsTabRequest).toBe('settings');
  });

  it('lands Integrations plugins on their Settings section', () => {
    const adfree = plugin({ id: 'app.example.adfree', home: { slot: 'integrations.settings', place: 'Integrations' } });
    useInstalledPlugins.setState({ plugins: [adfree] });
    useAppStore.setState({ showMarketplaceOverlay: true, isSettingsOpen: false });
    useAppStore.getState().openPluginHome('app.example.adfree');
    const s = useAppStore.getState();
    expect(s.showMarketplaceOverlay).toBe(false);
    expect(s.isSettingsOpen).toBe(true);
    expect(s.settingsInitialTab).toBe('Integrations');
  });

  it('opens Installed with the card expanded for a plugin with no home', () => {
    const lists = plugin({ id: 'app.example.lists', home: null });
    useInstalledPlugins.setState({ plugins: [lists] });
    useAppStore.getState().openPluginHome('app.example.lists');
    const s = useAppStore.getState();
    expect(s.showMarketplaceOverlay).toBe(true);
    expect(s.marketplaceRequest).toMatchObject({ tab: 'installed', expand: 'app.example.lists' });
  });

  it('shows no Open button on a card without a home (control)', () => {
    act(() => root.render(<OpenHomeButton plugin={plugin({ home: null })} />));
    expect(host.textContent).toBe('');
  });
});

describe('uninstall copy', () => {
  it('keeps the settings line when nothing is stored, and says what goes when something is', () => {
    expect(uninstallCopy(plugin(), t)).toBe('Uninstall Autopilot? Your settings are kept if you install it again.');
    expect(uninstallCopy(plugin({ data_has_content: true }), t)).toBe(
      'Uninstall Autopilot? Its own saved data is removed. Your drops settings stay.',
    );
    expect(
      uninstallCopy(plugin({ data_has_content: true, home: { slot: 'integrations.settings', place: 'Integrations' } }), t),
    ).toBe('Uninstall Autopilot? Its own saved data is removed.');
  });
});

describe('the never-blank invariant', () => {
  it('has every slot owner render its plugins through useSlotWithOffNotices', () => {
    for (const slot of HOME_SLOTS) {
      const source = readFileSync(resolve(__dirname, '../..', HOME_SLOT_OWNERS[slot]), 'utf8');
      expect(source, `${HOME_SLOT_OWNERS[slot]} owns ${slot}`).toContain(`useSlotWithOffNotices('${slot}')`);
    }
  });
});

describe('the mark beside a plugin name', () => {
  const adfree = () =>
    plugin(
      { id: 'app.example.adfree', name: 'Ad-Free', author: 'community', home: { slot: 'integrations.settings', place: 'Integrations' } },
      {},
    );

  it('draws the icon the plugin registered, never an author avatar', () => {
    const Shield = ({ size }: { size?: number | string }) => <svg data-testid="slot-icon" width={size} />;
    usePluginUiRegistry.setState({
      slots: {
        'integrations.settings': [
          { pluginId: 'app.example.adfree', id: 'a', label: 'Ad-Free', Icon: Shield, Component: () => null },
        ],
      },
    });
    act(() => root.render(<PluginHomeHeader plugin={adfree()} />));
    expect(host.querySelector('[data-testid="slot-icon"]')).toBeTruthy();
    expect(host.querySelector('img')).toBeNull();
  });

  it('falls back to a neutral puzzle piece when nothing is registered or listed', () => {
    usePluginUiRegistry.setState({ slots: {} });
    act(() => root.render(<PluginHomeHeader plugin={adfree()} />));
    expect(host.querySelector('img')).toBeNull();
    expect(host.querySelector('svg')).toBeTruthy();
  });

  it('never guesses a GitHub avatar for an author the source did not verify', () => {
    act(() => root.render(<PluginIcon author="community" tier="B" sizeClass="h-5 w-5" glyphSize={10} />));
    expect(host.querySelector('img')).toBeNull();
    act(() => root.render(<PluginIcon author="octo" authorVerified tier="B" sizeClass="h-5 w-5" glyphSize={10} />));
    expect(host.querySelector('img')?.getAttribute('src')).toContain('github.com/octo.png');
  });

  it('names the plugin in the off title only where no header does', () => {
    const p = off({ kind: 'you' });
    expect(offNoticeCopy(p, NOW, false, t).title).toBe("It's off");
    expect(offNoticeCopy(p, NOW, true, t).title).toBe('Autopilot is off');
  });
});
