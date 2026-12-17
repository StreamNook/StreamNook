// The Moderation sheet's list rule, the list form of Rust's card rule
// (services/mod_snapshot.rs): rows never move while the sheet is open. A new
// item joins at the end; an item that leaves (decided here or elsewhere,
// expired) keeps its place and settles, saying what happened, until the sheet
// opens again. The settled words match the card's.
import type { UnbanSettled } from '../../components/chat/unbanRequests';
import { t as translate, type TranslateFn } from '../../i18n';

/** The rows to draw: shown rows in their places (live copies where still live), new ones after. */
export function keepInPlace<T>(shown: readonly T[], live: readonly T[], idOf: (row: T) => string): T[] {
  const liveById = new Map(live.map((row) => [idOf(row), row]));
  const shownIds = new Set(shown.map(idOf));
  return [...shown.map((row) => liveById.get(idOf(row)) ?? row), ...live.filter((row) => !shownIds.has(idOf(row)))];
}

/**
 * Once a section has loaded, new items no longer join by themselves (that would push every
 * section below down under a thumb): the shown rows stay as they are (live copies), and the
 * new ones wait behind the section's "N new" pill.
 */
export function keepAndQueue<T>(shown: readonly T[], live: readonly T[], idOf: (row: T) => string): { rows: T[]; waiting: number } {
  const liveById = new Map(live.map((row) => [idOf(row), row]));
  const shownIds = new Set(shown.map(idOf));
  return {
    rows: shown.map((row) => liveById.get(idOf(row)) ?? row),
    waiting: live.filter((row) => !shownIds.has(idOf(row))).length,
  };
}

/** How a held message left the queue, as the AutoMod store last heard it. */
export interface HeldResolution {
  status: string;
  moderator?: string | null;
}

/** Words for a held message someone else decided or Twitch let go (mod_snapshot `held_settled_line`). */
export function heldSettledLine(resolved: HeldResolution | undefined, t: TranslateFn = translate): string {
  const by = resolved?.moderator || null;
  switch (resolved?.status) {
    case 'approved':
      return by ? t('m-moderation-list-allowed-by', { name: by }) : t('m-moderation-list-allowed');
    case 'denied':
      return by ? t('m-moderation-list-denied-by', { name: by }) : t('m-moderation-list-denied');
    default:
      return t('m-moderation-list-expired');
  }
}

/** Words for an unban request answered elsewhere. */
export function requestSettledLine(settled: UnbanSettled | undefined, t: TranslateFn = translate): string {
  const by = settled?.by_name || null;
  switch (settled?.action) {
    case 'approved':
      return by ? t('m-moderation-list-approved-by', { name: by }) : t('m-moderation-list-approved');
    case 'denied':
      return by ? t('m-moderation-list-request-denied-by', { name: by }) : t('m-moderation-list-request-denied');
    case 'unbanned':
      return by ? t('m-moderation-list-unbanned-by', { name: by }) : t('m-moderation-list-unbanned');
    default:
      return t('m-moderation-list-answered');
  }
}

export interface LogRow {
  id: string;
  action: string;
  moderator: string;
  target: string | null;
  target_id: string | null;
  at_ms: number;
  liftable: boolean;
  expires_at_ms?: number | null;
}

const NEWER_ACTIONS = new Set(['ban', 'timeout', 'unban', 'untimeout', 'approve_unban_request']);

/**
 * A newer action for the same chatter makes an older one stale: its words, or
 * null while it is still the newest (mod_snapshot `superseded`).
 */
export function supersededLine(entry: LogRow, log: readonly LogRow[], t: TranslateFn = translate): string | null {
  const target = entry.target_id;
  if (!target) return null;
  let newer: LogRow | null = null;
  for (const b of log) {
    if (b.id === entry.id || b.target_id !== target || b.at_ms <= entry.at_ms || !NEWER_ACTIONS.has(b.action)) continue;
    if (!newer || b.at_ms > newer.at_ms) newer = b;
  }
  if (!newer) return null;
  const who = entry.target ?? t('m-moderation-list-them');
  switch (newer.action) {
    case 'ban':
      return t('m-moderation-list-now-banned-by', { name: newer.moderator });
    case 'timeout':
      return t('m-moderation-list-now-timed-out-by', { name: newer.moderator });
    case 'approve_unban_request':
      return t('m-moderation-list-approved-unban-request', { name: newer.moderator, target: who });
    case 'untimeout':
      return t('m-moderation-list-timeout-lifted-by', { name: newer.moderator });
    default:
      return t('m-moderation-list-unbanned-by', { name: newer.moderator });
  }
}

/** A log entry's Unban or Lift timeout: live, or the words it settled to. */
export type LiftState = { kind: 'none' } | { kind: 'live' } | { kind: 'settled'; line: string };

/** `expired`: the entry's timeout has run out (the row keeps that on a timer). */
export function liftState(entry: LogRow, log: readonly LogRow[], expired: boolean, t: TranslateFn = translate): LiftState {
  if (!entry.liftable || !entry.target_id) return { kind: 'none' };
  const stale = supersededLine(entry, log, t);
  if (stale) return { kind: 'settled', line: stale };
  if (expired) return { kind: 'settled', line: t('m-moderation-list-timeout-ended') };
  return { kind: 'live' };
}

export function hasExpired(entry: Pick<LogRow, 'expires_at_ms'>, now: number): boolean {
  return entry.expires_at_ms != null && entry.expires_at_ms <= now;
}
