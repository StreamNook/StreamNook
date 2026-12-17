import { getLocaleSnapshot, type TranslateFn } from '../i18n';
import { parseEmojisSync } from '../services/emojiService';
import { getEmoteLookup, rememberRowEmoteFile, type EmoteSet } from '../services/emoteService';
import type { BackendChatMessage, MessageSegment } from '../services/twitchChat';
import type { ChatTranslationSettings } from '../types';
import { categoryOf } from './chatEvents';

export interface EmoteSegment {
  type: 'text' | 'emote' | 'emoji' | 'cheermote' | 'gif' | 'link' | 'mention';
  content: string;
  linkUrl?: string;
  linkLabel?: string;
  login?: string;
  emoteId?: string;
  emoteUrl?: string;
  emojiUrl?: string;
  cheermoteUrl?: string;
  prefix?: string;
  bits?: number;
  tier?: string;
  color?: string;
  isZeroWidth?: boolean;
  modifierFlags?: number;
  isPersonal?: boolean;
  isUnlisted?: boolean;
  gifId?: string;
  gifUrl?: string;
}

export const BLENDED_AUTO_TRANSLATE_KEY = '__blended__';

export const TARGET_LANGUAGE_OPTIONS: readonly { code: string; labelKey: string }[] = [
  { code: 'en', labelKey: 'chat-translation-lang-en' },
  { code: 'auto', labelKey: 'chat-translation-lang-auto' },
  { code: 'es', labelKey: 'chat-translation-lang-es' },
  { code: 'fr', labelKey: 'chat-translation-lang-fr' },
  { code: 'de', labelKey: 'chat-translation-lang-de' },
  { code: 'pt', labelKey: 'chat-translation-lang-pt' },
  { code: 'it', labelKey: 'chat-translation-lang-it' },
  { code: 'ja', labelKey: 'chat-translation-lang-ja' },
  { code: 'ko', labelKey: 'chat-translation-lang-ko' },
  { code: 'zh-CN', labelKey: 'chat-translation-lang-zh-cn' },
  { code: 'zh-TW', labelKey: 'chat-translation-lang-zh-tw' },
  { code: 'ru', labelKey: 'chat-translation-lang-ru' },
  { code: 'ar', labelKey: 'chat-translation-lang-ar' },
  { code: 'hi', labelKey: 'chat-translation-lang-hi' },
  { code: 'tr', labelKey: 'chat-translation-lang-tr' },
  { code: 'pl', labelKey: 'chat-translation-lang-pl' },
  { code: 'nl', labelKey: 'chat-translation-lang-nl' },
  { code: 'sv', labelKey: 'chat-translation-lang-sv' },
  { code: 'th', labelKey: 'chat-translation-lang-th' },
  { code: 'vi', labelKey: 'chat-translation-lang-vi' },
  { code: 'id', labelKey: 'chat-translation-lang-id' },
  { code: 'uk', labelKey: 'chat-translation-lang-uk' },
];

export function fromRustSegments(segments: MessageSegment[], isProvider: boolean): EmoteSegment[] {
  return segments.flatMap((seg): EmoteSegment[] => {
    if (seg.type === 'emote') {
      if (seg.local_path && seg.emote_id) rememberRowEmoteFile(seg.emote_id, seg.local_path);
      return [
        {
          type: 'emote' as const,
          content: seg.content,
          emoteId: seg.emote_id,
          emoteUrl: seg.emote_url,
          isZeroWidth: seg.is_zero_width,
          modifierFlags: seg.modifier_flags,
          isPersonal: seg.is_personal,
          isUnlisted: seg.is_unlisted,
        },
      ];
    }
    if (seg.type === 'emoji') {
      return [
        {
          type: 'emoji' as const,
          content: seg.content,
          emojiUrl: seg.emoji_url,
        },
      ];
    }
    if (seg.type === 'link') {
      return [
        {
          type: 'link' as const,
          content: seg.content,
          linkUrl: seg.url,
          linkLabel: seg.label,
        },
      ];
    }
    if (seg.type === 'mention') {
      return [{ type: 'mention' as const, content: seg.content, login: seg.login }];
    }
    if (seg.type === 'cheermote') {
      return [
        {
          type: 'cheermote' as const,
          content: seg.content,
          cheermoteUrl: seg.cheermote_url,
          prefix: seg.prefix,
          bits: seg.bits,
          tier: seg.tier,
          color: seg.color,
        },
      ];
    }
    if (seg.type === 'gif') {
      return [
        {
          type: 'gif' as const,
          content: seg.content,
          gifId: seg.gif_id,
          gifUrl: seg.gif_url,
        },
      ];
    }
    if (isProvider) {
      return parseEmojisSync(seg.content).map((es): EmoteSegment =>
        es.type === 'emoji' && es.emojiUrl
          ? { type: 'emoji' as const, content: es.content, emojiUrl: es.emojiUrl }
          : { type: 'text' as const, content: es.content },
      );
    }
    return [
      {
        type: 'text' as const,
        content: seg.content,
      },
    ];
  });
}

export function parseTextWithEmoteSets(text: string, emotes?: EmoteSet | null): EmoteSegment[] {
  const words = text.split(' ');
  const segments: EmoteSegment[] = [];

  words.forEach((word, i) => {
    if (i > 0) segments.push({ type: 'text', content: ' ' });
    const emote = emotes ? getEmoteLookup(emotes).byName.get(word) : undefined;
    if (emote) {
      const legacy = emote as { is_zero_width?: boolean; modifier_flags?: number; is_unlisted?: boolean };
      segments.push({
        type: 'emote',
        content: emote.name,
        emoteId: emote.id,
        emoteUrl: emote.url,
        isZeroWidth: emote.isZeroWidth || legacy.is_zero_width,
        modifierFlags: emote.modifierFlags ?? legacy.modifier_flags,
        isUnlisted: Boolean(emote.isUnlisted ?? legacy.is_unlisted),
      });
    } else {
      parseEmojisSync(word).forEach((seg) => {
        if (seg.type === 'emoji' && seg.emojiUrl) {
          segments.push({ type: 'emoji', content: seg.content, emojiUrl: seg.emojiUrl });
        } else {
          segments.push({ type: 'text', content: seg.content });
        }
      });
    }
  });

  const coalesced: EmoteSegment[] = [];
  segments.forEach((seg) => {
    if (coalesced.length > 0 && coalesced[coalesced.length - 1].type === 'text' && seg.type === 'text') {
      coalesced[coalesced.length - 1].content += seg.content;
    } else {
      coalesced.push(seg);
    }
  });
  return coalesced;
}

export interface TranslatableMessageInput {
  segments?: MessageSegment[] | null;
  content: string;
  provider?: string | null;
}

export function buildTranslatableSegments(
  message: TranslatableMessageInput,
  emotes?: EmoteSet | null,
): EmoteSegment[] {
  if (message.segments && message.segments.length > 0) {
    const isProvider = !!message.provider && message.provider !== 'twitch';
    return fromRustSegments(message.segments, isProvider);
  }
  return parseTextWithEmoteSets(message.content, emotes);
}

/** Neighboring text segments, from `start` up to `end`. */
export interface TextRun {
  start: number;
  end: number;
}

/** The message's words, one span per run of text between emotes, mentions and links. A
 *  Twitch message arrives as a segment per word, and only the run reads as a sentence. */
export function extractTranslatableTextSpans(segments: readonly EmoteSegment[]): {
  textSpans: string[];
  runs: TextRun[];
} {
  const textSpans: string[] = [];
  const runs: TextRun[] = [];
  let start = 0;
  while (start < segments.length) {
    let end = start;
    while (end < segments.length && segments[end].type === 'text') end += 1;
    const text = segments.slice(start, end).map((s) => s.content).join('');
    if (text.trim().length > 0) {
      textSpans.push(text);
      runs.push({ start, end });
    }
    start = Math.max(end, start + 1);
  }
  return { textSpans, runs };
}

/** The message with each run's words replaced by its translation. Everything else keeps its
 *  place; an answer that doesn't fit the runs changes nothing. */
export function applyTranslatedSpans(
  segments: readonly EmoteSegment[],
  runs: readonly TextRun[],
  translatedSpans: readonly string[],
): EmoteSegment[] {
  if (translatedSpans.length !== runs.length) return segments.slice();
  const out: EmoteSegment[] = [];
  let at = 0;
  runs.forEach((run, i) => {
    out.push(...segments.slice(at, run.start), { type: 'text', content: translatedSpans[i] });
    at = run.end;
  });
  out.push(...segments.slice(at));
  return out;
}

const SUB_MSG_IDS = new Set([
  'sub',
  'resub',
  'subgift',
  'submysterygift',
  'anonsubmysterygift',
  'anonsubgift',
  'membership',
  'membergift',
]);

const DONATION_MSG_IDS = new Set(['charitydonation', 'superchat', 'supersticker']);

export function isTranslatableMessage(message: BackendChatMessage | string | null | undefined): boolean {
  if (!message || typeof message === 'string') return false;
  if (message.username === 'System') return false;
  const tags = message.tags ?? {};
  const msgId = tags['msg-id'];
  const sourceMsgId = tags['source-msg-id'];

  if (msgId && SUB_MSG_IDS.has(msgId)) return false;
  if (sourceMsgId && SUB_MSG_IDS.has(sourceMsgId)) return false;
  if (msgId === 'sharedchatnotice' && (!sourceMsgId || categoryOf(sourceMsgId) === 'subscription')) {
    return false;
  }
  if ((msgId && DONATION_MSG_IDS.has(msgId)) || (sourceMsgId && DONATION_MSG_IDS.has(sourceMsgId))) {
    return false;
  }
  if (
    (msgId === 'viewermilestone' || sourceMsgId === 'viewermilestone') &&
    tags['msg-param-category'] === 'watch-streak'
  ) {
    return false;
  }
  if (msgId === 'raid' || sourceMsgId === 'raid') return false;
  if (msgId === 'emotelevelingchestshare' || sourceMsgId === 'emotelevelingchestshare') return false;
  if (tags['sn-reward-title']) return false;
  const bits = tags.bits;
  if (bits && Number.parseInt(bits, 10) > 0) return false;

  return true;
}

export function resolveTranslationId(
  message: BackendChatMessage | string | null | undefined,
  parsedTagId?: string | null,
): string | null {
  if (message && typeof message !== 'string' && message.id) {
    return message.id;
  }
  return parsedTagId || null;
}

export function normalizeAutoTranslateKey(key: string | null | undefined): string | null {
  const trimmed = key?.trim().toLowerCase() ?? '';
  return trimmed.length > 0 ? trimmed : null;
}

export function isChannelAutoTranslateEnabled(
  settings: ChatTranslationSettings | undefined,
  autoTranslateKey: string | null | undefined,
): boolean {
  if (!settings) return false;
  if (settings.auto_translate_global) return true;
  const normalized = normalizeAutoTranslateKey(autoTranslateKey);
  if (!normalized) return false;
  return (settings.auto_translate_channels ?? []).some(
    (ch) => normalizeAutoTranslateKey(ch) === normalized,
  );
}

/** A language's name in words ("German"), for the places people read. */
export function languageName(
  code: string | null | undefined,
  t: TranslateFn,
  locale?: string,
): string {
  const clean = (code ?? '').trim();
  if (!clean || clean.toLowerCase() === 'und') return t('chat-translation-another-language');
  const offered = TARGET_LANGUAGE_OPTIONS.find((option) => option.code.toLowerCase() === clean.toLowerCase());
  if (offered) return t(offered.labelKey);
  try {
    return new Intl.DisplayNames([locale ?? getLocaleSnapshot().locale], { type: 'language' }).of(clean) ?? clean;
  } catch {
    return clean;
  }
}

export function langLabel(code: string | null | undefined): string {
  const clean = (code ?? '').trim();
  if (!clean || clean.toLowerCase() === 'und') return '?';
  const lower = clean.toLowerCase();
  if (lower === 'auto') return 'AUTO';
  if (lower === 'zh-cn' || lower === 'zh-hans') return 'ZH-CN';
  if (lower === 'zh-tw' || lower === 'zh-hant') return 'ZH-TW';
  return clean.split(/[-_]/)[0].toUpperCase();
}
