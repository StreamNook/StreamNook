// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { invoke } from '@tauri-apps/api/core';
import { t } from '../i18n';
import {
  DEFAULT_CHAT_PROFILES,
  passesProfileFilters,
  profileOverrideKey,
  resolveEffectiveChatSettings,
  sanitizePersistedChannelProfile,
  summarizeChatProfile,
} from './chatProfiles';
import { passesLocalViews } from '../stores/localChatViewStore';
import { useAppStore } from '../stores/AppStore';
import { switchActiveChatProfile, useChatProfileStore } from '../stores/chatProfileStore';
import { isModActionRow } from './chatEvents';

vi.mock('@tauri-apps/api/core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tauri-apps/api/core')>()),
  invoke: vi.fn(async () => undefined),
}));
vi.mock('@tauri-apps/api/event', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tauri-apps/api/event')>()),
  listen: vi.fn(async () => () => {}),
}));

describe('chatProfiles resolver', () => {
  it('applies sparse overrides over narrow base slices and preserves untouched fields', () => {
    const baseDesign = {
      show_dividers: true,
      alternating_backgrounds: false,
      message_spacing: 8,
      font_size: 14,
      font_weight: 500,
      mention_color: '#ff4444',
      reply_color: '#ff6b6b',
      mention_animation: true,
      show_timestamps: false,
      show_badges: true,
      deleted_message_style: 'italic' as const,
      show_hype_train: true,
    };

    const streaming = DEFAULT_CHAT_PROFILES.find((p) => p.id === 'streaming')!;
    const eff = resolveEffectiveChatSettings(
      {
        chat_design: baseDesign,
        message_repeat: { mode: 'off', threshold: 3 },
        chat_highlights_appearance: { display_style: 'minimal', opacity: 35 },
        show_mod_messages: false,
      },
      streaming,
    );

    expect(eff.chatDesign?.font_size).toBe(16);
    expect(eff.chatDesign?.show_dividers).toBe(true);
    expect(eff.chatDesign?.font_weight).toBe(500);
    expect(eff.chatDesign?.deleted_message_style).toBe('hidden');
    expect(eff.messageRepeat?.mode).toBe('collapse');
    expect(eff.messageRepeat?.threshold).toBe(3);
    expect(eff.muteHighlightSounds).toBe(true);
    expect(eff.profileFilterIds).toEqual(['!local:bot', '!local:cmd']);
    expect(eff.highlightAppearance?.display_style).toBe('minimal');
    expect(eff.highlightAppearance?.opacity).toBe(35);
  });

  it('carries the chat background through a profile that overrides the design', () => {
    const streaming = DEFAULT_CHAT_PROFILES.find((p) => p.id === 'streaming')!;
    const base = {
      show_dividers: true,
      alternating_backgrounds: false,
      chat_background: 'mesh' as const,
      message_spacing: 8,
      font_size: 14,
      font_weight: 400,
      mention_color: '#ff4444',
      reply_color: '#ff6b6b',
      mention_animation: true,
    };
    expect(resolveEffectiveChatSettings({ chat_design: base }, streaming).chatDesign?.chat_background).toBe('mesh');
    expect(resolveEffectiveChatSettings({ chat_design: base }, null).chatDesign?.chat_background).toBe('mesh');
  });

  it('supports solid highlight display style and clamps numeric overrides', () => {
    const custom = {
      id: 'custom-solid',
      name: 'Solid',
      icon: 'sparkle',
      overrides: {
        font_size: 42.7,
        message_spacing: -5.2,
        highlight_display_style: 'solid' as const,
      },
    };
    const eff = resolveEffectiveChatSettings(
      { chat_highlights_appearance: { display_style: 'standard', opacity: 20 } },
      custom,
    );
    expect(eff.chatDesign?.font_size).toBe(28);
    expect(eff.chatDesign?.message_spacing).toBe(0);
    expect(eff.highlightAppearance?.display_style).toBe('solid');
    expect(eff.highlightAppearance?.opacity).toBe(20);
  });

  it('ignores deleted or disabled saved filter_preset IDs so chat is never blanked', () => {
    const profileWithSaved = {
      id: 'saved-test',
      name: 'Saved Filter Profile',
      icon: 'sliders',
      overrides: { filter_preset: 'flt-1' },
    };

    const disabledEff = resolveEffectiveChatSettings(
      { saved_filters: [{ id: 'flt-1', name: 'VIPs', expr: 'badge:vip', enabled: false }] },
      profileWithSaved,
    );
    expect(disabledEff.profileSavedFilterId).toBeNull();

    const deletedEff = resolveEffectiveChatSettings({ saved_filters: [] }, profileWithSaved);
    expect(deletedEff.profileSavedFilterId).toBeNull();

    const enabledEff = resolveEffectiveChatSettings(
      { saved_filters: [{ id: 'flt-1', name: 'VIPs', expr: 'badge:vip', enabled: true }] },
      profileWithSaved,
    );
    expect(enabledEff.profileSavedFilterId).toBe('flt-1');
  });

  it('composes profile filters additively with ad-hoc local views', () => {
    const watching = DEFAULT_CHAT_PROFILES.find((p) => p.id === 'watching')!;
    const eff = resolveEffectiveChatSettings({}, watching);

    const botSub = { metadata: { rules_evaluated: true, filter_ids: ['local:bot', 'local:sub'] } };
    const humanSub = { metadata: { rules_evaluated: true, filter_ids: ['local:sub'] } };
    const humanNonSub = { metadata: { rules_evaluated: true, filter_ids: [] } };

    const passesBoth = (row: typeof botSub) =>
      passesLocalViews(row, ['local:sub']) && passesProfileFilters(row, eff);

    expect(passesBoth(botSub)).toBe(false);
    expect(passesBoth(humanNonSub)).toBe(false);
    expect(passesBoth(humanSub)).toBe(true);
  });

  it('detects mod-action rows for both Map and plain Record tags', () => {
    expect(isModActionRow({ tags: new Map([['sn-mod-action', '1']]) })).toBe(true);
    expect(isModActionRow({ tags: { 'sn-mod-action': '1' } })).toBe(true);
    expect(isModActionRow({ tags: new Map([['user-id', 'tw-system']]) })).toBe(false);
    expect(isModActionRow({ tags: { 'sn-mod-action': '0' } })).toBe(false);
  });

  it('produces deterministic profileOverrideKey and concise summary', () => {
    const fast = DEFAULT_CHAT_PROFILES.find((p) => p.id === 'fast')!;
    expect(profileOverrideKey(null)).toBe('default');
    expect(profileOverrideKey(fast)).toContain('fast;');
    expect(summarizeChatProfile(fast, t)).toContain('Collapse repeats');
    expect(summarizeChatProfile(fast, t)).toContain('Still emotes');
    expect(summarizeChatProfile(fast, t)).toContain('+1');
  });

  it('round-trips MultiChat ChannelEntry tri-state profileId through JSON without conflating undefined and null', () => {
    const entries = [
      { channel: 'a', channelId: '1', channelName: 'A' },
      { channel: 'b', channelId: '2', channelName: 'B', profileId: null },
      { channel: 'c', channelId: '3', channelName: 'C', profileId: 'modding' },
      { channel: 'd', channelId: '4', channelName: 'D', profileId: '   ' },
    ];
    const roundTripped = (JSON.parse(JSON.stringify(entries)) as typeof entries).map(
      sanitizePersistedChannelProfile,
    );

    expect('profileId' in roundTripped[0]).toBe(false);
    expect(roundTripped[0].profileId).toBeUndefined();
    expect(roundTripped[1].profileId).toBeNull();
    expect(roundTripped[2].profileId).toBe('modding');
    expect('profileId' in roundTripped[3]).toBe(false);
    expect(roundTripped[3].profileId).toBeUndefined();
  });
});

describe('switchActiveChatProfile persistence and rollback', () => {
  const originalSettings = useAppStore.getState().settings;

  beforeEach(() => {
    vi.mocked(invoke).mockReset();
    useChatProfileStore.getState().resetForTest();
    useAppStore.setState({
      settings: {
        ...originalSettings,
        chat_profiles: {
          active_id: 'watching',
          auto_streaming_profile_id: null,
          profiles: [...DEFAULT_CHAT_PROFILES],
        },
      },
    });
  });

  afterEach(() => {
    useChatProfileStore.getState().resetForTest();
    useAppStore.setState({ settings: originalSettings });
  });

  it('persists via patch_settings fallback when set_active_chat_profile fails with a transport error', async () => {
    const invokeMock = vi.mocked(invoke);
    invokeMock.mockImplementation(async (cmd: string) => {
      if (cmd === 'set_active_chat_profile') {
        throw new Error('IPC transport unavailable');
      }
      if (cmd === 'patch_settings') {
        return undefined;
      }
      return undefined;
    });

    await switchActiveChatProfile('fast');

    expect(invokeMock).toHaveBeenCalledWith('set_active_chat_profile', { profileId: 'fast' });
    expect(invokeMock).toHaveBeenCalledWith(
      'patch_settings',
      expect.objectContaining({
        patch: {
          chat_profiles: expect.objectContaining({ active_id: 'fast' }),
        },
      }),
    );
    expect(useAppStore.getState().settings.chat_profiles?.active_id).toBe('fast');
    expect(useChatProfileStore.getState().effectiveId).toBe('fast');
  });

  it('rolls back optimistic settings and runtime state when backend rejects an unknown profile', async () => {
    const invokeMock = vi.mocked(invoke);
    useChatProfileStore.getState().applyRuntimeState({
      effective_id: 'watching',
      source: 'auto',
      broadcast_active: true,
    });
    invokeMock.mockImplementation(async (cmd: string) => {
      if (cmd === 'set_active_chat_profile') {
        throw new Error('Unknown chat profile: ghost');
      }
      return undefined;
    });

    await switchActiveChatProfile('ghost');

    expect(invokeMock).not.toHaveBeenCalledWith('patch_settings', expect.anything());
    expect(useAppStore.getState().settings.chat_profiles?.active_id).toBe('watching');
    expect(useChatProfileStore.getState().effectiveId).toBe('watching');
    expect(useChatProfileStore.getState().source).toBe('auto');
    expect(useChatProfileStore.getState().broadcastActive).toBe(true);
  });
});
