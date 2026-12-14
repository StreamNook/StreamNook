// Plugin rows for the Ctrl+K palette and Settings search. Both read the same
// two stores (installed list, catalog) and land the same way: an installed
// plugin opens its home, a plugin that is not installed opens its Marketplace
// page. Names, places and keywords come from the stores, never from here.

import { useAppStore } from '../stores/AppStore';
import { useInstalledPlugins } from '../stores/installedPluginsStore';
import { catalogEntries, countedUpdates, usePluginCatalog } from '../stores/pluginCatalogStore';
import type { SettingsIndexEntry } from '../components/settings/searchIndex';
import type { Catalog, CatalogEntry, PluginInfo } from '../types/plugins';

export const DROPS_AUTOMATION_PLUGIN_ID = 'community.drops-farmer';

export type PluginTarget = { id: string; action: 'home' | 'detail' };

export interface PluginHit {
  id: string;
  name: string;
  subtitle: string;
  matchText: string;
  installed: boolean;
  target: PluginTarget;
}

const words = (text: string): string => text.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

function openLabel(plugin: PluginInfo): string {
  return plugin.home ? `Open in ${plugin.home.place}` : 'Open in Marketplace';
}

export function installedSubtitle(plugin: PluginInfo): string {
  const off = plugin.status.state === 'off' ? ' · Off' : '';
  return `Plugin${off} · ${openLabel(plugin)}`;
}

export const NOT_INSTALLED_SUBTITLE = 'Plugin · Not installed · View in Marketplace';

function matchTextOf(name: string, keywords: readonly string[] | undefined, description: string): string {
  return words([name, ...(keywords ?? []), description].join(' '));
}

export function installedHit(plugin: PluginInfo): PluginHit {
  return {
    id: plugin.id,
    name: plugin.name,
    subtitle: installedSubtitle(plugin),
    matchText: matchTextOf(plugin.name, plugin.keywords, plugin.description),
    installed: true,
    target: { id: plugin.id, action: 'home' },
  };
}

export function catalogHit(entry: CatalogEntry): PluginHit {
  return {
    id: entry.id,
    name: entry.name,
    subtitle: NOT_INSTALLED_SUBTITLE,
    matchText: matchTextOf(entry.name, entry.keywords, ''),
    installed: false,
    target: { id: entry.id, action: 'detail' },
  };
}

/** Installed plugins always; catalog plugins that are not installed, to be
 *  shown only when the query names them. */
export function pluginHits(plugins: readonly PluginInfo[], catalog: Catalog | null): PluginHit[] {
  const installedIds = new Set(plugins.map((p) => p.id));
  const offered = catalogEntries(catalog).filter((e) => !installedIds.has(e.id));
  return [...plugins.map(installedHit), ...offered.map(catalogHit)];
}

/** Every word of the query appears in the plugin's name, keywords or description. */
export function hitMatches(hit: PluginHit, query: string): boolean {
  const tokens = words(query).split(' ').filter(Boolean);
  if (tokens.length === 0) return false;
  return tokens.every((t) => hit.matchText.includes(t));
}

export function openPluginTarget(target: PluginTarget): void {
  const app = useAppStore.getState();
  if (target.action === 'home') app.openPluginHome(target.id);
  else app.openMarketplace({ tab: 'discover', pluginId: target.id, detail: true });
}

export function currentPluginHits(): PluginHit[] {
  return pluginHits(useInstalledPlugins.getState().plugins, usePluginCatalog.getState().catalog);
}

export function pluginUpdateCount(): number {
  return countedUpdates(usePluginCatalog.getState().catalog).length;
}

export function installedDropsAutomation(plugins: readonly PluginInfo[]): PluginInfo | undefined {
  return plugins.find((p) => p.id === DROPS_AUTOMATION_PLUGIN_ID);
}

export interface PluginSearchRow extends SettingsIndexEntry {
  plugin: PluginTarget;
}

function rowOf(hit: PluginHit, description: string, section: string, tab: string, title = hit.name): PluginSearchRow {
  return { tab, section, title, description, plugin: hit.target };
}

/** Settings search rows for plugins matching `query`, best first. */
export function pluginSearchRows(
  query: string,
  plugins: readonly PluginInfo[] = useInstalledPlugins.getState().plugins,
  catalog: Catalog | null = usePluginCatalog.getState().catalog,
): PluginSearchRow[] {
  const hits = pluginHits(plugins, catalog);
  const rows = hits
    .filter((h) => hitMatches(h, query))
    .map((h) => rowOf(h, h.subtitle, 'Plugins', 'Integrations'));
  const automation = hits.find((h) => h.id === DROPS_AUTOMATION_PLUGIN_ID);
  if (automation && hitMatches({ ...automation, matchText: `${automation.matchText} channel points bonus claim` }, query)) {
    const installed = plugins.find((p) => p.id === automation.id);
    const tail = installed ? openLabel(installed) : 'View in Marketplace';
    rows.push(
      rowOf(automation, `Points and drops automation is the ${automation.name} plugin. ${tail}`, 'Channel Points', 'Chat', 'Points and drops automation'),
    );
  }
  return rows;
}
