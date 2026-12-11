import { create } from 'zustand';
import { invoke } from '@tauri-apps/api/core';

export interface TranslateResponse {
  translated_spans: string[];
  detected_lang: string;
  target_lang: string;
  status: 'translated' | 'same_language' | 'skipped' | 'rate_limited';
  retry_after_secs?: number | null;
}

export interface MessageTranslationEntry {
  status: 'loading' | 'translated' | 'same_language' | 'error';
  translatedSpans: string[];
  detectedLang: string;
  targetLang: string;
  showOriginal: boolean;
  error?: string;
}

export const EMPTY_TRANSLATION: MessageTranslationEntry | null = null;

const MAX_ENTRIES = 600;

let rateLimitTimer: ReturnType<typeof setTimeout> | null = null;

function clearRateLimitTimer() {
  if (rateLimitTimer !== null) {
    clearTimeout(rateLimitTimer);
    rateLimitTimer = null;
  }
}

function setBoundedEntry(
  prev: Map<string, MessageTranslationEntry>,
  id: string,
  entry: MessageTranslationEntry,
): Map<string, MessageTranslationEntry> {
  const next = new Map(prev);
  if (next.has(id)) {
    next.delete(id);
  }
  next.set(id, entry);
  while (next.size > MAX_ENTRIES) {
    const oldest = next.keys().next().value;
    if (oldest === undefined) break;
    next.delete(oldest);
  }
  return next;
}

export interface ChatTranslationState {
  entries: Map<string, MessageTranslationEntry>;
  rateLimitedUntilMs: number;
  translateMessage: (
    id: string,
    textSpans: string[],
    options?: { targetLanguage?: string | null; isAuto?: boolean },
  ) => Promise<void>;
  toggleShowOriginal: (id: string) => void;
  clearTranslation: (id: string) => void;
  dismissRateLimit: () => void;
  resetAll: () => void;
}

export const useChatTranslationStore = create<ChatTranslationState>((set, get) => ({
  entries: new Map(),
  rateLimitedUntilMs: 0,

  translateMessage: async (id, textSpans, options) => {
    const isAuto = options?.isAuto === true;
    if (!id || textSpans.length === 0) return;

    const existing = get().entries.get(id);
    if (existing) {
      if (existing.status === 'loading') return;
      if (existing.status === 'translated') {
        if (!isAuto && existing.showOriginal) {
          set((s) => ({
            entries: setBoundedEntry(s.entries, id, { ...existing, showOriginal: false }),
          }));
        }
        return;
      }
      if (isAuto && existing.status === 'same_language') return;
    }

    if (!isAuto) {
      set((s) => ({
        entries: setBoundedEntry(s.entries, id, {
          status: 'loading',
          translatedSpans: [],
          detectedLang: '',
          targetLang: options?.targetLanguage ?? '',
          showOriginal: false,
        }),
      }));
    }

    try {
      const response = await invoke<TranslateResponse>('translate_chat_message', {
        request: {
          text_spans: textSpans,
          target_language: options?.targetLanguage ?? null,
          is_auto: isAuto,
        },
      });

      if (response.status === 'rate_limited') {
        const secs = Math.max(1, response.retry_after_secs ?? 15);
        const until = Date.now() + secs * 1000;
        clearRateLimitTimer();
        rateLimitTimer = setTimeout(() => {
          rateLimitTimer = null;
          useChatTranslationStore.setState({ rateLimitedUntilMs: 0 });
        }, secs * 1000);
        set((s) => {
          const nextEntries = new Map(s.entries);
          if (isAuto) {
            nextEntries.delete(id);
          } else {
            nextEntries.set(id, {
              status: 'error',
              translatedSpans: [],
              detectedLang: '',
              targetLang: response.target_lang,
              showOriginal: true,
              error: `Rate limited. Try again in ${secs}s.`,
            });
          }
          return {
            entries: nextEntries,
            rateLimitedUntilMs: until,
          };
        });
        return;
      }

      if (response.status === 'skipped') {
        set((s) => {
          if (!s.entries.has(id)) return s;
          const next = new Map(s.entries);
          next.delete(id);
          return { entries: next };
        });
        return;
      }

      if (response.status === 'same_language') {
        if (isAuto) {
          set((s) => ({
            entries: setBoundedEntry(s.entries, id, {
              status: 'same_language',
              translatedSpans: response.translated_spans,
              detectedLang: response.detected_lang,
              targetLang: response.target_lang,
              showOriginal: true,
            }),
          }));
        } else {
          set((s) => ({
            entries: setBoundedEntry(s.entries, id, {
              status: 'same_language',
              translatedSpans: response.translated_spans,
              detectedLang: response.detected_lang,
              targetLang: response.target_lang,
              showOriginal: true,
            }),
          }));
        }
        return;
      }

      set((s) => ({
        entries: setBoundedEntry(s.entries, id, {
          status: 'translated',
          translatedSpans: response.translated_spans,
          detectedLang: response.detected_lang,
          targetLang: response.target_lang,
          showOriginal: false,
        }),
      }));
    } catch (err) {
      const message = typeof err === 'string' ? err : err instanceof Error ? err.message : 'Translation failed.';
      set((s) => {
        if (isAuto) {
          if (!s.entries.has(id)) return s;
          const next = new Map(s.entries);
          next.delete(id);
          return { entries: next };
        }
        return {
          entries: setBoundedEntry(s.entries, id, {
            status: 'error',
            translatedSpans: [],
            detectedLang: '',
            targetLang: options?.targetLanguage ?? '',
            showOriginal: true,
            error: message,
          }),
        };
      });
    }
  },

  toggleShowOriginal: (id) => {
    set((s) => {
      const existing = s.entries.get(id);
      if (!existing || existing.status !== 'translated') return s;
      return {
        entries: setBoundedEntry(s.entries, id, {
          ...existing,
          showOriginal: !existing.showOriginal,
        }),
      };
    });
  },

  clearTranslation: (id) => {
    set((s) => {
      if (!s.entries.has(id)) return s;
      const next = new Map(s.entries);
      next.delete(id);
      return { entries: next };
    });
  },

  dismissRateLimit: () => {
    clearRateLimitTimer();
    set({ rateLimitedUntilMs: 0 });
  },

  resetAll: () => {
    clearRateLimitTimer();
    set({ entries: new Map(), rateLimitedUntilMs: 0 });
  },
}));

export function useMessageTranslation(id: string | null | undefined): MessageTranslationEntry | null {
  return useChatTranslationStore((s) => (id ? s.entries.get(id) ?? EMPTY_TRANSLATION : EMPTY_TRANSLATION));
}
