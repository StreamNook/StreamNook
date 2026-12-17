import { useEffect, useMemo, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { ArrowClockwise, Trash, X } from 'phosphor-react';
import { useAppStore } from '../../stores/AppStore';
import { refreshLanguages, useChatTranslationStore, type TranslationLanguage } from '../../stores/chatTranslationStore';
import type { ChatTranslationSettings as ChatTranslationSettingsShape } from '../../types';
import { BLENDED_AUTO_TRANSLATE_KEY, TARGET_LANGUAGE_OPTIONS, languageName } from '../../utils/chatTranslation';
import { fieldsIn, setSettingsFields } from '../../utils/settingsFields';
import { languageProblem, languageSize } from '../../utils/translationCopy';
import { useT, t as translate, type TranslateFn } from '../../i18n';
import { useFormat } from '../../i18n/format';
import { Dropdown } from '../ui/Dropdown';
import { Toggle } from '../ui/Toggle';
import { Tooltip } from '../ui/Tooltip';
import { LanguagePicker } from './LanguagePicker';
import { SegmentedSelect, SettingsRow, SettingsSection } from './_primitives';
import { sectionIdFromLabel } from './sectionId';
import { useSettingReset } from './settingReset';

const DEFAULT_CHAT_TRANSLATION: Required<ChatTranslationSettingsShape> = {
  target_language: 'en',
  auto_translate_global: false,
  auto_translate_channels: [],
  auto_translate_from: 'every',
  auto_translate_languages: [],
  show_translate_button: true,
};

function channelDisplayName(key: string, t: TranslateFn): string {
  if (key === BLENDED_AUTO_TRANSLATE_KEY) return t('chat-translation-settings-blended-chat');
  return key;
}

const CHIP =
  'inline-flex h-7 items-center gap-1.5 rounded-full border border-borderSubtle bg-surface/70 px-2.5 text-[11.5px] font-medium text-textSecondary transition-colors hover:border-error/40 hover:text-textPrimary';

function getLanguage(language: { code: string; name: string }) {
  void invoke('get_translation_language', { code: language.code }).catch(() => {
    useAppStore.getState().addToast(translate('chat-translation-settings-get-failed', { name: language.name }), 'error');
  });
}

const FROM_OPTIONS = [
  { value: 'every' as const, labelKey: 'settings-opt-every-language' },
  { value: 'only' as const, labelKey: 'settings-opt-only-some' },
  { value: 'except' as const, labelKey: 'settings-opt-all-except' },
];

const ICON_BUTTON =
  'inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-textSecondary transition-colors disabled:opacity-45';

function LanguageRow({ language }: { language: TranslationLanguage }) {
  const t = useT();
  const fmt = useFormat();
  const [removing, setRemoving] = useState(false);
  const failed = language.state === 'failed';
  const coming = language.state === 'downloading';
  const detail =
    coming
      ? t('chat-translation-settings-downloading', { percent: language.percent })
      : failed
        ? languageProblem(language, t)
        : languageSize(language.bytes, t, fmt);

  const remove = async () => {
    setRemoving(true);
    try {
      await invoke(coming ? 'stop_translation_language' : 'remove_translation_language', { code: language.code });
    } catch {
      useAppStore
        .getState()
        .addToast(
          translate(coming ? 'chat-translation-settings-stop-failed' : 'chat-translation-settings-remove-failed', {
            name: language.name,
          }),
          'error',
        );
    }
    setRemoving(false);
  };
  return (
    <li data-translation-language={language.code} className="flex min-h-9 items-center gap-2 py-1 pl-3 pr-1.5">
      <div className="min-w-0 flex-1">
        <span className="text-[12.5px] font-medium text-textPrimary">{language.name}</span>
        <span
          className={`text-textSecondary ${failed ? 'block text-[11px]' : 'ml-2 text-[11.5px]'} ${coming ? 'tabular-nums' : ''}`}
        >
          {detail}
        </span>
      </div>
      {failed && (
        <Tooltip content={t('common-try-again')} side="top">
          <button type="button" onClick={() => getLanguage(language)} aria-label={t('chat-translation-settings-download-again', { name: language.name })} className={`${ICON_BUTTON} hover:bg-textPrimary/[0.06] hover:text-textPrimary`}>
            <ArrowClockwise size={13} weight="bold" aria-hidden />
          </button>
        </Tooltip>
      )}
      <Tooltip content={coming ? t('common-stop') : t('chat-translation-settings-remove-from-device')} side="top">
        <button
          type="button"
          disabled={removing}
          onClick={() => void remove()}
          aria-label={
            coming
              ? t('chat-translation-settings-stop-downloading', { name: language.name })
              : t('chat-translation-settings-remove-language', { name: language.name })
          }
          className={`${ICON_BUTTON} hover:bg-error/15 hover:text-error`}
        >
          {coming ? <X size={13} weight="bold" aria-hidden /> : <Trash size={13} weight="bold" aria-hidden />}
        </button>
      </Tooltip>
    </li>
  );
}

function DeviceLanguages() {
  const t = useT();
  const fmt = useFormat();
  const languages = useChatTranslationStore((s) => s.languages);
  const offered = useChatTranslationStore((s) => s.offered);
  const here = languages.filter((l) => l.state !== 'removed').sort((a, b) => a.name.localeCompare(b.name));
  return (
    <div className="mt-2.5 space-y-2.5">
      {here.length > 0 && (
        <ul className="divide-y divide-borderSubtle overflow-hidden rounded-lg border border-borderSubtle bg-surface/40">
          {here.map((language) => (
            <LanguageRow key={language.code} language={language} />
          ))}
        </ul>
      )}
      <LanguagePicker languages={offered} added={here.map((l) => l.code)} onPick={getLanguage} detail={(l) => languageSize(l.bytes, t, fmt)} />
    </div>
  );
}

function PickedLanguages({ picked, onChange }: { picked: string[]; onChange: (next: string[]) => void }) {
  const t = useT();
  const offered = useChatTranslationStore((s) => s.offered);
  const nameOf = (code: string) => offered.find((l) => l.code === code)?.name ?? languageName(code, t);
  return (
    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
      {picked.map((code) => (
        <button
          key={code}
          type="button"
          data-translation-picked={code}
          onClick={() => onChange(picked.filter((held) => held !== code))}
          aria-label={t('chat-translation-settings-take-out', { name: nameOf(code) })}
          className={CHIP}
        >
          <span>{nameOf(code)}</span>
          <X size={10} weight="bold" aria-hidden />
        </button>
      ))}
      <LanguagePicker
        languages={offered}
        added={picked}
        onPick={(language) => onChange([...picked, language.code])}
      />
    </div>
  );
}

export default function ChatTranslationSettings() {
  const t = useT();
  const languageDropdownOptions = useMemo(
    () => TARGET_LANGUAGE_OPTIONS.map((opt) => ({ value: opt.code, label: t(opt.labelKey) })),
    [t],
  );
  const settings = useAppStore((s) => s.settings);
  const resetFor = useSettingReset();
  const cfg: Required<ChatTranslationSettingsShape> = {
    ...DEFAULT_CHAT_TRANSLATION,
    ...(settings.chat_translation ?? {}),
  };
  const resolvedTarget = useChatTranslationStore((s) => s.resolvedTarget);

  useEffect(() => {
    void refreshLanguages();
  }, [cfg.target_language]);

  const updateFields = (patch: Partial<ChatTranslationSettingsShape>) => {
    void setSettingsFields(fieldsIn('chat_translation', patch as Record<string, unknown>)).catch(() => {
      useAppStore.getState().addToast(translate('chat-translation-settings-save-failed'), 'error');
    });
  };

  const handleRemoveChannel = (ch: string) => {
    void invoke('toggle_channel_auto_translate', {
      channel: ch,
      enabled: false,
    }).catch(() => {
      useAppStore.getState().addToast(translate('chat-translation-settings-channels-failed'), 'error');
    });
  };

  return (
    <SettingsSection
      id={sectionIdFromLabel('Chat Translation')}
      label="Chat Translation"
      description="Read chat in your language. Emotes, mentions and links stay as they are."
    >
      <SettingsRow
        title="Translate into"
        onReset={resetFor(['chat_translation.target_language', 'en'])}
        description={
          cfg.target_language === 'auto' && resolvedTarget
            ? t('chat-translation-settings-target-device', { name: languageName(resolvedTarget, t) })
            : 'The language you read chat in.'
        }
        control={
          <div className="flex w-56 justify-end">
            <Dropdown
              value={cfg.target_language}
              options={languageDropdownOptions}
              onChange={(value) => updateFields({ target_language: value })}
            />
          </div>
        }
      />

      <SettingsRow
        title="Translate every chat"
        onReset={resetFor(
          ['chat_translation.auto_translate_global', false],
          ['chat_translation.auto_translate_channels', []],
        )}
        description="Off until you want it. To translate one chat only, use Translate this chat in that chat's menu."
        control={
          <Toggle
            enabled={cfg.auto_translate_global}
            onChange={() => updateFields({ auto_translate_global: !cfg.auto_translate_global })}
          />
        }
      >
        {cfg.auto_translate_channels.length > 0 && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            <span className="text-[11.5px] text-textSecondary">{t('chat-translation-settings-chats-on')}</span>
            {cfg.auto_translate_channels.map((ch) => (
              <button
                key={ch}
                type="button"
                onClick={() => handleRemoveChannel(ch)}
                aria-label={t('chat-translation-settings-stop-translating', { name: channelDisplayName(ch, t) })}
                className={CHIP}
              >
                <span>{channelDisplayName(ch, t)}</span>
                <X size={10} weight="bold" aria-hidden />
              </button>
            ))}
          </div>
        )}
      </SettingsRow>

      <SettingsRow
        title="Translate from"
        onReset={resetFor(
          ['chat_translation.auto_translate_from', 'every'],
          ['chat_translation.auto_translate_languages', []],
        )}
        description={
          cfg.auto_translate_from === 'only'
            ? 'Chats you translate only change messages in the languages you add here.'
            : cfg.auto_translate_from === 'except'
              ? 'For languages you already read. Chats you translate leave them as they are.'
              : 'Chats you translate change every message that is not in your language.'
        }
        control={
          <SegmentedSelect
            value={cfg.auto_translate_from}
            options={FROM_OPTIONS.map((o) => ({ value: o.value, label: t(o.labelKey) }))}
            onChange={(value) => updateFields({ auto_translate_from: value })}
          />
        }
      >
        {cfg.auto_translate_from !== 'every' && (
          <PickedLanguages
            picked={cfg.auto_translate_languages}
            onChange={(next) => updateFields({ auto_translate_languages: next })}
          />
        )}
      </SettingsRow>

      <SettingsRow
        title="Show Translate on messages"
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
        title="Languages on this device"
        description="Everything is translated on this device and never sent anywhere. A language downloads the first time you need it, or add it here ahead of time."
      >
        <DeviceLanguages />
      </SettingsRow>
    </SettingsSection>
  );
}
