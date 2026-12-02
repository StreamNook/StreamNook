// The chat panel for a streamer whose "Chat from" choice is a platform other
// than the one being watched: their Twitch chat beside their YouTube video, say.
//
// It is the docked-chat pane (an ordinary ChatWidget pointed at a channel
// through `channelOverride`), so reading, the send box, emotes, mod tools and
// the signed-in checks are exactly the ones that platform's chat has anywhere
// else: the message is sent as the viewer's account on THAT platform, and a
// platform they are not signed in to asks them to sign in in place. Nothing
// here sends or checks anything itself.
//
// Rust holds the choice; this only draws it.

import { useEffect, useMemo, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import ChatDockPane from './ChatDockPane';
import { acquireChannel, releaseChannel } from '../../stores/chatConnectionStore';
import type { DockedChat } from '../../stores/chatDockStore';
import type { ChatFromChoice } from '../../stores/chatFromStore';
import { Logger } from '../../utils/logger';

/** A Twitch channel's numeric id, which the chat panel needs (moderation, the
 *  hype train) and the choice does not store. `undefined` while it is asked. */
function useTwitchChannelId(login: string | null): string | undefined {
  const [found, setFound] = useState<{ login: string; id: string } | null>(null);
  useEffect(() => {
    if (!login) return;
    let cancelled = false;
    invoke<{ id: string }>('get_user_by_login', { login: login.toLowerCase() })
      .then((u) => {
        if (!cancelled) setFound({ login, id: u.id });
      })
      .catch((err) => {
        // The chat still reads and sends by login; only the id-backed extras wait.
        Logger.warn('[ChatFrom] could not resolve the Twitch channel id:', err);
        if (!cancelled) setFound({ login, id: '' });
      });
    return () => {
      cancelled = true;
    };
  }, [login]);
  if (!login) return '';
  return found?.login === login ? found.id : undefined;
}

export default function ChatFromPane({ choice }: { choice: ChatFromChoice }) {
  const isTwitch = choice.provider === 'twitch';
  const twitchId = useTwitchChannelId(isTwitch ? choice.channel : null);
  const ready = !isTwitch || twitchId !== undefined;

  const chat = useMemo<DockedChat>(
    () => ({
      provider: choice.provider,
      login: isTwitch ? choice.channel.toLowerCase() : choice.channel,
      channel_id: twitchId ?? '',
      display_name: choice.name,
      avatar_url: choice.avatar ?? null,
      light_on_new: false,
    }),
    [choice.provider, choice.channel, choice.name, choice.avatar, isTwitch, twitchId],
  );

  // A Twitch chat joins itself (the chat panel connects the channel it is
  // pointed at); the other platforms' rooms are joined by whoever shows them.
  // Ref-counted by the store, so a room also open elsewhere survives this.
  const { provider, channel } = choice;
  useEffect(() => {
    if (provider === 'twitch') return;
    void acquireChannel(channel, null, provider).catch((err: unknown) =>
      Logger.error(`[ChatFrom] could not join ${provider}:${channel}:`, err),
    );
    return () => {
      void releaseChannel(channel, provider).catch(() => {});
    };
  }, [provider, channel]);

  // A beat of nothing rather than a pane that mounts with no channel id and
  // remounts when it arrives.
  if (!ready) return <div className="h-full w-full" aria-busy="true" />;
  return <ChatDockPane chat={chat} />;
}
