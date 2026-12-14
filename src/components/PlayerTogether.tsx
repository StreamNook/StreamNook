// Who a live channel is streaming with, beside its name over the video. Nothing is there
// unless they are, and it gives way before the name does (`.player-together`).
import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useAppStore } from '../stores/AppStore';
import { unwatchChannel, useChannelState, watchChannel } from '../stores/channelStateStore';
import { TogetherChip } from './SharedViewers';

export function PlayerTogether({ login, userId }: { login: string; userId: string }) {
  const key = login.toLowerCase();
  const group = useChannelState(key)?.collab;
  useEffect(() => {
    void watchChannel(key, userId);
    return () => {
      void unwatchChannel(key);
    };
  }, [key, userId]);
  return (
    <AnimatePresence initial={false}>
      {group && (
        <motion.div
          key={key}
          className="player-together shrink-0"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          <TogetherChip
            variant="video"
            collab={group}
            onOpenChannel={(other) => void useAppStore.getState().startStream(other)}
            allowMultiNook
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
