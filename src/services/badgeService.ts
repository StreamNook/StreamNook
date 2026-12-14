import { invoke } from '@tauri-apps/api/core';

import { Logger } from '../utils/logger';
// Badge service: a thin wrapper over the Rust backend, which does the API calls,
// caching and parsing. Rust answers in snake_case and nested; these types are
// the camelCase, flat shape the frontend reads.
export interface TwitchBadge {
  id: string;
  setID: string;
  version: string;
  title: string;
  description: string;
  image1x: string;
  image2x: string;
  image4x: string;
  clickAction?: string;
  clickUrl?: string;
  localUrl?: string;
}

export interface ThirdPartyBadge {
  id: string;
  title: string;
  imageUrl: string;
  image1x: string;
  image2x: string;
  image4x: string;
  provider: string;
  link?: string;
  /** What the badge is for, when its provider says (Moltorino and Limerino do). */
  description?: string;
  /** The wear category (the Rust badge's `set_id`): what the provider treats
   *  as one separate thing. A chatter wears one badge per category. Absent
   *  on badges built outside the Rust index; see `wearCategory`. */
  category?: string;
}

export interface UserBadgesResponse {
  displayBadges: TwitchBadge[];
  earnedBadges: TwitchBadge[];
  thirdPartyBadges: ThirdPartyBadge[];
  ivrBadges: any[];
}

interface RustBadgeInfo {
  id: string;
  set_id: string;
  version: string;
  title: string;
  description: string;
  image_1x: string;
  image_2x: string;
  image_4x: string;
  click_action?: string;
  click_url?: string;
}

interface RustUserBadge {
  badge_info: RustBadgeInfo;
  provider: 'twitch' | 'ffz' | 'bttv' | 'chatterino' | 'homies' | 'moltorino' | 'limerino' | 'jilchat' | 'bchat' | 'chatsen' | 'chatty' | 'dankchat' | 'badgehq' | 'chatlee';
}

interface RustUserBadgesResponse {
  display_badges: RustUserBadge[];
  earned_badges: RustUserBadge[];
  third_party_badges: RustUserBadge[];
}

function transformBadge(rustBadge: RustUserBadge): TwitchBadge {
  const info = rustBadge.badge_info;
  return {
    id: info.id,
    setID: info.set_id,
    version: info.version,
    title: info.title,
    description: info.description,
    image1x: info.image_1x,
    image2x: info.image_2x,
    image4x: info.image_4x,
    clickAction: info.click_action,
    clickUrl: info.click_url,
  };
}

/**
 * Twitch and third-party badges for a user, display badges only (the chat path).
 * Profile overlays that need the full earned collection use getAllUserBadgesWithEarned.
 */
export async function getAllUserBadges(
  userId: string,
  username: string,
  channelId: string,
  channelName: string
): Promise<UserBadgesResponse> {
  try {
    const rustResponse: RustUserBadgesResponse = await invoke('get_user_badges_unified', {
      userId,
      username,
      channelId,
      channelName,
    });

    const displayBadges = (rustResponse.display_badges || []).map(transformBadge);
    const earnedBadges = (rustResponse.earned_badges || []).map(transformBadge);

    const thirdPartyBadges: ThirdPartyBadge[] = (rustResponse.third_party_badges || []).map((b: RustUserBadge) => {
      const imageUrl = b.badge_info.image_4x || b.badge_info.image_2x || b.badge_info.image_1x;
      return {
        id: b.badge_info.id,
        title: b.badge_info.title,
        imageUrl,
        image1x: b.badge_info.image_1x || imageUrl,
        image2x: b.badge_info.image_2x || imageUrl,
        image4x: b.badge_info.image_4x || imageUrl,
        provider: b.provider,
        category: b.badge_info.set_id,
        link: b.badge_info.click_url,
        // Only Moltorino and Limerino write descriptions; the rest send "".
        description: b.badge_info.description || undefined,
      };
    });

    return {
      displayBadges,
      earnedBadges,
      thirdPartyBadges,
      ivrBadges: [],
    };
  } catch (error) {
    Logger.error('[badgeService] Failed to get user badges:', error);
    return {
      displayBadges: [],
      earnedBadges: [],
      thirdPartyBadges: [],
      ivrBadges: [],
    };
  }
}

/**
 * Badges for a user with the FULL earned collection (profile overlays). Makes
 * additional GQL queries for every earned badge, including the global collection.
 */
export async function getAllUserBadgesWithEarned(
  userId: string,
  username: string,
  channelId: string,
  channelName: string
): Promise<UserBadgesResponse> {
  try {
    const rustResponse: RustUserBadgesResponse = await invoke('get_user_badges_with_earned_unified', {
      userId,
      username,
      channelId,
      channelName,
    });

    const displayBadges = (rustResponse.display_badges || []).map(transformBadge);
    const earnedBadges = (rustResponse.earned_badges || []).map(transformBadge);

    const thirdPartyBadges: ThirdPartyBadge[] = (rustResponse.third_party_badges || []).map((b: RustUserBadge) => {
      const imageUrl = b.badge_info.image_4x || b.badge_info.image_2x || b.badge_info.image_1x;
      return {
        id: b.badge_info.id,
        title: b.badge_info.title,
        imageUrl,
        image1x: b.badge_info.image_1x || imageUrl,
        image2x: b.badge_info.image_2x || imageUrl,
        image4x: b.badge_info.image_4x || imageUrl,
        provider: b.provider,
        category: b.badge_info.set_id,
        link: b.badge_info.click_url,
        // Only Moltorino and Limerino write descriptions; the rest send "".
        description: b.badge_info.description || undefined,
      };
    });

    return {
      displayBadges,
      earnedBadges,
      thirdPartyBadges,
      ivrBadges: [],
    };
  } catch (error) {
    Logger.error('[badgeService] Failed to get user badges with earned:', error);
    return {
      displayBadges: [],
      earnedBadges: [],
      thirdPartyBadges: [],
      ivrBadges: [],
    };
  }
}

/**
 * Resolve ONLY a user's real chat-client (third-party) badges — their actual
 * BTTV / FFZ / Chatterino / Homies / Chatsen / Chatty / DankChat badges — from
 * the prefetched provider databases. Cache-only on the Rust side (no Twitch
 * token, no network round-trip), so chat can call it once per chatter. Returns
 * only the third-party set; Twitch and 7TV badges are resolved on their own
 * paths. Does NOT include the BTTV Pro loyalty badge (that needs a per-user
 * live socket lookup and stays an opt-in identity badge).
 */
export async function getGlobalThirdPartyBadges(userId: string): Promise<ThirdPartyBadge[]> {
  try {
    const rustResponse: RustUserBadgesResponse = await invoke('get_third_party_badges_for_user_unified', {
      userId,
    });
    return (rustResponse.third_party_badges || []).map((b: RustUserBadge) => {
      const imageUrl = b.badge_info.image_4x || b.badge_info.image_2x || b.badge_info.image_1x;
      return {
        id: b.badge_info.id,
        title: b.badge_info.title,
        imageUrl,
        image1x: b.badge_info.image_1x || imageUrl,
        image2x: b.badge_info.image_2x || imageUrl,
        image4x: b.badge_info.image_4x || imageUrl,
        provider: b.provider,
        category: b.badge_info.set_id,
        link: b.badge_info.click_url,
        // Only Moltorino and Limerino write descriptions; the rest send "".
        description: b.badge_info.description || undefined,
      };
    });
  } catch (error) {
    Logger.error('[badgeService] Failed to get global third-party badges:', error);
    return [];
  }
}

/** Badge ids from an IRC badges tag such as "subscriber/12,premium/1". */
export async function parseBadgeString(badgeString: string): Promise<string[]> {
  return await invoke('parse_badge_string', { badgeString });
}

export async function prefetchGlobalBadges(): Promise<void> {
  await invoke('prefetch_global_badges_unified');
}

export async function prefetchChannelBadges(channelId: string): Promise<void> {
  await invoke('prefetch_channel_badges_unified', { channelId });
}

export async function prefetchThirdPartyBadges(): Promise<void> {
  await invoke('prefetch_third_party_badges');
}

export async function clearBadgeCache(): Promise<void> {
  await invoke('clear_badge_cache_unified');
}

export async function clearChannelBadgeCache(channelId: string): Promise<void> {
  await invoke('clear_channel_badge_cache_unified', { channelId });
}

export type BadgeInfo = TwitchBadge;
export type UserBadge = TwitchBadge;

/** What the badge spotlight shows for a third-party badge (Rust
 *  `get_badge_detail`). A null field is one Rust does not know; the clicked
 *  badge's own art and title stand in for those. */
export interface BadgeDetail {
  provider: string;
  provider_label: string;
  title: string | null;
  description: string | null;
  image_1x: string | null;
  image_2x: string | null;
  image_4x: string | null;
  click_url: string | null;
  homepage: string;
  holder_count: number | null;
  owned: boolean | null;
}

/** Look up a clicked third-party badge in the provider feeds Rust holds. Any
 *  badge id space works (`ffz-3`, `ffz:ffz-3`); Rust normalises it. */
export async function getBadgeDetail(
  provider: string,
  id: string,
  title: string | undefined,
  viewerUserId: string | null | undefined,
): Promise<BadgeDetail> {
  return invoke<BadgeDetail>('get_badge_detail', {
    provider,
    id,
    title: title ?? null,
    viewerUserId: viewerUserId ?? null,
  });
}
