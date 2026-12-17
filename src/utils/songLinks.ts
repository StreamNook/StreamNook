// Opening a song's link, the one way every surface does it. On the desktop Rust
// opens it in the installed music app, else the browser
// (src-tauri/src/services/song_id/app_links.rs); phones open the web link and
// the system hands it to the service's app.
import { useSyncExternalStore } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { useAppStore } from '../stores/AppStore';
import { t as translate, type TranslateFn } from '../i18n';
import { Logger } from './logger';
import { openExternal } from './openExternal';
import { IS_MOBILE } from './platform';

export interface SongApp {
  /** The service it plays, as Rust names links ("Apple Music"). */
  service: string;
  /** The app's own name ("Cider"). */
  app: string;
  /** What open_song_link takes to open a link in this app. Opaque. */
  target: string;
  /** The app a plain open of this service's links uses. */
  default: boolean;
}

export interface OpenSongLinkOptions {
  /** Open in this app (a `target` from the list) instead of the service's default. */
  app?: string | null;
  /** Open the web link in the browser, whatever is installed. */
  browser?: boolean;
}

export async function openSongLink(url: string, { app = null, browser = false }: OpenSongLinkOptions = {}): Promise<void> {
  if (!IS_MOBILE && !browser) {
    try {
      // Rust falls back to the browser itself; an error means it refused the
      // link or could not open even that.
      await invoke<boolean>('open_song_link', { url, app });
      return;
    } catch (e) {
      Logger.warn('[Songs] open_song_link failed, opening in the browser:', e);
    }
  }
  if (!(await openExternal(url))) useAppStore.getState().addToast(translate('song-links-open-failed'), 'error');
}

const NONE: readonly SongApp[] = [];
let apps: readonly SongApp[] = NONE;
let asking = false;
const listeners = new Set<() => void>();

const sameApps = (a: readonly SongApp[], b: readonly SongApp[]) => JSON.stringify(a) === JSON.stringify(b);

/** Asks Rust which music apps are installed (Your songs asks each time it
 *  opens; Rust keeps its answer for a minute). Phones have none. */
export function refreshSongApps(): void {
  if (IS_MOBILE || asking) return;
  asking = true;
  invoke<SongApp[]>('song_app_links')
    .then((list) => {
      if (!Array.isArray(list) || sameApps(list, apps)) return;
      apps = list;
      for (const listener of listeners) listener();
    })
    .catch((e: unknown) => Logger.warn('[Songs] could not list the music apps:', e))
    .finally(() => {
      asking = false;
    });
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useSongApps(): readonly SongApp[] {
  return useSyncExternalStore(
    subscribe,
    () => apps,
    () => NONE,
  );
}

export function songAppsFor(list: readonly SongApp[], service: string): SongApp[] {
  const own = list.filter((a) => a.service === service);
  return [...own.filter((a) => a.default), ...own.filter((a) => !a.default)];
}

/** What a link's button says it does: the app it opens in ("Opens in
 *  Cider"), or the link itself when it opens in the browser. */
export function songLinkTip(url: string, apps: readonly SongApp[], t: TranslateFn): string {
  return apps[0] ? t('song-links-opens-in', { app: apps[0].app }) : url;
}

/** A song link's own layer over Your songs (the QR dialog, the app menu)
 *  carries this attribute, so the panel leaves Escape to it. */
export const SONG_LAYER_ATTR = 'data-song-layer';

export function songLayerOpen(doc: Pick<ParentNode, 'querySelector'> | null | undefined): boolean {
  return !!doc?.querySelector(`[${SONG_LAYER_ATTR}]`);
}
