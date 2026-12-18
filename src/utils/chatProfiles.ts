import type { TranslateFn } from '../i18n';
import type {
  ChatDesignSettings,
  ChatEventSettings,
  ChatProfile,
  ChatProfileIcon,
  ChatProfileOverrides,
  ChatProfilesSettings,
  HighlightAppearanceSettings,
  HighlightDisplayStyle,
  MessageRepeatSettings,
  SavedChatFilter,
} from '../types';
import { passesLocalViews } from '../stores/localChatViewStore';

export const CHAT_PROFILE_FONT_SIZE_MIN = 10;
export const CHAT_PROFILE_FONT_SIZE_MAX = 28;
export const CHAT_PROFILE_SPACING_MIN = 0;
export const CHAT_PROFILE_SPACING_MAX = 24;

export const CHAT_PROFILE_ICONS: readonly ChatProfileIcon[] = [
  'eye',
  'broadcast',
  'shield',
  'lightning',
  'sparkle',
  'sliders',
];

export const DEFAULT_CHAT_PROFILES: readonly ChatProfile[] = [
  {
    id: 'watching',
    name: 'Watching',
    icon: 'eye',
    builtin: true,
    overrides: {
      hide_bots: true,
      hide_commands: true,
      repeat_mode: 'collapse',
    },
  },
  {
    id: 'streaming',
    name: 'Streaming',
    icon: 'broadcast',
    builtin: true,
    overrides: {
      font_size: 16,
      hide_bots: true,
      hide_commands: true,
      deleted_message_style: 'hidden',
      repeat_mode: 'collapse',
      mute_highlight_sounds: true,
    },
  },
  {
    id: 'modding',
    name: 'Modding',
    icon: 'shield',
    builtin: true,
    overrides: {
      show_timestamps: true,
      deleted_message_style: 'strikethrough',
      repeat_mode: 'off',
      mod_line_buttons: true,
      show_mod_messages: true,
    },
  },
  {
    id: 'fast',
    name: 'Fast Chat',
    icon: 'lightning',
    builtin: true,
    overrides: {
      repeat_mode: 'collapse',
      hide_bots: true,
      hide_commands: true,
      animate_emotes: 'never',
      show_hype_train: false,
    },
  },
];

export const BUILTIN_CHAT_PROFILE_NAME_KEYS: Readonly<Record<string, string>> = {
  watching: 'chat-profiles-builtin-watching',
  streaming: 'chat-profiles-builtin-streaming',
  modding: 'chat-profiles-builtin-modding',
  fast: 'chat-profiles-builtin-fast',
};

/** Display name for a chat profile: translates an untouched built-in name into the active
 *  language, while keeping any custom name the user typed. */
export function chatProfileDisplayName(
  profile: Pick<ChatProfile, 'id' | 'name' | 'builtin'>,
  t: TranslateFn,
): string {
  const key = profile.builtin ? BUILTIN_CHAT_PROFILE_NAME_KEYS[profile.id] : undefined;
  if (!key) return profile.name;
  const canonical = DEFAULT_CHAT_PROFILES.find((p) => p.id === profile.id)?.name;
  return !profile.name || profile.name === canonical ? t(key) : profile.name;
}

export interface ChatSettingsSlices {
  chat_design?: ChatDesignSettings;
  message_repeat?: MessageRepeatSettings;
  chat_events?: ChatEventSettings;
  chat_highlights_appearance?: HighlightAppearanceSettings;
  show_mod_messages?: boolean;
  saved_filters?: SavedChatFilter[];
}

export interface EffectiveChatSettings {
  chatDesign: ChatDesignSettings | undefined;
  messageRepeat: MessageRepeatSettings | undefined;
  hiddenProviderEvents: string[] | undefined;
  highlightAppearance: HighlightAppearanceSettings | undefined;
  showModMessages: boolean;
  showHypeTrain: boolean;
  hypeConfettiEnabled: boolean;
  muteHighlightSounds: boolean;
  profileFilterIds: string[];
  profileSavedFilterId: string | null;
  profileKey: string;
  activeProfileId: string | null;
}

const VALID_HIGHLIGHT_STYLES: ReadonlySet<HighlightDisplayStyle> = new Set([
  'standard',
  'solid',
  'minimal',
  'none',
]);

const VALID_ANIMATE_EMOTES = new Set(['always', 'hover', 'never']);
const VALID_EMOTE_WORDS = new Set(['off', 'under', 'after', 'chips']);
const VALID_DELETED_STYLES = new Set(['strikethrough', 'hidden', 'dimmed', 'italic', 'keep']);
const VALID_REPEAT_MODES = new Set(['off', 'collapse', 'label']);

function clampInt(value: number | undefined, min: number, max: number): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined;
  return Math.max(min, Math.min(max, Math.round(value)));
}

export function getProfilesList(chatProfiles?: ChatProfilesSettings | null): ChatProfile[] {
  if (!chatProfiles || !Array.isArray(chatProfiles.profiles)) {
    return DEFAULT_CHAT_PROFILES.map((p) => ({ ...p, overrides: { ...p.overrides } }));
  }
  return chatProfiles.profiles;
}

export function findChatProfile(
  profiles: readonly ChatProfile[],
  id: string | null | undefined,
): ChatProfile | null {
  if (!id) return null;
  return profiles.find((p) => p.id === id) ?? null;
}

export function profileOverrideKey(profile: ChatProfile | null): string {
  if (!profile) return 'default';
  const ov = profile.overrides ?? {};
  const parts: string[] = [profile.id];
  const entries = Object.entries(ov)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => a.localeCompare(b));
  for (const [k, v] of entries) {
    parts.push(`${k}=${Array.isArray(v) ? v.join(',') : String(v)}`);
  }
  return parts.join(';');
}

export function resolveEffectiveChatSettings(
  slices: ChatSettingsSlices,
  profile: ChatProfile | null,
): EffectiveChatSettings {
  const ov: ChatProfileOverrides = profile?.overrides ?? {};
  const baseDesign = slices.chat_design;
  const baseRepeat = slices.message_repeat;
  const baseEvents = slices.chat_events;
  const baseHighlightAppearance = slices.chat_highlights_appearance;

  const fontSize = clampInt(ov.font_size, CHAT_PROFILE_FONT_SIZE_MIN, CHAT_PROFILE_FONT_SIZE_MAX);
  const messageSpacing = clampInt(
    ov.message_spacing,
    CHAT_PROFILE_SPACING_MIN,
    CHAT_PROFILE_SPACING_MAX,
  );
  const animateEmotes =
    ov.animate_emotes && VALID_ANIMATE_EMOTES.has(ov.animate_emotes)
      ? ov.animate_emotes
      : undefined;
  const emoteWords =
    ov.emote_words && VALID_EMOTE_WORDS.has(ov.emote_words) ? ov.emote_words : undefined;
  const deletedStyle =
    ov.deleted_message_style && VALID_DELETED_STYLES.has(ov.deleted_message_style)
      ? ov.deleted_message_style
      : undefined;

  const hasDesignOverride =
    fontSize !== undefined ||
    messageSpacing !== undefined ||
    ov.show_timestamps !== undefined ||
    ov.show_badges !== undefined ||
    animateEmotes !== undefined ||
    emoteWords !== undefined ||
    deletedStyle !== undefined ||
    ov.show_hype_train !== undefined ||
    ov.hide_shared_chat !== undefined ||
    ov.mod_line_buttons !== undefined;

  const chatDesign: ChatDesignSettings | undefined = hasDesignOverride
    ? {
        show_dividers: false,
        alternating_backgrounds: false,
        message_spacing: 8,
        font_size: 14,
        font_weight: 400,
        mention_color: '#ff4444',
        reply_color: '#ff6b6b',
        mention_animation: true,
        ...baseDesign,
        ...(fontSize !== undefined ? { font_size: fontSize } : {}),
        ...(messageSpacing !== undefined ? { message_spacing: messageSpacing } : {}),
        ...(ov.show_timestamps !== undefined ? { show_timestamps: ov.show_timestamps } : {}),
        ...(ov.show_badges !== undefined ? { show_badges: ov.show_badges } : {}),
        ...(animateEmotes !== undefined ? { animate_emotes: animateEmotes } : {}),
        ...(emoteWords !== undefined ? { emote_words: emoteWords } : {}),
        ...(deletedStyle !== undefined ? { deleted_message_style: deletedStyle } : {}),
        ...(ov.show_hype_train !== undefined ? { show_hype_train: ov.show_hype_train } : {}),
        ...(ov.hide_shared_chat !== undefined ? { hide_shared_chat: ov.hide_shared_chat } : {}),
        ...(ov.mod_line_buttons !== undefined ? { mod_line_buttons: ov.mod_line_buttons } : {}),
      }
    : baseDesign;

  const repeatMode =
    ov.repeat_mode && VALID_REPEAT_MODES.has(ov.repeat_mode) ? ov.repeat_mode : undefined;
  const messageRepeat: MessageRepeatSettings | undefined =
    repeatMode !== undefined
      ? {
          ...baseRepeat,
          mode: repeatMode,
        }
      : baseRepeat;

  const highlightStyle =
    ov.highlight_display_style && VALID_HIGHLIGHT_STYLES.has(ov.highlight_display_style)
      ? ov.highlight_display_style
      : undefined;
  const highlightAppearance: HighlightAppearanceSettings | undefined =
    highlightStyle !== undefined
      ? {
          ...baseHighlightAppearance,
          display_style: highlightStyle,
        }
      : baseHighlightAppearance;

  const hiddenProviderEvents =
    ov.hidden_provider_events !== undefined
      ? ov.hidden_provider_events
      : baseEvents?.hidden_provider_events;

  const showModMessages = ov.show_mod_messages ?? slices.show_mod_messages ?? false;
  const showHypeTrain = chatDesign?.show_hype_train !== false;
  const hypeConfettiEnabled = showHypeTrain && chatDesign?.hype_confetti !== false;
  const muteHighlightSounds = ov.mute_highlight_sounds === true;

  const profileFilterIds: string[] = [];
  if (ov.hide_bots === true) profileFilterIds.push('!local:bot');
  if (ov.hide_commands === true) profileFilterIds.push('!local:cmd');

  let profileSavedFilterId: string | null = null;
  const preset = ov.filter_preset?.trim();
  if (preset) {
    if (preset === 'mod') profileFilterIds.push('local:mod');
    else if (preset === 'sub') profileFilterIds.push('local:sub');
    else if (preset === 'ascii') profileFilterIds.push('local:ascii');
    else {
      const enabledSaved = (slices.saved_filters ?? []).find(
        (f) => f.id === preset && f.enabled,
      );
      if (enabledSaved) {
        profileSavedFilterId = enabledSaved.id;
      }
    }
  }

  return {
    chatDesign,
    messageRepeat,
    hiddenProviderEvents,
    highlightAppearance,
    showModMessages,
    showHypeTrain,
    hypeConfettiEnabled,
    muteHighlightSounds,
    profileFilterIds,
    profileSavedFilterId,
    profileKey: profileOverrideKey(profile),
    activeProfileId: profile?.id ?? null,
  };
}

export function passesProfileFilters(
  row:
    | {
        metadata?: { filter_ids?: string[]; rules_evaluated?: boolean };
        automodHeld?: unknown;
        own_send?: unknown;
      }
    | string,
  effective: Pick<EffectiveChatSettings, 'profileFilterIds' | 'profileSavedFilterId'>,
): boolean {
  if (typeof row === 'string') return true;
  if (effective.profileSavedFilterId) {
    if (
      !row.automodHeld &&
      !row.own_send &&
      row.metadata?.rules_evaluated &&
      !row.metadata.filter_ids?.includes(effective.profileSavedFilterId)
    ) {
      return false;
    }
  }
  if (effective.profileFilterIds.length > 0 && !passesLocalViews(row, effective.profileFilterIds)) {
    return false;
  }
  return true;
}

const DELETED_STYLE_KEYS: Readonly<Record<string, string>> = {
  hidden: 'chat-profiles-summary-hide-deleted',
  strikethrough: 'chat-profiles-summary-strikethrough-deleted',
  dimmed: 'chat-profiles-summary-deleted-dimmed',
  italic: 'chat-profiles-summary-deleted-italic',
  keep: 'chat-profiles-summary-deleted-keep',
};

const HIGHLIGHT_STYLE_KEYS: Readonly<Record<string, string>> = {
  standard: 'chat-profiles-summary-highlights-standard',
  solid: 'chat-profiles-summary-highlights-solid',
  minimal: 'chat-profiles-summary-highlights-minimal',
  none: 'chat-profiles-summary-highlights-none',
};

const FILTER_PRESET_KEYS: Readonly<Record<string, string>> = {
  mod: 'chat-profiles-summary-filter-mod',
  sub: 'chat-profiles-summary-filter-sub',
  ascii: 'chat-profiles-summary-filter-ascii',
};

export function summarizeChatProfile(
  profile: ChatProfile,
  t: TranslateFn,
  opts?: { hideDesktopOnly?: boolean },
): string {
  const ov = profile.overrides ?? {};
  const parts: string[] = [];
  if (ov.font_size !== undefined) {
    parts.push(t('chat-profiles-summary-font-size', { size: Math.round(ov.font_size) }));
  }
  if (ov.message_spacing !== undefined) {
    parts.push(t('chat-profiles-summary-spacing', { size: Math.round(ov.message_spacing) }));
  }
  if (ov.show_timestamps === true) parts.push(t('chat-profiles-summary-timestamps'));
  else if (ov.show_timestamps === false) parts.push(t('chat-profiles-summary-no-timestamps'));
  if (ov.show_badges === false) parts.push(t('chat-profiles-summary-hide-badges'));
  else if (ov.show_badges === true) parts.push(t('chat-profiles-summary-show-badges'));
  if (ov.hide_bots === true) parts.push(t('chat-profiles-summary-hide-bots'));
  if (ov.hide_commands === true) parts.push(t('chat-profiles-summary-hide-commands'));
  if (ov.repeat_mode === 'collapse') parts.push(t('chat-profiles-summary-collapse-repeats'));
  else if (ov.repeat_mode === 'label') parts.push(t('chat-profiles-summary-label-repeats'));
  else if (ov.repeat_mode === 'off') parts.push(t('chat-profiles-summary-no-repeat-collapse'));
  if (ov.deleted_message_style) {
    const key = DELETED_STYLE_KEYS[ov.deleted_message_style];
    parts.push(key ? t(key) : t('chat-profiles-summary-deleted-style', { style: ov.deleted_message_style }));
  }
  if (ov.animate_emotes === 'never') parts.push(t('chat-profiles-summary-still-emotes'));
  else if (ov.animate_emotes === 'hover') parts.push(t('chat-profiles-summary-hover-emotes'));
  if (ov.show_hype_train === false) parts.push(t('chat-profiles-summary-no-hype-train'));
  if (ov.show_mod_messages === true) parts.push(t('chat-profiles-summary-mod-notices'));
  else if (ov.show_mod_messages === false) parts.push(t('chat-profiles-summary-hide-mod-notices'));
  if (!opts?.hideDesktopOnly && ov.mod_line_buttons === true) parts.push(t('chat-profiles-summary-mod-buttons'));
  if (!opts?.hideDesktopOnly && ov.mute_highlight_sounds === true) parts.push(t('chat-profiles-summary-mute-pings'));
  if (ov.hide_shared_chat === true) parts.push(t('chat-profiles-summary-hide-shared-chat'));
  if (ov.highlight_display_style) {
    const key = HIGHLIGHT_STYLE_KEYS[ov.highlight_display_style];
    parts.push(key ? t(key) : t('chat-profiles-summary-highlights', { style: ov.highlight_display_style }));
  }
  if (ov.filter_preset) {
    const key = FILTER_PRESET_KEYS[ov.filter_preset];
    parts.push(key ? t(key) : t('chat-profiles-summary-filter', { filter: ov.filter_preset }));
  }
  if (parts.length === 0) return t('chat-profiles-summary-default');
  return parts.slice(0, 4).join(' · ') + (parts.length > 4 ? ` +${parts.length - 4}` : '');
}

export function sanitizePersistedChannelProfile<T extends { profileId?: string | null }>(
  entry: T,
): T {
  const next: T = { ...entry };
  if ('profileId' in entry) {
    const raw = entry.profileId;
    if (raw === null) {
      next.profileId = null;
    } else if (typeof raw === 'string' && raw.trim().length > 0) {
      next.profileId = raw.trim();
    } else {
      delete next.profileId;
    }
  }
  return next;
}
