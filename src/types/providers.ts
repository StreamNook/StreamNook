// Provider identity for multi-platform chat + events.
//
// A "source" the user watches is identified by a composite
// `<provider>:<channel>` key (see utils/providerKey).

export type ProviderId = 'twitch' | 'kick' | 'youtube' | 'rumble' | 'tiktok' | 'x';

export const PROVIDER_IDS: ProviderId[] = ['twitch', 'kick', 'youtube', 'rumble', 'tiktok', 'x'];

export const DEFAULT_PROVIDER: ProviderId = 'twitch';

//   native  - existing first-party path (Twitch IRC/Helix)
//   oauth   - official write API behind an account connection (Kick)
//   webview - typed into the platform's own logged-in page (YouTube/Rumble/TikTok/X)
//   none    - sending not supported
export type SendSupport = 'native' | 'oauth' | 'webview' | 'none';

export interface ProviderMeta {
  id: ProviderId;
  label: string;
  chatEnabled: boolean;
  send: SendSupport;
  // True when even READING chat requires a hosted webview (X). Most read natively.
  readNeedsWebview: boolean;
  color: string;
}

export const PROVIDERS: Record<ProviderId, ProviderMeta> = {
  twitch: { id: 'twitch', label: 'Twitch', chatEnabled: true, send: 'native', readNeedsWebview: false, color: '#9147ff' },
  kick: { id: 'kick', label: 'Kick', chatEnabled: true, send: 'oauth', readNeedsWebview: false, color: '#53fc18' },
  youtube: { id: 'youtube', label: 'YouTube', chatEnabled: true, send: 'webview', readNeedsWebview: false, color: '#ff0000' },
  rumble: { id: 'rumble', label: 'Rumble', chatEnabled: false, send: 'webview', readNeedsWebview: false, color: '#85c742' },
  // TikTok reads anonymously; it sends through TikTok's own page on the signed-in profile.
  tiktok: { id: 'tiktok', label: 'TikTok', chatEnabled: true, send: 'webview', readNeedsWebview: false, color: '#00f2ea' },
  x: { id: 'x', label: 'X', chatEnabled: false, send: 'webview', readNeedsWebview: true, color: '#1d9bf0' },
};

export const CHAT_PROVIDERS: ProviderId[] = PROVIDER_IDS.filter((p) => PROVIDERS[p].chatEnabled);

// Mirrors the Rust `SourceCaps` returned by `provider_source_caps`.
export interface ProviderWatchMeta {
  playback: boolean;
  // Shape of the Browse-tab directory surface, or null when there is none.
  //   categories - a category grid then per-category stream lists (Twitch, Kick)
  //   search     - no categories; trending-live grid with search promoted (YouTube)
  //   feed       - a flat recommended-live feed (TikTok)
  browse: 'categories' | 'search' | 'feed' | null;
  search: boolean;
  // Where the followed-live list comes from: the platform itself, or the
  // app-local follow list. null when following isn't offered.
  followedLive: 'native' | 'inApp' | null;
  liveCheck: boolean;
  // The shape this platform's pictures usually are. Declared rather than
  // measured because a thumbnail's dimensions are not known before it decodes,
  // and a card that changes shape after paint is worse than one that starts
  // right. Playback corrects itself from the real frame, so this is only ever
  // the starting assumption, never the final word.
  thumbAspect: 'landscape' | 'portrait';
}

export const PROVIDER_WATCH: Record<ProviderId, ProviderWatchMeta> = {
  twitch: { playback: true, browse: 'categories', search: true, followedLive: 'native', liveCheck: true, thumbAspect: 'landscape' },
  kick: { playback: true, browse: 'categories', search: true, followedLive: 'inApp', liveCheck: true, thumbAspect: 'landscape' },
  // browse is 'categories' off YouTube's OWN games directory (/gaming/games), not
  // a synthesised taxonomy: each entry is a real game with box art, live viewers,
  // and a topic channel whose /live page lists that game's streams.
  // followedLive here is a STATIC literal while YouTube's real answer is dynamic:
  // youtube_media.rs:787 reports native only while a cookie session exists and
  // falls back to the in-app list otherwise. Nothing in src/ reads this field
  // today, so the divergence is inert; resolve it against the Rust before wiring
  // any UI to it.
  youtube: { playback: true, browse: 'categories', search: true, followedLive: 'native', liveCheck: true, thumbAspect: 'landscape' },
  // `browse` is a flat live feed, read from TikTok's own directory page.
  // `search` is TikTok's own LIVE search, which finds live creators by name or
  // handle signed out; a handle it misses is looked up directly, so an offline
  // creator is still found by @handle.
  tiktok: { playback: true, browse: 'feed', search: true, followedLive: 'inApp', liveCheck: true, thumbAspect: 'portrait' },
  rumble: { playback: false, browse: null, search: false, followedLive: null, liveCheck: false, thumbAspect: 'landscape' },
  x: { playback: false, browse: null, search: false, followedLive: null, liveCheck: false, thumbAspect: 'landscape' },
};

export const WATCHABLE_PROVIDERS: ProviderId[] = PROVIDER_IDS.filter((p) => PROVIDER_WATCH[p].playback);

// A separate axis from `playback`: a platform can be playable as the solo
// stream and still be unable to run several at once. A platform in that
// position is refused here with a reason, not discovered by a user. Anything
// listed is refused with its message; anything absent is allowed if it can play
// at all.
export const GRID_BLOCKED: Partial<Record<ProviderId, string>> = {};

export function canGridProvider(p: ProviderId): boolean {
  return PROVIDER_WATCH[p].playback && !GRID_BLOCKED[p];
}

type ProviderTranslateFn = (key: string, args?: Record<string, string | number>) => string;

/** null when the provider can be a tile, otherwise the reason to show the user. */
export function gridRefusal(p: ProviderId, t: ProviderTranslateFn): string | null {
  if (canGridProvider(p)) return null;
  return GRID_BLOCKED[p] ?? t('providers-grid-refusal', { provider: providerLabel(p) });
}


/// Platforms the MultiNook picker SEARCHES. Deliberately wider than
/// canGridProvider: a refused platform's rows are still fetched and shown, then
/// disabled with gridRefusal's reason. Filtering them out instead would present
/// as "YouTube is missing from search", which reads as a broken search rather
/// than a deliberate limit.
export const GRID_PICKER_PROVIDERS: ProviderId[] = PROVIDER_IDS.filter(
  (p) => PROVIDER_WATCH[p].playback && PROVIDER_WATCH[p].search,
);
export function isProviderId(v: string): v is ProviderId {
  return (PROVIDER_IDS as string[]).includes(v);
}

export function providerLabel(id: string): string {
  return isProviderId(id) ? PROVIDERS[id].label : id;
}

export interface ProviderCategory {
  provider: ProviderId;
  id: string;
  name: string;
  thumbnail: string;
  viewer_count: number;
  channel_count: number;
  /** The tile's words for `viewer_count`, from Rust's one compact format
   *  (services/count_text.rs): "No live streams", "1 viewer", "353K viewers". */
  viewers_line?: string;
}
