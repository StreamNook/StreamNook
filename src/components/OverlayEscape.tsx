import { useAppStore } from '../stores/AppStore';
import { useEscapeToClose } from '../hooks/useEscapeToClose';

/** Escape for the big windows the store opens. Panels inside them register themselves, one depth up. */
export function OverlayEscape() {
  const mediaOnTop = useAppStore((s) => s.clipModal !== null || s.vodModal !== null);
  const settings = useAppStore((s) => s.isSettingsOpen);
  const drops = useAppStore((s) => s.showDropsOverlay);
  const badges = useAppStore((s) => s.showBadgesOverlay);
  const whispers = useAppStore((s) => s.showWhispersOverlay);
  const emoteSets = useAppStore((s) => s.showEmoteSetsOverlay);
  const marketplace = useAppStore((s) => s.showMarketplaceOverlay);
  const store = useAppStore.getState;
  const typing = { keepsTyping: true };

  useEscapeToClose(settings && !mediaOnTop, () => store().closeSettings(), typing);
  useEscapeToClose(drops && !mediaOnTop, () => store().setShowDropsOverlay(false), typing);
  useEscapeToClose(badges && !mediaOnTop, () => store().setShowBadgesOverlay(false), typing);
  useEscapeToClose(whispers && !mediaOnTop, () => store().setShowWhispersOverlay(false), typing);
  useEscapeToClose(emoteSets && !mediaOnTop, () => store().setShowEmoteSetsOverlay(false), typing);
  useEscapeToClose(marketplace && !mediaOnTop, () => store().setShowMarketplaceOverlay(false), typing);
  return null;
}
