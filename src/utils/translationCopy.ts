// The words and choices around translating a chat line, shared by desktop and phone.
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

export function translationProblem(entry: Pick<MessageTranslationEntry, 'reason' | 'detectedName'>): TranslationProblem {
  const language = entry.detectedName || 'this language';
  switch (entry.reason) {
    case 'unknown_language':
      return {
        short: "Can't tell the language",
        full: 'This message is too short to tell which language it is.',
        retry: false,
      };
    case 'unsupported':
      return { short: `No ${language} yet`, full: `StreamNook can't translate ${language} yet.`, retry: false };
    case 'offline':
      return {
        short: `Couldn't get ${language}`,
        full: `${language} couldn't be downloaded. Check your connection, then try again.`,
        retry: true,
      };
    case 'disk_full':
      return {
        short: 'No space left',
        full: `There isn't enough space on this device for ${language}. Free some up, then try again.`,
        retry: true,
      };
    case 'disk_refused':
      return { short: `Couldn't save ${language}`, full: `${language} couldn't be saved on this device. Try again.`, retry: true };
    case 'bad_file':
      return { short: `Couldn't get ${language}`, full: `${language} didn't download correctly. Try again.`, retry: true };
    default:
      return { short: "Couldn't translate", full: "This message couldn't be translated. Try again.", retry: true };
  }
}

/** Why a language isn't on this device, for its row in Settings and the pill in chat. */
export function languageProblem(language: Pick<TranslationLanguage, 'name'> & { reason?: TranslationReason }): string {
  return translationProblem({ reason: language.reason, detectedName: language.name }).full;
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

export function languageSize(bytes: number): string {
  return `${Math.max(1, Math.round(bytes / 1048576))} MB`;
}
