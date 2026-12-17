import { useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowCircleUp,
  ArrowSquareOut,
  CalendarBlank,
  CheckCircle,
  ClockClockwise,
  DownloadSimple,
  Package,
  ShieldCheck,
  X,
} from 'phosphor-react';
import { CatalogEntry, IndexEntry, PluginInfo, compareVersions } from '../../types/plugins';
import { installProgressLabel, usePluginUpdates } from '../../stores/pluginUpdatesStore';
import { OpenHomeButton, PluginStatusLine, PluginSwitch } from './pluginParts';
import TierBadge from './TierBadge';
import OfficialBadge from './OfficialBadge';
import MarkdownLite from './MarkdownLite';
import PluginChanges from './PluginChanges';
import { Tooltip } from '../ui/Tooltip';
import { Logger } from '../../utils/logger';
import PluginIcon from './PluginIcon';
import { useT } from '../../i18n';
import { useFormat, type AppFormatter } from '../../i18n/format';

const openExternal = async (url: string) => {
  try {
    const { open } = await import('@tauri-apps/plugin-shell');
    await open(url);
  } catch (err) {
    Logger.error('Failed to open external URL:', err);
    window.open(url, '_blank');
  }
};

const formatDate = (value: string | null | undefined, fmt: AppFormatter) => {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return fmt.date(date, { year: 'numeric', month: 'short', day: 'numeric' });
};

const Stat = ({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) => (
  <span className="inline-flex items-center gap-1.5 text-[11.5px] text-textSecondary">
    <span className="text-textMuted">{icon}</span>
    <span className="text-textMuted">{label}</span>
    <span className="font-medium text-textPrimary">{value}</span>
  </span>
);

interface Props {
  entry: (IndexEntry & Partial<Pick<CatalogEntry, 'needs_app'>>) | null;
  sourceName: string;
  installed: PluginInfo | undefined;
  busy: boolean;
  onInstall: (entry: IndexEntry) => void;
  onClose: () => void;
}

/**
 * Marketplace detail page for an index entry: banner, identity row with the
 * primary action, README body, and a stats footer. README markdown comes
 * from the entry's readme_url and renders as plain markdown.
 */
const PluginDetailOverlay = ({ entry, sourceName, installed, busy, onInstall, onClose }: Props) => {
  const t = useT();
  const fmt = useFormat();
  // Keyed by entry id so a stale fetch never renders under another entry and
  // no synchronous state reset is needed when the entry changes.
  const [readmeResult, setReadmeResult] = useState<{ forId: string; text: string | null } | null>(
    null
  );

  useEffect(() => {
    if (!entry?.readme_url) return;
    let cancelled = false;
    const forId = entry.id;
    invoke<string>('plugins_fetch_readme', { url: entry.readme_url })
      .then((text) => {
        if (!cancelled) setReadmeResult({ forId, text });
      })
      .catch((err) => {
        Logger.error('[Plugins] readme fetch failed:', err);
        if (!cancelled) setReadmeResult({ forId, text: null });
      });
    return () => {
      cancelled = true;
    };
  }, [entry]);

  const [tabState, setTabState] = useState<{ forId: string; tab: 'about' | 'changes' } | null>(null);
  const tab = tabState && tabState.forId === entry?.id ? tabState.tab : 'about';
  const setTab = (next: 'about' | 'changes') => {
    if (entry) setTabState({ forId: entry.id, tab: next });
  };

  const readme = readmeResult?.forId === entry?.id ? readmeResult?.text ?? null : null;
  const readmeLoading =
    Boolean(entry?.readme_url) && (readmeResult === null || readmeResult.forId !== entry?.id);

  const isInstalled = Boolean(entry && installed);
  const hasUpdate = Boolean(
    entry && installed && compareVersions(entry.version, installed.version) > 0
  );
  const installing = usePluginUpdates((s) => (entry ? s.updating.includes(entry.id) : false));
  const progress = usePluginUpdates((s) => (entry ? s.progress[entry.id] : undefined));
  const needsApp = entry?.needs_app ?? null;
  const actionLabel = needsApp
    ? t('plugin-needs-app', { version: needsApp })
    : installing
      ? `${installProgressLabel(progress, t)}${progress?.percent == null && progress?.phase === 'downloading' ? '...' : ''}`
      : hasUpdate
        ? t('plugin-detail-update')
        : t('plugin-detail-install');

  const created = formatDate(entry?.created_at ?? entry?.released_at, fmt);
  const updated = formatDate(entry?.updated_at, fmt);

  return (
    <AnimatePresence>
      {entry && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 z-[var(--sn-z-plugin-detail)] flex items-center justify-center bg-black/60 backdrop-blur-sm"
        >
          <div className="absolute inset-0" onClick={onClose} />
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 14 }}
            transition={{ type: 'spring', stiffness: 380, damping: 32 }}
            className="glass-panel relative z-10 flex max-h-[86vh] w-[620px] max-w-[92vw] flex-col overflow-hidden"
          >
            {/* Close */}
            <div className="flex flex-shrink-0 items-center justify-end px-3 pt-2.5">
              <Tooltip content={t('common-close')} delay={200}>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-md p-1.5 text-textSecondary transition-colors hover:bg-white/10 hover:text-textPrimary"
                >
                  <X size={16} />
                </button>
              </Tooltip>
            </div>

            {/* Identity row */}
            <div className="flex flex-shrink-0 items-center gap-3.5 px-5 py-4">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="truncate text-[16px] font-semibold text-textPrimary">
                    {entry.name}
                  </span>
                  {entry.official && <OfficialBadge />}
                  <TierBadge tier={entry.tier} />
                </div>
                <div className="mt-1 flex items-center gap-1.5 text-[12px] text-textSecondary">
                  <PluginIcon
                    iconUrl={entry.icon_url}
                    official={!!entry.official}
                    author={entry.author.name}
                    authorVerified={entry.author.verified}
                    tier={entry.tier}
                    sizeClass="h-5 w-5 rounded"
                    glyphSize={12}
                  />
                  <span className="truncate">{t('plugin-by-author', { author: entry.author.name })}</span>
                  {isInstalled && installed && <PluginStatusLine plugin={installed} />}
                  {entry.author.verified && (
                    <Tooltip content={t('plugin-detail-identity-verified', { source: sourceName })} delay={200}>
                      <ShieldCheck size={13} weight="fill" className="flex-shrink-0 text-accent" />
                    </Tooltip>
                  )}
                </div>
              </div>
              <div className="flex flex-shrink-0 items-center gap-1.5">
                {entry.homepage && (
                  <Tooltip content={t('plugin-detail-open-homepage')} delay={200}>
                    <button
                      type="button"
                      onClick={() => openExternal(entry.homepage!)}
                      className="rounded-md p-2 text-textMuted transition-colors hover:bg-white/[0.06] hover:text-textPrimary"
                    >
                      <ArrowSquareOut size={15} />
                    </button>
                  </Tooltip>
                )}
                {isInstalled && installed && !hasUpdate ? (
                  <div className="flex items-center gap-2">
                    <OpenHomeButton plugin={installed} />
                    <PluginSwitch plugin={installed} />
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={busy || installing || Boolean(needsApp)}
                    onClick={() => onInstall(entry)}
                    className="glass-button flex items-center gap-1.5 px-4 py-2 text-[13px] font-medium text-accent disabled:cursor-default disabled:text-textMuted"
                  >
                    {hasUpdate ? <ArrowCircleUp size={14} /> : <DownloadSimple size={14} />}
                    {actionLabel}
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-shrink-0 items-center gap-1 px-5 pb-2" role="tablist">
              {(['about', 'changes'] as const).map((id) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={tab === id}
                  onClick={() => setTab(id)}
                  className={`rounded-md px-3 py-1 text-[12px] font-medium transition-colors ${
                    tab === id
                      ? 'bg-white/[0.08] text-textPrimary'
                      : 'text-textSecondary hover:text-textPrimary'
                  }`}
                >
                  {id === 'about' ? t('plugin-detail-tab-about') : t('plugin-detail-tab-changes')}
                </button>
              ))}
            </div>

            {/* Body */}
            <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto px-5 pb-4">
              <div className="rounded-lg bg-white/[0.02] px-4 py-3.5">
                {tab === 'changes' ? (
                  <PluginChanges
                    key={`${entry.id}@${installed?.version ?? ''}`}
                    pluginId={entry.id}
                    installedVersion={installed?.version ?? null}
                  />
                ) : readme ? (
                  <MarkdownLite content={readme} />
                ) : readmeLoading ? (
                  <p className="text-[12.5px] text-textMuted">{t('plugin-detail-loading-description')}</p>
                ) : (
                  <p className="text-[12.5px] leading-relaxed text-textSecondary">
                    {entry.description}
                  </p>
                )}
              </div>
            </div>

            {/* Stats footer */}
            <div className="flex flex-shrink-0 flex-wrap items-center justify-center gap-x-5 gap-y-1.5 border-t border-white/[0.06] px-5 py-3">
              {typeof entry.downloads === 'number' && (
                <Stat
                  icon={<DownloadSimple size={12} />}
                  label={t('plugin-detail-stat-downloads')}
                  value={fmt.number(entry.downloads)}
                />
              )}
              {created && <Stat icon={<CalendarBlank size={12} />} label={t('plugin-detail-stat-created')} value={created} />}
              {updated && <Stat icon={<ClockClockwise size={12} />} label={t('plugin-detail-stat-updated')} value={updated} />}
              <Stat icon={<Package size={12} />} label={t('plugin-detail-stat-version')} value={entry.version} />
              {installed && (
                <Stat
                  icon={<CheckCircle size={12} />}
                  label={t('plugin-installed')}
                  value={installed.version}
                />
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default PluginDetailOverlay;
