/**
 * Extracts game/category names and special event names from badge descriptions
 * and "more info" text, for deep links to category views or drops campaigns.
 */

export interface ParsedBadgeLink {
    type: 'category' | 'drops';
    name: string;
    originalText: string;
}

function isValidCategoryName(name: string): boolean {
    if (!name || name.length < 3) return false;

    if (name.length > 60) return false;

    const invalidWords = [
        'any', 'same', 'the', 'a', 'an',
        'you', 'your', 'need', 'to', 'from', 'between',
        'download', 'export', 'share', 'link', 'clip',
        'earn', 'badge', 'exclusive', 'unlock',
        'subscribe', 'gift', 'subscription',
    ];

    const nameLower = name.toLowerCase();

    if (invalidWords.includes(nameLower)) return false;

    let sentenceWordCount = 0;
    for (const word of invalidWords) {
        if (nameLower.includes(` ${word} `) || nameLower.startsWith(`${word} `) || nameLower.endsWith(` ${word}`)) {
            sentenceWordCount++;
        }
    }
    if (sentenceWordCount >= 2) return false;

    const wordCount = name.split(/\s+/).length;
    if (wordCount > 8) return false;

    return true;
}

/**
 * Extract category/game names from badge text.
 * Looks for patterns like:
 * - "in the Tom Clancy's Rainbow Six Siege X category"
 * - "the Marvel Rivals category"
 * - "to a Rainbow Six Siege X streamer"
 * 
 * IMPORTANT: Rejects "any category" patterns as these are not specific categories.
 */
export function extractCategoryName(text: string): ParsedBadgeLink | null {
    if (!text) return null;

    const normalizedText = text
        .replace(/[\u2018\u2019\u201A\u201B]/g, "'")
        .replace(/[\u201C\u201D\u201E\u201F]/g, '"');

    if (/\bany\s+category\b/i.test(normalizedText)) {
        return null;
    }

    if (/\bfrom\s+any\b/i.test(normalizedText)) {
        return null;
    }

    const categoryPattern1 = /(?:in|from|streaming)\s+the\s+([A-Za-z0-9][\w\s:'"\-&!.,]{2,50}?)\s+category/i;
    const match1 = normalizedText.match(categoryPattern1);
    if (match1) {
        const name = match1[1].trim();
        if (isValidCategoryName(name)) {
            return {
                type: 'category',
                name: name,
                originalText: match1[0],
            };
        }
    }

    const streamerPattern = /to\s+(?:a|an)\s+([A-Za-z0-9][\w\s:'"\-&!.,]{2,50}?)\s+(?:streamer|creator|broadcaster)/i;
    const matchStreamer = normalizedText.match(streamerPattern);
    if (matchStreamer) {
        const name = matchStreamer[1].trim();
        if (isValidCategoryName(name)) {
            return {
                type: 'category',
                name: name,
                originalText: matchStreamer[0],
            };
        }
    }

    const categoryPattern2 = /streamer\s+in\s+the\s+([A-Za-z0-9][\w\s:'"\-&!.,]{2,50}?)\s+category/i;
    const match2 = normalizedText.match(categoryPattern2);
    if (match2) {
        const name = match2[1].trim();
        if (isValidCategoryName(name)) {
            return {
                type: 'category',
                name: name,
                originalText: match2[0],
            };
        }
    }

    return null;
}

/**
 * Extract special event/drops names from badge text.
 * Looks for patterns like:
 * - "watching the 2025 Streamer Awards"
 * - "the 2025 Streamer Awards"
 * - "watch X minutes of [Event]"
 */
export function extractDropsEventName(text: string): ParsedBadgeLink | null {
    if (!text) return null;

    const normalizedText = text
        .replace(/[\u2018\u2019\u201A\u201B]/g, "'")
        .replace(/[\u201C\u201D\u201E\u201F]/g, '"');

    const watchingPattern = /watching\s+the\s+((?:20\d{2}\s+)?[A-Za-z0-9\s:'\-&!]+?)(?:\s*!|\s*\.|\s*,|$)/i;
    const matchWatching = normalizedText.match(watchingPattern);
    if (matchWatching) {
        const name = matchWatching[1].trim();
        if (name.length > 3 &&
            !name.toLowerCase().includes('stream') &&
            !name.toLowerCase().includes('live') &&
            !/^\d+\s*(minute|hour)/i.test(name)) {
            return {
                type: 'drops',
                name: name,
                originalText: matchWatching[0],
            };
        }
    }

    // Handles copy such as "Watch 30 minutes on the /dnd channel during D&D Dungeon Masters: Heroes of Baldur's Gate!"
    // without capturing the leading "on the (/dnd )?channel during " clause as part of the event name.
    const watchDuringPattern = /watch(?:ing)?\s+\d+\s+(?:minute|hour|min|hr)s?\b[^.!?\n]*?\bduring\s+(?:the\s+(?:launch\s+of\s+)?)?(.+?)(?:\s+stream|\s+live|\s+broadcast|[.,;!]|$)/i;
    const matchDuring = normalizedText.match(watchDuringPattern);
    if (matchDuring) {
        const cleanName = matchDuring[1].trim().replace(/^(the|a|an)\s+/i, '');
        if (cleanName.length > 3 &&
            !cleanName.toLowerCase().includes('twitch') &&
            !cleanName.toLowerCase().includes('badge') &&
            !/^(event|campaign|window|launch|season)\b/i.test(cleanName)) {
            return {
                type: 'drops',
                name: cleanName,
                originalText: matchDuring[0],
            };
        }
    }

    // Requires "of " so location clauses like "on the channel ..." or "in the ... category"
    // are never captured as an event name.
    const watchPattern = /watch(?:ing)?\s+\d+\s+(?:minute|hour|min|hr)s?\s+of\s+(?:the\s+)?(.+?)(?:\s+stream|\s+live|\s+broadcast|[.,;!]|$)/i;
    const match1 = normalizedText.match(watchPattern);
    if (match1) {
        const name = match1[1].trim();
        const cleanName = name.replace(/^(the|a|an)\s+/i, '');
        if (cleanName.length > 3 &&
            !cleanName.toLowerCase().includes('twitch') &&
            !cleanName.toLowerCase().includes('badge') &&
            !/^(?:any|on|in|at|from|for|to)\b/i.test(cleanName) &&
            !/\b(?:streamer|creator|channel|category)\b/i.test(cleanName)) {
            return {
                type: 'drops',
                name: cleanName,
                originalText: match1[0],
            };
        }
    }

    const yearEventPattern = /(?:^|[.\s])the\s+(20\d{2}\s+[A-Za-z0-9\s'\-&!]+?)(?:\s+event|\s+celebration|\s+anniversary|[.,;!]|$)/i;
    const match2 = normalizedText.match(yearEventPattern);
    if (match2) {
        const name = match2[1].trim();
        if (name.length > 5 &&
            !name.toLowerCase().includes('twitch') &&
            !name.toLowerCase().includes('badge')) {
            return {
                type: 'drops',
                name: name,
                originalText: match2[0],
            };
        }
    }

    return null;
}

/**
 * moreInfo often has the fuller category name ("Tom Clancy's Rainbow Six Siege X")
 * where description has a shorter one; subscribe/gift badges prefer category
 * links over drops.
 */
export function parseBadgeForLinks(
    description: string | undefined,
    moreInfo: string | undefined
): ParsedBadgeLink[] {
    const links: ParsedBadgeLink[] = [];
    const seenTypes = new Set<string>();

    const descriptionText = description || '';
    const moreInfoText = moreInfo || '';

    const isSubscribeBadge = /subscrib|gift/i.test(descriptionText + moreInfoText);

    const categoryFromDesc = extractCategoryName(descriptionText);
    const categoryFromInfo = extractCategoryName(moreInfoText);

    let bestCategory: ParsedBadgeLink | null = null;

    if (categoryFromDesc && categoryFromInfo) {
        const descName = categoryFromDesc.name.toLowerCase();
        const infoName = categoryFromInfo.name.toLowerCase();

        if (infoName.includes(descName) || categoryFromInfo.name.length > categoryFromDesc.name.length) {
            bestCategory = categoryFromInfo;
        } else if (descName.includes(infoName)) {
            bestCategory = categoryFromDesc;
        } else {
            bestCategory = categoryFromInfo;
        }
    } else {
        bestCategory = categoryFromInfo || categoryFromDesc;
    }

    if (bestCategory) {
        links.push(bestCategory);
        seenTypes.add('category');
    }

    if (!isSubscribeBadge || links.length === 0) {
        const dropsFromDesc = extractDropsEventName(descriptionText);
        if (dropsFromDesc && !seenTypes.has('drops')) {
            const categoryName = bestCategory?.name.toLowerCase() || '';
            const dropsName = dropsFromDesc.name.toLowerCase();
            if (!categoryName || (!categoryName.includes(dropsName) && !dropsName.includes(categoryName))) {
                links.push(dropsFromDesc);
                seenTypes.add('drops');
            }
        }

        if (!seenTypes.has('category') && !seenTypes.has('drops')) {
            const dropsFromInfo = extractDropsEventName(moreInfoText);
            if (dropsFromInfo) {
                links.push(dropsFromInfo);
                seenTypes.add('drops');
            }
        }
    }

    return links;
}
