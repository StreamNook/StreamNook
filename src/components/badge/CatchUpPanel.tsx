import { usdLabel, watchTimeLabel, type CatchUp } from '../../services/badgeStanding';
import type { CatchUpView } from '../../mobile/rewards/rewardsModel';
import { Tooltip } from '../ui/Tooltip';
import { useT } from '../../i18n';
import { useFormat } from '../../i18n/format';

type CatchUpPanelProps =
  | { totals: CatchUp; view?: never; stacked?: boolean }
  | { view: CatchUpView; totals?: never; stacked?: boolean };

/** What earning everything above takes, in money and in watching. Accepts
 *  either Rust's numeric `CatchUp` (badges) or Rust's pre-worded `CatchUpView`
 *  (emotes / shared strip). */
export const CatchUpPanel = (props: CatchUpPanelProps) => {
  const t = useT();
  const fmt = useFormat();
  const stacked = props.stacked ?? false;

  let label: string;
  let stats: { value: string; label: string }[];
  let notes: string[];

  if (props.view) {
    label = props.view.label;
    stats = props.view.stats;
    notes = props.view.notes;
  } else {
    const totals = props.totals;
    stats = [];
    if (totals.subs > 0) {
      stats.push({ value: usdLabel(totals.sub_cost_cents, fmt), label: t('reward-catch-up-subs', { count: totals.subs }) });
    }
    if (totals.watch_minutes > 0) {
      stats.push({ value: watchTimeLabel(totals.watch_minutes, t), label: t('reward-catch-up-watching') });
    }
    if (totals.tickets > 0) {
      stats.push({ value: String(totals.tickets), label: t('reward-catch-up-passes', { count: totals.tickets }) });
    }
    notes = [
      t('reward-catch-up-note-shared-badges'),
      totals.random > 0 && t('reward-catch-up-note-random-badges', { count: totals.random }),
      totals.unpriced > 0 && t('reward-catch-up-note-unpriced-badges', { count: totals.unpriced }),
      totals.estimated && t('reward-catch-up-note-estimated-badges'),
    ].filter((n): n is string => Boolean(n));
    const floor = totals.random > 0 || totals.unpriced > 0;
    label = floor ? t('reward-catch-up-label-at-least') : t('reward-catch-up-label');
  }

  if (stats.length === 0) return null;

  return (
    <Tooltip
      content={
        <span className="block space-y-0.5 text-left">
          {notes.map((n) => (
            <span key={n} className="block">
              {n}
            </span>
          ))}
        </span>
      }
    >
      <div
        className={`missing-now-catchup glaze-inset${stacked ? ' missing-now-catchup--stacked' : ''}`}
        aria-description={notes.join(' ')}
      >
        <span className="missing-now-catchup-label">{label}</span>
        <div className="missing-now-stats">
          {stats.map((s) => (
            <div key={s.label} className="missing-now-stat">
              <span className="missing-now-stat-value">{s.value}</span>
              <span className="missing-now-stat-label">{s.label}</span>
            </div>
          ))}
        </div>
      </div>
    </Tooltip>
  );
};
