// What an installed plugin shows at its home while it is off, and the host
// header that carries its one switch. An installed plugin never leaves a blank.

import { useMemo, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import type { ComponentType } from 'react';
import { useInstalledPlugins } from '../../stores/installedPluginsStore';
import { usePluginUiRegistry, selectSlot } from '../../plugins-ui/registry';
import type { PluginInfo } from '../../types/plugins';
import PluginIcon from './PluginIcon';
import { Logger } from '../../utils/logger';
import {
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

/** The words of the off notice for one plugin (plan section 3 table). Pure. */
export function offNoticeCopy(plugin: PluginInfo, now: number = Date.now()): OffNoticeCopy {
  const title = `${plugin.name} is off`;
  const reason = plugin.status.reason;
  const button = turnOnLabel(plugin);
  switch (reason?.kind) {
    case 'you':
      return { title, body: 'You turned it off.', button };
    case 'crashed': {
      const when = whenText(reason.at, now);
      const body = reason.retried
        ? `It stopped after crashing again ${when}.`
        : `It stopped after crashing ${reason.crashes} ${reason.crashes === 1 ? 'time' : 'times'} ${when}. StreamNook tries it once more when it starts.`;
      return { title, body, button };
    }
    case 'needs_app':
      return { title, body: `It needs StreamNook ${reason.version} or newer.`, button: null };
    case 'permission':
      return { title, body: `It needs your OK to use your ${reason.what}.`, button };
    default:
      return { title, body: plugin.status.ui_error ? "It couldn't start." : '', button };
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
}: {
  plugin: PluginInfo;
  label: string;
  phase: 'idle' | 'busy' | 'failed';
  onPress: () => void;
}) => (
  <span className="flex flex-shrink-0 items-center gap-2">
    {phase === 'failed' && (
      <span className="text-[12px] text-textSecondary">{`Couldn't turn on ${plugin.name}.`}</span>
    )}
    <button
      type="button"
      disabled={phase === 'busy'}
      onClick={onPress}
      className="rounded-lg border border-accent/25 bg-accent/15 px-3 py-1.5 text-[12px] font-medium text-textPrimary transition-colors hover:bg-accent/25 disabled:cursor-default disabled:opacity-60"
    >
      {phase === 'busy' ? 'Turning on...' : label}
    </button>
  </span>
);

interface PluginOffNoticeProps {
  pluginId: string;
  variant: 'card' | 'strip';
  /** What the slot owner hides while the plugin is off, named in the strip. */
  extra?: string;
}

export const PluginOffNotice = ({ pluginId, variant, extra = 'Collect' }: PluginOffNoticeProps) => {
  const plugin = useInstalledPlugins((s) => s.plugins.find((p) => p.id === pluginId));
  if (!plugin || plugin.status.state !== 'off') return null;
  if (variant === 'strip' && !stripApplies(plugin)) return null;
  return variant === 'strip' ? (
    <StripBody plugin={plugin} extra={extra} />
  ) : (
    <CardBody plugin={plugin} />
  );
};

const CardBody = ({ plugin }: { plugin: PluginInfo }) => {
  const { phase, run } = useTurnOn(plugin);
  const copy = offNoticeCopy(plugin);
  return (
    <div className="glass-panel flex items-center gap-3 rounded-lg p-4">
      <ToneDot tone={statusTone(plugin)} />
      <div className="min-w-0 flex-1">
        <div className="text-[14px] font-semibold text-textPrimary">{copy.title}</div>
        {copy.body && <p className="mt-0.5 text-[12px] leading-relaxed text-textSecondary">{copy.body}</p>}
      </div>
      {copy.button && <NoticeButton plugin={plugin} label={copy.button} phase={phase} onPress={run} />}
    </div>
  );
};

const StripBody = ({ plugin, extra }: { plugin: PluginInfo; extra: string }) => {
  const { phase, run } = useTurnOn(plugin);
  return (
    <div className="flex items-center gap-2 rounded-lg bg-white/[0.04] px-3 py-1.5 text-[12px] text-textSecondary">
      <ToneDot tone={statusTone(plugin)} />
      <span className="min-w-0 flex-1 truncate">{`${plugin.name} is off, so ${extra} is hidden.`}</span>
      <NoticeButton plugin={plugin} label={turnOnLabel(plugin)} phase={phase} onPress={run} />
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
          {`Turn ${plugin.name} off`}
        </button>
      </div>
    </div>
  );
};

/** Icon, name and the one switch. The live status line stays on the Installed card. */
export const PluginHomeHeader = ({ plugin }: { plugin: PluginInfo }) => (
  <div className="flex items-center gap-3">
    <PluginIcon
      official={plugin.source !== 'local-dev'}
      author={plugin.author}
      tier={plugin.tier}
      sizeClass="h-7 w-7 rounded-lg"
      glyphSize={14}
    />
    <span className="min-w-0 flex-1 truncate text-[14px] font-semibold text-textPrimary">{plugin.name}</span>
    <PluginSwitch plugin={plugin} />
  </div>
);

/** One plugin at its home: header, then the live panel, the off card, or a starting note. */
export const PluginHomeSection = ({
  plugin,
  live,
}: {
  plugin: PluginInfo;
  live: SlotContributionLike[];
}) => {
  const mine = live.filter((c) => c.pluginId === plugin.id);
  const off = plugin.status.state === 'off';
  return (
    <section className="space-y-3" data-plugin-home={plugin.id}>
      <PluginHomeHeader plugin={plugin} />
      <PromptBlock plugin={plugin} />
      {off ? (
        <PluginOffNotice pluginId={plugin.id} variant="card" />
      ) : mine.length > 0 ? (
        mine.map((c) => <c.Component key={`${c.pluginId}:${c.id}`} />)
      ) : (
        <div className="glass-panel rounded-lg p-4">
          {plugin.status.state === 'on' ? (
            <span className="flex items-center gap-1.5 text-[12px] text-textSecondary">
              <ToneDot tone={plugin.status.ui_error ? 'bad' : 'wait'} />
              {plugin.status.ui_error ? "Couldn't start its panel" : 'Starting'}
            </span>
          ) : (
            <PluginStatusLine plugin={plugin} />
          )}
        </div>
      )}
    </section>
  );
};
