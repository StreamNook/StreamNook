import type { layerOverHomeOpen } from '../stores/layerOverHome';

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

type IslandLayerFields = Parameters<typeof layerOverHomeOpen>[0] & { clipModal: unknown };

/**
 * Every layer a key or a click can open over the island: the layers drawn over
 * Home except Settings, which the island sits over, plus the clip modal and the
 * badge spotlight.
 */
const ISLAND_YIELD_LAYERS: ReadonlyArray<readonly [string, (s: IslandLayerFields) => boolean]> = [
  ['badges', (s) => s.showBadgesOverlay],
  ['whispers', (s) => s.showWhispersOverlay],
  ['emoteSets', (s) => s.showEmoteSetsOverlay],
  ['drops', (s) => s.showDropsOverlay],
  ['liveStreams', (s) => s.showLiveStreamsOverlay],
  ['marketplace', (s) => s.showMarketplaceOverlay],
  ['dashboard', (s) => s.showDashboardOverlay],
  ['profileViewer', (s) => s.profileViewerUserId !== null],
  ['songs', (s) => s.songsPanel !== null],
  ['myClips', (s) => s.myClipsOpen],
  ['emoteSpotlight', (s) => s.emoteSpotlight !== null],
  ['palette', (s) => s.isCommandPaletteOpen],
  ['profile', (s) => s.profileModalUser !== null],
  ['vod', (s) => s.vodModal !== null],
  ['clip', (s) => s.clipModal !== null],
];

/**
 * The layers open over the island, as one key (names joined by commas, '' for
 * none), so a store selector compares it by value. `spotlightOpen` is the badge
 * spotlight's store.
 */
export function islandOpenLayers(s: IslandLayerFields, spotlightOpen: boolean): string {
  const open = ISLAND_YIELD_LAYERS.filter(([, isOpen]) => isOpen(s)).map(([name]) => name);
  if (spotlightOpen) open.push('badgeSpotlight');
  return open.join(',');
}

/** Whether any layer the island gives way to is open. */
export function islandYieldsTo(s: IslandLayerFields, spotlightOpen: boolean): boolean {
  return islandOpenLayers(s, spotlightOpen) !== '';
}

/**
 * The open island folds away when a layer it gives way to opens that was not
 * open before, not while one is open: opening the island over Drops keeps it
 * open, a second layer opening over Drops folds it, and a layer closing leaves
 * it alone. `wasOpen` and `open` are `islandOpenLayers` keys.
 */
export function islandCollapsesOn(state: { wasOpen: string; open: string; expanded: boolean }): boolean {
  if (!state.expanded || state.open === '') return false;
  const before = new Set(state.wasOpen.split(','));
  return state.open.split(',').some((name) => !before.has(name));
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
