import { isTwitchStream } from './streamProvider';
import type { TwitchStream } from '../types';

/** A row's watch streak: only Twitch rows have one, so a Kick row whose numeric id matches a Twitch id never reads it. */
export function watchStreakFor(
  streaks: Record<string, number>,
  stream: Pick<TwitchStream, 'provider' | 'user_id'>,
): number {
  return isTwitchStream(stream) ? (streaks[stream.user_id] ?? 0) : 0;
}
