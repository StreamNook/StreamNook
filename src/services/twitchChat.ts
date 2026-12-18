import { parseBadges } from './twitchBadges';
import type { SongMatch } from '../utils/songId';
import type { ProviderId } from '../types/providers';
import { kickBadgeImage } from '../utils/kickBadges';
import type { HeldRowData } from '../stores/automodStore';
import type { LegendaryPull } from '../utils/legendaryName';

/** The card kind a link's shape all but always gets (Rust `expected_card`), so
 *  its loading card holds exactly that card's room. */
export type LinkCardShape =
  | 'youtube'
  | 'clip'
  | 'vod'
  | 'youtube_channel'
  | 'tweet'
  | 'discord'
  | 'steam'
  | 'spotify'
  | 'instagram'
  | 'generic';

export type MessageSegment =
  | { type: 'text'; content: string }
  // `local_path`: the emote's disk file at this window's 7TV size, on history
  // rows (Rust stamps it; absent otherwise).
  | { type: 'emote'; content: string; emote_id?: string; emote_url: string; is_zero_width?: boolean; modifier_flags?: number; is_personal?: boolean; local_path?: string; is_unlisted?: boolean }
  | { type: 'emoji'; content: string; emoji_url: string }
  // `card`: the preview card kind this link's shape all but always gets; absent
  // when it may have none. `label`: the short form a row prints when links are
  // shortened (absent on rows from before Rust stamped it).
  | { type: 'link'; content: string; url: string; card?: LinkCardShape; label?: string }
  // `@name`, cut out of the text in Rust: `content` as typed ("@Call of Duty"),
  // `login` the chatter it names.
  | { type: 'mention'; content: string; login: string }
  | { type: 'cheermote'; content: string; prefix: string; bits: number; tier: string; color: string; cheermote_url: string }
  // Twitch chat GIF (GIPHY-backed). `content` is the bracketed description the
  // message text carries at the GIF's span; the URL must be used as sent.
  | { type: 'gif'; content: string; gif_id: string; gif_url: string };

export interface BackendReplyInfo {
  parent_msg_id: string;
  parent_display_name: string;
  parent_msg_body: string;
  parent_user_id: string;
  parent_user_login: string;
  /** The parent author's name as rows show it, stamped by Rust. */
  parent_shown_name?: string;
  /** The parent author's chat color as their rows wear it, stamped by Rust. */
  parent_color?: string;
  /** The quoted parent tokenized by Rust with the channel it was said in. */
  parent_segments?: MessageSegment[];
}

export interface MessageMetadata {
  is_action: boolean;
  is_mentioned: boolean;
  is_first_message: boolean;
  formatted_timestamp?: string;
  formatted_timestamp_with_seconds?: string;
  reply_info?: BackendReplyInfo;
  source_room_id?: string;
  is_from_shared_chat: boolean;
  msg_type?: string;
  bits_amount?: number;
  system_message?: string;
  /** True when the Rust rule engine evaluated this message: the fields below
   *  are authoritative and the row runs no matcher of its own. */
  rules_evaluated?: boolean;
  is_reply_to_me?: boolean;
  /** The signed-in account sent it, on whichever platform the row is from. */
  is_own?: boolean;
  /** First matching highlight rule (phrase, user, or badge), if any. */
  highlight?: HighlightStamp;
  /** Built-in event tint (raid, returning chatter, first message, self). */
  built_in?: BuiltInStamp;
  streamnook_tier?: StreamnookTierStamp;
  /** Ids of the user's saved filters this message satisfies. */
  filter_ids?: string[];
  /** Sender's low-trust status in this channel (moderators only). */
  suspicious?: 'monitored' | 'restricted' | string;
  from_backfill?: boolean;
  /** The author's name as every row type shows it, stamped by Rust (the
   *  viewer's nickname override is applied on top at render). */
  shown_name?: string;
  /** The body has plain words besides its emotes, stamped by Rust. */
  has_words?: boolean;
  /** The chat event this row is, as `provider:category`, stamped by the Rust
   *  rule engine (`chat_row_view::stamp_kind`). Absent on ordinary messages. */
  event_key?: string;
  /** The chat buffer keeps this row past its natural scroll-off for a while
   *  (Rust `chat_row_view::retained`). Absent when false. */
  retain?: boolean;
  scrollbar_mark?: ScrollbarMarkStamp;
  /** The emotes an Emote Chest share pulled, rarest first (Rust parses the notice). */
  legendary_pulls?: LegendaryPull[];
}

/** Kinds a chat row can be marked with on the scrollbar. Rust stamps every
 *  kind but `pinned`, which the page adds from the channel's pinned ids. */
export type ScrollbarMarkKind =
  | 'mention'
  | 'reply'
  | 'highlight'
  | 'pinned'
  | 'announcement'
  | 'sub'
  | 'redeem'
  | 'raid'
  | 'first_time';

export interface ScrollbarMarkStamp {
  kind: ScrollbarMarkKind;
  /** The row's own tint colour; absent means the kind's theme colour. */
  color?: string;
}

export interface HighlightStamp {
  rule_id: string;
  kind: 'phrase' | 'user' | 'badge' | 'automation';
  color: string;
  sound_id?: string | null;
  cooldown_ms: number;
  /** Keep tinted: hold the rule's color while the row is on screen. */
  hold?: boolean;
}

export interface BuiltInStamp {
  kind: 'raider' | 'returning' | 'first_time' | 'self';
  color: string;
  label: string;
}

export interface StreamnookTierStamp {
  tier: 'ethereal' | 'mythic' | string;
  color: string;
}

/** An own row's send state, with what a Resend or Put in box needs. */
export interface OwnSendState {
  state: 'sending' | 'unconfirmed' | 'refused' | 'held';
  /** Why Twitch did not post it, in plain words (refused rows). */
  reason?: string;
  /** The chat key the line was sent to. */
  channel: string;
  /** The line as it was sent. */
  text: string;
  /** The message it replied to, or null. */
  replyTo: string | null;
  /** A moderator turned it down: the row offers Put in box, never Resend. */
  putOnly?: boolean;
}

export interface BackendChatMessage {
  id: string;
  /** Set on a row this window built for a message the user sent (Rust's
   *  `build_own_chat_message`). Twitch never echoes the primary account's own
   *  message back, so this row is the lasting one: USERSTATE repaints its badges
   *  and colour, and the Helix id replaces its provisional `local-` id. */
  own_optimistic?: boolean;
  /** Where an own row stands when Twitch has not simply taken it: still
   *  waiting on Twitch, unanswered for long enough that it may not have posted,
   *  or refused. Absent on an ordinary row. */
  own_send?: OwnSendState;
  username: string;
  display_name: string;
  color?: string;
  user_id: string;
  timestamp: string;
  content: string;
  /** Source platform; absent means twitch (back-compat with pre-multi-platform messages). */
  provider?: ProviderId;
  /** Composite source key the message was published on ("youtube:slug", "kick:slug",
   *  or a bare Twitch login). */
  channel?: string;
  badges: Array<{
    name: string;
    version: string;
    image_url_1x?: string;
    image_url_2x?: string;
    image_url_4x?: string;
    title?: string;
    description?: string;
  }>;
  /** No longer serialized by the backend (the `emotes` tag and `segments`
   *  carry everything); optional so old cached objects still typecheck. */
  emotes?: Array<{ id: string; start: number; end: number; url: string }>;
  /** No longer serialized by the backend - the ResizeObserver measurement is
   *  authoritative and nothing reads this. */
  layout?: { height: number; width: number; has_reply?: boolean; is_first_message?: boolean };
  tags: { [key: string]: string };
  /** The badges carry Twitch's art in three sizes and a title, resolved in Rust
   *  (a pinned mention from a chat this window never joined): drawn as they are,
   *  never looked up in this window's badge cache. */
  badges_resolved?: boolean;
  segments?: MessageSegment[];
  metadata?: MessageMetadata;
  // Local-only: the "/song" result card (album art + clickable service links).
  songCard?: SongMatch;
  // Local-only: a message AutoMod held, drawn with Allow and Deny (phones).
  automodHeld?: HeldRowData;
}

export interface ReplyInfo {
  parentMsgId: string;
  parentDisplayName: string;
  parentMsgBody: string;
  parentUserId: string;
  parentUserLogin: string;
  /** The parent author's shown name, when Rust stamped one. */
  parentShownName?: string;
  /** The parent author's chat color, when Rust has seen them speak. */
  parentColor?: string;
  /** Rust's segments for the quoted parent, when the row carries them. */
  parentSegments?: MessageSegment[];
}

// Structured backend rows are parsed at least twice per message today (the
// ChatWidget side-effect loop and the row's own render memo), and both derive
// channelId from the row's own tags - so one cache entry per object is
// correct. Keyed by object identity: upgrades replace the object, so a stale
// entry can never be served. Raw IRC strings stay uncached (cheap, and their
// channelId can vary by caller).
const parsedObjCache = new WeakMap<object, ReturnType<typeof parseMessageUncached>>();

export const parseMessage = (raw: string | BackendChatMessage, channelId?: string) => {
  if (typeof raw !== 'string') {
    const hit = parsedObjCache.get(raw);
    if (hit) return hit;
    const parsed = parseMessageUncached(raw, channelId);
    parsedObjCache.set(raw, parsed);
    return parsed;
  }
  return parseMessageUncached(raw, channelId);
};

const parseMessageUncached = (raw: string | BackendChatMessage, channelId?: string) => {
  if (typeof raw !== 'string') {
    const tags = new Map<string, string>(Object.entries(raw.tags));

    const badgeStr = raw.badges.map(b => `${b.name}/${b.version}`).join(',');

    const sourceRoomId = raw.metadata?.source_room_id || tags.get('source-room-id');
    const effectiveChannelId = sourceRoomId || channelId;
    // Non-Twitch providers carry their own badge images (baked URLs, or for Kick
    // global types a bundled icon). Bypass the Twitch badge cache, which is keyed
    // by Twitch badge names and would mis-resolve or drop them.
    let badgeData: ReturnType<typeof parseBadges>;
    if (raw.badges_resolved && (!raw.provider || raw.provider === 'twitch')) {
      // Rust resolved this Twitch row's badge art (all three sizes and the title):
      // draw exactly that. A badge it found no art for is left out, as the cache
      // would have left it out.
      badgeData = [];
      for (const b of raw.badges) {
        const x2 = b.image_url_2x || b.image_url_1x || b.image_url_4x;
        if (!x2) continue;
        badgeData.push({
          key: `${b.name}/${b.version}`,
          info: {
            id: b.version,
            image_url_1x: b.image_url_1x || x2,
            image_url_2x: x2,
            image_url_4x: b.image_url_4x || x2,
            title: b.title,
            description: b.description,
          },
        });
      }
    } else if (raw.provider && raw.provider !== 'twitch') {
      // Non-Twitch providers carry their own already-resolved badge images
      // (Kick: baked badges_v2 art + custom/default subscriber art; YouTube:
      // real per-tier member badge art), so build badgeData directly instead of
      // going through the Twitch badge cache. Kick's icon-only role badges get
      // bundled art here; YouTube's moderator and verified art rides the badge's
      // image_url from Rust (youtube.rs parse_badges), and its owner has no badge
      // (the name wears a gold pill instead).
      badgeData = [];
      for (const b of raw.badges) {
        const url = b.image_url_1x || (raw.provider === 'kick' ? kickBadgeImage(b.name) : undefined);
        if (url) {
          badgeData.push({
            key: `${b.name}/${b.version}`,
            // `provider` marks these as the platform's own badges, so a click
            // opens the spotlight card and never the Twitch badge page.
            info: { localUrl: url, image_url_1x: url, image_url_4x: url, title: b.title, provider: raw.provider },
          });
        }
      }
    } else {
      badgeData = parseBadges(badgeStr, effectiveChannelId);
      // A Shared Chat partner row's channel badges arrive with that room's own
      // art (Rust reads the partner's badge set); that art wins over the cache.
      if (raw.metadata?.is_from_shared_chat) {
        badgeData = badgeData.map((entry, i) => {
          const carried = raw.badges[i];
          if (!carried?.image_url_1x) return entry;
          return {
            ...entry,
            info: {
              ...(entry.info ?? {}),
              image_url_1x: carried.image_url_1x,
              image_url_2x: carried.image_url_2x ?? carried.image_url_1x,
              image_url_4x: carried.image_url_4x ?? carried.image_url_1x,
              title: carried.title ?? entry.info?.title,
            },
          };
        });
      }
    }

    let replyInfo: ReplyInfo | undefined;
    if (raw.metadata?.reply_info) {
      const ri = raw.metadata.reply_info;
      replyInfo = {
        parentMsgId: ri.parent_msg_id,
        parentDisplayName: ri.parent_display_name,
        parentMsgBody: ri.parent_msg_body,
        parentUserId: ri.parent_user_id,
        parentUserLogin: ri.parent_user_login,
        parentShownName: ri.parent_shown_name,
        parentColor: ri.parent_color,
        parentSegments: ri.parent_segments,
      };
    } else {
      const replyParentMsgId = tags.get('reply-parent-msg-id');
      if (replyParentMsgId) {
        replyInfo = {
          parentMsgId: replyParentMsgId,
          parentDisplayName: tags.get('reply-parent-display-name') || '',
          parentMsgBody: tags.get('reply-parent-msg-body')?.replace(/\\s/g, ' ') || '',
          parentUserId: tags.get('reply-parent-user-id') || '',
          parentUserLogin: tags.get('reply-parent-user-login') || '',
        };
      }
    }

    let isAction = raw.metadata?.is_action ?? false;
    let content = raw.content;

    if (!raw.metadata && content.startsWith('\u0001ACTION ') && content.endsWith('\u0001')) {
      isAction = true;
      content = content.slice(8, -1);
    }

    // The UI already shows reply context, so the leading @username is redundant
    if (replyInfo && replyInfo.parentUserLogin) {
      const mentionPattern = new RegExp(`^@${replyInfo.parentUserLogin}\\s*`, 'i');
      content = content.replace(mentionPattern, '').trim();
    }

    return {
      tags,
      username: raw.username,
      // The structured backend message carries the cased display name in its own
      // field; the renderer prefers it over the lowercase login. (For Twitch the
      // display-name tag already covers this; for Kick the login is the lowercase
      // slug, so this is what shows the cased "Stone916" instead of "stone916".)
      displayName: raw.display_name,
      provider: raw.provider,
      // The chatter's numeric platform user id (Kick puts it here; Twitch carries
      // it in the user-id tag). Used provider-namespaced for 7TV cosmetics lookup.
      providerUserId: raw.user_id,
      content,
      color: raw.color || tags.get('color') || '#9147FF',
      badges: badgeData,
      emotes: tags.get('emotes') || '',
      replyInfo,
      isAction,
      layout: raw.layout,
      segments: raw.segments,
      metadata: raw.metadata,
      // The composite source key ("youtube:slug", "kick:slug", or a bare Twitch
      // login). The non-Twitch mod commands need the slug to resolve the channel.
      channel: raw.channel || '',
    };
  }

  const tags = new Map<string, string>();
  let message = (raw as string).trim();

  if (raw.startsWith('@')) {
    const tagEnd = raw.indexOf(' ');
    const tagStr = raw.slice(1, tagEnd);
    tagStr.split(';').forEach(pair => {
      const [key, value] = pair.split('=');
      if (key && value !== undefined) {
        tags.set(key, value);
      }
    });
    message = raw.slice(tagEnd + 1).trim();
  }

  const isUserNotice = message.includes('USERNOTICE');

  // Parse IRC message format: :user!user@user.tmi.twitch.tv PRIVMSG #channel :message
  // `username` is the login, as on structured rows; the display name is its
  // own field. A PRIVMSG carries the login in its prefix, a USERNOTICE in `login`.
  let username = tags.get('login') || '';
  if (message.startsWith(':')) {
    const prefixEnd = message.indexOf(' ');
    const prefix = message.slice(1, prefixEnd);
    const userMatch = prefix.match(/^([^!]+)!/);
    if (userMatch && !username) {
      username = userMatch[1].toLowerCase();
    }
    message = message.slice(prefixEnd + 1);
  }
  if (!username) username = tags.get('display-name')?.toLowerCase() || 'unknown';

  let content = '';
  let isAction = false;
  if (isUserNotice) {
    const contentMatch = message.match(/USERNOTICE\s+#\S+\s+:?(.*)$/);
    content = contentMatch ? contentMatch[1] : message;
  } else {
    const contentMatch = message.match(/PRIVMSG\s+#\S+\s+:?(.*)$/);
    content = contentMatch ? contentMatch[1] : message;

    if (content.startsWith('\u0001ACTION ') && content.endsWith('\u0001')) {
      isAction = true;
      content = content.slice(8, -1);
    }
  }

  const sourceBadgeStr = tags.get('source-badges');
  const badgeStr = sourceBadgeStr || tags.get('badges') || '';

  const sourceRoomId = tags.get('source-room-id');
  const effectiveChannelId = sourceRoomId || channelId;

  const badgeData = parseBadges(badgeStr, effectiveChannelId);

  let replyInfo: ReplyInfo | undefined;
  const replyParentMsgId = tags.get('reply-parent-msg-id');
  if (replyParentMsgId) {
    const parentDisplayName = tags.get('reply-parent-display-name') || '';
    const parentMsgBody = tags.get('reply-parent-msg-body')?.replace(/\\s/g, ' ') || '';
    const parentUserId = tags.get('reply-parent-user-id') || '';
    const parentUserLogin = tags.get('reply-parent-user-login') || '';

    replyInfo = {
      parentMsgId: replyParentMsgId,
      parentDisplayName,
      parentMsgBody,
      parentUserId,
      parentUserLogin,
    };

    if (parentUserLogin) {
      const mentionPattern = new RegExp(`^@${parentUserLogin}\\s*`, 'i');
      content = content.replace(mentionPattern, '').trim();
    }
  }

  return {
    tags,
    username,
    displayName: tags.get('display-name'),
    provider: undefined as ProviderId | undefined,
    content,
    color: tags.get('color') || '#9147FF',
    badges: badgeData,
    emotes: tags.get('emotes') || '',
    replyInfo,
    isAction,
    channel: '', // raw IRC path is Twitch-only; channel slug isn't tracked here
  };
};
