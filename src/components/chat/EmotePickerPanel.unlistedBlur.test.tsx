// @vitest-environment happy-dom
import { act, forwardRef, type CSSProperties, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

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

vi.mock('./pickerKeepWarm', () => ({
    usePickerKeepWarm: () => {},
}));

vi.mock('@tauri-apps/api/core', () => ({
    invoke: vi.fn(async (cmd: string) => {
        if (cmd === 'emote_picker') {
            return {
                ready: true,
                tabs: [{ id: '7tv', count: 2 }],
                tab: '7tv',
                sections: [
                    {
                        key: 'standard',
                        title: 'Standard',
                        columns: 7,
                        emotes: [
                            {
                                id: 'u1',
                                name: 'UnlistedPick',
                                url: 'https://cdn.7tv.app/emote/u1/2x.webp',
                                provider: '7tv',
                                is_unlisted: true,
                                favorite: false,
                                locked: false,
                            },
                            {
                                id: 'l1',
                                name: 'ListedPick',
                                url: 'https://cdn.7tv.app/emote/l1/2x.webp',
                                provider: '7tv',
                                is_unlisted: false,
                                favorite: false,
                                locked: false,
                            },
                        ],
                    },
                ],
            };
        }
        return null;
    }),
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
    enhanceRustEmotes: (rows: Array<Record<string, unknown>>) =>
        rows.map((r) => ({ ...r, isUnlisted: Boolean(r.is_unlisted ?? r.isUnlisted) })),
    getCachedEmoteUrl: () => null,
    queueEmoteForDisplayCaching: vi.fn(),
    setEmoteCacheBurst: vi.fn(),
    inlineEmoteTier: () => '2x',
    sevenTvTierUrl: (id: string) => `https://cdn.7tv.app/emote/${id}/2x.webp`,
    staticEmoteUrl: (u: string) => u,
    hasNoStillFrame: () => false,
    markNoStillFrame: vi.fn(),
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

import { renderToStaticMarkup } from 'react-dom/server';
import { useAppStore } from '../../stores/AppStore';
import { useTooltipStore } from '../../stores/TooltipStore';
import { EmotePickerPanel } from './EmotePickerPanel';

describe('EmotePickerPanel unlisted 7TV blur', () => {
    let container: HTMLDivElement;
    let root: Root;

    beforeEach(() => {
        globalThis.IntersectionObserver = class {
            private cb: IntersectionObserverCallback;
            constructor(cb: IntersectionObserverCallback) {
                this.cb = cb;
            }
            observe(target: Element) {
                this.cb([{ isIntersecting: true, target } as IntersectionObserverEntry], this as unknown as IntersectionObserver);
            }
            unobserve() {}
            disconnect() {}
            takeRecords() {
                return [];
            }
            root = null;
            rootMargin = '';
            thresholds = [];
        } as unknown as typeof IntersectionObserver;

        container = document.createElement('div');
        document.body.appendChild(container);
        root = createRoot(container);
        const prev = useAppStore.getState().settings;
        useAppStore.setState({
            settings: {
                ...prev,
                chat_input: { ...prev.chat_input, default_emote_tab: '7tv' },
                chat_design: { ...prev.chat_design!, blur_unlisted_7tv_emotes: true },
            },
        });
    });

    afterEach(() => {
        act(() => root.unmount());
        container.remove();
        useTooltipStore.getState().hideTooltip();
        useTooltipStore.setState({ content: null, triggerId: null, isVisible: false });
    });

    it('blurs unlisted 7TV thumbnails in the picker grid while leaving listed ones sharp', async () => {
        await act(async () => {
            root.render(
                <EmotePickerPanel
                    open
                    onClose={() => {}}
                    onInsert={() => {}}
                    isTwitch
                    isKick={false}
                    emotes={{
                        twitch: [],
                        bttv: [],
                        ffz: [],
                        kick: [],
                        youtube: [],
                        '7tv': [
                            {
                                id: 'u1',
                                name: 'UnlistedPick',
                                url: 'https://cdn.7tv.app/emote/u1/2x.webp',
                                provider: '7tv',
                                isUnlisted: true,
                            },
                            {
                                id: 'l1',
                                name: 'ListedPick',
                                url: 'https://cdn.7tv.app/emote/l1/2x.webp',
                                provider: '7tv',
                                isUnlisted: false,
                            },
                        ],
                    }}
                    channelLogin="chan"
                    channelId="42"
                />,
            );
        });
        await act(async () => {
            await new Promise((r) => setTimeout(r, 120));
        });

        const unlistedImg = container.querySelector('img[alt="UnlistedPick"]') as HTMLImageElement | null;
        const listedImg = container.querySelector('img[alt="ListedPick"]') as HTMLImageElement | null;
        expect(unlistedImg).not.toBeNull();
        expect(listedImg).not.toBeNull();
        expect(unlistedImg!.className).toContain('blur-[5px]');
        expect(listedImg!.className).not.toContain('blur-');

        const unlistedTile = unlistedImg!.closest('div.group') as HTMLElement | null;
        expect(unlistedTile).not.toBeNull();
        act(() => {
            unlistedTile!.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
        });
        await act(async () => {
            await new Promise((r) => setTimeout(r, 260));
        });

        const unlistedTip = useTooltipStore.getState();
        expect(unlistedTip.isVisible).toBe(true);
        const unlistedTipHtml = renderToStaticMarkup(<>{unlistedTip.content}</>);
        expect(unlistedTipHtml).toContain('blur-[8px]');
        expect(unlistedTipHtml).toContain('overflow-hidden');
        expect(unlistedTipHtml).not.toMatch(/<img(?![^>]*blur-\[8px\])[^>]*4x\./);
    });
});
