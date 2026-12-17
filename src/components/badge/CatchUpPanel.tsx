import { usdLabel, watchTimeLabel, type CatchUp } from '../../services/badgeStanding';
import { Tooltip } from '../ui/Tooltip';
import { useT } from '../../i18n';
import { useFormat } from '../../i18n/format';

/** What earning everything above takes, in money and in watching. The math
 *  (effort shared within a category, US Tier 1 price) is Rust's `CatchUp`. */
export const CatchUpPanel = ({ totals, stacked = false }: { totals: CatchUp; stacked?: boolean }) => {
  const t = useT();
  const fmt = useFormat();
  const stats: { value: string; label: string }[] = [];
  if (totals.subs > 0) {
    stats.push({ value: usdLabel(totals.sub_cost_cents, fmt), label: t('reward-catch-up-subs', { count: totals.subs }) });
  }
  if (totals.watch_minutes > 0) {
    stats.push({ value: watchTimeLabel(totals.watch_minutes, t), label: t('reward-catch-up-watching') });
  }
  if (totals.tickets > 0) {
    stats.push({ value: String(totals.tickets), label: t('reward-catch-up-passes', { count: totals.tickets }) });
  }
  if (stats.length === 0) return null;

  const notes = [
    t('reward-catch-up-note-shared-badges'),
    totals.random > 0 && t('reward-catch-up-note-random-badges', { count: totals.random }),
    totals.unpriced > 0 && t('reward-catch-up-note-unpriced-badges', { count: totals.unpriced }),
    totals.estimated && t('reward-catch-up-note-estimated-badges'),
  ].filter(Boolean);
  const floor = totals.random > 0 || totals.unpriced > 0;

  return (
    <Tooltip
      content={
        <span className="block space-y-0.5 text-left">
          {notes.map((n) => (
            <span key={String(n)} className="block">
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
        <span className="missing-now-catchup-label">{floor ? t('reward-catch-up-label-at-least') : t('reward-catch-up-label')}</span>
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
