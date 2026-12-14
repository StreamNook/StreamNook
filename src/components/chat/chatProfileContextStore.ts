import { createContext, useContext, useEffect, useMemo } from 'react';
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

export interface ChatProfileControlValue {
  profile: ChatProfile | null;
  isAuto: boolean;
  globalProfile: ChatProfile | null;
  paneOverride: string | null | undefined;
  onPaneOverrideChange?: (next: string | null | undefined) => void;
  broadcastActive: boolean;
}

export const EffectiveChatSettingsContext = createContext<EffectiveChatSettings | null>(null);
export const ChatProfileControlContext = createContext<ChatProfileControlValue | null>(null);
export const ManageProfilesContext = createContext<(() => void) | null>(null);

export function useManageProfiles(): (() => void) | null {
  return useContext(ManageProfilesContext);
}

export function useEffectiveChatSettings(): EffectiveChatSettings {
  const ctx = useContext(EffectiveChatSettingsContext);
  const chatDesign = useAppStore((s) => (ctx ? undefined : s.settings.chat_design));
  const messageRepeat = useAppStore((s) => (ctx ? undefined : s.settings.message_repeat));
  const chatEvents = useAppStore((s) => (ctx ? undefined : s.settings.chat_events));
  const chatHighlightsAppearance = useAppStore((s) =>
    ctx ? undefined : s.settings.chat_highlights?.appearance,
  );
  const showModMessages = useAppStore((s) =>
    ctx ? undefined : s.settings.moderation?.show_mod_messages,
  );
  const savedFilters = useAppStore((s) => (ctx ? undefined : s.settings.chat_query?.filters));
  const chatProfiles = useAppStore((s) => (ctx ? undefined : s.settings.chat_profiles));
  const runtimeHydrated = useChatProfileStore((s) => (ctx ? false : s.hydrated));
  const runtimeEffectiveId = useChatProfileStore((s) => (ctx ? null : s.effectiveId));

  useEffect(() => {
    if (!ctx) ensureChatProfileStoreStarted();
  }, [ctx]);

  return useMemo(() => {
    if (ctx) return ctx;
    const profiles = getProfilesList(chatProfiles);
    const globalId = resolveGlobalProfileId(chatProfiles, {
      hydrated: runtimeHydrated,
      effectiveId: runtimeEffectiveId,
    });
    const activeProfile = findChatProfile(profiles, globalId);
    return resolveEffectiveChatSettings(
      {
        chat_design: chatDesign,
        message_repeat: messageRepeat,
        chat_events: chatEvents,
        chat_highlights_appearance: chatHighlightsAppearance,
        show_mod_messages: showModMessages,
        saved_filters: savedFilters,
      },
      activeProfile,
    );
  }, [
    ctx,
    chatDesign,
    messageRepeat,
    chatEvents,
    chatHighlightsAppearance,
    showModMessages,
    savedFilters,
    chatProfiles,
    runtimeHydrated,
    runtimeEffectiveId,
  ]);
}

export function useChatProfileControl(): ChatProfileControlValue {
  const ctx = useContext(ChatProfileControlContext);
  const chatProfiles = useAppStore((s) => (ctx ? undefined : s.settings.chat_profiles));
  const runtimeHydrated = useChatProfileStore((s) => (ctx ? false : s.hydrated));
  const runtimeEffectiveId = useChatProfileStore((s) => (ctx ? null : s.effectiveId));
  const runtimeSource = useChatProfileStore((s) => (ctx ? 'manual' : s.source));
  const runtimeBroadcastActive = useChatProfileStore((s) => (ctx ? false : s.broadcastActive));

  useEffect(() => {
    if (!ctx) ensureChatProfileStoreStarted();
  }, [ctx]);

  return useMemo(() => {
    if (ctx) return ctx;
    const profiles = getProfilesList(chatProfiles);
    const globalId = resolveGlobalProfileId(chatProfiles, {
      hydrated: runtimeHydrated,
      effectiveId: runtimeEffectiveId,
    });
    const activeProfile = findChatProfile(profiles, globalId);
    return {
      profile: activeProfile,
      isAuto: Boolean(activeProfile && runtimeHydrated && runtimeSource === 'auto'),
      globalProfile: activeProfile,
      paneOverride: undefined,
      onPaneOverrideChange: undefined,
      broadcastActive: runtimeBroadcastActive,
    };
  }, [
    ctx,
    chatProfiles,
    runtimeHydrated,
    runtimeEffectiveId,
    runtimeSource,
    runtimeBroadcastActive,
  ]);
}
