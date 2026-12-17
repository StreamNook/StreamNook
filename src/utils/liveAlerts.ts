// Desktop's door to a channel's live alerts.
//
// Every bell, menu row and list row sets the state it shows (`on`), never a
// blind toggle, through one chain, so presses apply in the order they were
// made whichever surface made them. Rust decides the stored list; this file
// only orders the calls and words the Copy from Twitch answers.

import { invoke } from '@tauri-apps/api/core';
import type { TranslateFn } from '../i18n';
import type { AppFormatter } from '../i18n/format';

export interface AlertChannelRef {
  provider: string;
  userId?: string | null;
  userLogin?: string | null;
}

let chain: Promise<unknown> = Promise.resolve();

/** Answers the stored state (`null`: no identity). */
export function setLiveAlert(channel: AlertChannelRef, on: boolean): Promise<boolean | null> {
  const run = chain.then(() =>
    invoke<boolean | null>('set_live_alert', {
      provider: channel.provider,
      userId: channel.userId ?? '',
      userLogin: channel.userLogin ?? '',
      on,
    }),
  );
  chain = run.catch(() => undefined);
  return run;
}

export interface CopyAnswer {
  copy_id: number;
  added: string[];
  bells_off: number;
  already: number;
  skipped: number;
  truncated: boolean;
}

// The words below are the phones' (src/mobile/liveAlertsText.ts, the iPhone's
// LiveAlertText), so every app says the same thing.

/** The Which channels line. `mutedCount` is Rust's count of muted channels
 *  you follow: undefined while it loads (or the list is not read), null when
 *  the follow list cannot be read; `rawLength` is the stored list's length. */
export function whichChannelsDetail(
  mutedCount: number | null | undefined,
  rawLength: number,
  t: TranslateFn,
  fmt: Pick<AppFormatter, 'number'>,
): string {
  if (mutedCount === undefined) {
    return rawLength > 0
      ? t('live-alerts-everything-except', { count: fmt.number(rawLength) })
      : t('live-alerts-everything');
  }
  if (mutedCount === null) {
    return rawLength > 0
      ? t('live-alerts-channels-muted', { count: rawLength, shown: fmt.number(rawLength) })
      : t('live-alerts-everything');
  }
  return mutedCount > 0
    ? t('live-alerts-everything-except', { count: fmt.number(mutedCount) })
    : t('live-alerts-everything');
}

export function sheetIntro(
  mutedCount: number | null | undefined,
  rawLength: number,
  t: TranslateFn,
  fmt: Pick<AppFormatter, 'number'>,
): string {
  if (mutedCount === undefined || mutedCount === null) {
    if (rawLength === 0) return t('live-alerts-intro-all');
    return mutedCount === undefined
      ? t('live-alerts-intro-except', { count: fmt.number(rawLength) })
      : t('live-alerts-intro-muted', { count: rawLength, shown: fmt.number(rawLength) });
  }
  return mutedCount > 0
    ? t('live-alerts-intro-except', { count: fmt.number(mutedCount) })
    : t('live-alerts-intro-all');
}

export function copyResultText(
  answer: Partial<CopyAnswer> & Pick<CopyAnswer, 'added' | 'truncated'>,
  t: TranslateFn,
  fmt: Pick<AppFormatter, 'number'>,
): string {
  const n = answer.added.length;
  if (n > 0) {
    return answer.truncated
      ? t('live-alerts-copy-muted-truncated', { count: n, shown: fmt.number(n) })
      : t('live-alerts-copy-muted', { count: n, shown: fmt.number(n) });
  }
  return answer.truncated ? t('live-alerts-copy-nothing-truncated') : t('live-alerts-copy-nothing');
}

const ERROR_KEYS: Record<string, string> = {
  'signed-out': 'live-alerts-error-signed-out',
  'wrong-account': 'live-alerts-error-wrong-account',
  'twitch-error': 'live-alerts-error-twitch',
  busy: 'live-alerts-error-busy',
  stale: 'live-alerts-error-stale',
  'save-failed': 'live-alerts-error-save-failed',
};

/** The result line for a refused copy or undo. Unknown errors read as Twitch not answering. */
export function copyErrorText(err: unknown, t: TranslateFn): string {
  const code = typeof err === 'string' ? err : '';
  return t(ERROR_KEYS[code] ?? ERROR_KEYS['twitch-error']);
}

export function undoResultText(removed: number, t: TranslateFn, fmt: Pick<AppFormatter, 'number'>): string {
  return removed > 0
    ? t('live-alerts-undo-back-on', { count: removed, shown: fmt.number(removed) })
    : t('live-alerts-undo-nothing');
}
