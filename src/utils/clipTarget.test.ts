import { describe, expect, it } from 'vitest';
import { clipTargetOf, type ClipWatchFacts } from './clipTarget';
import type { TwitchStream } from '../types';

const stream = (over: Partial<TwitchStream> = {}): TwitchStream =>
  ({ user_id: '42', user_login: 'streamer', user_name: 'Streamer', title: 'Live title', ...over }) as TwitchStream;

const facts = (over: Partial<ClipWatchFacts> = {}): ClipWatchFacts => ({
  currentStream: stream(),
  currentMediaType: 'live',
  vodPlayback: null,
  liveRewind: null,
  originalMediaUrl: null,
  playhead: 1234.5,
  ...over,
});

describe('what a Clip press or /clip asks Rust to clip', () => {
  it('a live stream, under its title', () => {
    expect(clipTargetOf(facts())).toEqual({ channelId: '42', login: 'streamer', name: 'Streamer', title: 'Live title' });
  });

  it('a video at its playhead, under the video title', () => {
    const t = clipTargetOf(facts({ currentMediaType: 'video', vodPlayback: { video_id: '900', title: 'Old VOD' } }));
    expect(t).toMatchObject({ vodId: '900', vodOffset: 1234.5, title: 'Old VOD' });
  });

  it('a rewound live stream clips the recording at the moment on screen, not the live edge', () => {
    const t = clipTargetOf(
      facts({ currentMediaType: 'live', liveRewind: { channel: 'streamer', videoId: '901' }, vodPlayback: { video_id: '901' } }),
    );
    expect(t).toMatchObject({ vodId: '901', vodOffset: 1234.5 });
  });

  it('a video whose playhead is unknown sends none (Rust says it is still loading)', () => {
    const t = clipTargetOf(facts({ currentMediaType: 'video', vodPlayback: { video_id: '900' }, playhead: null }));
    expect(t.vodOffset).toBeUndefined();
  });

  it("another room's /clip clips that room live, with the words as the title", () => {
    expect(clipTargetOf(facts(), { channel: 'other', channelId: '7', title: 'nice' })).toEqual({
      channelId: '7',
      login: 'other',
      title: 'nice',
    });
    // A room whose id is not known yet goes by its login (Rust resolves the rest).
    expect(clipTargetOf(facts(), { channel: 'other', channelId: '', title: '' })).toEqual({
      channelId: undefined,
      login: 'other',
      title: undefined,
    });
  });

  it("/clip in the watched room's chat clips what plays there, words first", () => {
    const t = clipTargetOf(facts({ currentMediaType: 'video', vodPlayback: { video_id: '900', title: 'Old' } }), {
      channel: 'Streamer',
      channelId: '42',
      title: 'mine',
    });
    expect(t).toMatchObject({ vodId: '900', title: 'mine' });
  });

  it('nothing playing, a clip playing, or another provider passes through for Rust to word', () => {
    expect(clipTargetOf(facts({ currentStream: null }))).toEqual({ login: '' });
    expect(clipTargetOf(facts({ currentMediaType: 'clip' }))).toEqual({ login: '' });
    const kick = clipTargetOf(facts({ currentStream: stream({ provider: 'kick', user_login: 'foo' } as Partial<TwitchStream>) }));
    expect(kick.login).toBe('kick:foo');
  });
});
