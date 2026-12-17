import type { PluginTier } from '../../types/plugins';
import { Tooltip } from '../ui/Tooltip';
import { useT } from '../../i18n';

const TIER_CLASS = 'bg-[color-mix(in_srgb,var(--color-text-primary)_8%,transparent)] text-textSecondary';

const TIER_LABEL_KEY: Record<PluginTier, string> = {
  A: 'tier-badge-label-a',
  B: 'tier-badge-label-b',
  C: 'tier-badge-label-c',
};

const TIER_HINT_KEY: Record<PluginTier, string> = {
  A: 'tier-badge-hint-a',
  B: 'tier-badge-hint-b',
  C: 'tier-badge-hint-c',
};

/** Small capability-scope pill (soft, ovular, sentence case) — visually
 *  distinct from the official verified mark and the installed chip. */
const TierBadge = ({ tier }: { tier: PluginTier }) => {
  const t = useT();
  return (
    <Tooltip content={t(TIER_HINT_KEY[tier])}>
      <span
        className={`inline-flex flex-shrink-0 items-center rounded-full px-2 py-0.5 text-[10px] font-medium ${TIER_CLASS}`}
      >
        {t(TIER_LABEL_KEY[tier])}
      </span>
    </Tooltip>
  );
};

export default TierBadge;
