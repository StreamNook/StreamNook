// A Legendary emote's name with the rarity word it ends with in its tier's
// color, and the translated rarity word on its own. The colors are the
// --legendary-* tokens in globals.css.
import { useT } from '../../i18n';
import {
  LEGENDARY_TIER_WORD_KEY,
  isLegendaryTier,
  splitLegendaryName,
  type LegendaryMark,
  type LegendaryTier,
} from '../../utils/legendaryName';

export function LegendaryName({ name, legendary }: { name: string; legendary?: LegendaryMark | null }) {
  const split = legendary ? splitLegendaryName(name, legendary) : null;
  if (!legendary || !split) return <>{name}</>;
  return (
    <>
      {split.family}
      <span className="sn-legendary-ink" data-tier={legendary.tier}>
        {split.suffix}
      </span>
    </>
  );
}

export function LegendaryTierWord({ tier, className }: { tier: LegendaryTier; className?: string }) {
  const t = useT();
  if (!isLegendaryTier(tier)) return null;
  return (
    <span className={className ? `sn-legendary-ink ${className}` : 'sn-legendary-ink'} data-tier={tier}>
      {t(LEGENDARY_TIER_WORD_KEY[tier])}
    </span>
  );
}
