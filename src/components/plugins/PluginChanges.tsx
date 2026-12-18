import { useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { ChangelogReply, PluginRelease, compareVersions } from '../../types/plugins';
import { Logger } from '../../utils/logger';
import MarkdownLite from './MarkdownLite';
import { useT } from '../../i18n';
import { useFormat, type AppFormatter } from '../../i18n/format';

interface Props {
  pluginId: string;
  /** The version running now. Releases newer than it are grouped as new. */
  installedVersion?: string | null;
  /** Show only the releases newer than `installedVersion` (the Installed row). */
  onlyNewer?: boolean;
}

interface Loaded {
  key: string;
  reply: ChangelogReply | null;
  newer: string[];
}

const formatDay = (value: string | null, fmt: AppFormatter) => {
  if (!value) return null;
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(y, (m ?? 1) - 1, d ?? 1);
  if (Number.isNaN(date.getTime())) return null;
  return fmt.date(date, { year: 'numeric', month: 'short', day: 'numeric' });
};

const Note = ({ children }: { children: React.ReactNode }) => (
  <p className="text-[12.5px] leading-relaxed text-textSecondary">{children}</p>
);

const RetryButton = ({ onClick }: { onClick: () => void }) => {
  const t = useT();
  return (
    <button
      type="button"
      onClick={onClick}
      className="mt-2 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-[12px] font-medium text-textSecondary transition-colors hover:bg-white/10 hover:text-textPrimary"
    >
      {t('common-retry')}
    </button>
  );
};

const Release = ({
  release,
  showHeading,
  installed,
}: {
  release: PluginRelease;
  showHeading: boolean;
  installed: boolean;
}) => {
  const t = useT();
  const fmt = useFormat();
  const day = formatDay(release.date, fmt);
  return (
    <section className="py-2.5 first:pt-0 last:pb-0">
      {showHeading && (
        <h4 className="mb-1.5 flex items-baseline gap-2 text-[13px] font-semibold text-textPrimary">
          <span>v{release.version}</span>
          {day && <span className="text-[11.5px] font-normal text-textSecondary">{day}</span>}
          {installed && (
            <span className="rounded border border-white/10 bg-white/[0.06] px-1.5 py-px text-[10px] font-semibold uppercase tracking-wide text-textSecondary">
              {t('plugin-installed')}
            </span>
          )}
        </h4>
      )}
      <div className="text-[12.5px] text-textSecondary">
        <MarkdownLite content={release.body} />
      </div>
    </section>
  );
};

const GroupLabel = ({ children }: { children: React.ReactNode }) => (
  <div className="pb-1 pt-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-textMuted">
    {children}
  </div>
);

/**
 * A plugin's release notes, read by plugin id through Rust (which parses the
 * changelog and picks the releases). Shown in place on the Installed row, on
 * the detail page's Changes tab and in the app-level sheet.
 */
const PluginChanges = ({ pluginId, installedVersion = null, onlyNewer = false }: Props) => {
  const t = useT();
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const key = `${pluginId}|${installedVersion ?? ''}|${onlyNewer}|${attempt}`;

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      try {
        const since = installedVersion ?? null;
        const reply = await invoke<ChangelogReply>('plugins_fetch_changelog', {
          pluginId,
          since: onlyNewer ? since : null,
        });
        let newer = reply.releases.map((r) => r.version);
        if (!onlyNewer && since) {
          const fresh = await invoke<ChangelogReply>('plugins_fetch_changelog', {
            pluginId,
            since,
          });
          newer = fresh.releases.map((r) => r.version);
        }
        if (!cancelled) setLoaded({ key, reply, newer: onlyNewer || since ? newer : [] });
      } catch (err) {
        Logger.error('[Plugins] changelog fetch failed:', err);
        if (!cancelled) setLoaded({ key, reply: null, newer: [] });
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [key, pluginId, installedVersion, onlyNewer]);

  const retry = () => setAttempt((n) => n + 1);

  if (loaded?.key !== key) return <Note>{t('plugin-changes-loading')}</Note>;
  const { reply, newer } = loaded;
  if (!reply) {
    return (
      <div>
        <Note>{t('plugin-changes-load-failed')}</Note>
        <RetryButton onClick={retry} />
      </div>
    );
  }
  if (!reply.listed) {
    return <Note>{t('plugin-changes-unlisted')}</Note>;
  }
  if (!reply.has_changelog) {
    return <Note>{t('plugin-changes-no-notes')}</Note>;
  }

  const offered = reply.index_version;
  const notesMissing =
    !!offered && !!installedVersion && compareVersions(offered, installedVersion) > 0 && newer.length === 0;
  const notesMissingBlock = notesMissing ? (
    <div className="mb-2">
      <Note>{t('plugin-changes-notes-pending', { version: offered })}</Note>
      <RetryButton onClick={retry} />
    </div>
  ) : null;

  if (reply.releases.length === 0) {
    if (notesMissingBlock) return notesMissingBlock;
    return <Note>{onlyNewer ? t('plugin-changes-latest') : t('plugin-changes-no-releases')}</Note>;
  }

  const showHeading = !onlyNewer || reply.releases.length > 1;
  const isNew = (r: PluginRelease) => newer.includes(r.version);
  const fresh = !onlyNewer && newer.length > 0 ? reply.releases.filter(isNew) : [];
  const rest = fresh.length > 0 ? reply.releases.filter((r) => !isNew(r)) : reply.releases;

  return (
    <div className="divide-y divide-white/[0.06]">
      {notesMissingBlock}
      {fresh.length > 0 && <GroupLabel>{t('plugin-changes-new-since')}</GroupLabel>}
      {fresh.map((r) => (
        <Release key={r.version} release={r} showHeading installed={false} />
      ))}
      {fresh.length > 0 && rest.length > 0 && <GroupLabel>{t('plugin-changes-earlier')}</GroupLabel>}
      {rest.map((r) => (
        <Release
          key={r.version}
          release={r}
          showHeading={showHeading}
          installed={r.version === installedVersion}
        />
      ))}
    </div>
  );
};

export default PluginChanges;
