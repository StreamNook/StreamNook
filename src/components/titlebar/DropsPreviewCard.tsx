// The title bar drops button's hover card: what you are earning, drawn as the thing itself.
// The reward's picture, its kind and game, the progress with time to go, the campaign's rewards
// as a strip with the earned one lit, and when it ends. Sources send what they have; the rest
// comes from the app's last Drops page model (dropPreview.ts).
import { useEffect, useMemo, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { CaretRight } from 'phosphor-react';
import type { CurrentDropInfo, DropsOverview } from '../../types';
import { DropArt } from '../chat/DropArt';
import {
  REWARD_KIND_LABEL_KEY,
  currentTierIndex,
  endsIn,
  enrichDropPreview,
  minutesToGo,
  overviewHas,
} from './dropPreview';
import { useT } from '../../i18n';

interface Props {
  drop: CurrentDropInfo;
  channelName?: string;
  percent: number;
}

// One copy for every hover: the model is an in-memory read in Rust, but it is
// the whole Drops page, so it is read once and again only when it is old or
// does not hold the campaign shown (a campaign newer than the model).
let held: { at: number; overview: DropsOverview | null } | null = null;
const STALE_MS = 5 * 60_000;
const MISSING_RETRY_MS = 30_000;

function useDropsModel(campaignId: string): DropsOverview | null {
  const [overview, setOverview] = useState<DropsOverview | null>(held?.overview ?? null);
  useEffect(() => {
    const age = held ? Date.now() - held.at : Infinity;
    const missing = !overviewHas(held?.overview, campaignId);
    if (age < STALE_MS && !(missing && age >= MISSING_RETRY_MS)) return;
    let live = true;
    invoke<DropsOverview | null>('get_cached_drops_overview')
      .then((o) => {
        held = { at: Date.now(), overview: o ?? held?.overview ?? null };
        if (live) setOverview(held.overview);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [campaignId]);
  return overview;
}

const MAX_TIERS = 6;

export function DropsPreviewCard({ drop: sent, channelName, percent }: Props) {
  const t = useT();
  const overview = useDropsModel(sent.campaign_id);
  const drop = useMemo(() => enrichDropPreview(sent, overview), [sent, overview]);
  // The card lives for one hover, so the time it opened is close enough.
  const [openedAt] = useState(() => Date.now());

  const name = drop.drop_name || drop.campaign_name || '…';
  const showGame = !!drop.game_name && drop.game_name.trim().toLowerCase() !== name.trim().toLowerCase();
  const kind = drop.reward_kind ? t(REWARD_KIND_LABEL_KEY[drop.reward_kind]) : undefined;
  const toGo = minutesToGo(drop.current_minutes, drop.required_minutes, t);
  const ends = drop.ends_label || endsIn(drop.ends_at, openedAt, t);

  const tiers = drop.tiers ?? [];
  const current = currentTierIndex(drop);
  const start = tiers.length <= MAX_TIERS ? 0 : Math.min(Math.max(0, current - 2), tiers.length - MAX_TIERS);
  const shownTiers = tiers.slice(start, start + MAX_TIERS);

  return (
    <>
      <div className="flex min-w-0 items-center gap-3">
        <RewardTile image={drop.drop_image} kind={drop.reward_kind} fallback={drop.box_art} />
        <div className="min-w-0 flex-1">
          <div className="truncate text-[13px] font-semibold leading-[17px] text-textPrimary">{name}</div>
          {(kind || showGame) && (
            <div className="mt-1 flex min-w-0 items-center gap-1.5 text-[11px] leading-[14px] text-textSecondary">
              {kind && (
                <span className="shrink-0 rounded-[5px] bg-textPrimary/[0.08] px-1.5 py-[1px] text-[10px] font-medium leading-[13px] text-textPrimary/85">
                  {kind}
                </span>
              )}
              {showGame && drop.box_art && (
                <img src={drop.box_art} alt="" draggable={false} className="h-[14px] w-[10.5px] shrink-0 rounded-[2px] object-cover" />
              )}
              {showGame && <span className="truncate">{drop.game_name}</span>}
            </div>
          )}
          {channelName && (
            <div className="mt-1 truncate text-[11px] leading-[14px] text-textSecondary/75">{t('drops-preview-card-watching', { channel: channelName })}</div>
          )}
        </div>
      </div>

      <div className="glaze-inset mt-3 rounded-[10px] bg-textPrimary/[0.04] px-2.5 pb-2.5 pt-2">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-[11px] tabular-nums text-textSecondary">
            <span className="font-medium text-textPrimary">{drop.current_minutes}</span> / {t('drops-preview-card-required-minutes', { count: drop.required_minutes })}
          </span>
          <span className="text-[13px] font-semibold tabular-nums leading-4 text-textPrimary">{percent}%</span>
        </div>
        <span aria-hidden className="mt-1.5 block h-[4px] overflow-hidden rounded-full bg-textPrimary/[0.10]">
          <span className="drops-bar-fill block h-full rounded-full" style={{ width: `${percent}%` }} />
        </span>
        {(toGo || drop.detail) && (
          <div className="mt-1.5 flex min-w-0 items-center justify-between gap-2 text-[11px] leading-[14px] text-textSecondary">
            <span className="truncate">{drop.detail || ''}</span>
            {toGo && <span className="shrink-0 tabular-nums">{toGo}</span>}
          </div>
        )}

        {tiers.length > 1 && (
          <div className="mt-2.5 flex items-center gap-2 border-t border-textPrimary/[0.08] pt-2.5">
            <div className="flex min-w-0 items-center gap-1.5">
              {shownTiers.map((tier, i) => {
                const lit = start + i === current;
                return (
                  <span
                    key={tier.id}
                    aria-label={tier.name}
                    className={`drops-preview-tier${lit ? ' is-current' : tier.claimed ? ' is-claimed' : ''}`}
                  >
                    <DropArt image={tier.image} size={24} radius={6} />
                  </span>
                );
              })}
            </div>
            <span className="ml-auto shrink-0 text-[11px] tabular-nums text-textSecondary">
              {current >= 0
                ? t('drops-preview-card-tier-of', { index: current + 1, total: tiers.length })
                : t('drops-preview-card-rewards', { count: tiers.length })}
            </span>
          </div>
        )}
      </div>

      <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px] leading-[14px] text-textSecondary">
        <span className="truncate tabular-nums">{ends ?? ''}</span>
        <span className="flex shrink-0 items-center gap-0.5 transition-colors duration-150 group-hover:text-textPrimary">
          {t('drops-preview-card-all')}
          <CaretRight size={11} weight="bold" />
        </span>
      </div>
    </>
  );
}

/** The reward's picture. A badge or emote sits inside its tile at a size that
 *  keeps it crisp; an item's art fills it. With no picture, the game's box art
 *  stands in, then the gift glyph. */
function RewardTile({ image, kind, fallback }: { image?: string; kind?: string; fallback?: string }) {
  if (image && (kind === 'badge' || kind === 'emote')) {
    return (
      <span className="flex h-12 w-12 shrink-0 items-center justify-center">
        <img src={image} alt="" draggable={false} className="h-10 w-10 object-contain" />
      </span>
    );
  }
  if (image) return <DropArt image={image} size={48} radius={11} />;
  if (fallback) {
    return <img src={fallback} alt="" draggable={false} className="drops-art h-12 w-12 shrink-0 rounded-[11px] object-cover" />;
  }
  return <DropArt image="" size={48} radius={11} />;
}
