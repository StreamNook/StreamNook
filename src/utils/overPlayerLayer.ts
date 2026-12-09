import { layerOverHomeOpen } from '../stores/layerOverHome';

/**
 * The layer of a menu or panel opened at page level over the player: in the
 * player's full screen, the title bar's menu layer (over the full-screen title
 * and badge overlays, under the tooltips); in the window, over the player and
 * its chips, lifted like the other page-level menus.
 */
export function overPlayerMenuZIndex(fullscreen: boolean): string {
  return fullscreen ? 'var(--sn-z-titlebar-menu)' : 'calc(var(--sn-z-over-player-lift, 0) + 9999)';
}

/** How long the notification island takes to collapse; its open layer holds until then. */
export const ISLAND_COLLAPSE_MS = 340;

/**
 * The open island gives way to every layer a key or a click can open over it:
 * the layers drawn over Home except Settings, which the island sits over, plus
 * the clip modal. `spotlightOpen` is the badge spotlight's store.
 */
export function islandYieldsTo(s: Parameters<typeof layerOverHomeOpen>[0] & { clipModal: unknown }, spotlightOpen: boolean): boolean {
  return s.clipModal !== null || layerOverHomeOpen(s.isSettingsOpen ? { ...s, isSettingsOpen: false } : s, spotlightOpen);
}

/**
 * The open island folds away when a layer it gives way to opens, not while one
 * is open: opening the island over Drops or Whispers keeps it open, and a
 * layer closing leaves it alone.
 */
export function islandCollapsesOn(state: { wasOpen: boolean; open: boolean; expanded: boolean }): boolean {
  return state.expanded && state.open && !state.wasOpen;
}

/**
 * The notification island's inline z-index. Lifted with the bar, it takes the
 * bar's menu layer (over the player's full screen only while open). Open
 * otherwise, it is a page-level menu over the player. Collapsed, it returns
 * undefined and keeps its class layer, under the full-screen video.
 */
export function islandZIndex(state: { barLifted: boolean; expanded: boolean; fullscreen: boolean }): string | undefined {
  if (state.barLifted && (state.expanded || !state.fullscreen)) return 'var(--sn-z-titlebar-menu)';
  return state.expanded ? overPlayerMenuZIndex(state.fullscreen) : undefined;
}
