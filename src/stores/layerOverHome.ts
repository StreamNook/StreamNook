// "Is a layer drawn over Home?" for the Recap story, which closes itself when
// one opens (S2-M1). It reads the same layers `closeLayersOverHome` closes,
// minus the clip modal (the story's top clip opens it over the story) and the
// story itself. The badge spotlight lives in its own store, so the check
// across both is a hook that subscribes to each: a selector on one store would
// never re-run when the other changes.
import { useAppStore, type AppState } from './AppStore';
import { useBadgeSpotlightStore } from './badgeSpotlightStore';
import { usePluginChanges } from './pluginChangesStore';

type LayerFields = Pick<
  AppState,
  | 'isSettingsOpen'
  | 'showBadgesOverlay'
  | 'showWhispersOverlay'
  | 'showEmoteSetsOverlay'
  | 'showDropsOverlay'
  | 'showLiveStreamsOverlay'
  | 'showMarketplaceOverlay'
  | 'showDashboardOverlay'
  | 'profileViewerUserId'
  | 'songsPanel'
  | 'myClipsOpen'
  | 'emoteSpotlight'
  | 'isCommandPaletteOpen'
  | 'profileModalUser'
  | 'vodModal'
>;

/** True while any layer `closeLayersOverHome` closes is open, except the clip
 *  modal and the Recap story. `spotlightOpen` is the badge spotlight's store. */
export function layerOverHomeOpen(s: LayerFields, spotlightOpen: boolean): boolean {
  return (
    s.isSettingsOpen ||
    s.showBadgesOverlay ||
    s.showWhispersOverlay ||
    s.showEmoteSetsOverlay ||
    s.showDropsOverlay ||
    s.showLiveStreamsOverlay ||
    s.showMarketplaceOverlay ||
    s.showDashboardOverlay ||
    s.profileViewerUserId !== null ||
    s.songsPanel !== null ||
    s.myClipsOpen ||
    s.emoteSpotlight !== null ||
    s.isCommandPaletteOpen ||
    s.profileModalUser !== null ||
    s.vodModal !== null ||
    spotlightOpen
  );
}

/** `layerOverHomeOpen` as a hook over both stores. */
export function useLayerOverHomeOpen(): boolean {
  const app = useAppStore((s) => layerOverHomeOpen(s, false));
  const spotlight = useBadgeSpotlightStore((s) => s.badge !== null);
  const pluginChanges = usePluginChanges((s) => s.target !== null);
  return app || spotlight || pluginChanges;
}
