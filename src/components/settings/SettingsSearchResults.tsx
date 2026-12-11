import { useMemo } from 'react';
import { ChevronRight, SearchX } from 'lucide-react';
import { searchSettings, type SettingsIndexEntry } from './searchIndex';
import { settingsBreadcrumbParts, settingsSearchGroup } from './settingsTree';
import { useSettingNeedsVersion } from '../../utils/settingNeeds';
import { useT } from '../../i18n';
import { slugifyKey } from './_primitives';
import { pluginSearchRows } from '../../utils/pluginSearch';
import { useInstalledPlugins } from '../../stores/installedPluginsStore';
import { usePluginCatalog } from '../../stores/pluginCatalogStore';

interface SettingsSearchResultsProps {
  query: string;
  onSelect: (entry: SettingsIndexEntry) => void;
  /** Precomputed results. When omitted, the full settings index is searched.
   *  A scoped surface (e.g. MultiChat) passes its own merged result set. */
  results?: SettingsIndexEntry[];
  /** Scoped surfaces (e.g. MultiChat) keep flat Tab › Section breadcrumbs. */
  scoped?: boolean;
}

function buildHighlightPattern(query: string): RegExp | null {
  if (!query.trim()) return null;
  const tokens = query
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (tokens.length === 0) return null;
  return new RegExp(`(${tokens.join('|')})`, 'gi');
}

const Highlight = ({ text, pattern }: { text: string; pattern: RegExp | null }) => {
  if (!pattern) return <>{text}</>;
  const parts = text.split(pattern);
  // Splitting on a single capturing group alternates non-match (even) and match (odd).
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <mark
            key={i}
            className="bg-accent/20 text-textPrimary rounded px-0.5"
          >
            {part}
          </mark>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </>
  );
};

const SettingsSearchResults = ({
  query,
  onSelect,
  results: provided,
  scoped = false,
}: SettingsSearchResultsProps) => {
  const t = useT();
  const needsVersion = useSettingNeedsVersion();
  const highlightPattern = useMemo(() => buildHighlightPattern(query), [query]);
  const installedPlugins = useInstalledPlugins((s) => s.plugins);
  const catalog = usePluginCatalog((s) => s.catalog);
  const results = useMemo(() => {
    // The search drops an entry whose need is unmet, so a need that flips has
    // to run it again.
    void needsVersion;
    if (provided) return provided;
    return [...pluginSearchRows(query, installedPlugins, catalog), ...searchSettings(query)];
  }, [provided, query, needsVersion, installedPlugins, catalog]);

  // Group full-Settings search hits by their tree destination (preserving
  // relevance order: the best-matching destination rises to the top), so broad
  // queries like "badges" separate Chat from Stream Overlay and Notifications
  // cleanly instead of dumping 15 mixed rows in one list.
  const grouped = useMemo(() => {
    if (scoped) return null;
    const order: { key: string; label: string; items: { entry: SettingsIndexEntry; localCrumbs: string[] }[] }[] = [];
    const byKey = new Map<string, (typeof order)[number]>();
    for (const entry of results) {
      const info = settingsSearchGroup(entry);
      let bucket = byKey.get(info.key);
      if (!bucket) {
        bucket = { key: info.key, label: info.label, items: [] };
        byKey.set(info.key, bucket);
        order.push(bucket);
      }
      bucket.items.push({ entry, localCrumbs: info.localCrumbs });
    }
    return order;
  }, [results, scoped]);

  if (results.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <SearchX size={32} className="text-textMuted mb-3" strokeWidth={1.5} />
        <p className="text-sm text-textPrimary">{t('settings-search-empty', { query })}</p>
        <p className="mt-1 text-[12px] text-textMuted">
          {t('settings-search-empty-hint')}
        </p>
      </div>
    );
  }

  const translateCrumb = (part: string) =>
    t.or(`settings-section-${slugifyKey(part)}`, t.or(`settings-page-${slugifyKey(part)}`, part));

  const renderRow = (entry: SettingsIndexEntry, crumbs: string[], key: string) => {
    const secSlug = slugifyKey(entry.section);
    const rowSlug = slugifyKey(entry.title);
    const localizedTitle = t.or(
      `settings-row-${secSlug}-${rowSlug}`,
      t.or(`settings-row-${rowSlug}`, t.or(`settings-sub-${rowSlug}`, entry.title)),
    );
    const localizedDesc = entry.description
      ? t.or(
          `settings-row-${secSlug}-${rowSlug}-desc`,
          t.or(`settings-row-${rowSlug}-desc`, t.or(`settings-sub-${rowSlug}-desc`, entry.description)),
        )
      : '';
    return (
    <button
      key={key}
      type="button"
      onClick={() => onSelect(entry)}
      className="settings-row group flex w-full items-center gap-3 px-4 py-3 text-left"
    >
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex flex-wrap items-center gap-1.5 text-[11px] uppercase tracking-[0.08em] text-textMuted">
          {crumbs.map((part, idx) => (
            <span key={`${part}-${idx}`} className="inline-flex items-center gap-1.5">
              {idx > 0 && <ChevronRight size={11} className="opacity-60" />}
              <span>{translateCrumb(part)}</span>
            </span>
          ))}
        </div>
        <div className="text-[13px] font-medium text-textPrimary">
          <Highlight text={localizedTitle} pattern={highlightPattern} />
        </div>
        {localizedDesc && (
          <p className="mt-0.5 text-[12px] leading-relaxed text-textSecondary line-clamp-2">
            <Highlight text={localizedDesc} pattern={highlightPattern} />
          </p>
        )}
      </div>
      <ChevronRight
        size={14}
        className="flex-shrink-0 text-textMuted opacity-0 transition-opacity group-hover:opacity-100"
      />
    </button>
    );
  };

  if (!grouped) {
    return (
      <div className="settings-card">
        {results.map((entry, i) =>
          renderRow(
            entry,
            settingsBreadcrumbParts(entry, { scoped: true }),
            `${entry.tab}-${entry.section}-${entry.parent ?? ''}-${entry.title}-${i}`,
          ),
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {grouped.map((group) => (
        <div key={group.key} className="space-y-2">
          <div className="flex items-center gap-2 px-1">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.1em] text-textMuted">
              {group.label.split(' › ').map((part) => translateCrumb(part)).join(' › ')}
            </h3>
            {group.items.length > 1 && (
              <span className="rounded-full bg-textPrimary/[0.07] px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-textMuted">
                {group.items.length}
              </span>
            )}
          </div>
          <div className="settings-card">
            {group.items.map(({ entry, localCrumbs }, i) =>
              renderRow(
                entry,
                localCrumbs,
                `${group.key}-${entry.section}-${entry.parent ?? ''}-${entry.title}-${i}`,
              ),
            )}
          </div>
        </div>
      ))}
    </div>
  );
};

export default SettingsSearchResults;
