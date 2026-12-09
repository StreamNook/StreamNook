// The bar under a StreamNook badge earned by watching (SN-756): an inset,
// rounded track inside its tile's padding, never along an edge. A badge out of
// reach draws no bar (its line says why instead).
import type { BadgeProgress } from '../../services/badgeProgress';

export function BadgeProgressBar({ progress, className = '' }: { progress: BadgeProgress; className?: string }) {
  if (!progress.reachable) return null;
  const pct = Math.max(0, Math.min(1, progress.fraction)) * 100;
  return (
    <span
      role="progressbar"
      aria-label={`${progress.name}: ${progress.label}`}
      aria-valuemin={0}
      aria-valuemax={progress.goal}
      aria-valuenow={progress.minutes}
      className={`block h-[3px] overflow-hidden rounded-full bg-white/[0.08] ${className}`}
    >
      <span className="block h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
    </span>
  );
}

/** The two quiet lines a tooltip or detail card shows under the name. */
export function BadgeProgressLines({ progress }: { progress: BadgeProgress }) {
  const suffix = progress.kind === 'tenure' ? '' : ' watched';
  return (
    <span className="flex flex-col gap-0.5 tabular-nums">
      {progress.reachable && <span className="text-textPrimary">{progress.label}{suffix}</span>}
      <span className="text-textSecondary">{progress.detail}</span>
    </span>
  );
}
