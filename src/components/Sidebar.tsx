import { useEffect, useState, useRef, useCallback, useMemo, memo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore, ensureHomeSnapshotSync, announceSidebar, refreshDiscover } from '../stores/AppStore';
import { ChevronLeft, ChevronRight, Users, Sparkles, Heart, Star } from 'lucide-react';
import { StreakMark } from './ui/StreakMark';
import { streakWording } from '../utils/streakWording';
import { Package } from 'phosphor-react';
import type { HypeTrainLookData, TwitchStream } from '../types';
import { getSidebarSettings, saveSidebarSettings, type SidebarMode } from './settings/InterfaceSettings';
import { providerLabel, type ProviderId } from '../types/providers';

import { useContextMenuStore } from '../stores/contextMenuStore';
import { usemultiNookStore } from '../stores/multiNookStore';
import { Tooltip } from './ui/Tooltip';
import { TogetherTag } from './SharedViewers';
import { combinedViewerNote, displayedViewerCount, groupFor, type ChannelGroup } from '../utils/sharedViewers';
import StreamHoverCard, { STREAM_HOVER_CARD_CLASS } from './StreamHoverCard';
import { ProviderLogo } from './ProviderLogo';
import { PlatformStackPicker } from './PlatformStackPicker';
import { SevenTvAvatar } from './SevenTvAvatar';
import { sevenTvIdForStream } from '../services/sevenTvPictures';
import { useFollowsStore } from '../stores/followsStore';
import { favoriteKeyOf, favoriteRefOf, isFavoriteNow, setFavoriteChannel } from '../utils/favoriteDoor';
import { streamProvider, streamKey } from '../utils/streamProvider';
import { watchStreakFor } from '../utils/watchStreak';
import { streamMiddleClickHandlers } from '../utils/openInMultiNook';
import { useStreamAvatars } from '../hooks/useStreamAvatars';
import { useStreamOnlyFullscreen } from '../hooks/useStreamOnlyFullscreen';
import { useT } from '../i18n';
import { useTitleBarAutoHide, useTitleBarAutoRevealed } from '../hooks/useTitleBarAutoHide';
import { useVerticalHidesSidebar } from '../hooks/useVerticalLayout';

import { Logger } from '../utils/logger';
import { IS_LINUX, IS_MOBILE, IS_WEBKITGTK } from '../utils/platform';
import { getThemeByIdWithCustom } from '../themes';
import { NookCanvas } from '../themes/nookmas/NookCanvas';
import { useNookStageShownValue } from '../themes/nookmas/stage';
import { formatViewerCount } from '../utils/streamStats';
import { useTwitchSignInReason } from '../utils/twitchSignIn';
const COMPACT_WIDTH = 56;
const DEFAULT_EXPANDED_WIDTH = 280;
const MIN_EXPANDED_WIDTH = 200;
const MAX_EXPANDED_WIDTH = 450;
const HIDDEN_TRIGGER_ZONE = 16; // pixels from left edge to trigger sidebar
const SIDEBAR_CLOSE_DELAY = 150; // milliseconds delay before closing in hidden mode
const SIDEBAR_EXPAND_MS = 200; // width-animation duration for compact / expand-on-hover
const SIDEBAR_BLUR_SETTLE_DELAY = SIDEBAR_EXPAND_MS + 40; // fade the glass in just after the expand settles
const SIDEBAR_WIDTH_STORAGE_KEY = 'sidebar-expanded-width';
// Row and avatar transitions. Only colours animate on every platform:
// transitioning layout properties (gap, avatar width/height) re-lays out every
// row on every frame of a sidebar expand (~541 layout transitions per open).
const ROW_TRANSITION = 'transition-colors duration-200';
const AVATAR_TRANSITION = '';
const ROW_REVEAL = IS_LINUX ? '' : 'animate-fade-in';
const SIDEBAR_CLOSE_REFRESH_COOLDOWN_MS = 30_000;
/** One empty list, so "nothing for this scope yet" keeps a stable identity. */
const NO_STREAMS: TwitchStream[] = [];

const getPersistedWidth = (): number => {
    try {
        const saved = localStorage.getItem(SIDEBAR_WIDTH_STORAGE_KEY);
        if (saved) {
            const width = parseInt(saved, 10);
            if (width >= MIN_EXPANDED_WIDTH && width <= MAX_EXPANDED_WIDTH) {
                return width;
            }
        }
    } catch (e) {
        Logger.error('[Sidebar] Failed to read persisted width:', e);
    }
    return DEFAULT_EXPANDED_WIDTH;
};

const persistWidth = (width: number): void => {
    try {
        localStorage.setItem(SIDEBAR_WIDTH_STORAGE_KEY, width.toString());
    } catch (e) {
        Logger.error('[Sidebar] Failed to persist width:', e);
    }
};

type HypeTrainStatus = { level: number; isGolden: boolean; look?: HypeTrainLookData };

/** The sidebar's hype mark: the kind's badge color (Rust's look) when it has
 *  one, else gold for a Golden Kappa train and purple for the rest. */
const hypeMark = (s: HypeTrainStatus) => ({
  color: s.look?.palette?.badge ?? (s.isGolden ? '#eab308' : '#9333ea'),
  words: `${s.look?.name ?? 'Hype Train'} LVL ${s.level}`,
});

interface SectionHeaderProps {
    icon: any;
    label: string;
    count: number;
    showExpanded: boolean;
    /** Extra classes for the icon, e.g. the favorites heart's pink fill. */
    iconClassName?: string;
    /** Fully-rendered icon override, for marks that need SVG attrs a
     *  className can't carry (the glass-gradient heart). */
    iconNode?: React.ReactNode;
    /** A control at the row's right end, drawn only while the sidebar is
     *  expanded (the Recommended header's platform picker). */
    trailing?: React.ReactNode;
}

// Module scope and memoized: defined inside Sidebar it became a new component
// type every render and remounted the whole list on each background refresh.
const SectionHeader = memo(({ icon: Icon, label, count, showExpanded, iconClassName = '', iconNode, trailing }: SectionHeaderProps) => (
    <div className={`
        flex items-center gap-2 px-2 py-2 text-textSecondary
        ${showExpanded ? 'justify-start' : 'justify-center'}
    `}>
        {iconNode ?? <Icon size={16} className={`flex-shrink-0 ${iconClassName}`} />}
        {showExpanded && (
            <>
                <span className="text-xs font-semibold uppercase tracking-wider">{label}</span>
                <span className="text-xs text-textMuted">({count})</span>
                {trailing && <span className="-my-1 ml-auto flex items-center">{trailing}</span>}
            </>
        )}
    </div>
));

interface StreamItemProps {
    stream: TwitchStream;
    showFavorite?: boolean;
    showExpanded: boolean;
    isCurrentStream: boolean;
    isFavorite: boolean;
    /** Subscribed to this channel on its platform (imported with the follows). */
    isSubscribed: boolean;
    /** The list is showing more than one platform, so rows need marking. */
    showPlatformBadge: boolean;
    hasDrops: boolean;
    hypeTrainStatus: HypeTrainStatus | undefined;
    watchStreak: number;
    /** Twitch's Shared Viewership group or Shared Chat session, when the
     *  channel is in one. */
    collab: ChannelGroup | undefined;
    isHeartAnimating: boolean;
    profileImage: string;
    onStreamClick: (e: React.MouseEvent, stream: TwitchStream) => void;
    onFavoriteClick: (e: React.MouseEvent, stream: TwitchStream) => void;
}

// Module scope and memoized like SectionHeader: a refresh reconciles each row in
// place instead of tearing the avatar <img> down and replaying its fade-in.
const StreamItem = memo(({
    stream,
    showFavorite = false,
    showExpanded,
    isCurrentStream,
    isFavorite,
    isSubscribed,
    showPlatformBadge,
    hasDrops,
    hypeTrainStatus,
    watchStreak,
    collab,
    isHeartAnimating,
    profileImage,
    onStreamClick,
    onFavoriteClick,
}: StreamItemProps) => {
    const t = useT();
    // A moving 7TV picture plays only while this row is pointed at.
    const [hovered, setHovered] = useState(false);
    return (
        <Tooltip
            content={<StreamHoverCard stream={stream} hasDrops={hasDrops} collab={collab} rowSaysWho={showExpanded} />}
            containerClassName={STREAM_HOVER_CARD_CLASS}
            delay={300}
            side="right"
            slot="card"
            suppressPointerFocus
        >
            <div
                aria-label={`${stream.user_name} - ${stream.title}`}
                // On Linux only colours transition: the gap and the avatar size
                // snap when the panel expands, because transitioning them
                // re-laid out every row on every frame of the expand.
                className={`group sn-sidebar-row
                    flex items-center px-2 py-1.5 cursor-pointer rounded ${ROW_TRANSITION}
                    ${isCurrentStream
                        ? 'border-l-2 border-accent hover:bg-surface-hover'
                        : 'hover:bg-surface-hover border-l-2 border-transparent'
                    }
                    ${showExpanded ? 'gap-2 justify-start' : 'gap-0 justify-center'}
                `}
                onClick={(e) => onStreamClick(e, stream)}
                {...streamMiddleClickHandlers(stream)}
                onContextMenu={(e) => useContextMenuStore.getState().openMenu(e, stream)}
                onMouseEnter={() => setHovered(true)}
                onMouseLeave={() => setHovered(false)}
            >
            <div className={`relative flex-shrink-0 ${AVATAR_TRANSITION}`}>
                <SevenTvAvatar
                    cosmeticsId={sevenTvIdForStream(stream)}
                    px={36}
                    motion="hover"
                    hovered={hovered}
                    loading="lazy"
                    src={profileImage}
                    alt={stream.user_name}
                    className={`rounded-full object-cover ${AVATAR_TRANSITION} ${showExpanded ? 'w-8 h-8' : 'w-9 h-9'}`}
                    onError={(e) => {
                        (e.target as HTMLImageElement).src = 'https://static-cdn.jtvnw.net/user-default-pictures-uv/75305d54-c7cc-40d1-bb9c-91c46bf27829-profile_image-70x70.png';
                    }}
                />
                {/* Which platform this channel is on — shown ONLY while the list
                    is mixed, and then on EVERY row including Twitch, since with
                    platforms mixed an unmarked row would be a guess rather than a
                    default. Scoped to one platform it disappears entirely. */}
                {/* The bare mark floats on the avatar — no disc behind it. A
                    background plate reads as a UI chip stuck to the picture; the
                    logo alone reads as what it is. A soft shadow keeps it legible
                    over a light avatar without drawing a container. */}
                {showPlatformBadge && (
                    <div className="absolute -top-1 -left-1 flex items-center justify-center drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]">
                        <ProviderLogo provider={streamProvider(stream)} size={12} />
                    </div>
                )}
                {isSubscribed && (
                    <Tooltip content={t('sidebar-subscribed')} delay={100} side="right">
                        <div className="absolute -bottom-0.5 -left-0.5 w-3 h-3 rounded-full bg-accent border-2 border-background flex items-center justify-center">
                            <Star size={6} className="text-white" fill="currentColor" />
                        </div>
                    </Tooltip>
                )}
                {hasDrops && !showExpanded && (
                    <div
                        aria-hidden
                        className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-[5px] flex items-center justify-center text-accent-on-surface"
                        style={{
                            backgroundColor: 'color-mix(in srgb, var(--color-accent) 18%, var(--color-background))',
                            boxShadow:
                                '0 0 0 2px var(--color-background), inset 0 0 0 1px color-mix(in srgb, var(--color-accent) 52%, transparent)',
                        }}
                    >
                        <Package size={11} weight="fill" />
                    </div>
                )}
                {hypeTrainStatus && !showExpanded && !hasDrops && (
                    <Tooltip content={hypeMark(hypeTrainStatus).words} delay={100} side="right">
                        <div
                            className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full flex items-center justify-center"
                            style={{
                                backgroundColor: hypeMark(hypeTrainStatus).color,
                                boxShadow: '0 0 0 2px var(--color-background)',
                            }}
                        >
                            <svg className="w-2.5 h-2.5 text-white" viewBox="0 0 15 13" fill="none">
                                <path fillRule="evenodd" clipRule="evenodd" d="M4.10001 0.549988H2.40001V4.79999H0.700012V10.75H1.55001C1.55001 11.6889 2.31113 12.45 3.25001 12.45C4.1889 12.45 4.95001 11.6889 4.95001 10.75H5.80001C5.80001 11.6889 6.56113 12.45 7.50001 12.45C8.4389 12.45 9.20001 11.6889 9.20001 10.75H10.05C10.05 11.6889 10.8111 12.45 11.75 12.45C12.6889 12.45 13.45 11.6889 13.45 10.75H14.3V0.549988H6.65001V2.24999H7.50001V4.79999H4.10001V0.549988ZM12.6 9.04999V6.49999H2.40001V9.04999H12.6ZM9.20001 4.79999H12.6V2.24999H9.20001V4.79999Z" fill="currentColor" />
                            </svg>
                        </div>
                    </Tooltip>
                )}
            </div>

            {showExpanded && (
                <div className={`flex-1 min-w-0 overflow-hidden ${ROW_REVEAL}`}>
                    <div className="flex items-center gap-1">
                        <span className="text-textPrimary text-sm font-medium truncate">
                            {stream.user_name}
                        </span>
                        {stream.broadcaster_type === 'partner' && (
                            <svg className="w-3 h-3 flex-shrink-0" viewBox="0 0 16 16" fill="#9146FF">
                                <path fillRule="evenodd" d="M12.5 3.5 8 2 3.5 3.5 2 8l1.5 4.5L8 14l4.5-1.5L14 8l-1.5-4.5ZM7 11l4.5-4.5L10 5 7 8 5.5 6.5 4 8l3 3Z" clipRule="evenodd" />
                            </svg>
                        )}
                        {/* Streaming or sharing chat with others: their faces
                            beside the name, no word, so the name keeps its room.
                            Who they are is on the hover card this row opens. */}
                        {collab && <TogetherTag collab={collab} compact />}
                        {watchStreak > 0 && (
                            <Tooltip content={streakWording(watchStreak, t)} delay={200} side="top">
                                <StreakMark count={watchStreak} className="ml-0.5 cursor-default" />
                            </Tooltip>
                        )}
                    </div>
                    <div className="flex items-center gap-1 text-xs text-textMuted truncate">
                        {/* No category (YouTube and TikTok send none): the title
                            says what is on instead. Never a made-up category. */}
                        <span className="truncate">{stream.game_name || stream.title}</span>
                        {hasDrops && (
                            <Tooltip content={t('sidebar-drops-enabled')} delay={100} side="top">
                                <span>
                                    <Package size={11} weight="fill" className="text-accent-on-surface flex-shrink-0" />
                                </span>
                            </Tooltip>
                        )}
                        {hypeTrainStatus && (
                            <Tooltip content={hypeMark(hypeTrainStatus).words} delay={100} side="top">
                                <span className="flex items-center gap-0.5 flex-shrink-0" style={{ color: hypeMark(hypeTrainStatus).color }}>
                                    <svg className="w-2.5 h-2.5" viewBox="0 0 15 13" fill="none">
                                        <path fillRule="evenodd" clipRule="evenodd" d="M4.10001 0.549988H2.40001V4.79999H0.700012V10.75H1.55001C1.55001 11.6889 2.31113 12.45 3.25001 12.45C4.1889 12.45 4.95001 11.6889 4.95001 10.75H5.80001C5.80001 11.6889 6.56113 12.45 7.50001 12.45C8.4389 12.45 9.20001 11.6889 9.20001 10.75H10.05C10.05 11.6889 10.8111 12.45 11.75 12.45C12.6889 12.45 13.45 11.6889 13.45 10.75H14.3V0.549988H6.65001V2.24999H7.50001V4.79999H4.10001V0.549988ZM12.6 9.04999V6.49999H2.40001V9.04999H12.6ZM9.20001 4.79999H12.6V2.24999H9.20001V4.79999Z" fill="currentColor" />
                                    </svg>
                                </span>
                            </Tooltip>
                        )}
                    </div>
                </div>
            )}

            {/* Viewer count on the name line, favorite heart under it on the
                game line. Stacked, the heart takes no width, so every row's
                count sits flush right whether or not it has a heart. */}
            {showExpanded && (
                <div className={`flex flex-col items-end flex-shrink-0 ${ROW_REVEAL}`}>
                    {(() => {
                        const shownCount = displayedViewerCount(stream.viewer_count, collab) ?? stream.viewer_count;
                        const note = combinedViewerNote(stream.viewer_count, collab);
                        return (
                            <div
                                className="flex h-5 items-center gap-1.5 text-xs tabular-nums text-textSecondary"
                                aria-label={note ?? t('viewers-live-aria', { count: shownCount })}
                            >
                                <span className="blend-live-dot" aria-hidden />
                                <span>{formatViewerCount(shownCount)}</span>
                            </div>
                        );
                    })()}
                    {showFavorite ? (
                        <Tooltip content={isFavorite ? t('sidebar-remove-favorite') : t('sidebar-add-favorite')} delay={200} side="top" suppressPointerFocus>
                            <button
                                onClick={(e) => onFavoriteClick(e, stream)}
                                aria-label={isFavorite ? t('sidebar-remove-favorite') : t('sidebar-add-favorite')}
                                className="grid h-4 w-4 place-items-center bg-transparent transition-transform duration-300 hover:scale-110 active:scale-95"
                            >
                                <Heart
                                    size={12}
                                    fill={isFavorite ? 'url(#glass-heart-fill)' : 'none'}
                                    stroke={isFavorite ? 'url(#glass-heart-stroke)' : 'currentColor'}
                                    strokeWidth={isFavorite ? 1.5 : 2}
                                    className={`transition-all duration-300 ${isFavorite ? 'drop-shadow-[0_4px_8px_color-mix(in_srgb,var(--color-highlight-pink)_50%,transparent)]' : 'text-textMuted hover:text-white opacity-0 group-hover:opacity-100'} ${isHeartAnimating ? 'animate-heart-break' : ''}`}
                                />
                            </button>
                        </Tooltip>
                    ) : (
                        <span aria-hidden className="h-4" />
                    )}
                </div>
            )}
        </div>
    </Tooltip>
    );
});

const Sidebar = ({ side = 'left' }: { side?: 'left' | 'right' }) => {
    const t = useT();
    // Right edge when chat is docked left with reveal-on-hover, so the two
    // don't fight over the same hover zone.
    const onRight = side === 'right';
    // Actions are stable for the store's lifetime; state goes through a
    // shallow-compared selector so an unrelated store tick never re-renders this.
    const {
        loadFollowedStreams,
        loadRecommendedStreams,
        loadMoreRecommendedStreams,
    } = useAppStore.getState();
    // StreamNook signed you out of Twitch itself; the empty state says so.
    const twitchSignInOwed = useTwitchSignInReason() !== null;
    const {
        followedStreams,
        recommendedStreams,
        hasMoreRecommended,
        isLoadingMore,
        currentStream,
        isAuthenticated,
        activeHypeTrainChannels,
        watchStreaks,
        collaborations,
        sharedChats,
    } = useAppStore(
        useShallow((s) => ({
            followedStreams: s.followedStreams,
            recommendedStreams: s.recommendedStreams,
            hasMoreRecommended: s.hasMoreRecommended,
            isLoadingMore: s.isLoadingMore,
            currentStream: s.currentStream,
            isAuthenticated: s.isAuthenticated,
            activeHypeTrainChannels: s.activeHypeTrainChannels,
            watchStreaks: s.watchStreaks,
            collaborations: s.collaborations,
            sharedChats: s.sharedChats,
            // Not destructured, and still load-bearing: the heart on each row
            // reads its label during render (utils/favoriteDoor), and this
            // counter is what moves when a label can change.
            favoriteVersion: s.favoriteVersion,
        })),
    );
    const isMultiNookActive = usemultiNookStore((s) => s.isMultiNookActive);


    const [chosenSidebarMode, setSidebarMode] = useState<SidebarMode>(() => {
        const settings = getSidebarSettings();
        return settings.mode;
    });
    // Stream-only full screen overrides whatever mode is chosen with hidden, so
    // the stream and chat get the screen and the list still slides in from the
    // edge. Disabled stays disabled: that viewer never wants the list.
    const streamOnlyFullscreen = useStreamOnlyFullscreen();
    // Whenever the title bar tucks away (that full screen, or "Hide title bar
    // while watching"), nothing reserves its row and the panel runs to the top.
    const titleBarAutoHides = useTitleBarAutoHide();
    const titleBarAutoRevealed = useTitleBarAutoRevealed();
    // Vertical screens' "Hide sidebar" does the same while that layout is on,
    // so only the video and chat stay on screen.
    const verticalHidesSidebar = useVerticalHidesSidebar();
    const sidebarMode: SidebarMode =
        (streamOnlyFullscreen || verticalHidesSidebar) && chosenSidebarMode !== 'disabled' ? 'hidden' : chosenSidebarMode;
    const [expandOnHover, setExpandOnHover] = useState(() => {
        const settings = getSidebarSettings();
        return settings.expandOnHover;
    });
    const activePlatform = useAppStore((s) => s.activePlatform);
    const nookEffect = useAppStore(
        (s) => getThemeByIdWithCustom(s.settings.theme ?? '', s.settings.custom_themes)?.effect === 'nookmas',
    );
    const nookStageShown = useNookStageShownValue();
    const [showRecommended, setShowRecommended] = useState(() => {
        const settings = getSidebarSettings();
        return settings.showRecommended;
    });

    const [isHovered, setIsHovered] = useState(false);
    const [isEdgeHovered, setIsEdgeHovered] = useState(false);
    const [isManuallyExpanded, setIsManuallyExpanded] = useState(false);

    const [expandedWidth, setExpandedWidth] = useState<number>(getPersistedWidth);
    const [isResizing, setIsResizing] = useState(false);

    // Whether the frosted-glass blur has faded in. It is held back until the
    // panel has finished expanding so the blur is never re-rasterized mid-resize.
    const [blurReady, setBlurReady] = useState(false);

    const sidebarRef = useRef<HTMLDivElement>(null);
    const scrollContainerRef = useRef<HTMLDivElement>(null);
    const edgeTriggerRef = useRef<HTMLDivElement>(null);
    const closeTimeoutRef = useRef<NodeJS.Timeout | null>(null);
    const [animatingHearts, setAnimatingHearts] = useState<Set<string>>(new Set());

    // Games with a drop campaign the account is actively in, from the Rust
    // Home snapshot (hourly, and on Home mount when stale).
    const dropsActiveGameNames = useAppStore((s) => s.dropsActiveGameNames);
    const dropsGameNames = useMemo(() => new Set(dropsActiveGameNames), [dropsActiveGameNames]);

    // Registering the Home snapshot sync here covers windows that boot straight
    // into a stream, where Home never mounts.
    useEffect(() => {
        void ensureHomeSnapshotSync();
    }, []);

    useEffect(() => {
        const handleSettingsChange = (event: CustomEvent<{ mode: SidebarMode; expandOnHover: boolean; showRecommended: boolean }>) => {
            setSidebarMode(event.detail.mode);
            setExpandOnHover(event.detail.expandOnHover);
            setShowRecommended(event.detail.showRecommended);
        };

        window.addEventListener('sidebar-settings-changed', handleSettingsChange as EventListener);
        return () => window.removeEventListener('sidebar-settings-changed', handleSettingsChange as EventListener);
    }, []);

    useEffect(() => {
        return () => {
            if (closeTimeoutRef.current) {
                clearTimeout(closeTimeoutRef.current);
            }
        };
    }, []);

    useEffect(() => {
        if (sidebarMode !== 'hidden') return;

        const handleDocumentMouseLeave = (e: MouseEvent) => {
            if (isResizing) return;
            if (e.relatedTarget === null) {
                setIsHovered(false);
                setIsEdgeHovered(false);
            }
        };

        const handleWindowBlur = () => {
            if (isResizing) return;
            setIsHovered(false);
            setIsEdgeHovered(false);
        };

        const handleMouseMove = (e: MouseEvent) => {
            if (isResizing) return;
            if ((isHovered || isEdgeHovered) && sidebarRef.current) {
                const rect = sidebarRef.current.getBoundingClientRect();
                const isInsideSidebar =
                    e.clientX >= 0 &&
                    e.clientX <= rect.right &&
                    e.clientY >= rect.top &&
                    e.clientY <= rect.bottom;

                const isInEdgeZone = e.clientX >= 0 && e.clientX <= HIDDEN_TRIGGER_ZONE;

                if (!isInsideSidebar && !isInEdgeZone) {
                    setIsHovered(false);
                    setIsEdgeHovered(false);
                }
            }
        };

        document.addEventListener('mouseleave', handleDocumentMouseLeave);
        window.addEventListener('blur', handleWindowBlur);
        document.addEventListener('mousemove', handleMouseMove);

        return () => {
            document.removeEventListener('mouseleave', handleDocumentMouseLeave);
            window.removeEventListener('blur', handleWindowBlur);
            document.removeEventListener('mousemove', handleMouseMove);
        };
    }, [sidebarMode, isHovered, isEdgeHovered, isResizing]);

    useEffect(() => {
        if (isAuthenticated) {
            loadFollowedStreams();
        }
        loadRecommendedStreams();
    }, [isAuthenticated, loadFollowedStreams, loadRecommendedStreams]);

    const prevSidebarVisibleRef = useRef(false);

    // Cooldown so accidental hover-in/hover-out cycles don't hammer stream refreshes.
    const lastCloseRefreshRef = useRef(0);

    // Fetching on OPEN caused a 500ms delay and then an instant layout jump as the
    // stream arrays reshuffled, so it fetches on CLOSE and on a slow background interval.
    useEffect(() => {
        const isSidebarVisible = isHovered || isEdgeHovered || isManuallyExpanded;
        const wasVisible = prevSidebarVisibleRef.current;
        prevSidebarVisibleRef.current = isSidebarVisible;

        // In expanded mode the sidebar is permanently open, so a hover-out is not
        // a "close" — refreshing here just reshuffles the list under the user's
        // cursor. The periodic background sync keeps expanded mode fresh instead.
        if (sidebarMode === 'expanded') return;

        if (!isSidebarVisible && wasVisible) {
            const now = Date.now();
            if (now - lastCloseRefreshRef.current < SIDEBAR_CLOSE_REFRESH_COOLDOWN_MS) return;
            lastCloseRefreshRef.current = now;
            Logger.debug('[Sidebar] Refreshing streams on sidebar close (Layout Shift Prevention)');
            if (isAuthenticated) {
                loadFollowedStreams();
            }
            loadRecommendedStreams();
            // The other platforms' directories too, where due. Nothing polls
            // them for the sidebar alone, so closing it is when its list
            // refreshes, and the reshuffle happens out of sight.
            refreshDiscover();
        }
    }, [isHovered, isEdgeHovered, isManuallyExpanded, isAuthenticated, loadFollowedStreams, loadRecommendedStreams, sidebarMode]);


    useEffect(() => {
        const scrollContainer = scrollContainerRef.current;
        if (!scrollContainer) return;

        const handleScroll = () => {
            const { scrollTop, scrollHeight, clientHeight } = scrollContainer;
            // Paging applies to Twitch's recommendations only. Scoped to another
            // platform this would fetch Twitch rows that the list will never
            // show — its directory arrives as one ranked page.
            const paginates = activePlatform === 'all' || activePlatform === 'twitch';
            if (paginates && showRecommended && scrollHeight - scrollTop - clientHeight < 100 && hasMoreRecommended && !isLoadingMore) {
                loadMoreRecommendedStreams();
            }
        };

        scrollContainer.addEventListener('scroll', handleScroll, { passive: true });
        return () => scrollContainer.removeEventListener('scroll', handleScroll);
    }, [showRecommended, hasMoreRecommended, isLoadingMore, loadMoreRecommendedStreams, activePlatform]);


    useEffect(() => {
        if (!isResizing) return;

        const handleMouseMove = (e: MouseEvent) => {
            const newWidth = Math.min(MAX_EXPANDED_WIDTH, Math.max(MIN_EXPANDED_WIDTH, e.clientX));
            setExpandedWidth(newWidth);
        };

        const handleMouseUp = () => {
            setIsResizing(false);
            persistWidth(expandedWidth);
        };

        document.addEventListener('mousemove', handleMouseMove);
        document.addEventListener('mouseup', handleMouseUp);

        document.body.style.userSelect = 'none';
        document.body.style.cursor = 'ew-resize';

        return () => {
            document.removeEventListener('mousemove', handleMouseMove);
            document.removeEventListener('mouseup', handleMouseUp);
            document.body.style.userSelect = '';
            document.body.style.cursor = '';
        };
    }, [isResizing, expandedWidth]);

    const calculateSidebarState = useCallback(() => {
        switch (sidebarMode) {
            case 'expanded':
                return { visible: true, width: expandedWidth, showExpanded: true, isOverlay: false };

            case 'compact': {
                const shouldExpand = isManuallyExpanded || (expandOnHover && isHovered);
                // Overlay whether hovering or not, so expand/contract never jumps the layout.
                const isCompactOverlay = expandOnHover && !isManuallyExpanded;
                return {
                    visible: true,
                    width: shouldExpand ? expandedWidth : COMPACT_WIDTH,
                    showExpanded: shouldExpand,
                    isOverlay: isCompactOverlay
                };
            }

            case 'hidden': {
                // Stays visible while resizing so the drag can finish.
                const isVisible = isEdgeHovered || isHovered || isResizing;
                return {
                    visible: isVisible,
                    width: isVisible ? expandedWidth : 0,
                    showExpanded: isVisible,
                    isOverlay: true
                };
            }

            case 'disabled':
                return { visible: false, width: 0, showExpanded: false, isOverlay: false };

            default:
                return { visible: true, width: COMPACT_WIDTH, showExpanded: false, isOverlay: false };
        }
    }, [sidebarMode, expandOnHover, isHovered, isEdgeHovered, isManuallyExpanded, expandedWidth, isResizing]);

    const handleResizeStart = useCallback((e: React.MouseEvent) => {
        e.preventDefault();
        setIsResizing(true);
    }, []);

    // Avatars for the rows being rendered, across platforms: Twitch needs a Helix
    // users lookup, and YouTube CATEGORY rows need a per-channel resolve (search
    // and the subscriptions feed already ship theirs on the row).
    // The second section, finished in Rust for the platform scope the app shows
    // (see the claim below). Declared here so the avatar hook can see it: the
    // platform directories are the rows that lack an avatar. A list built for
    // another scope is the one from before a platform switch and is not shown.
    const sidebarScope = sidebarMode !== 'disabled' && showRecommended ? activePlatform : null;
    const sidebarDiscover = useAppStore((s) => s.sidebarDiscover);
    const secondSectionStreams = useMemo(
        () => (sidebarDiscover?.scope === activePlatform ? sidebarDiscover.streams : NO_STREAMS),
        [sidebarDiscover, activePlatform],
    );
    const providerRows = useMemo(
        () => [...followedStreams, ...recommendedStreams, ...secondSectionStreams],
        [followedStreams, recommendedStreams, secondSectionStreams],
    );
    const rowAvatars = useStreamAvatars(providerRows);

    const getProfileImage = useCallback((stream: TwitchStream): string => {
        if (stream.profile_image_url) {
            return stream.profile_image_url;
        }
        const resolved = rowAvatars[streamKey(stream)];
        if (resolved) {
            return resolved;
        }
        if (stream.thumbnail_url) {
            return stream.thumbnail_url.replace('{width}', '150').replace('{height}', '150');
        }
        return `https://static-cdn.jtvnw.net/user-default-pictures-uv/75305d54-c7cc-40d1-bb9c-91c46bf27829-profile_image-70x70.png`;
    }, [rowAvatars]);

    // Stable identity so memoized StreamItem rows aren't invalidated each render;
    // reactive store values are read via getState() at call time, not in deps.
    const handleStreamClick = useCallback(async (e: React.MouseEvent, stream: TwitchStream) => {
        if (e.ctrlKey || e.metaKey) {
            e.preventDefault();
            // No refusal here: addSlot owns the grid gate and reports its own
            // reason, so a second copy of the rule would only drift from it.
            const provider = streamProvider(stream);
            usemultiNookStore.getState().triggerAddAnimation(e.clientX, e.clientY, stream.user_login, provider);
            usemultiNookStore.getState().addSlot(stream.user_login, provider);
            return;
        }
        const { isHomeActive, toggleHome, startStream } = useAppStore.getState();
        if (isHomeActive) {
            toggleHome();
        }

        // Leave MultiNook too. `App.tsx` gates the entire player on
        // `isMultiNookActive`, so the grid renders OVER the single-stream view:
        // starting a stream without leaving it ran the resolve for real, showed
        // its loading indicator for as long as that took, and then left the
        // viewer in the grid with nothing visibly changed.
        //
        // AWAITED, and the Home flag cleared afterwards, because the exit path
        // sets `isHomeActive` whenever no single stream is playing, which is
        // exactly the case here. Firing `startStream` before that resolves lands
        // the viewer on Home instead of the channel they clicked.
        const multiNook = usemultiNookStore.getState();
        if (multiNook.isMultiNookActive) {
            await multiNook.toggleMultiNook();
            useAppStore.setState({ isHomeActive: false });
        }

        startStream(stream.user_login, stream);
    }, []);

    // Pending heart-break timers, keyed by favourite id. Un-favouriting is
    // deferred so the break animation can play; without cancelling, a
    // re-favourite inside that second let the old timer toggle it back off.
    const heartBreakTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
    useEffect(() => {
        const timers = heartBreakTimers.current;
        return () => {
            for (const t of timers.values()) clearTimeout(t);
            timers.clear();
        };
    }, []);

    const handleFavoriteClick = useCallback((e: React.MouseEvent, stream: TwitchStream) => {
        e.stopPropagation();

        // Rust names the channel from the row's own fields; this key only
        // tracks the heart on this row.
        const ref = favoriteRefOf(stream);
        const id = favoriteKeyOf(ref);

        const pending = heartBreakTimers.current.get(id);
        if (pending) {
            clearTimeout(pending);
            heartBreakTimers.current.delete(id);
            setAnimatingHearts(prev => {
                const next = new Set(prev);
                next.delete(id);
                return next;
            });
        }

        if (isFavoriteNow(ref)) {
            setAnimatingHearts(prev => new Set(prev).add(id));
            const timer = setTimeout(() => {
                heartBreakTimers.current.delete(id);
                setAnimatingHearts(prev => {
                    const next = new Set(prev);
                    next.delete(id);
                    return next;
                });
                void setFavoriteChannel(ref, false);
            }, 1000);
            heartBreakTimers.current.set(id, timer);
        } else {
            void setFavoriteChannel(ref, true);
        }
    }, []);

    const { visible, width, showExpanded, isOverlay } = calculateSidebarState();
    // Linux only: hidden mode slides a full-width panel instead of growing it.
    const slidesIn = IS_WEBKITGTK && sidebarMode === 'hidden';

    // Publish how the sidebar is laid out, so the layering can be pure CSS.
    //
    // The two states want opposite things. PINNED, the drawer is furniture the
    // app sits on top of, so the content becomes a card above it. As an OVERLAY
    // it is the thing that arrived, so it floats above the content instead. The
    // main content column cannot ask the sidebar which it is (they are
    // siblings), and threading it through the store to answer a question about
    // paint order would be the wrong kind of coupling.
    useEffect(() => {
        const el = document.documentElement;
        el.dataset.snSidebar = !visible ? 'none' : isOverlay ? 'overlay' : 'pinned';
        // The panel flips to the right edge when chat is docked left, and the
        // card has to round and drop toward whichever side it actually meets.
        el.dataset.snSidebarSide = onRight ? 'right' : 'left';
        return () => {
            delete el.dataset.snSidebar;
            delete el.dataset.snSidebarSide;
        };
    }, [visible, isOverlay, onRight]);


    // Blurring while the width animates forces a per-frame backdrop re-raster
    // (a choppy expand), so the frosted glass fades in only once it has widened.
    useEffect(() => {
        if (showExpanded) {
            const t = setTimeout(() => setBlurReady(true), SIDEBAR_BLUR_SETTLE_DELAY);
            return () => clearTimeout(t);
        }
        setBlurReady(false);
    }, [showExpanded]);

    // Your live channels across every platform, merged in Rust and kept fresh by
    // the `following` snapshot section.
    const following = useAppStore((s) => s.following);
    // Composite keys the user subscribes to, imported alongside the follow list.
    const providerFollows = useFollowsStore((s) => s.follows);

    // The second section is built in Rust (services/unified_discover.rs):
    // Twitch's picks and the other platforms' directories for the scope shown,
    // minus anything the Favourites and Followed sections above already list.
    // The sidebar only says which scope that is. None while it is disabled or
    // the section is switched off, so nothing is fetched for a list nobody sees.
    useEffect(() => {
        if (!sidebarScope) return;
        announceSidebar(sidebarScope);
        return () => announceSidebar(null);
    }, [sidebarScope]);
    const subscribedKeys = useMemo(
        () =>
            new Set(
                providerFollows
                    .filter((f) => f.subscribed)
                    .map((f) => `${f.provider}:${f.channel}`),
            ),
        [providerFollows],
    );

    const onTwitch = activePlatform === 'twitch';
    const onAll = activePlatform === 'all';
    const favoriteStreams = useMemo(
        () => (onAll ? following.favorites : following.favorites.filter((s) => streamProvider(s) === activePlatform)),
        [following.favorites, onAll, activePlatform],
    );
    const followedNonFavoriteStreams = useMemo(
        () => (onAll ? following.live : following.live.filter((s) => streamProvider(s) === activePlatform)),
        [following.live, onAll, activePlatform],
    );

    if (sidebarMode === 'disabled') {
        return null;
    }

    // The sidebar answers "who can I watch" for the platform the app is scoped
    // to. On `all` it merges everything, sorted by viewers rather than grouped
    // by service; on a platform it becomes that platform's sidebar entirely.

    // Second section: Twitch has real personalized recommendations; the other
    // platforms don't, so on its own a platform shows its viewer-ranked
    // directory instead, and the label says so rather than calling a directory
    // "Recommended". The rows arrive finished from Rust: on `all` Twitch's picks
    // and every directory ranked together, and never a channel the Favourites or
    // Followed sections above already list, matched by channel so a YouTube
    // broadcast is caught against its channel's follow.
    const secondSection = {
        label: onAll || onTwitch ? t('nav-sidebar-recommended') : t('home-live-now'),
        streams: secondSectionStreams,
    };

    // Not gated on Twitch or on being signed in: a favourited Kick or YouTube
    // channel is real without a Twitch login, and a favourite you don't follow
    // is real without being in any follow list.
    const hasFavorites = favoriteStreams.length > 0;
    // Only Twitch's list needs a Twitch login; the others browse signed out.
    const hasFollowed =
        followedNonFavoriteStreams.length > 0 &&
        (isAuthenticated || followedNonFavoriteStreams.some((s) => streamProvider(s) !== 'twitch'));
    const hasRecommended = showRecommended && secondSection.streams.length > 0;

    const renderStreamItem = (stream: TwitchStream, showFavorite: boolean) => (
        <StreamItem
            // Composite provider:channel key. Bare platform ids collide across
            // platforms in the mixed list, and provider rows may carry none.
            key={streamKey(stream)}
            stream={stream}
            showFavorite={showFavorite}
            showExpanded={showExpanded}
            isCurrentStream={
                !isMultiNookActive &&
                currentStream?.user_login === stream.user_login &&
                streamProvider(currentStream) === streamProvider(stream)
            }
            isFavorite={isFavoriteNow(favoriteRefOf(stream))}
            isSubscribed={subscribedKeys.has(streamKey(stream))}
            showPlatformBadge={onAll}
            hasDrops={stream.game_name ? dropsGameNames.has(stream.game_name.toLowerCase()) : false}
            hypeTrainStatus={activeHypeTrainChannels.get(stream.user_id)}
            watchStreak={watchStreakFor(watchStreaks, stream)}
            collab={groupFor(collaborations, sharedChats, stream)}
            isHeartAnimating={animatingHearts.has(favoriteKeyOf(favoriteRefOf(stream)))}
            profileImage={getProfileImage(stream)}
            onStreamClick={handleStreamClick}
            onFavoriteClick={handleFavoriteClick}
        />
    );

    return (
        <>
            <svg width="0" height="0" className="absolute pointer-events-none">
                <defs>
                    <linearGradient id="glass-heart-fill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="rgba(255, 255, 255, 0.4)" />
                        <stop offset="30%" stopColor="rgba(236, 72, 153, 0.2)" />
                        <stop offset="100%" stopColor="rgba(236, 72, 153, 0.6)" />
                    </linearGradient>
                    <linearGradient id="glass-heart-stroke" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="rgba(255, 255, 255, 0.8)" />
                        <stop offset="100%" stopColor="rgba(255, 255, 255, 0.1)" />
                    </linearGradient>
                </defs>
            </svg>

            {/* Edge trigger zone for hidden mode. z-[50] sits above Home's
                full-screen overlay (z-40) so hover-to-reveal works in home
                view, but stays below modal dialogs (which render later in DOM). */}
            {sidebarMode === 'hidden' && !visible && (
                <div
                    ref={edgeTriggerRef}
                    className={`fixed ${onRight ? 'right-0' : 'left-0'} ${titleBarAutoHides ? 'top-10 bottom-0' : 'top-0 h-full'} z-50`}
                    style={{ width: HIDDEN_TRIGGER_ZONE }}
                    onMouseEnter={() => setIsEdgeHovered(true)}
                />
            )}

            {sidebarMode === 'compact' && expandOnHover && isOverlay && (
                <div style={{ width: COMPACT_WIDTH, minWidth: COMPACT_WIDTH, flexShrink: 0, order: onRight ? 1 : 0 }} />
            )}

            <div
                ref={sidebarRef}
                className={`
                    sn-sidebar-panel
                    ${onRight ? 'border-l' : 'border-r'} border-borderSubtle flex flex-col flex-shrink-0
                    ${slidesIn ? 'transition-[top,padding-top,width,min-width,opacity,transform,visibility]' : 'transition-[top,padding-top,width,min-width,opacity,transform]'} duration-200 ease-[cubic-bezier(0.4,0,0.2,1)]
                    ${isOverlay
                        // Overlay panels are position:fixed, so a percentage height
                        // resolves against the viewport. Anchoring top (below the
                        // 40px title bar) AND bottom makes the panel exactly as tall
                        // as the content area — a full `h-full` shoved down would
                        // resolve to 100vh and hide the bottom of the scroll list
                        // off-screen at every non-fullscreen height. The top offset
                        // MUST track the title bar height (h-[40px] in TitleBar.tsx);
                        // when it lagged at top-8 the panel rode up under the bar and
                        // its frosted backing clipped the title-bar action icons.
                        // While the bar is tucked away the panel runs full height;
                        // when the hover bar pops out, clear its 40px band so they
                        // never overlap in the top corner (SN-809).
                        ? `fixed ${onRight ? 'right-0' : 'left-0'} ${titleBarAutoHides && !titleBarAutoRevealed ? 'top-0' : 'top-10'} bottom-0 z-50`
                        // pt-10 clears the floating title bar when it is visible
                        // (including when an auto-hidden bar pops back out on hover
                        // or on Theater mode entry, GitHub #259). Padding rather than
                        // margin keeps the panel's backing flush to the top edge.
                        : `relative h-full ${titleBarAutoHides && !titleBarAutoRevealed ? '' : 'pt-10'}`
                    }
                `}
                // On Linux, hidden mode slides a full-width panel in and out
                // instead of growing it from zero: a width change re-lays out
                // every row on every frame, a translate only moves a layer.
                // Hidden (not just transparent) once the slide-out ends, so an
                // off-screen panel is neither painted nor hit.
                style={{
                    width: slidesIn ? expandedWidth : width,
                    minWidth: isOverlay ? 0 : width,
                    opacity: visible ? 1 : 0,
                    ...(slidesIn ? { visibility: visible ? 'visible' : 'hidden' } : {}),
                    pointerEvents: visible ? 'auto' : 'none',
                    transform: visible
                        ? 'translateX(0)'
                        : slidesIn
                            ? `translateX(${onRight ? '100%' : '-100%'})`
                            : `translateX(${onRight ? '10px' : '-10px'})`,
                    order: onRight ? 1 : 0,
                }}
                onMouseEnter={() => {
                    if (closeTimeoutRef.current) {
                        clearTimeout(closeTimeoutRef.current);
                        closeTimeoutRef.current = null;
                    }
                    setIsHovered(true);
                }}
                onMouseLeave={() => {
                    if (isResizing) return;

                    const shouldDelay = sidebarMode === 'hidden' || (sidebarMode === 'compact' && expandOnHover);
                    if (shouldDelay) {
                        closeTimeoutRef.current = setTimeout(() => {
                            setIsHovered(false);
                            setIsEdgeHovered(false);
                            closeTimeoutRef.current = null;
                        }, SIDEBAR_CLOSE_DELAY);
                    } else {
                        setIsHovered(false);
                        setIsEdgeHovered(false);
                    }
                }}
            >
                {/* Background layers at z-0, apart from the content (z-10) so the costly
                    blur fades in independently of the width change. The glass fades in
                    first over the still-opaque solid, then the solid fades out (200ms
                    delay), so the panel never dips more transparent than its final state. */}
                <div
                    aria-hidden
                    className="absolute inset-0 z-0 bg-tertiary pointer-events-none"
                    style={{
                        opacity: blurReady ? 0 : 1,
                        transition: `opacity 260ms ease-out ${blurReady ? '200ms' : '0ms'}`,
                    }}
                />
                <div
                    aria-hidden
                    className="sn-sidebar-glass absolute inset-0 z-0 transition-opacity duration-200 ease-out pointer-events-none"
                    style={{
                        opacity: blurReady ? 1 : 0,
                        backdropFilter: blurReady ? 'blur(calc(24px * var(--glass-strength)))' : undefined,
                        WebkitBackdropFilter: blurReady ? 'blur(calc(24px * var(--glass-strength)))' : undefined,
                    }}
                />
                {!IS_MOBILE && nookEffect && sidebarMode === 'compact' && (
                    <div
                        aria-hidden
                        className={`pointer-events-none absolute top-0 bottom-0 ${onRight ? 'right-0' : 'left-0'} z-[1] overflow-hidden transition-opacity duration-200 ease-out`}
                        style={{
                            width: COMPACT_WIDTH,
                            opacity: showExpanded ? 0 : 1,
                        }}
                    >
                        <NookCanvas mode="rail" stageShown={nookStageShown && !showExpanded} className="w-full h-full sn-nookmas-rail-canvas" />
                    </div>
                )}

                {showExpanded && (
                    <Tooltip content={t('sidebar-drag-resize')} delay={500} side="right">
                        <div
                            className={`
                                absolute ${onRight ? 'left-0' : 'right-0'} top-0 w-1 h-full cursor-ew-resize z-10
                                hover:bg-accent/50 active:bg-accent transition-colors
                                ${isResizing ? 'bg-accent' : 'bg-transparent'}
                            `}
                            onMouseDown={handleResizeStart}
                        />
                    </Tooltip>
                )}

                {/* Rendered only when it carries the "Streams" label or a toggle; empty
                    it would leave a padded, bordered bar below the title bar. */}
                {(showExpanded || (sidebarMode === 'compact' && !expandOnHover)) && (
                    <div className={`
                        relative z-10 flex items-center p-2 border-b border-borderSubtle
                        ${showExpanded ? 'justify-between' : 'justify-center'}
                    `}>
                        {showExpanded && (
                            <span className="text-sm font-semibold text-textPrimary">{t('sidebar-streams')}</span>
                        )}
                        {sidebarMode === 'compact' && !expandOnHover && (
                            <Tooltip content={isManuallyExpanded ? t('sidebar-collapse') : t('sidebar-expand')} delay={200} side={onRight ? 'left' : 'right'}>
                                <button
                                    onClick={() => setIsManuallyExpanded(!isManuallyExpanded)}
                                    className="p-1.5 rounded hover:bg-surface-hover text-textSecondary hover:text-textPrimary transition-all"
                                >
                                    {isManuallyExpanded
                                        ? (onRight ? <ChevronRight size={16} /> : <ChevronLeft size={16} />)
                                        : (onRight ? <ChevronLeft size={16} /> : <ChevronRight size={16} />)}
                                </button>
                            </Tooltip>
                        )}
                        {sidebarMode === 'expanded' && (
                            <Tooltip content={t('sidebar-hide-tip')} delay={200} side={onRight ? 'left' : 'right'}>
                                <button
                                    type="button"
                                    aria-label={t('sidebar-hide')}
                                    onClick={() => {
                                        saveSidebarSettings('hidden', expandOnHover, showRecommended);
                                        setIsHovered(false);
                                        setIsEdgeHovered(false);
                                    }}
                                    className="p-1.5 rounded hover:bg-surface-hover text-textSecondary hover:text-textPrimary transition-all"
                                >
                                    {onRight ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
                                </button>
                            </Tooltip>
                        )}
                        {sidebarMode === 'hidden' && chosenSidebarMode === 'hidden' && showExpanded && (
                            <Tooltip content={t('sidebar-pin')} delay={200} side={onRight ? 'left' : 'right'}>
                                <button
                                    type="button"
                                    aria-label={t('sidebar-pin')}
                                    onClick={() => {
                                        saveSidebarSettings('expanded', expandOnHover, showRecommended);
                                    }}
                                    className="p-1.5 rounded hover:bg-surface-hover text-textSecondary hover:text-textPrimary transition-all"
                                >
                                    {onRight ? <ChevronLeft size={16} /> : <ChevronRight size={16} />}
                                </button>
                            </Tooltip>
                        )}
                    </div>
                )}

                {/* Scrollable stream list. `sn-sidebar-list` is for the Linux
                    containment rule in globals.css; nothing styles it elsewhere. */}
                <div
                    ref={scrollContainerRef}
                    className={`sn-sidebar-list relative z-10 flex-1 min-h-0 overflow-x-hidden py-1 ${
                        sidebarMode === 'compact' && expandOnHover && !showExpanded
                            ? 'overflow-y-hidden'
                            : 'overflow-y-auto scrollbar-thin'
                        }`}
                >
                    {/* A faint wash of the heart's pink plus a hairline, so the personal
                        watchlist reads as a distinct block. Deliberately quiet. */}
                    {hasFavorites && (
                        <div
                            className="mb-2 rounded-lg pb-1"
                            style={{
                                background: 'color-mix(in srgb, var(--color-highlight-pink) 2%, transparent)',
                                border: '1px solid color-mix(in srgb, var(--color-highlight-pink) 8%, transparent)',
                            }}
                        >
                            <SectionHeader
                                icon={Heart}
                                label={t('nav-sidebar-favorites')}
                                count={favoriteStreams.length}
                                showExpanded={showExpanded}
                                iconNode={
                                    <Heart
                                        size={16}
                                        fill="url(#glass-heart-fill)"
                                        stroke="url(#glass-heart-stroke)"
                                        strokeWidth={1.5}
                                        className="flex-shrink-0 drop-shadow-[0_4px_8px_color-mix(in_srgb,var(--color-highlight-pink)_50%,transparent)]"
                                    />
                                }
                            />
                            <div className="space-y-0.5 px-1">
                                {favoriteStreams.map(stream => renderStreamItem(stream, true))}
                            </div>
                        </div>
                    )}

                    {hasFollowed && (
                        <div className="mb-2">
                            <SectionHeader icon={Users} label={t('nav-sidebar-followed')} count={followedNonFavoriteStreams.length} showExpanded={showExpanded} />
                            <div className="space-y-0.5">
                                {followedNonFavoriteStreams.map(stream => renderStreamItem(stream, true))}
                            </div>
                        </div>
                    )}

                    {hasRecommended && (hasFavorites || hasFollowed) && (
                        <div className="mx-2 my-2 border-t border-borderSubtle" />
                    )}

                    {hasRecommended && (
                        <div>
                            <SectionHeader
                                icon={Sparkles}
                                label={secondSection.label}
                                count={secondSection.streams.length}
                                showExpanded={showExpanded}
                                // On All: which platforms it suggests from, the
                                // same choice as the search bar's picker.
                                trailing={onAll ? <PlatformStackPicker size="sm" align="end" /> : undefined}
                            />
                            <div className="space-y-0.5">
                                {secondSection.streams.map(stream => renderStreamItem(stream, false))}
                            </div>

                            {/* Loading more indicator. Infinite scroll is Twitch's
                                paginated recommendations; the platform directory
                                is a single ranked page. */}
                            {isLoadingMore && (onAll || onTwitch) && (
                                <div className="flex justify-center py-2">
                                    <div className="animate-spin rounded-full h-5 w-5 border-2 border-borderSubtle border-t-accent" />
                                </div>
                            )}
                        </div>
                    )}

                    {/* Names the platform the sidebar is scoped to: a Twitch login
                        changes nothing on a Kick or YouTube view. */}
                    {!isAuthenticated && !hasRecommended && (
                        <div className={`
                            flex items-center justify-center text-center p-4
                            ${showExpanded ? '' : 'flex-col'}
                        `}>
                            {showExpanded ? (
                                <p className="text-xs text-textMuted">
                                    {activePlatform === 'all' || activePlatform === 'twitch'
                                        ? twitchSignInOwed
                                            ? t('sidebar-sign-in-again')
                                            : t('sidebar-log-in')
                                        : t('sidebar-connect-platform', { platform: providerLabel(activePlatform as ProviderId) })}
                                </p>
                            ) : (
                                <Users size={16} className="text-textMuted" />
                            )}
                        </div>
                    )}
                </div>
            </div>

            {sidebarMode === 'hidden' && (
                <div style={{ width: 0, minWidth: 0, flexShrink: 0 }} />
            )}
        </>
    );
};

export default Sidebar;
