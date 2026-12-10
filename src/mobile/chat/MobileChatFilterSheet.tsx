import React, { useMemo } from 'react';
import {
  ArrowCounterClockwise,
  Check,
  Funnel,
  Robot,
  Shield,
  Star,
  Terminal,
  TextAa,
} from 'phosphor-react';
import { MobileSheet } from '../ui/MobileSheet';
import { GroupCard, GroupFooter, GroupLabel, GroupRow } from '../ui/GroupedList';
import { useAppStore } from '../../stores/AppStore';
import {
  useActiveLocalViews,
  useLocalChatViewStore,
  useSavedChatFilterId,
  type RustLocalView,
} from '../../stores/localChatViewStore';

interface Props {
  open: boolean;
  onClose: () => void;
  sliceKey: string | null;
  channelLabel?: string | null;
}

const PRIMARY_PRESETS: readonly { view: RustLocalView; label: string; detail: string }[] = [
  { view: 'mod', label: 'Mods only', detail: 'Broadcaster and moderators' },
  { view: 'sub', label: 'Subs only', detail: 'Subscribers, founders, and staff' },
  { view: 'nobots', label: 'Hide bots', detail: 'Known chat bots and bot-badged accounts' },
  { view: 'nocmds', label: 'Hide commands', detail: 'Messages starting with command prefixes' },
];

const PRESET_ICON: Record<RustLocalView, React.ReactNode> = {
  mod: <Shield size={20} className="text-textSecondary" />,
  sub: <Star size={20} className="text-textSecondary" />,
  nobots: <Robot size={20} className="text-textSecondary" />,
  nocmds: <Terminal size={20} className="text-textSecondary" />,
  ascii: <TextAa size={20} className="text-textSecondary" />,
};

export const MobileChatFilterSheet: React.FC<Props> = ({
  open,
  onClose,
  sliceKey,
  channelLabel,
}) => {
  const activeViews = useActiveLocalViews(sliceKey);
  const savedFilterId = useSavedChatFilterId(sliceKey);
  const toggleView = useLocalChatViewStore((s) => s.toggleView);
  const clearViews = useLocalChatViewStore((s) => s.clearViews);
  const setSavedFilter = useLocalChatViewStore((s) => s.setSavedFilter);

  const savedFiltersRaw = useAppStore((s) => s.settings.chat_query?.filters);
  const globalHideBots = useAppStore((s) => s.settings.chat_filters?.hide_bots === true);
  const globalHideCommands = useAppStore((s) => s.settings.chat_filters?.hide_commands === true);

  const savedFilters = useMemo(
    () => (savedFiltersRaw ?? []).filter((f) => f.enabled && f.expr.trim().length > 0),
    [savedFiltersRaw],
  );

  const activePresets = useMemo(
    () => activeViews.filter((v): v is RustLocalView => v !== 'r9k'),
    [activeViews],
  );

  const asciiActive = activePresets.includes('ascii');
  const hasAnyActive = activePresets.length > 0 || Boolean(savedFilterId);

  const handleReset = () => {
    if (!sliceKey) return;
    clearViews(sliceKey);
    setSavedFilter(sliceKey, null);
  };

  return (
    <MobileSheet
      open={open}
      onClose={onClose}
      title={channelLabel ? `Filters · ${channelLabel}` : 'Chat filters'}
      maxHeightFraction={0.72}
    >
      <div className="px-4 pb-1">
        <GroupLabel>Quick filters</GroupLabel>
      </div>
      <GroupCard>
        {PRIMARY_PRESETS.map((preset) => {
          const forcedGlobal =
            (preset.view === 'nobots' && globalHideBots) ||
            (preset.view === 'nocmds' && globalHideCommands);
          const checked = forcedGlobal || activePresets.includes(preset.view);
          return (
            <GroupRow
              key={preset.view}
              disabled={forcedGlobal || !sliceKey}
              onClick={() => sliceKey && toggleView(sliceKey, preset.view)}
              icon={PRESET_ICON[preset.view]}
              detail={preset.detail}
              value={forcedGlobal ? 'On globally' : undefined}
              trailing={
                checked ? (
                  <Check size={18} weight="bold" className="text-accent" aria-hidden />
                ) : undefined
              }
            >
              {preset.label}
            </GroupRow>
          );
        })}

        {asciiActive && (
          <GroupRow
            disabled={!sliceKey}
            onClick={() => sliceKey && toggleView(sliceKey, 'ascii')}
            icon={PRESET_ICON.ascii}
            detail="Turned on via /localascii"
            trailing={<Check size={18} weight="bold" className="text-accent" aria-hidden />}
          >
            ASCII only
          </GroupRow>
        )}
      </GroupCard>

      {savedFilters.length > 0 && (
        <>
          <div className="px-4 pb-1 pt-3">
            <GroupLabel>Saved filters</GroupLabel>
          </div>
          <GroupCard>
            <GroupRow
              disabled={!sliceKey}
              onClick={() => sliceKey && setSavedFilter(sliceKey, null)}
              icon={<Funnel size={20} className="text-textSecondary" />}
              trailing={
                !savedFilterId ? (
                  <Check size={18} weight="bold" className="text-accent" aria-hidden />
                ) : undefined
              }
            >
              All messages
            </GroupRow>
            {savedFilters.map((f) => {
              const selected = savedFilterId === f.id;
              return (
                <GroupRow
                  key={f.id}
                  disabled={!sliceKey}
                  onClick={() => sliceKey && setSavedFilter(sliceKey, f.id)}
                  icon={<Funnel size={20} className={selected ? 'text-accent' : 'text-textSecondary'} />}
                  trailing={
                    selected ? (
                      <Check size={18} weight="bold" className="text-accent" aria-hidden />
                    ) : undefined
                  }
                >
                  {f.name || f.expr}
                </GroupRow>
              );
            })}
          </GroupCard>
        </>
      )}

      {hasAnyActive && (
        <div className="pt-3">
          <GroupCard>
            <GroupRow
              onClick={handleReset}
              icon={<ArrowCounterClockwise size={20} className="text-textSecondary" />}
            >
              Reset filters
            </GroupRow>
          </GroupCard>
        </div>
      )}

      <GroupFooter className="px-4 pt-2">
        Filters apply only to your view in this room for this session. No messages are deleted.
      </GroupFooter>
    </MobileSheet>
  );
};
