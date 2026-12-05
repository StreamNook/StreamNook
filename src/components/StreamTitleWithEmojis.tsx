import { memo, useEffect, useState } from 'react';
import { parseEmojisProxied, EmojiSegment } from '../services/emojiService';
import { IMG_DECODING } from '../utils/platform';

// Plain printable ASCII with no :shortcode: cannot contain Unicode emojis or
// emoji shortcodes; skip async parsing and the follow-up state update entirely.
const MAY_CONTAIN_EMOJI = /[^\x20-\x7E]|:[a-z0-9_+-]+:/i;

/**
 * Renders a stream title with Apple-style emoji images inline.
 * Shared between Home stream cards and VideoPlayer overlay.
 */
const StreamTitleWithEmojis = memo(({ title }: { title: string }) => {
    const needsParse = MAY_CONTAIN_EMOJI.test(title);
    const [parsed, setParsed] = useState<{ title: string; segments: EmojiSegment[] } | null>(null);

    useEffect(() => {
        if (!needsParse) return;
        let mounted = true;

        parseEmojisProxied(title)
            .then((result) => {
                if (mounted) {
                    setParsed({ title, segments: result });
                }
            })
            .catch(() => {
                if (mounted) {
                    setParsed({ title, segments: [{ type: 'text', content: title }] });
                }
            });

        return () => {
            mounted = false;
        };
    }, [title, needsParse]);

    if (!needsParse || !parsed || parsed.title !== title) {
        return <>{title}</>;
    }

    return (
        <>
            {parsed.segments.map((segment, idx) =>
                segment.type === 'emoji' && segment.emojiUrl && segment.emojiUrl.startsWith('data:') ? (
                    <img
                        key={idx}
                        src={segment.emojiUrl}
                        alt={segment.content}
                        className="inline-block w-4 h-4 object-contain align-text-bottom mx-px"
                        style={{ verticalAlign: '-3px' }}
                        loading="lazy"
                        decoding={IMG_DECODING}
                    />
                ) : (
                    <span key={idx}>{segment.content}</span>
                )
            )}
        </>
    );
});

export default StreamTitleWithEmojis;
