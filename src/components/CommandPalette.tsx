import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Search,
  ArrowDown,
  ArrowUp,
  CornerDownLeft,
  ExternalLink,
  Star,
  X as XIcon,
  Lightbulb,
  Loader2,
} from 'lucide-react';
import { useAppStore } from '../stores/AppStore';
import { useChatUserStore } from '../stores/chatUserStore';
import { useContextMenuStore } from '../stores/contextMenuStore';
import { useFollowsStore } from '../stores/followsStore';
import { useSnippetStore } from '../stores/snippetStore';
import { useStreamQueueStore } from '../stores/streamQueueStore';
import { useInstalledPlugins } from '../stores/installedPluginsStore';
import { usePluginCatalog } from '../stores/pluginCatalogStore';
import {
  getStaticItems,
  getFollowedItems,
  getRecentChatterItems,
  searchAllChannels,
  searchTwitchCategories,
  searchStreamTags,
  scoreItem,
  loadRecentCommandIds,
  pushRecentCommand,
  loadRecentChannels,
  pushRecentChannel,
  recentChannelToItem,
  directChannelUrlItem,
  enrichStreamerDescription,
  getCachedDescription,
  channelDedupeKey,
  dedupePaletteItems,
  type PaletteItem,
  type PaletteSection,
} from '../utils/commandPaletteSources';
import {
  EXACT_MATCH_SCORE,
  compareStreamerItems,
  orderSections,
  sectionMatchTier,
  stillMatchingChannels,
} from '../utils/paletteRank';
import { isTwitchStream } from '../utils/streamProvider';
import { IS_MAC } from '../utils/platform';
import { ChannelResultRow } from './search/ChannelResultRow';
import { PaletteRowIcon } from './search/PaletteRowIcon';
import { useLocale, useT } from '../i18n';
import { slugifyKey } from './settings/_primitives';

const SECTION_ORDER: PaletteSection[] = [
  'Recent',
  'Now Playing',
  'Jump To',
  'Quick Actions',
  'Current Stream',
  'Share',
  'Settings',
  'Categories',
  'Tags',
  'Followed Channels',
  'Recent Chatters',
  'Streamers',
  'Tips',
  'Snippets',
];

const EXACT_FIRST: PaletteSection[] = ['Followed Channels', 'Streamers'];

const JUMP_TO_IDS = [
  'qa.openDrops',
  'qa.openBadges',
  'qa.openWhispers',
  'qa.openLists',
  'qa.openMultiChat',
  'qa.goHome',
  'qa.openSettings',
  'qa.openWhatsNew',
  'qa.openPaletteWiki',
];

const TWITCH_DEBOUNCE_MS = 250;
const CATEGORY_DEBOUNCE_MS = 350;
const TAG_DEBOUNCE_MS = 350;
const MAX_RESULTS_PER_SECTION = 6;
const DESCRIPTION_HOVER_DELAY_MS = 180;

interface FlatRow {
  item: PaletteItem;
  globalIndex: number;
}

interface RenderSection {
  section: PaletteSection;
  rows: FlatRow[];
  headerOverride?: string;
}

interface SearchResults {
  forQuery: string;
  items: PaletteItem[];
}

const EMPTY_RESULTS: SearchResults = { forQuery: '', items: [] };

function resultsFor(queryKey: string, results: SearchResults): PaletteItem[] {
  if (queryKey.length < 2) return [];
  return queryKey.startsWith(results.forQuery) ? results.items : [];
}

function isLocalExactMatch(item: PaletteItem | undefined): boolean {
  if (!item) return false;
  if (item.id.startsWith('streamer.') || item.id.startsWith('category.') || item.id.startsWith('tag.')) {
    return false;
  }
  return (item.score ?? 0) >= EXACT_MATCH_SCORE;
}

export default function CommandPalette() {
  const isOpen = useAppStore((s) => s.isCommandPaletteOpen);
  if (typeof document === 'undefined') return null;
  return createPortal(
    <AnimatePresence>
      {isOpen && <CommandPaletteDialog />}
    </AnimatePresence>,
    document.body,
  );
}

function CommandPaletteDialog() {
  const isOpen = true;
  const closeCommandPalette = useAppStore((s) => s.closeCommandPalette);
  const openedAt = useAppStore((s) => s.commandPaletteOpenedAt);
  const seed = useAppStore((s) => s.commandPaletteSeed);
  const listId = useId();

  const [query, setQuery] = useState(seed);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [channelResultsRaw, setChannelResultsRaw] = useState<SearchResults>(EMPTY_RESULTS);
  const [settledChannelQuery, setSettledChannelQuery] = useState('');
  const [categoryResultsRaw, setCategoryResults] = useState<SearchResults>(EMPTY_RESULTS);
  const [tagResultsRaw, setTagResults] = useState<SearchResults>(EMPTY_RESULTS);
  const queryKey = query.trim();
  const queryLower = queryKey.toLowerCase();
  const channelsLoading = queryKey.length >= 2 && settledChannelQuery !== queryKey;
  const channelResults = stillMatchingChannels(channelResultsRaw.items, queryLower);
  const categoryResults = resultsFor(queryKey, categoryResultsRaw);
  const tagResults = resultsFor(queryKey, tagResultsRaw);
  const [, setEnrichmentTick] = useState(0);

  const followedStreams = useAppStore((s) => s.followedStreams);
  const liveByKey = useFollowsStore((s) => s.liveByKey);
  const currentStream = useAppStore((s) => s.currentStream);
  const chatUsersVersion = useChatUserStore((s) => s.users);
  const snippetFavoritesVersion = useSnippetStore((s) => s.favoriteIds);
  const snippetAliasesVersion = useSnippetStore((s) => s.aliases);
  const snippetCustomVersion = useSnippetStore((s) => s.customSnippets);
  const streamQueueCount = useStreamQueueStore((s) => s.items.length);
  const installedPluginsVersion = useInstalledPlugins((s) => s.plugins);
  const pluginCatalogVersion = usePluginCatalog((s) => s.catalog);
  const { revision: localeRevision } = useLocale();
  const t = useT();

  const queryRef = useRef('');
  useEffect(() => {
    queryRef.current = query;
  }, [query]);

  const [focusRequest, setFocusRequest] = useState(0);
  useEffect(() => {
    if (focusRequest === 0) return;
    inputRef.current?.focus();
    inputRef.current?.select();
  }, [focusRequest]);

  useEffect(() => {
    const onWindowKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (!useAppStore.getState().isCommandPaletteOpen || useContextMenuStore.getState().isOpen) return;
      e.preventDefault();
      e.stopPropagation();
      closeCommandPalette();
    };
    window.addEventListener('keydown', onWindowKeyDown, true);
    return () => window.removeEventListener('keydown', onWindowKeyDown, true);
  }, [closeCommandPalette]);

  const searchSeqRef = useRef(0);
  const categoryDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tagDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const enrichDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (categoryDebounceRef.current) clearTimeout(categoryDebounceRef.current);
      if (tagDebounceRef.current) clearTimeout(tagDebounceRef.current);
      if (enrichDebounceRef.current) clearTimeout(enrichDebounceRef.current);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    queueMicrotask(() => inputRef.current?.focus());
  }, [isOpen]);

  useEffect(() => {
    const seq = ++searchSeqRef.current;
    if (!isOpen || queryKey.length < 2) return;
    const timer = window.setTimeout(() => {
      void searchAllChannels(queryKey, t, (partial) => {
        if (!mountedRef.current || searchSeqRef.current !== seq) return;
        setChannelResultsRaw({ forQuery: queryKey, items: partial });
      }).then((finalItems) => {
        if (!mountedRef.current || searchSeqRef.current !== seq) return;
        if (finalItems) setChannelResultsRaw({ forQuery: queryKey, items: finalItems });
        setSettledChannelQuery(queryKey);
      });
    }, TWITCH_DEBOUNCE_MS);
    return () => {
      window.clearTimeout(timer);
      searchSeqRef.current += 1;
    };
  }, [queryKey, isOpen, t]);

  useEffect(() => {
    if (!isOpen) return;
    if (categoryDebounceRef.current) clearTimeout(categoryDebounceRef.current);
    if (query.trim().length < 2) return;
    categoryDebounceRef.current = setTimeout(() => {
      const issued = query.trim();
      void searchTwitchCategories(issued, t).then((items) => {
        if (!mountedRef.current) return;
        if (queryRef.current.trim() === issued) setCategoryResults({ forQuery: issued, items });
      });
    }, CATEGORY_DEBOUNCE_MS);
    return () => {
      if (categoryDebounceRef.current) clearTimeout(categoryDebounceRef.current);
    };
  }, [query, isOpen, t]);

  // Debounced Twitch tag search
  useEffect(() => {
    if (!isOpen) return;
    if (tagDebounceRef.current) clearTimeout(tagDebounceRef.current);
    if (query.trim().length < 2) return;
    tagDebounceRef.current = setTimeout(() => {
      const issued = query.trim();
      void searchStreamTags(issued, t).then((items) => {
        if (!mountedRef.current) return;
        if (queryRef.current.trim() === issued) setTagResults({ forQuery: issued, items });
      });
    }, TAG_DEBOUNCE_MS);
    return () => {
      if (tagDebounceRef.current) clearTimeout(tagDebounceRef.current);
    };
  }, [query, isOpen, t]);

  const sections = useMemo<RenderSection[]>(() => {
    if (!isOpen) return [];
    void installedPluginsVersion;
    void pluginCatalogVersion;
    void localeRevision;
    const followed = getFollowedItems(t, followedStreams, liveByKey);
    const chatters = getRecentChatterItems(t, chatUsersVersion);
    const staticItems = getStaticItems(
      t,
      {
        favoriteIds: snippetFavoritesVersion,
        aliases: snippetAliasesVersion,
        customSnippets: snippetCustomVersion,
      },
      streamQueueCount,
    );

    if (!queryLower) {
      const recentIds = loadRecentCommandIds();
      const allKnown = new Map<string, PaletteItem>();
      for (const it of [...staticItems, ...followed, ...chatters]) allKnown.set(it.id, it);
      const followedByDedupeKey = new Map<string, PaletteItem>();
      for (const it of followed) followedByDedupeKey.set(channelDedupeKey(it), it);
      const recentChannelsById = new Map(loadRecentChannels().map((c) => [c.id, c]));

      const recentItems: PaletteItem[] = [];
      const seenRecent = new Set<string>();
      for (const id of recentIds) {
        const known = allKnown.get(id);
        let resolved: PaletteItem | undefined;
        if (known) {
          resolved = known;
        } else {
          const snap = recentChannelsById.get(id);
          if (snap) {
            const hydrated = recentChannelToItem(snap, t);
            resolved = followedByDedupeKey.get(channelDedupeKey(hydrated)) ?? hydrated;
          }
        }
        if (!resolved) continue;
        const key = channelDedupeKey(resolved);
        if (seenRecent.has(key)) continue;
        seenRecent.add(key);
        recentItems.push({ ...resolved, section: 'Recent' });
      }

      const nowPlayingItems: PaletteItem[] = currentStream
        ? staticItems
            .filter((i) => i.section === 'Current Stream' && !i.id.startsWith('cs.social.'))
            .slice(0, 5)
            .map((i) => ({ ...i, section: 'Now Playing' as const }))
        : [];
      const nowPlayingSocials: PaletteItem[] = currentStream
        ? staticItems
            .filter((i) => i.id.startsWith('cs.social.'))
            .slice(0, 4)
            .map((i) => ({ ...i, section: 'Now Playing' as const }))
        : [];

      const jumpToById = new Map(staticItems.map((i) => [i.id, i]));
      const jumpToItems: PaletteItem[] = JUMP_TO_IDS.flatMap((id) => {
        const it = jumpToById.get(id);
        return it ? [{ ...it, section: 'Jump To' as const }] : [];
      });

      const tipsItems: PaletteItem[] = [
        {
          id: 'tip.search',
          section: 'Tips',
          title: t('command-palette-tip-search-title'),
          subtitle: t('command-palette-tip-search-subtitle'),
          keywords: 'search streamer game twitch kick youtube tiktok',
          icon: { kind: 'lucide', name: 'search' },
          keepOpen: true,
          skipRecent: true,
          run: () => {
            setQuery('');
            setFocusRequest((n) => n + 1);
          },
        },
        {
          id: 'tip.snippets',
          section: 'Tips',
          title: t('command-palette-tip-snippets-title'),
          subtitle: t('command-palette-tip-snippets-subtitle'),
          keywords: 'snippets copypasta library favorites alias settings',
          icon: { kind: 'lucide', name: 'sparkles' },
          run: () => useAppStore.getState().openSettings('Command Palette'),
        },
      ];

      const composed = [
        ...recentItems,
        ...nowPlayingItems,
        ...nowPlayingSocials,
        ...jumpToItems,
        ...tipsItems,
      ];
      const grouped = groupAndOrder(composed);
      if (currentStream) {
        for (const section of grouped) {
          if (section.section !== 'Now Playing') continue;
          const parts = [currentStream.user_name || currentStream.user_login];
          if (currentStream.game_name) parts.push(currentStream.game_name);
          if (typeof currentStream.viewer_count === 'number' && currentStream.viewer_count > 0) {
            parts.push(t('viewers-count', { count: currentStream.viewer_count }));
          }
          section.headerOverride = t('command-palette-now-playing-header', { details: parts.join(' · ') });
        }
      }
      return grouped;
    }

    const directUrlItem = directChannelUrlItem(query, t);
    const pool: PaletteItem[] = [
      ...staticItems,
      ...followed,
      ...chatters,
      ...channelResults,
      ...(directUrlItem ? [directUrlItem] : []),
      ...categoryResults,
      ...tagResults,
    ];

    const unique = dedupePaletteItems(pool);

    const scored: PaletteItem[] = [];
    for (const item of unique) {
      const score = scoreItem(item, queryLower);
      if (score < 0) continue;
      scored.push({ ...item, score });
    }
    return groupAndOrder(scored);
  }, [
    query,
    queryLower,
    channelResults,
    categoryResults,
    tagResults,
    followedStreams,
    liveByKey,
    currentStream,
    chatUsersVersion,
    snippetFavoritesVersion,
    snippetAliasesVersion,
    snippetCustomVersion,
    streamQueueCount,
    localeRevision,
    t,
    installedPluginsVersion,
    pluginCatalogVersion,
    isOpen,
  ]);

  useEffect(() => {
    if (!isTwitchStream(currentStream) || !currentStream?.user_id || !currentStream.user_login) return;
    void enrichStreamerDescription(currentStream.user_id, currentStream.user_login).then(() => {
      if (!mountedRef.current) return;
      setEnrichmentTick((t) => t + 1);
    });
  }, [currentStream]);

  const flatRows = useMemo<FlatRow[]>(() => {
    const flat: FlatRow[] = [];
    let i = 0;
    for (const sec of sections) {
      for (const row of sec.rows) {
        flat.push({ item: row.item, globalIndex: i++ });
      }
    }
    return flat;
  }, [sections]);

  if (activeId === null && flatRows.length > 0 && isLocalExactMatch(flatRows[0].item)) {
    setActiveId(flatRows[0].item.id);
  }

  const foundIndex = activeId ? flatRows.findIndex((r) => r.item.id === activeId) : -1;
  const activeIndex = foundIndex >= 0 ? foundIndex : 0;

  useEffect(() => {
    if (!listRef.current) return;
    const el = listRef.current.querySelector<HTMLElement>(`[data-row-index="${activeIndex}"]`);
    if (el) el.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  useEffect(() => {
    if (enrichDebounceRef.current) clearTimeout(enrichDebounceRef.current);
    const row = flatRows[activeIndex];
    if (!row?.item.twitchUserId) return;
    const userId = row.item.twitchUserId;
    if (getCachedDescription(userId)) return;
    const loginGuess = (row.item.keywords ?? '').split(/\s+/)[0] ?? row.item.title.toLowerCase();
    enrichDebounceRef.current = setTimeout(() => {
      void enrichStreamerDescription(userId, loginGuess).then((desc) => {
        if (!mountedRef.current) return;
        if (desc) setEnrichmentTick((t) => t + 1);
      });
    }, DESCRIPTION_HOVER_DELAY_MS);
    return () => {
      if (enrichDebounceRef.current) clearTimeout(enrichDebounceRef.current);
    };
  }, [activeIndex, flatRows]);

  function executeRow(row: FlatRow | undefined) {
    if (!row) return;
    if (!row.item.skipRecent) {
      pushRecentCommand(row.item.id);
      if (row.item.channel) pushRecentChannel(row.item);
    }
    if (!row.item.keepOpen) {
      closeCommandPalette();
    }
    queueMicrotask(() => {
      try {
        const result = row.item.run();
        if (result && typeof (result as Promise<void>).catch === 'function') {
          (result as Promise<void>).catch(() => {});
        }
      } catch {
        return;
      }
    });
  }

  function addRowToMultiNook(row: FlatRow | undefined) {
    const add = row?.item.channel?.onAddToMultiNook;
    if (!row || !add) return;
    pushRecentCommand(row.item.id);
    pushRecentChannel(row.item);
    closeCommandPalette();
    queueMicrotask(() => {
      try {
        add();
      } catch {
        return;
      }
    });
  }

  function selectRowIndex(idx: number) {
    const target = flatRows[idx];
    if (!target) return;
    setActiveId(target.item.id);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (flatRows.length === 0) return;
      selectRowIndex((activeIndex + 1) % flatRows.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (flatRows.length === 0) return;
      selectRowIndex((activeIndex - 1 + flatRows.length) % flatRows.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const current = flatRows[activeIndex];
      if ((e.ctrlKey || e.metaKey) && current?.item.channel?.onAddToMultiNook) {
        addRowToMultiNook(current);
      } else {
        executeRow(current);
      }
    } else if (e.key === 'Escape') {
      if (!useAppStore.getState().isCommandPaletteOpen || useContextMenuStore.getState().isOpen) return;
      e.preventDefault();
      closeCommandPalette();
    } else if (e.key === 'Home') {
      e.preventDefault();
      selectRowIndex(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      selectRowIndex(Math.max(0, flatRows.length - 1));
    }
  }

  const placeholder = t('palette-placeholder');
  const activeRow = flatRows[activeIndex];
  const activeRowId = activeRow ? `${listId}-opt-${activeIndex}` : undefined;
  const activeHasMultiNook = Boolean(activeRow?.item.channel?.onAddToMultiNook);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.12 }}
      className="fixed inset-0 z-[var(--sn-z-command-palette)] flex items-start justify-center bg-black/40 backdrop-blur-2xl pt-[10vh]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) closeCommandPalette();
      }}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={t('command-palette-aria')}
        initial={{ opacity: 0, scale: 0.97, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 12 }}
        transition={{ type: 'spring', stiffness: 350, damping: 28 }}
        className="liquid-glass-panel !rounded-2xl w-[94vw] max-w-[760px] overflow-hidden flex flex-col"
        onKeyDown={onKeyDown}
      >
        <div className="flex items-center gap-3 px-5 py-4 border-b border-borderSubtle">
          <Search size={18} className="text-textMuted flex-shrink-0" aria-hidden />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded={flatRows.length > 0}
            aria-controls={listId}
            aria-activedescendant={activeRowId}
            aria-label={placeholder}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveId(null);
            }}
            placeholder={placeholder}
            className="flex-1 bg-transparent border-none outline-none text-base text-textPrimary placeholder:text-textMuted"
            spellCheck={false}
            autoComplete="off"
          />
          {channelsLoading && flatRows.length > 0 && (
            <Loader2 size={14} className="animate-spin text-textMuted shrink-0" aria-hidden />
          )}
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setActiveId(null);
                inputRef.current?.focus();
              }}
              className="text-textMuted hover:text-textPrimary p-1 rounded transition-colors"
              aria-label={t('common-clear-search')}
            >
              <XIcon size={14} />
            </button>
          )}
        </div>

        <div ref={listRef} id={listId} role="listbox" className="max-h-[68vh] overflow-y-auto scrollbar-thin py-2">
          {flatRows.length === 0 ? (
            channelsLoading ? (
              <div className="flex items-center justify-center gap-2 px-6 py-10 text-sm text-textMuted">
                <Loader2 size={14} className="animate-spin" aria-hidden />
                <span>{t('command-palette-searching-channels')}</span>
              </div>
            ) : (
              <EmptyMessage query={query} />
            )
          ) : (
            sections.map((sec) => (
              <SectionBlock
                key={sec.section}
                section={sec}
                listId={listId}
                stamp={openedAt}
                activeIndex={activeIndex}
                onActivate={(idx) => selectRowIndex(idx)}
                onPick={(idx) => executeRow(flatRows[idx])}
                onAddMultiNook={(idx) => addRowToMultiNook(flatRows[idx])}
              />
            ))
          )}
        </div>

        <div className="flex items-center justify-between gap-3 px-5 py-2.5 border-t border-borderSubtle text-[10px] uppercase tracking-wider text-textMuted bg-textPrimary/[0.03]">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <span className="inline-grid h-4 min-w-[1rem] place-items-center rounded border border-borderSubtle bg-glass/40 px-1 text-textSecondary">
                <ArrowUp size={10} />
              </span>
              <span className="inline-grid h-4 min-w-[1rem] place-items-center rounded border border-borderSubtle bg-glass/40 px-1 text-textSecondary">
                <ArrowDown size={10} />
              </span>
              <span>{t('palette-hint-navigate')}</span>
            </span>
            <HintChip icon={<CornerDownLeft size={10} />} label={t('palette-hint-open')} />
            {activeHasMultiNook && (
              <HintChip
                icon={<span className="font-semibold">{IS_MAC ? '⌘↵' : 'Ctrl+↵'}</span>}
                label="MultiNook"
              />
            )}
            <HintChip icon={<span className="font-semibold">Esc</span>} label={t('common-close')} />
          </div>
          <div className="flex items-center gap-3">
            {flatRows.length > 0 && (
              <span>{t('palette-result-count', { count: flatRows.length })}</span>
            )}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

function EmptyMessage({ query }: { query: string }) {
  const t = useT();
  return (
    <div className="px-6 py-10 text-center">
      <div className="text-sm text-textSecondary">{t('settings-search-empty', { query: query.trim() })}</div>
      <div className="mt-1 text-xs text-textMuted">{t('palette-empty-hint')}</div>
    </div>
  );
}

interface SectionBlockProps {
  section: RenderSection;
  listId: string;
  stamp: number;
  activeIndex: number;
  onActivate: (idx: number) => void;
  onPick: (idx: number) => void;
  onAddMultiNook: (idx: number) => void;
}

function SectionBlock({
  section,
  listId,
  stamp,
  activeIndex,
  onActivate,
  onPick,
  onAddMultiNook,
}: SectionBlockProps) {
  const t = useT();
  const headerLabel = section.headerOverride ?? t.or(`palette-section-${slugifyKey(section.section)}`, section.section);
  const isTips = section.section === 'Tips';
  return (
    <div className="mb-2 last:mb-0">
      <div className="flex items-center gap-1.5 px-5 pt-3 pb-1.5 text-[11px] uppercase tracking-[0.12em] text-textMuted font-medium">
        {isTips && (
          <Lightbulb
            size={12}
            strokeWidth={2.2}
            className="text-amber-400 [html[data-theme-tone=light]_&]:text-amber-700"
            aria-hidden
          />
        )}
        <span className="truncate">{headerLabel}</span>
      </div>
      {section.rows.map((row) => {
        const isActive = activeIndex === row.globalIndex;
        const rowId = `${listId}-opt-${row.globalIndex}`;
        const cachedDesc = row.item.twitchUserId ? getCachedDescription(row.item.twitchUserId) : undefined;
        const details = row.item.details ?? cachedDesc;
        const detailsClamp = row.item.section === 'Snippets' ? 'line-clamp-4' : 'line-clamp-3';
        if (row.item.channel) {
          return (
            <ChannelResultRow
              key={row.item.id}
              id={rowId}
              item={row.item}
              active={isActive}
              details={details}
              stamp={stamp}
              rowIndex={row.globalIndex}
              onHover={() => onActivate(row.globalIndex)}
              onPick={() => onPick(row.globalIndex)}
              onAddMultiNook={
                row.item.channel.onAddToMultiNook ? () => onAddMultiNook(row.globalIndex) : undefined
              }
            />
          );
        }
        return (
          <div
            key={row.item.id}
            id={rowId}
            role="option"
            aria-selected={isActive}
            tabIndex={-1}
            data-row-index={row.globalIndex}
            onMouseDown={(e) => e.preventDefault()}
            onMouseMove={() => onActivate(row.globalIndex)}
            onClick={() => onPick(row.globalIndex)}
            className={`relative mx-2 flex cursor-pointer rounded-lg ${
              isActive && details ? 'items-start' : 'items-center'
            } gap-3.5 px-3 py-2.5 text-left transition-colors ${
              isActive
                ? 'bg-textPrimary/[0.08] text-textPrimary'
                : 'text-textSecondary hover:bg-textPrimary/[0.04] hover:text-textPrimary'
            }`}
          >
            {isActive && (
              <span
                aria-hidden
                className="pointer-events-none absolute left-1 top-2 bottom-2 w-[3px] rounded-full bg-accent/85"
              />
            )}
            <PaletteRowIcon item={row.item} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="truncate text-[14px] font-medium">{row.item.title}</span>
                {row.item.favorite && (
                  <Star
                    size={11}
                    className="flex-shrink-0 fill-amber-400 text-amber-400"
                    aria-label={t('common-favorite')}
                  />
                )}
              </div>
              {row.item.subtitle && (
                <div className="truncate text-[11.5px] text-textMuted">{row.item.subtitle}</div>
              )}
              {isActive && details && (
                <div className={`mt-1.5 text-[11.5px] text-textSecondary ${detailsClamp} whitespace-pre-line leading-relaxed`}>
                  {details}
                </div>
              )}
            </div>
            {(row.item.external || row.item.shortcut) && (
              <span className="ml-auto flex flex-shrink-0 items-center gap-2 self-center">
                {row.item.external && (
                  <ExternalLink size={12} className="text-textMuted" aria-hidden />
                )}
                {row.item.shortcut && (
                  <kbd className="sn-keycap sn-keycap--xs">{row.item.shortcut}</kbd>
                )}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

function HintChip({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <span className="inline-flex items-center gap-1">
      <span className="inline-grid h-4 min-w-[1rem] place-items-center rounded border border-borderSubtle bg-glass/40 px-1 text-textSecondary">
        {icon}
      </span>
      {label && <span>{label}</span>}
    </span>
  );
}

function groupAndOrder(items: PaletteItem[]): RenderSection[] {
  const bySection = new Map<PaletteSection, PaletteItem[]>();
  for (const it of items) {
    const list = bySection.get(it.section) ?? [];
    list.push(it);
    bySection.set(it.section, list);
  }
  const orderedSections = orderSections(SECTION_ORDER, items, EXACT_FIRST);
  const orderRank = new Map<PaletteSection, number>();
  orderedSections.forEach((s, idx) => orderRank.set(s, idx));

  const ranked: Array<{ section: PaletteSection; list: PaletteItem[]; bestTier: number }> = [];
  for (const section of orderedSections) {
    const list = bySection.get(section);
    if (!list || list.length === 0) continue;
    if (section === 'Snippets') {
      list.sort((a, b) => {
        if (!!a.favorite !== !!b.favorite) return a.favorite ? -1 : 1;
        return (b.score ?? 0) - (a.score ?? 0);
      });
    } else if (section === 'Streamers') {
      list.sort(compareStreamerItems);
    } else {
      list.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
    }
    const bestTier = list.reduce((max, it) => {
      let tier = sectionMatchTier(it.score ?? 0);
      if (section === 'Streamers' && it.channel !== undefined && !it.channel.live) {
        tier = Math.min(tier, 2);
      }
      return Math.max(max, tier);
    }, 0);
    ranked.push({ section, list, bestTier });
  }

  ranked.sort((a, b) => {
    if (b.bestTier !== a.bestTier) return b.bestTier - a.bestTier;
    return (orderRank.get(a.section) ?? 0) - (orderRank.get(b.section) ?? 0);
  });

  const out: RenderSection[] = [];
  let globalIndex = 0;
  for (const { section, list } of ranked) {
    const cap =
      section === 'Snippets' || section === 'Quick Actions'
        ? 10
        : section === 'Jump To' || section === 'Now Playing' || section === 'Tips'
          ? 12
          : MAX_RESULTS_PER_SECTION;
    const trimmed = list.slice(0, cap);
    out.push({
      section,
      rows: trimmed.map((item) => ({ item, globalIndex: globalIndex++ })),
    });
  }
  return out;
}
