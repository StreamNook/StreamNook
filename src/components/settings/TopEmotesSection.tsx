import { useContext, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Smile } from 'lucide-react';
import { Tooltip } from '../ui/Tooltip';
import { useT } from '../../i18n';
import { useFormat } from '../../i18n/format';
import { getEmoteUsageSummary, type EmoteUsageSummary } from '../../services/supabaseService';
import { ProfileAccentContext, ProfileCompactContext } from './profileAccentContext';

const containerV = { hidden: {}, show: { transition: { staggerChildren: 0.03 } } };
const itemV = {
  hidden: { opacity: 0, scale: 0.9 },
  show: { opacity: 1, scale: 1, transition: { duration: 0.22, ease: 'easeOut' as const } },
};

const TopEmotesSection = ({ userId }: { userId: string }) => {
  const t = useT();
  const fmt = useFormat();
  const [summary, setSummary] = useState<EmoteUsageSummary | null>(null);

  useEffect(() => {
    let alive = true;
    getEmoteUsageSummary(userId, 12)
      .then((s) => { if (alive) setSummary(s); })
      .catch(() => { if (alive) setSummary({ top: [], uniqueCount: 0, totalCount: 0 }); });
    return () => { alive = false; };
  }, [userId]);

  const accentRgb = useContext(ProfileAccentContext);
  const compact = useContext(ProfileCompactContext);

  return (
    <div
      className={compact ? 'chrome-glaze sn-watch-card !p-3.5' : 'chrome-glaze sn-watch-card'}
      style={accentRgb ? { borderColor: `rgba(${accentRgb}, 0.3)` } : undefined}
    >
      <div className={`flex items-start gap-2.5 ${compact ? 'mb-3' : 'mb-3.5'}`}>
        <span className="mt-0.5 inline-flex flex-shrink-0" style={{ color: 'var(--color-highlight-orange, #fb923c)' }}>
          <Smile size={16} strokeWidth={2.3} />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h4 className="text-[15px] font-semibold leading-tight text-textPrimary">
            {t('top-emotes-section-title')}
          </h4>
          <span className="font-mono text-[10.5px] uppercase tracking-[0.08em] tabular-nums text-textMuted">
            {summary && summary.uniqueCount > 0
              ? t('top-emotes-section-summary', {
                  unique: summary.uniqueCount,
                  total: summary.totalCount,
                  uniqueShown: fmt.number(summary.uniqueCount),
                  totalShown: fmt.number(summary.totalCount),
                })
              : t('top-emotes-section-most-used')}
          </span>
        </div>
      </div>

      {summary === null ? null : summary.top.length === 0 ? (
        <p className="text-sm italic text-textSecondary">
          {t('top-emotes-section-empty')}
        </p>
      ) : (
        <motion.div
          variants={containerV}
          initial="hidden"
          animate="show"
          className={`grid grid-cols-4 sm:grid-cols-6 ${compact ? 'gap-2' : 'gap-2.5'}`}
        >
          {summary.top.map((e, i) => (
            <Tooltip
              key={e.emote_id}
              content={`${e.emote_name} · ${fmt.number(e.count)} · ${e.provider.toUpperCase()}`}
              side="top"
            >
              <motion.div
                variants={itemV}
                className={`glaze-inset rounded-[10px] flex flex-col items-center gap-1.5 p-2.5 ${
                  i === 0 ? 'ring-1 ring-accent/35' : ''
                }`}
              >
                <div className="flex h-10 items-center justify-center">
                  {e.image_url ? (
                    <img
                      src={e.image_url}
                      alt={e.emote_name}
                      className="max-h-10 max-w-full object-contain"
                      loading="lazy"
                    />
                  ) : (
                    <span className="truncate text-[10px] text-textMuted">{e.emote_name}</span>
                  )}
                </div>
                <span className="font-mono text-[11px] font-semibold tabular-nums text-textPrimary">
                  {fmt.number(e.count)}
                </span>
              </motion.div>
            </Tooltip>
          ))}
        </motion.div>
      )}
    </div>
  );
};

export default TopEmotesSection;
