// Overlay style config: the single source of truth for how the OBS chat overlay
// looks. Saved per overlay and read by both the builder preview and the hosted
// overlay page, so the two never drift.

import type { ProviderId } from '../../types/providers';
import { badgeFoldLimit } from '../../utils/badgeFold';
import type { PrimitiveTranslateFn } from '../settings/_primitives';

// A watch streak is a Milestone, never a Subscription.
export type EventCategory = 'subscription' | 'gift' | 'raid' | 'cheer' | 'milestone' | 'redemption' | 'follow' | 'announcement' | 'legendary';

export const EVENT_CATEGORIES: { id: EventCategory; label: string; labelKey: string }[] = [
  { id: 'subscription', label: 'Subscriptions', labelKey: 'chat-event-category-subscription' },
  { id: 'gift', label: 'Gifts', labelKey: 'chat-event-category-gift' },
  { id: 'raid', label: 'Raids', labelKey: 'chat-event-category-raid' },
  { id: 'cheer', label: 'Bits & Super Chats', labelKey: 'chat-event-category-cheer' },
  { id: 'milestone', label: 'Milestones', labelKey: 'chat-event-category-milestone' },
  { id: 'redemption', label: 'Channel points', labelKey: 'chat-event-category-redemption' },
  { id: 'follow', label: 'Follows', labelKey: 'chat-event-category-follow' },
  { id: 'announcement', label: 'Announcements', labelKey: 'chat-event-category-announcement' },
  { id: 'legendary', label: 'Emote Chests', labelKey: 'chat-event-category-legendary' },
];

export type CheerDisplay = 'message' | 'event';

export const CHEER_DISPLAYS: { value: CheerDisplay; label: string }[] = [
  { value: 'message', label: 'Message' },
  { value: 'event', label: 'Event card' },
];

/** How a reply renders. 'full' draws the "Replying to @name: body" context line
 *  above the message; 'mention' drops the context line and prefixes the body with
 *  the parent's "@name" the way Twitch chat did before threading; 'off' shows the
 *  message alone with no sign it was a reply. */
export type ReplyStyle = 'full' | 'mention' | 'off';

export const REPLY_STYLES: { value: ReplyStyle; label: string }[] = [
  { value: 'full', label: 'Context line' },
  { value: 'mention', label: '@username' },
  { value: 'off', label: 'Off' },
];

export type LinkStyle = 'accent' | 'plain';

export const LINK_STYLES: { value: LinkStyle; label: string }[] = [
  { value: 'accent', label: 'Accent' },
  { value: 'plain', label: 'Body text' },
];

export const DEFAULT_LINK_COLOR = '#8ab4ff';

export type SourceTagMode = 'none' | 'dot' | 'label' | 'icon';
export type OverlayBackground = 'transparent' | 'solid';
export type OverlayDirection = 'newBottom' | 'newTop';
export type OverlayEntrance = 'none' | 'fade' | 'slide' | 'drift' | 'rise' | 'pop' | 'stamp';

export const OVERLAY_ENTRANCES: { value: OverlayEntrance; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'fade', label: 'Fade' },
  { value: 'slide', label: 'Slide' },
  { value: 'drift', label: 'Drift' },
  { value: 'rise', label: 'Rise' },
  { value: 'pop', label: 'Pop' },
  { value: 'stamp', label: 'Stamp' },
];
export type OverlayTextAlign = 'left' | 'center' | 'right';

export const OVERLAY_TEXT_ALIGNS: { value: OverlayTextAlign; label: string }[] = [
  { value: 'left', label: 'Left' },
  { value: 'center', label: 'Center' },
  { value: 'right', label: 'Right' },
];

/** Values are strings because SegmentedSelect is generic over `T extends string`;
 *  the setter parses back to a number. Capped at 700, the heaviest real face every
 *  preset family ships: past it the browser fakes the weight. */
export const OVERLAY_TEXT_WEIGHTS: { value: string; label: string }[] = [
  { value: '300', label: 'Light' },
  { value: '400', label: 'Regular' },
  { value: '500', label: 'Medium' },
  { value: '600', label: 'Semibold' },
  { value: '700', label: 'Bold' },
];

/** Where a gigantified emote lands. The three block modes pluck it out of the
 *  message onto its own line below; 'inline' leaves it where the sender typed it,
 *  at 4x — so an emote-only message shows it right after the name, like a normal
 *  message body. */
export type GiantEmoteAlign = 'left' | 'center' | 'right' | 'inline';

export const GIANT_EMOTE_ALIGNS: { value: GiantEmoteAlign; label: string }[] = [
  { value: 'left', label: 'Left' },
  { value: 'center', label: 'Center' },
  { value: 'right', label: 'Right' },
  { value: 'inline', label: 'Inline' },
];

export type EmojiStyle = 'system' | 'apple' | 'google' | 'twitter' | 'facebook';
export type FirstTimeStyle = 'off' | 'twitch' | 'streamnook';
export type BubbleShape = 'rounded' | 'pill' | 'speech';

export const BUBBLE_SHAPES: { value: BubbleShape; label: string }[] = [
  { value: 'rounded', label: 'Rounded' },
  { value: 'pill', label: 'Pill' },
  { value: 'speech', label: 'Speech' },
];
/** Border accent animations (first-time highlight + Outline events). All ride the
 *  border only, never the fill: 'sheen' sweeps a glint across it, 'pulse'
 *  breathes it brighter, 'chase' sends a spark around the ring. */
export type OverlayAnimation = 'none' | 'sheen' | 'pulse' | 'chase';

export const OVERLAY_ANIMATIONS: { value: OverlayAnimation; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'sheen', label: 'Sheen' },
  { value: 'pulse', label: 'Pulse' },
  { value: 'chase', label: 'Chase' },
];

export interface OverlayStyle {
  /** Canvas size in px, the OBS Browser Source dimensions. */
  width: number;
  height: number;
  sources: ProviderId[];
  sourceTag: SourceTagMode;

  fontFamily: string;
  /** Base message font size in px. Emotes/badges scale off this. */
  fontSize: number;
  /** Line height multiplier for wrapped message text. */
  lineHeight: number;
  /** Vertical gap between messages in px. */
  messageGap: number;

  /** Inline emote size multiplier (1 = default 2em). */
  emoteScale: number;
  /** Badge size multiplier (1 = default, ~1.35em tall). */
  badgeScale: number;
  showBadges: boolean;
  showTimestamps: boolean;

  /** Color for plain message body text. Usernames keep their own color/paint. */
  bodyTextColor: string;
  /** Drop a shadow so the overlay stays legible over any scene. The shadowOn*
   *  switches pick what it sits behind; color, size, strength and style are shared. */
  textShadow: boolean;
  textShadowColor: string;
  /** Text shadow blur in px at the configured font size (0 = no shadow). */
  textShadowSize: number;
  /** Text shadow strength, 0 to 1. */
  textShadowOpacity: number;
  shadowOnText: boolean;
  /** The shadow sits behind usernames and their colon, 7TV paints included. */
  shadowOnNames: boolean;
  /** The shadow sits behind badges (platform, add-on and StreamNook), shaped to
   *  the badge art. */
  shadowOnBadges: boolean;
  /** A heavier, darker shadow behind text: a tight outline plus the stacked
   *  layers a 7TV paint's shadow casts. */
  shadowDarkText: boolean;
  shadowDarkNames: boolean;
  shadowDarkBadges: boolean;

  textAlign: OverlayTextAlign;
  /** Text weight, 300-700. Names and the other deliberately-bold bits set their own
   *  weight and are unaffected. Capped at 700: the heaviest real face every preset
   *  family ships. */
  fontWeight: number;
  /** Slant the message body. /me actions render italic either way. */
  textItalic: boolean;
  textStrikethrough: boolean;

  background: OverlayBackground;
  /** Used when background === 'solid'. */
  backgroundColor: string;
  /** 0–1, applied to the solid background only. */
  backgroundOpacity: number;

  /** How stream events render. Every style shows the sender decorated (badges +
   *  paint name) + the event action. 'plain' keeps a subtle per-source tint,
   *  'outline' draws a thin ring in the source's color, and 'streamnook' adds
   *  the app's signature multi-color gradient wash. */
  eventStyle: 'plain' | 'streamnook' | 'outline';
  /** Outline events only: a nearly-transparent color-matched tint inside the
   *  ring, so the event reads highlighted instead of just bordered. */
  eventFill: boolean;
  /** Outline events only: border accent when the event lands. See
   *  OverlayAnimation. Plays once on arrival unless eventAnimateRepeat. */
  eventAnimation: OverlayAnimation;
  /** Replay the event animation every ~5 seconds while the event is on screen. */
  eventAnimateRepeat: boolean;
  /** How a bits cheer renders: 'message' is Twitch's own layout, 'event' the same card subs and raids get. */
  cheerDisplay: CheerDisplay;
  /** Show a row when the channel's 7TV emote set changes (an emote added,
   *  removed or renamed), styled like the other events. */
  seventvEmoteChanges: boolean;
  hideBots: boolean;
  /** Legacy global event hides (e.g. 'raid', 'cheer'), applied to every platform.
   *  Superseded by the per-source hiddenProviderEvents below: clampOverlayStyle
   *  folds anything here into per-source keys and clears this, so new configs
   *  leave it empty. Kept in the type only so old saved configs still parse. */
  hiddenEvents: string[];
  /** The per-source event filter: which event categories are hidden, keyed
   *  `provider:category` (e.g. 'tiktok:follow'). Each platform is filtered on its
   *  own, so a Twitch raid and a Kick raid toggle independently. Empty = show all. */
  hiddenProviderEvents: string[];
  /** Target ISO currency to convert YouTube Super Chats into ('' = show as sent). */
  superchatCurrency: string;
  /** Per-source username blocklist, keyed `${provider}:${channel}` → usernames to
   *  hide (case-insensitive, matched against username OR display name). For bots the
   *  auto-hider misses. Matching is effectively per-platform (a name blocked on any
   *  source of a platform is hidden for that platform). */
  blockedUsers: Record<string, string[]>;
  /** Hide chat messages whose body starts with a command prefix (e.g. "!title").
   *  Only applies to normal messages, never to events. */
  hideCommands: boolean;
  /** Command filters applied when hideCommands is on. Each entry has an explicit
   *  mode: 'prefix' hides every message starting with `value` (e.g. '!' or '#'),
   *  'exact' hides only messages whose first word equals `value` (e.g. '!title'). */
  commandFilters: { value: string; mode: 'prefix' | 'exact' }[];
  showPaints: boolean;
  /** Show third-party badges (7TV, FFZ, Chatterino, and similar). Native platform
   *  badges are controlled separately by showBadges. */
  showThirdPartyBadges: boolean;
  showAtmospheres: boolean;
  /** Third-party badge providers to hide, by id (e.g. 'ffz', 'chatterino', 'bttv',
   *  '7tv'). Each provider toggles independently, on top of the global
   *  showThirdPartyBadges master. See THIRD_PARTY_BADGE_PROVIDERS. */
  hiddenBadgeProviders: string[];
  /** Opt-in badge providers switched ON, by id (OPT_IN_BADGE_PROVIDERS). Those
   *  start off, so an overlay saved before one existed never gains it. */
  shownBadgeProviders: string[];
  /** Badges shown before the rest fold into a static "+N" (0 = all). The
   *  overlay's own choice, apart from chat's. Default 0, as in chat. */
  badgeLimit: number;
  /** Twitch badge categories to hide, by id (e.g. 'predictions', 'roles'), on top
   *  of the showBadges master. See TWITCH_BADGE_CATEGORIES. */
  hiddenTwitchBadgeCategories: string[];
  /** Draw a channel's own FrankerFaceZ moderator and VIP badge art instead of
   *  Twitch's. Off shows Twitch's standard moderator and VIP badges, since a
   *  channel's custom art can be anything. */
  ffzCustomRoleBadges: boolean;
  /** How unicode emoji render. 'system' uses the OS/font emoji (varies by machine);
   *  the vendor styles re-render EVERY emoji from every platform as that one style's
   *  images, so a merged overlay looks consistent regardless of platform or OS. */
  emojiStyle: EmojiStyle;
  showAvatars: boolean;
  /** Show the @ some platforms put in front of usernames (YouTube handles are
   *  "@name"). Off strips the leading @ wherever a name renders. */
  showAtSign: boolean;
  /** Walk a chatter's own name color lighter (or darker) until it reads against
   *  the overlay's backdrop. Hue and saturation stay; 7TV paints are untouched. */
  readableNameColors: boolean;
  /** Legacy reply toggle. Superseded by replyStyle: clampOverlayStyle migrates
   *  `false` here into replyStyle 'off'. Kept in the type only so old saved
   *  configs still parse. */
  showReplies: boolean;
  replyStyle: ReplyStyle;
  /** 'accent' colors a URL with linkColor; 'plain' leaves it in the body text color. */
  linkStyle: LinkStyle;
  /** Accent color for links when linkStyle is 'accent'. '' = DEFAULT_LINK_COLOR. */
  linkColor: string;
  /** Underline links. Independent of linkStyle, so plain-colored links can still
   *  be underlined (and accented ones left clean). */
  linkUnderline: boolean;
  /** Render 7TV personal emotes — a subscriber's own set, which works in every
   *  channel. On by default (it matches the 7TV extension), but a streamer whose
   *  channel has no 7TV emotes still sees them from chatters who do, which reads
   *  as emotes appearing from nowhere. Off renders the emote's name as text. */
  showPersonalEmotes: boolean;
  blurUnlisted7tvEmotes: boolean;
  /** Custom wording per event category, replacing the platform's system message.
   *  Values are `{token}` templates; see renderEventTemplate. Absent/empty for a
   *  category = keep the platform's own wording. */
  eventTemplates: Partial<Record<EventCategory, string>>;
  /** How a chatter's first-ever message in the channel is marked. 'twitch' draws
   *  the outline + label Twitch's own chat uses; 'streamnook' uses the app chat's
   *  purple highlight (gradient wash + left border + label). Twitch sends the
   *  signal; other platforms don't, so it only ever fires on Twitch messages. */
  firstTimeStyle: FirstTimeStyle;
  /** Twitch style only: a nearly-transparent color-matched tint inside the ring,
   *  so the row reads highlighted instead of just bordered. (The StreamNook
   *  style's gradient wash is its own fill.) */
  firstTimeFill: boolean;
  /** Border accent when a first-time chatter's message lands (around the ring
   *  for the Twitch style, down the left bar for StreamNook). See
   *  OverlayAnimation. Plays once on arrival unless firstTimeAnimateRepeat. */
  firstTimeAnimation: OverlayAnimation;
  /** Replay the animation every ~5 seconds while the message is on screen,
   *  instead of once on arrival. Costs a little OBS paint work while a
   *  first-time message is visible (an idle overlay otherwise paints nothing). */
  firstTimeAnimateRepeat: boolean;
  direction: OverlayDirection;
  entrance: OverlayEntrance;
  /** Draw each chat message in its own bubble that hugs the text, instead of
   *  bare text over the scene. A member's atmosphere wash replaces the bubble
   *  on their rows; events keep their own event styling. */
  bubble: boolean;
  /** Bubble silhouette: 'rounded' uses bubbleRadius on every corner, 'pill'
   *  fully rounds the ends, 'speech' keeps rounded corners but tucks the
   *  bottom-left one in (a messenger-style tail corner). */
  bubbleShape: BubbleShape;
  /** Corner radius in px for the rounded/speech shapes (pill ignores it). */
  bubbleRadius: number;
  bubbleColor: string;
  /** Bubble background opacity, 0 to 1. */
  bubbleOpacity: number;
  /** Custom accent for the first-time chatter highlight (outline, fill, bar,
   *  wash, and label all follow it). '' = the style's own default: Twitch pink
   *  or StreamNook purple. */
  firstTimeColor: string;
  /** Outline events only: one fixed ring color for every event. '' = each
   *  event uses its source platform's color. */
  eventOutlineColor: string;
  /** Hide chat messages containing any of these words/phrases (case-insensitive
   *  substring). Never hides events. */
  hidePhrases: string[];
  /** Hide chat messages that are nothing but links (punctuation aside). A link
   *  with any words or emotes beside it still shows. Never hides events. */
  hideLinkOnly: boolean;
  /** Remove a message this many seconds after it appeared on the overlay
   *  (0 = keep it until it scrolls off). */
  maxMessageAgeSec: number;
  /** Clamp each chat message to this many lines, ending in an ellipsis
   *  (0 = no limit). */
  maxMessageLines: number;
  /** Restore the last on-screen messages after an OBS/browser source reload.
   *  Off (default) = the overlay comes back cleared on reload / stream start. */
  restoreOnReload: boolean;
  loadRecentChat: boolean;
  /** Let the broadcaster and moderators type !refreshoverlay or !clearoverlay in
   *  Twitch chat to reload or clear the overlay without touching OBS. */
  modCommands: boolean;
  /** Render the last emote of a "Gigantify an Emote" power-up message at 4x
   *  below the message, like Twitch does. Off shows it inline at normal size. */
  giantEmotes: boolean;
  giantEmoteAlign: GiantEmoteAlign;
  /** Twitch chat GIFs (GIPHY-backed, Tier 2/3 subscribers): draw them at the
   *  gigantified size, inline after the name. Off shows the description
   *  Twitch puts in the message text instead. */
  showGifs: boolean;
  /** Chat GIF size multiplier on top of the gigantified size (which already
   *  follows emoteScale). 1 = the size GIFs have always drawn at. */
  gifScale: number;
  /** Pictures linked from StreamNook's upload hosts (uploadedImage.ts) draw in
   *  the message in place of their link. Off (default) keeps every link text. */
  showUploadedImages: boolean;
  /** Uploaded picture height multiplier. 1 = 6em tall at most. */
  uploadedImageScale: number;
  /** Whose uploaded pictures draw: the channel's roles and subscribers
   *  (isTrustedSender), or every chatter. */
  uploadedImagesFrom: 'trusted' | 'everyone';
}

/** The values a template can reference. Absent = the event did not carry it, and
 *  renderEventTemplate then falls back to the platform's own message. Everything
 *  here comes off the event; nothing is invented or guessed. */
export interface EventTemplateContext {
  /** Display name of whoever triggered the event (subscriber, gifter, raider). */
  username?: string;
  /** Their lowercase login, for templates that want an @-less or URL-ish form. */
  userLogin?: string;

  /** Sub tier as the platform labels it ("Tier 1", "Prime", a YouTube tier name). */
  tier?: string;
  /** Just the digit: 1, 2 or 3. Absent for Prime, which has no tier number. */
  tierNumber?: number;
  /** The channel's own name for the plan, when it set one. */
  planName?: string;
  /** Total months subscribed, cumulative across gaps. */
  months?: number;
  /** Whole years subscribed. Absent under 12 months, so "{years} years" can't say 0. */
  years?: number;
  /** Consecutive months (a sub streak) or days (a watch-streak milestone). */
  streak?: number;
  /** Months covered by a gift. */
  giftMonths?: number;
  /** Months bought up front in a multi-month sub. */
  multimonth?: number;
  /** Who gifted the sub being upgraded or paid forward. */
  priorGifter?: string;

  /** Gift recipient's display name. Absent on community gifts (no single target). */
  recipient?: string;
  /** Recipient's lowercase login. */
  recipientLogin?: string;
  /** How many were gifted in a community gift. */
  count?: number;
  /** The gifter's lifetime gift count in this channel. */
  gifterTotal?: number;

  /** Bits cheered / Super Chat amount as sent. */
  bits?: number;
  /** Charity name on a charity donation. */
  charity?: string;
  /** Donation amount, already formatted with its currency symbol. */
  amount?: string;

  /** The reward a viewer spent channel points on, as the channel named it. */
  reward?: string;
  /** What that reward cost, in channel points, with thousands separators. */
  cost?: string;

  /** The emotes pulled from an Emote Chest, space-separated. */
  emotes?: string;

  /** Viewers brought by a raid. */
  viewers?: number;

  /** Channel points earned from a watch-streak milestone. */
  points?: number;

  channel?: string;
  /** Platform label: Twitch, Kick, YouTube, TikTok. */
  platform?: string;
  time?: string;
  /** Whatever the platform itself would have said, with the leading name removed
   *  ("subscribed at Tier 1 for 94 months"). Lets a template add to the default
   *  instead of replacing it: "{username} {default} — welcome back!". */
  default?: string;
}

/** The builder shows each `example` wherever its token appears and renders a live
 *  preview from them. Keep them realistic and mutually consistent: they read as
 *  one imaginary event. */
export const EVENT_TEMPLATE_TOKENS: {
  token: keyof EventTemplateContext;
  label: string;
  labelKey: string;
  example: string;
  group: string;
  groupKey: string;
}[] = [
  { token: 'username', label: 'Who triggered it', labelKey: 'overlay-config-token-username', example: 'Winters27', group: 'Who', groupKey: 'overlay-config-group-who' },
  { token: 'userLogin', label: 'The same name, all lowercase', labelKey: 'overlay-config-token-user-login', example: 'winters27', group: 'Who', groupKey: 'overlay-config-group-who' },
  { token: 'tier', label: 'Sub tier, worded the way the platform words it', labelKey: 'overlay-config-token-tier', example: 'Tier 1', group: 'Subscription', groupKey: 'overlay-config-group-subscription' },
  { token: 'tierNumber', label: 'Just the tier digit. Prime subs have none', labelKey: 'overlay-config-token-tier-number', example: '1', group: 'Subscription', groupKey: 'overlay-config-group-subscription' },
  { token: 'planName', label: "The channel's own name for the sub plan", labelKey: 'overlay-config-token-plan-name', example: 'Channel Subscription (mathox)', group: 'Subscription', groupKey: 'overlay-config-group-subscription' },
  { token: 'months', label: 'Months subscribed in total', labelKey: 'overlay-config-token-months', example: '94', group: 'Subscription', groupKey: 'overlay-config-group-subscription' },
  { token: 'years', label: 'Whole years subscribed. Nothing under 12 months', labelKey: 'overlay-config-token-years', example: '7', group: 'Subscription', groupKey: 'overlay-config-group-subscription' },
  { token: 'streak', label: 'Months in a row subscribed, or days in a watch streak', labelKey: 'overlay-config-token-streak', example: '12', group: 'Subscription', groupKey: 'overlay-config-group-subscription' },
  { token: 'giftMonths', label: 'How many months the gift covers', labelKey: 'overlay-config-token-gift-months', example: '3', group: 'Subscription', groupKey: 'overlay-config-group-subscription' },
  { token: 'multimonth', label: 'Months bought in one go', labelKey: 'overlay-config-token-multimonth', example: '6', group: 'Subscription', groupKey: 'overlay-config-group-subscription' },
  { token: 'priorGifter', label: 'Who gifted the sub being continued', labelKey: 'overlay-config-token-prior-gifter', example: 'Zo0x_', group: 'Subscription', groupKey: 'overlay-config-group-subscription' },
  { token: 'recipient', label: 'Who got the gift', labelKey: 'overlay-config-token-recipient', example: 'Mathox', group: 'Gifts', groupKey: 'overlay-config-group-gifts' },
  { token: 'recipientLogin', label: 'The same name, all lowercase', labelKey: 'overlay-config-token-recipient-login', example: 'mathox', group: 'Gifts', groupKey: 'overlay-config-group-gifts' },
  { token: 'count', label: 'How many subs were gifted at once', labelKey: 'overlay-config-token-count', example: '50', group: 'Gifts', groupKey: 'overlay-config-group-gifts' },
  { token: 'gifterTotal', label: 'How many they have gifted here in total', labelKey: 'overlay-config-token-gifter-total', example: '412', group: 'Gifts', groupKey: 'overlay-config-group-gifts' },
  { token: 'bits', label: 'Bits cheered, or the Super Chat amount', labelKey: 'overlay-config-token-bits', example: '1000', group: 'Money', groupKey: 'overlay-config-group-money' },
  { token: 'charity', label: 'Which charity a donation went to', labelKey: 'overlay-config-token-charity', example: 'Direct Relief', group: 'Money', groupKey: 'overlay-config-group-money' },
  { token: 'amount', label: 'Donation amount, currency symbol included', labelKey: 'overlay-config-token-amount', example: '$12.34', group: 'Money', groupKey: 'overlay-config-group-money' },
  { token: 'viewers', label: 'How many viewers the raid brought', labelKey: 'overlay-config-token-viewers', example: '237', group: 'Raid', groupKey: 'overlay-config-group-raid' },
  { token: 'points', label: 'Channel points earned from a watch streak', labelKey: 'overlay-config-token-points', example: '350', group: 'Milestones', groupKey: 'overlay-config-group-milestones' },
  { token: 'reward', label: 'The reward they spent points on', labelKey: 'overlay-config-token-reward', example: 'Hydrate', group: 'Channel points', groupKey: 'overlay-config-group-channel-points' },
  { token: 'cost', label: 'What the reward cost in points', labelKey: 'overlay-config-token-cost', example: '5,000', group: 'Channel points', groupKey: 'overlay-config-group-channel-points' },
  { token: 'emotes', label: 'The emotes pulled from the Emote Chest', labelKey: 'overlay-config-token-emotes', example: 'PogChampDivine LULEpic', group: 'Emote Chests', groupKey: 'overlay-config-group-emote-chests' },
  { token: 'channel', label: 'The channel it happened in', labelKey: 'overlay-config-token-channel', example: 'mathox', group: 'Context', groupKey: 'overlay-config-group-context' },
  { token: 'platform', label: 'Which platform it came from', labelKey: 'overlay-config-token-platform', example: 'Twitch', group: 'Context', groupKey: 'overlay-config-group-context' },
  { token: 'time', label: 'When it happened', labelKey: 'overlay-config-token-time', example: '3:45 PM', group: 'Context', groupKey: 'overlay-config-group-context' },
  { token: 'default', label: 'What the platform would have said on its own', labelKey: 'overlay-config-token-default', example: 'subscribed at Tier 1 for 94 months', group: 'Context', groupKey: 'overlay-config-group-context' },
];

/** Every token resolves here, so the preview shows the shape of the sentence.
 *  Real events fall back whole when a value is missing. */
export const SAMPLE_TEMPLATE_CONTEXT: EventTemplateContext = Object.fromEntries(
  EVENT_TEMPLATE_TOKENS.map((t) => [t.token, t.example]),
) as EventTemplateContext;

/** {default} is the one token whose real value changes with the event type, so a
 *  single sample would show a sub sentence in the Raids preview. Per-category
 *  samples keep the preview honest about what the streamer would actually get. */
export const CATEGORY_DEFAULT_EXAMPLES: Record<EventCategory, string> = {
  subscription: 'subscribed at Tier 1 for 94 months',
  gift: 'is gifting 50 subs to the community',
  raid: 'is raiding with 237 viewers',
  cheer: 'cheered 1000 bits',
  milestone: 'watched 12 consecutive streams',
  redemption: 'redeemed Hydrate',
  follow: 'followed',
  announcement: 'we go live an hour early tomorrow',
  legendary: 'Opened a chest and got 2 emote(s)!',
};

export const CATEGORY_DEFAULT_EXAMPLE_KEYS: Record<EventCategory, string> = {
  subscription: 'overlay-config-default-example-subscription',
  gift: 'overlay-config-default-example-gift',
  raid: 'overlay-config-default-example-raid',
  cheer: 'overlay-config-default-example-cheer',
  milestone: 'overlay-config-default-example-milestone',
  redemption: 'overlay-config-default-example-redemption',
  follow: 'overlay-config-default-example-follow',
  announcement: 'overlay-config-default-example-announcement',
  legendary: 'overlay-config-default-example-legendary',
};

export const sampleContextFor = (category: EventCategory, pt: PrimitiveTranslateFn): EventTemplateContext => ({
  ...SAMPLE_TEMPLATE_CONTEXT,
  default: pt(CATEGORY_DEFAULT_EXAMPLE_KEYS[category], CATEGORY_DEFAULT_EXAMPLES[category]),
});

const COMMON_TOKENS: (keyof EventTemplateContext)[] = [
  'username', 'userLogin', 'channel', 'platform', 'time', 'default',
];

export const CATEGORY_TEMPLATE_TOKENS: Record<EventCategory, (keyof EventTemplateContext)[]> = {
  subscription: ['months', 'years', 'streak', 'tier', 'tierNumber', 'planName', 'giftMonths', 'multimonth', 'priorGifter', ...COMMON_TOKENS],
  gift: ['recipient', 'recipientLogin', 'count', 'gifterTotal', 'tier', 'tierNumber', 'giftMonths', ...COMMON_TOKENS],
  raid: ['viewers', ...COMMON_TOKENS],
  cheer: ['bits', 'charity', 'amount', ...COMMON_TOKENS],
  milestone: ['streak', 'points', 'months', ...COMMON_TOKENS],
  redemption: ['reward', 'cost', ...COMMON_TOKENS],
  follow: [...COMMON_TOKENS],
  announcement: [...COMMON_TOKENS],
  legendary: [...COMMON_TOKENS, 'emotes'],
};

export const EVENT_TEMPLATE_EXAMPLES: Record<EventCategory, string> = {
  subscription: '{username} just re-subscribed for {months} months!',
  gift: '{username} gifted {count} subs to the channel!',
  raid: '{username} is raiding with {viewers} viewers!',
  cheer: '{username} cheered {bits} bits!',
  milestone: '{username} has been watching for {streak} in a row!',
  redemption: '{username} spent {cost} points on {reward}',
  follow: 'Welcome in, {username}!',
  announcement: '{username} says: {default}',
  legendary: '{username} opened an Emote Chest: {emotes}',
};

export const EVENT_TEMPLATE_EXAMPLE_KEYS: Record<EventCategory, string> = {
  subscription: 'overlay-config-template-example-subscription',
  gift: 'overlay-config-template-example-gift',
  raid: 'overlay-config-template-example-raid',
  cheer: 'overlay-config-template-example-cheer',
  milestone: 'overlay-config-template-example-milestone',
  redemption: 'overlay-config-template-example-redemption',
  follow: 'overlay-config-template-example-follow',
  announcement: 'overlay-config-template-example-announcement',
  legendary: 'overlay-config-template-example-legendary',
};

const TOKEN_RE = /\{([a-zA-Z]+)\}/g;

/** Null when a token is missing: falling back whole to the platform's message beats
 *  a sentence with a hole in it ("re-subscribed for  months!"). */
export function renderEventTemplate(template: string, ctx: EventTemplateContext): string | null {
  const t = (template || '').trim();
  if (!t) return null;
  let missing = false;
  const out = t.replace(TOKEN_RE, (whole, name: string) => {
    if (!(name in ctx)) { missing = true; return whole; }
    const v = ctx[name as keyof EventTemplateContext];
    if (v === undefined || v === null || v === '') { missing = true; return whole; }
    return String(v);
  });
  return missing ? null : out;
}

export function sanitizeEventTemplates(raw: unknown): Partial<Record<EventCategory, string>> {
  if (!raw || typeof raw !== 'object') return {};
  const valid = new Set(EVENT_CATEGORIES.map((c) => c.id));
  const out: Partial<Record<EventCategory, string>> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!valid.has(k as EventCategory)) continue;
    const text = String(v ?? '').trim().slice(0, 200);
    if (text) out[k as EventCategory] = text;
  }
  return out;
}

export const PROVIDER_EVENT_CATEGORIES: Partial<Record<ProviderId, EventCategory[]>> = {
  twitch: ['subscription', 'gift', 'cheer', 'raid', 'milestone', 'redemption', 'announcement', 'legendary'],
  kick: ['subscription', 'gift', 'follow', 'raid'],
  youtube: ['subscription', 'gift', 'cheer'],
  tiktok: ['gift', 'cheer', 'follow'],
};

export const PROVIDER_CATEGORY_LABELS: Partial<Record<ProviderId, Partial<Record<EventCategory, string>>>> = {
  twitch: { cheer: 'Bits' },
  youtube: { cheer: 'Super Chats' },
  tiktok: { cheer: 'Coins' },
};

// Each `id` matches the `source` tagged on a resolved badge (7TV is the separate
// seventvBadge, StreamNook the separate member-badge slot, everything else
// arrives in extraBadges with its provider).
export const THIRD_PARTY_BADGE_PROVIDERS: { id: string; label: string }[] = [
  { id: 'streamnook', label: 'StreamNook' },
  { id: '7tv', label: '7TV' },
  { id: 'ffz', label: 'FFZ' },
  { id: 'chatterino', label: 'Chatterino' },
  { id: 'homies', label: 'Homies' },
  { id: 'homies-custom', label: 'Homies custom' },
  { id: 'moltorino', label: 'Moltorino' },
  { id: 'limerino', label: 'Limerino' },
  { id: 'jilchat', label: 'JilChat' },
  { id: 'bchat', label: 'bChat' },
  { id: 'bttv', label: 'BTTV' },
  { id: 'chatsen', label: 'Chatsen' },
  { id: 'chatty', label: 'Chatty' },
  { id: 'dankchat', label: 'DankChat' },
  { id: 'badgehq', label: 'BadgeHQ' },
  { id: 'chatlee', label: 'Chatlee' },
];

// Badge providers added after overlays were in use start OFF: an overlay shows
// one only once its streamer switches it on (shownBadgeProviders), so a saved
// overlay never gains badges it was not built with. Every new provider goes
// here; the older ones show unless hidden (hiddenBadgeProviders).
export const OPT_IN_BADGE_PROVIDERS: ReadonlySet<string> = new Set(['limerino', 'jilchat', 'bchat', 'badgehq', 'chatlee']);

export function badgeProviderHidden(style: Pick<OverlayStyle, 'hiddenBadgeProviders' | 'shownBadgeProviders'>, id: string): boolean {
  const key = id.toLowerCase();
  return OPT_IN_BADGE_PROVIDERS.has(key)
    ? !(style.shownBadgeProviders ?? []).includes(key)
    : (style.hiddenBadgeProviders ?? []).includes(key);
}

// Twitch badge categories a streamer can hide, each listing its Twitch badge SET
// ids. The same table as TWITCH_BADGE_CATEGORY_SETS in the backend's
// models/chat_layout.rs: the hosted overlay page has no backend, so the renderer
// classifies by itself, and twitchBadgeCategories.test.ts fails when the two
// tables differ. 'other' is every remaining set; the broadcaster and staff
// badges sit in no category and follow only the Badges switch.
export const TWITCH_BADGE_CATEGORIES: { id: string; label: string; sets: string[] }[] = [
  { id: 'subscriber', label: 'Subscriber', sets: ['subscriber', 'founder'] },
  { id: 'predictions', label: 'Prediction', sets: ['predictions'] },
  { id: 'gifted-subs', label: 'Gifted subs', sets: ['sub-gifter', 'sub-gift-leader'] },
  { id: 'bits', label: 'Bits', sets: ['bits', 'bits-leader', 'bits-charity', 'anonymous-cheerer'] },
  { id: 'blossom', label: 'Blossom', sets: ['blossom-badge'] },
  { id: 'bloom', label: 'Bloom', sets: ['bloom-badge'] },
  { id: 'roles', label: 'Authority roles', sets: ['lead_moderator', 'moderator', 'vip'] },
  { id: 'other', label: 'Everything else', sets: [] },
];

const TWITCH_BADGE_SETS_NEVER_CATEGORISED = new Set(['broadcaster', 'staff', 'admin', 'global_mod']);
const TWITCH_BADGE_CATEGORY_BY_SET = new Map(
  TWITCH_BADGE_CATEGORIES.flatMap((c) => c.sets.map((set) => [set, c.id] as const)),
);

export function twitchBadgeCategory(setId: string | null | undefined): string | null {
  if (!setId || TWITCH_BADGE_SETS_NEVER_CATEGORISED.has(setId)) return null;
  return TWITCH_BADGE_CATEGORY_BY_SET.get(setId) ?? 'other';
}

// 'system' is the OS/font emoji; the rest are image sets served from jsDelivr
// (emoji-datasource-<style>) that share one codepoint filename convention.
export const EMOJI_STYLES: { value: EmojiStyle; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'apple', label: 'Apple' },
  { value: 'google', label: 'Google' },
  { value: 'twitter', label: 'Twitter' },
  { value: 'facebook', label: 'Facebook' },
];

// Mirrors the app's Theme > Font list so an overlay can match the in-app look.
export const FONT_OPTIONS: { label: string; value: string }[] = [
  { label: 'Inter', value: "'Inter', system-ui, sans-serif" },
  { label: 'Satoshi', value: "'Satoshi', system-ui, sans-serif" },
  { label: 'Geist', value: "'Geist', system-ui, sans-serif" },
  { label: 'Manrope', value: "'Manrope', system-ui, sans-serif" },
  { label: 'Outfit', value: "'Outfit', system-ui, sans-serif" },
  { label: 'Space Grotesk', value: "'Space Grotesk', system-ui, sans-serif" },
  { label: 'System', value: 'system-ui, sans-serif' },
];

export const DEFAULT_OVERLAY_STYLE: OverlayStyle = {
  width: 400,
  height: 640,
  sources: ['twitch', 'kick', 'youtube', 'tiktok'],
  sourceTag: 'dot',
  fontFamily: FONT_OPTIONS[0].value,
  fontSize: 15,
  lineHeight: 1.4,
  messageGap: 6,
  emoteScale: 1,
  badgeScale: 1,
  showBadges: true,
  showTimestamps: false,
  bodyTextColor: '#ffffff',
  textShadow: true,
  textShadowColor: '#000000',
  textShadowSize: 2,
  textShadowOpacity: 0.85,
  shadowOnText: true,
  shadowOnNames: true,
  shadowOnBadges: false,
  shadowDarkText: false,
  shadowDarkNames: false,
  shadowDarkBadges: false,
  textAlign: 'left',
  fontWeight: 400,
  textItalic: false,
  textStrikethrough: false,
  background: 'transparent',
  backgroundColor: '#0e0e10',
  backgroundOpacity: 0.8,
  eventStyle: 'plain',
  eventFill: false,
  eventAnimation: 'none',
  eventAnimateRepeat: false,
  cheerDisplay: 'message',
  seventvEmoteChanges: true,
  hideBots: false,
  hiddenEvents: [],
  hiddenProviderEvents: [],
  superchatCurrency: '',
  blockedUsers: {},
  hideCommands: false,
  commandFilters: [{ value: '!', mode: 'prefix' }],
  showPaints: true,
  showThirdPartyBadges: true,
  showAtmospheres: true,
  hiddenBadgeProviders: [],
  shownBadgeProviders: [],
  badgeLimit: 0,
  hiddenTwitchBadgeCategories: [],
  ffzCustomRoleBadges: false,
  emojiStyle: 'apple',
  bubble: false,
  bubbleShape: 'rounded',
  bubbleRadius: 10,
  bubbleColor: '#0e0e10',
  bubbleOpacity: 0.55,
  firstTimeColor: '',
  eventOutlineColor: '',
  hidePhrases: [],
  hideLinkOnly: false,
  maxMessageAgeSec: 0,
  maxMessageLines: 0,
  showAvatars: true,
  showAtSign: true,
  readableNameColors: true,
  showReplies: true,
  replyStyle: 'full',
  linkStyle: 'accent',
  linkColor: '',
  linkUnderline: true,
  showPersonalEmotes: true,
  blurUnlisted7tvEmotes: false,
  eventTemplates: {},
  firstTimeStyle: 'off',
  firstTimeFill: false,
  firstTimeAnimation: 'none',
  firstTimeAnimateRepeat: false,
  direction: 'newBottom',
  entrance: 'fade',
  restoreOnReload: false,
  loadRecentChat: false,
  modCommands: true,
  giantEmotes: true,
  giantEmoteAlign: 'center',
  showGifs: true,
  gifScale: 1,
  showUploadedImages: false,
  uploadedImageScale: 1,
  uploadedImagesFrom: 'trusted',
};

export const OVERLAY_LIMITS = {
  // Floors are deliberately low: a short canvas just shows fewer messages, and a
  // low banner strip across a gameplay scene is a real use case.
  width: { min: 160, max: 900 },
  height: { min: 80, max: 1600 },
  fontSize: { min: 10, max: 48 },
  lineHeight: { min: 1, max: 2.2 },
  messageGap: { min: 0, max: 28 },
  emoteScale: { min: 0.5, max: 3 },
  gifScale: { min: 0.5, max: 2 },
  uploadedImageScale: { min: 0.5, max: 3 },
  badgeScale: { min: 0.5, max: 2.5 },
  fontWeight: { min: 300, max: 700 },
  textShadowSize: { min: 0, max: 12 },
  textShadowOpacity: { min: 0, max: 1 },
  backgroundOpacity: { min: 0, max: 1 },
  bubbleOpacity: { min: 0.05, max: 1 },
  bubbleRadius: { min: 0, max: 24 },
  maxMessageAgeSec: { min: 0, max: 600 },
  maxMessageLines: { min: 0, max: 6 },
} as const;

export const decimalsOf = (n: number): number => {
  const s = String(+n.toFixed(6));
  const dot = s.indexOf('.');
  return dot < 0 ? 0 : s.length - dot - 1;
};

/** `scale` turns what the field shows back into the stored value (a 0 to 1
 *  strength shown as 85% types as 85). Null for text that is not a number. */
export function parseSliderInput(text: string, opts: { min: number; max: number; step: number; scale?: number }): number | null {
  const n = parseFloat(text.trim().replace(',', '.'));
  if (!Number.isFinite(n)) return null;
  const { min, max, step } = opts;
  const scale = opts.scale ?? 1;
  const clamp = (v: number) => Math.min(max, Math.max(min, v));
  const snapped = min + Math.round((clamp(n / scale) - min) / step) * step;
  return clamp(+snapped.toFixed(decimalsOf(step)));
}

export const OVERLAY_TEXT_ENTRY_MAX = 200;

/** Longest hidden phrase or command filter an overlay file carries. Entries
 *  saved before new ones were capped at OVERLAY_TEXT_ENTRY_MAX can be longer;
 *  they travel whole up to this length, and a longer one is left out and
 *  reported. The desktop file reader (overlay_file.rs) uses the same number. */
export const OVERLAY_FILE_TEXT_ENTRY_MAX = 1000;

/** The most characters a published overlay's style may serialize to. The
 *  overlay server refuses a bigger one (style_too_large), measuring it as the
 *  length of JSON.stringify of the style it receives. */
export const OVERLAY_STYLE_MAX_CHARS = 16_000;

export const overlayStyleTooLarge = (style: unknown): boolean =>
  JSON.stringify(style ?? {}).length > OVERLAY_STYLE_MAX_CHARS;

export function sanitizeCommandFilters(raw: unknown): { value: string; mode: 'prefix' | 'exact' }[] {
  if (!Array.isArray(raw)) return [];
  const out: { value: string; mode: 'prefix' | 'exact' }[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    let value = '';
    let mode: 'prefix' | 'exact' = 'prefix';
    if (typeof item === 'string') {
      value = item.trim();
      mode = /[a-z0-9]/i.test(value) ? 'exact' : 'prefix';
    } else if (item && typeof item === 'object') {
      const rec = item as { value?: unknown; mode?: unknown };
      value = String(rec.value ?? '').trim();
      mode = rec.mode === 'exact' ? 'exact' : 'prefix';
    }
    if (!value) continue;
    const key = `${mode}:${value.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ value, mode });
  }
  return out;
}

const RETIRED_SHADOW_KEYS = [
  'badgeShadow', 'badgeShadowColor', 'badgeShadowSize', 'badgeShadowOpacity',
  'nameShadow', 'nameShadowColor', 'nameShadowSize', 'nameShadowOpacity', 'nameShadowStyle',
  'textShadowStyle',
] as const;

const shadowParts = (s: OverlayStyle): Pick<OverlayStyle, 'textShadow' | 'shadowOnText' | 'shadowOnNames' | 'shadowOnBadges'> => {
  if (typeof s.shadowOnText === 'boolean') {
    return { textShadow: s.textShadow, shadowOnText: s.shadowOnText, shadowOnNames: s.shadowOnNames !== false, shadowOnBadges: s.shadowOnBadges === true };
  }
  const old = s as { badgeShadow?: unknown; nameShadow?: unknown };
  const badges = old.badgeShadow === true;
  const names = old.nameShadow === true;
  const partOnly = s.textShadow === false && (badges || names);
  return { textShadow: partOnly ? true : s.textShadow, shadowOnText: !partOnly, shadowOnNames: partOnly ? names : true, shadowOnBadges: badges };
};

export const clampOverlayStyle = (s: OverlayStyle): OverlayStyle => {
  const clamp = (v: number, lo: number, hi: number) =>
    Math.min(hi, Math.max(lo, v));
  const phrases: string[] = [];
  const seenPhrases = new Set<string>();
  for (const p of Array.isArray(s.hidePhrases) ? s.hidePhrases : []) {
    const v = String(p ?? '').trim();
    const key = v.toLowerCase();
    if (!v || seenPhrases.has(key)) continue;
    seenPhrases.add(key);
    phrases.push(v);
    if (phrases.length >= 100) break;
  }
  const providerEvents = new Set(
    (Array.isArray(s.hiddenProviderEvents) ? s.hiddenProviderEvents : [])
      .filter((k) => typeof k === 'string' && k.includes(':')),
  );
  for (const cat of Array.isArray(s.hiddenEvents) ? s.hiddenEvents : []) {
    for (const [provider, cats] of Object.entries(PROVIDER_EVENT_CATEGORIES)) {
      if ((cats ?? []).includes(cat as EventCategory)) providerEvents.add(`${provider}:${cat}`);
    }
  }
  const kept: OverlayStyle & Record<string, unknown> = { ...s };
  for (const key of RETIRED_SHADOW_KEYS) delete kept[key];
  return {
    ...kept,
    commandFilters: sanitizeCommandFilters(s.commandFilters),
    hidePhrases: phrases,
    hiddenEvents: [],
    hiddenProviderEvents: Array.from(providerEvents),
    badgeLimit: typeof s.badgeLimit === 'number' ? badgeFoldLimit(s.badgeLimit) : DEFAULT_OVERLAY_STYLE.badgeLimit,
    hiddenTwitchBadgeCategories: Array.from(new Set(
      (Array.isArray(s.hiddenTwitchBadgeCategories) ? s.hiddenTwitchBadgeCategories : [])
        .filter((id) => TWITCH_BADGE_CATEGORIES.some((c) => c.id === id)),
    )),
    shownBadgeProviders: Array.from(new Set(
      (Array.isArray(s.shownBadgeProviders) ? s.shownBadgeProviders : [])
        .filter((id) => typeof id === 'string' && OPT_IN_BADGE_PROVIDERS.has(id)),
    )),
    bubbleOpacity: clamp(s.bubbleOpacity ?? 0.55, OVERLAY_LIMITS.bubbleOpacity.min, OVERLAY_LIMITS.bubbleOpacity.max),
    bubbleRadius: Math.round(clamp(s.bubbleRadius ?? 10, OVERLAY_LIMITS.bubbleRadius.min, OVERLAY_LIMITS.bubbleRadius.max)),
    maxMessageAgeSec: Math.round(clamp(s.maxMessageAgeSec ?? 0, OVERLAY_LIMITS.maxMessageAgeSec.min, OVERLAY_LIMITS.maxMessageAgeSec.max)),
    maxMessageLines: Math.round(clamp(s.maxMessageLines ?? 0, OVERLAY_LIMITS.maxMessageLines.min, OVERLAY_LIMITS.maxMessageLines.max)),
    width: Math.round(clamp(s.width, OVERLAY_LIMITS.width.min, OVERLAY_LIMITS.width.max)),
    height: Math.round(clamp(s.height, OVERLAY_LIMITS.height.min, OVERLAY_LIMITS.height.max)),
    fontSize: clamp(s.fontSize, OVERLAY_LIMITS.fontSize.min, OVERLAY_LIMITS.fontSize.max),
    lineHeight: clamp(s.lineHeight, OVERLAY_LIMITS.lineHeight.min, OVERLAY_LIMITS.lineHeight.max),
    messageGap: clamp(s.messageGap, OVERLAY_LIMITS.messageGap.min, OVERLAY_LIMITS.messageGap.max),
    emoteScale: clamp(s.emoteScale, OVERLAY_LIMITS.emoteScale.min, OVERLAY_LIMITS.emoteScale.max),
    badgeScale: clamp(s.badgeScale, OVERLAY_LIMITS.badgeScale.min, OVERLAY_LIMITS.badgeScale.max),
    backgroundOpacity: clamp(s.backgroundOpacity, OVERLAY_LIMITS.backgroundOpacity.min, OVERLAY_LIMITS.backgroundOpacity.max),
    giantEmotes: s.giantEmotes !== false,
    giantEmoteAlign:
      s.giantEmoteAlign === 'left' || s.giantEmoteAlign === 'right' || s.giantEmoteAlign === 'inline'
        ? s.giantEmoteAlign
        : 'center',
    showGifs: s.showGifs !== false,
    ffzCustomRoleBadges: s.ffzCustomRoleBadges === true,
    seventvEmoteChanges: s.seventvEmoteChanges !== false,
    gifScale: clamp(
      Number.isFinite(s.gifScale) ? s.gifScale : 1,
      OVERLAY_LIMITS.gifScale.min,
      OVERLAY_LIMITS.gifScale.max,
    ),
    showUploadedImages: s.showUploadedImages === true,
    uploadedImageScale: clamp(
      Number.isFinite(s.uploadedImageScale) ? s.uploadedImageScale : 1,
      OVERLAY_LIMITS.uploadedImageScale.min,
      OVERLAY_LIMITS.uploadedImageScale.max,
    ),
    uploadedImagesFrom: s.uploadedImagesFrom === 'everyone' ? 'everyone' : 'trusted',
    textAlign: s.textAlign === 'center' || s.textAlign === 'right' ? s.textAlign : 'left',
    cheerDisplay: s.cheerDisplay === 'event' ? 'event' : 'message',
    fontWeight:
      Math.round(clamp(s.fontWeight ?? 400, OVERLAY_LIMITS.fontWeight.min, OVERLAY_LIMITS.fontWeight.max) / 100) * 100,
    textItalic: s.textItalic === true,
    textStrikethrough: s.textStrikethrough === true,
    textShadowColor: (s.textShadowColor || '').trim() || '#000000',
    textShadowSize: clamp(s.textShadowSize ?? 2, OVERLAY_LIMITS.textShadowSize.min, OVERLAY_LIMITS.textShadowSize.max),
    textShadowOpacity: clamp(s.textShadowOpacity ?? 0.85, OVERLAY_LIMITS.textShadowOpacity.min, OVERLAY_LIMITS.textShadowOpacity.max),
    shadowDarkText: typeof s.shadowDarkText === 'boolean' ? s.shadowDarkText : (s as { textShadowStyle?: unknown }).textShadowStyle === 'thick',
    shadowDarkNames: typeof s.shadowDarkNames === 'boolean' ? s.shadowDarkNames : (s as { textShadowStyle?: unknown }).textShadowStyle === 'thick',
    shadowDarkBadges: s.shadowDarkBadges === true,
    ...shadowParts(s),
    replyStyle:
      s.replyStyle === 'mention' || s.replyStyle === 'off' || s.replyStyle === 'full'
        ? s.replyStyle
        : s.showReplies === false
          ? 'off'
          : 'full',
    linkStyle: s.linkStyle === 'plain' ? 'plain' : 'accent',
    linkColor: (s.linkColor || '').trim(),
    linkUnderline: s.linkUnderline !== false,
    showPersonalEmotes: s.showPersonalEmotes !== false,
    blurUnlisted7tvEmotes: s.blurUnlisted7tvEmotes === true,
    eventTemplates: sanitizeEventTemplates(s.eventTemplates),
  };
};

// CSS `font-family` only matches an installed font by its FAMILY name
// ("Montserrat"), never by the FACE name ("Montserrat Bold") or PostScript name
// ("Montserrat-Bold") that Windows shows, in Chromium (OBS, WebView2, browsers).
// `local()` inside an @font-face does match them, so a custom font gets an alias
// family of local() lookups placed right after the typed name: a real family
// name still wins, and a face or PostScript name resolves too.

/** Generic CSS family keywords: never a webfont load, never an alias. */
const GENERIC_FONT_FAMILIES = new Set([
  'system-ui', 'ui-sans-serif', 'ui-monospace', 'ui-serif', 'sans-serif', 'serif',
  'monospace', 'cursive', 'fantasy', '-apple-system', 'blinkmacsystemfont',
  'inherit', 'initial', 'unset',
]);

export function splitFontFamilies(ff: string): string[] | null {
  const parts: string[] = [];
  let cur = '';
  let quote: string | null = null;
  for (let i = 0; i < ff.length; i++) {
    const c = ff[i];
    if (quote) {
      cur += c;
      if (c === '\\' && i + 1 < ff.length) cur += ff[++i];
      else if (c === quote) quote = null;
    } else if (c === '"' || c === "'") {
      quote = c;
      cur += c;
    } else if (c === ',') {
      parts.push(cur.trim());
      cur = '';
    } else {
      cur += c;
    }
  }
  if (quote) return null;
  parts.push(cur.trim());
  return parts.filter(Boolean);
}

export const primaryFontFamily = (ff: string): string => {
  const first = (splitFontFamilies(ff || '') ?? [(ff || '').split(',')[0]])[0] ?? '';
  const quoted = /^(["'])([\s\S]*)\1$/.exec(first.trim());
  return quoted ? quoted[2] : first.trim().replace(/^["']|["']$/g, '');
};

export const isCustomFontFamily = (fam: string): boolean =>
  !!fam && !GENERIC_FONT_FAMILIES.has(fam.toLowerCase());

const shortHash = (s: string): string => {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
};

/** The readable part keeps only ASCII letters and digits, so the hash of the full
 *  name keeps apart two names that share it (every Japanese name). */
export const localFontAlias = (family: string): string => {
  const slug = family.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40).replace(/^-+|-+$/g, '');
  return `sn-local-${slug ? `${slug}-` : ''}${shortHash(family)}`;
};

const cssString = (s: string): string =>
  `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/[\n\r\f]/g, ' ')}'`;

/** The face claims every weight, so a name typed as a Bold face draws bold names
 *  in that face as it is instead of thickening it a second time. */
export function localFontFaceCss(family: string): string {
  const compact = family.replace(/\s+/g, '');
  const names = Array.from(new Set([family, `${family} Regular`, compact, `${compact}-Regular`]));
  return `@font-face{font-family:${cssString(localFontAlias(family))};src:${names.map((n) => `local(${cssString(n)})`).join(',')};font-weight:100 900;}`;
}

/** Most recently used last, at most `max`, so the oldest gives way first. */
export function touchLocalFontAliases(current: readonly string[], family: string, max: number): string[] {
  const next = current.filter((f) => f !== family);
  next.push(family);
  return next.length > max ? next.slice(next.length - max) : next;
}

export function overlayFontStack(fontFamily: string): string {
  const parts = splitFontFamilies(fontFamily || '');
  if (!parts || parts.length === 0) return fontFamily;
  const fam = primaryFontFamily(fontFamily);
  if (!isCustomFontFamily(fam)) return fontFamily;
  return [parts[0], `'${localFontAlias(fam)}'`, ...parts.slice(1)].join(', ');
}

export interface SeventvEmoteChange {
  action: 'added' | 'removed' | 'renamed';
  actor: string;
  /** The emote's name in the set (the new name for a rename). */
  name: string;
  oldName?: string;
  emoteUrl?: string;
  /** True when 7TV marks the emote unlisted (`listed === false`). */
  isUnlisted?: boolean;
}

export const seventvEmoteImageUrl = (id: string): string => `https://cdn.7tv.app/emote/${id}/3x.webp`;

/** From a 7TV EventAPI `emote_set.update` body: `pushed` rows were added, `pulled`
 *  removed, and an `updated` row whose name changed was renamed (a flag-only
 *  update is not a change a viewer sees). */
export function seventvChangesFromDispatch(body: unknown): SeventvEmoteChange[] {
  const b = body as {
    actor?: { display_name?: unknown; username?: unknown } | null;
    pushed?: unknown;
    pulled?: unknown;
    updated?: unknown;
  } | null;
  if (!b || typeof b !== 'object') return [];
  const actorRaw = b.actor?.display_name || b.actor?.username;
  const actor = typeof actorRaw === 'string' && actorRaw.trim() ? actorRaw.trim() : 'Someone';
  type Row = { key?: unknown; value?: unknown; old_value?: unknown };
  const rows = (list: unknown): Row[] =>
    Array.isArray(list) ? (list as Row[]).filter((c) => c && c.key === 'emotes') : [];
  const emote = (v: unknown): { id?: string; name?: string; isUnlisted?: boolean } => {
    const e = v as { id?: unknown; name?: unknown; data?: { id?: unknown; listed?: unknown } } | null;
    const id = typeof e?.id === 'string' ? e.id : typeof e?.data?.id === 'string' ? e.data.id : undefined;
    const isUnlisted = e?.data?.listed === false ? true : undefined;
    return { id, name: typeof e?.name === 'string' ? e.name : undefined, isUnlisted };
  };
  const out: SeventvEmoteChange[] = [];
  for (const r of rows(b.pushed)) {
    const e = emote(r.value);
    if (e.name) {
      out.push({
        action: 'added',
        actor,
        name: e.name,
        ...(e.id ? { emoteUrl: seventvEmoteImageUrl(e.id) } : {}),
        ...(e.isUnlisted ? { isUnlisted: true } : {}),
      });
    }
  }
  for (const r of rows(b.pulled)) {
    const e = emote(r.old_value);
    if (e.name) {
      out.push({
        action: 'removed',
        actor,
        name: e.name,
        ...(e.id ? { emoteUrl: seventvEmoteImageUrl(e.id) } : {}),
        ...(e.isUnlisted ? { isUnlisted: true } : {}),
      });
    }
  }
  for (const r of rows(b.updated)) {
    const before = emote(r.old_value);
    const after = emote(r.value);
    if (!after.name || !before.name || after.name === before.name) continue;
    const id = after.id ?? before.id;
    const isUnlisted = after.isUnlisted ?? before.isUnlisted;
    out.push({
      action: 'renamed',
      actor,
      name: after.name,
      oldName: before.name,
      ...(id ? { emoteUrl: seventvEmoteImageUrl(id) } : {}),
      ...(isUnlisted ? { isUnlisted: true } : {}),
    });
  }
  return out;
}

/** FFZ's moderator art is a white glyph its own client draws on the moderator
 *  badge's green square. */
export const FFZ_MOD_BACKDROP = '#34AE0A';

const FFZ_ROOM_BADGE_CDN = 'https://cdn.frankerfacez.com/room-badge/';

/** From the room payload (`/v1/room/id/{id}`: `room.mod_urls`, `room.vip_badge`,
 *  each `{"1","2","4"}`). Rooms that list only "1" still serve every scale on
 *  FFZ's room-badge CDN, so the 4x address is built from the listed one. */
export function ffzRoomRoleArt(payload: unknown): { moderator: string | null; vip: string | null } {
  const room = (payload as { room?: Record<string, unknown> } | null)?.room;
  const pick = (urls: unknown): string | null => {
    if (!urls || typeof urls !== 'object') return null;
    const listed = (scale: string): string | null => {
      const u = (urls as Record<string, unknown>)[scale];
      return typeof u === 'string' && u.startsWith('https://') ? u : null;
    };
    const direct = listed('4');
    if (direct) return direct;
    const any = listed('2') ?? listed('1');
    if (!any) return null;
    return any.startsWith(FFZ_ROOM_BADGE_CDN) ? `${any.slice(0, any.lastIndexOf('/'))}/4` : any;
  };
  return { moderator: pick(room?.mod_urls), vip: pick(room?.vip_badge) };
}

export function pngDimensions(bytes: Uint8Array): { w: number; h: number } | null {
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (bytes.length < 24 || sig.some((b, i) => bytes[i] !== b)) return null;
  if (String.fromCharCode(bytes[12], bytes[13], bytes[14], bytes[15]) !== 'IHDR') return null;
  const read = (o: number) => ((bytes[o] << 24) | (bytes[o + 1] << 16) | (bytes[o + 2] << 8) | bytes[o + 3]) >>> 0;
  const w = read(16);
  const h = read(20);
  return w > 0 && h > 0 ? { w, h } : null;
}

/** Radius is side / 9, FFZ's own shape: the same finished badge the app paints. */
export function badgeWithBackdrop(png: Uint8Array, color: string): string | null {
  if (!/^#[0-9a-f]{6}$/i.test(color)) return null;
  const size = pngDimensions(png);
  if (!size) return null;
  let bin = '';
  for (let i = 0; i < png.length; i++) bin += String.fromCharCode(png[i]);
  const glyph = btoa(bin);
  const radius = Math.min(size.w, size.h) / 9;
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size.w}" height="${size.h}" viewBox="0 0 ${size.w} ${size.h}">` +
    `<rect width="${size.w}" height="${size.h}" rx="${radius}" fill="${color}"/>` +
    `<image width="${size.w}" height="${size.h}" href="data:image/png;base64,${glyph}"/></svg>`;
  return `data:image/svg+xml;base64,${btoa(svg)}`;
}
