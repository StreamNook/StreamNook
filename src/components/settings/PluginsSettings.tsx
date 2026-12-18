import { useCallback, useEffect, useMemo, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { motion, AnimatePresence } from 'framer-motion';
import {
  CaretDown,
  FolderOpen,
  Globe,
  Key,
  Plus,
  PuzzlePiece,
  Scroll,
  Trash,
} from 'phosphor-react';
import { useAppStore } from '../../stores/AppStore';
import { useInstalledPlugins } from '../../stores/installedPluginsStore';
import { OpenHomeButton, PluginStatusLine, PluginSwitch, uninstallCopy } from '../plugins/pluginParts';
import { installProgressLabel, usePluginUpdates } from '../../stores/pluginUpdatesStore';
import { refreshCatalogIfStale, usePluginCatalog } from '../../stores/pluginCatalogStore';
import PluginChanges from '../plugins/PluginChanges';
import PluginUpdateLine from '../plugins/PluginUpdateLine';
import { SettingsSection } from './_primitives';
import { Tooltip } from '../ui/Tooltip';
import TierBadge from '../plugins/TierBadge';
import OfficialBadge from '../plugins/OfficialBadge';
import { OverlayControls, OverlaySearch, OverlayTabs } from '../ui/OverlayPage';
import PluginConsentModal, { ConsentSubject } from '../plugins/PluginConsentModal';
import PluginDetailOverlay from '../plugins/PluginDetailOverlay';
import PluginPanelRenderer from '../plugins/PluginPanelRenderer';
import PluginIcon from '../plugins/PluginIcon';
import PluginMark from '../plugins/PluginMark';
import InstalledBadge from '../plugins/InstalledBadge';
import { usePluginUiRegistry } from '../../plugins-ui/registry';
import {
  capabilityLines,
  CatalogEntry,
  compareVersions,
  IndexEntry,
  PluginInfo,
  SourceInfo,
} from '../../types/plugins';
import { Logger } from '../../utils/logger';
import { t as translate, useT, type TranslateFn } from '../../i18n';

/**
 * Friendly name for an `<os>-<arch>` platform key.
 *
 * The key is what the index is filtered against, but "linux-x86_64" is a
 * developer string: an empty marketplace should say "Linux". Falls back to the
 * raw key rather than inventing a name, so an unexpected platform still reads
 * as something rather than as nothing.
 */
function osName(platformKey: string, t: TranslateFn): string {
  const os = platformKey.split('-')[0];
  if (os === 'linux') return 'Linux';
  if (os === 'macos') return 'macOS';
  if (os === 'windows') return 'Windows';
  return platformKey || t('plugins-settings-this-system');
}

// Canonical bevel recipe lives in globals.css as --bevel-tile.
const TILE_BEVEL = 'var(--bevel-tile)';

/** Quiet icon button used in card action clusters. */
const IconAction = ({
  hint,
  onClick,
  danger = false,
  active = false,
  children,
}: {
  hint: string;
  onClick: () => void;
  danger?: boolean;
  active?: boolean;
  children: React.ReactNode;
}) => (
  <Tooltip content={hint} delay={200}>
    <button
      type="button"
      onClick={onClick}
      className={`rounded-md p-1.5 transition-colors ${
        danger
          ? 'text-textMuted hover:bg-white/[0.06] hover:text-textPrimary'
          : active
            ? 'bg-white/[0.06] text-textPrimary'
            : 'text-textMuted hover:bg-white/[0.06] hover:text-textPrimary'
      }`}
    >
      {children}
    </button>
  </Tooltip>
);

const Chip = ({
  label,
  onClick,
  disabled = false,
  emphasis = false,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  emphasis?: boolean;
}) => (
  <button
    type="button"
    disabled={disabled}
    onClick={onClick}
    className={`rounded-lg px-3 py-1.5 text-[12px] font-medium transition-colors border ${
      disabled
        ? 'border-white/5 bg-white/[0.03] text-textMuted cursor-default'
        : emphasis
          ? 'border-accent/25 bg-accent/15 text-textPrimary hover:bg-accent/25'
          : 'border-white/10 bg-white/5 text-textSecondary hover:bg-white/10 hover:text-textPrimary'
    }`}
  >
    {label}
  </button>
);

/** Soft expand/collapse used for card details and source browsing. */
const Reveal = ({ open, children }: { open: boolean; children: React.ReactNode }) => (
  <AnimatePresence initial={false}>
    {open && (
      <motion.div
        initial={{ height: 0, opacity: 0 }}
        animate={{ height: 'auto', opacity: 1 }}
        exit={{ height: 0, opacity: 0 }}
        transition={{ duration: 0.18, ease: 'easeOut' }}
        className="overflow-hidden"
      >
        {children}
      </motion.div>
    )}
  </AnimatePresence>
);

const Hairline = () => <div className="mx-3 my-1 h-px bg-white/[0.06]" />;

// Module-level SWR cache so reopening Marketplace paints installed plugins and
// the catalog immediately while refreshing sources in parallel in the background.
const marketplaceCache: {
  sources: SourceInfo[];
} = {
  sources: [],
};

const PluginsSettings = () => {
  const t = useT();
  const addToast = useAppStore((s) => s.addToast);
  // Settings panels contributed by loaded ui plugins (the in-process
  // equivalent of a process plugin's host-rendered panel).
  const uiSettingsPanels = usePluginUiRegistry((s) => s.settingsPanels);
  const plugins = useInstalledPlugins((s) => s.plugins);
  const [sources, setSources] = useState<SourceInfo[]>(() => marketplaceCache.sources);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [panelOpen, setPanelOpen] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<'discover' | 'installed' | 'sources'>(
    () => useAppStore.getState().marketplaceRequest?.tab ?? (usePluginUpdates.getState().updates.length > 0 ? 'installed' : 'discover')
  );
  const [detail, setDetail] = useState<{ entry: CatalogEntry; source: SourceInfo } | null>(null);
  const [newSourceUrl, setNewSourceUrl] = useState('');
  const [showAddSource, setShowAddSource] = useState(false);
  const [confirmSourceUrl, setConfirmSourceUrl] = useState<string | null>(null);
  const [localDir, setLocalDir] = useState('');
  const [showDevelop, setShowDevelop] = useState(false);
  const [busy, setBusy] = useState(false);
  const [consent, setConsent] = useState<{
    subject: ConsentSubject;
    proceed: () => Promise<void>;
  } | null>(null);
  const [confirmUninstall, setConfirmUninstall] = useState<string | null>(null);
  const [whatsNewOpen, setWhatsNewOpen] = useState<string | null>(null);
  const install = usePluginUpdates((s) => s.install);
  const updating = usePluginUpdates((s) => s.updating);
  const progress = usePluginUpdates((s) => s.progress);
  const updatedTo = usePluginUpdates((s) => s.updated);
  const revision = usePluginUpdates((s) => s.revision);
  const openChanges = usePluginUpdates((s) => s.openChanges);

  const refresh = useCallback(async () => {
    try {
      const [, sourceList] = await Promise.all([
        useInstalledPlugins.getState().refresh(),
        invoke<SourceInfo[]>('plugins_sources'),
      ]);
      marketplaceCache.sources = sourceList;
      setSources(sourceList);
    } catch (err) {
      Logger.error('[Plugins] refresh failed:', err);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh, revision]);

  useEffect(() => {
    let disposed = false;
    const unlisteners: (() => void)[] = [];
    const setup = async () => {
      for (const eventName of ['plugin://state-changed', 'plugin://summary-changed', 'plugin://panels-changed']) {
        const un = await listen(eventName, () => refresh());
        if (disposed) un();
        else unlisteners.push(un);
      }
    };
    setup();
    return () => {
      disposed = true;
      unlisteners.forEach((un) => un());
    };
  }, [refresh]);

  const catalogData = usePluginCatalog((s) => s.catalog);
  const catalog = useMemo(() => {
    const byUrl = new Map(sources.map((s) => [s.url, s]));
    const seen = new Set<string>();
    const merged: { entry: CatalogEntry; source: SourceInfo }[] = [];
    for (const listed of catalogData?.sources ?? []) {
      const source: SourceInfo = byUrl.get(listed.url) ?? {
        url: listed.url,
        name: listed.name,
        operator: '',
        fingerprint: '',
        official: listed.official,
      };
      for (const entry of listed.entries) {
        if (seen.has(entry.id)) continue;
        seen.add(entry.id);
        merged.push({ entry, source });
      }
    }
    return merged;
  }, [catalogData, sources]);
  const otherPlatformOnly = (catalogData?.sources ?? []).reduce((n, s) => n + s.unavailableHere, 0);
  const sourcesReached = (catalogData?.sources ?? []).filter((s) => !s.error).length;
  const platformKey = catalogData?.sources.find((s) => s.platform)?.platform ?? '';

  useEffect(() => {
    void refreshCatalogIfStale();
  }, []);

  const marketplaceRequest = useAppStore((s) => s.marketplaceRequest);
  useEffect(() => {
    if (!marketplaceRequest) return;
    setTab(marketplaceRequest.tab);
    const wanted = marketplaceRequest.detail ? marketplaceRequest.pluginId : undefined;
    if (wanted) {
      const found = catalog.find((c) => c.entry.id === wanted);
      if (found) setDetail(found);
    }
    if (!marketplaceRequest.expand && (!wanted || catalog.length > 0)) {
      useAppStore.getState().clearMarketplaceRequest();
    }
  }, [marketplaceRequest, catalog]);

  const filteredCatalog = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return catalog;
    return catalog.filter(
      ({ entry }) =>
        entry.name.toLowerCase().includes(q) ||
        entry.description.toLowerCase().includes(q) ||
        entry.author.name.toLowerCase().includes(q)
    );
  }, [catalog, search]);

  const fail = (err: unknown) => {
    Logger.error('[Plugins] action failed:', err);
    addToast(String(err), 'error');
  };

  useEffect(() => {
    const expand = marketplaceRequest?.expand;
    if (!expand) return;
    const target = plugins.find((p) => p.id === expand);
    if (!target) return;
    const hasOwnPanel = !target.home && (target.has_panel || !!uiSettingsPanels[target.id]);
    setExpanded(hasOwnPanel ? null : expand);
    setPanelOpen(hasOwnPanel ? expand : null);
    useAppStore.getState().clearMarketplaceRequest();
  }, [marketplaceRequest, plugins, uiSettingsPanels]);

  const pendingUpdates = useMemo(
    () => catalog.filter((c) => c.entry.update === 'available' && plugins.some((p) => p.id === c.entry.id)),
    [catalog, plugins],
  );
  const updateAll = async () => {
    for (const { source, entry } of pendingUpdates) {
      await install(source, entry);
    }
    await refresh();
  };

  const installFromSource = async (source: SourceInfo, entry: IndexEntry) => {
    await install(source, entry);
    await refresh();
  };

  const installLocal = async () => {
    if (!localDir.trim()) return;
    setBusy(true);
    try {
      const plugin = await invoke<PluginInfo>('plugins_install_local', {
        dir: localDir.trim(),
      });
      addToast(translate('plugins-settings-registered', { name: plugin.name }), 'success');
      setLocalDir('');
      await refresh();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };

  const addSource = async () => {
    if (!confirmSourceUrl) return;
    setBusy(true);
    try {
      const source = await invoke<SourceInfo>('plugins_add_source', { url: confirmSourceUrl });
      addToast(translate('plugins-settings-source-added', { name: source.name, key: source.fingerprint }), 'success');
      setNewSourceUrl('');
      setShowAddSource(false);
      await refresh();
    } catch (err) {
      fail(err);
    } finally {
      setConfirmSourceUrl(null);
      setBusy(false);
    }
  };

  const uninstall = async (pluginId: string) => {
    try {
      await invoke('plugins_uninstall', { pluginId });
      setConfirmUninstall(null);
      await refresh();
    } catch (err) {
      fail(err);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <OverlayTabs
        tabs={[
          { id: 'discover', label: t('plugins-settings-tab-discover') },
          { id: 'installed', label: t('plugins-settings-tab-installed'), count: plugins.length || undefined },
          { id: 'sources', label: t('plugins-settings-tab-sources') },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === 'discover' && (
        <OverlayControls>
          <OverlaySearch value={search} onChange={setSearch} placeholder={t('plugins-settings-search')} />
        </OverlayControls>
      )}

      {/* Discover */}
      {tab === 'discover' &&
        (catalog.length === 0 ? (
          <div className="flex flex-col items-center py-12 text-center">
            <PuzzlePiece size={40} className="mb-4 text-accent-on-surface opacity-60" />
            {otherPlatformOnly > 0 ? (
              <>
                <h2 className="text-[16px] font-semibold text-textPrimary">
                  {t('plugins-settings-none-for-os-title', { os: osName(platformKey, t) })}
                </h2>
                <p className="mt-1.5 max-w-[400px] text-[13px] leading-relaxed text-textSecondary">
                  {t('plugins-settings-none-for-os-body', { count: otherPlatformOnly, os: osName(platformKey, t) })}
                </p>
              </>
            ) : (
              <>
                <h2 className="text-[16px] font-semibold text-textPrimary">{t('plugins-settings-empty-title')}</h2>
                <p className="mt-1.5 max-w-[400px] text-[13px] leading-relaxed text-textSecondary">
                  {sourcesReached === 0
                    ? t('plugins-settings-empty-unreachable')
                    : t('plugins-settings-empty-hint')}
                </p>
              </>
            )}
          </div>
        ) : filteredCatalog.length === 0 ? (
          <p className="py-12 text-center text-[13px] text-textSecondary">
            {t('plugins-settings-no-match')}
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filteredCatalog.map(({ entry, source }) => {
              const installedPlugin = plugins.find((p) => p.id === entry.id);
              const hasUpdate = Boolean(
                installedPlugin && compareVersions(entry.version, installedPlugin.version) > 0
              );
              const isCurrent = Boolean(installedPlugin) && !hasUpdate;
              const isBusy = updating.includes(entry.id);
              return (
                <div
                  key={entry.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => setDetail({ entry, source })}
                  onKeyDown={(e) => {
                    if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
                      e.preventDefault();
                      setDetail({ entry, source });
                    }
                  }}
                  className="glass-panel flex cursor-pointer flex-col rounded-lg p-3.5 text-left transition-colors hover:bg-glass-hover"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-[14px] font-semibold text-textPrimary">
                        {entry.name}
                      </span>
                      {entry.official && <OfficialBadge />}
                    </div>
                    <span className="mt-1 flex items-center gap-1.5 text-[11px] text-textMuted">
                      <PluginIcon
                        iconUrl={entry.icon_url}
                        official={!!entry.official}
                        author={entry.author.name}
                        authorVerified={entry.author.verified}
                        tier={entry.tier}
                        sizeClass="h-5 w-5 rounded"
                        glyphSize={10}
                      />
                      <span className="truncate">{t('plugins-settings-by', { author: entry.author.name })}</span>
                    </span>
                  </div>
                  <div className="mt-2.5 flex items-center gap-1.5">
                    <TierBadge tier={entry.tier} />
                  </div>
                  <p
                    className="mt-2 flex-1 text-[12px] leading-relaxed text-textSecondary"
                    style={{
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                    }}
                  >
                    {entry.description}
                  </p>
                  <div className="mt-3 flex items-center justify-between">
                    <span className="text-[11px] text-textMuted">v{entry.version}</span>
                    {isCurrent ? (
                      <InstalledBadge />
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy || Boolean(entry.needs_app)}
                        onClick={(e) => {
                          e.stopPropagation();
                          void installFromSource(source, entry);
                        }}
                        className="glass-button px-2.5 py-1 text-[11px] font-medium text-textPrimary disabled:cursor-default disabled:text-textMuted"
                      >
                        {entry.needs_app
                          ? t('plugins-settings-needs-app', { version: entry.needs_app })
                          : isBusy
                            ? installProgressLabel(progress[entry.id], t)
                            : hasUpdate
                              ? t('plugins-settings-update')
                              : t('plugins-settings-get')}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ))}

      {/* Installed */}
      {tab === 'installed' &&
        (plugins.length === 0 ? (
        <div className="flex flex-col items-center py-10 text-center">
          <PuzzlePiece size={40} className="mb-4 text-accent-on-surface opacity-60" />
          <h2 className="text-[16px] font-semibold text-textPrimary">{t('plugins-settings-installed-empty-title')}</h2>
          <p className="mt-1.5 max-w-[400px] text-[13px] leading-relaxed text-textSecondary">
            {t('plugins-settings-installed-empty-hint')}
          </p>
          <div className="mt-5 flex gap-2">
            <Chip label={t('plugins-settings-open-discover')} emphasis onClick={() => setTab('discover')} />
            <Chip label={t('plugins-settings-manage-sources')} onClick={() => setTab('sources')} />
          </div>
        </div>
      ) : (
        <SettingsSection
          label="Installed"
          description="Plugins add features to StreamNook. Each one can only do what its card lists."
          icon={<PuzzlePiece size={14} weight="fill" />}
          bare
        >
          {pendingUpdates.length >= 2 && (
            <div className="glass-panel flex items-center justify-between gap-3 rounded-lg px-4 py-3">
              <span className="text-[13px] text-textPrimary">{t('plugins-settings-updates-available', { count: pendingUpdates.length })}</span>
              <Chip
                label={t('plugins-settings-update-all')}
                emphasis
                disabled={pendingUpdates.some((u) => updating.includes(u.entry.id))}
                onClick={() => void updateAll()}
              />
            </div>
          )}
          {plugins.map((plugin) => {
            const isExpanded = expanded === plugin.id;
            const isPanelOpen = panelOpen === plugin.id;
            // A plugin has a settings panel either via the wire protocol
            // (process plugins, has_panel) or by contributing its own
            // component (ui plugins, registered while loaded).
            const UiSettingsPanel = uiSettingsPanels[plugin.id];
            const hasSettings =
              !plugin.home && (plugin.has_panel || !!UiSettingsPanel) && plugin.status.state !== 'off';
            // Official-ness isn't stored on the installed record; derive it
            // from the source the plugin came from (built-in source = official).
            const pluginOfficial =
              sources.find((s) => s.url === plugin.source)?.official ?? false;
            // An update is available when a source's catalog lists a newer
            // version of this installed plugin. Surfacing it here (the Installed
            // tab) means users update their own plugins without hunting for them
            // in a large Discover catalog.
            const listed = catalog.find((c) => c.entry.id === plugin.id);
            const updateMatch = listed?.entry.update === 'available' ? listed : undefined;
            const updateNeedsApp = listed?.entry.update === 'needs_app' ? listed.entry.needs_app : null;
            const isUpdating = updating.includes(plugin.id);
            return (
              <div key={plugin.id} className="glass-panel rounded-lg p-4">
                <div className="flex items-start gap-3.5">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <PluginMark pluginId={plugin.id} size={18} />
                      <span className="truncate text-[14px] font-semibold text-textPrimary">
                        {plugin.name}
                      </span>
                      {pluginOfficial && <OfficialBadge />}
                      <TierBadge tier={plugin.tier} />
                      {plugin.source === 'local-dev' && (
                        <span className="rounded bg-textPrimary/[0.08] px-1.5 py-0.5 text-[11px] font-medium text-textSecondary">
                          {t('plugins-settings-dev')}
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5">
                      <PluginStatusLine plugin={plugin} />
                    </div>
                    <p className="mt-0.5 truncate text-[12px] text-textMuted">
                      {t('plugins-settings-version-by', { version: plugin.version, author: plugin.author })}
                    </p>
                  </div>
                  <div className="-mt-0.5 flex flex-shrink-0 items-center gap-0.5">
                    <OpenHomeButton plugin={plugin} />
                    {hasSettings && (
                      <button
                        type="button"
                        aria-expanded={isPanelOpen}
                        onClick={() => {
                          setPanelOpen(isPanelOpen ? null : plugin.id);
                          if (!isPanelOpen) setExpanded(null);
                        }}
                        className="flex flex-shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12px] font-medium text-textSecondary transition-colors hover:bg-white/[0.06] hover:text-textPrimary"
                      >
                        {t('common-settings')}
                      </button>
                    )}
                    <IconAction
                      hint={isExpanded ? t('plugins-settings-hide-details') : t('plugins-settings-details')}
                      active={isExpanded}
                      onClick={() => {
                        setExpanded(isExpanded ? null : plugin.id);
                        if (!isExpanded) setPanelOpen(null);
                      }}
                    >
                      <motion.span
                        animate={{ rotate: isExpanded ? 180 : 0 }}
                        transition={{ duration: 0.15 }}
                        className="block"
                      >
                        <CaretDown size={15} />
                      </motion.span>
                    </IconAction>
                    <IconAction
                      hint={t('plugins-settings-uninstall')}
                      danger
                      onClick={() => setConfirmUninstall(plugin.id)}
                    >
                      <Trash size={14} />
                    </IconAction>
                    <div className="ml-2">
                      <PluginSwitch plugin={plugin} />
                    </div>
                  </div>
                </div>

                {updateNeedsApp && !updateMatch && (
                  <div className="mt-2.5 border-t border-white/[0.06] pt-2.5 text-[12px] text-textSecondary">
                    {t('plugins-settings-needs-app', { version: updateNeedsApp })}
                  </div>
                )}

                {updateMatch && (
                  <PluginUpdateLine
                    offeredVersion={updateMatch.entry.version}
                    hasNotes={Boolean(updateMatch.entry.changelog_url)}
                    notesOpen={whatsNewOpen === plugin.id}
                    updating={isUpdating}
                    onToggleNotes={() => setWhatsNewOpen(whatsNewOpen === plugin.id ? null : plugin.id)}
                    onUpdate={() => void installFromSource(updateMatch.source, updateMatch.entry)}
                  />
                )}
                {!updateMatch && updatedTo[plugin.id] === plugin.version && (
                  <div className="mt-2.5 flex items-center gap-2 border-t border-white/[0.06] pt-2.5 text-[12px] text-textSecondary">
                    <span>{t('plugins-settings-updated-to', { version: plugin.version })}</span>
                    <span className="text-textMuted">·</span>
                    <button
                      type="button"
                      onClick={() => openChanges(plugin.id, plugin.name)}
                      className="font-medium text-textSecondary transition-colors hover:text-textPrimary"
                    >
                      {t('plugins-settings-whats-new')}
                    </button>
                  </div>
                )}
                <Reveal open={!!updateMatch && whatsNewOpen === plugin.id}>
                  <div className="mt-3 rounded-lg bg-white/[0.02] px-3.5 py-3">
                    <PluginChanges
                      key={`${plugin.id}@${plugin.version}`}
                      pluginId={plugin.id}
                      installedVersion={plugin.version}
                      onlyNewer
                    />
                  </div>
                </Reveal>

                <Reveal open={confirmUninstall === plugin.id}>
                  <div className="mt-3 flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2">
                    <span className="text-[12px] text-textPrimary">
                      {uninstallCopy(plugin, t)}
                    </span>
                    <div className="flex flex-shrink-0 gap-2">
                      <Chip label={t('common-cancel')} onClick={() => setConfirmUninstall(null)} />
                      <button
                        type="button"
                        onClick={() => uninstall(plugin.id)}
                        className="rounded-lg border border-white/10 bg-white/10 px-3 py-1.5 text-[12px] font-medium text-textPrimary transition-colors hover:bg-white/15"
                      >
                        {t('plugins-settings-uninstall')}
                      </button>
                    </div>
                  </div>
                </Reveal>

                <Reveal open={isExpanded}>
                  <p className="mt-3 text-[12px] leading-relaxed text-textSecondary">
                    {plugin.description}
                  </p>
                  <div className="mt-3 rounded-lg bg-white/[0.02] py-1.5">
                    <div className="px-3 pb-1 pt-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-textMuted">
                      {t('plugins-settings-what-it-can-do')}
                    </div>
                    {capabilityLines(plugin.granted, t).map((line) => (
                      <div key={line.text} className="flex items-baseline gap-2 px-3 py-1">
                        <span
                          className={`h-1 w-1 flex-shrink-0 translate-y-[-2px] rounded-full ${
                            line.warning ? 'bg-warning' : 'bg-textMuted'
                          }`}
                        />
                        <span
                          className="text-[12px] leading-relaxed text-textSecondary"
                        >
                          {line.text}
                        </span>
                      </div>
                    ))}

                    {plugin.granted.credentials.length > 0 && (
                      <>
                        <Hairline />
                        {plugin.granted.credentials.map((kind) => {
                          const state = plugin.credential_consent[kind] ?? 'always';
                          return (
                            <div
                              key={kind}
                              className="flex items-center justify-between gap-3 px-3 py-1.5"
                            >
                              <span className="flex items-center gap-2 text-[12px] text-textSecondary">
                                <Key size={12} className="flex-shrink-0 text-warning" />
                                <span>
                                  {state === 'revoked'
                                    ? t('plugins-settings-login-revoked')
                                    : t('plugins-settings-login-allowed')}
                                </span>
                              </span>
                              <span className="flex items-center gap-1.5">
                                {/* The Drops sign-in this login is (SN-307): signing out and
                                    approving again is the way back when it stops working.
                                    The plugin drops its old token on the new sign-in. */}
                                {kind === 'twitch.android' && state !== 'revoked' && (
                                  <Chip
                                    label={t('plugins-settings-sign-in-again')}
                                    onClick={async () => {
                                      try {
                                        await invoke('drops_logout');
                                        await invoke('connect_twitch_approval');
                                        await refresh();
                                      } catch (err) {
                                        fail(err);
                                      }
                                    }}
                                  />
                                )}
                                <Chip
                                  label={state === 'revoked' ? t('plugins-settings-allow') : t('plugins-settings-revoke')}
                                  onClick={async () => {
                                    try {
                                      await invoke(
                                        state === 'revoked'
                                          ? 'plugins_reset_credential_consent'
                                          : 'plugins_revoke_credential',
                                        { pluginId: plugin.id, kind }
                                      );
                                      await refresh();
                                    } catch (err) {
                                      fail(err);
                                    }
                                  }}
                                />
                              </span>
                            </div>
                          );
                        })}
                      </>
                    )}

                    <Hairline />
                    <div className="flex items-center justify-between gap-3 px-3 py-1.5">
                      <span className="flex items-center gap-2 text-[12px] text-textSecondary">
                        <Scroll size={12} className="flex-shrink-0" />
                        <span className="truncate">
                          {plugin.source === 'local-dev'
                            ? t('plugins-settings-from-local')
                            : t('plugins-settings-from-source', { source: plugin.source })}
                        </span>
                      </span>
                    </div>
                  </div>
                </Reveal>

                <Reveal open={isPanelOpen}>
                  <div className="mt-3">
                    {UiSettingsPanel ? (
                      <UiSettingsPanel />
                    ) : (
                      <PluginPanelRenderer pluginId={plugin.id} />
                    )}
                  </div>
                </Reveal>
              </div>
            );
          })}
        </SettingsSection>
        ))}

      {/* Sources */}
      {tab === 'sources' && (
        <div className="flex flex-col gap-9">
      <SettingsSection
        label="Sources"
        description="Where StreamNook looks for plugins to install. Add only community sources you trust, because StreamNook does not review or host what they list."
        bare
      >
        {sources.map((source) => (
          <div key={source.url} className="glass-panel rounded-lg p-4">
            <div className="flex items-center gap-3.5">
              <div
                className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg"
                style={{ background: 'rgba(150, 170, 200, 0.14)', boxShadow: TILE_BEVEL }}
              >
                <Globe size={18} className="text-textPrimary" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="truncate text-[14px] font-semibold text-textPrimary">
                    {source.name}
                  </span>
                  {source.official && (
                    <span className="rounded bg-success/15 px-1.5 py-0.5 text-[11px] font-medium text-textPrimary">
                      {t('plugins-settings-official')}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 truncate font-mono text-[11px] text-textMuted">
                  {t('plugins-settings-source-key', { url: source.url, key: source.fingerprint })}
                </p>
              </div>
              <div className="flex flex-shrink-0 items-center gap-1.5">
                {!source.official && (
                  <IconAction
                    hint={t('plugins-settings-remove-source')}
                    danger
                    onClick={async () => {
                      try {
                        await invoke('plugins_remove_source', { url: source.url });
                        await refresh();
                      } catch (err) {
                        fail(err);
                      }
                    }}
                  >
                    <Trash size={14} />
                  </IconAction>
                )}
              </div>
            </div>
          </div>
        ))}

        {!showAddSource && sources.length === 0 && (
          <div className="glass-panel rounded-lg px-4 py-5 text-center">
            <p className="text-[12px] leading-relaxed text-textSecondary">
              {t('plugins-settings-no-sources')}
            </p>
          </div>
        )}

        {showAddSource || sources.length > 0 ? (
          <div className="glass-panel rounded-lg p-4">
            <div className="flex items-center gap-2">
              <Plus size={14} className="flex-shrink-0 text-textMuted" />
              <input
                type="text"
                value={newSourceUrl}
                onChange={(e) => setNewSourceUrl(e.target.value)}
                placeholder="https://example.org/index.json"
                aria-label={t('plugins-settings-source-url-aria')}
                className="glass-input flex-1 rounded-md px-3 py-1.5 text-[13px] text-textPrimary"
              />
              <Chip
                label={t('plugins-settings-add-source')}
                disabled={busy || !newSourceUrl.trim().startsWith('https://')}
                onClick={() => setConfirmSourceUrl(newSourceUrl.trim())}
              />
            </div>
            <Reveal open={confirmSourceUrl !== null}>
              <div className="mt-3 rounded-lg border border-white/10 bg-white/[0.04] px-3.5 py-3">
                <p className="text-[12px] leading-relaxed text-textSecondary">
                  {t('plugins-settings-add-source-confirm')}
                </p>
                <p className="mt-1.5 truncate font-mono text-[11px] text-textMuted">
                  {confirmSourceUrl}
                </p>
                <div className="mt-2.5 flex justify-end gap-2">
                  <Chip label={t('common-cancel')} onClick={() => setConfirmSourceUrl(null)} />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={addSource}
                    className="rounded-lg border border-accent/25 bg-accent/15 px-3 py-1.5 text-[12px] font-medium text-textPrimary transition-colors hover:bg-accent/25"
                  >
                    {t('plugins-settings-add-source')}
                  </button>
                </div>
              </div>
            </Reveal>
          </div>
        ) : (
          <div className="flex justify-center pt-1">
            <Chip label={t('plugins-settings-add-community-source')}onClick={() => setShowAddSource(true)} />
          </div>
        )}
      </SettingsSection>

      {/* Develop */}
      <SettingsSection
        label="Develop"
        description="Load a plugin you are building straight from its folder (the one containing plugin.toml). It shows as Dev, skips signature checks, and still asks for the same permissions as any other plugin."
        bare
      >
        {showDevelop || localDir ? (
          <div className="glass-panel rounded-lg p-4">
            <div className="flex items-center gap-2">
              <FolderOpen size={14} className="flex-shrink-0 text-textMuted" />
              <input
                type="text"
                value={localDir}
                onChange={(e) => setLocalDir(e.target.value)}
                placeholder="C:\path\to\my-plugin"
                aria-label={t('plugins-settings-folder-aria')}
                className="glass-input flex-1 rounded-md px-3 py-1.5 font-mono text-[13px] text-textPrimary"
              />
              <Chip
                label={t('plugins-settings-register')}
                emphasis
                disabled={busy || !localDir.trim()}
                onClick={installLocal}
              />
            </div>
          </div>
        ) : (
          <div className="flex justify-center pt-1">
            <Chip label={t('plugins-settings-register-folder')}onClick={() => setShowDevelop(true)} />
          </div>
        )}
      </SettingsSection>
        </div>
      )}

      <PluginDetailOverlay
        entry={detail?.entry ?? null}
        sourceName={detail?.source.name ?? ''}
        installed={plugins.find((p) => p.id === detail?.entry.id)}
        busy={busy}
        onClose={() => setDetail(null)}
        onInstall={(entry) => {
          const source = detail?.source;
          if (source) void installFromSource(source, entry);
        }}
      />

      <PluginConsentModal
        subject={consent?.subject ?? null}
        onCancel={() => setConsent(null)}
        onConfirm={async () => {
          const proceed = consent?.proceed;
          setConsent(null);
          if (proceed) await proceed();
        }}
      />
    </div>
  );
};

export default PluginsSettings;
