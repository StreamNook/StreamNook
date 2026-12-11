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

const NO_SOURCE_BODY = "Ad-Free couldn't reach a clean source for this stream.";

function qualityLine(activeQuality: string | null | undefined, preferred: string | null | undefined): string | null {
  if (!activeQuality || !preferred || qualitiesEquivalent(preferred, activeQuality)) return null;
  return `Playing ${activeQuality}. ${preferred} isn't offered on this stream.`;
}

function core(adSource: AdSource, live: PlaybackStreamStatus | null): Omit<AdNote, 'extra'> {
  if (adSource.entitled || live?.state === 'not-needed') {
    const turbo = adSource.entitled ? adSource.mode === 'turbo' : live?.reason === 'turbo';
    return {
      tone: 'good',
      title: turbo ? 'Ad-free via Twitch Turbo' : 'Ad-free via your subscription',
      body: 'Playing straight from Twitch.',
    };
  }
  if (live?.state === 'off' || live?.state === 'paused') {
    return { tone: 'neutral', title: 'Direct stream', body: 'Ad-Free is off, so ads may appear.' };
  }
  if (adSource.mode !== 'plugin') {
    return { tone: 'neutral', title: 'Direct stream', body: 'Ads may appear on this stream.' };
  }
  if (live?.state === 'exposed') {
    return {
      tone: 'warn',
      title: 'Ads may show',
      body: live.reason === 'showing-ad' ? 'An ad got through on this break.' : NO_SOURCE_BODY,
    };
  }
  if (live?.state === 'protected') {
    if (live.via === 'backup') return { tone: 'good', title: 'Ad-free', body: 'Ad break skipped.' };
    return {
      tone: 'good',
      title: 'Ad-free',
      body: live.via === 'own' ? 'Ads are blocked through your own proxy.' : 'Ads are blocked on this stream.',
    };
  }
  if (!live && adSource.reason === 'no-source') {
    return { tone: 'warn', title: 'Ads may show', body: NO_SOURCE_BODY };
  }
  return { tone: 'good', title: 'Ad-free', body: 'Ads are blocked on this stream.' };
}

export function adNote(
  adSource: AdSource,
  live: PlaybackStreamStatus | null,
  activeQuality: string | null | undefined,
  preferred: string | null | undefined,
): AdNote {
  return { ...core(adSource, live), extra: qualityLine(activeQuality, preferred) };
}

export function statsSourceLabel(adSource: AdSource, live: PlaybackStreamStatus | null): string {
  if (adSource.entitled || live?.state === 'not-needed') {
    const turbo = adSource.entitled ? adSource.mode === 'turbo' : live?.reason === 'turbo';
    return turbo ? 'Turbo (direct)' : 'Sub (direct)';
  }
  if (live?.state === 'off' || live?.state === 'paused' || adSource.mode !== 'plugin') return 'Direct (ads)';
  const note = core(adSource, live);
  if (note.tone === 'warn') return 'Ads may show';
  return live?.state === 'protected' && live.via === 'backup' ? 'Ad-free (backup)' : 'Ad-free';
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
