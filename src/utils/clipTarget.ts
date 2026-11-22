// What the Clip button, Alt+X, the palette and `/clip` ask Rust to clip. Pure, so the
// rule is tested; Rust (`clip_session::check_target`) checks whatever comes out of it
// and words every refusal (no stream, not Twitch, a video still loading).
import type { TwitchStream, VodStartInfo } from '../types';
import { streamProvider } from './streamProvider';

/** A `/clip` typed in a chat: the room it was typed in, and the words after it. */
export interface ClipRequest {
  channel?: string;
  channelId?: string;
  title?: string;
}

/** The arguments of `clip_open`. */
export interface ClipTarget {
  channelId?: string;
  login: string;
  name?: string;
  title?: string;
  vodId?: string;
  vodOffset?: number;
}

/** What the watching window knows about what plays. */
export interface ClipWatchFacts {
  currentStream: TwitchStream | null;
  currentMediaType: string | null;
  vodPlayback: Pick<VodStartInfo, 'video_id' | 'title'> | null;
  liveRewind: { channel: string; videoId: string } | null;
  originalMediaUrl: string | null;
  /** The player's playhead in seconds, or null while unknown. */
  playhead: number | null;
}

function isWatched(stream: TwitchStream, req: ClipRequest): boolean {
  if (req.channelId && stream.user_id && req.channelId === stream.user_id) return true;
  return !!req.channel && req.channel.toLowerCase() === (stream.user_login ?? '').toLowerCase();
}

export function clipTargetOf(facts: ClipWatchFacts, req: ClipRequest = {}): ClipTarget {
  const words = req.title?.trim() ? req.title : undefined;
  const stream = facts.currentStream;
  const twitch = !!stream && streamProvider(stream) === 'twitch';
  // Another room's chat clips that room's live stream (Rust resolves an id it lacks).
  if (req.channel && !(stream && twitch && isWatched(stream, req))) {
    return { channelId: req.channelId || undefined, login: req.channel, title: words };
  }
  // A clip playing is not something to clip: Rust says to play a stream or a video.
  if (!stream || facts.currentMediaType === 'clip') return { login: '' };
  if (!twitch) return { login: `${streamProvider(stream)}:${stream.user_login}` };
  const base = { channelId: stream.user_id, login: stream.user_login, name: stream.user_name };
  const playhead = facts.playhead != null && Number.isFinite(facts.playhead) ? facts.playhead : undefined;
  // A rewound live stream clips the recording at the moment on screen.
  const vodId =
    facts.liveRewind?.videoId ??
    (facts.currentMediaType !== 'live'
      ? (facts.vodPlayback?.video_id ?? facts.originalMediaUrl?.match(/\/videos\/(\d+)/)?.[1])
      : undefined);
  if (vodId) {
    return { ...base, vodId, vodOffset: playhead, title: words ?? facts.vodPlayback?.title ?? stream.title ?? '' };
  }
  return { ...base, title: words ?? stream.title ?? '' };
}
