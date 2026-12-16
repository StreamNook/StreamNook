// Turning something typed or pasted into (provider, channel). The Link parsers
// take links only, so a typed "xqc" stays a Twitch login instead of becoming a
// YouTube handle; the Identifier parsers also take handles and ids, for inputs
// where the platform is already known. A legacy /c/ or /user/ link comes back as
// its path, and services/channelLookup.ts resolves it before anything is stored.

import type { ProviderId } from '../types/providers';

/** What YouTube allows in a handle: letters and digits from any of its
 *  supported scripts, plus `_`, `-`, `.` and the Latin middle dot. */
const HANDLE = /^[\p{L}\p{M}\p{N}_.\xB7-]+$/u;

/** A handle captured from a link, percent-decoded (a copied link encodes every
 *  non-ASCII letter), or null when it isn't one. */
function decodeHandle(raw: string): string | null {
  let handle: string;
  try {
    handle = decodeURIComponent(raw);
  } catch {
    return null;
  }
  return HANDLE.test(handle) ? handle : null;
}

/** A YouTube video id, UC channel id or @handle from a PASTED LINK. Null for
 *  anything that is not a link, so a typed word stays available to Twitch.
 *  Video and UC ids are case-sensitive, so they come back exactly as pasted.
 *  A legacy /c/ or /user/ link comes back as its path (isYouTubeLegacyPath). */
export function parseYouTubeLink(input: string): string | null {
  const s = input.trim();
  let m = s.match(/youtu\.be\/([A-Za-z0-9_-]{11})/);
  if (m) return m[1];
  // A watch page, or the popout chat (live_chat?v=ID) people copy into OBS.
  if (/youtube\.com\/(?:watch|live_chat)/i.test(s)) {
    m = s.match(/[?&]v=([A-Za-z0-9_-]{11})/);
    if (m) return m[1];
  }
  m = s.match(/youtube\.com\/(?:live|shorts)\/([A-Za-z0-9_-]{11})/i);
  if (m) return m[1];
  m = s.match(/youtube\.com\/channel\/(UC[A-Za-z0-9_-]{22})/i);
  if (m) return m[1];
  m = s.match(/youtube\.com\/@((?:[\p{L}\p{M}\p{N}_.\xB7-]|%[0-9A-Fa-f]{2})+)/iu);
  const handle = m && decodeHandle(m[1]);
  if (handle) return `@${handle}`;
  // Legacy /c/NAME and /user/NAME links. Those names predate handles and are
  // not handles (`/user/MrBeast6000` is MrBeast; `@MrBeast6000` does not
  // exist), so the path comes back as-is for YouTube to resolve.
  m = s.match(/youtube\.com\/(c|user)\/((?:[\p{L}\p{M}\p{N}_.\xB7-]|%[0-9A-Fa-f]{2})+)/iu);
  if (m) return `${m[1].toLowerCase()}/${m[2]}`;
  return null;
}

/** Whether a parsed YouTube identifier is a legacy `c/NAME` or `user/NAME` path,
 *  which names no channel until YouTube resolves it (services/channelLookup). */
export function isYouTubeLegacyPath(id: string): boolean {
  return /^(?:c|user)\//.test(id);
}

/** Whether a YouTube identifier is a `UC…` channel id, as opposed to an
 *  @handle, a video id or a legacy path. */
export function isYouTubeChannelId(id: string): boolean {
  return /^UC[A-Za-z0-9_-]{22}$/.test(id);
}

/** As parseYouTubeLink, but also accepts a typed `UC…` id or a handle with or
 *  without `@`. Only for inputs where YouTube is already the chosen platform. */
export function parseYouTubeIdentifier(input: string): string | null {
  const fromLink = parseYouTubeLink(input);
  if (fromLink) return fromLink;
  const bare = input.trim().replace(/^@+/, '');
  if (!bare) return null;
  // A UC id is stored verbatim: YouTube channel ids are case-SENSITIVE, and the
  // value here is handed to the chat connect unchanged.
  if (isYouTubeChannelId(bare)) return bare;
  // Anything else typed is a handle, an 11-character word included: a bare
  // video id looks exactly like a handle, and a video has a link to paste.
  if (HANDLE.test(bare)) return `@${bare}`;
  return null;
}

/** A TikTok handle (without the `@`) from a PASTED profile or LIVE link. Null
 *  for anything that is not a link, for the same reason as parseYouTubeLink. */
export function parseTikTokLink(input: string): string | null {
  const m = input.trim().match(/tiktok\.com\/@([A-Za-z0-9_.]+)/i);
  return m ? m[1] : null;
}

/** As above, but also accepts a typed handle with or without `@`. Only for
 *  inputs where TikTok is already the chosen platform. */
export function parseTikTokIdentifier(input: string): string | null {
  const fromLink = parseTikTokLink(input);
  if (fromLink) return fromLink;
  const bare = input.trim().replace(/^@/, '');
  return /^[A-Za-z0-9_.]+$/.test(bare) ? bare : null;
}

export function parseKickLink(input: string): string | null {
  const s = input.trim();
  const m =
    s.match(/^(?:https?:\/\/)?(?:www\.)?kick\.com\/(@?[a-z0-9_-]+)/i) ||
    s.match(/^kick[:/](@?[a-z0-9_-]+)$/i);
  return m ? m[1].replace(/^@/, '').toLowerCase() : null;
}

/** A Kick slug from whatever was typed or pasted: a pasted link's slug, else
 *  the text itself, lowercased and cut to what a slug can hold ([a-z0-9_-]).
 *  A typed display name like "ice poseidon" becomes the real slug
 *  "iceposeidon", and nothing a slug can't hold reaches the backend (a space
 *  there crashed the resolver: Tauri window labels reject spaces). */
export function kickSlugFromInput(input: string): string {
  return (parseKickLink(input) ?? input.trim()).toLowerCase().replace(/[^a-z0-9_-]/g, '');
}

/** Whether a Kick slug can be spelled two ways. Kick's API answers only the
 *  exact slug, and whether a username's underscores became hyphens in its slug
 *  depends on the account, so a name with either has to be looked up
 *  (resolveKickSlug in services/channelLookup). */
export function kickSlugHasTwoSpellings(slug: string): boolean {
  return /[_-]/.test(slug);
}

export function parseTwitchLink(input: string): string | null {
  const s = input.trim();
  const m =
    s.match(/^(?:https?:\/\/)?(?:www\.)?twitch\.tv\/([a-z0-9_]+)/i) ||
    s.match(/^twitch[:/]([a-z0-9_]+)$/i);
  return m ? m[1].toLowerCase() : null;
}

/**
 * What platform and channel a pasted link names, when the link itself says so.
 *
 * Link-shaped input only. A bare word is ambiguous across every platform, so it
 * is the caller's job to say which one they meant.
 */
export function parseChannelInput(
  input: string,
): { provider: ProviderId; channel: string } | null {
  const shared = parseStreamNookLink(input);
  if (shared) return shared.provider === 'tiktok' ? null : shared;
  const kick = parseKickLink(input);
  if (kick) return { provider: 'kick', channel: kick };
  const twitch = parseTwitchLink(input);
  if (twitch) return { provider: 'twitch', channel: twitch };
  const yt = parseYouTubeLink(input);
  if (yt) return { provider: 'youtube', channel: yt };
  return null;
}

/**
 * The platform a pasted link belongs to, TikTok included, or null for anything
 * that is not a link. For an add box that also has a platform picker: a link
 * overrides the picker, because the link already says where the channel lives.
 */
export function linkPlatformOf(input: string): ProviderId | null {
  const s = input.trim();
  const fromLink = parseChannelInput(s);
  if (fromLink) return fromLink.provider;
  return parseStreamNookLink(s)?.provider === 'tiktok' || parseTikTokLink(s) ? 'tiktok' : null;
}

export function isTwitchLogin(s: string): boolean {
  return /^[a-z0-9_]{1,25}$/i.test(s);
}

/**
 * What someone typed into the add box, as a channel to link.
 *
 * A pasted link names its own platform. A bare word does not, so it is read as a
 * Kick slug: Kick is the platform people actually share by name, and YouTube
 * channels are addressed by an id or handle that a link or an @ already marks.
 * Anything YouTube-shaped still resolves, because `@name` and `UC…` are
 * unambiguous on their own.
 *
 * With `platform` given (the box has a platform picker), a bare word is read on
 * that platform instead, and a link still names its own.
 */
export function parseLinkInput(
  raw: string,
  platform?: ProviderId,
): { provider: ProviderId; channel: string } | null {
  const s = raw.trim();
  if (!s) return null;
  const shared = parseStreamNookLink(s);
  if (shared) return shared;
  const fromLink = parseChannelInput(s);
  if (fromLink) return fromLink;
  // A TikTok link names TikTok whatever is picked. parseChannelInput leaves
  // TikTok out for the boxes that cannot take it; this one's caller turns
  // away a platform it cannot combine before parsing.
  const tiktok = parseTikTokLink(s);
  if (tiktok) return { provider: 'tiktok', channel: tiktok };
  if (platform === 'youtube') {
    const yt = parseYouTubeIdentifier(s);
    return yt ? { provider: 'youtube', channel: yt } : null;
  }
  if (platform === 'twitch') {
    const login = s.replace(/^@/, '');
    return isTwitchLogin(login) ? { provider: 'twitch', channel: login.toLowerCase() } : null;
  }
  if (platform === 'kick') {
    const slug = kickSlugFromInput(s.replace(/^@/, ''));
    return slug ? { provider: 'kick', channel: slug } : null;
  }
  if (platform === 'tiktok') {
    const handle = parseTikTokIdentifier(s);
    return handle ? { provider: 'tiktok', channel: handle } : null;
  }
  if (s.startsWith('@') || isYouTubeChannelId(s)) {
    const yt = parseYouTubeIdentifier(s);
    return yt ? { provider: 'youtube', channel: yt } : null;
  }
  const kick = parseKickLink(`kick:${s}`);
  return kick ? { provider: 'kick', channel: kick } : null;
}

const SHARE_PROVIDERS: readonly ProviderId[] = ['twitch', 'kick', 'youtube', 'tiktok'];
const APP_LINK_ACTIONS = new Set(['settings', 'open', 'badge', 'badges', 'category', 'categories']);

function cleanSharedChannel(provider: ProviderId, raw: string): string | null {
  const s = raw.trim();
  if (provider === 'twitch') return /^[A-Za-z0-9_]{1,25}$/.test(s) ? s.toLowerCase() : null;
  if (provider === 'kick') return /^[A-Za-z0-9_-]{1,64}$/.test(s) ? s.toLowerCase() : null;
  if (provider === 'tiktok') {
    const handle = s.replace(/^@/, '');
    return /^[A-Za-z0-9_.]{1,64}$/.test(handle) ? handle.toLowerCase() : null;
  }
  if (provider === 'youtube') {
    if (/^[A-Za-z0-9_-]{11}$/.test(s) || isYouTubeChannelId(s)) return s;
    const handle = s.replace(/^@/, '');
    return handle && HANDLE.test(handle) ? `@${handle}` : null;
  }
  return null;
}

function decodeSegment(raw: string): string | null {
  try {
    return decodeURIComponent(raw);
  } catch {
    return null;
  }
}

/**
 * The stream a StreamNook share link names: `streamnook.app/w/<login>`,
 * `streamnook.app/w/<provider>/<channel>`, and the `streamnook://watch/...`,
 * `streamnook://w/...` and bare `streamnook://<login>` app forms. Mirrors
 * `parse` in services/share_link.rs: a one-segment link is always Twitch.
 * Null for anything else, including the other `streamnook://` links
 * (settings, open, badge, category).
 */
export function parseStreamNookLink(
  input: string,
): { provider: ProviderId; channel: string } | null {
  const s = input.trim();
  if (!s || /\s/.test(s)) return null;
  const hasScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(s);
  let url: URL;
  try {
    url = new URL(hasScheme ? s : `https://${s}`);
  } catch {
    return null;
  }
  const path: string[] = [];
  for (const part of url.pathname.split('/')) {
    if (!part) continue;
    const decoded = decodeSegment(part);
    if (decoded === null) return null;
    path.push(decoded);
  }
  let segments: string[];
  if (url.protocol === 'streamnook:') {
    const action = decodeSegment(url.hostname) ?? '';
    if (!action) return null;
    if (action === 'w' || action === 'watch') segments = path;
    else if (path.length === 0 && !APP_LINK_ACTIONS.has(action.toLowerCase())) segments = [action];
    else return null;
  } else if (url.protocol === 'https:' || url.protocol === 'http:') {
    const host = url.hostname.toLowerCase();
    if (host !== 'streamnook.app' && host !== 'www.streamnook.app') return null;
    if (path[0] !== 'w') return null;
    segments = path.slice(1);
  } else {
    return null;
  }
  const first = segments[0];
  if (!first) return null;
  const named = SHARE_PROVIDERS.find((p) => p === first.toLowerCase());
  const provider: ProviderId = named && segments[1] !== undefined ? named : 'twitch';
  const raw = named && segments[1] !== undefined ? segments[1] : first;
  const channel = cleanSharedChannel(provider, raw);
  return channel ? { provider, channel } : null;
}

/**
 * A share link as text the add-box parsers already take: a YouTube video id
 * becomes its watch link (a bare id would read as a handle), anything else is
 * the bare channel. Null when the text is not a StreamNook share link.
 */
export function shareLinkAsInput(
  input: string,
): { provider: ProviderId; text: string } | null {
  const shared = parseStreamNookLink(input);
  if (!shared) return null;
  const isVideo = shared.provider === 'youtube' && /^[A-Za-z0-9_-]{11}$/.test(shared.channel);
  return {
    provider: shared.provider,
    text: isVideo ? `https://www.youtube.com/watch?v=${shared.channel}` : shared.channel,
  };
}

/**
 * What the add-chat search should look up for what was typed or pasted: a
 * StreamNook share link reduces to its channel (a Kick one to the `kick:` form
 * Rust answers at once), a leading `@` is dropped, and anything else is
 * searched as typed.
 */
export function chatPickerQuery(raw: string): string {
  const shared = parseStreamNookLink(raw);
  if (shared?.provider === 'twitch') return shared.channel;
  if (shared?.provider === 'kick') return `kick:${shared.channel}`;
  const s = raw.trim();
  return s.startsWith('@') && !shared ? s.replace(/^@+/, '') : raw;
}
