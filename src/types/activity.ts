import type { ProviderId } from './providers';

// A normalized, cross-platform non-chat channel event. It lives in the MultiChat
// Activity feed only and never touches normal single-channel chat.

export type ActivityKind =
  | 'follow'
  | 'sub'
  | 'resub'
  | 'subgift'
  | 'giftbomb'
  | 'raid'
  | 'bits'
  | 'superchat'
  | 'supersticker'
  | 'membership'
  | 'member_milestone'
  | 'gift'
  | 'like'
  | 'share'
  | 'join'
  | 'host'
  | 'rant'
  | 'channelpoints'
  | 'hypetrain'
  | 'stream_online'
  | 'stream_offline'
  | 'other';

export interface ActivityActor {
  id?: string;
  username: string;
  display_name?: string;
  color?: string;
  avatar_url?: string;
  // Twitch badges captured at event time; 7TV/third-party badges + paints are
  // looked up live from the cosmetics store by id, so they aren't stored here.
  badges?: Array<{
    key: string;
    info?: { title?: string; image_url_1x?: string; image_url_2x?: string; image_url_4x?: string };
  }>;
}

export interface ActivityEvent {
  // Stable de-dup id. Synthesized when the source provides none.
  id: string;
  provider: ProviderId;
  // Composite source key "<provider>:<channel>".
  channel: string;
  channel_display?: string;
  timestamp: string; // ISO 8601
  kind: ActivityKind;
  actor: ActivityActor;
  // Only the fields relevant to `kind` are set.
  amount?: number; // bits, super chat amount, rant amount
  currency?: string;
  tier?: string;
  months?: number; // resub cumulative months ("what they're at now")
  streak?: number; // resub consecutive-month streak (0/absent when not shared)
  viewers?: number;
  gift_name?: string;
  gift_count?: number; // gift combo count
  gift_image_url?: string;
  like_count?: number; // TikTok hearts in this batch
  message?: string;
  system_text?: string;
}
