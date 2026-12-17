// What an installed plugin shows at its home while it is off, and the host
// header that carries its one switch. An installed plugin never leaves a blank.

import { useMemo, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import type { ComponentType } from 'react';
import { useInstalledPlugins } from '../../stores/installedPluginsStore';
import { usePluginUiRegistry, selectSlot } from '../../plugins-ui/registry';
import type { PluginInfo } from '../../types/plugins';
import { ArrowCircleUp, LockKey, Power, WarningCircle } from 'phosphor-react';
import PluginMark from './PluginMark';
import { Logger } from '../../utils/logger';
import { ACCENT_BUTTON, ACCENT_FILL } from '../ui/glazeButtons';
import { t as translate, useT, type TranslateFn } from '../../i18n';
import { formatNow, useFormat, type AppFormatter } from '../../i18n/format';
import {
  permissionWhat,
  PluginStatusLine,
  PluginSwitch,
  statusTone,
  ToneDot,
  turnOnLabel,
  whenText,
} from './pluginParts';
import { turnOffPlugin, turnOnPlugin } from './turnOnPlugin';

export interface OffNoticeCopy {
  title: string;
  body: string;
  button: string | null;
}

/** The words of the off notice for one plugin (plan section 3 table). Pure. A header that already names the plugin passes `named: false`. */
export function offNoticeCopy(
  plugin: PluginInfo,
  now: number = Date.now(),
  named = true,
  t: TranslateFn = translate,
  fmt: AppFormatter = formatNow(),
): OffNoticeCopy {
  const title = named ? t('plugin-off-title', { name: plugin.name }) : t('plugin-off-title-unnamed');
  const reason = plugin.status.reason;
  const button = turnOnLabel(plugin, t);
  switch (reason?.kind) {
    case 'you':
      return { title, body: t('plugin-off-body-you'), button };
    case 'crashed': {
      const when = whenText(reason.at, now, t, fmt);
      const body = reason.retried
        ? t('plugin-off-body-crashed-again', { when })
        : t('plugin-off-body-crashed', { count: reason.crashes, when });
      return { title, body, button };
    }
    case 'needs_app':
      return { title, body: t('plugin-off-body-needs-app', { version: reason.version }), button: null };
    case 'permission':
      return { title, body: t('plugin-off-body-permission', { what: permissionWhat(reason.what, t) }), button };
    default:
      return { title, body: plugin.status.ui_error ? t('plugin-off-body-couldnt-start') : '', button };
  }
}

/** The slim strip shows only for a crash or a withheld permission. */
export function stripApplies(plugin: PluginInfo): boolean {
  if (plugin.status.state !== 'off') return false;
  const kind = plugin.status.reason?.kind;
  return kind === 'crashed' || kind === 'permission';
}

function useTurnOn(plugin: PluginInfo) {
  const [phase, setPhase] = useState<'idle' | 'busy' | 'failed'>('idle');
  const run = async () => {
    setPhase('busy');
    try {
      await turnOnPlugin(plugin);
      setPhase('idle');
    } catch (err) {
      Logger.error('[Plugins] turn on failed:', err);
      setPhase('failed');
    }
  };
  return { phase, run };
}

const NoticeButton = ({
  plugin,
  label,
  phase,
  onPress,
  primary = false,
}: {
  plugin: PluginInfo;
  label: string;
  phase: 'idle' | 'busy' | 'failed';
  onPress: () => void;
  primary?: boolean;
}) => {
  const t = useT();
  return (
    <span className="flex flex-shrink-0 items-center gap-2">
      {phase === 'failed' && (
        <span className="text-[12px] text-textSecondary">{t('plugin-turn-on-failed', { name: plugin.name })}</span>
      )}
      <button
        type="button"
        disabled={phase === 'busy'}
        onClick={onPress}
        style={primary ? ACCENT_FILL : undefined}
        className={
          primary
            ? `${ACCENT_BUTTON} min-h-9 px-4 py-2 disabled:cursor-default`
            : 'rounded-lg border border-accent/25 bg-accent/15 px-3 py-1.5 text-[12px] font-medium text-textPrimary transition-colors hover:bg-accent/25 disabled:cursor-default disabled:opacity-60'
        }
      >
        {phase === 'busy' ? t('plugin-turning-on') : label}
      </button>
    </span>
  );
};

export type OffNoticePlacement = 'standalone' | 'under-header' | 'centered';

interface PluginOffNoticeProps {
  pluginId: string;
  variant: 'card' | 'strip';
  /** What the slot owner hides while the plugin is off, named in the strip. */
  extra?: string;
  /** Where the card sits: on its own, flat under a header that names the plugin, or as a centered block. */
  placement?: OffNoticePlacement;
}

export const PluginOffNotice = ({
  pluginId,
  variant,
  extra,
  placement = 'standalone',
}: PluginOffNoticeProps) => {
  const t = useT();
  const plugin = useInstalledPlugins((s) => s.plugins.find((p) => p.id === pluginId));
  if (!plugin || plugin.status.state !== 'off') return null;
  if (variant === 'strip' && !stripApplies(plugin)) return null;
  return variant === 'strip' ? (
    <StripBody plugin={plugin} extra={extra ?? t('drops-center-collect')} />
  ) : (
    <CardBody plugin={plugin} placement={placement} />
  );
};

const ReasonGlyph = ({ plugin, size }: { plugin: PluginInfo; size: number }) => {
  const kind = plugin.status.reason?.kind;
  if (kind === 'permission') return <LockKey size={size} weight="fill" className="text-warning" />;
  if (kind === 'needs_app') return <ArrowCircleUp size={size} weight="fill" className="text-warning" />;
  if (kind === 'crashed' || plugin.status.ui_error) {
    return <WarningCircle size={size} weight="fill" className="text-warning" />;
  }
  return <Power size={size} weight="bold" className="text-textMuted" />;
};

const CardBody = ({ plugin, placement }: { plugin: PluginInfo; placement: OffNoticePlacement }) => {
  const t = useT();
  const fmt = useFormat();
  const { phase, run } = useTurnOn(plugin);
  const copy = offNoticeCopy(plugin, Date.now(), placement === 'standalone', t, fmt);
  if (placement === 'centered') {
    return (
      <div className="flex flex-col items-center py-10 text-center">
        <span className="opacity-60">
          <PluginMark pluginId={plugin.id} size={40} />
        </span>
        <div className="mt-3 text-[16px] font-semibold text-textPrimary">{copy.title}</div>
        {copy.body && (
          <p className="mt-1 max-w-[360px] text-[12px] leading-relaxed text-textSecondary">{copy.body}</p>
        )}
        {copy.button && (
          <div className="mt-4">
            <NoticeButton plugin={plugin} label={copy.button} phase={phase} onPress={run} primary />
          </div>
        )}
      </div>
    );
  }
  return (
    <div className={`flex items-start gap-3 ${placement === 'standalone' ? 'glass-panel rounded-lg p-4' : ''}`}>
      <span className="mt-0.5 flex w-7 flex-shrink-0 justify-center">
        <ReasonGlyph plugin={plugin} size={18} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-[14px] font-semibold text-textPrimary">{copy.title}</div>
        {copy.body && <p className="mt-0.5 text-[12px] leading-relaxed text-textSecondary">{copy.body}</p>}
      </div>
      {copy.button && <NoticeButton plugin={plugin} label={copy.button} phase={phase} onPress={run} primary />}
    </div>
  );
};

const StripBody = ({ plugin, extra }: { plugin: PluginInfo; extra: string }) => {
  const t = useT();
  const { phase, run } = useTurnOn(plugin);
  return (
    <div className="flex items-center gap-2 rounded-lg bg-white/[0.04] px-3 py-1.5 text-[12px] text-textSecondary">
      <ToneDot tone={statusTone(plugin)} />
      <span className="min-w-0 flex-1 truncate">{t('plugin-off-strip', { name: plugin.name, extra })}</span>
      <NoticeButton plugin={plugin} label={turnOnLabel(plugin, t)}phase={phase} onPress={run} />
    </div>
  );
};

export interface SlotContributionLike {
  pluginId: string;
  id: string;
  Component: ComponentType;
}

export interface SlotView {
  /** Plugins installed with this slot as their home, on or off. */
  installed: PluginInfo[];
  /** Their live contributions in this window. */
  live: SlotContributionLike[];
  /** Installed and off. */
  off: PluginInfo[];
  /** Installed, not off, with a UI that has not shown up yet. */
  pending: PluginInfo[];
}

/** What a slot owner renders: live contributions, plus an off notice or a starting note for every installed plugin that lives here. */
export function useSlotWithOffNotices(slotId: string): SlotView {
  const plugins = useInstalledPlugins((s) => s.plugins);
  const live = usePluginUiRegistry(selectSlot(slotId));
  return useMemo(() => {
    const installed = plugins.filter((p) => p.home?.slot === slotId);
    const liveIds = new Set(live.map((c) => c.pluginId));
    return {
      installed,
      live,
      off: installed.filter((p) => p.status.state === 'off'),
      pending: installed.filter((p) => p.status.state !== 'off' && p.has_ui && !liveIds.has(p.id)),
    };
  }, [plugins, live, slotId]);
}

const PromptBlock = ({ plugin }: { plugin: PluginInfo }) => {
  const t = useT();
  const prompt = plugin.status.prompt;
  const [busy, setBusy] = useState(false);
  if (!prompt) return null;
  const act = async () => {
    if (!prompt.action) return;
    setBusy(true);
    try {
      await invoke('plugins_invoke_action', { action: prompt.action.action_id, args: prompt.action.args ?? {} });
    } catch (err) {
      Logger.error('[Plugins] prompt action failed:', err);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="rounded-lg bg-white/[0.04] px-3.5 py-3">
      <div className="text-[13px] font-semibold text-textPrimary">{prompt.title}</div>
      <p className="mt-0.5 text-[12px] leading-relaxed text-textSecondary">{prompt.body}</p>
      <div className="mt-2.5 flex gap-2">
        {prompt.action && (
          <button
            type="button"
            disabled={busy}
            onClick={act}
            className="rounded-lg border border-accent/25 bg-accent/15 px-3 py-1.5 text-[12px] font-medium text-textPrimary transition-colors hover:bg-accent/25 disabled:opacity-60"
          >
            {prompt.action.label}
          </button>
        )}
        <button
          type="button"
          onClick={() => void turnOffPlugin(plugin)}
          className="rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-[12px] font-medium text-textSecondary transition-colors hover:bg-white/10 hover:text-textPrimary"
        >
          {t('plugin-turn-off', { name: plugin.name })}
        </button>
      </div>
    </div>
  );
};

/** The plugin's mark, its name and the one switch. The live status line stays on the Installed card. */
export const PluginHomeHeader = ({ plugin }: { plugin: PluginInfo }) => (
  <div className="flex items-center gap-3">
    <span className="flex w-7 flex-shrink-0 justify-center">
      <PluginMark pluginId={plugin.id} size={22} />
    </span>
    <span className="min-w-0 flex-1 truncate text-[14px] font-semibold text-textPrimary">{plugin.name}</span>
    <PluginSwitch plugin={plugin} />
  </div>
);

/** One plugin at its home: header, then the live panel, the off card, or a starting note. */
export const PluginHomeSection = ({
  plugin,
  live,
  centeredOff = false,
}: {
  plugin: PluginInfo;
  live: SlotContributionLike[];
  centeredOff?: boolean;
}) => {
  const t = useT();
  const mine = live.filter((c) => c.pluginId === plugin.id);
  const off = plugin.status.state === 'off';
  return (
    <section className="space-y-3" data-plugin-home={plugin.id}>
      <PluginHomeHeader plugin={plugin} />
      <PromptBlock plugin={plugin} />
      {off ? (
        <PluginOffNotice pluginId={plugin.id} variant="card" placement={centeredOff ? 'centered' : 'under-header'} />
      ) : mine.length > 0 ? (
        mine.map((c) => <c.Component key={`${c.pluginId}:${c.id}`} />)
      ) : (
        <div className="glass-panel rounded-lg p-4">
          {plugin.status.state === 'on' ? (
            <span className="flex items-center gap-1.5 text-[12px] text-textSecondary">
              <ToneDot tone={plugin.status.ui_error ? 'bad' : 'wait'} />
              {plugin.status.ui_error ? t('plugin-panel-couldnt-start') : t('plugin-starting')}
            </span>
          ) : (
            <PluginStatusLine plugin={plugin} />
          )}
        </div>
      )}
    </section>
  );
};
