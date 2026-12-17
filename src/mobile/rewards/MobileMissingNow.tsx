// The badges the signed-in account does not own that can be earned right now,
// above the badge wall. The strip, its order, its state and every word on it
// come ready from Rust (`get_badge_wall`, services/badge_wall.rs); this only
// lays it out at phone density.
import { Fragment, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Clapperboard, Coins, Dices, Eye, Info, MapPin, Radio, Sparkles, Ticket, type LucideIcon } from 'lucide-react';
import { CardChip } from '../../components/ui/CardChip';
import { SharpBadgeImg } from '../../components/badge/SharpBadgeImg';
import { CampaignLinkMark } from './CampaignLinkMarks';
import { useT } from '../../i18n';
import { useFormat } from '../../i18n/format';
import { Rich } from '../../i18n/Rich';
import { RewardsPopover } from './RewardsPopover';
import type { CatchUp, EarnChip, MissingNow, MissingRow } from './rewardsModel';

const COLLAPSED_ROWS = 4;

const DRAWN: Record<EarnChip['kind'], { icon: LucideIcon; tint: string }> = {
  watch: { icon: Eye, tint: 'text-sky-300' },
  subscribe: { icon: Sparkles, tint: 'text-violet-300' },
  purchase: { icon: Ticket, tint: 'text-amber-300' },
  cheer: { icon: Sparkles, tint: 'text-fuchsia-300' },
  create: { icon: Clapperboard, tint: 'text-rose-300' },
  attend: { icon: MapPin, tint: 'text-emerald-300' },
  other: { icon: Sparkles, tint: 'text-textSecondary' },
};

const ChipIcon = ({ chip }: { chip: EarnChip }) => {
  if (chip.icon_url) {
    return <img src={chip.icon_url} alt="" className="w-3.5 h-3.5 object-contain shrink-0" draggable={false} />;
  }
  const { icon, tint } = DRAWN[chip.kind];
  const Icon = chip.kind === 'purchase' && !chip.ticket ? Coins : icon;
  return <Icon size={12} className={`shrink-0 ${tint}`} />;
};

/**
 * Its own tap target: the long form of each step ("Watch 30m on 3 different
 * days") is a desktop `title`, which a finger cannot open, so a tap on the
 * pill shows it and a tap anywhere else on the row still opens the badge.
 */
const EarnPill = ({ chips, iconsOnly, title }: { chips: EarnChip[]; iconsOnly: boolean; title: string }) => {
  const t = useT();
  const fmt = useFormat();
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLButtonElement>(null);
  if (chips.length === 0) return null;
  return (
    <>
      {/* The padding, taken back by the negative margin, grows the 22 px pill
          to a finger-sized target without moving anything around it. */}
      <button
        ref={anchor}
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={t('m-mobile-missing-now-earn-aria', { steps: fmt.list(chips.map((c) => c.hint)) })}
        className="pointer-events-auto shrink-0 flex items-center -my-2.5 py-2.5 -mx-1 px-1 active:opacity-70 transition-opacity"
      >
        <span className="glaze-inset glaze-chip bg-white/[0.10] inline-flex items-center gap-1.5 h-[22px] px-2 text-[11px] font-medium leading-none text-textPrimary whitespace-nowrap">
          {chips.map((chip, i) => (
            <Fragment key={`${chip.kind}-${i}`}>
              {i > 0 && <span aria-hidden className="w-px h-3 bg-white/15" />}
              <span className="inline-flex items-center gap-1">
                <ChipIcon chip={chip} />
                {!iconsOnly && chip.text}
              </span>
            </Fragment>
          ))}
        </span>
      </button>
      <RewardsPopover
        open={open}
        onClose={() => setOpen(false)}
        anchor={anchor}
        width={264}
        role="dialog"
        label={t('m-mobile-missing-now-earn-label', { title })}
      >
        <div className="flex flex-col gap-2 px-2.5 py-2">
          {chips.map((chip, i) => (
            <div key={`${chip.kind}-${i}`} className="flex items-start gap-2">
              <span className="mt-[3px] flex">
                <ChipIcon chip={chip} />
              </span>
              <span className="text-[12.5px] leading-snug text-textSecondary">{chip.hint}</span>
            </div>
          ))}
        </div>
      </RewardsPopover>
    </>
  );
};

const CatchUpPanel = ({ catchUp }: { catchUp: CatchUp }) => {
  const t = useT();
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLButtonElement>(null);
  return (
    <div className="pb-2.5">
      <div className="missing-now-catchup glaze-inset missing-now-catchup--stacked">
        <div className="flex items-center gap-1">
          <span className="missing-now-catchup-label flex-1 min-w-0">{catchUp.label}</span>
          {catchUp.notes.length > 0 && (
            // Desktop shows these on hover; a phone needs something to tap.
            <button
              ref={anchor}
              type="button"
              onClick={() => setOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={open}
              aria-label={t('m-mobile-missing-now-counted')}
              className="shrink-0 -my-2 -mr-2 w-8 h-8 flex items-center justify-center text-textMuted active:opacity-60 transition-opacity"
            >
              <Info size={13} aria-hidden />
            </button>
          )}
        </div>
        <div className="missing-now-stats">
          {catchUp.stats.map((s) => (
            <div key={s.label} className="missing-now-stat">
              <span className="missing-now-stat-value">{s.value}</span>
              <span className="missing-now-stat-label">{s.label}</span>
            </div>
          ))}
        </div>
      </div>
      <RewardsPopover
        open={open}
        onClose={() => setOpen(false)}
        anchor={anchor}
        width={280}
        align="end"
        role="dialog"
        label={t('m-mobile-missing-now-counted')}
      >
        <div className="flex flex-col gap-2 px-2.5 py-2">
          {catchUp.notes.map((note) => (
            <p key={note} className="text-[12.5px] leading-snug text-textSecondary">
              {note}
            </p>
          ))}
        </div>
      </RewardsPopover>
    </div>
  );
};

/**
 * One earnable badge. A full-size button under the row opens the badge, and
 * the earn pill sits above it as its own button: nesting one button in another
 * is invalid and a tap on the pill would also open the sheet.
 */
/** Narrower than this, a title stops reading; the chips give way first. */
const MIN_TITLE_PX = 88;
/** The gaps on the title line: title to chips, chips to time. */
const LINE_GAPS_PX = 6 + 12;

const MissingRowItem = ({
  row,
  onOpen,
  renderImage,
}: {
  row: MissingRow;
  onOpen: (key: string, row: MissingRow) => void;
  renderImage?: (row: MissingRow) => ReactNode;
}) => {
  // Overflow squeezes in place, in a fixed order: the chips drop their words
  // and keep their icons, then the title wraps and ends in an ellipsis. Every
  // row keeps one height and nothing moves under it; the time never wraps.
  const lineRef = useRef<HTMLDivElement>(null);
  const chipsRef = useRef<HTMLSpanElement>(null);
  const timeRef = useRef<HTMLSpanElement>(null);
  const fullChipsPx = useRef(0);
  const [squeezed, setSqueezed] = useState(false);
  useLayoutEffect(() => {
    const line = lineRef.current;
    if (!line || row.chips.length === 0) return;
    const fit = () => {
      if (!squeezed && chipsRef.current) fullChipsPx.current = chipsRef.current.offsetWidth;
      const room = line.clientWidth - (timeRef.current?.offsetWidth ?? 0) - LINE_GAPS_PX;
      setSqueezed(room - fullChipsPx.current < MIN_TITLE_PX);
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(line);
    return () => observer.disconnect();
  }, [squeezed, row.chips, row.time_left]);
  const hasNote = !!(row.random_note || row.channels_note || (row.needs_link && row.link_prompt));
  const progressPct =
    row.progress && row.progress.total > 0
      ? Math.max(0, Math.min(100, Math.round((row.progress.done / row.progress.total) * 100)))
      : 0;

  return (
  <div className="glass-panel relative [&:has(>.sn-missing-open:active)]:opacity-80">
    <button
      type="button"
      onClick={() => onOpen(row.key, row)}
      aria-label={[row.title, row.random_note, row.channels_note, row.progress?.line, row.time_left].filter(Boolean).join(', ')}
      className="sn-missing-open absolute inset-0 w-full rounded-[inherit]"
    />
    <div className="relative pointer-events-none flex items-center gap-3 px-3 py-2">
      {renderImage ? (
        renderImage(row)
      ) : (
        <SharpBadgeImg
          src={row.image}
          art={row.art}
          cssPx={36}
          alt=""
          className="w-9 h-9 object-contain shrink-0"
          draggable={false}
        />
      )}
      <div className={`flex-1 min-w-0 flex flex-col justify-center ${row.progress ? 'min-h-[42px]' : 'h-9'}`}>
        <div ref={lineRef} className="flex items-center gap-1.5 min-w-0">
          <span
            aria-hidden
            className={`min-w-0 flex-1 text-[13px] leading-4 font-medium text-textPrimary [overflow-wrap:anywhere] ${
              hasNote || row.progress ? 'line-clamp-1' : 'line-clamp-2'
            }`}
          >
            {row.title}
          </span>
          <div className="flex shrink-0 items-center gap-3">
            <span ref={chipsRef} className="flex shrink-0">
              <EarnPill chips={row.chips} iconsOnly={row.icons_only || squeezed} title={row.title} />
            </span>
            {row.time_left && (
              // Fixed-width digits and a set width keep every row's time on
              // one right edge.
              <span
                ref={timeRef}
                aria-hidden
                className={`min-w-[52px] text-right text-[11px] font-medium tabular-nums whitespace-nowrap ${
                  row.urgent ? 'text-warning' : 'text-textSecondary'
                }`}
              >
                {row.time_left}
              </span>
            )}
          </div>
        </div>
        {hasNote && (
          <div className="mt-0.5 flex items-center gap-2 min-w-0" aria-hidden>
            {row.needs_link && row.link_prompt && (
              <CampaignLinkMark card={{ needs_link: true, link_prompt: row.link_prompt }} />
            )}
            {row.random_note && (
              <span className="inline-flex items-center gap-1 shrink-0 whitespace-nowrap text-[11px] text-textMuted">
                <Dices size={11} className="shrink-0" />
                {row.random_note}
              </span>
            )}
            {row.channels_note && (
              <span className="inline-flex items-center gap-1 min-w-0 whitespace-nowrap text-[11px] text-textMuted">
                <Radio size={11} className="shrink-0" />
                <span className="truncate">{row.channels_note}</span>
              </span>
            )}
          </div>
        )}
        {row.progress && (
          <div className="mt-1.5 flex items-center gap-2 min-w-0" aria-hidden>
            <span className="h-1 flex-1 overflow-hidden rounded-full bg-white/[0.10]">
              <span
                className="block h-full rounded-full bg-success"
                style={{ width: `${progressPct}%` }}
              />
            </span>
            <span className="shrink-0 text-[11px] tabular-nums text-textSecondary">
              {row.progress.line}
            </span>
          </div>
        )}
      </div>
    </div>
  </div>
  );
};

export function MobileMissingNow({
  missing,
  onOpen,
  title,
  failedLine,
  emptyState,
  renderImage,
}: {
  missing: MissingNow;
  onOpen: (key: string, row: MissingRow) => void;
  title?: string;
  failedLine?: string;
  emptyState?: ReactNode;
  renderImage?: (row: MissingRow) => ReactNode;
}) {
  const t = useT();
  const [expanded, setExpanded] = useState(false);
  if (missing.state === 'hidden') return null;
  const rows = expanded ? missing.rows : missing.rows.slice(0, COLLAPSED_ROWS);
  const list = missing.state === 'list';

  return (
    <section className="pb-3">
      <header className="pb-2.5">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="missing-now-title">{title ?? t('m-mobile-missing-now-title')}</span>
            {list && (
              <CardChip kind="ready" flat>
                {missing.rows.length}
              </CardChip>
            )}
          </div>
          <p className="flex items-center gap-1.5 text-[11.5px] text-textMuted truncate">
            {missing.refreshing ? (
              <>
                <span aria-hidden className="missing-now-pulse" />
                <span>{t('m-mobile-missing-now-checking')}</span>
              </>
            ) : (
              missing.closes && (
                <span>
                  <Rich
                    id="m-mobile-missing-now-closes"
                    args={{ when: missing.closes }}
                    tags={{ b: (c) => <span className="font-medium text-textSecondary">{c}</span> }}
                  />
                </span>
              )
            )}
          </p>
        </div>
      </header>
      {list && missing.catch_up && <CatchUpPanel catchUp={missing.catch_up} />}

      {missing.state === 'loading' ? (
        <div className="h-[52px] rounded-xl glass-panel animate-pulse" />
      ) : missing.state === 'failed' ? (
        <p className="text-[12.5px] text-textMuted">{failedLine ?? t('m-mobile-missing-now-failed')}</p>
      ) : missing.state === 'none' ? (
        emptyState ?? <p className="text-[12.5px] text-textMuted">{t('m-mobile-missing-now-none')}</p>
      ) : (
        <div className="flex flex-col gap-1.5">
          {rows.map((row) => (
            <MissingRowItem key={row.key} row={row} onOpen={onOpen} renderImage={renderImage} />
          ))}
          {missing.rows.length > COLLAPSED_ROWS && (
            <button onClick={() => setExpanded((v) => !v)} className="self-start py-1 text-[12px] font-medium text-accent">
              {expanded ? t('m-mobile-missing-now-show-fewer') : t('m-mobile-missing-now-show-all', { count: missing.rows.length })}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
