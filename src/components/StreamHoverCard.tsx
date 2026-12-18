import StreamTitleWithEmojis from './StreamTitleWithEmojis';
import { Package } from 'phosphor-react';
import { formatStreamUptime } from '../utils/chatCommands';
import type { TwitchStream } from '../types';
import { streamProvider } from '../utils/streamProvider';
import { thumbFitFor } from '../utils/thumbFit';
import { CardChip } from './ui/CardChip';
import { HOVER_CARD_SKIN } from './ui/hoverCardSkin';
import { CollabAvatarStack } from './SharedViewers';
import { collabNames, isTogether, type ChannelGroup } from '../utils/sharedViewers';
import { useT } from '../i18n';
import { useFormat } from '../i18n/format';

// Replaces the tooltip's default centered pill. Solid, like the Home card's
// hovers. The corners and the preview's frame below are one pair: 14px card,
// 6px frame, 8px preview corners, so the two curves run parallel.
export const STREAM_HOVER_CARD_CLASS = `w-72 rounded-[14px] ${HOVER_CARD_SKIN}`;

// Helix hands back the placeholder in two spellings depending on the endpoint.
// 440x248 is roughly the card's width at 1.5x, so it stays sharp without
// pulling the 1280x720 the stream cards use.
const thumbnailUrl = (url: string) =>
    url
        .replace('%{width}', '440').replace('%{height}', '248')
        .replace('{width}', '440').replace('{height}', '248');

interface StreamHoverCardProps {
    stream: TwitchStream;
    hasDrops?: boolean;
    /** Twitch's Shared Viewership group or Shared Chat session, when the
     *  channel is in one. */
    collab?: ChannelGroup;
    /** The row being hovered already shows the name, category and viewer
     *  count (the expanded sidebar), so the card leaves them out. The
     *  collapsed sidebar is avatars only, and the card carries them. */
    rowSaysWho?: boolean;
}

/**
 * What a sidebar row shows on hover: the answer to "what is this person
 * streaming right now" without clicking in and waiting for the player to load.
 * It says only what the row does not, so beside an expanded row it is the
 * picture and the title.
 *
 * Stateless on purpose. It only mounts while the tooltip is open, so everything
 * computed here is already current as of the hover, and a card that lives for a
 * few seconds has no use for a ticking clock.
 */
const StreamHoverCard = ({ stream, hasDrops, collab, rowSaysWho = false }: StreamHoverCardProps) => {
    const t = useT();
    const fmt = useFormat();
    const uptime = formatStreamUptime(stream.started_at, t);
    const title = stream.title?.trim();

    return (
        <div>
            {/* Preview, inside a 6px frame. aspect-video reserves the height
                before the image lands, so the tooltip measures the card
                correctly on first paint instead of shifting once it loads. */}
            <div className="p-1.5 pb-0">
                <div className="relative w-full aspect-video overflow-hidden rounded-[8px] bg-white/5">
                    {stream.thumbnail_url && thumbFitFor(streamProvider(stream), false) === 'pillar' ? (
                        // A portrait picture keeps this card's landscape height (the
                        // tooltip is measured before it loads) and is shown whole over
                        // a blurred copy of itself instead of cropped to a strip.
                        <>
                            <img
                                src={thumbnailUrl(stream.thumbnail_url)}
                                alt=""
                                aria-hidden="true"
                                draggable={false}
                                className="absolute inset-0 w-full h-full object-cover scale-125 blur-xl opacity-60"
                            />
                            <img
                                src={thumbnailUrl(stream.thumbnail_url)}
                                alt=""
                                draggable={false}
                                className="relative w-full h-full object-contain"
                            />
                        </>
                    ) : stream.thumbnail_url ? (
                        <img
                            src={thumbnailUrl(stream.thumbnail_url)}
                            alt=""
                            draggable={false}
                            className="w-full h-full object-cover"
                        />
                    ) : null}

                    {hasDrops && (
                        <CardChip kind="drops" className="absolute top-1.5 left-1.5">
                            <Package size={10} />
                            <span>{t('stream-hover-card-drops')}</span>
                        </CardChip>
                    )}
                    {!rowSaysWho && (
                        <CardChip
                            kind="neutral"
                            className="absolute bottom-1.5 left-1.5 tabular-nums"
                            aria-label={t('stream-hover-card-live-viewers', { count: stream.viewer_count, shown: fmt.number(stream.viewer_count) })}
                        >
                            <span className="blend-live-dot" aria-hidden />
                            {fmt.number(stream.viewer_count)}
                        </CardChip>
                    )}
                    {uptime && (
                        <CardChip kind="neutral" className="absolute bottom-1.5 right-1.5 tabular-nums">
                            {uptime}
                        </CardChip>
                    )}
                </div>
            </div>

            {/* An untitled stream beside an expanded row has nothing left to
                say: the card is the framed picture alone. The text sits 10px
                from the card's edge, as on a Home card (6px frame + 4px). */}
            {(!rowSaysWho || title || collab) ? (
            <div className="px-2.5 pt-2 pb-2.5">
                {!rowSaysWho && (
                    <div className="flex items-center gap-1 min-w-0">
                        <span className="text-[13px] font-semibold text-textPrimary truncate">
                            {stream.user_name || stream.user_login}
                        </span>
                        {stream.broadcaster_type === 'partner' && (
                            <svg className="w-3 h-3 flex-shrink-0" viewBox="0 0 16 16" fill="#9146FF">
                                <path fillRule="evenodd" d="M12.5 3.5 8 2 3.5 3.5 2 8l1.5 4.5L8 14l4.5-1.5L14 8l-1.5-4.5ZM7 11l4.5-4.5L10 5 7 8 5.5 6.5 4 8l3 3Z" clipRule="evenodd" />
                            </svg>
                        )}
                    </div>
                )}

                {/* Titles are emoji-heavy. The shared renderer sizes them for
                    body copy, which at this text size makes them tower over the
                    line, so bring them back down. Beside an expanded row the
                    title is the card's whole text, so it reads at full ink. */}
                {title && (
                    <div
                        className={
                            rowSaysWho
                                ? 'text-[12.5px] font-medium leading-snug text-textPrimary line-clamp-3 [&_img]:w-4 [&_img]:h-4'
                                : 'mt-0.5 text-[11.5px] leading-snug text-textSecondary line-clamp-2 [&_img]:w-3.5 [&_img]:h-3.5'
                        }
                    >
                        <StreamTitleWithEmojis title={stream.title} />
                    </div>
                )}

                {/* No category (YouTube and TikTok send none) means no line, not
                    a made-up one: the title above already says what is on. */}
                {!rowSaysWho && stream.game_name && (
                    <div className="mt-1 text-[11px] text-textMuted truncate">
                        {stream.game_name}
                    </div>
                )}

                {collab && (
                    <div className={`${title || !rowSaysWho ? 'mt-2' : ''} flex items-center gap-2 min-w-0`}>
                        <CollabAvatarStack
                            collab={collab}
                            size={16}
                            ringClass="ring-[color:var(--color-background-tertiary)]"
                        />
                        <span className="min-w-0 text-[11px] leading-snug text-textSecondary line-clamp-2">
                            {t(isTogether(collab) ? 'stream-hover-card-streaming-together' : 'stream-hover-card-sharing-chat', { names: collabNames(collab) })}
                        </span>
                    </div>
                )}
            </div>
            ) : (
                <div className="h-1.5" />
            )}
        </div>
    );
};

export default StreamHoverCard;
