/**
 * Emoji Service - Converts Unicode emojis to iOS-style emoji images
 * Uses Tauri proxy to fetch CDN-hosted Apple emoji images (bypasses tracking prevention)
 */
import { invoke } from '@tauri-apps/api/core';

import { Logger } from '../utils/logger';
import { LruMap } from './cosmeticsCache';
import { boundedAdd } from '../utils/boundedMap';
const proxiedEmojiCache = new LruMap<string, string>(256);

const pendingEmojiFetches = new Set<string>();

const failedEmojiCodepoints = new Set<string>();
const FAILED_EMOJI_CODEPOINTS_MAX = 1000;

let emojiCacheQueue: string[] = [];
let emojiCacheFlushTimeout: ReturnType<typeof setTimeout> | null = null;

export function queueEmojiForCaching(codepoint: string) {
    if (proxiedEmojiCache.has(codepoint) || pendingEmojiFetches.has(codepoint) || failedEmojiCodepoints.has(codepoint)) {
        return;
    }

    emojiCacheQueue.push(codepoint);
    pendingEmojiFetches.add(codepoint);

    if (emojiCacheFlushTimeout) {
        clearTimeout(emojiCacheFlushTimeout);
    }
    emojiCacheFlushTimeout = setTimeout(flushEmojiCacheQueue, 50);
}

async function flushEmojiCacheQueue() {
    const queue = [...emojiCacheQueue];
    emojiCacheQueue = [];
    emojiCacheFlushTimeout = null;

    const batchSize = 10;
    for (let i = 0; i < queue.length; i += batchSize) {
        const batch = queue.slice(i, i + batchSize);
        await Promise.all(batch.map(async (codepoint) => {
            try {
                const dataUrl = await invoke<string>('get_emoji_image', { codepoint });
                proxiedEmojiCache.set(codepoint, dataUrl);
            } catch (error) {
                boundedAdd(failedEmojiCodepoints, codepoint, FAILED_EMOJI_CODEPOINTS_MAX);
                Logger.warn(`[EmojiService] Failed to cache emoji ${codepoint} (will not retry):`, error);
            } finally {
                pendingEmojiFetches.delete(codepoint);
            }
        }));
    }
}

export function getCachedEmojiUrl(emoji: string, cdnUrl: string): string {
    const codepoint = emojiToCodepoint(emoji);

    if (proxiedEmojiCache.has(codepoint)) {
        return proxiedEmojiCache.get(codepoint)!;
    }

    queueEmojiForCaching(codepoint);
    return cdnUrl;
}

// A flag is two regional-indicator letters, and each letter on its own has
// Emoji_Presentation, so the pair has to be tried first and a lone letter kept
// out of the general alternative. Otherwise a flag splits into its two
// letters (1f1e7 and 1f1f7 for Brazil), neither of which has an image.
const EMOJI_REGEX = /\p{Regional_Indicator}{2}|(?:(?!\p{Regional_Indicator})\p{Emoji_Presentation}|\p{Emoji}\uFE0F)(?:\p{Emoji_Modifier})?(?:\u200D(?:\p{Emoji_Presentation}|\p{Emoji}\uFE0F)(?:\p{Emoji_Modifier})?)*/gu;

// 64px is the highest resolution the emoji-datasource-apple package ships
const APPLE_EMOJI_CDN = 'https://cdn.jsdelivr.net/npm/emoji-datasource-apple@15.1.2/img/apple/64';

export function emojiToCodepoint(emoji: string): string {
    const codepoints: string[] = [];

    for (const char of emoji) {
        const codepoint = char.codePointAt(0);
        if (codepoint !== undefined) {
            // Skip variation selector-16 (FE0F) as it's not always in filenames
            if (codepoint !== 0xFE0F) {
                codepoints.push(codepoint.toString(16).toLowerCase());
            }
        }
    }

    return codepoints.join('-');
}

export type EmojiStyle = 'system' | 'apple' | 'google' | 'twitter' | 'facebook';

const VENDOR_EMOJI_CDN: Record<string, string> = {
    apple: 'https://cdn.jsdelivr.net/npm/emoji-datasource-apple@15.1.2/img/apple/64',
    google: 'https://cdn.jsdelivr.net/npm/emoji-datasource-google@15.1.2/img/google/64',
    facebook: 'https://cdn.jsdelivr.net/npm/emoji-datasource-facebook@15.1.2/img/facebook/64',
};

/**
 * The image for an emoji in a chosen vendor set, or null for the system style
 * (draw the glyph) or an unknown style. Twemoji SVG keeps FE0F inside ZWJ
 * sequences and drops it on non-ZWJ single emoji; raster sets keep FE0F with
 * 4-digit hex padding.
 */
export function vendorEmojiUrl(emoji: string, style: string): string | null {
    if (style === 'system') return null;
    const cps = [...emoji].map((c) => c.codePointAt(0)!);
    if (style === 'twitter') {
        const keepFe0f = emoji.includes('\u200d');
        const cp = (keepFe0f ? cps : cps.filter((c) => c !== 0xfe0f))
            .map((c) => c.toString(16))
            .join('-');
        return `https://cdn.jsdelivr.net/gh/jdecked/twemoji@15.1.0/assets/svg/${cp}.svg`;
    }
    const base = VENDOR_EMOJI_CDN[style];
    if (!base) return null;
    return `${base}/${cps.map((c) => c.toString(16).padStart(4, '0')).join('-')}.png`;
}

export function getAppleEmojiUrl(emoji: string): string {
    const codepoint = emojiToCodepoint(emoji);
    return `${APPLE_EMOJI_CDN}/${codepoint}.png`;
}

/** Does not convert shortcodes (that is async); for optimistic messages only. */
export function parseEmojisSync(text: string): EmojiSegment[] {
    if (!text) {
        return [];
    }

    EMOJI_REGEX.lastIndex = 0;

    const segments: EmojiSegment[] = [];
    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = EMOJI_REGEX.exec(text)) !== null) {
        if (match.index > lastIndex) {
            segments.push({
                type: 'text',
                content: text.substring(lastIndex, match.index),
            });
        }

        const emoji = match[0];
        segments.push({
            type: 'emoji',
            content: emoji,
            emojiUrl: getAppleEmojiUrl(emoji),
        });

        lastIndex = match.index + emoji.length;
    }

    if (lastIndex < text.length) {
        segments.push({
            type: 'text',
            content: text.substring(lastIndex),
        });
    }

    return segments.length > 0 ? segments : [{ type: 'text', content: text }];
}

let shortcodeQueue: Array<{ text: string; resolve: (converted: string) => void }> = [];

/**
 * Replaces emoji shortcodes in text with their unicode equivalents.
 * Only matches shortcodes wrapped in colons like :smiley: or :heart:; the
 * shortcode table lives in Rust (services/emoji_service.rs).
 *
 * Two things keep this off the wire: a text with fewer than two colons cannot
 * hold a `:name:` and goes back untouched, and every text asked for in the
 * same tick rides one round trip.
 */
function replaceShortcodes(text: string): Promise<string> {
    if (!text || text.indexOf(':') === text.lastIndexOf(':')) return Promise.resolve(text);

    return new Promise((resolve) => {
        if (shortcodeQueue.length === 0) queueMicrotask(flushShortcodes);
        shortcodeQueue.push({ text, resolve });
    });
}

async function flushShortcodes(): Promise<void> {
    const batch = shortcodeQueue;
    shortcodeQueue = [];
    try {
        const converted = await invoke<string[]>('convert_emoji_shortcodes_batch', {
            texts: batch.map((entry) => entry.text),
        });
        batch.forEach((entry, i) => entry.resolve(converted[i] ?? entry.text));
    } catch (error) {
        Logger.warn('Failed to convert emoji shortcodes via Rust, returning original text:', error);
        batch.forEach((entry) => entry.resolve(entry.text));
    }
}

export interface EmojiSegment {
    type: 'text' | 'emoji';
    content: string;
    emojiUrl?: string;
}

export async function getProxiedEmojiUrl(emoji: string): Promise<string> {
    const codepoint = emojiToCodepoint(emoji);

    if (proxiedEmojiCache.has(codepoint)) {
        return proxiedEmojiCache.get(codepoint)!;
    }

    try {
        const dataUrl = await invoke<string>('get_emoji_image', { codepoint });

        proxiedEmojiCache.set(codepoint, dataUrl);

        return dataUrl;
    } catch (error) {
        Logger.warn(`Failed to fetch emoji via proxy: ${codepoint}`, error);
        return emoji;
    }
}

export async function parseEmojisProxied(text: string): Promise<EmojiSegment[]> {
    if (!text) {
        return [];
    }

    const processedText = await replaceShortcodes(text);

    EMOJI_REGEX.lastIndex = 0;

    const segments: EmojiSegment[] = [];
    const emojiPromises: Array<{ index: number; emoji: string; promise: Promise<string> }> = [];
    let lastIndex = 0;
    let match: RegExpExecArray | null;
    let segmentIndex = 0;

    while ((match = EMOJI_REGEX.exec(processedText)) !== null) {
        if (match.index > lastIndex) {
            segments.push({
                type: 'text',
                content: processedText.substring(lastIndex, match.index),
            });
            segmentIndex++;
        }

        const emoji = match[0];
        const emojiSegmentIndex = segmentIndex;
        segments.push({
            type: 'emoji',
            content: emoji,
            emojiUrl: emoji,
        });

        emojiPromises.push({
            index: emojiSegmentIndex,
            emoji,
            promise: getProxiedEmojiUrl(emoji),
        });

        segmentIndex++;
        lastIndex = match.index + emoji.length;
    }

    if (lastIndex < processedText.length) {
        segments.push({
            type: 'text',
            content: processedText.substring(lastIndex),
        });
    }

    const results = await Promise.all(emojiPromises.map(p => p.promise));

    emojiPromises.forEach((p, i) => {
        if (segments[p.index]) {
            segments[p.index].emojiUrl = results[i];
        }
    });

    return segments.length > 0 ? segments : [{ type: 'text', content: processedText }];
}
