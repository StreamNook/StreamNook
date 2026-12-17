// Plugin rows for the Ctrl+K palette and Settings search. Both read the same
// two stores (installed list, catalog) and land the same way: an installed
// plugin opens its home, a plugin that is not installed opens its Marketplace
// page. Names, places and keywords come from the stores, never from here.

import { useAppStore } from '../stores/AppStore';
import { useInstalledPlugins } from '../stores/installedPluginsStore';
import { catalogEntries, countedUpdates, usePluginCatalog } from '../stores/pluginCatalogStore';
import type { TranslateFn } from '../i18n';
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

function openLabel(plugin: PluginInfo, t: TranslateFn): string {
  return plugin.home ? t('plugin-search-open-in', { place: plugin.home.place }) : t('plugin-search-open-marketplace');
}

export function installedSubtitle(plugin: PluginInfo, t: TranslateFn): string {
  const action = openLabel(plugin, t);
  return plugin.status.state === 'off'
    ? t('plugin-search-subtitle-off', { action })
    : t('plugin-search-subtitle-on', { action });
}

export const NOT_INSTALLED_SUBTITLE_KEY = 'plugin-search-not-installed';

function matchTextOf(name: string, keywords: readonly string[] | undefined, description: string): string {
  return words([name, ...(keywords ?? []), description].join(' '));
}

export function installedHit(plugin: PluginInfo, t: TranslateFn): PluginHit {
  return {
    id: plugin.id,
    name: plugin.name,
    subtitle: installedSubtitle(plugin, t),
    matchText: matchTextOf(plugin.name, plugin.keywords, plugin.description),
    installed: true,
    target: { id: plugin.id, action: 'home' },
  };
}

export function catalogHit(entry: CatalogEntry, t: TranslateFn): PluginHit {
  return {
    id: entry.id,
    name: entry.name,
    subtitle: t(NOT_INSTALLED_SUBTITLE_KEY),
    matchText: matchTextOf(entry.name, entry.keywords, ''),
    installed: false,
    target: { id: entry.id, action: 'detail' },
  };
}

/** Installed plugins always; catalog plugins that are not installed, to be
 *  shown only when the query names them. */
export function pluginHits(plugins: readonly PluginInfo[], catalog: Catalog | null, t: TranslateFn): PluginHit[] {
  const installedIds = new Set(plugins.map((p) => p.id));
  const offered = catalogEntries(catalog).filter((e) => !installedIds.has(e.id));
  return [...plugins.map((p) => installedHit(p, t)), ...offered.map((e) => catalogHit(e, t))];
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

export function currentPluginHits(t: TranslateFn): PluginHit[] {
  return pluginHits(useInstalledPlugins.getState().plugins, usePluginCatalog.getState().catalog, t);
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
  t: TranslateFn,
  plugins: readonly PluginInfo[] = useInstalledPlugins.getState().plugins,
  catalog: Catalog | null = usePluginCatalog.getState().catalog,
): PluginSearchRow[] {
  const hits = pluginHits(plugins, catalog, t);
  const rows = hits
    .filter((h) => hitMatches(h, query))
    .map((h) => rowOf(h, h.subtitle, 'Plugins', 'Integrations'));
  const automation = hits.find((h) => h.id === DROPS_AUTOMATION_PLUGIN_ID);
  if (automation && hitMatches({ ...automation, matchText: `${automation.matchText} channel points bonus claim` }, query)) {
    const installed = plugins.find((p) => p.id === automation.id);
    const tail = installed ? openLabel(installed, t) : t('plugin-search-view-marketplace');
    rows.push(
      rowOf(
        automation,
        t('plugin-search-automation-desc', { name: automation.name, action: tail }),
        'Channel Points',
        'Chat',
        t('plugin-search-automation-title'),
      ),
    );
  }
  return rows;
}
