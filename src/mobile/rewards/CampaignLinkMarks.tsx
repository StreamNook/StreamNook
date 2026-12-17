import { Warning } from 'phosphor-react';
import { useT } from '../../i18n';
import type { CampaignCard } from './rewardsModel';

/** The warning mark on an available campaign that needs a linked game
 *  account, named by Rust's line so a screen reader says what it means. */
export function CampaignLinkMark({ card }: { card: Pick<CampaignCard, 'needs_link' | 'link_prompt'> }) {
  if (!card.needs_link || !card.link_prompt) return null;
  return (
    <span role="img" aria-label={card.link_prompt} className="inline-flex shrink-0">
      <Warning size={14} className="text-warning" aria-hidden="true" />
    </span>
  );
}

/** An in-progress campaign that needs a linked game account: the mark and
 *  the words, under its progress bar. Its minutes still count. */
export function CampaignLinkToClaim({ card }: { card: Pick<CampaignCard, 'needs_link' | 'link_prompt'> }) {
  const t = useT();
  if (!card.needs_link || !card.link_prompt) return null;
  return (
    <div className="flex items-center gap-1 mt-1.5 text-[11.5px] text-textSecondary" title={card.link_prompt}>
      <Warning size={12} className="text-warning shrink-0" aria-hidden="true" />
      <span>{t('m-campaign-link-marks-link-to-claim')}</span>
    </div>
  );
}
