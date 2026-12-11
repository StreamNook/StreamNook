// The small host-drawn pieces every plugin surface shares: the status line,
// the one on/off switch and the door to a plugin's home.

import { useEffect, useState } from 'react';
import { ArrowSquareOut } from 'phosphor-react';
import { Toggle } from '../ui/Toggle';
import { Tooltip } from '../ui/Tooltip';
import { useAppStore } from '../../stores/AppStore';
import type { PluginInfo, PluginOffReason } from '../../types/plugins';
import { turnOffPlugin, turnOnPlugin } from './turnOnPlugin';
import { Logger } from '../../utils/logger';

const pad = (n: number) => String(n).padStart(2, '0');

function clock(at: Date): string {
  return `${pad(at.getHours())}:${pad(at.getMinutes())}`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function sameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/** "at 11:42", "yesterday at 11:42", or "on Dec 3 at 11:42". */
export function whenText(atMs: number, nowMs: number): string {
  const at = new Date(atMs);
  const now = new Date(nowMs);
  if (sameDay(at, now)) return `at ${clock(at)}`;
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(at, yesterday)) return `yesterday at ${clock(at)}`;
  return `on ${MONTHS[at.getMonth()]} ${at.getDate()} at ${clock(at)}`;
}

function offDetail(reason: PluginOffReason | null, uiError: string | null, now: number): string | null {
  switch (reason?.kind) {
    case 'you':
      return 'You turned it off';
    case 'crashed':
      return `Stopped after crashing ${reason.crashes} ${reason.crashes === 1 ? 'time' : 'times'} ${whenText(reason.at, now)}`;
    case 'needs_app':
      return `Needs StreamNook ${reason.version}`;
    case 'permission':
      return `Needs your OK to use your ${reason.what}`;
    default:
      return uiError ? "Couldn't start" : null;
  }
}

/** The one status line every surface shows (plan section 4). Pure. */
export function statusLine(plugin: PluginInfo, now: number = Date.now()): string {
  const { status } = plugin;
  if (status.state === 'off') {
    const detail = offDetail(status.reason, status.ui_error, now);
    return detail ? `Off · ${detail}` : 'Off';
  }
  if (status.state === 'retrying') {
    const seconds =
      status.retry_at_ms != null
        ? Math.max(0, Math.ceil((status.retry_at_ms - now) / 1000))
        : (status.retry_in_secs ?? 0);
    return `Restarting in ${seconds} s`;
  }
  if (status.state === 'starting') return 'Starting';
  if (status.ui_error) return "Couldn't start its panel";
  return status.summary ? `On · ${status.summary}` : 'On';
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
export function uninstallCopy(plugin: PluginInfo): string {
  if (!plugin.data_has_content) {
    return `Uninstall ${plugin.name}? Your settings are kept if you install it again.`;
  }
  const kept = plugin.home?.slot === 'drops.settings' ? ' Your drops settings stay.' : '';
  return `Uninstall ${plugin.name}? Its own saved data is removed.${kept}`;
}

export const PluginStatusLine = ({ plugin }: { plugin: PluginInfo }) => {
  const now = useNow(plugin.status.state === 'retrying');
  return (
    <span className="flex min-w-0 items-center gap-1.5 text-[12px] text-textSecondary">
      <ToneDot tone={statusTone(plugin)} />
      <span className="truncate">{statusLine(plugin, now)}</span>
    </span>
  );
};

/** The Turn on button's words for a plugin's reason. */
export function turnOnLabel(plugin: PluginInfo): string {
  return plugin.status.reason?.kind === 'permission' ? 'Allow Twitch login and turn on' : 'Turn on';
}

export function needsAppVersion(plugin: PluginInfo): string | null {
  const reason = plugin.status.reason;
  return plugin.status.state === 'off' && reason?.kind === 'needs_app' ? reason.version : null;
}

export const PluginSwitch = ({ plugin }: { plugin: PluginInfo }) => {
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
    <Tooltip content={`Needs StreamNook ${needsApp}`} disabled={!needsApp}>
      <span className="inline-flex">
        <Toggle enabled={checked} onChange={onChange} ariaLabel={plugin.name} disabled={busy || !!needsApp} />
      </span>
    </Tooltip>
  );
};

export const OpenHomeButton = ({ plugin }: { plugin: PluginInfo }) => {
  if (!plugin.home) return null;
  return (
    <button
      type="button"
      onClick={() => useAppStore.getState().openPluginHome(plugin.id)}
      className="flex flex-shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12px] font-medium text-textSecondary transition-colors hover:bg-white/[0.06] hover:text-textPrimary"
    >
      <ArrowSquareOut size={14} />
      Open in {plugin.home.place}
    </button>
  );
};
