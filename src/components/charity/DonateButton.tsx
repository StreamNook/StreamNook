// The Donate control for a channel's Twitch Charity fundraiser, beside
// Subscribe on every surface that offers it. Presentation only: Rust reads the
// campaign and words every number (`services/charity.rs`), and the click opens
// Twitch's own Donate page in the signed-in panel (`open_charity_window`).
import { HandHeart } from 'lucide-react';
import type { CharityCampaign } from '../../types';
import { Tooltip } from '../ui/Tooltip';
import { useT } from '../../i18n';

/** The charity's own logo, round, or the hand-heart when it has none. */
export function CharityMark({ campaign, size }: { campaign: CharityCampaign; size: number }) {
  if (campaign.charity_logo_url) {
    return (
      <img
        src={campaign.charity_logo_url}
        alt=""
        width={size}
        height={size}
        className="shrink-0 rounded-full bg-white object-cover ring-1 ring-white/25"
        style={{ width: size, height: size }}
        referrerPolicy="no-referrer"
        draggable={false}
      />
    );
  }
  return <HandHeart aria-hidden className="shrink-0 text-pink-300" style={{ width: size, height: size }} />;
}

/** The inset progress track toward the goal; nothing without a goal.
 *  `trackClassName` fills the empty part: white over a stream (the default),
 *  the theme's text tint on a chat card, so it still reads on a light theme. */
export function CharityProgress({
  campaign,
  trackClassName = 'bg-white/25',
}: {
  campaign: CharityCampaign;
  trackClassName?: string;
}) {
  if (campaign.percent == null) return null;
  return (
    <div
      // The empty part must still read as a track over a bright stream.
      className={`h-[3px] w-full overflow-hidden rounded-full ${trackClassName}`}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={campaign.percent}
      aria-label={campaign.progress_text}
    >
      <div
        className="h-full rounded-full bg-pink-400"
        // A sliver still shows for a fundraiser that has only just begun.
        style={{ width: `${Math.max(campaign.percent, campaign.raised > 0 ? 2 : 0)}%` }}
      />
    </div>
  );
}

/** The charity's logo, then "Fundraising for" over its name: the head of the
 *  hover card and of the open fundraiser card at the top of chat. */
export function CharityHeading({ campaign }: { campaign: CharityCampaign }) {
  const t = useT();
  return (
    <div className="flex items-center gap-2">
      <CharityMark campaign={campaign} size={28} />
      <div className="min-w-0">
        <div className="text-[11px] leading-tight text-textSecondary">{t('donate-button-fundraising-for')}</div>
        <div className="truncate text-[13px] font-semibold leading-tight text-textPrimary">{campaign.charity_name}</div>
      </div>
    </div>
  );
}

/** What the fundraiser is, for the hover card: the charity, then the progress. */
export function CharityCard({ campaign }: { campaign: CharityCampaign }) {
  return (
    // Left-aligned: the tooltip centers its text, which floated these lines
    // away from the logo they belong to.
    <div className="flex w-56 flex-col gap-2 py-0.5 text-left">
      <CharityHeading campaign={campaign} />
      <div className="flex flex-col gap-1">
        <CharityProgress campaign={campaign} />
        <div className="text-[12px] text-textSecondary tabular-nums">{campaign.progress_text}</div>
      </div>
    </div>
  );
}

interface DonateButtonProps {
  campaign: CharityCampaign;
  onClick: () => void;
  /** The button's own classes, so it matches the Subscribe beside it. */
  className: string;
  /** Size of the charity's logo inside the button. */
  markSize?: number;
  side?: 'top' | 'bottom' | 'left' | 'right';
  /** Logo only, for a row of icon buttons (a MultiNook tile's). */
  iconOnly?: boolean;
  /** Logo before the word, where the Subscribe beside it leads with its badge. */
  markFirst?: boolean;
}

/** "Donate" with the charity's logo, the way Subscribe carries its badge. */
export function DonateButton({
  campaign,
  onClick,
  className,
  markSize = 20,
  side = 'bottom',
  iconOnly = false,
  markFirst = false,
}: DonateButtonProps) {
  const t = useT();
  const mark = <CharityMark campaign={campaign} size={markSize} />;
  return (
    <Tooltip content={<CharityCard campaign={campaign} />} side={side} describe>
      <button type="button" onClick={onClick} className={className} aria-label={t('donate-button-aria', { name: campaign.charity_name })}>
        {markFirst && mark}
        {!iconOnly && <span>{t('donate-button-label')}</span>}
        {!markFirst && mark}
      </button>
    </Tooltip>
  );
}
