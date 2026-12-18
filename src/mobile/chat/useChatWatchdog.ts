// Notices a chat that has gone silent the way a dead upstream goes silent, and
// rebuilds it. The connection store marks a room stale after two minutes with
// no chat frame or heartbeat (`staleWarningDue`). That flag flaps, so the
// arming ref below makes one quiet spell produce one rebuild attempt.
import { useEffect, useRef } from 'react';
import { useChannelChat } from '../../stores/chatConnectionStore';
import { hardCycleChat } from './chatRecovery';

/** Watches one room, normally the active tab. All rooms share a connection, so
 *  watching more than one would only produce duplicate triggers. */
export function useChatWatchdog(channel: string | null | undefined): void {
  const { isStale } = useChannelChat(channel);
  // Which channel we have already responded to in the current quiet spell.
  const handledFor = useRef<string | null>(null);

  useEffect(() => {
    if (!channel) return;

    if (!isStale) {
      // Frames are flowing again, either because the rebuild worked or because
      // the store recovered on its own. Re-arm for the next spell.
      if (handledFor.current === channel) handledFor.current = null;
      return;
    }

    if (handledFor.current === channel) return;
    handledFor.current = channel;
    void hardCycleChat('no frames or heartbeats for two minutes');
  }, [channel, isStale]);
}
