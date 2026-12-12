import { useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { ArrowClockwise, Trash, X } from 'phosphor-react';
import { useAppStore } from '../../stores/AppStore';
import { refreshLanguages, useChatTranslationStore, type TranslationLanguage } from '../../stores/chatTranslationStore';
import type { ChatTranslationSettings as ChatTranslationSettingsShape } from '../../types';
import { BLENDED_AUTO_TRANSLATE_KEY, TARGET_LANGUAGE_OPTIONS, langLabel } from '../../utils/chatTranslation';
import { fieldsIn, setSettingsFields } from '../../utils/settingsFields';
import { languageProblem, languageSize } from '../../utils/translationCopy';
import { Dropdown } from '../ui/Dropdown';
import { Toggle } from '../ui/Toggle';
import { Tooltip } from '../ui/Tooltip';
import { SettingsRow, SettingsSection } from './_primitives';
import { sectionIdFromLabel } from './sectionId';
import { useSettingReset } from './settingReset';

const DEFAULT_CHAT_TRANSLATION: ChatTranslationSettingsShape = {
  target_language: 'auto',
  auto_translate_global: false,
  auto_translate_channels: [],
  show_translate_button: true,
};

const LANGUAGE_DROPDOWN_OPTIONS = TARGET_LANGUAGE_OPTIONS.map((opt) => ({
  value: opt.code,
  label: opt.label,
}));

function channelDisplayName(key: string): string {
  if (key === BLENDED_AUTO_TRANSLATE_KEY) return 'Blended chat';
  return key;
}

function targetName(code: string): string {
  return TARGET_LANGUAGE_OPTIONS.find((opt) => opt.code === code)?.label ?? langLabel(code);
}

const ICON_BUTTON =
  'inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-textSecondary transition-colors disabled:opacity-45';

function LanguageRow({ language }: { language: TranslationLanguage }) {
  const [removing, setRemoving] = useState(false);
  const failed = language.state === 'failed';
  const detail =
    language.state === 'downloading'
      ? `Downloading ${language.percent}%`
      : failed
        ? languageProblem(language)
        : languageSize(language.bytes);

  const remove = async () => {
    setRemoving(true);
    try {
      await invoke('remove_translation_language', { code: language.code });
    } catch {
      useAppStore.getState().addToast(`Couldn't remove ${language.name}`, 'error');
    }
    setRemoving(false);
  };
  const tryAgain = () => {
    void invoke('get_translation_language', { code: language.code }).catch(() => {
      useAppStore.getState().addToast(`Couldn't get ${language.name}`, 'error');
    });
  };

  return (
    <li data-translation-language={language.code} className="flex min-h-9 items-center gap-2 py-1 pl-3 pr-1.5">
      <div className="min-w-0 flex-1">
        <span className="text-[12.5px] font-medium text-textPrimary">{language.name}</span>
        <span
          className={`text-textSecondary ${failed ? 'block text-[11px]' : 'ml-2 text-[11.5px]'} ${language.state === 'downloading' ? 'tabular-nums' : ''}`}
        >
          {detail}
        </span>
      </div>
      {failed && (
        <Tooltip content="Try again" side="top">
          <button type="button" onClick={tryAgain} aria-label={`Download ${language.name} again`} className={`${ICON_BUTTON} hover:bg-textPrimary/[0.06] hover:text-textPrimary`}>
            <ArrowClockwise size={13} weight="bold" aria-hidden />
          </button>
        </Tooltip>
      )}
      <Tooltip content={language.state === 'downloading' ? 'Stop' : 'Remove from this device'} side="top">
        <button
          type="button"
          disabled={removing}
          onClick={() => void remove()}
          aria-label={language.state === 'downloading' ? `Stop downloading ${language.name}` : `Remove ${language.name}`}
          className={`${ICON_BUTTON} hover:bg-error/15 hover:text-error`}
        >
          {language.state === 'downloading' ? <X size={13} weight="bold" aria-hidden /> : <Trash size={13} weight="bold" aria-hidden />}
        </button>
      </Tooltip>
    </li>
  );
}

function DeviceLanguages() {
  const languages = useChatTranslationStore((s) => s.languages);
  const here = languages.filter((l) => l.state !== 'removed').sort((a, b) => a.name.localeCompare(b.name));
  if (here.length === 0) {
    return <p className="mt-2.5 text-[12px] text-textMuted">None yet.</p>;
  }
  return (
    <ul className="mt-2.5 divide-y divide-borderSubtle overflow-hidden rounded-lg border border-borderSubtle bg-surface/40">
      {here.map((language) => (
        <LanguageRow key={language.code} language={language} />
      ))}
    </ul>
  );
}

export default function ChatTranslationSettings() {
  const settings = useAppStore((s) => s.settings);
  const resetFor = useSettingReset();
  const cfg: ChatTranslationSettingsShape = {
    ...DEFAULT_CHAT_TRANSLATION,
    ...(settings.chat_translation ?? {}),
  };
  const resolvedTarget = useChatTranslationStore((s) => s.resolvedTarget);

  useEffect(() => {
    void refreshLanguages();
  }, [cfg.target_language]);

  const updateFields = (patch: Partial<ChatTranslationSettingsShape>) => {
    void setSettingsFields(fieldsIn('chat_translation', patch as Record<string, unknown>)).catch(() => {
      useAppStore.getState().addToast('Could not save translation setting', 'error');
    });
  };

  const handleRemoveChannel = (ch: string) => {
    void invoke('toggle_channel_auto_translate', {
      channel: ch,
      enabled: false,
    }).catch(() => {
      useAppStore.getState().addToast('Could not update auto-translate channels', 'error');
    });
  };

  return (
    <SettingsSection
      id={sectionIdFromLabel('Chat Translation')}
      label="Chat Translation"
      description="Read chat in your language. Emotes, mentions and links stay as they are."
    >
      <SettingsRow
        title="Show Translate action on messages"
        onReset={resetFor(['chat_translation.show_translate_button', true])}
        description="Adds Translate to each message, for the times you only need one."
        control={
          <Toggle
            enabled={cfg.show_translate_button}
            onChange={() => updateFields({ show_translate_button: !cfg.show_translate_button })}
          />
        }
      />

      <SettingsRow
        title="Target language"
        onReset={resetFor(['chat_translation.target_language', 'auto'])}
        description={
          cfg.target_language === 'auto' && resolvedTarget
            ? `The language you read chat in. Auto is ${targetName(resolvedTarget)} on this device.`
            : 'The language you read chat in.'
        }
        control={
          <div className="flex w-56 justify-end">
            <Dropdown
              value={cfg.target_language}
              options={LANGUAGE_DROPDOWN_OPTIONS}
              onChange={(value) => updateFields({ target_language: value })}
            />
          </div>
        }
      />

      <SettingsRow
        title="Auto-translate all chats"
        onReset={resetFor(
          ['chat_translation.auto_translate_global', false],
          ['chat_translation.auto_translate_channels', []],
        )}
        description="Translates new messages in every chat you open. To translate only one chat, turn it on from that chat's menu."
        control={
          <Toggle
            enabled={cfg.auto_translate_global}
            onChange={() => updateFields({ auto_translate_global: !cfg.auto_translate_global })}
          />
        }
      >
        {cfg.auto_translate_channels.length > 0 && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-medium text-textMuted">Chats you turned on:</span>
            {cfg.auto_translate_channels.map((ch) => (
              <button
                key={ch}
                type="button"
                onClick={() => handleRemoveChannel(ch)}
                aria-label={`Remove ${channelDisplayName(ch)} from auto-translate`}
                className="inline-flex items-center gap-1 rounded-full border border-borderSubtle bg-surface/70 px-2 py-0.5 text-[11px] font-medium text-textSecondary transition-colors hover:border-error/40 hover:text-textPrimary"
              >
                <span>{channelDisplayName(ch)}</span>
                <X size={10} weight="bold" aria-hidden />
              </button>
            ))}
          </div>
        )}
      </SettingsRow>

      <SettingsRow
        title="Languages on this device"
        description="Messages are translated on this device and never sent anywhere. Each language downloads once, the first time you need it, and then works offline."
      >
        <DeviceLanguages />
      </SettingsRow>
    </SettingsSection>
  );
}
