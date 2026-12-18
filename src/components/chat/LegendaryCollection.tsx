// The Emote Collection inside the emote menu. This season climbs as a ladder:
// one column per family, a band per tier from Uncommon at the bottom to Divine
// on its own stage at the top, owned emotes in color with their tier ring and
// the rest as black silhouettes edged in their tier color. Above it the Emote
// Chests with one Open, the bonus progress and when the collection ends; below
// it the legendary emotes kept from earlier collections and how to earn
// chests. Rust words every line (`legendary_collection`); an opening plays in
// ChestReveal, and the emotes it pulled fill in from silhouette after Done.
import { useCallback, useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { ArrowLeft, CircleNotch, Diamond, WarningCircle, X } from 'phosphor-react';
import { useLocale, useT } from '../../i18n';
import { Tooltip } from '../ui/Tooltip';
import { ACCENT_BUTTON, ACCENT_FILL, GLAZE_PILL } from '../ui/glazeButtons';
import { EmoteChestGlyph } from '../icons/EmoteChestGlyph';
import { useEscapeToClose } from '../../hooks/useEscapeToClose';
import { useThemeDark } from '../../mobile/chat/overVideo';
import { useStillChat } from '../../utils/lowPower';
import { IMG_DECODING, IS_MOBILE } from '../../utils/platform';
import { LEGENDARY_TIERS, LEGENDARY_TIER_WORD_KEY, twitchEmoteImageUrl } from '../../utils/legendaryName';
import { noteRevealShown, useLegendaryStore } from '../../stores/legendaryStore';
import {
  LEGENDARY_OPEN_CHANGED_EVENT,
  LEGENDARY_UPDATED_EVENT,
  chestTotal,
  endsAtWords,
  readCollection,
  type BonusProgress,
  type CollectionEmote,
  type LegendaryCollectionView,
  type SeasonView,
} from '../../services/legendaryChests';
import { ChestReel } from './ChestReel';
import type { ChestKind } from './chestReelMath';
import { chestReelSound } from './chestReelSound';
import { ChestReveal } from './ChestReveal';
import { LegendaryName, LegendaryTierWord } from './LegendaryName';
import { useChestOpenFlow } from './useChestOpenFlow';

const LADDER = {
  tilePx: IS_MOBILE ? 40 : 42,
  imagePx: 32,
  labelPx: 72,
} as const;

const CARD = 'rounded-xl bg-glass-raised/60 p-3';
const TOP_DOWN = [...LEGENDARY_TIERS].reverse();

function useCollectionView(channelId: string | null, open: boolean) {
  const revision = useLocale().revision;
  const [asked, setAsked] = useState(0);
  const [answer, setAnswer] = useState<LegendaryCollectionView | null>(null);
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    invoke<unknown>('legendary_collection', { channelId })
      .then((raw) => {
        const next = readCollection(raw);
        if (!cancelled && next) setAnswer(next);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [channelId, open, revision, asked]);
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const stops: Array<() => void> = [];
    const keep = (fn: () => void) => {
      if (cancelled) fn();
      else stops.push(fn);
    };
    const again = () => {
      if (!cancelled) setAsked((n) => n + 1);
    };
    void listen(LEGENDARY_UPDATED_EVENT, again).then(keep).catch(() => {});
    void listen(LEGENDARY_OPEN_CHANGED_EVENT, again).then(keep).catch(() => {});
    return () => {
      cancelled = true;
      for (const fn of stops) fn();
    };
  }, [open]);
  const refresh = useCallback(() => setAsked((n) => n + 1), []);
  return { view: answer, refresh };
}

interface TileProps {
  emote: CollectionEmote;
  fresh: boolean;
  still: boolean;
  dark: boolean;
  onInsert?: (text: string) => void;
}

function LadderTile({ emote, fresh, still, dark, onInsert }: TileProps) {
  const t = useT();
  const word = t(LEGENDARY_TIER_WORD_KEY[emote.tier]);
  const notYet = t('legendary-not-collected');
  const label = emote.owned ? `${emote.token}, ${word}` : `${emote.token}, ${word}, ${notYet}`;
  const art = twitchEmoteImageUrl(emote.id, { still: still || !emote.owned, dark, tier: '2x' });
  const shape = emote.silhouette_url ?? twitchEmoteImageUrl(emote.id, { still: true, dark, tier: '2x' });
  const src = emote.owned ? art : shape;
  const box = { width: LADDER.tilePx, height: LADDER.tilePx };
  const image = { width: LADDER.imagePx, height: LADDER.imagePx };
  const tip = (
    <span className="flex flex-col gap-0.5">
      <span className="text-[13px] font-bold leading-tight">
        <LegendaryName name={emote.token} legendary={{ tier: emote.tier, family: emote.family }} />
      </span>
      {!emote.owned && <span className="text-[10px] leading-tight text-white/70">{notYet}</span>}
    </span>
  );
  if (!emote.owned) {
    return (
      <Tooltip content={tip} side="top">
        <span
          tabIndex={0}
          role="img"
          aria-label={label}
          data-owned="false"
          data-tier={emote.tier}
          className="sn-legendary-locked relative flex shrink-0 items-center justify-center rounded-lg focus:outline-none focus-visible:ring-1 focus-visible:ring-accent/70"
          style={box}
        >
          <img
            src={src}
            alt=""
            draggable={false}
            decoding={IMG_DECODING}
            referrerPolicy="no-referrer"
            className="sn-legendary-silhouette object-contain"
            style={image}
          />
          {emote.tier === 'divine' && (
            <img
              src={src}
              alt=""
              aria-hidden="true"
              draggable={false}
              decoding={IMG_DECODING}
              referrerPolicy="no-referrer"
              className="sn-legendary-sheen absolute inset-0 m-auto object-contain"
              style={image}
            />
          )}
        </span>
      </Tooltip>
    );
  }
  if (!onInsert) {
    return (
      <Tooltip content={tip} side="top">
        <span
          tabIndex={0}
          role="img"
          aria-label={label}
          data-owned="true"
          data-tier={emote.tier}
          className="sn-legendary-ring relative flex shrink-0 items-center justify-center rounded-lg focus:outline-none focus-visible:ring-1 focus-visible:ring-accent/70"
          style={box}
        >
          <img
            src={src}
            alt=""
            draggable={false}
            decoding={IMG_DECODING}
            referrerPolicy="no-referrer"
            className="object-contain"
            style={image}
          />
          {fresh && (
            <img
              src={shape}
              alt=""
              aria-hidden="true"
              draggable={false}
              decoding={IMG_DECODING}
              referrerPolicy="no-referrer"
              data-legendary-fresh=""
              className="sn-legendary-fill absolute inset-0 m-auto object-contain"
              style={image}
            />
          )}
        </span>
      </Tooltip>
    );
  }
  return (
    <Tooltip content={tip} side="top">
      <button
        type="button"
        onClick={() => onInsert(emote.token)}
        aria-label={label}
        data-owned="true"
        data-tier={emote.tier}
        className="sn-legendary-ring relative flex shrink-0 items-center justify-center rounded-lg transition-colors hover:bg-glass focus:outline-none focus-visible:ring-1 focus-visible:ring-accent/70"
        style={box}
      >
        <img
          src={src}
          alt=""
          draggable={false}
          decoding={IMG_DECODING}
          referrerPolicy="no-referrer"
          className="object-contain"
          style={image}
        />
        {fresh && (
          <img
            src={shape}
            alt=""
            aria-hidden="true"
            draggable={false}
            decoding={IMG_DECODING}
            referrerPolicy="no-referrer"
            data-legendary-fresh=""
            className="sn-legendary-fill absolute inset-0 m-auto object-contain"
            style={image}
          />
        )}
      </button>
    </Tooltip>
  );
}

function TierLadder({
  season,
  fresh,
  still,
  dark,
  onInsert,
}: {
  season: SeasonView;
  fresh: ReadonlySet<string>;
  still: boolean;
  dark: boolean;
  onInsert?: (text: string) => void;
}) {
  return (
    <div className="flex flex-col gap-1.5 overflow-x-auto scrollbar-thin" data-legendary-ladder="">
      {TOP_DOWN.map((tier) => {
        const cells = season.families.map((family) => ({
          family: family.family,
          emote: family.emotes.find((emote) => emote.tier === tier) ?? null,
        }));
        const total = cells.filter((cell) => cell.emote).length;
        const owned = cells.filter((cell) => cell.emote?.owned).length;
        return (
          <div key={tier} className="flex items-center gap-2" data-legendary-tier-row={tier}>
            <div className="flex shrink-0 flex-col gap-1" style={{ width: LADDER.labelPx }}>
              <LegendaryTierWord tier={tier} className="text-[11px] font-bold uppercase leading-none tracking-wider" />
              <span className="text-[11px] tabular-nums leading-none text-textSecondary" data-legendary-tier-count="">
                {`${owned}/${total}`}
              </span>
            </div>
            <div
              data-tier={tier}
              className={`sn-legendary-band flex flex-1 items-center gap-1.5 rounded-lg px-1.5 ${tier === 'divine' ? 'py-2.5' : 'py-1'}`}
            >
              {cells.map(({ family, emote }) =>
                emote ? (
                  <LadderTile
                    key={family}
                    emote={emote}
                    fresh={fresh.has(emote.id)}
                    still={still}
                    dark={dark}
                    onInsert={onInsert}
                  />
                ) : (
                  <span key={family} aria-hidden className="shrink-0" style={{ width: LADDER.tilePx, height: LADDER.tilePx }} />
                ),
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function BonusMeter({ bonus, line }: { bonus: BonusProgress; line: string }) {
  const filled = bonus.duplicates / bonus.duplicates_per_bonus;
  return (
    <div className="mt-2.5 flex flex-col gap-1.5">
      <div className="flex items-baseline gap-2">
        <p className="min-w-0 flex-1 text-[12px] leading-snug text-textSecondary" data-legendary-bonus="">
          {line}
        </p>
        <span className="shrink-0 text-[12px] font-semibold tabular-nums text-textPrimary" data-legendary-bonus-count="" aria-hidden="true">
          {`${bonus.duplicates}/${bonus.duplicates_per_bonus}`}
        </span>
      </div>
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={bonus.duplicates_per_bonus}
        aria-valuenow={bonus.duplicates}
        aria-valuetext={line}
        data-legendary-bonus-meter=""
        className="sn-legendary-meter"
      >
        <span className="sn-legendary-meter-fill" style={{ transform: `scaleX(${filled})` }} />
      </div>
    </div>
  );
}

export interface LegendaryCollectionProps {
  open: boolean;
  channelId: string | null;
  chestActions: boolean;
  allowOpenWithoutChannel?: boolean;
  headerMode?: 'back' | 'close';
  onBack: () => void;
  onInsert?: (text: string) => void;
}

export function LegendaryCollection({
  open,
  channelId,
  chestActions,
  allowOpenWithoutChannel = false,
  headerMode = 'back',
  onBack,
  onInsert,
}: LegendaryCollectionProps) {
  const t = useT();
  const locale = useLocale().locale;
  const dark = useThemeDark();
  const still = useStillChat();
  const roomId = chestActions ? channelId : null;
  const { view, refresh } = useCollectionView(roomId, open);
  const flow = useChestOpenFlow(roomId, null);
  const storeOpening = useLegendaryStore((s) => s.status?.opening === true);
  const [dismissed, setDismissed] = useState<LegendaryCollectionView | null>(null);
  const [fresh, setFresh] = useState<ReadonlySet<string>>(() => new Set<string>());
  const [openMeta, setOpenMeta] = useState<{ kind: ChestKind; count: number }>({ kind: 'paid', count: 1 });

  const held = view && view !== dismissed ? view.results : null;
  const revealing = flow.phase !== 'idle' || !!held;
  const heldShown = open && !!held;
  const revealVisible = open && revealing;
  useEffect(() => {
    if (!revealVisible) return;
    noteRevealShown(true);
    return () => noteRevealShown(false);
  }, [revealVisible]);
  useEffect(() => {
    if (!heldShown) return;
    void invoke('legendary_ack', { kind: 'reveal' }).catch(() => {});
  }, [heldShown]);
  const season = view?.season ?? null;
  const busy = flow.phase !== 'idle' || storeOpening || !!view?.status.opening;
  const canOpen =
    !!season?.can_open ||
    (allowOpenWithoutChannel && !!season && chestTotal(view?.status.chests) > 0 && !busy && !held);
  const earlier = view ? view.earlier.filter((emote) => emote.owned) : [];
  const ends = season ? endsAtWords(season.ends_at, locale) : null;

  const startOpen = () => {
    const counts = view?.status.chests;
    const kind: ChestKind = counts?.ftue ? 'ftue' : counts?.paid ? 'paid' : 'free';
    const count = Math.max(1, chestTotal(counts));
    setOpenMeta({ kind, count });
    chestReelSound.unlock();
    flow.open();
  };

  const finish = () => {
    if (held) setFresh(new Set(held.pulls.filter((pull) => pull.new).map((pull) => pull.id)));
    setDismissed(view);
    flow.reset();
    void invoke('legendary_ack', { kind: 'results' })
      .catch(() => {})
      .finally(refresh);
  };

  useEscapeToClose(
    open,
    () => {
      if (flow.phase === 'spinning' || flow.phase === 'settled') {
        flow.skip();
        return;
      }
      if (revealing) finish();
      onBack();
    },
    { depth: 1 },
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col" data-legendary-collection="">
      <div className={IS_MOBILE ? 'flex items-center gap-2 px-2 pb-1.5 pt-2' : 'flex items-center gap-2 border-b border-white/[0.06] p-2.5'}>
        {headerMode === 'back' ? (
          <button
            type="button"
            onClick={onBack}
            aria-label={t('legendary-back')}
            data-legendary-back=""
            className={`${GLAZE_PILL} inline-flex shrink-0 ${IS_MOBILE ? 'h-8 w-8' : 'h-7 w-7'} items-center justify-center`}
          >
            <ArrowLeft size={15} weight="bold" aria-hidden />
          </button>
        ) : (
          <EmoteChestGlyph size={17} className="ml-1 shrink-0 text-accent-on-surface" />
        )}
        <h2 className="min-w-0 flex-1 truncate text-[13px] font-semibold text-textPrimary">{t('legendary-collection-title')}</h2>
        {season && season.total > 0 && (
          <span className="shrink-0 pr-1 text-[12px] font-semibold tabular-nums text-textSecondary" data-legendary-owned="">
            {`${season.owned}/${season.total}`}
          </span>
        )}
        {headerMode === 'close' && (
          <button
            type="button"
            onClick={onBack}
            aria-label={t('common-close')}
            data-legendary-back=""
            className={`${GLAZE_PILL} inline-flex h-7 w-7 shrink-0 items-center justify-center`}
          >
            <X size={14} weight="bold" aria-hidden />
          </button>
        )}
      </div>
      <div className="flex-1 overflow-y-auto px-3 pb-3 pt-3 scrollbar-thin">
        {revealing ? (
          <ChestReveal
            results={held}
            phase={flow.phase === 'idle' ? 'results' : flow.phase}
            reel={
              flow.phase === 'spinning' || flow.phase === 'settled' ? (
                <ChestReel
                  phase={flow.phase}
                  results={held}
                  season={season}
                  chestKind={openMeta.kind}
                  initialChestCount={openMeta.count}
                  onSettled={flow.settle}
                  onSkip={flow.skip}
                />
              ) : undefined
            }
            shareAllowed={chestActions && !!roomId}
            onSkip={flow.skip}
            onDone={finish}
            onChanged={refresh}
            onInsert={onInsert}
          />
        ) : view && !season && earlier.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 px-6 py-10 text-center" data-legendary-empty="">
            <Diamond size={40} weight="light" className="text-accent-on-surface opacity-70" aria-hidden />
            {view.empty_line && <p className="text-[13px] leading-relaxed text-textSecondary">{view.empty_line}</p>}
          </div>
        ) : view ? (
          <div className="flex flex-col gap-3">
            {flow.error && (
              <p role="alert" className="flex items-start gap-1.5 px-1 text-[12.5px] leading-snug text-textSecondary">
                <WarningCircle size={14} weight="fill" className="mt-px shrink-0 text-warning" />
                {flow.error}
              </p>
            )}
            {season?.chests_line && (
              <section className={CARD} data-legendary-chests="">
                <div className="flex items-center gap-3">
                  <EmoteChestGlyph size={22} className="shrink-0 text-accent-on-surface" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-semibold leading-snug text-textPrimary">{season.chests_line}</p>
                    {view.status.chests.ftue > 0 && (
                      <p className="mt-0.5 text-[12px] text-textSecondary" data-legendary-intro="">
                        {t('legendary-intro-chest')}
                      </p>
                    )}
                  </div>
                  {(canOpen || busy) && (
                    <button
                      type="button"
                      onClick={startOpen}
                      disabled={busy || !canOpen}
                      aria-busy={busy || undefined}
                      data-legendary-open=""
                      className={`${ACCENT_BUTTON} inline-flex h-8 shrink-0 items-center gap-1.5 px-4 !text-[13px]`}
                      style={ACCENT_FILL}
                    >
                      {busy && <CircleNotch size={14} className="animate-spin" aria-hidden />}
                      {t('legendary-open')}
                    </button>
                  )}
                </div>
                {!canOpen && !busy && (
                  <p className="mt-2.5 text-[12px] leading-snug text-textSecondary" data-legendary-open-where="">
                    {t('legendary-earn-open')}
                  </p>
                )}
                {season.bonus && season.bonus_line ? (
                  <BonusMeter bonus={season.bonus} line={season.bonus_line} />
                ) : (
                  season.bonus_line && (
                    <p className="mt-2.5 text-[12px] leading-snug text-textSecondary" data-legendary-bonus="">
                      {season.bonus_line}
                    </p>
                  )
                )}
              </section>
            )}
            {season && (
              <section className={CARD} data-legendary-season="">
                <div className="mb-3 flex items-center gap-2">
                  <Diamond size={15} weight="bold" className="shrink-0 text-accent-on-surface" aria-hidden />
                  <h3 className="min-w-0 flex-1 truncate text-[13px] font-semibold text-textPrimary">{season.name}</h3>
                  {season.ends_line && (
                    <Tooltip content={ends ?? season.ends_line} side="top">
                      <span className="shrink-0 text-[12px] text-textSecondary" data-legendary-ends={season.ends_at ?? ''}>
                        {season.ends_line}
                      </span>
                    </Tooltip>
                  )}
                </div>
                <TierLadder season={season} fresh={fresh} still={still} dark={dark} onInsert={onInsert} />
              </section>
            )}
            {earlier.length > 0 && (
              <section className={CARD} data-legendary-earlier="">
                <div className="mb-2.5 flex items-center gap-2">
                  <Diamond size={15} weight="bold" className="shrink-0 text-textSecondary" aria-hidden />
                  <h3 className="text-[13px] font-semibold text-textPrimary">{t('legendary-earlier-title')}</h3>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {earlier.map((emote) => (
                    <LadderTile key={emote.id} emote={emote} fresh={false} still={still} dark={dark} onInsert={onInsert} />
                  ))}
                </div>
              </section>
            )}
            {season && season.how_to_earn.length > 0 && (
              <section className={CARD} data-legendary-how="">
                <div className="mb-2.5 flex items-center gap-2">
                  <EmoteChestGlyph size={15} className="shrink-0 text-accent-on-surface" />
                  <h3 className="text-[13px] font-semibold text-textPrimary">{t('legendary-how-to-earn-title')}</h3>
                </div>
                <ul className="flex flex-col gap-2">
                  {season.how_to_earn.map((line) => (
                    <li key={line} className="flex items-start gap-2 text-[12.5px] leading-snug text-textSecondary">
                      <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-accent-on-surface" aria-hidden />
                      {line}
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
