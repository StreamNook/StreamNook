import type { SettingsPageId } from '../components/settings/settingsTree';

/**
 * Memoized dynamic-import prefetchers for lazy overlays and Settings tabs.
 *
 * Each loader caches its promise so repeated hovers/idle passes are no-ops,
 * and failed loads clear their cache entry so a later retry can succeed.
 */
function once<T>(loader: () => Promise<T>): () => Promise<T> {
  let pending: Promise<T> | null = null;
  return () => {
    if (!pending) {
      pending = loader().catch((err) => {
        pending = null;
        throw err;
      });
    }
    return pending;
  };
}

export const overlayLoaders = {
  settings: once(() => import('../components/SettingsDialog')),
  settingsPlayer: once(() => import('../components/settings/PlayerSettings')),
  commandPalette: once(() => import('../components/CommandPalette')),
  drops: once(() => import('../components/DropsOverlay')),
  marketplace: once(() => import('../components/MarketplaceOverlay')),
  badges: once(() => import('../components/BadgesOverlay')),
  badgeDetail: once(() => import('../components/BadgeDetailOverlay')),
  emoteSets: once(() => import('../components/EmoteSetsOverlay')),
  ownProfile: once(() => import('../components/profile/OwnProfilePreview')),
  changelog: once(() => import('../components/ChangelogOverlay')),
  songsPanel: once(() => import('../components/songs/SongsPanel')),
} as const;

export type OverlayPrefetchKey = keyof typeof overlayLoaders;

export function prefetchOverlay(key: OverlayPrefetchKey): void {
  void overlayLoaders[key]().catch(() => {});
}

export const settingsPanelLoaders = {
  Interface: once(() => import('../components/settings/InterfaceSettings')),
  Player: overlayLoaders.settingsPlayer,
  Chat: once(() => import('../components/settings/ChatSettings')),
  Moderation: once(() => import('../components/settings/ModerationSettings')),
  Overlay: once(() => import('../components/settings/OverlaySettings')),
  Theme: once(() => import('../components/settings/ThemeSettings')),
  Integrations: once(() => import('../components/settings/IntegrationsSettings')),
  Notifications: once(() => import('../components/settings/NotificationsSettings')),
  Automations: once(() => import('../components/settings/AutomationsSettings')),
  Support: once(() => import('../components/settings/SupportSettings')),
  Shortcuts: once(() => import('../components/settings/ShortcutsSettings')),
  Storage: once(() => import('../components/settings/StorageSettings')),
  Profile: once(() => import('../components/settings/ProfileSettings')),
  Search: once(() => import('../components/settings/SettingsSearchResults')),
} as const;

export type SettingsPanelKey = keyof typeof settingsPanelLoaders;

export function settingsPageToPanelKey(page: SettingsPageId): SettingsPanelKey {
  if (page.startsWith('Chat:')) return 'Chat';
  return page as SettingsPanelKey;
}

export function prefetchSettingsPage(page: SettingsPageId): void {
  const key = settingsPageToPanelKey(page);
  void settingsPanelLoaders[key]().catch(() => {});
}

export function prefetchSettingsSearch(): void {
  void settingsPanelLoaders.Search().catch(() => {});
}

/**
 * Runs a list of tasks one-by-one during browser idle periods so chunk
 * warming never competes with animations or live playback. Returns a cancel
 * callback for React effect cleanups.
 */
export function runIdleQueue(tasks: ReadonlyArray<() => void>, gapMs = 120): () => void {
  let cancelled = false;
  let index = 0;
  let timeoutId: number | null = null;
  let idleId: number | null = null;

  const win = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    cancelIdleCallback?: (id: number) => void;
  };

  const scheduleNext = () => {
    if (cancelled || index >= tasks.length) return;
    const run = () => {
      idleId = null;
      timeoutId = null;
      if (cancelled || index >= tasks.length) return;
      const fn = tasks[index++];
      try {
        fn();
      } catch {
        // Ignore prefetch failures; actual React.lazy render handles errors.
      }
      if (!cancelled && index < tasks.length) {
        timeoutId = window.setTimeout(scheduleNext, gapMs);
      }
    };

    if (typeof win.requestIdleCallback === 'function') {
      idleId = win.requestIdleCallback(run, { timeout: 1500 });
    } else {
      timeoutId = window.setTimeout(run, gapMs);
    }
  };

  scheduleNext();

  return () => {
    cancelled = true;
    if (timeoutId !== null) window.clearTimeout(timeoutId);
    if (idleId !== null && typeof win.cancelIdleCallback === 'function') {
      win.cancelIdleCallback(idleId);
    }
  };
}

/** Warm the frequently opened overlay chunks on idle after boot settles. */
export function prefetchCommonOverlaysOnIdle(): () => void {
  const order: OverlayPrefetchKey[] = [
    'settings',
    'settingsPlayer',
    'commandPalette',
    'badges',
    'drops',
    'marketplace',
    'emoteSets',
    'badgeDetail',
    'ownProfile',
  ];
  return runIdleQueue(order.map((k) => () => prefetchOverlay(k)), 180);
}

/** Warm Settings tab chunks one-by-one while the Settings dialog is open. */
export function prefetchSettingsPanelsOnIdle(): () => void {
  const order: SettingsPanelKey[] = [
    'Player',
    'Interface',
    'Theme',
    'Chat',
    'Profile',
    'Notifications',
    'Shortcuts',
    'Integrations',
    'Moderation',
    'Automations',
    'Storage',
    'Overlay',
    'Support',
    'Search',
  ];
  return runIdleQueue(order.map((k) => () => void settingsPanelLoaders[k]().catch(() => {})), 90);
}
