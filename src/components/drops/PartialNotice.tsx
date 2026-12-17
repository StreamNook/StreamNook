import { ArrowClockwise, CloudSlash } from 'phosphor-react';
import { partialNotice } from './partialRetry';
import type { PartialRetry } from './partialRetry';
import { useT } from '../../i18n';

export function PartialNotice({ retry, className = '' }: { retry: PartialRetry; className?: string }) {
  const t = useT();
  if (!retry.notice) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex items-center gap-2 rounded-xl bg-textPrimary/[0.06] px-3 py-2 text-xs text-textSecondary ${className}`.trim()}
    >
      <CloudSlash size={14} weight="bold" aria-hidden="true" className="shrink-0" />
      <span className="min-w-0 flex-1">{partialNotice(retry.notice.cause, retry.notice.secondsLeft, t)}</span>
      <button
        type="button"
        onClick={retry.retryNow}
        className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 font-medium text-textPrimary hover:bg-textPrimary/10"
      >
        <ArrowClockwise size={12} weight="bold" aria-hidden="true" />
        {t('partial-notice-retry-now')}
      </button>
    </div>
  );
}
