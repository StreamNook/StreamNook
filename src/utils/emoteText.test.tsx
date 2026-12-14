// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import { EmoteText, emoteWordMap, emoteWords, groupEmoteParts } from './emoteText';
import type { Emote } from '../services/emoteService';
import { useAppStore } from '../stores/AppStore';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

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

  it('propagates is_unlisted into emoteWordMap and blurs unlisted emotes in EmoteText until clicked', () => {
    const map = emoteWordMap(
      [
        {
          type: 'emote',
          content: 'Secret7tv',
          emote_id: 'u1',
          emote_url: 'https://cdn.7tv.app/emote/u1/2x.webp',
          is_unlisted: true,
        },
      ],
      { twitch: [], '7tv': [], bttv: [], ffz: [], kick: [], youtube: [] },
    );
    expect(map.get('Secret7tv')?.isUnlisted).toBe(true);

    const prev = useAppStore.getState().settings;
    useAppStore.setState({
      settings: {
        ...prev,
        chat_design: { ...prev.chat_design!, blur_unlisted_7tv_emotes: true },
      },
    });

    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    act(() => {
      root.render(<EmoteText text="hi Secret7tv" emoteMap={map} />);
    });

    const btn = container.querySelector('[role="button"]') as HTMLElement | null;
    expect(btn).not.toBeNull();
    const img = btn!.querySelector('img') as HTMLImageElement | null;
    expect(img!.style.filter).toContain('blur(');

    act(() => {
      btn!.click();
    });
    expect(container.querySelector('[role="button"]')).toBeNull();
    const revealed = container.querySelector('img[alt="Secret7tv"]') as HTMLImageElement | null;
    expect(revealed!.style.filter).toBe('');

    act(() => root.unmount());
    container.remove();
    useAppStore.setState({ settings: prev });
  });
});
