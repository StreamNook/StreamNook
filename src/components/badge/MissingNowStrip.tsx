import { useAppStore } from '../../stores/AppStore';
import {
  closesInLabel,
  earnChipHint,
  earnChipText,
  timeLeftLabel,
  type BadgeArt,
  type BadgeStanding,
  type MissingBadge,
} from '../../services/badgeStanding';
import type { MissingNow, MissingRow } from '../../mobile/rewards/rewardsModel';
import { CatchUpPanel } from './CatchUpPanel';
import { EarnableStrip } from './EarnableStrip';
import { SharpBadgeImg } from './SharpBadgeImg';
import { useT } from '../../i18n';
import { useFormat } from '../../i18n/format';

const BadgeStripArt = ({ badge, art }: { badge: MissingBadge; art?: BadgeArt }) => (
  <SharpBadgeImg
    src={badge.image_url}
    art={art}
    cssPx={40}
    alt=""
    className="w-10 h-10 object-contain drop-shadow-[0_0_10px_color-mix(in_srgb,var(--color-success)_35%,transparent)]"
    loading="lazy"
    draggable={false}
  />
);

/** The badges the signed-in account does not own that can be earned right now,
 *  pinned above the Twitch badge grid. Adapts Rust's `BadgeStanding` to the
 *  shared `EarnableStrip` shapes with byte-equal Badges output. */
export const MissingNowStrip = ({
  standing,
  onOpenBadge,
}: {
  standing: BadgeStanding | null;
  onOpenBadge: (key: string) => void;
}) => {
  const t = useT();
  const fmt = useFormat();

  if (standing?.collection === 'unavailable') return null;

  const missing = standing?.missing_now ?? [];
  const loading =
    !standing || !standing.catalogue_ready || (standing.collection === 'partial' && standing.collection_reason !== 'fetch_failed');
  const failed = standing?.collection === 'partial' && standing.collection_reason === 'fetch_failed';
  const showGrid = !loading && !failed && missing.length > 0;
  const soonest = showGrid ? closesInLabel(missing[0].ends_ms, t) : '';

  const badgeByKey = new Map<string, MissingBadge>();
  const rows: MissingRow[] = missing.map((badge) => {
    badgeByKey.set(badge.key, badge);
    const channels = badge.earn.channels;
    const namedChannels = channels && channels.length > 0 && channels.length <= 3;
    const channelsList = channels && channels.length > 0 ? fmt.list(channels) : '';
    const channelsNote =
      channels && channels.length > 0
        ? namedChannels
          ? t('reward-earn-only-on', { channels: channelsList })
          : t('reward-earn-only-on-count', { count: channels.length })
        : null;
    const channelsHint =
      channels && channels.length > 0
        ? namedChannels
          ? t('reward-earn-counts-only-on', { channels: channelsList })
          : fmt.list(channels, 'unit')
        : null;
    const randomOf = badge.earn.random_of;
    return {
      key: badge.key,
      title: badge.title,
      image: badge.image_url,
      chips: badge.earn.steps.map((step) => ({
        kind: step.kind,
        ticket: step.kind === 'purchase' ? step.ticket : false,
        text: earnChipText(step, t),
        hint: earnChipHint(step, t),
        icon_url: standing?.earn_icons?.[step.kind] ?? null,
      })),
      icons_only: false,
      random_note: randomOf ? t('reward-earn-random', { count: randomOf }) : null,
      random_hint: randomOf ? t('reward-earn-random-tip-badges', { count: randomOf }) : null,
      channels_note: channelsNote,
      channels_hint: channelsHint,
      time_left: timeLeftLabel(badge.ends_ms, t),
      // Desktop Badges draws time left in green for every row.
      urgent: false,
      art: standing?.art?.[badge.key],
      hint: badge.earn.detail,
      category: badge.category ? { label: badge.category, target: `category:${badge.category}` } : null,
    };
  });

  const strip: MissingNow = {
    state: loading ? 'loading' : failed ? 'failed' : rows.length === 0 ? 'none' : 'list',
    refreshing: Boolean(standing?.refreshing),
    closes: soonest,
    catch_up: null,
    rows,
    stale_note: standing?.stale && standing.collection === 'complete' ? t('reward-strip-last-checked') : null,
  };

  return (
    <EarnableStrip
      title={t('reward-strip-title')}
      strip={strip}
      failedLine={t('reward-strip-failed-badges')}
      emptyState={<p className="text-sm text-textSecondary">{t('reward-strip-empty-badges')}</p>}
      catchUpNode={standing?.catch_up ? <CatchUpPanel totals={standing.catch_up} /> : undefined}
      onOpenRow={(row) => onOpenBadge(row.key)}
      onAction={(action) => {
        if (!action.target.startsWith('category:')) return;
        const category = action.target.slice('category:'.length);
        const { setShowBadgesOverlay, navigateToCategoryByName } = useAppStore.getState();
        setShowBadgesOverlay(false);
        void navigateToCategoryByName(category);
      }}
      renderImage={(row) => {
        const badge = badgeByKey.get(row.key)!;
        return <BadgeStripArt badge={badge} art={standing?.art?.[badge.key]} />;
      }}
    />
  );
};
