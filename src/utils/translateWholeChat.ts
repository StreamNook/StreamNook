// Turning translation on or off for one whole chat, and offering it to someone who keeps
// translating that chat one message at a time.
import { invoke } from '@tauri-apps/api/core';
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
    useAppStore.getState().addToast("Couldn't change translation for this chat", 'error');
  });
}

export function stopTranslatingEveryChat(): void {
  void setSettingsFields({ 'chat_translation.auto_translate_global': false }).catch(() => {
    useAppStore.getState().addToast("Couldn't turn off translation", 'error');
  });
}

/** The language chats are translated into, in words. Empty until the device's own is known. */
export function useTargetName(): string {
  const picked = useAppStore((s) => s.settings.chat_translation?.target_language ?? 'en');
  const resolved = useChatTranslationStore((s) => s.resolvedTarget);
  return picked === 'auto' ? (resolved ? languageName(resolved) : '') : languageName(picked);
}

/** Which languages get translated, in words. */
export function useSourceNames(): string {
  const from = useAppStore((s) => s.settings.chat_translation?.auto_translate_from ?? 'every');
  const picked = useAppStore((s) => s.settings.chat_translation?.auto_translate_languages);
  const offered = useChatTranslationStore((s) => s.offered);
  if (from === 'every' || !picked?.length) return 'Every language';
  const names = picked.map((code) => offered.find((l) => l.code === code)?.name ?? languageName(code));
  const shown = names.length > 2 ? `${names.length} languages` : names.join(' and ');
  return from === 'only' ? shown : `All except ${shown}`;
}

/** After the second message someone translates by hand in a chat, offers the whole chat once. */
export function noteTranslatedByHand(channel: string): void {
  const key = normalizeAutoTranslateKey(channel);
  if (!key || isChannelAutoTranslateEnabled(useAppStore.getState().settings.chat_translation, key)) return;
  const times = (asked.get(key) ?? 0) + 1;
  asked.set(key, times);
  if (times !== OFFER_AFTER) return;
  useAppStore.getState().addToast('Translate everything in this chat?', 'info', {
    label: 'Translate chat',
    onClick: () => translateWholeChat(key, true),
  });
}
