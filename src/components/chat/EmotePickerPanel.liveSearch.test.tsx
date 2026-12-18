// @vitest-environment happy-dom
import { act, createRef, forwardRef, type CSSProperties, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const hoisted = vi.hoisted(() => ({
  invokeMock: vi.fn<(cmd: string, args?: unknown) => Promise<unknown>>(async () => null),
  matchEmotesMock: vi.fn(async (_target: unknown, query: string) => ({
    rows: [
      {
        id: 'e-1',
        name: 'peepoHey',
        url: 'https://example.invalid/peepoHey.webp',
        provider: '7tv',
        scope: 'channel',
        animated: false,
      },
    ].filter((r) => r.name.toLowerCase().includes(query.toLowerCase())),
    total: 1,
    ready: true,
    counts: { '7tv': 1 },
  })),
}));

vi.mock('framer-motion', () => ({
  motion: {
    div: forwardRef<HTMLDivElement, { children?: ReactNode; className?: string; style?: CSSProperties }>(
      function MotionDiv({ children, className, style }, ref) {
        return (
          <div ref={ref} className={className} style={style}>
            {children}
          </div>
        );
      },
    ),
  },
}));

vi.mock('../../utils/platform', () => ({
  IS_MOBILE: false,
  IS_MAC: false,
  IMG_DECODING: 'async',
}));

vi.mock('@tauri-apps/api/core', () => ({
  invoke: (cmd: string, args?: unknown) => hoisted.invokeMock(cmd, args),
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
  matchEmotes: (target: unknown, query: string) => hoisted.matchEmotesMock(target, query),
  personalEmoteOverrides: vi.fn(async () => new Map()),
}));

vi.mock('./ImageUploadSection', () => ({
  default: ({ onInsert }: { onInsert: (link: string) => void }) => (
    <button type="button" data-testid="mock-image-insert" onClick={() => onInsert('https://img.example/1.png')}>
      Insert image
    </button>
  ),
}));

import { EmotePickerPanel } from './EmotePickerPanel';

let host: HTMLDivElement;
let root: Root;

async function flush(ms = 80) {
  await act(async () => {
    await new Promise((r) => setTimeout(r, ms));
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 110));
  });
}

class ImmediateIntersectionObserver {
  private cb: IntersectionObserverCallback;
  constructor(cb: IntersectionObserverCallback) {
    this.cb = cb;
  }
  observe(target: Element) {
    this.cb(
      [{ isIntersecting: true, target } as IntersectionObserverEntry],
      this as unknown as IntersectionObserver,
    );
  }
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
  root = null;
  rootMargin = '';
  thresholds = [];
}

const origIO = globalThis.IntersectionObserver;

beforeEach(() => {
  globalThis.IntersectionObserver = ImmediateIntersectionObserver as unknown as typeof IntersectionObserver;
  hoisted.invokeMock.mockReset();
  hoisted.invokeMock.mockImplementation(async (cmd: string) => {
    if (cmd === 'emote_picker') {
      return {
        ready: true,
        tab: '7tv',
        tabs: [
          { id: 'recent', count: 0 },
          { id: 'favorites', count: 0 },
          { id: '7tv', count: 1 },
        ],
        sections: [],
      };
    }
    return null;
  });
  hoisted.matchEmotesMock.mockClear();
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  globalThis.IntersectionObserver = origIO;
  vi.clearAllMocks();
});

describe('EmotePickerPanel live externalQuery search', () => {
  it('filters from externalQuery, passes fromExternalQuery on emote pick, and yields to picker searchQuery', async () => {
    const onInsert = vi.fn();
    await act(async () => {
      root.render(
        <EmotePickerPanel
          open
          onClose={() => {}}
          emotes={null}
          isTwitch
          isKick={false}
          channelLogin="shroud"
          channelId="42"
          externalQuery="peep"
          onInsert={onInsert}
        />,
      );
    });
    await flush();

    expect(hoisted.matchEmotesMock).toHaveBeenCalledWith(expect.anything(), 'peep');
    expect(host.querySelector('[data-testid="live-picker-search-chip"]')?.textContent).toBe('peep');
    expect(host.textContent).not.toContain('Filtering from chat');

    const emoteImg = host.querySelector<HTMLImageElement>('img[alt="peepoHey"]');
    expect(emoteImg).not.toBeNull();
    await act(async () => {
      emoteImg!.closest('button')!.click();
    });
    expect(onInsert).toHaveBeenCalledWith('peepoHey', { fromExternalQuery: true });

    onInsert.mockClear();
    const searchInput = host.querySelector<HTMLInputElement>('input[type="text"]')!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(searchInput, 'peepo');
      searchInput.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await flush();

    expect(host.querySelector('[data-testid="live-picker-search-chip"]')).toBeNull();
    expect(hoisted.matchEmotesMock).toHaveBeenLastCalledWith(expect.anything(), 'peepo');

    const ownImg = host.querySelector<HTMLImageElement>('img[alt="peepoHey"]');
    expect(ownImg).not.toBeNull();
    await act(async () => {
      ownImg!.closest('button')!.click();
    });
    expect(onInsert).toHaveBeenCalledWith('peepoHey', { fromExternalQuery: false });
  });

  it('disables usingExternalQuery on Images and never passes fromExternalQuery from ImageUploadSection', async () => {
    const onInsert = vi.fn();
    await act(async () => {
      root.render(
        <EmotePickerPanel
          open
          onClose={() => {}}
          emotes={null}
          isTwitch
          isKick={false}
          channelLogin="shroud"
          channelId="42"
          externalQuery="pep"
          images
          onInsert={onInsert}
        />,
      );
    });
    await flush();

    expect(host.querySelector('[data-testid="live-picker-search-chip"]')).not.toBeNull();
    const imagesTab = Array.from(host.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('Images'),
    );
    expect(imagesTab).not.toBeNull();
    await act(async () => {
      imagesTab!.click();
    });
    await flush(10);

    expect(host.querySelector('[data-testid="live-picker-search-chip"]')).toBeNull();
    const insertImgBtn = host.querySelector<HTMLButtonElement>('[data-testid="mock-image-insert"]');
    expect(insertImgBtn).not.toBeNull();
    await act(async () => {
      insertImgBtn!.click();
    });
    expect(onInsert).toHaveBeenCalledWith('https://img.example/1.png');
    expect(onInsert.mock.calls[0]).toHaveLength(1);
  });

  it('resets searchScope when externalQuery transitions from empty to non-empty', async () => {
    await act(async () => {
      root.render(
        <EmotePickerPanel
          open
          onClose={() => {}}
          emotes={null}
          isTwitch
          isKick={false}
          channelLogin="shroud"
          channelId="42"
          externalQuery="peep"
          onInsert={() => {}}
        />,
      );
    });
    await flush();

    const favTab = Array.from(host.querySelectorAll<HTMLButtonElement>('.sn-emote-tabs button')).find((b) =>
      b.textContent?.includes('★'),
    )!;
    await act(async () => {
      favTab.click();
    });
    await flush(10);
    expect(host.textContent).toContain('No emotes found for “peep”');

    await act(async () => {
      root.render(
        <EmotePickerPanel
          open
          onClose={() => {}}
          emotes={null}
          isTwitch
          isKick={false}
          channelLogin="shroud"
          channelId="42"
          externalQuery={undefined}
          onInsert={() => {}}
        />,
      );
    });
    await flush(10);

    await act(async () => {
      root.render(
        <EmotePickerPanel
          open
          onClose={() => {}}
          emotes={null}
          isTwitch
          isKick={false}
          channelLogin="shroud"
          channelId="42"
          externalQuery="peepo"
          onInsert={() => {}}
        />,
      );
    });
    await flush();
    expect(host.querySelector('img[alt="peepoHey"]')).not.toBeNull();
  });

  it('keeps the picker open on pointerdown inside composerRef', async () => {
    const onClose = vi.fn();
    const composer = document.createElement('textarea');
    document.body.append(composer);
    const composerRef = createRef<HTMLElement>();
    composerRef.current = composer;

    try {
      await act(async () => {
        root.render(
          <EmotePickerPanel
            open
            onClose={onClose}
            composerRef={composerRef}
            emotes={null}
            isTwitch
            isKick={false}
            channelLogin="shroud"
            channelId="42"
            onInsert={() => {}}
          />,
        );
      });
      await flush(10);

      await act(async () => {
        composer.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
        await new Promise((r) => setTimeout(r, 20));
      });
      expect(onClose).not.toHaveBeenCalled();

      await act(async () => {
        document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
        await new Promise((r) => setTimeout(r, 20));
      });
      expect(onClose).toHaveBeenCalledTimes(1);
    } finally {
      composer.remove();
    }
  });
});
