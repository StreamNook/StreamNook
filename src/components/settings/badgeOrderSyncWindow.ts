// This window's one Badge order editor state (badgeOrderSync.ts). It lives
// for the window's life, so an answer that lands after Settings closed still
// updates it, and reopening Settings draws the current state at once.
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { getCurrentWebviewWindow } from '@tauri-apps/api/webviewWindow';
import { useAppStore } from '../../stores/AppStore';
import type { BadgeOrderChangedEvent } from '../../utils/badgeOrder';
import { Logger } from '../../utils/logger';
import { createBadgeOrderSync, type BadgeOrderSync } from './badgeOrderSync';

function windowLabel(): string {
  try {
    return getCurrentWebviewWindow().label;
  } catch {
    return 'main';
  }
}

let instance: BadgeOrderSync | null = null;

export function getBadgeOrderSync(): BadgeOrderSync {
  if (!instance) {
    instance = createBadgeOrderSync({
      send: (args) => invoke('edit_settings_list', { path: args.path, edit: args.edit, origin: args.origin }),
      setHidden: (list) => useAppStore.getState().setRustOwnedChatDesign({ hidden_badge_providers: list }),
      label: windowLabel(),
      toast: (text) => useAppStore.getState().addToast(text, 'error'),
      attach: (onEvent) => {
        listen<BadgeOrderChangedEvent>('badge-order-changed', (e) => onEvent(e.payload)).catch((err: unknown) =>
          Logger.warn('[BadgeOrder] badge-order-changed listener failed:', err),
        );
      },
    });
  }
  return instance;
}

/** Tests only: the next `getBadgeOrderSync()` builds a fresh instance. */
export function forgetBadgeOrderSyncForTest(): void {
  instance = null;
}
