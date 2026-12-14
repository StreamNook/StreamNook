export type EmoteProviderTab =
  | 'recent'
  | 'twitch'
  | 'bttv'
  | '7tv'
  | 'ffz'
  | 'favorites'
  | 'emoji'
  | 'kick'
  | 'youtube'
  | 'gifs';

export interface DefaultEmoteTabRoom {
  isWhisper?: boolean;
  isTwitch?: boolean;
  isKick?: boolean;
  isYouTube?: boolean;
  hasPickerProvider: boolean;
}

export function resolveDefaultEmoteTab(
  preferred: string | undefined,
  room: DefaultEmoteTabRoom,
): EmoteProviderTab {
  const fallback: EmoteProviderTab = room.isWhisper
    ? '7tv'
    : room.isTwitch
      ? 'twitch'
      : room.isKick
        ? 'kick'
        : room.isYouTube
          ? 'youtube'
          : 'emoji';
  switch (preferred) {
    case 'favorites':
    case 'emoji':
      return preferred;
    case 'recent':
      return room.hasPickerProvider ? 'recent' : fallback;
    case 'twitch':
    case 'bttv':
    case 'ffz':
      return room.isTwitch || room.isWhisper ? preferred : fallback;
    case '7tv':
      return room.isTwitch || room.isKick || room.isYouTube || room.isWhisper ? '7tv' : fallback;
    default:
      return fallback;
  }
}
