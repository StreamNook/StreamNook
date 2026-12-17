import type { TranslateFn } from '../i18n';

export const streakWording = (count: number, t: TranslateFn): string =>
  t('streak-wording-watch-streak', { count });
