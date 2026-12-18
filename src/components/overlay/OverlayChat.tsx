// The overlay chat renderer — the "faithful twin" of the multichat row, built
// to run anywhere (in the in-app builder preview now, on the hosted OBS overlay
// page later) with no Tauri/store dependencies. It reuses the shared leaf pieces
// the real chat uses (StyledChatName, computePaintStyle) so it stays visually
// true, but drops all app-only machinery (moderation, disk cache, tooltips,
// click handlers). Both the preview and the live overlay mount THIS component,
// so what a streamer sees while editing is exactly what viewers get.

import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { KNOWN_BOTS, isChatBotBadge } from '../../utils/knownBots';
import type { CSSProperties, HTMLAttributeReferrerPolicy, ReactNode } from 'react';
import { Gift, Star, Users, Megaphone, DollarSign, Flame, Heart, Sparkles, Gem } from 'lucide-react';
import { usePrimitiveLocale, usePrimitiveT, type PrimitiveTranslateFn } from '../settings/_primitives';
import { computePaintStyle } from '../../services/paintStyle';
import { PROVIDERS, type ProviderId } from '../../types/providers';
import type { MessageSegment } from '../../services/twitchChat';
import {
  badgeProviderHidden,
  clampOverlayStyle,
  renderEventTemplate,
  DEFAULT_LINK_COLOR,
  twitchBadgeCategory,
  isCustomFontFamily,
  localFontFaceCss,
  overlayFontStack,
  primaryFontFamily,
  touchLocalFontAliases,
  type OverlayStyle,
  type SeventvEmoteChange,
  type EventCategory,
  type EventTemplateContext,
} from './overlayConfig';
import type { OverlayMessage } from './sampleMessages';
import { ProviderIcon } from './ProviderIcon';
import { isTrustedSender, isUploadedImage } from './uploadedImage';
import { AtmosphereChatWash } from './AtmosphereChatWash';
import { convertMoneyInText, loadRates, ratesReady } from './currency';
import { effectiveMsgType, giftBombOriginOf, isGiftBombAnnouncement, isGiftBombChild } from '../../utils/giftBombCollapse';
import { adjustNameColor } from '../../utils/nameColor';
import { badgeFoldLimit, foldBadges, foldKind, type FoldKind } from '../../utils/badgeFold';
import { fitCount } from '../../utils/fitNumber';
import { cachedBadgeUrl, emoteCandidates, gifLineIndex, hiResBadgeUrl, isLinkOnlyMessage, messageLineClamp, overlayBackdropIsDark, zeroWidthLayout } from './overlayLayout';

// The StreamNook identity badge on the overlay is just the member's equipped
// cosmetic image (the app's rich hover card doesn't belong on a broadcast). The
// asset URL is resolved per host — the app store in-app, the identity API on the
// hosted page — and carried on the message; this is the fallback when a member has
// no equipped cosmetic. Absolute so it loads both in-app and on the overlay page.
const SN_DEFAULT_LOGO = 'https://streamnook.app/cosmetics/streamnook-logo.png';

const numberFormatters = new Map<string, Intl.NumberFormat>();
const formatOverlayNumber = (value: number, locale: string): string => {
  let fmt = numberFormatters.get(locale);
  if (!fmt) {
    fmt = new Intl.NumberFormat(locale);
    numberFormatters.set(locale, fmt);
  }
  return fmt.format(value);
};

const RICH_TOKEN = /<([a-zA-Z][\w-]*)>([\s\S]*?)<\/\1>/g;
const RICH_SLOT = /\uE000(\d+)\uE001/g;

function slotRichArgs<K extends string>(args: Record<K, string>): { slotted: Record<K, string>; values: string[] } {
  const values: string[] = [];
  const slotted = {} as Record<K, string>;
  for (const [k, v] of Object.entries(args) as [K, string][]) {
    slotted[k] = `\uE000${values.length}\uE001`;
    values.push(v);
  }
  return { slotted, values };
}

function renderRichNodes(
  message: string,
  tags: Record<string, (content: ReactNode) => ReactNode>,
  values: string[],
): ReactNode[] {
  const put = (s: string) => (s.includes('\uE000') ? s.replace(RICH_SLOT, (_, i: string) => values[Number(i)] ?? '') : s);
  const nodes: ReactNode[] = [];
  let last = 0;
  let index = 0;
  for (const match of message.matchAll(RICH_TOKEN)) {
    const start = match.index ?? 0;
    if (start > last) nodes.push(put(message.slice(last, start)));
    const render = tags[match[1]];
    const inner = put(match[2]);
    nodes.push(<Fragment key={`${match[1]}-${index++}`}>{render ? render(inner) : inner}</Fragment>);
    last = start + match[0].length;
  }
  if (last < message.length) nodes.push(put(message.slice(last)));
  return nodes;
}

// The streamer's one shadow, from their color / size / strength, in the two forms
// the overlay draws it. Text takes a text-shadow: a hard drop plus a soft halo at
// ~65% of the strength. Badges and 7TV paints take a drop-shadow() filter, which
// follows the drawn pixels, so a badge gets a shadow in its own shape and a
// paint (glyphs a clipped background that text-shadow cannot see) still casts
// one. Sized in EM, not px, because the overlay renders supersampled and is
// scaled back down: a raw px blur lands at half its intended size (the same
// sub-pixel trap as the bubble radius and the outline stroke).
//
// Dark is the look a painted name casts: most paints carry a tight dark contour
// of their own, and a chain of drop-shadow filters compounds, each one also
// shadowing the one before it. So Dark text adds that contour and the copy of
// the drop the halo casts (blurred by both, at both strengths multiplied), and a
// Dark filter chains contour, drop and halo. A soft filter is one drop between
// the two text layers, so it stays as light as soft text.
const overlayShadow = (style: OverlayStyle) => {
  if (!style.textShadow) return null;
  const px = Math.max(0, style.textShadowSize ?? 2);
  if (px === 0) return null;
  const em = (v: number) => `${(v / Math.max(8, style.fontSize)).toFixed(3)}em`;
  const c = style.textShadowColor || '#000000';
  const alpha = Math.max(0, Math.min(1, style.textShadowOpacity ?? 0.85));
  const tint = (mul: number) => `color-mix(in srgb, ${c} ${Math.round(alpha * mul * 100)}%, transparent)`;
  const contour = `0 0 ${em(1)} ${tint(1)}`;
  const drop = `0 ${em(px / 2)} ${em(px)} ${tint(1)}`;
  const halo = `0 0 ${em(px)} ${tint(0.65)}`;
  return {
    text: (dark: boolean) =>
      (dark ? [contour, drop, halo, `0 ${em(px / 2)} ${em(px * Math.SQRT2)} ${tint(0.65 * alpha)}`] : [drop, halo]).join(', '),
    filter: (dark: boolean) =>
      (dark ? [contour, drop, halo] : [`0 ${em(px / 4)} ${em(px)} ${tint(1)}`]).map((l) => `drop-shadow(${l})`).join(' '),
    // How far past the drawn edge the shadow reaches, for rows that clip.
    reach: em(px * 1.5 + 1),
  };
};

// The shadow a row's text inherits: none when text is left out (names and the
// colon then set their own).
const rowTextShadow = (style: OverlayStyle): string | undefined =>
  style.shadowOnText !== false ? overlayShadow(style)?.text(style.shadowDarkText === true) : undefined;

// A box that must clip (the line cap) would cut a shadow off at its edges.
// Room on the sides and the top, given back by an equal negative margin, moves
// the clip out past the shadow without moving anything drawn. Not the bottom:
// room there would show the top of the first line past the cap.
const shadowRoom = (style: OverlayStyle): CSSProperties | null => {
  const reach = overlayShadow(style)?.reach;
  return reach
    ? { paddingLeft: reach, paddingRight: reach, paddingTop: reach, marginLeft: `-${reach}`, marginRight: `-${reach}`, marginTop: `-${reach}` }
    : null;
};

// How far a badge's art may be shrunk and still drawn with the crisp filter. The
// browser's default filter for a shrunk image blurs flat badge art (the 72 px
// Twitch file drawn at 20 px reads soft next to text); the crisp filter keeps
// its edges. Past about 6x it starts to skip detail, so very large art (the
// StreamNook member badges are ~1000 px) keeps the default.
const CRISP_BADGE_MAX_SHRINK = 6;

// A badge image: the largest art first (through StreamNook's badge cache, then
// straight from its host), then the URL as given, then any smaller
// sizes the badge carries; nothing at all if every one fails. `boxPx` is the
// badge's on-screen size, which decides the crisp filter once the art's real
// size is known.
const BadgeImg = ({
  src,
  fallbacks,
  alt,
  boxPx,
  style,
  loading,
}: {
  src: string;
  fallbacks?: (string | undefined)[];
  alt: string;
  boxPx: number;
  style: CSSProperties;
  loading?: 'lazy' | 'eager';
}) => {
  const big = hiResBadgeUrl(src);
  const candidates = Array.from(new Set([cachedBadgeUrl(big), big, src, ...(fallbacks ?? [])].filter((u): u is string => !!u)));
  const [at, setAt] = useState(0);
  const [crisp, setCrisp] = useState(false);
  // A chatter who changes badges hands this a new src: start over from its
  // largest art instead of the step the old badge failed down to.
  const [forSrc, setForSrc] = useState(src);
  if (forSrc !== src) {
    setForSrc(src);
    setAt(0);
    setCrisp(false);
  }
  const url = candidates[at];
  if (!url) return null;
  return (
    <img
      src={url}
      alt={alt}
      loading={loading}
      className="inline-block align-middle"
      style={crisp ? { ...style, imageRendering: '-webkit-optimize-contrast' } : style}
      onLoad={(e) => {
        const img = e.currentTarget;
        const shrink = Math.max(img.naturalWidth, img.naturalHeight) / Math.max(1, boxPx);
        const vector = url.startsWith('data:image/svg') || /\.svg(\?|$)/i.test(url);
        setCrisp(!vector && shrink > 1 && shrink <= CRISP_BADGE_MAX_SHRINK);
      }}
      onError={() => setAt((i) => i + 1)}
    />
  );
};

// Draws the first address that loads, else the emote's text code.
const EmoteImg = ({
  segment,
  emoteScale,
  giant = false,
  blurred = false,
}: {
  segment: Extract<MessageSegment, { type: 'emote' }>;
  emoteScale: number;
  giant?: boolean;
  blurred?: boolean;
}) => {
  const candidates = emoteCandidates(segment, giant);
  const key = candidates.join(' ');
  const [at, setAt] = useState(0);
  // A segment that now names another emote starts over from its first address.
  const [forKey, setForKey] = useState(key);
  if (forKey !== key) {
    setForKey(key);
    setAt(0);
  }
  const src = candidates[at];
  if (!src) return <span>{segment.content}</span>;
  const img = (
    <img
      src={src}
      alt={segment.content}
      loading="lazy"
      referrerPolicy="no-referrer"
      className="inline-block w-auto align-middle"
      style={{
        height: `calc(${giant ? 8 : 2}em * ${emoteScale})`,
        maxWidth: `calc(${giant ? 24 : 9}em * ${emoteScale})`,
        margin: blurred ? 0 : '0 0.125rem',
        verticalAlign: giant ? 'middle' : '-0.35em',
        ...(blurred ? { filter: 'blur(6px)', transform: 'scale(1.08)' } : {}),
      }}
      onError={() => setAt((i) => i + 1)}
    />
  );
  if (blurred) {
    return (
      <span
        data-unlisted-blurred="true"
        className="inline-flex items-center justify-center overflow-hidden rounded align-middle"
        style={{ margin: '0 0.125rem', verticalAlign: giant ? 'middle' : '-0.35em' }}
      >
        {img}
      </span>
    );
  }
  return img;
};

// A plainly-typed image for badges/avatars/emoji/cheermotes (no id to rebuild from):
// if the src is missing or fails to load, it renders `fallback` (a unicode char, or
// nothing) rather than a broken-image icon. React owns the swap, so it can't flicker.
interface FallbackImgProps {
  src?: string;
  alt?: string;
  className?: string;
  style?: CSSProperties;
  loading?: 'lazy' | 'eager';
  referrerPolicy?: HTMLAttributeReferrerPolicy;
  fallback?: ReactNode;
  /** Marks a chat GIF, for the Max lines measurement (useGifLine). */
  'data-overlay-gif'?: string;
}
const FallbackImg = ({ fallback = null, ...props }: FallbackImgProps) => {
  const [failed, setFailed] = useState(false);
  if (failed || !props.src) return <>{fallback}</>;
  return <img {...props} onError={() => setFailed(true)} />;
};

// A Twitch chat GIF (GIPHY-backed, Tier 2/3 subscribers). Drawn at the
// gigantified size, inline where it was typed, so a GIF message reads like a
// text message: the GIF starts right after the name. Its TOP sits on the top of
// the name's line (text-top), so the name stays on the first line and the GIF
// hangs below it; middle alignment would push the name down to the GIF's
// centre. The extra height stays inside this row's own line box. The URL is used
// exactly as Twitch sent it, and a failed load shows the description Twitch put
// in the message text. The GIF size setting scales it on top of Emote size.
const GifImg = ({ segment, emoteScale, gifScale }: { segment: Extract<MessageSegment, { type: 'gif' }>; emoteScale: number; gifScale: number }) => (
  <FallbackImg
    src={segment.gif_url}
    alt={segment.content}
    loading="lazy"
    referrerPolicy="no-referrer"
    data-overlay-gif=""
    className="inline-block w-auto"
    style={{ height: `calc(8em * ${emoteScale} * ${gifScale})`, maxWidth: `min(100%, calc(24em * ${emoteScale} * ${gifScale}))`, margin: '0 0.125rem', borderRadius: '0.35em', verticalAlign: 'text-top', objectFit: 'contain' }}
    fallback={<span>{segment.content}</span>}
  />
);

// Max lines on a row with a GIF. A GIF too wide for what is left of the name's
// line wraps below it, and a plain line cap would cut that whole line away, so
// the row measures which line its (last) GIF starts on and the cap always
// reaches it (messageLineClamp). Read with the clamp lifted: past the cap a
// clamped block need not lay out, or report, the lines it hides. Re-read when
// the row or a GIF changes size: a GIF that loads, a narrower overlay.
const measureGifLine = (line: HTMLElement): number => {
  const gifs = line.querySelectorAll<HTMLElement>('img[data-overlay-gif]');
  const gif = gifs[gifs.length - 1];
  if (!gif || typeof document.createRange !== 'function') return 0;
  const saved = { display: line.style.display, clamp: line.style.webkitLineClamp };
  line.style.display = 'block';
  line.style.webkitLineClamp = 'none';
  try {
    const range = document.createRange();
    range.setStart(line, 0);
    range.setEndBefore(gif);
    return gifLineIndex(Array.from(range.getClientRects()), gif.getBoundingClientRect().top);
  } finally {
    line.style.display = saved.display;
    line.style.webkitLineClamp = saved.clamp;
  }
};

const useGifLine = (active: boolean, message: OverlayMessage, style: OverlayStyle) => {
  const ref = useRef<HTMLDivElement>(null);
  const [gifLine, setGifLine] = useState(0);
  useLayoutEffect(() => {
    const line = ref.current;
    if (!active || !line) return;
    const measure = () => {
      const next = measureGifLine(line);
      setGifLine((prev) => (prev === next ? prev : next));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(line);
    line.querySelectorAll('img[data-overlay-gif]').forEach((gif) => ro.observe(gif));
    return () => ro.disconnect();
  }, [active, message, style]);
  return [ref, active ? gifLine : 0] as const;
};

const badgeUrl = (b: OverlayMessage['badges'][number]): string | undefined =>
  b.image_url_4x || b.image_url_2x || b.image_url_1x;

// Smaller sizes a platform badge also carries, tried in order if the bigger ones fail.
const badgeFallbacks = (b: OverlayMessage['badges'][number]): (string | undefined)[] =>
  [b.image_url_2x, b.image_url_1x];

// YouTube role badges (mod / owner / verified) carry no image over the API —
// only an iconType — so a YouTube row gets its authentic platform art here
// instead of borrowing Twitch's. Glyphs + colors are YouTube's own, extracted
// from its `live-chat-badges` icon set (moderator/owner use a 16 viewBox, verified
// a 24 one). Member/supporter badges arrive as real custom images (image_url_1x),
// so they aren't listed. Keys match the role names youtube.rs emits.
const ytBadge = (viewBox: string, inner: string): string =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">${inner}</svg>`)}`;
const YT_ROLE_BADGES: Record<string, string> = {
  moderator: ytBadge(
    '0 0 24 24',
    '<path fill="#3ea6ff" d="M3 4.998v9.857a6 6 0 003.365 5.39L12 23l5.635-2.755A6 6 0 0021 14.855V4.998a1 1 0 00-.656-.938L12 1 3.656 4.06A1 1 0 003 4.998Z"/>',
  ),
  // Owner has NO badge on YouTube — the name renders in a yellow pill instead
  // (not yet implemented), so `broadcaster` is intentionally absent here.
  verified: ytBadge(
    '0 0 24 24',
    '<path fill="#999999" d="M9 16.2L4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4L9 16.2z"/>',
  ),
};
// YouTube renders badges AFTER the name, ordered verified, then moderator, then
// the member/subscriber badge (matching YouTube's own chat).
const YT_BADGE_ORDER: Record<string, number> = { verified: 0, moderator: 1, subscriber: 2 };

// YouTube/TikTok author photos arrive as tiny thumbnails; bump the `=sNN` size
// param so the avatar renders crisply. Leaves URLs without the param untouched.
const hiResAvatar = (url: string): string => url.replace(/=s\d+(-|$)/, '=s160$1');

// Kick puts emotes into the reply PARENT body as literal `[emote:id:name]` tokens
// (the main message body is pre-tokenized into segments; the reply body is only a
// raw string). Render those tokens as Kick emote images so a Kick reply doesn't
// show raw `[emote:...]` markup. No-op for Twitch/YouTube/TikTok reply bodies,
// which never contain the token.
const KICK_EMOTE_TOKEN = /\[emote:(\d+):([^\]]*)\]/g;
const renderReplyBody = (text: string): ReactNode => {
  if (!text || !text.includes('[emote:')) return text;
  const out: ReactNode[] = [];
  let last = 0;
  let key = 0;
  let m: RegExpExecArray | null;
  KICK_EMOTE_TOKEN.lastIndex = 0;
  while ((m = KICK_EMOTE_TOKEN.exec(text)) !== null) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const name = m[2] || 'emote';
    out.push(
      <FallbackImg
        key={`re-${key++}`}
        src={`https://files.kick.com/emotes/${m[1]}/fullsize`}
        alt={name}
        fallback={name}
        referrerPolicy="no-referrer"
        className="inline-block align-middle"
        style={{ height: '1.4em', margin: '0 0.1em', verticalAlign: '-0.3em' }}
      />,
    );
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
};

// Map each platform's msg-id/msg_type to its event category (EventCategory + the
// filter list live in overlayConfig; the icon map + text helpers stay here with
// the renderer). A copy of Rust's `chat_row_view::EVENT_CATEGORIES`, pinned by the
// Rust test `the_overlay_category_table_matches`: this file is synced to the site
// by a fixed file map, so it keeps its own table instead of importing one. A watch
// streak is a Milestone, never a Subscription.
const CATEGORY_OF: Record<string, EventCategory> = {
  sub: 'subscription', resub: 'subscription', primepaidupgrade: 'subscription',
  giftpaidupgrade: 'subscription', anongiftpaidupgrade: 'subscription',
  standardpayforward: 'subscription', communitypayforward: 'subscription',
  membership: 'subscription', sharedchatnotice: 'subscription',
  subgift: 'gift', submysterygift: 'gift', anonsubgift: 'gift', anonsubmysterygift: 'gift',
  membergift: 'gift', giftedsub: 'gift', tiktok_gift: 'gift', kick_gift: 'gift', kick_gifted: 'gift',
  raid: 'raid', unraid: 'raid',
  announcement: 'announcement', ritual: 'announcement',
  viewermilestone: 'milestone', watchstreak: 'milestone', bitsbadgetier: 'milestone',
  charitydonation: 'cheer', cheer: 'cheer', bits: 'cheer', superchat: 'cheer', superticker: 'cheer', supersticker: 'cheer',
  tiktok_follow: 'follow', tiktok_share: 'follow', follow: 'follow', kick_follow: 'follow',
  emotelevelingchestshare: 'legendary',
};

const categoryOf = (msgType?: string): EventCategory =>
  (msgType && CATEGORY_OF[msgType]) || 'announcement';

// A Twitch bits cheer arrives as an ordinary chat message carrying a bit count, not as
// a USERNOTICE with a msg-id, so it never reaches the event branch on its own. This is
// what promotes it when the streamer asks for the card treatment. Kept next to
// CATEGORY_OF because the row and the list-level filter both have to agree on it.
const isCheerMessage = (m: OverlayMessage): boolean =>
  (m.provider ?? 'twitch') === 'twitch' && (m.metadata?.bits_amount ?? 0) > 0;

// A channel-point redemption with no text. Chat never carries one: the feed builds
// the row from Twitch's channel points feed and names the reward in `sn-reward-title`
// (cost and image ride `sn-reward-cost` / `sn-reward-image`). Rewards that ask for
// text still arrive as ordinary chat messages, so they are not events here.
const rewardTitleOf = (m: OverlayMessage): string | undefined =>
  (m.provider ?? 'twitch') === 'twitch' ? (m.tags?.['sn-reward-title'] || undefined) : undefined;

// Twitch's default channel points glyph, for a points amount or a reward with no art.
const PointsGlyph = ({ size = '0.9em' }: { size?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style={{ display: 'inline', verticalAlign: '-0.1em', marginRight: '0.15em' }}>
    <path d="M12 5v2a5 5 0 0 1 5 5h2a7 7 0 0 0-7-7Z" />
    <path fillRule="evenodd" d="M1 12C1 5.925 5.925 1 12 1s11 4.925 11 11-4.925 11-11 11S1 18.075 1 12Zm11 9a9 9 0 1 1 0-18 9 9 0 0 1 0 18Z" clipRule="evenodd" />
  </svg>
);

// 7TV's brand blue and its wordmark (SevenTV/Extension public/logo.svg), for the
// emote set rows.
const SEVENTV_BLUE = '#29b6f6';
const SevenTvMark = () => (
  <svg viewBox="0 0 109.6 80.9" fill={SEVENTV_BLUE} aria-hidden="true" style={{ height: '0.8em', width: 'auto' }}>
    <path d="M84.1,22.2l5-8.7,2.7-4.6L86.8.2V0H60.1l5,8.7,5,8.7,2.8,4.8H84.1" />
    <path d="M29,80.6l5-8.7,5-8.7,5-8.7,5-8.7,5-8.7,5-8.7L62.7,22l-5-8.7-5-8.7L49.9.1H7.7l-5,8.7L0,13.4l5,8.7v.2h32l-5,8.7-5,8.7-5,8.7-5,8.7-5,8.7L8.5,72l5,8.7v.2H29" />
    <path d="M70.8,80.6H86.1l5-8.7,5-8.7,5-8.7,5-8.7,3.5-6-5-8.7v-.2H89.2l-5,8.7-5,8.7-.7,1.3-5-8.7-5-8.7-.7-1.3-5,8.7-5,8.7L55,53.1l5,8.7,5,8.7,5,8.7.8,1.4" />
  </svg>
);

// The card every event row sits in, in the streamer's event style: 'plain' a
// tinted bar in the accent colour, 'outline' a ring (optionally filled and
// animated), 'streamnook' the app's wash for the event (`washClass`).
const eventFrame = (
  style: OverlayStyle,
  accent: string,
  washClass: string | undefined,
): { className: string | undefined; css: CSSProperties } => {
  const isStreamNook = style.eventStyle === 'streamnook';
  const isOutline = style.eventStyle === 'outline';
  const animType =
    style.eventAnimation === 'sheen' || style.eventAnimation === 'pulse' || style.eventAnimation === 'chase'
      ? style.eventAnimation
      : null;
  const outlineAnimClass =
    isOutline && animType ? `sn-ft-anim-ring sn-ft-t-${animType}${style.eventAnimateRepeat === true ? ' sn-ft-loop' : ''}` : undefined;
  const ring = (style.eventOutlineColor || '').trim() || accent;
  return {
    className: isStreamNook ? washClass : outlineAnimClass,
    css: {
      flex: 1, minWidth: 0, display: 'flex', alignItems: 'flex-start', gap: '0.5em',
      // Em, not px: the whole renderer is drawn at ss× and scaled back down, so a
      // raw px padding here came out half-size on the hosted overlay while the
      // builder preview (ss=1) showed it full — the two never matched.
      padding: '0.2em 0.55em', borderRadius: '0.4em',
      ...(isStreamNook
        ? { border: '1px solid rgba(255,255,255,0.08)' }
        : isOutline
          ? {
              // The first-time chatter ring treatment, tinted with the accent (or
              // the streamer's one fixed eventOutlineColor). Em-sized real border
              // (see the first-time ring note: px strokes go sub-pixel under
              // supersampling), opt-in fill clipped to the padding box, opt-in
              // border animation (eventAnimation).
              position: 'relative',
              borderRadius: '0.5em',
              border: `0.09em solid color-mix(in srgb, ${ring} 60%, transparent)`,
              ...(style.eventFill === true
                ? { backgroundColor: `color-mix(in srgb, ${ring} 8%, transparent)`, backgroundClip: 'padding-box' as const }
                : null),
            }
          : { borderLeft: `2px solid ${accent}`, background: `linear-gradient(90deg, color-mix(in srgb, ${accent} 20%, transparent), transparent)` }),
    },
  };
};

const seventvChangeLabel = (action: SeventvEmoteChange['action'], pt: PrimitiveTranslateFn): string => {
  switch (action) {
    case 'added': return pt('overlay-chat-seventv-added-label', 'Added Emote');
    case 'removed': return pt('overlay-chat-seventv-removed-label', 'Removed Emote');
    case 'renamed': return pt('overlay-chat-seventv-renamed-label', 'Renamed Emote');
  }
};

// Twitch's own animated gem for the tier, matching the in-app cheer card.
const cheerGemUrl = (bits: number): string => {
  const tier = bits >= 10000 ? '10000' : bits >= 5000 ? '5000' : bits >= 1000 ? '1000' : bits >= 100 ? '100' : '1';
  return `https://d3aqoihi2n8ty8.cloudfront.net/actions/cheer/dark/animated/${tier}/2.gif`;
};

const CATEGORY_ICON: Record<EventCategory, typeof Gift> = {
  subscription: Star, gift: Gift, raid: Users, cheer: DollarSign,
  milestone: Flame, redemption: Sparkles, follow: Heart, announcement: Megaphone,
  legendary: Gem,
};

// StreamNook event style — each category gets the app's own signature wash, so a
// watch-streak milestone reads as fire (orange), a cheer as bits (purple/blue), a
// sub as the iridescent multi-color, etc. — never all the same sub gradient. The
// four app classes (subscription/watchstreak/bits/donation) map 1:1 to ChatMessage's
// isSubscription/isWatchStreak/bits/isDonation paths; raid/follow/announcement have
// no dedicated app class, so they take a category-tinted wash of the same shape.
const CATEGORY_GRADIENT: Record<EventCategory, string> = {
  subscription: 'sn-ev-subscription',
  gift: 'sn-ev-subscription', // gifts render on the sub card in-app
  milestone: 'sn-ev-watchstreak',
  cheer: 'sn-ev-bits',
  raid: 'sn-ev-raid',
  redemption: 'sn-ev-redemption',
  follow: 'sn-ev-follow',
  announcement: 'sn-ev-announcement',
  legendary: 'sn-ev-subscription',
};

// Fallback text only when the platform sent no system-msg (rare — every provider
// event carries one). Category-appropriate, so it never mislabels a type.
const eventFallback = (category: EventCategory, name: string, pt: PrimitiveTranslateFn): string => {
  switch (category) {
    case 'subscription': return pt('overlay-chat-event-sub', `${name} subscribed!`, { name });
    case 'gift': return pt('overlay-chat-event-gift', `${name} gifted a subscription!`, { name });
    case 'raid': return pt('overlay-chat-event-raid', `${name} is raiding!`, { name });
    case 'cheer': return pt('overlay-chat-event-cheer', `${name} cheered!`, { name });
    case 'milestone': return pt('overlay-chat-event-milestone', `${name} hit a milestone!`, { name });
    case 'redemption': return pt('overlay-chat-event-redemption', `${name} redeemed a reward`, { name });
    case 'follow': return pt('overlay-chat-event-follow', `${name} followed!`, { name });
    default: return pt('overlay-chat-event-generic', `${name} — event`, { name });
  }
};

type OverlayLegendaryPull = NonNullable<NonNullable<OverlayMessage['metadata']>['legendary_pulls']>[number];
type OverlayLegendaryTier = OverlayLegendaryPull['tier'];

const LEGENDARY_TIER_INK: Record<'dark' | 'light', Record<OverlayLegendaryTier, string>> = {
  dark: { uncommon: '#86efac', rare: '#a5d0fe', epic: '#dcbcfe', divine: '#fcd34d' },
  light: { uncommon: '#125029', rare: '#1e40af', epic: '#6b21a8', divine: '#733608' },
};

const legendaryTierLabel = (tier: OverlayLegendaryTier, pt: PrimitiveTranslateFn): string => {
  switch (tier) {
    case 'uncommon': return pt('legendary-tier-uncommon', 'Uncommon');
    case 'rare': return pt('legendary-tier-rare', 'Rare');
    case 'epic': return pt('legendary-tier-epic', 'Epic');
    case 'divine': return pt('legendary-tier-divine', 'Divine');
  }
};

const LEGENDARY_TIER_RANK: Record<OverlayLegendaryTier, number> = { uncommon: 1, rare: 2, epic: 3, divine: 4 };

const legendaryPullsOf = (message: OverlayMessage): OverlayLegendaryPull[] =>
  (message.metadata?.legendary_pulls ?? [])
    .filter((pull) => !!pull?.id && Object.prototype.hasOwnProperty.call(LEGENDARY_TIER_RANK, pull.tier))
    .map((pull, at) => ({ pull, at }))
    .sort((a, b) => LEGENDARY_TIER_RANK[b.pull.tier] - LEGENDARY_TIER_RANK[a.pull.tier] || a.at - b.at)
    .map(({ pull }) => pull);

const legendaryTokensOf = (message: OverlayMessage): string | undefined => {
  const tokens = legendaryPullsOf(message)
    .map((pull) => pull.token)
    .filter((token) => !!token);
  return tokens.length > 0 ? tokens.join(' ') : undefined;
};

// ── Unicode emoji → one consistent style ────────────────────────────────────
// Platforms disagree: some tokenize emoji into image segments, others leave them
// as raw unicode (drawn by the streamer's OS font). To make a merged overlay
// consistent, a chosen vendor style re-renders EVERY emoji as that style's image.
// FE0F is KEPT in the codepoint (emoji-datasource filenames include it, e.g.
// 2764-fe0f.png) for wider coverage. Portable copy of the app's emojiService idea.
const EMOJI_REGEX = /\p{Regional_Indicator}{2}|(?:\p{Emoji_Presentation}|\p{Emoji}\uFE0F)(?:\p{Emoji_Modifier})?(?:\u200D(?:\p{Emoji_Presentation}|\p{Emoji}\uFE0F)(?:\p{Emoji_Modifier})?)*/gu;
const EMOJI_CDN: Record<string, string> = {
  apple: 'https://cdn.jsdelivr.net/npm/emoji-datasource-apple@15.1.2/img/apple/64',
  google: 'https://cdn.jsdelivr.net/npm/emoji-datasource-google@15.1.2/img/google/64',
  facebook: 'https://cdn.jsdelivr.net/npm/emoji-datasource-facebook@15.1.2/img/facebook/64',
};
const emojiImageUrl = (emoji: string, style: string): string | null => {
  const cps = [...emoji].map((c) => c.codePointAt(0)!);
  // Twitter renders from Twemoji SVG — vector, so it's sharp at any size (no 64px
  // ceiling). Twemoji strips FE0F from filenames. The other vendors are proprietary
  // raster; emoji-datasource's 64px (keeps FE0F) is the best the open CDNs offer.
  if (style === 'twitter') {
    const cp = cps.filter((c) => c !== 0xfe0f).map((c) => c.toString(16)).join('-');
    return `https://cdn.jsdelivr.net/gh/jdecked/twemoji@15.1.0/assets/svg/${cp}.svg`;
  }
  const base = EMOJI_CDN[style];
  if (!base) return null;
  const cp = cps.map((c) => c.toString(16)).join('-');
  return `${base}/${cp}.png`;
};
const isUnicodeEmoji = (s: string): boolean => { EMOJI_REGEX.lastIndex = 0; return EMOJI_REGEX.test(s); };
const emojiImg = (emoji: string, url?: string, key?: string | number): ReactNode => (
  <FallbackImg
    key={key}
    src={url}
    alt={emoji}
    loading="lazy"
    className="inline-block align-middle"
    style={{ height: '1.25em', margin: '0 0.05em', verticalAlign: '-0.2em' }}
    fallback={<span>{emoji}</span>}
  />
);
const renderTextWithEmoji = (text: string, style: string): ReactNode => {
  if (!text) return text;
  EMOJI_REGEX.lastIndex = 0;
  if (!EMOJI_REGEX.test(text)) return text;
  EMOJI_REGEX.lastIndex = 0;
  const out: ReactNode[] = [];
  let last = 0;
  let key = 0;
  let m: RegExpExecArray | null;
  while ((m = EMOJI_REGEX.exec(text)) !== null) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const emoji = m[0];
    const url = emojiImageUrl(emoji, style);
    out.push(url ? emojiImg(emoji, url, `e-${key++}`) : emoji);
    last = m.index + emoji.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
};

/** `images`: this message may draw uploaded pictures (the Uploaded images
 *  switch and its From choice, decided once per message). */
const OverlaySegment = ({ segment, style, emoteScale, giant = false, images = false }: { segment: MessageSegment; style: OverlayStyle; emoteScale?: number; giant?: boolean; images?: boolean }) => {
  const scale = emoteScale ?? style.emoteScale;
  const emojiStyle = style.emojiStyle;
  if (segment.type === 'emote') {
    // A 7TV personal emote belongs to the SENDER, not the channel, so it renders
    // in rooms that never added it. With the toggle off, show what they typed.
    if (segment.is_personal && style.showPersonalEmotes === false) {
      return <span>{segment.content}</span>;
    }
    return (
      <EmoteImg
        segment={segment}
        emoteScale={scale}
        giant={giant}
        blurred={Boolean(segment.is_unlisted && style.blurUnlisted7tvEmotes)}
      />
    );
  }
  if (segment.type === 'emoji') {
    const uni = isUnicodeEmoji(segment.content);
    // A unicode emoji under System style renders as the OS glyph.
    if (uni && emojiStyle === 'system') return <span>{segment.content}</span>;
    // Unicode emoji in a vendor style → re-image it; a custom (non-unicode) emoji
    // keeps its own platform image. Falls back to the literal char if the CDN 404s.
    const url = (uni ? emojiImageUrl(segment.content, emojiStyle) : null) || segment.emoji_url;
    return emojiImg(segment.content, url);
  }
  if (segment.type === 'cheermote') {
    return (
      <span className="inline-flex items-center align-middle" style={{ margin: '0 0.125rem' }}>
        <FallbackImg src={segment.cheermote_url} alt={segment.content} className="inline-block align-middle" style={{ height: `calc(1.75em * ${scale})` }} />
        <span style={{ color: segment.color, fontWeight: 700, marginLeft: 2 }}>{segment.bits}</span>
      </span>
    );
  }
  if (segment.type === 'gif') {
    // Off renders the description Twitch sent, the way personal emotes off
    // renders the word typed. On, the GIF draws at the gigantified size, inline.
    if (style.showGifs === false) return <span>{segment.content}</span>;
    return <GifImg segment={segment} emoteScale={scale} gifScale={style.gifScale ?? 1} />;
  }
  if (segment.type === 'link') {
    // A picture on one of StreamNook's upload hosts draws in place of its link.
    // A link that fails to load hides rather than leaving a broken image.
    if (images && isUploadedImage(segment.url)) {
      return (
        <img
          src={segment.url}
          alt=""
          referrerPolicy="no-referrer"
          className="inline-block align-bottom"
          style={{ maxHeight: `calc(6em * ${style.uploadedImageScale ?? 1})`, maxWidth: '100%', borderRadius: 6, margin: '0.125rem 0' }}
          onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
        />
      );
    }
    // 'plain' inherits the body color from the container, so a link reads as
    // ordinary text; underlining is independent of the color choice.
    return (
      <span
        style={{
          color: style.linkStyle === 'plain' ? undefined : (style.linkColor || '').trim() || DEFAULT_LINK_COLOR,
          textDecoration: style.linkUnderline === false ? 'none' : 'underline',
        }}
      >
        {segment.content}
      </span>
    );
  }
  // Plain text: under a vendor style, image any unicode emoji sitting in the text.
  return <span>{emojiStyle === 'system' ? segment.content : renderTextWithEmoji(segment.content, emojiStyle)}</span>;
};

const StackedEmote = ({
  segs,
  style,
  emoteScale,
  giant = false,
}: {
  segs: MessageSegment[];
  style: OverlayStyle;
  emoteScale?: number;
  giant?: boolean;
}) => (
  <span
    style={{
      display: 'inline-grid',
      alignItems: 'center',
      justifyItems: 'center',
      verticalAlign: giant ? 'middle' : '-0.35em',
    }}
  >
    {segs.map((seg, k) => (
      <span key={k} style={{ gridArea: '1 / 1', display: 'inline-flex' }}>
        <OverlaySegment segment={seg} style={style} emoteScale={emoteScale} giant={giant} />
      </span>
    ))}
  </span>
);

const SourceTag = ({ provider, mode }: { provider: ProviderId; mode: OverlayStyle['sourceTag'] }) => {
  if (mode === 'none') return null;
  const meta = PROVIDERS[provider] ?? PROVIDERS.twitch;
  if (mode === 'dot') {
    return (
      <span
        aria-hidden="true"
        className="inline-block flex-shrink-0"
        style={{ width: '0.5em', height: '0.5em', borderRadius: '9999px', backgroundColor: meta.color, marginRight: '0.4em', verticalAlign: '0.05em' }}
      />
    );
  }
  if (mode === 'icon') {
    // An inline-flex SVG defaults to the text baseline, which floats the logo high
    // above the line. Nudge it down so its center sits with the badges/name cluster.
    return (
      <span className="inline-flex items-center flex-shrink-0" style={{ marginRight: '0.4em', verticalAlign: '-0.1em' }}>
        <ProviderIcon provider={provider} size="1em" />
      </span>
    );
  }
  return (
    <span
      className="inline-flex items-center flex-shrink-0"
      style={{
        fontSize: '0.72em', fontWeight: 700, lineHeight: 1, letterSpacing: '0.02em',
        color: meta.color, marginRight: '0.45em', padding: '0.12em 0.4em', borderRadius: '0.4em',
        backgroundColor: `color-mix(in srgb, ${meta.color} 16%, transparent)`,
      }}
    >
      {meta.label}
    </span>
  );
};

// Known-bot list and the bot-badge check are shared with the chat widget's
// chat filters (utils/knownBots.ts) so both surfaces agree on what a bot is.

const isBotMessage = (m: OverlayMessage): boolean => {
  if (KNOWN_BOTS.has((m.username || '').toLowerCase())) return true;
  // The "Chat Bot" badge — from either the Twitch badge set or a resolved
  // third-party badge — flags the account as a bot.
  if ((m.badges ?? []).some((b) => isChatBotBadge(b.title) || isChatBotBadge(b.name))) return true;
  if ((m.extraBadges ?? []).some((b) => isChatBotBadge(b.title))) return true;
  return false;
};

// Uploaded pictures: on, and either from everyone or this sender is trusted. The
// row and the link-only filter both ask, so a picture never counts as a bare link.
const drawsUploadedImages = (style: OverlayStyle, m: OverlayMessage): boolean =>
  style.showUploadedImages === true && (style.uploadedImagesFrom === 'everyone' || isTrustedSender(m.badges));

// A community gift bomb is a `submysterygift` ("X is gifting N subs") plus N
// individual `subgift`s that share an origin id. Keep the announcement, drop the
// individual gifts, so the overlay shows ONE row instead of N. Order-independent
// (matches how the app's activity feed collapses them).
const collapseGiftBombs = (messages: OverlayMessage[]): OverlayMessage[] => {
  const bombs = new Set<string>();
  for (const m of messages) {
    const mt = effectiveMsgType(m);
    if (isGiftBombAnnouncement(mt)) {
      const o = giftBombOriginOf(m.tags);
      if (o) bombs.add(o);
    }
  }
  if (bombs.size === 0) return messages;
  return messages.filter((m) => {
    const mt = effectiveMsgType(m);
    if (isGiftBombChild(mt)) {
      const o = giftBombOriginOf(m.tags);
      if (o && bombs.has(o)) return false;
    }
    return true;
  });
};

// Leading @ on a username (YouTube handles arrive as "@name"), stripped when the
// streamer turns the @ off.
const stripAt = (name: string): string => name.replace(/^@+/, '');

// A chatter's first-ever message in the channel. Twitch sends the signal (the
// first-msg IRC tag in the hosted client, is_first_message from the app pipeline);
// other platforms have no equivalent, so this never fires for them.
const isFirstTimeChat = (m: OverlayMessage): boolean =>
  m.tags?.['first-msg'] === '1' || m.metadata?.is_first_message === true;

// First-time chatter accents. 'twitch' mirrors Twitch base chat (pink outline +
// label, a 1px inset ring, no glow). 'streamnook' mirrors the app chat's default
// first-time highlight: a purple gradient wash fading to the right, a 4px left
// border, and a right-aligned "First message in chat" label at 60% opacity
// (ChatMessage's builtInEventColor path with its #a855f7 default at 20% tint).
const FIRST_TIME_PINK = '#ff38db';
const FIRST_TIME_PURPLE = '#a855f7';

// Drop a leading "<name> " from an event's system message so the decorated style
// can show the paint-decorated name itself without duplicating it.
const stripLeadingName = (text: string, names: (string | undefined)[]): string => {
  for (const n of names) {
    if (n && text.toLowerCase().startsWith(`${n.toLowerCase()} `)) return text.slice(n.length).trimStart();
  }
  return text;
};

// Twitch's numeric sub-plan ids as the platform labels them. Anything else (a
// YouTube tier name, a Kick plan) is already human-readable and passes through.
const SUB_PLAN_LABELS: Record<string, string> = {
  '1000': 'Tier 1',
  '2000': 'Tier 2',
  '3000': 'Tier 3',
  Prime: 'Prime',
};

// A positive integer from an IRC tag, or undefined. Zero counts as absent: the
// platforms send these tags only when the value means something, and a template
// that resolved {months} to 0 would read as broken.
const tagCount = (raw?: string): number | undefined => {
  const n = Number.parseInt(raw ?? '', 10);
  return Number.isFinite(n) && n > 0 ? n : undefined;
};

// A non-empty tag value with Twitch's escaped spaces restored, or undefined.
const tagText = (raw?: string): string | undefined => {
  const v = (raw ?? '').replace(/\\s/g, ' ').trim();
  return v || undefined;
};

// Twitch sends a charity donation as an integer in the currency's smallest unit
// plus the exponent to shift by (1234 + exponent 2 = 12.34). Formatted here so a
// template gets "$12.34" rather than a number it would have to caption itself.
const charityAmount = (t: Record<string, string>, locale: string): string | undefined => {
  const raw = Number.parseInt(t['msg-param-donation-amount'] ?? '', 10);
  if (!Number.isFinite(raw)) return undefined;
  const exponent = Number.parseInt(t['msg-param-exponent'] ?? '2', 10);
  const value = raw / Math.pow(10, Number.isFinite(exponent) ? exponent : 2);
  const currency = t['msg-param-donation-currency'] || 'USD';
  try {
    return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(value);
  } catch {
    // An unrecognized currency code throws rather than degrading, so fall back
    // to the bare number instead of losing the token entirely.
    return String(value);
  }
};

// Real values behind an event, for a streamer's custom wording. Everything comes
// off the event itself — a token with no value makes renderEventTemplate bail to
// the platform's own system message rather than fill a hole with a guess.
const eventTemplateContext = (
  message: OverlayMessage,
  category: EventCategory,
  bits: number,
  platformAction: string,
  locale: string,
): EventTemplateContext => {
  const t = message.tags ?? {};
  const plan = t['msg-param-sub-plan'];
  const provider = (message.provider ?? 'twitch') as ProviderId;
  const months = tagCount(t['msg-param-cumulative-months']) ?? tagCount(t['msg-param-months']);
  const tierDigit = plan && /^[123]000$/.test(plan) ? Number.parseInt(plan.charAt(0), 10) : undefined;
  const rewardCost = tagCount(t['sn-reward-cost']);
  return {
    username: message.display_name || message.username || undefined,
    userLogin: message.username || undefined,

    tier: plan ? (SUB_PLAN_LABELS[plan] ?? plan) : tagText(t['msg-param-sub-plan-name']),
    tierNumber: tierDigit,
    planName: tagText(t['msg-param-sub-plan-name']),
    months,
    // Only from a full year up, so "{years} years" can never render "0 years".
    years: months && months >= 12 ? Math.floor(months / 12) : undefined,
    // Subs carry a month streak; a watch-streak Milestone carries its count in
    // msg-param-value instead, which is the number a "consecutive days" wording wants.
    streak: category === 'milestone'
      ? tagCount(t['msg-param-value'])
      : tagCount(t['msg-param-streak-months']),
    giftMonths: tagCount(t['msg-param-gift-months']),
    multimonth: tagCount(t['msg-param-multimonth-duration']),
    priorGifter: tagText(t['msg-param-prior-gifter-display-name']),

    recipient: tagText(t['msg-param-recipient-display-name']),
    recipientLogin: tagText(t['msg-param-recipient-user-name']),
    count: tagCount(t['msg-param-mass-gift-count']),
    gifterTotal: tagCount(t['msg-param-sender-count']),

    bits: bits > 0 ? bits : undefined,
    charity: tagText(t['msg-param-charity-name']),
    amount: charityAmount(t, locale),

    viewers: tagCount(t['msg-param-viewerCount']),

    points: tagCount(t['msg-param-copoReward']),

    reward: tagText(t['sn-reward-title']),
    cost: rewardCost !== undefined ? formatOverlayNumber(rewardCost, locale) : undefined,
    emotes: category === 'legendary' ? legendaryTokensOf(message) : undefined,

    // The channel key is composite off Twitch ("youtube:slug"), so show the part
    // a viewer would recognize.
    channel: (message.channel ?? '').split(':').pop() || undefined,
    platform: PROVIDERS[provider]?.label ?? PROVIDERS.twitch.label,
    time: message.metadata?.formatted_timestamp || undefined,
    default: platformAction || undefined,
  };
};

const OverlayRow = ({ message, style, expiring, enterDelay }: { message: OverlayMessage; style: OverlayStyle; expiring?: boolean; enterDelay?: number }) => {
  const pt = usePrimitiveT();
  const locale = usePrimitiveLocale();
  // Undefined: the row does not play its entrance (catch-up, or mounting again
  // later); otherwise how long it waits behind the rows that arrived with it.
  const enterVar = enterDelay ? ({ '--sn-ov-enter-delay': `${enterDelay}ms` } as CSSProperties) : undefined;
  const provider = (message.provider ?? 'twitch') as ProviderId;
  // Max lines on a GIF row measures the GIF's line (useGifLine); up here,
  // ahead of the event rows' early return, as hooks have to be.
  const gifRowClamped =
    messageLineClamp(style.maxMessageLines) >= 1 &&
    style.showGifs !== false &&
    (message.segments ?? []).some((s) => s.type === 'gif');
  const [lineRef, gifLine] = useGifLine(gifRowClamped, message, style);
  const rawColor = message.color || '#9147ff';
  const color =
    style.readableNameColors === false ? rawColor : adjustNameColor(rawColor, 'hsl_loop', overlayBackdropIsDark(style));
  // The overlay renders paints at full fidelity ('all' shadows) so the hosted page
  // and the builder preview always match, independent of any personal chat setting.
  // 7TV paint on the name, unless the streamer turned paints off.
  const paintOn = style.showPaints !== false && !!message.paint;
  const nameTextStyle = useMemo<CSSProperties>(
    () => (paintOn && message.paint ? computePaintStyle(message.paint, color, 'all') : { color }),
    [paintOn, message.paint, color],
  );

  const badgeSize = `calc(1.35em * ${style.badgeScale})`;
  // The same size in on-screen pixels (style.fontSize is the canvas font size,
  // whatever the supersampling), for BadgeImg's crisp-filter choice.
  const badgePx = 1.35 * style.fontSize * style.badgeScale;
  // Native platform badges obey showBadges. Everything else — StreamNook member
  // badge, 7TV, FFZ, Chatterino, and the rest — obeys the showThirdPartyBadges
  // master AND a per-provider allowlist, each toggling independently by the
  // badge's `source` ('streamnook' for the member badge). A Homies custom badge
  // (category 'homies-custom') has its own entry, apart from the Homies roles.
  // The newer providers are opt-in: off until switched on (badgeProviderHidden).
  const badgeSourceHidden = (src?: string) => badgeProviderHidden(style, src || '');
  const extraBadgeHidden = (b: { source?: string; category?: string }) =>
    badgeSourceHidden(b.category === 'homies-custom' ? 'homies-custom' : b.source);
  const nativeBadgesOn = style.showBadges;
  const thirdPartyOn = style.showThirdPartyBadges !== false;
  // YouTube owners have no badge — their name renders in a gold pill instead — so
  // the broadcaster "badge" (the owner signal from the service) is dropped from the
  // rendered set and only used to detect the owner for the pill below.
  const isYtOwner = provider === 'youtube' && (message.badges ?? []).some((b) => b.name === 'broadcaster');
  const imagesHere = drawsUploadedImages(style, message);
  // Twitch badges also obey the per-category hide list (predictions, bits, ...),
  // matched by badge set id. Other platforms reuse names like 'subscriber', so
  // the categories apply to Twitch rows only.
  const hiddenTwitchCategories = style.hiddenTwitchBadgeCategories ?? [];
  const twitchCategoryHidden = (setId: string) => {
    if (provider !== 'twitch' || hiddenTwitchCategories.length === 0) return false;
    const category = twitchBadgeCategory(setId);
    return category != null && hiddenTwitchCategories.includes(category);
  };
  const nativeBadges = (message.badges ?? [])
    .filter((b) => !(provider === 'youtube' && b.name === 'broadcaster'))
    .filter((b) => !twitchCategoryHidden(b.name))
    .sort((a, b) => (provider === 'youtube' ? (YT_BADGE_ORDER[a.name] ?? 9) - (YT_BADGE_ORDER[b.name] ?? 9) : 0));
  const showNativeBadges = nativeBadgesOn && nativeBadges.length > 0;
  const showSnBadge =
    thirdPartyOn &&
    !badgeSourceHidden('streamnook') &&
    message.streamNookUserNumber != null &&
    !message.streamNookBadgeOff;
  const showSeventvBadge = thirdPartyOn && !!message.seventvBadgeUrl && !badgeSourceHidden('7tv');
  const visibleExtraBadges = thirdPartyOn ? (message.extraBadges ?? []).filter((b) => !extraBadgeHidden(b)) : [];
  const showExtraBadges = visibleExtraBadges.length > 0;
  const anyBadge = showNativeBadges || showSnBadge || showSeventvBadge || showExtraBadges;
  // 'full' draws the context line above the message, 'mention' prefixes the body
  // with the parent's @name (pre-threading Twitch), 'off' shows neither.
  const replyInfo = message.metadata?.reply_info;
  const reply = style.replyStyle === 'full' ? replyInfo : undefined;
  const replyMention = style.replyStyle === 'mention' ? replyInfo : undefined;
  const avatar = style.showAvatars !== false && (provider === 'youtube' || provider === 'tiktok')
    ? message.tags?.avatar
    : undefined;
  const showAt = style.showAtSign !== false;
  const ftStyle = style.firstTimeStyle === 'twitch' || style.firstTimeStyle === 'streamnook' ? style.firstTimeStyle : 'off';
  const firstTime = ftStyle !== 'off' && isFirstTimeChat(message) ? ftStyle : null;
  // The highlight's accent: the streamer's custom color, else the style's own
  // default (Twitch pink / StreamNook purple). Drives outline, fill, bar, wash,
  // and label together so a re-color never looks half-applied.
  const ftAccent = (style.firstTimeColor || '').trim() || (firstTime === 'streamnook' ? FIRST_TIME_PURPLE : FIRST_TIME_PINK);

  const atmosphere = style.showAtmospheres === false ? null : (message.atmosphere ?? null);
  const atmosphereFrost = !!atmosphere?.chatFrost;
  // A member's atmosphere wash is its own background, so it replaces the bubble
  // on their rows (a bubble over a wash reads as a smudge). Computed here (not
  // with the rest of the bubble geometry below) because rowStyle needs it to
  // know whether to skip the full-width first-time band — in bubble mode the
  // highlight rides the bubble instead.
  const bubbleOn = style.bubble === true && !atmosphere;
  // A bubble's side padding, shared with bubbleStyle below so an atmosphere row
  // can line its text up with the bubbles around it.
  const bubblePadX = style.bubbleShape === 'pill' ? '0.8em' : '0.6em';
  // An atmosphere paints behind a message without moving it: its text starts on
  // the column a plain row uses. Without bubbles that is the bare edge, so the
  // wash reaches past the text and its side padding is paid back by an equal
  // negative margin. The reach is the same with or without frost, so every
  // wash starts on one edge too, and it is wide enough to frame the frost box,
  // which bleeds by its own 6px. It stays within the container's side padding
  // (10px times the supersample), so no scale clips the wash. With bubbles on,
  // the wash takes the bubble's place and padding. A first-time row keeps its
  // highlight padding (set below), so it neither bleeds nor takes a bubble's.
  const atmBleed = 10;
  const atmosphereBox: CSSProperties | null = !atmosphere
    ? null
    : firstTime
      ? { padding: '2px 6px', borderRadius: 6 }
      : style.bubble === true
        ? { padding: `0.22em ${bubblePadX}`, borderRadius: 6 }
        : { padding: `2px ${atmBleed}px`, marginLeft: -atmBleed, marginRight: -atmBleed, borderRadius: 6 };

  const rowStyle: CSSProperties = {
    ...enterVar,
    position: 'relative',
    // Rows must keep their natural height. Without this, a fixed-height flex
    // column shrinks each item to cram them all in, so messages overlap/stack.
    // Older messages instead overflow off the top and are clipped (see container
    // overflow:hidden) — the fixed-viewport overlay model.
    flexShrink: 0,
    // Contain the atmosphere's -z-10 wash to this row and clip its oversized
    // animated layers. `isolation: isolate` makes a stacking context so the wash
    // sits behind this row's text but not behind the whole overlay.
    isolation: 'isolate',
    // Only those rows clip. A plain row draws nothing past its box but the
    // shadow, which clipping cut off around the badges and names.
    overflow: atmosphere || (firstTime && !bubbleOn) ? 'hidden' : 'visible',
    lineHeight: style.lineHeight,
    textShadow: rowTextShadow(style),
    ...atmosphereBox,
    // Ring/bar thickness is in EM, not px: the overlay renders supersampled
    // (2x, scaled back down) and the builder preview scales tall canvases down
    // further, so a hardcoded 1px stroke lands sub-pixel and fades out. Em
    // rides the (supersample-compensated) font size, so the stroke stays a
    // consistent visible weight at every canvas size and scale.
    ...(firstTime === 'twitch' && !bubbleOn
      ? {
          padding: '3px 8px',
          borderRadius: 8,
          border: `0.09em solid color-mix(in srgb, ${ftAccent} 62%, transparent)`,
          // Opt-in: a nearly-transparent color-matched fill inside the ring so
          // the row reads as highlighted, not just bordered. Clipped to the
          // padding box so it can never antialias past the border at the
          // rounded corners (the "lighter corners" artifact).
          ...(style.firstTimeFill === true
            ? {
                backgroundColor: `color-mix(in srgb, ${ftAccent} 8%, transparent)`,
                backgroundClip: 'padding-box' as const,
              }
            : null),
        }
      : null),
    ...(firstTime === 'streamnook' && !bubbleOn
      ? {
          padding: '3px 8px',
          borderRadius: 6,
          backgroundImage: `linear-gradient(to right, color-mix(in srgb, ${ftAccent} 20%, transparent), color-mix(in srgb, ${ftAccent} 10%, transparent), transparent)`,
          borderLeft: `0.27em solid ${ftAccent}`,
        }
      : null),
  };
  const entranceClass =
    enterDelay === undefined ? ''
    : style.entrance === 'fade' ? 'sn-ov-fade'
      : style.entrance === 'slide' ? 'sn-ov-slide'
        : style.entrance === 'drift' ? 'sn-ov-drift'
          : style.entrance === 'rise' ? 'sn-ov-rise'
            : style.entrance === 'pop' ? 'sn-ov-pop'
              : style.entrance === 'stamp' ? 'sn-ov-stamp'
                : '';
  // Moderation retract / age-expiry: the feed (or the expire pass) marks the
  // message instead of dropping it, this class fades it out, and it's removed
  // for real right after — so neither reads as an instant layout snap.
  // (Scroll-off aging has its own exit: the container's dissolve mask.)
  const retractedClass = message.retracted || expiring ? ' sn-ov-out' : '';

  // Reusable pieces so events (decorated style) render the sender exactly like a
  // normal chat row: their badges + paint-decorated name.
  // One filter on the whole cluster rather than one per badge, so neighboring
  // badges never stack their shadows on each other.
  const shadow = overlayShadow(style);
  const badgeShadow = style.shadowOnBadges === true ? shadow?.filter(style.shadowDarkBadges === true) ?? null : null;
  const badgeSlots: { key: string; kind: FoldKind; url?: string; fallbacks?: (string | undefined)[]; node: ReactNode }[] = [];
  if (anyBadge) {
    if (showNativeBadges) {
      nativeBadges.forEach((b, i) => {
        // YouTube rows resolve role badges (no API image) to their own platform
        // art; everything else uses the badge's resolved image.
        const url = badgeUrl(b) || (provider === 'youtube' ? YT_ROLE_BADGES[b.name] : undefined);
        if (!url) return;
        const fallbacks = badgeFallbacks(b);
        const key = `tw-${b.name}-${i}-${url}`;
        badgeSlots.push({
          key,
          kind: foldKind(provider, b.name),
          url,
          fallbacks,
          node: <BadgeImg key={key} src={url} fallbacks={fallbacks} alt={b.title || b.name} boxPx={badgePx} style={{ height: badgeSize, width: badgeSize }} />,
        });
      });
    }
    if (showSeventvBadge && message.seventvBadgeUrl) {
      const key = `seventv-${message.seventvBadgeUrl}`;
      badgeSlots.push({
        key,
        kind: 'seventv',
        url: message.seventvBadgeUrl,
        node: <BadgeImg key={key} src={message.seventvBadgeUrl} alt={message.seventvBadgeTitle || pt('overlay-chat-seventv-badge-alt', '7TV badge')} boxPx={badgePx} style={{ height: badgeSize, width: badgeSize }} />,
      });
    }
    if (showExtraBadges) {
      visibleExtraBadges.forEach((b, i) => {
        // A glyph badge (FFZ:AP) carries its backdrop colour: the rounded
        // square its own client draws behind it (radius side / 9).
        const key = `tp-${i}-${b.url}`;
        badgeSlots.push({
          key,
          kind: 'addon',
          url: b.url,
          node: (
            <BadgeImg
              key={key}
              src={b.url}
              alt={b.title || pt('overlay-chat-badge-alt', 'badge')}
              boxPx={badgePx}
              style={{ height: badgeSize, width: badgeSize, ...(b.backdrop ? { backgroundColor: b.backdrop, borderRadius: `calc(${badgeSize} / 9)` } : null) }}
            />
          ),
        });
      });
    }
    // StreamNook identity badge sits rightmost, next to the name, mirroring
    // the real chat row (see utils/badgeOrder in the app repo).
    if (showSnBadge) {
      const snUrl = message.streamNookBadgeUrl || SN_DEFAULT_LOGO;
      const key = `sn-${snUrl}`;
      badgeSlots.push({
        key,
        kind: 'streamnook',
        url: snUrl,
        node: (
          <BadgeImg
            key={key}
            src={snUrl}
            alt="StreamNook"
            loading="lazy"
            boxPx={badgePx}
            style={{ height: badgeSize, width: badgeSize, objectFit: 'contain' }}
          />
        ),
      });
    }
  }
  const badgeFold = foldBadges(badgeSlots.map((s) => s.kind), badgeFoldLimit(style.badgeLimit));
  const peekSlots = badgeFold.hidden.map((i) => badgeSlots[i]).flatMap((s) => (s.url ? [{ url: s.url, fallbacks: s.fallbacks }] : [])).slice(0, 2);
  const peekPx = Math.round(badgePx * 0.6);
  const badgesNode = anyBadge ? (
    <span className="inline-flex items-center" style={{ gap: '0.2em', verticalAlign: '-0.18em', ...(provider === 'youtube' ? { marginLeft: '0.3em', marginRight: '0.15em' } : { marginRight: '0.4em' }), ...(badgeShadow ? { filter: badgeShadow } : null) }} data-ov-badges="">
      {badgeFold.shown.map((i) => badgeSlots[i].node)}
      {badgeFold.hidden.length > 0 && (
        <span
          key="fold"
          data-ov-badge-fold=""
          // The chatter's rarity foil (sn-ov-fold rules below), the same tiers as chat.
          data-tier={badgeFold.tier}
          className="sn-ov-fold"
          style={{
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
            height: badgeSize, minWidth: badgeSize, padding: peekSlots.length > 0 ? '0 0.3em 0 0.15em' : '0 0.3em', borderRadius: 999,
            fontSize: `calc(${badgeSize} * 0.52)`, fontWeight: 700, lineHeight: 1,
            fontVariantNumeric: 'tabular-nums',
            ...(badgeFold.tier === 0
              ? { color: 'rgba(255,255,255,0.92)', background: 'rgba(255,255,255,0.16)', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.18)' }
              : null),
          }}
        >
          {peekSlots.map((s, n) => (
            <BadgeImg
              key={`pk-${n}-${s.url}`}
              src={s.url}
              fallbacks={s.fallbacks}
              alt=""
              boxPx={peekPx}
              style={{ position: 'relative', zIndex: 2, height: `calc(${badgeSize} * 0.6)`, width: `calc(${badgeSize} * 0.6)`, borderRadius: '0.2em', marginLeft: n === 1 ? `calc(${badgeSize} * -0.22)` : 0, marginRight: n === peekSlots.length - 1 ? '0.25em' : 0, boxShadow: '0 0 0 0.1em rgba(0,0,0,0.55)' }}
            />
          ))}
          <span style={{ position: 'relative', zIndex: 2 }}>+{fitCount(badgeFold.hidden.length, 99)}</span>
        </span>
      )}
    </span>
  ) : null;

  const avatarNode = avatar ? (
    <FallbackImg src={hiResAvatar(avatar)} alt="" loading="lazy" referrerPolicy="no-referrer" className="inline-block rounded-full align-middle" style={{ width: '1.5em', height: '1.5em', minWidth: '1.5em', objectFit: 'cover', marginRight: '0.4em', verticalAlign: '-0.32em' }} />
  ) : null;

  // Paint (or flat color) on a plain inline-block span so background-clip:text
  // clips to the glyphs, not the box (a flex display makes it clip to the box).
  const rawName = message.display_name || message.username;
  // YouTube owner: the whole name sits in a gold pill with dark text (no badge),
  // matching YouTube. Values read from YouTube's own chat DOM; em-sized so they
  // hold up under the overlay's supersampling. The pill is the owner's role
  // indicator (in place of a badge), so it follows the Show-badges toggle.
  const ownerPillStyle: CSSProperties = isYtOwner && nativeBadgesOn
    ? { color: '#111111', backgroundColor: '#ffd600', padding: '0.13em 0.27em', borderRadius: '0.13em', textShadow: 'none' }
    : {};
  // A plain name sets the shadow as a text-shadow, or clears the row's when names
  // are left out. A 7TV paint draws its glyphs as a clipped background that
  // text-shadow cannot see, so there the shadow joins the paint's own
  // drop-shadows as a filter. The YouTube owner pill stands in for a badge, so it
  // follows badges and casts the shadow from the pill.
  const namesShadowed = style.shadowOnNames !== false && !!shadow;
  const darkNames = style.shadowDarkNames === true;
  const nameTextShadow = namesShadowed ? shadow.text(darkNames) : 'none';
  const nameShadowStyle: CSSProperties = isYtOwner && nativeBadgesOn
    ? (badgeShadow ? { filter: badgeShadow } : {})
    : paintOn
      ? (namesShadowed ? { filter: [nameTextStyle.filter, shadow.filter(darkNames)].filter(Boolean).join(' ') } : {})
      : { textShadow: nameTextShadow };
  const nameNode = (
    <span style={{ ...nameTextStyle, fontWeight: 700, display: 'inline-block', verticalAlign: 'baseline', textShadow: paintOn ? 'none' : undefined, ...ownerPillStyle, ...nameShadowStyle }}>
      {showAt ? rawName : stripAt(rawName)}
    </span>
  );
  // YouTube shows the name first, then its badges; Twitch and the rest keep badges
  // before the name.
  const nameAndBadges = provider === 'youtube' ? (<>{nameNode}{badgesNode}</>) : (<>{badgesNode}{nameNode}</>);

  // A change to the channel's 7TV emote set: the 7TV mark, what happened and who
  // did it, then the emote with what became of it, in the streamer's event style.
  const emoteChange = message.seventvEmoteChange;
  if (emoteChange) {
    const frame = eventFrame(style, SEVENTV_BLUE, 'sn-ev-seventv');
    const emoteSeg: MessageSegment | null = emoteChange.emoteUrl
      ? {
          type: 'emote',
          content: emoteChange.name,
          emote_url: emoteChange.emoteUrl,
          ...(emoteChange.isUnlisted ? { is_unlisted: true } : {}),
        }
      : null;
    const strong = (text: ReactNode) => <span style={{ fontWeight: 700 }}>{text}</span>;
    const headerSlots = slotRichArgs({
      action: seventvChangeLabel(emoteChange.action, pt),
      actor: emoteChange.actor,
    });
    const header = renderRichNodes(
      pt('overlay-chat-seventv-header', `<action>${headerSlots.slotted.action}</action> <by>by</by> <actor>${headerSlots.slotted.actor}</actor>`, headerSlots.slotted),
      {
        action: (c) => <span style={{ fontWeight: 700, color: SEVENTV_BLUE }}>{c}</span>,
        by: (c) => <span style={{ opacity: 0.75 }}>{c}</span>,
        actor: strong,
      },
      headerSlots.values,
    );
    const outcome = (() => {
      if (emoteChange.action === 'renamed' && emoteChange.oldName) {
        const s = slotRichArgs({ old: emoteChange.oldName, name: emoteChange.name });
        return renderRichNodes(
          pt('overlay-chat-seventv-renamed', `<b>${s.slotted.old}</b> is now <b>${s.slotted.name}</b>`, s.slotted),
          { b: strong },
          s.values,
        );
      }
      const s = slotRichArgs({ name: emoteChange.name });
      return renderRichNodes(
        emoteChange.action === 'removed'
          ? pt('overlay-chat-seventv-removed', `<b>${s.slotted.name}</b> was removed from the set`, s.slotted)
          : pt('overlay-chat-seventv-added', `<b>${s.slotted.name}</b> was added to the set`, s.slotted),
        { b: strong },
        s.values,
      );
    })();
    return (
      <div className={`sn-ov-row ${entranceClass}${retractedClass}`} style={{ ...enterVar, flexShrink: 0, lineHeight: style.lineHeight, textShadow: rowTextShadow(style), display: 'flex', alignItems: 'flex-start', gap: '0.35em' }} data-provider={provider} data-ov-row="" data-ov-7tv={emoteChange.action}>
        {style.sourceTag !== 'none' && (
          <span style={{ flexShrink: 0, paddingTop: '0.25em' }}>
            <SourceTag provider={provider} mode={style.sourceTag} />
          </span>
        )}
        <div className={frame.className} style={frame.css}>
          <span style={{ flexShrink: 0, display: 'inline-flex', alignItems: 'center', height: `${style.lineHeight}em` }}>
            <SevenTvMark />
          </span>
          <div style={{ minWidth: 0, color: style.bodyTextColor }}>
            <div className="min-w-0">
              {header}
            </div>
            <div style={{ display: 'flex', gap: '0.5em', marginTop: '0.2em', opacity: emoteChange.action === 'removed' ? 0.85 : 0.95 }}>
              <span aria-hidden="true" style={{ flexShrink: 0, width: '2px', borderRadius: '1px', background: 'color-mix(in srgb, currentColor 45%, transparent)' }} />
              <span style={{ minWidth: 0 }}>
                {emoteSeg && <OverlaySegment segment={emoteSeg} style={style} />}
                {emoteSeg ? ' ' : null}
                {outcome}
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Event rows (subs, resubs, gifts, raids, announcements): render an icon + the
  // system message like the main app, with the user's message below if present —
  // never a blank normal message.
  const msgType = message.metadata?.msg_type || message.tags?.['msg-id'];
  const systemMessage = message.metadata?.system_message || message.tags?.['system-msg']?.replace(/\\s/g, ' ');
  // A cheer has no system-msg and no msg-id, so it only lands here when the streamer
  // asked for the card. Checked BEFORE msg-id, matching the in-app chat, which returns
  // its cheer card ahead of every other branch.
  const cheerBits = message.metadata?.bits_amount ?? 0;
  const asCheerEvent = style.cheerDisplay === 'event' && isCheerMessage(message);
  const rewardTitle = rewardTitleOf(message);
  if (systemMessage || asCheerEvent || rewardTitle || (msgType && !!CATEGORY_OF[msgType])) {
    const category: EventCategory = asCheerEvent ? 'cheer' : rewardTitle ? 'redemption' : categoryOf(msgType);
    const shownCheerBits = asCheerEvent ? formatOverlayNumber(cheerBits, locale) : '';
    const rawEventText = asCheerEvent
      ? pt('overlay-chat-event-cheered-bits', cheerBits === 1 ? `cheered ${shownCheerBits} bit` : `cheered ${shownCheerBits} bits`, { count: cheerBits, shown: shownCheerBits })
      : rewardTitle
        ? pt('overlay-chat-event-redeemed-plain', `redeemed ${rewardTitle}`, { reward: rewardTitle })
        : systemMessage || eventFallback(category, message.display_name || message.username, pt);
    const converted = style.superchatCurrency && (msgType === 'superchat' || msgType === 'supersticker')
      ? convertMoneyInText(rawEventText, style.superchatCurrency)
      : rawEventText;
    // The streamer's own wording for this category, if they set one and this event
    // carries every value it references. Null (no template, or a token with nothing
    // behind it) keeps the platform's message. A template opening with {username}
    // resolves to the sender's name, which stripLeadingName then hands to the
    // decorated name node below — so the paint/badge treatment is kept, not doubled.
    // {action} always reflects the PLATFORM's wording, never the template being
    // built from it — otherwise the token would be defined in terms of itself.
    const platformAction = stripLeadingName(converted, [message.display_name, message.username]);
    const templated = renderEventTemplate(
      style.eventTemplates?.[category] ?? '',
      eventTemplateContext(message, category, cheerBits, platformAction, locale),
    );
    const text = templated ?? converted;
    // TikTok stamps the action itself as the message body (e.g. "sent Team Power",
    // "followed"), which just duplicates the event line — so skip it. Twitch resubs
    // and YouTube Super Chats carry a real separate message, so those keep it.
    // A redemption row built in-app carries the reward name as its body too, which the
    // event line already says.
    const hasBody = !!message.content && (message.segments?.length ?? 0) > 0 && provider !== 'tiktok' && !rewardTitle;
    const rewardCost = rewardTitle ? tagCount(message.tags?.['sn-reward-cost']) ?? 0 : 0;
    const rewardImage = rewardTitle ? message.tags?.['sn-reward-image'] || undefined : undefined;
    // Twitch draws reward art on the reward's own colour; the default art is a pale
    // glyph that disappears without it.
    const rawRewardBg = rewardImage ? message.tags?.['sn-reward-bg'] ?? '' : '';
    const rewardBg = /^#[0-9a-f]{3,8}$/i.test(rawRewardBg) ? rawRewardBg : undefined;
    // Each event reflects its actual type (the icon) AND its source (the provider's
    // brand color), so a watch-streak Milestone never looks like a Subscription.
    const meta = PROVIDERS[provider] ?? PROVIDERS.twitch;
    const isPrime = category === 'subscription' && message.tags?.['msg-param-sub-plan'] === 'Prime';
    const EventIcon = CATEGORY_ICON[category];
    // Charity donations get collapsed into the 'cheer' category for the icon, but
    // in-app they wear the green donation wash — honor that here.
    const gradientClass = msgType === 'charitydonation' ? 'sn-ev-donation' : CATEGORY_GRADIENT[category];
    const frame = eventFrame(style, meta.color, gradientClass);
    const action = stripLeadingName(text, [message.display_name, message.username]);
    // Subscriptions: collapse Twitch's two sentences ("subscribed at Tier 1." +
    // "They've subscribed for N months!") into ONE — "subscribed at Tier 1 for N
    // months" (or "with Prime for N months"). Prefer the tags; fall back to folding
    // the month count out of the 2nd sentence for samples / providers without them.
    const shownAction = (() => {
      // A template is the streamer's own sentence. The re-phrasings below exist to
      // improve the PLATFORM's default wording, so they must not rewrite it —
      // without this, a custom sub message is silently replaced by the collapse.
      if (templated) return action;
      if (category !== 'subscription') return action;
      const plan = message.tags?.['msg-param-sub-plan'];
      const cumulative = message.tags?.['msg-param-cumulative-months'] || message.tags?.['msg-param-months'];
      const months = cumulative ? parseInt(cumulative, 10) : 0;
      if (plan) {
        if (/prime/i.test(plan)) {
          return months > 1
            ? pt('overlay-chat-sub-prime-months', `subscribed with Prime for ${months} months`, { months })
            : pt('overlay-chat-sub-prime', 'subscribed with Prime');
        }
        const tier = plan.charAt(0);
        return months > 1
          ? pt('overlay-chat-sub-tier-months', `subscribed at Tier ${tier} for ${months} months`, { tier, months })
          : pt('overlay-chat-sub-tier', `subscribed at Tier ${tier}`, { tier });
      }
      const first = action.split(/\.\s+/)[0];
      const m = action.match(/(\d+)\s*months?/i);
      return m && !first.includes(`${m[1]} month`) ? `${first} for ${m[1]} months` : first;
    })();
    // Watch streaks: use the app's own phrasing (system-msg is generic;
    // msg-param-value carries the streak count) plus the earned channel points.
    // The viewer's share message already renders as the drop line below.
    const isWatchStreak = msgType === 'viewermilestone' && message.tags?.['msg-param-category'] === 'watch-streak';
    const streakValue = isWatchStreak ? parseInt(message.tags?.['msg-param-value'] || '0', 10) : 0;
    const streakPoints = isWatchStreak ? parseInt(message.tags?.['msg-param-copoReward'] || '0', 10) : 0;
    const finalAction = !templated && isWatchStreak && streakValue > 0
      ? pt(
          'overlay-chat-event-watch-streak',
          streakValue === 1
            ? 'watched 1 consecutive stream and sparked a watch streak!'
            : `watched ${streakValue} consecutive streams and sparked a watch streak!`,
          { count: streakValue },
        )
      : !templated && category === 'legendary'
        ? pt('overlay-chat-event-opened-chest', 'opened an Emote Chest')
        : shownAction;
    const legendaryPulls = category === 'legendary' ? legendaryPullsOf(message) : [];
    const legendaryInk = LEGENDARY_TIER_INK[style.eventStyle === 'streamnook' || overlayBackdropIsDark(style) ? 'dark' : 'light'];
    // TikTok gifts carry the gift's own (often animated) image as an emote segment.
    // We drop TikTok's redundant TEXT body, but keep that image — it's the gift's
    // design — and render it inline on the event line.
    const giftSegments = provider === 'tiktok'
      ? (message.segments ?? []).filter((s) => s.type === 'emote' || s.type === 'emoji')
      : [];
    return (
      <div className={`sn-ov-row ${entranceClass}${retractedClass}`} style={{ ...enterVar, flexShrink: 0, lineHeight: style.lineHeight, textShadow: rowTextShadow(style), display: 'flex', alignItems: 'flex-start', gap: '0.35em' }} data-provider={provider} data-ov-row="">
        {/* Source tag lives OUTSIDE the event highlight — it's its own thing, so
            the platform indicator is consistent with normal messages. */}
        {style.sourceTag !== 'none' && (
          <span style={{ flexShrink: 0, paddingTop: '0.25em' }}>
            <SourceTag provider={provider} mode={style.sourceTag} />
          </span>
        )}
        <div
          className={frame.className}
          style={frame.css}
        >
          {/* Exactly ONE line tall, so the icon box can never make the card taller than
              its text. A fixed 1.5em box did: at any lineHeight below 1.5 the card grew
              past its own text and, with alignItems flex-start, the whole excess fell
              BELOW it — the event line then read as sitting too high inside its own
              highlight (0.4em of dead space at lineHeight 1.1). The text's first line
              box is >= lineHeight by construction, so keying off it also centres the
              glyph on the text. Never widen this past style.lineHeight. */}
          <span style={{ flexShrink: 0, display: 'inline-flex', alignItems: 'center', height: `${style.lineHeight}em` }}>
            {asCheerEvent ? (
              // Twitch's own animated gem for the tier, so a promoted cheer reads the
              // same as the in-app cheer card rather than a generic currency glyph.
              <img src={cheerGemUrl(cheerBits)} alt="" style={{ height: '1.25em', width: 'auto', objectFit: 'contain' }} />
            ) : rewardImage ? (
              // The reward's own art, the way Twitch draws it on the redemption.
              <img
                src={rewardImage}
                alt=""
                style={{
                  height: '1.25em', width: '1.25em', objectFit: 'contain', boxSizing: 'border-box',
                  ...(rewardBg ? { background: rewardBg, borderRadius: '0.3em', padding: '0.12em' } : null),
                }}
              />
            ) : rewardTitle ? (
              <span style={{ color: meta.color, display: 'inline-flex' }}><PointsGlyph size="1em" /></span>
            ) : isWatchStreak ? (
              // Twitch's own fire glyph, matching the in-app watch-streak card.
              <svg width="1em" height="1em" viewBox="0 0 20 20" fill="#fb923c" aria-hidden="true">
                <path fillRule="evenodd" clipRule="evenodd" d="M11 4.5 9 2 4.8 6.9A7.48 7.48 0 0 0 3 11.77C3 15.2 5.8 18 9.23 18h1.65A6.12 6.12 0 0 0 17 11.88c0-1.86-.65-3.66-1.84-5.1L12 3l-1 1.5ZM6.32 8.2 9 5l2 2.5L12 6l1.62 2.07A5.96 5.96 0 0 1 15 11.88c0 2.08-1.55 3.8-3.56 4.08.36-.47.56-1.05.56-1.66 0-.52-.18-1.02-.5-1.43L10 11l-1.5 1.87c-.32.4-.5.91-.5 1.43 0 .6.2 1.18.54 1.64A4.23 4.23 0 0 1 5 11.77c0-1.31.47-2.58 1.32-3.57Z" />
              </svg>
            ) : isPrime ? (
              // The artwork spans y 4→15, so it sits 0.5 high in a 0→20 box; the shifted
              // origin centres it, matching the fire and lucide glyphs on this row.
              <svg width="1em" height="1em" viewBox="0 -0.5 20 20" fill="#60a5fa" aria-hidden="true">
                <path fillRule="evenodd" clipRule="evenodd" d="M18 5v8a2 2 0 0 1-2 2H4a2.002 2.002 0 0 1-2-2V5l4 3 4-4 4 4 4-3z" />
              </svg>
            ) : (
              <span style={{ color: meta.color, display: 'inline-flex' }}><EventIcon size="1em" /></span>
            )}
          </span>
          <div style={{ minWidth: 0, color: style.bodyTextColor }}>
            {/* Both styles render the sender decorated (badges + paint name) + the
                event action; StreamNook style adds the signature multi-color wash. */}
            <div className="min-w-0">
              {nameAndBadges}
              {/* Weight comes from the container (style.fontWeight), so event text
                  tracks the streamer's choice alongside message text. */}
              {rewardTitle && !templated ? (() => {
                // Twitch's own wording, with the reward named in bold as Twitch chat does.
                const s = slotRichArgs({ reward: rewardTitle });
                return (
                  <span>{' '}
                    {renderRichNodes(
                      pt('overlay-chat-event-redeemed', `redeemed <b>${s.slotted.reward}</b>`, s.slotted),
                      { b: (c) => <span style={{ fontWeight: 700 }}>{c}</span> },
                      s.values,
                    )}
                  </span>
                );
              })() : (
                <span> {finalAction}</span>
              )}
              {streakPoints > 0 && (
                <span style={{ color: '#fb923c', fontWeight: 700, marginLeft: '0.35em', whiteSpace: 'nowrap' }}>
                  <PointsGlyph />
                  +{formatOverlayNumber(streakPoints, locale)}
                </span>
              )}
              {rewardCost > 0 && !templated && (
                <span style={{ opacity: 0.7, fontWeight: 600, marginLeft: '0.35em', whiteSpace: 'nowrap' }}>
                  <PointsGlyph />
                  {formatOverlayNumber(rewardCost, locale)}
                </span>
              )}
              {giftSegments.map((seg, i) => (
                <OverlaySegment key={`gift-${i}`} segment={seg} style={style} emoteScale={Math.max(style.emoteScale, 1)} />
              ))}
            </div>
            {legendaryPulls.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: '0.3em 0.7em', marginTop: '0.3em' }}>
                {legendaryPulls.map((pull, i) => (
                  <span
                    key={`${pull.id}-${i}`}
                    style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', gap: '0.15em', minWidth: 0 }}
                  >
                    <EmoteImg segment={{ type: 'emote', content: pull.token, emote_id: pull.id, emote_url: '' }} emoteScale={style.emoteScale} />
                    <span
                      style={{
                        fontSize: '0.62em',
                        fontWeight: 800,
                        letterSpacing: '0.06em',
                        textTransform: 'uppercase',
                        lineHeight: 1,
                        color: legendaryInk[pull.tier],
                      }}
                    >
                      {legendaryTierLabel(pull.tier, pt)}
                    </span>
                  </span>
                ))}
              </div>
            )}
            {hasBody && (
              // The message the subscriber typed WITH the event — a "drop" line: the
              // accent bar is pinned to the FAR LEFT (not flush against the text), with
              // a gap, so the chat clearly reads as dropping under the announcement.
              // The bar stretches to the chat's height (grows if the message wraps).
              <div style={{ display: 'flex', gap: '0.5em', marginTop: '0.2em', opacity: 0.95 }}>
                <span aria-hidden="true" style={{ flexShrink: 0, width: '2px', borderRadius: '1px', background: 'color-mix(in srgb, currentColor 45%, transparent)' }} />
                <span style={{ minWidth: 0 }}>
                  {message.segments!.map((seg, i) => (
                    <OverlaySegment key={i} segment={seg} style={style} images={imagesHere} />
                  ))}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Gigantified emote (Twitch "Gigantify an Emote" power-up, msg-id
  // gigantified-emote-message): the LAST non-emoji, non-overlay emote leaves
  // the inline flow and renders at 4x centered below the body, matching the
  // in-app chat. The giant block sits OUTSIDE the line-clamped div so a
  // maxMessageLines cap can never clip it.
  const bodySegs: MessageSegment[] = message.segments ?? [{ type: 'text', content: message.content } as MessageSegment];
  const isGigantified =
    msgType === 'gigantified-emote-message' || message.tags?.['source-msg-id'] === 'gigantified-emote-message';
  let giantIdx = -1;
  if (isGigantified && style.giantEmotes !== false) {
    for (let i = bodySegs.length - 1; i >= 0; i--) {
      const s = bodySegs[i];
      if (s.type === 'emote' && !s.is_zero_width) {
        giantIdx = i;
        break;
      }
    }
  }
  // 'inline' leaves the giant where the sender typed it — on an emote-only message that
  // puts it right after the name, like an ordinary message body. The other three pluck
  // it onto its own line below and only choose that line's alignment.
  const giantAlign = style.giantEmoteAlign ?? 'center';
  const giantInline = giantIdx >= 0 && giantAlign === 'inline';
  // Zero-width emotes ride on their base, so a plucked giant takes its overlays
  // with it rather than leaving them orphaned in the text.
  const zw = zeroWidthLayout(bodySegs, (s) => !(s.type === 'emote' && s.is_personal && style.showPersonalEmotes === false));

  // Twitch chat GIFs always stay where they were typed, at the giant size and
  // top-aligned with the name line (GifImg), so a GIF message reads like a text
  // message. They never follow the giant Placement: plucked onto a line of
  // their own, a GIF left a blank gap above it and an indent beside the name.
  // With the GIF toggle off OverlaySegment renders the description instead.

  // Long-message clamp: cap the whole rendered line block at N lines with an
  // ellipsis, so one copypasta can't eat the canvas. The -webkit-box line-clamp
  // works over the mixed inline content (badges, name, emotes) as line boxes.
  // A GIF row is clamped too: the GIF grows the line box it sits in, so the
  // clamp counts it as one line and hides whole lines after the cap, never part
  // of the GIF, and a GIF can't carry a long message past the cap. A GIF too
  // wide for the rest of the name's line wraps below it; its line still counts
  // as one line of the cap (useGifLine), so the GIF always shows.
  const clampLines = messageLineClamp(style.maxMessageLines, gifLine);
  // Skipped for an inline giant: the clamp would slice an 8em image mid-emote, and the
  // block placements dodge this by living outside the clamped div entirely.
  const lineClampStyle =
    clampLines >= 1 && !giantInline
      ? { display: '-webkit-box', WebkitLineClamp: clampLines, WebkitBoxOrient: 'vertical' as const, overflow: 'hidden', ...shadowRoom(style) }
      : null;

  // Inline flow (NOT flex) so the 7TV paint's background-clip:text renders like
  // the real chat row, and wrapped lines start at the left edge.
  const line = (
    <div ref={lineRef} className="min-w-0" style={{ color: style.bodyTextColor, ...lineClampStyle }}>
      <SourceTag provider={provider} mode={style.sourceTag} />
      {style.showTimestamps && message.metadata?.formatted_timestamp && (
        <span style={{ fontSize: '0.78em', opacity: 0.55, marginRight: '0.45em', verticalAlign: 'middle' }}>
          {message.metadata.formatted_timestamp}
        </span>
      )}
      {avatarNode}
      {nameAndBadges}
      {/* /me actions drop the colon and render the body in the sender's color,
          italic — the Twitch convention. */}
      {/* The colon reads as part of the name, so it follows names. */}
      {message.metadata?.is_action ? ' ' : <><span style={{ color, fontWeight: 700, textShadow: nameTextShadow }}>:</span>{' '}</>}
      {/* Italic and strikethrough live HERE, not on the container: a text-decoration set
          on an ancestor is drawn across every descendant and a child cannot cancel it, so
          on the container a strikethrough would permanently strike names, badges and
          events. Weight is safe to inherit, so it comes from the container. */}
      <span
        style={{
          ...(style.textItalic === true ? { fontStyle: 'italic' as const } : null),
          ...(style.textStrikethrough === true ? { textDecoration: 'line-through' as const } : null),
          ...(message.metadata?.is_action ? { color, fontStyle: 'italic' as const } : null),
        }}
      >
        {replyMention && (
          <span style={{ fontWeight: 700, opacity: 0.85 }}>@<bdi>{stripAt(replyMention.parent_display_name)}</bdi> </span>
        )}
        {/* The chatter's own text is a bidi island: right-to-left text reads
            correctly inside it and never reorders the name or badges. */}
        <bdi>
          {bodySegs.map((seg, i) => {
            if (zw.skip.has(i) || (i === giantIdx && !giantInline)) return null;
            const giant = i === giantIdx && giantInline;
            const overlays = zw.attached.get(i);
            return overlays
              ? <StackedEmote key={i} segs={[seg, ...overlays.map((o) => bodySegs[o])]} style={style} giant={giant} />
              : <OverlaySegment key={i} segment={seg} style={style} giant={giant} images={imagesHere} />;
          })}
        </bdi>
      </span>
    </div>
  );

  const giantBlock = giantIdx >= 0 && !giantInline ? (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: '0.25em',
        justifyContent: giantAlign === 'left' ? 'flex-start' : giantAlign === 'right' ? 'flex-end' : 'center',
        marginTop: '0.2em',
      }}
    >
      {zw.attached.has(giantIdx)
        ? <StackedEmote segs={[bodySegs[giantIdx], ...zw.attached.get(giantIdx)!.map((o) => bodySegs[o])]} style={style} giant />
        : <OverlaySegment segment={bodySegs[giantIdx]} style={style} giant />}
    </div>
  ) : null;

  // Border accent animation for a first-time chatter's arrival (opt-in). It
  // rides the highlight's border only, never the fill: around the ring for the
  // Twitch style, down the left bar for StreamNook. Plays once on mount and
  // goes still (idle overlay = no paint work), unless repeat is on, which
  // replays it every ~5s while the message is on screen.
  const ftAnimType =
    style.firstTimeAnimation === 'sheen' || style.firstTimeAnimation === 'pulse' || style.firstTimeAnimation === 'chase'
      ? style.firstTimeAnimation
      : null;
  const firstTimeAnimClass =
    firstTime && ftAnimType
      ? ` ${firstTime === 'twitch' ? 'sn-ft-anim-ring' : 'sn-ft-anim-bar'} sn-ft-t-${ftAnimType}${style.firstTimeAnimateRepeat === true ? ' sn-ft-loop' : ''}`
      : '';

  // Bubble mode: the message content sits in its own shrink-to-fit bubble.
  // Padding and radius are EM-based, not px: raw px halves under the 2x
  // supersample (the same sub-pixel trap as the outline stroke), which is what
  // made early bubbles read as flat highlights. The em conversion divides by the
  // configured font size, so the streamer's chosen radius lands at its true
  // on-screen size. (bubbleOn is computed above rowStyle.)
  const bubbleEm = (px: number) => `${(px / Math.max(8, style.fontSize)).toFixed(3)}em`;
  const bubbleShape = style.bubbleShape === 'pill' || style.bubbleShape === 'speech' ? style.bubbleShape : 'rounded';
  const bubbleRadius =
    bubbleShape === 'pill'
      // NOT 999px: border-radius clamps to half the box's smaller side, so a
      // stadium value turns a wrapped (tall) bubble's ends into giant half-circle
      // caps that swallow badges and end-of-line emotes. Capping at ~one line
      // keeps a single-line message a true pill (it still clamps to half-height)
      // while a multi-line one becomes a safe rounded rect the content clears.
      ? '1.15em'
      : bubbleShape === 'speech'
        // Messenger-style tail corner: the bottom-left corner tucks in tight
        // while the rest keep the configured radius.
        ? `${bubbleEm(style.bubbleRadius)} ${bubbleEm(style.bubbleRadius)} ${bubbleEm(style.bubbleRadius)} ${bubbleEm(Math.min(3, style.bubbleRadius))}`
        : bubbleEm(style.bubbleRadius);
  const bubbleBg = `color-mix(in srgb, ${style.bubbleColor || '#0e0e10'} ${Math.round((style.bubbleOpacity ?? 0.55) * 100)}%, transparent)`;
  // A first-time chatter in bubble mode wears the highlight ON the bubble, not
  // as a full-width row band (a band under a shrink-to-fit bubble read as two
  // stacked shapes). It also drops the pill/speech silhouette for a plain
  // rounded rect: an outlined, labeled highlight wants defined corners, not a
  // stadium. The neutral bubble fill stays underneath the accent (Twitch
  // border/fill, StreamNook wash + bar) so it reads as one solid highlighted
  // card. Radius floors at 6px so a 0-radius bubble still frames the accent.
  const ftBubbleRadius = bubbleEm(Math.max(6, style.bubbleRadius));
  const bubbleStyle = !bubbleOn
    ? null
    : firstTime === 'twitch'
      ? {
          display: 'inline-block' as const,
          maxWidth: '100%',
          borderRadius: ftBubbleRadius,
          padding: '0.28em 0.7em',
          border: `0.09em solid color-mix(in srgb, ${ftAccent} 62%, transparent)`,
          backgroundClip: 'padding-box' as const,
          backgroundColor: style.firstTimeFill === true
            ? `color-mix(in srgb, ${ftAccent} 12%, ${bubbleBg})`
            : bubbleBg,
        }
      : firstTime === 'streamnook'
        ? {
            display: 'inline-block' as const,
            maxWidth: '100%',
            borderRadius: ftBubbleRadius,
            padding: '0.28em 0.7em',
            borderLeft: `0.27em solid ${ftAccent}`,
            backgroundColor: bubbleBg,
            backgroundImage: `linear-gradient(to right, color-mix(in srgb, ${ftAccent} 22%, transparent), color-mix(in srgb, ${ftAccent} 8%, transparent), transparent)`,
          }
        : {
            display: 'inline-block' as const,
            maxWidth: '100%',
            borderRadius: bubbleRadius,
            padding: `0.22em ${bubblePadX}`,
            backgroundColor: bubbleBg,
          };

  // In bubble mode the highlight rides the bubble, so its border animation must
  // too — the ring/bar ::after anchors to whichever element carries the accent.
  const rowAnimClass = bubbleOn ? '' : firstTimeAnimClass;
  const bubbleAnimClass = bubbleOn ? firstTimeAnimClass.trim() : '';

  return (
    <div className={`sn-ov-row ${entranceClass}${rowAnimClass}${retractedClass}`} style={rowStyle} data-provider={provider} data-ov-row="">
      {atmosphere && <AtmosphereChatWash atm={atmosphere} observe={false} />}
      <div className={bubbleAnimClass || undefined} style={{ position: 'relative', ...bubbleStyle }}>
        {firstTime === 'twitch' && (
          <div
            style={{
              fontSize: '0.64em',
              fontWeight: 700,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              color: `color-mix(in srgb, ${ftAccent} 78%, #ffffff)`,
              marginBottom: '0.25em',
            }}
          >
            {pt('overlay-chat-first-time-twitch', 'First time chat')}
          </div>
        )}
        {firstTime === 'streamnook' && (
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <span style={{ fontSize: '0.72em', opacity: 0.6, color: ftAccent }}>
              {pt('chat-message-event-first', 'First message in chat')}
            </span>
          </div>
        )}
        {reply && (() => {
          const replySlots = slotRichArgs({ name: stripAt(reply.parent_display_name) });
          return (
            <div style={{ fontSize: '0.82em', opacity: 0.7, marginBottom: '0.1em' }}>
              <span aria-hidden="true" style={{ marginRight: '0.3em' }}>↳</span>
              {renderRichNodes(
                pt('overlay-chat-replying-to', `Replying to <name>${replySlots.slotted.name}</name>:`, replySlots.slotted),
                { name: (c) => <span style={{ fontWeight: 700 }}>{showAt ? '@' : ''}<bdi>{c}</bdi></span> },
                replySlots.values,
              )}{' '}
              <bdi>{renderReplyBody(reply.parent_msg_body)}</bdi>
            </div>
          );
        })()}
        {atmosphereFrost ? (
          // The app's .atm-frost, inline: the overlay page has no app stylesheet.
          // Its side padding is paid back with a negative margin so the text
          // keeps the plain-row column.
          <span style={{ display: 'inline-block', boxSizing: 'border-box', maxWidth: 'calc(100% + 12px)', margin: '0 -6px', borderRadius: 6, backgroundColor: 'rgba(5,6,13,0.45)', padding: '0.5px 6px', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)' }}>
            {line}
          </span>
        ) : (
          line
        )}
        {giantBlock}
      </div>
    </div>
  );
};

// Vertical padding of the container (8px top + 8px bottom) — subtracted from the
// measured height so the fit calc uses the real content area.
const CONTAINER_PAD_Y = 16;
// Hard ceiling on mounted rows (raid safety). The fit calc keeps far fewer; this
// only bounds a pathological burst before the measure pass narrows it.
const MAX_ROWS = 200;

// Installed fonts get an alias family that finds them by face or PostScript
// name too (see overlayFontStack in overlayConfig). Its @font-face rules live
// in one <style> per document.
const LOCAL_FONT_STYLE_ID = 'sn-ov-localfont';
const MAX_LOCAL_FONT_ALIASES = 16;
// Most recently used last. Typing a name in the builder visits many prefixes,
// so only the recent ones stay declared, and a family in use never gives way.
let localFontAliases: string[] = [];

function ensureLocalFontAlias(family: string): void {
  if (typeof document === 'undefined') return;
  const declared = localFontAliases.includes(family);
  localFontAliases = touchLocalFontAliases(localFontAliases, family, MAX_LOCAL_FONT_ALIASES);
  let el = document.getElementById(LOCAL_FONT_STYLE_ID) as HTMLStyleElement | null;
  if (declared && el) return;
  if (!el) {
    el = document.createElement('style');
    el.id = LOCAL_FONT_STYLE_ID;
    document.head.appendChild(el);
  }
  el.textContent = localFontAliases.map(localFontFaceCss).join('\n');
}

const OVERLAY_STYLESHEET = `
        @keyframes snOvFade { from { opacity: 0 } to { opacity: 1 } }
        @keyframes snOvSlide { 0% { opacity: 0; transform: translateX(-44px) } 55% { opacity: 1 } 100% { opacity: 1; transform: none } }
        @keyframes snOvDrift { from { opacity: 0; transform: translate(20px, 9px) } to { opacity: 1; transform: none } }
        @keyframes snOvRise { 0% { opacity: 0; transform: translateY(26px) } 68% { opacity: 1; transform: translateY(-5px) } 100% { opacity: 1; transform: none } }
        @keyframes snOvPop { 0% { opacity: 0; transform: scale(0.5) } 62% { opacity: 1; transform: scale(1.09) } 100% { opacity: 1; transform: scale(1) } }
        @keyframes snOvStamp { 0% { opacity: 0; transform: scale(1.45) } 28% { opacity: 1 } 52% { transform: scale(0.93) } 76% { transform: scale(1.04) } 100% { opacity: 1; transform: scale(1) } }
        @keyframes snOvOut { to { opacity: 0; transform: translateX(-12px) } }
        .sn-ov-row { word-break: break-word; overflow-wrap: anywhere; direction: ltr; }
        /* Border accent animations (first-time highlight + Outline events).
           They ride the BORDER only, never the fill. Ring geometry: an ::after
           masked to a band matching the em-sized border (the padding-box XOR
           mask trick); bar geometry: a strip over the left border. Each type
           has a one-shot form (plays on arrival, then still = no idle paint
           work in OBS) and a .sn-ft-loop form that replays every ~5s. */
        @property --sn-ft-angle { syntax: '<angle>'; inherits: false; initial-value: 0deg; }
        @keyframes snFtSweep { from { background-position: 130% 0 } to { background-position: -60% 0 } }
        @keyframes snFtSweepLoop { 0% { background-position: 130% 0 } 22% { background-position: -60% 0 } 100% { background-position: -60% 0 } }
        @keyframes snFtBarSweep { from { background-position: 0 -60% } to { background-position: 0 130% } }
        @keyframes snFtBarSweepLoop { 0% { background-position: 0 -60% } 22% { background-position: 0 130% } 100% { background-position: 0 130% } }
        @keyframes snFtPulse { 0% { opacity: 0 } 45% { opacity: 1 } 100% { opacity: 0 } }
        @keyframes snFtPulseLoop { 0% { opacity: 0 } 12% { opacity: 1 } 24% { opacity: 0 } 100% { opacity: 0 } }
        @keyframes snFtChase { from { --sn-ft-angle: 0deg } to { --sn-ft-angle: 360deg } }
        .sn-ft-anim-ring::after {
          content: '';
          position: absolute;
          inset: 0;
          border-radius: inherit;
          padding: 0.09em;
          pointer-events: none;
          background-repeat: no-repeat;
          -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
          -webkit-mask-composite: xor;
          mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
          mask-composite: exclude;
        }
        .sn-ft-anim-bar::after {
          content: '';
          position: absolute;
          left: 0;
          top: 0;
          bottom: 0;
          width: 0.27em;
          pointer-events: none;
          background-repeat: no-repeat;
        }
        /* Sheen: a diagonal glint sweeps across the ring band / down the bar.
           (On the bar, Chase behaves like Sheen: there's no ring to orbit.) */
        .sn-ft-anim-ring.sn-ft-t-sheen::after {
          background-image: linear-gradient(105deg, transparent 38%, rgba(255,255,255,0.9) 50%, transparent 62%);
          background-size: 250% 100%;
          background-position: 130% 0;
          animation: snFtSweep 1.1s ease-out 0.15s 1 both;
        }
        .sn-ft-anim-ring.sn-ft-t-sheen.sn-ft-loop::after { animation: snFtSweepLoop 5s ease-out 0.15s infinite; }
        .sn-ft-anim-bar.sn-ft-t-sheen::after, .sn-ft-anim-bar.sn-ft-t-chase::after {
          background-image: linear-gradient(180deg, transparent 38%, rgba(255,255,255,0.7) 50%, transparent 62%);
          background-size: 100% 300%;
          background-position: 0 -60%;
          animation: snFtBarSweep 1s ease-out 0.15s 1 both;
        }
        .sn-ft-anim-bar.sn-ft-t-sheen.sn-ft-loop::after, .sn-ft-anim-bar.sn-ft-t-chase.sn-ft-loop::after { animation: snFtBarSweepLoop 5s ease-out 0.15s infinite; }
        /* Pulse: the border band breathes brighter, then settles. */
        .sn-ft-anim-ring.sn-ft-t-pulse::after, .sn-ft-anim-bar.sn-ft-t-pulse::after {
          background-color: rgba(255,255,255,0.55);
          opacity: 0;
          animation: snFtPulse 1.2s ease-in-out 0.15s 1 both;
        }
        .sn-ft-anim-ring.sn-ft-t-pulse.sn-ft-loop::after, .sn-ft-anim-bar.sn-ft-t-pulse.sn-ft-loop::after { animation: snFtPulseLoop 5s ease-in-out 0.15s infinite; }
        /* Chase: a spark orbits the ring (conic gradient rotating via the
           registered --sn-ft-angle property; browsers without @property just
           show a static highlight segment, never a broken row). One-shot does a
           single orbit; repeat spins CONTINUOUSLY (a 360deg loop wraps
           seamlessly, so it reads as endless rotation, no pause between laps). */
        .sn-ft-anim-ring.sn-ft-t-chase::after {
          background-image: conic-gradient(from var(--sn-ft-angle), transparent 0deg, rgba(255,255,255,0.9) 24deg, transparent 56deg);
          background-size: 100% 100%;
          animation: snFtChase 1.4s linear 0.15s 1 both;
        }
        .sn-ft-anim-ring.sn-ft-t-chase.sn-ft-loop::after { animation: snFtChase 1.8s linear 0.15s infinite; }
        @media (prefers-reduced-motion: reduce) {
          .sn-ft-anim-ring::after, .sn-ft-anim-bar::after { animation: none !important; opacity: 0 !important; }
        }
        /* Each entrance leans on a different axis so they don't all read as "a
           fade": Fade is opacity only and quiet; Slide snaps in hard from the
           far left; Drift is a slow, airy diagonal float; Rise springs up from
           below and overshoots to settle; Pop scales up from small with a big
           overshoot; Stamp slams down from oversized with a bounced settle.
           Fill is backwards, never both: every entrance ends at the row's own
           look, and a forwards fill keeps the finished animation in effect, so
           Chromium kept each row on its own compositor layer for as long as it
           stayed on screen. Backwards lets the row drop back into the page.
           The delay comes from --sn-ov-enter-delay (rows that arrive together
           enter one after another), so it never touches .sn-ov-out. */
        .sn-ov-fade { animation: snOvFade 240ms ease-in-out var(--sn-ov-enter-delay, 0ms) backwards; }
        .sn-ov-slide { animation: snOvSlide 320ms cubic-bezier(0.16, 1, 0.3, 1) var(--sn-ov-enter-delay, 0ms) backwards; }
        .sn-ov-drift { animation: snOvDrift 500ms cubic-bezier(0.25, 0.8, 0.3, 1) var(--sn-ov-enter-delay, 0ms) backwards; }
        .sn-ov-rise { animation: snOvRise 420ms cubic-bezier(0.22, 1, 0.36, 1) var(--sn-ov-enter-delay, 0ms) backwards; transform-origin: left center; }
        .sn-ov-pop { animation: snOvPop 360ms cubic-bezier(0.22, 1, 0.36, 1) var(--sn-ov-enter-delay, 0ms) backwards; transform-origin: left center; }
        .sn-ov-stamp { animation: snOvStamp 340ms cubic-bezier(0.5, 0, 0.2, 1) var(--sn-ov-enter-delay, 0ms) backwards; transform-origin: left center; }
        /* Moderation retract fade — declared AFTER the entrance classes so it
           overrides them on the same row (same specificity, later wins). */
        .sn-ov-out { animation: snOvOut 260ms ease both; pointer-events: none; }
        /* The fold pill's rarity foil, the same tiers as chat's (globals.css
           .sn-badge-fold-chip[data-tier]), as one still frame: an overlay has no
           pointer, so the light rests where chat's does. */
        .sn-ov-fold:not([data-tier='0']) { position: relative; isolation: isolate; overflow: hidden; }
        .sn-ov-fold:not([data-tier='0'])::before, .sn-ov-fold:not([data-tier='0'])::after { content: ''; position: absolute; inset: 0; z-index: 1; border-radius: inherit; pointer-events: none; }
        .sn-ov-fold:not([data-tier='0'])::before { opacity: var(--sn-foil-shim); mix-blend-mode: var(--sn-foil-blend, soft-light); background: linear-gradient(100deg, var(--sn-foil-s1), var(--sn-foil-s2) 50%, var(--sn-foil-s3)); }
        .sn-ov-fold:not([data-tier='0'])::after { opacity: var(--sn-foil-light); mix-blend-mode: screen; background: linear-gradient(115deg, transparent 56%, rgba(255,255,255,0.6) 61%, transparent 65%), linear-gradient(115deg, transparent 12%, rgba(255,255,255,0.55) 32%, transparent 52%); }
        .sn-ov-fold:not([data-tier='0']) > * { text-shadow: 0 0 2px rgba(0,0,0,0.6); }
        .sn-ov-fold[data-tier='1'] { color: #eef1f6; background: #2b2f37; --sn-foil-s1: #8d96a6; --sn-foil-s2: #f4f7fb; --sn-foil-s3: #7a8394; --sn-foil-shim: 0.7; --sn-foil-light: 0.35; }
        .sn-ov-fold[data-tier='2'] { color: #fff6dc; background: linear-gradient(120deg, #4a3410, #7a5a1c 45%, #3e2b0c); --sn-foil-s1: #c08a2a; --sn-foil-s2: #ffeab0; --sn-foil-s3: #a06b18; --sn-foil-shim: 0.85; --sn-foil-light: 0.45; }
        .sn-ov-fold[data-tier='3'] { color: #fff; box-shadow: inset 0 0 0 1px rgba(230,170,255,0.55); background: radial-gradient(1px 1px at 30% 12%, #fff, transparent), radial-gradient(1px 1px at 62% 88%, #fff, transparent), radial-gradient(1.2px 1.2px at 94% 18%, #ffe9b0, transparent), radial-gradient(circle at 32% 40%, #b0389a, #3a1060 55%, #120720); --sn-foil-s1: #a77bff; --sn-foil-s2: #62e3ff; --sn-foil-s3: #ff6fc8; --sn-foil-shim: 0.55; --sn-foil-blend: overlay; --sn-foil-light: 0.4; }
        .sn-ov-fold[data-tier='4'] { color: #fff; border: 1px solid transparent; background: linear-gradient(#1b1d2c, #1b1d2c) padding-box, conic-gradient(from 210deg, #ff7a7a, #ffd36b, #7dffb0, #6bc8ff, #c58bff, #ff7ad1, #ff7a7a) border-box; box-shadow: 0 0 10px rgba(180,150,255,0.45); --sn-foil-shim: 0.62; --sn-foil-blend: screen; --sn-foil-light: 0.45; }
        .sn-ov-fold[data-tier='4']::before { background: linear-gradient(100deg, #ff7a7a, #ffd36b 20%, #7dffb0 40%, #6bc8ff 60%, #c58bff 80%, #ff7ad1); }
        /* StreamNook event style — per-category washes baked from globals.css's
           event gradients (highlight colors resolved to hex) so they render
           self-contained on the hosted overlay, no theme vars needed. Each category
           gets its own signature so a watch streak (fire), cheer (bits), sub
           (iridescent), etc. never look alike. */
        .sn-ev-subscription { background-color: #0c0c0d; background-size: 100% 100%;
          background-image: linear-gradient(90deg,
            color-mix(in srgb, #ff6b9d 15%, transparent) 0%,
            color-mix(in srgb, #c06bff 12%, transparent) 20%,
            color-mix(in srgb, #6b9dff 10%, transparent) 40%,
            color-mix(in srgb, #6bffc0 8%, transparent) 60%,
            color-mix(in srgb, #ffc06b 10%, transparent) 80%,
            color-mix(in srgb, #ff6b9d 15%, transparent) 100%); }
        .sn-ev-watchstreak { background-color: #0c0c0d; background-size: 100% 100%;
          background-image: linear-gradient(90deg,
            color-mix(in srgb, #ff9d6b 18%, transparent) 0%,
            color-mix(in srgb, #ffc06b 15%, transparent) 20%,
            color-mix(in srgb, #ff6b6b 12%, transparent) 40%,
            color-mix(in srgb, #ff9d6b 12%, transparent) 60%,
            color-mix(in srgb, #ffc06b 15%, transparent) 80%,
            color-mix(in srgb, #ff9d6b 18%, transparent) 100%); }
        .sn-ev-bits { background-color: #0c0c0d; background-size: 100% 100%;
          background-image: linear-gradient(90deg,
            color-mix(in srgb, #c06bff 18%, transparent) 0%,
            color-mix(in srgb, #6b9dff 15%, transparent) 20%,
            color-mix(in srgb, #6bffc0 12%, transparent) 40%,
            color-mix(in srgb, #6b9dff 12%, transparent) 60%,
            color-mix(in srgb, #c06bff 15%, transparent) 80%,
            color-mix(in srgb, #c06bff 18%, transparent) 100%); }
        .sn-ev-donation { background-color: #0c0c0d; background-size: 100% 100%;
          background-image: linear-gradient(90deg,
            color-mix(in srgb, #6bff9d 15%, transparent) 0%,
            color-mix(in srgb, #6bff9d 12%, transparent) 25%,
            color-mix(in srgb, #6bff9d 10%, transparent) 50%,
            color-mix(in srgb, #6bff9d 12%, transparent) 75%,
            color-mix(in srgb, #6bff9d 15%, transparent) 100%); }
        .sn-ev-redemption { background-color: #0c0c0d; background-size: 100% 100%;
          background-image: linear-gradient(90deg,
            color-mix(in srgb, #9147ff 18%, transparent) 0%,
            color-mix(in srgb, #bf94ff 14%, transparent) 33%,
            color-mix(in srgb, #9147ff 11%, transparent) 66%,
            color-mix(in srgb, #9147ff 16%, transparent) 100%); }
        .sn-ev-raid { background-color: #0c0c0d; background-size: 100% 100%;
          background-image: linear-gradient(90deg,
            color-mix(in srgb, #6b9dff 16%, transparent) 0%,
            color-mix(in srgb, #c06bff 13%, transparent) 33%,
            color-mix(in srgb, #6b9dff 11%, transparent) 66%,
            color-mix(in srgb, #6b9dff 16%, transparent) 100%); }
        .sn-ev-follow { background-color: #0c0c0d; background-size: 100% 100%;
          background-image: linear-gradient(90deg,
            color-mix(in srgb, #ff6b9d 16%, transparent) 0%,
            color-mix(in srgb, #ff6b6b 13%, transparent) 33%,
            color-mix(in srgb, #ff6b9d 11%, transparent) 66%,
            color-mix(in srgb, #ff6b9d 16%, transparent) 100%); }
        .sn-ev-announcement { background-color: #0c0c0d; background-size: 100% 100%;
          background-image: linear-gradient(90deg,
            color-mix(in srgb, #ffc06b 16%, transparent) 0%,
            color-mix(in srgb, #ff9d6b 13%, transparent) 33%,
            color-mix(in srgb, #ffc06b 11%, transparent) 66%,
            color-mix(in srgb, #ffc06b 16%, transparent) 100%); }
        .sn-ev-seventv { background-color: #0c0c0d; background-size: 100% 100%;
          background-image: linear-gradient(90deg,
            color-mix(in srgb, #29b6f6 18%, transparent) 0%,
            color-mix(in srgb, #4fc3f7 13%, transparent) 33%,
            color-mix(in srgb, #29b6f6 10%, transparent) 66%,
            color-mix(in srgb, #29b6f6 16%, transparent) 100%); }
        /* Exact match to globals.css so the shared AtmosphereChatWash animates
           identically on the hosted overlay (the component overrides the 16s/20s
           base to 9s/12s inline, same as in-app chat). */
        @keyframes sn-aurora-1 { 0% { transform: translate3d(0, 0, 0); opacity: 0.78 } 50% { transform: translate3d(-160px, -12px, 0); opacity: 1 } 100% { transform: translate3d(-320px, 0, 0); opacity: 0.78 } }
        @keyframes sn-aurora-2 { 0% { transform: translate3d(0, 0, 0); opacity: 0.6 } 50% { transform: translate3d(120px, 12px, 0); opacity: 0.92 } 100% { transform: translate3d(240px, 0, 0); opacity: 0.6 } }
        .sn-aurora-1 { animation: sn-aurora-1 16s linear infinite; will-change: transform, opacity; }
        .sn-aurora-2 { animation: sn-aurora-2 20s linear infinite; will-change: transform, opacity; }
        /* Snowfall (Christmas atmosphere, SN-789) falling-snow layers, matching theme-nookmas.css. */
        @keyframes sn-nook-snow-far { from { transform: translate3d(0, 0, 0); } to { transform: translate3d(0, 120px, 0); } }
        @keyframes sn-nook-snow-near { from { transform: translate3d(0, 0, 0); } to { transform: translate3d(80px, 160px, 0); } }
        .sn-nook-chat-snow { position: absolute; pointer-events: none; will-change: transform; background-repeat: repeat; }
        .sn-nook-chat-snow--far { top: -120px; left: 0; right: 0; bottom: 0; background-size: 120px 120px; background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cg font-family='Consolas,monospace' font-size='11' fill='%23f8fafc'%3E%3Ctext x='16' y='24' fill-opacity='0.34'%3E.%3C/text%3E%3Ctext x='56' y='12' fill-opacity='0.28'%3E%C2%B7%3C/text%3E%3Ctext x='96' y='36' fill-opacity='0.38'%3E.%3C/text%3E%3Ctext x='32' y='72' fill-opacity='0.32'%3E%C2%B7%3C/text%3E%3Ctext x='80' y='84' fill-opacity='0.36'%3E.%3C/text%3E%3Ctext x='104' y='108' fill-opacity='0.30'%3E.%3C/text%3E%3Ctext x='8' y='108' fill-opacity='0.32'%3E%C2%B7%3C/text%3E%3C/g%3E%3C/svg%3E"); animation: sn-nook-snow-far 7.5s steps(10, end) infinite; }
        .sn-nook-chat-snow--near { top: -160px; left: -80px; right: 0; bottom: 0; background-size: 80px 160px; background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='80' height='160'%3E%3Cg font-family='Consolas,monospace' font-size='13' fill='%23ffffff'%3E%3Ctext x='8' y='32' fill-opacity='0.62'%3E*%3C/text%3E%3Ctext x='48' y='48' fill-opacity='0.52'%3E%C2%B7%3C/text%3E%3Ctext x='24' y='96' fill-opacity='0.58'%3E+%3C/text%3E%3Ctext x='64' y='112' fill-opacity='0.66'%3E*%3C/text%3E%3Ctext x='16' y='144' fill-opacity='0.50'%3E%C2%B7%3C/text%3E%3C/g%3E%3C/svg%3E"); animation: sn-nook-snow-near 5.5s steps(10, end) infinite; }
        @media (prefers-reduced-motion: reduce) { .sn-nook-chat-snow { animation: none; } }
      `;

/**
 * Renders the overlay chat. Filters by selected sources, orders by direction, and
 * mounts ONLY the messages that currently fit the canvas — an overlay is not a
 * scrollback, so a message that scrolls off the edge is unmounted, not retained.
 * Self-contained styling (no app chat CSS) so it is portable to the hosted
 * overlay page unchanged.
 */
/** How long after arriving a row may still play its entrance; a row that mounts
 *  again later (the fit pass growing the window) appears without one. */
const ENTRANCE_FRESH_MS = 1200;
/** Rows that arrive together enter this far apart, at most ENTRANCE_STAGGER_MAX steps. */
const ENTRANCE_STAGGER_MS = 30;
const ENTRANCE_STAGGER_MAX = 8;
/** A moderated row fades for this long (the 260 ms retract fade plus a beat), then leaves the list. */
const RETRACT_FADE_MS = 400;

/** A row sent longer ago than this is catch-up even when nothing flagged it:
 *  a renderer that mounts onto a chat already holding rows (a YouTube source
 *  joined mid-stream, the builder preview, a refreshed OBS page) sees them all
 *  for the first time in one render, and playing the entrance on each is the
 *  "all messages replay at once" burst. A live row is never this old on arrival
 *  (a YouTube poll is at most ~2 s behind its newest row). */
const CATCH_UP_AGE_MS = 15_000;
const MIN_REAL_SENT_MS = 1_000_000_000_000;

export function sentAtMs(m: OverlayMessage): number | null {
  const tmi = Number(m.tags?.['tmi-sent-ts']);
  const parsed = Number.isFinite(tmi) && tmi > 0 ? tmi : Date.parse(m.timestamp ?? '');
  return Number.isFinite(parsed) && parsed >= MIN_REAL_SENT_MS ? parsed : null;
}

/** Which rows play their entrance now, and their delay. Catch-up rows
 *  (history, restored chat, a reconnect's refill: `from_backfill`, or a row
 *  sent long before it showed up) never do, the way the app's own chat shows
 *  its backfill. */
export function entranceDelays(
  list: OverlayMessage[],
  seenAt: Map<string, number>,
  arrival: Map<string, number>,
  nowMs: number,
): Map<string, number> {
  const out = new Map<string, number>();
  const catchUpArrivals: number[] = [];
  for (const m of list) {
    const sent = sentAtMs(m);
    if (m.metadata?.from_backfill || (sent !== null && nowMs - sent > CATCH_UP_AGE_MS)) {
      const at = seenAt.get(m.id);
      if (at !== undefined && nowMs - at <= ENTRANCE_FRESH_MS) catchUpArrivals.push(arrival.get(m.id) ?? 0);
      continue;
    }
    const at = seenAt.get(m.id);
    if (at === undefined || nowMs - at > ENTRANCE_FRESH_MS) continue;
    const own = arrival.get(m.id) ?? 0;
    const place = own - catchUpArrivals.filter((a) => a < own).length;
    out.set(m.id, Math.min(Math.max(place, 0), ENTRANCE_STAGGER_MAX) * ENTRANCE_STAGGER_MS);
  }
  return out;
}

export const OverlayChat = ({ messages, style: rawStyle, superSample = 1 }: { messages: OverlayMessage[]; style: OverlayStyle; superSample?: number }) => {
  const style = clampOverlayStyle(rawStyle);
  // Supersampling for crisp text in OBS. OBS's browser renders at devicePixelRatio
  // 1, so text is softer than on a HiDPI monitor (which the design site shows at
  // 2×). We render the whole chat at `ss`× the pixel size — font, gap, padding all
  // multiplied — then scale the container back down by 1/ss with a transform. The
  // glyphs rasterize at ss× density and downsample to the canvas, so the captured
  // frame is supersampled. Layout is IDENTICAL (same rows, same wrapping) — only the
  // raster density changes — so it stays 1:1 with the builder preview.
  const ss = Math.max(1, Math.min(4, Math.round(superSample) || 1));
  const fontPx = style.fontSize * ss;
  const gapPx = style.messageGap * ss;
  const padY = CONTAINER_PAD_Y * ss;
  const padXpx = 10 * ss;
  const padYpx = 8 * ss;
  const sourcesKey = style.sources.join(',');
  // Load the chosen font when it isn't a generic/system family, so a custom font
  // (or a preset that isn't installed locally) renders in OBS and on the hosted
  // page. Served via Bunny Fonts, a drop-in Google Fonts mirror with the same css2
  // API and catalog: unlike fonts.googleapis.com it isn't on browser tracking-
  // prevention lists, so it loads inside the app's WebView2 too (the in-app builder
  // preview), not just in a plain browser. If the name isn't a real font the request
  // no-ops and the browser falls back to the family stack, where the installed-
  // font alias (overlayFontStack) picks up a font on the streaming PC.
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const fam = primaryFontFamily(style.fontFamily);
    if (!isCustomFontFamily(fam)) return;
    // One reusable <link> whose href is swapped, debounced. The builder's font
    // box fires on every keystroke, and the previous per-family id appended a
    // fresh stylesheet (and a wasted request) for every prefix typed, none of
    // which were ever removed.
    const timer = setTimeout(() => {
      ensureLocalFontAlias(fam);
      const id = 'sn-ov-webfont';
      let link = document.getElementById(id) as HTMLLinkElement | null;
      if (!link) {
        link = document.createElement('link');
        link.id = id;
        link.rel = 'stylesheet';
        document.head.appendChild(link);
      }
      // Ask for the whole 300-700 range and both slants, so the weight control and the
      // italic toggle get REAL faces instead of the browser faking them. Bunny is lenient
      // where Google's css2 is strict: it answers 200 and silently drops faces a family
      // does not have (a single-weight font like Bebas Neue returns just its 400), so a
      // wider request can never break the stylesheet. The browser downloads only the
      // faces actually used, so this costs one slightly larger CSS response and no extra
      // font fetches.
      link.href = `https://fonts.bunny.net/css2?family=${encodeURIComponent(fam).replace(/%20/g, '+')}:ital,wght@0,300;0,400;0,500;0,600;0,700;1,300;1,400;1,500;1,600;1,700&display=swap`;
    }, 250);
    return () => clearTimeout(timer);
  }, [style.fontFamily]);
  const containerRef = useRef<HTMLDivElement>(null);
  // How many of the newest messages to mount. Driven by measurement below, not a
  // fixed cap: it grows to fill the canvas and shrinks so nothing off-screen stays
  // mounted. Direction only flips the render order/anchor — either way we keep the
  // newest and drop the oldest.
  const [count, setCount] = useState(24);
  const [, forceMeasure] = useState(0);
  const hiddenKey = (style.hiddenEvents ?? []).join(',');
  const hiddenProviderKey = (style.hiddenProviderEvents ?? []).join(',');
  // Manual per-source username blocklist. Stored keyed `provider:channel`, but we
  // union it per PROVIDER so a name the streamer blocked reliably disappears from
  // that platform regardless of channel-string drift — the whole point is that a
  // bot the auto-hider misses actually gets hidden.
  const blockedKey = JSON.stringify(style.blockedUsers ?? {});
  const blockedByProvider = useMemo(() => {
    const map = new Map<string, Set<string>>();
    const bu = style.blockedUsers ?? {};
    for (const key of Object.keys(bu)) {
      const provider = (key.split(':')[0] || 'twitch').toLowerCase();
      const set = map.get(provider) ?? new Set<string>();
      for (const name of bu[key] ?? []) {
        const n = name.trim().toLowerCase().replace(/^@+/, '');
        if (n) set.add(n);
      }
      if (set.size) map.set(provider, set);
    }
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blockedKey]);
  const isBlockedUser = (m: OverlayMessage): boolean => {
    const set = blockedByProvider.get((m.provider ?? 'twitch').toLowerCase());
    if (!set || set.size === 0) return false;
    const u = (m.username || '').trim().toLowerCase().replace(/^@+/, '');
    const d = (m.display_name || '').trim().toLowerCase().replace(/^@+/, '');
    return (!!u && set.has(u)) || (!!d && set.has(d));
  };
  // Load FX rates when a Super Chat target currency is set, then re-render so the
  // converted amounts appear once rates land (convertMoneyInText reads the cache).
  const [, bumpRates] = useState(0);
  useEffect(() => {
    if (!style.superchatCurrency || ratesReady()) return;
    let cancelled = false;
    void loadRates().then(() => { if (!cancelled) bumpRates((v) => v + 1); });
    return () => { cancelled = true; };
  }, [style.superchatCurrency]);
  // Safety valve: bound how many times the measure pass may adjust `count` within one
  // epoch. Convergence normally takes a handful of steps; if some future row ever
  // renders untagged (breaking the 1:1 row↔message mapping) this stops the renderer
  // from thrashing into React's "max update depth" crash — the overlay just ends up
  // slightly mis-sized instead of taking down the whole settings dialog.
  const settleRef = useRef<{ epoch: unknown; tries: number }>({ epoch: null, tries: 0 });

  // Chronological (oldest → newest), fully filtered: gift-bomb dedup, source
  // platform, hidden bots, and hidden event categories. ALL exclusions happen here
  // (not by an OverlayRow returning null) so every mounted message is exactly one
  // DOM row — the measure pass below relies on that 1:1 mapping to stay stable. No
  // cap here; the measure pass decides how many actually render.
  // Command filters. Each entry is either a PREFIX (all-symbol, e.g. '!' / '#' →
  // matches the message start) or a SPECIFIC command (has letters/digits, e.g.
  // '!title' → matches the first word exactly), so a streamer can nuke all commands
  // or hide just a few.
  const cmdFilterKey = (style.commandFilters ?? []).map((f) => `${f.mode}:${f.value}`).join('|');
  const cmdFilters = useMemo(
    () =>
      (style.commandFilters ?? [])
        .map((f) => ({ value: (f.value ?? '').trim().toLowerCase(), mode: f.mode }))
        .filter((f) => f.value),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cmdFilterKey],
  );
  // Phrase filter: hide chat messages containing any listed word/phrase
  // (case-insensitive substring). Never applied to events.
  const phraseKey = JSON.stringify(style.hidePhrases ?? []);
  const phrases = useMemo(
    () => (style.hidePhrases ?? []).map((p) => String(p ?? '').trim().toLowerCase()).filter(Boolean),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [phraseKey],
  );
  // Age expiry: a message older than maxMessageAgeSec (counted from when THIS
  // renderer first saw it, so every provider and the builder samples behave the
  // same) fades out and is dropped. The half-second tick only runs while the
  // feature is on, so a default overlay does no timer work.
  const ageSec = Math.round(style.maxMessageAgeSec ?? 0);
  // Longer than the 260ms fade so, with the 500ms tick granularity, an expiring
  // row is guaranteed to render at least one full ticked frame in its fading
  // state before removal.
  const EXPIRE_FADE_MS = 900;
  const seenAtRef = useRef<Map<string, number>>(new Map());
  // Where each row came in among the rows that arrived with it (entranceDelays).
  const arrivalRef = useRef<Map<string, number>>(new Map());
  const retractedAtRef = useRef<Map<string, number>>(new Map());
  const [expireTick, setExpireTick] = useState(0);
  useEffect(() => {
    if (ageSec <= 0) return;
    const t = setInterval(() => setExpireTick((v) => v + 1), 500);
    return () => clearInterval(t);
  }, [ageSec]);

  const { ordered, expiringIds, enterDelays, retracting } = useMemo(() => {
    void expireTick;
    const allowed = new Set(style.sources);
    const seen = seenAtRef.current;
    const nowMs = Date.now();
    const expiring = new Set<string>();
    const arrival = arrivalRef.current;
    const retractedAt = retractedAtRef.current;
    let retractingNow = false;
    let arrivals = 0;
    const list = collapseGiftBombs(messages).filter((m) => {
      if (!seen.has(m.id)) {
        seen.set(m.id, nowMs);
        arrival.set(m.id, arrivals++);
      }
      if (m.retracted) {
        if (!retractedAt.has(m.id)) retractedAt.set(m.id, nowMs);
        if (nowMs - (retractedAt.get(m.id) ?? nowMs) > RETRACT_FADE_MS) return false;
        retractingNow = true;
      }

      if (ageSec > 0) {
        const elapsed = nowMs - (seen.get(m.id) ?? nowMs);
        if (elapsed > ageSec * 1000 + EXPIRE_FADE_MS) return false;
        if (elapsed > ageSec * 1000) expiring.add(m.id);
      }
      if (!allowed.has((m.provider ?? 'twitch') as ProviderId)) return false;
      // A 7TV emote set row is the channel's, not a chatter's: only its own
      // switch (and the age and platform rules above) apply to it.
      if (m.seventvEmoteChange) return style.seventvEmoteChanges !== false;
      if (style.hideBots && isBotMessage(m)) return false;
      if (isBlockedUser(m)) return false;
      const mt = m.metadata?.msg_type || m.tags?.['msg-id'];
      const isRedemption = !!rewardTitleOf(m);
      const isEvent = isRedemption || !!(m.metadata?.system_message || m.tags?.['system-msg']) || (mt ? !!CATEGORY_OF[mt] : false);
      // A cheer joins events for the category hide ONLY. It stays subject to the command
      // and phrase filters below, in both display modes, because unlike a sub — whose
      // text is Twitch's own system-msg — a cheer body is arbitrary user-typed text, and
      // exempting it would punch a hole in the streamer's phrase filter.
      const isCheer = isCheerMessage(m);
      // Hide command messages (never events): prefix entries match the message
      // start; specific entries match the first word exactly.
      if (!isEvent && style.hideCommands && cmdFilters.length) {
        const body = (m.content ?? '').replace(/^\s+/, '').toLowerCase();
        if (body) {
          const firstWord = body.split(/\s+/)[0];
          for (const f of cmdFilters) {
            if (f.mode === 'prefix' ? body.startsWith(f.value) : firstWord === f.value) return false;
          }
        }
      }
      // Phrase filter (never events).
      if (!isEvent && phrases.length) {
        const body = (m.content ?? '').toLowerCase();
        if (body && phrases.some((p) => body.includes(p))) return false;
      }
      if (!isEvent && style.hideLinkOnly) {
        const pictures = drawsUploadedImages(style, m);
        if (isLinkOnlyMessage(m.segments, (url) => pictures && isUploadedImage(url))) return false;
      }
      if (isEvent || isCheer) {
        // Deliberately not gated on cheerDisplay: the Bits & Super Chats toggle doing
        // nothing for Twitch cheers was a plain bug, and "hiding bits only works if you
        // also display them as cards" would be indefensible. Display mode is rendering
        // only.
        const cat = isRedemption ? 'redemption' : isEvent ? categoryOf(mt) : 'cheer';
        if (style.hiddenEvents?.includes(cat)) return false;
        // Per-platform hide: e.g. 'tiktok:follow' hides follows on TikTok only.
        const prov = m.provider ?? 'twitch';
        if (style.hiddenProviderEvents?.includes(`${prov}:${cat}`)) return false;
      }
      return true;
    });
    // Bound the first-seen map on long streams: drop ids no longer in the feed.
    if (seen.size > 2000) {
      const keep = new Set(messages.map((m) => m.id));
      for (const k of Array.from(seen.keys())) if (!keep.has(k)) seen.delete(k);
      for (const k of Array.from(arrival.keys())) if (!keep.has(k)) arrival.delete(k);
    }
    if (retractedAt.size > 2000) {
      const keep = new Set(messages.map((m) => m.id));
      for (const k of Array.from(retractedAt.keys())) if (!keep.has(k)) retractedAt.delete(k);
    }
    return { ordered: list, expiringIds: expiring, enterDelays: entranceDelays(list, seen, arrival, nowMs), retracting: retractingNow };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages, sourcesKey, style.hideBots, style.seventvEmoteChanges, hiddenKey, hiddenProviderKey, blockedKey, style.hideCommands, cmdFilterKey, phraseKey, style.hideLinkOnly, style.showUploadedImages, style.uploadedImagesFrom, ageSec, expireTick]);

  useEffect(() => {
    if (!retracting) return;
    const t = setTimeout(() => setExpireTick((v) => v + 1), RETRACT_FADE_MS + 60);
    return () => clearTimeout(t);
  }, [retracting, expireTick]);

  const windowMsgs = ordered.slice(-count);
  const rendered = style.direction === 'newTop' ? windowMsgs.slice().reverse() : windowMsgs;

  // After every render, measure real row heights (offsetHeight, so entrance
  // transforms/opacity don't corrupt the reading) from the anchored edge and keep
  // only the rows that touch the canvas. Converges in a frame (before paint) and
  // stops once `count` matches what fits, so there's no visible reflow.
  // Intentionally runs every render (no dep array): row heights change for reasons
  // beyond the obvious style props — emote/badge images loading, font swaps, text
  // wrapping at a new width — and re-measuring every render catches them all. The
  // `target !== count` guard makes it converge and stop, so it can't loop.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const avail = el.clientHeight - padY;
    if (avail <= 0) return;
    const gap = gapPx;
    const domRows = Array.from(el.querySelectorAll<HTMLElement>('[data-ov-row]'));
    if (domRows.length === 0) return;
    // Reset the adjust-budget whenever the message set changes (a new epoch); bail if
    // we've already adjusted too many times this epoch without settling. Key on the
    // set's IDENTITY, not its length: the feed buffer saturates at its cap, so on a
    // busy channel the length pins there forever, the epoch never resets, and after 30
    // adjustments this pass switches itself off for the rest of the session — the row
    // count freezes and the canvas stops filling (short chat, exit fade never reached).
    // `ordered` is a fresh array whenever the rows could have changed, which is exactly
    // what "a new epoch" was always meant to mean.
    const settle = settleRef.current;
    if (settle.epoch !== ordered) { settle.epoch = ordered; settle.tries = 0; }
    if (settle.tries > 30) return;
    // Newest → older, so we count from the anchored edge outward. `fit` = rows up to
    // and including the first that crosses the edge; `overflowed` = we mounted enough
    // to actually reach the edge.
    const seq = style.direction === 'newTop' ? domRows : domRows.slice().reverse();
    let acc = 0;
    let fit = 0;
    let overflowed = false;
    for (const r of seq) {
      acc += r.offsetHeight + (fit > 0 ? gap : 0);
      fit++;
      if (acc >= avail) { overflowed = true; break; }
    }
    if (!overflowed && count < ordered.length) {
      // Mounted rows don't fill the canvas and older messages exist: we can't know
      // the true fit without mounting more. Grow by DOUBLING (bounded, ~log2 steps to
      // MAX_ROWS) so it reaches the edge fast instead of creeping row-by-row.
      const next = Math.min(ordered.length, Math.max(count + 4, count * 2), MAX_ROWS);
      if (next !== count) { settle.tries++; setCount(next); }
      return;
    }
    // Enough mounted (edge reached, or showing every message): keep exactly the rows
    // that touch the canvas. `fit` rows overflow by construction, so re-measuring
    // this same set yields `fit` again — a stable fixed point, no oscillation.
    const target = Math.min(fit, ordered.length, MAX_ROWS);
    if (target !== count) { settle.tries++; setCount(target); }
  });

  // Force the measure pass to run again when nothing re-rendered. Clearing the
  // adjust-budget is part of it: an external nudge is precisely the case the `tries`
  // cap must not swallow, or the rescue arrives at a pass that has already bailed.
  const remeasure = useCallback(() => {
    settleRef.current.tries = 0;
    forceMeasure((n) => n + 1);
  }, []);

  // Re-measure when the canvas itself resizes (height slider, window resize) even
  // if no new message arrived.
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(remeasure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [remeasure]);

  // Row heights change after mount when text re-wraps — a webfont swapping in, or a
  // lazy emote/badge image resolving its width. Neither causes a React render, so the
  // measure pass never sees it and the row count stays latched at the pre-swap fit.
  useEffect(() => {
    const fonts = document.fonts;
    if (!fonts) return;
    let alive = true;
    const bump = () => { if (alive) remeasure(); };
    // `ready` can resolve before the stylesheet link is even injected (it's on a 250ms
    // debounce), so `loadingdone` is the load-bearing one. Keep both.
    void fonts.ready.then(bump);
    fonts.addEventListener('loadingdone', bump);
    return () => { alive = false; fonts.removeEventListener('loadingdone', bump); };
  }, [remeasure]);

  // OBS loads a browser source sitting in an inactive scene while it is hidden: timers
  // are throttled and lazy images don't load, so the first measure can run against rows
  // that aren't laid out yet. Re-measure the moment it's shown. The obs* events are
  // dispatched by obs-browser and are simply never fired anywhere else.
  useEffect(() => {
    const targets: Array<[EventTarget, string]> = [
      [document, 'visibilitychange'],
      [window, 'resize'],
      [window, 'obsSourceActiveChanged'],
      [window, 'obsSourceVisibleChanged'],
    ];
    for (const [t, e] of targets) t.addEventListener(e, remeasure);
    return () => { for (const [t, e] of targets) t.removeEventListener(e, remeasure); };
  }, [remeasure]);

  // Soft exit edge: a message reaching the edge where old ones age out should
  // DISSOLVE, never show a hard half-row. This gradient mask fades the last ~1.5
  // lines at that edge to transparent (top for newBottom, bottom for newTop);
  // combined with the measure pass unmounting fully-off rows, an old message
  // fades out and then vanishes — it's never sliced in half.
  const fadePx = Math.round(fontPx * 2.4);
  const maskImage =
    style.direction === 'newTop'
      ? `linear-gradient(to top, transparent 0, #000 ${fadePx}px, #000 100%)`
      : `linear-gradient(to bottom, transparent 0, #000 ${fadePx}px, #000 100%)`;

  const containerStyle: CSSProperties = {
    fontFamily: overlayFontStack(style.fontFamily),
    fontSize: `${fontPx}px`,
    color: style.bodyTextColor,
    // Set once here so both reach messages, event cards, reply context, timestamps and
    // the source tag. The bits that must stay bold (names, labels) set their own weight.
    // The giant emote block is flex, so it ignores textAlign and keeps its own control.
    textAlign: style.textAlign ?? 'left',
    fontWeight: style.fontWeight ?? 400,
    display: 'flex',
    flexDirection: 'column',
    justifyContent: style.direction === 'newBottom' ? 'flex-end' : 'flex-start',
    gap: `${gapPx}px`,
    // At ss=1 the container fills its parent. When supersampling, it renders at ss×
    // the canvas in px (so glyphs rasterize dense) and is scaled back to fit below.
    height: ss === 1 ? '100%' : `${style.height * ss}px`,
    width: ss === 1 ? '100%' : `${style.width * ss}px`,
    // NB: deliberately NO will-change/backface hints here — those let the compositor
    // pick a post-transform raster scale (rasterizing at the small size = no gain).
    // A plain transform rasterizes the layer at its true ss× size, then the compositor
    // downsamples → genuine supersampling.
    ...(ss === 1 ? null : { transform: `scale(${1 / ss})`, transformOrigin: 'top left' }),
    padding: `${padYpx}px ${padXpx}px`,
    overflow: 'hidden',
    maskImage,
    WebkitMaskImage: maskImage,
    background:
      style.background === 'solid'
        ? `color-mix(in srgb, ${style.backgroundColor} ${Math.round(style.backgroundOpacity * 100)}%, transparent)`
        : 'transparent',
  };

  const inner = (
    <div ref={containerRef} style={containerStyle}>
      <style>{OVERLAY_STYLESHEET}</style>
      {rendered.map((m) => (
        <OverlayRow key={m.id} message={m} style={style} expiring={expiringIds.has(m.id)} enterDelay={enterDelays.get(m.id)} />
      ))}
    </div>
  );

  // When supersampling, the container is rendered at ss× and transform-scaled back
  // down; a clipping box at the true canvas size keeps it composited correctly.
  return ss === 1 ? inner : (
    <div style={{ width: '100%', height: '100%', overflow: 'hidden' }}>{inner}</div>
  );
};

export default OverlayChat;
