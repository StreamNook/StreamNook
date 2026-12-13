import { invoke } from '@tauri-apps/api/core';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import { formatWhen } from '../utils/formatWhen';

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
    fmt: (iso: string) => string = (iso) => shortDate(iso),
): MembershipStatusCopy | null => {
    switch (s.kind) {
        case 'gifted':
        case 'gifted_over_paid': {
            // The free month for boosting runs first; the gifted months follow it.
            if (s.giftWaitsForBoost && s.giftEndsAt) {
                return {
                    label: 'Gifted',
                    tone: 'gift',
                    headline: `Gifted membership · ends ${fmt(s.giftEndsAt)}`,
                    detail: s.boostEndsAt
                        ? `Your free month for boosting runs until ${fmt(s.boostEndsAt)}, then your gifted months begin.`
                        : 'Your free month for boosting runs first, then your gifted months begin.',
                };
            }
            const headline = s.giftPermanent || !s.giftEndsAt
                ? 'Gifted membership · permanent'
                : s.giftStartsAt
                    ? `Gifted membership · starts ${fmt(s.giftStartsAt)}, ends ${fmt(s.giftEndsAt)}`
                    : `Gifted membership · ends ${fmt(s.giftEndsAt)}`;
            let detail: string | null;
            switch (s.billingNote) {
                case 'paused':
                    detail = s.billingResumesAt
                        ? `Your billing is paused and resumes on its own on ${fmt(s.billingResumesAt)}.`
                        : 'Your billing is paused for the gift.';
                    break;
                case 'continues_paypal':
                    detail = 'Your PayPal billing continues as usual.';
                    break;
                case 'continues':
                    detail = 'Your card billing continues as usual.';
                    break;
                case 'ends_at_period_end':
                    detail = 'Your paid membership is set to cancel, so nothing will be charged.';
                    break;
                case 'none_set_up':
                    detail = s.giftPermanent
                        ? 'No billing set up, nothing is ever charged.'
                        : 'No billing set up, it simply ends then.';
                    break;
                default:
                    detail = null;
            }
            return { label: 'Gifted', tone: 'gift', headline, detail };
        }
        case 'paid':
            if (s.billingNote === 'past_due') {
                return {
                    label: 'Past due',
                    tone: 'warn',
                    headline: 'Paid membership · last payment did not go through',
                    detail: 'Update your payment method to keep it.',
                };
            }
            if (s.billingNote === 'ends_at_period_end') {
                return {
                    label: 'Ending',
                    tone: 'warn',
                    headline: s.paidEndsAt ? `Paid membership · ends ${fmt(s.paidEndsAt)}` : 'Paid membership · ending',
                    detail: 'Nothing more will be charged.',
                };
            }
            return {
                label: 'Paid',
                tone: 'ok',
                headline: s.renewsAt ? `Paid membership · renews ${fmt(s.renewsAt)}` : 'Paid membership',
                detail: null,
            };
        case 'boost':
            return {
                label: 'Boost',
                tone: 'gift',
                headline: s.boostEndsAt
                    ? `Free month for boosting · ends ${fmt(s.boostEndsAt)}`
                    : 'Free month for boosting',
                detail: 'Thanks for boosting the StreamNook Discord. Nothing is charged, and the Uplift badge is yours to keep.',
            };
        default:
            return null;
    }
};
