import { beforeEach, describe, expect, it, vi } from 'vitest';
import { t } from '../i18n';

const mocks = vi.hoisted(() => ({ invoke: vi.fn(async () => undefined) }));
vi.mock('@tauri-apps/api/core', () => ({ invoke: mocks.invoke }));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => {}), emit: vi.fn() }));
vi.mock('../bootPreload', () => ({ takePreloadedSettings: () => null }));

import { useAppStore } from '../stores/AppStore';
import { useInstalledPlugins } from '../stores/installedPluginsStore';
import { usePluginCatalog } from '../stores/pluginCatalogStore';
import { getStaticItems, type PaletteItem } from './commandPaletteSources';
import { scoreItem } from './paletteRank';
import { pluginSearchRows } from './pluginSearch';
import { SETTINGS_INDEX } from '../components/settings/searchIndex';
import type { Catalog, CatalogEntry, PluginInfo } from '../types/plugins';

const status = (state: 'on' | 'off') => ({
  state,
  retry_in_secs: null,
  retry_at_ms: null,
  reason: state === 'off' ? ({ kind: 'you' } as const) : null,
  summary: null,
  prompt: null,
  ui_error: null,
});

const plugin = (over: Partial<PluginInfo>): PluginInfo =>
  ({
    id: 'community.drops-farmer',
    name: 'Autopilot',
    version: '0.5.12',
    author: 'x',
    tier: 'B',
    description: 'Collects drops and channel points for you.',
    homepage: null,
    enabled: true,
    running: true,
    kind: 'process',
    has_ui: true,
    source: 's',
    granted: { events: [], host_methods: [], credentials: [], network: 'none', ui: [] },
    credential_consent: {},
    has_panel: false,
    status: status('on'),
    home: { slot: 'drops.settings', place: 'Drops' },
    keywords: ['drops', 'points', 'farm', 'collect'],
    data_has_content: false,
    ...over,
  }) as PluginInfo;

const adFree = (over: Partial<PluginInfo> = {}) =>
  plugin({
    id: 'community.ad-bypass',
    name: 'Ad-Free',
    description: 'Plays streams without ads.',
    home: { slot: 'integrations.settings', place: 'Integrations' },
    keywords: ['ads', 'ad block', 'adblock', 'twitch ads'],
    ...over,
  });

const entry = (over: Partial<CatalogEntry>): CatalogEntry =>
  ({
    id: 'community.lists',
    name: 'Lists',
    version: '1.0.0',
    tier: 'A',
    description: 'Keep lists.',
    homepage: null,
    host_min: '8.0.0',
    released_at: null,
    keywords: ['lists', 'notes'],
    author: { name: 'a', pubkey: 'k' },
    artifact: { url: 'u', sha256: 's', signature_url: 'u' },
    installed_version: null,
    update: 'none',
    needs_app: null,
    ...over,
  }) as CatalogEntry;

const catalogOf = (entries: CatalogEntry[], updates: Catalog['updates'] = []): Catalog => ({
  sources: [{ url: 'u', name: 'StreamNook', official: true, entries, unavailableHere: 0, platform: 'windows-x86_64', error: null }],
  updates,
});

const ranked = (query: string): PaletteItem[] => {
  const q = query.toLowerCase();
  return getStaticItems(t, undefined, 0)
    .map((item) => ({ item, score: scoreItem(item, q) }))
    .filter((r) => r.score >= 0)
    .sort((a, b) => b.score - a.score)
    .map((r) => r.item);
};

const setStores = (plugins: PluginInfo[], catalog: Catalog | null = null) => {
  useInstalledPlugins.setState({ plugins, loaded: true });
  usePluginCatalog.setState({ catalog });
};

describe('plugin rows in the palette', () => {
  beforeEach(() => setStores([plugin({}), adFree()]));

  it('autopilot finds the plugin row first, ahead of Discord Status', () => {
    expect(ranked('autopilot')[0].id).toBe('plugin.community.drops-farmer');
  });

  it('ad block finds the Ad-Free row first', () => {
    expect(ranked('ad block')[0].id).toBe('plugin.community.ad-bypass');
  });

  it.each(['drops', 'ads'])('%s returns the plugin row', (query) => {
    const id = query === 'drops' ? 'plugin.community.drops-farmer' : 'plugin.community.ad-bypass';
    expect(ranked(query).map((i) => i.id)).toContain(id);
  });

  it('an on plugin reads Open in its place; an off one says Off', () => {
    const on = ranked('autopilot')[0];
    expect(on.subtitle).toBe('Plugin · Open in Drops');
    setStores([plugin({ status: status('off') })]);
    expect(ranked('autopilot')[0].subtitle).toBe('Plugin · Off · Open in Drops');
  });

  it('Enter on an off plugin opens its home and never switches it on', () => {
    setStores([plugin({ status: status('off'), enabled: false })]);
    const open = vi.spyOn(useAppStore.getState(), 'openPluginHome').mockImplementation(() => {});
    void ranked('autopilot')[0].run();
    expect(open).toHaveBeenCalledWith('community.drops-farmer');
    expect(mocks.invoke).not.toHaveBeenCalledWith('plugins_set_enabled', expect.anything());
    open.mockRestore();
  });

  it('a plugin with no home opens Installed with its card expanded', () => {
    setStores([plugin({ id: 'app.streamnook.lists', name: 'Lists', home: null, keywords: [] })]);
    const item = ranked('lists')[0];
    expect(item.subtitle).toBe('Plugin · Open in Marketplace');
    const market = vi.spyOn(useAppStore.getState(), 'openMarketplace').mockImplementation(() => {});
    void item.run();
    expect(market).toHaveBeenCalledWith({ tab: 'installed', expand: 'app.streamnook.lists' });
    market.mockRestore();
  });

  it('the old static Ad Blocking and Autopilot keywords no longer steal the match', () => {
    setStores([]);
    expect(ranked('autopilot').some((i) => i.id.startsWith('settings.') || /Discord/.test(i.title))).toBe(false);
  });
});

describe('not-installed plugins in the palette', () => {
  beforeEach(() => setStores([], catalogOf([entry({})])));

  it('shows only when the query names the plugin or its keywords', () => {
    expect(ranked('lists').map((i) => i.id)).toContain('plugin.catalog.community.lists');
    expect(ranked('notes').map((i) => i.id)).toContain('plugin.catalog.community.lists');
    expect(ranked('lst').map((i) => i.id)).not.toContain('plugin.catalog.community.lists');
    expect(ranked('zebra').map((i) => i.id)).not.toContain('plugin.catalog.community.lists');
  });

  it('reads Not installed and lands on the detail page', () => {
    const item = ranked('lists').find((i) => i.id === 'plugin.catalog.community.lists')!;
    expect(item.subtitle).toBe('Plugin · Not installed · View in Marketplace');
    const market = vi.spyOn(useAppStore.getState(), 'openMarketplace').mockImplementation(() => {});
    void item.run();
    expect(market).toHaveBeenCalledWith({ tab: 'discover', pluginId: 'community.lists', detail: true });
    market.mockRestore();
  });

  it('an installed plugin is not also offered from the catalog', () => {
    setStores([plugin({ id: 'community.lists', name: 'Lists' })], catalogOf([entry({})]));
    expect(ranked('lists').filter((i) => i.title === 'Lists')).toHaveLength(1);
  });
});

describe('palette quick actions', () => {
  it('always offers Open Marketplace and names Drops by its name', () => {
    setStores([]);
    const items = getStaticItems(t, undefined, 0);
    expect(items.some((i) => i.id === 'qa.openMarketplace' && i.title === 'Open Marketplace')).toBe(true);
    expect(items.find((i) => i.id === 'qa.openDrops')?.title).toBe('Open Drops');
  });

  it('shows Plugin updates only when some are counted', () => {
    setStores([], catalogOf([]));
    expect(getStaticItems(t, undefined, 0).some((i) => i.id === 'qa.pluginUpdates')).toBe(false);
    setStores([], catalogOf([], [{ id: 'a', name: 'A', version: '2', source_url: 'u' }]));
    const row = getStaticItems(t, undefined, 0).find((i) => i.id === 'qa.pluginUpdates');
    expect(row?.title).toBe('Plugin updates (1)');
    const market = vi.spyOn(useAppStore.getState(), 'openMarketplace').mockImplementation(() => {});
    void row?.run();
    expect(market).toHaveBeenCalledWith({ tab: 'installed' });
    market.mockRestore();
  });
});

describe('plugin rows in Settings search', () => {
  const rows = (q: string, plugins: PluginInfo[], catalog: Catalog | null = null) => pluginSearchRows(q, t, plugins, catalog);

  it.each([
    ['autopilot', 'Autopilot'],
    ['drops', 'Autopilot'],
    ['ad block', 'Ad-Free'],
    ['ads', 'Ad-Free'],
  ])('%s returns the %s row first', (query, name) => {
    expect(rows(query, [plugin({}), adFree()])[0].title).toBe(name);
  });

  it('an off plugin says so and a plugin row opens the home', () => {
    const [row] = rows('autopilot', [plugin({ status: status('off') })]);
    expect(row.description).toBe('Plugin · Off · Open in Drops');
    expect(row.plugin).toEqual({ id: 'community.drops-farmer', action: 'home' });
  });

  it('a not-installed plugin appears only on a match', () => {
    const catalog = catalogOf([entry({})]);
    expect(rows('lists', [], catalog)[0].plugin).toEqual({ id: 'community.lists', action: 'detail' });
    expect(rows('zebra', [], catalog)).toEqual([]);
  });

  it('Channel Points names the plugin from the store and opens its home', () => {
    const row = rows('channel points', [plugin({ name: 'Autopilot' })]).find((r) => r.section === 'Channel Points');
    expect(row?.description).toBe('Points and drops automation is the Autopilot plugin. Open in Drops');
    const absent = rows('channel points', [], catalogOf([entry({ id: 'community.drops-farmer', name: 'Autopilot', keywords: ['points'] })]));
    expect(absent.find((r) => r.section === 'Channel Points')?.description).toBe(
      'Points and drops automation is the Autopilot plugin. View in Marketplace',
    );
  });

  it('the static index still has no plugin rows of its own', () => {
    expect(SETTINGS_INDEX.some((e) => e.plugin)).toBe(false);
  });
});

describe('copy', () => {
  it('new strings avoid the banned words and em dashes', () => {
    setStores([plugin({}), adFree({ status: status('off') })], catalogOf([entry({})], [{ id: 'a', name: 'A', version: '2', source_url: 'u' }]));
    const text = [
      ...getStaticItems(t, undefined, 0).filter((i) => i.id.startsWith('plugin.') || i.id.startsWith('qa.plugin') || i.id === 'qa.openMarketplace'),
    ]
      .map((i) => `${i.title} ${i.subtitle}`)
      .concat(pluginSearchRows('channel points', t, [plugin({})], null).map((r) => r.description ?? ''))
      .join(' ')
      .toLowerCase();
    for (const banned of ['add-on', 'store', 'overlay', 'center', 'process', '—']) {
      expect(text).not.toContain(banned);
    }
  });
});
