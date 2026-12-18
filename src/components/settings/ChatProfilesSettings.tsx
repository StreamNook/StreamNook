import { useMemo, useState } from 'react';
import {
  ArrowCounterClockwise,
  Check,
  Copy,
  PencilSimple,
  Plus,
  Trash,
  WarningCircle,
} from 'phosphor-react';
import type { ChatProfile, ChatProfileOverrides, ChatProfilesSettings as ChatProfilesSettingsShape } from '../../types';
import { useAppStore } from '../../stores/AppStore';
import {
  resetBuiltinChatProfile,
  resolveGlobalProfileId,
  switchActiveChatProfile,
  useChatProfileStore,
} from '../../stores/chatProfileStore';
import {
  CHAT_PROFILE_FONT_SIZE_MAX,
  CHAT_PROFILE_FONT_SIZE_MIN,
  CHAT_PROFILE_ICONS,
  CHAT_PROFILE_SPACING_MAX,
  CHAT_PROFILE_SPACING_MIN,
  chatProfileDisplayName,
  getProfilesList,
  summarizeChatProfile,
} from '../../utils/chatProfiles';
import { IS_MOBILE } from '../../utils/platform';
import { Dropdown } from '../ui/Dropdown';
import { Tooltip } from '../ui/Tooltip';
import { ChatProfileIconGlyph } from '../chat/ChatProfileIconGlyph';
import { SettingsRow, SettingsSection } from './_primitives';
import { sectionIdFromLabel } from './sectionId';
import { useT, t as translate } from '../../i18n';

const ACCENT_SWATCHES = [
  '#7FE7FF',
  '#B79CFF',
  '#FF7AD9',
  '#FFC46B',
  '#5EEAD4',
  '#FF7A66',
];

type TriBool = 'inherit' | 'true' | 'false';

function toTriBool(val: boolean | undefined): TriBool {
  if (val === true) return 'true';
  if (val === false) return 'false';
  return 'inherit';
}

function fromTriBool(val: TriBool): boolean | undefined {
  if (val === 'true') return true;
  if (val === 'false') return false;
  return undefined;
}

export default function ChatProfilesSettings() {
  const t = useT();
  const settings = useAppStore((s) => s.settings);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const runtimeHydrated = useChatProfileStore((s) => s.hydrated);
  const runtimeEffectiveId = useChatProfileStore((s) => s.effectiveId);
  const runtimeSource = useChatProfileStore((s) => s.source);

  const chatProfiles = settings.chat_profiles;
  const profiles = useMemo(() => getProfilesList(chatProfiles), [chatProfiles]);
  const activeId = resolveGlobalProfileId(chatProfiles, {
    hydrated: runtimeHydrated,
    effectiveId: runtimeEffectiveId,
  });
  const isAuto = Boolean(activeId && runtimeHydrated && runtimeSource === 'auto');
  const autoProfileId = chatProfiles?.auto_streaming_profile_id ?? '';

  const globalHideBots = settings.chat_filters?.hide_bots === true;
  const globalHideCommands = settings.chat_filters?.hide_commands === true;
  const enabledSavedFilters = useMemo(
    () => (settings.chat_query?.filters ?? []).filter((f) => f.enabled && f.expr.trim().length > 0),
    [settings.chat_query?.filters],
  );

  const [editingId, setEditingId] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState<{ id: string; base: string; value: string } | null>(
    null,
  );
  const [fontSizeDraft, setFontSizeDraft] = useState<{
    id: string;
    base: number | undefined;
    value: string;
  } | null>(null);
  const [spacingDraft, setSpacingDraft] = useState<{
    id: string;
    base: number | undefined;
    value: string;
  } | null>(null);

  const openEditor = (nextId: string | null) => {
    setNameDraft(null);
    setFontSizeDraft(null);
    setSpacingDraft(null);
    setEditingId(nextId);
  };

  const persistGroup = (next: Partial<ChatProfilesSettingsShape>) => {
    const rawProfiles = next.profiles ?? profiles;
    const sanitizedProfiles = rawProfiles.map((p) => {
      const trimmed = p.name.trim();
      if (trimmed.length > 0) {
        return trimmed === p.name ? p : { ...p, name: trimmed };
      }
      const previous = profiles.find((prev) => prev.id === p.id);
      return previous && previous.name.trim().length > 0
        ? { ...p, name: previous.name.trim() }
        : { ...p, name: translate('chat-profiles-settings-untitled') };
    });
    const merged: ChatProfilesSettingsShape = {
      active_id: next.active_id !== undefined ? next.active_id : (chatProfiles?.active_id ?? null),
      auto_streaming_profile_id:
        next.auto_streaming_profile_id !== undefined
          ? next.auto_streaming_profile_id
          : (chatProfiles?.auto_streaming_profile_id ?? null),
      profiles: sanitizedProfiles,
    };
    void updateSettings({
      ...useAppStore.getState().settings,
      chat_profiles: merged,
    });
  };

  const updateProfile = (id: string, mutate: (p: ChatProfile) => ChatProfile) => {
    let rejected = false;
    const nextProfiles = profiles.map((p) => {
      if (p.id !== id) return p;
      const updated = mutate(p);
      if (updated.name.trim().length === 0) {
        rejected = true;
        return p;
      }
      return updated;
    });
    if (rejected) return;
    persistGroup({ profiles: nextProfiles });
  };

  const commitName = (profile: ChatProfile) => {
    if (!nameDraft || nameDraft.id !== profile.id || nameDraft.base !== profile.name) return;
    const trimmed = nameDraft.value.trim();
    const displayName = chatProfileDisplayName(profile, t);
    setNameDraft(null);
    if (trimmed.length === 0 || trimmed === profile.name || trimmed === displayName) return;
    updateProfile(profile.id, (p) => ({ ...p, name: trimmed }));
  };

  const commitFontSize = (profile: ChatProfile) => {
    const base = profile.overrides?.font_size;
    if (!fontSizeDraft || fontSizeDraft.id !== profile.id || fontSizeDraft.base !== base) return;
    const raw = fontSizeDraft.value.trim();
    setFontSizeDraft(null);
    if (raw.length === 0) return;
    const n = Number(raw);
    if (!Number.isFinite(n)) return;
    const clamped = Math.max(
      CHAT_PROFILE_FONT_SIZE_MIN,
      Math.min(CHAT_PROFILE_FONT_SIZE_MAX, Math.round(n)),
    );
    if (clamped === base) return;
    patchOverrides(profile.id, { font_size: clamped });
  };

  const commitSpacing = (profile: ChatProfile) => {
    const base = profile.overrides?.message_spacing;
    if (!spacingDraft || spacingDraft.id !== profile.id || spacingDraft.base !== base) return;
    const raw = spacingDraft.value.trim();
    setSpacingDraft(null);
    if (raw.length === 0) return;
    const n = Number(raw);
    if (!Number.isFinite(n)) return;
    const clamped = Math.max(
      CHAT_PROFILE_SPACING_MIN,
      Math.min(CHAT_PROFILE_SPACING_MAX, Math.round(n)),
    );
    if (clamped === base) return;
    patchOverrides(profile.id, { message_spacing: clamped });
  };

  const patchOverrides = (id: string, patch: Partial<ChatProfileOverrides>) => {
    updateProfile(id, (p) => {
      const nextOverrides: ChatProfileOverrides = { ...p.overrides };
      for (const [key, value] of Object.entries(patch)) {
        if (value === undefined) {
          delete (nextOverrides as Record<string, unknown>)[key];
        } else {
          (nextOverrides as Record<string, unknown>)[key] = value;
        }
      }
      return { ...p, overrides: nextOverrides };
    });
  };

  const handleCreateProfile = () => {
    const id = `custom-${Date.now().toString(36)}`;
    const next: ChatProfile = {
      id,
      name: translate('chat-profiles-settings-custom'),
      icon: 'sparkle',
      builtin: false,
      overrides: {},
    };
    persistGroup({ profiles: [...profiles, next] });
    openEditor(id);
  };

  const handleDuplicate = (source: ChatProfile) => {
    const id = `custom-${Date.now().toString(36)}`;
    const copy: ChatProfile = {
      ...source,
      id,
      name: translate('chat-profiles-settings-copy-name', { name: chatProfileDisplayName(source, t) }),
      builtin: false,
      overrides: {
        ...source.overrides,
        ...(source.overrides.hidden_provider_events
          ? { hidden_provider_events: [...source.overrides.hidden_provider_events] }
          : {}),
      },
    };
    persistGroup({ profiles: [...profiles, copy] });
    openEditor(id);
  };

  const handleDelete = (id: string) => {
    const nextProfiles = profiles.filter((p) => p.id !== id);
    const nextActive = chatProfiles?.active_id === id ? null : (chatProfiles?.active_id ?? null);
    const nextAuto =
      chatProfiles?.auto_streaming_profile_id === id
        ? null
        : (chatProfiles?.auto_streaming_profile_id ?? null);
    persistGroup({
      profiles: nextProfiles,
      active_id: nextActive,
      auto_streaming_profile_id: nextAuto,
    });
    if (editingId === id) openEditor(null);
    if (activeId === id && !useChatProfileStore.getState().hydrated) {
      useChatProfileStore.getState().setOptimisticActive(nextActive);
    }
  };

  const handleResetBuiltin = async (id: string) => {
    await resetBuiltinChatProfile(id);
  };

  const filterPresetOptions = useMemo(
    () => [
      { value: '', label: t('chat-profiles-settings-same-as-normal') },
      { value: 'mod', label: t('chat-profiles-settings-mods-only') },
      { value: 'sub', label: t('chat-profiles-settings-subs-only') },
      { value: 'ascii', label: t('chat-profiles-settings-ascii-only') },
      ...enabledSavedFilters.map((f) => ({
        value: f.id,
        label: t('chat-profiles-settings-saved-filter', { name: f.name || f.expr }),
      })),
    ],
    [enabledSavedFilters, t],
  );

  const autoProfileOptions = useMemo(
    () => [
      { value: '', label: t('settings-opt-off') },
      ...profiles.map((p) => ({ value: p.id, label: chatProfileDisplayName(p, t) })),
    ],
    [profiles, t],
  );

  return (
    <SettingsSection
      id={sectionIdFromLabel('Chat Profiles')}
      label="Chat Profiles"
      description="Saved ways for chat to look and filter that you can switch between. Your normal chat settings stay as they are."
    >
      <SettingsRow
        title="Chat profiles"
        description="Pick one to use, or edit one. Anything you leave unset follows your normal chat settings."
      >
        <div className="mt-2 flex w-full flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => void switchActiveChatProfile(null)}
              className={`flex flex-1 items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                activeId === null
                  ? 'border-accent/45 bg-accent/10 text-accent'
                  : 'border-borderSubtle bg-surface/50 text-textPrimary hover:bg-textPrimary/[0.05]'
              }`}
            >
              <span className="min-w-0">
                <span className="block font-medium">{t('common-default')}</span>
                <span className="block truncate text-[11px] text-textMuted">
                  {t('chat-profiles-settings-default-hint')}
                </span>
              </span>
              {activeId === null && <Check size={14} weight="bold" className="shrink-0" aria-hidden />}
            </button>
            <button
              type="button"
              onClick={handleCreateProfile}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-borderSubtle bg-surface/70 px-3 py-2 text-xs font-medium text-textPrimary transition-colors hover:bg-textPrimary/[0.08]"
            >
              <Plus size={13} weight="bold" aria-hidden />
              <span>{t('chat-profiles-settings-new')}</span>
            </button>
          </div>

          <div className="flex flex-col gap-2">
            {profiles.map((profile) => {
              const isSelected = activeId === profile.id;
              const isEditing = editingId === profile.id;
              const ov = profile.overrides ?? {};
              const botsConflict = globalHideBots && ov.hide_bots === false;
              const cmdsConflict = globalHideCommands && ov.hide_commands === false;
              const profileLabel = chatProfileDisplayName(profile, t);
              const displayedName =
                nameDraft && nameDraft.id === profile.id && nameDraft.base === profile.name
                  ? nameDraft.value
                  : profileLabel;
              const displayedFontSize =
                fontSizeDraft &&
                fontSizeDraft.id === profile.id &&
                fontSizeDraft.base === ov.font_size
                  ? fontSizeDraft.value
                  : String(ov.font_size ?? '');
              const displayedSpacing =
                spacingDraft &&
                spacingDraft.id === profile.id &&
                spacingDraft.base === ov.message_spacing
                  ? spacingDraft.value
                  : String(ov.message_spacing ?? '');

              return (
                <div
                  key={profile.id}
                  data-chat-profile-card={profile.id}
                  className={`rounded-xl border transition-colors ${
                    isSelected
                      ? 'border-accent/45 bg-accent/[0.06]'
                      : 'border-borderSubtle bg-surface/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 px-3 py-2.5">
                    <button
                      type="button"
                      onClick={() => void switchActiveChatProfile(profile.id)}
                      className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                    >
                      <span
                        className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-borderSubtle bg-surface/80"
                        style={profile.color ? { color: profile.color } : undefined}
                      >
                        <ChatProfileIconGlyph
                          icon={profile.icon}
                          size={14}
                          weight={isSelected ? 'fill' : 'bold'}
                          className={!profile.color && isSelected ? 'text-accent' : undefined}
                        />
                      </span>
                      <span className="min-w-0">
                        <span className="flex items-center gap-1.5">
                          <span className="truncate text-xs font-semibold text-textPrimary">
                            {profileLabel}
                          </span>
                          {profile.builtin && (
                            <span className="rounded bg-textPrimary/[0.07] px-1.5 py-0.5 text-[10px] font-medium text-textMuted">
                              {t('chat-profiles-settings-builtin')}
                            </span>
                          )}
                          {isSelected && (
                            <span className="rounded bg-accent/15 px-1.5 py-0.5 text-[10px] font-semibold text-accent">
                              {isAuto ? t('chat-profiles-settings-active-auto') : t('chat-profiles-settings-active')}
                            </span>
                          )}
                        </span>
                        <span className="block truncate text-[11px] text-textMuted">
                          {summarizeChatProfile(profile, t, { hideDesktopOnly: IS_MOBILE })}
                        </span>
                      </span>
                    </button>

                    <div className="flex shrink-0 items-center gap-1">
                      <Tooltip content={isEditing ? t('chat-profiles-settings-done-editing') : t('chat-profiles-settings-edit-profile')} side="top">
                        <button
                          type="button"
                          onClick={() => openEditor(isEditing ? null : profile.id)}
                          aria-label={t('chat-profiles-settings-edit-named', { name: profileLabel })}
                          aria-expanded={isEditing}
                          className={`grid h-7 w-7 place-items-center rounded-lg border text-xs transition-colors ${
                            isEditing
                              ? 'border-accent/45 bg-accent/15 text-accent'
                              : 'border-borderSubtle bg-surface/60 text-textSecondary hover:text-textPrimary'
                          }`}
                        >
                          <PencilSimple size={13} weight="bold" aria-hidden />
                        </button>
                      </Tooltip>
                      <Tooltip content={t('chat-profiles-settings-duplicate-profile')} side="top">
                        <button
                          type="button"
                          onClick={() => handleDuplicate(profile)}
                          aria-label={t('chat-profiles-settings-duplicate-named', { name: profileLabel })}
                          className="grid h-7 w-7 place-items-center rounded-lg border border-borderSubtle bg-surface/60 text-textSecondary transition-colors hover:text-textPrimary"
                        >
                          <Copy size={13} weight="bold" aria-hidden />
                        </button>
                      </Tooltip>
                      {profile.builtin ? (
                        <Tooltip content={t('chat-profiles-settings-reset-to-defaults')} side="top">
                          <button
                            type="button"
                            onClick={() => void handleResetBuiltin(profile.id)}
                            aria-label={t('chat-profiles-settings-reset-named', { name: profileLabel })}
                            className="grid h-7 w-7 place-items-center rounded-lg border border-borderSubtle bg-surface/60 text-textSecondary transition-colors hover:text-textPrimary"
                          >
                            <ArrowCounterClockwise size={13} weight="bold" aria-hidden />
                          </button>
                        </Tooltip>
                      ) : (
                        <Tooltip content={t('chat-profiles-settings-delete-profile')} side="top">
                          <button
                            type="button"
                            onClick={() => handleDelete(profile.id)}
                            aria-label={t('chat-profiles-settings-delete-named', { name: profileLabel })}
                            className="grid h-7 w-7 place-items-center rounded-lg border border-borderSubtle bg-surface/60 text-textSecondary transition-colors hover:border-red-400/40 hover:text-red-400"
                          >
                            <Trash size={13} weight="bold" aria-hidden />
                          </button>
                        </Tooltip>
                      )}
                    </div>
                  </div>

                  {isEditing && (
                    <div className="space-y-3 border-t border-borderSubtle bg-surface/35 px-3 py-3 text-xs">
                      <div className="grid gap-3 sm:grid-cols-2">
                        <label className="flex flex-col gap-1">
                          <span className="text-[11px] font-medium text-textSecondary">{t('chat-profiles-settings-name')}</span>
                          <input
                            type="text"
                            value={displayedName}
                            onChange={(e) =>
                              setNameDraft({
                                id: profile.id,
                                base: profile.name,
                                value: e.target.value,
                              })
                            }
                            onBlur={() => commitName(profile)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                commitName(profile);
                              } else if (e.key === 'Escape') {
                                setNameDraft(null);
                              }
                            }}
                            maxLength={40}
                            className="glass-input rounded-lg border border-borderSubtle px-2.5 py-1.5 text-xs text-textPrimary focus:outline-none"
                          />
                        </label>

                        <div className="flex flex-col gap-1">
                          <span className="text-[11px] font-medium text-textSecondary">{t('chat-profiles-settings-icon-accent')}</span>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {CHAT_PROFILE_ICONS.map((iconName) => (
                              <button
                                key={iconName}
                                type="button"
                                aria-label={t('chat-profiles-settings-icon-named', { icon: iconName })}
                                aria-pressed={profile.icon === iconName}
                                onClick={() =>
                                  updateProfile(profile.id, (p) => ({ ...p, icon: iconName }))
                                }
                                className={`grid h-7 w-7 place-items-center rounded-lg border transition-colors ${
                                  profile.icon === iconName
                                    ? 'border-accent/50 bg-accent/15 text-accent'
                                    : 'border-borderSubtle bg-surface/60 text-textSecondary hover:text-textPrimary'
                                }`}
                              >
                                <ChatProfileIconGlyph icon={iconName} size={13} weight="bold" />
                              </button>
                            ))}
                            <span className="mx-0.5 h-4 w-px bg-borderSubtle" aria-hidden />
                            <button
                              type="button"
                              aria-label={t('chat-profiles-settings-default-accent')}
                              aria-pressed={!profile.color}
                              onClick={() =>
                                updateProfile(profile.id, (p) => ({ ...p, color: null }))
                              }
                              className={`h-5 w-5 rounded-full border text-[9px] font-semibold ${
                                !profile.color
                                  ? 'border-accent bg-accent/20 text-accent'
                                  : 'border-borderSubtle bg-surface text-textMuted'
                              }`}
                            >
                              A
                            </button>
                            {ACCENT_SWATCHES.map((hex) => (
                              <button
                                key={hex}
                                type="button"
                                aria-label={t('chat-profiles-settings-accent-named', { color: hex })}
                                aria-pressed={profile.color === hex}
                                onClick={() =>
                                  updateProfile(profile.id, (p) => ({ ...p, color: hex }))
                                }
                                style={{ backgroundColor: hex }}
                                className={`h-4 w-4 rounded-full transition-transform ${
                                  profile.color === hex
                                    ? 'scale-110 ring-2 ring-textPrimary ring-offset-1 ring-offset-surface'
                                    : 'opacity-80 hover:opacity-100'
                                }`}
                              />
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="grid gap-2.5 sm:grid-cols-2">
                        <div className="flex items-center justify-between gap-2 rounded-lg border border-borderSubtle bg-surface/40 px-2.5 py-2">
                          <span className="text-[11px] font-medium text-textSecondary">{t('settings-row-text-size')}</span>
                          <div className="flex items-center gap-1.5">
                            {ov.font_size !== undefined ? (
                              <>
                                <input
                                  type="number"
                                  min={CHAT_PROFILE_FONT_SIZE_MIN}
                                  max={CHAT_PROFILE_FONT_SIZE_MAX}
                                  value={displayedFontSize}
                                  aria-label={t('chat-profiles-settings-text-size-aria')}
                                  onChange={(e) =>
                                    setFontSizeDraft({
                                      id: profile.id,
                                      base: ov.font_size,
                                      value: e.target.value,
                                    })
                                  }
                                  onBlur={() => commitFontSize(profile)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      commitFontSize(profile);
                                    } else if (e.key === 'Escape') {
                                      setFontSizeDraft(null);
                                    }
                                  }}
                                  className="glass-input w-14 rounded-md border border-borderSubtle px-1.5 py-0.5 text-center text-xs tabular-nums text-textPrimary"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    setFontSizeDraft(null);
                                    patchOverrides(profile.id, { font_size: undefined });
                                  }}
                                  className="text-[11px] text-textMuted hover:text-textPrimary"
                                >
                                  {t('chat-profiles-settings-inherit')}
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  patchOverrides(profile.id, {
                                    font_size: settings.chat_design?.font_size ?? 14,
                                  })
                                }
                                className="rounded-md border border-borderSubtle px-2 py-0.5 text-[11px] text-textSecondary hover:text-textPrimary"
                              >
                                {t('chat-profiles-settings-inherit-px', { px: settings.chat_design?.font_size ?? 14 })}
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 rounded-lg border border-borderSubtle bg-surface/40 px-2.5 py-2">
                          <span className="text-[11px] font-medium text-textSecondary">{t('settings-row-spacing')}</span>
                          <div className="flex items-center gap-1.5">
                            {ov.message_spacing !== undefined ? (
                              <>
                                <input
                                  type="number"
                                  min={CHAT_PROFILE_SPACING_MIN}
                                  max={CHAT_PROFILE_SPACING_MAX}
                                  value={displayedSpacing}
                                  aria-label={t('chat-profiles-settings-spacing-aria')}
                                  onChange={(e) =>
                                    setSpacingDraft({
                                      id: profile.id,
                                      base: ov.message_spacing,
                                      value: e.target.value,
                                    })
                                  }
                                  onBlur={() => commitSpacing(profile)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      commitSpacing(profile);
                                    } else if (e.key === 'Escape') {
                                      setSpacingDraft(null);
                                    }
                                  }}
                                  className="glass-input w-14 rounded-md border border-borderSubtle px-1.5 py-0.5 text-center text-xs tabular-nums text-textPrimary"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSpacingDraft(null);
                                    patchOverrides(profile.id, { message_spacing: undefined });
                                  }}
                                  className="text-[11px] text-textMuted hover:text-textPrimary"
                                >
                                  {t('chat-profiles-settings-inherit')}
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  patchOverrides(profile.id, {
                                    message_spacing: settings.chat_design?.message_spacing ?? 8,
                                  })
                                }
                                className="rounded-md border border-borderSubtle px-2 py-0.5 text-[11px] text-textSecondary hover:text-textPrimary"
                              >
                                {t('chat-profiles-settings-inherit-px', { px: settings.chat_design?.message_spacing ?? 8 })}
                              </button>
                            )}
                          </div>
                        </div>

                        {(
                          [
                            ['show_timestamps', t('settings-row-timestamps')],
                            ['show_badges', t('settings-row-badges')],
                            ['show_hype_train', t('chat-profiles-settings-field-hype-train-bar')],
                            ['hide_shared_chat', t('settings-row-hide-shared-chat')],
                            ['show_mod_messages', t('chat-profiles-settings-field-mod-notices')],
                            ['hide_bots', t('settings-row-hide-bots')],
                            ['hide_commands', t('settings-row-hide-commands')],
                            ...(!IS_MOBILE
                              ? ([
                                  ['mod_line_buttons', t('chat-profiles-settings-field-mod-line-buttons')],
                                  ['mute_highlight_sounds', t('chat-profiles-settings-field-mute-highlight-sounds')],
                                ] as const)
                              : []),
                          ] as const
                        ).map(([field, label]) => (
                          <div
                            key={field}
                            className="flex items-center justify-between gap-2 rounded-lg border border-borderSubtle bg-surface/40 px-2.5 py-1.5"
                          >
                            <span className="text-[11px] font-medium text-textSecondary">{label}</span>
                            <div className="inline-flex rounded-md border border-borderSubtle bg-surface/70 p-0.5">
                              {(['inherit', 'true', 'false'] as const).map((opt) => {
                                const cur = toTriBool(ov[field]);
                                const text = opt === 'inherit' ? t('chat-profiles-settings-inherit') : opt === 'true' ? t('common-on') : t('common-off');
                                return (
                                  <button
                                    key={opt}
                                    type="button"
                                    aria-pressed={cur === opt}
                                    onClick={() =>
                                      patchOverrides(profile.id, {
                                        [field]: fromTriBool(opt),
                                      } as Partial<ChatProfileOverrides>)
                                    }
                                    className={`rounded px-1.5 py-0.5 text-[10.5px] font-medium transition-colors ${
                                      cur === opt
                                        ? 'bg-accent/20 text-accent'
                                        : 'text-textMuted hover:text-textPrimary'
                                    }`}
                                  >
                                    {text}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>

                      {(botsConflict || cmdsConflict) && (
                        <div
                          data-chat-profile-global-filter-hint=""
                          className="flex items-start gap-2 rounded-lg border border-warning/35 bg-warning/10 px-2.5 py-2 text-[11px] text-textPrimary"
                        >
                          <WarningCircle
                            size={14}
                            weight="bold"
                            className="mt-0.5 shrink-0 text-warning"
                            aria-hidden
                          />
                          <span>
                            {botsConflict && cmdsConflict
                              ? t('chat-profiles-settings-conflict-both')
                              : botsConflict
                                ? t('chat-profiles-settings-conflict-bots')
                                : t('chat-profiles-settings-conflict-commands')}
                          </span>
                        </div>
                      )}

                      <div className="grid gap-2.5 sm:grid-cols-2">
                        <div className="flex flex-col gap-1">
                          <span className="text-[11px] font-medium text-textSecondary">
                            {t('chat-profiles-settings-repeated-messages')}
                          </span>
                          <Dropdown
                            ariaLabel={t('chat-profiles-settings-repeated-messages-aria')}
                            value={ov.repeat_mode ?? ''}
                            onChange={(v) =>
                              patchOverrides(profile.id, {
                                repeat_mode: (v || undefined) as ChatProfileOverrides['repeat_mode'],
                              })
                            }
                            options={[
                              { value: '', label: t('chat-profiles-settings-inherit') },
                              { value: 'off', label: t('settings-opt-off') },
                              { value: 'collapse', label: t('chat-profiles-settings-collapse') },
                              { value: 'label', label: t('settings-opt-label') },
                            ]}
                          />
                        </div>

                        <div className="flex flex-col gap-1">
                          <span className="text-[11px] font-medium text-textSecondary">
                            {t('settings-row-deleted-messages')}
                          </span>
                          <Dropdown
                            ariaLabel={t('chat-profiles-settings-deleted-messages-aria')}
                            value={ov.deleted_message_style ?? ''}
                            onChange={(v) =>
                              patchOverrides(profile.id, {
                                deleted_message_style: (v ||
                                  undefined) as ChatProfileOverrides['deleted_message_style'],
                              })
                            }
                            options={[
                              { value: '', label: t('chat-profiles-settings-inherit') },
                              { value: 'strikethrough', label: t('settings-opt-strikethrough') },
                              { value: 'hidden', label: t('settings-opt-hidden') },
                              { value: 'dimmed', label: t('settings-opt-dimmed') },
                              { value: 'italic', label: t('settings-opt-italic') },
                              { value: 'keep', label: t('settings-opt-keep') },
                            ]}
                          />
                        </div>

                        <div className="flex flex-col gap-1">
                          <span className="text-[11px] font-medium text-textSecondary">
                            {t('chat-profiles-settings-animated-emotes')}
                          </span>
                          <Dropdown
                            ariaLabel={t('chat-profiles-settings-animated-emotes-aria')}
                            value={ov.animate_emotes ?? ''}
                            onChange={(v) =>
                              patchOverrides(profile.id, {
                                animate_emotes: (v ||
                                  undefined) as ChatProfileOverrides['animate_emotes'],
                              })
                            }
                            options={[
                              { value: '', label: t('chat-profiles-settings-inherit') },
                              { value: 'always', label: t('settings-opt-always') },
                              { value: 'hover', label: t('settings-opt-on-hover') },
                              { value: 'never', label: t('settings-opt-never') },
                            ]}
                          />
                        </div>

                        <div className="flex flex-col gap-1">
                          <span className="text-[11px] font-medium text-textSecondary">
                            {t('chat-profiles-settings-highlight-display')}
                          </span>
                          <Dropdown
                            ariaLabel={t('chat-profiles-settings-highlight-display-aria')}
                            value={ov.highlight_display_style ?? ''}
                            onChange={(v) =>
                              patchOverrides(profile.id, {
                                highlight_display_style: (v ||
                                  undefined) as ChatProfileOverrides['highlight_display_style'],
                              })
                            }
                            options={[
                              { value: '', label: t('chat-profiles-settings-inherit') },
                              { value: 'standard', label: t('settings-opt-standard') },
                              { value: 'solid', label: t('settings-opt-solid') },
                              { value: 'minimal', label: t('settings-opt-minimal') },
                              { value: 'none', label: t('settings-opt-none') },
                            ]}
                          />
                        </div>

                        <div className="flex flex-col gap-1">
                          <span className="text-[11px] font-medium text-textSecondary">
                            {t('settings-row-emote-words')}
                          </span>
                          <Dropdown
                            ariaLabel={t('chat-profiles-settings-emote-words-aria')}
                            value={ov.emote_words ?? ''}
                            onChange={(v) =>
                              patchOverrides(profile.id, {
                                emote_words: (v || undefined) as ChatProfileOverrides['emote_words'],
                              })
                            }
                            options={[
                              { value: '', label: t('chat-profiles-settings-inherit') },
                              { value: 'off', label: t('settings-opt-off') },
                              { value: 'under', label: t('settings-opt-under') },
                              { value: 'after', label: t('settings-opt-after') },
                              { value: 'chips', label: t('settings-opt-chips') },
                            ]}
                          />
                        </div>

                        <div className="flex flex-col gap-1">
                          <span className="text-[11px] font-medium text-textSecondary">
                            {t('chat-profiles-settings-filter-preset')}
                          </span>
                          <Dropdown
                            ariaLabel={t('chat-profiles-settings-filter-preset-aria')}
                            value={ov.filter_preset ?? ''}
                            onChange={(v) =>
                              patchOverrides(profile.id, {
                                filter_preset: v || undefined,
                              })
                            }
                            options={filterPresetOptions}
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </SettingsRow>

      {!IS_MOBILE && (
        <SettingsRow
          title="Auto-switch when broadcasting"
          description="Switches to a chat profile by itself while OBS, Streamlabs or Prism Live Studio is running, even with Streamer Mode off."
        >
          <Dropdown
            ariaLabel={t('settings-row-auto-switch-when-broadcasting')}
            value={autoProfileId}
            onChange={(v) => persistGroup({ auto_streaming_profile_id: v || null })}
            options={autoProfileOptions}
            className="w-full"
          />
        </SettingsRow>
      )}
    </SettingsSection>
  );
}
