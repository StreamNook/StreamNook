import { create } from 'zustand';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import type { ChatProfile, ChatProfilesSettings } from '../types';
import { useAppStore } from './AppStore';
import {
  DEFAULT_CHAT_PROFILES,
  findChatProfile,
  getProfilesList,
} from '../utils/chatProfiles';
import { patchSettings } from '../utils/settingsBroadcast';

export interface ChatProfileRuntimeState {
  effective_id: string | null;
  source: 'manual' | 'auto';
  broadcast_active: boolean;
}

interface ChatProfileStoreState {
  hydrated: boolean;
  effectiveId: string | null;
  source: 'manual' | 'auto';
  broadcastActive: boolean;
  applyRuntimeState: (state: ChatProfileRuntimeState) => void;
  setOptimisticActive: (profileId: string | null) => void;
  resetForTest: () => void;
}

export const useChatProfileStore = create<ChatProfileStoreState>((set) => ({
  hydrated: false,
  effectiveId: null,
  source: 'manual',
  broadcastActive: false,
  applyRuntimeState: (next) =>
    set({
      hydrated: true,
      effectiveId: next.effective_id ?? null,
      source: next.source === 'auto' ? 'auto' : 'manual',
      broadcastActive: Boolean(next.broadcast_active),
    }),
  setOptimisticActive: (profileId) =>
    set((prev) => ({
      hydrated: true,
      effectiveId: profileId,
      source: 'manual',
      broadcastActive: prev.broadcastActive,
    })),
  resetForTest: () =>
    set({
      hydrated: false,
      effectiveId: null,
      source: 'manual',
      broadcastActive: false,
    }),
}));

let started = false;

export function ensureChatProfileStoreStarted(): void {
  if (started) return;
  started = true;
  void Promise.resolve()
    .then(() => invoke<ChatProfileRuntimeState>('get_chat_profile_state'))
    .then((state) => {
      if (state && typeof state === 'object' && 'source' in state) {
        useChatProfileStore.getState().applyRuntimeState(state);
      }
    })
    .catch(() => {});
  void Promise.resolve()
    .then(() =>
      listen<ChatProfileRuntimeState>('chat-profile-changed', (event) => {
        if (event?.payload) {
          useChatProfileStore.getState().applyRuntimeState(event.payload);
        }
      }),
    )
    .catch(() => {});
}

export function resolveGlobalProfileId(
  settingsChatProfiles?: ChatProfilesSettings | null,
  runtime?: Pick<ChatProfileStoreState, 'hydrated' | 'effectiveId'>,
): string | null {
  const st = runtime ?? useChatProfileStore.getState();
  const candidate = st.hydrated ? st.effectiveId : (settingsChatProfiles?.active_id ?? null);
  if (!candidate) return null;
  const profiles = getProfilesList(settingsChatProfiles);
  return findChatProfile(profiles, candidate)?.id ?? null;
}

export function isProfileHighlightSoundsMuted(): boolean {
  const chatProfiles = useAppStore.getState().settings.chat_profiles;
  const effectiveId = resolveGlobalProfileId(chatProfiles);
  if (!effectiveId) return false;
  const profile = findChatProfile(getProfilesList(chatProfiles), effectiveId);
  return profile?.overrides?.mute_highlight_sounds === true;
}

export async function switchActiveChatProfile(profileId: string | null): Promise<void> {
  const normalized = profileId?.trim() || null;
  const prevRuntimeState = useChatProfileStore.getState();
  const prevRuntime = {
    hydrated: prevRuntimeState.hydrated,
    effectiveId: prevRuntimeState.effectiveId,
    source: prevRuntimeState.source,
    broadcastActive: prevRuntimeState.broadcastActive,
  };
  const appState = useAppStore.getState();
  const prevGroup = appState.settings.chat_profiles;
  const nextGroup: ChatProfilesSettings = {
    active_id: normalized,
    auto_streaming_profile_id: prevGroup?.auto_streaming_profile_id ?? null,
    profiles: getProfilesList(prevGroup),
  };

  useChatProfileStore.getState().setOptimisticActive(normalized);
  useAppStore.setState((s) => ({
    settings: {
      ...s.settings,
      chat_profiles: nextGroup,
    },
  }));

  try {
    const updated = await invoke<ChatProfileRuntimeState>('set_active_chat_profile', {
      profileId: normalized,
    });
    if (updated && typeof updated === 'object' && 'source' in updated) {
      useChatProfileStore.getState().applyRuntimeState(updated);
    }
  } catch (err) {
    if (String(err).includes('Unknown chat profile')) {
      useChatProfileStore.setState(prevRuntime);
      useAppStore.setState((s) => ({
        settings: {
          ...s.settings,
          chat_profiles: prevGroup,
        },
      }));
      return;
    }
    try {
      await patchSettings({ chat_profiles: nextGroup });
    } catch {
      return;
    }
  }
}

export async function resetBuiltinChatProfile(profileId: string): Promise<ChatProfile | null> {
  let restored: ChatProfile | null = null;
  try {
    restored = await invoke<ChatProfile>('reset_builtin_chat_profile', { profileId });
  } catch {
    restored = null;
  }
  if (restored && typeof restored === 'object' && restored.id) {
    const current = useAppStore.getState().settings.chat_profiles;
    const profiles = getProfilesList(current).map((p) => (p.id === restored.id ? restored : p));
    useAppStore.setState((s) => ({
      settings: {
        ...s.settings,
        chat_profiles: {
          active_id: current?.active_id ?? null,
          auto_streaming_profile_id: current?.auto_streaming_profile_id ?? null,
          profiles,
        },
      },
    }));
    return restored;
  }

  const builtin = DEFAULT_CHAT_PROFILES.find((p) => p.id === profileId);
  if (!builtin) return null;
  const clone: ChatProfile = { ...builtin, overrides: { ...builtin.overrides } };
  const appState = useAppStore.getState();
  const current = appState.settings.chat_profiles;
  const profiles = getProfilesList(current).map((p) => (p.id === clone.id ? clone : p));
  await appState.updateSettings({
    ...appState.settings,
    chat_profiles: {
      active_id: current?.active_id ?? null,
      auto_streaming_profile_id: current?.auto_streaming_profile_id ?? null,
      profiles,
    },
  });
  return clone;
}
