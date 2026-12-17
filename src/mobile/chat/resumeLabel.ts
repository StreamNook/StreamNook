import { t as translate, type TranslateFn } from '../../i18n';

/** What the resume circle shows once messages arrived while paused: "+1" up to
 *  "+99", then "99+". Never more than three characters, so it fits the circle;
 *  empty before anything arrived (the chevron shows). The iPhone's
 *  ChatListView says the same. */
export function resumeCountText(count: number): string {
  const n = Math.floor(count);
  if (!(n > 0)) return '';
  return n > 99 ? '99+' : `+${n}`;
}

/** How often the shown count may step, so each roll lands before the next one
 *  starts in fast chat. */
export const RESUME_COUNT_STEP_MS = 160;

export function resumeLabel(count: number, t: TranslateFn = translate): string {
  if (count <= 0) return t('m-resume-label-scroll-latest');
  return t('m-resume-label-new-messages', { count });
}
