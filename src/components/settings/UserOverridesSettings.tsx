import { useMemo } from 'react';
import { Trash2 } from 'lucide-react';
import { useT } from '../../i18n';
import { useAppStore } from '../../stores/AppStore';
import { clearUserOverride } from '../../utils/userChatOverrides';
import { SettingsSection } from './_primitives';
import type { UserChatOverride } from '../../types';
import { IS_MOBILE } from '../../utils/platform';

const UserOverridesSettings = () => {
  const t = useT();
  const overrides = useAppStore((s) => s.settings.chat_customization?.user_overrides);

  const entries = useMemo<UserChatOverride[]>(() => {
    if (!overrides) return [];
    return Object.values(overrides).sort((a, b) => {
      const an = a.username ?? a.user_id;
      const bn = b.username ?? b.user_id;
      return an.localeCompare(bn);
    });
  }, [overrides]);

  return (
    <SettingsSection
      label="Nicknames"
      description="Nicknames you've set for individual chatters. Only visible to you. Set or clear a nickname from the user's profile card in chat."
      bare
    >
      {entries.length === 0 ? (
        <div className="bg-glass/30 rounded-lg px-4 py-6 text-center">
          <p className="text-sm text-textSecondary">
            {IS_MOBILE ? t('user-overrides-settings-empty-tap') : t('user-overrides-settings-empty-click')}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {entries.map((override) => (
            <div
              key={override.user_id}
              className="bg-glass/30 rounded-lg p-3 flex items-center gap-3"
            >
              <div className="flex-1 min-w-0">
                <div className="text-sm text-textPrimary truncate">
                  <span className="font-medium">{override.nickname || t('user-overrides-settings-no-nickname')}</span>
                  <span className="text-textSecondary"> · </span>
                  <span className="text-textSecondary text-xs">@{override.username ?? override.user_id}</span>
                </div>
                {override.color && (
                  <div className="flex items-center gap-1.5 mt-1 text-xs text-textSecondary">
                    <span
                      className="inline-block w-3 h-3 rounded-sm border border-borderSubtle"
                      style={{ backgroundColor: override.color }}
                    />
                    <span className="font-mono">{override.color}</span>
                  </div>
                )}
              </div>
              <button
                onClick={() => clearUserOverride(override.user_id)}
                className="p-1.5 text-textSecondary hover:text-red-400 transition-colors flex-shrink-0"
                aria-label={t('user-overrides-settings-clear', { name: override.username ?? override.user_id })}
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      )}
    </SettingsSection>
  );
};

export default UserOverridesSettings;
