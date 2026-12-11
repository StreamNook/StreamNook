import { invoke } from '@tauri-apps/api/core';
import type { AccountRoster } from '../stores/accountRosterStore';

// Thin wrappers over the Kick / YouTube / TikTok account commands, mirroring
// `accountService.ts`'s role for Twitch.

/** Twitch is not one of these: it lives in `accountService`. */
export type PlatformId = 'kick' | 'youtube' | 'tiktok';

const IS_CONNECTED: Record<PlatformId, string> = {
  kick: 'kick_is_connected',
  youtube: 'youtube_is_connected',
  tiktok: 'tiktok_is_connected',
};

const DISCONNECT: Record<PlatformId, string> = {
  kick: 'kick_disconnect',
  youtube: 'youtube_disconnect',
  tiktok: 'tiktok_disconnect',
};

export function isConnected(provider: PlatformId): Promise<boolean> {
  return invoke<boolean>(IS_CONNECTED[provider]);
}

export interface PlatformAccountInfo {
  name: string | null;
  avatar_url: string | null;
  /**
   * The id this platform's chat identifies the account by: Kick's numeric
   * account id, YouTube's `UC…` channel id. It is what lets a member's
   * StreamNook cosmetics follow them into that platform's chat.
   *
   * `null` is normal, not an error. A YouTube account can have no channel, and
   * a session stored before this existed fills it on the next read.
   */
  id: string | null;
  /** The @handle, sent only where a platform has one apart from the display
   *  name (TikTok). */
  handle?: string | null;
}

/** One call, because name, picture and id all come out of the same upstream response. */
export function accountInfo(provider: PlatformId): Promise<PlatformAccountInfo> {
  return invoke<PlatformAccountInfo>('platform_account_info', { provider });
}

export function accountRoster(): Promise<AccountRoster> {
  return invoke<AccountRoster>('get_account_roster');
}

export function disconnect(provider: PlatformId): Promise<void> {
  return invoke<void>(DISCONNECT[provider]);
}

/** The session exists to play age-restricted LIVEs; nothing is imported. */
export function beginTiktokSession(): Promise<void> {
  return invoke<void>('tiktok_connect');
}

/** Only half of connecting YouTube: callers use `platformAccountStore.connect('youtube')`, which also reads the channels in. */
export function beginYoutubeSession(): Promise<void> {
  return invoke<void>('youtube_connect');
}
