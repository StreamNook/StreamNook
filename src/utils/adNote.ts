import type { TranslateFn } from '../i18n';
import type { AdSource } from '../stores/AppStore';
import type { PlaybackStreamStatus } from '../stores/playbackStatus';
import { qualitiesEquivalent } from './quality';

export type AdNoteTone = 'good' | 'warn' | 'neutral';

export interface AdNote {
  tone: AdNoteTone;
  title: string;
  body: string;
  extra: string | null;
}

function qualityLine(
  activeQuality: string | null | undefined,
  preferred: string | null | undefined,
  t: TranslateFn,
): string | null {
  if (!activeQuality || !preferred || qualitiesEquivalent(preferred, activeQuality)) return null;
  return t('ad-note-quality-fallback', { active: activeQuality, preferred });
}

function core(adSource: AdSource, live: PlaybackStreamStatus | null, t: TranslateFn): Omit<AdNote, 'extra'> {
  if (adSource.entitled || live?.state === 'not-needed') {
    const turbo = adSource.entitled ? adSource.mode === 'turbo' : live?.reason === 'turbo';
    return {
      tone: 'good',
      title: turbo ? t('ad-note-turbo-title') : t('ad-note-sub-title'),
      body: t('ad-note-direct-twitch-body'),
    };
  }
  if (live?.state === 'off' || live?.state === 'paused') {
    return { tone: 'neutral', title: t('ad-note-direct-title'), body: t('ad-note-direct-off-body') };
  }
  if (adSource.mode !== 'plugin') {
    return { tone: 'neutral', title: t('ad-note-direct-title'), body: t('ad-note-direct-ads-body') };
  }
  if (live?.state === 'exposed') {
    return {
      tone: 'warn',
      title: t('ad-note-ads-may-show'),
      body: live.reason === 'showing-ad' ? t('ad-note-ad-got-through') : t('ad-note-no-source'),
    };
  }
  if (live?.state === 'protected') {
    if (live.via === 'backup') {
      return { tone: 'good', title: t('ad-note-ad-free'), body: t('ad-note-break-skipped') };
    }
    return {
      tone: 'good',
      title: t('ad-note-ad-free'),
      body: live.via === 'own' || live.via === 'own-server' ? t('ad-note-own-proxy-body') : t('ad-note-blocked-body'),
    };
  }
  if (!live && adSource.reason === 'no-source') {
    return { tone: 'warn', title: t('ad-note-ads-may-show'), body: t('ad-note-no-source') };
  }
  return { tone: 'good', title: t('ad-note-ad-free'), body: t('ad-note-blocked-body') };
}

export function adNote(
  adSource: AdSource,
  live: PlaybackStreamStatus | null,
  activeQuality: string | null | undefined,
  preferred: string | null | undefined,
  t: TranslateFn,
): AdNote {
  return { ...core(adSource, live, t), extra: qualityLine(activeQuality, preferred, t) };
}

export function statsSourceLabel(
  adSource: AdSource,
  live: PlaybackStreamStatus | null,
  t: TranslateFn,
): string {
  if (adSource.entitled || live?.state === 'not-needed') {
    const turbo = adSource.entitled ? adSource.mode === 'turbo' : live?.reason === 'turbo';
    return turbo ? t('ad-note-stats-turbo') : t('ad-note-stats-sub');
  }
  if (live?.state === 'off' || live?.state === 'paused' || adSource.mode !== 'plugin') {
    return t('ad-note-stats-direct-ads');
  }
  const note = core(adSource, live, t);
  if (note.tone === 'warn') return t('ad-note-ads-may-show');
  return live?.state === 'protected' && live.via === 'backup'
    ? t('ad-note-stats-ad-free-backup')
    : t('ad-note-ad-free');
}

export const NOTE_RESHOW_MIN_GAP_MS = 60_000;

function toneRank(tone: AdNoteTone): number {
  return tone === 'good' ? 0 : 1;
}

export function shouldReshowNote(
  prev: AdNoteTone | null,
  next: AdNoteTone,
  lastShownAt: number,
  now: number,
): boolean {
  return prev !== null && toneRank(next) > toneRank(prev) && now - lastShownAt >= NOTE_RESHOW_MIN_GAP_MS;
}
