import { describe, expect, it } from 'vitest';
import { BAR_ORDER, barGiveWay, clipSlotShown, type ClipSlotFacts } from './playerBar';

const live: ClipSlotFacts = { signedIn: true, twitch: true, live: true, vod: false, offline: false, clipPlaying: false };

describe('the phone player bar', () => {
  it('puts Clip right after Share, as the iPhone does', () => {
    expect(BAR_ORDER.indexOf('clip')).toBe(BAR_ORDER.indexOf('share') + 1);
  });

  it('shows Clip for a signed-in viewer on a Twitch stream or video, and nowhere else', () => {
    expect(clipSlotShown(live)).toBe(true);
    expect(clipSlotShown({ ...live, live: false, vod: true })).toBe(true);
    expect(clipSlotShown({ ...live, live: false, vod: true, offline: true })).toBe(true);
    expect(clipSlotShown({ ...live, live: false, offline: true })).toBe(false);
    expect(clipSlotShown({ ...live, clipPlaying: true })).toBe(false);
    expect(clipSlotShown({ ...live, twitch: false })).toBe(false);
    expect(clipSlotShown({ ...live, signedIn: false })).toBe(false);
  });

  it('gives way Rotate first, then Cast, and never Clip, only when even the narrowest buttons do not fit', () => {
    const shown = ['cast', 'share', 'clip', 'mute', 'reload', 'settings', 'chat', 'rotate', 'minimize'] as const;
    // Nine buttons at 34 px need 306 px: they fit 311 px, and on 300 px Rotate goes.
    expect(barGiveWay(shown, 9, 311)).toEqual(new Set());
    expect(barGiveWay(shown, 9, 300)).toEqual(new Set(['rotate']));
    // A room's latest broadcast: the Room button and the skips leave about 174 px.
    const vod = ['cast', 'share', 'clip', 'settings', 'chat', 'rotate', 'minimize'] as const;
    expect(barGiveWay(vod, 7, 174)).toEqual(new Set(['rotate', 'cast']));
    expect(barGiveWay(vod, 7, 174).has('clip')).toBe(false);
  });
});
