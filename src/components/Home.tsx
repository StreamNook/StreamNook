import { useEffect, useLayoutEffect, useState, useRef, useCallback, useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore, ensureHomeSnapshotSync, announceHome, clipSourceOf, HomeTab } from '../stores/AppStore';
import { IS_LINUX, IS_MOBILE } from '../utils/platform';
import { createPortal } from 'react-dom';
import { glowThumbProps } from '../utils/mediaGlow';
import { Search, Heart, X, Pickaxe, LayoutGrid, Flame, ArrowUpRight, Undo2, Users, User, Loader2, Clock, Play, Check, Plus, Compass, List, MessageSquare, Tag as TagIcon, Snowflake } from 'lucide-react';
import { Package, ShareNetwork } from 'phosphor-react';
import { MediaCard } from './MediaCard';
import ContinueWatchingRow from './ContinueWatchingRow';
import { formatCardDate, mediaKindOfVideo, videoDurationLabel, vodThumbUrl, VOD_FALLBACK_THUMB } from '../utils/vodProgress';
import { motion, LayoutGroup, AnimatePresence } from 'framer-motion';
import { usemultiNookStore } from '../stores/multiNookStore';

import { invoke } from '@tauri-apps/api/core';
import { mergeSearchBatches, searchPlatforms, type SearchBatch } from '../services/platformSearch';
import { PlatformStackPicker } from './PlatformStackPicker';
import { currentSuggestOff, suggestOn } from '../utils/suggestPlatforms';
import type { TwitchStream, TwitchCategory, CategoryInfo, TwitchClip, TwitchVideo } from '../types';
import LoadingWidget from './LoadingWidget';
import { StreamTileTags } from './StreamTileTags';
import { useContextMenuStore } from '../stores/contextMenuStore';
import { Tooltip } from './ui/Tooltip';
import { CategoryHover, ClampedTitle, StreamerHover } from './home/CardHovers';
import { ProviderLogo } from './ProviderLogo';
import { usePlatformAccountStore } from '../stores/platformAccountStore';
import { PlatformLoginButton } from './PlatformLoginButton';
import { WATCHABLE_PROVIDERS, PROVIDER_WATCH, providerLabel, type ProviderId, type ProviderCategory } from '../types/providers';
import { useFollowsStore } from '../stores/followsStore';
import { favoriteIdOf } from '../utils/favorites';
import { favoriteKeyOf, favoriteRefOf, isFavoriteNow, setFavoriteChannel } from '../utils/favoriteDoor';
import { streamProvider, streamKey, followIdentifier, isTwitchStream } from '../utils/streamProvider';
import { watchStreakFor } from '../utils/watchStreak';
import {
    categoryFillOnly,
    categoryNeedsReload,
    categoryNote,
    categorySelectionKey,
    streamCategoryTarget,
} from '../utils/streamCategory';
import { copyCategoryShareLink } from '../utils/shareLink';
import { useT } from '../i18n';
import { resolveLinkedCategory, useLinkedCategory } from '../utils/linkedCategory';
import { lastLiveLabel } from '../utils/lastLive';
import { streamMiddleClickHandlers } from '../utils/openInMultiNook';
import { isPortraitGrid, thumbFitFor } from '../utils/thumbFit';
import { makeKey } from '../utils/providerKey';
import { toggleNookPeek, useNookPeekMode } from '../themes/nookmas/peek';
import { useNookStageShownValue } from '../themes/nookmas/stage';

import { GlassSelect } from './ui/GlassSelect';
import { CategorySearchBox } from './ui/CategorySearchBox';
import { TagSuggestionList } from './ui/TagSuggestionList';
import { TagPage, type CardTagRow } from './home/TagPage';
import { useStreamTagSearch } from '../hooks/useStreamTagSearch';
import { ENTER_HINT, enterPick, stripTagSpace, TAG_COPY, TAG_HINT_MS, tagsOnScreen } from '../utils/streamTags';
import { applyPage, beginMore, categoryKey, categoryTagsFor, failPage, newTagList, toggleTag, type TagList } from '../utils/tagFilter';
import {
    loadRecentSearches,
    addRecentSearch,
    removeRecentSearch,
    clearRecentSearches,
    type RecentSearch,
    type SearchMode,
} from '../utils/searchHistory';

import { formatViewerCount } from '../utils/streamStats';
import { useStreamAvatars } from '../hooks/useStreamAvatars';
import { SevenTvAvatar } from './SevenTvAvatar';
import { sevenTvIdForStream } from '../services/sevenTvPictures';
import { useVisibleAvatarKeys } from '../hooks/useVisibleAvatarKeys';
import { useTitleBarNavDensity } from '../hooks/useTitleBarNavDensity';
import { Logger } from '../utils/logger';
import { stopArgs, stoppedCollectingToast, stopToast } from '../utils/dropsStop';
import { useVisibleInterval } from '../utils/useVisibleInterval';
import { gameBoxArt } from '../utils/boxArt';
import { CardChip } from './ui/CardChip';
import { HypeTrainChip } from './ui/HypeTrainChip';
import { AutomationPulse } from './ui/AutomationPulse';
import { TogetherChip } from './SharedViewers';
import { groupFor } from '../utils/sharedViewers';
import { signInReasonText, useTwitchSignInReason } from '../utils/twitchSignIn';
import { ARMED_DANGER_CLASS, useConfirmPress } from '../hooks/useConfirmPress';
import RecapFollowingCard from './recap/RecapFollowingCard';
// Types for drops data
interface DropCampaign {
    id: string;
    name: string;
    game_id: string;
    game_name: string;
}

/**
 * Vertical falloff for the Favorites shelf's film grain.
 *
 * VERTICAL only, and that is the point. A pink wash used to share this shape and
 * it went through three attempts as a centred radial, all of which failed for
 * one structural reason: the shelf is a full-bleed row whose cards are
 * LEFT-ALIGNED, so a dome centred at 50% puts its peak in empty space and its
 * tail over the cards - the more screen you give it, the less it reads. Every
 * fix then oscillated between "bright enough to see in the middle" (still
 * non-zero where its box ends, so it clipped square into a hard line) and
 * "terminates inside the box" (invisible on a maximized window). Those were not
 * two bugs; they were one wrong shape. The wash was cut entirely afterwards
 * (Brandon: "not a fan of the pink wash, lets just keep the grain"), but the
 * band survives it and the reasoning is worth keeping for the next decoration.
 *
 * A band has no horizontal falloff, so nothing can clip it and it can be
 * extended sideways freely; it is uniform at any monitor width; and it is zero
 * at both ends BY CONSTRUCTION, so it cannot grow an edge from a change in the
 * section's height or from the scroll container clipping the bleed above it.
 */
const FAVORITES_GRAIN_MASK =
  'linear-gradient(to bottom, transparent 0%, white 38%, white 62%, transparent 100%)';

const QuickAddButton = ({ stream }: { stream: TwitchStream }) => {
    const rowKey = makeKey(streamProvider(stream), stream.user_login);
    // Subscribe only to whether this tile is already in MultiNook; avoids
    // re-rendering every card on unrelated MultiNook state changes.
    const alreadyInMultiNook = usemultiNookStore((s) =>
        s.slots.some((slot) => makeKey(slot.provider ?? 'twitch', slot.channelLogin) === rowKey),
    );
    const { addSlot, triggerAddAnimation } = usemultiNookStore.getState();
    const [rotation, setRotation] = useState(0);
    const [cardHovered, setCardHovered] = useState(false);
    const buttonRef = useRef<HTMLButtonElement>(null);

    // Compute the dynamic rotation ONLY when the user hovers the card, instead
    // of calling getBoundingClientRect() on mount and binding a window.resize
    // listener per stream card.
    const computeAngle = useCallback(() => {
        if (!buttonRef.current) return;
        const targetBtn = document.getElementById('multinook-return-button');
        if (!targetBtn) return;
        const targetRect = targetBtn.getBoundingClientRect();
        const sourceRect = buttonRef.current.getBoundingClientRect();
        const targetX = targetRect.left + (targetRect.width / 2);
        const targetY = targetRect.top + (targetRect.height / 2);
        const sourceX = sourceRect.left + (sourceRect.width / 2);
        const sourceY = sourceRect.top + (sourceRect.height / 2);
        const angle = Math.atan2(targetY - sourceY, targetX - sourceX) * (180 / Math.PI);
        setRotation(angle + 45);
    }, []);

    useEffect(() => {
        const groupAncestor = buttonRef.current?.closest('.group');
        if (!groupAncestor) return;
        const onEnter = () => {
            setCardHovered(true);
            computeAngle();
        };
        const onLeave = () => setCardHovered(false);
        groupAncestor.addEventListener('mouseenter', onEnter);
        groupAncestor.addEventListener('mouseleave', onLeave);
        return () => {
            groupAncestor.removeEventListener('mouseenter', onEnter);
            groupAncestor.removeEventListener('mouseleave', onLeave);
        };
    }, [computeAngle]);

    if (alreadyInMultiNook) return null;

    return (
        <div 
            className="absolute -top-2.5 -right-2.5 z-20 opacity-0 group-hover:opacity-100 transition-all duration-300 scale-90 group-hover:scale-100 group-hover:-translate-y-1 group-hover:translate-x-1"
            onMouseEnter={computeAngle}    
        >
            <Tooltip content="Add to MultiNook" side="top">
                <button
                    ref={buttonRef}
                    onClick={(e) => {
                        e.stopPropagation();
                        triggerAddAnimation(e.clientX, e.clientY, stream.user_login, streamProvider(stream));
                        addSlot(stream.user_login, streamProvider(stream));
                    }}
                    // Only apply the frosted backdrop-filter while hovered so
                    // 40-100+ idle cards don't each allocate a hidden blur layer.
                    className={`flex items-center justify-center chrome-glaze chrome-glaze--control ${cardHovered ? 'chrome-glaze--frosted' : ''} aspect-square !p-1.5 text-white shadow-[0_4px_10px_rgba(0,0,0,0.5)]`}
                >
                    <ArrowUpRight 
                        size={14} 
                        strokeWidth={2} 
                        style={{ transform: `rotate(${rotation}deg)`, transition: 'transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1)' }}
                    />
                </button>
            </Tooltip>
        </div>
    );
};



// One token counter per kind of category load, so a clips load never cancels a
// streams load and each load-more is told apart from its first page.
type CategoryLoadKind = 'streams' | 'details' | 'clips' | 'videos' | 'moreStreams' | 'moreClips' | 'moreVideos';

// The search dropdown's pill row (SN-298): what Enter searches.
const SEARCH_PILLS: ReadonlyArray<{ mode: SearchMode; label: string }> = [
    { mode: 'streamers', label: 'Channels' },
    { mode: 'categories', label: 'Categories' },
    { mode: 'tags', label: 'Tags' },
];

const Home = () => {
    const t = useT();
    // Actions without a subscription (stable for the store's lifetime); state
    // through one shallow-compared selector below, so unrelated store writes
    // (toasts, viewer-count updates, hype-train ticks on other surfaces) no
    // longer re-render all of Home.
    const {
        loadMoreRecommendedStreams,
        startStream,
        loginToTwitch,
        setHomeActiveTab,
        setHomeSelectedCategory,
        setHomeProviderCategory: setProviderCategory,
        navigateBack,
        setSearchReturnTab,
        setCachedTopGames,
        appendCachedTopGames,
        setProfileModalUser,
        openDropsWithSearch,
        playMedia,
        setHomeCategoryTab,
        setClipsPeriod,
        setVideosSort,
        setVideosPeriod,
        setMediaSearchQuery,
    } = useAppStore.getState();
    // Set when StreamNook signed you out of Twitch itself; the login wall says why.
    const twitchSignInReason = useTwitchSignInReason();
    const {
        followedStreams,
        recommendedStreams,
        hasMoreRecommended,
        isLoadingMore,
        isAuthenticated,
        isLoading,
        streamUrl,
        // Navigation state from AppStore
        homeActiveTab,
        homeSelectedCategory,
        searchReturnTab,
        // Category cache
        cachedTopGames,
        cachedGamesCursor,
        cachedHasMoreGames,
        cachedTopGamesTimestamp,
        // Hype Train status for stream badges
        activeHypeTrainChannels,
        watchStreaks,
        collaborations,
        sharedChats,
        homeCategoryTab,
        clipsPeriod,
        videosSort,
        videosPeriod,
        mediaSearchQuery,
        favoriteVersion,
    } = useAppStore(
        useShallow((s) => ({
            followedStreams: s.followedStreams,
            recommendedStreams: s.recommendedStreams,
            hasMoreRecommended: s.hasMoreRecommended,
            isLoadingMore: s.isLoadingMore,
            isAuthenticated: s.isAuthenticated,
            isLoading: s.isLoading,
            streamUrl: s.streamUrl,
            homeActiveTab: s.homeActiveTab,
            homeSelectedCategory: s.homeSelectedCategory,
            searchReturnTab: s.searchReturnTab,
            cachedTopGames: s.cachedTopGames,
            cachedGamesCursor: s.cachedGamesCursor,
            cachedHasMoreGames: s.cachedHasMoreGames,
            cachedTopGamesTimestamp: s.cachedTopGamesTimestamp,
            activeHypeTrainChannels: s.activeHypeTrainChannels,
            watchStreaks: s.watchStreaks,
            collaborations: s.collaborations,
            sharedChats: s.sharedChats,
            homeCategoryTab: s.homeCategoryTab,
            clipsPeriod: s.clipsPeriod,
            videosSort: s.videosSort,
            videosPeriod: s.videosPeriod,
            mediaSearchQuery: s.mediaSearchQuery,
            // Selected, never read: the hearts read their label during render
            // (utils/favoriteDoor), and this counter is what moves with it.
            favoriteVersion: s.favoriteVersion,
        })),
    );
    const externalDropsProvider = useAppStore((s) => s.externalDropsProvider);

    // The offline roster and its last-broadcast times come from the Rust Home
    // snapshot (store fields, refreshed by Rust every 10 min and on mount when
    // stale), so they survive Home being unmounted and cost nothing to reopen.
    const offlineLastBroadcasts = useAppStore((s) => s.offlineLastBroadcasts);
    const offlineFollowsAt = useAppStore((s) => s.offlineFollowsAt);
    const isLoadingOfflineChannels = isAuthenticated && offlineFollowsAt === null;


    // MultiNook ghost card state
    const multiNookSlots = usemultiNookStore(s => s.slots);
    const isMultiNookActive = usemultiNookStore(s => s.isMultiNookActive);
    const suckUpKey = usemultiNookStore(s => s.suckUpKey);
    const materializingKey = usemultiNookStore(s => s.materializingKey);
    const triggerRecallAnimation = usemultiNookStore(s => s.triggerRecallAnimation);
    
    // Determine if Home is acting as an overlay over a playing stream/multinook
    const isOverlayMode = !!streamUrl || isMultiNookActive;
    // Compared on the composite key, so a Kick channel and a Twitch channel of
    // the same name are never mistaken for each other. Callers pass the row's
    // provider; absent means Twitch, as everywhere else.
    const isInMultiNook = useCallback((login: string, provider: ProviderId = 'twitch') => {
        const key = makeKey(provider, login);
        return multiNookSlots.some((s) => makeKey(s.provider ?? 'twitch', s.channelLogin) === key);
    }, [multiNookSlots]);

    // Use store state directly
    const activeTab = homeActiveTab;
    const selectedCategory = homeSelectedCategory;
    // A category opened from a link has its id but no name until Rust answers.
    // The page treats the empty name as "not loaded yet", never as a name.
    const categoryNameless = !!selectedCategory && selectedCategory.name === '';
    // The category page's picked tags live in the store, so they survive Home
    // unmounting under the player. They belong to one category and go when you
    // leave it; a search started from the category still counts as inside it.
    const storedCategoryTags = useAppStore((s) => s.homeCategoryTags);
    const setHomeCategoryTags = useAppStore((s) => s.setHomeCategoryTags);
    // The Tag page (SN-298): its picks, and where Back leaves it for.
    const homeTagPage = useAppStore((s) => s.homeTagPage);
    const homeTagReturn = useAppStore((s) => s.homeTagReturn);
    const selectedCategoryKey = categoryKey(selectedCategory?.name);
    const categoryTagState = categoryTagsFor({
        activeTab,
        searchReturnTab,
        categoryKey: selectedCategoryKey,
        stored: storedCategoryTags,
        tagReturnTab: homeTagReturn?.tab ?? null,
    });
    const selectedCategoryTags = categoryTagState.tags;
    useEffect(() => {
        if (categoryTagState.clear) setHomeCategoryTags('', []);
    }, [categoryTagState.clear, setHomeCategoryTags]);

    // Wrapper functions to update store state
    const setActiveTab = (tab: HomeTab) => setHomeActiveTab(tab);
    const setSelectedCategory = (category: TwitchCategory | null) => setHomeSelectedCategory(category);

    const [searchQuery, setSearchQuery] = useState('');
    const [searchResults, setSearchResults] = useState<TwitchStream[]>([]);
    const [categorySearchResults, setCategorySearchResults] = useState<TwitchCategory[]>([]);
    const [searchMode, setSearchMode] = useState<'streamers' | 'categories'>('streamers');
    const [isSearching, setIsSearching] = useState(false);
    // Recent searches shown under the search bar when it's focused and empty.
    const [recentSearches, setRecentSearches] = useState<RecentSearch[]>([]);
    const [historyOpen, setHistoryOpen] = useState(false);
    // Search history is scoped to the view a search launches from, so Following,
    // Discover, and Categories each keep their own separate list.
    const searchScope = useMemo(() => {
        const origin = activeTab === 'search' ? searchReturnTab : activeTab;
        switch (origin) {
            case 'following':
                return 'following';
            case 'browse':
            case 'category':
                return 'categories';
            default:
                return 'discover';
        }
    }, [activeTab, searchReturnTab]);
    const scopeLabel =
        searchScope === 'following' ? 'Following' : searchScope === 'categories' ? 'Categories' : 'Discover';
    // Reload the visible list when the scope changes (switching tabs) and each
    // time the dropdown opens, so an external clear (e.g. the command palette's
    // "Clear search history") is reflected without needing a tab switch.
    useEffect(() => {
        setRecentSearches(loadRecentSearches(searchScope));
    }, [searchScope, historyOpen]);

    // Guard against landing on an orphaned "search" tab. Search query/results are
    // local state, so they reset whenever Home remounts (e.g. after exiting a
    // stream that was opened from a search result) while the store keeps the tab
    // pinned to 'search'. That combination renders the empty "No channels found
    // for ''" page, which should never be reachable. Detect it and bounce back to
    // wherever the search was launched from. Runs before paint so there's no flash.
    // It can only fire in this orphaned case: clearing the search box (X/Escape)
    // already resets the tab, and a real zero-result search leaves searchQuery set.
    useLayoutEffect(() => {
        if (
            activeTab === 'search' &&
            !isSearching &&
            !searchQuery.trim() &&
            searchResults.length === 0 &&
            categorySearchResults.length === 0
        ) {
            const fallbackTab: HomeTab = isAuthenticated ? 'following' : 'recommended';
            const target =
                searchReturnTab === 'search' ||
                (searchReturnTab === 'category' && !selectedCategory) ||
                (searchReturnTab === 'tag' && homeTagPage.length === 0)
                    ? fallbackTab
                    : searchReturnTab;
            setActiveTab(target);
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [activeTab, isSearching, searchQuery, searchResults.length, categorySearchResults.length]);
    const topGames = cachedTopGames;
    const [isLoadingGames, setIsLoadingGames] = useState(false);
    const gamesCursor = cachedGamesCursor;
    const hasMoreGames = cachedHasMoreGames;
    const [isLoadingMoreGames, setIsLoadingMoreGames] = useState(false);
    // --- Platform filter ----------------------------------------------------
    // Which platform the grid is showing. 'all' is Twitch's own tabs exactly as
    // before; picking a platform swaps the grid to that platform's directory (or
    // its followed channels on the Following tab). Only platforms whose watch
    // adapter has shipped appear, so this row is invisible until one has.
    // Follows the app-wide platform context set by the sidebar's switcher, so
    // Home and the sidebar can never disagree about which platform you're on.
    const providerFilter = useAppStore((s) => s.activePlatform);
    const [providerStreams, setProviderStreams] = useState<TwitchStream[]>([]);
    const [isLoadingProvider, setIsLoadingProvider] = useState(false);
    const [providerError, setProviderError] = useState<string | null>(null);
    const providerFollowsLive = useFollowsStore((s) => s.liveByKey);
    // The unified Discover list, built in Rust from Twitch's picks and every
    // other platform's directory. Rendered as-is.
    const unifiedDiscover = useAppStore((s) => s.unifiedDiscover);
    const providerFollows = useFollowsStore((s) => s.follows);
    // Scoped to one non-Twitch platform: the grid is entirely that platform's.
    const isProviderView = providerFilter !== 'all' && providerFilter !== 'twitch';
    // The scoped platform's directory shape. A platform with no category
    // taxonomy has nothing to show on a Categories tab, so it does not get one.
    const providerBrowse = isProviderView
        ? PROVIDER_WATCH[providerFilter as ProviderId]?.browse ?? null
        : null;
    // Portrait wells when the grid shows only a portrait-first platform. The
    // mixed view keeps landscape wells so every row stays one height.
    const portraitGrid = isPortraitGrid(isProviderView ? (providerFilter as ProviderId) : null);
    // Portrait cards size from a minimum card width rather than the fixed
    // breakpoints. 220px puts them at about a landscape card's width on the same
    // screen (five across on a wide window); at 150px they read as thumbnails.
    // Twitch, the unified view, and platforms with a real taxonomy keep the tab.
    const showsCategoriesTab = !isProviderView || providerBrowse === 'categories';
    const streamGridClass = portraitGrid
        ? 'grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-3'
        : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-3';
    // Connection state, read from the account store rather than inferred from
    // "has this platform any follows". Those are different questions, and
    // answering the first with the second told a connected user with an empty
    // list to go and connect.
    // Field selectors, not a whole-store subscription: Home is expensive to
    // re-render and must not do it whenever an unrelated account field changes.
    // Twitch and the unified view answer `true` — they have their own gate.
    const providerConnected = usePlatformAccountStore((s) =>
        providerFilter === 'kick'
            ? s.kick.connected
            : providerFilter === 'youtube'
              ? s.youtube.connected
              : true,
    );
    const providerConnecting = usePlatformAccountStore((s) =>
        providerFilter === 'kick'
            ? s.kick.busy
            : providerFilter === 'youtube'
              ? s.youtube.busy
              : false,
    );
    const connectPlatformAccount = usePlatformAccountStore((s) => s.connect);
    // Whether connecting this platform brings its follow list in. TikTok has an
    // account to connect too, but it only unlocks age-restricted LIVEs; its
    // follows are the ones made here, so an empty list is not a sign-in problem.
    const connectImportsFollows = providerFilter === 'kick' || providerFilter === 'youtube';
    // TikTok's own account state. It never gates anything above (TikTok browses
    // and plays signed out), so it is read separately, only to offer the sign-in.
    const tiktokSignedIn = usePlatformAccountStore((s) => s.tiktok.connected);
    const tiktokConnecting = usePlatformAccountStore((s) => s.tiktok.busy);
    // The unified view. Twitch's own surfaces still render (they're the richest),
    // and every other platform's live rows are folded in alongside them, ranked
    // together by viewers. Anything with no cross-platform equivalent — drops,
    // hype trains, watch streaks — simply stays absent from the provider rows.
    const isUnifiedView = providerFilter === 'all' && WATCHABLE_PROVIDERS.length > 1;
    // Categories for the selected platform, and which one is drilled into. The
    // Categories tab shows tiles like Twitch's; picking one lists its streams.
    const [providerCategories, setProviderCategories] = useState<ProviderCategory[]>([]);
    // In the store, so the player's category link can open one too.
    const providerCategory = useAppStore((s) => s.homeProviderCategory);

    const [categoryStreams, setCategoryStreams] = useState<TwitchStream[]>([]);
    const [categoryStreamsCursor, setCategoryStreamsCursor] = useState<string | null>(null);
    // A channel hidden from a card's menu leaves the grids on screen at once.
    // Rust leaves it out of every list it answers from then on; these two
    // came from answers given before the hide.
    useEffect(() => {
        const onHidden = (e: Event) => {
            const id = (e as CustomEvent<string>).detail;
            const keep = (s: TwitchStream) => favoriteIdOf(s) !== id;
            setCategoryStreams((prev) => prev.filter(keep));
            setTagList((list) => ({ ...list, streams: list.streams.filter(keep) }));
            setProviderStreams((prev) => prev.filter(keep));
        };
        window.addEventListener('sn:channel-hidden', onHidden);
        return () => window.removeEventListener('sn:channel-hidden', onHidden);
    }, []);
    const [hasMoreCategoryStreams, setHasMoreCategoryStreams] = useState(true);
    const [isLoadingMoreCategoryStreams, setIsLoadingMoreCategoryStreams] = useState(false);
    const [isLoadingCategoryStreams, setIsLoadingCategoryStreams] = useState(false);

    // Tag-filtered live streams: fetched server-side (GQL) so a tag filter
    // returns every matching stream by viewer count, like Twitch's directory,
    // not just whatever is on the loaded Helix pages. Active only while one or
    // more tags are picked; otherwise the Helix `categoryStreams` above shows.
    // One list per set of picks: its `gen` keeps a page asked for older picks
    // off it.
    // Starts loading when Home comes back with stored picks, so the first paint
    // is the skeleton rather than "no streams match".
    const [tagList, setTagList] = useState<TagList>(() => newTagList(0, selectedCategoryTags.length > 0));
    const tagGenRef = useRef(0);

    // The text in the live tab's search box; Rust suggests tags for it.
    const [categoryLiveDraft, setCategoryLiveDraft] = useState('');

    // Category Tabs State
    const [categoryActiveTab, setCategoryActiveTabLocal] = useState<'live' | 'clips' | 'videos'>(homeCategoryTab);
    // Wrapper that syncs local and store state
    const setCategoryActiveTab = useCallback((tab: 'live' | 'clips' | 'videos') => {
        setCategoryActiveTabLocal(tab);
        setHomeCategoryTab(tab);
    }, [setHomeCategoryTab]);
    // Sync from store → local when navigating back from a clip/VOD
    useEffect(() => {
        setCategoryActiveTabLocal(homeCategoryTab);
    }, [homeCategoryTab]);
    const [categoryClips, setCategoryClips] = useState<TwitchClip[]>([]);
    const [categoryClipsCursor, setCategoryClipsCursor] = useState<string | null>(null);
    const [hasMoreCategoryClips, setHasMoreCategoryClips] = useState(true);
    const [isLoadingClips, setIsLoadingClips] = useState(false);
    const [isLoadingMoreClips, setIsLoadingMoreClips] = useState(false);
    
    const [categoryVideos, setCategoryVideos] = useState<TwitchVideo[]>([]);
    const [categoryVideosCursor, setCategoryVideosCursor] = useState<string | null>(null);
    const [hasMoreCategoryVideos, setHasMoreCategoryVideos] = useState(true);
    const [isLoadingVideos, setIsLoadingVideos] = useState(false);
    const [isLoadingMoreVideos, setIsLoadingMoreVideos] = useState(false);

    const [categoryDetails, setCategoryDetails] = useState<CategoryInfo | null>(null);
    const [isLoadingCategoryDetails, setIsLoadingCategoryDetails] = useState(false);
    const [isDescriptionExpanded, setIsDescriptionExpanded] = useState(false);
    const [isDescriptionClamped, setIsDescriptionClamped] = useState(true);
    // The Share button's brief "Link copied!", and the timer that ends it.
    const [categoryShareCopied, setCategoryShareCopied] = useState(false);
    const categoryShareTimerRef = useRef<number | null>(null);
    // The id whose Try again is in flight, so the failed line keeps its button
    // (pressed, not swapped for the skeleton) until the new try settles.
    const [retryingCategoryId, setRetryingCategoryId] = useState<string | null>(null);
    const [animatingHearts, setAnimatingHearts] = useState<Set<string>>(new Set());
    const [isSearchExpanded, setIsSearchExpanded] = useState(false);
    const searchInputRef = useRef<HTMLInputElement>(null);
    // What Enter searches, as picked in the dropdown's pill row (SN-298); null
    // follows the tab. Forgotten whenever the bar closes (adjusted during
    // render, React's on-change pattern, so the next open starts fresh).
    const [searchPick, setSearchPick] = useState<SearchMode | null>(null);
    const [pickBarOpen, setPickBarOpen] = useState(isSearchExpanded);
    if (pickBarOpen !== isSearchExpanded) {
        setPickBarOpen(isSearchExpanded);
        if (!isSearchExpanded) setSearchPick(null);
    }
    // The mode a plain Enter runs: what the tab implies (the derivation
    // handleSearch always made) unless a pill was picked. Tags is not offered
    // on another platform's filter, so a Tags pick falls back there.
    const derivedSearchMode: SearchMode =
        activeTab === 'browse' || (activeTab === 'search' && searchMode === 'categories') ? 'categories' : 'streamers';
    const shownSearchMode: SearchMode =
        searchPick === 'tags' && isProviderView ? derivedSearchMode : (searchPick ?? derivedSearchMode);
    // Rust's tag names for the typed text, asked only while Tags mode shows them.
    const tagSearchView = useStreamTagSearch({
        query: searchQuery,
        limit: 8,
        enabled: isSearchExpanded && historyOpen && shownSearchMode === 'tags',
        debounceMs: 250,
    });
    // A tag Enter that found nothing: its words in the pill row's hint slot.
    const [searchHint, setSearchHint] = useState<{ text: string; shown: boolean }>({ text: '', shown: false });
    const searchHintTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    useEffect(() => () => {
        if (searchHintTimerRef.current) clearTimeout(searchHintTimerRef.current);
    }, []);
    // The text a tag Enter is waiting on Rust's answer for.
    const pendingTagEnterRef = useRef<string | null>(null);
    // Bumped per search, so a platform answering an earlier search late never
    // lands on a newer one's results.
    const searchSeqRef = useRef(0);
    // The recent-searches dropdown is portaled to <body> because the top nav frame
    // clips overflow — an in-flow absolute dropdown gets cut off and reads as
    // invisible. We anchor it to the search bar's rect instead.
    const searchBarRef = useRef<HTMLDivElement>(null);
    const [historyRect, setHistoryRect] = useState<{ top: number; left: number; width: number } | null>(null);

    const isMountedRef = useRef(true);
    useEffect(() => {
        // Re-arm on (re)setup, not only clear on cleanup. React StrictMode runs
        // setup -> cleanup -> setup on mount in dev; without setting true here the
        // cleanup's `false` sticks for the component's whole life, silently
        // dropping every async .then/.finally below (category stream + detail
        // loads then spin forever because their loading flag is never cleared).
        isMountedRef.current = true;
        return () => { isMountedRef.current = false; };
    }, []);

    // Category loads. A selection can change with no click on this page (a
    // link, the command palette and the player's category button all write the
    // store), so the reload effect further down owns this ref: the key and the
    // name of the category the page last showed. Every loader captures the key
    // of the category IT fetches for, plus a token from its own kind's counter,
    // and writes data or flags only while both still match. A slow answer for A
    // never lands over B, and the first of two loads for A never clears the
    // second one's spinner.
    const loadedCategoryKeyRef = useRef<{ key: string; name: string } | null>(null);
    const loadTokensRef = useRef<Record<CategoryLoadKind, number>>({
        streams: 0,
        details: 0,
        clips: 0,
        videos: 0,
        moreStreams: 0,
        moreClips: 0,
        moreVideos: 0,
    });
    // Whether the previous pass of the reload effect had the category page up:
    // a name that arrives while the page was away is a return, not a fill.
    const categoryShownRef = useRef(false);
    const startCategoryLoad = useCallback((kind: CategoryLoadKind) => {
        loadTokensRef.current[kind] += 1;
        return loadTokensRef.current[kind];
    }, []);
    const isCurrentLoad = useCallback(
        (kind: CategoryLoadKind, key: string, token: number) =>
            isMountedRef.current && loadedCategoryKeyRef.current?.key === key && loadTokensRef.current[kind] === token,
        [],
    );
    // What a fresh category starts from: nothing loaded, nothing loading, and
    // every load still on its way told it is out of date.
    const resetCategoryLoads = useCallback(() => {
        for (const kind of Object.keys(loadTokensRef.current) as CategoryLoadKind[]) {
            loadTokensRef.current[kind] += 1;
        }
        setCategoryStreams([]);
        setCategoryStreamsCursor(null);
        setHasMoreCategoryStreams(true);
        setCategoryClips([]);
        setCategoryClipsCursor(null);
        setHasMoreCategoryClips(true);
        setCategoryVideos([]);
        setCategoryVideosCursor(null);
        setHasMoreCategoryVideos(true);
        setCategoryDetails(null);
        setIsDescriptionExpanded(false);
        setCategoryActiveTab('live');
        setIsLoadingCategoryStreams(false);
        setIsLoadingCategoryDetails(false);
        setIsLoadingClips(false);
        setIsLoadingVideos(false);
        setIsLoadingMoreCategoryStreams(false);
        setIsLoadingMoreClips(false);
        setIsLoadingMoreVideos(false);
    }, [setCategoryActiveTab]);

    // The Share button's "Link copied!" timer ends with the page.
    useEffect(() => {
        return () => {
            if (categoryShareTimerRef.current !== null) window.clearTimeout(categoryShareTimerRef.current);
        };
    }, []);

    // A nameless id asks Rust for its name, and fills the store's copy when it
    // is answered. The record's state is part of the key: a dropped failed
    // record, a retry and a settled answer each run this again, and a found
    // record fills in the same tick with no network call.
    const linkedCategory = useLinkedCategory(selectedCategory?.id || null);
    const linkedCategoryState = linkedCategory?.state ?? 'none';
    useEffect(() => {
        if (activeTab !== 'category' || !selectedCategory?.id || selectedCategory.name !== '') return;
        const id = selectedCategory.id;
        void resolveLinkedCategory(id).then((record) => {
            if (record.state === 'found' && record.category) {
                useAppStore.getState().fillLinkedCategory(id, record.category);
            }
        });
    }, [activeTab, selectedCategory?.id, selectedCategory?.name, linkedCategoryState]);

    // A view that needs drop indicators before Rust has filled them asks for
    // a refresh (15 s floor over there); the result lands through the snapshot.
    const refreshDrops = useCallback(() => {
        void invoke('refresh_home_section', { section: 'drops' }).catch(() => {});
    }, []);
    // Drops-enabled categories (by game_id) and by lower-cased game name, both
    // derived from the campaign list Rust keeps in the Home snapshot.
    const dropsCampaigns = useAppStore((s) => s.dropsCampaigns);
    const dropsGameIds = useMemo(() => {
        const map = new Map<string, DropCampaign>();
        for (const campaign of dropsCampaigns) {
            if (campaign.game_id) map.set(campaign.game_id, campaign);
        }
        return map;
    }, [dropsCampaigns]);
    const dropsGameNames = useMemo(() => {
        const map = new Map<string, DropCampaign>();
        for (const campaign of dropsCampaigns) {
            if (campaign.game_name) map.set(campaign.game_name.toLowerCase(), campaign);
        }
        return map;
    }, [dropsCampaigns]);

    const scrollContainerRef = useRef<HTMLDivElement>(null);
    const heroSentinelRef = useRef<HTMLDivElement>(null);
    const [isScrolledPastHero, setIsScrolledPastHero] = useState(false);

    useEffect(() => {
        const container = scrollContainerRef.current;
        const sentinel = heroSentinelRef.current;
        if (!container || !sentinel) return;

        const observer = new IntersectionObserver(
            ([entry]) => setIsScrolledPastHero(!entry.isIntersecting),
            { root: container, rootMargin: '0px', threshold: 0 }
        );
        observer.observe(sentinel);
        return () => observer.disconnect();
    }, []);

    const loadingRef = useRef(false);
    
    // Debounce ref for Hype Train status refresh
    const hypeTrainRefreshTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    // Track if the Home component has initialized (to avoid showing LoadingWidget on user-initiated login)
    const [hasInitialized, setHasInitialized] = useState(false);

    useEffect(() => {
        // Mark as initialized immediately so we render cached store data if available
        setHasInitialized(true);

        // Rust owns the Home data (src-tauri/src/services/home_snapshot.rs).
        // Mounting hydrates the store from the current snapshot (no network on
        // the critical path); the effect below tells Rust a Home is on screen.
        // The old 300 ms deferred refetch is gone: nothing here fetches.
        useAppStore.setState((state) => ({ homeOpenCount: state.homeOpenCount + 1 }));
        void ensureHomeSnapshotSync();
    }, []);

    // Tell Rust a Home is on screen, and whether it shows every platform. That
    // refreshes any stale section right away and runs the recommended poll while
    // we are up, and on the unified view it is what has Rust fetch the other
    // platforms' directories and build the Discover list. Switching view
    // announces this Home again as the new one, which is cheap: every mount
    // refresh over there only runs for a section that is stale.
    useEffect(() => {
        announceHome(true, isUnifiedView);
        return () => announceHome(false, isUnifiedView);
    }, [isUnifiedView]);

    // Save the grid's scroll offset for the next mount. A layout-effect cleanup
    // runs before the node leaves the DOM (a passive cleanup would read 0).
    useLayoutEffect(() => {
        const container = scrollContainerRef.current;
        return () => {
            if (container) useAppStore.setState({ homeScrollTop: container.scrollTop });
        };
    }, []);

    // Reopen where the user left off: the grid restores its scroll offset once
    // its data is on screen. The stagger below runs on the first mount only.
    const homeOpenCount = useAppStore((s) => s.homeOpenCount);
    const isReopen = homeOpenCount > 1;
    const isBooting = useAppStore((s) => s.isBooting);
    // Linux only: cards mounted under the boot veil carry no framer-motion
    // layout projection. With it, every commit while booting measured the
    // whole grid (52-73 ms of layout per commit, 115 ms of scroll measurement
    // in one boot trace) for a glide nobody can see through the veil. A
    // projection's options are fixed when its node mounts, so the cards cannot
    // simply be handed `layout` later: the epoch key below remounts the card
    // group once the veil lifts, and the group's `AnimatePresence initial=
    // {false}` keeps that remount from playing entrances. Windows and macOS:
    // the epoch is constant, so nothing there ever remounts or loses `layout`.
    const bootCards = IS_LINUX && isBooting;
    const cardEpoch = bootCards ? 'boot' : 'live';
    useLayoutEffect(() => {
        if (!isReopen) return;
        const container = scrollContainerRef.current;
        const top = useAppStore.getState().homeScrollTop;
        if (container && top > 0) container.scrollTop = top;
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [followedStreams.length, recommendedStreams.length]);

    // Scroll-Collapse Header Observer has been completely replaced by native framer-motion useScroll progressive tracking!    // Auto-select the appropriate tab based on auth status on initial mount only
    // This effect should NOT run when user clicks tabs - remove homeActiveTab from deps
    useEffect(() => {
        // Don't override if user has navigated to a specific tab
        // Only auto-select on initial mount or when auth status truly changes
        if (homeActiveTab === 'category' || homeActiveTab === 'search' || homeActiveTab === 'browse' || homeActiveTab === 'tag') {
            return;
        }
        if (isAuthenticated && followedStreams.length > 0) {
            useAppStore.getState().autoSelectHomeTab('following');
        } else if (!isAuthenticated || followedStreams.length === 0) {
            useAppStore.getState().autoSelectHomeTab('recommended');
        }
        // Note: homeActiveTab intentionally not in deps to prevent feedback loop
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isAuthenticated, followedStreams.length]);

    // Focus search input when expanded
    useEffect(() => {
        if (isSearchExpanded && searchInputRef.current) {
            searchInputRef.current.focus();
        }
    }, [isSearchExpanded]);

    // Keep the portaled recent-searches dropdown anchored under the search bar.
    // The top nav doesn't scroll, so the rect only shifts on window resize.
    useEffect(() => {
        if (!(isSearchExpanded && historyOpen)) {
            setHistoryRect(null);
            return;
        }
        const update = () => {
            const el = searchBarRef.current;
            if (!el) return;
            const r = el.getBoundingClientRect();
            setHistoryRect({ top: r.bottom + 8, left: r.left, width: r.width });
        };
        update();
        window.addEventListener('resize', update);
        return () => window.removeEventListener('resize', update);
    }, [isSearchExpanded, historyOpen]);

    const topGamesFetchingRef = useRef(false);

    const loadTopGames = async (background = false) => {
        if (topGamesFetchingRef.current) return;
        topGamesFetchingRef.current = true;
        if (!background) {
            setIsLoadingGames(true);
        }
        try {
            const [games, cursor] = await invoke('get_top_games_paginated', {
                cursor: null,
                limit: 40
            }) as [TwitchCategory[], string | null];
            
            if (background && cachedTopGames.length > 40) {
                // Preserve scroll-loaded pages: replace only page 1, keep pages 2+
                const preservedPages = cachedTopGames.slice(40);
                setCachedTopGames([...games, ...preservedPages], cachedGamesCursor, cachedHasMoreGames);
            } else {
                setCachedTopGames(games, cursor, !!cursor);
            }
        } catch (e) {
            Logger.error('Failed to load top games:', e);
            if (!background) {
                setCachedTopGames([], null, false);
            }
        } finally {
            topGamesFetchingRef.current = false;
            if (!background) {
                setIsLoadingGames(false);
            }
        }
    };

    const loadMoreTopGames = useCallback(async () => {
        if (!hasMoreGames || isLoadingMoreGames || !gamesCursor) return;

        setIsLoadingMoreGames(true);
        try {
            const [games, cursor] = await invoke('get_top_games_paginated', {
                cursor: gamesCursor,
                limit: 40
            }) as [TwitchCategory[], string | null];
            appendCachedTopGames(games, cursor, !!cursor);
        } catch (e) {
            Logger.error('Failed to load more top games:', e);
        } finally {
            setIsLoadingMoreGames(false);
        }
    }, [hasMoreGames, isLoadingMoreGames, gamesCursor, appendCachedTopGames]);

    // Load active drops campaigns and build maps for both game_id and game_name lookup
    // State for automation animation and tracking actively automation campaigns
    const [activeAutomationIds, setActiveAutomationIds] = useState<Set<string>>(new Set());
    const [flyingDroplet, setFlyingDroplet] = useState<{ visible: boolean; x: number; y: number } | null>(null);

    // Create a map from campaign name to campaign ID for reverse lookup
    const campaignNameToIdRef = useRef<Map<string, string>>(new Map());

    // Highlight the campaign a running automation is farming, from the
    // bridge-cached progress and the Rust-kept campaign list.
    const liveDropProgressForHome = useAppStore((s) => s.liveDropProgress);
    useEffect(() => {
        if (!liveDropProgressForHome?.active || dropsCampaigns.length === 0) return;
        const progressGameName = liveDropProgressForHome.current_drop?.game_name?.toLowerCase() ||
            liveDropProgressForHome.current_channel?.game_name?.toLowerCase();
        if (!progressGameName) return;
        const match = dropsCampaigns.find((c) => c.game_name?.toLowerCase() === progressGameName);
        if (match) setActiveAutomationIds(prev => (prev.has(match.id) ? prev : new Set(prev).add(match.id)));
    }, [liveDropProgressForHome, dropsCampaigns]);

    // Hype trains and collaborations are polled in Rust for followed +
    // recommended; the category grid and search results are only known here,
    // so hand their ids over (debounced) and Rust folds them into the same
    // polls. Twitch ids only: another platform's id would name a stranger.
    useEffect(() => {
        const ids = new Set<string>();
        categoryStreams.forEach(s => { if (isTwitchStream(s)) ids.add(s.user_id); });
        searchResults.forEach(s => { if (isTwitchStream(s)) ids.add(s.user_id); });
        if (hypeTrainRefreshTimeoutRef.current) {
            clearTimeout(hypeTrainRefreshTimeoutRef.current);
        }
        hypeTrainRefreshTimeoutRef.current = setTimeout(() => {
            void invoke('set_home_extra_channels', { channelIds: Array.from(ids) }).catch(() => {});
        }, 2000);
        return () => {
            if (hypeTrainRefreshTimeoutRef.current) {
                clearTimeout(hypeTrainRefreshTimeoutRef.current);
            }
        };
    }, [categoryStreams, searchResults]);

    // Sync automation status with backend. Real-time updates arrive via the
    // 'automation-status-changed' event listener below; the periodic call is a
    // stale-protection net that runs at 60-min cadence (aligned with the
    // TitleBar + ChatWidget backup polls) and only fires when the window is
    // visible.
    const syncAutomationStatus = useCallback(async () => {
        try {
            const dropProgress = useAppStore.getState().liveDropProgress;

            if (dropProgress?.active) {
                // Find campaign ID by matching game_name from current_drop or current_channel
                const progressGameName = dropProgress.current_drop?.game_name?.toLowerCase() ||
                    dropProgress.current_channel?.game_name?.toLowerCase();

                if (progressGameName) {
                    let foundCampaignId: string | null = null;
                    dropsGameNames.forEach((campaign, gameName) => {
                        if (gameName === progressGameName) {
                            foundCampaignId = campaign.id;
                        }
                    });

                    if (foundCampaignId) {
                        setActiveAutomationIds(prev => {
                            if (prev.size === 1 && prev.has(foundCampaignId!)) {
                                return prev;
                            }
                            return new Set([foundCampaignId!]);
                        });
                    }
                }
            } else {
                setActiveAutomationIds(prev => {
                    if (prev.size > 0) {
                        return new Set<string>();
                    }
                    return prev;
                });
            }
        } catch {
            // Silently fail - might not be authenticated or backend not ready
        }
    }, [dropsGameNames]);

    useEffect(() => {
        syncAutomationStatus();

        let unlisten: (() => void) | null = null;
        let isMounted = true;
        const setupListener = async () => {
            try {
                const { listen } = await import('@tauri-apps/api/event');
                const unlistenFn = await listen('drop-progress', syncAutomationStatus);
                if (isMounted) {
                    unlisten = unlistenFn;
                } else {
                    unlistenFn();
                }
            } catch {
                // Event listener not available
            }
        };
        setupListener();

        return () => {
            isMounted = false;
            if (unlisten) unlisten();
        };
    }, [syncAutomationStatus]);

    useVisibleInterval(syncAutomationStatus, 60 * 60 * 1000);

    // Update campaign name-to-ID map when drops data loads
    useEffect(() => {
        const nameToId = new Map<string, string>();
        dropsGameIds.forEach((campaign) => {
            nameToId.set(campaign.name, campaign.id);
        });
        campaignNameToIdRef.current = nameToId;
    }, [dropsGameIds]);

    // Handler to toggle automation drops for a category (start or stop)
    const handleToggleAutomation = async (e: React.MouseEvent, campaign: DropCampaign) => {
        e.stopPropagation(); // Don't trigger category click

        const isCurrentlyAutomating = activeAutomationIds.has(campaign.id);

        // Automation is plugin-powered; this control only renders when a plugin
        // provides automation, so route start/stop to it.
        if (!useAppStore.getState().externalDropsProvider) return;

        if (isCurrentlyAutomating) {
            // Stop automation
            try {
                await invoke('plugins_invoke_action', { action: 'drops.stop', args: stopArgs(campaign.id) });
                Logger.debug(`[Home] Stopped automation drops for ${campaign.name}`);
                setActiveAutomationIds(new Set()); // Clear all automation IDs
                useAppStore.getState().addToast(
                    stopToast(useAppStore.getState().settings?.drops, stoppedCollectingToast(campaign.game_name)),
                    'info',
                );
            } catch (error) {
                Logger.error('Failed to stop automation:', error);
                useAppStore.getState().addToast('Failed to stop automation drops', 'error');
            }
        } else {
            // Start automation
            // Get button position for flying animation
            const button = e.currentTarget as HTMLElement;
            const rect = button.getBoundingClientRect();
            const centerX = rect.left + rect.width / 2;
            const centerY = rect.top + rect.height / 2;

            try {
                await invoke('plugins_invoke_action', { action: 'drops.run', args: { campaign_id: campaign.id } });
                Logger.debug(`[Home] Started automation drops for ${campaign.name}`);

                // Add to active automation set
                setActiveAutomationIds(new Set([campaign.id]));

                // Start flying droplet animation
                setFlyingDroplet({ visible: true, x: centerX, y: centerY });

                // Clear flying animation after it completes
                setTimeout(() => setFlyingDroplet(null), 1000);

                useAppStore.getState().addToast(`Started automation drops for ${campaign.game_name}`, 'success');
            } catch (error) {
                Logger.error('Failed to start automation:', error);
                useAppStore.getState().addToast('Failed to start automation drops', 'error');
            }
        }
    };

    const CATEGORY_CACHE_TTL = 60_000; // 60 seconds

    const handleBrowseClick = () => {
        useAppStore.getState().forgetTagForward();
        setActiveTab('browse');
        setIsSearchExpanded(false);
        
        const isCacheStale = Date.now() - cachedTopGamesTimestamp > CATEGORY_CACHE_TTL;
        
        if (topGames.length === 0) {
            loadTopGames(false);
        } else if (isCacheStale) {
            loadTopGames(true);
        }
        
        // Also load drops data
        if (dropsGameIds.size === 0) {
            refreshDrops();
        }
    };

    const handleCategoryClick = async (category: TwitchCategory) => {
        useAppStore.getState().forgetTagForward();
        const key = categorySelectionKey(category);
        setSelectedCategory(category);
        setActiveTab('category');
        // The click owns this selection: the ref moves to its key before any
        // fetch starts, so the reload effect finds nothing left to reload.
        loadedCategoryKeyRef.current = { key, name: category.name };
        resetCategoryLoads();
        const streamsToken = startCategoryLoad('streams');
        const detailsToken = startCategoryLoad('details');
        setIsLoadingCategoryStreams(true);
        setIsLoadingCategoryDetails(true);

        invoke('get_streams_by_game', { gameId: category.id, cursor: null, limit: 40 })
            .then(res => {
                if (!isCurrentLoad('streams', key, streamsToken)) return;
                const [streams, cursor] = res as [TwitchStream[], string | null];
                setCategoryStreams(streams);
                setCategoryStreamsCursor(cursor);
                setHasMoreCategoryStreams(!!cursor && streams.length > 0);
            })
            .catch(e => {
                if (!isCurrentLoad('streams', key, streamsToken)) return;
                Logger.error('Failed to load category streams:', e);
                setCategoryStreams([]);
                setCategoryStreamsCursor(null);
                setHasMoreCategoryStreams(false);
            })
            .finally(() => { if (isCurrentLoad('streams', key, streamsToken)) setIsLoadingCategoryStreams(false); });

        // The header is looked up by name, so a click with no name waits for one.
        if (!category.name) return;
        invoke('get_category_info', { gameName: category.name })
            .then(details => { if (isCurrentLoad('details', key, detailsToken)) setCategoryDetails(details as CategoryInfo | null); })
            .catch(e => { if (isCurrentLoad('details', key, detailsToken)) Logger.error('Failed to load category details:', e); })
            .finally(() => { if (isCurrentLoad('details', key, detailsToken)) setIsLoadingCategoryDetails(false); });
    };

    // Load streams by game name when navigating from badge overlay (category has no ID)
    const loadCategoryStreamsByName = async (gameName: string) => {
        // No id to key on, so the key is the lower-cased name, the same key the
        // reload effect computes for a selection like this.
        const key = categorySelectionKey({ id: '', name: gameName });
        loadedCategoryKeyRef.current = { key, name: gameName };
        resetCategoryLoads();
        const streamsToken = startCategoryLoad('streams');
        const detailsToken = startCategoryLoad('details');
        setIsLoadingCategoryStreams(true);
        setIsLoadingCategoryDetails(true);

        invoke('get_streams_by_game_name', { gameName: gameName, excludeUserLogin: null, cursor: null, limit: 40 })
            .then(res => {
                if (!isCurrentLoad('streams', key, streamsToken)) return;
                const [streams, cursor] = res as [TwitchStream[], string | null];
                setCategoryStreams(streams);
                setCategoryStreamsCursor(cursor);
                setHasMoreCategoryStreams(!!cursor && streams.length > 0);
            })
            .catch(e => {
                if (!isCurrentLoad('streams', key, streamsToken)) return;
                Logger.error('Failed to load category streams by name:', e);
                setCategoryStreams([]);
                setCategoryStreamsCursor(null);
                setHasMoreCategoryStreams(false);
            })
            .finally(() => { if (isCurrentLoad('streams', key, streamsToken)) setIsLoadingCategoryStreams(false); });

        invoke('get_category_info', { gameName: gameName })
            .then(details => { if (isCurrentLoad('details', key, detailsToken)) setCategoryDetails(details as CategoryInfo | null); })
            .catch(e => { if (isCurrentLoad('details', key, detailsToken)) Logger.error('Failed to load category details:', e); })
            .finally(() => { if (isCurrentLoad('details', key, detailsToken)) setIsLoadingCategoryDetails(false); });
    };

    // The one place a changed category selection reloads the page, and the
    // re-mount fetch. A selection can change with no click here (a link, the
    // command palette, the player's category button), and a fresh mount adopts
    // whatever is selected, so this effect, not the click handler, is the owner.
    // The order is exact: read the ref as it was, decide, write the ref, and
    // only then fetch, so every loader of this pass captures the new key.
    useEffect(() => {
        const showing = activeTab === 'category' && !!selectedCategory;
        const wasShowing = categoryShownRef.current;
        categoryShownRef.current = showing;
        if (showing && selectedCategory) {
            const prev = loadedCategoryKeyRef.current;
            // A different category than the one on the page: start over and fetch it.
            const reload = categoryNeedsReload(prev?.key ?? null, selectedCategory);
            // The same category whose name just arrived: its details, which are
            // keyed by name, are owed. If the page was up all along its streams
            // are already loading or landed, so only the details are fetched; if
            // it was away, its streams were dropped on the way out and come back too.
            const nameArrived = categoryFillOnly(prev, selectedCategory);
            const fillOnly = wasShowing && nameArrived;
            const key = categorySelectionKey(selectedCategory);
            loadedCategoryKeyRef.current = { key, name: selectedCategory.name };
            if (selectedCategory.id) {
                if (reload) resetCategoryLoads();
                // Normal category — re-fetch if streams are empty (e.g., after remount from watching a stream)
                if (!fillOnly && (reload || (categoryStreams.length === 0 && !isLoadingCategoryStreams))) {
                    // Don't call handleCategoryClick here — it resets categoryActiveTab to 'live'.
                    // When navigating back from a clip/VOD, we need to preserve the sub-tab.
                    // Just reload the stream data without touching tab state.
                    const streamsToken = startCategoryLoad('streams');
                    setIsLoadingCategoryStreams(true);
                    invoke('get_streams_by_game', { gameId: selectedCategory.id, cursor: null, limit: 40 })
                        .then(res => {
                            if (!isCurrentLoad('streams', key, streamsToken)) return;
                            const [streams, cursor] = res as [TwitchStream[], string | null];
                            setCategoryStreams(streams);
                            setCategoryStreamsCursor(cursor);
                            setHasMoreCategoryStreams(!!cursor && streams.length > 0);
                        })
                        .catch(e => {
                            if (!isCurrentLoad('streams', key, streamsToken)) return;
                            Logger.error('Failed to load category streams:', e);
                            setCategoryStreams([]);
                            setCategoryStreamsCursor(null);
                            setHasMoreCategoryStreams(false);
                        })
                        .finally(() => { if (isCurrentLoad('streams', key, streamsToken)) setIsLoadingCategoryStreams(false); });
                }
                if (!selectedCategory.name) {
                    // The header is looked up by name, so it is owed until the name
                    // arrives. Held as loading so the skeleton does not blink off
                    // for the one frame between the name landing and its fetch.
                    setIsLoadingCategoryDetails(true);
                } else if (reload || nameArrived || (categoryDetails?.id !== selectedCategory.id && !isLoadingCategoryDetails)) {
                    // The header (description, followers, tags) comes back with it:
                    // a remount starts with no details, and only a fresh click used
                    // to fetch them.
                    const detailsToken = startCategoryLoad('details');
                    setIsLoadingCategoryDetails(true);
                    invoke('get_category_info', { gameName: selectedCategory.name })
                        .then(details => { if (isCurrentLoad('details', key, detailsToken)) setCategoryDetails(details as CategoryInfo | null); })
                        .catch(e => { if (isCurrentLoad('details', key, detailsToken)) Logger.error('Failed to load category details:', e); })
                        .finally(() => { if (isCurrentLoad('details', key, detailsToken)) setIsLoadingCategoryDetails(false); });
                }
            } else if (selectedCategory.name) {
                // Badge overlay navigation — category has no ID, load by name
                loadCategoryStreamsByName(selectedCategory.name);
            }
        }
    // categoryStreams.length intentionally excluded to avoid re-fetch loops after legitimate empty results
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [activeTab, selectedCategory?.id, selectedCategory?.name]);

    // Effect to auto-load categories when browse tab is active but topGames were lost (e.g., remount)
    useEffect(() => {
        const isCacheStale = Date.now() - cachedTopGamesTimestamp > CATEGORY_CACHE_TTL;
        if (activeTab === 'browse' && topGames.length === 0 && !isLoadingGames) {
            loadTopGames(false);
        } else if (activeTab === 'browse' && isCacheStale && !isLoadingGames) {
            loadTopGames(true);
        }
        if (activeTab === 'browse' && dropsGameIds.size === 0) {
            refreshDrops();
        }
    // topGames.length intentionally excluded to avoid re-fetch loops
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [activeTab]);

    // Leaving category view drops what that category had loaded. It is an
    // effect rather than part of a click handler because the click now happens
    // in the title bar, which knows nothing about these lists. Browse's own
    // refetch is already handled by the effect above.
    useEffect(() => {
        if (activeTab === 'category') return;
        setCategoryStreams([]);
        setCategoryStreamsCursor(null);
        setHasMoreCategoryStreams(true);
    }, [activeTab]);

    const loadMoreCategoryStreams = useCallback(async () => {
        if (!selectedCategory || !hasMoreCategoryStreams || isLoadingMoreCategoryStreams) return;
        const key = categorySelectionKey(selectedCategory);
        const token = startCategoryLoad('moreStreams');
        setIsLoadingMoreCategoryStreams(true);
        try {
            if (selectedCategory.id) {
                const res = await invoke('get_streams_by_game', {
                    gameId: selectedCategory.id,
                    cursor: categoryStreamsCursor,
                    limit: 40
                }) as [TwitchStream[], string | null];
                if (!isCurrentLoad('moreStreams', key, token)) return;
                const [newStreams, newCursor] = res;
                if (newStreams.length > 0) {
                    setCategoryStreams(prev => {
                        // Twitch's category stream list is ordered by viewer count and
                        // shifts between page fetches, so a stream near a page boundary
                        // can come back on the next page. Drop already-present streams
                        // to avoid duplicate React keys (and duplicate cards).
                        const seen = new Set(prev.map(s => s.id));
                        return [...prev, ...newStreams.filter(s => !seen.has(s.id))];
                    });
                    setCategoryStreamsCursor(newCursor);
                    setHasMoreCategoryStreams(!!newCursor);
                } else {
                    setHasMoreCategoryStreams(false);
                }
            } else if (selectedCategory.name) {
                const res = await invoke('get_streams_by_game_name', { 
                    gameName: selectedCategory.name, 
                    excludeUserLogin: null, 
                    cursor: categoryStreamsCursor,
                    limit: 40
                }) as [TwitchStream[], string | null];
                if (!isCurrentLoad('moreStreams', key, token)) return;
                const [newStreams, newCursor] = res;
                if (newStreams.length > 0) {
                    setCategoryStreams(prev => {
                        // Twitch's category stream list is ordered by viewer count and
                        // shifts between page fetches, so a stream near a page boundary
                        // can come back on the next page. Drop already-present streams
                        // to avoid duplicate React keys (and duplicate cards).
                        const seen = new Set(prev.map(s => s.id));
                        return [...prev, ...newStreams.filter(s => !seen.has(s.id))];
                    });
                    setCategoryStreamsCursor(newCursor);
                    setHasMoreCategoryStreams(!!newCursor);
                } else {
                    setHasMoreCategoryStreams(false);
                }
            }
        } catch (e) {
            if (!isCurrentLoad('moreStreams', key, token)) return;
            Logger.error('Failed to load more category streams:', e);
            setHasMoreCategoryStreams(false);
        } finally {
            if (isCurrentLoad('moreStreams', key, token)) setIsLoadingMoreCategoryStreams(false);
        }
    }, [selectedCategory, hasMoreCategoryStreams, isLoadingMoreCategoryStreams, categoryStreamsCursor, startCategoryLoad, isCurrentLoad]);

    const loadCategoryClips = async () => {
        if (!selectedCategory?.id) return;
        const key = categorySelectionKey(selectedCategory);
        const token = startCategoryLoad('clips');
        setIsLoadingClips(true);
        setCategoryClips([]);
        setCategoryClipsCursor(null);
        setHasMoreCategoryClips(true);
        try {
            const res = await invoke('get_clips_by_game', { gameId: selectedCategory.id, limit: 40, cursor: null, period: clipsPeriod }) as [TwitchClip[], string | null];
            if (!isCurrentLoad('clips', key, token)) return;
            setCategoryClips(res[0]);
            setCategoryClipsCursor(res[1]);
            // Clips often don't have cursors if they reach the end in the first page, Twitch pagination is finicky
            setHasMoreCategoryClips(!!res[1] && res[0].length >= 40);
        } catch (e) {
            if (!isCurrentLoad('clips', key, token)) return;
            Logger.error('Failed to load category clips:', e);
            setHasMoreCategoryClips(false);
        } finally {
            if (isCurrentLoad('clips', key, token)) setIsLoadingClips(false);
        }
    };

    const loadMoreCategoryClips = useCallback(async () => {
        if (!selectedCategory?.id || !hasMoreCategoryClips || isLoadingMoreClips) return;
        const key = categorySelectionKey(selectedCategory);
        const token = startCategoryLoad('moreClips');
        setIsLoadingMoreClips(true);
        try {
            const res = await invoke('get_clips_by_game', { gameId: selectedCategory.id, limit: 40, cursor: categoryClipsCursor, period: clipsPeriod }) as [TwitchClip[], string | null];
            if (!isCurrentLoad('moreClips', key, token)) return;
            if (res[0].length > 0) {
                setCategoryClips(prev => {
                    const seen = new Set(prev.map(c => c.id));
                    return [...prev, ...res[0].filter(c => !seen.has(c.id))];
                });
                setCategoryClipsCursor(res[1]);
                setHasMoreCategoryClips(!!res[1] && res[0].length >= 40);
            } else {
                setHasMoreCategoryClips(false);
            }
        } catch (e) {
            if (!isCurrentLoad('moreClips', key, token)) return;
            Logger.error('Failed to load more category clips:', e);
            setHasMoreCategoryClips(false);
        } finally {
            if (isCurrentLoad('moreClips', key, token)) setIsLoadingMoreClips(false);
        }
    }, [selectedCategory, hasMoreCategoryClips, isLoadingMoreClips, categoryClipsCursor, clipsPeriod, startCategoryLoad, isCurrentLoad]);

    const loadCategoryVideos = async () => {
        if (!selectedCategory?.id) return;
        const key = categorySelectionKey(selectedCategory);
        const token = startCategoryLoad('videos');
        setIsLoadingVideos(true);
        setCategoryVideos([]);
        setCategoryVideosCursor(null);
        setHasMoreCategoryVideos(true);
        try {
            const res = await invoke('get_videos_by_game', { gameId: selectedCategory.id, sort: videosSort, period: videosPeriod, limit: 40, cursor: null }) as [TwitchVideo[], string | null];
            if (!isCurrentLoad('videos', key, token)) return;
            setCategoryVideos(res[0]);
            setCategoryVideosCursor(res[1]);
            setHasMoreCategoryVideos(!!res[1] && res[0].length >= 40);
        } catch (e) {
            if (!isCurrentLoad('videos', key, token)) return;
            Logger.error('Failed to load category videos:', e);
            setHasMoreCategoryVideos(false);
        } finally {
            if (isCurrentLoad('videos', key, token)) setIsLoadingVideos(false);
        }
    };

    const loadMoreCategoryVideos = useCallback(async () => {
        if (!selectedCategory?.id || !hasMoreCategoryVideos || isLoadingMoreVideos) return;
        const key = categorySelectionKey(selectedCategory);
        const token = startCategoryLoad('moreVideos');
        setIsLoadingMoreVideos(true);
        try {
            const res = await invoke('get_videos_by_game', { gameId: selectedCategory.id, sort: videosSort, period: videosPeriod, limit: 40, cursor: categoryVideosCursor }) as [TwitchVideo[], string | null];
            if (!isCurrentLoad('moreVideos', key, token)) return;
            if (res[0].length > 0) {
                setCategoryVideos(prev => {
                    const seen = new Set(prev.map(v => v.id));
                    return [...prev, ...res[0].filter(v => !seen.has(v.id))];
                });
                setCategoryVideosCursor(res[1]);
                setHasMoreCategoryVideos(!!res[1] && res[0].length >= 40);
            } else {
                setHasMoreCategoryVideos(false);
            }
        } catch (e) {
            if (!isCurrentLoad('moreVideos', key, token)) return;
            Logger.error('Failed to load more category videos:', e);
            setHasMoreCategoryVideos(false);
        } finally {
            if (isCurrentLoad('moreVideos', key, token)) setIsLoadingMoreVideos(false);
        }
    }, [selectedCategory, hasMoreCategoryVideos, isLoadingMoreVideos, categoryVideosCursor, videosSort, videosPeriod, startCategoryLoad, isCurrentLoad]);

    // Effect to trigger fetching clips/videos on tab change. Keyed on the id, not
    // the object: the name filling in makes a new object, and an object-keyed
    // effect would fetch an empty clips or videos list a second time.
    useEffect(() => {
        if (activeTab === 'category' && selectedCategory?.id) {
            if (categoryActiveTab === 'clips' && categoryClips.length === 0 && !isLoadingClips) {
                loadCategoryClips();
            } else if (categoryActiveTab === 'videos' && categoryVideos.length === 0 && !isLoadingVideos) {
                loadCategoryVideos();
            }
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [activeTab, categoryActiveTab, selectedCategory?.id]);

    // Clear the search box text when moving to a different category (the picks
    // follow categoryTagsFor above). Keyed on the selection, not the name: the
    // name arriving for the same id is the same category, and the box is hidden
    // until then, so nothing typed is lost.
    const categoryScreenKey = selectedCategory ? categorySelectionKey(selectedCategory) : '';
    useEffect(() => {
        setCategoryLiveDraft('');
    }, [categoryScreenKey]);

    // Fetch tag-filtered streams server-side whenever the selected tags change.
    const selectedTagsKey = selectedCategoryTags.map(t => t.toLowerCase()).sort().join('\u0001');
    // Every change of picks, to none included, starts a new generation, so a
    // page still on its way for older picks never lands.
    useEffect(() => {
        const gameName = selectedCategory?.name;
        const active = !!gameName && selectedCategoryTags.length > 0;
        const gen = ++tagGenRef.current;
        setTagList(newTagList(gen, active));
        if (!active) return;
        invoke('get_streams_by_game_with_tags', { gameName, tags: selectedCategoryTags, cursor: null, limit: 40 })
            .then(res => {
                if (!isMountedRef.current) return;
                const [streams, cursor] = res as [TwitchStream[], string | null];
                setTagList(list => applyPage(list, gen, streams, cursor, false, Infinity));
            })
            .catch(e => {
                if (!isMountedRef.current) return;
                Logger.error('Failed to load tag-filtered streams:', e);
                setTagList(list => failPage(list, gen, false));
            });
    // selectedTagsKey captures the tag set; selectedCategory?.name keys the category.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedTagsKey, selectedCategory?.name]);

    const loadMoreTagStreams = useCallback(async () => {
        const gameName = selectedCategory?.name;
        if (!gameName || selectedCategoryTags.length === 0) return;
        if (!tagList.hasMore || tagList.loadingMore || !tagList.cursor) return;
        const gen = tagList.gen;
        setTagList(list => beginMore(list, gen));
        try {
            const res = await invoke('get_streams_by_game_with_tags', {
                gameName,
                tags: selectedCategoryTags,
                cursor: tagList.cursor,
                limit: 40,
            }) as [TwitchStream[], string | null];
            if (!isMountedRef.current) return;
            const [streams, cursor] = res;
            setTagList(list => applyPage(list, gen, streams, cursor, true, Infinity));
        } catch (e) {
            if (!isMountedRef.current) return;
            Logger.error('Failed to load more tag-filtered streams:', e);
            setTagList(list => failPage(list, gen, true));
        }
    }, [selectedCategory?.name, selectedCategoryTags, tagList]);

    // Refresh clips when period changes
    useEffect(() => {
        if (activeTab === 'category' && categoryActiveTab === 'clips' && selectedCategory?.id) {
            loadCategoryClips();
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [clipsPeriod]);

    // Refresh videos when sort or period changes
    useEffect(() => {
        if (activeTab === 'category' && categoryActiveTab === 'videos' && selectedCategory?.id) {
            loadCategoryVideos();
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [videosSort, videosPeriod]);

    // `opts` lets a recent-search entry replay itself: `query` overrides the box
    // text and `mode` forces streamer- or category-search regardless of the tab
    // it's launched from. Called with no args from the input (Enter), it keeps
    // the original tab-driven behavior.
    // A press in the search bar's platform picker: a platform turned off leaves
    // the results on screen at once, one turned back on searches again.
    const onSuggestPlatformsChange = (off: ProviderId[], turnedOn: ProviderId | null) => {
        if (turnedOn) {
            if (activeTab === 'search' && searchMode === 'streamers' && searchQuery.trim()) void handleSearch();
            return;
        }
        setSearchResults((rows) => {
            const kept = rows.filter((s) => !off.includes(streamProvider(s)));
            return kept.length === rows.length ? rows : kept;
        });
    };

    // A tag from search (Enter, a suggestion, "Tags on these streams" or a
    // replayed recent): open the Tag page, remember the tag, close the bar
    // empty. It writes no searchMode, searchReturnTab or tab (openTagPage owns
    // the tab), so the orphaned-search guard never sees it.
    const openTagFromSearch = (raw: string) => {
        const tag = stripTagSpace(raw);
        if (!tag) return;
        pendingTagEnterRef.current = null;
        useAppStore.getState().openTagPage([tag]);
        setRecentSearches(addRecentSearch(searchScope, tag, 'tags'));
        setIsSearchExpanded(false);
        setHistoryOpen(false);
        setSearchQuery('');
    };

    const showSearchHint = (text: string) => {
        if (searchHintTimerRef.current) clearTimeout(searchHintTimerRef.current);
        setSearchHint({ text, shown: true });
        searchHintTimerRef.current = setTimeout(() => {
            searchHintTimerRef.current = null;
            setSearchHint((h) => ({ ...h, shown: false }));
        }, TAG_HINT_MS);
    };

    // Enter in Tags mode: only Rust's answer for exactly this text decides.
    const tagEnter = () => {
        const pick = enterPick(tagSearchView, searchQuery);
        if (pick.kind === 'pick') openTagFromSearch(pick.tag);
        else if (pick.kind === 'none') showSearchHint(ENTER_HINT[pick.why]);
        else pendingTagEnterRef.current = searchQuery;
    };

    // An Enter that waited acts once Rust's answer for its text lands. Runs
    // after every render (the view is a new object each render); the ref keeps
    // it to one comparison while nothing waits.
    useEffect(() => {
        const text = pendingTagEnterRef.current;
        if (text === null) return;
        if (text !== searchQuery || shownSearchMode !== 'tags' || !isSearchExpanded) {
            pendingTagEnterRef.current = null;
            return;
        }
        const pick = enterPick(tagSearchView, text);
        if (pick.kind === 'wait') return;
        pendingTagEnterRef.current = null;
        if (pick.kind === 'pick') openTagFromSearch(pick.tag);
        else showSearchHint(ENTER_HINT[pick.why]);
    });

    const handleSearch = async (opts?: { query?: string; mode?: SearchMode }) => {
        const q = (opts?.query ?? searchQuery).trim();
        if (!q) return;
        // One mode, resolved first: a replayed recent's own, else the one the
        // caller passed (the picked pill or the tab's), else the tab's.
        const mode: SearchMode = opts?.mode ?? derivedSearchMode;
        // Tags first, before any search state is written (SN-298).
        if (mode === 'tags') {
            openTagFromSearch(q);
            return;
        }
        if (opts?.query !== undefined && opts.query !== searchQuery) {
            setSearchQuery(opts.query);
        }
        setHistoryOpen(false);

        // Remember where this search was launched from. Search query/results live
        // in local state, so they're wiped when Home unmounts during playback;
        // without this, exiting a stream opened from a result drops the user on an
        // empty "search" tab (the "No channels found for ''" blank page).
        if (activeTab !== 'search') {
            setSearchReturnTab(activeTab);
        }

        setIsSearching(true);
        const seq = ++searchSeqRef.current;
        let usedMode: SearchMode = 'streamers';
        try {
            if (mode === 'categories') {
                usedMode = 'categories';
                setSearchMode('categories');
                setActiveTab('search');
                const results = await invoke('search_categories', { query: q, limit: 40 }) as TwitchCategory[];
                setCategorySearchResults(results);
                setSearchResults([]);
            } else if (selectedCategory && (activeTab === 'category' || (activeTab === 'search' && searchMode === 'streamers'))) {
                usedMode = 'streamers';
                setSearchMode('streamers');
                setActiveTab('search');
                const results = await invoke('search_channels', { query: q }) as TwitchStream[];

                const filtered = results.filter(s =>
                    (selectedCategory.id && s.game_id === selectedCategory.id) ||
                    (selectedCategory.name && s.game_name?.toLowerCase() === selectedCategory.name.toLowerCase())
                );

                setSearchResults(filtered);
                setCategorySearchResults([]);
            } else if (isProviderView) {
                // Scoped to one platform: search THAT platform. Without this the
                // search tab fell through to rendering the whole directory, so a
                // name search returned everything that was live.
                usedMode = 'streamers';
                setSearchMode('streamers');
                setActiveTab('search');
                const page = await invoke<{ streams: TwitchStream[] }>('provider_search', {
                    provider: providerFilter,
                    query: q,
                });
                setSearchResults(page.streams ?? []);
                setCategorySearchResults([]);
            } else {
                usedMode = 'streamers';
                setSearchMode('streamers');
                setActiveTab('search');
                // Unified: Twitch plus every platform that advertises search, the
                // same way unified Discover merges directories. Rust searches them
                // all at once and hands back each platform's rows as it answers,
                // so a slow or failing platform never holds back the others.
                // On All, only the platforms the picker has on (read now, so a
                // search started by the press that turned one on includes it).
                const platforms: ProviderId[] = isUnifiedView
                    ? suggestOn(currentSuggestOff()).filter((pv) => pv === 'twitch' || PROVIDER_WATCH[pv].search)
                    : ['twitch'];
                const found = new Map<ProviderId, SearchBatch>();
                setCategorySearchResults([]);
                await searchPlatforms(q, platforms, (batch) => {
                    if (seq !== searchSeqRef.current) return;
                    if (batch.error) Logger.warn(`${batch.provider} search failed:`, batch.error);
                    found.set(batch.provider, batch);
                    // Rust drops the rows that do not name the query and ranks
                    // the rest on one scale, so the channel itself leads
                    // whichever platform answers first.
                    setSearchResults(mergeSearchBatches(platforms, found));
                });
            }
            setRecentSearches(addRecentSearch(searchScope, q, usedMode));
        } catch (e) {
            Logger.error('Search failed:', e);
            setSearchResults([]);
            setCategorySearchResults([]);
        } finally {
            if (seq === searchSeqRef.current) setIsSearching(false);
        }
    };

    const handleSearchKeyPress = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter') {
            if (shownSearchMode === 'tags') tagEnter();
            else handleSearch({ mode: shownSearchMode });
        } else if (e.key === 'Escape') {
            setIsSearchExpanded(false);
            setHistoryOpen(false);
            setSearchQuery('');
            setSearchResults([]);
            setCategorySearchResults([]);
            if (activeTab === 'search') {
                setActiveTab(isAuthenticated ? 'following' : 'recommended');
            }
        }
    };

    const getThumbnailUrl = (url: string) => {
        return url
            .replace('%{width}', '640').replace('%{height}', '360')
            .replace('{width}', '640').replace('{height}', '360');
    };

    const getGameBoxArt = (url: string) => gameBoxArt(url);

    const handleStreamClick = (e: React.MouseEvent, stream: TwitchStream) => {
        const provider = streamProvider(stream);
        // Ctrl/Cmd+click adds the stream to multinook instead of switching to it.
        // The flying-card animation originates from the click point so it visually
        // matches the right-click context-menu "Add to MultiNook" action.
        if (e.ctrlKey || e.metaKey) {
            e.preventDefault();
            // No refusal here: addSlot owns the grid gate and reports its own
            // reason, so a second copy of the rule would only drift from it.
            usemultiNookStore.getState().triggerAddAnimation(e.clientX, e.clientY, stream.user_login, provider);
            usemultiNookStore.getState().addSlot(stream.user_login, provider);
            return;
        }
        // Track which category this stream was started from (if any)
        useAppStore.getState().setStreamOriginCategory(
            activeTab === 'category' && selectedCategory ? selectedCategory : null
        );
        // `stream.provider` rides along, so startStream routes to the right
        // platform without the caller having to know which one it is.
        startStream(stream.user_login, stream);
    };

    // Follows for platforms that expose no follow list to us: the channel goes
    // into StreamNook's own list, and the backend poller starts reporting it.
    // Read from the subscribed list (not getState) so the heart fills the moment
    // it is toggled rather than on the next unrelated render.
    const isProviderFollowed = (stream: TwitchStream) => {
        const provider = streamProvider(stream);
        // One canonical identity both ways: the same followIdentifier the write
        // side stores (YouTube's UC id, everyone else's login/slug). Comparing
        // user_login here could never read back a YouTube follow at all.
        const id = followIdentifier(stream);
        const key = provider === 'youtube' ? id : id.toLowerCase();
        return providerFollows.some((f) =>
            f.provider === provider &&
            (f.channel === key ||
                // Legacy: Kick follows written before the identity fix were
                // keyed by the numeric user id; read them as followed so the
                // control tells the truth until the entry is re-toggled.
                (provider === 'kick' && !!stream.user_id && f.channel === stream.user_id)),
        );
    };

    const { armedKey: armedUnfollowKey, press: pressUnfollow, disarm: disarmUnfollow } = useConfirmPress();
    const unfollowArmedFor = (stream: TwitchStream) =>
        armedUnfollowKey === `${streamProvider(stream)}:${followIdentifier(stream)}`;

    const handleProviderFollowClick = (e: React.MouseEvent, stream: TwitchStream) => {
        e.stopPropagation();
        const provider = streamProvider(stream);
        const follows = useFollowsStore.getState();
        // The CHANNEL, not the broadcast. A YouTube grid row is addressed by video
        // id, so following `user_login` here followed a single stream — and could
        // never match the `UC` ids the subscriptions import writes, which is why
        // the heart and the player disagreed about the same channel.
        const target = followIdentifier(stream);
        const legacyKickId =
            provider === 'kick' && stream.user_id && stream.user_id !== target
                ? stream.user_id
                : null;
        if (follows.isFollowed(provider, target) || (legacyKickId && follows.isFollowed(provider, legacyKickId))) {
            // A second press on this row unfollows (SN-264).
            if (!pressUnfollow(`${provider}:${target}`)) return;
            void follows.unfollow(provider, target);
            // Also remove the numeric-keyed legacy form, or the entry the old
            // bug wrote would survive the unfollow and re-read as followed.
            if (legacyKickId) void follows.unfollow(provider, legacyKickId);
        } else {
            void follows.follow(provider, target, stream.user_name);
        }
    };

    // Pending heart-break timers, keyed by favourite id.
    //
    // Un-favouriting is deferred a second so the break animation can play, and
    // without this a re-favourite inside that window left the old timer to fire
    // and toggle the channel straight back off. Reachable before; now that the
    // heart is on every card it is easy to hit.
    const heartBreakTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
    useEffect(() => {
        const timers = heartBreakTimers.current;
        return () => {
            for (const t of timers.values()) clearTimeout(t);
            timers.clear();
        };
    }, []);

    const handleFavoriteClick = (e: React.MouseEvent, stream: TwitchStream) => {
        e.stopPropagation();

        // Rust names the channel (a YouTube row known only by its video
        // included) and says when it could not; this key only tracks the heart
        // on this card.
        const ref = favoriteRefOf(stream);
        const favoriteId = favoriteKeyOf(ref);
        const pending = heartBreakTimers.current.get(favoriteId);
        if (pending) {
            // A break was already queued for this channel and the user has
            // clicked again, so cancel it: the toggle below is the live intent.
            clearTimeout(pending);
            heartBreakTimers.current.delete(favoriteId);
            setAnimatingHearts(prev => {
                const next = new Set(prev);
                next.delete(favoriteId);
                return next;
            });
        }

        if (isFavoriteNow(ref)) {
            setAnimatingHearts(prev => new Set(prev).add(favoriteId));
            const timer = setTimeout(() => {
                heartBreakTimers.current.delete(favoriteId);
                setAnimatingHearts(prev => {
                    const next = new Set(prev);
                    next.delete(favoriteId);
                    return next;
                });
                void setFavoriteChannel(ref, false);
            }, 1000);
            heartBreakTimers.current.set(favoriteId, timer);
        } else {
            void setFavoriteChannel(ref, true);
        }
    };

    const handleScroll = useCallback(() => {
        const container = scrollContainerRef.current;
        if (!container) return;

        const { scrollTop, scrollHeight, clientHeight } = container;
        const scrollPercentage = (scrollTop + clientHeight) / scrollHeight;

        // Handle recommended streams infinite scroll
        if (activeTab === 'recommended' && hasMoreRecommended && !isLoadingMore && !loadingRef.current) {
            if (scrollPercentage > 0.8) {
                loadingRef.current = true;
                loadMoreRecommendedStreams().finally(() => {
                    loadingRef.current = false;
                });
            }
        }

        // Handle categories (browse) infinite scroll
        if (activeTab === 'browse' && hasMoreGames && !isLoadingMoreGames && !loadingRef.current) {
            if (scrollPercentage > 0.8) {
                loadingRef.current = true;
                loadMoreTopGames().finally(() => {
                    loadingRef.current = false;
                });
            }
        }

        // Handle category content infinite scroll
        if (activeTab === 'category') {
            // The live list is either the server-side tag-filtered set or the
            // Helix category set, depending on whether tags are selected.
            const liveTagMode = selectedCategoryTags.length > 0;
            const liveHasMore = liveTagMode ? tagList.hasMore : hasMoreCategoryStreams;
            const liveLoadingMore = liveTagMode ? tagList.loadingMore : isLoadingMoreCategoryStreams;
            if (categoryActiveTab === 'live' && liveHasMore && !liveLoadingMore && !loadingRef.current) {
                if (scrollPercentage > 0.8) {
                    loadingRef.current = true;
                    (liveTagMode ? loadMoreTagStreams() : loadMoreCategoryStreams()).finally(() => {
                        loadingRef.current = false;
                    });
                }
            } else if (categoryActiveTab === 'clips' && hasMoreCategoryClips && !isLoadingMoreClips && !loadingRef.current) {
                if (scrollPercentage > 0.8) {
                    loadingRef.current = true;
                    loadMoreCategoryClips().finally(() => {
                        loadingRef.current = false;
                    });
                }
            } else if (categoryActiveTab === 'videos' && hasMoreCategoryVideos && !isLoadingMoreVideos && !loadingRef.current) {
                if (scrollPercentage > 0.8) {
                    loadingRef.current = true;
                    loadMoreCategoryVideos().finally(() => {
                        loadingRef.current = false;
                    });
                }
            }
        }
    }, [
        activeTab, hasMoreRecommended, isLoadingMore, loadMoreRecommendedStreams, 
        hasMoreGames, isLoadingMoreGames, loadMoreTopGames, 
        categoryActiveTab, selectedCategoryTags,
        hasMoreCategoryStreams, isLoadingMoreCategoryStreams, loadMoreCategoryStreams,
        tagList, loadMoreTagStreams,
        hasMoreCategoryClips, isLoadingMoreClips, loadMoreCategoryClips,
        hasMoreCategoryVideos, isLoadingMoreVideos, loadMoreCategoryVideos
    ]);

    useEffect(() => {
        const container = scrollContainerRef.current;
        if (!container) return;

        container.addEventListener('scroll', handleScroll);
        return () => container.removeEventListener('scroll', handleScroll);
    }, [handleScroll]);

    // Top-off: if the grid hasn't filled the viewport yet, keep fetching pages
    // until it does. Without this, an initial fetch that's filtered down (e.g.
    // followed channels removed) can leave a partial bottom row with no scroll
    // event to trigger handleScroll.
    useEffect(() => {
        if (activeTab !== 'recommended') return;
        if (!hasMoreRecommended || isLoadingMore || loadingRef.current) return;

        const container = scrollContainerRef.current;
        if (!container) return;

        const fillThreshold = 64; // px slack so we don't loop on near-fills
        if (container.scrollHeight <= container.clientHeight + fillThreshold) {
            loadingRef.current = true;
            loadMoreRecommendedStreams().finally(() => {
                loadingRef.current = false;
            });
        }
    }, [activeTab, recommendedStreams.length, hasMoreRecommended, isLoadingMore, loadMoreRecommendedStreams]);

    // Every other platform's categories for the unified view, so the Categories
    // tab isn't silently Twitch-only there. Built in Rust from each platform's
    // cached categories, each landing on its own; the Discover list likewise
    // arrives finished (`unifiedDiscover`).
    const unifiedCategories = useAppStore((s) => s.otherCategories);
    // The favorites row above the Categories grid, built in Rust with live
    // counts. It is also the answer to "is this one favorited": Rust updates
    // it the moment a heart is clicked.
    const favoriteCategories = useAppStore((s) => s.favoriteCategories);
    const favoriteCategoryIds = useMemo(() => new Set(favoriteCategories.map((c) => c.id)), [favoriteCategories]);

    // The Categories tab shows category TILES until one is picked; every other
    // tab (and a drilled-into category) shows a stream grid.
    //
    // Gated on the platform's declared browse SHAPE, not just on being a
    // provider view: a platform with no category taxonomy answers the
    // categories call with an explicit error, and without this check its
    // Browse tab renders that error where a stream list belongs.
    const showsProviderCategories =
        isProviderView &&
        PROVIDER_WATCH[providerFilter as ProviderId]?.browse === 'categories' &&
        activeTab === 'browse' &&
        !providerCategory;

    // Load the platform's categories for the tile grid.
    useEffect(() => {
        if (!showsProviderCategories) return;
        const provider = providerFilter as ProviderId;
        let cancelled = false;
        setIsLoadingProvider(true);
        setProviderError(null);
        invoke<{ categories: ProviderCategory[] }>('provider_categories', { provider, limit: 40 })
            .then((page) => {
                if (!cancelled) setProviderCategories(page.categories ?? []);
            })
            .catch((e) => {
                if (cancelled) return;
                Logger.warn(`[Home] ${provider} categories failed:`, e);
                setProviderCategories([]);
                setProviderError(String(e));
            })
            .finally(() => {
                if (!cancelled) setIsLoadingProvider(false);
            });
        return () => {
            cancelled = true;
        };
    }, [showsProviderCategories, providerFilter]);

    // The provider category drill-down lives INSIDE the Categories tab: it is
    // `providerCategory` being set while `activeTab === 'browse'`. Leaving that tab
    // has to clear it.
    //
    // Without this, Discover kept fetching the drilled-in category, because the
    // directory request passes `providerCategory?.id` and BOTH tabs render the same
    // `providerStreams` list on a provider view. Discover and the category view
    // showed an identical grid, and the "All categories" header that would have
    // explained it is itself gated to the Categories tab, so nothing on screen
    // hinted at why. Done as an effect rather than in the tab's onClick so every
    // route out of the tab clears it, not just the one button.
    useEffect(() => {
        if (activeTab !== 'browse' && providerCategory) setProviderCategory(null);
    }, [activeTab, providerCategory]);

    // A platform with no category taxonomy has no Categories tab. Switching to
    // one while standing on that tab would leave you on a tab with no button to
    // leave by, so you are moved to Discover, which is where its directory lives.
    useEffect(() => {
        if (!showsCategoriesTab && activeTab === 'browse') setActiveTab('recommended');
    }, [showsCategoriesTab, activeTab, setActiveTab]);

    // The drill-down only applies on the Categories tab. Derived rather than read
    // straight from state because the clearing effect above runs AFTER render, so
    // for one render the stale category would still be live and the directory would
    // fire a request for it that is immediately thrown away.
    const activeProviderCategory = activeTab === 'browse' ? providerCategory : null;

    // Fetch the selected platform's directory. Deliberately does NOT depend on
    // the followed-live snapshot: that object changes identity on every poller
    // tick, which would re-request the directory every minute.
    const showsProviderDirectory =
        isProviderView
        && activeTab !== 'following'
        && activeTab !== 'search'
        && !showsProviderCategories;
    useEffect(() => {
        if (!showsProviderDirectory) {
            setProviderStreams([]);
            setProviderError(null);
            // Clear the spinner too. Leaving it set on this path is what made the
            // Following tab load forever until you switched tabs and back — the
            // flag was raised by a previous tab and nothing ever lowered it.
            setIsLoadingProvider(false);
            return;
        }
        const provider = providerFilter as ProviderId;
        let cancelled = false;
        setIsLoadingProvider(true);
        setProviderError(null);
        invoke<{ streams: TwitchStream[] }>('provider_directory', {
            provider,
            category: activeProviderCategory?.id || null,
            // Kick's sorted directory endpoint has no cursor and caps at 100, so
            // there is no second page to fetch — take the whole thing at once
            // rather than showing 40 and silently never loading more.
            limit: 100,
        })
            .then((page) => {
                if (cancelled) return;
                setProviderStreams(page.streams ?? []);
            })
            .catch((e) => {
                if (cancelled) return;
                Logger.warn(`[Home] ${provider} directory failed:`, e);
                setProviderStreams([]);
                setProviderError(String(e));
            })
            .finally(() => {
                if (!cancelled) setIsLoadingProvider(false);
            });
        return () => {
            cancelled = true;
        };
    }, [showsProviderDirectory, providerFilter, activeProviderCategory]);

    // The platform's Following tab reads the poller's snapshot directly, so it
    // needs no request of its own and stays in step with the sidebar. Scoped to
    // one platform it filters to that one; unified, it takes them all.
    // Not gated on the active tab: the Following badge needs this count while
    // you're standing on Discover. It's a filter over an in-memory snapshot, so
    // computing it always is free.
    const providerFollowedLive = useMemo(
        () =>
            !(isProviderView || isUnifiedView)
                ? []
                : Object.values(providerFollowsLive)
                      .filter((row) => row.is_live && (isUnifiedView || row.provider === providerFilter))
                      .sort((a, b) => b.viewer_count - a.viewer_count),
        [isProviderView, isUnifiedView, providerFilter, providerFollowsLive],
    );

    // Your channels, merged in Rust across every platform
    // (services/unified_following.rs): live favourites from all three places a
    // live row comes from, the other live follows ranked by viewers, and the
    // offline roster, each channel once by its favourite id. This view only
    // keeps the platform it shows.
    const following = useAppStore((s) => s.following);
    const inScope = useCallback(
        (s: TwitchStream) => providerFilter === 'all' || streamProvider(s) === providerFilter,
        [providerFilter],
    );
    const liveFavorites = useMemo(() => following.favorites.filter(inScope), [following, inScope]);
    const followingLive = useMemo(() => following.live.filter(inScope), [following, inScope]);

    const favoriteKeys = useMemo(
        () => new Set(liveFavorites.map((s) => streamKey(s))),
        [liveFavorites],
    );

    const rawDisplayStreams = isProviderView
        ? (activeTab === 'following'
            ? followingLive
            // Without this the search tab rendered the platform DIRECTORY, which is
            // why searching a name appeared to return everything.
            : activeTab === 'search'
              ? searchResults
              : providerStreams)
        : activeTab === 'following'
        // Your live follows on this platform, or on every one when unified,
        // ranked by viewers. Favourites have their own section above.
        ? followingLive
        : activeTab === 'recommended'
            // Unified Discover: Twitch's picks plus the other platforms' live
            // streams, which Rust ranks together and hands over finished.
            ? (isUnifiedView ? unifiedDiscover : recommendedStreams)
            : activeTab === 'category'
                ? categoryStreams
                : searchResults.filter(s => s.viewer_count > 0 || s.is_live);

    // Deduplicate on the SAME key the grid renders with, so a channel that
    // arrives from two sources (a paginated page overlapping the previous one, or
    // a stream present in both a follow list and a directory) can never mount
    // twice. React's duplicate-key warning is the visible symptom; the real
    // hazard is rows sharing identity and swapping content during updates.
    const displayStreams = useMemo(() => {
        // The unified Discover list arrives finished (services/unified_discover.rs):
        // ranked, one card per channel, follows and live favourites already out,
        // matched by channel identity where this filter's `streamKey` misses a
        // YouTube channel keyed by video id on one side and UC id on the other.
        if (isUnifiedView && activeTab === 'recommended') return rawDisplayStreams;
        const seen = new Set<string>();
        return rawDisplayStreams.filter((s) => {
            // The COMPOSITE key, never the bare platform id: Twitch and Kick both
            // use numeric ids, so `id` alone collides across platforms in the
            // mixed view (which is exactly where the duplicate-key warning fired).
            const key = streamKey(s);
            if (seen.has(key)) return false;
            // Favourites are pulled out into their own section above on the tabs
            // that show one; leaving them here too would render each one twice.
            if ((activeTab === 'following' || activeTab === 'recommended') && favoriteKeys.has(key)) {
                return false;
            }
            seen.add(key);
            return true;
        });
    }, [rawDisplayStreams, activeTab, favoriteKeys, isUnifiedView]);

    // Channel avatars for the cards on screen. A stream row does not reliably carry
    // one: Twitch needs a Helix users lookup, and YouTube category rows need a
    // per-channel resolve (search and the subscriptions feed already ship theirs).


    // ONE card renderer, used by both the main grid and the Favourites
    // section above it. Extracted rather than copied: the Categories tab
    // already has its own duplicate of this card, and a third copy would be
    // a third place for the two to drift apart.
    // `tagRow`: the Tag page's own chip row under the name (SN-298); every
    // other grid passes none.
    const renderStreamCard = (stream: TwitchStream, tagRow?: CardTagRow) => {
                                        // The heart's key; Rust names the channel when it is saved.
                                        const favoriteRef = favoriteRefOf(stream);
                                        const favoriteId = favoriteKeyOf(favoriteRef);
                                        const isFavorite = isFavoriteNow(favoriteRef);
                                        // Check if stream's game has active drops
                                        const streamDropsCampaign = stream.game_name ? dropsGameNames.get(stream.game_name.toLowerCase()) : undefined;
                                        const hasDrops = !!streamDropsCampaign;
                                        const fit = thumbFitFor(streamProvider(stream), portraitGrid);
                                        // Every card frames its preview in 6px, so the picture fills
                                        // the card with all four corners round. A portrait card is
                                        // about two thirds as wide as a landscape one, so its text
                                        // stays at that 6px; a landscape card's sits 4px further in.
                                        const portraitCard = fit === 'portrait';
                                        return (() => {
                                            const isQueued = isInMultiNook(stream.user_login, streamProvider(stream));
                                            const isSuckingUp = suckUpKey === makeKey(streamProvider(stream), stream.user_login);
                                            const isMaterializing = materializingKey === makeKey(streamProvider(stream), stream.user_login);

                                            return (
                                                <motion.div
                                                    // Always on, except under the boot veil on
                                                    // Linux (see `bootCards`).
                                                    layout={!bootCards}
                                                    // Opacity and a short lift, never scale: a
                                                    // scaling element fights `layout`'s own scale
                                                    // correction and the card's text and rounded
                                                    // corners smear while it settles.
                                                    // No entrance under the boot veil: it is
                                                    // blurred out of sight, and the veil's fade
                                                    // already eases the grid in.
                                                    initial={isReopen || isBooting ? false : { opacity: 0, y: 8 }}
                                                    animate={{ opacity: 1, y: 0 }}
                                                    exit={{ opacity: 0, y: -4 }}
                                                    transition={{
                                                        type: "spring",
                                                        stiffness: 350,
                                                        damping: 25,
                                                        opacity: { duration: 0.16, ease: 'easeOut' },
                                                        y: { duration: 0.2, ease: [0.2, 0.9, 0.25, 1] },
                                                    }}
                                                    // Composite provider:channel key. Not `stream.id` — provider rows
                                                    // may carry none, and where they do the numeric ids collide with
                                                    // Twitch's in the mixed view.
                                                    key={streamKey(stream)}
                                                    // Shared layout identity: hearting a card re-parents it
                                                    // between the Favorites grid and the follows grid, and the
                                                    // shared LayoutGroup around both makes that a glide from old
                                                    // slot to new slot instead of a fade-out/fade-in.
                                                    // Withheld with `layout` under the Linux boot veil;
                                                    // the epoch remount hands it back.
                                                    layoutId={bootCards ? undefined : `card-${streamKey(stream)}`}
                                                    data-avatar-key={streamKey(stream)}
                                                    className={`p-1.5 transition-all duration-200 group relative ${
                                                        isQueued && !isSuckingUp
                                                            ? 'ghost-card rounded-lg cursor-default'
                                                            : isQueued && isSuckingUp
                                                                ? `glass-panel media-card cursor-default ${isOverlayMode ? '!bg-black/40 !border-white/5' : ''}`
                                                                : `glass-panel media-card cursor-pointer hover:bg-glass-hover ${isOverlayMode ? '!bg-black/40 !border-white/5' : ''}`
                                                    }`}
                                                    onClick={(e) => !isQueued && handleStreamClick(e, stream)}
                                                    {...(isQueued ? {} : streamMiddleClickHandlers(stream))}
                                                    onContextMenu={(e) => !isQueued && useContextMenuStore.getState().openMenu(e, stream)}
                                                >
                                                    {isQueued && !isSuckingUp ? (
                                                        /* Ghost state — recall button + label */
                                                        <>
                                                            <div className="invisible">
                                                                <div className={`relative mb-2 ${fit === 'portrait' ? 'aspect-[9/16]' : 'aspect-video'}`} />
                                                                <div className="flex items-end justify-between mt-1">
                                                                    <div className="space-y-0.5 flex-1 min-w-0 pr-2 pb-1">
                                                                        <div className="h-4" />
                                                                        <div className="h-3" />
                                                                        <div className="h-3" />
                                                                    </div>
                                                                </div>
                                                            </div>
                                                            <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 animate-ghost-label">
                                                                <LayoutGrid size={18} className="text-accent/50" />
                                                                <span className="text-accent text-xs font-semibold truncate max-w-[80%]">{stream.user_name}</span>
                                                                <span className="text-textSecondary text-[10px]">Queued in MultiNook</span>
                                                                <Tooltip content="Recall from MultiNook" side="bottom">
                                                                    <button
                                                                        onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            const card = (e.currentTarget as HTMLElement).closest('.ghost-card');
                                                                            const rect = card?.getBoundingClientRect();
                                                                            const cx = rect ? rect.left + rect.width / 2 : e.clientX;
                                                                            const cy = rect ? rect.top + rect.height / 2 : e.clientY;
                                                                            triggerRecallAnimation(stream.user_login, cx, cy, streamProvider(stream));
                                                                        }}
                                                                        className="glass-button !rounded-full !p-1.5 mt-1 text-textSecondary hover:text-accent transition-colors"
                                                                    >
                                                                        <Undo2 size={14} strokeWidth={2} />
                                                                    </button>
                                                                </Tooltip>
                                                            </div>
                                                        </>
                                                    ) : (
                                                        /* Normal content, suck-up, or materialize animation */
                                                        <div className={isSuckingUp ? 'animate-multinook-suck-up' : isMaterializing ? 'animate-multinook-materialize' : undefined}>
                                                            {!isSuckingUp && <QuickAddButton stream={stream} />}
                                                            {/* A thin frame with corners that follow the card's. The
                                                                frame holds the layout and the chips; the picture is its
                                                                own layer, which grows into the frame on hover. */}
                                                            <div className={`relative mb-2 ${fit === 'portrait' ? 'aspect-[9/16]' : 'aspect-video'}`}>
                                                                <div className={`media-card-preview${fit === 'pillar' ? ' bg-black/40' : ''}`}>
                                                                    {fit === 'pillar' ? (
                                                                        // A portrait picture in a landscape well: shown whole,
                                                                        // over a blurred copy of itself so the sides are the
                                                                        // stream's own colour rather than dead bars. Painted,
                                                                        // not sampled, so it needs no cross-origin read.
                                                                        <>
                                                                            <img
                                                                                loading="lazy"
                                                                                src={getThumbnailUrl(stream.thumbnail_url)}
                                                                                alt=""
                                                                                aria-hidden="true"
                                                                                className="absolute inset-0 w-full h-full object-cover scale-125 blur-xl opacity-60"
                                                                            />
                                                                            <img
                                                                                loading="lazy"
                                                                                src={getThumbnailUrl(stream.thumbnail_url)}
                                                                                alt={stream.title}
                                                                                className="relative w-full h-full object-contain"
                                                                            />
                                                                        </>
                                                                    ) : (
                                                                        <img
                                                                            loading="lazy"
                                                                            src={getThumbnailUrl(stream.thumbnail_url)}
                                                                            alt={stream.title}
                                                                            {...glowThumbProps(getThumbnailUrl(stream.thumbnail_url))}
                                                                            className="w-full h-full object-cover"
                                                                        />
                                                                    )}
                                                                </div>
                                                                {/* No LIVE chip: every stream in these grids is live, so
                                                                    live is said once, by the red dot in the viewers chip,
                                                                    as on the phones. */}
                                                                <div className="absolute top-1.5 left-1.5 flex items-center gap-1">
                                                                    {hasDrops && (
                                                                        <CardChip kind="drops">
                                                                            <Package size={10} />
                                                                            <span>DROPS</span>
                                                                        </CardChip>
                                                                    )}
                                                                    {activeHypeTrainChannels.get(stream.user_id) && (
                                                                        <HypeTrainChip info={activeHypeTrainChannels.get(stream.user_id)!} />
                                                                    )}
                                                                </div>
                                                                <div className="absolute bottom-1.5 left-1.5 flex items-center gap-1">
                                                                    <CardChip
                                                                        kind="neutral"
                                                                        className="tabular-nums"
                                                                        aria-label={`Live, ${stream.viewer_count.toLocaleString()} viewers`}
                                                                    >
                                                                        <span className="blend-live-dot" aria-hidden />
                                                                        {stream.viewer_count.toLocaleString()}
                                                                    </CardChip>
                                                                </div>
                                                                {/* Bottom-right corner: watch streak and platform mark share
                                                                    one row so they can never overlap. */}
                                                                <div className="absolute bottom-1.5 right-1.5 flex items-center gap-1">
                                                                    {watchStreakFor(watchStreaks, stream) > 0 && (
                                                                        <Tooltip content={`${watchStreakFor(watchStreaks, stream)} Stream Watch Streak`} side="top">
                                                                        <CardChip kind="streak">
                                                                            <Flame size={10} className="stroke-[2.5]" />
                                                                            <span>{watchStreakFor(watchStreaks, stream)}</span>
                                                                        </CardChip>
                                                                        </Tooltip>
                                                                    )}
                                                                </div>
                                                            </div>
                                                            {/* Title and channel span the card. The follow, favourite and
                                                                platform controls sit in the category row instead: they are
                                                                invisible until hover, but as a column beside all three
                                                                lines they reserved their width on every one, so names were
                                                                cut off next to empty space. */}
                                                            <div className={`mt-1 ${portraitCard ? '' : 'px-1'}`}>
                                                                <div className="space-y-0.5 min-w-0 pb-1">
                                                                    {/* min-h keeps an untitled room's line, so its channel
                                                                        sits level with its neighbours'. */}
                                                                    <ClampedTitle
                                                                        title={stream.title}
                                                                        className="text-textPrimary font-medium text-sm line-clamp-1 min-h-5 group-hover:text-accent transition-colors"
                                                                    />
                                                                    {/* The name, and while the channel streams with others, "+2" beside
                                                                        it: the credit reads as part of the name, and it opens who they
                                                                        are, each one playable, and the whole group into MultiNook. */}
                                                                    <div className="flex items-center gap-1.5 min-w-0">
                                                                    <StreamerHover stream={stream} avatar={stream.profile_image_url || cardAvatars[streamKey(stream)]}>
                                                                    <button
                                                                        onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            useAppStore.getState().setProfileModalUser(stream);
                                                                        }}
                                                                        className="flex items-center gap-1 text-textSecondary text-xs hover:text-textPrimary hover:bg-glass-hover px-1.5 py-0.5 -mx-1.5 -my-0.5 rounded transition-all cursor-pointer text-left focus:outline-none w-max max-w-full min-w-0"
                                                                    >
                                                                        {/* Channel avatar. Resolved per platform; falls back to a
                                                                            monogram rather than a broken image or a foreign
                                                                            platform's default picture. */}
                                                                        {/* No placeholder when a platform ships no avatar: a row of
                                                                            identical grey monograms is noise, not information. */}
                                                                        {(stream.profile_image_url || cardAvatars[streamKey(stream)]) && (
                                                                            <SevenTvAvatar
                                                                                cosmeticsId={sevenTvIdForStream(stream)}
                                                                                px={16}
                                                                                motion="hover"
                                                                                // Hovering anywhere on the card moves it.
                                                                                hoverScope="[data-avatar-key]"
                                                                                loading="lazy"
                                                                                src={stream.profile_image_url || cardAvatars[streamKey(stream)]}
                                                                                alt=""
                                                                                className="w-4 h-4 rounded-full object-cover flex-shrink-0 ring-1 ring-borderSubtle"
                                                                            />
                                                                        )}
                                                                        <span className="truncate">{stream.user_name}</span>
                                                                        {stream.broadcaster_type === 'partner' && (
                                                                            <svg className="w-3 h-3 flex-shrink-0" viewBox="0 0 16 16" fill="#9146FF">
                                                                                <path fillRule="evenodd" d="M12.5 3.5 8 2 3.5 3.5 2 8l1.5 4.5L8 14l4.5-1.5L14 8l-1.5-4.5ZM7 11l4.5-4.5L10 5 7 8 5.5 6.5 4 8l3 3Z" clipRule="evenodd"></path>
                                                                            </svg>
                                                                        )}
                                                                    </button>
                                                                    </StreamerHover>
                                                                    {(() => {
                                                                        const collab = groupFor(collaborations, sharedChats, stream);
                                                                        return collab && (
                                                                            <TogetherChip
                                                                                variant="name"
                                                                                collab={collab}
                                                                                onOpenChannel={(login) => void startStream(login)}
                                                                                allowMultiNook
                                                                            />
                                                                        );
                                                                    })()}
                                                                    </div>
                                                                    {/* The Tag page's chip row: one reserved line, so a card with
                                                                        no tags sits level with its neighbours. A chip toggles
                                                                        that tag on the page. */}
                                                                    {tagRow && (
                                                                        <div className="min-h-[26px]">
                                                                            {stream.tags && stream.tags.length > 0 && (
                                                                                <StreamTileTags
                                                                                    tags={stream.tags}
                                                                                    selectedTags={tagRow.selected}
                                                                                    onToggleTag={tagRow.onToggle}
                                                                                />
                                                                            )}
                                                                        </div>
                                                                    )}
                                                                    {/* min-h reserves this line even when a platform sends no
                                                                        category (YouTube), so the controls that live in it sit
                                                                        on the same line on every card in the row instead of
                                                                        riding up on shorter info blocks. */}
                                                                    <div className="flex items-center gap-2 w-full min-h-4">
                                                                        <div className="flex flex-1 min-w-0 items-center">
                                                                            {stream.game_name && (
                                                                            <CategoryHover stream={stream}>
                                                                                {/* A link only where the platform has a category
                                                                                    to open; TikTok's is a label, and a hover that
                                                                                    leads nowhere is a dead control. */}
                                                                                {!stream.game_id ? (
                                                                                    <span className="text-textMuted text-xs line-clamp-1">{stream.game_name}</span>
                                                                                ) : (
                                                                                <button
                                                                                    onClick={(e) => {
                                                                                        e.stopPropagation();
                                                                                        // Another platform's category id means nothing to Twitch's lookup.
                                                                                        if (!isTwitchStream(stream)) {
                                                                                            const target = streamCategoryTarget(stream);
                                                                                            if (target) useAppStore.getState().openStreamCategory(target);
                                                                                            return;
                                                                                        }
                                                                                        if (stream.game_id && stream.game_name) {
                                                                                            handleCategoryClick({ 
                                                                                                id: stream.game_id, 
                                                                                                name: stream.game_name, 
                                                                                                box_art_url: '' 
                                                                                            });
                                                                                        }
                                                                                    }}
                                                                                    className="flex items-center gap-1 text-textMuted text-xs hover:text-textPrimary hover:bg-glass-hover px-1.5 py-0.5 -mx-1.5 -my-0.5 rounded transition-all text-left cursor-pointer focus:outline-none overflow-hidden"
                                                                                >
                                                                                    <span className="line-clamp-1">{stream.game_name}</span>
    {/* No mark beside the category here. The card already carries the
                                                                                        animated DROPS badge over its thumbnail, which is the
                                                                                        same package glyph saying the same thing about the same
                                                                                        card. One signal per card. */}
                                                                                </button>
                                                                                )}
                                                                            </CategoryHover>
                                                                            )}
                                                                        </div>
                                                                        {/* -my-1: the 24px buttons center on this 16px line
                                                                            without making it taller. */}
                                                                        <div className="flex flex-shrink-0 items-center -my-1">
                                                                            {/* Follow toggle for platforms with no follow API of
                                                                                their own — StreamNook keeps the list. Shown on every
                                                                                tab, since the platform's directory is where you find
                                                                                channels to follow in the first place. */}
                                                                            {/* FOLLOW, and only where following is the question — a
                                                                                platform's directory or search. On the Following tab every
                                                                                row is already followed, so a filled heart on each would
                                                                                say nothing; that tab gets the favourite toggle instead,
                                                                                exactly like Twitch's. Plus (not a heart) so it never reads
                                                                                as the favourite control. */}
                                                                            {isProviderView && activeTab !== 'following' && (
                                                                                <Tooltip content={unfollowArmedFor(stream) ? `Press again to unfollow on ${providerLabel(streamProvider(stream))}` : isProviderFollowed(stream) ? `Unfollow on ${providerLabel(streamProvider(stream))}` : `Follow on ${providerLabel(streamProvider(stream))}`} side="top">
                                                                                <button
                                                                                    onClick={(e) => handleProviderFollowClick(e, stream)}
                                                                                    onMouseLeave={disarmUnfollow}
                                                                                    aria-pressed={unfollowArmedFor(stream) || undefined}
                                                                                    className={`p-1 flex items-center justify-center rounded-md bg-transparent transition-transform duration-300 hover:scale-110 active:scale-95 ${unfollowArmedFor(stream) ? ARMED_DANGER_CLASS : ''}`}
                                                                                >
                                                                                    {isProviderFollowed(stream) ? (
                                                                                        <Check size={16} className="text-accent" strokeWidth={2.5} />
                                                                                    ) : (
                                                                                        <Plus size={16} className="text-textSecondary hover:text-textPrimary opacity-0 group-hover:opacity-100 transition-all duration-300" strokeWidth={2.5} />
                                                                                    )}
                                                                                </button>
                                                                                </Tooltip>
                                                                            )}
                                                                            {/* FAVOURITE, on every tab. A favourite is a personal
                                                                                watchlist entry, not a re-ordering of your follows:
                                                                                the whole point is hearting something you found in
                                                                                Discover or a category and having it turn up when it
                                                                                goes live, without following the channel. On a
                                                                                provider directory row this sits beside the follow
                                                                                control above, which is correct - they are different
                                                                                actions - and the heart is always the rightmost. */}
                                                                            <Tooltip content={isFavorite ? 'Remove from favorites' : 'Add to favorites'} side="top">
                                                                            <button
                                                                                onClick={(e) => { void handleFavoriteClick(e, stream); }}
                                                                                className={`p-1 flex items-center justify-center bg-transparent transition-transform duration-300 hover:scale-110 active:scale-95`}
                                                                            >
                                                                                <Heart
                                                                                    size={16}
                                                                                    fill={isFavorite ? "url(#glass-heart-fill)" : "none"}
                                                                                    stroke={isFavorite ? "url(#glass-heart-stroke)" : "currentColor"}
                                                                                    strokeWidth={isFavorite ? 1.5 : 2}
                                                                                    className={`transition-all duration-300 ${isFavorite ? 'drop-shadow-[0_4px_8px_color-mix(in_srgb,var(--color-highlight-pink)_50%,transparent)]' : 'text-textSecondary hover:text-textPrimary opacity-0 group-hover:opacity-100'} ${favoriteId && animatingHearts.has(favoriteId) ? 'animate-heart-break' : ''}`}
                                                                                />
                                                                            </button>
                                                                            </Tooltip>
                                                                            {/* Platform, in the card's bottom-right corner — on the card
                                                                                itself, not over the preview, where it would compete with
                                                                                the artwork. Bare mark, no chip or button: at this size
                                                                                these read by colour, and a container would make a passive
                                                                                label look clickable. Shown ONLY while the grid is mixed,
                                                                                and then on EVERY card including Twitch, since with
                                                                                platforms mixed an unmarked card is a guess. */}
                                                                            {isUnifiedView && (
                                                                                <Tooltip content={providerLabel(streamProvider(stream))} side="top">
                                                                                    {/* Same 24px box the heart button uses (p-1 + 16px icon),
                                                                                        mark centered, so the two icons share one center line
                                                                                        instead of mixing padded-box and bottom-padded
                                                                                        geometries. Cross-card alignment comes from the
                                                                                        reserved category line, so center optical mode is
                                                                                        right here. */}
                                                                                    <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center opacity-80">
                                                                                        <ProviderLogo provider={streamProvider(stream)} size={13} />
                                                                                    </span>
                                                                                </Tooltip>
                                                                            )}
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    )}
                                                </motion.div>
                                            );
                                        })();
    };

    // An offline Twitch channel opens its offline room: the chat, the channel's
    // offline screen, and the stream itself the moment it goes live.
    const openOfflineRoom = (user: TwitchStream, playVod = false) => {
        const store = useAppStore.getState();
        if (store.isHomeActive) store.toggleHome();
        void store.startOfflineChat(user.user_login, user, { playVod });
    };

    // ONE offline-channel card, shared by the Offline Channels roster and the
    // Favourites section (a favourite is usually NOT live, and burying it in a
    // roster of hundreds of follows is indistinguishable from doing nothing).
    const renderOfflineCard = (user: TwitchStream) => {
                                                const lastOnline = offlineLastBroadcasts[user.id];
                                                const offlineFavoriteRef = favoriteRefOf(user);
                                                const offlineFavoriteId = favoriteKeyOf(offlineFavoriteRef);
                                                const offlineIsFavorite = isFavoriteNow(offlineFavoriteRef);
                                                const offlineStreak = offlineIsFavorite ? watchStreakFor(watchStreaks, user) : 0;
                                                return (
                                                    <div
                                                        // Composite key: this list now mixes platforms, and a bare
                                                        // platform id can collide across them.
                                                        key={streamKey(user)}
                                                        // Tags this card for the visibility observer that drives
                                                        // avatar resolution.
                                                        data-avatar-key={streamKey(user)}
                                                        // Drop per-card backdrop-filter (matches .media-card) so 50-300+ offline
                                                        // cards don't each allocate a GPU compositor blur layer.
                                                        className={`relative group w-[180px] sm:w-[200px] rounded-xl overflow-hidden glass-panel !backdrop-blur-none border transition-colors shadow-sm ${
                                                            offlineIsFavorite
                                                                ? 'border-highlight-pink/35 hover:border-highlight-pink/60'
                                                                : 'border-borderSubtle hover:border-white/20'
                                                        }`}
                                                        style={
                                                            offlineIsFavorite
                                                                ? {
                                                                      backgroundImage:
                                                                          'linear-gradient(135deg, color-mix(in srgb, var(--color-highlight-pink) 10%, transparent), transparent 65%)',
                                                                  }
                                                                : undefined
                                                        }
                                                    >
                                                        {/* Base Card Content */}
                                                        <div className="w-full flex items-center gap-3 px-3 py-2">
                                                            <div className="w-10 h-10 rounded-full bg-glass flex items-center justify-center overflow-hidden ring-1 ring-borderSubtle group-hover:ring-accent/40 flex-shrink-0 relative transition-all">
                                                                {(() => {
                                                                    // Twitch rows carry a thumbnail; provider follows carry
                                                                    // nothing, so their avatar comes from the resolver.
                                                                    const offlineAvatar =
                                                                        user.profile_image_url ||
                                                                        cardAvatars[streamKey(user)] ||
                                                                        user.thumbnail_url;
                                                                    return offlineAvatar ? (
                                                                        <SevenTvAvatar
                                                                            cosmeticsId={sevenTvIdForStream(user)}
                                                                            px={40}
                                                                            motion="hover"
                                                                            // The card's hover overlay covers the picture and
                                                                            // takes the pointer, so the card's hover moves it.
                                                                            hoverScope="[data-avatar-key]"
                                                                            loading="lazy"
                                                                            src={offlineAvatar}
                                                                            alt={user.user_name}
                                                                            className="w-full h-full object-cover"
                                                                        />
                                                                    ) : (
                                                                        <User size={14} className="text-textSecondary" />
                                                                    );
                                                                })()}
                                                            </div>
                                                            <div className="flex-1 min-w-0 transition-opacity duration-200">
                                                                <h4 className="text-sm font-semibold text-textPrimary truncate transition-colors">
                                                                    {user.user_name}
                                                                </h4>
                                                                {/* The platform, as the live cards show it: a bare mark at
                                                                    the end of the line, only while the list mixes platforms. */}
                                                                <div className="flex items-center justify-between gap-1">
                                                                    <p className="text-[10px] text-textSecondary truncate">
                                                                        {lastLiveLabel(lastOnline)}
                                                                    </p>
                                                                    {(offlineStreak > 0 || isUnifiedView) && (
                                                                        <div className="flex items-center gap-1.5 shrink-0">
                                                                            {offlineStreak > 0 && (
                                                                                <span
                                                                                    className="inline-flex shrink-0 items-center gap-0.5 text-[10px] font-semibold tabular-nums text-[#fcd34d] [html[data-theme-tone=light]_&]:text-[#92400e]"
                                                                                    role="img"
                                                                                    aria-label={`Watch streak: ${offlineStreak} ${offlineStreak === 1 ? 'stream' : 'streams'}`}
                                                                                >
                                                                                    <Flame size={10} className="stroke-[2.5]" aria-hidden />
                                                                                    {offlineStreak}
                                                                                </span>
                                                                            )}
                                                                            {isUnifiedView && (
                                                                                <Tooltip content={providerLabel(streamProvider(user))} side="top">
                                                                                    <span className="flex flex-shrink-0 items-center opacity-80">
                                                                                        <ProviderLogo provider={streamProvider(user)} size={11} />
                                                                                    </span>
                                                                                </Tooltip>
                                                                            )}
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        </div>

                                                        {/* Favourite, on the offline card too. Unlike the actions
                                                            below this is NOT Twitch-only: favouriting works on every
                                                            platform, and a channel found while it is offline (a search
                                                            result, or one already in this roster) is exactly the kind
                                                            you want to be told about when it comes back. Sits above the
                                                            hover overlay so it stays clickable. */}
                                                        <Tooltip content={offlineIsFavorite ? 'Remove from favorites' : 'Add to favorites'} side="top">
                                                            <button
                                                                onClick={(e) => { void handleFavoriteClick(e, user); }}
                                                                // glass-exempt: an icon button over the card art, with no surface of its own.
                                                                className="absolute top-1 right-1 z-20 p-1 flex items-center justify-center bg-transparent transition-transform duration-300 hover:scale-110 active:scale-95"
                                                            >
                                                                <Heart
                                                                    size={14}
                                                                    fill={offlineIsFavorite ? "url(#glass-heart-fill)" : "none"}
                                                                    stroke={offlineIsFavorite ? "url(#glass-heart-stroke)" : "currentColor"}
                                                                    strokeWidth={offlineIsFavorite ? 1.5 : 2}
                                                                    className={`transition-all duration-300 ${offlineIsFavorite ? 'drop-shadow-[0_4px_8px_color-mix(in_srgb,var(--color-highlight-pink)_50%,transparent)]' : 'text-textSecondary hover:text-textPrimary opacity-0 group-hover:opacity-100'} ${offlineFavoriteId && animatingHearts.has(offlineFavoriteId) ? 'animate-heart-break' : ''}`}
                                                                />
                                                            </button>
                                                        </Tooltip>

                                                        {/* Action Overlay (Optimized - No blur on hidden elements).
                                                            Twitch only: the offline room and the profile modal are
                                                            Twitch-shaped, so neither works for a provider channel.
                                                            Better no action than a broken one. A click anywhere on
                                                            the card opens the channel's offline room (its chat);
                                                            "VOD" opens the room and plays the latest broadcast. */}
                                                        {streamProvider(user) === 'twitch' && (
                                                        <div
                                                            role="button"
                                                            tabIndex={0}
                                                            aria-label={`Open ${user.user_name}'s chat${offlineStreak > 0 ? `, ${offlineStreak}-stream watch streak` : ''}`}
                                                            onClick={() => openOfflineRoom(user)}
                                                            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openOfflineRoom(user); } }}
                                                            className="absolute inset-0 bg-[#0c0c0d]/90 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-all duration-200 flex items-center justify-center gap-2 z-10 cursor-pointer"
                                                        >
                                                            <button
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    openOfflineRoom(user);
                                                                }}
                                                                // no-live-blur on all three: the overlay under them is 90% opaque,
                                                                // so their blur draws nothing and costs a layer per card.
                                                                className="no-live-blur px-3 py-1.5 rounded-lg glass-button text-[12px] font-bold text-white hover:bg-white/20 transition-all border border-transparent shadow-lg flex items-center gap-1.5"
                                                            >
                                                                <MessageSquare size={14} strokeWidth={2.5} />
                                                                <span>Chat</span>
                                                            </button>
                                                            <Tooltip content="Watch the latest broadcast" side="top">
                                                                <button
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        openOfflineRoom(user, true);
                                                                    }}
                                                                    className="no-live-blur px-2.5 py-1.5 rounded-lg glass-button text-[12px] font-bold text-textSecondary hover:text-textPrimary hover:bg-white/20 transition-all border border-transparent shadow-lg flex items-center gap-1.5"
                                                                >
                                                                    <Play size={14} strokeWidth={2.5} />
                                                                    <span>VOD</span>
                                                                </button>
                                                            </Tooltip>

                                                            <Tooltip content="Profile" side="top">
                                                                <button
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        setProfileModalUser(user);
                                                                    }}
                                                                    className="no-live-blur p-[7px] rounded-lg glass-button text-textSecondary hover:text-textPrimary hover:bg-white/20 transition-all border border-transparent shadow-lg"
                                                                >
                                                                    <User size={14} strokeWidth={2.5} />
                                                                </button>
                                                            </Tooltip>
                                                        </div>
                                                        )}
                                                    </div>
                                                );
    };

    // How many live channels the Following tab holds for the CURRENT platform.
    const followingCount = isProviderView
        ? providerFollowedLive.length
        : isUnifiedView
            ? followedStreams.length + providerFollowedLive.length
            : followedStreams.length;

    const offlineSearchResults = activeTab === 'search' ? searchResults.filter(s => s.viewer_count === 0 && !s.is_live) : [];

    // The live list is the server-side tag-filtered set when tags are selected,
    // otherwise the Helix category list. Tag matching is done server-side; the
    // search box only picks tags (it doesn't fuzzy-filter the visible streams).
    const tagMode = selectedCategoryTags.length > 0;
    const baseLiveStreams = tagMode ? tagList.streams : categoryStreams;
    // "Tags on these streams" for the search's empty Tags box: the rows this
    // tab already loaded, no request (SN-298).
    const searchTagsOnScreen = useMemo(
        () => tagsOnScreen(activeTab === 'category' ? baseLiveStreams : displayStreams, 8),
        [activeTab, baseLiveStreams, displayStreams],
    );

    // The offline roster: Twitch's own list, followed channels on the other
    // platforms that aren't live, and favourites live nowhere, each channel
    // once. Built in Rust (`following.offline`); this view keeps its platform.
    const offlineChannels = useMemo(() => following.offline.filter(inScope), [following, inScope]);
    const sortedOfflineChannels = useMemo(() => {
        void favoriteVersion;
        // Precompute timestamps once instead of calling new Date() O(N log N) times per render.
        const tsById = new Map<string, number>();
        for (const u of offlineChannels) {
            const iso = offlineLastBroadcasts[u.id];
            tsById.set(u.id, iso ? Date.parse(iso) || 0 : 0);
        }
        return [...offlineChannels].sort((a, b) => {
            const favA = isFavoriteNow(favoriteRefOf(a)) ? 1 : 0;
            const favB = isFavoriteNow(favoriteRefOf(b)) ? 1 : 0;
            if (favA !== favB) return favB - favA;
            return (tsById.get(b.id) ?? 0) - (tsById.get(a.id) ?? 0);
        });
    }, [offlineChannels, offlineLastBroadcasts, favoriteVersion]);

    // Rows the Favourites section will draw. Load-bearing in the empty-state test
    // further down, not just for rendering: favourites are SUBTRACTED from
    // `displayStreams`, so without counting them there, favouriting every live
    // channel emptied `displayStreams`, hit the "No Live Streams" branch, and
    // took the whole Favourites section down with it.
    // Scoped to the Following tab, or a live favourite would suppress the empty
    // state on Discover, where the section does not render at all.
    // Tabs that show the Favourites shelf. Following AND Discover: favouriting
    // is a browsing action, and Discover is where you meet a channel in the
    // first place. It is also the only one of the two a signed-out user can
    // reach at all - Following is a login wall for Twitch and a "Not Connected"
    // wall for every provider - which is exactly the case favourites exist for.
    const favoritesTab = activeTab === 'following' || activeTab === 'recommended';
    const favoritesSectionCount = favoritesTab ? liveFavorites.length : 0;

    // Both grids: the main list and the category-detail list.
    const avatarCandidates = useMemo(
        () => [...displayStreams, ...liveFavorites, ...baseLiveStreams, ...offlineChannels],
        [displayStreams, liveFavorites, baseLiveStreams, offlineChannels],
    );
    // Only the cards actually on screen get resolved. A YouTube avatar costs a
    // channel lookup each, and a large subscription list would otherwise fire
    // hundreds of requests for rows the user never scrolls to.
    const visibleAvatarKeys = useVisibleAvatarKeys([avatarCandidates]);
    const avatarTargets = useMemo(
        () => avatarCandidates.filter((s) => visibleAvatarKeys.has(streamKey(s))),
        [avatarCandidates, visibleAvatarKeys],
    );
    const cardAvatars = useStreamAvatars(avatarTargets);

    const toggleCategoryTag = (label: string) => {
        setHomeCategoryTags(selectedCategoryKey, toggleTag(selectedCategoryTags, label));
    };

    const toggleFavoriteCategory = (e: React.MouseEvent, game: TwitchCategory, favorite: boolean) => {
        e.stopPropagation();
        invoke('set_favorite_category', {
            category: { id: game.id, name: game.name, box_art_url: game.box_art_url },
            favorite,
        }).catch((err) => Logger.warn('[Home] Could not change the favorite category:', err));
    };

    const renderCategoryCard = (game: TwitchCategory, keyPrefix = '') => {
        const dropsCampaign = dropsGameIds.get(game.id);
        const hasDrops = !!dropsCampaign;
        const isFavoriteCategory = favoriteCategoryIds.has(game.id);

        return (
            <div
                key={keyPrefix + game.id}
                className={`glass-panel media-card cursor-pointer hover:bg-glass-hover transition-all duration-200 group overflow-hidden relative ${isOverlayMode ? '!bg-black/40 !border-white/5' : ''} ${hasDrops ? 'ring-2 ring-accent shadow-accent/40' : ''}`}
                style={hasDrops ? { boxShadow: '0 0 15px var(--color-accent-muted)' } : undefined}
                onClick={() => handleCategoryClick(game)}
            >
                <div className="relative overflow-hidden">
                    <img
                        loading="lazy"
                        src={getGameBoxArt(game.box_art_url)}
                        alt={game.name}
                        className="w-full aspect-[3/4] object-cover group-hover:scale-105 transition-transform duration-200"
                    />
                    {hasDrops && (
                        <div className="absolute inset-0 bg-gradient-to-t from-accent/40 via-transparent to-accent/20 pointer-events-none" />
                    )}
                    {hasDrops && (
                        <div className="absolute top-2 left-2 z-10">
                            <CardChip kind="drops" size="lg">
                                <Package size={14} className="drop-shadow-lg" />
                                <span>DROPS</span>
                            </CardChip>
                        </div>
                    )}
                    {hasDrops && externalDropsProvider && (
                        <Tooltip content={activeAutomationIds.has(dropsCampaign.id) ? `Click to stop automation ${dropsCampaign.name}` : `Start automation ${dropsCampaign.name}`} side="top">
                        <button
                            onClick={(e) => handleToggleAutomation(e, dropsCampaign)}
                            className={`absolute bottom-2 right-2 left-2 flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-md text-xs font-semibold transition-all duration-300 glass-button ${activeAutomationIds.has(dropsCampaign.id)
                                ? '!bg-success/20 text-success border-success/30 !shadow-[0_2px_10px_color-mix(in_srgb,var(--color-success)_30%,transparent),inset_0_1px_rgba(255,255,255,0.2)] ring-1 ring-success/20 hover:!bg-error/30 hover:text-error hover:border-error/30 hover:ring-error/30 hover:!shadow-[0_2px_10px_color-mix(in_srgb,var(--color-error)_30%,transparent),inset_0_1px_rgba(255,255,255,0.2)]'
                                : '!bg-accent/30 text-white border-accent/40 !shadow-[0_2px_10px_rgba(var(--color-accent-rgb),0.4),inset_0_1px_rgba(255,255,255,0.2)] ring-1 ring-accent/20 hover:!bg-accent/50 hover:scale-[1.02]'
                                }`}
                        >
                            {activeAutomationIds.has(dropsCampaign.id) ? (
                                <>
                                    <Pickaxe size={14} className="animate-pulse sn-decor" />
                                    <span>Automation</span>
                                </>
                            ) : (
                                <>
                                    <Pickaxe size={14} />
                                    <span>Collect Drops</span>
                                </>
                            )}
                        </button>
                        </Tooltip>
                    )}
                </div>
                <div className="p-2">
                    <Tooltip content={game.name} side="bottom"><h3 className="text-textPrimary font-medium text-sm line-clamp-2 group-hover:text-accent transition-colors">
                        {game.name}
                    </h3></Tooltip>
                    {/* Viewers, and the favorite heart at the row's end: on the
                        card, never over the artwork, like the stream cards. */}
                    <div className="mt-0.5 flex items-center justify-between gap-1">
                        <span className="text-textSecondary text-xs truncate">
                            {game.viewer_count != null ? `${game.viewer_count.toLocaleString()} viewers` : ''}
                        </span>
                        <Tooltip content={isFavoriteCategory ? 'Remove from favorites' : 'Add to favorites'} side="top">
                            <button
                                type="button"
                                onClick={(e) => toggleFavoriteCategory(e, game, !isFavoriteCategory)}
                                aria-label={isFavoriteCategory ? `Remove ${game.name} from favorites` : `Add ${game.name} to favorites`}
                                aria-pressed={isFavoriteCategory}
                                className="-m-1 flex flex-shrink-0 items-center justify-center bg-transparent p-1 transition-transform duration-300 hover:scale-110 active:scale-95"
                            >
                                <Heart
                                    size={14}
                                    fill={isFavoriteCategory ? 'url(#glass-heart-fill)' : 'none'}
                                    stroke={isFavoriteCategory ? 'url(#glass-heart-stroke)' : 'currentColor'}
                                    strokeWidth={isFavoriteCategory ? 1.5 : 2}
                                    className={`transition-all duration-300 ${isFavoriteCategory ? 'drop-shadow-[0_4px_8px_color-mix(in_srgb,var(--color-highlight-pink)_50%,transparent)]' : 'text-textSecondary hover:text-textPrimary opacity-0 group-hover:opacity-100 focus-visible:opacity-100'}`}
                                />
                            </button>
                        </Tooltip>
                    </div>
                </div>
            </div>
        );
    };

    const hasCategoryDrops = activeTab === 'category' && selectedCategory && (!!(
        (selectedCategory.id && dropsGameIds.has(selectedCategory.id)) ||
        (selectedCategory.name && dropsGameNames.has(selectedCategory.name.toLowerCase()))
    ));

    // The category page's own favorite: the same star the tiles set. A page
    // opened by name alone (the badge overlay) has its id once the details load.
    // A page with no name yet (a link before its answer) has no favorite and no
    // share: both name the category, and there is nothing to name.
    const categoryPageFavorite: TwitchCategory | null =
        activeTab === 'category' && selectedCategory && (selectedCategory.id || categoryDetails?.id) && (selectedCategory.name || categoryDetails?.name)
            ? {
                id: selectedCategory.id || categoryDetails?.id || '',
                name: selectedCategory.name || categoryDetails?.name || '',
                box_art_url: selectedCategory.box_art_url || categoryDetails?.boxArtUrl || '',
            }
            : null;
    const isCategoryPageFavorite = !!categoryPageFavorite && favoriteCategoryIds.has(categoryPageFavorite.id);

    // A nameless category whose answer failed or never existed: one line in the
    // title slot, never a blank page. While Try again is in flight the failed
    // line stays up, so the button keeps its place instead of swapping to the
    // skeleton under the pointer.
    const categoryRetrying = !!selectedCategory && retryingCategoryId === selectedCategory.id;
    const categoryProblem: 'failed' | 'missing' | null =
        activeTab === 'category' && categoryNameless
            ? linkedCategory?.state === 'missing'
                ? 'missing'
                : linkedCategory?.state === 'failed' || categoryRetrying
                    ? 'failed'
                    : null
            : null;
    // The header's art, tags and description show their skeletons while the
    // details load, and also while the name that the details wait for is on its
    // way; a problem line replaces them all.
    const detailsPending = (isLoadingCategoryDetails || categoryNameless) && !categoryProblem;
    const handleRetryCategory = () => {
        if (!selectedCategory?.id || categoryRetrying) return;
        const id = selectedCategory.id;
        setRetryingCategoryId(id);
        void resolveLinkedCategory(id, { retry: true })
            .then((record) => {
                if (record.state === 'found' && record.category) {
                    useAppStore.getState().fillLinkedCategory(id, record.category);
                }
            })
            .finally(() => setRetryingCategoryId((current) => (current === id ? null : current)));
    };

    // Copies the category's streamnook.app link. copyCategoryShareLink catches
    // a failed share in one place and never rejects, so this has nothing to
    // catch; the label shows only when both the link and the copy succeeded.
    const handleShareCategory = async () => {
        if (!categoryPageFavorite) return;
        const copied = await copyCategoryShareLink(
            { id: categoryPageFavorite.id, name: categoryPageFavorite.name },
            (text) => navigator.clipboard.writeText(text),
        );
        if (!copied || !isMountedRef.current) return;
        setCategoryShareCopied(true);
        if (categoryShareTimerRef.current !== null) window.clearTimeout(categoryShareTimerRef.current);
        categoryShareTimerRef.current = window.setTimeout(() => {
            categoryShareTimerRef.current = null;
            setCategoryShareCopied(false);
        }, 1100);
    };

    const openCardChannel = (userId: string, userLogin: string, userName: string, gameName?: string) => {
        if (!userId && !userLogin) return;
        useAppStore.getState().openStreamerMedia({
            id: '',
            user_id: userId,
            user_login: userLogin || userName.toLowerCase(),
            user_name: userName,
            game_name: gameName ?? '',
            title: '',
            viewer_count: 0,
            started_at: '',
            thumbnail_url: '',
        });
    };

    const renderClipCard = (clip: TwitchClip) => (
        <MediaCard
            key={clip.id}
            kind="clip"
            title={clip.title}
            thumbnailUrl={clip.thumbnail_url || VOD_FALLBACK_THUMB}
            durationLabel={`${clip.duration.toFixed(1)}s`}
            viewCount={clip.view_count}
            channel={{ name: clip.broadcaster_name }}
            onChannelClick={
                clip.broadcaster_id || clip.broadcaster_login
                    ? () => openCardChannel(clip.broadcaster_id, clip.broadcaster_login ?? clip.broadcaster_name.toLowerCase(), clip.broadcaster_name, clip.game_name || selectedCategory?.name)
                    : undefined
            }
            trailing={formatCardDate(clip.created_at)}
            category={clip.game_name || selectedCategory?.name}
            note={`Clipped by ${clip.creator_name}`}
            className={isOverlayMode ? '!bg-black/40 !border-white/5' : ''}
            onClick={() => {
                setHomeCategoryTab('clips');
                playMedia('clip', clip.url, { ...clip, clip_source: clipSourceOf(clip) });
            }}
        />
    );

    const renderVideoCard = (video: TwitchVideo) => (
        <MediaCard
            key={video.id}
            kind={mediaKindOfVideo(video.type)}
            title={video.title}
            thumbnailUrl={vodThumbUrl(video.thumbnail_url)}
            durationLabel={videoDurationLabel(video)}
            viewCount={video.view_count}
            progress={video.progress}
            lengthSeconds={video.length_seconds}
            status={video.status}
            channel={{ name: video.user_name }}
            onChannelClick={
                video.user_id || video.user_login
                    ? () => openCardChannel(video.user_id, video.user_login, video.user_name, video.game_name || selectedCategory?.name)
                    : undefined
            }
            trailing={formatCardDate(video.created_at)}
            category={video.game_name || selectedCategory?.name}
            className={isOverlayMode ? '!bg-black/40 !border-white/5' : ''}
            onClick={() => {
                setHomeCategoryTab('videos');
                playMedia('video', video.url, video);
            }}
        />
    );

    // The title bar's slot for the tab strip. Looked up in an effect, not during
    // render: App renders TitleBar before Home, but nothing is in the DOM until
    // the whole tree commits, so a render-time getElementById would always miss
    // on the first pass. Null on mobile, where there is no title bar and the
    // strip keeps floating over the grid as before.
    const [navSlot, setNavSlot] = useState<HTMLElement | null>(null);
    useEffect(() => {
        setNavSlot(IS_MOBILE ? null : document.getElementById('sn-nav-slot'));
    }, []);

    // How dense the tabs draw so the strip fits between the title bar's two
    // icon clusters in one row: full, then tighter with no count, then icons
    // named by their tooltips.
    const [navStrip, setNavStrip] = useState<HTMLDivElement | null>(null);
    const navStripRef = useCallback((el: HTMLDivElement | null) => {
        searchBarRef.current = el;
        setNavStrip(el);
    }, []);
    const navDensity = useTitleBarNavDensity(navSlot, navStrip);
    const navIcons = navDensity === 2;
    const tabPad = navDensity === 0 ? 'px-3' : 'px-2';

    // The floating nav and the padding that clears it must agree: the category
    // drill-down hides the nav, and a fixed inset there would leave a gap with
    // nothing in it.
    const showTopNav = !(activeTab === 'category' && selectedCategory);
    const nookStageShown = useNookStageShownValue();
    const nookPeekMode = useNookPeekMode();

    return (
        // `relative` so the nav below can position against Home rather than
        // against whatever ancestor happens to be positioned.
        <div className="relative flex flex-col h-full">
            {/* Global SVG Definitions for Liquid Glass Heart */}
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

            {/* Top Navigation Frame - Always Center Navigation */}
            {showTopNav && ((node: React.ReactNode) => (
                // Portaled into the title bar when there is one. The strip owns
                // Home's selection, search, counts and history, so moving the JSX
                // would mean lifting all of that into a store; this leaves every
                // line where it is and only changes where the DOM lands. Its two
                // wrappers go `display: contents` so the pill drops straight into
                // the bar's flex row with no layout of its own.
                navSlot ? createPortal(node, navSlot) : node
            ))(
                /* Out of flow entirely. In flow it reserved a page-wide band of
                   empty height above the grid, and removing that band's paint
                   changed almost nothing because it was already the page colour
                   — the band WAS the height.
                   `pointer-events-none` with the panel re-enabling them is
                   the standard trick for this: the bounds are
                   full width and invisible, so without it they would swallow
                   every click in the top of the grid. */
                <div className={navSlot ? 'contents' : 'pointer-events-none absolute inset-x-0 top-0 z-30 flex flex-col box-border overflow-hidden'}>
                    {/* Mobile: pad past the status bar (targetSdk 36 forces edge-to-edge,
                        so without this the clock sits on top of the tabs), and let the
                        row scroll horizontally instead of clipping — at 360px the
                        desktop row runs off the right edge and the last tab is
                        unreachable. justify-start on mobile so scrolling starts at the
                        first tab rather than mid-row. */}
                    {/* The row paints nothing of its own any more: no edge-to-edge
                        rule, no plate, no full-width backdrop filter. Only the
                        `glass-panel` inside it is visible, so the navigation reads
                        as an object floating on the page rather than a toolbar
                        bolted across it — the same move a centred floating
                        toolbar makes rather
                        than a bar the width of the window.
                        Still a row in normal flow, so it reserves its own height
                        and nothing scrolls underneath it; only the paint is gone.
                        Losing the full-width `backdrop-blur-md` is a real saving
                        too — that was a window-wide compositing layer sampling a
                        backdrop that barely varied. */}
                    <div
                        className={navSlot ? 'contents' : `flex gap-3 relative z-30 px-4 py-3.5 min-h-[48px] items-center ${
                            IS_MOBILE ? 'justify-start overflow-x-auto' : 'justify-center'
                        }`}
                        style={IS_MOBILE ? { paddingTop: 'calc(0.625rem + var(--sn-safe-top))' } : undefined}
                    >
                    <div ref={navStripRef} // The strip wears the glaze across its whole length, and
                        // the selected tab is the darker pill set into it.
                        // `--frosted`: this floats over the grid, and clear glass
                        // lets bright artwork wash straight through the labels.
                        // The glaze is a capsule, like everything else in this
                        // row (both title-bar icon clusters, the platform pill),
                        // which matters most when a notification fills the
                        // strip: two different corner radii on the same box
                        // leave the strip's corners peeking out from behind it.
                        // The notification finds this strip by `data-nav-strip`.
                        data-nav-strip
                        className="pointer-events-auto relative flex items-center chrome-glaze chrome-glaze--frosted px-1.5 py-1">
                        {/* Where the notification trigger lands when this strip is on
                            screen. A slot rather than the control itself, because the
                            notifications live in DynamicIsland and putting them here
                            would mean lifting all of that state somewhere both places
                            could reach.

                            Joined INTO the strip rather than floating beside it: with
                            a nav present, a lone pill 8px to its left reads as a stray
                            object, and this is the element the notification expands to
                            fill. The same reason it sits at the left end, mirroring the
                            search at the right, which expands the same way.

                            Only when the strip is in the title bar. On a phone, and in
                            any view where this strip is not rendered at all, the
                            trigger goes back to being its own glazed pill. */}
                        {navSlot && (
                            <>
                                <div id="sn-island-slot-inline" className="flex items-center" />
                                <span className="mx-1.5 h-4 w-px bg-borderSubtle" aria-hidden />
                            </>
                        )}
                        {/* Navigation buttons - fade out when search is expanded */}
                        <LayoutGroup>
                        <div className={`flex items-center gap-1 transition-opacity duration-300 ${isSearchExpanded ? 'opacity-0' : 'opacity-100'}`}>
                            {/* Both are multi-window features. MultiNook tiles several
                                players at once and MultiChat spawns a popout, and
                                WebviewWindow.create() throws on mobile, so on a phone
                                these are dead buttons taking scarce header width. */}
                            {/* MultiNook and MultiChat used to sit here. They are window
                                actions, not pages, and this strip unmounts on a category
                                drill-down and is gone entirely while watching — so from
                                here they were unreachable most of the time. They live in
                                the title bar now, which is mounted in every view. */}
                            {/* Kept while Twitch is owed a new sign-in, so looking for
                                your follows finds the wall that says why they went. */}
                            {(isAuthenticated || twitchSignInReason) && (
                                <Tooltip content={t('home-tab-following')} delay={200} disabled={!navIcons}>
                                <button
                                    aria-label={navIcons ? t('home-tab-following') : undefined}
                                    onClick={() => { useAppStore.getState().forgetTagForward(); setActiveTab('following'); setIsSearchExpanded(false); }}
                                    className={`group relative ${tabPad} py-1 text-sm font-medium rounded-lg transition-colors duration-300 whitespace-nowrap ${activeTab === 'following'
                                        ? 'text-textPrimary'
                                        : 'text-textSecondary hover:text-textPrimary'
                                        }`}
                                >
                                    {activeTab === 'following' && (
                                        <motion.div
                                            layoutId="homeTabHighlight"
                                            className="absolute inset-0 glaze-selected"
                                            transition={{ type: "spring", stiffness: 350, damping: 30 }}
                                        />
                                    )}
                                    <span className={`relative z-10 flex items-center transition-all duration-300 ${activeTab !== 'following' ? 'group-hover:drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]' : ''}`}>
                                        {navIcons ? <Users size={16} className="my-0.5" /> : t('home-tab-following')}
                                        {navDensity === 0 && followingCount > 0 && (
                                            <span className="ml-1.5 text-xs opacity-80">
                                                {followingCount}
                                            </span>
                                        )}
                                    </span>
                                </button>
                                </Tooltip>
                            )}
                            <Tooltip content={t('home-tab-discover')} delay={200} disabled={!navIcons}>
                            <button
                                aria-label={navIcons ? t('home-tab-discover') : undefined}
                                onClick={() => { useAppStore.getState().forgetTagForward(); setActiveTab('recommended'); setIsSearchExpanded(false); }}
                                className={`group relative ${tabPad} py-1 text-sm font-medium rounded-lg transition-colors duration-300 whitespace-nowrap ${activeTab === 'recommended'
                                    ? 'text-textPrimary'
                                    : 'text-textSecondary hover:text-textPrimary'
                                    }`}
                            >
                                {activeTab === 'recommended' && (
                                    <motion.div
                                        layoutId="homeTabHighlight"
                                        className="absolute inset-0 glaze-selected"
                                        transition={{ type: "spring", stiffness: 350, damping: 30 }}
                                    />
                                )}
                                <span className={`relative z-10 inline-block transition-all duration-300 ${activeTab !== 'recommended' ? 'group-hover:drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]' : ''}`}>{navIcons ? <Compass size={16} className="my-0.5" /> : t('home-tab-discover')}</span>
                            </button>
                            </Tooltip>
                            {showsCategoriesTab && (
                            <Tooltip content={t('home-tab-categories')} delay={200} disabled={!navIcons}>
                            <button
                                aria-label={navIcons ? t('home-tab-categories') : undefined}
                                onClick={handleBrowseClick}
                                className={`group relative ${tabPad} py-1 text-sm font-medium rounded-lg transition-colors duration-300 whitespace-nowrap ${activeTab === 'browse'
                                    ? 'text-textPrimary'
                                    : 'text-textSecondary hover:text-textPrimary'
                                    }`}
                            >
                                {activeTab === 'browse' && (
                                    <motion.div
                                        layoutId="homeTabHighlight"
                                        className="absolute inset-0 glaze-selected"
                                        transition={{ type: "spring", stiffness: 350, damping: 30 }}
                                    />
                                )}
                                <span className={`relative z-10 inline-block transition-all duration-300 ${activeTab !== 'browse' ? 'group-hover:drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]' : ''}`}>{navIcons ? <LayoutGrid size={16} className="my-0.5" /> : t('home-tab-categories')}</span>
                            </button>
                            </Tooltip>
                            )}
                            {(searchResults.length > 0 || categorySearchResults.length > 0) && (
                                <Tooltip content={t('home-tab-results')} delay={200} disabled={!navIcons}>
                                <button
                                    aria-label={navIcons ? t('home-tab-results') : undefined}
                                    onClick={() => { useAppStore.getState().forgetTagForward(); setActiveTab('search'); }}
                                    className={`group relative ${tabPad} py-1 text-sm font-medium rounded-lg transition-colors duration-300 whitespace-nowrap ${activeTab === 'search'
                                        ? 'text-textPrimary'
                                        : 'text-textSecondary hover:text-textPrimary'
                                        }`}
                                >
                                    {activeTab === 'search' && (
                                        <motion.div
                                            layoutId="homeTabHighlight"
                                            className="absolute inset-0 glaze-selected"
                                            transition={{ type: "spring", stiffness: 350, damping: 30 }}
                                        />
                                    )}
                                    <span className={`relative z-10 flex items-center transition-all duration-300 ${activeTab !== 'search' ? 'group-hover:drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]' : ''}`}>
                                        {navIcons ? <List size={16} className="my-0.5" /> : t('home-tab-results')}
                                        <span className="ml-1 text-xs opacity-80">{searchMode === 'categories' ? categorySearchResults.length : searchResults.length}</span>
                                    </span>
                                </button>
                                </Tooltip>
                            )}
                            <div className="border-l border-borderSubtle h-6 ml-1" />
                            {/* Search button - opens search */}
                            <Tooltip content="Search channels" side="top">
                            <button
                                onClick={() => setIsSearchExpanded(true)}
                                className="p-1.5 text-textSecondary hover:text-textPrimary rounded-lg transition-all ml-0.5"
                            >
                                <Search size={16} />
                            </button>
                            </Tooltip>
                            {nookStageShown && (
                                <Tooltip content={nookPeekMode === 'manual' ? 'Return to streams' : 'Enjoy the scene'} side="top">
                                <button
                                    data-nook-peek-toggle=""
                                    aria-label={nookPeekMode === 'manual' ? 'Return to streams' : 'Enjoy the scene'}
                                    aria-pressed={nookPeekMode === 'manual'}
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        toggleNookPeek();
                                    }}
                                    className={`p-1.5 rounded-lg transition-all ${
                                        nookPeekMode === 'manual'
                                            ? 'text-accent bg-accent/15'
                                            : 'text-textSecondary hover:text-textPrimary'
                                    }`}
                                >
                                    <Snowflake size={16} />
                                </button>
                                </Tooltip>
                            )}
                        </div>
                        </LayoutGroup>

                        {/* Search overlay - expands from right to cover buttons */}
                        <motion.div
                            initial={false}
                            animate={{ 
                                clipPath: isSearchExpanded 
                                    ? 'inset(0% 0% 0% 0% round 12px)' 
                                    : 'inset(0% 0% 0% 100% round 12px)',
                                opacity: isSearchExpanded ? 1 : 0
                            }}
                            transition={{ type: "spring", stiffness: 350, damping: 30 }}
                            className="absolute -inset-[1px] flex items-center glass-input !rounded-xl z-20"
                            style={{ pointerEvents: isSearchExpanded ? 'auto' : 'none' }}
                        >
                            {/* Which platforms All searches and suggests from. */}
                            {isUnifiedView && (
                                <div className="absolute inset-y-0 left-1.5 z-10 flex items-center">
                                    <PlatformStackPicker onChange={onSuggestPlatformsChange} />
                                </div>
                            )}
                            <input
                                ref={searchInputRef}
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                onKeyDown={handleSearchKeyPress}
                                placeholder={shownSearchMode === 'tags' ? TAG_COPY.searchTags : undefined}
                                onFocus={() => setHistoryOpen(true)}
                                onBlur={() => {
                                    // Item clicks use onMouseDown + preventDefault, so blur only
                                    // fires when focus really leaves the search — safe to close.
                                    setHistoryOpen(false);
                                    if (!searchQuery.trim()) {
                                        setIsSearchExpanded(false);
                                    }
                                }}
                                className={`flex-1 bg-transparent text-center text-white text-sm ${isUnifiedView ? 'px-24' : 'px-10'} py-1.5 focus:outline-none h-full w-full`}
                            />

                            {/* Close button - ONLY visible when text exists */}
                            <AnimatePresence>
                            {searchQuery.trim() && (
                                <motion.div
                                    initial={{ opacity: 0, scale: 0.8 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    exit={{ opacity: 0, scale: 0.8 }}
                                    transition={{ duration: 0.15 }}
                                    className="absolute right-1.5"
                                >
                                    <Tooltip content="Close Search" side="top">
                                    <button
                                        onClick={() => {
                                            setIsSearchExpanded(false);
                                            setSearchQuery('');
                                            setSearchResults([]);
                                            setCategorySearchResults([]);
                                            if (activeTab === 'search') {
                                                setActiveTab(isAuthenticated ? 'following' : 'recommended');
                                            }
                                        }}
                                        disabled={isSearching}
                                        className={`p-1.5 rounded-full transition-all text-white/60 hover:text-textPrimary hover:bg-white/10 ${isSearching ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
                                    >
                                        <X size={16} />
                                    </button>
                                    </Tooltip>
                                </motion.div>
                            )}
                            </AnimatePresence>
                        </motion.div>

                        {/* Recent searches — shown under the bar while it's focused. Filters
                            live as you type; each entry replays its own streamer/category mode.
                            Portaled to <body> (the nav frame clips overflow). No AnimatePresence
                            wrapper: it filters out portal nodes (not valid elements), so wrapping
                            one renders nothing — the motion.div still animates in on its own. */}
                        {isSearchExpanded && historyOpen && historyRect && (() => {
                            const ql = searchQuery.trim().toLowerCase();
                            // Tags mode with text: Rust's tag matches. With an empty box:
                            // the recents, then "Tags on these streams". The pill row
                            // always shows, so the dropdown opens on focus.
                            const tagsMode = shownSearchMode === 'tags';
                            const typingTags = tagsMode && ql !== '';
                            const items = typingTags ? [] : recentSearches.filter((r) => !ql || r.query.toLowerCase().includes(ql));
                            return createPortal(
                                <motion.div
                                    initial={{ opacity: 0, y: -4 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: -4 }}
                                    transition={{ duration: 0.12 }}
                                    style={{ position: 'fixed', top: historyRect.top, left: historyRect.left, width: historyRect.width }}
                                    className="z-[1000] rounded-xl overflow-hidden py-1 shadow-xl border border-borderSubtle bg-glass-base/95 backdrop-blur-md"
                                >
                                    {/* What Enter searches (SN-298). Pressed on mouse down with
                                        preventDefault, so the input keeps focus and its blur never
                                        closes the bar before the press lands. A pick writes only
                                        searchPick: the results tab changes when a search runs. */}
                                    <div data-search-pills className="flex items-center gap-1 px-2 pt-1 pb-1.5">
                                        {SEARCH_PILLS.filter((p) => p.mode !== 'tags' || !isProviderView).map((p) => (
                                            <button
                                                key={p.mode}
                                                type="button"
                                                tabIndex={-1}
                                                aria-pressed={shownSearchMode === p.mode}
                                                onMouseDown={(e) => { e.preventDefault(); setSearchPick(p.mode); }}
                                                className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                                                    shownSearchMode === p.mode
                                                        ? 'bg-accent/15 text-accent ring-1 ring-accent/25'
                                                        : 'text-textSecondary hover:bg-white/5 hover:text-textPrimary'
                                                }`}
                                            >
                                                {p.label}
                                            </button>
                                        ))}
                                        <span
                                            aria-live="polite"
                                            className="ml-auto truncate pr-1 text-[11px] text-textSecondary transition-opacity duration-200"
                                            style={{ opacity: searchHint.shown ? 1 : 0 }}
                                        >
                                            {searchHint.text}
                                        </span>
                                    </div>
                                    {typingTags && (
                                        <TagSuggestionList
                                            heading={`Tags matching "${searchQuery.trim()}"`}
                                            labels={tagSearchView?.labels ?? []}
                                            typed={tagSearchView?.typed ?? null}
                                            failed={!!tagSearchView?.failed}
                                            onPick={openTagFromSearch}
                                        />
                                    )}
                                    {items.length > 0 && (
                                    <>
                                    <div className="flex items-center justify-between px-3 py-1">
                                        <span className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-textSecondary">
                                            <Clock size={11} /> Recent · {scopeLabel}
                                        </span>
                                        <button
                                            onMouseDown={(e) => { e.preventDefault(); setRecentSearches(clearRecentSearches(searchScope)); }}
                                            className="text-[11px] text-textSecondary hover:text-textPrimary transition-colors"
                                        >
                                            Clear
                                        </button>
                                    </div>
                                    {items.map((r) => (
                                        <div
                                            key={`${r.mode}:${r.query}`}
                                            className="group mx-1 flex items-center gap-2 rounded-lg px-2 hover:bg-white/5"
                                        >
                                            <button
                                                onMouseDown={(e) => { e.preventDefault(); handleSearch({ query: r.query, mode: r.mode }); }}
                                                className="flex min-w-0 flex-1 items-center gap-2 py-1.5 text-left text-sm text-textPrimary"
                                            >
                                                {r.mode === 'categories'
                                                    ? <LayoutGrid size={14} className="flex-shrink-0 text-textSecondary" />
                                                    : r.mode === 'tags'
                                                      ? <TagIcon size={14} className="flex-shrink-0 text-textSecondary" />
                                                      : <User size={14} className="flex-shrink-0 text-textSecondary" />}
                                                <span className="truncate">{r.query}</span>
                                                <span className="ml-auto flex-shrink-0 text-[11px] text-textSecondary">
                                                    {r.mode === 'categories' ? 'Category' : r.mode === 'tags' ? 'Tag' : 'Channel'}
                                                </span>
                                            </button>
                                            <button
                                                onMouseDown={(e) => { e.preventDefault(); setRecentSearches(removeRecentSearch(searchScope, r.query, r.mode)); }}
                                                className="flex-shrink-0 rounded p-1 text-textSecondary opacity-0 transition-all hover:text-textPrimary group-hover:opacity-100"
                                                aria-label={`Remove ${r.query}`}
                                            >
                                                <X size={12} />
                                            </button>
                                        </div>
                                    ))}
                                    </>
                                    )}
                                    {tagsMode && !typingTags && (
                                        <TagSuggestionList
                                            heading={TAG_COPY.onScreen}
                                            labels={searchTagsOnScreen}
                                            typed={null}
                                            failed={false}
                                            onPick={openTagFromSearch}
                                        />
                                    )}
                                </motion.div>,
                                document.body,
                            );
                        })()}
                    </div>
                {/* Returning to the stream is the title bar's Home/Return
                    toggle now, so it stays in one place instead of jumping
                    across the window depending on which view you are in. */}
            </div>

        </div>
        )}

            {/* Content */}
            <div
                ref={scrollContainerRef}
                data-home-scroll=""
                // pt-14 is the 16px the grid already had plus the title bar's
                // 40px, which it stopped reserving for anyone when it came out of
                // flow.
                //
                // Padding, deliberately, and on the SCROLLER rather than on the
                // column above it. Padding a scroller moves its content but not
                // its box, which is exactly what is wanted here: the box still
                // starts at the top of the window, so the grid travels UNDER the
                // floating chrome as you scroll, while the first section header
                // starts clear of it instead of being cut in half. Moving this to
                // the column was tried and reverted: it fixes the scrollbar but
                // clips the grid at the bar, and the scroll-under is the effect.
                //
                // The scrollbar is handled separately, by `sn-scroll-under-chrome`
                // in globals.css, because the bar and the content need different
                // geometry and only one thing gives you that.
                //
                // Mobile has no title bar, only the status bar's own inset.
                className={`flex-1 overflow-y-auto p-4 scrollbar-thin relative ${IS_MOBILE ? '' : 'pt-14 sn-scroll-under-chrome'}`}
                style={showTopNav && IS_MOBILE
                    ? { paddingTop: 'calc(1rem + var(--sn-safe-top, 0px))' }
                    : undefined}
            >
                
                {/* FLOATING GLASS PILL HEADER (Only in Category View) */}
                {/* top-14, not top-4: sticky resolves against the scrollport, which
                    starts at the window edge, so a 16px offset would park this row
                    underneath the title bar's clusters. */}
                {activeTab === 'category' && selectedCategory && (
                    <div className="sticky top-14 mt-2 z-30 h-0 overflow-visible flex items-center justify-between w-full pointer-events-none">
                        <div className="flex items-center gap-3 text-textPrimary">
                            {/* No back arrow here any more. Navigation is the
                                title bar's flipper, in one fixed place, rather
                                than a control that moved around the window
                                depending on which view you were in. */}
                            {/* Tiny Category Pill - Dropping in playfully */}
                            <div
                                style={{
                                    opacity: isScrolledPastHero && !categoryNameless ? 1 : 0,
                                    transform: `translateY(${isScrolledPastHero && !categoryNameless ? 0 : 10}px)`,
                                    transition: 'opacity 0.2s ease, transform 0.2s ease',
                                }}
                                className="h-[44px] glass-panel rounded-xl px-4 flex items-center shadow-lg pointer-events-auto bg-background/80 backdrop-blur-md border border-white/5"
                            >
                                <span className="font-bold text-sm truncate max-w-[200px] sm:max-w-[400px]">
                                    {selectedCategory.name}
                                </span>
                            </div>
                        </div>
                        
                    </div>
                )}
                
                {/* NATURAL SCROLLING HERO BANNER */}
                {activeTab === 'category' && selectedCategory && (
                    <>
                    <div ref={heroSentinelRef} className="h-px w-full -mt-px pointer-events-none" aria-hidden="true" />
                    <div 
                        style={{ opacity: isScrolledPastHero ? 0 : 1, transition: 'opacity 0.15s ease' }}
                        className="flex gap-4 sm:gap-6 w-full max-w-[900px] items-start pb-6 mt-2 ml-[56px] relative z-10"
                    >
                        {/* Hero Box Art */}
                        <div className="flex-shrink-0">
                            <div className={`w-[108px] h-[144px] sm:w-[144px] sm:h-[192px] bg-white/5 rounded-xl overflow-hidden shadow-[0_8px_30px_rgba(0,0,0,0.6)] border border-white/10 flex items-center justify-center ${detailsPending && !categoryDetails?.boxArtUrl && !selectedCategory?.box_art_url ? 'animate-pulse' : ''}`}>
                                {(categoryDetails?.boxArtUrl || selectedCategory?.box_art_url) ? (
                                    <img 
                                        src={getGameBoxArt(categoryDetails?.boxArtUrl || selectedCategory.box_art_url)} 
                                        alt={selectedCategory.name}
                                        className={`w-full h-full object-cover transition-opacity duration-300 ${isLoadingCategoryDetails && !categoryDetails?.boxArtUrl ? 'opacity-50' : 'opacity-100'}`}
                                        loading="lazy"
                                    />
                                ) : (
                                    <LayoutGrid size={32} className="text-white/20" />
                                )}
                            </div>
                        </div>
                        
                        {/* Category Metadata Column */}
                        <div className="flex flex-col flex-1 min-w-0 pr-16 mt-1 sm:mt-2 max-w-[600px]">
                            {/* Title & Followers */}
                            {/* One row that never wraps: a long name truncates (the full
                                name is in its tooltip) instead of sending the chips to a
                                second line and pushing everything below down. */}
                            <div className="flex items-center gap-3 mb-2 flex-nowrap">
                                {categoryProblem ? (
                                    <div className="flex items-center gap-3 min-w-0 flex-1">
                                        <p role="status" className="text-lg font-semibold text-textSecondary">
                                            {categoryProblem === 'missing' ? "There's no Twitch category with this id." : "Couldn't load this category"}
                                        </p>
                                        {categoryProblem === 'failed' && (
                                            <button
                                                type="button"
                                                onClick={handleRetryCategory}
                                                aria-disabled={categoryRetrying || undefined}
                                                className="glass-button px-2.5 py-1 shrink-0 text-[11px] font-bold tracking-wide text-textSecondary hover:text-textPrimary active:scale-95"
                                            >
                                                Try again
                                            </button>
                                        )}
                                    </div>
                                ) : categoryNameless ? (
                                    <h1 className="min-w-0 flex-1">
                                        {/* The height of the finished title's line, so nothing moves when the name lands. */}
                                        <span className="block h-8 sm:h-9 w-56 rounded-md bg-white/10 animate-pulse" aria-hidden="true" />
                                        <span className="sr-only">Loading category</span>
                                    </h1>
                                ) : (
                                    <Tooltip content={categoryDetails?.displayName || selectedCategory.name} side="bottom">
                                        <h1 className="min-w-0 flex-1 text-2xl sm:text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-textPrimary to-textSecondary truncate leading-tight">
                                            {categoryDetails?.displayName || selectedCategory.name}
                                        </h1>
                                    </Tooltip>
                                )}
                                {/* Beside the title, ahead of the Followers chip, so
                                    the chip arriving with the details never moves it. */}
                                {categoryPageFavorite && (
                                    <button
                                        type="button"
                                        onClick={(e) => toggleFavoriteCategory(e, categoryPageFavorite, !isCategoryPageFavorite)}
                                        aria-label={`Favorite ${categoryPageFavorite.name}`}
                                        aria-pressed={isCategoryPageFavorite}
                                        className={`glass-button flex items-center gap-1.5 whitespace-nowrap px-2.5 py-1 shrink-0 text-[11px] font-bold tracking-wide hover:text-textPrimary active:scale-95 ${isCategoryPageFavorite ? 'text-textPrimary' : 'text-textSecondary'}`}
                                    >
                                        {/* One word in both states, so the button never
                                            changes width; the heart says which. */}
                                        <Heart
                                            size={12}
                                            fill={isCategoryPageFavorite ? 'url(#glass-heart-fill)' : 'none'}
                                            stroke={isCategoryPageFavorite ? 'url(#glass-heart-stroke)' : 'currentColor'}
                                            strokeWidth={isCategoryPageFavorite ? 1.5 : 2}
                                            className={isCategoryPageFavorite ? 'drop-shadow-[0_2px_6px_color-mix(in_srgb,var(--color-highlight-pink)_50%,transparent)]' : ''}
                                        />
                                        <span>Favorite</span>
                                    </button>
                                )}
                                {/* Beside the heart, so the Followers chip arriving later
                                    never moves it. The words "Link copied!" ride in the
                                    tooltip and a hidden status line, so the button keeps
                                    its width and nothing in the row shifts. */}
                                {categoryPageFavorite && (
                                    <>
                                        <Tooltip content={categoryShareCopied ? 'Link copied!' : 'Copy a link to this category'} side="bottom">
                                            <button
                                                type="button"
                                                onClick={() => { void handleShareCategory(); }}
                                                aria-label="Share category"
                                                className={`glass-button flex items-center gap-1.5 whitespace-nowrap px-2.5 py-1 shrink-0 text-[11px] font-bold tracking-wide hover:text-textPrimary active:scale-95 ${categoryShareCopied ? 'text-success' : 'text-textSecondary'}`}
                                            >
                                                {categoryShareCopied ? <Check size={12} /> : <ShareNetwork size={12} weight="bold" />}
                                                <span>Share</span>
                                            </button>
                                        </Tooltip>
                                        <span role="status" className="sr-only">{categoryShareCopied ? 'Link copied!' : ''}</span>
                                    </>
                                )}
                               {categoryDetails?.followersCount != null && (
                                    <div className="glass-badge flex items-center gap-1.5 whitespace-nowrap !bg-white/5 backdrop-blur-md px-2.5 py-1 shrink-0">
                                        <Users size={12} className="text-accent" />
                                        <span className="text-[11px] font-bold text-textPrimary tracking-wide">
                                            {new Intl.NumberFormat('en-US', { notation: "compact", compactDisplay: "short" }).format(categoryDetails.followersCount)} Followers
                                        </span>
                                    </div>
                                )}
                            </div>
                            
                            {/* Tags */}
                            <div className="flex flex-wrap gap-1.5 mb-3">
                                {hasCategoryDrops && (
                                    <button 
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            if (selectedCategory?.name) {
                                                openDropsWithSearch(selectedCategory.name);
                                            }
                                        }}
                                        className="mr-1 rounded-full hover:brightness-125 hover:scale-105 active:scale-95 transition-all cursor-pointer"
                                    >
                                        <CardChip kind="drops">
                                            <Package size={11} />
                                            <span>DROPS ENABLED</span>
                                        </CardChip>
                                    </button>
                                )}
                                {detailsPending ? (
                                    <>
                                        <div className="h-5 w-16 bg-white/5 rounded-full animate-pulse px-2"></div>
                                        <div className="h-5 w-20 bg-white/5 rounded-full animate-pulse px-2"></div>
                                        <div className="h-5 w-14 bg-white/5 rounded-full animate-pulse px-2"></div>
                                    </>
                                ) : categoryDetails?.tags && categoryDetails.tags.length > 0 ? (
                                    categoryDetails.tags.slice(0, 5).map(tag => (
                                        <span key={tag.id} className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-textSecondary truncate max-w-[150px] shadow-sm tracking-wide">
                                            {tag.localizedName}
                                        </span>
                                    ))
                                ) : null}
                            </div>
                            
                            {/* Description Accordion */}
                            <div className="relative group">
                                {detailsPending ? (
                                     <div className="space-y-2 mt-1 w-full max-w-[400px]">
                                         <div className="h-3 bg-white/10 rounded w-full animate-pulse"></div>
                                         <div className="h-3 bg-white/10 rounded w-5/6 animate-pulse"></div>
                                     </div>
                                ) : categoryDetails?.description ? (
                                    <div className="relative">
                                        <motion.div 
                                            initial={false}
                                            animate={{ height: isDescriptionExpanded ? "auto" : 48 }}
                                            transition={{ duration: 0.25, ease: "easeOut" }}
                                            onAnimationComplete={() => {
                                                if (!isDescriptionExpanded) {
                                                    setIsDescriptionClamped(true);
                                                }
                                            }}
                                            className="overflow-hidden"
                                        >
                                            <p className={`text-[13px] sm:text-[14px] text-textSecondary/90 font-medium leading-[24px] ${isDescriptionClamped ? 'line-clamp-2' : ''}`}>
                                                {categoryDetails.description}
                                            </p>
                                        </motion.div>
                                        {!isDescriptionExpanded && categoryDetails.description.length > 100 && (
                                            <div className="mt-1 flex items-center justify-start pointer-events-none">
                                                <button 
                                                    onClick={(e) => { 
                                                        e.stopPropagation(); 
                                                        setIsDescriptionClamped(false);
                                                        setIsDescriptionExpanded(true); 
                                                    }}
                                                    className="text-[12px] font-bold text-accent hover:text-textPrimary pointer-events-auto transition-colors"
                                                >
                                                    Read More
                                                </button>
                                            </div>
                                        )}
                                        {isDescriptionExpanded && (
                                            <div className="mt-1">
                                                <button 
                                                    onClick={(e) => { e.stopPropagation(); setIsDescriptionExpanded(false); }}
                                                    className="text-[11px] font-bold text-textSecondary hover:text-textPrimary transition-colors"
                                                >
                                                    Show Less
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                ) : (
                                    <p className="text-[13px] text-textSecondary/40 italic">No description available</p>
                                )}
                            </div>
                        </div>
                    </div>
                    </>
                )}

                {/* Only show full LoadingWidget during initial app load, not user-initiated login */}
                {isLoading && !isAuthenticated && !hasInitialized && (
                    <LoadingWidget useFunnyMessages={true} />
                )}

                {/* Platform categories — the same tile grid Twitch gets, so the
                    Categories tab means the same thing on every platform.
                    Picking one drills into its live streams below. */}
                {showsProviderCategories && !isLoadingProvider && providerCategories.length > 0 && (
                    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 2xl:grid-cols-8 gap-3">
                        {providerCategories.map((cat) => (
                            <div
                                key={cat.id || cat.name}
                                className={`glass-panel media-card cursor-pointer hover:bg-glass-hover transition-all duration-200 group overflow-hidden relative ${isOverlayMode ? '!bg-black/40 !border-white/5' : ''}`}
                                onClick={() => setProviderCategory(cat)}
                            >
                                <div className="relative overflow-hidden">
                                    <img
                                        loading="lazy"
                                        src={cat.thumbnail}
                                        alt={cat.name}
                                        className="w-full aspect-[3/4] object-cover group-hover:scale-105 transition-transform duration-200"
                                        onError={(e) => { (e.target as HTMLImageElement).style.visibility = 'hidden'; }}
                                    />
                                </div>
                                <div className="p-2">
                                    <h3 className="text-textPrimary font-medium text-sm line-clamp-1 group-hover:text-accent transition-colors">
                                        {cat.name}
                                    </h3>
                                    <p className="text-textSecondary text-xs mt-0.5">
                                        {formatViewerCount(cat.viewer_count)} viewers
                                    </p>
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {/* Drill-down header: which category the stream grid below is showing. */}
                {isProviderView && activeTab === 'browse' && providerCategory && (
                    <div className="mb-3 flex items-center gap-2">
                        <button
                            onClick={() => navigateBack()}
                            className="glass-button-secondary px-2.5 py-1.5 text-[13px] text-textSecondary hover:text-textPrimary rounded-lg transition-colors"
                        >
                            ← All categories
                        </button>
                        <h2 className="text-textPrimary font-semibold text-[15px]">{providerCategory.name}</h2>
                        {/* Opened from a stream, a category may have no count yet. */}
                        {providerCategory.viewer_count > 0 && (
                            <span className="text-textSecondary text-xs">
                                {providerCategory.viewer_count.toLocaleString()} viewers
                            </span>
                        )}
                    </div>
                )}

                {/* Progressive Scroll Category Profile is now perfectly enclosed within the Top Navigation Frame! */}
                {/* Browse View - Game Categories. Twitch-only: the category grid
                    is built from Helix top-games. With a platform filter active
                    the platform's own category tiles render above instead. */}
                {activeTab === 'browse' && !isProviderView && (
                    <>
                        {/* Favorites first: the categories you hearted, in the
                            order you hearted them, with live counts from Rust. */}
                        {favoriteCategories.length > 0 && (
                            <div className="mb-6 border-b border-borderSubtle/40 pb-4">
                                <h3 className="mb-3 text-sm font-semibold text-textSecondary">Favorites</h3>
                                <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-8 gap-3">
                                    {favoriteCategories.map((game) => renderCategoryCard(game, 'fav-'))}
                                </div>
                            </div>
                        )}
                        {isLoadingGames ? (
                            <div className="relative h-full min-h-[400px] flex items-center justify-center">
                                <LoadingWidget useFunnyMessages={false} message="Loading categories..." fullScreen={false} />
                            </div>
                        ) : topGames.length === 0 ? (
                            <div className="flex items-center justify-center h-full">
                                <div className="text-center glass-panel p-6 max-w-sm">
                                    <h3 className="text-base font-bold text-textPrimary mb-1">No Categories Found</h3>
                                    <p className="text-textSecondary text-sm">Could not load categories.</p>
                                </div>
                            </div>
                        ) : (
                            <>
                                <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-8 gap-3">
                                    {topGames.map(game => renderCategoryCard(game))}
                                </div>
                                {/* Unified view: the other platforms' categories,
                                    kept in their own labelled row rather than
                                    interleaved — a Twitch game id and a Kick
                                    category id are different taxonomies, and
                                    mixing them would make the grid lie about
                                    which one a tile belongs to. */}
                                {isUnifiedView && unifiedCategories.length > 0 && (
                                    <div className="mt-6 border-t border-borderSubtle/40 pt-4">
                                        <h3 className="mb-3 text-sm font-semibold text-textSecondary">
                                            On other platforms
                                        </h3>
                                        <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-8 gap-3">
                                            {unifiedCategories.map((cat) => (
                                                <div
                                                    key={`${cat.provider}:${cat.id || cat.name}`}
                                                    className={`glass-panel media-card cursor-pointer hover:bg-glass-hover transition-all duration-200 group overflow-hidden relative ${isOverlayMode ? '!bg-black/40 !border-white/5' : ''}`}
                                                    onClick={() => {
                                                        // Jump into that platform's context, then open the category.
                                                        useAppStore.getState().setActivePlatform(cat.provider);
                                                        setProviderCategory(cat);
                                                        setActiveTab('browse');
                                                    }}
                                                >
                                                    <div className="relative overflow-hidden">
                                                        <img
                                                            loading="lazy"
                                                            src={cat.thumbnail}
                                                            alt={cat.name}
                                                            className="w-full aspect-[3/4] object-cover group-hover:scale-105 transition-transform duration-200"
                                                            onError={(e) => { (e.target as HTMLImageElement).style.visibility = 'hidden'; }}
                                                        />
                                                    </div>
                                                    <div className="p-2">
                                                        <h3 className="text-textPrimary font-medium text-sm line-clamp-1 group-hover:text-accent transition-colors">{cat.name}</h3>
                                                        {/* Same rule as the stream cards: a bare mark in the
                                                            tile's bottom-right, never over the artwork. */}
                                                        <div className="mt-0.5 flex items-center justify-between gap-1">
                                                            <span className="text-textSecondary text-xs truncate">{formatViewerCount(cat.viewer_count)} viewers</span>
                                                            <span className="flex flex-shrink-0 items-center opacity-80">
                                                                <ProviderLogo provider={cat.provider} size={12} />
                                                            </span>
                                                        </div>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                                {/* Loading indicator for infinite scroll */}
                                {isLoadingMoreGames && (
                                    <div className="flex justify-center items-center py-6">
                                        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-accent"></div>
                                    </div>
                                )}
                                {/* End of categories message */}
                                {!hasMoreGames && topGames.length > 0 && (
                                    <div className="text-center py-6">
                                        <p className="text-textSecondary text-xs">No more categories</p>
                                    </div>
                                )}
                            </>
                        )}
                    </>
                )}

                {/* Category Streams View */}
                {activeTab === 'category' && (
                    <div className="pt-2">
                        {/* Category Sub-Navigation Tabs and Toolbar */}
                        <div className="flex items-center gap-4 mb-4 border-b border-white/5 pb-3 w-full mt-2">
                            <div className="flex gap-2">
                                <button
                                    onClick={() => setCategoryActiveTab('live')}
                                    className={`px-4 py-1.5 text-sm font-bold !rounded-lg transition-all relative ${categoryActiveTab === 'live' ? 'glass-input text-textPrimary' : 'glass-button text-textSecondary/80 hover:text-textPrimary'}`}
                                >
                                    Live
                                </button>
                                <button
                                    onClick={() => setCategoryActiveTab('clips')}
                                    className={`px-4 py-1.5 text-sm font-bold !rounded-lg transition-all relative ${categoryActiveTab === 'clips' ? 'glass-input text-textPrimary' : 'glass-button text-textSecondary/80 hover:text-textPrimary'}`}
                                >
                                    Clips
                                </button>
                                <button
                                    onClick={() => setCategoryActiveTab('videos')}
                                    className={`px-4 py-1.5 text-sm font-bold !rounded-lg transition-all relative ${categoryActiveTab === 'videos' ? 'glass-input text-textPrimary' : 'glass-button text-textSecondary/80 hover:text-textPrimary'}`}
                                >
                                    Videos
                                </button>
                            </div>

                            {/* Filter/Search Toolbar for Live streams: one all-in-one box that
                                filters streams by tag/title/streamer and drops down matching
                                tag suggestions as you type. */}
                            {categoryActiveTab === 'live' && !categoryNameless && (
                                <div className="flex-1 flex justify-center">
                                    <CategorySearchBox
                                        value={categoryLiveDraft}
                                        onChange={setCategoryLiveDraft}
                                        gameName={selectedCategory?.name ?? null}
                                        revision={tagMode ? tagList.streams : categoryStreams}
                                        selectedTags={selectedCategoryTags}
                                        onToggleTag={toggleCategoryTag}
                                    />
                                </div>
                            )}

                            {/* Filter/Search Toolbar for Clips and Videos */}
                            {(categoryActiveTab === 'clips' || categoryActiveTab === 'videos') && (
                                <div className="flex items-center gap-2 ml-auto">
                                    {/* Search Box */}
                                    <div className="relative group">
                                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-textSecondary group-focus-within:text-accent transition-colors">
                                            <Search size={14} />
                                        </div>
                                        <input
                                            type="text"
                                            placeholder={`Search ${categoryActiveTab}...`}
                                            value={mediaSearchQuery}
                                            onChange={(e) => setMediaSearchQuery(e.target.value)}
                                            className="glass-input !rounded-lg pl-9 pr-3 py-1.5 w-[140px] focus:w-[220px] outline-none text-sm text-textPrimary placeholder-textSecondary/50 font-medium transition-all"
                                        />
                                        {mediaSearchQuery && (
                                            <button 
                                                onClick={() => setMediaSearchQuery('')}
                                                className="absolute inset-y-0 right-0 pr-3 flex items-center text-textSecondary hover:text-accent transition-colors"
                                            >
                                                <X size={14} />
                                            </button>
                                        )}
                                    </div>
                                    <div className="h-5 w-px bg-white/10 mx-1"></div>
                                    {/* Dropdowns */}
                                    {categoryActiveTab === 'clips' && (
                                        <GlassSelect
                                            value={clipsPeriod}
                                            onChange={(val) => setClipsPeriod(val)}
                                            options={[
                                                { value: '24h', label: 'Last 24 Hours' },
                                                { value: '7d', label: 'Last 7 Days' },
                                                { value: '30d', label: 'Last 30 Days' },
                                                { value: 'all', label: 'All Time' }
                                            ]}
                                        />
                                    )}
                                    {categoryActiveTab === 'videos' && (
                                        <>
                                            <GlassSelect
                                                value={videosSort}
                                                onChange={(val) => setVideosSort(val)}
                                                options={[
                                                    { value: 'time', label: 'Recent' },
                                                    { value: 'trending', label: 'Trending' },
                                                    { value: 'views', label: 'Most Viewed' }
                                                ]}
                                            />
                                            <GlassSelect
                                                value={videosPeriod}
                                                onChange={(val) => setVideosPeriod(val)}
                                                options={[
                                                    { value: 'all', label: 'All Time' },
                                                    { value: 'day', label: 'Last 24 Hours' },
                                                    { value: 'week', label: 'Last 7 Days' },
                                                    { value: 'month', label: 'Last 30 Days' }
                                                ]}
                                            />
                                        </>
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Active tag filter chips */}
                        {categoryActiveTab === 'live' && selectedCategoryTags.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1.5 mb-4 -mt-1">
                                {selectedCategoryTags.map(tag => (
                                    <button
                                        key={tag}
                                        onClick={() => toggleCategoryTag(tag)}
                                        className="group flex items-center gap-1 text-[11px] font-semibold pl-2.5 pr-1.5 py-1 rounded-md bg-accent/20 text-accent hover:bg-accent/30 transition-colors"
                                    >
                                        <span className="truncate max-w-[160px]">{tag}</span>
                                        <X size={12} className="opacity-70 group-hover:opacity-100" />
                                    </button>
                                ))}
                                <button
                                    onClick={() => setHomeCategoryTags('', [])}
                                    className="text-[11px] font-semibold px-2 py-1 text-textSecondary hover:text-accent transition-colors"
                                >
                                    Clear all
                                </button>
                            </div>
                        )}

                        {/* Rendering Logic based on categoryActiveTab */}
                        {categoryActiveTab === 'live' && (
                            <>
                                {(tagMode ? tagList.loading : isLoadingCategoryStreams) ? (
                                    <div className="flex items-center justify-center h-full">
                                        <div className="text-center">
                                            <div className="animate-spin rounded-full h-12 w-12 border-4 border-glass border-t-accent mx-auto mb-3" />
                                            <p className="text-textSecondary text-xs">Loading streams...</p>
                                        </div>
                                    </div>
                                ) : baseLiveStreams.length === 0 ? (
                                    <div className="flex items-center justify-center h-full">
                                        <div className="text-center glass-panel p-6 max-w-sm">
                                            <h3 className="text-base font-bold text-textPrimary mb-1">No Live Streams</h3>
                                            <p className="text-textSecondary text-sm">
                                                {tagMode
                                                    ? categoryNote('tags', selectedCategory?.name ?? '', selectedCategoryTags.length)
                                                    : categoryNote('live', selectedCategory?.name ?? '')}
                                            </p>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-3">
                                        {baseLiveStreams.map(stream => {
                                            // Drops indicator is elevated to the hero banner in Category view!
                                            // We explicitly disable drops badging on individual stream cards here to reduce noise.
                                            const hasDrops = false;
                                            const favoriteRef = favoriteRefOf(stream);
                                            const favoriteId = favoriteKeyOf(favoriteRef);
                                            const isFavorite = isFavoriteNow(favoriteRef);

                                            return (() => {
                                                const isQueued = isInMultiNook(stream.user_login, streamProvider(stream));
                                                const isSuckingUp = suckUpKey === makeKey(streamProvider(stream), stream.user_login);
                                                const isMaterializing = materializingKey === makeKey(streamProvider(stream), stream.user_login);

                                                return (
                                                    <motion.div
                                                        layout
                                                        transition={{ type: "spring", stiffness: 350, damping: 25 }}
                                                        key={stream.id}
                                                        data-avatar-key={streamKey(stream)}
                                                        className={`p-1.5 transition-all duration-200 group relative ${
                                                            isQueued && !isSuckingUp
                                                                ? 'ghost-card rounded-lg cursor-default'
                                                                : isQueued && isSuckingUp
                                                                    ? `glass-panel media-card cursor-default ${isOverlayMode ? '!bg-black/40 !border-white/5' : ''}`
                                                                    : `glass-panel media-card cursor-pointer hover:bg-glass-hover ${isOverlayMode ? '!bg-black/40 !border-white/5' : ''} ${hasDrops ? 'ring-2 ring-accent/60' : ''}`
                                                        }`}
                                                        style={!isQueued && hasDrops ? { boxShadow: '0 0 12px var(--color-accent-muted)' } : undefined}
                                                        onClick={(e) => !isQueued && handleStreamClick(e, stream)}
                                                        {...(isQueued ? {} : streamMiddleClickHandlers(stream))}
                                                        onContextMenu={(e) => !isQueued && useContextMenuStore.getState().openMenu(e, stream)}
                                                    >
                                                        {isQueued && !isSuckingUp ? (
                                                            /* Ghost state — recall button + label */
                                                            <>
                                                                <div className="invisible">
                                                                    <div className="relative mb-2 aspect-video" />
                                                                    <div className="space-y-0.5">
                                                                        <div className="h-4" />
                                                                        <div className="h-3" />
                                                                    </div>
                                                                </div>
                                                                <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 animate-ghost-label">
                                                                    <LayoutGrid size={18} className="text-accent/50" />
                                                                    <span className="text-accent text-xs font-semibold truncate max-w-[80%]">{stream.user_name}</span>
                                                                    <span className="text-textSecondary text-[10px]">Queued in MultiNook</span>
                                                                    <Tooltip content="Recall from MultiNook" side="bottom">
                                                                        <button
                                                                            onClick={(e) => {
                                                                                e.stopPropagation();
                                                                                const card = (e.currentTarget as HTMLElement).closest('.ghost-card');
                                                                                const rect = card?.getBoundingClientRect();
                                                                                const cx = rect ? rect.left + rect.width / 2 : e.clientX;
                                                                                const cy = rect ? rect.top + rect.height / 2 : e.clientY;
                                                                                triggerRecallAnimation(stream.user_login, cx, cy, streamProvider(stream));
                                                                            }}
                                                                            className="glass-button !rounded-full !p-1.5 mt-1 text-textSecondary hover:text-accent transition-colors"
                                                                        >
                                                                            <Undo2 size={14} strokeWidth={2} />
                                                                        </button>
                                                                    </Tooltip>
                                                                </div>
                                                            </>
                                                        ) : (
                                                            /* Normal content, suck-up, or materialize animation */
                                                            <div className={isSuckingUp ? 'animate-multinook-suck-up' : isMaterializing ? 'animate-multinook-materialize' : undefined}>
                                                                {!isSuckingUp && <QuickAddButton stream={stream} />}
                                                                {/* Framed in 6px, like the main grid's card. */}
                                                                <div className="relative mb-2 aspect-video">
                                                                    <div className="media-card-preview">
                                                                        <img
                                                                            loading="lazy"
                                                                            src={getThumbnailUrl(stream.thumbnail_url)}
                                                                            alt={stream.title}
                                                                            {...glowThumbProps(getThumbnailUrl(stream.thumbnail_url))}
                                                                            className="w-full h-full object-cover"
                                                                        />
                                                                    </div>
                                                                    {/* No LIVE chip: live is the dot in the viewers chip. */}
                                                                    <div className="absolute top-1.5 left-1.5 flex items-center gap-1">
                                                                        {hasDrops && (
                                                                            <CardChip kind="drops">
                                                                                <Package size={10} />
                                                                                <span>DROPS</span>
                                                                            </CardChip>
                                                                        )}
                                                                        {activeHypeTrainChannels.get(stream.user_id) && (
                                                                            <HypeTrainChip info={activeHypeTrainChannels.get(stream.user_id)!} />
                                                                        )}
                                                                    </div>
                                                                    <CardChip
                                                                        kind="neutral"
                                                                        className="absolute bottom-1.5 left-1.5 tabular-nums"
                                                                        aria-label={`Live, ${stream.viewer_count.toLocaleString()} viewers`}
                                                                    >
                                                                        <span className="blend-live-dot" aria-hidden />
                                                                        {stream.viewer_count.toLocaleString()}
                                                                    </CardChip>
                                                                    {watchStreakFor(watchStreaks, stream) > 0 && (
                                                                        <div className="absolute bottom-1.5 right-1.5">
                                                                            <Tooltip content={`${watchStreakFor(watchStreaks, stream)} Stream Watch Streak`} side="top">
                                                                            <CardChip kind="streak">
                                                                                <Flame size={10} className="stroke-[2.5]" />
                                                                                <span>{watchStreakFor(watchStreaks, stream)}</span>
                                                                            </CardChip>
                                                                            </Tooltip>
                                                                        </div>
                                                                    )}
                                                                </div>
                                                                {/* 4px in from the 6px frame: the text keeps its old 10px from
                                                                    the card's edge. */}
                                                                <div className="space-y-0.5 px-1 pb-1">
                                                                    <ClampedTitle
                                                                        title={stream.title}
                                                                        className="text-textPrimary font-medium text-[13px] leading-tight line-clamp-1 group-hover:text-accent transition-colors"
                                                                    />
                                                                    <div className="flex items-center justify-between">
                                                                        <div className="flex items-center gap-1 min-w-0">
                                                                            <StreamerHover stream={stream} avatar={stream.profile_image_url || cardAvatars[streamKey(stream)]}>
                                                                            <span className="flex items-center gap-1 min-w-0">
                                                                            {(stream.profile_image_url || cardAvatars[streamKey(stream)]) && (
                                                                                <SevenTvAvatar
                                                                                    cosmeticsId={sevenTvIdForStream(stream)}
                                                                                    px={16}
                                                                                    motion="hover"
                                                                                    // Hovering anywhere on the card moves it.
                                                                                    hoverScope="[data-avatar-key]"
                                                                                    loading="lazy"
                                                                                    src={stream.profile_image_url || cardAvatars[streamKey(stream)]}
                                                                                    alt=""
                                                                                    className="w-4 h-4 rounded-full object-cover flex-shrink-0 ring-1 ring-borderSubtle"
                                                                                />
                                                                            )}
                                                                            <span className="text-textSecondary text-[11px] font-medium truncate">{stream.user_name}</span>
                                                                            {stream.broadcaster_type === 'partner' && (
                                                                                <svg className="w-3 h-3 flex-shrink-0" viewBox="0 0 16 16" fill="#9146FF">
                                                                                    <path fillRule="evenodd" d="M12.5 3.5 8 2 3.5 3.5 2 8l1.5 4.5L8 14l4.5-1.5L14 8l-1.5-4.5ZM7 11l4.5-4.5L10 5 7 8 5.5 6.5 4 8l3 3Z" clipRule="evenodd"></path>
                                                                                </svg>
                                                                            )}
                                                                            </span>
                                                                            </StreamerHover>
                                                                            {(() => {
                                                                                const collab = groupFor(collaborations, sharedChats, stream);
                                                                                return collab && (
                                                                                    <span className="ml-0.5 flex">
                                                                                        <TogetherChip
                                                                                            variant="name"
                                                                                            collab={collab}
                                                                                            onOpenChannel={(login) => void startStream(login)}
                                                                                            allowMultiNook
                                                                                        />
                                                                                    </span>
                                                                                );
                                                                            })()}
                                                                        </div>
                                                                        {/* Browsing a category is one of the two places you
                                                                            actually FIND someone new, so it needs the same
                                                                            heart the main grid has. This card is a separate
                                                                            renderer, so it gets its own copy. */}
                                                                        <Tooltip content={isFavorite ? 'Remove from favorites' : 'Add to favorites'} side="top">
                                                                        <button
                                                                            onClick={(e) => { void handleFavoriteClick(e, stream); }}
                                                                            className="p-1 flex items-center justify-center bg-transparent transition-transform duration-300 hover:scale-110 active:scale-95 flex-shrink-0"
                                                                        >
                                                                            <Heart
                                                                                size={14}
                                                                                fill={isFavorite ? "url(#glass-heart-fill)" : "none"}
                                                                                stroke={isFavorite ? "url(#glass-heart-stroke)" : "currentColor"}
                                                                                strokeWidth={isFavorite ? 1.5 : 2}
                                                                                className={`transition-all duration-300 ${isFavorite ? 'drop-shadow-[0_4px_8px_color-mix(in_srgb,var(--color-highlight-pink)_50%,transparent)]' : 'text-textSecondary hover:text-textPrimary opacity-0 group-hover:opacity-100'} ${favoriteId && animatingHearts.has(favoriteId) ? 'animate-heart-break' : ''}`}
                                                                            />
                                                                        </button>
                                                                        </Tooltip>
                                                                    </div>
                                                                    {stream.tags && stream.tags.length > 0 && (
                                                                        <StreamTileTags
                                                                            tags={stream.tags}
                                                                            selectedTags={selectedCategoryTags}
                                                                            onToggleTag={toggleCategoryTag}
                                                                        />
                                                                    )}
                                                                </div>
                                                            </div>
                                                        )}
                                                    </motion.div>
                                                );
                                            })();
                                        })}
                                    </div>
                                )}
                                {/* Loading indicator for infinite scroll */}
                                {(tagMode ? tagList.loadingMore : isLoadingMoreCategoryStreams) && (
                                    <div className="flex justify-center items-center py-6 w-full">
                                        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-accent"></div>
                                    </div>
                                )}
                                {/* End of streams message */}
                                {!(tagMode ? tagList.hasMore : hasMoreCategoryStreams) && baseLiveStreams.length > 0 && (
                                    <div className="text-center py-6 w-full">
                                        <p className="text-textSecondary text-xs">
                                            {tagMode ? 'No more streams with these tags' : 'No more category streams'}
                                        </p>
                                    </div>
                                )}
                            </>
                        )}
                        
                        {categoryActiveTab === 'clips' && (
                            <>
                                {isLoadingClips ? (
                                    <div className="flex items-center justify-center h-full pt-10">
                                        <div className="text-center">
                                            <div className="animate-spin rounded-full h-12 w-12 border-4 border-glass border-t-accent mx-auto mb-3" />
                                            <p className="text-textSecondary text-xs">Loading clips...</p>
                                        </div>
                                    </div>
                                ) : categoryClips.length === 0 ? (
                                    <div className="flex items-center justify-center h-[300px]">
                                        <div className="text-center glass-panel p-6 max-w-sm">
                                            <h3 className="text-base font-bold text-textPrimary mb-1">No Clips Found</h3>
                                            <p className="text-textSecondary text-sm">
                                                {categoryNote('clips', selectedCategory?.name ?? '')}
                                            </p>
                                        </div>
                                    </div>
                                ) : (() => {
                                     const filteredClips = categoryClips.filter(c => 
                                         !mediaSearchQuery || 
                                         c.title.toLowerCase().includes(mediaSearchQuery.toLowerCase()) || 
                                         c.broadcaster_name.toLowerCase().includes(mediaSearchQuery.toLowerCase())
                                     );
                                     
                                     if (filteredClips.length === 0) {
                                         return (
                                             <div className="flex items-center justify-center h-[300px]">
                                                 <div className="text-center glass-panel p-6 max-w-sm">
                                                     <h3 className="text-base font-bold text-textPrimary mb-1">No Results Search</h3>
                                                     <p className="text-textSecondary text-sm">
                                                         No clips match your search "{mediaSearchQuery}".
                                                     </p>
                                                 </div>
                                             </div>
                                         );
                                     }

                                     return (
                                         <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-3">
                                             {filteredClips.map(clip => renderClipCard(clip))}
                                         </div>
                                     );
                                 })()}
                                {/* Loading indicator for infinite scroll */}
                                {isLoadingMoreClips && (
                                    <div className="flex justify-center items-center py-6 w-full">
                                        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-accent"></div>
                                    </div>
                                )}
                                {/* End of clips message */}
                                {!hasMoreCategoryClips && categoryClips.length > 0 && (
                                    <div className="text-center py-6 w-full">
                                        <p className="text-textSecondary text-xs">End of clips</p>
                                    </div>
                                )}
                            </>
                        )}
                        
                        {categoryActiveTab === 'videos' && (
                            <>
                                {isLoadingVideos ? (
                                    <div className="flex items-center justify-center h-full pt-10">
                                        <div className="text-center">
                                            <div className="animate-spin rounded-full h-12 w-12 border-4 border-glass border-t-accent mx-auto mb-3" />
                                            <p className="text-textSecondary text-xs">Loading videos...</p>
                                        </div>
                                    </div>
                                ) : categoryVideos.length === 0 ? (
                                    <div className="flex items-center justify-center h-[300px]">
                                        <div className="text-center glass-panel p-6 max-w-sm">
                                            <h3 className="text-base font-bold text-textPrimary mb-1">No Videos Found</h3>
                                            <p className="text-textSecondary text-sm">
                                                {categoryNote('videos', selectedCategory?.name ?? '')}
                                            </p>
                                        </div>
                                    </div>
                                ) : (() => {
                                     const filteredVideos = categoryVideos.filter(v => 
                                         !mediaSearchQuery || 
                                         v.title.toLowerCase().includes(mediaSearchQuery.toLowerCase()) || 
                                         v.user_name.toLowerCase().includes(mediaSearchQuery.toLowerCase())
                                     );

                                     if (filteredVideos.length === 0) {
                                         return (
                                             <div className="flex items-center justify-center h-[300px]">
                                                 <div className="text-center glass-panel p-6 max-w-sm">
                                                     <h3 className="text-base font-bold text-textPrimary mb-1">No Results Search</h3>
                                                     <p className="text-textSecondary text-sm">
                                                         No videos match your search "{mediaSearchQuery}".
                                                     </p>
                                                 </div>
                                             </div>
                                         );
                                     }

                                     return (
                                         <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-3">
                                             {filteredVideos.map(video => renderVideoCard(video))}
                                         </div>
                                     );
                                 })()}
                                {/* Loading indicator for infinite scroll */}
                                {isLoadingMoreVideos && (
                                    <div className="flex justify-center items-center py-6 w-full">
                                        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-accent"></div>
                                    </div>
                                )}
                                {/* End of videos message */}
                                {!hasMoreCategoryVideos && categoryVideos.length > 0 && (
                                    <div className="text-center py-6 w-full">
                                        <p className="text-textSecondary text-xs">End of videos</p>
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                )}

                {/* Following/Recommended/Search Views. With a platform filter
                    active the Categories tab shows that platform's directory
                    here too, since it has no Twitch-style category grid. */}
                {/* The Tag page (SN-298): live streams with every picked tag, across
                    all categories, drawn with this page's own card renderer. */}
                {activeTab === 'tag' && homeTagPage.length > 0 && (
                    <TagPage tags={homeTagPage} renderCard={renderStreamCard} />
                )}
                {(activeTab === 'following' || activeTab === 'recommended' || activeTab === 'search' || (showsProviderDirectory && activeTab === 'browse')) && (
                    <div className="grid min-h-full grid-rows-[auto_1fr]">
                        {/* The Recap card (Following, Twitch or All) sits above
                            whichever state shows, so loading, empty and the list
                            all keep it; the state takes the row below and fills
                            what is left, as its own h-full did before. */}
                        {activeTab === 'following' && !isProviderView && <RecapFollowingCard />}
                        <div className="row-start-2 min-w-0">
                        {isSearching || isLoadingProvider ? (
                            <div className="flex items-center justify-center h-full">
                                <div className="text-center">
                                    <div className="animate-spin rounded-full h-12 w-12 border-4 border-glass border-t-accent mx-auto mb-3" />
                                    <p className="text-textSecondary text-xs">{isLoadingProvider ? 'Loading streams...' : 'Searching...'}</p>
                                </div>
                            </div>
                        ) : /* The Twitch login prompt is Twitch's own: other platforms browse signed out. */
                        !isAuthenticated && activeTab === 'following' && !isProviderView ? (
                            <div className="flex items-center justify-center h-full">
                                <div className="text-center glass-panel p-6 max-w-sm">
                                    <h3 className="text-base font-bold text-textPrimary mb-1">
                                        {twitchSignInReason ? 'Sign In Again' : 'Not Logged In'}
                                    </h3>
                                    <p className="text-textSecondary text-sm mb-4">
                                        {twitchSignInReason
                                            ? signInReasonText(twitchSignInReason)
                                            : 'Log in to see your followed streams.'}
                                    </p>
                                    <div className="flex justify-center">
                                        <PlatformLoginButton
                                            provider="twitch"
                                            onClick={loginToTwitch}
                                            busy={isLoading}
                                            busyLabel="Logging in…"
                                            label={twitchSignInReason ? 'Sign in with Twitch' : undefined}
                                        />
                                    </div>
                                </div>
                            </div>
                        ) : /* The same wall, for the platform you're actually looking at.
                               Following is the one tab that is meaningless signed out —
                               there is no list to show — so it asks for the account
                               instead of falling through to an anonymous grid. */
                        isProviderView && activeTab === 'following' && !providerConnected ? (
                            <div className="flex items-center justify-center h-full">
                                <div className="text-center glass-panel p-6 max-w-sm">
                                    <h3 className="text-base font-bold text-textPrimary mb-1">Not Connected</h3>
                                    <p className="text-textSecondary text-sm mb-4">
                                        Connect your {providerLabel(providerFilter as ProviderId)} account to see the channels you follow.
                                    </p>
                                    <div className="flex justify-center">
                                        <PlatformLoginButton
                                            provider={providerFilter as ProviderId}
                                            onClick={() => void connectPlatformAccount(providerFilter as 'kick' | 'youtube')}
                                            busy={providerConnecting}
                                        />
                                    </div>
                                </div>
                            </div>
                        ) : displayStreams.length === 0 && favoritesSectionCount === 0 && categorySearchResults.length === 0 && (activeTab !== 'search' || offlineSearchResults.length === 0) ? (
                            <div className="flex items-center justify-center h-full">
                                <div className="text-center glass-panel p-6 max-w-sm">
                                    <h3 className="text-base font-bold text-textPrimary mb-1">
                                        {providerError
                                            ? 'Could Not Load Streams'
                                            : isProviderView && activeTab === 'following' && providerFollows.every((f) => f.provider !== providerFilter) && !(providerFilter === 'tiktok' && tiktokSignedIn)
                                                ? `No ${providerLabel(providerFilter as ProviderId)} Channels Yet`
                                                : activeTab === 'following' ? 'No Live Streams' : activeTab === 'recommended' ? 'No Streams' : 'No Results'}
                                    </h3>
                                    <p className="text-textSecondary text-sm">
                                        {isProviderView
                                            ? providerError
                                                ? `${providerLabel(providerFilter as ProviderId)} could not be reached right now.`
                                                : activeTab === 'following'
                                                    ? providerFollows.every((f) => f.provider !== providerFilter) && !(providerFilter === 'tiktok' && tiktokSignedIn)
                                                        // Nothing here yet because the account isn't connected —
                                                        // say that, rather than implying we checked and found
                                                        // nobody live.
                                                        ? connectImportsFollows
                                                            ? `Connect your ${providerLabel(providerFilter as ProviderId)} account in Settings to see the channels you follow.`
                                                            : providerFilter === 'tiktok'
                                                                ? 'Sign in to see the TikTok creators you follow.'
                                                                : `Follow ${providerLabel(providerFilter as ProviderId)} creators you find in Discover and they will show up here.`
                                                        : `None of the ${providerLabel(providerFilter as ProviderId)} channels you follow are live.`
                                                    : `Nothing live on ${providerLabel(providerFilter as ProviderId)} right now.`
                                            : activeTab === 'following'
                                            ? 'None of your followed channels are live.'
                                            : activeTab === 'recommended'
                                                ? 'Could not load streams.'
                                                : searchMode === 'categories'
                                                    ? `No categories found for "${searchQuery}".`
                                                    : `No channels found for "${searchQuery}".`}
                                    </p>
                                    {/* Somewhere to go instead of a dead end: the platform's
                                        directory works whether or not an account is connected.
                                        Only shown once CONNECTED — otherwise it competed with
                                        the login panel above, offering to browse away from the
                                        thing the user was being asked to do. */}
                                    {/* TikTok signed out: the sign-in comes first, since it is
                                        what brings in who you follow. TikTok still browses and
                                        plays signed out, so Discover stays offered beneath it
                                        rather than hidden behind a wall. */}
                                    {isProviderView && providerFilter === 'tiktok' && activeTab === 'following' && !providerError && !tiktokSignedIn ? (
                                        <>
                                            <div className="mt-4 flex justify-center">
                                                <PlatformLoginButton
                                                    provider="tiktok"
                                                    onClick={() => void connectPlatformAccount('tiktok')}
                                                    busy={tiktokConnecting}
                                                />
                                            </div>
                                            <div className="mt-4 pt-4 border-t border-borderSubtle">
                                                <p className="text-textSecondary text-xs mb-3">
                                                    Or follow creators you find in Discover
                                                </p>
                                                <button
                                                    onClick={() => setActiveTab('recommended')}
                                                    className="glass-button px-4 py-2 text-sm font-medium rounded-lg transition-all hover:scale-105 mx-auto"
                                                >
                                                    Browse TikTok
                                                </button>
                                            </div>
                                        </>
                                    ) : isProviderView && activeTab === 'following' && !providerError && providerConnected && (
                                        <button
                                            // A feed platform has no Categories tab, so its
                                            // directory is Discover.
                                            onClick={() => setActiveTab(showsCategoriesTab ? 'browse' : 'recommended')}
                                            className="glass-button mt-4 px-4 py-2 text-sm font-medium rounded-lg transition-all hover:scale-105 mx-auto"
                                        >
                                            Browse {providerLabel(providerFilter as ProviderId)}
                                        </button>
                                    )}
                                    {/* Connect prompt for the platform being VIEWED. Browse and
                                        search do still load signed out — the catalog is real and
                                        hiding it would remove working product — but they must not
                                        be silent about the account, and must never offer Twitch's
                                        login on a Kick or YouTube surface. */}
                                    {isProviderView && !providerConnected && activeTab !== 'following' && (
                                        <div className="mt-4 pt-4 border-t border-borderSubtle">
                                            <p className="text-textSecondary text-xs mb-3">
                                                Connect {providerLabel(providerFilter as ProviderId)} to follow channels and chat
                                            </p>
                                            <div className="flex justify-center">
                                                <PlatformLoginButton
                                                    provider={providerFilter as ProviderId}
                                                    onClick={() => void connectPlatformAccount(providerFilter as 'kick' | 'youtube')}
                                                    busy={providerConnecting}
                                                />
                                            </div>
                                        </div>
                                    )}
                                    {/* Twitch's own prompt, gated to Twitch surfaces. It used to
                                        render on a Kick or YouTube empty state too. */}
                                    {!isAuthenticated && !isProviderView && activeTab === 'recommended' && (
                                        <div className="mt-4 pt-4 border-t border-borderSubtle">
                                            <p className="text-textSecondary text-xs mb-3">
                                                Log in for a better experience
                                            </p>
                                            <div className="flex justify-center">
                                                <PlatformLoginButton
                                                    provider="twitch"
                                                    onClick={loginToTwitch}
                                                    busy={isLoading}
                                                    busyLabel="Logging in…"
                                                />
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        ) : (
                            <>
                                {activeTab === 'search' && searchMode === 'categories' && categorySearchResults.length > 0 && (
                                    <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-8 gap-3">
                                        {categorySearchResults.map(game => renderCategoryCard(game))}
                                    </div>
                                )}
                                {/* FAVOURITES, pulled out above the rest.
                                    Not a filter over your follows: a favourite may
                                    be a channel you follow nowhere, which is exactly
                                    why it lives on this tab rather than being lost
                                    between Discover pages. The count sits on the
                                    section rather than the tab badge, which still
                                    means "live channels you follow". */}
                                {/* Pick up where you left off, above everything
                                    else on the tab. A rail, so an unfinished VOD
                                    never pushes live channels down the page, and
                                    self-hiding when there is nothing to resume. */}
                                {activeTab === 'following' && <ContinueWatchingRow />}
                                {/* Keyed by the card epoch: constant everywhere but Linux,
                                    where it flips once when the boot veil lifts (see
                                    `bootCards`). */}
                                <LayoutGroup key={cardEpoch}>
                                {favoritesTab && favoritesSectionCount > 0 && (
                                    <div className="mb-6 relative isolate rounded-2xl px-2 pt-2 -mx-2">
                                        {/* Film grain, and nothing else: the shelf is marked by
                                            texture rather than colour. A pink wash was tried here
                                            and cut - see the note on FAVORITES_GRAIN_MASK.
                                            `-left-2 -right-2` on top of the section's own `-mx-2`
                                            reaches the scroll container's padding EDGE, so the
                                            band runs the full width of the app instead of
                                            stopping 8px short of it. Exactly the padding, not
                                            more: overflowing right past it would put a horizontal
                                            scrollbar on the list. */}
                                        <div
                                            aria-hidden
                                            className="absolute -left-2 -right-2 -top-20 -bottom-24 -z-10 pointer-events-none"
                                            style={{
                                                backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='140'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix type='matrix' values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 0.5 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")",
                                                opacity: 0.05,
                                                mixBlendMode: 'overlay',
                                                WebkitMaskImage: FAVORITES_GRAIN_MASK,
                                                maskImage: FAVORITES_GRAIN_MASK,
                                            }}
                                        />
                                        {/* Same identity as the sidebar shelf, same restraint:
                                            the filled pink heart carries the section, the label
                                            stays house-grey, and the count picks up a whisper of
                                            the pink so it reads as part of the mark. */}
                                        <div className="pb-3 px-2 flex items-center gap-2">
                                            <Heart
                                                size={14}
                                                fill="url(#glass-heart-fill)"
                                                stroke="url(#glass-heart-stroke)"
                                                strokeWidth={1.5}
                                                className="drop-shadow-[0_4px_8px_color-mix(in_srgb,var(--color-highlight-pink)_50%,transparent)]"
                                            />
                                            <h3 className="text-sm font-semibold text-textSecondary uppercase tracking-wide">
                                                Favorites
                                            </h3>
                                            <span
                                                className="text-xs font-semibold"
                                                style={{ color: 'color-mix(in srgb, var(--color-highlight-pink) 55%, var(--color-text-secondary))' }}
                                            >
                                                {liveFavorites.length}
                                            </span>
                                        </div>
                                        {/* LIVE only, by design. This shelf answers "who can I
                                            watch right now"; an offline favourite is not that, and
                                            putting one here would make the section's own count
                                            mean two different things. Offline favourites are still
                                            reachable in the Offline Channels roster below. */}
                                        <div className={streamGridClass}>
                                            <AnimatePresence mode="popLayout" initial={false}>
                                                {liveFavorites.map((s) => renderStreamCard(s))}
                                            </AnimatePresence>
                                        </div>
                                        {/* Feathered at both ends, not a full-bleed rule. The wash
                                            above is a centred radial that fades out toward the
                                            edges, so a hairline running edge to edge at flat
                                            opacity terminated hard against nothing and read as a
                                            cut. Masked rather than recoloured so it keeps the
                                            house border token and stays 1px. */}
                                        {(displayStreams.length > 0 || offlineChannels.length > 0) && (
                                            <div
                                                className="mt-6 h-px bg-borderSubtle/70"
                                                style={{
                                                    WebkitMaskImage:
                                                        'linear-gradient(to right, transparent, black 26%, black 74%, transparent)',
                                                    maskImage:
                                                        'linear-gradient(to right, transparent, black 26%, black 74%, transparent)',
                                                }}
                                            />
                                        )}

                                    </div>
                                )}
                                {displayStreams.length > 0 && !(activeTab === 'search' && searchMode === 'categories') && (
                                    <div className={streamGridClass}>
                                    {/* Switching platforms replaces most of this grid, and
                                        without exits the old set vanished on the same frame the
                                        new one appeared. `popLayout` pulls a leaving card out of
                                        flow immediately, so the cards that survive the switch
                                        (every Twitch card when you go from All to Twitch) glide
                                        into their new positions on the layout spring each card
                                        already carries, instead of jumping.

                                        `initial={false}` so a cold start paints the first grid
                                        instantly: the entrance is for cards arriving into a grid
                                        that is already on screen, not for the first one. */}
                                    <AnimatePresence mode="popLayout" initial={false}>
                                        {displayStreams.map((s) => renderStreamCard(s))}
                                    </AnimatePresence>
                                    </div>
                                )}
                                </LayoutGroup>

                                {/* Offline Followed Channels Section */}
                                {/* Twitch's offline follows. Hidden while scoped to another
                                    platform — they are Twitch channels, and listing them
                                    under a Kick Following tab is simply the wrong list. */}
                                {activeTab === 'following' && offlineChannels.length > 0 && (
                                    <div className={displayStreams.length > 0 ? "mt-6 pt-4 relative" : "pt-2"}>
                                        {displayStreams.length > 0 && (
                                            <div className="absolute top-0 left-0 right-0 h-px bg-borderSubtle/30" />
                                        )}
                                        <div className="col-span-full pb-3 px-2 flex justify-between items-center">
                                            <h3 className="text-sm font-semibold text-textSecondary uppercase tracking-wide flex items-center gap-2">
                                                <User size={14} className="text-textSecondary/70" />
                                                {t.or('home-offline-channels', 'Offline Channels')}
                                            </h3>
                                        </div>
                                        <div className="flex flex-wrap gap-3 px-2 pb-6 relative z-0 mt-2">
                                            {sortedOfflineChannels.map(renderOfflineCard)}
                                            {isLoadingOfflineChannels && (
                                                <div className="flex items-center justify-center p-2 w-[180px] sm:w-[200px]">
                                                    <Loader2 size={16} className="animate-spin text-accent" />
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                )}

                                {/* Offline Users Search Section */}
                                {activeTab === 'search' && offlineSearchResults.length > 0 && (
                                    <div className={displayStreams.length > 0 ? "mt-4 border-t border-borderSubtle/30 pt-4" : "pt-2"}>
                                        <div className="col-span-full pb-3 px-2">
                                            <h3 className="text-sm font-semibold text-textSecondary uppercase tracking-wide flex items-center gap-2">
                                                <User size={14} className="text-textSecondary/70" />
                                                {t.or('home-offline-channels', 'Offline Channels')}
                                            </h3>
                                        </div>
                                        <div className="flex flex-wrap gap-3 px-2 pb-6 relative z-0">
                                            {offlineSearchResults.map((user) => (
                                                <button
                                                    key={user.id}
                                                    onClick={() => setProfileModalUser(user)}
                                                    data-avatar-hover=""
                                                    className="flex items-center gap-3 px-3 py-2 rounded-xl glass-panel !backdrop-blur-none hover:bg-white/[0.05] border border-borderSubtle hover:border-accent/40 transition-colors text-left shadow-sm group w-[180px] sm:w-[200px]"
                                                >
                                                    <div className="w-10 h-10 rounded-full bg-glass flex items-center justify-center overflow-hidden ring-1 ring-borderSubtle group-hover:ring-accent/40 flex-shrink-0">
                                                        {user.thumbnail_url ? (
                                                            <SevenTvAvatar
                                                                cosmeticsId={sevenTvIdForStream(user)}
                                                                px={40}
                                                                motion="hover"
                                                                hoverScope="[data-avatar-hover]"
                                                                src={user.thumbnail_url}
                                                                alt={user.user_name}
                                                                className="w-full h-full object-cover"
                                                            />
                                                        ) : (
                                                            <User size={14} className="text-textSecondary" />
                                                        )}
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <h4 className="text-sm font-semibold text-textPrimary truncate group-hover:text-accent transition-colors">
                                                            {user.user_name}
                                                        </h4>
                                                        <p className="text-[10px] text-textSecondary truncate">
                                                            {user.game_name || 'Channel'}
                                                        </p>
                                                    </div>
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {activeTab === 'recommended' && isLoadingMore && (
                                    <div className="flex justify-center items-center py-6">
                                        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-accent"></div>
                                    </div>
                                )}
                                {activeTab === 'recommended' && !hasMoreRecommended && displayStreams.length > 0 && (
                                    <div className="text-center py-6">
                                        <p className="text-textSecondary text-xs">No more streams</p>
                                    </div>
                                )}
                            </>
                        )}
                        </div>
                    </div>
                )}

                {/* Flying Gift Animation - flies up toward title bar */}
                {flyingDroplet && (
                    <div
                        className="fixed pointer-events-none z-50"
                        style={{
                            left: flyingDroplet?.x ?? 0,
                            top: flyingDroplet?.y ?? 0,
                            transform: 'translate(-50%, -50%)',
                        }}
                    >
                        <div className="animate-fly-up-fade">
                            <AutomationPulse tone="gold">
                                <Package size={24} />
                            </AutomationPulse>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default Home;

