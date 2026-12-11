// Simplified emote service - now a thin wrapper around Rust backend
import { invoke } from '@tauri-apps/api/core';
import { cacheFileUrl } from '../utils/cacheFileUrl';

import { Logger } from '../utils/logger';
import { onAssetsCached, requestAssetCaching, setAssetCacheBurst, forgetAssetRequests } from './assetCacheQueue';
import { IS_MOBILE } from '../utils/platform';
import { listsByPrecedence } from '../utils/emotePrecedence';
import { boundedSet } from '../utils/boundedMap';
export interface Emote {
  id: string;
  name: string;
  url: string;
  provider: 'twitch' | 'bttv' | '7tv' | 'ffz' | 'kick' | 'youtube';
  isZeroWidth?: boolean;
  localUrl?: string;
  /** Type of emote: "globals", "subscriptions", "bitstier", "follower", "channelpoints", etc. */
  emote_type?: string;
  /** Owner/broadcaster ID for subscription emotes */
  owner_id?: string;
  /** Owner/author display name for emote attribution */
  owner_name?: string;
  /** The emote's own name when the set shows it under an alias (7TV). */
  original_name?: string;
  /** Emote width in pixels (for aspect ratio sorting) */
  width?: number;
  /** FFZ modifier bitmask (Hidden=1, FlipX=2, ...); present only on FFZ modifiers */
  modifierFlags?: number;
  /** FFZ effect emote composable only by FFZ subscribers (rendering ungated) */
  ffzSubOnly?: boolean;
  /** Whether the image animates, where the provider says (Rust `animated`).
   *  Absent means unknown, treated as "may animate". */
  animated?: boolean;
  /** Composition is gated for this account (YouTube members-only emoji). Shown
   *  in the grid with the same lock treatment as `ffzSubOnly`. */
  locked?: boolean;
  /** Badge text for the lock, e.g. "Members only". Only read when `locked`. */
  lockedLabel?: string;
  /** What to put in the composer when it differs from the display name. YouTube
   *  unicode emoji insert the literal character; everything else inserts `name`. */
  insertText?: string;
  isUnlisted?: boolean;
}

export interface EmoteSet {
  twitch: Emote[];
  bttv: Emote[];
  '7tv': Emote[];
  ffz: Emote[];
  /** Kick's own native emotes (channel sub set + Global + Emojis). Empty for Twitch. */
  kick: Emote[];
  /** YouTube custom emoji, learned from chat rather than fetched: YouTube exposes
   *  no channel emote-set endpoint, so this fills in as the channel uses them. */
  youtube: Emote[];
  /** Whether the 7TV rows are this channel's real dictionary. Rust sets it false
   *  when the channel document fetch failed and the rows are a fallback (globals
   *  only, or a disk copy), so a picker should keep retrying. Absent on sets that
   *  predate the flag; treat absent as true. */
  seven_tv_ok?: boolean;
}

// The cached files this window knows about (cacheKey -> localPath), for the
// disk-first lookups in chat rows and the picker. For 7TV the key is
// `${id}@${tier}` (see emoteCacheKey); other providers are namespaced by
// provider. Never the whole disk cache: it fills from the paths Rust stamps on
// each emote set this window loads, and from Rust's answers to caching
// requests (a file already on disk is answered at once).
const cachedEmoteFiles: Map<string, string> = new Map();
const CACHED_EMOTE_FILES_MAX = 5000;

// Lazily-built per-set name indexes, keyed by set identity. Emote sets are only
// ever replaced wholesale (never mutated in place), so a WeakMap entry lives
// exactly as long as its set and a refresh/channel switch drops it with the
// old object. Insertion is first-wins, in the order Rust's chat parser draws a
// shared name (listsByPrecedence): Twitch's own emotes, then a channel's own
// third-party emotes before any global, 7TV > FFZ > BTTV inside each.
const emoteLookupCache = new WeakMap<
  EmoteSet,
  { byName: Map<string, Emote>; lowerNames: Set<string> }
>();

export function getEmoteLookup(set: EmoteSet): { byName: Map<string, Emote>; lowerNames: Set<string> } {
  let entry = emoteLookupCache.get(set);
  if (!entry) {
    const byName = new Map<string, Emote>();
    const lowerNames = new Set<string>();
    for (const list of listsByPrecedence(set)) {
      for (const e of list) {
        if (!byName.has(e.name)) byName.set(e.name, e);
        lowerNames.add(e.name.toLowerCase());
      }
    }
    entry = { byName, lowerNames };
    emoteLookupCache.set(set, entry);
  }
  return entry;
}

/**
 * Shape emote rows from Rust for the page: camelCase the flags and turn the
 * disk-cache path Rust stamped on a cached emote (`local_url`, at the tier the
 * set was fetched for) into a loadable URL, remembering it for the per-message
 * lookups. The browser loads from the CDN when localUrl is undefined. Used for
 * whole sets and for the rows a live 7TV delta adds, so both paths produce
 * identical rows.
 */
export function enhanceRustEmotes(emotes: any[], tier: EmoteTier = inlineEmoteTier()): Emote[] {
  return (emotes ?? []).map((emote) => {
    const { local_url: localPath, ...rest } = emote as { local_url?: string } & Record<string, unknown>;
    if (localPath) {
      boundedSet(cachedEmoteFiles, emoteCacheKey(emote.id, emote.provider, tier), localPath, CACHED_EMOTE_FILES_MAX);
    }
    const zeroWidth = emote.is_zero_width !== undefined ? emote.is_zero_width : emote.isZeroWidth;
    return {
      ...rest,
      isZeroWidth: zeroWidth,
      modifierFlags: emote.modifier_flags ?? emote.modifierFlags,
      ffzSubOnly: emote.ffz_sub_only ?? emote.ffzSubOnly,
      isUnlisted: Boolean(emote.is_unlisted ?? emote.isUnlisted),
      localUrl: localPath ? cacheFileUrl(localPath) : undefined,
    } as Emote;
  });
}

// --- Per-DPI emote sizing -------------------------------------------------
// 7TV serves discrete size tiers (1x..4x). We cache AND render the smallest
// tier that still looks crisp at the display's pixel density, so the on-disk
// copy matches what is on screen and disk-first render can never soften an
// emote (the reason 7TV historically bypassed the cache: it stored 1x while
// every surface drew 2x). devicePixelRatio is effectively fixed per display;
// the tier is memoized and reset on resize so moving the window to a
// different-density monitor re-picks the right size and caches it fresh.
// 7TV serves 1x=32px, 2x=64px, 3x=96px, 4x=128px (verified against
// 7tv.io/v3/emote-sets/global). `3x` was missing from this union, which is part
// of why the mobile ladder had nowhere sensible to land.
export type EmoteTier = '1x' | '2x' | '3x' | '4x';

const TIER_PX: Record<EmoteTier, number> = { '1x': 32, '2x': 64, '3x': 96, '4x': 128 };
const TIER_ORDER: EmoteTier[] = ['1x', '2x', '3x', '4x'];

// Nominal CSS size of an inline chat emote before the user's emote_scale. The
// exact figure only has to be close: it selects a tier, and the tiers are an
// octave apart.
const INLINE_EMOTE_CSS_PX = 28;

// The user's emote_scale (0.5x to 3x), pushed in at boot. Module-level rather
// than read from the store, so this file keeps no dependency on AppStore.
let _emoteScale = 1;

/** Called at boot with the persisted chat design. Resets the memoized tier. */
export function setInlineEmoteScale(scale: number): void {
  const next = Number.isFinite(scale) && scale > 0 ? scale : 1;
  if (next === _emoteScale) return;
  _emoteScale = next;
  _inlineTier = null;
}

let _inlineTier: EmoteTier | null = null;

export function inlineEmoteTier(): EmoteTier {
  if (_inlineTier) return _inlineTier;
  let dpr = 1;
  try {
    dpr = Math.max(1, window.devicePixelRatio || 1);
  } catch {
    /* non-DOM context */
  }

  if (IS_MOBILE) {
    // Pick the smallest tier that actually covers the rendered glyph.
    //
    // The old rule was `dpr > 2 -> 4x`, written for retina desktops, and on a
    // phone it was badly wrong: a modern handset reports DPR 3 or 4, so EVERY
    // 7TV emote was fetched as a 128px ANIMATED AVIF and then scaled down to a
    // ~28px glyph. Chromium decodes animated AVIF in software (dav1d), per
    // frame, per visible instance - so a busy channel decoded tens of 128px
    // animations continuously to draw thumbnails. One of the larger
    // contributors to the phone running hot.
    //
    // Deriving from the real pixel need also self-corrects: at DPR 4 (this
    // panel's QHD+ mode) or a large emote_scale it picks 4x again, because at
    // that point the screen genuinely has the pixels to show it.
    const needed = INLINE_EMOTE_CSS_PX * _emoteScale * dpr;
    _inlineTier = TIER_ORDER.find((t) => TIER_PX[t] >= needed) ?? '4x';
    return _inlineTier;
  }

  // Desktop is UNCHANGED, deliberately. Windows display scaling at 225-300
  // percent puts a desktop at DPR 2.25-3.0, so a hi-DPI desktop DOES take the
  // `4x` branch today; changing it here would alter the frozen desktop build
  // and orphan its emote disk cache for no measured reason.
  _inlineTier = dpr <= 1 ? '1x' : dpr <= 2 ? '2x' : '4x';
  return _inlineTier;
}

try {
  window.addEventListener('resize', () => {
    _inlineTier = null;
  });
} catch {
  /* non-DOM context */
}

/** CDN URL for a 7TV emote at a given size tier. */
export function sevenTvTierUrl(id: string, tier: EmoteTier = inlineEmoteTier()): string {
  return `https://cdn.7tv.app/emote/${id}/${tier}.avif`;
}

/**
 * Disk-cache key. 7TV is size-tiered (one file per tier) so it keys by
 * `${id}@${tier}`; other providers have a single canonical URL and key by bare
 * id. Caching and lookup MUST use the same key or disk-first silently misses.
 * `@` survives the Rust filename sanitizer (which only strips path separators).
 */
function emoteCacheKey(id: string, provider?: string, tier: EmoteTier = inlineEmoteTier()): string {
  if (provider === '7tv') return `${id}@${tier}`;
  // Provider-namespaced so a Twitch emote and an FFZ emote that share a numeric
  // id can't collide in the flat cache map. Must match emote_cache_target() in
  // src-tauri/src/services/emote_prefetch_service.rs. Falls back to the bare id
  // only when provider is unknown (callers should pass it).
  return provider ? `${provider}-${id}` : id;
}

// Filling the disk cache is Rust's (services/asset_cache_queue.rs): one queue
// for every window, deliberately STREAM-POLITE. Caching is a background
// optimization that must never compete with the live video, so emotes trickle
// one at a time with a real gap, except while an emote picker is open (the one
// moment the user is waiting on emotes), when they burst five at a time.
onAssetsCached('emote', {
  arrived: (files) => {
    for (const [id, path] of Object.entries(files)) boundedSet(cachedEmoteFiles, id, path, CACHED_EMOTE_FILES_MAX);
  },
  cleared: () => cachedEmoteFiles.clear(),
});

/**
 * Raise (true) or lower (false) the emote disk-cache fill rate while a picker is
 * open. Pair `true` on open with `false` from the matching effect cleanup; Rust
 * counts per window, so split panes and popouts compose, and a window that
 * closes with a picker open stops counting.
 */
export function setEmoteCacheBurst(active: boolean) {
  setAssetCacheBurst(active);
}

export function queueEmoteForCaching(id: string, url: string, priority: boolean = false) {
  if (cachedEmoteFiles.has(id)) return;
  requestAssetCaching('emote', id, url, priority);
}

export function getCachedEmoteUrl(
  id: string,
  provider?: string,
  tier: EmoteTier = inlineEmoteTier(),
): string | undefined {
  const path =
    cachedEmoteFiles.get(emoteCacheKey(id, provider, tier)) ??
    // Kick emotes in chat used to be cached under the bare id. Reading that
    // file serves it instead of downloading and storing the image a second
    // time under `kick-<id>`.
    (provider === 'kick' ? cachedEmoteFiles.get(id) : undefined);
  return path ? cacheFileUrl(path) : undefined;
}

/** A history row from Rust named a 7TV emote's disk file at this window's size
 *  (load_channel_history stamps them): remember it before the row paints, so
 *  its first paint is the disk copy instead of the CDN. */
export function rememberRowEmoteFile(id: string, path: string): void {
  boundedSet(cachedEmoteFiles, emoteCacheKey(id, '7tv', inlineEmoteTier()), path, CACHED_EMOTE_FILES_MAX);
}

/**
 * Queue an emote for disk caching at the size it will actually render. 7TV is
 * cached per-tier (key `${id}@${tier}`, URL at that tier) so the stored file
 * matches the on-screen size and disk-first render stays lossless; other
 * providers use their single canonical URL keyed by bare id. Call this only
 * once the emote has been shown (the bytes are already in the WebView), so the
 * cache write piggybacks on a download that already happened.
 */
export function queueEmoteForDisplayCaching(
  id: string,
  provider: string | undefined,
  url: string,
  tier: EmoteTier = inlineEmoteTier(),
  priority: boolean = false,
) {
  if (provider === '7tv') {
    queueEmoteForCaching(emoteCacheKey(id, '7tv', tier), sevenTvTierUrl(id, tier), priority);
  } else {
    queueEmoteForCaching(emoteCacheKey(id, provider), url, priority);
  }
}

/**
 * Proactively queue an ENTIRE channel emote set for disk caching at the size
 * each emote actually renders (per-DPI tier for 7TV, canonical URL otherwise).
 * This is what lets the emote menu render disk-first: by the time the menu is
 * opened, the polite background trickle has pulled the set to disk, so a fresh
 * mount (a later session, or a remount after the in-memory set is refreshed)
 * serves local files instead of re-hitting the provider CDNs on every open.
 *
 * Deliberately reuses the SAME single-serial, idle-scheduled queue as display
 * caching, so this only adds more items to drain over the watch session. It does
 * NOT change the download rate that keeps caching from competing with the live
 * video (see the queue header comment). Items already cached, pending, or queued
 * are skipped by `queueEmoteForCaching`, so calling this repeatedly is cheap.
 */
export function queueChannelEmotesForCaching(set: EmoteSet) {
  const all = [...set.twitch, ...set.bttv, ...set['7tv'], ...set.ffz, ...set.kick];
  for (const e of all) {
    queueEmoteForDisplayCaching(e.id, e.provider, e.url);
  }
}

export function preloadChannelEmotes(emotes: Emote[]) {
  if (emotes.length === 0) return;

  // Warming the browser image cache for EVERY channel emote (5 to 10k) decoded
  // 100+ MB of bitmaps on stream entry, most of which never appear in chat.
  // Display-time caching (onLoad handlers in ChatMessage) already warms emotes
  // as they actually show up, so here we only pre-warm a bounded set: cached
  // (on-disk) emotes first since they cost no network, then a few remote ones,
  // up to the cap. The rest load lazily when first used.
  const PRELOAD_CAP = 200;
  const cached = emotes.filter(e => e.localUrl);
  const remote = emotes.filter(e => !e.localUrl);

  const urls = [
    ...cached.map(e => e.localUrl!),
    ...remote.map(e => e.url),
  ].slice(0, PRELOAD_CAP);

  Logger.debug(
    `[EmoteService] Browser preload: warming ${urls.length} of ${emotes.length} emotes (cap ${PRELOAD_CAP}; ${cached.length} cached, ${remote.length} remote)`,
  );

  urls.forEach(url => {
    const img = new Image();
    img.src = url;
  });
}

/**
 * A Twitch channel's emotes (Twitch, BTTV, 7TV, FFZ) from Rust, which fetches
 * them concurrently, keeps the one shared copy, uses the signed-in viewer's
 * token for their own emotes, and stamps the disk-cache path of every emote
 * already cached at this window's 7TV tier.
 */
export async function fetchAllEmotes(channelName?: string, channelId?: string): Promise<EmoteSet> {
  const tier = inlineEmoteTier();
  try {
    const emoteSet = await invoke<EmoteSet>('fetch_channel_emotes', {
      channelName: channelName || null,
      channelId: channelId || null,
      tier,
    });
    const enhancedSet: EmoteSet = {
      twitch: enhanceRustEmotes(emoteSet.twitch, tier),
      bttv: enhanceRustEmotes(emoteSet.bttv, tier),
      '7tv': enhanceRustEmotes(emoteSet['7tv'], tier),
      ffz: enhanceRustEmotes(emoteSet.ffz, tier),
      kick: enhanceRustEmotes(emoteSet.kick ?? [], tier),
      // Learned from chat, not fetched — merged in by the picker at render time.
      youtube: [],
      seven_tv_ok: emoteSet.seven_tv_ok ?? true,
    };
    Logger.debug('[EmoteService] Fetched emotes from Rust:', {
      twitch: enhancedSet.twitch.length,
      bttv: enhancedSet.bttv.length,
      '7tv': enhancedSet['7tv'].length,
      ffz: enhancedSet.ffz.length,
      onDisk: [enhancedSet.twitch, enhancedSet.bttv, enhancedSet['7tv'], enhancedSet.ffz].reduce(
        (n, list) => n + list.filter((e) => e.localUrl).length,
        0,
      ),
    });
    return enhancedSet;
  } catch (error) {
    Logger.error('[EmoteService] Failed to fetch emotes from Rust backend:', error);
    return {
      twitch: [],
      bttv: [],
      '7tv': [],
      ffz: [],
      kick: [],
      youtube: [],
    };
  }
}

/**
 * Fetch a KICK channel's 7TV emotes (channel set + globals) for the emote picker.
 * Kick has no BTTV/FFZ/native-third-party path, so this fills the 7tv slot only;
 * the same local-URL enhancement as Twitch applies so cached art renders disk-first.
 */
export async function fetchKickChannelEmotes(slug: string): Promise<EmoteSet> {
  const tier = inlineEmoteTier();
  try {
    const emoteSet = await invoke<EmoteSet>('get_kick_channel_emotes', { slug, tier });
    Logger.info(
      `[EmoteService] Kick emotes for "${slug}": ${emoteSet.kick?.length ?? 0} native, ${emoteSet['7tv']?.length ?? 0} 7TV`,
    );
    return {
      twitch: enhanceRustEmotes(emoteSet.twitch, tier),
      bttv: enhanceRustEmotes(emoteSet.bttv, tier),
      '7tv': enhanceRustEmotes(emoteSet['7tv'], tier),
      ffz: enhanceRustEmotes(emoteSet.ffz, tier),
      kick: enhanceRustEmotes(emoteSet.kick, tier),
      youtube: [],
    };
  } catch (error) {
    Logger.warn('[EmoteService] Failed to fetch Kick channel emotes:', error);
    return { twitch: [], bttv: [], '7tv': [], ffz: [], kick: [], youtube: [] };
  }
}

/**
 * A YouTube channel's 7TV emotes for the picker. Separate from the channel's
 * OWN emoji (seeded into providerEmoteStore from the chat page) — a channel can
 * have either, both, or neither, so the picker merges the two.
 */
export async function fetchYouTubeChannelEmotes(channel: string): Promise<EmoteSet> {
  const tier = inlineEmoteTier();
  try {
    const emoteSet = await invoke<EmoteSet>('get_youtube_channel_emotes', { channel, tier });
    Logger.info(
      `[EmoteService] YouTube 7TV emotes for "${channel}": ${emoteSet['7tv']?.length ?? 0}`,
    );
    return {
      twitch: [],
      bttv: [],
      '7tv': enhanceRustEmotes(emoteSet['7tv'], tier),
      ffz: [],
      kick: [],
      youtube: [],
    };
  } catch (error) {
    Logger.warn('[EmoteService] Failed to fetch YouTube channel emotes:', error);
    return { twitch: [], bttv: [], '7tv': [], ffz: [], kick: [], youtube: [] };
  }
}

/** A YouTube channel's own emoji as `get_youtube_channel_emojis` returns them. */
export interface YouTubeChannelEmoji {
  id: string;
  name: string;
  url: string;
  is_global: boolean;
  locked: boolean;
}

/** The channel's emoji as picker rows (custom channel emoji lead the grid). */
export function youTubeChannelEmojiRows(list: YouTubeChannelEmoji[]): Emote[] {
  return list.map((e) => ({
    id: e.id,
    name: e.name,
    url: e.url,
    provider: 'youtube' as const,
    // Custom channel emoji lead the grid; YouTube's own set follows.
    emote_type: e.is_global ? 'youtube' : 'custom',
    locked: e.locked,
    lockedLabel: e.locked ? 'Members only' : undefined,
    // Unicode entries insert the literal character, which needs no
    // server-side shortcut lookup. Custom emoji ids are `UC…/hash`, so
    // the slash is what tells the two apart. NOT codepoint length: flags
    // and ZWJ sequences are multi-codepoint and would be misread.
    insertText: e.is_global && !e.id.includes('/') ? e.id : e.name,
  }));
}

/**
 * Get a specific emote by name from the Rust cache
 */
export async function getEmoteByName(channelId: string | null, emoteName: string): Promise<Emote | null> {
  const tier = inlineEmoteTier();
  try {
    const emote = await invoke<Emote | null>('get_emote_by_name', {
      channelId,
      emoteName,
      tier,
    });
    return emote ? enhanceRustEmotes([emote], tier)[0] : null;
  } catch (error) {
    Logger.error('[EmoteService] Failed to get emote by name:', error);
    return null;
  }
}

/**
 * Clear the emote cache (both Rust and local file cache)
 */
export async function clearEmoteCache() {
  cachedEmoteFiles.clear();
  forgetAssetRequests('emote');

  try {
    await invoke('clear_emote_cache');
    await invoke('clear_cache'); // Also clear disk cache
    Logger.debug('[EmoteService] Cleared all emote caches');
  } catch (e) {
    Logger.warn('[EmoteService] Failed to clear emote cache:', e);
  }
}
