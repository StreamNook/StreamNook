import { useMemo } from 'react';
import { X } from 'phosphor-react';
import { useAppStore } from '../../stores/AppStore';
import { switchActiveChatProfile } from '../../stores/chatProfileStore';
import {
  LOCAL_VIEW_LABEL_KEY,
  useActiveLocalViews,
  useLocalChatViewStore,
  type RustLocalView,
} from '../../stores/localChatViewStore';
import { useChatProfileControl } from './chatProfileContextStore';
import { ChatProfileIconGlyph } from './ChatProfileIconGlyph';
import { useT } from '../../i18n';

export interface ChatFilterStripProps {
  channelKey: string | null;
  surfaceId?: string | null;
  filterId: string | null;
  onFilterIdChange?: (id: string | null) => void;
  headerTucked?: boolean;
}

export default function ChatFilterStrip({
  channelKey,
  surfaceId,
  filterId,
  onFilterIdChange,
  headerTucked = false,
}: ChatFilterStripProps) {
  const t = useT();
  const activeViews = useActiveLocalViews(channelKey, surfaceId);
  const toggleView = useLocalChatViewStore((s) => s.toggleView);
  const clearViews = useLocalChatViewStore((s) => s.clearViews);
  const savedFilters = useAppStore((s) => s.settings.chat_query?.filters);
  const { profile, isAuto, onPaneOverrideChange } = useChatProfileControl();

  const activePresets = useMemo(
    () => activeViews.filter((v): v is RustLocalView => v !== 'r9k'),
    [activeViews],
  );

  const savedLabel = useMemo(() => {
    if (!filterId) return null;
    const match = (savedFilters ?? []).find((f) => f.id === filterId && f.enabled);
    return match ? match.name || match.expr : null;
  }, [filterId, savedFilters]);

  const hasAdHocFilters = activePresets.length > 0 || Boolean(savedLabel);
  const showProfileChip = headerTucked && profile !== null;

  if (!hasAdHocFilters && !showProfileChip) {
    return null;
  }

  const handleClearAll = () => {
    if (channelKey) clearViews(channelKey, surfaceId);
    onFilterIdChange?.(null);
  };

  const handleResetProfile = () => {
    if (onPaneOverrideChange) {
      onPaneOverrideChange(null);
    } else {
      void switchActiveChatProfile(null);
    }
  };

  return (
    <div
      data-chat-filter-strip=""
      className="flex flex-wrap items-center gap-1.5 border-b border-borderSubtle bg-glass/60 px-2.5 py-1.5 backdrop-blur-md"
    >
      {showProfileChip && profile && (
        <button
          type="button"
          data-chat-profile-strip-chip=""
          onClick={handleResetProfile}
          aria-label={t('chat-filter-strip-reset-profile', { name: profile.name })}
          className="inline-flex max-w-[160px] items-center gap-1 rounded-full border border-accent/35 bg-accent/[0.12] px-2 py-0.5 text-[11px] font-medium text-accent transition-colors hover:bg-accent/20"
        >
          <ChatProfileIconGlyph
            icon={profile.icon}
            size={10}
            weight="fill"
            style={profile.color ? { color: profile.color } : undefined}
          />
          <span className="truncate">{profile.name}</span>
          {isAuto && (
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent animate-pulse sn-decor" aria-hidden />
          )}
          <X size={10} weight="bold" className="shrink-0" aria-hidden />
        </button>
      )}
      {activePresets.map((view) => (
        <button
          key={view}
          type="button"
          onClick={() => channelKey && toggleView(channelKey, view, surfaceId)}
          aria-label={t('chat-filter-strip-remove-filter', { name: t(LOCAL_VIEW_LABEL_KEY[view]) })}
          className="inline-flex items-center gap-1 rounded-full border border-accent/35 bg-accent/[0.12] px-2 py-0.5 text-[11px] font-medium text-accent transition-colors hover:bg-accent/20"
        >
          <span>{t(LOCAL_VIEW_LABEL_KEY[view])}</span>
          <X size={10} weight="bold" aria-hidden />
        </button>
      ))}
      {savedLabel && onFilterIdChange && (
        <button
          type="button"
          onClick={() => onFilterIdChange(null)}
          aria-label={t('chat-filter-strip-remove-filter', { name: savedLabel })}
          className="inline-flex max-w-[160px] items-center gap-1 rounded-full border border-accent/35 bg-accent/[0.12] px-2 py-0.5 text-[11px] font-medium text-accent transition-colors hover:bg-accent/20"
        >
          <span className="truncate">{savedLabel}</span>
          <X size={10} weight="bold" className="shrink-0" aria-hidden />
        </button>
      )}
      {hasAdHocFilters && (
        <button
          type="button"
          onClick={handleClearAll}
          className="ml-auto shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-textSecondary transition-colors hover:bg-textPrimary/[0.06] hover:text-textPrimary"
        >
          {t('common-clear')}
        </button>
      )}
    </div>
  );
}
