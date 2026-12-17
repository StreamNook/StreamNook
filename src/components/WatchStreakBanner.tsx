import React from 'react';
import { CheckCircle2, X } from 'lucide-react';
import { Tooltip } from './ui/Tooltip';
import { ACCENT_BUTTON, ACCENT_FILL, BANNER_STYLE, GLAZE_BANNER } from './ui/glazeButtons';
import { WatchStreakFlame } from './icons/WatchStreakFlame';
import { useT } from '../i18n';
import { useFormat } from '../i18n/format';

export interface WatchStreakMilestone {
  milestone_id: string;
  streak_count: number;
  threshold: number;
  share_status: string;
  copo_bonus: number;
}

interface WatchStreakBannerProps {
  milestone: WatchStreakMilestone;
  isStreakMode: boolean;
  onActivateShare: () => void;
  onDismiss: () => void;
  onCancelShare: () => void;
  /** Twitch's answer to the last share. */
  feedback?: 'shared' | 'failed' | null;
}

// The phones' streak banner on the desktop. Share arms the composer: the next message
// sent carries the streak, and the banner says so until then or a cancel.
const surface = `${GLAZE_BANNER} mb-2 flex items-center gap-2.5 pl-3 pr-1.5 py-1.5`;
const quiet =
  'flex-shrink-0 w-7 h-7 flex items-center justify-center rounded-full text-textMuted hover:text-textSecondary hover:bg-glass transition-colors';

/** Twitch took the share: said once, then the banner goes. */
const SharedRow = ({ title }: { title: string }) => (
  <div className={surface} style={BANNER_STYLE} role="status">
    <CheckCircle2 size={15} className="flex-shrink-0 text-success" />
    <span className="min-w-0 flex-1 truncate py-1 text-[13px] font-semibold text-textPrimary">{title}</span>
  </div>
);

/** Twitch did not take it: one line under the banner's own words. */
const FailedLine = () => {
  const t = useT();
  return (
    <span role="alert" className="truncate text-[11.5px] font-medium text-error">
      {t('watch-streak-banner-failed')}
    </span>
  );
};

const WatchStreakBanner: React.FC<WatchStreakBannerProps> = ({
  milestone,
  isStreakMode,
  onActivateShare,
  onDismiss,
  onCancelShare,
  feedback = null,
}) => {
  const t = useT();
  const fmt = useFormat();
  const streakCount = milestone.streak_count;

  if (feedback === 'shared') return <SharedRow title={t('watch-streak-banner-shared')} />;
  const copoBonus = milestone.copo_bonus;

  if (isStreakMode) {
    return (
      <div className={surface} style={BANNER_STYLE} role="status">
        <WatchStreakFlame size={15} className="flex-shrink-0 text-highlight-orange" />
        <span className="min-w-0 flex-1 flex flex-col">
          <span className="truncate text-[13px] font-semibold text-textPrimary">{t('watch-streak-banner-sharing')}</span>
          <span className="truncate text-[11.5px] text-textMuted">{t('watch-streak-banner-sends-next')}</span>
        </span>
        <Tooltip content={t('watch-streak-banner-cancel')} side="top">
          <button onClick={onCancelShare} className={quiet} aria-label={t('watch-streak-banner-cancel')}>
            <X size={13} />
          </button>
        </Tooltip>
      </div>
    );
  }

  return (
    <div className={surface} style={BANNER_STYLE}>
      <WatchStreakFlame size={15} className="flex-shrink-0 text-highlight-orange" />
      <span className="min-w-0 flex-1 flex flex-col">
        <span className="truncate text-[13px]">
          <span className="font-semibold text-textPrimary">{t('watch-streak-banner-title')}</span>
          {streakCount > 0 && (
            <span className="text-textSecondary">
              {' · '}
              {t('watch-streak-banner-streams', { count: streakCount })}
            </span>
          )}
        </span>
        {feedback === 'failed' ? (
          <FailedLine />
        ) : (
          copoBonus > 0 && (
            <span className="truncate text-[11.5px] text-textMuted">
              {t('watch-streak-banner-bonus', { points: fmt.number(copoBonus) })}
            </span>
          )
        )}
      </span>
      <button
        onClick={onActivateShare}
        className={`${ACCENT_BUTTON} flex-shrink-0 h-7 px-3.5 !text-[12px]`}
        style={ACCENT_FILL}
      >
        {t('common-share')}
      </button>
      <Tooltip content={t('common-dismiss')} side="top">
        <button onClick={onDismiss} className={quiet} aria-label={t('watch-streak-banner-dismiss')}>
          <X size={13} />
        </button>
      </Tooltip>
    </div>
  );
};

export default WatchStreakBanner;
