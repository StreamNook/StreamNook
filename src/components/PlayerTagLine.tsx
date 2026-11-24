// The playing stream's tags under the category line of the solo player's info
// overlay (SN-298). This leaf is the only subscriber: VideoPlayer renders it
// and holds no tag state, so a tag or viewer update re-renders only this line.
// Live Twitch only (`liveStreamTags`); the channel state is looked up only
// under that gate, so a bare login of another platform is never read as a
// Twitch channel.
import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../stores/AppStore';
import { useChannelState } from '../stores/channelStateStore';
import { streamProvider } from '../utils/streamProvider';
import { liveStreamTags, liveTagsApply } from '../utils/streamTags';
import StreamTagChips from './StreamTagChips';

export default function PlayerTagLine() {
  const { provider, mediaType, offlineRoom, login, rowTags } = useAppStore(
    useShallow((s) => ({
      provider: streamProvider(s.currentStream),
      mediaType: s.currentMediaType,
      offlineRoom: !!s.offlineRoom,
      login: s.currentStream?.user_login ?? '',
      rowTags: s.currentStream?.tags,
    })),
  );
  const gate = liveTagsApply({ provider, mediaType, offlineRoom });
  const state = useChannelState(gate && login ? login : null);
  const tags = liveStreamTags({ provider, mediaType, offlineRoom, stateTags: state?.tags, rowTags });
  if (!tags || tags.length === 0) return null;
  return (
    <div className="mt-1.5 max-w-[560px]">
      <StreamTagChips tags={tags} look="glass" onOpen={(tag) => useAppStore.getState().openTagPage([tag])} />
    </div>
  );
}
