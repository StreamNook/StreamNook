// The bindable-command registry: the single source of truth for every
// keyboard-driven action. Consumed by the dispatcher, the command palette
// (shortcut hints), and the Keybindings settings tab.

import { useAppStore } from '../stores/AppStore';
import { usemultiNookStore } from '../stores/multiNookStore';
import { useStreamQueueStore } from '../stores/streamQueueStore';
import { chatKey, dockView, setDockPanelOpen, showDockedChat, useChatDockStore } from '../stores/chatDockStore';
import { streamProvider } from '../utils/streamProvider';
import { WATCHABLE_PROVIDERS, type ProviderId } from '../types/providers';
import { getPlayerControls, isPlayerControllable } from './playerControls';
import { getChatModController } from './chatModController';
import { getChatSearchController } from './chatSearchController';
import { getGlobalChatSearchController } from './globalChatSearchController';
import { getPaneFocusController } from './paneFocusController';
import { IS_MAC } from '../utils/platform';
import { exitPlayerFullscreen } from '../utils/windowFullscreen';
import { escapeHasOwner } from './escapeOwner';
import type { BindableCommand } from './types';
import { t as translate, type TranslateFn } from '../i18n';

const app = () => useAppStore.getState();

const watching = (): boolean => {
  const s = app();
  return !!s.currentStream && (s.currentMediaType === 'live' || s.currentMediaType === 'video');
};

const pc = () => getPlayerControls();
const mod = () => getChatModController();
const canModerate = (): boolean => !!mod()?.isModerator();
const modFocused = (): boolean => {
  const c = mod();
  return !!c && c.isModerator() && c.hasFocus();
};

const startRelativeFollow = (dir: 1 | -1): void => {
  const s = app();
  const list = s.followedStreams;
  if (!list || list.length === 0) {
    s.addToast(translate('commands-no-live-followed'), 'warning');
    return;
  }
  const cur = s.currentStream;
  const curIdx = cur
    ? list.findIndex(
        (f) =>
          (!!cur.user_id && f.user_id === cur.user_id) ||
          (!!cur.user_login && f.user_login?.toLowerCase() === cur.user_login.toLowerCase()),
      )
    : -1;
  const nextIdx =
    curIdx === -1 ? (dir === 1 ? 0 : list.length - 1) : (curIdx + dir + list.length) % list.length;
  const target = list[nextIdx];
  if (target) void s.startStream(target.user_login, target);
};

/** Step the app to the next platform context, wrapping back to the unified
 *  view. No toast: the title-bar seam wipes to the new colour and the anchor
 *  renames itself, which is the feedback. */
const cyclePlatform = (): void => {
  const s = app();
  const order: (ProviderId | 'all')[] = ['all', ...WATCHABLE_PROVIDERS];
  const idx = order.indexOf(s.activePlatform);
  s.setActivePlatform(order[(idx + 1) % order.length]);
};

let cache: BindableCommand[] | null = null;

// UI plugins (src/plugins-ui/) contribute bindable commands at load and lose
// them at unload. They dispatch, list in the Keybindings settings, and accept
// user rebinds exactly like built-ins; overrides persist under the command id,
// so a plugin reusing a historical id keeps existing user rebinds working.

const pluginCommands: { pluginId: string; command: BindableCommand }[] = [];

export function registerPluginCommand(pluginId: string, command: BindableCommand): void {
  if (getBindableCommands().some((c) => c.id === command.id)) {
    unregisterPluginCommand(pluginId, command.id);
    if (getBindableCommands().some((c) => c.id === command.id)) return; // built-in owns the id
  }
  pluginCommands.push({ pluginId, command });
}

function unregisterPluginCommand(pluginId: string, commandId: string): void {
  for (let i = pluginCommands.length - 1; i >= 0; i--) {
    if (pluginCommands[i].pluginId === pluginId && pluginCommands[i].command.id === commandId) {
      pluginCommands.splice(i, 1);
    }
  }
}

export function unregisterPluginCommands(pluginId: string): void {
  for (let i = pluginCommands.length - 1; i >= 0; i--) {
    if (pluginCommands[i].pluginId === pluginId) pluginCommands.splice(i, 1);
  }
}

/** All bindable commands. Built-ins are cached (their definitions are static;
 *  handlers read live state at call time); plugin commands are appended live. */
export function getBindableCommands(): BindableCommand[] {
  if (!cache) cache = build();
  return pluginCommands.length === 0
    ? cache
    : [...cache, ...pluginCommands.map((p) => p.command)];
}

export function getBindableCommand(id: string): BindableCommand | undefined {
  return getBindableCommands().find((c) => c.id === id);
}

export function commandLabel(cmd: BindableCommand, t: TranslateFn): string {
  return t.or(cmd.label, cmd.label);
}

export function commandDescription(cmd: BindableCommand, t: TranslateFn): string | undefined {
  return cmd.description ? t.or(cmd.description, cmd.description) : undefined;
}

function build(): BindableCommand[] {
  return [
    {
      id: 'app.commandPalette',
      label: 'commands-open-command-palette',
      description: 'commands-open-command-palette-desc',
      category: 'Application',
      context: 'global',
      defaultBindings: ['Ctrl+K'],
      keywords: 'command palette search quick switcher',
      reserved: true, // owned by useCommandPaletteHotkey
    },
    {
      id: 'qa.openSettings',
      label: 'commands-open-settings',
      category: 'Application',
      context: 'global',
      defaultBindings: ['Ctrl+,'],
      keywords: 'settings preferences options',
      run: () => app().openSettings(),
    },
    {
      id: 'app.keybindings',
      label: 'commands-show-shortcuts',
      description: 'commands-show-shortcuts-desc',
      category: 'Application',
      context: 'global',
      defaultBindings: ['Shift+/'],
      keywords: 'help shortcuts hotkeys keybindings question mark cheat sheet',
      run: () => app().openSettings('Keybindings'),
    },
    {
      id: 'window.toggleFullscreen',
      label: 'commands-theater-mode',
      description: IS_MAC
        ? 'commands-theater-mode-desc-mac'
        : 'commands-theater-mode-desc',
      category: 'Application',
      context: 'global',
      // F11 is taken on macOS: the system binds it to Show Desktop / Mission
      // Control, so ours would fight the OS for it. Ctrl+Cmd+F is the platform
      // convention for full screen. `Meta` is this registry's canonical name for
      // Cmd (see chord.ts), and modifier order is Ctrl, Alt, Shift, Meta.
      defaultBindings: IS_MAC ? ['Ctrl+Meta+F'] : ['F11'],
      keywords: 'theater theatre mode fullscreen full screen borderless taskbar immersive window maximize cinema f11',
      // In the player's own full screen the window is full screen through the
      // player, so leave through the player and the two stay in step.
      run: () => (app().isPlayerFullscreen ? exitPlayerFullscreen() : app().toggleWindowFullscreen()),
    },
    {
      id: 'window.toggleKeepOnTop',
      label: 'commands-keep-compact-on-top',
      description: 'commands-keep-compact-on-top-desc',
      category: 'Application',
      context: 'global',
      defaultBindings: ['Ctrl+Shift+A'],
      keywords: 'always on top pin float above stay in front behind browser buried cover overlay compact mini player',
      isAvailable: () => app().isTheaterMode,
      run: () => app().toggleKeepOnTop(),
    },

    {
      id: 'qa.goHome',
      label: 'commands-go-home',
      category: 'Navigation',
      context: 'global',
      defaultBindings: ['Alt+Home'],
      keywords: 'home following recommended browse',
      run: () => {
        const s = app();
        if (!s.isHomeActive) s.toggleHome();
      },
    },
    {
      id: 'qa.openDrops',
      label: 'commands-open-drops',
      category: 'Navigation',
      context: 'global',
      defaultBindings: ['Ctrl+Shift+D'],
      keywords: 'drops campaigns rewards automation',
      run: () => app().setShowDropsOverlay(true),
    },
    {
      id: 'qa.openBadges',
      label: 'commands-open-badges',
      category: 'Navigation',
      context: 'global',
      defaultBindings: ['Ctrl+Shift+B'],
      keywords: 'badges paints cosmetics catalog',
      run: () => app().setShowBadgesOverlay(true),
    },
    {
      id: 'qa.openWhispers',
      label: 'commands-open-whispers',
      category: 'Navigation',
      context: 'global',
      defaultBindings: ['Ctrl+Shift+W'],
      keywords: 'whispers dms direct messages inbox',
      run: () => app().setShowWhispersOverlay(true),
    },
    {
      id: 'qa.openStreamQueue',
      label: 'commands-open-stream-queue',
      category: 'Navigation',
      context: 'global',
      defaultBindings: [],
      keywords: 'stream queue up next playlist auto advance',
      run: () => useStreamQueueStore.getState().setOpen(true),
    },
    {
      id: 'qa.playNextInQueue',
      label: 'commands-play-next-in-queue',
      category: 'Navigation',
      context: 'global',
      defaultBindings: [],
      keywords: 'stream queue play next advance skip up next',
      run: () => {
        const q = useStreamQueueStore.getState();
        if (q.items.length === 0) {
          app().addToast(translate('commands-stream-queue-empty'), 'info');
          return;
        }
        void q.playNext();
      },
    },
    {
      id: 'qa.clearStreamQueue',
      label: 'commands-clear-stream-queue',
      category: 'Navigation',
      context: 'global',
      defaultBindings: [],
      keywords: 'stream queue clear empty remove all',
      run: () => {
        const q = useStreamQueueStore.getState();
        if (q.items.length === 0) {
          app().addToast(translate('commands-stream-queue-already-empty'), 'info');
          return;
        }
        void q.clear();
        app().addToast(translate('commands-stream-queue-cleared'), 'info');
      },
    },
    {
      id: 'qa.refreshFollows',
      label: 'commands-refresh-followed',
      category: 'Navigation',
      context: 'global',
      defaultBindings: ['Ctrl+Alt+R'],
      keywords: 'refresh reload follows following list',
      run: () => app().loadFollowedStreams(),
    },
    {
      id: 'nav.nextStream',
      label: 'commands-next-followed-stream',
      description: 'commands-next-followed-stream-desc',
      category: 'Navigation',
      context: 'global',
      defaultBindings: ['Alt+N'],
      keywords: 'next followed channel switch surf cycle',
      isAvailable: () => (app().followedStreams?.length ?? 0) > 0,
      run: () => startRelativeFollow(1),
    },
    {
      id: 'nav.prevStream',
      label: 'commands-prev-followed-stream',
      description: 'commands-prev-followed-stream-desc',
      category: 'Navigation',
      context: 'global',
      defaultBindings: ['Alt+P'],
      keywords: 'previous prev followed channel switch surf cycle',
      isAvailable: () => (app().followedStreams?.length ?? 0) > 0,
      run: () => startRelativeFollow(-1),
    },
    {
      id: 'nav.cyclePlatform',
      label: 'commands-next-platform',
      description: 'commands-next-platform-desc',
      category: 'Navigation',
      context: 'global',
      defaultBindings: ['Alt+S'],
      keywords: 'platform provider twitch kick youtube switch scope cycle service',
      // Hidden on a Twitch-only build, same rule the seam itself follows.
      isAvailable: () => WATCHABLE_PROVIDERS.length > 1,
      run: () => cyclePlatform(),
    },

    {
      id: 'player.playPause',
      label: 'commands-play-pause',
      category: 'Player',
      context: 'player',
      defaultBindings: ['Space', 'K'],
      keywords: 'play pause resume',
      isAvailable: isPlayerControllable,
      run: () => pc()?.togglePlay(),
    },
    {
      id: 'player.mute',
      label: 'commands-mute-unmute',
      category: 'Player',
      context: 'player',
      defaultBindings: ['M'],
      keywords: 'mute unmute audio sound',
      isAvailable: isPlayerControllable,
      run: () => pc()?.toggleMute(),
    },
    {
      id: 'player.fullscreen',
      label: 'commands-full-screen',
      description: 'commands-full-screen-desc',
      category: 'Player',
      context: 'player',
      defaultBindings: ['F'],
      keywords: 'fullscreen full screen video player',
      isAvailable: isPlayerControllable,
      run: () => pc()?.toggleFullscreen(),
    },
    {
      id: 'player.fullscreenChat',
      label: 'commands-full-screen-chat',
      description: 'commands-full-screen-chat-desc',
      category: 'Player',
      // Global rather than player, like Esc below: a MultiNook tile's full
      // screen has no single player behind the player context.
      context: 'global',
      defaultBindings: ['C'],
      keywords: 'chat full screen fullscreen overlay show hide column',
      // App.tsx marks the page while the player is full screen and there is a
      // chat to bring up (the same mark that shows the chat button).
      isAvailable: () => app().isPlayerFullscreen && document.documentElement.hasAttribute('data-fs-chat-available'),
      run: () => app().toggleFsChat(),
    },
    {
      id: 'player.exitFullscreen',
      label: 'commands-exit-full-screen',
      description: 'commands-exit-full-screen-desc',
      category: 'Player',
      // Global rather than player: a MultiNook tile's full screen has no
      // single player behind the player context, and Esc has to leave it too.
      context: 'global',
      defaultBindings: ['Esc'],
      keywords: 'escape exit leave fullscreen full screen',
      // Plyr's own Esc goes with its keyboard handling, which StreamNook turns
      // off (it owns the player keys). Deferred, so whatever else is open and
      // answers Esc (a menu, a popover, a dialog) gets the press first.
      deferred: true,
      isAvailable: () => app().isPlayerFullscreen && !escapeHasOwner(),
      run: () => exitPlayerFullscreen(),
    },
    {
      id: 'cs.toggleTheatre',
      label: 'commands-compact-view',
      description: 'commands-compact-view-desc',
      category: 'Player',
      context: 'player',
      defaultBindings: ['T'],
      keywords: 'compact view mini small player shrink window hide chat sidebar',
      isAvailable: watching,
      run: () => app().toggleTheaterMode(),
    },
    {
      id: 'cs.createClip',
      label: 'commands-create-clip',
      description: 'commands-create-clip-desc',
      category: 'Player',
      context: 'player',
      defaultBindings: ['Alt+X'],
      keywords: 'clip create capture moment highlight save vod',
      isAvailable: () => {
        const s = app();
        if (s.currentMediaType === 'live') return true;
        // A VOD loaded directly, or auto-loaded into the offline-chat space.
        return !!s.originalMediaUrl && /\/videos\/\d+/.test(s.originalMediaUrl);
      },
      run: () => app().createClip(),
    },
    {
      id: 'player.volumeUp',
      label: 'commands-volume-up',
      category: 'Player',
      context: 'player',
      defaultBindings: ['↑'],
      keywords: 'volume up louder increase',
      isAvailable: isPlayerControllable,
      repeatable: true,
      run: () => pc()?.volumeUp(),
    },
    {
      id: 'player.volumeDown',
      label: 'commands-volume-down',
      category: 'Player',
      context: 'player',
      defaultBindings: ['↓'],
      keywords: 'volume down quieter decrease',
      isAvailable: isPlayerControllable,
      repeatable: true,
      run: () => pc()?.volumeDown(),
    },
    {
      id: 'player.seekForward',
      label: 'commands-seek-forward',
      category: 'Player',
      context: 'player',
      defaultBindings: ['→'],
      keywords: 'seek forward skip ahead fast',
      isAvailable: isPlayerControllable,
      repeatable: true,
      run: () => pc()?.seekForward(),
    },
    {
      id: 'player.seekBackward',
      label: 'commands-seek-backward',
      category: 'Player',
      context: 'player',
      defaultBindings: ['←'],
      keywords: 'seek backward rewind back',
      isAvailable: isPlayerControllable,
      repeatable: true,
      run: () => pc()?.seekBackward(),
    },
    {
      id: 'player.pip',
      label: 'commands-pip',
      category: 'Player',
      context: 'player',
      defaultBindings: ['P'],
      keywords: 'pip picture in picture mini player',
      isAvailable: isPlayerControllable,
      run: () => pc()?.togglePip(),
    },
    {
      id: 'player.speedUp',
      label: 'commands-speed-up',
      category: 'Player',
      context: 'player',
      defaultBindings: ['Shift+.'],
      keywords: 'speed faster playback rate',
      isAvailable: isPlayerControllable,
      run: () => pc()?.speedUp(),
    },
    {
      id: 'player.speedDown',
      label: 'commands-speed-down',
      category: 'Player',
      context: 'player',
      defaultBindings: ['Shift+,'],
      keywords: 'speed slower playback rate',
      isAvailable: isPlayerControllable,
      run: () => pc()?.speedDown(),
    },
    {
      id: 'cs.restartStream',
      label: 'commands-restart-stream',
      category: 'Player',
      context: 'player',
      defaultBindings: ['R'],
      keywords: 'restart refresh reload stream',
      isAvailable: watching,
      run: () => app().restartStream(),
    },
    {
      id: 'player.goLive',
      label: 'commands-jump-to-live',
      category: 'Player',
      context: 'player',
      defaultBindings: ['L'],
      keywords: 'live edge catch up latest jump',
      isAvailable: () => isPlayerControllable() && app().currentMediaType === 'live',
      run: () => pc()?.goLive(),
    },
    {
      id: 'cs.stopStream',
      label: 'commands-stop-stream',
      category: 'Player',
      context: 'player',
      defaultBindings: ['Shift+Q'],
      keywords: 'stop close exit stream leave',
      isAvailable: watching,
      run: () => app().exitStream(),
    },

    // Only active for moderators/broadcasters of the watched channel. Focus a
    // message with J/K, then act on it. Action keys require a focused message.
    {
      id: 'mod.focusNewer',
      label: 'commands-mod-focus-newer',
      description: 'commands-mod-focus-newer-desc',
      category: 'Moderation',
      context: 'chatPane',
      defaultBindings: ['J'],
      keywords: 'moderate focus next newer down message',
      isAvailable: canModerate,
      run: () => mod()?.focusNewer(),
    },
    {
      id: 'mod.focusOlder',
      label: 'commands-mod-focus-older',
      description: 'commands-mod-focus-older-desc',
      category: 'Moderation',
      context: 'chatPane',
      defaultBindings: ['K'],
      keywords: 'moderate focus previous older up message',
      isAvailable: canModerate,
      run: () => mod()?.focusOlder(),
    },
    {
      id: 'mod.clearFocus',
      label: 'commands-mod-clear-focus',
      category: 'Moderation',
      context: 'chatPane',
      defaultBindings: ['Esc'],
      keywords: 'moderate clear stop focus escape',
      isAvailable: modFocused,
      run: () => mod()?.clearFocus(),
    },
    {
      id: 'mod.userCard',
      label: 'commands-mod-user-card',
      category: 'Moderation',
      context: 'chatPane',
      defaultBindings: ['U'],
      keywords: 'moderate user card profile open',
      isAvailable: modFocused,
      run: () => mod()?.openUserCard(),
    },
    {
      id: 'mod.delete',
      label: 'commands-mod-delete',
      category: 'Moderation',
      context: 'chatPane',
      defaultBindings: ['Delete'],
      keywords: 'moderate delete remove message',
      isAvailable: modFocused,
      run: () => mod()?.deleteFocused(),
    },
    {
      id: 'mod.timeout1s',
      label: 'commands-mod-timeout-1s',
      category: 'Moderation',
      context: 'chatPane',
      defaultBindings: ['1'],
      keywords: 'moderate timeout purge 1 second',
      isAvailable: modFocused,
      run: () => mod()?.timeoutFocused(1),
    },
    {
      id: 'mod.timeout10m',
      label: 'commands-mod-timeout-10m',
      category: 'Moderation',
      context: 'chatPane',
      defaultBindings: ['2'],
      keywords: 'moderate timeout 10 minutes',
      isAvailable: modFocused,
      run: () => mod()?.timeoutFocused(600),
    },
    {
      id: 'mod.timeout1h',
      label: 'commands-mod-timeout-1h',
      category: 'Moderation',
      context: 'chatPane',
      defaultBindings: ['3'],
      keywords: 'moderate timeout 1 hour',
      isAvailable: modFocused,
      run: () => mod()?.timeoutFocused(3600),
    },
    {
      id: 'mod.ban',
      label: 'commands-mod-ban',
      category: 'Moderation',
      context: 'chatPane',
      defaultBindings: ['B'],
      keywords: 'moderate ban permanent',
      isAvailable: modFocused,
      run: () => mod()?.banFocused(),
    },
    {
      id: 'mod.unban',
      label: 'commands-mod-unban',
      category: 'Moderation',
      context: 'chatPane',
      defaultBindings: ['A'],
      keywords: 'moderate unban allow approve',
      isAvailable: modFocused,
      run: () => mod()?.unbanFocused(),
    },

    // Ctrl+F opens the in-pane search bar over the Rust-owned history ring.
    // Targets the hovered pane, else the main-window chat.
    {
      id: 'chat.search',
      label: 'commands-chat-search',
      description: 'commands-chat-search-desc',
      category: 'Chat',
      context: 'global',
      defaultBindings: ['Ctrl+F'],
      keywords: 'search find chat messages ctrl f',
      isAvailable: () => getChatSearchController() !== null,
      run: () => getChatSearchController()?.openSearch(),
    },
    {
      id: 'chat.searchAll',
      label: 'commands-chat-search-all',
      description: 'commands-chat-search-all-desc',
      category: 'Chat',
      context: 'global',
      defaultBindings: ['Ctrl+Shift+F'],
      keywords: 'search all open chats global find messages ctrl shift f',
      isAvailable: () => getGlobalChatSearchController() !== null,
      run: () => getGlobalChatSearchController()?.open(),
    },

    // Custom splits only: cycle keyboard focus (mod keys, tab clicks) between
    // panes. Ctrl+Alt chords, never Alt+Arrow (WebView2 back/forward).
    {
      id: 'multiView.focusNextPane',
      label: 'commands-focus-next-pane',
      description: 'commands-focus-next-pane-desc',
      category: 'Multi-view',
      context: 'global',
      defaultBindings: ['Ctrl+Alt+ArrowRight'],
      keywords: 'pane split focus next right multichat',
      isAvailable: () => getPaneFocusController()?.isAvailable() === true,
      run: () => getPaneFocusController()?.focusNext(),
    },
    {
      id: 'multiView.focusPrevPane',
      label: 'commands-focus-prev-pane',
      description: 'commands-focus-prev-pane-desc',
      category: 'Multi-view',
      context: 'global',
      defaultBindings: ['Ctrl+Alt+ArrowLeft'],
      keywords: 'pane split focus previous left multichat',
      isAvailable: () => getPaneFocusController()?.isAvailable() === true,
      run: () => getPaneFocusController()?.focusPrev(),
    },

    // A click-through overlay cannot be clicked, so the main window flips it
    // back. Sent to every overlay window; each toggles its own state.
    {
      id: 'overlay.toggleClickThrough',
      label: 'commands-overlay-click-through',
      description: 'commands-overlay-click-through-desc',
      category: 'Chat',
      context: 'global',
      defaultBindings: ['Ctrl+Alt+N'],
      keywords: 'overlay click through transparent floating chat window',
      run: () => {
        void import('@tauri-apps/api/event').then(({ emit }) => emit('chat-overlay-toggle-interactive', null));
      },
    },

    // The chats docked beside the stream: open the list, or step through the
    // watched stream's chat and every docked chat in the list's order.
    {
      id: 'chat.toggleDockList',
      label: 'commands-chat-toggle-dock-list',
      description: 'commands-chat-toggle-dock-list-desc',
      category: 'Chat',
      context: 'global',
      defaultBindings: ['Ctrl+Alt+P'],
      keywords: 'dock docked chats list switch chat tabs multiple',
      isAvailable: () => !usemultiNookStore.getState().isMultiNookActive,
      run: () => setDockPanelOpen(!useChatDockStore.getState().panelOpen),
    },
    {
      id: 'chat.nextDockedChat',
      label: 'commands-chat-next-docked',
      description: 'commands-chat-next-docked-desc',
      category: 'Chat',
      context: 'global',
      defaultBindings: ['Ctrl+Alt+ArrowDown'],
      keywords: 'dock docked chat next cycle switch',
      isAvailable: () => dockCycle(1) !== undefined,
      run: () => {
        const next = dockCycle(1);
        if (next !== undefined) void showDockedChat(next);
      },
    },
    {
      id: 'chat.prevDockedChat',
      label: 'commands-chat-prev-docked',
      description: 'commands-chat-prev-docked-desc',
      category: 'Chat',
      context: 'global',
      defaultBindings: ['Ctrl+Alt+ArrowUp'],
      keywords: 'dock docked chat previous cycle switch',
      isAvailable: () => dockCycle(-1) !== undefined,
      run: () => {
        const prev = dockCycle(-1);
        if (prev !== undefined) void showDockedChat(prev);
      },
    },

    // Shown for discoverability; the key is owned by the listed component, so
    // the engine never dispatches it and it cannot be rebound here (yet).
    {
      id: 'chat.send',
      label: 'commands-chat-send',
      category: 'Chat',
      context: 'chatInput',
      defaultBindings: ['Enter'],
      keywords: 'send chat message',
      reserved: true,
    },
    {
      id: 'chat.sendKeep',
      label: 'commands-chat-send-keep',
      category: 'Chat',
      context: 'chatInput',
      defaultBindings: ['Ctrl+Enter'],
      keywords: 'send keep quick send',
      reserved: true,
    },
    {
      id: 'chat.newline',
      label: 'commands-chat-newline',
      category: 'Chat',
      context: 'chatInput',
      defaultBindings: ['Shift+Enter'],
      keywords: 'newline multiline line break',
      reserved: true,
    },
    {
      id: 'chat.autocomplete',
      label: 'commands-chat-autocomplete',
      category: 'Chat',
      context: 'chatInput',
      defaultBindings: ['Tab'],
      keywords: 'tab complete emote autocomplete mention',
      reserved: true,
    },
    {
      id: 'mc.newTab',
      label: 'commands-mc-new-tab',
      category: 'Multi-view',
      context: 'multiView',
      defaultBindings: ['Ctrl+T'],
      keywords: 'multichat new tab add channel',
      reserved: true,
    },
    {
      id: 'mc.closeTab',
      label: 'commands-mc-close-tab',
      category: 'Multi-view',
      context: 'multiView',
      defaultBindings: ['Ctrl+W'],
      keywords: 'multichat close tab',
      reserved: true,
    },
    {
      id: 'mc.nextTab',
      label: 'commands-mc-next-tab',
      category: 'Multi-view',
      context: 'multiView',
      defaultBindings: ['Ctrl+Tab'],
      keywords: 'multichat next tab cycle',
      reserved: true,
    },
    {
      id: 'mc.prevTab',
      label: 'commands-mc-prev-tab',
      category: 'Multi-view',
      context: 'multiView',
      defaultBindings: ['Ctrl+Shift+Tab'],
      keywords: 'multichat previous tab cycle',
      reserved: true,
    },
    {
      id: 'mc.jumpTab',
      label: 'commands-mc-jump-tab',
      category: 'Multi-view',
      context: 'multiView',
      defaultBindings: ['Ctrl+1'],
      keywords: 'multichat jump tab number index',
      reserved: true,
    },
  ];
}

/**
 * The chat `step` places along from the one on screen, in the chat list's
 * order (the watched stream's chat, then the docked chats), as the key
 * `showDockedChat` takes (null = the watched stream's). Undefined when there
 * is nothing to step to.
 */
function dockCycle(step: 1 | -1): string | null | undefined {
  const { chats, active } = useChatDockStore.getState();
  const stream = useAppStore.getState().currentStream;
  const live = stream ? { provider: streamProvider(stream), login: stream.user_login } : null;
  const view = dockView(chats, active, live, usemultiNookStore.getState().isMultiNookActive);
  if (!view.held) return undefined;
  const order: (string | null)[] = [...(live ? [null] : []), ...view.others.map(chatKey)];
  if (order.length < 2) return undefined;
  const here = view.shown ? chatKey(view.shown) : null;
  const i = Math.max(0, order.indexOf(here));
  return order[(i + step + order.length) % order.length];
}
