import { describe, expect, it } from 'vitest';
import {
    buildWebSearchUrl,
    normalizeWebSearchQuery,
    stripBidiControls,
    truncateWebSearchPreview,
} from './webSearch';

describe('webSearch helpers', () => {
    it('strips BiDi override and isolate control characters', () => {
        const input = 'hello\u202Eworld\u200E\u200F\u2066test\u2069';
        expect(stripBidiControls(input)).toBe('helloworldtest');
    });

    it('normalizes whitespace and rejects empty, whitespace-only, or BiDi-only queries', () => {
        expect(normalizeWebSearchQuery('  hello\n\t  world   ')).toBe('hello world');
        expect(normalizeWebSearchQuery('   \n\t  ')).toBe('');
        expect(buildWebSearchUrl('   \n\t  ')).toBeNull();
        expect(buildWebSearchUrl('\u202E')).toBeNull();
        expect(buildWebSearchUrl('\u202Ehello\u2066')).toBe('https://www.google.com/search?q=hello');
    });

    it('encodes normal queries into a Google search URL', () => {
        expect(buildWebSearchUrl('streamnook twitch chat')).toBe(
            'https://www.google.com/search?q=streamnook%20twitch%20chat',
        );
    });

    it('clamps oversized queries to <= 2000 ASCII chars without splitting surrogate pairs', () => {
        const emojiRun = '🔥'.repeat(500);
        const url = buildWebSearchUrl(emojiRun);
        expect(url).not.toBeNull();
        expect(url!.length).toBeLessThanOrEqual(2000);
        const q = decodeURIComponent(url!.slice('https://www.google.com/search?q='.length));
        expect(() => encodeURIComponent(q)).not.toThrow();
        expect(Array.from(q).every((cp) => cp === '🔥')).toBe(true);
    });

    it('truncates previews by code points after stripping BiDi controls', () => {
        const raw = '\u202E' + '😀'.repeat(30);
        const preview = truncateWebSearchPreview(raw, 5);
        expect(preview).toBe('😀😀😀😀😀…');
        expect(truncateWebSearchPreview('short text', 24)).toBe('short text');
    });

    it('cuts the default preview at 12 characters so a quoted label keeps its closing quote', () => {
        expect(truncateWebSearchPreview('a long sentence worth searching for')).toBe('a long sente…');
        expect(truncateWebSearchPreview('twelve chars')).toBe('twelve chars');
    });
});
