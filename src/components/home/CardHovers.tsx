// The Home live card's three hovers: the category pops out its box art, the
// streamer's name opens a mini profile, and a title cut off at one line shows
// whole.
//
// Why TS: presentation only. The profile's bio and follower count come from
// Rust (`get_channel_about_data`, which keeps each answer five minutes, so the
// profile window opened right after reads the same one), and the box art is
// Twitch's own picture address filled in with the row's category id.
import { cloneElement, useEffect, useState, type FocusEvent, type MouseEvent, type ReactElement } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { Tooltip, type TooltipChildProps } from '../ui/Tooltip';
import { HOVER_CARD_SKIN } from '../ui/hoverCardSkin';
import StreamTitleWithEmojis from '../StreamTitleWithEmojis';
import { formatViewerCount } from '../../utils/streamStats';
import { formatStreamUptime } from '../../utils/chatCommands';
import { isTwitchStream } from '../../utils/streamProvider';
import { twitchBoxArt } from '../../utils/boxArt';
import type { TwitchStream } from '../../types';
import type { ChannelAboutData } from '../../types/panels';

const PartnerMark = () => (
    <svg className="w-3 h-3 flex-shrink-0" viewBox="0 0 16 16" fill="#9146FF" aria-label="Partner">
        <path fillRule="evenodd" d="M12.5 3.5 8 2 3.5 3.5 2 8l1.5 4.5L8 14l4.5-1.5L14 8l-1.5-4.5ZM7 11l4.5-4.5L10 5 7 8 5.5 6.5 4 8l3 3Z" clipRule="evenodd" />
    </svg>
);

// ---------------------------------------------------------------------------
// Category: its box art

/** The category name, and over it the category's box art. Only Twitch rows
 *  carry a category id with art behind it; any other platform's category keeps
 *  the plain name label. */
export function CategoryHover({ stream, children }: { stream: TwitchStream; children: ReactElement<TooltipChildProps> }) {
    const art = isTwitchStream(stream) && stream.game_id ? twitchBoxArt(stream.game_id) : '';
    if (!art) {
        return <Tooltip content={stream.game_name} side="bottom">{children}</Tooltip>;
    }
    return (
        <Tooltip
            content={
                // Just the picture: the name is the line being hovered, so
                // repeating it under the art says nothing new (Brandon
                // 2026-12-04). aspect reserves the height before the picture
                // lands, so the tooltip measures right on its first paint.
                <div className="aspect-[3/4] w-[132px] overflow-hidden rounded-[11px] bg-white/5">
                    <img src={art} alt={stream.game_name} draggable={false} className="h-full w-full object-cover" />
                </div>
            }
            containerClassName={`rounded-[12px] ${HOVER_CARD_SKIN}`}
            side="top"
        >
            {children}
        </Tooltip>
    );
}

// ---------------------------------------------------------------------------
// Streamer: a mini profile

/** The streamer's name and avatar, and over them a small profile: picture,
 *  name, followers, how long they have been live, and their bio. A click still
 *  opens the full profile. */
export function StreamerHover({
    stream,
    avatar,
    children,
}: {
    stream: TwitchStream;
    avatar?: string;
    children: ReactElement<TooltipChildProps>;
}) {
    const twitch = isTwitchStream(stream) && !!stream.user_login;
    const [about, setAbout] = useState<ChannelAboutData | null>(null);
    // The request starts when the pointer arrives, not when the card opens, so
    // the profile is usually in hand by the time the delay is over and the card
    // draws once at its final size.
    const [asking, setAsking] = useState<Promise<ChannelAboutData | null> | null>(null);

    const ask = () => {
        if (!twitch || asking) return;
        setAsking(
            invoke<ChannelAboutData>('get_channel_about_data', { channelLogin: stream.user_login })
                .then((data) => {
                    setAbout(data);
                    return data;
                })
                .catch(() => null),
        );
    };

    const target = children;
    const onMouseEnter = (e: MouseEvent) => {
        target.props.onMouseEnter?.(e);
        ask();
    };
    const onFocus = (e: FocusEvent) => {
        target.props.onFocus?.(e);
        ask();
    };
    const onMouseLeave = (e: MouseEvent) => {
        target.props.onMouseLeave?.(e);
        // Asked again next time; Rust answers from its copy for five minutes.
        setAsking(null);
    };

    return (
        <Tooltip
            content={<StreamerPop stream={stream} avatar={avatar} about={about} pending={asking} twitch={twitch} />}
            containerClassName={`w-[264px] rounded-[14px] ${HOVER_CARD_SKIN}`}
            side="top"
            delay={400}
        >
            {cloneElement(target, { onMouseEnter, onMouseLeave, onFocus })}
        </Tooltip>
    );
}

function StreamerPop({
    stream,
    avatar,
    about: known,
    pending,
    twitch,
}: {
    stream: TwitchStream;
    avatar?: string;
    about: ChannelAboutData | null;
    /** The request still on its way when the card opened, if any. */
    pending: Promise<ChannelAboutData | null> | null;
    twitch: boolean;
}) {
    // The card is drawn from what it was given when it opened, so a profile
    // that lands after that fills it in here.
    const [late, setLate] = useState<ChannelAboutData | null>(null);
    useEffect(() => {
        if (known || !pending) return;
        let open = true;
        void pending.then((data) => {
            if (open && data) setLate(data);
        });
        return () => {
            open = false;
        };
    }, [known, pending]);
    const about = known ?? late;
    const picture = about?.profile_image_url || avatar;
    const bio = about?.description?.trim();
    const uptime = formatStreamUptime(stream.started_at);
    const facts = [
        about?.follower_count != null ? `${formatViewerCount(about.follower_count)} followers` : null,
        uptime ? `Live for ${uptime}` : null,
    ].filter(Boolean);

    return (
        <div className="p-3">
            <div className="flex items-center gap-2.5 min-w-0">
                {picture ? (
                    <img
                        src={picture}
                        alt=""
                        draggable={false}
                        className="h-11 w-11 shrink-0 rounded-full object-cover ring-1 ring-white/15"
                    />
                ) : (
                    <div className="h-11 w-11 shrink-0 rounded-full bg-white/10" />
                )}
                <div className="min-w-0">
                    <div className="flex items-center gap-1 min-w-0">
                        <span className="truncate text-[14px] font-semibold leading-tight text-textPrimary">
                            {about?.display_name || stream.user_name || stream.user_login}
                        </span>
                        {stream.broadcaster_type === 'partner' && <PartnerMark />}
                    </div>
                    {facts.length > 0 && (
                        <div className="mt-0.5 truncate text-[11.5px] tabular-nums text-white/60">
                            {facts.join(' · ')}
                        </div>
                    )}
                </div>
            </div>
            {/* The bio, when Twitch has one. Until the profile arrives, three
                faint bars hold its place so the card does not grow under the
                pointer. */}
            {twitch && !about && (
                <div className="mt-2.5 space-y-1.5" aria-hidden>
                    <div className="h-2 w-full rounded-full bg-white/[0.07]" />
                    <div className="h-2 w-[85%] rounded-full bg-white/[0.07]" />
                    <div className="h-2 w-[60%] rounded-full bg-white/[0.07]" />
                </div>
            )}
            {bio && (
                <p className="mt-2.5 text-[12px] leading-snug text-white/75 line-clamp-4 break-words">{bio}</p>
            )}
        </div>
    );
}

// ---------------------------------------------------------------------------
// Title: the whole of it

/** A stream title held to one line on the card. When the line cuts it off,
 *  hovering shows the whole title just above it, as wide as the line; a title
 *  that already fits shows nothing. */
export function ClampedTitle({ title, className }: { title: string; className: string }) {
    const [cut, setCut] = useState(false);
    const [width, setWidth] = useState(0);

    // Measured when the pointer arrives, never on a timer or an observer: the
    // grid holds hundreds of these and only the hovered one needs the answer.
    const measure = (e: MouseEvent<HTMLElement>) => {
        const el = e.currentTarget;
        const over = el.scrollHeight > el.clientHeight + 1;
        if (over !== cut) setCut(over);
        if (el.clientWidth !== width) setWidth(el.clientWidth);
    };

    return (
        <Tooltip
            content={
                cut ? (
                    // The line's own width plus this padding, so the whole title
                    // sits over the cut one, edge for edge.
                    <div style={{ width: width + 24 }} className="px-3 py-2 text-[13px] font-medium leading-snug text-textPrimary break-words">
                        <StreamTitleWithEmojis title={title} />
                    </div>
                ) : null
            }
            disabled={!cut}
            containerClassName={`rounded-[12px] ${HOVER_CARD_SKIN}`}
            side="top"
            // The title is measured on arrival; the next move opens it.
            requirePointerMove
        >
            <h3 className={className} onMouseEnter={measure}>
                <StreamTitleWithEmojis title={title} />
            </h3>
        </Tooltip>
    );
}
