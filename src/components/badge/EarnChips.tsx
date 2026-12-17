import { Fragment } from 'react';
import { Clapperboard, Coins, Dices, Eye, MapPin, Radio, Sparkles, Ticket, type LucideIcon } from 'lucide-react';
import { earnChipHint, earnChipText, type EarnPath, type EarnStep } from '../../services/badgeStanding';
import { Tooltip } from '../ui/Tooltip';
import { useT } from '../../i18n';
import { useFormat } from '../../i18n/format';

// Drawn icons, one hue per way of earning, for the kinds Twitch has no art for.
// Subscribing and Bits use Twitch's own badge art when the standing carries it.
const DRAWN: Record<EarnStep['kind'], { icon: LucideIcon; tint: string }> = {
  watch: { icon: Eye, tint: 'text-sky-300' },
  subscribe: { icon: Sparkles, tint: 'text-violet-300' },
  purchase: { icon: Ticket, tint: 'text-amber-300' },
  cheer: { icon: Sparkles, tint: 'text-fuchsia-300' },
  create: { icon: Clapperboard, tint: 'text-rose-300' },
  attend: { icon: MapPin, tint: 'text-emerald-300' },
  other: { icon: Sparkles, tint: 'text-textSecondary' },
};

// Past this many steps the pill shows icons only (each keeps its tooltip), so
// its width stays bounded however a badge is earned.
const ICONS_ONLY_FROM = 3;

const StepIcon = ({ step, art }: { step: EarnStep; art?: string }) => {
  if (art) return <img src={art} alt="" className="w-3.5 h-3.5 object-contain shrink-0" draggable={false} />;
  const { icon, tint } = DRAWN[step.kind];
  const Icon = step.kind === 'purchase' && !step.ticket ? Coins : icon;
  return <Icon size={12} className={`shrink-0 ${tint}`} />;
};

/** One pill rather than a chip per step, so several steps stay compact beside a
 *  title and read as one requirement. The classification is Rust's
 *  (badge_earn.rs), and so is the Twitch art (`icons`, by step kind). A random
 *  draw is shown separately with `RandomDrawNote`. */
export const EarnChips = ({
  earn,
  icons,
  iconsOnly: forceIcons = false,
}: {
  earn: EarnPath;
  icons?: Record<string, string>;
  iconsOnly?: boolean;
}) => {
  const t = useT();
  if (earn.steps.length === 0) return null;
  const iconsOnly = forceIcons || earn.steps.length >= ICONS_ONLY_FROM;
  return (
    <span className="glaze-inset glaze-chip bg-white/[0.10] inline-flex items-center gap-1.5 h-[22px] px-2 shrink-0 text-[11px] font-medium leading-none text-textPrimary whitespace-nowrap">
      {earn.steps.map((step, i) => (
        <Fragment key={`${step.kind}-${i}`}>
          {i > 0 && <span aria-hidden className="w-px h-3 bg-white/15" />}
          <Tooltip content={earnChipHint(step, t)} describe>
            <span className="inline-flex items-center gap-1">
              <StepIcon step={step} art={icons?.[step.kind]} />
              {iconsOnly ? <span className="sr-only">{earnChipText(step, t)}</span> : earnChipText(step, t)}
            </span>
          </Tooltip>
        </Fragment>
      ))}
    </span>
  );
};

export const ChannelsOnlyNote = ({ channels }: { channels: string[] }) => {
  const t = useT();
  const fmt = useFormat();
  if (channels.length === 0) return null;
  const named = channels.length <= 3;
  const names = fmt.list(channels);
  const label = named
    ? t('reward-earn-only-on', { channels: names })
    : t('reward-earn-only-on-count', { count: channels.length });
  return (
    <Tooltip content={named ? t('reward-earn-counts-only-on', { channels: names }) : fmt.list(channels, 'unit')} describe>
      <span className="inline-flex items-center gap-1 min-w-0 whitespace-nowrap text-[11px] text-textMuted">
        <Radio size={11} className="shrink-0" />
        <span className="truncate">{label}</span>
      </span>
    </Tooltip>
  );
};

export const RandomDrawNote = ({ of }: { of: number }) => {
  const t = useT();
  return (
    <Tooltip content={t('reward-earn-random-tip-badges', { count: of })} describe>
      <span className="inline-flex items-center gap-1 shrink-0 whitespace-nowrap text-[11px] text-textMuted">
        <Dices size={11} className="shrink-0" />
        {t('reward-earn-random', { count: of })}
      </span>
    </Tooltip>
  );
};
