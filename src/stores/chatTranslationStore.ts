// Translated chat lines in this window, and the languages on this device that Rust reports.
import { create } from 'zustand';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { useAppStore } from './AppStore';

export type TranslationReason =
  | 'unknown_language'
  | 'unsupported'
  | 'offline'
  | 'disk_full'
  | 'disk_refused'
  | 'bad_file'
  | 'engine'
  | 'cancelled';

export interface TranslationLine {
  id: string;
  text_spans: string[];
  channel: string;
}

export interface TranslationAnswer {
  id: string;
  status: 'translated' | 'same_language' | 'skipped' | 'failed';
  translated_spans: string[];
  detected_lang: string;
  target_lang: string;
  reason?: TranslationReason;
  /** The language `reason` is about, which is not always the one the line is in. */
  problem_name?: string;
}

export interface TranslationLanguage {
  code: string;
  name: string;
  state: 'installed' | 'downloading' | 'failed' | 'removed';
  bytes: number;
  percent: number;
  reason?: TranslationReason;
  waiting_ids: string[];
  rooms: string[];
}

export interface OfferedLanguage {
  code: string;
  name: string;
  /** Roughly what it takes to download. */
  bytes: number;
}

interface LanguagesPayload {
  rev: number;
  languages: TranslationLanguage[];
}

export interface MessageTranslationEntry {
  status: 'loading' | 'translated' | 'same_language' | 'error';
  translatedSpans: string[];
  detectedLang: string;
  targetLang: string;
  requestedTarget: string;
  manual: boolean;
  showOriginal: boolean;
  reason?: TranslationReason;
  problemName?: string;
}

export const EMPTY_TRANSLATION: MessageTranslationEntry | null = null;

/** More than the longest chat on screen holds, so no row in it loses its translation. */
const MAX_ENTRIES = 1_200;
const NO_LANGUAGES: TranslationLanguage[] = [];

type Entries = Map<string, MessageTranslationEntry>;

function withEntries(prev: Entries, changes: readonly [string, MessageTranslationEntry | null][]): Entries {
  const next = new Map(prev);
  for (const [id, entry] of changes) {
    next.delete(id);
    if (entry) next.set(id, entry);
  }
  for (const [oldest, entry] of next) {
    if (next.size <= MAX_ENTRIES) break;
    if (entry.status !== 'loading') next.delete(oldest);
  }
  return next;
}

function entryOf(answer: TranslationAnswer, requestedTarget: string, manual: boolean): MessageTranslationEntry | null {
  if (answer.status === 'skipped' || answer.reason === 'cancelled') return null;
  return {
    status: answer.status === 'failed' ? 'error' : answer.status,
    translatedSpans: answer.translated_spans,
    detectedLang: answer.detected_lang,
    targetLang: answer.target_lang,
    requestedTarget,
    manual,
    showOriginal: answer.status !== 'translated',
    reason: answer.reason,
    problemName: answer.problem_name,
  };
}

export interface ChatTranslationState {
  entries: Entries;
  languages: TranslationLanguage[];
  languagesRev: number;
  /** The language "Auto" stands for on this device, once asked. */
  resolvedTarget: string;
  /** Every language that can be downloaded ahead of time, once asked. */
  offered: OfferedLanguage[];
  /** A person asked for this line. Answers once, after any download it needs. */
  translateMessage: (line: TranslationLine, targetLanguage: string) => Promise<void>;
  /** New lines of a chat that translates itself. */
  translateLines: (lines: TranslationLine[], targetLanguage: string) => Promise<void>;
  toggleShowOriginal: (id: string) => void;
  clearTranslation: (id: string) => void;
  adoptLanguages: (payload: LanguagesPayload) => void;
  resetAll: () => void;
}

// Answers asked for before the last reset belong to another target language.
let round = 0;
const inFlight = new Set<string>();

export const useChatTranslationStore = create<ChatTranslationState>((set, get) => ({
  entries: new Map(),
  languages: NO_LANGUAGES,
  languagesRev: 0,
  resolvedTarget: '',
  offered: [],

  translateMessage: async (line, targetLanguage) => {
    if (!line.id || line.text_spans.length === 0) return;
    const held = get().entries.get(line.id);
    if (held?.requestedTarget === targetLanguage) {
      if (held.status === 'loading') return;
      if (held.status === 'translated') {
        if (held.showOriginal) get().toggleShowOriginal(line.id);
        return;
      }
    }
    followLanguages();
    const asked = round;
    const loading: MessageTranslationEntry = {
      status: 'loading',
      translatedSpans: [],
      detectedLang: '',
      targetLang: targetLanguage,
      requestedTarget: targetLanguage,
      manual: true,
      showOriginal: false,
    };
    set((s) => ({ entries: withEntries(s.entries, [[line.id, loading]]) }));
    let entry: MessageTranslationEntry | null;
    try {
      const answer = await invoke<TranslationAnswer>('translate_chat_message', { line, targetLanguage });
      entry = entryOf(answer, targetLanguage, true);
    } catch {
      entry = { ...loading, status: 'error', showOriginal: true, reason: 'engine' };
    }
    if (asked !== round) return;
    set((s) => (s.entries.get(line.id) === loading ? { entries: withEntries(s.entries, [[line.id, entry]]) } : s));
  },

  translateLines: async (lines, targetLanguage) => {
    const { entries } = get();
    const fresh = lines.filter((l) => l.id && l.text_spans.length > 0 && !entries.has(l.id) && !inFlight.has(l.id));
    if (fresh.length === 0) return;
    followLanguages();
    const asked = round;
    fresh.forEach((line) => inFlight.add(line.id));
    let answers: TranslationAnswer[] = [];
    try {
      answers = await invoke<TranslationAnswer[]>('translate_chat_messages', { lines: fresh, targetLanguage });
    } catch {
      answers = [];
    } finally {
      fresh.forEach((line) => inFlight.delete(line.id));
    }
    if (asked !== round) return;
    const done = answers.filter((answer) => answer.status === 'translated');
    if (done.length === 0) return;
    set((s) => {
      const changes = done
        .filter((answer) => !s.entries.has(answer.id))
        .map((answer): [string, MessageTranslationEntry | null] => [answer.id, entryOf(answer, targetLanguage, false)]);
      return changes.length > 0 ? { entries: withEntries(s.entries, changes) } : s;
    });
  },

  toggleShowOriginal: (id) => {
    set((s) => {
      const held = s.entries.get(id);
      if (held?.status !== 'translated') return s;
      return { entries: withEntries(s.entries, [[id, { ...held, showOriginal: !held.showOriginal }]]) };
    });
  },

  clearTranslation: (id) => {
    set((s) => (s.entries.has(id) ? { entries: withEntries(s.entries, [[id, null]]) } : s));
  },

  adoptLanguages: ({ rev, languages }) => {
    set((s) => (rev > s.languagesRev ? { languagesRev: rev, languages } : s));
  },

  resetAll: () => {
    round += 1;
    set((s) => (s.entries.size === 0 ? s : { entries: new Map() }));
  },
}));

let following: Promise<unknown> | null = null;

/** Reads the languages and the language "Auto" means here, and keeps the first current. */
export async function refreshLanguages(): Promise<void> {
  const { adoptLanguages } = useChatTranslationStore.getState();
  following ??= listen<LanguagesPayload>('chat-translation-languages', (event) => adoptLanguages(event.payload));
  try {
    await following;
    const view = await invoke<LanguagesPayload & { target: string; offered: OfferedLanguage[] }>('get_translation_languages');
    adoptLanguages(view);
    useChatTranslationStore.setState({ resolvedTarget: view.target, offered: view.offered ?? [] });
  } catch {
    following = null;
  }
}

/** Starts keeping `languages` current. Costs nothing until translation is first used. */
export function followLanguages(): void {
  if (!following) void refreshLanguages();
}

useAppStore.subscribe((state, prev) => {
  const target = state.settings?.chat_translation?.target_language ?? 'en';
  const before = prev.settings?.chat_translation?.target_language ?? 'en';
  if (target !== before) useChatTranslationStore.getState().resetAll();
});

export function useMessageTranslation(id: string | null | undefined): MessageTranslationEntry | null {
  return useChatTranslationStore((s) => (id ? s.entries.get(id) ?? EMPTY_TRANSLATION : EMPTY_TRANSLATION));
}
