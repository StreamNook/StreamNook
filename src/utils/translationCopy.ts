// The words and choices around translating a chat line, shared by desktop and phone.
import type { TranslateFn } from '../i18n';
import type { AppFormatter } from '../i18n/format';
import type {
  MessageTranslationEntry,
  TranslationLanguage,
  TranslationReason,
} from '../stores/chatTranslationStore';

export interface TranslationProblem {
  /** Fits beside the message. */
  short: string;
  /** Says what happened and what to do. */
  full: string;
  /** Trying again can help. */
  retry: boolean;
}

export function translationProblem(
  entry: Pick<MessageTranslationEntry, 'reason' | 'problemName'>,
  t: TranslateFn,
): TranslationProblem {
  const language = entry.problemName || t('translation-copy-this-language');
  switch (entry.reason) {
    case 'unknown_language':
      return {
        short: t('translation-copy-unknown-short'),
        full: t('translation-copy-unknown-full'),
        retry: false,
      };
    case 'unsupported':
      return {
        short: t('translation-copy-unsupported-short', { language }),
        full: t('translation-copy-unsupported-full', { language }),
        retry: false,
      };
    case 'offline':
      return {
        short: t('translation-copy-offline-short', { language }),
        full: t('translation-copy-offline-full', { language }),
        retry: true,
      };
    case 'disk_full':
      return {
        short: t('translation-copy-disk-full-short'),
        full: t('translation-copy-disk-full-full', { language }),
        retry: true,
      };
    case 'disk_refused':
      return {
        short: t('translation-copy-disk-refused-short', { language }),
        full: t('translation-copy-disk-refused-full', { language }),
        retry: true,
      };
    case 'bad_file':
      return {
        short: t('translation-copy-bad-file-short', { language }),
        full: t('translation-copy-bad-file-full', { language }),
        retry: true,
      };
    default:
      return {
        short: t('translation-copy-failed-short'),
        full: t('translation-copy-failed-full'),
        retry: true,
      };
  }
}

/** Why a language isn't on this device, for its row in Settings and the pill in chat. */
export function languageProblem(
  language: Pick<TranslationLanguage, 'name'> & { reason?: TranslationReason },
  t: TranslateFn,
): string {
  return translationProblem({ reason: language.reason, problemName: language.name }, t).full;
}

/** The name Rust files a room under: a Twitch login, or `platform:channel` anywhere else. */
export function translationRoom(channel: string): string {
  return channel.trim().replace(/^#/, '').toLowerCase().replace(/^twitch:/, '');
}

/** The language `rooms` are waiting for, if any: one on its way before one that needs a press. */
export function languageForRooms(
  languages: readonly TranslationLanguage[],
  rooms: readonly string[],
): TranslationLanguage | null {
  const wanted = new Set(rooms.map(translationRoom));
  const mine = languages.filter((l) => l.state !== 'installed' && l.rooms.some((room) => wanted.has(translationRoom(room))));
  return mine.find((l) => l.state === 'downloading') ?? mine[0] ?? null;
}

export function languageSize(bytes: number, t: TranslateFn, fmt: Pick<AppFormatter, 'number'>): string {
  return t('translation-copy-size-mb', { size: fmt.number(Math.max(1, Math.round(bytes / 1048576))) });
}
