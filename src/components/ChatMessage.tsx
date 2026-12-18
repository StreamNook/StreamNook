import React, { useMemo, useState, useEffect, useRef, memo, useSyncExternalStore, useContext, type JSX } from 'react';
import { PreviewChattersContext } from './chat/previewChatters';
import { Gift } from 'lucide-react';
import { parseBadges } from '../services/twitchBadges';
import { Tooltip, type TooltipChildProps } from './ui/Tooltip';
import { useTooltipStore } from '../stores/TooltipStore';
import { parseMessage, type LinkCardShape } from '../services/twitchChat';
import { queueEmoteForDisplayCaching, getCachedEmoteUrl, getEmoteLookup, inlineEmoteTier, sevenTvTierUrl, EmoteSet } from '../services/emoteService';
import { isDiskCopyUrl } from '../utils/cacheFileUrl';
import { IMG_DECODING, IS_MOBILE } from '../utils/platform';
import { getCachedEmojiUrl } from '../services/emojiService';
import { calculateChatRowPadding } from '../utils/chatLayoutUtils';
import { cheerBody, cheerTier, leadCheerIndex } from '../utils/cheerRow';
import { mentionHoldBackground } from './chat/mentionHold';
import {
  streamnookTierColor,
  streamnookTierKey,
  streamnookTierNameColor,
  streamnookTierWash,
} from '../utils/streamnookTierHighlight';
import { withEmoteWord } from './chat/emoteWords';
import { deletedBodyStyle, deletedRowDimmed, DEFAULT_DELETED_STYLE } from './chat/deletedMessage';
import { ModerationTag } from './chat/ModerationTag';
import { eventCardClass as eventCardClassFor, eventCardStyle as eventCardStyleFor, redemptionRowClass, redemptionRowStyle } from './chat/eventCard';
import { RedemptionLabel } from './chat/RedemptionLabel';
import { mentionBoxClass, mentionBoxStyle, mentionLook, mentionTextStyle } from './chat/mentionStyle';

// Emote previews open almost at once: a quick pass over an emote should still
// show it (the shared tooltip default waits 250 ms).
const EMOTE_TOOLTIP_DELAY_MS = 60;
const NO_REVEALED: ReadonlySet<string> = new Set();
import { computePaintStyle, getBadgeImageUrl, pickPaintLayerImage, queueCosmeticForCaching } from '../services/seventvService';
import { StyledChatName } from './chat/StyledChatName';
import { ChatBadgeIcons, type ResolvedTwitchBadge } from './chat/ChatBadgeIcons';
import { rankForStored, type BadgeOrderRank } from '../utils/badgeOrder';
import { visibleChatterBadges } from '../utils/chatterBadges';
import { badgeFoldLimit } from '../utils/badgeFold';
import { usePinStore } from '../stores/pinStore';
import { unlistedRevealId, useUnlistedRevealStore } from '../stores/unlistedRevealStore';
import { getCosmeticsWithFallback } from '../services/cosmeticsCache';
import type { ThirdPartyBadge as ThirdPartyBadgeType } from '../services/badgeService';
import { useAppStore } from '../stores/AppStore';
import { useEffectiveChatSettings } from './chat/chatProfileContextStore';
import { openExternal } from '../utils/openExternal';
import { useChatUserStore } from '../stores/chatUserStore';
import { useShallow } from 'zustand/react/shallow';
import { boundedSet } from '../utils/boundedMap';
import {
  DEFAULT_GIFT_RECIPIENT_CAP,
  isSelfGiftRecipient,
  selectVisibleGiftRecipients,
  useGiftBombRecipients,
} from '../stores/giftBombStore';
import { REPEAT_DEFAULT_COLOR, sameRepeatEntry, type RepeatEntry } from '../utils/messageRepeat';
import { ChannelPointsIcon } from './ChannelPointsIcon';
import { useUserColor } from '../services/userColorCache';
import { memberIdFor } from '../utils/memberIdentity';
import { isStreamNookUser, getStreamNookUserNumber, subscribeStreamNookRegistryVersion, getStreamNookRegistryVersion } from '../services/supabaseService';
import { MemberReveal, MEMBER_REVEAL_CARD_CLASS } from './StreamNookBadge';
import { PaintNameTip } from './chat/PaintNameTip';
import { EmoteCreditLine } from './chat/EmoteCreditLine';
import { canCredit } from '../services/emoteCredit';
import { openEmoteCard, useEmoteCardStore, type EmoteCardTarget } from '../stores/emoteCardStore';
import { emoteClickRoute, emoteRef, stackTargets } from '../utils/emoteClick';
import { chatBodyWeight } from '../utils/chatBodyWeight';
import { AtmosphereBackground } from './AtmosphereBackground';
import { MajorCologneChrome } from './MajorCologneChrome';
import { getAtmosphere } from '../services/atmospheres';
import { features } from '../features';
import { MAJOR_COLOGNE_THEME_ID } from '../services/cologneEvent';
import type { HighlightMatch } from '../utils/chatHighlightMatcher';
import { useStreamerMode } from '../utils/streamerMode';
import { hasNoStillFrame, markNoStillFrame, sevenTvEmoteUrl, sevenTvLadder, sevenTvSrcSet, staticEmoteUrl, static7tvSrcSet } from '../utils/staticEmoteUrl';
import { emoteImageRetry } from '../utils/emoteImageRetry';
import { flashTitle } from '../utils/titleFlasher';
import { useStillChat } from '../utils/lowPower';
import { chatterId, chatterProvider } from '../utils/chatterIdentity';
import type { ProviderId } from '../types/providers';
import { isHomeRow, rowProvider } from '../utils/chatAuthority';
import { ProviderLogo } from './ProviderLogo';
import { getDisplayedName, getColorOverride } from '../utils/userChatOverrides';
import { overrideKey, rowOverrideKey, rowSenderNames, rowShownName, stripLeadingName, withShownSender } from '../utils/chatterName';
import { NameColorToneContext, useNameColorAdjust } from '../hooks/useNameColor';
import {
  clearAnsweredRow,
  isFreshArrival,
  lightAnsweredRow,
  quoteInk,
  sameThreadLook,
  themeBackground,
  type ThreadLook,
} from './chat/replyThread';
import { tsOf } from '../hooks/useBlendedChatSource';
import { useT } from '../i18n';
import { useFormat } from '../i18n/format';
import { Rich } from '../i18n/Rich';
import { vendorEmojiUrl } from '../services/emojiService';
import { categoryOf, chatEventTemplateContext } from '../utils/chatEvents';
import { renderEventTemplate } from './overlay/overlayConfig';
import { LegendaryPullRow, LegendaryShareGlyph, LegendaryShareLine } from './chat/LegendaryPulls';
import { rarestFirst, type LegendaryPull } from '../utils/legendaryName';
import { convert as convertMoney, formatMoney, preloadRates, symbolToCode } from '../services/currencyService';
import { LinkPreviewCard } from './chat/LinkPreviewCard';
import { SongCard } from './chat/SongCard';
import { previewUrlsFromLinks, type RowLink } from '../services/linkPreviewService';
import {
  MOD_HIDDEN,
  MOD_GROW_X,
  MOD_SLIDE,
  MOD_NO_SPACE,
  MOD_PREFIX,
  MOD_BTTV_WIDE,
  MOD_BTTV_ROTATE_L,
  MOD_BTTV_ROTATE_R,
  MOD_NON_EFFECT_BITS,
  MODIFIER_TRANSFORMS,
  MODIFIER_FILTERS,
  ANIMATED_MODIFIERS,
} from '../utils/emoteModifiers';

/* eslint-disable @typescript-eslint/no-explicit-any */

// Lazy module loaders, kept at module scope on purpose: the dynamic import()
// is what keeps these modules out of the chat popout's eager graph, and the
// React Compiler cannot lower an import() expression inside a compiled
// component, so the expression lives here and the component calls a plain
// function.
const loadInvoke = () => import('@tauri-apps/api/core').then((m) => m.invoke);

// Owns the try/catch for the moderation and pin handlers below. The compiler
// cannot lower a conditional inside a try/catch in a compiled component, and
// those handlers only need "run this, report if it throws".
async function attempt(fn: () => Promise<void>, onError: (err: unknown) => void): Promise<void> {
  try {
    await fn();
  } catch (err) {
    onError(err);
  }
}

function hasSelectionOver(node: Node): boolean {
  const sel = window.getSelection();
  return Boolean(sel && !sel.isCollapsed && sel.toString().trim() && sel.containsNode(node, true));
}
type SevenTVPaintWithSelection = any;
type SevenTVBadgeWithSelection = any;

import {
  applyTranslatedSpans,
  buildTranslatableSegments,
  extractTranslatableTextSpans,
  fromRustSegments,
  isTranslatableMessage,
  parseTextWithEmoteSets,
  resolveTranslationId,
  type EmoteSegment,
} from '../utils/chatTranslation';
import { useChatTranslationStore, useMessageTranslation } from '../stores/chatTranslationStore';
import { TranslationMark } from './chat/TranslationStatus';
import { noteTranslatedByHand } from '../utils/translateWholeChat';

// Wrap a rendered emote group in the effect layers its aggregated modifier
// flags demand. Every wrapper is inline-block: CSS transforms are a no-op on
// plain inline elements. The outermost wrapper takes over the group's
// alignment and margin (the grid span drops them when wrapped).
//
// `pullBack` applies BetterTTV's zero-space modifier (z!), which eats the
// space before the target rather than overlaying it. It is suppressed for the
// first element of a message so the emote does not hang off the left edge.
const bttvSrcSet = (id: string) =>
  `https://cdn.betterttv.net/emote/${id}/2x 1x, https://cdn.betterttv.net/emote/${id}/3x 2x`;

const wrapWithEmoteEffects = (
  node: React.ReactNode,
  flags: number,
  key: string,
  pullBack: boolean,
  orderedTransformFlags?: readonly number[],
): React.ReactElement => {
  let out = node;
  const transforms: string[] = [];
  if (orderedTransformFlags && orderedTransformFlags.length > 0) {
    const seen = new Set<number>();
    for (const memberFlags of orderedTransformFlags) {
      for (const [bit, value] of MODIFIER_TRANSFORMS) {
        if ((memberFlags & bit) !== 0 && !seen.has(bit)) {
          seen.add(bit);
          transforms.push(value);
        }
      }
    }
  } else {
    for (const [bit, value] of MODIFIER_TRANSFORMS) {
      if (flags & bit) transforms.push(value);
    }
  }
  if (transforms.length) {
    out = (
      <span className="inline-block" style={{ transform: transforms.join(' ') }}>
        {out}
      </span>
    );
  }
  const filters: string[] = [];
  for (const [bit, value] of MODIFIER_FILTERS) {
    if (flags & bit) filters.push(value);
  }
  if (filters.length) {
    out = (
      <span className="inline-block" style={{ filter: filters.join(' ') }}>
        {out}
      </span>
    );
  }
  for (const [bit, cls] of ANIMATED_MODIFIERS) {
    if (flags & bit) {
      out = <span className={`inline-block ${cls}`}>{out}</span>;
    }
  }
  if (flags & MOD_SLIDE) {
    // Slide is a marquee: the animated layer translates inside a clipped frame.
    out = <span className="inline-block overflow-hidden">{out}</span>;
  }
  const noSpace = (flags & MOD_NO_SPACE) !== 0 && pullBack;
  return (
    <span
      key={key}
      className={`inline-block align-middle ${noSpace ? 'mr-0.5' : ''}`}
      style={noSpace ? { marginLeft: '-4px' } : EMOTE_SIDE_MARGINS}
    >
      {out}
    </span>
  );
};

// Giant (gigantified) emote sizing: 4x the 2em inline height (112px at the
// default 14px chat font, matching FFZ), tracking font size and emote scale.
/** Twitch's own gift art (the Sub Gifter badge) for sub notices. Read from the
 *  global badge cache every chat connection fills; the drawn gift stands in
 *  only until that cache has loaded. */
const SubGiftIcon = () => {
  const art = parseBadges('sub-gifter/1')[0]?.info?.image_url_2x as string | undefined;
  return art ? (
    <img src={art} alt="" draggable={false} className="w-5 h-5 object-contain" />
  ) : (
    <Gift size={20} className="text-accent" />
  );
};

/** The hover bar's Reply tooltip, which also teaches the right click. */
function ReplyTip() {
  const t = useT();
  return (
    <span>
      {t('chat-dock-reply')}
      <span className="text-textSecondary"> · {t('chat-dock-reply-hint')}</span>
    </span>
  );
}

/** A YouTube channel owner's name: dark text in YouTube's gold pill (the values
 *  the overlay reads off YouTube's own chat, `OverlayChat.tsx`). */
const YOUTUBE_OWNER_PILL: React.CSSProperties = {
  color: '#111111',
  backgroundColor: '#ffd600',
  padding: '0.13em 0.27em',
  borderRadius: '0.13em',
  textShadow: 'none',
};

const GIANT_EMOTE_HEIGHT = 'calc(8em * var(--sn-emote-scale, 1))';
const GIANT_EMOTE_MAX_WIDTH = 'calc(24em * var(--sn-emote-scale, 1))';
// Inline emote sizing, shared by a lone emote and a stacked group (zero-width
// overlays, modifiers) so nothing changes size when another emote sits on it.
const INLINE_EMOTE_HEIGHT = 'calc(2em * var(--sn-emote-scale, 1))';
const INLINE_EMOTE_MAX_WIDTH = 'calc(9em * var(--sn-emote-scale, 1))';
const EMOTE_SIDE_MARGINS = {
  marginLeft: 'var(--sn-emote-margin, 0.125rem)',
  marginRight: 'var(--sn-emote-margin, 0.125rem)',
};

// Best 4x-equivalent CDN URL per provider. Twitch `default` serves the
// animated variant automatically; BTTV tops out at 3x; FFZ /4 may fail for
// some emotes (onError falls back to the inline URL).
const giantEmoteCdnUrl = (url: string, provider: string | undefined, id?: string): string => {
  if (provider === 'twitch' && id)
    return `https://static-cdn.jtvnw.net/emoticons/v2/${id}/default/dark/4.0`;
  if (provider === '7tv' && id) return sevenTvTierUrl(id, '4x');
  if (provider === 'bttv' && id) return `https://cdn.betterttv.net/emote/${id}/3x`;
  if (provider === 'ffz') return url.replace(/\/[124]$/, '/4');
  return url;
};

// FFZ GrowX (ffzW) stretches the target emote to double width. The natural
// aspect ratio is unknowable in CSS (transform: scaleX(2) would not widen the
// grid cell, overlapping neighbors), so measure on load and set an explicit
// stretched width. Module-level so re-renders don't remount every image.
const GrowXEmoteImg = (
  props: React.ImgHTMLAttributes<HTMLImageElement> & { baseHeight: string },
) => {
  const { baseHeight, style, ...rest } = props;
  const [ratio, setRatio] = useState<number | null>(null);
  const measure = (el: HTMLImageElement | null) => {
    // The ref path covers cache-complete images where onLoad may never fire.
    if (el && el.complete && el.naturalHeight > 0) {
      setRatio(el.naturalWidth / el.naturalHeight);
    }
  };
  return (
    <img
      {...rest}
      ref={measure}
      onLoad={(e) => measure(e.currentTarget)}
      style={{
        ...style,
        height: baseHeight,
        width: ratio ? `calc(${baseHeight} * ${(2 * ratio).toFixed(4)})` : 'auto',
        maxWidth: 'calc(256px * var(--sn-emote-scale, 1))',
      }}
    />
  );
};

// BetterTTV's w! forces the emote box to a 4:1 stretch (its CSS is a literal
// 112x28 with object-fit: fill at the 28px chat size). Unlike FFZ's ffzW this
// deliberately does NOT preserve aspect ratio, so nothing needs measuring.
const WideEmoteImg = (
  props: React.ImgHTMLAttributes<HTMLImageElement> & { baseHeight: string },
) => {
  const { baseHeight, style, ...rest } = props;
  return (
    <img
      {...rest}
      style={{
        ...style,
        height: baseHeight,
        width: `calc(${baseHeight} * 4)`,
        objectFit: 'fill',
        maxWidth: 'calc(512px * var(--sn-emote-scale, 1))',
      }}
    />
  );
};

// A 7TV emote's image once the cache and CDN fallbacks have all failed (a
// just-uploaded emote has no file on the CDN yet). The emote shows as its name
// in a muted style while the shared retry looks for any file that exists, then
// swaps to that image. Every other emote renders its plain image.
//
// The emote's Tooltip clones this element to add its hover and focus handlers
// (TooltipChildProps); they are passed on to whatever is drawn, or the hover
// preview never opens.
const RetryingEmoteImg = ({
  imgProps,
  kind,
  baseHeight,
  retryId,
  name,
  tier,
  wantStatic,
  quiet,
  placeholderStyle,
  ...tooltipProps
}: {
  imgProps: React.ImgHTMLAttributes<HTMLImageElement>;
  kind: 'plain' | 'growX' | 'wide';
  baseHeight: string;
  /** Set for 7TV emotes only; the id the shared retry looks up. */
  retryId?: string;
  name: string;
  tier: string;
  wantStatic: boolean;
  /** An overlay emote draws nothing while it waits, so it cannot cover its base. */
  quiet: boolean;
  placeholderStyle: React.CSSProperties;
} & TooltipChildProps) => {
  const [phase, setPhase] = useState<'image' | 'pending' | 'found' | 'dead'>('image');
  const [found, setFound] = useState<string | null>(null);
  const [slotId, setSlotId] = useState(retryId);
  if (slotId !== retryId) {
    setSlotId(retryId);
    setPhase('image');
    setFound(null);
  }

  useEffect(() => {
    if (phase !== 'pending' || !retryId) return;
    return emoteImageRetry.subscribe(retryId, {
      preferredTier: tier,
      onResolved: (url) => {
        setFound(url);
        setPhase('found');
      },
    });
  }, [phase, retryId, tier]);

  if (phase === 'pending' || phase === 'dead') {
    if (quiet) return null;
    return (
      <span
        {...tooltipProps}
        data-emote-pending={phase === 'pending' ? '' : undefined}
        className="text-textSecondary opacity-60"
        style={placeholderStyle}
      >
        {name}
      </span>
    );
  }

  const base: React.ImgHTMLAttributes<HTMLImageElement> = { ...imgProps, ...tooltipProps };
  let props = base;
  if (phase === 'image') {
    props = {
      ...base,
      onError: (e) => {
        imgProps.onError?.(e);
        if (retryId && e.currentTarget.dataset.ladderDone) setPhase('pending');
      },
    };
  } else if (found) {
    const url = wantStatic ? staticEmoteUrl(found) : found;
    props = {
      ...base,
      src: url,
      srcSet: undefined,
      onError: (e) => {
        const t = e.currentTarget;
        // The still frame may not exist in this format; the animated file does.
        if (url !== found && !t.dataset.stillFallback) {
          t.dataset.stillFallback = '1';
          t.src = found;
          return;
        }
        setPhase('dead');
      },
    };
  }

  if (kind === 'wide') return <WideEmoteImg {...props} baseHeight={baseHeight} />;
  if (kind === 'growX') return <GrowXEmoteImg {...props} baseHeight={baseHeight} />;
  return <img {...props} />;
};

/** The partner channel a Shared Chat row came from, as the core serves it
 *  (`get_shared_chat_source`): its login, face and its own color, floored for
 *  the theme. */
interface SharedSource {
  id: string;
  login: string;
  display_name: string;
  avatar_url?: string;
  color: string;
}

// One answer per source room and theme darkness, shared by every row, so a
// burst of partner rows asks once and none flashes in later than the first.
const sharedSourceCache = new Map<string, SharedSource | null>();
const sharedSourceAsks = new Map<string, Promise<SharedSource | null>>();
const sharedSourceKey = (roomId: string, dark: boolean) => `${roomId}:${dark ? 'd' : 'l'}`;
const askSharedSource = (roomId: string, dark: boolean): Promise<SharedSource | null> => {
  const key = sharedSourceKey(roomId, dark);
  const asked = sharedSourceAsks.get(key);
  if (asked) return asked;
  const ask = loadInvoke()
    .then((invoke) => invoke<SharedSource | null>('get_shared_chat_source', { roomId, dark }))
    .catch((err) => {
      Logger.warn('[ChatMessage] Shared chat source unavailable:', err);
      return null;
    })
    .then((found) => {
      // A miss is not cached, so the next row asks again (the core rate-limits).
      if (found) sharedSourceCache.set(key, found);
      sharedSourceAsks.delete(key);
      return found;
    });
  sharedSourceAsks.set(key, ask);
  return ask;
};

import { BackendChatMessage } from '../services/twitchChat';
import { SevenTvAvatar } from './SevenTvAvatar';
import { isThemeDark } from '../themes';

import { Logger } from '../utils/logger';
import { moderateWithToast, type ModRequest } from '../services/moderation';
import { ArrowBendUpLeft, ChatTeardropText, ChatsCircle, Copy, PushPin, PushPinSlash, Translate } from 'phosphor-react';
import type { ReplyClickContext } from '../utils/chatTriageHelpers';
import { ModSlider } from './chat/ModSlider';
import { HoverModButtons } from './chat/HoverModButtons';
import { ModLineButtons } from './chat/ModLineButtons';
import type { LineButton } from './chat/modLine';
import { INLINE_TIME_STYLE, OWN_LINE_TIME_STYLE, timestampOnOwnLine } from './chat/chatTimestamp';
import { WatchStreakFlame } from './icons/WatchStreakFlame';
import { formatWhen } from '../utils/formatWhen';

/**
 * The pinned-mention variant of a row (SN-284, D14). A pin is the real row of
 * the chat it was said in, drawn outside the chat list: no flash, no link
 * previews, no giant emote, the body held to two lines, and the time always
 * shown, with the day when the message is not from today. The host passes no
 * moderation, reply or copy callbacks, so the hover dock, mod line and slider
 * never mount.
 */
export interface PinnedRowInfo {
  /** The row's hash from Rust: the memo redraws the row when it changes. */
  rev: number;
  /** "Mon 3:04 PM"-style day prefix, or null when the message is from today. */
  dayLabel: string | null;
}

interface ChatMessageProps {
  message: string | BackendChatMessage; // Raw IRC message or Backend Message Object
  /** Set only by the pinned mentions block. */
  pinned?: PinnedRowInfo;
  onUsernameClick?: (
    userId: string,
    username: string,
    displayName: string,
    color: string,
    badges: Array<{ key: string; info: { url?: string; image_url_4x?: string } }>,

    event: React.MouseEvent,
    /** Which platform `userId` belongs to. Absent means Twitch, so every existing
     *  caller is unchanged. Without it the card would look a Kick id up on Helix. */
    provider?: ProviderId,
  ) => void;
  onReplyClick?: (parentMsgId: string, context?: ReplyClickContext) => void;
  isHighlighted?: boolean;
  moderationContext?: { type: 'timeout' | 'ban' | 'deleted'; duration?: number; by?: string; reason?: string } | null; // Moderation context from CLEARMSG/CLEARCHAT, named by EventSub for moderators
  onEmoteRightClick?: (emoteName: string) => void;
  /** The phone's emote sheet: a tap on any image of an emote (or of a stack) hands it the
   *  stack's creditable emotes, the one to show first. Desktop passes none and keeps its card. */
  onEmoteOpen?: (shown: EmoteCardTarget, stack: EmoteCardTarget[]) => void;
  onMessageCopy?: (content: string) => void;
  onUsernameRightClick?: (messageId: string, username: string) => void;
  onBadgeClick?: (badgeKey: string, badgeInfo: { url?: string; image_url_4x?: string }) => void;
  emotes?: EmoteSet | null;
  /** Whether the viewer moderates the channel being WATCHED. Never read
   *  directly for an action — go through `canModerateThisRow`, which also
   *  requires the row to be from that channel. */
  isModerator?: boolean;
  broadcasterId?: string;
  /** The platform being watched. A merged feed also carries rows from the
   *  streamer's other platforms, and `isModerator` / `broadcasterId` describe
   *  this one only. */
  homeProvider?: ProviderId;
  /** Blended feed: the row's platform logo, drawn at the start of the name
   *  line on every row type, so it sits beside the name whatever is above it
   *  (a reply, a redemption header). */
  sourceMark?: ProviderId;
  /** Line buttons, resolved once by the list when the viewer moderates this
   *  channel and has them on; null otherwise. One shared array for every
   *  row, so it only changes when the setting does. */
  modLine?: LineButton[] | null;
  repeat?: RepeatEntry;
  /** How the list drew this row's reply thread (chat/replyThread). */
  thread?: ThreadLook;
}

// Resolution cache for @mentions of users NOT in the chat store. Without it,
// every rendered mention of an absent user fired its own uncached Helix
// round-trip per row (a wall of "@someuser" spam = one request per message).
// Rejections are cached too (unknown/misspelled names), on a shorter TTL.
type MentionUser = { id: string; login: string; display_name: string } | null;
const mentionUserCache = new Map<string, { user: MentionUser; ts: number }>();
const mentionUserInflight = new Map<string, Promise<MentionUser>>();
const MENTION_POS_TTL_MS = 10 * 60_000;
const MENTION_NEG_TTL_MS = 60_000;
const MENTION_CACHE_MAX = 500;

function resolveMentionUser(username: string): Promise<MentionUser> {
  const key = username.toLowerCase();
  const hit = mentionUserCache.get(key);
  if (hit && Date.now() - hit.ts < (hit.user ? MENTION_POS_TTL_MS : MENTION_NEG_TTL_MS)) {
    return Promise.resolve(hit.user);
  }
  const inflight = mentionUserInflight.get(key);
  if (inflight) return inflight;
  const p = import('@tauri-apps/api/core')
    .then(({ invoke }) =>
      invoke<{ id: string; login: string; display_name: string }>('get_user_by_login', { login: key }),
    )
    .catch(() => null as MentionUser)
    .then((user) => {
      boundedSet(mentionUserCache, key, { user, ts: Date.now() }, MENTION_CACHE_MAX);
      return user;
    })
    .finally(() => {
      mentionUserInflight.delete(key);
    });
  mentionUserInflight.set(key, p);
  return p;
}

const MentionSpan: React.FC<{
  username: string;
  /** The platform the message containing this mention came from. `@bob` in
   *  Twitch chat means the Twitch bob, and a Kick chatter of the same name is a
   *  different person with different cosmetics. */
  provider?: ProviderId;
  /** What was typed ("@Call of Duty"); defaults to "@" and the username. */
  label?: string;
  onUsernameClick?: ChatMessageProps['onUsernameClick'];
}> = ({ username, provider, label, onUsernameClick }) => {
  const t = useT();
  const shown = label ?? `@${username.replace(/^@+/, '')}`;
  // Battery Saver or Freeze emotes draws the paint's first frame (utils/lowPower).
  const stillPaints = useStillChat();
  const cachedUser = useChatUserStore((state) => state.getUserByUsername(username, provider));
  
  const [apiUserPaint, setApiUserPaint] = useState<SevenTVPaintWithSelection | null>(null);
  
  const adjustMentionColor = useNameColorAdjust();
  const userColor = adjustMentionColor(cachedUser?.color || '#9147FF') ?? '#9147FF';
  const userPaint = cachedUser?.paint || apiUserPaint;
  const paintShadowMode = useAppStore((s) => s.settings.cosmetics?.paint_shadows) ?? 'all';
  
  // Only do API lookup if user is NOT in the chat store. resolveMentionUser
  // dedupes and caches (including not-found), so repeated mentions of the same
  // absent user across many rows cost one request total.
  useEffect(() => {
    if (cachedUser) return;

    let isMounted = true;

    resolveMentionUser(username)
      .then((user) => {
        if (!isMounted || !user) return;
        // Try to get cosmetics for this user (includes paint); this path has
        // its own in-flight dedupe + LRU in cosmeticsCache.
        getCosmeticsWithFallback(user.id)
          .then((cosmetics) => {
            if (!isMounted || !cosmetics) return;
            const selectedPaint = cosmetics.paints?.find(
              (p: SevenTVPaintWithSelection) => p.selected,
            );
            if (selectedPaint) {
              setApiUserPaint(selectedPaint);
            }
          })
          .catch(() => {});
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, [username, cachedUser]);
  
  // Compute paint style - use user's Twitch color as fallback (not accent).
  // When the user has turned off paint-on-mentions globally, fall back to the
  // flat color even if the user has a paint set.
  const paintMentionsInBody = useAppStore((s) => s.settings.chat_design?.paint_mentions_in_body) ?? true;
  const mentionWeight = useAppStore((s) => s.settings.chat_design?.mention_weight);
  const mentionItalic = useAppStore((s) => s.settings.chat_design?.mention_italic);
  const mentionShape = useAppStore((s) => s.settings.chat_design?.mention_style);
  const mentionColor = useAppStore((s) => s.settings.chat_design?.mention_text_color);
  const look = useMemo(
    () =>
      mentionLook({
        mention_weight: mentionWeight,
        mention_italic: mentionItalic,
        mention_style: mentionShape,
        mention_text_color: mentionColor,
      }),
    [mentionWeight, mentionItalic, mentionShape, mentionColor],
  );
  const nameStyle = useMemo(() => {
    if (userPaint && paintMentionsInBody) {
      return computePaintStyle(userPaint, userColor, paintShadowMode, stillPaints);
    }
    return { color: userColor };
  }, [userPaint, userColor, paintShadowMode, paintMentionsInBody, stillPaints]);
  
  const handleClick = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!onUsernameClick) return;
    
    if (cachedUser) {
      onUsernameClick(
        cachedUser.userId,
        cachedUser.username,
        cachedUser.displayName,
        cachedUser.color,
        [],
        e
      );
      return;
    }
    
    try {
      const user = await resolveMentionUser(username);
      if (user) {
        onUsernameClick(
          user.id,
          user.login,
          user.display_name,
          userColor,
          [],
          e
        );
      }
    } catch (err) {
      Logger.warn('[MentionSpan] Could not look up mentioned user:', err);
    }
  };
  
  // Plain coloured names by default; weight, slant, a pill and a fixed colour
  // are the viewer's choice (chat/mentionStyle). The pill tint sits on the
  // outer box because a paint draws the text through background-clip.
  return (
    <Tooltip content={t('chat-message-view-profile', { name: shown.slice(1) })} side="top">
      <span
        className={`${mentionBoxClass(look)} cursor-pointer transition-colors`}
        style={mentionBoxStyle(look, userColor)}
        onClick={handleClick}
      >
        <span style={mentionTextStyle(look, nameStyle)}>{shown}</span>
      </span>
    </Tooltip>
  );
};

const chatMessageAreEqual = (prevProps: ChatMessageProps, nextProps: ChatMessageProps): boolean => {
  if (prevProps.message !== nextProps.message) {
    if (typeof prevProps.message !== 'string' && typeof nextProps.message !== 'string') {
      if (prevProps.message.id !== nextProps.message.id) return false;
      // Same row, new segments: a re-stamp from Rust (a backlog parsed before
      // the channel's emotes landed, a late 7TV personal set). A row object
      // that is only copied keeps its segments array, so this costs nothing
      // on the hot path.
      if (prevProps.message.segments !== nextProps.message.segments) return false;
    } else {
      return false;
    }
  }
  if (prevProps.sourceMark !== nextProps.sourceMark) return false;
  // The pinned variant: its row hash and day label decide the redraw.
  if (prevProps.pinned?.rev !== nextProps.pinned?.rev || prevProps.pinned?.dayLabel !== nextProps.pinned?.dayLabel) return false;
  if ((prevProps.pinned === undefined) !== (nextProps.pinned === undefined)) return false;
  // Who may act on the row. Mod status usually lands after the join's history
  // rows are drawn, and the line buttons show without a hover, so those rows
  // must repaint when it does. Each changes about once per channel.
  if (prevProps.isModerator !== nextProps.isModerator) return false;
  if (prevProps.broadcasterId !== nextProps.broadcasterId) return false;
  if (prevProps.modLine !== nextProps.modLine) return false;
  // messageIndex is intentionally NOT compared. It is the array position, which
  // shifts by N on every flush once the list sits at its cap (busy channel), so
  // comparing it re-rendered EVERY visible row on EVERY flush — the main-thread
  // hog behind choppy hype-train/confetti animations. Zebra striping now comes
  // from CSS :nth-child, so the row no longer needs the index at all.
  if (prevProps.isHighlighted !== nextProps.isHighlighted) return false;
  if (prevProps.moderationContext?.type !== nextProps.moderationContext?.type ||
      prevProps.moderationContext?.duration !== nextProps.moderationContext?.duration ||
      prevProps.moderationContext?.by !== nextProps.moderationContext?.by ||
      prevProps.moderationContext?.reason !== nextProps.moderationContext?.reason) return false;
  // The emote set DOES affect output: a row rendered before the channel's set
  // resolved shows emote codes as plain text and would otherwise never repaint.
  // Safe to compare by identity and cheap to include — useChannelEmotes returns
  // a stable reference from the module-level emoteCache, so this only trips when
  // the set is genuinely replaced (first load, /refresh, 7TV EventAPI update).
  if (prevProps.emotes !== nextProps.emotes) return false;
  if (!sameRepeatEntry(prevProps.repeat, nextProps.repeat)) return false;
  if (!sameThreadLook(prevProps.thread, nextProps.thread)) return false;

  // All other props (callbacks) can be ignored for re-render decisions
  // since they don't affect the visual output of the message
  return true;
};

/** A pin's body: two lines, then cut. */
const PINNED_CLAMP_STYLE: React.CSSProperties = {
  display: '-webkit-box',
  WebkitBoxOrient: 'vertical',
  WebkitLineClamp: 2,
  overflow: 'hidden',
};

// Stable empty reference for the third-party badge read below, so the zustand
// selector returns the same array identity for every non-member chatter (a
// fresh [] each render would re-render every row on any store change).
let cachedFollowedLiveRef: readonly { user_login: string }[] | null = null;
let cachedFollowedOfflineRef: readonly { user_login: string }[] | null = null;
let cachedFollowedSet = new Set<string>();
function getFollowedLoginSet(): Set<string> {
  const { followedStreams, offlineFollowedChannels } = useAppStore.getState();
  if (followedStreams !== cachedFollowedLiveRef || offlineFollowedChannels !== cachedFollowedOfflineRef) {
    cachedFollowedLiveRef = followedStreams;
    cachedFollowedOfflineRef = offlineFollowedChannels;
    const next = new Set<string>();
    for (const s of followedStreams) {
      if (s.user_login) next.add(s.user_login.toLowerCase());
    }
    for (const s of offlineFollowedChannels) {
      if (s.user_login) next.add(s.user_login.toLowerCase());
    }
    cachedFollowedSet = next;
  }
  return cachedFollowedSet;
}
const EMPTY_THIRD_PARTY: ThirdPartyBadgeType[] = [];
// A gift recipient's row shows their 7TV badge only.
const NO_RECIPIENT_TWITCH_BADGES: ResolvedTwitchBadge[] = [];

// Memoized ChatMessage component to prevent unnecessary re-renders
// This is critical for preventing animation restarts when new messages arrive
// A username rendered with its own cosmetics (gift recipients, sub-message
// names). Module-level so it is a stable component with its own hooks: declared
// inside ChatMessage's render it would remount on every render.
function UsernameWithCosmetics({
  username,
  userIdProp,
  displayName,
  userOverrides,
  paintShadowMode,
  onUsernameClick,
  rank,
}: {
  username: string;
  userIdProp: string | null;
  displayName?: string;
  userOverrides: Parameters<typeof getDisplayedName>[2];
  paintShadowMode: Parameters<typeof computePaintStyle>[2];
  onUsernameClick: ChatMessageProps['onUsernameClick'];
  /** The row's badge order, from the ChatMessage that draws this name. */
  rank: BadgeOrderRank;
}) {
  const t = useT();
  // Battery Saver or Freeze emotes draws the paint's first frame (utils/lowPower).
  const stillPaints = useStillChat();
  const [userCosmetics, setUserCosmetics] = useState<{ badges: any[]; paints: any[] } | null>(null);
  const [userBadges] = useState<Array<{ key: string; info: any }>>([]);

  useEffect(() => {
    if (!userIdProp) return;

    let cancelled = false;

    getCosmeticsWithFallback(userIdProp).then((cosmetics) => {
      if (cancelled || !cosmetics) return;
      setUserCosmetics(cosmetics);
    });

    return () => {
      cancelled = true;
    };
  }, [userIdProp]);

  const userPaint = userCosmetics?.paints.find((p) => p.selected);
  const userBadge = userCosmetics?.badges.find((b) => b.selected);

  // Resolve a per-recipient color: a manual override wins, else the user's
  // real Twitch name color (batched Helix lookup), else Twitch purple, so a
  // gift recipient never inherits the gifter's color.
  const fetchedColor = useUserColor(userIdProp);
  const adjustRecipientColor = useNameColorAdjust();
  const recipientBaseColor =
    adjustRecipientColor(getColorOverride(userIdProp, userOverrides) ?? fetchedColor ?? '#9147FF') ?? '#9147FF';

  const userStyle = useMemo(() => {
    if (!userPaint) {
      return { color: recipientBaseColor };
    }
    return computePaintStyle(userPaint, recipientBaseColor, paintShadowMode, stillPaints);
  }, [userPaint, recipientBaseColor, paintShadowMode, stillPaints]);

  return (
    <span className="inline-flex items-center align-middle">
      {userBadge && (
        <span className="inline-flex items-center align-middle gap-1 mr-1.5">
          {/* The chat badge renderer: same hover card and spotlight click as
              the badges on any chat row. */}
          <ChatBadgeIcons
            twitchBadges={NO_RECIPIENT_TWITCH_BADGES}
            seventvBadge={userBadge}
            thirdPartyBadges={EMPTY_THIRD_PARTY}
            streamNookMemberId={null}
            keyPrefix="recipient"
            rank={rank}
          />
        </span>
      )}
      <Tooltip content={t('chat-message-click-profile')} side="top">
        <span
          className="font-bold cursor-pointer hover:underline"
          style={userStyle}
          onClick={(e) => {
            if (userIdProp && onUsernameClick) {
              onUsernameClick(
                userIdProp,
                username,
                displayName || username,
                userStyle.color as string || '#9147FF',
                userBadges,
                e
              );
            }
          }}
        >
          <bdi>{getDisplayedName(userIdProp, displayName || username, userOverrides)}</bdi>
        </span>
      </Tooltip>
    </span>
  );
}

const ChatMessage = memo(function ChatMessageInner({ message, pinned, onUsernameClick, onReplyClick, isHighlighted = false, moderationContext = null, onEmoteRightClick, onEmoteOpen, onMessageCopy, onUsernameRightClick, onBadgeClick, emotes, isModerator = false, broadcasterId, homeProvider = 'twitch', sourceMark, modLine = null, repeat, thread }: ChatMessageProps) {
  const t = useT();
  const fmt = useFormat();
  // Field selectors, NOT a whole-store subscription. This component is mounted
  // once per chat row, so subscribing to the entire store made every row
  // re-render on every unrelated store tick (hours-watched, viewer count, etc.).
  // On a high-traffic channel that render storm pegs the main thread and freezes
  // the video. Selecting only what we read means a row re-renders only when its
  // own inputs change.
  // Narrow subscriptions: rows re-render only when a CHAT-relevant settings
  // slice changes, not on every settings write (player quality, sidebar, etc.):
  // memo does not gate a component's own hook-driven updates.
  const effectiveChat = useEffectiveChatSettings();
  const chatDesign = effectiveChat.chatDesign;
  const badgeRank = useMemo(() => rankForStored(chatDesign?.badge_order), [chatDesign?.badge_order]);
  const chatBlend = useAppStore((s) => s.settings.chat_blend);
  const chatCustomization = useAppStore((s) => s.settings.chat_customization);
  const baseChatHighlights = useAppStore((s) => s.settings.chat_highlights);
  const chatHighlights = useMemo(
    () =>
      effectiveChat.highlightAppearance !== baseChatHighlights?.appearance
        ? {
            phrases: [],
            ...baseChatHighlights,
            appearance: effectiveChat.highlightAppearance,
          }
        : baseChatHighlights,
    [baseChatHighlights, effectiveChat.highlightAppearance],
  );
  const baseChatEvents = useAppStore((s) => s.settings.chat_events);
  const chatEvents = useMemo(
    () =>
      effectiveChat.hiddenProviderEvents !== baseChatEvents?.hidden_provider_events
        ? {
            ...baseChatEvents,
            hidden_provider_events: effectiveChat.hiddenProviderEvents,
          }
        : baseChatEvents,
    [baseChatEvents, effectiveChat.hiddenProviderEvents],
  );
  const currentUser = useAppStore((s) => s.currentUser);
  // Re-render this row when the StreamNook registry updates (async load / new signup)
  useSyncExternalStore(subscribeStreamNookRegistryVersion, getStreamNookRegistryVersion, getStreamNookRegistryVersion);
  const parsed = useMemo(() => {
    // Extract channel ID from the message tags if available
    // For shared chat messages, use source-room-id instead of room-id for badge lookup
    let sourceRoomId: string | undefined;
    let roomId: string | undefined;

    if (typeof message === 'string') {
      const sourceRoomIdMatch = message.match(/source-room-id=([^;]+)/);
      const roomIdMatch = message.match(/room-id=([^;]+)/);
      sourceRoomId = sourceRoomIdMatch ? sourceRoomIdMatch[1] : undefined;
      roomId = roomIdMatch ? roomIdMatch[1] : undefined;
    } else {
      // Backend message object - extract room-id from tags
      sourceRoomId = message.tags?.['source-room-id'];
      roomId = message.tags?.['room-id'];
    }

    // Prefer source-room-id for shared chat messages, fall back to room-id
    const channelId = sourceRoomId || roomId;

    return parseMessage(message, channelId);
  }, [message]);

  // The room an emote's hover card looks its credit up in: the channel's
  // login, and the origin room for shared chat.
  const creditRoom = useMemo(
    () =>
      typeof message === 'string'
        ? null
        : {
            login: message.channel || null,
            id: message.tags?.['source-room-id'] || message.tags?.['room-id'] || null,
          },
    [message],
  );

  const isAction = parsed.isAction || false;

  // Gift-bomb recipients: when the collapse setting funnels a submysterygift's
  // subgift children into giftBombStore, this announcement card lists them.
  // Called unconditionally (rules of hooks); returns a stable empty result for
  // normal messages, where giftOriginId is undefined.
  const giftOriginId =
    parsed.tags.get('msg-param-origin-id') || parsed.tags.get('msg-param-community-gift-id') || undefined;
  const { expected: giftExpected, recipients: giftRecipients } = useGiftBombRecipients(giftOriginId);
  const expandGiftSubRecipients = useAppStore((s) => s.settings.expand_gift_sub_recipients ?? true);
  const [giftRecipientsExpanded, setGiftRecipientsExpanded] = useState(false);
  const blurUnlisted7tv = Boolean(chatDesign?.blur_unlisted_7tv_emotes);
  const revealedUnlistedKeys = useUnlistedRevealStore((s) => (blurUnlisted7tv ? s.revealed : NO_REVEALED));
  const unlistedRoom = typeof message === 'string' ? '' : message.channel || '';
  const unlistedId = (seg: { emoteId?: string; content: string }) => unlistedRevealId(unlistedRoom, seg);
  const revealUnlisted = (ids: string[]) => useUnlistedRevealStore.getState().reveal(ids);
  const concealUnlisted = (ids: string[]) => useUnlistedRevealStore.getState().conceal(ids);

  const repeatSettings = effectiveChat.messageRepeat;
  const repeatCount = repeat?.count ?? 0;
  const repeatParticipants = repeat?.participants;
  const showRepeatCount = repeatCount >= 2;
  const repeatTooltip = useMemo(() => {
    if (!showRepeatCount || !repeatParticipants) return '';
    const names = repeatParticipants.map((p) => p.displayName).filter(Boolean);
    if (names.length === 0) return t('chat-message-repeat-times', { count: repeatCount });
    const shown = names.slice(0, 10).join(', ');
    const hidden = repeatCount - 1 - Math.min(names.length, 10);
    return hidden > 0
      ? t('chat-message-repeat-also-more', { names: shown, count: hidden })
      : t('chat-message-repeat-also', { names: shown });
  }, [showRepeatCount, repeatCount, repeatParticipants, t]);

  // Timestamps come pre-formatted from Rust: no Date parsing on the main thread.
  const timestampOwnLine = timestampOnOwnLine(chatDesign?.timestamp_position);
  const formattedTimestamp = (() => {
    // A pin always shows its time (when it was said), with the day when it
    // was not said today, whatever the chat's own timestamp setting.
    if (pinned) {
      const time = parsed.metadata?.formatted_timestamp;
      if (!time) return pinned.dayLabel;
      return pinned.dayLabel ? `${pinned.dayLabel} ${time}` : time;
    }
    if (!chatDesign?.show_timestamps) return null;

    if (parsed.metadata) {
      return chatDesign?.show_timestamp_seconds
        ? parsed.metadata.formatted_timestamp_with_seconds
        : parsed.metadata.formatted_timestamp;
    }

    // Fallback: compute locally if metadata not available (legacy messages)
    const tmiSentTs = parsed.tags.get('tmi-sent-ts');
    if (!tmiSentTs) return null;

    // Read the setting outside the try: the compiler cannot lower an optional
    // chain inside a try/catch, and the value does not depend on the parse.
    const withSeconds = !!chatDesign?.show_timestamp_seconds;
    const locale = navigator.language || undefined;
    try {
      const date = new Date(parseInt(tmiSentTs, 10));
      const options: Intl.DateTimeFormatOptions = {
        hour: 'numeric',
        minute: '2-digit',
      };
      if (withSeconds) {
        options.second = '2-digit';
      }
      return formatWhen(date, locale, options);
    } catch {
      return null;
    }
  })();

  // Computed in-render via useMemo, not useEffect+useState: an effect commits
  // the FIRST render of a new message with an empty content array, and in a
  // fast burst the screen flashes a wall of usernames before the bodies pop in.
  const contentWithEmotes = useMemo<EmoteSegment[]>(() => {
    return buildTranslatableSegments(
      {
        segments: parsed.segments,
        content: parsed.content,
        provider: parsed.provider,
      },
      emotes,
    );
  }, [parsed.segments, parsed.content, parsed.provider, emotes]);

  const showTranslateButton = useAppStore(
    (s) => s.settings.chat_translation?.show_translate_button !== false,
  );
  const translationTargetLang = useAppStore(
    (s) => s.settings.chat_translation?.target_language ?? 'auto',
  );
  const translationKey = resolveTranslationId(message, parsed.tags.get('id'));
  const translation = useMessageTranslation(translationKey);
  const { textSpans: translatableTextSpans, runs: translatableRuns } = useMemo(
    () => extractTranslatableTextSpans(contentWithEmotes),
    [contentWithEmotes],
  );
  const hasTranslatableText = isTranslatableMessage(message) && translatableTextSpans.length > 0;
  const showTranslatedBody = translation?.status === 'translated' && !translation.showOriginal;
  const displaySegments = useMemo<EmoteSegment[]>(() => {
    if (!showTranslatedBody || !translation) return contentWithEmotes;
    return applyTranslatedSpans(
      contentWithEmotes,
      translatableRuns,
      translation.translatedSpans,
    );
  }, [showTranslatedBody, translation, contentWithEmotes, translatableRuns]);

  // Reply preview: Rust tokenizes the quoted parent with the channel and
  // platform it was said in, as it does the row. A row from before that (no
  // parent segments) falls back to matching names against the loaded sets,
  // which are the home channel's, so only for a home row: on another
  // platform's row (combined chat) they would show the home channel's emote
  // for a name that channel may mean differently.
  const replyFromHome = rowProvider(message, homeProvider) === homeProvider;
  const replyPreviewSegments = useMemo<EmoteSegment[] | null>(() => {
    const quoted = parsed.replyInfo?.parentSegments;
    if (quoted && quoted.length > 0) {
      return fromRustSegments(quoted, !!parsed.provider && parsed.provider !== 'twitch');
    }
    const body = parsed.replyInfo?.parentMsgBody;
    if (!body) return null;
    return parseTextWithEmoteSets(body, replyFromHome ? emotes : null);
  }, [parsed.replyInfo?.parentSegments, parsed.replyInfo?.parentMsgBody, parsed.provider, emotes, replyFromHome]);

  // Extract userId once to prevent re-renders
  const userId = useMemo(() => parsed.tags.get('user-id'), [parsed.tags]);

  // The id to open a PROFILE with, which is not the same thing on every platform.
  // Twitch carries it as the `user-id` IRC tag; Kick and YouTube send no such tag
  // and put the chatter's id on `providerUserId`.
  const clickProvider = chatterProvider(parsed as never);
  const clickUserId = useMemo(
    () => chatterId(parsed as never),
    // `parsed` is rebuilt per message, so this is stable per row.
    [parsed],
  );

  // 7TV cosmetics key. Cosmetics are a 7TV-account property that syncs across all
  // of a user's linked platforms, but we resolve them per chatter by platform id.
  // Non-Twitch ids are namespaced (`kick:123`) so a Twitch id and a Kick id of the
  // same number never collide in the shared cosmetics store. Twitch keeps the bare
  // user-id tag, so its lookup is byte-identical. (Kept separate from `userId` so
  // non-cosmetic, userId-gated features like profile-card clicks stay unchanged.)
  const providerUserId = (parsed as { providerUserId?: string }).providerUserId;
  const cosmeticsKey =
    parsed.provider && parsed.provider !== 'twitch'
      ? providerUserId
        ? `${parsed.provider}:${providerUserId}`
        : undefined
      : userId;

  // Which StreamNook member, if any, sent this. Derived ONCE here rather than
  // re-read per branch below: `tags.get('user-id')` is never stamped by Kick
  // and YouTube, so every non-Twitch row would read as a non-member.
  const senderMemberId = memberIdFor(cosmeticsKey);
  // A settings preview's made-up chatters (chat/previewChatters); null in chat.
  const previewChatters = useContext(PreviewChattersContext);
  const previewChatter = cosmeticsKey ? previewChatters?.get(cosmeticsKey) : undefined;
  const isSNSender = previewChatter?.streamNookMember ?? isStreamNookUser(senderMemberId);

  // Provider-aware ban/timeout. Twitch -> Helix `ban_user` (duration in SECONDS,
  // null = permanent ban). Kick -> `kick_ban_user` (duration in MINUTES, null =
  // permanent) addressed by numeric Kick ids (the broadcaster + the chatter).
  // Shift-click hands the command to the composer instead of firing it, so the
  // reason can be edited first — the same prefill-then-edit flow the user card
  // uses. Sent as a window event rather than a new prop because the message
  // list's props are performance-sensitive, and it matches how /clearmessages
  // and /usercard already talk to ChatWidget.
  const prefillModCommand = (durationSeconds: number | null) => {
    const saved = useAppStore.getState().settings.moderation?.saved_ban_reasons?.[0]?.trim() ?? '';
    const target = parsed.username;
    const cmd =
      durationSeconds == null
        ? `/ban ${target} ${saved}`
        : `/timeout ${target} ${durationSeconds} ${saved}`;
    // Scoped to this message's channel: several chat surfaces can be mounted in
    // one window (MultiNook, split panes), and an unscoped event would overwrite
    // the composer in all of them.
    window.dispatchEvent(
      new CustomEvent('streamnook-prefill-command', {
        detail: { channel: parsed.channel, command: cmd },
      }),
    );
  };

  // Who a mod action on this row aims at. Rust (`moderate_chatter`) picks the
  // platform API and its rules; Kick and YouTube rows carry the chatter's id
  // on `providerUserId`, Twitch rows on the IRC tag.
  const modTarget = (): Omit<ModRequest, 'action'> => ({
    provider: parsed.provider ?? 'twitch',
    broadcasterId,
    channel: parsed.channel,
    targetUserId: parsed.provider && parsed.provider !== 'twitch' ? providerUserId : parsed.tags.get('user-id'),
    targetName: parsed.displayName || parsed.tags.get('display-name') || parsed.username,
  });

  // The hover dock's actions say what happened, with Undo for a timeout or
  // ban, like every other surface. The first saved reason rides along, so the
  // common case needs no typing.
  const modBan = (durationSeconds: number | null) =>
    moderateWithToast({
      ...modTarget(),
      action: durationSeconds == null ? { kind: 'ban' } : { kind: 'timeout', seconds: durationSeconds },
      useSavedReason: true,
      onePress: true,
    });

  const modDelete = (messageId: string) =>
    moderateWithToast({ ...modTarget(), action: { kind: 'delete', messageId } });

  // Link preview cards. Allowlisted hosts (YouTube, Twitch, imgur, etc.) auto-
  // expand; every other link is surfaced too but as a click-to-load chip, so an
  // arbitrary pasted URL is never fetched passively (that would reveal the
  // user's IP to the linked host). Capped per message so a link wall can't spawn
  // a card wall. Computed unconditionally here (before the event-type early
  // returns below) to keep hook order stable; only the regular-message render
  // path actually mounts the cards.
  const linkPreviewsEnabled = chatDesign?.link_previews ?? true;
  // "Clean" mode (default) hides the inline link and shows only the card. When
  // the user opts to keep the link, both the inline link and the card show.
  const keepInlineLink = chatDesign?.link_preview_keep_link ?? false;
  // Previewable URLs (≤2 trusted + ≤2 untrusted), each flagged with trust. Kept
  // as small arrays, not Sets: `.includes` over a handful of items is faster
  // than allocating a Set per message on the chat hot path.
  // Hosts the user has explicitly opted to trust, on top of the built-in
  // allowlist. Passed into extraction so those links auto-expand too.
  const userTrustedDomains = chatDesign?.link_preview_trusted_domains;
  const linkPreviewItems = useMemo(() => {
    // A pin is a compact line: previews never load for it (Rust builds pin
    // rows with link previews off, and this keeps a stale row off the network).
    if (!linkPreviewsEnabled || pinned) return [];
    const links: RowLink[] = [];
    for (const s of parsed.segments ?? []) if (s.type === 'link') links.push(s);
    return previewUrlsFromLinks(links, 2, userTrustedDomains);
  }, [linkPreviewsEnabled, pinned, parsed.segments, userTrustedDomains]);
  // Only trusted links suppress their inline URL in clean mode (their card is
  // the link). Untrusted links keep the inline link and add a load-on-click chip.
  const trustedPreviewUrls = useMemo(
    () => linkPreviewItems.filter((i) => i.trusted).map((i) => i.url),
    [linkPreviewItems],
  );
  // The card each link's shape gets, as Rust stamped it on the link segment, so
  // a loading card holds the right room from its first frame (null: maybe none).
  const linkCards = useMemo(() => {
    const cards = new Map<string, LinkCardShape | null>();
    for (const s of parsed.segments ?? []) if (s.type === 'link') cards.set(s.url, s.card ?? null);
    return cards;
  }, [parsed.segments]);

  // Per-user nickname/color overrides. The original display name + username
  // stay in the click payload (so the profile card still opens to the real
  // person) and in the IRC mention insertion path (Twitch only resolves real
  // @logins, never nicknames). Render path swaps in the nickname.
  const userOverrides = chatCustomization?.user_overrides;
  // The one author name every layout below renders (plain row, sub, watch
  // streak, raid, cheer, donation): Rust's stamped name, under the viewer's
  // nickname for this chatter when one is set.
  const effectiveDisplayName = useMemo(
    // Same key the profile card saves under (rowOverrideKey / overrideKey).
    () => rowShownName(parsed, rowOverrideKey(parsed as never), userOverrides),
    [parsed, userOverrides],
  );
  const showAtSign = chatDesign?.show_at_sign === true;
  const renderedName = useMemo(
    () =>
      showAtSign && effectiveDisplayName && !effectiveDisplayName.startsWith('@')
        ? `@${effectiveDisplayName}`
        : effectiveDisplayName,
    [effectiveDisplayName, showAtSign],
  );
  // Color override layers under the user's 7TV paint when one is selected
  // (the paint computes against this base color), or replaces parsed.color
  // outright when no paint is in play.
  // How a reply names its parent: the context line above the body (default),
  // an @name at the start of the body, or nothing at all.
  const replyStyle = chatDesign?.reply_style ?? 'full';
  const giantJustify =
    chatDesign?.giant_emote_align === 'left'
      ? 'justify-start'
      : chatDesign?.giant_emote_align === 'right'
        ? 'justify-end'
        : 'justify-center';
  // Readability last: an override is still a color someone chose, and a
  // navy override is as hard to read as a navy Twitch color.
  const adjustNameColor = useNameColorAdjust();
  const nameTone = useContext(NameColorToneContext);
  const washedNameTier =
    chatHighlights?.streamnook_tier_highlights === true && (nameTone ?? isThemeDark()) === isThemeDark()
      ? streamnookTierKey(parsed.metadata?.streamnook_tier?.tier)
      : null;
  const effectiveColor = useMemo(() => {
    const adjusted = adjustNameColor(getColorOverride(cosmeticsKey ?? userId, userOverrides) ?? parsed.color);
    if (!adjusted || !washedNameTier) return adjusted;
    const ground = getComputedStyle(document.documentElement).getPropertyValue('--color-background');
    return streamnookTierNameColor(adjusted, washedNameTier, isThemeDark(), ground);
  }, [cosmeticsKey, userId, userOverrides, parsed.color, adjustNameColor, washedNameTier]);

  // Paint + 7TV badge are derived from chatUserStore: ChatWidget's addUser
  // fires the cosmetics fetch once per user and stores the selected paint+badge.
  // Subscribing here means a 100-message scrollback renders 0 paint-fetches +
  // 0 paint-derivations per message — the store holds one resolved entry per
  // unique chatter and every message just reads from it.
  //
  // ONE shallow-compared subscription for all five cosmetic fields. Five
  // separate subscriptions meant 5 store listeners per row and 5 selector
  // evaluations per store write across every mounted row; one tuple selector
  // has identical reactivity (shallow compare on the five fields matches the
  // per-field Object.is checks) at a fifth of the cost.
  // The viewer can keep every member's atmosphere off their chat (profiles
  // still show them).
  const atmospheresInChat = chatDesign?.show_chat_atmospheres !== false;
  const {
    paint: seventvPaintRaw,
    seventvBadge: seventvBadgeRaw,
    thirdPartyBadges: thirdPartyBadgesAll,
    atmosphereId,
    cologne,
  } = useChatUserStore(
    useShallow((s) => {
      const u = cosmeticsKey ? (previewChatter ?? s.users.get(cosmeticsKey)) : undefined;
      // A member can keep their theme on their profile but off their chat rows.
      const themeInChat = atmospheresInChat && !u?.themeHiddenInChat;
      return {
        paint: u?.paint,
        seventvBadge: u?.seventvBadge,
        // A StreamNook member's curated third-party badges (BTTV / FFZ /
        // Chatterino / Homies / Chatsen / Chatty / DankChat), resolved ONCE per
        // unique member via the Identity API — never a network call in this
        // per-message hot path. Empty for non-members and for members who
        // haven't opted any badge into their loadout.
        thirdPartyBadges: u?.thirdPartyBadges ?? EMPTY_THIRD_PARTY,
        // The member's StreamNook Atmosphere -> the SAME animated wash as their
        // profile backdrop, rendered behind their message.
        atmosphereId: themeInChat ? (u?.atmosphereId ?? null) : null,
        // CS2 Major Cologne event cosmetics (null = none). Takes precedence
        // over the Atmosphere wash when present.
        cologne: themeInChat ? (u?.cologne ?? null) : null,
      };
    }),
  );
  const seventvPaint = seventvPaintRaw as SevenTVPaintWithSelection | null | undefined;
  // Badge controls. Filtered HERE, at the source, so every badge render site
  // below follows without each knowing why. The same helper filters the pinned
  // message, so a hidden provider is hidden there too.
  const {
    twitch: visibleBadges,
    seventv: seventvBadge,
    thirdParty: thirdPartyBadges,
    streamNook: snBadgeOn,
  } = useMemo(
    () =>
      visibleChatterBadges(
        {
          show_badges: chatDesign?.show_badges,
          show_third_party_badges: chatDesign?.show_third_party_badges,
          hidden_badge_providers: chatDesign?.hidden_badge_providers,
        },
        parsed.badges,
        seventvBadgeRaw as SevenTVBadgeWithSelection | null | undefined,
        thirdPartyBadgesAll,
      ),
    [
      chatDesign?.show_badges,
      chatDesign?.show_third_party_badges,
      chatDesign?.hidden_badge_providers,
      parsed.badges,
      seventvBadgeRaw,
      thirdPartyBadgesAll,
    ],
  );
  const foldLimit = badgeFoldLimit(chatDesign?.badge_fold_limit);
  const atmosphere = atmosphereId ? getAtmosphere(atmosphereId) : null;
  // Frost behind the text only when the atmosphere declares it needs it (busy
  // washes); subtle ones render the text bare. A backdrop-filter per message row
  // is the single most expensive thing in the list on phone GPUs, so phones get
  // the frost's tint without its blur (`--flat`, a deeper tint in its place).
  const atmosphereFrost = !!atmosphere?.chatFrost;
  const frostClass = features.richAtmospheres ? 'atm-frost' : 'atm-frost atm-frost--flat';
  const cologneAtm = cologne ? getAtmosphere(MAJOR_COLOGNE_THEME_ID) : null;
  const [broadcasterType] = useState<string | null>(null);
  // Hover-action DOM (copy/pin cluster + mod menu) mounts on the row's FIRST
  // real hover (a move over it, or a touch) and stays mounted, so the CSS
  // group-hover fade still runs on every
  // later hover. Before this, every row carried ~30-60 hidden nodes (mods:
  // the full punitive toolbar with tooltips) whether or not it was ever
  // hovered. Keyboard and drag moderation don't need this DOM (verified:
  // ChatModController invokes commands directly; drags target data-message-id).
  const [hoverArmed, setHoverArmed] = useState(false);
  // The hover dock's other timeout lengths: open on a click, in place inside
  // the row's cluster, until a pick, the close button or the pointer leaving
  // the row.
  const [timeoutLengthsOpen, setTimeoutLengthsOpen] = useState(false);
  // "Animate emotes: on hover" needs a live hover flag; the other modes never
  // write it, so rows do not re-render on pointer traffic unless asked.
  const animateEmotes = chatDesign?.animate_emotes ?? 'always';
  // Battery Saver (phones) or Performance mode's Freeze emotes (desktop),
  // utils/lowPower: emotes, 7TV badges, paints and pictures draw their first
  // frame and chat GIFs show as chips, whatever Animate emotes says.
  const stillEmotes = useStillChat();
  const [rowHovering, setRowHovering] = useState(false);
  // Twitch chat GIFs: shown, or a chip that reveals on click. Reveals are
  // per row and per GIF, and follow the Animate emotes mode the same way
  // animated emotes do (Never = chip, On hover = while hovered).
  const showChatGifs = chatDesign?.show_chat_gifs ?? true;
  const [revealedGifs, setRevealedGifs] = useState<Set<string>>(() => new Set());
  // Highlight, mention and reply-to-me are decided ONCE per message by the
  // Rust rule engine (src-tauri/src/services/chat_rules.rs) and stamped on
  // metadata; this row reads the stamp instead of running a regex loop per
  // row per window. Only optimistic local rows (our own sends, raw IRC
  // fallbacks) arrive unstamped; they cannot mention us, so the cheap
  // indexOf fallback below is for the raw-string path alone.
  const stamped = parsed.metadata?.rules_evaluated === true;
  const { isMentioned, isReplyToMe } = useMemo(() => {
    if (stamped) {
      return {
        isMentioned: parsed.metadata?.is_mentioned === true,
        isReplyToMe: parsed.metadata?.is_reply_to_me === true,
      };
    }
    if (!currentUser) return { isMentioned: false, isReplyToMe: false };
    const mentionTarget = `@${currentUser.username.toLowerCase()}`;
    const contentLower = parsed.content.toLowerCase();
    const mentionIndex = contentLower.indexOf(mentionTarget);
    let mentioned = false;
    if (mentionIndex !== -1) {
      const afterIndex = mentionIndex + mentionTarget.length;
      if (afterIndex >= contentLower.length) {
        mentioned = true;
      } else {
        const charAfter = contentLower[afterIndex];
        mentioned = /[\s.,!?:;'")\]}>]/.test(charAfter) || !/[a-z0-9_]/.test(charAfter);
      }
    }
    return {
      isMentioned: mentioned,
      isReplyToMe: parsed.replyInfo?.parentUserId === currentUser.user_id,
    };
  }, [stamped, parsed.metadata, parsed.content, parsed.replyInfo, currentUser]);

  // Thread line (chat/replyThread, styles/replyThread.css): the answered
  // author by name, "You" when it is you, in their color.
  const replyInfo = parsed.replyInfo;
  const threadJoined = !!thread?.joinsAbove && replyStyle === 'full' && !pinned;
  const threadDown = !!thread?.down && replyStyle === 'full' && !pinned;
  const replyParentKey = replyInfo ? overrideKey(replyInfo.parentUserId, parsed.provider ?? 'twitch') : '';
  const quotedName = replyInfo
    ? isReplyToMe
      ? t('chat-reply-you')
      : getDisplayedName(replyParentKey, replyInfo.parentShownName || replyInfo.parentDisplayName, userOverrides).replace(/^@+/, '')
    : '';
  const quotedBaseColor = replyInfo ? getColorOverride(replyParentKey, userOverrides) ?? replyInfo.parentColor : undefined;
  const quotedInk = useMemo(() => {
    if (!replyInfo || replyStyle === 'off') return undefined;
    if (isReplyToMe) return 'var(--color-accent)';
    const color = adjustNameColor(quotedBaseColor);
    return color ? quoteInk(color, themeBackground()) : undefined;
  }, [replyInfo, replyStyle, isReplyToMe, quotedBaseColor, adjustNameColor]);
  const [replyArrives] = useState(
    () =>
      !!replyInfo &&
      replyStyle !== 'off' &&
      !pinned &&
      isFreshArrival(parsed.tags.get('id') ?? '', tsOf(message), typeof message !== 'string' && !!message.metadata?.from_backfill),
  );
  const lightsParent = !!replyInfo?.parentMsgId && replyStyle !== 'off' && !pinned;
  const parentLitRef = useRef(false);
  const openRepliedMessage = () => {
    if (!replyInfo) return;
    useTooltipStore.getState().hideTooltip();
    onReplyClick?.(replyInfo.parentMsgId, {
      threadParentMsgId: parsed.tags.get('reply-thread-parent-msg-id') || undefined,
      threadParentUserLogin: parsed.tags.get('reply-thread-parent-user-login') || undefined,
      threadParentDisplayName: parsed.tags.get('reply-thread-parent-display-name') || undefined,
      parentDisplayName: replyInfo.parentShownName || replyInfo.parentDisplayName,
      parentUserLogin: replyInfo.parentUserLogin || undefined,
      parentMsgBody: replyInfo.parentMsgBody,
      parentUserId: replyInfo.parentUserId || undefined,
      clickedMsgId: parsed.tags.get('id') || undefined,
    });
  };
  useEffect(() => () => {
    if (parentLitRef.current) clearAnsweredRow();
  }, []);
  // The answered words, small: for the @username chip's hover card. Emotes
  // as pictures, a hidden unlisted 7TV emote by its name.
  const quotePreview = (segments: EmoteSegment[] | null, body: string) =>
    segments
      ? segments.map((seg, i) =>
          (seg.type === 'emote' || seg.type === 'emoji') && (seg.emoteUrl || seg.emojiUrl) && !(blurUnlisted7tv && seg.isUnlisted) ? (
            <img key={i} src={seg.emoteUrl || seg.emojiUrl} alt={seg.content} className="mx-px inline-block align-middle" style={{ height: '1.35em' }} />
          ) : (
            <span key={i}>{seg.content}</span>
          ),
        )
      : body;
  const parentGoneNote = <span className="italic text-textMuted">{t('chat-reply-removed')}</span>;
  const replyTooltipAuthorInk = quotedBaseColor
    ? quoteInk(quotedBaseColor, '#141416')
    : 'var(--color-text-secondary)';
  const replyHoverContent = replyInfo ? (
    <span className="block max-w-[300px] whitespace-normal break-words px-0.5 py-0.5 text-left text-[12.5px] leading-[1.45]">
      <span className="block text-[11.5px] font-semibold" style={{ color: replyTooltipAuthorInk }}>
        <bdi>{quotedName}</bdi>
      </span>
      <span
        className={`mt-0.5 block ${
          thread?.parentGone && isModerator
            ? 'text-textSecondary line-through decoration-textMuted/70'
            : 'text-textPrimary'
        }`}
      >
        {thread?.parentGone && !isModerator ? parentGoneNote : quotePreview(replyPreviewSegments, replyInfo.parentMsgBody)}
      </span>
    </span>
  ) : null;
  const replyMentionNode =
    replyStyle === 'mention' && replyInfo ? (
      <>
        <Tooltip
          side="top"
          slot="card"
          requirePointerMove
          suppressPointerFocus
          describe
          content={replyHoverContent}
        >
          <button
            type="button"
            data-no-drag="true"
            aria-label={t('chat-reply-open', { name: quotedName })}
            onClick={(e) => {
              e.stopPropagation();
              openRepliedMessage();
            }}
            className="sn-reply-chip mr-[3px] inline-flex max-w-[14ch] items-center gap-[3px] rounded-full px-[7px] align-middle font-semibold"
            style={{
              fontSize: '0.8em',
              height: '1.55em',
              marginTop: '-0.2em',
              color: isReplyToMe ? 'var(--color-text-primary)' : quotedInk ?? 'var(--color-text-secondary)',
              background: `color-mix(in srgb, ${isReplyToMe ? 'var(--color-accent)' : quotedBaseColor || 'var(--color-text-secondary)'} ${isReplyToMe ? 16 : 17}%, transparent)`,
            }}
          >
            <ArrowBendUpLeft size="1.05em" weight="bold" aria-hidden className="shrink-0" />
            <bdi className="min-w-0 truncate">{quotedName}</bdi>
          </button>
        </Tooltip>{' '}
      </>
    ) : null;

  // First matching phrase / user / badge rule, as stamped by Rust. Mentions
  // and replies suppress it there, so sound and animation never double-fire.
  const phraseMatch = useMemo<HighlightMatch | null>(() => {
    const hl = stamped ? parsed.metadata?.highlight : undefined;
    if (!hl) return null;
    return {
      phrase_id: hl.rule_id,
      color: hl.color,
      sound_id: (hl.sound_id ?? null) as HighlightMatch['sound_id'],
      cooldown_ms: hl.cooldown_ms,
      hold: hl.hold === true,
    };
  }, [stamped, parsed.metadata]);

  // Highlight and mention sounds are owned by Rust (`mention_ping::on_live_verdict`
  // + `useMentionPing`) so each live message claims and plays once across all open
  // windows/panes and never replays on late cosmetic/emote re-stamps.

  // Window-title flash. Fires on any highlight match (phrase/user/badge) when
  // the user has opted in globally AND the window is currently blurred.
  // Backfill-safe: skip messages older than 5s so loading history doesn't
  // trigger a flash storm. Mention/reply path doesn't go through phraseMatch,
  // so this only covers the highlight cases (mentions get their own animation
  // and don't need title flash to attract attention).
  useEffect(() => {
    if (!phraseMatch) return;
    // An automation highlight tints the row and nothing else: no title flash.
    if (parsed.metadata?.highlight?.kind === 'automation') return;
    if (!chatHighlights?.appearance?.flash_title_when_unfocused) return;
    const sentTsRaw = parsed.tags.get('tmi-sent-ts');
    const sentTs = sentTsRaw ? parseInt(sentTsRaw, 10) : NaN;
    if (Number.isFinite(sentTs) && Date.now() - sentTs > 5000) return;
    const who = parsed.tags.get('display-name') || parsed.tags.get('login') || 'chat';
    flashTitle(`${who}: highlight`);
    // Toggling the setting can re-run this for a row under five seconds old;
    // the backfill guard above bounds that to one flash.
  }, [phraseMatch, parsed.tags, parsed.metadata?.highlight?.kind, chatHighlights?.appearance?.flash_title_when_unfocused]);

  // All cosmetic resolution (paint, 7TV badge, third-party badges) lives in
  // chatUserStore.addUser. ChatMessage just subscribes via the selectors
  // above. No per-message useEffect / useState / fetch.

  useEffect(() => {
    if (seventvBadge?.id && !seventvBadge.localUrl) {
      const badgeUrl = getBadgeImageUrl(seventvBadge);
      if (badgeUrl && !isDiskCopyUrl(badgeUrl)) {
        queueCosmeticForCaching(seventvBadge.id, badgeUrl);
      }
    }

    if (seventvPaint?.data?.layers) {
      seventvPaint.data.layers.forEach((layer: any) => {
        if (layer.ty.__typename === 'PaintLayerTypeImage' && layer.ty.images) {
          // The image the renderer draws, and no other.
          const img = pickPaintLayerImage(layer.ty.images);

          if (img && !img.localUrl) {
            // Paints are cached by their layer ID
            queueCosmeticForCaching(layer.id, img.url);
          }
        }
      });
    }
  }, [seventvBadge, seventvPaint]);

  // Create username style with paint. effectiveColor is the override-aware
  // base color; the 7TV paint (if present) renders on top of it.
  const paintShadowMode = useAppStore((s) => s.settings.cosmetics?.paint_shadows) ?? 'all';

  // YouTube's channel owner has no badge: the name sits in a gold pill, as on
  // YouTube and in the overlay. Rust tags the row (`youtube-owner`). The pill is
  // the owner's role mark, so it follows Show badges.
  const youtubeOwnerPill =
    parsed.provider === 'youtube' && parsed.tags.get('youtube-owner') === '1' && chatDesign?.show_badges !== false;
  const usernameStyle = useMemo(() => {
    if (youtubeOwnerPill) return YOUTUBE_OWNER_PILL;
    if (!seventvPaint) {
      return { color: effectiveColor };
    }

    return computePaintStyle(seventvPaint, effectiveColor, paintShadowMode, stillEmotes);
  }, [youtubeOwnerPill, seventvPaint, effectiveColor, paintShadowMode, stillEmotes]);
  // A /me message's text: painted like the name only with Paint /me messages
  // on (SN-272); otherwise the plain name color. The same object as
  // usernameStyle when they match, so the name inside need not repeat it.
  const paintActionText = chatDesign?.paint_action_text === true;
  const actionTextStyle = useMemo(
    () => (paintActionText || !seventvPaint || youtubeOwnerPill ? usernameStyle : { color: effectiveColor }),
    [paintActionText, seventvPaint, youtubeOwnerPill, usernameStyle, effectiveColor],
  );

  // Username prefix styling (normal messages only; action/"/me" stay plain).
  // The separator glyph sits between the name and the message; the name style
  // emphasizes the name itself. Color pulls from the chatter's own color or the
  // theme accent. username_colon is the deprecated boolean, migrated to 'colon'.
  const nameSeparator = chatDesign?.username_separator ?? (chatDesign?.username_colon ? 'colon' : 'none');
  const nameStyle = chatDesign?.username_style ?? 'plain';
  const prefixAccentColor = (chatDesign?.username_accent_source ?? 'user') === 'theme'
    ? 'var(--color-accent)'
    : (effectiveColor || 'var(--color-accent)');

  // Authority is home-only. `isModerator` and `broadcasterId` both describe the
  // channel being watched, so offering a mod action on a row from one of the
  // streamer's OTHER platforms would aim this channel's credentials at another
  // platform's user id — which Helix accepts, because both are numeric strings.
  const canModerateThisRow = isModerator && isHomeRow(message, homeProvider);
  // Mark only what did NOT come from the platform being watched. In a merged
  // feed most rows are the home platform's, so marking every row is noise that
  // says nothing; marking the exceptions is the whole signal.
  const rowSourceProvider = rowProvider(message, homeProvider);
  const showPlatformMark =
    rowSourceProvider !== homeProvider && chatBlend?.show_platform_badge !== false;
  // Blended feed: every row leads its name line with its platform's logo. It
  // is drawn inside that line, so a reply quote or a redemption header
  // above the name never pulls it off the name. Centred on the text
  // the way the badge strip is (see .sn-badge-strip): an image-only
  // inline-flex box sits on its bottom edge, lifted until its middle meets
  // the text's.
  const sourceMarkPx = Math.round((chatDesign?.font_size ?? 14) * 1.2);
  const sourceMarkEl = sourceMark ? (
    <span
      className="mr-1.5 inline-flex flex-shrink-0"
      style={{ verticalAlign: `calc(0.38em - ${sourceMarkPx / 2}px)` }}
    >
      <ProviderLogo provider={sourceMark} size={sourceMarkPx} />
    </span>
  ) : null;
  // The hover buttons (Ban, Delete, a timeout in the corner of the row).
  const showModButtons = chatDesign?.mod_action_style !== 'none';
  // This row offers the hover dock. The row says so on itself, so the list
  // can hold still from the moment the pointer reaches the row.
  const dockOffered = canModerateThisRow && showModButtons && !!broadcasterId;
  // The inline Pin button is always there for moderators.
  const showInlinePin = canModerateThisRow;
  // Is THIS message the one currently pinned? If so the inline control flips from
  // Pin to Unpin (and the same message can't show a redundant "pin" affordance).
  const thisMessageId = parsed.tags.get('id');
  const isThisPinned = usePinStore((s) => (!!thisMessageId && s.pinnedIds.includes(thisMessageId)));
  const renderSegment = (
    segment: EmoteSegment,
    key: string,
    inGrid: boolean,
    isOverlay: boolean = false,
    // Modifier extras for a group's base member: growX stretches this
    // emote to double width (FFZ ffzW), wideX to a fixed 4:1 stretch (BTTV w!),
    // and rotated caps its width so a 90-degree turn cannot overflow into the
    // neighbouring chat lines. modifierNames lists the applied modifiers for
    // the tooltip (hidden modifiers render no img, so this is the only place
    // their presence is explained).
    mods?: { growX?: boolean; wideX?: boolean; rotated?: boolean; modifierNames?: string[] },
    // Gigantified render: 4x-size art and 8em sizing for the plucked emote
    // (and its whole group, so overlays keep covering their base).
    giant: boolean = false,
    // The images of the stack this one belongs to (the hidden modifiers left out): on a phone a
    // tap on any of them opens the stack, since a finger cannot aim between them.
    stack?: EmoteSegment[],
    stackKeys?: string[],
  ) => {
    const gridStyle = inGrid ? { gridArea: '1/1' } : {};
    const marginClass = inGrid ? '' : 'mx-0.5';
    
    if (segment.type === 'emote' && segment.isPersonal && chatDesign?.show_personal_emotes === false) {
      // A personal emote with the set turned off reads as the text it stands for.
      return <span key={key}>{segment.content}</span>;
    }
    if (segment.type === 'emote') {
      const emoteUrl = segment.emoteUrl ||
        (segment.emoteId ? `https://static-cdn.jtvnw.net/emoticons/v2/${segment.emoteId}/default/dark/2.0` : '');

      // Provider detection up front (reused for tiered caching, disk-first
      // render, srcSet, and the hover preview below). BTTV IDs are ALSO 24 hex
      // characters, so the other CDNs are excluded explicitly.
      // One rule with Rust's native rows (utils/emoteClick.ts `emoteRef`).
      const source = emoteRef(emoteUrl, segment.emoteId);
      const is7TVEmote = source === '7tv';
      const isBTTVEmote = source === 'bttv';
      const emoteTier = giant ? ('4x' as const) : inlineEmoteTier();

      // Resolve the real provider so the cache key matches the provider-
      // namespaced key the picker + prefetch write (otherwise disk-first
      // silently misses). 7TV stays per-tier; others key by `{provider}-{id}`.
      // Kick's own emotes included: the same `kick-<id>` file the emote picker
      // and Rust's prefetch keep.
      const emoteProvider = source ?? undefined;

      // Giant art URL. Only 7TV cache keys are per-tier; the other providers
      // key by bare id, so caching 4x bytes there would overwrite the
      // inline-size file (gigantified messages are rare, one CDN fetch is
      // fine).
      const displayUrl = giant
        ? giantEmoteCdnUrl(emoteUrl, emoteProvider, segment.emoteId)
        : emoteUrl;

      // Disk-first: prefer the on-disk copy at the rendered tier. On a miss,
      // queue it for caching (per-tier for 7TV) so the NEXT view is local.
      // This is what makes returning to a stream fast instead of re-pulling
      // every emote from the CDN.
      // Static mode: the CDN's first-frame file, bypassing the animated disk
      // cache (a static URL under the animated key would corrupt it).
      // Battery Saver stills the gigantified emote too, the costliest one.
      // 7TV and BTTV publish a first frame only for emotes that animate, so an
      // emote known to be still (the channel set says so, or its first frame
      // already answered 404) draws its normal file, disk copy included.
      const setEmote = emotes && segment.emoteId ? getEmoteLookup(emotes).byName.get(segment.content) : undefined;
      const knownStill =
        (setEmote?.id === segment.emoteId && setEmote?.animated === false) ||
        hasNoStillFrame(emoteProvider, segment.emoteId);
      const wantStatic =
        !knownStill &&
        (stillEmotes ||
          (!giant &&
            (animateEmotes === 'never' ||
              (!IS_MOBILE && animateEmotes === 'hover' && !rowHovering))));
      const cachedEmoteUrl = !wantStatic && segment.emoteId && (!giant || emoteProvider === '7tv')
        ? getCachedEmoteUrl(segment.emoteId, emoteProvider, emoteTier)
        : undefined;
      if (!wantStatic && !cachedEmoteUrl && displayUrl && !isDiskCopyUrl(displayUrl) && segment.emoteId && (!giant || emoteProvider === '7tv')) {
        queueEmoteForDisplayCaching(segment.emoteId, emoteProvider, displayUrl, emoteTier);
      }

      // If it's an overlay (zero-width inside grid), it naturally sits on top and doesn't need negative margins
      // The grid "place-items-center" handles exact overlaying algorithmically!
      // srcSet lets the browser pick density from the CDN, but only when we are
      // NOT serving a fixed-size disk file (a local file is one resolution, so
      // srcSet would be meaningless and could re-pull from the network).
      let srcSet: string | undefined = undefined;
      if (!giant && !cachedEmoteUrl && segment.emoteId) {
        if (is7TVEmote) srcSet = sevenTvSrcSet(segment.emoteId);
        else if (isBTTVEmote) srcSet = bttvSrcSet(segment.emoteId);
      }

      const displaySrc = wantStatic ? staticEmoteUrl(displayUrl) : cachedEmoteUrl || displayUrl;
      if (wantStatic) srcSet = is7TVEmote && segment.emoteId ? static7tvSrcSet(segment.emoteId) : undefined;

      const isSegBlurred = blurUnlisted7tv && Boolean(segment.isUnlisted) && !revealedUnlistedKeys.has(unlistedId(segment));
      const isUnlistedRevealed =
        blurUnlisted7tv &&
        (stack ?? [segment]).some(
          (s) => s.type === 'emote' && Boolean(s.isUnlisted) && revealedUnlistedKeys.has(unlistedId(s)),
        );
      const blurredStackKeys =
        stack && stackKeys
          ? stack
              .map((s) =>
                blurUnlisted7tv && s.type === 'emote' && Boolean(s.isUnlisted) && !revealedUnlistedKeys.has(unlistedId(s))
                  ? unlistedId(s)
                  : null,
              )
              .filter((k): k is string => k !== null)
          : isSegBlurred
            ? [unlistedId(segment)]
            : [];

      const handleEmoteContextMenu = (e: React.MouseEvent<HTMLElement>) => {
        if (hasSelectionOver(e.currentTarget)) return;
        e.preventDefault();
        if (onEmoteRightClick) {
          const copyName = stack && stack.length > 1
            ? stack.map((s) => s.content).join(' ')
            : segment.content;
          onEmoteRightClick(copyName);
        }
      };

      const imgProps: React.ImgHTMLAttributes<HTMLImageElement> = {
        src: displaySrc,
        srcSet,
        alt: segment.content,
        loading: 'lazy',
        // Off-thread decode on Chromium/mobile; macOS WebKit uses 'sync'
        // because decoding="async" on animated images leaks one GCD
        // ImageFrameWorkQueue thread per emote and exhausts the 512-thread cap.
        decoding: IMG_DECODING,
        className: `inline-block w-auto cursor-pointer ${inGrid || isSegBlurred ? '' : 'align-middle'} ${isSegBlurred ? '' : 'hover:scale-110 transition-transform'} ${isOverlay && !isSegBlurred ? 'z-10 drop-shadow-[0_0_2px_rgba(0,0,0,0.5)] hover:drop-shadow-[0_0_4px_color-mix(in_srgb,var(--color-warning)_80%,transparent)]' : ''}`,
        style: {
          ...(isSegBlurred ? {} : gridStyle),
          // Sized in `em` so emotes scale with the message font. A stacked
          // group draws at the same size, so a base never shrinks when a
          // zero-width emote or modifier sits on it.
          height: giant ? GIANT_EMOTE_HEIGHT : INLINE_EMOTE_HEIGHT,
          maxWidth: giant ? GIANT_EMOTE_MAX_WIDTH : INLINE_EMOTE_MAX_WIDTH,
          ...(inGrid || isSegBlurred ? {} : EMOTE_SIDE_MARGINS),
          ...(isSegBlurred ? { filter: 'blur(6px)', transform: 'scale(1.08)' } : {}),
          // Must come last: a rotated emote is squared off first, exactly as
          // BetterTTV does it, so the turned image cannot spill vertically.
          ...(mods?.rotated ? { maxWidth: giant ? GIANT_EMOTE_HEIGHT : INLINE_EMOTE_HEIGHT } : {}),
        },
        referrerPolicy: 'no-referrer',
        onClick: isSegBlurred
          ? undefined
          : (e) => {
              if (blurredStackKeys.length > 0) {
                e.stopPropagation();
                revealUnlisted(blurredStackKeys);
                return;
              }
              if (isUnlistedRevealed) {
                e.stopPropagation();
                concealUnlisted(
                  (stack ?? [segment]).filter((s) => s.type === 'emote' && s.isUnlisted).map((s) => unlistedId(s)),
                );
                return;
              }
              // The phone's sheet: any image of a stack opens the stack (its base, or its first
              // member the core can credit).
              if (onEmoteOpen) {
                const targets = stackTargets(stack ?? [segment], creditRoom);
                if (targets.length > 0) onEmoteOpen(targets[0], targets);
                return;
              }
              if (!segment.emoteId) return;
              // A 7TV emote opens the 7TV spotlight where this window has it (main:
              // add to any channel you edit, creator chip). Everything creditable
              // elsewhere, and every Twitch / BTTV / FFZ emote, opens the emote
              // card with its creators. Kick and YouTube emotes have none to show.
              const route = emoteClickRoute(source, useEmoteCardStore.getState().seventvSpotlight);
              if (route === 'spotlight') {
                useAppStore.getState().openEmoteSpotlight(segment.emoteId, segment.content);
                return;
              }
              if (route === 'card' && source) {
                openEmoteCard({
                  provider: source,
                  id: segment.emoteId,
                  name: segment.content ?? '',
                  url: emoteUrl,
                  channelLogin: creditRoom?.login,
                  channelId: creditRoom?.id,
                });
              }
            },
        onContextMenu: isSegBlurred ? undefined : handleEmoteContextMenu,
        onError: (e) => {
          const t = e.currentTarget;
          if (!t.isConnected) return;
          // No first frame: the emote does not animate. It draws its normal
          // file now, and every later row skips the still for it.
          if (wantStatic && !t.dataset.stillFallback) {
            t.dataset.stillFallback = '1';
            markNoStillFrame(emoteProvider, segment.emoteId);
            if (is7TVEmote && segment.emoteId && !giant) t.srcset = sevenTvSrcSet(segment.emoteId);
            else t.removeAttribute('srcset');
            t.src = displayUrl;
            return;
          }
          // Giant 4x URL failed: retry once with the inline-size URL upscaled
          // (FFZ-equivalent degradation) before the cache/CDN ladder below.
          if (giant && displayUrl !== emoteUrl && !t.dataset.giantFallback) {
            t.dataset.giantFallback = '1';
            t.srcset = '';
            t.src = emoteUrl;
            return;
          }
          // A stale/missing disk file falls back to the CDN once (tier for
          // 7TV, base otherwise) before we give up and show the text code.
          if (cachedEmoteUrl && !t.dataset.cdnFallback) {
            t.dataset.cdnFallback = '1';
            if (is7TVEmote && segment.emoteId) {
              t.srcset = sevenTvSrcSet(segment.emoteId);
              t.src = sevenTvEmoteUrl(segment.emoteId, emoteTier);
            } else {
              t.src = emoteUrl;
            }
            return;
          }
          // 7TV serves every emote as AVIF too.
          if (is7TVEmote && segment.emoteId && !t.dataset.formatFallback) {
            t.dataset.formatFallback = '1';
            const fallback = { format: 'avif', still: wantStatic && !t.dataset.stillFallback } as const;
            t.srcset = sevenTvSrcSet(segment.emoteId, fallback);
            t.src = sevenTvEmoteUrl(segment.emoteId, emoteTier, fallback);
            return;
          }
          // Every file a 7TV emote has failed: the image slot hands the emote
          // to the shared retry, which keeps looking while a row shows it.
          if (is7TVEmote && segment.emoteId) {
            t.dataset.ladderDone = '1';
            return;
          }
          // A phone waking its radio fails a good image once. One late retry
          // before the emote becomes its name for good.
          if (!t.dataset.lateRetry) {
            t.dataset.lateRetry = '1';
            const src = t.currentSrc || t.src;
            const set = t.srcset;
            t.removeAttribute('srcset');
            t.removeAttribute('src');
            window.setTimeout(() => {
              if (!t.isConnected) return;
              if (set) t.srcset = set;
              t.src = src;
            }, 2500);
            return;
          }
          t.style.display = 'none';
          t.insertAdjacentText('afterend', segment.content);
        },
      };
      // BetterTTV's absolute stretch wins over FFZ's relative one when a
      // message stacks w! and ffzW on the same target.
      const rawImgElement = (
        <RetryingEmoteImg
          imgProps={imgProps}
          kind={mods?.wideX ? 'wide' : mods?.growX ? 'growX' : 'plain'}
          baseHeight={giant ? GIANT_EMOTE_HEIGHT : INLINE_EMOTE_HEIGHT}
          retryId={is7TVEmote ? segment.emoteId : undefined}
          name={segment.content}
          tier={emoteTier}
          wantStatic={wantStatic}
          quiet={isOverlay}
          placeholderStyle={isSegBlurred ? {} : { ...gridStyle, ...(inGrid ? {} : EMOTE_SIDE_MARGINS) }}
        />
      );
      const imgElement = isSegBlurred ? (
        <span
          role="button"
          tabIndex={0}
          data-unlisted-blurred="true"
          aria-label={t('chat-message-reveal-unlisted', { name: segment.content })}
          className={`inline-flex items-center justify-center overflow-hidden rounded ring-1 ring-textPrimary/15 cursor-pointer ${inGrid ? '' : 'align-middle'} ${isOverlay ? 'z-10' : ''}`}
          style={{ ...gridStyle, ...(inGrid ? {} : EMOTE_SIDE_MARGINS) }}
          onClick={(e) => {
            e.stopPropagation();
            revealUnlisted(blurredStackKeys);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              e.stopPropagation();
              revealUnlisted(blurredStackKeys);
            }
          }}
          onContextMenu={handleEmoteContextMenu}
        >
          {rawImgElement}
        </span>
      ) : (
        rawImgElement
      );

      // When this emote is part of a multi-member visual stack (base + zero-width
      // overlay(s)), renderGroup wraps the whole stack in one combined Tooltip
      // so hovering shows every emote in the combo instead of only the top layer.
      if (inGrid && (stack?.length ?? 0) > 1) {
        if (isSegBlurred) {
          return (
            <span
              key={key}
              role="button"
              tabIndex={0}
              data-unlisted-blurred="true"
              aria-label={t('chat-message-reveal-unlisted', { name: segment.content })}
              className={`inline-flex items-center justify-center overflow-hidden rounded ring-1 ring-textPrimary/15 cursor-pointer ${isOverlay ? 'z-10' : ''}`}
              style={gridStyle}
              onClick={(e) => {
                e.stopPropagation();
                revealUnlisted(blurredStackKeys);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  e.stopPropagation();
                  revealUnlisted(blurredStackKeys);
                }
              }}
              onContextMenu={handleEmoteContextMenu}
            >
              {rawImgElement}
            </span>
          );
        }
        return (
          <RetryingEmoteImg
            key={key}
            imgProps={imgProps}
            kind={mods?.wideX ? 'wide' : mods?.growX ? 'growX' : 'plain'}
            baseHeight={giant ? GIANT_EMOTE_HEIGHT : INLINE_EMOTE_HEIGHT}
            retryId={is7TVEmote ? segment.emoteId : undefined}
            name={segment.content}
            tier={emoteTier}
            wantStatic={wantStatic}
            quiet={isOverlay}
            placeholderStyle={gridStyle}
          />
        );
      }

      // Big-preview tooltip mirroring the emote-picker's hover card. Compact
      // mode short-circuits to just the name (for users who find the
      // upscaled image distracting). The non-compact path now shows a 4x
      // preview, name, provider, optional Zero-Width chip, and the
      // "Right-click to copy" hint at the bottom so the copy affordance
      // still surfaces.
      const isCompactTooltip = !!chatDesign?.compact_emote_tooltips;
      // is7TVEmote was computed at the top of this branch (reused here).
      // The 4x preview is disk-cached like chat emotes (the emote prefetch
      // pulls it for followed channels; a first hover saves it), so a
      // repeat hover draws a local file instead of waiting on 7TV.
      const cachedPreviewUrl = is7TVEmote && segment.emoteId
        ? getCachedEmoteUrl(segment.emoteId, '7tv', '4x')
        : undefined;
      const previewUrl = cachedPreviewUrl ?? (is7TVEmote && segment.emoteId
        ? sevenTvEmoteUrl(segment.emoteId, '4x')
        : isBTTVEmote && segment.emoteId
          ? `https://cdn.betterttv.net/emote/${segment.emoteId}/3x`
          : emoteUrl);
      // User-configurable hover-preview height. Defaults to 96px (one step up
      // from the original fixed 64px preview). maxWidth scales with it so wide
      // 7TV emotes aren't clipped in the card.
      const hoverPreviewSize = chatDesign?.emote_hover_size ?? 96;
      const tooltipContent: React.ReactNode | string = isSegBlurred
        ? t('chat-message-unlisted-tip')
        : isCompactTooltip
        ? segment.content
        : (
          <div className="flex flex-col items-center gap-1.5 py-0.5">
            <img
              src={previewUrl}
              alt={segment.content}
              className="w-auto object-contain mx-auto drop-shadow-md"
              style={{ height: hoverPreviewSize, maxWidth: hoverPreviewSize * 2 }}
              referrerPolicy="no-referrer"
              onLoad={() => {
                if (!cachedPreviewUrl && is7TVEmote && segment.emoteId) {
                  queueEmoteForDisplayCaching(segment.emoteId, '7tv', previewUrl, '4x');
                }
              }}
              onError={(e) => {
                const t = e.currentTarget;
                // Some emotes have no working 4x, which is why a Large preview
                // sometimes blanked. Walk every size AND both formats, then
                // fall back to the cached inline-tier copy as a last resort so
                // the preview is never empty.
                if (is7TVEmote && segment.emoteId) {
                  const ladder = sevenTvLadder(segment.emoteId);
                  let step = Number(t.dataset.fb || '0');
                  while (step < ladder.length && ladder[step] === t.src) step++;
                  if (step < ladder.length) {
                    t.dataset.fb = String(step + 1);
                    t.src = ladder[step];
                    return;
                  }
                  if (cachedEmoteUrl && t.src !== cachedEmoteUrl) t.src = cachedEmoteUrl;
                }
              }}
            />
            <div className="text-center flex flex-col items-center gap-0.5">
              {/* Who made it: looked up when this card opens, never per message. */}
              <EmoteCreditLine
                provider={emoteProvider ?? ''}
                id={segment.emoteId}
                name={segment.content ?? ''}
                nameClassName="font-bold text-[13px] leading-tight"
                channelLogin={creditRoom?.login}
                channelId={creditRoom?.id}
              />
              {segment.modifierFlags != null ? (
                <span className="text-[9px] font-bold tracking-wider uppercase text-warning mt-0.5 mix-blend-screen drop-shadow-sm">
                  {t('chat-message-modifier')}
                </span>
              ) : (
                segment.isZeroWidth && (
                  <span className="text-[9px] font-bold tracking-wider uppercase text-warning mt-0.5 mix-blend-screen drop-shadow-sm">
                    {t('chat-message-zero-width')}
                  </span>
                )
              )}
              {mods?.modifierNames && mods.modifierNames.length > 0 && (
                <span className="flex flex-wrap justify-center gap-1 mt-0.5">
                  {mods.modifierNames.map((n) => (
                    <span
                      key={n}
                      className="text-[9px] font-bold tracking-wider uppercase text-warning mix-blend-screen drop-shadow-sm"
                    >
                      {n}
                    </span>
                  ))}
                </span>
              )}
              <span className="text-[10px] text-white/50 mt-0.5">
                {canCredit(is7TVEmote ? '7tv' : (emoteProvider ?? '')) ? t('chat-message-details-copy-hint') : t('chat-message-copy-hint')}
              </span>
            </div>
          </div>
        );
      return (
        <Tooltip key={key} content={tooltipContent} side="top" delay={EMOTE_TOOLTIP_DELAY_MS} requirePointerMove>
          {isOverlay && !inGrid ? (
            <span className="inline-block w-0 align-middle pointer-events-none" style={gridStyle}>
              <span className="pointer-events-auto -translate-x-full">
                {imgElement}
              </span>
            </span>
          ) : (
            imgElement
          )}
        </Tooltip>
      );
    }

    if (segment.type === 'emoji' && (segment.emojiUrl || segment.content)) {
      const emojiStyle = chatDesign?.emoji_style ?? 'apple';
      if (emojiStyle === 'system') {
        return <span key={key} className={marginClass} style={gridStyle}>{segment.content}</span>;
      }
      // Apple keeps the Rust-baked url and the on-disk cache; the other sets
      // are drawn straight from their CDN by codepoint.
      const emojiSrc =
        emojiStyle === 'apple' && segment.emojiUrl
          ? getCachedEmojiUrl(segment.content, segment.emojiUrl)
          : (vendorEmojiUrl(segment.content, emojiStyle) ?? segment.emojiUrl ?? '');
      const emojiImg = (
        <img
          key={inGrid && (stack?.length ?? 0) > 1 ? key : undefined}
          src={emojiSrc}
          alt={segment.content}
          className={`inline h-5 w-5 ${inGrid ? '' : 'align-middle'} ${marginClass}`}
          style={gridStyle}
          loading="lazy"
          decoding={IMG_DECODING}
          onError={(e) => {
            const t = e.currentTarget;
            // emoji-datasource-apple names some older text-default symbols
            // (clock, dove, heart, umbrella, etc.) WITH the -fe0f variation
            // selector in the filename, which our codepoint strips. Retry
            // once with it appended before giving up, so the real image loads
            // instead of leaving a blank.
            if (!t.dataset.fe0f && t.src.endsWith('.png') && !t.src.includes('-fe0f')) {
              t.dataset.fe0f = '1';
              t.src = t.src.replace(/\.png$/, '-fe0f.png');
              return;
            }
            // Truly unavailable: hide the broken image and drop in the native
            // emoji glyph so the slot is never blank.
            t.style.display = 'none';
            if (t.nextSibling?.textContent !== segment.content) {
              t.insertAdjacentText('afterend', segment.content);
            }
          }}
        />
      );
      if (inGrid && (stack?.length ?? 0) > 1) {
        return emojiImg;
      }
      return (
        <Tooltip key={key} content={segment.content} side="top" delay={EMOTE_TOOLTIP_DELAY_MS}>
          {emojiImg}
        </Tooltip>
      );
    }

    if (segment.type === 'cheermote') {
      const bits = segment.bits ?? 0;
      return (
        <Tooltip key={key} content={t('chat-message-bits', { count: bits, shown: fmt.number(bits) })} side="top">
          <span className={`inline-flex items-center gap-0.5 ${inGrid ? '' : 'align-middle'} ${marginClass}`} style={gridStyle}>
            <img
              src={segment.cheermoteUrl}
              alt={segment.content}
              className="inline-block h-7 w-auto align-middle"
              loading="lazy"
              decoding={IMG_DECODING}
              referrerPolicy="no-referrer"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
                e.currentTarget.insertAdjacentText('afterend', segment.content);
              }}
            />
            <span className="font-bold text-sm" style={{ color: segment.color ?? '#979797' }}>
              {bits}
            </span>
          </span>
        </Tooltip>
      );
    }

    if (segment.type === 'gif' && segment.gifUrl) {
      // A Twitch chat GIF (GIPHY-backed, Tier 2/3 subscribers). Fixed height so
      // a late-loading image never shifts the list; width follows the asset.
      // Twitch requires the URL exactly as sent, and a GIF is one-off per
      // message, so it never enters the emote disk cache. The description
      // Twitch puts in the message text is the tooltip and the chip label.
      const gifKey = segment.gifId || segment.gifUrl;
      const label = segment.content.replace(/^\[|\]$/g, '');
      // Still (Battery Saver, Freeze emotes) shows the chip, like Never; a
      // click still reveals that one GIF.
      const reveal =
        showChatGifs &&
        (revealedGifs.has(gifKey) ||
          (!stillEmotes &&
            (animateEmotes === 'always' ||
              (animateEmotes === 'hover' && (IS_MOBILE || rowHovering)))));
      if (!reveal) {
        return (
          <Tooltip key={key} content={label} describe requirePointerMove>
            <button
              type="button"
              onClick={() => setRevealedGifs((prev) => new Set(prev).add(gifKey))}
              className={`inline-flex max-w-[16rem] items-center gap-1 rounded-md border border-white/10 bg-white/5 px-1.5 py-0.5 text-xs text-textSecondary hover:bg-white/10 ${inGrid ? '' : 'align-middle'} ${marginClass}`}
              style={gridStyle}
            >
              <span className="font-semibold tracking-wide">GIF</span>
              <span className="truncate">{label}</span>
            </button>
          </Tooltip>
        );
      }
      return (
        <Tooltip key={key} content={label} side="top">
          <img
            src={segment.gifUrl}
            alt={label}
            loading="lazy"
            decoding={IMG_DECODING}
            referrerPolicy="no-referrer"
            // text-top: the GIF's top sits on the name's line, so the name
            // stays on the first line instead of dropping to the GIF's middle
            // (the same placement as the stream overlay). Height is the 5rem
            // (80px) base times the GIF size setting, which ChatMessageList
            // carries as --sn-gif-scale.
            className={`inline-block w-auto max-w-full rounded-md object-contain ${inGrid ? '' : 'align-text-top'} ${marginClass}`}
            style={{ ...gridStyle, height: 'calc(5rem * var(--sn-gif-scale, 1))' }}
            onError={(e) => {
              // Asset gone: keep the description Twitch sent instead of a blank.
              e.currentTarget.style.display = 'none';
              e.currentTarget.insertAdjacentText('afterend', segment.content);
            }}
          />
        </Tooltip>
      );
    }

    if (segment.type === 'mention') {
      return (
        <span key={key} style={gridStyle}>
          <MentionSpan
            username={segment.login ?? segment.content.slice(1)}
            label={segment.content}
            provider={parsed.provider}
            onUsernameClick={onUsernameClick}
          />
        </span>
      );
    }

    if (segment.type === 'link') {
      const link = renderLink(segment);
      return link ? (
        <span key={key} style={gridStyle}>
          {link}
        </span>
      ) : null;
    }

    return (
      // Text stays on the baseline (no align-middle): middle-aligned text sits
      // a few px lower than the baseline-aligned username, which read as the
      // name floating above the message. Emote/emoji images keep their own
      // align-middle against this baseline.
      <span key={key} style={gridStyle}>
        {segment.content}
      </span>
    );
  };

  // Phase 1: Group modifier and zero-width emotes with their target. FFZ
  // modifiers and 7TV/BTTV overlays attach BACKWARD (look-back, below);
  // BetterTTV modifiers attach FORWARD, so they are buffered until their
  // target arrives.
  const groupSegments = (segments: EmoteSegment[]): (EmoteSegment | EmoteSegment[])[] => {
    const groupedSegments: (EmoteSegment | EmoteSegment[])[] = [];

    const bttvModsOn = chatDesign?.bttv_emote_modifiers !== false;
    // Structural, NOT gated on the setting: a prefix modifier must never fall
    // through to the look-back below, or it would attach to the emote before
    // it, which is the bug this whole path exists to fix.
    const isPrefixMod = (s: EmoteSegment) =>
      s.type === 'emote' && ((s.modifierFlags ?? 0) & MOD_PREFIX) !== 0;
    const isSpacer = (s: EmoteSegment) => s.type === 'text' && s.content.trim() === '';
    // Rust hands a whitespace run over as one spacer holding all of it.
    // BetterTTV modifiers attach across exactly one space; zero-width overlays
    // (below) attach across any run, as Chatterino and 7TV stack them.
    const isSingleSpace = (s: EmoteSegment) => s.type === 'text' && s.content === ' ';
    // A modifier or zero-width overlay can never be another modifier's target.
    const isTarget = (s: EmoteSegment) =>
      ((s.type === 'emote' && !s.isZeroWidth) || s.type === 'emoji') && s.modifierFlags == null;

    // Holds spacers as well as modifiers, so an unmatched run can be flushed
    // back verbatim and "w! hello" keeps its space.
    let pending: EmoteSegment[] = [];
    const flushPending = () => {
      // Straight into groupedSegments: an orphan prefix modifier renders as
      // its own plain art and must NOT enter the look-back branch.
      for (const p of pending) groupedSegments.push(p);
      pending = [];
    };

    segments.forEach((segment) => {
      if (isPrefixMod(segment)) {
        if (!bttvModsOn) {
          flushPending();
          groupedSegments.push(segment);
          return;
        }
        pending.push(segment);
        return;
      }

      if (pending.length > 0) {
        const last = pending[pending.length - 1];
        // The run survives exactly one spacer of one space, matching
        // BetterTTV: a doubled space breaks attachment.
        if (isSingleSpace(segment) && !isSpacer(last)) {
          pending.push(segment);
          return;
        }
        if (isTarget(segment) && isSingleSpace(last)) {
          groupedSegments.push([segment, ...pending.filter(isPrefixMod)]);
          pending = [];
          return;
        }
        flushPending();
      }

      if (segment.type === 'emote' && segment.isZeroWidth) {
        if (groupedSegments.length > 0) {
          const last = groupedSegments[groupedSegments.length - 1];
          if (Array.isArray(last)) {
            last.push(segment);
          } else if (last.type === 'text' && last.content.trim() === '') {
            if (groupedSegments.length > 1) {
              const beforeSpace = groupedSegments[groupedSegments.length - 2];
              if (Array.isArray(beforeSpace)) {
                beforeSpace.push(segment);
                groupedSegments.pop(); // Remove the space!
              } else if (beforeSpace.type === 'emote' || beforeSpace.type === 'emoji') {
                groupedSegments[groupedSegments.length - 2] = [beforeSpace, segment];
                groupedSegments.pop(); // Remove the space!
              } else {
                groupedSegments.push([segment]);
              }
            } else {
              groupedSegments.push([segment]);
            }
          } else if (last.type === 'emote' || last.type === 'emoji') {
            groupedSegments[groupedSegments.length - 1] = [last, segment];
          } else {
            groupedSegments.push([segment]);
          }
        } else {
          // Zero-width emote at the very start of the message
          groupedSegments.push([segment]);
        }
      } else {
        groupedSegments.push(segment);
      }
    });
    flushPending();
    return groupedSegments;
  };

  // Phase 2: Render groups. Member 0 is the target: it always draws its own
  // art and contributes no flags (an orphan modifier therefore renders as a
  // normal emote, matching both FFZ and BetterTTV). Members 1..n are the
  // attached overlays / modifiers: a modifier with the Hidden bit renders no
  // image and instead contributes its effect to the whole group.
  const ffzEffectsOn = chatDesign?.ffz_emote_effects !== false;
  // Which toggle owns a member is read off MOD_PREFIX: BetterTTV modifiers
  // always set it, FFZ modifiers never do. BetterTTV needs no check here
  // because Phase 1 already keeps its modifiers out of groups when its
  // toggle is off.
  const memberContributes = (seg: EmoteSegment) =>
    ((seg.modifierFlags ?? 0) & MOD_PREFIX) !== 0 || ffzEffectsOn;

  // Emote words: the typed word beside each emote so a sentence of emotes
  // reads. Whether the body has plain words is Rust's stamp
  // (metadata.has_words); an unstamped local row words its emotes.
  const emoteWords = chatDesign?.emote_words ?? 'off';
  const wordsHere =
    emoteWords !== 'off' &&
    (chatDesign?.emote_words_sentences_only === false || !stamped || parsed.metadata?.has_words === true);
  // The word a group's target gets: a drawn emote, not an overlay standing
  // alone or a personal emote already shown as its text.
  const wordFor = (seg: EmoteSegment): string | null =>
    wordsHere &&
    seg.type === 'emote' &&
    !seg.isZeroWidth &&
    !(seg.isPersonal && chatDesign?.show_personal_emotes === false)
      ? seg.content
      : null;

  const renderGroup = (
    group: EmoteSegment | EmoteSegment[],
    index: number,
    giant: boolean = false,
  ): React.ReactNode => {
    if (Array.isArray(group)) {
      const contributingMembers = group.slice(1).filter(memberContributes);
      const aggFlags = contributingMembers.reduce((acc, seg) => acc | (seg.modifierFlags ?? 0), 0);
      // Preserve typed orientation for CSS transforms (which evaluate right-to-left):
      // prefix modifiers apply inner-to-outer (so outermost stays left), while suffix
      // modifiers apply left-to-right (so the last typed sits outermost on the left).
      const orderedTransformFlags = [
        ...contributingMembers
          .filter((s) => ((s.modifierFlags ?? 0) & MOD_PREFIX) !== 0)
          .map((s) => s.modifierFlags ?? 0),
        ...contributingMembers
          .filter((s) => ((s.modifierFlags ?? 0) & MOD_PREFIX) === 0)
          .reverse()
          .map((s) => s.modifierFlags ?? 0),
      ];
      // Effect bits only. Hidden alone (legacy overlay modifiers) needs no
      // wrapper, and MOD_PREFIX is a routing marker rather than an effect,
      // so neither may force the wrapper path.
      const effectBits = aggFlags & ~MOD_NON_EFFECT_BITS;
      const growX = (effectBits & MOD_GROW_X) !== 0;
      const rotated = (effectBits & (MOD_BTTV_ROTATE_L | MOD_BTTV_ROTATE_R)) !== 0;
      // Rotating beats widening, because in BetterTTV the rotate rule's
      // max-width overrides the wide rule's width. Without this a rotated
      // wide emote would stand 4 lines tall and spill over its neighbours.
      const wideX = (effectBits & MOD_BTTV_WIDE) !== 0 && !rotated;
      const modifierNames = group
        .slice(1)
        .filter((s) => s.modifierFlags != null && memberContributes(s))
        .map((s) => s.content);
      const hiddenModifierNames = group
        .slice(1)
        .filter((s) => memberContributes(s) && ((s.modifierFlags ?? 0) & MOD_HIDDEN) !== 0)
        .map((s) => s.content);

      const stackMembersWithKeys = group
        .map((seg, innerIndex) => ({ seg, segKey: `${index}-${innerIndex}`, innerIndex }))
        .filter(
          ({ seg, innerIndex }) =>
            !(innerIndex > 0 && memberContributes(seg) && ((seg.modifierFlags ?? 0) & MOD_HIDDEN) !== 0),
        );
      const stackMembers = stackMembersWithKeys.map((m) => m.seg);
      const stackMemberKeys = stackMembersWithKeys.map((m) => m.segKey);
      const hasComboTooltip = stackMembers.length > 1;
      const gridSpan = (
        <span
          key={effectBits || hasComboTooltip ? undefined : `group-${index}`}
          className={`inline-grid items-center justify-items-center ${effectBits ? '' : 'align-middle'}`}
          style={effectBits ? undefined : EMOTE_SIDE_MARGINS}
        >
          {group.map((seg, innerIndex) => {
            const hiddenModifier =
              innerIndex > 0 &&
              memberContributes(seg) &&
              ((seg.modifierFlags ?? 0) & MOD_HIDDEN) !== 0;
            if (hiddenModifier) return null;
            return renderSegment(
              seg,
              `${index}-${innerIndex}`,
              true,
              innerIndex > 0,
              innerIndex === 0
                ? {
                    growX,
                    wideX,
                    rotated,
                    modifierNames: modifierNames.length ? modifierNames : undefined,
                  }
                : undefined,
              giant,
              stackMembers,
              stackMemberKeys,
            );
          })}
        </span>
      );
      const baseDrawn = effectBits ? wrapWithEmoteEffects(gridSpan, effectBits, hasComboTooltip ? `group-fx-${index}` : `group-${index}`, index > 0, orderedTransformFlags) : gridSpan;
      let drawn: React.ReactNode = baseDrawn;
      if (hasComboTooltip) {
        const isCompactTooltip = !!chatDesign?.compact_emote_tooltips;
        const hoverPreviewSize = chatDesign?.emote_hover_size ?? 96;
        const emojiStyle = chatDesign?.emoji_style ?? 'apple';
        const anyStackBlurred = stackMembersWithKeys.some(
          ({ seg }) => blurUnlisted7tv && seg.type === 'emote' && Boolean(seg.isUnlisted) && !revealedUnlistedKeys.has(unlistedId(seg)),
        );
        const comboTooltipContent: React.ReactNode | string = isCompactTooltip
          ? anyStackBlurred
            ? t('chat-message-unlisted-tip')
            : stackMembers.map((s) => s.content).join(' + ')
          : (() => {
              const memberMeta = stackMembersWithKeys.map(({ seg }) => {
                const memberBlurred =
                  blurUnlisted7tv && seg.type === 'emote' && Boolean(seg.isUnlisted) && !revealedUnlistedKeys.has(unlistedId(seg));
                if (seg.type === 'emoji') {
                  const emojiSrc =
                    emojiStyle === 'system'
                      ? ''
                      : emojiStyle === 'apple' && seg.emojiUrl
                        ? getCachedEmojiUrl(seg.content, seg.emojiUrl)
                        : (vendorEmojiUrl(seg.content, emojiStyle) ?? seg.emojiUrl ?? '');
                  return { seg, isBlurred: false, is7TV: false, provider: undefined, cachedPreviewUrl: undefined, previewUrl: emojiSrc, inlineUrl: emojiSrc };
                }
                const emoteUrl = seg.emoteUrl ||
                  (seg.emoteId ? `https://static-cdn.jtvnw.net/emoticons/v2/${seg.emoteId}/default/dark/2.0` : '');
                const source = emoteRef(emoteUrl, seg.emoteId);
                const is7TV = source === '7tv';
                const isBTTV = source === 'bttv';
                const cachedPreviewUrl = is7TV && seg.emoteId ? getCachedEmoteUrl(seg.emoteId, '7tv', '4x') : undefined;
                const previewUrl = cachedPreviewUrl ?? (is7TV && seg.emoteId
                  ? sevenTvEmoteUrl(seg.emoteId, '4x')
                  : isBTTV && seg.emoteId
                    ? `https://cdn.betterttv.net/emote/${seg.emoteId}/3x`
                    : emoteUrl);
                return { seg, isBlurred: memberBlurred, is7TV, provider: source ?? undefined, cachedPreviewUrl, previewUrl, inlineUrl: emoteUrl };
              });
              const anyCreditable = memberMeta.some((m) => m.seg.type === 'emote' && canCredit(m.is7TV ? '7tv' : (m.provider ?? '')));
              const baseMeta = memberMeta[0];
              const visiblePreviewMeta = memberMeta.filter((m) => !m.isBlurred);
              const previewStack = visiblePreviewMeta.length > 0 ? (
                <span className="inline-grid items-center justify-items-center">
                  {visiblePreviewMeta.map((m, mi) =>
                    m.seg.type === 'emoji' && emojiStyle === 'system' ? (
                      <span
                        key={mi}
                        style={{ gridArea: '1/1', fontSize: `${Math.round(hoverPreviewSize * 0.72)}px`, lineHeight: 1 }}
                      >
                        {m.seg.content}
                      </span>
                    ) : (
                      <img
                        key={mi}
                        src={m.previewUrl}
                        alt={m.seg.content}
                        className="w-auto object-contain drop-shadow-md"
                        style={{ gridArea: '1/1', height: hoverPreviewSize, maxWidth: hoverPreviewSize * 2 }}
                        referrerPolicy="no-referrer"
                        onLoad={() => {
                          if (!m.cachedPreviewUrl && m.is7TV && m.seg.emoteId) {
                            queueEmoteForDisplayCaching(m.seg.emoteId, '7tv', m.previewUrl, '4x');
                          }
                        }}
                        onError={(e) => {
                          const t = e.currentTarget;
                          if (m.is7TV && m.seg.emoteId) {
                            const ladder = sevenTvLadder(m.seg.emoteId);
                            let step = Number(t.dataset.fb || '0');
                            while (step < ladder.length && ladder[step] === t.src) step++;
                            if (step < ladder.length) {
                              t.dataset.fb = String(step + 1);
                              t.src = ladder[step];
                              return;
                            }
                            if (m.inlineUrl && t.src !== m.inlineUrl) t.src = m.inlineUrl;
                          }
                        }}
                      />
                    ),
                  )}
                </span>
              ) : null;
              return (
                <div className="flex flex-col items-center gap-1.5 py-0.5 max-w-[260px]">
                  {previewStack && (effectBits ? wrapWithEmoteEffects(previewStack, effectBits, `combo-preview-${index}`, false, orderedTransformFlags) : previewStack)}
                  <div className="text-center flex flex-col items-center gap-0.5">
                    <span className="font-bold text-[13px] leading-tight flex flex-wrap items-center justify-center gap-x-1">
                      {stackMembers.map((s, si) => (
                        <span key={si} className="inline-flex items-center gap-1">
                          {si > 0 && <span className="font-normal text-white/45">+</span>}
                          <span>{s.content}</span>
                        </span>
                      ))}
                    </span>
                    {baseMeta.seg.type === 'emote' && (
                      <EmoteCreditLine
                        provider={baseMeta.provider ?? ''}
                        id={baseMeta.seg.emoteId}
                        name={baseMeta.seg.content ?? ''}
                        channelLogin={creditRoom?.login}
                        channelId={creditRoom?.id}
                      />
                    )}
                    <div className="mt-1 pt-1.5 border-t border-white/10 w-full flex justify-center">
                      <div className="inline-flex flex-col items-start gap-1">
                        {memberMeta.map((m, mi) => (
                          <span key={mi} className="inline-flex items-center gap-1.5 text-[11px] leading-tight text-white/80">
                            {m.inlineUrl && !m.isBlurred && (
                              <img
                                src={m.inlineUrl}
                                alt=""
                                className="h-4 w-5 object-contain flex-shrink-0"
                                referrerPolicy="no-referrer"
                              />
                            )}
                            <span>{m.seg.content}</span>
                            {m.isBlurred && (
                              <span className="text-[9px] font-bold tracking-wider uppercase text-textMuted">
                                {t('chat-message-unlisted')}
                              </span>
                            )}
                            {m.seg.modifierFlags != null ? (
                              <span className="text-[9px] font-bold tracking-wider uppercase text-warning mix-blend-screen">
                                {t('chat-message-modifier')}
                              </span>
                            ) : m.seg.isZeroWidth ? (
                              <span className="text-[9px] font-bold tracking-wider uppercase text-warning mix-blend-screen">
                                {t('chat-message-zero-width')}
                              </span>
                            ) : null}
                          </span>
                        ))}
                      </div>
                    </div>
                    {modifierNames.length > 0 && (
                      <span className="flex flex-wrap justify-center gap-1 mt-0.5">
                        {modifierNames.map((n) => (
                          <span
                            key={n}
                            className="text-[9px] font-bold tracking-wider uppercase text-warning mix-blend-screen drop-shadow-sm"
                          >
                            {n}
                          </span>
                        ))}
                      </span>
                    )}
                    <span className="text-[10px] text-white/50 mt-0.5">
                      {anyStackBlurred
                        ? t('chat-message-reveal-copy-hint')
                        : anyCreditable
                          ? t('chat-message-details-copy-hint')
                          : t('chat-message-copy-hint')}
                    </span>
                  </div>
                </div>
              );
            })();
        drawn = (
          <Tooltip key={`group-${index}`} content={comboTooltipContent} side="top" delay={EMOTE_TOOLTIP_DELAY_MS} requirePointerMove>
            {baseDrawn}
          </Tooltip>
        );
      }
      const word = giant ? null : wordFor(group[0]);
      const result = word ? withEmoteWord(emoteWords, drawn, word, `word-${index}`) : drawn;
      if (chatDesign?.show_emote_modifier_text === true && !giant && hiddenModifierNames.length > 0) {
        return (
          <React.Fragment key={`group-mod-${index}`}>
            {result}
            <span className="-ml-0.5 mr-0.5 text-[0.82em] text-textMuted">{hiddenModifierNames.join(' ')}</span>
          </React.Fragment>
        );
      }
      return result;
    }
    const drawn = renderSegment(group, index.toString(), false, false, undefined, giant);
    const word = giant ? null : wordFor(group);
    return word ? withEmoteWord(emoteWords, drawn, word, `word-${index}`) : drawn;
  };

  // The body is a chatter's own text, so it is a bidi island (<bdi>): Arabic
  // or Hebrew reads right to left inside it, and an RLO/RLE/RLI it opens ends
  // at its edge instead of reordering the name, the badges or the tags after.
  const renderContent = (segments: EmoteSegment[]) => (
    <bdi>{groupSegments(segments).map((g, i) => renderGroup(g, i))}</bdi>
  );

  // Gigantified emote (Twitch "Gigantify an Emote" power-up, msg-id
  // gigantified-emote-message): the LAST non-emoji emote leaves the inline
  // flow and renders at 4x in a block below the body, matching Twitch and
  // FFZ. The pluck operates on GROUPS so zero-width overlays and FFZ/BTTV
  // modifiers attached to the emote move down with it instead of being
  // orphaned inline.
  const pluckGiantEmote = (
    segments: EmoteSegment[],
  ): { inline: React.ReactNode; giant: React.ReactNode | null } => {
    const groups = groupSegments(segments);
    // 'inline' keeps the emote in the text at its usual size.
    if (chatDesign?.giant_emote_align === 'inline') {
      return { inline: <bdi>{groups.map((g, i) => renderGroup(g, i))}</bdi>, giant: null };
    }
    let giantIdx = -1;
    for (let i = groups.length - 1; i >= 0; i--) {
      const g = groups[i];
      const base = Array.isArray(g) ? g[0] : g;
      // Emoji are never gigantified; a bare modifier is an attachment rather
      // than a target, and an orphan zero-width overlay must not become the
      // giant either.
      if (base.type === 'emote' && base.modifierFlags == null && !base.isZeroWidth) {
        giantIdx = i;
        break;
      }
    }
    if (giantIdx === -1) {
      return { inline: <bdi>{groups.map((g, i) => renderGroup(g, i))}</bdi>, giant: null };
    }
    return {
      inline: <bdi>{groups.filter((_, i) => i !== giantIdx).map((g, i) => renderGroup(g, i))}</bdi>,
      giant: renderGroup(groups[giantIdx], giantIdx, true),
    };
  };

  // A link Rust found in the text (`link_detect`, every platform): its href, and
  // the short label Rust stamped when links are shortened. Mentions arrive as
  // their own segments too, so the page runs no pattern over chat text.
  const renderLink = (segment: EmoteSegment) => {
    const url = segment.linkUrl || segment.content;

    // In clean mode a preview card represents this link below the message,
    // so the inline URL is dropped rather than shown twice. Only trusted links
    // auto-card, so only they are suppressed; untrusted links keep their inline
    // URL (their preview is click-to-load). Keep-link mode renders both.
    if (!keepInlineLink && trustedPreviewUrls.includes(url)) return null;

    const shorten = chatDesign?.shorten_links ?? true;
    const label = shorten && segment.linkLabel ? segment.linkLabel : segment.content;
    const linkColor = (chatDesign?.link_color || '').trim();
    const linkUnderline = chatDesign?.link_underline !== false;

    const anchor = (
      <a
        href={url}
        // No target="_blank": the webview opens _blank links externally on
        // its own, which would stack a second tab on top of the open() below.
        className={`text-info hover:text-info/80 cursor-pointer${linkUnderline ? ' underline' : ''}`}
        style={linkColor ? { color: linkColor } : undefined}
        onClick={(e) => {
          // preventDefault runs BEFORE the open attempt, so if the open
          // fails there is no fallback navigation left - which is why this
          // has to route through a helper that actually works on both
          // platforms. The shell plugin's `open` rejects on Android (no
          // xdg-open), and the rejection used to be swallowed by a catch
          // that only logged: a dead tap on every chat link on the phone.
          e.preventDefault();
          void openExternal(url);
        }}
      >
        {label}
      </a>
    );

    // When shortened, surface the full URL on hover so the real destination
    // is always one hover away before clicking.
    return shorten && label !== url ? (
      <Tooltip content={url} side="top">
        {anchor}
      </Tooltip>
    ) : (
      anchor
    );
  };

  // Note: 'sharedchatnotice' wraps every notice a partner channel's chat
  // shares; `source-msg-id` says what it really is. Only a shared sub reads as
  // a sub here (SN-274: a shared announcement drew as "subscribed!"); one with
  // no source-msg-id keeps the old sub card.
  const msgId = parsed.tags.get('msg-id');
  const sourceMsgId = parsed.tags.get('source-msg-id');
  const isSubscription = msgId === 'sub' ||
    msgId === 'resub' ||
    msgId === 'subgift' ||
    msgId === 'submysterygift' ||
    msgId === 'anonsubmysterygift' ||
    msgId === 'anonsubgift' ||
    (msgId === 'sharedchatnotice' && (!sourceMsgId || categoryOf(sourceMsgId) === 'subscription')) ||
    // YouTube channel memberships: a new/continuing member ('membership') and gifted
    // memberships ('membergift') reuse the same sub-card decoration via the system-msg
    // the adapter stamps. (Kick subs already speak 'sub'/'resub'.)
    msgId === 'membership' ||
    msgId === 'membergift' ||
    sourceMsgId === 'sub' ||
    sourceMsgId === 'resub' ||
    sourceMsgId === 'subgift' ||
    sourceMsgId === 'submysterygift' ||
    sourceMsgId === 'anonsubmysterygift' ||
    sourceMsgId === 'anonsubgift';

  // YouTube's paid highlights. They are donations with a comment attached, which
  // is exactly the shape of the charity-donation card, and the overlay already
  // classifies them alongside cheers/bits. Without this they fell through to a
  // PLAIN chat row, so a Super Chat read as ordinary text.
  const isSuperChat =
    msgId === 'superchat' ||
    msgId === 'supersticker' ||
    sourceMsgId === 'superchat' ||
    sourceMsgId === 'supersticker';
  const isSuperSticker = msgId === 'supersticker' || sourceMsgId === 'supersticker';

  const isDonation = msgId === 'charitydonation' || sourceMsgId === 'charitydonation' || isSuperChat;

  const isViewerMilestone = msgId === 'viewermilestone' || sourceMsgId === 'viewermilestone';
  const milestoneCategory = parsed.tags.get('msg-param-category');
  const isWatchStreak = isViewerMilestone && milestoneCategory === 'watch-streak';
  const isLegendaryShare = msgId === 'emotelevelingchestshare' || sourceMsgId === 'emotelevelingchestshare';

  const isHighlightedMessage = msgId === 'highlighted-message' || sourceMsgId === 'highlighted-message';

  // Other chat-surfaced channel-points redemptions. They piggyback on the highlight
  // render path: same gradient background + a small label pill at the top right.
  // `custom-reward-id` is set on PRIVMSGs from custom rewards with "Skip the line for chat".
  // The named msg-id values cover the automatic message-style rewards.
  const customRewardId = parsed.tags.get('custom-reward-id');
  const hasCustomReward = !!customRewardId;
  // Cost + channel points icon for an injected no-input redemption row, shown as
  // "<reward name> <points glyph> <amount>" instead of a plain "(N)" in the text.
  const redemptionCost = parsed.tags.get('sn-reward-cost');
  const redemptionPointsIcon = parsed.tags.get('sn-points-icon');
  // A reward that asks for text arrives as a chat message tagged only with its
  // id; Rust names it from the channel's rewards (irc_service stamp_reward_name).
  const redeemedTitle = parsed.tags.get('sn-redeemed-title');
  const redeemedCost = parsed.tags.get('sn-redeemed-cost');
  // A reward with no text, which Rust builds as its own row (body = the
  // reward's title): one line, "<name> redeemed <title> <cost>", like Twitch.
  const isRewardEventRow = !!parsed.tags.get('sn-reward-title');
  // A pin never draws the giant emote: it stays one inline line.
  const isGigantifiedEmote =
    !pinned && (msgId === 'gigantified-emote-message' || sourceMsgId === 'gigantified-emote-message');
  const isAnimatedMessage =
    msgId === 'animated-message' || sourceMsgId === 'animated-message';
  const isSubModeBypass =
    msgId === 'skip-subs-mode-message' || sourceMsgId === 'skip-subs-mode-message';
  const redemptionLabel: string | null = isHighlightedMessage
    ? t('chat-message-redeemed-highlight')
    : isGigantifiedEmote
      ? t('chat-message-sent-gigantified')
      : isAnimatedMessage
        ? t('chat-message-sent-animated')
        : isSubModeBypass
          ? t('chat-message-sent-sub-only')
          : hasCustomReward
            ? (redeemedTitle ? t('chat-message-redeemed-title', { title: redeemedTitle }) : t('chat-message-redeemed-reward'))
            : null;
  const isRedemption = redemptionLabel !== null;

  const bitsAmount = parsed.tags.get('bits');
  // A cheer is its own card unless the viewer asked for it as a plain message,
  // in which case the row falls through with its cheermotes inline.
  const isBitsCheer = bitsAmount && parseInt(bitsAmount, 10) > 0 && (chatEvents?.cheer_display ?? 'card') !== 'message';

  // How event rows dress (cards, ring or plain, plus the glint).
  const eventCardClass = (gradient: string) => eventCardClassFor(chatEvents, gradient);
  const eventCardStyle = eventCardStyleFor(chatEvents);
  // Custom wording for an event category, or null to keep the platform's.
  // `{username}` is the name the card shows (nickname first), and `{default}`,
  // Twitch's own sentence, has its leading author name swapped for it: that
  // sentence names the chatter by raw login on some notices (watch streaks).
  const eventTemplateFor = (category: 'subscription' | 'gift' | 'cheer' | 'milestone' | 'raid' | 'legendary'): string | null => {
    const template = chatEvents?.event_templates?.[category];
    if (!template) return null;
    const platformText = parsed.tags.get('system-msg')?.replace(/\\s/g, ' ');
    return renderEventTemplate(
      template,
      chatEventTemplateContext(parsed.tags, category, {
        username: parsed.username,
        displayName: effectiveDisplayName,
        provider: parsed.provider ?? 'twitch',
        bits: bitsAmount ? parseInt(bitsAmount, 10) : undefined,
        channel: (parsed.channel ?? '').split(':').pop() || undefined,
        time: parsed.metadata?.formatted_timestamp || undefined,
        defaultText: platformText ? withShownSender(platformText, parsed, effectiveDisplayName) : undefined,
      }),
    );
  };

  const isSystemMessage = parsed.username === 'System';

  const systemMessage = parsed.tags.get('system-msg')?.replace(/\\s/g, ' ');

  // Built-in event highlights (configurable per-event in Chat settings).
  // Defaults preserve prior behavior: first-time chatter ON (purple), all
  // others OFF. When ON, applies a tinted background + left border in the
  // configured color via the inline style stamp below.
  const builtInHighlights = chatHighlights?.built_in;
  // Tag first, metadata fallback: the overlay already accepts either
  // (OverlayChat), and backfilled or future paths may deliver one without
  // the other.
  const isFirstMessage =
    parsed.tags.get('first-msg') === '1' || parsed.metadata?.is_first_message === true;
  const isReturningChatter = parsed.tags.get('returning-chatter') === '1';
  // Rust stamps every evaluated row (any platform); an optimistic local row
  // is not evaluated yet and still has the Twitch user-id tag.
  const isOwnMessage =
    parsed.metadata?.is_own === true ||
    (!!currentUser?.user_id && parsed.tags.get('user-id') === currentUser.user_id);
  // Your own StreamNook badge stays off your own rows while you turned it off
  // (clean screenshots); only this screen changes.
  const snBadgeShown = snBadgeOn && !(isOwnMessage && chatDesign?.show_own_streamnook_badge === false);
  const isRaidNotice = parsed.tags.get('msg-id') === 'raid';

  // Resolve which built-in event (if any) should drive the row's tint. Order
  // is intentional: raid > returning > first-time > self. Mention/reply flash
  // animations still win over all of these via the existing animationClass
  // cascade below.
  let builtInEventColor: string | null = null;
  let builtInEventLabel: string | null = null;
  const builtInStamp = stamped ? parsed.metadata?.built_in : undefined;
  let builtInKind: 'raider' | 'returning' | 'first_time' | 'self' | undefined;
  const suspiciousStatus = stamped ? parsed.metadata?.suspicious : undefined;
  const streamerModeActive = useStreamerMode((st) => st.active);
  if (stamped) {
    // Decided by the Rust rule engine with the same precedence and defaults.
    if (builtInStamp) {
      builtInEventColor = builtInStamp.color;
      builtInEventLabel = builtInStamp.label;
      builtInKind = builtInStamp.kind;
    }
  } else if (isRaidNotice && (builtInHighlights?.raider?.enabled ?? false)) {
    builtInEventColor = builtInHighlights?.raider?.color ?? '#ef4444';
    builtInEventLabel = t('chat-message-event-raid');
  } else if (isReturningChatter && (builtInHighlights?.returning_chatter?.enabled ?? false)) {
    builtInEventColor = builtInHighlights?.returning_chatter?.color ?? '#22d3ee';
    builtInEventLabel = t('chat-message-event-returning');
  } else if (isFirstMessage && (builtInHighlights?.first_time_chatter?.enabled ?? true)) {
    // Default ON; a color the user sets in the settings panel flows through
    // builtInEventColor.
    builtInEventColor = builtInHighlights?.first_time_chatter?.color ?? '#a855f7';
    builtInEventLabel = t('chat-message-event-first');
    builtInKind = 'first_time';
  } else if (isOwnMessage && (builtInHighlights?.self_message?.enabled ?? false)) {
    builtInEventColor = builtInHighlights?.self_message?.color ?? '#facc15';
    builtInEventLabel = t('chat-message-event-you');
  }
  // Highlight messages from channels/users the viewer follows (SN-764).
  // Evaluated after Rust-stamped built-ins so raid/first-time/returning still win
  // while working identically on live Rust-stamped and fallback rows.
  if (!builtInEventColor && !isOwnMessage && (builtInHighlights?.followed_users?.enabled ?? false)) {
    const senderLogin = parsed.username?.toLowerCase();
    if (senderLogin && getFollowedLoginSet().has(senderLogin)) {
      builtInEventColor = builtInHighlights?.followed_users?.color ?? '#34d399';
      builtInEventLabel = t('chat-message-event-followed');
    }
  }
  // /announce rows: Twitch sends msg-id=announcement with a colour name. Tint
  // the row in that colour and label it, like the web client's banner.
  if (!builtInEventColor && (msgId === 'announcement' || sourceMsgId === 'announcement')) {
    const paramColor = (parsed.tags.get('msg-param-color') || 'PRIMARY').toUpperCase();
    builtInEventColor =
      paramColor === 'BLUE' ? '#3b82f6'
      : paramColor === 'GREEN' ? '#22c55e'
      : paramColor === 'ORANGE' ? '#f97316'
      : paramColor === 'PURPLE' ? '#a855f7'
      : (chatDesign?.mention_color ?? '#9147ff');
    builtInEventLabel = t('chat-message-event-announcement');
  }
  // Low-trust chatter (EventSub suspicious_user, moderators only): the tint
  // marks it even when no other built-in applies.
  if (!builtInEventColor && suspiciousStatus) {
    builtInEventColor = suspiciousStatus === 'restricted' ? '#ef4444' : '#f59e0b';
    builtInEventLabel = suspiciousStatus === 'restricted' ? t('chat-message-event-restricted') : t('chat-message-event-monitored');
  }

  const sourceRoomId = parsed.tags.get('source-room-id');
  const currentRoomId = parsed.tags.get('room-id');
  const isFromSharedChat = sourceRoomId && currentRoomId && sourceRoomId !== currentRoomId;

  // The partner channel this row came from, read once per room from the core
  // (hooks before any conditional return). Read from the shared cache during
  // render, so a row that mounts after the first never flashes in unmarked;
  // only a room not known yet asks, and its answer lands here.
  // What the row sits on: the phones' chat over video is dark in every theme (SN-40).
  const sourceDark = useContext(NameColorToneContext) ?? isThemeDark();
  const sourceKey = isFromSharedChat && sourceRoomId ? sharedSourceKey(sourceRoomId, sourceDark) : null;
  const [askedSource, setAskedSource] = useState<{ key: string; source: SharedSource } | null>(null);
  const sharedSource = sourceKey
    ? (sharedSourceCache.get(sourceKey) ?? (askedSource?.key === sourceKey ? askedSource.source : null))
    : null;
  useEffect(() => {
    if (!sourceKey || !sourceRoomId || sharedSourceCache.has(sourceKey)) return;
    let live = true;
    void askSharedSource(sourceRoomId, sourceDark).then((found) => {
      if (live && found) setAskedSource({ key: sourceKey, source: found });
    });
    return () => {
      live = false;
    };
  }, [sourceKey, sourceRoomId, sourceDark]);
  const fetchedChannelName = sharedSource?.login ?? null;
  const channelProfileImage = sharedSource?.avatar_url ?? null;

  // One look for everything a partner channel shares, on ordinary rows and
  // event cards alike: its face leads the row (round, ringed in its color;
  // click to watch that channel), and the row carries its color on the left
  // edge (sn-shared-row).
  const sharedFromName = sharedSource?.display_name || fetchedChannelName;
  const sharedFromLabel = sharedFromName
    ? t('chat-message-from', { name: sharedFromName })
    : t('chat-message-from-shared-chat');
  const sharedFaceEl =
    isFromSharedChat && channelProfileImage ? (
      <Tooltip content={sharedFromLabel} side="top">
        <SevenTvAvatar
          cosmeticsId={sourceRoomId}
          animation={stillEmotes ? 'never' : undefined}
          px={Math.round((chatDesign?.font_size ?? 14) * 1.3)}
          src={channelProfileImage}
          alt={sharedFromLabel}
          className="sn-chat-badge sn-shared-face block cursor-pointer hover:scale-110 transition-transform object-cover"
          onClick={async () => {
            if (!fetchedChannelName) return;
            try {
              await useAppStore.getState().startStream(fetchedChannelName);
            } catch (err) {
              Logger.error('[ChatMessage] Failed to switch to shared channel:', err);
              useAppStore.getState().addToast(t('chat-message-switch-failed', { name: fetchedChannelName }), 'error');
            }
          }}
          onError={(e) => {
            Logger.warn('[Badge] Failed to load channel profile image');
            e.currentTarget.style.display = 'none';
          }}
        />
      </Tooltip>
    ) : null;
  // An event card's lead: the face in its own badge strip, so it sits on the
  // text's centre line the way it does beside an ordinary row's name.
  const sharedCardFaceEl = sharedFaceEl ? <span className="sn-badge-strip mr-1.5">{sharedFaceEl}</span> : null;
  // An event card's partner edge (the card is already `relative`).
  const sharedCardClass = isFromSharedChat ? ' isolate sn-shared-row' : '';
  const sharedCardVars: React.CSSProperties | undefined =
    isFromSharedChat && sharedSource ? ({ '--sn-src': sharedSource.color } as React.CSSProperties) : undefined;

  if (isBitsCheer) {
    const cheerTemplate = eventTemplateFor('cheer');
    const messageId = parsed.tags.get('id') || `bits-${parsed.username}-${parsed.tags.get('tmi-sent-ts') ?? ''}`;
    const bitsCount = parseInt(bitsAmount!, 10);

    const formattedBits = fmt.number(bitsCount);

    // The row leads with the cheermote actually used (the one carrying the
    // most bits), so it comes out of the message below; any others stay
    // inline. No cheermote segment (an odd payload) falls back to Twitch's
    // own gem for the amount.
    // (src/utils/cheerRow.ts: the rules the iPhone's row follows too.)
    const leadIdx = leadCheerIndex(contentWithEmotes);
    const leadCheermote = leadIdx >= 0 ? contentWithEmotes[leadIdx] : null;
    const { body: bodySegments, hasContent: bodyHasContent } = cheerBody(contentWithEmotes, leadIdx);

    // Defensive: EventSub shows gigantified messages arrive with cheer:null,
    // but `bits` is a plain IRC tag; if both ever co-occur, the giant must
    // not be silently dropped by this early return.
    const giantPluckCheer =
      isGigantifiedEmote && chatDesign?.giant_emotes !== false
        ? pluckGiantEmote(bodySegments)
        : null;

    // Twitch's tier color for the amount, and its own animated gem for the
    // tier (the CDN pattern the Rust cheermote parser builds).
    const { color: bitsTierColor, gemUrl: bitsAnimUrl } = cheerTier(bitsCount);

    // Helper function to render username as clickable. Render path uses the
    // effective display name (so nicknames apply); the click payload keeps
    // the real display name so the profile card opens to the true identity.
    const renderClickableUsername = (username: string, displayName?: string) => {
      const userIdForClick = clickUserId;
      return (
        <Tooltip content={t('chat-message-click-profile')} side="top">
          <span
            className="font-bold cursor-pointer hover:underline"
            style={usernameStyle}
            onClick={(e) => {
              if (userIdForClick && onUsernameClick) {
                onUsernameClick(
                  userIdForClick,
                  username,
                  displayName || username,
                  parsed.color,
                  parsed.badges,
                  e,
                  clickProvider
                );
              }
            }}
          >
            <bdi>{effectiveDisplayName || displayName || username}</bdi>
          </span>
        </Tooltip>
      );
    };

    const renderBadges = () => {
      const senderUserId = senderMemberId;
      const isSN = isSNSender;

      if (visibleBadges.length === 0 && !seventvBadge && thirdPartyBadges.length === 0 && !isSN) return null;

      return (
        <span className="sn-badge-strip mr-1.5">
          <ChatBadgeIcons
            twitchBadges={visibleBadges}
            seventvBadge={seventvBadge}
            thirdPartyBadges={thirdPartyBadges}
            streamNookMemberId={isSN && snBadgeShown ? senderUserId : null}
            onBadgeClick={onBadgeClick}
            foldLimit={foldLimit}
            keyPrefix="ev0"
            rank={badgeRank}
          />
        </span>
      );
    };

    const eventPad = calculateChatRowPadding(chatDesign?.message_spacing ?? 8, chatDesign?.padding_style);

    return (
      <div
        key={messageId}
        className={`border-t border-borderSubtle ${eventCardClass('bits-gradient')}${sharedCardClass}`}
        style={{
          ...eventCardStyle,
          ...sharedCardVars,
          paddingLeft: `${eventPad.padX}px`,
          paddingRight: `${eventPad.padX}px`,
          paddingTop: `${eventPad.padY}px`,
          paddingBottom: `${eventPad.padY}px`,
        }}
      >
        <div className="flex items-center gap-2.5">
          <div className="flex-shrink-0">
            {leadCheermote?.cheermoteUrl ? (
              // The cheermote they cheered with, at its own tier.
              <Tooltip content={leadCheermote.content} side="top">
                <img
                  src={leadCheermote.cheermoteUrl}
                  alt={leadCheermote.content}
                  className="w-7 h-7 object-contain"
                  decoding={IMG_DECODING}
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    // Fall back to the plain bits image once; if that fails
                    // too, hide it rather than swap sources forever.
                    const img = e.currentTarget;
                    if (img.dataset.fellBack) {
                      img.style.display = 'none';
                      return;
                    }
                    img.dataset.fellBack = '1';
                    img.src = bitsAnimUrl;
                  }}
                />
              </Tooltip>
            ) : (
              // Twitch's animated bits gem for the tier
              <img
                src={bitsAnimUrl}
                alt=""
                className="w-7 h-7 object-contain"
                decoding={IMG_DECODING}
                referrerPolicy="no-referrer"
                onError={(e) => { e.currentTarget.style.display = 'none'; }}
              />
            )}
          </div>
          <div
            className="flex-1 min-w-0 flex flex-col leading-relaxed"
            style={{ fontSize: `${chatDesign?.font_size ?? 14}px` }}
          >
            <p className="text-textPrimary font-semibold leading-relaxed">
              {sourceMarkEl}
              {sharedCardFaceEl}
              {renderBadges()}
              {cheerTemplate ? (
                <span style={{ color: bitsTierColor }} className="font-bold">{cheerTemplate}</span>
              ) : (
                <>
                  <span className="font-normal text-textSecondary">
                    <Rich
                      id="chat-message-cheered"
                      args={{ shown: formattedBits, count: bitsCount }}
                      tags={{
                        name: () =>
                          renderClickableUsername(parsed.username, parsed.displayName || parsed.tags.get('display-name') || parsed.username),
                        bits: (content) => (
                          <span
                            className="inline-flex items-center rounded-full px-1.5 align-[1px] text-[0.86em] font-bold leading-[1.45] tabular-nums"
                            style={{ color: bitsTierColor, boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${bitsTierColor} 45%, transparent)` }}
                          >
                            {content}
                          </span>
                        ),
                      }}
                    />
                  </span>
                </>
              )}
            </p>
            {bodyHasContent && (
              <p className="text-textSecondary mt-0.5 leading-relaxed break-words">
                {giantPluckCheer ? giantPluckCheer.inline : renderContent(bodySegments)}
              </p>
            )}
            {giantPluckCheer?.giant && (
              <div className={`mt-1 flex ${giantJustify}`}>{giantPluckCheer.giant}</div>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (isDonation) {
    const messageId = parsed.tags.get('id') || `donation-${parsed.username}-${parsed.tags.get('tmi-sent-ts') ?? ''}`;

    const charityName = parsed.tags.get('msg-param-charity-name')?.replace(/\\s/g, ' ');
    const donationAmount = parsed.tags.get('msg-param-donation-amount');
    const donationCurrency = parsed.tags.get('msg-param-donation-currency') || 'USD';
    const exponent = parseInt(parsed.tags.get('msg-param-exponent') || '2', 10);

    // Calculate the actual donation amount (amount is in smallest currency unit)
    const actualAmount = donationAmount ? (parseInt(donationAmount, 10) / Math.pow(10, exponent)) : 0;

    const twitchAmount = fmt.number(actualAmount, {
      style: 'currency',
      currency: donationCurrency,
    });
    // YouTube carries its own amount tags (`sc-currency` is already a symbol, so it
    // is prepended rather than run through Intl, which would need an ISO code).
    // Falling back to the stamped system message keeps the card correct even if a
    // future payload omits the numeric tags.
    const scCurrency = parsed.tags.get('sc-currency') ?? '';
    const scAmount = parsed.tags.get('sc-amount');
    // Prefer YouTube's own formatted string: rebuilding it from the numeric tags
    // drops the currency's conventions ("$2.00" becomes "$2").
    const superChatAmount =
      parsed.tags.get('sc-display') || (scAmount ? `${scCurrency}${scAmount}` : null);
    let formattedAmount = isSuperChat ? (superChatAmount ?? '') : twitchAmount;
    // Shown in the viewer's currency when they asked for one and the amount can
    // be read: the original stays when the rate is not loaded yet or the
    // currency is unknown.
    const targetCurrency = (chatEvents?.superchat_currency || '').trim().toUpperCase();
    if (targetCurrency) {
      preloadRates();
      const fromCode = isSuperChat
        ? symbolToCode(scCurrency) ?? (scCurrency.length === 3 ? scCurrency.toUpperCase() : undefined)
        : donationCurrency.toUpperCase();
      const rawAmount = isSuperChat ? Number.parseFloat((scAmount ?? '').replace(/[^0-9.]/g, '')) : actualAmount;
      if (fromCode && Number.isFinite(rawAmount) && rawAmount > 0 && fromCode !== targetCurrency) {
        const converted = convertMoney(rawAmount, fromCode, targetCurrency);
        if (converted !== null) formattedAmount = formatMoney(converted, targetCurrency);
      }
    }
    // The adapter prefixes the message body with "Super Chat - $2.00  " so a plain
    // row still reads correctly. This card puts the amount in its header, so render
    // the RAW comment instead or the amount appears twice.
    const superChatComment = parsed.tags.get('sc-message') ?? '';

    // Helper function to render username as clickable. Render path uses the
    // effective display name (so nicknames apply); the click payload keeps
    // the real display name so the profile card opens to the true identity.
    const renderClickableUsername = (username: string, displayName?: string) => {
      const userIdForClick = clickUserId;
      return (
        <Tooltip content={t('chat-message-click-profile')} side="top">
          <span
            className="font-bold cursor-pointer hover:underline"
            style={usernameStyle}
            onClick={(e) => {
              if (userIdForClick && onUsernameClick) {
                onUsernameClick(
                  userIdForClick,
                  username,
                  displayName || username,
                  parsed.color,
                  parsed.badges,
                  e,
                  clickProvider
                );
              }
            }}
          >
            <bdi>{effectiveDisplayName || displayName || username}</bdi>
          </span>
        </Tooltip>
      );
    };

    const renderBadges = () => {
      const senderUserId = senderMemberId;
      const isSN = isSNSender;

      if (visibleBadges.length === 0 && !seventvBadge && thirdPartyBadges.length === 0 && !isSN) return null;

      return (
        <span className="sn-badge-strip mr-1.5">
          <ChatBadgeIcons
            twitchBadges={visibleBadges}
            seventvBadge={seventvBadge}
            thirdPartyBadges={thirdPartyBadges}
            streamNookMemberId={isSN && snBadgeShown ? senderUserId : null}
            onBadgeClick={onBadgeClick}
            foldLimit={foldLimit}
            keyPrefix="ev1"
            rank={badgeRank}
          />
        </span>
      );
    };

    const eventPad = calculateChatRowPadding(chatDesign?.message_spacing ?? 8, chatDesign?.padding_style);

    return (
      <div
        key={messageId}
        className={`border-t border-borderSubtle ${eventCardClass('donation-gradient')}${sharedCardClass}`}
        style={{
          ...eventCardStyle,
          ...sharedCardVars,
          paddingLeft: `${eventPad.padX}px`,
          paddingRight: `${eventPad.padX}px`,
          paddingTop: `${eventPad.padY}px`,
          paddingBottom: `${eventPad.padY}px`,
        }}
      >
        <div className="flex items-center gap-2.5">
          <div className="flex-shrink-0">
            {isSuperChat ? (
              /* Coin: a heart reads as charity, which a Super Chat is not. */
              <svg className="w-5 h-5 text-success" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.94 6.94a.75.75 0 011.06 0l2.5 2.5a.75.75 0 010 1.06l-2.5 2.5a.75.75 0 11-1.06-1.06L10.38 10 8.94 8.56a.75.75 0 010-1.06z" clipRule="evenodd" />
              </svg>
            ) : (
              /* Heart/Charity icon */
              <svg className="w-5 h-5 text-success" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M3.172 5.172a4 4 0 015.656 0L10 6.343l1.172-1.171a4 4 0 115.656 5.656L10 17.657l-6.828-6.829a4 4 0 010-5.656z" clipRule="evenodd" />
              </svg>
            )}
          </div>
          <div
            className="flex-1 min-w-0 flex flex-col leading-relaxed"
            style={{ fontSize: `${chatDesign?.font_size ?? 14}px` }}
          >
            <p className="text-textPrimary font-semibold leading-relaxed">
              {sourceMarkEl}
              {sharedCardFaceEl}
              {renderBadges()}
              <Rich
                id={
                  isSuperChat
                    ? formattedAmount
                      ? 'chat-message-sent-super-amount'
                      : 'chat-message-sent-super'
                    : charityName
                      ? 'chat-message-donated-charity'
                      : 'chat-message-donated'
                }
                args={{
                  amount: formattedAmount,
                  kind: isSuperSticker ? 'sticker' : 'chat',
                  charity: charityName ?? '',
                }}
                tags={{
                  name: () =>
                    renderClickableUsername(parsed.username, parsed.displayName || parsed.tags.get('display-name') || parsed.username),
                  amt: (content) => <span className="text-success font-bold">{content}</span>,
                  note: (content) => <span className="text-textSecondary">{content}</span>,
                }}
              />
            </p>
            {isSuperChat
              ? superChatComment && (
                  <p className="text-textSecondary mt-1 leading-relaxed break-words">
                    {superChatComment}
                  </p>
                )
              : parsed.content && (
                  <p className="text-textSecondary mt-1 leading-relaxed break-words">
                    {renderContent(contentWithEmotes)}
                  </p>
                )}
          </div>
        </div>
      </div>
    );
  }

  if (isLegendaryShare) {
    const messageId = parsed.tags.get('id') || `legendary-${parsed.username}-${parsed.tags.get('tmi-sent-ts') ?? ''}`;
    const displayName = parsed.displayName || parsed.tags.get('display-name') || parsed.username;
    const pulls = rarestFirst(parsed.metadata?.legendary_pulls);
    const customLine = eventTemplateFor('legendary');
    const pullsStill =
      stillEmotes || animateEmotes === 'never' || (!IS_MOBILE && animateEmotes === 'hover' && !rowHovering);
    const fontPx = chatDesign?.font_size ?? 14;
    const eventPad = calculateChatRowPadding(chatDesign?.message_spacing ?? 8, chatDesign?.padding_style);

    const openPull = (pull: LegendaryPull, url: string) => {
      const target: EmoteCardTarget = {
        provider: 'twitch',
        id: pull.id,
        name: pull.token,
        url,
        channelLogin: creditRoom?.login,
        channelId: creditRoom?.id,
      };
      if (onEmoteOpen) onEmoteOpen(target, [target]);
      else openEmoteCard(target);
    };

    const badgesEl =
      visibleBadges.length === 0 && !seventvBadge && thirdPartyBadges.length === 0 && !isSNSender ? null : (
        <span className="sn-badge-strip mr-0.5">
          <ChatBadgeIcons
            twitchBadges={visibleBadges}
            seventvBadge={seventvBadge}
            thirdPartyBadges={thirdPartyBadges}
            streamNookMemberId={isSNSender && snBadgeShown ? senderMemberId : null}
            onBadgeClick={onBadgeClick}
            foldLimit={foldLimit}
            keyPrefix="ev-legendary"
            rank={badgeRank}
          />
        </span>
      );

    const nameEl = (
      <Tooltip content={t('chat-message-click-profile')} side="top">
        <span
          className="font-bold cursor-pointer hover:underline"
          style={usernameStyle}
          onClick={(e) => {
            if (clickUserId && onUsernameClick) {
              onUsernameClick(clickUserId, parsed.username, displayName, parsed.color, parsed.badges, e, clickProvider);
            }
          }}
        >
          <bdi>{effectiveDisplayName || displayName}</bdi>
        </span>
      </Tooltip>
    );

    return (
      <div
        key={messageId}
        className={`border-t border-borderSubtle ${eventCardClass('legendary-gradient')}${sharedCardClass}`}
        style={{
          ...eventCardStyle,
          ...sharedCardVars,
          paddingLeft: `${eventPad.padX}px`,
          paddingRight: `${eventPad.padX}px`,
          paddingTop: `${eventPad.padY}px`,
          paddingBottom: `${eventPad.padY}px`,
        }}
        onPointerEnter={
          animateEmotes === 'hover'
            ? (e) => {
                if (e.pointerType !== 'touch') setRowHovering(true);
              }
            : undefined
        }
        onPointerLeave={animateEmotes === 'hover' ? () => setRowHovering(false) : undefined}
      >
        <div className="flex items-start gap-2.5">
          <div className="flex flex-shrink-0 items-center" style={{ height: `${fontPx * 1.625}px` }}>
            <LegendaryShareGlyph tier={pulls[0]?.tier} />
          </div>
          <div className="flex-1 min-w-0 flex flex-col" style={{ fontSize: `${fontPx}px` }}>
            <p className="text-textPrimary font-semibold leading-relaxed flex items-center flex-wrap gap-1">
              {sourceMarkEl}
              {sharedCardFaceEl}
              {badgesEl}
              {customLine ? nameEl : <LegendaryShareLine name={nameEl} />}
            </p>
            {customLine && (
              <p className="text-textSecondary mt-0.5 leading-relaxed break-words">
                {stripLeadingName(customLine, [effectiveDisplayName, ...rowSenderNames(parsed)])}
              </p>
            )}
            {pulls.length > 0 && <LegendaryPullRow pulls={pulls} still={pullsStill} onOpen={openPull} />}
            {parsed.content && (
              <p className="text-textPrimary mt-1 leading-relaxed break-words">{renderContent(contentWithEmotes)}</p>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (isWatchStreak) {
    const messageId = parsed.tags.get('id') || `watchstreak-${parsed.username}-${parsed.tags.get('tmi-sent-ts') ?? ''}`;

    const streakValue = parsed.tags.get('msg-param-value');
    const channelPointsReward = parsed.tags.get('msg-param-copoReward');
    const displayName = parsed.displayName || parsed.tags.get('display-name') || parsed.username;

    const renderClickableUsername = (username: string, displayNameProp?: string) => {
      const userIdForClick = clickUserId;
      return (
        <Tooltip content={t('chat-message-click-profile')} side="top">
          <span
            className="font-bold cursor-pointer hover:underline"
            style={usernameStyle}
            onClick={(e) => {
              if (userIdForClick && onUsernameClick) {
                onUsernameClick(
                  userIdForClick,
                  username,
                  displayNameProp || username,
                  parsed.color,
                  parsed.badges,
                  e,
                  clickProvider
                );
              }
            }}
          >
            <bdi>{effectiveDisplayName || displayNameProp || username}</bdi>
          </span>
        </Tooltip>
      );
    };

    const renderBadges = () => {
      const senderUserId = senderMemberId;
      const isSN = isSNSender;

      if (visibleBadges.length === 0 && !seventvBadge && thirdPartyBadges.length === 0 && !isSN) return null;

      return (
        <span className="sn-badge-strip mr-0.5">
          <ChatBadgeIcons
            twitchBadges={visibleBadges}
            seventvBadge={seventvBadge}
            thirdPartyBadges={thirdPartyBadges}
            streamNookMemberId={isSN && snBadgeShown ? senderUserId : null}
            onBadgeClick={onBadgeClick}
            foldLimit={foldLimit}
            keyPrefix="ev2"
            rank={badgeRank}
          />
        </span>
      );
    };

    const eventPad = calculateChatRowPadding(chatDesign?.message_spacing ?? 8, chatDesign?.padding_style);

    return (
      <div
        key={messageId}
        className={`border-t border-borderSubtle ${eventCardClass('watchstreak-gradient')}${sharedCardClass}`}
        style={{
          ...eventCardStyle,
          ...sharedCardVars,
          paddingLeft: `${eventPad.padX}px`,
          paddingRight: `${eventPad.padX}px`,
          paddingTop: `${eventPad.padY}px`,
          paddingBottom: `${eventPad.padY}px`,
        }}
      >
        <div className="flex items-center gap-2.5">
          <div className="flex-shrink-0">
            <WatchStreakFlame size={20} className="text-highlight-orange" />
          </div>
          <div
            className="flex-1 min-w-0 flex flex-col"
            style={{ fontSize: `${chatDesign?.font_size ?? 14}px` }}
          >
            <p className="text-textPrimary font-semibold leading-relaxed flex items-center flex-wrap gap-1">
              {sourceMarkEl}
              {sharedCardFaceEl}
              {renderBadges()}
              {renderClickableUsername(parsed.username, displayName)}
              {channelPointsReward && (
                <>
                  <svg className="w-4 h-4 text-highlight-orange inline-block ml-1" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M12 5v2a5 5 0 0 1 5 5h2a7 7 0 0 0-7-7Z"></path>
                    <path fillRule="evenodd" d="M1 12C1 5.925 5.925 1 12 1s11 4.925 11 11-4.925 11-11 11S1 18.075 1 12Zm11 9a9 9 0 1 1 0-18 9 9 0 0 1 0 18Z" clipRule="evenodd"></path>
                  </svg>
                  <span className="text-highlight-orange font-bold">+{fmt.number(parseInt(channelPointsReward, 10))}</span>
                </>
              )}
            </p>
            <p className="text-textSecondary mt-0.5 leading-relaxed break-words">
              {/* The header already names the chatter, so custom wording that
                  opens with the name (`{username} ...`, `{default}`) drops it here. */}
              {(() => {
                const custom = eventTemplateFor('milestone');
                return custom
                  ? stripLeadingName(custom, [effectiveDisplayName, ...rowSenderNames(parsed)])
                  : t('chat-message-watch-streak', { count: Number(streakValue) || 0, shown: streakValue ?? '' });
              })()}
            </p>
            {parsed.content && (
              <p className="text-textPrimary mt-1 leading-relaxed break-words">
                {renderContent(contentWithEmotes)}
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (isSubscription) {
    const messageId = parsed.tags.get('id') || `sub-${parsed.username}-${parsed.tags.get('tmi-sent-ts') ?? ''}`;

    const rawSubMsgId = parsed.tags.get('msg-id');
    const subMsgId = (rawSubMsgId === 'sharedchatnotice' ? sourceMsgId : undefined) || rawSubMsgId;
    const msgParamRecipientDisplayName = parsed.tags.get('msg-param-recipient-display-name');
    const msgParamSubPlan = parsed.tags.get('msg-param-sub-plan');
    const msgParamMonths = parsed.tags.get('msg-param-cumulative-months') || parsed.tags.get('msg-param-months');
    const msgParamMassGiftCount = parsed.tags.get('msg-param-mass-gift-count');

    const renderBadges = () => {
      const senderUserId = senderMemberId;
      const isSN = isSNSender;

      if (visibleBadges.length === 0 && !seventvBadge && thirdPartyBadges.length === 0 && !isSN) return null;

      return (
        <span className="sn-badge-strip mr-1.5">
          <ChatBadgeIcons
            twitchBadges={visibleBadges}
            seventvBadge={seventvBadge}
            thirdPartyBadges={thirdPartyBadges}
            streamNookMemberId={isSN && snBadgeShown ? senderUserId : null}
            onBadgeClick={onBadgeClick}
            foldLimit={foldLimit}
            keyPrefix="ev3"
            rank={badgeRank}
          />
        </span>
      );
    };

    // Helper function to parse system message and make usernames clickable
    const parseSystemMessageWithClickableNames = (message: string) => {
      if (!message) return null;

      const recipientUserId = parsed.tags.get('msg-param-recipient-id');
      const recipientUserName = parsed.tags.get('msg-param-recipient-user-name');
      const recipientDisplayName = msgParamRecipientDisplayName;

      // The notice names the sender and recipient by display name, which can
      // be localized (any script), or by login. Match exactly those names: an
      // ASCII-word scan never finds a localized one, so it stayed plain text.
      // The shown name too: custom wording writes it in place of the platform's.
      const senderNames = [effectiveDisplayName, ...rowSenderNames(parsed)].filter((n): n is string => !!n);
      const recipientNames = [recipientDisplayName, recipientUserName].filter((n): n is string => !!n);
      const alternatives = [...senderNames, ...recipientNames]
        .sort((x, y) => y.length - x.length)
        .map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
      if (alternatives.length === 0) return message;
      const usernamePattern = new RegExp(`(?<![\\p{L}\\p{N}_])(${alternatives.join('|')})(?![\\p{L}\\p{N}_])`, 'giu');
      const parts: (string | JSX.Element)[] = [];
      let lastIndex = 0;
      let match;
      let keyIndex = 0;

      while ((match = usernamePattern.exec(message)) !== null) {
        const matchedName = match[1];

        if (match.index > lastIndex) {
          parts.push(message.substring(lastIndex, match.index));
        }

        const matchedLower = matchedName.toLowerCase();
        const isSubscriber = senderNames.some((n) => n.toLowerCase() === matchedLower);
        const isRecipient = recipientUserName &&
          recipientNames.some((n) => n.toLowerCase() === matchedLower);

        if (isSubscriber) {
          // Gifter with their badges and cosmetics
          parts.push(
            <span
              key={`username-${keyIndex++}`}
              className="inline-flex flex-wrap items-center align-middle"
              style={{ fontSize: `${chatDesign?.font_size ?? 14}px` }}
            >
              {renderBadges()}
              <Tooltip content={t('chat-message-click-profile')} side="top" requirePointerMove disabled={!onUsernameClick}>
                <span
                  className={onUsernameClick ? 'font-bold cursor-pointer hover:underline' : 'font-bold'}
                  style={usernameStyle}
                  onClick={(e) => {
                    if (userId && onUsernameClick) {
                      onUsernameClick(
                        userId,
                        parsed.username,
                        parsed.displayName || parsed.tags.get('display-name') || parsed.username,
                        parsed.color,
                        parsed.badges,
                        e
                      );
                    }
                  }}
                >
                  {effectiveDisplayName || matchedName}
                </span>
              </Tooltip>
            </span>
          );
        } else if (isRecipient && recipientUserId) {
          // Recipient with their own cosmetics
          parts.push(
            <UsernameWithCosmetics
              key={`username-${keyIndex++}`}
              username={recipientUserName}
              userIdProp={recipientUserId}
              displayName={recipientDisplayName}
              userOverrides={userOverrides}
              paintShadowMode={paintShadowMode}
              onUsernameClick={onUsernameClick}
              rank={badgeRank}
            />
          );
        } else {
          parts.push(matchedName);
        }

        lastIndex = match.index + matchedName.length;
      }

      if (lastIndex < message.length) {
        parts.push(message.substring(lastIndex));
      }

      return parts.length > 0 ? parts : message;
    };

    let displayMessage = systemMessage;

    if (!displayMessage) {
      // Fallback messages if system-msg is not available
      if (subMsgId === 'sub') {
        displayMessage = t('chat-message-sub-subscribed', { name: parsed.username });
      } else if (subMsgId === 'resub') {
        displayMessage = t('chat-message-sub-resub', {
          name: parsed.username,
          count: Number(msgParamMonths) || 0,
          shown: msgParamMonths ?? '',
        });
      } else if (subMsgId === 'subgift') {
        displayMessage = t('chat-message-sub-subgift', {
          name: parsed.username,
          recipient: msgParamRecipientDisplayName ?? '',
        });
      } else if (subMsgId === 'submysterygift') {
        displayMessage = t('chat-message-sub-mystery', {
          name: parsed.username,
          count: Number(msgParamMassGiftCount) || 0,
          shown: msgParamMassGiftCount ?? '',
        });
      } else if (subMsgId === 'anonsubmysterygift') {
        displayMessage = t('chat-message-sub-anon-mystery', {
          count: Number(msgParamMassGiftCount) || 0,
          shown: msgParamMassGiftCount ?? '',
        });
      } else if (subMsgId === 'anonsubgift') {
        displayMessage = t('chat-message-sub-anon-subgift', { recipient: msgParamRecipientDisplayName ?? '' });
      } else {
        displayMessage = t('chat-message-sub-subscribed', { name: parsed.username });
      }
    }
    // The viewer's own wording wins when every token it names is present.
    const subTemplate = eventTemplateFor(categoryOf(subMsgId) === 'gift' ? 'gift' : 'subscription');
    if (subTemplate) displayMessage = subTemplate;

    const eventPad = calculateChatRowPadding(chatDesign?.message_spacing ?? 8, chatDesign?.padding_style);

    // A sub gifted to you: Rust stamps the card a mention (chat_rules
    // `gift_to_me`), so it wears a mention's edge, flash and hold like any
    // row that names you.
    const giftEdge = isMentioned ? chatDesign?.mention_color ?? '#ff4444' : null;
    const giftHold =
      giftEdge && chatDesign?.mention_hold === true
        ? mentionHoldBackground(giftEdge, Math.max(0, Math.min(100, chatHighlights?.appearance?.opacity ?? 20)))
        : undefined;
    // The edge takes its 4 px out of the padding, so the card's content holds
    // the same column as the gift cards around it. Outline cards are rounded:
    // there the edge is the card's own ring, in the mention color. The hold
    // tint lies over the card's gradient (--sn-sub-wash), not instead of it.
    const giftOutline = (chatEvents?.event_style ?? 'cards') === 'outline';
    const giftEdgeStyle: React.CSSProperties = giftOutline
      ? ({ '--sn-event-outline': giftEdge } as React.CSSProperties)
      : {
          borderLeftColor: giftEdge ?? undefined,
          borderLeftWidth: '4px',
          borderLeftStyle: 'solid',
          paddingLeft: `${Math.max(0, eventPad.padX - 4)}px`,
        };
    const giftFrame: React.CSSProperties = giftEdge
      ? {
          ...({ '--flash-accent-color': giftEdge } as React.CSSProperties),
          ...giftEdgeStyle,
          ...(giftHold ? { backgroundImage: `${giftHold}, var(--sn-sub-wash, none)` } : {}),
        }
      : {};
    const giftFlash = giftEdge && chatDesign?.mention_animation !== false ? ' animate-mention-flash' : '';

    return (
      // A gift to you drops the Shared Chat partner edge, as a mention row
      // does (one stripe, not two); the partner's face still marks the card.
      <div
        key={messageId}
        className={`border-t border-borderSubtle ${eventCardClass('subscription-gradient')}${giftEdge ? '' : sharedCardClass}${giftFlash}`}
        style={{
          ...eventCardStyle,
          ...sharedCardVars,
          paddingLeft: `${eventPad.padX}px`,
          paddingRight: `${eventPad.padX}px`,
          paddingTop: `${eventPad.padY}px`,
          paddingBottom: `${eventPad.padY}px`,
          ...giftFrame,
        }}
      >
        <div className="flex items-center gap-2.5">
          <div className="flex-shrink-0">
            {/* Prime logo for Prime subs, Twitch's gift for other subs */}
            {msgParamSubPlan === 'Prime' ? (
              <svg className="w-5 h-5 text-info" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" clipRule="evenodd" d="M18 5v8a2 2 0 0 1-2 2H4a2.002 2.002 0 0 1-2-2V5l4 3 4-4 4 4 4-3z" />
              </svg>
            ) : (
              <SubGiftIcon />
            )}
          </div>
          <div
            className="flex-1 min-w-0 flex flex-col leading-relaxed"
            style={{ fontSize: `${chatDesign?.font_size ?? 14}px` }}
          >
            <p className="text-textPrimary font-semibold leading-relaxed">
              {sourceMarkEl}
              {sharedCardFaceEl}
              {parseSystemMessageWithClickableNames(displayMessage)}
            </p>
            {(subMsgId === 'submysterygift' || subMsgId === 'anonsubmysterygift') && giftRecipients.length > 0 && (() => {
              const showAllRecipients = expandGiftSubRecipients || giftRecipientsExpanded;
              const { visible, hiddenCount } = selectVisibleGiftRecipients(giftRecipients, {
                showAll: showAllRecipients,
                cap: DEFAULT_GIFT_RECIPIENT_CAP,
                viewer: currentUser,
              });
              return (
                <div className="text-textSecondary text-xs mt-1 leading-relaxed break-words">
                  <span className="mr-1">
                    {giftExpected
                      ? t('chat-message-gifted-of', { shown: giftRecipients.length, expected: giftExpected })
                      : t('chat-message-gifted-to')}
                  </span>
                  {visible.map((r, i, arr) => {
                    const isSelf = isSelfGiftRecipient(r, currentUser);
                    return (
                      <span key={r.userId}>
                        {isSelf ? (
                          <span
                            data-gift-recipient-self=""
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 mx-0.5 rounded-md bg-accent/20 ring-1 ring-inset ring-accent/55 font-semibold align-baseline"
                          >
                            <UsernameWithCosmetics username={r.userName} userIdProp={r.userId} displayName={r.displayName} userOverrides={userOverrides} paintShadowMode={paintShadowMode} onUsernameClick={onUsernameClick} rank={badgeRank} />
                            <span className="text-[10px] font-bold uppercase tracking-wide text-accent-on-surface">{t('chat-message-you')}</span>
                          </span>
                        ) : (
                          <UsernameWithCosmetics username={r.userName} userIdProp={r.userId} displayName={r.displayName} userOverrides={userOverrides} paintShadowMode={paintShadowMode} onUsernameClick={onUsernameClick} rank={badgeRank} />
                        )}
                        {i < arr.length - 1 ? <span>, </span> : null}
                      </span>
                    );
                  })}
                  {hiddenCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setGiftRecipientsExpanded(true)}
                      className="ml-1 text-accent-on-surface hover:underline cursor-pointer"
                    >
                      {t('chat-message-gifted-more', { count: hiddenCount })}
                    </button>
                  )}
                  {!expandGiftSubRecipients && giftRecipientsExpanded && giftRecipients.length > DEFAULT_GIFT_RECIPIENT_CAP && (
                    <button
                      type="button"
                      onClick={() => setGiftRecipientsExpanded(false)}
                      className="ml-1.5 text-textMuted hover:text-textPrimary hover:underline cursor-pointer"
                    >
                      {t('chat-message-show-less')}
                    </button>
                  )}
                </div>
              );
            })()}
            {parsed.content && (
              <p className="text-textSecondary mt-1 leading-relaxed break-words">
                {renderContent(contentWithEmotes)}
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Raids arrive as a USERNOTICE with no body, so the plain row would show the
  // raider's name and nothing else. The card says who raided and with how many.
  if (msgId === 'raid' || sourceMsgId === 'raid') {
    const messageId = parsed.tags.get('id') || `raid-${parsed.username}-${parsed.tags.get('tmi-sent-ts') ?? ''}`;
    const displayName = parsed.displayName || parsed.tags.get('display-name') || parsed.username;
    const raidViewers = parseInt(parsed.tags.get('msg-param-viewerCount') || '', 10);
    const raidTemplate = eventTemplateFor('raid');

    const renderBadges = () => {
      const senderUserId = senderMemberId;
      const isSN = isSNSender;

      if (visibleBadges.length === 0 && !seventvBadge && thirdPartyBadges.length === 0 && !isSN) return null;

      return (
        <span className="sn-badge-strip mr-1.5">
          <ChatBadgeIcons
            twitchBadges={visibleBadges}
            seventvBadge={seventvBadge}
            thirdPartyBadges={thirdPartyBadges}
            streamNookMemberId={isSN && snBadgeShown ? senderUserId : null}
            onBadgeClick={onBadgeClick}
            foldLimit={foldLimit}
            keyPrefix="ev4"
            rank={badgeRank}
          />
        </span>
      );
    };

    const eventPad = calculateChatRowPadding(chatDesign?.message_spacing ?? 8, chatDesign?.padding_style);

    return (
      <div
        key={messageId}
        className={`border-t border-borderSubtle ${eventCardClass('raid-gradient')}${sharedCardClass}`}
        style={{
          ...eventCardStyle,
          ...sharedCardVars,
          paddingLeft: `${eventPad.padX}px`,
          paddingRight: `${eventPad.padX}px`,
          paddingTop: `${eventPad.padY}px`,
          paddingBottom: `${eventPad.padY}px`,
        }}
      >
        <div className="flex items-center gap-2.5">
          <div className="flex-shrink-0">
            <svg className="w-5 h-5 text-highlight-red" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path d="M7 6a3 3 0 1 1 6 0 3 3 0 0 1-6 0ZM3.5 8.5a2 2 0 1 1 4 0 2 2 0 0 1-4 0ZM12.5 8.5a2 2 0 1 1 4 0 2 2 0 0 1-4 0ZM5 15a5 5 0 0 1 10 0v2H5v-2ZM1 16a3.5 3.5 0 0 1 3.6-3.5A6.5 6.5 0 0 0 3.5 15v2H1v-1ZM19 16a3.5 3.5 0 0 0-3.6-3.5 6.5 6.5 0 0 1 1.1 2.5v2H19v-1Z" />
            </svg>
          </div>
          <div
            className="flex-1 min-w-0 flex flex-col leading-relaxed"
            style={{ fontSize: `${chatDesign?.font_size ?? 14}px` }}
          >
            <p className="text-textPrimary font-semibold leading-relaxed">
              {sourceMarkEl}
              {sharedCardFaceEl}
              {raidTemplate ? (
                <span className="text-highlight-red font-bold">{raidTemplate}</span>
              ) : (
                <>
                  {renderBadges()}
                  <Rich
                    id={Number.isFinite(raidViewers) ? 'chat-message-raiding-with' : 'chat-message-raiding'}
                    args={{
                      count: Number.isFinite(raidViewers) ? raidViewers : 0,
                      shown: Number.isFinite(raidViewers) ? fmt.number(raidViewers) : '',
                    }}
                    tags={{
                      name: () => (
                        <Tooltip content={t('chat-message-click-profile')} side="top">
                          <span
                            className="font-bold cursor-pointer hover:underline"
                            style={usernameStyle}
                            onClick={(e) => {
                              if (clickUserId && onUsernameClick) {
                                onUsernameClick(clickUserId, parsed.username, displayName, parsed.color, parsed.badges, e, clickProvider);
                              }
                            }}
                          >
                            <bdi>{effectiveDisplayName || displayName}</bdi>
                          </span>
                        </Tooltip>
                      ),
                      raid: (content) => <span className="text-highlight-red font-bold">{content}</span>,
                    }}
                  />
                </>
              )}
            </p>
            {parsed.content && (
              <p className="text-textSecondary mt-1 leading-relaxed break-words">
                {renderContent(contentWithEmotes)}
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (isSystemMessage) {
    const eventPad = calculateChatRowPadding(chatDesign?.message_spacing ?? 8, chatDesign?.padding_style);
    const messageId = parsed.tags.get('id') || `system-${parsed.tags.get('tmi-sent-ts') ?? parsed.content.slice(0, 40)}`;
    
    return (
      <div 
        key={messageId} 
        className="border-y border-warning/20 bg-warning/10 mb-[1px]"
        style={{
          paddingLeft: `${eventPad.padX}px`,
          paddingRight: `${eventPad.padX}px`,
          paddingTop: `${eventPad.padY}px`,
          paddingBottom: `${eventPad.padY}px`,
        }}
      >
        <div className="flex items-center gap-2">
          <div className="flex-shrink-0">
            <svg className="w-4 h-4 text-warning/80" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-warning font-medium text-xs leading-relaxed">
              {sourceMarkEl}
              {renderContent(contentWithEmotes)}
            </p>
          </div>
        </div>
        {typeof message !== 'string' && message.songCard && (
          <div className="mt-1.5 ml-6">
            <SongCard card={message.songCard} />
          </div>
        )}
      </div>
    );
  }


  // Spacing between messages is handled via py classes, so the container padding stays consistent.
  const deletedStyle = chatDesign?.deleted_message_style ?? DEFAULT_DELETED_STYLE;
  const messageSpacing = chatDesign?.message_spacing ?? 8;
  const rowPad = calculateChatRowPadding(messageSpacing, chatDesign?.padding_style);
  const messageStyle: React.CSSProperties = {
    paddingLeft: `${rowPad.padX}px`,
    paddingRight: `${rowPad.padX}px`,
    paddingTop: `${rowPad.padY}px`,
    paddingBottom: `${rowPad.padY}px`,
  };
  // The thread rail sits in the row's left gutter and hooks into the name.
  const railLeft = Math.max(2, rowPad.padX - 8) - rowPad.padX;
  const railWidth = Math.max(3, -railLeft - 3);
  const threadLineMid = Math.round(((chatDesign?.font_size ?? 14) * 1.625) / 2);

  // Giant emote pluck for the main render path (the cheer branch above
  // computes its own).
  const giantPluck =
    isGigantifiedEmote && chatDesign?.giant_emotes !== false
      ? pluckGiantEmote(displaySegments)
      : null;

  const canTranslate =
    !IS_MOBILE &&
    !pinned &&
    Boolean(onMessageCopy || onUsernameRightClick) &&
    showTranslateButton &&
    hasTranslatableText &&
    !!translationKey;

  const isTranslatedForTarget =
    translation?.status === 'translated' &&
    translation.requestedTarget === translationTargetLang;
  const translateActionLabel = isTranslatedForTarget
    ? translation.showOriginal
      ? t('chat-dock-show-translation')
      : t('chat-dock-show-original')
    : t('chat-dock-translate');
  const askForTranslation = () => {
    if (!translationKey) return;
    const line = {
      id: translationKey,
      text_spans: translatableTextSpans,
      channel: (typeof message === 'string' ? null : message.channel) ?? '',
    };
    const { translateMessage } = useChatTranslationStore.getState();
    void translateMessage(line, translationTargetLang).then(() => {
      const done = useChatTranslationStore.getState().entries.get(line.id);
      if (done?.status === 'translated' && !IS_MOBILE) noteTranslatedByHand(line.channel);
    });
  };

  const translationBadge =
    translationKey && translation ? (
      <TranslationMark
        id={translationKey}
        entry={translation}
        unmarked={!translation.manual && !pinned && showTranslateButton}
        onRetry={askForTranslation}
      />
    ) : null;
  const translatingClass = !translation?.manual
    ? undefined
    : translation.status === 'loading'
      ? 'sn-translating'
      : translation.status === 'translated'
        ? 'sn-translated'
        : undefined;

  // Determine animation class and border color. Mentions/replies to you take
  // precedence over phrase/built-in highlights. The flash is gated on the
  // mention_animation toggle, but the chosen color always paints the left
  // border so it still shows when the flash is off.
  let animationClass = '';
  let borderLeftColor = '';
  const flashOn = chatDesign?.mention_animation !== false;

  if (isMentioned) {
    borderLeftColor = chatDesign?.mention_color ?? '#ff4444';
    if (flashOn) animationClass = 'animate-mention-flash';
  } else if (isReplyToMe) {
    borderLeftColor = chatDesign?.reply_color ?? '#ff6b6b';
    if (flashOn) animationClass = 'animate-reply-flash';
  } else if (phraseMatch) {
    animationClass = 'animate-phrase-highlight';
    borderLeftColor = phraseMatch.color;
  } else if (isHighlighted) {
    animationClass = 'animate-highlight-flash';
  }
  // A pin is on screen for a while and never flashes.
  if (pinned) animationClass = '';

  // Alternating row backgrounds are the row's data-stripe, fixed per message by
  // ChatMessageList (utils/chatStripes), so they cost no re-render here.

  // Divider anchored to the TOP of each message instead of the bottom. That
  // way the very last visible message has no line at its bottom edge, so
  // when a new message arrives, the "absolute bottom" of the chat has no
  // 1px line that needs to move with the layout. Removes a tiny vertical
  // shimmer at the bottom edge.
  // A pinned row draws no divider of its own: the pins block draws one per row, the width of
  // its card and never above the first row, so the lines meet both edges evenly.
  const borderClass = !pinned && chatDesign?.show_dividers !== false ? 'border-t border-borderSubtle' : '';

  // StreamNook badge: regular-message render path (the 5th badge render site).
  // Bits, donation, watchstreak, and subscription messages each have their own
  // renderBadges() helper above; everything else (regular text, replies, actions,
  // mentions, and the user's own outgoing messages) flows through the JSX below.
  const senderUserId = senderMemberId;
  const isSN = isSNSender;
  const senderMemberNumber = isSN ? getStreamNookUserNumber(senderMemberId) : null;

  // Global highlight appearance — applies to BOTH built-in event highlights
  // and the phrase/user/badge match (phraseMatch). Defaults preserve prior
  // visual: standard display style with ~20% opacity background.
  const appearance = chatHighlights?.appearance;
  const displayStyle = appearance?.display_style ?? 'standard';
  const tintOpacityPct = Math.max(0, Math.min(100, appearance?.opacity ?? 20));
  // Hex alpha 00-ff. 20% → 0x33, 100% → 0xff, 0% → 0x00.
  const tintAlphaHex = Math.round((tintOpacityPct / 100) * 255)
    .toString(16)
    .padStart(2, '0');
  const showHighlightBg = displayStyle === 'standard' || displayStyle === 'solid';
  const showHighlightBorder = displayStyle !== 'none';
  const mentionFillStyle: 'wash' | 'solid' =
    chatDesign?.mention_fill_style === 'solid' || displayStyle === 'solid' ? 'solid' : 'wash';
  // Keep tinted: a mention or reply to you holds its color while on screen,
  // and so does a phrase/user/badge match whose rule asks for it (or whenever
  // Highlight Appearance is set to Full fill, SN-789).
  const mentionHoldBg =
    (isMentioned || isReplyToMe) && chatDesign?.mention_hold === true && borderLeftColor
      ? mentionHoldBackground(borderLeftColor, tintOpacityPct, mentionFillStyle)
      : phraseMatch && (phraseMatch.hold || displayStyle === 'solid') && !isMentioned && !isReplyToMe
        ? mentionHoldBackground(phraseMatch.color, tintOpacityPct, displayStyle === 'solid' ? 'solid' : 'wash')
        : undefined;

  // Compose built-in event tint styles inline. The configurable color drives
  // either a uniform dimmed fill (SN-789) or a left-to-right wash (alpha
  // controlled by tintOpacityPct). Phrase/mention/reply flash still take
  // precedence on the left border (their borderLeftColor overrides below).
  // First-time rows can wear a ring instead of the wash, and a one-shot glint.
  const ftRule = builtInHighlights?.first_time_chatter;
  const ftRing = builtInKind === 'first_time' && ftRule?.style === 'ring' && !!builtInEventColor;
  const ftSolid = builtInKind === 'first_time' && ftRule?.style === 'solid';
  const ftAnim = builtInKind === 'first_time' && ftRule?.animation && ftRule.animation !== 'none' ? ftRule.animation : null;
  const ftClass = `${ftRing ? ` sn-ft-ring${ftRule?.fill ? ' sn-ft-fill' : ''}` : ''}${
    ftAnim ? ` ${ftRing ? 'sn-ft-anim-ring' : 'sn-ft-anim-bar'} sn-ft-t-${ftAnim}${ftRule?.animate_repeat ? ' sn-ft-loop' : ''}` : ''
  }`;
  const builtInEventBg =
    builtInEventColor && showHighlightBg && !ftRing
      ? ftSolid || displayStyle === 'solid'
        ? mentionHoldBackground(builtInEventColor, tintOpacityPct, 'solid')
        : `linear-gradient(to right, ${builtInEventColor}${tintAlphaHex}, ${builtInEventColor}${Math.round(
            (tintOpacityPct / 100) * 128,
          )
            .toString(16)
            .padStart(2, '0')}, transparent)`
      : undefined;
  // The row draws its own left border (a mention, a reply to the viewer, a
  // highlight phrase, an announcement or another built-in event). The partner
  // edge then stands down, or the two would sit side by side as a double
  // stripe; the partner's face still marks the row.
  const ownLeftBorder =
    isMentioned || isReplyToMe || ((!!phraseMatch || (!!builtInEventColor && !ftRing)) && showHighlightBorder);
  const tierKey = streamnookTierKey(parsed.metadata?.streamnook_tier?.tier);
  const showTierHighlight =
    Boolean(tierKey) &&
    chatHighlights?.streamnook_tier_highlights === true &&
    snBadgeShown &&
    !isMentioned &&
    !isReplyToMe &&
    !phraseMatch &&
    !isHighlighted &&
    !builtInEventColor &&
    !isRedemption &&
    !isFromSharedChat;
  const tierColor = showTierHighlight && tierKey ? streamnookTierColor(tierKey, sourceDark) : null;
  const showTierBorder = Boolean(tierColor) && showHighlightBorder && !cologne?.frame;
  const showTierBg = Boolean(tierColor) && showHighlightBg && !cologne && !atmosphere;
  const tierBg =
    showTierBg && tierColor
      ? streamnookTierWash(tierColor, displayStyle, tintOpacityPct, sourceDark)
      : undefined;

  // The left edge (slider or line buttons) acts on a chatter this viewer can
  // act on: not the viewer, not the channel's owner and, unless the viewer
  // owns the channel, not another moderator (Twitch refuses mod-on-mod
  // actions). Line buttons take the edge while they are on, so the slider
  // grip is not drawn then.
  const sliderTargetId = parsed.provider && parsed.provider !== 'twitch' ? providerUserId : parsed.tags.get('user-id');
  const viewerOwnsChannel = !!broadcasterId && currentUser?.user_id === broadcasterId;
  const canActOnChatter =
    canModerateThisRow &&
    !!broadcasterId &&
    !!sliderTargetId &&
    !isOwnMessage &&
    sliderTargetId !== broadcasterId &&
    (viewerOwnsChannel || !/(?:^|,)moderator\//.test(parsed.tags.get('badges') ?? ''));
  const lineButtonsOn = chatDesign?.mod_line_buttons === true;
  const showModLine = canActOnChatter && lineButtonsOn && !!modLine?.length && !!thisMessageId;
  const showModSlider = canActOnChatter && !lineButtonsOn && chatDesign?.mod_slider !== false;
  // A moderator's own Twitch message: the slider with Delete alone, the one
  // thing Twitch lets a moderator do to their own line. Not the channel
  // owner's own messages, which Twitch refuses to delete at all.
  const showOwnDeleteSlider =
    canModerateThisRow &&
    isOwnMessage &&
    !viewerOwnsChannel &&
    (!parsed.provider || parsed.provider === 'twitch') &&
    !!broadcasterId &&
    // A line just sent shows under a local id until Twitch's echo gives it the
    // real one (irc_service), and only the real one can be deleted.
    !!thisMessageId &&
    !thisMessageId.startsWith('local-') &&
    !lineButtonsOn &&
    chatDesign?.mod_slider !== false;

  // Right-click anywhere on a message replies to it, as on the name. A part
  // that handled the click itself keeps it (the name; an emote, which goes
  // into the composer), links and buttons keep the plain no-menu default, and
  // a text selection touching this row falls through to the Copy menu.
  // The hover dock's Reply starts the same reply a right click does.
  const canReply = !!onUsernameRightClick && !!parsed.tags.get('id');
  const showNonModDockButtons = !timeoutLengthsOpen;
  const hasVisibleNonModDockButtons =
    showNonModDockButtons &&
    Boolean(
      onMessageCopy ||
        canReply ||
        canTranslate ||
        (showInlinePin && broadcasterId && thisMessageId && parsed.provider === 'twitch'),
    );
  const handleRowContextMenu = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.defaultPrevented || !onUsernameRightClick) return;
    const messageId = parsed.tags.get('id');
    if (!messageId) return;
    if ((e.target as HTMLElement).closest('a, button, input, textarea')) return;
    if (hasSelectionOver(e.currentTarget)) return;
    e.preventDefault();
    e.stopPropagation();
    onUsernameRightClick(messageId, parsed.username);
  };

  return (
    <div
      className={`group relative isolate hover:bg-glass transition-colors ${borderClass} ${animationClass
        }${ftClass} ${isRedemption ? redemptionRowClass(chatEvents) : ''
        } ${isFromSharedChat && !ownLeftBorder ? 'sn-shared-row' : ''
        } ${moderationContext && deletedRowDimmed(deletedStyle) ? 'opacity-50' : ''}`}
      style={{
        ...messageStyle,
        ...(showTierBorder && !ownLeftBorder ? { paddingLeft: `${Math.max(0, rowPad.padX - 2)}px` } : {}),
        // A partner row's channel color (sn-shared-row's edge and wash).
        ...(isFromSharedChat && sharedSource ? ({ '--sn-src': sharedSource.color } as React.CSSProperties) : {}),
        // The viewer's own tint for channel points rows (redemptionRowClass).
        ...(isRedemption ? redemptionRowStyle(chatEvents) : {}),
        ...(mentionHoldBg ?? builtInEventBg ?? tierBg ? { backgroundImage: mentionHoldBg ?? builtInEventBg ?? tierBg } : {}),
        ...(ftRing ? ({ '--sn-ft-color': builtInEventColor } as React.CSSProperties) : {}),
        borderLeftColor: (isMentioned || isReplyToMe)
          ? borderLeftColor
          : phraseMatch && showHighlightBorder
            ? phraseMatch.color
            : builtInEventColor && showHighlightBorder && !ftRing
              ? builtInEventColor
              : showTierBorder && tierColor
                ? tierColor
                : undefined,
        borderLeftWidth: ownLeftBorder ? '4px' : showTierBorder ? '2px' : undefined,
        borderLeftStyle:
          ((((builtInEventColor && !ftRing) || phraseMatch) && showHighlightBorder && !(isMentioned || isReplyToMe)) ||
            showTierBorder)
            ? 'solid'
            : undefined,
        ...(phraseMatch
          ? ({ '--phrase-flash-color': phraseMatch.color } as React.CSSProperties)
          : {}),
        ...((isMentioned || isReplyToMe) && borderLeftColor
          ? ({ '--flash-accent-color': borderLeftColor } as React.CSSProperties)
          : {}),
        // The Cologne frame needs horizontal room + a minimum height so the gold
        // border is never cut off on a single-line message; the background-only
        // and coin variants need no special padding.
        ...(cologne?.frame
          ? { paddingLeft: 18, paddingRight: 18, paddingTop: 7, paddingBottom: 7, minHeight: 36 }
          : {}),
        ...(lightsParent && quotedInk ? ({ '--sn-lit': quotedInk } as React.CSSProperties) : {}),
      }}
      onContextMenu={handleRowContextMenu}
      onPointerEnter={
        animateEmotes === 'hover'
          ? (e) => {
              if (e.pointerType !== 'touch') setRowHovering(true);
            }
          : undefined
      }
      // The hover dock and the slider mount on a real move over the row or a
      // touch on it. A row that slides under a still pointer gets a
      // pointerenter with neither, and mounted them for good on every row
      // that passed under a resting mouse. A reply lights the message it
      // answers on that same real move, never on a row sliding by.
      onPointerMove={
        hoverArmed && !lightsParent
          ? undefined
          : (e) => {
              if (!hoverArmed) setHoverArmed(true);
              if (lightsParent && !parentLitRef.current && e.pointerType !== 'touch' && replyInfo) {
                parentLitRef.current = true;
                lightAnsweredRow(e.currentTarget, replyInfo.parentMsgId, quotedInk);
              }
            }
      }
      onPointerDown={hoverArmed ? undefined : () => setHoverArmed(true)}
      onPointerLeave={
        animateEmotes === 'hover' || timeoutLengthsOpen || lightsParent
          ? () => {
              setRowHovering(false);
              setTimeoutLengthsOpen(false);
              if (parentLitRef.current) {
                parentLitRef.current = false;
                clearAnsweredRow();
              }
            }
          : undefined
      }
    >
      {/* Atmosphere wash: the same animated aurora as the member's profile
          backdrop, masked to fade out before the text so it stays readable. */}
      {cologne && cologneAtm ? (
        <MajorCologneChrome
          textureUrl={cologneAtm.chromeTexture ?? ''}
          coinUrl={cologneAtm.chromeCoin}
          frameUrl={cologneAtm.chromeFrame}
          coin={cologne.coin}
          frame={cologne.frame}
        />
      ) : atmosphere ? (
        <AtmosphereBackground atm={atmosphere} variant="chat" />
      ) : null}

      {/* The slider, on the row's left edge (ModSlider). Mounted once the row
          is hovered, so idle rows carry none of it. */}
      {hoverArmed && showModSlider && (
        <ModSlider provider={parsed.provider ?? 'twitch'} target={modTarget()} messageId={thisMessageId} />
      )}
      {hoverArmed && showOwnDeleteSlider && (
        <ModSlider provider="twitch" target={modTarget()} messageId={thisMessageId} deleteOnly />
      )}

      {/* Built-in event label (first-time chatter, returning, self, raid) */}
      {builtInEventLabel && (
        <div className="flex items-center justify-end gap-1.5">
          <span
            className="text-xs font-normal"
            style={{ color: adjustNameColor(builtInEventColor) }}
          >
            {builtInEventLabel}
          </span>
        </div>
      )}
      {/* Channel points redemption indicator (highlight, gigantify, animate, skip-subs-mode, custom reward) */}
      {redemptionLabel && !isRewardEventRow && (
        <RedemptionLabel label={redemptionLabel}>
          {redeemedTitle && redeemedCost && (
            <span className="sn-redeem-ink inline-flex flex-shrink-0 items-center gap-0.5 text-xs font-medium tabular-nums opacity-80">
              {redemptionPointsIcon ? (
                <img
                  src={redemptionPointsIcon}
                  alt=""
                  className="w-3 h-3 inline-block rounded-full object-cover"
                  onError={(e) => { e.currentTarget.style.display = 'none'; }}
                />
              ) : (
                <ChannelPointsIcon size={12} />
              )}
              {fmt.number(Number(redeemedCost))}
            </span>
          )}
        </RedemptionLabel>
      )}
      {parsed.replyInfo && replyStyle === 'full' && !threadJoined && (
          <Tooltip
            side="top"
            slot="card"
            requirePointerMove
            suppressPointerFocus
            describe
            content={replyHoverContent}
          >
          <div
            role="button"
            tabIndex={0}
            aria-label={t('chat-reply-open', { name: quotedName })}
            className={`sn-reply-quote relative cursor-pointer${replyArrives ? ' sn-arrive' : ''}`}
            // This line owns its own tap: `data-no-drag` marks it as a control the
            // phone's row gestures leave alone (the repo's convention, see the
            // mod-drag handles below and StyledChatName); inert on desktop.
            data-no-drag="true"
            onClick={openRepliedMessage}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                openRepliedMessage();
              }
            }}
            style={{
              paddingLeft: 27,
              // Scaled with the chat font (~85% of it) instead of a fixed size.
              fontSize: `${Math.round((chatDesign?.font_size ?? 14) * 0.85)}px`,
              lineHeight: 1.45,
              marginBottom: 1,
            }}
          >
            <span aria-hidden className="sn-elbow" />
            <div className="sn-reply-quote-text flex min-w-0 items-baseline gap-[5px] overflow-hidden whitespace-nowrap">
              <span
                className={`shrink-0 font-semibold${isReplyToMe ? ' sn-you' : ''}`}
                style={{ color: quotedInk ?? 'var(--color-text-secondary)' }}
              >
                <bdi>{quotedName}</bdi>
              </span>
              <span className={`sn-reply-body min-w-0 text-textSecondary transition-colors${thread?.parentGone && isModerator ? ' line-through decoration-textMuted/70' : ''}`}>
                {thread?.parentGone && !isModerator ? parentGoneNote : (
                <bdi>{replyPreviewSegments
                  ? groupSegments(replyPreviewSegments).map((item, i) => {
                      if (Array.isArray(item)) {
                        const aggFlags = item
                          .slice(1)
                          .reduce((acc, seg) => (memberContributes(seg) ? acc | (seg.modifierFlags ?? 0) : acc), 0);
                        const effectBits = aggFlags & ~MOD_NON_EFFECT_BITS;
                        const rpBlurredStackKeys = item
                          .map((seg, innerIndex) => {
                            const hiddenModifier =
                              innerIndex > 0 &&
                              memberContributes(seg) &&
                              ((seg.modifierFlags ?? 0) & MOD_HIDDEN) !== 0;
                            if (hiddenModifier) return null;
                            return blurUnlisted7tv &&
                              seg.type === 'emote' &&
                              Boolean(seg.emoteUrl || seg.emojiUrl) &&
                              Boolean(seg.isUnlisted) &&
                              !revealedUnlistedKeys.has(unlistedId(seg))
                              ? unlistedId(seg)
                              : null;
                          })
                          .filter((k): k is string => k !== null);
                        const gridSpan = (
                          <span
                            key={effectBits ? undefined : `rp-g-${i}`}
                            className={`inline-grid items-center justify-items-center ${effectBits ? '' : 'align-middle mx-px'}${rpBlurredStackKeys.length > 0 ? ' cursor-pointer' : ''}`}
                            onClick={
                              rpBlurredStackKeys.length > 0
                                ? (e) => {
                                    e.stopPropagation();
                                    revealUnlisted(rpBlurredStackKeys);
                                  }
                                : undefined
                            }
                          >
                            {item.map((seg, innerIndex) => {
                              const hiddenModifier =
                                innerIndex > 0 &&
                                memberContributes(seg) &&
                                ((seg.modifierFlags ?? 0) & MOD_HIDDEN) !== 0;
                              if (hiddenModifier) return null;
                              if ((seg.type === 'emote' || seg.type === 'emoji') && (seg.emoteUrl || seg.emojiUrl)) {
                                const rpKey = `rp-${i}-${innerIndex}`;
                                const rpBlurred =
                                  blurUnlisted7tv &&
                                  seg.type === 'emote' &&
                                  Boolean(seg.isUnlisted) &&
                                  !revealedUnlistedKeys.has(unlistedId(seg));
                                if (rpBlurred) {
                                  return (
                                    <span
                                      key={rpKey}
                                      role="button"
                                      tabIndex={0}
                                      data-unlisted-blurred="true"
                                      aria-label={t('chat-message-reveal-unlisted', { name: seg.content })}
                                      className="inline-flex items-center justify-center overflow-hidden rounded ring-1 ring-textPrimary/15 cursor-pointer"
                                      style={{ gridArea: '1/1' }}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        revealUnlisted(rpBlurredStackKeys);
                                      }}
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter' || e.key === ' ') {
                                          e.preventDefault();
                                          e.stopPropagation();
                                          revealUnlisted(rpBlurredStackKeys);
                                        }
                                      }}
                                    >
                                      <img
                                        src={seg.emoteUrl || seg.emojiUrl}
                                        alt={seg.content}
                                        className="inline-block"
                                        style={{ height: '1.35em', filter: 'blur(5px)', transform: 'scale(1.08)' }}
                                      />
                                    </span>
                                  );
                                }
                                return (
                                  <img
                                    key={rpKey}
                                    src={seg.emoteUrl || seg.emojiUrl}
                                    alt={seg.content}
                                    className="inline-block"
                                    style={{ height: '1.35em', gridArea: '1/1' }}
                                  />
                                );
                              }
                              return (
                                <span key={`rp-${i}-${innerIndex}`} style={{ gridArea: '1/1' }}>
                                  {seg.content}
                                </span>
                              );
                            })}
                          </span>
                        );
                        return effectBits
                          ? wrapWithEmoteEffects(gridSpan, effectBits, `rp-g-${i}`, i > 0)
                          : gridSpan;
                      }
                      if ((item.type === 'emote' || item.type === 'emoji') && (item.emoteUrl || item.emojiUrl)) {
                        const rpKey = `rp-${i}`;
                        const rpBlurred =
                          blurUnlisted7tv &&
                          item.type === 'emote' &&
                          Boolean(item.isUnlisted) &&
                          !revealedUnlistedKeys.has(unlistedId(item));
                        if (rpBlurred) {
                          return (
                            <span
                              key={rpKey}
                              role="button"
                              tabIndex={0}
                              data-unlisted-blurred="true"
                              aria-label={t('chat-message-reveal-unlisted', { name: item.content })}
                              className="inline-flex items-center justify-center overflow-hidden rounded ring-1 ring-textPrimary/15 cursor-pointer align-middle mx-px"
                              onClick={(e) => {
                                e.stopPropagation();
                                revealUnlisted([unlistedId(item)]);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  revealUnlisted([unlistedId(item)]);
                                }
                              }}
                            >
                              <img
                                src={item.emoteUrl || item.emojiUrl}
                                alt={item.content}
                                className="inline-block"
                                style={{ height: '1.35em', filter: 'blur(5px)', transform: 'scale(1.08)' }}
                              />
                            </span>
                          );
                        }
                        return (
                          <img
                            key={rpKey}
                            src={item.emoteUrl || item.emojiUrl}
                            alt={item.content}
                            className="inline-block align-middle mx-px"
                            style={{ height: '1.35em' }}
                          />
                        );
                      }
                      return item.content;
                    })
                  : parsed.replyInfo.parentMsgBody}</bdi>
                )}
              </span>
            </div>
          </div>
          </Tooltip>
      )}

      <div className={threadJoined || threadDown ? 'relative' : undefined}>
        {threadDown && (
          <span
            aria-hidden
            className="sn-thread-rail sn-thread-down"
            style={{ left: railLeft, width: railWidth, top: threadLineMid, bottom: -rowPad.padY }}
          />
        )}
        {threadJoined && (
          <span
            aria-hidden
            className={`sn-thread-rail sn-thread-up${replyArrives ? ' sn-arrive' : ''}`}
            style={{ left: railLeft, width: railWidth, top: -rowPad.padY, height: rowPad.padY + threadLineMid + 1 }}
          />
        )}
        {/* Badges and Message content - inline flow so wrapped text starts at left edge.
            When the atmosphere asks for frost (chatFrost) this is one frosted
            block hugging the timestamp + badges + name + message, so the
            text/badges stay readable over a busy wash. */}
        {/* The row carries the chat font size so badges, name and text are all
            measured against the same line: the badge group centres on it and the
            text sits on its baseline, so a tall emote grows the line without
            moving the name away from the badges. */}
        <div
          className={atmosphereFrost ? `inline-block max-w-full -ml-1.5 -my-0.5 rounded-md px-1.5 py-0.5 ${frostClass}` : 'min-w-0'}
          style={{
            fontSize: `${chatDesign?.font_size ?? 14}px`,
            lineHeight: 1.625,
            // A pin holds to two lines.
            ...(pinned ? PINNED_CLAMP_STYLE : {}),
          }}
        >
          {/* The time leads the row's inline flow, on the text's baseline, so
              wrapped text still starts at the left edge; "own_line" gives it a
              line of its own above the message. Left selectable so a copied
              line keeps its time. */}
          {formattedTimestamp && (
            <span
              className={`text-textMuted tabular-nums whitespace-nowrap${timestampOwnLine ? ' block' : ''}`}
              style={timestampOwnLine ? OWN_LINE_TIME_STYLE : INLINE_TIME_STYLE}
            >
              {formattedTimestamp}
            </span>
          )}
          {/* Where this row came from, when it is not the platform being watched.
              Right after the time, ahead of the avatar and every badge, because it answers
              "which community is this" before anything about who they are in
              it — and because a mark that has to be hunted for between badges
              is not doing its one job. Small on purpose: it is a marker, not a
              badge, and most rows in a merged feed do not carry one at all. */}
          {/* Line buttons lead even that: a moderator's tool, in the same spot
              on every line they can act on. */}
          {showModLine && thisMessageId && <ModLineButtons target={modTarget()} messageId={thisMessageId} />}
          {sourceMarkEl ?? (showPlatformMark && (
            <ProviderLogo
              provider={rowSourceProvider}
              size={Math.round((chatDesign?.font_size ?? 14) * 0.85)}
              className="mr-1 inline-block align-middle"
            />
          ))}
          {/* YouTube / TikTok native inline avatar — leads the row (before badges)
              so it shows even for chatters with no badges. The picture rides every
              message (those adapters stamp it onto the `avatar` tag). */}
          {chatDesign?.show_avatars !== false && (parsed.provider === 'youtube' || parsed.provider === 'tiktok') && parsed.tags.get('avatar') && (
            // A 7TV picture (YouTube chatters can link one) draws as a still
            // here under On hover, since a chat row is the densest list there
            // is; Always moves it while the row is on screen.
            <SevenTvAvatar
              cosmeticsId={cosmeticsKey}
              ask={false}
              animation={stillEmotes ? 'never' : undefined}
              px={Math.round((chatDesign?.font_size ?? 14) * 1.4)}
              src={parsed.tags.get('avatar')}
              alt=""
              className="inline-block rounded-full mr-1.5 align-middle object-cover"
              style={{
                // Scale with the chat font size (≈20px at the 14px default).
                width: Math.round((chatDesign?.font_size ?? 14) * 1.4),
                height: Math.round((chatDesign?.font_size ?? 14) * 1.4),
              }}
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
          )}
          {isSN || sharedFaceEl || visibleBadges.length > 0 || seventvBadge || thirdPartyBadges.length > 0 ? (
            <span
              className="sn-badge-strip mr-1.5"
              // .sn-chat-badge is sized in em: this row must carry the chat
              // font size, as every event layout's badge row already does.
              style={{ fontSize: `${chatDesign?.font_size ?? 14}px` }}
            >
              {/* The partner channel's face leads the row: round, ringed in
                  its own color (sn-shared-face), never one more badge square. */}
              {sharedFaceEl}
              <ChatBadgeIcons
                twitchBadges={visibleBadges}
                seventvBadge={seventvBadge}
                thirdPartyBadges={thirdPartyBadges}
                streamNookMemberId={isSN && snBadgeShown ? senderUserId : null}
                onBadgeClick={onBadgeClick}
                foldLimit={foldLimit}
                keyPrefix="badge"
                rank={badgeRank}
              />
            </span>
          ) : null}

          <span
            className="leading-relaxed"
            style={{
              fontSize: `${chatDesign?.font_size ?? 14}px`,
              fontWeight: chatDesign?.font_weight ?? 400,
            }}
          >
            {isAction ? (
              // ACTION messages: entire content in username color, slanted
              // unless Italic /me messages is off. The text wears the 7TV
              // paint only with Paint /me messages on; otherwise it is the
              // plain name color and the name alone keeps its paint (SN-272).
              <span
                style={{ ...actionTextStyle, fontWeight: chatBodyWeight(chatDesign?.font_weight) }}
                className={`break-words ${chatDesign?.action_italic === false ? '' : 'italic'}`}
              >
                {/* No hover tooltip: a right click anywhere on the message
                    replies, as the row's Reply button says (SN-264). */}
                <span
                    // Keep overflow visible on the outer inline-flex so macOS WebKit
                    // aligns to the text baseline instead of the bottom margin edge
                    // (matching StyledChatName).
                    className="group/chatname cursor-pointer inline-flex items-baseline max-w-full align-baseline"
                    onClick={(e) => {
                      const userId = clickUserId;
                      const displayName = parsed.displayName || parsed.tags.get('display-name') || parsed.username;
                      if (userId && onUsernameClick) {
                        onUsernameClick(
                          userId,
                          parsed.username,
                          displayName,
                          parsed.color,
                          parsed.badges,
                          e,
                          clickProvider
                        );
                      }
                    }}
                    onContextMenu={(e) => {
                      if (hasSelectionOver(e.currentTarget)) return;
                      e.preventDefault();
                      const messageId = parsed.tags.get('id');
                      if (messageId && onUsernameRightClick) {
                        onUsernameRightClick(messageId, parsed.username);
                      }
                    }}
                  >
                    <span
                      style={{ ...(actionTextStyle === usernameStyle ? null : usernameStyle), fontWeight: 700 }}
                      className="min-w-0 whitespace-nowrap [overflow:clip] text-ellipsis group-hover/chatname:underline"
                    >
                      {renderedName}
                    </span>
                    {broadcasterType === 'partner' && (
                      <span className="inline-flex shrink-0 self-center">
                        <svg
                          className="w-3.5 h-3.5 inline-block flex-shrink-0 ml-1"
                          viewBox="0 0 16 16"
                          fill="#9146FF"
                          style={{ verticalAlign: 'middle' }}
                        >
                          <path fillRule="evenodd" d="M12.5 3.5 8 2 3.5 3.5 2 8l1.5 4.5L8 14l4.5-1.5L14 8l-1.5-4.5ZM7 11l4.5-4.5L10 5 7 8 5.5 6.5 4 8l3 3Z" clipRule="evenodd"></path>
                        </svg>
                      </span>
                    )}
                </span>
                {' '}{replyMentionNode}{translatingClass ? <span className={translatingClass}>{giantPluck ? giantPluck.inline : renderContent(displaySegments)}</span> : giantPluck ? giantPluck.inline : renderContent(displaySegments)}{translationBadge}
              </span>
            ) : (
              // Regular messages: username in color, content in default color
              <>
                <StyledChatName
                  name={renderedName}
                  nameTextStyle={usernameStyle}
                  nameStyle={nameStyle}
                  separator={isRewardEventRow ? 'none' : nameSeparator}
                  accentColor={prefixAccentColor}
                  interactive={Boolean(onUsernameClick)}
                  onClick={(e) => {
                    const userId = clickUserId;
                    const displayName = parsed.displayName || parsed.tags.get('display-name') || parsed.username;
                    if (userId && onUsernameClick) {
                      onUsernameClick(
                        userId,
                        parsed.username,
                        displayName,
                        parsed.color,
                        parsed.badges,
                        e,
                          clickProvider
                      );
                    }
                  }}
                  onContextMenu={(e) => {
                    if (hasSelectionOver(e.currentTarget)) return;
                    e.preventDefault();
                    const messageId = parsed.tags.get('id');
                    if (messageId && onUsernameRightClick) {
                      onUsernameRightClick(messageId, parsed.username);
                    }
                  }}
                  badge={broadcasterType === 'partner' ? (
                    <svg
                      className="w-3.5 h-3.5 inline-block flex-shrink-0 ml-1"
                      viewBox="0 0 16 16"
                      fill="#9146FF"
                      style={{ verticalAlign: 'middle' }}
                    >
                      <path fillRule="evenodd" d="M12.5 3.5 8 2 3.5 3.5 2 8l1.5 4.5L8 14l4.5-1.5L14 8l-1.5-4.5ZM7 11l4.5-4.5L10 5 7 8 5.5 6.5 4 8l3 3Z" clipRule="evenodd"></path>
                    </svg>
                  ) : undefined}
                  tooltip={
                    senderMemberNumber !== null ? (
                      <MemberReveal userId={senderMemberId} chatKey={cosmeticsKey} userNumber={senderMemberNumber} />
                    ) : seventvPaint?.name ? (
                      // The paint they wear, by name (SN-264). No paint, no card.
                      <PaintNameTip
                        paint={seventvPaint}
                        color={effectiveColor ?? ''}
                        shadowMode={paintShadowMode}
                        still={stillEmotes}
                      />
                    ) : undefined
                  }
                  tooltipClassName={senderMemberNumber !== null ? MEMBER_REVEAL_CARD_CLASS : undefined}
                />
                <span style={{ fontWeight: chatBodyWeight(chatDesign?.font_weight) }} className="text-textPrimary break-words">
                  {/* data-mod-body: the text the slider's Preview style strikes through. */}
                  <span data-mod-body className={translatingClass} style={moderationContext ? deletedBodyStyle(deletedStyle) : undefined}>
                    {' '}{isRewardEventRow && <span className="text-textSecondary">{t('chat-message-redeemed')}{' '}</span>}{replyMentionNode}{giantPluck ? giantPluck.inline : renderContent(displaySegments)}
                  </span>
                  {redemptionCost && (
                    <span className="inline-flex items-center gap-0.5 ml-1 align-middle text-highlight-cyan/90 font-medium">
                      {redemptionPointsIcon ? (
                        <img
                          src={redemptionPointsIcon}
                          alt=""
                          className="w-3.5 h-3.5 inline-block align-middle rounded-full object-cover"
                          onError={(e) => { e.currentTarget.style.display = 'none'; }}
                        />
                      ) : (
                        <ChannelPointsIcon size={14} className="text-highlight-cyan/90" />
                      )}
                      {fmt.number(Number(redemptionCost))}
                    </span>
                  )}
                  {moderationContext && <ModerationTag context={moderationContext} style={deletedStyle} />}
                  {showRepeatCount && (
                    <Tooltip content={repeatTooltip} side="top">
                      <span
                        className="ml-1.5 text-xs font-semibold tabular-nums cursor-default"
                        style={{
                          color:
                            repeatSettings?.color &&
                            repeatSettings.color.trim().toLowerCase() !== REPEAT_DEFAULT_COLOR
                              ? repeatSettings.color
                              : 'var(--color-text-secondary)',
                        }}
                      >
                        x{repeatCount}
                      </span>
                    </Tooltip>
                  )}
                  {translationBadge}
                </span>
              </>
            )}
          </span>
        </div>
      </div>
      {/* Gigantified emote: the plucked last emote at 4x, block-level below
          the body (same tier as link previews / SongCard). fontSize matches
          the body so the em-based giant height tracks the chat font setting. */}
      {giantPluck?.giant && (
        <div className={`mt-1 flex ${giantJustify}`} style={{ fontSize: `${chatDesign?.font_size ?? 14}px` }}>
          {giantPluck.giant}
        </div>
      )}
      {/* Inline link preview cards. Trusted links auto-expand; untrusted links
          render a click-to-load chip (trusted={false}). showChip (the no-preview
          fallback link chip) applies only to trusted links in clean mode, where
          the inline link is hidden so the card/chip is the sole representation. */}
      {linkPreviewItems.length > 0 && !streamerModeActive && (
        <div className="flex flex-col items-start gap-1">
          {linkPreviewItems.map((it) => (
            <LinkPreviewCard
              key={it.url}
              url={it.url}
              trusted={it.trusted}
              showChip={it.trusted && !keepInlineLink}
              expectedCard={linkCards.has(it.url) ? linkCards.get(it.url) : undefined}
            />
          ))}
        </div>
      )}
      {/* Hover actions: one cluster inside the row's own box, top right. Copy
          for everyone and Pin for mods sit at the right, where Copy always
          was; for a mod the quick timeout (its length printed) comes next,
          then Delete, and Ban farthest from Copy. Inside the row every button
          belongs to the line under the pointer (a menu above the row covered
          the line before it), and a mod's buttons act only once the rows under
          the pointer have held still (ChatMessageList), so nothing slides in
          mid-aim. The other
          lengths open on a click, in place, and their close button lands on
          the chevron's own spot, so a double click only toggles. data-no-drag
          so nothing here starts a mod drag. */}
      {hoverArmed && (onMessageCopy || canReply || canTranslate || (showInlinePin && !!broadcasterId) || dockOffered) && (
        <div
          data-no-drag="true"
          data-row-dock="true"
          className="absolute top-px right-2 z-[50] max-w-[calc(100%-16px)] opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto group-focus-within:opacity-100 group-focus-within:pointer-events-auto transition-opacity flex items-center gap-0.5 p-0.5 rounded-lg backdrop-blur-md border border-white/10 shadow-[0_4px_12px_rgba(0,0,0,0.4)]"
          // It sits over the message's end, so the text under it must not
          // show through; fully opaque at 0% glassiness.
          style={{ backgroundColor: 'color-mix(in srgb, var(--color-background-tertiary) calc(95% + (1 - var(--glass-strength, 1)) * 5%), transparent)' }}
        >
          {dockOffered && (
            <HoverModButtons
              provider={parsed.provider ?? 'twitch'}
              targetName={modTarget().targetName ?? parsed.username}
              target={modTarget()}
              canPunish={canActOnChatter}
              canDelete={!!thisMessageId}
              lengthsOpen={timeoutLengthsOpen}
              onLengthsOpen={setTimeoutLengthsOpen}
              onBan={(seconds, withReason) => {
                if (withReason) {
                  prefillModCommand(seconds);
                  return;
                }
                return modBan(seconds);
              }}
              onDelete={() => {
                if (thisMessageId) void modDelete(thisMessageId);
              }}
            />
          )}
          {dockOffered && hasVisibleNonModDockButtons && <div className="mx-0.5 h-4 w-px bg-textPrimary/15" />}
          {showNonModDockButtons && showInlinePin && broadcasterId && thisMessageId && parsed.provider === 'twitch' && (
            <Tooltip content={t(isThisPinned ? 'chat-dock-unpin' : 'chat-dock-pin')} side="top" requirePointerMove>
              <button
                onClick={async (e) => {
                  e.preventDefault();
                  if (!thisMessageId) return;
                  await attempt(async () => {
                    const invoke = await loadInvoke();
                    if (isThisPinned) {
                      await invoke('unpin_chat_message', { broadcasterId, messageId: thisMessageId });
                      useAppStore.getState().addToast(t('chat-dock-unpinned'), 'success');
                    } else {
                      await invoke('pin_chat_message', { broadcasterId, messageId: thisMessageId, durationSeconds: null });
                      useAppStore.getState().addToast(t('chat-dock-pinned'), 'success');
                    }
                    usePinStore.getState().requestRefresh();
                  }, (err) => {
                    Logger.error('[ChatMessage] Pin/unpin failed:', err);
                    useAppStore.getState().addToast(t(isThisPinned ? 'chat-dock-unpin-failed' : 'chat-dock-pin-failed'), 'error');
                  });
                }}
                className={`p-1 rounded-md transition-colors ${isThisPinned ? 'text-accent hover:text-error hover:bg-error/15' : 'text-textSecondary hover:text-accent hover:bg-accent/15'}`}
              >
                {isThisPinned ? <PushPinSlash size={14} weight="bold" /> : <PushPin size={14} weight="bold" />}
              </button>
            </Tooltip>
          )}
          {showNonModDockButtons && canTranslate && (
            <Tooltip content={translateActionLabel} side="top" requirePointerMove>
              <button
                type="button"
                aria-label={translateActionLabel}
                onClick={(e) => {
                  e.preventDefault();
                  if (isTranslatedForTarget && translationKey) {
                    useChatTranslationStore.getState().toggleShowOriginal(translationKey);
                  } else {
                    askForTranslation();
                  }
                }}
                className={`p-1 rounded-md transition-colors ${
                  isTranslatedForTarget && !translation.showOriginal
                    ? 'text-accent hover:bg-accent/15'
                    : 'text-textSecondary hover:text-textPrimary hover:bg-surface-hover'
                }`}
              >
                <Translate size={14} weight="bold" />
              </button>
            </Tooltip>
          )}
          {showNonModDockButtons && onMessageCopy && (
            <Tooltip content={t('chat-dock-copy-to-box-tip')} side="top" requirePointerMove>
              <button
                aria-label={t('chat-dock-copy-to-box')}
                onClick={(e) => { e.preventDefault(); onMessageCopy(parsed.content); }}
                className="p-1 rounded-md text-textSecondary hover:text-textPrimary hover:bg-surface-hover transition-colors"
              >
                <ChatTeardropText size={14} weight="bold" />
              </button>
            </Tooltip>
          )}
          {showNonModDockButtons && onMessageCopy && (
            <Tooltip content={t('chat-dock-copy')} side="top" requirePointerMove>
              <button
                aria-label={t('chat-dock-copy')}
                onClick={(e) => {
                  e.preventDefault();
                  void navigator.clipboard?.writeText(parsed.content).then(
                    () => useAppStore.getState().addToast(t('chat-dock-copied'), 'info'),
                    () => useAppStore.getState().addToast(t('chat-dock-copy-failed'), 'error'),
                  );
                }}
                className="p-1 rounded-md text-textSecondary hover:text-textPrimary hover:bg-surface-hover transition-colors"
              >
                <Copy size={14} weight="bold" />
              </button>
            </Tooltip>
          )}
          {/* The same reply a right click anywhere on the message starts, for
              those who would rather click. Its tooltip is where the shortcut is
              taught, in place of a tooltip over every name (SN-264). */}
          {showNonModDockButtons && replyInfo && (threadJoined || replyStyle !== 'full') && (
            <Tooltip content={t('chat-reply-view-conversation')} side="top" requirePointerMove>
              <button
                type="button"
                aria-label={t('chat-reply-view-conversation')}
                onClick={(e) => {
                  e.preventDefault();
                  openRepliedMessage();
                }}
                className="p-1 rounded-md text-textSecondary hover:text-textPrimary hover:bg-surface-hover transition-colors"
              >
                <ChatsCircle size={14} weight="bold" />
              </button>
            </Tooltip>
          )}
          {showNonModDockButtons && canReply && (
            <Tooltip content={<ReplyTip />} side="top" requirePointerMove>
              <button
                aria-label={t('chat-dock-reply')}
                onClick={(e) => {
                  e.preventDefault();
                  const messageId = parsed.tags.get('id');
                  if (messageId) onUsernameRightClick?.(messageId, parsed.username);
                }}
                className="p-1 rounded-md text-textSecondary hover:text-textPrimary hover:bg-surface-hover transition-colors"
              >
                <ArrowBendUpLeft size={14} weight="bold" />
              </button>
            </Tooltip>
          )}
        </div>
      )}
    </div>
  );
}, chatMessageAreEqual);

export default ChatMessage;
