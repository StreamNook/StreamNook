// Discover: Live streams and Categories, with search covering both modes.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { useAppStore } from '../../stores/AppStore';
import { useMobileNavStore } from '../navStore';
import { useHypeTrains } from '../useHypeTrains';
import { SettleIn, useSettleIn } from '../ui/SettleIn';
import { MobileStreamCard } from '../ui/MobileStreamCard';
import { OfflineChannelsGroup } from './OfflineChannelsGroup';
import { readStreamView, writeStreamView, type StreamViewMode } from './FollowingScreen';
import { PullToRefresh } from '../ui/PullToRefresh';
import { SkeletonCards, SkeletonTiles } from '../ui/SkeletonCards';
import { CategoryTile } from '../ui/CategoryTile';
import { TILE_GRID_CLASS } from '../ui/categoryTileLayout';
import { AdaptiveGrid } from '../ui/AdaptiveGrid';
import { Logger } from '../../utils/logger';
import type { TwitchCategory, TwitchStream } from '../../types';
import { bumpPreviewStamp } from '../followRefresh';
import { isTwitchStream, streamKey } from '../../utils/streamProvider';
import { KICK_PLATFORM, PlatformMenu, TWITCH_PLATFORM } from '../ui/PlatformMenu';
import { SegmentedControl } from '../ui/SegmentedControl';
import { ScreenHeader } from '../ui/ScreenHeader';
import { TitleCapsule, ViewMenu } from '../ui/TitleControls';
import { InboxTitleButton } from '../mentions/InboxTitleButton';
import { StreamQueueTitleButton } from '../ui/StreamQueueSheet';
import { SearchField } from '../ui/SearchField';
import { EmptyNote } from '../ui/EmptyNote';
import type { ProviderCategory } from '../../types/providers';
import { KickBrowseBody } from './KickBrowseBody';
import { BrowseTagsBody } from './BrowseTagsBody';
import { useT } from '../../i18n';

type BrowseMode = 'live' | 'categories' | 'tags';
type BrowsePlatform = 'twitch' | 'kick';

const PLATFORM_KEY = 'sn-browse-platform';
function readPlatform(): BrowsePlatform {
  try {
    return localStorage.getItem(PLATFORM_KEY) === 'kick' ? 'kick' : 'twitch';
  } catch {
    return 'twitch';
  }
}
function writePlatform(p: BrowsePlatform): void {
  try {
    localStorage.setItem(PLATFORM_KEY, p);
  } catch {
    /* a remembered tab is a convenience; losing it is fine */
  }
}

/** Stable empty list, so Kick mode hands the hype-train hook nothing to look up. */
const NO_STREAMS: TwitchStream[] = [];

// One page of categories. Twitch orders games only roughly by viewers, so the
// backend sums each game's viewers and sorts the page on that, which is also
// why a page costs a request per game and is worth keeping to a sensible size.
const CATEGORY_PAGE = 40;
const MAX_LOADED_CATEGORIES = 400;

// Top categories, module-cached for the session (pull-to-refresh reloads).
// Carries the paging cursor with the items, so coming back restores the position too.
let topCategoriesCache: {
  items: TwitchCategory[];
  cursor: string | null;
  hasMore: boolean;
} | null = null;

export const BrowseScreen: React.FC = () => {
  const t = useT();
  const recommendedStreams = useAppStore((s) => s.recommendedStreams);
  const loadRecommendedStreams = useAppStore((s) => s.loadRecommendedStreams);
  const startStream = useAppStore((s) => s.startStream);
  const startOfflineChat = useAppStore((s) => s.startOfflineChat);
  const openBrowseCategory = useMobileNavStore((s) => s.openBrowseCategory);

  const [mode, setMode] = useState<BrowseMode>('live');
  const [platform, setPlatform] = useState<BrowsePlatform>(readPlatform);
  const [kickCategory, setKickCategory] = useState<ProviderCategory | null>(null);
  const switchPlatform = (p: BrowsePlatform) => {
    if (p === platform) return;
    setPlatform(p);
    writePlatform(p);
    setQuery('');
    setKickCategory(null);
    if (p === 'kick' && mode === 'tags') setMode('live');
  };
  const [view, setView] = useState<StreamViewMode>(readStreamView);
  const activeHypeTrainChannels = useAppStore((s) => s.activeHypeTrainChannels);
  const watchStreaks = useAppStore((s) => s.watchStreaks);

  const setViewPersisted = (v: StreamViewMode) => {
    setView(v);
    writeStreamView(v);
  };
  const [query, setQuery] = useState('');
  const [streamResults, setStreamResults] = useState<TwitchStream[] | null>(null);
  const [categoryResults, setCategoryResults] = useState<TwitchCategory[] | null>(null);
  const [categories, setCategories] = useState<TwitchCategory[]>(
    () => topCategoriesCache?.items ?? [],
  );
  const categoriesRef = useRef<TwitchCategory[]>(categories);
  categoriesRef.current = categories;
  const [categoriesCursor, setCategoriesCursor] = useState<string | null>(
    () => topCategoriesCache?.cursor ?? null,
  );
  const [hasMoreCategories, setHasMoreCategories] = useState(
    () => topCategoriesCache?.hasMore ?? true,
  );
  const [loadingMore, setLoadingMore] = useState(false);
  const loadingMoreRef = useRef(false);
  const [loadMoreError, setLoadMoreError] = useState(false);
  const emptyPagesRef = useRef(0);
  const moreSentinel = useRef<HTMLDivElement | null>(null);
  const [searching, setSearching] = useState(false);
  const [firstLoad, setFirstLoad] = useState(recommendedStreams.length === 0);
  const [categoriesLoading, setCategoriesLoading] = useState(false);
  const searchSeq = useRef(0);
  const searchInput = useRef<HTMLInputElement | null>(null);
  // Tags mode: the field's Enter goes to BrowseTagsBody, which waits for Rust's answer.
  const tagEnter = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (recommendedStreams.length === 0) {
      void loadRecommendedStreams().finally(() => setFirstLoad(false));
    } else {
      setFirstLoad(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadCategories = async () => {
    setCategoriesLoading(true);
    setLoadMoreError(false);
    emptyPagesRef.current = 0;
    try {
      const [games, cursor] = await invoke<[TwitchCategory[], string | null]>(
        'get_top_games_paginated',
        { cursor: null, limit: CATEGORY_PAGE },
      );
      const items = (games ?? []).slice(0, MAX_LOADED_CATEGORIES);
      const nextHasMore = !!cursor && items.length < MAX_LOADED_CATEGORIES;
      categoriesRef.current = items;
      topCategoriesCache = { items, cursor, hasMore: nextHasMore };
      setCategories(items);
      setCategoriesCursor(cursor);
      setHasMoreCategories(nextHasMore);
    } catch (err) {
      Logger.warn('[BrowseScreen] categories load failed:', err);
    } finally {
      setCategoriesLoading(false);
    }
  };

  const loadMoreCategories = async () => {
    if (loadingMoreRef.current || loadingMore || !hasMoreCategories || !categoriesCursor) return;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    setLoadMoreError(false);
    try {
      const [games, cursor] = await invoke<[TwitchCategory[], string | null]>(
        'get_top_games_paginated',
        { cursor: categoriesCursor, limit: CATEGORY_PAGE },
      );
      const page = games ?? [];
      // Compute synchronously against categoriesRef so React 19 async state
      // updaters never leave reachedCap/addedCount stale (SN-589).
      const prev = categoriesRef.current;
      const seen = new Set(prev.map((c) => c.id));
      const fresh = page.filter((c) => !seen.has(c.id));
      const merged = [...prev, ...fresh].slice(0, MAX_LOADED_CATEGORIES);
      const reachedCap = merged.length >= MAX_LOADED_CATEGORIES;
      if (fresh.length === 0 && page.length === 0) {
        emptyPagesRef.current += 1;
      } else {
        emptyPagesRef.current = 0;
      }
      const nextHasMore = !!cursor && !reachedCap && emptyPagesRef.current < 2;
      categoriesRef.current = merged;
      topCategoriesCache = { items: merged, cursor, hasMore: nextHasMore };
      setCategories(merged);
      setCategoriesCursor(cursor);
      setHasMoreCategories(nextHasMore);
    } catch (err) {
      Logger.warn('[BrowseScreen] categories page failed:', err);
      // Keep pagination recoverable with a retry control instead of permanently
      // sealing the list after one transient network error (SN-589).
      setLoadMoreError(true);
    } finally {
      loadingMoreRef.current = false;
      setLoadingMore(false);
    }
  };

  useEffect(() => {
    if (platform === 'twitch' && mode === 'categories' && categories.length === 0) void loadCategories();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, platform]);

  // Load the next page when the end of the list comes into view.
  //
  // An observer rather than a scroll handler on purpose: this grid lives inside
  // PullToRefresh, which owns native non-passive touch listeners on the same
  // scroller, and adding scroll-position maths beside them is asking for the
  // two to interfere. The observer never touches the event stream.
  useEffect(() => {
    const el = moreSentinel.current;
    if (!el) return;
    if (platform !== 'twitch' || mode !== 'categories' || categoryResults || categoriesLoading || loadMoreError) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) void loadMoreCategories();
      },
      // A screen of lead time, so the next page is usually already there by the
      // time the current one runs out.
      { rootMargin: '600px' },
    );
    io.observe(el);
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [platform, mode, categoryResults, categoriesLoading, categoriesCursor, hasMoreCategories, loadingMore, loadMoreError]);

  const runSearch = async (q: string, seq: number, searchMode: BrowseMode) => {
    try {
      if (searchMode === 'live') {
        const found = await invoke<TwitchStream[]>('search_channels', { query: q });
        if (seq === searchSeq.current) setStreamResults(found);
      } else {
        const found = await invoke<TwitchCategory[]>('search_categories', {
          query: q,
          limit: 40,
        });
        if (seq === searchSeq.current) setCategoryResults(found);
      }
    } catch (err) {
      Logger.warn('[BrowseScreen] search failed:', err);
      if (seq === searchSeq.current) {
        if (searchMode === 'live') setStreamResults([]);
        else setCategoryResults([]);
      }
    } finally {
      if (seq === searchSeq.current) setSearching(false);
    }
  };

  // Debounced search in whichever mode is active.
  useEffect(() => {
    // Kick searches inside its own body.
    if (platform !== 'twitch') {
      setSearching(false);
      return;
    }
    // Tags mode asks Rust for tag names in BrowseTagsBody, never for categories.
    if (mode === 'tags') {
      setSearching(false);
      return;
    }
    const trimmed = query.trim();
    if (!trimmed) {
      setStreamResults(null);
      setCategoryResults(null);
      setSearching(false);
      return;
    }
    setSearching(true);
    const seq = ++searchSeq.current;
    const t = setTimeout(() => void runSearch(trimmed, seq, mode), 350);
    return () => clearTimeout(t);
  }, [query, mode, platform]);

  const refresh = async () => {
    // A pull asks for the current state of everything, previews included.
    bumpPreviewStamp();
    if (mode === 'tags') {
      await loadRecommendedStreams();
      return;
    }
    const trimmed = query.trim();
    if (trimmed) {
      const seq = ++searchSeq.current;
      setSearching(true);
      await runSearch(trimmed, seq, mode);
    } else if (mode === 'live') {
      await loadRecommendedStreams();
    } else {
      await loadCategories();
    }
  };

  const shownStreams = streamResults ?? recommendedStreams;
  // A search also finds channels that are not streaming; Rust marks them
  // `is_live: false` from Twitch's streams answer. They get their own group.
  const liveStreams = useMemo(() => shownStreams.filter((s) => s.is_live !== false), [shownStreams]);
  const offlineChannels = useMemo(() => shownStreams.filter((s) => s.is_live === false), [shownStreams]);
  useHypeTrains(platform === 'twitch' ? shownStreams : NO_STREAMS);
  const shownCategories = categoryResults ?? categories;

  // Keyed on WHICH list is showing, not on its contents. A new search is a new
  // list and settles in; loading the next page of the same list is the same
  // list getting longer, so those rows simply appear.
  // `view` is in the key for the same reason as Following: switching between
  // cards and list reshapes every row, which is worth animating.
  const streamsSettled = useSettleIn(
    !firstLoad && shownStreams.length > 0,
    `${view}:${streamResults ? `q:${query.trim()}` : 'recommended'}`,
  );
  const categoriesSettled = useSettleIn(
    !categoriesLoading && shownCategories.length > 0,
    categoryResults ? `q:${query.trim()}` : 'top',
  );

  return (
    // A result tapped while typing a search opens, and the keyboard goes.
    <div className="flex-1 min-h-0 flex flex-col" data-taps-through-keyboard="">
      <div className="shrink-0">
        {/* The same logo menu Following filters with; switching clears the
            search and any Kick category. The view toggle joins it in the
            title row while the live list shows, so the mode row below holds
            one control and never changes height. */}
        <ScreenHeader title={t('nav-tab-browse')}>
          <TitleCapsule>
            <PlatformMenu options={[TWITCH_PLATFORM, KICK_PLATFORM]} value={platform} onChange={switchPlatform} />
          </TitleCapsule>
          {mode === 'live' && <ViewMenu value={view} onChange={setViewPersisted} />}
          <StreamQueueTitleButton />
          <InboxTitleButton />
        </ScreenHeader>
        <div className="flex flex-col gap-2.5 px-4 pb-2">
          <SearchField
            ref={searchInput}
            value={query}
            onChange={setQuery}
            onKeyDown={(e) => {
              if (mode === 'tags' && e.key === 'Enter' && !e.nativeEvent.isComposing) tagEnter.current?.();
            }}
            placeholder={
              mode === 'tags'
                ? t('home-search-tags')
                : mode === 'live'
                  ? platform === 'kick'
                    ? t('m-browse-screen-search-kick')
                    : t.or('nav-search-placeholder', 'Search channels')
                  : t.or('home-search-placeholder', 'Search categories')
            }
          />
          <div className="flex">
            <SegmentedControl
              label={t('common-show')}
              segments={
                platform === 'twitch'
                  ? [
                      { value: 'live', label: t.or('home-tab-discover', 'Live') },
                      { value: 'categories', label: t('home-tab-categories') },
                      { value: 'tags', label: t('home-tab-tags') },
                    ]
                  : [
                      { value: 'live', label: t.or('home-tab-discover', 'Live') },
                      { value: 'categories', label: t('home-tab-categories') },
                    ]
              }
              value={mode}
              onChange={setMode}
            />
          </div>
        </div>
      </div>
      {/* Touching or scrolling the results puts the keyboard away, so it
          never sits over the list you are reading. */}
      <div className="flex-1 min-h-0 flex flex-col">
        {platform === 'kick' ? (
          <KickBrowseBody
            mode={mode === 'tags' ? 'live' : mode}
            query={query}
            view={view}
            category={kickCategory}
            onPickCategory={(c) => {
              setKickCategory(c);
              setQuery('');
              setMode('live');
            }}
            onClearCategory={() => setKickCategory(null)}
          />
        ) : (
          <PullToRefresh onRefresh={refresh}>
            {mode === 'tags' ? (
              <BrowseTagsBody query={query} streams={recommendedStreams} enterRef={tagEnter} />
            ) : mode === 'live' ? (
              firstLoad || (searching && shownStreams.length === 0) ? (
                <SkeletonCards />
              ) : shownStreams.length === 0 ? (
                <EmptyNote text={streamResults ? t('m-browse-screen-no-channels') : t('m-browse-screen-nothing-to-recommend')} />
              ) : (
                <div className="sn-tabbar-clearance">
                  {liveStreams.length > 0 && (
                    <AdaptiveGrid
                      variant={view === 'list' ? 'row' : 'card'}
                      gap={view === 'list' ? 8 : 12}
                      className="px-4"
                    >
                      {liveStreams.map((s, i) => (
                        <SettleIn key={streamKey(s)} index={i} settled={streamsSettled}>
                          <MobileStreamCard
                            stream={s}
                            hypeTrain={isTwitchStream(s) ? (activeHypeTrainChannels.get(s.user_id) ?? undefined) : undefined}
                            watchStreak={isTwitchStream(s) ? watchStreaks[s.user_id] : undefined}
                            onPress={(stream) => void startStream(stream.user_login, stream)}
                            variant={view === 'list' ? 'row' : 'card'}
                          />
                        </SettleIn>
                      ))}
                    </AdaptiveGrid>
                  )}
                  {offlineChannels.length > 0 && (
                    <OfflineChannelsGroup
                      className={liveStreams.length > 0 ? 'mt-5' : ''}
                      channels={offlineChannels}
                      onOpen={(c) => void startOfflineChat(c.user_login, c)}
                    />
                  )}
                </div>
              )
            ) : categoriesLoading || (searching && shownCategories.length === 0) ? (
              <SkeletonTiles />
            ) : shownCategories.length === 0 ? (
              <EmptyNote
                text={categoryResults ? t('m-browse-screen-no-categories') : t('m-browse-screen-no-categories-yet')}
                hint={null}
              />
            ) : (
              <>
              <div className={`${TILE_GRID_CLASS} px-4`}>
                {shownCategories.map((c, i) => {
                  const tile = (
                    <CategoryTile
                      key={c.id}
                      name={c.name}
                      boxArt={c.box_art_url}
                      viewers={c.viewer_count}
                      viewersText={c.viewers_line}
                      twoLineName={!!categoryResults}
                      onPress={() => openBrowseCategory(c)}
                    />
                  );
                  // Cap entrance animations to the first visible tiles so
                  // scrolling hundreds of categories stays responsive (SN-596).
                  return i < 18 ? (
                    <SettleIn key={c.id} index={i} settled={categoriesSettled}>
                      {tile}
                    </SettleIn>
                  ) : (
                    tile
                  );
                })}
              </div>
              {/* Sits below the grid so coming into view means the list is running
                  out. Only while browsing: search returns one fixed set of results
                  and has no cursor to follow. The tab-bar clearance moved here from
                  the grid so it stays the last thing on the page. */}
              {!categoryResults && (
                <div ref={moreSentinel} className="sn-tabbar-clearance">
                  {loadingMore && (
                    <div className="py-4 text-center text-[12px] text-textMuted">
                      {t('m-browse-screen-loading-more')}
                    </div>
                  )}
                  {!loadingMore && loadMoreError && hasMoreCategories && (
                    <div className="py-4 flex justify-center">
                      <button
                        type="button"
                        onClick={() => void loadMoreCategories()}
                        className="glass-button px-4 py-2 text-[12.5px] font-medium text-textPrimary"
                      >
                        {t('browse-categories-retry')}
                      </button>
                    </div>
                  )}
                  {!loadingMore && !hasMoreCategories && categories.length >= MAX_LOADED_CATEGORIES && (
                    <div className="py-4 text-center text-[12px] text-textMuted">
                      {t('browse-categories-capped', { count: MAX_LOADED_CATEGORIES })}
                    </div>
                  )}
                </div>
              )}
              {categoryResults && <div className="sn-tabbar-clearance" />}
              </>
            )}
          </PullToRefresh>
        )}
      </div>
    </div>
  );
};
