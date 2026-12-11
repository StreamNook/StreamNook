import { useMemo } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { Translate, X } from 'phosphor-react';
import { useAppStore } from '../../stores/AppStore';
import { switchActiveChatProfile } from '../../stores/chatProfileStore';
import { useChatTranslationStore } from '../../stores/chatTranslationStore';
import {
  LOCAL_VIEW_LABEL,
  useActiveLocalViews,
  useLocalChatViewStore,
  type RustLocalView,
} from '../../stores/localChatViewStore';
import { langLabel, normalizeAutoTranslateKey } from '../../utils/chatTranslation';
import { setSettingsFields } from '../../utils/settingsFields';
import { useChatProfileControl } from './chatProfileContextStore';
import { ChatProfileIconGlyph } from './ChatProfileIconGlyph';

export interface ChatFilterStripProps {
  channelKey: string | null;
  autoTranslateKey?: string | null;
  surfaceId?: string | null;
  filterId: string | null;
  onFilterIdChange?: (id: string | null) => void;
  headerTucked?: boolean;
}

export default function ChatFilterStrip({
  channelKey,
  autoTranslateKey,
  surfaceId,
  filterId,
  onFilterIdChange,
  headerTucked = false,
}: ChatFilterStripProps) {
  const activeViews = useActiveLocalViews(channelKey, surfaceId);
  const toggleView = useLocalChatViewStore((s) => s.toggleView);
  const clearViews = useLocalChatViewStore((s) => s.clearViews);
  const savedFilters = useAppStore((s) => s.settings.chat_query?.filters);
  const chatTranslation = useAppStore((s) => s.settings.chat_translation);
  const translationRateLimited = useChatTranslationStore((s) => s.rateLimitedUntilMs > 0);
  const { profile, isAuto, onPaneOverrideChange } = useChatProfileControl();

  const resolvedAutoKey = normalizeAutoTranslateKey(autoTranslateKey ?? channelKey);
  const globalAutoTranslate = chatTranslation?.auto_translate_global === true;
  const channelAutoTranslate =
    resolvedAutoKey !== null &&
    (chatTranslation?.auto_translate_channels ?? []).some(
      (ch) => normalizeAutoTranslateKey(ch) === resolvedAutoKey,
    );
  const autoTranslateActive = globalAutoTranslate || channelAutoTranslate;
  const targetLangCode = chatTranslation?.target_language ?? 'auto';
  const targetChipLang = targetLangCode === 'auto' ? 'Auto' : langLabel(targetLangCode);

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

  if (!hasAdHocFilters && !showProfileChip && !autoTranslateActive && !translationRateLimited) {
    return null;
  }

  const handleClearAll = () => {
    if (channelKey) clearViews(channelKey, surfaceId);
    onFilterIdChange?.(null);
  };

  const handleDisableAutoTranslate = () => {
    const onError = () => {
      useAppStore.getState().addToast('Could not update auto-translate setting', 'error');
    };
    if (globalAutoTranslate) {
      void setSettingsFields({ 'chat_translation.auto_translate_global': false }).catch(onError);
      return;
    }
    if (resolvedAutoKey) {
      void invoke('toggle_channel_auto_translate', {
        channel: resolvedAutoKey,
        enabled: false,
      }).catch(onError);
    }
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
          aria-label={`Reset ${profile.name} profile`}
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
          aria-label={`Remove ${LOCAL_VIEW_LABEL[view]} filter`}
          className="inline-flex items-center gap-1 rounded-full border border-accent/35 bg-accent/[0.12] px-2 py-0.5 text-[11px] font-medium text-accent transition-colors hover:bg-accent/20"
        >
          <span>{LOCAL_VIEW_LABEL[view]}</span>
          <X size={10} weight="bold" aria-hidden />
        </button>
      ))}
      {savedLabel && onFilterIdChange && (
        <button
          type="button"
          onClick={() => onFilterIdChange(null)}
          aria-label={`Remove ${savedLabel} filter`}
          className="inline-flex max-w-[160px] items-center gap-1 rounded-full border border-accent/35 bg-accent/[0.12] px-2 py-0.5 text-[11px] font-medium text-accent transition-colors hover:bg-accent/20"
        >
          <span className="truncate">{savedLabel}</span>
          <X size={10} weight="bold" className="shrink-0" aria-hidden />
        </button>
      )}
      {autoTranslateActive && (
        <button
          type="button"
          data-auto-translate-chip=""
          onClick={handleDisableAutoTranslate}
          aria-label={
            globalAutoTranslate
              ? 'Turn off global auto-translate'
              : 'Turn off auto-translate for this chat'
          }
          className="inline-flex items-center gap-1 rounded-full border border-accent/35 bg-accent/[0.12] px-2 py-0.5 text-[11px] font-medium text-accent transition-colors hover:bg-accent/20"
        >
          <Translate size={11} weight="bold" aria-hidden />
          <span>
            {globalAutoTranslate
              ? `Auto-translate (Global · ${targetChipLang})`
              : `Auto-translate (${targetChipLang})`}
          </span>
          <X size={10} weight="bold" aria-hidden />
        </button>
      )}
      {translationRateLimited && (
        <button
          type="button"
          data-translation-rate-limited-pill=""
          onClick={() => useChatTranslationStore.getState().dismissRateLimit()}
          aria-label="Dismiss auto-translate rate limit notice"
          className="inline-flex items-center gap-1 rounded-full border border-borderSubtle bg-surface/80 px-2 py-0.5 text-[11px] font-medium text-textSecondary transition-colors hover:text-textPrimary"
        >
          <span>Auto-translate paused (rate limited)</span>
          <X size={10} weight="bold" aria-hidden />
        </button>
      )}
      {hasAdHocFilters && (
        <button
          type="button"
          onClick={handleClearAll}
          className="ml-auto shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-textSecondary transition-colors hover:bg-textPrimary/[0.06] hover:text-textPrimary"
        >
          Clear
        </button>
      )}
    </div>
  );
}
