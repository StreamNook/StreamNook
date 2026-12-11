import { useEffect, useMemo, useRef } from 'react';
import type { EmoteSet } from '../services/emoteService';
import type { BackendChatMessage } from '../services/twitchChat';
import { useAppStore } from '../stores/AppStore';
import { useChatTranslationStore } from '../stores/chatTranslationStore';
import {
  BLENDED_AUTO_TRANSLATE_KEY,
  buildTranslatableSegments,
  extractTranslatableTextSpans,
  isTranslatableMessage,
  normalizeAutoTranslateKey,
  resolveTranslationId,
} from '../utils/chatTranslation';

const MAX_AUTO_AGE_MS = 15_000;

function messageAgeMs(message: BackendChatMessage, nowMs: number): number | null {
  const raw = message.tags?.['tmi-sent-ts'] ?? message.timestamp;
  if (!raw) return null;
  const num = Number(raw);
  if (Number.isFinite(num) && num > 0) {
    const ms = num < 1e12 ? num * 1000 : num;
    return nowMs - ms;
  }
  const parsed = Date.parse(raw);
  return Number.isFinite(parsed) ? nowMs - parsed : null;
}

function rowChannelAutoKey(message: BackendChatMessage): string | null {
  const raw = message.channel;
  if (!raw) return null;
  return normalizeAutoTranslateKey(raw);
}

export interface UseAutoTranslateFeedOptions {
  messages: readonly (BackendChatMessage | string)[];
  channelKey: string | null | undefined;
  emotes?: EmoteSet | null;
  isBlended?: boolean;
  disabled?: boolean;
}

export function useAutoTranslateFeed({
  messages,
  channelKey,
  emotes,
  isBlended = false,
  disabled = false,
}: UseAutoTranslateFeedOptions): void {
  const chatTranslation = useAppStore((s) => s.settings.chat_translation);
  const autoGlobal = chatTranslation?.auto_translate_global === true;
  const autoChannelsRaw = chatTranslation?.auto_translate_channels;
  const targetLanguage = chatTranslation?.target_language ?? 'auto';

  const normalizedKey = isBlended
    ? BLENDED_AUTO_TRANSLATE_KEY
    : normalizeAutoTranslateKey(channelKey);

  const normalizedChannels = useMemo(
    () =>
      (autoChannelsRaw ?? [])
        .map((ch) => normalizeAutoTranslateKey(ch))
        .filter((ch): ch is string => ch !== null),
    [autoChannelsRaw],
  );

  const paneEnabled =
    !disabled &&
    (autoGlobal ||
      (normalizedKey !== null && normalizedChannels.includes(normalizedKey)) ||
      (isBlended && normalizedChannels.length > 0));

  const cursorRef = useRef<{ channelKey: string | null; enabled: boolean; lastId: string | null }>({
    channelKey: null,
    enabled: false,
    lastId: null,
  });

  useEffect(() => {
    const last = messages[messages.length - 1];
    const tailId = last && typeof last !== 'string' ? resolveTranslationId(last, last.tags?.id) : null;
    const prev = cursorRef.current;

    if (!paneEnabled) {
      cursorRef.current = { channelKey: normalizedKey, enabled: false, lastId: tailId };
      return;
    }

    if (prev.channelKey !== normalizedKey || !prev.enabled) {
      cursorRef.current = { channelKey: normalizedKey, enabled: true, lastId: tailId };
      return;
    }

    if (tailId === prev.lastId) return;

    const toTranslate: BackendChatMessage[] = [];
    const nowMs = Date.now();

    for (let i = messages.length - 1; i >= 0; i--) {
      const m = messages[i];
      if (typeof m === 'string') continue;
      const id = resolveTranslationId(m, m.tags?.id);
      if (prev.lastId !== null && id === prev.lastId) break;
      if (!id) continue;
      if (m.metadata?.from_backfill) continue;
      if (m.tags?.historical === '1') continue;
      if (m.metadata?.is_own) continue;
      if (m.own_optimistic) continue;
      if (!isTranslatableMessage(m)) continue;

      const age = messageAgeMs(m, nowMs);
      if (age !== null && age > MAX_AUTO_AGE_MS) continue;

      if (isBlended && !autoGlobal) {
        const blendedOn = normalizedChannels.includes(BLENDED_AUTO_TRANSLATE_KEY);
        const rowKey = rowChannelAutoKey(m);
        if (!blendedOn && (!rowKey || !normalizedChannels.includes(rowKey))) {
          continue;
        }
      }

      toTranslate.push(m);
    }

    cursorRef.current = { channelKey: normalizedKey, enabled: true, lastId: tailId };

    if (toTranslate.length === 0) return;

    const store = useChatTranslationStore.getState();
    for (let i = toTranslate.length - 1; i >= 0; i--) {
      const m = toTranslate[i];
      const id = resolveTranslationId(m, m.tags?.id);
      if (!id) continue;
      const segments = buildTranslatableSegments(m, emotes);
      const { textSpans } = extractTranslatableTextSpans(segments);
      if (textSpans.length === 0) continue;
      void store.translateMessage(id, textSpans, {
        targetLanguage,
        isAuto: true,
      });
    }
  }, [messages, normalizedKey, paneEnabled, autoGlobal, normalizedChannels, emotes, isBlended, targetLanguage]);
}
