import type { VodProgressSummary } from '../types';
import { vodProgressFraction } from '../utils/vodProgress';
import { CardChip } from './ui/CardChip';
import { useT } from '../i18n';

/**
 * Watched-progress marks for a VOD card. Rust joins `progress` onto every
 * video row it returns, so these are pure presentation: no fetch, no store.
 */

/** How far you got, as an inset rounded track in the gap under the framed
 *  picture, lined up with the card's text: never a line along the picture's
 *  bottom edge running into its rounded corners. Renders nothing when the
 *  video was never watched. Placed inside the picture's frame (the
 *  `relative mb-2` box), it hangs in the 8px gap below it. */
export function VodProgressBar({
  progress,
  lengthSeconds,
}: {
  progress: VodProgressSummary | undefined;
  lengthSeconds: number | undefined;
}) {
  const t = useT();
  const frac = vodProgressFraction(progress, lengthSeconds);
  if (frac == null) return null;
  return (
    <div
      className="pointer-events-none absolute inset-x-1 -bottom-[5.5px] h-[3px] overflow-hidden rounded-full bg-textPrimary/15"
      aria-label={progress?.completed ? t('vod-card-marks-watched') : t('vod-card-marks-watched-percent', { percent: Math.round(frac * 100) })}
    >
      <div className="h-full rounded-full bg-accent" style={{ width: `${frac * 100}%` }} />
    </div>
  );
}

/** A VOD whose broadcast is still live (the recording grows): the stream
 *  cards' own LIVE chip, saying so. */
export function VodRecordingBadge({ status }: { status: string | undefined }) {
  const t = useT();
  if (status !== 'recording') return null;
  return (
    <CardChip kind="live" className="absolute top-1.5 right-1.5">
      {t('vod-card-marks-live-now')}
    </CardChip>
  );
}
