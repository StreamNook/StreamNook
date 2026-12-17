// The inbox's words, shared by the sheet, the arrival card and their tests.
// The same words as the iPhone's (SNKit MentionText, InboxText).
import { t as translate, type TranslateFn } from '../../i18n';
import { formatNow, type AppFormatter } from '../../i18n/format';
import type { InboxFilterId, MentionEntry } from '../../types';

/** The inbox's one spring (the sheet, the card, the tray leaving while you
 *  type): the desktop Dynamic Island's. */
export const INBOX_SPRING = { type: 'spring', stiffness: 360, damping: 32, mass: 0.9 } as const;

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
/** A row's time: "now", "5m", "3h", "2d", then the date ("Oct 3", with the
 *  year when it is not this year's). */
export function inboxTime(
  atMs: number,
  nowMs: number = Date.now(),
  t: TranslateFn = translate,
  fmt: AppFormatter = formatNow(),
): string {
  const diff = Math.max(0, nowMs - atMs);
  if (diff < MINUTE) return t('m-inbox-text-now');
  if (diff < HOUR) return t('m-inbox-text-minutes', { count: Math.floor(diff / MINUTE) });
  if (diff < DAY) return t('m-inbox-text-hours', { count: Math.floor(diff / HOUR) });
  if (diff < 7 * DAY) return t('m-inbox-text-days', { count: Math.floor(diff / DAY) });
  const sameYear = new Date(atMs).getFullYear() === new Date(nowMs).getFullYear();
  return fmt.date(atMs, sameYear ? { month: 'short', day: 'numeric' } : { month: 'short', day: 'numeric', year: 'numeric' });
}

/** Keys of the filter chips' names; `CHIP_LABEL` below keeps the English words for older readers. */
export const CHIP_LABEL_KEY: Record<InboxFilterId, string> = {
  all: 'common-all',
  mentions: 'm-inbox-text-chip-mentions',
  highlights: 'm-inbox-text-chip-highlights',
  whispers: 'm-inbox-text-chip-whispers',
};

export const CHIP_LABEL: Record<InboxFilterId, string> = {
  all: 'All',
  mentions: 'Mentions',
  highlights: 'Highlights',
  whispers: 'Whispers',
};

/** The empty list's words for a chip. `syncing`: Rust is still bringing the
 *  whisper history in from Twitch. */
export function emptyWords(
  filter: InboxFilterId,
  syncing = false,
  t: TranslateFn = translate,
): { text: string; hint: string } {
  switch (filter) {
    case 'highlights':
      return { text: t('m-inbox-text-empty-highlights'), hint: t('m-inbox-text-empty-highlights-hint') };
    case 'whispers':
      return syncing
        ? { text: t('m-inbox-text-empty-whispers-syncing'), hint: t('m-inbox-text-empty-whispers-syncing-hint') }
        : { text: t('m-inbox-text-empty-whispers'), hint: t('m-inbox-text-empty-whispers-hint') };
    case 'mentions':
      return { text: t('m-inbox-text-empty-mentions'), hint: t('m-inbox-text-empty-mentions-hint') };
    default:
      return { text: t('m-inbox-text-empty-all'), hint: t('m-inbox-text-empty-all-hint') };
  }
}

/** "N identical mentions", the fold's line under its row. */
export function foldedWords(entry: MentionEntry, count: number, t: TranslateFn = translate): string {
  if (entry.kind === 'reply') return t('m-inbox-text-folded-replies', { count });
  if (entry.kind === 'word') return t('m-inbox-text-folded-messages', { count });
  if (entry.kind === 'gift') return t('m-inbox-text-folded-gifts', { count });
  return t('m-inbox-text-folded-mentions', { count });
}

export function whereWords(entry: MentionEntry, t: TranslateFn = translate): { lead: string; place: string | null } {
  if ((entry.kind as string) === 'whisper') return { lead: t('m-inbox-text-whispered'), place: null };
  const i = entry.room.indexOf(':');
  const place = entry.channel_login || (i > 0 ? entry.room.slice(i + 1) : entry.room);
  return { lead: entry.kind === 'gift' ? t('m-inbox-text-gifted-you-in') : t('m-inbox-text-in'), place };
}
