// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('@tauri-apps/api/core', () => ({
    invoke: vi.fn(async () => null),
    convertFileSrc: (p: string) => p,
    Channel: class {},
}));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => {}), emit: vi.fn() }));
vi.mock('@tauri-apps/api/window', () => ({ getCurrentWindow: () => ({ label: 'main' }) }));
vi.mock('@tauri-apps/api/webviewWindow', () => ({ WebviewWindow: class {}, getCurrentWebviewWindow: () => ({ label: 'main' }) }));

import ChatMessage from './ChatMessage';
import { useAppStore } from '../stores/AppStore';

function makeMessage(segments: unknown[], extra: Record<string, unknown> = {}) {
    return {
        id: 'msg-1',
        user_id: '1',
        username: 'viewer',
        display_name: 'Viewer',
        color: '#FF69B4',
        badges: [],
        timestamp: '1000',
        content: 'test message',
        provider: 'twitch',
        channel: 'chan',
        tags: { 'user-id': '1', id: 'msg-1' },
        segments,
        metadata: {
            is_action: false,
            is_mentioned: false,
            is_first_message: false,
            is_from_shared_chat: false,
            shown_name: 'Viewer',
        },
        ...extra,
    };
}

describe('ChatMessage unlisted 7TV blur and selection right-click guard', () => {
    let container: HTMLDivElement;
    let root: Root;

    beforeEach(() => {
        container = document.createElement('div');
        document.body.appendChild(container);
        root = createRoot(container);
        const prev = useAppStore.getState().settings;
        useAppStore.setState({
            settings: {
                ...prev,
                chat_design: {
                    ...prev.chat_design!,
                    link_previews: false,
                    compact_emote_tooltips: false,
                    blur_unlisted_7tv_emotes: true,
                },
            },
        });
    });

    afterEach(() => {
        act(() => root.unmount());
        container.remove();
        vi.restoreAllMocks();
    });

    it('blurs unlisted 7TV emotes, reveals on first click, and opens details on second click', () => {
        const onEmoteOpen = vi.fn();
        const msg = makeMessage([
            {
                type: 'emote',
                content: 'Secret7tv',
                emote_id: '60ae958e229664e8667aea38',
                emote_url: 'https://cdn.7tv.app/emote/60ae958e229664e8667aea38/2x.avif',
                is_unlisted: true,
            },
        ]);

        act(() => {
            root.render(<ChatMessage message={msg as never} onEmoteOpen={onEmoteOpen} />);
        });

        const wrapper = container.querySelector('[data-unlisted-blurred="true"]') as HTMLElement | null;
        expect(wrapper).not.toBeNull();
        const img = wrapper!.querySelector('img') as HTMLImageElement | null;
        expect(img).not.toBeNull();
        expect(img!.style.filter).toContain('blur(');
        expect(img!.className).not.toContain('hover:scale-110');

        act(() => {
            wrapper!.click();
        });

        expect(onEmoteOpen).not.toHaveBeenCalled();
        expect(container.querySelector('[data-unlisted-blurred="true"]')).toBeNull();

        const revealedImg = container.querySelector('img[alt="Secret7tv"]') as HTMLImageElement | null;
        expect(revealedImg).not.toBeNull();
        expect(revealedImg!.style.filter).toBe('');

        act(() => {
            revealedImg!.click();
        });
        expect(onEmoteOpen).toHaveBeenCalledTimes(1);
    });

    it('preserves gridArea on blurred zero-width stack members and reveals stack before opening', () => {
        const onEmoteOpen = vi.fn();
        const msg = makeMessage([
            {
                type: 'emote',
                content: 'BaseEmote',
                emote_id: '60ae958e229664e8667aea38',
                emote_url: 'https://cdn.7tv.app/emote/60ae958e229664e8667aea38/2x.avif',
                is_unlisted: false,
            },
            { type: 'text', content: ' ' },
            {
                type: 'emote',
                content: 'UnlistedHat',
                emote_id: '60ae9b3b229664e866803d39',
                emote_url: 'https://cdn.7tv.app/emote/60ae9b3b229664e866803d39/2x.avif',
                is_zero_width: true,
                is_unlisted: true,
            },
        ]);

        act(() => {
            root.render(<ChatMessage message={msg as never} onEmoteOpen={onEmoteOpen} />);
        });

        const blurredOverlay = container.querySelector('[data-unlisted-blurred="true"]') as HTMLElement | null;
        expect(blurredOverlay).not.toBeNull();
        expect(blurredOverlay!.style.gridArea).toMatch(/1\s*\/\s*1/);
        expect(blurredOverlay!.className).toContain('z-10');

        const baseImg = container.querySelector('img[alt="BaseEmote"]') as HTMLImageElement | null;
        expect(baseImg).not.toBeNull();

        act(() => {
            baseImg!.click();
        });
        expect(onEmoteOpen).not.toHaveBeenCalled();
        expect(container.querySelector('[data-unlisted-blurred="true"]')).toBeNull();

        act(() => {
            baseImg!.click();
        });
        expect(onEmoteOpen).toHaveBeenCalledTimes(1);
    });

    it('blurs unlisted 7TV emotes in reply preview headers and reveals them on click', () => {
        const msg = makeMessage([{ type: 'text', content: 'replying' }], {
            tags: {
                'user-id': '1',
                id: 'msg-1',
                'reply-parent-msg-id': 'parent-1',
                'reply-parent-user-login': 'alice',
                'reply-parent-display-name': 'Alice',
                'reply-parent-msg-body': 'SecretReply',
            },
            metadata: {
                is_action: false,
                is_mentioned: false,
                is_first_message: false,
                is_from_shared_chat: false,
                shown_name: 'Viewer',
                reply_info: {
                    parent_msg_id: 'parent-1',
                    parent_user_id: '2',
                    parent_user_login: 'alice',
                    parent_display_name: 'Alice',
                    parent_msg_body: 'SecretReply',
                    parent_segments: [
                        {
                            type: 'emote',
                            content: 'SecretReply',
                            emote_id: '60ae958e229664e8667aea38',
                            emote_url: 'https://cdn.7tv.app/emote/60ae958e229664e8667aea38/2x.avif',
                            is_unlisted: true,
                        },
                    ],
                },
            },
        });

        act(() => {
            root.render(<ChatMessage message={msg as never} />);
        });

        const blurredReply = container.querySelector('[data-unlisted-blurred="true"]') as HTMLElement | null;
        expect(blurredReply).not.toBeNull();

        act(() => {
            blurredReply!.click();
        });
        expect(container.querySelector('[data-unlisted-blurred="true"]')).toBeNull();
    });

    it('lets right-click bubble when text selection spans username or emote', () => {
        const onUsernameRightClick = vi.fn();
        const onEmoteRightClick = vi.fn();
        const msg = makeMessage([
            {
                type: 'emote',
                content: 'Normal7tv',
                emote_id: '60ae958e229664e8667aea38',
                emote_url: 'https://cdn.7tv.app/emote/60ae958e229664e8667aea38/2x.avif',
                is_unlisted: false,
            },
        ]);

        act(() => {
            root.render(
                <ChatMessage
                    message={msg as never}
                    onUsernameRightClick={onUsernameRightClick}
                    onEmoteRightClick={onEmoteRightClick}
                />,
            );
        });

        const img = container.querySelector('img[alt="Normal7tv"]') as HTMLImageElement;
        vi.spyOn(window, 'getSelection').mockReturnValue({
            isCollapsed: false,
            toString: () => 'Viewer Normal7tv',
            containsNode: () => true,
        } as unknown as Selection);

        const selEvent = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
        act(() => {
            img.dispatchEvent(selEvent);
        });
        expect(selEvent.defaultPrevented).toBe(false);
        expect(onEmoteRightClick).not.toHaveBeenCalled();

        vi.spyOn(window, 'getSelection').mockReturnValue({
            isCollapsed: true,
            toString: () => '',
            containsNode: () => false,
        } as unknown as Selection);

        const plainEvent = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
        act(() => {
            img.dispatchEvent(plainEvent);
        });
        expect(plainEvent.defaultPrevented).toBe(true);
        expect(onEmoteRightClick).toHaveBeenCalledWith('Normal7tv');
    });
});
