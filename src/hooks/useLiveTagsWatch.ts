// The player's own live-only watch of the playing Twitch channel (SN-298), so
// its tag chips stay fresh with chat hidden, popped out or on another channel.
// Called at the top of VideoPlayer's body, never in the info overlay (which
// mounts and unmounts with every hover: a watch there would drop the state and
// re-poll Helix each time). Rust refcounts watches, so with chat open on the
// channel too this asks nothing new.
import { useEffect } from 'react';
import { useAppStore } from '../stores/AppStore';
import { unwatchChannel, watchChannel } from '../stores/channelStateStore';
import { streamProvider } from '../utils/streamProvider';
import { liveTagsApply } from '../utils/streamTags';

export function useLiveTagsWatch(): void {
  // Three primitive selectors: VideoPlayer re-renders for them only when the
  // stream itself changes, never for a tag or viewer update.
  const live = useAppStore((s) =>
    liveTagsApply({
      provider: streamProvider(s.currentStream),
      mediaType: s.currentMediaType,
      offlineRoom: !!s.offlineRoom,
    }),
  );
  const login = useAppStore((s) => (s.currentStream?.user_login ?? '').toLowerCase());
  const userId = useAppStore((s) => s.currentStream?.user_id ?? '');

  useEffect(() => {
    // Rust keeps the FIRST watcher's channel id: a watch with '' ahead of the
    // chat's would leave the channel out of every poll, so none is taken
    // until the id is known.
    if (!live || !login || !userId) return;
    void watchChannel(login, userId, true);
    return () => {
      void unwatchChannel(login, true);
    };
  }, [live, login, userId]);
}
