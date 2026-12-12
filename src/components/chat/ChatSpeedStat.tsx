// How fast this chat is moving. Reads the chat's own running count on a slow beat, so a busy
// chat never draws this more often than a quiet one.
import { useEffect, useState } from 'react';
import { Lightning } from 'phosphor-react';
import { useChatConnectionStore } from '../../stores/chatConnectionStore';
import { SPEED_SAMPLE_MS, messagesPerMinute, withSample, type SpeedSample } from '../../utils/chatSpeed';
import { Tooltip } from '../ui/Tooltip';

function countIn(rooms: string): number {
  const { channels } = useChatConnectionStore.getState();
  return rooms.split('|').reduce((n, room) => n + (channels.get(room)?.liveMessageCount ?? 0), 0);
}

/** `rooms`: every chat this one shows, joined with `|`. */
export default function ChatSpeedStat({ rooms }: { rooms: string }) {
  const [speed, setSpeed] = useState<{ rooms: string; perMinute: number | null }>({ rooms, perMinute: null });
  useEffect(() => {
    let samples: SpeedSample[] = [];
    const read = () => {
      samples = withSample(samples, { at: Date.now(), total: countIn(rooms) });
      setSpeed({ rooms, perMinute: messagesPerMinute(samples) });
    };
    read();
    const beat = setInterval(read, SPEED_SAMPLE_MS);
    return () => clearInterval(beat);
  }, [rooms]);
  const perMinute = speed.rooms === rooms ? speed.perMinute : null;
  return (
    <Tooltip content="Messages per minute" side="bottom">
      <span
        data-chat-speed=""
        aria-label={perMinute === null ? 'Chat speed' : `${perMinute} messages per minute`}
        className="chat-header-stat chat-header-uptime cursor-default pointer-events-auto"
      >
        <Lightning size={13} weight="fill" aria-hidden />
        <span>
          {perMinute === null ? '…' : perMinute.toLocaleString()}
          <span className="text-textSecondary">/min</span>
        </span>
      </span>
    </Tooltip>
  );
}
