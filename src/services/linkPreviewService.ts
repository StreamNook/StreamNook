// Inline link previews for chat.
//
// The Rust `fetch_link_preview` command does the network fetch (so the webview
// never touches an arbitrary pasted URL, and CORS never applies) and keeps the
// answers. This module decides WHICH urls are allowed to auto-expand (a
// trusted-domain allowlist) on the web-rendered rows.

import { boundedSet } from '../utils/boundedMap';
import { Logger } from '../utils/logger';
import type { LinkCardShape } from './twitchChat';

export type LinkPreviewKind =
  | 'youtube'
  | 'youtube_channel'
  | 'image'
  | 'generic'
  | 'tweet'
  | 'media'
  | 'clip'
  | 'vod'
  | 'discord'
  | 'steam'
  | 'spotify'
  | 'instagram'
  | 'reddit';

export interface LinkPreview {
  url: string;
  kind: LinkPreviewKind;
  title: string | null;
  description: string | null;
  image: string | null;
  site_name: string | null;
  // Generic byline. Also the price label ("steam") and the discord.gg/<code>
  // handle ("discord").
  author: string | null;
  author_avatar: string | null;
  video_id: string | null;
  // "clip" kind only.
  view_count: number | null;
  duration: number | null;
  // "discord" kind only: live online + total member counts.
  online_count: number | null;
  member_count: number | null;
  // "image" kind: the picture's pixel size, when the backend could read it.
  width?: number | null;
  height?: number | null;
}

// Registrable domains we auto-expand (the same list as TRUSTED_BASE_DOMAINS in
// src-tauri/src/services/link_preview_cache.rs, which phone rows use; a parity
// test holds them together). Everything else stays a plain clickable link: no
// passive fetch, which keeps IP-grabber / shock-image links from auto-loading.
export const TRUSTED_BASE_DOMAINS: readonly string[] = [
  'youtube.com',
  'youtu.be',
  'twitch.tv',
  'twitter.com',
  'x.com',
  'imgur.com',
  'giphy.com',
  'gph.is',
  'tenor.com',
  'reddit.com',
  'redd.it',
  'github.com',
  'streamable.com',
  'kick.com',
  'spotify.com',
  'soundcloud.com',
  'tiktok.com',
  // Hand-styled cards (Discord join, Steam store, etc.).
  'discord.gg',
  'discord.com',
  'discordapp.com',
  'steampowered.com',
  'steamcommunity.com',
  'instagram.com',
  // Image hosts StreamNook can upload to (services/image_upload.rs): their
  // links must render as image cards, for the sender and everyone else.
  'nuuls.com',
  'catbox.moe',
  'uguu.se',
  'kappa.lol',
  'imgdrip.com',
  'bsky.app',
  'vimeo.com',
  'bandcamp.com',
];

// A host matches a base if it equals it or is a subdomain of it, so trusting
// `example.com` also covers `www.example.com`.
function hostMatches(host: string, bases: readonly string[]): boolean {
  const h = host.toLowerCase();
  return bases.some((base) => {
    const b = base.toLowerCase();
    return h === b || h.endsWith(`.${b}`);
  });
}

export function isTrustedHost(host: string, userTrusted: readonly string[] = []): boolean {
  return hostMatches(host, TRUSTED_BASE_DOMAINS) || hostMatches(host, userTrusted);
}

export function trustableHost(rawUrl: string): string | null {
  try {
    const u = new URL(/^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`);
    return u.hostname.replace(/^www\./, '').toLowerCase() || null;
  } catch {
    return null;
  }
}

export function isBuiltInTrusted(host: string): boolean {
  return hostMatches(host, TRUSTED_BASE_DOMAINS);
}

export interface PreviewUrl {
  url: string;
  // Untrusted links get click-to-load so an arbitrary pasted link is never
  // fetched passively (which would reveal the user's IP to that host).
  trusted: boolean;
}

export interface RowLink {
  content: string;
  url: string;
}

// The trust split stays on the page because it follows the trusted-domains
// setting live on rows already drawn. Trusted and untrusted are capped
// independently (default 2 each) so neither can crowd out the other. A bare
// domain ("main.rs", "test.fr") only expands when it is trusted: offering a load
// chip under every word that happens to end in a TLD would be noise.
export function previewUrlsFromLinks(
  links: readonly RowLink[],
  max = 2,
  userTrusted: readonly string[] = [],
): PreviewUrl[] {
  if (links.length === 0) return [];
  const out: PreviewUrl[] = [];
  const seen = new Set<string>();
  let trustedCount = 0;
  let untrustedCount = 0;
  for (const link of links) {
    if (trustedCount >= max && untrustedCount >= max) break;
    const url = link.url;
    const explicit = /^(?:https?:\/\/|www\.)/i.test(link.content);
    let host: string;
    try {
      host = new URL(url).hostname;
    } catch {
      continue;
    }
    if (seen.has(url)) continue;
    const trusted = isTrustedHost(host, userTrusted);
    if (!trusted && !explicit) continue;
    if (trusted ? trustedCount >= max : untrustedCount >= max) continue;
    seen.add(url);
    if (trusted) trustedCount++;
    else untrustedCount++;
    out.push({ url, trusted });
  }
  return out;
}

/** The host stays fully visible so the label is never misleading about where the link goes. */
export function prettyUrlLabel(raw: string, maxLen = 40): string {
  try {
    const u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    const host = u.hostname.replace(/^www\./, '');
    const rest = (u.pathname === '/' ? '' : u.pathname) + u.search + u.hash;
    const full = host + rest;
    if (rest && full.length > maxLen) {
      const room = Math.max(0, maxLen - host.length - 1);
      return `${host}${rest.slice(0, room)}…`;
    }
    return full.replace(/\/$/, '') || host;
  } catch {
    return raw.length > maxLen ? `${raw.slice(0, maxLen - 1)}…` : raw;
  }
}

// Rust keeps the answers. This page only coalesces truly-concurrent calls for
// the same URL into one invoke; the map holds no resolved data.
const inflight = new Map<string, Promise<LinkPreview | null>>();

/** Returns null when there's no usable preview. Never throws. */
export function fetchLinkPreview(url: string): Promise<LinkPreview | null> {
  const existing = inflight.get(url);
  if (existing) return existing;

  const promise = (async (): Promise<LinkPreview | null> => {
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      return await invoke<LinkPreview>('fetch_link_preview', { url });
    } catch (err) {
      Logger.debug('[LinkPreview] no preview for', url, err);
      return null;
    } finally {
      inflight.delete(url);
    }
  })();

  inflight.set(url, promise);
  return promise;
}

const EXPECTED_CARDS_MAX = 500;
const expectedCards = new Map<string, LinkCardShape | null>();

export function linkPreviewExpectedNow(url: string): LinkCardShape | null | undefined {
  return expectedCards.get(url);
}

/**
 * Only a link with an expected card holds that room while loading, so one that
 * turns out to have no preview never flashes a placeholder and then vanishes.
 * The iPhone reserves room by the same rule. A chat link segment carries the
 * answer already (`card`); this is for links met anywhere else. Never throws.
 */
export async function linkPreviewExpected(url: string): Promise<LinkCardShape | null> {
  const known = expectedCards.get(url);
  if (known !== undefined) return known;
  try {
    const { invoke } = await import('@tauri-apps/api/core');
    const shape = (await invoke<LinkCardShape | null>('link_preview_expected', { url })) ?? null;
    boundedSet(expectedCards, url, shape, EXPECTED_CARDS_MAX);
    return shape;
  } catch {
    return null;
  }
}
