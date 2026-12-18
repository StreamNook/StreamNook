import { describe, expect, it } from 'vitest';
import { liveKeyRewind } from './liveKeyRewind';

const base = { step: 10, bufferStart: 60, bufferEnd: 160, maxBehind: 55 };

describe('Left arrow on a live stream (SN-910)', () => {
  it('goes back 10 s while the playlist still holds that spot', () => {
    expect(liveKeyRewind({ ...base, currentTime: 150, windowStart: 125 })).toEqual({ kind: 'seek', to: 140 });
  });

  it('never lands before the playlist window, where hls.js would jump straight back to live', () => {
    expect(liveKeyRewind({ ...base, currentTime: 132, windowStart: 125 })).toEqual({ kind: 'seek', to: 126 });
  });

  it('hands over to the recording once the playhead already sits at the window start', () => {
    expect(liveKeyRewind({ ...base, currentTime: 126.4, windowStart: 125 })).toEqual({ kind: 'recording' });
  });

  it('three quick presses add up instead of being undone', () => {
    let t = 158;
    for (let i = 0; i < 3; i++) {
      const m = liveKeyRewind({ ...base, currentTime: t, windowStart: 120 });
      expect(m.kind).toBe('seek');
      if (m.kind === 'seek') t = m.to;
    }
    expect(t).toBe(128);
  });

  it('without playlist details it keeps the old buffer and 55 s limits', () => {
    expect(liveKeyRewind({ ...base, currentTime: 150, windowStart: null })).toEqual({ kind: 'seek', to: 140 });
    expect(liveKeyRewind({ ...base, currentTime: 106.5, windowStart: null })).toEqual({ kind: 'recording' });
  });
});
