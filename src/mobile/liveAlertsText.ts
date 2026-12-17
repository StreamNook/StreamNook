// Every sentence the phones show about live alerts: the Which channels detail,
// the sheet's intro and Copy from Twitch's result line. Pure, so the wording is
// tested in one place.
import { t as translate, type TranslateFn } from '../i18n';
import type { CopyAnswer, CopyCode } from './notifyChannels';

/** The Which channels row's detail. `mutedCount` is Rust's count of muted
 *  channels you follow: undefined while it loads, null when the follow list
 *  cannot be read; `rawLength` is the stored list's length. */
export function whichChannelsDetail(
  mutedCount: number | null | undefined,
  rawLength: number,
  t: TranslateFn = translate,
): string {
  if (mutedCount === undefined) {
    return rawLength > 0 ? t('m-live-alerts-text-everything-except', { count: rawLength }) : t('m-live-alerts-text-everything');
  }
  if (mutedCount === null) {
    return rawLength > 0 ? t('m-live-alerts-text-channels-muted', { count: rawLength }) : t('m-live-alerts-text-everything');
  }
  return mutedCount > 0 ? t('m-live-alerts-text-everything-except', { count: mutedCount }) : t('m-live-alerts-text-everything');
}

/** The sheet's opening line, from the same numbers. */
export function sheetIntro(mutedCount: number | null | undefined, rawLength: number, t: TranslateFn = translate): string {
  if (mutedCount === undefined || mutedCount === null) {
    if (rawLength === 0) return t('m-live-alerts-text-intro-all');
    return mutedCount === undefined
      ? t('m-live-alerts-text-intro-except', { count: rawLength })
      : t('m-live-alerts-text-intro-muted', { count: rawLength });
  }
  return mutedCount > 0 ? t('m-live-alerts-text-intro-except', { count: mutedCount }) : t('m-live-alerts-text-intro-all');
}

/** What one Copy from Twitch did. */
export function copyResultText(answer: Pick<CopyAnswer, 'added' | 'truncated'>, t: TranslateFn = translate): string {
  const n = answer.added.length;
  if (n > 0) {
    return answer.truncated
      ? t('m-live-alerts-text-copy-muted-truncated', { count: n })
      : t('m-live-alerts-text-copy-muted', { count: n });
  }
  return answer.truncated ? t('m-live-alerts-text-copy-nothing-truncated') : t('m-live-alerts-text-copy-nothing');
}

/** Why a Copy or an Undo did nothing. */
export function copyErrorText(code: CopyCode, t: TranslateFn = translate): string {
  switch (code) {
    case 'signed-out':
      return t('m-live-alerts-text-error-signed-out');
    case 'wrong-account':
      return t('m-live-alerts-text-error-wrong-account');
    case 'busy':
      return t('m-live-alerts-text-error-busy');
    case 'stale':
      return t('m-live-alerts-text-error-stale');
    case 'save-failed':
      return t('m-live-alerts-text-error-save-failed');
    case 'twitch-error':
    default:
      return t('m-live-alerts-text-error-twitch');
  }
}

/** What an Undo did. */
export function undoResultText(removed: number, t: TranslateFn = translate): string {
  return removed > 0 ? t('m-live-alerts-text-undo-back-on', { count: removed }) : t('m-live-alerts-text-undo-nothing');
}
