// What the title bar's drops hover card draws beyond the bare progress: the
// reward's own picture, kind, box art, end time and the campaign's other
// rewards. A source may send only some of it (the Autopilot plugin sends no
// pictures), so the rest is filled from the app's last Drops page model.
import { t as translate, type TranslateFn } from '../../i18n';
import type { CurrentDropInfo, DropBenefit, DropCampaign, DropRewardKind, DropsOverview, DropTierPreview } from '../../types';

export function rewardKind(distribution: string | undefined): DropRewardKind | undefined {
  if (!distribution) return undefined;
  if (distribution === 'BADGE') return 'badge';
  if (distribution === 'EMOTE') return 'emote';
  return 'item';
}

export const REWARD_KIND_LABEL_KEY: Record<DropRewardKind, string> = {
  badge: 'drop-preview-kind-badge',
  emote: 'drop-preview-kind-emote',
  item: 'drop-preview-kind-item',
};

/** Box art may come as Twitch's size template; fill it at twice the slot. */
export function sizedBoxArt(url: string | undefined): string | undefined {
  if (!url) return undefined;
  return url.replace('{width}', '72').replace('{height}', '96');
}

const same = (a: string | undefined, b: string | undefined) =>
  !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();

/** The benefit a drop gives, the badge first when it gives several. */
function mainBenefit(benefits: DropBenefit[] | undefined): DropBenefit | undefined {
  if (!benefits?.length) return undefined;
  return benefits.find((b) => b.distribution_type === 'BADGE' && b.image_url) ?? benefits.find((b) => b.image_url) ?? benefits[0];
}

function findCampaign(overview: DropsOverview | null | undefined, id: string) {
  if (!id) return null;
  for (const game of overview?.games ?? []) {
    const campaign = game.active_campaigns?.find((c) => c.id === id);
    if (campaign) return { game, campaign };
  }
  return null;
}

/** True when the model holds the campaign (the card re-reads it when not). */
export function overviewHas(overview: DropsOverview | null | undefined, campaignId: string): boolean {
  return !!findCampaign(overview, campaignId);
}

function findDrop(campaign: DropCampaign, drop: CurrentDropInfo) {
  const drops = campaign.time_based_drops ?? [];
  return (
    drops.find((d) => d.id === drop.drop_id) ??
    drops.find((d) => same(d.name, drop.drop_name) || (d.benefit_edges ?? []).some((b) => same(b.name, drop.drop_name)))
  );
}

/** `drop` with what it lacks filled from the Drops model. What the source sent
 *  always wins; a campaign the model does not hold leaves it as it was. */
export function enrichDropPreview(drop: CurrentDropInfo, overview: DropsOverview | null | undefined): CurrentDropInfo {
  const found = findCampaign(overview, drop.campaign_id);
  if (!found) return drop;
  const { game, campaign } = found;
  const benefit = mainBenefit(findDrop(campaign, drop)?.benefit_edges);
  const tierImage = new Map<string, string>();
  for (const d of campaign.time_based_drops ?? []) {
    const image = mainBenefit(d.benefit_edges)?.image_url;
    if (image) tierImage.set(d.id, image);
  }
  const tiers: DropTierPreview[] | undefined = drop.tiers
    ? drop.tiers.map((t) => (t.image ? t : { ...t, image: tierImage.get(t.id) ?? '' }))
    : (campaign.time_based_drops ?? [])
        .filter((d) => (d.required_minutes_watched ?? 0) > 0)
        .map((d) => ({
          id: d.id,
          name: mainBenefit(d.benefit_edges)?.name || d.name,
          image: tierImage.get(d.id) ?? '',
          required_minutes: d.required_minutes_watched,
          claimed: !!d.progress?.is_claimed,
        }));
  return {
    ...drop,
    campaign_name: drop.campaign_name || campaign.name,
    drop_image: drop.drop_image || benefit?.image_url || undefined,
    reward_kind: drop.reward_kind ?? rewardKind(benefit?.distribution_type),
    box_art: drop.box_art || (campaign.has_category === false ? undefined : sizedBoxArt(game.box_art_url)),
    ends_at: drop.ends_at || campaign.end_at || undefined,
    tiers,
  };
}

/** Which tier the card marks as the one being earned: by id, then by name,
 *  then the first one not yet reached. -1 when none. */
export function currentTierIndex(drop: CurrentDropInfo): number {
  const tiers = drop.tiers ?? [];
  let i = tiers.findIndex((t) => t.id === drop.drop_id);
  if (i < 0) i = tiers.findIndex((t) => same(t.name, drop.drop_name));
  if (i < 0) i = tiers.findIndex((t) => !t.claimed && t.required_minutes > drop.current_minutes);
  return i;
}

/** "3d left", worded as Rust's `rewards_drops::ends_in` words it. */
export function endsIn(iso: string | undefined, nowMs: number, t: TranslateFn = translate): string | undefined {
  if (!iso) return undefined;
  const end = Date.parse(iso);
  if (Number.isNaN(end)) return undefined;
  const left = end - nowMs;
  if (left <= 0) return undefined;
  const hours = Math.floor(left / 3_600_000);
  if (hours < 1) return t('drop-preview-minutes-left', { count: Math.max(1, Math.round(left / 60_000)) });
  if (hours < 48) return t('reward-strip-hours-left', { count: hours });
  return t('reward-strip-days-left', { count: Math.floor(hours / 24) });
}

/** "4h 49m to go"; undefined once the minutes are in. */
export function minutesToGo(current: number, required: number, t: TranslateFn = translate): string | undefined {
  const left = Math.max(0, required - current);
  if (left <= 0 || required <= 0) return undefined;
  if (left < 60) return t('drop-preview-to-go-minutes', { minutes: left });
  const h = Math.floor(left / 60);
  const m = left % 60;
  return m ? t('drop-preview-to-go-hours-minutes', { hours: h, minutes: m }) : t('drop-preview-to-go-hours', { hours: h });
}
