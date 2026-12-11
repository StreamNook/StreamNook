// The player's own live-only watch of the playing channel, so its tag chips stay
// fresh with chat hidden. Called in VideoPlayer's body, never in the info overlay,
// which mounts with every hover: a watch there would re-poll Helix each time.
import { useEffect } from 'react';
import { useAppStore } from '../stores/AppStore';
import { unwatchChannel, watchChannel } from '../stores/channelStateStore';
import { streamProvider } from '../utils/streamProvider';
import { liveTagsApply } from '../utils/streamTags';

export function useLiveTagsWatch(): void {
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
