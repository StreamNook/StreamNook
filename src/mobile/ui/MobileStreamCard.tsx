// Touch-native stream card in StreamNook's own card language, matching the
// desktop Home cards; live is the dot in the viewers chip, not a LIVE chip.
// Only the sizing is phone-tuned.
import React from 'react';
import { Flame } from 'lucide-react';
import { Package, UsersThree } from 'phosphor-react';
import StreamTitleWithEmojis from '../../components/StreamTitleWithEmojis';
import type { TwitchStream } from '../../types';
import { stampedPreview } from '../followRefresh';
import { ProviderMark } from '../../components/ProviderLogo';
import { isTwitchStream, streamProvider } from '../../utils/streamProvider';
import { CardChip } from '../../components/ui/CardChip';
import { HypeTrainChip, type HypeTrainBadgeInfo } from '../../components/ui/HypeTrainChip';
import { TogetherTag } from '../../components/SharedViewers';
import { useT } from '../../i18n';
import { useFormat } from '../../i18n/format';
import { useAppStore } from '../../stores/AppStore';
import { combinedViewerNote, displayedViewerCount, groupFor } from '../../utils/sharedViewers';
import { SevenTvAvatar } from '../../components/SevenTvAvatar';
import { sevenTvIdForStream } from '../../services/sevenTvPictures';
import { useChannelHold } from './ChannelHold';
import { StreamCardTags, type CardTagFilter } from './StreamCardTags';
import { NO_TAGS } from '../../utils/tagFilter';

const thumbUrl = (stream: TwitchStream): string => stampedPreview(stream.thumbnail_url);

export type { HypeTrainBadgeInfo };

const HypeTrainBadge: React.FC<{ info: HypeTrainBadgeInfo }> = ({ info }) => <HypeTrainChip info={info} />;

const StreakBadge: React.FC<{ streak: number }> = ({ streak }) => (
  // The shared card chip, flat: an opaque-enough fill rather than a backdrop
  // blur, which would be a composited layer PER CARD on a device whose whole
  // cost is compositing, and over a thumbnail the two read the same.
  <CardChip kind="streak" flat>
    <Flame size={10} className="stroke-[2.5]" />
    <span>{streak}</span>
  </CardChip>
);

export const MobileStreamCard: React.FC<{
  stream: TwitchStream;
  hypeTrain?: HypeTrainBadgeInfo;
  watchStreak?: number;
  onPress: (stream: TwitchStream) => void;
  /** Mark non-Twitch rows with their platform. Off where the screen already
   *  says which platform every row is on (Browse switched to Kick). */
  showPlatform?: boolean;
  variant?: 'card' | 'row';
  /** Off where the screen already names the category (a category's own list). */
  showCategory?: boolean;
  /** A category screen's tag filter: the card then draws the stream's tags in
   *  a line its pills toggle (card variant only). */
  tagFilter?: CardTagFilter;
}> = ({ stream, hypeTrain, watchStreak, onPress, variant = 'card', showPlatform = true, showCategory = true, tagFilter }) => {
  const t = useT();
  const fmt = useFormat();
  // The icon means "you can earn drops HERE", not "this game has drops".
  // There is deliberately no third state for "this category has drops but not
  // on this channel": that is a promise the channel cannot keep, and a card is
  // the wrong place to explain someone else's campaign rules.
  const isTwitch = isTwitchStream(stream);
  // Twitch's Shared Viewership or Shared Chat, from the Rust home snapshot.
  // Read here rather than passed in, so every screen's cards carry it.
  const collab = useAppStore((s) => groupFor(s.collaborations, s.sharedChats, stream));
  const shownViewers = displayedViewerCount(stream.viewer_count, collab) ?? stream.viewer_count;
  const viewerNote = combinedViewerNote(stream.viewer_count, collab);
  // Rust stamps it on every Twitch row it serves; a Kick stream in the same
  // category earns nothing.
  const hasDrops = isTwitch && !!stream.drops_earnable;
  const hold = useChannelHold(stream, onPress);

  if (variant === 'row') {
    return (
      <>
      <button
        {...hold.handlers}
        className="w-full text-left glass-panel media-card p-1.5 flex items-start gap-2.5 active:opacity-80 transition-opacity select-none [-webkit-touch-callout:none]"
      >
        <div className="sn-card-thumb relative w-[152px] shrink-0 overflow-hidden self-start">
          <img
            loading="lazy"
            decoding="async"
            src={thumbUrl(stream)}
            alt=""
            className="w-full aspect-video object-cover"
            draggable={false}
          />
          <span
            className="blend-live-dot absolute top-1.5 left-1.5 shadow-[0_0_0_1.5px_rgba(0,0,0,0.45),0_0_4px_color-mix(in_srgb,var(--color-live)_70%,transparent)]"
            aria-label={t('mobile-stream-card-live')}
          />
          {hasDrops && (
            <CardChip
              kind="drops"
              size="xs"
              aria-label={t('mobile-stream-card-drops-enabled')}
              style={{
                position: 'absolute',
                top: 4,
                right: 4,
                width: 18,
                height: 18,
                padding: 0,
                justifyContent: 'center',
                borderRadius: 6,
              }}
            >
              <Package size={10} weight="bold" aria-hidden />
            </CardChip>
          )}
          {hypeTrain && (
            // Too small for the kind's word: its color says it, its name is
            // read out.
            <CardChip
              kind={hypeTrain.isGolden && !hypeTrain.look?.palette ? 'hype-golden' : 'hype'}
              size="xs"
              aria-label={t('mobile-stream-card-hype-level', {
                name: hypeTrain.look?.name ?? t('mobile-stream-card-hype-train'),
                level: hypeTrain.level,
              })}
              style={{
                ...(hypeTrain.look?.palette ? ({ '--color-accent': hypeTrain.look.palette.badge } as React.CSSProperties) : {}),
                position: 'absolute',
                bottom: 4,
                left: 4,
                fontSize: 9,
                gap: 2,
              }}
            >
              <svg className="w-2 h-2" viewBox="0 0 15 13" fill="none">
                <path
                  fillRule="evenodd"
                  clipRule="evenodd"
                  d="M4.10001 0.549988H2.40001V4.79999H0.700012V10.75H1.55001C1.55001 11.6889 2.31113 12.45 3.25001 12.45C4.1889 12.45 4.95001 11.6889 4.95001 10.75H5.80001C5.80001 11.6889 6.56113 12.45 7.50001 12.45C8.4389 12.45 9.20001 11.6889 9.20001 10.75H10.05C10.05 11.6889 10.8111 12.45 11.75 12.45C12.6889 12.45 13.45 11.6889 13.45 10.75H14.3V0.549988H6.65001V2.24999H7.50001V4.79999H4.10001V0.549988ZM12.6 9.04999V6.49999H2.40001V9.04999H12.6ZM9.20001 4.79999H12.6V2.24999H9.20001V4.79999Z"
                  fill="currentColor"
                />
              </svg>
              <span>{hypeTrain.level}</span>
            </CardChip>
          )}
        </div>
        {/* Top-aligned to the preview so 1-line and 2-line titles share one calm scan line;
            pr-1 aligns text 10px from the card's right edge like the card variant. */}
        <div className="flex-1 min-w-0 flex flex-col gap-0.5 pt-[2px] pr-1">
          <h3 className="text-textPrimary font-semibold text-[13.5px] leading-[17px] line-clamp-2 mb-px">
            <StreamTitleWithEmojis title={stream.title} />
          </h3>
          <div className="flex items-center gap-1 text-textSecondary text-[12.5px] leading-4">
            {stream.profile_image_url && (
              <SevenTvAvatar
                cosmeticsId={sevenTvIdForStream(stream)}
                px={16}
                src={stream.profile_image_url}
                alt=""
                draggable={false}
                loading="lazy"
                decoding="async"
                className="w-4 h-4 rounded-full object-cover shrink-0 ring-1 ring-borderSubtle"
              />
            )}
            <span className="truncate">{stream.user_name}</span>
            {collab && <TogetherTag collab={collab} compact />}
            {/* At the name's cap height: the Kick K fills its box, so 12 stood
                taller than the letters beside it. */}
            {showPlatform && !isTwitch && <ProviderMark provider={streamProvider(stream)} size={10} />}
            {stream.broadcaster_type === 'partner' && (
              <svg className="w-2.5 h-2.5 flex-shrink-0" viewBox="0 0 16 16" fill="#9146FF">
                <path
                  fillRule="evenodd"
                  d="M12.5 3.5 8 2 3.5 3.5 2 8l1.5 4.5L8 14l4.5-1.5L14 8l-1.5-4.5ZM7 11l4.5-4.5L10 5 7 8 5.5 6.5 4 8l3 3Z"
                  clipRule="evenodd"
                ></path>
              </svg>
            )}
          </div>
          {showCategory && stream.game_name && (
            <div className="flex items-center min-w-0 text-textMuted text-[12px] leading-[15px]">
              <span className="truncate min-w-0">{stream.game_name}</span>
            </div>
          )}
          <div className="flex items-center gap-2.5 text-[12px] leading-[15px]">
            <span
              className="inline-flex items-center gap-1 tabular-nums text-textMuted"
              aria-label={viewerNote ?? t('viewers-count', { count: shownViewers })}
            >
              <UsersThree size={12} weight="bold" className="shrink-0 opacity-80" aria-hidden />
              {fmt.number(shownViewers)}
            </span>
            {!!watchStreak && watchStreak > 0 && (
              <span
                className="flex items-center gap-0.5 tabular-nums text-[#fcd34d] [html[data-theme-tone=light]_&]:text-[#92400e]"
                aria-label={t('mobile-stream-card-streak', { count: watchStreak })}
              >
                <Flame size={11} className="fill-current stroke-[2.5]" aria-hidden />
                {watchStreak}
              </span>
            )}
          </div>
        </div>
      </button>
      </>
    );
  }

  const card = (
    <button
      {...hold.handlers}
      className={`w-full text-left glass-panel media-card p-1.5 active:opacity-80 transition-opacity select-none [-webkit-touch-callout:none]${tagFilter ? ' h-full' : ''}`}
    >
      <div className="sn-card-thumb relative mb-1.5 overflow-hidden">
        <img
          loading="lazy"
          decoding="async"
          src={thumbUrl(stream)}
          alt=""
          className="w-full aspect-video object-cover"
          draggable={false}
        />
        <div className="absolute top-1.5 left-1.5 flex items-center gap-1">
          {hasDrops && (
            <CardChip kind="drops">
              <Package size={10} />
              <span>{t('mobile-stream-card-drops')}</span>
            </CardChip>
          )}
          {hypeTrain && <HypeTrainBadge info={hypeTrain} />}
        </div>
        <CardChip
          kind="neutral"
          className="absolute bottom-1.5 left-1.5 tabular-nums"
          aria-label={viewerNote ?? t('viewers-live-aria', { count: shownViewers })}
        >
          <span className="blend-live-dot" aria-hidden />
          {fmt.number(shownViewers)}
        </CardChip>
        {!!watchStreak && watchStreak > 0 && (
          <div className="absolute bottom-1.5 right-1.5">
            <StreakBadge streak={watchStreak} />
          </div>
        )}
      </div>
      {/* 10px from the card's edge (6px frame + 4px), matching desktop's live cards. */}
      <div className="space-y-0.5 px-1 pb-1">
        <h3 className="text-textPrimary font-semibold text-[14px] leading-[18.5px] line-clamp-2 mb-px">
          <StreamTitleWithEmojis title={stream.title} />
        </h3>
        <div className="flex items-center gap-1 text-textSecondary text-[13px] leading-[17px]">
          {stream.profile_image_url && (
            <SevenTvAvatar
              cosmeticsId={sevenTvIdForStream(stream)}
              px={16}
              src={stream.profile_image_url}
              alt=""
              draggable={false}
              loading="lazy"
              decoding="async"
              className="w-4 h-4 rounded-full object-cover shrink-0 ring-1 ring-borderSubtle"
            />
          )}
          <span className="truncate">{stream.user_name}</span>
          {collab && <TogetherTag collab={collab} />}
          {showPlatform && !isTwitch && <ProviderMark provider={streamProvider(stream)} size={10} />}
          {stream.broadcaster_type === 'partner' && (
            <svg className="w-3 h-3 flex-shrink-0" viewBox="0 0 16 16" fill="#9146FF">
              <path
                fillRule="evenodd"
                d="M12.5 3.5 8 2 3.5 3.5 2 8l1.5 4.5L8 14l4.5-1.5L14 8l-1.5-4.5ZM7 11l4.5-4.5L10 5 7 8 5.5 6.5 4 8l3 3Z"
                clipRule="evenodd"
              ></path>
            </svg>
          )}
        </div>
        {/* Reserved height, so cards in a row share a baseline whether or not
            this one has a category. */}
        {showCategory && (
          <div className="flex items-center gap-1 text-textMuted text-[12.5px] min-h-4">
            {stream.game_name && <span className="line-clamp-1">{stream.game_name}</span>}
          </div>
        )}
        {/* The tag line's band: reserved on every card of a screen that
            filters by tags, so cards in a row keep one baseline. The line is
            drawn over it from outside this button (no nested buttons). */}
        {tagFilter && <div aria-hidden className="h-8" />}
      </div>
    </button>
  );

  return (
    <>
      {tagFilter ? (
        <div className="relative h-full">
          {card}
          <StreamCardTags
            tags={stream.tags ?? NO_TAGS}
            filter={tagFilter}
            bandHandlers={hold.handlers}
            consumeHeld={hold.consumeHeld}
          />
        </div>
      ) : (
        card
      )}
    </>
  );
};
