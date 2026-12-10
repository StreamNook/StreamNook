// @vitest-environment happy-dom
import { act, forwardRef, type CSSProperties, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const hoisted = vi.hoisted(() => ({
  invokeMock: vi.fn<(cmd: string, args?: { tab?: string | null }) => Promise<unknown>>(async () => null),
  releaseCallbacks: new Set<() => void>(),
  lastComplete: null as (() => void) | null,
}));

vi.mock('framer-motion', () => ({
  motion: {
    div: forwardRef<
      HTMLDivElement,
      {
        children?: ReactNode;
        className?: string;
        style?: CSSProperties;
        animate?: string;
        onAnimationComplete?: (def: string) => void;
      }
    >(function MotionDiv({ children, className, style, animate, onAnimationComplete }, ref) {
      hoisted.lastComplete =
        animate && onAnimationComplete ? () => onAnimationComplete(animate) : null;
      return (
        <div ref={ref} className={className} style={style}>
          {children}
        </div>
      );
    }),
  },
}));

vi.mock('./pickerKeepWarm', () => ({
  usePickerKeepWarm: (idle: boolean, onRelease: () => void) => {
    if (idle) hoisted.releaseCallbacks.add(onRelease);
    else hoisted.releaseCallbacks.delete(onRelease);
  },
}));

vi.mock('@tauri-apps/api/core', () => ({
  invoke: (cmd: string, args?: { tab?: string | null }) => hoisted.invokeMock(cmd, args),
  convertFileSrc: (p: string) => p,
}));

vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async () => () => {}),
  emit: vi.fn(),
}));

vi.mock('../../services/favoriteEmoteService', () => ({
  loadFavoriteEmotes: vi.fn(async () => []),
  isFavoriteEmote: vi.fn(() => false),
  addFavoriteEmote: vi.fn(async () => {}),
  removeFavoriteEmote: vi.fn(async () => {}),
}));

vi.mock('../../services/emoteService', () => ({
  enhanceRustEmotes: (rows: unknown[]) => rows,
  getCachedEmoteUrl: () => null,
  queueEmoteForDisplayCaching: vi.fn(),
  setEmoteCacheBurst: vi.fn(),
  inlineEmoteTier: () => '2x',
  sevenTvTierUrl: (id: string) => `https://cdn.7tv.app/emote/${id}/2x.webp`,
}));

vi.mock('../../services/gifService', () => ({
  getGifPickerStatus: vi.fn(async () => ({ is_enabled: false, can_use: false })),
  searchGifs: vi.fn(async () => []),
  sendGifMessage: vi.fn(async () => ({ sent: false })),
  gifSendMessage: () => '',
}));

vi.mock('../../services/emoteMatch', () => ({
  matchEmotes: vi.fn(async () => ({ rows: [], total: 0, ready: true, counts: {} })),
  personalEmoteOverrides: vi.fn(async () => new Map()),
}));

import { useAppStore } from '../../stores/AppStore';
import { resolveDefaultEmoteTab, type DefaultEmoteTabRoom } from './defaultEmoteTab';
import { EmotePickerPanel } from './EmotePickerPanel';

const TWITCH: DefaultEmoteTabRoom = { isTwitch: true, hasPickerProvider: true };
const WHISPER: DefaultEmoteTabRoom = { isWhisper: true, hasPickerProvider: true };
const WHISPER_WITH_TWITCH: DefaultEmoteTabRoom = { isWhisper: true, isTwitch: true, hasPickerProvider: true };
const KICK: DefaultEmoteTabRoom = { isKick: true, hasPickerProvider: true };
const YOUTUBE: DefaultEmoteTabRoom = { isYouTube: true, hasPickerProvider: true };
const TIKTOK: DefaultEmoteTabRoom = { hasPickerProvider: false };

describe('resolveDefaultEmoteTab', () => {
  it('resolves all 8 choices and unknown fallback on Twitch', () => {
    expect(resolveDefaultEmoteTab('auto', TWITCH)).toBe('twitch');
    expect(resolveDefaultEmoteTab(undefined, TWITCH)).toBe('twitch');
    expect(resolveDefaultEmoteTab('recent', TWITCH)).toBe('recent');
    expect(resolveDefaultEmoteTab('favorites', TWITCH)).toBe('favorites');
    expect(resolveDefaultEmoteTab('emoji', TWITCH)).toBe('emoji');
    expect(resolveDefaultEmoteTab('twitch', TWITCH)).toBe('twitch');
    expect(resolveDefaultEmoteTab('7tv', TWITCH)).toBe('7tv');
    expect(resolveDefaultEmoteTab('bttv', TWITCH)).toBe('bttv');
    expect(resolveDefaultEmoteTab('ffz', TWITCH)).toBe('ffz');
    expect(resolveDefaultEmoteTab('unknown', TWITCH)).toBe('twitch');
  });

  it('allows Twitch, BTTV, FFZ, 7TV, and Recent in whispers while defaulting auto to 7tv', () => {
    for (const room of [WHISPER, WHISPER_WITH_TWITCH]) {
      expect(resolveDefaultEmoteTab('auto', room)).toBe('7tv');
      expect(resolveDefaultEmoteTab('recent', room)).toBe('recent');
      expect(resolveDefaultEmoteTab('favorites', room)).toBe('favorites');
      expect(resolveDefaultEmoteTab('emoji', room)).toBe('emoji');
      expect(resolveDefaultEmoteTab('twitch', room)).toBe('twitch');
      expect(resolveDefaultEmoteTab('7tv', room)).toBe('7tv');
      expect(resolveDefaultEmoteTab('bttv', room)).toBe('bttv');
      expect(resolveDefaultEmoteTab('ffz', room)).toBe('ffz');
      expect(resolveDefaultEmoteTab('bogus', room)).toBe('7tv');
    }
  });

  it('falls back unavailable Twitch tabs on Kick and YouTube', () => {
    expect(resolveDefaultEmoteTab('auto', KICK)).toBe('kick');
    expect(resolveDefaultEmoteTab('recent', KICK)).toBe('recent');
    expect(resolveDefaultEmoteTab('favorites', KICK)).toBe('favorites');
    expect(resolveDefaultEmoteTab('emoji', KICK)).toBe('emoji');
    expect(resolveDefaultEmoteTab('7tv', KICK)).toBe('7tv');
    expect(resolveDefaultEmoteTab('twitch', KICK)).toBe('kick');
    expect(resolveDefaultEmoteTab('bttv', KICK)).toBe('kick');
    expect(resolveDefaultEmoteTab('ffz', KICK)).toBe('kick');

    expect(resolveDefaultEmoteTab('auto', YOUTUBE)).toBe('youtube');
    expect(resolveDefaultEmoteTab('recent', YOUTUBE)).toBe('recent');
    expect(resolveDefaultEmoteTab('favorites', YOUTUBE)).toBe('favorites');
    expect(resolveDefaultEmoteTab('emoji', YOUTUBE)).toBe('emoji');
    expect(resolveDefaultEmoteTab('7tv', YOUTUBE)).toBe('7tv');
    expect(resolveDefaultEmoteTab('twitch', YOUTUBE)).toBe('youtube');
    expect(resolveDefaultEmoteTab('bttv', YOUTUBE)).toBe('youtube');
    expect(resolveDefaultEmoteTab('ffz', YOUTUBE)).toBe('youtube');
  });

  it('falls back unavailable tabs including Recent and 7TV on TikTok', () => {
    expect(resolveDefaultEmoteTab('auto', TIKTOK)).toBe('emoji');
    expect(resolveDefaultEmoteTab('recent', TIKTOK)).toBe('emoji');
    expect(resolveDefaultEmoteTab('favorites', TIKTOK)).toBe('favorites');
    expect(resolveDefaultEmoteTab('emoji', TIKTOK)).toBe('emoji');
    expect(resolveDefaultEmoteTab('twitch', TIKTOK)).toBe('emoji');
    expect(resolveDefaultEmoteTab('7tv', TIKTOK)).toBe('emoji');
    expect(resolveDefaultEmoteTab('bttv', TIKTOK)).toBe('emoji');
    expect(resolveDefaultEmoteTab('ffz', TIKTOK)).toBe('emoji');
  });
});

let host: HTMLDivElement;
let root: Root;
let prevSettings: ReturnType<typeof useAppStore.getState>['settings'];

async function flush() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

beforeEach(() => {
  prevSettings = useAppStore.getState().settings;
  hoisted.invokeMock.mockReset();
  hoisted.invokeMock.mockImplementation(async (cmd: string, args?: { tab?: string | null }) => {
    if (cmd !== 'emote_picker') return null;
    return {
      ready: true,
      tab: args?.tab ?? 'twitch',
      tabs: [
        { id: 'recent', count: 2 },
        { id: 'favorites', count: 1 },
        { id: 'twitch', count: 5 },
        { id: '7tv', count: 4 },
        { id: 'bttv', count: 3 },
        { id: 'ffz', count: 1 },
      ],
      sections: [],
    };
  });
  hoisted.releaseCallbacks.clear();
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  useAppStore.setState({ settings: prevSettings });
  vi.clearAllMocks();
});

describe('EmotePickerPanel default_emote_tab sync', () => {
  it('syncs setting changes while closed and resets to default on cold open after release', async () => {
    useAppStore.setState({
      settings: {
        ...prevSettings,
        chat_input: { ...prevSettings.chat_input, default_emote_tab: 'auto' },
      },
    });

    await act(async () => {
      root.render(
        <EmotePickerPanel
          open={false}
          onClose={() => {}}
          emotes={null}
          isTwitch
          isKick={false}
          channelLogin="shroud"
          channelId="37402112"
          onInsert={() => {}}
        />,
      );
    });

    await act(async () => {
      useAppStore.setState({
        settings: {
          ...useAppStore.getState().settings,
          chat_input: { ...useAppStore.getState().settings.chat_input, default_emote_tab: 'recent' },
        },
      });
    });

    await act(async () => {
      root.render(
        <EmotePickerPanel
          open
          onClose={() => {}}
          emotes={null}
          isTwitch
          isKick={false}
          channelLogin="shroud"
          channelId="37402112"
          onInsert={() => {}}
        />,
      );
    });
    await flush();

    const firstTabs = hoisted.invokeMock.mock.calls
      .filter(([cmd]) => cmd === 'emote_picker')
      .map(([, args]) => args?.tab);
    expect(firstTabs.at(-1)).toBe('recent');

    const favBtn = Array.from(host.querySelectorAll<HTMLButtonElement>('.sn-emote-tabs button')).find((b) =>
      b.textContent?.includes('★'),
    )!;
    await act(async () => {
      favBtn.click();
    });
    await flush();
    expect(
      hoisted.invokeMock.mock.calls.filter(([cmd]) => cmd === 'emote_picker').at(-1)?.[1]?.tab,
    ).toBe('favorites');

    await act(async () => {
      root.render(
        <EmotePickerPanel
          open={false}
          onClose={() => {}}
          emotes={null}
          isTwitch
          isKick={false}
          channelLogin="shroud"
          channelId="37402112"
          onInsert={() => {}}
        />,
      );
    });

    await act(async () => {
      hoisted.lastComplete?.();
    });
    expect(hoisted.releaseCallbacks.size).toBeGreaterThan(0);

    await act(async () => {
      for (const release of hoisted.releaseCallbacks) release();
    });

    await act(async () => {
      root.render(
        <EmotePickerPanel
          open
          onClose={() => {}}
          emotes={null}
          isTwitch
          isKick={false}
          channelLogin="shroud"
          channelId="37402112"
          onInsert={() => {}}
        />,
      );
    });
    await flush();

    expect(
      hoisted.invokeMock.mock.calls.filter(([cmd]) => cmd === 'emote_picker').at(-1)?.[1]?.tab,
    ).toBe('recent');
  });
});
