// commandPaletteSources — catalog + dynamic providers feeding the Ctrl+K palette.
//
// Source families:
//   1. **Static catalog**  — quick actions + every Settings tab/section.
//      Captured once at module load; each item carries a `run()` that performs
//      its action against the (window-local) AppStore.
//   2. **Live store readers** — followed channels, recent chatters. Recomputed
//      from `useAppStore.getState()` / `useChatUserStore.getState()` per query
//      so newly-live channels and just-arrived chatters show up without a
//      refresh.
//   3. **Snippets** — bundled Twitch copypastas + slash-command snippets.
//      Selecting copies the snippet body to the clipboard and toasts.
//   4. **Twitch live search** — debounced Helix `search_channels`.
//   5. **Twitch categories** — debounced Helix `search_categories`. Each
//      match expands into "Browse {Game}" + "View drops for {Game}" rows.
//   6. **Twitch tags**: debounced `search_stream_tags` (Rust cleans Twitch's
//      tag names). Each tag is one "Streams tagged {tag}" row that opens the
//      Tag page; with no tag named, Rust's typed offer is the one row.
//
// All sources flatten to `PaletteItem` so the renderer doesn't need to know
// where a result came from. `section` drives grouping; `score` is filled in by
// the matcher at query time.

import { invoke } from '@tauri-apps/api/core';
import { helixGet } from '../services/helix';
import { useAppStore, clipSourceOf, type SettingsTab } from '../stores/AppStore';
import { sectionIdFromLabel } from '../components/settings/sectionId';
import { slugifyKey } from '../components/settings/_primitives';
import {
  pageMeta,
  resolveSettingsTarget,
  settingsPaletteSubtitle,
  type SettingsPageId,
} from '../components/settings/settingsTree';
import { useChatUserStore } from '../stores/chatUserStore';
import { useFollowsStore } from '../stores/followsStore';
import { useStreamQueueStore } from '../stores/streamQueueStore';
import { favoriteRefOf, isFavoriteNow, setFavoriteChannel } from './favoriteDoor';
import { currentCategoryTarget } from './streamCategory';
import { isSevenTvCosmeticsId, sevenTvIdForStream } from '../services/sevenTvPictures';
import { useSnippetStore } from '../stores/snippetStore';
import { AUDIO_GRAPH_SUPPORTED } from './audioBoost';
import { openSongs } from './songHistory';
import {
  PROVIDERS,
  PROVIDER_WATCH,
  WATCHABLE_PROVIDERS,
  canGridProvider,
  providerLabel,
  type ProviderId,
} from '../types/providers';
import { usePluginUiRegistry } from '../plugins-ui/registry';
import { Logger } from './logger';
import { isApprovalClosed } from './twitchApproval';
import { requestChangelog } from './changelogEvents';
import { automationsApi, errorText, resumeAutomations, setAwayNow } from './automations';
import { getBuiltInSnippets, type Snippet } from './commandPaletteCopypastas';
import type { TwitchStream, TwitchVideo, TwitchClip } from '../types';
import type { ChannelAboutData } from '../types/panels';
import { getShortcutDisplayMap } from '../keybindings/registry';
import { clearAllRecentSearches } from './searchHistory';
import type { TagSuggestions } from './tagFilter';
import { getPlayerControls } from '../keybindings/playerControls';
import { getBindableCommand } from '../keybindings/commands';
import { getGlobalChatSearchController } from '../keybindings/globalChatSearchController';
import { getLocaleSnapshot, t as translate, type TranslateFn } from '../i18n';
import { setAppLanguage } from '../i18n/setAppLanguage';
import { isTwitchStream, streamProvider, streamThumbnail } from './streamProvider';
import { makeKey } from './providerKey';
import { currentPluginHits, openPluginTarget, pluginUpdateCount } from './pluginSearch';
import { isMainWindow } from './platform';
import { openStreamInMultiNook } from './openInMultiNook';
import { mergeSearchBatches, searchPlatforms, type SearchBatch } from '../services/platformSearch';
import { currentSuggestOff, suggestOn } from './suggestPlatforms';
import { isYouTubeChannelId, parseChannelInput, parseTikTokLink } from './parseChannelInput';
import { lookupError, resolveKickSlug, resolveYouTubeIdentifier } from '../services/channelLookup';
import { switchActiveChatProfile } from '../stores/chatProfileStore';
import { getProfilesList, summarizeChatProfile } from './chatProfiles';
import { ensureCosmeticsClosetStarted, useCosmeticsClosetStore } from '../stores/cosmeticsClosetStore';
import { wearLook } from './closetActions';

const LANGUAGE_KEYWORDS = 'language langue idioma sprache português portugues 言語 locale';
const LOCALE_ALIASES: Record<string, string> = {
  'en-US': 'english',
  fr: 'french francais',
  es: 'spanish espanol',
  de: 'german deutsch',
  'pt-BR': 'portuguese portugues brazil brasil',
  ja: 'japanese nihongo',
};

function buildChatProfileQuickActions(t: TranslateFn): PaletteItem[] {
  const chatProfiles = useAppStore.getState().settings.chat_profiles;
  const profiles = getProfilesList(chatProfiles);
  const items: PaletteItem[] = [
    {
      id: 'qa.chatProfile.default',
      section: 'Quick Actions',
      title: t('command-palette-sources-chat-profile-default-title'),
      subtitle: t('command-palette-sources-chat-profile-default-subtitle'),
      keywords: 'chat profile preset switch default base settings reset',
      icon: { kind: 'lucide', name: 'sliders-horizontal' },
      run: () => void switchActiveChatProfile(null),
    },
  ];
  for (const profile of profiles) {
    items.push({
      id: `qa.chatProfile.${profile.id}`,
      section: 'Quick Actions',
      title: t('command-palette-sources-chat-profile-title', { name: profile.name }),
      subtitle: summarizeChatProfile(profile, t),
      keywords: `chat profile preset switch ${profile.name.toLowerCase()} ${profile.id.toLowerCase()}`,
      icon: { kind: 'lucide', name: 'sliders-horizontal' },
      run: () => void switchActiveChatProfile(profile.id),
    });
  }
  return items;
}

function buildClosetQuickActions(t: TranslateFn): PaletteItem[] {
  ensureCosmeticsClosetStarted();
  return useCosmeticsClosetStore.getState().looks.map((look) => ({
    id: `qa.closet.${look.id}`,
    section: 'Quick Actions',
    title: t('command-palette-sources-wear-look-title', { name: look.name }),
    subtitle: t('command-palette-sources-wear-look-subtitle'),
    keywords: `closet look outfit badge paint color wear switch ${look.name.toLowerCase()}`,
    icon: { kind: 'lucide', name: 'sparkles' },
    run: () => void wearLook(look),
  }));
}

function buildLanguageQuickActions(t: TranslateFn): PaletteItem[] {
  const { available, detected } = getLocaleSnapshot();
  const detectedName = available.find((l) => l.code === detected)?.native_name ?? detected;
  const items: PaletteItem[] = [
    {
      id: 'qa.language.auto',
      section: 'Quick Actions',
      title: t('settings-palette-change-language', { language: t('lang-follow-device-short') }),
      subtitle: t('lang-follow-device', { language: detectedName }),
      keywords: `${LANGUAGE_KEYWORDS} auto default system device ${detected} ${detectedName} ${LOCALE_ALIASES[detected] ?? ''}`.toLowerCase(),
      icon: { kind: 'lucide', name: 'languages' },
      run: () => void setAppLanguage(null),
    },
  ];
  for (const loc of available) {
    items.push({
      id: `qa.language.${loc.code}`,
      section: 'Quick Actions',
      title: t('settings-palette-change-language', { language: loc.native_name }),
      subtitle: t('settings-palette-app-language'),
      keywords: `${LANGUAGE_KEYWORDS} ${loc.code} ${loc.short_code} ${loc.native_name} ${LOCALE_ALIASES[loc.code] ?? ''}`.toLowerCase(),
      icon: { kind: 'lucide', name: 'languages' },
      run: () => void setAppLanguage(loc.code),
    });
  }
  return items;
}

// Lazy-import multichatWindow to match the dynamic-import pattern other
// consumers (ChatWidget, StreamContextMenu, commandHandler, multichatTrayBridge)
// already use. A static import here would add a new static-vs-dynamic warning
// to the build output.
async function spawnMultiChat(options: Parameters<typeof import('./multichatWindow').openMultiChatWindow>[0]): Promise<void> {
  const { openMultiChatWindow } = await import('./multichatWindow');
  return openMultiChatWindow(options);
}

export type PaletteSection =
  | 'Recent'
  | 'Now Playing'
  | 'Jump To'
  | 'Tips'
  | 'Quick Actions'
  | 'Current Stream'
  | 'Share'
  | 'Snippets'
  | 'Categories'
  | 'Tags'
  | 'Settings'
  | 'Followed Channels'
  | 'Recent Chatters'
  | 'Streamers';

export type PaletteLucideName =
  | 'activity'
  | 'alarm-clock-off'
  | 'award'
  | 'bell'
  | 'book-open'
  | 'calendar'
  | 'clapperboard'
  | 'clipboard'
  | 'code'
  | 'columns-2'
  | 'external-link'
  | 'file-code'
  | 'film'
  | 'filter'
  | 'flame'
  | 'gamepad-2'
  | 'gift'
  | 'globe'
  | 'hard-drive'
  | 'hash'
  | 'heart'
  | 'heart-off'
  | 'help-circle'
  | 'home'
  | 'keyboard'
  | 'languages'
  | 'layout'
  | 'lightbulb'
  | 'link-2'
  | 'list'
  | 'maximize'
  | 'maximize-2'
  | 'message-circle'
  | 'minimize-2'
  | 'monitor-play'
  | 'moon'
  | 'music'
  | 'palette'
  | 'pause'
  | 'picture-in-picture-2'
  | 'pin'
  | 'play'
  | 'play-circle'
  | 'plug'
  | 'puzzle'
  | 'refresh-cw'
  | 'rotate-cw'
  | 'scissors'
  | 'search'
  | 'settings'
  | 'share-2'
  | 'shield'
  | 'shuffle'
  | 'skip-back'
  | 'skip-forward'
  | 'sliders-horizontal'
  | 'smile'
  | 'sparkles'
  | 'square'
  | 'star'
  | 'terminal'
  | 'tv'
  | 'user'
  | 'volume-1'
  | 'volume-2'
  | 'volume-x'
  | 'workflow'
  | 'x';

export type PaletteIcon =
  | { kind: 'social'; platform: string }
  | { kind: 'provider'; provider: ProviderId }
  | { kind: 'streamnook' }
  | { kind: 'category'; boxArtUrl?: string; badge?: 'drops' }
  | {
      kind: 'person';
      avatarUrl?: string;
      sevenTvId?: string | null;
      twitchLogin?: string;
      color?: string;
      fallbackInitial: string;
    }
  | { kind: 'lucide'; name: PaletteLucideName; tint?: string };

export interface PaletteItem {
  id: string;
  section: PaletteSection;
  title: string;
  subtitle?: string;
  details?: string;
  avatarUrl?: string;
  sevenTvId?: string | null;
  initial?: string;
  icon?: PaletteIcon;
  keywords?: string;
  /** Matches only on its name or keywords, never by loose letter order. */
  strict?: boolean;
  exactNames?: string[];
  run: () => void | Promise<void>;
  score?: number;
  twitchUserId?: string;
  alias?: string;
  favorite?: boolean;
  shortcut?: string;
  channel?: PaletteChannel;
  keepOpen?: boolean;
  skipRecent?: boolean;
  external?: boolean;
}

export interface PaletteChannel {
  login: string;
  provider: ProviderId;
  channelId?: string;
  live: boolean;
  viewers: number;
  game: string;
  streamTitle: string;
  startedAt: string;
  verified: boolean;
  thumbnailUrl?: string;
  onAddToMultiNook?: () => void;
}

export function channelDedupeKey(item: Pick<PaletteItem, 'id' | 'channel' | 'twitchUserId'>): string {
  if (!item.channel) return item.id;
  const provider = item.channel.provider ?? 'twitch';
  return provider === 'twitch' && item.twitchUserId
    ? `channel:twitch:${item.twitchUserId}`
    : `channel:${makeKey(provider, item.channel.login)}`;
}

export function dedupePaletteItems(pool: readonly PaletteItem[]): PaletteItem[] {
  const seen = new Set<string>();
  const unique: PaletteItem[] = [];
  for (const item of pool) {
    const key = channelDedupeKey(item);
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(item);
  }
  return unique;
}

function channelOf(stream: TwitchStream, live: boolean): PaletteChannel {
  const provider = streamProvider(stream);
  const channel: PaletteChannel = {
    login: stream.user_login,
    provider,
    live,
    viewers: live && typeof stream.viewer_count === 'number' ? stream.viewer_count : 0,
    game: stream.game_name || '',
    streamTitle: (stream.title || '').trim(),
    startedAt: live ? stream.started_at || '' : '',
    verified: provider === 'twitch' && stream.broadcaster_type === 'partner',
  };
  if (provider === 'youtube' && stream.user_id) {
    channel.channelId = stream.user_id;
  }
  if (live) {
    const thumb = streamThumbnail(stream, 320, 180) || undefined;
    if (thumb) channel.thumbnailUrl = thumb;
  }
  if (live && isMainWindow() && canGridProvider(provider)) {
    channel.onAddToMultiNook = () => {
      void openStreamInMultiNook({ ...stream, provider });
    };
  }
  return channel;
}

// ---------- Clipboard helper ------------------------------------------------

/** Wrapper around `navigator.clipboard.writeText` matching the codebase
 *  convention (logService / StreamContextMenu / ThemeColorPicker all use it
 *  directly). Surfaces a toast on success/failure so the action gives obvious
 *  feedback in the palette flow. */
export async function copyToClipboard(text: string, successMessage?: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    useAppStore
      .getState()
      .addToast(successMessage ?? translate('command-palette-sources-copied-clipboard'), 'success', undefined, {
        notice: 'copied',
      });
  } catch (err) {
    Logger.warn('[CommandPalette] clipboard write failed:', err);
    useAppStore.getState().addToast(translate('command-palette-sources-copy-failed'), 'error');
  }
}

async function openExternalBrowserUrl(url: string): Promise<void> {
  try {
    await invoke('open_browser_url', { url });
  } catch (e) {
    Logger.warn('[CommandPalette] open_browser_url failed:', e);
    useAppStore.getState().addToast(translate('command-palette-sources-open-browser-failed'), 'error');
  }
}

// ---------- Sleep timer (module-local) --------------------------------------

let sleepTimer: ReturnType<typeof setTimeout> | null = null;
let sleepTimerEnd = 0;

function setSleepTimer(minutes: number) {
  if (sleepTimer) clearTimeout(sleepTimer);
  sleepTimerEnd = Date.now() + minutes * 60_000;
  sleepTimer = setTimeout(() => {
    sleepTimer = null;
    sleepTimerEnd = 0;
    const store = useAppStore.getState();
    if (store.currentStream) void store.exitStream();
    store.addToast(translate('command-palette-sources-sleep-fired'), 'info');
  }, minutes * 60_000);
  useAppStore.getState().addToast(translate('command-palette-sources-sleep-set', { count: minutes }), 'success');
}

function cancelSleepTimer() {
  if (!sleepTimer) {
    useAppStore.getState().addToast(translate('command-palette-sources-sleep-none-active'), 'info');
    return;
  }
  clearTimeout(sleepTimer);
  sleepTimer = null;
  sleepTimerEnd = 0;
  useAppStore.getState().addToast(translate('command-palette-sources-sleep-cancelled'), 'success');
}

function sleepTimerSubtitle(minutes: number, t: TranslateFn): string {
  if (!sleepTimer) return t('command-palette-sources-sleep-subtitle-idle', { count: minutes });
  const remainingMin = Math.max(0, Math.round((sleepTimerEnd - Date.now()) / 60_000));
  return t('command-palette-sources-sleep-subtitle-active', { remaining: remainingMin, minutes });
}

// ---------- Quick actions ---------------------------------------------------

function streamSocialUrl(login: string, segment: 'schedule' | ''): string {
  const base = `https://www.twitch.tv/${login}`;
  // Only `schedule` left after the native-path swap; others (about, videos,
  // clips) are now handled in-app via `cs.openStreamerProfile`,
  // `cs.watchLatestVod`, `cs.watchTopClip`.
  if (segment === 'schedule') return `${base}/schedule`;
  return base;
}

function requireStream(): TwitchStream | null {
  const stream = useAppStore.getState().currentStream;
  if (!stream || !stream.user_login) {
    useAppStore.getState().addToast(translate('command-palette-sources-no-active-stream'), 'warning');
    return null;
  }
  return stream;
}

/** One row per platform context, so the seam's menu has a keyboard equivalent.
 *  The subtitle carries the same live count the seam shows, which is what makes
 *  the row worth choosing between rather than a bare rename. */
function buildPlatformItems(t: TranslateFn): PaletteItem[] {
  if (WATCHABLE_PROVIDERS.length < 2) return [];
  const followed = useAppStore.getState().followedStreams.length;
  const live = Object.values(useFollowsStore.getState().liveByKey).filter((r) => r.is_live);
  const countOf = (p: ProviderId | 'all'): number => {
    if (p === 'twitch') return followed;
    if (p !== 'all') return live.filter((r) => r.provider === p).length;
    return WATCHABLE_PROVIDERS.reduce(
      (n, id) => n + (id === 'twitch' ? followed : live.filter((r) => r.provider === id).length),
      0,
    );
  };
  const options: (ProviderId | 'all')[] = ['all', ...WATCHABLE_PROVIDERS];
  return options.map((p) => {
    const label = p === 'all' ? t('command-palette-sources-all-platforms') : providerLabel(p);
    return {
      id: `qa.platform.${p}`,
      section: 'Quick Actions' as const,
      title: t('command-palette-sources-switch-platform-title', { platform: label }),
      subtitle: t('command-palette-sources-switch-platform-subtitle', { count: countOf(p) }),
      keywords: `platform provider switch scope ${p === 'all' ? 'all platforms ' : ''}${label} ${p}`.toLowerCase(),
      icon: p === 'all' ? { kind: 'lucide', name: 'globe' } : { kind: 'provider', provider: p },
      run: () => useAppStore.getState().setActivePlatform(p),
    };
  });
}

function buildYourSongsItem(t: TranslateFn): PaletteItem {
  return {
    id: 'qa.openSongs',
    section: 'Quick Actions',
    title: t('command-palette-sources-open-your-songs-title'),
    subtitle: t('command-palette-sources-open-your-songs-subtitle'),
    keywords: 'songs your songs song history identified music shazam what song track name remember',
    icon: { kind: 'lucide', name: 'music' },
    run: () => openSongs(),
  };
}

/** Runs one of the tray's automation actions and says how it went. */
function automationAction(work: Promise<unknown>, done: string): void {
  work
    .then(() => useAppStore.getState().addToast(done, 'success'))
    .catch((err) => {
      Logger.warn('[CommandPalette] automations action failed:', err);
      useAppStore.getState().addToast(errorText(err), 'error');
    });
}

function buildQuickActions(queueCount: number, t: TranslateFn): PaletteItem[] {
  const items: PaletteItem[] = [];

  items.push(
    {
      id: 'chat.searchAll',
      section: 'Quick Actions',
      title: t('command-palette-sources-search-all-chats-title'),
      subtitle: t('command-palette-sources-search-all-chats-subtitle'),
      keywords: 'search all open chats global find messages history ctrl shift f',
      icon: { kind: 'lucide', name: 'search' },
      run: () => getGlobalChatSearchController()?.open(),
    },
    {
      id: 'qa.openMultiChat',
      section: 'Quick Actions',
      title: t('command-palette-sources-open-multichat-title'),
      subtitle: t('command-palette-sources-open-multichat-subtitle'),
      keywords: 'multichat popout chat window new',
      icon: { kind: 'lucide', name: 'columns-2' },
      run: () => spawnMultiChat({}).catch((err) => Logger.error('[CommandPalette] openMultiChat failed:', err)),
    },
    {
      id: 'qa.openStreamQueue',
      section: 'Quick Actions',
      title: t('command-palette-sources-open-stream-queue-title'),
      subtitle: t('command-palette-sources-open-stream-queue-subtitle'),
      keywords: 'stream queue up next playlist auto advance',
      icon: { kind: 'lucide', name: 'list' },
      run: () => useStreamQueueStore.getState().setOpen(true),
    },
    ...(queueCount > 0
      ? [
          {
            id: 'qa.playNextInQueue',
            section: 'Quick Actions' as const,
            title: t('command-palette-sources-play-next-queue-title'),
            subtitle: t('command-palette-sources-play-next-queue-subtitle'),
            keywords: 'stream queue play next advance skip up next',
            icon: { kind: 'lucide' as const, name: 'skip-forward' as const },
            run: () => void useStreamQueueStore.getState().playNext(),
          },
          {
            id: 'qa.clearStreamQueue',
            section: 'Quick Actions' as const,
            title: t('command-palette-sources-clear-stream-queue-title'),
            subtitle: t('command-palette-sources-clear-stream-queue-subtitle'),
            keywords: 'stream queue clear empty remove all',
            icon: { kind: 'lucide' as const, name: 'x' as const },
            run: () => {
              void useStreamQueueStore.getState().clear();
              useAppStore.getState().addToast(translate('command-palette-sources-stream-queue-cleared'), 'info');
            },
          },
        ]
      : []),
    {
      id: 'qa.openDrops',
      section: 'Quick Actions',
      title: t('command-palette-sources-open-drops-title'),
      subtitle: t('command-palette-sources-open-drops-subtitle'),
      keywords: 'drops campaigns rewards automation inventory',
      icon: { kind: 'lucide', name: 'gift' },
      run: () => useAppStore.getState().setShowDropsOverlay(true),
    },
    {
      id: 'qa.openBadges',
      section: 'Quick Actions',
      title: t('command-palette-sources-open-badges-title'),
      subtitle: t('command-palette-sources-open-badges-subtitle'),
      keywords: 'badges paints cosmetics 7tv twitch',
      icon: { kind: 'lucide', name: 'award' },
      run: () => useAppStore.getState().setShowBadgesOverlay(true),
    },
    {
      id: 'qa.openEmoteSets',
      section: 'Quick Actions',
      title: t('command-palette-sources-open-7tv-emotes-title'),
      subtitle: t('command-palette-sources-open-7tv-emotes-subtitle'),
      keywords: 'emotes 7tv emote sets manage add remove rename editor channel',
      icon: { kind: 'lucide', name: 'smile' },
      run: () => useAppStore.getState().openEmoteSets(),
    },
    {
      id: 'qa.openStreamNookTab',
      section: 'Quick Actions',
      title: t('command-palette-sources-open-streamnook-badge-title'),
      subtitle: t('command-palette-sources-open-streamnook-badge-subtitle'),
      keywords: 'streamnook rank tier number identity ethereal mythic',
      icon: { kind: 'streamnook' },
      run: () => useAppStore.getState().openBadgesOnStreamNook(),
    },
    {
      id: 'qa.openWhispers',
      section: 'Quick Actions',
      title: t('command-palette-sources-open-whispers-title'),
      subtitle: t('command-palette-sources-open-whispers-subtitle'),
      keywords: 'whispers dms messages inbox',
      icon: { kind: 'lucide', name: 'message-circle' },
      run: () => useAppStore.getState().setShowWhispersOverlay(true),
    },
    ...(AUDIO_GRAPH_SUPPORTED ? [buildYourSongsItem(t)] : []),
    {
      id: 'qa.openProfile',
      section: 'Quick Actions',
      title: t('command-palette-sources-open-profile-title'),
      subtitle: t('command-palette-sources-open-profile-subtitle'),
      keywords: 'profile account me',
      icon: { kind: 'lucide', name: 'user' },
      run: () => useAppStore.getState().openSettings('Profile'),
    },
    {
      id: 'qa.clearSearchHistory',
      section: 'Quick Actions',
      title: t('command-palette-sources-clear-search-history-title'),
      subtitle: t('command-palette-sources-clear-search-history-subtitle'),
      keywords: 'clear search history recent searches wipe delete forget remove following discover categories',
      icon: { kind: 'lucide', name: 'x' },
      run: () => {
        clearAllRecentSearches();
        useAppStore.getState().addToast(translate('command-palette-sources-search-history-cleared'), 'success');
      },
    },
    {
      id: 'window.toggleFullscreen',
      section: 'Quick Actions',
      title: t('settings-row-theater-mode'),
      subtitle: t('command-palette-sources-theater-mode-subtitle'),
      keywords: 'fullscreen full screen borderless taskbar immersive window maximize theater theatre cinema',
      icon: { kind: 'lucide', name: 'maximize-2' },
      run: () => useAppStore.getState().toggleWindowFullscreen(),
    },
    {
      id: 'window.toggleKeepOnTop',
      section: 'Quick Actions',
      title: t('command-palette-sources-keep-compact-on-top-title'),
      subtitle: t('command-palette-sources-keep-compact-on-top-subtitle'),
      keywords: 'always on top pin float above stay in front behind browser buried cover overlay compact mini player',
      icon: { kind: 'lucide', name: 'pin' },
      run: () => {
        const state = useAppStore.getState();
        if (!state.isTheaterMode) {
          state.addToast(translate('command-palette-sources-enter-compact-first'), 'warning');
          return;
        }
        return state.toggleKeepOnTop();
      },
    },
    {
      id: 'qa.goHome',
      section: 'Quick Actions',
      title: t('command-palette-sources-go-home-title'),
      subtitle: t('command-palette-sources-go-home-subtitle'),
      keywords: 'home following recommended browse',
      icon: { kind: 'lucide', name: 'home' },
      run: () => {
        const store = useAppStore.getState();
        if (!store.isHomeActive) store.toggleHome();
      },
    },
    {
      id: 'qa.openSettings',
      section: 'Quick Actions',
      title: t('command-palette-sources-open-settings-title'),
      subtitle: t('command-palette-sources-open-settings-subtitle'),
      keywords: 'settings preferences options config',
      icon: { kind: 'lucide', name: 'settings' },
      run: () => useAppStore.getState().openSettings(),
    },
    {
      id: 'qa.openWhatsNew',
      section: 'Quick Actions',
      title: t('command-palette-sources-changelog-title'),
      subtitle: t('command-palette-sources-changelog-subtitle'),
      keywords: 'changelog whats new whatsnew updates update release notes version',
      icon: { kind: 'lucide', name: 'sparkles' },
      run: () => requestChangelog(),
    },
    {
      id: 'qa.openPaletteWiki',
      section: 'Quick Actions',
      title: t('command-palette-sources-palette-wiki-title'),
      subtitle: t('command-palette-sources-palette-wiki-subtitle'),
      keywords: 'command palette guide help wiki snippets favorites alias manager docs',
      icon: { kind: 'lucide', name: 'book-open' },
      run: () => useAppStore.getState().openSettings('Command Palette'),
    },
    {
      id: 'qa.refreshFollows',
      section: 'Quick Actions',
      title: t('command-palette-sources-refresh-follows-title'),
      subtitle: t('command-palette-sources-refresh-follows-subtitle'),
      keywords: 'refresh reload follows followed live update',
      icon: { kind: 'lucide', name: 'refresh-cw' },
      run: () => useAppStore.getState().loadFollowedStreams(),
    },
    {
      id: 'qa.surpriseMe',
      section: 'Quick Actions',
      title: t('command-palette-sources-surprise-me-title'),
      subtitle: t('command-palette-sources-surprise-me-subtitle'),
      keywords: 'random shuffle surprise lucky pick',
      icon: { kind: 'lucide', name: 'shuffle' },
      run: () => {
        const followed = useAppStore.getState().followedStreams;
        if (followed.length === 0) {
          useAppStore.getState().addToast(translate('command-palette-sources-no-live-channels'), 'warning');
          return;
        }
        const pick = followed[Math.floor(Math.random() * followed.length)];
        return useAppStore.getState().startStream(pick.user_login, pick);
      },
    },
    {
      id: 'qa.topFollow',
      section: 'Quick Actions',
      title: t('command-palette-sources-top-follow-title'),
      subtitle: t('command-palette-sources-top-follow-subtitle'),
      keywords: 'top biggest most viewers follow',
      icon: { kind: 'lucide', name: 'flame' },
      run: () => {
        const followed = [...useAppStore.getState().followedStreams];
        if (followed.length === 0) {
          useAppStore.getState().addToast(translate('command-palette-sources-no-live-follows'), 'warning');
          return;
        }
        followed.sort((a, b) => (b.viewer_count || 0) - (a.viewer_count || 0));
        const top = followed[0];
        return useAppStore.getState().startStream(top.user_login, top);
      },
    },
    ...buildLanguageQuickActions(t),
    ...buildChatProfileQuickActions(t),
    ...buildClosetQuickActions(t),
  );

  items.push(
    {
      id: 'cs.popoutCurrent',
      section: 'Current Stream',
      title: t('command-palette-sources-popout-chat-title'),
      subtitle: t('command-palette-sources-popout-chat-subtitle'),
      keywords: 'popout pop out chat current stream',
      icon: { kind: 'lucide', name: 'columns-2' },
      run: () => {
        const stream = requireStream();
        if (!stream) return;
        return spawnMultiChat({
          channel: stream.user_login,
          channelId: stream.user_id || undefined,
          channelName: stream.user_name,
        });
      },
    },
    {
      id: 'cs.toggleTheatre',
      section: 'Current Stream',
      title: t('settings-section-compact-view'),
      subtitle: t('command-palette-sources-compact-view-subtitle'),
      keywords: 'compact view mini small player shrink window hide sidebar chat',
      icon: { kind: 'lucide', name: 'minimize-2' },
      run: () => useAppStore.getState().toggleTheaterMode(),
    },
    {
      id: 'cs.restartStream',
      section: 'Current Stream',
      title: t('command-palette-sources-restart-stream-title'),
      subtitle: t('command-palette-sources-restart-stream-subtitle'),
      keywords: 'restart refresh stream reload',
      icon: { kind: 'lucide', name: 'rotate-cw' },
      run: () => {
        if (!requireStream()) return;
        return useAppStore.getState().restartStream();
      },
    },
    {
      id: 'cs.stopStream',
      section: 'Current Stream',
      title: t('command-palette-sources-stop-stream-title'),
      subtitle: t('command-palette-sources-stop-stream-subtitle'),
      keywords: 'stop exit close stream leave',
      icon: { kind: 'lucide', name: 'square' },
      run: () => {
        if (!useAppStore.getState().currentStream) return;
        return useAppStore.getState().exitStream();
      },
    },
    {
      id: 'cs.toggleFavorite',
      section: 'Current Stream',
      title: t('command-palette-sources-toggle-favorite-title'),
      subtitle: t('command-palette-sources-toggle-favorite-subtitle'),
      keywords: 'favorite fav pin star current watchlist',
      icon: { kind: 'lucide', name: 'star' },
      run: async () => {
        const stream = requireStream();
        if (!stream) return;
        const ref = favoriteRefOf(stream);
        await setFavoriteChannel(ref, !isFavoriteNow(ref));
      },
    },
    {
      id: 'cs.followCurrent',
      section: 'Current Stream',
      title: t('command-palette-sources-follow-current-title'),
      subtitle: t('command-palette-sources-follow-current-subtitle'),
      keywords: 'follow current channel twitch',
      icon: { kind: 'lucide', name: 'heart' },
      run: async () => {
        const stream = requireStream();
        if (!stream?.user_id) return;
        try {
          await invoke('follow_channel', { targetUserId: stream.user_id });
          useAppStore.getState().addToast(translate('command-palette-sources-following-toast', { name: stream.user_name }), 'success');
        } catch (e) {
          if (isApprovalClosed(e)) return;
          Logger.warn('[CommandPalette] follow_channel failed:', e);
          useAppStore.getState().addToast(translate('command-palette-sources-follow-failed', { name: stream.user_name }), 'error');
        }
      },
    },
    {
      id: 'cs.unfollowCurrent',
      section: 'Current Stream',
      title: t('command-palette-sources-unfollow-current-title'),
      subtitle: t('command-palette-sources-unfollow-current-subtitle'),
      keywords: 'unfollow current channel twitch',
      icon: { kind: 'lucide', name: 'heart-off' },
      run: async () => {
        const stream = requireStream();
        if (!stream?.user_id) return;
        try {
          await invoke('unfollow_channel', { targetUserId: stream.user_id });
          useAppStore.getState().addToast(translate('command-palette-sources-unfollowed-toast', { name: stream.user_name }), 'success');
        } catch (e) {
          if (isApprovalClosed(e)) return;
          Logger.warn('[CommandPalette] unfollow_channel failed:', e);
          useAppStore.getState().addToast(translate('command-palette-sources-unfollow-failed', { name: stream.user_name }), 'error');
        }
      },
    },
    {
      id: 'cs.dropsForGame',
      section: 'Current Stream',
      title: t('command-palette-sources-drops-current-game-title'),
      subtitle: t('command-palette-sources-drops-current-game-subtitle'),
      keywords: 'drops current game campaigns this',
      icon: { kind: 'lucide', name: 'gift' },
      run: () => {
        const stream = requireStream();
        if (!stream) return;
        const game = stream.game_name?.trim();
        if (!game) {
          useAppStore.getState().addToast(translate('command-palette-sources-no-game-category'), 'warning');
          return;
        }
        useAppStore.getState().openDropsWithSearch(game);
      },
    },
    {
      id: 'cs.browseCurrentGame',
      section: 'Current Stream',
      title: t('command-palette-sources-browse-current-game-title'),
      subtitle: t('command-palette-sources-browse-current-game-subtitle'),
      keywords: 'browse current game category other streams',
      icon: { kind: 'lucide', name: 'gamepad-2' },
      run: () => {
        const stream = requireStream();
        if (!stream) return;
        const target = currentCategoryTarget(stream, useAppStore.getState().currentMediaType);
        if (!target) {
          useAppStore.getState().addToast(translate('command-palette-sources-no-game-category'), 'warning');
          return;
        }
        useAppStore.getState().openStreamCategory(target);
      },
    },
  );

  items.push(
    {
      id: 'cs.openStreamerProfile',
      section: 'Current Stream',
      title: t('command-palette-sources-open-streamer-profile-title'),
      subtitle: t('command-palette-sources-open-streamer-profile-subtitle'),
      keywords: 'about profile bio panels socials current streamer modal',
      icon: { kind: 'lucide', name: 'user' },
      run: () => {
        const stream = requireStream();
        if (!stream) return;
        useAppStore.getState().setProfileModalUser(stream);
      },
    },
    {
      id: 'cs.createClip',
      section: 'Current Stream',
      title: t('command-palette-sources-create-clip-title'),
      subtitle: t('command-palette-sources-create-clip-subtitle'),
      keywords: 'clip create capture moment highlight save vod',
      icon: { kind: 'lucide', name: 'scissors' },
      run: () => {
        void useAppStore.getState().createClip();
      },
    },
    {
      id: 'cs.watchLatestVod',
      section: 'Current Stream',
      title: t('command-palette-sources-watch-latest-vod-title'),
      subtitle: t('command-palette-sources-watch-latest-vod-subtitle'),
      keywords: 'vod video latest watch past broadcast archive replay',
      icon: { kind: 'lucide', name: 'film' },
      run: async () => {
        const stream = requireStream();
        if (!stream?.user_id) return;
        try {
          const [vods] = (await invoke('get_user_videos', {
            userId: stream.user_id,
            sort: 'time',
            limit: 1,
          })) as [TwitchVideo[], string | null];
          const latest = vods?.[0];
          if (!latest) {
            useAppStore.getState().addToast(translate('command-palette-sources-no-archived-vods', { name: stream.user_name }), 'info');
            return;
          }
          await useAppStore.getState().playMedia('video', latest.url, {
            id: latest.id,
            user_id: latest.user_id,
            user_name: latest.user_name,
            title: latest.title,
            view_count: latest.view_count,
            thumbnail_url: latest.thumbnail_url,
            created_at: latest.created_at,
            language: latest.language,
          });
        } catch (e) {
          Logger.warn('[CommandPalette] get_user_videos failed:', e);
          useAppStore.getState().addToast(translate('command-palette-sources-load-vods-failed'), 'error');
        }
      },
    },
    {
      id: 'cs.watchTopClip',
      section: 'Current Stream',
      title: t('command-palette-sources-watch-top-clip-title'),
      subtitle: t('command-palette-sources-watch-top-clip-subtitle'),
      keywords: 'clip top best highest viewed watch current streamer',
      icon: { kind: 'lucide', name: 'clapperboard' },
      run: async () => {
        const stream = requireStream();
        if (!stream?.user_id) return;
        try {
          const data = await helixGet<{ data?: TwitchClip[] }>('clips', `broadcaster_id=${encodeURIComponent(stream.user_id)}&first=1`);
          const top = data?.data?.[0];
          if (!top) {
            useAppStore.getState().addToast(translate('command-palette-sources-no-clips-yet', { name: stream.user_name }), 'info');
            return;
          }
          await useAppStore.getState().playMedia('clip', top.url, {
            id: top.id,
            broadcaster_id: top.broadcaster_id,
            broadcaster_name: top.broadcaster_name,
            title: top.title,
            view_count: top.view_count,
            thumbnail_url: top.thumbnail_url,
            created_at: top.created_at,
            game_id: top.game_id,
            language: top.language,
            clip_source: clipSourceOf(top),
          });
        } catch (e) {
          Logger.warn('[CommandPalette] top clip fetch failed:', e);
          useAppStore.getState().addToast(translate('command-palette-sources-load-clips-failed'), 'error');
        }
      },
    },
  );

  items.push(
    {
      id: 'sh.copyUrl',
      section: 'Share',
      title: t('command-palette-sources-copy-url-title'),
      subtitle: 'twitch.tv/<channel>',
      keywords: 'copy url link twitch share current',
      icon: { kind: 'lucide', name: 'link-2' },
      run: () => {
        const stream = requireStream();
        if (!stream) return;
        return copyToClipboard(
          `https://www.twitch.tv/${stream.user_login}`,
          translate('command-palette-sources-copied-url', { channel: stream.user_login }),
        );
      },
    },
    {
      id: 'sh.copyMarkdown',
      section: 'Share',
      title: t('command-palette-sources-copy-markdown-title'),
      subtitle: '[DisplayName](https://twitch.tv/login)',
      keywords: 'copy markdown md link discord reddit',
      icon: { kind: 'lucide', name: 'file-code' },
      run: () => {
        const stream = requireStream();
        if (!stream) return;
        const md = `[${stream.user_name}](https://www.twitch.tv/${stream.user_login})`;
        return copyToClipboard(md, translate('command-palette-sources-copied-markdown'));
      },
    },
    {
      id: 'sh.copyShareText',
      section: 'Share',
      title: t('command-palette-sources-copy-share-text-title'),
      subtitle: t('command-palette-sources-copy-share-text-subtitle'),
      keywords: 'copy share tweet message twitter discord',
      icon: { kind: 'lucide', name: 'share-2' },
      run: () => {
        const stream = requireStream();
        if (!stream) return;
        const url = `https://www.twitch.tv/${stream.user_login}`;
        const text = stream.game_name
          ? translate('command-palette-sources-share-text-with-game', {
              name: stream.user_name,
              game: stream.game_name,
              url,
            })
          : translate('command-palette-sources-share-text', { name: stream.user_name, url });
        return copyToClipboard(text, translate('command-palette-sources-copied-share-text'));
      },
    },
    {
      id: 'sh.copyEmbed',
      section: 'Share',
      title: t('command-palette-sources-copy-embed-title'),
      subtitle: t('command-palette-sources-copy-embed-subtitle'),
      keywords: 'copy embed iframe html parent website',
      icon: { kind: 'lucide', name: 'code' },
      run: () => {
        const stream = requireStream();
        if (!stream) return;
        const html = `<iframe src="https://player.twitch.tv/?channel=${stream.user_login}&parent=yourdomain.com" height="378" width="620" allowfullscreen></iframe>`;
        return copyToClipboard(html, translate('command-palette-sources-copied-embed'));
      },
    },
    {
      id: 'sh.openTwitch',
      section: 'Share',
      title: t('command-palette-sources-open-twitch-title'),
      subtitle: t('command-palette-sources-open-twitch-subtitle'),
      keywords: 'open browser twitch web current stream external',
      icon: { kind: 'provider', provider: 'twitch' },
      external: true,
      run: async () => {
        const stream = requireStream();
        if (!stream) return;
        await openExternalBrowserUrl(`https://www.twitch.tv/${stream.user_login}`);
      },
    },
    {
      id: 'sh.openSchedule',
      section: 'Share',
      title: t('command-palette-sources-open-schedule-title'),
      subtitle: t('command-palette-sources-open-schedule-subtitle'),
      keywords: 'schedule go live time when external',
      icon: { kind: 'lucide', name: 'calendar' },
      external: true,
      run: async () => {
        const stream = requireStream();
        if (!stream) return;
        await openExternalBrowserUrl(streamSocialUrl(stream.user_login, 'schedule'));
      },
    },
  );

  items.push(
    {
      id: 'qa.sleep15',
      section: 'Quick Actions',
      title: t('command-palette-sources-sleep-minutes-title', { count: 15 }),
      subtitle: sleepTimerSubtitle(15, t),
      keywords: 'sleep timer 15 minutes auto stop',
      icon: { kind: 'lucide', name: 'moon' },
      run: () => setSleepTimer(15),
    },
    {
      id: 'qa.sleep30',
      section: 'Quick Actions',
      title: t('command-palette-sources-sleep-minutes-title', { count: 30 }),
      subtitle: sleepTimerSubtitle(30, t),
      keywords: 'sleep timer 30 minutes auto stop',
      icon: { kind: 'lucide', name: 'moon' },
      run: () => setSleepTimer(30),
    },
    {
      id: 'qa.sleep60',
      section: 'Quick Actions',
      title: t('command-palette-sources-sleep-hours-title', { count: 1 }),
      subtitle: sleepTimerSubtitle(60, t),
      keywords: 'sleep timer 60 minutes 1 hour auto stop',
      icon: { kind: 'lucide', name: 'moon' },
      run: () => setSleepTimer(60),
    },
    {
      id: 'qa.sleep120',
      section: 'Quick Actions',
      title: t('command-palette-sources-sleep-hours-title', { count: 2 }),
      subtitle: sleepTimerSubtitle(120, t),
      keywords: 'sleep timer 120 minutes 2 hours auto stop',
      icon: { kind: 'lucide', name: 'moon' },
      run: () => setSleepTimer(120),
    },
    {
      id: 'qa.sleepCancel',
      section: 'Quick Actions',
      title: t('command-palette-sources-sleep-cancel-title'),
      subtitle: t('command-palette-sources-sleep-cancel-subtitle'),
      keywords: 'cancel clear sleep timer off',
      icon: { kind: 'lucide', name: 'alarm-clock-off' },
      run: () => cancelSleepTimer(),
    },
  );

  items.push(
    {
      id: 'qa.automationsPause',
      section: 'Quick Actions',
      title: t('command-palette-sources-automations-pause-title'),
      subtitle: t('command-palette-sources-automations-pause-subtitle'),
      keywords: 'automations pause stop off rules auto reply bot',
      icon: { kind: 'lucide', name: 'pause' },
      run: () => automationAction(automationsApi.setRun('off'), translate('command-palette-sources-automations-paused')),
    },
    {
      id: 'qa.automationsResume',
      section: 'Quick Actions',
      title: t('command-palette-sources-automations-resume-title'),
      subtitle: t('command-palette-sources-automations-resume-subtitle'),
      keywords: 'automations resume start on test rules auto reply bot',
      icon: { kind: 'lucide', name: 'play' },
      run: () => automationAction(resumeAutomations(), translate('command-palette-sources-automations-resumed')),
    },
    {
      id: 'qa.automationsAway',
      section: 'Quick Actions',
      title: t('command-palette-sources-automations-away-title'),
      subtitle: t('command-palette-sources-automations-away-subtitle'),
      keywords: 'away afk brb set away automations',
      icon: { kind: 'lucide', name: 'workflow' },
      run: () => automationAction(setAwayNow(), translate('command-palette-sources-automations-away-set')),
    },
    {
      id: 'qa.automationsBack',
      section: 'Quick Actions',
      title: t('command-palette-sources-automations-back-title'),
      subtitle: t('command-palette-sources-automations-back-subtitle'),
      keywords: 'back afk clear away automations',
      icon: { kind: 'lucide', name: 'workflow' },
      run: () => automationAction(automationsApi.setAway(null), translate('command-palette-sources-automations-away-cleared')),
    },
  );

  items.push(
    {
      id: 'qa.githubIssue',
      section: 'Quick Actions',
      title: t('command-palette-sources-github-issue-title'),
      subtitle: t('command-palette-sources-github-issue-subtitle'),
      keywords: 'github issue bug report feedback help',
      icon: { kind: 'social', platform: 'github' },
      external: true,
      run: () => openExternalBrowserUrl('https://github.com/StreamNook/StreamNook/issues/new'),
    },
    {
      id: 'qa.githubRepo',
      section: 'Quick Actions',
      title: t('command-palette-sources-github-repo-title'),
      subtitle: t('command-palette-sources-github-repo-subtitle'),
      keywords: 'github repo source code repository',
      icon: { kind: 'social', platform: 'github' },
      external: true,
      run: () => openExternalBrowserUrl('https://github.com/StreamNook/StreamNook'),
    },
  );

  return items;
}

// ---------- Settings catalog ------------------------------------------------

interface SettingsEntry {
  tab: SettingsTab;
  section?: string;
  /** Stable canonical English id suffix (mirrors the old `label` field so
   *  persisted recent-command IDs stay unchanged). */
  id?: string;
  /** Explicit Fluent key for the displayed title. When omitted, resolved from
   *  `section` (`settings-section-*`) or `tab` (`settings-page-*`). */
  titleKey?: string;
  /** DOM id of the matching <SettingsSection> (or its wrapper), when one exists.
   *  Passed to openSettings so the palette scrolls to the section, not just the
   *  tab. Mirrors `sectionId` in src/components/settings/searchIndex.ts. */
  sectionId?: string;
  icon?: PaletteLucideName;
  keywords?: string;
}

// Manual catalog for the Ctrl+K palette. One entry per Settings tab + per
// real <SettingsSection>; `section` must match the section's label and
// `sectionId` its DOM id (so the palette scrolls to it, not just the tab).
// `keywords` is the only match surface here, so pack synonyms in. Keep in sync
// with SETTINGS_INDEX in src/components/settings/searchIndex.ts.
// Profile is absent: it uses no <SettingsSection> primitives. Plugins are found
// by their own rows (buildPluginItems), which open each plugin's home.
const SETTINGS_CATALOG: SettingsEntry[] = [
  // Player
  { tab: 'Player', keywords: 'player video stream playback latency buffering picture overlay buttons auto switch streaming codecs audio boost song id' },
  { tab: 'Player', section: 'Player Buttons', keywords: 'player buttons overlay buttons follow subscribe clip identify song songs your songs share clips vods multinook refresh close hide show customize which buttons top right' },
  { tab: 'Player', section: 'Mouse Controls', sectionId: 'settings-section-mouse-controls', keywords: 'mouse controls scroll volume step scroll for about middle-click mute wheel scroll volume louder quieter middle click mute unmute middle-click opens multinook middle click open in multinook multi view stream card sidebar one handed scroll wheel button volume step notch channel about reveal shift scroll down' },
  { tab: 'Player', section: 'Auto-Switch', sectionId: 'settings-section-auto-switch', keywords: 'auto switch stream switching destination notice follow raids stay in chat move to another stream when this one ends where to go next tell me when it switches fallback offline next stream raid redirect followed category notification stay offline chat' },
  { tab: 'Player', section: 'Connection & Codecs', sectionId: 'settings-section-streaming', keywords: 'connection codecs streaming start timeout retry delay keep trying pause between attempts codecs h265 hevc av1 h264 connection timeout auto retry delay resolve' },
  { tab: 'Player', section: 'Playback', sectionId: 'settings-section-video-player', keywords: 'playback video player autoplay play as soon as a stream opens start quality start muted start volume starting volume resume vods continue watching' },
  { tab: 'Player', section: 'Latency & Buffering', sectionId: 'settings-section-latency', keywords: 'latency buffering target latency how close to live live edge gap delay low latency buffer ahead stutter' },
  { tab: 'Player', section: 'Picture', keywords: 'picture 16:9 window aspect ratio lock keep the window cinema mode letterbox bars black color match theme floating pillarbox ambient glow glow with the stream backdrop hide title bar while watching auto-hide top bar hover toolbar edge to edge distraction free' },
  { tab: 'Player', section: 'Audio Boost', sectionId: 'settings-section-audio-boost', keywords: 'audio boost leveling turn on audio boost compressor makeup gain louder volume normalize even out loud quiet clipping threshold ratio knee attack release' },
  { tab: 'Player', section: 'Song Identification', sectionId: 'settings-section-song-id', keywords: 'song identification identify music what song is this shazam recognize now playing track name spotify apple music youtube music deezer tidal beatport song links listen time retries retries when nothing matches capture detection your songs song history list of identified songs' },

  // Theme
  { tab: 'Theme', keywords: 'theme color accent skin dark light palette glassiness font' },
  { tab: 'Theme', section: 'Glassiness', keywords: 'glassiness glass transparency frosted opacity panels see-through blur solid flat opaque disable turn off no glass' },
  { tab: 'Theme', section: 'Font', sectionId: 'settings-section-font', keywords: 'font typeface interface satoshi inter geist manrope outfit space grotesk serif system family text' },
  { tab: 'Theme', section: 'Font', sectionId: 'settings-section-font', id: 'Custom font', titleKey: 'settings-row-custom-font', keywords: 'custom font own font any font google fonts poppins bebas neue rubik lato nunito playfair jetbrains mono quicksand typeface family install download add my own change font' },

  // Chat
  { tab: 'Chat', keywords: 'chat placement design fonts dividers timestamps mentions emotes logging channel points highlights commands reminders' },
  { tab: 'Chat', id: 'Chat · Appearance & Layout', titleKey: 'command-palette-sources-settings-chat-layout', sectionId: sectionIdFromLabel('Chat Placement'), keywords: 'chat appearance layout design placement message layout names badges nicknames emotes links user cards' },
  { tab: 'Chat', id: 'Chat · Events & Cards', titleKey: 'command-palette-sources-settings-chat-events', sectionId: 'settings-section-chat-events', keywords: 'chat events cards subs resubs watch streaks raids polls predictions hype train fundraisers pinned messages channel points drops youtube' },
  { tab: 'Chat', id: 'Chat · Highlights & Filters', titleKey: 'command-palette-sources-settings-chat-highlights', sectionId: sectionIdFromLabel('Mentions & Replies'), keywords: 'chat highlights filters mentions replies chatter highlights phrases usernames badges custom sounds hidden messages bots repeated spam' },
  { tab: 'Chat', section: 'Chat Profiles', sectionId: sectionIdFromLabel('Chat Profiles'), id: 'Chat profiles', titleKey: 'settings-row-chat-profiles', keywords: 'chat profiles presets watching streaming modding fast chat obs auto switch' },
  { tab: 'Chat', section: 'Chat Translation', sectionId: sectionIdFromLabel('Chat Translation'), id: 'Chat translation', titleKey: 'settings-row-chat-translation', icon: 'languages', keywords: 'chat translation translate auto translate language languages on this device downloaded offline remove' },
  { tab: 'Chat', id: 'Chat · Input & Tools', titleKey: 'command-palette-sources-settings-chat-input', sectionId: sectionIdFromLabel('Chat Input'), keywords: 'chat input tools composer tab completion image uploads behavior clip chat replay combined chat custom commands reminders spam pyramid logging' },
  { tab: 'Chat', section: 'Chat Placement', keywords: 'chat placement position where chat sits right left bottom hidden hover reveal reveal on hover slide out' },
  { tab: 'Chat', section: 'Full Screen Chat', keywords: 'full screen chat fullscreen chat button c key bring up chat over full screen video overlay auto-hide hide with the player controls background opacity see-through width side translucent column' },
  { tab: 'Chat', section: 'Channel Points', keywords: 'channel points bonus chests auto-claim bonus chests auto claim bonus chest reward collect points' },
  { tab: 'Chat', section: 'YouTube Chat', sectionId: 'settings-section-youtube-chat', id: 'YouTube chat feed', titleKey: 'command-palette-sources-settings-youtube-chat-feed', keywords: 'youtube chat feed which chat to read view live chat top chat filtered firehose every message flooding flood too fast too many messages slow down readable quality filter' },
  { tab: 'Chat', section: 'YouTube Chat', sectionId: 'settings-section-youtube-chat', id: 'Super Chat currency', titleKey: 'settings-row-super-chat-currency', keywords: 'youtube super chat superchat super sticker currency amount money donation dollars euros convert local original' },
  { tab: 'Chat', section: 'Chat Events', sectionId: 'settings-section-chat-events', keywords: 'chat events live activity style outline color glint loop cheers wording shown events platforms watch streak watch streaks resub resubs sub subs gift raid milestone unhighlight plain row how event rows look event glint keep the glint going bits cheers event wording events by platform show hide toggle turn off in chat' },
  { tab: 'Chat', section: 'Polls & Predictions', id: 'Polls', titleKey: 'settings-row-polls', keywords: 'polls poll vote voting live poll collapsed polls start collapsed overlay chat event show hide toggle turn off' },
  { tab: 'Chat', section: 'Polls & Predictions', id: 'Predictions', titleKey: 'settings-row-predictions', keywords: 'predictions prediction bet outcome channel points overlay chat event show hide toggle turn off' },
  { tab: 'Chat', section: 'Polls & Predictions', id: 'Poll and prediction order', titleKey: 'command-palette-sources-settings-poll-prediction-order', keywords: 'top card when both are running poll prediction both at once same time overlap stack order priority which on top first card overlay position' },
  { tab: 'Chat', section: 'Chat Events', sectionId: 'settings-section-chat-events', id: 'Channel point redemptions', titleKey: 'command-palette-sources-settings-channel-point-redemptions', keywords: 'redemptions channel point redemptions redeem reward no input chat row show hide toggle turn off' },
  { tab: 'Chat', section: 'Chat Events', sectionId: 'settings-section-chat-events', id: 'Gift sub batches', titleKey: 'settings-row-gift-sub-batches', keywords: 'gift sub batches collapse gift-sub floods gift subs gifted collapse flood mystery bomb community batch spam one liner recipients sub gift show hide toggle turn off' },
  { tab: 'Chat', section: 'Chat Behavior', id: 'Clip chat replay', titleKey: 'settings-row-clip-chat-replay', keywords: 'clip chat replay chat replay on clips historical past chat vod comments beside clip player show hide toggle' },
  { tab: 'Chat', section: 'Chat Logging', keywords: 'chat logging save logs save chat logs text files folder log folder channels only log these channels per channel timestamps events events and moderation record history' },
  { tab: 'Chat', section: 'Message Layout', keywords: 'message layout chat design font text size weight spacing message spacing dividers lines between messages striped rows striped message rows timestamps show timestamps clock seconds include seconds 24 hour message animation chat animation entrance new message arrives instant fade slide rise motion older messages fade history opacity backfill' },
  { tab: 'Chat', section: 'Pinned Messages', keywords: 'pinned message pin pins collapsed pins start collapsed style collapsed pin style collapse expand bar hide banner top of chat' },
  { tab: 'Chat', section: 'Names & Badges', keywords: 'names badges name style separator name separator prefix color colon dot arrow pipe dash chip readable colors keep name colors readable badges show badges badge size collapse badges badges before +n fold badges badge overflow add-on third party badges services badge services profile pictures avatars @ prefix at sign before names 7tv paints cosmetics paint shadows drop shadows' },
  { tab: 'Chat', section: 'Mentions & Replies', keywords: 'mentions replies mention sound volume replies to you @name style weight italic shape color highlight mention color flash flash when you are mentioned 7tv paint paint @mentions inline thread color reply thread color context how replies show their parent' },
  { tab: 'Chat', section: 'Links', keywords: 'links link previews preview load card url unfurl embed style how links show trusted sites sources short links shorten links color link color underline domains clean' },
  { tab: 'Chat', section: 'Emotes', keywords: 'emotes emote size hover size compact compact emote tooltips preview spacing inline scale 7tv personal emotes emoji style animation animate emotes gifs show gifs in chat 7tv notices update notices' },
  { tab: 'Chat', section: 'Emote Effects', keywords: 'emote effects ffz effects bttv betterttv modifiers giant emotes gigantify position where the giant emote sits wide flip rainbow shake' },
  { tab: 'Chat', section: 'Chat Input', keywords: 'chat input composer duplicate sends send the same message twice bypass duplicate message ctrl+enter quick send ctrl enter keep message repeat' },
  { tab: 'Chat', section: 'Chat Input', id: 'Spellcheck', titleKey: 'settings-row-spellcheck', keywords: 'spellcheck check spelling as you type spell check spelling typo autocorrect correction misspelled underline squiggle red wavy dictionary proofread grammar' },
  { tab: 'Chat', section: 'Chat Input', id: 'Spellcheck dictionary', titleKey: 'command-palette-sources-settings-spellcheck-dictionary', keywords: 'spellcheck dictionary spell check dictionary custom words add word taught spell check spelling ignore list personal vocabulary' },
  { tab: 'Chat', section: 'Chat Input', id: 'Hide placeholder', titleKey: 'settings-row-hide-placeholder', keywords: 'hide the placeholder text hide placeholder prompt send a message empty input box composer text grey ghost hint clean minimal' },
  { tab: 'Chat', section: 'Chat Input', id: 'Hide emote button', titleKey: 'settings-row-hide-emote-button', keywords: 'hide the emote button hide emote emoji button smiley face icon input box composer picker clean minimal remove insert menu gifs commands command button slash button' },
  { tab: 'Chat', section: 'Chat Input', id: 'Points balance', titleKey: 'command-palette-sources-settings-points-balance', keywords: 'points balance hide the points balance hide channel points balance number counter button input box composer clean minimal remove' },
  { tab: 'Chat', section: 'Autocomplete', sectionId: 'settings-section-emote-tab-completion', keywords: 'autocomplete tab completion emote tab completion emotes style what tab opens matching how names match colon emotes colon emote menu colon list chatter names autocomplete carousel kappa cycle shift starts contains match include chat users list search colon find browse global twitch' },
  { tab: 'Chat', section: 'Chat Behavior', keywords: 'chat behavior render style deleted messages removed timed out banned strikethrough dimmed italic reason tag keep hidden preview hide shared chat shared chat messages smooth resume smooth scroll on resume scrollback message buffer how many messages kept' },
  { tab: 'Chat', section: 'Polls & Predictions', id: 'Start a poll or prediction', titleKey: 'command-palette-sources-settings-start-poll-prediction', keywords: 'poll prediction create start new make run builder composer outcomes choices duration channel points vote bet broadcaster streamer tools button chart' },
  { tab: 'Chat', section: 'Combined Chat', sectionId: 'settings-section-combined-chat', keywords: 'combined combine chat across platforms multi platform multiplatform cross platform merged unified blend blended youtube kick twitch tiktok together one feed multistream multistreamer same streamer link linked channels merged feed suggestions suggest links platform marks mark where a message came from platforms platforms to include platform badge source' },
  { tab: 'Chat', section: 'Hidden Messages', sectionId: 'settings-section-chat-filters', keywords: 'hidden messages hidden users and bots known bots everywhere per channel bot commands hide commands patterns command patterns ignored phrases hide hidden users bots filter block blocklist mute ignore streamelements nightbot moobot fossabot bot spam gamble flood chat filters per channel everywhere global unhide' },
  { tab: 'Chat', section: 'Repeated Messages', sectionId: 'settings-section-repeated-messages', keywords: 'repeated messages collapse repeats mode when a message repeats repeat counter duplicate copypasta spam wave combo collapse fold group x2 x3 x12 count same message emote flood dedupe condense' },
  { tab: 'Chat', section: 'Repeated Messages', sectionId: 'settings-section-repeated-messages', id: 'Repeat counter color and threshold', titleKey: 'command-palette-sources-settings-repeat-counter-options', keywords: 'repeat counter colour color minimum threshold window seconds match how closely they must match sensitivity exact nearly identical mod and vip exemption mods vips streamer exempt moderated channels moderator' },
  { tab: 'Chat', section: 'User Cards', sectionId: 'settings-section-user-cards', keywords: 'user card profile popup click username messages first open on their messages chat history first badges stats view default landing' },
  { tab: 'Chat', section: 'User Cards', sectionId: 'settings-section-user-cards', id: 'User card details', titleKey: 'command-palette-sources-settings-user-card-details', keywords: 'user card fields rows details show hide join date joined twitch account age followage following since follow count follows channels chatters chatter count past subscriber last live relative dates relative time how long ago 7tv profile link banned suspended' },
  { tab: 'Chat', section: 'Names & Badges', id: '7TV paint shadows', titleKey: 'command-palette-sources-settings-7tv-paint-shadows', keywords: '7tv cosmetics paint shadows paint drop shadows username paints shadow readability' },
  { tab: 'Chat', section: 'Highlight Appearance', keywords: 'highlight appearance style display style opacity tint opacity title flash flash window title unfocused look' },
  { tab: 'Chat', section: 'Highlight Phrases', keywords: 'highlights phrases keywords alerts words names patterns flash match' },
  { tab: 'Chat', section: 'Chatter Highlights', keywords: 'chatter highlights event highlights built-in event highlights first-time chatters style first-time look ring fill glint loop returning your own messages raid announcements auto highlight' },
  { tab: 'Chat', section: 'Username Highlights', keywords: 'username highlights highlight user login by name case-insensitive' },
  { tab: 'Chat', section: 'Badge Highlights', keywords: 'badge highlights highlight by badge moderator vip subscriber name version' },
  { tab: 'Chat', section: 'Custom Commands', keywords: 'custom commands slash macros expansions auto-fill' },
  { tab: 'Chat', section: 'Reminders', sectionId: 'reminders', keywords: 'reminder reminders remind auto message timer schedule recurring interval keyword nudge streamer repeat post chat uptime delay' },
  { tab: 'Chat', section: 'Nicknames', keywords: 'nicknames user overrides per-user nickname rename chatter' },

  // Moderation
  { tab: 'Moderation', keywords: 'moderation mod ban timeout delete chat actions logs nuke purge mass visibility highlights' },
  { tab: 'Moderation', section: 'Mod Reasons', sectionId: 'settings-section-mod-reasons', id: 'Ban and nuke reasons', titleKey: 'command-palette-sources-settings-ban-nuke-reasons', keywords: 'mod reasons reason reasons ban timeout nuke saved preset prefill default text why mod view record note' },
  { tab: 'Moderation', section: 'Moderation Actions', keywords: 'moderation actions method how you act on a message action style mod drag moderate grab hover buttons ban timeout delete whisper profile pin pinned message slider mod slider swipe slide to timeout steps length slider style preview rail capsule message edge line buttons inline mod buttons one click moderation' },
  { tab: 'Moderation', section: 'Mod Rooms', keywords: 'mod rooms room private encrypted team chat consent connect disconnect connected account moderator backchannel' },
  { tab: 'Moderation', section: 'Mod Logs', keywords: 'mod logs log panel show the mod log beside chat panel recent moderation actions timeouts bans deletions sidebar' },
  { tab: 'Moderation', section: 'Removed Messages', keywords: 'removed messages message visibility action notices announce mod actions inline hide strikethrough removed banned timed out deleted' },
  { tab: 'Moderation', section: 'Log Highlights', keywords: 'log highlights style highlight style color code mod log severity category colors' },
  { tab: 'Moderation', section: 'Mass Actions', keywords: 'mass actions nuke undo regex phrase bulk purge sweep' },

  // Overlay
  { tab: 'Overlay', keywords: 'stream overlay chat overlay obs streamelements streamlabs browser source on-stream chat box widget multi-platform merged chat emotes 7tv paints badges cosmetics stream chat on screen' },
  { tab: 'Overlay', section: 'Sources', keywords: 'overlay sources platforms twitch kick youtube tiktok merge source tag which platform label dot platforms platform filter' },
  { tab: 'Overlay', section: 'Text', keywords: 'overlay font family size line height message spacing typography text justify align alignment left center centre right bold italic strikethrough weight light slant crossed out text size spacing alignment weight italic strikethrough color shadow emoji style font size message spacing text alignment text weight' },
  { tab: 'Overlay', section: 'Text', id: 'Alignment', titleKey: 'settings-row-alignment', keywords: 'overlay justify align alignment text left center centre right middle position messages alignment text alignment' },
  { tab: 'Overlay', section: 'Text', id: 'Text style', titleKey: 'command-palette-sources-settings-text-style', keywords: 'overlay bold italic strikethrough font weight light regular medium semibold slant crossed out line through message text style weight text weight' },
  { tab: 'Overlay', section: 'Emotes & Badges', keywords: 'overlay emote size badges show hide scale collapse badges badges before +n fold badges badge overflow third-party 7tv ffz chatterino paints streamnook member badge atmosphere cosmetics disable gifs chat gifs personal emotes add-on badges third-party badges services badge providers' },
  { tab: 'Overlay', section: 'Emotes & Badges', id: 'Giant emote placement', titleKey: 'command-palette-sources-settings-giant-emote-placement', keywords: 'overlay giant emote placement gigantify power up align left center right inline below next to username colon position big emote placement' },
  { tab: 'Overlay', section: 'Text', keywords: 'overlay appearance text color shadow legibility timestamps transparent solid background opacity scene size blur spread strength outline stroke drop shadow contrast readable text color shadow text shadow shadow color shadow size shadow strength' },
  { tab: 'Overlay', section: 'Chatters', id: 'Profile pictures', titleKey: 'settings-row-profile-pictures', keywords: 'overlay profile pictures avatars pfp youtube tiktok chatter photo show hide toggle' },
  { tab: 'Overlay', section: 'Chatters', id: '@ prefix', titleKey: 'settings-row-prefix', keywords: 'overlay at sign @ username handle youtube strip remove show hide toggle @ prefix @ before usernames' },
  { tab: 'Overlay', section: 'Chatters', id: 'Readable colors', titleKey: 'settings-row-readable-colors', keywords: 'overlay name color readable dark names brighten lighten contrast legibility navy maroon username color adjust readable colors readable name colors' },
  { tab: 'Overlay', section: 'Messages', id: 'Replies', titleKey: 'settings-row-replies', keywords: 'overlay replying to reply context line thread mention at username old twitch style show hide toggle remove off' },
  { tab: 'Overlay', section: 'Messages', id: 'Links', titleKey: 'settings-row-links', keywords: 'overlay link url hyperlink blue accent color underline plain body text no underline style link color underline links' },
  { tab: 'Overlay', section: 'Emotes & Badges', id: '7TV personal emotes', titleKey: 'command-palette-sources-settings-7tv-personal-emotes', keywords: 'overlay 7tv personal emotes subscriber own set every channel unknown random emote not added show hide toggle' },
  { tab: 'Overlay', section: 'Events', id: 'Event wording', titleKey: 'command-palette-sources-settings-event-wording', keywords: 'overlay custom event text message template wording tokens variables legend reference username months years streak tier recipient count bits viewers charity amount goal points channel platform time action resub sub gift raid milestone follow announcement rewrite greeting welcome wording custom event text' },
  { tab: 'Overlay', section: 'Chatters', id: 'First-time chatters', titleKey: 'settings-row-first-time-chatters', keywords: 'overlay first time chatter first message highlight outline border new chatter twitch streamnook style purple pink show hide toggle off' },
  { tab: 'Overlay', section: 'Chatters', id: 'First-time fill', titleKey: 'command-palette-sources-settings-first-time-fill', keywords: 'overlay first time chatter fill tint background highlight transparent color matched fill the highlight' },
  { tab: 'Overlay', section: 'Chatters', id: 'First-time highlight animation', titleKey: 'command-palette-sources-settings-first-time-highlight-animation', keywords: 'overlay first time chatter animate animation sheen pulse chase sweep shimmer border flash spark highlight one shot repeat loop every 5 seconds loop repeat the animation' },
  { tab: 'Overlay', section: 'Events', id: 'Event style', titleKey: 'settings-row-event-style', keywords: 'overlay event style plain outline streamnook ring tint gradient wash subs gifts raids design look' },
  { tab: 'Overlay', section: 'Events', id: 'Cheers', titleKey: 'settings-row-cheers', keywords: 'overlay bits cheer message event card display inline promote subs style gem tier cheers bits messages' },
  { tab: 'Overlay', section: 'Events', id: 'Shown events', titleKey: 'settings-row-shown-events', keywords: 'overlay shown events show hide events per source per platform twitch youtube tiktok kick filter subs resubs watch streaks gifts raids bits cheer follows milestones announcements event type toggle platforms show events' },
  { tab: 'Overlay', section: 'Events', id: 'Outline fill', titleKey: 'command-palette-sources-settings-outline-fill', keywords: 'overlay event outline fill tint background transparent color matched ring fill the outline' },
  { tab: 'Overlay', section: 'Chatters', id: 'First-time color', titleKey: 'command-palette-sources-settings-first-time-color', keywords: 'overlay first time chatter highlight color custom accent pink purple recolor tint highlight color' },
  { tab: 'Overlay', section: 'Messages', id: 'Bubbles', titleKey: 'settings-row-bubbles', keywords: 'overlay message bubbles bubble pill speech messenger shape corner radius background rounded color opacity chat box bubbles message bubbles shape bubble shape bubble color bubble opacity' },
  { tab: 'Overlay', section: 'Messages', id: 'Max lines', titleKey: 'settings-row-max-lines', keywords: 'overlay max lines truncate clamp long message copypasta ellipsis wall of text limit max lines per message' },
  { tab: 'Overlay', section: 'Behavior', id: 'Lifetime', titleKey: 'command-palette-sources-settings-message-lifetime', keywords: 'overlay remove expire auto clear stale old messages seconds lifetime hide after inactivity lifetime remove messages after' },
  { tab: 'Overlay', section: 'Behavior', id: 'Restore on reload', titleKey: 'settings-row-restore-on-reload', keywords: 'overlay restore keep clear chat on reload obs refresh restart stream start buffer persist blank empty last messages restore on reload restore chat on reload scene switch mid-stream' },
  { tab: 'Overlay', section: 'Behavior', id: 'Recent chat', titleKey: 'settings-row-recent-chat', keywords: 'overlay recent chat history backlog previous messages load history start fill empty twitch recent chat on start' },
  { tab: 'Overlay', section: 'Behavior', id: 'Mod commands', titleKey: 'settings-row-mod-commands', keywords: 'overlay mod commands chat command refreshoverlay clearoverlay reload refresh clear moderator broadcaster obs' },
  { tab: 'Overlay', section: 'Filters', id: 'Hidden phrases', titleKey: 'command-palette-sources-settings-hidden-phrases', keywords: 'overlay hide messages containing words phrases profanity filter banned blocklist spoiler swear phrases hide messages containing' },
  { tab: 'Overlay', section: 'Events', id: 'Outline color', titleKey: 'settings-row-outline-color', keywords: 'overlay event outline color fixed ring custom platform default recolor' },
  { tab: 'Overlay', section: 'Events', id: 'Event outline animation', titleKey: 'command-palette-sources-settings-event-outline-animation', keywords: 'overlay event outline animate animation sheen pulse chase sweep shimmer border flash spark ring one shot repeat loop every 5 seconds loop repeat the animation' },
  { tab: 'Overlay', section: 'Behavior', keywords: 'overlay behavior direction bottom top entrance animation fade slide drift rise pop stamp max messages cap direction new messages lifetime restore on reload recent chat mod commands' },

  // Interface
  { tab: 'Interface', keywords: 'interface sidebar motion animations settings window compact view chrome layout language locale' },
  { tab: 'Interface', section: 'Language', sectionId: 'settings-section-language', id: 'App language', titleKey: 'settings-row-app-language', keywords: 'language langue idioma sprache português 言語 locale interface' },
  { tab: 'Interface', section: 'Sidebar', sectionId: 'settings-section-sidebar', keywords: 'sidebar nav navigation rail style how the sidebar appears display mode expanded compact hidden disabled hover expand expand on hover recommended show recommended streams' },
  { tab: 'Interface', section: 'Discover', sectionId: 'settings-section-discover', id: 'Languages', titleKey: 'settings-row-languages', keywords: 'discover feed recommended streams languages language filter broadcast english french german spanish region locale' },
  { tab: 'Interface', section: 'Discover', sectionId: 'settings-section-discover', id: 'Personalized recommendations', titleKey: 'command-palette-sources-settings-personalized-recommendations', keywords: 'discover feed personalized recommendations anonymous privacy tracking account tailored opt in' },
  { tab: 'Interface', section: 'Performance mode', sectionId: 'settings-section-performance-mode', keywords: 'performance mode lighter look game mode gaming low end pc fps frame drops cpu gpu lag stutter in the background always off freeze emotes still emotes blur glow battery' },
  { tab: 'Interface', section: 'Animations', sectionId: 'settings-section-motion', keywords: 'animations animation level motion amount how much the interface animates reduce motion accessibility performance disable transitions full reduced off snappy' },
  { tab: 'Interface', section: 'Window', sectionId: 'settings-section-window', id: 'Close button', titleKey: 'settings-row-close-button', keywords: 'close button closing the window what the close button does minimize to tray system tray close to tray quit exit x button background keep running notification area popouts' },
  { tab: 'Interface', section: 'Window', sectionId: 'settings-section-window', id: 'Theater mode', titleKey: 'settings-row-theater-mode', keywords: 'theater mode theatre full screen show only the stream and chat fullscreen f11 hide title bar top bar sidebar only stream and chat immersive borderless chromeless' },
  { tab: 'Interface', section: 'Compact View', sectionId: 'settings-section-compact', id: 'Keep on top', titleKey: 'settings-row-keep-on-top', keywords: 'keep on top in compact view always on top pin keep window above float stay in front overlay floating player behind browser buried sinks disappears compact view mini player picture in picture alternative' },
  { tab: 'Interface', section: 'Window', sectionId: 'settings-section-window', id: 'Centered settings', titleKey: 'settings-row-centered-settings', keywords: 'settings window keep settings in a centered window compact centered full page layout fills app' },
  { tab: 'Interface', section: 'Compact View', sectionId: 'settings-section-compact', keywords: 'compact view mini small window size second monitor preset' },

  // Profile — platform accounts live with the Twitch ones, not under Integrations.
  { tab: 'Profile', section: 'Accounts', id: 'Platform accounts', titleKey: 'command-palette-sources-settings-platform-accounts', keywords: 'accounts kick youtube twitch connect disconnect sign in link platform add account multi-platform followed channels subscriptions' },

  // Integrations
  { tab: 'Integrations', keywords: 'integrations discord rpc rich presence connected apps services' },
  { tab: 'Integrations', section: 'Discord Rich Presence', titleKey: 'command-palette-sources-settings-discord-rich-presence', keywords: 'discord rpc rich presence activity status what watching' },
  { tab: 'Integrations', section: 'Discord Rich Presence', id: 'Discord Status', titleKey: 'command-palette-sources-settings-discord-status', sectionId: 'discord-status-editor', keywords: 'discord status customize rich presence profile picture pfp avatar streamer picture big picture badge watch button timer uptime member list text hide in tray background' },

  // Notifications
  { tab: 'Notifications', keywords: 'notifications toast dynamic island sound alerts live whisper drops update channel points badge' },
  { tab: 'Notifications', section: 'Display', keywords: 'display notification methods dynamic island show in the dynamic island toasts toast popups position where toasts appear edge distance distance from the edge spacing corner' },
  { tab: 'Notifications', section: 'Notify me about', keywords: 'notify me about notification types live channels followed channels favorite channels live mentions and replies whispers app updates drops claimed drops new drops channel points predictions new badges gift subs earned rewards going live whisper dm update available badge favorite favorites watchlist category' },
  { tab: 'Notifications', section: 'Mentions', keywords: 'mentions counts as a mention name without @ display name highlight words muted chats mute unmute ping replies dynamic island notification history' },
  { tab: 'Notifications', section: 'Sound', keywords: 'sound play a sound tone which sound to play volume test notification send a test notification sound style ping audio' },

  // Automations
  { tab: 'Automations', keywords: 'automations rules auto reply autoresponder bot away reply welcome raid thanks sub thanks badge news test live activity' },
  { tab: 'Automations', section: 'Status', keywords: 'automations status off test on pause resume away afk back' },
  { tab: 'Automations', section: 'Reminders', keywords: 'reminders timer repeat keyword make it a rule' },
  { tab: 'Automations', section: 'Rules', keywords: 'rules new rule templates away reply welcome first-timers raid thanks sub and gift thanks badge news editor when only if do send as' },
  { tab: 'Automations', section: 'Activity', keywords: 'activity log history acted test skipped today earlier clear try a message sample sender event preview' },
  { tab: 'Automations', section: 'Limits', keywords: 'limits pace messages a minute other channels gap chat notes whisper people a day device name' },

  // Cache (under Storage & Backup)
  { tab: 'Cache', keywords: 'storage backup cache disk cache load emotes and badges from disk refresh after refresh stored data clear storage expiry emote badge size maintenance prefetch' },
  { tab: 'Cache', section: 'Preload Emotes', keywords: 'storage backup preload emotes emote prefetch warm cache download all follows scan instant menu' },

  // Command Palette (under Shortcuts)
  { tab: 'Command Palette', titleKey: 'command-palette-sources-settings-command-palette', keywords: 'shortcuts command palette ctrl k guide wiki snippets favorites alias manager docs' },
  { tab: 'Command Palette', section: 'Snippet Manager', sectionId: 'settings-section-snippets', titleKey: 'command-palette-sources-settings-snippet-manager', keywords: 'shortcuts snippets manager copypasta favorites aliases custom add star' },
  { tab: 'Command Palette', section: 'Keyboard Shortcuts', sectionId: 'settings-section-keyboard', keywords: 'shortcuts palette shortcuts keyboard shortcuts hotkeys ctrl k arrow keys enter esc home end' },
  { tab: 'Command Palette', section: 'Palette Sections', keywords: 'shortcuts palette sections what lives in the palette guide overview sections quick actions current stream share categories snippets' },

  // Keybindings (under Shortcuts)
  { tab: 'Keybindings', titleKey: 'command-palette-sources-settings-keybindings', keywords: 'shortcuts keybindings keyboard shortcuts hotkeys binds combos rebind customize reset chord' },
  { tab: 'Keybindings', section: 'Application', titleKey: 'command-palette-sources-settings-keybindings-application', keywords: 'shortcuts application app-wide shortcuts everywhere global hotkeys' },
  { tab: 'Keybindings', section: 'Navigation', titleKey: 'command-palette-sources-settings-keybindings-navigation', keywords: 'shortcuts navigation jump surfaces shortcuts hotkeys' },
  { tab: 'Keybindings', section: 'Player', keywords: 'shortcuts player shortcuts play pause mute fullscreen volume hotkeys while playing' },
  { tab: 'Keybindings', section: 'Moderation', keywords: 'shortcuts moderation shortcuts focus message j k act ban timeout hotkeys' },
  { tab: 'Keybindings', section: 'Chat', keywords: 'shortcuts chat shortcuts compose field hotkeys' },
  { tab: 'Keybindings', section: 'Multi-view', titleKey: 'command-palette-sources-settings-keybindings-multi-view', keywords: 'shortcuts multi-view multichat windows shortcuts hotkeys' },

  // Backup (under Storage & Backup)
  { tab: 'Backup', keywords: 'storage backup restore export import settings file save preferences move new pc reinstall' },
  { tab: 'Backup', section: 'Backup & Restore', keywords: 'storage backup and restore save a backup restore from a backup backup restore export import settings file save load preferences' },
  { tab: 'Backup', section: 'Settings File', keywords: 'storage backup settings file where your settings file lives folder open settings.json location on disk' },

  // Support
  { tab: 'Support', keywords: 'support help community discord join invite feature request updates' },
  { tab: 'Support', section: 'Community Discord', titleKey: 'command-palette-sources-settings-community-discord', keywords: 'community discord join invite server help feature request' },
  { tab: 'Support', section: 'Diagnostics', keywords: 'diagnostics detailed log keep a detailed log for bug reports log folder find the log file log export diagnostic log logs logging verbose debug error reporting bug report troubleshoot' },
  { tab: 'Support', section: 'Account Data', keywords: 'account data privacy policy delete my data gdpr what your account records privacy data tracking telemetry analytics collect collected what do you collect records recorded stats watch time channels emotes version platform linked accounts profile accolades vod positions continue watching device sync' },

  // Analytics (admin)
  { tab: 'Analytics', titleKey: 'command-palette-sources-settings-analytics', keywords: 'analytics dashboard users online stats supabase' },
];

const SETTINGS_PAGE_ICONS: Record<SettingsPageId, PaletteLucideName> = {
  Profile: 'user',
  Player: 'play-circle',
  Interface: 'layout',
  Theme: 'palette',
  'Chat:Layout': 'sliders-horizontal',
  'Chat:Events': 'sparkles',
  'Chat:Highlights': 'filter',
  'Chat:Input': 'terminal',
  Moderation: 'shield',
  Overlay: 'monitor-play',
  Automations: 'workflow',
  Notifications: 'bell',
  Shortcuts: 'keyboard',
  Integrations: 'plug',
  Storage: 'hard-drive',
  Support: 'help-circle',
};

function buildSettingsItems(t: TranslateFn): PaletteItem[] {
  return SETTINGS_CATALOG.map((entry) => {
    const title = entry.titleKey
      ? t(entry.titleKey)
      : entry.section
        ? t.or(`settings-section-${slugifyKey(entry.section)}`, t.or(`settings-page-${slugifyKey(entry.section)}`, entry.section))
        : t.or(`settings-page-${slugifyKey(entry.tab)}`, entry.tab);
    const subtitle = settingsPaletteSubtitle(t, entry.tab, entry.section, entry.sectionId);
    const target = resolveSettingsTarget(entry.tab, entry.section, entry.sectionId);
    const meta = pageMeta(target.page);
    const iconName: PaletteLucideName =
      entry.icon ?? (entry.tab === 'Analytics' ? 'activity' : SETTINGS_PAGE_ICONS[meta.id]);
    return {
      id: `settings.${entry.tab}.${entry.section ?? '_overview'}${entry.id ? `.${entry.id}` : ''}`,
      section: 'Settings',
      title,
      subtitle,
      keywords: `${entry.tab.toLowerCase()} ${entry.keywords ?? ''}`.trim(),
      icon: { kind: 'lucide', name: iconName, tint: meta.tint },
      run: () =>
        useAppStore
          .getState()
          .openSettings(entry.tab, entry.sectionId ?? (entry.section ? sectionIdFromLabel(entry.section) : undefined)),
    };
  });
}

// ---------- Snippets --------------------------------------------------------

const SNIPPET_CATEGORY_KEYS: Record<Snippet['category'], string> = {
  Classic: 'command-palette-sources-snippet-category-classic',
  Hype: 'command-palette-sources-snippet-category-hype',
  Reaction: 'command-palette-sources-snippet-category-reaction',
  'F / RIP': 'command-palette-sources-snippet-category-f-rip',
  'Forsen Lore': 'command-palette-sources-snippet-category-forsen-lore',
  'Long Classic': 'command-palette-sources-snippet-category-long-classic',
  Meme: 'command-palette-sources-snippet-category-meme',
  'Chat Commands': 'command-palette-sources-snippet-category-chat-commands',
};

/** Convert a Snippet record into a PaletteItem. Pulls per-snippet favorite +
 *  alias state from the snippet store at call time so changes in the settings
 *  manager reflect on the next render without any explicit invalidation. */
function snippetToItem(s: Snippet, opts: { favorite: boolean; alias?: string }, t: TranslateFn): PaletteItem {
  const preview = s.content.replace(/\s+/g, ' ').slice(0, 70);
  const aliasHint = opts.alias ? ` · ⌨ ${opts.alias}` : '';
  const categoryKey = SNIPPET_CATEGORY_KEYS[s.category];
  const categoryLabel = categoryKey ? t(categoryKey) : s.category;
  return {
    id: `snippet.${s.id}`,
    section: 'Snippets',
    title: s.title,
    subtitle: `${categoryLabel}${aliasHint} · ${preview}${s.content.length > 70 ? '…' : ''}`,
    details: s.content,
    keywords: `${s.category} ${categoryLabel} ${s.title} ${s.keywords ?? ''} ${s.content}`.toLowerCase(),
    icon: opts.favorite
      ? { kind: 'lucide', name: 'star', tint: 'rgba(245, 190, 90, 0.22)' }
      : { kind: 'lucide', name: 'clipboard' },
    alias: opts.alias,
    favorite: opts.favorite,
    run: () => copyToClipboard(s.content, translate('command-palette-sources-copied-snippet', { title: s.title })),
  };
}

/** Read built-in + user-custom snippets and project them as PaletteItems with
 *  favorites/aliases applied. Called from `getStaticItems()` so the palette
 *  picks up snippet-store changes on every render (which is when its memo
 *  reruns, since the palette subscribes to the store). */
export function getSnippetItems(
  t: TranslateFn,
  snapshot: Pick<ReturnType<typeof useSnippetStore.getState>, 'customSnippets' | 'favoriteIds' | 'aliases'> = useSnippetStore.getState(),
): PaletteItem[] {
  const { customSnippets, favoriteIds, aliases } = snapshot;
  const all: Snippet[] = [...getBuiltInSnippets(t), ...customSnippets];
  return all.map((s) =>
    snippetToItem(
      s,
      {
        favorite: favoriteIds.has(s.id),
        alias: aliases.get(s.id),
      },
      t,
    ),
  );
}

// ---------- Plugin-contributed rows ------------------------------------------

/** Rows registered by ui plugins (src/plugins-ui/). Pulled fresh per render,
 *  same approach as getSnippetItems, so rows a plugin derives from its own
 *  data stay current. A failing provider drops only its own rows. */
export function getPluginPaletteItems(): PaletteItem[] {
  const items: PaletteItem[] = [];
  for (const { pluginId, provider } of usePluginUiRegistry.getState().paletteProviders) {
    try {
      items.push(
        ...provider().map((item) => ({
          section: 'Quick Actions' as const,
          ...item,
          icon:
            item.icon ??
            (item.id === 'qa.openLists' || item.id.startsWith('list.')
              ? ({ kind: 'lucide', name: 'list' } as const)
              : ({ kind: 'lucide', name: 'puzzle' } as const)),
        })),
      );
    } catch (err) {
      Logger.warn(`[CommandPalette] palette provider from ${pluginId} failed:`, err);
    }
  }
  return items;
}

function buildPlayerControlItems(t: TranslateFn): PaletteItem[] {
  const pc = () => getPlayerControls();
  const runCmd = (id: string) => () => getBindableCommand(id)?.run?.();
  return [
    { id: 'player.playPause', section: 'Current Stream', title: t('command-palette-sources-play-pause'), keywords: 'play pause resume video player', icon: { kind: 'lucide', name: 'play' }, run: () => pc()?.togglePlay() },
    { id: 'player.mute', section: 'Current Stream', title: t('command-palette-sources-mute-unmute'), keywords: 'mute unmute audio sound volume', icon: { kind: 'lucide', name: 'volume-x' }, run: () => pc()?.toggleMute() },
    { id: 'player.fullscreen', section: 'Current Stream', title: t('command-palette-sources-full-screen'), keywords: 'fullscreen full screen video player', icon: { kind: 'lucide', name: 'maximize' }, run: () => pc()?.toggleFullscreen() },
    { id: 'player.pip', section: 'Current Stream', title: t('settings-row-picture-in-picture'), keywords: 'pip picture in picture mini player', icon: { kind: 'lucide', name: 'picture-in-picture-2' }, run: () => pc()?.togglePip() },
    { id: 'player.volumeUp', section: 'Current Stream', title: t('command-palette-sources-volume-up'), keywords: 'volume up louder increase', icon: { kind: 'lucide', name: 'volume-2' }, run: () => pc()?.volumeUp() },
    { id: 'player.volumeDown', section: 'Current Stream', title: t('command-palette-sources-volume-down'), keywords: 'volume down quieter decrease', icon: { kind: 'lucide', name: 'volume-1' }, run: () => pc()?.volumeDown() },
    { id: 'nav.nextStream', section: 'Quick Actions', title: t('command-palette-sources-next-followed-title'), subtitle: t('command-palette-sources-next-followed-subtitle'), keywords: 'next followed channel switch surf cycle', icon: { kind: 'lucide', name: 'skip-forward' }, run: runCmd('nav.nextStream') },
    { id: 'nav.prevStream', section: 'Quick Actions', title: t('command-palette-sources-prev-followed-title'), subtitle: t('command-palette-sources-prev-followed-subtitle'), keywords: 'previous prev followed channel switch surf cycle', icon: { kind: 'lucide', name: 'skip-back' }, run: runCmd('nav.prevStream') },
  ];
}

function buildOwnChannelItems(t: TranslateFn): PaletteItem[] {
  const { isAuthenticated, currentUser } = useAppStore.getState();
  const login = currentUser?.login || currentUser?.username;
  if (!isAuthenticated || !login) return [];
  const label = currentUser?.display_name || login;
  return [
    {
      id: 'nav.ownChannel',
      section: 'Quick Actions',
      title: t('command-palette-sources-your-channel-title'),
      subtitle: t('command-palette-sources-your-channel-subtitle'),
      keywords: 'my channel own chat offline room me mine self stream',
      icon: {
        kind: 'person',
        avatarUrl: currentUser?.profile_image_url || undefined,
        sevenTvId: currentUser?.user_id || null,
        twitchLogin: login,
        fallbackInitial: (label || '?').slice(0, 1).toUpperCase(),
      },
      run: () => void useAppStore.getState().openOwnChannel(),
    },
  ];
}

function buildPluginItems(t: TranslateFn): PaletteItem[] {
  const app = () => useAppStore.getState();
  const updates = pluginUpdateCount();
  const actions: PaletteItem[] = [
    {
      id: 'qa.openMarketplace',
      section: 'Quick Actions',
      title: t('command-palette-sources-open-marketplace-title'),
      subtitle: t('command-palette-sources-open-marketplace-subtitle'),
      keywords: 'marketplace plugins extensions install discover',
      icon: { kind: 'lucide', name: 'puzzle' },
      run: () => app().openMarketplace({ tab: 'discover' }),
    },
    ...(updates > 0
      ? [
          {
            id: 'qa.pluginUpdates',
            section: 'Quick Actions' as const,
            title: t('command-palette-sources-plugin-updates-title', { count: updates }),
            subtitle: t('command-palette-sources-plugin-updates-subtitle'),
            keywords: 'plugin plugins updates update marketplace',
            icon: { kind: 'lucide' as const, name: 'puzzle' as const },
            run: () => app().openMarketplace({ tab: 'installed' }),
          },
        ]
      : []),
  ];
  const rows = currentPluginHits(t).map(
    (hit): PaletteItem => ({
      id: hit.installed ? `plugin.${hit.id}` : `plugin.catalog.${hit.id}`,
      section: 'Quick Actions',
      title: hit.name,
      subtitle: hit.subtitle,
      keywords: hit.matchText,
      strict: !hit.installed,
      icon: { kind: 'lucide', name: 'puzzle' },
      run: () => openPluginTarget(hit.target),
    }),
  );
  return [...actions, ...rows];
}

export function getStaticItems(
  t: TranslateFn,
  snippetSnapshot?: Pick<ReturnType<typeof useSnippetStore.getState>, 'customSnippets' | 'favoriteIds' | 'aliases'>,
  queueCount: number = useStreamQueueStore.getState().items.length,
): PaletteItem[] {
  const quick = buildQuickActions(queueCount, t);
  const settings = buildSettingsItems(t);
  const snippets = getSnippetItems(t, snippetSnapshot);
  const pluginItems = [...buildPluginItems(t), ...getPluginPaletteItems()];
  const socials = getCurrentStreamSocialItems(t);
  const playerControls = buildPlayerControlItems(t);
  const platforms = buildPlatformItems(t);
  const items: PaletteItem[] = [
    ...platforms,
    ...buildOwnChannelItems(t),
    ...quick.map((it) => {
      if (it.id === 'qa.sleep15') return { ...it, subtitle: sleepTimerSubtitle(15, t) };
      if (it.id === 'qa.sleep30') return { ...it, subtitle: sleepTimerSubtitle(30, t) };
      if (it.id === 'qa.sleep60') return { ...it, subtitle: sleepTimerSubtitle(60, t) };
      if (it.id === 'qa.sleep120') return { ...it, subtitle: sleepTimerSubtitle(120, t) };
      return it;
    }),
    ...settings,
    ...playerControls,
    ...snippets,
    ...pluginItems,
    ...socials,
  ];
  // Enrich rows whose id matches a bindable command with their current key
  // combo, so the palette doubles as a live shortcut reference.
  const shortcuts = getShortcutDisplayMap();
  return items.map((it) => (shortcuts[it.id] ? { ...it, shortcut: shortcuts[it.id] } : it));
}

// ---------- Followed channels (from AppStore) -------------------------------

function streamToItem(stream: TwitchStream, t: TranslateFn): PaletteItem {
  const provider = streamProvider(stream);
  const subtitleParts: string[] = [];
  if (stream.game_name) subtitleParts.push(stream.game_name);
  if (typeof stream.viewer_count === 'number' && stream.viewer_count > 0) {
    subtitleParts.push(t('viewers-count', { count: stream.viewer_count }));
  }
  const id =
    provider === 'twitch'
      ? `stream.${stream.user_id || stream.user_login}`
      : `stream.${makeKey(provider, stream.user_login)}`;
  return {
    id,
    section: 'Followed Channels',
    title: stream.user_name || stream.user_login,
    subtitle: subtitleParts.join(' · ') || t('command-palette-sources-live'),
    avatarUrl: stream.profile_image_url || undefined,
    sevenTvId: sevenTvIdForStream(stream),
    initial: (stream.user_login || stream.user_name || '?').slice(0, 1).toUpperCase(),
    keywords: `${stream.user_login} ${stream.user_name} ${stream.game_name ?? ''} ${provider}`.toLowerCase(),
    exactNames: [stream.user_login, stream.user_name],
    twitchUserId: provider === 'twitch' ? stream.user_id || undefined : undefined,
    channel: channelOf(stream, true),
    run: () => useAppStore.getState().startStream(stream.user_login, { ...stream, provider }),
  };
}

export function getFollowedItems(
  t: TranslateFn,
  followed: readonly TwitchStream[] = useAppStore.getState().followedStreams,
  liveByKey: ReturnType<typeof useFollowsStore.getState>['liveByKey'] = useFollowsStore.getState().liveByKey,
): PaletteItem[] {
  const providerLive = Object.values(liveByKey).filter((r) => r.is_live);
  return [...followed, ...providerLive].map((stream) => streamToItem(stream, t));
}

export function getCurrentStreamSocialItems(t: TranslateFn): PaletteItem[] {
  const stream = useAppStore.getState().currentStream;
  if (!isTwitchStream(stream) || !stream?.user_id) return [];
  const about = getCachedAbout(stream.user_id);
  if (!about || !about.social_links?.length) return [];
  return about.social_links.map((link) => ({
    id: `cs.social.${link.name}.${link.url}`,
    section: 'Current Stream' as const,
    title: t('command-palette-sources-open-social', { name: stream.user_name, platform: link.title || link.name }),
    subtitle: link.url.replace(/^https?:\/\/(www\.)?/, ''),
    keywords: `social ${link.name} ${link.title} ${stream.user_name} ${link.url}`.toLowerCase(),
    icon: { kind: 'social', platform: link.platform },
    external: true,
    run: () => openExternalBrowserUrl(link.url),
  }));
}

export function getRecentChatterItems(
  t: TranslateFn,
  usersMap: ReturnType<typeof useChatUserStore.getState>['users'] = useChatUserStore.getState().users,
): PaletteItem[] {
  const users = Array.from(usersMap.values());
  users.sort((a, b) => b.lastSeen - a.lastSeen);
  return users.slice(0, 25).map((u) => {
    const isTwitch = !u.userId.includes(':');
    return {
      id: `chatter.${u.userId}`,
      section: 'Recent Chatters' as const,
      title: u.displayName || u.username,
      subtitle: t('palette-chatter-seen', { user: u.username.replace(/^@+/, '') }),
      keywords: `${u.username} ${u.displayName}`.toLowerCase(),
      twitchUserId: isTwitch ? u.userId : undefined,
      icon: {
        kind: 'person',
        sevenTvId: isSevenTvCosmeticsId(u.userId) ? u.userId : null,
        twitchLogin: isTwitch ? u.username : undefined,
        color: u.color,
        fallbackInitial: (u.username || '?').slice(0, 1).toUpperCase(),
      },
      run: () => {
        useAppStore.getState().openWhisperWithUser({
          id: u.userId,
          login: u.username,
          display_name: u.displayName,
        });
      },
    };
  });
}

function searchedStreamToItem(stream: TwitchStream, t: TranslateFn): PaletteItem {
  const provider = streamProvider(stream);
  const parts: string[] = [];
  if (stream.game_name) parts.push(stream.game_name);
  const hasViewers = typeof stream.viewer_count === 'number' && stream.viewer_count > 0;
  const live = hasViewers || stream.is_live === true;
  if (hasViewers) {
    parts.push(t('command-palette-sources-viewers-live', { count: stream.viewer_count }));
  } else {
    parts.push(live ? t('command-palette-sources-live-badge') : t('command-palette-sources-offline'));
  }
  const id =
    provider === 'twitch'
      ? `streamer.${stream.user_id || stream.user_login}`
      : `streamer.${makeKey(provider, stream.user_login)}`;
  return {
    id,
    section: 'Streamers' as const,
    title: stream.user_name || stream.user_login,
    subtitle: parts.join(' · '),
    avatarUrl: stream.profile_image_url || undefined,
    sevenTvId: sevenTvIdForStream({ provider, user_id: stream.user_id }),
    initial: (stream.user_login || stream.user_name || '?').slice(0, 1).toUpperCase(),
    keywords: `${stream.user_login} ${stream.user_name} ${stream.game_name ?? ''} ${provider}`.toLowerCase(),
    exactNames: [stream.user_login, stream.user_name],
    twitchUserId: provider === 'twitch' ? stream.user_id || undefined : undefined,
    channel: channelOf(stream, live),
    run: () => {
      if (provider === 'twitch' && !live) {
        const store = useAppStore.getState();
        if (store.isHomeActive) store.toggleHome();
        return store.startOfflineChat(stream.user_login, stream);
      }
      return useAppStore.getState().startStream(stream.user_login, { ...stream, provider });
    },
  };
}

export async function searchTwitchChannels(query: string, t: TranslateFn): Promise<PaletteItem[]> {
  const q = query.trim();
  if (!q) return [];
  try {
    const results = (await invoke('search_channels', { query: q })) as TwitchStream[];
    return results.slice(0, 10).map((stream) => searchedStreamToItem(stream, t));
  } catch (err) {
    Logger.warn('[CommandPalette] Twitch search failed:', err);
    return [];
  }
}

export async function searchAllChannels(
  query: string,
  t: TranslateFn,
  onProgress?: (items: PaletteItem[]) => void,
): Promise<PaletteItem[]> {
  const q = query.trim();
  if (!q) return [];
  const enabled = suggestOn(currentSuggestOff()).filter((pv) => pv === 'twitch' || PROVIDER_WATCH[pv].search);
  const providers: ProviderId[] = enabled.length > 0 ? enabled : ['twitch'];
  const batches = new Map<ProviderId, SearchBatch>();
  try {
    await searchPlatforms(q, providers, (batch) => {
      batches.set(batch.provider, batch);
      onProgress?.(mergeSearchBatches(providers, batches).slice(0, 12).map((stream) => searchedStreamToItem(stream, t)));
    });
    return mergeSearchBatches(providers, batches).slice(0, 12).map((stream) => searchedStreamToItem(stream, t));
  } catch {
    return searchTwitchChannels(q, t);
  }
}

// ---------- Twitch category search -----------------------------------------

interface CategoryHit {
  id?: string;
  name?: string;
  box_art_url?: string;
}

/** Debounced category lookup. Each hit expands into TWO palette rows: one to
 *  browse the Home category page for that game, and one to open Drops with
 *  the game name pre-filled. Cap at 3 categories (so 6 rows max) to keep
 *  the section scannable when both streamers and categories return results. */
export async function searchTwitchCategories(query: string, t: TranslateFn): Promise<PaletteItem[]> {
  const q = query.trim();
  if (!q) return [];
  try {
    const raw = (await invoke('search_categories', { query: q, limit: 5 })) as unknown;
    const hits: CategoryHit[] = parseCategoryHits(raw);
    const items: PaletteItem[] = [];
    for (const hit of hits.slice(0, 3)) {
      const name = hit.name?.trim();
      if (!name) continue;
      const box = hit.box_art_url
        ? hit.box_art_url
            .replace('{width}', '104')
            .replace('{height}', '144')
            .replace(/-\d+x\d+(?=\.[a-z]+(?:\?|$))/i, '-104x144')
        : undefined;
      items.push(
        {
          id: `category.browse.${name}`,
          section: 'Categories',
          title: t('command-palette-sources-browse-category-title', { category: name }),
          subtitle: t('command-palette-sources-browse-category-subtitle'),
          icon: { kind: 'category', boxArtUrl: box },
          keywords: `category browse ${name.toLowerCase()}`,
          exactNames: [name],
          run: () => useAppStore.getState().navigateToCategoryByName(name),
        },
        {
          id: `category.drops.${name}`,
          section: 'Categories',
          title: t('command-palette-sources-view-drops-title', { category: name }),
          subtitle: t('command-palette-sources-view-drops-subtitle'),
          icon: { kind: 'category', boxArtUrl: box, badge: 'drops' },
          keywords: `category drops ${name.toLowerCase()} campaigns`,
          run: () => useAppStore.getState().openDropsWithSearch(name),
        },
      );
    }
    return items;
  } catch (err) {
    Logger.warn('[CommandPalette] Twitch category search failed:', err);
    return [];
  }
}

function parseCategoryHits(raw: unknown): CategoryHit[] {
  if (!raw || typeof raw !== 'object') return [];
  // Twitch Helix returns `{ data: [...], pagination: {...} }`. Our Rust
  // wrapper exposes the raw json, so unwrap conservatively in case the shape
  // changes (e.g. service starts returning just `data`).
  const maybe = raw as { data?: unknown };
  const data = Array.isArray(maybe.data) ? maybe.data : Array.isArray(raw as unknown[]) ? (raw as unknown[]) : [];
  return data.filter((d): d is CategoryHit => !!d && typeof d === 'object').map((d) => {
    const obj = d as Record<string, unknown>;
    return {
      id: typeof obj.id === 'string' ? obj.id : undefined,
      name: typeof obj.name === 'string' ? obj.name : undefined,
      box_art_url: typeof obj.box_art_url === 'string' ? obj.box_art_url : undefined,
    };
  });
}

// ---------- Twitch tag search (SN-298) -------------------------------------

/** One Tags row: opens the Tag page for `label`. `asked` is the text it
 *  answered, kept in its keywords so a tag Twitch matched with another
 *  spelling (an accent, a joined word) still scores for that text. */
function tagItem(label: string, asked: string, t: TranslateFn): PaletteItem {
  return {
    id: `tag.open.${label}`,
    section: 'Tags',
    title: t('command-palette-sources-streams-tagged-title', { tag: label }),
    subtitle: t('command-palette-sources-streams-tagged-subtitle'),
    icon: { kind: 'lucide', name: 'hash' },
    keywords: `tag tags ${label.toLowerCase()} ${asked.toLowerCase()}`,
    run: () => useAppStore.getState().openTagPage([label]),
  };
}

/** Debounced tag lookup through Rust (`search_stream_tags`, limit 3): one row
 *  per tag Twitch names, or Rust's typed offer when it names none. Rust never
 *  answers an error (a failed read is no labels with the offer kept); a broken
 *  call is no rows. */
export async function searchStreamTags(query: string, t: TranslateFn): Promise<PaletteItem[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  try {
    const answer = await invoke<TagSuggestions>('search_stream_tags', { query: q, limit: 3 });
    const labels = answer.labels.slice(0, 3);
    const shown = labels.length > 0 ? labels : answer.offer_typed ? [answer.offer_typed] : [];
    return shown.map((label) => tagItem(label, q, t));
  } catch (err) {
    Logger.warn('[CommandPalette] Twitch tag search failed:', err);
    return [];
  }
}

// ---------- Streamer enrichment (lazy about-data fetch) --------------------

/** Resolved ChannelAboutData (bio + socials + panels + follower count + game)
 *  keyed by twitch user_id. Persists for the life of the window/process — the
 *  data changes infrequently and re-fetching on every palette open would be
 *  wasteful. Stores the WHOLE payload, not just description, because the
 *  social-link rows for the current stream also pull from here. */
const ABOUT_CACHE_MAX = 48;
const ABOUT_FETCHED_MAX = 128;
const aboutCache = new Map<string, ChannelAboutData>();
/** Negative cache: ids we've asked about and got nothing useful back from.
 *  Distinguishes "asked, returned empty" from "not yet asked". */
const aboutFetched = new Set<string>();

/** Lazy-fetch the streamer's about-data the first time it's requested for a
 *  given user_id; bounded LRU so channel hopping never grows unboundedly. */
export async function enrichStreamerDescription(userId: string, login: string): Promise<string | null> {
  await ensureAboutFetched(userId, login);
  return aboutCache.get(userId)?.description?.trim() || null;
}

async function ensureAboutFetched(userId: string, login: string): Promise<void> {
  if (aboutCache.has(userId) || aboutFetched.has(userId)) return;
  if (aboutFetched.size >= ABOUT_FETCHED_MAX) {
    const oldest = aboutFetched.values().next().value;
    if (oldest !== undefined) aboutFetched.delete(oldest);
  }
  aboutFetched.add(userId);
  try {
    const payload = (await invoke('get_channel_about_data', { channelLogin: login })) as ChannelAboutData;
    if (payload) {
      aboutCache.delete(userId);
      while (aboutCache.size >= ABOUT_CACHE_MAX) {
        const oldest = aboutCache.keys().next().value;
        if (oldest === undefined) break;
        aboutCache.delete(oldest);
      }
      aboutCache.set(userId, payload);
    }
  } catch (err) {
    Logger.warn('[CommandPalette] get_channel_about_data failed:', err);
  }
}

/** Backwards-compatible accessor for the description-only case (still used by
 *  the active-row preview in CommandPalette.tsx). */
export function getCachedDescription(userId: string): string | undefined {
  return aboutCache.get(userId)?.description?.trim() || undefined;
}

export function getCachedAbout(userId: string): ChannelAboutData | undefined {
  return aboutCache.get(userId);
}

/** Eager warmup — called from CommandPalette.tsx when the currentStream
 *  changes so the social-link rows are ready before the user opens the
 *  palette. Safe to call repeatedly; the dedup is via `aboutFetched`. */
export function warmupAbout(userId: string, login: string): void {
  void ensureAboutFetched(userId, login);
}

// ---------- Matcher ---------------------------------------------------------

// The ranking itself lives in paletteRank.ts (pure, tested there).
export { scoreItem } from './paletteRank';

// ---------- Recent-commands persistence ------------------------------------

const RECENT_KEY = 'streamnook.commandPalette.recent.v1';
const RECENT_MAX = 6;

export function loadRecentCommandIds(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) return parsed.filter((x): x is string => typeof x === 'string').slice(0, RECENT_MAX);
    return [];
  } catch {
    return [];
  }
}

export function pushRecentCommand(id: string): void {
  try {
    const current = loadRecentCommandIds().filter((x) => x !== id);
    current.unshift(id);
    localStorage.setItem(RECENT_KEY, JSON.stringify(current.slice(0, RECENT_MAX)));
  } catch {
    return;
  }
}

export interface StoredRecentChannel {
  id: string;
  title: string;
  avatarUrl?: string;
  sevenTvId?: string | null;
  twitchUserId?: string;
  channelId?: string;
  provider: ProviderId;
  login: string;
  verified: boolean;
}

const RECENT_CHANNELS_KEY = 'streamnook.commandPalette.recentChannels.v1';

export function loadRecentChannels(): StoredRecentChannel[] {
  try {
    const raw = localStorage.getItem(RECENT_CHANNELS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (entry): entry is StoredRecentChannel =>
          !!entry &&
          typeof entry === 'object' &&
          typeof (entry as StoredRecentChannel).id === 'string' &&
          typeof (entry as StoredRecentChannel).login === 'string' &&
          typeof (entry as StoredRecentChannel).provider === 'string',
      )
      .slice(0, RECENT_MAX);
  } catch {
    return [];
  }
}

function storedRecentDedupeKey(c: StoredRecentChannel): string {
  return c.provider === 'twitch' && c.twitchUserId
    ? `channel:twitch:${c.twitchUserId}`
    : `channel:${makeKey(c.provider, c.login)}`;
}

export function pushRecentChannel(item: PaletteItem): void {
  if (!item.channel) return;
  try {
    const snap: StoredRecentChannel = {
      id: item.id,
      title: item.title,
      avatarUrl: item.avatarUrl,
      sevenTvId: item.sevenTvId,
      twitchUserId: item.channel.provider === 'twitch' ? item.twitchUserId : undefined,
      channelId: item.channel.provider === 'youtube' ? item.channel.channelId : undefined,
      provider: item.channel.provider,
      login: item.channel.login,
      verified: item.channel.provider === 'twitch' && item.channel.verified,
    };
    const nextKey = channelDedupeKey(item);
    const next = loadRecentChannels().filter(
      (c) => c.id !== snap.id && storedRecentDedupeKey(c) !== nextKey,
    );
    next.unshift(snap);
    localStorage.setItem(RECENT_CHANNELS_KEY, JSON.stringify(next.slice(0, RECENT_MAX)));
  } catch {
    return;
  }
}

export function recentChannelToItem(snap: StoredRecentChannel, t: TranslateFn): PaletteItem {
  const ytChannelId = snap.provider === 'youtube' ? snap.channelId : undefined;
  const minimalStream: TwitchStream = {
    id: snap.twitchUserId || ytChannelId || snap.login,
    user_id: snap.twitchUserId || ytChannelId || '',
    user_login: snap.login,
    user_name: snap.title,
    title: '',
    viewer_count: 0,
    game_name: '',
    thumbnail_url: '',
    started_at: '',
    profile_image_url: snap.avatarUrl,
    provider: snap.provider,
    is_live: false,
  };
  const channel: PaletteChannel = {
    login: snap.login,
    provider: snap.provider,
    live: false,
    viewers: 0,
    game: '',
    streamTitle: '',
    startedAt: '',
    verified: snap.provider === 'twitch' && snap.verified,
  };
  if (ytChannelId) {
    channel.channelId = ytChannelId;
  }
  return {
    id: snap.id,
    section: 'Streamers',
    title: snap.title,
    subtitle: t('command-palette-sources-offline'),
    avatarUrl: snap.avatarUrl,
    sevenTvId: snap.sevenTvId,
    initial: (snap.login || snap.title || '?').slice(0, 1).toUpperCase(),
    keywords: `${snap.login} ${snap.title} ${snap.provider}`.toLowerCase(),
    exactNames: [snap.login, snap.title],
    twitchUserId: snap.provider === 'twitch' ? snap.twitchUserId : undefined,
    channel,
    run: () => {
      if (snap.provider === 'twitch') {
        const store = useAppStore.getState();
        if (store.isHomeActive) store.toggleHome();
        return store.startOfflineChat(snap.login, minimalStream);
      }
      return useAppStore.getState().startStream(ytChannelId || snap.login, minimalStream);
    },
  };
}

const RESERVED_CHANNEL_SEGMENTS = new Set([
  'videos',
  'directory',
  'clip',
  'clips',
  'categories',
  'moderator',
  'popout',
  'settings',
  'downloads',
  'jobs',
  'p',
  'u',
  'search',
]);

export function directChannelUrlItem(rawQuery: string, t: TranslateFn): PaletteItem | null {
  const q = rawQuery.trim();
  if (!q) return null;
  const fromChannel = parseChannelInput(q);
  const parsed =
    fromChannel ??
    (() => {
      const tt = parseTikTokLink(q);
      return tt ? ({ provider: 'tiktok' as const, channel: tt }) : null;
    })();
  if (!parsed) return null;
  if (RESERVED_CHANNEL_SEGMENTS.has(parsed.channel.toLowerCase())) return null;

  const { provider, channel } = parsed;
  const label = PROVIDERS[provider].label;
  return {
    id: `direct.${makeKey(provider, channel)}`,
    section: 'Streamers',
    title: t('command-palette-sources-open-direct', { channel, platform: label }),
    subtitle: q,
    keywords: `${provider} ${channel} ${q}`.toLowerCase(),
    exactNames: [q],
    icon: { kind: 'provider', provider },
    run: async () => {
      let resolved = channel;
      try {
        if (provider === 'youtube') {
          resolved = await resolveYouTubeIdentifier(channel);
        } else if (provider === 'kick') {
          resolved = await resolveKickSlug(channel);
        }
      } catch (err) {
        useAppStore.getState().addToast(lookupError(err, label, translate), 'error');
        return;
      }
      const minimalStream: TwitchStream = {
        id: resolved,
        user_id: provider === 'youtube' && isYouTubeChannelId(resolved) ? resolved : '',
        user_login: resolved,
        user_name: resolved,
        title: '',
        viewer_count: 0,
        game_name: '',
        thumbnail_url: '',
        started_at: '',
        provider,
      };
      await useAppStore.getState().startStream(resolved, minimalStream);
    },
  };
}

