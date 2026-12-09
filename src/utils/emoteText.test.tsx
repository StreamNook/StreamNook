// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { emoteWordMap, emoteWords, groupEmoteParts } from './emoteText';
import type { Emote } from '../services/emoteService';

const baseEmote: Emote = {
  id: 'e1',
  name: 'peepoHey',
  url: 'https://cdn.7tv.app/emote/e1/2x.webp',
  provider: '7tv',
};

const zwEmote: Emote = {
  id: 'e2',
  name: 'fireOverlay',
  url: 'https://cdn.7tv.app/emote/e2/2x.webp',
  provider: '7tv',
  isZeroWidth: true,
};

describe('emoteText zero-width grouping (SN-815)', () => {
  it('stacks zero-width emotes onto the preceding emote and drops the spacer', () => {
    const map = new Map<string, Emote>([
      [baseEmote.name, baseEmote],
      [zwEmote.name, zwEmote],
    ]);
    const parts = groupEmoteParts(emoteWords('hi peepoHey fireOverlay !', map));
    expect(parts).toEqual([
      { kind: 'text', text: 'hi' },
      { kind: 'text', text: ' ' },
      { kind: 'emotes', emotes: [baseEmote, zwEmote] },
      { kind: 'text', text: ' ' },
      { kind: 'text', text: '!' },
    ]);
  });

  it('keeps an orphan leading zero-width emote standalone and strips U+E0000', () => {
    const map = new Map<string, Emote>([[zwEmote.name, zwEmote]]);
    const parts = groupEmoteParts(emoteWords('fireOverlay \u{E0000} ', map));
    expect(parts).toEqual([{ kind: 'emotes', emotes: [zwEmote] }]);
  });

  it('preserves Rust is_zero_width flag even if EmoteSet entry omitted isZeroWidth', () => {
    const knownWithoutFlag: Emote = { ...zwEmote, isZeroWidth: undefined };
    const map = emoteWordMap(
      [
        {
          type: 'emote',
          content: zwEmote.name,
          emote_id: zwEmote.id,
          emote_url: zwEmote.url,
          is_zero_width: true,
        },
      ],
      { twitch: [], '7tv': [knownWithoutFlag], bttv: [], ffz: [], kick: [], youtube: [] },
    );
    expect(map.get(zwEmote.name)?.isZeroWidth).toBe(true);
  });
});
