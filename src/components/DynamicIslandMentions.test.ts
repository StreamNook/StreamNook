// @vitest-environment node
// Verifies DynamicIsland mention notification routing in Toast-only, Island,
// and combined modes, including sound and View action wiring.
import { describe, expect, it, vi } from 'vitest';
import { dispatchMentionNotification, type MentionNotifyPayload } from './inbox/mentionNotifyDispatch';

const sampleEntry = (over: Partial<MentionNotifyPayload> = {}): MentionNotifyPayload => ({
    id: 'm-1',
    platform: 'twitch',
    room: 'xqc',
    channel_login: 'xqc',
    open_key: 'xqc',
    watch_url: 'https://twitch.tv/xqc',
    sender_id: '10',
    sender_login: 'alice',
    sender_name: 'Alice',
    text: '@cackai check this out',
    kind: 'mention',
    at_ms: 1_750_000_000_000,
    read: false,
    removed: false,
    notice: {
        headline: 'Alice mentioned you in xqc',
        body: '@cackai check this out',
    },
    ...over,
});

describe('dispatchMentionNotification', () => {
    it('delivers toast with View action, skipIsland, and sound in Toast-only mode', () => {
        const showPreviewOf = vi.fn();
        const playNotificationSound = vi.fn();
        const addToast = vi.fn();
        const openMention = vi.fn();
        const entry = sampleEntry();

        dispatchMentionNotification({
            entry,
            notificationsEnabled: true,
            useDynamicIsland: false,
            useToast: true,
            soundEnabled: true,
            mentionSoundConfigured: false,
            replySoundConfigured: false,
            showPreviewOf,
            playNotificationSound,
            addToast,
            openMention,
        });

        expect(showPreviewOf).not.toHaveBeenCalled();
        expect(playNotificationSound).toHaveBeenCalledTimes(1);
        expect(addToast).toHaveBeenCalledTimes(1);
        const [message, level, action, options] = addToast.mock.calls[0];
        expect(message).toBe('Alice mentioned you in xqc: @cackai check this out');
        expect(level).toBe('info');
        expect(action.label).toBe('View');
        expect(options).toEqual({ skipIsland: true });

        action.onClick();
        expect(openMention).toHaveBeenCalledWith(entry);
    });

    it('suppresses notification sound when a dedicated reply ping is configured', () => {
        const playNotificationSound = vi.fn();
        dispatchMentionNotification({
            entry: sampleEntry({ kind: 'reply' }),
            notificationsEnabled: true,
            useDynamicIsland: true,
            useToast: true,
            soundEnabled: true,
            mentionSoundConfigured: false,
            replySoundConfigured: true,
            showPreviewOf: vi.fn(),
            playNotificationSound,
            addToast: vi.fn(),
            openMention: vi.fn(),
        });

        expect(playNotificationSound).not.toHaveBeenCalled();
    });

    it('does nothing when master notificationsEnabled is false', () => {
        const showPreviewOf = vi.fn();
        const playNotificationSound = vi.fn();
        const addToast = vi.fn();

        dispatchMentionNotification({
            entry: sampleEntry(),
            notificationsEnabled: false,
            useDynamicIsland: true,
            useToast: true,
            soundEnabled: true,
            mentionSoundConfigured: false,
            replySoundConfigured: false,
            showPreviewOf,
            playNotificationSound,
            addToast,
            openMention: vi.fn(),
        });

        expect(showPreviewOf).not.toHaveBeenCalled();
        expect(playNotificationSound).not.toHaveBeenCalled();
        expect(addToast).not.toHaveBeenCalled();
    });
});
