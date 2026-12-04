// The fundraiser card on the phones (Android; the iPhone draws its own in
// Swift): the one card the desktop draws (components/chat/CharityStackCard),
// for the room whose chat is on screen. It reads the campaign of the active
// chat tab's channel (usePinLogin, the same room the pinned message reads), so a
// stream watched while another chat is open never lends its fundraiser to that
// chat, and Donate opens the page for the channel the card names. A tap outside
// the open card folds it, as the pinned message does. Over a VOD's recorded
// chat it is not there, by MobileChatPane's own replay rule.
import { CharityStackCard } from '../../components/chat/CharityStackCard';
import type { StackCardControl, StackKind } from '../../components/chat/chatTopStack';
import { useAppStore } from '../../stores/AppStore';
import { useChannelState } from '../../stores/channelStateStore';
import { useVodReplayStore } from '../../stores/vodReplayStore';
import { useChatTabsStore } from './chatTabsStore';
import { usePinLogin } from './useRoomPins';

interface PhoneCharityStackCardProps {
  stack: StackCardControl;
  measure?: (kind: StackKind, form: 'strip' | 'open' | 'line', height: number) => void;
  /** Which screen draws it: only the watch screen's chat replays a VOD. */
  surface: 'watch' | 'chats';
}

export function PhoneCharityStackCard({ stack, measure, surface }: PhoneCharityStackCardProps) {
  const login = usePinLogin();
  const campaign = useChannelState(login)?.charity ?? null;
  // MobileChatPane's replay rule (vodHere && showing === 'replay'): the stream
  // tab on the watch screen while a VOD, clip or offline room plays its recorded chat.
  const onStreamTab = useChatTabsStore(
    (s) => s.tabs.find((t) => t.channel === s.activeChannel)?.pinnedToStream === true,
  );
  const mediaType = useAppStore((s) => s.currentMediaType);
  const replayShown = useVodReplayStore((s) => s.active && s.showing === 'replay');
  const replay =
    surface === 'watch' &&
    replayShown &&
    onStreamTab &&
    (mediaType === 'video' || mediaType === 'clip' || mediaType === 'offline_chat');
  return (
    <CharityStackCard
      campaign={campaign}
      login={login}
      replay={replay}
      stack={stack}
      measure={measure}
      foldOnOutsideTap
    />
  );
}

export default PhoneCharityStackCard;
