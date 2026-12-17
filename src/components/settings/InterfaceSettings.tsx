import { useState, useEffect } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { Eye, EyeOff, Columns, X, Sparkles, Gauge, Zap } from 'lucide-react';
import CompactViewSettings from './CompactViewSettings';
import { ProviderLogo } from '../ProviderLogo';
import type { ProviderId } from '../../types/providers';
import { SettingsSection, SettingsRow, SegmentedSelect } from './_primitives';
import { SubControl, SubControls } from '../plugins/settingsPageKit';
import { GlassMultiSelect } from '../ui/GlassMultiSelect';
import {
    DISCOVERY_LANGUAGE_OPTIONS,
    nextDiscoveryLanguages,
} from '../../utils/discoveryLanguages';
import { useAppStore } from '../../stores/AppStore';
import { IS_MAC, IS_MOBILE } from '../../utils/platform';
import type { MotionMode, CloseToTrayMode, HiddenRealms, PerformanceMode } from '../../types';
import { useSettingReset } from './settingReset';
import { LanguagePicker } from '../ui/LanguagePicker';
import { useT } from '../../i18n';

export type SidebarMode = 'expanded' | 'compact' | 'hidden' | 'disabled';

export const getSidebarSettings = () => {
    const mode = localStorage.getItem('sidebar-mode') as SidebarMode | null;
    const expandOnHover = localStorage.getItem('sidebar-expand-on-hover');
    const showRecommended = localStorage.getItem('sidebar-show-recommended');

    return {
        mode: mode || 'compact',
        expandOnHover: expandOnHover ? JSON.parse(expandOnHover) : true,
        showRecommended: showRecommended ? JSON.parse(showRecommended) : true
    };
};

export const saveSidebarSettings = (mode: SidebarMode, expandOnHover: boolean, showRecommended: boolean) => {
    localStorage.setItem('sidebar-mode', mode);
    localStorage.setItem('sidebar-expand-on-hover', JSON.stringify(expandOnHover));
    localStorage.setItem('sidebar-show-recommended', JSON.stringify(showRecommended));

    window.dispatchEvent(new CustomEvent('sidebar-settings-changed', {
        detail: { mode, expandOnHover, showRecommended }
    }));
};

const HIDDEN_REALMS: { key: keyof HiddenRealms; label: string; short: string; labelKey: string; shortKey: string }[] = [
    { key: 'chat', label: 'Their chat messages', short: 'Chat', labelKey: 'settings-hidden-realm-chat', shortKey: 'settings-opt-chat' },
    { key: 'search', label: 'Search results', short: 'Search', labelKey: 'settings-hidden-realm-search', shortKey: 'settings-opt-search' },
    { key: 'follows', label: 'Follows, favorites and live alerts', short: 'Follows', labelKey: 'settings-hidden-realm-follows', shortKey: 'settings-opt-follows' },
];

/** A saved entry's realms; a field Rust has not written yet reads as hidden. */
const realmsOf = (c: Partial<HiddenRealms>): HiddenRealms => ({
    chat: c.chat ?? true,
    search: c.search ?? true,
    follows: c.follows ?? true,
});

const Toggle = ({ enabled, onChange }: { enabled: boolean; onChange: () => void }) => (
    <button
        onClick={onChange}
        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors flex-shrink-0 ${enabled ? 'bg-accent' : 'bg-gray-600'
            }`}
    >
        <span
            className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${enabled ? 'translate-x-6' : 'translate-x-1'
                }`}
        />
    </button>
);

const SIDEBAR_MODE_OPTIONS: { value: SidebarMode; labelKey: string; hintKey: string; Icon: typeof Columns }[] = [
    { value: 'expanded', labelKey: 'settings-sidebar-expanded', hintKey: 'settings-sidebar-expanded-hint', Icon: Columns },
    { value: 'compact', labelKey: 'settings-sidebar-compact', hintKey: 'settings-sidebar-compact-hint', Icon: Eye },
    { value: 'hidden', labelKey: 'settings-sidebar-hidden', hintKey: 'settings-sidebar-hidden-hint', Icon: EyeOff },
    { value: 'disabled', labelKey: 'settings-sidebar-disabled', hintKey: 'settings-sidebar-disabled-hint', Icon: X },
];

const MOTION_MODE_OPTIONS: { value: MotionMode; labelKey: string; hintKey: string; Icon: typeof Columns }[] = [
    { value: 'full', labelKey: 'settings-motion-full', hintKey: 'settings-motion-full-hint', Icon: Sparkles },
    { value: 'reduced', labelKey: 'settings-motion-reduced', hintKey: 'settings-motion-reduced-hint', Icon: Gauge },
    { value: 'off', labelKey: 'settings-motion-off', hintKey: 'settings-motion-off-hint', Icon: Zap },
];

const InterfaceSettings = () => {
    const t = useT();
    const settings = useAppStore((s) => s.settings);
    const { updateSettings } = useAppStore.getState();
    const resetFor = useSettingReset();
    const hiddenDefaults = realmsOf(settings.hidden_channel_defaults ?? {});
    const [sidebarMode, setSidebarMode] = useState<SidebarMode>('compact');
    const [expandOnHover, setExpandOnHover] = useState(true);
    const [showRecommended, setShowRecommended] = useState(true);

    const compactSettingsWindow = settings.compact_settings_window !== false;
    const handleCompactSettingsWindowChange = (enabled: boolean) => {
        void updateSettings({ ...settings, compact_settings_window: enabled });
    };

    const closeToTray: CloseToTrayMode = settings.close_to_tray ?? 'with-popouts';
    const closeToTrayDescription = (() => {
        switch (closeToTray) {
            case 'always':
                return t('settings-close-tray-always-desc');
            case 'never':
                return `${t('settings-close-tray-never-desc')} ${t('settings-close-tray-badges-note')}`;
            default:
                return `${t('settings-close-tray-popouts-desc')} ${t('settings-close-tray-badges-note')}`;
        }
    })();

    const keepOnTopInCompact = settings.keep_on_top_in_compact === true;
    const keepChatInCompact = settings.keep_chat_in_compact === true;
    const fullscreenStreamOnly = settings.fullscreen_stream_only !== false;

    const motionMode: MotionMode = settings.motion_mode ?? 'full';
    const handleMotionModeChange = (mode: MotionMode) => {
        void updateSettings({ ...settings, motion_mode: mode });
    };
    const motionDescription = (() => {
        switch (motionMode) {
            case 'full':
                return t('settings-motion-full-desc');
            case 'reduced':
                return t('settings-motion-reduced-desc');
            case 'off':
                return t('settings-motion-off-desc');
        }
    })();

    // Performance mode: when every StreamNook window draws the lighter look.
    // Rust decides when it is active (it alone knows which app is in front);
    // this row only writes the choice. Freeze emotes is always drawn, disabled
    // while Mode is Off, so a settings search for it always lands on a line.
    const performanceMode: PerformanceMode = settings.performance_mode ?? 'off';
    const freezeEmotes = settings.performance_still_chat === true;
    const performanceDescription = (() => {
        switch (performanceMode) {
            case 'off':
                return t('settings-perf-off-desc');
            case 'background':
                return t('settings-perf-background-desc');
            case 'always':
                return t('settings-perf-always-desc');
        }
    })();

    useEffect(() => {
        const settings = getSidebarSettings();
        queueMicrotask(() => {
            setSidebarMode(settings.mode);
            setExpandOnHover(settings.expandOnHover);
            setShowRecommended(settings.showRecommended);
        });
    }, []);

    const handleModeChange = (mode: SidebarMode) => {
        setSidebarMode(mode);
        saveSidebarSettings(mode, expandOnHover, showRecommended);
    };

    const handleExpandOnHoverChange = (enabled: boolean) => {
        setExpandOnHover(enabled);
        saveSidebarSettings(sidebarMode, enabled, showRecommended);
    };

    const handleShowRecommendedChange = (enabled: boolean) => {
        setShowRecommended(enabled);
        saveSidebarSettings(sidebarMode, expandOnHover, enabled);
    };

    const applyDiscoveryLanguages = async (languages: string[]) => {
        // Read the store fresh at write time so rapid toggles never clobber a
        // setting changed elsewhere in the meantime. The await is load-bearing:
        // updateSettings commits to the store only after the save completes,
        // and the reload below reads the filter back out of the store.
        const current = useAppStore.getState().settings;
        const next = nextDiscoveryLanguages(current.discovery_languages ?? [], languages);
        await updateSettings({ ...current, discovery_languages: next });
        void useAppStore.getState().loadRecommendedStreams();
    };

    const applyDiscoveryPersonalized = async (enabled: boolean) => {
        const current = useAppStore.getState().settings;
        await updateSettings({ ...current, discovery_personalized: enabled });
        void useAppStore.getState().loadRecommendedStreams();
    };

    const modeDescription = (() => {
        switch (sidebarMode) {
            case 'expanded':
                return t('settings-sidebar-expanded-desc');
            case 'compact':
                return expandOnHover
                    ? t('settings-sidebar-compact-hover-desc')
                    : t('settings-sidebar-compact-arrow-desc');
            case 'hidden':
                return t('settings-sidebar-hidden-desc');
            case 'disabled':
                return t('settings-sidebar-disabled-desc');
        }
    })();

    return (
        <div className="space-y-8">
            <SettingsSection
                id="settings-section-language"
                label="Language"
                shownLabel={t('settings-section-language')}
                description={t('settings-section-language-desc')}
            >
                <SettingsRow
                    title="App language"
                    shownTitle={t('settings-app-language-title')}
                    onReset={resetFor('app_language')}
                    description={t('settings-app-language-desc')}
                    control={<LanguagePicker variant="select" />}
                />
            </SettingsSection>

            <SettingsSection
                id="settings-section-hidden-channels"
                label="Hidden channels"
                shownLabel={t('settings-section-hidden-channels')}
                description="A channel you hide never shows in Discover, categories or Recommended. Right-click any stream and pick Hide channel."
            >
                <SettingsRow
                    title="Also hide from"
                    onReset={resetFor(['hidden_channel_defaults', { chat: true, search: true, follows: true }])}
                    description="Where a channel you hide next is hidden too. Each channel below can be changed on its own."
                >
                    <SubControls>
                        {HIDDEN_REALMS.map(({ key, label, labelKey }) => (
                            <SubControl
                                key={key}
                                title={label}
                                shownTitle={t.or(labelKey, label)}
                                control={
                                    <Toggle
                                        enabled={hiddenDefaults[key]}
                                        onChange={() =>
                                            void updateSettings({
                                                ...settings,
                                                hidden_channel_defaults: { ...hiddenDefaults, [key]: !hiddenDefaults[key] },
                                            })
                                        }
                                    />
                                }
                            />
                        ))}
                    </SubControls>
                </SettingsRow>
                <SettingsRow
                    title="Channels"
                    description={
                        (settings.hidden_channels?.length ?? 0) > 0
                            ? t.or('settings-hidden-channels-list-desc', 'Tap a chip to change where a channel is hidden, or Show to bring it back.')
                            : t.or('settings-hidden-channels-empty', 'No hidden channels.')
                    }
                >
                    {(settings.hidden_channels?.length ?? 0) > 0 && (
                        <div className="flex flex-col gap-1.5">
                            {settings.hidden_channels!.map((c) => {
                                const realms = realmsOf(c);
                                return (
                                    <div key={c.id} className="flex flex-col gap-1 rounded-lg px-1 py-1">
                                        <div className="flex items-center gap-2.5">
                                            {c.avatar ? (
                                                <img src={c.avatar} alt="" className="h-6 w-6 flex-shrink-0 rounded-full object-cover" />
                                            ) : (
                                                <span className="h-6 w-6 flex-shrink-0 rounded-full bg-glass" aria-hidden />
                                            )}
                                            <span className="min-w-0 flex-1 truncate text-sm text-textPrimary">{c.display_name || c.channel}</span>
                                            {c.blocked && (
                                                <span className="flex flex-shrink-0 items-center gap-1.5 text-xs text-textSecondary">
                                                    <span className="h-1.5 w-1.5 rounded-full bg-error" aria-hidden />
                                                    {t('settings-hidden-blocked-twitch')}
                                                </span>
                                            )}
                                            {new Set(settings.hidden_channels!.map((h) => h.provider)).size > 1 && (
                                                <ProviderLogo provider={c.provider as ProviderId} size={12} />
                                            )}
                                            {c.provider === 'twitch' && (
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        void invoke('set_hidden_channel_blocked', { id: c.id, blocked: !c.blocked }).catch((err) =>
                                                            useAppStore.getState().addToast(typeof err === 'string' ? err : t('interface-settings-block-failed'), 'error'),
                                                        )
                                                    }
                                                    className="glass-button flex-shrink-0 px-2.5 py-1 text-xs text-textSecondary hover:text-textPrimary"
                                                    aria-label={`${c.blocked ? t('settings-hidden-unblock') : t('settings-hidden-block')} ${c.display_name || c.channel}`}
                                                >
                                                    {c.blocked ? t('settings-hidden-unblock') : t('settings-hidden-block')}
                                                </button>
                                            )}
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    // Showing undoes the hide, and the block StreamNook added.
                                                    const unblock = c.blocked
                                                        ? invoke('set_hidden_channel_blocked', { id: c.id, blocked: false })
                                                        : Promise.resolve();
                                                    void unblock
                                                        .then(() => invoke('set_channel_hidden', { channel: c, hidden: false }))
                                                        .catch((err) =>
                                                            useAppStore.getState().addToast(typeof err === 'string' ? err : t('interface-settings-show-failed'), 'error'),
                                                        );
                                                }}
                                                className="glass-button flex-shrink-0 px-2.5 py-1 text-xs text-textSecondary hover:text-textPrimary"
                                                aria-label={`${t('settings-hidden-show')} ${c.display_name || c.channel}`}
                                            >
                                                {t('settings-hidden-show')}
                                            </button>
                                        </div>
                                        <div className="flex flex-wrap items-center gap-1 pl-[34px]">
                                            {HIDDEN_REALMS.map(({ key, short, shortKey }) => (
                                                <button
                                                    key={key}
                                                    type="button"
                                                    aria-pressed={realms[key]}
                                                    onClick={() =>
                                                        void invoke('set_hidden_channel_realms', {
                                                            id: c.id,
                                                            realms: { ...realms, [key]: !realms[key] },
                                                        })
                                                    }
                                                    className={`rounded-full px-2 py-0.5 text-[11px] font-medium transition-colors ${
                                                        realms[key]
                                                            ? 'bg-accent/15 text-accent'
                                                            : 'text-textMuted hover:text-textSecondary'
                                                    }`}
                                                >
                                                    {t.or(shortKey, short)}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </SettingsRow>
            </SettingsSection>

            <SettingsSection
                id="settings-section-sidebar"
                label="Sidebar"
                shownLabel={t('settings-section-sidebar')}
                description="How much of the streams list stays on screen while you watch."
            >
                <SettingsRow
                    title="Style"
                    description={modeDescription}
                    help="Hover expand (Compact only) opens the sidebar fully while your cursor is over it, and folds it back when you leave."
                >
                    <div className="grid grid-cols-4 gap-2">
                        {SIDEBAR_MODE_OPTIONS.map(({ value, labelKey, hintKey, Icon }) => {
                            const isActive = sidebarMode === value;
                            return (
                                <button
                                    key={value}
                                    onClick={() => handleModeChange(value)}
                                    style={{ borderRadius: 8 }}
                                    className={`flex flex-col items-center gap-2 p-3 text-sm font-medium transition-all ${isActive
                                        ? 'glass-input text-textPrimary'
                                        : 'glass-button text-textSecondary hover:text-textPrimary'
                                        }`}
                                >
                                    <Icon size={24} />
                                    <span className="text-xs font-medium">{t(labelKey)}</span>
                                    <span className="text-[10px] text-textSecondary text-center">{t(hintKey)}</span>
                                </button>
                            );
                        })}
                    </div>
                    {sidebarMode === 'compact' && (
                        <SubControls>
                            <SubControl
                                title="Hover expand"
                                control={
                                    <Toggle
                                        enabled={expandOnHover}
                                        onChange={() => handleExpandOnHoverChange(!expandOnHover)}
                                    />
                                }
                            />
                        </SubControls>
                    )}
                </SettingsRow>

                <SettingsRow
                    title="Recommended"
                    description="Shows the Recommended section in the sidebar. Turn this off to keep only your followed channels and favorites."
                    control={
                        <Toggle
                            enabled={showRecommended}
                            onChange={() => handleShowRecommendedChange(!showRecommended)}
                        />
                    }
                />
            </SettingsSection>

            <SettingsSection
                id="settings-section-discover"
                label="Discover"
                shownLabel={t('settings-section-discover')}
                description="What the Discover tab and the sidebar's Recommended section show."
            >
                <SettingsRow
                    title="Personalized"
                    onReset={resetFor(['discovery_personalized', false]) && (() => void applyDiscoveryPersonalized(false))}
                    description="Use your Twitch account to tailor Discover to what you watch. When off, recommendations are anonymous and based only on your region."
                    control={
                        <Toggle
                            enabled={settings.discovery_personalized ?? false}
                            onChange={() => void applyDiscoveryPersonalized(!(settings.discovery_personalized ?? false))}
                        />
                    }
                />

                <SettingsRow
                    title="Languages"
                    shownTitle={t('settings-discover-languages-title')}
                    description={t('settings-discover-languages-desc')}
                    onReset={resetFor(['discovery_languages', []]) && (() => void applyDiscoveryLanguages([]))}
                    control={
                        <GlassMultiSelect
                            values={settings.discovery_languages ?? []}
                            onChange={(v) => void applyDiscoveryLanguages(v)}
                            options={DISCOVERY_LANGUAGE_OPTIONS.map((opt) =>
                                opt.value === 'any'
                                    ? { ...opt, label: t('settings-discover-any-language') }
                                    : opt.value === 'other'
                                        ? { ...opt, label: t('settings-discover-other-language') }
                                        : opt
                            )}
                            emptyLabel={t('settings-discover-device-language')}
                        />
                    }
                />

            </SettingsSection>

            {!IS_MOBILE && (
                <SettingsSection
                    id="settings-section-performance-mode"
                    label="Performance mode"
                    shownLabel={t('settings-section-performance-mode')}
                    description="A lighter look that saves your CPU and graphics card while StreamNook plays next to a game. The stream itself never changes."
                >
                    <SettingsRow
                        title="Activation"
                        onReset={resetFor(['performance_mode', 'off'])}
                        description={performanceDescription}
                        help="The lighter look turns off the frosted-glass blur and the glow around the player, holds looping effects still, and shows menus and new chat lines at once instead of animating them in. Loading spinners keep spinning, and the stream is never touched."
                    >
                        <SegmentedSelect<PerformanceMode>
                            value={performanceMode}
                            onChange={(mode) => void updateSettings({ ...settings, performance_mode: mode })}
                            options={[
                                { value: 'off', label: 'Off' },
                                { value: 'background', label: 'In the background' },
                                { value: 'always', label: 'Always' },
                            ]}
                        />
                        <SubControls>
                            <SubControl
                                title="Freeze emotes"
                                disabled={performanceMode === 'off'}
                                onReset={resetFor(['performance_still_chat', false])}
                                control={
                                    <Toggle
                                        enabled={freezeEmotes}
                                        onChange={() => void updateSettings({ ...settings, performance_still_chat: !freezeEmotes })}
                                    />
                                }
                            />
                        </SubControls>
                    </SettingsRow>
                </SettingsSection>
            )}

            <SettingsSection
                id="settings-section-motion"
                label="Animations"
                shownLabel={t('settings-section-motion')}
                description="How much the interface moves, from full animation to instant."
            >
                <SettingsRow
                    title="Animation level"
                    onReset={resetFor(['motion_mode', 'full'])}
                    description={motionDescription}
                    help="Off is the best choice on a low-end PC, since the frosted-glass blur is expensive to animate."
                >
                    <div className="grid grid-cols-3 gap-2">
                        {MOTION_MODE_OPTIONS.map(({ value, labelKey, hintKey, Icon }) => {
                            const isActive = motionMode === value;
                            return (
                                <button
                                    key={value}
                                    onClick={() => handleMotionModeChange(value)}
                                    style={{ borderRadius: 8 }}
                                    className={`flex flex-col items-center gap-2 p-3 text-sm font-medium transition-all ${isActive
                                        ? 'glass-input text-textPrimary'
                                        : 'glass-button text-textSecondary hover:text-textPrimary'
                                        }`}
                                >
                                    <Icon size={24} />
                                    <span className="text-xs font-medium">{t(labelKey)}</span>
                                    <span className="text-[10px] text-textSecondary text-center">{t(hintKey)}</span>
                                </button>
                            );
                        })}
                    </div>
                </SettingsRow>
                <SettingsRow
                    title="Leaderboard shimmer"
                    onReset={resetFor(['animate_leaderboard', true])}
                    description="Animates the gold, silver, and bronze shimmer on the top three channels in the Stats points leaderboard."
                    control={
                        <Toggle
                            enabled={settings.animate_leaderboard !== false}
                            onChange={() =>
                                updateSettings({
                                    ...settings,
                                    animate_leaderboard: !(settings.animate_leaderboard !== false),
                                })
                            }
                        />
                    }
                />
            </SettingsSection>

            <SettingsSection
                id="settings-section-window"
                label="Window"
                shownLabel={t('settings-section-window')}
                description="What the close button does, how settings open, and what Theater mode hides."
            >
                <SettingsRow
                    title="Close button"
                    onReset={resetFor(['close_to_tray', 'with-popouts'])}
                    description={closeToTrayDescription}
                >
                    <SegmentedSelect<CloseToTrayMode>
                        value={closeToTray}
                        onChange={(mode) => void updateSettings({ ...settings, close_to_tray: mode })}
                        options={[
                            { value: 'with-popouts', label: 'Only with popouts' },
                            { value: 'always', label: 'Always minimize' },
                            { value: 'never', label: 'Always quit' },
                        ]}
                    />
                </SettingsRow>

                <SettingsRow
                    title="Centered settings"
                    onReset={resetFor(['compact_settings_window', true])}
                    description="Settings open in a centered window; turn this off to open them as a full page that fills the app."
                    help="The full page gives long tabs more room, so you see more options at once with less scrolling."
                    control={
                        <Toggle
                            enabled={compactSettingsWindow}
                            onChange={() => handleCompactSettingsWindowChange(!compactSettingsWindow)}
                        />
                    }
                />

                <SettingsRow
                    title="Theater mode"
                    onReset={resetFor(['fullscreen_stream_only', true])}
                    description={t('settings-interface-theater-mode-desc', { key: IS_MAC ? 'Ctrl+Cmd+F' : 'F11' })}
                    help="Off, Theater mode keeps the title bar and sidebar on screen. Home keeps its title bar either way, since its tabs and search live there. This is not the player's own full screen (its button, F, or a double-click on the video), which shows only the video; bring chat up over that one with the chat button or C."
                    control={
                        <Toggle
                            enabled={fullscreenStreamOnly}
                            onChange={() => void updateSettings({ ...settings, fullscreen_stream_only: !fullscreenStreamOnly })}
                        />
                    }
                />
            </SettingsSection>

            <div id="settings-section-compact">
                <CompactViewSettings>
                    <SettingsRow
                        title="Keep on top"
                        onReset={resetFor(['keep_on_top_in_compact', false])}
                        description="While Compact View is active, the small player floats above other apps so clicking your browser does not bury it."
                        help="The window drops back to normal as soon as you leave Compact View."
                        control={
                            <Toggle
                                enabled={keepOnTopInCompact}
                                onChange={() => void updateSettings({ ...settings, keep_on_top_in_compact: !keepOnTopInCompact })}
                            />
                        }
                    />
                    <SettingsRow
                        title="Keep chat"
                        onReset={resetFor(['keep_chat_in_compact', false])}
                        description="Compact View keeps chat where you dock it instead of hiding it. The window stays the size you picked, and the picture makes room for chat."
                        help="Chat beside the picture keeps the window's width and makes it shorter; chat below keeps its height and makes it narrower, so the video never gets black bars. Chat that slides out on hover takes no room. Off, Compact View shows the picture alone."
                        control={
                            <Toggle
                                enabled={keepChatInCompact}
                                onChange={() => void updateSettings({ ...settings, keep_chat_in_compact: !keepChatInCompact })}
                            />
                        }
                    />
                </CompactViewSettings>
            </div>
        </div>
    );
};

export default InterfaceSettings;
