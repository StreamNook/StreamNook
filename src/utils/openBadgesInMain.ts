// Routes badge-overlay and profile opens from popouts to the main window. Each WebView has its
// own AppStore, so opening the overlay from a popout would flip the popout's own state; popouts
// emit a Tauri event instead. Main-window listeners live in `utils/multichatTrayBridge.ts`.

import { useAppStore } from '../stores/AppStore';
import { t as translate } from '../i18n';
import { Logger } from './logger';

export const POPOUT_HASH_PREFIXES = [
  '#/multichat',
  '#/profile',
  '#/emote-palette',
  '#/chat-overlay',
  '#/nook-popout',
] as const;

export function isPopoutWindow(hash?: string): boolean {
  const current = hash ?? (typeof window !== 'undefined' ? window.location.hash : '');
  return POPOUT_HASH_PREFIXES.some((prefix) => current.startsWith(prefix));
}

async function emitToMain(eventName: string, payload?: unknown): Promise<void> {
  try {
    // Going live may have closed the main window; ensure it's back + listening
    // before emitting (a fast show+focus if it was only hidden/already open).
    const { ensureMainAndEmit } = await import('./ensureMainWindow');
    Logger.debug(`[openBadgesInMain] emitting ${eventName}`, payload);
    await ensureMainAndEmit(eventName, payload ?? {});
    Logger.debug(`[openBadgesInMain] emit ${eventName} done`);
  } catch (err) {
    Logger.error(`[openBadgesInMain] emit ${eventName} failed:`, err);
  }
}

/** A Twitch account to show in the main window's profile view. */
export interface TwitchProfileTarget {
  id: string;
  login: string;
  displayName: string;
  avatarUrl?: string;
}

/** Open a Twitch account's profile view in main (an emote creator chip). The
 *  chat overlay window has no profile view of its own either, so it routes
 *  to main like the popouts do. */
export function openTwitchProfileInMain(target: TwitchProfileTarget): void {
  const elsewhere = isPopoutWindow();
  Logger.debug(`[openBadgesInMain] openTwitchProfile popout=${elsewhere} login=${target.login}`);
  if (elsewhere) {
    void emitToMain('open-twitch-profile', target);
    return;
  }
  showTwitchProfile(target);
}

/** The profile view takes a stream-shaped user; an account needs no stream. */
export function showTwitchProfile(target: TwitchProfileTarget): void {
  useAppStore.getState().setProfileModalUser({
    id: target.id,
    user_id: target.id,
    user_name: target.displayName,
    user_login: target.login,
    title: translate('open-badges-in-main-profile-title', { name: target.displayName }),
    viewer_count: 0,
    game_name: '',
    thumbnail_url: target.avatarUrl ?? '',
    started_at: '',
    profile_image_url: target.avatarUrl ?? '',
  });
}

export function openBadgesWithBadgeInMain(badgeId: string): void {
  const popout = isPopoutWindow();
  Logger.debug(`[openBadgesInMain] openBadgesWithBadge popout=${popout} badgeId=${badgeId}`);
  if (popout) {
    void emitToMain('open-badges-with-badge', { badgeId });
    return;
  }
  useAppStore.getState().openBadgesWithBadge(badgeId);
}

export function openBadgesWithPaintInMain(paintId: string): void {
  const popout = isPopoutWindow();
  Logger.debug(`[openBadgesInMain] openBadgesWithPaint popout=${popout} paintId=${paintId}`);
  if (popout) {
    void emitToMain('open-badges-with-paint', { paintId });
    return;
  }
  useAppStore.getState().openBadgesWithPaint(paintId);
}

/** `slug` opens that StreamNook badge's own card on the tab. */
export function openBadgesOnStreamNookInMain(slug?: string): void {
  const popout = isPopoutWindow();
  Logger.debug(`[openBadgesInMain] openBadgesOnStreamNook popout=${popout} slug=${slug ?? ''}`);
  if (popout) {
    void emitToMain('open-badges-on-streamnook', slug ? { slug } : undefined);
    return;
  }
  useAppStore.getState().openBadgesOnStreamNook(slug);
}

export function openBadgesWithTargetInMain(target: { tab: string; query?: string }): void {
  const popout = isPopoutWindow();
  Logger.debug(`[openBadgesInMain] openBadgesWithTarget popout=${popout}`, target);
  if (popout) {
    void emitToMain('open-badges-with-target', target);
    return;
  }
  useAppStore.getState().openBadgesWithTarget(target);
}

// The badges overlay lives only in main.
export function openBadgeDetailInMain(badge: unknown, setId: string): void {
  const popout = isPopoutWindow();
  Logger.debug(`[openBadgesInMain] openBadgeDetail popout=${popout} setId=${setId}`);
  if (popout) {
    void emitToMain('open-badge-detail', { badge, setId });
    return;
  }
  useAppStore.getState().setShowBadgesOverlay(true);
  window.dispatchEvent(new CustomEvent('show-badge-detail', { detail: { badge, setId } }));
}
