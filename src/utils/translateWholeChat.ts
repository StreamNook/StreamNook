// Turning translation on or off for one whole chat, and offering it to someone who keeps
// translating that chat one message at a time.
import { invoke } from '@tauri-apps/api/core';
import { t as translate, useT } from '../i18n';
import { useFormat } from '../i18n/format';
import { useAppStore } from '../stores/AppStore';
import { useChatTranslationStore } from '../stores/chatTranslationStore';
import { isChannelAutoTranslateEnabled, languageName, normalizeAutoTranslateKey } from './chatTranslation';
import { setSettingsFields } from './settingsFields';

const OFFER_AFTER = 2;
const asked = new Map<string, number>();

export function translateWholeChat(channel: string, on: boolean): void {
  const key = normalizeAutoTranslateKey(channel);
  if (!key) return;
  void invoke('toggle_channel_auto_translate', { channel: key, enabled: on }).catch(() => {
    useAppStore.getState().addToast(translate('translate-whole-chat-change-failed'), 'error');
  });
}

export function stopTranslatingEveryChat(): void {
  void setSettingsFields({ 'chat_translation.auto_translate_global': false }).catch(() => {
    useAppStore.getState().addToast(translate('translate-whole-chat-turn-off-failed'), 'error');
  });
}

/** The language chats are translated into, in words. Empty until the device's own is known. */
export function useTargetName(): string {
  const t = useT();
  const picked = useAppStore((s) => s.settings.chat_translation?.target_language ?? 'en');
  const resolved = useChatTranslationStore((s) => s.resolvedTarget);
  return picked === 'auto' ? (resolved ? languageName(resolved, t) : '') : languageName(picked, t);
}

/** Which languages get translated, in words. */
export function useSourceNames(): string {
  const t = useT();
  const fmt = useFormat();
  const from = useAppStore((s) => s.settings.chat_translation?.auto_translate_from ?? 'every');
  const picked = useAppStore((s) => s.settings.chat_translation?.auto_translate_languages);
  const offered = useChatTranslationStore((s) => s.offered);
  if (from === 'every' || !picked?.length) return t('translate-whole-chat-every-language');
  const names = picked.map((code) => offered.find((l) => l.code === code)?.name ?? languageName(code, t));
  const shown = names.length > 2 ? t('translate-whole-chat-language-count', { count: names.length }) : fmt.list(names);
  return from === 'only' ? shown : t('translate-whole-chat-all-except', { languages: shown });
}

/** After the second message someone translates by hand in a chat, offers the whole chat once. */
export function noteTranslatedByHand(channel: string): void {
  const key = normalizeAutoTranslateKey(channel);
  if (!key || isChannelAutoTranslateEnabled(useAppStore.getState().settings.chat_translation, key)) return;
  const times = (asked.get(key) ?? 0) + 1;
  asked.set(key, times);
  if (times !== OFFER_AFTER) return;
  useAppStore.getState().addToast(translate('translate-whole-chat-offer-toast'), 'info', {
    label: translate('translate-whole-chat-offer-action'),
    onClick: () => translateWholeChat(key, true),
  });
}
