// Route Twitch clip/VOD playback to the main window's player. Every Tauri
// WebView has its own AppStore instance, and a chat-only popout has no video
// player, so a popout emits an event that the main-window listener in
// `utils/multichatTrayBridge.ts` plays; the main window calls playMedia directly.

import { useAppStore, type MediaInfo } from '../stores/AppStore';
import { Logger } from './logger';
import { openExternal } from './openExternal';

function isPopoutWindow(): boolean {
  if (typeof window === 'undefined') return false;
  const hash = window.location.hash;
  return hash.startsWith('#/multichat') || hash.startsWith('#/profile');
}

export async function playTwitchMediaInMain(
  type: 'clip' | 'video',
  url: string,
  info: MediaInfo,
): Promise<void> {
  if (isPopoutWindow()) {
    try {
      // Going live may have closed main; ensure it's back + listening before we
      // emit (fast show+focus if it was only hidden).
      const { ensureMainAndEmit } = await import('./ensureMainWindow');
      await ensureMainAndEmit('play-twitch-media-in-main', { type, url, info });
      return;
    } catch (err) {
      // Bridge unavailable — fall back to the browser so the link is never dead.
      Logger.error('[playTwitchMediaInMain] emit failed, opening externally:', err);
      await openExternal(url);
      return;
    }
  }

  try {
    await useAppStore.getState().playMedia(type, url, info);
  } catch (err) {
    Logger.error('[playTwitchMediaInMain] playMedia failed, opening externally:', err);
    await openExternal(url);
  }
}
