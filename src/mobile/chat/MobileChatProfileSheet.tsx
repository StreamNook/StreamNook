import React, { useMemo } from 'react';
import { CaretRight, Check, GearSix, SlidersHorizontal } from 'phosphor-react';
import { MobileSheet } from '../ui/MobileSheet';
import { GroupCard, GroupFooter, GroupLabel, GroupRow } from '../ui/GroupedList';
import { useAppStore } from '../../stores/AppStore';
import {
  resolveGlobalProfileId,
  switchActiveChatProfile,
  useChatProfileStore,
} from '../../stores/chatProfileStore';
import { getProfilesList, summarizeChatProfile } from '../../utils/chatProfiles';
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
      title="Chat profile"
      maxHeightFraction={0.72}
    >
      <div className="px-4 pb-1">
        <GroupLabel>Active preset</GroupLabel>
      </div>
      <GroupCard>
        <GroupRow
          onClick={() => handleSelect(null)}
          icon={<SlidersHorizontal size={20} className={activeId === null ? 'text-accent' : 'text-textSecondary'} />}
          detail="Your normal chat settings"
          trailing={
            activeId === null ? (
              <Check size={18} weight="bold" className="text-accent" aria-hidden />
            ) : undefined
          }
        >
          Default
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
              detail={summarizeChatProfile(profile, { hideDesktopOnly: true })}
              trailing={
                selected ? (
                  <Check size={18} weight="bold" className="text-accent" aria-hidden />
                ) : undefined
              }
            >
              {profile.name}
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
              Manage profiles
            </GroupRow>
          </GroupCard>
        </div>
      )}

      <GroupFooter className="px-4 pt-2">
        A profile changes how chat looks while it is on. Your normal chat settings stay as they are.
      </GroupFooter>
    </MobileSheet>
  );
};
