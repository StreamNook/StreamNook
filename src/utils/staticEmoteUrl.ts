// Every 7TV emote URL the app asks for, and the static (first-frame) variant of
// an animated emote URL per provider CDN.
//
// 7TV files are WebP, with AVIF only as the fallback when a WebP will not load.
// Chromium keeps a decoder of about 3.8 MB alive for each animated AVIF and
// spends three times the CPU on it (measured 2026-12-12: 300 emotes through a
// chat held 1.1 GB as AVIF and 33 MB as WebP).
//
// The static variant is used by the "Animate emotes" setting (never, or only while the row is
// hovered) and by the phone's Battery Saver. Pure URL rewriting; the CDNs
// publish the static files themselves.
//
//   7TV     .../emote/<id>/1x.webp        -> .../emote/<id>/1x_static.webp
//   BTTV    .../emote/<id>/1x             -> .../emote/<id>/static/1x.webp
//   FFZ     .../emote/<id>/animated/1     -> .../emote/<id>/1
//   Twitch  .../v2/<id>/default/dark/2.0  -> .../v2/<id>/static/dark/2.0
//
// 7TV and BTTV publish a first frame ONLY for emotes that animate: asking one
// for a still emote (KEKW, EZ, FeelsBadMan) answers 404. Callers skip the
// rewrite for an emote known to be still and fall back to the normal file when
// the first frame is missing (see noStillFrame below).
//
// Anything else (disk copies, unknown hosts) is returned as is.

import { isDiskCopyUrl } from './cacheFileUrl';

export function staticEmoteUrl(url: string): string {
  if (!url || isDiskCopyUrl(url)) return url;
  if (url.includes('cdn.7tv.app/emote/')) {
    if (url.includes('_static.')) return url;
    return url.replace(/\/(\dx)\.(avif|webp|png|gif)(\?.*)?$/, '/$1_static.$2$3');
  }
  if (url.includes('cdn.betterttv.net/emote/')) {
    if (url.includes('/static/')) return url;
    // BTTV serves its first frames as WebP only; `static/1x` without the
    // extension is a 404 even for an animated emote.
    return url.replace(/\/emote\/([^/]+)\/(\dx)(?:\.(?:webp|gif|png))?$/, '/emote/$1/static/$2.webp');
  }
  if (url.includes('cdn.frankerfacez.com/emote/')) {
    return url.replace(/\/emote\/([^/]+)\/animated\/(\d)/, '/emote/$1/$2');
  }
  if (url.includes('static-cdn.jtvnw.net/emoticons/')) {
    return url.replace('/default/', '/static/');
  }
  return url;
}

export type SevenTvTier = '1x' | '2x' | '3x' | '4x';
export type SevenTvFormat = 'webp' | 'avif';

/** The order every surface tries 7TV's formats in. */
export const SEVENTV_FORMATS: readonly SevenTvFormat[] = ['webp', 'avif'];

const SEVENTV_TIERS: readonly SevenTvTier[] = ['1x', '2x', '3x', '4x'];

interface SevenTvFileOptions {
  format?: SevenTvFormat;
  /** The first frame, published only for emotes that animate. */
  still?: boolean;
}

export function sevenTvEmoteUrl(
  emoteId: string,
  tier: SevenTvTier,
  { format = SEVENTV_FORMATS[0], still = false }: SevenTvFileOptions = {},
): string {
  return `https://cdn.7tv.app/emote/${emoteId}/${tier}${still ? '_static' : ''}.${format}`;
}

/** 7TV density srcSet in one format, animated or the static first frame. */
export function sevenTvSrcSet(
  emoteId: string,
  options: SevenTvFileOptions = {},
  tiers: readonly SevenTvTier[] = SEVENTV_TIERS,
): string {
  return tiers.map((tier) => `${sevenTvEmoteUrl(emoteId, tier, options)} ${tier}`).join(', ');
}

/** Every file worth trying for one emote, in order: each size in both formats. */
export function sevenTvLadder(
  emoteId: string,
  tiers: readonly SevenTvTier[] = ['4x', '3x', '2x', '1x'],
): string[] {
  return tiers.flatMap((tier) => SEVENTV_FORMATS.map((format) => sevenTvEmoteUrl(emoteId, tier, { format })));
}

/** Emotes found to have no first-frame file (`provider:id`). The CDNs publish
 *  one only for emotes that animate, so an emote whose animation is unknown
 *  (a personal or partner-room emote, a set not loaded yet) answers 404 for
 *  it; once seen, it is drawn live everywhere and never asked again. Shared by
 *  chat rows and the emote panel. */
const noStillFrame = new Set<string>();
const NO_STILL_FRAME_MAX = 5000;

export function hasNoStillFrame(provider: string | undefined, id: string | undefined): boolean {
  return !!provider && !!id && noStillFrame.has(`${provider}:${id}`);
}

export function markNoStillFrame(provider: string | undefined, id: string | undefined): void {
  if (!provider || !id) return;
  if (noStillFrame.size >= NO_STILL_FRAME_MAX) noStillFrame.clear();
  noStillFrame.add(`${provider}:${id}`);
}

export function static7tvSrcSet(emoteId: string): string {
  return sevenTvSrcSet(emoteId, { still: true });
}
