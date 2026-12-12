import { useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { Check, Eye, EyeSlash, Key, Trash, X } from 'phosphor-react';
import { useAppStore } from '../../stores/AppStore';
import { useChatTranslationStore } from '../../stores/chatTranslationStore';
import type { ChatTranslationEngine, ChatTranslationSettings as ChatTranslationSettingsShape } from '../../types';
import { BLENDED_AUTO_TRANSLATE_KEY, TARGET_LANGUAGE_OPTIONS, langLabel } from '../../utils/chatTranslation';
import { fieldsIn, setSettingsFields } from '../../utils/settingsFields';
import { Dropdown } from '../ui/Dropdown';
import { Toggle } from '../ui/Toggle';
import { SettingsRow, SettingsSection } from './_primitives';
import { sectionIdFromLabel } from './sectionId';
import { thenRun, useSettingReset } from './settingReset';

interface TranslationProviderStatus {
  has_deepl_key: boolean;
  has_libre_key: boolean;
  resolved_target_lang: string;
  rate_limited_secs: number;
}

const DEFAULT_CHAT_TRANSLATION: ChatTranslationSettingsShape = {
  target_language: 'auto',
  engine: 'google_gtx',
  custom_endpoint: '',
  auto_translate_global: false,
  auto_translate_channels: [],
  show_translate_button: true,
};

const ENGINE_OPTIONS: { value: ChatTranslationEngine; label: string }[] = [
  { value: 'google_gtx', label: 'Google Translate (Built-in)' },
  { value: 'deepl', label: 'DeepL (API key)' },
  { value: 'libretranslate', label: 'LibreTranslate (Self-hosted)' },
];

const LANGUAGE_DROPDOWN_OPTIONS = TARGET_LANGUAGE_OPTIONS.map((opt) => ({
  value: opt.code,
  label: opt.label,
}));

function channelDisplayName(key: string): string {
  if (key === BLENDED_AUTO_TRANSLATE_KEY) return 'Blended chat';
  return key;
}

export default function ChatTranslationSettings() {
  const settings = useAppStore((s) => s.settings);
  const resetFor = useSettingReset();
  const cfg: ChatTranslationSettingsShape = {
    ...DEFAULT_CHAT_TRANSLATION,
    ...(settings.chat_translation ?? {}),
  };

  const [status, setStatus] = useState<TranslationProviderStatus | null>(null);
  const [endpointDraft, setEndpointDraft] = useState<{ base: string; value: string } | null>(null);
  const [apiKeyDraft, setApiKeyDraft] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [savingKey, setSavingKey] = useState(false);

  const displayedEndpoint =
    endpointDraft && endpointDraft.base === cfg.custom_endpoint
      ? endpointDraft.value
      : cfg.custom_endpoint;

  useEffect(() => {
    let active = true;
    void invoke<TranslationProviderStatus>('get_translation_provider_status')
      .then((res) => {
        if (active && res) setStatus(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [cfg.target_language, cfg.engine]);

  const updateFields = (patch: Partial<ChatTranslationSettingsShape>) => {
    void setSettingsFields(fieldsIn('chat_translation', patch as Record<string, unknown>)).catch(
      () => {
        useAppStore.getState().addToast('Could not save translation setting', 'error');
      },
    );
    if ('target_language' in patch || 'engine' in patch || 'custom_endpoint' in patch) {
      useChatTranslationStore.getState().resetAll();
    }
  };

  const handleSaveApiKey = async (provider: 'deepl' | 'libretranslate') => {
    const trimmed = apiKeyDraft.trim();
    if (!trimmed) return;
    setSavingKey(true);
    try {
      const saved = await invoke<boolean>('set_translation_api_key', {
        provider,
        apiKey: trimmed,
      });
      setApiKeyDraft('');
      setStatus((prev) => ({
        has_deepl_key: provider === 'deepl' ? saved : (prev?.has_deepl_key ?? false),
        has_libre_key: provider === 'libretranslate' ? saved : (prev?.has_libre_key ?? false),
        resolved_target_lang: prev?.resolved_target_lang ?? '',
        rate_limited_secs: prev?.rate_limited_secs ?? 0,
      }));
      useAppStore.getState().addToast('Saved translation API key', 'success');
    } catch {
      useAppStore.getState().addToast('Could not save translation API key', 'error');
    } finally {
      setSavingKey(false);
    }
  };

  const handleClearApiKey = async (provider: 'deepl' | 'libretranslate') => {
    setSavingKey(true);
    try {
      await invoke<boolean>('set_translation_api_key', {
        provider,
        apiKey: '',
      });
      setApiKeyDraft('');
      setStatus((prev) => ({
        has_deepl_key: provider === 'deepl' ? false : (prev?.has_deepl_key ?? false),
        has_libre_key: provider === 'libretranslate' ? false : (prev?.has_libre_key ?? false),
        resolved_target_lang: prev?.resolved_target_lang ?? '',
        rate_limited_secs: prev?.rate_limited_secs ?? 0,
      }));
      useAppStore.getState().addToast('Removed translation API key', 'info');
    } catch {
      useAppStore.getState().addToast('Could not remove translation API key', 'error');
    } finally {
      setSavingKey(false);
    }
  };

  const handleRemoveChannel = (ch: string) => {
    void invoke('toggle_channel_auto_translate', {
      channel: ch,
      enabled: false,
    }).catch(() => {
      useAppStore.getState().addToast('Could not update auto-translate channels', 'error');
    });
  };

  const activeByoProvider: 'deepl' | 'libretranslate' | null =
    cfg.engine === 'deepl'
      ? 'deepl'
      : cfg.engine === 'libretranslate'
        ? 'libretranslate'
        : null;
  const activeKeyStored =
    activeByoProvider === 'deepl'
      ? status?.has_deepl_key === true
      : activeByoProvider === 'libretranslate'
        ? status?.has_libre_key === true
        : false;

  const resolvedNote =
    cfg.target_language === 'auto' && status?.resolved_target_lang
      ? `Currently resolving to ${langLabel(status.resolved_target_lang)}.`
      : null;

  return (
    <SettingsSection
      id={sectionIdFromLabel('Chat Translation')}
      label="Chat Translation"
      description="Translate individual chat messages on demand or turn on automatic translation while keeping emotes, mentions, and links intact."
    >
      <SettingsRow
        title="Show Translate action on messages"
        onReset={resetFor(['chat_translation.show_translate_button', true])}
        description="Offer a Translate action on incoming chat messages so you can translate individual lines without enabling auto-translate."
        control={
          <Toggle
            enabled={cfg.show_translate_button}
            onChange={() => updateFields({ show_translate_button: !cfg.show_translate_button })}
          />
        }
      />

      <SettingsRow
        title="Target language"
        onReset={thenRun(resetFor(['chat_translation.target_language', 'auto']), () => {
          useChatTranslationStore.getState().resetAll();
        })}
        description={
          resolvedNote
            ? `Language to translate chat messages into. ${resolvedNote}`
            : 'Language to translate chat messages into.'
        }
        control={
          <div className="w-56">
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
        description="Automatically translate newly arriving messages in every open chat. You can also toggle auto-translate per chat from each chat's menu."
        control={
          <Toggle
            enabled={cfg.auto_translate_global}
            onChange={() => updateFields({ auto_translate_global: !cfg.auto_translate_global })}
          />
        }
      >
        {cfg.auto_translate_channels.length > 0 && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-medium text-textMuted">Per-chat list:</span>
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
        title="Translation engine"
        onReset={thenRun(
          resetFor(
            ['chat_translation.engine', 'google_gtx'],
            ['chat_translation.custom_endpoint', ''],
          ),
          () => {
            useChatTranslationStore.getState().resetAll();
          },
        )}
        description="Each line you translate is sent from this device to the engine you pick. Google Translate works with no setup; DeepL takes your own key, and LibreTranslate runs on a server you choose."
        control={
          <div className="w-56">
            <Dropdown
              value={cfg.engine}
              options={ENGINE_OPTIONS}
              onChange={(value) => {
                setApiKeyDraft('');
                updateFields({ engine: value as ChatTranslationEngine });
              }}
            />
          </div>
        }
      >
        {cfg.engine === 'libretranslate' && (
          <div className="mt-3 flex flex-col gap-2 rounded-lg border border-borderSubtle bg-surface/40 p-3">
            <label
              htmlFor="chat-translation-endpoint"
              className="text-xs font-medium text-textPrimary"
            >
              LibreTranslate server URL
            </label>
            <div className="flex items-center gap-2">
              <input
                id="chat-translation-endpoint"
                type="url"
                value={displayedEndpoint}
                placeholder="https://translate.example.com or http://localhost:5000"
                onChange={(e) =>
                  setEndpointDraft({ base: cfg.custom_endpoint, value: e.target.value })
                }
                onKeyDown={(e) => {
                  if (e.key === 'Enter') e.currentTarget.blur();
                }}
                onBlur={() => {
                  const trimmed = displayedEndpoint.trim();
                  setEndpointDraft(null);
                  if (trimmed !== cfg.custom_endpoint) {
                    updateFields({ custom_endpoint: trimmed });
                  }
                }}
                className="h-8 flex-1 rounded-lg border border-borderSubtle bg-background px-2.5 text-xs text-textPrimary placeholder:text-textMuted focus:border-accent focus:outline-none"
              />
            </div>
            <p className="text-[11px] text-textMuted">
              HTTPS is required for remote servers. Plain HTTP is allowed only for localhost.
            </p>
          </div>
        )}

        {activeByoProvider && (
          <div className="mt-3 flex flex-col gap-2 rounded-lg border border-borderSubtle bg-surface/40 p-3">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="chat-translation-api-key"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-textPrimary"
              >
                <Key size={13} weight="bold" className="text-textSecondary" aria-hidden />
                <span>
                  {activeByoProvider === 'deepl'
                    ? 'DeepL API key'
                    : 'LibreTranslate API key (optional)'}
                </span>
              </label>
              {activeKeyStored && (
                <span className="inline-flex items-center gap-1 rounded-full border border-accent/35 bg-accent/[0.12] px-2 py-0.5 text-[10.5px] font-medium text-accent">
                  <Check size={10} weight="bold" aria-hidden />
                  <span>Stored securely</span>
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              <div className="relative flex-1">
                <input
                  id="chat-translation-api-key"
                  type={showKey ? 'text' : 'password'}
                  value={apiKeyDraft}
                  autoComplete="off"
                  spellCheck={false}
                  placeholder={
                    activeKeyStored
                      ? 'Enter a new key to replace the stored key'
                      : activeByoProvider === 'deepl'
                        ? 'Paste your DeepL API key'
                        : 'Paste your LibreTranslate API key'
                  }
                  onChange={(e) => setApiKeyDraft(e.target.value)}
                  className="h-8 w-full rounded-lg border border-borderSubtle bg-background pl-2.5 pr-8 text-xs text-textPrimary placeholder:text-textMuted focus:border-accent focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((prev) => !prev)}
                  aria-label={showKey ? 'Hide API key' : 'Show API key'}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-1 text-textSecondary transition-colors hover:text-textPrimary"
                >
                  {showKey ? <EyeSlash size={13} aria-hidden /> : <Eye size={13} aria-hidden />}
                </button>
              </div>
              <button
                type="button"
                disabled={savingKey || apiKeyDraft.trim().length === 0}
                onClick={() => void handleSaveApiKey(activeByoProvider)}
                className="h-8 shrink-0 rounded-lg border border-accent/40 bg-accent/15 px-3 text-xs font-medium text-accent transition-colors hover:bg-accent/25 disabled:cursor-not-allowed disabled:opacity-45"
              >
                Save key
              </button>
              {activeKeyStored && (
                <button
                  type="button"
                  disabled={savingKey}
                  onClick={() => void handleClearApiKey(activeByoProvider)}
                  aria-label="Remove stored API key"
                  className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-borderSubtle bg-surface/60 px-2.5 text-xs font-medium text-textSecondary transition-colors hover:border-error/40 hover:text-error disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Trash size={12} aria-hidden />
                  <span>Remove</span>
                </button>
              )}
            </div>
            <p className="text-[11px] text-textMuted">
              Encrypted locally in your OS credential store and never exported in settings backups.
            </p>
          </div>
        )}
      </SettingsRow>
    </SettingsSection>
  );
}
