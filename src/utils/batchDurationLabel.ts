import type { TranslateFn } from '../i18n';

export const BATCH_DURATION_DESCRIPTION =
  'In a busy chat, lines can show up to this much later so they arrive in groups that are easier to read. A slow chat shows every line at once, and your own messages and moderation deletes always appear right away.';

export function batchDurationLabel(ms: number, t: TranslateFn): string {
  if (ms <= 0) return t('batch-duration-label-instant');
  return t('batch-duration-label-seconds', { count: Number((ms / 1000).toFixed(2)) });
}
