import type { CSSProperties, KeyboardEvent, ReactNode } from 'react';
import { Film, Scissors, Sparkles, Upload } from 'lucide-react';
import { UsersThree } from 'phosphor-react';
import { TwitchVerifiedMark } from './ui/TwitchGlyph';
import { VodProgressBar, VodRecordingBadge } from './VodCardMarks';
import { VOD_FALLBACK_THUMB, type MediaKind } from '../utils/vodProgress';
import { glowThumbProps } from '../utils/mediaGlow';
import type { VodProgressSummary } from '../types';
import { SevenTvAvatar } from './SevenTvAvatar';
import { CardChip } from './ui/CardChip';
import { ClampedTitle } from './home/CardHovers';

/**
 * The one card every clip and VOD in the app is drawn with: Home's Continue
 * Watching rail and category Clips / Videos grids, and a channel profile's
 * Clips / Videos tabs.
 *
 * Shape: built like the live stream cards (Brandon 2026-12-04, "more
 * consistent"): a 16:9 picture in a 6px frame with concentric corners, its
 * chips (what kind it is, views or time left, how long) at the same 6px inset,
 * a watched track in the gap under it, and the text 10px from the card's edge.
 * The body is only what it is called and who made it. The hover affordance is
 * the live cards' own: the picture grows out to the card's edges.
 */

export type { MediaKind };

const KIND_LABEL: Record<MediaKind, { label: string; Icon: typeof Film }> = {
  clip: { label: 'Clip', Icon: Scissors },
  vod: { label: 'VOD', Icon: Film },
  highlight: { label: 'Highlight', Icon: Sparkles },
  upload: { label: 'Upload', Icon: Upload },
};

export interface MediaCardChannel {
  name: string;
  /** Absent means "not known yet": the row shows no placeholder, a grey
   *  monogram would only be noise next to cards that have the real one. */
  avatarUrl?: string;
  /** The channel's 7TV cosmetics id, so its 7TV picture can stand in for
   *  `avatarUrl`. */
  sevenTvId?: string | null;
  /** Twitch partner: draws the verified mark after the name. */
  partner?: boolean;
}

export interface MediaCardProps {
  kind: MediaKind;
  title: string;
  /** Already resolved: placeholders substituted, fallback applied. */
  thumbnailUrl: string;
  /** "5:41:27" for a VOD, "28.4s" for a clip. Bottom-right of the scrim. */
  durationLabel?: string;
  /** Bottom-left of the scrim, unless `stat` overrides it. */
  viewCount?: number;
  /** Replaces the view count (Continue Watching shows time left instead). */
  stat?: ReactNode;
  progress?: VodProgressSummary;
  lengthSeconds?: number;
  /** Helix/GQL video status; "recording" shows the Live now pill. */
  status?: string;
  /** Top-right of the thumbnail: a reaction count, a dismiss button. */
  topRight?: ReactNode;
  channel: MediaCardChannel;
  /** Optional click handler on the channel avatar/name to open their profile (SN-766). */
  onChannelClick?: () => void;
  /** Right end of the channel row, typically the date. */
  trailing?: ReactNode;
  /** Category the media was made in. Always has a line reserved, so a grid
   *  with a few unknowns stays level. */
  category?: string;
  /** Trails the category on its line: "Clipped by X". Watch position is
   *  already on the thumbnail (bar + time left), so VODs pass nothing. */
  note?: string;
  onClick: () => void;
  className?: string;
  style?: CSSProperties;
  ariaLabel?: string;
}

export function MediaCard({
  kind,
  title,
  thumbnailUrl,
  durationLabel,
  viewCount,
  stat,
  progress,
  lengthSeconds,
  status,
  topRight,
  channel,
  onChannelClick,
  trailing,
  category,
  note,
  onClick,
  className = '',
  style,
  ariaLabel,
}: MediaCardProps) {
  const { label, Icon } = KIND_LABEL[kind];
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onClick();
    }
  };

  const statChip =
    stat ??
    (viewCount !== undefined && (
      <>
        <UsersThree size={12} weight="bold" className="shrink-0 opacity-80" aria-hidden />
        {viewCount.toLocaleString()}
      </>
    ));

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={ariaLabel ?? title}
      // Not overflow-hidden: the picture grows out over the 6px frame and the
      // glass-panel's 1px border on hover, which a clip at the padding box
      // would cut back to a 1px rim (the live cards' trap).
      className={`glass-panel media-card group/card relative cursor-pointer p-1.5 transition-all duration-200 hover:bg-glass-hover focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent/60 ${className}`}
      style={style}
      onClick={onClick}
      onKeyDown={onKeyDown}
      // Hovering anywhere on the card moves the channel's 7TV picture.
      data-avatar-hover=""
    >
      {/* The frame holds the size and the chips; the picture is its own layer
          (`.media-card-preview`), which grows out to the card's edges on
          hover, as on the live stream cards. */}
      <div className="relative mb-2 aspect-video">
        <div className="media-card-preview bg-black/30">
          <img
            loading="lazy"
            src={thumbnailUrl}
            alt=""
            // The card takes its colour from its own thumbnail. Same helper the
            // hand-rolled live cards in Home use, so there is one path rather
            // than two that can drift.
            {...glowThumbProps(thumbnailUrl)}
            onError={(e) => {
              e.currentTarget.src = VOD_FALLBACK_THUMB;
            }}
            className="absolute inset-0 h-full w-full object-cover"
          />
        </div>

        {/* What kind of media this is, top-left, so a grid that mixes
            highlights into past broadcasts stays scannable. */}
        <CardChip kind="neutral" className="pointer-events-none absolute left-1.5 top-1.5">
          <Icon size={10} strokeWidth={2.5} aria-hidden />
          {label}
        </CardChip>

        {status === 'recording' ? <VodRecordingBadge status={status} /> : topRight}

        {statChip && (
          <CardChip kind="neutral" className="pointer-events-none absolute bottom-1.5 left-1.5 tabular-nums">
            {statChip}
          </CardChip>
        )}
        {durationLabel && (
          <CardChip kind="neutral" className="pointer-events-none absolute bottom-1.5 right-1.5 tabular-nums">
            {durationLabel}
          </CardChip>
        )}

        <VodProgressBar progress={progress} lengthSeconds={lengthSeconds} />
      </div>

      {/* 10px from the card's edge (6px frame + 4px), the live cards' text. */}
      <div className="mt-1 px-1 pb-1 space-y-0.5 min-w-0">
        {/* One line, always: the title is the least stable thing on the card,
            and letting it wrap is what used to push the category off. When the
            line cuts it, hovering shows the whole title. */}
        <ClampedTitle
          title={title}
          className="text-textPrimary font-medium text-sm line-clamp-1 min-h-5 transition-colors group-hover/card:text-accent"
        />
        <div className="flex items-center gap-1.5 text-xs text-textSecondary">
          {onChannelClick ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChannelClick();
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') e.stopPropagation();
              }}
              className="group/chan inline-flex min-w-0 items-center gap-1.5 text-left text-textSecondary hover:text-accent transition-colors focus-visible:outline-none focus-visible:underline cursor-pointer"
            >
              {channel.avatarUrl && (
                <SevenTvAvatar
                  cosmeticsId={channel.sevenTvId}
                  px={16}
                  motion="hover"
                  hoverScope="[data-avatar-hover]"
                  loading="lazy"
                  src={channel.avatarUrl}
                  alt=""
                  className="h-4 w-4 shrink-0 rounded-full object-cover ring-1 ring-borderSubtle"
                />
              )}
              {/* min-w-0 is load-bearing for `truncate` inside a flex row. */}
              <span className="min-w-0 truncate group-hover/chan:underline">{channel.name}</span>
              {channel.partner && <TwitchVerifiedMark size={12} className="shrink-0 text-[#9146FF]" />}
            </button>
          ) : (
            <>
              {channel.avatarUrl && (
                <SevenTvAvatar
                  cosmeticsId={channel.sevenTvId}
                  px={16}
                  motion="hover"
                  hoverScope="[data-avatar-hover]"
                  loading="lazy"
                  src={channel.avatarUrl}
                  alt=""
                  className="h-4 w-4 shrink-0 rounded-full object-cover ring-1 ring-borderSubtle"
                />
              )}
              {/* min-w-0 is load-bearing for `truncate` inside a flex row. */}
              <span className="min-w-0 truncate">{channel.name}</span>
              {channel.partner && <TwitchVerifiedMark size={12} className="text-[#9146FF]" />}
            </>
          )}
          {trailing && <span className="ml-auto shrink-0 tabular-nums text-textMuted">{trailing}</span>}
        </div>
        <p className="min-h-4 truncate text-xs leading-4 text-textMuted">
          {[category, note].filter(Boolean).join(' \u00b7 ')}
        </p>
      </div>
    </div>
  );
}

export default MediaCard;
