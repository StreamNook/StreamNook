import { Logger } from '../utils/logger';
import { withoutLoopbackUrls } from '../utils/cacheFileUrl';
// Service for caching cosmetics - user lookups in memory, image files on disk
// User -> cosmetics mappings come from APIs fresh each time
// Image files are cached to disk by their respective services (seventvService, thirdPartyBadges)

interface CachedCosmetics {
  paints: any[];
  badges: any[];
  seventvUserId?: string;
}

// Full profile cache structure - includes all badge types
export interface CachedProfile {
  userId: string;
  username: string;
  channelId?: string;
  channelName?: string;
  twitchBadges: any[];
  /** Ids of the Twitch badges this person DISPLAYS (Twitch's displayBadges),
   *  as opposed to every badge they have earned, which `twitchBadges` merges
   *  in. Absent on profiles built by the lighter paths. */
  displayBadgeIds?: string[];
  seventvCosmetics: CachedCosmetics;
  thirdPartyBadges: any[];
  lastUpdated: number;
  /**
   * Whether 7TV's full inventory answered (the owned counts are real). False
   * when it failed or the account has no 7TV, and `seventvCosmetics` is the
   * worn-only fallback. Absent on profiles built by the lighter paths.
   */
  inventoryAnswered?: boolean;
  /**
   * Whether the worn paint and badge are a real 7TV answer, decided for THIS
   * fetch (a later read clearing the failure mark does not change it).
   */
  wornAnswered?: boolean;
}

// Small bounded LRU. Touch-on-hit keeps recently-used entries warm; least-recently
// used falls off when size exceeds maxSize. Designed to match the Map subset this
// module needs (get / set / clear / size). Exported so other services (emojiService
// for one) can reuse the same shape rather than re-implementing it.
export class LruMap<K, V> {
  private map = new Map<K, V>();
  constructor(private maxSize: number) {}
  get(key: K): V | undefined {
    if (!this.map.has(key)) return undefined;
    const v = this.map.get(key)!;
    this.map.delete(key);
    this.map.set(key, v);
    return v;
  }
  set(key: K, value: V): void {
    if (this.map.has(key)) this.map.delete(key);
    this.map.set(key, value);
    if (this.map.size > this.maxSize) {
      const oldest = this.map.keys().next().value;
      if (oldest !== undefined) this.map.delete(oldest);
    }
  }
  has(key: K): boolean { return this.map.has(key); }
  delete(key: K): boolean { return this.map.delete(key); }
  clear(): void { this.map.clear(); }
  get size(): number { return this.map.size; }
}

// Self-healing on transient 7TV failures. A "hard fail" (network error /
// 5xx / retry-exhausted) used to live in cache for the whole session,
// stranding the user without a paint until restart. We now mark hard-fail
// results with a timestamp and re-fetch on the next read after the TTL.
// Successful responses (including legitimate "user has no 7TV" answers) do
// NOT get this mark — they ride the normal LRU indefinitely, since they're
// stable answers that don't need to be re-asked.
const HARD_FAIL_RETRY_MS = 30_000;
const HARD_FAIL_MAX_ENTRIES = 2000;
const hardFailTimestamps = new Map<string, number>();

function pruneHardFailMarks(now: number): void {
  if (hardFailTimestamps.size < HARD_FAIL_MAX_ENTRIES) return;
  for (const [id, ts] of hardFailTimestamps) {
    if (now - ts > HARD_FAIL_RETRY_MS) {
      hardFailTimestamps.delete(id);
      staleUsers.delete(id);
    }
  }
  while (hardFailTimestamps.size >= HARD_FAIL_MAX_ENTRIES) {
    const oldest = hardFailTimestamps.keys().next().value;
    if (oldest === undefined) break;
    hardFailTimestamps.delete(oldest);
    staleUsers.delete(oldest);
  }
}

const isHardFailExpired = (userId: string): boolean => {
  const t = hardFailTimestamps.get(userId);
  return t !== undefined && Date.now() - t > HARD_FAIL_RETRY_MS;
};

const hasHardFailMark = (userId: string): boolean => hardFailTimestamps.has(userId);

// Hard failures that came with the chatter's last real answer (kept on disk by
// Rust) instead of nothing. They are drawn, and still re-asked after the TTL.
const staleUsers = new Set<string>();

// Public read so callers can distinguish "we got a real answer from 7TV"
// (paint, or a genuine no-paint) from "the last fetch hard-failed." Chat's
// addUser uses it to avoid stamping a null paint after a transient failure —
// a null would trip the addUser fast-path and strand the user paint-less for
// the whole session, defeating the 30s self-heal above.
export const isUserCosmeticsHardFailed = (userId: string): boolean => hasHardFailMark(userId);

// Whether the cached cosmetics are worth drawing: a real answer, or the kept
// one standing in for a failure. A failure with nothing kept is not.
export const isUserCosmeticsUsable = (userId: string): boolean =>
  !hasHardFailMark(userId) || staleUsers.has(userId);

// A kept answer drawn on a row whose retry window has passed: ask 7TV again.
export const isUserCosmeticsRecheckDue = (userId: string): boolean =>
  staleUsers.has(userId) && isHardFailExpired(userId);

// Reactive subscription so anything that depends on a user's cosmetics
// (chatUserStore, future surfaces) gets a push when the cache is updated.
// Without this, a paint that arrived via a profile-card fetch was invisible
// to the chat row that had already cached a "no paint" answer earlier.
type CosmeticsListener = (userId: string, cosmetics: CachedCosmetics, hardFail: boolean, stale: boolean) => void;
const cosmeticsListeners = new Set<CosmeticsListener>();

export function subscribeToCosmetics(listener: CosmeticsListener): () => void {
  cosmeticsListeners.add(listener);
  return () => { cosmeticsListeners.delete(listener); };
}

function publishCosmetics(userId: string, cosmetics: CachedCosmetics, hardFail = false, stale = false): void {
  inMemoryCosmeticsCache.set(userId, cosmetics);
  // The short-TTL "retry me" mark only applies to hard failures (network /
  // 5xx / retry-exhausted). A successful response that says the user has
  // no 7TV cosmetics is a stable answer — full LRU TTL applies. Without
  // this distinction, every non-7TV user in chat would re-trigger fetches
  // every 30s from any caller that wasn't deduped by addUser's short-circuit.
  if (hardFail) {
    const now = Date.now();
    pruneHardFailMarks(now);
    hardFailTimestamps.delete(userId);
    hardFailTimestamps.set(userId, now);
    if (stale) staleUsers.add(userId);
    else staleUsers.delete(userId);
  } else {
    hardFailTimestamps.delete(userId);
    staleUsers.delete(userId);
    // Persist OUR OWN accounts' cosmetics (never a hard-fail empty) so chat paints
    // the right paint/badge on frame one next launch, per account we've added.
    if (ownCosmeticAccounts.has(userId)) persistOwnCosmetics(userId);
  }
  for (const listener of cosmeticsListeners) {
    try { listener(userId, cosmetics, hardFail, hardFail && stale); } catch (e) { Logger.warn('[cosmeticsCache] listener threw:', e); }
  }
}

// Disk persistence of OUR OWN accounts' cosmetics (primary + every linked
// account). Keyed by account id so each account paints its own paint/badge
// instantly; other chatters are never persisted (they resolve from the network).
const OWN_COSMETICS_KEY = 'streamnook_own_cosmetics_v1';
const ownCosmeticAccounts = new Set<string>();

function readPersistedCosmetics(): Record<string, CachedCosmetics> {
  try {
    const raw = localStorage.getItem(OWN_COSMETICS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, CachedCosmetics>) : {};
  } catch {
    return {};
  }
}

function persistOwnCosmetics(userId: string): void {
  try {
    const cosmetics = inMemoryCosmeticsCache.get(userId);
    if (!cosmetics) return;
    const store = readPersistedCosmetics();
    store[userId] = cosmetics;
    // A loopback image URL dies with this launch (new port and token): never saved.
    localStorage.setItem(OWN_COSMETICS_KEY, JSON.stringify(store, withoutLoopbackUrls));
  } catch (e) {
    Logger.warn('[cosmeticsCache] persistOwnCosmetics failed:', e);
  }
}

/**
 * Register all of OUR account ids (primary + linked) and hydrate each one's
 * cosmetics from disk, so a cold launch paints every account's paint/badge on
 * frame one instead of after the fetch returns. Marks them as own so subsequent
 * publishes (the boot revalidate, a paint/badge change) write through. Seeds only
 * accounts not already resolved this session (an in-session value is fresher).
 */
export function registerOwnCosmeticAccounts(userIds: string[]): void {
  const store = readPersistedCosmetics();
  for (const userId of userIds) {
    if (!userId) continue;
    ownCosmeticAccounts.add(userId);
    const persisted = store[userId];
    if (persisted && !inMemoryCosmeticsCache.has(userId)) {
      publishCosmetics(userId, persisted, false);
    }
  }
}

/**
 * Drop a user's cached cosmetics so the next read fetches fresh.
 * Use when the user changes their own paint/badge — the LRU entry would
 * otherwise serve the stale selection until LRU eviction.
 */
export function invalidateUserCosmetics(userId: string): void {
  inMemoryCosmeticsCache.delete(userId);
  // The full-profile cache embeds the same paints/badges, so it must be cleared
  // too or the profile overlay keeps serving the old paint after a change.
  inMemoryProfileCache.delete(userId);
  hardFailTimestamps.delete(userId);
  staleUsers.delete(userId);
}

/**
 * Optimistically reflect the signed-in user's OWN paint/badge change without
 * waiting on 7TV's read-after-write propagation. The mutation lands on 7TV's
 * write path instantly, but its read API lags a few seconds, so an immediate
 * re-fetch pulls back the OLD selection and re-caches it (the user then sees no
 * change until a reload). Instead we flip the `selected` flag on the already
 * cached owned cosmetics (the chosen paint/badge is in the inventory we last
 * fetched) and republish, so chat rows + the profile card repaint at once.
 *
 * Pass only the field that changed: `{ paintId }` leaves badges untouched and
 * vice-versa. A null id means "unequipped" (nothing selected). Pass the chosen
 * definition too (`paint` / `badge`) when the caller has it.
 *
 * The chat entry holds only what is WORN (the chat path never reads the whole
 * inventory), so a new pick is usually missing from it: the definition is then
 * taken from the caller, or from the profile cache's inventory. The profile
 * cache keeps its own owned list and only moves the mark. When no definition is
 * known, the chat entry is re-read from Rust, which holds the pick over 7TV's
 * lagging reads. Returns whether chat was updated at once.
 */
export function applyLocalCosmeticSelection(
  userId: string,
  change: { paintId?: string | null; badgeId?: string | null; paint?: unknown; badge?: unknown },
): boolean {
  const profile = inMemoryProfileCache.get(userId);
  const owned = profile?.seventvCosmetics;
  const definitionOf = (id: string | null | undefined, given: unknown, lists: Array<any[] | undefined>) => {
    if (!id) return null;
    if ((given as { id?: unknown } | null | undefined)?.id === id) return given;
    for (const list of lists) {
      const found = list?.find((item) => item?.id === id);
      if (found) return found;
    }
    return null;
  };
  const current = inMemoryCosmeticsCache.get(userId);
  const paintDef = definitionOf(change.paintId, change.paint, [current?.paints, owned?.paints]);
  const badgeDef = definitionOf(change.badgeId, change.badge, [current?.badges, owned?.badges]);

  // The full-profile cache embeds the same cosmetics, so keep it in sync or the
  // profile overlay and the picker keep serving the old selection after a change.
  // It holds the whole inventory: move the mark, never swap in chat's worn list.
  if (profile && owned) {
    inMemoryProfileCache.set(userId, {
      ...profile,
      seventvCosmetics: {
        ...owned,
        paints: 'paintId' in change ? wearInList(owned.paints, change.paintId ?? null, paintDef) : owned.paints,
        badges: 'badgeId' in change ? wearInList(owned.badges, change.badgeId ?? null, badgeDef) : owned.badges,
      },
      lastUpdated: Date.now(),
    });
  }

  const unknown =
    ('paintId' in change && change.paintId && !paintDef) || ('badgeId' in change && change.badgeId && !badgeDef);
  if (!current || unknown) {
    void revalidateOwnCosmetics(userId);
    return false;
  }

  publishCosmetics(userId, {
    ...current,
    paints: 'paintId' in change ? wearInList(current.paints, change.paintId ?? null, paintDef) : current.paints,
    badges: 'badgeId' in change ? wearInList(current.badges, change.badgeId ?? null, badgeDef) : current.badges,
  });
  return true;
}

/**
 * `list` with `chosenId` marked worn and nothing else. A pick the list lacks
 * (a worn-only list holds just the previous one) joins the front from its
 * definition, so the new item is never lost by being absent.
 */
export function wearInList<T extends { id?: unknown; selected?: boolean }>(
  list: T[],
  chosenId: string | null,
  definition: unknown,
): T[] {
  const marked = list.map((item) => ({ ...item, selected: chosenId !== null && item.id === chosenId }));
  if (chosenId === null || list.some((item) => item.id === chosenId) || !definition) return marked;
  return [{ ...(definition as T), selected: true }, ...marked];
}

/**
 * The cosmetics picker's owned list after a profile read. A read whose 7TV
 * inventory failed carries only what is WORN, which is not everything owned:
 * shown as is, the picker offers the worn paint alone, and a click on it takes
 * it off. So keep the owned list already on screen and move only the mark; the
 * worn item joins the front when the shown list lacks it.
 */
export function ownedAfterRead<T extends { id: string; selected?: boolean }>(
  shown: T[],
  read: T[],
  inventoryAnswered: boolean | undefined,
): T[] {
  if (inventoryAnswered !== false || shown.length === 0) return read;
  const worn = read.find((item) => item.selected);
  const kept = shown.map((item) => ({ ...item, selected: item.id === worn?.id }));
  return worn && !shown.some((item) => item.id === worn.id) ? [worn, ...kept] : kept;
}

/**
 * Force a genuinely fresh cosmetics resolution: clear BOTH cache layers (this
 * module's LRU + the lower-level seventvService userCache) and re-fetch.
 *
 * Plain invalidateUserCosmetics only clears this layer, so a poisoned
 * success-empty in the seventvService cache (e.g. an early prefetch that raced
 * 7TV's warmup) survives its 5-minute TTL and gets re-served, defeating the
 * "force refresh" intent. Clearing both BEFORE the fetch, sequenced inside one
 * async fn (so there's no clear-then-read race), guarantees the next read
 * actually hits 7TV. The result publishes to listeners (chatUserStore et al.)
 * exactly like getCosmeticsWithFallback, so a repaint follows.
 */
export async function forceRefreshCosmetics(userId: string): Promise<CachedCosmetics> {
  inMemoryCosmeticsCache.delete(userId);
  inMemoryProfileCache.delete(userId);
  hardFailTimestamps.delete(userId);
  staleUsers.delete(userId);
  try {
    const { invalidateUserCosmeticsCache } = await import('./seventvService');
    await invalidateUserCosmeticsCache(userId);
  } catch (e) {
    Logger.warn('[cosmeticsCache] forceRefresh: failed to clear 7TV cache:', e);
  }
  return getCosmeticsWithFallback(userId);
}

/**
 * Revalidate one of OUR accounts' cosmetics WITHOUT first blanking the cached
 * value. forceRefreshCosmetics clears the in-memory entry before re-fetching,
 * which opens a window where chat/profile read an empty cache and paint barebones.
 * For our own cosmetics at launch we keep the seeded (last-known) value on screen,
 * drop only the lower-level 7TV cache so the fetch is genuinely fresh, and publish
 * the result — overwriting in place — UNLESS it's a hard failure, so a transient
 * 7TV blip at launch can't strip our paint down to nothing.
 */
export async function revalidateOwnCosmetics(userId: string): Promise<void> {
  if (!userId) return;
  try {
    const { getUserCosmetics, invalidateUserCosmeticsCache } = await import('./seventvService');
    await invalidateUserCosmeticsCache(userId);
    const { data, hardFail } = await getUserCosmetics(userId);
    if (!hardFail) publishCosmetics(userId, data, false);
  } catch (e) {
    Logger.warn('[cosmeticsCache] revalidateOwnCosmetics failed:', e);
  }
}

// Caps sized for a heavy viewing session. Profile entries are the largest
// (badges + paints + IVR), so cap them tighter. Cosmetic / badge entries are
// smaller — 512 covers ~all active chatters in a busy channel.
const inMemoryCosmeticsCache = new LruMap<string, CachedCosmetics>(512);
const inMemoryThirdPartyBadgesCache = new LruMap<string, any[]>(512);
const inMemoryTwitchBadgesCache = new LruMap<string, any[]>(512);
const inMemoryProfileCache = new LruMap<string, CachedProfile>(256);

// Drop fields that no cached-side consumer reads. BadgeDetailOverlay uses the
// full Twitch badge shape, but it receives `badge` from BadgesOverlay's own
// catalog, not from these per-user caches — so clickAction/clickUrl can be
// dropped here. `link` on third-party badges is defined upstream but never read.
const compactTwitchBadges = (badges: any[]): any[] =>
  badges.map(({ clickAction: _ca, clickUrl: _cu, ...rest }) => rest);
const compactThirdPartyBadges = (badges: any[]): any[] =>
  badges.map(({ link: _link, ...rest }) => rest);

// Track pending requests to prevent duplicate fetches
const pendingCosmeticsRequests = new Map<string, Promise<CosmeticsAnswer>>();
const pendingThirdPartyBadgesRequests = new Map<string, Promise<any[]>>();
const pendingTwitchBadgesRequests = new Map<string, Promise<any[]>>();
const pendingProfileRequests = new Map<string, Promise<CachedProfile>>();

/**
 * Get cosmetics from synchronous in-memory cache (instant, no async)
 * Returns null if not in memory cache - use this for initial state
 */
export function getCosmeticsFromMemoryCache(userId: string): CachedCosmetics | null {
  const cached = inMemoryCosmeticsCache.get(userId);
  if (!cached) return null;
  // Treat hard-failed entries as a miss once their retry TTL has elapsed,
  // so the caller (chat addUser, autocomplete, etc.) re-fetches on demand.
  if (hasHardFailMark(userId) && isHardFailExpired(userId)) {
    return null;
  }
  return cached;
}

/** Cosmetics plus whether this very read hard-failed (decided with the read). */
interface CosmeticsAnswer {
  data: CachedCosmetics;
  hardFail: boolean;
}

/**
 * Get cosmetics for a user - memory cache -> API fetch with deduplication
 * Image caching is handled by the seventvService internally
 */
export async function getCosmeticsWithFallback(userId: string): Promise<CachedCosmetics> {
  return (await getCosmeticsAnswer(userId)).data;
}

async function getCosmeticsAnswer(userId: string): Promise<CosmeticsAnswer> {
  // 1. Try in-memory cache first (instant, synchronous). A hard-failed entry
  //    past its retry TTL is treated as a miss so a transient 7TV failure
  //    earlier in the session doesn't strand the user without a paint.
  const memoryCached = inMemoryCosmeticsCache.get(userId);
  if (memoryCached && !(hasHardFailMark(userId) && isHardFailExpired(userId))) {
    return { data: memoryCached, hardFail: hasHardFailMark(userId) };
  }

  // 2. Check if there's already a pending request for this user (dedupe)
  const pendingRequest = pendingCosmeticsRequests.get(userId);
  if (pendingRequest) {
    return pendingRequest;
  }

  // 3. Create a new request and track it
  const request = (async (): Promise<CosmeticsAnswer> => {
    try {
      // Fetch from API. seventvService returns a wrapper that flags hard
      // failures vs. successful responses (including legitimate empties).
      const { getUserCosmetics } = await import('./seventvService');
      const { data, hardFail, stale } = await getUserCosmetics(userId);

      // Publish so listeners (chatUserStore et al.) react.
      publishCosmetics(userId, data, hardFail, stale === true);

      return { data, hardFail };
    } finally {
      pendingCosmeticsRequests.delete(userId);
    }
  })();

  pendingCosmeticsRequests.set(userId, request);
  return request;
}

/**
 * Get Twitch badges for a user - memory cache -> API fetch with deduplication
 */
export async function getTwitchBadgesWithFallback(
  userId: string,
  username: string,
  channelId: string,
  channelName: string
): Promise<any[]> {
  const cacheKey = `${userId}-${channelId}`;

  // 1. Try in-memory cache first (instant, synchronous)
  const memoryCached = inMemoryTwitchBadgesCache.get(cacheKey);
  if (memoryCached) {
    return memoryCached;
  }

  // 2. Check if there's already a pending request for this user (dedupe)
  const pendingRequest = pendingTwitchBadgesRequests.get(cacheKey);
  if (pendingRequest) {
    return pendingRequest;
  }

  // 3. Create a new request and track it
  const request = (async (): Promise<any[]> => {
    try {
      const { getAllUserBadges } = await import('./badgeService');
      const badgeData = await getAllUserBadges(userId, username, channelId, channelName);

      const uniqueBadges = new Map<string, any>();

      // Add display badges first
      badgeData.displayBadges.forEach((badge: any) => {
        uniqueBadges.set(badge.id, badge);
      });

      // Add earned badges that aren't already displayed
      badgeData.earnedBadges.forEach((badge: any) => {
        if (!uniqueBadges.has(badge.id)) {
          uniqueBadges.set(badge.id, badge);
        }
      });

      const result = compactTwitchBadges(Array.from(uniqueBadges.values()));

      Logger.debug(`[cosmeticsCache] Resolved ${result.length} total Twitch badges for ${username}`);

      // Store in memory cache for this session
      inMemoryTwitchBadgesCache.set(cacheKey, result);

      return result;
    } finally {
      pendingTwitchBadgesRequests.delete(cacheKey);
    }
  })();

  pendingTwitchBadgesRequests.set(cacheKey, request);
  return request;
}

/**
 * Get full profile from synchronous in-memory cache (instant, no async)
 * Returns null if not in memory cache
 */
export function getProfileFromMemoryCache(userId: string): CachedProfile | null {
  return inMemoryProfileCache.get(userId) || null;
}

/** Whether both 7TV reads of a cached profile answered (older entries have no flags). */
const isFullyAnswered = (p: CachedProfile): boolean => p.inventoryAnswered !== false && p.wornAnswered !== false;

/**
 * Get full profile data with cache-first strategy
 * Returns cached data immediately if available, then refreshes in background
 */
export async function getFullProfileWithFallback(
  userId: string,
  username: string,
  channelId?: string,
  channelName?: string
): Promise<CachedProfile> {
  // 1. Try in-memory cache first (instant, synchronous). A profile that 7TV
  //    did not fully answer is kept only for the hard-fail retry window.
  const memoryCached = inMemoryProfileCache.get(userId);
  if (memoryCached && (isFullyAnswered(memoryCached) || Date.now() - memoryCached.lastUpdated < HARD_FAIL_RETRY_MS)) {
    return memoryCached;
  }

  // 2. Check if there's already a pending request for this user (dedupe)
  const pendingRequest = pendingProfileRequests.get(userId);
  if (pendingRequest) {
    return pendingRequest;
  }

  // 3. Create a new request and track it
  const request = (async (): Promise<CachedProfile> => {
    try {
      const effectiveChannelId = channelId || userId;
      const effectiveChannelName = channelName || username;

      // Fetch badge data from unified service and 7TV cosmetics in parallel
      // Use getAllUserBadgesWithEarned for profile overlays to get full earned badge collection
      const { getAllUserBadgesWithEarned } = await import('./badgeService');
      // Profile surfaces LIST what an account owns (the cosmetics picker, the
      // attainables overlay), so this one path pays the full inventory query.
      // The chat path deliberately fetches only the worn ids, which is why it
      // cannot be reused here. Falls back to the worn-only shape if the heavier
      // query fails, so a profile still paints rather than showing nothing.
      const { fetchUserInventory } = await import('./seventvService');
      const [badgeData, sevenTv] = await Promise.all([
        getAllUserBadgesWithEarned(userId, username, effectiveChannelId, effectiveChannelName),
        fetchUserInventory(userId).then(async (inv) => {
          // An account 7TV does not know answers an empty inventory; null is a
          // failed read.
          if (inv) return { cosmetics: inv as CachedCosmetics, inventoryAnswered: true, wornAnswered: true };
          // The answer travels with this read, never a mark read later.
          const { data: cosmetics, hardFail } = await getCosmeticsAnswer(userId);
          return { cosmetics, inventoryAnswered: false, wornAnswered: !hardFail };
        }),
      ]);
      const seventvCosmetics = sevenTv.cosmetics;

      // Merge earned and display Twitch badges, then strip cache-dead fields.
      // Earned leads: Rust sends it as the whole collection newest released
      // first (badge_service::collection_newest_first), and the card keeps it.
      const uniqueTwitchBadges = new Map<string, any>();
      badgeData.earnedBadges.forEach((badge: any) => uniqueTwitchBadges.set(badge.id, badge));
      badgeData.displayBadges.forEach((badge: any) => {
        if (!uniqueTwitchBadges.has(badge.id)) uniqueTwitchBadges.set(badge.id, badge);
      });
      const twitchBadges = compactTwitchBadges(Array.from(uniqueTwitchBadges.values()));

      // Third-party badges come from the unified service (FFZ, Chatterino, Homies)
      // They're already in the correct format with imageUrl from badgeService.ts
      const thirdPartyBadges = compactThirdPartyBadges(badgeData.thirdPartyBadges || []);

      Logger.debug(`[cosmeticsCache] Fetched ${twitchBadges.length} Twitch badges and ${thirdPartyBadges.length} third-party badges for ${username}`);

      const profile: CachedProfile = {
        userId,
        username,
        channelId: effectiveChannelId,
        channelName: effectiveChannelName,
        twitchBadges,
        displayBadgeIds: badgeData.displayBadges.map((badge: any) => badge.id),
        seventvCosmetics,
        thirdPartyBadges,
        lastUpdated: Date.now(),
        inventoryAnswered: sevenTv.inventoryAnswered,
        wornAnswered: sevenTv.wornAnswered,
      };

      // Also cache individual components
      const twitchCacheKey = `${userId}-${effectiveChannelId}`;
      inMemoryTwitchBadgesCache.set(twitchCacheKey, twitchBadges);
      inMemoryThirdPartyBadgesCache.set(userId, thirdPartyBadges);

      // Store in memory cache for this session. A profile 7TV failed for keeps
      // its flags and is served only for the retry window (see the hit check
      // above), so a reopen after 7TV recovers reads again.
      inMemoryProfileCache.set(userId, profile);

      return profile;
    } finally {
      pendingProfileRequests.delete(userId);
    }
  })();

  pendingProfileRequests.set(userId, request);
  return request;
}

/**
 * Clear in-memory caches (useful for testing or channel switch)
 */
export function clearCosmeticsMemoryCache(): void {
  inMemoryCosmeticsCache.clear();
  hardFailTimestamps.clear();
  staleUsers.clear();
  pendingCosmeticsRequests.clear();
  inMemoryThirdPartyBadgesCache.clear();
  pendingThirdPartyBadgesRequests.clear();
  inMemoryTwitchBadgesCache.clear();
  pendingTwitchBadgesRequests.clear();
  inMemoryProfileCache.clear();
  pendingProfileRequests.clear();
  Logger.debug('[CosmeticsCache] All memory caches cleared');
}
