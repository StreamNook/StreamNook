// The one contract for "How you watch": what the site's shaper sends, what Rust
// parses and caches, and what the section draws. Synced to the site
// (scripts/sync-overlay.mjs --only components/profile/watch,...), so the app, the
// site's server and the site's page read the same types and fixtures.
//
// Every number is a whole number. A hidden or owner-only part is an ABSENT key,
// never null. Words that depend on who is looking (your rhythm vs their rhythm)
// live in the section's renderer, picked by its `mode`; the answer carries keys
// and numbers only, so the owner view projected with `toPublic` is exactly what
// a visitor gets.

import partPaths from './fixtures/part_paths.json';
import { isStatHidden, type ProfileStatKey } from '../../../services/profileVisibility';

export const WATCH_VIEW_VERSION = 1;

export type WatchPlatform = 'twitch' | 'kick' | 'youtube' | 'tiktok';
export type WatchPersona = 'early_bird' | 'afternoon' | 'prime_time' | 'night_owl';

export interface WatchPlatformRow {
  key: WatchPlatform;
  /** Whole hours tracked on this platform. */
  hours: number;
  /** Percent of all tracked time, 0-100. */
  share: number;
}

export interface WatchChannelRow {
  login: string;
  name: string;
  hours: number;
  /** Percent of all tracked time, 0-100. */
  share: number;
  /** Twitch profile picture URL (`https://static-cdn.jtvnw.net/...`), when resolved. */
  avatar?: string;
}

export interface WatchRhythm {
  /** 24 values 0-100 by local hour (index 0 is 00:00), the busiest hour is 100. */
  curve: number[];
  /** Busiest local hour, 0-23. */
  peak: number;
  persona: WatchPersona;
  /** Percent of watching in Morning 06-12, Afternoon 12-18, Evening 18-22, Late night 22-06. */
  parts: [number, number, number, number];
}

export interface WatchLongest {
  days: number;
  /** YYYY-MM-DD, local. */
  from: string;
  to: string;
}

/** What a visitor may see (each part absent when hidden). */
export interface PublicWatchView {
  /** First tracked day, YYYY-MM-DD local. */
  since: string;
  /** True when no time zone is known yet and days and hours are UTC. */
  utc: boolean;
  hours: { tracked: number };
  rhythm?: WatchRhythm;
  platforms?: WatchPlatformRow[];
  /** 7 percents, Monday first. */
  week?: number[];
  longest?: WatchLongest;
  /** Top channels: up to 5 for the owner, 3 in a public view. */
  channels?: WatchChannelRow[];
  /** Distinct Twitch channels watched. */
  channelCount?: number;
}

export type WatchNextUp =
  | {
      kind: 'goal';
      /** Accolade name, e.g. "Grassless". */
      name: string;
      /** Hours the accolade needs. */
      target: number;
      /** Hours the member has (the profile's hours number). */
      have: number;
      /** YYYY-MM at the last 30 days' pace; absent with no pace. */
      eta?: string;
    }
  | { kind: 'done' };

/** The owner's view: the public parts plus the ones only they see. */
export interface WatchStatsView extends PublicWatchView {
  /** Today, YYYY-MM-DD local. */
  today: string;
  todayMinutes: number;
  /** The streak still running (ends today or yesterday). */
  current?: { days: number; from: string };
  /** Last 112 days, oldest first, levels 0-3 (0, <60, <180, >=180 minutes). */
  grid: number[];
  month: {
    lastMinutes: number;
    soFarMinutes: number;
    /** So far scaled to the whole month. */
    paceMinutes: number;
    /** Whole percent of pace against last month; absent when last month was 0. */
    delta?: number;
  };
  next: WatchNextUp;
}

export type WatchAnswer =
  | { v: number; state: 'shown'; view: WatchStatsView | PublicWatchView; owner?: true; member?: string }
  | { v: number; state: 'none'; owner?: true; member?: string };

export const NONE: WatchAnswer = { v: WATCH_VIEW_VERSION, state: 'none' };

/** Every key path of a fully shown public view. `[]` marks an array of objects. */
export const PUBLIC_PATHS: readonly string[] = [
  'since',
  'utc',
  'hours',
  'hours.tracked',
  'rhythm',
  'rhythm.curve',
  'rhythm.peak',
  'rhythm.persona',
  'rhythm.parts',
  'platforms',
  'platforms[].key',
  'platforms[].hours',
  'platforms[].share',
  'week',
  'longest',
  'longest.days',
  'longest.from',
  'longest.to',
  'channels',
  'channels[].login',
  'channels[].name',
  'channels[].hours',
  'channels[].share',
  'channelCount',
];

/** Key paths only the owner's view has. */
export const OWNER_PATHS: readonly string[] = [
  'today',
  'todayMinutes',
  'current',
  'current.days',
  'current.from',
  'grid',
  'month',
  'month.lastMinutes',
  'month.soFarMinutes',
  'month.paceMinutes',
  'month.delta',
  'next',
  'next.kind',
  'next.name',
  'next.target',
  'next.have',
  'next.eta',
];

/** Top-level view keys each switch removes. */
export const PART_PATHS = partPaths as Record<'watch_rhythm' | 'watch_platforms' | 'watch_week' | 'watch_streak' | 'favorite_channel', string[]>;

const WATCH_PARTS = Object.keys(PART_PATHS) as Array<keyof typeof PART_PATHS>;

/** Public channels list length. */
export const PUBLIC_CHANNELS = 3;

const PUBLIC_TOP = new Set(PUBLIC_PATHS.filter((p) => !p.includes('.') && !p.includes('[')));

/** The owner answer as a visitor would get it: owner-only parts dropped,
 *  channels cut to the public three, `owner` and `member` dropped. */
export function toPublic(answer: WatchAnswer): WatchAnswer {
  if (answer.state === 'none') return NONE;
  const view: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(answer.view)) if (PUBLIC_TOP.has(k)) view[k] = v;
  if (Array.isArray(view.channels)) view.channels = (view.channels as WatchChannelRow[]).slice(0, PUBLIC_CHANNELS);
  return { v: answer.v, state: 'shown', view: view as unknown as PublicWatchView };
}

/** A public answer with a member's hidden list applied: each hidden part's keys
 *  removed, and nothing at all while hours are hidden or every part is. */
export function filterByHidden(answer: WatchAnswer, hidden: readonly string[]): WatchAnswer {
  if (answer.state === 'none') return answer;
  if (isStatHidden(hidden, 'hours')) return NONE;
  const off = WATCH_PARTS.filter((k) => isStatHidden(hidden, k as ProfileStatKey));
  if (off.length === WATCH_PARTS.length) return NONE;
  const view: Record<string, unknown> = { ...answer.view };
  for (const k of off) for (const p of PART_PATHS[k]) delete view[p];
  return { ...answer, view: view as unknown as PublicWatchView };
}

/** The view's key paths, in PUBLIC_PATHS / OWNER_PATHS notation. */
export function keyPaths(value: unknown, prefix = ''): string[] {
  if (Array.isArray(value)) {
    const objs = value.filter((x) => x !== null && typeof x === 'object' && !Array.isArray(x));
    return [...new Set(objs.flatMap((o) => keyPaths(o, `${prefix}[]`)))];
  }
  if (value === null || typeof value !== 'object') return [];
  const out: string[] = [];
  for (const [k, v] of Object.entries(value)) {
    const path = prefix ? `${prefix}.${k}` : k;
    out.push(path, ...keyPaths(v, path));
  }
  return out;
}

export function isOwnerView(view: WatchStatsView | PublicWatchView): view is WatchStatsView {
  return 'grid' in view;
}
