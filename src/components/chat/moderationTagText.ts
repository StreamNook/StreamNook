import { t as defaultT, type TranslateFn } from '../../i18n';
import type { ModerationContext } from '../../stores/chatConnectionStore';
import { formatDuration } from '../../utils/timeoutRamp';

/** Longest moderator name the tag shows whole; longer ones end in an ellipsis
 *  and the full name moves to the tooltip, so the pill never wraps the row. */
const MAX_NAME = 14;

export function shortModName(name: string): string {
  return name.length > MAX_NAME ? `${name.slice(0, MAX_NAME - 1)}…` : name;
}

/** The Strikethrough style's bracket: "[timed out for 10m by kay_lee]". */
export function strikeTagText(context: ModerationContext, t: TranslateFn = defaultT): string {
  const name = context.by ? shortModName(context.by) : null;
  if (context.type === 'timeout') {
    if (context.duration) {
      const length = formatDuration(context.duration);
      return name
        ? t('moderation-tag-strike-timeout-for-by', { length, name })
        : t('moderation-tag-strike-timeout-for', { length });
    }
    return name
      ? t('moderation-tag-strike-timeout-by', { name })
      : t('moderation-tag-strike-timeout');
  }
  if (context.type === 'ban') {
    return name ? t('moderation-tag-strike-ban-by', { name }) : t('moderation-tag-strike-ban');
  }
  return name ? t('moderation-tag-strike-deleted-by', { name }) : t('moderation-tag-strike-deleted-mod');
}

/** The tag's hover text: the reason, and the full name when it was cut.
 *  Null when the tag already says everything. */
export function modTagTooltip(context: ModerationContext, t: TranslateFn = defaultT): string | null {
  const lines = modTagTooltipLines(context, t);
  return lines.length ? lines.join(' · ') : null;
}

/** The tooltip one fact per line: who, then why. */
export function modTagTooltipLines(context: ModerationContext, t: TranslateFn = defaultT): string[] {
  const lines: string[] = [];
  if (context.by && shortModName(context.by) !== context.by) {
    lines.push(t('moderation-tag-tip-by', { name: context.by }));
  }
  if (context.reason) lines.push(t('moderation-tag-tip-reason', { reason: context.reason }));
  return lines;
}

/** The whole tag in a sentence, for screen readers. */
export function modTagSpoken(context: ModerationContext, t: TranslateFn = defaultT): string {
  const what =
    context.type === 'timeout'
      ? context.duration
        ? t('moderation-tag-timed-out-for', { length: formatDuration(context.duration) })
        : t('moderation-tag-timed-out')
      : context.type === 'ban'
        ? t('moderation-tag-banned')
        : t('moderation-tag-deleted');
  if (context.by && context.reason) {
    return t('moderation-tag-spoken-by-reason', { what, name: context.by, reason: context.reason });
  }
  if (context.by) return t('moderation-tag-spoken-by', { what, name: context.by });
  if (context.reason) return t('moderation-tag-spoken-reason', { what, reason: context.reason });
  return what;
}

/** Whether two rows' moderation draws the same, for the chat row memos. */
export function sameModerationContext(
  a: ModerationContext | null | undefined,
  b: ModerationContext | null | undefined,
): boolean {
  return (
    a?.type === b?.type &&
    a?.duration === b?.duration &&
    a?.by === b?.by &&
    a?.reason === b?.reason
  );
}
