import React, { useEffect, useMemo } from 'react';
import type { ChatProfile } from '../../types';
import { useAppStore } from '../../stores/AppStore';
import {
  ensureChatProfileStoreStarted,
  resolveGlobalProfileId,
  useChatProfileStore,
} from '../../stores/chatProfileStore';
import {
  findChatProfile,
  getProfilesList,
  resolveEffectiveChatSettings,
  type EffectiveChatSettings,
} from '../../utils/chatProfiles';
import {
  ChatProfileControlContext,
  EffectiveChatSettingsContext,
  ManageProfilesContext,
  type ChatProfileControlValue,
} from './chatProfileContextStore';

export interface ManageProfilesProviderProps {
  onManageProfiles: () => void;
  children: React.ReactNode;
}

export const ManageProfilesProvider: React.FC<ManageProfilesProviderProps> = ({
  onManageProfiles,
  children,
}) => (
  <ManageProfilesContext.Provider value={onManageProfiles}>
    {children}
  </ManageProfilesContext.Provider>
);

export interface ChatProfileProviderProps {
  paneOverride?: string | null | undefined;
  onPaneOverrideChange?: (next: string | null | undefined) => void;
  children: React.ReactNode;
}

function useResolvedProfilePair(paneOverride: string | null | undefined) {
  const chatProfiles = useAppStore((s) => s.settings.chat_profiles);
  const runtimeHydrated = useChatProfileStore((s) => s.hydrated);
  const runtimeEffectiveId = useChatProfileStore((s) => s.effectiveId);
  const runtimeSource = useChatProfileStore((s) => s.source);
  const runtimeBroadcastActive = useChatProfileStore((s) => s.broadcastActive);

  return useMemo(() => {
    const profiles = getProfilesList(chatProfiles);
    const globalId = resolveGlobalProfileId(chatProfiles, {
      hydrated: runtimeHydrated,
      effectiveId: runtimeEffectiveId,
    });
    const globalProfile = findChatProfile(profiles, globalId);

    let activeProfile: ChatProfile | null;
    let isAuto = false;
    if (paneOverride === undefined) {
      activeProfile = globalProfile;
      isAuto = Boolean(activeProfile && runtimeHydrated && runtimeSource === 'auto');
    } else if (paneOverride === null) {
      activeProfile = null;
      isAuto = false;
    } else {
      activeProfile = findChatProfile(profiles, paneOverride);
      isAuto = false;
    }

    return {
      activeProfile,
      globalProfile,
      isAuto,
      broadcastActive: runtimeBroadcastActive,
    };
  }, [
    chatProfiles,
    runtimeHydrated,
    runtimeEffectiveId,
    runtimeSource,
    runtimeBroadcastActive,
    paneOverride,
  ]);
}

function useNarrowEffectiveChatSettings(activeProfile: ChatProfile | null): EffectiveChatSettings {
  const chatDesign = useAppStore((s) => s.settings.chat_design);
  const messageRepeat = useAppStore((s) => s.settings.message_repeat);
  const chatEvents = useAppStore((s) => s.settings.chat_events);
  const chatHighlightsAppearance = useAppStore((s) => s.settings.chat_highlights?.appearance);
  const showModMessages = useAppStore((s) => s.settings.moderation?.show_mod_messages);
  const savedFilters = useAppStore((s) => s.settings.chat_query?.filters);

  return useMemo(
    () =>
      resolveEffectiveChatSettings(
        {
          chat_design: chatDesign,
          message_repeat: messageRepeat,
          chat_events: chatEvents,
          chat_highlights_appearance: chatHighlightsAppearance,
          show_mod_messages: showModMessages,
          saved_filters: savedFilters,
        },
        activeProfile,
      ),
    [
      chatDesign,
      messageRepeat,
      chatEvents,
      chatHighlightsAppearance,
      showModMessages,
      savedFilters,
      activeProfile,
    ],
  );
}

export const ChatProfileProvider: React.FC<ChatProfileProviderProps> = ({
  paneOverride,
  onPaneOverrideChange,
  children,
}) => {
  useEffect(() => {
    ensureChatProfileStoreStarted();
  }, []);

  const { activeProfile, globalProfile, isAuto, broadcastActive } =
    useResolvedProfilePair(paneOverride);
  const effective = useNarrowEffectiveChatSettings(activeProfile);

  const control = useMemo<ChatProfileControlValue>(
    () => ({
      profile: activeProfile,
      isAuto,
      globalProfile,
      paneOverride,
      onPaneOverrideChange,
      broadcastActive,
    }),
    [activeProfile, isAuto, globalProfile, paneOverride, onPaneOverrideChange, broadcastActive],
  );

  return (
    <EffectiveChatSettingsContext.Provider value={effective}>
      <ChatProfileControlContext.Provider value={control}>
        {children}
      </ChatProfileControlContext.Provider>
    </EffectiveChatSettingsContext.Provider>
  );
};
