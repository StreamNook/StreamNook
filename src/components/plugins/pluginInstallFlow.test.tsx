// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MotionGlobalConfig } from 'framer-motion';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

MotionGlobalConfig.skipAnimations = true;
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const { addToast, openPluginHome, openMarketplace, listeners } = vi.hoisted(() => ({
  addToast: vi.fn(),
  openPluginHome: vi.fn(),
  openMarketplace: vi.fn(),
  listeners: new Map<string, (event: { payload: unknown }) => void>(),
}));

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));
vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async (name: string, handler: (event: { payload: unknown }) => void) => {
    listeners.set(name, handler);
    return () => {};
  }),
  emit: vi.fn(async () => {}),
}));
vi.mock('../../stores/AppStore', () => {
  const state = { addToast, openPluginHome, openMarketplace };
  const useAppStore = Object.assign((selector: (s: typeof state) => unknown) => selector(state), {
    getState: () => state,
  });
  return { useAppStore };
});

import { invoke } from '@tauri-apps/api/core';
import PluginConsentModal from './PluginConsentModal';
import PluginDetailOverlay from './PluginDetailOverlay';
import PluginRuntimeBridge, {
  LOGIN_PROMPT_BUTTONS,
  stoppedAfterCrashingMessage,
} from './PluginRuntimeBridge';
import PluginUpdatesHost from './PluginUpdatesHost';
import { t } from '../../i18n';

const LOGIN_PROMPT_TAKE_BACK = 'You can take this back in Marketplace > Installed.';
import {
  installProgressLabel,
  installToast,
  updatesFromCatalog,
  usePluginUpdates,
} from '../../stores/pluginUpdatesStore';
import { useInstalledPlugins } from '../../stores/installedPluginsStore';
import { usePluginCatalog } from '../../stores/pluginCatalogStore';
import {
  capabilityLines,
  consentButtonLabel,
  homeLine,
  type Catalog,
  type CatalogEntry,
  type ConsentSubject,
  type GrantedCaps,
  type IndexEntry,
  type InstallPreview,
  type PluginInfo,
  type SourceInfo,
} from '../../types/plugins';

const noCaps: GrantedCaps = { events: [], host_methods: [], credentials: [], network: 'none', ui: [] };
const source: SourceInfo = { url: 'https://index', name: 'StreamNook', operator: 'sn', fingerprint: 'fp', official: true };
const entry = { id: 'drops-farmer', name: 'Autopilot', version: '0.5.10' } as IndexEntry;
const dropsHome = { slot: 'drops.settings', place: 'Drops' };

function plugin(over: Partial<PluginInfo> = {}): PluginInfo {
  return {
    id: 'drops-farmer',
    name: 'Autopilot',
    version: '0.5.10',
    enabled: true,
    granted: noCaps,
    has_panel: false,
    home: null,
    status: { state: 'on', reason: null },
    ...over,
  } as PluginInfo;
}

const subject = (action: ConsentSubject['action'], over: Partial<ConsentSubject> = {}): ConsentSubject => ({
  name: 'Autopilot',
  author: 'StreamNook',
  version: '0.5.10',
  tier: 'C',
  caps: noCaps,
  sourceName: 'StreamNook',
  community: false,
  action,
  ...over,
});

let host: HTMLElement;
let root: Root;

const render = async (node: React.ReactNode) => {
  await act(async () => {
    root.render(node);
  });
};

const buttonTexts = () => Array.from(document.body.querySelectorAll('button')).map((b) => b.textContent?.trim());

beforeEach(() => {
  vi.mocked(invoke).mockReset();
  addToast.mockReset();
  openPluginHome.mockReset();
  openMarketplace.mockReset();
  listeners.clear();
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  usePluginUpdates.setState({ updates: [], updating: [], progress: {}, updated: {}, revision: 0, consent: null, consentQueue: [] });
  useInstalledPlugins.setState({ plugins: [], loaded: true });
  usePluginCatalog.setState({ catalog: null, loadedAt: 0 });
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe('consent dialog', () => {
  it('a fresh install says Install and turn on; an update says Update', async () => {
    await render(<PluginConsentModal subject={subject('Install')} onConfirm={() => {}} onCancel={() => {}} />);
    expect(buttonTexts()).toContain('Install and turn on');
    await render(<PluginConsentModal subject={subject('Update')} onConfirm={() => {}} onCancel={() => {}} />);
    expect(buttonTexts()).toContain('Update');
    expect(buttonTexts()).not.toContain('Install and turn on');
    expect(consentButtonLabel('Enable', t)).toBe('Enable');
  });

  it('never says the plugin runs as its own program, and names where its UI goes', async () => {
    const withPanel = { ...noCaps, ui: ['panel'] };
    await render(
      <PluginConsentModal subject={subject('Install', { caps: withPanel, home: dropsHome })} onConfirm={() => {}} onCancel={() => {}} />
    );
    expect(document.body.textContent).not.toContain('own program');
    expect(document.body.textContent).toContain('Adds a Settings tab to Drops');
  });

  it('the home decides the UI line; no home keeps the old line', () => {
    const withPanel = { ...noCaps, ui: ['panel'] };
    expect(homeLine({ slot: 'integrations.settings', place: 'Integrations' }, t)).toBe('Adds a card to Settings > Integrations');
    expect(capabilityLines(withPanel, t, dropsHome).map((l) => l.text)).toContain('Adds a Settings tab to Drops');
    expect(capabilityLines(withPanel, t, null).map((l) => l.text)).toContain('Adds a settings panel inside StreamNook');
  });
});

describe('install progress', () => {
  it('reads Downloading 42%, Checking, Installing from Rust progress', () => {
    expect(installProgressLabel({ plugin_id: 'a', phase: 'downloading', percent: 42 }, t)).toBe('Downloading 42%');
    expect(installProgressLabel({ plugin_id: 'a', phase: 'checking', percent: null }, t)).toBe('Checking');
    expect(installProgressLabel({ plugin_id: 'a', phase: 'installing', percent: null }, t)).toBe('Installing');
    expect(installProgressLabel({ plugin_id: 'a', phase: 'downloading', percent: null }, t)).toBe('Downloading');
  });

  it('a fake install-progress event reaches the store for a plugin that is installing, and only then', async () => {
    await render(<PluginUpdatesHost />);
    const emit = listeners.get('plugin://install-progress');
    expect(emit).toBeTruthy();
    act(() => emit?.({ payload: { plugin_id: 'drops-farmer', phase: 'downloading', percent: 42 } }));
    expect(usePluginUpdates.getState().progress['drops-farmer']).toBeUndefined();
    usePluginUpdates.setState({ updating: ['drops-farmer'] });
    act(() => emit?.({ payload: { plugin_id: 'drops-farmer', phase: 'downloading', percent: 42 } }));
    expect(installProgressLabel(usePluginUpdates.getState().progress['drops-farmer'], t)).toBe('Downloading 42%');
  });

  it('the detail page stays open while installing, shows the progress and cannot be pressed twice', async () => {
    const detail = { ...entry, tier: 'C', author: { name: 'StreamNook', pubkey: '' }, description: 'd' } as IndexEntry;
    usePluginUpdates.setState({
      updating: ['drops-farmer'],
      progress: { 'drops-farmer': { plugin_id: 'drops-farmer', phase: 'downloading', percent: 42 } },
    });
    await render(
      <PluginDetailOverlay entry={detail} sourceName="StreamNook" installed={undefined} busy={false} onInstall={() => {}} onClose={() => {}} />
    );
    const action = Array.from(document.body.querySelectorAll('button')).find((b) => b.textContent?.includes('Downloading 42%'));
    expect(action).toBeTruthy();
    expect((action as HTMLButtonElement).disabled).toBe(true);
    expect(document.body.textContent).toContain('Autopilot');
  });

  it('control: idle, the detail button reads Install and works', async () => {
    const detail = { ...entry, tier: 'C', author: { name: 'StreamNook', pubkey: '' }, description: 'd' } as IndexEntry;
    const onInstall = vi.fn();
    await render(
      <PluginDetailOverlay entry={detail} sourceName="StreamNook" installed={undefined} busy={false} onInstall={onInstall} onClose={() => {}} />
    );
    const action = Array.from(document.body.querySelectorAll('button')).find((b) => b.textContent?.trim() === 'Install') as HTMLButtonElement;
    expect(action.disabled).toBe(false);
    act(() => action.click());
    expect(onInstall).toHaveBeenCalled();
  });

  it('an entry that needs a newer app shows a disabled Needs StreamNook button', async () => {
    const detail = { ...entry, tier: 'C', author: { name: 'StreamNook', pubkey: '' }, description: 'd', needs_app: '8.9.5' } as IndexEntry;
    await render(
      <PluginDetailOverlay entry={detail} sourceName="StreamNook" installed={undefined} busy={false} onInstall={() => {}} onClose={() => {}} />
    );
    const action = Array.from(document.body.querySelectorAll('button')).find((b) => b.textContent?.includes('Needs StreamNook 8.9.5')) as HTMLButtonElement;
    expect(action.disabled).toBe(true);
  });
});

describe('install on', () => {
  const preview = (): InstallPreview => ({
    token: 'tok',
    record: { ...plugin({ home: dropsHome }), author: 'StreamNook', tier: 'C' } as PluginInfo,
    capabilities_changed: true,
    source_changed: false,
    new_caps: noCaps,
  });

  it('a fresh install is on after commit: no plugins_set_enabled, a toast that opens the home', async () => {
    vi.mocked(invoke).mockImplementation(async (command: string) => {
      if (command === 'plugins_list') return [];
      if (command === 'plugins_begin_install') return preview();
      if (command === 'plugins_commit_install') return plugin({ home: dropsHome });
      return undefined;
    });
    await usePluginUpdates.getState().install(source, entry);
    await usePluginUpdates.getState().confirmConsent();
    expect(vi.mocked(invoke).mock.calls.map((c) => c[0])).not.toContain('plugins_set_enabled');
    const [message, , action] = addToast.mock.calls[0];
    expect(message).toBe('Autopilot is on');
    expect(action.label).toBe('Open in Drops');
    action.onClick();
    expect(openPluginHome).toHaveBeenCalledWith('drops-farmer');
  });

  it('toasts: no home with a panel offers Open settings; an update over a crash says it turned back on', () => {
    const panelOnly = installToast(plugin({ has_panel: true }), undefined, t);
    expect(panelOnly).toEqual({ message: 'Autopilot is on', action: { label: 'Open settings', target: 'installed' } });
    expect(installToast(plugin(), undefined, t)).toEqual({ message: 'Autopilot is on' });
    const crashed = plugin({
      status: { state: 'off', reason: { kind: 'crashed', at: 1, crashes: 4, detail: '' } } as PluginInfo['status'],
    });
    expect(installToast(plugin(), crashed, t).message).toBe('Autopilot updated to 0.5.10 and turned back on.');
    expect(installToast(plugin(), plugin(), t).message).toBe('Autopilot updated to 0.5.10');
  });
});

describe('update badge', () => {
  const listed = (over: Partial<CatalogEntry>): CatalogEntry =>
    ({ ...entry, installed_version: '0.5.9', update: 'available', needs_app: null, ...over }) as CatalogEntry;

  it('derives from the Rust catalog updates, which never include entries that need a newer app', async () => {
    const catalog: Catalog = {
      sources: [
        {
          url: source.url,
          name: 'StreamNook',
          official: true,
          unavailableHere: 0,
          platform: 'windows-x86_64',
          error: null,
          entries: [listed({}), listed({ id: 'adfree', name: 'Ad-Free', update: 'needs_app', needs_app: '8.9.5' })],
        },
      ],
      updates: [{ id: 'drops-farmer', name: 'Autopilot', version: '0.5.10', source_url: source.url }],
    };
    vi.mocked(invoke).mockImplementation(async (command: string) => (command === 'plugins_catalog' ? catalog : undefined));
    await render(<PluginUpdatesHost />);
    await act(async () => {});
    expect(usePluginUpdates.getState().updates.map((u) => u.id)).toEqual(['drops-farmer']);
    expect(updatesFromCatalog(catalog.updates)).toHaveLength(1);
  });

  it('the title bar button opens Installed when updates wait, and the Marketplace starts there', () => {
    const read = (rel: string) => readFileSync(resolve(__dirname, '../..', rel), 'utf8').replace(/\r\n/g, '\n');
    expect(read('components/TitleBar.tsx')).toContain("openMarketplace(pluginUpdateCount > 0 ? { tab: 'installed' } : undefined)");
    expect(read('components/settings/PluginsSettings.tsx')).toContain("usePluginUpdates.getState().updates.length > 0 ? 'installed' : 'discover'");
  });
});

describe('Twitch login prompt', () => {
  it('buttons are Deny, Allow once, Always allow with wire values deny, allow, always; the accent is on Allow once', () => {
    expect(LOGIN_PROMPT_BUTTONS.map((b) => [t(b.labelKey), b.decision, b.accent])).toEqual([
      ['Deny', 'deny', false],
      ['Allow once', 'allow', true],
      ['Always allow', 'always', false],
    ]);
  });

  it('renders in that order, sends the wire value on press and says where to take it back', async () => {
    vi.mocked(invoke).mockResolvedValue(undefined);
    await render(<PluginRuntimeBridge />);
    act(() =>
      listeners.get('plugin://consent-request')?.({
        payload: { request_id: 'r1', plugin_id: 'drops-farmer', plugin_name: 'Autopilot', kind: 'twitch.android' },
      })
    );
    const labels = buttonTexts().filter((t) => ['Deny', 'Allow once', 'Always allow', "Don't ask again"].includes(t ?? ''));
    expect(labels).toEqual(['Deny', 'Allow once', 'Always allow']);
    expect(document.body.textContent).toContain(LOGIN_PROMPT_TAKE_BACK);
    const always = Array.from(document.body.querySelectorAll('button')).find((b) => b.textContent === 'Always allow');
    await act(async () => always?.click());
    expect(invoke).toHaveBeenCalledWith('plugins_respond_consent', { requestId: 'r1', decision: 'always' });
  });
});

describe('copy', () => {
  it('the new strings avoid add-on, store, overlay, center, process and em dashes', () => {
    const strings = [
      consentButtonLabel('Install', t),
      installProgressLabel({ plugin_id: 'a', phase: 'downloading', percent: 42 }, t),
      installProgressLabel(undefined, t),
      LOGIN_PROMPT_TAKE_BACK,
      stoppedAfterCrashingMessage('Autopilot', t),
      homeLine(dropsHome, t) ?? '',
      homeLine({ slot: 'integrations.settings', place: 'Integrations' }, t) ?? '',
      installToast(plugin({ home: dropsHome }), undefined, t).message,
      installToast(plugin({ home: dropsHome }), undefined, t).action?.label ?? '',
      'Plugins add features to StreamNook. Each one can only do what its card lists.',
      'Nothing installed yet. Find plugins in Discover.',
      ...LOGIN_PROMPT_BUTTONS.map((b) => t(b.labelKey)),
    ];
    for (const text of strings) {
      expect(text.toLowerCase(), text).not.toMatch(/add-on|\bstore\b|overlay|center|process|—/);
    }
  });
});
