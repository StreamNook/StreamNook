// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { OverlayChat } from './OverlayChat';
import { SAMPLE_MESSAGES, type OverlayMessage } from './sampleMessages';
import { DEFAULT_OVERLAY_STYLE, clampOverlayStyle, seventvChangesFromDispatch } from './overlayConfig';
import { seventvEmoteChanges } from '../../services/seventvEmoteChanges';

const baseMsg = SAMPLE_MESSAGES[0];

function makeUnlistedRow(): OverlayMessage {
    return {
        ...baseMsg,
        id: 'unlisted-ov',
        segments: [
            {
                type: 'emote',
                content: 'Hidden7tv',
                emote_id: '01UNLISTED',
                emote_url: 'https://cdn.7tv.app/emote/01UNLISTED/2x.webp',
                is_unlisted: true,
            },
            { type: 'text', content: ' ' },
            {
                type: 'emote',
                content: 'Public7tv',
                emote_id: '01PUBLIC',
                emote_url: 'https://cdn.7tv.app/emote/01PUBLIC/2x.webp',
                is_unlisted: false,
            },
        ],
    };
}

describe('OverlayChat unlisted 7TV emote blur', () => {
    it('defaults blurUnlisted7tvEmotes to false and clamps booleans cleanly', () => {
        expect(DEFAULT_OVERLAY_STYLE.blurUnlisted7tvEmotes).toBe(false);
        expect(clampOverlayStyle({ ...DEFAULT_OVERLAY_STYLE, blurUnlisted7tvEmotes: true }).blurUnlisted7tvEmotes).toBe(true);
        expect(clampOverlayStyle({ ...DEFAULT_OVERLAY_STYLE, blurUnlisted7tvEmotes: false }).blurUnlisted7tvEmotes).toBe(false);
    });

    it('blurs only unlisted 7TV emotes when blurUnlisted7tvEmotes is enabled', () => {
        const blurredHtml = renderToStaticMarkup(
            <OverlayChat
                messages={[makeUnlistedRow()]}
                style={{ ...DEFAULT_OVERLAY_STYLE, entrance: 'none', blurUnlisted7tvEmotes: true }}
            />,
        );
        expect(blurredHtml).toContain('data-unlisted-blurred="true"');
        expect(blurredHtml).toContain('blur(6px)');
        expect((blurredHtml.match(/data-unlisted-blurred="true"/g) ?? []).length).toBe(1);

        const offHtml = renderToStaticMarkup(
            <OverlayChat
                messages={[makeUnlistedRow()]}
                style={{ ...DEFAULT_OVERLAY_STYLE, entrance: 'none', blurUnlisted7tvEmotes: false }}
            />,
        );
        expect(offHtml).not.toContain('data-unlisted-blurred');
        expect(offHtml).not.toContain('blur(6px)');
    });

    it('propagates unlisted state into seventvEmoteChange rows and blurs them when enabled', () => {
        const dispatchChanges = seventvChangesFromDispatch({
            actor: { display_name: 'mod' },
            pushed: [
                {
                    key: 'emotes',
                    value: { id: 'u1', name: 'SecretAdd', data: { id: 'u1', listed: false } },
                },
            ],
            pulled: [
                {
                    key: 'emotes',
                    old_value: { id: 'p1', name: 'ListedRem', data: { id: 'p1', listed: true } },
                },
            ],
        });
        expect(dispatchChanges[0].isUnlisted).toBe(true);
        expect(dispatchChanges[1].isUnlisted).toBeUndefined();

        const liveChanges = seventvEmoteChanges(
            {
                channel: 'chan',
                channel_id: '1',
                actor_name: 'mod',
                added: ['SecretAdd'],
                removed: ['SecretRem'],
                renamed: [],
                composed: {
                    added: [
                        { id: 'u1', name: 'SecretAdd', url: 'x', provider: '7tv', is_unlisted: true } as never,
                    ],
                    removed: [],
                },
            },
            [{ id: 'u2', name: 'SecretRem', url: 'x', provider: '7tv', isUnlisted: true }],
        );
        expect(liveChanges[0].isUnlisted).toBe(true);
        expect(liveChanges[1].isUnlisted).toBe(true);

        const row: OverlayMessage = {
            ...baseMsg,
            id: '7tv-change-unlisted',
            seventvEmoteChange: dispatchChanges[0],
        };
        const blurredHtml = renderToStaticMarkup(
            <OverlayChat
                messages={[row]}
                style={{ ...DEFAULT_OVERLAY_STYLE, entrance: 'none', blurUnlisted7tvEmotes: true }}
            />,
        );
        expect(blurredHtml).toContain('data-ov-7tv="added"');
        expect(blurredHtml).toContain('data-unlisted-blurred="true"');
        expect(blurredHtml).toContain('blur(6px)');

        const unblurredHtml = renderToStaticMarkup(
            <OverlayChat
                messages={[row]}
                style={{ ...DEFAULT_OVERLAY_STYLE, entrance: 'none', blurUnlisted7tvEmotes: false }}
            />,
        );
        expect(unblurredHtml).not.toContain('data-unlisted-blurred');
    });
});
