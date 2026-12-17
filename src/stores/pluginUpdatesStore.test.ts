import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const addToast = vi.fn();
vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));
vi.mock('./AppStore', () => ({ useAppStore: { getState: () => ({ addToast }) } }));

import { invoke } from '@tauri-apps/api/core';
import { t } from '../i18n';
import { formatNow } from '../i18n/format';
import { advanceConsent, describePluginUpdatesReady, queueConsent, usePluginUpdates } from './pluginUpdatesStore';
import { usePluginChanges } from './pluginChangesStore';
import type { GrantedCaps, IndexEntry, InstallPreview, PluginInfo, SourceInfo } from '../types/plugins';

const noCaps: GrantedCaps = { events: [], host_methods: [], credentials: [], network: 'none', ui: [] };
const source: SourceInfo = { url: 'https://index', name: 'StreamNook', operator: 'sn', fingerprint: 'fp', official: true };
const entry = { id: 'drops-farmer', name: 'Autopilot', version: '0.5.10' } as IndexEntry;

function plugin(version: string): PluginInfo {
  return { id: 'drops-farmer', name: 'Autopilot', version, enabled: true, granted: noCaps } as PluginInfo;
}

function preview(changed: boolean, newCaps: Partial<GrantedCaps> = {}): InstallPreview {
  return {
    token: 'tok',
    record: { ...plugin('0.5.10'), author: 'StreamNook', tier: 'C' } as PluginInfo,
    capabilities_changed: changed,
    source_changed: false,
    new_caps: { ...noCaps, ...newCaps },
  };
}

function wire(installed: PluginInfo[], begun: InstallPreview | Error) {
  vi.mocked(invoke).mockImplementation(async (command: string) => {
    if (command === 'plugins_list') return installed;
    if (command === 'plugins_begin_install') {
      if (begun instanceof Error) throw begun;
      return begun;
    }
    if (command === 'plugins_commit_install') return plugin('0.5.10');
    return undefined;
  });
}

const commands = () => vi.mocked(invoke).mock.calls.map((c) => c[0]);

beforeEach(() => {
  vi.mocked(invoke).mockReset();
  addToast.mockReset();
  usePluginUpdates.setState({
    updates: [{ id: 'drops-farmer', name: 'Autopilot', version: '0.5.10' }],
    updating: [],
    updated: {},
    revision: 0,
    consent: null,
  });
  usePluginChanges.getState().close();
});

describe('plugin update install', () => {
  it('an update with unchanged capabilities commits without opening the consent dialog', async () => {
    wire([plugin('0.5.9')], preview(false));
    await usePluginUpdates.getState().install(source, entry);
    expect(usePluginUpdates.getState().consent).toBeNull();
    expect(commands()).toContain('plugins_commit_install');
    expect(usePluginUpdates.getState().updating).toEqual([]);
    expect(usePluginUpdates.getState().updates).toEqual([]);
    expect(usePluginUpdates.getState().updated['drops-farmer']).toBe('0.5.10');
  });

  it('never touches the enabled state: Rust stops and restarts the plugin', async () => {
    wire([plugin('0.5.9')], preview(false));
    await usePluginUpdates.getState().install(source, entry);
    wire([plugin('0.5.9')], preview(true, { network: 'external' }));
    await usePluginUpdates.getState().install(source, entry);
    await usePluginUpdates.getState().confirmConsent();
    wire([plugin('0.5.9')], preview(true, { network: 'external' }));
    await usePluginUpdates.getState().install(source, entry);
    await usePluginUpdates.getState().cancelConsent();
    wire([plugin('0.5.9')], new Error('GitHub is down'));
    await usePluginUpdates.getState().install(source, entry);
    expect(commands()).not.toContain('plugins_set_enabled');
  });

  it('changed capabilities open the Update dialog with only the new capabilities marked', async () => {
    wire([plugin('0.5.9')], preview(true, { credentials: ['twitch.android'] }));
    await usePluginUpdates.getState().install(source, entry);
    const consent = usePluginUpdates.getState().consent;
    expect(consent?.subject.action).toBe('Update');
    expect(consent?.subject.newCaps?.credentials).toEqual(['twitch.android']);
    expect(commands()).not.toContain('plugins_commit_install');
    expect(usePluginUpdates.getState().updating).toEqual(['drops-farmer']);
  });

  it('confirming the dialog commits; dismissing it cancels the staged install and leaves the plugin alone', async () => {
    wire([plugin('0.5.9')], preview(true, { network: 'external' }));
    await usePluginUpdates.getState().install(source, entry);
    await usePluginUpdates.getState().cancelConsent();
    expect(commands()).toContain('plugins_cancel_install');
    expect(commands()).not.toContain('plugins_commit_install');
    expect(usePluginUpdates.getState().updating).toEqual([]);

    vi.mocked(invoke).mockClear();
    wire([plugin('0.5.9')], preview(true, { network: 'external' }));
    await usePluginUpdates.getState().install(source, entry);
    await usePluginUpdates.getState().confirmConsent();
    expect(commands()).toContain('plugins_commit_install');
    expect(usePluginUpdates.getState().consent).toBeNull();
  });

  it('a fresh install always asks, even with no new capabilities to name', async () => {
    wire([], preview(true));
    await usePluginUpdates.getState().install(source, entry);
    expect(usePluginUpdates.getState().consent?.subject.action).toBe('Install');
    expect(usePluginUpdates.getState().consent?.subject.newCaps).toBeUndefined();
  });

  it('a failed begin shows the error and frees the row', async () => {
    wire([plugin('0.5.9')], new Error('could not reach the source'));
    await usePluginUpdates.getState().install(source, entry);
    expect(addToast).toHaveBeenCalledWith('Error: could not reach the source', 'error');
    expect(usePluginUpdates.getState().updating).toEqual([]);
  });

  it('a second press while one update runs is ignored', async () => {
    usePluginUpdates.setState({ updating: ['drops-farmer'] });
    wire([plugin('0.5.9')], preview(false));
    await usePluginUpdates.getState().install(source, entry);
    expect(commands()).toEqual([]);
  });

  it("the success toast carries What's new, which opens the sheet's target from any screen", async () => {
    wire([plugin('0.5.9')], preview(false));
    await usePluginUpdates.getState().install(source, entry);
    const [message, type, action] = addToast.mock.calls[0];
    expect(message).toBe('Autopilot updated to 0.5.10');
    expect(type).toBe('success');
    expect(action.label).toBe("What's new");
    action.onClick();
    expect(usePluginChanges.getState().target).toEqual({ id: 'drops-farmer', name: 'Autopilot' });
  });

  it('a first install gets no What\'s new action', async () => {
    wire([], preview(true));
    await usePluginUpdates.getState().install(source, entry);
    await usePluginUpdates.getState().confirmConsent();
    expect(addToast.mock.calls[0][2]).toBeUndefined();
  });
});

describe('title bar tooltip', () => {
  it('names what is ready, with no dash', () => {
    const fmt = formatNow();
    expect(describePluginUpdatesReady([{ id: 'a', name: 'Autopilot', version: '0.5.10' }], t, fmt)).toBe(
      'Autopilot 0.5.10 is ready',
    );
    expect(
      describePluginUpdatesReady(
        [
          { id: 'a', name: 'Autopilot', version: '0.5.10' },
          { id: 'b', name: 'Ad-Free', version: '1.2.0' },
        ],
        t,
        fmt,
      ),
    ).toBe('Autopilot 0.5.10 and Ad-Free 1.2.0 are ready');
    expect(describePluginUpdatesReady([], t, fmt)).toBe('Marketplace');
  });
});

describe('source pins', () => {
  const read = (rel: string) => readFileSync(resolve(__dirname, '..', rel), 'utf8').replace(/\r\n/g, '\n');

  it('the Marketplace update path has no enable or disable call', () => {
    const settings = read('components/settings/PluginsSettings.tsx');
    const start = settings.indexOf('const installFromSource');
    const end = settings.indexOf('const installLocal');
    expect(start).toBeGreaterThan(-1);
    expect(settings.slice(start, end)).not.toContain('plugins_set_enabled');
    expect(read('stores/pluginUpdatesStore.ts')).not.toContain('plugins_set_enabled');
  });

  it('the title bar copy has no em dash', () => {
    expect(read('components/TitleBar.tsx')).not.toMatch(/Marketplace —/);
  });

  it('the touched plugin surfaces use Phosphor, not lucide', () => {
    for (const file of [
      'components/settings/PluginsSettings.tsx',
      'components/plugins/PluginDetailOverlay.tsx',
      'components/plugins/PluginConsentModal.tsx',
      'components/plugins/PluginChanges.tsx',
      'components/plugins/PluginUpdatesHost.tsx',
      'components/plugins/PluginUpdateLine.tsx',
    ]) {
      expect(read(file), file).not.toContain('lucide-react');
    }
  });
});

describe('consent queue', () => {
  const consentFor = (token: string) =>
    ({ token, subject: {}, commit: async () => {}, cancel: async () => {} }) as unknown as NonNullable<
      ReturnType<typeof usePluginUpdates.getState>['consent']
    >;

  it('shows the first consent and lines a second one up behind it', () => {
    const a = consentFor('a');
    const b = consentFor('b');
    const shown = queueConsent({ consent: null, consentQueue: [] }, a);
    expect(shown).toEqual({ consent: a, consentQueue: [] });
    const queued = queueConsent(shown, b);
    expect(queued.consent).toBe(a);
    expect(queued.consentQueue).toEqual([b]);
  });

  it('brings up the next consent when the showing one resolves', () => {
    const a = consentFor('a');
    const b = consentFor('b');
    const next = advanceConsent({ consent: a, consentQueue: [b] });
    expect(next).toEqual({ consent: b, consentQueue: [] });
    expect(advanceConsent(next)).toEqual({ consent: null, consentQueue: [] });
  });

  it('keeps both dialogs when two installs overlap', async () => {
    usePluginUpdates.setState({ consent: null, consentQueue: [], updating: [] });
    const second = { ...entry, id: 'other', name: 'Other' } as IndexEntry;
    vi.mocked(invoke).mockImplementation(async (command: string, args?: unknown) => {
      if (command === 'plugins_list') return [];
      if (command === 'plugins_begin_install') {
        const id = (args as { pluginId: string }).pluginId;
        return { ...preview(false), token: `tok-${id}` };
      }
      return undefined;
    });
    await usePluginUpdates.getState().install(source, entry);
    await usePluginUpdates.getState().install(source, second);
    expect(usePluginUpdates.getState().consent?.token).toBe('tok-drops-farmer');
    expect(usePluginUpdates.getState().consentQueue).toHaveLength(1);
    await usePluginUpdates.getState().cancelConsent();
    expect(usePluginUpdates.getState().consent?.token).toBe('tok-other');
    await usePluginUpdates.getState().cancelConsent();
    expect(usePluginUpdates.getState().consent).toBeNull();
  });
});
