// A pinned message's sender, or the moderator who pinned it, drawn the way a
// chat row draws them: Twitch badges in chat order, the 7TV badge, the other
// third-party badges, the StreamNook badge, then the name in its 7TV paint.
// The collapsed pin bar is the exception: a single line has room for the name
// and the message, so it keeps only the sender's role badge.
import { useMemo, type CSSProperties } from 'react';
import { parseBadges } from '../../services/twitchBadges';
import { useChatterLook } from '../../hooks/useChatterLook';
import { pickRoleBadge } from '../../utils/chatterBadges';
import { ChatBadgeIcons, type ResolvedTwitchBadge, type TwitchBadgeInfo } from './ChatBadgeIcons';
import { useBadgeOrder } from '../../hooks/useBadgeOrder';
import type { ThirdPartyBadge } from '../../services/badgeService';
import type { ProviderId } from '../../types/providers';

const NO_BADGES: ResolvedTwitchBadge[] = [];
const NO_THIRD_PARTY: ThirdPartyBadge[] = [];

interface PinnedChatterProps {
  provider: ProviderId;
  userId: string;
  /** The platform display name. */
  name: string;
  /** The chatter's login, when the pin carries it (keys the chatter store). */
  login?: string;
  /** The name chat rows show for this chatter (`sender_shown_name`). */
  shownName?: string;
  color?: string;
  /** Twitch badges as the pin payload carries them, already in chat order. */
  badges?: ReadonlyArray<{ set_id: string; version: string }>;
  /** Broadcaster id, so subscriber and bits badges resolve to this channel's art. */
  channelId?: string;
  /**
   * `card`: the open pin; badges are clickable like a chat row's.
   * `line`: one line inside another control (a byline, the open phone header).
   * Badges are inert, and the ones that do not fit are hidden whole instead
   * of wrapping, so the line never grows a second row.
   * `bar`: the collapsed pin bar. The name in its paint plus at most one
   * badge, the sender's Twitch role (broadcaster, staff, moderator, VIP);
   * no subscription, earned, global or third-party badges.
   * `name`: the name alone in its paint or color, no badges at all (a phone
   * inbox row, where a run of third-party badges left no room for the name).
   */
  variant: 'card' | 'line' | 'bar' | 'name';
  /** Fold add-on badges past the chat's limit into a +N chip, as chat rows do. */
  fold?: boolean;
  nameClassName?: string;
  /** Extra style for an unpainted name (a paint brings its own shadow). */
  plainNameStyle?: CSSProperties;
  /** Class for the badge strip, e.g. spacing or a width cap. */
  badgeClassName?: string;
  onBadgeClick?: (badgeKey: string, badgeInfo: TwitchBadgeInfo) => void;
}

export function PinnedChatter({
  provider,
  userId,
  name,
  login,
  shownName,
  color,
  badges,
  channelId,
  variant,
  fold,
  nameClassName,
  plainNameStyle,
  badgeClassName = '',
  onBadgeClick,
}: PinnedChatterProps) {
  const badgeTag = badges?.map((b) => `${b.set_id}/${b.version}`).join(',') ?? '';
  const twitchBadges = useMemo<ResolvedTwitchBadge[]>(
    () => (badgeTag ? parseBadges(badgeTag, channelId) : NO_BADGES),
    [badgeTag, channelId],
  );
  const look = useChatterLook({ provider, userId, name, login, shownName, color, twitchBadges });
  // The viewer's badge order (SN-296), as chat rows draw it.
  const badgeRank = useBadgeOrder();
  const isBar = variant === 'bar';
  const isLine = variant === 'line';
  const roleBadge = useMemo(() => (isBar ? pickRoleBadge(look.twitchBadges) : null), [isBar, look.twitchBadges]);
  const barBadges = useMemo(() => (roleBadge ? [roleBadge] : NO_BADGES), [roleBadge]);

  return (
    <>
      {isBar && roleBadge && (
        <span className={`sn-badge-strip shrink-0 ${badgeClassName}`} style={{ verticalAlign: 'middle' }}>
          <ChatBadgeIcons
            twitchBadges={barBadges}
            seventvBadge={null}
            thirdPartyBadges={NO_THIRD_PARTY}
            streamNookMemberId={null}
            interactive={false}
            keyPrefix="pinbar"
            rank={badgeRank}
          />
        </span>
      )}
      {!isBar && variant !== 'name' && look.hasBadges && (
        <span
          className={`sn-badge-strip ${isLine ? 'min-w-0 shrink flex-wrap overflow-hidden' : ''} ${badgeClassName}`}
          // A line strip is exactly one badge tall: badges that do not fit wrap
          // into the clipped second row instead of being cut in half.
          style={isLine ? { height: 'calc(1.4em * var(--sn-badge-scale, 1))', verticalAlign: 'middle' } : undefined}
          data-no-pin-toggle={isLine ? undefined : ''}
        >
          <ChatBadgeIcons
            twitchBadges={look.twitchBadges}
            seventvBadge={look.seventvBadge}
            thirdPartyBadges={look.thirdPartyBadges}
            streamNookMemberId={look.streamNookMemberId}
            onBadgeClick={onBadgeClick}
            interactive={!isLine}
            foldLimit={isLine && !fold ? undefined : look.foldLimit}
            keyPrefix="pin"
            rank={badgeRank}
          />
        </span>
      )}
      <span
        className={nameClassName}
        style={look.painted ? look.nameStyle : { ...look.nameStyle, ...plainNameStyle }}
      >
        <bdi>{look.displayName}</bdi>
      </span>
    </>
  );
}
