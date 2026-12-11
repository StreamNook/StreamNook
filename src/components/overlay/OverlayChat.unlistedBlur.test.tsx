// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { OverlayChat } from './OverlayChat';
import { SAMPLE_MESSAGES, type OverlayMessage } from './sampleMessages';
import { DEFAULT_OVERLAY_STYLE, clampOverlayStyle } from './overlayConfig';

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
});
