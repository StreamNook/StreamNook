/**
 * Helpers for sanitizing, previewing, and encoding user-selected text into web search URLs.
 */

const GOOGLE_SEARCH_PREFIX = 'https://www.google.com/search?q=';
const MAX_WEB_SEARCH_URL_LENGTH = 2000;
const BIDI_CONTROL_PATTERN = /[\u200E\u200F\u202A-\u202E\u2066-\u2069]/g;

export function stripBidiControls(s: string): string {
    return s.replace(BIDI_CONTROL_PATTERN, '');
}

export function normalizeWebSearchQuery(raw: string): string {
    return raw.replace(/\s+/g, ' ').trim();
}

export function buildWebSearchUrl(raw: string): string | null {
    const normalized = normalizeWebSearchQuery(stripBidiControls(raw));
    if (!normalized) return null;

    const direct = `${GOOGLE_SEARCH_PREFIX}${encodeURIComponent(normalized)}`;
    if (direct.length <= MAX_WEB_SEARCH_URL_LENGTH) {
        return direct;
    }

    const codePoints = Array.from(normalized);
    let low = 0;
    let high = codePoints.length;
    while (low < high) {
        const mid = Math.ceil((low + high) / 2);
        const candidate = `${GOOGLE_SEARCH_PREFIX}${encodeURIComponent(codePoints.slice(0, mid).join(''))}`;
        if (candidate.length <= MAX_WEB_SEARCH_URL_LENGTH) {
            low = mid;
        } else {
            high = mid - 1;
        }
    }

    if (low === 0) return null;
    const trimmed = codePoints.slice(0, low).join('').trim();
    if (!trimmed) return null;
    return `${GOOGLE_SEARCH_PREFIX}${encodeURIComponent(trimmed)}`;
}

export const WEB_SEARCH_PREVIEW_CHARS = 12;

export function truncateWebSearchPreview(raw: string, maxChars = WEB_SEARCH_PREVIEW_CHARS): string {
    const cleaned = normalizeWebSearchQuery(stripBidiControls(raw));
    if (!cleaned) return '';
    const codePoints = Array.from(cleaned);
    if (codePoints.length <= maxChars) return cleaned;
    return `${codePoints.slice(0, maxChars).join('')}…`;
}
