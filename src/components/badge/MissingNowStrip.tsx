import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowUpRight, ChevronDown } from 'lucide-react';
import { CardChip } from '../ui/CardChip';
import { useAppStore } from '../../stores/AppStore';
import {
  closesInLabel,
  timeLeftLabel,
  type BadgeArt,
  type BadgeStanding,
  type MissingBadge,
} from '../../services/badgeStanding';
import { CatchUpPanel } from './CatchUpPanel';
import { SharpBadgeImg } from './SharpBadgeImg';
import { ChannelsOnlyNote, EarnChips, RandomDrawNote } from './EarnChips';
import { Tooltip } from '../ui/Tooltip';
import { Rich } from '../../i18n/Rich';
import { useT } from '../../i18n';

// Every card is the same height, so a collapsed list always ends on a row
// boundary instead of slicing a card in half.
const CARD_HEIGHT_PX = 64;
const GAP_PX = 12;
const COLLAPSED_ROWS = 2;
const COLLAPSED_MAX_PX = COLLAPSED_ROWS * CARD_HEIGHT_PX + (COLLAPSED_ROWS - 1) * GAP_PX;

/** The badges the signed-in account does not own that can be earned right now,
 *  pinned above the Twitch badge grid. Everything here comes ready from Rust
 *  (`get_badge_standing`); this only lays it out. */
export const MissingNowStrip = ({
  standing,
  onOpenBadge,
}: {
  standing: BadgeStanding | null;
  onOpenBadge: (key: string) => void;
}) => {
  const t = useT();
  const [expanded, setExpanded] = useState(false);
  // Whether the cards need more than the collapsed rows at the panel's current
  // width. Measured, because how many cards fit on a row depends on the width.
  const [overflows, setOverflows] = useState(false);
  const gridRef = useRef<HTMLDivElement>(null);

  const missing = standing?.missing_now ?? [];
  const loading =
    !standing || !standing.catalogue_ready || (standing.collection === 'partial' && standing.collection_reason !== 'fetch_failed');
  const failed = standing?.collection === 'partial' && standing.collection_reason === 'fetch_failed';
  const showGrid = !loading && !failed && missing.length > 0;
  // Rust sorts the list soonest-closing first.
  const soonest = showGrid ? closesInLabel(missing[0].ends_ms, t) : '';

  useEffect(() => {
    const el = gridRef.current;
    if (!el) return;
    // Fires once on observe, then on every resize of the grid.
    const observer = new ResizeObserver(() => setOverflows(el.scrollHeight > COLLAPSED_MAX_PX + 1));
    observer.observe(el);
    return () => observer.disconnect();
  }, [showGrid, missing.length]);

  if (standing?.collection === 'unavailable') return null;

  return (
    <section className="mb-6">
      {/* The totals sit to the right and drop under the title when the panel
          is too narrow for both. */}
      <header className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className="min-w-[14rem] flex-1">
          <div className="flex items-center gap-2">
            <h3 className="missing-now-title">{t('reward-strip-title')}</h3>
            {showGrid && <CardChip kind="ready">{missing.length}</CardChip>}
          </div>
          <p className="mt-0.5 flex items-center gap-1.5 text-[11.5px] text-textMuted truncate">
            {standing?.refreshing ? (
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
                {standing?.stale && standing.collection === 'complete' && (
                  <span>{soonest ? '· ' : ''}{t('reward-strip-last-checked')}</span>
                )}
              </>
            )}
          </p>
        </div>
        {showGrid && standing?.catch_up && <CatchUpPanel totals={standing.catch_up} />}
      </header>
      <div aria-hidden className="missing-now-rule" />

      {loading ? (
        <div
          className="rounded-xl bg-white/[0.03] border border-white/[0.05] animate-pulse"
          style={{ height: CARD_HEIGHT_PX }}
        />
      ) : failed ? (
        <p className="text-sm text-textSecondary">{t('reward-strip-failed-badges')}</p>
      ) : missing.length === 0 ? (
        <p className="text-sm text-textSecondary">{t('reward-strip-empty-badges')}</p>
      ) : (
        <>
          {/* Wraps onto new rows rather than scrolling sideways, with columns
              stretched so each row fills the panel evenly. A long list shows
              its first rows until expanded. */}
          <div
            ref={gridRef}
            className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-3 overflow-hidden"
            style={{ gridAutoRows: CARD_HEIGHT_PX, maxHeight: expanded ? undefined : COLLAPSED_MAX_PX }}
          >
            {missing.map((badge) => (
              <MissingCard
                key={badge.key}
                badge={badge}
                art={standing?.art?.[badge.key]}
                icons={standing?.earn_icons}
                onOpen={() => onOpenBadge(badge.key)}
              />
            ))}
          </div>
          {(overflows || expanded) && (
            <button
              onClick={() => setExpanded((v) => !v)}
              className="mt-2.5 flex items-center gap-1 text-xs font-medium text-textSecondary hover:text-accent transition-colors"
            >
              {expanded ? t('reward-strip-show-fewer') : t('reward-strip-show-all', { count: missing.length })}
              <ChevronDown size={13} className={`transition-transform ${expanded ? 'rotate-180' : ''}`} />
            </button>
          )}
        </>
      )}
    </section>
  );
};

/** Whether a card's top line (title, then the earn pill) is too narrow for the
 *  pill's words beside the title's shortest width. Measured: the pill's width
 *  depends on its steps, and the card's on how many fit on a row. The full
 *  pill's width is remembered, so a wider card brings the words back. */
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
    // Fires once on observe (before the first paint), then on every resize.
    // The pill is watched too: it grows when the font finishes loading.
    const observer = new ResizeObserver(fit);
    observer.observe(line);
    if (line.lastElementChild) observer.observe(line.lastElementChild);
    return () => observer.disconnect();
  }, []);

  return { lineRef, compact };
}

const MissingCard = ({
  badge,
  art,
  icons,
  onOpen,
}: {
  badge: MissingBadge;
  /** The standing's sharp art for this badge (`standing.art[badge.key]`). */
  art?: BadgeArt;
  icons?: Record<string, string>;
  onOpen: () => void;
}) => {
  const t = useT();
  const category = badge.category;
  const left = timeLeftLabel(badge.ends_ms, t);
  const compactPill = useCompactPill();

  const openCategory = () => {
    if (!category) return;
    const { setShowBadgesOverlay, navigateToCategoryByName } = useAppStore.getState();
    setShowBadgesOverlay(false);
    void navigateToCategoryByName(category);
  };

  return (
    <Tooltip content={badge.earn.detail} describe delay={500}>
      <div
        className="group min-w-0 h-full flex items-center gap-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.07] border border-white/[0.06] px-3 transition-colors"
      >
        <button onClick={onOpen} className="shrink-0" aria-label={t('reward-strip-details', { title: badge.title })}>
          <SharpBadgeImg
            src={badge.image_url}
            art={art}
            cssPx={40}
            alt=""
            className="w-10 h-10 object-contain drop-shadow-[0_0_10px_color-mix(in_srgb,var(--color-success)_35%,transparent)]"
            loading="lazy"
            draggable={false}
          />
        </button>
        <div className="flex-1 min-w-0">
          {/* The title and how it is earned share the top line; the title gives
              way first, truncating with a tooltip, and when even its shortest
              width leaves too little room the pill drops its words. */}
          <div ref={compactPill.lineRef} className="flex items-center gap-2 min-w-0">
            <Tooltip content={badge.title}>
              <button
                onClick={onOpen}
                className="min-w-[3.5rem] flex-1 text-left text-[13px] font-medium text-textPrimary truncate group-hover:text-accent transition-colors"
              >
                {badge.title}
              </button>
            </Tooltip>
            <EarnChips earn={badge.earn} icons={icons} iconsOnly={compactPill.compact} />
          </div>
          <div className="flex items-center gap-2 mt-1">
            {left && <span className="shrink-0 whitespace-nowrap text-[11px] font-medium text-success">{left}</span>}
            {badge.earn.random_of && <RandomDrawNote of={badge.earn.random_of} />}
            {badge.earn.channels && <ChannelsOnlyNote channels={badge.earn.channels} />}
            {category && (
              <button
                onClick={openCategory}
                className="flex items-center gap-0.5 min-w-0 text-[11px] text-textMuted hover:text-accent transition-colors"
              >
                <span className="truncate">{category}</span>
                <ArrowUpRight size={11} className="shrink-0" />
              </button>
            )}
          </div>
        </div>
      </div>
    </Tooltip>
  );
};
