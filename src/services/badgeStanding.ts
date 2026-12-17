// The signed-in account's badge standing, built in Rust (services/badge_standing.rs):
// what it owns, when every badge can be earned, and what it is missing that is
// earnable right now. This module only fetches it and turns it into words.
import { invoke } from '@tauri-apps/api/core';
import type { BadgeWindowStatus } from '../utils/badgeWindow';
import type { TranslateFn } from '../i18n';
import type { AppFormatter } from '../i18n/format';

/** One span a badge is earnable in. `null` is an open end. */
export interface WindowRun {
  start_ms: number | null;
  end_ms: number | null;
}

export type CollectionState = 'complete' | 'partial' | 'unavailable';

/** One way a badge is earned, as Rust's badge_earn.rs classifies it. */
export type EarnStep =
  | { kind: 'purchase'; ticket: boolean }
  | { kind: 'subscribe'; count: number | null }
  | { kind: 'watch'; minutes: number | null; days: number | null }
  | { kind: 'cheer' }
  | { kind: 'create' }
  | { kind: 'attend' }
  | { kind: 'other' };

export interface EarnPath {
  /** In the order they happen: pay or sub first, then watch. */
  steps: EarnStep[];
  /** The reward is drawn at random from this many badges. */
  random_of: number | null;
  /** Read out of the badge's description rather than the campaign's numbers. */
  inferred: boolean;
  /** The sentence it came from, for a tooltip. */
  detail: string | null;
  /** The only channels it counts on (logins). Null: any channel in the category. */
  channels: string[] | null;
}

/** Everything one badge's page says about earning it (badge_earn.rs). */
export interface EarnGuide {
  earn: EarnPath;
  category: string | null;
  /** The whole requirement as one sentence, only when it comes from the
   *  campaign's own numbers. */
  summary: string | null;
}

export interface MissingBadge {
  /** `set_id/version`. */
  key: string;
  set_id: string;
  version: string;
  title: string;
  image_url: string;
  ends_ms: number | null;
  earn: EarnPath;
  category: string | null;
}

/** When a badge was added and where it sits in Newest First (Rust `AddedDate`, services/badge_standing.rs). */
export interface AddedDate {
  ms: number | null;
  precision: 'minute' | 'day' | 'month' | null;
  /** "13 November 2026" or "March 2017", in UTC; a surface writes "Added " before it. */
  label: string | null;
  /** 0 is the newest. Every catalogue badge has one, dated or not. */
  order: number;
}

/** A badge's sharp art from the index (Rust `BadgeArt`): `a` names Penrose's two
 *  files made from the Twitch image `i`, and is drawn only beside that image. */
export interface BadgeArt {
  i: string;
  a: string;
}

export interface BadgeStanding {
  login: string | null;
  collection: CollectionState;
  collection_reason: 'not_signed_in' | 'fetch_failed' | null;
  stale: boolean;
  refreshing: boolean;
  catalogue_ready: boolean;
  owned: string[];
  windows: Record<string, WindowRun[]>;
  /** Every catalogue badge's date and place in Newest First, keyed `set_id/version`. */
  added: Record<string, AddedDate>;
  /** The sharp art of every catalogue badge the index carries one for, keyed `set_id/version`. */
  art: Record<string, BadgeArt>;
  /**
   * Badges no gallery lists, as lowercased `<set>-v<version>` keys: the index
   * marks them gone (a misspelled twin Twitch still lists, "RuneScape Sant Hat").
   * Absent from a standing an older core sent.
   */
  hidden?: string[];
  missing_now: MissingBadge[];
  next_change_ms: number | null;
  /** Twitch's own art for earn chips, by step kind (`subscribe`: the gift, `cheer`: the gem). */
  earn_icons: Record<string, string>;
  /** What earning everything in `missing_now` takes; null when it is empty. */
  catch_up: CatchUp | null;
  generated_ms: number;
}

/** Totals for earning every missing badge, effort shared within a category (Rust `CatchUp`). */
export interface CatchUp {
  subs: number;
  /** `subs` at the US Tier 1 price. */
  sub_cost_cents: number;
  watch_minutes: number;
  /** Event passes; priced by the event, so not in the cost. */
  tickets: number;
  /** Badges drawn at random: the totals are a floor for them. */
  random: number;
  /** Badges with no number to add up (cheer, create, other). */
  unpriced: number;
  estimated: boolean;
}

/** The last standing Rust answered this run. A surface opened later starts from it instead of an empty one. */
let lastStanding: BadgeStanding | null = null;
// Requests are numbered so an older answer that lands after a newer one never
// replaces it: the next surface would otherwise open on the older order.
let requestSeq = 0;
let storedSeq = 0;

export function getLastStanding(): BadgeStanding | null {
  return lastStanding;
}

/** Rust answers from its cache at once; a due refresh follows as `badge-standing-changed`. */
export function getBadgeStanding(force = false): Promise<BadgeStanding> {
  const seq = ++requestSeq;
  return invoke<BadgeStanding>('get_badge_standing', { force }).then((standing) => {
    if (seq > storedSeq) {
      storedSeq = seq;
      lastStanding = standing;
    }
    return standing;
  });
}

export function getBadgeWindow(setId: string, version: string): Promise<WindowRun[] | null> {
  return invoke<WindowRun[] | null>('get_badge_window', { setId, version });
}

export function getBadgeEarnGuide(setId: string, version: string): Promise<EarnGuide> {
  return invoke<EarnGuide>('get_badge_earn_guide', { setId, version });
}

/**
 * Where the clock sits against a Rust-resolved window. Kept here rather than
 * asked of Rust: it is two comparisons against the wall clock at render time,
 * and asking over IPC every time a tile renders would cost more than the
 * comparison. The parsing that produced the runs is the part Rust owns.
 */
export function windowStatusAt(
  runs: WindowRun[] | null | undefined,
  now: number = Date.now(),
): BadgeWindowStatus | null {
  if (!runs?.length) return null;
  const start = (r: WindowRun) => r.start_ms ?? -Infinity;
  const end = (r: WindowRun) => r.end_ms ?? Infinity;
  if (runs.some((r) => now >= start(r) && now <= end(r))) return 'available';
  if (runs.some((r) => now < start(r))) return 'coming-soon';
  return 'expired';
}

const MAX_TIMER_MS = 6 * 60 * 60 * 1000;

/**
 * Delay until the next window boundary, for a single re-ask. Clamped: a
 * setTimeout delay past 2^31-1 ms fires immediately, which for a boundary a
 * month out would re-ask in a tight loop. `null` = nothing to schedule.
 */
export function refetchDelay(nextChangeMs: number | null | undefined, now: number = Date.now()): number | null {
  if (nextChangeMs == null) return null;
  return Math.min(Math.max(nextChangeMs - now + 500, 1000), MAX_TIMER_MS);
}

/** The short text on an earn chip: "30 min", "20 min × 3d", "2 subs", "Ticket". */
export function earnChipText(step: EarnStep, t: TranslateFn): string {
  switch (step.kind) {
    case 'watch': {
      const base = step.minutes ? formatMinutes(step.minutes, t) : t('reward-earn-watch');
      return step.days ? t('reward-earn-watch-days', { base, days: step.days }) : base;
    }
    case 'subscribe':
      return step.count ? t('reward-earn-subs', { count: step.count }) : t('reward-earn-sub');
    case 'purchase':
      return step.ticket ? t('reward-earn-ticket') : t('reward-earn-paid');
    case 'cheer':
      return 'Bits';
    case 'create':
      return t('reward-earn-creator');
    case 'attend':
      return t('reward-earn-in-person');
    case 'other':
      return t('reward-earn-special');
  }
}

export function earnChipHint(step: EarnStep, t: TranslateFn): string {
  switch (step.kind) {
    case 'watch':
      if (!step.minutes) return t('reward-earn-hint-watch-campaign');
      return step.days
        ? t('reward-earn-hint-watch-days', { time: formatMinutes(step.minutes, t), days: step.days })
        : t('reward-earn-hint-watch', { time: formatMinutes(step.minutes, t) });
    case 'subscribe':
      return step.count
        ? t('reward-earn-hint-subscribe', { count: step.count })
        : t('reward-earn-hint-subscribe-one');
    case 'purchase':
      return step.ticket ? t('reward-earn-hint-ticket') : t('reward-earn-hint-purchase');
    case 'cheer':
      return t('reward-earn-hint-cheer');
    case 'create':
      return t('reward-earn-hint-create');
    case 'attend':
      return t('reward-earn-hint-attend');
    case 'other':
      return t('reward-earn-hint-other');
  }
}

function formatMinutes(minutes: number, t: TranslateFn): string {
  if (minutes < 60 || minutes % 60 !== 0) return t('reward-earn-minutes', { count: minutes });
  return t('reward-earn-hours', { count: minutes / 60 });
}

/** "3d left", "5h left", "ends soon"; empty when the window has no end. */
export function timeLeftLabel(endsMs: number | null, t: TranslateFn, now: number = Date.now()): string {
  if (endsMs == null) return '';
  const left = endsMs - now;
  if (left <= 0) return t('reward-strip-ending');
  const hours = Math.floor(left / 3_600_000);
  if (hours >= 48) return t('reward-strip-days-left', { count: Math.floor(hours / 24) });
  if (hours >= 1) return t('reward-strip-hours-left', { count: hours });
  return t('reward-strip-ends-soon');
}

/** "$17.97" from cents. */
export function usdLabel(cents: number, fmt: AppFormatter): string {
  return fmt.number(cents / 100, { style: 'currency', currency: 'USD' });
}

/** "45m", "6h 20m", "2d 3h": watch time at a glance. */
export function watchTimeLabel(minutes: number, t: TranslateFn): string {
  const m = Math.max(0, Math.round(minutes));
  if (m < 60) return t('reward-strip-watch-minutes', { minutes: m });
  const h = Math.floor(m / 60);
  if (h < 48) {
    return m % 60
      ? t('reward-strip-watch-hours-minutes', { hours: h, minutes: m % 60 })
      : t('reward-strip-watch-hours', { hours: h });
  }
  const days = Math.floor(h / 24);
  return h % 24
    ? t('reward-strip-watch-days-hours', { days, hours: h % 24 })
    : t('reward-strip-watch-days', { days });
}

/** The same countdown as a phrase to finish a sentence: "in 6d", "in 5h", "soon". */
export function closesInLabel(endsMs: number | null, t: TranslateFn, now: number = Date.now()): string {
  if (endsMs == null) return '';
  const hours = Math.floor((endsMs - now) / 3_600_000);
  if (hours >= 48) return t('reward-strip-closes-in-days', { count: Math.floor(hours / 24) });
  if (hours >= 1) return t('reward-strip-closes-in-hours', { count: hours });
  return t('reward-strip-closes-soon');
}
