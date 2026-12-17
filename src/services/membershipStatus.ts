import { invoke } from '@tauri-apps/api/core';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import { formatWhen } from '../utils/formatWhen';
import type { TranslateFn } from '../i18n';

// The member's own membership status line. streamnook.app computes it and Rust
// (services/membership_status.rs) fetches and caches it; this file only turns
// it into words. It lives in TS because the dates are formatted in the
// viewer's locale. The wording matches the streamnook.app account page.

export type MembershipKind = 'paid' | 'gifted' | 'gifted_over_paid' | 'boost' | 'none';

export type BillingNote =
    | 'paused'
    | 'continues'
    | 'continues_paypal'
    | 'none_set_up'
    | 'ends_at_period_end'
    | 'renews'
    | 'past_due'
    | 'unknown';

export interface MembershipStatus {
    kind: MembershipKind;
    processor: string | null;
    giftPermanent: boolean;
    giftStartsAt: string | null;
    giftEndsAt: string | null;
    /** The free month for boosting is running; the gifted months start when it ends. */
    giftWaitsForBoost: boolean;
    /** When the free month a Discord boost earned ends, while it runs. */
    boostEndsAt?: string | null;
    /** Gifted months still to come; they count toward the member's total. */
    giftMonthsQueued: number;
    billingNote: BillingNote | null;
    billingResumesAt: string | null;
    renewsAt: string | null;
    paidEndsAt: string | null;
    /** Lifetime credited/paid supporter months from `user_subscriber_state` (SN-817). */
    totalMonths?: number | null;
    firstSubscribedAt?: string | null;
    lastPaidAt?: string | null;
    canceledAt?: string | null;
    endedAt?: string | null;
}

export interface MembershipStatusCopy {
    /** One word beside the status dot. */
    label: string;
    tone: 'gift' | 'ok' | 'warn';
    headline: string;
    detail: string | null;
}

export const getMembershipStatus = (force = false): Promise<MembershipStatus | null> =>
    invoke<MembershipStatus | null>('get_membership_status', { force }).catch(() => null);

export const onMembershipStatusChanged = (cb: (status: MembershipStatus) => void): Promise<UnlistenFn> =>
    listen<MembershipStatus>('membership-status-changed', (e) => cb(e.payload));

/** "Mar 3", or "Mar 3, 2027" when the date falls in another year. */
export const shortDate = (iso: string, now: Date = new Date(), locale?: string): string => {
    const d = new Date(iso);
    const sameYear = d.getFullYear() === now.getFullYear();
    return formatWhen(d, locale,
        sameYear ? { month: 'short', day: 'numeric' } : { month: 'short', day: 'numeric', year: 'numeric' },
    );
};

export const membershipStatusCopy = (
    s: MembershipStatus,
    t: TranslateFn,
    fmt: (iso: string) => string = (iso) => shortDate(iso),
): MembershipStatusCopy | null => {
    switch (s.kind) {
        case 'gifted':
        case 'gifted_over_paid': {
            // The free month for boosting runs first; the gifted months follow it.
            if (s.giftWaitsForBoost && s.giftEndsAt) {
                return {
                    label: t('membership-status-label-gifted'),
                    tone: 'gift',
                    headline: t('membership-status-gifted-ends', { date: fmt(s.giftEndsAt) }),
                    detail: s.boostEndsAt
                        ? t('membership-status-boost-runs-until', { date: fmt(s.boostEndsAt) })
                        : t('membership-status-boost-runs-first'),
                };
            }
            const headline = s.giftPermanent || !s.giftEndsAt
                ? t('membership-status-gifted-permanent')
                : s.giftStartsAt
                    ? t('membership-status-gifted-starts-ends', { start: fmt(s.giftStartsAt), end: fmt(s.giftEndsAt) })
                    : t('membership-status-gifted-ends', { date: fmt(s.giftEndsAt) });
            let detail: string | null;
            switch (s.billingNote) {
                case 'paused':
                    detail = s.billingResumesAt
                        ? t('membership-status-billing-paused-resumes', { date: fmt(s.billingResumesAt) })
                        : t('membership-status-billing-paused');
                    break;
                case 'continues_paypal':
                    detail = t('membership-status-billing-paypal');
                    break;
                case 'continues':
                    detail = t('membership-status-billing-card');
                    break;
                case 'ends_at_period_end':
                    detail = t('membership-status-billing-cancel');
                    break;
                case 'none_set_up':
                    detail = s.giftPermanent
                        ? t('membership-status-billing-none-permanent')
                        : t('membership-status-billing-none-ends');
                    break;
                default:
                    detail = null;
            }
            return { label: t('membership-status-label-gifted'), tone: 'gift', headline, detail };
        }
        case 'paid':
            if (s.billingNote === 'past_due') {
                return {
                    label: t('membership-status-label-past-due'),
                    tone: 'warn',
                    headline: t('membership-status-paid-past-due'),
                    detail: t('membership-status-paid-past-due-detail'),
                };
            }
            if (s.billingNote === 'ends_at_period_end') {
                return {
                    label: t('membership-status-label-ending'),
                    tone: 'warn',
                    headline: s.paidEndsAt
                        ? t('membership-status-paid-ends', { date: fmt(s.paidEndsAt) })
                        : t('membership-status-paid-ending'),
                    detail: t('membership-status-paid-ending-detail'),
                };
            }
            return {
                label: t('membership-status-label-paid'),
                tone: 'ok',
                headline: s.renewsAt
                    ? t('membership-status-paid-renews', { date: fmt(s.renewsAt) })
                    : t('membership-status-paid'),
                detail: null,
            };
        case 'boost':
            return {
                label: t('membership-status-label-boost'),
                tone: 'gift',
                headline: s.boostEndsAt
                    ? t('membership-status-boost-ends', { date: fmt(s.boostEndsAt) })
                    : t('membership-status-boost'),
                detail: t('membership-status-boost-detail'),
            };
        default:
            return null;
    }
};
