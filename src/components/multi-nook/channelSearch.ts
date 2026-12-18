import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { searchPlatforms } from '../../services/platformSearch';
import type { FavoriteChannel, TwitchStream } from '../../types';
import { useAppStore } from '../../stores/AppStore';
import { useFollowsStore } from '../../stores/followsStore';
import { useFavoritesStore } from '../../stores/favoritesStore';
import { Logger } from '../../utils/logger';
import { makeKey, parseKey } from '../../utils/providerKey';
import { streamProvider } from '../../utils/streamProvider';
import { PROVIDER_WATCH, type ProviderId } from '../../types/providers';
import { sevenTvIdForStream } from '../../services/sevenTvPictures';

/** Normalized shape so live follows and search results from any platform render
 *  through one row. `provider` absent means Twitch, matching the convention on
 *  MultiNookSlot and MultiNookPresetChannel. */
export interface ChannelItem {
  id: string;
  login: string;
  displayName: string;
  avatarUrl?: string;
  isLive: boolean;
  gameName?: string;
  source: 'following' | 'search';
  provider?: ProviderId;
  /** An offline suggestion's last broadcast (RFC 3339), when known. */
  lastLiveAt?: string | null;
}

/** The identity of a picker row. Composite ALWAYS, via makeKey, never streamKey:
 *  streamKey returns a BARE login for Twitch, so an exclude set built one way and
 *  read the other silently stops excluding anything. */
export function itemKey(it: Pick<ChannelItem, 'provider' | 'login'>): string {
  return makeKey(it.provider ?? 'twitch', it.login);
}

/** The cosmetics id a picker row's 7TV picture is looked up by, or null where
 *  the row's id is not the account id 7TV keys on (a Kick favourite carries
 *  its slug; a row without a user id carries its login). */
export function itemSevenTvId(it: Pick<ChannelItem, 'provider' | 'id'>): string | null {
  return sevenTvIdForStream({ provider: it.provider ?? 'twitch', user_id: it.id });
}

export const DEFAULT_AVATAR =
  'https://static-cdn.jtvnw.net/user-default-pictures-uv/75305d54-c7cc-40d1-bb9c-91c46bf27829-profile_image-70x70.png';

/** Followed-streams thumbnails are stream previews carrying {width}x{height} placeholders that
 *  won't load as-is, so prefer a real profile image and only fall back to a sized preview. */
export function resolveAvatar(profileImageUrl?: string, thumbnailUrl?: string): string | undefined {
  if (profileImageUrl) return profileImageUrl;
  if (thumbnailUrl) return thumbnailUrl.replace('{width}', '150').replace('{height}', '150');
  return undefined;
}

/** A row from the followed-live lists. Twitch's endpoint only returns live
 *  channels, but provider rows come from a poller snapshot that can hold a stale
 *  entry, so trust the row's own flag when it carries one. */
export function streamToItem(s: TwitchStream): ChannelItem {
  const provider = streamProvider(s);
  return {
    id: s.user_id,
    login: s.user_login,
    displayName: s.user_name || s.user_login,
    avatarUrl: resolveAvatar(s.profile_image_url, s.thumbnail_url),
    isLive: s.is_live ?? true,
    gameName: s.game_name,
    source: 'following',
    provider: provider === 'twitch' ? undefined : provider,
  };
}

export function resultToItem(r: TwitchStream, provider: ProviderId = 'twitch'): ChannelItem {
  const login = r.user_login || '';
  return {
    // A provider row's user_id is #[serde(default)], so it can be an empty
    // string. Falling back to the login keeps the row addressable, and keeps
    // React keys unique once itemKey wraps it.
    id: r.user_id || login,
    login,
    displayName: r.user_name || login,
    avatarUrl: resolveAvatar(r.profile_image_url, r.thumbnail_url),
    isLive: r.is_live ?? false,
    gameName: r.game_name,
    source: 'search',
    provider: provider === 'twitch' ? undefined : provider,
  };
}

/** Live follows, minus anything the caller excludes, filtered by the typed query.
 *  Exported pure so the key-space behaviour is testable without a DOM. */
export function filterFollowing(
  items: ChannelItem[],
  excludeKeys: Set<string>,
  query: string,
): ChannelItem[] {
  const kept = items.filter((it) => !excludeKeys.has(itemKey(it)));
  if (!query) return kept;
  // Substring display matching, deliberately NOT key comparison: this is an OR
  // chain that can only ADD rows, and folding it into the key space would break
  // matching on display name and category.
  return kept.filter(
    (it) =>
      it.login.toLowerCase().includes(query) ||
      it.displayName.toLowerCase().includes(query) ||
      (it.gameName || '').toLowerCase().includes(query),
  );
}

/** Channels you care about that are offline right now, as chat suggestions:
 *  favorites on every platform and offline Twitch follows, the most recently
 *  live first (favorites win ties), minus anything live, excluded or not
 *  matching the query. Pure, so the key space and order are testable. */
export function offlineSuggestions({
  favorites,
  offlineFollows,
  lastBroadcasts,
  liveKeys,
  excludeKeys,
  query,
  providers,
  limit = 5,
}: {
  favorites: FavoriteChannel[];
  offlineFollows: TwitchStream[];
  /** Twitch user id -> last broadcast, from the Home snapshot. */
  lastBroadcasts: Record<string, string | null>;
  /** Composite keys of channels live right now. */
  liveKeys: Set<string>;
  excludeKeys: Set<string>;
  query: string;
  providers: ProviderId[];
  limit?: number;
}): ChannelItem[] {
  const byKey = new Map<string, ChannelItem & { favorite: boolean }>();
  for (const f of favorites) {
    if (!providers.includes(f.provider) || !f.channel) continue;
    const twitch = f.provider === 'twitch';
    const item = {
      id: twitch ? f.id : f.channel,
      login: f.channel,
      displayName: f.display_name || f.channel,
      avatarUrl: f.avatar,
      isLive: false,
      source: 'following' as const,
      provider: twitch ? undefined : f.provider,
      lastLiveAt: twitch ? (lastBroadcasts[f.id] ?? null) : null,
      favorite: true,
    };
    byKey.set(itemKey(item), item);
  }
  if (providers.includes('twitch')) {
    for (const s of offlineFollows) {
      if (streamProvider(s) !== 'twitch' || !s.user_login) continue;
      const key = makeKey('twitch', s.user_login);
      if (byKey.has(key)) continue;
      byKey.set(key, {
        id: s.user_id,
        login: s.user_login,
        displayName: s.user_name || s.user_login,
        avatarUrl: resolveAvatar(s.profile_image_url, s.thumbnail_url),
        isLive: false,
        source: 'following',
        lastLiveAt: lastBroadcasts[s.user_id] ?? null,
        favorite: false,
      });
    }
  }
  const time = (iso: string | null | undefined) => (iso ? Date.parse(iso) || 0 : 0);
  return [...byKey.entries()]
    .filter(([key]) => !liveKeys.has(key) && !excludeKeys.has(key))
    .map(([, item]) => item)
    .filter(
      (it) => !query || it.login.toLowerCase().includes(query) || it.displayName.toLowerCase().includes(query),
    )
    .sort((a, b) => time(b.lastLiveAt) - time(a.lastLiveAt) || Number(b.favorite) - Number(a.favorite))
    .slice(0, limit)
    .map(({ favorite: _favorite, ...item }) => item);
}

/** Search results, minus anything excluded or already shown as a live follow. */
export function filterSearch(
  items: ChannelItem[],
  excludeKeys: Set<string>,
  followingKeys: Set<string>,
): ChannelItem[] {
  const seen = new Set<string>();
  return items.filter((it) => {
    if (!it.login) return false;
    const key = itemKey(it);
    // Two platforms can return the same login, so dedupe on the composite key
    // rather than letting the second row erase the first.
    if (excludeKeys.has(key) || followingKeys.has(key) || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Order the merged result set so non-Twitch hits are actually visible.
 *
 *  Twitch matches fuzzily and readily returns eight rows; the other platforms
 *  return one or two at most, because Kick's "search" is an exact-slug jump and
 *  YouTube's is a live lookup. Appending them therefore buried every non-Twitch
 *  result below the fold of a short dropdown.
 *
 *  MEASURED 2026-08-28: with the platforms appended, a YouTube hit for a query
 *  that matched it landed at position NINE. A reviewer with devtools open
 *  concluded the picker searched Twitch only, and was wrong but reasonably so.
 *  A multi-platform picker that is multi-platform only if you scroll is not one.
 *
 *  Twitch keeps the lead because it is the primary platform and the common case,
 *  but only a few rows of it before the others get their turn. */
export function rankResults(twitch: ChannelItem[], others: ChannelItem[]): ChannelItem[] {
  if (others.length === 0) return twitch;
  /** Twitch rows shown before the other platforms get a turn. Small enough that
   *  the first non-Twitch hit is on screen in a short dropdown. */
  const TWITCH_LEAD = 4;
  return [...twitch.slice(0, TWITCH_LEAD), ...others, ...twitch.slice(TWITCH_LEAD)];
}

const WATCH_URL_RE = /^(?:https?:\/\/)?(?:www\.|m\.)?(?:twitch\.tv|kick\.com|youtube\.com|youtu\.be|tiktok\.com)\//i;

/** True when the input looks like a pasted stream watch URL. */
export function isWatchUrl(raw: string): boolean {
  return WATCH_URL_RE.test(raw.trim());
}

/** Read a channel the user typed or pasted by hand. Accepts watch URLs
 *  (twitch.tv/name, kick.com/slug, youtube.com/watch?v=... / youtu.be/... / @handle,
 *  tiktok.com/@user), leading `@` on bare Twitch logins, and the app's own
 *  `provider:channel` form (e.g. `kick:xqc`).
 *
 *  Rejects multi-word queries, punctuation, and unrecognised colon prefixes so
 *  normal search phrases never turn into broken "+ Add ..." tiles. */
export function parseTypedChannel(raw: string): { provider: ProviderId; channel: string } | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Match pasted watch URLs before colon checks so `https://...` works seamlessly.
  const twitchUrl = trimmed.match(/^(?:https?:\/\/)?(?:www\.|m\.)?twitch\.tv\/([a-zA-Z0-9_]+)(?:[/?#]|$)/i);
  if (twitchUrl) {
    const login = twitchUrl[1].toLowerCase();
    if (!['videos', 'directory', 'downloads', 'settings', 'moderator', 'popout', 'u', 'p'].includes(login)) {
      return { provider: 'twitch', channel: login };
    }
    return null;
  }
  const kickUrl = trimmed.match(/^(?:https?:\/\/)?(?:www\.)?kick\.com\/([a-zA-Z0-9_-]+)(?:[/?#]|$)/i);
  if (kickUrl) {
    const slug = kickUrl[1].toLowerCase();
    if (!['categories', 'browse', 'following', 'video', 'videos'].includes(slug)) {
      return { provider: 'kick', channel: slug };
    }
    return null;
  }
  const ytWatch = trimmed.match(/^(?:https?:\/\/)?(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|live\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{6,})/i);
  if (ytWatch) {
    return { provider: 'youtube', channel: ytWatch[1] };
  }
  const ytHandle = trimmed.match(/^(?:https?:\/\/)?(?:www\.|m\.)?youtube\.com\/(@[a-zA-Z0-9._-]+)(?:[/?#]|$)/i);
  if (ytHandle) {
    return { provider: 'youtube', channel: ytHandle[1] };
  }
  const tiktokUrl = trimmed.match(/^(?:https?:\/\/)?(?:www\.|m\.)?tiktok\.com\/@([a-zA-Z0-9._-]+)(?:[/?#]|$)/i);
  if (tiktokUrl) {
    return { provider: 'tiktok', channel: tiktokUrl[1].toLowerCase() };
  }

  const normalized = !trimmed.includes(':') ? trimmed.replace(/^@+/, '') : trimmed;
  if (!normalized || /\s/.test(normalized)) return null;
  const { provider, channel } = parseKey(normalized);
  if (!channel || channel.includes(':')) return null;

  if (provider === 'twitch' && !/^[a-z0-9_]{1,25}$/i.test(channel)) return null;
  if (provider === 'kick' && !/^[a-z0-9_-]{1,50}$/i.test(channel)) return null;
  if (provider === 'youtube' && !/^(@[a-zA-Z0-9._-]+|[a-zA-Z0-9_-]{6,})$/.test(channel)) return null;
  if (provider === 'tiktok' && !/^@?[a-z0-9._-]+$/i.test(channel)) return null;

  return { provider, channel };
}

export interface ChannelSearchOptions {
  /** Composite keys (makeKey) of channels the caller already has. */
  excludeKeys: Set<string>;
  /** Platforms to search. Defaults to Twitch only, so a surface that has not
   *  opted in cannot start returning channels it has no way to handle. */
  providers?: ProviderId[];
  /** Also suggest offline favorites and follows (chat pickers: offline chat
   *  is the same room). Off for surfaces that need something to watch. */
  includeOffline?: boolean;
  /** False while the picker is closed: no list is built for a surface nobody sees. */
  active?: boolean;
}

/**
 * Shared channel-finder logic backing the toolbar's "Add Stream" search, the
 * preset editor's channel picker, and the reminders picker. Owns: the query, the
 * debounced multi-platform search, the merged "live following + all channels"
 * lists (minus any channels the caller excludes), and the keyboard-highlight
 * index with scroll-into-view.
 *
 * The caller owns panel open/close, focus, and what happens on select. This hook
 * is purely the data + navigation layer so the surfaces stay identical.
 *
 * The options object is deliberately not a bare Set. A Set-to-Set signature
 * change type-checks silently, and moving the key space from bare login to
 * composite is exactly the kind of change that must not compile until every
 * caller has been looked at.
 */
export function useChannelSearch({
  excludeKeys,
  providers = ['twitch'],
  includeOffline = false,
  active = true,
}: ChannelSearchOptions) {
  const followedStreams = useAppStore((s) => s.followedStreams);
  const favoriteChannels = useAppStore((s) => (includeOffline ? s.settings.favorite_channels : undefined));
  const offlineFollows = useAppStore((s) => (includeOffline ? s.offlineFollowedChannels : undefined));
  const lastBroadcasts = useAppStore((s) => (includeOffline ? s.offlineLastBroadcasts : undefined));
  const favoritesLive = useFavoritesStore((s) => (includeOffline ? s.liveByKey : undefined));
  const loadFollowedStreams = useAppStore((s) => s.loadFollowedStreams);
  const providerLive = useFollowsStore((s) => s.liveByKey);

  const [searchInput, setSearchInput] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<ChannelItem[]>([]);
  const [highlightIndex, setHighlightIndex] = useState(0);

  const listRef = useRef<HTMLDivElement>(null);
  const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const requestSeq = useRef(0);

  const query = searchInput.trim().toLowerCase();

  // Which non-Twitch platforms this surface searches. Gated on the declared
  // capability, so a platform without search never costs a round trip.
  const providerSig = providers.join(',');
  const searchProviders = useMemo(
    () => providers.filter((p) => p !== 'twitch' && PROVIDER_WATCH[p].search),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [providerSig],
  );
  const wantsTwitch = providers.includes('twitch');

  // Twitch follows come from Helix (AppStore). Every other platform's follows are
  // app-local and live in followsStore, because those platforms expose no
  // followed-channels API to us. Both feed one list.
  const followingItems = useMemo(() => {
    if (!active) return [];
    const twitch = wantsTwitch ? followedStreams.map(streamToItem) : [];
    const others = Object.values(providerLive)
      .filter((row) => row.is_live && providerSig.split(',').includes(row.provider))
      .sort((a, b) => b.viewer_count - a.viewer_count)
      .map(streamToItem);
    return filterFollowing([...twitch, ...others], excludeKeys, query);
  }, [active, followedStreams, providerLive, providerSig, wantsTwitch, excludeKeys, query]);

  const offlineItems = useMemo(() => {
    if (!active || !includeOffline) return [];
    // Everything live anywhere we know of, so a favorite that went live is
    // never offered as offline.
    const liveKeys = new Set<string>([
      ...followedStreams.map((s) => makeKey('twitch', s.user_login)),
      ...Object.values(providerLive).filter((r) => r.is_live).map((r) => makeKey(r.provider, r.user_login)),
      ...Object.values(favoritesLive ?? {}).map((r) => makeKey(r.provider, r.user_login)),
    ]);
    return offlineSuggestions({
      favorites: favoriteChannels ?? [],
      offlineFollows: offlineFollows ?? [],
      lastBroadcasts: lastBroadcasts ?? {},
      liveKeys,
      excludeKeys,
      query,
      providers: providerSig.split(',') as ProviderId[],
    });
  }, [active, includeOffline, followedStreams, providerLive, favoritesLive, favoriteChannels, offlineFollows, lastBroadcasts, excludeKeys, query, providerSig]);

  const searchItems = useMemo(() => {
    const followingKeys = new Set([...followingItems, ...offlineItems].map(itemKey));
    return filterSearch(searchResults, excludeKeys, followingKeys);
  }, [searchResults, followingItems, offlineItems, excludeKeys]);

  // Flat list backing keyboard navigation (live follows, offline suggestions,
  // then search), in the order the pickers draw them.
  const visibleItems = useMemo(
    () => [...followingItems, ...offlineItems, ...searchItems],
    [followingItems, offlineItems, searchItems],
  );

  // Reset the highlight whenever the result set changes shape.
  useEffect(() => {
    setHighlightIndex(0);
  }, [query, followingItems.length, offlineItems.length, searchItems.length]);

  // Keep the highlighted row scrolled into view during keyboard navigation.
  useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>(`[data-idx="${highlightIndex}"]`);
    el?.scrollIntoView({ block: 'nearest' });
  }, [highlightIndex]);

  // Debounced search across every requested platform. The live list above stays
  // instant and is never gated on this.
  useEffect(() => {
    if (!query) {
      setSearchResults([]);
      setIsSearching(false);
      if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
      return;
    }

    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);

    setIsSearching(true);
    searchTimeoutRef.current = setTimeout(() => {
      const seq = ++requestSeq.current;
      const raw = searchInput.trim();
      // Rust searches every platform at once and hands back each one's rows as
      // it answers. Kick's client times out at 12s and YouTube's at 15s, and both
      // fail often enough (Cloudflare, expired session) that waiting on all of
      // them would hold back the Twitch results that already came back.
      const platforms: ProviderId[] = [...(wantsTwitch ? (['twitch'] as ProviderId[]) : []), ...searchProviders];
      const found = new Map<ProviderId, ChannelItem[]>();
      void searchPlatforms(raw, platforms, (batch) => {
        // A slower platform answering an earlier keystroke must not overwrite a
        // newer result set.
        if (seq !== requestSeq.current) return;
        // LOGGED, not swallowed: an error here means the platform failed, never
        // that it matched nothing, so "YouTube results never appear" leaves a
        // line saying which.
        if (batch.error) Logger.error(`${batch.provider} channel search failed:`, batch.error);
        const rows = batch.provider === 'twitch' ? batch.streams.slice(0, 8) : batch.streams;
        found.set(
          batch.provider,
          rows.map((r) => resultToItem(r, batch.provider)),
        );
        setSearchResults(
          rankResults(
            found.get('twitch') ?? [],
            searchProviders.flatMap((p) => found.get(p) ?? []),
          ),
        );
      })
        .catch((err) => Logger.error('channel search failed:', err))
        .finally(() => {
          if (seq === requestSeq.current) setIsSearching(false);
        });
    }, 300);

    return () => {
      if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    };
  }, [searchInput, query, wantsTwitch, searchProviders]);

  const reset = useCallback(() => {
    setSearchInput('');
    setSearchResults([]);
    setIsSearching(false);
    setHighlightIndex(0);
  }, []);

  return {
    // query state
    searchInput,
    setSearchInput,
    query,
    isSearching,
    // results
    followingItems,
    offlineItems,
    searchItems,
    visibleItems,
    followedCount: followedStreams.length,
    // keyboard navigation
    highlightIndex,
    setHighlightIndex,
    listRef,
    // actions
    refreshFollowing: loadFollowedStreams,
    reset,
  };
}
