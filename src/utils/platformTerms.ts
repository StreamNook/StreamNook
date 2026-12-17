// What each platform calls the two relationships a viewer can have with a channel,
// so the UI uses the words that platform's own users use.
//
// The two concepts are the same everywhere; only the vocabulary moves, and on
// YouTube it moves in a way that INVERTS Twitch's:
//
//   free relationship   Twitch/Kick "Follow"     YouTube "Subscribe"
//   paid relationship   Twitch/Kick "Subscribe"  YouTube "Join" (a membership)
//
// So a button labelled "Subscribe" on a YouTube stream reads to a YouTube viewer
// as the FREE action, while it opens the paid one. Hardcoding Twitch's words is
// not just off-brand there, it is actively misleading.

import type { TranslateFn } from '../i18n';
import type { ProviderId } from '../types/providers';

export interface PlatformTerms {
    follow: string;
    following: string;
    unfollow: string;
    paid: string;
    paidAgain: string;
    paidGift: string;
    paidHolder: string;
}

export function platformTerms(provider: ProviderId | string | undefined, t: TranslateFn): PlatformTerms {
    if (provider === 'youtube') {
        return {
            follow: t('platform-terms-youtube-follow'),
            following: t('platform-terms-youtube-following'),
            unfollow: t('platform-terms-youtube-unfollow'),
            paid: t('platform-terms-youtube-paid'),
            paidAgain: t('platform-terms-youtube-paid-again'),
            paidGift: t('platform-terms-youtube-paid-gift'),
            paidHolder: t('platform-terms-youtube-paid-holder'),
        };
    }
    return {
        follow: t('platform-terms-twitch-follow'),
        following: t('platform-terms-twitch-following'),
        unfollow: t('platform-terms-twitch-unfollow'),
        paid: t('platform-terms-twitch-paid'),
        paidAgain: t('platform-terms-twitch-paid-again'),
        paidGift: t('platform-terms-twitch-paid-gift'),
        paidHolder: t('platform-terms-twitch-paid-holder'),
    };
}

export default platformTerms;
