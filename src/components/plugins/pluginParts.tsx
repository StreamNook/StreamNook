// The small host-drawn pieces every plugin surface shares: the status line,
// the one on/off switch and the door to a plugin's home.

import { useEffect, useState } from 'react';
import { ArrowRight } from 'phosphor-react';
import { Toggle } from '../ui/Toggle';
import { Tooltip } from '../ui/Tooltip';
import { useAppStore } from '../../stores/AppStore';
import type { PluginInfo, PluginOffReason } from '../../types/plugins';
import { turnOffPlugin, turnOnPlugin } from './turnOnPlugin';
import { Logger } from '../../utils/logger';
import { t as translate, useT, type TranslateFn } from '../../i18n';
import { formatNow, useFormat, type AppFormatter } from '../../i18n/format';

function sameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/** "at 11:42", "yesterday at 11:42", or "on Dec 3 at 11:42", in the app language. */
export function whenText(
  atMs: number,
  nowMs: number,
  t: TranslateFn = translate,
  fmt: AppFormatter = formatNow(),
): string {
  const at = new Date(atMs);
  const now = new Date(nowMs);
  const time = fmt.time(at, { hour: 'numeric', minute: '2-digit' });
  if (sameDay(at, now)) return t('plugin-when-today', { time });
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(at, yesterday)) return t('plugin-when-yesterday', { time });
  return t('plugin-when-date', { date: fmt.date(at, { month: 'short', day: 'numeric' }), time });
}

/** What the plugin asks permission for; Rust names the Twitch login in English. */
export function permissionWhat(what: string, t: TranslateFn): string {
  return what === 'Twitch login' ? t('plugin-what-twitch-login') : what;
}

function offDetail(
  reason: PluginOffReason | null,
  uiError: string | null,
  now: number,
  t: TranslateFn,
  fmt: AppFormatter,
): string | null {
  switch (reason?.kind) {
    case 'you':
      return t('plugin-detail-you-turned-off');
    case 'crashed':
      return t('plugin-detail-crashed', { count: reason.crashes, when: whenText(reason.at, now, t, fmt) });
    case 'needs_app':
      return t('plugin-needs-app', { version: reason.version });
    case 'permission':
      return t('plugin-detail-needs-ok', { what: permissionWhat(reason.what, t) });
    default:
      return uiError ? t('plugin-couldnt-start') : null;
  }
}

/** The one status line every surface shows (plan section 4). Pure. */
export function statusLine(
  plugin: PluginInfo,
  now: number = Date.now(),
  t: TranslateFn = translate,
  fmt: AppFormatter = formatNow(),
): string {
  const { status } = plugin;
  if (status.state === 'off') {
    const detail = offDetail(status.reason, status.ui_error, now, t, fmt);
    return detail ? t('plugin-status-off-detail', { detail }) : t('common-off');
  }
  if (status.state === 'retrying') {
    const seconds =
      status.retry_at_ms != null
        ? Math.max(0, Math.ceil((status.retry_at_ms - now) / 1000))
        : (status.retry_in_secs ?? 0);
    return t('plugin-status-restarting', { seconds });
  }
  if (status.state === 'starting') return t('plugin-starting');
  if (status.ui_error) return t('plugin-panel-couldnt-start');
  return status.summary ? t('plugin-status-on-summary', { summary: status.summary }) : t('common-on');
}

export type StatusTone = 'good' | 'wait' | 'bad' | 'quiet';

export function statusTone(plugin: PluginInfo): StatusTone {
  const { status } = plugin;
  if (status.ui_error) return 'bad';
  if (status.state === 'on') return 'good';
  if (status.state === 'starting' || status.state === 'retrying') return 'wait';
  const kind = status.reason?.kind;
  if (kind === 'crashed' || kind === 'permission' || kind === 'needs_app') return 'bad';
  return 'quiet';
}

const TONE_DOT: Record<StatusTone, string> = {
  good: 'bg-success',
  wait: 'bg-warning',
  bad: 'bg-warning',
  quiet: 'bg-textMuted',
};

export const ToneDot = ({ tone }: { tone: StatusTone }) => (
  <span aria-hidden className={`inline-block h-1.5 w-1.5 flex-shrink-0 rounded-full ${TONE_DOT[tone]}`} />
);

function useNow(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [active]);
  return now;
}

/** The inline uninstall question, from what Rust says is on disk. */
export function uninstallCopy(plugin: PluginInfo, t: TranslateFn = translate): string {
  if (!plugin.data_has_content) {
    return t('plugin-uninstall-keeps-settings', { name: plugin.name });
  }
  if (plugin.home?.slot === 'drops.settings') {
    return t('plugin-uninstall-removes-data-keeps-drops', { name: plugin.name });
  }
  return t('plugin-uninstall-removes-data', { name: plugin.name });
}

export const PluginStatusLine = ({ plugin }: { plugin: PluginInfo }) => {
  const t = useT();
  const fmt = useFormat();
  const now = useNow(plugin.status.state === 'retrying');
  return (
    <span className="flex min-w-0 items-center gap-1.5 text-[12px] text-textSecondary">
      <ToneDot tone={statusTone(plugin)} />
      <span className="truncate">{statusLine(plugin, now, t, fmt)}</span>
    </span>
  );
};

/** The Turn on button's words for a plugin's reason. */
export function turnOnLabel(plugin: PluginInfo, t: TranslateFn = translate): string {
  return plugin.status.reason?.kind === 'permission' ? t('plugin-allow-login-turn-on') : t('common-turn-on');
}

export function needsAppVersion(plugin: PluginInfo): string | null {
  const reason = plugin.status.reason;
  return plugin.status.state === 'off' && reason?.kind === 'needs_app' ? reason.version : null;
}

export const PluginSwitch = ({ plugin }: { plugin: PluginInfo }) => {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const needsApp = needsAppVersion(plugin);
  const checked = needsApp ? false : plugin.status.state !== 'off';
  const onChange = async () => {
    if (busy || needsApp) return;
    setBusy(true);
    try {
      if (checked) await turnOffPlugin(plugin);
      else await turnOnPlugin(plugin);
    } catch (err) {
      Logger.error('[Plugins] power change failed:', err);
      useAppStore.getState().addToast(String(err), 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Tooltip content={t('plugin-needs-app', { version: needsApp ?? '' })} disabled={!needsApp}>
      <span className="inline-flex">
        <Toggle enabled={checked} onChange={onChange} ariaLabel={plugin.name} disabled={busy || !!needsApp} />
      </span>
    </Tooltip>
  );
};

export const OpenHomeButton = ({ plugin }: { plugin: PluginInfo }) => {
  const t = useT();
  if (!plugin.home) return null;
  return (
    <button
      type="button"
      onClick={() => useAppStore.getState().openPluginHome(plugin.id)}
      className="flex flex-shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12px] font-medium text-textSecondary transition-colors hover:bg-white/[0.06] hover:text-textPrimary"
    >
      {t('plugin-open-in', { place: plugin.home.place })}
      <ArrowRight size={14} />
    </button>
  );
};
