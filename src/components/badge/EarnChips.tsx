import { Fragment } from 'react';
import { Clapperboard, Coins, Dices, Eye, MapPin, Radio, Sparkles, Ticket, type LucideIcon } from 'lucide-react';
import { earnChipHint, earnChipText, type EarnPath, type EarnStep } from '../../services/badgeStanding';
import type { EarnChip } from '../../mobile/rewards/rewardsModel';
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
// its width stays bounded however a reward is earned.
const ICONS_ONLY_FROM = 3;

const ChipIcon = ({ kind, ticket, art }: { kind: EarnChip['kind']; ticket: boolean; art?: string | null }) => {
  if (art) return <img src={art} alt="" className="w-3.5 h-3.5 object-contain shrink-0" draggable={false} />;
  const { icon, tint } = DRAWN[kind] ?? DRAWN.other;
  const Icon = kind === 'purchase' && !ticket ? Coins : icon;
  return <Icon size={12} className={`shrink-0 ${tint}`} />;
};

type EarnChipsProps =
  | { earn: EarnPath; chips?: never; icons?: Record<string, string>; iconsOnly?: boolean }
  | { chips: EarnChip[]; earn?: never; icons?: never; iconsOnly?: boolean };

/** One pill rather than a chip per step, so several steps stay compact beside a
 *  title and read as one requirement. Accepts either Rust's structured
 *  `EarnPath` (badges) or Rust's pre-worded `EarnChip[]` (shared strip). */
export const EarnChips = (props: EarnChipsProps) => {
  const t = useT();
  const forceIcons = props.iconsOnly ?? false;
  const chips: EarnChip[] = props.chips
    ? props.chips
    : props.earn.steps.map((step) => ({
        kind: step.kind,
        ticket: step.kind === 'purchase' ? step.ticket : false,
        text: earnChipText(step, t),
        hint: earnChipHint(step, t),
        icon_url: props.icons?.[step.kind] ?? null,
      }));
  if (chips.length === 0) return null;
  const iconsOnly = forceIcons || chips.length >= ICONS_ONLY_FROM;
  return (
    <span className="glaze-inset glaze-chip bg-white/[0.10] inline-flex items-center gap-1.5 h-[22px] px-2 shrink-0 text-[11px] font-medium leading-none text-textPrimary whitespace-nowrap">
      {chips.map((chip, i) => (
        <Fragment key={`${chip.kind}-${i}`}>
          {i > 0 && <span aria-hidden className="w-px h-3 bg-white/15" />}
          <Tooltip content={chip.hint} describe>
            <span className="inline-flex items-center gap-1">
              <ChipIcon kind={chip.kind} ticket={chip.ticket} art={chip.icon_url} />
              {iconsOnly ? <span className="sr-only">{chip.text}</span> : chip.text}
            </span>
          </Tooltip>
        </Fragment>
      ))}
    </span>
  );
};

type ChannelsOnlyNoteProps =
  | { channels: string[]; note?: never; hint?: never }
  | { note: string; hint?: string | null; channels?: never };

export const ChannelsOnlyNote = (props: ChannelsOnlyNoteProps) => {
  const t = useT();
  const fmt = useFormat();
  let label: string;
  let tooltip: string;
  if (props.channels) {
    if (props.channels.length === 0) return null;
    const named = props.channels.length <= 3;
    const names = fmt.list(props.channels);
    label = named
      ? t('reward-earn-only-on', { channels: names })
      : t('reward-earn-only-on-count', { count: props.channels.length });
    tooltip = named ? t('reward-earn-counts-only-on', { channels: names }) : fmt.list(props.channels, 'unit');
  } else {
    if (!props.note) return null;
    label = props.note;
    tooltip = props.hint || props.note;
  }
  return (
    <Tooltip content={tooltip} describe>
      <span className="inline-flex items-center gap-1 min-w-0 whitespace-nowrap text-[11px] text-textMuted">
        <Radio size={11} className="shrink-0" />
        <span className="truncate">{label}</span>
      </span>
    </Tooltip>
  );
};

type RandomDrawNoteProps =
  | { of: number; note?: never; hint?: never }
  | { note: string; hint?: string | null; of?: never };

export const RandomDrawNote = (props: RandomDrawNoteProps) => {
  const t = useT();
  const label = props.note ?? t('reward-earn-random', { count: props.of! });
  const tooltip = props.note ? (props.hint || props.note) : t('reward-earn-random-tip-badges', { count: props.of! });
  return (
    <Tooltip content={tooltip} describe>
      <span className="inline-flex items-center gap-1 shrink-0 whitespace-nowrap text-[11px] text-textMuted">
        <Dices size={11} className="shrink-0" />
        {label}
      </span>
    </Tooltip>
  );
};
