// Mention notification routing for DynamicIsland: fans out mention-notify
// events to Dynamic Island preview, toast (with View action and skipIsland),
// and sound without double-playing when a dedicated mention/reply ping is set.
import type { MentionEntry } from '../../types';
import { toMentionItem, type MentionItem } from './islandHistory';
import { t as translate } from '../../i18n';

export type MentionNotifyPayload = MentionEntry & {
    notice?: {
        headline?: string;
        body?: string;
    };
};

export function formatMentionToastText(entry: MentionNotifyPayload): string {
    const rawBody = (entry.notice?.body ?? entry.text ?? '').trim();
    const snippet = rawBody.length > 80 ? `${rawBody.slice(0, 80)}...` : rawBody;
    if (entry.notice?.headline) {
        return snippet ? `${entry.notice.headline}: ${snippet}` : entry.notice.headline;
    }
    const sender = entry.sender_name || entry.sender_login;
    const channel = entry.channel_login || entry.room;
    const headlineKey =
        entry.kind === 'reply'
            ? 'mention-notify-dispatch-reply'
            : entry.kind === 'gift'
            ? 'mention-notify-dispatch-gift'
            : entry.kind === 'word'
            ? 'mention-notify-dispatch-word'
            : 'mention-notify-dispatch-mention';
    const headline = translate(headlineKey, { sender, channel });
    return snippet ? `${headline}: ${snippet}` : headline;
}

export function dispatchMentionNotification(params: {
    entry: MentionNotifyPayload;
    notificationsEnabled: boolean;
    useDynamicIsland: boolean;
    useToast: boolean;
    soundEnabled: boolean;
    mentionSoundConfigured: boolean;
    replySoundConfigured: boolean;
    showPreviewOf: (item: MentionItem) => void;
    playNotificationSound: () => void;
    addToast: (
        message: string,
        type: 'info',
        action: { label: string; onClick: () => void },
        options: { skipIsland: true },
    ) => void;
    openMention: (entry: MentionEntry) => void;
}): void {
    const {
        entry,
        notificationsEnabled,
        useDynamicIsland,
        useToast,
        soundEnabled,
        mentionSoundConfigured,
        replySoundConfigured,
        showPreviewOf,
        playNotificationSound,
        addToast,
        openMention,
    } = params;
    if (!notificationsEnabled || !entry?.id) return;
    if (useDynamicIsland) {
        showPreviewOf(toMentionItem(entry));
    }
    if (soundEnabled) {
        const handledByPing =
            entry.kind === 'reply'
                ? replySoundConfigured
                : entry.kind === 'mention' || entry.kind === 'gift'
                ? mentionSoundConfigured
                : false;
        if (!handledByPing) {
            playNotificationSound();
        }
    }
    if (useToast) {
        addToast(
            formatMentionToastText(entry),
            'info',
            { label: translate('mention-notify-dispatch-view'), onClick: () => openMention(entry) },
            { skipIsland: true },
        );
    }
}
