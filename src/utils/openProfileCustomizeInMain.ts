// Open Settings -> Profile -> Customize (Closet section) from either the main window or a MultiChat popout.

import { useAppStore } from '../stores/AppStore';
import { exitPlayerFullscreen } from './windowFullscreen';
import { Logger } from './logger';

function isPopoutWindow(): boolean {
  if (typeof window === 'undefined') return false;
  const hash = window.location.hash;
  return (
    hash.startsWith('#/multichat') ||
    hash.startsWith('#/profile') ||
    hash.startsWith('#/chat-overlay')
  );
}

export function openProfileCustomizeInMain(section = 'customize-closet'): void {
  if (isPopoutWindow()) {
    void import('./ensureMainWindow')
      .then(({ ensureMainAndEmit }) =>
        ensureMainAndEmit('streamnook:open-settings', { tab: 'Profile', section }),
      )
      .catch((err) => {
        Logger.error('[openProfileCustomizeInMain] failed to emit to main:', err);
      });
    return;
  }
  if (useAppStore.getState().isPlayerFullscreen) {
    exitPlayerFullscreen();
  }
  useAppStore.getState().openSettings('Profile', section);
}
