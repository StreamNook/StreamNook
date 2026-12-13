import type { MultiNookSlot, TwitchStream } from '../../types';

/** A tile's cached identity in the shape every channel menu takes. */
export function slotStream(slot: MultiNookSlot): TwitchStream {
  const provider = slot.provider ?? 'twitch';
  return {
    id: '',
    user_id: slot.channelId || '',
    user_name: slot.channelName || slot.channelLogin,
    user_login: slot.channelLogin,
    title: slot.title || '',
    viewer_count: 0,
    game_name: slot.gameName || '',
    thumbnail_url: '',
    profile_image_url: slot.profileImageUrl || '',
    started_at: slot.offline || slot.loadError ? '' : slot.startedAt || '',
    ...(provider === 'twitch' ? {} : { provider }),
  };
}
