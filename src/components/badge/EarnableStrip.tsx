import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowUpRight, ChevronDown } from 'lucide-react';
import { LinkSimple } from 'phosphor-react';
import { CardChip } from '../ui/CardChip';
import { CatchUpPanel } from './CatchUpPanel';
import { ChannelsOnlyNote, EarnChips, RandomDrawNote } from './EarnChips';
import { Tooltip } from '../ui/Tooltip';
import { Rich } from '../../i18n/Rich';
import { useT } from '../../i18n';
import type { MissingNow, MissingRow, MissingRowAction } from '../../mobile/rewards/rewardsModel';

// Every card is the same height, so a collapsed list always ends on a row
// boundary instead of slicing a card in half.
const CARD_HEIGHT_PX = 64;
const GAP_PX = 12;
const COLLAPSED_ROWS = 2;
const COLLAPSED_MAX_PX = COLLAPSED_ROWS * CARD_HEIGHT_PX + (COLLAPSED_ROWS - 1) * GAP_PX;

export interface EarnableStripProps {
  title: string;
  strip: MissingNow;
  failedLine: string;
  emptyState: ReactNode;
  renderImage: (row: MissingRow) => ReactNode;
  onOpenRow: (row: MissingRow) => void;
  onAction?: (action: MissingRowAction, row: MissingRow) => void;
  /** Optional custom catch-up panel (Badges passes its structured Totals). */
  catchUpNode?: ReactNode;
  /** Rendered directly under the strip cards (e.g. the Earned recently line). */
  afterGrid?: ReactNode;
}

/** Shared earnable-now strip for Badges and Emotes. Accepts the worded
 *  `MissingNow` / `MissingRow` shapes so both tabs share one layout, collapse
 *  behavior, pill squeeze, and progress/link styling. */
export const EarnableStrip = ({
  title,
  strip,
  failedLine,
  emptyState,
  renderImage,
  onOpenRow,
  onAction,
  catchUpNode,
  afterGrid,
}: EarnableStripProps) => {
  const t = useT();
  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);
  const gridRef = useRef<HTMLDivElement>(null);

  const loading = strip.state === 'loading';
  const failed = strip.state === 'failed';
  const rows = strip.rows;
  const showGrid = !loading && !failed && rows.length > 0;
  const soonest = showGrid ? strip.closes : '';

  useLayoutEffect(() => {
    const el = gridRef.current;
    if (!el) return;
    const measure = () => {
      const next = el.scrollHeight > COLLAPSED_MAX_PX + 1;
      setOverflows((prev) => (prev === next ? prev : next));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [showGrid, rows.length]);

  if (strip.state === 'hidden') return null;

  return (
    <section className="mb-6">
      {/* The totals sit to the right and drop under the title when the panel
          is too narrow for both. */}
      <header className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className="min-w-[14rem] flex-1">
          <div className="flex items-center gap-2">
            <h3 className="missing-now-title">{title}</h3>
            {showGrid && <CardChip kind="ready">{rows.length}</CardChip>}
          </div>
          <p className="mt-0.5 flex items-center gap-1.5 text-[11.5px] text-textMuted truncate">
            {strip.refreshing ? (
              <>
                <span aria-hidden className="missing-now-pulse" />
                <span>{t('reward-strip-checking')}</span>
              </>
            ) : (
              <>
                {soonest && (
                  <span>
                    <Rich
                      id="reward-strip-next-closes"
                      args={{ when: soonest }}
                      tags={{ when: (c) => <span className="font-medium text-textSecondary">{c}</span> }}
                    />
                  </span>
                )}
                {strip.stale_note && (
                  <span>
                    {soonest ? '· ' : ''}
                    {strip.stale_note}
                  </span>
                )}
              </>
            )}
          </p>
        </div>
        {showGrid && (catchUpNode ?? (strip.catch_up && <CatchUpPanel view={strip.catch_up} />))}
      </header>
      <div aria-hidden className="missing-now-rule" />

      {loading ? (
        <div
          className="rounded-xl bg-white/[0.03] border border-white/[0.05] animate-pulse"
          style={{ height: CARD_HEIGHT_PX }}
        />
      ) : failed ? (
        <p className="text-sm text-textSecondary">{failedLine}</p>
      ) : rows.length === 0 ? (
        emptyState
      ) : (
        <>
          <div
            ref={gridRef}
            className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-3 overflow-hidden"
            style={{ gridAutoRows: CARD_HEIGHT_PX, maxHeight: expanded ? undefined : COLLAPSED_MAX_PX }}
          >
            {rows.map((row) => (
              <EarnableCard
                key={row.key}
                row={row}
                image={renderImage(row)}
                onOpen={() => onOpenRow(row)}
                onAction={onAction}
              />
            ))}
          </div>
          {(overflows || expanded) && (
            <button
              onClick={() => setExpanded((v) => !v)}
              className="mt-2.5 flex items-center gap-1 text-xs font-medium text-textSecondary hover:text-accent transition-colors"
            >
              {expanded ? t('reward-strip-show-fewer') : t('reward-strip-show-all', { count: rows.length })}
              <ChevronDown size={13} className={`transition-transform ${expanded ? 'rotate-180' : ''}`} />
            </button>
          )}
        </>
      )}
      {afterGrid}
    </section>
  );
};

/** Whether a card's top line (title, then the earn pill) is too narrow for the
 *  pill's words beside the title's shortest width. */
function useCompactPill() {
  const lineRef = useRef<HTMLDivElement>(null);
  const fullPillPx = useRef(0);
  const compactRef = useRef(false);
  const [compact, setCompact] = useState(false);

  useLayoutEffect(() => {
    const line = lineRef.current;
    if (!line) return;
    const fit = () => {
      const title = line.firstElementChild as HTMLElement | null;
      const pill = line.lastElementChild as HTMLElement | null;
      if (!title || !pill || title === pill) return;
      if (!compactRef.current) fullPillPx.current = pill.offsetWidth;
      const style = getComputedStyle(line);
      const need = parseFloat(getComputedStyle(title).minWidth) + parseFloat(style.columnGap) + fullPillPx.current;
      const next = line.clientWidth < need;
      if (next !== compactRef.current) {
        compactRef.current = next;
        setCompact(next);
      }
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(line);
    if (line.lastElementChild) observer.observe(line.lastElementChild);
    return () => observer.disconnect();
  }, []);

  return { lineRef, compact };
}

const EarnableCard = ({
  row,
  image,
  onOpen,
  onAction,
}: {
  row: MissingRow;
  image: ReactNode;
  onOpen: () => void;
  onAction?: (action: MissingRowAction, row: MissingRow) => void;
}) => {
  const t = useT();
  const compactPill = useCompactPill();
  const linkAction = row.category ?? row.action ?? null;
  const pct =
    row.progress && row.progress.total > 0
      ? Math.max(0, Math.min(100, Math.round((row.progress.done / row.progress.total) * 100)))
      : 0;

  return (
    <Tooltip content={row.hint} describe delay={500}>
      <div className="group min-w-0 h-full flex items-center gap-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.07] border border-white/[0.06] px-3 transition-colors">
        <button onClick={onOpen} className="shrink-0" aria-label={t('reward-strip-details', { title: row.title })}>
          {image}
        </button>
        <div className="flex-1 min-w-0">
          <div ref={compactPill.lineRef} className="flex items-center gap-2 min-w-0">
            <Tooltip content={row.title}>
              <button
                onClick={onOpen}
                className="min-w-[3.5rem] flex-1 text-left text-[13px] font-medium text-textPrimary truncate group-hover:text-accent transition-colors"
              >
                {row.title}
              </button>
            </Tooltip>
            <EarnChips chips={row.chips} iconsOnly={row.icons_only || compactPill.compact} />
          </div>
          <div className="flex items-center gap-2 mt-1">
            {row.time_left && (
              <span
                className={`shrink-0 whitespace-nowrap text-[11px] font-medium ${
                  row.urgent ? 'text-warning' : 'text-success'
                }`}
              >
                {row.time_left}
              </span>
            )}
            {row.progress && (
              <Tooltip content={row.progress.line} describe>
                <span className="inline-flex items-center gap-1.5 shrink-0 text-[11px] tabular-nums text-textSecondary">
                  <span
                    aria-hidden
                    className="h-1 w-9 overflow-hidden rounded-full bg-white/[0.10]"
                  >
                    <span
                      className="block h-full rounded-full bg-accent/80"
                      style={{ width: `${pct}%` }}
                    />
                  </span>
                  <span>
                    {row.progress.done}/{row.progress.total}
                  </span>
                </span>
              </Tooltip>
            )}
            {row.needs_link && row.link_prompt && (
              <Tooltip content={row.link_prompt} describe>
                <span
                  role="img"
                  aria-label={row.link_prompt}
                  className="inline-flex shrink-0 items-center text-warning"
                >
                  <LinkSimple size={12} weight="bold" aria-hidden />
                </span>
              </Tooltip>
            )}
            {row.random_note && <RandomDrawNote note={row.random_note} hint={row.random_hint} />}
            {row.channels_note && <ChannelsOnlyNote note={row.channels_note} hint={row.channels_hint} />}
            {linkAction && (
              <button
                onClick={() => onAction?.(linkAction, row)}
                className="flex items-center gap-0.5 min-w-0 text-[11px] text-textMuted hover:text-accent transition-colors"
              >
                <span className="truncate">{linkAction.label}</span>
                <ArrowUpRight size={11} className="shrink-0" />
              </button>
            )}
          </div>
        </div>
      </div>
    </Tooltip>
  );
};
