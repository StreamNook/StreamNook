import { useState, useEffect, type CSSProperties } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { DiscordGlyph } from '../ui/DiscordGlyph';
import streamnookLogo from '../../assets/streamnook-logo.png';
import { SettingsSection, SettingsRow } from './_primitives';
import { useAppStore } from '../../stores/AppStore';
import { IS_MOBILE } from '../../utils/platform';
import { GroupLabel } from '../../mobile/ui/GroupedList';
import { useSettingReset } from './settingReset';

import { Logger } from '../../utils/logger';
import { useClientPlatform } from '../../hooks/useClientPlatform';
import { OtherPlatformLinks } from '../OtherPlatformLinks';
import { PlatformLogo } from '../ui/PlatformLogo';

const Toggle = ({ enabled, onChange }: { enabled: boolean; onChange: () => void }) => (
    <button
        onClick={onChange}
        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors flex-shrink-0 ${enabled ? 'bg-accent' : 'bg-gray-600'}`}
    >
        <span
            className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${enabled ? 'translate-x-6' : 'translate-x-1'}`}
        />
    </button>
);

/** The community Discord card as Rust reads it (cached, refreshed at most
 *  once a minute). A failed read still answers, with the server details null. */
interface CommunityInvite {
    name: string | null;
    description: string | null;
    icon_url: string | null;
    /** The server icon to try in order (the animated one, then the same icon
     *  still); the card shows the first one that loads, else the StreamNook logo. */
    icon_urls?: string[];
    /** The hosted banner first, then the server's own; the card shows the
     *  first one that loads. */
    banner_urls: string[];
    online: number | null;
    members: number | null;
    invite_url: string;
    invite_label: string;
}

// Inline -webkit clamp so we don't depend on the Tailwind line-clamp utility
// being enabled in this project's config.
const clamp = (lines: number): CSSProperties => ({
    display: '-webkit-box',
    WebkitLineClamp: lines,
    WebkitBoxOrient: 'vertical',
    overflow: 'hidden',
});

const SupportSettings = () => {
    const [invite, setInvite] = useState<CommunityInvite | null>(null);
    // Banners that failed to load; the header falls through to the next one.
    const [failedBanners, setFailedBanners] = useState<string[]>([]);
    // Icons that failed to load; the frame falls through to the next, then the logo.
    const [failedIcons, setFailedIcons] = useState<string[]>([]);

    useEffect(() => {
        const read = () => {
            invoke<CommunityInvite>('get_community_invite')
                .then(setInvite)
                .catch((error) => Logger.error('Failed to read the community invite:', error));
        };

        read();
        const interval = setInterval(read, 60000);
        return () => clearInterval(interval);
    }, []);

    const inviteUrl = invite?.invite_url ?? null;
    const handleJoinCommunity = async () => {
        if (!inviteUrl) return;
        try {
            const { open } = await import('@tauri-apps/plugin-shell');
            await open(inviteUrl);
        } catch (err) {
            Logger.error('Failed to open Discord invite:', err);
            window.open(inviteUrl, '_blank');
        }
    };

    const name = invite?.name ?? 'StreamNook';
    const iconUrl =
        (invite?.icon_urls ?? (invite?.icon_url ? [invite.icon_url] : [])).find((url) => !failedIcons.includes(url)) ??
        null;
    const bannerUrl = invite?.banner_urls.find((url) => !failedBanners.includes(url)) ?? null;
    const description = invite?.description ?? null;
    const presence = invite?.online;
    const members = invite?.members;
    const hasCounts = typeof presence === 'number' && typeof members === 'number';

    // Matches the card's own surface so the overlapping icon reads as cut into
    // the card (theme-aware, not a fixed dark value).
    const cutoutBorder = { borderColor: 'var(--color-background-tertiary)' } as CSSProperties;

    return (
        // The phone reads as its other settings pages: sections down the page,
        // one gap between them. The desktop centers the invite in its pane.
        <div className={IS_MOBILE ? 'space-y-6' : 'flex min-h-full flex-col items-center py-6'}>
            {/* my-auto centers the card group vertically when there's room, and degrades
                to top-aligned + scrollable when the card is taller than the pane — unlike
                justify-center, which clips the top of an overflowing card out of reach. */}
            <div className={`flex w-full flex-col items-center ${IS_MOBILE ? '' : 'my-auto max-w-[400px]'}`}>
                {/* The phone names the card's section like every other one on
                    its settings pages, as the iPhone page does. */}
                {IS_MOBILE && (
                    <GroupLabel as="h3" className="self-stretch px-4 pb-2" data-settings-section="Community">
                        Community
                    </GroupLabel>
                )}
                {/* Intro — anchors the tab so the page reads as a deliberate, centered
                    invite screen rather than one stray bar across a wide empty page. */}
                <div className="mb-5 flex max-w-[340px] flex-col items-center text-center">
                <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-accent/10 p-2.5">
                    <img src={streamnookLogo} alt="StreamNook" className="h-full w-full object-contain" />
                </div>
                <h2 className="text-[17px] font-semibold text-textPrimary">Join the community</h2>
                <p className="mt-1.5 text-[13px] leading-relaxed text-textSecondary">
                    Get help, request features, hear about updates, and hang out with other StreamNook users.
                </p>
            </div>

                {/* Discord invite preview card */}
                <div className="glass-panel w-full overflow-hidden text-left">
                {/* Header — the server banner when one exists, otherwise a soft
                    on-brand tint. A gently letterboxed 2:1 strip: shows nearly the
                    whole banner while keeping the card compact. A bottom scrim keeps
                    the icon/name legible over any banner art (legibility, not glow). */}
                <div className="relative aspect-[2/1]">
                    {bannerUrl ? (
                        <img
                            src={bannerUrl}
                            alt=""
                            className="absolute inset-0 h-full w-full object-cover"
                            onError={() => setFailedBanners((failed) => [...failed, bannerUrl])}
                        />
                    ) : (
                        <div className="absolute inset-0" style={{ background: 'rgba(215, 165, 140, 0.07)' }} />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/55 to-transparent" />
                </div>

                <div className="px-4 pb-4">
                    {/* Server icon, overlapping the header */}
                    <div className="-mt-9 mb-3 flex">
                        <div className="flex-shrink-0">
                            {/* Frosted glass lives on the container itself, not a child layer:
                                an element's own backdrop-filter is clipped by its own radius,
                                whereas a child backdrop-filter layer isn't clipped by the parent's
                                rounded corners and its square edges poke through. Transparent areas
                                of the icon then rest on a plain frosted blur (no color bleed); an
                                opaque square icon simply covers it. */}
                            <div
                                // glass-exempt: an icon frame on the solid settings page; the icon covers it.
                                className={`relative h-[68px] w-[68px] overflow-hidden rounded-2xl border ${
                                    iconUrl ? 'bg-white/[0.04] backdrop-blur-md' : ''
                                }`}
                                style={cutoutBorder}
                            >
                                {iconUrl ? (
                                    <img
                                        src={iconUrl}
                                        alt={name}
                                        className="absolute inset-0 h-full w-full object-contain"
                                        onError={() => setFailedIcons((failed) => [...failed, iconUrl])}
                                    />
                                ) : (
                                    <div className="flex h-full w-full items-center justify-center bg-accent/10 p-3">
                                        <img
                                            src={streamnookLogo}
                                            alt="StreamNook"
                                            className="h-full w-full object-contain"
                                        />
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Name + invite handle */}
                    <h3 className="truncate text-[15px] font-semibold text-textPrimary">{name}</h3>
                    <p className="mt-0.5 text-[11px] font-medium uppercase tracking-[0.08em] text-textMuted">
                        {invite?.invite_label ?? '\u00a0'}
                    </p>

                    {description && (
                        <p className="mt-2.5 text-[12.5px] leading-relaxed text-textSecondary" style={clamp(2)}>
                            {description}
                        </p>
                    )}

                    {/* Online / member counts */}
                    {hasCounts && (
                        <div className="mt-3 flex items-center gap-4">
                            <span className="flex items-center gap-1.5 text-[12px] text-textSecondary">
                                {/* The live pulse rides the online count now — a Discord server
                                    is always "online", so a presence dot on its icon was noise. */}
                                <span className="relative flex h-2 w-2">
                                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-500 opacity-60" />
                                    <span className="relative inline-flex h-2 w-2 rounded-full bg-green-500" />
                                </span>
                                <span className="font-semibold text-textPrimary">
                                    {presence!.toLocaleString()}
                                </span>{' '}
                                Online
                            </span>
                            <span className="flex items-center gap-1.5 text-[12px] text-textSecondary">
                                <span className="h-2 w-2 rounded-full bg-textMuted/50" />
                                <span className="font-semibold text-textPrimary">
                                    {members!.toLocaleString()}
                                </span>{' '}
                                Members
                            </span>
                        </div>
                    )}

                    <button
                        onClick={handleJoinCommunity}
                        className="discord-join-button mt-4 flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-[13px] font-semibold text-white"
                    >
                        <DiscordGlyph size={17} />
                        Join the Discord
                    </button>
                </div>
                </div>
            </div>

            {/* Full width: this column centers its children, and the section's short
                rows would otherwise shrink it to their own width. */}
            {IS_MOBILE && (
                <div className="w-full">
                    <DevicesSection />
                </div>
            )}
            <DiagnosticLoggingSection />
            <DataRecordedSection />
        </div>
    );
};

/**
 * Phone only: which build this is, and the other platforms StreamNook runs on.
 * The desktop says the same in its About popup (the title bar's StreamNook
 * mark); the phone has no title bar, so it lives here.
 */
const DevicesSection = () => {
    const { current, others, version } = useClientPlatform();
    return (
        <SettingsSection label="Devices">
            <SettingsRow
                title="This device"
                logo={<PlatformLogo platform={current.key} />}
                description={version ? `${current.name} · Version ${version}` : current.name}
            />
            <SettingsRow title="Also on your other devices">
                <OtherPlatformLinks platforms={others} large className="mb-1" />
            </SettingsRow>
        </SettingsSection>
    );
};

/**
 * The diagnostic logging toggle.
 *
 * `error_reporting_enabled` already drove the log level (Rust applies it when
 * it is saved), but it had no control anywhere in the app, so the only way to raise
 * the log level was to edit settings.json by hand. That is precisely the moment
 * someone needs it: they are trying to produce a log for a bug report and the
 * file is empty apart from the watchdog line.
 *
 * Lives on Support because that is where a person goes when something is wrong,
 * and it is the page a maintainer will point them at.
 */
/** Phone only: Rust zips the logs and hands them to Downloads or the share sheet. */
async function exportLogs(to: 'downloads' | 'share') {
    const toast = useAppStore.getState().addToast;
    try {
        const result = await invoke<string>('export_logs', { to });
        if (result === 'saved') toast('Saved to your Downloads folder.', 'success');
        else if (result === 'empty') toast('Nothing has been logged yet.', 'info');
    } catch (e) {
        Logger.warn('[Support] export logs failed:', e);
        toast('Could not get the logs. Try again.', 'error');
    }
}

const DiagnosticLoggingSection = () => {
    const settings = useAppStore((s) => s.settings);
    const { updateSettings } = useAppStore.getState();
    // Absent means ON, matching how AppStore reads it (`!== false`), so an
    // existing install is not silently switched off by adding this control.
    const enabled = settings.error_reporting_enabled !== false;
    const resetFor = useSettingReset();

    return (
        <SettingsSection
            id="settings-section-diagnostics"
            label="Diagnostics"
            description="How much StreamNook writes to its log file, and where to find that file when someone asks you for it."
        >
            <SettingsRow
                title="Detailed log"
                onReset={resetFor(['error_reporting_enabled', true])}
                description="Records connection, playback, and chat activity to streamnook.log on this device so a problem can be traced after the fact."
                help="Leave it on if you might report a bug; with it off the log holds almost nothing worth sending. The file stays on your device until you choose to share it."
                control={
                    <Toggle
                        enabled={enabled}
                        onChange={() => updateSettings({ ...settings, error_reporting_enabled: !enabled })}
                    />
                }
            />
            {IS_MOBILE ? (
                // The phone keeps its logs in the app's private folder, which a
                // file manager cannot open without root, so they are shared.
                <SettingsRow
                    title="Log export"
                    description="Saves your logs as one zip in Downloads, or sends it straight to an app, so you can attach it to a bug report."
                    control={
                        <div className="flex gap-2">
                            <button
                                onClick={() => void exportLogs('downloads')}
                                className="px-3 py-1.5 rounded-md text-sm text-textPrimary bg-white/[0.1] hover:bg-white/[0.14] transition-colors"
                            >
                                Save to Downloads
                            </button>
                            <button
                                onClick={() => void exportLogs('share')}
                                className="px-3 py-1.5 rounded-md text-sm text-textPrimary bg-white/[0.06] hover:bg-white/[0.1] transition-colors"
                            >
                                Share
                            </button>
                        </div>
                    }
                />
            ) : (
                <SettingsRow
                    title="Log folder"
                    description="Opens the folder that holds streamnook.log so you can attach it to a bug report."
                    control={
                        <button
                            onClick={() => {
                                void invoke('open_logs_folder').catch((e) =>
                                    Logger.warn('[Support] open logs folder failed:', e),
                                );
                            }}
                            className="px-3 py-1.5 rounded-md text-sm text-textPrimary bg-white/[0.06] hover:bg-white/[0.1] transition-colors"
                        >
                            Open logs folder
                        </button>
                    }
                />
            )}
        </SettingsSection>
    );
};

/**
 * What the signed-in account records, stated plainly.
 *
 * Informational rows, no controls: this describes what already happens rather
 * than offering a switch, and a toggle that does not exist server-side would be
 * worse than saying nothing. The wording is deliberately specific about the
 * behavioural half, because "we collect some diagnostics" would be true of the
 * version line and misleading about the watch and emote counts.
 */
const DataRecordedSection = () => (
    <SettingsSection
        label="Account Data"
        description="Signed in, StreamNook keeps a few things against your account. Your chat messages and anything you type are not among them; chat goes straight between you and the platform."
    >
        <SettingsRow
            title="Channels and emotes"
            description="Counts how long you watch each channel and which emotes you use, which is what fills in your profile stats and unlocks accolades."
            help="Kept as running totals per channel and per emote. Each minute you watch is also logged with its channel for one day (longer while an event runs) so event rewards never count a minute twice. Signed out, nothing is counted."
        />
        <SettingsRow
            title="Activity counts"
            description="Counts the messages you send, streams you watch and channel points you collect, for your profile stats."
            help="Only the numbers. Your profile stats are public, like a Twitch profile."
        />
        <SettingsRow
            title="Version and platform"
            description="Records which build you are on, your operating system, when the app was last open, and whether update checks are getting through."
            help="This is how a broken update path becomes visible. Without it a client that quietly stopped updating looks identical to one that is already current."
        />
        <SettingsRow
            title="Linked accounts"
            description="Records which other platforms you have connected, so they survive a reinstall."
        />
        <SettingsRow
            title="VOD positions"
            description={
                // The phones have no Continue Watching row.
                IS_MOBILE
                    ? 'With Device sync on, keeps where you left off in each VOD you open, so your place follows you to your other devices.'
                    : 'With Device sync on, keeps where you left off in each VOD you open, so Continue Watching follows you to your other devices.'
            }
            help="Only past broadcasts you open yourself, never live watching. Kept for 90 days. Turn off Device sync under Player > Resume VODs and nothing more is sent."
        />
        <SettingsRow
            title="Missed mentions"
            description="With Mentions while you're away on, StreamNook's server watches your followed channels' chat for messages that mention or reply to you, and holds each one until your app picks it up. Your apps also hand it the mentions and highlight matches they catch, and what you read or clear, so every device shows the same inbox. Your highlight phrases never leave the device."
            help="Each mention is kept 7 days. Turning it off deletes what the server holds for you at once."
        />
        <SettingsRow
            title="Privacy policy"
            description="Everything StreamNook keeps, who can see it, and how to have it deleted."
            control={
                <button
                    onClick={() => void openPrivacyPolicy()}
                    className="px-3 py-1.5 rounded-md text-sm text-textPrimary bg-white/[0.06] hover:bg-white/[0.1] transition-colors"
                >
                    Read it
                </button>
            }
        />
    </SettingsSection>
);

const PRIVACY_POLICY_URL = 'https://streamnook.app/privacy';

async function openPrivacyPolicy() {
    try {
        const { open } = await import('@tauri-apps/plugin-shell');
        await open(PRIVACY_POLICY_URL);
    } catch (err) {
        Logger.error('Failed to open the privacy policy:', err);
        window.open(PRIVACY_POLICY_URL, '_blank');
    }
}

export default SupportSettings;
