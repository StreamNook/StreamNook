import { beforeEach, describe, expect, it } from 'vitest';
import { liveStatusFor, parseStreamStatus, usePlaybackStatus } from './playbackStatus';

const entry = (over: Record<string, unknown> = {}) => ({
  stream_id: 'solo',
  channel: 'Chan',
  state: 'protected',
  via: 'shared',
  region: 'DE',
  moment: 'clean',
  reason: null,
  breaks_skipped: 2,
  ad_secs_shown: 0,
  seq: 4,
  ...over,
});

beforeEach(() => usePlaybackStatus.getState().clear());

describe('playback status store', () => {
  it('keys the published streams by stream id', () => {
    usePlaybackStatus.getState().applyValue({ v: 1, streams: [entry(), entry({ stream_id: 'tile-1', channel: 'b' })] });
    expect(Object.keys(usePlaybackStatus.getState().byStream).sort()).toEqual(['solo', 'tile-1']);
  });

  it('replaces the map on every push, so a stream left out is gone', () => {
    const s = usePlaybackStatus.getState();
    s.applyValue({ streams: [entry(), entry({ stream_id: 'tile-1' })] });
    s.applyValue({ streams: [entry()] });
    expect(Object.keys(usePlaybackStatus.getState().byStream)).toEqual(['solo']);
  });

  it('reads the engine words in any case', () => {
    for (const state of ['NotNeeded', 'Not_Needed', 'not-needed']) {
      expect(parseStreamStatus(entry({ state }))?.state).toBe('not-needed');
    }
    expect(parseStreamStatus(entry({ reason: 'Showing_Ad' }))?.reason).toBe('showing-ad');
  });

  it('drops malformed rows and ignores a value without streams', () => {
    const s = usePlaybackStatus.getState();
    s.applyValue({ streams: [entry(), { stream_id: 'x' }, null, entry({ state: 'weird', stream_id: 'y' })] });
    expect(Object.keys(usePlaybackStatus.getState().byStream)).toEqual(['solo']);
    s.applyValue({ nothing: true });
    expect(Object.keys(usePlaybackStatus.getState().byStream)).toEqual(['solo']);
  });

  it('uses an entry only for its own channel', () => {
    usePlaybackStatus.getState().applyValue({ streams: [entry()] });
    const map = usePlaybackStatus.getState().byStream;
    expect(liveStatusFor(map, 'solo', 'chan')?.state).toBe('protected');
    expect(liveStatusFor(map, 'solo', 'other')).toBeNull();
    expect(liveStatusFor(map, 'solo', undefined)).toBeNull();
    expect(liveStatusFor(map, 'tile-9', 'chan')).toBeNull();
  });
});
