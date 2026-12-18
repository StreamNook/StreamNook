import React, { useMemo } from 'react';
import { CaretRight, Check, GearSix, SlidersHorizontal } from 'phosphor-react';
import { MobileSheet } from '../ui/MobileSheet';
import { GroupCard, GroupFooter, GroupLabel, GroupRow } from '../ui/GroupedList';
import { useT } from '../../i18n';
import { useAppStore } from '../../stores/AppStore';
import {
  resolveGlobalProfileId,
  switchActiveChatProfile,
  useChatProfileStore,
} from '../../stores/chatProfileStore';
import { chatProfileDisplayName, getProfilesList, summarizeChatProfile } from '../../utils/chatProfiles';
import { ChatProfileIconGlyph } from '../../components/chat/ChatProfileIconGlyph';

export interface MobileChatProfileSheetProps {
  open: boolean;
  onClose: () => void;
  onExited?: () => void;
  onManageProfiles?: () => void;
}

export const MobileChatProfileSheet: React.FC<MobileChatProfileSheetProps> = ({
  open,
  onClose,
  onExited,
  onManageProfiles,
}) => {
  const t = useT();
  const chatProfiles = useAppStore((s) => s.settings.chat_profiles);
  const runtimeHydrated = useChatProfileStore((s) => s.hydrated);
  const runtimeEffectiveId = useChatProfileStore((s) => s.effectiveId);

  const profiles = useMemo(() => getProfilesList(chatProfiles), [chatProfiles]);
  const activeId = resolveGlobalProfileId(chatProfiles, {
    hydrated: runtimeHydrated,
    effectiveId: runtimeEffectiveId,
  });

  const handleSelect = (id: string | null) => {
    void switchActiveChatProfile(id);
    onClose();
  };

  return (
    <MobileSheet
      open={open}
      onClose={onClose}
      onExited={onExited}
      title={t('m-mobile-chat-profile-sheet-title')}
      maxHeightFraction={0.72}
    >
      <div className="px-4 pb-1">
        <GroupLabel>{t('m-mobile-chat-profile-sheet-active-preset')}</GroupLabel>
      </div>
      <GroupCard>
        <GroupRow
          onClick={() => handleSelect(null)}
          icon={<SlidersHorizontal size={20} className={activeId === null ? 'text-accent' : 'text-textSecondary'} />}
          detail={t('m-mobile-chat-profile-sheet-default-detail')}
          trailing={
            activeId === null ? (
              <Check size={18} weight="bold" className="text-accent" aria-hidden />
            ) : undefined
          }
        >
          {t('common-default')}
        </GroupRow>
        {profiles.map((profile) => {
          const selected = activeId === profile.id;
          return (
            <GroupRow
              key={profile.id}
              onClick={() => handleSelect(profile.id)}
              icon={
                <ChatProfileIconGlyph
                  icon={profile.icon}
                  size={20}
                  weight={selected ? 'fill' : 'regular'}
                  className={selected ? 'text-accent' : 'text-textSecondary'}
                  style={profile.color ? { color: profile.color } : undefined}
                />
              }
              detail={summarizeChatProfile(profile, t, { hideDesktopOnly: true })}
              trailing={
                selected ? (
                  <Check size={18} weight="bold" className="text-accent" aria-hidden />
                ) : undefined
              }
            >
              {chatProfileDisplayName(profile, t)}
            </GroupRow>
          );
        })}
      </GroupCard>

      {onManageProfiles && (
        <div className="pt-3">
          <GroupCard>
            <GroupRow
              onClick={onManageProfiles}
              icon={<GearSix size={20} className="text-textSecondary" />}
              trailing={<CaretRight size={16} className="text-textMuted" />}
            >
              {t('m-mobile-chat-profile-sheet-manage')}
            </GroupRow>
          </GroupCard>
        </div>
      )}

      <GroupFooter className="px-4 pt-2">
        {t('m-mobile-chat-profile-sheet-footer')}
      </GroupFooter>
    </MobileSheet>
  );
};
