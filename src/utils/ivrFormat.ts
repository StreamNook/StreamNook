import type { TranslateFn } from '../i18n';
import type { AppFormatter } from '../i18n/format';
import { Logger } from './logger';

// Display helpers for account facts that come from IVR. The facts themselves are
// fetched and cached in Rust (services/ivr.rs, get_ivr_*_summary).

export function formatIVRDate(
    dateString: string,
    t: TranslateFn,
    fmt: Pick<AppFormatter, 'date' | 'relative'>,
    includeRelative: boolean = true,
): string {
    try {
        const date = new Date(dateString);
        const now = new Date();

        const absoluteDate = fmt.date(date, {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });

        if (!includeRelative) {
            return absoluteDate;
        }

        const diffMs = now.getTime() - date.getTime();
        const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
        const diffMonths = Math.floor(diffDays / 30);
        const diffYears = Math.floor(diffDays / 365);

        let relativeTime: string;
        if (diffYears > 0) {
            relativeTime = fmt.relative(-diffYears, 'year');
        } else if (diffMonths > 0) {
            relativeTime = fmt.relative(-diffMonths, 'month');
        } else if (diffDays > 0) {
            relativeTime = fmt.relative(-diffDays, 'day');
        } else {
            relativeTime = fmt.relative(0, 'day');
        }

        return t('ivr-format-date-with-relative', { date: absoluteDate, relative: relativeTime });
    } catch (error) {
        Logger.error('[IVR] Failed to format date:', error);
        return dateString;
    }
}

export function formatSubTenure(streak: number | null, cumulative: number | null, t: TranslateFn): string {
    if (streak === null && cumulative === null) return '';
    if (streak === null) return t('ivr-format-months', { count: cumulative! });
    if (cumulative === null) return t('ivr-format-months', { count: streak });

    if (streak === cumulative) {
        return t('ivr-format-months', { count: streak });
    }

    return t('ivr-format-months-cumulative', { count: streak, cumulative });
}
