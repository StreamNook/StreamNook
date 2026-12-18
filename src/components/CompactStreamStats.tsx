import { useEffect, useRef } from 'react';
import { Timer, UsersThree } from 'phosphor-react';
import { useT } from '../i18n';
import { useFormat } from '../i18n/format';
import { useAppStore } from '../stores/AppStore';
import { unwatchChannel, useChannelState, watchChannel } from '../stores/channelStateStore';
import { combinedViewerNote, displayedViewerCount } from '../utils/sharedViewers';
import { formatUptimeClock } from '../utils/streamStats';
import { streamProvider } from '../utils/streamProvider';
import { Tooltip } from './ui/Tooltip';

/**
 * Viewer count and stream uptime for Compact View, which unmounts ChatWidget
 * and with it the chat header's watch and ticker. Holds its own watch on
 * Rust's channel state, self-contained so the title bar never re-renders
 * once a second.
 */
const CompactStreamStats = () => {
    const t = useT();
    const fmt = useFormat();
    const currentStream = useAppStore((s) => s.currentStream);
    const uptimeRef = useRef<HTMLSpanElement | null>(null);

    // Channel state is keyed by Twitch login. A Kick or YouTube slug that
    // happens to match a Twitch account would read that stranger's count, so
    // other providers keep the number the store carries.
    const userLogin = streamProvider(currentStream) === 'twitch' ? currentStream?.user_login?.toLowerCase() : undefined;
    const userId = currentStream?.user_id;
    const startedAt = currentStream?.started_at;
    const channelState = useChannelState(userLogin);

    useEffect(() => {
        if (!userLogin || !userId) return;
        void watchChannel(userLogin, userId);
        return () => {
            void unwatchChannel(userLogin);
        };
    }, [userLogin, userId]);

    // Until Rust's first answer lands, show the count the store captured when
    // the stream started, so entering Compact View never flashes an empty slot.
    const rawViewerCount = channelState?.viewers_at != null
        ? channelState.viewer_count
        : currentStream?.viewer_count ?? null;
    const viewerCount = displayedViewerCount(rawViewerCount, channelState?.collab);
    const viewerNote = combinedViewerNote(rawViewerCount, channelState?.collab);

    // Write the clock straight into the span rather than through state, so a
    // 1 Hz tick never re-renders the title bar. Held by its own ref, like the
    // chat header's clock.
    useEffect(() => {
        const tick = () => {
            if (uptimeRef.current) uptimeRef.current.textContent = formatUptimeClock(startedAt);
        };
        tick();
        const id = setInterval(tick, 1000);
        return () => clearInterval(id);
    }, [startedAt]);

    if (!currentStream) return null;

    return (
        <>
            {viewerCount !== null && (
                <Tooltip content={viewerNote ?? t('viewers-watching-now')} side="bottom">
                    <div
                        className="flex items-center gap-1 text-xs text-textSecondary"
                        aria-label={viewerNote ?? t('viewers-count', { count: viewerCount })}
                    >
                        <UsersThree size={13} weight="fill" />
                        <span className="tabular-nums">{fmt.number(viewerCount)}</span>
                    </div>
                </Tooltip>
            )}
            {startedAt && (
                <div className="flex items-center gap-1 text-xs text-textSecondary">
                    <Timer size={13} weight="bold" />
                    <span ref={uptimeRef} className="tabular-nums" />
                </div>
            )}
        </>
    );
};

export default CompactStreamStats;
