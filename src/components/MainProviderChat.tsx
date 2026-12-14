// Chat for a non-Twitch stream watched in the MAIN window, through the same
// ChatWidget as Twitch via a `channelOverride`. Also serves the MultiNook grid,
// whose caller passes `details` from the slot.

import { useMemo } from 'react';
import ChatWidget, { type ChatWidgetChannelOverride } from './ChatWidget';
import { useAppStore } from '../stores/AppStore';
import { useTabLiveStore } from '../stores/tabLiveStore';
import { makeKey } from '../utils/providerKey';
import type { ProviderId } from '../types/providers';

/** Display fields for a channel that is not the app's current solo stream, such as a MultiNook tile. */
export interface ProviderChatDetails {
  user_id?: string;
  user_name?: string;
  title?: string;
  game_name?: string;
  viewer_count?: number;
  started_at?: string;
  profile_image_url?: string;
}

interface MainProviderChatProps {
  provider: ProviderId;
  channel: string;
  /** Absent means derive from `currentStream`, the solo case. */
  details?: ProviderChatDetails;
  /** MultiNook's shared chat panel: its tabs' live rows also give this chat its numbers. */
  nookTabs?: boolean;
}

export default function MainProviderChat({ provider, channel, details, nookTabs }: MainProviderChatProps) {
  const currentStream = useAppStore((s) => s.currentStream);
  const src: ProviderChatDetails | null = details ?? currentStream ?? null;
  const tabRow = useTabLiveStore((s) => (nookTabs ? s.live[makeKey(provider, channel)] : undefined));

  const channelOverride = useMemo<ChatWidgetChannelOverride>(
    () => ({
      provider,
      context: 'main',
      user_login: channel.toLowerCase(),
      user_id: src?.user_id ?? '',
      user_name: src?.user_name || channel,
      title: src?.title || undefined,
      game_name: src?.game_name || undefined,
      viewer_count: (tabRow?.live ? tabRow.viewer_count : null) ?? src?.viewer_count,
      started_at: src?.started_at || undefined,
      profile_image_url: src?.profile_image_url || undefined,
      is_live: tabRow?.live ?? currentStream?.is_live ?? true,
      // The main window always owns its moderation hotkeys; MultiChat scopes
      // them to the focused pane, which is why this flag exists at all.
      is_active: true,
    }),
    [provider, channel, src, currentStream, tabRow],
  );

  return <ChatWidget channelOverride={channelOverride} nookTabs={nookTabs} />;
}
