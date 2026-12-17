/**
 * The one wording for "when was this channel live" and "when is it live
 * next", shared by the offline room, Home's offline cards and the chat
 * pickers, so offline reads the same everywhere. Rust supplies the timestamps;
 * this only words them.
 */

import type { TranslateFn } from '../i18n';
import type { AppFormatter } from '../i18n/format';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

function parse(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const ts = Date.parse(iso);
  return Number.isNaN(ts) ? null : ts;
}

/** "just now", "12m ago", "3h ago", "yesterday", "4d ago", "2mo ago", "1y ago". */
export function agoLabel(iso: string | null | undefined, t: TranslateFn, now: number = Date.now()): string | null {
  const ts = parse(iso);
  if (ts === null) return null;
  const diff = Math.max(0, now - ts);
  if (diff < MINUTE) return t('time-just-now');
  if (diff < HOUR) {
    const n = Math.floor(diff / MINUTE);
    return t('time-minutes-ago', { count: n });
  }
  if (diff < DAY) {
    const n = Math.floor(diff / HOUR);
    return t('time-hours-ago', { count: n });
  }
  if (diff < 2 * DAY) return t('time-yesterday');
  if (diff < 30 * DAY) {
    const n = Math.floor(diff / DAY);
    return t('time-days-ago', { count: n });
  }
  if (diff < 365 * DAY) {
    const n = Math.floor(diff / (30 * DAY));
    return t('time-months-ago', { count: n });
  }
  const n = Math.floor(diff / (365 * DAY));
  return t('time-years-ago', { count: n });
}

/** "Last live 3h ago", or "Offline" when the time is unknown. */
export function lastLiveLabel(iso: string | null | undefined, t: TranslateFn, now: number = Date.now()): string {
  const ago = agoLabel(iso, t, now);
  return ago ? t('home-last-live', { ago }) : t('home-offline');
}

function dayStart(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** A scheduled start: "Now", "Today at 8:00 PM", "Tomorrow at 8:00 PM", "Fri at 8:00 PM". */
export function nextStreamLabel(
  iso: string | null | undefined,
  t: TranslateFn,
  fmt: Pick<AppFormatter, 'date' | 'time'>,
  now: number = Date.now(),
): string | null {
  const ts = parse(iso);
  if (ts === null) return null;
  if (ts <= now) return t('last-live-now');
  const time = fmt.time(ts, { hour: 'numeric', minute: '2-digit' });
  const days = Math.round((dayStart(ts) - dayStart(now)) / DAY);
  if (days === 0) return t('last-live-today-at', { time });
  if (days === 1) return t('last-live-tomorrow-at', { time });
  const weekday = fmt.date(ts, { weekday: 'short' });
  return t('last-live-weekday-at', { weekday, time });
}

/** A broadcast's length: "12h 36m", "45m", "under a minute". */
export function durationLabel(seconds: number, t: TranslateFn): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return m > 0 ? t('last-live-duration-hm', { hours: h, minutes: m }) : t('last-live-duration-h', { hours: h });
  if (m > 0) return t('last-live-duration-m', { minutes: m });
  return t('last-live-under-minute');
}
