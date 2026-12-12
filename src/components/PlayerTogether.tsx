// Who a live channel is streaming with, beside its name over the video.
import { useEffect } from 'react';
import { useAppStore } from '../stores/AppStore';
import { unwatchChannel, useChannelState, watchChannel } from '../stores/channelStateStore';
import { TogetherChip } from './SharedViewers';

export function PlayerTogether({ login, userId }: { login: string; userId: string }) {
  const key = login.toLowerCase();
  const state = useChannelState(key);
  useEffect(() => {
    void watchChannel(key, userId);
    return () => {
      void unwatchChannel(key);
    };
  }, [key, userId]);
  const group = state?.collab ?? state?.shared_chat;
  if (!group) return null;
  return (
    <TogetherChip
      variant="video"
      collab={group}
      onOpenChannel={(other) => void useAppStore.getState().startStream(other)}
      allowMultiNook
    />
  );
}
